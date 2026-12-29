import { describe, expect, it } from 'vitest';
import { better, measure } from './clock';

describe('clock', () => {
  it('finds the difference to the server, in both directions', () => {
    expect(measure(1000, 100, 61_050).skew).toBe(60_000);
    expect(measure(61_000, 100, 1050).skew).toBe(-60_000);
  });
  it('keeps the most exact measurement, but not forever', () => {
    const good = measure(0, 20, 510), slow = measure(5000, 900, 5900);
    expect(better(good, slow)).toBe(good);
    expect(better(slow, good)).toBe(good);
    const later = measure(70_000, 60, 70_530);
    expect(better(good, later)).toBe(later);
  });
  it('follows a clock that was changed, forwards and backwards', () => {
    const before = measure(0, 20, 10);
    for (const jump of [-90_000, 90_000]) {
      const after = measure(5000 + jump, 200, 5100);
      expect(better(before, after).skew).toBe(-jump);
    }
  });
});
