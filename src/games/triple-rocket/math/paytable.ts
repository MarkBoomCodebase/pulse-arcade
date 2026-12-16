import type {
  GrandWheelWedge,
  JackpotTierId,
  RocketBuyPassTier,
  RocketDescriptor,
  RocketId,
  RocketSymbolId,
  RocketWinTier,
} from './types';

export const ROCKET_GRID_COLS = 5;
export const ROCKET_GRID_ROWS = 3;
export const ROCKET_PAYLINE_COUNT = 25;

/** Selectable total bet levels in credits (isolated per-bet 3-rocket storage). */
export const BET_LEVELS = [1, 2, 5, 10, 20, 50, 100] as const;
export type TripleRocketBetLevel = (typeof BET_LEVELS)[number];
export const DEFAULT_BET: TripleRocketBetLevel = 10;

/** Fixed-multiplier 5-Tier Imperial Firework Jackpots scaled linearly to active base bet. */
export const JACKPOT_MULTS: Readonly<Record<JackpotTierId, number>> = {
  MINI: 20,
  MINOR: 100,
  MAJOR: 1000,
  SUPER: 2500,
  GRAND: 5000,
};

/** Direct Feature Buy Pass pricing (multiples of base bet). */
export const BUY_PASS_MULTS: Readonly<Record<RocketBuyPassTier, number>> = {
  SINGLE_ROCKET: 80,
  TRIPLE_POP: 200,
};

export const ROCKET_IDS: readonly RocketId[] = ['purple', 'red', 'green'] as const;

export const ROCKET_DESCRIPTORS: readonly RocketDescriptor[] = [
  {
    id: 'purple',
    badgeEn: 'ULTRA SPINS',
    badgeTh: 'อัลตร้าสปิน',
    titleEn: 'Royal Phoenix Rocket',
    titleTh: 'จรวดหงส์ม่วงเพิ่มตัวคูณ',
    featureEn: 'Boost ×2 / ×3 Locked Coin Upgrades',
    featureTh: 'อัปเกรดเหรียญ ×2 / ×3 บนกระดาน',
    color: '#A855F7',
    accent: '#F5D0FE',
    tokenSymbol: 'ROCKET_PURPLE',
  },
  {
    id: 'red',
    badgeEn: 'DOUBLE UP',
    badgeTh: 'ดับเบิ้ลอัป',
    titleEn: 'Imperial Dragon Rocket',
    titleTh: 'จรวดมังกรแดงดูดเหรียญ + กงล้อ',
    featureEn: 'Collector Coin + Grand Firework Wheel',
    featureTh: 'เหรียญดูดรวม + กงล้อดอกไม้ไฟแกรนด์',
    color: '#E11D48',
    accent: '#FDE047',
    tokenSymbol: 'ROCKET_RED',
  },
  {
    id: 'green',
    badgeEn: 'EXTRA SPINS',
    badgeTh: 'เอ็กซ์ตร้าสปิน',
    titleEn: 'Jade Lion Rocket',
    titleTh: 'จรวดสิงโตหยก 4 รีสปิน',
    featureEn: '4-Respin Extra Life Reset',
    featureTh: 'รีเซ็ต 4 รีสปินพิเศษ + เหรียญเริ่มต้นจัดเต็ม',
    color: '#10B981',
    accent: '#A7F3D0',
    tokenSymbol: 'ROCKET_GREEN',
  },
] as const;

export const TOKEN_TO_ROCKET: Readonly<
  Record<'ROCKET_PURPLE' | 'ROCKET_RED' | 'ROCKET_GREEN', RocketId>
> = {
  ROCKET_PURPLE: 'purple',
  ROCKET_RED: 'red',
  ROCKET_GREEN: 'green',
};

export const ROCKET_TO_TOKEN: Readonly<
  Record<RocketId, 'ROCKET_PURPLE' | 'ROCKET_RED' | 'ROCKET_GREEN'>
