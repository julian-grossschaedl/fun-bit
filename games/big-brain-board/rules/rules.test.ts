import { describe, expect, it } from 'vitest';
import type { Settings } from '@/core/game-contract';
import { applyRoom, join, newRoom } from '@/core/room/room';
import { COUNTDOWN_MS, RuleError, type Look, type Room } from '@/core/room/types';
import { roomContext } from '@/games/server';
import { bigBrainBoard as game } from '../info';
import { fit, infoOf, tileAt, type Quiz, type Tile, type Where } from '../quiz-file/quiz';
import type { PlayView } from '../view/view';
import { editQuestion, type GameAction } from './apply';
import { spinAt, spinMs, wordOf, type Play } from './play';

const look: Look = ['cat', 'mint', 'grin', 'none'];
const T0 = 1_000_000, START = T0 + COUNTDOWN_MS;
const tile = (p: number, t: Partial<Tile> = {}): Tile => ({ q: `QTEXT${p}?`, a: `SECRET${p}`, p, am: { k: 'pic', u: `/SECRETPIC${p}`, n: 'SECRETNAME' }, ...t });
/** One column per question type. */
const KIND = { buzz: 0, all: 1, mc: 2, color: 3, pair: 4, team: 5, match: 6 } as const;
const quiz: Quiz = {
  id: 'x', name: 'Test', last: { topic: 'Sharks', ...tile(0, { all: true, q: 'FINALTEXT?', a: 'FINALSECRET' }) },
  boards: [fit({ cols: 7, rows: 2, cats: [
    { name: 'Buzz', cells: [tile(100, { hints: ['HINTONE', 'HINTTWO'] }), tile(200, { first: true })], ex: tile(0, { q: 'EXTEXT?' }) },
    { name: 'All', cells: [tile(100, { all: true }), tile(200, { all: true })] },
    { name: 'Choice', cells: [tile(100, { mc: true, opts: ['No', 'Yes', 'Hm'], ok: 1 }), tile(200, { mc: true, opts: ['Yes', 'No'], ok: 0 })] },
    { name: 'Color', cells: [tile(100, { color: true, hex: '#FF0000' }), tile(200, { color: true, hex: '#00FF00' })] },
    { name: 'Clue', cells: [tile(100, { pair: true, w: 'TASKTEXT' }), tile(200, { pair: true, w: 'TASKTEXT' })] },
    { name: 'Team', cells: [tile(100, { team: true }), tile(200, { team: true })] },
    { name: 'Match', cells: [tile(100, { match: true }), tile(200, { match: true })] },
  ] }), fit({ cols: 1, rows: 1, cats: [{ name: 'Two', cells: [tile(500)] }] })],
};
const soloQuiz: Quiz = { ...quiz, boards: [{ ...quiz.boards[0]!, cols: 4 }, quiz.boards[1]!] };

/** A running game with H as game host. */
class Game {
  room: Room;
  now = START;
  away: string[] = [];
  constructor(names: string[], public quiz: Quiz, settings: Settings = {}, private rng: () => number = () => 0) {
    this.room = names.reduce((r, n) => join(r, { id: n, name: n, look }, T0), newRoom('ABCDE', { id: 'H', name: 'H', look }, game, infoOf(quiz), T0));
    this.room = { ...this.room, settings: { bonus: '0', ...settings } };
    if (settings.mode === 'teams') names.forEach((n, i) => { this.room.teamOf[n] = i % 2; });
    this.room = applyRoom(this.room, { type: 'start' }, 'H', T0, this.ctx)!;
  }
  get ctx() { return roomContext(this.rng, this.quiz, this.away); }
  get play() { return this.room.play as Play; }
  get n() { return this.play.q!.n; }
  get scores() { return Object.fromEntries(this.view('H').sides.map((s) => [s.id, s.score])); }
  view(id: string) { return this.ctx.rules('quiz')!.view(this.room, this.quiz, id === 'tv' ? 'tv' : { id }) as PlayView; }
  do(who: string, action: GameAction) { this.room = applyRoom(this.room, { type: 'game', action }, who, this.now, this.ctx)!; return this; }
  /** True when the action changed nothing at all. */
  ignored(who: string, action: GameAction) { const v = this.room.version; this.do(who, action); return this.room.version === v; }
  open(c: number, r = 0) { return this.do('H', { type: 'open', at: 'tile', c, r, n: this.play.n }); }
  show() { return this.do('H', { type: 'show', n: this.n }); }
  buzz(who: string) { return this.do(who, { type: 'buzz', n: this.n }); }
  answer(who: string, text: string) { return this.do(who, { type: 'answer', n: this.n, text }); }
  mark(key: string, k: 'r' | 'w' | null) { return this.do('H', { type: 'mark', n: this.n, key, k }); }
  reveal() { return this.do('H', { type: 'reveal', n: this.n, buzz: this.play.q!.buzz.length }); }
  close() { return this.do('H', { type: 'close', n: this.n }); }
  spin() { this.do('H', { type: 'spin', spins: this.play.spins }); this.now = this.play.spinUntil; return this; }
}
const solo = (s: Settings = {}) => new Game(['A', 'B', 'C'], soloQuiz, s);
const teams = (names = ['A', 'B', 'C', 'D']) => new Game(names, quiz, { mode: 'teams' });

