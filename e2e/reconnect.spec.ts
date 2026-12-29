import { expect, test } from '@playwright/test';
import { button, direct, host, joinByLink, person, PHONE } from './people';

test.setTimeout(180_000);

test('people who drop out suddenly come back to the same place', async ({ browser }) => {
  const [mochi, bean, zuzu] = [await person(browser), await person(browser, PHONE), await person(browser)];
  const code = await host(mochi.page, 'Mochi');
  await joinByLink(bean.page, code, 'Bean');
  await joinByLink(zuzu.page, code, 'Zuzu');
  await button(bean.page, "I'm ready!").click();
  await expect(mochi.page.locator('.inf')).toContainText('1 not ready yet');

  // Bean closes the tab and later opens the plain address, without the code.
  await bean.page.close();
  bean.page = await bean.page.context().newPage();
  await bean.page.goto('/');
  await expect(bean.page).toHaveURL(new RegExp(`/join/${code}$`));
  await expect(bean.page.locator('.pl.mine')).toContainText('Bean (you)');
  await expect(bean.page.locator('.pl.mine')).toContainText('Ready');

  // Zuzu's Wi-Fi drops while the game starts. Afterwards the running game is there, without a reload.
  expect(await direct(mochi.page, code, { type: 'set', key: 'bonus', value: '0' })).toBe(200);
  await zuzu.page.context().setOffline(true);
  await button(mochi.page, 'Start game').click();
  await expect(bean.page.locator('main.play')).toBeVisible({ timeout: 15_000 });
  await zuzu.page.context().setOffline(false);
  await expect(zuzu.page.locator('main.play')).toBeVisible({ timeout: 15_000 });
  await expect(zuzu.page.getByText('Connection lost')).toHaveCount(0);

  // The host's browser crashes in the middle of the game and comes back as the host.
  await mochi.page.close();
  mochi.page = await mochi.page.context().newPage();
  await mochi.page.goto('/');
  await expect(button(mochi.page, 'Who starts?')).toBeVisible();
  await expect(mochi.page.locator('.scores .sco')).toHaveCount(2);

  // After leaving on purpose there is no way back by itself.
  expect(await direct(zuzu.page, code, { type: 'leave' })).toBe(200);
  await expect(zuzu.page).toHaveURL(/\/$/);
  await zuzu.page.goto('/');
  await expect(zuzu.page.getByLabel('Your name')).toBeVisible();
});

test('a host whose connection is dead is noticed, even if the stream stays open', async ({ browser }) => {
  const [mochi, bean] = [await person(browser), await person(browser)];
  const code = await host(mochi.page, 'Mochi');
  await joinByLink(bean.page, code, 'Bean');
  // The stream still runs, but nothing comes back from this device.
  await mochi.page.route('**/here', (r) => r.abort());
  await button(bean.page, 'Take over as host').click({ timeout: 90_000 });
  await expect(button(bean.page, 'Start game')).toBeVisible();
});
