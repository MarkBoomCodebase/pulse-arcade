import type { WinTier } from '../aetherland/types';

export type KoiSymbolId =
  | 'WILD'
  | 'SCATTER'
  | 'KOI_GOLD'
  | 'INGOT'
  | 'FAN'
  | 'COIN'
  | 'BAMBOO'
  | 'CIRCLE'
  | 'CHAR'
  | 'WIND';

export interface KoiCell {
  symbol: KoiSymbolId;
  /** Gold-plated tiles (Reels 2–4) morph into WILD instead of vanishing when winning. */
  isGold: boolean;
}

/** Column-major 5x4 matrix: grid[col][row] where col = 0..4, row = 0..3. */
export type KoiGridMatrix = KoiCell[][];

export interface KoiGridCoord {
  col: number;
  row: number;
}

export interface KoiWaysWin {
  symbol: Exclude<KoiSymbolId, 'SCATTER' | 'WILD'>;
  /** Number of consecutive left-to-right reels matched (3, 4, or 5). */
  reelCount: 3 | 4 | 5;
  /** Total ways multiplier (product of matching symbol counts per reel). */
  ways: number;
  /** Base payout before Cascade Multiplier. */
  basePayout: number;
  /** Final payout after Cascade Multiplier. */
  multipliedPayout: number;
  /** Every cell contributing to this ways win. */
  positions: KoiGridCoord[];
  /** Accent hex color for beam/highlight rendering. */
  color: string;
}

export interface KoiCascadeStep {
  stepIndex: number;
  multiplier: number;
  gridBefore: KoiGridMatrix;
  waysWins: KoiWaysWin[];
  /** Non-gold winning cells that pop and clear. */
  removedPositions: KoiGridCoord[];
  /** Gold-plated winning cells that morph IN PLACE into WILD! */
  transformedToWilds: KoiGridCoord[];
  stepBaseWin: number;
  stepMultipliedWin: number;
  gridAfter: KoiGridMatrix;
}

export type KoiWinTier = WinTier;

export type KoiSalesTriggerType =
  | 'GOLD_CHAIN'
  | 'MEGA_WAYS'
  | 'FREE_SPINS'
  | 'FORTUNE_JACKPOT';

export interface KoiSpinRequest {
  /** Base stake used for payout math. */
  bet: number;
  /** Ante Bet (+25% cost for 2x Scatter probability). */
  anteBet?: boolean;
  isFreeSpin: boolean;
  seed?: number;
  salesTrigger?: KoiSalesTriggerType;
}

export interface KoiSpinOutcome {
  spinId: string;
  seed: number;
  /** Base bet level. */
  bet: number;
  /** Effective debit (bet * 1.25 when anteBet is active, else bet). */
  effectiveCost: number;
  anteBet: boolean;
  isFreeSpin: boolean;
  initialGrid: KoiGridMatrix;
  steps: KoiCascadeStep[];
  finalGrid: KoiGridMatrix;
  totalWin: number;
  maxMultiplierReached: number;
  goldTransformationsTotal: number;
  scatterCount: number;
  scatterPositions: KoiGridCoord[];
  freeSpinsAwarded: number;
  winTier: KoiWinTier;
}

export interface KoiOutcomeProvider {
  readonly name: string;
  readonly isDemo: boolean;
  resolveSpin(req: KoiSpinRequest): Promise<KoiSpinOutcome>;
}
