import { describe, expect, it } from 'vitest';
import type { TrinityGridMatrix, TrinitySymbolId } from '../../types';
import {
  ANTE_BET_MULTIPLIER,
  BUY_TRINITY_PASS_MULTIPLIER,
  GOLD_VAULT_ODDS,
  GUARDIAN_CONFIGS,
  JACKPOT_MULTIPLIERS,
  TRINITY_ALL_SYMBOLS,
  TRINITY_BET_LEVELS,
  TRINITY_HARD_WIN_CAP_MULTIPLIER,
  TRINITY_PAYTABLE,
  TRINITY_PAYTABLE_INFO,
  TRINITY_RGS_INTEGRATION_SPEC,
  TRIPLE_TRINITY_VAULT_ODDS,
  TrinityDemoOutcomeProvider,
  applyCollectionEventsToVaults,
  applyHardWinCap,
  applyJadeExpandingWilds,
  classifyTrinitySpinCase,
  createInitialVaultsForBet,
  createTrinityMulberry32,
  evaluate243Ways,
  executeTrinitySpin,
  getAnteBetCost,
  getBuyTrinityPassCost,
  getJackpotValues,
  resolveGuardianRewards,
  type TrinityStorageAdapter,
} from '../index';

function gridFromRows(
  r0: [TrinitySymbolId, TrinitySymbolId, TrinitySymbolId, TrinitySymbolId, TrinitySymbolId],
  r1: [TrinitySymbolId, TrinitySymbolId, TrinitySymbolId, TrinitySymbolId, TrinitySymbolId],
  r2: [TrinitySymbolId, TrinitySymbolId, TrinitySymbolId, TrinitySymbolId, TrinitySymbolId],
): TrinityGridMatrix {
  const g: TrinityGridMatrix = [];
  for (let col = 0; col < 5; col++) {
    g.push([r0[col], r1[col], r2[col]]);
  }
  return g;
}

function createSharedMockStorage(): TrinityStorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('GOLDEN TRINITY FORTUNE Config, Paytable & Transparent Vault Odds', () => {
  it('defines 3 modular Guardians with exact targets, shapes, colors, and symbols', () => {
    expect(GUARDIAN_CONFIGS).toHaveLength(3);
    expect(GUARDIAN_CONFIGS.map((g) => g.id)).toEqual([
      'guardian_gold',
      'guardian_jade',
      'guardian_crimson',
    ]);
    expect(GUARDIAN_CONFIGS.map((g) => g.targetValue)).toEqual([15, 12, 18]);
    expect(GUARDIAN_CONFIGS.map((g) => g.shape)).toEqual([
      'octagon',
      'lotus',
      'diamond',
    ]);
    expect(GUARDIAN_CONFIGS.map((g) => g.color)).toEqual([
      '#FFB830',
      '#10E8A0',
      '#FF2A55',
    ]);
    expect(GUARDIAN_CONFIGS.map((g) => g.symbolId)).toEqual([
      'COL_GOLD',
      'COL_JADE',
      'COL_RUBY',
    ]);
  });

  it('defines all 15 symbols, bet levels, Ante +25%, Buy Pass 100x, 4-Tier Jackpots, and 100% vault odds', () => {
    expect(TRINITY_ALL_SYMBOLS).toHaveLength(15);
    expect(TRINITY_PAYTABLE_INFO).toHaveLength(15);
    expect([...TRINITY_BET_LEVELS]).toEqual([2, 5, 10, 20, 50, 100, 200]);
    expect(ANTE_BET_MULTIPLIER).toBe(1.25);
    expect(getAnteBetCost(20)).toBe(25);
    expect(BUY_TRINITY_PASS_MULTIPLIER).toBe(100);
    expect(getBuyTrinityPassCost(10)).toBe(1000);
    expect(JACKPOT_MULTIPLIERS).toEqual({
      MINI: 20,
      MINOR: 50,
      MAJOR: 250,
      GRAND: 5000,
    });
    expect(getJackpotValues(10)).toEqual({
      MINI: 200,
      MINOR: 500,
      MAJOR: 2500,
      GRAND: 50000,
    });

    const goldSum = GOLD_VAULT_ODDS.reduce((s, e) => s + e.weightBps, 0);
    const trinitySum = TRIPLE_TRINITY_VAULT_ODDS.reduce(
      (s, e) => s + e.weightBps,
      0,
    );
    expect(goldSum).toBe(10_000);
    expect(trinitySum).toBe(10_000);
    // Triple Trinity Grand Vault guarantees >= MINOR 50x!
    for (const entry of TRIPLE_TRINITY_VAULT_ODDS) {
      expect(entry.multiplier).toBeGreaterThanOrEqual(50);
    }
  });
});

