import Link from 'next/link';
import { ConnectionForm } from '@/components/connection-form';
import { schoolForDomain } from '@/lib/schools';
import { remainingSeats } from '@/lib/types';
import { LiveSearchForm } from '@/components/live-search-form';
import { redirect } from 'next/navigation';
import { Search, Sparkles, ShieldCheck } from 'lucide-react';
import { currentUser } from '@/lib/auth';
import { publicCandidates, recruitments } from '@/lib/repository';
import { rankRoleCandidates } from '@/lib/role-recommendation';
import type { Match } from '@/lib/types';
export default async function People({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    post?: string;
    sort?: string;
    role?: string;
    context?: string;
    page?: string;
  }>;
}) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!user.school_verified_at)
    return (
      <div className="container">
        <div className="empty-state">
          <ShieldCheck size={34} />
          <h1>팀원 탐색은 학교 인증 후 이용할 수 있어요</h1>
          <Link href="/profile" className="button">
            학교메일 인증하기
          </Link>
        </div>
      </div>
    );
  const params = await searchParams;
  const q = (typeof params.q === 'string' ? params.q : '').slice(0, 200);
  const terms = q.trim().toLowerCase().split(/\s+/);
  const own = (await recruitments('', '', 'open', user.id)).filter((p) =>
    p.role_slots.some((r) => remainingSeats(r) > 0),
  );
  const post = own.find((p) => p.id === params.post);
  const openRoles = post?.role_slots.filter((r) => remainingSeats(r) > 0) ?? [];
  const requestedRole =
    !params.context || params.context === post?.id ? params.role : undefined;
  const role = requestedRole
    ? openRoles.find((r) => r.id === requestedRole)
    : openRoles[0];
  const sort = post && params.sort !== 'latest' ? 'ai' : 'latest';
  const stale = Boolean(params.post && (!post || !role));
  const candidates = (
    stale ? [] : await publicCandidates(user.id, post)
  ).filter((u) =>
    terms.every((term) =>
      `${u.name} ${u.major} ${u.bio} ${u.roles.join(' ')} ${u.skills.join(' ')} ${u.interests.join(' ')}`
        .toLowerCase()
        .includes(term),
    ),
  );
  const items =
    sort === 'ai' && post && role
      ? rankRoleCandidates(candidates, post, role)
      : candidates.map((user) => ({
          user,
          match: undefined as Match | undefined,
        }));
  const pageSize = 20;
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(
    pages,
    Math.max(1, Math.trunc(Number(params.page)) || 1),
  );
  function href(changes: Record<string, string>) {
    const search = new URLSearchParams({
      ...(q && { q }),
      ...(post && { post: post.id, sort }),
      ...(role && { role: role.id }),
      ...changes,
    });
    return '/people?' + search;
  }
  return (
    <div className="container">
      <div className="page-heading">
        <p className="eyebrow">FIND YOUR PEOPLE</p>
        <h1>우리 팀의 다음 동료.</h1>
        <p>같은 학교에서 프로필을 공개한 팀원을 찾아보세요.</p>
      </div>
      <LiveSearchForm className="people-search" key={post?.id || 'directory'}>
        {post && role && (
          <>
            <input type="hidden" name="context" value={post.id} />
            <input type="hidden" name="role" value={role.id} />
          </>
        )}
        <div className="search-bar">
          <Search size={20} />
          <input
            name="q"
            defaultValue={q}
            aria-label="후보 검색"
            placeholder="Python, 디자인, 교육… 함께할 동료의 관심사를 검색해보세요"
          />
          <button className="button">검색</button>
        </div>
        <div className="people-options">
          <label>
            어떤 모집에 함께할 팀원을 찾나요?
            <select name="post" defaultValue={post?.id || ''}>
              <option value="">전체 공개 후보 탐색</option>
              {own.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.project_title} · {p.role} — {p.title}
                </option>
              ))}
            </select>
          </label>
          {post && (
            <label>
              정렬
              <select key={sort} name="sort" defaultValue={sort}>
                <option value="latest">최신순</option>
                <option value="ai">역할 추천순</option>
              </select>
            </label>
          )}
          <button className="button secondary">적용</button>
        </div>
      </LiveSearchForm>
      {post && (
        <nav className="people-role-links" aria-label="모집 역할">
          {openRoles.map((r) => (
            <Link
              key={r.id}
              scroll={false}
              aria-current={role?.id === r.id ? 'page' : undefined}
              className={
                role?.id === r.id ? 'button small' : 'button secondary small'
              }
              href={href({ role: r.id })}
            >
              {r.name} · {remainingSeats(r)}자리
            </Link>
          ))}
        </nav>
      )}
      {stale ? (
        <p role="status">
          이 모집 또는 역할의 모집이 끝났어요. 다른 역할이나 모집글을
          선택해주세요.
        </p>
      ) : (
        sort === 'ai' &&
        role && (
          <div className="recommendation-notice">
            <Sparkles size={17} />
            {role.name} 희망 역할 또는 등록 역량이 일치하는 후보예요. 공통
            관심분야도 순위에 반영해요.
          </div>
        )
      )}
      <div className="results-toolbar">
        <h2>
          {sort === 'ai' && role ? role.name + ' 추천 후보' : '공개 프로필'}{' '}
          <span>{items.length}</span>
        </h2>
      </div>
      <div className="people-grid">
        {items
          .slice((page - 1) * pageSize, page * pageSize)
          .map(({ user: u, match }) => (
            <article className="panel person-card" key={u.id}>
              <span className="avatar large">{u.name.slice(0, 1)}</span>
              <h2>{u.name}</h2>
              <p className="muted">
                {u.major && `${u.major} · `}
                {schoolForDomain(u.school_domain)?.name || '학교'} 이메일 인증
              </p>
              <p className="person-bio">{u.bio}</p>
              <div className="tags">
                {[...u.roles, ...u.skills].slice(0, 5).map((s, i) => (
                  <span key={`${s}-${i}`}>{s}</span>
                ))}
              </div>
              <p className="person-interests">
                관심분야 · {u.interests.join(', ') || '미등록'}
              </p>
              {match && (
                <div className="match-reason">
                  <Sparkles size={15} />
                  <span>{match.reasons.slice(0, 2).join(' · ')}</span>
                </div>
              )}
              {post && role ? (
                <ConnectionForm
                  key={role.id}
                  roles={[role]}
                  postId={post.id}
                  candidateId={u.id}
                />
              ) : (
                <p className="helper">
                  상단에서 모집중인 내 모집글을 선택하면 합류를 제안할 수
                  있어요.
                </p>
              )}
            </article>
          ))}
      </div>
      {pages > 1 && (
        <nav className="people-pages" aria-label="후보 페이지">
          {page > 1 && (
            <Link
              className="button secondary small"
              href={href({ page: String(page - 1) })}
            >
              이전
            </Link>
          )}
          <span>
            {page} / {pages}
          </span>
          {page < pages && (
            <Link
              className="button secondary small"
              href={href({ page: String(page + 1) })}
            >
              다음
            </Link>
          )}
        </nav>
      )}
      {!stale && !items.length && (
        <div className="empty-state">
          <Search size={30} />
          <h2>일치하는 공개 프로필이 없어요</h2>
          {post && sort === 'ai' ? (
            <Link href={href({ sort: 'latest' })}>
              같은 모집에 제안 가능한 전체 후보 보기
            </Link>
          ) : (
            <p>다른 역량이나 관심분야로 검색해보세요.</p>
          )}
        </div>
      )}
    </div>
  );
}