describe('buzzer', () => {
  it('gives two buzzes at the same moment one winner, and the other may still try later', () => {
    const g = solo().open(KIND.buzz).show().buzz('B');
    expect(g.ignored('A', { type: 'buzz', n: g.n })).toBe(true);
    expect(g.play.q!.buzz.map((b) => b.id)).toEqual(['B']);
    g.mark('b0', 'w');
    expect(g.scores).toEqual({ A: 0, B: -50, C: 0 });
    expect(g.ignored('B', { type: 'buzz', n: g.n })).toBe(true);
    g.buzz('A').mark('b1', 'r');
    expect(g.play.q!.shown).toBe(true);
    expect(g.scores).toEqual({ A: 100, B: -50, C: 0 });
  });
  it('"Everyone types" in teams: every player answers, but the team is right or wrong once, whatever its size', () => {
    const g = teams(['A', 'B', 'C', 'D', 'E']).open(KIND.all).show().answer('A', 'one').answer('C', 'two').answer('B', 'three'); // A, C and E are team t0
    expect(() => g.answer('A', 'again')).toThrow('already in');
    expect(g.view('H').q!.answers).toEqual({ A: 'one', C: 'two', B: 'three' });
    expect(g.view('H').q!.worth).toEqual({ t0: [100, 50], t1: [100, 50] });
    expect(g.view('C').q!.answers).toEqual({ C: 'two' });
    expect(g.view('tv').q!.answers).toEqual({});
    g.mark('t0', 'r').mark('t1', 'w');
    expect(g.scores).toEqual({ t0: 100, t1: -50 });
    for (const key of ['A', 'C', 'D']) expect(g.ignored('H', { type: 'mark', n: g.n, key, k: 'r' })).toBe(true); // no marks for single players
    g.answer('E', 'late'); // the rest of the team may still answer, and the points stay the same
    expect(g.scores).toEqual({ t0: 100, t1: -50 });
    g.mark('t0', 'w');
    expect(g.scores).toEqual({ t0: -50, t1: -50 });
    g.reveal().close();
    expect(g.play.log['0-1-0']).toMatchObject({ t0: { d: -50, r: 0, w: 1 }, t1: { d: -50 } });
  });
  it('a team without any answer cannot be marked', () => {
    const g = teams().open(KIND.all).show().answer('A', 'one');
    expect(g.ignored('H', { type: 'mark', n: g.n, key: 't1', k: 'r' })).toBe(true);
  });
  it('marks a typed answer that is the same as the right one, and leaves the others to the host', () => {
    const g = teams().open(KIND.all).show().answer('A', 'secret100').answer('C', 'nope').answer('B', ' The SECRET100! ');
    expect(g.play.q!.marks).toEqual({}); // nobody hears about it before the answer is shown
    g.reveal();
    expect(Object.keys(g.play.q!.marks)).toEqual(['t1']); // t0 does not agree: the host decides
    expect(g.scores).toEqual({ t0: 0, t1: 100 });
    const h = teams().open(KIND.team).show().do('A', { type: 'lock', n: 1, text: 'Secret100' }).do('B', { type: 'lock', n: 1, text: 'no' }).reveal();
    expect(h.scores).toEqual({ t0: 100, t1: 0 });
  });
  it('the final in teams: "Everyone types" becomes one answer per team, because a team has one bet', () => {
    const g = teams();
    g.do('H', { type: 'fix', side: 't0', to: 300, id: '' }).do('H', { type: 'next', board: 0 }).do('H', { type: 'next', board: 1 });
    g.do('A', { type: 'bet', amount: 300 }).do('H', { type: 'bets' }).show().do('A', { type: 'share', n: 1, text: 'one' }).do('C', { type: 'lock', n: 1, text: 'one two' });
    expect(g.view('A').q!.kind).toBe('team');
    expect(() => g.answer('A', 'mine')).toThrow();
    g.reveal();
    expect(g.view('H').q!.answers).toEqual({ t0: 'one two' });
    expect(g.play.q!.marks.t0).toBeUndefined();
    expect(g.play.q!.marks.t1).toMatchObject({ k: 'w' }); // nobody answered
    g.mark('t0', 'r').close();
    expect(g.scores.t0).toBe(600);
  });
  it('is open before the question is shown', () => {
    const g = solo().open(KIND.buzz).buzz('A');
    expect(g.view('B').q!.text).toBeNull();
    expect(g.play.q!.buzz).toHaveLength(1);
  });
  it('pauses the clock while someone answers, and goes on after a wrong answer', () => {
    const g = solo().open(KIND.buzz).show();
    g.now += 10_000;
    g.buzz('A');
    expect(g.play.q).toMatchObject({ left: 20_000, until: null });
    g.now += 60_000;
    g.mark('b0', 'w');
    expect(g.play.q!.until).toBe(g.now + 20_000);
    g.now += 20_000;
    expect(() => g.buzz('B')).toThrow("Time's up!");
  });
  it('with "No limit" lets wrong guessers try again', () => {
    expect(solo({ spam: 'free' }).open(KIND.buzz).show().buzz('A').mark('b0', 'w').buzz('A').play.q!.buzz).toHaveLength(2);
  });
  it('always has to be buzzed, also by whoever picked the tile', () => {
    const g = solo({ answer: 'picker' }).spin().do('A', { type: 'pick', c: 0, r: 0, n: 0 }).open(0).show();
    expect(g.play.q!.buzz).toEqual([]);
    expect(g.view('B').q!.canBuzz).toEqual(['A', 'B', 'C']);
  });
  it('picker first: shown at once, and after a wrong answer everyone else may buzz with the full time', () => {
    const g = solo().spin().do('A', { type: 'pick', c: 0, r: 1, n: 0 }).open(0, 1);
    for (const id of ['A', 'B', 'tv']) expect(g.view(id).q).toMatchObject({ asked: true, text: 'QTEXT200?' });
    expect(g.play.q).toMatchObject({ until: g.now + 30_000, buzz: [{ id: 'A', auto: true }] });
    expect(g.ignored('B', { type: 'buzz', n: g.n })).toBe(true);
    g.now += 40_000;
    g.do('H', { type: 'time', n: g.n }).mark('b0', 'w');
    expect(g.play.q).toMatchObject({ over: false, until: g.now + 30_000 });
    expect(g.view('H').q!.canBuzz).toEqual(['B', 'C']);
    expect(g.ignored('A', { type: 'buzz', n: g.n })).toBe(true);
    g.buzz('B').mark('b1', 'r');
    expect(g.scores).toEqual({ A: -100, B: 200, C: 0 });
  });
  it('picker first: opening the buzzers without a mark costs nothing, and a right answer ends it', () => {
    const g = solo().spin().open(0, 1).do('H', { type: 'reopen', n: 1, buzz: 1 });
    expect(g.view('H').q!.canBuzz).toEqual(['A', 'B', 'C']);
    expect(solo().spin().open(0, 1).mark('b0', 'r').scores).toEqual({ A: 200, B: 0, C: 0 });
  });
  it('a double tap on "Reopen" removes only one buzz', () => {
    const g = solo().open(KIND.buzz).show().buzz('A').do('H', { type: 'reopen', n: 1, buzz: 1 });
    expect(g.ignored('H', { type: 'reopen', n: g.n, buzz: 1 })).toBe(true);
    expect(g.play.q!.buzz).toEqual([]);
  });
});

