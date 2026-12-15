export type VisualFillStage = 0 | 1 | 2 | 3 | 4 | 5;

export type TreasureTokenKind =
  | 'coin'
  | 'lotus'
  | 'ruby'
  | 'vinyl'
  | 'butterfly'
  | 'subcore'
  | 'orb'
  | 'crown'
  | 'eclipse'
  | 'pearl'
  | 'taiko'
  | 'sycee'
  | 'lantern'
  | 'nos'
  | 'turbo'
  | 'starcore'
  | 'key'
  | 'crystal'
  | 'tuktuk';

export interface SharedGuardianConfig {
  readonly id: string;
  readonly nameEn: string;
  readonly nameTh: string;
  readonly roleEn: string;
  readonly roleTh: string;
  readonly color: string;
  readonly brightColor: string;
  readonly accentBg: string;
  readonly shapeGlyph: string;
  readonly tokenKind: TreasureTokenKind;
  readonly portraitSrc?: string;
  readonly vesselSpriteSrc?: string;
  readonly tokenSpriteSrc?: string;
  readonly target: number;
  readonly bonusMultiplier: number;
}

export interface SharedVaultSnapshot {
  readonly id: string;
  readonly current: number;
  readonly target: number;
  readonly ratio: number;
  readonly stage: VisualFillStage;
  readonly isNearFull: boolean;
  readonly lastDelta: number;
  readonly totalAwakenings: number;
}

export interface SharedVaultDelta {
  readonly id: string;
  readonly points: number;
  readonly before: number;
  readonly after: number;
  readonly triggered: boolean;
  readonly carryover: number;
}

export type SynergyTier = 'NONE' | 'SOLO' | 'DUAL' | 'TRIPLE';

export interface SharedVaultCommitResult {
  readonly vaultsBefore: Record<string, SharedVaultSnapshot>;
  readonly vaultsAfter: Record<string, SharedVaultSnapshot>;
  readonly deltas: readonly SharedVaultDelta[];
  readonly triggeredIds: readonly string[];
  readonly bonusWin: number;
  readonly synergyTier: SynergyTier;
}

interface StoredGuardianState {
  current: number;
  lastDelta: number;
  totalAwakenings: number;
}

interface IdempotencyEntry {
  key: string;
  result: SharedVaultCommitResult;
}

interface PersistedStorePayload {
  vaultsByBet: Record<string, Record<string, StoredGuardianState>>;
  idempotency?: IdempotencyEntry[];
}

export const GUARDIAN_VAULT_STORAGE_PREFIX = 'pulse_arcade_vault_v1_';
const MAX_IDEMPOTENCY_KEYS = 20;
const DUAL_SYNERGY_MULTIPLIER = 1.35;
const TRIPLE_SYNERGY_MULTIPLIER = 1.75;

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function formatBetKey(bet: number): string {
  const safe = Number.isFinite(bet) && bet >= 0 ? roundCurrency(bet) : 0;
  return safe.toFixed(2);
}

