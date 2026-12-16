import { describe, expect, it } from 'vitest';
import {
  BEANSTALK_FORTUNE_GAME,
  CYBER_KOI_GAME,
  DRAGON_BASS_GAME,
  FLAGSHIP_GAME,
  GAME_CATALOG,
  GOLDEN_TRINITY_GAME,
  HUB_SHELF_GAMES,
  LIVE_GAMES,
  NEON_DRIFT_GAME,
  SANTA_COUNTDOWN_GAME,
  SANTA_COUNTDOWN_URL,
  TRIPLE_ROCKET_GAME,
  UPCOMING_GAMES,
  WEBGL_GAMES,
  getCatalogEntry,
} from '../catalog';
import { I18N, formatCredits, getDictionary } from '../i18n';
import { getRouteHref, isLiveGameId, parseRoute } from '../router';
import {
  DEFAULT_DEMO_BALANCE,
  DEFAULT_TOP_UP_AMOUNT,
  InsufficientFundsError,
  LocalDemoWalletProvider,
  MAX_SPIN_HISTORY,
} from '../wallet';

describe('LocalDemoWalletProvider', () => {
  it('initializes with 10,000.00 demo credits and supports debit, credit, topUp, and reset', async () => {
    const wallet = new LocalDemoWalletProvider({ storageKey: 'test_wallet_1' });
    expect(await wallet.getBalance()).toBe(DEFAULT_DEMO_BALANCE);

    const debitTx = await wallet.debit(25.5, { gameId: 'aetherland', roundId: 'r1' });
    expect(debitTx.type).toBe('debit');
    expect(debitTx.balanceAfter).toBe(9974.5);

    const creditTx = await wallet.credit(112.75, { gameId: 'aetherland', roundId: 'r1' });
    expect(creditTx.type).toBe('credit');
    expect(creditTx.balanceAfter).toBe(10087.25);

    const topUpTx = await wallet.topUpDemo();
    expect(topUpTx.amount).toBe(DEFAULT_TOP_UP_AMOUNT);
    expect(topUpTx.balanceAfter).toBe(15087.25);

    const resetTx = await wallet.resetDemo();
    expect(resetTx.balanceAfter).toBe(DEFAULT_DEMO_BALANCE);
  });

  it('rejects debit when balance is insufficient and notifies subscribers on updates', async () => {
    const wallet = new LocalDemoWalletProvider({ initialBalance: 50, storageKey: 'test_wallet_2' });
    const seenBalances: number[] = [];
    const unsubscribe = wallet.subscribe((snap) => seenBalances.push(snap.balance));

    await expect(wallet.debit(100)).rejects.toBeInstanceOf(InsufficientFundsError);
    expect(seenBalances).toEqual([]);

    await wallet.debit(20);
    await wallet.credit(5);
    unsubscribe();
    await wallet.topUpDemo(100);

    expect(seenBalances).toEqual([30, 35]);
    expect(await wallet.getBalance()).toBe(135);
  });

  it('caps persisted spin history at 50 entries and deduplicates by round id', async () => {
    const wallet = new LocalDemoWalletProvider({ storageKey: 'test_wallet_3' });

    for (let i = 0; i < MAX_SPIN_HISTORY + 10; i += 1) {
      await wallet.recordSpin({
        id: `round_${i}`,
        gameId: 'aetherland',
        timestamp: 1000 + i,
        bet: 10,
        totalWin: i * 2,
        maxMultiplier: 3,
        winTier: 'COMBO',
        triggeredFreeSpins: false,
      });
    }

    const history = await wallet.getHistory();
    expect(history).toHaveLength(MAX_SPIN_HISTORY);
    expect(history[0]?.id).toBe(`round_${MAX_SPIN_HISTORY + 9}`);

    await wallet.recordSpin({
      id: `round_${MAX_SPIN_HISTORY + 9}`,
      gameId: 'aetherland',
      timestamp: 9999,
      bet: 10,
      totalWin: 500,
      maxMultiplier: 10,
      winTier: 'EUPHORIA',
      triggeredFreeSpins: true,
    });

    const deduped = await wallet.getHistory();
    expect(deduped).toHaveLength(MAX_SPIN_HISTORY);
    expect(deduped[0]?.totalWin).toBe(500);
  });
});

