/**
 * Shared TypeScript contracts for TRIPLE ROCKET FORTUNE (PLS-011)
 * — 5x3 · 25 Paylines · 3-Rocket Perceived-Growth Random Trigger (TRIPLE POP!)
 *   & Manual Hold & Win with Grand Firework Wheel (ADR-0006).
 */

export type RocketId = 'purple' | 'red' | 'green';

/**
 * Visual pyrotechnic escalation stage above the reels (NO raw numeric X/Y progress counters!):
 * - 1 = Lit Fuse
 * - 2 = Blazing Cluster
 * - 3 = Sparkling Overdrive
 */
export type RocketStage = 1 | 2 | 3;

export type RocketSymbolId =
  | 'WILD'
  | 'DRUM'
  | 'FROG'
  | 'FAN'
  | 'ENVELOPE'
  | 'A'
  | 'K'
  | 'Q'
  | 'J'
  | 'ROCKET_PURPLE'
  | 'ROCKET_RED'
  | 'ROCKET_GREEN'
  | 'WHEEL';

/** 5 columns x 3 rows: grid[col][row], col 0..4, row 0..2. */
export type RocketGrid = RocketSymbolId[][];

export type JackpotTierId = 'MINI' | 'MINOR' | 'MAJOR' | 'SUPER' | 'GRAND';

export type HoldCoinKind =
  | 'cash'
  | 'mini'
  | 'minor'
  | 'major'
  | 'collector'
  | 'wheel'
  | 'boost';

export type RocketWinTier = 'NONE' | 'COMBO' | 'BIG' | 'MEGA' | 'EUPHORIA';

export interface RocketGridPosition {
  col: number;
  row: number;
}

export interface HoldCellState {
  col: number;
  row: number;
  kind: HoldCoinKind;
  /** Value expressed as a multiple of base bet (e.g. 2.5 = 2.5x bet, 20 = MINI 20x). */
  mult: number;
  boosted?: boolean;
  collectedCount?: number;
  justLanded?: boolean;
}

export interface RocketVisualState {
  id: RocketId;
  stage: RocketStage;
  streak: number;
  totalPops: number;
}

export interface RocketFlyEvent {
  id: RocketId;
  col: number;
  row: number;
  prevStage: RocketStage;
  nextStage: RocketStage;
  triggeredPop: boolean;
}

export interface RocketWinLine {
  lineIndex: number;
  symbol: RocketSymbolId;
  count: number;
  payout: number;
  positions: Array<{ col: number; row: number }>;
}

export interface HoldAndWinState {
  active: boolean;
  activeRockets: RocketId[];
  maxRespins: 3 | 4;
  respinsLeft: number;
  /** 5 columns x 3 rows: cells[col][row] is HoldCellState when locked, or null when empty. */
  cells: (HoldCellState | null)[][];
  lockedCount: number;
  pendingWheelSpins: number;
  wheelAwardedMult: number;
  grandAwarded: boolean;
  totalBonusMult: number;
  bet: number;
  roundId: string;
  /** Optional Director presentation script (e.g. guarantees 15/15 GRAND within 2 manual taps). */
  directorMode?: 'GRAND_15_OF_15';
  /** Manual respin counter within this Hold & Win session. */
  stepCount?: number;
}

export interface HoldRespinStepResult {
  newCells: HoldCellState[];
  boostedCoords: Array<{
    col: number;
    row: number;
    fromMult: number;
    toMult: number;
  }>;
  collectorEvents: Array<{
    col: number;
    row: number;
    absorbedMult: number;
    sources: Array<{ col: number; row: number }>;
  }>;
  triggeredWheel: boolean;
  respinReset: boolean;
  completed: boolean;
  grandHit: boolean;
  state: HoldAndWinState;
}

export interface GrandWheelWedge {
  id: string;
  labelEn: string;
  labelTh: string;
  kind: 'cash' | 'jackpot' | 'upgrade_all';
  mult: number;
  tier?: JackpotTierId;
  color: string;
  accent: string;
  weight?: number;
}

export interface GrandWheelSpinResult {
  wedgeIndex: number;
  wedge: GrandWheelWedge;
  addedMult: number;
  state: HoldAndWinState;
}

export type RocketDirectorTrigger =
  | 'STAGE_3_ALL'
  | 'POP_SINGLE_PURPLE'
  | 'TRIPLE_POP'
  | 'GRAND_WHEEL'
  | 'GRAND_15_OF_15';

export type RocketBuyPassTier = 'SINGLE_ROCKET' | 'TRIPLE_POP';
export type BuyPassTier = RocketBuyPassTier;

export interface TripleRocketBaseOutcome {
  roundId: string;
  bet: number;
  grid: RocketGrid;
  winLines: RocketWinLine[];
  baseWin: number;
  flyEvents: RocketFlyEvent[];
  triggeredRockets: RocketId[];
  rocketsSnapshot: Record<RocketId, RocketVisualState>;
  holdAndWinInit?: HoldAndWinState;
}

export interface RocketDescriptor {
  readonly id: RocketId;
  readonly badgeEn: string;
  readonly badgeTh: string;
  readonly titleEn: string;
  readonly titleTh: string;
  readonly featureEn: string;
  readonly featureTh: string;
  readonly color: string;
  readonly accent: string;
  readonly tokenSymbol: 'ROCKET_PURPLE' | 'ROCKET_RED' | 'ROCKET_GREEN';
}

export type RocketRngFn = () => number;
