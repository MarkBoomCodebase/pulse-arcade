import type {
  CollectionSymbolId,
  TrinitySymbolId,
  TrinityWinTier,
} from '../types';

export const TRINITY_GRID_COLS = 5;
export const TRINITY_GRID_ROWS = 3;
export const TRINITY_WAYS_COUNT = 243;

/**
 * Standard 25-unit virtual bet divisor for 243-Ways payout calculation:
 * `unitPayout = paytableFactor * (bet / 25)`.
 * Every bet level in TRINITY_BET_LEVELS divides cleanly by 25 to exact 2-decimal currency.
 */
export const TRINITY_VIRTUAL_LINE_DIVISOR = 25;

/** Selectable per-spin bet levels (each has its own isolated 3-Guardian vault!). */
export const TRINITY_BET_LEVELS = [2, 5, 10, 20, 50, 100, 200] as const;
export type TrinityBetLevel = (typeof TRINITY_BET_LEVELS)[number];
export const TRINITY_DEFAULT_BET: TrinityBetLevel = 10;

/** Ante Bet ("TRINITY BOOST") increases effective stake by +25% to boost Collection & Scatter frequency. */
export const ANTE_BET_MULTIPLIER = 1.25;

/** Buy Trinity Pass costs 100x base bet for instant Dual Synergy or Triple Trinity entry. */
export const BUY_TRINITY_PASS_MULTIPLIER = 100;

/** Strict hard win cap per spin/round: 10,000x base bet. */
export const TRINITY_HARD_WIN_CAP_MULTIPLIER = 10_000;

/** Chance that a landed Collection Symbol upgrades into a rare +2 super-emblem. */
export const TRINITY_DOUBLE_EMBLEM_CHANCE = 0.08;

/** Scatter Free Spins awards (3, 4, or 5 Scatters anywhere on the 5x3 board). */
export const SCATTER_FREE_SPINS_AWARDS: Readonly<Record<3 | 4 | 5, number>> = {
  3: 8,
  4: 10,
  5: 12,
};

/** Scatter Free Spins retrigger awards during active Free Spins. */
export const SCATTER_RETRIGGER_AWARDS: Readonly<Record<3 | 4 | 5, number>> = {
  3: 5,
  4: 8,
  5: 10,
};

/** Celebration Win Tier thresholds expressed as multiples of base bet. */
export const TRINITY_WIN_TIER_THRESHOLDS = {
  BIG: 5,
  MEGA: 15,
  EUPHORIA: 35,
} as const;

export const TRINITY_HIGH_SYMBOLS: readonly TrinitySymbolId[] = [
  'CROWN',
  'INGOT',
  'LANTERN',
  'FAN',
  'DRUM',
] as const;

export const TRINITY_LOW_SYMBOLS: readonly TrinitySymbolId[] = [
  'A',
  'K',
  'Q',
  'J',
  'TEN',
] as const;

export const TRINITY_PAYING_SYMBOLS: readonly TrinitySymbolId[] = [
  ...TRINITY_HIGH_SYMBOLS,
  ...TRINITY_LOW_SYMBOLS,
] as const;

export const TRINITY_COLLECTION_SYMBOLS: readonly CollectionSymbolId[] = [
  'COL_GOLD',
  'COL_JADE',
  'COL_RUBY',
] as const;

export const TRINITY_ALL_SYMBOLS: readonly TrinitySymbolId[] = [
  'WILD',
  'SCATTER',
  'COL_GOLD',
  'COL_JADE',
  'COL_RUBY',
  'CROWN',
  'INGOT',
  'LANTERN',
  'FAN',
  'DRUM',
  'A',
  'K',
  'Q',
  'J',
  'TEN',
] as const;

export interface TrinityPayoutTiers {
  readonly 3: number;
  readonly 4: number;
  readonly 5: number;
}

