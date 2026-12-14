export type SymbolId =
  | 'WILD'
  | 'SCATTER'
  | 'CROWN'
  | 'OWL'
  | 'SYNTH'
  | 'PRISM'
  | 'A'
  | 'K'
  | 'Q'
  | 'J';

export interface GridPosition {
  col: number;
  row: number;
}

/** 5 columns x 3 rows: grid[col][row], where col is 0..4 and row is 0..2 */
export type GridMatrix = SymbolId[][];

export interface PaylineWin {
  lineIndex: number;
  symbol: SymbolId;
  count: number;
  positions: Array<{ col: number; row: number }>;
  basePayout: number;
  multipliedPayout: number;
}

export interface CascadeStep {
  stepIndex: number;
  gridBefore: GridMatrix;
  wins: PaylineWin[];
  multiplier: number;
  stepWin: number;
  clearedPositions: Array<{ col: number; row: number }>;
  encoreWildPositions?: Array<{ col: number; row: number }>;
  gridAfter: GridMatrix;
}

export type WinTier = 'NONE' | 'COMBO' | 'BIG' | 'MEGA' | 'EUPHORIA';

export type SalesTriggerType =
  | 'NORMAL'
  | 'COMBO_CASCADE'
  | 'BIG_WIN'
  | 'MEGA_WIN'
  | 'EUPHORIA_JACKPOT'
  | 'FREE_SPINS'
  | 'HYPE_FEVER';

export interface SpinRequest {
  bet: number;
  isFreeSpin: boolean;
  currentHype: number;
  buyFeature?: boolean;
  forceTrigger?: SalesTriggerType;
  seed?: number;
}

export interface SpinOutcome {
  roundId: string;
  bet: number;
  isFreeSpin: boolean;
  initialGrid: GridMatrix;
  finalGrid: GridMatrix;
  cascades: CascadeStep[];
  totalWin: number;
  maxMultiplier: number;
  winTier: WinTier;
  scatterCount: number;
  scatterPositions: Array<{ col: number; row: number }>;
  freeSpinsAwarded: number;
  hypeBefore: number;
  hypeAfter: number;
  encoreTriggered: boolean;
}

export interface OutcomeProvider {
  readonly name: string;
  readonly isDemo: boolean;
  resolveSpin(req: SpinRequest): Promise<SpinOutcome>;
}

export type CharacterMood =
  | 'idle'
  | 'anticipation'
  | 'combo'
  | 'bigWin'
  | 'euphoria'
  | 'freeSpins';

export interface BeatTick {
  beatIndex: number;
  barIndex: number;
  bpm: number;
  phase: number;
  intensity: number;
  isDownbeat: boolean;
}

export type StageMode = 'twilight' | 'midnight';