describe('243-Ways Evaluation & Jade Expanding Wilds', () => {
  it('computes exact 243-Ways counts with WILD substitution on reels 2–4 and ignores Collection/Scatter', () => {
    // CROWN: 2 on col 0, 2 on col 1 (1 CROWN + 1 WILD), 2 on col 2 (1 CROWN + 1 WILD) => 2 * 2 * 2 = 8 ways of 3-of-a-kind!
    const grid = gridFromRows(
      ['CROWN', 'WILD', 'CROWN', 'COL_GOLD', 'TEN'],
      ['CROWN', 'CROWN', 'WILD', 'SCATTER', 'J'],
      ['A', 'K', 'Q', 'COL_JADE', 'COL_RUBY'],
    );

    const wins = evaluate243Ways(grid, 25, 3);
    const crownWin = wins.find((w) => w.symbol === 'CROWN');
    expect(crownWin).toBeDefined();
    expect(crownWin!.count).toBe(3);
    expect(crownWin!.ways).toBe(8);
    expect(crownWin!.unitPayout).toBe(TRINITY_PAYTABLE.CROWN[3]); // bet=25 -> unitBet=1
    expect(crownWin!.basePayout).toBe(TRINITY_PAYTABLE.CROWN[3] * 8);
    expect(crownWin!.multipliedPayout).toBe(TRINITY_PAYTABLE.CROWN[3] * 8 * 3);

    // Collection and Scatter symbols must never appear in 243-Ways wins
    expect(wins.some((w) => w.symbol === 'COL_GOLD')).toBe(false);
    expect(wins.some((w) => w.symbol === 'SCATTER')).toBe(false);
  });

  it('expands WILD vertically across cols 1..3 during Jade Free Spins without mutating landed grid', () => {
    const landed = gridFromRows(
      ['CROWN', 'A', 'K', 'CROWN', 'Q'],
      ['INGOT', 'WILD', 'Q', 'WILD', 'J'],
      ['FAN', 'COL_GOLD', 'SCATTER', 'TEN', 'A'],
    );
    const { evaluatedGrid, expandedWildCols } = applyJadeExpandingWilds(
      landed,
      true,
    );
    expect(expandedWildCols).toEqual([1, 3]);
    expect(evaluatedGrid[1]).toEqual(['WILD', 'WILD', 'WILD']);
    expect(evaluatedGrid[3]).toEqual(['WILD', 'WILD', 'WILD']);
    expect(evaluatedGrid[2]).toEqual(['K', 'Q', 'SCATTER']);
    // Raw landed grid remains strictly untouched
    expect(landed[1][2]).toBe('COL_GOLD');
  });
});

