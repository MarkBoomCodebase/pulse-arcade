import type { Locale } from '../../../core/contracts';
import { getDictionary } from '../../../core/i18n';
import type { SalesTriggerType } from '../types';
import { CloseIcon, FlameIcon, SparklesIcon } from '../vfx';

const SHOWCASE_TRIGGERS: readonly Exclude<SalesTriggerType, 'NORMAL'>[] = [
  'COMBO_CASCADE',
  'BIG_WIN',
  'MEGA_WIN',
  'EUPHORIA_JACKPOT',
  'FREE_SPINS',
  'HYPE_FEVER',
];

export interface SalesDirectorPanelProps {
  open: boolean;
  queuedTrigger: SalesTriggerType | null;
  locale: Locale;
  onQueueTrigger: (trigger: SalesTriggerType | null) => void;
  onLaunchFireworksShow: () => void;
  onResetWallet: () => void;
  onTopUpWallet: () => void;
  onClose: () => void;
}

export function SalesDirectorPanel({
  open,
  queuedTrigger,
  locale,
  onQueueTrigger,
  onLaunchFireworksShow,
  onResetWallet,
  onTopUpWallet,
  onClose,
}: SalesDirectorPanelProps) {
  if (!open) return null;

  const dict = getDictionary(locale);
  const fireworksLabel =
    locale === 'th' ? 'จุดพลุโชว์เต็มเวที' : 'LAUNCH FIREWORKS SHOW';

  return (
    <aside className="director-panel" aria-label={dict.director.title}>
      <div className="director-head">
        <span className="director-title">{dict.director.title}</span>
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
        {dict.director.subtitle} ({dict.director.shortcutHint})
      </p>

      <button
        type="button"
        className="director-pyro-btn"
        data-action="launch-fireworks-show"
        onClick={onLaunchFireworksShow}
      >
        <FlameIcon size={15} />
        <span>{fireworksLabel}</span>
        <SparklesIcon size={15} />
      </button>

      <div className="director-queue-badge">
        <span>
          {queuedTrigger
            ? dict.director.triggers[queuedTrigger].label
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
        {SHOWCASE_TRIGGERS.map((trigger) => {
          const info = dict.director.triggers[trigger];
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
