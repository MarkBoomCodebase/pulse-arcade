import { useId, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits, getDictionary } from '../../../core/i18n';
import { useModalDialog } from '../../../hub/useModalDialog';
import { CloseIcon } from '../../aetherland/vfx';
import {
  GOLD_VAULT_ODDS,
  GUARDIAN_CONFIGS,
  TRIPLE_TRINITY_VAULT_ODDS,
  TRINITY_PAYTABLE_INFO,
  getTrinityUnitBet,
} from '../math';
import type { TrinitySymbolId } from '../types';

export interface TrinityRulesModalProps {
  open: boolean;
  bet: number;
  locale: Locale;
  onClose: () => void;
}

type RulesTab = 'paytable' | 'guardians' | 'odds';

const LOW_RUNE_GLYPH: Partial<Record<TrinitySymbolId, string>> = {
  A: 'A',
  K: 'K',
  Q: 'Q',
  J: 'J',
  TEN: '10',
};

export function TrinityRulesModal({
  open,
  bet,
  locale,
  onClose,
}: TrinityRulesModalProps) {
  const dict = getDictionary(locale);
  const isTh = locale === 'th';
  const titleId = useId();
  const dialogRef = useModalDialog(open, onClose);
  const [tab, setTab] = useState<RulesTab>('paytable');

  const unitBet = getTrinityUnitBet(bet);

  return (
    <dialog
      ref={dialogRef}
      className="pulse-dialog paytable-dialog"
      data-modal="trinity-rules"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-head">
        <div>
          <h1 id={titleId} className="dialog-title">
            {dict.trinity.rules.title}
          </h1>
          <p className="spec-lead">{dict.trinity.rules.subtitle}</p>
        </div>
        <button
          type="button"
          className="dialog-close"
          onClick={onClose}
          aria-label={dict.paytable.close}
          autoFocus
        >
          <CloseIcon size={18} />
        </button>
      </div>

      <div className="dialog-body">
        <div className="trinity-rules-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'paytable'}
            className={`trinity-rules-tab${tab === 'paytable' ? ' is-active' : ''}`}
            onClick={() => setTab('paytable')}
          >
            {dict.trinity.rules.tabPaytable}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'guardians'}
            className={`trinity-rules-tab${tab === 'guardians' ? ' is-active' : ''}`}
            onClick={() => setTab('guardians')}
          >
            {dict.trinity.rules.tabGuardians}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'odds'}
            className={`trinity-rules-tab${tab === 'odds' ? ' is-active' : ''}`}
            onClick={() => setTab('odds')}
          >
            {dict.trinity.rules.tabOdds}
          </button>
        </div>

        {tab === 'paytable' && (
          <div className="paytable-grid">
            {TRINITY_PAYTABLE_INFO.map((entry) => {
              const rune = LOW_RUNE_GLYPH[entry.id];
              const hasPayouts = entry.payouts[3] > 0;
              return (
                <div key={entry.id} className="paytable-item">
                  <div className="paytable-art">
                    {entry.assetPath ? (
                      <img
                        src={entry.assetPath}
                        alt={isTh ? entry.nameTh : entry.nameEn}
                        className="trinity-paytable-thumb"
                      />
                    ) : (
                      <span className="trinity-paytable-rune" aria-hidden="true">
                        {rune ?? entry.id}
                      </span>
                    )}
                  </div>
                  <div className="paytable-info">
                    <strong>{isTh ? entry.nameTh : entry.nameEn}</strong>
                    {hasPayouts ? (
                      <div className="paytable-payouts tnum">
                        <span>5× {formatCredits(entry.payouts[5] * unitBet, locale)}</span>
                        <span>4× {formatCredits(entry.payouts[4] * unitBet, locale)}</span>
                        <span>3× {formatCredits(entry.payouts[3] * unitBet, locale)}</span>
                      </div>
                    ) : (
                      <p className="paytable-desc">
                        {isTh ? entry.descriptionTh : entry.descriptionEn}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'guardians' && (
          <div className="spec-section">
            <div className="notice-box">
              <strong>{dict.trinity.rules.carryoverTitle}</strong>
              <p>{dict.trinity.rules.carryoverBody}</p>
            </div>

            <div className="trinity-guardian-rule-grid">
              {GUARDIAN_CONFIGS.map((cfg) => {
                const tone =
                  cfg.id === 'guardian_gold'
                    ? 'gold'
                    : cfg.id === 'guardian_jade'
                      ? 'jade'
                      : 'crimson';
                return (
                  <div
                    key={cfg.id}
                    className={`trinity-guardian-rule-card trinity-guardian-rule-card--${tone}`}
                  >
                    <h3>
                      {isTh ? cfg.nameTh : `${cfg.nameEn} · ${cfg.titleEn}`}
                    </h3>
                    <p className="tnum">
                      {isTh ? `เป้าหมายคงที่: ${cfg.targetValue}` : `Fixed Target: ${cfg.targetValue}`}
                    </p>
                    <p>
                      {isTh ? cfg.rewardBadgeTh : cfg.rewardBadgeEn}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'odds' && (
          <div className="spec-section">
            <h2>{dict.trinity.rules.vaultOddsTitle}</h2>
            <table className="trinity-odds-table">
              <thead>
                <tr>
                  <th scope="col">{isTh ? 'รางวัลคลังทอง' : 'Vault Award'}</th>
                  <th scope="col">{isTh ? 'ตัวคูณ' : 'Multiplier'}</th>
                  <th scope="col">{isTh ? 'มูลค่าที่เบทนี้' : 'Payout @ Bet'}</th>
                  <th scope="col">{isTh ? 'โอกาสออก' : 'Probability'}</th>
                </tr>
              </thead>
              <tbody>
                {GOLD_VAULT_ODDS.map((row) => (
                  <tr key={row.id}>
                    <td>{isTh ? row.labelTh : row.labelEn}</td>
                    <td>{row.multiplier}×</td>
                    <td>{formatCredits(row.multiplier * bet, locale)}</td>
                    <td>{row.probabilityPct.toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h2>{dict.trinity.rules.synergyTitle}</h2>
            <ul className="feature-list">
              <li>
                <span className="feature-dot" aria-hidden="true" />
                <span>
                  {isTh
                    ? 'ทอง + หยก: คลังเหรียญทอง + 10 ฟรีสปินไวลด์ขยาย และเหรียญทองทุกใบจ่ายทันที 2× เบท'
                    : 'Gold + Jade: Coin Vault payout + 10 Expanding-Wild Free Spins where every Gold Coin pays instant 2× Bet'}
                </span>
              </li>
              <li>
                <span className="feature-dot" aria-hidden="true" />
                <span>
                  {isTh
                    ? 'ทอง + ทับทิม: คลังเหรียญทองคูณสอง (2×) + 6 รอบตัวคูณ ×3–×10'
                    : 'Gold + Crimson: 2× Boosted Coin Vault payout + 6 Overdrive Spins (×3–×10)'}
                </span>
              </li>
              <li>
                <span className="feature-dot" aria-hidden="true" />
                <span>
                  {isTh
                    ? 'หยก + ทับทิม: 12 ฟรีสปินมังกรมรกต รวมไวลด์ขยายและตัวคูณ ×3–×10'
                    : 'Jade + Crimson: 12 Emerald Dragon Free Spins combining Expanding Wilds + ×3–×10'}
                </span>
              </li>
              <li>
                <span className="feature-dot" aria-hidden="true" />
                <span>
                  {isTh
                    ? `ไตรเทพ (ทอง + หยก + ทับทิม): คลังใหญ่การันตี ≥ MINOR 50× ถึง GRAND 5,000× (${TRIPLE_TRINITY_VAULT_ODDS[3].probabilityPct.toFixed(2)}%) + 15 ฟรีสปินไตรเทพ (×3–×15)`
                    : `TRIPLE TRINITY (All 3): Grand Vault guaranteed ≥ MINOR 50× up to GRAND 5,000× (${TRIPLE_TRINITY_VAULT_ODDS[3].probabilityPct.toFixed(2)}%) + 15 Triple Free Spins (×3–×15)`}
                </span>
              </li>
            </ul>
          </div>
        )}
      </div>

      <div className="dialog-foot">
        <button type="button" className="btn-gold" onClick={onClose}>
          {dict.paytable.close}
        </button>
      </div>
    </dialog>
  );
}