describe('Honest Collection Carryover, Selective Reset & All 7 GDD Spin Cases', () => {
  it('applies exact overflow carryover (14 + 3 -> trigger + reset to 2) and selective reset', () => {
    const before = createInitialVaultsForBet(10, 1000);
    before.guardian_gold.currentCollectionValue = 14; // target 15
    before.guardian_jade.currentCollectionValue = 7; // target 12
    before.guardian_crimson.currentCollectionValue = 11; // target 18

    const res = applyCollectionEventsToVaults(
      before,
      [
        {
          col: 1,
          row: 0,
          symbolId: 'COL_GOLD',
          characterId: 'guardian_gold',
          points: 1,
          isDouble: false,
        },
        {
          col: 3,
          row: 2,
          symbolId: 'COL_GOLD',
          characterId: 'guardian_gold',
          points: 2,
          isDouble: true,
        },
      ],
      'round-overflow-test',
      2000,
    );

    expect(res.triggeredGuardians).toEqual(['guardian_gold']);
    // 14 + 3 = 17 >= 15 -> triggers & preserves exact surplus 2!
    expect(res.vaultsAfter.guardian_gold.currentCollectionValue).toBe(2);
    expect(res.vaultsAfter.guardian_gold.resetStatus).toBe(
      'RESET_WITH_CARRYOVER',
    );
    expect(res.vaultsAfter.guardian_gold.rewardStatus).toBe('AWARDED');
    expect(res.vaultsAfter.guardian_gold.collectionHistory).toHaveLength(1);
    expect(res.vaultsAfter.guardian_gold.collectionHistory[0].carryover).toBe(2);

    // Untriggered Guardians MUST keep their exact values untouched!
    expect(res.vaultsAfter.guardian_jade.currentCollectionValue).toBe(7);
    expect(res.vaultsAfter.guardian_jade.resetStatus).toBe('UNCHANGED');
    expect(res.vaultsAfter.guardian_crimson.currentCollectionValue).toBe(11);
    expect(res.vaultsAfter.guardian_crimson.resetStatus).toBe('UNCHANGED');
  });

  it('classifies all 7 GDD cases (CASE_01..CASE_07) accurately', () => {
    const oneCol = [
      {
        col: 0,
        row: 0,
        symbolId: 'COL_GOLD' as const,
        characterId: 'guardian_gold' as const,
        points: 1 as const,
        isDouble: false,
      },
    ];
    expect(classifyTrinitySpinCase(0, oneCol, [])).toBe('CASE_01');
    expect(classifyTrinitySpinCase(12, [], [])).toBe('CASE_02');
    expect(classifyTrinitySpinCase(12, oneCol, [])).toBe('CASE_03');
    expect(classifyTrinitySpinCase(0, [], [])).toBe('CASE_04');
    expect(classifyTrinitySpinCase(0, oneCol, ['guardian_gold'])).toBe('CASE_05');
    expect(
      classifyTrinitySpinCase(0, oneCol, ['guardian_gold', 'guardian_jade']),
    ).toBe('CASE_06');
    expect(
      classifyTrinitySpinCase(0, oneCol, [
        'guardian_gold',
        'guardian_jade',
        'guardian_crimson',
      ]),
    ).toBe('CASE_07');
  });

  it('resolves Solo, Dual Synergy (Gold+Jade, Gold+Crimson 2x, Jade+Crimson 12 FS), and Triple Trinity rewards', () => {
    const rng = createTrinityMulberry32(42);
    const bet = 10;

    // Solo Jade -> 10 FS with ['guardian_jade']
    const soloJade = resolveGuardianRewards(
      ['guardian_jade'],
      bet,
      rng,
      'r-jade',
    );
    expect(soloJade.freeSpinsAwarded).toBe(10);
    expect(soloJade.activeModifiers).toEqual(['guardian_jade']);

    // Solo Crimson -> 6 Overdrive Spins with ['guardian_crimson']
    const soloCrimson = resolveGuardianRewards(
      ['guardian_crimson'],
      bet,
      rng,
      'r-crimson',
    );
    expect(soloCrimson.freeSpinsAwarded).toBe(6);
    expect(soloCrimson.activeModifiers).toEqual(['guardian_crimson']);

    // Dual Gold + Jade -> Vault payout + 10 FS with both modifiers
    const goldJade = resolveGuardianRewards(
      ['guardian_gold', 'guardian_jade'],
      bet,
      rng,
      'r-gj',
    );
    expect(goldJade.bonusInstantWin).toBeGreaterThanOrEqual(15 * bet);
    expect(goldJade.freeSpinsAwarded).toBe(10);
    expect(goldJade.activeModifiers).toEqual(['guardian_gold', 'guardian_jade']);

    // Dual Gold + Crimson -> 2x boosted Vault payout (>= 30x) + 6 Overdrive Spins
    const goldCrimson = resolveGuardianRewards(
      ['guardian_gold', 'guardian_crimson'],
      bet,
      rng,
      'r-gc',
    );
    expect(goldCrimson.bonusInstantWin).toBeGreaterThanOrEqual(30 * bet);
    expect(goldCrimson.freeSpinsAwarded).toBe(6);
    expect(goldCrimson.activeModifiers).toEqual([
      'guardian_gold',
      'guardian_crimson',
    ]);

    // Dual Jade + Crimson -> 12 Emerald Dragon FS with both modifiers
    const jadeCrimson = resolveGuardianRewards(
      ['guardian_jade', 'guardian_crimson'],
      bet,
      rng,
      'r-jc',
    );
    expect(jadeCrimson.freeSpinsAwarded).toBe(12);
    expect(jadeCrimson.activeModifiers).toEqual([
      'guardian_jade',
      'guardian_crimson',
    ]);

    // Triple Trinity -> Grand Vault >= MINOR 50x + 15 Triple Trinity FS with all 3 modifiers!
    const triple = resolveGuardianRewards(
      ['guardian_gold', 'guardian_jade', 'guardian_crimson'],
      bet,
      rng,
      'r-triple',
    );
    expect(triple.bonusInstantWin).toBeGreaterThanOrEqual(50 * bet);
    expect(triple.freeSpinsAwarded).toBe(15);
    expect(triple.activeModifiers).toEqual([
      'guardian_gold',
      'guardian_jade',
      'guardian_crimson',
    ]);
  });

  it('enforces the strict 10,000x Bet Hard Win Cap', () => {
    const capped = applyHardWinCap(150_000, 10);
    expect(capped.totalWin).toBe(10 * TRINITY_HARD_WIN_CAP_MULTIPLIER);
    expect(capped.winCapApplied).toBe(true);

    const uncapped = applyHardWinCap(50_000, 10);
    expect(uncapped.totalWin).toBe(50_000);
    expect(uncapped.winCapApplied).toBe(false);
  });
});

