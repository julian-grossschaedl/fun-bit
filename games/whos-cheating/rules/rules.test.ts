import { describe, expect, it } from 'vitest';
import { applyRoom, join, newRoom, setContent } from '@/core/room/room';
import { COUNTDOWN_MS, RuleError, type Look, type Room, type RoomAction } from '@/core/room/types';
import { viewRoom } from '@/core/room/view';
import { bigBrainBoard } from '@/games/big-brain-board/info';
import { checkContent, roomContext, stockInfo, stockOf } from '@/games/server';
import type { CheatView } from '../view/view';
import { GRACE_MS, type CheatAction } from './apply';
import type { CheatPlay } from './play';

const look: Look = ['cat', 'mint', 'grin', 'none'];
const { content: list, info } = checkContent('cheat', { text: Array.from({ length: 20 }, (_, i) => `Question ${i}? | SECRET${i}x`).join('\n') })!;
let seed = 1;
const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ctx = (away: string[] = []) => roomContext(rng, list, away);
const NOW = COUNTDOWN_MS + 10;
const act = (r: Room, who: string, a: RoomAction, now = NOW, away?: string[]) => applyRoom(r, a, who, now, ctx(away))!;
const go = (r: Room, who: string, a: Partial<CheatAction> & { type: string }, now = NOW) => act(r, who, { type: 'game', action: { n: play(r).n, ...a } }, now);
const play = (r: Room) => r.play as CheatPlay;
const hot = (r: Room) => play(r).turn!.who;
const others = (r: Room) => r.players.map((p) => p.id).filter((id) => id !== hot(r));
const view = (r: Room, id: string) => viewRoom(r, { id }, 0, '', ctx());
const mine = (r: Room, id: string) => view(r, id).play as CheatView;

function lobby(n = 4, settings: Record<string, string | boolean> = {}): Room {
  let r = newRoom('ABCDE', { id: 'p0', name: 'P0', look }, bigBrainBoard, stockInfo, 0);
  for (let i = 1; i < n; i++) r = join(r, { id: 'p' + i, name: 'P' + i, look }, 0);
  r = setContent(act(r, 'p0', { type: 'pick', game: 'cheat' }), info, 'ref', 'p0', 0);
  for (const [key, value] of Object.entries(settings)) r = act(r, 'p0', { type: 'set', key, value });
  return r;
}
const start = (n?: number, settings?: Record<string, string | boolean>) => act(lobby(n, settings), 'p0', { type: 'start' }, 0);
/** One whole turn. votes: one per voter, true = "peeked". */
function round(r: Room, o: { peek?: boolean; right?: boolean; votes: boolean[] }): Room {
  const id = hot(r), answer = (list as { questions: { a: string }[] }).questions[play(r).turn!.question]!.a;
  if (o.peek) r = go(r, id, { type: 'peek' });
  r = go(r, id, { type: 'answer', text: o.right ? answer.toLowerCase() : 'nope' });
  others(r).forEach((v, i) => { r = go(r, v, { type: 'vote', peeked: o.votes[i]! }); });
  expect(play(r).phase).toBe('result');
  return r;
}
const points = (r: Room, id = hot(r)) => play(r).scores[id];

describe('points', () => {
  it('peeked, right, not caught', () => {
    const r = round(start(), { peek: true, right: true, votes: [true, false, false] }), [a, b] = others(r);
    expect([points(r), points(r, a), points(r, b)]).toEqual([200, 100, 0]);
  });
  it('peeked and caught: nothing for the right answer', () => expect(points(round(start(), { peek: true, right: true, votes: [true, true, false] }))).toBe(50));
  it('a tie is not caught', () => expect(points(round(start(3), { peek: true, right: true, votes: [true, false] }))).toBe(150));
  it('honest and right counts, even when nobody believes it', () => expect(points(round(start(), { right: true, votes: [true, true, true] }))).toBe(250));
  it('honest and wrong', () => expect(points(round(start(), { votes: [false, false, false] }))).toBe(0));
  it('the game host corrects a mark, twice changes nothing', () => {
    let r = round(start(), { votes: [false, false, false] });
    r = go(go(r, 'p0', { type: 'mark', correct: true }), 'p0', { type: 'mark', correct: true });
    expect(points(r)).toBe(100);
    expect(points(go(r, 'p0', { type: 'mark', correct: false }))).toBe(0);
  });
});

