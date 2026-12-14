import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits, getDictionary } from '../../../core/i18n';
import {
  BoltIcon,
  FlameIcon,
  InfoIcon,
  MinusIcon,
  PlusIcon,
  RepeatIcon,
  StopIcon,
} from '../../aetherland/vfx';
import { DRIFT_BET_LEVELS, NITRO_PASS_MULTIPLIER } from '../math/paytable';

const AUTO_OPTIONS = [10, 30, 50, 100] as const;

export interface DriftControlDeckProps {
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
  onRequestNitroPass: () => void;
  onOpenPaytable: () => void;
}

export function DriftControlDeck({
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
  onRequestNitroPass,
  onOpenPaytable,
}: DriftControlDeckProps) {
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
    <div className="drift-deck">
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
              disabled={controlsLocked || betIndex >= DRIFT_BET_LEVELS.length - 1}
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
          className="drift-sub-btn is-nitro-pass"
          onClick={onRequestNitroPass}
          disabled={controlsLocked}
          title={`${dict.drift.nitroPassTitle} (${NITRO_PASS_MULTIPLIER}x)`}
        >
          <FlameIcon size={15} />
          <span>{dict.drift.nitroPass}</span>
        </button>

        <button
          type="button"
          className={`drift-sub-btn${turbo ? ' is-active' : ''}`}
          onClick={onToggleTurbo}
          aria-pressed={turbo}
        >
          <BoltIcon size={15} />
          <span>{dict.cabinet.turbo}</span>
        </button>

        {/* Beveled Chamfered Motorsport ENGINE START / DRIFT Ignition Button */}
        <button
          type="button"
          className={`drift-spin-trigger${
            isFreeSpins ? ' is-hypertunnel' : isSpinning ? ' is-spinning' : ''
          }`}
          onClick={onSpinOrStop}
          aria-label={showStop ? dict.cabinet.stop : dict.drift.driftAction}
        >
          <span className="drift-spin-core">
            <svg
              className="drift-spin-arc"
              viewBox="0 0 64 64"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M 14 14 L 50 14 L 58 22 L 58 42 L 50 50 L 14 50 L 6 42 L 6 22 Z"
                stroke="currentColor"
                strokeOpacity="0.28"
                strokeWidth="1.5"
              />
            </svg>
            {showStop ? (
              <StopIcon size={19} />
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true">
                <path d="M12 3v7" />
                <path d="M7.2 6.6a8 8 0 1 0 9.6 0" />
              </svg>
            )}
            <span>
              {showStop
                ? dict.cabinet.stop
                : isFreeSpins
                  ? dict.cabinet.freeSpinAction
                  : dict.drift.driftAction}
            </span>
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
          className={`drift-sub-btn${autoRemaining > 0 || autoMenuOpen ? ' is-active' : ''}`}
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
          <RepeatIcon size={15} />
          <span>{autoRemaining > 0 ? dict.cabinet.stop : dict.cabinet.auto}</span>
        </button>

        <button
          type="button"
          className="drift-sub-btn"
          onClick={onOpenPaytable}
          aria-label={dict.drift.paytable.title}
        >
          <InfoIcon size={15} />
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