describe('Per-Bet Vault Isolation, Idempotency Replay & Mid-Bonus Crash Recovery', () => {
  it('isolates vaults completely across bet levels (10 -> 50 -> 10) preventing bet-switch arbitrage', async () => {
    const storage = createSharedMockStorage();
    const provider = new TrinityDemoOutcomeProvider({ storage });

    // Seed Bet 10 vaults
    const bet10Vaults = provider.getVaultsForBet(10);
    bet10Vaults.guardian_gold.currentCollectionValue = 11;
    bet10Vaults.guardian_jade.currentCollectionValue = 8;
    provider.setVaultsForBet(10, bet10Vaults);

    // Switch to Bet 50 -> MUST start fresh at 0/15, 0/12, 0/18!
    const bet50Before = provider.getVaultsForBet(50);
    expect(bet50Before.guardian_gold.currentCollectionValue).toBe(0);
    expect(bet50Before.guardian_jade.currentCollectionValue).toBe(0);
    expect(bet50Before.guardian_crimson.currentCollectionValue).toBe(0);

    // Collect on Bet 50
    await provider.resolveSpin({
      bet: 50,
      forceTrigger: 'CASE_01_COLLECT',
      seed: 101,
    });
    const bet50After = provider.getVaultsForBet(50);
    const bet50Total =
      bet50After.guardian_gold.currentCollectionValue +
      bet50After.guardian_jade.currentCollectionValue +
      bet50After.guardian_crimson.currentCollectionValue;
    expect(bet50Total).toBeGreaterThan(0);

    // Switch back to Bet 10 -> MUST remain exact 11 and 8!
    const bet10Restored = provider.getVaultsForBet(10);
    expect(bet10Restored.guardian_gold.currentCollectionValue).toBe(11);
    expect(bet10Restored.guardian_jade.currentCollectionValue).toBe(8);
  });

  it('replays identical cached outcome for duplicate idempotencyKey without double-mutating vaults', async () => {
    const storage = createSharedMockStorage();
    const provider = new TrinityDemoOutcomeProvider({ storage });

    const first = await provider.resolveSpin({
      bet: 10,
      forceTrigger: 'CASE_01_COLLECT',
      idempotencyKey: 'idem-spin-0001',
      seed: 777,
    });
    const vaultsAfterFirst = provider.getVaultsForBet(10);

    const second = await provider.resolveSpin({
      bet: 10,
      forceTrigger: 'CASE_01_COLLECT',
      idempotencyKey: 'idem-spin-0001',
      seed: 999, // even if caller sent different seed, idempotencyKey returns original cached outcome!
    });
    const vaultsAfterSecond = provider.getVaultsForBet(10);

    expect(second).toEqual(first);
    expect(vaultsAfterSecond).toEqual(vaultsAfterFirst);
  });

  it('recovers active Free Spins state seamlessly across simulated browser reloads', async () => {
    const storage = createSharedMockStorage();
    const providerA = new TrinityDemoOutcomeProvider({ storage });

    const triggerOutcome = await providerA.resolveSpin({
      bet: 20,
      forceTrigger: 'SOLO_JADE',
      seed: 44,
    });
    expect(triggerOutcome.freeSpinsAwarded).toBe(10);
    expect(triggerOutcome.activeFreeSpinsAfter?.remainingSpins).toBe(10);

    // Simulate full browser reload with brand-new provider reading the same persisted storage!
    const providerB = new TrinityDemoOutcomeProvider({ storage });
    const recovered = providerB.getActiveFreeSpins();
    expect(recovered).not.toBeNull();
    expect(recovered!.remainingSpins).toBe(10);
    expect(recovered!.betLevel).toBe(20);
    expect(recovered!.activeModifiers).toEqual(['guardian_jade']);

    // Play 1 Free Spin and reload again!
    const fsOutcome = await providerB.resolveSpin({
      bet: recovered!.betLevel,
      isFreeSpin: true,
      activeModifiers: recovered!.activeModifiers,
      seed: 45,
    });
    expect(fsOutcome.effectiveStake).toBe(0);

    const providerC = new TrinityDemoOutcomeProvider({ storage });
    const recoveredAfterOne = providerC.getActiveFreeSpins();
    expect(recoveredAfterOne).not.toBeNull();
    expect(recoveredAfterOne!.remainingSpins).toBe(
      9 + fsOutcome.freeSpinsAwarded,
    );
  });

  it('preserves earned per-bet vaults when purchasing Buy Trinity Pass (100x)', async () => {
    const provider = new TrinityDemoOutcomeProvider({ persist: false });
    const seeded = provider.getVaultsForBet(10);
    seeded.guardian_gold.currentCollectionValue = 13;
    seeded.guardian_jade.currentCollectionValue = 9;
    seeded.guardian_crimson.currentCollectionValue = 14;
    provider.setVaultsForBet(10, seeded);

    const bought = await provider.resolveSpin({
      bet: 10,
      buyFeature: true,
      seed: 88,
    });

    expect(bought.effectiveStake).toBe(1000);
    expect(bought.triggeredGuardians.length).toBeGreaterThanOrEqual(2);
    expect(bought.freeSpinsAwarded).toBeGreaterThanOrEqual(6);

    // Earned vaults MUST remain strictly intact!
    const vaultsAfter = provider.getVaultsForBet(10);
    expect(vaultsAfter.guardian_gold.currentCollectionValue).toBe(13);
    expect(vaultsAfter.guardian_jade.currentCollectionValue).toBe(9);
    expect(vaultsAfter.guardian_crimson.currentCollectionValue).toBe(14);
  });
});

