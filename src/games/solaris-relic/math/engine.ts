import type {
  SolarisCell,
  SolarisClusterWin,
  SolarisCoord,
  SolarisDirectorTrigger,
  SolarisGridMatrix,
  SolarisOrbHit,
  SolarisPayingSymbolId,
  SolarisSpinOutcome,
  SolarisSpinRequest,
  SolarisSymbolId,
  SolarisTumbleStep,
} from '../types';
import {
  SOLARIS_ALL_SYMBOLS,
  SOLARIS_BASE_SCATTER_TRIGGER,
  SOLARIS_BASE_WEIGHTS,
  SOLARIS_COLS,
  SOLARIS_FREE_SPINS_AWARD,
  SOLARIS_FREE_SPINS_RETRIGGER_AWARD,
  SOLARIS_FS_RETRIGGER_SCATTERS,
  SOLARIS_FS_WEIGHTS,
  SOLARIS_MAX_TUMBLES,
  SOLARIS_MIN_MATCH,
  SOLARIS_ORB_VALUES,
  SOLARIS_PAYING_SYMBOLS,
  SOLARIS_PAYTABLE,
  SOLARIS_ROWS,
  SOLARIS_SYMBOL_COLORS,
  classifySolarisWinTier,
  getSolarisEffectiveBet,
  roundSolarisCurrency,
} from './paytable';

export type RngFn = () => number;

export function createSolarisMulberry32(seed: number): RngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSolarisSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] || 1;
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0 || 1;
}

export function cloneSolarisGrid(grid: SolarisGridMatrix): SolarisGridMatrix {
  return grid.map((col) => col.map((cell) => ({ ...cell })));
}

const ORB_TOTAL_WEIGHT = SOLARIS_ORB_VALUES.reduce((s, o) => s + o.weight, 0);

export function rollSolarisOrbValue(rng: RngFn): number {
  let roll = rng() * ORB_TOTAL_WEIGHT;
  for (const item of SOLARIS_ORB_VALUES) {
    roll -= item.weight;
    if (roll <= 0) return item.value;
  }
  return 2;
}

function pickSymbol(
  weights: Readonly<Record<SolarisSymbolId, number>>,
  rng: RngFn,
  anteBoost: boolean,
  forbidScatter: boolean,
): SolarisCell {
  let total = 0;
  for (const sym of SOLARIS_ALL_SYMBOLS) {
    if (forbidScatter && sym === 'SCATTER') continue;
    const base = weights[sym] ?? 0;
    total += sym === 'SCATTER' && anteBoost ? base * 1.42 : base;
  }
  let roll = rng() * total;
  for (const sym of SOLARIS_ALL_SYMBOLS) {
    if (forbidScatter && sym === 'SCATTER') continue;
    const base = weights[sym] ?? 0;
    const w = sym === 'SCATTER' && anteBoost ? base * 1.42 : base;
    if (w <= 0) continue;
    roll -= w;
    if (roll <= 0) {
      if (sym === 'ORB') {
        return { symbol: 'ORB', orbMultiplier: rollSolarisOrbValue(rng) };
      }
      return { symbol: sym };
    }
  }
  return { symbol: 'TOPAZ' };
}

export function generateSolarisGrid(
  isFreeSpin: boolean,
  anteBet: boolean,
  rng: RngFn,
): SolarisGridMatrix {
  const weights = isFreeSpin ? SOLARIS_FS_WEIGHTS : SOLARIS_BASE_WEIGHTS;
  const anteBoost = !isFreeSpin && anteBet;
  const grid: SolarisGridMatrix = [];

  for (let col = 0; col < SOLARIS_COLS; col++) {
    const column: SolarisCell[] = [];
    let colHasScatter = false;
    for (let row = 0; row < SOLARIS_ROWS; row++) {
      const cell = pickSymbol(weights, rng, anteBoost, colHasScatter);
      if (cell.symbol === 'SCATTER') colHasScatter = true;
      column.push(cell);
    }
    grid.push(column);
  }
  return grid;
}

/**
 * Evaluates 6x5 Pay-Anywhere (Scatter Pays):
 * Any paying symbol appearing 8+ times anywhere on the 30-cell board awards a cluster win!
 */
