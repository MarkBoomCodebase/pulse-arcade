import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits, getDictionary } from '../../../core/i18n';
import type { WinTier } from '../../aetherland/types';
import {
  animateCountUp,
  FireworksCanvas,
  FlameIcon,
  SparklesIcon,
  TrophyIcon,
  type CountUpController,
  type FireworksCanvasHandle,
  type FireworksTier,
} from '../../aetherland/vfx';
import { dragonAudio } from '../audio';

export type MajorDragonWinTier = Exclude<WinTier, 'NONE' | 'COMBO'>;

export interface DragonWinOverlayProps {
  tier: MajorDragonWinTier;
  amount: number;
  maxMultiplier: number;
  locale: Locale;
  onComplete: () => void;
}

const TIER_DURATION_MS: Record<MajorDragonWinTier, number> = {
  BIG: 1400,
  MEGA: 2150,
  EUPHORIA: 2950,
};

const TIER_HOLD_MS: Record<MajorDragonWinTier, number> = {
  BIG: 1450,
  MEGA: 2050,
  EUPHORIA: 2600,
};

const TIER_TO_FW: Record<MajorDragonWinTier, FireworksTier> = {
  BIG: 'big',
  MEGA: 'mega',
  EUPHORIA: 'euphoria',
};

export function DragonWinOverlay({
  tier,
  amount,
  maxMultiplier,
  locale,
  onComplete,
}: DragonWinOverlayProps) {
  const dict = getDictionary(locale);
  const [displayValue, setDisplayValue] = useState(0);
  const [isDoneCounting, setIsDoneCounting] = useState(false);
  const controllerRef = useRef<CountUpController | null>(null);
  const fwRef = useRef<FireworksCanvasHandle | null>(null);
  const dismissTimerRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    fwRef.current?.launchSalvo(TIER_TO_FW[tier]);
    const timers: number[] = [];

    if (tier === 'MEGA' || tier === 'EUPHORIA') {
      timers.push(
        window.setTimeout(() => {
          fwRef.current?.launchSalvo(tier === 'EUPHORIA' ? 'euphoria' : 'big');
        }, 900),
      );
    }
    if (tier === 'EUPHORIA') {
      timers.push(
        window.setTimeout(() => {
          fwRef.current?.burstAt(0.5, 0.3, ['#FFB830', '#E63946', '#00F0FF'], 'willow');
          fwRef.current?.launchSalvo('euphoria');
        }, 1800),
      );
    }

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [tier]);

  useEffect(() => {
    setIsDoneCounting(false);
    const ctrl = animateCountUp({
      from: 0,
      to: amount,
      durationMs: TIER_DURATION_MS[tier],
      tickIntervalMs: 55,
      onUpdate: (val) => setDisplayValue(val),
      onTick: (progress) => {
        dragonAudio.playCoinTick(0.88 + progress * 0.65);
      },
      onComplete: (finalVal) => {
        setDisplayValue(finalVal);
        setIsDoneCounting(true);
        dismissTimerRef.current = window.setTimeout(() => {
          onCompleteRef.current();
        }, TIER_HOLD_MS[tier]);
      },
    });
    controllerRef.current = ctrl;

    return () => {
      ctrl.cancel();
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
      }
    };
  }, [amount, tier]);

  const handleInteract = () => {
    if (controllerRef.current?.isRunning()) {
      controllerRef.current.skip();
      return;
    }
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    onCompleteRef.current();
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        handleInteract();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const tierTitle = dict.dragon.winTiers[tier];
  const accentStroke =
    tier === 'EUPHORIA' ? '#FF5A67' : tier === 'MEGA' ? '#00F0FF' : '#FFB830';

  return (
    <div
      className={`dragon-win-overlay dragon-win-overlay--${tier}`}
      role="button"
      tabIndex={0}
      aria-label={`${tierTitle} ${formatCredits(amount, locale)}`}
      onClick={handleInteract}
    >
      <FireworksCanvas
        ref={fwRef}
        ambientMode={false}
        intensity={tier === 'EUPHORIA' ? 1.45 : tier === 'MEGA' ? 1.2 : 1.0}
      />

      <div className="win-shockwave" aria-hidden="true" />

      {/* Rotating Imperial Temple Gong Crest */}
      <svg
        className="win-medallion-bg"
        viewBox="0 0 240 240"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="120" cy="120" r="108" stroke="#FFB830" strokeWidth="1.8" strokeDasharray="8 6" />
        <circle cx="120" cy="120" r="84" stroke={accentStroke} strokeWidth="1.4" strokeOpacity="0.75" />
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
          <line
            key={deg}
            x1="120"
            y1="14"
            x2="120"
            y2="46"
            stroke={deg % 60 === 0 ? '#FFB830' : accentStroke}
            strokeWidth={deg % 60 === 0 ? '2.6' : '1.4'}
            strokeLinecap="round"
            transform={`rotate(${deg} 120 120)`}
          />
        ))}
      </svg>

      <div className="win-overlay-content">
        <div style={{ color: accentStroke }}>
          {tier === 'EUPHORIA' ? (
            <SparklesIcon size={44} />
          ) : tier === 'MEGA' ? (
            <FlameIcon size={42} />
          ) : (
            <TrophyIcon size={40} />
          )}
        </div>

        <div className="dragon-win-title">{tierTitle}</div>
        <div className="win-amount">{formatCredits(displayValue, locale)}</div>

        {maxMultiplier > 1 && (
          <div className="win-meta-pill">
            {dict.cabinet.dropMultiplier} x{maxMultiplier}
          </div>
        )}

        <div className="win-skip-hint">
          {isDoneCounting ? dict.winTiers.tapToContinue : dict.winTiers.tapToSkip}
        </div>
      </div>
    </div>
  );
}
