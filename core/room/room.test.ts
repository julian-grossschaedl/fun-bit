import { describe, expect, it } from 'vitest';
import { bigBrainBoard as game } from '@/games/big-brain-board/info';
import { roomContext, stockInfo, stockQuiz } from '@/games/server';
import { MemoryStore } from '../storage/memory';
import { parseAction, parseCode, parseProfile } from './input';
import { applyRoom, gameHostId, join, newRoom, setContent, startProblem, teamNames } from './room';
import { COUNTDOWN_MS, ROOM_TTL_MS, RuleError, type Look, type Room, type RoomAction } from './types';
import { viewRoom } from './view';

const look: Look = ['cat', 'mint', 'grin', 'none'];
const ctx = roomContext(() => 0.5, stockQuiz);
const make = (...names: string[]) => names.slice(1).reduce((r, n) => join(r, { id: n, name: n, look }, 1), newRoom('ABCDE', { id: names[0]!, name: names[0]!, look }, game, stockInfo, 0));
const act = (room: Room, who: string, action: RoomAction, now = 5) => applyRoom(room, action, who, now, ctx)!;
const teams = (room: Room) => act(room, room.hostId, { type: 'set', key: 'mode', value: 'teams' });
const problem = (r: Room) => startProblem(r, game, r.content);

describe('joining', () => {
  it('makes the first player host and lets others in, not ready', () => {
    const r = make('Mochi', 'Bean');
    expect(r.hostId).toBe('Mochi');
    expect(r.players.map((p) => p.ready)).toEqual([true, false]);
  });
  it('stops at 12 players, but lets someone who is in come back', () => {
    const r = make(...Array.from({ length: 12 }, (_, i) => 'P' + i));
    expect(() => join(r, { id: 'x', name: 'x', look }, 1)).toThrow(RuleError);
    expect(join(r, { id: 'P3', name: 'P3', look }, 1).players).toHaveLength(12);
  });
  it('gives a second Pip another name of at most 12 letters', () => {
    const r = join(make('Pip'), { id: 'b', name: 'pip', look }, 1);
    expect(r.players[1]!.name).toBe('pip 2');
    expect(join(make('Abcdefghijkl'), { id: 'b', name: 'Abcdefghijkl', look }, 1).players[1]!.name).toBe('Abcdefghij 2');
  });
  it('keeps ready state and team when someone rejoins', () => {
    let r = act(act(teams(make('A', 'B', 'C')), 'B', { type: 'ready', ready: true }), 'B', { type: 'team', player: 'B', team: 1 });
    r = join(r, { id: 'B', name: 'B', look }, 9);
    expect(r.players[1]).toMatchObject({ name: 'B', ready: true });
    expect(r.teamOf.B).toBe(1);
  });
});

describe('leaving and kicking', () => {
  it('hands the crown to the next player', () => {
    const r = act(make('A', 'B', 'C'), 'A', { type: 'leave' });
    expect(r.hostId).toBe('B');
    expect(r.players[0]!.ready).toBe(true);
  });
  it('ends the room when the last player leaves', () => expect(applyRoom(make('A'), { type: 'leave' }, 'A', 1, ctx)).toBeNull());
  it('forgets a kicked player as game host and team member', () => {
    let r = act(make('A', 'B', 'C'), 'A', { type: 'set', key: 'host', value: 'B' });
    expect(gameHostId(r)).toBe('B');
    r = act(r, 'A', { type: 'kick', player: 'B' });
    expect(gameHostId(r)).toBe('A');
    expect(() => act(r, 'B', { type: 'ready', ready: true })).toThrow('You are not in this party.');
  });
});

