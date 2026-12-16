import { describe, expect, it } from 'vitest';
import {
  BET_LEVELS,
  BUY_PASS_MULTS,
  GRAND_WHEEL_WEDGES,
  HOLD_TOTAL_CELLS,
  JACKPOT_MULTS,
  PerceivedGrowthRocketStore,
  ROCKET_GRID_COLS,
  ROCKET_GRID_ROWS,
  ROCKET_PAYLINES,
  ROCKET_PAYLINE_COUNT,
  ROCKET_PAYTABLE,
  ROCKET_TRIGGER_CONFIG,
  TRIPLE_ROCKET_POTS_STORAGE_KEY,
  TripleRocketOutcomeProvider,
  createHoldAndWinSession,
  createRocketMulberry32,
  evaluateRocketPaylines,
  getBuyPassCost,
  getRocketJackpotValues,
  spinGrandFireworkWheel,
  stepManualHoldRespin,
  streakToRocketStage,
  type HoldAndWinState,
  type RocketGrid,
  type RocketStorageAdapter,
  type RocketSymbolId,
} from '../math';

function gridFromRows(
  r0: [RocketSymbolId, RocketSymbolId, RocketSymbolId, RocketSymbolId, RocketSymbolId],
  r1: [RocketSymbolId, RocketSymbolId, RocketSymbolId, RocketSymbolId, RocketSymbolId],
  r2: [RocketSymbolId, RocketSymbolId, RocketSymbolId, RocketSymbolId, RocketSymbolId],
): RocketGrid {
  const g: RocketGrid = [];
  for (let col = 0; col < ROCKET_GRID_COLS; col++) {
    g.push([r0[col], r1[col], r2[col]]);
  }
  return g;
}

function createMockStorage(): RocketStorageAdapter {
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

/** Runs a Hold & Win session to completion (including all Grand Firework Wheel spins) using deterministic RNG. */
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
    const res = spinGrandFireworkWheel(state, rng);
    state = res.state;
    wheelGuard++;
  }
  return state;
}

