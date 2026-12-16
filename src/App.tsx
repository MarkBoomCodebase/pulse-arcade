import './styles/tokens.css';
import './styles/global.css';
import './styles/hub.css';
import './styles/cabinet.css';
import './styles/drift.css';
import './styles/dragon.css';
import './styles/koi.css';
import './styles/solaris.css';
import './styles/trinity.css';
import './styles/beanstalk.css';
import './styles/tripleRocket.css';
import './styles/treasureVault.css';
import './styles/studioShrine.css';
import './styles/anticipation.css';
import './styles/voiceBanner.css';
import './styles/gameSplash.css';

import { lazy, Suspense, useEffect, useState } from 'react';
import { getCatalogEntry } from './core/catalog';
import type { Locale, WalletSnapshot } from './core/contracts';
import {
  getCurrentRoute,
  navigateToGame,
  navigateToHub,
  subscribeRoute,
  type AppRoute,
} from './core/router';
import { GameSplashFallback, GameSplashLoader } from './core/visual/GameSplashLoader';
import { demoWallet } from './core/wallet';
import { ArcadeHub } from './hub/ArcadeHub';
import { SpinHistoryDrawer } from './hub/SpinHistoryDrawer';

const AetherlandGame = lazy(() =>
  import('./games/aetherland/ui/AetherlandGame').then((m) => ({
    default: m.AetherlandGame,
  })),
);

const NeonDriftGame = lazy(() =>
  import('./games/neon-drift/ui/NeonDriftGame').then((m) => ({
    default: m.NeonDriftGame,
  })),
);

const DragonBassGame = lazy(() =>
  import('./games/dragon-bass/ui/DragonBassGame').then((m) => ({
    default: m.DragonBassGame,
  })),
);

const CyberKoiGame = lazy(() =>
  import('./games/cyber-koi/ui/CyberKoiGame').then((m) => ({
    default: m.CyberKoiGame,
  })),
);

const CosmicVaultGame = lazy(() => import('./games/cosmic-vault/CosmicVaultGame'));

const SolarisRelicGame = lazy(() =>
  import('./games/solaris-relic/ui/SolarisRelicGame').then((m) => ({
    default: m.SolarisRelicGame,
  })),
);

const TrinityGame = lazy(() =>
  import('./games/golden-trinity/ui/TrinityGame').then((m) => ({
    default: m.TrinityGame,
  })),
);

const BeanstalkGame = lazy(() =>
  import('./games/beanstalk-fortune/ui/BeanstalkGame').then((m) => ({
    default: m.BeanstalkGame,
  })),
);

const NovaAscent = lazy(() => import('./games/nova-ascent/NovaAscent'));
const SiamBass = lazy(() => import('./games/siam-bass/SiamBass'));

const TripleRocketGame = lazy(() =>
  import('./games/triple-rocket/ui/TripleRocketGame').then((m) => ({
    default: m.TripleRocketGame,
  })),
);

const BangkokAfterdarkGame = lazy(() => import('./games/bangkok-afterdark/BangkokAfterdarkGame'));

const SantaCountdownGame = lazy(() =>
  import('./games/santa-countdown/SantaCountdownGame').then((m) => ({
    default: m.SantaCountdownGame,
  })),
);

const LOCALE_STORAGE_KEY = 'pulse_arcade_locale_v1';

function readInitialLocale(): Locale {
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'en' || saved === 'th') return saved;
  } catch {
    // Ignore storage access errors in restricted environments.
  }
  return 'en';
}

