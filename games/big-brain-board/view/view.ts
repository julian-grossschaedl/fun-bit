// What one person may see of a running game. The only way game data reaches a browser.
// Follows the secrets table in docs/handoff/SPEC.md. Everything is listed one by one, nothing is copied as a whole.
import { gameHostId } from '@/core/room/room';
import type { Room } from '@/core/room/types';
import { hintsOf, isLive, kindOf, type FinalTile, type Kind, type Media, type Quiz, type Tile } from '../quiz-file/quiz';
import { awards } from '../rules/apply';
import { bonusOf, canBuzz, cost, finalOn, keyOf, limitOf, maxBet, sidesOf, tileOf, usable, worth, type Bonus, type Mark, type Play } from '../rules/play';

export type SideView = { id: string; name: string; team: number | null; members: string[]; score: number };
export type QuestionView = {
  n: number; at: 'tile' | 'ex' | 'fin'; c: number; r: number; kind: Kind; cat: string;
  /** Points of the tile, doubled by a bonus. For a player in the final: their own bet. */
  points: number;
  bonus: Bonus | ''; asked: boolean; shown: boolean;
  text: string | null; media: Media | null; answerMedia: Media | null; options: string[] | null;
  task: string | null; answer: string | null; right: number | null; hex: string | null;
  hints: string[]; tips: number;
  limit: number; left: number | null; until: number | null; over: boolean; noTime: boolean;
  buzz: { id: string; who: string; n: number; auto: boolean }[]; from: number; canBuzz: string[];
  marks: Record<string, Pick<Mark, 'k' | 'd' | 'side'> & { color: boolean }>;
  /** Whose answer is in: side ids, or player ids for "Everyone types". */
  has: string[];
  /** Answers I may read. */
  answers: Record<string, string>;
  /** Final question: the bets I may know. */
  bets: Record<string, number>;
  /** Right and wrong points per side (and per player for "Everyone types"), for the game host's buttons. */
  worth: Record<string, [plus: number, minus: number]>;
  stole: { by: string; from: string; d: number } | null;
  writers: Record<string, string>; hasClue: string[]; clues: Record<string, string>; given: string[];
  shared: { text: string; by: string } | null;
  duo: Record<string, string[]>; hasWord: string[]; myWord: string;
};
export type PlayView = {
  phase: Play['phase']; board: number; boards: number; finalNext: boolean;
  /** `ex` only for the game host: is there an example question, was it shown. */
  cols: { name: string; ex: '' | 'new' | 'seen'; tiles: { p: number; state: 'open' | 'used' | 'gone' }[] }[];
  free: number;
  sides: SideView[]; my: string; isGameHost: boolean;
  turn: string; spins: number; spinUntil: number; want: { c: number; r: number } | null;
  n: number; q: QuestionView | null;
  bet: { topic: string; has: string[]; mine: number | null; max: number } | null;
  awards: { side: string; title: string; note: string }[];
  /** Used tiles of this board, for "Bring this question back". Only for the game host. */
  used: Record<string, { text: string; points: Record<string, number> }> | null;
  /** The questions of this board, to change them during the game. Only for the game host. */
  edit: { cols: { ex: Tile | null; tiles: Tile[] }[]; last: FinalTile | null } | null;
};

const only = <T,>(from: Record<string, T>, keep: (key: string) => boolean) => Object.fromEntries(Object.entries(from).filter(([k]) => keep(k)));

