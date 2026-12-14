import { describe, expect, it } from 'vitest';
import type { DriftGridMatrix, DriftSymbolId } from '../../types';
import {
  BASE_GEAR_MULTIPLIERS,
  DRIFT_ALL_SYMBOLS,
  DRIFT_BET_LEVELS,
  DRIFT_GRID_COLS,
  DRIFT_GRID_ROWS,
  DRIFT_PAYLINES,
  DRIFT_PAYLINE_COLORS,
  DRIFT_PAYLINE_COUNT,
  DRIFT_PAYLINE_DEFINITIONS,
  DRIFT_PAYTABLE,
  DRIFT_PAYTABLE_INFO,
  DRIFT_RGS_INTEGRATION_SPEC,
  DriftDemoOutcomeProvider,
  FREE_SPIN_GEAR_MULTIPLIERS,
  GEAR_LABELS,
  MAX_GEAR_INDEX,
  NITRO_MAX,
  NITRO_PASS_MULTIPLIER,
  NITRO_PER_CASCADE,
  applyDriftCascadeGravity,
  classifyDriftWinTier,
  createDriftMulberry32,
  evaluateDriftPaylines,
  getDriftPaylineColor,
  getNitroPassCost,
  resolveDriftSpinFromGrid,
  resolveDriftSpinSync,
} from '../index';

/**
 * Helper to construct a 5x4 DriftGridMatrix from 4 visual rows (each row has 5 columns).
 */
function gridFrom4Rows(
  row0: [DriftSymbolId, DriftSymbolId, DriftSymbolId, DriftSymbolId, DriftSymbolId],
  row1: [DriftSymbolId, DriftSymbolId, DriftSymbolId, DriftSymbolId, DriftSymbolId],
  row2: [DriftSymbolId, DriftSymbolId, DriftSymbolId, DriftSymbolId, DriftSymbolId],
  row3: [DriftSymbolId, DriftSymbolId, DriftSymbolId, DriftSymbolId, DriftSymbolId],
): DriftGridMatrix {
  const grid: DriftGridMatrix = [];
  for (let col = 0; col < DRIFT_GRID_COLS; col++) {
    grid.push([row0[col], row1[col], row2[col], row3[col]]);
  }
  return grid;
}

describe('NEON DRIFT TURBO 40 Drift Beams & Automotive Paytable', () => {
  it('defines 40 strictly distinct 5x4 paylines with approved racing neon accents', () => {
    expect(DRIFT_PAYLINES).toHaveLength(DRIFT_PAYLINE_COUNT);
    expect(DRIFT_PAYLINE_DEFINITIONS).toHaveLength(40);

    const uniqueKeys = new Set<string>();
    const allowedColors = new Set<string>(DRIFT_PAYLINE_COLORS);

    for (let i = 0; i < DRIFT_PAYLINE_DEFINITIONS.length; i++) {
      const def = DRIFT_PAYLINE_DEFINITIONS[i];
      expect(def.id).toBe(i + 1);
      expect(def.index).toBe(i);
      expect(def.rows).toHaveLength(DRIFT_GRID_COLS);
      for (const row of def.rows) {
        expect(row).toBeGreaterThanOrEqual(0);
        expect(row).toBeLessThan(DRIFT_GRID_ROWS);
      }
      expect(allowedColors.has(def.color)).toBe(true);
      expect(getDriftPaylineColor(i)).toBe(def.color);
      uniqueKeys.add(def.rows.join('-'));
    }

    expect(uniqueKeys.size).toBe(40);
  });

  it('exposes all 10 automotive symbols, bet levels, gear ladder, and Nitro Pass 80x pricing', () => {
    expect(DRIFT_PAYTABLE_INFO).toHaveLength(10);
    expect(DRIFT_PAYTABLE_INFO.map((p) => p.id).sort()).toEqual(
      [...DRIFT_ALL_SYMBOLS].sort(),
    );
    expect([...DRIFT_BET_LEVELS]).toEqual([1, 2, 5, 10, 20, 50, 100, 200]);
    expect([...GEAR_LABELS]).toEqual([
      '1ST',
      '2ND',
      '3RD',
      '4TH',
      '5TH',
      '6TH',
      'NITRO',
    ]);
    expect([...BASE_GEAR_MULTIPLIERS]).toEqual([1, 2, 4, 8, 15, 25, 25]);
    expect([...FREE_SPIN_GEAR_MULTIPLIERS]).toEqual([1, 2, 4, 8, 15, 25, 50]);
    expect(NITRO_PASS_MULTIPLIER).toBe(80);
    expect(getNitroPassCost(10)).toBe(800);
    expect(getNitroPassCost(20)).toBe(1600);
  });

  it('classifies DriftWinTiers cleanly at exact boundaries', () => {
    expect(classifyDriftWinTier(0, 10)).toBe('NONE');
    expect(classifyDriftWinTier(0.25, 10)).toBe('DRIFT_COMBO');
    expect(classifyDriftWinTier(49.99, 10)).toBe('DRIFT_COMBO');
    expect(classifyDriftWinTier(50, 10)).toBe('TURBO_WIN');
    expect(classifyDriftWinTier(149.99, 10)).toBe('TURBO_WIN');
    expect(classifyDriftWinTier(150, 10)).toBe('SUPER_DRIFT');
    expect(classifyDriftWinTier(349.99, 10)).toBe('SUPER_DRIFT');
    expect(classifyDriftWinTier(350, 10)).toBe('APEX_OVERDRIVE');
    expect(classifyDriftWinTier(2500, 10)).toBe('APEX_OVERDRIVE');
  });
});

