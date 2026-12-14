export type DriftSymbolId =
  | 'NOS'
  | 'APEX'
  | 'TURBO'
  | 'RIM'
  | 'ENGINE'
  | 'HELMET'
  | 'GT'
  | 'RS'
  | 'V8'
  | 'S1';

export interface DriftGridPosition {
  col: number;
  row: number;
}

/** 5 columns x 4 rows: grid[col][row], where col is 0..4 and row is 0..3 */
export type DriftGridMatrix = DriftSymbolId[][];

export interface DriftPaylineWin {
  lineIndex: number;
  symbol: DriftSymbolId;
  count: number;
  positions: Array<{ col: number; row: number }>;
  basePayout: number;
  multipliedPayout: number;
  accentColor: string;
}

export interface DriftCascadeStep {
  stepIndex: number;
  gearIndex: number;
  gearLabel: string;
  multiplier: number;
  gridBefore: DriftGridMatrix;
  wins: DriftPaylineWin[];
  stepWin: number;
  clearedPositions: Array<{ col: number; row: number }>;
  expandedWildCols: number[];
  gridAfter: DriftGridMatrix;
}

export type DriftWinTier =
  | 'NONE'
  | 'DRIFT_COMBO'
  | 'TURBO_WIN'
  | 'SUPER_DRIFT'
  | 'APEX_OVERDRIVE';

export type DriftSalesTrigger =
  | 'NORMAL'
  | 'TANDEM_SYNC'
  | 'SLIPSTREAM_WILD'
  | 'TURBO_WIN'
  | 'SUPER_DRIFT'
  | 'APEX_OVERDRIVE'
  | 'APEX_FREE_SPINS';

export interface DriftSpinRequest {
  bet: number;
  isFreeSpin: boolean;
  currentNitro: number;
  currentGearIndex: number;
  buyFeature?: boolean;
  forceTrigger?: DriftSalesTrigger;
  seed?: number;
}

export interface DriftSpinOutcome {
  roundId: string;
  bet: number;
  isFreeSpin: boolean;
  initialGrid: DriftGridMatrix;
  finalGrid: DriftGridMatrix;
  syncedCols: [number, number] | null;
  cascades: DriftCascadeStep[];
  totalWin: number;
  maxMultiplier: number;
  endGearIndex: number;
  winTier: DriftWinTier;
  scatterCount: number;
  scatterPositions: Array<{ col: number; row: number }>;
  freeSpinsAwarded: number;
  nitroBefore: number;
  nitroAfter: number;
  slipstreamCols: number[];
}

export interface DriftOutcomeProvider {
  readonly name: string;
  readonly isDemo: boolean;
  resolveSpin(req: DriftSpinRequest): Promise<DriftSpinOutcome>;
}

export type CarDriveState =
  | 'cruise'
  | 'launch'
  | 'driftCombo'
  | 'tandemTease'
  | 'turboWin'
  | 'apexDonut'
  | 'hyperTunnel';

export interface DriftBeatTick {
  beatIndex: number;
  barIndex: number;
  bpm: number;
  phase: number;
  intensity: number;
  isDownbeat: boolean;
}

export type HighwayMode = 'midnight' | 'hypertunnel';
