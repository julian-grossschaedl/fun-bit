import { expect, test } from '@playwright/test';
import { button, DESKTOP, host, joinByLink, person, PHONE, shot, TV } from './people';

test("Who's Cheating?: own questions, a silent peek, votes, a reload, and the winner", async ({ browser }) => {
  const [mochi, bean, zuzu, tv] = [await person(browser), await person(browser, PHONE), await person(browser, DESKTOP), await person(browser, TV)], all = [mochi, bean, zuzu];
  const code = await host(mochi.page, 'Mochi');
  await joinByLink(bean.page, code, 'Bean');
  await joinByLink(zuzu.page, code, 'Zuzu');
  await tv.page.goto('/tv/' + code);

  await button(mochi.page, /Who's Cheating/).click();
  await expect(mochi.page.locator('.inf .sum')).toContainText('24 questions');
  await button(mochi.page, 'Settings').click();
  await mochi.page.getByLabel('Your questions').fill('bad line\n' + Array.from({ length: 6 }, (_, i) => `What is number ${i}? | SECRET${i}`).join('\n'));
  await expect(mochi.page.locator('.ckp')).toContainText('Line 1');
  await shot(mochi.page, 'cheat-questions');
  await button(mochi.page, 'Done').click();
  await expect(bean.page.locator('.inf .sum')).toContainText('6 questions');
  await shot(mochi.page, 'cheat-lobby');

  await button(mochi.page, 'Start game').click();
  for (const p of [...all, tv]) await expect(p.page.locator('.ck')).toBeVisible();
  for (let i = 0; i < 6; i++) {
    await expect(mochi.page.getByText(`Turn ${i + 1} of 6`)).toBeVisible();
    await expect.poll(async () => (await Promise.all(all.map((p) => button(p.page, 'Reveal answer').count()))).reduce((a, b) => a + b)).toBe(1);
    const at = (await Promise.all(all.map((p) => button(p.page, 'Reveal answer').count()))).indexOf(1);
    const hot = all[at]!, rest = all.filter((p) => p !== hot), field = hot.page.getByLabel('Your answer');
    if (i % 2 === 0) {
      // In the text field, space is just a space.
      await field.click();
      await hot.page.keyboard.type('a b');
      await expect(button(hot.page, 'Reveal answer')).toBeVisible();
      if (i === 0) await shot(hot.page, 'cheat-hot');
      const watchers = [...rest, tv], before = await Promise.all(watchers.map((p) => p.got()));
      await field.blur();
      await hot.page.keyboard.press('Space');
      await expect(hot.page.locator('div.cks')).toContainText('SECRET');
      await expect(field).toHaveValue('a b');
      await hot.page.waitForTimeout(400);
      expect(await Promise.all(watchers.map((p) => p.got())), 'a peek sends nothing to the others').toEqual(before);
      if (i === 0) { await shot(hot.page, 'cheat-peeked'); await shot(rest[0]!.page, 'cheat-watch'); await shot(tv.page, 'cheat-tv');
        await mochi.page.setViewportSize(PHONE); await shot(mochi.page, 'cheat-host-phone'); await mochi.page.setViewportSize(DESKTOP); }
      await field.fill((await hot.page.locator('div.cks').textContent())!);
    } else await field.fill('no idea');
    await button(hot.page, 'Lock in').click();
    for (const p of rest) await expect(button(p.page, 'Honest')).toBeVisible();
    if (i === 1) {
      // A reload in the middle brings a player back to the vote.
      await rest[0]!.page.reload();
      await expect(button(rest[0]!.page, 'Honest')).toBeVisible();
    }
    if (i === 0) await shot(rest[0]!.page, 'cheat-vote');
    // A sign above every voter: dots, then a check.
    const sign = (p: typeof mochi, text: string) => p.page.getByRole('img', { name: text });
    await expect(sign(hot, 'has not voted yet')).toHaveCount(2);
    await button(rest[0]!.page, 'Peeked!').click();
    for (const p of [...all, tv]) { await expect(sign(p, 'has voted')).toHaveCount(1); await expect(sign(p, 'has not voted yet')).toHaveCount(1); }
    if (i === 0) for (const [p, name] of [[mochi, 'desktop'], [bean, 'phone'], [tv, 'tv']] as const) await shot(p.page, 'cheat-voting-' + name);
    await button(rest[1]!.page, 'Honest').click();
    await expect(mochi.page.locator('.ckt')).toContainText(i % 2 ? 'honest!' : 'peeked!');
    expect((await mochi.page.locator('.votes .tagv').allTextContents()).sort()).toEqual(['Honest', 'Peeked']);
    if (i === 0) for (const [p, name] of [[mochi, 'desktop'], [bean, 'phone'], [tv, 'tv']] as const) await shot(p.page, 'cheat-result-' + name);
    await button(mochi.page, /Next question|Final scores/).click();
  }
  await expect(mochi.page.getByRole('dialog', { name: 'Final scores' })).toBeVisible();
  await mochi.page.waitForTimeout(4000);
  await shot(mochi.page, 'cheat-final');
  await shot(bean.page, 'cheat-final-phone');
  await button(mochi.page, 'Back to lobby').click();

  // The other game still works, with its own quiz.
  await button(mochi.page, /Big Brain Board/).click();
  await expect(mochi.page.locator('.inf .sum')).toContainText('board');
  await button(mochi.page, /Who's Cheating/).click();
  await expect(mochi.page.locator('.inf .sum')).toContainText('6 questions');
  for (const p of [...all, tv]) {
    expect(p.errors).toEqual([]);
    expect(await p.page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});
