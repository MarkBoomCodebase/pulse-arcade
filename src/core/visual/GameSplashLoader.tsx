import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { getCatalogEntry } from '../catalog';
import type { Locale } from '../contracts';

export interface GameSplashTheme {
  readonly id: string;
  readonly bg: string;
  readonly emblem?: string;
  readonly accent: string;
  readonly secondary: string;
  readonly themeClass: string;
  readonly titleTh: string;
  readonly monogram: string;
  readonly preloadUrls: readonly string[];
}

export const GAME_SPLASH_THEMES: Readonly<Record<string, GameSplashTheme>> = {
  'dragon-bass': {
    id: 'dragon-bass',
    bg: '/assets/dragon-bass/dragon-backdrop.jpg',
    emblem: '/assets/dragon-bass/guardian-dragon.jpg',
    accent: '#FFB830',
    secondary: '#E03A4B',
    themeClass: 'is-dragon',
    titleTh: 'วิหารมังกรเบส',
    monogram: 'DB',
    preloadUrls: [
      '/assets/dragon-bass/dragon-backdrop.jpg',
      '/assets/dragon-bass/dragon-arena.jpg',
      '/assets/dragon-bass/guardian-dragon.jpg',
      '/assets/dragon-bass/guardian-phoenix.jpg',
      '/assets/dragon-bass/guardian-taiko.jpg',
      '/assets/dragon-bass/vessel-dragon.png',
      '/assets/dragon-bass/vessel-phoenix.png',
      '/assets/dragon-bass/vessel-taiko.png',
    ],
  },
  'golden-trinity': {
    id: 'golden-trinity',
    bg: '/assets/golden-trinity/backdrop.jpg',
    emblem: '/assets/golden-trinity/guardian-gold.jpg',
    accent: '#FFD266',
    secondary: '#16E098',
    themeClass: 'is-trinity',
    titleTh: 'ไตรเทพทองคำ',
    monogram: 'GT',
    preloadUrls: [
      '/assets/golden-trinity/backdrop.jpg',
      '/assets/golden-trinity/stage-bg.jpg',
      '/assets/golden-trinity/guardian-gold.jpg',
      '/assets/golden-trinity/guardian-jade.jpg',
      '/assets/golden-trinity/guardian-crimson.jpg',
    ],
  },
  'solaris-relic': {
    id: 'solaris-relic',
    bg: '/assets/solaris-relic/solaris-backdrop.jpg',
    emblem: '/assets/solaris-relic/guardian-solaris.jpg',
    accent: '#FFB830',
    secondary: '#3EE8FF',
    themeClass: 'is-solaris',
    titleTh: 'มหาวิหารสุริยเทพ',
    monogram: 'SR',
    preloadUrls: [
      '/assets/solaris-relic/solaris-backdrop.jpg',
      '/assets/solaris-relic/solaris-arena-bg.jpg',
      '/assets/solaris-relic/guardian-solaris.jpg',
    ],
  },
  'cyber-koi': {
    id: 'cyber-koi',
    bg: '/assets/cyber-koi/koi-backdrop.jpg',
    emblem: '/assets/cyber-koi/sym-koi.jpg',
    accent: '#35F0FF',
    secondary: '#FF6CA8',
    themeClass: 'is-koi',
    titleTh: 'ปลาคาร์ฟไซเบอร์',
    monogram: 'CK',
    preloadUrls: [
      '/assets/cyber-koi/koi-backdrop.jpg',
      '/assets/cyber-koi/koi-pond-bg.jpg',
      '/assets/cyber-koi/sym-koi.jpg',
    ],
  },
  aetherland: {
    id: 'aetherland',
    bg: '/assets/thumbnails/aetherland.jpg',
    accent: '#FFB830',
    secondary: '#35F0FF',
    themeClass: 'is-aether',
    titleTh: 'อีเธอร์แลนด์ เมนสเตจ',
    monogram: 'AE',
    preloadUrls: ['/assets/thumbnails/aetherland.jpg'],
  },
  'neon-drift': {
    id: 'neon-drift',
    bg: '/assets/thumbnails/neon-drift.jpg',
    emblem: '/assets/neon-drift/guardian-apex.jpg',
    accent: '#00F0FF',
    secondary: '#FF3C7E',
    themeClass: 'is-drift',
    titleTh: 'นีออนดริฟต์ เทอร์โบ',
    monogram: 'ND',
    preloadUrls: [
      '/assets/thumbnails/neon-drift.jpg',
      '/assets/neon-drift/guardian-apex.jpg',
    ],
  },
  'cosmic-vault': {
    id: 'cosmic-vault',
    bg: '/assets/thumbnails/cosmic-vault.jpg',
    emblem: '/assets/cosmic-vault/guardian-starcore.jpg',
    accent: '#F5C35E',
    secondary: '#9E7BFF',
    themeClass: 'is-cosmic',
    titleTh: 'ตู้เซฟเลเซอร์อวกาศ',
    monogram: 'CV',
    preloadUrls: [
      '/assets/thumbnails/cosmic-vault.jpg',
      '/assets/cosmic-vault/guardian-starcore.jpg',
    ],
  },
  'bangkok-afterdark': {
    id: 'bangkok-afterdark',
    bg: '/assets/thumbnails/bangkok-afterdark.jpg',
    emblem: '/assets/bangkok-afterdark/guardian-mali.jpg',
    accent: '#FF72B6',
    secondary: '#FFB830',
    themeClass: 'is-bangkok',
    titleTh: 'บางกอก อาฟเตอร์ดาร์ก',
    monogram: 'BK',
    preloadUrls: [
      '/assets/thumbnails/bangkok-afterdark.jpg',
      '/assets/bangkok-afterdark/guardian-mali.jpg',
    ],
  },
  'santa-countdown': {
    id: 'santa-countdown',
    bg: '/assets/thumbnails/santa-countdown.jpg',
    accent: '#7CEBFF',
    secondary: '#FFD266',
    themeClass: 'is-santa',
    titleTh: 'ซานต้า เคานต์ดาวน์ 2027',
    monogram: 'SC',
    preloadUrls: ['/assets/thumbnails/santa-countdown.jpg'],
  },
  'beanstalk-fortune': {
    id: 'beanstalk-fortune',
    bg: '/assets/beanstalk-fortune/backdrop.jpg',
    emblem: '/assets/beanstalk-fortune/char-jack.png',
    accent: '#FFB830',
    secondary: '#24D66E',
    themeClass: 'is-beanstalk',
    titleTh: 'ต้นถั่ววิเศษมหัศจรรย์',
    monogram: 'BF',
    preloadUrls: [
      '/assets/beanstalk-fortune/backdrop.jpg',
      '/assets/beanstalk-fortune/stage-meadow.jpg',
      '/assets/beanstalk-fortune/char-jack.png',
      '/assets/beanstalk-fortune/char-pip.png',
      '/assets/beanstalk-fortune/char-gilda.png',
      '/assets/beanstalk-fortune/form-1-sprout.png',
      '/assets/beanstalk-fortune/form-2-cottage.png',
      '/assets/beanstalk-fortune/form-3-castle.png',
      '/assets/beanstalk-fortune/ui-spin-wood.png',
      '/assets/beanstalk-fortune/ui-btn-plank.png',
      '/assets/beanstalk-fortune/ui-btn-buy.png',
    ],
  },
  'nova-ascent': {
    id: 'nova-ascent',
    bg: '/assets/thumbnails/nova-ascent.jpg',
    accent: '#F5C27D',
    secondary: '#52E9E2',
    themeClass: 'is-nova',
    titleTh: 'โนวา แอสเซนต์',
    monogram: 'NA',
    preloadUrls: ['/assets/thumbnails/nova-ascent.jpg', ...['sky', 'atlas', 'grand', 'deck'].map(key => '/assets/nova-ascent/' + key + '.webp')],
  },
  'siam-bass': {
    id: 'siam-bass',
    bg: '/assets/siam-bass/backdrop.jpg',
    emblem: '/assets/siam-bass/red-3.png',
    accent: '#FFCC65',
    secondary: '#FF3975',
    themeClass: 'is-siam',
    titleTh: 'สยามเบส',
    monogram: 'SB',
    preloadUrls: [
      '/assets/siam-bass/backdrop.jpg',
      ...['logo','spin','plaque','buy','corner','purple-1','red-1','green-1',
        'purple','red','green','wild','drum','phones','elephant','speaker','A','Q','K','J','wheel','coin',
        'big','mega','euphoria','grand','total','digits','triple',
        'violet','ruby','jade','crest','needle','rim'
      ].map(name => '/assets/siam-bass/' + name + '.png'),
    ],
  },
  'triple-rocket': {
    id: 'triple-rocket',
    bg: '/assets/triple-rocket/backdrop.jpg',
    emblem: '/assets/triple-rocket/rocket-red-3.png',
    accent: '#FFD24C',
    secondary: '#FF2E4D',
    themeClass: 'is-triple-rocket',
    titleTh: 'จรวดมหาโชค 3 สี',
    monogram: 'TR',
    preloadUrls: [
      '/assets/triple-rocket/backdrop.jpg',
      '/assets/triple-rocket/stage-sky.jpg',
      '/assets/triple-rocket/rocket-purple-1.png',
      '/assets/triple-rocket/rocket-purple-3.png',
      '/assets/triple-rocket/rocket-red-1.png',
      '/assets/triple-rocket/rocket-red-3.png',
      '/assets/triple-rocket/rocket-green-1.png',
      '/assets/triple-rocket/rocket-green-3.png',
      '/assets/triple-rocket/ui-spin-rocket.png',
      '/assets/triple-rocket/ui-btn-buy.png',
      '/assets/triple-rocket/ui-btn-metal.png',
      '/assets/triple-rocket/ui-corner-gold.png',
      '/assets/triple-rocket/coin-gold.png',
    ],
  },
};