function getSafeStorage(): Storage | null {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Deterministic, honest mapping from collection count/target to visual mound stage (0..5).
 */
export function getVisualFillStage(
  current: number,
  target: number,
  triggered = false,
): VisualFillStage {
  if (triggered) return 5;
  const safeTarget = Math.max(1, Number.isFinite(target) ? target : 1);
  if (!Number.isFinite(current) || current <= 0) return 0;

  const ratio = current / safeTarget;
  if (ratio >= 0.85 || safeTarget - current <= 2) return 4;
  if (ratio >= 0.6) return 3;
  if (ratio >= 0.3) return 2;
  return 1;
}

function buildSnapshot(
  config: SharedGuardianConfig,
  state: StoredGuardianState,
  triggered = false,
): SharedVaultSnapshot {
  const safeTarget = Math.max(1, config.target);
  const current = Math.max(0, Math.floor(state.current));
  const ratio = Math.min(1, Math.max(0, current / safeTarget));
  const stage = getVisualFillStage(current, safeTarget, triggered);

  return {
    id: config.id,
    current,
    target: safeTarget,
    ratio,
    stage,
    isNearFull: stage === 4,
    lastDelta: state.lastDelta,
    totalAwakenings: state.totalAwakenings,
  };
}

function resolveSynergyTier(triggeredCount: number): SynergyTier {
  if (triggeredCount >= 3) return 'TRIPLE';
  if (triggeredCount === 2) return 'DUAL';
  if (triggeredCount === 1) return 'SOLO';
  return 'NONE';
}

function computeSynergyBonus(
  bet: number,
  triggeredConfigs: readonly SharedGuardianConfig[],
  tier: SynergyTier,
): number {
  if (tier === 'NONE' || triggeredConfigs.length === 0) return 0;
  const safeBet = Number.isFinite(bet) && bet > 0 ? bet : 0;
  if (safeBet === 0) return 0;

  const baseSum = triggeredConfigs.reduce(
    (sum, cfg) => sum + safeBet * Math.max(0, cfg.bonusMultiplier),
    0,
  );

  if (tier === 'TRIPLE') {
    return roundCurrency(baseSum * TRIPLE_SYNERGY_MULTIPLIER);
  }
  if (tier === 'DUAL') {
    return roundCurrency(baseSum * DUAL_SYNERGY_MULTIPLIER);
  }
  return roundCurrency(baseSum);
}

/**
 * Config-driven, per-bet isolated 3-character honest collection store.
 * Preserves per-bet vault isolation, fixed thresholds with surplus carryover,
 * selective reset for untriggered siblings, and idempotent round commits.
 */
export class PerBetGuardianVaultStore {
  readonly gameId: string;
  readonly storageKey: string;
  private readonly configs: readonly SharedGuardianConfig[];
  private readonly configById: ReadonlyMap<string, SharedGuardianConfig>;
  private vaultsByBet: Record<string, Record<string, StoredGuardianState>> = {};
  private idempotencyEntries: IdempotencyEntry[] = [];

  constructor(gameId: string, configs: readonly SharedGuardianConfig[]) {
    this.gameId = gameId;
    this.storageKey = `${GUARDIAN_VAULT_STORAGE_PREFIX}${gameId}`;
    this.configs = [...configs];
    this.configById = new Map(this.configs.map((cfg) => [cfg.id, cfg]));
    this.load();
  }

  private createDefaultBetBucket(): Record<string, StoredGuardianState> {
    const bucket: Record<string, StoredGuardianState> = {};
    for (const cfg of this.configs) {
      bucket[cfg.id] = { current: 0, lastDelta: 0, totalAwakenings: 0 };
    }
    return bucket;
  }

  private getOrCreateBetBucket(betKey: string): Record<string, StoredGuardianState> {
    let bucket = this.vaultsByBet[betKey];
    if (!bucket) {
      bucket = this.createDefaultBetBucket();
      this.vaultsByBet[betKey] = bucket;
      return bucket;
    }

    for (const cfg of this.configs) {
      if (!bucket[cfg.id]) {
        bucket[cfg.id] = { current: 0, lastDelta: 0, totalAwakenings: 0 };
      }
    }
    return bucket;
  }

  private buildVaultsRecord(
    bucket: Record<string, StoredGuardianState>,
  ): Record<string, SharedVaultSnapshot> {
    const record: Record<string, SharedVaultSnapshot> = {};
    for (const cfg of this.configs) {
      const state = bucket[cfg.id] ?? { current: 0, lastDelta: 0, totalAwakenings: 0 };
      record[cfg.id] = buildSnapshot(cfg, state, false);
    }
    return record;
  }

  private load(): void {
    const storage = getSafeStorage();
    if (!storage) return;

    try {
      const raw = storage.getItem(this.storageKey);
      if (!raw) return;

      const parsed = JSON.parse(raw) as Partial<PersistedStorePayload>;
      if (parsed.vaultsByBet && typeof parsed.vaultsByBet === 'object') {
        const sanitizedVaults: Record<string, Record<string, StoredGuardianState>> = {};
        for (const [betKey, rawBucket] of Object.entries(parsed.vaultsByBet)) {
          if (!rawBucket || typeof rawBucket !== 'object') continue;
          const bucket = this.createDefaultBetBucket();
          for (const cfg of this.configs) {
            const rawState = (rawBucket as Record<string, Partial<StoredGuardianState>>)[cfg.id];
            if (!rawState || typeof rawState !== 'object') continue;
            bucket[cfg.id] = {
              current:
                typeof rawState.current === 'number' &&
                Number.isFinite(rawState.current) &&
                rawState.current >= 0
                  ? Math.floor(rawState.current)
                  : 0,
              lastDelta:
                typeof rawState.lastDelta === 'number' && Number.isFinite(rawState.lastDelta)
                  ? Math.floor(rawState.lastDelta)
                  : 0,
              totalAwakenings:
                typeof rawState.totalAwakenings === 'number' &&
                Number.isFinite(rawState.totalAwakenings) &&
                rawState.totalAwakenings >= 0
                  ? Math.floor(rawState.totalAwakenings)
                  : 0,
            };
          }
          sanitizedVaults[betKey] = bucket;
        }
        this.vaultsByBet = sanitizedVaults;
      }

      if (Array.isArray(parsed.idempotency)) {
        this.idempotencyEntries = parsed.idempotency
          .filter(
            (entry): entry is IdempotencyEntry =>
              Boolean(entry) &&
              typeof entry.key === 'string' &&
              Boolean(entry.result) &&
              typeof entry.result === 'object',
          )
          .slice(-MAX_IDEMPOTENCY_KEYS);
      }
    } catch {
      this.vaultsByBet = {};
      this.idempotencyEntries = [];
    }
  }

  private persist(): void {
    const storage = getSafeStorage();
    if (!storage) return;

    try {
      const payload: PersistedStorePayload = {
        vaultsByBet: this.vaultsByBet,
        idempotency: this.idempotencyEntries.slice(-MAX_IDEMPOTENCY_KEYS),
      };
      storage.setItem(this.storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or privacy-mode errors cleanly.
    }
  }

  getVaults(bet: number): Record<string, SharedVaultSnapshot> {
    const betKey = formatBetKey(bet);
    const existing = this.vaultsByBet[betKey];
    if (!existing) {
      return this.buildVaultsRecord(this.createDefaultBetBucket());
    }
    return this.buildVaultsRecord(existing);
  }

  commitRound(
    bet: number,
    hits: Readonly<Record<string, number>>,
    idempotencyKey?: string,
  ): SharedVaultCommitResult {
    if (idempotencyKey) {
      const cached = this.idempotencyEntries.find((entry) => entry.key === idempotencyKey);
      if (cached) {
        return cached.result;
      }
    }

    const betKey = formatBetKey(bet);
    const bucket = this.getOrCreateBetBucket(betKey);
    const vaultsBefore = this.buildVaultsRecord(bucket);

    const deltas: SharedVaultDelta[] = [];
    const triggeredConfigs: SharedGuardianConfig[] = [];

    for (const cfg of this.configs) {
      const rawPoints = hits[cfg.id] ?? 0;
      const points = Number.isFinite(rawPoints) && rawPoints > 0 ? Math.floor(rawPoints) : 0;
      const state = bucket[cfg.id];
      const before = Math.max(0, Math.floor(state.current));
      const safeTarget = Math.max(1, cfg.target);
      const total = before + points;

      const triggered = total >= safeTarget;
      const after = triggered ? Math.max(0, total - safeTarget) : total;
      const carryover = triggered ? after : 0;

      state.current = after;
      state.lastDelta = points;
      if (triggered) {
        state.totalAwakenings += 1;
        triggeredConfigs.push(cfg);
      }

      deltas.push({
        id: cfg.id,
        points,
        before,
        after,
        triggered,
        carryover,
      });
    }

    const triggeredIds = triggeredConfigs.map((cfg) => cfg.id);
    const synergyTier = resolveSynergyTier(triggeredIds.length);
    const bonusWin = computeSynergyBonus(bet, triggeredConfigs, synergyTier);
    const vaultsAfter = this.buildVaultsRecord(bucket);

    const result: SharedVaultCommitResult = {
      vaultsBefore,
      vaultsAfter,
      deltas,
      triggeredIds,
      bonusWin,
      synergyTier,
    };

    if (idempotencyKey) {
      this.idempotencyEntries.push({ key: idempotencyKey, result });
      if (this.idempotencyEntries.length > MAX_IDEMPOTENCY_KEYS) {
        this.idempotencyEntries = this.idempotencyEntries.slice(-MAX_IDEMPOTENCY_KEYS);
      }
    }

    this.persist();
    return result;
  }

  forceSetStage(
    bet: number,
    guardianId: string,
    targetValue: number,
  ): Record<string, SharedVaultSnapshot> {
    if (!this.configById.has(guardianId)) {
      return this.getVaults(bet);
    }

    const betKey = formatBetKey(bet);
    const bucket = this.getOrCreateBetBucket(betKey);
    const state = bucket[guardianId];
    const nextValue =
      Number.isFinite(targetValue) && targetValue >= 0 ? Math.floor(targetValue) : 0;
    state.lastDelta = Math.max(0, nextValue - state.current);
    state.current = nextValue;

    this.persist();
    return this.buildVaultsRecord(bucket);
  }

  resetBet(bet: number): void {
    const betKey = formatBetKey(bet);
    delete this.vaultsByBet[betKey];
    this.persist();
  }

  resetAll(): void {
    this.vaultsByBet = {};
    this.idempotencyEntries = [];

    const storage = getSafeStorage();
    if (storage) {
      try {
        storage.removeItem(this.storageKey);
      } catch {
        // Ignore storage removal errors gracefully.
      }
    }
  }
}
