import { expect, test } from '@playwright/test';
import { button, direct, DESKTOP, host, joinByLink, person, PHONE, shot, TV } from './people';

test('Wavelength: teams with the host, a secret number, one word, points, and the winner', async ({ browser }) => {
  const [mochi, bean, pip, zuzu, tv] = [await person(browser), await person(browser, PHONE), await person(browser, PHONE), await person(browser, DESKTOP), await person(browser, TV)], all = [mochi, bean, pip, zuzu], { page } = mochi;
  const code = await host(page, 'Mochi');
  for (const [p, name] of [[bean, 'Bean'], [pip, 'Pip'], [zuzu, 'Zuzu']] as const) await joinByLink(p.page, code, name);
  await tv.page.goto('/tv/' + code);
  await button(page, /Wavelength/).click();

  // Everyone needs a team, also the host, and nobody plays alone.
  for (const [p, team] of [[mochi, 'Join'], [bean, 'Mint Goblins'], [pip, 'Mint Goblins'], [zuzu, 'Mint Goblins']] as const) await button(p.page, p === zuzu ? 'Join' : team).nth(p === zuzu ? 1 : 0).click();
  await expect(page.locator('.inf')).toContainText('Every team needs at least 2 players.');
  await expect(button(page, 'Start game')).toBeDisabled();
  await button(bean.page, 'Switch team').click();
  await button(bean.page, 'Pink Pickles').click();
  await button(bean.page, 'Done').click();
  await expect(button(page, 'Start game')).toBeEnabled();
  await shot(page, 'wave-lobby');
  await shot(bean.page, 'wave-lobby-phone');
  await button(page, 'Settings').click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Quiz' })).toHaveCount(0);
  await shot(page, 'wave-settings');
  await button(page, 'Done').click();
  expect(await direct(page, code, { type: 'set', key: 'rounds', value: '2' })).toBe(200);
  await button(page, 'Start game').click();

  const givers = new Set<number>();
  for (let i = 0; i < 4; i++) {
    for (const p of [...all, tv]) await expect(p.page.getByText(`Round ${Math.floor(i / 2) + 1} of 2`)).toBeVisible({ timeout: 15_000 });
    const counts = () => Promise.all(all.map((p) => p.page.locator('.wlx').count()));
    await expect.poll(async () => (await counts()).reduce((a, b) => a + b)).toBe(1);
    const at = (await counts()).indexOf(1), giver = all[at]!, mate = all[at ^ 1]!, others = all.filter((p) => p !== giver && p !== mate);
    givers.add(at);
    const number = Number(await giver.page.locator('.wlx strong').textContent());
    if (i === 0) {
      await shot(giver.page, 'wave-clue'); await shot(mate.page, 'wave-wait'); await shot(tv.page, 'wave-tv-clue');
      await page.setViewportSize(PHONE); await shot(page, 'wave-phone'); await page.setViewportSize(DESKTOP);
      const topic = await giver.page.locator('.asking').textContent();
      await button(giver.page, 'Another topic').click();
      await expect(giver.page.locator('.asking')).not.toHaveText(topic!);
      await expect(button(giver.page, 'Another topic')).toHaveCount(0);
      const clue = giver.page.getByLabel('Your clue');
      await clue.fill('two words');
      await expect(giver.page.getByText('Only one word!')).toBeVisible();
      await expect(button(giver.page, 'Send')).toBeDisabled();
      await clue.fill('7');
      await expect(giver.page.getByText('No numbers in the clue!')).toBeVisible();
    }
    await giver.page.getByLabel('Your clue').fill('Legendary');
    await button(giver.page, 'Send').click();
    for (const p of [mate, ...others, tv]) await expect(p.page.locator('.wlc')).toContainText('Legendary');
    // Nobody but the clue giver was ever told the number.
    for (const p of [mate, ...others, tv]) {
      const views = (await p.got()).map((x) => JSON.parse(x)).filter((x) => x.play?.turn), turn = views.filter((x) => x.play.n === views.at(-1).play.n);
      expect(turn.length).toBeGreaterThan(0);
      for (const v of turn) expect(v.play.turn.target).toBeNull();
    }
    // First exactly right, then one off, then far away.
    const guess = i === 0 ? number : i === 1 ? (number ? number - 1 : 1) : number > 5 ? 0 : 10;
    const num = (p: typeof mate, n: number) => p.page.locator('.wlb').nth(n);
    await expect(num(others[0]!, 0)).toBeDisabled();
    await expect(num(giver, 0)).toBeDisabled();
    await num(mate, 5).click();
    await expect(num(others[0]!, 5)).toHaveClass(/\bon\b/); // everyone can watch the team think
    await num(mate, guess).click();
    if (i === 0) { await shot(mate.page, 'wave-guess'); await shot(tv.page, 'wave-tv-guess'); }
    await button(mate.page, `Lock in ${guess}`).click();
    for (const p of [...all, tv]) await expect(p.page.locator('.wlr')).toContainText(['+3', '+1', '0 points', '0 points'][i]!);
    if (i < 3) for (const [p, name] of [[mochi, 'desktop'], [bean, 'phone'], [tv, 'tv']] as const) await shot(p.page, `wave-result${i}-${name}`);
    expect(await tv.page.locator('.wl').evaluate((e) => e.scrollHeight - e.clientHeight), 'all of it fits on the TV').toBeLessThanOrEqual(0);
    for (const p of [bean, pip]) expect(await p.page.evaluate(() => document.documentElement.scrollWidth), 'nothing sticks out').toBeLessThanOrEqual(PHONE.width);
    await button(page, 'Go on').click();
  }
  expect(givers.size, 'everyone gave one clue').toBe(4);
  await expect(page.getByRole('dialog', { name: 'Final scores' })).toContainText('Pink Pickles');
  await expect(tv.page.locator('.wint')).toHaveText('Pink Pickles win!');
  await page.waitForTimeout(3500);
  await shot(page, 'wave-final'); await shot(bean.page, 'wave-final-phone'); await shot(tv.page, 'wave-tv-final');
  await button(page, 'Play again').click();
  await expect(page.getByText('Round 1 of 2')).toBeVisible();
  await button(page, 'Menu').click();
  await button(page, 'End game').click();
  await button(page, 'Really end?').click();
  await button(page, /Big Brain Board/).click();
  await expect(page.locator('.inf .sum')).toContainText('board');
  for (const p of [...all, tv]) expect(p.errors).toEqual([]);
});