export interface TrinityPaytableEntry {
  readonly id: TrinitySymbolId;
  readonly tier: 'special' | 'collection' | 'high' | 'low';
  readonly nameEn: string;
  readonly nameTh: string;
  readonly accentColor: string;
  readonly assetPath: string | null;
  /**
   * 243-Ways payout factors per winning way in multiples of `bet / 25`.
   * Zero for WILD (substitutes on reels 2–4), SCATTER (awards Free Spins), and Collection emblems.
   */
  readonly payouts: TrinityPayoutTiers;
  readonly descriptionEn: string;
  readonly descriptionTh: string;
}

export const TRINITY_PAYTABLE_INFO: readonly TrinityPaytableEntry[] = [
  {
    id: 'WILD',
    tier: 'special',
    nameEn: 'Imperial Dragon Seal Wild',
    nameTh: 'ตราประทับมังกรไวลด์',
    accentColor: '#FFB830',
    assetPath: '/assets/golden-trinity/sym-wild.jpg',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      'Appears on Reels 2, 3, and 4. Substitutes for all 10 paying symbols. Expands vertically during Jade Oracle Free Spins.',
    descriptionTh:
      'ปรากฏบนรีล 2, 3 และ 4 ใช้แทนสัญลักษณ์จ่ายรางวัลได้ทุกตัว และขยายเต็มรีลระหว่างฟรีสปินเทพธิดาหยก',
  },
  {
    id: 'SCATTER',
    tier: 'special',
    nameEn: 'Celestial Sky Pagoda Scatter',
    nameTh: 'เจดีย์สวรรค์สแคตเตอร์',
    accentColor: '#FFD166',
    assetPath: '/assets/golden-trinity/sym-scatter.jpg',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      '3, 4, or 5 anywhere awards 8, 10, or 12 Celestial Free Spins (retriggerable: +5 / +8 / +10).',
    descriptionTh:
      'ปรากฏ 3, 4 หรือ 5 ช่องใดก็ได้ รับฟรีสปิน 8, 10 หรือ 12 รอบ (รีทริกเกอร์ +5 / +8 / +10)',
  },
  {
    id: 'COL_GOLD',
    tier: 'collection',
    nameEn: 'Sovereign Solar Coin',
    nameTh: 'เหรียญสุริยะจักรพรรดิ',
    accentColor: '#FFB830',
    assetPath: '/assets/golden-trinity/sym-col-gold.jpg',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      'Octagon Gold Emblem: Adds +1 (or rare +2) to Aurelius Gold Sovereign (Target 15 -> Imperial Coin Vault up to GRAND 5,000x).',
    descriptionTh:
      'สัญลักษณ์แปดเหลี่ยมทอง: สะสม +1 (หรือ +2) ให้จักรพรรดิทองคำ (ครบ 15 เปิดคลังเหรียญทองสูงสุด GRAND 5,000x)',
  },
  {
    id: 'COL_JADE',
    tier: 'collection',
    nameEn: 'Emerald Lotus Gem',
    nameTh: 'อัญมณีบัวหยกมรกต',
    accentColor: '#10E8A0',
    assetPath: '/assets/golden-trinity/sym-col-jade.jpg',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      'Lotus Jade Emblem: Adds +1 (or rare +2) to Jadeia Jade Oracle (Target 12 -> 10 Expanding-Wild Free Spins).',
    descriptionTh:
      'สัญลักษณ์ดอกบัวหยก: สะสม +1 (หรือ +2) ให้เทพธิดาหยกมรกต (ครบ 12 รับฟรีสปิน 10 รอบพร้อมไวลด์ขยาย)',
  },
  {
    id: 'COL_RUBY',
    tier: 'collection',
    nameEn: 'Ruby Dragon Fang',
    nameTh: 'เขี้ยวมังกรทับทิม',
    accentColor: '#FF2A55',
    assetPath: '/assets/golden-trinity/sym-col-ruby.jpg',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      'Diamond Ruby Emblem: Adds +1 (or rare +2) to Ignis Crimson Dragonlord (Target 18 -> 6 Multiplier Overdrive Spins x3–x10).',
    descriptionTh:
      'สัญลักษณ์เพชรทับทิม: สะสม +1 (หรือ +2) ให้มังกรเพลิงทับทิม (ครบ 18 รับ 6 รอบตัวคูณ x3–x10)',
  },
  {
    id: 'CROWN',
    tier: 'high',
    nameEn: 'Imperial Phoenix Crown',
    nameTh: 'มงกุฎหงส์จักรพรรดิ',
    accentColor: '#FFB830',
    assetPath: '/assets/golden-trinity/sym-crown.jpg',
    payouts: { 3: 30, 4: 95, 5: 320 },
    descriptionEn: 'Highest-paying imperial 243-Ways emblem.',
    descriptionTh: 'สัญลักษณ์จ่ายรางวัล 243 วิธีสูงสุด',
  },
  {
    id: 'INGOT',
    tier: 'high',
    nameEn: 'Golden Sycee Ingot',
    nameTh: 'ตำลึงทองจักรพรรดิ',
    accentColor: '#FFD166',
    assetPath: '/assets/golden-trinity/sym-ingot.jpg',
    payouts: { 3: 24, 4: 72, 5: 240 },
    descriptionEn: 'High-pay radiant celestial sycee ingot.',
    descriptionTh: 'สัญลักษณ์รางวัลสูง ตำลึงทองสวรรค์',
  },
  {
    id: 'LANTERN',
    tier: 'high',
    nameEn: 'Palace Silk Lantern',
    nameTh: 'โคมไหมพระราชวัง',
    accentColor: '#FF2A55',
    assetPath: '/assets/golden-trinity/sym-lantern.jpg',
    payouts: { 3: 20, 4: 58, 5: 180 },
    descriptionEn: 'High-pay crimson-gold palace lantern.',
    descriptionTh: 'สัญลักษณ์รางวัลสูง โคมพระราชวังสีแดงทอง',
  },
  {
    id: 'FAN',
    tier: 'high',
    nameEn: 'Celestial Emerald Fan',
    nameTh: 'พัดหยกสวรรค์',
    accentColor: '#10E8A0',
    assetPath: '/assets/golden-trinity/sym-fan.jpg',
    payouts: { 3: 16, 4: 45, 5: 140 },
    descriptionEn: 'High-pay emerald silk folding fan.',
    descriptionTh: 'สัญลักษณ์รางวัลสูง พัดหยกมรกต',
  },
  {
    id: 'DRUM',
    tier: 'high',
    nameEn: 'Ceremonial War Drum',
    nameTh: 'กลองศึกพระราชพิธี',
    accentColor: '#FF6B4A',
    assetPath: '/assets/golden-trinity/sym-drum.jpg',
    payouts: { 3: 14, 4: 36, 5: 115 },
    descriptionEn: 'High-pay crimson-gold ceremonial drum.',
    descriptionTh: 'สัญลักษณ์รางวัลสูง กลองศึกสีชาดทอง',
  },
  {
    id: 'A',
    tier: 'low',
    nameEn: 'Imperial Ace',
    nameTh: 'เอซจักรพรรดิ',
    accentColor: '#F5D076',
    assetPath: null,
    payouts: { 3: 9, 4: 25, 5: 72 },
    descriptionEn: 'Low-pay gilded celestial royal.',
    descriptionTh: 'สัญลักษณ์พื้นฐานอักษรทอง',
  },
  {
    id: 'K',
    tier: 'low',
    nameEn: 'Imperial King',
    nameTh: 'คิงจักรพรรดิ',
    accentColor: '#E8C068',
    assetPath: null,
    payouts: { 3: 8, 4: 22, 5: 64 },
    descriptionEn: 'Low-pay gilded celestial royal.',
    descriptionTh: 'สัญลักษณ์พื้นฐานอักษรทอง',
  },
  {
    id: 'Q',
    tier: 'low',
    nameEn: 'Imperial Queen',
    nameTh: 'ควีนจักรพรรดิ',
    accentColor: '#5CE1B8',
    assetPath: null,
    payouts: { 3: 7, 4: 18, 5: 54 },
    descriptionEn: 'Low-pay gilded celestial royal.',
    descriptionTh: 'สัญลักษณ์พื้นฐานอักษรทอง',
  },
  {
    id: 'J',
    tier: 'low',
    nameEn: 'Imperial Jack',
    nameTh: 'แจ็คจักรพรรดิ',
    accentColor: '#FF6E8A',
    assetPath: null,
    payouts: { 3: 5, 4: 16, 5: 46 },
    descriptionEn: 'Low-pay gilded celestial royal.',
    descriptionTh: 'สัญลักษณ์พื้นฐานอักษรทอง',
  },
  {
    id: 'TEN',
    tier: 'low',
    nameEn: 'Imperial Ten',
    nameTh: 'สิบจักรพรรดิ',
    accentColor: '#C9B8E8',
    assetPath: null,
    payouts: { 3: 5, 4: 14, 5: 38 },
    descriptionEn: 'Low-pay gilded celestial royal.',
    descriptionTh: 'สัญลักษณ์พื้นฐานอักษรทอง',
  },
] as const;

