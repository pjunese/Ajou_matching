import { AutoRefresh } from '@/components/auto-refresh';
import { RoleProgress } from '@/components/role-progress';
import Link from 'next/link';
import { ConnectionForm } from '@/components/connection-form';
import { query } from '@/lib/db';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  Users,
  Clock3,
  MapPin,
  CalendarDays,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { recruitment, recruitments, isOpen } from '@/lib/repository';
import { schoolForDomain } from '@/lib/schools';
import { currentUser } from '@/lib/auth';
import { categories, modes } from '@/lib/types';
import { matchProfile } from '@/lib/recommendation';
import { StatusButton } from '@/components/actions';
export default async function Detail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const post = await recruitment(id);
  if (!post) notFound();
  const user = await currentUser();
  const members = await query<{ name: string; id: string; role_id: string }>(
    "SELECT u.name,c.id,coalesce(c.role_id,c.recruitment_id) AS role_id FROM connections c JOIN users u ON u.id=c.candidate_id WHERE c.recruitment_id=$1 AND c.status='joined'",
    [id],
  );
  const existing = user
    ? (
        await query<{ id: string }>(
          "SELECT id FROM connections WHERE recruitment_id=$1 AND candidate_id=$2 AND status <> 'withdrawn'",
          [id, user.id],
        )
      )[0]
    : undefined;
  const siblings = (await recruitments()).filter(
    (p) => p.project_id === post.project_id && p.id !== post.id,
  );
  const owner = user?.id === post.owner_id,
    open = isOpen(post),
    match = user ? matchProfile(user, post) : null;
  return (
    <div className="container narrow">
      <AutoRefresh />
      <Link href="/" className="back-link">
        <ArrowLeft size={16} />
        모집 둘러보기
      </Link>
      <div className="detail-layout">
        <article className="panel detail-main">
          <div className="card-top">
            <span className={`category category-${post.category}`}>
              {categories[post.category]}
            </span>
            <span className={`status ${open ? 'open' : 'closed'}`}>
              {open ? '모집중' : '모집마감'}
            </span>
          </div>
          <p className="project-name">{post.project_title}</p>
          <h1>{post.title}</h1>
          <div className="author-line">
            <i className="avatar">{post.owner_name.slice(0, 1)}</i>
            <strong>{post.owner_name}</strong>
            {schoolForDomain(post.owner_school_domain) && (
              <span>
                <ShieldCheck size={14} />
                {schoolForDomain(post.owner_school_domain)?.name} 이메일 인증
              </span>
            )}
          </div>
          <hr />
          <h2>함께할 프로젝트</h2>
          <p className="prose">{post.project_description}</p>
          {post.course && (
            <div className="course-box">
              {post.course} · {post.professor || '교수명 미등록'} ·{' '}
              {post.section || '분반 미등록'}
            </div>
          )}
          <h2>이런 동료를 찾고 있어요</h2>
          <p className="prose">{post.description}</p>
          {(post.skills.length > 0 || post.interests.length > 0) && (
            <h2>필요한 역량과 관심분야</h2>
          )}
          <div className="tags">
            {[...post.skills, ...post.interests].map((tag, i) => (
              <span key={`${tag}-${i}`}>{tag}</span>
            ))}
          </div>
          {post.current_roles.length > 0 && (
            <>
              <h2>지금 팀이 맡고 있는 역할</h2>
              <div className="tags">
                {post.current_roles.map((r) => (
                  <span key={r}>{r}</span>
                ))}
              </div>
            </>
          )}
          {siblings.length > 0 && (
            <>
              <h2>이 프로젝트의 다른 모집</h2>
              <div className="sibling-list">
                {siblings.map((p) => (
                  <Link key={p.id} href={`/recruitments/${p.id}`}>
                    <span>{p.title}</span>
                    <span className={`status ${isOpen(p) ? 'open' : 'closed'}`}>
                      {isOpen(p) ? '모집중' : '모집마감'}
                    </span>
                    <ArrowUpRight size={17} />
                  </Link>
                ))}
              </div>
            </>
          )}
        </article>
        <aside className="detail-aside">
          <div className="panel">
            <h3>모집 정보</h3>
            <dl className="details">
              <div>
                <dt>
                  <Users size={17} />
                  모집 인원
                </dt>
                <dd>
                  {post.role_slots.reduce(
                    (n, r) => n + r.joined + r.external_filled,
                    0,
                  )}{' '}
                  / {post.capacity}명 확정
                </dd>
              </div>
              <div>
                <dt>
                  <Clock3 size={17} />
                  예상 활동량
                </dt>
                <dd>주 {post.weekly_hours}시간</dd>
              </div>
              <div>
                <dt>
                  <MapPin size={17} />
                  활동 방식
                </dt>
                <dd>{modes[post.mode]}</dd>
              </div>
              <div>
                <dt>
                  <CalendarDays size={17} />
                  모집 마감
                </dt>
                <dd>{post.deadline}</dd>
              </div>
            </dl>
            <RoleProgress roles={post.role_slots} open={open} />
            {owner ? (
              <div className="stack">
                {open &&
                  post.role_slots.some(
                    (r) => r.capacity > r.joined + r.external_filled,
                  ) && (
                    <Link
                      className="button full"
                      href={`/people?post=${post.id}`}
                    >
                      이 모집에 맞는 팀원 찾기
                    </Link>
                  )}
                <Link
                  className="button secondary full"
                  href={`/recruitments/${post.id}/edit`}
                >
                  모집글 수정
                </Link>
                <Link className="button secondary full" href="/connections">
                  지원·제안 관리
                </Link>
                {members.length > 0 && (
                  <div>
                    <strong>확정 팀원</strong>
                    {members.map((m) => (
                      <Link
                        className="team-member"
                        key={m.id}
                        href={`/connections/${m.id}`}
                      >
                        {m.name} ·{' '}
                        {post.role_slots.find((r) => r.id === m.role_id)?.name}
                      </Link>
                    ))}
                  </div>
                )}
                <StatusButton id={post.id} status={post.status} />
              </div>
            ) : existing ? (
              <Link
                className="button full"
                href={`/connections/${existing.id}`}
              >
                내 지원·제안 확인
              </Link>
            ) : !user ? (
              <Link className="button full" href="/login">
                로그인하고 지원하기
              </Link>
            ) : !user.school_verified_at ? (
              <Link className="button full" href="/profile">
                학교 인증 후 지원하기
              </Link>
            ) : open ? (
              <ConnectionForm roles={post.role_slots} postId={post.id} />
            ) : (
              <p className="helper">모집이 마감되었습니다.</p>
            )}
          </div>
          {match && (
            <div className="panel match-panel">
              <h3>
                <Sparkles size={18} />내 프로필과 비교
              </h3>
              {match.reasons.map((r) => (
                <p key={r}>✓ {r}</p>
              ))}
              <Link href="/profile">
                프로필 수정하기 <ArrowUpRight size={14} />
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
