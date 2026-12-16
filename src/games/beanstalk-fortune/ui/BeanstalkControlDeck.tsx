import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits } from '../../../core/i18n';
import { BET_LEVELS, type HoldAndWinState } from '../math';
import {
  StorybookAutoCycleIcon,
  StorybookBoltLeafIcon,
  StorybookBookIcon,
  StorybookCrownPassIcon,
  StorybookMinusIcon,
  StorybookPlusIcon,
  StorybookSpinIcon,
  StorybookStopIcon,
} from './BeanstalkIcons';

const AUTO_OPTIONS = [10, 30, 50, 100] as const;

export interface BeanstalkControlDeckProps {
  balance: number;
  bet: number;
  betIndex: number;
  winDisplay: number;
  isBusy: boolean;
  turbo: boolean;
  autoRemaining: number;
  holdState: HoldAndWinState | null;
  autoBonus: boolean;
  locale: Locale;
  onBetDecrease: () => void;
  onBetIncrease: () => void;
  onBaseSpinOrStop: () => void;
  onManualHoldSpin: () => void;
  onToggleAutoBonus: () => void;
  onToggleTurbo: () => void;
  onSelectAuto: (rounds: number) => void;
  onCancelAuto: () => void;
  onOpenBuyPass: () => void;
  onOpenPaytable: () => void;
}

