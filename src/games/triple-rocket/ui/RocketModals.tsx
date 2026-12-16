import { useId, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits } from '../../../core/i18n';
import { useModalDialog } from '../../../hub/useModalDialog';
import {
  BUY_PASS_MULTS,
  JACKPOT_MULTS,
  ROCKET_DESCRIPTORS,
  ROCKET_PAYLINE_COUNT,
  ROCKET_PAYTABLE_INFO,
  getBuyPassCost,
  getRocketJackpotValues,
  type JackpotTierId,
  type RocketBuyPassTier,
  type RocketDirectorTrigger,
} from '../math';
import { ImperialDirectorIcon, ImperialRocketPassIcon } from './RocketIcons';

/* ============================================================================
 * 1. BUY PASS MODAL (80× Single Rocket & 200× TRIPLE POP! Super Hold & Win)
 * ============================================================================ */

export interface RocketBuyModalProps {
  open: boolean;
  bet: number;
  balance: number;
  locale: Locale;
  onSelectTier: (tier: RocketBuyPassTier) => void;
  onClose: () => void;
}

export function RocketBuyModal({
  open,
  bet,
  balance,
  locale,
  onSelectTier,
  onClose,
}: RocketBuyModalProps) {
  const isTh = locale === 'th';
  const titleId = useId();
  const dialogRef = useModalDialog(open, onClose);

  const singleCost = getBuyPassCost(bet, 'SINGLE_ROCKET');
  const tripleCost = getBuyPassCost(bet, 'TRIPLE_POP');
  const canAffordSingle = balance >= singleCost;
  const canAffordTriple = balance >= tripleCost;

  return (
    <dialog
      ref={dialogRef}
      className="tr-dialog"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="tr-dialog-head">
        <h2 id={titleId} className="tr-dialog-title">
          <ImperialRocketPassIcon size={18} />
          <span>{isTh ? 'ซื้อทางลัดเข้าโบนัส TRIPLE POP!' : 'TRIPLE ROCKET BONUS PASS'}</span>
        </h2>
        <button
          type="button"
          className="tr-dialog-close"
          onClick={onClose}
          aria-label={isTh ? 'ปิดหน้าต่าง' : 'Close'}
          autoFocus
        >
          ✕
        </button>
      </div>

      <div className="tr-dialog-body">
        <p className="tr-dialog-lead">
          {isTh
            ? 'จุดชนวนเข้าสู่รอบโบนัส Manual Hold & Win กดหมุนลุ้นด้วยมือทันที โดยยังคงระดับการสะสมของจรวดทั้ง 3 สีในเบทปัจจุบันไว้ครบถ้วน!'
            : 'Launch straight into Manual Hold & Win while preserving your saved per-bet 3-Rocket progress completely intact!'}
        </p>

        <div className="tr-buy-tiers">
          <div className="tr-buy-tier-card">
            <div className="tr-buy-tier-top">
              <span className="tr-buy-tier-badge">
                {BUY_PASS_MULTS.SINGLE_ROCKET}× {isTh ? 'เดิมพัน' : 'BET'}
              </span>
              <h3>{isTh ? 'จุดจรวด 1 สี (SINGLE POP)' : 'SINGLE-ROCKET HOLD & WIN'}</h3>
              <p>
                {isTh
                  ? 'สุ่มปลุกพลัง 1 ใน 3 จรวด (ULTRA SPINS ×2/×3 · DOUBLE UP ดูด+กงล้อ · EXTRA 4 รีสปิน) พร้อมเหรียญล็อกเริ่มต้น 6 ช่อง'
                  : 'Ignites 1 of 3 Imperial Rockets (ULTRA SPINS ×2/×3, DOUBLE UP Collector + Wheel, or EXTRA 4 Respins) with 6 starting coins.'}
              </p>
            </div>
            <button
              type="button"
              className="tr-buy-confirm-btn"
              disabled={!canAffordSingle}
              onClick={() => onSelectTier('SINGLE_ROCKET')}
            >
              <span className="tnum">{formatCredits(singleCost, locale)}</span>
              <span>{isTh ? 'จุดชนวนเลย' : 'LAUNCH NOW'}</span>
            </button>
          </div>

          <div className="tr-buy-tier-card is-super">
            <div className="tr-buy-tier-top">
              <span className="tr-buy-tier-badge is-gold">
                {BUY_PASS_MULTS.TRIPLE_POP}× {isTh ? 'เดิมพัน · TRIPLE POP!' : 'BET · TRIPLE POP!'}
              </span>
              <h3>{isTh ? 'TRIPLE POP! จรวด 3 สีพร้อมกัน!' : 'TRIPLE POP! ALL 3 ROCKETS!'}</h3>
              <p>
                {isTh
                  ? 'ระเบิดพลังครบทั้ง 3 สีพร้อมกัน: ULTRA SPINS (×2/×3) + DOUBLE UP (ดูดเหรียญ + กงล้อแกรนด์) + EXTRA SPINS (4 รีสปิน)!'
                  : 'Detonates ULTRA SPINS (×2/×3 Boost) + DOUBLE UP (Collector + Grand Firework Wheel) + EXTRA SPINS (4 Respins) simultaneously!'}
              </p>
            </div>
            <button
              type="button"
              className="tr-buy-confirm-btn is-super"
              disabled={!canAffordTriple}
              onClick={() => onSelectTier('TRIPLE_POP')}
            >
              <span className="tnum">{formatCredits(tripleCost, locale)}</span>
              <span>{isTh ? 'ระเบิด TRIPLE POP!' : 'IGNITE TRIPLE POP!'}</span>
            </button>
          </div>
        </div>

        <div className="tr-dialog-meta-line">
          <span>{isTh ? 'เครดิตคงเหลือ:' : 'Your Balance:'}</span>
          <strong className="tnum">{formatCredits(balance, locale)}</strong>
        </div>
      </div>
    </dialog>
  );
}

