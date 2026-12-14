import { NEON_DRIFT_GAME } from '../../core/catalog';
import type { GameModule } from '../../core/contracts';
import { NeonDriftGame } from './ui/NeonDriftGame';

export const neonDriftModule: GameModule = {
  id: NEON_DRIFT_GAME.id,
  catalog: NEON_DRIFT_GAME,
  Component: NeonDriftGame,
};

export { NeonDriftGame } from './ui/NeonDriftGame';
export * from './types';
export {
  DRIFT_GRID_COLS,
  DRIFT_GRID_ROWS,
  DRIFT_PAYLINE_COUNT,
  DRIFT_PAYLINE_COLORS,
  DRIFT_PAYLINES,
  DRIFT_PAYLINE_DEFINITIONS,
  getDriftPaylineColor,
  getDriftPaylinePositions,
  DRIFT_BET_LEVELS,
  DRIFT_DEFAULT_BET,
  NITRO_PASS_MULTIPLIER,
  GEAR_LABELS,
  MAX_GEAR_INDEX,
  BASE_GEAR_MULTIPLIERS,
  FREE_SPIN_GEAR_MULTIPLIERS,
  DRIFT_PAYTABLE_INFO,
  DRIFT_PAYTABLE,
  getDriftLineBet,
  getNitroPassCost,
  getGearMultiplier,
  getGearLabel,
  classifyDriftWinTier,
  DriftDemoOutcomeProvider,
  createDriftRemoteRgsProvider,
  DRIFT_RGS_INTEGRATION_SPEC,
} from './math';
export * from './three';
export * from './audio';
export * from './vfx';
