import type { DriftSymbolId, DriftWinTier } from '../types';
import { DRIFT_PAYLINE_COUNT } from './paylines';

/** Standard selectable total bet levels in demo/operator credits. */
export const DRIFT_BET_LEVELS = [1, 2, 5, 10, 20, 50, 100, 200] as const;
export type DriftBetLevel = (typeof DRIFT_BET_LEVELS)[number];
export const DRIFT_DEFAULT_BET: DriftBetLevel = 10;

/** Nitro Pass (Buy Feature) costs 80x the active total bet. */
export const NITRO_PASS_MULTIPLIER = 80;

/** 7-stage sequential gearbox labels shown on the Cockpit Tachometer Bar. */
export const GEAR_LABELS = [
  '1ST',
  '2ND',
  '3RD',
  '4TH',
  '5TH',
  '6TH',
  'NITRO',
] as const;
export type GearLabel = (typeof GEAR_LABELS)[number];
export const MAX_GEAR_INDEX = GEAR_LABELS.length - 1;

/**
 * Gear-Shift Cascade Multiplier ladders.
 * - Base game resets to index 0 (1ST, x1) at the start of every base spin.
 * - Apex Checkpoint Free Spins is PERSISTENT: starts at req.currentGearIndex and never resets,
 *   climbing relentlessly all the way to x50 NITRO!
 */
export const BASE_GEAR_MULTIPLIERS = [1, 2, 4, 8, 15, 25, 25] as const;
export const FREE_SPIN_GEAR_MULTIPLIERS = [1, 2, 4, 8, 15, 25, 50] as const;

/** Apex Checkpoint Free Spins Scatter rules. */
export const DRIFT_SCATTER_TRIGGER_COUNT = 3;
export const APEX_FREE_SPINS_BASE_AWARD = 10;
export const APEX_FREE_SPINS_RETRIGGER_3 = 5;
export const APEX_FREE_SPINS_RETRIGGER_4_PLUS = 10;

/** Nitro Gauge & Slipstream Overboost configuration. */
export const NITRO_PER_CASCADE = 25;
export const NITRO_MAX = 100;

/** Tandem Reel Sync probabilities (adjacent synced reel pairs). */
export const TANDEM_SYNC_CHANCE_BASE = 0.22;
export const TANDEM_SYNC_CHANCE_FREE_SPIN = 0.45;
export const TANDEM_SYNC_PAIRS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
] as const;

/** Center reels eligible for Slipstream Expanding NOS Wild columns. */
export const SLIPSTREAM_CENTER_COLS = [1, 2, 3] as const;

/** Safety cap on cascade steps within a single spin. */
export const DRIFT_MAX_CASCADES = 14;

/** Win Tier thresholds expressed as multiples of total bet. */
export const DRIFT_WIN_TIER_THRESHOLDS = {
  TURBO_WIN: 5,
  SUPER_DRIFT: 15,
  APEX_OVERDRIVE: 35,
} as const;

export const DRIFT_ALL_SYMBOLS: readonly DriftSymbolId[] = [
  'NOS',
  'APEX',
  'TURBO',
  'RIM',
  'ENGINE',
  'HELMET',
  'GT',
  'RS',
  'V8',
  'S1',
] as const;

export const DRIFT_PAYING_SYMBOLS: readonly Exclude<DriftSymbolId, 'APEX'>[] = [
  'NOS',
  'TURBO',
  'RIM',
  'ENGINE',
  'HELMET',
  'GT',
  'RS',
  'V8',
  'S1',
] as const;

export interface DriftSymbolPayoutTiers {
  readonly 3: number;
  readonly 4: number;
  readonly 5: number;
}

export interface DriftPaytableEntry {
  readonly id: DriftSymbolId;
  readonly tier: 'special' | 'high' | 'low';
  readonly nameEn: string;
  readonly nameTh: string;
  readonly accentColor: string;
  /**
   * Payout multipliers expressed in multiples of line bet (`lineBet = totalBet / 40`).
   * Example: 400 on 5x NOS = 400 * (totalBet / 40) = 10.0x total bet at 1ST gear (x1),
   * scaling up to 500.0x total bet on a single Drift Beam at x50 NITRO gear!
   * APEX Scatter awards 0 on paylines and instead triggers Apex Checkpoint Free Spins anywhere.
   */
  readonly payouts: DriftSymbolPayoutTiers;
  readonly descriptionEn: string;
  readonly descriptionTh: string;
}

