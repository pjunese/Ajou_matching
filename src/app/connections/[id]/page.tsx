import Link from 'next/link';
import { SchoolVerificationGate } from '@/components/school-verification-gate';
import { notFound, redirect } from 'next/navigation';
import { currentUser, AppError } from '@/lib/auth';
import { conversation } from '@/lib/matching';
import { Conversation } from '@/components/conversation';
export default async function Detail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!user.school_verified_at)
    return <SchoolVerificationGate title="지원·합류 대화" user={user} />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  let data;
  try {
    data = await conversation(user.id, id);
  } catch (e) {
    if (e instanceof AppError) notFound();
    throw e;
  }
  return (
    <div className="container">
      <Link className="back-link" href="/connections">
        ← 지원·대화 목록
      </Link>
      <h1 className="sr-only">지원·합류 대화</h1>
      <Conversation
        initial={JSON.parse(JSON.stringify(data))}
        userId={user.id}
      />
    </div>
  );
}
