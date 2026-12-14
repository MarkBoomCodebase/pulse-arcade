import type { SymbolId, WinTier } from '../types';
import { PAYLINE_COUNT } from './paylines';

/** Standard selectable total bet levels in demo/operator credits. */
export const BET_LEVELS = [1, 2, 5, 10, 20, 50, 100, 200] as const;
export type BetLevel = (typeof BET_LEVELS)[number];
export const DEFAULT_BET: BetLevel = 10;

/** VIP Stage Pass (Buy Feature) costs 75x the active total bet. */
export const VIP_STAGE_PASS_MULTIPLIER = 75;

/** Progressive Drop Multiplier ladders per consecutive Cascading Tumble. */
export const BASE_DROP_MULTIPLIERS = [1, 2, 3, 5, 10] as const;
export const FREE_SPIN_DROP_MULTIPLIERS = [2, 4, 6, 10, 20] as const;

/** Festival Drop Free Spins awards. */
export const SCATTER_TRIGGER_COUNT = 3;
export const FREE_SPINS_BASE_AWARD = 10;
export const FREE_SPINS_RETRIGGER_3 = 5;
export const FREE_SPINS_RETRIGGER_4_PLUS = 10;

/** Hype Meter & Encore Laser Strike configuration. */
export const HYPE_PER_CASCADE = 25;
export const HYPE_MAX = 100;
export const ENCORE_WILD_MIN = 2;
export const ENCORE_WILD_MAX = 4;

/** Safety cap on cascade iterations within a single spin. */
export const MAX_CASCADES = 12;

/** Win Tier thresholds expressed as multiples of total bet. */
export const WIN_TIER_THRESHOLDS = {
  BIG: 5,
  MEGA: 15,
  EUPHORIA: 35,
} as const;

export const ALL_SYMBOLS: readonly SymbolId[] = [
  'WILD',
  'SCATTER',
  'CROWN',
  'OWL',
  'SYNTH',
  'PRISM',
  'A',
  'K',
  'Q',
  'J',
] as const;

export const PAYING_SYMBOLS: readonly Exclude<SymbolId, 'SCATTER'>[] = [
  'WILD',
  'CROWN',
  'OWL',
  'SYNTH',
  'PRISM',
  'A',
  'K',
  'Q',
  'J',
] as const;

export interface SymbolPayoutTiers {
  readonly 3: number;
  readonly 4: number;
  readonly 5: number;
}

export interface PaytableEntry {
  readonly id: SymbolId;
  readonly tier: 'special' | 'high' | 'low';
  readonly nameEn: string;
  readonly nameTh: string;
  readonly accentColor: string;
  /**
   * Multiples of line bet (`lineBet = totalBet / 25`).
   * Example: 350 on 5x CROWN = 350 * (totalBet / 25) = 14.0x total bet at x1 Drop Multiplier.
   * SCATTER pays 0 on paylines and instead awards Festival Drop Free Spins anywhere on the board.
   */
  readonly payouts: SymbolPayoutTiers;
  readonly descriptionEn: string;
  readonly descriptionTh: string;
}

/**
 * Structured paytable metadata consumed by both the math engine and Paytable UI modal.
 * All line payouts are clearly expressed in multiples of `lineBet = totalBet / 25`.
 */
