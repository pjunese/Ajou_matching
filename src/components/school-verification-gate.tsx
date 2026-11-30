import type { User } from '@/lib/types';
import { SchoolVerification } from './profile-form';

export function SchoolVerificationGate({
  title,
  user,
}: {
  title: string;
  user: User;
}) {
  return (
    <div className="container narrow">
      <div className="page-heading">
        <h1>{title}</h1>
        <p>학교메일을 인증하면 이 화면에서 바로 이용할 수 있어요.</p>
      </div>
      <SchoolVerification
        user={{
          email: user.email,
          school_email: user.school_email,
          school_verified_at: user.school_verified_at,
        }}
      />
    </div>
  );
}
