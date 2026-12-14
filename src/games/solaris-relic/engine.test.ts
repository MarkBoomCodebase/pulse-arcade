import { describe, expect, it, vi } from 'vitest';
import { createDemoWallet, InsufficientFundsError } from '../../core/wallet';
import { bets, clusters, spin } from './engine';

function seeded(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

describe('Solaris full-board spins', () => {
  it('connects five orthogonal neighbors without wrapping or counting diagonals', () => {
    const board = Array.from({ length: 30 }, (_, i) => i + 1);
    for (const i of [3, 4, 5, 6, 7, 14, 21]) board[i] = 0;
    expect(clusters(board)).toEqual([]);
    board[10] = board[16] = 0;
    expect(clusters(board).map((group) => group.sort((a, b) => a - b))).toEqual([
      [3, 4, 5, 10, 16],
    ]);
  });
  it.each([
    [4, 'NONE', 0],
    [1, 'COMBO', 5.4],
    [93, 'BIG', 27],
    [484, 'MEGA', 50.4],
    [1287, 'EUPHORIA', 124.8],
  ] as const)('settles seed %i with tier %s', (seed, tier, total) => {
    const result = spin(10, seeded(seed));
    expect(result.initial).toHaveLength(30);
    expect(result.winTier).toBe(tier);
    expect(result.totalWin).toBe(total);
    expect(clusters(result.board)).toEqual([]);
    expect(result.steps.reduce((sum, step) => sum + step.gain, 0)).toBeCloseTo(total, 2);
  });
  it('preserves the vertical order of surviving symbols and caps the cascade at ×5', () => {
    let capped = false;
    for (let seed = 1; seed <= 150; seed++) {
      const result = spin(10, seeded(seed));
      let board = result.initial;
      for (const [index, step] of result.steps.entries()) {
        capped ||= index >= 5;
        expect(step.multiplier).toBe(Math.min(index + 1, 5));
        for (let col = 0; col < 6; col++) {
          const keep = board.filter((_, i) => i % 6 === col && !step.hit.includes(i));
          expect(step.next.filter((_, i) => i % 6 === col).slice(5 - keep.length)).toEqual(keep);
        }
        board = step.next;
      }
    }
    expect(capped).toBe(true);
  });
  it('scales gross credits with the selected stake and rejects invalid spins', () => {
    for (const bet of bets) expect(spin(bet, seeded(1287)).totalWin).toBeCloseTo(bet * 12.48, 2);
    expect(() => spin(0)).toThrow(RangeError);
    expect(() => spin(10, () => 0)).toThrow(/limit/);
  });
});

describe('Solaris demo credit settlement', () => {
  const entry = {
    id: 'test-spin',
    gameId: 'solaris-relic',
    bet: 10,
    totalWin: 5.4,
    timestamp: 100,
    maxMultiplier: 1,
    winTier: 'COMBO',
    triggeredFreeSpins: false,
  } as const;
  it('commits each spin once, notifying listeners only after history and balance agree', () => {
    const wallet = createDemoWallet({ initialBalance: 10 });
    const listener = vi.fn();
    wallet.subscribe(listener);
    const result = wallet.settleDemoSpin(entry);
    expect(result.balance).toBe(5.4);
    expect(result.history).toEqual([entry]);
    expect(wallet.settleDemoSpin(entry)).toEqual(result);
    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith(result);
    expect(() => wallet.settleDemoSpin({ ...entry, id: 'next' })).toThrow(InsufficientFundsError);
    expect(wallet.getSnapshot()).toEqual(result);
  });
  it('does not modify the wallet when an amount is invalid', () => {
    const wallet = createDemoWallet();
    const before = wallet.getSnapshot();
    for (const value of [NaN, -1, Infinity]) {
      expect(() => wallet.settleDemoSpin({ ...entry, totalWin: value })).toThrow();
      expect(() => wallet.settleDemoSpin({ ...entry, bet: value })).toThrow();
    }
    expect(wallet.getSnapshot()).toEqual(before);
  });
});
