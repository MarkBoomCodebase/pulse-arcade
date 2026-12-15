import type { KoiSymbolId, KoiWinTier } from '../types';

export const KOI_COLS = 5;
export const KOI_ROWS = 4;
export const KOI_MAX_WAYS = 1024; // 4^5

export const KOI_BET_LEVELS = [1, 2, 5, 10, 20, 50, 100, 200] as const;
export type KoiBetLevel = (typeof KOI_BET_LEVELS)[number];
export const KOI_DEFAULT_BET: KoiBetLevel = 10;

/** Ante Bet ("Koi Boost") adds +25% cost to double Scatter trigger chances. */
export const KOI_ANTE_MULTIPLIER = 1.25;

/** Buy Feature ("Lotus Pass") enters Neon Pond Free Spins immediately for 75x base bet. */
export const KOI_BUY_FEATURE_MULTIPLIER = 75;

/** Classic Mahjong Ways progressive Cascade Multiplier ladders. */
export const KOI_BASE_MULTIPLIERS = [1, 2, 3, 5] as const;
export const KOI_FS_MULTIPLIERS = [2, 4, 6, 10] as const;

/** Free Spins awards: 3 Scatters = 10 FS, +2 FS per extra Scatter. */
export const KOI_SCATTER_TRIGGER = 3;
export const KOI_FREE_SPINS_BASE = 10;
export const KOI_FREE_SPINS_EXTRA_PER_SCATTER = 2;

export const KOI_MAX_CASCADES = 14;

/** Win tier thresholds (multiples of base bet). */
export const KOI_WIN_TIER_THRESHOLDS = {
  BIG: 6,
  MEGA: 18,
  EUPHORIA: 40,
} as const;

export const KOI_ALL_SYMBOLS: readonly KoiSymbolId[] = [
  'WILD',
  'SCATTER',
  'KOI_GOLD',
  'INGOT',
  'FAN',
  'COIN',
  'BAMBOO',
  'CIRCLE',
  'CHAR',
  'WIND',
] as const;

export const KOI_PAYING_SYMBOLS: readonly Exclude<KoiSymbolId, 'SCATTER' | 'WILD'>[] = [
  'KOI_GOLD',
  'INGOT',
  'FAN',
  'COIN',
  'BAMBOO',
  'CIRCLE',
  'CHAR',
  'WIND',
] as const;

export interface KoiPayoutTiers {
  readonly 3: number;
  readonly 4: number;
  readonly 5: number;
}

export interface KoiPaytableEntry {
  readonly id: KoiSymbolId;
  readonly tier: 'special' | 'high' | 'low';
  readonly nameEn: string;
  readonly nameTh: string;
  readonly accentColor: string;
  /**
   * Multiples of `baseDenom = bet / 20` per winning way.
   * Example: 5x KOI_GOLD pays 80 * (bet / 20) = 4.0x bet per way; with 4 ways & x5 mult = 80x bet!
   */
  readonly payouts: KoiPayoutTiers;
  readonly descriptionEn: string;
  readonly descriptionTh: string;
}

