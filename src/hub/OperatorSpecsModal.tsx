import { useId } from 'react';
import type { Locale } from '../core/contracts';
import { getDictionary } from '../core/i18n';
import { RGS_INTEGRATION_SPEC } from '../games/aetherland/math';
import { CloseIcon, PlayIcon } from '../games/aetherland/vfx';
import { useModalDialog } from './useModalDialog';

export interface OperatorSpecsModalProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
  onLaunchStandalone: () => void;
}

const CONTRACT_SNIPPET = `export interface OutcomeProvider {
  readonly name: string;
  readonly isDemo: boolean;
  resolveSpin(req: SpinRequest): Promise<SpinOutcome>;
}

export interface WalletProvider {
  getBalance(): Promise<number>;
  debit(amount: number, meta?: WalletTransactionMeta): Promise<WalletTransaction>;
  credit(amount: number, meta?: WalletTransactionMeta): Promise<WalletTransaction>;
  getHistory(): Promise<SpinHistoryEntry[]>;
  subscribe(fn: WalletListener): () => void;
}`;

export function OperatorSpecsModal({
  open,
  locale,
  onClose,
  onLaunchStandalone,
}: OperatorSpecsModalProps) {
  const dict = getDictionary(locale);
  const titleId = useId();
  const dialogRef = useModalDialog(open, onClose);

  return (
    <dialog
      ref={dialogRef}
      className="pulse-dialog"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-head">
        <h1 id={titleId} className="dialog-title">
          {dict.operatorModal.title}
        </h1>
        <button
          type="button"
          className="dialog-close"
          onClick={onClose}
          aria-label={dict.operatorModal.close}
          autoFocus
        >
          <CloseIcon size={18} />
        </button>
      </div>

      <div className="dialog-body">
        <p className="spec-lead">{dict.operatorModal.subtitle}</p>

        <div className="spec-kv-grid">
          <div className="spec-kv">
            <span>PROTOCOL</span>
            <strong>v{RGS_INTEGRATION_SPEC.protocolVersion}</strong>
          </div>
          <div className="spec-kv">
            <span>GAME CODE</span>
            <strong>{RGS_INTEGRATION_SPEC.gameCode}</strong>
          </div>
          <div className="spec-kv">
            <span>TARGET RTP</span>
            <strong>{RGS_INTEGRATION_SPEC.targetRtpRange}</strong>
          </div>
          <div className="spec-kv">
            <span>VOLATILITY</span>
            <strong>{RGS_INTEGRATION_SPEC.volatilityProfile}</strong>
          </div>
        </div>

        <section className="spec-section">
          <h2>{dict.operatorModal.standaloneRouteTitle}</h2>
          <p className="spec-lead">{dict.operatorModal.standaloneRouteDesc}</p>
        </section>

        <section className="spec-section">
          <h2>WHITE-LABEL CAPABILITIES</h2>
          <div className="spec-kv-grid">
            {dict.operatorModal.pillars.map((pillar) => (
              <div key={pillar.title} className="spec-kv">
                <strong style={{ color: 'var(--cyan)', marginBottom: 4 }}>{pillar.title}</strong>
                <span style={{ fontFamily: 'var(--font-body)', fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {pillar.body}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="spec-section">
          <h2>{dict.operatorModal.contractTitle}</h2>
          <pre className="code-block">
            <code>{CONTRACT_SNIPPET}</code>
          </pre>
        </section>

        <p className="notice-box">{dict.operatorModal.honestNote}</p>
      </div>

      <div className="dialog-foot">
        <button type="button" className="btn-truss" onClick={onClose}>
          {dict.operatorModal.close}
        </button>
        <button
          type="button"
          className="btn-gold"
          onClick={() => {
            onClose();
            onLaunchStandalone();
          }}
        >
          <PlayIcon size={16} />
          <span>{dict.operatorModal.openStandaloneCta}</span>
        </button>
      </div>
    </dialog>
  );
}
