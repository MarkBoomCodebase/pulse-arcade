import type {
  DriftGridMatrix,
  DriftSalesTrigger,
  DriftSpinOutcome,
  DriftSpinRequest,
  DriftSymbolId,
} from '../types';
import {
  createDriftAutoSeed,
  createDriftMulberry32,
  createDriftRoundId,
  resolveDriftSpinFromGrid,
  resolveNormalDriftSpin,
  type DriftRngFn,
} from './engine';
import {
  DRIFT_GRID_COLS,
  DRIFT_GRID_ROWS,
  type DriftGridPosition,
} from './paylines';
import { getGearMultiplier } from './paytable';

const DRIFT_REGULAR_SYMBOLS: readonly DriftSymbolId[] = [
  'TURBO',
  'RIM',
  'ENGINE',
  'HELMET',
  'GT',
  'RS',
  'V8',
  'S1',
];

interface DriftFillerPools {
  readonly byCol: readonly DriftSymbolId[][];
}

/**
 * Builds disjoint symbol pools across columns 0, 1, and 2 (repeating pools 0/1 on cols 3/4)
 * excluding active showcase symbols so filler cells never form accidental Drift Beams.
 */
function createDisjointDriftFillers(
  exclude: readonly DriftSymbolId[],
): DriftFillerPools {
  const excluded = new Set<DriftSymbolId>([...exclude, 'NOS', 'APEX']);
  const available = DRIFT_REGULAR_SYMBOLS.filter((s) => !excluded.has(s));

  if (available.length < 3) {
    throw new Error(
      `Neon Drift trigger template requires at least 3 disjoint filler symbols; excluded=${exclude.join(',')}`,
    );
  }

  const p0: DriftSymbolId[] = [];
  const p1: DriftSymbolId[] = [];
  const p2: DriftSymbolId[] = [];

  for (let i = 0; i < available.length; i++) {
    if (i % 3 === 0) p0.push(available[i]);
    else if (i % 3 === 1) p1.push(available[i]);
    else p2.push(available[i]);
  }

  return {
    byCol: [p0, p1, p2, p0, p1],
  };
}

function pickFrom<T>(list: readonly T[], rng: DriftRngFn): T {
  return list[Math.floor(rng() * list.length)];
}

function createDeadDriftGrid(
  fillers: DriftFillerPools,
  rng: DriftRngFn,
): DriftGridMatrix {
  const grid: DriftGridMatrix = [];
  for (let col = 0; col < DRIFT_GRID_COLS; col++) {
    const column: DriftSymbolId[] = [];
    for (let row = 0; row < DRIFT_GRID_ROWS; row++) {
      column.push(pickFrom(fillers.byCol[col], rng));
    }
    grid.push(column);
  }
  return grid;
}

function createDriftFillerRefillQueues(
  fillers: DriftFillerPools,
  rng: DriftRngFn,
  depth: number = 10,
): DriftSymbolId[][] {
  const queues: DriftSymbolId[][] = [];
  for (let col = 0; col < DRIFT_GRID_COLS; col++) {
    const q: DriftSymbolId[] = [];
    for (let i = 0; i < depth; i++) {
      q.push(pickFrom(fillers.byCol[col], rng));
    }
    queues.push(q);
  }
  return queues;
}

interface DriftHorizontalStepSpec {
  readonly symbol: DriftSymbolId;
  readonly count: 3 | 4 | 5;
  /** Row used on step 0 (0..3). Subsequent queued steps always land cleanly into row 0. */
  readonly row?: 0 | 1 | 2 | 3;
}

/**
 * Compiles a clean multi-step horizontal Gear-Shift Cascade into an authentic initialGrid
 * and refillQueues processed by the real 5x4 engine.
 */
