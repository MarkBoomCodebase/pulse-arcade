import type {
  BeanSymbolId,
  BeanWinTier,
  BuyPassTier,
  GrandWheelWedge,
  JackpotTierId,
  PotDescriptor,
  PotId,
} from './types';

export const BEAN_GRID_COLS = 5;
export const BEAN_GRID_ROWS = 3;
export const BEAN_PAYLINE_COUNT = 25;

/** Selectable total bet levels in credits (isolated per-bet pot storage). */
export const BET_LEVELS = [1, 2, 5, 10, 20, 50, 100] as const;
export type BeanstalkBetLevel = (typeof BET_LEVELS)[number];
export const DEFAULT_BET: BeanstalkBetLevel = 10;

/** Fixed-multiplier 5-Tier Storybook Jackpots scaled linearly to active base bet. */
export const JACKPOT_MULTS: Readonly<Record<JackpotTierId, number>> = {
  MINI: 20,
  MINOR: 100,
  MAJOR: 1000,
  SUPER: 2500,
  GRAND: 5000,
};

/** Direct Feature Buy Pass pricing (multiples of base bet). */
export const BUY_PASS_MULTS: Readonly<Record<BuyPassTier, number>> = {
  SINGLE_POT: 80,
  TRIPLE_POT: 200,
};

export const POT_IDS: readonly PotId[] = ['gold', 'emerald', 'crimson'] as const;

export const POT_DESCRIPTORS: readonly PotDescriptor[] = [
  {
    id: 'gold',
    characterEn: 'Jack',
    characterTh: 'แจ็ค',
    titleEn: 'Sunlit Gold Sprout',
    titleTh: 'ถั่วทองคำเพิ่มตัวคูณ',
    featureEn: 'Boost ×2 / ×3 Coin Upgrades',
    featureTh: 'อัปเกรดเหรียญ ×2 / ×3',
    color: '#F59E0B',
    accent: '#FEF08A',
    beanSymbol: 'BEAN_GOLD',
  },
  {
    id: 'emerald',
    characterEn: 'Pip',
    characterTh: 'พิพ',
    titleEn: 'Emerald Vine Pot',
    titleTh: 'ถั่วมรกต 4 รีสปิน',
    featureEn: '4-Respin Extra Life Reset',
    featureTh: 'รีเซ็ต 4 รีสปินพิเศษ',
    color: '#10B981',
    accent: '#A7F3D0',
    beanSymbol: 'BEAN_EMERALD',
  },
  {
    id: 'crimson',
    characterEn: 'Gilda',
    characterTh: 'กิลดา',
    titleEn: 'Crimson Cloud Pot',
    titleTh: 'ถั่วทับทิมดูดเหรียญ + กงล้อ',
    featureEn: 'Collector Coin + Grand Sky Wheel',
    featureTh: 'เหรียญดูดรวม + กงล้อแกรนด์สกาย',
    color: '#E11D48',
    accent: '#FDE047',
    beanSymbol: 'BEAN_CRIMSON',
  },
] as const;

export const BEAN_TO_POT: Readonly<
  Record<'BEAN_GOLD' | 'BEAN_EMERALD' | 'BEAN_CRIMSON', PotId>
> = {
  BEAN_GOLD: 'gold',
  BEAN_EMERALD: 'emerald',
  BEAN_CRIMSON: 'crimson',
};

export const POT_TO_BEAN: Readonly<
  Record<PotId, 'BEAN_GOLD' | 'BEAN_EMERALD' | 'BEAN_CRIMSON'>
> = {
  gold: 'BEAN_GOLD',
  emerald: 'BEAN_EMERALD',
  crimson: 'BEAN_CRIMSON',
};

export function isMagicBeanSymbol(
  sym: BeanSymbolId,
): sym is 'BEAN_GOLD' | 'BEAN_EMERALD' | 'BEAN_CRIMSON' {
  return (
    sym === 'BEAN_GOLD' || sym === 'BEAN_EMERALD' || sym === 'BEAN_CRIMSON'
  );
}

