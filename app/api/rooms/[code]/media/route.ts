import { NextResponse, type NextRequest } from 'next/server';
import { mediaProblem, type MediaKind } from '@/core/media/limits';
import { saveMedia, sweepMedia } from '@/core/media/store';
import { answer, device, guardSpeed, notFound, playerIdOf } from '@/core/realtime/server';
import { parseCode } from '@/core/room/input';
import { RuleError } from '@/core/room/types';
import { getStore } from '@/core/storage/store';

/** The lobby host uploads one picture, sound or video. The body is the file itself. */
export const POST = (req: NextRequest, { params }: { params: Promise<{ code: string }> }) => answer(async () => {
  const code = parseCode((await params).code), room = code && (await getStore().get(code));
  if (!room) return notFound();
  const id = playerIdOf(device(req).secret, room.code);
  if (room.hostId !== id) throw new RuleError('Only the host can do that.');
  const kind = req.nextUrl.searchParams.get('kind') as MediaKind | null;
  if (kind !== 'pic' && kind !== 'snd' && kind !== 'vid') throw new RuleError('That did not work.');
  const type = req.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
  const problem = mediaProblem(kind, type, Number(req.headers.get('content-length')) || 1);
  if (problem) throw new RuleError(problem);
  if (!req.body) throw new RuleError('This file is empty.');
  await guardSpeed(`media:${id}`, 400, 10 * 60_000);
  await sweepMedia(Date.now());
  return NextResponse.json({ url: await saveMedia(kind, type, req.body) });
});
