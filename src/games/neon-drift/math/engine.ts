import type {
  DriftCascadeStep,
  DriftGridMatrix,
  DriftPaylineWin,
  DriftSpinOutcome,
  DriftSpinRequest,
  DriftSymbolId,
} from '../types';
import {
  DRIFT_GRID_COLS,
  DRIFT_GRID_ROWS,
  DRIFT_PAYLINES,
  DRIFT_PAYLINE_COUNT,
  getDriftPaylineColor,
  getDriftPaylinePositions,
  type DriftGridPosition,
} from './paylines';
import {
  APEX_FREE_SPINS_BASE_AWARD,
  APEX_FREE_SPINS_RETRIGGER_3,
  APEX_FREE_SPINS_RETRIGGER_4_PLUS,
  DRIFT_ALL_SYMBOLS,
  DRIFT_BASE_CASCADE_WEIGHTS,
  DRIFT_BASE_INITIAL_WEIGHTS,
  DRIFT_FREE_SPIN_CASCADE_WEIGHTS,
  DRIFT_FREE_SPIN_INITIAL_WEIGHTS,
  DRIFT_MAX_CASCADES,
  DRIFT_PAYTABLE,
  DRIFT_SCATTER_TRIGGER_COUNT,
  MAX_GEAR_INDEX,
  NITRO_MAX,
  NITRO_PER_CASCADE,
  SLIPSTREAM_CENTER_COLS,
  TANDEM_SYNC_CHANCE_BASE,
  TANDEM_SYNC_CHANCE_FREE_SPIN,
  TANDEM_SYNC_PAIRS,
  classifyDriftWinTier,
  getGearLabel,
  getGearMultiplier,
  roundDriftCurrency,
  type DriftColumnWeights,
  type DriftReelStripWeights,
} from './paytable';

export type DriftRngFn = () => number;

/**
 * Mulberry32 deterministic 32-bit PRNG returning floats in [0, 1).
 */
