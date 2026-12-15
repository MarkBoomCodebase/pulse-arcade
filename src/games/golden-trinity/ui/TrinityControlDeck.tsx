import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits, getDictionary } from '../../../core/i18n';
import {
  BoltIcon,
  CrownIcon,
  FlameIcon,
  InfoIcon,
  MinusIcon,
  MuteIcon,
  PlusIcon,
  RepeatIcon,
  SpinIcon,
  StopIcon,
  VolumeIcon,
} from '../../aetherland/vfx';
import {
  TRINITY_BET_LEVELS,
  getAnteBetCost,
  getBuyTrinityPassCost,
} from '../math';

const AUTO_OPTIONS = [10, 30, 50, 100] as const;

export interface TrinityControlDeckProps {
  balance: number;
  bet: number;
  betIndex: number;
  winDisplay: number;
  anteBet: boolean;
  isSpinning: boolean;
  isFreeSpins: boolean;
  freeSpinsRemaining: number;
  turbo: boolean;
  isMuted: boolean;
  autoRemaining: number;
  locale: Locale;
  onBetDecrease: () => void;
  onBetIncrease: () => void;
  onSpinOrStop: () => void;
  onToggleTurbo: () => void;
  onToggleMute: () => void;
  onToggleAnte: () => void;
  onRequestBuyBonus: () => void;
  onSelectAuto: (rounds: number) => void;
  onCancelAuto: () => void;
  onOpenRules: () => void;
}

export function TrinityControlDeck({
  balance,
  bet,
  betIndex,
  winDisplay,
  anteBet,
  isSpinning,
  isFreeSpins,
  freeSpinsRemaining,
  turbo,
  isMuted,
  autoRemaining,
  locale,
  onBetDecrease,
  onBetIncrease,
  onSpinOrStop,
  onToggleTurbo,
  onToggleMute,
  onToggleAnte,
  onRequestBuyBonus,
  onSelectAuto,
  onCancelAuto,
  onOpenRules,
}: TrinityControlDeckProps) {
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
  const displayedStake = anteBet ? getAnteBetCost(bet) : bet;
  const buyCost = getBuyTrinityPassCost(bet);

  return (
    <div className="trinity-deck">
      <div className="trinity-deck-readouts">
        <div className="trinity-metric">
          <span className="trinity-metric-label">{dict.cabinet.balance}</span>
          <span className="trinity-metric-val" data-metric="balance">
            {formatCredits(balance, locale)}
          </span>
        </div>

        <div className="trinity-metric trinity-metric--center">
          <span className="trinity-metric-label">
            {anteBet ? dict.trinity.anteLabel : dict.cabinet.bet}
          </span>
          <div className="trinity-bet-stepper">
            <button
              type="button"
              className="trinity-step-btn"
              data-action="bet-decrease"
              onClick={onBetDecrease}
              disabled={controlsLocked || betIndex <= 0}
              aria-label="Decrease bet"
            >
              <MinusIcon size={12} />
            </button>
            <span className="trinity-metric-val" data-metric="bet">
              {formatCredits(displayedStake, locale)}
            </span>
            <button
              type="button"
              className="trinity-step-btn"
              data-action="bet-increase"
              onClick={onBetIncrease}
              disabled={controlsLocked || betIndex >= TRINITY_BET_LEVELS.length - 1}
              aria-label="Increase bet"
            >
              <PlusIcon size={12} />
            </button>
          </div>
        </div>

        <div className="trinity-metric trinity-metric--right">
          <span className="trinity-metric-label">{dict.cabinet.win}</span>
          <span className="trinity-metric-val trinity-metric-val--win" data-metric="win">
            {formatCredits(winDisplay, locale)}
          </span>
        </div>
      </div>

      <div className="trinity-deck-secondary">
        <button
          type="button"
          data-action="toggle-ante"
          aria-pressed={anteBet}
          disabled={controlsLocked}
          className={`trinity-feature-pill${anteBet ? ' is-ante-active' : ''}`}
          onClick={onToggleAnte}
        >
          <span className="trinity-pill-lead">
            <FlameIcon size={13} />
            <span>{dict.trinity.anteLabel}</span>
          </span>
          <span className="trinity-pill-cost">{formatCredits(getAnteBetCost(bet), locale)}</span>
        </button>

        <button
          type="button"
          data-action="open-buy-trinity"
          disabled={controlsLocked}
          className="trinity-feature-pill is-buy"
          onClick={onRequestBuyBonus}
        >
          <span className="trinity-pill-lead">
            <CrownIcon size={13} />
            <span>{dict.trinity.buyLabel}</span>
          </span>
          <span className="trinity-pill-cost">{formatCredits(buyCost, locale)}</span>
        </button>
      </div>

      <div className="trinity-deck-controls" ref={autoWrapRef}>
        <button
          type="button"
          data-action="open-rules"
          className="trinity-sub-btn"
          onClick={onOpenRules}
          aria-label={dict.trinity.rules.title}
        >
          <InfoIcon size={15} />
          <span>{dict.cabinet.paytable}</span>
        </button>

        <button
          type="button"
          data-action="toggle-turbo"
          className={`trinity-sub-btn${turbo ? ' is-active' : ''}`}
          onClick={onToggleTurbo}
          aria-pressed={turbo}
        >
          <BoltIcon size={15} />
          <span>{dict.cabinet.turbo}</span>
        </button>

        <button
          type="button"
          data-action="trinity-spin"
          className={`trinity-spin-btn${
            isFreeSpins ? ' is-freespins' : isSpinning ? ' is-spinning' : ''
          }`}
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
          data-action="toggle-auto"
          className={`trinity-sub-btn${autoRemaining > 0 || autoMenuOpen ? ' is-active' : ''}`}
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
          data-action="deck-toggle-mute"
          className={`trinity-sub-btn${!isMuted ? ' is-active' : ''}`}
          onClick={onToggleMute}
          aria-pressed={!isMuted}
          aria-label={isMuted ? dict.audio.unmuteAll : dict.audio.muteAll}
        >
          {isMuted ? <MuteIcon size={15} /> : <VolumeIcon size={15} />}
          <span>{dict.cueBar.audio}</span>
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
