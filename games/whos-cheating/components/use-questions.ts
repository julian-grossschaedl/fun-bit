'use client';
// The host's questions: saved as text in this browser, and sent to the room after every change.
import { useCallback, useEffect, useRef, useState } from 'react';
import { sendQuiz } from '@/core/realtime/client';
import type { RoomView } from '@/core/room/view';

const KEY = 'funbit-cheat-questions';
const load = () => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } };

export type Questions = ReturnType<typeof useQuestions>;

export function useQuestions(code: string, view: RoomView, active: boolean) {
  const [text, setText] = useState(load);
  const [error, setError] = useState('');
  const latest = useRef(text), dirty = useRef(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mayStart = active && view.me === view.hostId && view.isStock;

  const publish = useCallback(async () => {
    clearTimeout(timer.current);
    // Only after a change on this device: the room may use questions of someone else.
    if (!dirty.current) return;
    dirty.current = false;
    const res = await sendQuiz(code, { text: latest.current });
    if (!res.ok) { dirty.current = true; setError(res.error); }
  }, [code]);

  // A new party starts with the questions used last.
  useEffect(() => { if (mayStart && latest.current.trim()) { dirty.current = true; void publish(); } }, [mayStart, publish]);
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(''), 5000);
    return () => clearTimeout(t);
  }, [error]);

  return {
    text, error, say: setError, publish,
    edit: (next: string) => {
      latest.current = next;
      dirty.current = true;
      setText(next);
      try { localStorage.setItem(KEY, next); } catch { /* private mode: only for this visit */ }
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void publish(), 800);
    },
  };
}
