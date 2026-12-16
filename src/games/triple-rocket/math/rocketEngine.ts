import { ROCKET_IDS, TOKEN_TO_ROCKET, isRocketTokenSymbol } from './paytable';
import type {
  RocketFlyEvent,
  RocketGrid,
  RocketId,
  RocketRngFn,
  RocketStage,
  RocketVisualState,
} from './types';

export const TRIPLE_ROCKET_POTS_STORAGE_KEY = 'pulse_arcade_triple_rocket_pots_v1';

/**
 * Calibrated Perceived-Growth 3-Rocket Pop parameters (ADR-0006):
 * - Every landed Rocket Token rolls an independent random pop probability (can pop at Stage 1, 2, or 3!).
 * - Visual RocketStage escalates strictly by streak: 0..3 -> Stage 1 (Lit Fuse),
 *   4..9 -> Stage 2 (Blazing Cluster), 10+ -> Stage 3 (Sparkling Overdrive).
 * - Soft ramp + Safety Pity Ceiling prevents pathological infinite dry streaks without
 *   turning the game into a predictable fixed counter or adapting to player losses/balance.
 */
export const ROCKET_TRIGGER_CONFIG = {
  /** Per-token baseline pop probability across Stage 1..3. */
  baseTriggerProb: 0.00534,
  /** Streak where gentle pity ramp begins. */
  softRampStart: 99,
  /** Hard Safety Pity Ceiling (consecutive misses per rocket) guaranteeing a pop. */
  pityCeiling: 137,
  /**
   * When multiple distinct Rocket Token colors land on the SAME spin and one triggers a Rocket Pop,
   * each sibling landed color receives an independent synergy co-pop resonance roll so players
   * organically experience thrilling 2-Rocket and TRIPLE POP! combined Hold & Win entries!
   */
  synergyCoPopProb: 0.24,
} as const;

export interface RocketStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

class MemoryRocketStorage implements RocketStorageAdapter {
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

function resolveDefaultRocketStorage(persist: boolean): RocketStorageAdapter {
  if (!persist) {
    return new MemoryRocketStorage();
  }
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      const probe = '__pulse_triple_rocket_probe__';
      globalThis.localStorage.setItem(probe, '1');
      globalThis.localStorage.removeItem(probe);
      return globalThis.localStorage;
    }
  } catch {
    // Restricted storage (SSR / Node / Safari Private) -> safe in-memory fallback.
  }
  return new MemoryRocketStorage();
}

export function betKeyForRocket(bet: number): string {
  return String(Math.round(bet * 100) / 100);
}

/**
 * Maps a rocket's non-trigger streak to its unmistakable 3-stage pyrotechnic visual RocketStage:
 * - 0..3 -> Stage 1 (Lit Fuse)
 * - 4..9 -> Stage 2 (Blazing Cluster)
 * - 10+  -> Stage 3 (Sparkling Overdrive)
 */
export function streakToRocketStage(streak: number): RocketStage {
  if (streak >= 10) return 3;
  if (streak >= 4) return 2;
  return 1;
}

/**
 * Evaluates the random Rocket Pop probability for a single Rocket Token fly-up at `streak`.
 * Independent of player balance or session losses (zero loss-chasing RNG).
 */
export function computeRocketPopProbability(streak: number): number {
  const { baseTriggerProb, softRampStart, pityCeiling } = ROCKET_TRIGGER_CONFIG;
  if (streak >= pityCeiling - 1) {
    return 1;
  }
  if (streak < softRampStart) {
    return baseTriggerProb;
  }
  const span = Math.max(1, pityCeiling - softRampStart);
  const progress = (streak - softRampStart + 1) / span;
  // Smooth quadratic ramp toward safety pity ceiling
  return Math.min(1, baseTriggerProb + progress * progress * 0.25);
}

export function createInitialRocketState(id: RocketId): RocketVisualState {
  return { id, stage: 1, streak: 0, totalPops: 0 };
}

export function createInitialRocketsRecord(): Record<RocketId, RocketVisualState> {
  return {
    purple: createInitialRocketState('purple'),
    red: createInitialRocketState('red'),
    green: createInitialRocketState('green'),
  };
}

export function cloneRocketsRecord(
  rockets: Record<RocketId, RocketVisualState>,
): Record<RocketId, RocketVisualState> {
  return {
    purple: { ...rockets.purple },
    red: { ...rockets.red },
    green: { ...rockets.green },
  };
}

interface PersistedRocketsPayload {
  version: 1;
  rocketsByBet: Record<string, Record<RocketId, RocketVisualState>>;
}

