import { useEffect, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits } from '../../../core/i18n';

export type MajorKoiWinTier = 'BIG' | 'MEGA' | 'EUPHORIA';

export interface KoiWinOverlayProps {
  tier: MajorKoiWinTier;
  amount: number;
  maxMultiplier: number;
  locale: Locale;
  onDismiss: () => void;
}

export function KoiWinOverlay({
  tier,
  amount,
  maxMultiplier,
  locale,
  onDismiss,
}: KoiWinOverlayProps) {
  const [shown, setShown] = useState(0);
  const isTh = locale === 'th';

  useEffect(() => {
    const start = performance.now();
    const duration = tier === 'EUPHORIA' ? 1600 : tier === 'MEGA' ? 1250 : 950;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(amount * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [amount, tier]);

  const title =
    tier === 'EUPHORIA'
      ? isTh
        ? 'EMPEROR FORTUNE'
        : 'EMPEROR FORTUNE'
      : tier === 'MEGA'
        ? isTh
          ? 'MEGA KOI WIN'
          : 'MEGA KOI WIN'
        : isTh
          ? 'BIG FORTUNE'
          : 'BIG FORTUNE';

  return (
    <div
      className={`koi-win-overlay koi-win-overlay--${tier.toLowerCase()}`}
      role="status"
      aria-live="assertive"
      onClick={onDismiss}
    >
      <div className="koi-win-card">
        <span className="koi-win-badge tnum">
          {maxMultiplier > 1 ? `CASCADE ×${maxMultiplier}` : '1,024 WAYS'}
        </span>
        <h2 className="koi-win-title">{title}</h2>
        <div className="koi-win-amount tnum">{formatCredits(shown)}</div>
        <span className="koi-win-hint">
          {isTh ? 'แตะเพื่อเล่นต่อ' : 'TAP TO CONTINUE'}
        </span>
      </div>
    </div>
  );
}
