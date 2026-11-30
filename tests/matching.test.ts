import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
process.env.PGLITE_DIR = 'memory://';
Object.assign(process.env, { NODE_ENV: 'test' });
import { query, closeDb } from '../src/lib/db';
import {
  createRecruitment,
  createConnection,
  actConnection,
  sendMessage,
  conversation,
  moderation,
  editRecruitment,
  setRecruitmentStatus,
} from '../src/lib/matching';
import {
  publicCandidates,
  recruitment,
  recruitments,
} from '../src/lib/repository';
import { remainingSeats } from '../src/lib/types';
after(closeDb);
async function fixture(capacity = 1) {
  const [owner, a, b, project, post] = Array.from({ length: 5 }, () =>
    randomUUID(),
  );
  for (const id of [owner, a, b])
    await query(
      "INSERT INTO users(id,email,name,school_email,school_verified_at,profile_public) VALUES($1,$2,'테스터',$3,now(),true)",
      [id, `${id}@test.invalid`, `${id}@ajou.ac.kr`],
    );
  await query(
    "INSERT INTO projects(id,owner_id,title,description,category) VALUES($1,$2,'프로젝트','테스트 프로젝트 상세 소개','side')",
    [project, owner],
  );
  await query(
    "INSERT INTO recruitments(id,project_id,title,role,description,capacity,weekly_hours,mode,deadline) VALUES($1,$2,'팀원 모집','개발','함께 개발하는 프로젝트입니다.',$3,4,'online','2099-12-31')",
    [post, project, capacity],
  );
  return { owner, a, b, project, post };
}
const request = (post: string) => ({
  recruitment_id: post,
  kind: 'application',
  message: '함께 프로젝트를 개발하고 싶어요.',
});
test('application: permissions, chat, dual confirmation, notification, leave and reopening', async () => {
  const f = await fixture();
  const { id } = await createConnection(f.a, request(f.post));
  await assert.rejects(() => createConnection(f.a, request(f.post)));
  await assert.rejects(() => createConnection(f.owner, request(f.post)));
  await assert.rejects(() => conversation(f.b, id));
  await assert.rejects(() => sendMessage(f.a, id, '수락 전 메시지'));
  await assert.rejects(() => actConnection(f.a, id, 'accept'));
  await actConnection(f.owner, id, 'accept');
  await sendMessage(f.a, id, '안녕하세요. 일정 협의 부탁드려요.');
  assert.equal((await conversation(f.owner, id)).messages.length, 1);
  assert.equal((await conversation(f.owner, id)).connection.unread, 1);
  await actConnection(f.owner, id, 'read');
  assert.equal((await conversation(f.owner, id)).connection.unread, 0);
  await actConnection(f.owner, id, 'confirm');
  assert.equal((await conversation(f.a, id)).connection.status, 'accepted');
  await actConnection(f.a, id, 'confirm');
  assert.equal((await conversation(f.a, id)).connection.status, 'joined');
  assert.equal(
    (
      await query<{ status: string }>(
        'SELECT status FROM recruitments WHERE id=$1',
        [f.post],
      )
    )[0].status,
    'closed',
  );
  await assert.rejects(() => setRecruitmentStatus(f.owner, f.post, 'open'));
  await actConnection(f.a, id, 'leave');
  await setRecruitmentStatus(f.owner, f.post, 'open');
  assert.equal((await conversation(f.a, id)).connection.status, 'left');
  await assert.rejects(() => sendMessage(f.a, id, '종료 후 메시지'));
});
test('invitation recipient, decline/withdraw, blocking and reporting', async () => {
  const f = await fixture(2);
  await assert.rejects(() =>
    createConnection(f.b, {
      ...request(f.post),
      kind: 'invitation',
      candidate_id: f.a,
    }),
  );
  const { id } = await createConnection(f.owner, {
    ...request(f.post),
    kind: 'invitation',
    candidate_id: f.a,
  });
  await assert.rejects(() => actConnection(f.owner, id, 'accept'));
  await moderation(f.a, id, 'block');
  await assert.rejects(() => actConnection(f.a, id, 'accept'));
  await moderation(f.a, id, 'unblock');
  await actConnection(f.a, id, 'accept');
  await moderation(f.a, id, 'block');
  await assert.rejects(() =>
    sendMessage(f.owner, id, '차단된 상대에게 메시지'),
  );
  await moderation(f.a, id, 'report', '원하지 않는 연락을 반복했습니다.');
  await assert.rejects(() =>
    moderation(f.a, id, 'report', '같은 신고를 다시 접수합니다.'),
  );
  await assert.rejects(() => moderation(f.b, id, 'block'));
  await actConnection(f.owner, id, 'withdraw');
  await assert.rejects(() => actConnection(f.a, id, 'confirm'));
  const second = await createConnection(f.b, request(f.post));
  await actConnection(f.owner, second.id, 'reject');
  await assert.rejects(() => actConnection(f.owner, second.id, 'accept'));
});
test('concurrent final confirmations cannot overfill capacity', async () => {
  const f = await fixture();
  const a = await createConnection(f.a, request(f.post));
  const b = await createConnection(f.b, request(f.post));
  for (const id of [a.id, b.id]) {
    await actConnection(f.owner, id, 'accept');
    await actConnection(f.owner, id, 'confirm');
  }
  const results = await Promise.allSettled([
    actConnection(f.a, a.id, 'confirm'),
    actConnection(f.b, b.id, 'confirm'),
  ]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  const joined = await query<{ n: number }>(
    "SELECT count(*)::int AS n FROM connections WHERE recruitment_id=$1 AND status='joined'",
    [f.post],
  );
  assert.equal(joined[0].n, 1);
});
test('edit is owner-only, preserves connections and guards confirmed seats', async () => {
  const f = await fixture(2);
  const d = {
    project_id: f.project,
    title: '수정한 모집글',
    role: '백엔드',
    description: '변경한 상세 내용입니다. 함께 만들어보세요.',
    skills: ['SQL'],
    interests: [],
    capacity: 2,
    weekly_hours: 5,
    mode: 'online',
    deadline: '2099-12-31',
  };
  await assert.rejects(() => editRecruitment(f.a, f.post, d));
  const ids = [];
  for (const candidate of [f.a, f.b]) {
    const { id } = await createConnection(candidate, request(f.post));
    ids.push(id);
    await actConnection(f.owner, id, 'accept');
    await actConnection(f.owner, id, 'confirm');
    await actConnection(candidate, id, 'confirm');
  }
  await assert.rejects(() =>
    editRecruitment(f.owner, f.post, { ...d, capacity: 1 }),
  );
  await editRecruitment(f.owner, f.post, d);
  assert.equal((await conversation(f.a, ids[0])).connection.title, d.title);
  await assert.rejects(() =>
    editRecruitment(f.owner, f.post, { ...d, deadline: '2000-01-01' }),
  );
});

test('withdrawal allows a fresh request without changing old messages, notifications or confirmations', async () => {
  const f = await fixture();
  const old = await createConnection(f.a, request(f.post));
  await actConnection(f.owner, old.id, 'accept');
  await sendMessage(f.a, old.id, '이전 대화는 그대로 보관해주세요.');
  await actConnection(f.owner, old.id, 'confirm');
  await actConnection(f.a, old.id, 'withdraw');
  const attempts = await Promise.allSettled([
    createConnection(f.a, {
      ...request(f.post),
      message: '새 일정으로 다시 지원합니다.',
    }),
    createConnection(f.a, request(f.post)),
  ]);
  assert.equal(attempts.filter((r) => r.status === 'fulfilled').length, 1);
  const fresh = attempts.find(
    (r) => r.status === 'fulfilled',
  )! as PromiseFulfilledResult<{ id: string }>;
  assert.notEqual(fresh.value.id, old.id);
  const current = await conversation(f.a, fresh.value.id);
  assert.equal(current.connection.status, 'pending');
  assert.equal(current.connection.owner_confirmed, false);
  assert.equal(current.connection.candidate_confirmed, false);
  assert.equal(current.messages.length, 0);
  const history = await conversation(f.a, old.id);
  assert.equal(history.connection.status, 'withdrawn');
  assert.equal(history.messages.length, 1);
  assert.equal(history.connection.owner_confirmed, true);
  await assert.rejects(() => actConnection(f.owner, old.id, 'accept'));
  await assert.rejects(() =>
    sendMessage(f.a, old.id, '이전 방에 보낼 수 없어야 해요.'),
  );
  const notices = await query<{ connection_id: string }>(
    'SELECT connection_id FROM notifications WHERE user_id=$1',
    [f.owner],
  );
  assert.ok(notices.some((n) => n.connection_id === old.id));
  assert.ok(notices.some((n) => n.connection_id === fresh.value.id));
  await actConnection(f.owner, fresh.value.id, 'reject');
  await assert.rejects(() => createConnection(f.a, request(f.post)));
});

test('reapplication still enforces block, deadline and closure; withdrawn invitation can be sent again', async () => {
  const f = await fixture();
  const old = await createConnection(f.a, request(f.post));
  await actConnection(f.a, old.id, 'withdraw');
  await moderation(f.owner, old.id, 'block');
  await assert.rejects(() => createConnection(f.a, request(f.post)));
  await moderation(f.owner, old.id, 'unblock');
  await setRecruitmentStatus(f.owner, f.post, 'closed');
  await assert.rejects(() => createConnection(f.a, request(f.post)));
  await setRecruitmentStatus(f.owner, f.post, 'open');
  await query("UPDATE recruitments SET deadline='2000-01-01' WHERE id=$1", [
    f.post,
  ]);
  await assert.rejects(() => createConnection(f.a, request(f.post)));
  await query("UPDATE recruitments SET deadline='2099-12-31' WHERE id=$1", [
    f.post,
  ]);
  const invitation = {
    ...request(f.post),
    kind: 'invitation',
    candidate_id: f.a,
  };
  const first = await createConnection(f.owner, invitation);
  await actConnection(f.owner, first.id, 'withdraw');
  const second = await createConnection(f.owner, invitation);
  assert.notEqual(first.id, second.id);
  await assert.rejects(() => createConnection(f.a, request(f.post)));
});

test('한 모집글에서 역할별 합류, 별도 충원, 동시 확정과 전체 마감을 구분한다', async () => {
  const f = await fixture();
  const d = {
    project_id: f.project,
    title: '역할별 모집',
    description: '함께할 백엔드와 디자이너를 구합니다.',
    skills: [],
    interests: [],
    weekly_hours: 4,
    mode: 'online',
    deadline: '2099-12-31',
    role_slots: [
      { name: '백엔드', capacity: 1, external_filled: 0 },
      { name: '디자이너', capacity: 2, external_filled: 1 },
    ],
  };
  const { id } = await createRecruitment(f.owner, d);
  const read = () => recruitment(id);
  let post = await read();
  const [backend, design] = post.role_slots;
  assert.equal(post.capacity, 3);
  assert.ok((await recruitments('디자이너')).some((p) => p.id === id));
  await assert.rejects(() => createConnection(f.a, request(id)), /역할/);
  await assert.rejects(
    () => createConnection(f.a, { ...request(id), role_id: f.post }),
    /역할/,
  );
  const c = await createConnection(f.a, { ...request(id), role_id: design.id });
  const other = await createConnection(f.owner, {
    recruitment_id: id,
    role_id: design.id,
    kind: 'invitation',
    candidate_id: f.b,
    message: '함께 디자인해요',
  });
  await actConnection(f.owner, c.id, 'accept');
  await actConnection(f.b, other.id, 'accept');
  await actConnection(f.owner, c.id, 'confirm');
  await actConnection(f.owner, other.id, 'confirm');
  assert.equal((await read()).role_slots[1].joined, 0);
  const finals = await Promise.allSettled([
    actConnection(f.a, c.id, 'confirm'),
    actConnection(f.b, other.id, 'confirm'),
  ]);
  assert.equal(finals.filter((r) => r.status === 'fulfilled').length, 1);
  post = await read();
  assert.equal(post.status, 'open');
  assert.deepEqual(post.role_slots.map(remainingSeats), [1, 0]);
  assert.equal((await conversation(f.owner, c.id)).connection.role, '디자이너');
  await assert.rejects(
    () => editRecruitment(f.owner, id, { ...d, role_slots: [backend] }),
    /삭제/,
  );
  await assert.rejects(
    () =>
      editRecruitment(f.owner, id, {
        ...d,
        role_slots: [backend, { ...design, capacity: 1 }],
      }),
    /정원/,
  );
  await editRecruitment(f.owner, id, {
    ...d,
    role_slots: [{ ...backend, external_filled: 1 }, design],
  });
  assert.equal((await read()).status, 'closed');
  await assert.rejects(() => setRecruitmentStatus(f.owner, id, 'open'));
  await editRecruitment(f.owner, id, { ...d, role_slots: [backend, design] });
  await setRecruitmentStatus(f.owner, id, 'open');
  assert.deepEqual((await read()).role_slots.map(remainingSeats), [1, 0]);
});

test('기존 모집글을 여러 역할로 나눠도 지원 내역과 선택한 역할을 보존한다', async () => {
  const f = await fixture(3);
  const { id } = await createConnection(f.a, request(f.post));
  const original = await recruitment(f.post);
  assert.equal(original.role_slots.length, 1);
  await editRecruitment(f.owner, f.post, {
    ...original,
    role_slots: [
      { ...original.role_slots[0], name: '백엔드', capacity: 1 },
      { name: '디자이너', capacity: 2 },
    ],
  });
  await actConnection(f.owner, id, 'accept');
  await actConnection(f.a, id, 'confirm');
  await actConnection(f.owner, id, 'confirm');
  assert.equal((await conversation(f.a, id)).connection.role, '백엔드');
  assert.deepEqual(
    (await recruitment(f.post)).role_slots.map(remainingSeats),
    [0, 2],
  );
  await assert.rejects(
    () => createConnection(f.b, { ...request(f.post), role_id: f.post }),
    /정원/,
  );
});

test('경기대 인증자는 아주대 모집글에 지원하고 같은 학교의 공개 프로필만 탐색한다', async () => {
  const f = await fixture();
  await query(
    "UPDATE users SET school_email=id::text || '@kyonggi.ac.kr' WHERE id IN ($1,$2)",
    [f.a, f.b],
  );
  const peers = await publicCandidates(f.a);
  assert.ok(
    peers.some((p) => p.id === f.b && p.school_domain === 'kyonggi.ac.kr'),
  );
  assert.ok(!peers.some((p) => p.id === f.owner));
  assert.ok(!peers.some((p) => 'school_email' in p));
  await assert.rejects(
    () =>
      createConnection(f.owner, {
        ...request(f.post),
        kind: 'invitation',
        candidate_id: f.a,
      }),
    { status: 403 },
  );
  const { id } = await createConnection(f.a, request(f.post));
  await actConnection(f.owner, id, 'accept');
  await sendMessage(f.a, id, '함께 베타 테스트해요.');
  assert.equal((await conversation(f.owner, id)).messages.length, 1);
});