function buildDriftHorizontalCascadePlan(
  steps: readonly DriftHorizontalStepSpec[],
  rng: DriftRngFn,
): { initialGrid: DriftGridMatrix; refillQueues: DriftSymbolId[][] } {
  const activeSymbols = steps.map((s) => s.symbol);
  const fillers = createDisjointDriftFillers(activeSymbols);
  const initialGrid = createDeadDriftGrid(fillers, rng);
  const trailingFillers = createDriftFillerRefillQueues(fillers, rng, 12);

  const first = steps[0];
  const firstRow = first.row ?? 1;
  for (let col = 0; col < first.count; col++) {
    initialGrid[col][firstRow] = first.symbol;
  }

  const refillQueues: DriftSymbolId[][] = Array.from(
    { length: DRIFT_GRID_COLS },
    () => [],
  );

  for (let stepIdx = 1; stepIdx < steps.length; stepIdx++) {
    const spec = steps[stepIdx];
    const prevCount = steps[stepIdx - 1].count;

    for (let col = 0; col < spec.count; col++) {
      if (col < prevCount) {
        refillQueues[col].push(spec.symbol);
      } else {
        initialGrid[col][0] = spec.symbol;
      }
    }
  }

  for (let col = 0; col < DRIFT_GRID_COLS; col++) {
    refillQueues[col].push(...trailingFillers[col]);
  }

  return { initialGrid, refillQueues };
}

function buildTandemSyncOutcome(
  req: DriftSpinRequest,
  rng: DriftRngFn,
  roundId: string,
): DriftSpinOutcome {
  // Guarantee two adjacent columns [0, 1] or [1, 2] land 100% identical 4-row stacks AND score
  // an exciting multi-step Tandem Drift Cascade!
  const usePair01 = rng() < 0.6;
  const syncedCols: [number, number] = usePair01 ? [0, 1] : [1, 2];

  const fillers = createDisjointDriftFillers(['TURBO', 'RIM', 'ENGINE']);
  const initialGrid = createDeadDriftGrid(fillers, rng);
  const refillQueues = createDriftFillerRefillQueues(fillers, rng, 10);

  if (usePair01) {
    // Synced pair [0, 1]: identical 4-row stack on cols 0 & 1
    const stack: DriftSymbolId[] = ['GT', 'TURBO', 'RIM', 'RS'];
    initialGrid[0] = [...stack];
    initialGrid[1] = [...stack];
    // Col 2 & 3 connect TURBO on row 1 (4x TURBO) while remaining rows hold non-matching fillers
    initialGrid[2] = ['V8', 'TURBO', 'S1', 'HELMET'];
    initialGrid[3] = ['S1', 'TURBO', 'V8', 'HELMET'];
    initialGrid[4] = ['HELMET', 'V8', 'S1', 'V8'];
  } else {
    // Synced pair [1, 2]: identical 4-row stack on cols 1 & 2, connected from col 0!
    const stack: DriftSymbolId[] = ['GT', 'TURBO', 'V8', 'RS'];
    initialGrid[0] = ['S1', 'TURBO', 'HELMET', 'S1'];
    initialGrid[1] = [...stack];
    initialGrid[2] = [...stack];
    initialGrid[3] = ['HELMET', 'TURBO', 'S1', 'HELMET'];
    initialGrid[4] = ['S1', 'HELMET', 'S1', 'HELMET'];
  }

  // Queue a crisp 2nd cascade step (4x ENGINE on row 0) right after the 4x TURBO clears.
  refillQueues[0].unshift('ENGINE');
  refillQueues[1].unshift('ENGINE');
  refillQueues[2].unshift('ENGINE');
  refillQueues[3].unshift('ENGINE');

  return resolveDriftSpinFromGrid({
    bet: req.bet,
    isFreeSpin: req.isFreeSpin,
    currentNitro: req.currentNitro,
    currentGearIndex: req.currentGearIndex,
    initialGrid,
    syncedCols,
    refillQueues,
    suppressSlipstream: true,
    rng,
    roundId,
  });
}

