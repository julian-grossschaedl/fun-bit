'use client';
import { useEffect, useRef, type PointerEvent } from 'react';

const HOLD_MS = 250, SLOP = 6, EDGE = 48;

/**
 * Drag and drop with a mouse, a pen or a finger. Browsers' own drag and drop does not work with a finger.
 * Give the thing `onPointerDown={(e) => start(e, item)}` and the class `drag`, and every place `data-drop="name"`.
 * A finger has to hold for a moment first, so swiping still scrolls. Escape cancels.
 * `scope` = the classes the copy under the pointer needs around it to look right.
 */
export function useDrag<T>(scope: string, fits: (item: T, place: string) => boolean, onDrop: (item: T, place: string) => void) {
  const latest = useRef({ fits, onDrop }), stop = useRef<(() => void) | null>(null), dragging = useRef(false);
  useEffect(() => { latest.current = { fits, onDrop }; });
  useEffect(() => {
    // Has to be there before the finger comes down, otherwise the browser scrolls instead.
    const still = (e: TouchEvent) => { if (dragging.current && e.cancelable) e.preventDefault(); };
    window.addEventListener('touchmove', still, { passive: false });
    return () => { window.removeEventListener('touchmove', still); stop.current?.(); };
  }, []);

  return (e: PointerEvent<HTMLElement>, item: T) => {
    const source = e.currentTarget, party = source.closest<HTMLElement>('.party'), button = (e.target as Element).closest('button');
    if (e.button !== 0 || !e.isPrimary || !party || (button && button !== source)) return;
    stop.current?.();
    const id = e.pointerId, touch = e.pointerType === 'touch', box = source.getBoundingClientRect(), from = { x: e.clientX, y: e.clientY };
    let at = from, ghost: HTMLElement | null = null, over: HTMLElement | null = null, frame = 0;

    const mark = (place: HTMLElement | null) => {
      if (place === over) return;
      over?.removeAttribute('data-over');
      over = place;
      over?.setAttribute('data-over', '');
    };
    const draw = () => {
      if (!ghost) return;
      const p = party.getBoundingClientRect();
      ghost.style.left = box.left - p.left + at.x - from.x + 'px';
      ghost.style.top = box.top - p.top + at.y - from.y + 'px';
      const place = document.elementFromPoint(at.x, at.y)?.closest<HTMLElement>('[data-drop]') ?? null;
      mark(place && latest.current.fits(item, place.dataset.drop!) ? place : null);
    };
    // Near the edge of a long list, the list scrolls along. Not when the thing was picked up there and did not move that way.
    const scroll = () => {
      for (let el = source.parentElement; el && el !== party; el = el.parentElement) {
        if (el.scrollHeight <= el.clientHeight || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
        const r = el.getBoundingClientRect(), by = at.y < r.top + EDGE && at.y < from.y - SLOP * 2 ? -8 : at.y > r.bottom - EDGE && at.y > from.y + SLOP * 2 ? 8 : 0;
        if (by) { el.scrollTop += by; draw(); }
        break;
      }
      frame = requestAnimationFrame(scroll);
    };
    const begin = () => {
      dragging.current = true;
      const wrap = document.createElement('div'), copy = source.cloneNode(true) as HTMLElement;
      wrap.className = scope + ' dragwrap';
      wrap.setAttribute('aria-hidden', 'true');
      wrap.inert = true;
      copy.removeAttribute('data-drop');
      copy.classList.add('dragged');
      copy.style.width = box.width + 'px';
      copy.style.height = box.height + 'px';
      wrap.append(copy);
      party.append(wrap);
      ghost = copy;
      source.setAttribute('data-dragging', '');
      party.setAttribute('data-drag', '');
      draw();
      scroll();
    };
    const hold = touch ? setTimeout(begin, HOLD_MS) : undefined;

    const end = () => {
      clearTimeout(hold);
      cancelAnimationFrame(frame);
      mark(null);
      ghost?.parentElement?.remove();
      source.removeAttribute('data-dragging');
      party.removeAttribute('data-drag');
      dragging.current = false;
      stop.current = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('contextmenu', menu);
    };
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== id) return;
      at = { x: ev.clientX, y: ev.clientY };
      if (!ghost && Math.hypot(at.x - from.x, at.y - from.y) > SLOP) {
        // A busy device can run the timer late, so the times of the events decide.
        if (touch && ev.timeStamp - e.timeStamp < HOLD_MS) return end();
        clearTimeout(hold);
        begin();
      }
      draw();
    };
    const up = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== id) return;
      const place = over?.dataset.drop, dragged = !!ghost;
      end();
      if (!dragged) return;
      // Letting go is not a click on whatever is there.
      const noClick = (c: MouseEvent) => { c.stopPropagation(); c.preventDefault(); };
      window.addEventListener('click', noClick, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', noClick, true), 50);
      if (place !== undefined) latest.current.onDrop(item, place);
    };
    const cancel = (ev: globalThis.PointerEvent) => { if (ev.pointerId === id) end(); };
    const key = (ev: KeyboardEvent) => { if (ghost && ev.key === 'Escape') { ev.stopPropagation(); end(); } };
    const menu = (ev: Event) => { if (touch) ev.preventDefault(); };
    stop.current = end;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key, true);
    window.addEventListener('contextmenu', menu);
  };
}
