'use client';
import { t } from '@/core/i18n/lang';
import type { CSSProperties, PointerEvent } from 'react';
import { hexOf, type Hsl } from '../quiz-file/color';

const css = (h: number, s: number, l: number) => `hsl(${h},${s}%,${l}%)`;
const bar = (stops: string[]) => ({ background: `linear-gradient(90deg,${stops.join(',')})` });

/** Field to tap in, a big sample and three sliders. Also used by players in the game. */
export function ColorPicker({ value: c, onChange }: { value: Hsl; onChange: (c: Hsl) => void }) {
  const at = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(0.999, (e.clientX - box.left) / box.width)), y = Math.max(0, Math.min(1, (e.clientY - box.top) / box.height));
    onChange({ h: Math.round(x * 360), l: Math.round(94 - y * 86), s: c.s < 8 ? 90 : c.s });
  };
  const hex = hexOf(c);
  const rows: [string, keyof Hsl, number, string[]][] = [
    [t('Color'), 'h', 359, [0, 60, 120, 180, 240, 300, 360].map((h) => css(h, 90, 55))],
    [t('Strength'), 's', 100, [css(c.h, 0, c.l), css(c.h, 100, c.l)]],
    [t('Light'), 'l', 100, [css(c.h, c.s, 0), css(c.h, c.s, 50), css(c.h, c.s, 100)]],
  ];
  return (
    <>
      <div className="pick">
        <svg className="pad" viewBox="0 0 24 9" preserveAspectRatio="none" shapeRendering="crispEdges" aria-hidden="true"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); at(e); }} onPointerMove={(e) => { if (e.buttons) at(e); }}>
          {Array.from({ length: 9 * 24 }, (_, i) => {
            const x = i % 24, y = Math.floor(i / 24);
            return <rect key={i} x={x} y={y} width="1" height="1" fill={css(x * 15 + 7, Math.max(c.s, 8), 92 - y * 10)} />;
          })}
        </svg>
        <span className="pin" style={{ left: (c.h / 360) * 100 + '%', top: Math.max(0, Math.min(100, ((94 - c.l) / 86) * 100)) + '%', background: hex }} />
      </div>
      <div className="pkr">
        <span className="px pksw" role="img" aria-label={t('Your color, {hex}', { hex })} style={{ '--face': hex } as CSSProperties} />
        <div className="pks">
          {rows.map(([label, key, max, stops]) => (
            <label className="pkl" key={key}><span>{label}</span><input type="range" min={0} max={max} step={1} value={c[key]} style={bar(stops)} onChange={(e) => onChange({ ...c, [key]: +e.target.value })} /></label>
          ))}
        </div>
      </div>
    </>
  );
}
