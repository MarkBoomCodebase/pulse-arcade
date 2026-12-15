import type {
  KoiCascadeStep,
  KoiCell,
  KoiGridCoord,
  KoiGridMatrix,
  KoiSalesTriggerType,
  KoiSpinOutcome,
  KoiSpinRequest,
  KoiSymbolId,
  KoiWaysWin,
} from '../types';
import {
  KOI_ALL_SYMBOLS,
  KOI_BASE_GOLD_CHANCE,
  KOI_BASE_MULTIPLIERS,
  KOI_BASE_WEIGHTS,
  KOI_COLS,
  KOI_FREE_SPINS_BASE,
  KOI_FREE_SPINS_EXTRA_PER_SCATTER,
  KOI_FS_GOLD_CHANCE,
  KOI_FS_MULTIPLIERS,
  KOI_FS_WEIGHTS,
  KOI_MAX_CASCADES,
  KOI_PAYTABLE,
  KOI_ROWS,
  KOI_SCATTER_TRIGGER,
  KOI_SYMBOL_COLORS,
  classifyKoiWinTier,
  getKoiEffectiveBet,
  roundKoiCurrency,
  type KoiColumnWeights,
  type KoiReelWeights,
} from './paytable';

export type RngFn = () => number;

/** Deterministic Mulberry32 PRNG for reproducible tests & Monte Carlo verification. */
export function createKoiMulberry32(seed: number): RngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createKoiSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] || 1;
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0 || 1;
}

export function cloneKoiGrid(grid: KoiGridMatrix): KoiGridMatrix {
  return grid.map((col) => col.map((cell) => ({ ...cell })));
}

function pickWeightedSymbol(
  weights: KoiColumnWeights,
  rng: RngFn,
  anteScatterBoost: boolean,
  forbidScatter: boolean,
): KoiSymbolId {
  let total = 0;
  for (const sym of KOI_ALL_SYMBOLS) {
    if (forbidScatter && sym === 'SCATTER') continue;
    const baseW = weights[sym] ?? 0;
    const w = sym === 'SCATTER' && anteScatterBoost ? baseW * 1.48 : baseW;
    total += w;
  }
  let roll = rng() * total;
  for (const sym of KOI_ALL_SYMBOLS) {
    if (forbidScatter && sym === 'SCATTER') continue;
    const baseW = weights[sym] ?? 0;
    const w = sym === 'SCATTER' && anteScatterBoost ? baseW * 1.48 : baseW;
    if (w <= 0) continue;
    roll -= w;
    if (roll <= 0) return sym;
  }
  return 'WIND';
}

function generateCell(
  col: number,
  weights: KoiReelWeights,
  goldChances: readonly number[],
  rng: RngFn,
  anteScatterBoost: boolean,
  forbidScatter: boolean,
): KoiCell {
  const symbol = pickWeightedSymbol(weights[col], rng, anteScatterBoost, forbidScatter);
  const canBeGold = symbol !== 'WILD' && symbol !== 'SCATTER' && col >= 1 && col <= 3;
  const goldChance = goldChances[col] ?? 0;
  const isGold = canBeGold && (goldChance >= 1 || rng() < goldChance);
  return { symbol, isGold };
}

export function generateKoiGrid(
  isFreeSpin: boolean,
  anteBet: boolean,
  rng: RngFn,
): KoiGridMatrix {
  const weights = isFreeSpin ? KOI_FS_WEIGHTS : KOI_BASE_WEIGHTS;
  const goldChances = isFreeSpin ? KOI_FS_GOLD_CHANCE : KOI_BASE_GOLD_CHANCE;
  const anteScatterBoost = !isFreeSpin && anteBet;

  const grid: KoiGridMatrix = [];
  for (let col = 0; col < KOI_COLS; col++) {
    const column: KoiCell[] = [];
    let hasScatterInCol = false;
    for (let row = 0; row < KOI_ROWS; row++) {
      // Classic slot rule: at most 1 Scatter per column to keep bonus visuals clean
      const cell = generateCell(
        col,
        weights,
        goldChances,
        rng,
        anteScatterBoost,
        hasScatterInCol,
      );
      if (cell.symbol === 'SCATTER') hasScatterInCol = true;
      column.push(cell);
    }
    grid.push(column);
  }
  return grid;
}

