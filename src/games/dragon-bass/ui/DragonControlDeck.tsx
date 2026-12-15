import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits, getDictionary } from '../../../core/i18n';
import { BET_LEVELS, VIP_STAGE_PASS_MULTIPLIER } from '../../aetherland/math';
import {
  DragonCoinMinusIcon,
  DragonCoinPlusIcon,
  DragonCrestSpinIcon,
  DragonCycleIcon,
  DragonFlameSealIcon,
  DragonScrollIcon,
  DragonSealStopIcon,
  DragonThunderIcon,
} from './DragonIcons';

const AUTO_OPTIONS = [10, 30, 50, 100] as const;

const UI_SPIN_GONG_SRC = '/assets/dragon-bass/ui-spin-gong.png';
const UI_BTN_PASS_SRC = '/assets/dragon-bass/ui-btn-pass.png';
const UI_BTN_TEMPLE_SRC = '/assets/dragon-bass/ui-btn-temple.png';

export interface DragonControlDeckProps {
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
  onRequestDragonPass: () => void;
  onOpenPaytable: () => void;
}

export function DragonControlDeck({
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
  onRequestDragonPass,
  onOpenPaytable,
}: DragonControlDeckProps) {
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
    <div className="dragon-deck">
      {/* Carved Imperial Gold Cornice & Gilded Readout Inlays */}
      <div className="dragon-altar-readouts">
        <div className="dragon-inlay-metric">
          <span className="dragon-inlay-label">{dict.cabinet.balance}</span>
          <span className="dragon-inlay-val">{formatCredits(balance, locale)}</span>
        </div>

        <div className="dragon-inlay-metric dragon-inlay-metric--center">
          <span className="dragon-inlay-label">{dict.cabinet.bet}</span>
          <div className="dragon-bet-stepper">
            <button
              type="button"
              className="dragon-coin-step"
              onClick={onBetDecrease}
              disabled={controlsLocked || betIndex <= 0}
              aria-label="Decrease bet"
            >
              <DragonCoinMinusIcon size={12} />
            </button>
            <span className="dragon-inlay-val">{formatCredits(bet, locale)}</span>
            <button
              type="button"
              className="dragon-coin-step"
              onClick={onBetIncrease}
              disabled={controlsLocked || betIndex >= BET_LEVELS.length - 1}
              aria-label="Increase bet"
            >
              <DragonCoinPlusIcon size={12} />
            </button>
          </div>
        </div>

        <div className="dragon-inlay-metric dragon-inlay-metric--right">
          <span className="dragon-inlay-label">{dict.cabinet.win}</span>
          <span className="dragon-inlay-val dragon-inlay-val--win">
            {formatCredits(winDisplay, locale)}
          </span>
        </div>
      </div>

      {/* Bespoke 3D Magnific Plaque Side Buttons + Hero 3D Gold Dragon Gong Spin */}
      <div className="dragon-altar-controls" ref={autoWrapRef}>
        <button
          type="button"
          className="dragon-plaque-btn is-pass"
          onClick={onRequestDragonPass}
          disabled={controlsLocked}
          title={`${dict.dragon.dragonPassTitle} (${VIP_STAGE_PASS_MULTIPLIER}x)`}
        >
          <img
            src={UI_BTN_PASS_SRC}
            alt=""
            aria-hidden="true"
            className="dragon-plaque-bg"
            loading="eager"
            decoding="sync"
          />
          <span className="dragon-plaque-content">
            <DragonFlameSealIcon size={16} className="dragon-plaque-icon" />
            <span className="dragon-plaque-label">{dict.dragon.dragonPass}</span>
          </span>
        </button>

        <button
          type="button"
          className={`dragon-plaque-btn${turbo ? ' is-active' : ''}`}
          onClick={onToggleTurbo}
          aria-pressed={turbo}
        >
          <img
            src={UI_BTN_TEMPLE_SRC}
            alt=""
            aria-hidden="true"
            className="dragon-plaque-bg"
            loading="eager"
            decoding="sync"
          />
          <span className="dragon-plaque-content">
            <DragonThunderIcon size={16} className="dragon-plaque-icon" />
            <span className="dragon-plaque-label">{dict.cabinet.turbo}</span>
          </span>
        </button>

        <button
          type="button"
          className={`dragon-spin-trigger${
            isFreeSpins ? ' is-freespins' : isSpinning ? ' is-spinning' : ''
          }`}
          onClick={onSpinOrStop}
          aria-label={showStop ? dict.cabinet.stop : dict.cabinet.spin}
        >
          <img
            src={UI_SPIN_GONG_SRC}
            alt=""
            aria-hidden="true"
            className="dragon-spin-gong-bg"
            loading="eager"
            decoding="sync"
          />
          <span className="dragon-spin-content">
            {showStop ? (
              <DragonSealStopIcon size={20} className="dragon-spin-glyph" />
            ) : (
              <DragonCrestSpinIcon size={24} className="dragon-spin-glyph" />
            )}
            <span className="dragon-spin-label">
              {showStop
                ? dict.cabinet.stop
                : isFreeSpins
                  ? dict.cabinet.freeSpinAction
                  : dict.cabinet.spin}
            </span>
          </span>
          {autoRemaining > 0 && (
            <span className="spin-auto-badge" aria-label={`${autoRemaining} auto spins left`}>
              {autoRemaining}
            </span>
          )}
          {autoRemaining === 0 && isFreeSpins && freeSpinsRemaining > 0 && (
            <span
              className="spin-auto-badge"
              aria-label={`${freeSpinsRemaining} free spins left`}
            >
              {freeSpinsRemaining}
            </span>
          )}
        </button>

        <button
          type="button"
          className={`dragon-plaque-btn${autoRemaining > 0 || autoMenuOpen ? ' is-active' : ''}`}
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
          <img
            src={UI_BTN_TEMPLE_SRC}
            alt=""
            aria-hidden="true"
            className="dragon-plaque-bg"
            loading="eager"
            decoding="sync"
          />
          <span className="dragon-plaque-content">
            <DragonCycleIcon size={16} className="dragon-plaque-icon" />
            <span className="dragon-plaque-label">
              {autoRemaining > 0 ? dict.cabinet.stop : dict.cabinet.auto}
            </span>
          </span>
        </button>

        <button
          type="button"
          className="dragon-plaque-btn"
          onClick={onOpenPaytable}
          aria-label={dict.dragon.paytable.title}
        >
          <img
            src={UI_BTN_TEMPLE_SRC}
            alt=""
            aria-hidden="true"
            className="dragon-plaque-bg"
            loading="eager"
            decoding="sync"
          />
          <span className="dragon-plaque-content">
            <DragonScrollIcon size={16} className="dragon-plaque-icon" />
            <span className="dragon-plaque-label">{dict.cabinet.paytable}</span>
          </span>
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
