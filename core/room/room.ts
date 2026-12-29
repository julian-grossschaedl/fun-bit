import { settingAllowed, settingValue, type ContentInfo, type GameInfo, type Settings } from '../game-contract';
import { COUNTDOWN_MS, MAX_PLAYERS, NAME_MAX, RuleError, type Look, type Player, type Room, type RoomAction, type RoomContext } from './types';

type Profile = { id: string; name: string; look: Look };

export function newRoom(code: string, host: Profile, game: GameInfo, content: ContentInfo, now: number): Room {
  return {
    code, version: 1, createdAt: now, updatedAt: now, hostId: host.id,
    players: [{ ...host, ready: true }],
    game: game.id, settings: {}, content, contentRef: '', teamOf: {}, startAt: null, play: null,
  };
}

const touch = (room: Room, now: number): Room => ({ ...room, version: room.version + 1, updatedAt: now });

/** Two people called Pip become "Pip" and "Pip 2". */
function freeName(name: string, taken: string[]): string {
  const used = new Set(taken.map((n) => n.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  for (let n = 2; ; n++) {
    const end = ' ' + n, next = name.slice(0, NAME_MAX - end.length).trimEnd() + end;
    if (!used.has(next.toLowerCase())) return next;
  }
}

/** Joins a room. Someone who is already in keeps their place, team and ready state. */
export function join(room: Room, who: Profile, now: number, ctx?: RoomContext): Room {
  const others = room.players.filter((p) => p.id !== who.id);
  const name = freeName(who.name, others.map((p) => p.name));
  if (others.length < room.players.length) {
    return touch({ ...room, players: room.players.map((p) => (p.id === who.id ? { ...p, name, look: who.look } : p)) }, now);
  }
  if (room.players.length >= MAX_PLAYERS) throw new RuleError('This party is full. 12 players is the limit.');
  const next = { ...room, players: [...room.players, { id: who.id, name, look: who.look, ready: false }] };
  return touch((ctx && settle(room, next, now, ctx)) ?? next, now);
}

/** Puts another quiz into the room. Its questions are already in the store under `ref`. */
export function setContent(room: Room, content: ContentInfo, ref: string, playerId: string, now: number): Room {
  if (room.hostId !== playerId) throw new RuleError('Only the host can do that.');
  if (room.startAt !== null) throw new RuleError('The game is starting.');
  return touch({ ...room, content, contentRef: ref, contentOld: '' }, now);
}

/** A question was changed during the game. The rules of the game have checked it already. */
export const changeContent = (room: Room, content: ContentInfo, ref: string, play: unknown, now: number): Room =>
  touch({ ...room, content, contentRef: ref, contentOld: room.contentRef, play }, now);

/** The game host chosen in the settings, or the lobby host. */
export function gameHostId(room: Pick<Room, 'players' | 'settings' | 'hostId'>): string {
  const chosen = room.settings.host;
  return typeof chosen === 'string' && room.players.some((p) => p.id === chosen) ? chosen : room.hostId;
}

export const isTeams = (settings: Settings, game: GameInfo) => !!game.allTeams || settingValue(game, settings, 'mode') === 'teams';
/** Who has no team because they run the game. Empty when everyone plays. */
export const outsider = (room: Pick<Room, 'players' | 'settings' | 'hostId'>, game: GameInfo) => (game.allTeams ? '' : gameHostId(room));
export const teamCount = (settings: Settings, game: GameInfo) => Number(settingValue(game, settings, 'teams'));

/** The name of every team this game can have: the one people chose, or the one from the game. */
export const teamNames = (room: Pick<Room, 'teamNames'>, game: GameInfo) => game.teamNames.map((name, i) => room.teamNames?.[i] ?? name);
/** Two teams with one name would be hard to tell apart. */
export const teamNameTaken = (room: Pick<Room, 'teamNames'>, game: GameInfo, team: number, name: string) =>
  teamNames(room, game).some((x, i) => i !== team && x.toLowerCase() === name.trim().toLowerCase());

/** Team index of a player, or null. Teams that no longer exist do not count. */
export function teamIndex(teamOf: Record<string, number>, id: string, count: number): number | null {
  const t = teamOf[id];
  return t !== undefined && t < count ? t : null;
}

/** "Board 1 is" / "Boards 1, 2 and 4 are" */
export function boardsText(boards: number[]): string {
  const many = boards.length > 1;
  return (many ? 'Boards ' : 'Board ') + boards.join(', ').replace(/, (\d+)$/, ' and $1') + (many ? ' are' : ' is');
}

/** Why the game cannot start, in words for the lobby. Empty = ready to go. The lobby screen uses this too. */
export function startProblem(
  room: Pick<Room, 'players' | 'settings' | 'teamOf' | 'hostId'>, game: GameInfo, content: ContentInfo,
): string {
  const n = room.players.length;
  if (n === 1) return 'Waiting for friends to join.';
  if (!content.questions) return 'This quiz has no questions yet.';
  const teams = isTeams(room.settings, game);
  if (!teams && content.teamBoards.length) return boardsText(content.teamBoards) + ' not eligible for solo.';
  if (n < game.min) return `Needs ${game.min} players. You have ${n}.`;
  const own = game.problem?.(n, (key) => settingValue(game, room.settings, key), content);
  if (own) return own;
  if (teams) {
    const count = teamCount(room.settings, game), outside = outsider(room, game);
    if (game.allTeams) {
      const teamOf = Object.values(fillTeams(room, count, '')), size = Array.from({ length: count }, (_, i) => teamOf.filter((t) => t === i).length);
      if (size.includes(1)) return 'Every team needs at least 2 players. Move players or play with fewer teams.';
    }
    const at = room.players.filter((p) => p.id !== outside).map((p) => teamIndex(room.teamOf, p.id, count));
    const filled = new Set(at.filter((t) => t !== null)).size, homeless = at.filter((t) => t === null).length;
    if (filled + homeless < 2) return 'You need players in at least 2 teams.';
  }
  return '';
}

/** A fair shuffle: every order is equally likely. */
export function shuffled<T>(list: T[], rng: () => number): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function without(room: Room, id: string): Room | null {
  const [next] = room.players.filter((p) => p.id !== id);
  if (!next) return null;
  const teamOf = { ...room.teamOf }, settings = { ...room.settings };
  delete teamOf[id];
  if (settings.host === id) delete settings.host;
  let players: Player[] = room.players.filter((p) => p.id !== id), hostId = room.hostId;
  if (hostId === id) {
    hostId = next.id;
    players = players.map((p) => (p.id === hostId ? { ...p, ready: true } : p));
  }
  return { ...room, players, teamOf, settings, hostId };
}

/** Players without a team go to the smallest one. */
function fillTeams(room: Pick<Room, 'players' | 'teamOf'>, count: number, outside: string): Record<string, number> {
  const teamOf: Record<string, number> = {}, size: number[] = Array(count).fill(0);
  const homeless: string[] = [];
  for (const { id } of room.players) {
    if (id === outside) continue;
    const t = teamIndex(room.teamOf, id, count);
    if (t === null) homeless.push(id); else { teamOf[id] = t; size[t]!++; }
  }
  for (const id of homeless) {
    const t = size.indexOf(Math.min(...size));
    teamOf[id] = t;
    size[t]!++;
  }
  return teamOf;
}

/** After the people changed: during a game everyone needs a team, and the game has to deal with it. */
function settle(before: Room, after: Room | null, now: number, ctx: RoomContext): Room | null {
  const game = ctx.game(before.game), rules = ctx.rules(before.game);
  if (!after || !before.play || !game || !rules) return after;
  const room = isTeams(after.settings, game) ? { ...after, teamOf: fillTeams(after, teamCount(after.settings, game), outsider(after, game)) } : after;
  const play = rules.members(before, room, ctx.content, now, ctx.rng);
  return { ...room, play, startAt: play ? room.startAt : null };
}

/**
 * All lobby rules. Returns the new room, or null when the last player left.
 * Throws a RuleError when the player may not do this.
 */
export function applyRoom(room: Room, action: RoomAction, playerId: string, now: number, ctx: RoomContext): Room | null {
  if (!room.players.some((p) => p.id === playerId)) throw new RuleError('You are not in this party.');
  const game = ctx.game(room.game);
  if (!game) throw new RuleError('This game does not exist.');
  const hostOnly = () => { if (room.hostId !== playerId) throw new RuleError('Only the host can do that.'); };
  const teamsOnly = () => { if (!isTeams(room.settings, game)) throw new RuleError('This game has no teams.'); };
  const isHere = (id: unknown) => room.players.some((p) => p.id === id);
  // Once the countdown runs the lobby is closed. People can still leave, be kicked, take over, or be taken back.
  if (room.startAt !== null && !['leave', 'kick', 'backToLobby', 'claim', 'game'].includes(action.type)) {
    if (action.type === 'start') return room; // a double tap
    throw new RuleError('The game is starting.');
  }

  let silent = false;
  const change = (): Room | null => {
    switch (action.type) {
      case 'ready':
        return { ...room, players: room.players.map((p) => (p.id === playerId ? { ...p, ready: action.ready } : p)) };
      case 'pick': {
        hostOnly();
        const next = ctx.game(action.game);
        if (!next) throw new RuleError('This game does not exist.');
        if (next.id === room.game) return room;
        const { [next.id]: mine, ...rest } = room.shelf ?? {};
        return {
          ...room, game: next.id, settings: {}, contentOld: '', shelf: { ...rest, [room.game]: { content: room.content, contentRef: room.contentRef } },
          ...(mine ?? { content: ctx.stock(next.id), contentRef: '' }),
        };
      }
      case 'set': {
        hostOnly();
        const def = game.settings.find((s) => s.key === action.key);
        if (!def || !settingAllowed(def, action.value)) throw new RuleError('That setting does not work.');
        if (def.type === 'player' && !isHere(action.value)) throw new RuleError('That player is gone.');
        return { ...room, settings: { ...room.settings, [def.key]: action.value } };
      }
      case 'resetSettings':
        hostOnly();
        return { ...room, settings: {} };
      case 'team':
        if (action.player !== playerId) hostOnly();
        teamsOnly();
        if (!isHere(action.player)) throw new RuleError('That player is gone.');
        if (action.player === outsider(room, game)) throw new RuleError('The game host has no team.');
        if (action.team >= teamCount(room.settings, game)) throw new RuleError('That team does not exist.');
        return { ...room, teamOf: { ...room.teamOf, [action.player]: action.team } };
      case 'nameTeam': { // everyone may, for every team
        teamsOnly();
        if (action.team >= teamCount(room.settings, game)) throw new RuleError('That team does not exist.');
        const { [action.team]: old, ...rest } = room.teamNames ?? {}, name = action.name || game.teamNames[action.team]!;
        if (teamNameTaken(room, game, action.team, name)) throw new RuleError('Another team has that name already.');
        if (name === (old ?? game.teamNames[action.team])) return room;
        return { ...room, teamNames: name === game.teamNames[action.team] ? rest : { ...rest, [action.team]: name } };
      }
      case 'shuffle': {
        hostOnly();
        teamsOnly();
        const count = teamCount(room.settings, game), outside = outsider(room, game);
        const crew = shuffled(room.players.filter((p) => p.id !== outside), ctx.rng);
        return { ...room, teamOf: Object.fromEntries(crew.map((p, i) => [p.id, i % count])) };
      }
      case 'kick':
        hostOnly();
        if (action.player === playerId) throw new RuleError('You cannot kick yourself.');
        return isHere(action.player) ? settle(room, without(room, action.player), now, ctx) : room;
      case 'leave':
        return settle(room, without(room, playerId), now, ctx);
      case 'start': {
        hostOnly();
        const problem = startProblem(room, game, room.content);
        if (problem) throw new RuleError(problem);
        const teamOf = isTeams(room.settings, game) ? fillTeams(room, teamCount(room.settings, game), outsider(room, game)) : room.teamOf;
        const next = { ...room, teamOf, startAt: now + COUNTDOWN_MS };
        return { ...next, play: ctx.rules(room.game)?.create(next, ctx.content, ctx.rng) ?? null };
      }
      case 'backToLobby':
        if (gameHostId(room) !== playerId) hostOnly();
        return room.startAt === null ? room : { ...room, startAt: null, play: null };
      case 'claim': {
        const gone = (id: string) => id !== playerId && ctx.away.includes(id);
        let next = room;
        if (gone(next.hostId)) next = { ...next, hostId: playerId };
        if (gone(gameHostId(next))) next = { ...next, settings: { ...next.settings, host: playerId } };
        if (next === room) throw new RuleError('The host is back already.');
        return settle(room, next, now, ctx);
      }
      case 'game': {
        const rules = ctx.rules(room.game);
        if (!rules || !room.play || room.startAt === null || now < room.startAt) return room;
        const { play, teamOf, quiet } = rules.apply(room, ctx.content, action.action, playerId, now, ctx.rng);
        silent = !!quiet;
        return play === room.play && !teamOf ? room : { ...room, play, teamOf: teamOf ?? room.teamOf };
      }
    }
  };
  const next = change();
  return next && next !== room && !silent ? touch(next, now) : next;
}
