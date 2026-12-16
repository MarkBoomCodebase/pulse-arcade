import {
  createHoldAndWinSession,
  spinGrandSkyWheel,
  stepManualHoldRespin,
  type HoldForceMode,
} from './holdAndWin';
import {
  BEAN_ALL_SYMBOLS,
  BEAN_BASE_WEIGHTS,
  BEAN_GRID_COLS,
  BEAN_GRID_ROWS,
  BEAN_PAYLINES,
  BEAN_PAYLINE_COUNT,
  BEAN_PAYTABLE,
  POT_IDS,
  POT_TO_BEAN,
  isMagicBeanSymbol,
  roundBeanCurrency,
  type BeanColumnWeights,
  type BeanReelStripWeights,
} from './paytable';
import type { PerceivedGrowthPotStore } from './potEngine';
import type {
  BeanGrid,
  BeanSymbolId,
  BeanWinLine,
  BeanstalkBaseOutcome,
  BeanstalkDirectorTrigger,
  BeanstalkRngFn,
  BuyPassTier,
  GrandWheelSpinResult,
  HoldAndWinState,
  HoldRespinStepResult,
  PotFlyEvent,
  PotId,
} from './types';

/** Deterministic 32-bit Mulberry32 PRNG returning floats in [0, 1). */
export function createBeanMulberry32(seed: number): BeanstalkRngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBeanAutoSeed(): number {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return buf[0] >>> 0;
  }
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