function buildSlipstreamWildOutcome(
  req: DriftSpinRequest,
  rng: DriftRngFn,
  roundId: string,
): DriftSpinOutcome {
  // Showcase a dramatic mid-win Slipstream Expanding NOS Wild pillar on center reel (col 1 or 2)
  // that blasts vertically across all 4 rows and lights up multiple Drift Beams + follow-up cascade!
  const targetCol = rng() < 0.5 ? 2 : 1;
  const fillers = createDisjointDriftFillers(['TURBO', 'RIM', 'ENGINE']);
  const initialGrid = createDeadDriftGrid(fillers, rng);
  const refillQueues = createDriftFillerRefillQueues(fillers, rng, 10);

  // Place TURBO across row 1 with a NOS Wild on (targetCol, 1) to ignite vertical expansion!
  initialGrid[0][1] = 'TURBO';
  initialGrid[1][1] = targetCol === 1 ? 'NOS' : 'TURBO';
  initialGrid[2][1] = targetCol === 2 ? 'NOS' : 'TURBO';
  initialGrid[3][1] = 'TURBO';
  initialGrid[4][1] = 'TURBO';

  // Stage RIM on row 2 and ENGINE on row 0 so the vertical 4-row NOS pillar immediately supercharges them!
  initialGrid[0][2] = 'RIM';
  initialGrid[1][2] = targetCol === 1 ? 'GT' : 'RIM';
  initialGrid[2][2] = targetCol === 2 ? 'RS' : 'RIM';
  initialGrid[3][2] = 'RIM';

  initialGrid[0][0] = 'ENGINE';
  initialGrid[1][0] = targetCol === 1 ? 'V8' : 'ENGINE';
  initialGrid[2][0] = targetCol === 2 ? 'S1' : 'ENGINE';
  initialGrid[3][0] = 'ENGINE';

  return resolveDriftSpinFromGrid({
    bet: req.bet,
    isFreeSpin: req.isFreeSpin,
    currentNitro: req.currentNitro,
    currentGearIndex: req.currentGearIndex,
    initialGrid,
    syncedCols: null,
    refillQueues,
    rng,
    roundId,
  });
}

function buildTurboWinOutcome(
  req: DriftSpinRequest,
  rng: DriftRngFn,
  roundId: string,
): DriftSpinOutcome {
  // Calibrated strictly inside [5x, 14x] total bet (TURBO_WIN tier) at ANY starting gear!
  const startGear = req.isFreeSpin ? req.currentGearIndex : 0;
  const startMult = getGearMultiplier(startGear, req.isFreeSpin);

  let chosen: readonly DriftHorizontalStepSpec[];
  if (startMult === 1) {
    const variants: readonly (readonly DriftHorizontalStepSpec[])[] = [
      // 5x TURBO (7.0x) + 3x RIM @ x2 (0.9x) = 7.9x
      [
        { symbol: 'TURBO', count: 5, row: 1 },
        { symbol: 'RIM', count: 3 },
      ],
      // 5x RIM (5.0x) + 4x TURBO @ x2 (4.0x) = 9.0x
      [
        { symbol: 'RIM', count: 5, row: 1 },
        { symbol: 'TURBO', count: 4 },
      ],
      // 5x TURBO (7.0x) + 4x ENGINE @ x2 (2.2x) + 3x HELMET @ x4 (1.0x) = 10.2x
      [
        { symbol: 'TURBO', count: 5, row: 1 },
        { symbol: 'ENGINE', count: 4 },
        { symbol: 'HELMET', count: 3 },
      ],
    ];
    chosen = pickFrom(variants, rng);
  } else if (startMult === 2) {
    // 5x ENGINE @ x2 (7.5x) + 3x GT @ x4 (0.6x) = 8.1x
    chosen = [
      { symbol: 'ENGINE', count: 5, row: 1 },
      { symbol: 'GT', count: 3 },
    ];
  } else if (startMult === 4) {
    // 5x GT @ x4 (5.6x) + 3x RS @ x8 (0.8x) = 6.4x
    chosen = [
      { symbol: 'GT', count: 5, row: 1 },
      { symbol: 'RS', count: 3 },
    ];
  } else if (startMult === 8) {
    // 5x V8 @ x8 (7.2x)
    chosen = [{ symbol: 'V8', count: 5, row: 1 }];
  } else if (startMult === 15) {
    // 4x GT @ x15 (6.75x)
    chosen = [{ symbol: 'GT', count: 4, row: 1 }];
  } else if (startMult === 25) {
    // 4x V8 @ x25 (7.5x)
    chosen = [{ symbol: 'V8', count: 4, row: 1 }];
  } else {
    // x50 NITRO gear: 3x GT @ x50 (7.5x)
    chosen = [{ symbol: 'GT', count: 3, row: 1 }];
  }

  const { initialGrid, refillQueues } = buildDriftHorizontalCascadePlan(
    chosen,
    rng,
  );

  return resolveDriftSpinFromGrid({
    bet: req.bet,
    isFreeSpin: req.isFreeSpin,
    currentNitro: req.currentNitro,
    currentGearIndex: req.currentGearIndex,
    initialGrid,
    syncedCols: null,
    refillQueues,
    suppressSlipstream: true,
    rng,
    roundId,
  });
}