describe('Sales Director Panel Deterministic Showcase Triggers', () => {
  it('guarantees all 7 Sales Director triggers cleanly', async () => {
    const provider = new TrinityDemoOutcomeProvider({ persist: false });

    const c1 = await provider.resolveSpin({
      bet: 10,
      forceTrigger: 'CASE_01_COLLECT',
      seed: 1,
    });
    expect(c1.spinCase).toBe('CASE_01');
    expect(c1.baseWin).toBe(0);
    expect(c1.collectionEvents.length).toBeGreaterThanOrEqual(1);
    expect(c1.triggeredGuardians).toEqual([]);

    const soloGold = await provider.resolveSpin({
      bet: 10,
      forceTrigger: 'SOLO_GOLD',
      seed: 2,
    });
    expect(soloGold.spinCase).toBe('CASE_05');
    expect(soloGold.triggeredGuardians).toEqual(['guardian_gold']);
    expect(soloGold.bonusInstantWin).toBeGreaterThanOrEqual(150);

    const soloJade = await provider.resolveSpin({
      bet: 10,
      forceTrigger: 'SOLO_JADE',
      seed: 3,
    });
    expect(soloJade.spinCase).toBe('CASE_05');
    expect(soloJade.triggeredGuardians).toEqual(['guardian_jade']);
    expect(soloJade.freeSpinsAwarded).toBe(10);

    const soloCrimson = await provider.resolveSpin({
      bet: 10,
      forceTrigger: 'SOLO_CRIMSON',
      seed: 4,
    });
    expect(soloCrimson.spinCase).toBe('CASE_05');
    expect(soloCrimson.triggeredGuardians).toEqual(['guardian_crimson']);
    expect(soloCrimson.freeSpinsAwarded).toBe(6);

    const dual = await provider.resolveSpin({
      bet: 10,
      forceTrigger: 'DUAL_SYNERGY',
      seed: 5,
    });
    expect(dual.spinCase).toBe('CASE_06');
    expect(dual.triggeredGuardians).toHaveLength(2);

    const triple = await provider.resolveSpin({
      bet: 10,
      forceTrigger: 'TRIPLE_TRINITY',
      seed: 6,
    });
    expect(triple.spinCase).toBe('CASE_07');
    expect(triple.triggeredGuardians).toEqual([
      'guardian_gold',
      'guardian_jade',
      'guardian_crimson',
    ]);
    expect(triple.bonusInstantWin).toBeGreaterThanOrEqual(500);
    expect(triple.freeSpinsAwarded).toBe(15);

    const grand = await provider.resolveSpin({
      bet: 10,
      forceTrigger: 'GRAND_JACKPOT',
      seed: 7,
    });
    expect(grand.jackpotWon?.tier).toBe('GRAND');
    expect(grand.jackpotWon?.multiplier).toBe(5000);
    expect(grand.totalWin).toBeGreaterThanOrEqual(50_000);
    expect(grand.winTier).toBe('EUPHORIA');

    expect(TRINITY_RGS_INTEGRATION_SPEC.catalogCode).toBe('PLS-008');
  });
});

