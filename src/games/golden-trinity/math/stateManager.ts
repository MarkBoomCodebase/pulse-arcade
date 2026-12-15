import { GUARDIAN_CONFIGS } from '../config/guardiansConfig';
import type {
  ActiveFreeSpinsState,
  GuardianId,
  GuardianVaultState,
  TrinityPersistedState,
  TrinitySpinOutcome,
} from '../types';
import {
  COLLECTION_HISTORY_LIMIT,
  cloneVaults,
  createInitialVault,
  createInitialVaultsForBet,
} from './collectionManager';

export const TRINITY_STATE_STORAGE_KEY = 'pulse_arcade_trinity_state_v1';

export interface TrinityStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

class MemoryStorageAdapter implements TrinityStorageAdapter {
  private readonly store = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  public removeItem(key: string): void {
    this.store.delete(key);
  }
}

function resolveDefaultStorage(persist: boolean): TrinityStorageAdapter {
  if (!persist) {
    return new MemoryStorageAdapter();
  }
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      const probeKey = '__pulse_trinity_probe__';
      globalThis.localStorage.setItem(probeKey, '1');
      globalThis.localStorage.removeItem(probeKey);
      return globalThis.localStorage;
    }
  } catch {
    // Restricted storage environment (SSR / Node / Safari Private) -> safe in-memory fallback.
  }
  return new MemoryStorageAdapter();
}

export function betLevelToKey(betLevel: number): string {
  return String(Math.round(betLevel * 100) / 100);
}

function createEmptyPersistedState(
  now: number = Date.now(),
): TrinityPersistedState {
  return {
    version: 1,
    vaultsByBet: {},
    activeFreeSpins: null,
    lastIdempotencyKey: null,
    lastOutcome: null,
    updatedAt: now,
  };
}

function sanitizeVault(
  raw: unknown,
  betLevel: number,
  guardianIndex: number,
  now: number,
): GuardianVaultState {
  const cfg = GUARDIAN_CONFIGS[guardianIndex];
  const fallback = createInitialVault(cfg, betLevel, now);
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }
  const obj = raw as Partial<GuardianVaultState>;
  const current =
    typeof obj.currentCollectionValue === 'number' &&
    Number.isFinite(obj.currentCollectionValue) &&
    obj.currentCollectionValue >= 0
      ? Math.floor(obj.currentCollectionValue)
      : 0;

  return {
    characterId: cfg.id,
    betLevel,
    currentCollectionValue: Math.min(current, Math.max(0, cfg.targetValue - 1)),
    targetValue: cfg.targetValue,
    rewardType: cfg.rewardType,
    rewardStatus:
      obj.rewardStatus === 'READY' || obj.rewardStatus === 'AWARDED'
        ? obj.rewardStatus
        : 'COLLECTING',
    collectionHistory: Array.isArray(obj.collectionHistory)
      ? obj.collectionHistory.slice(-COLLECTION_HISTORY_LIMIT)
      : [],
    lastUpdated:
      typeof obj.lastUpdated === 'number' && Number.isFinite(obj.lastUpdated)
        ? obj.lastUpdated
        : now,
    pendingReward: obj.pendingReward ? { ...obj.pendingReward } : null,
    resetStatus:
      obj.resetStatus === 'RESET_ZERO' ||
      obj.resetStatus === 'RESET_WITH_CARRYOVER'
        ? obj.resetStatus
        : 'UNCHANGED',
  };
}

function sanitizeActiveFreeSpins(raw: unknown): ActiveFreeSpinsState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<ActiveFreeSpinsState>;
  if (
    typeof obj.remainingSpins !== 'number' ||
    !Number.isFinite(obj.remainingSpins) ||
    obj.remainingSpins <= 0 ||
    typeof obj.betLevel !== 'number' ||
    obj.betLevel <= 0
  ) {
    return null;
  }
  return {
    remainingSpins: Math.floor(obj.remainingSpins),
    totalSpinsAwarded:
      typeof obj.totalSpinsAwarded === 'number' && obj.totalSpinsAwarded > 0
        ? Math.floor(obj.totalSpinsAwarded)
        : Math.floor(obj.remainingSpins),
    betLevel: obj.betLevel,
    totalBonusWin:
      typeof obj.totalBonusWin === 'number' &&
      Number.isFinite(obj.totalBonusWin) &&
      obj.totalBonusWin >= 0
        ? obj.totalBonusWin
        : 0,
    activeModifiers: Array.isArray(obj.activeModifiers)
      ? [...obj.activeModifiers]
      : [],
    synergyLabel:
      typeof obj.synergyLabel === 'string' ? obj.synergyLabel : null,
    roundOriginId:
      typeof obj.roundOriginId === 'string' ? obj.roundOriginId : 'recovered',
    lastUpdated:
      typeof obj.lastUpdated === 'number' ? obj.lastUpdated : Date.now(),
  };
}

export interface TrinityStateManagerOptions {
  readonly storage?: TrinityStorageAdapter;
  readonly storageKey?: string;
  readonly persist?: boolean;
}

export interface AtomicSpinCommitParams {
  readonly bet: number;
  readonly vaultsAfter: Record<GuardianId, GuardianVaultState>;
  readonly activeFreeSpinsAfter: ActiveFreeSpinsState | null;
  readonly outcome: TrinitySpinOutcome;
}

/**
 * Per-Bet Isolated Vault Persistence, Idempotency Cache, and Mid-Bonus Crash Recovery manager
 * implementing ADR-0005 (`pulse_arcade_trinity_state_v1`).
 */
export class TrinityStateManager {
  private readonly storage: TrinityStorageAdapter;
  private readonly storageKey: string;
  private state: TrinityPersistedState;

