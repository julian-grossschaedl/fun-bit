import { describe, expect, it } from 'vitest';
import type { Settings } from '@/core/game-contract';
import { applyRoom, join, newRoom, startProblem } from '@/core/room/room';
import { COUNTDOWN_MS, RuleError, type Look, type Room } from '@/core/room/types';
import { roomContext, stockOf } from '@/games/server';
import { wavelength as game } from '../info';
import { TOPICS } from '../topics';
import type { WaveView } from '../view/view';
import { clueProblem, pointsFor, type WavePlay } from './play';
import type { WaveAction } from './apply';

const look: Look = ['cat', 'mint', 'grin', 'none'], T0 = 1_000_000;
class Game {
  room: Room;
  now = T0 + COUNTDOWN_MS;
  constructor(names = ['B', 'C', 'D'], settings: Settings = {}, private rng: () => number = Math.random) {
    this.room = names.reduce((r, n) => join(r, { id: n, name: n, look }, T0), newRoom('ABCDE', { id: 'A', name: 'A', look }, game, stockOf('wave').info, T0));
    this.room = { ...this.room, settings, teamOf: Object.fromEntries(['A', ...names].map((n, i) => [n, i % 2])) }; // A, C, E... against B, D, F...
    this.room = applyRoom(this.room, { type: 'start' }, 'A', T0, this.ctx)!;
  }
  get ctx() { return roomContext(this.rng, null); }
  get play() { return this.room.play as WavePlay; }
  get turn() { return this.play.turn!; }
  get giver() { return this.turn.giver; }
  get mates() { return this.view(this.giver).teams.find((x) => x.team === this.turn.team)!.members.filter((id) => id !== this.giver); }
  view(id: string) { return this.ctx.rules('wave')!.view(this.room, null, id === 'tv' ? 'tv' : { id }) as WaveView; }
  do(who: string, action: WaveAction) { this.room = applyRoom(this.room, { type: 'game', action }, who, this.now, this.ctx)!; return this; }
  ignored(who: string, action: WaveAction) { const v = this.room.version; this.do(who, action); return this.room.version === v; }
  clue(text = 'word') { return this.do(this.giver, { type: 'clue', n: this.play.n, text }); }
  guess(pick: number) { const [m] = this.mates, n = this.play.n; return this.do(m!, { type: 'pick', n, pick }).do(m!, { type: 'lock', n, pick }); }
  next() { return this.do('A', { type: 'next', n: this.play.n }); }
}