export const TRINITY_PAYTABLE: Readonly<
  Record<TrinitySymbolId, TrinityPayoutTiers>
> = Object.fromEntries(
  TRINITY_PAYTABLE_INFO.map((entry) => [entry.id, entry.payouts]),
) as Record<TrinitySymbolId, TrinityPayoutTiers>;

export type TrinityColumnWeights = Readonly<Record<TrinitySymbolId, number>>;
export type TrinityReelStripWeights = readonly [
  TrinityColumnWeights,
  TrinityColumnWeights,
  TrinityColumnWeights,
  TrinityColumnWeights,
  TrinityColumnWeights,
];

/**
 * Calibrated Base Game weights per column (0..4, sum = 200 per col).
 * - WILD strictly appears on reels 2–4 (cols 1, 2, 3).
 * - Independent RNG per spin; balanced across Base 243-Ways + 3-Guardian Vaults + Free Spins + Jackpots.
 */
export const TRINITY_BASE_WEIGHTS: TrinityReelStripWeights = [
  {
    WILD: 0, SCATTER: 4, COL_GOLD: 1, COL_JADE: 1, COL_RUBY: 1,
    CROWN: 6, INGOT: 8, LANTERN: 11, FAN: 14, DRUM: 17,
    A: 26, K: 27, Q: 28, J: 28, TEN: 28,
  },
  {
    WILD: 6, SCATTER: 4, COL_GOLD: 1, COL_JADE: 1, COL_RUBY: 1,
    CROWN: 6, INGOT: 8, LANTERN: 11, FAN: 14, DRUM: 17,
    A: 25, K: 26, Q: 26, J: 27, TEN: 27,
  },
  {
    WILD: 8, SCATTER: 4, COL_GOLD: 2, COL_JADE: 2, COL_RUBY: 2,
    CROWN: 6, INGOT: 8, LANTERN: 11, FAN: 14, DRUM: 16,
    A: 25, K: 25, Q: 26, J: 26, TEN: 25,
  },
  {
    WILD: 6, SCATTER: 4, COL_GOLD: 1, COL_JADE: 1, COL_RUBY: 1,
    CROWN: 5, INGOT: 7, LANTERN: 10, FAN: 13, DRUM: 17,
    A: 26, K: 27, Q: 27, J: 27, TEN: 28,
  },
  {
    WILD: 0, SCATTER: 4, COL_GOLD: 1, COL_JADE: 1, COL_RUBY: 1,
    CROWN: 5, INGOT: 7, LANTERN: 10, FAN: 14, DRUM: 17,
    A: 27, K: 28, Q: 28, J: 28, TEN: 29,
  },
];

