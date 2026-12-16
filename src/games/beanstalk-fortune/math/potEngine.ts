import { BEAN_TO_POT, POT_IDS, isMagicBeanSymbol } from './paytable';
import type {
  BeanGrid,
  BeanstalkRngFn,
  GrowthForm,
  PotFlyEvent,
  PotId,
  PotVisualState,
} from './types';

export const BEANSTALK_POTS_STORAGE_KEY = 'pulse_arcade_beanstalk_pots_v1';

/**
 * Calibrated Perceived-Growth Pot Burst parameters (ADR-0006):
 * - Every landed Magic Bean rolls an independent random burst probability (can burst at Form 1, 2, or 3!).
 * - Visual GrowthForm evolves strictly by streak: 0..3 -> Form 1, 4..9 -> Form 2, 10+ -> Form 3.
 * - Soft ramp + Safety Pity Ceiling prevents pathological infinite dry streaks without
 *   turning the game into a predictable fixed counter or adapting to player losses/balance.
 */
export const POT_TRIGGER_CONFIG = {
  /** Per-bean baseline burst probability across Form 1..3. */
  baseTriggerProb: 0.00556,
  /** Streak where gentle pity ramp begins. */
  softRampStart: 95,
  /** Hard Safety Pity Ceiling (consecutive misses per pot) guaranteeing a burst. */
  pityCeiling: 133,
  /**
   * When multiple distinct Magic Bean colors land on the SAME spin and one triggers a Pot Burst,
   * each sibling landed color receives an independent synergy co-burst resonance roll so players
   * organically experience thrilling 2-Pot and 3-Pot combined Hold & Win entries!
   */
  synergyCoBurstProb: 0.24,
} as const;

export interface BeanStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

class MemoryBeanStorage implements BeanStorageAdapter {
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

function resolveDefaultBeanStorage(persist: boolean): BeanStorageAdapter {
  if (!persist) {
    return new MemoryBeanStorage();
  }
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      const probe = '__pulse_beanstalk_probe__';
      globalThis.localStorage.setItem(probe, '1');
      globalThis.localStorage.removeItem(probe);
      return globalThis.localStorage;
    }
  } catch {
    // Restricted storage (SSR / Node / Safari Private) -> safe in-memory fallback.
  }
  return new MemoryBeanStorage();
}

export function betKeyForPot(bet: number): string {
  return String(Math.round(bet * 100) / 100);
}

/**
 * Maps a pot's non-trigger streak to its unmistakable 3-stage visual GrowthForm:
 * - 0..3 -> Form 1 (Sprout)
 * - 4..9 -> Form 2 (Vine Cottage)
 * - 10+  -> Form 3 (Golden Cloud Castle)
 */
export function streakToGrowthForm(streak: number): GrowthForm {
  if (streak >= 10) return 3;
  if (streak >= 4) return 2;
  return 1;
}

/**
 * Evaluates the random Pot Burst probability for a single Magic Bean fly-up at `streak`.
 * Independent of player balance or session losses (zero loss-chasing RNG).
 */