describe('double taps and late presses', () => {
  it('ignores everything that was meant for an earlier step', () => {
    const g = solo().open(KIND.buzz), first = g.n;
    expect(g.ignored('H', { type: 'open', at: 'tile', c: 1, r: 0, n: 0 })).toBe(true);
    g.show();
    expect(g.ignored('H', { type: 'show', n: first })).toBe(true);
    g.do('H', { type: 'hint', n: first, i: 0 });
    expect(g.ignored('H', { type: 'hint', n: first, i: 0 })).toBe(true);
    expect(g.play.q!.tips).toBe(1);
    g.buzz('A').mark('b0', 'r');
    expect(g.ignored('H', { type: 'mark', n: first, key: 'b0', k: 'r' })).toBe(true);
    g.close();
    expect(g.ignored('H', { type: 'close', n: first })).toBe(true);
    g.open(KIND.all);
    for (const type of ['show', 'put', 'close'] as const) expect(g.ignored('H', { type, n: first })).toBe(true);
    expect(g.ignored('B', { type: 'buzz', n: first })).toBe(true);
    expect(g.scores.A).toBe(100);
  });
  it('"Next board" pressed twice goes one board further', () => {
    const g = solo().do('H', { type: 'next', board: 0 });
    expect(g.ignored('H', { type: 'next', board: 0 })).toBe(true);
    expect(g.play.board).toBe(1);
  });
  it('does not show the answer when someone buzzed in the same moment', () => {
    const g = solo().open(KIND.buzz).show().buzz('A');
    expect(() => g.do('H', { type: 'reveal', n: g.n, buzz: 0 })).toThrow('Someone just buzzed!');
    expect(g.play.q!.shown).toBe(false);
  });
  it('"Start" twice starts one game', () => {
    const g = solo(), play = g.play;
    g.room = applyRoom(g.room, { type: 'start' }, 'H', g.now, g.ctx)!;
    expect(g.play).toBe(play);
  });
  it('only the first pick counts, and only from the side whose turn it is', () => {
    const g = solo().do('H', { type: 'spin', spins: 0 });
    expect(g.ignored('H', { type: 'spin', spins: 0 })).toBe(true);
    expect(g.ignored('A', { type: 'pick', c: 0, r: 0, n: 0 })).toBe(true); // still hopping
    g.now = g.play.spinUntil;
    expect(() => g.do('B', { type: 'pick', c: 0, r: 0, n: 0 })).toThrow('not your turn');
    g.do('A', { type: 'pick', c: 0, r: 1, n: 0 });
    expect(g.ignored('A', { type: 'pick', c: 1, r: 1, n: 0 })).toBe(true);
    expect(g.play.want).toEqual({ c: 0, r: 1 });
  });
  it('two quick taps on +50 count twice', () => {
    expect(solo().do('H', { type: 'fix', side: 'A', by: 50, id: '1' }).do('H', { type: 'fix', side: 'A', by: 50, id: '2' }).scores.A).toBe(100);
  });
});