/**
 * Structured automotive paytable consumed by the math engine and DriftPaytableModal.
 * All line payouts are multiples of `lineBet = totalBet / 40`.
 */
export const DRIFT_PAYTABLE_INFO: readonly DriftPaytableEntry[] = [
  {
    id: 'NOS',
    tier: 'special',
    nameEn: 'NOS Overdrive Wild',
    nameTh: 'ไวลด์ไนตรัสโอเวอร์ไดรฟ์',
    accentColor: '#00F0FF',
    payouts: { 3: 30, 4: 100, 5: 400 },
    descriptionEn:
      'Substitutes for all symbols except Apex Gate Scatter. Winning NOS on reels 2–4 expands vertically across all 4 rows (Slipstream Wild)!',
    descriptionTh:
      'ใช้แทนได้ทุกสัญลักษณ์ยกเว้นประตู Apex และเมื่อชนะบนรีล 2–4 จะขยายเต็ม 4 แถวทันที (Slipstream Wild)!',
  },
  {
    id: 'APEX',
    tier: 'special',
    nameEn: 'Apex Gate Scatter',
    nameTh: 'สแคตเตอร์ประตูเอเพ็กซ์',
    accentColor: '#FFB830',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      '3+ anywhere triggers 10 Apex Checkpoint Free Spins with persistent Gear Multiplier up to x50 NITRO (Retrigger: 3 = +5, 4+ = +10).',
    descriptionTh:
      'ปรากฏ 3+ ช่องใดก็ได้รับ 10 ฟรีสปิน Apex Checkpoint ตัวคูณเกียร์ไม่รีเซ็ตสูงสุด x50 NITRO (รีทริกเกอร์ 3 = +5, 4+ = +10)',
  },
  {
    id: 'TURBO',
    tier: 'high',
    nameEn: 'Twin Turbo',
    nameTh: 'เทอร์โบคู่',
    accentColor: '#FF4D1A',
    payouts: { 3: 24, 4: 80, 5: 280 },
    descriptionEn: 'Flagship twin-scroll turbocharger high-pay emblem.',
    descriptionTh: 'สัญลักษณ์รางวัลสูงสุด เทอร์โบคู่พลังแรงสูง',
  },
  {
    id: 'RIM',
    tier: 'high',
    nameEn: 'Forged Drift Rim',
    nameTh: 'ล้อแม็กซ์ฟอร์จ',
    accentColor: '#FFB830',
    payouts: { 3: 18, 4: 60, 5: 200 },
    descriptionEn: 'Deep-dish forged alloy neon drift wheel.',
    descriptionTh: 'สัญลักษณ์รางวัลสูง ล้อแม็กซ์ฟอร์จขอบนีออน',
  },
  {
    id: 'ENGINE',
    tier: 'high',
    nameEn: 'V12 Supercharger',
    nameTh: 'เครื่องยนต์ V12 ซูเปอร์ชาร์จ',
    accentColor: '#E02BFF',
    payouts: { 3: 14, 4: 44, 5: 150 },
    descriptionEn: 'Exposed blower-fed V12 midnight powertrain.',
    descriptionTh: 'สัญลักษณ์รางวัลสูง เครื่องยนต์ V12 ซูเปอร์ชาร์จ',
  },
  {
    id: 'HELMET',
    tier: 'high',
    nameEn: 'Cyber Drift Helmet',
    nameTh: 'หมวกกันน็อกดริฟต์ไซเบอร์',
    accentColor: '#39FF88',
    payouts: { 3: 10, 4: 32, 5: 110 },
    descriptionEn: 'HUD-visored hyper-drift street racing helmet.',
    descriptionTh: 'สัญลักษณ์รางวัลสูง หมวกกันน็อกนักแข่งดริฟต์ไซเบอร์',
  },
  {
    id: 'GT',
    tier: 'low',
    nameEn: 'Carbon Wing GT',
    nameTh: 'สปอยเลอร์คาร์บอน GT',
    accentColor: '#00F0FF',
    payouts: { 3: 6, 4: 18, 5: 56 },
    descriptionEn: 'Aero downforce badge emblem.',
    descriptionTh: 'สัญลักษณ์พื้นฐานระดับสูง สปอยเลอร์คาร์บอน GT',
  },
  {
    id: 'RS',
    tier: 'low',
    nameEn: '6-Speed Shifter RS',
    nameTh: 'เกียร์ 6 สปีด RS',
    accentColor: '#FF4D1A',
    payouts: { 3: 4, 4: 14, 5: 44 },
    descriptionEn: 'Sequential racing gearbox emblem.',
    descriptionTh: 'สัญลักษณ์พื้นฐาน เกียร์ 6 สปีด RS',
  },
  {
    id: 'V8',
    tier: 'low',
    nameEn: 'Forged Piston V8',
    nameTh: 'ลูกสูบฟอร์จ V8',
    accentColor: '#FFB830',
    payouts: { 3: 4, 4: 12, 5: 36 },
    descriptionEn: 'Forged performance piston badge.',
    descriptionTh: 'สัญลักษณ์พื้นฐาน ลูกสูบฟอร์จ V8',
  },
  {
    id: 'S1',
    tier: 'low',
    nameEn: 'Iridium Spark S1',
    nameTh: 'หัวเทียนอิริเดียม S1',
    accentColor: '#39FF88',
    payouts: { 3: 2, 4: 10, 5: 28 },
    descriptionEn: 'High-ignition iridium spark plug emblem.',
    descriptionTh: 'สัญลักษณ์พื้นฐาน หัวเทียนอิริเดียม S1',
  },
] as const;

