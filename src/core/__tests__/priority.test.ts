import { afterEach, describe, expect, it } from 'vitest';
import { GAME_CATALOG } from '../catalog';
import { getDictionary } from '../i18n';
import {
  DEFAULT_PRIORITY_ORDER,
  PRIORITY_STORAGE_KEY,
  loadGamePriority,
  moveGamePriority,
  normalizePriorityOrder,
  pinGameToTop,
  resetGamePriority,
  saveGamePriority,
  sortCatalogByMode,
} from '../priority';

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

const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

function installMockStorage(storage?: Storage): MemoryStorage {
  const mock = (storage ?? new MemoryStorage()) as MemoryStorage;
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

describe('normalizePriorityOrder', () => {
  it('deduplicates entries, strips unknown IDs, and appends missing IDs in DEFAULT_PRIORITY_ORDER then catalog order', () => {
    const normalized = normalizePriorityOrder(
      ['neon-drift', 'unknown-game', 'neon-drift', 'phantom-heist'],
      GAME_CATALOG,
    );

    expect(normalized).toHaveLength(GAME_CATALOG.length);
    expect(new Set(normalized).size).toBe(GAME_CATALOG.length);
    expect(normalized.slice(0, 2)).toEqual(['neon-drift', 'phantom-heist']);
    expect(normalized[2]).toBe(DEFAULT_PRIORITY_ORDER[0]);
    expect(normalized).not.toContain('unknown-game');
  });

  it('defaults to hot live games ahead of coming-soon modules', () => {
    const normalized = normalizePriorityOrder([], GAME_CATALOG);
    expect(normalized.slice(0, 4)).toEqual(['triple-rocket', 'siam-bass', 'nova-ascent', 'cosmic-vault']);
    expect(normalized[normalized.length - 1]).toBe('phantom-heist');
  });
});

describe('pinGameToTop & moveGamePriority', () => {
  it('pins a game to index 0 immutably without altering other relative positions', () => {
    const initial = ['a', 'b', 'c', 'd'];
    const pinned = pinGameToTop(initial, 'c');

    expect(pinned).toEqual(['c', 'a', 'b', 'd']);
    expect(initial).toEqual(['a', 'b', 'c', 'd']);
    expect(pinGameToTop(initial, 'a')).toEqual(['a', 'b', 'c', 'd']);
    expect(pinGameToTop(initial, 'missing')).toEqual(['a', 'b', 'c', 'd']);
  });

  it('moves a game earlier (-1) and later (+1) immutably and clamps cleanly at bounds', () => {
    const initial = ['a', 'b', 'c', 'd'];

    expect(moveGamePriority(initial, 'c', -1)).toEqual(['a', 'c', 'b', 'd']);
    expect(moveGamePriority(initial, 'b', 1)).toEqual(['a', 'c', 'b', 'd']);
    expect(moveGamePriority(initial, 'a', -1)).toEqual(['a', 'b', 'c', 'd']);
    expect(moveGamePriority(initial, 'd', 1)).toEqual(['a', 'b', 'c', 'd']);
    expect(moveGamePriority(initial, 'missing', 1)).toEqual(['a', 'b', 'c', 'd']);
    expect(initial).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('sortCatalogByMode', () => {
  it('sorts by exact priorityOrder in priority mode (allowing any game including coming_soon to be pinned)', () => {
    const customOrder = pinGameToTop(
      normalizePriorityOrder(DEFAULT_PRIORITY_ORDER, GAME_CATALOG),
      'phantom-heist',
    );
    const sorted = sortCatalogByMode(GAME_CATALOG, 'priority', customOrder);

    expect(sorted.map((g) => g.id)).toEqual(customOrder);
    expect(sorted[0]?.id).toBe('phantom-heist');
  });

  it('sorts live numeric RTP descending and places non-numeric and coming_soon games last in rtp mode', () => {
    const sorted = sortCatalogByMode(GAME_CATALOG, 'rtp', DEFAULT_PRIORITY_ORDER);
    const ids = sorted.map((g) => g.id);

    expect(ids[0]).toBe('cyber-koi'); // 96.8%
    expect(ids.slice(1, 3)).toEqual(['aetherland', 'dragon-bass']); // 96.7%
    expect(ids[3]).toBe('solaris-relic'); // 96.6%
    expect(ids.slice(4, 6)).toEqual(['neon-drift', 'beanstalk-fortune']); // 96.5%
    expect(ids[6]).toBe('cosmic-vault'); // 96.4%
    expect(ids[7]).toBe('golden-trinity'); // 96.3%
    expect(ids[8]).toBe('triple-rocket'); // 96.0%
    expect(ids[9]).toBe('siam-bass');
    expect(ids[10]).toBe('nova-ascent');
    expect(ids.slice(11, 13)).toEqual(['santa-countdown', 'bangkok-afterdark']); // live non-numeric
    expect(ids[13]).toBe('phantom-heist'); // coming_soon last despite 96.6% (Target)
  });

  it('preserves input order immutably in default mode', () => {
    const sorted = sortCatalogByMode(GAME_CATALOG, 'default', DEFAULT_PRIORITY_ORDER);
    expect(sorted.map((g) => g.id)).toEqual(GAME_CATALOG.map((g) => g.id));
    expect(sorted).not.toBe(GAME_CATALOG);
  });
});

describe('localStorage persistence (loadGamePriority, saveGamePriority, resetGamePriority)', () => {
  it('saves, loads, normalizes, and resets priority order cleanly via localStorage', () => {
    const storage = installMockStorage();

    expect(loadGamePriority(GAME_CATALOG)).toEqual(
      normalizePriorityOrder(DEFAULT_PRIORITY_ORDER, GAME_CATALOG),
    );

    const custom = pinGameToTop(loadGamePriority(GAME_CATALOG), 'dragon-bass');
    saveGamePriority(custom);

    expect(storage.getItem(PRIORITY_STORAGE_KEY)).toBe(JSON.stringify(custom));
    expect(loadGamePriority(GAME_CATALOG)).toEqual(custom);

    // Handles corrupted JSON safely
    storage.setItem(PRIORITY_STORAGE_KEY, '{not-valid-json');
    expect(loadGamePriority(GAME_CATALOG)).toEqual(
      normalizePriorityOrder(DEFAULT_PRIORITY_ORDER, GAME_CATALOG),
    );

    // Resets and removes storage key
    saveGamePriority(custom);
    const reset = resetGamePriority(GAME_CATALOG);
    expect(storage.getItem(PRIORITY_STORAGE_KEY)).toBeNull();
    expect(reset).toEqual(normalizePriorityOrder(DEFAULT_PRIORITY_ORDER, GAME_CATALOG));
  });

  it('handles missing or throwing localStorage without throwing', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      get() {
        throw new Error('Storage disabled');
      },
      configurable: true,
    });

    const fallback = loadGamePriority(GAME_CATALOG);
    expect(fallback).toEqual(normalizePriorityOrder(DEFAULT_PRIORITY_ORDER, GAME_CATALOG));
    expect(() => saveGamePriority(fallback)).not.toThrow();
    expect(resetGamePriority(GAME_CATALOG)).toEqual(fallback);
  });
});

describe('priority i18n keys', () => {
  it('exposes complete EN and TH lobby priority and sort labels', () => {
    const en = getDictionary('en').hub;
    const th = getDictionary('th').hub;

    expect(en.sortPriority).toBe('TOP HITS');
    expect(en.sortRtp).toBe('HIGH RTP');
    expect(en.priorityManage).toBe('PRIORITY');
    expect(en.priorityDone).toBe('DONE');
    expect(en.priorityReset).toBe('RESET');
    expect(en.priorityPinTop).toBe('TOP #1');
    expect(en.priorityMoveLeft).toBe('Move earlier');
    expect(en.priorityMoveRight).toBe('Move later');
    expect(en.priorityHotBadge).toBe('HOT');
    expect(en.priorityBannerHint).toBe('Rank your top-hit games — saved automatically');

    expect(th.sortPriority).toBe('ยอดฮิต');
    expect(th.sortRtp).toBe('RTP สูงสุด');
    expect(th.priorityManage).toBe('จัดลำดับ');
    expect(th.priorityDone).toBe('เสร็จสิ้น');
    expect(th.priorityReset).toBe('รีเซ็ต');
    expect(th.priorityPinTop).toBe('ดันขึ้น #1');
    expect(th.priorityMoveLeft).toBe('เลื่อนขึ้น');
    expect(th.priorityMoveRight).toBe('เลื่อนลง');
    expect(th.priorityHotBadge).toBe('ฮิต');
    expect(th.priorityBannerHint).toBe('จัดลำดับเกมยอดฮิตตามใจชอบ — บันทึกอัตโนมัติ');
  });
});
