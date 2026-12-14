import { describe, expect, it } from 'vitest';
import type { GridMatrix, SymbolId } from '../../types';
import {
  ALL_SYMBOLS,
  BASE_DROP_MULTIPLIERS,
  BET_LEVELS,
  DemoOutcomeProvider,
  FREE_SPIN_DROP_MULTIPLIERS,
  GRID_COLS,
  GRID_ROWS,
  HYPE_MAX,
  HYPE_PER_CASCADE,
  PAYLINES,
  PAYLINE_COLORS,
  PAYLINE_COUNT,
  PAYLINE_DEFINITIONS,
  PAYTABLE,
  PAYTABLE_INFO,
  RGS_INTEGRATION_SPEC,
  VIP_STAGE_PASS_MULTIPLIER,
  applyCascadeGravity,
  classifyWinTier,
  createMulberry32,
  evaluatePaylines,
  getPaylineColor,
  getVipStagePassCost,
  resolveSpinFromGrid,
  resolveSpinSync,
} from '../index';

/**
 * Helper to construct a 5x3 GridMatrix from 3 visual rows (each row has 5 columns).
 * Makes test grids easy to read visually!
 */
function gridFromRows(
  row0: [SymbolId, SymbolId, SymbolId, SymbolId, SymbolId],
  row1: [SymbolId, SymbolId, SymbolId, SymbolId, SymbolId],
  row2: [SymbolId, SymbolId, SymbolId, SymbolId, SymbolId],
): GridMatrix {
  const grid: GridMatrix = [];
  for (let col = 0; col < GRID_COLS; col++) {
    grid.push([row0[col], row1[col], row2[col]]);
  }
  return grid;
}

describe('AETHERLAND Paylines & Paytable Configuration', () => {
  it('defines 25 distinct valid 5-reel paylines with approved accent colors', () => {
    expect(PAYLINES).toHaveLength(PAYLINE_COUNT);
    expect(PAYLINE_DEFINITIONS).toHaveLength(25);

    const uniqueKeys = new Set<string>();
    const allowedColors = new Set<string>(PAYLINE_COLORS);

    for (let i = 0; i < PAYLINE_DEFINITIONS.length; i++) {
      const def = PAYLINE_DEFINITIONS[i];
      expect(def.id).toBe(i + 1);
      expect(def.index).toBe(i);
      expect(def.rows).toHaveLength(GRID_COLS);
      for (const row of def.rows) {
        expect(row).toBeGreaterThanOrEqual(0);
        expect(row).toBeLessThan(GRID_ROWS);
      }
      expect(allowedColors.has(def.color)).toBe(true);
      expect(getPaylineColor(i)).toBe(def.color);
      uniqueKeys.add(def.rows.join('-'));
    }

    expect(uniqueKeys.size).toBe(25);
  });

  it('exposes all 10 symbols, BET_LEVELS, and VIP Stage Pass pricing cleanly', () => {
    expect(PAYTABLE_INFO).toHaveLength(10);
    expect(PAYTABLE_INFO.map((p) => p.id).sort()).toEqual([...ALL_SYMBOLS].sort());
    expect([...BET_LEVELS]).toEqual([1, 2, 5, 10, 20, 50, 100, 200]);
    expect(VIP_STAGE_PASS_MULTIPLIER).toBe(75);
    expect(getVipStagePassCost(10)).toBe(750);
    expect(getVipStagePassCost(20)).toBe(1500);
  });

  it('classifies Win Tiers accurately at every boundary', () => {
    expect(classifyWinTier(0, 10)).toBe('NONE');
    expect(classifyWinTier(0.4, 10)).toBe('COMBO');
    expect(classifyWinTier(49.99, 10)).toBe('COMBO');
    expect(classifyWinTier(50, 10)).toBe('BIG');
    expect(classifyWinTier(149.99, 10)).toBe('BIG');
    expect(classifyWinTier(150, 10)).toBe('MEGA');
    expect(classifyWinTier(349.99, 10)).toBe('MEGA');
    expect(classifyWinTier(350, 10)).toBe('EUPHORIA');
    expect(classifyWinTier(1200, 10)).toBe('EUPHORIA');
  });
});

