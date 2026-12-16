import { useId, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits } from '../../../core/i18n';
import { useModalDialog } from '../../../hub/useModalDialog';
import {
  BEAN_PAYLINE_COUNT,
  BEAN_PAYTABLE_INFO,
  BUY_PASS_MULTS,
  JACKPOT_MULTS,
  POT_DESCRIPTORS,
  getBeanJackpotValues,
  getBuyPassCost,
  type BeanstalkDirectorTrigger,
  type BuyPassTier,
  type JackpotTierId,
} from '../math';
import { StorybookCrownPassIcon, StorybookDirectorIcon } from './BeanstalkIcons';

/* ============================================================================
 * 1. BUY PASS MODAL (80× Single-Pot & 200× Triple-Pot Super Hold & Win)
 * ============================================================================ */

export interface BeanstalkBuyModalProps {
  open: boolean;
  bet: number;
  balance: number;
  locale: Locale;
  onSelectTier: (tier: BuyPassTier) => void;
  onClose: () => void;
}

export function BeanstalkBuyModal({
  open,
  bet,
  balance,
  locale,
  onSelectTier,
  onClose,
}: BeanstalkBuyModalProps) {
  const isTh = locale === 'th';
  const titleId = useId();
  const dialogRef = useModalDialog(open, onClose);

  const singleCost = getBuyPassCost(bet, 'SINGLE_POT');
  const tripleCost = getBuyPassCost(bet, 'TRIPLE_POT');
  const canAffordSingle = balance >= singleCost;
  const canAffordTriple = balance >= tripleCost;

  return (
    <dialog
      ref={dialogRef}
      className="bs-dialog"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="bs-dialog-head">
        <h2 id={titleId} className="bs-dialog-title">
          <StorybookCrownPassIcon size={18} />
          <span>{isTh ? 'ซื้อทางลัดเข้าโบนัสต้นถั่ววิเศษ' : 'BEANSTALK BONUS PASS'}</span>
        </h2>
        <button
          type="button"
          className="bs-dialog-close"
          onClick={onClose}
          aria-label={isTh ? 'ปิดหน้าต่าง' : 'Close'}
          autoFocus
        >
          ✕
        </button>
      </div>

      <div className="bs-dialog-body">
        <p className="bs-dialog-lead">
          {isTh
            ? 'เข้าสู่รอบโบนัส Hold & Win กดหมุนลุ้นด้วยมือทันที โดยยังคงระดับการเติบโตของกระถางเดิมพันปัจจุบันไว้ครบถ้วน!'
            : 'Jump straight into Manual Hold & Win while keeping your saved per-bet pot growth completely intact!'}
        </p>

        <div className="bs-buy-tiers">
          <div className="bs-buy-tier-card">
            <div className="bs-buy-tier-top">
              <span className="bs-buy-tier-badge">
                {BUY_PASS_MULTS.SINGLE_POT}× {isTh ? 'เดิมพัน' : 'BET'}
              </span>
              <h3>{isTh ? 'โบนัส 1 พลังกระถาง' : 'SINGLE-POT HOLD & WIN'}</h3>
              <p>
                {isTh
                  ? 'สุ่มปลุกพลัง 1 ใน 3 กระถาง (Boost ×2 / 4 รีสปิน / ดูดเหรียญ+กงล้อ) พร้อมเหรียญล็อกเริ่มต้น 6 ช่อง'
                  : 'Awakens 1 of 3 Storybook Pots (×2 Boost, 4 Respins, or Collector + Sky Wheel) with 6 starting coins.'}
              </p>
            </div>
            <button
              type="button"
              className="bs-buy-confirm-btn"
              disabled={!canAffordSingle}
              onClick={() => onSelectTier('SINGLE_POT')}
            >
              <span className="tnum">{formatCredits(singleCost, locale)}</span>
              <span>{isTh ? 'ซื้อเลย' : 'BUY NOW'}</span>
            </button>
          </div>

          <div className="bs-buy-tier-card is-super">
            <div className="bs-buy-tier-top">
              <span className="bs-buy-tier-badge is-gold">
                {BUY_PASS_MULTS.TRIPLE_POT}× {isTh ? 'เดิมพัน · รวม 3 พลัง!' : 'BET · ALL 3 POWERS!'}
              </span>
              <h3>{isTh ? 'ซุปเปอร์โบนัส 3 กระถางพร้อมกัน!' : 'TRIPLE-POT SUPER HOLD & WIN!'}</h3>
              <p>
                {isTh
                  ? 'ปลุกพลัง Jack (×2/×3) + Pip (4 รีสปิน) + Gilda (ดูดเหรียญ + วงล้อ Grand Sky Wheel) พร้อมกันครบทั้ง 3 กระถาง!'
                  : 'Activates Jack (×2/×3 Boost) + Pip (4 Respins) + Gilda (Collector + Grand Sky Wheel) simultaneously!'}
              </p>
            </div>
            <button
              type="button"
              className="bs-buy-confirm-btn is-super"
              disabled={!canAffordTriple}
              onClick={() => onSelectTier('TRIPLE_POT')}
            >
              <span className="tnum">{formatCredits(tripleCost, locale)}</span>
              <span>{isTh ? 'เข้า 3 พลังทันที!' : 'ENTER SUPER BONUS!'}</span>
            </button>
          </div>
        </div>

        <div className="bs-dialog-meta-line">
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

export interface BeanstalkPaytableModalProps {
  open: boolean;
  bet: number;
  locale: Locale;
  onClose: () => void;
}

const JACKPOT_ORDER: readonly JackpotTierId[] = ['GRAND', 'SUPER', 'MAJOR', 'MINOR', 'MINI'];

export function BeanstalkPaytableModal({
  open,
  bet,
  locale,
  onClose,
}: BeanstalkPaytableModalProps) {
  const isTh = locale === 'th';
  const titleId = useId();
  const dialogRef = useModalDialog(open, onClose);
  const [tab, setTab] = useState<'symbols' | 'pots' | 'rules'>('symbols');

  const lineBet = bet / BEAN_PAYLINE_COUNT;
  const jackpots = getBeanJackpotValues(bet);

  return (
    <dialog
      ref={dialogRef}
      className="bs-dialog bs-dialog--wide"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="bs-dialog-head">
        <h2 id={titleId} className="bs-dialog-title">
          {isTh ? 'คู่มือเกม & ตารางการจ่ายรางวัล' : 'BEANSTALK FORTUNE · PAYTABLE & RULES'}
        </h2>
        <button
          type="button"
          className="bs-dialog-close"
          onClick={onClose}
          aria-label={isTh ? 'ปิด' : 'Close'}
          autoFocus
        >
          ✕
        </button>
      </div>

      <div className="bs-dialog-body">
        <div className="bs-tab-row" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'symbols'}
            className={`bs-tab-btn${tab === 'symbols' ? ' is-active' : ''}`}
            onClick={() => setTab('symbols')}
          >
            {isTh ? 'สัญลักษณ์ & การจ่าย' : 'SYMBOLS'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'pots'}
            className={`bs-tab-btn${tab === 'pots' ? ' is-active' : ''}`}
            onClick={() => setTab('pots')}
          >
            {isTh ? '3 กระถาง & แจ็คพอต' : '3 POTS & JACKPOTS'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'rules'}
            className={`bs-tab-btn${tab === 'rules' ? ' is-active' : ''}`}
            onClick={() => setTab('rules')}
          >
            {isTh ? 'กติกา & ความโปร่งใส' : 'RULES & RTP'}
          </button>
        </div>

        {tab === 'symbols' && (
          <div className="bs-paytable-grid">
            {BEAN_PAYTABLE_INFO.map((entry) => (
              <div key={entry.id} className="bs-pay-item">
                <div className="bs-pay-art">
                  {entry.assetPath ? (
                    <img src={entry.assetPath} alt={isTh ? entry.nameTh : entry.nameEn} />
                  ) : (
                    <span className="bs-pay-royal" style={{ color: entry.accentColor }}>
                      {entry.id}
                    </span>
                  )}
                </div>
                <div className="bs-pay-info">
                  <strong className="bs-pay-name">{isTh ? entry.nameTh : entry.nameEn}</strong>
                  {entry.payouts[5] > 0 ? (
                    <div className="bs-pay-lines tnum">
                      <span>5×: {formatCredits(entry.payouts[5] * lineBet, locale)}</span>
                      <span>4×: {formatCredits(entry.payouts[4] * lineBet, locale)}</span>
                      <span>3×: {formatCredits(entry.payouts[3] * lineBet, locale)}</span>
                    </div>
                  ) : (
                    <p className="bs-pay-desc">{isTh ? entry.descriptionTh : entry.descriptionEn}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'pots' && (
          <div className="bs-pots-info-stack">
            <div className="bs-jp-info-row">
              {JACKPOT_ORDER.map((tier) => (
                <div key={tier} className={`bs-jp-info-pill is-${tier.toLowerCase()}`}>
                  <span className="bs-jp-info-tier">{tier}</span>
                  <strong className="bs-jp-info-mult tnum">{JACKPOT_MULTS[tier]}×</strong>
                  <span className="bs-jp-info-val tnum">{formatCredits(jackpots[tier], locale)}</span>
                </div>
              ))}
            </div>

            <div className="bs-pot-cards">
              {POT_DESCRIPTORS.map((pot) => (
                <div key={pot.id} className="bs-pot-card">
                  <img
                    src={`/assets/beanstalk-fortune/char-${
                      pot.id === 'gold' ? 'jack' : pot.id === 'emerald' ? 'pip' : 'gilda'
                    }.png`}
                    alt={isTh ? pot.characterTh : pot.characterEn}
                    className="bs-pot-card-img"
                  />
                  <div>
                    <strong style={{ color: pot.accent }}>
                      {isTh ? `${pot.characterTh} · ${pot.titleTh}` : `${pot.characterEn} · ${pot.titleEn}`}
                    </strong>
                    <p>{isTh ? pot.featureTh : pot.featureEn}</p>
                  </div>
                </div>
              ))}
            </div>

            <p className="bs-dialog-lead">
              {isTh
                ? 'พลังทั้ง 3 กระถางสามารถแตกซ้อนทับกันได้! หากแตกพร้อมกัน 2 หรือ 3 กระถาง ผู้เล่นจะได้รับพลังพิเศษทุกอันรวมกันในรอบ Manual Hold & Win และหากล็อกเหรียญครบ 15/15 ช่อง รับรางวัล GRAND 5,000× ทันที!'
                : 'All 3 Pot powers stack! Bursting 2 or 3 Pots simultaneously combines every power inside Manual Hold & Win. Filling all 15/15 cells awards the 5,000× GRAND JACKPOT instantly!'}
            </p>
          </div>
        )}

        {tab === 'rules' && (
          <div className="bs-rules-stack">
            <div className="bs-rule-block">
              <h3>{isTh ? 'สเปคเกม & อัตราการจ่าย (RTP)' : 'GAME SPECIFICATIONS & RTP'}</h3>
              <p>
                {isTh
                  ? 'กระดาน 5×3 · 25 เส้นจ่ายรางวัลซ้ายไปขวา · ค่าเฉลี่ยคืนกำไร (Theoretical RTP) ประมาณ 96.5% · ความผันผวนระดับสูง (High Volatility) · รอบโบนัส Manual Hold & Win ผู้เล่นกดหมุนลุ้นเองทุกตา (พร้อมปุ่ม AUTO ที่ปิดเป็นค่าเริ่มต้น)'
                  : '5×3 Grid · 25 Left-to-Right Paylines · Theoretical RTP ~96.5% · High Volatility · Manual-Tap Hold & Win Bonus (starts in Manual Spin mode so you feel every suspense spin; optional AUTO toggle defaults to OFF).'}
              </p>
            </div>

            <div className="bs-rule-block">
              <h3>{isTh ? 'ความโปร่งใสของกระถางเติบโต 3 ร่าง (ADR-0006)' : 'PERCEIVED-GROWTH POT TRANSPARENCY (ADR-0006)'}</h3>
              <p>
                {isTh
                  ? 'ทุกครั้งที่เมล็ดถั่ววิเศษลอยขึ้นสู่กระถาง ระบบจะสุ่มโอกาสแตกเข้าโบนัส Hold & Win อย่างอิสระ (ไม่มีการล็อกผลตามยอดเสีย) การเปลี่ยนแปลงรูปร่างจาก ต้นอ่อน (ร่าง 1) → บ้านเถาวัลย์ (ร่าง 2) → ปราสาทเมฆทอง (ร่าง 3) เป็นการแสดงพลังภาพแห่งความตื่นเต้นและไม่การันตีว่ารอบถัดไปจะแตกทันที โดยบันทึกสถานะแยกตามแต่ละระดับเดิมพันอย่างโปร่งใส'
                  : 'Each landed Magic Bean independently rolls a random Pot Burst trigger into Hold & Win (zero loss-chasing RNG). Visual evolution from Sprout (Form 1) → Vine Cottage (Form 2) → Golden Cloud Castle (Form 3) represents escalating fairytale visual energy rather than a guaranteed next-spin trigger, with visual state preserved independently per bet level.'}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="bs-dialog-foot">
        <button type="button" className="bs-dialog-ok-btn" onClick={onClose}>
          {isTh ? 'เข้าใจแล้ว · กลับสู่เกม' : 'GOT IT · BACK TO GAME'}
        </button>
      </div>
    </dialog>
  );
}

/* ============================================================================
 * 3. DISCREET SALES DIRECTOR PANEL (Shift+D · 5 Live Pitch Triggers)
 * ============================================================================ */

export interface BeanstalkDirectorPanelProps {
  open: boolean;
  locale: Locale;
  isBusy: boolean;
  onTrigger: (trigger: BeanstalkDirectorTrigger) => void;
  onResetWallet: () => void;
  onTopUpWallet: () => void;
  onClose: () => void;
}

const DIRECTOR_ACTIONS: readonly {
  id: BeanstalkDirectorTrigger;
  labelTh: string;
  labelEn: string;
  descTh: string;
  descEn: string;
}[] = [
  {
    id: 'FORM_3_ALL',
    labelTh: 'โตเต็มร่าง 3 ทั้ง 3 ตัว',
    labelEn: 'FORM 3 ALL CASTLES',
    descTh: 'โชว์ปราสาทเมฆทองเปล่งแสงทั้ง 3 กระถาง (ไม่แก้เซฟ)',
    descEn: 'Preview all 3 Golden Cloud Castles non-destructively',
  },
  {
    id: 'BURST_SINGLE_GOLD',
    labelTh: 'แตก 1 พลัง (ทอง)',
    labelEn: 'SINGLE GOLD BURST',
    descTh: 'ถั่วทองแตกเข้า Hold & Win พร้อมบูสต์ ×2/×3',
    descEn: 'Gold Pot bursts into Hold & Win with ×2/×3 Boosts',
  },
  {
    id: 'BURST_TRIPLE_POT',
    labelTh: 'แตกพร้อมกัน 3 พลัง!',
    labelEn: 'TRIPLE POT BURST!',
    descTh: 'ทอง + มรกต + ทับทิม แตกพร้อมกันรวมทุกพลัง!',
    descEn: 'Gold + Emerald + Crimson burst together (all powers!)',
  },
  {
    id: 'GRAND_WHEEL',
    labelTh: 'หมุนวงล้อ Grand Sky Wheel',
    labelEn: 'GRAND SKY WHEEL',
    descTh: 'ปลุกกงล้อแกรนด์สกาย กดหมุนลุ้นแจ็คพอตด้วยมือ',
    descEn: 'Launch interactive manual-tap Grand Sky Wheel',
  },
  {
    id: 'GRAND_15_OF_15',
    labelTh: 'ลุ้นเต็มกระดาน 15/15 GRAND',
    labelEn: '15/15 GRAND SHOWCASE',
    descTh: 'เริ่มที่ 13/15 ลุ้นสโลว์โม 14/15 → แตก GRAND 5,000×!',
    descEn: 'Start 13/15 → suspense 14/15 → 15/15 GRAND 5,000×!',
  },
];

export function BeanstalkDirectorPanel({
  open,
  locale,
  isBusy,
  onTrigger,
  onResetWallet,
  onTopUpWallet,
  onClose,
}: BeanstalkDirectorPanelProps) {
  if (!open) return null;
  const isTh = locale === 'th';

  return (
    <aside
      className="bs-director-panel"
      aria-label={isTh ? 'แผงพรีเซนต์ DIRECTOR' : 'Sales Director Panel'}
    >
      <div className="bs-director-head">
        <span className="bs-director-title">
          <StorybookDirectorIcon size={14} />
          <span>{isTh ? 'DIRECTOR · โชว์ฟีเจอร์สด' : 'DIRECTOR · LIVE SHOWCASE'}</span>
        </span>
        <button
          type="button"
          className="bs-director-close"
          onClick={onClose}
          aria-label={isTh ? 'ปิดแผง' : 'Close panel'}
        >
          ✕
        </button>
      </div>

      <p className="bs-director-sub">
        {isTh
          ? 'กดเลือกเหตุการณ์เพื่อพรีเซนต์ทันที (คีย์ลัด Shift+D / ร่าง 3: Shift+F)'
          : 'Trigger any storybook showcase live (Shift+D toggle · Shift+F Form 3)'}
      </p>

      <div className="bs-director-list">
        {DIRECTOR_ACTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="bs-director-btn"
            disabled={isBusy}
            onClick={() => onTrigger(item.id)}
          >
            <strong>{isTh ? item.labelTh : item.labelEn}</strong>
            <span>{isTh ? item.descTh : item.descEn}</span>
          </button>
        ))}
      </div>

      <div className="bs-director-foot">
        <button type="button" className="bs-director-util-btn" onClick={onResetWallet}>
          {isTh ? 'รีเซ็ตเครดิต' : 'RESET 10K'}
        </button>
        <button type="button" className="bs-director-util-btn is-gold" onClick={onTopUpWallet}>
          +5,000
        </button>
      </div>
    </aside>
  );
}