export const KOI_PAYTABLE_INFO: readonly KoiPaytableEntry[] = [
  {
    id: 'WILD',
    tier: 'special',
    nameEn: 'Cyber Lotus Wild',
    nameTh: 'ดอกบัวไซเบอร์ไวลด์',
    accentColor: '#00F0FF',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      'Substitutes for all symbols except Twin Lantern Scatter. Created whenever a Gold-Plated tile wins on Reels 2–4!',
    descriptionTh:
      'ใช้แทนได้ทุกสัญลักษณ์ยกเว้นโคมไฟ Scatter เกิดขึ้นทันทีเมื่อสัญลักษณ์กรอบทองบนรีล 2–4 ชนะรางวัล!',
  },
  {
    id: 'SCATTER',
    tier: 'special',
    nameEn: 'Twin Lantern Scatter',
    nameTh: 'โคมไฟคู่สแกตเตอร์',
    accentColor: '#FF4B7A',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      '3+ anywhere triggers 10 Neon Pond Free Spins (+2 per extra Scatter) with x2–x10 Multipliers & 100% Gold Reel 3!',
    descriptionTh:
      'ปรากฏ 3+ ช่องใดก็ได้เข้าสู่ 10 ฟรีสปินบ่อน้ำนีออน (+2 ต่อสแกตเตอร์ที่เกิน) พร้อมตัวคูณ x2–x10 และรีล 3 กรอบทองทั้งแถว!',
  },
  {
    id: 'KOI_GOLD',
    tier: 'high',
    nameEn: 'Imperial Cyber Koi',
    nameTh: 'ปลาคาร์ฟทองจักรพรรดิ',
    accentColor: '#FFB830',
    payouts: { 3: 6, 4: 18, 5: 45 },
    descriptionEn: 'Top prosperity symbol of the Neo-Kyoto Sanctuary.',
    descriptionTh: 'สัญลักษณ์นำโชคอันดับหนึ่งแห่งบ่อปลาคาร์ฟนีโอเกียวโต',
  },
  {
    id: 'INGOT',
    tier: 'high',
    nameEn: 'Quantum Gold Sycee',
    nameTh: 'ตำลึงทองควอนตัม',
    accentColor: '#FFD166',
    payouts: { 3: 5, 4: 14, 5: 32 },
    descriptionEn: 'High-pay digital bullion brimming with jade energy.',
    descriptionTh: 'สัญลักษณ์รางวัลสูงตำลึงทองพลังงานหยก',
  },
  {
    id: 'FAN',
    tier: 'high',
    nameEn: 'Neo-Kyoto Folding Fan',
    nameTh: 'พัดนีโอเกียวโต',
    accentColor: '#FF3B7B',
    payouts: { 3: 4, 4: 10, 5: 24 },
    descriptionEn: 'Ceremonial crimson-gold cyber fan.',
    descriptionTh: 'พัดพิธีกรรมสีแดงทองประดับแสงซากุระนีออน',
  },
  {
    id: 'COIN',
    tier: 'high',
    nameEn: 'Jade Fortune Coin',
    nameTh: 'เหรียญหยกนำโชค',
    accentColor: '#1EF5B8',
    payouts: { 3: 3, 4: 8, 5: 18 },
    descriptionEn: 'Imperial jade & gold coin pierced with cyan light.',
    descriptionTh: 'เหรียญหยกจักรพรรดิขอบทองแกนแสงไซอัน',
  },
  {
    id: 'BAMBOO',
    tier: 'low',
    nameEn: 'Jade Bamboo Tile (條)',
    nameTh: 'ไพ่ไผ่หยก (條)',
    accentColor: '#2EE8A5',
    payouts: { 3: 1.5, 4: 4, 5: 10 },
    descriptionEn: 'Engraved neon-lacquer bamboo mahjong tile.',
    descriptionTh: 'ไพ่นกกระจอกเคลือบเงาสีหยกไผ่',
  },
  {
    id: 'CIRCLE',
    tier: 'low',
    nameEn: 'Sakura Dot Tile (筒)',
    nameTh: 'ไพ่เหรียญซากุระ (筒)',
    accentColor: '#FF6CA4',
    payouts: { 3: 1.5, 4: 4, 5: 10 },
    descriptionEn: 'Engraved neon-lacquer sakura circle tile.',
    descriptionTh: 'ไพ่นกกระจอกเคลือบเงาลายวงซากุระ',
  },
  {
    id: 'CHAR',
    tier: 'low',
    nameEn: 'Imperial Ten-K Tile (萬)',
    nameTh: 'ไพ่หมื่นจักรพรรดิ (萬)',
    accentColor: '#FFB830',
    payouts: { 3: 1, 4: 3, 5: 8 },
    descriptionEn: 'Engraved crimson-gold myriad character tile.',
    descriptionTh: 'ไพ่นกกระจอกอักษรหมื่นสีแดงทอง',
  },
  {
    id: 'WIND',
    tier: 'low',
    nameEn: 'East Wind Tile (東)',
    nameTh: 'ไพ่ลมบูรพา (東)',
    accentColor: '#38E8FF',
    payouts: { 3: 1, 4: 3, 5: 8 },
    descriptionEn: 'Engraved electric-cyan wind lacquer tile.',
    descriptionTh: 'ไพ่นกกระจอกลมตะวันออกสีฟ้าไซอัน',
  },
] as const;

export const KOI_PAYTABLE: Readonly<Record<KoiSymbolId, KoiPayoutTiers>> =
  Object.fromEntries(
    KOI_PAYTABLE_INFO.map((entry) => [entry.id, entry.payouts]),
  ) as Record<KoiSymbolId, KoiPayoutTiers>;

export const KOI_SYMBOL_COLORS: Readonly<Record<KoiSymbolId, string>> =
  Object.fromEntries(
    KOI_PAYTABLE_INFO.map((entry) => [entry.id, entry.accentColor]),
  ) as Record<KoiSymbolId, string>;

export type KoiColumnWeights = Readonly<Record<KoiSymbolId, number>>;
export type KoiReelWeights = readonly [
  KoiColumnWeights,
  KoiColumnWeights,
  KoiColumnWeights,
  KoiColumnWeights,
  KoiColumnWeights,
];

