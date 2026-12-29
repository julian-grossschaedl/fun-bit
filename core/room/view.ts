import type { ContentInfo, Settings } from '../game-contract';
import { gameHostId } from './room';
import type { Player, Room, RoomContext } from './types';

export type RoomView = {
  code: string;
  version: number;
  /** Server time, for countdowns. */
  now: number;
  /** My player id. Empty for a TV. */
  me: string;
  hostId: string;
  gameHost: string;
  players: Player[];
  game: string;
  settings: Settings;
  teamOf: Record<string, number>;
  /** Only the names people chose. Use `teamNames()` for all of them. */
  teamNames: Record<string, string>;
  content: ContentInfo;
  /** True until the host picks a quiz of their own. */
  isStock: boolean;
  startAt: number | null;
  /** Address other devices can open, e.g. http://192.168.1.20:3000 */
  origin: string;
  /** The running game as this person may see it. null = lobby. The game itself knows the type. */
  play: unknown;
};

/**
 * The only way room data reaches a browser.
 * Fields are listed one by one on purpose, so a new secret in Room never slips through.
 */
export function viewRoom(room: Room, viewer: { id: string } | 'tv', now: number, origin: string, ctx: RoomContext): RoomView {
  const me = viewer === 'tv' ? '' : viewer.id;
  return {
    code: room.code, version: room.version, now, me, origin,
    hostId: room.hostId, gameHost: gameHostId(room),
    players: room.players.map((p) => ({ id: p.id, name: p.name, look: p.look, ready: p.ready })),
    game: room.game, settings: room.settings, teamOf: room.teamOf, teamNames: room.teamNames ?? {},
    content: room.content, isStock: !room.contentRef,
    startAt: room.startAt, play: room.play ? ctx.rules(room.game)?.view(room, ctx.content, viewer) ?? null : null,
  };
}