export function getGameSplashTheme(gameId: string): GameSplashTheme {
  return GAME_SPLASH_THEMES[gameId] ?? GAME_SPLASH_THEMES.aetherland;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface SplashViewProps {
  gameId: string;
  locale: Locale;
  progress: number;
  exiting: boolean;
  canSkip: boolean;
  onSkip?: () => void;
}

function SplashView({
  gameId,
  locale,
  progress,
  exiting,
  canSkip,
  onSkip,
}: SplashViewProps) {
  const theme = getGameSplashTheme(gameId);
  const entry = getCatalogEntry(theme.id);
  const isTh = locale === 'th';

  const title = entry?.title ?? theme.id.toUpperCase();
  const subtitle = isTh
    ? entry?.subtitleTh ?? theme.titleTh
    : entry?.subtitle ?? 'PULSE ARCADE';
  const code = entry?.code ?? 'PULSE';

  const tags = useMemo(() => {
    if (!entry) return ['WEBGL 3D', 'HTML5', '60 FPS'];
    return [entry.grid, entry.maxMultiplier, entry.paylines].filter(Boolean);
  }, [entry]);

  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  const statusText =
    pct >= 100
      ? isTh
        ? 'พร้อมเข้าสู่เกมแล้ว!'
        : 'STAGE READY!'
      : pct >= 70
        ? isTh
          ? 'กำลังเตรียมเวทีและระบบเสียง...'
          : 'INITIALIZING STAGE & AUDIO...'
        : isTh
          ? 'กำลังโหลดทรัพยากรเกม...'
          : 'LOADING GAME ASSETS...';

  const styleVars = {
    '--gsl-accent': theme.accent,
    '--gsl-secondary': theme.secondary,
  } as CSSProperties;

  return (
    <div
      className={`gsl-overlay ${theme.themeClass}${exiting ? ' is-exiting' : ''}${
        canSkip ? ' is-skippable' : ''
      }`}
      style={styleVars}
      role="status"
      aria-live="polite"
      aria-label={`${title} ${pct}%`}
      data-game-splash={theme.id}
      onClick={canSkip ? onSkip : undefined}
    >
      <img
        src={theme.bg}
        alt=""
        className="gsl-bg-img"
        loading="eager"
        decoding="async"
        aria-hidden="true"
      />

      <div className="gsl-bottom-band" aria-hidden="true" />

      <div className="gsl-stage">
        <div className="gsl-emblem-wrap">
          {theme.emblem ? (
            <img
              src={theme.emblem}
              alt=""
              className="gsl-emblem-img"
              loading="eager"
              decoding="async"
              aria-hidden="true"
            />
          ) : (
            <span className="gsl-emblem-monogram" aria-hidden="true">
              {theme.monogram}
            </span>
          )}
        </div>

        <span className="gsl-kicker tnum">PULSE ARCADE · {code}</span>

        <h2 className="gsl-title">{title}</h2>

        {isTh && <p className="gsl-title-th">{theme.titleTh}</p>}
        <p className="gsl-subtitle">{subtitle}</p>

        <div className="gsl-tags" aria-hidden="true">
          {tags.map((tag) => (
            <span key={tag} className="gsl-tag tnum">
              {tag}
            </span>
          ))}
        </div>

        <div className="gsl-console">
          <div className="gsl-status-row">
            <span className="gsl-status-label">{statusText}</span>
            <span className="gsl-status-pct tnum">{pct}%</span>
          </div>

          <div
            className="gsl-bar-track"
            role="progressbar"
            aria-label={isTh ? 'ความคืบหน้าการโหลดเกม' : 'Game loading progress'}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <div className="gsl-bar-fill" style={{ width: `${pct}%` }} />
          </div>

          <p className={`gsl-hint${canSkip ? ' is-visible' : ''}`}>
            {isTh ? 'แตะหน้าจอเพื่อเข้าสู่เกมทันที' : 'TAP ANYWHERE TO ENTER'}
          </p>
        </div>
      </div>
    </div>
  );
}

export interface GameSplashLoaderProps {
  gameId: string;
  locale: Locale;
  onComplete?: () => void;
}

export function GameSplashLoader({ gameId, locale, onComplete }: GameSplashLoaderProps) {
  const theme = getGameSplashTheme(gameId);
  const [progress, setProgress] = useState(8);
  const [exiting, setExiting] = useState(false);
  const [unmounted, setUnmounted] = useState(false);

  const exitingRef = useRef(false);
  const completedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const beginExit = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    setProgress(100);
    setExiting(true);

    const fadeMs = prefersReducedMotion() ? 90 : 260;
    exitTimerRef.current = window.setTimeout(() => {
      if (completedRef.current) return;
      completedRef.current = true;
      setUnmounted(true);
      onCompleteRef.current?.();
    }, fadeMs);
  }, []);

  useEffect(() => {
    exitingRef.current = false;
    completedRef.current = false;
    setProgress(8);
    setExiting(false);
    setUnmounted(false);

    const reduced = prefersReducedMotion();
    const minShowcaseMs = reduced ? 450 : 1250;
    const maxWaitMs = reduced ? 1200 : 2600;
    const urls = theme.preloadUrls;
    const totalAssets = urls.length;
    let loadedAssets = 0;
    let cancelled = false;

    const markLoaded = () => {
      if (cancelled) return;
      loadedAssets += 1;
    };

    const images: HTMLImageElement[] = [];
    for (const url of urls) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = markLoaded;
      img.onerror = markLoaded;
      img.src = url;
      if (img.complete) {
        markLoaded();
      }
      images.push(img);
    }

    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      if (cancelled || exitingRef.current) return;
      const elapsed = now - startTime;
      const timeRatio = Math.min(1, elapsed / minShowcaseMs);
      // Ease-out curve so progress feels lively early and crisp near completion
      const easedTime = 1 - Math.pow(1 - timeRatio, 2.1);
      const assetRatio = totalAssets === 0 ? 1 : Math.min(1, loadedAssets / totalAssets);

      const blended = easedTime * 0.72 + assetRatio * 0.28;
      const readyToFinish =
        timeRatio >= 1 && (loadedAssets >= totalAssets || elapsed >= maxWaitMs);

      if (readyToFinish) {
        beginExit();
        return;
      }

      const nextPct = Math.min(96, Math.max(8, Math.round(8 + blended * 88)));
      setProgress((prev) => (nextPct > prev ? nextPct : prev));
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      for (const img of images) {
        img.onload = null;
        img.onerror = null;
      }
    };
  }, [beginExit, theme]);

  if (unmounted) return null;

  return (
    <SplashView
      gameId={gameId}
      locale={locale}
      progress={progress}
      exiting={exiting}
      canSkip={progress >= 55 && !exiting}
      onSkip={beginExit}
    />
  );
}

export interface GameSplashFallbackProps {
  gameId: string;
  locale: Locale;
}

/**
 * Instant themed Suspense fallback used while a lazy game chunk downloads,
 * preventing any flash of plain black loading text.
 */
export function GameSplashFallback({ gameId, locale }: GameSplashFallbackProps) {
  return (
    <SplashView
      gameId={gameId}
      locale={locale}
      progress={18}
      exiting={false}
      canSkip={false}
    />
  );
}
