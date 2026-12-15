import { useEffect, useId, useState } from 'react';
import type { GameCatalogEntry, Locale } from '../core/contracts';
import { getDictionary } from '../core/i18n';
import {
  ArrowLeftIcon,
  CloseIcon,
  CrownIcon,
  PlayIcon,
  SparklesIcon,
} from '../games/aetherland/vfx';
import { useModalDialog } from './useModalDialog';

export interface GameDetailStageProps {
  entry: GameCatalogEntry | null;
  locale: Locale;
  onClose: () => void;
  onPlayNow: (gameId: string) => void;
}

export function GameDetailStage({
  entry,
  locale,
  onClose,
  onPlayNow,
}: GameDetailStageProps) {
  const dict = getDictionary(locale);
  const titleId = useId();
  const dialogRef = useModalDialog(Boolean(entry), onClose);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canFullscreen =
    typeof document !== 'undefined' &&
    Boolean(
      document.fullscreenEnabled ||
        (document as Document & { webkitFullscreenEnabled?: boolean }).webkitFullscreenEnabled,
    );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  const handleToggleFullscreen = async () => {
    const dialogEl = dialogRef.current as
      | (HTMLDialogElement & { webkitRequestFullscreen?: () => Promise<void> })
      | null;
    if (!dialogEl || !canFullscreen) return;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void>;
    };
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } else if (dialogEl.requestFullscreen) {
        await dialogEl.requestFullscreen();
      } else if (dialogEl.webkitRequestFullscreen) {
        await dialogEl.webkitRequestFullscreen();
      }
    } catch {
      // Gracefully ignore fullscreen rejection in restricted/embedded environments.
    }
  };

  const features = entry
    ? locale === 'th' && entry.featuresTh
      ? entry.featuresTh
      : entry.features
    : [];

  const volatilityLabel = entry
    ? locale === 'th' && entry.volatilityTh
      ? entry.volatilityTh
      : entry.volatility
    : '';

  const subtitleLabel = entry
    ? locale === 'th' && entry.subtitleTh
      ? entry.subtitleTh
      : entry.subtitle
    : '';

  const rtpDisplay = entry
    ? entry.rtp.includes('%')
      ? `${entry.rtp.replace(' (Target)', '')} sample`
      : entry.rtp
    : '';

  const displaySpec =
    entry?.id === 'dragon-bass' ||
    entry?.id === 'cyber-koi' ||
    entry?.id === 'golden-trinity'
      ? 'PixiJS v8 GPU · Portrait 9:16 & Desktop'
      : entry?.id === 'solaris-relic'
        ? 'Three.js 3D + PixiJS v8 · Portrait & Desktop'
        : 'WebGL 3D · Portrait 9:16 & Desktop';

  const displaySpecTh =
    entry?.id === 'dragon-bass' ||
    entry?.id === 'cyber-koi' ||
    entry?.id === 'golden-trinity'
      ? 'PixiJS v8 GPU · แนวตั้ง 9:16 และเดสก์ท็อป'
      : entry?.id === 'solaris-relic'
        ? 'Three.js 3D + PixiJS v8 · แนวตั้งและเดสก์ท็อป'
        : 'WebGL 3D · แนวตั้ง 9:16 และเดสก์ท็อป';

  return (
    <dialog
      ref={dialogRef}
      className="pulse-dialog game-detail-dialog"
      data-modal="game-detail-stage"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-head game-detail-head">
        <button
          type="button"
          className="detail-back-btn"
          onClick={onClose}
          autoFocus
        >
          <ArrowLeftIcon size={14} />
          <span>{dict.detailStage.backToGames}</span>
        </button>

        <div className="detail-head-actions">
          {canFullscreen && (
            <button
              type="button"
              className={`detail-fs-btn${isFullscreen ? ' is-active' : ''}`}
              aria-pressed={isFullscreen}
              onClick={() => void handleToggleFullscreen()}
            >
              <SparklesIcon size={13} />
              <span>
                {isFullscreen ? dict.detailStage.exitFullscreen : dict.detailStage.fullScreen}
              </span>
            </button>
          )}

          <button
            type="button"
            className="dialog-close"
            onClick={onClose}
            aria-label={dict.previewModal.close}
          >
            <CloseIcon size={18} />
          </button>
        </div>
      </div>

      {entry && (
        <div className="dialog-body game-detail-body">
          <div className="detail-hero-grid">
            <div className="detail-cover-wrap">
              <img
                src={entry.thumbnail}
                alt={entry.title}
                className="detail-cover-img"
                loading="eager"
              />
              <span className="thumb-chip thumb-chip--code">{entry.code}</span>
              <span className="thumb-chip thumb-chip--live">{dict.hub.statusLiveShort}</span>
            </div>

            <div className="detail-summary-col">
              <h1 id={titleId} className="detail-title">
                {entry.title}
              </h1>
              <p className="detail-subtitle">{subtitleLabel}</p>

              <div className="detail-highlights">
                <div className="detail-hl-box detail-hl-box--gold">
                  <span className="detail-hl-label">{dict.detailStage.maxWin}</span>
                  <strong className="detail-hl-val tnum">{entry.maxMultiplier}</strong>
                </div>
                <div className="detail-hl-box">
                  <span className="detail-hl-label">{dict.detailStage.volatility}</span>
                  <strong className="detail-hl-val">{volatilityLabel}</strong>
                </div>
              </div>

              <p className="detail-desc">
                {locale === 'th' ? entry.descriptionTh : entry.descriptionEn}
              </p>

              <button
                type="button"
                className="btn-gold detail-play-cta"
                data-action="detail-play-now"
                onClick={() => {
                  onClose();
                  onPlayNow(entry.id);
                }}
              >
                <PlayIcon size={16} />
                <span>{dict.hub.playNow}</span>
              </button>
            </div>
          </div>

          <section className="detail-specs-section" aria-label={dict.detailStage.specsTitle}>
            <h2 className="detail-section-heading">
              <CrownIcon size={15} />
              <span>{dict.detailStage.specsTitle}</span>
            </h2>

            <dl className="detail-spec-table">
              <div className="detail-spec-row">
                <dt>{dict.detailStage.specFeature}</dt>
                <dd>{features[0] ?? subtitleLabel}</dd>
              </div>
              <div className="detail-spec-row">
                <dt>{dict.detailStage.specPanel}</dt>
                <dd className="tnum">{entry.grid}</dd>
              </div>
              <div className="detail-spec-row">
                <dt>{dict.detailStage.specPaylines}</dt>
                <dd>{entry.paylines}</dd>
              </div>
              <div className="detail-spec-row">
                <dt>{dict.detailStage.specRtp}</dt>
                <dd className="tnum">{rtpDisplay}</dd>
              </div>
              <div className="detail-spec-row">
                <dt>{dict.detailStage.specDisplay}</dt>
                <dd>{locale === 'th' ? displaySpecTh : displaySpec}</dd>
              </div>
            </dl>
          </section>

          {features.length > 0 && (
            <section className="detail-features-section" aria-label={dict.detailStage.highlightsTitle}>
              <h2 className="detail-section-heading">{dict.detailStage.highlightsTitle}</h2>
              <ul className="feature-list">
                {features.map((feat) => (
                  <li key={feat}>
                    <span className="feature-dot" aria-hidden="true" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </dialog>
  );
}
