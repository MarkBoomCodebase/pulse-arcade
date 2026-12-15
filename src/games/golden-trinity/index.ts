import { GOLDEN_TRINITY_GAME } from '../../core/catalog';
import type { GameModule } from '../../core/contracts';
import { TrinityGame } from './ui/TrinityGame';

export const goldenTrinityModule: GameModule = {
  id: GOLDEN_TRINITY_GAME.id,
  catalog: GOLDEN_TRINITY_GAME,
  Component: TrinityGame,
};

export * from './types';
export * from './math';
export * from './pixi';
export * from './audio';
export * from './ui';
