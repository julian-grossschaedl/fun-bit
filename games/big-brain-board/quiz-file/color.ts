// Color math, taken over from the prototype.
export type Hsl = { h: number; s: number; l: number };

export function hexOf({ h, s, l }: Hsl): string {
  const a = ((s / 100) * Math.min(l, 100 - l)) / 100;
  const part = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${part(0)}${part(8)}${part(4)}`.toUpperCase();
}

export function hslOf(hex: string): Hsl {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
  let h = 0;
  if (d) h = hi === r ? ((g - b) / d) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: Math.round((h * 60 + 360) % 360), s: d ? Math.round((100 * d) / (1 - Math.abs(2 * l - 1))) : 0, l: Math.round(l * 100) };
}

type Lab = [number, number, number];
/** OKLab: compares two colors the way eyes do, so "closest" means closest to look at. */
function labOf(hex: string): Lab {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as Lab;
  const L = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), M = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), S = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * L + 0.793617785 * M - 0.0040720468 * S, 1.9779984951 * L - 2.428592205 * M + 0.4505937099 * S, 0.0259040371 * L + 0.7827717662 * M - 0.808675766 * S];
}
export function gap(a: string, b: string): number { const p = labOf(a), q = labOf(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
/** How close, in percent. Only an exact hit is 100. */
export const matchPercent = (a: string, b: string) => (a === b ? 100 : Math.min(99, Math.max(0, Math.round(100 * (1 - gap(a, b) / 0.3)))));
export const inkOn = (hex: string) => (labOf(hex)[0] > 0.62 ? '#2A1248' : '#FFFFFF');
