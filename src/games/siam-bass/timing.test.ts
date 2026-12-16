import { describe, expect, it } from 'vitest';
import { GRAND_WHEEL_WEDGES } from '../triple-rocket/math';
import { bonusBeat, wheelAngle, countAmount, prizeCues } from './timing';

describe('SIAM BASS presentation', () => {
  it('accelerates then brakes to each awarded wedge, even after a frame stall', () => {
    const n = GRAND_WHEEL_WEDGES.length;
    for (let i = 0; i < n; i++) {
      const at = (seconds: number) => wheelAngle(seconds, i, n);
      const angles = Array.from({ length: 241 }, (_, j) => at(j / 60));
      expect(angles).toEqual([...angles].sort((a, b) => a - b));
      expect(at(0)).toBe(0);
      expect(at(0.2) - at(0.1)).toBeGreaterThan(at(0.1));
      expect(at(3.2) - at(3.1)).toBeLessThan(at(2.1) - at(2));
      expect(at(8 * bonusBeat) + (i * 360) / n).toBeCloseTo(1800, 7);
      expect(at(40)).toBe(at(8 * bonusBeat));
    }
  });
  it('counts up without overshoot and stops at the exact settled amount', () => {
    for (const amount of [0, 0.02, 1.25, 50, 297.16, 51101.4, 9987654.01]) {
      const values = Array.from({ length: 101 }, (_, i) => countAmount(amount, i / 100));
      expect(values).toEqual([...values].sort((a, b) => a - b));
      expect(values[0]).toBe(0);
      expect(values[100]).toBe(amount);
    }
  });
  it('reserves the full-grid finale for a confirmed GRAND', () => {
    expect(prizeCues('total', 0, 10).quiet).toBe(true);
    expect(prizeCues('total', 149, 10).major).toBe(false);
    expect(prizeCues('total', 150, 10).major).toBe(true);
    expect(prizeCues('total', 50000, 10).grand).toBe(false);
    expect(prizeCues('grand', 50000, 10).duration).toBeGreaterThan(
      prizeCues('total', 50000, 10).duration,
    );
  });
});