describe('who may do what', () => {
  const host: RoomAction[] = [{ type: 'set', key: 'mode', value: 'teams' }, { type: 'resetSettings' }, { type: 'kick', player: 'A' }, { type: 'start' }, { type: 'shuffle' }, { type: 'backToLobby' }, { type: 'pick', game: 'quiz' }];
  it.each(host)('only the host: $type', (a) => expect(() => act(make('A', 'B', 'C'), 'B', a)).toThrow('Only the host can do that.'));
  it('players switch only themselves', () => {
    const r = teams(make('A', 'B', 'C'));
    expect(act(r, 'B', { type: 'team', player: 'B', team: 1 }).teamOf.B).toBe(1);
    expect(() => act(r, 'B', { type: 'team', player: 'C', team: 1 })).toThrow(RuleError);
    expect(act(r, 'A', { type: 'team', player: 'C', team: 1 }).teamOf.C).toBe(1);
    expect(() => act(r, 'A', { type: 'team', player: 'A', team: 1 })).toThrow('The game host has no team.');
    expect(() => act(r, 'B', { type: 'team', player: 'B', team: 2 })).toThrow(RuleError);
  });
  it.each([['mode', 'x'], ['teams', 5], ['teams', 2.5], ['below', 'yes'], ['nope', 1], ['host', 'ghost']])('refuses setting %s = %s', (key, value) => {
    expect(() => act(make('A', 'B', 'C'), 'A', { type: 'set', key, value })).toThrow(RuleError);
  });
});

describe('starting', () => {
  it('needs 3 players', () => {
    expect(problem(make('A'))).toBe('Waiting for friends to join.');
    expect(problem(make('A', 'B'))).toBe('Needs 3 players. You have 2.');
    expect(problem(make('A', 'B', 'C'))).toBe('');
  });
  it('blocks team questions in solo until teams are on', () => {
    const r = setContent(make('A', 'B', 'C'), { ...stockInfo, teamBoards: [1] }, 'ref', 'A', 1);
    expect(() => setContent(r, stockInfo, 'x', 'B', 1)).toThrow('Only the host can do that.');
    expect(() => act(r, 'A', { type: 'start' })).toThrow('Board 1 is not eligible for solo.');
    expect(problem(teams(r))).toBe('');
  });
  it('needs players in two teams', () => {
    let r = teams(make('A', 'B', 'C'));
    for (const player of ['B', 'C']) r = act(r, 'A', { type: 'team', player, team: 0 });
    expect(problem(r)).toBe('You need players in at least 2 teams.');
  });
  it('puts players without a team in the smallest one and never the game host', () => {
    const r = act(act(teams(make('A', 'B', 'C', 'D', 'E')), 'B', { type: 'team', player: 'B', team: 1 }), 'A', { type: 'start' }, 100);
    expect(r.teamOf).toEqual({ B: 1, C: 0, D: 0, E: 1 });
    expect(r.startAt).toBe(100 + COUNTDOWN_MS);
  });
  it('locks the settings while starting, and the host can go back', () => {
    const r = act(make('A', 'B', 'C'), 'A', { type: 'start' });
    expect(() => act(r, 'A', { type: 'resetSettings' })).toThrow('The game is starting.');
    expect(act(r, 'A', { type: 'backToLobby' }).startAt).toBeNull();
  });
  it('shuffles into even teams', () => {
    const r = act(teams(make('A', 'B', 'C', 'D', 'E')), 'A', { type: 'shuffle' });
    expect(Object.values(r.teamOf).sort()).toEqual([0, 0, 1, 1]);
  });
});

describe('what a browser gets', () => {
  it('contains no questions or answers', () => {
    const r = make('A', 'B', 'C'), see = (id: string) => viewRoom(r, { id }, 1, 'http://x', ctx);
    const text = JSON.stringify([see('A'), see('B'), viewRoom(r, 'tv', 1, 'http://x', ctx)]);
    for (const secret of ['What fruit is wine made from?', 'Grapes', 'Horseradish', 'Sharks']) expect(text).not.toContain(secret);
    expect(see('A').content).toMatchObject({ name: 'Useless Knowledge', boards: 2, questions: 35 });
  });
});

describe('input from browsers', () => {
  it('cleans names', () => {
    expect(parseProfile({ name: '  Big \n  Pip\u202e ', look }).name).toBe('Big Pip');
    expect(parseProfile({ name: 'x'.repeat(99), look }).name).toHaveLength(12);
    expect(() => parseProfile({ name: ' \u200b ', look })).toThrow(RuleError);
  });
  it('refuses strange avatars', () => {
    for (const bad of [null, [], ['cat'], ['cat', 'mint', 'grin', 'constructor'], ['toString', 'mint', 'grin', 'none']]) expect(() => parseProfile({ name: 'a', look: bad })).toThrow(RuleError);
  });
  it('refuses strange actions and codes', () => {
    for (const bad of [null, 'start', {}, { type: 'x' }, { type: 'team', player: 'a', team: -1 }, { type: 'ready' }, { type: 'set', key: 'mode', value: {} }]) expect(() => parseAction(bad)).toThrow(RuleError);
    expect(parseCode('ab2de')).toBe('AB2DE');
    expect(parseCode('../..')).toBeNull();
  });
});

