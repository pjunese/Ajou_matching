import Link from 'next/link';
import { SchoolVerificationGate } from '@/components/school-verification-gate';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { ActionButton } from '@/components/actions';
import { AutoRefresh } from '@/components/auto-refresh';
export default async function Notifications() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!user.school_verified_at)
    return <SchoolVerificationGate title="알림" user={user} />;
  const items = await query<{
    id: string;
    connection_id: string;
    body: string;
    read_at: string | null;
    created_at: string;
  }>(
    'SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC,id LIMIT 100',
    [user.id],
  );
  return (
    <div className="container narrow">
      <AutoRefresh />
      <div className="page-heading row">
        <div>
          <h1>알림</h1>
          <p>최근 알림 100개를 표시합니다.</p>
        </div>
        <ActionButton
          path="notifications/read"
          body={{}}
          className="button secondary small"
        >
          모두 읽음
        </ActionButton>
      </div>
      <div className="connection-list">
        {items.map((n) => (
          <Link
            href={`/connections/${n.connection_id}`}
            className="panel notification-row"
            key={n.id}
          >
            {!n.read_at && <span className="unread-dot" />}
            <span>{n.body}</span>
            <small>
              {new Date(n.created_at).toLocaleString('ko-KR', {
                timeZone: 'Asia/Seoul',
              })}
            </small>
          </Link>
        ))}
      </div>
      {!items.length && (
        <div className="empty-state">아직 새 알림이 없어요.</div>
      )}
    </div>
  );
}
