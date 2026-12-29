import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { button, direct, host, joinByLink, person, PHONE, shot, TV } from './people';

/** Two seconds of a beep. */
function wav(): Buffer {
  const rate = 8000, n = rate * 2, b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  for (let i = 0; i < n; i++) b[44 + i] = 128 + Math.round(40 * Math.sin(i / 3));
  return b;
}
/** A tall picture, like a phone photo. */
const tall = async (page: Page) => Buffer.from(await page.evaluate(() => {
  const c = document.createElement('canvas'), x = c.getContext('2d')!;
  c.width = 600; c.height = 1200;
  x.fillStyle = '#4FE3B4'; x.fillRect(0, 0, 600, 1200);
  x.fillStyle = '#FF4D5E'; x.fillRect(0, 0, 600, 60); x.fillRect(0, 1140, 600, 60);
  return c.toDataURL('image/png').split(',')[1]!;
}), 'base64');
/** A short real video, recorded by the browser itself. */
const record = async (page: Page) => Buffer.from(await page.evaluate(() => new Promise<string>((done) => {
  const c = document.createElement('canvas'), x = c.getContext('2d')!, parts: Blob[] = [], r = new MediaRecorder(c.captureStream(20), { mimeType: 'video/webm' });
  c.width = 320; c.height = 180;
  const t = setInterval(() => { x.fillStyle = `hsl(${Date.now() % 360} 80% 50%)`; x.fillRect(0, 0, 320, 180); }, 50);
  r.ondataavailable = (e) => parts.push(e.data);
  r.onstop = () => { clearInterval(t); const f = new FileReader(); f.onload = () => done((f.result as string).split(',')[1]!); f.readAsDataURL(new Blob(parts)); };
  r.start();
  setTimeout(() => r.stop(), 1500);
})), 'base64');
/** A browser that has just started sometimes records a video without a single picture, which nothing can play. */
async function webm(page: Page): Promise<Buffer> {
  for (let i = 0; i < 5; i++) { const b = await record(page); if (b.length > 1000) return b; }
  throw new Error('The browser did not record a video.');
}

test('a picture, a sound and a video that appear with the answer', async ({ browser }) => {
  test.setTimeout(180_000);
  const [mochi, bean, zuzu, tv] = [await person(browser), await person(browser, PHONE), await person(browser), await person(browser, TV)], page = mochi.page;
  const code = await host(page, 'Mochi');
  await button(page, 'Settings').click();
  await button(page, 'New quiz').click();
  await page.getByLabel('Quiz name').fill('Reveals');
  for (let i = 0; i < 4; i++) await button(page, 'Fewer columns').click();
  for (let i = 0; i < 2; i++) await button(page, 'Fewer rows').click();
  await page.locator('.maker .tile').first().click();
  const media = page.getByRole('group', { name: 'Add media to the answer' }), png = readFileSync('public/art/quiz.png');
  const files = [['cat.png', 'image/png', await tall(page)], ['cat.wav', 'audio/wav', wav()], ['cat.webm', 'video/webm', await webm(page)]] as const;
  for (const [i, [name, mimeType, buffer]] of files.entries()) {
    await page.getByRole('textbox', { name: 'Question', exact: true }).fill(`Question ${i + 1}?`);
    if (i === 0) await page.getByRole('group', { name: 'Add media', exact: true }).locator('input').first().setInputFiles({ name: 'q.png', mimeType: 'image/png', buffer: png });
    await button(page, 'Next: Answer').click();
    if (i > 0) await page.locator('#cell-a').fill(`Answer ${i + 1}`);
    await media.locator('input').nth(i).setInputFiles({ name, mimeType, buffer });
    await expect(page.locator('.mcard', { hasText: name })).toBeVisible();
    if (i === 0) await shot(page, 'maker-answer-media');
    if (i < 2) await button(page, 'Next tile').click();
  }
  await button(page, 'Done').click();
  await button(page, 'Use this quiz').click();
  await expect(page.locator('.dlg')).toContainText('1 board, 3 questions');
  await button(page, 'Done').click();
  await joinByLink(bean.page, code, 'Bean');
  await joinByLink(zuzu.page, code, 'Zuzu');
  for (const [key, value] of [['bonus', '0'], ['time', '0']]) expect(await direct(page, code, { type: 'set', key, value })).toBe(200);
  await tv.page.goto('/tv/' + code);
  await button(page, 'Start game').click();
  await expect(page.locator('main.play')).toBeVisible({ timeout: 15_000 });

  for (const [i, tag] of (['img', 'audio', 'video'] as const).entries()) {
    await page.waitForTimeout(550);
    await page.locator('.board .tile').nth(i).click();
    await page.waitForTimeout(550);
    await button(page, /Show question/).click();
    await expect(bean.page.getByText(`Question ${i + 1}?`)).toBeVisible();
    await expect(page.getByText('Shown with the answer')).toBeVisible();
    if (i === 0) await shot(page, 'answer-media-host');
    await page.waitForTimeout(550);
    await button(page, /Show answer/).click();
    for (const p of [mochi, bean, zuzu, tv]) {
      const el = p.page.locator(`.qmedia ${tag}`);
      await expect(el).toHaveCount(1); // the question's own picture is gone
      await expect(el).toBeVisible();
      if (tag === 'img') await expect.poll(() => el.evaluate((e) => (e as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      else await expect.poll(() => el.evaluate((e) => (e as HTMLMediaElement).readyState), { timeout: 20_000 }).toBeGreaterThan(1);
    }
    // Big on the TV, not cut off, and inside the panel.
    if (tag !== 'audio') {
      const box = (await tv.page.locator(`.qmedia ${tag}`).boundingBox())!, panel = (await tv.page.locator('.tvask').boundingBox())!;
      expect(box.height).toBeGreaterThan(200);
      expect(box.y + box.height).toBeLessThanOrEqual(panel.y + panel.height);
      if (tag === 'img') for (const p of [bean, zuzu, tv]) { const b = (await p.page.locator('.qmedia img').boundingBox())!; expect(b.height / b.width).toBeGreaterThan(1.8); }
    }
    // Starts by itself for the game host, not on every phone at once.
    if (tag !== 'img') {
      await expect.poll(() => page.locator(`.qmedia ${tag}`).evaluate((e) => (e as HTMLMediaElement).currentTime)).toBeGreaterThan(0);
      expect(await bean.page.locator(`.qmedia ${tag}`).evaluate((e) => (e as HTMLMediaElement).paused)).toBe(true);
    }
    await shot(bean.page, `answer-media-phone-${tag}`);
    await shot(tv.page, `answer-media-tv-${tag}`);
    await page.waitForTimeout(550); // host steps are locked for half a second
    await button(page, 'Back to board').click();
  }

  // Before the answer nobody but the host was sent its address or name.
  for (const p of [bean, zuzu, tv]) {
    let early = 0;
    for (const m of await p.got()) {
      const q = (JSON.parse(m) as { play: { q: { shown: boolean; answerMedia: unknown } | null } | null }).play?.q;
      expect(m).not.toMatch(/cat\.(png|wav|webm)/);
      if (q && !q.shown) { early++; expect(q.answerMedia).toBeNull(); }
    }
    expect(early).toBeGreaterThan(2);
  }
  for (const p of [mochi, bean, zuzu, tv]) expect(p.errors).toEqual([]);
});