export function evaluateSolarisPayAnywhere(
  grid: SolarisGridMatrix,
  baseBet: number,
): SolarisClusterWin[] {
  const counts = new Map<SolarisPayingSymbolId, SolarisCoord[]>();
  for (const sym of SOLARIS_PAYING_SYMBOLS) {
    counts.set(sym, []);
  }

  for (let col = 0; col < SOLARIS_COLS; col++) {
    for (let row = 0; row < SOLARIS_ROWS; row++) {
      const sym = grid[col]?.[row]?.symbol;
      if (sym && sym !== 'SCATTER' && sym !== 'ORB') {
        counts.get(sym)?.push({ col, row });
      }
    }
  }

  const wins: SolarisClusterWin[] = [];
  for (const [sym, positions] of counts.entries()) {
    const count = positions.length;
    if (count < SOLARIS_MIN_MATCH) continue;
    const tiers = SOLARIS_PAYTABLE[sym];
    const mult = count >= 12 ? tiers.high : count >= 10 ? tiers.mid : tiers.low;
    const payout = roundSolarisCurrency(baseBet * mult);
    wins.push({
      symbol: sym,
      count,
      payout,
      positions,
      color: SOLARIS_SYMBOL_COLORS[sym],
    });
  }

  wins.sort((a, b) => b.payout - a.payout);
  return wins;
}

export function applySolarisTumble(
  grid: SolarisGridMatrix,
  wins: readonly SolarisClusterWin[],
  isFreeSpin: boolean,
  anteBet: boolean,
  rng: RngFn,
): { nextGrid: SolarisGridMatrix; removedPositions: SolarisCoord[] } {
  const removeKeys = new Set<string>();
  const removedPositions: SolarisCoord[] = [];
  for (const w of wins) {
    for (const pos of w.positions) {
      const k = `${pos.col},${pos.row}`;
      if (!removeKeys.has(k)) {
        removeKeys.add(k);
        removedPositions.push(pos);
      }
    }
  }

  const weights = isFreeSpin ? SOLARIS_FS_WEIGHTS : SOLARIS_BASE_WEIGHTS;
  const anteBoost = !isFreeSpin && anteBet;
  const nextGrid: SolarisGridMatrix = [];

  for (let col = 0; col < SOLARIS_COLS; col++) {
    const survivors: SolarisCell[] = [];
    let colHasScatter = false;
    for (let row = 0; row < SOLARIS_ROWS; row++) {
      const cell = grid[col][row];
      if (!removeKeys.has(`${col},${row}`)) {
        if (cell.symbol === 'SCATTER') colHasScatter = true;
        survivors.push({ ...cell });
      }
    }
    const needed = SOLARIS_ROWS - survivors.length;
    const refills: SolarisCell[] = [];
    for (let i = 0; i < needed; i++) {
      const newCell = pickSymbol(weights, rng, anteBoost, colHasScatter);
      if (newCell.symbol === 'SCATTER') colHasScatter = true;
      refills.push(newCell);
    }
    nextGrid.push([...refills, ...survivors]);
  }

  return { nextGrid, removedPositions };
}

export function findSolarisScatters(grid: SolarisGridMatrix): SolarisCoord[] {
  const list: SolarisCoord[] = [];
  for (let col = 0; col < SOLARIS_COLS; col++) {
    for (let row = 0; row < SOLARIS_ROWS; row++) {
      if (grid[col]?.[row]?.symbol === 'SCATTER') {
        list.push({ col, row });
      }
    }
  }
  return list;
}

export function findSolarisOrbs(grid: SolarisGridMatrix): SolarisOrbHit[] {
  const list: SolarisOrbHit[] = [];
  for (let col = 0; col < SOLARIS_COLS; col++) {
    for (let row = 0; row < SOLARIS_ROWS; row++) {
      const cell = grid[col]?.[row];
      if (cell?.symbol === 'ORB' && cell.orbMultiplier) {
        list.push({ col, row, value: cell.orbMultiplier });
      }
    }
  }
  return list;
}

