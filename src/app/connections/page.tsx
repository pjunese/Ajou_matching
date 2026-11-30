import Link from 'next/link';
import { SchoolVerificationGate } from '@/components/school-verification-gate';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { listConnections } from '@/lib/matching';
import { connectionStates } from '@/lib/matching-types';
import { AutoRefresh } from '@/components/auto-refresh';
export default async function Connections() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!user.school_verified_at)
    return <SchoolVerificationGate title="지원·대화" user={user} />;
  const items = await listConnections(user.id);
  return (
    <div className="container">
      <AutoRefresh />
      <div className="page-heading">
        <p className="eyebrow">YOUR NEXT TEAM</p>
        <h1>지원·대화</h1>
        <p>
          지원과 합류 제안부터 대화, 팀 합류까지 확인하세요. 10초마다
          갱신됩니다.
        </p>
      </div>
      <div className="connection-list">
        {items.map((c) => (
          <Link
            className="panel connection-row"
            key={c.id}
            href={`/connections/${c.id}`}
          >
            <div>
              <span className="eyebrow">
                {c.kind === 'application' ? '지원' : '합류 제안'} ·{' '}
                {c.owner_id === user.id ? '내 모집글' : '참여할 프로젝트'}
              </span>
              <h2>{c.title}</h2>
              <p>
                {c.project_title} · {c.role} ·{' '}
                {c.owner_id === user.id ? c.candidate_name : c.owner_name}
              </p>
              <p className="connection-preview">{c.message}</p>
            </div>
            <div>
              <span className="status">{connectionStates[c.status]}</span>
              {c.unread > 0 && (
                <span className="unread-badge">새 메시지 {c.unread}</span>
              )}
            </div>
          </Link>
        ))}
      </div>
      {!items.length && (
        <div className="empty-state">
          <h2>아직 지원·제안 내역이 없어요</h2>
          <p>모집글에 지원하거나 팀원 찾기에서 합류를 제안해보세요.</p>
          <Link className="button" href="/">
            모집 둘러보기
          </Link>
        </div>
      )}
    </div>
  );
}
