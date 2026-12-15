import { afterEach, describe, expect, it } from 'vitest';
import {
  GUARDIAN_VAULT_STORAGE_PREFIX,
  PerBetGuardianVaultStore,
  getVisualFillStage,
  type SharedGuardianConfig,
} from '../guardianCollection';

class MemoryStorage implements Storage {
  private readonly store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

const SAMPLE_CONFIGS: readonly SharedGuardianConfig[] = [
  {
    id: 'gold',
    nameEn: 'Gold Sovereign',
    nameTh: 'ราชาทองคำ',
    roleEn: 'Wealth Vault',
    roleTh: 'คลังสมบัติ',
    color: '#FFB830',
    brightColor: '#FFE08A',
    accentBg: 'rgba(255, 184, 48, 0.14)',
    shapeGlyph: '⬡',
    tokenKind: 'coin',
    target: 15,
    bonusMultiplier: 8,
  },
  {
    id: 'jade',
    nameEn: 'Jade Oracle',
    nameTh: 'เทพีหยก',
    roleEn: 'Lotus Vault',
    roleTh: 'คลังดอกบัวหยก',
    color: '#00F0FF',
    brightColor: '#8CF8FF',
    accentBg: 'rgba(0, 240, 255, 0.12)',
    shapeGlyph: '◆',
    tokenKind: 'lotus',
    target: 12,
    bonusMultiplier: 6,
  },
  {
    id: 'crimson',
    nameEn: 'Crimson Dragonlord',
    nameTh: 'ราชามังกรแดง',
    roleEn: 'Flame Vault',
    roleTh: 'คลังเพลิงมังกร',
    color: '#FF2A7A',
    brightColor: '#FF8AB8',
    accentBg: 'rgba(255, 42, 122, 0.15)',
    shapeGlyph: '▲',
    tokenKind: 'ruby',
    target: 18,
    bonusMultiplier: 10,
  },
];

const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

function installMockStorage(): MemoryStorage {
  const mock = new MemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', {
    value: mock,
    configurable: true,
    writable: true,
  });
  return mock;
}

afterEach(() => {
  if (originalLocalStorage) {
    Object.defineProperty(globalThis, 'localStorage', originalLocalStorage);
  } else {
    delete (globalThis as Record<string, unknown>).localStorage;
  }
});

describe('getVisualFillStage', () => {
  it('maps exact deterministic fill boundaries 0..5 including near-full threshold (ratio >= 0.85 or remaining <= 2)', () => {
    expect(getVisualFillStage(0, 15)).toBe(0);
    expect(getVisualFillStage(-3, 15)).toBe(0);

    // Stage 1: (0, 0.30)
    expect(getVisualFillStage(1, 15)).toBe(1);
    expect(getVisualFillStage(4, 15)).toBe(1);

    // Stage 2: [0.30, 0.60)
    expect(getVisualFillStage(5, 15)).toBe(2);
    expect(getVisualFillStage(8, 15)).toBe(2);

    // Stage 3: [0.60, 0.85) with remaining > 2
    expect(getVisualFillStage(9, 15)).toBe(3);
    expect(getVisualFillStage(12, 15)).toBe(3);

    // Stage 4: ratio >= 0.85 OR target - current <= 2
    expect(getVisualFillStage(13, 15)).toBe(4);
    expect(getVisualFillStage(14, 15)).toBe(4);
    expect(getVisualFillStage(10, 12)).toBe(4); // 10/12 = 0.8333, remaining = 2 -> Stage 4!
    expect(getVisualFillStage(9, 12)).toBe(3); // 9/12 = 0.75, remaining = 3 -> Stage 3

    // Stage 5: triggered === true overrides any count
    expect(getVisualFillStage(0, 15, true)).toBe(5);
    expect(getVisualFillStage(15, 15, true)).toBe(5);
  });
});