/** 25 distinct storybook paylines on a 5x3 grid (row 0 = top, 1 = mid, 2 = bottom). */
export type BeanPaylinePath = readonly [number, number, number, number, number];

export const BEAN_PAYLINES: readonly BeanPaylinePath[] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 0, 0],
  [2, 2, 1, 2, 2],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2],
  [1, 0, 1, 0, 1],
  [1, 2, 1, 2, 1],
  [0, 1, 0, 1, 0],
  [2, 1, 2, 1, 2],
  [1, 1, 0, 1, 1],
  [1, 1, 2, 1, 1],
  [0, 0, 2, 0, 0],
  [2, 2, 0, 2, 2],
  [0, 2, 2, 2, 0],
  [2, 0, 0, 0, 2],
  [0, 2, 1, 2, 0],
  [2, 0, 1, 0, 2],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
] as const;

export const BEAN_PAYLINE_COLORS = [
  '#F59E0B',
  '#10B981',
  '#E11D48',
  '#38BDF8',
  '#FACC15',
] as const;

export const BEAN_ALL_SYMBOLS: readonly BeanSymbolId[] = [
  'WILD',
  'HARP',
  'EGG',
  'CAN',
  'BAG',
  'A',
  'K',
  'Q',
  'J',
  'BEAN_GOLD',
  'BEAN_EMERALD',
  'BEAN_CRIMSON',
  'WHEEL',
] as const;

export interface BeanSymbolPayouts {
  readonly 3: number;
  readonly 4: number;
  readonly 5: number;
}

export interface BeanPaytableEntry {
  readonly id: BeanSymbolId;
  readonly tier: 'special' | 'bean' | 'high' | 'low';
  readonly nameEn: string;
  readonly nameTh: string;
  readonly accentColor: string;
  readonly assetPath: string | null;
  /** Payout multipliers in multiples of `lineBet = totalBet / 25`. */
  readonly payouts: BeanSymbolPayouts;
  readonly descriptionEn: string;
  readonly descriptionTh: string;
}

/**
 * Storybook base paytable calibrated for ~25%–27% Base Game RTP (frequent small rhythm hits
 * plus ~55% Magic Bean fly-up activity feeding the feature-heavy 70.5% Hold & Win engine).
 */
