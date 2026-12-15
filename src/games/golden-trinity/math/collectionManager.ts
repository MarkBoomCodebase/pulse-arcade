import {
  GUARDIAN_CONFIGS,
  getGuardianBySymbol,
  isCollectionSymbol,
} from '../config/guardiansConfig';
import type {
  CollectionEvent,
  CollectionHistoryEntry,
  GuardianConfig,
  GuardianId,
  GuardianVaultState,
  PendingGuardianReward,
  TrinityGridMatrix,
  TrinityGridPosition,
} from '../types';
import { TRINITY_GRID_COLS, TRINITY_GRID_ROWS } from './paytable';

export const COLLECTION_HISTORY_LIMIT = 50;

/** Creates a clean initial vault state for a single Guardian at a given bet level. */
export function createInitialVault(
  config: GuardianConfig,
  betLevel: number,
  now: number = Date.now(),
): GuardianVaultState {
  return {
    characterId: config.id,
    betLevel,
    currentCollectionValue: 0,
    targetValue: config.targetValue,
    rewardType: config.rewardType,
    rewardStatus: 'COLLECTING',
    collectionHistory: [],
    lastUpdated: now,
    pendingReward: null,
    resetStatus: 'UNCHANGED',
  };
}

/** Creates an isolated 3-Guardian vault map for a specific bet level. */
export function createInitialVaultsForBet(
  betLevel: number,
  now: number = Date.now(),
): Record<GuardianId, GuardianVaultState> {
  const result = {} as Record<GuardianId, GuardianVaultState>;
  for (let i = 0; i < GUARDIAN_CONFIGS.length; i++) {
    const cfg = GUARDIAN_CONFIGS[i];
    result[cfg.id] = createInitialVault(cfg, betLevel, now);
  }
  return result;
}

/** Deep-clones a bet level's 3-Guardian vault record so before/after snapshots stay immutable. */
export function cloneVaults(
  vaults: Record<GuardianId, GuardianVaultState>,
): Record<GuardianId, GuardianVaultState> {
  const cloned = {} as Record<GuardianId, GuardianVaultState>;
  for (let i = 0; i < GUARDIAN_CONFIGS.length; i++) {
    const id = GUARDIAN_CONFIGS[i].id;
    const src = vaults[id];
    cloned[id] = {
      ...src,
      collectionHistory: src.collectionHistory.map((h) => ({ ...h })),
      pendingReward: src.pendingReward ? { ...src.pendingReward } : null,
    };
  }
  return cloned;
}

/**
 * Scans the 5x3 landed grid independently from 243-Ways evaluation and extracts every
 * Collection Symbol landing event (+1 point normally, or +2 for rare double super-emblems).
 */
export function extractCollectionEvents(
  grid: TrinityGridMatrix,
  doublePositions: readonly TrinityGridPosition[] = [],
): CollectionEvent[] {
  const doubleSet = new Set<string>(
    doublePositions.map((p) => `${p.col}:${p.row}`),
  );
  const events: CollectionEvent[] = [];

  for (let col = 0; col < TRINITY_GRID_COLS; col++) {
    for (let row = 0; row < TRINITY_GRID_ROWS; row++) {
      const sym = grid[col][row];
      if (!isCollectionSymbol(sym)) continue;
      const guardian = getGuardianBySymbol(sym);
      const isDouble = doubleSet.has(`${col}:${row}`);
      events.push({
        col,
        row,
        symbolId: sym,
        characterId: guardian.id,
        points: isDouble ? 2 : 1,
        isDouble,
      });
    }
  }

  return events;
}

export interface CollectionUpdateResult {
  readonly vaultsAfter: Record<GuardianId, GuardianVaultState>;
  readonly triggeredGuardians: GuardianId[];
  readonly deltasByGuardian: Record<GuardianId, number>;
  readonly carryoversByGuardian: Partial<Record<GuardianId, number>>;
}

