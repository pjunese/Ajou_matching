import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { ProfileForm, SchoolVerification } from '@/components/profile-form';
export default async function Profile() {
  const user = await currentUser();
  if (!user) redirect('/login');
  return (
    <div className="container narrow">
      <div className="page-heading">
        <p className="eyebrow">MY PROFILE</p>
        <h1>어떤 동료를 찾고 있나요?</h1>
        <p>나의 관심사와 역량부터 공유해보세요.</p>
      </div>
      <div className="profile-layout">
        <ProfileForm user={user} />
        <SchoolVerification user={user} />
      </div>
    </div>
  );
}