> = {
  purple: 'ROCKET_PURPLE',
  red: 'ROCKET_RED',
  green: 'ROCKET_GREEN',
};

export function isRocketTokenSymbol(
  sym: RocketSymbolId,
): sym is 'ROCKET_PURPLE' | 'ROCKET_RED' | 'ROCKET_GREEN' {
  return (
    sym === 'ROCKET_PURPLE' ||
    sym === 'ROCKET_RED' ||
    sym === 'ROCKET_GREEN'
  );
}

/** 25 distinct imperial paylines on a 5x3 grid (row 0 = top, 1 = mid, 2 = bottom). */
export type RocketPaylinePath = readonly [number, number, number, number, number];

export const ROCKET_PAYLINES: readonly RocketPaylinePath[] = [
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

export const ROCKET_PAYLINE_COLORS = [
  '#FFD24C',
  '#C044FF',
  '#FF2E4D',
  '#10F28A',
  '#FF9E2C',
] as const;

export const ROCKET_ALL_SYMBOLS: readonly RocketSymbolId[] = [
  'WILD',
  'DRUM',
  'FROG',
  'FAN',
  'ENVELOPE',
  'A',
  'K',
  'Q',
  'J',
  'ROCKET_PURPLE',
  'ROCKET_RED',
  'ROCKET_GREEN',
  'WHEEL',
] as const;

export interface RocketSymbolPayouts {
  readonly 3: number;
  readonly 4: number;
  readonly 5: number;
}

export interface RocketPaytableEntry {
  readonly id: RocketSymbolId;
  readonly tier: 'special' | 'rocket' | 'high' | 'low';
  readonly nameEn: string;
  readonly nameTh: string;
  readonly accentColor: string;
  readonly assetPath: string | null;
  /** Payout multipliers in multiples of `lineBet = totalBet / 25`. */
  readonly payouts: RocketSymbolPayouts;
  readonly descriptionEn: string;
  readonly descriptionTh: string;
}

/**
 * Imperial festival paytable calibrated for ~26% Base Game RTP (lively ~30.6% hit rate
 * plus ~56% Rocket Token fly-up cadence feeding the 70.5% Hold & Win + Grand Firework Wheel engine).
 */
export const ROCKET_PAYTABLE_INFO: readonly RocketPaytableEntry[] = [
  {
    id: 'WILD',
    tier: 'special',
    nameEn: 'Golden Imperial Wild',
    nameTh: 'ไวลด์มงคลทองคำ',
    accentColor: '#FFD24C',
    assetPath: '/assets/triple-rocket/sym-wild.png',
    payouts: { 3: 55, 4: 180, 5: 500 },
    descriptionEn:
      'Substitutes for all paying festival symbols (excluding Rocket Tokens and Grand Wheel).',
    descriptionTh:
      'ใช้แทนสัญลักษณ์จ่ายรางวัลได้ทุกตัว ยกเว้นจรวดวิเศษและสัญลักษณ์กงล้อ',
  },
  {
    id: 'DRUM',
    tier: 'high',
    nameEn: 'Imperial Festival Drum',
    nameTh: 'กลองศึกมหามงคล',
    accentColor: '#FF2E4D',
    assetPath: '/assets/triple-rocket/sym-drum.png',
    payouts: { 3: 38, 4: 115, 5: 350 },
    descriptionEn: 'Top-paying gilded imperial lacquer war drum.',
    descriptionTh: 'สัญลักษณ์รางวัลสูงสุด กลองมงคลลงรักปิดทอง',
  },
  {
    id: 'FROG',
    tier: 'high',
    nameEn: 'Golden Fortune Frog',
    nameTh: 'คางคกคาบเหรียญทองคำ',
    accentColor: '#FFD24C',
    assetPath: '/assets/triple-rocket/sym-frog.png',
    payouts: { 3: 28, 4: 85, 5: 260 },
    descriptionEn: 'High-pay gilded three-legged prosperity toad.',
    descriptionTh: 'สัญลักษณ์รางวัลสูง คางคกทองคำเรียกทรัพย์',
  },
  {
    id: 'FAN',
    tier: 'high',
    nameEn: 'Jade & Gold Silk Fan',
    nameTh: 'พัดไหมหยกทองคำ',
    accentColor: '#10F28A',
    assetPath: '/assets/triple-rocket/sym-fan.png',
    payouts: { 3: 21, 4: 62, 5: 190 },
    descriptionEn: 'High-pay jeweled imperial silk fan.',
    descriptionTh: 'สัญลักษณ์รางวัลสูง พัดไหมประดับหยกจักรพรรดิ',
  },
  {
    id: 'ENVELOPE',
    tier: 'high',
    nameEn: 'Lucky Gold Ang-Pao',
    nameTh: 'ซองอั่งเปาทองคำ',
    accentColor: '#FF4D4F',
    assetPath: '/assets/triple-rocket/sym-envelope.png',
    payouts: { 3: 16, 4: 48, 5: 145 },
    descriptionEn: 'High-pay crimson-and-gold lucky envelope.',
    descriptionTh: 'สัญลักษณ์รางวัลสูง ซองอั่งเปานำโชค',
  },
  {
    id: 'A',
    tier: 'low',
    nameEn: 'Obsidian Gold Ace',
    nameTh: 'เอซทองคำ',
    accentColor: '#FFD24C',
    assetPath: null,
    payouts: { 3: 9, 4: 24, 5: 70 },
    descriptionEn: 'Low-pay obsidian-lacquer gilded royal.',
    descriptionTh: 'สัญลักษณ์พื้นฐานอักษรทองคำบนพื้นนิล',
  },
  {
    id: 'K',
    tier: 'low',
    nameEn: 'Obsidian Gold King',
    nameTh: 'คิงทองคำ',
    accentColor: '#C044FF',
    assetPath: null,
    payouts: { 3: 7, 4: 20, 5: 60 },
    descriptionEn: 'Low-pay obsidian-lacquer gilded royal.',
    descriptionTh: 'สัญลักษณ์พื้นฐานอักษรทองคำบนพื้นนิล',
  },
  {
    id: 'Q',
    tier: 'low',
    nameEn: 'Obsidian Gold Queen',
    nameTh: 'ควีนทองคำ',
    accentColor: '#FF2E4D',
    assetPath: null,
    payouts: { 3: 6, 4: 16, 5: 48 },
    descriptionEn: 'Low-pay obsidian-lacquer gilded royal.',
    descriptionTh: 'สัญลักษณ์พื้นฐานอักษรทองคำบนพื้นนิล',
  },
  {
    id: 'J',
    tier: 'low',
    nameEn: 'Obsidian Gold Jack',
    nameTh: 'แจ็คทองคำ',
    accentColor: '#10F28A',
    assetPath: null,
    payouts: { 3: 5, 4: 14, 5: 38 },
    descriptionEn: 'Low-pay obsidian-lacquer gilded royal.',
    descriptionTh: 'สัญลักษณ์พื้นฐานอักษรทองคำบนพื้นนิล',
  },
  {
    id: 'ROCKET_PURPLE',
    tier: 'rocket',
    nameEn: 'Ultra Spins Purple Rocket',
    nameTh: 'จรวดม่วง อัลตร้าสปิน',
    accentColor: '#C044FF',
    assetPath: '/assets/triple-rocket/token-rocket-purple.png',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      'Flies up to the Purple ULTRA SPINS Rocket — rolls a Pop for Hold & Win with ×2 / ×3 Coin Boosts!',
    descriptionTh:
      'พุ่งสู่จรวดสีม่วง ULTRA SPINS ลุ้นแตกโบนัส Hold & Win พร้อมบูสต์เหรียญ ×2 / ×3!',
  },
  {
    id: 'ROCKET_RED',
    tier: 'rocket',
    nameEn: 'Double Up Red Rocket',
    nameTh: 'จรวดแดง ดับเบิ้ลอัป',
    accentColor: '#FF2E4D',
    assetPath: '/assets/triple-rocket/token-rocket-red.png',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      'Flies up to the Red DOUBLE UP Rocket — rolls a Pop for Collector Coins + Grand Firework Wheel!',
    descriptionTh:
      'พุ่งสู่จรวดสีแดง DOUBLE UP ลุ้นแตกโบนัสเหรียญดูดรวม + กงล้อดอกไม้ไฟแกรนด์!',
  },
  {
    id: 'ROCKET_GREEN',
    tier: 'rocket',
    nameEn: 'Extra Spins Green Rocket',
    nameTh: 'จรวดเขียว เอ็กซ์ตร้าสปิน',
    accentColor: '#10F28A',
    assetPath: '/assets/triple-rocket/token-rocket-green.png',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      'Flies up to the Green EXTRA SPINS Rocket — rolls a Pop for Hold & Win with 4-Respin Reset!',
    descriptionTh:
      'พุ่งสู่จรวดสีเขียว EXTRA SPINS ลุ้นแตกโบนัส Hold & Win พร้อมรีเซ็ต 4 รีสปินพิเศษ!',
  },
  {
    id: 'WHEEL',
    tier: 'special',
    nameEn: 'Grand Firework Wheel Emblem',
    nameTh: 'สัญลักษณ์กงล้อดอกไม้ไฟแกรนด์',
    accentColor: '#FFD24C',
    assetPath: '/assets/triple-rocket/sym-wheel.png',
    payouts: { 3: 0, 4: 0, 5: 0 },
    descriptionEn:
      '3 anywhere launches Red DOUBLE UP Hold & Win with an instant Grand Firework Wheel spin!',
    descriptionTh:
      'ปรากฏ 3 ช่องใดก็ได้ เข้าสู่โบนัส Hold & Win พร้อมสิทธิ์หมุนกงล้อดอกไม้ไฟแกรนด์ทันที!',
  },
] as const;

export const ROCKET_PAYTABLE: Readonly<
  Record<RocketSymbolId, RocketSymbolPayouts>
> = Object.fromEntries(
  ROCKET_PAYTABLE_INFO.map((entry) => [entry.id, entry.payouts]),
) as Record<RocketSymbolId, RocketSymbolPayouts>;

/**
 * 10 festive pyrotechnic wedges for the interactive Grand Firework Wheel.
 * Total weight = 10,000 bps (100.00%).
 */
export const GRAND_WHEEL_WEDGES: readonly GrandWheelWedge[] = [
  {
    id: 'cash_10x',
    labelEn: '10× BET',
    labelTh: '10× เดิมพัน',
    kind: 'cash',
    mult: 10,
    color: '#0369A1',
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
    color: '#047857',
    accent: '#A7F3D0',
    weight: 1850,
  },
  {
    id: 'cash_15x',
    labelEn: '15× BET',
    labelTh: '15× เดิมพัน',
    kind: 'cash',
    mult: 15,
    color: '#6D28D9',
    accent: '#DDD6FE',
    weight: 2250,
  },
  {
    id: 'upgrade_all',
    labelEn: '×2 ALL COINS',
    labelTh: '×2 ทุกเหรียญ',
    kind: 'upgrade_all',
    mult: 2,
    color: '#B45309',
    accent: '#FEF08A',
    weight: 1120,
  },
  {
    id: 'cash_25x',
    labelEn: '25× BET',
    labelTh: '25× เดิมพัน',
    kind: 'cash',
    mult: 25,
    color: '#BE185D',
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
    color: '#1D4ED8',
    accent: '#BFDBFE',
    weight: 160,
  },
  {
    id: 'cash_40x',
    labelEn: '40× BET',
    labelTh: '40× เดิมพัน',
    kind: 'cash',
    mult: 40,
    color: '#C2410C',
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
    color: '#1E3A8A',
    accent: '#DBEAFE',
    weight: 10,
  },
  {
    id: 'jp_super',
    labelEn: 'SUPER 2500×',
    labelTh: 'SUPER 2500×',
    kind: 'jackpot',
    tier: 'SUPER',
    mult: JACKPOT_MULTS.SUPER,
    color: '#9A3412',
    accent: '#FFEDD5',
    weight: 2,
  },
  {
    id: 'jp_grand',
    labelEn: 'GRAND 5000×',
    labelTh: 'GRAND 5000×',
    kind: 'jackpot',
    tier: 'GRAND',
    mult: JACKPOT_MULTS.GRAND,
    color: '#991B1B',
    accent: '#FEF08A',
    weight: 1,
  },
] as const;

export type RocketColumnWeights = Readonly<Record<RocketSymbolId, number>>;
export type RocketReelStripWeights = readonly [
  RocketColumnWeights,
  RocketColumnWeights,
  RocketColumnWeights,
  RocketColumnWeights,
  RocketColumnWeights,
];

/**
 * Calibrated Base Game reel weights (sum = 180 per column):
 * - ~56% of base spins land >= 1 Rocket Token (keeping all 3 rooftop rockets sizzling!).
 * - Subtle reel-strip asymmetry yields ~30.6% base hit rate with ~26.2% Base RTP.
 */
export const ROCKET_BASE_WEIGHTS: RocketReelStripWeights = [
  {
    WILD: 1, DRUM: 5, FROG: 7, FAN: 9, ENVELOPE: 18,
    A: 45, K: 45, Q: 20, J: 20,
    ROCKET_PURPLE: 3, ROCKET_RED: 3, ROCKET_GREEN: 3, WHEEL: 1,
  },
  {
    WILD: 2, DRUM: 5, FROG: 7, FAN: 18, ENVELOPE: 9,
    A: 19, K: 20, Q: 45, J: 45,
    ROCKET_PURPLE: 3, ROCKET_RED: 3, ROCKET_GREEN: 3, WHEEL: 1,
  },
  {
    WILD: 2, DRUM: 6, FROG: 8, FAN: 13, ENVELOPE: 14,
    A: 31, K: 31, Q: 31, J: 31,
    ROCKET_PURPLE: 4, ROCKET_RED: 4, ROCKET_GREEN: 4, WHEEL: 1,
  },
  {
    WILD: 2, DRUM: 4, FROG: 6, FAN: 11, ENVELOPE: 13,
    A: 33, K: 33, Q: 34, J: 34,
    ROCKET_PURPLE: 3, ROCKET_RED: 3, ROCKET_GREEN: 3, WHEEL: 1,
  },
  {
    WILD: 1, DRUM: 4, FROG: 6, FAN: 10, ENVELOPE: 12,
    A: 34, K: 34, Q: 35, J: 35,
    ROCKET_PURPLE: 3, ROCKET_RED: 3, ROCKET_GREEN: 3, WHEEL: 0,
  },
];

export function roundRocketCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getBuyPassCost(bet: number, tier: RocketBuyPassTier): number {
  return roundRocketCurrency(bet * BUY_PASS_MULTS[tier]);
}

export function getRocketJackpotValues(
  bet: number,
): Record<JackpotTierId, number> {
  return {
    MINI: roundRocketCurrency(bet * JACKPOT_MULTS.MINI),
    MINOR: roundRocketCurrency(bet * JACKPOT_MULTS.MINOR),
    MAJOR: roundRocketCurrency(bet * JACKPOT_MULTS.MAJOR),
    SUPER: roundRocketCurrency(bet * JACKPOT_MULTS.SUPER),
    GRAND: roundRocketCurrency(bet * JACKPOT_MULTS.GRAND),
  };
}

export function classifyRocketWinTier(
  totalWin: number,
  bet: number,
): RocketWinTier {
  if (totalWin <= 0 || bet <= 0) return 'NONE';
  const mult = totalWin / bet;
  if (mult >= 35) return 'EUPHORIA';
  if (mult >= 15) return 'MEGA';
  if (mult >= 5) return 'BIG';
  return 'COMBO';
}