describe('memory store', () => {
  it('runs many updates at once without losing one, and tells listeners', async () => {
    const s = new MemoryStore(() => 1);
    let calls = 0;
    await s.create(make('A'));
    const off = await s.subscribe('ABCDE', () => { calls++; });
    await Promise.all(Array.from({ length: 11 }, (_, i) => s.update('ABCDE', (r) => join(r, { id: 'p' + i, name: 'p' + i, look }, 1))));
    expect((await s.get('ABCDE'))!.players).toHaveLength(12);
    expect(calls).toBe(11);
    off();
    await s.update('ABCDE', (r) => ({ ...r }));
    expect(calls).toBe(11);
  });
  it('keeps the room when a rule says no', async () => {
    const s = new MemoryStore(() => 1);
    await s.create(make('A'));
    await expect(s.update('ABCDE', () => { throw new RuleError('no'); })).rejects.toThrow('no');
    expect((await s.get('ABCDE'))!.players).toHaveLength(1);
  });
  it('forgets rooms after 12 hours and counts in time windows', async () => {
    let now = 0;
    const s = new MemoryStore(() => now);
    await s.create(make('A'));
    await s.hits('k', 100, 1);
    expect(await s.hits('k', 100, 1)).toBe(2);
    now = ROOM_TTL_MS;
    expect(await s.hits('k', 100, 1)).toBe(1);
    expect(await s.get('ABCDE')).toBeNull();
  });
});

describe('team names', () => {
  const name = (r: Room, who: string, team: number, text: string) => act(r, who, parseAction({ type: 'nameTeam', team, name: text }));
  it('everyone may rename every team, and everyone sees it', () => {
    let r = name(teams(make('A', 'B', 'C')), 'B', 0, '  Die   Profis ');
    r = name(r, 'C', 1, 'x'.repeat(40));
    expect(teamNames(r, game).slice(0, 2)).toEqual(['Die Profis', 'x'.repeat(16)]);
    for (const who of [{ id: 'A' }, 'tv'] as const) expect(teamNames(viewRoom(r, who, 5, '', ctx), game)[0]).toBe('Die Profis');
  });
  it('an empty name brings back the usual one, and the name stays when the game changes', () => {
    let r = name(teams(make('A', 'B')), 'B', 0, 'Profis');
    r = act(r, 'A', { type: 'pick', game: 'wave' });
    expect(teamNames(r, game)[0]).toBe('Profis');
    expect(teamNames(name(r, 'B', 0, ' '), game)).toEqual(game.teamNames);
  });
  it('two teams cannot have the same name', () => {
    const r = name(teams(make('A', 'B')), 'B', 0, 'Profis');
    expect(() => name(r, 'A', 1, 'PROFIS')).toThrow(RuleError);
    expect(() => name(r, 'A', 0, 'mint goblins')).toThrow(RuleError);
  });
  it('only for teams that exist, in the lobby, by people who are here', () => {
    expect(() => name(make('A', 'B'), 'A', 0, 'x')).toThrow(RuleError);
    const r = teams(make('A', 'B', 'C'));
    expect(() => name(r, 'A', 3, 'x')).toThrow(RuleError);
    expect(() => name(r, 'Z', 0, 'x')).toThrow(RuleError);
    expect(() => name({ ...r, startAt: 1 }, 'A', 0, 'x')).toThrow(RuleError);
    for (const bad of [{ team: -1, name: 'x' }, { team: 0.5, name: 'x' }, { team: 0, name: 3 }, { team: '0', name: 'x' }]) expect(() => parseAction({ type: 'nameTeam', ...bad })).toThrow(RuleError);
  });
});
