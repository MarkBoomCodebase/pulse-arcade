export {
  TRINITY_BACKDROP_IMG,
  TRINITY_STAGE_BG_IMG,
  TRINITY_GUARDIAN_IMAGES,
  TRINITY_SYMBOL_IMAGES,
  TRINITY_COLORS,
  GUARDIAN_HEX_COLOR,
  GUARDIAN_BRIGHT_COLOR,
  TrinityShockwaveFilter,
  createSafeTrinityShockwaveFilter,
  createTrinityGlowTexture,
  createStarSparkTexture,
  createTrinityCoinTexture,
  createJadeLotusPetalTexture,
  createRubyFlameShardTexture,
  createTrinityFoilSheenTexture,
  createRoyalCardTexture,
  createFallbackSymbolTexture,
  createFallbackStageBgTexture,
  createFallbackGuardianPortraitTexture,
  loadTrinityStageBgTexture,
  loadTrinityGuardianTextures,
  loadTrinitySymbolTextures,
  preloadTrinityVisualAssets,
  hexToRgb,
  hexToRgbNorm,
  hexStringToNumber,
} from './TrinityShaders';

export {
  ParticleEffectController,
  type CollectionTrailOptions,
} from './ParticleEffectController';

export {
  CharacterManager,
  type GuardianStateOptions,
  type GuardianAnchor,
} from './CharacterManager';

export {
  TrinityReelBoard,
  type StopColumnOptions,
  type CollectionCellAnchor,
} from './TrinityReelBoard';

export {
  AnimationController,
  TRINITY_TIMING_PROFILES,
  type TrinityTimingProfile,
  type TrinityAudioDriver,
  type TrinityAnimationCallbacks,
  type TrinityAnimationDeps,
} from './AnimationController';
