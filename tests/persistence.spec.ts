import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('after server restart: requests, messages, membership and notification read state persist', async ({
  browser,
}) => {
  test.skip(
    process.env.RUN_PERSISTENCE_CHECK !== 'true',
    'Run after remaining-checklist and a test-server restart.',
  );
  const origin = process.env.TEST_BASE_URL || 'http://localhost:3000';
  const { id, member, post } = JSON.parse(
    await readFile('work/qa-20260929/persistence.json', 'utf8'),
  );
  const owner = await browser.newContext({
    storageState: 'work/qa-20260929/owner.json',
  });
  const candidate = await browser.newContext({
    storageState: 'work/qa-20260929/candidate.json',
  });
  const res = await owner.request.get(`${origin}/api/connections/${id}`);
  expect(res.status()).toBe(200);
  const history = await res.json();
  expect(history.connection.status).toBe('left');
  expect(history.messages.map((m: { body: string }) => m.body)).toContain(
    '재시작 후에도 남아야 하는 메시지',
  );
  const joined = await (
    await owner.request.get(`${origin}/api/connections/${member}`)
  ).json();
  expect(joined.connection.status).toBe('joined');
  expect(joined.connection.owner_confirmed).toBe(true);
  expect(joined.connection.candidate_confirmed).toBe(true);
  expect(
    (await (await candidate.request.get(`${origin}/api/notifications`)).json())
      .count,
  ).toBe(0);
  const page = await owner.newPage();
  await page.goto(`${origin}/recruitments/${post}`);
  await expect(page.locator('.details')).toContainText('1 / 1명 확정');
  await expect(page.locator('.detail-main>.card-top')).toContainText(
    '모집마감',
  );
  await owner.close();
  await candidate.close();
});
