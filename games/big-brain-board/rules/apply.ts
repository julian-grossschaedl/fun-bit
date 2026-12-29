// All rules of a running game. Pure: same input, same result. The store runs `apply` atomically per room.
//
// Races: every action says what the player was looking at (question number, step, board...). When that is no longer
// true, for example after a double tap or when two people press at once, the action is ignored and the same state comes back.
import { gameHostId, isTeams, shuffled, teamCount } from '@/core/room/room';
import { RuleError, type Room } from '@/core/room/types';
import { bigBrainBoard } from '../info';
import { gap } from '../quiz-file/color';
import { cleanFinal, cleanTile, hintsOf, isLive, kindOf, needsTeams, tileAt, withTile, written, type MediaCheck, type Quiz, type Tile, type Where } from '../quiz-file/quiz';
import {
  bonusOf, canBuzz, cost, current, eachTile, finalOn, get, keyOf, limitOf, maxBet, sidesOf, spinMs, tileOf, usable, wordOf, worth,
  type Bonus, type Play, type Question, type Side, type Tally,
} from './play';

export type GameAction =
  // Game host, between questions
  | { type: 'spin'; spins: number }
  | { type: 'open'; at: 'tile' | 'ex'; c: number; r: number; n: number }
  | { type: 'next'; board: number }
  | { type: 'fix'; side: string; by?: number; to?: number; id: string }
  | { type: 'back'; key: string; undo: boolean }
  | { type: 'move'; player: string; team: number }
  | { type: 'bets' } | { type: 'skip' } | { type: 'again' }
  // Game host, during question `n`
  | { type: 'show' | 'notime' | 'put' | 'close'; n: number }
  | { type: 'hint'; n: number; i: number }
  | { type: 'reveal' | 'reopen'; n: number; buzz: number }
  | { type: 'mark'; n: number; key: string; k: 'r' | 'w' | null }
  | { type: 'give'; n: number; side: string }
  // Players
  | { type: 'pick'; c: number; r: number; n: number }
  | { type: 'buzz' | 'redo'; n: number }
  | { type: 'answer' | 'clue' | 'share' | 'lock' | 'word'; n: number; text: string }
  | { type: 'steal'; n: number; from: string }
  | { type: 'bet'; amount: number | null }
  // Any screen: "my countdown reached zero"
  | { type: 'time'; n: number };

/** Answers sent just before the end may arrive a little after it. Buzzes get no extra time. */
export const GRACE_MS = 1500;
export const TEXT_MAX = { answer: 60, clue: 120, share: 60, lock: 60, word: 30 } as const;

const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && Math.abs(x) < 1e7;
const isId = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 64;

/** Checks an action from a browser. null = nonsense. */
export function parseGameAction(x: unknown): GameAction | null {
  if (typeof x !== 'object' || x === null) return null;
  const a = x as Record<string, unknown>, { type } = a, n = isInt(a.n) ? a.n : -1, need = (ok: boolean, v: GameAction) => (ok ? v : null);
  switch (type) {
    case 'bets': case 'skip': case 'again': return { type };
    case 'spin': return need(isInt(a.spins), { type, spins: a.spins as number });
    case 'open': return need((a.at === 'tile' || a.at === 'ex') && isInt(a.c) && isInt(a.r), { type, at: a.at as 'tile', c: a.c as number, r: a.r as number, n });
    case 'next': return need(isInt(a.board), { type, board: a.board as number });
    case 'fix': return need(isId(a.side) && isInt(a.by) !== isInt(a.to), { type, side: a.side as string, id: '', ...(isInt(a.by) ? { by: a.by } : { to: a.to as number }) });
    case 'back': return need(isId(a.key) && typeof a.undo === 'boolean', { type, key: a.key as string, undo: a.undo as boolean });
    case 'move': return need(isId(a.player) && isInt(a.team), { type, player: a.player as string, team: a.team as number });
    case 'show': case 'notime': case 'put': case 'close': case 'buzz': case 'redo': case 'time': return { type, n };
    case 'hint': return need(isInt(a.i), { type, n, i: a.i as number });
    case 'reveal': case 'reopen': return need(isInt(a.buzz), { type, n, buzz: a.buzz as number });
    case 'mark': return need(isId(a.key) && (a.k === 'r' || a.k === 'w' || a.k === null), { type, n, key: a.key as string, k: a.k as 'r' });
    case 'give': return need(isId(a.side), { type, n, side: a.side as string });
    case 'pick': return need(isInt(a.c) && isInt(a.r), { type, c: a.c as number, r: a.r as number, n });
    case 'answer': case 'clue': case 'share': case 'lock': case 'word':
      return need(typeof a.text === 'string', { type, n, text: String(a.text).replace(/[\p{Cc}]/gu, ' ').slice(0, TEXT_MAX[type]) });
    case 'steal': return need(isId(a.from), { type, n, from: a.from as string });
    case 'bet': return need(a.amount === null || isInt(a.amount), { type, amount: a.amount as number | null });
    default: return null;
  }
}