export const BEAN_PAYTABLE_INFO: readonly BeanPaytableEntry[] = [
  {
    id: 'WILD',
    tier: 'special',
    nameEn: 'Golden Beanstalk Wild',
    nameTh: 'ไวลด์ต้นถั่วทองคำ',
    accentColor: '#F59E0B',
    assetPath: '/assets/beanstalk-fortune/sym-wild.png',
    payouts: { 3: 55, 4: 180, 5: 500 },
    descriptionEn:
      'Substitutes for all paying storybook symbols (excluding Magic Bean Tokens and Sky Wheel).',
    descriptionTh:
      'ใช้แทนสัญลักษณ์จ่ายรางวัลได้ทุกตัว ยกเว้นถั่ววิเศษและสัญลักษณ์กงล้อ',
  },
  {
    id: 'HARP',
    tier: 'high',
    nameEn: 'Enchanted Golden Harp',
    nameTh: 'พิณทองคำวิเศษ',
    accentColor: '#F59E0B',
    assetPath: '/assets/beanstalk-fortune/sym-harp.png',
    payouts: { 3: 38, 4: 115, 5: 350 },
    descriptionEn: 'Top-paying storybook heirloom.',
    descriptionTh: 'สัญลักษณ์รางวัลสูงสุดแห่งปราสาทเมฆทอง',
  },
  {
    id: 'EGG',
    tier: 'high',
    nameEn: 'Golden Goose Egg',
    nameTh: 'ไข่ห่านทองคำ',
    accentColor: '#FACC15',
    assetPath: '/assets/beanstalk-fortune/sym-egg.png',
    payouts: { 3: 28, 4: 85, 5: 260 },
    descriptionEn: 'High-pay gleaming golden goose egg.',
    descriptionTh: 'สัญลักษณ์รางวัลสูง ไข่ห่านทองคำเปล่งประกาย',
  },
  {
    id: 'CAN',
    tier: 'high',
    nameEn: 'Magic Watering Can',
    nameTh: 'บัวรดน้ำวิเศษ',
    accentColor: '#10B981',
    assetPath: '/assets/beanstalk-fortune/sym-watering-can.png',
    payouts: { 3: 21, 4: 62, 5: 190 },
    descriptionEn: 'High-pay enchanted emerald watering can.',
    descriptionTh: 'สัญลักษณ์รางวัลสูง บัวรดน้ำเร่งต้นถั่ววิเศษ',
  },
  {
    id: 'BAG',
    tier: 'high',
    nameEn: 'Royal Gold Coin Sack',
    nameTh: 'ถุงเหรียญทองคำ',
    accentColor: '#F97316',
    assetPath: '/assets/beanstalk-fortune/sym-bag.png',
    payouts: { 3: 16, 4: 48, 5: 145 },
    descriptionEn: 'High-pay overflowing storybook coin pouch.',
    descriptionTh: 'สัญลักษณ์รางวัลสูง ถุงเหรียญทองจากยอดเมฆ',
  },
  {
    id: 'A',
    tier: 'low',
    nameEn: 'Storybook Ace',
    nameTh: 'เอซนิทาน',
    accentColor: '#F59E0B',
    assetPath: null,
    payouts: { 3: 9, 4: 24, 5: 70 },
    descriptionEn: 'Low-pay gilded wooden royal.',
    descriptionTh: 'สัญลักษณ์พื้นฐานอักษรไม้สลักทอง',
  },
  {
    id: 'K',
    tier: 'low',
    nameEn: 'Storybook King',
    nameTh: 'คิงนิทาน',
    accentColor: '#10B981',
    assetPath: null,
    payouts: { 3: 7, 4: 20, 5: 60 },
    descriptionEn: 'Low-pay gilded wooden royal.',
    descriptionTh: 'สัญลักษณ์พื้นฐานอักษรไม้สลักทอง',
  },
  {
    id: 'Q',
    tier: 'low',
    nameEn: 'Storybook Queen',
    nameTh: 'ควีนนิทาน',
    accentColor: '#E11D48',
    assetPath: null,
    payouts: { 3: 6, 4: 16, 5: 48 },
    descriptionEn: 'Low-pay gilded wooden royal.',
    descriptionTh: 'สัญลักษณ์พื้นฐานอักษรไม้สลักทอง',
  },
  {
    id: 'J',
    tier: 'low',
    nameEn: 'Storybook Jack',
    nameTh: 'แจ็คนิทาน',
    accentColor: '#38BDF8',
    assetPath: null,
    payouts: { 3: 5, 4: 14, 5: 38 },
    descriptionEn: 'Low-pay gilded wooden royal.',
    descriptionTh: 'สัญลักษณ์พื้นฐานอักษรไม้สลักทอง',
  },
  {
    id: 'BEAN_GOLD',
    tier: 'bean',
    nameEn: 'Gold Magic Bean',
    nameTh: 'เมล็ดถั่วทองคำ',
    accentColor: '#F59E0B',
    assetPath: '/assets/beanstalk-fortune/bean-gold.png',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      'Flies up to Jack (Gold Pot) and rolls a Pot Burst for Hold & Win with ×2 / ×3 Coin Boosts!',
    descriptionTh:
      'ลอยขึ้นสู่กระถางแจ็ค (ทอง) ลุ้นแตกโบนัส Hold & Win พร้อมบูสต์เหรียญ ×2 / ×3!',
  },
  {
    id: 'BEAN_EMERALD',
    tier: 'bean',
    nameEn: 'Emerald Magic Bean',
    nameTh: 'เมล็ดถั่วมรกต',
    accentColor: '#10B981',
    assetPath: '/assets/beanstalk-fortune/bean-emerald.png',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      'Flies up to Pip (Emerald Pot) and rolls a Pot Burst for Hold & Win with 4-Respin Extra Life!',
    descriptionTh:
      'ลอยขึ้นสู่กระถางพิพ (มรกต) ลุ้นแตกโบนัส Hold & Win พร้อมรีเซ็ต 4 รีสปิน!',
  },
  {
    id: 'BEAN_CRIMSON',
    tier: 'bean',
    nameEn: 'Crimson Magic Bean',
    nameTh: 'เมล็ดถั่วทับทิม',
    accentColor: '#E11D48',
    assetPath: '/assets/beanstalk-fortune/bean-crimson.png',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      'Flies up to Gilda (Crimson Pot) and rolls a Pot Burst for Collector Coins + Grand Sky Wheel!',
    descriptionTh:
      'ลอยขึ้นสู่กระถางกิลดา (ทับทิม) ลุ้นแตกโบนัสเหรียญดูดรวม + กงล้อแกรนด์สกาย!',
  },
  {
    id: 'WHEEL',
    tier: 'special',
    nameEn: 'Grand Sky Wheel Emblem',
    nameTh: 'สัญลักษณ์กงล้อแกรนด์สกาย',
    accentColor: '#FACC15',
    assetPath: '/assets/beanstalk-fortune/sym-wheel.png',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      '3 anywhere launches Crimson Hold & Win with an instant Grand Sky Wheel spin!',
    descriptionTh:
      'ปรากฏ 3 ช่องใดก็ได้ เข้าสู่โบนัส Hold & Win พร้อมสิทธิ์หมุนกงล้อแกรนด์สกายทันที!',
  },
] as const;

