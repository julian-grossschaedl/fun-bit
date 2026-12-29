'use client';
// The quiet sounds around the game: buttons, people coming and going, the countdown.
import { useEffect, useRef } from 'react';
import { COUNTDOWN_MS } from '../room/types';
import type { RoomView } from '../room/view';
import { play } from './sound';

/** One soft tap for every button. The buzzer and the reactions have their own sounds. */
export function useButtonSounds() {
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const b = e.target instanceof Element ? e.target.closest<HTMLElement>('.party button, .party label.btn') : null;
      if (!b || b.matches(':disabled, .buzz, .rx')) return;
      const label = b.getAttribute('aria-label') ?? b.textContent ?? '';
      play(/^(Close|Cancel|Done|Back|Keep|Stay|Schließen|Abbrechen|Fertig|Zurück|Behalten|Bleiben)(?!\p{L})/u.test(label.trim()) ? 'close' : b.matches('[aria-pressed], [role=switch]') ? 'select' : 'tap');
    };
    // Before the button does its work, because it may be gone afterwards.
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, []);
}

/** The one sound for what changed in the room, or nothing. */
export function roomSound(a: RoomView, b: RoomView): string {
  const had = new Set(a.players.map((p) => p.id)), has = new Set(b.players.map((p) => p.id));
  if (b.me && b.hostId === b.me && a.hostId !== b.me) return 'crown';
  if (b.players.some((p) => !had.has(p.id))) return 'join';
  if (a.players.some((p) => !has.has(p.id))) return 'leave';
  if (b.startAt !== null || a.startAt !== null) return '';
  const was = new Map(a.players.map((p) => [p.id, p.ready])), turned = b.players.filter((p) => was.get(p.id) !== p.ready);
  if (turned.length) return turned.some((p) => p.ready) ? 'ready' : 'unready';
  return b.players.some((p) => a.teamOf[p.id] !== b.teamOf[p.id]) ? 'select' : '';
}

export function useRoomSounds(view: RoomView | null, skew: number) {
  const old = useRef<RoomView | null>(null), clock = useRef(skew);
  useEffect(() => { clock.current = skew; }, [skew]);
  useEffect(() => {
    const a = old.current;
    old.current = view;
    const name = a && view && a !== view ? roomSound(a, view) : '';
    if (name) play(name);
  }, [view]);

  // 3, 2, 1, go. Nothing for someone who comes in later.
  const startAt = view?.startAt ?? null;
  useEffect(() => {
    if (startAt === null) return;
    const left = startAt - (Date.now() + clock.current), step = COUNTDOWN_MS / 3;
    const timers = [3, 2, 1, 0].map((n) => [n, left - n * step] as const).filter(([, wait]) => wait > -300)
      .map(([n, wait]) => setTimeout(() => play(n ? 'count' : 'go'), Math.max(0, wait)));
    return () => timers.forEach(clearTimeout);
  }, [startAt]);
}