/** Bonus tiles, spread over every board when the game starts. Nobody is told where they are. */
function hideBonus(room: Room, quiz: Quiz, rng: () => number): Record<string, Bonus> {
  const out: Record<string, Bonus> = {}, max = Number(get(room, 'bonus'));
  quiz.boards.forEach((b, i) => {
    const all: [string, boolean][] = [], had: Bonus[] = [];
    eachTile(b, (t, c, r) => { if (usable(room, t)) all.push([keyOf(i, c, r), isLive(kindOf(t))]); });
    for (const [key, buzz] of shuffled(all, rng).slice(0, Math.min(max, Math.floor(all.length / 2)))) {
      const kinds: Bonus[] = ['x2', ...(buzz ? ['steal' as const] : []), ...(get(room, 'minus') === 'none' ? [] : ['safe' as const])];
      const times = (k: Bonus) => had.filter((x) => x === k).length, low = Math.min(...kinds.map(times)), left = kinds.filter((k) => times(k) === low);
      const pick = left[Math.floor(rng() * left.length)]!;
      out[key] = pick;
      had.push(pick);
    }
  });
  return out;
}

export function newPlay(room: Room, quiz: Quiz, rng: () => number): Play {
  return {
    board: 0, used: {}, log: {}, bonus: hideBonus(room, quiz, rng), exSeen: {}, scores: {}, turn: '', spins: 0, spinUntil: 0,
    want: null, n: 0, q: null, phase: 'board', bets: {}, finalLog: null,
  };
}

function newQuestion(room: Room, quiz: Quiz, p: Play, at: Question['at'], c: number, r: number, rng: () => number): Question {
  const q: Question = {
    n: ++p.n, at, c, r, asked: false, shown: false, tips: 0, buzz: [], from: 0, marks: {}, answers: {}, left: null, until: null, over: false,
    endedAt: null, noTime: false, stole: null, writers: {}, clues: {}, given: {}, shared: {}, by: {}, duo: {}, words: {},
  };
  const t = tileOf(room, quiz, p, q), sides = sidesOf(room);
  castRoles(q, kindOf(t), sides, rng);
  if (kindOf(t) === 'first') {
    // Everyone sees it at once, and whoever picked the tile answers first. Without a turn it is a normal buzzer question.
    q.asked = true;
    q.left = limitMs(room, q, t);
    if (sides.some((s) => s.id === p.turn)) q.buzz = [{ id: p.turn, who: '', n: 0, auto: true }];
  }
  return q;
}

/** Picks clue writers and word pairs. Also fills gaps when someone left in the middle of a question. */
function castRoles(q: Question, kind: string, sides: Side[], rng: () => number) {
  if (q.shown) return;
  for (const s of sides) {
    if (kind === 'pair' && !q.clues[s.id] && !s.members.includes(q.writers[s.id] ?? '')) q.writers[s.id] = s.members[Math.floor(rng() * s.members.length)]!;
    if (kind === 'match' && !q.answers[s.id]) {
      const stay = (q.duo[s.id] ?? []).filter((id) => s.members.includes(id));
      if (stay.length < 2) q.duo[s.id] = s.members.length < 2 ? [] : [...stay, ...shuffled(s.members.filter((id) => !stay.includes(id)), rng)].slice(0, 2);
    }
  }
}