export function computePotBurstProbability(streak: number): number {
  const { baseTriggerProb, softRampStart, pityCeiling } = POT_TRIGGER_CONFIG;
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

export function createInitialPotState(id: PotId): PotVisualState {
  return { id, form: 1, streak: 0, totalBursts: 0 };
}

export function createInitialPotsRecord(): Record<PotId, PotVisualState> {
  return {
    gold: createInitialPotState('gold'),
    emerald: createInitialPotState('emerald'),
    crimson: createInitialPotState('crimson'),
  };
}

export function clonePotsRecord(
  pots: Record<PotId, PotVisualState>,
): Record<PotId, PotVisualState> {
  return {
    gold: { ...pots.gold },
    emerald: { ...pots.emerald },
    crimson: { ...pots.crimson },
  };
}

interface PersistedPotsPayload {
  version: 1;
  potsByBet: Record<string, Record<PotId, PotVisualState>>;
}

export interface PerceivedGrowthPotStoreOptions {
  readonly storage?: BeanStorageAdapter;
  readonly storageKey?: string;
  readonly persist?: boolean;
}

export interface ProcessBeansResult {
  readonly flyEvents: PotFlyEvent[];
  readonly triggeredPots: PotId[];
  readonly potsSnapshot: Record<PotId, PotVisualState>;
}

/**
 * Per-Bet Isolated Perceived-Growth 3-Pot State Store (`pulse_arcade_beanstalk_pots_v1`).
 * Tracks `{ form: 1|2|3, streak, totalBursts }` independently for every bet level,
 * evaluates per-fly-up random Pot Bursts with Safety Pity Ceiling, and performs
 * selective reset (ONLY triggered pots reset to Form 1; sibling pots stay intact!).
 */
export class PerceivedGrowthPotStore {
  private readonly storage: BeanStorageAdapter;
  private readonly storageKey: string;
  private potsByBet: Record<string, Record<PotId, PotVisualState>>;

  constructor(options: PerceivedGrowthPotStoreOptions = {}) {
    const persist = options.persist ?? true;
    this.storage = options.storage ?? resolveDefaultBeanStorage(persist);
    this.storageKey = options.storageKey ?? BEANSTALK_POTS_STORAGE_KEY;
    this.potsByBet = this.load();
  }

  private load(): Record<string, Record<PotId, PotVisualState>> {
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Partial<PersistedPotsPayload>;
      if (!parsed || parsed.version !== 1 || !parsed.potsByBet) return {};

      const clean: Record<string, Record<PotId, PotVisualState>> = {};
      for (const [key, rec] of Object.entries(parsed.potsByBet)) {
        if (!rec || typeof rec !== 'object') continue;
        const next = createInitialPotsRecord();
        for (const id of POT_IDS) {
          const item = (rec as Record<string, Partial<PotVisualState>>)[id];
          if (!item) continue;
          const streak =
            typeof item.streak === 'number' &&
            Number.isFinite(item.streak) &&
            item.streak >= 0
              ? Math.floor(item.streak)
              : 0;
          const totalBursts =
            typeof item.totalBursts === 'number' &&
            Number.isFinite(item.totalBursts) &&
            item.totalBursts >= 0
              ? Math.floor(item.totalBursts)
              : 0;
          next[id] = {
            id,
            streak,
            form: streakToGrowthForm(streak),
            totalBursts,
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
      const payload: PersistedPotsPayload = {
        version: 1,
        potsByBet: this.potsByBet,
      };
      this.storage.setItem(this.storageKey, JSON.stringify(payload));
    } catch {
      // Safe fallback in quota-restricted environments.
    }
  }

  /** Returns an immutable snapshot of the 3 pots isolated to `bet`. */
  public getPotsForBet(bet: number): Record<PotId, PotVisualState> {
    const key = betKeyForPot(bet);
    let existing = this.potsByBet[key];
    if (!existing) {
      existing = createInitialPotsRecord();
      this.potsByBet[key] = existing;
    }
    return clonePotsRecord(existing);
  }

  /** Explicitly updates a bet level's 3-pot state (useful for testing/QA seeding). */
  public setPotsForBet(
    bet: number,
    pots: Record<PotId, PotVisualState>,
  ): void {
    const key = betKeyForPot(bet);
    const sanitized = clonePotsRecord(pots);
    for (const id of POT_IDS) {
      sanitized[id].form = streakToGrowthForm(sanitized[id].streak);
    }
    this.potsByBet[key] = sanitized;
    this.flush();
  }

  /**
   * Non-destructive Form 3 preview snapshot for Sales Director demonstration
   * (`FORM_3_ALL` shows all 3 towering Golden Cloud Castles without mutating saved state!).
   */
  public forceForm3Preview(bet: number): Record<PotId, PotVisualState> {
    const current = this.getPotsForBet(bet);
    return {
      gold: {
        id: 'gold',
        form: 3,
        streak: Math.max(12, current.gold.streak),
        totalBursts: current.gold.totalBursts,
      },
      emerald: {
        id: 'emerald',
        form: 3,
        streak: Math.max(12, current.emerald.streak),
        totalBursts: current.emerald.totalBursts,
      },
      crimson: {
        id: 'crimson',
        form: 3,
        streak: Math.max(12, current.crimson.streak),
        totalBursts: current.crimson.totalBursts,
      },
    };
  }

  /**
   * Scans the landed 5x3 grid for Magic Bean Tokens, rolls per-fly-up Pot Burst triggers,
   * updates streaks & Growth Forms, applies selective reset ONLY to burst pots, and persists.
   */
  public processLandedBeans(
    bet: number,
    grid: BeanGrid,
    rng: BeanstalkRngFn,
    forcedBurstPots?: readonly PotId[],
  ): ProcessBeansResult {
    const key = betKeyForPot(bet);
    const working = this.getPotsForBet(bet);
    const flyEvents: PotFlyEvent[] = [];
    const triggeredSet = new Set<PotId>();
    const forcedSet = forcedBurstPots ? new Set<PotId>(forcedBurstPots) : null;

    // Collect every Magic Bean cell in left-to-right column-major order.
    const landedBeans: Array<{ id: PotId; col: number; row: number }> = [];
    for (let col = 0; col < grid.length; col++) {
      for (let row = 0; row < grid[col].length; row++) {
        const sym = grid[col][row];
        if (isMagicBeanSymbol(sym)) {
          landedBeans.push({ id: BEAN_TO_POT[sym], col, row });
        }
      }
    }

    if (landedBeans.length === 0 && (!forcedSet || forcedSet.size === 0)) {
      return {
        flyEvents: [],
        triggeredPots: [],
        potsSnapshot: clonePotsRecord(working),
      };
    }

    // Pass 1: Evaluate each landed Magic Bean fly-up independently.
    for (let i = 0; i < landedBeans.length; i++) {
      const bean = landedBeans[i];
      const pot = working[bean.id];
      const prevForm = pot.form;

      let burstNow = false;
      if (forcedSet !== null) {
        burstNow = forcedSet.has(bean.id) && !triggeredSet.has(bean.id);
      } else if (!triggeredSet.has(bean.id)) {
        const prob = computePotBurstProbability(pot.streak);
        burstNow = rng() < prob;
      }

      if (burstNow) {
        triggeredSet.add(bean.id);
        flyEvents.push({
          id: bean.id,
          col: bean.col,
          row: bean.row,
          prevForm,
          nextForm: 3,
          triggeredBurst: true,
        });
      } else if (!triggeredSet.has(bean.id)) {
        pot.streak += 1;
        pot.form = streakToGrowthForm(pot.streak);
        flyEvents.push({
          id: bean.id,
          col: bean.col,
          row: bean.row,
          prevForm,
          nextForm: pot.form,
          triggeredBurst: false,
        });
      } else {
        // Same pot already burst from an earlier bean on this same spin
        flyEvents.push({
          id: bean.id,
          col: bean.col,
          row: bean.row,
          prevForm,
          nextForm: 3,
          triggeredBurst: true,
        });
      }
    }

    // Pass 2: Natural multi-pot synergy co-burst resonance when >= 1 pot burst
    // AND another distinct bean color ALSO landed on the same spin!
    if (forcedSet === null && triggeredSet.size > 0) {
      const seenSibling = new Set<PotId>();
      for (let i = 0; i < flyEvents.length; i++) {
        const ev = flyEvents[i];
        if (triggeredSet.has(ev.id) || seenSibling.has(ev.id)) continue;
        seenSibling.add(ev.id);
        if (rng() < POT_TRIGGER_CONFIG.synergyCoBurstProb) {
          triggeredSet.add(ev.id);
          ev.triggeredBurst = true;
          ev.nextForm = 3;
        }
      }
    }

    // Pass 3: Selective Reset — ONLY triggered pots reset back to Form 1 (streak 0);
    // sibling untriggered pots preserve their exact streak & form!
    const triggeredPots: PotId[] = POT_IDS.filter((id) => triggeredSet.has(id));
    for (let i = 0; i < triggeredPots.length; i++) {
      const id = triggeredPots[i];
      working[id] = {
        id,
        form: 1,
        streak: 0,
        totalBursts: working[id].totalBursts + 1,
      };
    }

    this.potsByBet[key] = working;
    this.flush();

    return {
      flyEvents,
      triggeredPots,
      potsSnapshot: clonePotsRecord(working),
    };
  }

  public reset(): void {
    this.potsByBet = {};
    try {
      this.storage.removeItem(this.storageKey);
    } catch {
      // Ignore restricted remove errors.
    }
  }
}