export const BEAN_PAYTABLE: Readonly<Record<BeanSymbolId, BeanSymbolPayouts>> =
  Object.fromEntries(
    BEAN_PAYTABLE_INFO.map((entry) => [entry.id, entry.payouts]),
  ) as Record<BeanSymbolId, BeanSymbolPayouts>;

/**
 * 10 colorful storybook wedges for the interactive Grand Sky Wheel.
 * Total weight = 10,000 bps (100.00%).
 */
export const GRAND_WHEEL_WEDGES: readonly GrandWheelWedge[] = [
  {
    id: 'cash_10x',
    labelEn: '10× BET',
    labelTh: '10× เดิมพัน',
    kind: 'cash',
    mult: 10,
    color: '#0EA5E9',
    accent: '#BAE6FD',
    weight: 3177,
  },
  {
    id: 'jp_mini',
    labelEn: 'MINI 20×',
    labelTh: 'MINI 20×',
    kind: 'jackpot',
    tier: 'MINI',
    mult: JACKPOT_MULTS.MINI,
    color: '#10B981',
    accent: '#A7F3D0',
    weight: 1850,
  },
  {
    id: 'cash_15x',
    labelEn: '15× BET',
    labelTh: '15× เดิมพัน',
    kind: 'cash',
    mult: 15,
    color: '#8B5CF6',
    accent: '#DDD6FE',
    weight: 2250,
  },
  {
    id: 'upgrade_all',
    labelEn: '×2 ALL COINS',
    labelTh: '×2 ทุกเหรียญ',
    kind: 'upgrade_all',
    mult: 2,
    color: '#F59E0B',
    accent: '#FEF08A',
    weight: 1120,
  },
  {
    id: 'cash_25x',
    labelEn: '25× BET',
    labelTh: '25× เดิมพัน',
    kind: 'cash',
    mult: 25,
    color: '#EC4899',
    accent: '#FBCFE8',
    weight: 1050,
  },
  {
    id: 'jp_minor',
    labelEn: 'MINOR 100×',
    labelTh: 'MINOR 100×',
    kind: 'jackpot',
    tier: 'MINOR',
    mult: JACKPOT_MULTS.MINOR,
    color: '#0284C7',
    accent: '#7DD3FC',
    weight: 160,
  },
  {
    id: 'cash_40x',
    labelEn: '40× BET',
    labelTh: '40× เดิมพัน',
    kind: 'cash',
    mult: 40,
    color: '#F97316',
    accent: '#FED7AA',
    weight: 380,
  },
  {
    id: 'jp_major',
    labelEn: 'MAJOR 1000×',
    labelTh: 'MAJOR 1000×',
    kind: 'jackpot',
    tier: 'MAJOR',
    mult: JACKPOT_MULTS.MAJOR,
    color: '#7C3AED',
    accent: '#E9D5FF',
    weight: 10,
  },
  {
    id: 'jp_super',
    labelEn: 'SUPER 2500×',
    labelTh: 'SUPER 2500×',
    kind: 'jackpot',
    tier: 'SUPER',
    mult: JACKPOT_MULTS.SUPER,
    color: '#DC2626',
    accent: '#FECACA',
    weight: 2,
  },
  {
    id: 'jp_grand',
    labelEn: 'GRAND 5000×',
    labelTh: 'GRAND 5000×',
    kind: 'jackpot',
    tier: 'GRAND',
    mult: JACKPOT_MULTS.GRAND,
    color: '#D97706',
    accent: '#FEF08A',
    weight: 1,
  },
] as const;

