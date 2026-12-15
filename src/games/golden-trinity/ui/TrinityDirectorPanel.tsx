import type { Locale } from '../../../core/contracts';
import { getDictionary } from '../../../core/i18n';
import { CloseIcon, CrownIcon, FlameIcon } from '../../aetherland/vfx';
import type { TrinitySalesTrigger } from '../types';

export interface TrinityDirectorPanelProps {
  open: boolean;
  locale: Locale;
  queuedTrigger: TrinitySalesTrigger | null;
  onQueueTrigger: (trigger: TrinitySalesTrigger | null) => void;
  onResetWallet: () => void;
  onTopUpWallet: () => void;
  onResetVaults: () => void;
  onClose: () => void;
}

const TRIGGERS: ReadonlyArray<{
  id: TrinitySalesTrigger;
  labelEn: string;
  labelTh: string;
  descEn: string;
  descTh: string;
}> = [
  {
    id: 'CASE_01_COLLECT',
    labelEn: 'CASE 01 · No-Win + Collect',
    labelTh: 'CASE 01 · ไม่ชนะแต่สะสมเทพ',
    descEn: 'Shows transparent separation: Base Win 0.00 + live Bezier collection flight.',
    descTh: 'โชว์การแยกผลลัพธ์ชัดเจน: รางวัลพื้นฐาน 0.00 พร้อมส่งแต้มสะสมขึ้นเทพ',
  },
  {
    id: 'SOLO_GOLD',
    labelEn: 'Solo Gold Sovereign Vault',
    labelTh: 'ปลุกพลังจักรพรรดิทองคำ',
    descEn: 'Triggers Aurelius Coin Vault instant payout + selective reset & carryover.',
    descTh: 'ปลุกคลังเหรียญทองทันทีพร้อมรีเซ็ตเฉพาะองค์ทองและทบแต้มส่วนเกิน',
  },
  {
    id: 'SOLO_JADE',
    labelEn: 'Solo Jade Oracle (10 FS)',
    labelTh: 'ปลุกพลังเทพธิดาหยก (10 ฟรีสปิน)',
    descEn: 'Triggers 10 Free Spins with Expanding Jade Wild columns on Reels 2–4.',
    descTh: 'เปิดฟรีสปิน 10 รอบพร้อมไวลด์หยกขยายเต็มรีล 2–4',
  },
  {
    id: 'SOLO_CRIMSON',
    labelEn: 'Solo Crimson Overdrive (6 FS)',
    labelTh: 'ปลุกพลังมังกรทับทิม (6 รอบคูณ)',
    descEn: 'Triggers 6 Crimson Overdrive spins with ×3–×10 per-spin multiplier.',
    descTh: 'เปิด 6 รอบตัวคูณโอเวอร์ไดรฟ์ ×3–×10 ทุกรอบ',
  },
  {
    id: 'DUAL_SYNERGY',
    labelEn: 'Dual Synergy (CASE 06)',
    labelTh: 'พลังประสานคู่ (CASE 06)',
    descEn: 'Simultaneous 2-Guardian Awakening combining vault + Free Spins modifiers.',
    descTh: 'ปลุกพลัง 2 เทพพร้อมกันในสปินเดียว',
  },
  {
    id: 'TRIPLE_TRINITY',
    labelEn: 'TRIPLE TRINITY (CASE 07)',
    labelTh: 'ไตรเทพทองคำ (CASE 07)',
    descEn: 'All 3 Guardians unite: Grand Vault + 15 Triple Trinity Free Spins (×3–×15)!',
    descTh: 'สามเทพประสานพลังพร้อมกัน: คลังใหญ่ + 15 ฟรีสปินไตรเทพ (×3–×15)',
  },
  {
    id: 'GRAND_JACKPOT',
    labelEn: 'GRAND 5,000× JACKPOT',
    labelTh: 'แจ็คพอต GRAND 5,000×',
    descEn: 'Awakens Sovereign Grand Jackpot 5,000× Bet with fireworks & fanfare.',
    descTh: 'ปลุกแจ็คพอตสูงสุด GRAND 5,000× เดิมพันพร้อมพลุเต็มจอ',
  },
];

export function TrinityDirectorPanel({
  open,
  locale,
  queuedTrigger,
  onQueueTrigger,
  onResetWallet,
  onTopUpWallet,
  onResetVaults,
  onClose,
}: TrinityDirectorPanelProps) {
  if (!open) return null;
  const dict = getDictionary(locale);
  const isTh = locale === 'th';

  return (
    <aside
      className="director-panel"
      data-panel="trinity-director"
      aria-label={dict.trinity.director.title}
    >
      <div className="director-head">
        <div>
          <strong className="director-title">{dict.trinity.director.title}</strong>
          <p className="director-sub">{dict.trinity.director.subtitle}</p>
        </div>
        <button
          type="button"
          className="dialog-close"
          onClick={onClose}
          aria-label={dict.director.close}
        >
          <CloseIcon size={16} />
        </button>
      </div>

      <div className="director-queue-status">
        <span>{dict.director.queuedLabel}:</span>
        <strong>{queuedTrigger ?? dict.director.noneQueued}</strong>
        {queuedTrigger && (
          <button
            type="button"
            className="btn-truss"
            onClick={() => onQueueTrigger(null)}
          >
            {dict.director.clearQueue}
          </button>
        )}
      </div>

      <div className="director-trigger-list">
        {TRIGGERS.map((item) => {
          const active = queuedTrigger === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-director-trigger={item.id}
              className={`director-trigger-btn${active ? ' is-active' : ''}`}
              onClick={() => onQueueTrigger(active ? null : item.id)}
            >
              <span className="director-trigger-head">
                {item.id === 'TRIPLE_TRINITY' || item.id === 'GRAND_JACKPOT' ? (
                  <CrownIcon size={13} />
                ) : (
                  <FlameIcon size={13} />
                )}
                <strong>{isTh ? item.labelTh : item.labelEn}</strong>
              </span>
              <span className="director-trigger-desc">
                {isTh ? item.descTh : item.descEn}
              </span>
            </button>
          );
        })}
      </div>

      <div className="director-wallet-row">
        <button type="button" className="btn-truss" onClick={onTopUpWallet}>
          {dict.director.topUpWallet}
        </button>
        <button type="button" className="btn-truss" onClick={onResetWallet}>
          {dict.director.resetWallet}
        </button>
        <button
          type="button"
          className="btn-truss"
          data-action="reset-trinity-vaults"
          onClick={onResetVaults}
        >
          {isTh ? 'รีเซ็ตคลังเทพ' : 'RESET VAULTS'}
        </button>
      </div>
    </aside>
  );
}