function buildSuperDriftOutcome(
  req: DriftSpinRequest,
  rng: DriftRngFn,
  roundId: string,
): DriftSpinOutcome {
  // Calibrated strictly inside [15x, 34x] total bet (SUPER_DRIFT tier) at ANY starting gear!
  const startGear = req.isFreeSpin ? req.currentGearIndex : 0;
  const startMult = getGearMultiplier(startGear, req.isFreeSpin);

  let chosen: readonly DriftHorizontalStepSpec[];
  if (startMult === 1) {
    const variants: readonly (readonly DriftHorizontalStepSpec[])[] = [
      // 5x TURBO (7.0x) + 5x TURBO @ x2 (14.0x) = 21.0x
      [
        { symbol: 'TURBO', count: 5, row: 1 },
        { symbol: 'TURBO', count: 5 },
      ],
      // 5x RIM (5.0x) + 5x RIM @ x2 (10.0x) + 4x ENGINE @ x4 (4.4x) = 19.4x
      [
        { symbol: 'RIM', count: 5, row: 1 },
        { symbol: 'RIM', count: 5 },
        { symbol: 'ENGINE', count: 4 },
      ],
      // 5x TURBO (7.0x) + 5x ENGINE @ x2 (7.5x) + 5x HELMET @ x4 (11.0x) = 25.5x
      [
        { symbol: 'TURBO', count: 5, row: 1 },
        { symbol: 'ENGINE', count: 5 },
        { symbol: 'HELMET', count: 5 },
      ],
    ];
    chosen = pickFrom(variants, rng);
  } else if (startMult === 2) {
    // 5x TURBO @ x2 (14.0x) + 4x RIM @ x4 (6.0x) = 20.0x
    chosen = [
      { symbol: 'TURBO', count: 5, row: 1 },
      { symbol: 'RIM', count: 4 },
    ];
  } else if (startMult === 4) {
    // 5x RIM @ x4 (20.0x) + 3x GT @ x8 (1.2x) = 21.2x
    chosen = [
      { symbol: 'RIM', count: 5, row: 1 },
      { symbol: 'GT', count: 3 },
    ];
  } else if (startMult === 8) {
    // 5x HELMET @ x8 (22.0x)
    chosen = [{ symbol: 'HELMET', count: 5, row: 1 }];
  } else if (startMult === 15) {
    // 5x GT @ x15 (21.0x)
    chosen = [{ symbol: 'GT', count: 5, row: 1 }];
  } else if (startMult === 25) {
    // 5x V8 @ x25 (22.5x)
    chosen = [{ symbol: 'V8', count: 5, row: 1 }];
  } else {
    // x50 NITRO gear: 4x RS @ x50 (17.5x)
    chosen = [{ symbol: 'RS', count: 4, row: 1 }];
  }

  const { initialGrid, refillQueues } = buildDriftHorizontalCascadePlan(
    chosen,
    rng,
  );

  return resolveDriftSpinFromGrid({
    bet: req.bet,
    isFreeSpin: req.isFreeSpin,
    currentNitro: req.currentNitro,
    currentGearIndex: req.currentGearIndex,
    initialGrid,
    syncedCols: null,
    refillQueues,
    suppressSlipstream: true,
    rng,
    roundId,
  });
}

function buildApexOverdriveOutcome(
  req: DriftSpinRequest,
  rng: DriftRngFn,
  roundId: string,
): DriftSpinOutcome {
  // Guaranteed 38x+ APEX_OVERDRIVE jackpot climbing aggressively through high gears (4TH/5TH/NITRO)!
  const variants: readonly (readonly DriftHorizontalStepSpec[])[] = [
    // 4-step overdrive: 5x RIM (5x) + 5x TURBO @ x2 (14x) + 5x ENGINE @ x4 (15x) + 5x TURBO @ x8 (56x) = 90x base!
    [
      { symbol: 'RIM', count: 5, row: 1 },
      { symbol: 'TURBO', count: 5 },
      { symbol: 'ENGINE', count: 5 },
      { symbol: 'TURBO', count: 5 },
    ],
    // 5-step redline climb: HELMET (2.75x) + ENGINE @ x2 (7.5x) + RIM @ x4 (20x) + TURBO4 @ x8 (16x) + TURBO5 @ x15 (105x) = 151.25x base!
    [
      { symbol: 'HELMET', count: 5, row: 1 },
      { symbol: 'ENGINE', count: 5 },
      { symbol: 'RIM', count: 5 },
      { symbol: 'TURBO', count: 4 },
      { symbol: 'TURBO', count: 5 },
    ],
  ];

  const chosen = pickFrom(variants, rng);
  const { initialGrid, refillQueues } = buildDriftHorizontalCascadePlan(
    chosen,
    rng,
  );

  return resolveDriftSpinFromGrid({
    bet: req.bet,
    isFreeSpin: req.isFreeSpin,
    currentNitro: req.currentNitro,
    currentGearIndex: req.currentGearIndex,
    initialGrid,
    syncedCols: null,
    refillQueues,
    suppressSlipstream: true,
    rng,
    roundId,
  });
}