/**
 * Applies Honest Fixed-Threshold Collection with Surplus Carryover and Selective Reset:
 * - Each Guardian accumulates points strictly from its matching Collection Symbol.
 * - When `before + delta >= targetValue`, that Guardian awakens and resets ONLY itself
 *   to `carryover = (before + delta) - targetValue` (preserving every single surplus point!).
 * - All untriggered Guardians preserve their exact counts untouched (`resetStatus: 'UNCHANGED'`).
 */
export function applyCollectionEventsToVaults(
  vaultsBefore: Record<GuardianId, GuardianVaultState>,
  events: readonly CollectionEvent[],
  roundId: string,
  now: number = Date.now(),
): CollectionUpdateResult {
  const deltasByGuardian: Record<GuardianId, number> = {
    guardian_gold: 0,
    guardian_jade: 0,
    guardian_crimson: 0,
  };

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    deltasByGuardian[ev.characterId] += ev.points;
  }

  const vaultsAfter = cloneVaults(vaultsBefore);
  const triggeredGuardians: GuardianId[] = [];
  const carryoversByGuardian: Partial<Record<GuardianId, number>> = {};

  for (let i = 0; i < GUARDIAN_CONFIGS.length; i++) {
    const cfg = GUARDIAN_CONFIGS[i];
    const id = cfg.id;
    const vault = vaultsAfter[id];
    const delta = deltasByGuardian[id];
    const valueBefore = vault.currentCollectionValue;

    if (delta <= 0) {
      // Untriggered guardian with zero incoming points stays strictly untouched.
      vault.rewardStatus = 'COLLECTING';
      vault.resetStatus = 'UNCHANGED';
      vault.pendingReward = null;
      continue;
    }

    const rawTotal = valueBefore + delta;
    if (rawTotal >= cfg.targetValue) {
      // Honest threshold reached! Selective reset with exact surplus carryover.
      const carryover = rawTotal - cfg.targetValue;
      triggeredGuardians.push(id);
      carryoversByGuardian[id] = carryover;

      vault.currentCollectionValue = carryover;
      vault.rewardStatus = 'AWARDED';
      vault.resetStatus =
        carryover > 0 ? 'RESET_WITH_CARRYOVER' : 'RESET_ZERO';
      vault.lastUpdated = now;
      vault.pendingReward = null;

      const historyEntry: CollectionHistoryEntry = {
        roundId,
        timestamp: now,
        delta,
        valueBefore,
        valueAfter: carryover,
        triggered: true,
        carryover,
      };
      vault.collectionHistory = [
        ...vault.collectionHistory,
        historyEntry,
      ].slice(-COLLECTION_HISTORY_LIMIT);
    } else {
      vault.currentCollectionValue = rawTotal;
      vault.rewardStatus = 'COLLECTING';
      vault.resetStatus = 'UNCHANGED';
      vault.lastUpdated = now;
      vault.pendingReward = null;

      const historyEntry: CollectionHistoryEntry = {
        roundId,
        timestamp: now,
        delta,
        valueBefore,
        valueAfter: rawTotal,
        triggered: false,
        carryover: 0,
      };
      vault.collectionHistory = [
        ...vault.collectionHistory,
        historyEntry,
      ].slice(-COLLECTION_HISTORY_LIMIT);
    }
  }

  return {
    vaultsAfter,
    triggeredGuardians,
    deltasByGuardian,
    carryoversByGuardian,
  };
}

/** Attaches resolved reward metadata onto triggered Guardian vault snapshots for audit/UI. */
export function attachPendingRewardsToVaults(
  vaults: Record<GuardianId, GuardianVaultState>,
  pendingRewards: readonly PendingGuardianReward[],
): Record<GuardianId, GuardianVaultState> {
  const next = cloneVaults(vaults);
  for (let i = 0; i < pendingRewards.length; i++) {
    const reward = pendingRewards[i];
    next[reward.characterId].pendingReward = { ...reward };
  }
  return next;
}
