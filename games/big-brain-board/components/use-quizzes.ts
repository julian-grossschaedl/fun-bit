'use client';
// The lobby host's quizzes: the open one, the saved ones, and sending the open one to the room.
import { t as tr, useLang } from '@/core/i18n/lang';
import { useCallback, useEffect, useRef, useState } from 'react';
import { sendQuiz, uploadMedia } from '@/core/realtime/client';
import type { RoomView } from '@/core/room/view';
import { exampleIn, readLibrary, readSamples, readWork, removeQuiz, writeQuiz, writeWork, type Work } from '../quiz-file/library';
import { isExampleArt, mapMedia, newId, newQuiz, type Media, type Quiz } from '../quiz-file/quiz';

const NO_SPACE = 'This browser could not save it. Use "To file" to keep your quiz.';
/** Already uploaded: room code + data URL -> address on the server. */
const uploaded = new Map<string, string>();

export type Quizzes = ReturnType<typeof useQuizzes>;

/** `active` is false while the host has picked another game. */
export function useQuizzes(code: string, view: RoomView, active = true) {
  const isHost = active && view.me === view.hostId;
  const [saved, setSaved] = useState<Quiz[]>([]);
  /** null while loading, or when the room uses a quiz from another player's device. */
  const [work, showWork] = useState<Work | null>(null);
  /** Always the newest version, also for a file upload that started many keystrokes ago. */
  const latest = useRef<Work | null>(null);
  const setWork = useCallback((w: Work) => { latest.current = w; showWork(w); }, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const language = useLang(), spoken = useRef(language);
  const sent = useRef<Quiz | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const roomQuiz = useRef(view);
  useEffect(() => { roomQuiz.current = view; });

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(''), 5000);
    return () => clearTimeout(t);
  }, [error]);

  /** Gives the quiz to the room: first its pictures and sounds, then the questions. */
  const publish = useCallback(async (quiz: Quiz): Promise<boolean> => {
    if (sent.current === quiz) return true;
    setBusy(true);
    // Now, not in a moment: after a quick reload the quiz of the room has to be on this device.
    clearTimeout(timer.current);
    if (latest.current) await writeWork(latest.current).catch(() => setError(tr(NO_SPACE)));
    try {
      const media: Media[] = [];
      mapMedia(quiz, (m) => { if (!isExampleArt(m.u)) media.push(m); return m; });
      for (const m of media) {
        const key = code + m.u;
        if (uploaded.has(key)) continue;
        const res = await uploadMedia(code, m.k, await (await fetch(m.u)).blob());
        if (!res.ok) { setError(`${m.n}: ${tr(res.error)}`); return false; }
        uploaded.set(key, res.data.url);
      }
      const res = await sendQuiz(code, mapMedia(quiz, (m) => ({ ...m, u: uploaded.get(code + m.u) ?? m.u })));
      if (!res.ok) { setError(tr(res.error)); return false; }
      sent.current = quiz;
      return true;
    } catch {
      setError(tr('The quiz could not be sent. Try again.'));
      return false;
    } finally {
      setBusy(false);
    }
  }, [code]);

  const keep = useCallback((next: Work) => {
    setWork(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { writeWork(next).catch(() => setError(tr(NO_SPACE))); }, 300);
  }, [setWork]);

  useEffect(() => {
    if (!isHost) return;
    let over = false;
    const before = latest.current;
    const switched = language !== spoken.current;
    spoken.current = language;
    void (async () => {
      let list: Quiz[], last: Work | undefined;
      try {
        [list, last] = [await readLibrary(language), await readWork()];
      } catch {
        list = await readSamples(language); // no storage, for example in some private windows
      }
      if (over) return;
      setSaved(list);
      // The host was faster than the loading, for example with "New quiz". Keep what they opened.
      if (latest.current !== before) return;
      const { content, isStock, startAt } = roomQuiz.current;
      // An example that was not changed follows the language, also the one every new party starts with.
      const now = last && (isStock || last.quiz.id === content.id) ? last : isStock ? { quiz: (await readSamples('en'))[0]!, dirty: false } : null;
      const other = now && !now.dirty && (isStock || switched) && startAt === null ? await exampleIn(language, now.quiz) : null;
      if (over || latest.current !== before) return;
      if (other) {
        keep({ quiz: other, dirty: false });
        await publish(other);
      } else if (last && (isStock || last.quiz.id === content.id)) {
        setWork(last);
        // A new party starts with the quiz that was open last time. After a reload the room may have an older version.
        if (startAt === null) await publish(last.quiz);
      } else if (isStock) {
        const first = list.find((q) => q.id === content.id) ?? (await readSamples('en'))[0];
        if (!over && first && latest.current === before) { setWork({ quiz: first, dirty: false }); sent.current = first; }
      }
    })();
    return () => { over = true; };
  }, [isHost, publish, setWork, keep, language]);

  const store = async (quiz: Quiz) => {
    try { await writeQuiz(quiz); return true; } catch { setError(tr(NO_SPACE)); return false; }
  };
  const put = (list: Quiz[], q: Quiz) => (list.some((x) => x.id === q.id) ? list.map((x) => (x.id === q.id ? q : x)) : [...list, q]);

  return {
    saved, work, busy, error, publish, say: setError,
    edit: (fn: (q: Quiz) => Quiz) => { if (latest.current) keep({ quiz: fn(latest.current.quiz), dirty: true }); },
    open: (quiz: Quiz) => keep({ quiz, dirty: false }),
    create: () => keep({ quiz: newQuiz(), dirty: true }),
    save: async () => {
      const now = latest.current?.quiz;
      if (!now) return;
      const quiz = { ...now, name: now.name.trim() || tr('Untitled quiz') };
      if (!(await store(quiz))) return;
      setSaved((l) => put(l, quiz));
      // Typed something while it was saving? Then it is not saved yet.
      if (latest.current?.quiz === now) keep({ quiz, dirty: false });
    },
    remove: async (id: string) => {
      await removeQuiz(id).catch(() => {});
      setSaved((l) => l.filter((q) => q.id !== id));
      if (work?.quiz.id === id) keep({ quiz: { ...work.quiz, id: newId() }, dirty: true });
    },
    add: async (list: Quiz[]) => {
      for (const q of list) if (!(await store(q))) return;
      setSaved((l) => list.reduce(put, l));
    },
  };
}
