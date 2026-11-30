import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
process.env.PGLITE_DIR = 'memory://';
Object.assign(process.env, { NODE_ENV: 'test' });
process.env.APP_SECRET = 'test-secret-at-least-thirty-two-characters';
import { schoolForEmail } from '../src/lib/schools';
import { recruitmentInput } from '../src/lib/validation';
import { matchProfile, rankPosts, cosine } from '../src/lib/recommendation';
import { query, closeDb } from '../src/lib/db';
import { recruitments, isOpen } from '../src/lib/repository';
import { sendVerification, verifySchool } from '../src/lib/verification';
import nodemailer from 'nodemailer';
import { createHmac } from 'node:crypto';
import type { User } from '../src/lib/types';
after(async () => {
  await closeDb();
});
test('school domain must match exactly', () => {
  assert.equal(schoolForEmail('student@ajou.ac.kr')?.name, '아주대');
  assert.equal(schoolForEmail(' student@KYONGGI.AC.KR ')?.name, '경기대');
  for (const value of [
    'student@fakeajou.ac.kr',
    'student@ajou.ac.kr.evil.com',
    'student@sub.ajou.ac.kr',
    'student@fakekyonggi.ac.kr',
    'student@sub.kyonggi.ac.kr',
    'student@kyonggi.ac.kr.other.com',
    'student@test.com@kyonggi.ac.kr',
    '@ajou.ac.kr',
    'student@gmail.com',
  ])
    assert.equal(schoolForEmail(value), undefined);
});
test('matching uses the same profile signals for new and legacy accounts', () => {
  const profile = {
    skills: ['Python'],
    interests: ['교육'],
    roles: ['백엔드'],
  };
  const post = {
    skills: ['Python'],
    interests: ['교육'],
    role: '백엔드',
    course: '데이터마이닝',
    weekly_hours: 6,
  };
  const match = matchProfile(profile, post);
  assert.deepEqual(match, {
    score: 100,
    reasons: [
      '희망 역할 ‘백엔드’와 일치해요',
      'Python 역량이 맞아요',
      '교육에 함께 관심이 있어요',
    ],
  });
  const legacy = { ...profile, courses: [post.course], available_hours: 8 };
  assert.deepEqual(matchProfile(legacy, post), match);
  assert.equal(cosine([1, 0], [1, 0]), 1);
  assert.equal(cosine([0, 0], [1, 0]), 0);
});
test('invalid capacity and missing project rejected', () => {
  assert.equal(recruitmentInput.safeParse({ capacity: 0 }).success, false);
});
test('role posts share a project, professor and synonym search work, ranking preserves every result', async () => {
  const uid = randomUUID(),
    pid = randomUUID();
  await query('INSERT INTO users(id,email,name) VALUES($1,$2,$3)', [
    uid,
    'search@example.test',
    '검색테스트',
  ]);
  await query(
    `INSERT INTO projects(id,owner_id,title,description,category,course,professor) VALUES($1,$2,'환경 분석','환경 분석 팀 프로젝트','course','데이터마이닝','이교수')`,
    [pid, uid],
  );
  for (const role of ['백엔드', '디자인'])
    await query(
      `INSERT INTO recruitments(id,project_id,title,role,description,capacity,weekly_hours,mode,deadline) VALUES($1,$2,$3,$3,'상세 프로젝트 설명입니다',1,4,'online','2099-12-31')`,
      [randomUUID(), pid, role],
    );
  assert.equal((await recruitments('데이터마이닝 팀플')).length, 2);
  assert.equal((await recruitments('이교수 팀플')).length, 2);
  assert.equal((await recruitments("' OR true --")).length, 0);
  const posts = await recruitments();
  const user = {
    skills: [],
    interests: [],
    roles: ['디자인'],
  } as unknown as User;
  const ranked = await rankPosts(posts, user);
  assert.equal(ranked.items.length, 2);
  assert.equal(ranked.items[0].post.role, '디자인');
  assert.equal(ranked.ai, false);
  assert.deepEqual(
    new Set(ranked.items.map((v) => v.post.id)),
    new Set(posts.map((v) => v.id)),
  );
  await query(`UPDATE recruitments SET status='closed' WHERE id=$1`, [
    posts[0].id,
  ]);
  assert.equal((await recruitments()).length, 2);
  assert.equal((await recruitments('', '', 'open')).length, 1);
  assert.equal(isOpen({ status: 'open', deadline: '2000-01-01' }), false);
});
test('school verification is expiring, attempt limited, one use, and duplicate resistant', async () => {
  const uid = randomUUID(),
    uid2 = randomUUID(),
    email = 'verify@ajou.ac.kr',
    code = '123456';
  for (const id of [uid, uid2])
    await query('INSERT INTO users(id,email,name) VALUES($1,$2,$3)', [
      id,
      `${id}@test.invalid`,
      '검증',
    ]);
  const hash = (id: string) =>
    createHmac('sha256', process.env.APP_SECRET!)
      .update(`${id}:${email}:${code}`)
      .digest('hex');
  await query(
    `INSERT INTO school_verifications(user_id,email,code_hash,expires_at) VALUES($1,$2,$3,now()+interval '1 minute')`,
    [uid, email, hash(uid)],
  );
  await assert.rejects(() => verifySchool(uid, '000000'));
  await verifySchool(uid, code);
  await assert.rejects(() => verifySchool(uid, code));
  const user = (
    await query<{ school_email: string }>(
      'SELECT school_email FROM users WHERE id=$1',
      [uid],
    )
  )[0];
  assert.equal(user.school_email, email);
  await query(
    `INSERT INTO school_verifications(user_id,email,code_hash,expires_at,attempts) VALUES($1,$2,$3,now()+interval '1 minute',5)`,
    [uid2, email, hash(uid2)],
  );
  await assert.rejects(() => verifySchool(uid2, code));
  await query('UPDATE school_verifications SET attempts=0 WHERE user_id=$1', [
    uid2,
  ]);
  await assert.rejects(() => verifySchool(uid2, code), {
    status: 409,
    message: /다른 Google 계정/,
  });
  const [second] = await query<{ school_verified_at: string | null }>(
    'SELECT school_verified_at FROM users WHERE id=$1',
    [uid2],
  );
  assert.equal(second.school_verified_at, null);
});

