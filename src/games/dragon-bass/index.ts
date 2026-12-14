import { DRAGON_BASS_GAME } from '../../core/catalog';
import type { GameModule } from '../../core/contracts';
import { DragonBassGame } from './ui/DragonBassGame';

export const dragonBassModule: GameModule = {
  id: DRAGON_BASS_GAME.id,
  catalog: DRAGON_BASS_GAME,
  Component: DragonBassGame,
};

export { DragonBassGame } from './ui/DragonBassGame';
export * from './pixi';
export * from './audio';
