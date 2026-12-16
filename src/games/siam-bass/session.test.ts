import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalDemoWalletProvider, InsufficientFundsError } from '../../core/wallet';
import {
  createRocketMulberry32,
  PerceivedGrowthRocketStore,
  TripleRocketOutcomeProvider,
  TRIPLE_ROCKET_POTS_STORAGE_KEY,
} from '../triple-rocket/math';
import { SiamSession, growthKey } from './session';

function mockStorage() {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
    removeItem: (k: string) => data.delete(k),
  });
  return data;
}
afterEach(() => vi.unstubAllGlobals());

describe('SIAM BASS · shared rules', () => {
  it('matches the reference for seeded grids, activations, wheels, respins and final balance at two stakes', async () => {
    const data = mockStorage();
    const wallet = new LocalDemoWalletProvider({ initialBalance: 100000 });
    const session = new SiamSession(wallet, createRocketMulberry32(27));
    const provider = new TripleRocketOutcomeProvider(createRocketMulberry32(27));
    const store = new PerceivedGrowthRocketStore({ persist: false });
    let balance = 100000,
      natural = 0;
    for (let i = 0; i < 800; i++) {
      const bet = i % 2 ? 5 : 10;
      const buy = i === 798 ? 'SINGLE_ROCKET' : i === 799 ? 'TRIPLE_POP' : undefined;
      const result = buy ? provider.buyPass(bet, buy, store) : provider.spinBase(bet, store);
      const current = await session.start(bet, { buy });
      expect(current).toEqual(result);
      if (!buy && result.holdAndWinInit) natural++;
      balance += result.baseWin - (buy === 'SINGLE_ROCKET' ? 80 : buy ? 200 : 1) * bet;
      let h = result.holdAndWinInit;
      while (h && (h.active || h.pendingWheelSpins)) {
        if (h.pendingWheelSpins) {
          const wheel = provider.spinWheel(h);
          expect((await session.wheel()).result).toEqual(wheel);
          h = wheel.state;
        } else {
          const step = provider.stepHoldRespin(h);
          expect((await session.respin()).step).toEqual(step);
          h = step.state;
        }
      }
      balance += (h?.totalBonusMult ?? 0) * bet;
      expect(await wallet.getBalance()).toBeCloseTo(balance, 2);
    }
    expect(natural).toBeGreaterThan(0);
    expect(data.has(growthKey)).toBe(true);
    expect(data.has(TRIPLE_ROCKET_POTS_STORAGE_KEY)).toBe(false);
    for (const bet of [5, 10])
      expect(session.growth.getRocketsForBet(bet)).toEqual(store.getRocketsForBet(bet));
  });

  it('prevents simultaneous wagers, preserves the bonus on reload and settles once', async () => {
    mockStorage();
    const wallet = new LocalDemoWalletProvider();
    let game = new SiamSession(wallet, createRocketMulberry32(29));
    const request = { buy: 'TRIPLE_POP', idempotencyKey: 'buy-001' } as const;
    const pending = game.start(10, request);
    expect(game.start(10, request)).toBe(pending);
    await expect(game.start(10)).rejects.toThrow();
    const result = await pending;
    expect(await wallet.getBalance()).toBe(8000 + result.baseWin);
    expect(await game.start(10, request)).toEqual(result);
    const stale = game;
    const saved = game.hold;
    game = new SiamSession(wallet);
    expect(game.hold).toEqual(saved);
    await expect(game.respin()).rejects.toThrow();
    await expect(game.start(10)).rejects.toThrow();
    let total = 0;
    while (game.hold)
      total = (game.hold.pendingWheelSpins ? await game.wheel() : await game.respin()).total;
    expect(await wallet.getBalance()).toBeCloseTo(8000 + total);
    expect(await wallet.getHistory()).toHaveLength(1);
    expect(new SiamSession(wallet).hold).toBeNull();
    await expect(stale.wheel()).rejects.toThrow('already advanced');
    await expect(game.wheel()).rejects.toThrow();
  });

  it('isolates Director cues and rejected debits from saved progress, history and credits', async () => {
    const data = mockStorage();
    const wallet = new LocalDemoWalletProvider({ initialBalance: 5 });
    const game = new SiamSession(wallet);
    await expect(game.start(10)).rejects.toBeInstanceOf(InsufficientFundsError);
    for (const cue of [
      'STAGE_3_ALL',
      'GRAND_WHEEL',
      'POP_SINGLE_PURPLE',
      'TRIPLE_POP',
      'GRAND_15_OF_15',
    ] as const) {
      await game.start(10, { cue });
      while (game.hold) {
        if (game.hold.pendingWheelSpins) await game.wheel();
        else await game.respin();
      }
    }
    expect(await wallet.getHistory()).toEqual([]);
    expect(data.size).toBe(0);
    expect(await wallet.getBalance()).toBe(5);
  });
});
