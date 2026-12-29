// The questions of one party, as the server stores them.
import type { ContentInfo } from '@/core/game-contract';
import { parseQuestions, type Question } from './parse';

export type QuestionList = { questions: Question[] };
export const listOf = (text: string): QuestionList => ({ questions: parseQuestions(text).questions });
/** What the lobby may show: a name and a number, never a question. */
export const listInfo = (list: QuestionList, example: '' | 'examples' | 'examples-de' = ''): ContentInfo =>
  ({ id: example || 'own', name: example ? 'Example questions' : 'Your questions', boards: 0, questions: list.questions.length, teamBoards: [], hasFinal: false });
