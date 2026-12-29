// All rules of a running game. Pure: same input, same result. The store runs `applyCheat` atomically per room.
//
// Races: every action says which turn the player was looking at. When that is over, the action is ignored.
import { gameHostId, shuffled } from '@/core/room/room';
import { RuleError, type Room } from '@/core/room/types';
import type { QuestionList } from '../questions/list';
import { MAX_ANSWER, normalize } from '../questions/parse';
import { gainsOf, get, seats, voters, type CheatPlay, type Turn } from './play';

export type CheatAction =
  // The player in the hot seat
  | { type: 'peek'; n: number }
  | { type: 'answer'; n: number; text: string }
  // Everyone else
  | { type: 'vote'; n: number; peeked: boolean }
  // Game host
  | { type: 'endVote' | 'next' | 'skip'; n: number }
  | { type: 'mark'; n: number; correct: boolean }
  | { type: 'again'; n: number }
  // Any screen: "my countdown reached zero"
  | { type: 'time'; n: number };

/** Answers sent just before the end may arrive a little after it. Peeking gets no extra time. */
export const GRACE_MS = 1500;

/** Checks an action from a browser. null = nonsense. */
export function parseCheatAction(x: unknown): CheatAction | null {
  if (typeof x !== 'object' || x === null) return null;
  const a = x as Record<string, unknown>, { type, n } = a;
  if (typeof n !== 'number' || !Number.isInteger(n)) return null;
  switch (type) {
    case 'peek': case 'endVote': case 'next': case 'skip': case 'again': case 'time': return { type, n };
    case 'answer': return typeof a.text === 'string' ? { type, n, text: a.text.replace(/[\s\p{Cc}]+/gu, ' ').trim().slice(0, MAX_ANSWER) } : null;
    case 'vote': return typeof a.peeked === 'boolean' ? { type, n, peeked: a.peeked } : null;
    case 'mark': return typeof a.correct === 'boolean' ? { type, n, correct: a.correct } : null;
    default: return null;
  }
}

/** Asks the next question. Changes `p`, which must be a copy. */
function nextTurn(room: Room, p: CheatPlay, now: number) {
  const who = p.queue.shift(), question = who === undefined ? undefined : p.deck.shift();
  if (who === undefined || question === undefined || seats(room).length < 2) return end(p);
  const time = Number(get(room, 'time'));
  p.n++;
  p.phase = 'answer';
  p.turn = { n: p.n, who, question, until: time ? now + time * 1000 : null, peeked: false, answer: '', timedOut: false, votes: {}, correct: false, gains: {} };
}
function end(p: CheatPlay) { p.phase = 'done'; p.turn = null; p.queue = []; }

function begin(room: Room, p: CheatPlay, list: QuestionList, now: number, rng: () => number) {
  // The order stays the same in every round, so everyone gets the same number of turns.
  const order = shuffled(seats(room).map((x) => x.id), rng);
  p.queue = Array.from({ length: Number(get(room, 'rounds')) }, () => order).flat();
  // Fresh questions first, then the ones from the games before.
  const left = new Set(p.deck);
  if (left.size < p.queue.length) p.deck.push(...shuffled(list.questions.map((_, i) => i).filter((i) => !left.has(i)), rng));
  p.scores = {};
  p.stats = {};
  nextTurn(room, p, now);
}

export function newCheat(room: Room, list: QuestionList, rng: () => number): CheatPlay {
  const p: CheatPlay = { phase: 'answer', queue: [], deck: [], n: 0, turn: null, scores: {}, stats: {} };
  begin(room, p, list, room.startAt ?? 0, rng);
  return p;
}

function toVote(p: CheatPlay, t: Turn, list: QuestionList, answer: string, timedOut: boolean) {
  t.answer = answer;
  t.timedOut = timedOut;
  t.correct = normalize(answer) !== '' && normalize(answer) === normalize(list.questions[t.question]!.a);
  p.phase = 'vote';
}

/** Gives the points of this turn, and takes back what it gave before. */
function score(p: CheatPlay, t: Turn) {
  const old = t.gains;
  t.gains = gainsOf(t);
  for (const id of new Set([...Object.keys(old), ...Object.keys(t.gains)])) p.scores[id] = (p.scores[id] ?? 0) + (t.gains[id] ?? 0) - (old[id] ?? 0);
}

