import { NextResponse, type NextRequest } from 'next/server';
import { mediaProblem, type MediaKind } from '@/core/media/limits';
import { saveMedia, sweepMedia, uploadTicket } from '@/core/media/store';
import { answer, device, guardSpeed, notFound, playerIdOf, readJson } from '@/core/realtime/server';
import { parseCode } from '@/core/room/input';
import { gameHostId } from '@/core/room/room';
import { RuleError } from '@/core/room/types';
import { getStore } from '@/core/storage/store';

/**
 * The lobby host, or the game host during a game, uploads one picture, sound or video, in two steps:
 * `?kind=pic&ticket` with `{ type, bytes }` asks where to put it. The answer is a link to Vercel Blob, or `{}`:
 * then the file itself comes here as the body of a second request, without `ticket`.
 */
export const POST = (req: NextRequest, { params }: { params: Promise<{ code: string }> }) => answer(async () => {
  const code = parseCode((await params).code), room = code && (await getStore().get(code));
  if (!room) return notFound();
  const id = playerIdOf(device(req).secret, room.code);
  if (room.hostId !== id && !(room.play && gameHostId(room) === id)) throw new RuleError('Only the host can do that.');
  const kind = req.nextUrl.searchParams.get('kind') as MediaKind | null;
  if (kind !== 'pic' && kind !== 'snd' && kind !== 'vid') throw new RuleError('That did not work.');
  if (req.nextUrl.searchParams.has('ticket')) {
    const ask = (await readJson(req, 500)) as { type?: unknown; bytes?: unknown } | null, mime = String(ask?.type);
    const no = mediaProblem(kind, mime, Number(ask?.bytes) || 0);
    if (no) throw new RuleError(no);
    await guardSpeed(`media:${id}`, 400, 10 * 60_000);
    return NextResponse.json((await uploadTicket(kind, mime)) ?? {});
  }
  const type = req.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
  const problem = mediaProblem(kind, type, Number(req.headers.get('content-length')) || 1);
  if (problem) throw new RuleError(problem);
  if (!req.body) throw new RuleError('This file is empty.');
  await guardSpeed(`file:${id}`, 400, 10 * 60_000);
  await sweepMedia(Date.now());
  return NextResponse.json({ url: await saveMedia(kind, type, req.body) });
});
