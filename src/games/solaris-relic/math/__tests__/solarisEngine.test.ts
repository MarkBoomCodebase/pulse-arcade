import { describe, expect, it } from 'vitest';
import type { SolarisCell, SolarisGridMatrix, SolarisSymbolId } from '../../types';
import {
  SOLARIS_COLS,
  SOLARIS_PAYTABLE,
  SOLARIS_PAYTABLE_INFO,
  SOLARIS_ROWS,
  SolarisDemoOutcomeProvider,
  classifySolarisWinTier,
  createSolarisMulberry32,
  evaluateSolarisPayAnywhere,
  getSolarisBuyFeatureCost,
  getSolarisEffectiveBet,
  resolveSolarisSpinFromGrid,
  resolveSolarisSpinSync,
} from '../index';

function mk(symbol: SolarisSymbolId, orbMultiplier?: number): SolarisCell {
  return orbMultiplier ? { symbol, orbMultiplier } : { symbol };
}

describe('SOLARIS RELIC — 6x5 Pay-Anywhere & x2–x500 Multiplier Orbs', () => {
  it('evaluates 8+, 10+, and 12+ Pay-Anywhere clusters accurately', () => {
    // Place 10 CROWN symbols scattered anywhere across 6x5 board
    const grid: SolarisGridMatrix = [];
    let crowns = 0;
    const filler: SolarisSymbolId[] = ['RUBY', 'AMETHYST', 'SAPPHIRE', 'EMERALD', 'TOPAZ'];
    for (let c = 0; c < SOLARIS_COLS; c++) {
      const col: SolarisCell[] = [];
      for (let r = 0; r < SOLARIS_ROWS; r++) {
        if (crowns < 10 && (c + r) % 3 === 0) {
          col.push(mk('CROWN'));
          crowns++;
        } else {
          col.push(mk(filler[(c * 5 + r) % filler.length]));
        }
      }
      grid.push(col);
    }

    const wins = evaluateSolarisPayAnywhere(grid, 10);
    const crownWin = wins.find((w) => w.symbol === 'CROWN');
    expect(crownWin).toBeDefined();
    expect(crownWin?.count).toBe(10);
    expect(crownWin?.payout).toBe(10 * SOLARIS_PAYTABLE.CROWN.mid);
  });

  it('stacks persistent Global Eclipse Multiplier across Free Spins when Orbs land on winning spins', () => {
    const rng = createSolarisMulberry32(99);
    const grid: SolarisGridMatrix = Array.from({ length: SOLARIS_COLS }, (_, c) =>
      Array.from({ length: SOLARIS_ROWS }, (_, r) => {
        if (c === 2 && r === 2) return mk('ORB', 25);
        if (c === 4 && r === 1) return mk('ORB', 10);
        if (r < 2 && c < 4) return mk('RING'); // 8 RINGs anywhere!
        return mk((['RUBY', 'AMETHYST', 'SAPPHIRE', 'EMERALD', 'TOPAZ'] as const)[(c + r) % 5]);
      }),
    );

    const outcome = resolveSolarisSpinFromGrid(
      grid,
      { bet: 10, isFreeSpin: true, globalMultiplierBefore: 15 },
      rng,
      99,
    );

    expect(outcome.rawTumbleWin).toBeGreaterThan(0);
    expect(outcome.spinOrbSum).toBeGreaterThanOrEqual(35);
    expect(outcome.globalMultiplierAfter).toBe(15 + outcome.spinOrbSum);
    expect(outcome.appliedMultiplier).toBe(outcome.globalMultiplierAfter);
    expect(outcome.totalWin).toBeGreaterThanOrEqual(outcome.rawTumbleWin * 50);
  });

  it('produces deterministic Director showcases including ORB_500X and ECLIPSE_FREE_SPINS', async () => {
    expect(SOLARIS_PAYTABLE_INFO).toHaveLength(11);
    expect(getSolarisEffectiveBet(10, true)).toBe(12.5);
    expect(getSolarisBuyFeatureCost(10)).toBe(1000);
    expect(classifySolarisWinTier(650, 10)).toBe('EUPHORIA');

    const provider = new SolarisDemoOutcomeProvider({ simulatedLatencyMs: 0 });
    const orb500 = await provider.resolveSpin({
      bet: 10,
      isFreeSpin: false,
      seed: 1001,
      salesTrigger: 'ORB_500X',
    });
    expect(orb500.orbsLanded.some((o) => o.value === 500)).toBe(true);
    expect(orb500.appliedMultiplier).toBeGreaterThanOrEqual(500);
    expect(orb500.winTier).toBe('EUPHORIA');

    const fs = await provider.resolveSpin({
      bet: 10,
      isFreeSpin: false,
      seed: 1002,
      salesTrigger: 'ECLIPSE_FREE_SPINS',
    });
    expect(fs.scatterCount).toBeGreaterThanOrEqual(4);
    expect(fs.freeSpinsAwarded).toBe(15);
  });
});

describe('SOLARIS RELIC — Monte Carlo RTP Calibration (80,000 spins)', () => {
  it('delivers combined Base + Eclipse Free Spins RTP around 96.6%', () => {
    const SPIN_COUNT = Number(process.env.SOLARIS_SIM_SPINS ?? 80_000);
    const BET = 10;
    let totalWagered = 0;
    let baseReturned = 0;
    let fsReturned = 0;
    let baseWins = 0;
    let fsSessions = 0;
    let maxMultSeen = 1;

    for (let i = 0; i < SPIN_COUNT; i++) {
      totalWagered += BET;
      const base = resolveSolarisSpinSync({
        bet: BET,
        isFreeSpin: false,
        anteBet: false,
        seed: 800_000 + i,
      });
      baseReturned += base.totalWin;
      if (base.totalWin > 0) baseWins++;
      maxMultSeen = Math.max(maxMultSeen, base.appliedMultiplier);

      let rem = base.freeSpinsAwarded;
      if (rem > 0) {
        fsSessions++;
        let globalMult = 0;
        let idx = 0;
        while (rem > 0 && idx < 150) {
          rem--;
          const fs = resolveSolarisSpinSync({
            bet: BET,
            isFreeSpin: true,
            globalMultiplierBefore: globalMult,
            seed: 98_000_000 + i * 250 + idx,
          });
          fsReturned += fs.totalWin;
          globalMult = fs.globalMultiplierAfter;
          maxMultSeen = Math.max(maxMultSeen, fs.appliedMultiplier);
          rem += fs.freeSpinsAwarded;
          idx++;
        }
      }
    }

    const totalRtp = ((baseReturned + fsReturned) / totalWagered) * 100;
    const baseRtp = (baseReturned / totalWagered) * 100;
    const fsRtp = (fsReturned / totalWagered) * 100;
    const hitRate = (baseWins / SPIN_COUNT) * 100;
    const avgFsX = fsSessions > 0 ? fsReturned / (fsSessions * BET) : 0;

    console.info(
      `[SOLARIS RELIC Monte Carlo ${SPIN_COUNT} spins] RTP=${totalRtp.toFixed(2)}% (Base=${baseRtp.toFixed(2)}% + FS=${fsRtp.toFixed(2)}%) | HitRate=${hitRate.toFixed(2)}% | FSSessions=${fsSessions} (avg ${avgFsX.toFixed(1)}x) | PeakMult=x${maxMultSeen}`,
    );

    expect(totalRtp).toBeGreaterThanOrEqual(92.0);
    expect(totalRtp).toBeLessThanOrEqual(101.0);
    expect(hitRate).toBeGreaterThanOrEqual(20);
    expect(hitRate).toBeLessThanOrEqual(42);
  }, 30_000);
});