/* ============================================================================
 * 2. PAYTABLE, JACKPOTS & ADR-0006 TRANSPARENCY INFO MODAL
 * ============================================================================ */

export interface RocketPaytableModalProps {
  open: boolean;
  bet: number;
  locale: Locale;
  onClose: () => void;
}

const JACKPOT_ORDER: readonly JackpotTierId[] = ['GRAND', 'SUPER', 'MAJOR', 'MINOR', 'MINI'];

export function RocketPaytableModal({
  open,
  bet,
  locale,
  onClose,
}: RocketPaytableModalProps) {
  const isTh = locale === 'th';
  const titleId = useId();
  const dialogRef = useModalDialog(open, onClose);
  const [tab, setTab] = useState<'symbols' | 'rockets' | 'rules'>('symbols');

  const lineBet = bet / ROCKET_PAYLINE_COUNT;
  const jackpots = getRocketJackpotValues(bet);

  return (
    <dialog
      ref={dialogRef}
      className="tr-dialog tr-dialog--wide"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="tr-dialog-head">
        <h2 id={titleId} className="tr-dialog-title">
          {isTh ? 'คู่มือเกม & ตารางการจ่ายรางวัล' : 'TRIPLE ROCKET FORTUNE · PAYTABLE & RULES'}
        </h2>
        <button
          type="button"
          className="tr-dialog-close"
          onClick={onClose}
          aria-label={isTh ? 'ปิด' : 'Close'}
          autoFocus
        >
          ✕
        </button>
      </div>

      <div className="tr-dialog-body">
        <div className="tr-tab-row" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'symbols'}
            className={`tr-tab-btn${tab === 'symbols' ? ' is-active' : ''}`}
            onClick={() => setTab('symbols')}
          >
            {isTh ? 'สัญลักษณ์ & การจ่าย' : 'SYMBOLS'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'rockets'}
            className={`tr-tab-btn${tab === 'rockets' ? ' is-active' : ''}`}
            onClick={() => setTab('rockets')}
          >
            {isTh ? '3 จรวด & แจ็คพอต' : '3 ROCKETS & JACKPOTS'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'rules'}
            className={`tr-tab-btn${tab === 'rules' ? ' is-active' : ''}`}
            onClick={() => setTab('rules')}
          >
            {isTh ? 'กติกา & ความโปร่งใส' : 'RULES & RTP'}
          </button>
        </div>

        {tab === 'symbols' && (
          <div className="tr-paytable-grid">
            {ROCKET_PAYTABLE_INFO.map((entry) => (
              <div key={entry.id} className="tr-pay-item">
                <div className="tr-pay-art">
                  {entry.assetPath ? (
                    <img src={entry.assetPath} alt={isTh ? entry.nameTh : entry.nameEn} />
                  ) : (
                    <span className="tr-pay-royal" style={{ color: entry.accentColor }}>
                      {entry.id}
                    </span>
                  )}
                </div>
                <div className="tr-pay-info">
                  <strong className="tr-pay-name">{isTh ? entry.nameTh : entry.nameEn}</strong>
                  {entry.payouts[5] > 0 ? (
                    <div className="tr-pay-lines tnum">
                      <span>5×: {formatCredits(entry.payouts[5] * lineBet, locale)}</span>
                      <span>4×: {formatCredits(entry.payouts[4] * lineBet, locale)}</span>
                      <span>3×: {formatCredits(entry.payouts[3] * lineBet, locale)}</span>
                    </div>
                  ) : (
                    <p className="tr-pay-desc">{isTh ? entry.descriptionTh : entry.descriptionEn}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'rockets' && (
          <div className="tr-rockets-info-stack">
            <div className="tr-jp-info-row">
              {JACKPOT_ORDER.map((tier) => (
                <div key={tier} className={`tr-jp-info-pill is-${tier.toLowerCase()}`}>
                  <span className="tr-jp-info-tier">{tier}</span>
                  <strong className="tr-jp-info-mult tnum">{JACKPOT_MULTS[tier]}×</strong>
                  <span className="tr-jp-info-val tnum">{formatCredits(jackpots[tier], locale)}</span>
                </div>
              ))}
            </div>

            <div className="tr-rocket-cards">
              {ROCKET_DESCRIPTORS.map((rocket) => (
                <div key={rocket.id} className="tr-rocket-card">
                  <img
                    src={`/assets/triple-rocket/rocket-${rocket.id}-3.png`}
                    alt={isTh ? rocket.titleTh : rocket.titleEn}
                    className="tr-rocket-card-img"
                  />
                  <div>
                    <strong style={{ color: rocket.accent }}>
                      {isTh ? `${rocket.badgeEn} · ${rocket.titleTh}` : `${rocket.badgeEn} · ${rocket.titleEn}`}
                    </strong>
                    <p>{isTh ? rocket.featureTh : rocket.featureEn}</p>
                  </div>
                </div>
              ))}
            </div>

            <p className="tr-dialog-lead">
              {isTh
                ? 'พลังจรวดทั้ง 3 สีซ้อนทับกันได้! หากแตกพร้อมกัน 2 สี (DOUBLE POP) หรือครบทั้ง 3 สี (TRIPLE POP!) ผู้เล่นจะได้รับพลังพิเศษครบทุกสีในรอบ Manual Hold & Win และหากล็อกเหรียญครบ 15/15 ช่อง รับรางวัล GRAND 5,000× ทันที!'
                : 'All 3 Rocket powers stack! Popping 2 Rockets (DOUBLE POP!) or all 3 Rockets (TRIPLE POP!) combines every power inside Manual Hold & Win. Filling all 15/15 cells awards the 5,000× GRAND JACKPOT instantly!'}
            </p>
          </div>
        )}

        {tab === 'rules' && (
          <div className="tr-rules-stack">
            <div className="tr-rule-block">
              <h3>{isTh ? 'สเปคเกม & อัตราการจ่าย (RTP)' : 'GAME SPECIFICATIONS & RTP'}</h3>
              <p>
                {isTh
                  ? 'กระดาน 5×3 · 25 เส้นจ่ายรางวัลซ้ายไปขวา · ค่าเฉลี่ยคืนกำไร (Theoretical RTP) ประมาณ 96.0% · ความผันผวนระดับสูง (High Volatility) · รอบโบนัส Manual Hold & Win ผู้เล่นกดหมุนลุ้นเองทุกตา (ปุ่ม AUTO ปิดเป็นค่าเริ่มต้น)'
                  : '5×3 Grid · 25 Left-to-Right Paylines · Theoretical RTP ~96.0% · High Volatility · Manual-Tap Hold & Win Bonus (starts in Manual Spin mode so you feel every suspense spin; optional AUTO toggle defaults to OFF).'}
              </p>
            </div>

            <div className="tr-rule-block">
              <h3>{isTh ? 'ความโปร่งใสของจรวดจุดชนวน 3 ระดับ (ADR-0006)' : 'PERCEIVED-GROWTH ROCKET TRANSPARENCY (ADR-0006)'}</h3>
              <p>
                {isTh
                  ? 'ทุกครั้งที่เหรียญจรวดพุ่งขึ้นสู่จรวดด้านบน ระบบจะสุ่มโอกาสแตก (POP!) เข้าสู่โบนัส Hold & Win อย่างอิสระ (ไม่มีระบบล็อกผลตามยอดเสีย) การขยายขนาดและประกายไฟของจรวดจาก ระดับ 1 (Lit Fuse) → ระดับ 2 (Blazing Cluster) → ระดับ 3 (Sparkling Overdrive) เป็นการแสดงเอฟเฟกต์ความตื่นเต้นและไม่การันตีว่ารอบถัดไปจะแตกทันที โดยบันทึกสถานะแยกตามระดับเดิมพันอย่างโปร่งใส'
                  : 'Each landed Rocket Token independently rolls a random Pop trigger into Hold & Win (zero loss-chasing RNG). Visual escalation from Stage 1 (Lit Fuse) → Stage 2 (Blazing Cluster) → Stage 3 (Sparkling Overdrive) represents heightened pyrotechnic excitement rather than a guaranteed next-spin trigger, with visual state preserved independently per bet level.'}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="tr-dialog-foot">
        <button type="button" className="tr-dialog-ok-btn" onClick={onClose}>
          {isTh ? 'เข้าใจแล้ว · กลับสู่เกม' : 'GOT IT · BACK TO GAME'}
        </button>
      </div>
    </dialog>
  );
}

/* ============================================================================
 * 3. DISCREET SALES DIRECTOR PANEL (Shift+D · 5 Live Pyro Pitch Triggers)
 * ============================================================================ */

export interface RocketDirectorPanelProps {
  open: boolean;
  locale: Locale;
  isBusy: boolean;
  onTrigger: (trigger: RocketDirectorTrigger) => void;
  onResetWallet: () => void;
  onTopUpWallet: () => void;
  onClose: () => void;
}

const DIRECTOR_ACTIONS: ReadonlyArray<{
  id: RocketDirectorTrigger;
  labelEn: string;
  labelTh: string;
  descEn: string;
  descTh: string;
}> = [
  {
    id: 'STAGE_3_ALL',
    labelEn: 'SPARKLING OVERDRIVE (STAGE 3)',
    labelTh: 'พรีวิวจรวดประกายไฟร่าง 3 (STAGE 3)',
    descEn: 'Non-destructive Stage 3 preview of all 3 towering sparkling rockets',
    descTh: 'โชว์จรวดทั้ง 3 สีระดับสูงสุดพ่นประกายไฟ (ไม่ทับยอดสะสมจริง)',
  },
  {
    id: 'POP_SINGLE_PURPLE',
    labelEn: 'ULTRA SPINS POP (PURPLE)',
    labelTh: 'ระเบิดจรวดม่วง (ULTRA SPINS)',
    descEn: 'Pops Purple ULTRA SPINS Rocket into Manual Hold & Win (×2/×3 Boosts)',
    descTh: 'จุดชนวนจรวดม่วงเข้า Manual Hold & Win พร้อมบูสต์เหรียญ ×2/×3',
  },
  {
    id: 'TRIPLE_POP',
    labelEn: 'TRIPLE POP! (ALL 3 ROCKETS)',
    labelTh: 'TRIPLE POP! ระเบิดครบ 3 สี!',
    descEn: 'Simultaneous Purple + Red + Green explosion with all 3 powers stacked',
    descTh: 'ระเบิดดอกไม้ไฟ 3 สีพร้อมกัน รวมพลัง ×2/×3 + ดูด+กงล้อ + 4 รีสปิน',
  },
  {
    id: 'GRAND_WHEEL',
    labelEn: 'GRAND FIREWORK WHEEL',
    labelTh: 'เปิดกงล้อดอกไม้ไฟแกรนด์',
    descEn: 'Enters Hold & Win with an interactive Grand Firework Wheel spin ready',
    descTh: 'เข้า Hold & Win พร้อมเปิดกงล้อดอกไม้ไฟแกรนด์ให้กดหมุนทันที',
  },
  {
    id: 'GRAND_15_OF_15',
    labelEn: 'GRAND 15/15 (5,000× FINALE)',
    labelTh: 'ลุ้น 15/15 แกรนด์ 5,000×',
    descEn: 'Seeds 13/15 locked coins for an authentic 2-tap manual 15/15 GRAND finale',
    descTh: 'เริ่มที่ 13/15 เหรียญ ให้ลูกค้ากดหมุนเอง 2 ตาจนแตก GRAND 5,000×',
  },
];

export function RocketDirectorPanel({
  open,
  locale,
  isBusy,
  onTrigger,
  onResetWallet,
  onTopUpWallet,
  onClose,
}: RocketDirectorPanelProps) {
  const isTh = locale === 'th';
  if (!open) return null;

  return (
    <aside
      className="tr-director-panel"
      aria-label={isTh ? 'แผงควบคุมเดโมสำหรับผู้ขาย' : 'Director Demo Controls'}
    >
      <div className="tr-director-head">
        <span className="tr-director-title">
          <ImperialDirectorIcon size={15} />
          <span>{isTh ? 'DIRECTOR · โหมดพรีเซนต์' : 'DIRECTOR · LIVE DEMO'}</span>
        </span>
        <button
          type="button"
          className="tr-director-close"
          onClick={onClose}
          aria-label={isTh ? 'ปิดแผง' : 'Close panel'}
        >
          ✕
        </button>
      </div>

      <p className="tr-director-sub">
        {isTh
          ? 'คีย์ลัด: Shift+D เปิด/ปิด · Shift+F พรีวิวจรวดร่าง 3'
          : 'Shortcuts: Shift+D toggle · Shift+F Stage 3 Sparkling preview'}
      </p>

      <div className="tr-director-list">
        {DIRECTOR_ACTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="tr-director-btn"
            disabled={isBusy}
            onClick={() => onTrigger(item.id)}
          >
            <strong>{isTh ? item.labelTh : item.labelEn}</strong>
            <span>{isTh ? item.descTh : item.descEn}</span>
          </button>
        ))}
      </div>

      <div className="tr-director-foot">
        <button type="button" className="tr-director-util-btn" onClick={onTopUpWallet}>
          +5,000
        </button>
        <button type="button" className="tr-director-util-btn" onClick={onResetWallet}>
          {isTh ? 'รีเซ็ต 10,000' : 'RESET 10,000'}
        </button>
      </div>
    </aside>
  );
}