export function viewGame(room: Room, quiz: Quiz, viewer: { id: string } | 'tv'): PlayView {
  const p = room.play as Play, me = viewer === 'tv' ? '' : viewer.id, host = !!me && gameHostId(room) === me;
  const sides = sidesOf(room), my = sides.find((s) => s.members.includes(me))?.id ?? '', board = quiz.boards[p.board]!;
  // Points in the final would give away the bets, so they stay hidden until the answer is shown.
  const secretFinal = !host && p.q?.at === 'fin' && !p.q.shown ? p.q.marks : {};
  let free = 0;
  const cols = board.cats.slice(0, board.cols).map((cat, c) => ({
    name: cat.name || `Category ${c + 1}`,
    ex: host && usable(room, cat.ex) ? (p.exSeen[`${p.board}-${c}`] ? 'seen' as const : 'new' as const) : '' as const,
    tiles: cat.cells.slice(0, board.rows).map((t, r) => {
      const state = !usable(room, t) ? 'gone' as const : p.used[keyOf(p.board, c, r)] ? 'used' as const : 'open' as const;
      if (state === 'open') free++;
      return { p: state === 'gone' ? 0 : t.p, state };
    }),
  }));
  return {
    phase: p.phase, board: p.board, boards: quiz.boards.length, finalNext: finalOn(room, quiz), cols, free,
    sides: sides.map((s) => ({ ...s, score: (p.scores[s.id] ?? 0) - (secretFinal[s.id]?.d ?? 0) })), my, isGameHost: host,
    turn: p.turn, spins: p.spins, spinUntil: p.spinUntil, want: p.want, n: p.n,
    q: p.q ? viewQuestion(room, quiz, p, me, host, my) : null,
    bet: p.phase === 'bet' ? {
      topic: quiz.last!.topic.trim() || 'A surprise', has: sides.filter((s) => p.bets[s.id] !== undefined).map((s) => s.id),
      mine: my ? p.bets[my] ?? null : null, max: my ? maxBet(room, p, quiz, my) : 0,
    } : null,
    awards: p.phase === 'done' ? awards(p, sides) : [],
    edit: host && p.phase !== 'done' ? { cols: board.cats.slice(0, board.cols).map((cat) => ({ ex: cat.ex ?? null, tiles: cat.cells.slice(0, board.rows) })), last: quiz.last ?? null } : null,
    used: !host ? null : Object.fromEntries(Object.keys(p.used).filter((k) => k.startsWith(p.board + '-')).map((k) => {
      const [, c, r] = k.split('-').map(Number);
      return [k, { text: board.cats[c!]!.cells[r!]!.q, points: Object.fromEntries(Object.entries(p.log[k] ?? {}).filter(([, x]) => x.d).map(([id, x]) => [id, x.d])) }];
    })),
  };
}

function viewQuestion(room: Room, quiz: Quiz, p: Play, me: string, host: boolean, my: string): QuestionView {
  const q = p.q!, t = tileOf(quiz, p, q), kind = kindOf(t), sides = sidesOf(room), all = host || q.shown, seen = host || q.asked;
  const iWrite = !!my && kind === 'pair' && q.writers[my] === me, hints = hintsOf(t);
  const mine = (id: string) => id === my;
  return {
    n: q.n, at: q.at, c: q.c, r: q.r, kind, cat: q.at === 'fin' ? (quiz.last!.topic.trim() || 'Final question') : quiz.boards[p.board]!.cats[q.c]!.name || `Category ${q.c + 1}`,
    points: q.at === 'fin' && !my ? 0 : worth(p, my, t),
    bonus: bonusOf(p), asked: q.asked, shown: q.shown,
    text: seen ? t.q : null, media: seen && t.m ? { k: t.m.k, u: t.m.u, n: '' } : null,
    answerMedia: all && t.am ? { k: t.am.k, u: t.am.u, n: '' } : null,
    options: kind === 'mc' && seen ? t.opts ?? [] : null,
    task: kind === 'pair' && (host || (iWrite && q.asked)) ? t.w || t.q : null,
    answer: all && kind !== 'mc' && kind !== 'color' && kind !== 'match' ? t.a : null,
    right: all && kind === 'mc' ? t.ok ?? 0 : null, hex: all && kind === 'color' ? t.hex ?? null : null,
    hints: host ? hints : q.asked || isLive(kind) ? hints.slice(0, q.tips) : [], tips: q.tips,
    limit: limitOf(room, q, t), left: q.left, until: q.until, over: q.over, noTime: q.noTime,
    buzz: q.buzz.map((b) => ({ id: b.id, who: b.who, n: b.n, auto: !!b.auto })), from: q.from, canBuzz: canBuzz(room, q, t, sides),
    marks: Object.fromEntries(Object.entries(q.marks).filter(([k]) => all || q.at !== 'fin' || mine(k)).map(([k, m]) => [k, { k: m.k, d: m.d, side: m.side, color: !!m.color }])),
    has: Object.keys(q.answers),
    // In word match my teammate's word is secret for me too.
    answers: all ? { ...q.answers } : kind === 'match' ? {} : only(q.answers, kind === 'all' ? (id) => id === me : mine),
    bets: q.at !== 'fin' ? {} : all ? { ...p.bets } : only(p.bets, mine),
    worth: host ? Object.fromEntries(sides.flatMap((s) => [s.id, ...(kind === 'all' ? s.members : [])].map((id) => [id, [worth(p, s.id, t), cost(room, p, s.id, t)]]))) : {},
    stole: q.stole,
    writers: { ...q.writers }, hasClue: Object.keys(q.clues), given: Object.keys(q.given),
    clues: all ? { ...q.clues } : only(q.clues, (id) => mine(id) && (iWrite || !!q.given[id])),
    shared: my && q.shared[my] !== undefined && !all ? { text: q.shared[my]!, by: q.by[my] ?? '' } : null,
    duo: { ...q.duo }, hasWord: Object.keys(q.words), myWord: q.words[me] ?? '',
  };
}
