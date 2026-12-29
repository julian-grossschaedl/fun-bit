import { NextResponse, type NextRequest } from 'next/server';
import { answer, device, guardSpeed, notFound, playerIdOf, readJson } from '@/core/realtime/server';
import { parseCode } from '@/core/room/input';
import { RuleError } from '@/core/room/types';
import { changeQuestion } from '@/games/session';

/** The game host changes one question while the game runs. Its media must already be uploaded. */
export const POST = (req: NextRequest, { params }: { params: Promise<{ code: string }> }) => answer(async () => {
  const code = parseCode((await params).code);
  if (!code) return notFound();
  const id = playerIdOf(device(req).secret, code);
  await guardSpeed(`edit:${id}`, 40, 60_000);
  const x = (await readJson(req, 20_000)) as Record<string, unknown> | null, at = x?.at;
  const n = (v: unknown) => { if (!Number.isInteger(v)) throw new RuleError('That did not work.'); return v as number; };
  if (at !== 'tile' && at !== 'ex' && at !== 'fin') throw new RuleError('That did not work.');
  const room = await changeQuestion(code, id, { at, board: n(x!.board), c: n(x!.c), r: n(x!.r) }, x!.tile);
  return room ? NextResponse.json({ ok: true }) : notFound();
});