it('the picture of the answer comes with the answer, and only the game host has it before', () => {
  const g = solo().open(KIND.buzz).show(), pic = { k: 'pic', u: '/SECRETPIC100', n: '' };
  expect(g.view('H').q!.answerMedia).toEqual(pic);
  for (const id of ['A', 'tv']) expect(g.view(id).q!.answerMedia).toBeNull();
  g.reveal();
  for (const id of ['A', 'tv']) expect(g.view(id).q!.answerMedia).toEqual(pic);
});

describe('questions for everyone', () => {
  it('everyone types: the first answer stays, the host marks', () => {
    const g = solo().open(KIND.all).show().answer('A', 'cube').answer('B', 'ball');
    expect(() => g.answer('A', 'other')).toThrow('already in');
    g.mark('A', 'r').mark('B', 'w');
    expect(g.scores).toEqual({ A: 100, B: -50, C: 0 });
    g.mark('B', 'r').mark('A', null);
    expect(g.scores).toEqual({ A: 0, B: 100, C: 0 });
    expect(g.ignored('H', { type: 'mark', n: g.n, key: 'C', k: 'r' })).toBe(true);
  });
  it('takes an answer that was on its way when the time ran out, but not later', () => {
    const g = solo().open(KIND.all).show();
    g.now += 30_000;
    g.do('H', { type: 'time', n: g.n });
    g.now += 1000;
    g.answer('A', 'quick');
    g.now += 1000;
    expect(() => g.answer('B', 'slow')).toThrow("Time's up!");
    g.do('H', { type: 'reopen', n: g.n, buzz: 0 }).answer('B', 'slow');
    expect(g.play.q!.until).toBe(g.now + 30_000);
  });
  it('nobody can end the time early', () => {
    const g = solo().open(KIND.all).show();
    expect(g.ignored('A', { type: 'time', n: g.n })).toBe(true);
  });
  it('multiple choice can be changed and is scored by itself', () => {
    const g = solo().open(KIND.mc).show().answer('A', 'A').answer('A', 'B').answer('B', 'C');
    expect(() => g.answer('C', 'F')).toThrow(RuleError);
    g.reveal();
    expect(g.scores).toEqual({ A: 100, B: -50, C: 0 });
    expect(() => g.answer('C', 'B')).toThrow('Too late');
  });
  it('color: the closest wins, ties all win, others lose nothing', () => {
    expect(solo().open(KIND.color).show().answer('A', '#F00000').answer('B', '#0000FF').answer('C', '#F00000').reveal().scores).toEqual({ A: 100, B: 0, C: 100 });
  });
});