describe('a whole game', () => {
  it('gives everyone the same number of turns, no question twice, fresh ones next time', () => {
    let r = start(3, { rounds: '3' });
    const turns: string[] = [], asked: number[] = [];
    while (play(r).phase !== 'done') {
      turns.push(hot(r)); asked.push(play(r).turn!.question);
      r = go(round(r, { peek: true, votes: [false, false] }), 'p0', { type: 'next' });
    }
    expect(new Set(asked).size).toBe(9);
    for (const p of r.players) expect(turns.filter((t) => t === p.id)).toHaveLength(3);
    expect(mine(r, 'p1').awards.map((a) => a.title)).toContain('Serial peeker');
    r = go(r, 'p0', { type: 'again' });
    expect(asked).not.toContain(play(r).turn!.question);
    expect(play(r).scores).toEqual({});
  });
  it('needs enough questions', () => {
    expect(() => start(12)).toThrow('Needs 24 questions. You have 20.');
    expect(play(start(11, { along: false })).phase).toBe('answer');
  });
});

describe('secrets', () => {
  it('a peek changes nothing at all for the others, not even the version', () => {
    for (const along of [true, false]) {
      const a = start(5, { along }), id = hot(a), b = go(a, id, { type: 'peek' }), lock = (r: Room) => go(r, id, { type: 'answer', text: 'x' });
      expect(b).not.toBe(a);
      for (const p of others(a)) {
        expect(view(b, p)).toEqual(view(a, p));
        expect(view(lock(b), p)).toEqual(view(lock(a), p));
      }
      expect(viewRoom(b, 'tv', 0, '', ctx())).toEqual(viewRoom(a, 'tv', 0, '', ctx()));
      expect(mine(a, id).turn!.right).toBeNull();
      expect(mine(b, id).turn!.right).toMatch(/^SECRET/);
    }
  });
  it('answer and votes stay hidden until the result', () => {
    let r = start(5, { along: false });
    const id = hot(r), [a, b] = others(r).filter((x) => x !== 'p0');
    r = go(go(r, id, { type: 'answer', text: 'x' }), a!, { type: 'vote', peeked: true });
    for (const p of [id, a!, b!]) expect(JSON.stringify(view(r, p))).not.toContain('SECRET');
    expect(JSON.stringify(viewRoom(r, 'tv', 0, '', ctx()))).not.toContain('SECRET');
    expect(mine(r, 'p0').turn!.right).toMatch(/^SECRET/);
    expect(mine(r, 'p0').turn!.peeked).toBeNull();
    expect([mine(r, b!).turn!.myVote, mine(r, b!).turn!.result]).toEqual([null, null]);
  });
});

