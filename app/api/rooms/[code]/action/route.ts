import { NextResponse, type NextRequest } from 'next/server';
import { answer, device, guardSpeed, notFound, playerIdOf, readJson } from '@/core/realtime/server';
import { parseAction, parseCode } from '@/core/room/input';
import { applyRoom } from '@/core/room/room';
import { changeRoom } from '@/games/session';

/** One action of one player. The new state comes back through the events stream, never here. */
export const POST = (req: NextRequest, { params }: { params: Promise<{ code: string }> }) => answer(async () => {
  const code = parseCode((await params).code);
  if (!code) return notFound();
  const id = playerIdOf(device(req).secret, code), action = parseAction(await readJson(req));
  await guardSpeed(`act:${id}`, 60, 5_000);
  const room = await changeRoom(code, (r, ctx) => applyRoom(r, action, id, Date.now(), ctx), action.type === 'claim');
  return room === undefined ? notFound() : NextResponse.json({ ok: true });
});
