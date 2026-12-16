import { describe, expect, it } from 'vitest';
import {
  BEAN_GRID_COLS,
  BEAN_GRID_ROWS,
  BEAN_PAYLINES,
  BEAN_PAYLINE_COUNT,
  BEAN_PAYTABLE,
  BET_LEVELS,
  BUY_PASS_MULTS,
  BeanstalkOutcomeProvider,
  GRAND_WHEEL_WEDGES,
  HOLD_TOTAL_CELLS,
  JACKPOT_MULTS,
  POT_TRIGGER_CONFIG,
  PerceivedGrowthPotStore,
  createBeanMulberry32,
  createHoldAndWinSession,
  evaluateBeanPaylines,
  getBeanJackpotValues,
  getBuyPassCost,
  spinGrandSkyWheel,
  stepManualHoldRespin,
  streakToGrowthForm,
  type BeanGrid,
  type BeanStorageAdapter,
  type BeanSymbolId,
  type HoldAndWinState,
} from '../math';

function gridFromRows(
  r0: [BeanSymbolId, BeanSymbolId, BeanSymbolId, BeanSymbolId, BeanSymbolId],
  r1: [BeanSymbolId, BeanSymbolId, BeanSymbolId, BeanSymbolId, BeanSymbolId],
  r2: [BeanSymbolId, BeanSymbolId, BeanSymbolId, BeanSymbolId, BeanSymbolId],
): BeanGrid {
  const g: BeanGrid = [];
  for (let col = 0; col < BEAN_GRID_COLS; col++) {
    g.push([r0[col], r1[col], r2[col]]);
  }
  return g;
}

