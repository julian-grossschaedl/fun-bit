'use client';
// The browser side: send actions with POST, receive my own view through Server-Sent Events.
import { useCallback, useEffect, useRef, useState } from 'react';
import { better, measure, type Clock } from './clock';
import type { MediaKind } from '../media/limits';
import type { Look, RoomAction } from '../room/types';
import type { RoomView } from '../room/view';

type Answer<T> = { ok: true; data: T } | { ok: false; missing: boolean; error: string };

async function call<T>(url: string, body?: unknown, timeout?: number): Promise<Answer<T>> {
  try {
    const signal = timeout ? AbortSignal.timeout(timeout) : undefined;
    const res = await fetch(url, body === undefined ? { cache: 'no-store' }
      : { method: 'POST', signal, ...(body instanceof Blob ? { headers: { 'Content-Type': body.type }, body } : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, data };
    return { ok: false, missing: res.status === 404, error: typeof data.error === 'string' && res.status === 400 ? data.error : 'That did not work. Try again.' };
  } catch {
    return { ok: false, missing: false, error: 'No connection to the server.' };
  }
}

type Profile = { name: string; look: Look };
export const hostParty = (who: Profile) => call<{ code: string }>('/api/rooms', who);
export const joinParty = (code: string, who: Profile) => call<{ code: string }>(`/api/rooms/${code}/join`, who);
export const lookUp = (code: string) => call<{ host: string; joined: boolean }>(`/api/rooms/${encodeURIComponent(code)}`);

/** Gives a quiz to the room. Its media must already be uploaded. */
export const sendQuiz = (code: string, quiz: unknown) => call<unknown>(`/api/rooms/${code}/quiz`, quiz);
export async function uploadMedia(code: string, kind: MediaKind, file: Blob): Promise<Answer<{ url: string }>> {
  const to = `/api/rooms/${code}/media?kind=${kind}`;
  const ticket = await call<{ put?: string; url?: string }>(`${to}&ticket`, { type: file.type, bytes: file.size });
  if (!ticket.ok) return ticket;
  const { put, url } = ticket.data;
  if (!put || !url) return call<{ url: string }>(to, file);
  // Straight to Vercel Blob.
  const res = await fetch(put, { method: 'PUT', body: file, headers: { 'x-content-type': file.type, 'x-vercel-blob-access': 'private' } }).catch(() => null);
  return res?.ok ? { ok: true, data: { url } } : { ok: false, missing: false, error: 'The upload did not work. Try again.' };
}

/** The game host changes a question of the running game. */
export const changeQuestion = (code: string, change: unknown) => call<unknown>(`/api/rooms/${code}/question`, change);

export type Reaction = { k: number; who: string };
export type Gone = 'removed' | 'missing';

/** The server says something at least every 15 seconds. After this long without a word the connection is dead. */
const SILENCE_MS = 35_000;
/** Back on the screen and a beat is late: do not wait any longer. */
const BEAT_LATE_MS = 17_000;
/** Shorter breaks are fixed before anyone notices, so they are not worth a message. */
const HICCUP_MS = 2_000;

/** Keeps my view of a room up to date. Reconnects by itself and then gets the full view again. */
export function useRoom(code: string, onGone: (why: Gone) => void, tv = false) {
  const [view, setView] = useState<RoomView | null>(null);
  const [online, setOnline] = useState(true);
  const [error, setError] = useState('');
  /** Names of hosts who lost the connection. */
  const [away, setAway] = useState<string[]>([]);
  const onReaction = useRef<((r: Reaction) => void) | null>(null);
  /** Server clock minus my clock. */
  const [skew, setSkew] = useState(0);
  const gone = useRef(onGone);
  useEffect(() => { gone.current = onGone; });

  useEffect(() => {
    let clock: Clock | null = null, source: EventSource | undefined, over = false, heard = Date.now();
    let retry: ReturnType<typeof setTimeout> | undefined, worry: ReturnType<typeof setTimeout> | undefined;
    const drift = () => Date.now() - performance.now();
    let steady = drift();
    /** Asks the server for its time. The answer to a beat brings it along. */
    const sync = async (beat = false) => {
      const asked = Date.now(), from = performance.now();
      const res = await (beat ? call<{ now: number }>(`/api/rooms/${code}/here`, {}, 10_000) : call<{ now: number }>('/api/time'));
      if (over || !res.ok || typeof res.data.now !== 'number') return;
      clock = better(clock, measure(asked, performance.now() - from, res.data.now));
      setSkew(clock.skew);
    };
    const up = () => { heard = Date.now(); clearTimeout(worry); worry = undefined; setOnline(true); };
    const down = () => { worry ??= setTimeout(() => setOnline(false), HICCUP_MS); };
    const stop = () => { clearTimeout(retry); source?.close(); };
    const end = (why: Gone) => { if (!over) { over = true; stop(); gone.current(why); } };
    const open = () => {
      if (over) return;
      stop();
      heard = Date.now();
      const mine = source = new EventSource(`/api/rooms/${code}/events${tv ? '?tv' : ''}`);
      source.onopen = up;
      source.onmessage = (e) => {
        const next: RoomView = JSON.parse(e.data);
        up();
        // Good enough until the first real measurement.
        if (!clock) setSkew(next.now - Date.now());
        setView((old) => (old && old.version > next.version ? old : next));
      };
      source.addEventListener('fx', (e) => onReaction.current?.(JSON.parse((e as MessageEvent).data)));
      source.addEventListener('beat', () => { up(); void sync(!tv); });
      source.addEventListener('renew', open);
      source.addEventListener('away', (e) => setAway(JSON.parse((e as MessageEvent).data)));
      source.addEventListener('gone', (e) => end(JSON.parse((e as MessageEvent).data)));
      source.onerror = () => {
        if (over || source !== mine) return;
        down();
        // The browser retries by itself, except after an error page. Then find out if the room still exists.
        if (mine.readyState !== EventSource.CLOSED) return;
        retry = setTimeout(async () => {
          const res = await lookUp(code);
          if (over || source !== mine) return;
          if (!res.ok && res.missing) end('missing'); else open();
        }, 1500);
      };
    };
    open();
    const first = [0, 1000, 3000].map((ms) => setTimeout(() => void sync(), ms));
    // The clock of this device was changed, or it slept: measure again at once.
    const clockWatch = setInterval(() => {
      if (Math.abs(drift() - steady) < 200) return;
      steady = drift();
      clock = null;
      void sync();
    }, 1000);
    // A phone that was asleep or changed its network often does not notice that the old connection is dead.
    const check = () => { if (!document.hidden && Date.now() - heard > SILENCE_MS) { down(); open(); } };
    const wake = () => { if (!document.hidden && (source?.readyState !== EventSource.OPEN || Date.now() - heard > BEAT_LATE_MS)) open(); };
    const watch = setInterval(check, 5_000);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('pageshow', wake);
    window.addEventListener('online', open);
    window.addEventListener('offline', down);
    return () => {
      over = true;
      stop();
      clearTimeout(worry);
      clearInterval(watch);
      clearInterval(clockWatch);
      first.forEach(clearTimeout);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('pageshow', wake);
      window.removeEventListener('online', open);
      window.removeEventListener('offline', down);
    };
  }, [code, tv]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(''), 3500);
    return () => clearTimeout(t);
  }, [error]);

  const line = useRef<Promise<unknown>>(Promise.resolve()), waiting = useRef(new Map<string, Promise<boolean>>());
  /**
   * Sends one action. Actions of one person go out one after another, so they always arrive in the order of the taps.
   * The same action again while the first is still on its way is a double tap and is not sent twice.
   * `fast` skips the line, for the buzzer.
   */
  const send = useCallback((action: RoomAction, fast = false): Promise<boolean> => {
    const key = JSON.stringify(action), old = waiting.current.get(key);
    if (old) return old;
    const go = async () => {
      const res = await call(`/api/rooms/${code}/action`, action, 10_000);
      if (!res.ok) setError(res.error);
      return res.ok;
    };
    const mine = (fast ? go() : line.current.then(go)).finally(() => waiting.current.delete(key));
    waiting.current.set(key, mine);
    if (!fast) line.current = mine;
    return mine;
  }, [code]);
  const react = useCallback((k: number) => void call(`/api/rooms/${code}/react`, { k }, 5_000), [code]);

  return { view, online, error, skew, send, react, onReaction, away };
}
