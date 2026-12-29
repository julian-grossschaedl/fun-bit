import { expect, test, type Page } from '@playwright/test';
import { button, direct, DESKTOP, joinByLink, person, PHONE, shot, TV } from './people';

/** Texts that were shown without a German version. */
const missing = (page: Page) => page.evaluate(() => [...(window as unknown as { missingWords: Set<string> }).missingWords]);
const joinGerman = async (page: Page, code: string, name: string) => {
  await page.goto('/join/' + code);
  await page.getByLabel('Dein Name').fill(name);
  await button(page, 'Zur Party!').click();
  await expect(page.locator('main.lobby')).toBeVisible();
};
const hostGerman = async (page: Page, name: string) => {
  await page.goto('/');
  await page.getByLabel('Dein Name').fill(name);
  await button(page, "Los geht's!").click();
  await button(page, 'Party starten').click();
  await expect(page).toHaveURL(/\/join\/[A-Z0-9]{5}$/);
  return page.url().slice(-5);
};
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('every device chooses its own language, and keeps it', async ({ browser }) => {
  const [mochi, bean] = [await person(browser, DESKTOP), await person(browser, PHONE, 'de-DE')], { page } = mochi;
  await page.goto('/');
  await expect(page.getByLabel('Your name')).toBeVisible();
  await shot(page, 'lang-start');
  await button(page, 'Deutsch').click();
  await expect(page.getByLabel('Dein Name')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await page.reload();
  await expect(page.getByLabel('Dein Name')).toBeVisible();
  await button(page, 'English').click();
  await page.getByLabel('Your name').fill('Mochi');
  await button(page, "Let's go!").click();
  await button(page, 'Host a party').click();
  await expect(page).toHaveURL(/\/join\/[A-Z0-9]{5}$/);
  const code = page.url().slice(-5);

  // A German phone starts in German. Its owner can change that in the settings, and nobody else notices.
  await joinGerman(bean.page, code, 'Bean');
  await shot(bean.page, 'lang-lobby-phone');
  await expect(bean.page.getByText('Ich bin bereit!')).toBeVisible();
  await button(bean.page, 'Deine Einstellungen').click();
  await shot(bean.page, 'lang-settings-phone');
  await button(bean.page, 'English').click();
  await expect(bean.page.getByRole('dialog', { name: 'Your settings' })).toBeVisible();
  await button(bean.page, 'Deutsch').click();
  await button(bean.page, 'Fertig').click();
  await expect(button(page, 'Start game')).toBeVisible();

  // The host changes it in the game settings. The example quiz follows.
  await button(page, 'Settings').click();
  await shot(page, 'lang-settings-host');
  await button(page, 'Deutsch').click();
  await expect(page.getByRole('dialog', { name: 'Spieleinstellungen' })).toContainText('Unnützes Wissen');
  await button(page, 'English').click();
  await expect(page.getByRole('dialog', { name: 'Game settings' })).toContainText('Useless Knowledge');
  expect(await missing(bean.page)).toEqual([]);
  for (const p of [mochi, bean]) expect(p.errors).toEqual([]);
});

test('Big Brain Board in German, from the board maker to the winner', async ({ browser }) => {
  test.setTimeout(150_000);
  const [mochi, bean, zuzu, tv] = [await person(browser, DESKTOP, 'de-DE'), await person(browser, PHONE, 'de-DE'), await person(browser, DESKTOP), await person(browser, TV, 'de-AT')], { page } = mochi;
  const code = await hostGerman(page, 'Mochi');
  await joinGerman(bean.page, code, 'Bean');
  await joinByLink(zuzu.page, code, 'Zuzu'); // stays English
  await tv.page.goto('/tv/' + code);
  await expect(tv.page.getByText('Wer ist da?')).toBeVisible();
  await shot(page, 'de-lobby'); await shot(bean.page, 'de-lobby-phone'); await shot(tv.page, 'de-lobby-tv');

  await button(page, 'Einstellungen').click();
  await expect(page.locator('.qcard')).toContainText('Unnützes Wissen');
  for (const tab of ['Spieler', 'Antworten', 'Punkte', 'Extras', 'Quiz']) { await page.locator('.stabs').getByRole('button', { name: tab }).click(); await shot(page, 'de-settings-' + tab); }
  await button(page, 'Quiz laden').click();
  await expect(page.locator('.sv')).toHaveCount(3);
  await shot(page, 'de-load');
  await button(page, 'Schließen').click();
  await button(page, 'Bearbeiten').click();
  await shot(page, 'de-maker');
  await page.locator('.tile').first().click();
  await shot(page, 'de-tile');
  await page.locator('.st3 button').nth(1).click();
  await button(page, 'Art ändern').click();
  await shot(page, 'de-kinds');
  for (const [i, kind] of ['Wähler zuerst', 'Alle tippen', 'Multiple Choice', 'Farbe', 'Team-Hinweis', 'Jedes Team tippt', 'Gleiches Wort', 'Buzzer'].entries()) {
    if (i) await button(page, 'Art ändern').click();
    await page.locator('.kgroup').getByRole('button', { name: kind, exact: true }).click();
  }
  await page.locator('.st3 button').nth(2).click();
  await button(page, 'Tipp dazu').click();
  await shot(page, 'de-extras');
  await button(page, 'Abbrechen').or(button(page, 'Nächstes Feld')).first().click();
  await page.keyboard.press('Escape');
  await button(page, 'Lobby').click();

  for (const [key, value] of [['bonus', '0'], ['time', '60']]) expect(await direct(page, code, { type: 'set', key, value })).toBe(200);
  await button(page, 'Starten').click();
  await expect(page.locator('main.play')).toBeVisible({ timeout: 15_000 });
  await button(page, 'Wer fängt an?').click();
  await page.waitForTimeout(3500);
  await shot(page, 'de-board'); await shot(bean.page, 'de-board-phone'); await shot(tv.page, 'de-board-tv');
  await expect(zuzu.page.locator('.stat')).toContainText(/Pick a tile|choosing a tile/);

  const open = async (name: string) => { await page.waitForTimeout(550); await button(page, name).click(); await page.waitForTimeout(550); await button(page, /Frage zeigen/).click(); };
  const reveal = async () => { await page.waitForTimeout(550); await button(page, /Antwort zeigen/).click(); await page.waitForTimeout(550); };
  // Buzzer.
  await open('Tiere, 300 Punkte');
  await button(bean.page, 'BUZZ!').click();
  await shot(page, 'de-buzz'); await shot(bean.page, 'de-buzz-phone'); await shot(tv.page, 'de-buzz-tv');
  await button(page, 'Bean lag falsch').click();
  await button(zuzu.page, 'BUZZ!').click();
  await button(page, 'Zuzu lag richtig').click();
  await shot(bean.page, 'de-answer-phone');
  await page.waitForTimeout(550);
  await button(page, 'Zum Board').click();
  // Everyone types. "würfel" without the article is exactly right and marked by itself.
  await open('Tiere, 400 Punkte');
  await bean.page.getByLabel('Deine Antwort').fill('würfel');
  await button(bean.page, 'Senden').click();
  await expect(bean.page.getByText('Gesendet! Nur Mochi sieht')).toBeVisible();
  await reveal();
  await expect(page.getByText('1 Person antwortet noch.')).toBeVisible();
  await shot(page, 'de-warning');
  await button(page, 'Trotzdem zeigen').click();
  await expect(bean.page.locator('.jd', { hasText: 'Bean' })).toContainText('Richtig, +400');
  await page.waitForTimeout(550);
  await button(page, 'Zum Board').click();
  // Color.
  await open('Essen, 500 Punkte');
  await shot(bean.page, 'de-color-phone');
  await button(bean.page, 'Farbe senden').click();
  await button(zuzu.page, 'Send my color').click();
  await reveal();
  await expect(tv.page.locator('.jd').first()).toContainText('getroffen');
  await button(page, 'Zum Board').click();
  await page.waitForTimeout(550);

  for (const item of ['Punkte ändern', 'Fragen bearbeiten', 'Deine Einstellungen']) {
    await button(page, 'Menü').click();
    if (item === 'Punkte ändern') await shot(page, 'de-menu');
    await button(page, item).click();
    await shot(page, 'de-' + item.slice(0, 6));
    await page.keyboard.press('Escape');
  }
  // The final.
  await button(page, 'Menü').click(); await button(page, 'Nächstes Board').click();
  await expect(page.getByText('Board 2 von 2')).toBeVisible();
  await page.waitForTimeout(550);
  await button(page, 'Menü').click(); await button(page, 'Finalwette').click();
  await expect(bean.page.getByText('Haie')).toBeVisible();
  await shot(bean.page, 'de-bet-phone'); await shot(page, 'de-bet'); await shot(tv.page, 'de-bet-tv');
  await button(bean.page, 'Setzen').click();
  await page.waitForTimeout(550);
  await button(page, 'Wetten schließen').click();
  await page.waitForTimeout(550);
  await button(page, /Frage zeigen/).click();
  await bean.page.getByLabel('Deine Antwort').fill('Null');
  await button(bean.page, 'Senden').click();
  await reveal();
  await button(page, 'Trotzdem zeigen').click();
  await expect(page.locator('.jd', { hasText: 'Bean' })).toContainText('Richtig');
  await page.waitForTimeout(550);
  await button(page, 'Zum Endstand').click();
  await expect(bean.page.locator('.wint')).toBeVisible();
  await bean.page.waitForTimeout(3500);
  await shot(page, 'de-final'); await shot(bean.page, 'de-final-phone'); await shot(tv.page, 'de-final-tv');
  await expect(zuzu.page.getByRole('dialog', { name: 'Final scores' })).toBeVisible();
  for (const p of [mochi, bean, tv]) expect(await missing(p.page)).toEqual([]);
  expect(await wide(bean.page)).toBeLessThanOrEqual(0);
  for (const p of [mochi, bean, zuzu, tv]) expect(p.errors).toEqual([]);
});

test("teams, Wavelength and Who's Cheating? in German", async ({ browser }) => {
  test.setTimeout(150_000);
  const [mochi, bean, pip, zuzu, tv] = [await person(browser, DESKTOP, 'de-DE'), await person(browser, PHONE, 'de-DE'), await person(browser, PHONE, 'de-DE'), await person(browser, DESKTOP, 'de-DE'), await person(browser, TV, 'de-DE')], all = [mochi, bean, pip, zuzu], { page } = mochi;
  const code = await hostGerman(page, 'Mochi');
  await tv.page.goto('/tv/' + code);
  for (const [p, name] of [[bean, 'Bean'], [pip, 'Pip'], [zuzu, 'Zuzu']] as const) await joinGerman(p.page, code, name);

  // Wavelength.
  await button(page, /Wellenlänge/).click();
  await shot(page, 'de-wave-problem');
  for (const p of all) await button(p.page, p === mochi ? 'Beitreten' : p === bean ? 'Rosa Gurken' : 'Minz-Kobolde').first().click();
  await shot(page, 'de-wave-lobby'); await shot(tv.page, 'de-wave-lobby-tv');
  expect(await direct(page, code, { type: 'set', key: 'rounds', value: '2' })).toBe(200);
  await button(page, 'Starten').click();
  await expect(page.getByText('Runde 1 von 2')).toBeVisible({ timeout: 15_000 });
  const giver = (await page.locator('.wlx').count()) ? mochi : bean, mate = giver === mochi ? bean : mochi;
  await giver.page.getByLabel('Dein Hinweis').fill('zwei Wörter');
  await expect(giver.page.getByText('Nur ein Wort!')).toBeVisible();
  await shot(giver.page, 'de-wave-clue');
  await giver.page.getByLabel('Dein Hinweis').fill('Großartig');
  await button(giver.page, 'Senden').click();
  await mate.page.locator('.wlb').nth(8).click();
  await shot(mate.page, 'de-wave-guess'); await shot(giver.page, 'de-wave-watch');
  await button(mate.page, '8 einloggen').click();
  await expect(tv.page.locator('.wlr')).toBeVisible();
  await shot(tv.page, 'de-wave-result-tv');
  await button(page, 'Weiter').click();
  await button(page, 'Menü').click(); await button(page, 'Spiel beenden').click(); await button(page, 'Wirklich beenden?').click();

  // Who's Cheating? with the German example questions.
  await button(page, /Wer schummelt/).click();
  await expect(page.locator('.inf .sum')).toContainText('24 Fragen');
  await button(page, 'Einstellungen').click();
  await shot(page, 'de-cheat-settings');
  await page.getByRole('textbox', { name: 'Deine Fragen' }).fill('schlecht');
  await expect(page.locator('.ckp')).toContainText('Zeile 1: braucht eine Frage');
  await page.getByRole('textbox', { name: 'Deine Fragen' }).fill('');
  await button(page, 'Fertig').click();
  await expect(page.locator('.inf .sum')).toContainText('24 Fragen');
  expect(await direct(page, code, { type: 'set', key: 'rounds', value: '1' })).toBe(200);
  await button(page, 'Starten').click();
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText(`Runde ${i + 1} von 4`)).toBeVisible({ timeout: 15_000 });
    const counts = () => Promise.all(all.map((p) => button(p.page, 'Antwort aufdecken').count()));
    await expect.poll(async () => (await counts()).reduce((a, b) => a + b)).toBe(1);
    const hot = all[(await counts()).indexOf(1)]!, rest = all.filter((p) => p !== hot);
    if (i === 0) {
      await expect(hot.page.locator('.asking')).toContainText(/Wie|Wa|Wel|In |Aus|Wer/);
      await shot(hot.page, 'de-cheat-hot'); await shot(rest[0]!.page, 'de-cheat-watch');
    }
    await button(hot.page, 'Antwort aufdecken').click();
    await button(hot.page, 'Einloggen').click();
    if (i === 0) { await expect(button(bean === hot ? pip.page : bean.page, 'Ehrlich')).toBeVisible(); await shot(bean === hot ? pip.page : bean.page, 'de-cheat-vote'); }
    for (const p of rest) await button(p.page, 'Gespickt!').click();
    await expect(page.locator('.ckt')).toContainText('geschummelt!');
    if (i === 0) { await shot(page, 'de-cheat-result'); await shot(tv.page, 'de-cheat-result-tv'); }
    await button(page, /Nächste Frage|Endstand/).click();
  }
  await page.waitForTimeout(3500);
  await shot(page, 'de-cheat-final');
  await button(page, 'Zur Lobby').click();

  // Big Brain Board in teams: the names of the teams are German everywhere.
  await button(page, /Big Brain Board/).click();
  for (const [key, value] of [['mode', 'teams'], ['bonus', '0']]) expect(await direct(page, code, { type: 'set', key, value })).toBe(200);
  await button(page, 'Starten').click();
  await expect(bean.page.locator('.scores')).toContainText('Rosa Gurken', { timeout: 15_000 });
  await button(page, 'Tiere, 300 Punkte').click();
  await page.waitForTimeout(550);
  await button(page, /Frage zeigen/).click();
  await button(pip.page, 'BUZZ!').click();
  await expect(tv.page.locator('.jd')).toContainText('Pip, Minz-Kobolde');
  await shot(bean.page, 'de-teams-phone');
  for (const p of [...all, tv]) expect(await missing(p.page)).toEqual([]);
  for (const p of [...all, tv]) expect(p.errors).toEqual([]);
});
