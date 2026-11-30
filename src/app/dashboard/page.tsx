import { RoleProgress } from '@/components/role-progress';
import Link from 'next/link';
import { listConnections } from '@/lib/matching';
import { redirect } from 'next/navigation';
import { Plus, Layers3, ArrowUpRight } from 'lucide-react';
import { currentUser } from '@/lib/auth';
import { ownedProjects, recruitments, isOpen } from '@/lib/repository';
import { categories } from '@/lib/types';
import { StatusButton } from '@/components/actions';
export default async function Dashboard() {
  const user = await currentUser();
  if (!user) redirect('/login');
  const connections = await listConnections(user.id);
  const joined = connections.filter((c) => c.status === 'joined');
  const projects = await ownedProjects(user.id);
  const posts = (await recruitments()).filter((p) => p.owner_id === user.id);
  return (
    <div className="container narrow">
      <div className="page-heading row">
        <div>
          <p className="eyebrow">MY PROJECTS</p>
          <h1>내 프로젝트</h1>
          <p>프로젝트별 모집 역할과 상태를 한눈에 관리하세요.</p>
        </div>
        <Link href="/recruitments/new" className="button">
          <Plus size={18} />새 모집글
        </Link>
      </div>
      <div className="summary-strip">
        <div>
          <Layers3 size={22} />
          <strong>{projects.length}</strong>개의 프로젝트
        </div>
        <div>
          <strong>{posts.filter(isOpen).length}</strong>개의 진행 중 모집
        </div>
        <div>
          <strong>{posts.filter((p) => !isOpen(p)).length}</strong>개의 마감된
          모집
        </div>
      </div>
      {joined.length > 0 && (
        <section className="panel" style={{ marginBottom: 24 }}>
          <h2>함께하는 팀</h2>
          {joined.map((c) => (
            <Link
              className="team-member"
              key={c.id}
              href={`/connections/${c.id}`}
            >
              {c.project_title} · {c.role} ·{' '}
              {c.owner_id === user.id ? c.candidate_name : '내 참여'} →
              대화·참여 관리
            </Link>
          ))}
        </section>
      )}
      <div className="project-list">
        {projects.map((p) => (
          <section className="panel project-panel" key={p.id}>
            <div className="project-panel-heading">
              <div>
                <span className={`category category-${p.category}`}>
                  {categories[p.category]}
                </span>
                <h2>{p.title}</h2>
                <p>{p.description}</p>
              </div>
              <Link
                className="button secondary small"
                href={`/recruitments/new?project=${p.id}`}
              >
                <Plus size={16} />새 모집글
              </Link>
            </div>
            <div className="management-list">
              {posts
                .filter((r) => r.project_id === p.id)
                .map((r) => (
                  <div className="management-row" key={r.id}>
                    <div>
                      <span
                        className={`status ${isOpen(r) ? 'open' : 'closed'}`}
                      >
                        {isOpen(r) ? '모집중' : '모집마감'}
                      </span>
                      <Link href={`/recruitments/${r.id}`}>
                        {r.title}
                        <ArrowUpRight size={16} />
                      </Link>
                      <RoleProgress roles={r.role_slots} open={isOpen(r)} />
                      <p>{r.deadline} 마감</p>
                    </div>
                    <div className="stack">
                      <Link
                        className="button secondary small"
                        href={`/recruitments/${r.id}/edit`}
                      >
                        내용 수정
                      </Link>
                      <StatusButton id={r.id} status={r.status} />
                    </div>
                  </div>
                ))}
              {!posts.some((r) => r.project_id === p.id) && (
                <p className="helper">
                  아직 모집글이 없어요. 첫 역할 모집을 등록해보세요.
                </p>
              )}
            </div>
          </section>
        ))}
        {!projects.length && (
          <div className="empty-state">
            <Layers3 size={34} />
            <h2>첫 프로젝트를 시작해보세요</h2>
            <p>하나의 프로젝트 안에서 여러 역할을 모집할 수 있어요.</p>
            <Link href="/recruitments/new" className="button">
              모집글 쓰기
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
