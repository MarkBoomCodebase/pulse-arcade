import { useId } from 'react';
import type { GameCatalogEntry, Locale } from '../core/contracts';
import { getDictionary } from '../core/i18n';
import { CloseIcon, LockIcon, PlayIcon } from '../games/aetherland/vfx';
import { useModalDialog } from './useModalDialog';

export interface GamePreviewModalProps {
  entry: GameCatalogEntry | null;
  locale: Locale;
  onClose: () => void;
  onLaunchFlagship: () => void;
}

export function GamePreviewModal({
  entry,
  locale,
  onClose,
  onLaunchFlagship,
}: GamePreviewModalProps) {
  const dict = getDictionary(locale);
  const titleId = useId();
  const dialogRef = useModalDialog(Boolean(entry), onClose);

  const features = entry
    ? locale === 'th' && entry.featuresTh
      ? entry.featuresTh
      : entry.features
    : [];

  return (
    <dialog
      ref={dialogRef}
      className="pulse-dialog"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-head">
        <h1 id={titleId} className="dialog-title">
          {entry ? `${entry.title} (${entry.code})` : ''}
        </h1>
        <button
          type="button"
          className="dialog-close"
          onClick={onClose}
          aria-label={dict.previewModal.close}
          autoFocus
        >
          <CloseIcon size={18} />
        </button>
      </div>

      {entry && (
        <div className="dialog-body">
          <div className="preview-banner-wrap">
            <img
              src={entry.thumbnail}
              alt={entry.title}
              className="preview-banner-img"
              loading="eager"
            />
            <span className="thumb-chip thumb-chip--code">{entry.code}</span>
            <span className="thumb-chip thumb-chip--soon">
              {dict.hub.statusComingSoon}
            </span>
          </div>

          <p className="spec-lead">
            {locale === 'th' ? entry.descriptionTh : entry.descriptionEn}
          </p>

          <section className="spec-section">
            <h2>{dict.previewModal.specsHeading}</h2>
            <div className="spec-kv-grid">
              <div className="spec-kv">
                <span>{dict.previewModal.rtp}</span>
                <strong>{entry.rtp}</strong>
              </div>
              <div className="spec-kv">
                <span>{dict.previewModal.volatility}</span>
                <strong>
                  {locale === 'th' && entry.volatilityTh ? entry.volatilityTh : entry.volatility}
                </strong>
              </div>
              <div className="spec-kv">
                <span>{dict.previewModal.grid}</span>
                <strong>{entry.grid}</strong>
              </div>
              <div className="spec-kv">
                <span>{dict.previewModal.paylines}</span>
                <strong>{entry.paylines}</strong>
              </div>
              <div className="spec-kv">
                <span>{dict.previewModal.maxMult}</span>
                <strong>{entry.maxMultiplier}</strong>
              </div>
              <div className="spec-kv">
                <span>{dict.previewModal.tempo}</span>
                <strong>{entry.bpm ? `${entry.bpm} BPM` : '128 BPM'}</strong>
              </div>
            </div>
          </section>

          <section className="spec-section">
            <h2>{dict.previewModal.featuresHeading}</h2>
            <ul className="feature-list">
              {features.map((feat) => (
                <li key={feat}>
                  <span className="feature-dot" aria-hidden="true" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </section>

          <p className="notice-box">{dict.previewModal.lockedNote}</p>
        </div>
      )}

      <div className="dialog-foot">
        <button type="button" className="btn-truss" disabled>
          <LockIcon size={14} />
          <span>{dict.hub.statusComingSoon}</span>
        </button>
        <button
          type="button"
          className="btn-gold"
          onClick={() => {
            onClose();
            onLaunchFlagship();
          }}
        >
          <PlayIcon size={16} />
          <span>{dict.previewModal.playFlagshipCta}</span>
        </button>
      </div>
    </dialog>
  );
}
