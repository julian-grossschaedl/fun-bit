import { expect, test, type Page } from '@playwright/test';
import { button, direct, host, joinByLink, menu, person, PHONE, shot, TV } from './people';

test.setTimeout(240_000);

const score = (page: Page, name: string) => page.locator('.scores .sco', { hasText: name }).locator('.num');
const tile = (page: Page, name: string) => page.locator('.board').getByRole('button', { name, exact: true });
/** Host steps are locked for half a second after each other. A real person never notices, a script does. */
const pause = (page: Page) => page.waitForTimeout(550);
const step = async (page: Page, name: string | RegExp) => { await pause(page); await button(page, name).click(); };

test('a whole solo game on four devices and a TV', async ({ browser }) => {
  const [mochi, bean, zuzu, pip, tv] = [await person(browser), await person(browser, PHONE), await person(browser), await person(browser), await person(browser, TV)];
  const code = await host(mochi.page, 'Mochi');
  await joinByLink(bean.page, code, 'Bean');
  await joinByLink(zuzu.page, code, 'Zuzu');
  await joinByLink(pip.page, code, 'Pip');
  for (const [key, value] of [['bonus', '0'], ['time', '60']]) expect(await direct(mochi.page, code, { type: 'set', key, value })).toBe(200);
  await tv.page.goto('/tv/' + code);
  await button(mochi.page, 'Start game').dblclick();
  for (const p of [mochi, bean, zuzu, pip]) await expect(p.page.locator('main.play')).toBeVisible({ timeout: 15_000 });
  await expect(tv.page.locator('main.tvv')).toBeVisible();

  // Who starts? Everyone sees the same side at the end.
  await button(mochi.page, 'Who starts?').dblclick();
  await expect(mochi.page.locator('.stat')).toContainText('is choosing a tile', { timeout: 15_000 });
  const first = (await mochi.page.locator('.sco.turn .n').textContent())!, players = { Bean: bean, Zuzu: zuzu, Pip: pip } as Record<string, typeof bean>;
  await expect(tv.page.locator('.sco.turn .n')).toHaveText(first);
  await shot(mochi.page, 'play-board-host');
  await shot(bean.page, 'play-board-phone');
  await shot(tv.page, 'tv-board');
  await tile(players[first]!.page, 'Animals, 300 points').click();
  await expect(mochi.page.locator('.stat')).toContainText(`${first} picked Animals for 300`);

  // Buzzer question with hints. A double click on "Show question" must not show the answer.
  await tile(mochi.page, 'Animals, 300 points').click();
  await expect(bean.page.getByText('Listen up!')).toBeVisible();
  await shot(mochi.page, 'question-host-before');
  await pause(mochi.page);
  await button(mochi.page, /Show question/).dblclick();
  await expect(zuzu.page.getByText('Which bird can fly backwards?')).toBeVisible();
  await expect(zuzu.page.getByText('The hummingbird')).toHaveCount(0);
  await pause(mochi.page);
  await mochi.page.keyboard.press('Space'); // first hint
  await expect(zuzu.page.getByText('It is tiny.')).toBeVisible();
  await expect(zuzu.page.getByText('Its wings hum.')).toHaveCount(0);
  await shot(mochi.page, 'question-host-hints');
  await shot(zuzu.page, 'question-player');
  await shot(bean.page, 'question-phone');
  // Three people press at the same moment: exactly one is first, on every screen the same one.
  // The slower ones may find their buzzer locked already, so those clicks give up quickly.
  await Promise.all([button(bean.page, 'BUZZ!').click({ timeout: 2000 }), zuzu.page.keyboard.press('Space'), button(pip.page, 'BUZZ!').click({ timeout: 2000 })].map((p) => p.catch(() => {})));
  await expect(mochi.page.locator('.jd')).toHaveCount(1);
  const winner = (await mochi.page.locator('.jd strong').first().textContent())!;
  await expect(tv.page.locator('.say2')).toContainText(`${winner} buzzed first!`);
  await expect(players[winner]!.page.getByText('You buzzed first! Say your answer out loud.')).toBeVisible();
  await shot(mochi.page, 'question-host-buzzed');
  await shot(tv.page, 'tv-question');
  // A double click on "Wrong" marks once and does not take it back.
  await button(mochi.page, `${winner} got it wrong`).dblclick();
  await expect(score(mochi.page, winner)).toHaveText('−150');
  const second = Object.keys(players).find((n) => n !== winner)!;
  await button(players[second]!.page, 'BUZZ!').click();
  await button(mochi.page, `${second} got it right`).click();
  await expect(pip.page.getByText('The hummingbird')).toBeVisible();
  await expect(score(mochi.page, second)).toHaveText('300');
  await shot(zuzu.page, 'question-player-answer');
  await step(mochi.page, 'Back to board');
  await expect(mochi.page.getByRole('dialog')).toHaveCount(0);

  // Everyone types. A reload in the middle keeps the answer and the place.
  await pause(mochi.page);
  await tile(mochi.page, 'Animals, 400 points').click();
  await step(mochi.page, /Show question/);
  await bean.page.getByLabel('Your answer').fill('BEANSECRET');
  await button(bean.page, 'Send').dblclick();
  await expect(mochi.page.getByText('BEANSECRET')).toBeVisible();
  await bean.page.reload();
  await expect(bean.page.getByText('Sent! Only Mochi can see what you wrote.')).toBeVisible();
  await zuzu.page.getByLabel('Your answer').fill('a round one');
  await zuzu.page.getByLabel('Your answer').press('Enter');
  await expect(mochi.page.getByText('a round one')).toBeVisible();
  await shot(mochi.page, 'everyone-types-host');
  await expect(mochi.page.getByRole('img', { name: 'Waiting for Pip' })).toBeVisible();
  await expect(pip.page.getByRole('img', { name: 'Bean answered' })).toBeVisible();
  await shot(pip.page, 'everyone-types-player');
  // Pip still types, so the game asks first.
  await step(mochi.page, /Show answer/);
  await expect(mochi.page.getByText('1 player is still answering.')).toBeVisible();
  await shot(mochi.page, 'still-answering');
  await step(mochi.page, 'Show anyway');
  await button(mochi.page, 'Bean got it right').click();
  await button(mochi.page, 'Zuzu got it wrong').click();
  await expect(bean.page.getByText('BEANSECRET')).toBeVisible();
  await step(mochi.page, 'Back to board');

  // Multiple choice: changing the answer, scored by itself.
  await pause(mochi.page);
  await tile(mochi.page, 'Food, 400 points').click();
  await step(mochi.page, /Show question/);
  await bean.page.locator('.opt').nth(0).click();
  await bean.page.locator('.opt').nth(2).click();
  await zuzu.page.locator('.opt').nth(1).click();
  await expect(bean.page.locator('.opt.mine')).toHaveCount(1);
  await expect(mochi.page.locator('.say2')).toContainText('2 of 3 have answered');
  await step(mochi.page, /Show answer/);
  await step(mochi.page, 'Show anyway');
  await expect(bean.page.locator('.jd', { hasText: 'Bean' })).toContainText('Right, +400');
  await step(mochi.page, 'Back to board');

  // Color question.
  await pause(mochi.page);
  await tile(mochi.page, 'Food, 500 points').click();
  await step(mochi.page, /Show question/);
  await shot(bean.page, 'color-phone');
  await button(bean.page, 'Send my color').click();
  await button(zuzu.page, 'Send my color').click();
  await step(mochi.page, /Show answer/);
  await step(mochi.page, 'Show anyway');
  await expect(pip.page.getByText('#FFE135')).toBeVisible();
  await expect(pip.page.locator('.jd', { hasText: 'Bean' })).toContainText('Closest, +500');
  await shot(pip.page, 'color-result');
  await step(mochi.page, 'Back to board');

  // Bring back, fix points, a reaction.
  await pause(mochi.page);
  await mochi.page.getByRole('button', { name: 'Food, 500 points, done, bring back' }).click();
  await shot(mochi.page, 'bring-back');
  await button(mochi.page, 'Bring back, undo points').click();
  await expect(tile(mochi.page, 'Food, 500 points')).toBeVisible();
  const before = parseInt((await score(mochi.page, 'Pip').textContent())!.replace('−', '-'), 10);
  await shot(mochi.page, 'play-board-host-later');
  await button(mochi.page, 'Menu').click();
  await shot(mochi.page, 'host-menu');
  await button(mochi.page, 'Fix points').click();
  await button(mochi.page, 'Give 50 to Pip').click({ clickCount: 3 });
  await expect(score(pip.page, 'Pip')).toHaveText(String(before + 150).replace('-', '−'));
  await shot(mochi.page, 'fix-points');
  await button(mochi.page, 'Done').click();
  await button(pip.page, 'Reactions').click();
  await pip.page.locator('.reacts .rx').first().click();
  await expect(tv.page.locator('.fx')).toContainText('Pip');

  // Two boards, then the secret bet.
  await pause(mochi.page);
  await menu(mochi.page, 'Next board');
  await expect(mochi.page.getByText('Board 2 of 2')).toBeVisible();
  await pause(mochi.page);
  await menu(mochi.page, 'Final bet');
  await expect(bean.page.getByText('Sharks')).toBeVisible();
  await button(bean.page, 'All in!').or(button(bean.page, 'Max')).click();
  await shot(bean.page, 'bet-phone');
  await button(bean.page, 'Place my bet').click();
  await button(zuzu.page, 'Place my bet').click();
  await expect(mochi.page.getByText('2 of 3 have bet.')).toBeVisible();
  await shot(tv.page, 'tv-bet');
  await step(mochi.page, 'Lock the bets');
  await step(mochi.page, /Show question/);
  await bean.page.getByLabel('Your answer').fill('Zero, I think'); // not exactly right, so the game host decides
  await button(bean.page, 'Send').click();
  await expect(mochi.page.locator('.jd', { hasText: 'Bean' })).toContainText('Zero');
  await step(mochi.page, /Show answer/);
  await step(mochi.page, 'Show anyway');
  // No answer counts as wrong by itself.
  for (const name of ['Zuzu', 'Pip']) await expect(button(mochi.page, `${name} got it wrong`)).toHaveAttribute('aria-pressed', 'true');
  await expect(button(mochi.page, 'See final scores')).toBeDisabled();
  await button(mochi.page, 'Bean got it right').click();
  await step(mochi.page, 'See final scores');
  await expect(bean.page.getByRole('dialog', { name: 'Final scores' })).toContainText('You win!');
  await expect(tv.page.getByText('Bean wins!')).toBeVisible();
  await bean.page.waitForTimeout(4500);
  await expect(mochi.page.locator('.prizes')).toContainText('Big brain');
  await shot(mochi.page, 'winner-host');
  await shot(bean.page, 'winner-phone');
  await shot(tv.page, 'tv-winner');
  expect(await bean.page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE.width);

  // What was really sent to the devices: no answer before it was shown, nobody else's typed text.
  for (const p of [zuzu, pip, tv]) {
    const messages = (await p.got()).map((m) => JSON.parse(m) as { play: { q: { shown: boolean; asked: boolean; right: unknown; answer: unknown; hex: unknown } | null } | null });
    expect(messages.length).toBeGreaterThan(10);
    for (const m of messages) {
      const text = JSON.stringify(m), q = m.play?.q;
      if (!q?.shown) expect(text).not.toMatch(/hummingbird|A cube|FFE135|BEANSECRET/);
      if (q && !q.shown) expect([q.right, q.answer, q.hex]).toEqual([null, null, null]);
      if (!q?.asked) expect(text).not.toMatch(/fly backwards|wombat|How many bones does a shark/);
    }
  }

  await step(mochi.page, 'Play again');
  await expect(bean.page.getByText('Board 1 of 2')).toBeVisible();
  await expect(score(bean.page, 'Bean')).toHaveText('0');
  await menu(mochi.page, 'End game');
  await button(mochi.page, 'Really end?').click();
  for (const p of [mochi, bean, zuzu, pip]) await expect(p.page.locator('main.lobby')).toBeVisible();
  for (const p of [mochi, bean, zuzu, pip, tv]) expect(p.errors).toEqual([]);
});

