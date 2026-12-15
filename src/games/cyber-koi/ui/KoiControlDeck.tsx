import { formatCredits } from '../../../core/i18n';
import type { Locale } from '../../../core/contracts';
import {
  KOI_BUY_FEATURE_MULTIPLIER,
  getKoiBuyFeatureCost,
  getKoiEffectiveBet,
} from '../math';
import { BoltIcon, InfoIcon, MinusIcon, PlusIcon, RepeatIcon, SparklesIcon } from '../../aetherland/vfx';

export interface KoiControlDeckProps {
  locale: Locale;
  balance: number;
  bet: number;
  anteBet: boolean;
  winDisplay: number;
  isSpinning: boolean;
  isFreeSpins: boolean;
  freeSpinsRemaining: number;
  turbo: boolean;
  autoRemaining: number;
  canDecBet: boolean;
  canIncBet: boolean;
  onDecBet: () => void;
  onIncBet: () => void;
  onToggleAnteBet: () => void;
  onOpenBuyFeature: () => void;
  onOpenPaytable: () => void;
  onToggleTurbo: () => void;
  onCycleAuto: () => void;
  onSpinOrStop: () => void;
  onTopUp: () => void;
}

export function KoiControlDeck({
  locale,
  balance,
  bet,
  anteBet,
  winDisplay,
  isSpinning,
  isFreeSpins,
  freeSpinsRemaining,
  turbo,
  autoRemaining,
  canDecBet,
  canIncBet,
  onDecBet,
  onIncBet,
  onToggleAnteBet,
  onOpenBuyFeature,
  onOpenPaytable,
  onToggleTurbo,
  onCycleAuto,
  onSpinOrStop,
  onTopUp,
}: KoiControlDeckProps) {
  const isTh = locale === 'th';
  const effectiveBet = getKoiEffectiveBet(bet, anteBet && !isFreeSpins);
  const buyCost = getKoiBuyFeatureCost(bet);

  return (
    <section className="koi-deck" aria-label={isTh ? 'แผงควบคุมเกม' : 'Game controls'}>
      {/* Feature Action Strip: Ante Bet (+25% 2x Scatter) + Lotus Pass Buy Feature + Paytable */}
      <div className="koi-feature-strip">
        <button
          type="button"
          className={`koi-ante-btn${anteBet ? ' is-active' : ''}`}
          disabled={isSpinning || isFreeSpins}
          onClick={onToggleAnteBet}
          aria-pressed={anteBet}
        >
          <span className="koi-ante-title">
            <SparklesIcon size={13} />
            <span>{isTh ? 'KOI BOOST +25%' : 'KOI BOOST +25%'}</span>
          </span>
          <span className="koi-ante-sub tnum">
            {anteBet
              ? isTh
                ? 'โอกาสเข้าฟรีสปิน 2× · เปิด'
                : '2× SCATTER · ON'
              : isTh
                ? 'โอกาสเข้าฟรีสปิน 2×'
                : '2× SCATTER CHANCE'}
          </span>
        </button>

        <button
          type="button"
          className="koi-buy-btn"
          disabled={isSpinning || isFreeSpins}
          onClick={onOpenBuyFeature}
        >
          <span className="koi-buy-label">
            {isTh ? `ซื้อฟรีสปิน ${KOI_BUY_FEATURE_MULTIPLIER}×` : `LOTUS PASS ${KOI_BUY_FEATURE_MULTIPLIER}×`}
          </span>
          <span className="koi-buy-cost tnum">{formatCredits(buyCost)}</span>
        </button>

        <button
          type="button"
          className="koi-info-btn"
          onClick={onOpenPaytable}
          aria-label={isTh ? 'ตารางจ่ายรางวัล' : 'Paytable'}
          title={isTh ? 'ตารางจ่ายรางวัลและกติกา' : 'Paytable & Rules'}
        >
          <InfoIcon size={16} />
        </button>
      </div>

      {/* Telemetry Bar: Balance · Win · Effective Stake */}
      <div className="koi-telemetry-row">
        <div className="koi-stat">
          <span className="koi-stat-label">{isTh ? 'เครดิต' : 'BALANCE'}</span>
          <div className="koi-stat-val-row">
            <span className="koi-stat-value tnum">{formatCredits(balance)}</span>
            <button
              type="button"
              className="koi-mini-topup"
              onClick={onTopUp}
              aria-label={isTh ? 'เติมเครดิตเดโม' : 'Top up demo credits'}
              title="+5,000 Demo Credits"
            >
              <PlusIcon size={11} />
            </button>
          </div>
        </div>

        <div className="koi-stat koi-stat--win">
          <span className="koi-stat-label">{isTh ? 'รางวัลรอบนี้' : 'WIN'}</span>
          <span className={`koi-stat-value koi-stat-value--gold tnum${winDisplay > 0 ? ' has-win' : ''}`}>
            {formatCredits(winDisplay)}
          </span>
        </div>

        <div className="koi-stat koi-stat--right">
          <span className="koi-stat-label">
            {anteBet && !isFreeSpins ? (isTh ? 'เดิมพัน (บูสต์)' : 'BET (BOOST)') : isTh ? 'เดิมพัน' : 'BET'}
          </span>
          <span className="koi-stat-value koi-stat-value--cyan tnum">
            {formatCredits(effectiveBet)}
          </span>
        </div>
      </div>

      {/* Primary Spin Cockpit Row */}
      <div className="koi-spin-row">
        <button
          type="button"
          className={`koi-side-btn${turbo ? ' is-active' : ''}`}
          onClick={onToggleTurbo}
          aria-pressed={turbo}
        >
          <BoltIcon size={15} />
          <span>{isTh ? 'เทอร์โบ' : 'TURBO'}</span>
        </button>

        <button
          type="button"
          className="koi-step-btn"
          disabled={!canDecBet || isSpinning || isFreeSpins}
          onClick={onDecBet}
          aria-label={isTh ? 'ลดเดิมพัน' : 'Decrease bet'}
        >
          <MinusIcon size={16} />
        </button>

        <button
          type="button"
          className={`koi-spin-medallion${isSpinning ? ' is-spinning' : ''}${isFreeSpins ? ' is-freespins' : ''}`}
          onClick={onSpinOrStop}
          aria-label={isSpinning ? (isTh ? 'หยุดเร็ว' : 'Fast stop') : isTh ? 'หมุน' : 'Spin'}
        >
          <span className="koi-spin-ring" aria-hidden="true" />
          <span className="koi-spin-text">
            {isFreeSpins
              ? isSpinning
                ? isTh
                  ? 'หยุด'
                  : 'STOP'
                : `FS ${freeSpinsRemaining}`
              : isSpinning
                ? isTh
                  ? 'หยุด'
                  : 'STOP'
                : isTh
                  ? 'หมุน'
                  : 'SPIN'}
          </span>
        </button>

        <button
          type="button"
          className="koi-step-btn"
          disabled={!canIncBet || isSpinning || isFreeSpins}
          onClick={onIncBet}
          aria-label={isTh ? 'เพิ่มเดิมพัน' : 'Increase bet'}
        >
          <PlusIcon size={16} />
        </button>

        <button
          type="button"
          className={`koi-side-btn${autoRemaining > 0 ? ' is-active' : ''}`}
          onClick={onCycleAuto}
        >
          <RepeatIcon size={15} />
          <span className={autoRemaining > 0 ? 'tnum' : undefined}>
            {autoRemaining > 0 ? `${autoRemaining}` : isTh ? 'ออโต้' : 'AUTO'}
          </span>
        </button>
      </div>
    </section>
  );
}