describe('who may do what', () => {
  it('only the hot seat peeks and answers, and it never votes', () => {
    const r = start(), [a] = others(r), id = hot(r);
    expect(() => go(r, a!, { type: 'peek' })).toThrow(RuleError);
    expect(() => go(r, a!, { type: 'answer', text: 'x' })).toThrow(RuleError);
    expect(go(r, a!, { type: 'vote', peeked: true })).toBe(r);
    const b = go(r, id, { type: 'answer', text: 'x' });
    expect(go(b, id, { type: 'peek' })).toBe(b);
    expect(() => go(b, id, { type: 'vote', peeked: true })).toThrow(RuleError);
  });
  it('a game host who does not play has no turn, no vote and no score', () => {
    let r = start(4, { along: false });
    expect([hot(r), ...play(r).queue]).not.toContain('p0');
    r = go(r, hot(r), { type: 'answer', text: 'x' });
    expect(() => go(r, 'p0', { type: 'vote', peeked: true })).toThrow(RuleError);
    expect(mine(r, 'p1').seats).toHaveLength(3);
  });
  it('steps of the game host are only for the game host', () => {
    const r = go(start(), hot(start()), { type: 'skip', n: 99 } as never);
    for (const type of ['skip', 'endVote', 'next', 'again'] as const) expect(() => go(r, 'p1', { type })).toThrow(RuleError);
  });
  it('ignores presses for an old turn, and refuses nonsense', () => {
    const r = start();
    expect(go(r, 'p0', { type: 'skip', n: 0 })).toBe(r);
    for (const action of [null, {}, { type: 'x', n: 1 }, { type: 'vote', n: 1 }, { type: 'answer', n: 1, text: 5 }]) expect(() => act(r, 'p0', { type: 'game', action })).toThrow(RuleError);
  });
});

it('time limit: starts after the countdown, has a little grace, and anyone can report the end', () => {
  const r = start(4, { time: '30' }), id = hot(r), end = COUNTDOWN_MS + 30_000;
  expect(play(r).turn!.until).toBe(end);
  expect(go(r, 'p1', { type: 'time' }, end + 100)).toBe(r);
  expect(go(r, id, { type: 'peek' }, end + 1)).toBe(r);
  expect(play(go(r, id, { type: 'answer', text: 'late' }, end + 900)).turn!.answer).toBe('late');
  expect(play(go(r, 'p1', { type: 'time' }, end + GRACE_MS))).toMatchObject({ phase: 'vote', turn: { timedOut: true, answer: '' } });
});

describe('people come and go', () => {
  it('leaving never blocks the game', () => {
    let r = start(5, { rounds: '1' });
    const gone = hot(r);
    r = act(r, gone, { type: 'leave' });
    expect(hot(r)).not.toBe(gone);
    r = go(r, hot(r), { type: 'answer', text: 'x' });
    const [a, b, c] = others(r);
    r = act(go(go(r, a!, { type: 'vote', peeked: true }), b!, { type: 'vote', peeked: true }), c!, { type: 'leave' });
    expect(play(r).phase).toBe('result');
    r = act(act(r, a!, { type: 'leave' }), b!, { type: 'leave' });
    expect(play(r).phase).toBe('done');
  });
  it('a newcomer votes at once and gets the full rounds that are left', () => {
    let r = start(3, { rounds: '2' });
    r = join(r, { id: 'new', name: 'New', look }, NOW, ctx());
    expect(play(r).queue.filter((x) => x === 'new')).toHaveLength(1);
    r = go(r, hot(r), { type: 'answer', text: 'x' });
    expect(mine(r, 'new').turn!.waiting).toContain('new');
  });
  it('whoever takes over from a host who does not play stops playing', () => {
    let r = start(4, { along: false });
    const who = hot(r);
    r = act(r, who, { type: 'claim' }, NOW, ['p0']);
    expect(mine(r, who).isRunner).toBe(true);
    expect(hot(r)).not.toBe(who);
  });
});

it('every game keeps its own questions when the host switches', () => {
  let r = newRoom('ABCDE', { id: 'p0', name: 'P0', look }, bigBrainBoard, stockInfo, 0);
  r = act(setContent(r, { ...stockInfo, name: 'Mine' }, 'board', 'p0', 0), 'p0', { type: 'pick', game: 'cheat' });
  expect([r.content, r.contentRef]).toEqual([stockOf('cheat').info, '']);
  r = act(setContent(r, info, 'list', 'p0', 0), 'p0', { type: 'pick', game: 'quiz' });
  expect([r.content.name, r.contentRef]).toEqual(['Mine', 'board']);
  r = act(r, 'p0', { type: 'pick', game: 'cheat' });
  expect([r.content.questions, r.contentRef]).toEqual([20, 'list']);
});
