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
  // Own topics: the room gets them, the others only hear how many there are.
  const dialog = page.getByRole('dialog'), mine = ['Teacher at our school', 'Place in our town', 'Thing in my room'];
  await expect(dialog.getByRole('button', { name: 'Quiz' })).toHaveCount(0);
  await expect(dialog.getByText('Empty: you play with the 60 built-in topics.')).toBeVisible();
  await dialog.getByLabel('Your topics').fill([...mine, mine[0]].join('\n'));
  await expect(dialog.getByText('Line 4: this topic is already in the list.')).toBeVisible();
  await dialog.getByLabel('Your topics').fill(mine.join('\n'));
  await expect(dialog.getByText('3 topics ready')).toBeVisible();
  await shot(page, 'wave-topics');
  await page.setViewportSize(PHONE); await shot(page, 'wave-topics-phone');
  await expect(dialog.locator('.dh .seg'), 'no language in the settings').toHaveCount(0);
  await page.setViewportSize(DESKTOP);
  // A points goal takes the place of the number of turns.
  await button(page, 'Points').click();
  await expect(dialog.getByText('Turns per team')).toBeVisible();
  await dialog.getByRole('group', { name: 'Points goal' }).getByRole('button', { name: '10' }).click();
  await expect(dialog.getByText('Turns per team')).toHaveCount(0);
  await shot(page, 'wave-goal');
  await expect(bean.page.locator('.sum').first()).toContainText('3 own topics, 2 teams, Goal: 10 points');
  expect((await bean.got()).join()).not.toContain(mine[1]);
  await dialog.getByRole('group', { name: 'Points goal' }).getByRole('button', { name: 'Off' }).click();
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
      expect(mine).toContain(topic);
      await expect(button(giver.page, 'Another topic')).toHaveCount(0);
      // The teams stand left and right, with the names of everyone.
      for (const [side, names] of [[0, ['Pink Pickles', 'Mochi', 'Bean']], [1, ['Mint Goblins', 'Pip', 'Zuzu']]] as const) for (const p of [page, bean.page, tv.page]) for (const name of names) await expect(p.locator('.wsd').nth(side)).toContainText(name);
      for (const p of [page, tv.page]) { const [l, m, r] = await Promise.all([p.locator('.wsd').first(), p.locator('.wl'), p.locator('.wsd').last()].map((x) => x.boundingBox())); expect(l!.x + l!.width).toBeLessThanOrEqual(m!.x); expect(m!.x + m!.width).toBeLessThanOrEqual(r!.x); }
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
    const slider = (p: typeof mate) => p.page.getByRole('slider'), knob = (p: typeof mate) => p.page.locator('.wkn');
    for (const p of [giver, ...others, tv]) await expect(slider(p)).toHaveCount(0);
    await expect(knob(mate)).toHaveText('?');
    await expect(mate.page.getByRole('button', { name: 'Lock it in' })).toBeDisabled();
    await slider(mate).click(); // a tap in the middle is a 5
    for (const p of [mate, giver, ...others, tv]) await expect(knob(p)).toHaveText('5'); // everyone can watch the team think
    await slider(mate).fill(String(guess));
    for (const p of [mate, ...others, tv]) await expect(knob(p)).toHaveText(String(guess));
    if (i === 0) { await shot(mate.page, 'wave-guess'); await shot(tv.page, 'wave-tv-guess'); }
    await button(mate.page, `Lock in ${guess}`).click();
    for (const p of [...all, tv]) await expect(p.page.locator('.wlr')).toContainText(['+3', '+1', '0 points', '0 points'][i]!);
    // The slider goes to the right number, and the guess stays as a flag.
    for (const p of [...all, tv]) { await expect(p.page.locator('.wkn.hit')).toHaveText(String(number)); await expect(p.page.locator('.wgs')).toHaveCount(guess === number ? 0 : 1); }
    await page.waitForTimeout(1300);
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
  // With a goal, the bar says so. The topics are still there.
  expect(await direct(page, code, { type: 'set', key: 'goal', value: '5' })).toBe(200);
  await expect(page.locator('.inf .sum')).toContainText('3 own topics');
  for (const p of [bean, pip, zuzu]) if (await button(p.page, "I'm ready!").count()) await button(p.page, "I'm ready!").click();
  await button(page, 'Start game').click();
  for (const p of [page, tv.page]) await expect(p.getByText('Round 1, goal: 5')).toBeVisible({ timeout: 15_000 });
  await button(page, 'Menu').click();
  await button(page, 'End game').click();
  await button(page, 'Really end?').click();
  await button(page, /Big Brain Board/).click();
  await expect(page.locator('.inf .sum')).toContainText('board');
  for (const p of [...all, tv]) expect(p.errors).toEqual([]);
});

