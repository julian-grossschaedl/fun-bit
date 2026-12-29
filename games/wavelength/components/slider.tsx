'use client';
// The slider from 0 to 10. A team shares one: whoever moves it moves it for everybody.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { t } from '@/core/i18n/lang';
import type { WaveAction } from '../rules/apply';
import { TOP } from '../rules/play';

/** Pause between two messages while somebody drags. The server allows 12 a second. */
const GAP_MS = 120;
/** So long after my last move, the slider follows the others again. */
const MINE_MS = 500;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * The number the team points at. My own move is shown at once and sent on the way, only the newest value.
 * The moves of my teammates come from the server. The last move counts, and in the end everyone has what the server has.
 */
export function useSharedPick(n: number, remote: number | null, act?: (a: WaveAction) => Promise<boolean>) {
  const [value, setValue] = useState(remote), [settled, setSettled] = useState(0);
  const moved = useRef(0), wanted = useRef<number | null>(null), busy = useRef(false);
  useEffect(() => {
    const timer = setTimeout(() => { if (wanted.current === null && !busy.current) setValue(remote); }, Math.max(0, MINE_MS - (Date.now() - moved.current)));
    return () => clearTimeout(timer);
  }, [remote, settled]);
  const push = async () => {
    if (busy.current || !act) return;
    busy.current = true;
    while (wanted.current !== null) {
      const pick = wanted.current;
      wanted.current = null;
      await act({ type: 'pick', n, pick });
      await wait(GAP_MS);
    }
    busy.current = false;
    setSettled((x) => x + 1);
  };
  return {
    value,
    move: (pick: number) => {
      moved.current = Date.now();
      setValue(pick);
      wanted.current = pick;
      void push();
    },
    lock: async () => {
      if (value === null || !act) return;
      // The last bit of the way may not be sent yet.
      if (wanted.current !== null) { wanted.current = null; await act({ type: 'pick', n, pick: value }); }
      await act({ type: 'lock', n, pick: value });
    },
  };
}

const at = (n: number) => `${(n / TOP) * 100}%`;

/** With `target`, the slider goes from the guess to the right number, and the guess stays as a small flag. */
export function Slider({ pick, target, onPick }: { pick: number | null; target: number | null; onPick?: (n: number) => void }) {
  const done = target !== null, shown = done ? target : pick ?? TOP / 2;
  return (
    <div className="wls">
      <div className={'wlk' + (onPick ? ' can' : '')} role={onPick ? undefined : 'img'} aria-label={onPick ? undefined : done ? t('The right number is {n}.', { n: target }) : pick === null ? t('Numbers from 0 to 10') : t('The slider is at {n}.', { n: pick })}>
        <div className="wbar" />
        {done && pick !== null && pick !== target && <span className="wgs pf" style={{ left: at(pick) }}>{pick}</span>}
        {onPick && (
          <input type="range" min={0} max={TOP} step={1} value={shown} aria-label={t('Numbers from 0 to 10')} aria-valuetext={pick === null ? t('Not chosen yet') : String(pick)}
            onChange={(e) => onPick(+e.target.value)}
            // A tap in the middle changes nothing, but it means 5.
            onPointerUp={(e) => { if (pick === null) onPick(+e.currentTarget.value); }} />
        )}
        <span className={'px wkn pf' + (done ? ' hit' : pick === null ? ' none' : '')} style={{ left: at(shown), '--from': at(pick ?? TOP / 2) } as CSSProperties}><span>{!done && pick === null ? '?' : shown}</span></span>
      </div>
      <div className="wtk pf" aria-hidden="true">{Array.from({ length: TOP + 1 }, (_, i) => <span key={i} style={{ left: at(i) }}>{i}</span>)}</div>
      <div className="wle"><span>0 = {t('the worst')}</span><span>{t('the best')} = {TOP}</span></div>
    </div>
  );
}
