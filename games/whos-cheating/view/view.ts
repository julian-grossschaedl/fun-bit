// What one person may see of a running game. The only way game data reaches a browser.
// The table of secrets is in docs/games/whos-cheating.md. Everything is listed one by one, nothing is copied as a whole.
import { gameHostId } from '@/core/room/room';
import type { Room } from '@/core/room/types';
import type { QuestionList } from '../questions/list';
import { isCaught, runnerId, seats, voters, type CheatPlay, type Stats } from '../rules/play';

export type TurnView = {
  who: string; question: string; until: number | null;
  /** The right answer, for whoever may know it. */
  right: string | null;
  /** Only the player in the hot seat knows, until the result. */
  peeked: boolean | null;
  answer: string | null; timedOut: boolean;
  voted: string[]; waiting: string[]; myVote: boolean | null;
  result: { votes: Record<string, boolean>; gains: Record<string, number>; correct: boolean; caught: boolean } | null;
};
export type CheatView = {
  phase: CheatPlay['phase']; n: number; turns: number; isGameHost: boolean;
  /** I run the game and do not play. */
  isRunner: boolean;
  seats: { id: string; score: number }[];
  turn: TurnView | null;
  awards: { title: string; note: string; who: string[] }[];
};

export function viewCheat(room: Room, list: QuestionList, viewer: { id: string } | 'tv'): CheatView {
  const p = room.play as CheatPlay, me = viewer === 'tv' ? '' : viewer.id, t = p.turn, shown = p.phase === 'result';
  const isRunner = !!me && runnerId(room) === me, isHot = !!me && t?.who === me;
  return {
    phase: p.phase, n: p.n, turns: p.n + p.queue.length, isGameHost: !!me && gameHostId(room) === me, isRunner,
    seats: seats(room).map((x) => ({ id: x.id, score: p.scores[x.id] ?? 0 })),
    turn: t && {
      who: t.who, question: list.questions[t.question]!.q, until: p.phase === 'answer' ? t.until : null,
      right: shown || isRunner || (isHot && t.peeked) ? list.questions[t.question]!.a : null,
      peeked: shown || isHot ? t.peeked : null,
      answer: p.phase === 'answer' ? null : t.answer, timedOut: t.timedOut,
      voted: Object.keys(t.votes), waiting: p.phase === 'vote' ? voters(room, t).filter((x) => !(x.id in t.votes)).map((x) => x.id) : [],
      myVote: t.votes[me] ?? null,
      result: shown ? { votes: { ...t.votes }, gains: { ...t.gains }, correct: t.correct, caught: isCaught(t) } : null,
    },
    awards: p.phase === 'done' ? awards(room, p) : [],
  };
}

function awards(room: Room, p: CheatPlay): CheatView['awards'] {
  const ids = seats(room).map((x) => x.id), times = (n: number) => (n === 1 ? 'once' : `${n} times`);
  const best = (key: keyof Stats, title: string, note: (n: number) => string) => {
    const top = Math.max(0, ...ids.map((id) => p.stats[id]?.[key] ?? 0));
    return top ? [{ title, note: note(top), who: ids.filter((id) => p.stats[id]?.[key] === top) }] : [];
  };
  return [
    ...best('fooled', 'Best poker face', (n) => `Fooled the others ${times(n)}`),
    ...best('guessed', 'Lie detector', (n) => `Guessed right ${times(n)}`),
    ...best('peeks', 'Serial peeker', (n) => `Peeked ${times(n)}`),
  ];
}
