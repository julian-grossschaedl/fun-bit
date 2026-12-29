// All German texts. Each game brings its own.
import de from '@/core/i18n/de';
import { addWords } from '@/core/i18n/lang';
import quiz from '@/games/big-brain-board/de';
import wave from '@/games/wavelength/de';
import cheat from '@/games/whos-cheating/de';

export const WORDS = { ...de, ...quiz, ...cheat, ...wave };
addWords(WORDS);