const HUB_DOCUMENT_TITLE = 'PULSE ARCADE — Real-Time 3D & PixiJS Web Slot Platform';

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => getCurrentRoute());
  const [locale, setLocale] = useState<Locale>(() => readInitialLocale());
  const [walletSnap, setWalletSnap] = useState<WalletSnapshot>(() =>
    demoWallet.getSnapshot(),
  );
  const [standaloneHistoryOpen, setStandaloneHistoryOpen] = useState(false);

  useEffect(() => subscribeRoute(setRoute), []);
  useEffect(() => demoWallet.subscribe(setWalletSnap), []);

  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Ignore storage persistence errors.
    }
  }, [locale]);

  useEffect(() => {
    if (route.name === 'play') {
      const entry = getCatalogEntry(route.gameId);
      document.title = entry ? `${entry.title} — PULSE ARCADE` : 'PULSE ARCADE';
    } else {
      document.title = HUB_DOCUMENT_TITLE;
    }
  }, [route]);

  const handleTopUp = () => {
    void demoWallet.topUpDemo(5000);
  };

  if (route.name === 'play' && route.gameId === 'bangkok-afterdark') {
    return (
      <>
        <Suspense fallback={<GameSplashFallback gameId="bangkok-afterdark" locale={locale} />}>
          <BangkokAfterdarkGame
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
          />
        </Suspense>
        <GameSplashLoader key="bangkok-afterdark" gameId="bangkok-afterdark" locale={locale} />
      </>
    );
  }

  if (route.name === 'play' && route.gameId === 'santa-countdown') {
    return (
      <>
        <Suspense fallback={<GameSplashFallback gameId="santa-countdown" locale={locale} />}>
          <SantaCountdownGame
            locale={locale}
            wallet={demoWallet}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onToggleLocale={() => setLocale((prev) => (prev === 'en' ? 'th' : 'en'))}
          />
        </Suspense>
        <GameSplashLoader key="santa-countdown" gameId="santa-countdown" locale={locale} />
      </>
    );
  }

  if (route.name === 'play' && route.gameId === 'neon-drift') {
    return (
      <>
        <Suspense fallback={<GameSplashFallback gameId="neon-drift" locale={locale} />}>
          <NeonDriftGame
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onOpenHistory={() => setStandaloneHistoryOpen(true)}
          />
        </Suspense>
        <GameSplashLoader key="neon-drift" gameId="neon-drift" locale={locale} />
        <SpinHistoryDrawer
          open={standaloneHistoryOpen}
          balance={walletSnap.balance}
          history={walletSnap.history}
          locale={locale}
          onClose={() => setStandaloneHistoryOpen(false)}
          onTopUp={handleTopUp}
        />
      </>
    );
  }

  if (route.name === 'play' && route.gameId === 'dragon-bass') {
    return (
      <>
        <Suspense fallback={<GameSplashFallback gameId="dragon-bass" locale={locale} />}>
          <DragonBassGame
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onOpenHistory={() => setStandaloneHistoryOpen(true)}
          />
        </Suspense>
        <GameSplashLoader key="dragon-bass" gameId="dragon-bass" locale={locale} />
        <SpinHistoryDrawer
          open={standaloneHistoryOpen}
          balance={walletSnap.balance}
          history={walletSnap.history}
          locale={locale}
          onClose={() => setStandaloneHistoryOpen(false)}
          onTopUp={handleTopUp}
        />
      </>
    );
  }

  if (route.name === 'play' && route.gameId === 'cyber-koi') {
    return (
      <>
        <Suspense fallback={<GameSplashFallback gameId="cyber-koi" locale={locale} />}>
          <CyberKoiGame
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onOpenHistory={() => setStandaloneHistoryOpen(true)}
          />
        </Suspense>
        <GameSplashLoader key="cyber-koi" gameId="cyber-koi" locale={locale} />
        <SpinHistoryDrawer
          open={standaloneHistoryOpen}
          balance={walletSnap.balance}
          history={walletSnap.history}
          locale={locale}
          onClose={() => setStandaloneHistoryOpen(false)}
          onTopUp={handleTopUp}
        />
      </>
    );
  }

  if (route.name === 'play' && route.gameId === 'cosmic-vault') {
    return (
      <>
        <Suspense fallback={<GameSplashFallback gameId="cosmic-vault" locale={locale} />}>
          <CosmicVaultGame wallet={demoWallet} locale={locale} mode="standalone"
            onExitToHub={() => navigateToHub()} onLocaleChange={setLocale} />
        </Suspense>
        <GameSplashLoader key="cosmic-vault" gameId="cosmic-vault" locale={locale} />
      </>
    );
  }

  if (route.name === 'play' && route.gameId === 'solaris-relic') {
    return (
      <>
        <Suspense fallback={<GameSplashFallback gameId="solaris-relic" locale={locale} />}>
          <SolarisRelicGame
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onOpenHistory={() => setStandaloneHistoryOpen(true)}
          />
        </Suspense>
        <GameSplashLoader key="solaris-relic" gameId="solaris-relic" locale={locale} />
        <SpinHistoryDrawer
          open={standaloneHistoryOpen}
          balance={walletSnap.balance}
          history={walletSnap.history}
          locale={locale}
          onClose={() => setStandaloneHistoryOpen(false)}
          onTopUp={handleTopUp}
        />
      </>
    );
  }

  if (route.name === 'play' && route.gameId === 'golden-trinity') {
    return (
      <>
        <Suspense fallback={<GameSplashFallback gameId="golden-trinity" locale={locale} />}>
          <TrinityGame
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onOpenHistory={() => setStandaloneHistoryOpen(true)}
          />
        </Suspense>
        <GameSplashLoader key="golden-trinity" gameId="golden-trinity" locale={locale} />
        <SpinHistoryDrawer
          open={standaloneHistoryOpen}
          balance={walletSnap.balance}
          history={walletSnap.history}
          locale={locale}
          onClose={() => setStandaloneHistoryOpen(false)}
          onTopUp={handleTopUp}
        />
      </>
    );
  }

  if (route.name === 'play' && route.gameId === 'beanstalk-fortune') {
    return (
      <>
        <Suspense fallback={<GameSplashFallback gameId="beanstalk-fortune" locale={locale} />}>
          <BeanstalkGame
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onOpenHistory={() => setStandaloneHistoryOpen(true)}
          />
        </Suspense>
        <GameSplashLoader key="beanstalk-fortune" gameId="beanstalk-fortune" locale={locale} />
        <SpinHistoryDrawer
          open={standaloneHistoryOpen}
          balance={walletSnap.balance}
          history={walletSnap.history}
          locale={locale}
          onClose={() => setStandaloneHistoryOpen(false)}
          onTopUp={handleTopUp}
        />
      </>
    );
  }

  if (
    route.name === 'play' &&
    (route.gameId === 'triple-rocket' || route.gameId === 'siam-bass' || route.gameId === 'nova-ascent')
  ) {
    const Game = {
      'triple-rocket': TripleRocketGame,
      'siam-bass': SiamBass,
      'nova-ascent': NovaAscent,
    }[route.gameId];
    return (
      <>
        <Suspense fallback={<GameSplashFallback gameId={route.gameId} locale={locale} />}>
          <Game
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onOpenHistory={() => setStandaloneHistoryOpen(true)}
          />
        </Suspense>
        <GameSplashLoader key={route.gameId} gameId={route.gameId} locale={locale} />
        <SpinHistoryDrawer
          open={standaloneHistoryOpen}
          balance={walletSnap.balance}
          history={walletSnap.history}
          locale={locale}
          onClose={() => setStandaloneHistoryOpen(false)}
          onTopUp={handleTopUp}
        />
      </>
    );
  }

  if (route.name === 'play') {
    return (
      <>
        <Suspense fallback={<GameSplashFallback gameId="aetherland" locale={locale} />}>
          <AetherlandGame
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onOpenHistory={() => setStandaloneHistoryOpen(true)}
          />
        </Suspense>
        <GameSplashLoader key="aetherland" gameId="aetherland" locale={locale} />
        <SpinHistoryDrawer
          open={standaloneHistoryOpen}
          balance={walletSnap.balance}
          history={walletSnap.history}
          locale={locale}
          onClose={() => setStandaloneHistoryOpen(false)}
          onTopUp={handleTopUp}
        />
      </>
    );
  }

  return (
    <ArcadeHub
      wallet={demoWallet}
      balance={walletSnap.balance}
      history={walletSnap.history}
      locale={locale}
      onLocaleChange={setLocale}
      onLaunchGame={(gameId) => navigateToGame(gameId)}
      onTopUp={handleTopUp}
    />
  );
}
