import { expect, test } from '@playwright/test';
import { button, direct, host, joinByLink, person, PHONE, shot } from './people';

test('buzzer and "Everyone types" in teams', async ({ browser }) => {
  const [mochi, bean, pip, zuzu] = [await person(browser), await person(browser, PHONE), await person(browser), await person(browser)], { page } = mochi;
  const code = await host(page, 'Mochi');
  for (const [p, name] of [[bean, 'Bean'], [pip, 'Pip'], [zuzu, 'Zuzu']] as const) await joinByLink(p.page, code, name);
  for (const [key, value] of [['mode', 'teams'], ['bonus', '0'], ['time', '60']]) expect(await direct(page, code, { type: 'set', key, value })).toBe(200);
  await button(bean.page, 'Pink Pickles').click();
  await button(pip.page, 'Pink Pickles').click();
  await button(zuzu.page, 'Mint Goblins').click();
  await button(page, 'Start game').click();
  await expect(page.locator('main.play')).toBeVisible({ timeout: 15_000 });
  const open = async (name: string) => { await page.waitForTimeout(550); await button(page, name).click(); await page.waitForTimeout(550); await button(page, /Show question/).click(); };

  // Buzzer: one buzz speaks for the team. Wrong locks the whole team, the other team may try.
  await open('Animals, 300 points');
  await button(bean.page, 'BUZZ!').click();
  for (const p of [pip, zuzu]) await expect(p.page.getByRole('button', { name: /Locked|You buzzed/ })).toBeDisabled();
  await expect(page.locator('.jd')).toContainText('Bean, Pink Pickles');
  await button(page, 'Pink Pickles got it wrong').click();
  await expect(button(pip.page, 'BUZZ!')).toHaveCount(0);
  await button(zuzu.page, 'BUZZ!').click();
  await button(page, 'Mint Goblins got it right').click();
  await expect(page.locator('.scores .sco', { hasText: 'Mint Goblins' }).locator('.num')).toHaveText('300');
  await expect(page.locator('.scores .sco', { hasText: 'Pink Pickles' }).locator('.num')).toHaveText('−150');
  await page.waitForTimeout(550);
  await button(page, 'Back to board').click();

  // Everyone types: each player has their own answer, and each one counts for the team.
  await open('Animals, 400 points');
  await expect(pip.page.getByText('Everyone on your team answers. Every answer counts!')).toBeVisible();
  for (const [p, text] of [[bean, 'cube'], [pip, 'a ball'], [zuzu, 'square']] as const) {
    await p.page.getByLabel('Your answer').fill(text);
    if (p === zuzu) { await shot(page, 'teams-types-host'); await shot(p.page, 'teams-types-player'); }
    await button(p.page, 'Send').click();
    await expect(p.page.getByText('Sent! Only Mochi can see what you wrote.')).toBeVisible();
  }
  await expect(page.locator('.jd')).toHaveCount(3);
  await expect(page.locator('.jd').nth(1)).toContainText('Pip, Pink Pickles');
  await expect(page.locator('.jd').nth(1)).toContainText('a ball');
  await expect(pip.page.getByText('cube')).toHaveCount(0);
  await shot(page, 'teams-types-host-all');
  await button(page, 'Bean got it right').click();
  await button(page, 'Pip got it wrong').click();
  await button(page, 'Zuzu got it right').click();
  await expect(page.locator('.scores .sco', { hasText: 'Pink Pickles' }).locator('.num')).toHaveText('50');
  await expect(page.locator('.scores .sco', { hasText: 'Mint Goblins' }).locator('.num')).toHaveText('700');
  await page.waitForTimeout(550);
  await button(page, /Show answer/).click();
  await expect(bean.page.locator('.jd')).toHaveCount(3);
  await shot(bean.page, 'teams-types-phone');
  for (const p of [mochi, bean, pip, zuzu]) expect(p.errors).toEqual([]);
});