describe('5x4 Drift Beam Payline Evaluation & NOS Wild Substitution', () => {
  it('evaluates exact left-to-right 40-line payouts (lineBet = bet / 40) with accentColor', () => {
    const grid = gridFrom4Rows(
      ['GT', 'V8', 'HELMET', 'GT', 'V8'],
      ['TURBO', 'TURBO', 'TURBO', 'TURBO', 'S1'],
      ['RS', 'S1', 'ENGINE', 'RS', 'S1'],
      ['GT', 'V8', 'RIM', 'GT', 'V8'],
    );

    const wins = evaluateDriftPaylines(grid, 40, 4);
    expect(wins).toHaveLength(1);
    expect(wins[0].lineIndex).toBe(0);
    expect(wins[0].symbol).toBe('TURBO');
    expect(wins[0].count).toBe(4);
    expect(wins[0].basePayout).toBe(DRIFT_PAYTABLE.TURBO[4]);
    expect(wins[0].multipliedPayout).toBe(DRIFT_PAYTABLE.TURBO[4] * 4);
    expect(wins[0].accentColor).toBe(getDriftPaylineColor(0));
  });

  it('awards strictly higher payout between pure NOS and substituted symbol, and blocks APEX', () => {
    // Pure 3x NOS (30) beats 4x S1 (10)
    const gridPure = gridFrom4Rows(
      ['GT', 'V8', 'HELMET', 'GT', 'V8'],
      ['NOS', 'NOS', 'NOS', 'S1', 'RS'],
      ['RS', 'V8', 'ENGINE', 'RS', 'V8'],
      ['GT', 'V8', 'RIM', 'GT', 'V8'],
    );
    const winPure = evaluateDriftPaylines(gridPure, 40, 1).find(
      (w) => w.lineIndex === 0,
    );
    expect(winPure?.symbol).toBe('NOS');
    expect(winPure?.count).toBe(3);
    expect(winPure?.basePayout).toBe(DRIFT_PAYTABLE.NOS[3]);

    // Substituted 5x TURBO (280) beats pure 3x NOS (30)
    const gridSub = gridFrom4Rows(
      ['GT', 'V8', 'HELMET', 'GT', 'V8'],
      ['NOS', 'NOS', 'NOS', 'TURBO', 'TURBO'],
      ['RS', 'V8', 'ENGINE', 'RS', 'V8'],
      ['GT', 'V8', 'RIM', 'GT', 'V8'],
    );
    const winSub = evaluateDriftPaylines(gridSub, 40, 1).find(
      (w) => w.lineIndex === 0,
    );
    expect(winSub?.symbol).toBe('TURBO');
    expect(winSub?.count).toBe(5);
    expect(winSub?.basePayout).toBe(DRIFT_PAYTABLE.TURBO[5]);

    // APEX Scatter on col 0 blocks payline even with 4 NOS Wilds following
    const gridApexBlock = gridFrom4Rows(
      ['GT', 'V8', 'HELMET', 'GT', 'V8'],
      ['APEX', 'NOS', 'NOS', 'NOS', 'NOS'],
      ['RS', 'V8', 'ENGINE', 'RS', 'V8'],
      ['GT', 'V8', 'RIM', 'GT', 'V8'],
    );
    const blockedLine = evaluateDriftPaylines(gridApexBlock, 40, 1).find(
      (w) => w.lineIndex === 0,
    );
    expect(blockedLine).toBeUndefined();
  });
});

