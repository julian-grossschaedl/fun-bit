// Every game in the lobby. Safe for the browser.
import type { GameInfo } from '@/core/game-contract';
import { bigBrainBoard } from './big-brain-board/info';
import { wavelength } from './wavelength/info';
import { whosCheating } from './whos-cheating/info';

export const GAMES: [GameInfo, ...GameInfo[]] = [bigBrainBoard, whosCheating, wavelength];
export const findGame = (id: string) => GAMES.find((g) => g.id === id);
