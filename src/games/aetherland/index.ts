import { FLAGSHIP_GAME } from '../../core/catalog';
import type { GameModule } from '../../core/contracts';
import { AetherlandGame } from './ui/AetherlandGame';

export const aetherlandModule: GameModule = {
  id: FLAGSHIP_GAME.id,
  catalog: FLAGSHIP_GAME,
  Component: AetherlandGame,
};

export { AetherlandGame } from './ui/AetherlandGame';
export * from './types';
export * from './math';
export * from './three';
export * from './audio';
export * from './vfx';
