// The quiz format. Same fields as the prototype, so old files still open.
// Used by the board maker (browser) and by the server. Contains no quizzes itself.
import { settingAllowed, type ContentInfo, type Settings } from '@/core/game-contract';
import { TYPES, type MediaKind } from '@/core/media/limits';
import { bigBrainBoard } from '../info';
import { hslOf, type Hsl } from './color';

export type Media = { k: MediaKind; u: string; n: string };
/** One question. Exactly one of first/all/mc/color/pair/team/match is set, or none for a buzzer question. */
export type Tile = {
  q: string; a: string; p: number;
  /** Whoever picked the tile answers first, then the buzzers open for the others. */
  first?: boolean;
  all?: boolean;
  mc?: boolean; opts?: string[]; ok?: number;
  color?: boolean; hex?: string; hsl?: Hsl;
  /** Team clue, with `w` = the task for the writer. */
  pair?: boolean; w?: string;
  /** Every team types. */
  team?: boolean;
  /** Word match. */
  match?: boolean;
  hints?: string[];
  /** Seconds. 0 = no limit, missing = the game setting. */
  time?: number;
  m?: Media;
  /** Shown together with the answer. Secret until then. */
  am?: Media;
};
export type FinalTile = Tile & { topic: string };
export type Category = { name: string; cells: Tile[]; ex?: Tile };
export type Board = { cols: number; rows: number; cats: Category[] };
export type Quiz = { id: string; name: string; boards: Board[]; last?: FinalTile };

export type Kind = 'buzz' | 'first' | 'all' | 'mc' | 'color' | 'pair' | 'team' | 'match';

export const LIMITS = { boards: 5, size: 8, quizName: 24, catName: 18, topic: 24, question: 160, answer: 60, task: 120, option: 40, options: 6, hint: 90, hints: 5, points: 5000 } as const;

export const kindOf = (t: Tile): Kind => (t.match ? 'match' : t.team ? 'team' : t.pair ? 'pair' : t.color ? 'color' : t.mc ? 'mc' : t.all ? 'all' : t.first ? 'first' : 'buzz');
/** Answered out loud, one side after the other, with buzzers. */
export const isLive = (k: Kind) => k === 'buzz' || k === 'first';
export const needsTeams = (t: Tile) => !!(t.pair || t.team || t.match);
export const written = (t: Tile | undefined): boolean => !!t?.q.trim();
export const hintsOf = (t: Tile) => (t.hints ?? []).filter((h) => h.trim());

/** What is still missing in a written question, in words. Empty = ready to play. It can be played anyway. */
export function problemOf(t: Tile): string {
  if (!written(t)) return '';
  const kind = kindOf(t);
  if (kind === 'mc') {
    const full = (t.opts ?? []).filter((o) => o.trim()).length;
    if (full < 2) return 'Write at least two choices.';
    return t.opts?.[t.ok ?? 0]?.trim() ? '' : 'The right choice is still empty.';
  }
  if (kind === 'pair' && !t.w?.trim()) return 'The writer has no task yet.';
  return kind === 'color' || kind === 'match' || t.a.trim() || t.am ? '' : 'There is no answer yet.';
}

export const newTile = (row: number): Tile => ({ q: '', a: '', p: (row + 1) * 100 });
export const newExample = (): Tile => ({ q: '', a: '', p: 0 });
export const newFinal = (): FinalTile => ({ topic: '', q: '', a: '', p: 0, all: true });

/** Fills in missing columns and rows. Removed ones stay in the quiz, so making a board bigger again brings them back. */
export function fit(b: Board): Board {
  const cats = Array.from({ length: Math.max(b.cols, b.cats.length) }, (_, c) => {
    const cat = b.cats[c] ?? { name: '', cells: [] };
    return { ...cat, cells: Array.from({ length: Math.max(b.rows, cat.cells.length) }, (_, r) => cat.cells[r] ?? newTile(r)) };
  });
  return { ...b, cats };
}
export const newBoard = (): Board => fit({ cols: 5, rows: 5, cats: [] });
export const newId = () => 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const newQuiz = (): Quiz => ({ id: newId(), name: '', boards: [newBoard()] });

