import type {
  CollectionSymbolId,
  GuardianConfig,
  GuardianId,
  TrinitySymbolId,
} from '../types';

/**
 * Modular, extensible Guardian definitions for GOLDEN TRINITY FORTUNE (PLS-008).
 * Adding a 4th Guardian requires appending a single config entry without rewriting collection logic.
 * Color + Shape dual coding guarantees clarity across color-vision profiles.
 */
export const GUARDIAN_CONFIGS: readonly GuardianConfig[] = [
  {
    id: 'guardian_gold',
    nameEn: 'Aurelius',
    nameTh: 'จักรพรรดิทองคำ',
    titleEn: 'Gold Sovereign',
    titleTh: 'จักรพรรดิทองคำ',
    color: '#FFB830',
    shape: 'octagon',
    shapeGlyph: '⬡',
    symbolId: 'COL_GOLD',
    targetValue: 15,
    rewardType: 'COIN_VAULT',
    rewardBadgeEn: 'COIN VAULT',
    rewardBadgeTh: 'คลังเหรียญทอง',
    assetPortrait: '/assets/golden-trinity/guardian-gold.jpg',
    assetSymbol: '/assets/golden-trinity/sym-col-gold.jpg',
    voiceKey: 'voGold',
  },
  {
    id: 'guardian_jade',
    nameEn: 'Jadeia',
    nameTh: 'เทพธิดาหยกมรกต',
    titleEn: 'Jade Oracle',
    titleTh: 'เทพธิดาหยกมรกต',
    color: '#10E8A0',
    shape: 'lotus',
    shapeGlyph: '✿',
    symbolId: 'COL_JADE',
    targetValue: 12,
    rewardType: 'FREE_SPINS',
    rewardBadgeEn: 'FREE SPINS',
    rewardBadgeTh: 'ฟรีสปินขยายไวลด์',
    assetPortrait: '/assets/golden-trinity/guardian-jade.jpg',
    assetSymbol: '/assets/golden-trinity/sym-col-jade.jpg',
    voiceKey: 'voJade',
  },
  {
    id: 'guardian_crimson',
    nameEn: 'Ignis',
    nameTh: 'มังกรเพลิงทับทิม',
    titleEn: 'Crimson Dragonlord',
    titleTh: 'มังกรเพลิงทับทิม',
    color: '#FF2A55',
    shape: 'diamond',
    shapeGlyph: '◆',
    symbolId: 'COL_RUBY',
    targetValue: 18,
    rewardType: 'MULTIPLIER_OVERDRIVE',
    rewardBadgeEn: '×3–×10 MULT',
    rewardBadgeTh: 'ตัวคูณ ×3–×10',
    assetPortrait: '/assets/golden-trinity/guardian-crimson.jpg',
    assetSymbol: '/assets/golden-trinity/sym-col-ruby.jpg',
    voiceKey: 'voCrimson',
  },
] as const;

export const GUARDIAN_IDS: readonly GuardianId[] = GUARDIAN_CONFIGS.map(
  (g) => g.id,
);

export const GUARDIAN_BY_ID: Readonly<Record<GuardianId, GuardianConfig>> =
  Object.fromEntries(
    GUARDIAN_CONFIGS.map((cfg) => [cfg.id, cfg]),
  ) as Record<GuardianId, GuardianConfig>;

export const GUARDIAN_BY_SYMBOL: Readonly<
  Record<CollectionSymbolId, GuardianConfig>
> = Object.fromEntries(
  GUARDIAN_CONFIGS.map((cfg) => [cfg.symbolId, cfg]),
) as Record<CollectionSymbolId, GuardianConfig>;

export function getGuardianConfig(id: GuardianId): GuardianConfig {
  return GUARDIAN_BY_ID[id];
}

export function isCollectionSymbol(
  symbol: TrinitySymbolId,
): symbol is CollectionSymbolId {
  return (
    symbol === 'COL_GOLD' || symbol === 'COL_JADE' || symbol === 'COL_RUBY'
  );
}

export function getGuardianBySymbol(
  symbol: CollectionSymbolId,
): GuardianConfig {
  return GUARDIAN_BY_SYMBOL[symbol];
}
