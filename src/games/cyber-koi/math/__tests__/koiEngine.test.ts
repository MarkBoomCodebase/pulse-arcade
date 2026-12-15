import { describe, expect, it } from 'vitest';
import type { KoiCell, KoiGridMatrix, KoiSymbolId } from '../../types';
import {
  KOI_BASE_MULTIPLIERS,
  KOI_COLS,
  KOI_FS_MULTIPLIERS,
  KOI_PAYTABLE,
  KOI_PAYTABLE_INFO,
  KOI_ROWS,
  KoiDemoOutcomeProvider,
  applyKoiCascade,
  classifyKoiWinTier,
  createKoiMulberry32,
  evaluateKoiWays,
  getKoiBuyFeatureCost,
  getKoiEffectiveBet,
  resolveKoiSpinFromGrid,
  resolveKoiSpinSync,
} from '../index';

function mk(symbol: KoiSymbolId, isGold = false): KoiCell {
  return { symbol, isGold };
}

function gridFromRows(
  r0: [KoiCell, KoiCell, KoiCell, KoiCell, KoiCell],
  r1: [KoiCell, KoiCell, KoiCell, KoiCell, KoiCell],
  r2: [KoiCell, KoiCell, KoiCell, KoiCell, KoiCell],
  r3: [KoiCell, KoiCell, KoiCell, KoiCell, KoiCell],
): KoiGridMatrix {
  const grid: KoiGridMatrix = [];
  for (let col = 0; col < KOI_COLS; col++) {
    grid.push([r0[col], r1[col], r2[col], r3[col]]);
  }
  return grid;
}

describe('CYBER KOI FORTUNE — 5x4 1,024-Ways Math & Gold-Wild Conversion', () => {
  it('calculates exact 1,024-ways payouts with WILD substitution on Reels 2–4', () => {
    // KOI_GOLD on Col0 (2), Col1 (1 + 1 WILD = 2), Col2 (1 WILD = 1) => 2*2*1 = 4 ways of 3-of-a-kind
    const grid = gridFromRows(
      [mk('KOI_GOLD'), mk('KOI_GOLD'), mk('WILD'), mk('CHAR'), mk('WIND')],
      [mk('KOI_GOLD'), mk('WILD'), mk('CHAR'), mk('BAMBOO'), mk('CIRCLE')],
      [mk('BAMBOO'), mk('CIRCLE'), mk('WIND'), mk('CHAR'), mk('BAMBOO')],
      [mk('CHAR'), mk('WIND'), mk('CIRCLE'), mk('WIND'), mk('CIRCLE')],
    );

    const wins = evaluateKoiWays(grid, 40, 2); // baseDenom = 1, mult = 2
    const koiWin = wins.find((w) => w.symbol === 'KOI_GOLD');
    expect(koiWin).toBeDefined();
    expect(koiWin?.reelCount).toBe(3);
    expect(koiWin?.ways).toBe(4);
    expect(koiWin?.basePayout).toBe(KOI_PAYTABLE.KOI_GOLD[3] * 4);
    expect(koiWin?.multipliedPayout).toBe(KOI_PAYTABLE.KOI_GOLD[3] * 4 * 2);
  });

  it('morphs winning GOLD-PLATED tiles IN PLACE into WILD instead of popping them', () => {
    const grid = gridFromRows(
      [mk('FAN'), mk('FAN', true), mk('FAN', true), mk('CHAR'), mk('WIND')],
      [mk('BAMBOO'), mk('CIRCLE'), mk('COIN'), mk('CHAR'), mk('BAMBOO')],
      [mk('CHAR'), mk('KOI_GOLD'), mk('CIRCLE'), mk('WIND'), mk('CIRCLE')],
      [mk('WIND'), mk('INGOT'), mk('CHAR'), mk('CIRCLE'), mk('BAMBOO')],
    );

    const wins = evaluateKoiWays(grid, 20, 1);
    expect(wins).toHaveLength(1);
    const rng = createKoiMulberry32(42);
    const { nextGrid, removedPositions, transformedToWilds } = applyKoiCascade(
      grid,
      wins,
      false,
      false,
      rng,
    );

    // Col 0 Row 0 (non-gold FAN) popped -> removed
    expect(removedPositions).toEqual([{ col: 0, row: 0 }]);
    // Col 1 Row 0 & Col 2 Row 0 (gold FAN) transformed IN PLACE into WILD!
    expect(transformedToWilds).toEqual([
      { col: 1, row: 0 },
      { col: 2, row: 0 },
    ]);
    expect(nextGrid[1][0]).toEqual({ symbol: 'WILD', isGold: false });
    expect(nextGrid[2][0]).toEqual({ symbol: 'WILD', isGold: false });
  });

  it('guarantees 100% Gold-Plated regular tiles on Reel 3 (col 2) in Free Spins', () => {
    const outcome = resolveKoiSpinSync({
      bet: 10,
      isFreeSpin: true,
      seed: 123456,
    });
    for (let row = 0; row < KOI_ROWS; row++) {
      const cell = outcome.initialGrid[2][row];
      if (cell.symbol !== 'WILD' && cell.symbol !== 'SCATTER') {
        expect(cell.isGold).toBe(true);
      }
    }
  });

  it('computes Ante Bet (+25%), Buy Feature (75x), and Win Tiers accurately', () => {
    expect(KOI_PAYTABLE_INFO).toHaveLength(10);
    expect([...KOI_BASE_MULTIPLIERS]).toEqual([1, 2, 3, 5]);
    expect([...KOI_FS_MULTIPLIERS]).toEqual([2, 4, 6, 10]);
    expect(getKoiEffectiveBet(10, false)).toBe(10);
    expect(getKoiEffectiveBet(10, true)).toBe(12.5);
    expect(getKoiBuyFeatureCost(10)).toBe(750);
    expect(classifyKoiWinTier(0, 10)).toBe('NONE');
    expect(classifyKoiWinTier(25, 10)).toBe('COMBO');
    expect(classifyKoiWinTier(60, 10)).toBe('BIG');
    expect(classifyKoiWinTier(180, 10)).toBe('MEGA');
    expect(classifyKoiWinTier(400, 10)).toBe('EUPHORIA');
  });

  it('produces deterministic Director sales showcases via async KoiDemoOutcomeProvider', async () => {
    const provider = new KoiDemoOutcomeProvider({ simulatedLatencyMs: 0 });
    const goldChain = await provider.resolveSpin({
      bet: 10,
      isFreeSpin: false,
      seed: 101,
      salesTrigger: 'GOLD_CHAIN',
    });
    expect(goldChain.goldTransformationsTotal).toBeGreaterThanOrEqual(2);
    expect(goldChain.steps.length).toBeGreaterThanOrEqual(2);

    const freeSpins = await provider.resolveSpin({
      bet: 10,
      isFreeSpin: false,
      seed: 102,
      salesTrigger: 'FREE_SPINS',
    });
    expect(freeSpins.scatterCount).toBeGreaterThanOrEqual(3);
    expect(freeSpins.freeSpinsAwarded).toBeGreaterThanOrEqual(10);

    const jackpot = await provider.resolveSpin({
      bet: 10,
      isFreeSpin: false,
      seed: 103,
      salesTrigger: 'FORTUNE_JACKPOT',
    });
    expect(jackpot.winTier).toBe('EUPHORIA');
    expect(jackpot.totalWin).toBeGreaterThanOrEqual(400);

    // Ensure resolveKoiSpinFromGrid is pure
    const rng = createKoiMulberry32(77);
    const replay = resolveKoiSpinFromGrid(goldChain.initialGrid, { bet: 10, isFreeSpin: false }, rng, 77);
    expect(replay.steps.length).toBeGreaterThanOrEqual(1);
  });
});

