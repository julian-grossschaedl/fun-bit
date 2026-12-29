// The state of a running game and small helpers. Pure, no clock and no randomness of its own.
import { settingValue } from '@/core/game-contract';
import { teamCount, teamIndex } from '@/core/room/room';
import type { Room } from '@/core/room/types';
import { wavelength } from '../info';

export const TOP = 10;
export const MAX_CLUE = 24;
/** Exactly right: 3 points. One next to it: 1 point. */
export const pointsFor = (target: number, pick: number | null) => (pick === null ? 0 : pick === target ? 3 : Math.abs(pick - target) === 1 ? 1 : 0);

export type Turn = {
  /** Number of this turn. Every button press names it, so a late press never hits the next turn. */
  n: number;
  team: number;
  /** Who sees the number and writes the clue. */
  giver: string;
  /** The secret number, 0 to 10, and which topic of the list. */
  target: number; topic: number;
  /** The clue giver may ask for another topic once. */
  swapped: boolean;
  clue: string;
  /** What the team points at right now, and who chose it last. */
  pick: number | null; by: string;
  /** When the time for this phase is over. null = no limit. */
  until: number | null;
  points: number;
};
export type WavePlay = {
  phase: 'clue' | 'guess' | 'result' | 'done';
  n: number; turn: Turn | null;
  /** Turns every team had, points, and exact guesses. Key: team index. */
  had: Record<number, number>; scores: Record<number, number>; hits: Record<number, number>;
  /** How often each player gave the clue, so that everyone gets their turn. */
  gave: Record<string, number>;
  /** Topics not used yet, shuffled. */
  deck: number[];
};

export const get = (room: Pick<Room, 'settings'>, key: string) => settingValue(wavelength, room.settings, key);

export type Team = { team: number; name: string; members: string[] };
/** Every team with somebody on it. */
export function teamsOf(room: Room): Team[] {
  const count = teamCount(room.settings, wavelength);
  return wavelength.teamNames.slice(0, count).map((name, team) => ({ team, name, members: room.players.filter((p) => teamIndex(room.teamOf, p.id, count) === team).map((p) => p.id) })).filter((x) => x.members.length);
}

const NUMBERS = new Set('zero one two three four five six seven eight nine ten null eins ein zwei drei vier fünf sechs sieben acht neun zehn'.split(' '));
/** Why this clue is not allowed. Empty = fine. The screen uses it as well. */
export function clueProblem(text: string): string {
  const clue = text.trim();
  if (/\s/.test(clue)) return 'Only one word!';
  if (/\p{N}/u.test(clue) || NUMBERS.has(clue.toLowerCase())) return 'No numbers in the clue!';
  return '';
}
