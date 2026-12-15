/**
 * Shared TypeScript contracts for GOLDEN TRINITY FORTUNE (PLS-008)
 * — 5x3 · 243 Ways with 3-Guardian Honest Collection & Per-Bet Vault Persistence.
 */

export type TrinityHighSymbolId = 'CROWN' | 'INGOT' | 'LANTERN' | 'FAN' | 'DRUM';
export type TrinityLowSymbolId = 'A' | 'K' | 'Q' | 'J' | 'TEN';
export type TrinitySpecialSymbolId = 'WILD' | 'SCATTER';
export type CollectionSymbolId = 'COL_GOLD' | 'COL_JADE' | 'COL_RUBY';

export type TrinitySymbolId =
  | TrinityHighSymbolId
  | TrinityLowSymbolId
  | TrinitySpecialSymbolId
  | CollectionSymbolId;

export type GuardianId =
  | 'guardian_gold'
  | 'guardian_jade'
  | 'guardian_crimson';

export type GuardianShape = 'octagon' | 'lotus' | 'diamond';

export type GuardianRewardType =
  | 'COIN_VAULT'
  | 'FREE_SPINS'
  | 'MULTIPLIER_OVERDRIVE';

export type GuardianRewardStatus = 'COLLECTING' | 'READY' | 'AWARDED';

export type GuardianResetStatus =
  | 'UNCHANGED'
  | 'RESET_ZERO'
  | 'RESET_WITH_CARRYOVER';

/** 7-state living animation machine shared with PixiJS CharacterManager. */
export type GuardianAnimState =
  | 'IDLE'
  | 'SYMBOL_DETECTED'
  | 'COLLECTION_TRANSFER'
  | 'VALUE_UPDATE'
  | 'COLLECTION_COMPLETE'
  | 'REWARD_PRESENTATION'
  | 'RESET_AND_RETURN';

export type TrinitySpeedMode = 'normal' | 'turbo' | 'skip';

export type JackpotTier = 'MINI' | 'MINOR' | 'MAJOR' | 'GRAND';

export type TrinityWinTier = 'NONE' | 'COMBO' | 'BIG' | 'MEGA' | 'EUPHORIA';

/**
 * Exhaustive 7-case classification for transparent base-win vs collection separation:
 * - CASE_01: No base ways win + collection symbol(s) landed (no awakening yet)
 * - CASE_02: Base ways win only (no collection symbols landed)
 * - CASE_03: Base ways win + collection symbol(s) landed (no awakening yet)
 * - CASE_04: Neither base ways win nor collection symbols (dry spin)
 * - CASE_05: Single Guardian Awakening (solo reward + selective reset + carryover)
 * - CASE_06: Dual Guardian Synergy Awakening (2 guardians trigger simultaneously)
 * - CASE_07: Triple Trinity Super Awakening (all 3 guardians trigger simultaneously)
 */
export type TrinitySpinCase =
  | 'CASE_01'
  | 'CASE_02'
  | 'CASE_03'
  | 'CASE_04'
  | 'CASE_05'
  | 'CASE_06'
  | 'CASE_07';

export type TrinitySalesTrigger =
  | 'NORMAL'
  | 'CASE_01_COLLECT'
  | 'SOLO_GOLD'
  | 'SOLO_JADE'
  | 'SOLO_CRIMSON'
  | 'DUAL_SYNERGY'
  | 'TRIPLE_TRINITY'
  | 'GRAND_JACKPOT';

export interface TrinityGridPosition {
  col: number;
  row: number;
}

/** 5 columns x 3 rows: grid[col][row], where col is 0..4 and row is 0..2. */
export type TrinityGridMatrix = TrinitySymbolId[][];

export interface GuardianConfig {
  readonly id: GuardianId;
  readonly nameEn: string;
  readonly nameTh: string;
  readonly titleEn: string;
  readonly titleTh: string;
  readonly color: string;
  readonly shape: GuardianShape;
  readonly shapeGlyph: string;
  readonly symbolId: CollectionSymbolId;
  readonly targetValue: number;
  readonly rewardType: GuardianRewardType;
  readonly rewardBadgeEn: string;
  readonly rewardBadgeTh: string;
  readonly assetPortrait: string;
  readonly assetSymbol: string;
  readonly voiceKey: 'voGold' | 'voJade' | 'voCrimson';
}

export interface WaysWin {
  symbol: TrinitySymbolId;
  /** Consecutive matching reels from left (3, 4, or 5). */
  count: number;
  /** Number of 243-Ways paths matching this symbol across reels 0..count-1. */
  ways: number;
  /** All participating cell coordinates across reels 0..count-1. */
  positions: TrinityGridPosition[];
  /** Single-way payout before multiplying by `ways` and `spinMultiplier`. */
  unitPayout: number;
  /** Unmultiplied total ways payout (`ways * unitPayout`). */
  basePayout: number;
  /** Final ways payout after `spinMultiplier`. */
  multipliedPayout: number;
}

export interface CollectionEvent {
  col: number;
  row: number;
  symbolId: CollectionSymbolId;
  characterId: GuardianId;
  points: 1 | 2;
  isDouble: boolean;
}

export interface CollectionHistoryEntry {
  roundId: string;
  timestamp: number;
  delta: number;
  valueBefore: number;
  valueAfter: number;
  triggered: boolean;
  carryover: number;
}

