'use client';
// Saved quizzes in this browser (IndexedDB), pictures and sounds included.
import type { Lang } from '@/core/i18n/lang';
import { cleanQuiz, isEmbedded, type Quiz } from './quiz';

export type Work = { quiz: Quiz; dirty: boolean };
type Row = { id: string; at: number; quiz: Quiz };

let opened: Promise<IDBDatabase> | null = null;
function database(): Promise<IDBDatabase> {
  return (opened ??= new Promise((ok, no) => {
    const r = indexedDB.open('fun-bit', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('quizzes', { keyPath: 'id' });
      r.result.createObjectStore('meta');
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { opened = null; no(r.error); };
  }));
}

async function run<T>(store: 'quizzes' | 'meta', mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const t = (await database()).transaction(store, mode), r = fn(t.objectStore(store));
  return new Promise((ok, no) => {
    // Waits for the whole transaction: only then it is really on the disk.
    t.oncomplete = () => ok(r.result);
    t.onabort = t.onerror = () => no(t.error ?? r.error);
  });
}

export const readSamples = async (lang: Lang): Promise<Quiz[]> =>
  (lang === 'de' ? await import('./samples.de.json') : await import('./samples.json')).default.flatMap((q) => cleanQuiz(q, isEmbedded) ?? []);

/** The same example quiz in the other language: "a" and "a-de". null for own quizzes, and for examples that were changed. */
export async function exampleIn(lang: Lang, quiz: Quiz): Promise<Quiz | null> {
  const from: Lang = lang === 'de' ? 'en' : 'de', same = (await readSamples(from)).find((q) => q.id === quiz.id);
  if (!same || JSON.stringify(same) !== JSON.stringify(quiz)) return null;
  const id = lang === 'de' ? quiz.id + '-de' : quiz.id.replace(/-de$/, '');
  return (await readSamples(lang)).find((q) => q.id === id) ?? null;
}

/** All saved quizzes, oldest first. The first time in a language, its three examples are added. */
export async function readLibrary(lang: Lang): Promise<Quiz[]> {
  const seeded = lang === 'de' ? 'seeded-de' : 'seeded';
  if (!(await run('meta', 'readonly', (s) => s.get(seeded)))) {
    const samples = await readSamples(lang);
    for (const [i, quiz] of samples.entries()) await run('quizzes', 'readwrite', (s) => s.put({ id: quiz.id, at: i, quiz } satisfies Row));
    await run('meta', 'readwrite', (s) => s.put(true, seeded));
  }
  const rows: Row[] = await run('quizzes', 'readonly', (s) => s.getAll());
  return rows.sort((a, b) => a.at - b.at).map((r) => r.quiz);
}

export async function writeQuiz(quiz: Quiz): Promise<void> {
  const old: Row | undefined = await run('quizzes', 'readonly', (s) => s.get(quiz.id));
  await run('quizzes', 'readwrite', (s) => s.put({ id: quiz.id, at: old?.at ?? Date.now(), quiz } satisfies Row));
}
export const removeQuiz = (id: string) => run('quizzes', 'readwrite', (s) => s.delete(id));

/** Changes a quiz on this device, if it is here: the saved one, and the one that is open. */
export async function patchQuiz(id: string, fn: (q: Quiz) => Quiz): Promise<void> {
  const work = await readWork(), row: Row | undefined = await run('quizzes', 'readonly', (s) => s.get(id));
  if (row) await run('quizzes', 'readwrite', (s) => s.put({ ...row, quiz: fn(row.quiz) } satisfies Row));
  if (work?.quiz.id === id) await writeWork({ ...work, quiz: fn(work.quiz) });
  else if (!work && row) await writeWork({ quiz: fn(row.quiz), dirty: false });
}

/** The quiz that is open right now, unsaved changes included, so a reload loses nothing. */
export const readWork = (): Promise<Work | undefined> => run('meta', 'readonly', (s) => s.get('work'));
export const writeWork = (work: Work) => run('meta', 'readwrite', (s) => s.put(work, 'work'));
