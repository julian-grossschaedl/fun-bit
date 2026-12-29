// All rules of a running game. Pure: same input, same result. The store runs `applyWave` atomically per room.
//
// Races: every action says which turn the player was looking at. When that is over, the action is ignored.
import { gameHostId, shuffled } from '@/core/room/room';
import { RuleError, type Room } from '@/core/room/types';
import type { Topic } from '../topics';
import { clueProblem, get, MAX_CLUE, pointsFor, teamsOf, TOP, type Turn, type WavePlay } from './play';

export type WaveAction =
  // The clue giver
  | { type: 'clue'; n: number; text: string }
  // The rest of the team
  | { type: 'pick'; n: number; pick: number }
  | { type: 'lock'; n: number; pick: number }
  // Game host
  | { type: 'next' | 'skip' | 'again'; n: number }
  // Any screen: "my countdown reached zero"
  | { type: 'time'; n: number };

/** A clue sent just before the end may arrive a little after it. */
export const GRACE_MS = 1500;

/** Checks an action from a browser. null = nonsense. */
export function parseWaveAction(x: unknown): WaveAction | null {
  if (typeof x !== 'object' || x === null) return null;
  const a = x as Record<string, unknown>, { type, n } = a;
  if (typeof n !== 'number' || !Number.isInteger(n)) return null;
  switch (type) {
    case 'next': case 'skip': case 'again': case 'time': return { type, n };
    case 'clue': return typeof a.text === 'string' ? { type, n, text: a.text.replace(/[\s\p{Cc}\p{Cf}]+/gu, ' ').trim().slice(0, MAX_CLUE) } : null;
    case 'pick': case 'lock': return typeof a.pick === 'number' && Number.isInteger(a.pick) && a.pick >= 0 && a.pick <= TOP ? { type, n, pick: a.pick } : null;
    default: return null;
  }
}

const limit = (room: Room, now: number) => { const s = Number(get(room, 'time')); return s ? now + s * 1000 : null; };

function topic(p: WavePlay, topics: Topic[], rng: () => number): number {
  if (!p.deck.length) p.deck = shuffled(topics.map((_, i) => i).filter((i) => i !== p.turn?.topic), rng);
  return p.deck.shift() ?? 0; // a list with a single topic
}

/** The next team, in order. Teams of one have to wait until somebody joins them. Changes `p`, which must be a copy. */
function nextTurn(room: Room, p: WavePlay, topics: Topic[], now: number, rng: () => number) {
  const rounds = Number(get(room, 'rounds')), had = (t: number) => p.had[t] ?? 0;
  const goal = Number(get(room, 'goal')), teams = teamsOf(room), able = teams.filter((t) => t.members.length > 1);
  // With a goal the round is finished first, so every team had the same number of turns.
  const won = goal > 0 && teams.some((t) => (p.scores[t.team] ?? 0) >= goal) && able.every((t) => had(t.team) === had(able[0]!.team));
  const [next] = able.filter((t) => (goal ? !won : had(t.team) < rounds)).sort((a, b) => had(a.team) - had(b.team) || a.team - b.team);
  if (!next) { p.phase = 'done'; p.turn = null; return; }
  p.had[next.team] = had(next.team) + 1;
  p.n++;
  p.turn = deal(room, p, topics, next.team, next.members, now, rng);
  p.phase = 'clue';
}

/** A new number and topic for whoever of the team gave the fewest clues. */
function deal(room: Room, p: WavePlay, topics: Topic[], team: number, members: string[], now: number, rng: () => number): Turn {
  const giver = members.slice().sort((a, b) => (p.gave[a] ?? 0) - (p.gave[b] ?? 0))[0]!;
  p.gave[giver] = (p.gave[giver] ?? 0) + 1;
  return { n: p.n, team, giver, target: Math.floor(rng() * (TOP + 1)), topic: topic(p, topics, rng), clue: '', pick: null, by: '', until: limit(room, now), points: 0 };
}