describe('Payline Evaluation & WILD Substitution', () => {
  it('evaluates exact left-to-right line payouts with lineBet = bet / 25', () => {
    // Disjoint fillers around middle-row 4x CROWN
    const grid = gridFromRows(
      ['J', 'K', 'PRISM', 'J', 'K'],
      ['CROWN', 'CROWN', 'CROWN', 'CROWN', 'Q'],
      ['Q', 'A', 'SYNTH', 'Q', 'A'],
    );

    const wins = evaluatePaylines(grid, 25, 1);
    expect(wins).toHaveLength(1);
    expect(wins[0].lineIndex).toBe(0);
    expect(wins[0].symbol).toBe('CROWN');
    expect(wins[0].count).toBe(4);
    expect(wins[0].basePayout).toBe(PAYTABLE.CROWN[4]); // lineBet = 1
    expect(wins[0].multipliedPayout).toBe(PAYTABLE.CROWN[4]);
    expect(wins[0].positions).toEqual([
      { col: 0, row: 1 },
      { col: 1, row: 1 },
      { col: 2, row: 1 },
      { col: 3, row: 1 },
    ]);
  });

  it('substitutes WILD for regular symbols and awards pure WILD when higher than substituted win', () => {
    // Center row: WILD, WILD, WILD, J, K
    // Pure 3x WILD pays 50 vs substituted 4x J pays 15 -> must award 3x WILD!
    const gridPureHigher = gridFromRows(
      ['Q', 'A', 'PRISM', 'Q', 'A'],
      ['WILD', 'WILD', 'WILD', 'J', 'K'],
      ['Q', 'A', 'SYNTH', 'Q', 'A'],
    );
    const winsA = evaluatePaylines(gridPureHigher, 25, 2);
    const centerWinA = winsA.find((w) => w.lineIndex === 0);
    expect(centerWinA).toBeDefined();
    expect(centerWinA?.symbol).toBe('WILD');
    expect(centerWinA?.count).toBe(3);
    expect(centerWinA?.basePayout).toBe(PAYTABLE.WILD[3]);
    expect(centerWinA?.multipliedPayout).toBe(PAYTABLE.WILD[3] * 2);

    // Center row: WILD, WILD, WILD, CROWN, CROWN
    // Substituted 5x CROWN pays 350 vs pure 3x WILD pays 50 -> must award 5x CROWN!
    const gridSubHigher = gridFromRows(
      ['Q', 'A', 'PRISM', 'Q', 'A'],
      ['WILD', 'WILD', 'WILD', 'CROWN', 'CROWN'],
      ['Q', 'A', 'SYNTH', 'Q', 'A'],
    );
    const winsB = evaluatePaylines(gridSubHigher, 25, 1);
    const centerWinB = winsB.find((w) => w.lineIndex === 0);
    expect(centerWinB).toBeDefined();
    expect(centerWinB?.symbol).toBe('CROWN');
    expect(centerWinB?.count).toBe(5);
    expect(centerWinB?.basePayout).toBe(PAYTABLE.CROWN[5]);
  });

  it('prevents WILD from substituting for SCATTER and blocks paylines starting with SCATTER', () => {
    const grid = gridFromRows(
      ['SCATTER', 'WILD', 'WILD', 'WILD', 'WILD'],
      ['J', 'K', 'PRISM', 'J', 'K'],
      ['Q', 'A', 'SYNTH', 'Q', 'A'],
    );
    const wins = evaluatePaylines(grid, 25, 1);
    const topLine = wins.find((w) => w.lineIndex === 1);
    expect(topLine).toBeUndefined();
  });
});

