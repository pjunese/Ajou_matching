import { expect, test } from '@playwright/test';
import { projects } from '../scripts/recommendation-fixtures';

test('역할 추천에서 검색, 역할별 제안과 기존 후보 제외까지 이어진다', async ({
  page,
  baseURL,
}) => {
  test.skip(
    process.env.RECOMMENDATION_LAB !== '1' ||
      baseURL !== 'http://127.0.0.1:3107',
    'Dedicated local fixture server only',
  );
  const [post] = projects;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/login');
  await page.getByRole('button', { name: '개발용 예시 계정으로 체험' }).click();
  await expect(page).toHaveURL(baseURL + '/');
  await page.goto('/people');
  await expect(page.locator('.person-card')).toHaveCount(20);
  const firstName = await page.locator('.person-card h2').first().innerText();
  await page.getByRole('link', { name: '다음', exact: true }).click();
  await expect(page.locator('.person-card h2').first()).not.toHaveText(
    firstName,
  );
  await page.goto('/recruitments/' + post.post);
  await page.getByRole('link', { name: '이 모집에 맞는 팀원 찾기' }).click();
  await expect(page.locator('.results-toolbar')).toContainText(
    '백엔드 추천 후보',
  );
  await page.getByRole('link', { name: /디자이너 ·/ }).click();
  await expect(page.locator('.results-toolbar')).toContainText(
    '디자이너 추천 후보',
  );
  await page.getByRole('textbox', { name: '후보 검색' }).fill('이서윤');
  const card = page.locator('.person-card');
  await expect(card).toHaveCount(1);
  await expect(card.locator('.match-reason')).toContainText('UI designer');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await card.getByRole('button', { name: '합류 제안하기' }).click();
  await expect(card.getByLabel('제안 역할')).toHaveValue(post.roles[1].slot);
  await card
    .getByLabel('함께하고 싶은 이유')
    .fill('프로토타이핑 경험이 길찾기 화면 설계에 잘 맞아요.');
  await card.getByRole('button', { name: '합류 제안하기' }).click();
  await expect(page).toHaveURL(/\/connections\/[0-9a-f-]{36}$/);
  const connection = page.url().split('/').pop();
  try {
    await expect(page.locator('.conversation-post')).toContainText('디자이너');
    await page.goto(
      `/people?post=${post.post}&role=${post.roles[1].slot}&q=이서윤`,
    );
    await expect(page.locator('.person-card')).toHaveCount(0);
  } finally {
    const result = await page.request.patch('/api/connections/' + connection, {
      headers: { Origin: baseURL! },
      data: { action: 'withdraw' },
    });
    expect(result.ok()).toBe(true);
  }
  await page.reload();
  await expect(page.locator('.person-card')).toHaveCount(1);
  const rare = projects[6];
  await page.goto(`/people?post=${rare.post}&role=${rare.roles[1].slot}`);
  await expect(
    page.getByRole('link', { name: '같은 모집에 제안 가능한 전체 후보 보기' }),
  ).toBeVisible();
  await page
    .getByRole('link', { name: '같은 모집에 제안 가능한 전체 후보 보기' })
    .click();
  await expect(page.locator('.person-card')).toHaveCount(20);
  expect(errors).toEqual([]);
});