test('a team game with a big screen, and what happens when the host disappears', async ({ browser }) => {
  const [mochi, bean, zuzu, pip, dot, tv] = [await person(browser), await person(browser, PHONE), await person(browser, PHONE), await person(browser), await person(browser), await person(browser, TV)];
  const code = await host(mochi.page, 'Mochi');
  for (const [p, name] of [[bean, 'Bean'], [zuzu, 'Zuzu'], [pip, 'Pip'], [dot, 'Dot']] as const) await joinByLink(p.page, code, name);
  await button(mochi.page, 'Settings').click();
  await button(mochi.page, 'Load a quiz').click();
  await button(mochi.page, 'Load Team Night').click();
  await button(mochi.page, 'Done').click();
  for (const [key, value] of [['mode', 'teams'], ['screen', true], ['bonus', '0'], ['time', '15']] as const) expect(await direct(mochi.page, code, { type: 'set', key, value })).toBe(200);
  await button(bean.page, 'Pink Pickles').click();
  await button(pip.page, 'Pink Pickles').click();
  await button(zuzu.page, 'Mint Goblins').click();
  await button(dot.page, 'Mint Goblins').click();
  await tv.page.goto('/tv/' + code);
  await button(mochi.page, 'Start game').click();
  await expect(bean.page.getByText('Look at the big screen!')).toBeVisible({ timeout: 15_000 });
  await shot(bean.page, 'phone-look-up');

  // Team clue.
  await tile(mochi.page, 'Describe it, 100 points').click();
  await step(mochi.page, /Show question/);
  const people = { Bean: bean, Zuzu: zuzu, Pip: pip, Dot: dot }, writing = Object.values(people);
  await expect.poll(async () => (await Promise.all(writing.map((p) => p.page.getByLabel('Your clue').count()))).reduce((a, b) => a + b, 0)).toBe(2);
  for (const p of writing) if (await p.page.getByLabel('Your clue').count()) { await p.page.getByLabel('Your clue').fill('spiky yellow fruit'); await button(p.page, 'Send').click(); }
  await shot(mochi.page, 'clue-host');
  await button(mochi.page, 'Show to team').first().click();
  await expect(button(mochi.page, 'Show to team')).toHaveCount(1); // otherwise the second click hits the same button again
  await button(mochi.page, 'Show to team').first().click();
  await expect.poll(async () => (await Promise.all(writing.map((p) => p.page.getByLabel('Your answer').count()))).reduce((a, b) => a + b, 0)).toBe(2);
  await button(mochi.page, 'More').click();
  await shot(mochi.page, 'host-more');
  await step(mochi.page, 'Put it back');

  // Every team types into one field; at the end of the time the text counts by itself.
  await pause(mochi.page);
  await tile(mochi.page, 'Sweets, 100 points').click();
  await step(mochi.page, /Show question/);
  const field = (p: typeof bean) => p.page.getByRole('textbox', { name: /can type here|typed last/ });
  await field(bean).pressSequentially('cocoa', { delay: 20 });
  await expect(field(pip)).toHaveValue('cocoa');
  await expect(pip.page.getByText('Bean typed last.')).toBeVisible();
  await field(zuzu).pressSequentially('coffee', { delay: 20 });
  await expect(field(dot)).toHaveValue('coffee');
  await shot(pip.page, 'team-types');
  await button(pip.page, 'Lock it in').click();
  await expect(bean.page.getByText("Your team's answer")).toBeVisible();
  await expect(mochi.page.locator('.jd', { hasText: 'Mint Goblins' })).toContainText('coffee', { timeout: 20_000 });
  await step(mochi.page, /Show answer/);
  await button(mochi.page, 'Pink Pickles got it right').click();
  await expect(score(bean.page, 'Pink Pickles')).toHaveText('100');
  // The other team is not marked yet, so the way back asks first.
  await step(mochi.page, 'Back to board');
  await expect(mochi.page.locator('.sure')).toBeVisible();
  await button(mochi.page, 'Mint Goblins got it wrong').click();
  await expect(score(mochi.page, 'Mint Goblins')).toHaveText('−50');
  await step(mochi.page, 'Back to board');

  // Word match.
  await pause(mochi.page);
  await tile(mochi.page, 'Sweets, 200 points').click();
  await step(mochi.page, /Show question/);
  await bean.page.getByLabel('Your word').fill('The Fudge');
  await button(bean.page, 'Send').click();
  await pip.page.getByLabel('Your word').fill('fudge');
  await button(pip.page, 'Send').click();
  await expect(pip.page.getByText('You both answered! Did you match?')).toBeVisible();
  await step(mochi.page, /Show answer/);
  await step(mochi.page, 'Show anyway'); // the other team is still writing
  await expect(pip.page.locator('.jd', { hasText: 'Pink Pickles' })).toContainText('Same word, +200');
  await shot(pip.page, 'word-match');
  await step(mochi.page, 'Back to board');

  // Buzzer on a phone next to the big screen.
  await pause(mochi.page);
  await tile(mochi.page, 'Sweets, 300 points').click();
  await step(mochi.page, /Show question/);
  await expect(tv.page.getByText('What is cotton candy made of?')).toBeVisible();
  await expect(bean.page.getByText('What is cotton candy made of?')).toHaveCount(0);
  await shot(bean.page, 'phone-buzzer');

  // A player cannot do what only the game host may do.
  expect(await direct(bean.page, code, { type: 'game', action: { type: 'reveal', n: 4, buzz: 0 } })).toBe(400);
  expect(await direct(bean.page, code, { type: 'claim' })).toBe(400);

  // The host closes the browser. After a while someone else can take over and the game goes on.
  await mochi.page.close();
  await button(bean.page, 'Take over as host').click({ timeout: 90_000 });
  await expect(bean.page.getByRole('button', { name: /Show answer/ })).toBeVisible();
  await expect(bean.page.getByText('Sugar', { exact: true })).toBeVisible();
  // The browser itself reports the two cheating attempts.
  for (const p of [bean, zuzu, pip, dot, tv]) expect(p.errors.filter((e) => !e.includes('400'))).toEqual([]);
});
