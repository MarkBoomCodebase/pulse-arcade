import { GAME_CATALOG } from './catalog';

export type AppRoute =
  | { name: 'hub' }
  | { name: 'play'; gameId: string };

type RouteListener = (route: AppRoute) => void;

const PLAY_PATH_REGEX = /^\/?play\/([a-z0-9-]+)\/?$/i;
const listeners = new Set<RouteListener>();

export function isLiveGameId(gameId: string): boolean {
  const normalized = gameId.toLowerCase();
  return GAME_CATALOG.some((entry) => entry.id === normalized && entry.status === 'live');
}

export function parseRoute(pathname: string, hash: string = ''): AppRoute {
  const pathMatch = pathname.match(PLAY_PATH_REGEX);
  if (pathMatch && pathMatch[1]) {
    const gameId = pathMatch[1].toLowerCase();
    return { name: 'play', gameId };
  }

  const normalizedHash = hash.replace(/^#/, '');
  const hashMatch = normalizedHash.match(PLAY_PATH_REGEX);
  if (hashMatch && hashMatch[1]) {
    const gameId = hashMatch[1].toLowerCase();
    return { name: 'play', gameId };
  }

  return { name: 'hub' };
}

export function getCurrentRoute(): AppRoute {
  if (typeof window === 'undefined') {
    return { name: 'hub' };
  }
  return parseRoute(window.location.pathname, window.location.hash);
}

export function getRouteHref(route: AppRoute): string {
  if (route.name === 'play') {
    return `/play/${encodeURIComponent(route.gameId)}`;
  }
  return '/';
}

function notifyAll(route: AppRoute): void {
  for (const listener of listeners) {
    try {
      listener(route);
    } catch {
      // Protect other subscribers from consumer errors.
    }
  }
}

export function navigateTo(route: AppRoute, options?: { replace?: boolean }): void {
  if (typeof window === 'undefined') return;

  const targetPath = getRouteHref(route);
  const current = getCurrentRoute();
  const isSame =
    current.name === route.name &&
    (current.name === 'hub' || (route.name === 'play' && current.gameId === route.gameId));

  if (isSame) {
    notifyAll(route);
    return;
  }

  const canUseHistory =
    window.location.protocol === 'http:' || window.location.protocol === 'https:';

  if (canUseHistory) {
    try {
      if (options?.replace) {
        window.history.replaceState(null, '', targetPath);
      } else {
        window.history.pushState(null, '', targetPath);
      }
      notifyAll(route);
      return;
    } catch {
      // Fall through to hash routing if history mutation is restricted.
    }
  }

  window.location.hash = `#${targetPath}`;
  notifyAll(route);
}

export function navigateToHub(options?: { replace?: boolean }): void {
  navigateTo({ name: 'hub' }, options);
}

export function navigateToGame(gameId: string, options?: { replace?: boolean }): void {
  navigateTo({ name: 'play', gameId }, options);
}

export function subscribeRoute(listener: RouteListener): () => void {
  listeners.add(listener);

  if (typeof window === 'undefined') {
    return () => {
      listeners.delete(listener);
    };
  }

  const handleBrowserChange = () => {
    listener(getCurrentRoute());
  };

  window.addEventListener('popstate', handleBrowserChange);
  window.addEventListener('hashchange', handleBrowserChange);

  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', handleBrowserChange);
    window.removeEventListener('hashchange', handleBrowserChange);
  };
}
