import { NextResponse, type NextRequest } from 'next/server';
import { answer, device, guardGuessing, notFound, originOf, playerIdOf } from '@/core/realtime/server';
import { parseCode } from '@/core/room/input';
import { gameHostId } from '@/core/room/room';
import { viewRoom } from '@/core/room/view';
import { getStore } from '@/core/storage/store';
import { awayPlayers, contextFor } from '@/games/session';

const BEAT_MS = 15_000;
/** Vercel stops every request after `maxDuration` seconds. Before that, the browser is asked to connect again. */
export const maxDuration = 300;
const RENEW_MS = 240_000;

/**
 * Live updates. Sends the full view of this one person on connect and after every change.
 * `event: gone` = you are not in this room (any more), stop listening. `event: fx` = a reaction.
 * `event: away` = names of hosts who lost the connection. `event: beat` = answer with POST /here, so we know you are still there.
 * `event: renew` = connect again now, this stream ends soon.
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
      let open = true, unsubscribe = () => {}, away = '', sent = 0, last = '';
      const began = Date.now();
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
        sent = room.version;
        const now = Date.now(), view = viewRoom(room, viewer, now, origin, await contextFor(room)), same = JSON.stringify({ ...view, now: 0 });
        // Nothing new for this person. Sending it anyway would tell them that someone did something in secret.
        if (same === last) return;
        last = same;
        write(`data: ${JSON.stringify(view)}\n\n`);
      };
      // One at a time, so an older view is never sent after a newer one. Changes in between are sent together.
      let busy = false, more = false;
      const send = async () => {
        if (busy) { more = true; return; }
        busy = true;
        try { do { more = false; await sendNow(); } while (more && open); } catch { close(); /* the browser connects again */ } finally { busy = false; }
      };
      const checkIn = async () => {
        if (Date.now() - began > RENEW_MS) { tell('renew', 0); return close(); }
        // Not marked as seen here: this stream can stay open long after a phone lost its connection.
        tell('beat', 0);
        const room = await store.get(code);
        // Safety net, in case the news about a change got lost.
        if (!room || room.version !== sent) await send();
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
      if (viewer !== 'tv') await store.seen(code, id, Date.now());
      await send();
      await checkIn().catch(close);
    },
    cancel: () => stop(),
  });
  return new NextResponse(stream, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' },
  });
});
