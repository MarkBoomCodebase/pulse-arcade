import type { RefObject } from 'react';
import type { AnticipationKind } from '../../../core/anticipation';
import type { Locale } from '../../../core/contracts';
import { formatCredits } from '../../../core/i18n';
import { PAYLINE_COLORS } from '../math';
import type { GridMatrix, PaylineWin } from '../types';
import { EnergyBeams, ReelVfxCanvas, SymbolArt, type ReelVfxHandle } from '../vfx';

export interface ReelMatrixProps {
  grid: GridMatrix;
  spinningCols: readonly boolean[];
  landingCols: readonly boolean[];
  anticipationCol: number | null;
  anticipationLabel?: string | null;
  anticipationKind?: AnticipationKind | null;
  winningPositions: ReadonlySet<string>;
  clearingPositions: ReadonlySet<string>;
  droppingPositions: ReadonlySet<string>;
  encorePositions: ReadonlySet<string>;
  activeWins: PaylineWin[];
  isFreeSpins: boolean;
  stepToast: { text: string; variant: 'win' | 'encore' | 'freespins' } | null;
  locale: Locale;
  reelVfxRef?: RefObject<ReelVfxHandle | null>;
}

export function ReelMatrix({
  grid,
  spinningCols,
  landingCols,
  anticipationCol,
  anticipationLabel,
  anticipationKind,
  winningPositions,
  clearingPositions,
  droppingPositions,
  encorePositions,
  activeWins,
  isFreeSpins,
  stepToast,
  locale,
  reelVfxRef,
}: ReelMatrixProps) {
  return (
    <div className="reel-stage">
      <div
        className={`reel-frame${isFreeSpins ? ' is-freespins' : ''}${
          anticipationCol !== null ? ' is-teasing' : ''
        }`}
        role="region"
        aria-label="5 by 3 slot reel matrix"
      >
        {anticipationLabel && anticipationKind && (
          <div
            className={`pulse-tease-banner pulse-tease-banner--${anticipationKind}`}
            role="status"
          >
            <span className="pulse-tease-dot" aria-hidden="true" />
            <span>{anticipationLabel}</span>
          </div>
        )}
        {grid.map((colSymbols, colIdx) => {
          const isSpinning = Boolean(spinningCols[colIdx]);
          const isLanding = Boolean(landingCols[colIdx]);
          const isAnticipation = anticipationCol === colIdx;

          const colClass = [
            'reel-col',
            isSpinning ? 'is-spinning' : '',
            isLanding ? 'is-landing' : '',
            isAnticipation ? 'is-anticipation' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <div key={colIdx} className={colClass}>
              {colSymbols.map((symbol, rowIdx) => {
                const key = `${colIdx}:${rowIdx}`;
                const isWinning = winningPositions.has(key);
                const isClearing = clearingPositions.has(key);
                const isDropping = droppingPositions.has(key);
                const isEncore = encorePositions.has(key);
                const isWild = !isSpinning && symbol === 'WILD';
                const isScatter = !isSpinning && symbol === 'SCATTER';

                const cellClass = [
                  'reel-cell',
                  isWinning ? 'is-winning' : '',
                  isWild ? 'is-wild' : '',
                  isScatter ? 'is-scatter' : '',
                  isClearing ? 'is-clearing' : '',
                  isDropping ? 'is-dropping' : '',
                  isEncore ? 'is-encore-wild' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <div key={key} className={cellClass}>
                    <SymbolArt
                      symbol={symbol}
                      size="100%"
                      winning={isWinning || isEncore}
                      style={{ maxWidth: '100%', maxHeight: '100%' }}
                    />
                  </div>
                );
              })}
            </div>
          );
        })}

        <div className="reel-beams-layer">
          <EnergyBeams
            wins={activeWins}
            cols={5}
            rows={3}
            gapX={5}
            gapY={5}
            accentColors={PAYLINE_COLORS}
            showPayoutBadges
            formatPayout={(amt) => `+${formatCredits(amt, locale)}`}
          />
        </div>

        <ReelVfxCanvas
          ref={reelVfxRef}
          cols={5}
          rows={3}
          gapX={5}
          gapY={5}
          paddingX={7}
          paddingY={7}
        />

        {stepToast && (
          <div
            className={`cascade-toast${
              stepToast.variant !== 'win' ? ' cascade-toast--encore' : ''
            }`}
            role="status"
            aria-live="polite"
          >
            {stepToast.text}
          </div>
        )}
      </div>
    </div>
  );
}