test('the slider of a team of four is the same for everyone', async ({ browser }) => {
  const [mochi, bean, dot, kiwi, pip, zuzu] = [await person(browser), await person(browser, PHONE), await person(browser, PHONE), await person(browser), await person(browser, PHONE), await person(browser)], people = [mochi, bean, dot, kiwi, pip, zuzu], { page } = mochi;
  const code = await host(page, 'Mochi');
  await button(page, /Wavelength/).click();
  for (const [i, name] of ['Bean', 'Dot', 'Kiwi', 'Pip', 'Zuzu'].entries()) await joinByLink(people[i + 1]!.page, code, name);
  await button(page, 'Join').first().click();
  for (const p of people.slice(1, 4)) await p.page.getByRole('button', { name: /^(Pink Pickles|Join)$/ }).first().click();
  for (const p of people.slice(4)) await p.page.getByRole('button', { name: /^(Mint Goblins|Join)$/ }).last().click();
  await button(page, 'Start game').click();
  await page.getByLabel('Your clue').fill('Legendary', { timeout: 15_000 });
  await button(page, 'Send').click();
  const slider = (p: typeof mochi) => p.page.getByRole('slider'), all = (n: string) => Promise.all(people.map((p) => expect(p.page.locator('.wkn')).toHaveText(n)));

  // A real drag: the others see it on the way, and nothing is sent too often.
  await expect(slider(kiwi)).toBeVisible();
  const box = (await slider(kiwi).boundingBox())!, x = (n: number) => box.x + 36 + ((box.width - 72) * n) / 10, y = box.y + box.height / 2, seen = new Set<string>();
  await kiwi.page.mouse.move(x(5), y);
  await kiwi.page.mouse.down();
  for (let k = 0; k < 40; k++) { await kiwi.page.mouse.move(x(k % 20 < 10 ? k % 10 : 10 - (k % 10)), y, { steps: 2 }); await kiwi.page.waitForTimeout(40); seen.add((await bean.page.locator('.wkn').textContent())!); }
  await kiwi.page.mouse.move(x(9), y);
  await kiwi.page.mouse.up();
  expect(seen.size).toBeGreaterThan(3);
  await all('9');
  // My own name can be read, too.
  expect(await kiwi.page.locator('.wtm li.own').evaluate((e) => getComputedStyle(e).color), 'dark on white').toBe('rgb(42, 18, 72)');
  // Teammates take over, one after the other and at the same moment. In the end everybody has the same number.
  await slider(bean).fill('2');
  await all('2');
  await slider(dot).press('ArrowRight');
  await all('3');
  await Promise.all([slider(bean).fill('1'), slider(dot).fill('6'), slider(kiwi).fill('8')]);
  await page.waitForTimeout(1200);
  const end = (await pip.page.locator('.wkn').textContent())!;
  expect(['1', '6', '8']).toContain(end);
  await all(end);
  await shot(kiwi.page, 'wave-four'); await shot(bean.page, 'wave-four-phone');
  // Moving and locking right away counts the new number.
  await slider(dot).fill('4');
  await dot.page.getByRole('button', { name: /Lock in/ }).click();
  await expect(pip.page.getByText(/the guess was 4\./)).toBeVisible();
  for (const p of people) expect(p.errors).toEqual([]);
});

test('twelve people in four teams: every name and the button fit, also on small screens', async ({ browser }) => {
  const mochi = await person(browser), tv = await person(browser, TV), code = await host(mochi.page, 'Mochi'), all = [mochi];
  await button(mochi.page, /Wavelength/).click();
  expect(await direct(mochi.page, code, { type: 'set', key: 'teams', value: 4 })).toBe(200);
  for (const [i, name] of ['Bean', 'Maximilian X', 'Pip', 'Zuzu', 'Wilhelmina W', 'Dot', 'Kiwi', 'Alexandra MM', 'Tom', 'Lea', 'Bartholomews'].entries()) {
    const p = await person(browser, i % 2 ? DESKTOP : PHONE);
    await joinByLink(p.page, code, name);
    all.push(p);
  }
  await tv.page.goto('/tv/' + code);
  await button(mochi.page, 'Start game').click();
  await mochi.page.getByLabel('Your clue').fill('Donaudampfschifffahrts', { timeout: 15_000 });
  await button(mochi.page, 'Send').click();
  const mate = all[4]!; // Zuzu, on the same team as Mochi
  await mate.page.getByRole('slider').fill('7');
  for (const [name, p, size] of [['desktop', mate, DESKTOP], ['laptop', mate, { width: 1280, height: 640 }], ['phone', mate, PHONE], ['small', mate, { width: 360, height: 640 }], ['tv', tv, TV]] as const) {
    await p.page.setViewportSize(size);
    await p.page.waitForTimeout(200);
    await shot(p.page, `wave-full-${name}`);
    const cut = await p.page.evaluate(() => {
      const over = (e: Element, of: Element) => { const a = e.getBoundingClientRect(), b = of.getBoundingClientRect(); return a.bottom > b.bottom + 1 || a.right > b.right + 1 || a.left < b.left - 1; };
      const names = [...document.querySelectorAll('.wtm li')].filter((e) => over(e, e.closest('.wtc')!) || over(e, e.parentElement!)).map((e) => e.textContent);
      return [...names, ...[...document.querySelectorAll('.wlc strong, .wl .btn')].filter((e) => over(e, e.closest('.wl')!)).map((e) => e.textContent)];
    });
    expect(cut, name).toEqual([]);
  }
});
