// The state of a running game and small helpers. Pure, no clock and no randomness of its own.
import { settingValue } from '@/core/game-contract';
import { gameHostId } from '@/core/room/room';
import type { Player, Room } from '@/core/room/types';
import { whosCheating } from '../info';

export const POINTS = { goodGuess: 100, rightAnswer: 100, fooled: 50 };

export type Stats = { fooled: number; guessed: number; peeks: number };
export type Turn = {
  /** Number of this turn. Every button press names it, so a late press never hits the next question. */
  n: number;
  /** Who sits in the hot seat, and which question of the list they got. */
  who: string; question: number;
  /** When the time is over. null = no limit. */
  until: number | null;
  peeked: boolean; answer: string; timedOut: boolean;
  /** true = "they peeked". */
  votes: Record<string, boolean>;
  correct: boolean; gains: Record<string, number>;
};
export type CheatPlay = {
  phase: 'answer' | 'vote' | 'result' | 'done';
  /** Player ids of the turns to come. */
  queue: string[];
  /** Questions not asked yet, shuffled. */
  deck: number[];
  n: number; turn: Turn | null;
  scores: Record<string, number>; stats: Record<string, Stats>;
};

export const get = (room: Pick<Room, 'settings'>, key: string) => settingValue(whosCheating, room.settings, key);
/** The game host while they only run the game. Empty when they play too. */
export const runnerId = (room: Room) => (get(room, 'along') ? '' : gameHostId(room));
/** Everyone who answers and votes. */
export const seats = (room: Room): Player[] => { const runner = runnerId(room); return room.players.filter((p) => p.id !== runner); };
export const voters = (room: Room, turn: Turn): Player[] => seats(room).filter((p) => p.id !== turn.who);

/** Caught = peeked, and more than half of the votes said so. */
export function isCaught(t: Turn): boolean {
  const votes = Object.values(t.votes);
  return t.peeked && votes.filter(Boolean).length * 2 > votes.length;
}

/** Points of a finished turn. Explained in docs/games/whos-cheating.md. */
export function gainsOf(t: Turn): Record<string, number> {
  const votes = Object.entries(t.votes), gains: Record<string, number> = {};
  for (const [id, vote] of votes) gains[id] = vote === t.peeked ? POINTS.goodGuess : 0;
  gains[t.who] = votes.filter(([, v]) => v !== t.peeked).length * POINTS.fooled + (t.correct && !isCaught(t) ? POINTS.rightAnswer : 0);
  return gains;
}
