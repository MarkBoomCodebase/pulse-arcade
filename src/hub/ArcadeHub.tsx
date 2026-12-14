import { useState, type CSSProperties } from 'react';
import { FLAGSHIP_GAME, GAME_CATALOG } from '../core/catalog';
import type { GameCatalogEntry, Locale, SpinHistoryEntry, WalletProvider } from '../core/contracts';
import { getDictionary } from '../core/i18n';
import { edmAudio } from '../games/aetherland/audio';
import { AetherlandGame } from '../games/aetherland/ui/AetherlandGame';
import { CodeIcon, LockIcon, PlayIcon } from '../games/aetherland/vfx';
import { GamePreviewModal } from './GamePreviewModal';
import { OperatorSpecsModal } from './OperatorSpecsModal';
import { SpinHistoryDrawer } from './SpinHistoryDrawer';
import { TopCueBar } from './TopCueBar';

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
  wallet,
  balance,
  history,
  locale,
  onLocaleChange,
  onLaunchGame,
  onTopUp,
}: ArcadeHubProps) {
  const dict = getDictionary(locale);
  const [specsOpen, setSpecsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [previewEntry, setPreviewEntry] = useState<GameCatalogEntry | null>(null);

  const handleLaunchFlagship = () => {
    void edmAudio.unlock();
    edmAudio.playUiClick();
    onLaunchGame(FLAGSHIP_GAME.id);
  };

  return (
    <div className="hub-shell">
      <TopCueBar
        balance={balance}
        locale={locale}
        onLocaleChange={onLocaleChange}
        onTopUp={onTopUp}
        onOpenHistory={() => setHistoryOpen(true)}
      />

      <main className="stage-elevation">
        <section className="arch-bay" aria-label={dict.hub.interactivePreviewBadge}>
          {/* Architectural cross-braced aluminum mainstage truss + flanking spotlight cones */}
          <svg
            className="truss-arch-svg"
            viewBox="0 0 560 820"
            preserveAspectRatio="none"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="flankBeamCyan" x1="72" y1="138" x2="20" y2="760" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#00F0FF" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#00F0FF" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="flankBeamGold" x1="488" y1="138" x2="540" y2="760" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFB830" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#FFB830" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Wide flanking concert spotlight cones outside the cabinet perimeter */}
            <path d="M 74 142 L 86 146 L 66 780 L 6 780 Z" fill="url(#flankBeamCyan)" />
            <path d="M 474 146 L 486 142 L 554 780 L 494 780 Z" fill="url(#flankBeamGold)" />

            {/* Subtle horizontal stage-plot datum lines + diagonal structural aluminum truss cross-bracing */}
            <path
              d="M 0 190 H 64 M 496 190 H 560 M 0 410 H 52 M 508 410 H 560 M 0 630 H 52 M 508 630 H 560"
              stroke="#1C2640"
              strokeWidth="1"
            />
            <path
              d="M 14 320 L 32 356 L 14 392 L 32 428 L 14 464 L 32 500 L 14 536 L 32 572 L 14 608 L 32 644 L 14 680 L 32 716 L 14 752 L 32 788 M 546 320 L 528 356 L 546 392 L 528 428 L 546 464 L 528 500 L 546 536 L 528 572 L 546 608 L 528 644 L 546 680 L 528 716 L 546 752 L 528 788"
              stroke="#2C3D63"
              strokeWidth="1.2"
            />

            {/* Outer & inner curved aluminum concert truss chords */}
            <path
              d="M 14 820 L 14 292 A 266 266 0 0 1 546 292 L 546 820"
              stroke="#34466E"
              strokeWidth="2.2"
            />
            <path
              d="M 32 820 L 32 292 A 248 248 0 0 1 528 292 L 528 820"
              stroke="#243356"
              strokeWidth="1.5"
            />
            <path
              d="M 23 820 L 23 292 A 257 257 0 0 1 537 292 L 537 820"
              stroke="#FFB830"
              strokeOpacity="0.3"
              strokeWidth="1"
              strokeDasharray="6 10"
            />
          </svg>

          <div className="hub-cabinet-wrap">
            <AetherlandGame
              wallet={wallet}
              locale={locale}
              mode="hub-preview"
              onExitToHub={() => undefined}
              onLaunchStandalone={handleLaunchFlagship}
              onLocaleChange={onLocaleChange}
              onOpenHistory={() => setHistoryOpen(true)}
              onOpenOperatorSpecs={() => setSpecsOpen(true)}
            />
          </div>
        </section>

        <section className="hero-bay">
          <h1 className="hero-title">
            AETHERLAND:
            <span className="hero-title-accent">MAIN STAGE</span>
          </h1>

          <p className="hero-desc">
            {locale === 'th' ? FLAGSHIP_GAME.descriptionTh : FLAGSHIP_GAME.descriptionEn}
          </p>

          <div className="cta-row">
            <button
              type="button"
              className="btn-gold"
              data-action="launch-main-stage"
              onClick={handleLaunchFlagship}
            >
              <PlayIcon size={18} />
              <span>{dict.hub.launchMainStage}</span>
            </button>

            <button
              type="button"
              className="btn-cyan"
              onClick={() => {
                void edmAudio.unlock();
                edmAudio.playUiClick();
                setSpecsOpen(true);
              }}
            >
              <CodeIcon size={16} />
              <span>{dict.hub.operatorSpecsCta}</span>
            </button>
          </div>

          <div className="telemetry-strip">
            <div className="telemetry-cell">
              <span className="telemetry-label">{dict.hub.telemetryRtp}</span>
              <strong className="telemetry-value telemetry-value--cyan">
                96.7% <span className="telemetry-unit">sample</span>
              </strong>
            </div>
            <div className="telemetry-cell">
              <span className="telemetry-label">{dict.hub.telemetryMaxDrop}</span>
              <strong className="telemetry-value telemetry-value--gold">x20</strong>
            </div>
            <div className="telemetry-cell">
              <span className="telemetry-label">{dict.hub.telemetryRigs}</span>
              <strong className="telemetry-value">03 RIGS</strong>
            </div>
            <div className="telemetry-cell">
              <span className="telemetry-label">{dict.hub.telemetryTempo}</span>
              <strong className="telemetry-value">128 BPM</strong>
            </div>
          </div>
        </section>

        <section className="module-bay">
          <div className="module-bay-head">
            <h2>{dict.hub.catalogSectionTitle}</h2>
            <span className="module-bay-meta">{dict.hub.shelfCountLabel}</span>
          </div>

          <div className="module-grid">
            {GAME_CATALOG.map((entry) => {
              const isLive = entry.status === 'live';
              const isSanta = entry.id === 'santa-countdown';
              const isWebgl3dSlot = entry.id === 'aetherland' || entry.id === 'neon-drift';
              const highContrastAccent =
                entry.accentColor.toUpperCase() === '#FF2A7A'
                  ? 'var(--magenta-text)'
                  : entry.accentColor;

              const primarySpec = isSanta
                ? entry.rtp
                : `${entry.rtp.replace(' (Target)', '')} sample`;
              const extraSpec = isSanta
                ? entry.grid
                : isWebgl3dSlot
                  ? 'WEBGL 3D'
                  : `${entry.bpm ?? 128} BPM`;

              return (
                <button
                  key={entry.id}
                  type="button"
                  className={`module-card${isLive ? ' module-card--live' : ''}`}
                  data-game-card={entry.id}
                  style={{ '--module-accent': highContrastAccent } as CSSProperties}
                  onClick={() => {
                    void edmAudio.unlock();
                    edmAudio.playUiClick();
                    if (isLive) {
                      onLaunchGame(entry.id);
                    } else {
                      setPreviewEntry(entry);
                    }
                  }}
                >
                  <div className="module-thumb-wrap">
                    <img
                      src={entry.thumbnail}
                      alt={entry.title}
                      className="module-thumb-img"
                      loading="eager"
                    />
                    <span className="thumb-chip thumb-chip--code">{entry.code}</span>
                    {isLive ? (
                      <span className="thumb-chip thumb-chip--live">LIVE</span>
                    ) : (
                      <span className="thumb-chip thumb-chip--soon">
                        <span className="thumb-soon-full">{dict.hub.statusComingSoon}</span>
                        <span className="thumb-soon-short">SOON</span>
                      </span>
                    )}
                  </div>

                  <div className="module-card-info">
                    <h3>{entry.title}</h3>
                    <div className="module-card-foot">
                      <span className={`module-rtp${isLive ? ' module-rtp--live' : ''}`}>
                        {primarySpec}
                        <span className="module-spec-extra"> / {extraSpec}</span>
                      </span>

                      {isLive ? (
                        <span className="module-status module-status--live">
                          <PlayIcon size={11} />
                          <span>{dict.hub.playNow}</span>
                        </span>
                      ) : (
                        <span className="module-status">
                          <LockIcon size={11} />
                          <span>{locale === 'th' ? 'ดูสเปก' : 'SPEC PREVIEW'}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      <OperatorSpecsModal
        open={specsOpen}
        locale={locale}
        onClose={() => setSpecsOpen(false)}
        onLaunchStandalone={handleLaunchFlagship}
      />

      <GamePreviewModal
        entry={previewEntry}
        locale={locale}
        onClose={() => setPreviewEntry(null)}
        onLaunchFlagship={handleLaunchFlagship}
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
