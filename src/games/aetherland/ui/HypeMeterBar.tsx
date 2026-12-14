import type { Locale } from '../../../core/contracts';
import { getDictionary } from '../../../core/i18n';
import { BASE_DROP_MULTIPLIERS, FREE_SPIN_DROP_MULTIPLIERS } from '../math';

export interface DropMultiplierLadderProps {
  activeMultiplier: number;
  isFreeSpins: boolean;
}

export function DropMultiplierLadder({
  activeMultiplier,
  isFreeSpins,
}: DropMultiplierLadderProps) {
  const ladder = isFreeSpins ? FREE_SPIN_DROP_MULTIPLIERS : BASE_DROP_MULTIPLIERS;

  return (
    <div
      className={`mult-ladder${isFreeSpins ? ' is-freespins' : ''}`}
      aria-label="Drop multiplier progression"
    >
      {ladder.map((step) => {
        const isCurrent = activeMultiplier === step;
        const isPassed = activeMultiplier > step;
        const stepClass = [
          'mult-ladder-step',
          isCurrent ? 'is-current' : '',
          isPassed ? 'is-passed' : '',
        ]
          .filter(Boolean)
          .join(' ');

        return (
          <span key={step} className={stepClass}>
            x{step}
          </span>
        );
      })}
    </div>
  );
}

export interface HypeMeterBarProps {
  hype: number;
  encoreActive: boolean;
  locale: Locale;
}

export function HypeMeterBar({ hype, encoreActive, locale }: HypeMeterBarProps) {
  const dict = getDictionary(locale);
  const clamped = Math.max(0, Math.min(100, Math.round(hype)));

  return (
    <div
      className={`hype-meter${encoreActive ? ' is-encore' : ''}`}
      role="progressbar"
      aria-label={dict.cabinet.hypeMeter}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
    >
      <div className="hype-meter-head">
        <span className="hype-meter-title">
          {encoreActive ? dict.cabinet.encoreReady : dict.cabinet.hypeMeter}
        </span>
        <span className="hype-meter-pct">{clamped}%</span>
      </div>
      <div className="hype-track">
        <div
          className="hype-fill"
          style={{ width: `${encoreActive ? 100 : clamped}%` }}
        />
      </div>
    </div>
  );
}