describe('TRIPLE ROCKET FORTUNE Paylines, Paytable & Grand Firework Wheel Configuration', () => {
  it('defines 25 distinct 5x3 paylines, bet levels, jackpots, buy passes, storage key, and 10 Grand Firework Wheel wedges', () => {
    expect(TRIPLE_ROCKET_POTS_STORAGE_KEY).toBe('pulse_arcade_triple_rocket_pots_v1');
    expect(ROCKET_PAYLINES).toHaveLength(ROCKET_PAYLINE_COUNT);
    const unique = new Set(ROCKET_PAYLINES.map((p) => p.join('-')));
    expect(unique.size).toBe(25);
    for (const path of ROCKET_PAYLINES) {
      expect(path).toHaveLength(ROCKET_GRID_COLS);
      for (const r of path) {
        expect(r).toBeGreaterThanOrEqual(0);
        expect(r).toBeLessThan(ROCKET_GRID_ROWS);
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
    expect(getRocketJackpotValues(10)).toEqual({
      MINI: 200,
      MINOR: 1000,
      MAJOR: 10000,
      SUPER: 25000,
      GRAND: 50000,
    });
    expect(BUY_PASS_MULTS).toEqual({ SINGLE_ROCKET: 80, TRIPLE_POP: 200 });
    expect(getBuyPassCost(10, 'SINGLE_ROCKET')).toBe(800);
    expect(getBuyPassCost(10, 'TRIPLE_POP')).toBe(2000);

    expect(GRAND_WHEEL_WEDGES).toHaveLength(10);
    const totalWeight = GRAND_WHEEL_WEDGES.reduce(
      (sum, w) => sum + (w.weight ?? 0),
      0,
    );
    expect(totalWeight).toBe(10_000);
  });

  it('evaluates 25 paylines left-to-right with WILD substitution and blocks Rocket Tokens / WHEEL', () => {
    const grid = gridFromRows(
      ['A', 'K', 'Q', 'J', 'A'],
      ['DRUM', 'WILD', 'DRUM', 'DRUM', 'ROCKET_PURPLE'],
      ['ROCKET_GREEN', 'WILD', 'WILD', 'WILD', 'WILD'],
    );
    const wins = evaluateRocketPaylines(grid, 25);
    const centerWin = wins.find((w) => w.lineIndex === 0);
    expect(centerWin).toBeDefined();
    expect(centerWin!.symbol).toBe('DRUM');
    expect(centerWin!.count).toBe(4);
    expect(centerWin!.payout).toBe(ROCKET_PAYTABLE.DRUM[4]);

    // Bottom horizontal starts with ROCKET_GREEN -> must NOT win despite 4 WILDs!
    expect(wins.find((w) => w.lineIndex === 2)).toBeUndefined();
  });
});

describe('3-Rocket Perceived-Growth Store (ADR-0006)', () => {
  it('isolates rockets per bet level, escalates Stages 1->2->3, and applies selective reset', () => {
    const storage = createMockStorage();
    const store = new PerceivedGrowthRocketStore({ storage });

    expect(streakToRocketStage(0)).toBe(1);
    expect(streakToRocketStage(3)).toBe(1);
    expect(streakToRocketStage(4)).toBe(2);
    expect(streakToRocketStage(9)).toBe(2);
    expect(streakToRocketStage(10)).toBe(3);

    const rocketGrid = gridFromRows(
      ['A', 'K', 'Q', 'J', 'A'],
      ['ROCKET_PURPLE', 'K', 'ROCKET_GREEN', 'J', 'A'],
      ['Q', 'J', 'A', 'K', 'Q'],
    );

    // Feed 10 non-popping spins on Bet 10 (high RNG = 0.999 never pops before pity)
    const noPopRng = () => 0.999;
    for (let i = 0; i < 10; i++) {
      store.processLandedRockets(10, rocketGrid, noPopRng);
    }

    const bet10Rockets = store.getRocketsForBet(10);
    expect(bet10Rockets.purple.streak).toBe(10);
    expect(bet10Rockets.purple.stage).toBe(3);
    expect(bet10Rockets.green.streak).toBe(10);
    expect(bet10Rockets.green.stage).toBe(3);
    expect(bet10Rockets.red.streak).toBe(0);
    expect(bet10Rockets.red.stage).toBe(1);

    // Switch to Bet 50 -> strictly isolated at Stage 1 (streak 0)!
    const bet50Rockets = store.getRocketsForBet(50);
    expect(bet50Rockets.purple.streak).toBe(0);
    expect(bet50Rockets.purple.stage).toBe(1);

    // Selective reset on Bet 10: force ONLY purple to pop -> green MUST keep Stage 3 / streak 11!
    const popRes = store.processLandedRockets(10, rocketGrid, noPopRng, [
      'purple',
    ]);
    expect(popRes.triggeredRockets).toEqual(['purple']);
    expect(popRes.rocketsSnapshot.purple.stage).toBe(1);
    expect(popRes.rocketsSnapshot.purple.streak).toBe(0);
    expect(popRes.rocketsSnapshot.purple.totalPops).toBe(1);
    expect(popRes.rocketsSnapshot.green.stage).toBe(3);
    expect(popRes.rocketsSnapshot.green.streak).toBe(11);

    // Reload from same storage -> persisted cleanly!
    const reloaded = new PerceivedGrowthRocketStore({ storage });
    expect(reloaded.getRocketsForBet(10).purple.totalPops).toBe(1);
    expect(reloaded.getRocketsForBet(10).green.stage).toBe(3);
  });

  it('guarantees a Rocket Pop at or before the Safety Pity Ceiling', () => {
    const store = new PerceivedGrowthRocketStore({ persist: false });
    const onePurpleGrid = gridFromRows(
      ['A', 'K', 'Q', 'J', 'A'],
      ['ROCKET_PURPLE', 'K', 'Q', 'J', 'A'],
      ['Q', 'J', 'A', 'K', 'Q'],
    );
    const highRng = () => 0.999999; // refuses random pop until probability reaches 1.0!
    let popStep = -1;
    for (let i = 1; i <= ROCKET_TRIGGER_CONFIG.pityCeiling + 2; i++) {
      const res = store.processLandedRockets(10, onePurpleGrid, highRng);
      if (res.triggeredRockets.includes('purple')) {
        popStep = i;
        break;
      }
    }
    expect(popStep).toBe(ROCKET_TRIGGER_CONFIG.pityCeiling);
  });

  it('supports simultaneous 2-rocket and TRIPLE POP! bursts AND non-destructive forceStage3Preview', () => {
    const store = new PerceivedGrowthRocketStore({ persist: false });
    const allThreeGrid = gridFromRows(
      ['ROCKET_PURPLE', 'K', 'ROCKET_RED', 'J', 'ROCKET_GREEN'],
      ['A', 'K', 'Q', 'J', 'A'],
      ['Q', 'J', 'A', 'K', 'Q'],
    );

    // Non-destructive preview returns Stage 3 for all 3 rockets without mutating saved Stage 1!
    const preview = store.forceStage3Preview(10);
    expect(preview.purple.stage).toBe(3);
    expect(preview.red.stage).toBe(3);
    expect(preview.green.stage).toBe(3);
    expect(store.getRocketsForBet(10).purple.stage).toBe(1);

    // Simultaneous TRIPLE POP!
    const triple = store.processLandedRockets(10, allThreeGrid, () => 0.0001);
    expect(triple.triggeredRockets).toEqual(['purple', 'red', 'green']);
    expect(triple.flyEvents.filter((e) => e.triggeredPop)).toHaveLength(3);
  });
});

describe('Manual Hold & Win 15-Cell Engine & Grand Firework Wheel', () => {
  it('enforces 3-respin reset vs Green EXTRA SPINS 4-respin reset on manual steps', () => {
    const rng = createRocketMulberry32(101);
    const purpleSession = createHoldAndWinSession(['purple'], 10, 'r-purp', rng);
    expect(purpleSession.maxRespins).toBe(3);
    expect(purpleSession.respinsLeft).toBe(3);
    expect(purpleSession.pendingWheelSpins).toBe(0);

    const greenSession = createHoldAndWinSession(['green'], 10, 'r-grn', rng);
    expect(greenSession.maxRespins).toBe(4);
    expect(greenSession.respinsLeft).toBe(4);

    // Miss decrements respinsLeft (4 -> 3); landing a coin resets back to 4!
    const missStep = stepManualHoldRespin(greenSession, rng, 'FORCE_MISS');
    expect(missStep.respinReset).toBe(false);
    expect(missStep.state.respinsLeft).toBe(3);

    const hitStep = stepManualHoldRespin(missStep.state, rng, 'FORCE_LAND_ONE');
    expect(hitStep.respinReset).toBe(true);
    expect(hitStep.state.respinsLeft).toBe(4);
    expect(hitStep.state.lockedCount).toBe(greenSession.lockedCount + 1);
  });

  it('executes Purple Boost upgrades, Red Collector absorption, Wheel coins, and 15/15 GRAND award', () => {
    const rng = createRocketMulberry32(202);
    const triple = createHoldAndWinSession(
      ['purple', 'red', 'green'],
      10,
      'r-triple',
      rng,
      { initialCoinCount: 4 },
    );
    expect(triple.pendingWheelSpins).toBe(2);

    // 1. Purple ULTRA SPINS Boost coin upgrades existing locked cash coins x2/x3
    const boostRes = stepManualHoldRespin(triple, rng, 'FORCE_PURPLE_BOOST');
    expect(boostRes.newCells[0].kind).toBe('boost');
    expect(boostRes.boostedCoords.length).toBeGreaterThanOrEqual(1);
    for (const b of boostRes.boostedCoords) {
      expect(b.toMult).toBeGreaterThan(b.fromMult);
    }

    // 2. Red DOUBLE UP Collector absorbs sum of locked coins
    const collectorRes = stepManualHoldRespin(
      boostRes.state,
      rng,
      'FORCE_RED_COLLECTOR',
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

    // 4. Grand Firework Wheel 'upgrade_all' doubles locked coins; 'jp_minor' adds 100x
    const upgradeSpin = spinGrandFireworkWheel(
      wheelCoinRes.state,
      rng,
      'upgrade_all',
    );
    expect(upgradeSpin.wedge.kind).toBe('upgrade_all');
    expect(upgradeSpin.addedMult).toBeGreaterThan(0);
    expect(upgradeSpin.state.pendingWheelSpins).toBe(2);

    const minorSpin = spinGrandFireworkWheel(upgradeSpin.state, rng, 'jp_minor');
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

describe('TripleRocketOutcomeProvider Director Triggers & Buy Pass (80x / 200x)', () => {
  it('executes all 5 Director triggers cleanly including interactive 2-tap GRAND_15_OF_15', () => {
    const rng = createRocketMulberry32(303);
    const provider = new TripleRocketOutcomeProvider(rng);
    const store = new PerceivedGrowthRocketStore({ persist: false });

    // STAGE_3_ALL: non-destructive preview
    const s3 = provider.spinBase(10, store, 'STAGE_3_ALL');
    expect(s3.rocketsSnapshot.purple.stage).toBe(3);
    expect(s3.rocketsSnapshot.red.stage).toBe(3);
    expect(s3.rocketsSnapshot.green.stage).toBe(3);
    expect(s3.holdAndWinInit).toBeUndefined();
    expect(store.getRocketsForBet(10).purple.stage).toBe(1);

    // POP_SINGLE_PURPLE
    const singlePurple = provider.spinBase(10, store, 'POP_SINGLE_PURPLE');
    expect(singlePurple.triggeredRockets).toEqual(['purple']);
    expect(singlePurple.holdAndWinInit?.activeRockets).toEqual(['purple']);
    expect(singlePurple.holdAndWinInit?.maxRespins).toBe(3);

    // TRIPLE_POP
    const triple = provider.spinBase(10, store, 'TRIPLE_POP');
    expect(triple.triggeredRockets).toEqual(['purple', 'red', 'green']);
    expect(triple.holdAndWinInit?.maxRespins).toBe(4);
    expect(triple.holdAndWinInit?.pendingWheelSpins).toBe(2);

    // GRAND_WHEEL
    const wheel = provider.spinBase(10, store, 'GRAND_WHEEL');
    expect(wheel.triggeredRockets).toEqual(['red']);
    expect(wheel.holdAndWinInit?.pendingWheelSpins).toBe(1);

    // GRAND_15_OF_15: starts at 13/15 + 2 respins -> tap 1 hits 14/15 -> tap 2 hits 15/15 GRAND!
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

  it('preserves saved rocket streaks when purchasing Buy Pass (80x / 200x)', () => {
    const provider = new TripleRocketOutcomeProvider(createRocketMulberry32(404));
    const store = new PerceivedGrowthRocketStore({ persist: false });
    const seeded = store.getRocketsForBet(10);
    seeded.purple.streak = 8;
    seeded.green.streak = 11;
    store.setRocketsForBet(10, seeded);

    const buySingle = provider.buyPass(10, 'SINGLE_ROCKET', store);
    expect(buySingle.triggeredRockets).toHaveLength(1);
    expect(buySingle.holdAndWinInit).toBeDefined();

    const buyTriple = provider.buyPass(10, 'TRIPLE_POP', store);
    expect(buyTriple.triggeredRockets).toEqual(['purple', 'red', 'green']);
    expect(buyTriple.holdAndWinInit?.maxRespins).toBe(4);
    expect(buyTriple.holdAndWinInit?.pendingWheelSpins).toBe(2);

    // Earned streaks remain strictly untouched!
    expect(store.getRocketsForBet(10).purple.streak).toBe(8);
    expect(store.getRocketsForBet(10).green.streak).toBe(11);
  });
});

describe('TRIPLE ROCKET FORTUNE 200,000-Spin Monte Carlo & Buy Pass Calibration', () => {
  it('hits Total RTP 95.5%–97.6% (Base 24%–29% + Bonus 67%–73%) and Rocket hit rate >= 50%', () => {
    const SPIN_COUNT = Number(process.env.ROCKET_SIM_SPINS ?? 200_000);
    const SEED = Number(process.env.ROCKET_SIM_SEED ?? 20261211);
    const BET = 10;

    const rng = createRocketMulberry32(SEED);
    const provider = new TripleRocketOutcomeProvider(rng);
    const store = new PerceivedGrowthRocketStore({ persist: false });

    let totalWagered = 0;
    let totalBaseWin = 0;
    let totalBonusWin = 0;
    let baseHitSpins = 0;
    let rocketHitSpins = 0;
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
      if (base.flyEvents.length > 0) rocketHitSpins++;

      if (base.holdAndWinInit) {
        totalBonuses++;
        if (base.triggeredRockets.length === 1) singleBonuses++;
        else if (base.triggeredRockets.length === 2) dualBonuses++;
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
    const rocketHitPct = (rocketHitSpins / SPIN_COUNT) * 100;
    const avgBonusX =
      totalBonuses > 0 ? totalBonusWin / (totalBonuses * BET) : 0;

    console.info(
      `[TRIPLE ROCKET Monte Carlo ${SPIN_COUNT} spins] TotalRTP=${totalRtpPct.toFixed(2)}% (Base=${baseRtpPct.toFixed(2)}% + HoldAndWin=${bonusRtpPct.toFixed(2)}%) | BaseHit=${baseHitPct.toFixed(2)}% | RocketHit=${rocketHitPct.toFixed(2)}% | Bonuses=${totalBonuses} (1R=${singleBonuses}, 2R=${dualBonuses}, 3R=${tripleBonuses}, avg=${avgBonusX.toFixed(1)}x, 15/15Grands=${grand15Hits})`,
    );

    expect(totalRtpPct).toBeGreaterThanOrEqual(95.5);
    expect(totalRtpPct).toBeLessThanOrEqual(97.6);
    expect(baseRtpPct).toBeGreaterThanOrEqual(24);
    expect(baseRtpPct).toBeLessThanOrEqual(29);
    expect(bonusRtpPct).toBeGreaterThanOrEqual(67);
    expect(bonusRtpPct).toBeLessThanOrEqual(73);
    expect(rocketHitPct).toBeGreaterThanOrEqual(50);
    expect(dualBonuses + tripleBonuses).toBeGreaterThan(20);
  }, 45_000);

  it('verifies Buy Pass SINGLE_ROCKET (80x) and TRIPLE_POP (200x) each return ~95%–99% over 5,000 buys', () => {
    const BUY_SAMPLES = 5_000;
    const BET = 10;

    // 1. SINGLE_ROCKET (80x)
    const rngSingle = createRocketMulberry32(880_001);
    const providerSingle = new TripleRocketOutcomeProvider(rngSingle);
    const storeSingle = new PerceivedGrowthRocketStore({ persist: false });
    let singleMultSum = 0;
    const byRocketSum = { purple: 0, red: 0, green: 0 };
    const byRocketCount = { purple: 0, red: 0, green: 0 };

    for (let i = 0; i < BUY_SAMPLES; i++) {
      const init = providerSingle.buyPass(BET, 'SINGLE_ROCKET', storeSingle);
      const rocket = init.triggeredRockets[0];
      const done = runHoldSessionToCompletion(init.holdAndWinInit!, rngSingle);
      singleMultSum += done.totalBonusMult;
      byRocketSum[rocket] += done.totalBonusMult;
      byRocketCount[rocket] += 1;
    }
    const singleRtpPct =
      (singleMultSum / (BUY_SAMPLES * BUY_PASS_MULTS.SINGLE_ROCKET)) * 100;

    // 2. TRIPLE_POP (200x)
    const rngTriple = createRocketMulberry32(990_002);
    const providerTriple = new TripleRocketOutcomeProvider(rngTriple);
    const storeTriple = new PerceivedGrowthRocketStore({ persist: false });
    let tripleMultSum = 0;
    for (let i = 0; i < BUY_SAMPLES; i++) {
      const init = providerTriple.buyPass(BET, 'TRIPLE_POP', storeTriple);
      const done = runHoldSessionToCompletion(init.holdAndWinInit!, rngTriple);
      tripleMultSum += done.totalBonusMult;
    }
    const tripleRtpPct =
      (tripleMultSum / (BUY_SAMPLES * BUY_PASS_MULTS.TRIPLE_POP)) * 100;

    console.info(
      `[TRIPLE ROCKET Buy Pass ${BUY_SAMPLES}x] SINGLE_ROCKET(80x) RTP=${singleRtpPct.toFixed(2)}% (avg ${(singleMultSum / BUY_SAMPLES).toFixed(1)}x | Purple=${(byRocketSum.purple / byRocketCount.purple).toFixed(1)}x, Red=${(byRocketSum.red / byRocketCount.red).toFixed(1)}x, Green=${(byRocketSum.green / byRocketCount.green).toFixed(1)}x) | TRIPLE_POP(200x) RTP=${tripleRtpPct.toFixed(2)}% (avg ${(tripleMultSum / BUY_SAMPLES).toFixed(1)}x)`,
    );

    expect(singleRtpPct).toBeGreaterThanOrEqual(95.0);
    expect(singleRtpPct).toBeLessThanOrEqual(99.0);
    expect(tripleRtpPct).toBeGreaterThanOrEqual(95.0);
    expect(tripleRtpPct).toBeLessThanOrEqual(99.0);
  }, 30_000);
});
