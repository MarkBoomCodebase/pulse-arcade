import { useId, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits, getDictionary } from '../../../core/i18n';
import { useModalDialog } from '../../../hub/useModalDialog';
import { getLineBet, PAYLINE_DEFINITIONS, PAYTABLE_INFO } from '../math';
import { CloseIcon, SymbolArt } from '../vfx';

export interface PaytableModalProps {
  open: boolean;
  bet: number;
  locale: Locale;
  onClose: () => void;
}

type PaytableTab = 'symbols' | 'features' | 'paylines';

export function PaytableModal({ open, bet, locale, onClose }: PaytableModalProps) {
  const dict = getDictionary(locale);
  const titleId = useId();
  const dialogRef = useModalDialog(open, onClose);
  const [activeTab, setActiveTab] = useState<PaytableTab>('symbols');

  const lineBet = getLineBet(bet);

  return (
    <dialog
      ref={dialogRef}
      className="pulse-dialog"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-head">
        <h1 id={titleId} className="dialog-title">
          {dict.paytable.title}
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
            {dict.paytable.tabSymbols}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'features'}
            className={`btn-truss${activeTab === 'features' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('features')}
          >
            {dict.paytable.tabFeatures}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'paylines'}
            className={`btn-truss${activeTab === 'paylines' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('paylines')}
          >
            {dict.paytable.tabPaylines}
          </button>
        </div>

        {activeTab === 'symbols' && (
          <>
            <p className="spec-lead">
              {dict.paytable.payoutUnitNote} ({dict.cabinet.bet}:{' '}
              <strong className="tnum" style={{ color: 'var(--gold)' }}>
                {formatCredits(bet, locale)}
              </strong>
              )
            </p>
            <div className="paytable-grid">
              {PAYTABLE_INFO.map((entry) => {
                const label = locale === 'th' ? entry.nameTh : entry.nameEn;
                const isScatter = entry.id === 'SCATTER';
                return (
                  <div key={entry.id} className="paytable-item">
                    <div className="paytable-art">
                      <SymbolArt symbol={entry.id} size={46} />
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
                          3+ = 10 FREE SPINS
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
              <h2>{dict.paytable.features.cascadeTitle}</h2>
              <p className="spec-lead">{dict.paytable.features.cascadeDesc}</p>
            </section>
            <section className="spec-section">
              <h2>{dict.paytable.features.hypeTitle}</h2>
              <p className="spec-lead">{dict.paytable.features.hypeDesc}</p>
            </section>
            <section className="spec-section">
              <h2>{dict.paytable.features.freeSpinsTitle}</h2>
              <p className="spec-lead">{dict.paytable.features.freeSpinsDesc}</p>
            </section>
            <section className="spec-section">
              <h2>{dict.paytable.features.vipTitle}</h2>
              <p className="spec-lead">{dict.paytable.features.vipDesc}</p>
            </section>
            <section className="spec-section">
              <h2>{dict.paytable.features.tiersTitle}</h2>
              <p className="spec-lead">{dict.paytable.features.tiersDesc}</p>
            </section>
          </div>
        )}

        {activeTab === 'paylines' && (
          <>
            <p className="spec-lead">{dict.paytable.subtitle}</p>
            <div className="paylines-mini-grid">
              {PAYLINE_DEFINITIONS.map((line) => {
                const points = line.rows
                  .map((r, c) => `${10 + c * 18},${10 + r * 14}`)
                  .join(' ');
                return (
                  <div key={line.id} className="payline-mini">
                    <svg
                      width="92"
                      height="48"
                      viewBox="0 0 92 48"
                      fill="none"
                      aria-hidden="true"
                    >
                      {[0, 1, 2, 3, 4].map((c) =>
                        [0, 1, 2].map((r) => (
                          <circle
                            key={`${c}-${r}`}
                            cx={10 + c * 18}
                            cy={10 + r * 14}
                            r="2.2"
                            fill="#2B395A"
                          />
                        )),
                      )}
                      <polyline
                        points={points}
                        stroke={line.color}
                        strokeWidth="2.4"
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
