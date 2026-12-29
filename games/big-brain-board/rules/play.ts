// The state of a running game and small helpers. Pure, no clock and no randomness of its own.
import { settingValue } from '@/core/game-contract';
import { gameHostId, isTeams, teamCount, teamIndex, teamNames } from '@/core/room/room';
import type { Room } from '@/core/room/types';
import { bigBrainBoard } from '../info';
import { isLive, kindOf, needsTeams, written, type Board, type Quiz, type Tile } from '../quiz-file/quiz';

export type Bonus = 'x2' | 'steal' | 'safe';
/** What one question did to one side: points, right, wrong, first buzz, color wins, stolen points. */
export type Tally = { d: number; r: number; w: number; b: number; c: number; st: number };
export type Mark = { k: 'r' | 'w'; d: number; side: string; steal?: true; color?: true };
export type Buzz = { id: string; who: string; n: number; auto?: true };

export type Question = {
  /** Number of this question in the game. Every button press names it, so a late press never hits the next question. */
  n: number;
  at: 'tile' | 'ex' | 'fin'; c: number; r: number;
  asked: boolean; shown: boolean;
  /** Hints shown so far. */
  tips: number;
  buzz: Buzz[];
  /** Buzzes before this index no longer block anyone (buzzers were reopened). */
  from: number;
  /** Key: side id, or "b0", "b1"... for one buzz. */
  marks: Record<string, Mark>;
  /** Key: side id. For "Everyone types" the player id, so everyone on a team has their own answer. */
  answers: Record<string, string>;
  /** Milliseconds left while the clock stands still, and the moment it ends while it runs. Both null = no clock. */
  left: number | null; until: number | null;
  over: boolean;
  /** When the time ran out. Answers that were on their way still count for a moment. */
  endedAt: number | null;
  noTime: boolean;
  stole: { by: string; from: string; d: number } | null;
  /** Team clue. */
  writers: Record<string, string>; clues: Record<string, string>; given: Record<string, true>;
  /** Every team types: the text and who typed last. */
  shared: Record<string, string>; by: Record<string, string>;
  /** Word match: two player ids per side, and the word of each player. */
  duo: Record<string, string[]>; words: Record<string, string>;
};

export type Play = {
  board: number;
  /** Key "board-column-row". */
  used: Record<string, true>; log: Record<string, Record<string, Tally>>; bonus: Record<string, Bonus>; exSeen: Record<string, true>;
  scores: Record<string, number>;
  /** Side that picks. Empty until "Who starts?". */
  turn: string;
  /** How often "Who starts?" was pressed, and until when the highlight hops. */
  spins: number; spinUntil: number;
  want: { c: number; r: number } | null;
  /** Questions opened so far. */
  n: number;
  q: Question | null;
  phase: 'board' | 'bet' | 'done';
  bets: Record<string, number>;
  finalLog: Record<string, Tally> | null;
};

export type Side = { id: string; name: string; team: number | null; members: string[] };

export const get = (room: Pick<Room, 'settings'>, key: string) => settingValue(bigBrainBoard, room.settings, key);

/** Everyone who can score, in score bar order: teams with members, or single players. Never the game host. */
export function sidesOf(room: Room): Side[] {
  const host = gameHostId(room), crew = room.players.filter((p) => p.id !== host);
  if (!isTeams(room.settings, bigBrainBoard)) return crew.map((p) => ({ id: p.id, name: p.name, team: null, members: [p.id] }));
  const count = teamCount(room.settings, bigBrainBoard);
  return teamNames(room, bigBrainBoard).slice(0, count)
    .map((name, i) => ({ id: 't' + i, name, team: i, members: crew.filter((p) => teamIndex(room.teamOf, p.id, count) === i).map((p) => p.id) }))
    .filter((s) => s.members.length);
}

/** Written, and playable in this mode. Team questions need teams. */
export const usable = (room: Room, t: Tile | undefined): t is Tile => written(t) && (!needsTeams(t!) || isTeams(room.settings, bigBrainBoard));
export const keyOf = (board: number, c: number, r: number) => `${board}-${c}-${r}`;