export const PAYTABLE_INFO: readonly PaytableEntry[] = [
  {
    id: 'WILD',
    tier: 'special',
    nameEn: 'Luminous Butterfly',
    nameTh: 'ผีเสื้อเรืองแสง',
    accentColor: '#00F0FF',
    payouts: { 3: 20, 4: 75, 5: 300 },
    descriptionEn:
      'Substitutes for all symbols except Golden Mainstage Vinyl Scatter. Pure Wild paylines award the top payout.',
    descriptionTh:
      'ใช้แทนสัญลักษณ์ได้ทุกชนิดยกเว้นแผ่นเสียง Scatter เรียง Wild ล้วนรับรางวัลสูงสุด',
  },
  {
    id: 'SCATTER',
    tier: 'special',
    nameEn: 'Golden Mainstage Vinyl',
    nameTh: 'แผ่นเสียงทองคำเวทีหลัก',
    accentColor: '#FFB830',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      '3+ anywhere triggers 10 Festival Drop Free Spins with x2–x20 Drop Multipliers (Retrigger: 3 = +5, 4+ = +10 Free Spins).',
    descriptionTh:
      'ปรากฏ 3+ ช่องใดก็ได้รับ 10 ฟรีสปิน Festival Drop พร้อมตัวคูณ x2–x20 (รีทริกเกอร์ 3 = +5, 4+ = +10 ฟรีสปิน)',
  },
  {
    id: 'CROWN',
    tier: 'high',
    nameEn: 'Aether Crown',
    nameTh: 'มงกุฎอีเธอร์',
    accentColor: '#FFB830',
    payouts: { 3: 15, 4: 55, 5: 200 },
    descriptionEn: 'Top high-pay headliner emblem.',
    descriptionTh: 'สัญลักษณ์รางวัลสูงระดับเฮดไลเนอร์อันดับหนึ่ง',
  },
  {
    id: 'OWL',
    tier: 'high',
    nameEn: 'Clockwork Owl',
    nameTh: 'นกฮูกจักรกล',
    accentColor: '#FFD166',
    payouts: { 3: 12, 4: 40, 5: 150 },
    descriptionEn: 'High-pay nocturnal festival guardian.',
    descriptionTh: 'สัญลักษณ์รางวัลสูงผู้พิทักษ์แห่งเทศกาลยามค่ำคืน',
  },
  {
    id: 'SYNTH',
    tier: 'high',
    nameEn: 'Mainstage Synth',
    nameTh: 'ซินธิไซเซอร์เวทีหลัก',
    accentColor: '#FF2A7A',
    payouts: { 3: 10, 4: 30, 5: 110 },
    descriptionEn: 'High-pay analog sound-rig synthesizer.',
    descriptionTh: 'สัญลักษณ์รางวัลสูงเครื่องซินธ์ขับเคลื่อนจังหวะเวทีหลัก',
  },
  {
    id: 'PRISM',
    tier: 'high',
    nameEn: 'Crystal Prism',
    nameTh: 'ปริซึมคริสตัล',
    accentColor: '#5CE1FF',
    payouts: { 3: 8, 4: 25, 5: 80 },
    descriptionEn: 'High-pay laser diffraction crystal.',
    descriptionTh: 'สัญลักษณ์รางวัลสูงคริสตัลหักเหแสงเลเซอร์',
  },
  {
    id: 'A',
    tier: 'low',
    nameEn: 'Aether Ace',
    nameTh: 'เอซอีเธอร์',
    accentColor: '#00F0FF',
    payouts: { 3: 4, 4: 12, 5: 35 },
    descriptionEn: 'Low-pay neon stage glyph.',
    descriptionTh: 'สัญลักษณ์นีออนพื้นฐานระดับสูง',
  },
  {
    id: 'K',
    tier: 'low',
    nameEn: 'Kinetic King',
    nameTh: 'คิงไคเนติก',
    accentColor: '#5CE1FF',
    payouts: { 3: 3, 4: 10, 5: 30 },
    descriptionEn: 'Low-pay neon stage glyph.',
    descriptionTh: 'สัญลักษณ์นีออนพื้นฐาน',
  },
  {
    id: 'Q',
    tier: 'low',
    nameEn: 'Quantum Queen',
    nameTh: 'ควีนควอนตัม',
    accentColor: '#FF2A7A',
    payouts: { 3: 2, 4: 8, 5: 25 },
    descriptionEn: 'Low-pay neon stage glyph.',
    descriptionTh: 'สัญลักษณ์นีออนพื้นฐาน',
  },
  {
    id: 'J',
    tier: 'low',
    nameEn: 'Joule Jack',
    nameTh: 'แจ็คจูล',
    accentColor: '#FFD166',
    payouts: { 3: 2, 4: 6, 5: 20 },
    descriptionEn: 'Low-pay neon stage glyph.',
    descriptionTh: 'สัญลักษณ์นีออนพื้นฐาน',
  },
] as const;

/** Fast O(1) lookup table for payline payout multipliers (multiples of lineBet = totalBet / 25). */
export const PAYTABLE: Readonly<Record<SymbolId, SymbolPayoutTiers>> =
  Object.fromEntries(
    PAYTABLE_INFO.map((entry) => [entry.id, entry.payouts]),
  ) as Record<SymbolId, SymbolPayoutTiers>;

export type ColumnWeights = Readonly<Record<SymbolId, number>>;
export type ReelStripWeights = readonly [
  ColumnWeights,
  ColumnWeights,
  ColumnWeights,
  ColumnWeights,
  ColumnWeights,
];

/**
 * Calibrated symbol weights per column (0..4) for Base Game initial drops.
 * Uses subtle reel-strip asymmetry (classic video slot math) to deliver:
 * - Combined Base + Free Spins RTP right around ~96.7% (inside 96.2%–97.2%)
 * - Medium-High volatility with lively ~30%–32% base hit frequency
 * - Balanced VIP Stage Pass Free Spins average payout
 */
export const BASE_INITIAL_WEIGHTS: ReelStripWeights = [
  { WILD: 1, SCATTER: 4, CROWN: 4, OWL: 5, SYNTH: 5, PRISM: 18, A: 36, K: 36, Q: 16, J: 15 },
  { WILD: 1, SCATTER: 4, CROWN: 4, OWL: 5, SYNTH: 17, PRISM: 6, A: 13, K: 14, Q: 38, J: 38 },
  { WILD: 1, SCATTER: 4, CROWN: 5, OWL: 6, SYNTH: 12, PRISM: 14, A: 24, K: 24, Q: 25, J: 25 },
  { WILD: 1, SCATTER: 4, CROWN: 3, OWL: 4, SYNTH: 8, PRISM: 11, A: 27, K: 27, Q: 28, J: 27 },
  { WILD: 1, SCATTER: 4, CROWN: 3, OWL: 4, SYNTH: 7, PRISM: 10, A: 27, K: 28, Q: 28, J: 28 },
];