export function newWave(room: Room, topics: Topic[], rng: () => number): WavePlay {
  const p: WavePlay = { phase: 'clue', n: 0, turn: null, had: {}, scores: {}, hits: {}, gave: {}, deck: [] };
  nextTurn(room, p, topics, room.startAt ?? 0, rng);
  return p;
}

function finish(p: WavePlay, t: Turn) {
  p.phase = 'result';
  t.until = null;
  t.points = pointsFor(t.target, t.pick);
  p.scores[t.team] = (p.scores[t.team] ?? 0) + t.points;
  if (t.pick === t.target) p.hits[t.team] = (p.hits[t.team] ?? 0) + 1;
}

export function applyWave(room: Room, topics: Topic[], x: unknown, playerId: string, now: number, rng: () => number): { play: WavePlay } {
  const old = room.play as WavePlay, same = { play: old }, a = parseWaveAction(x);
  if (!a) throw new RuleError('That did not work.');
  if (a.n !== old.n) return same;
  const p = structuredClone(old), t = p.turn, done = { play: p };
  const hostOnly = () => { if (gameHostId(room) !== playerId) throw new RuleError('Only the game host can do that.'); };

  if (a.type === 'again') {
    hostOnly();
    if (p.phase !== 'done') return same;
    // The number of turns keeps counting, so a late press from the old game never fits. Used topics stay out.
    Object.assign(p, { had: {}, scores: {}, hits: {} });
    nextTurn(room, p, topics, now, rng);
    if (p.phase === 'done') throw new RuleError('You need more players.');
    return done;
  }
  if (!t) return same;

  // The first action after the end of the time notices it, whatever it is. What the team points at then is its guess.
  if ((p.phase === 'clue' || p.phase === 'guess') && t.until !== null && now >= t.until + GRACE_MS) { finish(p, t); return done; }

  switch (a.type) {
    case 'clue': {
      if (t.giver !== playerId) throw new RuleError('It is not your turn.');
      if (p.phase !== 'clue') return same;
      if (!a.text) throw new RuleError('Write a clue first.');
      const problem = clueProblem(a.text);
      if (problem) throw new RuleError(problem);
      t.clue = a.text;
      t.until = limit(room, now);
      p.phase = 'guess';
      return done;
    }
    case 'pick': case 'lock': {
      if (!teamsOf(room).some((s) => s.team === t.team && s.members.includes(playerId))) throw new RuleError('It is not your turn.');
      if (t.giver === playerId) throw new RuleError('No helping! Your team has to guess.');
      if (p.phase !== 'guess') return same;
      if (a.type === 'pick') {
        if (t.pick === a.pick) return same;
        t.pick = a.pick;
        t.by = playerId;
        return done;
      }
      // A teammate moved it in the same moment: they should see that first.
      if (t.pick !== a.pick) return same;
      finish(p, t);
      return done;
    }
    case 'next': case 'skip':
      hostOnly();
      if ((a.type === 'next') !== (p.phase === 'result')) return same;
      nextTurn(room, p, topics, now, rng);
      return done;
    case 'time':
      return same;
  }
}

/** Someone joined, left, or handed over the crown. The lobby has given newcomers a team already. */
export function waveMembers(after: Room, topics: Topic[], now: number, rng: () => number): WavePlay {
  const p = structuredClone(after.play as WavePlay), t = p.turn;
  if (!t || p.phase === 'result' || p.phase === 'done') return p;
  const members = teamsOf(after).find((s) => s.team === t.team)?.members ?? [];
  // Nobody is left to give or to guess: on to the next team.
  if (members.length < (members.includes(t.giver) || p.phase === 'clue' ? 2 : 1)) nextTurn(after, p, topics, now, rng);
  // The clue giver is gone before the clue: someone else, with a new number. Same turn, so nothing is lost.
  else if (p.phase === 'clue' && !members.includes(t.giver)) { p.n++; p.turn = deal(after, p, topics, t.team, members, now, rng); }
  return p;
}