describe('GAME_CATALOG', () => {
  it('lists 14 games (13 live playable + 1 coming soon) with categories and valid cover thumbnails', () => {
    expect(GAME_CATALOG).toHaveLength(14);
    expect(GAME_CATALOG.map((g) => g.code)).toEqual([
      'PLS-001',
      'PLS-002',
      'PLS-003',
      'PLS-006',
      'PLS-005',
      'PLS-009',
      'PLS-004',
      'PLS-007',
      'PLS-008',
      'PLS-010',
      'PLS-011',
      'PLS-013',
      'PLS-014',
      'PLS-012',
    ]);
    expect(FLAGSHIP_GAME.id).toBe('aetherland');
    expect(FLAGSHIP_GAME.status).toBe('live');
    expect(FLAGSHIP_GAME.category).toBe('festival');

    expect(SANTA_COUNTDOWN_GAME.id).toBe('santa-countdown');
    expect(SANTA_COUNTDOWN_GAME.code).toBe('PLS-002');
    expect(SANTA_COUNTDOWN_GAME.status).toBe('live');
    expect(SANTA_COUNTDOWN_GAME.category).toBe('holiday');
    expect(SANTA_COUNTDOWN_GAME.externalUrl).toBe(SANTA_COUNTDOWN_URL);

    expect(NEON_DRIFT_GAME.id).toBe('neon-drift');
    expect(NEON_DRIFT_GAME.code).toBe('PLS-003');
    expect(NEON_DRIFT_GAME.status).toBe('live');
    expect(NEON_DRIFT_GAME.category).toBe('racing');
    expect(NEON_DRIFT_GAME.routePath).toBe('/play/neon-drift');

    expect(DRAGON_BASS_GAME.id).toBe('dragon-bass');
    expect(DRAGON_BASS_GAME.code).toBe('PLS-006');
    expect(DRAGON_BASS_GAME.status).toBe('live');
    expect(DRAGON_BASS_GAME.category).toBe('festival');
    expect(DRAGON_BASS_GAME.routePath).toBe('/play/dragon-bass');

    expect(CYBER_KOI_GAME.id).toBe('cyber-koi');
    expect(CYBER_KOI_GAME.code).toBe('PLS-005');
    expect(CYBER_KOI_GAME.status).toBe('live');
    expect(CYBER_KOI_GAME.category).toBe('fantasy');
    expect(CYBER_KOI_GAME.routePath).toBe('/play/cyber-koi');

    expect(GOLDEN_TRINITY_GAME.id).toBe('golden-trinity');
    expect(GOLDEN_TRINITY_GAME.code).toBe('PLS-008');
    expect(GOLDEN_TRINITY_GAME.status).toBe('live');
    expect(GOLDEN_TRINITY_GAME.category).toBe('fantasy');
    expect(GOLDEN_TRINITY_GAME.routePath).toBe('/play/golden-trinity');

    expect(BEANSTALK_FORTUNE_GAME.id).toBe('beanstalk-fortune');
    expect(BEANSTALK_FORTUNE_GAME.code).toBe('PLS-010');
    expect(BEANSTALK_FORTUNE_GAME.status).toBe('live');
    expect(BEANSTALK_FORTUNE_GAME.category).toBe('fantasy');
    expect(BEANSTALK_FORTUNE_GAME.routePath).toBe('/play/beanstalk-fortune');

    expect(TRIPLE_ROCKET_GAME.id).toBe('triple-rocket');
    expect(TRIPLE_ROCKET_GAME.code).toBe('PLS-011');
    expect(TRIPLE_ROCKET_GAME.status).toBe('live');
    expect(TRIPLE_ROCKET_GAME.category).toBe('festival');
    expect(TRIPLE_ROCKET_GAME.routePath).toBe('/play/triple-rocket');

    expect(LIVE_GAMES.map((g) => g.id)).toEqual([
      'aetherland',
      'santa-countdown',
      'neon-drift',
      'dragon-bass',
      'cyber-koi',
      'bangkok-afterdark',
      'solaris-relic',
      'cosmic-vault',
      'golden-trinity',
      'beanstalk-fortune',
      'triple-rocket',
      'siam-bass',
      'nova-ascent',
    ]);
    expect(WEBGL_GAMES.map((g) => g.id)).toEqual([
      'aetherland',
      'santa-countdown',
      'neon-drift',
      'dragon-bass',
      'cyber-koi',
      'bangkok-afterdark',
      'solaris-relic',
      'cosmic-vault',
      'golden-trinity',
      'beanstalk-fortune',
      'triple-rocket',
      'siam-bass',
      'nova-ascent',
    ]);
    expect(HUB_SHELF_GAMES).toHaveLength(13);
    expect(UPCOMING_GAMES).toHaveLength(1);
    expect(UPCOMING_GAMES.every((g) => g.status === 'coming_soon')).toBe(true);
    expect(getCatalogEntry('aetherland')?.title).toBe('AETHERLAND: MAIN STAGE');
    expect(getCatalogEntry('santa-countdown')?.title).toBe('SANTA COUNTDOWN 2027');
    expect(getCatalogEntry('neon-drift')?.title).toBe('NEON DRIFT TURBO');
    expect(getCatalogEntry('dragon-bass')?.title).toBe('DRAGON BASS TEMPLE');
    expect(getCatalogEntry('cyber-koi')?.title).toBe('CYBER KOI FORTUNE');
    expect(getCatalogEntry('cosmic-vault')?.title).toBe('COSMIC LASER VAULT');
    expect(getCatalogEntry('golden-trinity')?.title).toBe('GOLDEN TRINITY FORTUNE');
    expect(getCatalogEntry('beanstalk-fortune')?.title).toBe('BEANSTALK FORTUNE');
    expect(getCatalogEntry('triple-rocket')?.title).toBe('TRIPLE ROCKET FORTUNE');
    expect(getCatalogEntry('phantom-heist')?.title).toBe('PHANTOM TOKYO HEIST');
    expect(GAME_CATALOG.map((g) => g.thumbnail)).toEqual([
      '/assets/thumbnails/aetherland.jpg',
      '/assets/thumbnails/santa-countdown.jpg',
      '/assets/thumbnails/neon-drift.jpg',
      '/assets/thumbnails/dragon-bass.jpg',
      '/assets/thumbnails/cyber-koi.jpg',
      '/assets/thumbnails/bangkok-afterdark.jpg',
      '/assets/thumbnails/solaris-relic.jpg',
      '/assets/thumbnails/cosmic-vault.jpg',
      '/assets/thumbnails/golden-trinity.jpg',
      '/assets/thumbnails/beanstalk-fortune.jpg',
      '/assets/thumbnails/triple-rocket.jpg',
      '/assets/thumbnails/siam-bass.jpg',
      '/assets/thumbnails/nova-ascent.jpg',
      '/assets/thumbnails/phantom-heist.jpg',
    ]);
    expect(GAME_CATALOG.every((g) => /^\/assets\/thumbnails\/[a-z0-9-]+\.jpg$/.test(g.thumbnail))).toBe(
      true,
    );
    expect(
      GAME_CATALOG.every((g) =>
        ['festival', 'racing', 'holiday', 'fantasy', 'cyber'].includes(g.category),
      ),
    ).toBe(true);
  });
});