function buildDirectorGrid(trigger: SolarisDirectorTrigger): SolarisGridMatrix {
  const mk = (symbol: SolarisSymbolId, orbMultiplier?: number): SolarisCell =>
    orbMultiplier ? { symbol, orbMultiplier } : { symbol };

  if (trigger === 'ORB_500X') {
    // 10 Imperial Crowns + Blazing x500 Celestial Multiplier Orb!
    return [
      [mk('CROWN'), mk('RUBY'), mk('CROWN'), mk('TOPAZ'), mk('RING')],
      [mk('AMETHYST'), mk('CROWN'), mk('CHALICE'), mk('CROWN'), mk('EMERALD')],
      [mk('CROWN'), mk('ORB', 500), mk('HOURGLASS'), mk('SAPPHIRE'), mk('CROWN')],
      [mk('CROWN'), mk('TOPAZ'), mk('RUBY'), mk('CROWN'), mk('AMETHYST')],
      [mk('CHALICE'), mk('CROWN'), mk('EMERALD'), mk('RING'), mk('SAPPHIRE')],
      [mk('CROWN'), mk('HOURGLASS'), mk('ORB', 25), mk('TOPAZ'), mk('RUBY')],
    ];
  }

  if (trigger === 'MEGA_TUMBLE') {
    // Dual simultaneous 10+ Hourglass & 9+ Ruby clusters + x15 + x50 Orbs!
    return [
      [mk('HOURGLASS'), mk('RUBY'), mk('HOURGLASS'), mk('RUBY'), mk('TOPAZ')],
      [mk('RUBY'), mk('HOURGLASS'), mk('ORB', 15), mk('HOURGLASS'), mk('RUBY')],
      [mk('HOURGLASS'), mk('RUBY'), mk('HOURGLASS'), mk('CHALICE'), mk('RUBY')],
      [mk('RUBY'), mk('HOURGLASS'), mk('RING'), mk('HOURGLASS'), mk('ORB', 50)],
      [mk('HOURGLASS'), mk('RUBY'), mk('HOURGLASS'), mk('RUBY'), mk('AMETHYST')],
      [mk('EMERALD'), mk('HOURGLASS'), mk('RUBY'), mk('SAPPHIRE'), mk('CROWN')],
    ];
  }

  if (trigger === 'ECLIPSE_FREE_SPINS') {
    // 4 Solar Eclipse Scatters (triggers slow-mo anticipation on Reels 5-6!) + 9 Chalice win!
    return [
      [mk('SCATTER'), mk('CHALICE'), mk('RUBY'), mk('CHALICE'), mk('TOPAZ')],
      [mk('CHALICE'), mk('AMETHYST'), mk('SCATTER'), mk('SAPPHIRE'), mk('CHALICE')],
      [mk('EMERALD'), mk('CHALICE'), mk('RING'), mk('HOURGLASS'), mk('CHALICE')],
      [mk('CHALICE'), mk('SCATTER'), mk('TOPAZ'), mk('CHALICE'), mk('RUBY')],
      [mk('CHALICE'), mk('ORB', 10), mk('AMETHYST'), mk('CROWN'), mk('SAPPHIRE')],
      [mk('EMERALD'), mk('HOURGLASS'), mk('SCATTER'), mk('RING'), mk('TOPAZ')],
    ];
  }

  // SOLARIS_JACKPOT: 13 Imperial Crowns + x100 + x50 + x25 Orbs -> Astronomical Grand Win!
  return [
    [mk('CROWN'), mk('CROWN'), mk('ORB', 50), mk('CROWN'), mk('HOURGLASS')],
    [mk('CROWN'), mk('RUBY'), mk('CROWN'), mk('AMETHYST'), mk('CROWN')],
    [mk('CROWN'), mk('ORB', 100), mk('CROWN'), mk('CHALICE'), mk('SAPPHIRE')],
    [mk('CROWN'), mk('EMERALD'), mk('CROWN'), mk('CROWN'), mk('TOPAZ')],
    [mk('RING'), mk('CROWN'), mk('ORB', 25), mk('RUBY'), mk('CROWN')],
    [mk('HOURGLASS'), mk('CROWN'), mk('AMETHYST'), mk('CROWN'), mk('EMERALD')],
  ];
}

