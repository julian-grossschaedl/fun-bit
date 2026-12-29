import { expect, test } from '@playwright/test';
import { button, direct, host, joinByLink, person, PHONE, shot, TV } from './people';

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

  // Everyone types: each player has their own answer, and the team is marked once.
  await open('Animals, 400 points');
  await expect(pip.page.getByText('Everyone on your team answers. Together you are right or wrong.')).toBeVisible();
  for (const [p, text] of [[bean, 'cube'], [pip, 'a ball'], [zuzu, 'square']] as const) {
    await p.page.getByLabel('Your answer').fill(text);
    if (p === zuzu) { await shot(page, 'teams-types-host'); await shot(p.page, 'teams-types-player'); }
    await button(p.page, 'Send').click();
    await expect(p.page.getByText('Sent! Only Mochi can see what you wrote.')).toBeVisible();
  }
  await expect(page.locator('.jd')).toHaveCount(2);
  await expect(button(page, 'Pink Pickles got it right')).toContainText('+400');
  for (const text of ['Bean: cube', 'Pip: a ball']) await expect(page.locator('.jd', { hasText: 'Pink Pickles' })).toContainText(text);
  await expect(pip.page.getByText('cube')).toHaveCount(0);
  await shot(page, 'teams-types-host-all');
  await button(page, 'Pink Pickles got it right').click();
  await button(page, 'Mint Goblins got it right').click();
  await expect(page.locator('.scores .sco', { hasText: 'Pink Pickles' }).locator('.num')).toHaveText('250');
  await expect(page.locator('.scores .sco', { hasText: 'Mint Goblins' }).locator('.num')).toHaveText('700');
  await page.waitForTimeout(550);
  await button(page, /Show answer/).click();
  await expect(bean.page.locator('.jd')).toHaveCount(2);
  await shot(bean.page, 'teams-types-phone');
  for (const p of [mochi, bean, pip, zuzu]) expect(p.errors).toEqual([]);
});

test('everyone can rename every team, in both team games', async ({ browser }) => {
  const [mochi, bean, pip, zuzu, tv] = [await person(browser), await person(browser, PHONE), await person(browser, undefined, 'de-DE'), await person(browser), await person(browser, TV)], { page } = mochi, all = [mochi, bean, pip, zuzu, tv];
  const code = await host(page, 'Mochi');
  await joinByLink(bean.page, code, 'Bean');
  await joinByLink(zuzu.page, code, 'Zuzu');
  await pip.page.goto('/join/' + code);
  await pip.page.getByLabel('Dein Name').fill('Pip');
  await button(pip.page, 'Zur Party!').click();
  await tv.page.goto('/tv/' + code);
  await button(page, /Wavelength/).click();

  // A guest on a phone. The name is also a word of the site, and still nobody gets it translated.
  await button(bean.page, 'Show all players').click();
  await button(bean.page, 'Rename Pink Pickles').click();
  const box = bean.page.getByLabel('Team name');
  await expect(box).toHaveValue('Pink Pickles');
  await box.fill('mint goblins');
  await expect(bean.page.getByText('Another team has that name already.')).toBeVisible();
  await expect(button(bean.page, 'Rename')).toBeDisabled();
  await box.fill('Settings');
  await shot(bean.page, 'team-name-phone');
  await button(bean.page, 'Rename').click();
  for (const p of [page, bean.page, pip.page, zuzu.page]) await expect(p.locator('.gt .tnm').first()).toHaveText('Settings');
  await expect(pip.page.locator('.gt .tnm').nth(1)).toHaveText('Minz-Kobolde');

  // A team that is not mine, in German. Empty brings back the usual name, and a German name is not saved as a new one.
  await button(pip.page, 'Settings umbenennen').click();
  await shot(pip.page, 'team-name-german');
  await pip.page.getByLabel('Teamname').fill('');
  await pip.page.getByLabel('Teamname').press('Enter');
  await expect(page.locator('.gt .tnm').first()).toHaveText('Pink Pickles');
  await button(pip.page, 'Minz-Kobolde umbenennen').click();
  await button(pip.page, 'Umbenennen').click();
  await expect(page.locator('.gt .tnm').nth(1)).toHaveText('Mint Goblins');
  await button(zuzu.page, 'Rename Pink Pickles').click();
  await zuzu.page.getByLabel('Team name').fill('WWWWWWWWWWWWWWWWWWWW'); // as wide as it gets
  await button(zuzu.page, 'Rename').click();
  await button(page, 'Rename Mint Goblins').click();
  await page.getByLabel('Team name').fill('Die Besserwisser');
  await button(page, 'Rename').click();
  const names = ['W'.repeat(16), 'Die Besserwisser'];
  for (const p of [page, pip.page]) await expect(p.locator('.gt .tnm')).toHaveText(names);
  await shot(page, 'team-names-lobby'); await shot(bean.page, 'team-names-lobby-phone');
  await expect(tv.page.locator('.tvteam')).toBeVisible();
  await shot(tv.page, 'team-names-tv-lobby');

  await button(page, 'Start game').click();
  for (const p of [page, bean.page, pip.page, tv.page]) for (const [i, name] of names.entries()) await expect(p.locator('.wsd').nth(i)).toContainText(name, { timeout: 15_000 });
  await shot(page, 'team-names-wave'); await shot(bean.page, 'team-names-wave-phone'); await shot(tv.page, 'team-names-wave-tv');
  expect(await bean.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  // The names stay for the Big Brain Board.
  expect(await direct(page, code, { type: 'backToLobby' })).toBe(200);
  await button(page, /Big Brain Board/).click();
  expect(await direct(page, code, { type: 'set', key: 'mode', value: 'teams' })).toBe(200);
  await button(page, 'Start game').click();
  for (const p of [page, bean.page, pip.page, tv.page]) for (const name of names) await expect(p.locator('.scores')).toContainText(name, { timeout: 15_000 });
  await shot(page, 'team-names-board'); await shot(bean.page, 'team-names-board-phone'); await shot(tv.page, 'team-names-board-tv');
  for (const p of all) expect(p.errors).toEqual([]);
});