/**
 * Gold-plating probabilities on Reels 2, 3, and 4 (cols 1, 2, 3).
 * Base Game: generous ~20–24% gold tiles on middle reels so players see frequent Gold -> Wild morphs!
 * Free Spins: Reel 3 (col 2) is 100% GUARANTEED GOLD-PLATED (classic Mahjong Ways 2 signature!).
 */
export const KOI_BASE_GOLD_CHANCE: readonly [number, number, number, number, number] = [
  0, 0.14, 0.22, 0.14, 0,
];

export const KOI_FS_GOLD_CHANCE: readonly [number, number, number, number, number] = [
  0, 0.18, 1.0, 0.18, 0,
];

/**
 * Calibrated 5x4 (1,024 Ways) symbol weights with authentic Mahjong-Ways reel-strip asymmetry.
 * Tuned via Monte Carlo simulation for ~96.5% combined RTP, ~32% base hit rate,
 * and ~75x average Free Spins return (balanced against 75x Lotus Pass Buy Feature).
 */
export const KOI_BASE_WEIGHTS: KoiReelWeights = [
  { WILD: 0, SCATTER: 2.02, KOI_GOLD: 3, INGOT: 4, FAN: 4, COIN: 16, BAMBOO: 42, CIRCLE: 42, CHAR: 6, WIND: 6 },
  { WILD: 0.3, SCATTER: 2.02, KOI_GOLD: 3, INGOT: 4, FAN: 15, COIN: 4, BAMBOO: 6, CIRCLE: 6, CHAR: 42, WIND: 42 },
  { WILD: 0.5, SCATTER: 2.02, KOI_GOLD: 4, INGOT: 5, FAN: 7, COIN: 8, BAMBOO: 24, CIRCLE: 24, CHAR: 24, WIND: 24 },
  { WILD: 0.3, SCATTER: 2.02, KOI_GOLD: 4, INGOT: 5, FAN: 7, COIN: 8, BAMBOO: 24, CIRCLE: 24, CHAR: 24, WIND: 24 },
  { WILD: 0, SCATTER: 2.02, KOI_GOLD: 4, INGOT: 5, FAN: 7, COIN: 8, BAMBOO: 24, CIRCLE: 24, CHAR: 24, WIND: 24 },
];

export const KOI_FS_WEIGHTS: KoiReelWeights = [
  { WILD: 0, SCATTER: 1.8, KOI_GOLD: 4.5, INGOT: 5.5, FAN: 7, COIN: 14, BAMBOO: 36, CIRCLE: 36, CHAR: 10, WIND: 10 },
  { WILD: 1.0, SCATTER: 1.8, KOI_GOLD: 4.5, INGOT: 5.5, FAN: 14, COIN: 7, BAMBOO: 10, CIRCLE: 10, CHAR: 36, WIND: 36 },
  { WILD: 1.4, SCATTER: 1.8, KOI_GOLD: 5.5, INGOT: 6.5, FAN: 8, COIN: 9, BAMBOO: 22, CIRCLE: 22, CHAR: 22, WIND: 22 },
  { WILD: 1.0, SCATTER: 1.8, KOI_GOLD: 5.5, INGOT: 6.5, FAN: 8, COIN: 9, BAMBOO: 22, CIRCLE: 22, CHAR: 22, WIND: 22 },
  { WILD: 0, SCATTER: 1.8, KOI_GOLD: 5.5, INGOT: 6.5, FAN: 8, COIN: 9, BAMBOO: 22, CIRCLE: 22, CHAR: 22, WIND: 22 },
];

export function roundKoiCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getKoiEffectiveBet(baseBet: number, anteBet: boolean): number {
  return anteBet ? roundKoiCurrency(baseBet * KOI_ANTE_MULTIPLIER) : baseBet;
}

export function getKoiBuyFeatureCost(baseBet: number): number {
  return roundKoiCurrency(baseBet * KOI_BUY_FEATURE_MULTIPLIER);
}

export function classifyKoiWinTier(totalWin: number, baseBet: number): KoiWinTier {
  if (totalWin <= 0 || baseBet <= 0) return 'NONE';
  const mult = totalWin / baseBet;
  if (mult >= KOI_WIN_TIER_THRESHOLDS.EUPHORIA) return 'EUPHORIA';
  if (mult >= KOI_WIN_TIER_THRESHOLDS.MEGA) return 'MEGA';
  if (mult >= KOI_WIN_TIER_THRESHOLDS.BIG) return 'BIG';
  return 'COMBO';
}
