import { test, expect } from '@playwright/test';
test('모집자가 역할별 정원을 게시하고 따로 구한 자리를 수정하면 지원 선택에도 반영된다', async ({
  browser,
  baseURL,
}) => {
  const owner = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  const candidate = await browser.newContext({ baseURL });
  try {
    for (const [ctx, persona] of [
      [owner, 'owner'],
      [candidate, 'designer'],
    ] as const) {
      const response = await ctx.request.post('/api/auth/demo', {
        headers: { Origin: baseURL! },
        data: { persona },
      });
      expect(response.ok()).toBeTruthy();
    }
    const page = await owner.newPage();
    await page.goto(
      '/recruitments/new?project=20000000-0000-4000-8000-000000000001',
    );
    await page.getByLabel('모집글 제목').fill('역할별 팀원 모집');
    await page.getByLabel('모집 역할', { exact: true }).fill('백엔드');
    await page.getByRole('button', { name: '역할 추가', exact: true }).click();
    await page.getByLabel('모집 역할', { exact: true }).nth(1).fill('디자이너');
    await page.getByLabel('모집 인원', { exact: true }).nth(1).fill('2');
    await page
      .getByLabel('함께할 일과 참여 조건')
      .fill('함께 프로젝트를 설계하고 팀원을 구합니다.');
    await page
      .getByLabel('역할별 역량 (선택)')
      .nth(1)
      .fill('피그마, 프로토타이핑');
    await page.getByLabel('모집 마감일').fill('2099-12-31');
    await page.getByRole('button', { name: '모집 시작하기' }).click();
    await expect(page).toHaveURL(/recruitments\/[\da-f-]{36}$/);
    const url = page.url();
    await expect(page.locator('.role-progress li').nth(1)).toHaveText(
      /디자이너.*0\/2명 확정/,
    );
    await expect(page.locator('.detail-aside a[href*="/edit"]')).toHaveCount(1);
    await page.getByRole('link', { name: '모집글 수정', exact: true }).click();
    await expect(page.getByLabel('역할별 역량 (선택)').nth(1)).toHaveValue(
      '피그마, 프로토타이핑',
    );
    await page.getByLabel('직접 구한 인원', { exact: true }).first().fill('1');
    await page.getByRole('button', { name: '모집글 저장' }).click();
    await expect(page.locator('.role-progress li').first()).toHaveText(
      /백엔드.*충원 완료/,
    );
    const applicant = await candidate.newPage();
    await applicant.goto(url);
    await applicant
      .getByRole('button', { name: '지원하기', exact: true })
      .click();
    await expect(
      applicant.getByRole('option', { name: /백엔드.*충원 완료/ }),
    ).toHaveJSProperty('disabled', true);
    await applicant
      .getByLabel('지원 역할')
      .selectOption({ label: '디자이너 · 2자리 남음' });
    await applicant
      .getByLabel('지원 메시지')
      .fill('디자이너 역할로 함께하고 싶습니다.');
    await applicant
      .getByRole('button', { name: '지원하기', exact: true })
      .click();
    await expect(applicant).toHaveURL(/connections\/[\da-f-]{36}$/);
    await expect(applicant.locator('.conversation-post')).toContainText(
      '디자이너',
    );
  } finally {
    await owner.close();
    await candidate.close();
  }
});