/** Tiles that are part of the board right now. */
export const tilesOf = (b: Board): Tile[] => b.cats.slice(0, b.cols).flatMap((c) => c.cells.slice(0, b.rows));

/** What everyone in the lobby may know. No questions, no answers. */
export function infoOf(q: Quiz): ContentInfo {
  const boards = q.boards.map((b) => tilesOf(b).filter(written)), hasFinal = written(q.last);
  return {
    id: q.id, name: q.name.trim() || 'Untitled quiz', boards: boards.length, hasFinal,
    questions: boards.reduce((n, t) => n + t.length, 0) + (hasFinal ? 1 : 0),
    teamBoards: boards.flatMap((t, i) => (t.some(needsTeams) ? [i + 1] : [])),
  };
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const int = (v: unknown, min: number, max: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : or);

/** Decides if a media address is fine. The server and the file import allow different ones. */
export type MediaCheck = (kind: MediaKind, url: string) => boolean;
export const isExampleArt = (url: string) => /^\/art\/[a-z0-9]+\.png$/.test(url);
/** For files and this device: media sits inside the quiz as a data URL of a type we can play. */
export const isEmbedded: MediaCheck = (kind, url) => isExampleArt(url) || TYPES[kind].some((t) => url.startsWith(`data:${t};base64,`));

export function cleanTile(x: unknown, row: number, media: MediaCheck): Tile {
  const t = isObject(x) ? x : {};
  const out: Tile = { q: str(t.q, LIMITS.question), a: str(t.a, LIMITS.answer), p: int(t.p, 0, LIMITS.points, (row + 1) * 100) };
  if (t.match) out.match = true;
  else if (t.team) out.team = true;
  else if (t.pair) { out.pair = true; out.w = str(t.w, LIMITS.task); }
  else if (t.color && typeof t.hex === 'string' && /^#[0-9A-F]{6}$/i.test(t.hex)) { out.color = true; out.hex = t.hex.toUpperCase(); out.hsl = hslOf(out.hex); }
  else if (t.mc && Array.isArray(t.opts)) {
    out.mc = true;
    out.opts = t.opts.slice(0, LIMITS.options).map((o) => str(o, LIMITS.option));
    while (out.opts.length < 2) out.opts.push('');
    out.ok = int(t.ok, 0, out.opts.length - 1, 0);
  } else if (t.all) out.all = true;
  else if (t.first) out.first = true;
  if (Array.isArray(t.hints)) out.hints = t.hints.slice(0, LIMITS.hints).map((h) => str(h, LIMITS.hint));
  if (t.time !== undefined) out.time = int(t.time, 0, 600, 30);
  for (const key of ['m', 'am'] as const) {
    const from = t[key];
    if (!isObject(from)) continue;
    const { k, u } = from;
    if ((k === 'pic' || k === 'snd' || k === 'vid') && typeof u === 'string' && media(k, u)) out[key] = { k, u, n: str(from.n, 80) };
  }
  return out;
}

/** The final question: only types that everyone answers at once. */
export function cleanFinal(x: unknown, media: MediaCheck): FinalTile {
  const { first: _f, pair: _p, w: _w, team: _t, match: _m, ...last } = cleanTile(x, 0, media);
  if (!last.mc && !last.color) last.all = true;
  return { ...last, p: 0, topic: str(isObject(x) ? x.topic : '', LIMITS.topic) };
}

/** Takes over only what a quiz can hold, so a broken or strange file cannot mess up the game. null = not a quiz. */
export function cleanQuiz(x: unknown, media: MediaCheck): Quiz | null {
  if (!isObject(x) || !Array.isArray(x.boards) || !x.boards.length) return null;
  const boards = x.boards.slice(0, LIMITS.boards).map((b: unknown) => {
    const from = isObject(b) ? b : {};
    const cats = (Array.isArray(from.cats) ? from.cats : []).slice(0, LIMITS.size).map((c: unknown): Category => {
      const cat = isObject(c) ? c : {};
      return {
        name: str(cat.name, LIMITS.catName),
        cells: (Array.isArray(cat.cells) ? cat.cells : []).slice(0, LIMITS.size).map((t: unknown, r: number) => cleanTile(t, r, media)),
        ...(isObject(cat.ex) ? { ex: { ...cleanTile(cat.ex, 0, media), p: 0 } } : {}),
      };
    });
    return fit({ cols: int(from.cols, 1, LIMITS.size, 5), rows: int(from.rows, 1, LIMITS.size, 5), cats });
  });
  const quiz: Quiz = { id: str(x.id, 40) || newId(), name: str(x.name, LIMITS.quizName), boards };
  if (isObject(x.last)) {
    quiz.last = cleanFinal(x.last, media);
  }
  return quiz;
}

/** One question of a quiz. `r` does not matter for examples, `board` and `c` not for the final question. */
export type Where = { at: 'tile' | 'ex' | 'fin'; board: number; c: number; r: number };
export function tileAt(q: Quiz, w: Where): Tile | undefined {
  if (w.at === 'fin') return q.last;
  const cat = q.boards[w.board]?.cats[w.c];
  return w.at === 'ex' ? cat?.ex : cat?.cells[w.r];
}
/** The same quiz with one question replaced. */
export function withTile(q: Quiz, w: Where, t: Tile): Quiz {
  if (w.at === 'fin') return { ...q, last: t as FinalTile };
  return { ...q, boards: q.boards.map((b, i) => (i !== w.board ? b : { ...b, cats: b.cats.map((cat, c) => (c !== w.c ? cat : w.at === 'ex' ? { ...cat, ex: t } : { ...cat, cells: cat.cells.map((x, r) => (r === w.r ? t : x)) })) })) };
}

/** Two questions of one column trade places. The points stay with the row: the 200 question becomes the 300 question. */
export function swapTiles(b: Board, c: number, from: number, to: number): Board {
  const swap = (cells: Tile[]) => {
    const x = cells[from], y = cells[to];
    return x && y ? cells.map((t, r) => (r === from ? { ...y, p: x.p } : r === to ? { ...x, p: y.p } : t)) : cells;
  };
  return { ...b, cats: b.cats.map((cat, i) => (i === c ? { ...cat, cells: swap(cat.cells) } : cat)) };
}

/** Every question in the quiz, hidden rows and examples included, changed by `fn`. */
export function mapTiles(q: Quiz, fn: (t: Tile) => Tile): Quiz {
  return {
    ...q,
    boards: q.boards.map((b) => ({ ...b, cats: b.cats.map((c) => ({ ...c, cells: c.cells.map(fn), ...(c.ex ? { ex: fn(c.ex) } : {}) })) })),
    ...(q.last ? { last: { ...fn(q.last), topic: q.last.topic } } : {}),
  };
}

/** Every picture, sound and video in the quiz, of questions and answers, changed by `fn`. */
export const mapMedia = (q: Quiz, fn: (m: Media) => Media): Quiz => mapTiles(q, (t) => ({ ...t, ...(t.m ? { m: fn(t.m) } : {}), ...(t.am ? { am: fn(t.am) } : {}) }));

/** Text of a .json file with one or more quizzes. */
export const toFile = (quizzes: Quiz[], settings?: Settings) => JSON.stringify({ app: 'Fun Bit', version: 1, quizzes, ...(settings ? { settings } : {}) }, null, 1);

export type OpenedFile = { quizzes: Quiz[]; settings: Settings; lostMedia: number };

/** Reads a .json file. null = this is not a Fun Bit file. */
export function fromFile(text: string): OpenedFile | null {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return null; }
  if (!isObject(data)) return null;
  let lostMedia = 0;
  const media: MediaCheck = (k, u) => isEmbedded(k, u) || (lostMedia++, false);
  const list: unknown[] = Array.isArray(data.quizzes) ? data.quizzes : [data.quiz ?? data];
  // New ids: opening a file never replaces a saved quiz.
  const quizzes = list.slice(0, 50).flatMap((x) => { const q = cleanQuiz(x, media); return q ? [{ ...q, id: newId() }] : []; });
  if (!quizzes.length) return null;
  const settings: Settings = {};
  if (isObject(data.settings)) for (const def of bigBrainBoard.settings) {
    const v = data.settings[def.key];
    if (def.type !== 'player' && (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') && settingAllowed(def, v)) settings[def.key] = v;
  }
  return { quizzes, settings, lostMedia };
}