/**
 * Base Game Cascading Tumble refill weights.
 */
export const BASE_CASCADE_WEIGHTS: ReelStripWeights = [
  { WILD: 1, SCATTER: 1, CROWN: 3, OWL: 4, SYNTH: 5, PRISM: 18, A: 38, K: 38, Q: 16, J: 16 },
  { WILD: 1, SCATTER: 1, CROWN: 3, OWL: 4, SYNTH: 17, PRISM: 6, A: 13, K: 14, Q: 41, J: 40 },
  { WILD: 1, SCATTER: 1, CROWN: 3, OWL: 5, SYNTH: 11, PRISM: 13, A: 26, K: 27, Q: 27, J: 26 },
  { WILD: 1, SCATTER: 1, CROWN: 2, OWL: 4, SYNTH: 7, PRISM: 11, A: 28, K: 28, Q: 29, J: 29 },
  { WILD: 1, SCATTER: 1, CROWN: 2, OWL: 3, SYNTH: 6, PRISM: 10, A: 29, K: 29, Q: 30, J: 29 },
];

/**
 * Festival Drop Free Spins initial drop weights (enriched high-energy Overdrive reels
 * active alongside x2..x20 Drop Multipliers).
 */
export const FREE_SPIN_INITIAL_WEIGHTS: ReelStripWeights = [
  { WILD: 6, SCATTER: 4, CROWN: 13, OWL: 15, SYNTH: 16, PRISM: 17, A: 14, K: 12, Q: 11, J: 12 },
  { WILD: 7, SCATTER: 4, CROWN: 13, OWL: 15, SYNTH: 16, PRISM: 17, A: 14, K: 12, Q: 11, J: 11 },
  { WILD: 7, SCATTER: 4, CROWN: 13, OWL: 15, SYNTH: 16, PRISM: 17, A: 14, K: 12, Q: 11, J: 11 },
  { WILD: 6, SCATTER: 4, CROWN: 12, OWL: 14, SYNTH: 16, PRISM: 17, A: 15, K: 12, Q: 12, J: 12 },
  { WILD: 6, SCATTER: 4, CROWN: 13, OWL: 14, SYNTH: 16, PRISM: 17, A: 15, K: 13, Q: 11, J: 11 },
];

/**
 * Festival Drop Free Spins Cascading Tumble refill weights.
 */
export const FREE_SPIN_CASCADE_WEIGHTS: ReelStripWeights = [
  { WILD: 4, SCATTER: 2, CROWN: 12, OWL: 14, SYNTH: 16, PRISM: 17, A: 15, K: 14, Q: 13, J: 13 },
  { WILD: 6, SCATTER: 2, CROWN: 13, OWL: 14, SYNTH: 16, PRISM: 17, A: 15, K: 13, Q: 13, J: 11 },
  { WILD: 6, SCATTER: 2, CROWN: 13, OWL: 14, SYNTH: 16, PRISM: 17, A: 15, K: 13, Q: 13, J: 11 },
  { WILD: 5, SCATTER: 2, CROWN: 11, OWL: 13, SYNTH: 16, PRISM: 17, A: 16, K: 14, Q: 13, J: 13 },
  { WILD: 4, SCATTER: 2, CROWN: 12, OWL: 13, SYNTH: 16, PRISM: 17, A: 16, K: 15, Q: 13, J: 12 },
];

/** Rounds a currency figure cleanly to 2 decimal places. */
export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Computes the per-line stake (`totalBet / 25`). */
export function getLineBet(totalBet: number): number {
  return totalBet / PAYLINE_COUNT;
}

/** Computes the total debit required to purchase a VIP Stage Pass. */
export function getVipStagePassCost(totalBet: number): number {
  return roundCurrency(totalBet * VIP_STAGE_PASS_MULTIPLIER);
}

/** Classifies a spin's total payout relative to its total wager into a Win Tier. */
export function classifyWinTier(totalWin: number, bet: number): WinTier {
  if (totalWin <= 0 || bet <= 0) {
    return 'NONE';
  }
  const multiple = totalWin / bet;
  if (multiple >= WIN_TIER_THRESHOLDS.EUPHORIA) {
    return 'EUPHORIA';
  }
  if (multiple >= WIN_TIER_THRESHOLDS.MEGA) {
    return 'MEGA';
  }
  if (multiple >= WIN_TIER_THRESHOLDS.BIG) {
    return 'BIG';
  }
  return 'COMBO';
}