/**
 * Evaluates all 1,024 Ways-to-Win left-to-right across the 5x4 grid.
 * WILD on Reels 2–4 substitutes for every paying symbol (never SCATTER).
 */
export function evaluateKoiWays(
  grid: KoiGridMatrix,
  baseBet: number,
  multiplier: number,
): KoiWaysWin[] {
  const baseDenom = baseBet / 40;
  const candidateSymbols = new Set<Exclude<KoiSymbolId, 'SCATTER' | 'WILD'>>();

  // Collect every paying symbol present on Reel 1 (col 0)
  for (let row = 0; row < KOI_ROWS; row++) {
    const sym = grid[0]?.[row]?.symbol;
    if (sym && sym !== 'SCATTER' && sym !== 'WILD') {
      candidateSymbols.add(sym);
    }
  }

  const wins: KoiWaysWin[] = [];

  for (const sym of candidateSymbols) {
    let reelCount = 0;
    let ways = 1;
    const positions: KoiGridCoord[] = [];

    for (let col = 0; col < KOI_COLS; col++) {
      const colMatches: KoiGridCoord[] = [];
      for (let row = 0; row < KOI_ROWS; row++) {
        const cellSym = grid[col]?.[row]?.symbol;
        if (cellSym === sym || (col > 0 && cellSym === 'WILD')) {
          colMatches.push({ col, row });
        }
      }
      if (colMatches.length === 0) break;
      reelCount++;
      ways *= colMatches.length;
      positions.push(...colMatches);
    }

    if (reelCount >= 3) {
      const countKey = Math.min(5, reelCount) as 3 | 4 | 5;
      const unitPayout = KOI_PAYTABLE[sym][countKey];
      if (unitPayout > 0) {
        const basePayout = roundKoiCurrency(baseDenom * unitPayout * ways);
        const multipliedPayout = roundKoiCurrency(basePayout * multiplier);
        wins.push({
          symbol: sym,
          reelCount: countKey,
          ways,
          basePayout,
          multipliedPayout,
          positions,
          color: KOI_SYMBOL_COLORS[sym],
        });
      }
    }
  }

  // Highest payout first for crisp visual presentation
  wins.sort((a, b) => b.multipliedPayout - a.multipliedPayout);
  return wins;
}

/**
 * PG Soft Mahjong Ways Signature Cascade:
 * - Winning GOLD-PLATED tiles stay on the board and morph IN PLACE into WILD!
 * - Non-gold winning tiles (including WILDs that participated) pop away.
 * - Remaining cells drop with gravity; fresh tiles fall in from above.
 */
export function applyKoiCascade(
  grid: KoiGridMatrix,
  waysWins: readonly KoiWaysWin[],
  isFreeSpin: boolean,
  anteBet: boolean,
  rng: RngFn,
): {
  nextGrid: KoiGridMatrix;
  removedPositions: KoiGridCoord[];
  transformedToWilds: KoiGridCoord[];
} {
  const winningKeySet = new Set<string>();
  for (const win of waysWins) {
    for (const pos of win.positions) {
      winningKeySet.add(`${pos.col},${pos.row}`);
    }
  }

  const removedPositions: KoiGridCoord[] = [];
  const transformedToWilds: KoiGridCoord[] = [];
  const weights = isFreeSpin ? KOI_FS_WEIGHTS : KOI_BASE_WEIGHTS;
  const goldChances = isFreeSpin ? KOI_FS_GOLD_CHANCE : KOI_BASE_GOLD_CHANCE;
  const anteScatterBoost = !isFreeSpin && anteBet;

  const nextGrid: KoiGridMatrix = [];

  for (let col = 0; col < KOI_COLS; col++) {
    const survivors: KoiCell[] = [];
    let hasScatterInCol = false;

    for (let row = 0; row < KOI_ROWS; row++) {
      const cell = grid[col][row];
      const key = `${col},${row}`;
      if (winningKeySet.has(key)) {
        if (cell.isGold && cell.symbol !== 'WILD' && cell.symbol !== 'SCATTER') {
          // Gold-plated tile transforms IN PLACE into a glowing Cyber Lotus WILD!
          transformedToWilds.push({ col, row });
          survivors.push({ symbol: 'WILD', isGold: false });
        } else {
          removedPositions.push({ col, row });
        }
      } else {
        if (cell.symbol === 'SCATTER') hasScatterInCol = true;
        survivors.push({ ...cell });
      }
    }

    const needed = KOI_ROWS - survivors.length;
    const refills: KoiCell[] = [];
    for (let i = 0; i < needed; i++) {
      // Prevent extra Scatters during cascades if column already has one
      const newCell = generateCell(
        col,
        weights,
        goldChances,
        rng,
        anteScatterBoost,
        hasScatterInCol,
      );
      if (newCell.symbol === 'SCATTER') hasScatterInCol = true;
      refills.push(newCell);
    }

    // Refills drop in at top (row 0..needed-1), survivors settle below
    nextGrid.push([...refills, ...survivors]);
  }

  return { nextGrid, removedPositions, transformedToWilds };
}

