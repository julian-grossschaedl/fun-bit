import { NextResponse, type NextRequest } from 'next/server';
import { answer, device, guardSpeed, playerIdOf, randomCode, readJson, withDevice } from '@/core/realtime/server';
import { parseProfile } from '@/core/room/input';
import { newRoom } from '@/core/room/room';
import { getStore } from '@/core/storage/store';
import { GAMES } from '@/games/registry';
import { stockInfo } from '@/games/server';

/** Host a party. */
export const POST = (req: NextRequest) => answer(async () => {
  const d = device(req), who = parseProfile(await readJson(req));
  await guardSpeed(`create:${d.secret}`, 10, 60_000);
  for (;;) {
    const code = randomCode();
    const made = await getStore().create(newRoom(code, { id: playerIdOf(d.secret, code), ...who }, GAMES[0], stockInfo, Date.now()));
    if (made) await getStore().seen(code, playerIdOf(d.secret, code), Date.now());
    if (made) return withDevice(NextResponse.json({ code }), req, d);
  }
});