function finish(p: CheatPlay, t: Turn) {
  p.phase = 'result';
  score(p, t);
  const stat = (id: string) => (p.stats[id] ??= { fooled: 0, guessed: 0, peeks: 0 }), hot = stat(t.who);
  if (t.peeked) hot.peeks++;
  for (const [id, vote] of Object.entries(t.votes)) if (vote === t.peeked) stat(id).guessed++; else hot.fooled++;
}
const finishIfAllVoted = (room: Room, p: CheatPlay, t: Turn) => { if (voters(room, t).every((x) => x.id in t.votes)) finish(p, t); };

export function applyCheat(room: Room, list: QuestionList, x: unknown, playerId: string, now: number, rng: () => number): { play: CheatPlay; quiet?: boolean } {
  const same = room.play as CheatPlay, a = parseCheatAction(x);
  if (!a) throw new RuleError('That did not work.');
  if (a.n !== same.n) return { play: same };
  const p = structuredClone(same), t = p.turn, isHost = gameHostId(room) === playerId;
  const hostOnly = () => { if (!isHost) throw new RuleError('Only the game host can do that.'); };

  if (a.type === 'again') {
    hostOnly();
    if (p.phase !== 'done') return { play: same };
    if (seats(room).length < 2) throw new RuleError('You need more players.');
    if (seats(room).length * Number(get(room, 'rounds')) > list.questions.length) throw new RuleError('There are not enough questions for everyone.');
    begin(room, p, list, now, rng);
    return { play: p };
  }
  if (!t) return { play: same };

  // The first action after the end of the time notices it, whatever it is.
  if (p.phase === 'answer' && t.until !== null && now >= t.until + GRACE_MS) {
    toVote(p, t, list, '', true);
    return { play: p };
  }
  switch (a.type) {
    case 'peek':
      if (t.who !== playerId) throw new RuleError('It is not your turn.');
      if (p.phase !== 'answer' || t.peeked || (t.until !== null && now > t.until)) return { play: same };
      t.peeked = true;
      return { play: p, quiet: true };
    case 'answer':
      if (t.who !== playerId) throw new RuleError('It is not your turn.');
      if (p.phase !== 'answer') return { play: same };
      toVote(p, t, list, a.text, false);
      return { play: p };
    case 'vote':
      if (!voters(room, t).some((v) => v.id === playerId)) throw new RuleError('You cannot vote this time.');
      if (p.phase !== 'vote' || t.votes[playerId] === a.peeked) return { play: same };
      t.votes[playerId] = a.peeked;
      finishIfAllVoted(room, p, t);
      return { play: p };
    case 'endVote':
      hostOnly();
      if (p.phase !== 'vote') return { play: same };
      finish(p, t);
      return { play: p };
    case 'mark':
      hostOnly();
      if (p.phase !== 'result' || t.correct === a.correct) return { play: same };
      t.correct = a.correct;
      score(p, t);
      return { play: p };
    case 'next':
      hostOnly();
      if (p.phase !== 'result') return { play: same };
      nextTurn(room, p, now);
      return { play: p };
    case 'skip':
      hostOnly();
      if (p.phase === 'result') return { play: same };
      nextTurn(room, p, now);
      return { play: p };
    case 'time':
      return { play: same };
  }
}

/** Someone joined, left, or handed over the game host role. */
export function cheatMembers(before: Room, after: Room, now: number): CheatPlay {
  const p = structuredClone(after.play as CheatPlay), had = new Set(seats(before).map((x) => x.id)), has = new Set(seats(after).map((x) => x.id));
  if (p.phase === 'done') return p;
  p.queue = p.queue.filter((id) => has.has(id));
  // Newcomers vote at once, and get one turn for every full round that is left, as long as there are questions.
  const rounds = Math.floor(p.queue.length / Math.max(1, [...has].filter((id) => had.has(id)).length));
  for (const id of has) if (!had.has(id)) for (let i = 0; i < rounds && p.queue.length < p.deck.length; i++) p.queue.push(id);
  const t = p.turn;
  if (!t || has.size < 2) { end(p); return p; }
  if (p.phase === 'result') return p;
  if (!has.has(t.who)) { nextTurn(after, p, now); return p; }
  for (const id of Object.keys(t.votes)) if (!has.has(id)) delete t.votes[id];
  if (p.phase === 'vote') finishIfAllVoted(after, p, t);
  return p;
}
