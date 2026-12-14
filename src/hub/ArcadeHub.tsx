import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  FLAGSHIP_GAME,
  GAME_CATALOG,
  LIVE_GAMES,
  UPCOMING_GAMES,
  WEBGL_GAMES,
} from '../core/catalog';
import type {
  GameCatalogEntry,
  Locale,
  SpinHistoryEntry,
  WalletProvider,
} from '../core/contracts';
import { getDictionary } from '../core/i18n';
import { lobbyAudio, type LobbyAudioState } from '../games/aetherland/audio';
import { CodeIcon, LockIcon, PlayIcon, VolumeIcon } from '../games/aetherland/vfx';
import { GamePreviewModal } from './GamePreviewModal';
import { OperatorSpecsModal } from './OperatorSpecsModal';
import { SpinHistoryDrawer } from './SpinHistoryDrawer';
import { TopCueBar } from './TopCueBar';

export type LobbyFilter = 'all' | 'live' | 'webgl' | 'soon';

export interface ArcadeHubProps {
  wallet: WalletProvider;
  balance: number;
  history: SpinHistoryEntry[];
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onLaunchGame: (gameId: string) => void;
  onTopUp: () => void;
}

export function ArcadeHub({
  balance,
  history,
  locale,
  onLocaleChange,
  onLaunchGame,
  onTopUp,
}: ArcadeHubProps) {
  const dict = getDictionary(locale);
  const [activeFilter, setActiveFilter] = useState<LobbyFilter>('all');
  const [specsOpen, setSpecsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [previewEntry, setPreviewEntry] = useState<GameCatalogEntry | null>(null);
  const [lobbyState, setLobbyState] = useState<LobbyAudioState>(() => lobbyAudio.getState());

  // Arm iOS-safe 124 BPM Lobby BGM on lobby mount; stop cleanly on unmount/game launch
  useEffect(() => {
    lobbyAudio.startLobbyMusic();
    const unsub = lobbyAudio.subscribeState(setLobbyState);
    return () => {
      unsub();
      lobbyAudio.stopLobbyMusic();
    };
  }, []);

  const filteredGames = useMemo(() => {
    switch (activeFilter) {
      case 'live':
        return LIVE_GAMES;
      case 'webgl':
        return WEBGL_GAMES;
      case 'soon':
        return UPCOMING_GAMES;
      default:
        return GAME_CATALOG;
    }
  }, [activeFilter]);

  const handleLaunchGame = (gameId: string) => {
    lobbyAudio.playSelectClick();
    lobbyAudio.stopLobbyMusic();
    onLaunchGame(gameId);
  };

  const handleFilterClick = (filter: LobbyFilter) => {
    void lobbyAudio.unlock();
    lobbyAudio.playSelectClick();
    setActiveFilter(filter);
  };

  const handleActivateLobbyBgm = async () => {
    await lobbyAudio.unlock();
    lobbyAudio.setMuted(false);
    lobbyAudio.startLobbyMusic();
    lobbyAudio.playSelectClick();
  };

  const showTapForMusicBanner = !lobbyState.isUnlocked && !lobbyState.isMuted;

  return (
    <div className="hub-shell">
      <TopCueBar
        balance={balance}
        locale={locale}
        onLocaleChange={onLocaleChange}
        onTopUp={onTopUp}
        onOpenHistory={() => setHistoryOpen(true)}
        onOpenOperatorSpecs={() => setSpecsOpen(true)}
        onBrandClick={() => setActiveFilter('all')}
      />

      <main className="lobby-main">
        {/* Compact Lobby Header + Category Filter Strip */}
        <section className="lobby-header" aria-label={dict.hub.lobbyTitle}>
          <div className="lobby-title-group">
            <h1 className="lobby-title">{dict.hub.lobbyTitle}</h1>
            <span className="lobby-count tnum">{dict.hub.shelfCountLabel}</span>
          </div>

          <div className="lobby-controls">
            {showTapForMusicBanner && (
              <button
                type="button"
                className="lobby-bgm-pill"
                onClick={() => void handleActivateLobbyBgm()}
              >
                <VolumeIcon size={13} />
                <span>{dict.hub.tapAnywhereBgm}</span>
              </button>
            )}

            <div className="lobby-filters" role="tablist" aria-label="Game categories">
              <button
                type="button"
                role="tab"
                data-filter="all"
                aria-selected={activeFilter === 'all'}
                className={`filter-pill${activeFilter === 'all' ? ' is-active' : ''}`}
                onClick={() => handleFilterClick('all')}
              >
                <span>{dict.hub.filterAll}</span>
                <span className="filter-count tnum">{GAME_CATALOG.length}</span>
              </button>

              <button
                type="button"
                role="tab"
                data-filter="live"
                aria-selected={activeFilter === 'live'}
                className={`filter-pill${activeFilter === 'live' ? ' is-active' : ''}`}
                onClick={() => handleFilterClick('live')}
              >
                <span>{dict.hub.filterLive}</span>
                <span className="filter-count tnum">{LIVE_GAMES.length}</span>
              </button>

              <button
                type="button"
                role="tab"
                data-filter="webgl"
                aria-selected={activeFilter === 'webgl'}
                className={`filter-pill${activeFilter === 'webgl' ? ' is-active' : ''}`}
                onClick={() => handleFilterClick('webgl')}
              >
                <span>{dict.hub.filterWebgl}</span>
                <span className="filter-count tnum">{WEBGL_GAMES.length}</span>
              </button>

              <button
                type="button"
                role="tab"
                data-filter="soon"
                aria-selected={activeFilter === 'soon'}
                className={`filter-pill${activeFilter === 'soon' ? ' is-active' : ''}`}
                onClick={() => handleFilterClick('soon')}
              >
                <span>{dict.hub.filterSoon}</span>
                <span className="filter-count tnum">{UPCOMING_GAMES.length}</span>
              </button>

              <button
                type="button"
                className="filter-pill filter-pill--specs-mobile"
                onClick={() => {
                  void lobbyAudio.unlock();
                  lobbyAudio.playSelectClick();
                  setSpecsOpen(true);
                }}
              >
                <CodeIcon size={12} />
                <span>RGS</span>
              </button>
            </div>
          </div>
        </section>

        {/* Game catalog */}
        <section
          className="lobby-game-grid"
          aria-label={dict.hub.catalogSectionTitle}
        >
          {filteredGames.map((entry) => {
            const isLive = entry.status === 'live';
            const isSanta = entry.id === 'santa-countdown';
            const isFlagship = entry.id === FLAGSHIP_GAME.id;
            const highContrastAccent =
              entry.accentColor.toUpperCase() === '#FF2A7A'
                ? 'var(--magenta-text)'
                : entry.accentColor;

            const rtpLabel = entry.id === 'bangkok-afterdark'
              ? (locale === 'th' ? '20 เส้นจ่าย' : entry.paylines)
              : isSanta
              ? entry.rtp
              : `${entry.rtp.replace(' (Target)', '')} sample`;

            const leadSpec = isSanta
              ? entry.grid
              : entry.id === 'dragon-bass'
                ? dict.dragon.engineBadgeShort
                : entry.isWebgl3d
                  ? 'WEBGL 3D'
                  : entry.grid.replace('×', 'x');

            const footSpec = isSanta
              ? 'HOLIDAY 3D'
              : `${entry.grid.replace('×', 'x')} / ${entry.maxMultiplier}`;

            return (
              <button
                key={entry.id}
                type="button"
                className={`game-tile${isLive ? ' game-tile--live' : ''}`}
                data-game-card={entry.id}
                data-action={isFlagship ? 'launch-main-stage' : undefined}
                style={{ '--tile-accent': highContrastAccent } as CSSProperties}
                onClick={() => {
                  if (isLive) {
                    handleLaunchGame(entry.id);
                  } else {
                    void lobbyAudio.unlock();
                    lobbyAudio.playSelectClick();
                    setPreviewEntry(entry);
                  }
                }}
              >
                <div className="game-tile-thumb">
                  <img
                    src={entry.thumbnail}
                    alt={entry.title}
                    className="game-tile-img"
                    loading="eager"
                  />
                  <span className="thumb-chip thumb-chip--code">{entry.code}</span>
                  {isLive ? (
                    <span className="thumb-chip thumb-chip--live">
                      {dict.hub.statusLiveShort}
                    </span>
                  ) : (
                    <span className="thumb-chip thumb-chip--soon">
                      {dict.hub.statusSoonShort}
                    </span>
                  )}
                </div>

                <div className="game-tile-body">
                  <h2 className="game-tile-title">{entry.title}</h2>

                  <div className="game-tile-meta">
                    <span className={`game-tile-spec${isLive ? ' is-live' : ''}`}>
                      <span className="tile-spec-prefix">{leadSpec} / </span>
                      {rtpLabel}
                    </span>
                  </div>

                  <div className="game-tile-foot">
                    <span className="game-tile-extra tnum">{footSpec}</span>
                    {isLive ? (
                      <span className="tile-action tile-action--live">
                        <PlayIcon size={11} />
                        <span>{dict.hub.playNow}</span>
                      </span>
                    ) : (
                      <span className="tile-action tile-action--soon">
                        <LockIcon size={11} />
                        <span>{dict.hub.previewAction}</span>
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      </main>

      <OperatorSpecsModal
        open={specsOpen}
        locale={locale}
        onClose={() => setSpecsOpen(false)}
        onLaunchStandalone={() => handleLaunchGame(FLAGSHIP_GAME.id)}
      />

      <GamePreviewModal
        entry={previewEntry}
        locale={locale}
        onClose={() => setPreviewEntry(null)}
        onLaunchFlagship={() => handleLaunchGame(FLAGSHIP_GAME.id)}
      />

      <SpinHistoryDrawer
        open={historyOpen}
        balance={balance}
        history={history}
        locale={locale}
        onClose={() => setHistoryOpen(false)}
        onTopUp={onTopUp}
      />
    </div>
  );
}
