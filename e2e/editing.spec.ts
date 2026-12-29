import { expect, test } from '@playwright/test';
import { button, direct, host, joinByLink, person } from './people';

test('the board maker survives a reload and a lost party', async ({ browser }) => {
  const { page } = await person(browser), name = page.getByLabel('Quiz name');
  const code = await host(page, 'Mochi');
  await button(page, 'Settings').click();
  await button(page, 'New quiz').click();
  await name.fill('Half done');
  await page.waitForTimeout(500);
  await page.reload();
  await expect(name).toHaveValue('Half done');
  expect(page.url()).toContain(code);

  // The server forgets the party while the host is typing. Leaving as the only player deletes it, like a restart would.
  await name.fill('Almost done');
  expect(await direct(page, code, { type: 'leave' })).toBe(200);
  await expect(page.getByText('The old party ended')).toBeVisible();
  await expect(page).not.toHaveURL(new RegExp(code));
  await expect(name).toHaveValue('Almost done');

  // The same, but noticed only by a reload.
  const second = page.url().slice(-5);
  await page.route('**/events', (r) => r.abort());
  expect(await direct(page, second, { type: 'leave' })).toBe(200);
  await page.unroute('**/events');
  await page.reload();
  await expect(name).toHaveValue('Almost done');
  await button(page, 'OK').click();

  // Closed on purpose, it stays closed.
  await button(page, 'Lobby').click();
  await expect(page.locator('main.lobby')).toBeVisible();
  await page.reload();
  await expect(page.locator('main.lobby')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(name).toHaveCount(0);
});

test('someone takes over as host while the maker is open', async ({ browser }) => {
  test.setTimeout(150_000);
  const mochi = await person(browser), bean = await person(browser);
  const code = await host(mochi.page, 'Mochi');
  await joinByLink(bean.page, code, 'Bean');
  await button(mochi.page, 'Settings').click();
  await button(mochi.page, 'New quiz').click();
  await mochi.page.route('**/here', (r) => r.abort());
  await button(bean.page, 'Take over as host').click({ timeout: 90_000 });
  await expect(button(bean.page, 'Settings')).toBeVisible();
  await mochi.page.getByLabel('Quiz name').fill('Still mine');
  await button(mochi.page, 'Lobby').click();
  await expect(mochi.page.getByText('Bean is the host now.')).toBeVisible();
  await expect(mochi.page.locator('main.lobby')).toBeVisible();
});
