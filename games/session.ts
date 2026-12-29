// Loads a room together with its quiz, and changes it safely. Server only.
import { randomBytes } from 'node:crypto';
import { rng } from '@/core/realtime/server';
import { RuleError, type Room, type RoomContext } from '@/core/room/types';
import { changeContent } from '@/core/room/room';
import { getStore } from '@/core/storage/store';
import { infoOf, type Quiz, type Where } from './big-brain-board/quiz-file/quiz';
import { editQuestion } from './big-brain-board/rules/apply';
import { mediaOk, roomContext, stockOf } from './server';

/** Without a sign of life for this long, someone else may take over. */
export const AWAY_MS = 45_000;

// A stored quiz never changes (a new version gets a new ref), so it can be kept in memory for speed.
const cache = new Map<string, unknown>();
async function contentOf({ contentRef: ref, game }: Pick<Room, 'contentRef' | 'game'>): Promise<unknown> {
  if (!ref) return stockOf(game).content;
  const hit = cache.get(ref) ?? (await getStore().getContent(ref));
  if (!hit) throw new RuleError('The quiz of this party is gone. Load it again.');
  cache.delete(ref);
  cache.set(ref, hit);
  if (cache.size > 30) cache.delete(cache.keys().next().value!);
  return hit;
}

export async function awayPlayers(room: Room, now: number): Promise<string[]> {
  const seen = await getStore().lastSeen(room.code);
  return room.players.filter((p) => now - (seen[p.id] ?? 0) > AWAY_MS).map((p) => p.id);
}

export async function contextFor(room: Room, needAway = false): Promise<RoomContext> {
  return roomContext(rng, await contentOf(room), needAway ? await awayPlayers(room, Date.now()) : []);
}

const CHANGED = Symbol('quiz changed');
/**
 * Runs `fn` atomically on the latest room, with the quiz that belongs to it.
 * If the host swaps the quiz in the same moment, it starts again with the new one.
 */
export async function changeRoom(code: string, fn: (room: Room, ctx: RoomContext) => Room | null, needAway = false): Promise<Room | null | undefined> {
  for (let i = 0; i < 5; i++) {
    const seen = await getStore().get(code);
    if (!seen) return undefined;
    const ctx = await contextFor(seen, needAway);
    try {
      return await getStore().update(code, (room) => { if (room.contentRef !== seen.contentRef || room.game !== seen.game) throw CHANGED; return fn(room, ctx); });
    } catch (e) {
      if (e !== CHANGED) throw e;
    }
  }
  throw new RuleError('That did not work. Try again.');
}

/** The game host changes one question of the running game. The quiz is saved as a new version, then the room switches to it. */
export async function changeQuestion(code: string, playerId: string, where: Where, tile: unknown): Promise<Room | null | undefined> {
  const store = getStore();
  for (let i = 0; i < 5; i++) {
    const seen = await store.get(code);
    if (!seen) return undefined;
    if (seen.game !== 'quiz') throw new RuleError('That does not work in this game.');
    const quiz = (await contentOf(seen)) as Quiz, edit = (room: Room) => editQuestion(room, quiz, where, tile, playerId, Date.now(), mediaOk);
    const next = edit(seen).quiz, ref = randomBytes(12).toString('hex');
    await store.putContent(ref, next);
    try {
      const room = await store.update(code, (r) => { if (r.contentRef !== seen.contentRef) throw CHANGED; return changeContent(r, infoOf(next), ref, edit(r).play, Date.now()); });
      await store.dropContent(room ? seen.contentOld || '-' : ref);
      return room;
    } catch (e) {
      await store.dropContent(ref);
      if (e !== CHANGED) throw e;
    }
  }
  throw new RuleError('That did not work. Try again.');
}
