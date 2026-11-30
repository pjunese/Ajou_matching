import { test, expect } from '@playwright/test';
test('two accounts: edit, apply, chat, confirm membership, invitation, mobile', async ({
  browser,
}) => {
  test.setTimeout(120000);
  const origin = process.env.TEST_BASE_URL || 'http://localhost:3000';
  const owner = await browser.newContext(),
    candidate = await browser.newContext(),
    stranger = await browser.newContext();
  const a = await owner.newPage(),
    b = await candidate.newPage();
  const errors: string[] = [];
  a.on('pageerror', (e) => errors.push(e.message));
  b.on('pageerror', (e) => errors.push(e.message));
  a.on('dialog', (d) => d.accept());
  b.on('dialog', (d) => d.accept());
  const login = async (context: typeof owner, persona: string) => {
    const r = await context.request.post(`${origin}/api/auth/demo`, {
      headers: { Origin: origin },
      data: { persona },
    });
    expect(r.ok()).toBe(true);
  };
  await login(owner, 'owner');
  await login(candidate, 'designer');
  await login(stranger, 'frontend');
  const project = await owner.request.post(`${origin}/api/projects`, {
    headers: { Origin: origin },
    data: {
      title: '[2차 자동점검] 협업 프로젝트',
      description:
        '두 계정의 지원 및 합류 흐름을 확인하는 테스트 프로젝트입니다.',
      category: 'side',
      course: '',
      professor: '',
      section: '',
      current_roles: ['기획'],
    },
  });
  expect(project.ok()).toBe(true);
  const pid = (await project.json()).id;
  const postData = {
    project_id: pid,
    title: '[2차 자동점검] 디자이너 모집',
    role: '디자인',
    description: '지원과 제안, 대화를 통해 함께할 디자이너를 모집합니다.',
    skills: ['Figma'],
    interests: ['교육'],
    capacity: 1,
    weekly_hours: 4,
    mode: 'online',
    deadline: '2099-12-31',
  };
  const post = await owner.request.post(`${origin}/api/recruitments`, {
    headers: { Origin: origin },
    data: postData,
  });
  expect(post.ok()).toBe(true);
  const postId = (await post.json()).id;
  await a.goto(`${origin}/recruitments/${postId}/edit`);
  await a
    .getByLabel('모집글 제목', { exact: true })
    .fill('[2차 자동점검] 수정한 디자인 모집');
  await a.getByRole('button', { name: '모집글 저장' }).click();
  await expect(a).toHaveURL(`${origin}/recruitments/${postId}`);
  await expect(
    a.getByRole('heading', { name: '[2차 자동점검] 수정한 디자인 모집' }),
  ).toBeVisible();
  await b.goto(`${origin}/recruitments/${postId}`);
  await b.getByRole('button', { name: '지원하기', exact: true }).click();
  await b
    .getByLabel('지원 메시지', { exact: true })
    .fill('Figma로 함께 화면을 디자인하고 싶어요.');
  await b.getByRole('button', { name: '지원하기', exact: true }).click();
  await expect(b).toHaveURL(/\/connections\/[0-9a-f-]+$/);
  const cancelledUrl = b.url();
  await b.getByRole('button', { name: '지원 취소', exact: true }).click();
  await expect(b.locator('.conversation-heading')).toContainText('취소됨');
  await a.goto(`${origin}/notifications`);
  await expect(
    a
      .locator(`a[href="${new URL(cancelledUrl).pathname}"]`)
      .filter({ hasText: '요청 또는 대화가 취소되었어요' }),
  ).toBeVisible();
  // Navigate back through the UI too, so a cached detail page cannot hide reapplication.
  await b.getByRole('link', { name: /협업 프로젝트 · 디자인/ }).click();
  await expect(b.getByRole('link', { name: '내 지원·제안 확인' })).toHaveCount(
    0,
  );
  await expect(b).toHaveURL(`${origin}/recruitments/${postId}`);
  await b.getByRole('button', { name: '지원하기', exact: true }).click();
  await b
    .getByLabel('지원 메시지', { exact: true })
    .fill('새로운 일정으로 다시 지원합니다.');
  await b.getByRole('button', { name: '지원하기', exact: true }).click();
  await expect(b).toHaveURL(/\/connections\/[0-9a-f-]+$/);
  expect(b.url()).not.toBe(cancelledUrl);
  expect(
    (
      await (
        await candidate.request.get(
          cancelledUrl.replace('/connections/', '/api/connections/'),
        )
      ).json()
    ).connection.status,
  ).toBe('withdrawn');
  const url = b.url();
  const id = url.split('/').pop();
  expect(
    (await stranger.request.get(`${origin}/api/connections/${id}`)).status(),
  ).toBe(404);
  await a.goto(url);
  await a.getByRole('button', { name: '수락하고 대화하기' }).click();
  await expect(a.locator('.conversation-heading')).toContainText('대화 중');
  await b.reload();
  await b
    .getByLabel('메시지', { exact: true })
    .fill('평일 저녁에 참여할 수 있어요.');
  await b.getByRole('button', { name: '보내기', exact: true }).click();
  await expect(b.locator('.messages')).toContainText(
    '평일 저녁에 참여할 수 있어요.',
  );
  await expect(a.locator('.messages')).toContainText(
    '평일 저녁에 참여할 수 있어요.',
    { timeout: 12000 },
  );
  await a.getByRole('button', { name: '팀 합류 확인', exact: true }).click();
  await expect(
    a.getByRole('button', { name: '팀 합류 확인', exact: true }),
  ).toBeDisabled();
  await b.reload();
  await b.getByRole('button', { name: '팀 합류 확인', exact: true }).click();
  await expect(b.locator('.conversation-heading')).toContainText('합류 완료');
  await a.goto(`${origin}/recruitments/${postId}`);
  await expect(a.locator('.details')).toContainText('1 / 1명 확정');
  await expect(a.locator('.detail-main>.card-top')).toContainText('모집마감');
  await b.goto(`${origin}/dashboard`);
  await expect(b.getByRole('heading', { name: '함께하는 팀' })).toBeVisible();
  await a.getByRole('button', { name: '다시 모집하기', exact: true }).click();
  await expect(a.locator('.form-error[role=alert]')).toContainText('모집 정원');
  await b.goto(url);
  await b.getByRole('button', { name: '팀에서 나가기', exact: true }).click();
  await expect(b.locator('.conversation-heading')).toContainText('참여 종료');
  await a.reload();
  await expect(a.locator('.details')).toContainText('0 / 1명 확정');
  await expect(a.locator('.detail-main>.card-top')).toContainText('모집마감');
  await a.getByRole('button', { name: '다시 모집하기', exact: true }).click();
  await expect(a.locator('.detail-main>.card-top')).toContainText('모집중');
  const invitePost = await owner.request.post(`${origin}/api/recruitments`, {
    headers: { Origin: origin },
    data: {
      ...postData,
      title: '[2차 자동점검] 프론트엔드 제안',
      role: '프론트엔드',
    },
  });
  const inviteId = (await invitePost.json()).id;
  await a.goto(`${origin}/people?post=${inviteId}&q=박도현`);
  await a.getByRole('button', { name: '합류 제안하기', exact: true }).click();
  await a
    .getByLabel('함께하고 싶은 이유')
    .fill('함께 프론트엔드를 개발하고 싶어요.');
  await a.getByRole('button', { name: '합류 제안하기', exact: true }).click();
  await expect(a).toHaveURL(/\/connections\/[0-9a-f-]+$/);
  const invitation = a.url().split('/').pop();
  const accept = await stranger.request.patch(
    `${origin}/api/connections/${invitation}`,
    { headers: { Origin: origin }, data: { action: 'accept' } },
  );
  expect(accept.ok()).toBe(true);
  await a.reload();
  await a.getByRole('button', { name: '상대 차단', exact: true }).click();
  await expect(
    a.getByText('차단된 상대와는 메시지를 주고받을 수 없습니다.'),
  ).toBeVisible();
  await a.getByRole('button', { name: '차단 해제', exact: true }).click();
  await expect(a.getByLabel('메시지', { exact: true })).toBeVisible();
  await a.setViewportSize({ width: 390, height: 844 });
  for (const path of [
    '/',
    '/people',
    `/recruitments/${postId}`,
    '/connections',
    '/notifications',
    '/dashboard',
    `/connections/${invitation}`,
  ]) {
    await a.goto(origin + path);
    expect(
      await a.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
  }
  await a.screenshot({
    path: 'work/phase-two-mobile.png',
    fullPage: true,
    caret: 'initial',
  });
  await a.setViewportSize({ width: 1440, height: 1000 });
  await a.screenshot({
    path: 'work/phase-two-desktop.png',
    fullPage: true,
    caret: 'initial',
  });
  // Leave readable test records, close the spare recruitment to distinguish them from real use.
  await owner.request.patch(`${origin}/api/recruitments/${inviteId}`, {
    headers: { Origin: origin },
    data: { status: 'closed' },
  });
  expect(errors).toEqual([]);
  await owner.close();
  await candidate.close();
  await stranger.close();
});