export function BeanstalkControlDeck({
  balance,
  bet,
  betIndex,
  winDisplay,
  isBusy,
  turbo,
  autoRemaining,
  holdState,
  autoBonus,
  locale,
  onBetDecrease,
  onBetIncrease,
  onBaseSpinOrStop,
  onManualHoldSpin,
  onToggleAutoBonus,
  onToggleTurbo,
  onSelectAuto,
  onCancelAuto,
  onOpenBuyPass,
  onOpenPaytable,
}: BeanstalkControlDeckProps) {
  const isTh = locale === 'th';
  const [autoMenuOpen, setAutoMenuOpen] = useState(false);
  const autoWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!autoMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (autoWrapRef.current && !autoWrapRef.current.contains(e.target as Node)) {
        setAutoMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAutoMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [autoMenuOpen]);

  const inHoldBonus = Boolean(holdState?.active);
  const controlsLocked = isBusy || inHoldBonus || autoRemaining > 0;
  const showStop = !inHoldBonus && (isBusy || autoRemaining > 0);
  const bonusLiveCredits = holdState
    ? Math.round(holdState.totalBonusMult * holdState.bet * 100) / 100
    : winDisplay;

  return (
    <section
      className={`bs-deck${inHoldBonus ? ' is-hold-mode' : ''}`}
      aria-label={isTh ? 'แผงควบคุมเกม' : 'Game controls'}
    >
      {/* Active Manual Hold & Win HUD Bar (shown during Hold & Win bonus!) */}
      {inHoldBonus && holdState && (
        <div className="bs-hold-hud">
          <div className="bs-hold-stats-row">
            <div className={`bs-hold-pill bs-hold-pill--respins${holdState.respinsLeft === 1 ? ' is-final' : ''}`}>
              <span className="bs-hold-pill-label">
                {isTh ? 'รีสปินคงเหลือ' : 'RESPIN LEFT'}
              </span>
              <strong className="bs-hold-pill-val tnum">
                {holdState.respinsLeft} / {holdState.maxRespins}
              </strong>
            </div>

            <div className={`bs-hold-pill bs-hold-pill--locked${holdState.lockedCount >= 12 ? ' is-near' : ''}`}>
              <span className="bs-hold-pill-label">
                {isTh ? 'เหรียญที่ล็อก' : 'LOCKED'}
              </span>
              <strong className="bs-hold-pill-val tnum">
                {holdState.lockedCount} / 15
              </strong>
            </div>

            <div className="bs-hold-pill bs-hold-pill--win">
              <span className="bs-hold-pill-label">
                {isTh ? 'รางวัลสะสม' : 'BONUS WIN'}
              </span>
              <strong className="bs-hold-pill-val tnum">
                {formatCredits(bonusLiveCredits, locale)}
              </strong>
            </div>
          </div>

          <div className="bs-hold-powers-row">
            {holdState.activePots.includes('gold') && (
              <span className="bs-power-chip is-gold">
                {isTh ? '⚡ บูสต์เหรียญ ×2/×3' : '⚡ ×2 BOOST'}
              </span>
            )}
            {holdState.activePots.includes('emerald') && (
              <span className="bs-power-chip is-emerald">
                {isTh ? '🍀 รีเซ็ต 4 รีสปิน' : '🍀 4 RESPINS'}
              </span>
            )}
            {holdState.activePots.includes('crimson') && (
              <span className="bs-power-chip is-crimson">
                {isTh ? '👑 ดูดเหรียญ + กงล้อ' : '👑 COLLECT + WHEEL'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Flat Carved-Oak Balance / Bet / Win Telemetry Row (Zero Nested Cards!) */}
      {!inHoldBonus && (
        <div className="bs-readouts">
          <div className="bs-metric">
            <span className="bs-metric-label">{isTh ? 'เครดิต' : 'BALANCE'}</span>
            <span className="bs-metric-val tnum">{formatCredits(balance, locale)}</span>
          </div>

          <div className="bs-metric bs-metric--center">
            <span className="bs-metric-label">{isTh ? 'เดิมพัน' : 'BET'}</span>
            <div className="bs-bet-stepper">
              <button
                type="button"
                className="bs-step-btn"
                onClick={onBetDecrease}
                disabled={controlsLocked || betIndex <= 0}
                aria-label={isTh ? 'ลดเดิมพัน' : 'Decrease bet'}
              >
                <StorybookMinusIcon size={13} />
              </button>
              <span className="bs-metric-val tnum">{formatCredits(bet, locale)}</span>
              <button
                type="button"
                className="bs-step-btn"
                onClick={onBetIncrease}
                disabled={controlsLocked || betIndex >= BET_LEVELS.length - 1}
                aria-label={isTh ? 'เพิ่มเดิมพัน' : 'Increase bet'}
              >
                <StorybookPlusIcon size={13} />
              </button>
            </div>
          </div>

          <div className="bs-metric bs-metric--right">
            <span className="bs-metric-label">{isTh ? 'รางวัลล่าสุด' : 'WIN'}</span>
            <span className="bs-metric-val bs-metric-val--win tnum">
              {formatCredits(winDisplay, locale)}
            </span>
          </div>
        </div>
      )}

      {/* Bespoke 2D/2.5D Storybook Control Row */}
      <div className="bs-controls-row" ref={autoWrapRef}>
        {inHoldBonus && holdState ? (
          <>
            <button
              type="button"
              className={`bs-plank-btn bs-plank-btn--hold-auto${autoBonus ? ' is-active' : ''}`}
              onClick={onToggleAutoBonus}
              aria-pressed={autoBonus}
            >
              <img
                src="/assets/beanstalk-fortune/ui-btn-plank.png"
                alt=""
                className="bs-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="bs-btn-inner">
                <StorybookAutoCycleIcon size={16} />
                <span>{autoBonus ? (isTh ? 'ออโต้: เปิด' : 'AUTO: ON') : isTh ? 'ออโต้: ปิด' : 'AUTO: OFF'}</span>
              </span>
            </button>

            <button
              type="button"
              className={`bs-spin-btn is-hold-manual${isBusy ? ' is-spinning' : ''}${
                holdState.respinsLeft === 1 ? ' is-final-life' : ''
              }`}
              onClick={onManualHoldSpin}
              disabled={holdState.pendingWheelSpins > 0}
              aria-label={isTh ? 'กดหมุนลุ้นรีสปิน' : 'Tap to spin respin'}
            >
              <img
                src="/assets/beanstalk-fortune/ui-spin-wood.png"
                alt=""
                className="bs-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="bs-spin-inner">
                <StorybookSpinIcon size={22} className={isBusy ? 'bs-spin-glyph-rot' : undefined} />
                <span className="bs-spin-word">
                  {isBusy
                    ? isTh
                      ? 'ลุ้น!'
                      : 'GO!'
                    : isTh
                      ? 'กดหมุนลุ้น!'
                      : 'SPIN!'}
                </span>
              </span>
              <span className="bs-spin-badge tnum" aria-hidden="true">
                {holdState.respinsLeft}/{holdState.maxRespins}
              </span>
            </button>

            <button
              type="button"
              className="bs-plank-btn"
              onClick={onOpenPaytable}
              aria-label={isTh ? 'กติกาและตารางจ่าย' : 'Paytable & Info'}
            >
              <img
                src="/assets/beanstalk-fortune/ui-btn-plank.png"
                alt=""
                className="bs-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="bs-btn-inner">
                <StorybookBookIcon size={16} />
                <span>{isTh ? 'กติกา' : 'INFO'}</span>
              </span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="bs-buy-btn"
              onClick={onOpenBuyPass}
              disabled={controlsLocked}
              aria-label={isTh ? 'ซื้อโบนัส Hold & Win' : 'Buy Bonus Pass'}
            >
              <img
                src="/assets/beanstalk-fortune/ui-btn-buy.png"
                alt=""
                className="bs-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="bs-btn-inner">
                <StorybookCrownPassIcon size={16} />
                <span>{isTh ? 'ซื้อโบนัส' : 'BUY PASS'}</span>
              </span>
            </button>

            <button
              type="button"
              className={`bs-plank-btn${turbo ? ' is-active' : ''}`}
              onClick={onToggleTurbo}
              aria-pressed={turbo}
            >
              <img
                src="/assets/beanstalk-fortune/ui-btn-plank.png"
                alt=""
                className="bs-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="bs-btn-inner">
                <StorybookBoltLeafIcon size={16} />
                <span>{isTh ? 'เทอร์โบ' : 'TURBO'}</span>
              </span>
            </button>

            <button
              type="button"
              className={`bs-spin-btn${isBusy ? ' is-spinning' : ''}`}
              onClick={onBaseSpinOrStop}
              aria-label={showStop ? (isTh ? 'หยุดหมุน' : 'Stop') : isTh ? 'หมุน' : 'Spin'}
            >
              <img
                src="/assets/beanstalk-fortune/ui-spin-wood.png"
                alt=""
                className="bs-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="bs-spin-inner">
                {showStop ? (
                  <StorybookStopIcon size={20} />
                ) : (
                  <StorybookSpinIcon size={24} />
                )}
                <span className="bs-spin-word">
                  {showStop ? (isTh ? 'หยุด' : 'STOP') : isTh ? 'หมุน' : 'SPIN'}
                </span>
              </span>
              {autoRemaining > 0 && (
                <span className="bs-spin-badge tnum" aria-label={`${autoRemaining} auto spins left`}>
                  {autoRemaining}
                </span>
              )}
            </button>

            <button
              type="button"
              className={`bs-plank-btn${autoRemaining > 0 || autoMenuOpen ? ' is-active' : ''}`}
              onClick={() => {
                if (autoRemaining > 0) {
                  onCancelAuto();
                  setAutoMenuOpen(false);
                } else {
                  setAutoMenuOpen((prev) => !prev);
                }
              }}
              aria-expanded={autoMenuOpen}
            >
              <img
                src="/assets/beanstalk-fortune/ui-btn-plank.png"
                alt=""
                className="bs-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="bs-btn-inner">
                <StorybookAutoCycleIcon size={16} />
                <span>
                  {autoRemaining > 0
                    ? isTh
                      ? 'หยุด'
                      : 'STOP'
                    : isTh
                      ? 'ออโต้'
                      : 'AUTO'}
                </span>
              </span>
            </button>

            <button
              type="button"
              className="bs-plank-btn"
              onClick={onOpenPaytable}
              aria-label={isTh ? 'กติกาและตารางจ่าย' : 'Paytable & Info'}
            >
              <img
                src="/assets/beanstalk-fortune/ui-btn-plank.png"
                alt=""
                className="bs-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="bs-btn-inner">
                <StorybookBookIcon size={16} />
                <span>{isTh ? 'กติกา' : 'INFO'}</span>
              </span>
            </button>
          </>
        )}

        {autoMenuOpen && !inHoldBonus && (
          <div
            className="bs-auto-menu"
            role="region"
            aria-label={isTh ? 'เลือกรอบหมุนอัตโนมัติ' : 'Auto spin rounds'}
          >
            <span className="bs-auto-title">
              {isTh ? 'หมุนอัตโนมัติ' : 'AUTO SPINS'}
            </span>
            <div className="bs-auto-grid">
              {AUTO_OPTIONS.map((rounds) => (
                <button
                  key={rounds}
                  type="button"
                  className="bs-auto-opt-btn tnum"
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
    </section>
  );
}
