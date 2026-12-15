import './styles/tokens.css';
import './styles/global.css';
import './styles/hub.css';
import './styles/cabinet.css';
import './styles/drift.css';
import './styles/dragon.css';
import './styles/koi.css';
import './styles/solaris.css';
import './styles/trinity.css';
import './styles/treasureVault.css';
import './styles/studioShrine.css';
import './styles/anticipation.css';
import './styles/voiceBanner.css';

import { lazy, Suspense, useEffect, useState } from 'react';
import type { Locale, WalletSnapshot } from './core/contracts';
import {
  getCurrentRoute,
  navigateToGame,
  navigateToHub,
  subscribeRoute,
  type AppRoute,
} from './core/router';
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

function StageLoadingFallback() {
  return (
    <div
      style={{
        minHeight: '100dvh',
        background: '#070911',
        color: '#A6B8DD',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'var(--font-mono)',
        fontSize: '0.82rem',
      }}
    >
      LOADING STAGE...
    </div>
  );
}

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

  const handleTopUp = () => {
    void demoWallet.topUpDemo(5000);
  };

  if (route.name === 'play' && route.gameId === 'bangkok-afterdark') {
    return (
      <Suspense fallback={<StageLoadingFallback />}>
        <BangkokAfterdarkGame
          wallet={demoWallet}
          locale={locale}
          mode="standalone"
          onExitToHub={() => navigateToHub()}
        />
      </Suspense>
    );
  }

  if (route.name === 'play' && route.gameId === 'santa-countdown') {
    return (
      <Suspense fallback={<StageLoadingFallback />}>
        <SantaCountdownGame
          locale={locale}
          wallet={demoWallet}
          mode="standalone"
          onExitToHub={() => navigateToHub()}
          onLocaleChange={setLocale}
          onToggleLocale={() => setLocale((prev) => (prev === 'en' ? 'th' : 'en'))}
        />
      </Suspense>
    );
  }

  if (route.name === 'play' && route.gameId === 'neon-drift') {
    return (
      <>
        <Suspense fallback={<StageLoadingFallback />}>
          <NeonDriftGame
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onOpenHistory={() => setStandaloneHistoryOpen(true)}
          />
        </Suspense>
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
        <Suspense fallback={<StageLoadingFallback />}>
          <DragonBassGame
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onOpenHistory={() => setStandaloneHistoryOpen(true)}
          />
        </Suspense>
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
        <Suspense fallback={<StageLoadingFallback />}>
          <CyberKoiGame
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onOpenHistory={() => setStandaloneHistoryOpen(true)}
          />
        </Suspense>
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
      <Suspense fallback={<StageLoadingFallback />}>
        <CosmicVaultGame wallet={demoWallet} locale={locale} mode="standalone"
          onExitToHub={() => navigateToHub()} onLocaleChange={setLocale} />
      </Suspense>
    );
  }

  if (route.name === 'play' && route.gameId === 'solaris-relic') {
    return (
      <>
        <Suspense fallback={<StageLoadingFallback />}>
          <SolarisRelicGame
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onOpenHistory={() => setStandaloneHistoryOpen(true)}
          />
        </Suspense>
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
        <Suspense fallback={<StageLoadingFallback />}>
          <TrinityGame
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onOpenHistory={() => setStandaloneHistoryOpen(true)}
          />
        </Suspense>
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
        <Suspense fallback={<StageLoadingFallback />}>
          <AetherlandGame
            wallet={demoWallet}
            locale={locale}
            mode="standalone"
            onExitToHub={() => navigateToHub()}
            onLocaleChange={setLocale}
            onOpenHistory={() => setStandaloneHistoryOpen(true)}
          />
        </Suspense>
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