export function findKoiScatters(grid: KoiGridMatrix): KoiGridCoord[] {
  const coords: KoiGridCoord[] = [];
  for (let col = 0; col < KOI_COLS; col++) {
    for (let row = 0; row < KOI_ROWS; row++) {
      if (grid[col]?.[row]?.symbol === 'SCATTER') {
        coords.push({ col, row });
      }
    }
  }
  return coords;
}

/** Build deterministic Director showcase boards for live commercial sales demos. */
function buildDirectorGrid(trigger: KoiSalesTriggerType): KoiGridMatrix {
  const mk = (symbol: KoiSymbolId, isGold = false): KoiCell => ({ symbol, isGold });

  if (trigger === 'GOLD_CHAIN') {
    // Sets up 4-reel Gold-Plated FAN & BAMBOO hit that morphs 4 tiles into WILDs on Step 1!
    return [
      [mk('KOI_GOLD'), mk('FAN'), mk('BAMBOO'), mk('INGOT')],
      [mk('KOI_GOLD', true), mk('FAN', true), mk('BAMBOO', true), mk('COIN')],
      [mk('INGOT', true), mk('FAN', true), mk('KOI_GOLD', true), mk('BAMBOO', true)],
      [mk('FAN', true), mk('COIN', true), mk('INGOT', true), mk('CHAR')],
      [mk('KOI_GOLD'), mk('FAN'), mk('INGOT'), mk('BAMBOO')],
    ];
  }

  if (trigger === 'MEGA_WAYS') {
    // Stacked high-pay INGOT + KOI_GOLD with Gold tiles & Wilds delivering Mega Ways!
    return [
      [mk('INGOT'), mk('INGOT'), mk('KOI_GOLD'), mk('FAN')],
      [mk('INGOT', true), mk('WILD'), mk('KOI_GOLD', true), mk('COIN')],
      [mk('WILD'), mk('INGOT', true), mk('KOI_GOLD', true), mk('INGOT', true)],
      [mk('INGOT', true), mk('KOI_GOLD', true), mk('WILD'), mk('BAMBOO')],
      [mk('INGOT'), mk('KOI_GOLD'), mk('INGOT'), mk('CIRCLE')],
    ];
  }

  if (trigger === 'FREE_SPINS') {
    // 3 Twin Lantern Scatters + a clean gold-plated combo so it feels exciting!
    return [
      [mk('SCATTER'), mk('COIN'), mk('BAMBOO'), mk('CHAR')],
      [mk('FAN', true), mk('COIN', true), mk('SCATTER'), mk('WIND')],
      [mk('KOI_GOLD', true), mk('COIN', true), mk('INGOT', true), mk('BAMBOO', true)],
      [mk('SCATTER'), mk('FAN', true), mk('CIRCLE'), mk('CHAR')],
      [mk('COIN'), mk('KOI_GOLD'), mk('WIND'), mk('FAN')],
    ];
  }

  // FORTUNE_JACKPOT: Massive 5-reel Imperial Cyber Koi + Wild avalanche!
  return [
    [mk('KOI_GOLD'), mk('KOI_GOLD'), mk('KOI_GOLD'), mk('INGOT')],
    [mk('KOI_GOLD', true), mk('WILD'), mk('KOI_GOLD', true), mk('INGOT', true)],
    [mk('WILD'), mk('KOI_GOLD', true), mk('WILD'), mk('KOI_GOLD', true)],
    [mk('KOI_GOLD', true), mk('WILD'), mk('KOI_GOLD', true), mk('INGOT', true)],
    [mk('KOI_GOLD'), mk('KOI_GOLD'), mk('INGOT'), mk('KOI_GOLD')],
  ];
}

