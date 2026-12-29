import type { Room } from '../room/types';
import { MemoryStore, type MemoryData } from './memory';
import { RedisStore } from './redis';

/** Where rooms live. In memory on this computer, in Redis when `REDIS_URL` is set. */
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
const shared = globalThis as typeof globalThis & { funBitData3?: MemoryData; funBitRedis3?: RedisStore };
let memory: MemoryStore | undefined;

export function getStore(): RoomStore {
  const url = process.env.REDIS_URL;
  // Test versions on Vercel use the same database as the real site, so each has its own keys.
  if (url) return (shared.funBitRedis3 ??= new RedisStore(url, `funbit3:${process.env.VERCEL_ENV ?? 'local'}`));
  // Memory would seem to work there, and then lose players at random.
  if (process.env.VERCEL) throw new Error('REDIS_URL is missing. Connect a Redis database to this Vercel project.');
  return (memory ??= new MemoryStore(Date.now, (shared.funBitData3 ??= {})));
}
