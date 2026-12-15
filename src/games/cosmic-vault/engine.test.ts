import { describe, expect, it } from 'vitest';
import { LocalDemoWalletProvider } from '../../core/wallet';
import { demo, evaluate, pays, resolve, seeded, tierFor, WILD, CORE } from './engine';
import { playRound } from './round';

describe('Cosmic Laser Vault', () => {
  it('pays left-to-right lasers and substitutes wilds only for regular gems', () => {
    const b = Array(15).fill(CORE);
    b.splice(5, 5, WILD, 2, WILD, 2, CORE);
    expect(evaluate(b)).toEqual([{ cells: [5, 6, 7, 8], factor: pays[2][1] }]);
    b[5] = CORE;
    expect(evaluate(b)).toHaveLength(0);
  });
  it('keeps distinct locks, resets to three, pays only the highest jackpot', () => {
    const rng = seeded(778);
    for (let i = 0; i < 120; i++) {
      const o = resolve(5, rng, true);
      const cells = new Set(o.start.map((c) => c.cell));
      let sum = o.start.reduce((a, c) => a + c.value * c.boost, 0),
        left = 3;
      for (const s of o.steps) {
        expect(left).toBeGreaterThan(0);
        if (s.drop) {
          expect(cells.has(s.drop.cell)).toBe(false);
          cells.add(s.drop.cell);
          sum += s.drop.value * s.drop.boost;
        }
        left = s.drop ? 3 : left - 1;
        expect(s.left).toBe(left);
      }
      expect(cells.size === 15 || left === 0).toBe(true);
      expect(o.win).toBe(5 * (sum + (tierFor(cells.size)?.value ?? 0)));
    }
    expect([7, 8, 10, 12, 15].map((n) => tierFor(n)?.value)).toEqual([undefined, 5, 15, 50, 200]);
  });
  it('covers both natural triggers and all showcases', async () => {
    expect(resolve(10, () => 0.96).start.length).toBe(15);
    expect(resolve(10, () => 0.86).start.length).toBe(15);
    expect((await demo.resolveSpin({ bet: 10, show: 'grand' })).prize?.name).toBe('GRAND');
    expect((await demo.resolveSpin({ bet: 10, show: 'breach' })).prize?.name).toBe('MINOR');
    expect((await demo.resolveSpin({ bet: 10, show: 'lasers' })).win).toBeGreaterThanOrEqual(350);
  });
  it('records one transaction group, never debits previews, rejects insufficient credits', async () => {
    const w = new LocalDemoWalletProvider({ initialBalance: 210 });
    await playRound(w, 10, false, 'grand');
    expect(await w.getBalance()).toBe(210);
    await expect(playRound(w, 100, true)).rejects.toThrow();
    const o = await playRound(w, 10, true);
    expect(await w.getBalance()).toBe(10 + o.win);
    expect(await w.getHistory()).toHaveLength(1);
  });
  it('checks base and feature return over 400,000 seeded spins', () => {
    for (const buy of [false, true]) {
      const r = seeded(917),
        n = 200000;
      let sum = 0,
        hits = 0;
      for (let i = 0; i < n; i++) {
        const o = resolve(1, r, buy);
        sum += o.win / o.fee;
        if (o.win) hits++;
      }
      expect(Math.abs(sum / n - 0.964)).toBeLessThan(buy ? 0.02 : 0.04);
      expect(hits / n).toBeGreaterThan(buy ? 0.999 : 0.22);
    }
  }, 15000);
});