describe('i18n', () => {
  it('provides complete English and Thai dictionaries including the arcade lobby, Neon Drift, and Dragon Bass strings', () => {
    const en = getDictionary('en');
    const th = getDictionary('th');
    expect(Object.keys(I18N.en)).toEqual(Object.keys(I18N.th));
    expect(en.brand.flagship).toBe('AETHERLAND: MAIN STAGE');
    expect(th.brand.platform).toBe('PULSE ARCADE');
    expect(en.santa.title).toBe('SANTA COUNTDOWN 2027');
    expect(th.santa.openNewTab.length).toBeGreaterThan(0);
    expect(en.hub.playNow).toBe('PLAY NOW');
    expect(th.hub.playNow.length).toBeGreaterThan(0);
    expect(en.hub.shelfCountLabel).toBe('13 LIVE / 01 UPCOMING');
    expect(en.hub.lobbyTitle).toBe('ARCADE GAME HALL');
    expect(en.hub.filterAll).toBe('ALL GAMES');
    expect(en.hub.lobbyBgmOn).toBe('LOBBY BGM');
    expect(en.hub.tapForBgm).toBe('TAP FOR MUSIC');
    expect(th.hub.lobbyTitle.length).toBeGreaterThan(0);
    expect(th.hub.tapForBgm.length).toBeGreaterThan(0);
    expect(en.drift.title).toBe('NEON DRIFT TURBO');
    expect(en.drift.gearLabels).toEqual(['1ST', '2ND', '3RD', '4TH', '5TH', '6TH', 'NITRO']);
    expect(en.dragon.title).toBe('DRAGON BASS TEMPLE');
    expect(en.dragon.engineBadge).toBe('PIXIJS v8 GPU');
    expect(en.dragon.winTiers.EUPHORIA).toBe('DRAGON OVERDRIVE');
    expect(th.dragon.launchShow.length).toBeGreaterThan(0);
    expect(Object.keys(en.dragon.paytable.symbols)).toEqual(
      Object.keys(th.dragon.paytable.symbols),
    );
    expect(Object.keys(en.dragon.director.triggers)).toEqual(
      Object.keys(th.dragon.director.triggers),
    );
    expect(Object.keys(en.drift.paytable.symbols)).toEqual(Object.keys(th.drift.paytable.symbols));
    expect(Object.keys(en.drift.director.triggers)).toEqual(
      Object.keys(th.drift.director.triggers),
    );
    expect(Object.keys(en.paytable.symbols)).toEqual(Object.keys(th.paytable.symbols));
    expect(Object.keys(en.director.triggers)).toEqual(Object.keys(th.director.triggers));
    expect(formatCredits(10000, 'en')).toBe('10,000.00');
  });
});

