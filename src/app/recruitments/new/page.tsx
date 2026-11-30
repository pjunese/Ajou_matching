import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { ownedProjects } from '@/lib/repository';
import { RecruitmentForm } from '@/components/recruitment-form';
export default async function New({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!user.school_verified_at)
    return (
      <div className="container narrow">
        <div className="empty-state">
          <h1>학교메일을 먼저 인증해주세요</h1>
          <p>학교메일을 인증한 뒤 모집을 시작할 수 있어요.</p>
          <Link href="/profile" className="button">
            학교메일 인증하기
          </Link>
        </div>
      </div>
    );
  const projects = await ownedProjects(user.id);
  const selected = (await searchParams).project;
  return (
    <div className="container form-container">
      <div className="page-heading">
        <p className="eyebrow">BUILD YOUR CREW</p>
        <h1>함께할 동료를 찾아보세요.</h1>
        <p>모집할 역할과 역할별 인원을 입력해주세요.</p>
      </div>
      <RecruitmentForm
        projects={projects}
        selected={
          projects.some((p) => p.id === selected) ? selected : undefined
        }
      />
    </div>
  );
}
