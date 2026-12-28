import { NextResponse, type NextRequest } from 'next/server';
import { answer, device, notFound, playerIdOf, readJson } from '@/core/realtime/server';
import { settingValue } from '@/core/game-contract';
import { parseCode } from '@/core/room/input';
import { gameHostId } from '@/core/room/room';
import { getStore } from '@/core/storage/store';
import { findGame } from '@/games/registry';

/** A heart, laugh or boo. It flies over every screen and is not saved anywhere. */
export const POST = (req: NextRequest, { params }: { params: Promise<{ code: string }> }) => answer(async () => {
  const store = getStore(), code = parseCode((await params).code), room = code && (await store.get(code));
  if (!room) return notFound();
  const id = playerIdOf(device(req).secret, room.code), who = room.players.find((p) => p.id === id), game = findGame(room.game);
  const k = Number(((await readJson(req, 100)) as { k?: unknown } | null)?.k);
  const ok = who && game && room.play && settingValue(game, room.settings, 'react') && gameHostId(room) !== id && Number.isInteger(k) && k >= 0 && k < 7;
  // Too many at once are dropped without an error message.
  if (ok && (await store.hits(`react:${id}`, 3_000, 1)) <= 12) await store.publish(room.code, { k, who: who.name });
  return NextResponse.json({ ok: true });
});
