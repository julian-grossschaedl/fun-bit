import { NextResponse, type NextRequest } from 'next/server';
import { answer, device, guardGuessing, notFound, playerIdOf, readJson, withDevice } from '@/core/realtime/server';
import { parseCode, parseProfile } from '@/core/room/input';
import { join } from '@/core/room/room';
import { getStore } from '@/core/storage/store';
import { changeRoom } from '@/games/session';

export const POST = (req: NextRequest, { params }: { params: Promise<{ code: string }> }) => answer(async () => {
  await guardGuessing(req, false);
  const d = device(req), who = parseProfile(await readJson(req)), code = parseCode((await params).code);
  const room = code && (await changeRoom(code, (r, ctx) => join(r, { id: playerIdOf(d.secret, r.code), ...who }, Date.now(), ctx)));
  if (!room) {
    await guardGuessing(req, true);
    return notFound();
  }
  await getStore().seen(room.code, playerIdOf(d.secret, room.code), Date.now());
  return withDevice(NextResponse.json({ code: room.code }), req, d);
});
