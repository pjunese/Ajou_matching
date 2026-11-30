import { remainingSeats, type RecruitmentRole } from '@/lib/types';
export function RoleProgress({
  roles,
  open,
}: {
  roles: RecruitmentRole[];
  open: boolean;
}) {
  return (
    <ul className="role-progress" aria-label="역할별 모집 현황">
      {roles.map((role) => {
        const remaining = remainingSeats(role);
        return (
          <li key={role.id}>
            <strong>{role.name}</strong>
            <span>
              {role.capacity - remaining}/{role.capacity}명 확정 ·{' '}
              {remaining === 0
                ? '충원 완료'
                : open
                  ? `${remaining}자리 남음`
                  : '모집마감'}
            </span>
            {!!role.skills?.length && (
              <small className="role-required-skills">
                역할 역량 · {role.skills.join(' · ')}
              </small>
            )}
          </li>
        );
      })}
    </ul>
  );
}
