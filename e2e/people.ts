// Shared by the browser tests: several people, each on their own device.
import { expect, type Browser, type Page } from '@playwright/test';

export const PHONE = { width: 390, height: 844 }, DESKTOP = { width: 1440, height: 1024 }, TV = { width: 1920, height: 1080 };

export type Person = { page: Page; errors: string[]; /** Every live message this device received, as text. */ got: () => Promise<string[]> };

/** Own cookies, own storage. Records everything the server sends, to check for secrets. */
export async function person(browser: Browser, viewport = DESKTOP): Promise<Person> {
  const context = await browser.newContext({ viewport });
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

export const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${name}.png`, caret: 'initial' });
export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
