import type {
  GridMatrix,
  GridPosition,
  SalesTriggerType,
  SpinOutcome,
  SpinRequest,
  SymbolId,
} from '../types';
import {
  createAutoSeed,
  createMulberry32,
  createRoundId,
  resolveNormalSpin,
  resolveSpinFromGrid,
  type RngFn,
} from './engine';
import { GRID_COLS, GRID_ROWS } from './paylines';

const REGULAR_SYMBOLS: readonly SymbolId[] = [
  'CROWN',
  'OWL',
  'SYNTH',
  'PRISM',
  'A',
  'K',
  'Q',
  'J',
];

interface FillerPools {
  readonly byCol: readonly SymbolId[][];
}

/**
 * Builds disjoint symbol pools across columns 0, 1, and 2 (and repeats pools 0/1 on cols 3/4)
 * excluding any active showcase symbols. Because col 0, col 1, and col 2 share zero symbols,
 * filler cells can never form accidental paylines before or after scripted cascades.
 */
function createDisjointFillers(exclude: readonly SymbolId[]): FillerPools {
  const excluded = new Set<SymbolId>([...exclude, 'WILD', 'SCATTER']);
  const available = REGULAR_SYMBOLS.filter((s) => !excluded.has(s));

  if (available.length < 3) {
    throw new Error(
      `Sales trigger template requires at least 3 disjoint filler symbols; excluded=${exclude.join(',')}`,
    );
  }

  const p0: SymbolId[] = [];
  const p1: SymbolId[] = [];
  const p2: SymbolId[] = [];

  for (let i = 0; i < available.length; i++) {
    if (i % 3 === 0) p0.push(available[i]);
    else if (i % 3 === 1) p1.push(available[i]);
    else p2.push(available[i]);
  }

  return {
    byCol: [p0, p1, p2, p0, p1],
  };
}

function pickFrom<T>(list: readonly T[], rng: RngFn): T {
  return list[Math.floor(rng() * list.length)];
}

/** Creates a 5x3 grid guaranteed to contain zero payline wins. */
function createDeadFillerGrid(fillers: FillerPools, rng: RngFn): GridMatrix {
  const grid: GridMatrix = [];
  for (let col = 0; col < GRID_COLS; col++) {
    const column: SymbolId[] = [];
    for (let row = 0; row < GRID_ROWS; row++) {
      column.push(pickFrom(fillers.byCol[col], rng));
    }
    grid.push(column);
  }
  return grid;
}

/** Creates safe post-script filler refills so cascades terminate cleanly after scripted drops. */
function createFillerRefillQueues(
  fillers: FillerPools,
  rng: RngFn,
  depth: number = 8,
): SymbolId[][] {
  const queues: SymbolId[][] = [];
  for (let col = 0; col < GRID_COLS; col++) {
    const q: SymbolId[] = [];
    for (let i = 0; i < depth; i++) {
      q.push(pickFrom(fillers.byCol[col], rng));
    }
    queues.push(q);
  }
  return queues;
}

interface HorizontalStepSpec {
  readonly symbol: SymbolId;
  readonly count: 3 | 4 | 5;
  /** Row used on initial step (0, 1, or 2). Subsequent queued steps always drop into row 0. */
  readonly row?: 0 | 1 | 2;
}

/**
 * Compiles a sequence of horizontal line wins into an authentic initialGrid + refillQueues
 * that execute through the real Cascading Tumble engine.
 * - Step 0 lands on `steps[0].row` (default 1 = center horizontal, lineIndex 0).
 * - Each subsequent step drops cleanly into row 0 (lineIndex 1 = top horizontal) right after
 *   the preceding step clears, escalating the Drop Multiplier naturally.
 */