describe('Cascading Tumble Gravity, Drop Multipliers, Scatters & Encore Laser Strike', () => {
  it('applies downward column gravity accurately while preserving Scatters', () => {
    const grid = gridFromRows(
      ['SCATTER', 'A', 'K', 'Q', 'J'],
      ['CROWN', 'CROWN', 'CROWN', 'A', 'K'],
      ['OWL', 'SYNTH', 'PRISM', 'K', 'Q'],
    );
    const cleared = [
      { col: 0, row: 1 },
      { col: 1, row: 1 },
      { col: 2, row: 1 },
    ];
    const next = applyCascadeGravity(grid, cleared, () => ['J']);

    // Col 0: SCATTER drops from row 0 -> row 1; OWL stays at row 2; new J enters row 0
    expect(next[0]).toEqual(['J', 'SCATTER', 'OWL']);
    // Col 1: A drops from row 0 -> row 1; SYNTH stays at row 2; new J enters row 0
    expect(next[1]).toEqual(['J', 'A', 'SYNTH']);
    // Col 2: K drops from row 0 -> row 1; PRISM stays at row 2; new J enters row 0
    expect(next[2]).toEqual(['J', 'K', 'PRISM']);
    // Untouched columns stay identical
    expect(next[3]).toEqual(['Q', 'A', 'K']);
    expect(next[4]).toEqual(['J', 'K', 'Q']);
  });

  it('escalates Drop Multipliers cleanly for Base [1,2,3,5,10] and Free Spins [2,4,6,10,20]', () => {
    const buildSixCascadeSpin = (isFreeSpin: boolean) => {
      // 6 consecutive horizontal 3-of-a-kind wins testing full ladder + clamp!
      const initialGrid = gridFromRows(
        ['Q', 'K', 'PRISM', 'Q', 'K'],
        ['J', 'J', 'J', 'A', 'SYNTH'],
        ['OWL', 'CROWN', 'SYNTH', 'OWL', 'CROWN'],
      );
      // Queue 5 more horizontal row-0 matches in cols 0..2, then disjoint fillers
      const seq: SymbolId[] = ['J', 'J', 'J', 'J', 'J'];
      const refillQueues: SymbolId[][] = [
        [...seq, 'Q', 'Q', 'Q'],
        [...seq, 'K', 'K', 'K'],
        [...seq, 'PRISM', 'PRISM', 'PRISM'],
        ['Q', 'Q', 'Q'],
        ['K', 'K', 'K'],
      ];

      return resolveSpinFromGrid({
        bet: 25,
        isFreeSpin,
        currentHype: 0,
        initialGrid,
        refillQueues,
        suppressEncore: true,
        rng: createMulberry32(42),
        roundId: 'test-mult',
      });
    };

    const baseOutcome = buildSixCascadeSpin(false);
    expect(baseOutcome.cascades.map((c) => c.multiplier)).toEqual([
      ...BASE_DROP_MULTIPLIERS,
      10,
    ]);
    expect(baseOutcome.maxMultiplier).toBe(10);

    const fsOutcome = buildSixCascadeSpin(true);
    expect(fsOutcome.cascades.map((c) => c.multiplier)).toEqual([
      ...FREE_SPIN_DROP_MULTIPLIERS,
      20,
    ]);
    expect(fsOutcome.maxMultiplier).toBe(20);
  });

  it('triggers 10 Free Spins on 3+ Scatters in Base Game and retriggers +5/+10 in Free Spins', () => {
    const threeScatterGrid = gridFromRows(
      ['SCATTER', 'K', 'PRISM', 'J', 'K'],
      ['Q', 'A', 'SCATTER', 'Q', 'A'],
      ['J', 'K', 'SYNTH', 'J', 'SCATTER'],
    );

    const baseResult = resolveSpinFromGrid({
      bet: 10,
      isFreeSpin: false,
      currentHype: 0,
      initialGrid: threeScatterGrid,
      rng: createMulberry32(7),
      roundId: 'scatter-base',
    });
    expect(baseResult.scatterCount).toBe(3);
    expect(baseResult.freeSpinsAwarded).toBe(10);

    const retrigger3 = resolveSpinFromGrid({
      bet: 10,
      isFreeSpin: true,
      currentHype: 0,
      initialGrid: threeScatterGrid,
      rng: createMulberry32(7),
      roundId: 'scatter-rt3',
    });
    expect(retrigger3.freeSpinsAwarded).toBe(5);

    const fourScatterGrid = gridFromRows(
      ['SCATTER', 'K', 'PRISM', 'SCATTER', 'K'],
      ['Q', 'A', 'SCATTER', 'Q', 'A'],
      ['J', 'K', 'SYNTH', 'J', 'SCATTER'],
    );
    const retrigger4 = resolveSpinFromGrid({
      bet: 10,
      isFreeSpin: true,
      currentHype: 0,
      initialGrid: fourScatterGrid,
      rng: createMulberry32(7),
      roundId: 'scatter-rt4',
    });
    expect(retrigger4.scatterCount).toBe(4);
    expect(retrigger4.freeSpinsAwarded).toBe(10);
  });

  it('guarantees 3+ Scatters and 10 Free Spins for VIP Stage Pass (buyFeature: true)', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const outcome = resolveSpinSync({
        bet: 10,
        isFreeSpin: false,
        currentHype: 0,
        buyFeature: true,
        seed,
      });
      expect(outcome.scatterCount).toBeGreaterThanOrEqual(3);
      expect(outcome.freeSpinsAwarded).toBe(10);
    }
  });

  it('charges Hype Meter (+25/cascade) and fires Encore Laser Strike at 100 without overwriting Scatters', () => {
    // Start at hype 75 with a 1-step win -> hits 100 -> next step stalls -> Encore fires (2-4 WILDs) & resets hype to 0!
    const initialGrid = gridFromRows(
      ['SCATTER', 'K', 'SCATTER', 'J', 'K'],
      ['J', 'J', 'J', 'Q', 'A'],
      ['Q', 'A', 'SYNTH', 'J', 'K'],
    );
    const refillQueues: SymbolId[][] = [
      ['Q', 'Q', 'Q'],
      ['K', 'K', 'K'],
      ['PRISM', 'PRISM', 'PRISM'],
      ['J', 'J', 'J'],
      ['A', 'A', 'A'],
    ];

    const outcome = resolveSpinFromGrid({
      bet: 10,
      isFreeSpin: false,
      currentHype: HYPE_MAX - HYPE_PER_CASCADE,
      initialGrid,
      refillQueues,
      rng: createMulberry32(99),
      roundId: 'encore-test',
    });

    expect(outcome.hypeBefore).toBe(75);
    expect(outcome.encoreTriggered).toBe(true);

    const encoreStep = outcome.cascades.find(
      (step) => (step.encoreWildPositions?.length ?? 0) > 0,
    );
    expect(encoreStep).toBeDefined();
    expect(encoreStep!.encoreWildPositions!.length).toBeGreaterThanOrEqual(2);
    expect(encoreStep!.encoreWildPositions!.length).toBeLessThanOrEqual(4);

    // Verify neither Scatter was overwritten
    for (const pos of encoreStep!.encoreWildPositions!) {
      expect(encoreStep!.gridBefore[pos.col][pos.row]).not.toBe('SCATTER');
      expect(encoreStep!.gridAfter[pos.col][pos.row]).toBe('WILD');
    }
    expect(outcome.scatterCount).toBeGreaterThanOrEqual(2);
    // Hype reset to 0 on encore, plus 25 per any subsequent win step
    const postEncoreWins = outcome.cascades.filter(
      (c) => c.stepIndex > encoreStep!.stepIndex && c.wins.length > 0,
    ).length;
    expect(outcome.hypeAfter).toBe(Math.min(HYPE_MAX, postEncoreWins * HYPE_PER_CASCADE));
  });

  it('produces identical outcomes for identical seeds (deterministic audit replay)', () => {
    const a = resolveSpinSync({ bet: 20, isFreeSpin: false, currentHype: 25, seed: 20261214 });
    const b = resolveSpinSync({ bet: 20, isFreeSpin: false, currentHype: 25, seed: 20261214 });
    expect(a).toEqual(b);
  });
});

