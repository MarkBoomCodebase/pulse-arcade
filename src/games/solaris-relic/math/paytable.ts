import type { SolarisPayingSymbolId, SolarisSymbolId, SolarisWinTier } from '../types';

export const SOLARIS_COLS = 6;
export const SOLARIS_ROWS = 5;
export const SOLARIS_MIN_MATCH = 8;

export const SOLARIS_BET_LEVELS = [1, 2, 5, 10, 20, 50, 100, 200] as const;
export type SolarisBetLevel = (typeof SOLARIS_BET_LEVELS)[number];
export const SOLARIS_DEFAULT_BET: SolarisBetLevel = 10;

/** Solar Boost Ante Bet (+25% stake = 2x Scatter trigger frequency). */
export const SOLARIS_ANTE_MULTIPLIER = 1.25;
/** Eclipse Pass Buy Feature (100x base bet = guaranteed 4+ Scatters & 15 Free Spins). */
export const SOLARIS_BUY_FEATURE_MULTIPLIER = 100;

export const SOLARIS_BASE_SCATTER_TRIGGER = 4;
export const SOLARIS_FS_RETRIGGER_SCATTERS = 3;
export const SOLARIS_FREE_SPINS_AWARD = 15;
export const SOLARIS_FREE_SPINS_RETRIGGER_AWARD = 5;
export const SOLARIS_MAX_TUMBLES = 18;

export const SOLARIS_WIN_TIER_THRESHOLDS = {
  BIG: 8,
  MEGA: 25,
  EUPHORIA: 60,
} as const;

export const SOLARIS_ALL_SYMBOLS: readonly SolarisSymbolId[] = [
  'SCATTER',
  'ORB',
  'CROWN',
  'HOURGLASS',
  'CHALICE',
  'RING',
  'RUBY',
  'AMETHYST',
  'SAPPHIRE',
  'EMERALD',
  'TOPAZ',
] as const;

export const SOLARIS_PAYING_SYMBOLS: readonly SolarisPayingSymbolId[] = [
  'CROWN',
  'HOURGLASS',
  'CHALICE',
  'RING',
  'RUBY',
  'AMETHYST',
  'SAPPHIRE',
  'EMERALD',
  'TOPAZ',
] as const;

export interface SolarisPayoutTiers {
  /** 8–9 matching symbols anywhere on the 6x5 board (multiple of total bet). */
  readonly low: number;
  /** 10–11 matching symbols anywhere on the 6x5 board (multiple of total bet). */
  readonly mid: number;
  /** 12+ matching symbols anywhere on the 6x5 board (multiple of total bet). */
  readonly high: number;
}

export interface SolarisPaytableEntry {
  readonly id: SolarisSymbolId;
  readonly tier: 'special' | 'high' | 'low';
  readonly nameEn: string;
  readonly nameTh: string;
  readonly accentColor: string;
  readonly payouts: SolarisPayoutTiers;
  readonly descriptionEn: string;
  readonly descriptionTh: string;
}

/**
 * Authentic Gates-of-Olympus-style 6x5 Pay-Anywhere paytable (multiples of base bet).
 */