function buildHorizontalCascadePlan(
  steps: readonly HorizontalStepSpec[],
  rng: RngFn,
): { initialGrid: GridMatrix; refillQueues: SymbolId[][] } {
  const activeSymbols = steps.map((s) => s.symbol);
  const fillers = createDisjointFillers(activeSymbols);
  const initialGrid = createDeadFillerGrid(fillers, rng);
  const trailingFillers = createFillerRefillQueues(fillers, rng, 10);

  // Place step 0 horizontally across columns 0..count-1.
  const first = steps[0];
  const firstRow = first.row ?? 1;
  for (let col = 0; col < first.count; col++) {
    initialGrid[col][firstRow] = first.symbol;
  }

  // Build per-column queues for steps 1..N-1.
  // Because each step clears 1 cell per winning column, queueing step[k].symbol in cols 0..count-1
  // drops it directly into row 0 on step k!
  const refillQueues: SymbolId[][] = Array.from({ length: GRID_COLS }, () => []);

  for (let stepIdx = 1; stepIdx < steps.length; stepIdx++) {
    const spec = steps[stepIdx];
    const prevCount = steps[stepIdx - 1].count;

    // Ensure every column needed for stepIdx was cleared in stepIdx - 1, OR pre-stage in row 0
    // for any extra columns beyond prevCount (if spec.count > prevCount).
    for (let col = 0; col < spec.count; col++) {
      if (col < prevCount) {
        refillQueues[col].push(spec.symbol);
      } else {
        // Pre-stage on row 0 since this column did not clear in the previous step.
        initialGrid[col][0] = spec.symbol;
      }
    }
  }

  // Append disjoint fillers so the cascade cycle stops cleanly after the final scripted step.
  for (let col = 0; col < GRID_COLS; col++) {
    refillQueues[col].push(...trailingFillers[col]);
  }

  return { initialGrid, refillQueues };
}

function buildComboCascadeOutcome(
  req: SpinRequest,
  rng: RngFn,
  roundId: string,
): SpinOutcome {
  // Choose between 2-step and 3-step lively cascade choreography.
  const variants: readonly (readonly HorizontalStepSpec[])[] = [
    [
      { symbol: 'J', count: 3, row: 2 },
      { symbol: 'Q', count: 3 },
      { symbol: 'A', count: 3 },
    ],
    [
      { symbol: 'K', count: 3, row: 1 },
      { symbol: 'A', count: 3 },
      { symbol: 'PRISM', count: 3 },
    ],
    [
      { symbol: 'Q', count: 4, row: 2 },
      { symbol: 'K', count: 3 },
    ],
  ];

  const chosen = pickFrom(variants, rng);
  const { initialGrid, refillQueues } = buildHorizontalCascadePlan(chosen, rng);

  return resolveSpinFromGrid({
    bet: req.bet,
    isFreeSpin: req.isFreeSpin,
    currentHype: req.currentHype,
    initialGrid,
    refillQueues,
    suppressEncore: true,
    rng,
    roundId,
  });
}

function buildBigWinOutcome(
  req: SpinRequest,
  rng: RngFn,
  roundId: string,
): SpinOutcome {
  // Calibrated strictly inside [5x, 12x] total bet for both Base (x1,x2,x3) and Free Spins (x2,x4,x6).
  const baseVariants: readonly (readonly HorizontalStepSpec[])[] = [
    // 5x SYNTH (4.4x) + 3x OWL @ x2 (0.96x) = 5.36x
    [
      { symbol: 'SYNTH', count: 5, row: 1 },
      { symbol: 'OWL', count: 3 },
    ],
    // 5x OWL (6.0x) + 3x CROWN @ x2 (1.20x) = 7.20x
    [
      { symbol: 'OWL', count: 5, row: 1 },
      { symbol: 'CROWN', count: 3 },
    ],
    // 5x CROWN (8.0x) + 3x SYNTH @ x2 (0.80x) = 8.80x
    [
      { symbol: 'CROWN', count: 5, row: 1 },
      { symbol: 'SYNTH', count: 3 },
    ],
  ];

  const freeSpinVariants: readonly (readonly HorizontalStepSpec[])[] = [
    // 4x SYNTH @ x2 (2.4x) + 4x PRISM @ x4 (4.0x) = 6.40x
    [
      { symbol: 'SYNTH', count: 4, row: 1 },
      { symbol: 'PRISM', count: 4 },
    ],
    // 5x PRISM @ x2 (6.4x) + 3x A @ x4 (0.64x) = 7.04x
    [
      { symbol: 'PRISM', count: 5, row: 1 },
      { symbol: 'A', count: 3 },
    ],
  ];

  const chosen = pickFrom(req.isFreeSpin ? freeSpinVariants : baseVariants, rng);
  const { initialGrid, refillQueues } = buildHorizontalCascadePlan(chosen, rng);

  return resolveSpinFromGrid({
    bet: req.bet,
    isFreeSpin: req.isFreeSpin,
    currentHype: req.currentHype,
    initialGrid,
    refillQueues,
    suppressEncore: true,
    rng,
    roundId,
  });
}