describe('Gear-Shift Cascades, Free Spins x50 Persistence, Slipstream Wilds & Tandem Sync', () => {
  it('applies 4-row downward gravity accurately while safeguarding APEX Scatters', () => {
    const grid = gridFrom4Rows(
      ['APEX', 'GT', 'RS', 'V8', 'S1'],
      ['TURBO', 'TURBO', 'TURBO', 'GT', 'RS'],
      ['RIM', 'ENGINE', 'HELMET', 'RS', 'V8'],
      ['GT', 'V8', 'S1', 'RIM', 'ENGINE'],
    );

    const next = applyDriftCascadeGravity(
      grid,
      [
        { col: 0, row: 1 },
        { col: 1, row: 1 },
        { col: 2, row: 1 },
      ],
      () => ['S1'],
    );

    expect(next[0]).toEqual(['S1', 'APEX', 'RIM', 'GT']);
    expect(next[1]).toEqual(['S1', 'GT', 'ENGINE', 'V8']);
    expect(next[2]).toEqual(['S1', 'RS', 'HELMET', 'S1']);
    expect(next[3]).toEqual(['V8', 'GT', 'RS', 'RIM']);
    expect(next[4]).toEqual(['S1', 'RS', 'V8', 'ENGINE']);
  });

  it('resets Base Game gear to 1ST each spin, and persists Free Spins gear relentlessly up to x50 NITRO', () => {
    const buildSevenStepSpin = (isFreeSpin: boolean, startGear: number) => {
      const initialGrid = gridFrom4Rows(
        ['GT', 'V8', 'HELMET', 'GT', 'V8'],
        ['S1', 'S1', 'S1', 'GT', 'V8'],
        ['RS', 'ENGINE', 'RIM', 'RS', 'ENGINE'],
        ['GT', 'V8', 'HELMET', 'GT', 'V8'],
      );
      const seq: DriftSymbolId[] = ['S1', 'S1', 'S1', 'S1', 'S1', 'S1'];
      const refillQueues: DriftSymbolId[][] = [
        [...seq, 'GT', 'GT', 'GT'],
        [...seq, 'V8', 'V8', 'V8'],
        [...seq, 'HELMET', 'HELMET', 'HELMET'],
        ['GT', 'GT', 'GT'],
        ['V8', 'V8', 'V8'],
      ];

      return resolveDriftSpinFromGrid({
        bet: 40,
        isFreeSpin,
        currentNitro: 0,
        currentGearIndex: startGear,
        initialGrid,
        syncedCols: null,
        refillQueues,
        suppressSlipstream: true,
        rng: createDriftMulberry32(77),
        roundId: 'test-gear',
      });
    };

    // Base game ignores incoming currentGearIndex=4 and resets to 1ST (x1 -> x25 max)
    const baseSpin = buildSevenStepSpin(false, 4);
    expect(baseSpin.cascades.map((c) => c.multiplier)).toEqual([
      ...BASE_GEAR_MULTIPLIERS,
    ]);
    expect(baseSpin.cascades.map((c) => c.gearLabel)).toEqual([...GEAR_LABELS]);
    expect(baseSpin.maxMultiplier).toBe(25);
    expect(baseSpin.endGearIndex).toBe(MAX_GEAR_INDEX);

    // Free Spins starting at 1ST climbs all the way to x50 NITRO
    const fsSpin = buildSevenStepSpin(true, 0);
    expect(fsSpin.cascades.map((c) => c.multiplier)).toEqual([
      ...FREE_SPIN_GEAR_MULTIPLIERS,
    ]);
    expect(fsSpin.maxMultiplier).toBe(50);
    expect(fsSpin.endGearIndex).toBe(MAX_GEAR_INDEX);

    // Free Spins non-winning spin preserves gearIndex=6 (x50 NITRO) without resetting!
    const deadGrid = gridFrom4Rows(
      ['GT', 'V8', 'HELMET', 'GT', 'V8'],
      ['RS', 'S1', 'ENGINE', 'RS', 'S1'],
      ['GT', 'V8', 'RIM', 'GT', 'V8'],
      ['RS', 'S1', 'TURBO', 'RS', 'S1'],
    );
    const fsDead = resolveDriftSpinFromGrid({
      bet: 10,
      isFreeSpin: true,
      currentNitro: 0,
      currentGearIndex: 6,
      initialGrid: deadGrid,
      syncedCols: null,
      rng: createDriftMulberry32(12),
      roundId: 'test-fs-persist',
    });
    expect(fsDead.totalWin).toBe(0);
    expect(fsDead.endGearIndex).toBe(6);
    expect(fsDead.maxMultiplier).toBe(50);
  });

  it('expands winning NOS Wild on center reels vertically across all 4 rows (Slipstream Wild)', () => {
    // Center reel col 2 has NOS at row 1 participating in 4x TURBO -> must expand col 2 to full NOS
    // and immediately score RIM on row 2 and ENGINE on row 0 in the same supercharged step!
    const grid = gridFrom4Rows(
      ['ENGINE', 'ENGINE', 'GT', 'ENGINE', 'S1'],
      ['TURBO', 'TURBO', 'NOS', 'TURBO', 'S1'],
      ['RIM', 'RIM', 'V8', 'RIM', 'S1'],
      ['GT', 'V8', 'RS', 'GT', 'V8'],
    );
    const refillQueues: DriftSymbolId[][] = [
      ['GT', 'GT', 'GT', 'GT'],
      ['V8', 'V8', 'V8', 'V8'],
      ['HELMET', 'HELMET', 'HELMET', 'HELMET'],
      ['GT', 'GT', 'GT', 'GT'],
      ['V8', 'V8', 'V8', 'V8'],
    ];

    const outcome = resolveDriftSpinFromGrid({
      bet: 40,
      isFreeSpin: false,
      currentNitro: 0,
      currentGearIndex: 0,
      initialGrid: grid,
      syncedCols: null,
      refillQueues,
      rng: createDriftMulberry32(55),
      roundId: 'test-slipstream',
    });

    expect(outcome.slipstreamCols).toEqual([2]);
    expect(outcome.cascades[0].expandedWildCols).toEqual([2]);
    // Must have scored TURBO (row 1), RIM (row 2), AND ENGINE (row 0) via the expanded NOS column!
    const winningSymbols = new Set(outcome.cascades[0].wins.map((w) => w.symbol));
    expect(winningSymbols.has('TURBO')).toBe(true);
    expect(winningSymbols.has('RIM')).toBe(true);
    expect(winningSymbols.has('ENGINE')).toBe(true);
  });

  it('triggers Nitro 100 Overboost Slipstream Wild on stall, resets Nitro, and protects APEX Scatters', () => {
    // Start at Nitro 75 with a 1-step win -> hits 100 -> next grid stalls -> Nitro Overboost expands a center col!
    const grid = gridFrom4Rows(
      ['APEX', 'APEX', 'HELMET', 'GT', 'V8'],
      ['S1', 'S1', 'S1', 'GT', 'V8'],
      ['GT', 'V8', 'RIM', 'GT', 'V8'],
      ['RS', 'S1', 'ENGINE', 'RS', 'S1'],
    );
    const refillQueues: DriftSymbolId[][] = [
      ['GT', 'GT', 'GT', 'GT'],
      ['V8', 'V8', 'V8', 'V8'],
      ['HELMET', 'HELMET', 'HELMET', 'HELMET'],
      ['GT', 'GT', 'GT', 'GT'],
      ['V8', 'V8', 'V8', 'V8'],
    ];

    const outcome = resolveDriftSpinFromGrid({
      bet: 10,
      isFreeSpin: false,
      currentNitro: NITRO_MAX - NITRO_PER_CASCADE,
      currentGearIndex: 0,
      initialGrid: grid,
      syncedCols: null,
      refillQueues,
      rng: createDriftMulberry32(88),
      roundId: 'test-nitro-boost',
    });

    expect(outcome.nitroBefore).toBe(75);
    expect(outcome.slipstreamCols.length).toBeGreaterThanOrEqual(1);
    // Both APEX Scatters must remain intact!
    expect(outcome.scatterCount).toBeGreaterThanOrEqual(2);
    expect(outcome.nitroAfter).toBeLessThan(100);
  });

  it('triggers Tandem Reel Sync with identical adjacent columns at ~22% Base and ~45% Free Spins', () => {
    let baseSyncCount = 0;
    let fsSyncCount = 0;
    const N = 1_500;

    for (let i = 0; i < N; i++) {
      const base = resolveDriftSpinSync({
        bet: 10,
        isFreeSpin: false,
        currentNitro: 0,
        currentGearIndex: 0,
        seed: 20_000 + i,
      });
      if (base.syncedCols) {
        baseSyncCount++;
        const [a, b] = base.syncedCols;
        expect(b).toBe(a + 1);
        expect(base.initialGrid[a]).toEqual(base.initialGrid[b]);
      }

      const fs = resolveDriftSpinSync({
        bet: 10,
        isFreeSpin: true,
        currentNitro: 0,
        currentGearIndex: 0,
        seed: 40_000 + i,
      });
      if (fs.syncedCols) {
        fsSyncCount++;
        const [a, b] = fs.syncedCols;
        expect(b).toBe(a + 1);
        expect(fs.initialGrid[a]).toEqual(fs.initialGrid[b]);
      }
    }

    const baseRate = baseSyncCount / N;
    const fsRate = fsSyncCount / N;
    expect(baseRate).toBeGreaterThan(0.16);
    expect(baseRate).toBeLessThan(0.28);
    expect(fsRate).toBeGreaterThan(0.38);
    expect(fsRate).toBeLessThan(0.52);
  });

  it('awards 10 Apex Free Spins (3+ APEX) in Base, retriggers +5/+10 in FS, and guarantees Nitro Pass (80x)', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const bought = resolveDriftSpinSync({
        bet: 10,
        isFreeSpin: false,
        currentNitro: 0,
        currentGearIndex: 0,
        buyFeature: true,
        seed,
      });
      expect(bought.scatterCount).toBeGreaterThanOrEqual(3);
      expect(bought.freeSpinsAwarded).toBe(10);
    }

    // Retrigger verification
    const fourApexGrid = gridFrom4Rows(
      ['APEX', 'V8', 'HELMET', 'APEX', 'V8'],
      ['GT', 'APEX', 'ENGINE', 'GT', 'V8'],
      ['RS', 'S1', 'RIM', 'RS', 'APEX'],
      ['GT', 'V8', 'HELMET', 'GT', 'V8'],
    );
    const retrigger4 = resolveDriftSpinFromGrid({
      bet: 10,
      isFreeSpin: true,
      currentNitro: 0,
      currentGearIndex: 2,
      initialGrid: fourApexGrid,
      syncedCols: null,
      rng: createDriftMulberry32(9),
      roundId: 'test-rt4',
    });
    expect(retrigger4.scatterCount).toBe(4);
    expect(retrigger4.freeSpinsAwarded).toBe(10);
  });

  it('replays byte-for-byte identically for identical seeds', () => {
    const a = resolveDriftSpinSync({
      bet: 20,
      isFreeSpin: false,
      currentNitro: 50,
      currentGearIndex: 0,
      seed: 20261215,
    });
    const b = resolveDriftSpinSync({
      bet: 20,
      isFreeSpin: false,
      currentNitro: 50,
      currentGearIndex: 0,
      seed: 20261215,
    });
    expect(a).toEqual(b);
  });
});

