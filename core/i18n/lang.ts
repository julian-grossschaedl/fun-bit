'use client';
// The language of this device. English texts are the keys, so the code stays readable: t('Start game').
//
// Every device has its own language. The server always speaks English; its messages are translated here as well,
// because `t` also recognizes finished sentences ("Needs 4 players. You have 2.") by their pattern.
import { KEY } from './early';
import { createElement, Fragment, useEffect, useLayoutEffect, useSyncExternalStore, type ReactNode } from 'react';

export type Lang = 'en' | 'de';
export type Words = Record<string, string>;
type Params = Record<string, string | number | null | undefined>;

export const LANGS: [Lang, string][] = [['en', 'English'], ['de', 'Deutsch']];

let now: Lang = 'en';
let words: Words = {};
let patterns: { find: RegExp; names: string[]; to: string }[] = [];
let known = new Map<string, string>();
/** Texts without a translation. The browser tests check that it stays empty. */
export const missing = new Set<string>();
const listeners = new Set<() => void>();

const escape = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fill = (text: string, params?: Params) => (params ? text.replace(/\{(\w+)\}/g, (all, k: string) => (k in params ? String(params[k] ?? '') : all)) : text);

/** Adds German texts. Each game brings its own. */
export function addWords(more: Words) {
  words = { ...words, ...more };
  // Longer patterns first: they are more exact.
  patterns = Object.entries(words).filter(([k]) => /\{\w+\}/.test(k)).sort((a, b) => b[0].replace(/\{\w+\}/g, '').length - a[0].replace(/\{\w+\}/g, '').length)
    .map(([k, to]) => ({ to, names: [...k.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!), find: new RegExp('^' + k.split(/\{\w+\}/).map(escape).join('(.+?)') + '$') }));
  known = new Map();
}

/** "1, 2 and 4", as it appears inside a sentence of the server. */
const part = (x: string) => words[x] ?? (/^[\d, ]+ and \d+$/.test(x) ? x.replace(' and ', ' und ') : x);

function german(text: string): string {
  const own = words[text] ?? known.get(text);
  if (own !== undefined) return own;
  for (const { find, names, to } of patterns) {
    const m = find.exec(text);
    if (!m) continue;
    const out = fill(to, Object.fromEntries(names.map((n, i) => [n, part(m[i + 1]!)])));
    if (known.size > 500) known.clear();
    known.set(text, out);
    return out;
  }
  if (/\p{L}/u.test(text)) missing.add(text);
  return text;
}

/** The text in the language of this device. `{name}` is filled in from `params`. Never call it outside of a render or an event. */
export function t(text: string, params?: Params): string {
  return now === 'en' ? fill(text, params) : fill(params ? words[text] ?? (missing.add(text), text) : german(text), params);
}
/** One or many: tn(2, '{n} board', '{n} boards'). */
export const tn = (n: number, one: string, many: string, params: Params = {}) => t(n === 1 ? one : many, { n, ...params });
/** A sentence with something special inside: rich('Open {url} on your TV.', { url: <b>...</b> }). */
export const rich = (text: string, parts: Record<string, ReactNode>): ReactNode =>
  createElement(Fragment, null, ...(now === 'en' ? text : words[text] ?? (missing.add(text), text)).split(/\{(\w+)\}/).map((x, i) => (i % 2 ? parts[x] : x)));
/** "Pip and Bean", "Pip, Bean and Mochi". */
export const both = (names: string[]) => (names.length < 2 ? names.join('') : t('{a} and {b}', { a: names.slice(0, -1).join(', '), b: names.at(-1) }));
export const lang = () => now;

function use(next: Lang) {
  document.documentElement.lang = next;
  if (next === now) return;
  now = next;
  listeners.forEach((f) => f());
}
/** What this person chose, otherwise the language of the browser. */
function wanted(): Lang {
  try {
    const own = localStorage.getItem(KEY);
    if (own === 'en' || own === 'de') return own;
  } catch { /* private mode */ }
  return navigator.language.toLowerCase().startsWith('de') ? 'de' : 'en';
}
export function setLang(next: Lang) {
  try { localStorage.setItem(KEY, next); } catch { /* private mode: only for this visit */ }
  use(next);
}

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const useLang = (): Lang => useSyncExternalStore(subscribe, lang, () => 'en');

const useEarly = typeof window === 'undefined' ? useEffect : useLayoutEffect;
/** Once at the top of every page. Redraws everything when the language changes, also when another tab changed it. */
export function useLanguage() {
  const current = useLang();
  useEarly(() => {
    use(wanted());
    delete document.documentElement.dataset.wait;
    (window as unknown as { missingWords: Set<string> }).missingWords = missing;
    const other = (e: StorageEvent) => { if (e.key === KEY) use(wanted()); };
    window.addEventListener('storage', other);
    return () => window.removeEventListener('storage', other);
  }, []);
  return current;
}
