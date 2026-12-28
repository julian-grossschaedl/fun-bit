import { NextResponse, type NextRequest } from 'next/server';
import { answer, device, guardGuessing, notFound, playerIdOf } from '@/core/realtime/server';
import { parseCode } from '@/core/room/input';
import { getStore } from '@/core/storage/store';

/** For the invite screen: who invites me, and am I already in? */
export const GET = (req: NextRequest, { params }: { params: Promise<{ code: string }> }) => answer(async () => {
  await guardGuessing(req, false);
  const code = parseCode((await params).code), room = code && (await getStore().get(code));
  if (!room) {
    await guardGuessing(req, true);
    return notFound();
  }
  const id = playerIdOf(device(req).secret, room.code);
  return NextResponse.json({ host: room.players.find((p) => p.id === room.hostId)?.name ?? '', joined: room.players.some((p) => p.id === id) });
});
