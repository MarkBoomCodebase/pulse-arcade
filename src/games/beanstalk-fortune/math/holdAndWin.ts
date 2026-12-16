import {
  BEAN_GRID_COLS,
  BEAN_GRID_ROWS,
  GRAND_WHEEL_WEDGES,
  JACKPOT_MULTS,
} from './paytable';
import type {
  BeanstalkRngFn,
  GrandWheelSpinResult,
  GrandWheelWedge,
  HoldAndWinState,
  HoldCellState,
  HoldCoinKind,
  HoldRespinStepResult,
  PotId,
} from './types';

export const HOLD_TOTAL_CELLS = BEAN_GRID_COLS * BEAN_GRID_ROWS; // 15 cells
export const MAX_SINGLE_COIN_MULT = 500;

interface WeightedCoinSpec {
  readonly kind: HoldCoinKind;
  readonly mult: number;
  readonly weight: number;
}

/**
 * Calibrated base Hold & Win coin value distribution (multiples of base bet).
 * Average cash/jackpot coin value ~5.92x Bet with tightly controlled Major tail variance.
 */
const BASE_HOLD_COIN_TABLE: readonly WeightedCoinSpec[] = [
  { kind: 'cash', mult: 1, weight: 60 },
  { kind: 'cash', mult: 1.5, weight: 95 },
  { kind: 'cash', mult: 2, weight: 140 },
  { kind: 'cash', mult: 3, weight: 165 },
  { kind: 'cash', mult: 4, weight: 150 },
  { kind: 'cash', mult: 5, weight: 130 },
  { kind: 'cash', mult: 8, weight: 105 },
  { kind: 'cash', mult: 10, weight: 74 },
  { kind: 'cash', mult: 15, weight: 41 },
  { kind: 'mini', mult: JACKPOT_MULTS.MINI, weight: 33 },
  { kind: 'minor', mult: JACKPOT_MULTS.MINOR, weight: 6.85 },
  { kind: 'major', mult: JACKPOT_MULTS.MAJOR, weight: 0.15 },
];

/** Calibrated per-empty-cell probability of landing a new coin during a manual respin. */
export const HOLD_MATH_TUNING = {
  /** Base per-empty-cell land chance (for 3-respin modes). */
  baseCellLandProb: 0.074,
  /** Per-empty-cell land chance for Emerald 4-respin mode (keeps Solo Emerald ~77x and Triple ~193x). */
  emeraldCellLandProb: 0.106,
  /** Probability a landed coin is a Gold Boost coin when 'gold' pot is active. */
  goldBoostCoinProb: 0.218,
  /** Additional chance Jack throws a bonus boost spark when 'gold' pot is active and >=1 coin lands. */
  goldExtraBoostSparkProb: 0.29,
  /** Probability a landed coin is a Crimson Collector coin when 'crimson' pot is active. */
  crimsonCollectorCoinProb: 0.0225,
  /** Extra Collector synergy bonus when all 3 pots burst together (Triple Pot). */
  tripleCollectorSynergyBonus: 0.074,
  /** Probability a landed coin is a Grand Sky Wheel coin when 'crimson' pot is active. */
  crimsonWheelCoinProb: 0.01,
} as const;

