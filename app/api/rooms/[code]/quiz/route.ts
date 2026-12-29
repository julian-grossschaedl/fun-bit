import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { answer, device, guardSpeed, notFound, playerIdOf, readJson } from '@/core/realtime/server';
import { parseCode } from '@/core/room/input';
import { setContent } from '@/core/room/room';
import { RuleError } from '@/core/room/types';
import { getStore } from '@/core/storage/store';
import { checkContent } from '@/games/server';

/** The lobby host puts a quiz into the room. Everyone else only ever hears its name and size. */
export const POST = (req: NextRequest, { params }: { params: Promise<{ code: string }> }) => answer(async () => {
  const store = getStore(), code = parseCode((await params).code), room = code && (await store.get(code));
  if (!room) return notFound();
  const id = playerIdOf(device(req).secret, room.code);
  if (room.hostId !== id) throw new RuleError('Only the host can do that.');
  await guardSpeed(`quiz:${id}`, 30, 60_000);
  const checked = checkContent(room.game, await readJson(req, 2_000_000));
  if (!checked) throw new RuleError('That is not a quiz.');

  const ref = randomBytes(12).toString('hex');
  let before: string[] = [];
  await store.putContent(ref, checked.content);
  try {
    const next = await store.update(room.code, (r) => {
      if (r.game !== room.game) throw new RuleError('The host picked another game.');
      before = [r.contentRef, r.contentOld ?? ''];
      return setContent(r, checked.info, ref, id, Date.now());
    });
    if (!next) { await store.dropContent(ref); return notFound(); }
  } catch (e) {
    await store.dropContent(ref);
    throw e;
  }
  for (const old of before) if (old) await store.dropContent(old);
  return NextResponse.json({ ok: true });
});
