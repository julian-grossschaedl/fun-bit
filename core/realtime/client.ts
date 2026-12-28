'use client';
// The browser side: send actions with POST, receive my own view through Server-Sent Events.
import { useCallback, useEffect, useRef, useState } from 'react';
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
export const uploadMedia = (code: string, kind: MediaKind, file: Blob) => call<{ url: string }>(`/api/rooms/${code}/media?kind=${kind}`, file);

export type Reaction = { k: number; who: string };
export type Gone = 'removed' | 'missing';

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
    let best = -Infinity, source: EventSource, retry: ReturnType<typeof setTimeout>, over = false;
    const end = (why: Gone) => { if (!over) { over = true; source.close(); gone.current(why); } };
    const open = () => {
      source = new EventSource(`/api/rooms/${code}/events${tv ? '?tv' : ''}`);
      source.onopen = () => setOnline(true);
      source.onmessage = (e) => {
        const next: RoomView = JSON.parse(e.data);
        setOnline(true);
        // A slow message only makes this smaller, so the biggest value is the best guess.
        best = Math.max(best, next.now - Date.now());
        setSkew(best);
        setView((old) => (old && old.version > next.version ? old : next));
      };
      source.addEventListener('fx', (e) => onReaction.current?.(JSON.parse((e as MessageEvent).data)));
      source.addEventListener('away', (e) => setAway(JSON.parse((e as MessageEvent).data)));
      source.addEventListener('gone', (e) => end(JSON.parse((e as MessageEvent).data)));
      source.onerror = () => {
        if (over) return;
        setOnline(false);
        // The browser retries by itself, except after an error page. Then find out if the room still exists.
        if (source.readyState !== EventSource.CLOSED) return;
        retry = setTimeout(async () => {
          const res = await lookUp(code);
          if (over) return;
          if (!res.ok && res.missing) end('missing'); else open();
        }, 1500);
      };
    };
    open();
    return () => { over = true; clearTimeout(retry); source.close(); };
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
