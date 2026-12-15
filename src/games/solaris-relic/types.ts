import type { WinTier } from '../aetherland/types';

export type SolarisSymbolId =
  | 'SCATTER'
  | 'ORB'
  | 'CROWN'
  | 'HOURGLASS'
  | 'CHALICE'
  | 'RING'
  | 'RUBY'
  | 'AMETHYST'
  | 'SAPPHIRE'
  | 'EMERALD'
  | 'TOPAZ';

export type SolarisPayingSymbolId = Exclude<SolarisSymbolId, 'SCATTER' | 'ORB'>;

export interface SolarisCell {
  symbol: SolarisSymbolId;
  /** Non-zero only when symbol === 'ORB' (e.g. 2, 5, 10, 25, 50, 100, 250, 500). */
  orbMultiplier?: number;
}

/** Column-major 6x5 matrix: grid[col][row] where col = 0..5, row = 0..4. */
export type SolarisGridMatrix = SolarisCell[][];

export interface SolarisCoord {
  col: number;
  row: number;
}

export interface SolarisClusterWin {
  symbol: SolarisPayingSymbolId;
  count: number;
  /** Payout before end-of-spin Multiplier Orbs are applied. */
  payout: number;
  positions: SolarisCoord[];
  color: string;
}

export interface SolarisTumbleStep {
  stepIndex: number;
  gridBefore: SolarisGridMatrix;
  wins: SolarisClusterWin[];
  removedPositions: SolarisCoord[];
  stepWin: number;
  gridAfter: SolarisGridMatrix;
}

export interface SolarisOrbHit {
  col: number;
  row: number;
  value: number;
}

export type SolarisWinTier = WinTier;

export type SolarisDirectorTrigger =
  | 'ORB_500X'
  | 'MEGA_TUMBLE'
  | 'ECLIPSE_FREE_SPINS'
  | 'SOLARIS_JACKPOT';

export interface SolarisSpinRequest {
  bet: number;
  anteBet?: boolean;
  isFreeSpin: boolean;
  /** Persistent Global Eclipse Multiplier carried into this Free Spin (0 in base game). */
  globalMultiplierBefore?: number;
  seed?: number;
  salesTrigger?: SolarisDirectorTrigger;
}

export interface SolarisSpinOutcome {
  spinId: string;
  seed: number;
  bet: number;
  effectiveCost: number;
  anteBet: boolean;
  isFreeSpin: boolean;
  initialGrid: SolarisGridMatrix;
  steps: SolarisTumbleStep[];
  finalGrid: SolarisGridMatrix;
  /** Raw sum of all Pay-Anywhere tumble wins before Multiplier Orbs. */
  rawTumbleWin: number;
  /** Direct Scatter cash payout (4=3x, 5=5x, 6+=100x bet). */
  scatterPayout: number;
  /** Multiplier Orbs present on the final board. */
  orbsLanded: SolarisOrbHit[];
  /** Sum of all Multiplier Orbs landed in this spin. */
  spinOrbSum: number;
  globalMultiplierBefore: number;
  /** Updated persistent Global Multiplier after this spin (Free Spins only). */
  globalMultiplierAfter: number;
  /** Effective multiplier applied to rawTumbleWin (>=1). */
  appliedMultiplier: number;
  /** Final credited total win. */
  totalWin: number;
  scatterCount: number;
  scatterPositions: SolarisCoord[];
  freeSpinsAwarded: number;
  winTier: SolarisWinTier;
}

export interface SolarisOutcomeProvider {
  readonly name: string;
  readonly isDemo: boolean;
  resolveSpin(req: SolarisSpinRequest): Promise<SolarisSpinOutcome>;
}