function buildApexFreeSpinsOutcome(
  req: DriftSpinRequest,
  rng: DriftRngFn,
  roundId: string,
): DriftSpinOutcome {
  // Guarantee 3 or 4 APEX Gate Scatters across distinct columns launching 10 Apex Free Spins!
  const fillers = createDisjointDriftFillers(['TURBO']);
  const initialGrid = createDeadDriftGrid(fillers, rng);
  const refillQueues = createDriftFillerRefillQueues(fillers, rng, 6);

  const scatterLayouts: readonly DriftGridPosition[][] = [
    [
      { col: 0, row: 1 },
      { col: 2, row: 2 },
      { col: 4, row: 0 },
    ],
    [
      { col: 0, row: 3 },
      { col: 2, row: 0 },
      { col: 4, row: 2 },
    ],
    [
      { col: 0, row: 0 },
      { col: 1, row: 3 },
      { col: 3, row: 1 },
      { col: 4, row: 2 },
    ],
  ];

  const layout = pickFrom(scatterLayouts, rng);
  for (let i = 0; i < layout.length; i++) {
    const pos = layout[i];
    initialGrid[pos.col][pos.row] = 'APEX';
  }

  return resolveDriftSpinFromGrid({
    bet: req.bet,
    isFreeSpin: req.isFreeSpin,
    currentNitro: req.currentNitro,
    currentGearIndex: req.currentGearIndex,
    initialGrid,
    syncedCols: null,
    refillQueues,
    suppressSlipstream: true,
    rng,
    roundId,
  });
}

/**
 * Generates deterministic, mathematically authentic outcomes for every NEON DRIFT TURBO
 * Sales Director Panel trigger using the real 5x4 Gear-Shift & Slipstream engine.
 */
export function resolveDriftSalesTriggerSpin(
  req: DriftSpinRequest,
  trigger: Exclude<DriftSalesTrigger, 'NORMAL'>,
): DriftSpinOutcome {
  if (!Number.isFinite(req.bet) || req.bet <= 0) {
    throw new RangeError(`Invalid Neon Drift bet amount: ${req.bet}`);
  }

  const seed = req.seed !== undefined ? req.seed >>> 0 : createDriftAutoSeed();
  const rng = createDriftMulberry32(seed);
  const roundId = createDriftRoundId(seed);

  switch (trigger) {
    case 'TANDEM_SYNC':
      return buildTandemSyncOutcome(req, rng, roundId);
    case 'SLIPSTREAM_WILD':
      return buildSlipstreamWildOutcome(req, rng, roundId);
    case 'TURBO_WIN':
      return buildTurboWinOutcome(req, rng, roundId);
    case 'SUPER_DRIFT':
      return buildSuperDriftOutcome(req, rng, roundId);
    case 'APEX_OVERDRIVE':
      return buildApexOverdriveOutcome(req, rng, roundId);
    case 'APEX_FREE_SPINS':
      return buildApexFreeSpinsOutcome(req, rng, roundId);
  }
}

/**
 * Unified synchronous spin entry point handling both standard RNG spins and
 * Sales Director Panel deterministic showcase triggers for NEON DRIFT TURBO.
 */
export function resolveDriftSpinSync(req: DriftSpinRequest): DriftSpinOutcome {
  if (req.forceTrigger && req.forceTrigger !== 'NORMAL') {
    return resolveDriftSalesTriggerSpin(req, req.forceTrigger);
  }
  return resolveNormalDriftSpin(req);
}
