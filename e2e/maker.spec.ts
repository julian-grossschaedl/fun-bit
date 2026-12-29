import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const PNG = readFileSync('public/art/quiz.png');
const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${name}.png`, caret: 'initial' });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });

async function host(page: Page) {
  await page.goto('/');
  await page.getByLabel('Your name').fill('Mochi');
  await button(page, "Let's go!").click();
  await button(page, 'Host a party').click();
  await expect(page.locator('main.lobby')).toBeVisible();
}
function watch(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

test('make a quiz, save it, reload, use it, export and import it', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 1024 } })).newPage(), errors = watch(page);
  await host(page);

  // The example opens and looks like the design.
  await button(page, 'Settings').click();
  await button(page, 'Edit').click();
  await expect(page.locator('.maker .tile')).toHaveCount(25);
  await expect(page.locator('.state')).toHaveText('Saved');
  await shot(page, 'maker');
  await button(page, /^Food, 500 points/).click();
  await button(page, 'Answer').click();
  await shot(page, 'maker-color');
  await button(page, 'Done').click();
  await button(page, 'Lobby').click();

  // A new quiz.
  await button(page, 'Settings').click();
  await button(page, 'New quiz').click();
  await page.getByLabel('Quiz name').fill('Office Party');
  await page.getByLabel('Category 1', { exact: true }).fill('Cats');
  for (let i = 0; i < 3; i++) await button(page, 'Fewer columns').click();
  for (let i = 0; i < 3; i++) await button(page, 'Fewer rows').click();
  await expect(page.locator('.maker .tile')).toHaveCount(4);

  await button(page, 'Cats, 100 points, empty').click();
  await button(page, 'More points').click();
  await page.getByRole('textbox', { name: 'Question', exact: true }).fill('SECRETQUESTION one?');
  await page.locator('input[type=file]').first().setInputFiles({ name: 'secret-answer.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') });
  await expect(page.locator('.dlg .err')).toContainText('does not work as a picture');
  await page.locator('input[type=file]').first().setInputFiles({ name: 'secret-answer.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.locator('.mimg')).toBeVisible();
  await shot(page, 'maker-question');
  await button(page, 'Next: Answer').click();
  await expect(page.locator('.pnote')).toHaveText('There is no answer yet.');
  await page.locator('#cell-a').fill('SECRETANSWER');
  await expect(page.locator('.pnote')).toHaveCount(0);
  await button(page, 'Extras').click();
  await button(page, 'Add a hint').click();
  await page.getByLabel('Hint 1', { exact: true }).fill('A hint');
  await shot(page, 'maker-write');

  await button(page, 'Next tile').click();
  await page.getByRole('textbox', { name: 'Question', exact: true }).fill('Two?');
  await button(page, 'Next: Answer').click();
  await button(page, 'Change type').click();
  await shot(page, 'maker-types');
  await button(page, 'Multiple choice').click();
  await page.getByLabel('Choice A', { exact: true }).fill('Yes');
  await page.getByLabel('Choice B', { exact: true }).fill('No');
  await button(page, 'Choice B is right').click();
  await button(page, 'Remove choice A').click();
  await expect(button(page, 'Choice A is right')).toHaveAttribute('aria-pressed', 'true');
  await shot(page, 'maker-choice');
  await button(page, 'Next tile').click();
  await page.getByRole('textbox', { name: 'Question', exact: true }).fill('Three?');
  await button(page, 'Next: Answer').click();
  await expect(page.locator('.kcard')).toContainText('Multiple choice'); // the type is kept for the next tile
  await button(page, 'Change type').click();
  await button(page, 'Color').click();
  await page.getByLabel('The right color').fill('#12ab34');
  await button(page, 'Next tile').click();
  await page.getByRole('textbox', { name: 'Question', exact: true }).fill('Four?');
  await button(page, 'Next: Answer').click();
  await button(page, 'Change type').click();
  await button(page, 'Team clue').click();
  await expect(page.locator('.pnote').first()).toContainText('only works in teams');
  await page.getByLabel('Task for the writer').fill('Describe it');
  await shot(page, 'maker-clue');
  await button(page, 'Done').click();
  await expect(page.locator('.elig')).toContainText('Board 1 is not eligible');
  await button(page, 'Play in teams').click();
  await expect(page.locator('.elig')).toHaveCount(0);

  await button(page, /^Example question for Cats/).click();
  await page.getByRole('textbox', { name: 'Question', exact: true }).fill('An example?');
  await button(page, 'Done').click();
  await button(page, 'Add final question').click();
  await page.getByLabel('Topic').fill('The 90s');
  await page.getByRole('textbox', { name: 'Question', exact: true }).fill('Last one?');
  await shot(page, 'maker-final');
  await button(page, 'Done').click();
  await button(page, 'Add board').click();
  await button(page, 'Remove this board').click();
  await page.getByText('Remove?').click();
  await expect(page.locator('.tabs').getByText(/^Board/)).toHaveCount(1);
  await expect(page.locator('.mf')).toContainText('4 of 4 tiles written.');
  await expect(page.locator('.state')).toHaveText('Not saved');
  await button(page, 'Save').click();
  await expect(page.locator('.state')).toHaveText('Saved');

  // To file.
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'To file').click()]);
  expect(download.suggestedFilename()).toBe('Office Party.json');
  const text = readFileSync(await download.path(), 'utf8');
  expect(JSON.parse(text)).toMatchObject({ app: 'Fun Bit', version: 1, quizzes: [{ name: 'Office Party' }] });
  await button(page, 'Done').click();

  // The room gets it, but nothing secret comes back in the live updates.
  await button(page, 'Use this quiz').click();
  await expect(page.locator('.dlg')).toContainText('Office Party', { timeout: 20_000 }); // the upload can take a moment
  await expect(page.locator('.dlg')).toContainText('1 board, 5 questions');
  const live = await page.evaluate(async () => {
    const r = (await fetch(`/api/rooms/${location.pathname.slice(-5)}/events`)).body!.getReader(), t = new TextDecoder().decode((await r.read()).value);
    void r.cancel();
    return t;
  });
  expect(live).toContain('Office Party');
  expect(live).not.toMatch(/SECRET|secret-answer|api\/media/);

  // Reload: still there, and still editable.
  await page.reload();
  await button(page, 'Settings').click();
  await expect(page.locator('.dlg')).toContainText('Office Party');
  await button(page, 'Edit').click();
  await button(page, 'Cats, 150 points, buzzer').click();
  await expect(page.locator('.mimg')).toBeVisible();
  await button(page, 'Answer').click();
  await expect(page.locator('#cell-a')).toHaveValue('SECRETANSWER');
  await button(page, 'Done').click();

  // Delete it, then bring it back from the file.
  await button(page, 'Load').click();
  await expect(page.locator('.sv')).toHaveCount(4);
  await shot(page, 'maker-load');
  await button(page, 'Delete Office Party').click();
  await button(page, 'Really delete Office Party').click();
  await expect(page.locator('.sv')).toHaveCount(3);
  await button(page, 'Open a file').click();
  await page.locator('.fpick input').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nope') });
  await expect(page.locator('.fnote.bad')).toContainText('Nothing was changed');
  await page.locator('.fpick input').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.locator('.fnote')).toContainText('"Office Party" is open now.');
  await button(page, 'Done').click();
  await expect(page.locator('.sv')).toHaveCount(4);

  // A new party starts with the quiz used last. Leave first, otherwise the address leads back into this one.
  // An open board maker would get a new party by itself (decision 35), so close it before.
  await button(page, 'Close').click();
  await button(page, 'Lobby').click();
  await expect(page.locator('main.lobby')).toBeVisible();
  await page.evaluate(() => fetch(`/api/rooms/${location.pathname.slice(-5)}/action`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"type":"leave"}' }));
  await expect(page.getByText('Your party or theirs?')).toBeVisible();
  await host(page);
  await button(page, 'Settings').click();
  await expect(page.locator('.dlg')).toContainText('Office Party');
  expect(errors).toEqual([]);
});

test('works on a phone, and guests cannot change the quiz', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errors = watch(page);
  await host(page);
  const code = page.url().slice(-5);
  await page.getByRole('button', { name: /Settings/ }).first().click();
  await button(page, 'Edit').click();
  await shot(page, 'maker-mobile');
  await button(page, /^Animals, 100 points/).click();
  await shot(page, 'maker-mobile-write');
  await button(page, 'Next: Answer').click();
  await button(page, 'Change type').click();
  await shot(page, 'maker-mobile-types');
  await button(page, 'Done').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  const guest = await (await browser.newContext()).newPage();
  await guest.goto('/join/' + code);
  await guest.getByLabel('Your name').fill('Bean');
  await button(guest, 'Join the party!').click();
  await expect(guest.locator('main.lobby')).toBeVisible();
  for (const [path, type] of [['quiz', 'application/json'], ['media?kind=pic', 'image/png']] as const) {
    const r = await guest.evaluate(async ([p, t, c]) => { const x = await fetch(`/api/rooms/${c}/${p}`, { method: 'POST', headers: { 'Content-Type': t! }, body: '{}' }); return [x.status, await x.text()]; }, [path, type, code]);
    expect(r).toEqual([400, expect.stringContaining('Only the host')]);
  }
  expect(errors).toEqual([]);
});

test('a reload right after "Use this quiz" does not lock the quiz', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 1024 } })).newPage();
  await host(page);
  await button(page, 'Settings').click();
  await button(page, 'New quiz').click();
  await page.getByLabel('Quiz name').fill('Fast');
  await button(page, 'Use this quiz').click();
  await expect(page.locator('.dlg')).toContainText('Fast');
  await page.reload();
  await button(page, 'Settings').click();
  await expect(page.locator('.dlg')).toContainText('Fast');
  await expect(button(page, 'Edit')).toBeEnabled();
});