/**
 * Ante Bet (+25% stake) weights boosting Collection Symbols & Scatter probability fairly.
 */
export const TRINITY_ANTE_WEIGHTS: TrinityReelStripWeights = [
  {
    WILD: 0, SCATTER: 6, COL_GOLD: 2, COL_JADE: 2, COL_RUBY: 2,
    CROWN: 6, INGOT: 8, LANTERN: 11, FAN: 14, DRUM: 17,
    A: 25, K: 26, Q: 27, J: 27, TEN: 27,
  },
  {
    WILD: 6, SCATTER: 6, COL_GOLD: 2, COL_JADE: 2, COL_RUBY: 2,
    CROWN: 6, INGOT: 8, LANTERN: 11, FAN: 14, DRUM: 16,
    A: 24, K: 25, Q: 26, J: 26, TEN: 26,
  },
  {
    WILD: 7, SCATTER: 6, COL_GOLD: 3, COL_JADE: 3, COL_RUBY: 3,
    CROWN: 6, INGOT: 8, LANTERN: 11, FAN: 14, DRUM: 16,
    A: 23, K: 24, Q: 25, J: 25, TEN: 26,
  },
  {
    WILD: 6, SCATTER: 6, COL_GOLD: 2, COL_JADE: 2, COL_RUBY: 2,
    CROWN: 5, INGOT: 7, LANTERN: 10, FAN: 13, DRUM: 16,
    A: 25, K: 26, Q: 27, J: 27, TEN: 28,
  },
  {
    WILD: 0, SCATTER: 6, COL_GOLD: 2, COL_JADE: 2, COL_RUBY: 2,
    CROWN: 5, INGOT: 7, LANTERN: 10, FAN: 13, DRUM: 16,
    A: 26, K: 27, Q: 28, J: 28, TEN: 28,
  },
];

