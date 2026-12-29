import { expect, test, type Page } from '@playwright/test';
import { button, direct, drag, host, joinByLink, person, PHONE, shot } from './people';

/** A finger: down, hold for `hold` ms, move, up. */
async function finger(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, hold: number) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: { x: number; y: number }) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
  await touch('touchStart', from);
  await page.waitForTimeout(hold);
  for (let i = 1; i <= 8; i++) await touch('touchMove', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
  // Resting before letting go: no glide. A browser does not let a page take over a touch on a gliding list.
  await page.waitForTimeout(150);
  await touch('touchEnd');
}
const middle = async (page: Page, css: string) => { const b = (await page.locator(css).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };

test('drag players into teams', async ({ browser }) => {
  const [mochi, bean, zuzu] = [await person(browser), await person(browser), await person(browser)], { page } = mochi;
  const code = await host(page, 'Mochi');
  await joinByLink(bean.page, code, 'Bean');
  await joinByLink(zuzu.page, code, 'Zuzu');
  await expect(page.locator('.pl')).toHaveCount(3);
  await expect(page.locator('.pl.drag')).toHaveCount(0);
  expect(await direct(page, code, { type: 'set', key: 'mode', value: 'teams' })).toBe(200);
  const row = (p: Page, name: string) => p.locator('.pl:not(.dragged)', { hasText: name }), team = (p: Page, i: number) => p.locator('.grp.tm' + i);

  // The host moves everyone, but not the game host.
  await expect(page.locator('.pl.drag')).toHaveCount(2);
  await drag(page, row(page, 'Bean'), team(page, 0), async () => { await expect(team(page, 0)).toHaveAttribute('data-over', ''); await shot(page, 'drag-team'); });
  for (const p of [mochi, bean, zuzu]) await expect(team(p.page, 0)).toContainText('Bean');
  await drag(page, row(page, 'Bean'), team(page, 1));
  await expect(team(zuzu.page, 1)).toContainText('Bean');
  await expect(page.locator('.dragged')).toHaveCount(0);

  // Escape and letting go elsewhere change nothing.
  await drag(page, row(page, 'Bean'), team(page, 0), () => page.keyboard.press('Escape'));
  await drag(page, row(page, 'Bean'), page.locator('.gp h2'));
  await page.waitForTimeout(300);
  await expect(team(page, 1)).toContainText('Bean');

  // The others only move themselves. Buttons in a row still work.
  await expect(bean.page.locator('.pl.drag')).toHaveCount(1);
  await drag(bean.page, row(bean.page, 'Bean'), team(bean.page, 0));
  await expect(team(page, 0)).toContainText('Bean');
  await button(page, 'Kick Bean').click();
  await button(page, 'Kick').click();
  await expect(page.locator('.pl')).toHaveCount(2);
  expect([mochi.errors, zuzu.errors]).toEqual([[], []]);
});

test('drag questions within a column', async ({ browser }) => {
  const { page, errors } = await person(browser);
  await host(page, 'Mochi');
  await button(page, 'Settings').click();
  await button(page, 'Edit').click();
  const tile = (c: number, r: number) => page.locator('.maker .qcol').nth(c).locator('.tile').nth(r), text = (c: number, r: number) => tile(c, r).locator('.qs').innerText();
  const [two, three, other] = [await text(0, 1), await text(0, 2), await text(1, 2)];

  await drag(page, tile(0, 1), tile(0, 2), () => shot(page, 'drag-question'));
  await expect(tile(0, 1).locator('.qs')).toHaveText(three);
  await expect(tile(0, 2).locator('.qs')).toHaveText(two);
  await expect(tile(0, 1).locator('.p')).toHaveText('200');
  await expect(tile(0, 2).locator('.p')).toHaveText('300');
  await expect(page.locator('.dlg')).toHaveCount(0);
  await expect(page.locator('.state')).toHaveText('Not saved');

  // Another column does not fit.
  await drag(page, tile(0, 2), tile(1, 2));
  expect([await text(0, 2), await text(1, 2)]).toEqual([two, other]);

  // A click still opens the question, now worth 300.
  await tile(0, 2).click();
  await expect(page.getByRole('textbox', { name: 'Question', exact: true })).toHaveValue(two);
  expect(errors).toEqual([]);
});

test('with a finger: hold to drag, swipe to scroll', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true })).newPage();
  await host(page, 'Mochi');
  await page.getByRole('button', { name: /Settings/ }).first().click();
  await button(page, 'Edit').click();
  const first = '.maker .qcol:nth-child(1) .tile:nth-child(1)', third = '.maker .qcol:nth-child(1) .tile:nth-child(3)';
  const label = (css: string) => page.locator(css).locator('.qs').textContent();
  const names = [await label(first), await label(third)], start = await middle(page, first);
  const saved = page.locator('.state');

  await finger(page, start, { x: start.x, y: start.y - 60 }, 0);
  await expect(saved).toHaveText('Saved');
  // The swipe scrolled. Wait until the list stands still.
  const still = async () => { const a = await middle(page, first); await page.waitForTimeout(250); return a.y !== start.y && a.y === (await middle(page, first)).y; };
  await expect.poll(still).toBe(true);
  await finger(page, await middle(page, first), await middle(page, third), 400);
  await expect(saved).toHaveText('Not saved');
  await expect(page.locator('.dlg')).toHaveCount(0);
  await expect(page.locator('.dragged')).toHaveCount(0);
  expect([await label(first), await label(third)]).not.toEqual(names);
  await shot(page, 'drag-mobile');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width);
});
