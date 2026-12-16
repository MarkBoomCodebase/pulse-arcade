/**
 * Shared TypeScript contracts for BEANSTALK FORTUNE (PLS-010)
 * — 5x3 · 25 Paylines · 3-Pot Perceived-Growth Random Trigger & Manual Hold & Win
 *   with Grand Sky Wheel (ADR-0006).
 */

export type PotId = 'gold' | 'emerald' | 'crimson';

/** Visual evolution stage above the reels (NO raw numeric X/Y progress counters!). */
export type GrowthForm = 1 | 2 | 3;

export type BeanSymbolId =
  | 'WILD'
  | 'HARP'
  | 'EGG'
  | 'CAN'
  | 'BAG'
  | 'A'
  | 'K'
  | 'Q'
  | 'J'
  | 'BEAN_GOLD'
  | 'BEAN_EMERALD'
  | 'BEAN_CRIMSON'
  | 'WHEEL';

/** 5 columns x 3 rows: grid[col][row], col 0..4, row 0..2. */
export type BeanGrid = BeanSymbolId[][];

export type JackpotTierId = 'MINI' | 'MINOR' | 'MAJOR' | 'SUPER' | 'GRAND';

export type HoldCoinKind =
  | 'cash'
  | 'mini'
  | 'minor'
  | 'major'
  | 'collector'
  | 'wheel'
  | 'boost';

export type BeanWinTier = 'NONE' | 'COMBO' | 'BIG' | 'MEGA' | 'EUPHORIA';

export interface BeanGridPosition {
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

export interface PotVisualState {
  id: PotId;
  form: GrowthForm;
  streak: number;
  totalBursts: number;
}

export interface PotFlyEvent {
  id: PotId;
  col: number;
  row: number;
  prevForm: GrowthForm;
  nextForm: GrowthForm;
  triggeredBurst: boolean;
}

export interface BeanWinLine {
  lineIndex: number;
  symbol: BeanSymbolId;
  count: number;
  payout: number;
  positions: Array<{ col: number; row: number }>;
}

export interface HoldAndWinState {
  active: boolean;
  activePots: PotId[];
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

export type BeanstalkDirectorTrigger =
  | 'FORM_3_ALL'
  | 'BURST_SINGLE_GOLD'
  | 'BURST_TRIPLE_POT'
  | 'GRAND_WHEEL'
  | 'GRAND_15_OF_15';

export type BuyPassTier = 'SINGLE_POT' | 'TRIPLE_POT';

export interface BeanstalkBaseOutcome {
  roundId: string;
  bet: number;
  grid: BeanGrid;
  winLines: BeanWinLine[];
  baseWin: number;
  flyEvents: PotFlyEvent[];
  triggeredPots: PotId[];
  potsSnapshot: Record<PotId, PotVisualState>;
  holdAndWinInit?: HoldAndWinState;
}

export interface PotDescriptor {
  readonly id: PotId;
  readonly characterEn: string;
  readonly characterTh: string;
  readonly titleEn: string;
  readonly titleTh: string;
  readonly featureEn: string;
  readonly featureTh: string;
  readonly color: string;
  readonly accent: string;
  readonly beanSymbol: 'BEAN_GOLD' | 'BEAN_EMERALD' | 'BEAN_CRIMSON';
}

export type BeanstalkRngFn = () => number;
