import { NextResponse, type NextRequest } from 'next/server';
import { answer, device, guardSpeed, notFound, playerIdOf } from '@/core/realtime/server';
import { parseCode } from '@/core/room/input';
import { getStore } from '@/core/storage/store';

/** The answer to a `beat` from the events stream: this player is really still there. */
export const POST = (req: NextRequest, { params }: { params: Promise<{ code: string }> }) => answer(async () => {
  const store = getStore(), code = parseCode((await params).code), room = code && (await store.get(code));
  if (!room) return notFound();
  const id = playerIdOf(device(req).secret, room.code);
  await guardSpeed(`here:${id}`, 60, 60_000);
  if (room.players.some((p) => p.id === id)) await store.seen(room.code, id, Date.now());
  return NextResponse.json({ now: Date.now() });
});
