// Server side of the registry. Never import this from a component: it can reach questions and answers.
import type { ContentInfo } from '@/core/game-contract';
import { isStoredMedia } from '@/core/media/store';
import type { GameRules, RoomContext } from '@/core/room/types';
import { cleanQuiz, infoOf, isExampleArt, type MediaCheck, type Quiz } from './big-brain-board/quiz-file/quiz';
import samples from './big-brain-board/quiz-file/samples.json';
import { afterMembers, applyGame, newPlay } from './big-brain-board/rules/apply';
import { viewGame } from './big-brain-board/view/view';
import { findGame } from './registry';

/** The quiz of a new room, until its host picks another one. */
export const stockQuiz = cleanQuiz(samples[0], (_, url) => isExampleArt(url)) as Quiz;
export const stockInfo: ContentInfo = infoOf(stockQuiz);

export const mediaOk: MediaCheck = (kind, url) => isExampleArt(url) || isStoredMedia(kind, url);
/** Checks a quiz from a browser. Its media must already be uploaded. null = not a quiz. */
export const checkQuiz = (x: unknown): Quiz | null => cleanQuiz(x, mediaOk);

const RULES: Record<string, GameRules> = {
  quiz: {
    create: (room, quiz, rng) => newPlay(room, quiz as Quiz, rng),
    apply: (room, quiz, action, playerId, now, rng) => applyGame(room, quiz as Quiz, action, playerId, now, rng),
    members: (before, after, quiz, now, rng) => afterMembers(before, after, quiz as Quiz, now, rng),
    view: (room, quiz, viewer) => viewGame(room, quiz as Quiz, viewer),
  },
};

export const roomContext = (rng: () => number, content: unknown, away: string[] = []): RoomContext => ({ game: findGame, rules: (id) => RULES[id], rng, content, away });
