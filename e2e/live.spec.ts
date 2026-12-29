import { expect, test } from '@playwright/test';
import { button, direct, host, joinByLink, menu, person, PHONE, shot } from './people';

test('changing questions during the game, picker first, and a phone with a wrong clock', async ({ browser }) => {
  test.setTimeout(120_000);
  const [mochi, bean, zuzu] = [await person(browser), await person(browser, PHONE), await person(browser)], page = mochi.page;
  // Bean's clock is wrong from the start, and jumps during the game.
  await bean.page.addInitScript(() => {
    const real = Date.now.bind(Date), w = window as unknown as { shift: number };
    w.shift = -300_000;
    Date.now = () => real() + w.shift;
  });
  const code = await host(page, 'Mochi');
  await joinByLink(bean.page, code, 'Bean');
  await joinByLink(zuzu.page, code, 'Zuzu');
  for (const [key, value] of [['bonus', '0'], ['time', '60'], ['spam', 'once']]) expect(await direct(page, code, { type: 'set', key, value })).toBe(200);
  await button(page, 'Start game').click();
  await expect(page.locator('main.play')).toBeVisible({ timeout: 15_000 });
  await button(page, 'Who starts?').click();
  await expect(page.locator('.stat')).toContainText('is choosing a tile', { timeout: 15_000 });
  const first = (await page.locator('.sco.turn .n').textContent())!, picker = first === 'Bean' ? bean : zuzu, other = first === 'Bean' ? zuzu : bean;

  // From the list: another text and type for a question nobody has seen.
  await menu(page, 'Edit questions');
  await shot(page, 'edit-list');
  await page.locator('.edr').nth(1).click();
  await page.locator('#cell-q').fill('What is brand new?');
  await button(page, 'Answer').click();
  await button(page, 'Change type').click();
  await button(page, 'Picker first').click();
  await page.locator('#cell-a').fill('THISQUESTION');
  await shot(page, 'edit-question');
  await button(page, 'Save').click();
  await expect(page.locator('.edr').nth(1)).toContainText('What is brand new?');
  await button(page, 'Close').click();

  // Everyone sees it at once. The picker answers, then the others buzz.
  await picker.page.locator('.board .tile').first().click();
  await page.waitForTimeout(550);
  await page.locator('.board .tile').first().click();
  for (const p of [bean, zuzu]) await expect(p.page.getByText('What is brand new?')).toBeVisible();
  await expect(picker.page.getByText('You have to answer this one. Say it out loud!')).toBeVisible();
  await expect(button(other.page, 'Locked')).toBeDisabled();
  await shot(page, 'picker-first-host');
  await button(page, `${first} got it wrong`).click();
  await expect(picker.page.getByText('Wrong! The others can buzz now.')).toBeVisible();
  await expect(button(other.page, 'BUZZ!')).toBeEnabled();

  // Bean's clock jumps far ahead. The countdown is right again soon, and nothing is ever locked.
  const seconds = async (p: typeof bean) => parseInt((await p.page.getByRole('timer').textContent())!, 10);
  await bean.page.evaluate(() => { (window as unknown as { shift: number }).shift = 600_000; });
  await expect.poll(async () => Math.abs((await seconds(bean)) - (await seconds(zuzu)))).toBeLessThanOrEqual(1);
  await expect(button(other.page, 'BUZZ!')).toBeEnabled();

  // A typo in the open question.
  await button(page, 'More').click();
  await button(page, 'Edit this question').click();
  await expect(page.getByText('Players are on this question right now')).toBeVisible();
  await page.locator('#cell-q').fill('What is really new?');
  await button(page, 'Save').click();
  await expect(bean.page.getByText('What is really new?')).toBeVisible();
  await button(other.page, 'BUZZ!').click();
  await button(page, /got it right/).first().click();
  await expect(bean.page.getByText('THISQUESTION')).toBeVisible();
  for (const m of [...await bean.got(), ...await zuzu.got()]) if (!JSON.parse(m).play?.q?.shown) expect(m).not.toContain('THISQUESTION');

  // The change is still there after the game, on the host's device too.
  await page.waitForTimeout(550);
  await button(page, 'Back to board').click();
  await page.setViewportSize(PHONE);
  await shot(page, 'edit-phone-board');
  const next = (await button(page, 'Menu').boundingBox())!;
  expect(next.x + next.width).toBeLessThanOrEqual(PHONE.width);
  await menu(page, 'Edit questions');
  await shot(page, 'edit-phone-list');
  await button(page, 'Close').click();
  await menu(page, 'End game');
  await button(page, 'Really end?').click();
  await page.setViewportSize({ width: 1440, height: 1024 });
  await button(page, 'Settings').click();
  await button(page, 'Edit').click();
  await expect(page.locator('.maker .tile').first()).toContainText('What is really new?');
  for (const p of [mochi, bean, zuzu]) expect(p.errors).toEqual([]);
});