describe('CYBER KOI FORTUNE — Monte Carlo RTP Calibration (80,000 spins)', () => {
  it('delivers combined Base + Free Spins RTP around 96.8% with strong Gold-Wild action', () => {
    const SPIN_COUNT = Number(process.env.KOI_SIM_SPINS ?? 80_000);
    const BET = 10;
    let totalWagered = 0;
    let baseReturned = 0;
    let fsReturned = 0;
    let baseWins = 0;
    let fsSessions = 0;
    let totalGoldMorphs = 0;

    for (let i = 0; i < SPIN_COUNT; i++) {
      totalWagered += BET;
      const base = resolveKoiSpinSync({
        bet: BET,
        isFreeSpin: false,
        anteBet: false,
        seed: 700_000 + i,
      });
      baseReturned += base.totalWin;
      totalGoldMorphs += base.goldTransformationsTotal;
      if (base.totalWin > 0) baseWins++;

      let rem = base.freeSpinsAwarded;
      if (rem > 0) {
        fsSessions++;
        let fsIdx = 0;
        while (rem > 0 && fsIdx < 120) {
          rem--;
          const fs = resolveKoiSpinSync({
            bet: BET,
            isFreeSpin: true,
            seed: 95_000_000 + i * 200 + fsIdx,
          });
          fsReturned += fs.totalWin;
          totalGoldMorphs += fs.goldTransformationsTotal;
          rem += fs.freeSpinsAwarded;
          fsIdx++;
        }
      }
    }

    const totalRtp = ((baseReturned + fsReturned) / totalWagered) * 100;
    const baseRtp = (baseReturned / totalWagered) * 100;
    const fsRtp = (fsReturned / totalWagered) * 100;
    const hitRate = (baseWins / SPIN_COUNT) * 100;
    const avgFsX = fsSessions > 0 ? fsReturned / (fsSessions * BET) : 0;

    console.info(
      `[CYBER KOI Monte Carlo ${SPIN_COUNT} spins] RTP=${totalRtp.toFixed(2)}% (Base=${baseRtp.toFixed(2)}% + FS=${fsRtp.toFixed(2)}%) | HitRate=${hitRate.toFixed(2)}% | FSSessions=${fsSessions} (avg ${avgFsX.toFixed(1)}x) | GoldMorphs=${totalGoldMorphs}`,
    );

    expect(totalRtp).toBeGreaterThanOrEqual(92.5);
    expect(totalRtp).toBeLessThanOrEqual(100.5);
    expect(hitRate).toBeGreaterThanOrEqual(24);
    expect(hitRate).toBeLessThanOrEqual(44);
    expect(totalGoldMorphs).toBeGreaterThan(SPIN_COUNT * 0.15);
  }, 25_000);
});