describe('NEON DRIFT TURBO Sales Director Deterministic Triggers', () => {
  const seeds = [1, 3, 7, 19, 42, 99];

  it('TANDEM_SYNC guarantees synced identical columns plus cascading win', () => {
    for (const seed of seeds) {
      const outcome = resolveDriftSpinSync({
        bet: 10,
        isFreeSpin: false,
        currentNitro: 0,
        currentGearIndex: 0,
        forceTrigger: 'TANDEM_SYNC',
        seed,
      });
      expect(outcome.syncedCols).not.toBeNull();
      const [a, b] = outcome.syncedCols!;
      expect(b).toBe(a + 1);
      expect(outcome.initialGrid[a]).toEqual(outcome.initialGrid[b]);
      expect(outcome.totalWin).toBeGreaterThan(0);
      expect(outcome.cascades.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('SLIPSTREAM_WILD guarantees full-column NOS Wild expansion and win', () => {
    for (const seed of seeds) {
      const outcome = resolveDriftSpinSync({
        bet: 10,
        isFreeSpin: false,
        currentNitro: 0,
        currentGearIndex: 0,
        forceTrigger: 'SLIPSTREAM_WILD',
        seed,
      });
      expect(outcome.slipstreamCols.length).toBeGreaterThanOrEqual(1);
      expect(
        outcome.cascades.some((c) => c.expandedWildCols.length >= 1),
      ).toBe(true);
      expect(outcome.totalWin).toBeGreaterThan(0);
    }
  });

  it('TURBO_WIN guarantees TURBO_WIN tier inside [5x, 14x] across base and all Free Spins gears', () => {
    for (const gear of [0, 1, 2, 3, 4, 5, 6]) {
      for (const seed of seeds) {
        const bet = 20;
        const outcome = resolveDriftSpinSync({
          bet,
          isFreeSpin: gear > 0,
          currentNitro: 75,
          currentGearIndex: gear,
          forceTrigger: 'TURBO_WIN',
          seed,
        });
        expect(outcome.winTier).toBe('TURBO_WIN');
        expect(outcome.totalWin).toBeGreaterThanOrEqual(5 * bet);
        expect(outcome.totalWin).toBeLessThanOrEqual(14 * bet);
      }
    }
  });

  it('SUPER_DRIFT guarantees SUPER_DRIFT tier inside [15x, 34x] across base and all Free Spins gears', () => {
    for (const gear of [0, 1, 2, 3, 4, 5, 6]) {
      for (const seed of seeds) {
        const bet = 10;
        const outcome = resolveDriftSpinSync({
          bet,
          isFreeSpin: gear > 0,
          currentNitro: 100,
          currentGearIndex: gear,
          forceTrigger: 'SUPER_DRIFT',
          seed,
        });
        expect(outcome.winTier).toBe('SUPER_DRIFT');
        expect(outcome.totalWin).toBeGreaterThanOrEqual(15 * bet);
        expect(outcome.totalWin).toBeLessThanOrEqual(34 * bet);
      }
    }
  });

  it('APEX_OVERDRIVE guarantees 38x+ payout, high-gear shift, and APEX_OVERDRIVE tier', () => {
    for (const isFreeSpin of [false, true]) {
      for (const seed of seeds) {
        const bet = 10;
        const outcome = resolveDriftSpinSync({
          bet,
          isFreeSpin,
          currentNitro: 0,
          currentGearIndex: isFreeSpin ? 2 : 0,
          forceTrigger: 'APEX_OVERDRIVE',
          seed,
        });
        expect(outcome.winTier).toBe('APEX_OVERDRIVE');
        expect(outcome.totalWin).toBeGreaterThanOrEqual(38 * bet);
        expect(outcome.maxMultiplier).toBeGreaterThanOrEqual(8);
        expect(outcome.cascades.length).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('APEX_FREE_SPINS guarantees 3+ APEX Scatters and Free Spins award', () => {
    for (const seed of seeds) {
      const base = resolveDriftSpinSync({
        bet: 10,
        isFreeSpin: false,
        currentNitro: 0,
        currentGearIndex: 0,
        forceTrigger: 'APEX_FREE_SPINS',
        seed,
      });
      expect(base.scatterCount).toBeGreaterThanOrEqual(3);
      expect(base.freeSpinsAwarded).toBe(10);

      const fs = resolveDriftSpinSync({
        bet: 10,
        isFreeSpin: true,
        currentNitro: 0,
        currentGearIndex: 3,
        forceTrigger: 'APEX_FREE_SPINS',
        seed,
      });
      expect(fs.scatterCount).toBeGreaterThanOrEqual(3);
      expect(fs.freeSpinsAwarded).toBeGreaterThanOrEqual(5);
    }
  });
});

describe('Async DriftDemoOutcomeProvider & RGS Spec', () => {
  it('resolves spins asynchronously and exposes DRIFT_RGS_INTEGRATION_SPEC', async () => {
    const provider = new DriftDemoOutcomeProvider();
    expect(provider.isDemo).toBe(true);
    expect(provider.name).toContain('RGS-Ready');

    const outcome = await provider.resolveSpin({
      bet: 10,
      isFreeSpin: false,
      currentNitro: 0,
      currentGearIndex: 0,
      seed: 3030,
    });
    expect(outcome.initialGrid).toHaveLength(DRIFT_GRID_COLS);
    expect(outcome.initialGrid[0]).toHaveLength(DRIFT_GRID_ROWS);
    expect(DRIFT_RGS_INTEGRATION_SPEC.catalogCode).toBe('PLS-003');
    expect(DRIFT_RGS_INTEGRATION_SPEC.nitroPassMultiplier).toBe(80);
  });
});

describe('NEON DRIFT TURBO Monte Carlo RTP & Hit Frequency (20,000 spins)', () => {
  it('delivers combined Base + Persistent-Gear Free Spins RTP inside [93.5%, 99.5%] with lively hit rate', () => {
    const SPIN_COUNT = Number(process.env.DRIFT_SIM_SPINS ?? 20_000);
    const SEED_OFFSET = Number(process.env.DRIFT_SIM_SEED ?? 300_000);
    const BET = 10;

    let totalWagered = 0;
    let baseReturned = 0;
    let freeSpinReturned = 0;
    let baseWinningSpins = 0;
    let freeSpinSessions = 0;
    let slipstreamTriggers = 0;
    let tandemTriggers = 0;
    let maxGearReached = 0;
    let nitro = 0;

    for (let i = 0; i < SPIN_COUNT; i++) {
      totalWagered += BET;
      const baseSpin = resolveDriftSpinSync({
        bet: BET,
        isFreeSpin: false,
        currentNitro: nitro,
        currentGearIndex: 0,
        seed: SEED_OFFSET + i,
      });

      baseReturned += baseSpin.totalWin;
      nitro = baseSpin.nitroAfter;
      if (baseSpin.totalWin > 0) baseWinningSpins++;
      if (baseSpin.slipstreamCols.length > 0) slipstreamTriggers++;
      if (baseSpin.syncedCols !== null) tandemTriggers++;

      let remainingFreeSpins = baseSpin.freeSpinsAwarded;
      if (remainingFreeSpins > 0) {
        freeSpinSessions++;
        let fsGearIndex = 0;
        let fsIndex = 0;
        while (remainingFreeSpins > 0 && fsIndex < 120) {
          remainingFreeSpins--;
          const fsSpin = resolveDriftSpinSync({
            bet: BET,
            isFreeSpin: true,
            currentNitro: nitro,
            currentGearIndex: fsGearIndex,
            seed: 80_000_000 + i * 200 + fsIndex,
          });
          freeSpinReturned += fsSpin.totalWin;
          nitro = fsSpin.nitroAfter;
          fsGearIndex = fsSpin.endGearIndex;
          if (fsGearIndex > maxGearReached) maxGearReached = fsGearIndex;
          if (fsSpin.slipstreamCols.length > 0) slipstreamTriggers++;
          remainingFreeSpins += fsSpin.freeSpinsAwarded;
          fsIndex++;
        }
      }
    }

    const totalReturned = baseReturned + freeSpinReturned;
    const measuredRtpPct = (totalReturned / totalWagered) * 100;
    const baseRtpPct = (baseReturned / totalWagered) * 100;
    const fsRtpPct = (freeSpinReturned / totalWagered) * 100;
    const avgFsBetX =
      freeSpinSessions > 0 ? freeSpinReturned / (freeSpinSessions * BET) : 0;
    const hitRatePct = (baseWinningSpins / SPIN_COUNT) * 100;
    const tandemPct = (tandemTriggers / SPIN_COUNT) * 100;

    console.info(
      `[NEON DRIFT Monte Carlo ${SPIN_COUNT} spins] RTP=${measuredRtpPct.toFixed(2)}% (Base=${baseRtpPct.toFixed(2)}% + FS=${fsRtpPct.toFixed(2)}%) | BaseHitRate=${hitRatePct.toFixed(2)}% | Tandem=${tandemPct.toFixed(1)}% | FSSessions=${freeSpinSessions} (avg ${avgFsBetX.toFixed(1)}x) | Slipstreams=${slipstreamTriggers} | PeakFSGear=${GEAR_LABELS[maxGearReached]}`,
    );

    expect(measuredRtpPct).toBeGreaterThanOrEqual(93.5);
    expect(measuredRtpPct).toBeLessThanOrEqual(99.5);
    expect(hitRatePct).toBeGreaterThanOrEqual(25);
    expect(hitRatePct).toBeLessThanOrEqual(36);
    expect(freeSpinSessions).toBeGreaterThan(20);
    expect(maxGearReached).toBe(MAX_GEAR_INDEX);
  }, 30_000);
});