export function resolveKoiSpinFromGrid(
  initialGridInput: KoiGridMatrix,
  req: KoiSpinRequest,
  rng: RngFn,
  seed: number,
): KoiSpinOutcome {
  const baseBet = req.bet;
  const anteBet = Boolean(req.anteBet && !req.isFreeSpin);
  const effectiveCost = req.isFreeSpin ? 0 : getKoiEffectiveBet(baseBet, anteBet);
  const multipliers = req.isFreeSpin ? KOI_FS_MULTIPLIERS : KOI_BASE_MULTIPLIERS;

  const initialGrid = cloneKoiGrid(initialGridInput);
  let currentGrid = cloneKoiGrid(initialGridInput);
  const steps: KoiCascadeStep[] = [];
  let totalWin = 0;
  let maxMultiplierReached: number = multipliers[0];
  let goldTransformationsTotal = 0;

  for (let stepIdx = 0; stepIdx < KOI_MAX_CASCADES; stepIdx++) {
    const mult = multipliers[Math.min(stepIdx, multipliers.length - 1)];
    const waysWins = evaluateKoiWays(currentGrid, baseBet, mult);
    if (waysWins.length === 0) break;

    maxMultiplierReached = Math.max(maxMultiplierReached, mult);
    const stepBaseWin = roundKoiCurrency(
      waysWins.reduce((sum, w) => sum + w.basePayout, 0),
    );
    const stepMultipliedWin = roundKoiCurrency(
      waysWins.reduce((sum, w) => sum + w.multipliedPayout, 0),
    );

    const gridBefore = cloneKoiGrid(currentGrid);
    const { nextGrid, removedPositions, transformedToWilds } = applyKoiCascade(
      currentGrid,
      waysWins,
      req.isFreeSpin,
      anteBet,
      rng,
    );

    goldTransformationsTotal += transformedToWilds.length;
    totalWin = roundKoiCurrency(totalWin + stepMultipliedWin);

    steps.push({
      stepIndex: stepIdx,
      multiplier: mult,
      gridBefore,
      waysWins,
      removedPositions,
      transformedToWilds,
      stepBaseWin,
      stepMultipliedWin,
      gridAfter: cloneKoiGrid(nextGrid),
    });

    currentGrid = nextGrid;
  }

  const scatterPositions = findKoiScatters(currentGrid);
  const scatterCount = scatterPositions.length;
  const freeSpinsAwarded =
    scatterCount >= KOI_SCATTER_TRIGGER
      ? KOI_FREE_SPINS_BASE +
        (scatterCount - KOI_SCATTER_TRIGGER) * KOI_FREE_SPINS_EXTRA_PER_SCATTER
      : 0;

  return {
    spinId: `koi-${seed.toString(36)}-${Date.now().toString(36)}`,
    seed,
    bet: baseBet,
    effectiveCost,
    anteBet,
    isFreeSpin: req.isFreeSpin,
    initialGrid,
    steps,
    finalGrid: currentGrid,
    totalWin,
    maxMultiplierReached,
    goldTransformationsTotal,
    scatterCount,
    scatterPositions,
    freeSpinsAwarded,
    winTier: classifyKoiWinTier(totalWin, baseBet),
  };
}

export function resolveKoiSpinSync(req: KoiSpinRequest): KoiSpinOutcome {
  const seed = req.seed ?? createKoiSeed();
  const rng = createKoiMulberry32(seed);
  const initialGrid = req.salesTrigger
    ? buildDirectorGrid(req.salesTrigger)
    : generateKoiGrid(req.isFreeSpin, Boolean(req.anteBet), rng);
  return resolveKoiSpinFromGrid(initialGrid, req, rng, seed);
}
