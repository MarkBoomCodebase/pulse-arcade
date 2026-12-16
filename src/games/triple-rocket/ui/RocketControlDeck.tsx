import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits } from '../../../core/i18n';
import { BET_LEVELS, type HoldAndWinState } from '../math';
import {
  ImperialAutoIcon,
  ImperialMinusIcon,
  ImperialPlusIcon,
  ImperialRocketPassIcon,
  ImperialScrollIcon,
  ImperialSpinIcon,
  ImperialStopIcon,
  ImperialTurboIcon,
} from './RocketIcons';

const AUTO_OPTIONS = [10, 30, 50, 100] as const;

export interface RocketControlDeckProps {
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

export function RocketControlDeck({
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
}: RocketControlDeckProps) {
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
      className={`tr-deck${inHoldBonus ? ' is-hold-mode' : ''}`}
      aria-label={isTh ? 'แผงควบคุมเกม' : 'Game controls'}
    >
      {/* Active Manual Hold & Win Pyro HUD Bar */}
      {inHoldBonus && holdState && (
        <div className="tr-hold-hud">
          <div className="tr-hold-stats-row">
            <div className={`tr-hold-pill tr-hold-pill--respins${holdState.respinsLeft === 1 ? ' is-final' : ''}`}>
              <span className="tr-hold-pill-label">
                {isTh ? 'รีสปินคงเหลือ' : 'RESPIN LEFT'}
              </span>
              <strong className="tr-hold-pill-val tnum">
                {holdState.respinsLeft} / {holdState.maxRespins}
              </strong>
            </div>

            <div className={`tr-hold-pill tr-hold-pill--locked${holdState.lockedCount >= 12 ? ' is-near' : ''}`}>
              <span className="tr-hold-pill-label">
                {isTh ? 'เหรียญที่ล็อก' : 'LOCKED'}
              </span>
              <strong className="tr-hold-pill-val tnum">
                {holdState.lockedCount} / 15
              </strong>
            </div>

            <div className="tr-hold-pill tr-hold-pill--win">
              <span className="tr-hold-pill-label">
                {isTh ? 'รางวัลสะสม' : 'BONUS WIN'}
              </span>
              <strong className="tr-hold-pill-val tnum">
                {formatCredits(bonusLiveCredits, locale)}
              </strong>
            </div>
          </div>

          <div className="tr-hold-powers-row">
            {holdState.activeRockets.includes('purple') && (
              <span className="tr-power-chip is-ultra">
                {isTh ? '⚡ ULTRA SPINS ×2/×3' : '⚡ ULTRA SPINS ×2/×3'}
              </span>
            )}
            {holdState.activeRockets.includes('red') && (
              <span className="tr-power-chip is-double">
                {isTh ? '🔥 DOUBLE UP + กงล้อ' : '🔥 DOUBLE UP + WHEEL'}
              </span>
            )}
            {holdState.activeRockets.includes('green') && (
              <span className="tr-power-chip is-extra">
                {isTh ? '🍀 EXTRA 4 รีสปิน' : '🍀 EXTRA 4 RESPINS'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Flat Imperial Obsidian-Gold Balance / Bet / Win Telemetry Strip (Zero Nested Cards!) */}
      {!inHoldBonus && (
        <div className="tr-readouts">
          <div className="tr-metric">
            <span className="tr-metric-label">{isTh ? 'เครดิต' : 'BALANCE'}</span>
            <span className="tr-metric-val tnum">{formatCredits(balance, locale)}</span>
          </div>

          <div className="tr-metric tr-metric--center">
            <span className="tr-metric-label">{isTh ? 'เดิมพัน' : 'BET'}</span>
            <div className="tr-bet-stepper">
              <button
                type="button"
                className="tr-step-btn"
                onClick={onBetDecrease}
                disabled={controlsLocked || betIndex <= 0}
                aria-label={isTh ? 'ลดเดิมพัน' : 'Decrease bet'}
              >
                <ImperialMinusIcon size={13} />
              </button>
              <span className="tr-metric-val tnum">{formatCredits(bet, locale)}</span>
              <button
                type="button"
                className="tr-step-btn"
                onClick={onBetIncrease}
                disabled={controlsLocked || betIndex >= BET_LEVELS.length - 1}
                aria-label={isTh ? 'เพิ่มเดิมพัน' : 'Increase bet'}
              >
                <ImperialPlusIcon size={13} />
              </button>
            </div>
          </div>

          <div className="tr-metric tr-metric--right">
            <span className="tr-metric-label">{isTh ? 'รางวัลล่าสุด' : 'WIN'}</span>
            <span className="tr-metric-val tr-metric-val--win tnum">
              {formatCredits(winDisplay, locale)}
            </span>
          </div>
        </div>
      )}

      {/* Bespoke Magnific 3D Obsidian-Gold & Crimson Rocket Control Row */}
      <div className="tr-controls-row" ref={autoWrapRef}>
        {inHoldBonus && holdState ? (
          <>
            <button
              type="button"
              className={`tr-metal-btn tr-metal-btn--hold-auto${autoBonus ? ' is-active' : ''}`}
              onClick={onToggleAutoBonus}
              aria-pressed={autoBonus}
            >
              <img
                src="/assets/triple-rocket/ui-btn-metal.png"
                alt=""
                className="tr-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="tr-btn-inner">
                <ImperialAutoIcon size={16} />
                <span>
                  {autoBonus
                    ? isTh
                      ? 'ออโต้: เปิด'
                      : 'AUTO: ON'
                    : isTh
                      ? 'ออโต้: ปิด'
                      : 'AUTO: OFF'}
                </span>
              </span>
            </button>

            <button
              type="button"
              className={`tr-spin-btn is-hold-manual${isBusy ? ' is-spinning' : ''}${
                holdState.respinsLeft === 1 ? ' is-final-life' : ''
              }`}
              onClick={onManualHoldSpin}
              disabled={holdState.pendingWheelSpins > 0}
              aria-label={isTh ? 'กดหมุนลุ้นรีสปิน' : 'Tap to spin respin'}
            >
              <img
                src="/assets/triple-rocket/ui-spin-rocket.png"
                alt=""
                className="tr-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="tr-spin-inner">
                <ImperialSpinIcon size={22} className={isBusy ? 'tr-spin-glyph-rot' : undefined} />
                <span className="tr-spin-word">
                  {isBusy
                    ? isTh
                      ? 'ลุ้น!'
                      : 'GO!'
                    : isTh
                      ? 'กดหมุนลุ้น!'
                      : 'SPIN!'}
                </span>
              </span>
              <span className="tr-spin-badge tnum" aria-hidden="true">
                {holdState.respinsLeft}/{holdState.maxRespins}
              </span>
            </button>

            <button
              type="button"
              className="tr-metal-btn"
              onClick={onOpenPaytable}
              aria-label={isTh ? 'กติกาและตารางจ่าย' : 'Paytable & Info'}
            >
              <img
                src="/assets/triple-rocket/ui-btn-metal.png"
                alt=""
                className="tr-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="tr-btn-inner">
                <ImperialScrollIcon size={16} />
                <span>{isTh ? 'กติกา' : 'INFO'}</span>
              </span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="tr-buy-btn"
              onClick={onOpenBuyPass}
              disabled={controlsLocked}
              aria-label={isTh ? 'ซื้อโบนัส TRIPLE POP' : 'Buy Bonus Pass'}
            >
              <img
                src="/assets/triple-rocket/ui-btn-buy.png"
                alt=""
                className="tr-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="tr-btn-inner">
                <ImperialRocketPassIcon size={16} />
                <span>{isTh ? 'ซื้อโบนัส' : 'BUY PASS'}</span>
              </span>
            </button>

            <button
              type="button"
              className={`tr-metal-btn${turbo ? ' is-active' : ''}`}
              onClick={onToggleTurbo}
              aria-pressed={turbo}
            >
              <img
                src="/assets/triple-rocket/ui-btn-metal.png"
                alt=""
                className="tr-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="tr-btn-inner">
                <ImperialTurboIcon size={16} />
                <span>{isTh ? 'เทอร์โบ' : 'TURBO'}</span>
              </span>
            </button>

            <button
              type="button"
              className={`tr-spin-btn${isBusy ? ' is-spinning' : ''}${
                autoRemaining > 0 ? ' is-auto' : ''
              }`}
              onClick={onBaseSpinOrStop}
              aria-label={showStop ? (isTh ? 'หยุดหมุน' : 'Stop spin') : isTh ? 'หมุนสล็อต' : 'Spin'}
            >
              <img
                src="/assets/triple-rocket/ui-spin-rocket.png"
                alt=""
                className="tr-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="tr-spin-inner">
                {showStop ? (
                  <>
                    <ImperialStopIcon size={22} />
                    <span className="tr-spin-word">
                      {autoRemaining > 0 ? autoRemaining : isTh ? 'หยุด' : 'STOP'}
                    </span>
                  </>
                ) : (
                  <>
                    <ImperialSpinIcon size={25} />
                    <span className="tr-spin-word">{isTh ? 'หมุน' : 'SPIN'}</span>
                  </>
                )}
              </span>
            </button>

            <button
              type="button"
              className={`tr-metal-btn${autoRemaining > 0 ? ' is-active' : ''}`}
              onClick={() => {
                if (autoRemaining > 0) {
                  onCancelAuto();
                } else {
                  setAutoMenuOpen((v) => !v);
                }
              }}
              aria-expanded={autoMenuOpen}
            >
              <img
                src="/assets/triple-rocket/ui-btn-metal.png"
                alt=""
                className="tr-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="tr-btn-inner">
                <ImperialAutoIcon size={16} />
                <span>
                  {autoRemaining > 0 ? `${autoRemaining}` : isTh ? 'ออโต้' : 'AUTO'}
                </span>
              </span>
            </button>

            <button
              type="button"
              className="tr-metal-btn"
              onClick={onOpenPaytable}
              aria-label={isTh ? 'กติกาและตารางจ่าย' : 'Paytable & Info'}
            >
              <img
                src="/assets/triple-rocket/ui-btn-metal.png"
                alt=""
                className="tr-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="tr-btn-inner">
                <ImperialScrollIcon size={16} />
                <span>{isTh ? 'ตารางจ่าย' : 'INFO'}</span>
              </span>
            </button>

            {autoMenuOpen && (
              <div
                className="tr-auto-menu"
                role="menu"
                aria-label={isTh ? 'จำนวนรอบออโต้' : 'Auto-spin rounds'}
              >
                <span className="tr-auto-title">
                  {isTh ? 'เลือกจำนวนรอบออโต้' : 'AUTO-SPIN ROUNDS'}
                </span>
                <div className="tr-auto-grid">
                  {AUTO_OPTIONS.map((rounds) => (
                    <button
                      key={rounds}
                      type="button"
                      role="menuitem"
                      className="tr-auto-opt-btn tnum"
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
          </>
        )}
      </div>
    </section>
  );
}
