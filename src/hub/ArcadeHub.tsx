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
import {
  loadGamePriority,
  moveGamePriority,
  pinGameToTop,
  resetGamePriority,
  saveGamePriority,
  sortCatalogByMode,
  type LobbySortMode,
} from '../core/priority';
import { lobbyAudio, type LobbyAudioState } from '../games/aetherland/audio';
import {
  ArrowLeftIcon,
  CodeIcon,
  CrownIcon,
  FlameIcon,
  InfoIcon,
  LockIcon,
  PlayIcon,
  RepeatIcon,
  SlidersIcon,
  VolumeIcon,
} from '../games/aetherland/vfx';
import { GameDetailStage } from './GameDetailStage';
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
  const [sortMode, setSortMode] = useState<LobbySortMode>('priority');
  const [priorityOrder, setPriorityOrder] = useState<string[]>(() =>
    loadGamePriority(GAME_CATALOG),
  );
  const [priorityEditing, setPriorityEditing] = useState(false);
  const [priorityAnnouncement, setPriorityAnnouncement] = useState('');
  const [specsOpen, setSpecsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [previewEntry, setPreviewEntry] = useState<GameCatalogEntry | null>(null);
  const [detailEntry, setDetailEntry] = useState<GameCatalogEntry | null>(null);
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

  const baseGames = useMemo(() => {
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

  const filteredGames = useMemo(
    () => sortCatalogByMode(baseGames, sortMode, priorityOrder),
    [baseGames, sortMode, priorityOrder],
  );

  const rankMap = useMemo(() => {
    const map = new Map<string, number>();
    priorityOrder.forEach((id, index) => {
      map.set(id, index);
    });
    return map;
  }, [priorityOrder]);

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

  const handleSortClick = (nextMode: LobbySortMode) => {
    void lobbyAudio.unlock();
    lobbyAudio.playSelectClick();
    setSortMode(nextMode);
    if (nextMode !== 'priority') {
      setPriorityEditing(false);
    }
  };

  const handleTogglePriorityEdit = () => {
    void lobbyAudio.unlock();
    lobbyAudio.playSelectClick();
    setPriorityEditing((prev) => {
      const next = !prev;
      if (next) {
        setSortMode('priority');
        if (activeFilter === 'soon') {
          setActiveFilter('all');
        }
      }
      return next;
    });
  };

  const handleMovePriority = (gameId: string, delta: -1 | 1) => {
    void lobbyAudio.unlock();
    lobbyAudio.playSelectClick();
    setSortMode('priority');
    setPriorityOrder((prev) => {
      const next = moveGamePriority(prev, gameId, delta);
      saveGamePriority(next);
      const newRank = next.indexOf(gameId) + 1;
      const title = GAME_CATALOG.find((entry) => entry.id === gameId)?.title ?? gameId;
      if (newRank > 0) {
        setPriorityAnnouncement(`${title} #${newRank}`);
      }
      return next;
    });
  };

  const handlePinToTop = (gameId: string) => {
    void lobbyAudio.unlock();
    lobbyAudio.playSelectClick();
    setSortMode('priority');
    setPriorityOrder((prev) => {
      const next = pinGameToTop(prev, gameId);
      saveGamePriority(next);
      const title = GAME_CATALOG.find((entry) => entry.id === gameId)?.title ?? gameId;
      setPriorityAnnouncement(`${title} #1`);
      return next;
    });
  };

  const handleResetPriority = () => {
    void lobbyAudio.unlock();
    lobbyAudio.playSelectClick();
    const reset = resetGamePriority(GAME_CATALOG);
    setPriorityOrder(reset);
    setSortMode('priority');
    setPriorityAnnouncement(dict.hub.priorityReset);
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
        {/* Compact Lobby Header + Category Filter Strip + Priority Controls */}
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

            <div className="lobby-priority-tools">
              <div
                className="lobby-sort-group"
                role="group"
                aria-label={locale === 'th' ? 'จัดเรียงเกม' : 'Sort games'}
              >
                <button
                  type="button"
                  data-sort="priority"
                  aria-pressed={sortMode === 'priority'}
                  className={`sort-seg-btn${sortMode === 'priority' ? ' is-active' : ''}`}
                  onClick={() => handleSortClick('priority')}
                >
                  <FlameIcon size={12} />
                  <span>{dict.hub.sortPriority}</span>
                </button>
                <button
                  type="button"
                  data-sort="rtp"
                  aria-pressed={sortMode === 'rtp'}
                  className={`sort-seg-btn${sortMode === 'rtp' ? ' is-active' : ''}`}
                  onClick={() => handleSortClick('rtp')}
                >
                  <span>{dict.hub.sortRtp}</span>
                </button>
              </div>

              <button
                type="button"
                data-action="toggle-priority-mode"
                aria-pressed={priorityEditing}
                className={`priority-manage-btn${priorityEditing ? ' is-editing' : ''}`}
                onClick={handleTogglePriorityEdit}
              >
                <CrownIcon size={13} />
                <span>{priorityEditing ? dict.hub.priorityDone : dict.hub.priorityManage}</span>
              </button>
            </div>
          </div>
        </section>

        {priorityEditing && (
          <div className="priority-hint-bar" role="region" aria-label={dict.hub.priorityManage}>
            <div className="priority-hint-copy">
              <SlidersIcon size={14} />
              <span>{dict.hub.priorityBannerHint}</span>
            </div>
            <div className="priority-hint-actions">
              <button
                type="button"
                data-action="reset-priority"
                className="priority-bar-btn priority-bar-btn--reset"
                onClick={handleResetPriority}
              >
                <RepeatIcon size={12} />
                <span>{dict.hub.priorityReset}</span>
              </button>
              <button
                type="button"
                data-action="done-priority"
                className="priority-bar-btn priority-bar-btn--done"
                onClick={() => {
                  void lobbyAudio.unlock();
                  lobbyAudio.playSelectClick();
                  setPriorityEditing(false);
                }}
              >
                <span>{dict.hub.priorityDone}</span>
              </button>
            </div>
          </div>
        )}

        <span className="visually-hidden" role="status" aria-live="polite">
          {priorityAnnouncement}
        </span>

        {/* Game catalog */}
        <section
          className="lobby-game-grid"
          aria-label={dict.hub.catalogSectionTitle}
        >
          {filteredGames.map((entry) => {
            const isLive = entry.status === 'live';
            const isSanta = entry.id === 'santa-countdown';
            const isFlagship = entry.id === FLAGSHIP_GAME.id;
            const globalRank = rankMap.get(entry.id) ?? priorityOrder.length;
            const isFirstOverall = globalRank <= 0;
            const isLastOverall = globalRank >= priorityOrder.length - 1;
            const showRankChip =
              sortMode === 'priority' && (priorityEditing || globalRank <= 2);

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
              : entry.id === 'dragon-bass' || entry.id === 'golden-trinity'
                ? dict.dragon.engineBadgeShort
                : entry.isWebgl3d
                  ? 'WEBGL 3D'
                  : entry.grid.replace('×', 'x');

            const footSpec = isSanta
              ? 'HOLIDAY 3D'
              : `${entry.grid.replace('×', 'x')} / ${entry.maxMultiplier}`;

            const handleOpenPrimary = () => {
              if (isLive) {
                handleLaunchGame(entry.id);
              } else {
                void lobbyAudio.unlock();
                lobbyAudio.playSelectClick();
                setPreviewEntry(entry);
              }
            };

            const handleOpenDetail = () => {
              void lobbyAudio.unlock();
              lobbyAudio.playSelectClick();
              setDetailEntry(entry);
            };

            return (
              <article
                key={entry.id}
                className={`game-tile${isLive ? ' game-tile--live' : ''}${
                  priorityEditing ? ' is-priority-editing' : ''
                }${sortMode === 'priority' && globalRank === 0 ? ' is-rank-one' : ''}`}
                data-game-card={entry.id}
                data-priority-rank={sortMode === 'priority' ? globalRank + 1 : undefined}
                style={{ '--tile-accent': highContrastAccent } as CSSProperties}
              >
                <button
                  type="button"
                  className="game-tile-launch"
                  data-action={isFlagship ? 'launch-main-stage' : undefined}
                  onClick={handleOpenPrimary}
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
                    {showRankChip && (
                      <span
                        className={`thumb-chip thumb-chip--rank${
                          globalRank === 0
                            ? ' thumb-chip--rank-1'
                            : globalRank <= 2
                              ? ' thumb-chip--rank-top'
                              : ''
                        }`}
                      >
                        {globalRank === 0 ? (
                          <>
                            <CrownIcon size={11} />
                            <span className="tnum">#1</span>
                            <span>{dict.hub.priorityHotBadge}</span>
                          </>
                        ) : (
                          <span className="tnum">#{globalRank + 1}</span>
                        )}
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
                  </div>
                </button>

                <div className="game-tile-foot">
                  <span className="game-tile-extra tnum">{footSpec}</span>
                  <div className="tile-foot-actions">
                    {isLive ? (
                      <>
                        <button
                          type="button"
                          className="tile-specs-btn"
                          data-action="open-game-detail"
                          data-game-id={entry.id}
                          aria-label={`${dict.hub.specsAction}: ${entry.title}`}
                          onClick={handleOpenDetail}
                        >
                          <InfoIcon size={12} />
                          <span>{dict.hub.specsAction}</span>
                        </button>
                        <button
                          type="button"
                          className="tile-action tile-action--live"
                          aria-label={`${dict.hub.playNow}: ${entry.title}`}
                          onClick={() => handleLaunchGame(entry.id)}
                        >
                          <PlayIcon size={11} />
                          <span>{dict.hub.playNow}</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="tile-action tile-action--soon"
                        onClick={handleOpenPrimary}
                      >
                        <LockIcon size={11} />
                        <span>{dict.hub.previewAction}</span>
                      </button>
                    )}
                  </div>
                </div>

                {priorityEditing && (
                  <footer
                    className="tile-priority-bar"
                    aria-label={`${dict.hub.priorityManage}: ${entry.title}`}
                  >
                    <button
                      type="button"
                      className="tile-priority-btn"
                      data-priority-action="move-left"
                      data-game-id={entry.id}
                      disabled={isFirstOverall}
                      aria-label={`${dict.hub.priorityMoveLeft}: ${entry.title}`}
                      onClick={() => handleMovePriority(entry.id, -1)}
                    >
                      <ArrowLeftIcon size={13} />
                    </button>

                    <button
                      type="button"
                      className="tile-priority-btn tile-priority-btn--pin"
                      data-priority-action="pin-top"
                      data-game-id={entry.id}
                      disabled={isFirstOverall}
                      aria-label={`${dict.hub.priorityPinTop}: ${entry.title}`}
                      onClick={() => handlePinToTop(entry.id)}
                    >
                      <CrownIcon size={12} />
                      <span>{dict.hub.priorityPinTop}</span>
                    </button>

                    <button
                      type="button"
                      className="tile-priority-btn"
                      data-priority-action="move-right"
                      data-game-id={entry.id}
                      disabled={isLastOverall}
                      aria-label={`${dict.hub.priorityMoveRight}: ${entry.title}`}
                      onClick={() => handleMovePriority(entry.id, 1)}
                    >
                      <ArrowLeftIcon size={13} className="icon-flip-x" />
                    </button>
                  </footer>
                )}
              </article>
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

      <GameDetailStage
        entry={detailEntry}
        locale={locale}
        onClose={() => setDetailEntry(null)}
        onPlayNow={handleLaunchGame}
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
