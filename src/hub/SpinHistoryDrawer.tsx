import { useId } from 'react';
import type { Locale, SpinHistoryEntry } from '../core/contracts';
import { formatCompactTime, formatCredits, getDictionary } from '../core/i18n';
import { CloseIcon, PlusIcon } from '../games/aetherland/vfx';
import { useModalDialog } from './useModalDialog';

export interface SpinHistoryDrawerProps {
  open: boolean;
  balance: number;
  history: SpinHistoryEntry[];
  locale: Locale;
  onClose: () => void;
  onTopUp: () => void;
}

export function SpinHistoryDrawer({
  open,
  balance,
  history,
  locale,
  onClose,
  onTopUp,
}: SpinHistoryDrawerProps) {
  const dict = getDictionary(locale);
  const titleId = useId();
  const dialogRef = useModalDialog(open, onClose);

  const biggestWin = history.reduce((max, item) => Math.max(max, item.totalWin), 0);

  return (
    <dialog
      ref={dialogRef}
      className="pulse-dialog pulse-dialog--drawer"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-head">
        <h1 id={titleId} className="dialog-title">
          {dict.history.title}
        </h1>
        <button
          type="button"
          className="dialog-close"
          onClick={onClose}
          aria-label={dict.history.close}
          autoFocus
        >
          <CloseIcon size={18} />
        </button>
      </div>

      <div className="dialog-body">
        <p className="spec-lead">{dict.history.subtitle}</p>

        <div className="history-summary">
          <div className="spec-kv">
            <span>{dict.cabinet.balance}</span>
            <strong style={{ color: 'var(--gold)' }}>{formatCredits(balance, locale)}</strong>
          </div>
          <div className="spec-kv">
            <span>ROUNDS</span>
            <strong>{history.length}</strong>
          </div>
          <div className="spec-kv">
            <span>TOP WIN</span>
            <strong style={{ color: 'var(--cyan)' }}>{formatCredits(biggestWin, locale)}</strong>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="history-empty">{dict.history.empty}</div>
        ) : (
          <div className="history-list">
            {history.map((entry) => (
              <div key={entry.id} className="history-row">
                <div className="history-row-top">
                  <span style={{ color: 'var(--text-muted)' }}>
                    {formatCompactTime(entry.timestamp, locale)}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {entry.triggeredFreeSpins && (
                      <span className="history-tier history-tier--EUPHORIA">
                        {dict.history.freeSpinsTag}
                      </span>
                    )}
                    <span className={`history-tier history-tier--${entry.winTier}`}>
                      {entry.winTier === 'NONE' ? 'NO WIN' : entry.winTier}
                    </span>
                  </div>
                </div>

                <div className="history-row-bot">
                  <span>
                    {dict.history.colBet}: <strong>{formatCredits(entry.bet, locale)}</strong>
                  </span>
                  <span>
                    {dict.history.colMult}: <strong style={{ color: 'var(--cyan)' }}>x{entry.maxMultiplier}</strong>
                  </span>
                  <span>
                    {dict.history.colWin}:{' '}
                    <strong style={{ color: entry.totalWin > 0 ? 'var(--gold)' : 'var(--text-secondary)' }}>
                      {formatCredits(entry.totalWin, locale)}
                    </strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="dialog-foot">
        <button type="button" className="btn-cyan" onClick={onTopUp}>
          <PlusIcon size={14} />
          <span>{dict.history.topUpCta}</span>
        </button>
        <button type="button" className="btn-truss" onClick={onClose}>
          {dict.history.close}
        </button>
      </div>
    </dialog>
  );
}