test('경기대 메일로 발급한 코드로만 계정을 인증한다', async (t) => {
  const id = randomUUID(),
    email = 'tester@kyonggi.ac.kr';
  await query('INSERT INTO users(id,email,name) VALUES($1,$2,$3)', [
    id,
    'kyonggi-test@example.test',
    '학교 인증 테스트',
  ]);
  const previous = process.env.SMTP_HOST;
  process.env.SMTP_HOST = 'mock.invalid';
  t.after(() => {
    if (previous === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = previous;
  });
  let code = '';
  const transport = t.mock.method(nodemailer, 'createTransport', () => ({
    sendMail: async (mail: { to: string; subject: string; text: string }) => {
      assert.equal(mail.to, email);
      assert.match(mail.subject, /경기대/);
      code = mail.text.match(/\d{6}/)?.[0] ?? '';
    },
  }));
  await assert.rejects(
    () => sendVerification(id, 'tester@other.ac.kr'),
    /학교메일/,
  );
  assert.equal(transport.mock.callCount(), 0);
  await sendVerification(id, '  Tester@KYONGGI.AC.KR ');
  assert.match(code, /^\d{6}$/);
  await assert.rejects(() => sendVerification(id, email), /60초/);
  assert.equal(transport.mock.callCount(), 1);
  await verifySchool(id, code);
  const [user] = await query<{ school_email: string; verified: boolean }>(
    'SELECT school_email,school_verified_at IS NOT NULL AS verified FROM users WHERE id=$1',
    [id],
  );
  assert.deepEqual(user, { school_email: email, verified: true });
  await assert.rejects(() => verifySchool(id, code));
});

test('recipient quota is shared across accounts and resets on the next Seoul calendar day', async (t) => {
  const ids = Array.from({ length: 6 }, () => randomUUID());
  for (const id of ids)
    await query('INSERT INTO users(id,email,name) VALUES($1,$2,$3)', [
      id,
      `${id}@test.invalid`,
      '발송 한도 테스트',
    ]);
  const previous = process.env.SMTP_HOST;
  process.env.SMTP_HOST = 'mock.invalid';
  t.after(() => {
    if (previous === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = previous;
  });
  const smtp = t.mock.method(nodemailer, 'createTransport', () => ({
    sendMail: async () => ({}),
  }));
  const mailbox = 'quota@ajou.ac.kr';
  await sendVerification(ids[0], mailbox);
  await assert.rejects(() => sendVerification(ids[0], mailbox), {
    status: 429,
    message: /60초/,
  });
  const results = await Promise.allSettled(
    ids
      .slice(1)
      .map((id, i) =>
        sendVerification(
          id,
          i % 2 ? ' QUOTA@AJOU.AC.KR ' : 'quota+tag@ajou.ac.kr',
        ),
      ),
  );
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 4);
  const denied = results.findIndex((r) => r.status === 'rejected');
  const failure = results[denied];
  assert.ok(failure.status === 'rejected');
  assert.equal(failure.reason.status, 429);
  assert.match(failure.reason.message, /5회/);
  assert.equal(smtp.mock.callCount(), 5);
  const blockedUser = ids[denied + 1];
  assert.equal(
    (
      await query('SELECT 1 FROM school_verifications WHERE user_id=$1', [
        blockedUser,
      ])
    ).length,
    0,
  );
  await query(
    "UPDATE school_mail_daily_quota SET send_day=send_day-1 WHERE sends=5 AND send_day=(now() AT TIME ZONE 'Asia/Seoul')::date",
  );
  await sendVerification(blockedUser, mailbox);
  assert.equal(smtp.mock.callCount(), 6);
});