export interface PerceivedGrowthRocketStoreOptions {
  readonly storage?: RocketStorageAdapter;
  readonly storageKey?: string;
  readonly persist?: boolean;
}

export interface ProcessRocketsResult {
  readonly flyEvents: RocketFlyEvent[];
  readonly triggeredRockets: RocketId[];
  readonly rocketsSnapshot: Record<RocketId, RocketVisualState>;
}

/**
 * Per-Bet Isolated Perceived-Growth 3-Rocket State Store (`pulse_arcade_triple_rocket_pots_v1`).
 * Tracks `{ stage: 1|2|3, streak, totalPops }` independently for every bet level,
 * evaluates per-fly-up random Rocket Pops with Safety Pity Ceiling, and performs
 * selective reset (ONLY triggered rockets reset to Stage 1; sibling rockets stay intact!).
 */
export class PerceivedGrowthRocketStore {
  private readonly storage: RocketStorageAdapter;
  private readonly storageKey: string;
  private rocketsByBet: Record<string, Record<RocketId, RocketVisualState>>;

  constructor(options: PerceivedGrowthRocketStoreOptions = {}) {
    const persist = options.persist ?? true;
    this.storage = options.storage ?? resolveDefaultRocketStorage(persist);
    this.storageKey = options.storageKey ?? TRIPLE_ROCKET_POTS_STORAGE_KEY;
    this.rocketsByBet = this.load();
  }

