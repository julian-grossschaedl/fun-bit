import type { ContentInfo, GameInfo, SettingValue, Settings } from '../game-contract';

export const MAX_PLAYERS = 12;
export const NAME_MAX = 12;
export const TEAM_NAME_MAX = 16;
export const CODE_LENGTH = 5;
export const ROOM_TTL_MS = 12 * 60 * 60 * 1000;
export const COUNTDOWN_MS = 2400;

/** [body, color, face, hat] */
export type Look = [string, string, string, string];

export type Player = { id: string; name: string; look: Look; ready: boolean };

export type Room = {
  code: string;
  /** Goes up by one with every change, so a client can ignore an older view. */
  version: number;
  createdAt: number;
  updatedAt: number;
  hostId: string;
  players: Player[];
  game: string;
  settings: Settings;
  /** Name and size of the quiz. The questions are stored apart, see `contentRef`. */
  content: ContentInfo;
  /** Where the store keeps the full quiz. Empty = the example every new room starts with. */
  contentRef: string;
  /** The version before the last change in a running game. Kept a little, because someone may be reading it right now. */
  contentOld?: string;
  /** What the other games had when the host switched to this one, so switching back loses nothing. Key: game id. */
  shelf?: Record<string, { content: ContentInfo; contentRef: string }>;
  /** Player id -> team index. */
  teamOf: Record<string, number>;
  /** Names people gave to teams. Key: team index. The others have the name from the game. */
  teamNames?: Record<string, string>;
  /** Timestamp at which the countdown ends and the game screen opens. null = in the lobby. */
  startAt: number | null;
  /** State of the running game. Only the rules of that game know what is inside. */
  play: unknown;
};

export type RoomAction =
  | { type: 'ready'; ready: boolean }
  | { type: 'pick'; game: string }
  | { type: 'set'; key: string; value: SettingValue }
  | { type: 'resetSettings' }
  | { type: 'team'; player: string; team: number }
  /** An empty name brings back the name from the game. */
  | { type: 'nameTeam'; team: number; name: string }
  | { type: 'shuffle' }
  | { type: 'kick'; player: string }
  | { type: 'leave' }
  | { type: 'start' }
  | { type: 'backToLobby' }
  /** Take over from a host who lost the connection. */
  | { type: 'claim' }
  | { type: 'game'; action: unknown };

/** What a game has to provide on the server. All pure. `content` is the full quiz. */
export type GameRules = {
  /** `room.startAt` is already set: that is when the game screen opens. */
  create: (room: Room, content: unknown, rng: () => number) => unknown;
  /**
   * Returns the same `play` object when the action changes nothing.
   * `quiet`: a secret action. The version stays the same and only people whose view changed hear about it.
   */
  apply: (room: Room, content: unknown, action: unknown, playerId: string, now: number, rng: () => number) => { play: unknown; teamOf?: Record<string, number>; quiet?: boolean };
  /** Someone joined, left, or handed over the game host role. null = the game cannot go on. */
  members: (before: Room, after: Room, content: unknown, now: number, rng: () => number) => unknown;
  view: (room: Room, content: unknown, viewer: { id: string } | 'tv') => unknown;
};

/** Everything outside the room that the rules need. Passed in, so the rules stay pure. */
export type RoomContext = {
  game: (id: string) => GameInfo | undefined;
  rng: () => number;
  rules: (id: string) => GameRules | undefined;
  /** Name and size of the questions a game starts with. */
  stock: (id: string) => ContentInfo;
  /** The full quiz of this room. */
  content: unknown;
  /** Players without a connection for a while. */
  away: string[];
};

/** A rule said no. The message is shown to the player. */
export class RuleError extends Error {}