/** Fast O(1) payout lookup table (multiples of lineBet = totalBet / 40). */
export const DRIFT_PAYTABLE: Readonly<Record<DriftSymbolId, DriftSymbolPayoutTiers>> =
  Object.fromEntries(
    DRIFT_PAYTABLE_INFO.map((entry) => [entry.id, entry.payouts]),
  ) as Record<DriftSymbolId, DriftSymbolPayoutTiers>;

export type DriftColumnWeights = Readonly<Record<DriftSymbolId, number>>;
export type DriftReelStripWeights = readonly [
  DriftColumnWeights,
  DriftColumnWeights,
  DriftColumnWeights,
  DriftColumnWeights,
  DriftColumnWeights,
];

/**
 * Calibrated Base Game initial weights per column (0..4) for 5x4, 40-line,
 * 22% Tandem Sync + Slipstream Expanding Wilds + x1..x25 Gear-Shift Cascades.
 * Target: ~96.5% combined RTP (96.0%–97.0%), High volatility, ~27%–33% base hit rate.
 */
export const DRIFT_BASE_INITIAL_WEIGHTS: DriftReelStripWeights = [
  { NOS: 1, APEX: 3, TURBO: 3, RIM: 4, ENGINE: 3, HELMET: 26, GT: 52, RS: 52, V8: 8, S1: 8 },
  { NOS: 1, APEX: 2, TURBO: 3, RIM: 4, ENGINE: 25, HELMET: 3, GT: 8, RS: 8, V8: 53, S1: 53 },
  { NOS: 1, APEX: 3, TURBO: 4, RIM: 5, ENGINE: 12, HELMET: 14, GT: 30, RS: 29, V8: 31, S1: 31 },
  { NOS: 1, APEX: 2, TURBO: 2, RIM: 3, ENGINE: 8, HELMET: 11, GT: 33, RS: 33, V8: 34, S1: 33 },
  { NOS: 1, APEX: 3, TURBO: 2, RIM: 3, ENGINE: 7, HELMET: 10, GT: 33, RS: 34, V8: 34, S1: 33 },
];

/** Base Game cascade refill weights. */
export const DRIFT_BASE_CASCADE_WEIGHTS: DriftReelStripWeights = [
  { NOS: 0, APEX: 1, TURBO: 2, RIM: 3, ENGINE: 3, HELMET: 27, GT: 55, RS: 55, V8: 7, S1: 7 },
  { NOS: 1, APEX: 1, TURBO: 2, RIM: 3, ENGINE: 25, HELMET: 3, GT: 7, RS: 7, V8: 56, S1: 55 },
  { NOS: 1, APEX: 1, TURBO: 3, RIM: 4, ENGINE: 11, HELMET: 13, GT: 31, RS: 31, V8: 32, S1: 33 },
  { NOS: 1, APEX: 1, TURBO: 2, RIM: 3, ENGINE: 7, HELMET: 10, GT: 34, RS: 34, V8: 34, S1: 34 },
  { NOS: 0, APEX: 1, TURBO: 2, RIM: 3, ENGINE: 6, HELMET: 9, GT: 35, RS: 35, V8: 35, S1: 34 },
];