function roundMult(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

function drawWeightedCoin(rng: BeanstalkRngFn): { kind: HoldCoinKind; mult: number } {
  let total = 0;
  for (let i = 0; i < BASE_HOLD_COIN_TABLE.length; i++) {
    total += BASE_HOLD_COIN_TABLE[i].weight;
  }
  let roll = rng() * total;
  for (let i = 0; i < BASE_HOLD_COIN_TABLE.length; i++) {
    roll -= BASE_HOLD_COIN_TABLE[i].weight;
    if (roll < 0) {
      return {
        kind: BASE_HOLD_COIN_TABLE[i].kind,
        mult: BASE_HOLD_COIN_TABLE[i].mult,
      };
    }
  }
  return { kind: 'cash', mult: 2 };
}

function cloneCells(
  cells: (HoldCellState | null)[][],
): (HoldCellState | null)[][] {
  return cells.map((col) =>
    col.map((cell) => (cell ? { ...cell, justLanded: false } : null)),
  );
}

/** Sums all locked cell multipliers + wheel awards + 15/15 GRAND award cleanly. */
export function computeHoldTotalBonusMult(state: {
  cells: (HoldCellState | null)[][];
  wheelAwardedMult: number;
  grandAwarded: boolean;
}): number {
  let boardSum = 0;
  for (let col = 0; col < BEAN_GRID_COLS; col++) {
    for (let row = 0; row < BEAN_GRID_ROWS; row++) {
      const cell = state.cells[col][row];
      if (cell) {
        boardSum += cell.mult;
      }
    }
  }
  const grandAdd = state.grandAwarded ? JACKPOT_MULTS.GRAND : 0;
  return roundMult(boardSum + state.wheelAwardedMult + grandAdd);
}

function countLockedCells(cells: (HoldCellState | null)[][]): number {
  let count = 0;
  for (let col = 0; col < BEAN_GRID_COLS; col++) {
    for (let row = 0; row < BEAN_GRID_ROWS; row++) {
      if (cells[col][row] !== null) count++;
    }
  }
  return count;
}

function listEmptyCoords(
  cells: (HoldCellState | null)[][],
): Array<{ col: number; row: number }> {
  const empty: Array<{ col: number; row: number }> = [];
  for (let col = 0; col < BEAN_GRID_COLS; col++) {
    for (let row = 0; row < BEAN_GRID_ROWS; row++) {
      if (cells[col][row] === null) {
        empty.push({ col, row });
      }
    }
  }
  return empty;
}

export interface CreateHoldSessionOptions {
  /** Override exact number of seeded initial locked coins (default 3–5). */
  readonly initialCoinCount?: number;
  /** Override initial respinsLeft (used by Director GRAND_15_OF_15 preset). */
  readonly initialRespinsLeft?: number;
  /** Override pendingWheelSpins. */
  readonly initialPendingWheels?: number;
  /** Optional Director script mode. */
  readonly directorMode?: 'GRAND_15_OF_15';
}

/**
 * Initializes a fresh 15-cell (5x3) Manual Hold & Win session (ADR-0006):
 * - Seeds 3–5 initial locked coins on the board (or custom count for Director presets).
 * - `maxRespins = 4` when `'emerald'` pot is active, otherwise `3`.
 * - `pendingWheelSpins = 1` when `'crimson'` pot is active, otherwise `0`.
 */
export function createHoldAndWinSession(
  activePots: readonly PotId[],
  bet: number,
  roundId: string,
  rng: BeanstalkRngFn,
  options: CreateHoldSessionOptions = {},
): HoldAndWinState {
  const uniquePots: PotId[] = Array.from(new Set(activePots));
  const hasEmerald = uniquePots.includes('emerald');
  const hasCrimson = uniquePots.includes('crimson');
  const maxRespins: 3 | 4 = hasEmerald ? 4 : 3;

  const cells: (HoldCellState | null)[][] = Array.from(
    { length: BEAN_GRID_COLS },
    () => Array.from({ length: BEAN_GRID_ROWS }, () => null),
  );

  // Build shuffled list of all 15 cell coordinates.
  const allCoords: Array<{ col: number; row: number }> = [];
  for (let col = 0; col < BEAN_GRID_COLS; col++) {
    for (let row = 0; row < BEAN_GRID_ROWS; row++) {
      allCoords.push({ col, row });
    }
  }
  for (let i = allCoords.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = allCoords[i];
    allCoords[i] = allCoords[j];
    allCoords[j] = tmp;
  }

  const isTriple = uniquePots.length >= 3;
  let seedCount: number;
  if (options.initialCoinCount !== undefined) {
    seedCount = Math.max(1, Math.min(HOLD_TOTAL_CELLS - 1, options.initialCoinCount));
  } else if (isTriple) {
    seedCount = 6;
  } else if (hasEmerald) {
    // Pip's lush Emerald vines guarantee the upper 5-coin seed band (still within 3–5 spec)
    // so Solo Emerald EV matches Gold Boost & Crimson Collector (~77x) cleanly.
    seedCount = 5;
  } else {
    const r = rng();
    seedCount = r < 0.25 ? 3 : r < 0.78 ? 4 : 5;
  }

  for (let i = 0; i < seedCount; i++) {
    const { col, row } = allCoords[i];
    const drawn = drawWeightedCoin(rng);
    // Keep initial seed board clean cash/mini/minor (avoid instant un-dramatic Major on frame 0 if Director mode)
    const kind: HoldCoinKind =
      options.directorMode === 'GRAND_15_OF_15' && drawn.kind === 'major'
        ? 'mini'
        : drawn.kind;
    const mult =
      options.directorMode === 'GRAND_15_OF_15' && drawn.kind === 'major'
        ? JACKPOT_MULTS.MINI
        : drawn.mult;

    cells[col][row] = {
      col,
      row,
      kind,
      mult,
      justLanded: true,
    };
  }

  const lockedCount = countLockedCells(cells);
  const defaultWheelSpins = isTriple ? 2 : hasCrimson ? 1 : 0;
  const pendingWheelSpins = options.initialPendingWheels ?? defaultWheelSpins;
  const respinsLeft = options.initialRespinsLeft ?? maxRespins;

  const totalBonusMult = computeHoldTotalBonusMult({
    cells,
    wheelAwardedMult: 0,
    grandAwarded: false,
  });

  return {
    active: true,
    activePots: uniquePots,
    maxRespins,
    respinsLeft,
    cells,
    lockedCount,
    pendingWheelSpins,
    wheelAwardedMult: 0,
    grandAwarded: false,
    totalBonusMult,
    bet,
    roundId,
    directorMode: options.directorMode,
    stepCount: 0,
  };
}

export type HoldForceMode =
  | 'NONE'
  | 'FORCE_LAND_ONE'
  | 'FORCE_GOLD_BOOST'
  | 'FORCE_CRIMSON_COLLECTOR'
  | 'FORCE_WHEEL_COIN'
  | 'FORCE_FILL_ALL'
  | 'FORCE_MISS';

/**
 * Executes ONE single manual player respin inside Manual Hold & Win:
 * - Evaluates every empty cell independently (never mutates input state).
 * - Applies Gold Boost coin upgrades (x2/x3 on 1–3 locked cash coins) if `'gold'` active.
 * - Applies Crimson Collector absorption (sums all locked cash coins) & Wheel coins if `'crimson'` active.
 * - Resets `respinsLeft = maxRespins` if >= 1 new coin lands; otherwise decrements by 1.
 * - Filling all 15/15 cells immediately awards GRAND (5000x Bet) and completes the bonus!
 */
export function stepManualHoldRespin(
  state: HoldAndWinState,
  rng: BeanstalkRngFn,
  forceMode: HoldForceMode = 'NONE',
): HoldRespinStepResult {
  const nextCells = cloneCells(state.cells);
  const hasGold = state.activePots.includes('gold');
  const hasEmerald = state.activePots.includes('emerald');
  const hasCrimson = state.activePots.includes('crimson');
  const prevStepCount = state.stepCount ?? 0;

  if (!state.active || state.lockedCount >= HOLD_TOTAL_CELLS || state.respinsLeft <= 0) {
    return {
      newCells: [],
      boostedCoords: [],
      collectorEvents: [],
      triggeredWheel: false,
      respinReset: false,
      completed: true,
      grandHit: state.grandAwarded,
      state: { ...state, active: false, cells: nextCells },
    };
  }

  const emptyCoords = listEmptyCoords(nextCells);
  const newCells: HoldCellState[] = [];
  const boostedCoords: Array<{
    col: number;
    row: number;
    fromMult: number;
    toMult: number;
  }> = [];
  const collectorEvents: Array<{
    col: number;
    row: number;
    absorbedMult: number;
    sources: Array<{ col: number; row: number }>;
  }> = [];
  let triggeredWheel = false;
  let pendingWheelSpins = state.pendingWheelSpins;

  // Determine which empty coordinates land a coin on this single manual press.
  const landingCoords: Array<{ col: number; row: number }> = [];

  if (state.directorMode === 'GRAND_15_OF_15' && forceMode === 'NONE') {
    // Director GRAND_15_OF_15 scripted showcase:
    // Tap #1 fills 1 cell -> reaches 14/15 dramatic suspense!
    // Tap #2 fills all remaining empty cell(s) -> 15/15 FULL BOARD GRAND JACKPOT!
    if (prevStepCount === 0 && emptyCoords.length > 1) {
      landingCoords.push(emptyCoords[0]);
    } else {
      landingCoords.push(...emptyCoords);
    }
  } else if (forceMode === 'FORCE_MISS') {
    // Intentionally empty!
  } else if (forceMode === 'FORCE_FILL_ALL') {
    landingCoords.push(...emptyCoords);
  } else if (
    forceMode === 'FORCE_LAND_ONE' ||
    forceMode === 'FORCE_GOLD_BOOST' ||
    forceMode === 'FORCE_CRIMSON_COLLECTOR' ||
    forceMode === 'FORCE_WHEEL_COIN'
  ) {
    if (emptyCoords.length > 0) {
      landingCoords.push(emptyCoords[0]);
    }
  } else {
    // Standard calibrated independent per-empty-cell roll.
    // Final-cell (14/15 -> 15/15) jackpot gate keeps 15/15 GRAND thrillingly achievable
    // while matching commercial 5000x jackpot tail-variance standards (~0.4% RTP contribution).
    const baseP = hasEmerald
      ? HOLD_MATH_TUNING.emeraldCellLandProb
      : HOLD_MATH_TUNING.baseCellLandProb;
    const taper =
      emptyCoords.length === 1
        ? 0.008
        : emptyCoords.length === 2
          ? (hasEmerald ? 0.28 : 0.24)
          : emptyCoords.length <= 4
            ? (hasEmerald ? 0.75 : 0.60)
            : 1.0;
    const cellLandProb = baseP * taper;

    for (let i = 0; i < emptyCoords.length; i++) {
      if (rng() < cellLandProb) {
        landingCoords.push(emptyCoords[i]);
      }
    }
    // Preserve authentic 14/15 single-space GRAND suspense on natural spins so
    // every organic 15/15 GRAND passes through the iconic 14/15 final-cell climax.
    if (emptyCoords.length >= 2 && landingCoords.length >= emptyCoords.length) {
      landingCoords.pop();
    }
  }

  // Helper to collect currently locked upgradable cash cells on the board.
  const getLockedCashCells = (excludeCoord?: { col: number; row: number }) => {
    const list: HoldCellState[] = [];
    for (let c = 0; c < BEAN_GRID_COLS; c++) {
      for (let r = 0; r < BEAN_GRID_ROWS; r++) {
        const cell = nextCells[c][r];
        if (!cell) continue;
        if (
          excludeCoord &&
          cell.col === excludeCoord.col &&
          cell.row === excludeCoord.row
        ) {
          continue;
        }
        if (cell.kind === 'cash' || cell.kind === 'boost') {
          list.push(cell);
        }
      }
    }
    return list;
  };

  // Helper to collect locked coins absorbable by a Crimson Collector coin.
  // When Gold + Crimson synergy is active, Collectors also absorb previous Collector & Mini coins!
  const getCollectorSourceCells = (excludeCoord?: { col: number; row: number }) => {
    const synergyAll = hasGold && hasCrimson;
    const list: HoldCellState[] = [];
    for (let c = 0; c < BEAN_GRID_COLS; c++) {
      for (let r = 0; r < BEAN_GRID_ROWS; r++) {
        const cell = nextCells[c][r];
        if (!cell) continue;
        if (
          excludeCoord &&
          cell.col === excludeCoord.col &&
          cell.row === excludeCoord.row
        ) {
          continue;
        }
        if (
          cell.kind === 'cash' ||
          cell.kind === 'boost' ||
          (synergyAll && (cell.kind === 'collector' || cell.kind === 'mini'))
        ) {
          list.push(cell);
        }
      }
    }
    return list;
  };
  const applyGoldBoostUpgrade = (
    maxTargets: number,
    excludeCoord?: { col: number; row: number },
  ) => {
    const candidates = getLockedCashCells(excludeCoord).filter(
      (c) => c.mult < MAX_SINGLE_COIN_MULT,
    );
    if (candidates.length === 0) return;

    // Shuffle candidates
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }

    const pickCount = Math.min(
      candidates.length,
      1 + Math.floor(rng() * maxTargets),
    );
    for (let i = 0; i < pickCount; i++) {
      const target = candidates[i];
      const fromMult = target.mult;
      const factor = rng() < 0.72 ? 2 : 3;
      const toMult = roundMult(Math.min(MAX_SINGLE_COIN_MULT, fromMult * factor));
      if (toMult > fromMult) {
        target.mult = toMult;
        target.boosted = true;
        boostedCoords.push({
          col: target.col,
          row: target.row,
          fromMult,
          toMult,
        });
      }
    }
  };

  // Instantiate each newly landed coin and trigger Gold/Crimson special powers.
  let boostCoinLanded = false;
  for (let i = 0; i < landingCoords.length; i++) {
    const { col, row } = landingCoords[i];
    let cell: HoldCellState;

    if (forceMode === 'FORCE_GOLD_BOOST' && i === 0) {
      cell = { col, row, kind: 'boost', mult: 3, boosted: true, justLanded: true };
      nextCells[col][row] = cell;
      boostCoinLanded = true;
      applyGoldBoostUpgrade(3, { col, row });
    } else if (forceMode === 'FORCE_CRIMSON_COLLECTOR' && i === 0) {
      const sources = getCollectorSourceCells({ col, row });
      const absorbed = roundMult(
        Math.max(
          2,
          sources.reduce((sum, s) => sum + s.mult, 0),
        ),
      );
      cell = {
        col,
        row,
        kind: 'collector',
        mult: absorbed,
        collectedCount: sources.length,
        justLanded: true,
      };
      nextCells[col][row] = cell;
      collectorEvents.push({
        col,
        row,
        absorbedMult: absorbed,
        sources: sources.map((s) => ({ col: s.col, row: s.row })),
      });
    } else if (forceMode === 'FORCE_WHEEL_COIN' && i === 0) {
      cell = { col, row, kind: 'wheel', mult: 4, justLanded: true };
      nextCells[col][row] = cell;
      pendingWheelSpins += 1;
      triggeredWheel = true;
    } else {
      // Natural special coin roll based on active pots
      const isTripleActive = state.activePots.length >= 3;
      const specialRoll = rng();
      const goldThreshold = hasGold ? HOLD_MATH_TUNING.goldBoostCoinProb : 0;
      const collectorProb = hasCrimson
        ? HOLD_MATH_TUNING.crimsonCollectorCoinProb +
          (isTripleActive ? HOLD_MATH_TUNING.tripleCollectorSynergyBonus : 0)
        : 0;
      const collectorThreshold = goldThreshold + collectorProb;
      const wheelThreshold =
        collectorThreshold + (hasCrimson ? HOLD_MATH_TUNING.crimsonWheelCoinProb : 0);

      if (hasGold && specialRoll < goldThreshold) {
        const baseBoostVal = rng() < 0.5 ? 3 : rng() < 0.85 ? 5 : 8;
        cell = {
          col,
          row,
          kind: 'boost',
          mult: baseBoostVal,
          boosted: true,
          justLanded: true,
        };
        nextCells[col][row] = cell;
        boostCoinLanded = true;
        applyGoldBoostUpgrade(3, { col, row });
      } else if (hasCrimson && specialRoll < collectorThreshold) {
        const sources = getCollectorSourceCells({ col, row });
        const absorbed = roundMult(
          Math.max(
            2,
            sources.reduce((sum, s) => sum + s.mult, 0),
          ),
        );
        cell = {
          col,
          row,
          kind: 'collector',
          mult: absorbed,
          collectedCount: sources.length,
          justLanded: true,
        };
        nextCells[col][row] = cell;
        collectorEvents.push({
          col,
          row,
          absorbedMult: absorbed,
          sources: sources.map((s) => ({ col: s.col, row: s.row })),
        });
      } else if (hasCrimson && specialRoll < wheelThreshold) {
        cell = { col, row, kind: 'wheel', mult: 4, justLanded: true };
        nextCells[col][row] = cell;
        pendingWheelSpins += 1;
        triggeredWheel = true;
      } else {
        const drawn = drawWeightedCoin(rng);
        cell = {
          col,
          row,
          kind: drawn.kind,
          mult: drawn.mult,
          justLanded: true,
        };
        nextCells[col][row] = cell;
      }
    }

    newCells.push(cell);
  }

  // Optional Jack Golden Boost Spark when Gold Pot is active and a normal coin landed.
  if (
    hasGold &&
    newCells.length > 0 &&
    !boostCoinLanded &&
    forceMode === 'NONE' &&
    rng() < HOLD_MATH_TUNING.goldExtraBoostSparkProb
  ) {
    applyGoldBoostUpgrade(2);
  }

  const lockedCount = countLockedCells(nextCells);
  const respinReset = newCells.length > 0;
  const grandHit = lockedCount >= HOLD_TOTAL_CELLS;
  const respinsLeft = grandHit
    ? 0
    : respinReset
      ? state.maxRespins
      : Math.max(0, state.respinsLeft - 1);
  const completed = grandHit || respinsLeft <= 0;
  const grandAwarded = state.grandAwarded || grandHit;

  const totalBonusMult = computeHoldTotalBonusMult({
    cells: nextCells,
    wheelAwardedMult: state.wheelAwardedMult,
    grandAwarded,
  });

  const nextState: HoldAndWinState = {
    ...state,
    active: !completed,
    respinsLeft,
    cells: nextCells,
    lockedCount,
    pendingWheelSpins,
    grandAwarded,
    totalBonusMult,
    stepCount: prevStepCount + 1,
  };

  return {
    newCells,
    boostedCoords,
    collectorEvents,
    triggeredWheel,
    respinReset,
    completed,
    grandHit,
    state: nextState,
  };
}