export const SOLARIS_PAYTABLE_INFO: readonly SolarisPaytableEntry[] = [
  {
    id: 'SCATTER',
    tier: 'special',
    nameEn: 'Solar Eclipse Gate',
    nameTh: 'ประตูสุริยุปราคา (Scatter)',
    accentColor: '#FFB830',
    payouts: { low: 3, mid: 5, high: 100 }, // 4, 5, 6+ Scatters pay 3x, 5x, 100x bet!
    descriptionEn:
      '4+ anywhere pays 3×–100× bet and triggers 15 Eclipse Free Spins with persistent Global Multiplier! 3+ in Free Spins adds +5 spins.',
    descriptionTh:
      'ปรากฏ 4+ ช่องใดก็ได้จ่าย 3×–100× พร้อมเข้า 15 ฟรีสปินสุริยุปราคา ตัวคูณสะสมไม่รีเซ็ต! (3+ ในฟรีสปินรับเพิ่ม +5 รอบ)',
  },
  {
    id: 'ORB',
    tier: 'special',
    nameEn: 'Celestial Multiplier Orb',
    nameTh: 'ลูกแก้วตัวคูณสุริยะ (×2–×500)',
    accentColor: '#00F0FF',
    payouts: { low: 2, mid: 25, high: 500 },
    descriptionEn:
      'Drops with random ×2 to ×500 multipliers! All orbs sum together after cascades. In Free Spins, orbs permanently stack into the Global Multiplier!',
    descriptionTh:
      'สุ่มตัวคูณ ×2 ถึง ×500! รวมตัวคูณทุกเม็ดหลังคอมโบจบ และในรอบฟรีสปินจะสะสมเข้าตัวคูณรวมถาวรไม่รีเซ็ต!',
  },
  {
    id: 'CROWN',
    tier: 'high',
    nameEn: 'Imperial Sun Crown',
    nameTh: 'มงกุฎสุริยเทพ',
    accentColor: '#FFD166',
    payouts: { low: 10, mid: 25, high: 50 },
    descriptionEn: 'Top celestial relic paying up to 50× base bet before multipliers.',
    descriptionTh: 'สมบัติเทพเจ้าอันดับหนึ่ง จ่ายสูงสุด 50× ก่อนคูณลูกแก้ว',
  },
  {
    id: 'HOURGLASS',
    tier: 'high',
    nameEn: 'Astral Hourglass',
    nameTh: 'นาฬิกาทรายดาราจักร',
    accentColor: '#00F0FF',
    payouts: { low: 2.5, mid: 10, high: 25 },
    descriptionEn: 'High-pay cosmic clockwork relic.',
    descriptionTh: 'นาฬิกาทรายกลไกจักรวาลระดับสูง',
  },
  {
    id: 'CHALICE',
    tier: 'high',
    nameEn: 'Golden Sun Chalice',
    nameTh: 'จอกทองสุริยะ',
    accentColor: '#FF4B7A',
    payouts: { low: 2.0, mid: 5.0, high: 15 },
    descriptionEn: 'High-pay ruby-encrusted temple goblet.',
    descriptionTh: 'จอกศักดิ์สิทธิ์ประดับทับทิมวิหารสุริยะ',
  },
  {
    id: 'RING',
    tier: 'high',
    nameEn: 'Astrolabe Signet Ring',
    nameTh: 'แหวนตราจักรราศี',
    accentColor: '#1EF5B8',
    payouts: { low: 1.5, mid: 2.5, high: 12 },
    descriptionEn: 'High-pay solar signet ring.',
    descriptionTh: 'แหวนสุริยะประดับเพชรจักรราศี',
  },
  {
    id: 'RUBY',
    tier: 'low',
    nameEn: 'Solar Ruby',
    nameTh: 'ทับทิมสุริยะ',
    accentColor: '#FF3B6B',
    payouts: { low: 0.9, mid: 1.5, high: 9 },
    descriptionEn: 'Faceted crimson celestial jewel.',
    descriptionTh: 'อัญมณีทับทิมสีแดงเพลิง',
  },
  {
    id: 'AMETHYST',
    tier: 'low',
    nameEn: 'Astral Amethyst',
    nameTh: 'อเมทิสต์จักรวาล',
    accentColor: '#C06CFF',
    payouts: { low: 0.7, mid: 1.2, high: 7 },
    descriptionEn: 'Faceted violet nebula jewel.',
    descriptionTh: 'อัญมณีอเมทิสต์สีม่วงดาราจักร',
  },
  {
    id: 'SAPPHIRE',
    tier: 'low',
    nameEn: 'Cosmic Sapphire',
    nameTh: 'ไพลินห้วงอวกาศ',
    accentColor: '#38B6FF',
    payouts: { low: 0.5, mid: 1.0, high: 5 },
    descriptionEn: 'Faceted azure starlight jewel.',
    descriptionTh: 'อัญมณีไพลินสีฟ้าคราม',
  },
  {
    id: 'EMERALD',
    tier: 'low',
    nameEn: 'Solaris Emerald',
    nameTh: 'มรกตสุริยะ',
    accentColor: '#1EF5B8',
    payouts: { low: 0.4, mid: 0.9, high: 4 },
    descriptionEn: 'Faceted radiant emerald jewel.',
    descriptionTh: 'อัญมณีมรกตสีเขียวมรกต',
  },
  {
    id: 'TOPAZ',
    tier: 'low',
    nameEn: 'Sunburst Topaz',
    nameTh: 'บุษราคัมแสงอาทิตย์',
    accentColor: '#FFB830',
    payouts: { low: 0.25, mid: 0.75, high: 2 },
    descriptionEn: 'Faceted golden sunburst jewel.',
    descriptionTh: 'อัญมณีบุษราคัมสีทองสว่าง',
  },
] as const;

