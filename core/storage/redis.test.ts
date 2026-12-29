import { afterAll, describe, expect, it } from 'vitest';
import type { Room } from '../room/types';
import { RedisStore } from './redis';

// Needs a Redis: docker run --rm -p 6390:6379 redis:8-alpine, then REDIS_TEST_URL=redis://localhost:6390 npm test
const url = process.env.REDIS_TEST_URL;

describe.skipIf(!url)('redis store', () => {
  const prefix = 'test:' + Math.random().toString(36).slice(2);
  // Two stores = two servers on Vercel.
  const a = new RedisStore(url ?? 'redis://localhost', prefix), b = new RedisStore(url ?? 'redis://localhost', prefix);
  afterAll(async () => { await a.close(); await b.close(); });
  const make = (code: string) => ({ code, version: 1, updatedAt: Date.now(), players: [], contentRef: 'quiz' + code, settings: {}, teamOf: {} }) as unknown as Room;
  const up = (r: Room): Room => ({ ...r, version: r.version + 1 });

  it('gives a code away only once', async () => {
    expect((await Promise.all([a.create(make('ONCE1')), b.create(make('ONCE1'))])).filter(Boolean)).toHaveLength(1);
  });
  it('loses no update when two servers write at once', async () => {
    await a.create(make('RACE1'));
    await Promise.all(Array.from({ length: 60 }, (_, i) => (i % 2 ? a : b).update('RACE1', up)));
    expect((await a.get('RACE1'))!.version).toBe(61);
  });
  it('gives two buzzes on two servers one winner', async () => {
    await a.create(make('BUZZ1'));
    const buzz = (s: RedisStore, id: string) => s.update('BUZZ1', (r) => (r.hostId ? r : { ...r, hostId: id }));
    const [x, y] = await Promise.all([buzz(a, 'x'), buzz(b, 'y')]);
    expect(x!.hostId).toBe(y!.hostId);
  });
  it('tells listeners on the other server, until they stop', async () => {
    await a.create(make('NEWS1'));
    const heard: unknown[] = [], wait = () => new Promise((r) => setTimeout(r, 100));
    const [off, off2] = await Promise.all([b.subscribe('NEWS1', (e) => heard.push(e)), b.subscribe('NEWS1', () => {})]);
    await a.update('NEWS1', up);
    await a.publish('NEWS1', { k: 1 });
    await wait();
    expect(heard).toEqual([undefined, { k: 1 }]);
    off(); off2();
    const again = await b.subscribe('NEWS1', (e) => heard.push(e));
    await a.update('NEWS1', up);
    await wait();
    expect(heard).toHaveLength(3);
    again();
  });
  it('keeps the room when a rule says no, and goes on afterwards', async () => {
    await a.create(make('RULE1'));
    await expect(a.update('RULE1', () => { throw new Error('no'); })).rejects.toThrow('no');
    expect((await a.update('RULE1', up))!.version).toBe(2);
  });
  it('deletes the room with its quiz and players', async () => {
    await a.create(make('GONE1'));
    await a.putContent('quizGONE1', { q: 1 });
    await a.seen('GONE1', 'p', 5);
    expect(await b.getContent('quizGONE1')).toEqual({ q: 1 });
    expect(await b.lastSeen('GONE1')).toEqual({ p: 5 });
    expect(await a.update('GONE1', () => null)).toBeNull();
    expect([await b.get('GONE1'), await b.getContent('quizGONE1'), await b.lastSeen('GONE1'), await b.update('GONE1', up)]).toEqual([null, undefined, {}, undefined]);
  });
  it('counts in time windows', async () => {
    expect(await a.hits('k', 150, 0)).toBe(0);
    await a.hits('k', 150, 1);
    expect(await b.hits('k', 150, 1)).toBe(2);
    await new Promise((r) => setTimeout(r, 200));
    expect(await a.hits('k', 150, 1)).toBe(1);
  });
});