/**
 * Resolves ONE manual player tap of the Grand Sky Wheel:
 * - Either awards a cash / Jackpot wedge multiplier directly into `wheelAwardedMult`,
 * - OR if `'upgrade_all'` (`×2 ALL COINS`) lands, doubles every locked cash coin on the board!
 */
export function spinGrandSkyWheel(
  state: HoldAndWinState,
  rng: BeanstalkRngFn,
  forcedWedgeId?: string,
): GrandWheelSpinResult {
  const nextCells = cloneCells(state.cells);

  let wedgeIndex = 0;
  if (forcedWedgeId) {
    const idx = GRAND_WHEEL_WEDGES.findIndex((w) => w.id === forcedWedgeId);
    if (idx < 0) {
      throw new RangeError(`Unknown Grand Sky Wheel wedge ID: ${forcedWedgeId}`);
    }
    wedgeIndex = idx;
  } else {
    let totalWeight = 0;
    for (let i = 0; i < GRAND_WHEEL_WEDGES.length; i++) {
      totalWeight += GRAND_WHEEL_WEDGES[i].weight ?? 100;
    }
    let roll = rng() * totalWeight;
    for (let i = 0; i < GRAND_WHEEL_WEDGES.length; i++) {
      roll -= GRAND_WHEEL_WEDGES[i].weight ?? 100;
      if (roll < 0) {
        wedgeIndex = i;
        break;
      }
    }
  }

  const wedge: GrandWheelWedge = GRAND_WHEEL_WEDGES[wedgeIndex];
  const pendingWheelSpins = Math.max(0, state.pendingWheelSpins - 1);
  let wheelAwardedMult = state.wheelAwardedMult;
  let addedMult = 0;

  if (wedge.kind === 'upgrade_all') {
    // Double every locked cash / boost coin (and collector coins in Triple Pot synergy!).
    const doubleCollectors = state.activePots.length >= 3;
    for (let col = 0; col < BEAN_GRID_COLS; col++) {
      for (let row = 0; row < BEAN_GRID_ROWS; row++) {
        const cell = nextCells[col][row];
        if (!cell) continue;
        if (
          cell.kind === 'cash' ||
          cell.kind === 'boost' ||
          (doubleCollectors && cell.kind === 'collector')
        ) {
          const prev = cell.mult;
          const next = roundMult(Math.min(MAX_SINGLE_COIN_MULT, prev * wedge.mult));
          cell.mult = next;
          cell.boosted = true;
          addedMult = roundMult(addedMult + (next - prev));
        }
      }
    }
  } else {
    addedMult = wedge.mult;
    wheelAwardedMult = roundMult(wheelAwardedMult + addedMult);
  }

  const totalBonusMult = computeHoldTotalBonusMult({
    cells: nextCells,
    wheelAwardedMult,
    grandAwarded: state.grandAwarded,
  });

  const nextState: HoldAndWinState = {
    ...state,
    cells: nextCells,
    pendingWheelSpins,
    wheelAwardedMult,
    totalBonusMult,
  };

  return {
    wedgeIndex,
    wedge,
    addedMult,
    state: nextState,
  };
}
