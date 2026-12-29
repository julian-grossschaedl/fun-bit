'use client';
// Web Audio sounds, no files. Settings are saved on this device only.
import { useSyncExternalStore } from 'react';
import { SOUNDS, type SoundDef } from './sound-data';

export type SoundKind = 'buzz' | 'game' | 'react' | 'ui';
export type SoundSettings = { mute: boolean; vol: number; snd: Record<SoundKind, boolean> };

const KEY = 'funbit-sound';
const DEFAULTS: SoundSettings = { mute: false, vol: 50, snd: { buzz: true, game: true, react: true, ui: true } };
let current: SoundSettings | null = null;
const listeners = new Set<() => void>();

function load(): SoundSettings {
  if (current) return current;
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
    const vol = typeof k.vol === 'number' && k.vol >= 0 && k.vol <= 100 ? k.vol : DEFAULTS.vol;
    return (current = { mute: !!k.mute, vol, snd: { ...DEFAULTS.snd, ...k.snd } });
  } catch {
    return (current = DEFAULTS);
  }
}

export function setSound(change: Partial<SoundSettings>) {
  current = { ...load(), ...change };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* private mode: only for this visit */ }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useSound = () => useSyncExternalStore(subscribe, load, () => DEFAULTS);

/** Quiet sounds that the prototype did not have (decision 39). Much softer than the game sounds, because they come often. */
const SOFT: Record<string, [kind: SoundKind, ...SoundDef]> = {
  // Buttons
  tap: ['ui', [[520, 0, 0.03]], 'triangle', 0.035],
  select: ['ui', [[620, 0, 0.03], [830, 0.035, 0.04]], 'triangle', 0.035],
  close: ['ui', [[520, 0, 0.03], [390, 0.035, 0.04]], 'triangle', 0.035],
  // People
  join: ['ui', [[523, 0, 0.07], [659, 0.07, 0.07], [784, 0.14, 0.12]], 'triangle', 0.06],
  leave: ['ui', [[587, 0, 0.08], [440, 0.08, 0.08], [349, 0.16, 0.14]], 'triangle', 0.055],
  ready: ['ui', [[784, 0, 0.05], [1047, 0.06, 0.09]], 'triangle', 0.05],
  unready: ['ui', [[659, 0, 0.05], [494, 0.06, 0.08]], 'triangle', 0.045],
  crown: ['ui', [[659, 0, 0.06], [784, 0.06, 0.06], [1047, 0.12, 0.06], [1319, 0.18, 0.14]], 'triangle', 0.06],
  // The game
  count: ['game', [[440, 0, 0.09]], 'triangle', 0.08],
  go: ['game', [[880, 0, 0.09], [1175, 0.09, 0.18]], 'triangle', 0.08],
  hint: ['game', [[988, 0, 0.05], [1319, 0.06, 0.05], [1568, 0.12, 0.1]], 'sine', 0.07],
  timeup: ['game', [[494, 0, 0.12], [392, 0.14, 0.12], [294, 0.28, 0.22]], 'triangle', 0.09],
  turn: ['game', [[659, 0, 0.07], [988, 0.09, 0.14]], 'triangle', 0.08],
};

let audio: AudioContext | null = null;
function context(): AudioContext {
  audio ??= new AudioContext();
  if (audio.state === 'suspended') void audio.resume();
  return audio;
}

/** Before the first tap the browser keeps quiet, and would play everything at once afterwards. */
const awake = () => navigator.userActivation?.hasBeenActive ?? true;

/** Plays notes made on the spot, 8-bit style. */
export function tone(notes: [freq: number, at: number, len: number][], type: OscillatorType = 'square', loud = 0.06, kind: SoundKind = 'game') {
  const s = load();
  if (s.mute || !s.vol || !s.snd[kind] || !awake()) return;
  try {
    const A = context(), vol = (loud * s.vol) / 50;
    for (const [freq, at, len] of notes) {
      const o = A.createOscillator(), g = A.createGain(), t = A.currentTime + at;
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.004);
      g.gain.setValueAtTime(vol, t + len * 0.7);
      g.gain.linearRampToValueAtTime(0, t + len);
      o.connect(g).connect(A.destination);
      o.start(t);
      o.stop(t + len);
    }
  } catch { /* no audio on this device */ }
}

/** Plays a sound by name. "right" is the run of little bells. */
export function play(name: string) {
  const s = load(), def = SOUNDS[name];
  const soft = SOFT[name];
  if (soft) return tone(soft[1], soft[2], soft[3], soft[0]);
  if (name !== 'right') return def && tone(...def);
  if (s.mute || !s.vol || !s.snd.game || !awake()) return;
  try { bells(context(), (0.16 * s.vol) / 50); } catch { /* no audio on this device */ }
}

function bells(A: AudioContext, vol: number) {
  const t0 = A.currentTime + 0.01, tick = A.createBuffer(1, Math.floor(A.sampleRate * 0.012), A.sampleRate), d = tick.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const notes = [[784, 0, 0.16, 0.7], [1047, 0.065, 0.18, 0.8], [1319, 0.13, 0.22, 0.9], [2093, 0.215, 0.75, 1], [1568, 0.215, 0.6, 0.45]] as const;
  const parts = [[1, 1, 'triangle', 1], [2, 0.28, 'sine', 0.6], [3.01, 0.13, 'sine', 0.35], [5.4, 0.05, 'sine', 0.15]] as const;
  for (const [freq, at, len, loud] of notes) {
    const t = t0 + at;
    for (const [mult, gain, type, ring] of parts) {
      const o = A.createOscillator(), v = A.createGain(), l = len * ring;
      o.type = type;
      o.frequency.setValueAtTime(freq * mult, t);
      v.gain.setValueAtTime(0.0001, t);
      v.gain.exponentialRampToValueAtTime(vol * loud * gain, t + 0.003);
      v.gain.exponentialRampToValueAtTime(0.0001, t + l);
      o.connect(v).connect(A.destination);
      o.start(t);
      o.stop(t + l + 0.02);
    }
    const n = A.createBufferSource(), h = A.createBiquadFilter(), v = A.createGain();
    n.buffer = tick;
    h.type = 'highpass';
    h.frequency.setValueAtTime(4000, t);
    v.gain.setValueAtTime(vol * 0.55 * loud, t);
    n.connect(h).connect(v).connect(A.destination);
    n.start(t);
  }
}