const add = (p: Play, side: string, d: number) => { p.scores[side] = (p.scores[side] ?? 0) + d; };

/** Points for a mark. With "Scores below 0" off, nobody drops under 0. */
function pointsFor(room: Room, p: Play, side: string, k: 'r' | 'w', t: Tile): number {
  if (k === 'r') return worth(p, side, t);
  const c = cost(room, p, side, t);
  return -(get(room, 'below') ? c : Math.min(c, Math.max(0, p.scores[side] ?? 0))) || 0;
}

const limitMs = (room: Room, q: Question, t: Tile) => { const s = limitOf(room, q, t); return s ? s * 1000 : null; };
/** The full time again, also after it ran out. */
function restartClock(room: Room, q: Question, t: Tile) { q.left = limitMs(room, q, t); q.until = null; q.over = false; q.endedAt = null; }

function setMark(room: Room, p: Play, t: Tile, key: string, id: string, k: 'r' | 'w', color = false) {
  const d = pointsFor(room, p, id, k, t);
  p.q!.marks[key] = { k, d, side: id, ...(color ? { color: true as const } : {}) };
  add(p, id, d);
}
function dropMark(p: Play, key: string) { const m = p.q!.marks[key]; if (m) { add(p, m.side, -m.d); delete p.q!.marks[key]; } }

/**
 * Marks everyone whose answer the server can check itself. In the final, no answer is wrong too.
 * A typed answer is marked when it is the same as the right one. All others wait for the game host.
 * "Everyone types" in teams: only when every answer of the team is. If they disagree, the game host decides.
 */
function autoMark(room: Room, p: Play, t: Tile, sides: Side[]) {
  const q = p.q!, kind = kindOf(t), auto = kind === 'mc' || kind === 'match' || kind === 'color';
  if (isLive(kind)) return;
  const same = wordOf(t.a);
  const right = (id: string): boolean => {
    const x = q.answers[id];
    if (!x) return false;
    if (!auto) return !!same && wordOf(x) === same;
    if (kind === 'mc') return x === 'ABCDEF'[t.ok ?? -1];
    if (kind === 'match') { const [u, v] = q.duo[id]!.map((w) => wordOf(q.words[w] ?? '')); return !!u && u === v; }
    return gap(x, t.hex!) - Math.min(...sides.filter((s) => q.answers[s.id]).map((s) => gap(q.answers[s.id]!, t.hex!))) < 0.0005;
  };
  for (const { id, members } of sides) {
    if (q.marks[id]) continue;
    const wrote = (kind === 'all' ? members : [id]).filter((x) => q.answers[x]), has = wrote.length > 0;
    if (!auto && has) { if (wrote.every(right)) setMark(room, p, t, id, id, 'r'); }
    else if (q.at === 'fin') { setMark(room, p, t, id, id, right(id) ? 'r' : 'w', kind === 'color' && right(id)); }
    else if (auto && has && (kind !== 'color' || right(id))) setMark(room, p, t, id, id, right(id) ? 'r' : 'w', kind === 'color');
  }
}

/** What the question did to every side. The awards and "Bring back" use this. */
function tally(q: Question): Record<string, Tally> {
  const out: Record<string, Tally> = {}, at = (id: string) => (out[id] ??= { d: 0, r: 0, w: 0, b: 0, c: 0, st: 0 });
  for (const m of Object.values(q.marks)) {
    const x = at(m.side);
    x.d += m.d;
    if (m.steal) { if (m.k === 'r') x.st += m.d; } else { x[m.k]++; if (m.color) x.c++; }
  }
  if (q.buzz[0] && !q.buzz[0].auto) at(q.buzz[0].id).b++;
  return out;
}

const nextSide = (sides: Side[], id: string) => { const i = sides.findIndex((s) => s.id === id); return i < 0 ? id : sides[(i + 1) % sides.length]!.id; };

