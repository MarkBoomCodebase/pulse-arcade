import { useId, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits, getDictionary } from '../../../core/i18n';
import { useModalDialog } from '../../../hub/useModalDialog';
import { getLineBet, PAYLINE_DEFINITIONS, PAYTABLE_INFO } from '../../aetherland/math';
import type { SymbolId } from '../../aetherland/types';
import { CloseIcon } from '../../aetherland/vfx';

const STUDIO_SYMBOL_THUMBS: Partial<Record<SymbolId, string>> = {
  WILD: '/assets/dragon-bass/sym-wild.jpg',
  SCATTER: '/assets/dragon-bass/sym-scatter.jpg',
  CROWN: '/assets/dragon-bass/sym-crown.jpg',
  OWL: '/assets/dragon-bass/sym-drum.jpg',
  SYNTH: '/assets/dragon-bass/sym-orb.jpg',
  PRISM: '/assets/dragon-bass/sym-lantern.jpg',
};

export interface DragonPaytableModalProps {
  open: boolean;
  bet: number;
  locale: Locale;
  onClose: () => void;
}

type PaytableTab = 'symbols' | 'features' | 'paylines';

export function DragonPaytableModal({
  open,
  bet,
  locale,
  onClose,
}: DragonPaytableModalProps) {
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
          {dict.dragon.paytable.title}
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
            {dict.dragon.paytable.tabSymbols}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'features'}
            className={`btn-truss${activeTab === 'features' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('features')}
          >
            {dict.dragon.paytable.tabFeatures}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'paylines'}
            className={`btn-truss${activeTab === 'paylines' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('paylines')}
          >
            {dict.dragon.paytable.tabPaylines}
          </button>
        </div>

        {activeTab === 'symbols' && (
          <>
            <p className="spec-lead">
              {dict.dragon.paytable.payoutUnitNote} ({dict.cabinet.bet}:{' '}
              <strong className="tnum" style={{ color: 'var(--gold)' }}>
                {formatCredits(bet, locale)}
              </strong>
              )
            </p>
            <div className="paytable-grid">
              {PAYTABLE_INFO.map((entry) => {
                const symMeta = dict.dragon.paytable.symbols[entry.id];
                const thumbSrc = STUDIO_SYMBOL_THUMBS[entry.id];
                const isScatter = entry.id === 'SCATTER';

                return (
                  <div key={entry.id} className="paytable-item">
                    {thumbSrc ? (
                      <img
                        src={thumbSrc}
                        alt={symMeta.name}
                        className="dragon-paytable-thumb"
                        loading="eager"
                      />
                    ) : (
                      <div className="dragon-paytable-rune" aria-hidden="true">
                        {entry.id}
                      </div>
                    )}

                    <div className="paytable-info">
                      <span className="paytable-name">{symMeta.name}</span>
                      {isScatter ? (
                        <span
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--magenta-text)',
                            lineHeight: 1.35,
                          }}
                        >
                          3+ = 10 TEMPLE FREE SPINS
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
              <h2>{dict.dragon.paytable.features.cascadeTitle}</h2>
              <p className="spec-lead">{dict.dragon.paytable.features.cascadeDesc}</p>
            </section>
            <section className="spec-section">
              <h2>{dict.dragon.paytable.features.rageTitle}</h2>
              <p className="spec-lead">{dict.dragon.paytable.features.rageDesc}</p>
            </section>
            <section className="spec-section">
              <h2>{dict.dragon.paytable.features.freeSpinsTitle}</h2>
              <p className="spec-lead">{dict.dragon.paytable.features.freeSpinsDesc}</p>
            </section>
            <section className="spec-section">
              <h2>{dict.dragon.paytable.features.passTitle}</h2>
              <p className="spec-lead">{dict.dragon.paytable.features.passDesc}</p>
            </section>
            <section className="spec-section">
              <h2>{dict.dragon.paytable.features.tiersTitle}</h2>
              <p className="spec-lead">{dict.dragon.paytable.features.tiersDesc}</p>
            </section>
          </div>
        )}

        {activeTab === 'paylines' && (
          <>
            <p className="spec-lead">{dict.dragon.paytable.subtitle}</p>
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
                            fill="#3B2F24"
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