describe('team questions', () => {
  it('team clue: writer, check by the host, then the teammates', () => {
    const g = teams().open(KIND.pair).show();
    expect(g.play.q!.writers).toEqual({ t0: 'A', t1: 'B' });
    expect(g.ignored('C', { type: 'clue', n: g.n, text: 'x' })).toBe(true);
    g.do('A', { type: 'clue', n: g.n, text: 'CLUETEXT' });
    expect(g.view('C').q!.clues).toEqual({});
    expect(g.ignored('C', { type: 'answer', n: g.n, text: 'early' })).toBe(true);
    g.do('H', { type: 'give', n: g.n, side: 't0' });
    expect(g.view('C').q!.clues).toEqual({ t0: 'CLUETEXT' });
    expect(g.view('B').q!.clues).toEqual({});
    expect(() => g.answer('A', 'me')).toThrow('No helping');
    g.answer('C', 'pineapple').mark('t0', 'r');
    expect(g.scores).toEqual({ t0: 100, t1: 0 });
  });
  it('every team types: one lock wins, and the text at the end counts', () => {
    const g = teams().open(KIND.team).show();
    g.do('A', { type: 'share', n: g.n, text: 'coc' }).do('C', { type: 'lock', n: g.n, text: 'cocoa' });
    expect(g.ignored('A', { type: 'lock', n: g.n, text: 'coc' })).toBe(true);
    expect(g.view('B').q!.shared).toBeNull();
    expect(g.view('B').q!.answers).toEqual({});
    g.do('A', { type: 'redo', n: g.n }).do('B', { type: 'share', n: g.n, text: 'milk ' });
    expect(g.view('H').q!.answers).toEqual({});
    g.now += 30_000;
    g.do('D', { type: 'time', n: g.n });
    expect(g.play.q!.answers).toEqual({ t0: 'cocoa', t1: 'milk' });
    expect(() => g.do('A', { type: 'redo', n: g.n })).toThrow("Time's up!");
  });
  it('word match: the same word wins, a team of one sits out', () => {
    const g = teams(['A', 'B', 'C']).open(KIND.match).show();
    expect(g.play.q!.duo.t1).toEqual([]);
    g.do('A', { type: 'word', n: g.n, text: 'The Café!' }).do('C', { type: 'word', n: g.n, text: 'cafe' });
    expect(g.view('C').q!.answers).toEqual({});
    g.reveal();
    expect(g.scores).toEqual({ t0: 100, t1: 0 });
    g.mark('t0', 'w');
    expect(g.scores.t0).toBe(-50);
  });
  it('compares words without case, accents and articles', () => {
    for (const w of ['pizza', ' The Pizza! ', 'PIZZA', 'a pizza', 'Die Pizza', 'eine Pizza']) expect(wordOf(w)).toBe('pizza');
    expect(wordOf('Straße')).toBe('strasse');
  });
  it('moving players keeps the points with the team, and never empties a team', () => {
    const g = teams(['A', 'B', 'C']).do('H', { type: 'fix', side: 't0', to: 300, id: '' }).do('H', { type: 'move', player: 'A', team: 1 });
    expect(g.view('H').sides.map((s) => [s.members, s.score])).toEqual([[['C'], 300], [['A', 'B'], 0]]);
    expect(() => g.do('H', { type: 'move', player: 'C', team: 1 })).toThrow('has to stay');
  });
});

