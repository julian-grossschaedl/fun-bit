import { describe, expect, it } from 'vitest';
import { mediaProblem } from '@/core/media/limits';
import { hexOf, hslOf } from './color';
import { cleanQuiz, fit, fromFile, infoOf, isEmbedded, isExampleArt, kindOf, mapTiles, newQuiz, problemOf, swapTiles, toFile, type Quiz } from './quiz';
import samples from './samples.json';

const PNG = 'data:image/png;base64,AAAA';
const clean = (x: unknown) => cleanQuiz(x, isEmbedded);
const withTile = (t: object) => clean({ name: 'X', boards: [{ cols: 1, rows: 1, cats: [{ name: 'C', cells: [t] }] }] })!.boards[0]!.cats[0]!.cells[0]!;

describe('quiz files', () => {
  it('writes and reads the examples without losing anything', () => {
    const quizzes = samples.map((q) => clean(q)!);
    const back = fromFile(toFile(quizzes, { time: '60', mode: 'nonsense' }))!;
    expect(back.quizzes.map((q) => ({ ...q, id: '' }))).toEqual(quizzes.map((q) => ({ ...q, id: '' })));
    expect(back.settings).toEqual({ time: '60' });
    expect(new Set(back.quizzes.map((q) => q.id)).size).toBe(3);
  });
  it('says no to files that are not quizzes', () => {
    for (const text of ['', 'hello', '[]', '{}', 'null', '{"quizzes":[]}', '{"quizzes":[{"boards":[]}]}', '{"quizzes":[null,5]}']) expect(fromFile(text)).toBeNull();
  });
  it('survives strange content', () => {
    const q = clean({ name: 5, boards: [null, { cols: 99, rows: -3, cats: [null, { name: {}, cells: [7, { q: [], p: 'x', hints: 'no' }] }] }], last: { pair: true, q: 'Q' } })!;
    expect(q.name).toBe('');
    expect([q.boards[1]!.cols, q.boards[1]!.rows]).toEqual([8, 1]);
    expect(kindOf(q.last!)).toBe('all');
  });
  it('cuts long texts and drops unknown fields', () => {
    const t = withTile({ q: 'x'.repeat(999), a: 'y'.repeat(999), p: 1e9, evil: 1 });
    expect(t).toEqual({ q: 'x'.repeat(160), a: 'y'.repeat(60), p: 5000 });
  });
  it('keeps exactly one question type', () => {
    expect(withTile({ q: 'Q', mc: true, all: true, opts: ['a'], ok: 9 })).toMatchObject({ mc: true, opts: ['a', ''], ok: 1 });
    expect(kindOf(withTile({ color: true, hex: 'red' }))).toBe('buzz');
  });
  it('only takes media it can show safely', () => {
    expect(withTile({ m: { k: 'pic', u: PNG, n: 'a.png' } }).m).toEqual({ k: 'pic', u: PNG, n: 'a.png' });
    for (const u of ['https://example.com/a.png', 'javascript:alert(1)', 'data:image/svg+xml;base64,AA', 'data:text/html;base64,AA', '/art/../secret.png']) expect(withTile({ m: { k: 'pic', u, n: '' } }).m).toBeUndefined();
    expect(withTile({ am: { k: 'pic', u: PNG, n: 'a.png' } }).am).toEqual({ k: 'pic', u: PNG, n: 'a.png' });
    expect(withTile({ am: { k: 'pic', u: 'https://example.com/a.png' } }).am).toBeUndefined();
    expect(withTile({ m: { k: 'snd', u: PNG, n: '' } }).m).toBeUndefined();
    expect(cleanQuiz({ boards: [{ cats: [{ cells: [{ m: { k: 'pic', u: PNG } }] }] }] }, (_, u) => isExampleArt(u))!.boards[0]!.cats[0]!.cells[0]!.m).toBeUndefined();
  });
});

it('says what is missing in a question', () => {
  const t = { q: 'Q?', a: '', p: 100 };
  expect(problemOf({ ...t, q: '' })).toBe('');
  expect(problemOf(t)).toContain('no answer');
  expect(problemOf({ ...t, am: { k: 'pic', u: PNG, n: '' } })).toBe('');
  expect(problemOf({ ...t, mc: true, opts: ['A', ''], ok: 0 })).toContain('two choices');
  expect(problemOf({ ...t, mc: true, opts: ['A', 'B', ''], ok: 2 })).toContain('right choice');
  expect(problemOf({ ...t, pair: true, a: 'x' })).toContain('no task');
  expect(problemOf({ ...t, match: true })).toBe('');
  for (const q of samples) mapTiles(cleanQuiz(q, isEmbedded)!, (x) => { expect(problemOf(x)).toBe(''); return x; });
});

describe('boards', () => {
  it('brings hidden rows and columns back', () => {
    const q = newQuiz(), b = q.boards[0]!;
    b.cats[4]!.cells[4]!.q = 'Still here?';
    const small = fit({ ...b, cols: 2, rows: 2 });
    expect(infoOf({ ...q, boards: [small] }).questions).toBe(0);
    expect(infoOf({ ...q, boards: [fit({ ...small, cols: 5, rows: 5 })] }).questions).toBe(1);
  });
  it('tells the lobby only counts', () => {
    const q: Quiz = { ...newQuiz(), last: { topic: 'T', q: 'Q?', a: 'A', p: 0, all: true } };
    Object.assign(q.boards[0]!.cats[0]!.cells[0]!, { q: 'Q', team: true });
    expect(infoOf(q)).toEqual({ id: q.id, name: 'Untitled quiz', boards: 1, questions: 2, teamBoards: [1], hasFinal: true });
  });
});

it('converts colors both ways', () => {
  for (const hex of ['#FF0000', '#00FF00', '#0000FF', '#FFFFFF', '#000000', '#808080']) expect(hexOf(hslOf(hex))).toBe(hex);
});

it('explains why a file does not work', () => {
  expect(mediaProblem('pic', 'image/png', 1000)).toBe('');
  expect(mediaProblem('pic', 'image/svg+xml', 1000)).toContain('does not work');
  expect(mediaProblem('snd', 'audio/mpeg', 11 * 1024 * 1024)).toContain('The limit is 10 MB');
});

it('swaps two questions of a column, and the points stay', () => {
  const b = fit({ cols: 2, rows: 3, cats: [{ name: 'A', cells: [{ q: 'one', a: '1', p: 100, hints: ['h'] }, { q: 'two', a: '2', p: 250 }] }, { name: 'B', cells: [{ q: 'other', a: '', p: 100 }] }] });
  const s = swapTiles(b, 0, 0, 1);
  expect(s.cats[0]!.cells.slice(0, 2)).toEqual([{ q: 'two', a: '2', p: 100 }, { q: 'one', a: '1', p: 250, hints: ['h'] }]);
  expect([s.cats[0]!.cells[2], s.cats[1]]).toEqual([b.cats[0]!.cells[2], b.cats[1]]);
  expect(swapTiles(s, 0, 1, 0)).toEqual(b);
  expect(swapTiles(b, 0, 0, 99)).toEqual(b);
});