function buildMegaWinOutcome(
  req: SpinRequest,
  rng: RngFn,
  roundId: string,
): SpinOutcome {
  // Calibrated strictly inside [15x, 30x] total bet for both Base and Free Spins.
  const baseVariants: readonly (readonly HorizontalStepSpec[])[] = [
    // 5x CROWN (8.0x) + 5x OWL @ x2 (12.0x) = 20.0x
    [
      { symbol: 'CROWN', count: 5, row: 1 },
      { symbol: 'OWL', count: 5 },
    ],
    // 5x OWL (6.0x) + 5x CROWN @ x2 (16.0x) = 22.0x
    [
      { symbol: 'OWL', count: 5, row: 1 },
      { symbol: 'CROWN', count: 5 },
    ],
    // 5x CROWN (8.0x) + 5x SYNTH @ x2 (8.8x) + 4x PRISM @ x3 (3.0x) = 19.8x
    [
      { symbol: 'CROWN', count: 5, row: 1 },
      { symbol: 'SYNTH', count: 5 },
      { symbol: 'PRISM', count: 4 },
    ],
  ];

  const freeSpinVariants: readonly (readonly HorizontalStepSpec[])[] = [
    // 5x CROWN @ x2 (16.0x) + 3x OWL @ x4 (1.92x) = 17.92x
    [
      { symbol: 'CROWN', count: 5, row: 1 },
      { symbol: 'OWL', count: 3 },
    ],
    // 5x OWL @ x2 (12.0x) + 4x CROWN @ x4 (8.8x) = 20.80x
    [
      { symbol: 'OWL', count: 5, row: 1 },
      { symbol: 'CROWN', count: 4 },
    ],
  ];

  const chosen = pickFrom(req.isFreeSpin ? freeSpinVariants : baseVariants, rng);
  const { initialGrid, refillQueues } = buildHorizontalCascadePlan(chosen, rng);

  return resolveSpinFromGrid({
    bet: req.bet,
    isFreeSpin: req.isFreeSpin,
    currentHype: req.currentHype,
    initialGrid,
    refillQueues,
    suppressEncore: true,
    rng,
    roundId,
  });
}

function buildEuphoriaJackpotOutcome(
  req: SpinRequest,
  rng: RngFn,
  roundId: string,
): SpinOutcome {
  // Guaranteed 40x+ EUPHORIA jackpot with 5-of-a-kind top symbols (CROWN / WILD) + cascade.
  // Placing WILD on the final step avoids multi-row spillover before earlier queued steps land.
  const variants: readonly (readonly HorizontalStepSpec[])[] = [
    // 5x CROWN (10x base / 20x FS) + 5x CROWN @ x2 (20x / 40x) + 5x WILD @ x3 (42x+ / 84x+) = 72x+ base
    [
      { symbol: 'CROWN', count: 5, row: 1 },
      { symbol: 'CROWN', count: 5 },
      { symbol: 'WILD', count: 5 },
    ],
    // 5x OWL (7.2x base / 14.4x FS) + 5x CROWN @ x2 (20x / 40x) + 5x WILD @ x3 (42x+ / 84x+) = 69.2x+ base
    [
      { symbol: 'OWL', count: 5, row: 1 },
      { symbol: 'CROWN', count: 5 },
      { symbol: 'WILD', count: 5 },
    ],
  ];

  const chosen = pickFrom(variants, rng);
  const { initialGrid, refillQueues } = buildHorizontalCascadePlan(chosen, rng);

  return resolveSpinFromGrid({
    bet: req.bet,
    isFreeSpin: req.isFreeSpin,
    currentHype: req.currentHype,
    initialGrid,
    refillQueues,
    suppressEncore: true,
    rng,
    roundId,
  });
}