describe('points', () => {
  it('"Scores below 0" off stops at 0, and undoing gives back only what was taken', () => {
    const g = solo({ below: false, minus: 'full' }).do('H', { type: 'fix', side: 'A', to: 30, id: '' }).open(KIND.buzz).show().buzz('A').mark('b0', 'w');
    expect(g.scores.A).toBe(0);
    g.do('H', { type: 'put', n: g.n });
    expect(g.scores.A).toBe(30);
    expect(g.play).toMatchObject({ q: null, want: null });
  });
  it('bonus tiles: at most half of a board', () => {
    const g = solo({ bonus: '6' }), on = (b: number) => Object.keys(g.play.bonus).filter((k) => k.startsWith(b + '-'));
    expect(on(0)).toHaveLength(4);
    expect(on(1)).toHaveLength(0);
  });
  it('double points and steal', () => {
    const g = solo();
    g.play.bonus['0-0-0'] = 'x2';
    g.play.bonus['0-0-1'] = 'steal';
    g.open(0, 0).show().buzz('A').mark('b0', 'w').buzz('B').mark('b1', 'r');
    expect(g.scores).toEqual({ A: -100, B: 200, C: 0 });
    g.close().open(0, 1).show().buzz('A').mark('b0', 'r');
    expect(() => g.do('C', { type: 'steal', n: g.n, from: 'B' })).toThrow('Only the winner');
    g.do('A', { type: 'steal', n: g.n, from: 'B' });
    expect(g.ignored('H', { type: 'steal', n: g.n, from: 'C' })).toBe(true);
    expect(g.scores).toEqual({ A: 300, B: 0, C: 0 });
    g.mark('b0', null);
    expect(g.scores).toEqual({ A: -100, B: 200, C: 0 });
  });
  it('a free guess costs nothing', () => {
    const g = solo();
    g.play.bonus['0-0-0'] = 'safe';
    expect(g.open(0).show().buzz('A').mark('b0', 'w').scores.A).toBe(0);
  });
  it('brings a question back and undoes its points once', () => {
    const g = solo().open(0).show().buzz('A').mark('b0', 'r').close().do('H', { type: 'back', key: '0-0-0', undo: true });
    expect(g.ignored('H', { type: 'back', key: '0-0-0', undo: true })).toBe(true);
    expect(g.scores.A).toBe(0);
    expect(g.view('A').cols[0]!.tiles[0]!.state).toBe('open');
  });
  it('the turn goes to the next side in the score bar, not to the winner', () => {
    expect(solo().spin().open(0).show().buzz('C').mark('b0', 'r').close().play.turn).toBe('B');
  });
  it('an example changes nothing', () => {
    const g = solo().do('H', { type: 'open', at: 'ex', c: 0, r: 0, n: 0 }).show().buzz('A').mark('b0', 'r').close();
    expect(g.scores.A).toBe(0);
    expect(g.view('H').cols[0]).toMatchObject({ ex: 'seen', tiles: [{ state: 'open' }, { state: 'open' }] });
    expect(g.view('A').cols[0]!.ex).toBe('');
  });
});

describe('changing questions during the game', () => {
  const edit = (g: Game, w: Partial<Where>, change: Partial<Tile>, who = 'H') => {
    const where: Where = { at: 'tile', board: 0, c: 0, r: 0, ...w };
    const res = editQuestion(g.room, g.quiz, where, { ...tileAt(g.quiz, where), ...change }, who, g.now, () => false);
    g.quiz = res.quiz;
    g.room = { ...g.room, version: g.room.version + 1, play: res.play };
    return g;
  };
  it('changes a question before, during and after it is played', () => {
    const g = edit(solo(), {}, { q: 'NEW?', a: 'NEWANSWER' }).open(0).show();
    expect(g.view('A').q).toMatchObject({ text: 'NEW?', answer: null });
    edit(g, {}, { q: 'NEWER?' });
    expect(g.view('A').q!.text).toBe('NEWER?');
    expect(g.view('H').q!.answerMedia).not.toBeNull(); // the old picture stays
    expect(quiz.boards[0]!.cats[0]!.cells[0]!.q).toBe('QTEXT100?');
  });
  it('only the game host can do it, and only the game host gets the questions', () => {
    const g = solo();
    expect(() => edit(g, {}, { q: 'X' }, 'A')).toThrow('Only the game host');
    expect(g.view('H').edit!.cols[0]!.tiles[0]!.a).toBe('SECRET100');
    for (const id of ['A', 'tv']) expect(g.view(id).edit).toBeNull();
  });
  it('says no to an empty question, another type while open, team types in solo and other boards', () => {
    const g = solo().open(0);
    expect(() => edit(g, {}, { q: ' ' })).toThrow('Write a question');
    expect(() => edit(g, {}, { all: true })).toThrow('type cannot change');
    expect(() => edit(g, { c: 1 }, { all: false, team: true })).toThrow('only works in teams');
    expect(() => edit(g, { board: 1 }, { q: 'X' })).toThrow('not on the board');
    edit(g, { c: 1 }, { all: false, mc: true, opts: ['a', 'b'], ok: 0 });
    expect(g.play.q!.n).toBe(1);
  });
  it('corrects points that were already given', () => {
    const g = solo().open(KIND.mc).show().answer('A', 'A').answer('B', 'B').reveal();
    expect(g.scores).toEqual({ A: -50, B: 100, C: 0 });
    edit(g, { c: 2 }, { ok: 0 });
    expect(g.scores).toEqual({ A: 100, B: -50, C: 0 });
    edit(g, { c: 2 }, { p: 300 });
    expect(g.scores).toEqual({ A: 300, B: -150, C: 0 });
  });
  it('asks again when the choices moved, and starts the clock again for a new time limit', () => {
    const g = solo().open(KIND.mc).show().answer('A', 'B');
    g.now += 10_000;
    edit(g, { c: 2 }, { opts: ['Yes', 'Hm'], ok: 0, time: 60 });
    expect(g.play.q).toMatchObject({ answers: {}, until: g.now + 60_000 });
  });
  it('never shows a hint that was still hidden', () => {
    const g = solo().open(0).show().do('H', { type: 'hint', n: 1, i: 0 });
    edit(g, {}, { hints: ['HINTTWO'] });
    expect(g.view('A').q!.hints).toEqual([]);
  });
});