export const SOLARIS_PAYTABLE: Readonly<Record<SolarisSymbolId, SolarisPayoutTiers>> =
  Object.fromEntries(
    SOLARIS_PAYTABLE_INFO.map((entry) => [entry.id, entry.payouts]),
  ) as Record<SolarisSymbolId, SolarisPayoutTiers>;

export const SOLARIS_SYMBOL_COLORS: Readonly<Record<SolarisSymbolId, string>> =
  Object.fromEntries(
    SOLARIS_PAYTABLE_INFO.map((entry) => [entry.id, entry.accentColor]),
  ) as Record<SolarisSymbolId, string>;

/** Weighted Multiplier Orb values (authentic Gates of Olympus exponential curve up to x500!). */
export const SOLARIS_ORB_VALUES: ReadonlyArray<{ value: number; weight: number }> = [
  { value: 2, weight: 320 },
  { value: 3, weight: 220 },
  { value: 4, weight: 150 },
  { value: 5, weight: 120 },
  { value: 6, weight: 80 },
  { value: 8, weight: 60 },
  { value: 10, weight: 50 },
  { value: 12, weight: 32 },
  { value: 15, weight: 26 },
  { value: 20, weight: 18 },
  { value: 25, weight: 14 },
  { value: 50, weight: 7 },
  { value: 100, weight: 3.5 },
  { value: 250, weight: 1.2 },
  { value: 500, weight: 0.5 },
];

/**
 * Calibrated 6x5 Pay-Anywhere symbol weights (Base Game vs Eclipse Free Spins).
 * Tuned via Monte Carlo simulation for ~96.6% combined RTP & lively ~29% hit frequency.
 */
export const SOLARIS_BASE_WEIGHTS: Readonly<Record<SolarisSymbolId, number>> = {
  SCATTER: 2.32,
  ORB: 0.62,
  CROWN: 3.1,
  HOURGLASS: 5.5,
  CHALICE: 7.2,
  RING: 9.0,
  RUBY: 13.5,
  AMETHYST: 14.0,
  SAPPHIRE: 14.5,
  EMERALD: 14.9,
  TOPAZ: 15.2,
};

export const SOLARIS_FS_WEIGHTS: Readonly<Record<SolarisSymbolId, number>> = {
  SCATTER: 1.9,
  ORB: 2.95,
  CROWN: 2.9,
  HOURGLASS: 4.8,
  CHALICE: 6.4,
  RING: 8.0,
  RUBY: 14.2,
  AMETHYST: 14.8,
  SAPPHIRE: 15.4,
  EMERALD: 15.8,
  TOPAZ: 16.4,
};

export function roundSolarisCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getSolarisEffectiveBet(baseBet: number, anteBet: boolean): number {
  return anteBet ? roundSolarisCurrency(baseBet * SOLARIS_ANTE_MULTIPLIER) : baseBet;
}

export function getSolarisBuyFeatureCost(baseBet: number): number {
  return roundSolarisCurrency(baseBet * SOLARIS_BUY_FEATURE_MULTIPLIER);
}

export function classifySolarisWinTier(totalWin: number, baseBet: number): SolarisWinTier {
  if (totalWin <= 0 || baseBet <= 0) return 'NONE';
  const mult = totalWin / baseBet;
  if (mult >= SOLARIS_WIN_TIER_THRESHOLDS.EUPHORIA) return 'EUPHORIA';
  if (mult >= SOLARIS_WIN_TIER_THRESHOLDS.MEGA) return 'MEGA';
  if (mult >= SOLARIS_WIN_TIER_THRESHOLDS.BIG) return 'BIG';
  return 'COMBO';
}