  constructor(options: TrinityStateManagerOptions = {}) {
    const persist = options.persist ?? true;
    this.storage = options.storage ?? resolveDefaultStorage(persist);
    this.storageKey = options.storageKey ?? TRINITY_STATE_STORAGE_KEY;
    this.state = this.loadFromStorage();
  }

  private loadFromStorage(): TrinityPersistedState {
    const now = Date.now();
    try {
      const rawText = this.storage.getItem(this.storageKey);
      if (!rawText) {
        return createEmptyPersistedState(now);
      }
      const parsed = JSON.parse(rawText) as Partial<TrinityPersistedState>;
      if (!parsed || parsed.version !== 1) {
        return createEmptyPersistedState(now);
      }

      const vaultsByBet: Record<
        string,
        Record<GuardianId, GuardianVaultState>
      > = {};
      if (parsed.vaultsByBet && typeof parsed.vaultsByBet === 'object') {
        for (const [betKey, rawBetVaults] of Object.entries(
          parsed.vaultsByBet,
        )) {
          const betNum = Number(betKey);
          if (!Number.isFinite(betNum) || betNum <= 0) continue;
          const sanitized = {} as Record<GuardianId, GuardianVaultState>;
          const rawMap =
            rawBetVaults && typeof rawBetVaults === 'object'
              ? (rawBetVaults as Record<string, unknown>)
              : {};
          for (let i = 0; i < GUARDIAN_CONFIGS.length; i++) {
            const cfg = GUARDIAN_CONFIGS[i];
            sanitized[cfg.id] = sanitizeVault(rawMap[cfg.id], betNum, i, now);
          }
          vaultsByBet[betLevelToKey(betNum)] = sanitized;
        }
      }

      return {
        version: 1,
        vaultsByBet,
        activeFreeSpins: sanitizeActiveFreeSpins(parsed.activeFreeSpins),
        lastIdempotencyKey:
          typeof parsed.lastIdempotencyKey === 'string'
            ? parsed.lastIdempotencyKey
            : null,
        lastOutcome: parsed.lastOutcome ? structuredCloneSafe(parsed.lastOutcome) : null,
        updatedAt:
          typeof parsed.updatedAt === 'number' ? parsed.updatedAt : now,
      };
    } catch {
      return createEmptyPersistedState(now);
    }
  }

  private flushToStorage(): void {
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this.state));
    } catch {
      // Storage quota or restricted mode — keep authoritative in-memory state intact.
    }
  }

  /** Returns an immutable clone of the 3 Guardian vaults isolated to `bet`. */
  public getVaultsForBet(bet: number): Record<GuardianId, GuardianVaultState> {
    const key = betLevelToKey(bet);
    let existing = this.state.vaultsByBet[key];
    if (!existing) {
      existing = createInitialVaultsForBet(bet);
      this.state.vaultsByBet[key] = existing;
    }
    return cloneVaults(existing);
  }

  /** Directly updates a bet level's vaults (e.g., for testing or recovery seeding). */
  public setVaultsForBet(
    bet: number,
    vaults: Record<GuardianId, GuardianVaultState>,
  ): void {
    const key = betLevelToKey(bet);
    this.state.vaultsByBet[key] = cloneVaults(vaults);
    this.state.updatedAt = Date.now();
    this.flushToStorage();
  }

  /** Returns the persisted mid-bonus Free Spins recovery state, if active. */
  public getActiveFreeSpins(): ActiveFreeSpinsState | null {
    return this.state.activeFreeSpins
      ? {
          ...this.state.activeFreeSpins,
          activeModifiers: [...this.state.activeFreeSpins.activeModifiers],
        }
      : null;
  }

  /** Sets or clears the active Free Spins recovery state. */
  public setActiveFreeSpins(active: ActiveFreeSpinsState | null): void {
    this.state.activeFreeSpins = active
      ? { ...active, activeModifiers: [...active.activeModifiers] }
      : null;
    this.state.updatedAt = Date.now();
    this.flushToStorage();
  }

  /** Returns cached outcome if an identical `idempotencyKey` was already committed. */
  public getCachedOutcome(idempotencyKey: string): TrinitySpinOutcome | null {
    if (
      idempotencyKey &&
      this.state.lastIdempotencyKey === idempotencyKey &&
      this.state.lastOutcome !== null
    ) {
      return structuredCloneSafe(this.state.lastOutcome);
    }
    return null;
  }

  /**
   * Atomically commits updated per-bet vaults, active Free Spins state, and idempotency record
   * in a single durable write so reloads mid-spin never lose progress or duplicate rewards.
   */
  public commitAtomicSpinResult(params: AtomicSpinCommitParams): void {
    const key = betLevelToKey(params.bet);
    this.state.vaultsByBet[key] = cloneVaults(params.vaultsAfter);
    this.state.activeFreeSpins = params.activeFreeSpinsAfter
      ? {
          ...params.activeFreeSpinsAfter,
          activeModifiers: [...params.activeFreeSpinsAfter.activeModifiers],
        }
      : null;
    if (params.outcome.idempotencyKey) {
      this.state.lastIdempotencyKey = params.outcome.idempotencyKey;
      this.state.lastOutcome = structuredCloneSafe(params.outcome);
    }
    this.state.updatedAt = Date.now();
    this.flushToStorage();
  }

  public getSnapshot(): TrinityPersistedState {
    return structuredCloneSafe(this.state);
  }

  public reset(): void {
    this.state = createEmptyPersistedState();
    try {
      this.storage.removeItem(this.storageKey);
    } catch {
      // Ignore restricted remove errors.
    }
  }
}

function structuredCloneSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
