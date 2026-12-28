import type { Room } from '../room/types';
import { MemoryStore, type MemoryData } from './memory';

/** Where rooms live. Everything is async, so the Redis version (phase 6) fits the same interface. */
export interface RoomStore {
  /** Saves a new room. False when the code is taken. */
  create(room: Room): Promise<boolean>;
  get(code: string): Promise<Room | null>;
  /**
   * Changes a room atomically: `fn` always sees the latest room and nobody else writes in between.
   * `fn` must be pure, because a store may run it again. Returning null deletes the room.
   * Resolves to undefined when there is no such room.
   */
  update(code: string, fn: (room: Room) => Room | null): Promise<Room | null | undefined>;
  /** Calls back after every change of the room, and with `event` for every published event. Resolves to a function that stops it. */
  subscribe(code: string, onChange: (event?: unknown) => void): Promise<() => void>;
  /** The full quiz of a room, stored apart because it is big and rarely changes. Deleted together with the room. */
  putContent(ref: string, content: unknown): Promise<void>;
  getContent(ref: string): Promise<unknown>;
  dropContent(ref: string): Promise<void>;
  /** Sends something to everyone who listens, without saving it. */
  publish(code: string, event: unknown): Promise<void>;
  /** Sign of life of a player, and when everyone was last seen. */
  seen(code: string, playerId: string, now: number): Promise<void>;
  lastSeen(code: string): Promise<Record<string, number>>;
  /** Counter for rate limits: adds `add` and returns how many hits this key has in the current time window. */
  hits(key: string, windowMs: number, add: number): Promise<number>;
}

// Next.js can load this file more than once (hot reload, one bundle per route), so the data sits on globalThis.
// Only the data, not the store itself: otherwise old code would live on after a change.
// Raise the number in the name when the shape of Room changes.
const shared = globalThis as typeof globalThis & { funBitData3?: MemoryData };
const store = new MemoryStore(Date.now, (shared.funBitData3 ??= {}));

export const getStore = (): RoomStore => store;