describe('PerBetGuardianVaultStore', () => {
  it('isolates vaults strictly per bet level so switching bets preserves exact progress', () => {
    installMockStorage();
    const store = new PerBetGuardianVaultStore('test-game', SAMPLE_CONFIGS);

    store.commitRound(10, { gold: 5, jade: 4 });
    store.commitRound(50, { crimson: 9 });

    const bet10 = store.getVaults(10);
    const bet50 = store.getVaults(50);
    const bet20 = store.getVaults(20);

    expect(bet10.gold.current).toBe(5);
    expect(bet10.gold.stage).toBe(2);
    expect(bet10.jade.current).toBe(4);
    expect(bet10.crimson.current).toBe(0);

    expect(bet50.gold.current).toBe(0);
    expect(bet50.crimson.current).toBe(9);
    expect(bet50.crimson.stage).toBe(2);

    expect(bet20.gold.current).toBe(0);
    expect(bet20.jade.current).toBe(0);
    expect(bet20.crimson.current).toBe(0);

    store.resetBet(10);
    expect(store.getVaults(10).gold.current).toBe(0);
    expect(store.getVaults(50).crimson.current).toBe(9);
  });

  it('enforces honest fixed-threshold triggers with surplus carryover and selective reset for untriggered siblings', () => {
    installMockStorage();
    const store = new PerBetGuardianVaultStore('carryover-game', SAMPLE_CONFIGS);

    store.forceSetStage(10, 'gold', 14);
    store.forceSetStage(10, 'jade', 7);
    store.forceSetStage(10, 'crimson', 11);

    const before = store.getVaults(10);
    expect(before.gold.stage).toBe(4);
    expect(before.gold.isNearFull).toBe(true);

    // Gold hits 14 + 3 = 17 >= 15 -> triggers with surplus carryover 2!
    // Jade gets +1 -> 8 (untriggered sibling preserved!)
    // Crimson gets 0 -> 11 (untriggered sibling preserved!)
    const res = store.commitRound(10, { gold: 3, jade: 1, crimson: 0 }, 'round-solo-1');

    expect(res.triggeredIds).toEqual(['gold']);
    expect(res.synergyTier).toBe('SOLO');
    expect(res.bonusWin).toBe(80); // 10 * 8

    const goldDelta = res.deltas.find((d) => d.id === 'gold');
    expect(goldDelta).toEqual({
      id: 'gold',
      points: 3,
      before: 14,
      after: 2,
      triggered: true,
      carryover: 2,
    });

    expect(res.vaultsAfter.gold.current).toBe(2);
    expect(res.vaultsAfter.gold.totalAwakenings).toBe(1);
    expect(res.vaultsAfter.gold.stage).toBe(1);
    expect(res.vaultsAfter.jade.current).toBe(8);
    expect(res.vaultsAfter.jade.totalAwakenings).toBe(0);
    expect(res.vaultsAfter.crimson.current).toBe(11);
    expect(res.vaultsAfter.crimson.totalAwakenings).toBe(0);
  });

  it('calculates Solo (1x), Dual (1.35x), and Triple (1.75x) synergy payouts accurately', () => {
    installMockStorage();
    const store = new PerBetGuardianVaultStore('synergy-game', SAMPLE_CONFIGS);

    // DUAL: Gold (8) + Jade (6) at bet 10 => (80 + 60) * 1.35 = 189.00
    store.forceSetStage(10, 'gold', 14);
    store.forceSetStage(10, 'jade', 11);
    store.forceSetStage(10, 'crimson', 5);
    const dual = store.commitRound(10, { gold: 2, jade: 2, crimson: 1 }, 'round-dual');

    expect(dual.triggeredIds).toEqual(['gold', 'jade']);
    expect(dual.synergyTier).toBe('DUAL');
    expect(dual.bonusWin).toBe(189);
    expect(dual.vaultsAfter.gold.current).toBe(1);
    expect(dual.vaultsAfter.jade.current).toBe(1);
    expect(dual.vaultsAfter.crimson.current).toBe(6);

    // TRIPLE: Gold (8) + Jade (6) + Crimson (10) at bet 20 => (160 + 120 + 200) * 1.75 = 840.00
    store.forceSetStage(20, 'gold', 14);
    store.forceSetStage(20, 'jade', 11);
    store.forceSetStage(20, 'crimson', 17);
    const triple = store.commitRound(20, { gold: 1, jade: 3, crimson: 4 }, 'round-triple');

    expect(triple.triggeredIds).toEqual(['gold', 'jade', 'crimson']);
    expect(triple.synergyTier).toBe('TRIPLE');
    expect(triple.bonusWin).toBe(840);
    expect(triple.vaultsAfter.gold.current).toBe(0);
    expect(triple.vaultsAfter.jade.current).toBe(2);
    expect(triple.vaultsAfter.crimson.current).toBe(3);
  });

  it('guards against duplicate round replays via idempotencyKey (last 20 keys)', () => {
    installMockStorage();
    const store = new PerBetGuardianVaultStore('idem-game', SAMPLE_CONFIGS);

    const first = store.commitRound(10, { gold: 4, jade: 2 }, 'idem-round-01');
    const replay = store.commitRound(10, { gold: 4, jade: 2 }, 'idem-round-01');

    expect(replay).toEqual(first);
    expect(store.getVaults(10).gold.current).toBe(4);
    expect(store.getVaults(10).jade.current).toBe(2);

    // Push 20 more distinct keys so idem-round-01 evicts cleanly from the 20-key cache
    for (let i = 2; i <= 21; i += 1) {
      store.commitRound(10, { crimson: 1 }, `idem-round-${i}`);
    }
    const stillCached = store.commitRound(10, { crimson: 1 }, 'idem-round-21');
    expect(stillCached.vaultsAfter.crimson.current).toBe(2); // 18 triggered at 18 -> 0, +1 -> 1, +1 -> 2
    expect(store.getVaults(10).crimson.current).toBe(2);
  });

  it('persists vaults and idempotency keys in localStorage and survives missing/throwing storage', () => {
    const storage = installMockStorage();
    const storeA = new PerBetGuardianVaultStore('persist-game', SAMPLE_CONFIGS);
    storeA.commitRound(25, { gold: 13, jade: 6 }, 'persist-r1');

    expect(storage.getItem(`${GUARDIAN_VAULT_STORAGE_PREFIX}persist-game`)).not.toBeNull();

    const storeB = new PerBetGuardianVaultStore('persist-game', SAMPLE_CONFIGS);
    const restored = storeB.getVaults(25);
    expect(restored.gold.current).toBe(13);
    expect(restored.gold.stage).toBe(4);
    expect(restored.gold.isNearFull).toBe(true);
    expect(restored.jade.current).toBe(6);

    // Replaying the same key after reload must not double-add
    storeB.commitRound(25, { gold: 13, jade: 6 }, 'persist-r1');
    expect(storeB.getVaults(25).gold.current).toBe(13);

    storeB.resetAll();
    expect(storage.getItem(`${GUARDIAN_VAULT_STORAGE_PREFIX}persist-game`)).toBeNull();
    expect(storeB.getVaults(25).gold.current).toBe(0);

    // Graceful fallback when localStorage throws
    Object.defineProperty(globalThis, 'localStorage', {
      get() {
        throw new Error('Blocked storage');
      },
      configurable: true,
    });
    const safeStore = new PerBetGuardianVaultStore('blocked-game', SAMPLE_CONFIGS);
    expect(() => safeStore.commitRound(10, { gold: 3 })).not.toThrow();
    expect(safeStore.getVaults(10).gold.current).toBe(3);
  });
});
