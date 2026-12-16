import {
  createHoldAndWinSession,
  spinGrandFireworkWheel,
  stepManualHoldRespin,
  type HoldForceMode,
} from './holdAndWin';
import {
  ROCKET_ALL_SYMBOLS,
  ROCKET_BASE_WEIGHTS,
  ROCKET_GRID_COLS,
  ROCKET_GRID_ROWS,
  ROCKET_IDS,
  ROCKET_PAYLINES,
  ROCKET_PAYLINE_COUNT,
  ROCKET_PAYTABLE,
  ROCKET_TO_TOKEN,
  isRocketTokenSymbol,
  roundRocketCurrency,
  type RocketColumnWeights,
  type RocketReelStripWeights,
} from './paytable';
import type { PerceivedGrowthRocketStore } from './rocketEngine';
import type {
  GrandWheelSpinResult,
  HoldAndWinState,
  HoldRespinStepResult,
  RocketBuyPassTier,
  RocketDirectorTrigger,
  RocketFlyEvent,
  RocketGrid,
  RocketId,
  RocketRngFn,
  RocketSymbolId,
  RocketWinLine,
  TripleRocketBaseOutcome,
} from './types';

/** Deterministic 32-bit Mulberry32 PRNG returning floats in [0, 1). */
export function createRocketMulberry32(seed: number): RocketRngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRocketAutoSeed(): number {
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

export function createRocketRoundId(rng: RocketRngFn): string {
  const a = Math.floor(rng() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  const b = Math.floor(rng() * 0xffff)
    .toString(16)
    .padStart(4, '0');
  return `rkt-${a}-${b}`;
}

function isNonPayingFeatureSymbol(sym: RocketSymbolId): boolean {
  return sym === 'WHEEL' || isRocketTokenSymbol(sym);
}

function pickWeightedRocketSymbol(
  weights: RocketColumnWeights,
  rng: RocketRngFn,
  disallowWheel: boolean = false,
): RocketSymbolId {
  let total = 0;
  for (let i = 0; i < ROCKET_ALL_SYMBOLS.length; i++) {
    const sym = ROCKET_ALL_SYMBOLS[i];
    if (disallowWheel && sym === 'WHEEL') continue;
    total += weights[sym];
  }
  let roll = rng() * total;
  for (let i = 0; i < ROCKET_ALL_SYMBOLS.length; i++) {
    const sym = ROCKET_ALL_SYMBOLS[i];
    if (disallowWheel && sym === 'WHEEL') continue;
    const w = weights[sym];
    if (w <= 0) continue;
    roll -= w;
    if (roll < 0) return sym;
  }
  return 'J';
}

/** Generates an independent 5x3 imperial festival base grid (max 1 WHEEL emblem per column). */
export function generateRocketBaseGrid(
  rng: RocketRngFn,
  weights: RocketReelStripWeights = ROCKET_BASE_WEIGHTS,
): RocketGrid {
  const grid: RocketGrid = [];
  for (let col = 0; col < ROCKET_GRID_COLS; col++) {
    const column: RocketSymbolId[] = [];
    let hasWheel = false;
    for (let row = 0; row < ROCKET_GRID_ROWS; row++) {
      const sym = pickWeightedRocketSymbol(weights[col], rng, hasWheel);
      if (sym === 'WHEEL') hasWheel = true;
      column.push(sym);
    }
    grid.push(column);
  }
  return grid;
}

/** Counts WHEEL symbols anywhere on the 5x3 grid. */
export function countWheelSymbols(grid: RocketGrid): number {
  let count = 0;
  for (let col = 0; col < ROCKET_GRID_COLS; col++) {
    for (let row = 0; row < ROCKET_GRID_ROWS; row++) {
      if (grid[col][row] === 'WHEEL') count++;
    }
  }
  return count;
}

/**
 * Evaluates all 25 imperial paylines left-to-right on a 5x3 grid.
 * - WILD substitutes for all paying symbols (never for Rocket Tokens or WHEEL).
 * - Pure WILD combinations compete against substituted combinations; higher payout wins.
 * - Formula: `payout = roundRocketCurrency(paytableFactor * (bet / 25))`.
 */
export function evaluateRocketPaylines(
  grid: RocketGrid,
  bet: number,
): RocketWinLine[] {
  const winLines: RocketWinLine[] = [];
  const lineBet = bet / ROCKET_PAYLINE_COUNT;

  for (let lineIndex = 0; lineIndex < ROCKET_PAYLINES.length; lineIndex++) {
    const path = ROCKET_PAYLINES[lineIndex];
    const first = grid[0][path[0]];
    if (isNonPayingFeatureSymbol(first)) continue;

    // 1. Pure WILD run from reel 0
    let wildCount = 0;
    while (
      wildCount < ROCKET_GRID_COLS &&
      grid[wildCount][path[wildCount]] === 'WILD'
    ) {
      wildCount++;
    }
    const pureWildFactor =
      wildCount >= 3 ? ROCKET_PAYTABLE.WILD[wildCount as 3 | 4 | 5] : 0;

    // 2. Substituted regular symbol run from reel 0
    let targetSymbol: RocketSymbolId | null = null;
    for (let col = 0; col < ROCKET_GRID_COLS; col++) {
      const sym = grid[col][path[col]];
      if (sym === 'WILD') continue;
      if (isNonPayingFeatureSymbol(sym)) break;
      targetSymbol = sym;
      break;
    }

    let subCount = 0;
    let subFactor = 0;
    if (targetSymbol !== null) {
      while (subCount < ROCKET_GRID_COLS) {
        const sym = grid[subCount][path[subCount]];
        if (sym === targetSymbol || sym === 'WILD') {
          subCount++;
        } else {
          break;
        }
      }
      if (subCount >= 3) {
        subFactor = ROCKET_PAYTABLE[targetSymbol][subCount as 3 | 4 | 5];
      }
    }

    if (pureWildFactor === 0 && subFactor === 0) continue;

    let symbol: RocketSymbolId;
    let count: number;
    let factor: number;

    if (pureWildFactor >= subFactor && pureWildFactor > 0) {
      symbol = 'WILD';
      count = wildCount;
      factor = pureWildFactor;
    } else {
      symbol = targetSymbol as RocketSymbolId;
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
      payout: roundRocketCurrency(factor * lineBet),
      positions,
    });
  }

  return winLines;
}

/** Builds a clean non-rocket filler grid for Director / Buy Pass showcase spins. */
function buildCleanFestivalGrid(rng: RocketRngFn): RocketGrid {
  const pools: readonly (readonly RocketSymbolId[])[] = [
    ['DRUM', 'FAN', 'A', 'Q'],
    ['FROG', 'ENVELOPE', 'K', 'J'],
    ['DRUM', 'ENVELOPE', 'A', 'K'],
    ['FROG', 'FAN', 'Q', 'J'],
    ['DRUM', 'FROG', 'A', 'Q'],
  ];
  const grid: RocketGrid = [];
  for (let col = 0; col < ROCKET_GRID_COLS; col++) {
    const pool = pools[col];
    const column: RocketSymbolId[] = [];
    for (let row = 0; row < ROCKET_GRID_ROWS; row++) {
      column.push(pool[Math.floor(rng() * pool.length)]);
    }
    grid.push(column);
  }
  return grid;
}

/**
 * Pure TypeScript Outcome Provider for TRIPLE ROCKET FORTUNE (PLS-011).
 * Supports injectable deterministic RNG for 200,000-spin Monte Carlo audits,
 * per-bet 3-Rocket Perceived-Growth persistence, Manual Hold & Win, Grand Firework Wheel,
 * Buy Pass (`SINGLE_ROCKET` 80x / `TRIPLE_POP` 200x), and all 5 Sales Director demo triggers.
 */
export class TripleRocketOutcomeProvider {
  public readonly name = 'PULSE Triple Rocket Fortune Local Engine (RGS-Ready)';
  public readonly isDemo = true;
  private readonly rng: RocketRngFn;

  constructor(rng?: RocketRngFn) {
    this.rng = rng ?? createRocketMulberry32(createRocketAutoSeed());
  }

  /**
   * Executes a base game spin, evaluates 25 paylines, rolls per-fly-up Rocket Pops,
   * updates `rocketsStore` (unless non-destructive `STAGE_3_ALL` preview), and initializes
   * `holdAndWinInit` whenever 1–3 rockets pop (or 3+ WHEEL symbols land).
   */
  public spinBase(
    bet: number,
    rocketsStore: PerceivedGrowthRocketStore,
    directorTrigger?: RocketDirectorTrigger,
  ): TripleRocketBaseOutcome {
    if (!Number.isFinite(bet) || bet <= 0) {
      throw new RangeError(`Invalid Triple Rocket Fortune bet: ${bet}`);
    }

    const roundId = createRocketRoundId(this.rng);

    // Director Showcase #1: Non-destructive Stage 3 preview of all 3 Sparkling Overdrive Rockets!
    if (directorTrigger === 'STAGE_3_ALL') {
      const grid = buildCleanFestivalGrid(this.rng);
      grid[0][1] = 'DRUM';
      grid[1][1] = 'DRUM';
      grid[2][1] = 'DRUM';
      const winLines = evaluateRocketPaylines(grid, bet);
      const baseWin = roundRocketCurrency(
        winLines.reduce((sum, w) => sum + w.payout, 0),
      );
      const previewRockets = rocketsStore.forceStage3Preview(bet);
      return {
        roundId,
        bet,
        grid,
        winLines,
        baseWin,
        flyEvents: [],
        triggeredRockets: [],
        rocketsSnapshot: previewRockets,
      };
    }

    // Director Showcase #2: Single Purple ULTRA SPINS Rocket Pop
    if (directorTrigger === 'POP_SINGLE_PURPLE') {
      const grid = buildCleanFestivalGrid(this.rng);
      grid[2][1] = 'ROCKET_PURPLE';
      const winLines = evaluateRocketPaylines(grid, bet);
      const baseWin = roundRocketCurrency(
        winLines.reduce((sum, w) => sum + w.payout, 0),
      );
      const res = rocketsStore.processLandedRockets(bet, grid, this.rng, [
        'purple',
      ]);
      const holdAndWinInit = createHoldAndWinSession(
        res.triggeredRockets,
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
        flyEvents: res.flyEvents,
        triggeredRockets: res.triggeredRockets,
        rocketsSnapshot: res.rocketsSnapshot,
        holdAndWinInit,
      };
    }

    // Director Showcase #3: Simultaneous TRIPLE POP! (Purple + Red + Green!)
    if (directorTrigger === 'TRIPLE_POP') {
      const grid = buildCleanFestivalGrid(this.rng);
      grid[0][1] = 'ROCKET_PURPLE';
      grid[2][1] = 'ROCKET_RED';
      grid[4][1] = 'ROCKET_GREEN';
      const winLines = evaluateRocketPaylines(grid, bet);
      const baseWin = roundRocketCurrency(
        winLines.reduce((sum, w) => sum + w.payout, 0),
      );
      const res = rocketsStore.processLandedRockets(bet, grid, this.rng, [
        'purple',
        'red',
        'green',
      ]);
      const holdAndWinInit = createHoldAndWinSession(
        res.triggeredRockets,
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
        flyEvents: res.flyEvents,
        triggeredRockets: res.triggeredRockets,
        rocketsSnapshot: res.rocketsSnapshot,
        holdAndWinInit,
      };
    }

    // Director Showcase #4: Grand Firework Wheel Showcase (Red DOUBLE UP + 3 WHEEL emblems)
    if (directorTrigger === 'GRAND_WHEEL') {
      const grid = buildCleanFestivalGrid(this.rng);
      grid[0][1] = 'WHEEL';
      grid[2][1] = 'ROCKET_RED';
      grid[3][1] = 'WHEEL';
      grid[4][1] = 'WHEEL';
      const winLines = evaluateRocketPaylines(grid, bet);
      const baseWin = roundRocketCurrency(
        winLines.reduce((sum, w) => sum + w.payout, 0),
      );
      const res = rocketsStore.processLandedRockets(bet, grid, this.rng, ['red']);
      const holdAndWinInit = createHoldAndWinSession(
        ['red'],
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
        flyEvents: res.flyEvents,
        triggeredRockets: res.triggeredRockets,
        rocketsSnapshot: res.rocketsSnapshot,
        holdAndWinInit,
      };
    }

    // Director Showcase #5: GRAND 15-of-15 Interactive Pitch Setup (13/15 locked + 2 respins left,
    // guaranteed to hit 14/15 suspense on tap 1 and 15/15 GRAND 5000x on tap 2!)
    if (directorTrigger === 'GRAND_15_OF_15') {
      const grid = buildCleanFestivalGrid(this.rng);
      grid[0][1] = 'ROCKET_PURPLE';
      grid[2][1] = 'ROCKET_RED';
      grid[4][1] = 'ROCKET_GREEN';
      const winLines = evaluateRocketPaylines(grid, bet);
      const baseWin = roundRocketCurrency(
        winLines.reduce((sum, w) => sum + w.payout, 0),
      );
      const res = rocketsStore.processLandedRockets(bet, grid, this.rng, [
        'purple',
        'red',
        'green',
      ]);
      const holdAndWinInit = createHoldAndWinSession(
        ['purple', 'red', 'green'],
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
        flyEvents: res.flyEvents,
        triggeredRockets: res.triggeredRockets,
        rocketsSnapshot: res.rocketsSnapshot,
        holdAndWinInit,
      };
    }

    // Standard RNG Base Spin (100% independent of balance or losses)
    const grid = generateRocketBaseGrid(this.rng);
    const winLines = evaluateRocketPaylines(grid, bet);
    const baseWin = roundRocketCurrency(
      winLines.reduce((sum, w) => sum + w.payout, 0),
    );

    const res = rocketsStore.processLandedRockets(bet, grid, this.rng);
    const triggeredRockets = [...res.triggeredRockets];

    // Bonus check: 3+ WHEEL symbols anywhere also grants Red DOUBLE UP + Grand Firework Wheel!
    if (countWheelSymbols(grid) >= 3 && !triggeredRockets.includes('red')) {
      triggeredRockets.push('red');
    }

    let holdAndWinInit: HoldAndWinState | undefined;
    if (triggeredRockets.length > 0) {
      holdAndWinInit = createHoldAndWinSession(
        triggeredRockets,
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
      flyEvents: res.flyEvents,
      triggeredRockets,
      rocketsSnapshot: res.rocketsSnapshot,
      holdAndWinInit,
    };
  }

  /**
   * Direct Feature Buy Pass (`SINGLE_ROCKET` = 80x Bet, `TRIPLE_POP` = 200x Bet).
   * Preserves the Player's earned per-bet rocket progress untouched in `rocketsStore`!
   */
  public buyPass(
    bet: number,
    tier: RocketBuyPassTier,
    rocketsStore: PerceivedGrowthRocketStore,
  ): TripleRocketBaseOutcome {
    if (!Number.isFinite(bet) || bet <= 0) {
      throw new RangeError(`Invalid Triple Rocket Fortune bet: ${bet}`);
    }

    const roundId = createRocketRoundId(this.rng);
    const grid = buildCleanFestivalGrid(this.rng);
    const rocketsSnapshot = rocketsStore.getRocketsForBet(bet);

    let activeRockets: RocketId[];
    const flyEvents: RocketFlyEvent[] = [];

    if (tier === 'TRIPLE_POP') {
      activeRockets = ['purple', 'red', 'green'];
      grid[0][1] = 'ROCKET_PURPLE';
      grid[2][1] = 'ROCKET_RED';
      grid[4][1] = 'ROCKET_GREEN';
      flyEvents.push(
        {
          id: 'purple',
          col: 0,
          row: 1,
          prevStage: rocketsSnapshot.purple.stage,
          nextStage: 3,
          triggeredPop: true,
        },
        {
          id: 'red',
          col: 2,
          row: 1,
          prevStage: rocketsSnapshot.red.stage,
          nextStage: 3,
          triggeredPop: true,
        },
        {
          id: 'green',
          col: 4,
          row: 1,
          prevStage: rocketsSnapshot.green.stage,
          nextStage: 3,
          triggeredPop: true,
        },
      );
    } else {
      const chosen = ROCKET_IDS[Math.floor(this.rng() * ROCKET_IDS.length)];
      activeRockets = [chosen];
      grid[2][1] = ROCKET_TO_TOKEN[chosen];
      flyEvents.push({
        id: chosen,
        col: 2,
        row: 1,
        prevStage: rocketsSnapshot[chosen].stage,
        nextStage: 3,
        triggeredPop: true,
      });
    }

    const holdAndWinInit = createHoldAndWinSession(
      activeRockets,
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
      triggeredRockets: activeRockets,
      rocketsSnapshot,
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

  /** Convenience wrapper spinning the Grand Firework Wheel once manually. */
  public spinWheel(
    state: HoldAndWinState,
    forcedWedgeId?: string,
  ): GrandWheelSpinResult {
    return spinGrandFireworkWheel(state, this.rng, forcedWedgeId);
  }
}
