import type { GameInfo } from '../game-contract';
import { t } from '../i18n/lang';

/** Names from the game are translated. A name somebody typed stays as it is, even if it is a word we know. */
export const teamLabel = (game: GameInfo, name: string) => (game.teamNames.includes(name) ? t(name) : name);