/**
 * Free Spins weights (Guardians vault collection pauses during Free Spins; COL_GOLD stays active
 * for instant 2x Bet payouts when guardian_gold synergy modifier is active!).
 */
export const TRINITY_FREE_SPIN_WEIGHTS: TrinityReelStripWeights = [
  {
    WILD: 0, SCATTER: 3, COL_GOLD: 3, COL_JADE: 0, COL_RUBY: 0,
    CROWN: 8, INGOT: 9, LANTERN: 12, FAN: 15, DRUM: 17,
    A: 26, K: 27, Q: 27, J: 26, TEN: 27,
  },
  {
    WILD: 9, SCATTER: 3, COL_GOLD: 3, COL_JADE: 0, COL_RUBY: 0,
    CROWN: 8, INGOT: 9, LANTERN: 12, FAN: 14, DRUM: 16,
    A: 25, K: 25, Q: 26, J: 25, TEN: 25,
  },
  {
    WILD: 10, SCATTER: 3, COL_GOLD: 3, COL_JADE: 0, COL_RUBY: 0,
    CROWN: 8, INGOT: 9, LANTERN: 12, FAN: 14, DRUM: 16,
    A: 24, K: 25, Q: 26, J: 25, TEN: 25,
  },
  {
    WILD: 9, SCATTER: 3, COL_GOLD: 3, COL_JADE: 0, COL_RUBY: 0,
    CROWN: 6, INGOT: 8, LANTERN: 11, FAN: 14, DRUM: 16,
    A: 25, K: 26, Q: 26, J: 27, TEN: 26,
  },
  {
    WILD: 0, SCATTER: 3, COL_GOLD: 3, COL_JADE: 0, COL_RUBY: 0,
    CROWN: 6, INGOT: 8, LANTERN: 11, FAN: 14, DRUM: 17,
    A: 27, K: 27, Q: 28, J: 28, TEN: 28,
  },
];

export function roundTrinityCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getTrinityUnitBet(bet: number): number {
  return bet / TRINITY_VIRTUAL_LINE_DIVISOR;
}

export function getAnteBetCost(bet: number): number {
  return roundTrinityCurrency(bet * ANTE_BET_MULTIPLIER);
}

export function getBuyTrinityPassCost(bet: number): number {
  return roundTrinityCurrency(bet * BUY_TRINITY_PASS_MULTIPLIER);
}

export function classifyTrinityWinTier(
  totalWin: number,
  bet: number,
): TrinityWinTier {
  if (totalWin <= 0 || bet <= 0) {
    return 'NONE';
  }
  const multiple = totalWin / bet;
  if (multiple >= TRINITY_WIN_TIER_THRESHOLDS.EUPHORIA) {
    return 'EUPHORIA';
  }
  if (multiple >= TRINITY_WIN_TIER_THRESHOLDS.MEGA) {
    return 'MEGA';
  }
  if (multiple >= TRINITY_WIN_TIER_THRESHOLDS.BIG) {
    return 'BIG';
  }
  return 'COMBO';
}
