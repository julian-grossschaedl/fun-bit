// What one person may see of a running game. The only way game data reaches a browser.
// The number is secret for everyone but the clue giver until the team has guessed. Everything is listed one by one.
import { gameHostId } from '@/core/room/room';
import type { Room } from '@/core/room/types';
import { topicsOf, type Topic } from '../topics';
import { get, teamsOf, type Team, type WavePlay } from '../rules/play';

export type WaveView = {
  phase: WavePlay['phase']; n: number;
  /** Which turn of how many, for the bar. */
  round: number; rounds: number;
  /** Points that end the game. 0 = it ends after `rounds`. */
  goal: number;
  isGameHost: boolean;
  /** My team. null for a TV. */
  my: number | null;
  teams: (Team & { score: number; hits: number })[];
  turn: {
    team: number; giver: string; topic: Topic; target: number | null;
    clue: string; pick: number | null; by: string; until: number | null; points: number;
  } | null;
};

export function viewWave(room: Room, content: unknown, viewer: { id: string } | 'tv'): WaveView {
  const p = room.play as WavePlay, me = viewer === 'tv' ? '' : viewer.id, t = p.turn, teams = teamsOf(room), giver = !!me && t?.giver === me, topics = topicsOf(content);
  return {
    phase: p.phase, n: p.n, round: Math.max(0, ...Object.values(p.had)), rounds: Number(get(room, 'rounds')), goal: Number(get(room, 'goal')),
    isGameHost: !!me && gameHostId(room) === me, my: teams.find((x) => x.members.includes(me))?.team ?? null,
    teams: teams.map((x) => ({ team: x.team, name: x.name, members: x.members, score: p.scores[x.team] ?? 0, hits: p.hits[x.team] ?? 0 })),
    turn: t && {
      team: t.team, giver: t.giver, topic: topics[t.topic]!, target: giver || p.phase === 'result' ? t.target : null,
      clue: t.clue, pick: t.pick, by: t.by, until: t.until, points: t.points,
    },
  };
}
