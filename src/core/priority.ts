import type { GameCatalogEntry } from './contracts';

export type LobbySortMode = 'priority' | 'rtp' | 'default';

export const PRIORITY_STORAGE_KEY = 'pulse_arcade_priority_v1';

export const DEFAULT_PRIORITY_ORDER: readonly string[] = [
  'triple-rocket',
  'siam-bass',
  'nova-ascent',
  'cosmic-vault',
  'golden-trinity',
  'solaris-relic',
  'beanstalk-fortune',
  'aetherland',
  'cyber-koi',
  'dragon-bass',
  'neon-drift',
  'bangkok-afterdark',
  'santa-countdown',
];

function getSafeStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function normalizePriorityOrder(
  order: readonly string[],
  catalog: readonly GameCatalogEntry[],
): string[] {
  const validIds = new Set(catalog.map((entry) => entry.id));
  const seen = new Set<string>();
  const result: string[] = [];

  const appendIfValid = (id: unknown) => {
    if (typeof id !== 'string') return;
    if (!validIds.has(id) || seen.has(id)) return;
    seen.add(id);
    result.push(id);
  };

  for (const id of order) {
    appendIfValid(id);
  }
  for (const id of DEFAULT_PRIORITY_ORDER) {
    appendIfValid(id);
  }
  for (const entry of catalog) {
    appendIfValid(entry.id);
  }

  return result;
}

export function loadGamePriority(catalog: readonly GameCatalogEntry[]): string[] {
  const storage = getSafeStorage();
  if (!storage) {
    return normalizePriorityOrder(DEFAULT_PRIORITY_ORDER, catalog);
  }

  try {
    const raw = storage.getItem(PRIORITY_STORAGE_KEY);
    if (!raw) {
      return normalizePriorityOrder(DEFAULT_PRIORITY_ORDER, catalog);
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return normalizePriorityOrder(DEFAULT_PRIORITY_ORDER, catalog);
    }

    const stringIds = parsed.filter((item): item is string => typeof item === 'string');
    return normalizePriorityOrder(stringIds, catalog);
  } catch {
    return normalizePriorityOrder(DEFAULT_PRIORITY_ORDER, catalog);
  }
}

export function saveGamePriority(order: readonly string[]): void {
  const storage = getSafeStorage();
  if (!storage) return;

  try {
    storage.setItem(PRIORITY_STORAGE_KEY, JSON.stringify([...order]));
  } catch {
    // Ignore storage quota or restricted-environment write errors cleanly.
  }
}

export function resetGamePriority(catalog: readonly GameCatalogEntry[]): string[] {
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(PRIORITY_STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted environments.
    }
  }

  return normalizePriorityOrder(DEFAULT_PRIORITY_ORDER, catalog);
}

export function pinGameToTop(order: readonly string[], gameId: string): string[] {
  const index = order.indexOf(gameId);
  if (index === -1) {
    return [...order];
  }
  if (index === 0) {
    return [...order];
  }

  return [gameId, ...order.slice(0, index), ...order.slice(index + 1)];
}

export function moveGamePriority(
  order: readonly string[],
  gameId: string,
  delta: -1 | 1,
): string[] {
  const index = order.indexOf(gameId);
  if (index === -1) {
    return [...order];
  }

  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= order.length) {
    return [...order];
  }

  const next = [...order];
  const current = next[index];
  next[index] = next[targetIndex];
  next[targetIndex] = current;
  return next;
}

function parseLiveNumericRtp(entry: GameCatalogEntry): number | null {
  if (entry.status !== 'live') {
    return null;
  }
  const match = entry.rtp.match(/(\d+(?:\.\d+)?)\s*%/);
  if (!match) {
    return null;
  }
  const value = Number.parseFloat(match[1]);
  return Number.isFinite(value) ? value : null;
}

export function sortCatalogByMode(
  entries: readonly GameCatalogEntry[],
  mode: LobbySortMode,
  priorityOrder: readonly string[],
): GameCatalogEntry[] {
  if (mode === 'default') {
    return [...entries];
  }

  const indexed = entries.map((entry, originalIndex) => ({ entry, originalIndex }));

  if (mode === 'priority') {
    const rankMap = new Map<string, number>();
    priorityOrder.forEach((id, idx) => {
      if (!rankMap.has(id)) {
        rankMap.set(id, idx);
      }
    });

    indexed.sort((a, b) => {
      const rankA = rankMap.get(a.entry.id) ?? Number.MAX_SAFE_INTEGER;
      const rankB = rankMap.get(b.entry.id) ?? Number.MAX_SAFE_INTEGER;
      if (rankA !== rankB) {
        return rankA - rankB;
      }
      return a.originalIndex - b.originalIndex;
    });

    return indexed.map((item) => item.entry);
  }

  // mode === 'rtp': live numeric RTP descending, then live non-numeric, then coming_soon last.
  indexed.sort((a, b) => {
    const rtpA = parseLiveNumericRtp(a.entry);
    const rtpB = parseLiveNumericRtp(b.entry);

    if (rtpA !== null && rtpB !== null) {
      if (rtpA !== rtpB) return rtpB - rtpA;
      return a.originalIndex - b.originalIndex;
    }
    if (rtpA !== null) return -1;
    if (rtpB !== null) return 1;

    const liveA = a.entry.status === 'live' ? 0 : 1;
    const liveB = b.entry.status === 'live' ? 0 : 1;
    if (liveA !== liveB) return liveA - liveB;

    return a.originalIndex - b.originalIndex;
  });

  return indexed.map((item) => item.entry);
}