export type BeanColumnWeights = Readonly<Record<BeanSymbolId, number>>;
export type BeanReelStripWeights = readonly [
  BeanColumnWeights,
  BeanColumnWeights,
  BeanColumnWeights,
  BeanColumnWeights,
  BeanColumnWeights,
];

/**
 * Calibrated Base Game reel weights (sum = 180 per column):
 * - ~55% of base spins land >= 1 Magic Bean Token (keeping all 3 top characters bouncing!).
 * - Subtle reel-strip asymmetry produces a lively ~26%–30% base hit rate with ~25%–27% Base RTP.
 */
export const BEAN_BASE_WEIGHTS: BeanReelStripWeights = [
  {
    WILD: 1, HARP: 5, EGG: 7, CAN: 9, BAG: 18,
    A: 45, K: 45, Q: 20, J: 20,
    BEAN_GOLD: 3, BEAN_EMERALD: 3, BEAN_CRIMSON: 3, WHEEL: 1,
  },
  {
    WILD: 2, HARP: 5, EGG: 7, CAN: 18, BAG: 9,
    A: 19, K: 20, Q: 45, J: 45,
    BEAN_GOLD: 3, BEAN_EMERALD: 3, BEAN_CRIMSON: 3, WHEEL: 1,
  },
  {
    WILD: 2, HARP: 6, EGG: 8, CAN: 13, BAG: 14,
    A: 31, K: 31, Q: 31, J: 31,
    BEAN_GOLD: 4, BEAN_EMERALD: 4, BEAN_CRIMSON: 4, WHEEL: 1,
  },
  {
    WILD: 2, HARP: 4, EGG: 6, CAN: 11, BAG: 13,
    A: 33, K: 33, Q: 34, J: 34,
    BEAN_GOLD: 3, BEAN_EMERALD: 3, BEAN_CRIMSON: 3, WHEEL: 1,
  },
  {
    WILD: 1, HARP: 4, EGG: 6, CAN: 10, BAG: 12,
    A: 34, K: 34, Q: 35, J: 35,
    BEAN_GOLD: 3, BEAN_EMERALD: 3, BEAN_CRIMSON: 3, WHEEL: 0,
  },
];

export function roundBeanCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getBuyPassCost(bet: number, tier: BuyPassTier): number {
  return roundBeanCurrency(bet * BUY_PASS_MULTS[tier]);
}

export function getBeanJackpotValues(
  bet: number,
): Record<JackpotTierId, number> {
  return {
    MINI: roundBeanCurrency(bet * JACKPOT_MULTS.MINI),
    MINOR: roundBeanCurrency(bet * JACKPOT_MULTS.MINOR),
    MAJOR: roundBeanCurrency(bet * JACKPOT_MULTS.MAJOR),
    SUPER: roundBeanCurrency(bet * JACKPOT_MULTS.SUPER),
    GRAND: roundBeanCurrency(bet * JACKPOT_MULTS.GRAND),
  };
}

export function classifyBeanWinTier(totalWin: number, bet: number): BeanWinTier {
  if (totalWin <= 0 || bet <= 0) return 'NONE';
  const mult = totalWin / bet;
  if (mult >= 35) return 'EUPHORIA';
  if (mult >= 15) return 'MEGA';
  if (mult >= 5) return 'BIG';
  return 'COMBO';
}