  private load(): Record<string, Record<RocketId, RocketVisualState>> {
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Partial<PersistedRocketsPayload>;
      if (!parsed || parsed.version !== 1 || !parsed.rocketsByBet) return {};

      const clean: Record<string, Record<RocketId, RocketVisualState>> = {};
      for (const [key, rec] of Object.entries(parsed.rocketsByBet)) {
        if (!rec || typeof rec !== 'object') continue;
        const next = createInitialRocketsRecord();
        for (const id of ROCKET_IDS) {
          const item = (rec as Record<string, Partial<RocketVisualState>>)[id];
          if (!item) continue;
          const streak =
            typeof item.streak === 'number' &&
            Number.isFinite(item.streak) &&
            item.streak >= 0
              ? Math.floor(item.streak)
              : 0;
          const totalPops =
            typeof item.totalPops === 'number' &&
            Number.isFinite(item.totalPops) &&
            item.totalPops >= 0
              ? Math.floor(item.totalPops)
              : 0;
          next[id] = {
            id,
            streak,
            stage: streakToRocketStage(streak),
            totalPops,
          };
        }
        clean[key] = next;
      }
      return clean;
    } catch {
      return {};
    }
  }

  private flush(): void {
    try {
      const payload: PersistedRocketsPayload = {
        version: 1,
        rocketsByBet: this.rocketsByBet,
      };
      this.storage.setItem(this.storageKey, JSON.stringify(payload));
    } catch {
      // Safe fallback in quota-restricted environments.
    }
  }

  /** Returns an immutable snapshot of the 3 rockets isolated to `bet`. */
  public getRocketsForBet(bet: number): Record<RocketId, RocketVisualState> {
    const key = betKeyForRocket(bet);
    let existing = this.rocketsByBet[key];
    if (!existing) {
      existing = createInitialRocketsRecord();
      this.rocketsByBet[key] = existing;
    }
    return cloneRocketsRecord(existing);
  }

  /** Explicitly updates a bet level's 3-rocket state (useful for testing/QA seeding). */
  public setRocketsForBet(
    bet: number,
    rockets: Record<RocketId, RocketVisualState>,
  ): void {
    const key = betKeyForRocket(bet);
    const sanitized = cloneRocketsRecord(rockets);
    for (const id of ROCKET_IDS) {
      sanitized[id].stage = streakToRocketStage(sanitized[id].streak);
    }
    this.rocketsByBet[key] = sanitized;
    this.flush();
  }

  /**
   * Non-destructive Stage 3 preview snapshot for Sales Director demonstration
   * (`STAGE_3_ALL` showcases all 3 Sparkling Overdrive rockets without mutating saved state!).
   */
  public forceStage3Preview(bet: number): Record<RocketId, RocketVisualState> {
    const current = this.getRocketsForBet(bet);
    return {
      purple: {
        id: 'purple',
        stage: 3,
        streak: Math.max(12, current.purple.streak),
        totalPops: current.purple.totalPops,
      },
      red: {
        id: 'red',
        stage: 3,
        streak: Math.max(12, current.red.streak),
        totalPops: current.red.totalPops,
      },
      green: {
        id: 'green',
        stage: 3,
        streak: Math.max(12, current.green.streak),
        totalPops: current.green.totalPops,
      },
    };
  }

  /**
   * Scans the landed 5x3 grid for Rocket Tokens, rolls per-fly-up Rocket Pop triggers,
   * updates streaks & Rocket Stages, applies selective reset ONLY to popped rockets, and persists.
   */
  public processLandedRockets(
    bet: number,
    grid: RocketGrid,
    rng: RocketRngFn,
    forcedPopRockets?: readonly RocketId[],
  ): ProcessRocketsResult {
    const key = betKeyForRocket(bet);
    const working = this.getRocketsForBet(bet);
    const flyEvents: RocketFlyEvent[] = [];
    const triggeredSet = new Set<RocketId>();
    const forcedSet = forcedPopRockets ? new Set<RocketId>(forcedPopRockets) : null;

    // Collect every Rocket Token cell in left-to-right column-major order.
    const landedTokens: Array<{ id: RocketId; col: number; row: number }> = [];
    for (let col = 0; col < grid.length; col++) {
      for (let row = 0; row < grid[col].length; row++) {
        const sym = grid[col][row];
        if (isRocketTokenSymbol(sym)) {
          landedTokens.push({ id: TOKEN_TO_ROCKET[sym], col, row });
        }
      }
    }

    if (landedTokens.length === 0 && (!forcedSet || forcedSet.size === 0)) {
      return {
        flyEvents: [],
        triggeredRockets: [],
        rocketsSnapshot: cloneRocketsRecord(working),
      };
    }

    // Pass 1: Evaluate each landed Rocket Token fly-up independently.
    for (let i = 0; i < landedTokens.length; i++) {
      const token = landedTokens[i];
      const rocket = working[token.id];
      const prevStage = rocket.stage;

      let popNow = false;
      if (forcedSet !== null) {
        popNow = forcedSet.has(token.id) && !triggeredSet.has(token.id);
      } else if (!triggeredSet.has(token.id)) {
        const prob = computeRocketPopProbability(rocket.streak);
        popNow = rng() < prob;
      }

      if (popNow) {
        triggeredSet.add(token.id);
        flyEvents.push({
          id: token.id,
          col: token.col,
          row: token.row,
          prevStage,
          nextStage: 3,
          triggeredPop: true,
        });
      } else if (!triggeredSet.has(token.id)) {
        rocket.streak += 1;
        rocket.stage = streakToRocketStage(rocket.streak);
        flyEvents.push({
          id: token.id,
          col: token.col,
          row: token.row,
          prevStage,
          nextStage: rocket.stage,
          triggeredPop: false,
        });
      } else {
        // Same rocket already popped from an earlier token on this same spin
        flyEvents.push({
          id: token.id,
          col: token.col,
          row: token.row,
          prevStage,
          nextStage: 3,
          triggeredPop: true,
        });
      }
    }

    // Pass 2: Natural multi-rocket synergy co-pop resonance when >= 1 rocket popped
    // AND another distinct rocket token color ALSO landed on the same spin!
    if (forcedSet === null && triggeredSet.size > 0) {
      const seenSibling = new Set<RocketId>();
      for (let i = 0; i < flyEvents.length; i++) {
        const ev = flyEvents[i];
        if (triggeredSet.has(ev.id) || seenSibling.has(ev.id)) continue;
        seenSibling.add(ev.id);
        if (rng() < ROCKET_TRIGGER_CONFIG.synergyCoPopProb) {
          triggeredSet.add(ev.id);
          ev.triggeredPop = true;
          ev.nextStage = 3;
        }
      }
    }

    // Pass 3: Selective Reset — ONLY popped rockets reset back to Stage 1 (streak 0);
    // sibling unpopped rockets preserve their exact streak & stage!
    const triggeredRockets: RocketId[] = ROCKET_IDS.filter((id) =>
      triggeredSet.has(id),
    );
    for (let i = 0; i < triggeredRockets.length; i++) {
      const id = triggeredRockets[i];
      working[id] = {
        id,
        stage: 1,
        streak: 0,
        totalPops: working[id].totalPops + 1,
      };
    }

    this.rocketsByBet[key] = working;
    this.flush();

    return {
      flyEvents,
      triggeredRockets,
      rocketsSnapshot: cloneRocketsRecord(working),
    };
  }

  public reset(): void {
    this.rocketsByBet = {};
    try {
      this.storage.removeItem(this.storageKey);
    } catch {
      // Ignore restricted remove errors.
    }
  }
}