/** Ends the clock when its moment has passed. Whatever a team has typed by then is their answer. */
function expire(p: Play, isShared: boolean, now: number) {
  const q = p.q;
  if (!q || q.until === null || now < q.until) return;
  // The moment everyone hears about it, so an answer on its way from a slow phone still counts.
  q.endedAt = Math.min(now, q.until + GRACE_MS);
  q.until = null;
  q.left = 0;
  q.over = true;
  if (isShared) for (const [side, text] of Object.entries(q.shared)) if (!q.answers[side] && text.trim()) q.answers[side] = text.trim();
}

/** The clock runs while players see the question, and waits while someone who buzzed is being marked. */
function syncClock(p: Play, now: number) {
  const q = p.q;
  if (!q) return;
  const cur = current(q), run = q.asked && !q.shown && !q.over && !(cur && !cur.auto);
  if (run && q.until === null && q.left !== null) { q.until = now + q.left; q.left = null; }
  if (!run && q.until !== null) { q.left = Math.max(0, q.until - now); q.until = null; }
}

/** One action of one player. Returns the same object when nothing changes. */
export function applyGame(room: Room, quiz: Quiz, raw: unknown, playerId: string, now: number, rng: () => number): { play: Play; teamOf?: Record<string, number> } {
  const old = room.play as Play, same = { play: old }, a = parseGameAction(raw);
  if (!a) throw new RuleError('That did not work.');
  const isHost = gameHostId(room) === playerId, sides = sidesOf(room), my = sides.find((s) => s.members.includes(playerId));
  const p = structuredClone(old), done = (): { play: Play } => { syncClock(p, now); return { play: p }; };
  const hostOnly = () => { if (!isHost) throw new RuleError('Only the game host can do that.'); };
  const side = () => { if (!my) throw new RuleError('You are not playing in this round.'); return my; };

  switch (a.type) {
    case 'spin': {
      hostOnly();
      if (p.phase !== 'board' || p.q || a.spins !== p.spins || now < p.spinUntil) return same;
      p.turn = sides[Math.floor(rng() * sides.length)]!.id;
      p.spins++;
      p.spinUntil = sides.length > 1 ? now + spinMs(sides.length) : 0;
      p.want = null;
      return done();
    }
    case 'pick': {
      if (p.phase !== 'board' || p.q || p.want || a.n !== p.n || now < p.spinUntil) return same;
      if (side().id !== p.turn) throw new RuleError('It is not your turn.');
      if (!isFree(room, quiz, p, a.c, a.r)) return same;
      p.want = { c: a.c, r: a.r };
      return done();
    }
    case 'open': {
      hostOnly();
      if (p.phase !== 'board' || p.q || a.n !== p.n || now < p.spinUntil) return same;
      const cat = quiz.boards[p.board]!.cats[a.c];
      if (a.at === 'ex' ? !(a.c >= 0 && a.c < quiz.boards[p.board]!.cols && usable(room, cat?.ex)) : !isFree(room, quiz, p, a.c, a.r)) return same;
      p.q = newQuestion(room, quiz, p, a.at, a.c, a.at === 'ex' ? 0 : a.r, rng);
      if (a.at === 'ex') p.exSeen[`${p.board}-${a.c}`] = true; else p.want = { c: a.c, r: a.r };
      return done();
    }
    case 'next':
      hostOnly();
      if (p.phase !== 'board' || p.q || a.board !== p.board) return same;
      p.want = null;
      p.spinUntil = 0;
      if (p.board + 1 < quiz.boards.length) p.board++;
      else p.phase = finalOn(room, quiz) ? 'bet' : 'done';
      return done();
    case 'fix':
      hostOnly();
      if (!sides.some((s) => s.id === a.side)) return same;
      p.scores[a.side] = Math.max(-999999, Math.min(999999, a.to ?? (p.scores[a.side] ?? 0) + a.by!));
      return done();
    case 'back': {
      hostOnly();
      if (p.phase !== 'board' || p.q || !p.used[a.key]) return same;
      if (a.undo) for (const [id, x] of Object.entries(p.log[a.key] ?? {})) add(p, id, -x.d);
      delete p.used[a.key];
      delete p.log[a.key];
      return done();
    }
    case 'move': {
      hostOnly();
      if (!isTeams(room.settings, bigBrainBoard) || a.team < 0 || a.team >= teamCount(room.settings, bigBrainBoard)) throw new RuleError('That team does not exist.');
      const from = sides.find((s) => s.members.includes(a.player));
      if (!from || from.team === a.team) return same;
      if (from.members.length < 2) throw new RuleError('The last player of a team has to stay.');
      const teamOf = { ...room.teamOf, [a.player]: a.team }, after = { ...room, teamOf };
      return { play: afterMembers(room, after, quiz, now, rng) ?? old, teamOf };
    }
    case 'bet': {
      const s = side();
      if (p.phase !== 'bet' || p.q) throw new RuleError('The bets are locked.');
      if (a.amount === null) delete p.bets[s.id];
      else p.bets[s.id] = Math.max(0, Math.min(maxBet(room, p, quiz, s.id), a.amount));
      return done();
    }
    case 'bets':
      hostOnly();
      if (p.phase !== 'bet' || p.q) return same;
      p.q = newQuestion(room, quiz, p, 'fin', 0, 0, rng);
      return done();
    case 'skip':
      hostOnly();
      if (p.phase !== 'bet' || p.q) return same;
      p.phase = 'done';
      return done();
    case 'again':
      hostOnly();
      return p.phase === 'done' ? { play: newPlay(room, quiz, rng) } : same;
  }

  // Everything below belongs to one open question.
  const q = p.q;
  if (!q || q.n !== a.n) return same;
  const t = tileOf(room, quiz, p, q), kind = kindOf(t), live = isLive(kind);
  const wasOver = q.over;
  expire(p, kind === 'team', now);
  const restart = () => restartClock(room, q, t);
  /** Players may still answer. `late` = an answer that was on its way when the time ran out. */
  const open = (late = false) => {
    if (!q.asked || q.shown) throw new RuleError('Too late, this question is over.');
    if (q.over && !(late && q.endedAt !== null && now < q.endedAt + GRACE_MS)) throw new RuleError("Time's up!");
  };
  const text = 'text' in a ? a.text.trim() : '';
  const mark = (key: string, id: string, k: 'r' | 'w') => setMark(room, p, t, key, id, k), unmark = (key: string) => dropMark(p, key);

  switch (a.type) {
    case 'time':
      return q.over && !wasOver ? done() : same;
    case 'show':
      hostOnly();
      if (q.asked || q.shown) return same;
      q.asked = true;
      q.left = limitMs(room, q, t);
      return done();
    case 'hint':
      hostOnly();
      if (q.shown || !(q.asked || live) || a.i !== q.tips || q.tips >= hintsOf(t).length) return same;
      q.tips++;
      return done();
    case 'notime':
      hostOnly();
      if (q.shown || q.over || q.noTime) return same;
      q.noTime = true;
      q.left = q.until = null;
      return done();
    case 'reopen': {
      hostOnly();
      if (q.shown || a.buzz !== q.buzz.length) return same;
      if (current(q)) q.buzz.pop();
      q.from = q.buzz.length;
      if (q.asked) restart();
      return done();
    }
    case 'buzz': {
      const s = side();
      // Someone was faster, or this is the second tap: not an error, just too late.
      if (!live || q.shown || current(q)) return same;
      if (q.over) throw new RuleError("Time's up!");
      if (!canBuzz(room, q, t, sides).includes(s.id)) return same;
      q.buzz.push({ id: s.id, who: playerId, n: (q.buzz.at(-1)?.n ?? -1) + 1 });
      return done();
    }
    case 'answer': {
      // "Everyone types": each player has their own answer, also in teams.
      const s = side(), key = kind === 'all' ? playerId : s.id;
      open(true);
      if (kind === 'mc') {
        const i = 'ABCDEF'.indexOf(text);
        if (text.length !== 1 || !t.opts?.[i]?.trim()) throw new RuleError('That did not work.');
        if (q.answers[s.id] === text) return same;
      } else {
        if (kind === 'color' ? !/^#[0-9A-F]{6}$/.test(text) : kind !== 'all' && kind !== 'pair') throw new RuleError('That did not work.');
        if (!text) throw new RuleError('Type an answer first.');
        if (kind === 'pair' && !q.given[s.id]) return same;
        if (kind === 'pair' && q.writers[s.id] === playerId && s.members.length > 1) throw new RuleError('No helping! Your team answers now.');
        if (q.answers[key]) { if (q.answers[key] === text) return same; throw new RuleError('Your answer is already in.'); }
      }
      // "Everyone types": the game host may mark a team early, but the rest of it can still answer.
      if (kind !== 'all' && q.marks[s.id]) throw new RuleError('Your answer was already marked.');
      q.answers[key] = text;
      return done();
    }
    case 'clue': {
      const s = side();
      open(true);
      if (kind !== 'pair' || q.writers[s.id] !== playerId || !text || q.clues[s.id]) return same;
      q.clues[s.id] = text;
      return done();
    }
    case 'give':
      hostOnly();
      if (kind !== 'pair' || q.shown || !q.clues[a.side] || q.given[a.side]) return same;
      q.given[a.side] = true;
      restart();
      return done();
    case 'share': {
      const s = side();
      if (kind !== 'team' || !q.asked || q.shown || q.over || q.answers[s.id] || q.shared[s.id] === a.text) return same;
      q.shared[s.id] = a.text;
      q.by[s.id] = playerId;
      return done();
    }
    case 'lock': {
      const s = side();
      if (kind !== 'team' || q.answers[s.id]) return same; // a teammate was faster
      open();
      if (!text) throw new RuleError('Type an answer first.');
      q.shared[s.id] = q.answers[s.id] = text;
      q.by[s.id] = playerId;
      return done();
    }
    case 'redo': {
      const s = side();
      if (kind !== 'team' || !q.answers[s.id]) return same;
      open();
      if (q.marks[s.id]) throw new RuleError('Your answer was already marked.');
      delete q.answers[s.id];
      return done();
    }
    case 'word': {
      const s = side(), duo = q.duo[s.id] ?? [];
      open(true);
      if (kind !== 'match' || !duo.includes(playerId) || !text || q.words[playerId]) return same;
      q.words[playerId] = text;
      if (duo.length === 2 && duo.every((id) => q.words[id])) q.answers[s.id] = duo.map((id) => `${room.players.find((x) => x.id === id)?.name}: ${q.words[id]}`).join(', ');
      return done();
    }
    case 'mark': {
      hostOnly();
      const z = q.buzz.find((b) => 'b' + b.n === a.key), was = q.marks[a.key];
      const team = sides.find((s) => s.id === a.key), id = z?.id ?? team?.id ?? '';
      // "Everyone types": a team is right or wrong as a whole, however many answers it sent.
      const has = kind === 'all' ? !!team?.members.some((m) => q.answers[m]) : !!q.answers[id];
      const may = live ? !!z : !!team && (q.at === 'fin' && q.shown ? true : kind === 'mc' || kind === 'color' || kind === 'match' ? q.shown && has : has);
      if (!may || (was?.k ?? null) === a.k) return same;
      // A new mark undoes the old one, and a steal that hung on it.
      if (q.stole) { unmark('st1'); unmark('st2'); q.stole = null; }
      unmark(a.key);
      if (a.k) mark(a.key, id, a.k);
      if (z && a.k === 'r') q.asked = q.shown = true;
      // The picker was wrong: now everyone else may buzz, with the full time.
      if (z?.auto && a.k === 'w' && z === q.buzz.at(-1) && !q.shown) restart();
      return done();
    }
    case 'reveal': {
      hostOnly();
      if (q.shown || !(q.asked || live)) return same;
      if (a.buzz !== q.buzz.length) throw new RuleError('Someone just buzzed!');
      autoMark(room, p, t, sides);
      q.asked = q.shown = true;
      return done();
    }
    case 'steal': {
      const won = Object.values(q.marks).find((m) => m.k === 'r')?.side;
      if (bonusOf(p) !== 'steal' || !won || q.stole || a.from === won || !sides.some((s) => s.id === a.from)) return same;
      if (!isHost && my?.id !== won) throw new RuleError('Only the winner can steal.');
      const have = p.scores[a.from] ?? 0, d = get(room, 'below') ? t.p : Math.min(t.p, Math.max(0, have));
      q.marks.st1 = { k: 'w', d: -d || 0, side: a.from, steal: true };
      q.marks.st2 = { k: 'r', d, side: won, steal: true };
      add(p, a.from, -d);
      add(p, won, d);
      q.stole = { by: won, from: a.from, d };
      return done();
    }
    case 'put':
      hostOnly();
      if (q.at === 'ex') return same;
      Object.keys(q.marks).forEach(unmark);
      p.want = null;
      p.q = null;
      return done();
    case 'close': {
      hostOnly();
      if (q.at === 'ex') { p.q = null; return done(); }
      if (!q.shown) return same;
      if (q.at === 'fin') {
        if (sides.some((s) => !q.marks[s.id])) throw new RuleError('Mark every answer first.');
        p.finalLog = tally(q);
        p.phase = 'done';
      } else {
        const key = keyOf(p.board, q.c, q.r);
        p.used[key] = true;
        p.log[key] = tally(q);
        p.turn = nextSide(sides, p.turn);
      }
      p.want = null;
      p.q = null;
      return done();
    }
  }
}

/**
 * The game host changes a question while the game runs. Returns the new quiz and the new state.
 * If that question is open, its points, clock, hints and answers follow the change.
 */
export function editQuestion(room: Room, quiz: Quiz, w: Where, raw: unknown, playerId: string, now: number, media: MediaCheck): { quiz: Quiz; play: Play } {
  if (gameHostId(room) !== playerId) throw new RuleError('Only the game host can do that.');
  if (!room.play || (room.play as Play).phase === 'done') throw new RuleError('There is no game to change.');
  const p = structuredClone(room.play as Play), q = p.q, b = quiz.boards[p.board]!;
  if (w.at !== 'fin' && (w.board !== p.board || w.c < 0 || w.c >= b.cols || (w.at === 'tile' && (w.r < 0 || w.r >= b.rows)))) throw new RuleError('This question is not on the board any more.');
  const old = tileAt(quiz, w), ok: MediaCheck = (k, u) => u === old?.m?.u || u === old?.am?.u || media(k, u);
  const t = w.at === 'fin' ? cleanFinal(raw, ok) : w.at === 'ex' ? { ...cleanTile(raw, 0, ok), p: 0 } : cleanTile(raw, w.r, ok);
  if (!written(t)) throw new RuleError('Write a question first.');
  if (needsTeams(t) && !isTeams(room.settings, bigBrainBoard)) throw new RuleError('This type only works in teams.');
  const next = withTile(quiz, w, t);
  if (w.at === 'tile' && !isLive(kindOf(t)) && p.bonus[keyOf(w.board, w.c, w.r)] === 'steal') delete p.bonus[keyOf(w.board, w.c, w.r)];
  if (!old || !q || q.at !== w.at || (w.at !== 'fin' && q.c !== w.c) || (w.at === 'tile' && q.r !== w.r)) return { quiz: next, play: p };

  const kind = kindOf(t), sides = sidesOf(room);
  if (kindOf(old) !== kind) throw new RuleError('The type cannot change while the question is open.');
  expire(p, kindOf(tileOf(room, next, p, q)) === 'team', now);
  // A hint that was not shown yet must not slip into the place of a removed one.
  const was = hintsOf(old), hints = hintsOf(t), same = was.slice(0, q.tips).every((h, i) => h === hints[i]);
  if (hints.length < was.length && !same) q.tips = Math.max(0, q.tips - (was.length - hints.length));
  q.tips = Math.min(q.tips, hints.length);
  if (kind === 'mc' && !q.shown) {
    // With another number of choices the letters may have moved, so everyone chooses again.
    if (old.opts?.length !== t.opts?.length) q.answers = {};
    for (const [id, x] of Object.entries(q.answers)) if (!t.opts?.['ABCDEF'.indexOf(x)]?.trim()) delete q.answers[id];
  }
  if (q.asked && !q.shown && limitOf(room, q, old) !== limitOf(room, q, t)) restartClock(room, q, t);
  // Points that were given already follow the new value and the new right answer. After a steal everything stays.
  const newAnswer = q.shown && ((kind === 'mc' && old.ok !== t.ok) || (kind === 'color' && old.hex !== t.hex));
  if (!q.stole && (newAnswer || old.p !== t.p)) {
    const marks = Object.entries(q.marks);
    for (const [key] of marks) dropMark(p, key);
    if (newAnswer) autoMark(room, p, t, sides);
    else for (const [key, m] of marks) setMark(room, p, t, key, m.side, m.k, !!m.color);
  }
  syncClock(p, now);
  return { quiz: next, play: p };
}

function isFree(room: Room, quiz: Quiz, p: Play, c: number, r: number): boolean {
  const b = quiz.boards[p.board]!;
  return c >= 0 && r >= 0 && c < b.cols && r < b.rows && usable(room, b.cats[c]?.cells[r]) && !p.used[keyOf(p.board, c, r)];
}

/** Someone joined, left or changed teams in the middle of the game. null = nobody is left to play. */
export function afterMembers(before: Room, after: Room, quiz: Quiz, now: number, rng: () => number): Play | null {
  const was = sidesOf(before), sides = sidesOf(after), here = (id: string) => sides.some((s) => s.id === id);
  if (!sides.length) return null;
  const p = structuredClone(before.play as Play), q = p.q;
  if (p.turn && !here(p.turn)) {
    const i = was.findIndex((s) => s.id === p.turn), order = [...was.slice(i + 1), ...was.slice(0, Math.max(0, i))];
    p.turn = order.find((s) => here(s.id))?.id ?? sides[0]!.id;
    if (!q) p.want = null;
    p.spinUntil = 0;
  }
  if (q) {
    q.buzz = q.buzz.filter((b) => here(b.id));
    q.from = Math.min(q.from, q.buzz.length);
    castRoles(q, kindOf(tileOf(after, quiz, p, q)), sides, rng);
    // In the final everyone wins or loses. Someone who came late had no bet.
    if (q.at === 'fin' && q.shown) for (const s of sides) q.marks[s.id] ??= { k: 'w', d: 0, side: s.id };
  }
  syncClock(p, now);
  return p;
}

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
/** Up to four awards for the winner screen. */
export function awards(p: Play, sides: Side[]): { side: string; title: string; note: string }[] {
  const all = [...Object.values(p.log), ...(p.finalLog ? [p.finalLog] : [])], had: Record<string, number> = {};
  const list: [keyof Tally, string, (n: number) => string][] = [
    ['b', 'Fastest finger', (n) => plural(n, 'first buzz', 'first buzzes')], ['w', 'Confidently wrong', (n) => plural(n, 'wrong answer')],
    ['c', 'Color genius', (n) => plural(n, 'color win')], ['st', 'Sticky fingers', (n) => 'stole ' + n], ['r', 'Big brain', (n) => plural(n, 'right answer')],
  ];
  return list.flatMap(([k, title, say]) => {
    const [best] = sides.map((s) => ({ id: s.id, n: all.reduce((sum, l) => sum + (l[s.id]?.[k] ?? 0), 0) })).filter((x) => x.n > 0)
      .sort((x, y) => y.n - x.n || (had[x.id] ?? 0) - (had[y.id] ?? 0));
    if (!best) return [];
    had[best.id] = (had[best.id] ?? 0) + 1;
    return [{ side: best.id, title, note: say(best.n) }];
  }).slice(0, 4);
}
