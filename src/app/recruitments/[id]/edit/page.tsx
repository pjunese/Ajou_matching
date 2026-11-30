import { notFound, redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { recruitment, ownedProjects } from '@/lib/repository';
import { RecruitmentForm } from '@/components/recruitment-form';
export default async function Edit({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect('/login');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const post = await recruitment(id);
  if (!post || post.owner_id !== user.id) notFound();
  return (
    <div className="container form-container">
      <div className="page-heading">
        <h1>모집글 수정</h1>
        <p>
          기존 지원과 대화는 유지됩니다. 마감한 글은 저장 후 별도로 모집을
          재개해주세요.
        </p>
      </div>
      <RecruitmentForm projects={await ownedProjects(user.id)} initial={post} />
    </div>
  );
}
