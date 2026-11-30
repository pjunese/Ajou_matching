import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { AppError } from './auth';
import type { Executor } from './db';
import type { RecruitmentRole } from './types';
import type { recruitmentInput } from './validation';

type Slot = RecruitmentRole & { history: number };
export function loadRoles(tx: Executor, postId: string) {
  return tx
    .query<Slot>(
      `SELECT s.*,coalesce(r.skills,'{}'::text[]) AS skills FROM recruitment_role_status s
        LEFT JOIN recruitment_roles r ON r.id=s.id AND r.recruitment_id=s.recruitment_id
        WHERE s.recruitment_id=$1 ORDER BY s.position,s.id`,
      [postId],
    )
    .then((r) => r.rows);
}

export function prepareRoles(
  postId: string,
  input: z.infer<typeof recruitmentInput>,
  previous: Slot[],
) {
  if (!input.role_slots && previous.length > 1)
    throw new AppError(
      '역할 구성이 바뀌었습니다. 새로고침한 뒤 수정해주세요.',
      409,
    );
  const requested = input.role_slots ?? [
    {
      id: previous[0]?.id,
      name: input.role!,
      skills: undefined,
      capacity: input.capacity!,
      external_filled: previous[0]?.external_filled ?? 0,
    },
  ];
  const slots = requested.map((item, index) => {
    const old = previous.find((r) => r.id === item.id);
    if (item.id && !old)
      throw new AppError('역할 구성이 바뀌었습니다. 새로고침해주세요.', 409);
    const joined = old?.joined ?? 0;
    if (item.capacity < joined + item.external_filled)
      throw new AppError(
        `${item.name} 정원은 확정된 팀원과 별도로 구한 인원의 합 이상이어야 합니다.`,
      );
    return {
      ...item,
      skills: item.skills ?? old?.skills ?? [],
      id: old?.id ?? (!previous.length && index === 0 ? postId : randomUUID()),
      joined,
    };
  });
  if (
    new Set(slots.map((r) => r.id)).size !== slots.length ||
    new Set(slots.map((r) => r.name.toLowerCase())).size !== slots.length
  )
    throw new AppError('같은 모집 역할을 두 번 등록할 수 없습니다.');
  for (const old of previous)
    if (
      (old.history || old.external_filled) &&
      !slots.some((s) => s.id === old.id)
    )
      throw new AppError(
        '지원·제안 내역이나 확정 인원이 있는 역할은 삭제할 수 없습니다.',
        409,
      );
  const capacity = slots.reduce((n, r) => n + r.capacity, 0);
  if (capacity > 30)
    throw new AppError('한 모집글의 전체 모집 정원은 최대 30명입니다.');
  const filled = slots.reduce((n, r) => n + r.joined + r.external_filled, 0);
  return {
    slots,
    capacity,
    filled,
    names: slots.map((r) => r.name).join(' · '),
  };
}

export async function saveRoles(
  tx: Executor,
  postId: string,
  slots: RecruitmentRole[],
) {
  await tx.query(
    'DELETE FROM recruitment_roles WHERE recruitment_id=$1 AND NOT (id=ANY($2::uuid[]))',
    [postId, slots.map((s) => s.id)],
  );
  for (const [position, slot] of slots.entries()) {
    await tx.query(
      `INSERT INTO recruitment_roles(id,recruitment_id,name,capacity,external_filled,position,skills)
      VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,capacity=EXCLUDED.capacity,
      external_filled=EXCLUDED.external_filled,position=EXCLUDED.position,skills=EXCLUDED.skills`,
      [
        slot.id,
        postId,
        slot.name,
        slot.capacity,
        slot.external_filled,
        position,
        slot.skills ?? [],
      ],
    );
  }
}
