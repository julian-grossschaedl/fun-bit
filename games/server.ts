// Server side of the registry. Never import this from a component: it can reach questions and answers.
import type { ContentInfo } from '@/core/game-contract';
import { isStoredMedia } from '@/core/media/store';
import type { GameRules, RoomContext } from '@/core/room/types';
import { cleanQuiz, infoOf, isExampleArt, type MediaCheck, type Quiz } from './big-brain-board/quiz-file/quiz';
import samples from './big-brain-board/quiz-file/samples.json';
import { afterMembers, applyGame, newPlay } from './big-brain-board/rules/apply';
import { viewGame } from './big-brain-board/view/view';
import { findGame } from './registry';
import { applyWave, newWave, waveMembers } from './wavelength/rules/apply';
import { parseTopics, TOPICS, topicsOf } from './wavelength/topics';
import { viewWave } from './wavelength/view/view';
import { EXAMPLES, EXAMPLES_DE } from './whos-cheating/questions/examples';
import { listInfo, listOf, type QuestionList } from './whos-cheating/questions/list';
import { applyCheat, cheatMembers, newCheat } from './whos-cheating/rules/apply';
import { viewCheat } from './whos-cheating/view/view';

/** The quiz of a new room, until its host picks another one. */
export const stockQuiz = cleanQuiz(samples[0], (_, url) => isExampleArt(url)) as Quiz;
export const stockInfo: ContentInfo = infoOf(stockQuiz);

export const mediaOk: MediaCheck = (kind, url) => isExampleArt(url) || isStoredMedia(kind, url);
const exampleList = listOf(EXAMPLES), germanList = listOf(EXAMPLES_DE);
const topicInfo = (id: 'topics' | 'own-topics', n: number): ContentInfo => ({ id, name: 'Topics', boards: 0, questions: n, teamBoards: [], hasFinal: false });
/** What a game is played with until its host brings something else. */
export function stockOf(game: string): Checked {
  if (game === 'cheat') return { content: exampleList, info: listInfo(exampleList, 'examples') };
  // No content = the topics that come with the game.
  if (game === 'wave') return { content: null, info: topicInfo('topics', TOPICS.length) };
  return { content: stockQuiz, info: stockInfo };
}

/** Checks a quiz from a browser. Its media must already be uploaded. null = not a quiz. */
export const checkQuiz = (x: unknown): Quiz | null => cleanQuiz(x, mediaOk);

type Checked = { content: unknown; info: ContentInfo };
/** The same for any game. An empty question list means: back to the examples, in the language of the host. */
export function checkContent(game: string, x: unknown): Checked | null {
  // Text on its way while the host picks another game must not end up there.
  const from = (x as { game?: unknown } | null)?.game;
  if (typeof from === 'string' && from !== game) return null;
  if (game === 'cheat') {
    const text = (x as { text?: unknown } | null)?.text;
    if (typeof text !== 'string') return null;
    if (!text.trim()) return (x as { lang?: unknown }).lang === 'de' ? { content: germanList, info: listInfo(germanList, 'examples-de') } : stockOf(game);
    const list = listOf(text);
    return { content: list, info: listInfo(list) };
  }
  if (game === 'wave') {
    const text = (x as { text?: unknown } | null)?.text;
    if (typeof text !== 'string') return null;
    if (!text.trim()) return stockOf(game);
    const { topics } = parseTopics(text);
    return { content: { topics }, info: topicInfo('own-topics', topics.length) };
  }
  const quiz = checkQuiz(x);
  return quiz && { content: quiz, info: infoOf(quiz) };
}

const RULES: Record<string, GameRules> = {
  quiz: {
    create: (room, quiz, rng) => newPlay(room, quiz as Quiz, rng),
    apply: (room, quiz, action, playerId, now, rng) => applyGame(room, quiz as Quiz, action, playerId, now, rng),
    members: (before, after, quiz, now, rng) => afterMembers(before, after, quiz as Quiz, now, rng),
    view: (room, quiz, viewer) => viewGame(room, quiz as Quiz, viewer),
  },
  cheat: {
    create: (room, list, rng) => newCheat(room, list as QuestionList, rng),
    apply: (room, list, action, playerId, now, rng) => applyCheat(room, list as QuestionList, action, playerId, now, rng),
    members: (before, after, _, now) => cheatMembers(before, after, now),
    view: (room, list, viewer) => viewCheat(room, list as QuestionList, viewer),
  },
  wave: {
    create: (room, own, rng) => newWave(room, topicsOf(own), rng),
    apply: (room, own, action, playerId, now, rng) => applyWave(room, topicsOf(own), action, playerId, now, rng),
    members: (_, after, own, now, rng) => waveMembers(after, topicsOf(own), now, rng),
    view: (room, own, viewer) => viewWave(room, own, viewer),
  },
};

export const roomContext = (rng: () => number, content: unknown, away: string[] = []): RoomContext => ({ game: findGame, rules: (id) => RULES[id], stock: (id) => stockOf(id).info, rng, content, away });