describe('final question', () => {
  const final = (s: Settings = {}) => solo(s).do('H', { type: 'fix', side: 'A', to: 800, id: '' }).do('H', { type: 'next', board: 0 }).do('H', { type: 'next', board: 1 });
  it('bets are limited, secret, and always lost when wrong', () => {
    const g = final({ minus: 'none' }).do('A', { type: 'bet', amount: 9999 }).do('B', { type: 'bet', amount: 700 });
    expect(g.play.bets).toEqual({ A: 800, B: 500 });
    expect(JSON.stringify([g.view('H'), g.view('C'), g.view('tv')])).not.toMatch(/"mine":[0-9]/);
    g.do('H', { type: 'bets' });
    expect(() => g.do('C', { type: 'bet', amount: 10 })).toThrow('locked');
    g.show().answer('A', 'zero').answer('B', 'one').mark('A', 'w');
    expect(g.view('H').q!.worth.A).toEqual([800, 800]);
    expect(g.view('B').sides[0]!.score).toBe(800); // the lost bet stays secret
    expect(g.view('B').q!.marks).toEqual({});
    g.reveal();
    expect(() => g.close()).toThrow('Mark every answer first.');
    g.mark('B', 'r').close();
    expect(g.scores).toEqual({ A: 0, B: 500, C: 0 });
    expect(g.play.phase).toBe('done');
    expect(g.view('C').awards.map((a) => a.title)).toContain('Big brain');
  });
  it('can be skipped, and "Play again" twice starts one new game', () => {
    const g = final().do('H', { type: 'skip' }).do('H', { type: 'again' });
    expect(g.play).toMatchObject({ phase: 'board', board: 0, scores: {} });
    expect(g.ignored('H', { type: 'again' })).toBe(true);
  });
  it('is left out when it is off', () => expect(final({ final: false }).play.phase).toBe('done'));
});

describe('people come and go', () => {
  const leave = (g: Game, id: string) => { g.room = applyRoom(g.room, { type: 'leave' }, id, g.now, g.ctx)!; };
  it('a leaving player frees the buzzer and passes on the turn', () => {
    const g = solo().spin().open(0).show().buzz('A');
    leave(g, 'A');
    expect(g.play).toMatchObject({ turn: 'B', q: { buzz: [] } });
    expect(g.play.q!.until).not.toBeNull();
    expect(g.buzz('B').mark('b0', 'r').close().scores).toEqual({ B: 100, C: 0 });
  });
  it('another writer steps in, and a word pair without a partner sits out', () => {
    const g = teams(['A', 'B', 'C', 'D', 'E', 'F']).open(KIND.pair).show();
    leave(g, 'A');
    expect(g.play.q!.writers.t0).toBe('C');
    g.do('H', { type: 'put', n: g.n }).open(KIND.match).show();
    leave(g, 'C');
    expect(g.play.q!.duo.t0).toEqual([]);
  });
  it('someone new gets a team', () => {
    const g = teams();
    g.room = join(g.room, { id: 'N', name: 'N', look }, g.now, g.ctx);
    expect(g.view('N').my).toMatch(/^t[01]$/);
  });
  it('when the game host leaves, the next lobby host runs the game', () => {
    const g = solo();
    leave(g, 'H');
    expect(g.view('A').isGameHost).toBe(true);
    expect(g.view('B').sides.map((s) => s.id)).toEqual(['B', 'C']);
  });
  it('taking over works only while the host is really gone, and only once', () => {
    const g = solo(), claim = (id: string) => { g.room = applyRoom(g.room, { type: 'claim' }, id, g.now, g.ctx)!; };
    expect(() => claim('A')).toThrow('back already');
    g.away = ['H'];
    claim('B');
    expect(g.view('B').isGameHost).toBe(true);
    expect(() => claim('C')).toThrow('back already');
    expect(g.view('H').my).toBe('H');
  });
  it('ends when nobody is left to play', () => {
    const g = solo();
    ['A', 'B', 'C'].forEach((id) => leave(g, id));
    expect(g.room).toMatchObject({ play: null, startAt: null });
  });
});

it('the hopping highlight ends on the winner', () => {
  for (const sides of [['a', 'b'], ['a', 'b', 'c', 'd', 'e']]) for (const w of sides) expect(spinAt(sides, w, spinMs(sides.length))).toBe(w);
});