export interface PendingGuardianReward {
  characterId: GuardianId;
  rewardType: GuardianRewardType;
  instantPayout: number;
  freeSpins: number;
  jackpotTier: JackpotTier | null;
  roundId: string;
}

export interface GuardianVaultState {
  characterId: GuardianId;
  betLevel: number;
  currentCollectionValue: number;
  targetValue: number;
  rewardType: GuardianRewardType;
  rewardStatus: GuardianRewardStatus;
  collectionHistory: CollectionHistoryEntry[];
  lastUpdated: number;
  pendingReward: PendingGuardianReward | null;
  resetStatus: GuardianResetStatus;
}

export interface JackpotAward {
  tier: JackpotTier;
  multiplier: number;
  amount: number;
}

export interface ActiveFreeSpinsState {
  remainingSpins: number;
  totalSpinsAwarded: number;
  betLevel: number;
  totalBonusWin: number;
  activeModifiers: GuardianId[];
  synergyLabel: string | null;
  roundOriginId: string;
  lastUpdated: number;
}

export interface TrinitySpinRequest {
  bet: number;
  isFreeSpin?: boolean;
  anteBet?: boolean;
  buyFeature?: boolean;
  activeModifiers?: GuardianId[];
  forceTrigger?: TrinitySalesTrigger;
  idempotencyKey?: string;
  seed?: number;
}

export interface TrinitySpinOutcome {
  roundId: string;
  idempotencyKey?: string;
  bet: number;
  /** Total stake required for this spin (bet, bet * 1.25 for Ante, bet * 100 for Buy Feature, or 0 for Free Spin). */
  effectiveStake: number;
  isFreeSpin: boolean;
  anteBet: boolean;
  buyFeature: boolean;
  /** Raw landed 5x3 grid before any Jade Expanding Wild expansion. */
  grid: TrinityGridMatrix;
  /** Evaluated 5x3 grid (equals `grid` unless Jade Expanding Wilds expanded cols 1..3). */
  evaluatedGrid: TrinityGridMatrix;
  /** Center reels (cols 1..3) expanded into full WILD columns during Jade/Trinity Free Spins. */
  expandedWildCols: number[];
  /** Coordinates of rare 2-point super-emblem collection symbols on `grid`. */
  doublePositions: TrinityGridPosition[];
  /** Spin multiplier applied to 243-Ways payouts (1 in Base; x3..x15 in Crimson/Trinity Free Spins). */
  spinMultiplier: number;
  /** Evaluated 243-Ways base payouts. */
  baseWaysWins: WaysWin[];
  /** Total 243-Ways win (already multiplied by `spinMultiplier`). */
  baseWin: number;
  /** Instant bonus win (Gold Coin Vault, Dual/Triple Grand Vault, or Gold+Jade 2x coin bonus). */
  bonusInstantWin: number;
  /** Total settled win capped strictly at 10,000x Bet. */
  totalWin: number;
  /** True when the 10,000x Bet hard win cap clamped totalWin. */
  winCapApplied: boolean;
  /** Independent collection symbol events flying to matching Guardians. */
  collectionEvents: CollectionEvent[];
  /** Snapshot of all 3 Guardian vaults for this bet level BEFORE this spin. */
  guardiansBefore: Record<GuardianId, GuardianVaultState>;
  /** Snapshot of all 3 Guardian vaults for this bet level AFTER collection, awakening, carryover & selective reset. */
  guardiansAfter: Record<GuardianId, GuardianVaultState>;
  /** Ordered Guardian IDs that awakened on this spin (empty if none). */
  triggeredGuardians: GuardianId[];
  /** Human-readable awakening/synergy label for banners & voiceover routing. */
  synergyLabel: string | null;
  /** Jackpot won on this spin, if any. */
  jackpotWon: JackpotAward | null;
  /** Scatter count & coordinates across the 5x3 grid. */
  scatterCount: number;
  scatterPositions: TrinityGridPosition[];
  /** Free Spins awarded on this spin (from Guardian Awakening or 3+ Scatters). */
  freeSpinsAwarded: number;
  /** Active Guardian modifiers governing the awarded or ongoing Free Spins session. */
  activeModifiers: GuardianId[];
  /** Updated Free Spins recovery state after this spin (null when no Free Spins remain). */
  activeFreeSpinsAfter: ActiveFreeSpinsState | null;
  /** Explicit CASE_01..CASE_07 classification. */
  spinCase: TrinitySpinCase;
  /** Celebration win tier compatible with shared platform contracts. */
  winTier: TrinityWinTier;
}

export interface TrinityPersistedState {
  version: 1;
  vaultsByBet: Record<string, Record<GuardianId, GuardianVaultState>>;
  activeFreeSpins: ActiveFreeSpinsState | null;
  lastIdempotencyKey: string | null;
  lastOutcome: TrinitySpinOutcome | null;
  updatedAt: number;
}

export interface TrinityOutcomeProvider {
  readonly name: string;
  readonly isDemo: boolean;
  getVaultsForBet(bet: number): Record<GuardianId, GuardianVaultState>;
  getActiveFreeSpins(): ActiveFreeSpinsState | null;
  getPersistedState(): TrinityPersistedState;
  resetState(): void;
  resolveSpin(req: TrinitySpinRequest): Promise<TrinitySpinOutcome>;
}
