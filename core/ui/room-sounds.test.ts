import { expect, it } from 'vitest';
import type { RoomView } from '../room/view';
import { roomSound } from './room-sounds';

const view = (players: string, change: Partial<RoomView> = {}) => ({
  me: 'A', hostId: 'H', startAt: null, teamOf: {}, players: [...players].map((id) => ({ id: id.toUpperCase(), ready: id !== id.toLowerCase() })), ...change,
}) as unknown as RoomView;

it('picks one sound for what changed in the room', () => {
  const now = view('HA');
  expect(roomSound(now, view('HA'))).toBe('');
  expect(roomSound(now, view('HAb'))).toBe('join');
  expect(roomSound(view('HAb'), now)).toBe('leave');
  expect(roomSound(view('Ha'), now)).toBe('ready');
  expect(roomSound(now, view('Ha'))).toBe('unready');
  expect(roomSound(now, view('A', { hostId: 'A' }))).toBe('crown');
  expect(roomSound(now, view('HA', { teamOf: { A: 1 } }))).toBe('select');
});
it('during a game only people coming and going can be heard', () => {
  const playing = { startAt: 5 };
  expect(roomSound(view('HA', playing), view('Ha', { ...playing, teamOf: { A: 1 } }))).toBe('');
  expect(roomSound(view('HA', playing), view('HAb', playing))).toBe('join');
});