export function eachTile(b: Board, fn: (t: Tile, c: number, r: number) => void) {
  b.cats.slice(0, b.cols).forEach((cat, c) => cat.cells.slice(0, b.rows).forEach((t, r) => fn(t, c, r)));
}

/** The question as it is played. In the final a team has one bet, so "Everyone types" becomes one answer per team. */
export function tileOf(room: Room, quiz: Quiz, play: Play, q: Pick<Question, 'at' | 'c' | 'r'>): Tile {
  if (q.at === 'fin') return quiz.last!.all && isTeams(room.settings, bigBrainBoard) ? { ...quiz.last!, all: undefined, team: true } : quiz.last!;
  const cat = quiz.boards[play.board]!.cats[q.c]!;
  return q.at === 'ex' ? cat.ex! : cat.cells[q.r]!;
}

export const bonusOf = (play: Play): Bonus | '' => (play.q?.at === 'tile' && play.bonus[keyOf(play.board, play.q.c, play.q.r)]) || '';
export const finalOn = (room: Room, quiz: Quiz) => !!get(room, 'final') && usable(room, quiz.last);

/** Seconds for this question. 0 = no clock. */
export const limitOf = (room: Room, q: Question, t: Tile) => (q.noTime ? 0 : t.time ?? Number(get(room, 'time')));

/** The side that buzzed and waits to be marked. */
export function current(q: Question): Buzz | null {
  const b = q.buzz.at(-1);
  return b && !q.marks['b' + b.n] ? b : null;
}

/** Sides that may buzz, apart from someone answering right now. */
export function canBuzz(room: Room, q: Question, t: Tile, sides: Side[]): string[] {
  if (!isLive(kindOf(t)) || q.shown || q.over || current(q)?.auto) return [];
  if (get(room, 'spam') === 'free') return sides.map((s) => s.id);
  const since = q.buzz.slice(q.from);
  return sides.filter((s) => !since.some((b) => b.id === s.id)).map((s) => s.id);
}

/** What a right answer is worth for this side. */
export function worth(play: Play, side: string, t: Tile): number {
  if (play.q?.at === 'ex') return 0;
  if (play.q?.at === 'fin') return play.bets[side] ?? 0;
  return t.p * (bonusOf(play) === 'x2' ? 2 : 1);
}

/** What a wrong answer costs, before "Scores below 0" is looked at. */
export function cost(room: Room, play: Play, side: string, t: Tile): number {
  const full = worth(play, side, t), rule = play.q?.at === 'fin' ? 'full' : get(room, 'minus');
  return rule === 'none' || bonusOf(play) === 'safe' ? 0 : rule === 'half' ? Math.round(full / 2) : full;
}

/** Highest bet: your score, or the most valuable tile, so nobody is out of the race. */
export function maxBet(room: Room, play: Play, quiz: Quiz, side: string): number {
  let top = Math.max(0, play.scores[side] ?? 0);
  for (const b of quiz.boards) eachTile(b, (t) => { if (usable(room, t)) top = Math.max(top, t.p); });
  return top;
}

/** "The Pizza!" and "pizza" are the same word. For anything trickier the game host has the last word. */
export const wordOf = (t: string) => t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\u00df/g, 'ss').trim()
  .replace(/^(the|a|an|der|die|das|den|ein|eine|einen)\s+/, '').replace(/[^\p{L}\p{N}]/gu, '');

/** How long "Who starts?" hops, and which side is lit after `ms`. The same on every screen. */
export const spinMs = (sides: number) => { let ms = 0; for (let i = 0; i < sides * 4; i++) ms += 70 + i * 14; return ms; };
export function spinAt(sides: string[], winner: string, ms: number): string {
  let i = 0, t = 0;
  while (i < sides.length * 4 - 1 && (t += 70 + i * 14) <= ms) i++;
  return sides[(sides.indexOf(winner) + 1 + i) % sides.length] ?? winner;
}