describe('router', () => {
  it('parses root hub and live standalone play routes via pathname and hash fallback', () => {
    expect(parseRoute('/')).toEqual({ name: 'hub' });
    expect(parseRoute('/play/aetherland')).toEqual({ name: 'play', gameId: 'aetherland' });
    expect(parseRoute('/play/AETHERLAND/')).toEqual({ name: 'play', gameId: 'aetherland' });
    expect(parseRoute('/play/santa-countdown')).toEqual({
      name: 'play',
      gameId: 'santa-countdown',
    });
    expect(parseRoute('/play/neon-drift')).toEqual({
      name: 'play',
      gameId: 'neon-drift',
    });
    expect(parseRoute('/play/dragon-bass')).toEqual({
      name: 'play',
      gameId: 'dragon-bass',
    });
    expect(parseRoute('/', '#/play/dragon-bass')).toEqual({
      name: 'play',
      gameId: 'dragon-bass',
    });
    expect(parseRoute('/', '#/play/neon-drift')).toEqual({
      name: 'play',
      gameId: 'neon-drift',
    });
    expect(parseRoute('/', '#/play/santa-countdown')).toEqual({
      name: 'play',
      gameId: 'santa-countdown',
    });
    expect(parseRoute('/index.html', '#/play/aetherland')).toEqual({
      name: 'play',
      gameId: 'aetherland',
    });
    expect(isLiveGameId('aetherland')).toBe(true);
    expect(isLiveGameId('santa-countdown')).toBe(true);
    expect(isLiveGameId('neon-drift')).toBe(true);
    expect(isLiveGameId('bangkok-afterdark')).toBe(true);
    expect(parseRoute(getCatalogEntry('bangkok-afterdark')!.routePath!)).toEqual({
      name: 'play', gameId: 'bangkok-afterdark',
    });
    expect(isLiveGameId('dragon-bass')).toBe(true);
    expect(isLiveGameId('solaris-relic')).toBe(true);
    expect(isLiveGameId('cosmic-vault')).toBe(true);
    expect(isLiveGameId('golden-trinity')).toBe(true);
    expect(isLiveGameId('beanstalk-fortune')).toBe(true);
    expect(isLiveGameId('triple-rocket')).toBe(true);
    expect(parseRoute('/play/nova-ascent')).toEqual({ name: 'play', gameId: 'nova-ascent' });
    expect(isLiveGameId('siam-bass')).toBe(true);
    expect(getCatalogEntry('siam-bass')?.routePath).toBe('/play/siam-bass');
    expect(parseRoute('/play/golden-trinity')).toEqual({
      name: 'play',
      gameId: 'golden-trinity',
    });
    expect(parseRoute('/play/beanstalk-fortune')).toEqual({
      name: 'play',
      gameId: 'beanstalk-fortune',
    });
    expect(parseRoute('/play/triple-rocket')).toEqual({
      name: 'play',
      gameId: 'triple-rocket',
    });
    expect(getRouteHref({ name: 'hub' })).toBe('/');
    expect(getRouteHref({ name: 'play', gameId: 'aetherland' })).toBe('/play/aetherland');
    expect(getRouteHref({ name: 'play', gameId: 'santa-countdown' })).toBe('/play/santa-countdown');
    expect(getRouteHref({ name: 'play', gameId: 'neon-drift' })).toBe('/play/neon-drift');
    expect(getRouteHref({ name: 'play', gameId: 'dragon-bass' })).toBe('/play/dragon-bass');
  });
});
