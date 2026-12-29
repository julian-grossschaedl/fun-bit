// Makes sure that nothing on the page stays English: every text in the code needs a German one.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mediaProblem } from '@/core/media/limits';
import { boardsText, startProblem } from '@/core/room/room';
import type { Room } from '@/core/room/types';
import { GAMES } from '@/games/registry';
import { MAX_TOPICS, parseTopics } from '@/games/wavelength/topics';
import { parseQuestions } from '@/games/whos-cheating/questions/parse';
import { missing, t } from '@/core/i18n/lang';
import { WORDS } from './words';

const files = ['app', 'core', 'games'].flatMap((dir) => (readdirSync(dir, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !/\.test\.|[\\/]de\.ts$/.test(f)).map((f) => join(dir, f)));
const sources = files.filter((f) => !/lang\.ts$/.test(f)).map((f) => [f, readFileSync(f, 'utf8')] as const);

/** The arguments of a call, starting after its "(". */
function args(s: string, from: number): string[] {
  const out: string[] = [];
  let depth = 0, quote = '', at = from;
  for (let j = from; j < s.length; j++) {
    const c = s[j]!;
    if (quote) { if (c === '\\') j++; else if (c === quote) quote = ''; }
    else if ('\'"`'.includes(c)) quote = c;
    else if ('([{'.includes(c)) depth++;
    else if (c === ',' && !depth) { out.push(s.slice(at, j)); at = j + 1; }
    else if (')]}'.includes(c) && !depth--) return [...out, s.slice(at, j)];
  }
  return out;
}
const plain = (x: string) => x.replace(/\\n/g, '\n').replace(/\\(.)/g, '$1');

/** Every text that the code hands to `t`, `tn`, `rich` or RuleError. */
const used = new Map<string, string>();
for (const [file, s] of sources) {
  for (const m of s.matchAll(/(?<![\w.])(t|tr|tn|rich|RuleError)\(/g)) {
    const list = args(s, m.index + m[0].length);
    for (const a of m[1] === 'tn' ? list.slice(1, 3) : list.slice(0, 1)) {
      if (/'[^']*' \+ \w|\w\(?[^?]*\) \+ '/.test(a)) continue; // put together from parts: checked below
      for (const x of a.replace(/[!=]==? *'[^']*'/g, '').matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
        const text = plain(x[1] ?? x[2] ?? '');
        if (/\p{L}{2}|\{/u.test(text)) used.set(text, file);
      }
    }
  }
}

describe('German', () => {
  it('has every text of the code', () => {
    expect(used.size).toBeGreaterThan(450);
    expect([...used].filter(([k]) => !(k in WORDS))).toEqual([]);
  });
  it('has no text that is not used any more, or misspelled', () => {
    const all = sources.map(([, s]) => plain(s)).join('\n'), made = /^(Previous|Next|Fewer|More) (hat|body|columns|rows)$|^(Pink|Mint|Yellow|Sky|Orange|Violet)$|^1 |once$|This (kind|picture|sound|video)|Picture$|: |^(Final question|Category|A surprise)/;
    expect(Object.keys(WORDS).filter((k) => !/\{/.test(k) && !made.test(k) && !all.includes(k))).toEqual([]);
  });
  it('keeps all placeholders', () => {
    const names = (x: string) => [...new Set(x.match(/\{\w+\}/g) ?? [])].sort().join();
    expect(Object.entries(WORDS).filter(([en, de]) => names(en) !== names(de)).map(([en]) => en)).toEqual([]);
  });
});

/** True when the finished English sentence is translated. */
function german(text: string): string {
  missing.clear();
  const out = t(text);
  expect([...missing]).toEqual([]);
  return out;
}

describe('sentences that are already finished when they arrive', () => {
  // `t` answers in English until a page has chosen the language.
  it('are recognized', async () => {
    const store = new Map([['funbit-lang', 'de']]);
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) }, document: { documentElement: { dataset: {} } } });
    const { setLang } = await import('@/core/i18n/lang');
    setLang('de');

    for (const game of GAMES) {
      german(game.title); german(game.desc); game.teamNames.forEach(german);
      for (const s of game.settings) {
        german(s.label); if (s.help) german(s.help);
        Object.values(s.helps ?? {}).forEach(german);
        const values = s.type === 'choice' ? s.options.map(([k, label]) => { german(label); return k; }) : s.type === 'toggle' ? [true, false] : s.type === 'number' ? [s.min, s.max] : [];
        for (const v of values) if (s.say?.(v)) german(s.say(v));
      }
    }
    expect(german(boardsText([1, 2, 4]) + ' not eligible for solo.')).toBe('Boards 1, 2 und 4 gehen nicht im Solo-Spiel.');
    expect(german(boardsText([2]) + ' not eligible')).toBe('Board 2 geht nicht');
    const few = { players: [{ id: 'a' }, { id: 'b' }], settings: {}, teamOf: {} } as unknown as Room;
    expect(german(startProblem(few, GAMES[0], { id: '', name: '', boards: 1, questions: 5, teamBoards: [], hasFinal: false }))).toBe('Braucht 3 Spieler. Ihr seid 2.');
    for (const kind of ['pic', 'snd', 'vid'] as const) { german(mediaProblem(kind, 'x', 1)); german(mediaProblem(kind, { pic: 'image/png', snd: 'audio/mpeg', vid: 'video/mp4' }[kind], 99 * 1024 * 1024)); }
    const long = 'x'.repeat(200);
    [`${long}? | 1`, `a? | ${long}`, 'a?', 'a? | 1\na? | 1', '{', '{}', '[{"q":"a"}]', `[["${long}","1"]]`].flatMap((x) => parseQuestions(x).problems).forEach(german);
    [long, 'a\na', Array.from({ length: MAX_TOPICS + 1 }, (_, i) => 't' + i).join('\n')].flatMap((x) => parseTopics(x).problems).forEach(german);
    for (const x of ['1 first buzz', '3 first buzzes', '1 color win', 'stole 300', '2 right answers', 'Peeked once', 'Fooled the others 3 times', 'Guessed right 2 times']) german(x);
    expect(t('3 first buzzes')).toBe('3-mal zuerst gebuzzert');
    setLang('en');
    expect(t('Start game')).toBe('Start game');
  });
});