it('3 points for the exact number, 1 for one next to it, otherwise 0', () => {
  expect([0, 4, 5, 6, 7, 10, null].map((x) => pointsFor(5, x))).toEqual([0, 1, 3, 1, 0, 0, 0]);
  expect([pointsFor(0, 0), pointsFor(0, 1), pointsFor(10, 9), pointsFor(0, 10)]).toEqual([3, 1, 1, 0]);
});
it('a clue is one word without numbers', () => {
  for (const x of ['Real', 'FC-Bayern', 'Müll', ' word ', 'Einhorn']) expect(clueProblem(x)).toBe('');
  expect(clueProblem('Real Madrid')).toBe('Only one word!');
  for (const x of ['7', 'x7', 'seven', 'Sieben', '½']) expect(clueProblem(x)).toBe('No numbers in the clue!');
});
it('numbers go from 0 to 10, and all of them come up', () => {
  const seen = new Set<number>();
  for (let i = 0; i < 300; i++) seen.add(new Game().turn.target);
  expect([...seen].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});
it('every topic has both languages, and none is there twice', () => {
  for (const l of ['en', 'de'] as const) expect(new Set(TOPICS.map((x) => x[l].trim()).filter(Boolean)).size).toBe(TOPICS.length);
});

describe('a turn', () => {
  it('only the clue giver knows the number until the team has guessed', () => {
    const g = new Game(), target = g.turn.target, others = ['A', 'B', 'C', 'D', 'tv'].filter((x) => x !== g.giver), hidden = () => others.map((x) => g.view(x).turn!.target);
    expect(g.view(g.giver).turn!.target).toBe(target);
    expect(hidden()).toEqual([null, null, null, null]);
    g.clue();
    expect(hidden()).toEqual([null, null, null, null]);
    g.guess(target);
    expect(hidden()).toEqual([target, target, target, target]);
    expect(g.view('tv').teams[0]).toMatchObject({ score: 3, hits: 1 });
  });
  it('only the right people may do things', () => {
    const g = new Game(), n = g.play.n, [mate] = g.mates, [other] = g.view('A').teams.find((x) => x.team !== g.turn.team)!.members;
    expect(() => g.do(mate!, { type: 'clue', n, text: 'x' })).toThrow('not your turn');
    expect(() => g.clue('two words')).toThrow('Only one word!');
    expect(g.ignored(mate!, { type: 'pick', n, pick: 3 })).toBe(true); // no clue yet
    g.clue();
    expect(() => g.do(g.giver, { type: 'pick', n, pick: 3 })).toThrow('No helping');
    expect(() => g.do(other!, { type: 'pick', n, pick: 3 })).toThrow('not your turn');
    for (const pick of [-1, 11, 1.5]) expect(() => g.do(mate!, { type: 'pick', n, pick })).toThrow(RuleError);
    expect(() => g.do(g.mates[0] === 'A' ? 'B' : g.mates[0]!, { type: 'skip', n })).toThrow('Only the game host');
  });
  it('a lock only counts for the number that is chosen right now, and only once', () => {
    const g = new Game(['B', 'C', 'D', 'E', 'F']).clue(), n = g.play.n, [x, y] = g.mates;
    g.do(x!, { type: 'pick', n, pick: 4 }).do(y!, { type: 'pick', n, pick: 6 });
    expect(g.ignored(x!, { type: 'lock', n, pick: 4 })).toBe(true);
    g.do(x!, { type: 'lock', n, pick: 6 });
    expect(g.play.phase).toBe('result');
    expect(g.ignored(y!, { type: 'lock', n, pick: 6 })).toBe(true);
    g.next();
    expect(g.ignored('A', { type: 'next', n })).toBe(true); // a double tap
  });
  it('another topic, but only once and with the same number', () => {
    const g = new Game(), { topic, target } = g.turn, n = g.play.n;
    g.do(g.giver, { type: 'swap', n });
    expect(g.turn.topic).not.toBe(topic);
    expect(g.turn.target).toBe(target);
    expect(g.view(g.giver).turn!.canSwap).toBe(false);
    expect(g.ignored(g.giver, { type: 'swap', n })).toBe(true);
  });
  it('when the time is over, the number the team points at counts', () => {
    const g = new Game().clue(), n = g.play.n, target = g.turn.target;
    g.do(g.mates[0]!, { type: 'pick', n, pick: target });
    expect(g.ignored('A', { type: 'time', n })).toBe(true);
    g.now += 61_600;
    g.do('A', { type: 'time', n });
    expect(g.play).toMatchObject({ phase: 'result', turn: { points: 3 } });
    const h = new Game();
    h.now += 61_600;
    expect(h.do('B', { type: 'time', n: 1 }).play).toMatchObject({ phase: 'result', turn: { points: 0, clue: '' } });
  });
});

it('teams take turns, everyone gives a clue equally often, and topics do not repeat', () => {
  const g = new Game(['B', 'C', 'D', 'E', 'F'], { rounds: '6' }), givers: string[] = [], teams: number[] = [], topics = new Set<number>();
  while (g.play.phase !== 'done') { givers.push(g.giver); teams.push(g.turn.team); topics.add(g.turn.topic); g.clue().guess(0).next(); }
  expect(teams).toEqual([0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]);
  for (const id of ['A', 'B', 'C', 'D', 'E', 'F']) expect(givers.filter((x) => x === id)).toHaveLength(2);
  expect(topics.size).toBe(12);
  expect(g.do('A', { type: 'again', n: g.play.n }).play).toMatchObject({ phase: 'clue', scores: {} });
});

describe('people', () => {
  const leave = (g: Game, id: string) => { g.room = applyRoom(g.room, { type: 'leave' }, id, g.now, g.ctx)!; return g; };
  it('the host plays too, and every team needs two', () => {
    const room = (teamOf: Record<string, number>, n = 4) => ({ ...new Game(['B', 'C', 'D', 'E', 'F'].slice(0, n - 1)).room, teamOf });
    const problem = (r: Room, s: Settings = {}) => startProblem({ ...r, settings: s }, game, r.content);
    expect(problem(room({ A: 0, B: 1 }))).toBe('');
    expect(problem(room({ A: 0, B: 1, C: 1, D: 1 }))).toContain('at least 2 players');
    expect(problem(room({}), { teams: 3 })).toContain('at least 2 players');
    expect(problem(room({}, 6), { teams: 3 })).toBe('');
    expect(problem(room({ A: 0, B: 0, C: 0, D: 0 }))).toContain('at least 2 teams');
  });
  it('the clue giver leaves: a teammate gets a new number, or the next team goes on', () => {
    const g = new Game(['B', 'C', 'D', 'E', 'F']), team = g.turn.team, gone = g.giver;
    leave(g, gone);
    expect(g.turn.team).toBe(team);
    expect(g.giver).not.toBe(gone);
    const h = new Game();
    leave(h, h.giver);
    expect(h.turn.team).toBe(1);
  });
  it('the only one who could guess leaves', () => {
    const g = new Game().clue();
    expect(leave(g, g.mates[0]!).turn.team).toBe(1);
  });
  it('ends when no team has two players', () => { const g = new Game(); leave(g, 'C'); expect(leave(g, 'D').play.phase).toBe('done'); });
  it('someone new gets a team', () => {
    const g = new Game();
    g.room = join(g.room, { id: 'N', name: 'N', look }, g.now, g.ctx);
    expect(g.view('N').my).not.toBeNull();
  });
});