describe('Sales Director Panel Deterministic Generators', () => {
  const seeds = [1, 2, 3, 7, 19, 42, 101];

  it('COMBO_CASCADE guarantees 2–3 winning cascade steps across seeds', () => {
    for (const seed of seeds) {
      const outcome = resolveSpinSync({
        bet: 10,
        isFreeSpin: false,
        currentHype: 0,
        forceTrigger: 'COMBO_CASCADE',
        seed,
      });
      const winSteps = outcome.cascades.filter((c) => c.wins.length > 0);
      expect(winSteps.length).toBeGreaterThanOrEqual(2);
      expect(winSteps.length).toBeLessThanOrEqual(3);
      expect(outcome.totalWin).toBeGreaterThan(0);
      expect(outcome.maxMultiplier).toBeGreaterThanOrEqual(2);
    }
  });

  it('BIG_WIN guarantees BIG tier and payout inside [5x, 12x] bet (base & free spins)', () => {
    for (const isFreeSpin of [false, true]) {
      for (const seed of seeds) {
        const bet = 20;
        const outcome = resolveSpinSync({
          bet,
          isFreeSpin,
          currentHype: 75,
          forceTrigger: 'BIG_WIN',
          seed,
        });
        expect(outcome.winTier).toBe('BIG');
        expect(outcome.totalWin).toBeGreaterThanOrEqual(5 * bet);
        expect(outcome.totalWin).toBeLessThanOrEqual(12 * bet);
      }
    }
  });

  it('MEGA_WIN guarantees MEGA tier and payout inside [15x, 30x] bet (base & free spins)', () => {
    for (const isFreeSpin of [false, true]) {
      for (const seed of seeds) {
        const bet = 10;
        const outcome = resolveSpinSync({
          bet,
          isFreeSpin,
          currentHype: 100,
          forceTrigger: 'MEGA_WIN',
          seed,
        });
        expect(outcome.winTier).toBe('MEGA');
        expect(outcome.totalWin).toBeGreaterThanOrEqual(15 * bet);
        expect(outcome.totalWin).toBeLessThanOrEqual(30 * bet);
      }
    }
  });

  it('EUPHORIA_JACKPOT guarantees EUPHORIA tier, 40x+ payout, 5-of-a-kind top symbols, and cascade', () => {
    for (const isFreeSpin of [false, true]) {
      for (const seed of seeds) {
        const bet = 10;
        const outcome = resolveSpinSync({
          bet,
          isFreeSpin,
          currentHype: 0,
          forceTrigger: 'EUPHORIA_JACKPOT',
          seed,
        });
        expect(outcome.winTier).toBe('EUPHORIA');
        expect(outcome.totalWin).toBeGreaterThanOrEqual(40 * bet);
        expect(outcome.cascades.length).toBeGreaterThanOrEqual(2);

        const hasFiveOfTop = outcome.cascades.some((step) =>
          step.wins.some(
            (w) => w.count === 5 && (w.symbol === 'WILD' || w.symbol === 'CROWN'),
          ),
        );
        expect(hasFiveOfTop).toBe(true);
      }
    }
  });

  it('FREE_SPINS guarantees 3+ Scatters and Free Spins award', () => {
    for (const seed of seeds) {
      const base = resolveSpinSync({
        bet: 10,
        isFreeSpin: false,
        currentHype: 0,
        forceTrigger: 'FREE_SPINS',
        seed,
      });
      expect(base.scatterCount).toBeGreaterThanOrEqual(3);
      expect(base.freeSpinsAwarded).toBe(10);

      const fs = resolveSpinSync({
        bet: 10,
        isFreeSpin: true,
        currentHype: 0,
        forceTrigger: 'FREE_SPINS',
        seed,
      });
      expect(fs.scatterCount).toBeGreaterThanOrEqual(3);
      expect(fs.freeSpinsAwarded).toBeGreaterThanOrEqual(5);
    }
  });

  it('HYPE_FEVER guarantees Encore Laser Strike wild transformation followed by a real win', () => {
    for (const seed of seeds) {
      const outcome = resolveSpinSync({
        bet: 10,
        isFreeSpin: false,
        currentHype: 0,
        forceTrigger: 'HYPE_FEVER',
        seed,
      });
      expect(outcome.encoreTriggered).toBe(true);
      const encoreStep = outcome.cascades.find(
        (c) => (c.encoreWildPositions?.length ?? 0) >= 2,
      );
      expect(encoreStep).toBeDefined();
      expect(outcome.totalWin).toBeGreaterThan(0);

      const postEncoreWin = outcome.cascades.some(
        (c) => c.stepIndex > encoreStep!.stepIndex && c.stepWin > 0,
      );
      expect(postEncoreWin).toBe(true);
    }
  });
});

