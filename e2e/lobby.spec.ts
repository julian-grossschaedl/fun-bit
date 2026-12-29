import { expect, test } from '@playwright/test';
import { host, joinByLink, person, PHONE, shot } from './people';

test('a party of four: join, ready, reload, teams, kick, start, leave', async ({ browser }) => {
  const [mochi, bean, zuzu, pip, tv] = [await person(browser), await person(browser, PHONE), await person(browser), await person(browser), await person(browser)];
  await mochi.page.goto('/');
  await shot(mochi.page, 'desktop-name');
  const code = await host(mochi.page, 'Mochi');
  await expect(mochi.page.getByRole('button', { name: 'Start game' })).toBeDisabled();

  // Bean joins on a phone with the invite link.
  await bean.page.goto('/join/' + code);
  await expect(bean.page.locator('.invite')).toContainText('Mochi invited you to party ' + code);
  await shot(bean.page, 'mobile-invite');
  await joinByLink(bean.page, code, 'Bean');

  // Zuzu types the code, wrong the first time.
  await zuzu.page.goto('/');
  await zuzu.page.getByLabel('Your name').fill('Zuzu');
  await zuzu.page.getByRole('button', { name: "Let's go!" }).click();
  await shot(zuzu.page, 'desktop-choose');
  await zuzu.page.getByRole('button', { name: 'Join a party' }).click();
  await zuzu.page.getByLabel('Party code').fill('00000');
  await zuzu.page.getByRole('button', { name: 'Let me in!' }).click();
  await expect(zuzu.page.locator('.err')).toBeVisible();
  await zuzu.page.getByLabel('Party code').fill(code.toLowerCase());
  await zuzu.page.getByRole('button', { name: 'Let me in!' }).click();
  await joinByLink(pip.page, code, 'Pip');

  // One slot stands for all the free spots.
  await expect(mochi.page.getByRole('button', { name: 'Invite friends' })).toContainText('8 free spots');

  // Everyone sees everyone, live.
  for (const p of [mochi, bean, zuzu, pip]) await expect(p.page.locator('.pl .n')).toHaveCount(4);
  await zuzu.page.getByRole('button', { name: "I'm ready!" }).click();
  await expect(mochi.page.locator('.inf')).toContainText('2 not ready yet');
  await shot(mochi.page, 'desktop-lobby-host');
  await shot(zuzu.page, 'desktop-lobby-guest');
  await shot(bean.page, 'mobile-lobby-guest');

  // A reload brings a player back as the same person.
  await zuzu.page.reload();
  await expect(zuzu.page.locator('.pl.mine')).toContainText('Zuzu (you)');
  await expect(zuzu.page.locator('.pl.mine')).toContainText('Ready');
  await expect(mochi.page.locator('.pl')).toHaveCount(4);

  // Teams and settings.
  await mochi.page.getByRole('button', { name: 'Settings', exact: true }).click();
  await shot(mochi.page, 'desktop-settings');
  await mochi.page.getByRole('button', { name: 'Load a quiz' }).click();
  await shot(mochi.page, 'desktop-load');
  await mochi.page.getByRole('button', { name: 'Close' }).click();
  await mochi.page.getByRole('button', { name: 'Players', exact: true }).click();
  await mochi.page.getByRole('button', { name: 'Teams', exact: true }).click();
  await mochi.page.getByRole('button', { name: 'Done' }).click();
  await bean.page.getByRole('button', { name: 'Mint Goblins' }).click();
  await expect(mochi.page.locator('.grp.tm1')).toContainText('Bean');
  await mochi.page.getByRole('button', { name: 'Shuffle' }).click();
  await expect(mochi.page.getByText('No team yet')).toHaveCount(0);
  await shot(mochi.page, 'desktop-teams');
  await mochi.page.getByRole('button', { name: 'Move players' }).click();
  await shot(mochi.page, 'desktop-move');
  await mochi.page.getByRole('button', { name: 'Done' }).click();

  await tv.page.goto('/tv/' + code);
  await expect(tv.page.locator('.tvp')).toHaveCount(4);
  await expect(mochi.page.locator('.pl')).toHaveCount(4);
  await tv.page.setViewportSize({ width: 1920, height: 1080 });
  await shot(tv.page, 'tv-lobby');

  // Kick, start, back, leave.
  await mochi.page.getByRole('button', { name: 'Kick Pip' }).click();
  await shot(mochi.page, 'desktop-kick');
  await mochi.page.getByRole('button', { name: 'Kick', exact: true }).click();
  await expect(pip.page.getByText('The host kicked you out of the lobby. Awkward.')).toBeVisible();
  // Pip may have been alone in a team, so spread the players again.
  await mochi.page.getByRole('button', { name: 'Shuffle' }).click();
  await mochi.page.getByRole('button', { name: 'Start game' }).click();
  for (const p of [mochi, bean, zuzu]) await expect(p.page.getByRole('dialog', { name: 'Game starting' })).toBeVisible();
  for (const p of [mochi, bean, zuzu]) await expect(p.page.locator('main.play')).toBeVisible({ timeout: 15_000 });
  await mochi.page.getByRole('button', { name: 'End game' }).click();
  await mochi.page.getByRole('button', { name: 'Really end?' }).click();
  await expect(bean.page.getByRole('dialog')).toHaveCount(0);
  await mochi.page.getByRole('button', { name: 'Leave lobby' }).last().click();
  await mochi.page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(mochi.page.getByText('Your party or theirs?')).toBeVisible();
  await expect(bean.page.getByRole('button', { name: 'Start game' })).toBeVisible();

  // Nothing scrolls sideways on a phone.
  expect(await bean.page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE.width);
  await bean.page.getByRole('button', { name: 'Show all players' }).click();
  await shot(bean.page, 'mobile-players');
  // The wrong code above gives one expected 404.
  for (const p of [mochi, bean, pip, tv]) expect(p.errors).toEqual([]);
  expect(zuzu.errors.filter((e) => !e.includes('404'))).toEqual([]);
});

test('an outsider gets nothing about the players', async ({ browser }) => {
  const mochi = await person(browser), stranger = await person(browser);
  const code = await host(mochi.page, 'Mochi');
  await stranger.page.goto('/');
  const text = await stranger.page.evaluate(async (c) => (await fetch(`/api/rooms/${c}/events`)).text(), code);
  expect(text).toContain('event: gone');
  expect(text).not.toContain('Mochi');
  const act = await stranger.page.evaluate(async (c) => (await fetch(`/api/rooms/${c}/action`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"type":"start"}' })).status, code);
  expect(act).toBe(400);
});
