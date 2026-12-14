import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits, getDictionary } from '../../../core/i18n';
import { BET_LEVELS, VIP_STAGE_PASS_MULTIPLIER } from '../math';
import {
  BoltIcon,
  CrownIcon,
  InfoIcon,
  MinusIcon,
  PlusIcon,
  RepeatIcon,
  SpinIcon,
  StopIcon,
} from '../vfx';

const AUTO_OPTIONS = [10, 30, 50, 100] as const;

export interface ControlDeckProps {
  balance: number;
  bet: number;
  betIndex: number;
  winDisplay: number;
  isSpinning: boolean;
  isFreeSpins: boolean;
  freeSpinsRemaining: number;
  turbo: boolean;
  autoRemaining: number;
  locale: Locale;
  onBetDecrease: () => void;
  onBetIncrease: () => void;
  onSpinOrStop: () => void;
  onToggleTurbo: () => void;
  onSelectAuto: (rounds: number) => void;
  onCancelAuto: () => void;
  onRequestVipPass: () => void;
  onOpenPaytable: () => void;
}

export function ControlDeck({
  balance,
  bet,
  betIndex,
  winDisplay,
  isSpinning,
  isFreeSpins,
  freeSpinsRemaining,
  turbo,
  autoRemaining,
  locale,
  onBetDecrease,
  onBetIncrease,
  onSpinOrStop,
  onToggleTurbo,
  onSelectAuto,
  onCancelAuto,
  onRequestVipPass,
  onOpenPaytable,
}: ControlDeckProps) {
  const dict = getDictionary(locale);
  const [autoMenuOpen, setAutoMenuOpen] = useState(false);
  const autoWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!autoMenuOpen) return;
    const handlePointer = (e: PointerEvent) => {
      if (autoWrapRef.current && !autoWrapRef.current.contains(e.target as Node)) {
        setAutoMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAutoMenuOpen(false);
    };
    window.addEventListener('pointerdown', handlePointer);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('pointerdown', handlePointer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [autoMenuOpen]);

  const controlsLocked = isSpinning || isFreeSpins || autoRemaining > 0;
  const showStop = isSpinning || autoRemaining > 0;

  return (
    <div className="control-deck">
      <div className="deck-readouts">
        <div className="deck-metric">
          <span className="deck-metric-label">{dict.cabinet.balance}</span>
          <span className="deck-metric-val">{formatCredits(balance, locale)}</span>
        </div>

        <div className="deck-metric deck-metric--center">
          <span className="deck-metric-label">{dict.cabinet.bet}</span>
          <div className="bet-stepper">
            <button
              type="button"
              className="bet-step-btn"
              onClick={onBetDecrease}
              disabled={controlsLocked || betIndex <= 0}
              aria-label="Decrease bet"
            >
              <MinusIcon size={12} />
            </button>
            <span className="deck-metric-val">{formatCredits(bet, locale)}</span>
            <button
              type="button"
              className="bet-step-btn"
              onClick={onBetIncrease}
              disabled={controlsLocked || betIndex >= BET_LEVELS.length - 1}
              aria-label="Increase bet"
            >
              <PlusIcon size={12} />
            </button>
          </div>
        </div>

        <div className="deck-metric deck-metric--right">
          <span className="deck-metric-label">{dict.cabinet.win}</span>
          <span className="deck-metric-val deck-metric-val--win">
            {formatCredits(winDisplay, locale)}
          </span>
        </div>
      </div>

      <div className="deck-controls" ref={autoWrapRef}>
        <button
          type="button"
          className="deck-sub-btn is-vip"
          onClick={onRequestVipPass}
          disabled={controlsLocked}
          title={`${dict.cabinet.vipStagePassTitle} (${VIP_STAGE_PASS_MULTIPLIER}x)`}
        >
          <CrownIcon size={16} />
          <span>{dict.cabinet.vipStagePass}</span>
        </button>

        <button
          type="button"
          className={`deck-sub-btn${turbo ? ' is-active' : ''}`}
          onClick={onToggleTurbo}
          aria-pressed={turbo}
        >
          <BoltIcon size={16} />
          <span>{dict.cabinet.turbo}</span>
        </button>

        <button
          type="button"
          className={`spin-trigger${isFreeSpins ? ' is-freespins' : isSpinning ? ' is-spinning' : ''}`}
          onClick={onSpinOrStop}
          aria-label={showStop ? dict.cabinet.stop : dict.cabinet.spin}
        >
          {showStop ? <StopIcon size={20} /> : <SpinIcon size={24} />}
          <span>
            {showStop
              ? dict.cabinet.stop
              : isFreeSpins
                ? dict.cabinet.freeSpinAction
                : dict.cabinet.spin}
          </span>
          {autoRemaining > 0 && (
            <span className="spin-auto-badge" aria-label={`${autoRemaining} auto spins left`}>
              {autoRemaining}
            </span>
          )}
          {autoRemaining === 0 && isFreeSpins && freeSpinsRemaining > 0 && (
            <span className="spin-auto-badge" aria-label={`${freeSpinsRemaining} free spins left`}>
              {freeSpinsRemaining}
            </span>
          )}
        </button>

        <button
          type="button"
          className={`deck-sub-btn${autoRemaining > 0 || autoMenuOpen ? ' is-active' : ''}`}
          onClick={() => {
            if (autoRemaining > 0) {
              onCancelAuto();
              setAutoMenuOpen(false);
            } else {
              setAutoMenuOpen((prev) => !prev);
            }
          }}
          disabled={isFreeSpins}
          aria-expanded={autoMenuOpen}
        >
          <RepeatIcon size={16} />
          <span>{autoRemaining > 0 ? dict.cabinet.stop : dict.cabinet.auto}</span>
        </button>

        <button
          type="button"
          className="deck-sub-btn"
          onClick={onOpenPaytable}
          aria-label={dict.paytable.title}
        >
          <InfoIcon size={16} />
          <span>{dict.cabinet.paytable}</span>
        </button>

        {autoMenuOpen && (
          <div className="auto-menu" role="region" aria-label={dict.cabinet.autoSelectTitle}>
            <span className="auto-menu-title">{dict.cabinet.autoSelectTitle}</span>
            <div className="auto-menu-grid">
              {AUTO_OPTIONS.map((rounds) => (
                <button
                  key={rounds}
                  type="button"
                  className="btn-truss"
                  onClick={() => {
                    setAutoMenuOpen(false);
                    onSelectAuto(rounds);
                  }}
                >
                  {rounds}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
