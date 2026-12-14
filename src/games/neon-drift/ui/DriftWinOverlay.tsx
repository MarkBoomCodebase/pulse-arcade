import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits, getDictionary } from '../../../core/i18n';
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
import { driftAudio } from '../audio';
import type { DriftWinTier } from '../types';

export type MajorDriftWinTier = Exclude<DriftWinTier, 'NONE' | 'DRIFT_COMBO'>;

export interface DriftWinOverlayProps {
  tier: MajorDriftWinTier;
  amount: number;
  maxMultiplier: number;
  gearLabel: string;
  locale: Locale;
  onComplete: () => void;
}

const TIER_DURATION_MS: Record<MajorDriftWinTier, number> = {
  TURBO_WIN: 1400,
  SUPER_DRIFT: 2150,
  APEX_OVERDRIVE: 2950,
};

const TIER_HOLD_MS: Record<MajorDriftWinTier, number> = {
  TURBO_WIN: 1450,
  SUPER_DRIFT: 2050,
  APEX_OVERDRIVE: 2600,
};

const TIER_TO_FW: Record<MajorDriftWinTier, FireworksTier> = {
  TURBO_WIN: 'big',
  SUPER_DRIFT: 'mega',
  APEX_OVERDRIVE: 'euphoria',
};

export function DriftWinOverlay({
  tier,
  amount,
  maxMultiplier,
  gearLabel,
  locale,
  onComplete,
}: DriftWinOverlayProps) {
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

    if (tier === 'SUPER_DRIFT' || tier === 'APEX_OVERDRIVE') {
      timers.push(
        window.setTimeout(() => {
          fwRef.current?.launchSalvo(tier === 'APEX_OVERDRIVE' ? 'euphoria' : 'big');
        }, 900),
      );
    }
    if (tier === 'APEX_OVERDRIVE') {
      timers.push(
        window.setTimeout(() => {
          fwRef.current?.burstAt(0.5, 0.3, ['#FF4D1A', '#FFB830', '#00F0FF'], 'crown');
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
      tickIntervalMs: 52,
      onUpdate: (val) => setDisplayValue(val),
      onTick: (progress) => {
        driftAudio.playCoinTick(0.9 + progress * 0.65);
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

  const tierTitle = dict.drift.winTiers[tier];
  const accentColor =
    tier === 'APEX_OVERDRIVE'
      ? '#FFB830'
      : tier === 'SUPER_DRIFT'
        ? '#00F0FF'
        : '#FF4D1A';

  return (
    <div
      className={`drift-win-overlay drift-win-overlay--${tier}`}
      role="button"
      tabIndex={0}
      aria-label={`${tierTitle} ${formatCredits(amount, locale)}`}
      onClick={handleInteract}
    >
      <FireworksCanvas
        ref={fwRef}
        ambientMode={false}
        intensity={tier === 'APEX_OVERDRIVE' ? 1.45 : tier === 'SUPER_DRIFT' ? 1.2 : 1.0}
      />

      <div className="win-shockwave" aria-hidden="true" />

      {/* Rotating motorsport checkered-tachometer starburst crest */}
      <svg
        className="win-medallion-bg"
        viewBox="0 0 240 240"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="120" cy="120" r="108" stroke={accentColor} strokeWidth="2" strokeDasharray="10 6" />
        <circle cx="120" cy="120" r="88" stroke="#00F0FF" strokeWidth="1.2" strokeOpacity="0.65" />
        {[0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320, 340].map((deg) => (
          <line
            key={deg}
            x1="120"
            y1="14"
            x2="120"
            y2={deg % 60 === 0 ? '44' : '30'}
            stroke={deg % 60 === 0 ? '#FFB830' : accentColor}
            strokeWidth={deg % 60 === 0 ? '2.8' : '1.4'}
            strokeLinecap="round"
            transform={`rotate(${deg} 120 120)`}
          />
        ))}
      </svg>

      <div className="win-overlay-content">
        <div style={{ color: accentColor }}>
          {tier === 'APEX_OVERDRIVE' ? (
            <SparklesIcon size={44} />
          ) : tier === 'SUPER_DRIFT' ? (
            <TrophyIcon size={40} />
          ) : (
            <FlameIcon size={40} />
          )}
        </div>

        <div className="drift-win-tier-title">{tierTitle}</div>
        <div className="win-amount">{formatCredits(displayValue, locale)}</div>

        <div className="win-meta-pill">
          {gearLabel} / x{maxMultiplier}
        </div>

        <div className="win-skip-hint">
          {isDoneCounting ? dict.winTiers.tapToContinue : dict.winTiers.tapToSkip}
        </div>
      </div>
    </div>
  );
}
