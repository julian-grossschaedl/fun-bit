// Checks everything that comes from a browser. Nothing here is trusted.
import { ART } from '../ui/avatar-data';
import { CODE_LENGTH, NAME_MAX, RuleError, TEAM_NAME_MAX, type Look, type RoomAction } from './types';

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isId = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 64;

export function parseCode(x: string): string | null {
  const code = x.toUpperCase();
  return code.length === CODE_LENGTH && /^[A-Z0-9]+$/.test(code) ? code : null;
}

/** Control and invisible characters could break the layout for everyone. The last step drops half an emoji. */
const cleanName = (x: string, max: number) => x.replace(/\s+/g, ' ').replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, max).replace(/[\uD800-\uDBFF]$/, '').trim();

export function parseProfile(x: unknown): { name: string; look: Look } {
  if (!isObject(x) || typeof x.name !== 'string') throw new RuleError('Please type a name.');
  const name = cleanName(x.name, NAME_MAX);
  if (!name) throw new RuleError('Please type a name.');
  const parts = [ART.bodies, ART.colors, ART.faces, ART.hats], look = x.look;
  if (!Array.isArray(look) || look.length !== 4 || !look.every((k, i) => typeof k === 'string' && Object.hasOwn(parts[i]!, k))) {
    throw new RuleError('That avatar does not exist.');
  }
  return { name, look: look as Look };
}

export function parseAction(x: unknown): RoomAction {
  if (isObject(x)) switch (x.type) {
    case 'ready':
      if (typeof x.ready === 'boolean') return { type: 'ready', ready: x.ready };
      break;
    case 'pick':
      if (isId(x.game)) return { type: 'pick', game: x.game };
      break;
    case 'set':
      if (isId(x.key) && (typeof x.value === 'boolean' || typeof x.value === 'number' || isId(x.value))) return { type: 'set', key: x.key, value: x.value };
      break;
    case 'team':
      if (isId(x.player) && typeof x.team === 'number' && Number.isInteger(x.team) && x.team >= 0) return { type: 'team', player: x.player, team: x.team };
      break;
    case 'nameTeam':
      if (typeof x.name === 'string' && typeof x.team === 'number' && Number.isInteger(x.team) && x.team >= 0) return { type: 'nameTeam', team: x.team, name: cleanName(x.name, TEAM_NAME_MAX) };
      break;
    case 'kick':
      if (isId(x.player)) return { type: 'kick', player: x.player };
      break;
    case 'resetSettings': case 'shuffle': case 'leave': case 'start': case 'backToLobby': case 'claim':
      return { type: x.type };
    case 'game': // the rules of the game check what is inside
      return { type: 'game', action: x.action };
  }
  throw new RuleError('That did not work.');
}
