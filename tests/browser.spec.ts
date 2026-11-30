import { test, expect } from '@playwright/test';
test('search, recommendation, create role recruitment, ownership, close and reopen', async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const origin = process.env.TEST_BASE_URL || 'http://localhost:3000';
  const denied = await request.post(`${origin}/api/projects`, {
    headers: { Origin: origin },
    data: {},
  });
  expect(denied.status()).toBe(401);
  const csrf = await request.post(`${origin}/api/auth/demo`, {
    headers: { Origin: 'https://wrong.example' },
  });
  expect(csrf.status()).toBe(403);
  await page.goto(origin);
  await expect(page.locator('.recruitment-card')).toHaveCount(6);
  await page.getByRole('textbox', { name: '모집글 검색' }).fill('김교수 팀플');
  await page.getByRole('button', { name: '검색', exact: true }).click();
  await expect(page.locator('.recruitment-card')).toHaveCount(1);
  await expect(page.locator('.recruitment-card')).toContainText('데이터마이닝');
  await page.goto(`${origin}/login`);
  await page.getByRole('button', { name: '개발용 예시 계정으로 체험' }).click();
  await expect(page).toHaveURL(origin + '/');
  await page.getByRole('link', { name: 'AI 추천', exact: true }).click();
  await expect(page.locator('.recruitment-card')).toHaveCount(6);
  await expect(page.locator('.recommendation-notice')).toContainText(
    '조건 기반 추천',
  );
  await page.goto(
    `${origin}/people?post=30000000-0000-4000-8000-000000000001&sort=ai`,
  );
  await expect(page.locator('.person-card')).toHaveCount(2);
  await expect(page.locator('.results-toolbar')).toContainText(
    '백엔드 추천 후보',
  );
  // Server rejects mutation even when client bypasses the UI.
  const forbidden = await page.request.patch(
    `${origin}/api/recruitments/30000000-0000-4000-8000-000000000002`,
    { headers: { Origin: origin }, data: { status: 'closed' } },
  );
  expect(forbidden.status()).toBe(403);
  await page.goto(
    `${origin}/recruitments/new?project=20000000-0000-4000-8000-000000000001`,
  );
  await page
    .getByLabel('모집글 제목')
    .fill('브라우저 검증용 데이터 분석 팀원 모집');
  await page.getByLabel('모집 역할', { exact: true }).fill('데이터 분석');
  await page
    .getByLabel('함께할 일과 참여 조건')
    .fill('실제 저장과 역할별 모집 상태를 확인하기 위한 자동 테스트입니다.');
  await page.getByLabel('필요 역량').fill('Python, SQL');
  await page.getByLabel('관심분야').fill('교육');
  await page.getByLabel('모집 마감일').fill('2027-12-31');
  await page.getByRole('button', { name: '모집 시작하기' }).click();
  await expect(page).toHaveURL(/recruitments\/[0-9a-f-]{36}$/);
  const newURL = page.url();
  await expect(
    page.getByRole('heading', {
      name: '브라우저 검증용 데이터 분석 팀원 모집',
    }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', {
      name: '브라우저 검증용 데이터 분석 팀원 모집',
    }),
  ).toBeVisible();
  await expect(page.locator('.sibling-list a')).toHaveCount(2);
  await page.getByRole('button', { name: '모집 마감하기' }).click();
  await expect(page.locator('.detail-main>.card-top')).toContainText(
    '모집마감',
  );
  await page.getByRole('button', { name: '다시 모집하기' }).click();
  await expect(page.locator('.detail-main>.card-top')).toContainText('모집중');
  await page.goto(`${origin}/dashboard`);
  await expect(page.locator('.management-row')).toHaveCount(3);
  await page.goto(`${origin}/profile`);
  await expect(page.getByText('아주대 이메일 인증 완료')).toBeVisible();
  for (const field of ['수강 과목', '주당 참여 가능 시간', '현재 참여 상태'])
    await expect(page.getByLabel(field, { exact: true })).toHaveCount(0);
  await page
    .getByLabel('한 줄 소개')
    .fill('교육과 AI를 활용한 프로젝트를 함께 만들고 싶어요.');
  await page.getByRole('button', { name: '프로필 저장' }).click();
  await expect(page.getByRole('status')).toContainText('프로필을 저장했어요.');
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [
    '/',
    '/people',
    '/dashboard',
    '/profile',
    newURL.replace(origin, ''),
  ]) {
    await page.goto(`${origin}${path}`);
    await expect(page.locator('h1')).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
  }
  await page.goto(origin);
  await page.screenshot({ path: 'work/home-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto(`${origin}/dashboard`);
  await page.screenshot({ path: 'work/dashboard-desktop.png', fullPage: true });
  expect(errors).toEqual([]);
});
