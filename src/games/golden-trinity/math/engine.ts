import {
  GUARDIAN_BY_ID,
  GUARDIAN_CONFIGS,
  isCollectionSymbol,
} from '../config/guardiansConfig';
import type {
  ActiveFreeSpinsState,
  CollectionEvent,
  GuardianId,
  GuardianVaultState,
  TrinityGridMatrix,
  TrinityGridPosition,
  TrinitySalesTrigger,
  TrinitySpinCase,
  TrinitySpinOutcome,
  TrinitySpinRequest,
  TrinitySymbolId,
  WaysWin,
} from '../types';
import {
  applyCollectionEventsToVaults,
  attachPendingRewardsToVaults,
  cloneVaults,
  createInitialVaultsForBet,
  extractCollectionEvents,
} from './collectionManager';
import {
  SCATTER_FREE_SPINS_AWARDS,
  SCATTER_RETRIGGER_AWARDS,
  TRINITY_ALL_SYMBOLS,
  TRINITY_ANTE_WEIGHTS,
  TRINITY_BASE_WEIGHTS,
  TRINITY_DOUBLE_EMBLEM_CHANCE,
  TRINITY_FREE_SPIN_WEIGHTS,
  TRINITY_GRID_COLS,
  TRINITY_GRID_ROWS,
  TRINITY_PAYING_SYMBOLS,
  TRINITY_PAYTABLE,
  TRINITY_VIRTUAL_LINE_DIVISOR,
  classifyTrinityWinTier,
  getAnteBetCost,
  getBuyTrinityPassCost,
  roundTrinityCurrency,
  type TrinityColumnWeights,
  type TrinityReelStripWeights,
} from './paytable';
import {
  GOLD_COIN_FS_BONUS_MULTIPLIER,
  applyHardWinCap,
  resolveGuardianRewards,
  rollOverdriveSpinMultiplier,
  type TrinityRngFn,
} from './rewardManager';

const PAYING_SYMBOL_SET = new Set<TrinitySymbolId>(TRINITY_PAYING_SYMBOLS);

/**
 * Mulberry32 deterministic 32-bit PRNG returning floats in [0, 1).
 * Independent per spin — never conditioned on loss streaks or player balance.
 */
