import { ROOM_TTL_MS, type Room } from '../room/types';
import type { RoomStore } from './store';

export type MemoryData = {
  rooms?: Map<string, Room>;
  listeners?: Map<string, Set<(event?: unknown) => void>>;
  contents?: Map<string, unknown>;
  presence?: Map<string, Record<string, number>>;
  counters?: Map<string, { n: number; until: number }>;
};

/** Rooms in the memory of this one server. For local use: everything is gone after a restart. */
export class MemoryStore implements RoomStore {
  private rooms; private listeners; private contents; private presence; private counters;

  /** `data` can be shared, so new code after a hot reload keeps the running parties. */
  constructor(private clock: () => number = Date.now, data: MemoryData = {}) {
    this.rooms = data.rooms ??= new Map<string, Room>();
    this.listeners = data.listeners ??= new Map<string, Set<(event?: unknown) => void>>();
    this.contents = data.contents ??= new Map<string, unknown>();
    this.presence = data.presence ??= new Map<string, Record<string, number>>();
    this.counters = data.counters ??= new Map<string, { n: number; until: number }>();
  }

  /** The room, unless nobody used it for 12 hours. */
  private live(code: string): Room | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    if (this.clock() - room.updatedAt < ROOM_TTL_MS) return room;
    this.forget(room);
    return null;
  }

  private forget(room: Room) {
    this.rooms.delete(room.code);
    this.contents.delete(room.contentRef);
    this.contents.delete(room.contentOld ?? '');
    for (const x of Object.values(room.shelf ?? {})) this.contents.delete(x.contentRef);
    this.presence.delete(room.code);
  }

  async publish(code: string, event: unknown) { for (const call of [...(this.listeners.get(code) ?? [])]) call(event); }
  async seen(code: string, playerId: string, now: number) { this.presence.set(code, { ...this.presence.get(code), [playerId]: now }); }
  async lastSeen(code: string) { return this.presence.get(code) ?? {}; }

  async putContent(ref: string, content: unknown) { this.contents.set(ref, content); }
  async getContent(ref: string) { return this.contents.get(ref); }
  async dropContent(ref: string) { this.contents.delete(ref); }

  async create(room: Room) {
    for (const code of [...this.rooms.keys()]) this.live(code); // throws out old rooms
    if (this.rooms.has(room.code)) return false;
    this.rooms.set(room.code, room);
    return true;
  }

  async get(code: string) {
    return this.live(code);
  }

  // There is no `await` between reading and writing, so two updates can never mix.
  async update(code: string, fn: (room: Room) => Room | null) {
    const room = this.live(code);
    if (!room) return undefined;
    const next = fn(room);
    if (next === room) return room;
    if (next) this.rooms.set(code, next);
    else this.forget(room);
    for (const call of [...(this.listeners.get(code) ?? [])]) call();
    return next;
  }

  async subscribe(code: string, onChange: (event?: unknown) => void) {
    const set = this.listeners.get(code) ?? new Set();
    this.listeners.set(code, set.add(onChange));
    return () => {
      set.delete(onChange);
      if (!set.size && this.listeners.get(code) === set) this.listeners.delete(code);
    };
  }

  async hits(key: string, windowMs: number, add: number) {
    const now = this.clock();
    if (this.counters.size > 5000) for (const [k, c] of [...this.counters]) if (c.until <= now) this.counters.delete(k);
    let c = this.counters.get(key);
    if (!c || c.until <= now) c = { n: 0, until: now + windowMs };
    c.n += add;
    if (add) this.counters.set(key, c);
    return c.n;
  }
}
