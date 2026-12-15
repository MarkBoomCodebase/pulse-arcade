import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits, getDictionary } from '../../../core/i18n';
import {
  CrownIcon,
  FireworksCanvas,
  animateCountUp,
  type CountUpController,
  type FireworksCanvasHandle,
  type FireworksTier,
} from '../../aetherland/vfx';

export type MajorTrinityWinTier = 'BIG' | 'MEGA' | 'EUPHORIA';

export interface TrinityWinOverlayProps {
  tier: MajorTrinityWinTier;
  amount: number;
  subtitle?: string | null;
  locale: Locale;
  onTick?: (progress: number) => void;
  onComplete: () => void;
}

const TIER_TO_FW: Record<MajorTrinityWinTier, FireworksTier> = {
  BIG: 'big',
  MEGA: 'mega',
  EUPHORIA: 'euphoria',
};

export function TrinityWinOverlay({
  tier,
  amount,
  subtitle,
  locale,
  onTick,
  onComplete,
}: TrinityWinOverlayProps) {
  const dict = getDictionary(locale);
  const [shownAmount, setShownAmount] = useState(0);
  const [settled, setSettled] = useState(false);
  const fwRef = useRef<FireworksCanvasHandle | null>(null);
  const ctrlRef = useRef<CountUpController | null>(null);
  const autoCloseRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;

  useEffect(() => {
    const durationMs = tier === 'EUPHORIA' ? 2800 : tier === 'MEGA' ? 2100 : 1400;
    fwRef.current?.launchSalvo(TIER_TO_FW[tier]);
    const extraTimer =
      tier === 'EUPHORIA'
        ? window.setTimeout(() => {
            fwRef.current?.launchSalvo('euphoria');
          }, 1100)
        : null;

    setSettled(false);
    const ctrl = animateCountUp({
      from: 0,
      to: amount,
      durationMs,
      tickIntervalMs: 55,
      onUpdate: (v) => setShownAmount(v),
      onTick: (progress) => onTickRef.current?.(progress),
      onComplete: (finalVal) => {
        setShownAmount(finalVal);
        setSettled(true);
        autoCloseRef.current = window.setTimeout(() => {
          onCompleteRef.current();
        }, 1200);
      },
    });
    ctrlRef.current = ctrl;

    return () => {
      ctrl.cancel();
      if (extraTimer !== null) window.clearTimeout(extraTimer);
      if (autoCloseRef.current !== null) {
        window.clearTimeout(autoCloseRef.current);
      }
    };
  }, [amount, tier]);

  const handleTap = () => {
    if (ctrlRef.current?.isRunning()) {
      ctrlRef.current.skip();
      return;
    }
    if (autoCloseRef.current !== null) {
      window.clearTimeout(autoCloseRef.current);
      autoCloseRef.current = null;
    }
    onCompleteRef.current();
  };

  return (
    <div
      className={`trinity-win-overlay trinity-win-overlay--${tier}`}
      role="button"
      tabIndex={0}
      aria-label={dict.trinity.winTiers[tier]}
      onClick={handleTap}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
          e.preventDefault();
          handleTap();
        }
      }}
    >
      <div className="trinity-win-fw">
        <FireworksCanvas ref={fwRef} />
      </div>

      <div className="trinity-win-card">
        <CrownIcon size={34} />
        <h2 className="trinity-win-title">{dict.trinity.winTiers[tier]}</h2>
        {subtitle && <p className="trinity-win-sub">{subtitle}</p>}
        <div className="trinity-win-amount">{formatCredits(shownAmount, locale)}</div>
        <span className="trinity-win-hint">
          {settled ? dict.winTiers.tapToContinue : dict.winTiers.tapToSkip}
        </span>
      </div>
    </div>
  );
}