export function createTrinityMulberry32(seed: number): TrinityRngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createTrinityAutoSeed(): number {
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

export function createTrinityRoundId(seed: number): string {
  const idRng = createTrinityMulberry32((seed ^ 0xc2b2ae35) >>> 0);
  const partA = Math.floor(idRng() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  const partB = Math.floor(idRng() * 0xffff)
    .toString(16)
    .padStart(4, '0');
  return `gtrn-${partA}-${partB}`;
}

export function cloneTrinityGrid(grid: TrinityGridMatrix): TrinityGridMatrix {
  return grid.map((col) => [...col]);
}

export function pickWeightedTrinitySymbol(
  weights: TrinityColumnWeights,
  rng: TrinityRngFn,
  disallowScatter: boolean = false,
): TrinitySymbolId {
  let totalWeight = 0;
  for (let i = 0; i < TRINITY_ALL_SYMBOLS.length; i++) {
    const sym = TRINITY_ALL_SYMBOLS[i];
    if (disallowScatter && sym === 'SCATTER') continue;
    totalWeight += weights[sym];
  }

  let roll = rng() * totalWeight;
  for (let i = 0; i < TRINITY_ALL_SYMBOLS.length; i++) {
    const sym = TRINITY_ALL_SYMBOLS[i];
    if (disallowScatter && sym === 'SCATTER') continue;
    const w = weights[sym];
    if (w <= 0) continue;
    roll -= w;
    if (roll < 0) {
      return sym;
    }
  }
  return 'TEN';
}

export interface GeneratedTrinityBoard {
  readonly grid: TrinityGridMatrix;
  readonly doublePositions: TrinityGridPosition[];
}

/**
 * Generates an independent 5x3 grid for Base, Ante (+25%), or Free Spins mode.
 * Enforces max 1 SCATTER per column and rolls rare +2 double collection super-emblems.
 */
export function generateTrinityGrid(
  rng: TrinityRngFn,
  mode: 'base' | 'ante' | 'freeSpin',
  customWeights?: TrinityReelStripWeights,
): GeneratedTrinityBoard {
  const strip =
    customWeights ??
    (mode === 'freeSpin'
      ? TRINITY_FREE_SPIN_WEIGHTS
      : mode === 'ante'
        ? TRINITY_ANTE_WEIGHTS
        : TRINITY_BASE_WEIGHTS);

  const grid: TrinityGridMatrix = [];
  const doublePositions: TrinityGridPosition[] = [];

  for (let col = 0; col < TRINITY_GRID_COLS; col++) {
    const column: TrinitySymbolId[] = [];
    let colHasScatter = false;
    for (let row = 0; row < TRINITY_GRID_ROWS; row++) {
      const sym = pickWeightedTrinitySymbol(strip[col], rng, colHasScatter);
      if (sym === 'SCATTER') {
        colHasScatter = true;
      }
      if (mode !== 'freeSpin' && isCollectionSymbol(sym)) {
        if (rng() < TRINITY_DOUBLE_EMBLEM_CHANCE) {
          doublePositions.push({ col, row });
        }
      }
      column.push(sym);
    }
    grid.push(column);
  }

  return { grid, doublePositions };
}

/**
 * Applies Jade Oracle Expanding Wilds during active Jade / Triple Trinity Free Spins:
 * Any WILD landed on center reels (cols 1, 2, or 3) expands vertically across all 3 rows
 * on `evaluatedGrid` while keeping raw landed `grid` intact for Scatter / Gold Coin inspection.
 */
export function applyJadeExpandingWilds(
  grid: TrinityGridMatrix,
  enabled: boolean,
): { evaluatedGrid: TrinityGridMatrix; expandedWildCols: number[] } {
  const evaluatedGrid = cloneTrinityGrid(grid);
  if (!enabled) {
    return { evaluatedGrid, expandedWildCols: [] };
  }

  const expandedWildCols: number[] = [];
  for (let col = 1; col <= 3; col++) {
    if (grid[col].includes('WILD')) {
      expandedWildCols.push(col);
      for (let row = 0; row < TRINITY_GRID_ROWS; row++) {
        evaluatedGrid[col][row] = 'WILD';
      }
    }
  }
  return { evaluatedGrid, expandedWildCols };
}

/**
 * Evaluates 243-Ways left-to-right payouts across a 5x3 grid.
 * - WILD (reels 2–4) substitutes for all 10 paying symbols.
 * - SCATTER and Collection symbols (COL_GOLD/COL_JADE/COL_RUBY) never participate in 243-Ways.
 * - Payout per way = `TRINITY_PAYTABLE[symbol][count] * (bet / 25)`.
 */
export function evaluate243Ways(
  grid: TrinityGridMatrix,
  bet: number,
  spinMultiplier: number = 1,
): WaysWin[] {
  const wins: WaysWin[] = [];
  const unitBet = bet / TRINITY_VIRTUAL_LINE_DIVISOR;

  // Identify unique regular paying symbols appearing on reel 0 (leftmost column).
  const candidateSymbols = new Set<TrinitySymbolId>();
  for (let row = 0; row < TRINITY_GRID_ROWS; row++) {
    const sym = grid[0][row];
    if (PAYING_SYMBOL_SET.has(sym)) {
      candidateSymbols.add(sym);
    }
  }

  for (const sym of candidateSymbols) {
    const colMatches: number[][] = [];
    for (let col = 0; col < TRINITY_GRID_COLS; col++) {
      const matchingRows: number[] = [];
      for (let row = 0; row < TRINITY_GRID_ROWS; row++) {
        const cell = grid[col][row];
        if (cell === sym || (col >= 1 && col <= 3 && cell === 'WILD')) {
          matchingRows.push(row);
        }
      }
      if (matchingRows.length === 0) {
        break;
      }
      colMatches.push(matchingRows);
    }

    const count = colMatches.length;
    if (count < 3) continue;

    let ways = 1;
    const positions: TrinityGridPosition[] = [];
    for (let col = 0; col < count; col++) {
      const rows = colMatches[col];
      ways *= rows.length;
      for (let rIdx = 0; rIdx < rows.length; rIdx++) {
        positions.push({ col, row: rows[rIdx] });
      }
    }

    const factor = TRINITY_PAYTABLE[sym][count as 3 | 4 | 5];
    if (factor <= 0) continue;

    const unitPayout = roundTrinityCurrency(factor * unitBet);
    const basePayout = roundTrinityCurrency(unitPayout * ways);
    const multipliedPayout = roundTrinityCurrency(basePayout * spinMultiplier);

    wins.push({
      symbol: sym,
      count,
      ways,
      positions,
      unitPayout,
      basePayout,
      multipliedPayout,
    });
  }

  return wins;
}

/** Scans raw landed grid for all SCATTER coordinates. */
export function findTrinityScatters(
  grid: TrinityGridMatrix,
): TrinityGridPosition[] {
  const positions: TrinityGridPosition[] = [];
  for (let col = 0; col < TRINITY_GRID_COLS; col++) {
    for (let row = 0; row < TRINITY_GRID_ROWS; row++) {
      if (grid[col][row] === 'SCATTER') {
        positions.push({ col, row });
      }
    }
  }
  return positions;
}

/** Computes Scatter Free Spins award (8/10/12 base; +5/+8/+10 retrigger). */
export function calculateScatterFreeSpins(
  scatterCount: number,
  isFreeSpin: boolean,
): number {
  if (scatterCount < 3) return 0;
  const clamped = Math.min(5, scatterCount) as 3 | 4 | 5;
  return isFreeSpin
    ? SCATTER_RETRIGGER_AWARDS[clamped]
    : SCATTER_FREE_SPINS_AWARDS[clamped];
}

/** Classifies a resolved spin into exact GDD cases CASE_01..CASE_07. */
export function classifyTrinitySpinCase(
  baseWin: number,
  collectionEvents: readonly CollectionEvent[],
  triggeredGuardians: readonly GuardianId[],
): TrinitySpinCase {
  if (triggeredGuardians.length >= 3) return 'CASE_07';
  if (triggeredGuardians.length === 2) return 'CASE_06';
  if (triggeredGuardians.length === 1) return 'CASE_05';
  const hasBase = baseWin > 0;
  const hasCol = collectionEvents.length > 0;
  if (!hasBase && hasCol) return 'CASE_01';
  if (hasBase && !hasCol) return 'CASE_02';
  if (hasBase && hasCol) return 'CASE_03';
  return 'CASE_04';
}

/** Builds a clean 0-ways-win grid using disjoint regular symbols across reels 0, 1, 2. */
function buildDeadRegularGrid(rng: TrinityRngFn): TrinityGridMatrix {
  const colPools: readonly (readonly TrinitySymbolId[])[] = [
    ['CROWN', 'LANTERN', 'A', 'Q'],
    ['INGOT', 'FAN', 'K', 'J'],
    ['DRUM', 'TEN', 'CROWN', 'A'],
    ['INGOT', 'LANTERN', 'K', 'Q'],
    ['FAN', 'DRUM', 'J', 'TEN'],
  ];
  const grid: TrinityGridMatrix = [];
  for (let col = 0; col < TRINITY_GRID_COLS; col++) {
    const pool = colPools[col];
    const column: TrinitySymbolId[] = [];
    for (let row = 0; row < TRINITY_GRID_ROWS; row++) {
      column.push(pool[Math.floor(rng() * pool.length)]);
    }
    grid.push(column);
  }
  return grid;
}

interface PreparedSpinInput {
  readonly grid: TrinityGridMatrix;
  readonly doublePositions: TrinityGridPosition[];
  readonly vaultsBefore: Record<GuardianId, GuardianVaultState>;
  readonly forceGrandJackpot: boolean;
  readonly overrideTriggeredGuardians?: GuardianId[];
}

/**
 * Prepares deterministic Sales Director showcase inputs so every Director button produces
 * 100% authentic collection trails, threshold crossings, selective resets, and synergy rewards.
 */
function prepareSalesTriggerInput(
  trigger: Exclude<TrinitySalesTrigger, 'NORMAL'>,
  vaultsCurrent: Record<GuardianId, GuardianVaultState>,
  rng: TrinityRngFn,
): PreparedSpinInput {
  const vaultsBefore = cloneVaults(vaultsCurrent);
  const grid = buildDeadRegularGrid(rng);
  const doublePositions: TrinityGridPosition[] = [];

  const primeGuardianToTrigger = (
    id: GuardianId,
    col: number,
    row: number,
    useDouble: boolean,
  ) => {
    const cfg = GUARDIAN_BY_ID[id];
    const points = useDouble ? 2 : 1;
    // Stage vault just shy of threshold so landing this emblem honestly crosses target!
    const currentVal = vaultsBefore[id].currentCollectionValue;
    if (currentVal + points < cfg.targetValue) {
      vaultsBefore[id].currentCollectionValue = cfg.targetValue - 1;
    }
    grid[col][row] = cfg.symbolId;
    if (useDouble) {
      doublePositions.push({ col, row });
    }
  };

  switch (trigger) {
    case 'CASE_01_COLLECT': {
      // Zero base ways win + 1–2 collection symbols that stay strictly below threshold!
      const candidate =
        GUARDIAN_CONFIGS.find(
          (g) => vaultsBefore[g.id].currentCollectionValue < g.targetValue - 2,
        ) ?? GUARDIAN_CONFIGS[0];
      if (
        vaultsBefore[candidate.id].currentCollectionValue >=
        candidate.targetValue - 1
      ) {
        vaultsBefore[candidate.id].currentCollectionValue = Math.max(
          0,
          candidate.targetValue - 3,
        );
      }
      grid[1][1] = candidate.symbolId;
      grid[3][0] =
        candidate.id === 'guardian_gold'
          ? 'COL_GOLD'
          : candidate.id === 'guardian_jade'
            ? 'COL_JADE'
            : 'COL_RUBY';
      // Ensure 2nd emblem won't accidentally trigger threshold
      if (
        vaultsBefore[candidate.id].currentCollectionValue + 2 >=
        candidate.targetValue
      ) {
        grid[3][0] = 'K';
      }
      return { grid, doublePositions, vaultsBefore, forceGrandJackpot: false };
    }

    case 'SOLO_GOLD': {
      primeGuardianToTrigger('guardian_gold', 2, 1, true);
      return { grid, doublePositions, vaultsBefore, forceGrandJackpot: false };
    }

    case 'SOLO_JADE': {
      primeGuardianToTrigger('guardian_jade', 2, 1, false);
      return { grid, doublePositions, vaultsBefore, forceGrandJackpot: false };
    }

    case 'SOLO_CRIMSON': {
      primeGuardianToTrigger('guardian_crimson', 2, 1, true);
      return { grid, doublePositions, vaultsBefore, forceGrandJackpot: false };
    }

    case 'DUAL_SYNERGY': {
      const pairs: readonly [GuardianId, GuardianId][] = [
        ['guardian_gold', 'guardian_jade'],
        ['guardian_gold', 'guardian_crimson'],
        ['guardian_jade', 'guardian_crimson'],
      ];
      const [gA, gB] = pairs[Math.floor(rng() * pairs.length)];
      primeGuardianToTrigger(gA, 1, 1, false);
      primeGuardianToTrigger(gB, 3, 1, true);
      return { grid, doublePositions, vaultsBefore, forceGrandJackpot: false };
    }

    case 'TRIPLE_TRINITY': {
      primeGuardianToTrigger('guardian_gold', 0, 1, true);
      primeGuardianToTrigger('guardian_jade', 2, 1, false);
      primeGuardianToTrigger('guardian_crimson', 4, 1, true);
      return { grid, doublePositions, vaultsBefore, forceGrandJackpot: false };
    }

    case 'GRAND_JACKPOT': {
      primeGuardianToTrigger('guardian_gold', 2, 1, true);
      return { grid, doublePositions, vaultsBefore, forceGrandJackpot: true };
    }
  }
}

export interface ExecuteTrinitySpinOptions {
  readonly request: TrinitySpinRequest;
  readonly currentVaults: Record<GuardianId, GuardianVaultState>;
  readonly currentFreeSpins: ActiveFreeSpinsState | null;
  readonly now?: number;
}

/**
 * Pure, atomic, server-authoritative spin engine for GOLDEN TRINITY FORTUNE (PLS-008).
 * Evaluates 243-Ways base wins and 3-Guardian honest collection independently,
 * computes Solo / Dual / Triple Trinity rewards, enforces the 10,000x Bet hard cap,
 * and returns complete before/after snapshots for vaults and Free Spins recovery.
 */
export function executeTrinitySpin(
  options: ExecuteTrinitySpinOptions,
): TrinitySpinOutcome {
  const { request, currentVaults, currentFreeSpins } = options;
  const now = options.now ?? Date.now();

  if (!Number.isFinite(request.bet) || request.bet <= 0) {
    throw new RangeError(`Invalid Golden Trinity bet: ${request.bet}`);
  }

  const seed =
    request.seed !== undefined ? request.seed >>> 0 : createTrinityAutoSeed();
  const rng = createTrinityMulberry32(seed);
  const roundId = createTrinityRoundId(seed);

  const isFreeSpin = Boolean(request.isFreeSpin);
  const anteBet = Boolean(!isFreeSpin && request.anteBet && !request.buyFeature);
  const buyFeature = Boolean(!isFreeSpin && request.buyFeature);

  const effectiveStake = isFreeSpin
    ? 0
    : buyFeature
      ? getBuyTrinityPassCost(request.bet)
      : anteBet
        ? getAnteBetCost(request.bet)
        : roundTrinityCurrency(request.bet);

  const activeModifiersIncoming: GuardianId[] = isFreeSpin
    ? request.activeModifiers ?? currentFreeSpins?.activeModifiers ?? []
    : [];

  // 1. Prepare board & vault baseline (normal RNG vs Buy Feature vs Sales Director showcase).
  let grid: TrinityGridMatrix;
  let doublePositions: TrinityGridPosition[] = [];
  let vaultsBefore = cloneVaults(currentVaults);
  let forceGrandJackpot = false;
  let buyFeatureTriggeredGuardians: GuardianId[] | null = null;

  if (!isFreeSpin && request.forceTrigger && request.forceTrigger !== 'NORMAL') {
    const prepared = prepareSalesTriggerInput(
      request.forceTrigger,
      vaultsBefore,
      rng,
    );
    grid = prepared.grid;
    doublePositions = prepared.doublePositions;
    vaultsBefore = prepared.vaultsBefore;
    forceGrandJackpot = prepared.forceGrandJackpot;
  } else if (buyFeature) {
    // Buy Trinity Pass (100x): preserves earned per-bet vaults honestly and grants instant
    // Dual Synergy (70%) or Triple Trinity Super Bonus (30%)!
    const generated = generateTrinityGrid(rng, 'base');
    grid = generated.grid;
    doublePositions = [];
    const roll = rng();
    if (roll < 0.3) {
      buyFeatureTriggeredGuardians = [
        'guardian_gold',
        'guardian_jade',
        'guardian_crimson',
      ];
      grid[0][1] = 'COL_GOLD';
      grid[2][1] = 'COL_JADE';
      grid[4][1] = 'COL_RUBY';
    } else if (roll < 0.54) {
      buyFeatureTriggeredGuardians = ['guardian_gold', 'guardian_jade'];
      grid[1][1] = 'COL_GOLD';
      grid[3][1] = 'COL_JADE';
    } else if (roll < 0.77) {
      buyFeatureTriggeredGuardians = ['guardian_gold', 'guardian_crimson'];
      grid[1][1] = 'COL_GOLD';
      grid[3][1] = 'COL_RUBY';
    } else {
      buyFeatureTriggeredGuardians = ['guardian_jade', 'guardian_crimson'];
      grid[1][1] = 'COL_JADE';
      grid[3][1] = 'COL_RUBY';
    }
  } else {
    const mode = isFreeSpin ? 'freeSpin' : anteBet ? 'ante' : 'base';
    const generated = generateTrinityGrid(rng, mode);
    grid = generated.grid;
    doublePositions = generated.doublePositions;
  }

  // 2. Active Free Spins modifiers: Jade Expanding Wilds + Crimson/Trinity Overdrive Multiplier.
  const hasJadeModifier =
    isFreeSpin && activeModifiersIncoming.includes('guardian_jade');
  const hasCrimsonModifier =
    isFreeSpin && activeModifiersIncoming.includes('guardian_crimson');
  const hasGoldModifier =
    isFreeSpin && activeModifiersIncoming.includes('guardian_gold');
  const isTripleActive =
    hasGoldModifier && hasJadeModifier && hasCrimsonModifier;

  const { evaluatedGrid, expandedWildCols } = applyJadeExpandingWilds(
    grid,
    hasJadeModifier,
  );

  const spinMultiplier = hasCrimsonModifier
    ? rollOverdriveSpinMultiplier(rng, isTripleActive)
    : 1;

  // 3. Evaluate Base 243-Ways Wins (strictly separate from collection!).
  const baseWaysWins = evaluate243Ways(
    evaluatedGrid,
    request.bet,
    spinMultiplier,
  );
  const baseWin = roundTrinityCurrency(
    baseWaysWins.reduce((sum, w) => sum + w.multipliedPayout, 0),
  );

  // 4. Evaluate Scatters on raw landed grid.
  const scatterPositions = findTrinityScatters(grid);
  const scatterCount = scatterPositions.length;
  const scatterFreeSpins = calculateScatterFreeSpins(scatterCount, isFreeSpin);

  // 5. Evaluate Collection Symbols & Guardian Vault transitions (independent of 243-Ways!).
  let collectionEvents: CollectionEvent[] = [];
  let vaultsAfter = cloneVaults(vaultsBefore);
  let triggeredGuardians: GuardianId[] = [];
  let bonusInstantWin = 0;
  let jackpotWon = null;
  let guardianFreeSpins = 0;
  let awardedModifiers: GuardianId[] = [];
  let synergyLabel: string | null = null;

  if (buyFeature && buyFeatureTriggeredGuardians) {
    // Purchased pass triggers the awarded Guardians cleanly while leaving earned vaults intact.
    collectionEvents = extractCollectionEvents(grid, doublePositions);
    triggeredGuardians = buyFeatureTriggeredGuardians;
    const rewardRes = resolveGuardianRewards(
      triggeredGuardians,
      request.bet,
      rng,
      roundId,
      { forceGrandJackpot },
    );
    bonusInstantWin = rewardRes.bonusInstantWin;
    jackpotWon = rewardRes.jackpotWon;
    guardianFreeSpins = rewardRes.freeSpinsAwarded;
    awardedModifiers = rewardRes.activeModifiers;
    synergyLabel = rewardRes.synergyLabel;
  } else if (!isFreeSpin) {
    // Paid base spin: honest fixed-threshold accumulation + carryover + selective reset!
    collectionEvents = extractCollectionEvents(grid, doublePositions);
    const update = applyCollectionEventsToVaults(
      vaultsBefore,
      collectionEvents,
      roundId,
      now,
    );
    vaultsAfter = update.vaultsAfter;
    triggeredGuardians = update.triggeredGuardians;

    if (triggeredGuardians.length > 0) {
      const rewardRes = resolveGuardianRewards(
        triggeredGuardians,
        request.bet,
        rng,
        roundId,
        { forceGrandJackpot },
      );
      bonusInstantWin = rewardRes.bonusInstantWin;
      jackpotWon = rewardRes.jackpotWon;
      guardianFreeSpins = rewardRes.freeSpinsAwarded;
      awardedModifiers = rewardRes.activeModifiers;
      synergyLabel = rewardRes.synergyLabel;
      vaultsAfter = attachPendingRewardsToVaults(
        vaultsAfter,
        rewardRes.pendingRewards,
      );
    }
  } else {
    // Free Spin mode: paid Guardian vaults pause; if guardian_gold modifier is active,
    // every landed COL_GOLD coin awards an instant 2x Bet bonus!
    if (hasGoldModifier) {
      const goldEvents = extractCollectionEvents(grid, []).filter(
        (ev) => ev.symbolId === 'COL_GOLD',
      );
      if (goldEvents.length > 0) {
        collectionEvents = goldEvents;
        bonusInstantWin = roundTrinityCurrency(
          goldEvents.length * request.bet * GOLD_COIN_FS_BONUS_MULTIPLIER,
        );
      }
    }
  }

  // 6. Total win with strict 10,000x Bet Hard Win Cap!
  const freeSpinsAwarded = guardianFreeSpins + scatterFreeSpins;
  const rawTotalWin = roundTrinityCurrency(baseWin + bonusInstantWin);
  const { totalWin, winCapApplied } = applyHardWinCap(rawTotalWin, request.bet);

  // 7. Compute next Free Spins recovery state cleanly.
  let activeFreeSpinsAfter: ActiveFreeSpinsState | null = null;
  let effectiveActiveModifiers: GuardianId[] = isFreeSpin
    ? [...activeModifiersIncoming]
    : [...awardedModifiers];

  if (isFreeSpin) {
    const prevRemaining = currentFreeSpins?.remainingSpins ?? 1;
    const nextRemaining = Math.max(0, prevRemaining - 1) + scatterFreeSpins;
    const nextTotalBonusWin = roundTrinityCurrency(
      (currentFreeSpins?.totalBonusWin ?? 0) + totalWin,
    );
    if (nextRemaining > 0) {
      activeFreeSpinsAfter = {
        remainingSpins: nextRemaining,
        totalSpinsAwarded:
          (currentFreeSpins?.totalSpinsAwarded ?? prevRemaining) +
          scatterFreeSpins,
        betLevel: request.bet,
        totalBonusWin: nextTotalBonusWin,
        activeModifiers: effectiveActiveModifiers,
        synergyLabel: currentFreeSpins?.synergyLabel ?? synergyLabel,
        roundOriginId: currentFreeSpins?.roundOriginId ?? roundId,
        lastUpdated: now,
      };
    } else {
      activeFreeSpinsAfter = null;
    }
  } else if (freeSpinsAwarded > 0) {
    const fsLabel =
      synergyLabel ??
      (scatterFreeSpins > 0 ? 'CELESTIAL PAGODA FREE SPINS' : null);
    activeFreeSpinsAfter = {
      remainingSpins: freeSpinsAwarded,
      totalSpinsAwarded: freeSpinsAwarded,
      betLevel: request.bet,
      totalBonusWin: totalWin,
      activeModifiers: effectiveActiveModifiers,
      synergyLabel: fsLabel,
      roundOriginId: roundId,
      lastUpdated: now,
    };
    if (!synergyLabel && fsLabel) {
      synergyLabel = fsLabel;
    }
  }

  // 8. Exact CASE_01..CASE_07 classification & Win Tier.
  const spinCase = classifyTrinitySpinCase(
    baseWin,
    collectionEvents,
    triggeredGuardians,
  );
  const winTier = classifyTrinityWinTier(totalWin, request.bet);

  return {
    roundId,
    idempotencyKey: request.idempotencyKey,
    bet: request.bet,
    effectiveStake,
    isFreeSpin,
    anteBet,
    buyFeature,
    grid,
    evaluatedGrid,
    expandedWildCols,
    doublePositions,
    spinMultiplier,
    baseWaysWins,
    baseWin,
    bonusInstantWin,
    totalWin,
    winCapApplied,
    collectionEvents,
    guardiansBefore: vaultsBefore,
    guardiansAfter: vaultsAfter,
    triggeredGuardians,
    synergyLabel,
    jackpotWon,
    scatterCount,
    scatterPositions,
    freeSpinsAwarded,
    activeModifiers: effectiveActiveModifiers,
    activeFreeSpinsAfter,
    spinCase,
    winTier,
  };
}

/** Convenience stateless helper when caller passes empty initial vaults (e.g. unit testing). */
export function resolveStatelessTrinitySpin(
  request: TrinitySpinRequest,
  vaultsOverride?: Record<GuardianId, GuardianVaultState>,
  activeFreeSpinsOverride?: ActiveFreeSpinsState | null,
): TrinitySpinOutcome {
  const vaults = vaultsOverride ?? createInitialVaultsForBet(request.bet);
  return executeTrinitySpin({
    request,
    currentVaults: vaults,
    currentFreeSpins: activeFreeSpinsOverride ?? null,
  });
}