describe('Async DemoOutcomeProvider & Operator RGS Spec', () => {
  it('implements OutcomeProvider asynchronously and exposes RGS_INTEGRATION_SPEC', async () => {
    const provider = new DemoOutcomeProvider();
    expect(provider.name).toBe('PULSE Local Math Engine (RGS-Ready)');
    expect(provider.isDemo).toBe(true);

    const outcome = await provider.resolveSpin({
      bet: 10,
      isFreeSpin: false,
      currentHype: 0,
      seed: 1337,
    });

    expect(outcome.bet).toBe(10);
    expect(outcome.initialGrid).toHaveLength(GRID_COLS);
    expect(outcome.finalGrid).toHaveLength(GRID_COLS);
    expect(RGS_INTEGRATION_SPEC.architectureDecision).toBe('ADR-0002');
    expect(RGS_INTEGRATION_SPEC.endpoints.resolveSpin.method).toBe('POST');
  });
});

describe('Monte Carlo RTP & Hit Frequency Verification (20,000 spins)', () => {
  it('delivers combined Base + Free Spins RTP inside [94.5%, 99.0%] with lively hit rate', () => {
    const SPIN_COUNT = Number(process.env.AETHERLAND_SIM_SPINS ?? 20_000);
    const BET = 10;
    let totalWagered = 0;
    let baseReturned = 0;
    let freeSpinReturned = 0;
    let baseWinningSpins = 0;
    let freeSpinSessions = 0;
    let encoreCount = 0;
    let hype = 0;

    const SEED_OFFSET = Number(process.env.AETHERLAND_SIM_SEED ?? 500_000);
    for (let i = 0; i < SPIN_COUNT; i++) {
      totalWagered += BET;
      const baseSpin = resolveSpinSync({
        bet: BET,
        isFreeSpin: false,
        currentHype: hype,
        seed: SEED_OFFSET + i,
      });

      baseReturned += baseSpin.totalWin;
      hype = baseSpin.hypeAfter;
      if (baseSpin.encoreTriggered) encoreCount++;
      if (baseSpin.totalWin > 0) {
        baseWinningSpins++;
      }

      let remainingFreeSpins = baseSpin.freeSpinsAwarded;
      if (remainingFreeSpins > 0) {
        freeSpinSessions++;
        let fsIndex = 0;
        while (remainingFreeSpins > 0 && fsIndex < 120) {
          remainingFreeSpins--;
          const fsSpin = resolveSpinSync({
            bet: BET,
            isFreeSpin: true,
            currentHype: hype,
            seed: 90_000_000 + i * 200 + fsIndex,
          });
          freeSpinReturned += fsSpin.totalWin;
          hype = fsSpin.hypeAfter;
          if (fsSpin.encoreTriggered) encoreCount++;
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

    // Report cleanly in test diagnostics
    console.info(
      `[AETHERLAND Monte Carlo ${SPIN_COUNT} spins] RTP=${measuredRtpPct.toFixed(2)}% (Base=${baseRtpPct.toFixed(2)}% + FS=${fsRtpPct.toFixed(2)}%) | BaseHitRate=${hitRatePct.toFixed(2)}% | FSSessions=${freeSpinSessions} (avg ${avgFsBetX.toFixed(1)}x) | Encores=${encoreCount}`,
    );

    expect(measuredRtpPct).toBeGreaterThanOrEqual(94.5);
    expect(measuredRtpPct).toBeLessThanOrEqual(99.0);
    expect(hitRatePct).toBeGreaterThanOrEqual(26);
    expect(hitRatePct).toBeLessThanOrEqual(38);
    expect(freeSpinSessions).toBeGreaterThan(20);
  }, 20_000);
});