/** Plays thousands of random actions and reads everything every person receives. */
it('secrets never leak, and random actions never break the game', () => {
  let seed = 7;
  const rng = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), pick = <T,>(l: T[]) => l[Math.floor(rng() * l.length)]!;
  const opened = new Set<string>();
  for (const mode of ['solo', 'teams']) for (let round = 0; round < 25; round++) {
    const ids = ['A', 'B', 'C', 'D', 'E'], g = new Game(ids, mode === 'solo' ? soloQuiz : quiz, { mode, bonus: '4', below: rng() < 0.5 }, rng);
    for (let i = 0; i < 250; i++) {
      const p = g.play, q = p.q, n = rng() < 0.9 ? (q?.n ?? p.n) : p.n - 1, side = pick(g.view('H').sides).id, buzz = q?.buzz.length ?? 0, text = `ANS${i}X`;
      const c = pick([0, 1, 2, 3, 4, 5, 6]), r = pick([0, 1]), open: GameAction = { type: 'open', at: pick(['tile', 'tile', 'ex']), c, r, n };
      const a = pick<GameAction>(q ? [
        { type: 'show', n }, { type: 'show', n }, { type: 'show', n }, { type: 'hint', n, i: q.tips }, { type: 'reveal', n, buzz }, { type: 'reopen', n, buzz }, { type: 'mark', n, key: pick([side, pick(ids), 'b0', 'b1']), k: pick(['r', 'w', null]) },
        { type: 'give', n, side }, { type: 'put', n }, { type: 'close', n }, { type: 'close', n }, { type: 'buzz', n }, { type: 'answer', n, text: pick([text, 'A', 'B', '#12AB34']) }, { type: 'answer', n, text }, { type: 'clue', n, text }, { type: 'clue', n, text },
        { type: 'share', n, text }, { type: 'lock', n, text }, { type: 'redo', n }, { type: 'word', n, text: pick([text, 'same']) }, { type: 'word', n, text }, { type: 'steal', n, from: side }, { type: 'time', n }, { type: 'notime', n },
      ] : [
        { type: 'spin', spins: p.spins }, { type: 'pick', c, r, n }, open, open, open, open, { type: 'bet', amount: 137 }, { type: 'bets' }, { type: 'back', key: `0-${c}-0`, undo: true }, { type: 'fix', side, by: 50, id: '' },
        ...(rng() < 0.2 ? [{ type: 'next', board: p.board } as const] : []),
      ]);
      const byHost = ['show', 'hint', 'reveal', 'reopen', 'mark', 'give', 'put', 'close', 'notime', 'spin', 'open', 'next', 'bets', 'back', 'fix'].includes(a.type);
      const before = g.room.version;
      try { g.do(byHost && rng() < 0.95 ? 'H' : pick(ids), a); } catch (e) { if (!(e instanceof RuleError)) throw e; expect(g.room.version).toBe(before); }
      g.now += Math.floor(rng() * 3000);

      const x = g.play.q;
      if (x) opened.add(x.at + (x.at === 'tile' ? x.c : ''));
      for (const v of Object.values(g.play.scores)) expect(Number.isInteger(v)).toBe(true);
      for (const id of [...ids, 'tv']) {
        const view = g.view(id), data = JSON.stringify(view), v = view.q;
        if (!x) expect(data).not.toMatch(/SECRET|TEXT|HINT|ANS\d/);
        if (!x || !v || x.shown) continue;
        expect(data).not.toMatch(/SECRET/);
        expect([v.right, v.hex, v.answer, v.answerMedia]).toEqual([null, null, null, null]);
        if (!x.asked) expect(data).not.toMatch(/TEXT/);
        if (x.tips < 1) expect(data).not.toMatch(/HINTONE/);
        if (x.tips < 2) expect(data).not.toMatch(/HINTTWO/);
        if (x.writers[view.my] !== id) expect(data).not.toMatch(/TASKTEXT/);
        for (const [s, t] of Object.entries(x.answers)) if (s !== view.my && s !== id && t.startsWith('ANS')) expect(data).not.toContain(`"${t}"`);
        for (const s of Object.keys(x.clues)) if (s !== view.my || (x.writers[s] !== id && !x.given[s])) expect(v.clues[s]).toBeUndefined();
        for (const [s, t] of Object.entries(x.shared)) if (s !== view.my) expect(data).not.toContain(`"${t}"`);
        for (const [w, t] of Object.entries(x.words)) if (w !== id && t.startsWith('ANS')) expect(data).not.toContain(t);
      }
    }
  }
  // The random games really reached every kind of question.
  expect([...opened].sort()).toEqual(['ex', 'fin', 'tile0', 'tile1', 'tile2', 'tile3', 'tile4', 'tile5', 'tile6']);
}, 30_000);
