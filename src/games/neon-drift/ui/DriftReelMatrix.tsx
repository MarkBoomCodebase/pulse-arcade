import type { RefObject } from 'react';
import type { AnticipationKind } from '../../../core/anticipation';
import type { Locale } from '../../../core/contracts';
import { formatCredits, getDictionary } from '../../../core/i18n';
import type { DriftGridMatrix, DriftPaylineWin } from '../types';
import {
  DRIFT_SYMBOL_TIER,
  DriftBeams,
  DriftSymbolArt,
  DriftVfxCanvas,
  SlipstreamPillarArt,
  type DriftVfxHandle,
} from '../vfx';

export interface DriftReelMatrixProps {
  grid: DriftGridMatrix;
  spinningCols: readonly boolean[];
  landingCols: readonly boolean[];
  anticipationCol: number | null;
  anticipationLabel?: string | null;
  anticipationKind?: AnticipationKind | null;
  syncedCols: [number, number] | null;
  expandedWildCols: ReadonlySet<number>;
  winningPositions: ReadonlySet<string>;
  clearingPositions: ReadonlySet<string>;
  droppingPositions: ReadonlySet<string>;
  activeWins: DriftPaylineWin[];
  isHyperTunnel: boolean;
  stepToast: { text: string; variant: 'win' | 'encore' | 'freespins' } | null;
  locale: Locale;
  driftVfxRef?: RefObject<DriftVfxHandle | null>;
}

const LANE_TAGS = ['L1', 'NOS', 'NOS', 'NOS', 'L5'] as const;

function RumbleCurb({ side }: { side: 'left' | 'right' }) {
  return (
    <svg
      className={`drift-curb drift-curb--${side}`}
      viewBox="0 0 6 240"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
        <rect
          key={i}
          x="0"
          y={i * 20}
          width="6"
          height="14"
          fill={i % 2 === 0 ? '#FF4D1A' : '#00F0FF'}
          fillOpacity={i % 2 === 0 ? 0.58 : 0.42}
        />
      ))}
    </svg>
  );
}

export function DriftReelMatrix({
  grid,
  spinningCols,
  landingCols,
  anticipationCol,
  anticipationLabel,
  anticipationKind,
  syncedCols,
  expandedWildCols,
  winningPositions,
  clearingPositions,
  droppingPositions,
  activeWins,
  isHyperTunnel,
  stepToast,
  locale,
  driftVfxRef,
}: DriftReelMatrixProps) {
  const dict = getDictionary(locale);

  return (
    <div className="drift-reel-stage">
      <div
        className={`drift-reel-frame${isHyperTunnel ? ' is-hypertunnel' : ''}${
          anticipationCol !== null ? ' is-teasing' : ''
        }`}
        role="region"
        aria-label="5 by 4 neon drift highway reel matrix"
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
        <RumbleCurb side="left" />
        <RumbleCurb side="right" />

        {/* 5 Highway Lane Telemetry Markers */}
        <div className="drift-lane-headers" aria-hidden="true">
          {LANE_TAGS.map((tag, idx) => (
            <span
              key={idx}
              className={`drift-lane-tag${idx >= 1 && idx <= 3 ? ' is-nos-lane' : ''}`}
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Fused Twin-Lane TANDEM SYNC Bridge */}
        {syncedCols && (
          <div
            className="tandem-sync-bridge"
            style={{
              left: `calc(12px + (100% - 24px) * ${syncedCols[0] / 5})`,
              width: `calc((100% - 24px) * 0.4)`,
            }}
            aria-label={dict.drift.tandemSyncActive}
          >
            <span className="tandem-sync-badge">{dict.drift.tandemSync}</span>
          </div>
        )}

        {grid.map((colSymbols, colIdx) => {
          const isSpinning = Boolean(spinningCols[colIdx]);
          const isLanding = Boolean(landingCols[colIdx]);
          const isAnticipation = anticipationCol === colIdx;
          const isNosLane = colIdx >= 1 && colIdx <= 3;
          const isExpandedWild = expandedWildCols.has(colIdx);

          const colClass = [
            'drift-col',
            isNosLane ? 'is-nos-lane' : '',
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
                const isNos = !isSpinning && symbol === 'NOS';
                const isApex = !isSpinning && symbol === 'APEX';
                const isHigh = !isSpinning && DRIFT_SYMBOL_TIER[symbol] === 'high';

                const cellClass = [
                  'drift-cell',
                  isHigh ? 'is-high-pod' : '',
                  isWinning ? 'is-winning' : '',
                  isNos ? 'is-nos-wild' : '',
                  isApex ? 'is-apex-scatter' : '',
                  isClearing ? 'is-clearing' : '',
                  isDropping ? 'is-dropping' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <div key={key} className={cellClass}>
                    <div className="drift-cell-core">
                      <DriftSymbolArt
                        symbol={symbol}
                        size="100%"
                        winning={isWinning || isExpandedWild}
                        style={{ maxWidth: '100%', maxHeight: '100%' }}
                      />
                    </div>
                  </div>
                );
              })}

              {/* Full-Lane Fused 4-Row SLIPSTREAM NOS Vertical Pillar */}
              {isExpandedWild && (
                <div className="slipstream-pillar" aria-label={dict.drift.slipstreamWild}>
                  <SlipstreamPillarArt className="slipstream-pillar-svg" />
                </div>
              )}
            </div>
          );
        })}

        <div className="drift-beams-layer">
          <DriftBeams
            wins={activeWins}
            cols={5}
            rows={4}
            gapX={6}
            gapY={5}
            showPayoutBadges
            formatPayout={(amt) => `+${formatCredits(amt, locale)}`}
          />
        </div>

        <DriftVfxCanvas
          ref={driftVfxRef}
          cols={5}
          rows={4}
          gapX={6}
          gapY={5}
          paddingX={12}
          paddingY={14}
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