export function resolveSolarisSpinFromGrid(
  initialGridInput: SolarisGridMatrix,
  req: SolarisSpinRequest,
  rng: RngFn,
  seed: number,
): SolarisSpinOutcome {
  const baseBet = req.bet;
  const anteBet = Boolean(req.anteBet && !req.isFreeSpin);
  const effectiveCost = req.isFreeSpin ? 0 : getSolarisEffectiveBet(baseBet, anteBet);
  const globalBefore = req.isFreeSpin ? Math.max(0, req.globalMultiplierBefore ?? 0) : 0;

  const initialGrid = cloneSolarisGrid(initialGridInput);
  let currentGrid = cloneSolarisGrid(initialGridInput);
  const steps: SolarisTumbleStep[] = [];
  let rawTumbleWin = 0;

  for (let stepIdx = 0; stepIdx < SOLARIS_MAX_TUMBLES; stepIdx++) {
    const wins = evaluateSolarisPayAnywhere(currentGrid, baseBet);
    if (wins.length === 0) break;

    const stepWin = roundSolarisCurrency(wins.reduce((sum, w) => sum + w.payout, 0));
    rawTumbleWin = roundSolarisCurrency(rawTumbleWin + stepWin);

    const gridBefore = cloneSolarisGrid(currentGrid);
    const { nextGrid, removedPositions } = applySolarisTumble(
      currentGrid,
      wins,
      req.isFreeSpin,
      anteBet,
      rng,
    );

    steps.push({
      stepIndex: stepIdx,
      gridBefore,
      wins,
      removedPositions,
      stepWin,
      gridAfter: cloneSolarisGrid(nextGrid),
    });

    currentGrid = nextGrid;
  }

  // Evaluate Scatters on settled final board (Scatters never explode during tumbles)
  const scatterPositions = findSolarisScatters(currentGrid);
  const scatterCount = scatterPositions.length;
  let scatterPayout = 0;
  let freeSpinsAwarded = 0;

  if (req.isFreeSpin) {
    if (scatterCount >= SOLARIS_FS_RETRIGGER_SCATTERS) {
      freeSpinsAwarded = SOLARIS_FREE_SPINS_RETRIGGER_AWARD;
    }
  } else if (scatterCount >= SOLARIS_BASE_SCATTER_TRIGGER) {
    freeSpinsAwarded = SOLARIS_FREE_SPINS_AWARD;
    const scTiers = SOLARIS_PAYTABLE.SCATTER;
    const scMult = scatterCount >= 6 ? scTiers.high : scatterCount === 5 ? scTiers.mid : scTiers.low;
    scatterPayout = roundSolarisCurrency(baseBet * scMult);
  }

  // Evaluate Celestial Multiplier Orbs on settled final board (exact Gates of Olympus rules!)
  const orbsLanded = findSolarisOrbs(currentGrid);
  const spinOrbSum = orbsLanded.reduce((sum, o) => sum + o.value, 0);

  let globalAfter = globalBefore;
  let appliedMultiplier = 1;

  if (rawTumbleWin > 0) {
    if (req.isFreeSpin) {
      if (spinOrbSum > 0) {
        globalAfter = globalBefore + spinOrbSum;
        appliedMultiplier = globalAfter;
      } else {
        // In Gates of Olympus, existing Global Multiplier applies ONLY when a new Orb lands OR always?
        // Classic PG/Pragmatic player-friendly rule: when globalBefore > 0 & spinOrbSum > 0 -> applies globalAfter!
        appliedMultiplier = spinOrbSum > 0 ? globalAfter : 1;
      }
    } else {
      appliedMultiplier = spinOrbSum > 0 ? spinOrbSum : 1;
    }
  }

  const multipliedTumbleWin = roundSolarisCurrency(rawTumbleWin * appliedMultiplier);
  const totalWin = roundSolarisCurrency(multipliedTumbleWin + scatterPayout);

  return {
    spinId: `sol-${seed.toString(36)}-${Date.now().toString(36)}`,
    seed,
    bet: baseBet,
    effectiveCost,
    anteBet,
    isFreeSpin: req.isFreeSpin,
    initialGrid,
    steps,
    finalGrid: currentGrid,
    rawTumbleWin,
    scatterPayout,
    orbsLanded,
    spinOrbSum,
    globalMultiplierBefore: globalBefore,
    globalMultiplierAfter: globalAfter,
    appliedMultiplier,
    totalWin,
    scatterCount,
    scatterPositions,
    freeSpinsAwarded,
    winTier: classifySolarisWinTier(totalWin, baseBet),
  };
}

export function resolveSolarisSpinSync(req: SolarisSpinRequest): SolarisSpinOutcome {
  const seed = req.seed ?? createSolarisSeed();
  const rng = createSolarisMulberry32(seed);
  const initialGrid = req.salesTrigger
    ? buildDirectorGrid(req.salesTrigger)
    : generateSolarisGrid(req.isFreeSpin, Boolean(req.anteBet), rng);
  return resolveSolarisSpinFromGrid(initialGrid, req, rng, seed);
}
