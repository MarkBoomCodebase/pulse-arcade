import type {
  CascadeStep,
  GridMatrix,
  GridPosition,
  PaylineWin,
  SpinOutcome,
  SpinRequest,
  SymbolId,
} from '../types';
import {
  GRID_COLS,
  GRID_ROWS,
  PAYLINES,
  PAYLINE_COUNT,
  getPaylinePositions,
} from './paylines';
import {
  ALL_SYMBOLS,
  BASE_CASCADE_WEIGHTS,
  BASE_DROP_MULTIPLIERS,
  BASE_INITIAL_WEIGHTS,
  ENCORE_WILD_MAX,
  ENCORE_WILD_MIN,
  FREE_SPINS_BASE_AWARD,
  FREE_SPINS_RETRIGGER_3,
  FREE_SPINS_RETRIGGER_4_PLUS,
  FREE_SPIN_CASCADE_WEIGHTS,
  FREE_SPIN_DROP_MULTIPLIERS,
  FREE_SPIN_INITIAL_WEIGHTS,
  HYPE_MAX,
  HYPE_PER_CASCADE,
  MAX_CASCADES,
  PAYTABLE,
  SCATTER_TRIGGER_COUNT,
  classifyWinTier,
  roundCurrency,
  type ColumnWeights,
  type ReelStripWeights,
} from './paytable';

export type RngFn = () => number;

/**
 * Mulberry32 deterministic 32-bit PRNG returning floats in [0, 1).
 * Enables exact replay for automated verification and Operator audit trails.
 */
export function createMulberry32(seed: number): RngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates an unpredictable 32-bit unsigned seed when none is provided.
 */
export function createAutoSeed(): number {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return buf[0] >>> 0;
  }
  return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
}

/**
 * Derives a deterministic round ID from a 32-bit seed without disturbing reel PRNG draws.
 */
