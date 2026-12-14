import { useId, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits, getDictionary } from '../../../core/i18n';
import { useModalDialog } from '../../../hub/useModalDialog';
import { CloseIcon } from '../../aetherland/vfx';
import {
  DRIFT_PAYLINE_DEFINITIONS,
  DRIFT_PAYTABLE_INFO,
  getDriftLineBet,
} from '../math';
import { DriftSymbolArt } from '../vfx';

export interface DriftPaytableModalProps {
  open: boolean;
  bet: number;
  locale: Locale;
  onClose: () => void;
}

type PaytableTab = 'symbols' | 'features' | 'paylines';

export function DriftPaytableModal({
  open,
  bet,
  locale,
  onClose,
}: DriftPaytableModalProps) {
  const dict = getDictionary(locale);
  const titleId = useId();
  const dialogRef = useModalDialog(open, onClose);
  const [activeTab, setActiveTab] = useState<PaytableTab>('symbols');

  const lineBet = getDriftLineBet(bet);

  return (
    <dialog
      ref={dialogRef}
      className="pulse-dialog"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-head">
        <h1 id={titleId} className="dialog-title">
          {dict.drift.paytable.title}
        </h1>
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
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'symbols'}
            className={`btn-truss${activeTab === 'symbols' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('symbols')}
          >
            {dict.drift.paytable.tabSymbols}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'features'}
            className={`btn-truss${activeTab === 'features' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('features')}
          >
            {dict.drift.paytable.tabFeatures}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'paylines'}
            className={`btn-truss${activeTab === 'paylines' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('paylines')}
          >
            {dict.drift.paytable.tabPaylines}
          </button>
        </div>

        {activeTab === 'symbols' && (
          <>
            <p className="spec-lead">
              {dict.drift.paytable.payoutUnitNote} ({dict.cabinet.bet}:{' '}
              <strong className="tnum" style={{ color: 'var(--gold)' }}>
                {formatCredits(bet, locale)}
              </strong>
              )
            </p>
            <div className="paytable-grid">
              {DRIFT_PAYTABLE_INFO.map((entry) => {
                const label = locale === 'th' ? entry.nameTh : entry.nameEn;
                const isScatter = entry.id === 'APEX';
                return (
                  <div key={entry.id} className="paytable-item">
                    <div className="paytable-art">
                      <DriftSymbolArt symbol={entry.id} size={46} />
                    </div>
                    <div className="paytable-info">
                      <span className="paytable-name">{label}</span>
                      {isScatter ? (
                        <span
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--magenta-text)',
                            lineHeight: 1.35,
                          }}
                        >
                          3+ = 10 APEX FREE SPINS
                        </span>
                      ) : (
                        <div className="paytable-payouts">
                          <div>5x: {formatCredits(entry.payouts[5] * lineBet, locale)}</div>
                          <div>4x: {formatCredits(entry.payouts[4] * lineBet, locale)}</div>
                          <div>3x: {formatCredits(entry.payouts[3] * lineBet, locale)}</div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {activeTab === 'features' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <section className="spec-section">
              <h2>{dict.drift.paytable.features.gearTitle}</h2>
              <p className="spec-lead">{dict.drift.paytable.features.gearDesc}</p>
            </section>
            <section className="spec-section">
              <h2>{dict.drift.paytable.features.tandemTitle}</h2>
              <p className="spec-lead">{dict.drift.paytable.features.tandemDesc}</p>
            </section>
            <section className="spec-section">
              <h2>{dict.drift.paytable.features.slipstreamTitle}</h2>
              <p className="spec-lead">{dict.drift.paytable.features.slipstreamDesc}</p>
            </section>
            <section className="spec-section">
              <h2>{dict.drift.paytable.features.freeSpinsTitle}</h2>
              <p className="spec-lead">{dict.drift.paytable.features.freeSpinsDesc}</p>
            </section>
            <section className="spec-section">
              <h2>{dict.drift.paytable.features.nitroPassTitle}</h2>
              <p className="spec-lead">{dict.drift.paytable.features.nitroPassDesc}</p>
            </section>
            <section className="spec-section">
              <h2>{dict.drift.paytable.features.tiersTitle}</h2>
              <p className="spec-lead">{dict.drift.paytable.features.tiersDesc}</p>
            </section>
          </div>
        )}

        {activeTab === 'paylines' && (
          <>
            <p className="spec-lead">{dict.drift.paytable.subtitle}</p>
            <div className="paylines-mini-grid">
              {DRIFT_PAYLINE_DEFINITIONS.map((line) => {
                const points = line.rows
                  .map((r, c) => `${10 + c * 18},${8 + r * 11}`)
                  .join(' ');
                return (
                  <div key={line.id} className="payline-mini">
                    <svg
                      width="92"
                      height="50"
                      viewBox="0 0 92 50"
                      fill="none"
                      aria-hidden="true"
                    >
                      {[0, 1, 2, 3, 4].map((c) =>
                        [0, 1, 2, 3].map((r) => (
                          <circle
                            key={`${c}-${r}`}
                            cx={10 + c * 18}
                            cy={8 + r * 11}
                            r="2"
                            fill="#2B395A"
                          />
                        )),
                      )}
                      <polyline
                        points={points}
                        stroke={line.color}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span className="payline-mini-label">
                      #{String(line.id).padStart(2, '0')}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="dialog-foot">
        <button type="button" className="btn-truss" onClick={onClose}>
          {dict.paytable.close}
        </button>
      </div>
    </dialog>
  );
}
