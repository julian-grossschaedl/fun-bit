import { NextResponse, type NextRequest } from 'next/server';
import { answer, device, guardGuessing, notFound, originOf, playerIdOf } from '@/core/realtime/server';
import { parseCode } from '@/core/room/input';
import { gameHostId } from '@/core/room/room';
import { viewRoom } from '@/core/room/view';
import { getStore } from '@/core/storage/store';
import { awayPlayers, contextFor } from '@/games/session';

const BEAT_MS = 15_000;

/**
 * Live updates. Sends the full view of this one person on connect and after every change.
 * `event: gone` = you are not in this room (any more), stop listening. `event: fx` = a reaction.
 * `event: away` = names of hosts who lost the connection.
 */
export const GET = (req: NextRequest, { params }: { params: Promise<{ code: string }> }) => answer(async () => {
  await guardGuessing(req, false);
  const store = getStore(), code = parseCode((await params).code);
  if (!code || !(await store.get(code))) {
    await guardGuessing(req, true);
    return notFound();
  }
  const id = playerIdOf(device(req).secret, code), viewer = req.nextUrl.searchParams.has('tv') ? ('tv' as const) : { id };
  const origin = originOf(req), text = new TextEncoder();

  let stop = () => {};
  const stream = new ReadableStream<Uint8Array>({
    async start(out) {
      let open = true, unsubscribe = () => {}, away = '';
      const close = () => {
        if (!open) return;
        open = false;
        unsubscribe();
        clearInterval(beat);
        try { out.close(); } catch { /* the browser already hung up */ }
      };
      const write = (s: string) => {
        if (open) try { out.enqueue(text.encode(s)); } catch { close(); }
      };
      const tell = (event: string, data: unknown) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      const sendNow = async () => {
        const room = await store.get(code);
        if (!room || (viewer !== 'tv' && !room.players.some((p) => p.id === id))) {
          tell('gone', room ? 'removed' : 'missing');
          return close();
        }
        write(`data: ${JSON.stringify(viewRoom(room, viewer, Date.now(), origin, await contextFor(room)))}\n\n`);
      };
      // One at a time, so an older view is never sent after a newer one. Changes in between are sent together.
      let busy = false, more = false;
      const send = async () => {
        if (busy) { more = true; return; }
        busy = true;
        try { do { more = false; await sendNow(); } while (more && open); } catch { close(); /* the browser connects again */ } finally { busy = false; }
      };
      const checkIn = async () => {
        write(': still here\n\n');
        if (viewer !== 'tv') await store.seen(code, id, Date.now());
        const room = await store.get(code);
        if (!room) return;
        const gone = (await awayPlayers(room, Date.now())).filter((x) => x === room.hostId || x === gameHostId(room));
        const names = room.players.filter((p) => gone.includes(p.id)).map((p) => p.name);
        if (JSON.stringify(names) !== away) { away = JSON.stringify(names); tell('away', names); }
      };
      const beat = setInterval(() => void checkIn().catch(close), BEAT_MS);
      stop = close;
      req.signal.addEventListener('abort', close);
      // Listen first, then send: a change in between is never missed.
      const leave = await store.subscribe(code, (event) => { if (event === undefined) void send(); else tell('fx', event); });
      if (!open) return leave();
      unsubscribe = leave;
      await send();
      await checkIn().catch(close);
    },
    cancel: () => stop(),
  });
  return new NextResponse(stream, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' },
  });
});