export function createBeanRoundId(rng: BeanstalkRngFn): string {
  const a = Math.floor(rng() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  const b = Math.floor(rng() * 0xffff)
    .toString(16)
    .padStart(4, '0');
  return `bean-${a}-${b}`;
}

function isNonPayingFeatureSymbol(sym: BeanSymbolId): boolean {
  return sym === 'WHEEL' || isMagicBeanSymbol(sym);
}

function pickWeightedBeanSymbol(
  weights: BeanColumnWeights,
  rng: BeanstalkRngFn,
  disallowWheel: boolean = false,
): BeanSymbolId {
  let total = 0;
  for (let i = 0; i < BEAN_ALL_SYMBOLS.length; i++) {
    const sym = BEAN_ALL_SYMBOLS[i];
    if (disallowWheel && sym === 'WHEEL') continue;
    total += weights[sym];
  }
  let roll = rng() * total;
  for (let i = 0; i < BEAN_ALL_SYMBOLS.length; i++) {
    const sym = BEAN_ALL_SYMBOLS[i];
    if (disallowWheel && sym === 'WHEEL') continue;
    const w = weights[sym];
    if (w <= 0) continue;
    roll -= w;
    if (roll < 0) return sym;
  }
  return 'J';
}

/** Generates an independent 5x3 base storybook grid (max 1 WHEEL emblem per column). */
export function generateBeanBaseGrid(
  rng: BeanstalkRngFn,
  weights: BeanReelStripWeights = BEAN_BASE_WEIGHTS,
): BeanGrid {
  const grid: BeanGrid = [];
  for (let col = 0; col < BEAN_GRID_COLS; col++) {
    const column: BeanSymbolId[] = [];
    let hasWheel = false;
    for (let row = 0; row < BEAN_GRID_ROWS; row++) {
      const sym = pickWeightedBeanSymbol(weights[col], rng, hasWheel);
      if (sym === 'WHEEL') hasWheel = true;
      column.push(sym);
    }
    grid.push(column);
  }
  return grid;
}

/** Counts WHEEL symbols anywhere on the 5x3 grid. */
export function countWheelSymbols(grid: BeanGrid): number {
  let count = 0;
  for (let col = 0; col < BEAN_GRID_COLS; col++) {
    for (let row = 0; row < BEAN_GRID_ROWS; row++) {
      if (grid[col][row] === 'WHEEL') count++;
    }
  }
  return count;
}

/**
 * Evaluates all 25 storybook paylines left-to-right on a 5x3 grid.
 * - WILD substitutes for all paying symbols (never for Magic Beans or WHEEL).
 * - Pure WILD combinations compete against substituted combinations; higher payout wins.
 * - Formula: `payout = roundBeanCurrency(paytableFactor * (bet / 25))`.
 */
export function evaluateBeanPaylines(
  grid: BeanGrid,
  bet: number,
): BeanWinLine[] {
  const winLines: BeanWinLine[] = [];
  const lineBet = bet / BEAN_PAYLINE_COUNT;

  for (let lineIndex = 0; lineIndex < BEAN_PAYLINES.length; lineIndex++) {
    const path = BEAN_PAYLINES[lineIndex];
    const first = grid[0][path[0]];
    if (isNonPayingFeatureSymbol(first)) continue;

    // 1. Pure WILD run from reel 0
    let wildCount = 0;
    while (
      wildCount < BEAN_GRID_COLS &&
      grid[wildCount][path[wildCount]] === 'WILD'
    ) {
      wildCount++;
    }
    const pureWildFactor =
      wildCount >= 3 ? BEAN_PAYTABLE.WILD[wildCount as 3 | 4 | 5] : 0;

    // 2. Substituted regular symbol run from reel 0
    let targetSymbol: BeanSymbolId | null = null;
    for (let col = 0; col < BEAN_GRID_COLS; col++) {
      const sym = grid[col][path[col]];
      if (sym === 'WILD') continue;
      if (isNonPayingFeatureSymbol(sym)) break;
      targetSymbol = sym;
      break;
    }

    let subCount = 0;
    let subFactor = 0;
    if (targetSymbol !== null) {
      while (subCount < BEAN_GRID_COLS) {
        const sym = grid[subCount][path[subCount]];
        if (sym === targetSymbol || sym === 'WILD') {
          subCount++;
        } else {
          break;
        }
      }
      if (subCount >= 3) {
        subFactor = BEAN_PAYTABLE[targetSymbol][subCount as 3 | 4 | 5];
      }
    }

    if (pureWildFactor === 0 && subFactor === 0) continue;

    let symbol: BeanSymbolId;
    let count: number;
    let factor: number;

    if (pureWildFactor >= subFactor && pureWildFactor > 0) {
      symbol = 'WILD';
      count = wildCount;
      factor = pureWildFactor;
    } else {
      symbol = targetSymbol as BeanSymbolId;
      count = subCount;
      factor = subFactor;
    }

    const positions: Array<{ col: number; row: number }> = [];
    for (let col = 0; col < count; col++) {
      positions.push({ col, row: path[col] });
    }

    winLines.push({
      lineIndex,
      symbol,
      count,
      payout: roundBeanCurrency(factor * lineBet),
      positions,
    });
  }

  return winLines;
}

/** Builds a crisp non-bean filler grid for clean Director / Buy Pass showcase spins. */
function buildCleanStorybookGrid(rng: BeanstalkRngFn): BeanGrid {
  const pools: readonly (readonly BeanSymbolId[])[] = [
    ['HARP', 'CAN', 'A', 'Q'],
    ['EGG', 'BAG', 'K', 'J'],
    ['HARP', 'BAG', 'A', 'K'],
    ['EGG', 'CAN', 'Q', 'J'],
    ['HARP', 'EGG', 'A', 'Q'],
  ];
  const grid: BeanGrid = [];
  for (let col = 0; col < BEAN_GRID_COLS; col++) {
    const pool = pools[col];
    const column: BeanSymbolId[] = [];
    for (let row = 0; row < BEAN_GRID_ROWS; row++) {
      column.push(pool[Math.floor(rng() * pool.length)]);
    }
    grid.push(column);
  }
  return grid;
}

/**
 * Pure TypeScript Outcome Provider for BEANSTALK FORTUNE (PLS-010).
 * Supports injectable deterministic RNG for 200,000-spin Monte Carlo audits,
 * per-bet 3-Pot Perceived-Growth persistence, Manual Hold & Win, Grand Sky Wheel,
 * Buy Pass (80x / 200x), and all 5 Sales Director demo triggers.
 */
export class BeanstalkOutcomeProvider {
  public readonly name = 'PULSE Beanstalk Fortune Local Engine (RGS-Ready)';
  public readonly isDemo = true;
  private readonly rng: BeanstalkRngFn;

  constructor(rng?: BeanstalkRngFn) {
    this.rng = rng ?? createBeanMulberry32(createBeanAutoSeed());
  }

  /**
   * Executes a base game spin, evaluates 25 paylines, rolls per-fly-up Pot Bursts,
   * updates `potsStore` (unless non-destructive `FORM_3_ALL` preview), and initializes
   * `holdAndWinInit` whenever 1–3 pots burst (or 3+ WHEEL symbols land).
   */
  public spinBase(
    bet: number,
    potsStore: PerceivedGrowthPotStore,
    directorTrigger?: BeanstalkDirectorTrigger,
  ): BeanstalkBaseOutcome {
    if (!Number.isFinite(bet) || bet <= 0) {
      throw new RangeError(`Invalid Beanstalk Fortune bet: ${bet}`);
    }

    const roundId = createBeanRoundId(this.rng);

    // Director Showcase #1: Non-destructive Form 3 preview of all 3 Golden Cloud Castles!
    if (directorTrigger === 'FORM_3_ALL') {
      const grid = buildCleanStorybookGrid(this.rng);
      // Place a cheerful winning line on row 1 so the preview feels lively
      grid[0][1] = 'HARP';
      grid[1][1] = 'HARP';
      grid[2][1] = 'HARP';
      const winLines = evaluateBeanPaylines(grid, bet);
      const baseWin = roundBeanCurrency(
        winLines.reduce((sum, w) => sum + w.payout, 0),
      );
      const previewPots = potsStore.forceForm3Preview(bet);
      return {
        roundId,
        bet,
        grid,
        winLines,
        baseWin,
        flyEvents: [],
        triggeredPots: [],
        potsSnapshot: previewPots,
      };
    }

    // Director Showcase #2: Single Gold Pot Burst
    if (directorTrigger === 'BURST_SINGLE_GOLD') {
      const grid = buildCleanStorybookGrid(this.rng);
      grid[2][1] = 'BEAN_GOLD';
      const winLines = evaluateBeanPaylines(grid, bet);
      const baseWin = roundBeanCurrency(
        winLines.reduce((sum, w) => sum + w.payout, 0),
      );
      const potRes = potsStore.processLandedBeans(bet, grid, this.rng, ['gold']);
      const holdAndWinInit = createHoldAndWinSession(
        potRes.triggeredPots,
        bet,
        roundId,
        this.rng,
      );
      return {
        roundId,
        bet,
        grid,
        winLines,
        baseWin,
        flyEvents: potRes.flyEvents,
        triggeredPots: potRes.triggeredPots,
        potsSnapshot: potRes.potsSnapshot,
        holdAndWinInit,
      };
    }

    // Director Showcase #3: Simultaneous Triple Pot Burst (Gold + Emerald + Crimson!)
    if (directorTrigger === 'BURST_TRIPLE_POT') {
      const grid = buildCleanStorybookGrid(this.rng);
      grid[0][1] = 'BEAN_GOLD';
      grid[2][1] = 'BEAN_EMERALD';
      grid[4][1] = 'BEAN_CRIMSON';
      const winLines = evaluateBeanPaylines(grid, bet);
      const baseWin = roundBeanCurrency(
        winLines.reduce((sum, w) => sum + w.payout, 0),
      );
      const potRes = potsStore.processLandedBeans(bet, grid, this.rng, [
        'gold',
        'emerald',
        'crimson',
      ]);
      const holdAndWinInit = createHoldAndWinSession(
        potRes.triggeredPots,
        bet,
        roundId,
        this.rng,
      );
      return {
        roundId,
        bet,
        grid,
        winLines,
        baseWin,
        flyEvents: potRes.flyEvents,
        triggeredPots: potRes.triggeredPots,
        potsSnapshot: potRes.potsSnapshot,
        holdAndWinInit,
      };
    }

    // Director Showcase #4: Grand Sky Wheel Showcase (Crimson Pot + 3 WHEEL emblems)
    if (directorTrigger === 'GRAND_WHEEL') {
      const grid = buildCleanStorybookGrid(this.rng);
      grid[0][1] = 'WHEEL';
      grid[2][1] = 'BEAN_CRIMSON';
      grid[3][1] = 'WHEEL';
      grid[4][1] = 'WHEEL';
      const winLines = evaluateBeanPaylines(grid, bet);
      const baseWin = roundBeanCurrency(
        winLines.reduce((sum, w) => sum + w.payout, 0),
      );
      const potRes = potsStore.processLandedBeans(bet, grid, this.rng, [
        'crimson',
      ]);
      const holdAndWinInit = createHoldAndWinSession(
        ['crimson'],
        bet,
        roundId,
        this.rng,
        { initialPendingWheels: 1 },
      );
      return {
        roundId,
        bet,
        grid,
        winLines,
        baseWin,
        flyEvents: potRes.flyEvents,
        triggeredPots: potRes.triggeredPots,
        potsSnapshot: potRes.potsSnapshot,
        holdAndWinInit,
      };
    }

    // Director Showcase #5: GRAND 15-of-15 Interactive Pitch Setup (13/15 locked + 2 respins left,
    // guaranteed to hit 14/15 suspense on click 1 and 15/15 GRAND 5000x on click 2!)
    if (directorTrigger === 'GRAND_15_OF_15') {
      const grid = buildCleanStorybookGrid(this.rng);
      grid[0][1] = 'BEAN_GOLD';
      grid[2][1] = 'BEAN_EMERALD';
      grid[4][1] = 'BEAN_CRIMSON';
      const winLines = evaluateBeanPaylines(grid, bet);
      const baseWin = roundBeanCurrency(
        winLines.reduce((sum, w) => sum + w.payout, 0),
      );
      const potRes = potsStore.processLandedBeans(bet, grid, this.rng, [
        'gold',
        'emerald',
        'crimson',
      ]);
      const holdAndWinInit = createHoldAndWinSession(
        ['gold', 'emerald', 'crimson'],
        bet,
        roundId,
        this.rng,
        {
          initialCoinCount: 13,
          initialRespinsLeft: 2,
          directorMode: 'GRAND_15_OF_15',
        },
      );
      return {
        roundId,
        bet,
        grid,
        winLines,
        baseWin,
        flyEvents: potRes.flyEvents,
        triggeredPots: potRes.triggeredPots,
        potsSnapshot: potRes.potsSnapshot,
        holdAndWinInit,
      };
    }

    // Standard RNG Base Spin (100% independent of balance or losses)
    const grid = generateBeanBaseGrid(this.rng);
    const winLines = evaluateBeanPaylines(grid, bet);
    const baseWin = roundBeanCurrency(
      winLines.reduce((sum, w) => sum + w.payout, 0),
    );

    const potRes = potsStore.processLandedBeans(bet, grid, this.rng);
    const triggeredPots = [...potRes.triggeredPots];

    // Bonus check: 3+ WHEEL symbols anywhere also grants Crimson Pot + Grand Sky Wheel entry!
    if (countWheelSymbols(grid) >= 3 && !triggeredPots.includes('crimson')) {
      triggeredPots.push('crimson');
    }

    let holdAndWinInit: HoldAndWinState | undefined;
    if (triggeredPots.length > 0) {
      holdAndWinInit = createHoldAndWinSession(
        triggeredPots,
        bet,
        roundId,
        this.rng,
      );
    }

    return {
      roundId,
      bet,
      grid,
      winLines,
      baseWin,
      flyEvents: potRes.flyEvents,
      triggeredPots,
      potsSnapshot: potRes.potsSnapshot,
      holdAndWinInit,
    };
  }

  /**
   * Direct Feature Buy Pass (`SINGLE_POT` = 80x Bet, `TRIPLE_POT` = 200x Bet).
   * Preserves the Player's earned per-bet pot progress untouched in `potsStore`!
   */
  public buyPass(
    bet: number,
    tier: BuyPassTier,
    potsStore: PerceivedGrowthPotStore,
  ): BeanstalkBaseOutcome {
    if (!Number.isFinite(bet) || bet <= 0) {
      throw new RangeError(`Invalid Beanstalk Fortune bet: ${bet}`);
    }

    const roundId = createBeanRoundId(this.rng);
    const grid = buildCleanStorybookGrid(this.rng);
    const potsSnapshot = potsStore.getPotsForBet(bet);

    let activePots: PotId[];
    const flyEvents: PotFlyEvent[] = [];

    if (tier === 'TRIPLE_POT') {
      activePots = ['gold', 'emerald', 'crimson'];
      grid[0][1] = 'BEAN_GOLD';
      grid[2][1] = 'BEAN_EMERALD';
      grid[4][1] = 'BEAN_CRIMSON';
      flyEvents.push(
        {
          id: 'gold',
          col: 0,
          row: 1,
          prevForm: potsSnapshot.gold.form,
          nextForm: 3,
          triggeredBurst: true,
        },
        {
          id: 'emerald',
          col: 2,
          row: 1,
          prevForm: potsSnapshot.emerald.form,
          nextForm: 3,
          triggeredBurst: true,
        },
        {
          id: 'crimson',
          col: 4,
          row: 1,
          prevForm: potsSnapshot.crimson.form,
          nextForm: 3,
          triggeredBurst: true,
        },
      );
    } else {
      const chosen = POT_IDS[Math.floor(this.rng() * POT_IDS.length)];
      activePots = [chosen];
      grid[2][1] = POT_TO_BEAN[chosen];
      flyEvents.push({
        id: chosen,
        col: 2,
        row: 1,
        prevForm: potsSnapshot[chosen].form,
        nextForm: 3,
        triggeredBurst: true,
      });
    }

    const holdAndWinInit = createHoldAndWinSession(
      activePots,
      bet,
      roundId,
      this.rng,
    );

    return {
      roundId,
      bet,
      grid,
      winLines: [],
      baseWin: 0,
      flyEvents,
      triggeredPots: activePots,
      potsSnapshot,
      holdAndWinInit,
    };
  }

  /** Convenience wrapper advancing a Manual Hold & Win session by one manual player spin. */
  public stepHoldRespin(
    state: HoldAndWinState,
    forceMode: HoldForceMode = 'NONE',
  ): HoldRespinStepResult {
    return stepManualHoldRespin(state, this.rng, forceMode);
  }

  /** Convenience wrapper spinning the Grand Sky Wheel once manually. */
  public spinWheel(
    state: HoldAndWinState,
    forcedWedgeId?: string,
  ): GrandWheelSpinResult {
    return spinGrandSkyWheel(state, this.rng, forcedWedgeId);
  }
}