export function createDriftMulberry32(seed: number): DriftRngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generates an unpredictable 32-bit unsigned seed when none is supplied. */
export function createDriftAutoSeed(): number {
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

/** Derives a deterministic round ID without touching reel RNG draws. */
export function createDriftRoundId(seed: number): string {
  const idRng = createDriftMulberry32((seed ^ 0x85ebca6b) >>> 0);
  const partA = Math.floor(idRng() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  const partB = Math.floor(idRng() * 0xffff)
    .toString(16)
    .padStart(4, '0');
  return `ndrt-${partA}-${partB}`;
}

/** Deep-clones a 5x4 DriftGridMatrix so every cascade snapshot remains immutable. */
export function cloneDriftGrid(grid: DriftGridMatrix): DriftGridMatrix {
  return grid.map((col) => [...col]);
}

/**
 * Draws a single symbol according to weighted column probabilities.
 * Optionally disallows APEX Scatter to preserve max 1 Scatter per column.
 */
export function pickWeightedDriftSymbol(
  weights: DriftColumnWeights,
  rng: DriftRngFn,
  disallowScatter: boolean = false,
): DriftSymbolId {
  let totalWeight = 0;
  for (let i = 0; i < DRIFT_ALL_SYMBOLS.length; i++) {
    const sym = DRIFT_ALL_SYMBOLS[i];
    if (disallowScatter && sym === 'APEX') continue;
    totalWeight += weights[sym];
  }

  let roll = rng() * totalWeight;
  for (let i = 0; i < DRIFT_ALL_SYMBOLS.length; i++) {
    const sym = DRIFT_ALL_SYMBOLS[i];
    if (disallowScatter && sym === 'APEX') continue;
    const w = weights[sym];
    if (w <= 0) continue;
    roll -= w;
    if (roll < 0) {
      return sym;
    }
  }
  return 'S1';
}

export interface InitialDriftGridResult {
  readonly grid: DriftGridMatrix;
  readonly syncedCols: [number, number] | null;
}

export interface InitialDriftGridOptions {
  /** Guarantees 3–5 APEX Scatters across distinct reels (Nitro Pass 80x). */
  readonly guaranteeScatters?: boolean;
  /** Forces a specific adjacent Tandem Reel Sync pair, or null to disable sync. */
  readonly forceSyncPair?: [number, number] | null;
  /** Suppresses random Tandem Reel Sync roll. */
  readonly suppressSync?: boolean;
}

/**
 * Generates a fresh 5x4 initial grid respecting at most 1 APEX Scatter per column
 * and applying Tandem Reel Sync (~22% Base / ~45% Free Spins) where an adjacent pair
 * of columns lands identical 4-row stacks.
 */
export function generateDriftInitialGrid(
  rng: DriftRngFn,
  isFreeSpin: boolean,
  options: InitialDriftGridOptions = {},
): InitialDriftGridResult {
  const {
    guaranteeScatters = false,
    forceSyncPair,
    suppressSync = false,
  } = options;

  const strip = isFreeSpin
    ? DRIFT_FREE_SPIN_INITIAL_WEIGHTS
    : DRIFT_BASE_INITIAL_WEIGHTS;
  const grid: DriftGridMatrix = [];

  if (guaranteeScatters) {
    // Fill board without APEX first, then place 3 (82%), 4 (15%), or 5 (3%) APEX Scatters on distinct reels.
    for (let col = 0; col < DRIFT_GRID_COLS; col++) {
      const column: DriftSymbolId[] = [];
      for (let row = 0; row < DRIFT_GRID_ROWS; row++) {
        column.push(pickWeightedDriftSymbol(strip[col], rng, true));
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
      const row = Math.floor(rng() * DRIFT_GRID_ROWS);
      grid[col][row] = 'APEX';
    }
    return { grid, syncedCols: null };
  }

  for (let col = 0; col < DRIFT_GRID_COLS; col++) {
    const column: DriftSymbolId[] = [];
    let colHasScatter = false;
    for (let row = 0; row < DRIFT_GRID_ROWS; row++) {
      const sym = pickWeightedDriftSymbol(strip[col], rng, colHasScatter);
      if (sym === 'APEX') {
        colHasScatter = true;
      }
      column.push(sym);
    }
    grid.push(column);
  }

  // Tandem Reel Sync: lock an adjacent pair so both columns land identical stacks!
  let syncedCols: [number, number] | null = null;
  if (forceSyncPair !== undefined) {
    syncedCols = forceSyncPair;
  } else if (!suppressSync) {
    const chance = isFreeSpin
      ? TANDEM_SYNC_CHANCE_FREE_SPIN
      : TANDEM_SYNC_CHANCE_BASE;
    if (rng() < chance) {
      const pair =
        TANDEM_SYNC_PAIRS[Math.floor(rng() * TANDEM_SYNC_PAIRS.length)];
      syncedCols = [pair[0], pair[1]];
    }
  }

  if (syncedCols !== null) {
    const [colA, colB] = syncedCols;
    grid[colB] = [...grid[colA]];
  }

  return { grid, syncedCols };
}

/** Finds all APEX Scatter coordinates across the 5x4 grid sorted column-major. */
export function findDriftScatterPositions(
  grid: DriftGridMatrix,
): DriftGridPosition[] {
  const positions: DriftGridPosition[] = [];
  for (let col = 0; col < DRIFT_GRID_COLS; col++) {
    for (let row = 0; row < DRIFT_GRID_ROWS; row++) {
      if (grid[col][row] === 'APEX') {
        positions.push({ col, row });
      }
    }
  }
  return positions;
}

/** Calculates Apex Checkpoint Free Spins awarded for a given APEX Scatter count. */
export function calculateApexFreeSpinsAwarded(
  scatterCount: number,
  isFreeSpin: boolean,
): number {
  if (scatterCount < DRIFT_SCATTER_TRIGGER_COUNT) {
    return 0;
  }
  if (!isFreeSpin) {
    return APEX_FREE_SPINS_BASE_AWARD;
  }
  return scatterCount >= 4
    ? APEX_FREE_SPINS_RETRIGGER_4_PLUS
    : APEX_FREE_SPINS_RETRIGGER_3;
}

/**
 * Evaluates all 40 Drift Beams left-to-right on a 5x4 grid.
 * - NOS substitutes for all symbols except APEX Scatter.
 * - Pure NOS runs compete against substituted runs; the higher payout wins.
 * - Formula: `basePayout = paytableFactor * (bet / 40)`, `multipliedPayout = basePayout * multiplier`.
 */
export function evaluateDriftPaylines(
  grid: DriftGridMatrix,
  bet: number,
  multiplier: number = 1,
): DriftPaylineWin[] {
  const wins: DriftPaylineWin[] = [];
  const lineBet = bet / DRIFT_PAYLINE_COUNT;

  for (let lineIndex = 0; lineIndex < DRIFT_PAYLINES.length; lineIndex++) {
    const path = DRIFT_PAYLINES[lineIndex];
    const firstSym = grid[0][path[0]];

    // APEX Scatters block left-to-right paylines and award Free Spins anywhere instead.
    if (firstSym === 'APEX') {
      continue;
    }

    // 1. Evaluate pure NOS Wild run from col 0.
    let wildCount = 0;
    while (
      wildCount < DRIFT_GRID_COLS &&
      grid[wildCount][path[wildCount]] === 'NOS'
    ) {
      wildCount++;
    }
    const pureWildFactor =
      wildCount >= 3 ? DRIFT_PAYTABLE.NOS[wildCount as 3 | 4 | 5] : 0;

    // 2. Evaluate substituted symbol run from col 0.
    let targetSymbol: DriftSymbolId | null = null;
    for (let col = 0; col < DRIFT_GRID_COLS; col++) {
      const sym = grid[col][path[col]];
      if (sym === 'NOS') continue;
      if (sym === 'APEX') break;
      targetSymbol = sym;
      break;
    }

    let subCount = 0;
    let subFactor = 0;
    if (targetSymbol !== null) {
      while (subCount < DRIFT_GRID_COLS) {
        const sym = grid[subCount][path[subCount]];
        if (sym === targetSymbol || sym === 'NOS') {
          subCount++;
        } else {
          break;
        }
      }
      if (subCount >= 3) {
        subFactor = DRIFT_PAYTABLE[targetSymbol][subCount as 3 | 4 | 5];
      }
    }

    if (pureWildFactor === 0 && subFactor === 0) {
      continue;
    }

    let winningSymbol: DriftSymbolId;
    let winningCount: number;
    let winningFactor: number;

    if (pureWildFactor >= subFactor && pureWildFactor > 0) {
      winningSymbol = 'NOS';
      winningCount = wildCount;
      winningFactor = pureWildFactor;
    } else {
      winningSymbol = targetSymbol as DriftSymbolId;
      winningCount = subCount;
      winningFactor = subFactor;
    }

    const basePayout = roundDriftCurrency(winningFactor * lineBet);
    const multipliedPayout = roundDriftCurrency(basePayout * multiplier);

    wins.push({
      lineIndex,
      symbol: winningSymbol,
      count: winningCount,
      positions: getDriftPaylinePositions(lineIndex, winningCount),
      basePayout,
      multipliedPayout,
      accentColor: getDriftPaylineColor(lineIndex),
    });
  }

  return wins;
}

/** Collects deduplicated winning coordinates sorted column-major. */
export function collectDriftClearedPositions(
  wins: DriftPaylineWin[],
): DriftGridPosition[] {
  const seen = new Set<string>();
  const positions: DriftGridPosition[] = [];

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

export type DriftColumnRefillFn = (
  col: number,
  count: number,
  existingHasScatter: boolean,
) => DriftSymbolId[];

/**
 * Clears winning cells, drops surviving symbols downward through each 4-row column
 * (row 0 = top, row 3 = bottom, preserving APEX Scatters), and refills top slots.
 */
export function applyDriftCascadeGravity(
  grid: DriftGridMatrix,
  clearedPositions: DriftGridPosition[],
  refillForCol: DriftColumnRefillFn,
): DriftGridMatrix {
  const clearedSet = new Set<string>(
    clearedPositions.map((p) => `${p.col}:${p.row}`),
  );
  const nextGrid: DriftGridMatrix = [];

  for (let col = 0; col < DRIFT_GRID_COLS; col++) {
    const survivors: DriftSymbolId[] = [];
    for (let row = 0; row < DRIFT_GRID_ROWS; row++) {
      if (!clearedSet.has(`${col}:${row}`)) {
        survivors.push(grid[col][row]);
      }
    }

    const clearedCount = DRIFT_GRID_ROWS - survivors.length;
    if (clearedCount === 0) {
      nextGrid.push(survivors);
      continue;
    }

    const existingHasScatter = survivors.includes('APEX');
    const incoming = refillForCol(col, clearedCount, existingHasScatter);
    nextGrid.push([...incoming, ...survivors]);
  }

  return nextGrid;
}

/**
 * Finds center reels (cols 1, 2, 3) where a NOS Wild participated in a win AND can
 * expand vertically across the column (has at least one non-NOS, non-APEX cell).
 */
export function findSlipstreamTriggerCols(
  grid: DriftGridMatrix,
  wins: DriftPaylineWin[],
): number[] {
  const triggered = new Set<number>();

  for (let i = 0; i < wins.length; i++) {
    const linePositions = wins[i].positions;
    for (let j = 0; j < linePositions.length; j++) {
      const { col, row } = linePositions[j];
      if (col < 1 || col > 3) continue;
      if (grid[col][row] !== 'NOS') continue;

      // Only expand if the column actually has expandable cells (non-NOS, non-APEX).
      let hasExpandableCell = false;
      for (let r = 0; r < DRIFT_GRID_ROWS; r++) {
        const cell = grid[col][r];
        if (cell !== 'NOS' && cell !== 'APEX') {
          hasExpandableCell = true;
          break;
        }
      }
      if (hasExpandableCell) {
        triggered.add(col);
      }
    }
  }

  return Array.from(triggered).sort((a, b) => a - b);
}

/**
 * Expands the specified columns vertically into full Slipstream NOS Wild pillars
 * (`grid[col][0..3] = 'NOS'`), while safeguarding any APEX Scatter cell if present.
 */
export function expandSlipstreamColumns(
  grid: DriftGridMatrix,
  cols: readonly number[],
): DriftGridMatrix {
  const next = cloneDriftGrid(grid);
  for (let i = 0; i < cols.length; i++) {
    const col = cols[i];
    if (col < 0 || col >= DRIFT_GRID_COLS) continue;
    for (let row = 0; row < DRIFT_GRID_ROWS; row++) {
      if (next[col][row] !== 'APEX') {
        next[col][row] = 'NOS';
      }
    }
  }
  return next;
}

/**
 * Selects a center column (1, 2, or 3) for Nitro Overboost Slipstream Wild expansion.
 * Prefers columns without APEX Scatters and not already full NOS.
 */
export function pickNitroOverboostCols(
  grid: DriftGridMatrix,
  rng: DriftRngFn,
  forcedCols?: readonly number[],
): number[] {
  if (forcedCols && forcedCols.length > 0) {
    const valid = forcedCols.filter(
      (c) => c >= 0 && c < DRIFT_GRID_COLS,
    );
    if (valid.length > 0) {
      return Array.from(new Set(valid)).sort((a, b) => a - b);
    }
  }

  const preferred: number[] = [];
  const fallback: number[] = [];

  for (let i = 0; i < SLIPSTREAM_CENTER_COLS.length; i++) {
    const col = SLIPSTREAM_CENTER_COLS[i];
    const hasApex = grid[col].includes('APEX');
    const allNos = grid[col].every((s) => s === 'NOS');
    if (allNos) continue;
    fallback.push(col);
    if (!hasApex) {
      preferred.push(col);
    }
  }

  const pool = preferred.length > 0 ? preferred : fallback;
  if (pool.length === 0) {
    return [];
  }
  const chosen = pool[Math.floor(rng() * pool.length)];
  return [chosen];
}

export interface DriftSpinExecutionOptions {
  readonly bet: number;
  readonly isFreeSpin: boolean;
  readonly currentNitro: number;
  readonly currentGearIndex: number;
  readonly initialGrid: DriftGridMatrix;
  readonly syncedCols: [number, number] | null;
  readonly rng: DriftRngFn;
  readonly roundId: string;
  /**
   * Optional per-column scripted symbol refill queues (popped from index 0 as cells tumble in).
   */
  readonly refillQueues?: DriftSymbolId[][];
  /** Forces Nitro Overboost Slipstream expansion if the board stalls with no win. */
  readonly forceNitroOverboost?: boolean;
  /** Optional explicit columns for forced Nitro Overboost expansion. */
  readonly forcedSlipstreamCols?: readonly number[];
  /** Suppresses automatic Nitro Overboost / Slipstream expansion (used for bracket-locked demos). */
  readonly suppressSlipstream?: boolean;
  /** Optional override for cascade refill weights. */
  readonly cascadeWeights?: DriftReelStripWeights;
}

/**
 * Executes the complete NEON DRIFT TURBO resolution loop:
 * - 40-Drift-Beam payline evaluation
 * - Slipstream Expanding NOS Wilds (mid-win center NOS expansion + Nitro 100 Overboost)
 * - 4-row Gear-Shift Cascades (x1..x25 Base; persistent x1..x50 NITRO in Free Spins)
 * - APEX Scatter Free Spins & retrigger evaluation
 */
export function resolveDriftSpinFromGrid(
  options: DriftSpinExecutionOptions,
): DriftSpinOutcome {
  const {
    bet,
    isFreeSpin,
    currentNitro,
    currentGearIndex,
    initialGrid,
    syncedCols,
    rng,
    roundId,
    refillQueues,
    forceNitroOverboost = false,
    forcedSlipstreamCols,
    suppressSlipstream = false,
    cascadeWeights,
  } = options;

  const refillStrip =
    cascadeWeights ??
    (isFreeSpin
      ? DRIFT_FREE_SPIN_CASCADE_WEIGHTS
      : DRIFT_BASE_CASCADE_WEIGHTS);

  const queues: DriftSymbolId[][] | undefined = refillQueues
    ? refillQueues.map((colQ) => [...colQ])
    : undefined;

  const refillForCol: DriftColumnRefillFn = (
    col,
    count,
    existingHasScatter,
  ) => {
    const incoming: DriftSymbolId[] = new Array(count);
    let hasScatter = existingHasScatter;
    for (let i = count - 1; i >= 0; i--) {
      let sym: DriftSymbolId | undefined;
      if (queues && queues[col] && queues[col].length > 0) {
        sym = queues[col].shift();
      }
      if (!sym) {
        sym = pickWeightedDriftSymbol(refillStrip[col], rng, hasScatter);
      }
      if (sym === 'APEX') {
        hasScatter = true;
      }
      incoming[i] = sym;
    }
    return incoming;
  };

  // Base game always resets to 1ST gear (index 0); Free Spins persists currentGearIndex relentlessly up to x50!
  let gearIndex = isFreeSpin
    ? Math.max(0, Math.min(MAX_GEAR_INDEX, Math.floor(currentGearIndex)))
    : 0;

  const nitroBefore = Math.max(
    0,
    Math.min(NITRO_MAX, Math.round(currentNitro)),
  );
  let nitro = nitroBefore;
  let nitroOverboostUsed = false;

  const startGrid = cloneDriftGrid(initialGrid);
  let currentGrid = cloneDriftGrid(initialGrid);
  const cascades: DriftCascadeStep[] = [];
  const slipstreamColSet = new Set<number>();

  let totalWin = 0;
  let maxMultiplier = getGearMultiplier(gearIndex, isFreeSpin);
  let stepIndex = 0;

  while (stepIndex < DRIFT_MAX_CASCADES) {
    const activeMultiplier = getGearMultiplier(gearIndex, isFreeSpin);
    const gearLabel = getGearLabel(gearIndex);
    let wins = evaluateDriftPaylines(currentGrid, bet, activeMultiplier);

    if (wins.length > 0) {
      const gridBefore = cloneDriftGrid(currentGrid);
      let workingGrid = currentGrid;
      const expandedWildCols = suppressSlipstream
        ? []
        : findSlipstreamTriggerCols(currentGrid, wins);

      if (expandedWildCols.length > 0) {
        workingGrid = expandSlipstreamColumns(currentGrid, expandedWildCols);
        wins = evaluateDriftPaylines(workingGrid, bet, activeMultiplier);
        for (let i = 0; i < expandedWildCols.length; i++) {
          slipstreamColSet.add(expandedWildCols[i]);
        }
      }

      const stepWin = roundDriftCurrency(
        wins.reduce((sum, w) => sum + w.multipliedPayout, 0),
      );
      const clearedPositions = collectDriftClearedPositions(wins);
      const gridAfter = applyDriftCascadeGravity(
        workingGrid,
        clearedPositions,
        refillForCol,
      );

      cascades.push({
        stepIndex,
        gearIndex,
        gearLabel,
        multiplier: activeMultiplier,
        gridBefore,
        wins,
        stepWin,
        clearedPositions,
        expandedWildCols,
        gridAfter,
      });

      totalWin = roundDriftCurrency(totalWin + stepWin);
      if (activeMultiplier > maxMultiplier) {
        maxMultiplier = activeMultiplier;
      }

      gearIndex = Math.min(MAX_GEAR_INDEX, gearIndex + 1);
      nitro = Math.min(NITRO_MAX, nitro + NITRO_PER_CASCADE);
      stepIndex++;
      currentGrid = gridAfter;
      continue;
    }

    // No payline win on currentGrid — check Nitro Overboost Slipstream Wild expansion.
    const shouldOverboost =
      !nitroOverboostUsed &&
      !suppressSlipstream &&
      (nitro >= NITRO_MAX || forceNitroOverboost);

    if (shouldOverboost) {
      const expandedWildCols = pickNitroOverboostCols(
        currentGrid,
        rng,
        forcedSlipstreamCols,
      );

      if (expandedWildCols.length > 0) {
        nitroOverboostUsed = true;
        nitro = 0;

        const gridBefore = cloneDriftGrid(currentGrid);
        const expandedGrid = expandSlipstreamColumns(
          currentGrid,
          expandedWildCols,
        );
        for (let i = 0; i < expandedWildCols.length; i++) {
          slipstreamColSet.add(expandedWildCols[i]);
        }

        const boostWins = evaluateDriftPaylines(
          expandedGrid,
          bet,
          activeMultiplier,
        );

        if (boostWins.length > 0) {
          const stepWin = roundDriftCurrency(
            boostWins.reduce((sum, w) => sum + w.multipliedPayout, 0),
          );
          const clearedPositions = collectDriftClearedPositions(boostWins);
          const gridAfter = applyDriftCascadeGravity(
            expandedGrid,
            clearedPositions,
            refillForCol,
          );

          cascades.push({
            stepIndex,
            gearIndex,
            gearLabel,
            multiplier: activeMultiplier,
            gridBefore,
            wins: boostWins,
            stepWin,
            clearedPositions,
            expandedWildCols,
            gridAfter,
          });

          totalWin = roundDriftCurrency(totalWin + stepWin);
          if (activeMultiplier > maxMultiplier) {
            maxMultiplier = activeMultiplier;
          }

          gearIndex = Math.min(MAX_GEAR_INDEX, gearIndex + 1);
          nitro = Math.min(NITRO_MAX, nitro + NITRO_PER_CASCADE);
          stepIndex++;
          currentGrid = gridAfter;
          continue;
        }

        // Expanded pillar didn't connect a win — still emit the expansion step cleanly.
        cascades.push({
          stepIndex,
          gearIndex,
          gearLabel,
          multiplier: activeMultiplier,
          gridBefore,
          wins: [],
          stepWin: 0,
          clearedPositions: [],
          expandedWildCols,
          gridAfter: expandedGrid,
        });

        stepIndex++;
        currentGrid = expandedGrid;
        break;
      }
    }

    break;
  }

  const finalGrid = cloneDriftGrid(currentGrid);
  const scatterPositions = findDriftScatterPositions(finalGrid);
  const scatterCount = scatterPositions.length;
  const freeSpinsAwarded = calculateApexFreeSpinsAwarded(
    scatterCount,
    isFreeSpin,
  );
  const winTier = classifyDriftWinTier(totalWin, bet);
  const slipstreamCols = Array.from(slipstreamColSet).sort((a, b) => a - b);

  return {
    roundId,
    bet,
    isFreeSpin,
    initialGrid: startGrid,
    finalGrid,
    syncedCols,
    cascades,
    totalWin,
    maxMultiplier,
    endGearIndex: gearIndex,
    winTier,
    scatterCount,
    scatterPositions,
    freeSpinsAwarded,
    nitroBefore,
    nitroAfter: nitro,
    slipstreamCols,
  };
}

/**
 * Resolves a standard RNG spin for NEON DRIFT TURBO (including Nitro Pass `buyFeature` 80x).
 */
export function resolveNormalDriftSpin(
  req: DriftSpinRequest,
): DriftSpinOutcome {
  if (!Number.isFinite(req.bet) || req.bet <= 0) {
    throw new RangeError(`Invalid Neon Drift bet amount: ${req.bet}`);
  }

  const seed = req.seed !== undefined ? req.seed >>> 0 : createDriftAutoSeed();
  const rng = createDriftMulberry32(seed);
  const roundId = createDriftRoundId(seed);
  const guaranteeScatters = Boolean(req.buyFeature && !req.isFreeSpin);
  const { grid, syncedCols } = generateDriftInitialGrid(rng, req.isFreeSpin, {
    guaranteeScatters,
  });

  return resolveDriftSpinFromGrid({
    bet: req.bet,
    isFreeSpin: req.isFreeSpin,
    currentNitro: req.currentNitro,
    currentGearIndex: req.currentGearIndex,
    initialGrid: grid,
    syncedCols,
    rng,
    roundId,
  });
}
