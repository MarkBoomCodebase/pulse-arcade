import { SANTA_COUNTDOWN_GAME } from '../../core/catalog';
import type { GameModule } from '../../core/contracts';
import { SantaCountdownGame } from './SantaCountdownGame';

export { SantaCountdownGame, type SantaCountdownGameProps } from './SantaCountdownGame';

export const santaCountdownModule: GameModule = {
  id: SANTA_COUNTDOWN_GAME.id,
  catalog: SANTA_COUNTDOWN_GAME,
  Component: SantaCountdownGame,
};
