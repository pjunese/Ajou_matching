import { visibleCandidateSource } from './repository';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { query, transaction, type Executor } from './db';
import { loadRoles, prepareRoles, saveRoles } from './recruitment-roles';
import { remainingSeats } from './types';
import { AppError } from './auth';
import { koreanDate, recruitmentInput } from './validation';
import type { ConnectionRecord } from './matching-types';
const select = `SELECT c.*, r.title,COALESCE(slot.name,r.role) AS role,r.project_id,p.title AS project_title,p.owner_id,
 u.name AS candidate_name,o.name AS owner_name,
 (SELECT count(*)::int FROM messages m WHERE m.connection_id=c.id AND m.sender_id<>$1 AND m.created_at>COALESCE(CASE WHEN p.owner_id=$1 THEN c.owner_read_at ELSE c.candidate_read_at END,'epoch'::timestamptz)) AS unread
 FROM connections c JOIN recruitments r ON r.id=c.recruitment_id JOIN projects p ON p.id=r.project_id
 LEFT JOIN recruitment_roles slot ON slot.recruitment_id=r.id AND slot.id=COALESCE(c.role_id,r.id)
 JOIN users u ON u.id=c.candidate_id JOIN users o ON o.id=p.owner_id`;
export function listConnections(userId: string) {
  return query<ConnectionRecord>(
    `${select} WHERE (p.owner_id=$1 OR c.candidate_id=$1) ORDER BY c.updated_at DESC,c.id`,
    [userId],
  );
}
export async function getConnection(userId: string, id: string) {
  z.string().uuid().parse(id);
  const c = (
    await query<ConnectionRecord>(
      `${select} WHERE c.id=$2 AND (p.owner_id=$1 OR c.candidate_id=$1)`,
      [userId, id],
    )
  )[0];
  if (!c) throw new AppError('대화에 접근할 수 없습니다.', 404);
  return c;
}
async function notice(tx: Executor, userId: string, id: string, body: string) {
  await tx.query(
    'INSERT INTO notifications(id,user_id,connection_id,body) VALUES($1,$2,$3,$4)',
    [randomUUID(), userId, id, body],
  );
}
async function checkBlock(tx: Executor, a: string, b: string) {
  const rows = await tx.query(
    'SELECT 1 FROM user_blocks WHERE (user_id=$1 AND blocked_id=$2) OR (user_id=$2 AND blocked_id=$1)',
    [a, b],
  );
  if (rows.rows.length)
    throw new AppError(
      '차단된 상대와는 지원·제안·대화를 진행할 수 없습니다.',
      403,
    );
}
interface Post {
  id: string;
  project_id: string;
  owner_id: string;
  status: string;
  deadline: string;
  capacity: number;
  title: string;
}
async function lockPost(tx: Executor, id: string) {
  // Serialize every membership mutation and edit for a project, including different roles.
  const p = (
    await tx.query<{ project_id: string }>(
      'SELECT project_id FROM recruitments WHERE id=$1',
      [id],
    )
  ).rows[0];
  if (!p) throw new AppError('모집글을 찾을 수 없습니다.', 404);
  await tx.query('SELECT id FROM projects WHERE id=$1 FOR UPDATE', [
    p.project_id,
  ]);
  return (
    await tx.query<Post>(
      `SELECT r.*,p.owner_id,to_char(r.deadline,'YYYY-MM-DD') AS deadline FROM recruitments r JOIN projects p ON p.id=r.project_id WHERE r.id=$1 FOR UPDATE OF r`,
      [id],
    )
  ).rows[0];
}
async function assertSpace(
  tx: Executor,
  p: Post,
  candidate: string,
  roleId?: string,
) {
  if (p.status !== 'open' || p.deadline < koreanDate())
    throw new AppError('모집이 마감되었습니다.', 409);
  const roles = await loadRoles(tx, p.id);
  const role = roleId
    ? roles.find((r) => r.id === roleId)
    : roles.length === 1
      ? roles[0]
      : undefined;
  if (!role) throw new AppError('모집 중인 역할을 선택해주세요.', 409);
  if (remainingSeats(role) <= 0)
    throw new AppError(`${role.name} 모집 정원이 찼습니다.`, 409);
  const member = await tx.query(
    "SELECT 1 FROM connections c JOIN recruitments r ON r.id=c.recruitment_id WHERE r.project_id=$1 AND c.candidate_id=$2 AND c.status='joined'",
    [p.project_id, candidate],
  );
  if (member.rows.length)
    throw new AppError('이미 이 프로젝트에 합류한 팀원입니다.', 409);
  return role;
}
export async function createConnection(userId: string, input: unknown) {
  const d = z
    .object({
      recruitment_id: z.string().uuid(),
      role_id: z.string().uuid().optional(),
      candidate_id: z.string().uuid().optional(),
      kind: z.enum(['application', 'invitation']),
      message: z.string().trim().min(5).max(2000),
    })
    .parse(input);
  return transaction(async (tx) => {
    const p = await lockPost(tx, d.recruitment_id);
    const candidate = d.kind === 'application' ? userId : d.candidate_id;
    if (!candidate || candidate === p.owner_id)
      throw new AppError('본인에게 지원·제안할 수 없습니다.');
    if (d.kind === 'invitation' && p.owner_id !== userId)
      throw new AppError('본인 모집글로만 제안할 수 있습니다.', 403);
    const eligible =
      d.kind === 'invitation'
        ? await tx.query(`SELECT 1 ${visibleCandidateSource} AND c.id=$2`, [
            userId,
            candidate,
          ])
        : await tx.query(
            'SELECT 1 FROM users WHERE id=$1 AND school_verified_at IS NOT NULL',
            [candidate],
          );
    if (!eligible.rows.length)
      throw new AppError('현재 지원 또는 제안을 진행할 수 없습니다.', 403);
    await checkBlock(tx, p.owner_id, candidate);
    const role = await assertSpace(tx, p, candidate, d.role_id);
    const exists = await tx.query(
      "SELECT id FROM connections WHERE recruitment_id=$1 AND candidate_id=$2 AND status <> 'withdrawn'",
      [p.id, candidate],
    );
    if (exists.rows.length)
      throw new AppError(
        '이미 지원 또는 제안 이력이 있습니다. 지원·대화에서 확인해주세요.',
        409,
      );
    const id = randomUUID();
    await tx.query(
      'INSERT INTO connections(id,recruitment_id,candidate_id,kind,message,role_id) VALUES($1,$2,$3,$4,$5,$6)',
      [
        id,
        p.id,
        candidate,
        d.kind,
        d.message,
        role.id === p.id ? null : role.id,
      ],
    );
    await notice(
      tx,
      d.kind === 'application' ? p.owner_id : candidate,
      id,
      `${p.title} · 새 ${d.kind === 'application' ? '지원' : '합류 제안'}이 도착했어요.`,
    );
    return { id };
  });
}
export async function actConnection(
  userId: string,
  id: string,
  action: string,
  readThrough?: string,
) {
  const initial = await getConnection(userId, id);
  return transaction(async (tx) => {
    const p = await lockPost(tx, initial.recruitment_id);
    const c = (
      await tx.query<ConnectionRecord>(
        'SELECT * FROM connections WHERE id=$1 FOR UPDATE',
        [id],
      )
    ).rows[0];
    const owner = userId === p.owner_id,
      other = owner ? c.candidate_id : p.owner_id;
    const recipient = c.kind === 'application' ? owner : !owner;
    if (action === 'read') {
      const cutoff = readThrough
        ? z.iso.datetime().parse(readThrough)
        : new Date().toISOString();
      await tx.query(
        `UPDATE connections SET ${owner ? 'owner_read_at' : 'candidate_read_at'}=GREATEST(COALESCE(${owner ? 'owner_read_at' : 'candidate_read_at'},'epoch'::timestamptz),LEAST($2::timestamptz,now())) WHERE id=$1`,
        [id, cutoff],
      );
      await tx.query(
        'UPDATE notifications SET read_at=now() WHERE user_id=$1 AND connection_id=$2 AND read_at IS NULL AND created_at <= $3::timestamptz',
        [userId, id, cutoff],
      );
      return { ok: true };
    }
    let status = c.status,
      text = '';
    if (action === 'accept' || action === 'reject') {
      if (c.status !== 'pending' || !recipient)
        throw new AppError('응답 권한이 없거나 이미 처리된 요청입니다.', 409);
      if (action === 'accept') {
        await checkBlock(tx, userId, other);
        await assertSpace(tx, p, c.candidate_id, c.role_id ?? p.id);
      }
      status = action === 'accept' ? 'accepted' : 'rejected';
      text =
        action === 'accept' ? '대화가 시작되었어요.' : '요청이 거절되었어요.';
    } else if (action === 'withdraw') {
      if (!(c.status === 'accepted' || (c.status === 'pending' && !recipient)))
        throw new AppError('지금은 취소할 수 없습니다.', 409);
      status = 'withdrawn';
      text = '요청 또는 대화가 취소되었어요.';
    } else if (action === 'confirm') {
      if (c.status !== 'accepted')
        throw new AppError(
          '대화 중인 요청에서만 합류를 확인할 수 있습니다.',
          409,
        );
      await checkBlock(tx, userId, other);
      await assertSpace(tx, p, c.candidate_id, c.role_id ?? p.id);
      if (owner ? c.owner_confirmed : c.candidate_confirmed)
        throw new AppError('이미 합류 의사를 확인했습니다.', 409);
      await tx.query(
        `UPDATE connections SET ${owner ? 'owner_confirmed' : 'candidate_confirmed'}=true WHERE id=$1`,
        [id],
      );
      if (owner ? c.candidate_confirmed : c.owner_confirmed) {
        status = 'joined';
        text = '양쪽 확인이 완료되어 팀에 합류했어요.';
      } else
        text =
          '상대가 합류 의사를 확인했어요. 내용을 확인하고 합류를 확정해주세요.';
    } else if (action === 'leave') {
      if (c.status !== 'joined')
        throw new AppError('합류한 팀원만 참여를 종료할 수 있습니다.', 409);
      status = 'left';
      text = '프로젝트 참여가 종료되었어요. 모집 재개는 모집자가 결정합니다.';
    } else throw new AppError('지원하지 않는 동작입니다.');
    await tx.query(
      'UPDATE connections SET status=$2,updated_at=now() WHERE id=$1',
      [id, status],
    );
    if (status === 'joined')
      await tx.query(
        "UPDATE recruitments SET status='closed',updated_at=now() WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM recruitment_role_status WHERE recruitment_id=$1 AND joined+external_filled<capacity)",
        [p.id],
      );
    await notice(tx, other, id, `${p.title} · ${text}`);
    return { ok: true, status };
  });
}
export async function sendMessage(userId: string, id: string, input: unknown) {
  const body = z.string().trim().min(1).max(2000).parse(input);
  const initial = await getConnection(userId, id);
  return transaction(async (tx) => {
    await lockPost(tx, initial.recruitment_id);
    const c = (
      await tx.query<ConnectionRecord>(
        'SELECT * FROM connections WHERE id=$1 FOR UPDATE',
        [id],
      )
    ).rows[0];
    if (!['accepted', 'joined'].includes(c.status))
      throw new AppError('수락된 대화방에서만 메시지를 보낼 수 있습니다.', 409);
    const other =
      userId === initial.owner_id ? c.candidate_id : initial.owner_id;
    await checkBlock(tx, userId, other);
    const recent = await tx.query(
      "SELECT 1 FROM messages WHERE sender_id=$1 AND created_at>now()-interval '1 second'",
      [userId],
    );
    if (recent.rows.length)
      throw new AppError('메시지를 잠시 뒤 다시 보내주세요.', 429);
    await tx.query(
      'INSERT INTO messages(id,connection_id,sender_id,body) VALUES($1,$2,$3,$4)',
      [randomUUID(), id, userId, body],
    );
    await tx.query('UPDATE connections SET updated_at=now() WHERE id=$1', [id]);
    // One unread message notification per conversation avoids flooding the inbox.
    const existing = await tx.query(
      "SELECT 1 FROM notifications WHERE user_id=$1 AND connection_id=$2 AND body='새 메시지가 도착했어요.' AND read_at IS NULL",
      [other, id],
    );
    if (!existing.rows.length)
      await notice(tx, other, id, '새 메시지가 도착했어요.');
    return { ok: true };
  });
}
export async function conversation(userId: string, id: string) {
  const readThrough = new Date().toISOString();
  const connection = await getConnection(userId, id);
  const messages = await query<{
    id: string;
    sender_id: string;
    body: string;
    created_at: string;
  }>(
    `SELECT * FROM (SELECT id,sender_id,body,created_at FROM messages WHERE connection_id=$1 ORDER BY created_at DESC,id DESC LIMIT 200) m ORDER BY created_at,id`,
    [id],
  );
  const other =
    userId === connection.owner_id
      ? connection.candidate_id
      : connection.owner_id;
  const blocks = await query<{ user_id: string }>(
    'SELECT user_id FROM user_blocks WHERE (user_id=$1 AND blocked_id=$2) OR (user_id=$2 AND blocked_id=$1)',
    [userId, other],
  );
  return {
    connection,
    readThrough,
    messages,
    blocked: !!blocks.length,
    blockedByMe: blocks.some((b) => b.user_id === userId),
  };
}
export async function moderation(
  userId: string,
  id: string,
  action: string,
  reason?: unknown,
) {
  const c = await getConnection(userId, id),
    other = userId === c.owner_id ? c.candidate_id : c.owner_id;
  return transaction(async (tx) => {
    await lockPost(tx, c.recruitment_id);
    if (action === 'block')
      await tx.query(
        'INSERT INTO user_blocks(user_id,blocked_id) VALUES($1,$2) ON CONFLICT DO NOTHING',
        [userId, other],
      );
    else if (action === 'unblock')
      await tx.query(
        'DELETE FROM user_blocks WHERE user_id=$1 AND blocked_id=$2',
        [userId, other],
      );
    else if (action === 'report') {
      const text = z.string().trim().min(5).max(1000).parse(reason);
      const exists = await tx.query(
        'SELECT 1 FROM reports WHERE reporter_id=$1 AND connection_id=$2',
        [userId, id],
      );
      if (exists.rows.length)
        throw new AppError('이미 접수한 신고입니다.', 409);
      await tx.query(
        'INSERT INTO reports(id,reporter_id,connection_id,reason) VALUES($1,$2,$3,$4)',
        [randomUUID(), userId, id, text],
      );
    } else throw new AppError('지원하지 않는 동작입니다.');
    return { ok: true };
  });
}
export async function createRecruitment(userId: string, input: unknown) {
  const d = recruitmentInput.parse(input);
  if (d.deadline < koreanDate())
    throw new AppError('마감일은 오늘 이후로 설정해주세요.');
  return transaction(async (tx) => {
    const owner = await tx.query(
      'SELECT id FROM projects WHERE id=$1 AND owner_id=$2 FOR UPDATE',
      [d.project_id, userId],
    );
    if (!owner.rows.length)
      throw new AppError('본인 프로젝트에만 모집글을 작성할 수 있어요.', 403);
    const id = randomUUID();
    const roles = prepareRoles(id, d, []);
    await tx.query(
      `INSERT INTO recruitments(id,project_id,title,role,description,skills,interests,capacity,weekly_hours,mode,deadline,status)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        id,
        d.project_id,
        d.title,
        roles.names,
        d.description,
        d.skills,
        d.interests,
        roles.capacity,
        d.weekly_hours,
        d.mode,
        d.deadline,
        roles.filled === roles.capacity ? 'closed' : 'open',
      ],
    );
    await saveRoles(tx, id, roles.slots);
    return { id };
  });
}
export async function editRecruitment(
  userId: string,
  id: string,
  input: unknown,
) {
  const d = recruitmentInput.parse(input);
  return transaction(async (tx) => {
    const p = await lockPost(tx, id);
    if (p.owner_id !== userId || p.project_id !== d.project_id)
      throw new AppError('본인 모집글만 수정할 수 있습니다.', 403);
    if (d.deadline < koreanDate())
      throw new AppError('마감일은 오늘 이후로 설정해주세요.');
    const roles = prepareRoles(id, d, await loadRoles(tx, id));
    await saveRoles(tx, id, roles.slots);
    await tx.query(
      `UPDATE recruitments SET title=$2,role=$3,description=$4,skills=$5,interests=$6,capacity=$7,weekly_hours=$8,mode=$9,deadline=$10,updated_at=now(),status=CASE WHEN $7::integer<=$11::integer THEN 'closed' ELSE status END WHERE id=$1`,
      [
        id,
        d.title,
        roles.names,
        d.description,
        d.skills,
        d.interests,
        roles.capacity,
        d.weekly_hours,
        d.mode,
        d.deadline,
        roles.filled,
      ],
    );
    return { id };
  });
}
export async function setRecruitmentStatus(
  userId: string,
  id: string,
  status: string,
) {
  if (!['open', 'closed'].includes(status))
    throw new AppError('올바른 모집 상태가 아닙니다.');
  return transaction(async (tx) => {
    const p = await lockPost(tx, id);
    if (p.owner_id !== userId)
      throw new AppError('본인 모집글만 변경할 수 있습니다.', 403);
    if (status === 'open') {
      const roles = await loadRoles(tx, id);
      if (
        p.deadline < koreanDate() ||
        roles.every((r) => remainingSeats(r) <= 0)
      )
        throw new AppError(
          '마감일과 모집 정원을 수정한 뒤 다시 모집해주세요.',
          409,
        );
    }
    await tx.query(
      'UPDATE recruitments SET status=$2,updated_at=now() WHERE id=$1',
      [id, status],
    );
    return { ok: true };
  });
}