function buildFreeSpinsTriggerOutcome(
  req: SpinRequest,
  rng: RngFn,
  roundId: string,
): SpinOutcome {
  // Guarantee 3 or 4 Golden Mainstage Vinyl Scatters on distinct columns + an optional crisp combo line.
  const fillers = createDisjointFillers(['SYNTH']);
  const initialGrid = createDeadFillerGrid(fillers, rng);
  const refillQueues = createFillerRefillQueues(fillers, rng, 6);

  const scatterLayouts: readonly GridPosition[][] = [
    [
      { col: 0, row: 0 },
      { col: 2, row: 1 },
      { col: 4, row: 2 },
    ],
    [
      { col: 0, row: 2 },
      { col: 2, row: 0 },
      { col: 4, row: 1 },
    ],
    [
      { col: 0, row: 0 },
      { col: 1, row: 2 },
      { col: 3, row: 1 },
      { col: 4, row: 0 },
    ],
  ];

  const layout = pickFrom(scatterLayouts, rng);
  for (let i = 0; i < layout.length; i++) {
    const pos = layout[i];
    initialGrid[pos.col][pos.row] = 'SCATTER';
  }

  return resolveSpinFromGrid({
    bet: req.bet,
    isFreeSpin: req.isFreeSpin,
    currentHype: req.currentHype,
    initialGrid,
    refillQueues,
    suppressEncore: true,
    rng,
    roundId,
  });
}

function buildHypeFeverOutcome(
  req: SpinRequest,
  rng: RngFn,
  roundId: string,
): SpinOutcome {
  // Stage a dramatic near-miss board, fire Encore Laser Strike transforming 3 cells into WILD,
  // connect a 5-of-a-kind CROWN payline, and follow up with a cascading SYNTH win!
  const fillers = createDisjointFillers(['CROWN', 'SYNTH']);
  const initialGrid = createDeadFillerGrid(fillers, rng);
  const refillQueues = createFillerRefillQueues(fillers, rng, 8);

  // Near-miss CROWN setup along row 1 (missing cols 1 and 2 — no initial win).
  initialGrid[0][1] = 'CROWN';
  initialGrid[3][1] = 'CROWN';
  initialGrid[4][1] = 'CROWN';

  // Queue a crisp follow-up 3x SYNTH cascade on row 0 after the Encore-powered CROWN win clears.
  refillQueues[0].unshift('SYNTH');
  refillQueues[1].unshift('SYNTH');
  refillQueues[2].unshift('SYNTH');

  const encoreTargets: GridPosition[] = [
    { col: 1, row: 1 },
    { col: 2, row: 1 },
    { col: 2, row: 2 },
  ];

  return resolveSpinFromGrid({
    bet: req.bet,
    isFreeSpin: req.isFreeSpin,
    currentHype: req.currentHype,
    initialGrid,
    refillQueues,
    forceEncoreStrike: true,
    forcedEncorePositions: encoreTargets,
    rng,
    roundId,
  });
}

/**
 * Generates a deterministic, mathematically authentic outcome for any Sales Director Panel
 * showcase trigger. Every generated outcome runs through the exact same payline, cascade,
 * multiplier, and scatter engine used in standard gameplay.
 */
export function resolveSalesTriggerSpin(
  req: SpinRequest,
  trigger: Exclude<SalesTriggerType, 'NORMAL'>,
): SpinOutcome {
  if (!Number.isFinite(req.bet) || req.bet <= 0) {
    throw new RangeError(`Invalid bet amount: ${req.bet}`);
  }

  const seed = req.seed !== undefined ? req.seed >>> 0 : createAutoSeed();
  const rng = createMulberry32(seed);
  const roundId = createRoundId(seed);

  switch (trigger) {
    case 'COMBO_CASCADE':
      return buildComboCascadeOutcome(req, rng, roundId);
    case 'BIG_WIN':
      return buildBigWinOutcome(req, rng, roundId);
    case 'MEGA_WIN':
      return buildMegaWinOutcome(req, rng, roundId);
    case 'EUPHORIA_JACKPOT':
      return buildEuphoriaJackpotOutcome(req, rng, roundId);
    case 'FREE_SPINS':
      return buildFreeSpinsTriggerOutcome(req, rng, roundId);
    case 'HYPE_FEVER':
      return buildHypeFeverOutcome(req, rng, roundId);
  }
}

/**
 * Unified synchronous spin entry point handling both standard RNG spins and
 * Sales Director Panel deterministic showcase triggers.
 */
export function resolveSpinSync(req: SpinRequest): SpinOutcome {
  if (req.forceTrigger && req.forceTrigger !== 'NORMAL') {
    return resolveSalesTriggerSpin(req, req.forceTrigger);
  }
  return resolveNormalSpin(req);
}