/** Apex Checkpoint Free Spins initial weights (active with 45% Tandem Sync & persistent x50 gear). */
export const DRIFT_FREE_SPIN_INITIAL_WEIGHTS: DriftReelStripWeights = [
  { NOS: 1, APEX: 2, TURBO: 3, RIM: 4, ENGINE: 3, HELMET: 27, GT: 53, RS: 53, V8: 7, S1: 7 },
  { NOS: 1, APEX: 2, TURBO: 3, RIM: 4, ENGINE: 25, HELMET: 3, GT: 7, RS: 7, V8: 54, S1: 54 },
  { NOS: 1, APEX: 2, TURBO: 3, RIM: 4, ENGINE: 11, HELMET: 13, GT: 31, RS: 31, V8: 32, S1: 32 },
  { NOS: 1, APEX: 2, TURBO: 2, RIM: 3, ENGINE: 7, HELMET: 10, GT: 34, RS: 34, V8: 34, S1: 33 },
  { NOS: 1, APEX: 2, TURBO: 2, RIM: 2, ENGINE: 6, HELMET: 9, GT: 34, RS: 35, V8: 35, S1: 34 },
];

/** Apex Checkpoint Free Spins cascade refill weights. */
export const DRIFT_FREE_SPIN_CASCADE_WEIGHTS: DriftReelStripWeights = [
  { NOS: 0, APEX: 1, TURBO: 2, RIM: 3, ENGINE: 3, HELMET: 28, GT: 55, RS: 54, V8: 7, S1: 7 },
  { NOS: 1, APEX: 1, TURBO: 2, RIM: 3, ENGINE: 26, HELMET: 3, GT: 7, RS: 7, V8: 55, S1: 55 },
  { NOS: 1, APEX: 1, TURBO: 3, RIM: 4, ENGINE: 10, HELMET: 12, GT: 32, RS: 32, V8: 33, S1: 32 },
  { NOS: 1, APEX: 1, TURBO: 2, RIM: 2, ENGINE: 6, HELMET: 9, GT: 35, RS: 35, V8: 35, S1: 34 },
  { NOS: 0, APEX: 1, TURBO: 2, RIM: 2, ENGINE: 5, HELMET: 8, GT: 36, RS: 36, V8: 35, S1: 35 },
];

/** Rounds a currency figure cleanly to 2 decimal places. */
export function roundDriftCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Computes the per-line stake (`totalBet / 40`). */
export function getDriftLineBet(totalBet: number): number {
  return totalBet / DRIFT_PAYLINE_COUNT;
}

/** Computes total debit required to purchase a Nitro Pass (80x total bet). */
export function getNitroPassCost(totalBet: number): number {
  return roundDriftCurrency(totalBet * NITRO_PASS_MULTIPLIER);
}

/** Looks up the active gear multiplier for a given gear index and game mode. */
export function getGearMultiplier(gearIndex: number, isFreeSpin: boolean): number {
  const clamped = Math.max(0, Math.min(MAX_GEAR_INDEX, Math.floor(gearIndex)));
  return isFreeSpin
    ? FREE_SPIN_GEAR_MULTIPLIERS[clamped]
    : BASE_GEAR_MULTIPLIERS[clamped];
}

/** Returns the human-readable gear label ('1ST'..'NITRO') for a gear index. */
export function getGearLabel(gearIndex: number): GearLabel {
  const clamped = Math.max(0, Math.min(MAX_GEAR_INDEX, Math.floor(gearIndex)));
  return GEAR_LABELS[clamped];
}

/** Classifies a spin's total payout relative to total wager into a DriftWinTier. */
export function classifyDriftWinTier(totalWin: number, bet: number): DriftWinTier {
  if (totalWin <= 0 || bet <= 0) {
    return 'NONE';
  }
  const multiple = totalWin / bet;
  if (multiple >= DRIFT_WIN_TIER_THRESHOLDS.APEX_OVERDRIVE) {
    return 'APEX_OVERDRIVE';
  }
  if (multiple >= DRIFT_WIN_TIER_THRESHOLDS.SUPER_DRIFT) {
    return 'SUPER_DRIFT';
  }
  if (multiple >= DRIFT_WIN_TIER_THRESHOLDS.TURBO_WIN) {
    return 'TURBO_WIN';
  }
  return 'DRIFT_COMBO';
}
