import type { Locale } from '../../../core/contracts';
import { getDictionary } from '../../../core/i18n';
import { CloseIcon, FlameIcon, SparklesIcon } from '../../aetherland/vfx';
import type { DriftSalesTrigger } from '../types';

const DRIFT_TRIGGERS: readonly Exclude<DriftSalesTrigger, 'NORMAL'>[] = [
  'TANDEM_SYNC',
  'SLIPSTREAM_WILD',
  'TURBO_WIN',
  'SUPER_DRIFT',
  'APEX_OVERDRIVE',
  'APEX_FREE_SPINS',
];

export interface DriftDirectorPanelProps {
  open: boolean;
  queuedTrigger: DriftSalesTrigger | null;
  locale: Locale;
  onQueueTrigger: (trigger: DriftSalesTrigger | null) => void;
  onLaunchDriftShow: () => void;
  onResetWallet: () => void;
  onTopUpWallet: () => void;
  onClose: () => void;
}

export function DriftDirectorPanel({
  open,
  queuedTrigger,
  locale,
  onQueueTrigger,
  onLaunchDriftShow,
  onResetWallet,
  onTopUpWallet,
  onClose,
}: DriftDirectorPanelProps) {
  if (!open) return null;

  const dict = getDictionary(locale);

  return (
    <aside className="director-panel" aria-label={dict.drift.director.title}>
      <div className="director-head">
        <span className="director-title">{dict.drift.director.title}</span>
        <button
          type="button"
          className="cab-icon-btn"
          onClick={onClose}
          aria-label={dict.director.close}
        >
          <CloseIcon size={14} />
        </button>
      </div>

      <p className="director-sub">
        {dict.drift.director.subtitle} ({dict.director.shortcutHint})
      </p>

      <button
        type="button"
        className="drift-pyro-btn"
        data-action="launch-drift-show"
        onClick={onLaunchDriftShow}
      >
        <FlameIcon size={15} />
        <span>{dict.drift.director.launchShow}</span>
        <SparklesIcon size={15} />
      </button>

      <div className="director-queue-badge">
        <span>
          {queuedTrigger
            ? dict.drift.director.triggers[queuedTrigger].label
            : dict.director.noneQueued}
        </span>
        {queuedTrigger && (
          <button
            type="button"
            className="cab-icon-btn"
            onClick={() => onQueueTrigger(null)}
          >
            {dict.director.clearQueue}
          </button>
        )}
      </div>

      <div className="director-grid">
        {DRIFT_TRIGGERS.map((trigger) => {
          const info = dict.drift.director.triggers[trigger];
          const selected = queuedTrigger === trigger;
          return (
            <button
              key={trigger}
              type="button"
              className={`director-btn${selected ? ' is-selected' : ''}`}
              onClick={() => onQueueTrigger(selected ? null : trigger)}
              title={info.desc}
            >
              {info.label}
            </button>
          );
        })}
      </div>

      <div className="director-foot">
        <button
          type="button"
          className="btn-truss"
          style={{ flex: 1 }}
          onClick={onResetWallet}
        >
          {dict.director.resetWallet}
        </button>
        <button
          type="button"
          className="btn-truss"
          onClick={onTopUpWallet}
        >
          +5,000
        </button>
      </div>
    </aside>
  );
}
