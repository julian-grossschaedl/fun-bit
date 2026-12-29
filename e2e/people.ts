// Shared by the browser tests: several people, each on their own device.
import { expect, type Browser, type Locator, type Page } from '@playwright/test';

export const PHONE = { width: 390, height: 844 }, DESKTOP = { width: 1440, height: 1024 }, TV = { width: 1920, height: 1080 };

export type Person = { page: Page; errors: string[]; /** Every live message this device received, as text. */ got: () => Promise<string[]> };

/** Own cookies, own storage. Records everything the server sends, to check for secrets. */
export async function person(browser: Browser, viewport = DESKTOP, locale = 'en-US'): Promise<Person> {
  const context = await browser.newContext({ viewport, locale });
  await context.addInitScript(() => {
    const w = window as unknown as { got: string[] }, Real = window.EventSource;
    w.got = [];
    window.EventSource = class extends Real { constructor(url: string | URL) { super(url); this.addEventListener('message', (e) => w.got.push(e.data)); } };
  });
  const page = await context.newPage(), errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return { page, errors, got: () => page.evaluate(() => (window as unknown as { got: string[] }).got) };
}

export async function host(page: Page, name: string): Promise<string> {
  await page.goto('/');
  await page.getByLabel('Your name').fill(name);
  await page.getByRole('button', { name: "Let's go!" }).click();
  await page.getByRole('button', { name: 'Host a party' }).click();
  await expect(page).toHaveURL(/\/join\/[A-Z0-9]{5}$/);
  return page.url().slice(-5);
}

export async function joinByLink(page: Page, code: string, name: string) {
  await page.goto('/join/' + code);
  await page.getByLabel('Your name').fill(name);
  await page.getByRole('button', { name: 'Join the party!' }).click();
  await expect(page.locator('main.lobby')).toBeVisible();
}

/** Sends an action directly, to prepare a game quickly or to try cheating. Returns the status code. */
export const direct = (page: Page, code: string, action: unknown) => page.evaluate(async ([c, a]) =>
  (await fetch(`/api/rooms/${c}/action`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) })).status, [code, action] as const);

/** Drags with the mouse, in steps like a hand. `midway` runs before letting go. */
export async function drag(page: Page, from: Locator, to: Locator, midway?: () => Promise<unknown>) {
  await from.scrollIntoViewIfNeeded();
  const a = (await from.boundingBox())!, b = (await to.boundingBox())!;
  await page.mouse.move(a.x + 40, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await midway?.();
  await page.mouse.up();
}

export const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${name}.png`, caret: 'initial' });
/** Something from the menu of a running game (game host only). */
export async function menu(page: Page, name: string) {
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name, exact: true }).click();
}
export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