describe('GOLDEN TRINITY FORTUNE Monte Carlo RTP Calibration (200,000 spins)', () => {
  it('calibrates combined Base + Collection Vaults + Free Spins + Jackpots RTP inside [95.5%, 97.0%]', () => {
    const SPIN_COUNT = Number(process.env.TRINITY_SIM_SPINS ?? 200_000);
    const SEED_OFFSET = Number(process.env.TRINITY_SIM_SEED ?? 420_000);
    const BET = 10;

    let vaults = createInitialVaultsForBet(BET, 0);
    let totalWagered = 0;
    let baseWaysReturned = 0;
    let vaultInstantReturned = 0;
    let freeSpinReturned = 0;
    let baseWinningSpins = 0;
    let collectionSpins = 0;
    let soloTriggers = 0;
    let dualTriggers = 0;
    let tripleTriggers = 0;
    let scatterTriggers = 0;
    let grandJackpots = 0;

    for (let i = 0; i < SPIN_COUNT; i++) {
      totalWagered += BET;
      const baseSpin = executeTrinitySpin({
        request: { bet: BET, seed: SEED_OFFSET + i },
        currentVaults: vaults,
        currentFreeSpins: null,
        now: i,
      });
      vaults = baseSpin.guardiansAfter;

      baseWaysReturned += baseSpin.baseWin;
      vaultInstantReturned += baseSpin.bonusInstantWin;
      if (baseSpin.baseWin > 0) baseWinningSpins++;
      if (baseSpin.collectionEvents.length > 0) collectionSpins++;
      if (baseSpin.triggeredGuardians.length === 1) soloTriggers++;
      else if (baseSpin.triggeredGuardians.length === 2) dualTriggers++;
      else if (baseSpin.triggeredGuardians.length === 3) tripleTriggers++;
      if (baseSpin.scatterCount >= 3) scatterTriggers++;
      if (baseSpin.jackpotWon?.tier === 'GRAND') grandJackpots++;

      let activeFs = baseSpin.activeFreeSpinsAfter;
      let fsStep = 0;
      while (activeFs && activeFs.remainingSpins > 0 && fsStep < 150) {
        const fsSpin = executeTrinitySpin({
          request: {
            bet: BET,
            isFreeSpin: true,
            activeModifiers: activeFs.activeModifiers,
            seed: 75_000_000 + i * 200 + fsStep,
          },
          currentVaults: vaults,
          currentFreeSpins: activeFs,
          now: i,
        });
        freeSpinReturned += fsSpin.totalWin;
        activeFs = fsSpin.activeFreeSpinsAfter;
        fsStep++;
      }
    }

    const totalReturned =
      baseWaysReturned + vaultInstantReturned + freeSpinReturned;
    const totalRtpPct = (totalReturned / totalWagered) * 100;
    const baseRtpPct = (baseWaysReturned / totalWagered) * 100;
    const vaultRtpPct = (vaultInstantReturned / totalWagered) * 100;
    const fsRtpPct = (freeSpinReturned / totalWagered) * 100;
    const baseHitPct = (baseWinningSpins / SPIN_COUNT) * 100;
    const colHitPct = (collectionSpins / SPIN_COUNT) * 100;

    console.info(
      `[GOLDEN TRINITY Monte Carlo ${SPIN_COUNT} spins] RTP=${totalRtpPct.toFixed(2)}% (Base243=${baseRtpPct.toFixed(2)}% + VaultInstant=${vaultRtpPct.toFixed(2)}% + FreeSpins=${fsRtpPct.toFixed(2)}%) | BaseHit=${baseHitPct.toFixed(2)}% | ColHit=${colHitPct.toFixed(2)}% | Awakenings: Solo=${soloTriggers}, Dual=${dualTriggers}, Triple=${tripleTriggers}, Scatters=${scatterTriggers}, Grands=${grandJackpots}`,
    );

    expect(totalRtpPct).toBeGreaterThanOrEqual(95.5);
    expect(totalRtpPct).toBeLessThanOrEqual(97.0);
    expect(baseHitPct).toBeGreaterThanOrEqual(22);
    expect(baseHitPct).toBeLessThanOrEqual(42);
    expect(soloTriggers).toBeGreaterThan(200);
  }, 45_000);
});
