import { expect, test, type Page } from '@playwright/test';
import { button, direct, host, joinByLink, person, shot } from './people';

/** Writes down the pitch of every note, so a test can "hear" the sounds. */
const listen = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { notes: number[] }, real = AudioParam.prototype.setValueAtTime;
  w.notes = [];
  AudioParam.prototype.setValueAtTime = function (v, t) { if (v > 50) w.notes.push(v); return real.call(this, v, t); };
});
const heard = (page: Page) => page.evaluate(() => (window as unknown as { notes: number[] }).notes.splice(0).join(' '));

test('joining, leaving, buttons, the countdown and the first turn can be heard', async ({ browser }) => {
  const [mochi, bean, zuzu] = [await person(browser), await person(browser), await person(browser)], page = mochi.page;
  for (const p of [mochi, bean]) await listen(p.page);
  const code = await host(page, 'Mochi');
  expect(await heard(page)).toContain('523 659 784');
  await joinByLink(bean.page, code, 'Bean');
  await expect(page.locator('.pl')).toHaveCount(2);
  expect(await heard(page)).toBe('523 659 784');
  await button(bean.page, "I'm ready!").click();
  await expect(page.locator('.pl .st.ok')).toHaveCount(2);
  expect(await heard(page)).toBe('784 1047');
  await joinByLink(zuzu.page, code, 'Zuzu');
  await expect(page.locator('.pl')).toHaveCount(3);
  await heard(page);

  await page.getByRole('button', { name: 'Sound settings' }).click();
  expect(await heard(page)).toBe('520');
  await shot(page, 'sound-panel');
  await page.getByRole('switch', { name: 'Buttons and lobby' }).click();
  await heard(page);
  await button(page, 'Done').click();
  expect(await heard(page)).toBe('');

  await heard(bean.page);
  await button(page, 'Start game').click();
  await expect(bean.page.locator('main.play')).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => bean.page.evaluate(() => (window as unknown as { notes: number[] }).notes.join(' '))).toBe('440 440 440 880 1175');
  await heard(bean.page);
  expect(await direct(zuzu.page, code, { type: 'leave' })).toBe(200);
  await expect(bean.page.locator('.sco')).toHaveCount(1);
  expect(await heard(bean.page)).toBe('587 440 349');
  // Only Bean is left, so it is Bean's turn.
  await button(page, 'Who starts?').click();
  await expect(bean.page.locator('.stat')).toContainText('Your turn!');
  await expect.poll(() => heard(bean.page)).toContain('659 988');
  for (const p of [mochi, bean]) expect(p.errors).toEqual([]);
});