export function createRoundId(seed: number): string {
  const idRng = createMulberry32((seed ^ 0x9e3779b9) >>> 0);
  const partA = Math.floor(idRng() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  const partB = Math.floor(idRng() * 0xffff)
    .toString(16)
    .padStart(4, '0');
  return `aeth-${partA}-${partB}`;
}

/** Deep-clones a 5x3 GridMatrix so every CascadeStep snapshot stays immutable. */
export function cloneGrid(grid: GridMatrix): GridMatrix {
  return grid.map((col) => [...col]);
}

/**
 * Draws a single symbol according to weighted column probabilities.
 * Optionally excludes SCATTER (e.g., to enforce max 1 Scatter per column).
 */
export function pickWeightedSymbol(
  weights: ColumnWeights,
  rng: RngFn,
  disallowScatter: boolean = false,
): SymbolId {
  let totalWeight = 0;
  for (let i = 0; i < ALL_SYMBOLS.length; i++) {
    const sym = ALL_SYMBOLS[i];
    if (disallowScatter && sym === 'SCATTER') continue;
    totalWeight += weights[sym];
  }

  let roll = rng() * totalWeight;
  for (let i = 0; i < ALL_SYMBOLS.length; i++) {
    const sym = ALL_SYMBOLS[i];
    if (disallowScatter && sym === 'SCATTER') continue;
    const w = weights[sym];
    if (w <= 0) continue;
    roll -= w;
    if (roll < 0) {
      return sym;
    }
  }
  return 'J';
}

/**
 * Generates a fresh 5x3 grid respecting at most 1 SCATTER per column.
 * When `guaranteeScatters` is true (VIP Stage Pass), places 3–5 Scatters across distinct columns.
 */
export function generateInitialGrid(
  rng: RngFn,
  isFreeSpin: boolean,
  guaranteeScatters: boolean = false,
): GridMatrix {
  const strip = isFreeSpin ? FREE_SPIN_INITIAL_WEIGHTS : BASE_INITIAL_WEIGHTS;
  const grid: GridMatrix = [];

  if (guaranteeScatters) {
    // Fill board without Scatters first, then place 3 (82%), 4 (15%), or 5 (3%) Scatters on distinct reels.
    for (let col = 0; col < GRID_COLS; col++) {
      const column: SymbolId[] = [];
      for (let row = 0; row < GRID_ROWS; row++) {
        column.push(pickWeightedSymbol(strip[col], rng, true));
      }
      grid.push(column);
    }

    const scatterRoll = rng();
    const scatterTarget = scatterRoll < 0.82 ? 3 : scatterRoll < 0.97 ? 4 : 5;
    const colOrder = [0, 1, 2, 3, 4];
    for (let i = colOrder.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = colOrder[i];
      colOrder[i] = colOrder[j];
      colOrder[j] = tmp;
    }
    for (let i = 0; i < scatterTarget; i++) {
      const col = colOrder[i];
      const row = Math.floor(rng() * GRID_ROWS);
      grid[col][row] = 'SCATTER';
    }
    return grid;
  }

  for (let col = 0; col < GRID_COLS; col++) {
    const column: SymbolId[] = [];
    let colHasScatter = false;
    for (let row = 0; row < GRID_ROWS; row++) {
      const sym = pickWeightedSymbol(strip[col], rng, colHasScatter);
      if (sym === 'SCATTER') {
        colHasScatter = true;
      }
      column.push(sym);
    }
    grid.push(column);
  }

  return grid;
}

/** Finds all SCATTER coordinates across the 5x3 grid ordered by column then row. */
export function findScatterPositions(grid: GridMatrix): GridPosition[] {
  const positions: GridPosition[] = [];
  for (let col = 0; col < GRID_COLS; col++) {
    for (let row = 0; row < GRID_ROWS; row++) {
      if (grid[col][row] === 'SCATTER') {
        positions.push({ col, row });
      }
    }
  }
  return positions;
}

/** Calculates Festival Drop Free Spins awarded for a given Scatter count. */
export function calculateFreeSpinsAwarded(
  scatterCount: number,
  isFreeSpin: boolean,
): number {
  if (scatterCount < SCATTER_TRIGGER_COUNT) {
    return 0;
  }
  if (!isFreeSpin) {
    return FREE_SPINS_BASE_AWARD;
  }
  return scatterCount >= 4
    ? FREE_SPINS_RETRIGGER_4_PLUS
    : FREE_SPINS_RETRIGGER_3;
}

/**
 * Evaluates all 25 standard left-to-right paylines on a 5x3 grid.
 * - WILD substitutes for every symbol except SCATTER.
 * - Pure WILD combinations compete against substituted combinations; the higher payout wins.
 * - Payout formula: `basePayout = paytableFactor * (bet / 25)`, `multipliedPayout = basePayout * multiplier`.
 */
export function evaluatePaylines(
  grid: GridMatrix,
  bet: number,
  multiplier: number = 1,
): PaylineWin[] {
  const wins: PaylineWin[] = [];
  const lineBet = bet / PAYLINE_COUNT;

  for (let lineIndex = 0; lineIndex < PAYLINES.length; lineIndex++) {
    const path = PAYLINES[lineIndex];
    const firstSym = grid[0][path[0]];

    // Scatters never form payline wins and block left-to-right continuation.
    if (firstSym === 'SCATTER') {
      continue;
    }

    // 1. Evaluate pure WILD run from reel 0.
    let wildCount = 0;
    while (wildCount < GRID_COLS && grid[wildCount][path[wildCount]] === 'WILD') {
      wildCount++;
    }
    const pureWildFactor =
      wildCount >= 3 ? PAYTABLE.WILD[wildCount as 3 | 4 | 5] : 0;

    // 2. Evaluate substituted symbol run from reel 0.
    let targetSymbol: SymbolId | null = null;
    for (let col = 0; col < GRID_COLS; col++) {
      const sym = grid[col][path[col]];
      if (sym === 'WILD') continue;
      if (sym === 'SCATTER') break;
      targetSymbol = sym;
      break;
    }

    let subCount = 0;
    let subFactor = 0;
    if (targetSymbol !== null) {
      while (subCount < GRID_COLS) {
        const sym = grid[subCount][path[subCount]];
        if (sym === targetSymbol || sym === 'WILD') {
          subCount++;
        } else {
          break;
        }
      }
      if (subCount >= 3) {
        subFactor = PAYTABLE[targetSymbol][subCount as 3 | 4 | 5];
      }
    }

    // 3. Award whichever yields the strictly highest line payout.
    if (pureWildFactor === 0 && subFactor === 0) {
      continue;
    }

    let winningSymbol: SymbolId;
    let winningCount: number;
    let winningFactor: number;

    if (pureWildFactor >= subFactor && pureWildFactor > 0) {
      winningSymbol = 'WILD';
      winningCount = wildCount;
      winningFactor = pureWildFactor;
    } else {
      winningSymbol = targetSymbol as SymbolId;
      winningCount = subCount;
      winningFactor = subFactor;
    }

    const basePayout = roundCurrency(winningFactor * lineBet);
    const multipliedPayout = roundCurrency(basePayout * multiplier);

    wins.push({
      lineIndex,
      symbol: winningSymbol,
      count: winningCount,
      positions: getPaylinePositions(lineIndex, winningCount),
      basePayout,
      multipliedPayout,
    });
  }

  return wins;
}

/** Collects unique winning coordinates across all payline wins, sorted column-major. */
export function collectClearedPositions(wins: PaylineWin[]): GridPosition[] {
  const seen = new Set<string>();
  const positions: GridPosition[] = [];

  for (let i = 0; i < wins.length; i++) {
    const linePositions = wins[i].positions;
    for (let j = 0; j < linePositions.length; j++) {
      const pos = linePositions[j];
      const key = `${pos.col}:${pos.row}`;
      if (!seen.has(key)) {
        seen.add(key);
        positions.push({ col: pos.col, row: pos.row });
      }
    }
  }

  positions.sort((a, b) => (a.col !== b.col ? a.col - b.col : a.row - b.row));
  return positions;
}

export type ColumnRefillFn = (
  col: number,
  count: number,
  existingHasScatter: boolean,
) => SymbolId[];

/**
 * Removes cleared winning cells, drops surviving symbols downward within each column
 * (row 0 = top, row 2 = bottom), and refills vacated top slots via `refillForCol`.
 */
export function applyCascadeGravity(
  grid: GridMatrix,
  clearedPositions: GridPosition[],
  refillForCol: ColumnRefillFn,
): GridMatrix {
  const clearedSet = new Set<string>(
    clearedPositions.map((p) => `${p.col}:${p.row}`),
  );
  const nextGrid: GridMatrix = [];

  for (let col = 0; col < GRID_COLS; col++) {
    const survivors: SymbolId[] = [];
    for (let row = 0; row < GRID_ROWS; row++) {
      if (!clearedSet.has(`${col}:${row}`)) {
        survivors.push(grid[col][row]);
      }
    }

    const clearedCount = GRID_ROWS - survivors.length;
    if (clearedCount === 0) {
      nextGrid.push(survivors);
      continue;
    }

    const existingHasScatter = survivors.includes('SCATTER');
    const incoming = refillForCol(col, clearedCount, existingHasScatter);
    nextGrid.push([...incoming, ...survivors]);
  }

  return nextGrid;
}

/**
 * Selects 2–4 random non-scatter positions to transform into WILD during Encore Laser Strike.
 * Prefers non-wild cells so every laser strike delivers visible board impact.
 */
export function pickEncoreWildPositions(
  grid: GridMatrix,
  rng: RngFn,
  fixedPositions?: GridPosition[],
): GridPosition[] {
  if (fixedPositions && fixedPositions.length > 0) {
    const valid = fixedPositions.filter(
      (p) =>
        p.col >= 0 &&
        p.col < GRID_COLS &&
        p.row >= 0 &&
        p.row < GRID_ROWS &&
        grid[p.col][p.row] !== 'SCATTER',
    );
    if (valid.length > 0) {
      return [...valid].sort((a, b) =>
        a.col !== b.col ? a.col - b.col : a.row - b.row,
      );
    }
  }

  const preferred: GridPosition[] = [];
  const fallback: GridPosition[] = [];

  for (let col = 0; col < GRID_COLS; col++) {
    for (let row = 0; row < GRID_ROWS; row++) {
      const sym = grid[col][row];
      if (sym === 'SCATTER') continue;
      fallback.push({ col, row });
      if (sym !== 'WILD') {
        preferred.push({ col, row });
      }
    }
  }

  const pool = preferred.length >= ENCORE_WILD_MIN ? preferred : fallback;
  if (pool.length === 0) {
    return [];
  }

  const count = Math.min(
    pool.length,
    ENCORE_WILD_MIN +
      Math.floor(rng() * (ENCORE_WILD_MAX - ENCORE_WILD_MIN + 1)),
  );

  // Partial Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  return pool
    .slice(0, count)
    .sort((a, b) => (a.col !== b.col ? a.col - b.col : a.row - b.row));
}

/** Returns a cloned grid with Encore Laser Strike coordinates transformed into WILD. */
export function applyEncoreWilds(
  grid: GridMatrix,
  positions: GridPosition[],
): GridMatrix {
  const next = cloneGrid(grid);
  for (let i = 0; i < positions.length; i++) {
    const { col, row } = positions[i];
    next[col][row] = 'WILD';
  }
  return next;
}

export interface SpinExecutionOptions {
  bet: number;
  isFreeSpin: boolean;
  currentHype: number;
  initialGrid: GridMatrix;
  rng: RngFn;
  roundId: string;
  /**
   * Optional per-column scripted symbol refill queues.
   * For each column, symbols are shifted from index 0 as cells drop in from the top
   * (top-most dropped cell is placed at row 0). Once a queue empties, weighted RNG fills.
   */
  refillQueues?: SymbolId[][];
  /** Forces Encore Laser Strike to fire when the current cascade sequence stalls. */
  forceEncoreStrike?: boolean;
  /** Suppresses automatic Encore trigger (used only by bracket-locked Sales Director demos). */
  suppressEncore?: boolean;
  /** Optional explicit coordinates for the Encore Laser Strike wild transformation. */
  forcedEncorePositions?: GridPosition[];
  /** Optional override for cascade refill weights. */
  cascadeWeights?: ReelStripWeights;
}

/**
 * Executes the full Cascading Tumble, Drop Multiplier, Hype Meter / Encore Laser Strike,
 * and Scatter evaluation loop starting from a prepared `initialGrid`.
 * Used by both standard RNG spins and Sales Director deterministic choreography so every
 * outcome is 100% mathematically authentic.
 */
export function resolveSpinFromGrid(options: SpinExecutionOptions): SpinOutcome {
  const {
    bet,
    isFreeSpin,
    currentHype,
    initialGrid,
    rng,
    roundId,
    refillQueues,
    forceEncoreStrike = false,
    suppressEncore = false,
    forcedEncorePositions,
    cascadeWeights,
  } = options;

  const multipliers = isFreeSpin
    ? FREE_SPIN_DROP_MULTIPLIERS
    : BASE_DROP_MULTIPLIERS;
  const refillStrip =
    cascadeWeights ??
    (isFreeSpin ? FREE_SPIN_CASCADE_WEIGHTS : BASE_CASCADE_WEIGHTS);

  // Clone queues so caller arrays are never mutated.
  const queues: SymbolId[][] | undefined = refillQueues
    ? refillQueues.map((colQ) => [...colQ])
    : undefined;

  const refillForCol: ColumnRefillFn = (col, count, existingHasScatter) => {
    const incoming: SymbolId[] = new Array(count);
    let hasScatter = existingHasScatter;
    // Fill from bottom-most incoming slot (count - 1) upward to row 0 so the first queued
    // symbol enters directly above the surviving cells.
    for (let i = count - 1; i >= 0; i--) {
      let sym: SymbolId | undefined;
      if (queues && queues[col] && queues[col].length > 0) {
        sym = queues[col].shift();
      }
      if (!sym) {
        sym = pickWeightedSymbol(refillStrip[col], rng, hasScatter);
      }
      if (sym === 'SCATTER') {
        hasScatter = true;
      }
      incoming[i] = sym;
    }
    return incoming;
  };

  const hypeBefore = Math.max(0, Math.min(HYPE_MAX, Math.round(currentHype)));
  let hype = hypeBefore;
  let encoreTriggered = false;

  const startGrid = cloneGrid(initialGrid);
  let currentGrid = cloneGrid(initialGrid);
  const cascades: CascadeStep[] = [];

  let winCascadeCount = 0;
  let totalWin = 0;
  let maxMultiplier: number = multipliers[0];
  let stepIndex = 0;

  while (stepIndex < MAX_CASCADES) {
    const activeMultiplier =
      multipliers[Math.min(winCascadeCount, multipliers.length - 1)];
    const wins = evaluatePaylines(currentGrid, bet, activeMultiplier);

    if (wins.length > 0) {
      const stepWin = roundCurrency(
        wins.reduce((sum, w) => sum + w.multipliedPayout, 0),
      );
      const clearedPositions = collectClearedPositions(wins);
      const gridBefore = cloneGrid(currentGrid);
      const gridAfter = applyCascadeGravity(
        currentGrid,
        clearedPositions,
        refillForCol,
      );

      cascades.push({
        stepIndex,
        gridBefore,
        wins,
        multiplier: activeMultiplier,
        stepWin,
        clearedPositions,
        gridAfter,
      });

      totalWin = roundCurrency(totalWin + stepWin);
      if (activeMultiplier > maxMultiplier) {
        maxMultiplier = activeMultiplier;
      }

      winCascadeCount++;
      stepIndex++;
      hype = Math.min(HYPE_MAX, hype + HYPE_PER_CASCADE);
      currentGrid = gridAfter;
      continue;
    }

    // No payline win on currentGrid — check Encore Laser Strike trigger.
    const shouldFireEncore =
      !encoreTriggered &&
      !suppressEncore &&
      (hype >= HYPE_MAX || forceEncoreStrike);

    if (shouldFireEncore) {
      const encorePositions = pickEncoreWildPositions(
        currentGrid,
        rng,
        forcedEncorePositions,
      );
      if (encorePositions.length > 0) {
        encoreTriggered = true;
        hype = 0;
        const gridBefore = cloneGrid(currentGrid);
        const gridAfter = applyEncoreWilds(currentGrid, encorePositions);

        cascades.push({
          stepIndex,
          gridBefore,
          wins: [],
          multiplier: activeMultiplier,
          stepWin: 0,
          clearedPositions: [],
          encoreWildPositions: encorePositions,
          gridAfter,
        });

        stepIndex++;
        currentGrid = gridAfter;
        continue;
      }
    }

    break;
  }

  const finalGrid = cloneGrid(currentGrid);
  const scatterPositions = findScatterPositions(finalGrid);
  const scatterCount = scatterPositions.length;
  const freeSpinsAwarded = calculateFreeSpinsAwarded(scatterCount, isFreeSpin);
  const winTier = classifyWinTier(totalWin, bet);

  return {
    roundId,
    bet,
    isFreeSpin,
    initialGrid: startGrid,
    finalGrid,
    cascades,
    totalWin,
    maxMultiplier,
    winTier,
    scatterCount,
    scatterPositions,
    freeSpinsAwarded,
    hypeBefore,
    hypeAfter: hype,
    encoreTriggered,
  };
}

/**
 * Resolves a standard RNG spin (including VIP Stage Pass `buyFeature` scatter guarantee).
 * Note: For `buyFeature: true`, the caller/wallet debits `bet * VIP_STAGE_PASS_MULTIPLIER` (75x),
 * while `outcome.bet` remains the base `bet` so payouts and Win Tiers evaluate cleanly against base bet.
 */
export function resolveNormalSpin(req: SpinRequest): SpinOutcome {
  if (!Number.isFinite(req.bet) || req.bet <= 0) {
    throw new RangeError(`Invalid bet amount: ${req.bet}`);
  }

  const seed = req.seed !== undefined ? req.seed >>> 0 : createAutoSeed();
  const rng = createMulberry32(seed);
  const roundId = createRoundId(seed);
  const guaranteeScatters = Boolean(req.buyFeature && !req.isFreeSpin);
  const initialGrid = generateInitialGrid(rng, req.isFreeSpin, guaranteeScatters);

  return resolveSpinFromGrid({
    bet: req.bet,
    isFreeSpin: req.isFreeSpin,
    currentHype: req.currentHype,
    initialGrid,
    rng,
    roundId,
  });
}