function createMockStorage(): BeanStorageAdapter {
  const store = new Map<string, string>();
  return {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

/** Runs a Hold & Win session to completion (including all Grand Sky Wheel spins) using deterministic RNG. */
function runHoldSessionToCompletion(
  initial: HoldAndWinState,
  rng: () => number,
): HoldAndWinState {
  let state = initial;
  let guard = 0;
  while (state.active && guard < 120) {
    const step = stepManualHoldRespin(state, rng);
    state = step.state;
    guard++;
  }
  let wheelGuard = 0;
  while (state.pendingWheelSpins > 0 && wheelGuard < 20) {
    const res = spinGrandSkyWheel(state, rng);
    state = res.state;
    wheelGuard++;
  }
  return state;
}

describe('BEANSTALK FORTUNE Paylines, Paytable & Grand Sky Wheel Configuration', () => {
  it('defines 25 distinct 5x3 paylines, bet levels, jackpots, buy passes, and 10 Grand Sky Wheel wedges', () => {
    expect(BEAN_PAYLINES).toHaveLength(BEAN_PAYLINE_COUNT);
    const unique = new Set(BEAN_PAYLINES.map((p) => p.join('-')));
    expect(unique.size).toBe(25);
    for (const path of BEAN_PAYLINES) {
      expect(path).toHaveLength(BEAN_GRID_COLS);
      for (const r of path) {
        expect(r).toBeGreaterThanOrEqual(0);
        expect(r).toBeLessThan(BEAN_GRID_ROWS);
      }
    }

    expect([...BET_LEVELS]).toEqual([1, 2, 5, 10, 20, 50, 100]);
    expect(JACKPOT_MULTS).toEqual({
      MINI: 20,
      MINOR: 100,
      MAJOR: 1000,
      SUPER: 2500,
      GRAND: 5000,
    });
    expect(getBeanJackpotValues(10)).toEqual({
      MINI: 200,
      MINOR: 1000,
      MAJOR: 10000,
      SUPER: 25000,
      GRAND: 50000,
    });
    expect(BUY_PASS_MULTS).toEqual({ SINGLE_POT: 80, TRIPLE_POT: 200 });
    expect(getBuyPassCost(10, 'SINGLE_POT')).toBe(800);
    expect(getBuyPassCost(10, 'TRIPLE_POT')).toBe(2000);

    expect(GRAND_WHEEL_WEDGES).toHaveLength(10);
    const totalWeight = GRAND_WHEEL_WEDGES.reduce(
      (sum, w) => sum + (w.weight ?? 0),
      0,
    );
    expect(totalWeight).toBe(10_000);
  });

  it('evaluates 25 paylines left-to-right with WILD substitution and blocks Magic Beans / WHEEL', () => {
    const grid = gridFromRows(
      ['A', 'K', 'Q', 'J', 'A'],
      ['HARP', 'WILD', 'HARP', 'HARP', 'BEAN_GOLD'],
      ['BEAN_EMERALD', 'WILD', 'WILD', 'WILD', 'WILD'],
    );
    const wins = evaluateBeanPaylines(grid, 25);
    const centerWin = wins.find((w) => w.lineIndex === 0);
    expect(centerWin).toBeDefined();
    expect(centerWin!.symbol).toBe('HARP');
    expect(centerWin!.count).toBe(4);
    expect(centerWin!.payout).toBe(BEAN_PAYTABLE.HARP[4]);

    // Bottom horizontal starts with BEAN_EMERALD -> must NOT win despite 4 WILDs!
    expect(wins.find((w) => w.lineIndex === 2)).toBeUndefined();
  });
});

describe('3-Pot Perceived-Growth Store (ADR-0006)', () => {
  it('isolates pots per bet level, evolves Forms 1->2->3, and applies selective reset', () => {
    const storage = createMockStorage();
    const store = new PerceivedGrowthPotStore({ storage });

    expect(streakToGrowthForm(0)).toBe(1);
    expect(streakToGrowthForm(3)).toBe(1);
    expect(streakToGrowthForm(4)).toBe(2);
    expect(streakToGrowthForm(9)).toBe(2);
    expect(streakToGrowthForm(10)).toBe(3);

    const goldBeanGrid = gridFromRows(
      ['A', 'K', 'Q', 'J', 'A'],
      ['BEAN_GOLD', 'K', 'BEAN_EMERALD', 'J', 'A'],
      ['Q', 'J', 'A', 'K', 'Q'],
    );

    // Feed 10 non-bursting spins on Bet 10 (always-high RNG = 0.999 never random-bursts before pity)
    const noBurstRng = () => 0.999;
    for (let i = 0; i < 10; i++) {
      store.processLandedBeans(10, goldBeanGrid, noBurstRng);
    }

    const bet10Pots = store.getPotsForBet(10);
    expect(bet10Pots.gold.streak).toBe(10);
    expect(bet10Pots.gold.form).toBe(3);
    expect(bet10Pots.emerald.streak).toBe(10);
    expect(bet10Pots.emerald.form).toBe(3);
    expect(bet10Pots.crimson.streak).toBe(0);
    expect(bet10Pots.crimson.form).toBe(1);

    // Switch to Bet 50 -> strictly isolated at Form 1 (streak 0)!
    const bet50Pots = store.getPotsForBet(50);
    expect(bet50Pots.gold.streak).toBe(0);
    expect(bet50Pots.gold.form).toBe(1);

    // Selective reset on Bet 10: force ONLY gold to burst -> emerald MUST keep Form 3 / streak 10!
    const burstRes = store.processLandedBeans(10, goldBeanGrid, noBurstRng, [
      'gold',
    ]);
    expect(burstRes.triggeredPots).toEqual(['gold']);
    expect(burstRes.potsSnapshot.gold.form).toBe(1);
    expect(burstRes.potsSnapshot.gold.streak).toBe(0);
    expect(burstRes.potsSnapshot.gold.totalBursts).toBe(1);
    expect(burstRes.potsSnapshot.emerald.form).toBe(3);
    expect(burstRes.potsSnapshot.emerald.streak).toBe(11); // landed an emerald bean on same spin without bursting!

    // Reload from same storage -> persisted cleanly!
    const reloaded = new PerceivedGrowthPotStore({ storage });
    expect(reloaded.getPotsForBet(10).gold.totalBursts).toBe(1);
    expect(reloaded.getPotsForBet(10).emerald.form).toBe(3);
  });

  it('guarantees a Pot Burst at or before the Safety Pity Ceiling', () => {
    const store = new PerceivedGrowthPotStore({ persist: false });
    const oneGoldGrid = gridFromRows(
      ['A', 'K', 'Q', 'J', 'A'],
      ['BEAN_GOLD', 'K', 'Q', 'J', 'A'],
      ['Q', 'J', 'A', 'K', 'Q'],
    );
    const highRng = () => 0.999999; // refuses random burst until probability reaches 1.0!
    let burstStep = -1;
    for (let i = 1; i <= POT_TRIGGER_CONFIG.pityCeiling + 2; i++) {
      const res = store.processLandedBeans(10, oneGoldGrid, highRng);
      if (res.triggeredPots.includes('gold')) {
        burstStep = i;
        break;
      }
    }
    expect(burstStep).toBe(POT_TRIGGER_CONFIG.pityCeiling);
  });

  it('supports simultaneous 2-pot and 3-pot bursts AND non-destructive forceForm3Preview', () => {
    const store = new PerceivedGrowthPotStore({ persist: false });
    const allThreeGrid = gridFromRows(
      ['BEAN_GOLD', 'K', 'BEAN_EMERALD', 'J', 'BEAN_CRIMSON'],
      ['A', 'K', 'Q', 'J', 'A'],
      ['Q', 'J', 'A', 'K', 'Q'],
    );

    // Non-destructive preview returns Form 3 for all 3 pots without mutating saved Form 1!
    const preview = store.forceForm3Preview(10);
    expect(preview.gold.form).toBe(3);
    expect(preview.emerald.form).toBe(3);
    expect(preview.crimson.form).toBe(3);
    expect(store.getPotsForBet(10).gold.form).toBe(1);

    // Simultaneous 3-pot burst
    const triple = store.processLandedBeans(10, allThreeGrid, () => 0.0001);
    expect(triple.triggeredPots).toEqual(['gold', 'emerald', 'crimson']);
    expect(triple.flyEvents.filter((e) => e.triggeredBurst)).toHaveLength(3);
  });
});

describe('Manual Hold & Win 15-Cell Engine & Grand Sky Wheel', () => {
  it('enforces 3-respin reset vs Emerald 4-respin reset on manual steps', () => {
    const rng = createBeanMulberry32(101);
    const goldSession = createHoldAndWinSession(['gold'], 10, 'r-gold', rng);
    expect(goldSession.maxRespins).toBe(3);
    expect(goldSession.respinsLeft).toBe(3);
    expect(goldSession.pendingWheelSpins).toBe(0);

    const emeraldSession = createHoldAndWinSession(
      ['emerald'],
      10,
      'r-em',
      rng,
    );
    expect(emeraldSession.maxRespins).toBe(4);
    expect(emeraldSession.respinsLeft).toBe(4);

    // Miss decrements respinsLeft (4 -> 3); landing a coin resets back to 4!
    const missStep = stepManualHoldRespin(emeraldSession, rng, 'FORCE_MISS');
    expect(missStep.respinReset).toBe(false);
    expect(missStep.state.respinsLeft).toBe(3);

    const hitStep = stepManualHoldRespin(missStep.state, rng, 'FORCE_LAND_ONE');
    expect(hitStep.respinReset).toBe(true);
    expect(hitStep.state.respinsLeft).toBe(4);
    expect(hitStep.state.lockedCount).toBe(emeraldSession.lockedCount + 1);
  });

  it('executes Gold Boost upgrades, Crimson Collector absorption, Wheel coins, and 15/15 GRAND award', () => {
    const rng = createBeanMulberry32(202);
    const triple = createHoldAndWinSession(
      ['gold', 'emerald', 'crimson'],
      10,
      'r-triple',
      rng,
      { initialCoinCount: 4 },
    );
    expect(triple.pendingWheelSpins).toBe(2);

    // 1. Gold Boost coin upgrades existing locked cash coins x2/x3
    const boostRes = stepManualHoldRespin(triple, rng, 'FORCE_GOLD_BOOST');
    expect(boostRes.newCells[0].kind).toBe('boost');
    expect(boostRes.boostedCoords.length).toBeGreaterThanOrEqual(1);
    for (const b of boostRes.boostedCoords) {
      expect(b.toMult).toBeGreaterThan(b.fromMult);
    }

    // 2. Crimson Collector absorbs sum of all locked cash coins
    const collectorRes = stepManualHoldRespin(
      boostRes.state,
      rng,
      'FORCE_CRIMSON_COLLECTOR',
    );
    expect(collectorRes.collectorEvents).toHaveLength(1);
    expect(collectorRes.collectorEvents[0].absorbedMult).toBeGreaterThan(0);
    expect(collectorRes.collectorEvents[0].sources.length).toBeGreaterThanOrEqual(
      1,
    );
    expect(collectorRes.newCells[0].kind).toBe('collector');

    // 3. Wheel coin adds +1 pendingWheelSpins
    const wheelCoinRes = stepManualHoldRespin(
      collectorRes.state,
      rng,
      'FORCE_WHEEL_COIN',
    );
    expect(wheelCoinRes.triggeredWheel).toBe(true);
    expect(wheelCoinRes.state.pendingWheelSpins).toBe(3);

    // 4. Grand Sky Wheel 'upgrade_all' doubles all locked cash coins; 'jp_minor' adds 100x
    const upgradeSpin = spinGrandSkyWheel(
      wheelCoinRes.state,
      rng,
      'upgrade_all',
    );
    expect(upgradeSpin.wedge.kind).toBe('upgrade_all');
    expect(upgradeSpin.addedMult).toBeGreaterThan(0);
    expect(upgradeSpin.state.pendingWheelSpins).toBe(2);

    const minorSpin = spinGrandSkyWheel(upgradeSpin.state, rng, 'jp_minor');
    expect(minorSpin.wedge.tier).toBe('MINOR');
    expect(minorSpin.addedMult).toBe(100);
    expect(minorSpin.state.wheelAwardedMult).toBe(100);
    expect(minorSpin.state.pendingWheelSpins).toBe(1);

    // 5. Filling all 15/15 cells immediately awards GRAND (5000x) and completes!
    const fillRes = stepManualHoldRespin(
      minorSpin.state,
      rng,
      'FORCE_FILL_ALL',
    );
    expect(fillRes.state.lockedCount).toBe(HOLD_TOTAL_CELLS);
    expect(fillRes.grandHit).toBe(true);
    expect(fillRes.completed).toBe(true);
    expect(fillRes.state.grandAwarded).toBe(true);
    expect(fillRes.state.totalBonusMult).toBeGreaterThanOrEqual(
      JACKPOT_MULTS.GRAND,
    );
  });
});

describe('BeanstalkOutcomeProvider Director Triggers & Buy Pass (80x / 200x)', () => {
  it('executes all 5 Director triggers cleanly including interactive 2-tap GRAND_15_OF_15', () => {
    const rng = createBeanMulberry32(303);
    const provider = new BeanstalkOutcomeProvider(rng);
    const store = new PerceivedGrowthPotStore({ persist: false });

    // FORM_3_ALL: non-destructive preview
    const f3 = provider.spinBase(10, store, 'FORM_3_ALL');
    expect(f3.potsSnapshot.gold.form).toBe(3);
    expect(f3.potsSnapshot.emerald.form).toBe(3);
    expect(f3.potsSnapshot.crimson.form).toBe(3);
    expect(f3.holdAndWinInit).toBeUndefined();
    expect(store.getPotsForBet(10).gold.form).toBe(1);

    // BURST_SINGLE_GOLD
    const singleGold = provider.spinBase(10, store, 'BURST_SINGLE_GOLD');
    expect(singleGold.triggeredPots).toEqual(['gold']);
    expect(singleGold.holdAndWinInit?.activePots).toEqual(['gold']);
    expect(singleGold.holdAndWinInit?.maxRespins).toBe(3);

    // BURST_TRIPLE_POT
    const triple = provider.spinBase(10, store, 'BURST_TRIPLE_POT');
    expect(triple.triggeredPots).toEqual(['gold', 'emerald', 'crimson']);
    expect(triple.holdAndWinInit?.maxRespins).toBe(4);
    expect(triple.holdAndWinInit?.pendingWheelSpins).toBe(2);

    // GRAND_WHEEL
    const wheel = provider.spinBase(10, store, 'GRAND_WHEEL');
    expect(wheel.triggeredPots).toEqual(['crimson']);
    expect(wheel.holdAndWinInit?.pendingWheelSpins).toBe(1);

    // GRAND_15_OF_15: starts at 13/15 + 2 respins -> click 1 hits 14/15 -> click 2 hits 15/15 GRAND!
    const g15 = provider.spinBase(10, store, 'GRAND_15_OF_15');
    expect(g15.holdAndWinInit?.lockedCount).toBe(13);
    expect(g15.holdAndWinInit?.respinsLeft).toBe(2);

    const tap1 = provider.stepHoldRespin(g15.holdAndWinInit!);
    expect(tap1.state.lockedCount).toBe(14);
    expect(tap1.grandHit).toBe(false);
    expect(tap1.completed).toBe(false);

    const tap2 = provider.stepHoldRespin(tap1.state);
    expect(tap2.state.lockedCount).toBe(15);
    expect(tap2.grandHit).toBe(true);
    expect(tap2.completed).toBe(true);
    expect(tap2.state.grandAwarded).toBe(true);
    expect(tap2.state.totalBonusMult).toBeGreaterThanOrEqual(5000);
  });

  it('preserves saved pot streaks when purchasing Buy Pass (80x / 200x)', () => {
    const provider = new BeanstalkOutcomeProvider(createBeanMulberry32(404));
    const store = new PerceivedGrowthPotStore({ persist: false });
    const seeded = store.getPotsForBet(10);
    seeded.gold.streak = 8;
    seeded.emerald.streak = 11;
    store.setPotsForBet(10, seeded);

    const buySingle = provider.buyPass(10, 'SINGLE_POT', store);
    expect(buySingle.triggeredPots).toHaveLength(1);
    expect(buySingle.holdAndWinInit).toBeDefined();

    const buyTriple = provider.buyPass(10, 'TRIPLE_POT', store);
    expect(buyTriple.triggeredPots).toEqual(['gold', 'emerald', 'crimson']);
    expect(buyTriple.holdAndWinInit?.maxRespins).toBe(4);
    expect(buyTriple.holdAndWinInit?.pendingWheelSpins).toBe(2);

    // Earned streaks remain strictly untouched!
    expect(store.getPotsForBet(10).gold.streak).toBe(8);
    expect(store.getPotsForBet(10).emerald.streak).toBe(11);
  });
});

describe('BEANSTALK FORTUNE 200,000-Spin Monte Carlo & Buy Pass Calibration', () => {
  it('hits Total RTP 95.2%–97.6% (Base 20%–32% + Bonus 64%–76%) and Magic Bean hit rate >= 45%', () => {
    const SPIN_COUNT = Number(process.env.BEAN_SIM_SPINS ?? 200_000);
    const SEED = Number(process.env.BEAN_SIM_SEED ?? 20261216);
    const BET = 10;

    const rng = createBeanMulberry32(SEED);
    const provider = new BeanstalkOutcomeProvider(rng);
    const store = new PerceivedGrowthPotStore({ persist: false });

    let totalWagered = 0;
    let totalBaseWin = 0;
    let totalBonusWin = 0;
    let baseHitSpins = 0;
    let beanHitSpins = 0;
    let totalBonuses = 0;
    let singleBonuses = 0;
    let dualBonuses = 0;
    let tripleBonuses = 0;
    let grand15Hits = 0;

    for (let i = 0; i < SPIN_COUNT; i++) {
      totalWagered += BET;
      const base = provider.spinBase(BET, store);
      totalBaseWin += base.baseWin;
      if (base.baseWin > 0) baseHitSpins++;
      if (base.flyEvents.length > 0) beanHitSpins++;

      if (base.holdAndWinInit) {
        totalBonuses++;
        if (base.triggeredPots.length === 1) singleBonuses++;
        else if (base.triggeredPots.length === 2) dualBonuses++;
        else tripleBonuses++;

        const done = runHoldSessionToCompletion(base.holdAndWinInit, rng);
        totalBonusWin += done.totalBonusMult * BET;
        if (done.grandAwarded) grand15Hits++;
      }
    }

    const totalRtpPct = ((totalBaseWin + totalBonusWin) / totalWagered) * 100;
    const baseRtpPct = (totalBaseWin / totalWagered) * 100;
    const bonusRtpPct = (totalBonusWin / totalWagered) * 100;
    const baseHitPct = (baseHitSpins / SPIN_COUNT) * 100;
    const beanHitPct = (beanHitSpins / SPIN_COUNT) * 100;
    const avgBonusX =
      totalBonuses > 0 ? totalBonusWin / (totalBonuses * BET) : 0;

    console.info(
      `[BEANSTALK Monte Carlo ${SPIN_COUNT} spins] TotalRTP=${totalRtpPct.toFixed(2)}% (Base=${baseRtpPct.toFixed(2)}% + HoldAndWin=${bonusRtpPct.toFixed(2)}%) | BaseHit=${baseHitPct.toFixed(2)}% | BeanHit=${beanHitPct.toFixed(2)}% | Bonuses=${totalBonuses} (1P=${singleBonuses}, 2P=${dualBonuses}, 3P=${tripleBonuses}, avg=${avgBonusX.toFixed(1)}x, 15/15Grands=${grand15Hits})`,
    );

    expect(totalRtpPct).toBeGreaterThanOrEqual(95.2);
    expect(totalRtpPct).toBeLessThanOrEqual(97.6);
    expect(baseRtpPct).toBeGreaterThanOrEqual(20);
    expect(baseRtpPct).toBeLessThanOrEqual(32);
    expect(bonusRtpPct).toBeGreaterThanOrEqual(64);
    expect(bonusRtpPct).toBeLessThanOrEqual(76);
    expect(beanHitPct).toBeGreaterThanOrEqual(45);
    expect(dualBonuses + tripleBonuses).toBeGreaterThan(20);
  }, 45_000);

  it('verifies Buy Pass SINGLE_POT (80x) and TRIPLE_POT (200x) each return ~95%–98% over 5,000 buys', () => {
    const BUY_SAMPLES = 5_000;
    const BET = 10;

    // 1. SINGLE_POT (80x)
    const rngSingle = createBeanMulberry32(880_001);
    const providerSingle = new BeanstalkOutcomeProvider(rngSingle);
    const storeSingle = new PerceivedGrowthPotStore({ persist: false });
    let singleMultSum = 0;
    const byPotSum = { gold: 0, emerald: 0, crimson: 0 };
    const byPotCount = { gold: 0, emerald: 0, crimson: 0 };

    for (let i = 0; i < BUY_SAMPLES; i++) {
      const init = providerSingle.buyPass(BET, 'SINGLE_POT', storeSingle);
      const pot = init.triggeredPots[0];
      const done = runHoldSessionToCompletion(init.holdAndWinInit!, rngSingle);
      singleMultSum += done.totalBonusMult;
      byPotSum[pot] += done.totalBonusMult;
      byPotCount[pot] += 1;
    }
    const singleRtpPct = (singleMultSum / (BUY_SAMPLES * BUY_PASS_MULTS.SINGLE_POT)) * 100;

    // 2. TRIPLE_POT (200x)
    const rngTriple = createBeanMulberry32(990_002);
    const providerTriple = new BeanstalkOutcomeProvider(rngTriple);
    const storeTriple = new PerceivedGrowthPotStore({ persist: false });
    let tripleMultSum = 0;
    for (let i = 0; i < BUY_SAMPLES; i++) {
      const init = providerTriple.buyPass(BET, 'TRIPLE_POT', storeTriple);
      const done = runHoldSessionToCompletion(init.holdAndWinInit!, rngTriple);
      tripleMultSum += done.totalBonusMult;
    }
    const tripleRtpPct = (tripleMultSum / (BUY_SAMPLES * BUY_PASS_MULTS.TRIPLE_POT)) * 100;

    console.info(
      `[BEANSTALK Buy Pass ${BUY_SAMPLES}x] SINGLE_POT(80x) RTP=${singleRtpPct.toFixed(2)}% (avg ${(singleMultSum / BUY_SAMPLES).toFixed(1)}x | Gold=${(byPotSum.gold / byPotCount.gold).toFixed(1)}x, Emerald=${(byPotSum.emerald / byPotCount.emerald).toFixed(1)}x, Crimson=${(byPotSum.crimson / byPotCount.crimson).toFixed(1)}x) | TRIPLE_POT(200x) RTP=${tripleRtpPct.toFixed(2)}% (avg ${(tripleMultSum / BUY_SAMPLES).toFixed(1)}x)`,
    );

    expect(singleRtpPct).toBeGreaterThanOrEqual(93.5);
    expect(singleRtpPct).toBeLessThanOrEqual(99.5);
    expect(tripleRtpPct).toBeGreaterThanOrEqual(93.5);
    expect(tripleRtpPct).toBeLessThanOrEqual(99.5);
  }, 30_000);
});
