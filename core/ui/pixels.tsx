import type { CSSProperties } from 'react';
import type { Look } from '../room/types';
import { ART } from './avatar-data';
import { ICONS, type IconName } from './icon-data';

/** A pixel icon. `s` is the size of one pixel. */
export function Icon({ name, s = 2 }: { name: IconName; s?: number }) {
  const i = ICONS[name];
  return (
    <svg aria-hidden="true" width={i.w * s} height={i.h * s} viewBox={`0 0 ${i.w} ${i.h}`} shapeRendering="crispEdges">
      <path d={i.d} fill="currentColor" />
    </svg>
  );
}

type Layer = { fill: string; d: string };
const cache = new Map<string, Layer[]>();

/** Draws an avatar into one path per color. Same steps as `draw` in the prototype. */
export function draw(look: Look): Layer[] {
  const key = look.join();
  const old = cache.get(key);
  if (old) return old;
  const [body, color, face, hat] = look, ink = '#2A1248', top = 9;
  const grid: (string | null)[][] = Array.from({ length: 25 }, () => Array<string | null>(20).fill(null));
  const mask = ART.bodies[body]!.split('/').map((r) => r + [...r].reverse().join(''));
  const on = (x: number, y: number) => mask[y]?.[x] === '#';
  const [base, dark, light] = ART.colors[color]!;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 20; x++) if (on(x, y)) {
    const inside = on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1);
    grid[y + top]![x] = !inside ? ink
      : !on(x + 2, y) || !on(x, y + 2) || (y > 10 && y < 14 && !on(x, y + 3)) ? dark
        : (!on(x - 2, y) && y < 9) || (!on(x, y - 2) && x < 9) ? light : base;
  }
  const stamp = (art: string, at: number) => art.split('/').forEach((r, y) => [...r].forEach((c, x) => {
    const row = grid[at + y];
    if (c !== '.' && row) row[x + (20 - r.length) / 2] = ART.ch[c]!;
  }));
  stamp(ART.faces[face]!, top + (body === 'drop' ? 6 : 5) - (body === 'ghost' || body === 'toast' ? 1 : 0));
  const hatArt = ART.hats[hat]!;
  if (hatArt) stamp(hatArt, top + (['drop', 'cat', 'bear'].includes(body) ? 3 : 1) + (hat === 'phones' ? 5 : 0) - hatArt.split('/').length + 1);

  const by = new Map<string, string>();
  grid.forEach((row, y) => {
    for (let x = 0; x < 20;) {
      const c = row[x];
      let n = 1;
      while (x + n < 20 && row[x + n] === c) n++;
      if (c) by.set(c, `${by.get(c) ?? ''}M${x} ${y}h${n}v1h-${n}z`);
      x += n;
    }
  });
  const layers = [...by].map(([fill, d]) => ({ fill, d }));
  cache.set(key, layers);
  return layers;
}

export function Avatar({ look, bob = false, style }: { look: Look; bob?: boolean; style?: CSSProperties }) {
  return (
    <svg aria-hidden="true" className={bob ? 'av bob' : 'av'} style={style} viewBox="0 0 20 25" shapeRendering="crispEdges">
      {draw(look).map((l) => <path key={l.fill} d={l.d} fill={l.fill} />)}
    </svg>
  );
}

const star = (left: number, top: number, delay: number) => (
  <span className="star" style={{ left: left + '%', top: top + '%', animationDelay: delay + 's' }} />
);

export function Background() {
  return (
    <div className="bg" aria-hidden="true">
      {star(7, 38, 0)}{star(18, 12, -1)}{star(84, 17, -2)}{star(93, 44, -0.5)}{star(71, 5, -1.6)}
      <img className="cloud c1" src="/art/cloud1.png" alt="" style={{ top: '9%', width: 192, height: 80, animationDelay: '-12s' }} />
      <img className="cloud c2" src="/art/cloud2.png" alt="" style={{ top: '26%', width: 128, height: 56, animationDuration: '120s', animationDelay: '-84s' }} />
      <img className="cloud c3" src="/art/cloud1.png" alt="" style={{ top: '47%', width: 144, height: 60, animationDuration: '140s', animationDelay: '-118s' }} />
      <div className="hills" />
    </div>
  );
}
