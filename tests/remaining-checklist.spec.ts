import { test, expect, type BrowserContext } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

test('remaining checklist: invitation withdrawal/decline, moderation, capacity, notifications and persistence setup', async ({
  browser,
}) => {
  const origin = process.env.TEST_BASE_URL || 'http://localhost:3000';
  const owner = await browser.newContext(),
    candidate = await browser.newContext();
  const a = await owner.newPage(),
    b = await candidate.newPage();
  const errors: string[] = [];
  for (const page of [a, b]) {
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('dialog', (d) => d.accept());
  }
  const call = async (
    ctx: BrowserContext,
    path: string,
    data: unknown,
    method = 'POST',
    status = 200,
  ) => {
    const res = await ctx.request.fetch(`${origin}/api/${path}`, {
      method,
      headers: { Origin: origin },
      data,
    });
    expect(res.status(), await res.text()).toBe(status);
    return res.json();
  };
  await call(owner, 'auth/demo', { persona: 'owner' });
  await call(candidate, 'auth/demo', { persona: 'data' });
  const pid = (
    await call(owner, 'projects', {
      title: '[자동점검] 잔여 체크리스트',
      description: '지원과 팀 관리의 예외 상황을 점검하는 가상 프로젝트입니다.',
      category: 'side',
      course: '',
      professor: '',
      section: '',
      current_roles: ['기획'],
    })
  ).id;
  const data = {
    project_id: pid,
    title: '[자동점검] 데이터 팀원 모집',
    role: '데이터 분석',
    description: '함께 프로젝트를 만들 팀원을 모집합니다.',
    skills: ['Python'],
    interests: [],
    capacity: 1,
    weekly_hours: 4,
    mode: 'online',
    deadline: '2099-12-31',
  };
  const post = (await call(owner, 'recruitments', data)).id;
  const cid = '10000000-0000-4000-8000-000000000004';
  const invite = {
    recruitment_id: post,
    kind: 'invitation',
    candidate_id: cid,
    message: '프로젝트에 함께 참여해주세요.',
  };
  const old = (await call(owner, 'connections', invite)).id;
  await call(owner, `connections/${old}`, { action: 'accept' }, 'PATCH', 409);
  await a.goto(`${origin}/connections/${old}`);
  await a.getByRole('button', { name: '제안 철회', exact: true }).click();
  await expect(a.locator('.conversation-heading')).toContainText('취소됨');
  const declined = (await call(owner, 'connections', invite)).id;
  await b.goto(`${origin}/connections/${declined}`);
  await b.getByRole('button', { name: '거절하기', exact: true }).click();
  await expect(b.locator('.conversation-heading')).toContainText('거절됨');
  await call(
    owner,
    `connections/${declined}`,
    { action: 'accept' },
    'PATCH',
    409,
  );
  const post2 = (
    await call(owner, 'recruitments', {
      ...data,
      title: '[자동점검] 차단 및 신고',
    })
  ).id;
  const id = (
    await call(owner, 'connections', { ...invite, recruitment_id: post2 })
  ).id;
  await call(candidate, `connections/${id}`, { action: 'accept' }, 'PATCH');
  await b.goto(`${origin}/connections/${id}`);
  await b.getByRole('button', { name: '상대 차단', exact: true }).click();
  await expect(
    b.getByText('차단된 상대와는 메시지를 주고받을 수 없습니다.'),
  ).toBeVisible();
  await call(
    owner,
    `connections/${id}/messages`,
    { body: '차단 중에는 전송되면 안 됩니다.' },
    'POST',
    403,
  );
  await call(owner, `connections/${id}`, { action: 'confirm' }, 'PATCH', 403);
  const post3 = (
    await call(owner, 'recruitments', {
      ...data,
      title: '[자동점검] 차단 중 신규 제안',
    })
  ).id;
  await call(
    owner,
    'connections',
    { ...invite, recruitment_id: post3 },
    'POST',
    403,
  );
  await b.getByRole('button', { name: '신고하기', exact: true }).click();
  await b.getByLabel('신고 사유').fill('자동 점검용 가상 신고입니다.');
  await b.getByRole('button', { name: '신고 접수', exact: true }).click();
  await expect(b.getByRole('status')).toContainText('신고가 저장되었습니다.');
  await call(
    candidate,
    `connections/${id}/moderation`,
    { action: 'report', reason: '중복 신고는 저장하면 안 됩니다.' },
    'POST',
    409,
  );
  await b.getByRole('button', { name: '차단 해제', exact: true }).click();
  await expect(b.getByLabel('메시지', { exact: true })).toBeVisible();
  await b
    .getByLabel('메시지', { exact: true })
    .fill('재시작 후에도 남아야 하는 메시지');
  await b.getByRole('button', { name: '보내기', exact: true }).click();
  await expect(b.locator('.messages')).toContainText(
    '재시작 후에도 남아야 하는 메시지',
  );
  await a.goto(`${origin}/connections/${id}`);
  await expect(a.locator('.messages')).toContainText(
    '재시작 후에도 남아야 하는 메시지',
  );
  await expect(b.locator('.message.mine small')).toContainText('읽음', {
    timeout: 12000,
  });
  await call(owner, `connections/${id}`, { action: 'confirm' }, 'PATCH');
  await call(candidate, `connections/${id}`, { action: 'confirm' }, 'PATCH');
  await a.reload();
  await a.getByRole('button', { name: '팀원 참여 종료', exact: true }).click();
  await expect(a.locator('.conversation-heading')).toContainText('참여 종료');
  // A second member in another role of this project is persisted for restart checks.
  const member = (
    await call(owner, 'connections', { ...invite, recruitment_id: post3 })
  ).id;
  await call(candidate, `connections/${member}`, { action: 'accept' }, 'PATCH');
  await call(owner, `connections/${member}`, { action: 'confirm' }, 'PATCH');
  await call(
    candidate,
    `connections/${member}`,
    { action: 'confirm' },
    'PATCH',
  );
  await call(owner, `recruitments/${post3}`, { status: 'open' }, 'PATCH', 409);
  await b.goto(`${origin}/notifications`);
  await b.getByRole('button', { name: '모두 읽음', exact: true }).click();
  await expect(b.locator('.unread-dot')).toHaveCount(0);
  await b.reload();
  await expect(b.locator('.unread-dot')).toHaveCount(0);
  expect(
    (await (await candidate.request.get(`${origin}/api/notifications`)).json())
      .count,
  ).toBe(0);
  await a.setViewportSize({ width: 390, height: 844 });
  await a.goto(`${origin}/connections/${id}`);
  await a.getByRole('button', { name: '신고하기', exact: true }).click();
  expect(
    await a.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await mkdir('work/qa-20260929', { recursive: true });
  await owner.storageState({ path: 'work/qa-20260929/owner.json' });
  await candidate.storageState({ path: 'work/qa-20260929/candidate.json' });
  await writeFile(
    'work/qa-20260929/persistence.json',
    JSON.stringify({ id, member, post: post3 }),
  );
  expect(errors).toEqual([]);
  await owner.close();
  await candidate.close();
});
