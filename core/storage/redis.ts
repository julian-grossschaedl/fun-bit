import { createClient } from 'redis';
import { ROOM_TTL_MS, RuleError, type Room } from '../room/types';
import type { RoomStore } from './store';

type Listener = (event?: unknown) => void;

/**
 * Saves a room only if nobody changed it since it was read, keeps its quiz alive as long as the room, and tells everyone.
 * KEYS: room, players seen, old quiz, new quiz, channel, then the quizzes of the other games. ARGV: old room, new room ('' = delete), time to live.
 */
const SWAP = `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
if ARGV[2] == '' then redis.call('DEL', KEYS[1], KEYS[2], KEYS[3])
  for i = 6, #KEYS do redis.call('DEL', KEYS[i]) end
else
  redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
  redis.call('PEXPIRE', KEYS[4], ARGV[3])
  for i = 6, #KEYS do redis.call('PEXPIRE', KEYS[i], ARGV[3]) end
end
redis.call('PUBLISH', KEYS[5], '')
return 1`;
const HITS = `
local n = redis.call('INCRBY', KEYS[1], ARGV[1])
if redis.call('PTTL', KEYS[1]) < 0 then redis.call('PEXPIRE', KEYS[1], ARGV[2]) end
return n`;

/**
 * Rooms in Redis, for Vercel: players of one room can be on different servers.
 * Uses two connections per server, because small Redis plans allow only a few: one for commands, one that listens.
 */
export class RedisStore implements RoomStore {
  private client; private ears;
  private ready: Promise<unknown> | null = null;
  private listeners = new Map<string, Set<Listener>>();
  /** Channels this server listens to. */
  private hearing = new Map<string, Promise<void>>();
  /** Updates of one room on this server wait for each other, so they keep their order. */
  private queue = new Map<string, Promise<unknown>>();

  constructor(url: string, private prefix: string) {
    this.client = createClient({ url, pingInterval: 20_000, socket: { connectTimeout: 5_000 } });
    this.ears = this.client.duplicate();
    // Without a listener an error would stop the server. The client connects again by itself.
    for (const c of [this.client, this.ears]) c.on('error', (e: Error) => console.error('Redis:', e.message));
    // After a lost connection, changes may have been missed. So everyone gets the newest view.
    this.ears.on('ready', () => { for (const set of this.listeners.values()) for (const call of [...set]) call(); });
  }

  private key(kind: string, id: string) { return `${this.prefix}:${kind}:${id}`; }

  private async open() {
    this.ready ??= Promise.all([this.client.connect(), this.ears.connect()]);
    try { await this.ready; } catch (e) { this.ready = null; throw e; }
    return this.client;
  }

  async close() {
    await this.ready;
    this.client.destroy();
    this.ears.destroy();
  }

  async create(room: Room) {
    return (await (await this.open()).set(this.key('room', room.code), JSON.stringify(room), { condition: 'NX', expiration: { type: 'PX', value: ROOM_TTL_MS } })) !== null;
  }

  async get(code: string): Promise<Room | null> {
    const raw = await (await this.open()).get(this.key('room', code));
    return raw === null ? null : JSON.parse(raw);
  }

  async update(code: string, fn: (room: Room) => Room | null) {
    const mine = (this.queue.get(code) ?? Promise.resolve()).then(() => this.swap(code, fn));
    const settled = mine.catch(() => {});
    this.queue.set(code, settled);
    void settled.then(() => { if (this.queue.get(code) === settled) this.queue.delete(code); });
    return mine;
  }

  private async swap(code: string, fn: (room: Room) => Room | null): Promise<Room | null | undefined> {
    const db = await this.open();
    for (let i = 0; i < 50; i++) {
      const raw = await db.get(this.key('room', code));
      if (raw === null) return undefined;
      const room: Room = JSON.parse(raw), next = fn(room);
      if (next === room) return room;
      const done = await db.eval(SWAP, {
        keys: [this.key('room', code), this.key('seen', code), this.key('quiz', room.contentRef), this.key('quiz', next?.contentRef ?? ''), this.key('news', code),
          ...Object.values((next ?? room).shelf ?? {}).map((x) => this.key('quiz', x.contentRef))],
        arguments: [raw, next ? JSON.stringify(next) : '', String(ROOM_TTL_MS)],
      });
      if (done === 1) return next;
      // Another server was faster: look again, with the newest room.
      await new Promise((r) => setTimeout(r, Math.random() * Math.min(5 * (i + 1), 50)));
    }
    throw new RuleError('That did not work. Try again.');
  }

  async subscribe(code: string, onChange: Listener) {
    await this.open();
    const channel = this.key('news', code), old = this.listeners.get(channel), set = old ?? new Set<Listener>();
    this.listeners.set(channel, set.add(onChange));
    const hear = (text: string) => { const event = text ? JSON.parse(text) : undefined; for (const call of [...set]) call(event); };
    this.hearing.set(channel, this.hearing.get(channel) ?? this.ears.subscribe(channel, hear));
    const stop = () => {
      set.delete(onChange);
      if (set.size || this.listeners.get(channel) !== set) return;
      this.listeners.delete(channel);
      this.hearing.delete(channel);
      this.ears.unsubscribe(channel).catch(() => {});
    };
    try { await this.hearing.get(channel); } catch (e) { stop(); throw e; }
    return stop;
  }

  async publish(code: string, event: unknown) { await (await this.open()).publish(this.key('news', code), JSON.stringify(event)); }

  async putContent(ref: string, content: unknown) {
    await (await this.open()).set(this.key('quiz', ref), JSON.stringify(content), { expiration: { type: 'PX', value: ROOM_TTL_MS } });
  }
  async getContent(ref: string): Promise<unknown> {
    const raw = await (await this.open()).get(this.key('quiz', ref));
    return raw === null ? undefined : JSON.parse(raw);
  }
  async dropContent(ref: string) { await (await this.open()).del(this.key('quiz', ref)); }

  async seen(code: string, playerId: string, now: number) {
    const key = this.key('seen', code);
    await (await this.open()).multi().hSet(key, playerId, String(now)).pExpire(key, ROOM_TTL_MS).exec();
  }
  async lastSeen(code: string) {
    const all = await (await this.open()).hGetAll(this.key('seen', code));
    return Object.fromEntries(Object.entries(all).map(([id, at]) => [id, Number(at)]));
  }

  async hits(key: string, windowMs: number, add: number) {
    return Number(await (await this.open()).eval(HITS, { keys: [this.key('hits', key)], arguments: [String(add), String(windowMs)] }));
  }
}
