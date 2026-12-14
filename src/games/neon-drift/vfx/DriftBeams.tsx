import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import type { DriftPaylineWin } from '../types';

export const DRIFT_BEAM_PALETTE: readonly string[] = [
  '#00F0FF',
  '#FF4D1A',
  '#FFB830',
  '#E02BFF',
  '#39FF88',
];

export interface DriftBeamsProps {
  wins: DriftPaylineWin[];
  cols?: number;
  rows?: number;
  gapX?: number;
  gapY?: number;
  paddingX?: number;
  paddingY?: number;
  activeLineIndex?: number | null;
  showPayoutBadges?: boolean;
  formatPayout?: (amount: number) => string;
  className?: string;
  style?: CSSProperties;
}

function defaultFormatPayout(amount: number): string {
  if (amount >= 1000) {
    return `+${amount.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  }
  return `+${amount.toFixed(2)}`;
}

/**
 * Offsets a polyline along its smooth averaged vertex normals to generate
 * dual parallel glowing tire-drift tracks flanking the center nitro plasma beam.
 */
function buildOffsetTrackPath(
  points: ReadonlyArray<{ x: number; y: number }>,
  offsetPx: number,
): string {
  if (points.length < 2) return '';
  const shifted: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < points.length; i += 1) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    shifted.push({
      x: points[i].x + nx * offsetPx,
      y: points[i].y + ny * offsetPx,
    });
  }

  return shifted
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

/**
 * Dual parallel glowing tire-drift light tracks + hot plasma nitro center trail
 * connecting active 5x4 Drift Beam winning coordinates.
 */
export function DriftBeams({
  wins,
  cols = 5,
  rows = 4,
  gapX = 0,
  gapY = 0,
  paddingX = 0,
  paddingY = 0,
  activeLineIndex = null,
  showPayoutBadges = true,
  formatPayout = defaultFormatPayout,
  className,
  style,
}: DriftBeamsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ width: number; height: number }>({
    width: 500,
    height: 400,
  });

  const rawId = useId();
  const uid = `dbeam-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        setSize((prev) =>
          Math.abs(prev.width - rect.width) > 0.5 ||
          Math.abs(prev.height - rect.height) > 0.5
            ? { width: rect.width, height: rect.height }
            : prev,
        );
      }
    };
    update();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => update());
      ro.observe(el);
      return () => ro.disconnect();
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    return undefined;
  }, []);

  if (!wins || wins.length === 0) {
    return (
      <div
        ref={containerRef}
        className={className}
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          ...style,
        }}
        aria-hidden="true"
      />
    );
  }

  const { width, height } = size;
  const usableW = Math.max(1, width - paddingX * 2);
  const usableH = Math.max(1, height - paddingY * 2);
  const cellW = (usableW - gapX * Math.max(0, cols - 1)) / Math.max(1, cols);
  const cellH = (usableH - gapY * Math.max(0, rows - 1)) / Math.max(1, rows);

  const cellCenter = (col: number, row: number) => ({
    x: paddingX + col * (cellW + gapX) + cellW * 0.5,
    y: paddingY + row * (cellH + gapY) + cellH * 0.5,
  });

  const badgeCellCounts = new Map<string, number>();
  const halfBoxX = cellW * 0.4;
  const halfBoxY = cellH * 0.39;
  const chamfer = Math.max(6, Math.min(cellW, cellH) * 0.16);
  const ringR = Math.max(9, Math.min(cellW, cellH) * 0.22);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'visible',
        zIndex: 8,
        ...style,
      }}
      aria-hidden="true"
    >
      <style>{`
        .${uid}-group {
          opacity: 1;
        }
        @media (prefers-reduced-motion: no-preference) {
          .${uid}-group {
            animation: ${uid}-enter 210ms cubic-bezier(0.16, 1, 0.3, 1) both;
          }
          .${uid}-tread {
            animation: ${uid}-tread-flow 520ms linear infinite;
          }
          .${uid}-comet {
            animation: ${uid}-comet-flow 480ms linear infinite;
          }
          .${uid}-ring {
            transform-box: fill-box;
            transform-origin: center;
            animation: ${uid}-pulse-ring 780ms ease-out infinite;
          }
          .${uid}-badge {
            transform-box: fill-box;
            transform-origin: center;
            animation: ${uid}-badge-in 260ms cubic-bezier(0.16, 1, 0.3, 1) both;
          }
        }
        @keyframes ${uid}-enter {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        @keyframes ${uid}-tread-flow {
          0% { stroke-dashoffset: 32; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes ${uid}-comet-flow {
          0% { stroke-dashoffset: 92; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes ${uid}-pulse-ring {
          0% { transform: scale(0.78); opacity: 0.94; }
          100% { transform: scale(1.38); opacity: 0; }
        }
        @keyframes ${uid}-badge-in {
          0% { transform: scale(0.78); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>

      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${width} ${height}`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ display: 'block', overflow: 'visible' }}
      >
        <defs>
          <filter
            id={`${uid}-glow`}
            x="-30%"
            y="-30%"
            width="160%"
            height="160%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur stdDeviation="4.5" result="blurWide" />
            <feMerge>
              <feMergeNode in="blurWide" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {wins.map((win, winIdx) => {
          if (!win.positions || win.positions.length === 0) return null;

          const color =
            win.accentColor ||
            DRIFT_BEAM_PALETTE[Math.abs(win.lineIndex) % DRIFT_BEAM_PALETTE.length];
          const isDimmed =
            activeLineIndex !== null &&
            activeLineIndex !== undefined &&
            activeLineIndex !== win.lineIndex;

          const sorted = [...win.positions].sort((a, b) => a.col - b.col);
          const pts = sorted.map((p) => cellCenter(p.col, p.row));
          const centerPath = pts
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(' ');
          const trackLeft = buildOffsetTrackPath(pts, -5.2);
          const trackRight = buildOffsetTrackPath(pts, 5.2);

          const midIdx = Math.floor((sorted.length - 1) / 2);
          const midKey = `${sorted[midIdx].col}:${sorted[midIdx].row}`;
          const stackIdx = badgeCellCounts.get(midKey) ?? 0;
          badgeCellCounts.set(midKey, stackIdx + 1);

          const payout = win.multipliedPayout > 0 ? win.multipliedPayout : win.basePayout;
          const badgeText = formatPayout(payout);
          const pillW = Math.max(70, badgeText.length * 8.4 + 26);
          const pillH = 24;
          const offsetY =
            stackIdx === 0
              ? 0
              : (stackIdx % 2 === 1 ? -1 : 1) * Math.ceil(stackIdx / 2) * (pillH + 4);

          const bx = Math.max(pillW * 0.5 + 6, Math.min(width - pillW * 0.5 - 6, pts[midIdx].x));
          const by = Math.max(
            pillH * 0.5 + 6,
            Math.min(height - pillH * 0.5 - 6, pts[midIdx].y + offsetY),
          );
          const delayMs = Math.min(360, winIdx * 65);

          return (
            <g
              key={`${win.lineIndex}-${winIdx}`}
              className={`${uid}-group`}
              style={{
                animationDelay: `${delayMs}ms`,
                opacity: isDimmed ? 0.2 : 1,
                transition: 'opacity 180ms ease-out',
              }}
            >
              {pts.length > 1 && (
                <>
                  {/* Wide Outer Drift Glow Wash */}
                  <path
                    d={centerPath}
                    stroke={color}
                    strokeWidth={16}
                    strokeOpacity={0.28}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    filter={`url(#${uid}-glow)`}
                  />

                  {/* Dual Parallel Glowing Tire-Drift Tracks with Animated Tread Dashes */}
                  <path
                    d={trackLeft}
                    className={`${uid}-tread`}
                    stroke={color}
                    strokeWidth={2.6}
                    strokeDasharray="10 6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={0.92}
                  />
                  <path
                    d={trackRight}
                    className={`${uid}-tread`}
                    stroke={color}
                    strokeWidth={2.6}
                    strokeDasharray="10 6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={0.92}
                  />

                  {/* Hot Center Nitro Plasma Core */}
                  <path
                    d={centerPath}
                    stroke={color}
                    strokeWidth={4.2}
                    strokeOpacity={0.85}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Racing Bright Nitro Spark Comet */}
                  <path
                    d={centerPath}
                    className={`${uid}-comet`}
                    stroke="#F2F6FF"
                    strokeWidth={3.2}
                    strokeDasharray="24 68"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={0.98}
                  />

                  {/* Razor White-Hot Center Filament */}
                  <path
                    d={centerPath}
                    stroke="#F2F6FF"
                    strokeWidth={1.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={0.92}
                  />
                </>
              )}

              {/* Winning Cell Chamfered Motorsport Lock Frames & Starburst Nodes */}
              {pts.map((pt, pIdx) => (
                <g key={`${win.lineIndex}-pt-${pIdx}`}>
                  {/* Chamfered 45-degree speed-pod reticle matching cell geometry */}
                  <polygon
                    points={[
                      `${pt.x - halfBoxX + chamfer},${pt.y - halfBoxY}`,
                      `${pt.x + halfBoxX},${pt.y - halfBoxY}`,
                      `${pt.x + halfBoxX},${pt.y + halfBoxY - chamfer}`,
                      `${pt.x + halfBoxX - chamfer},${pt.y + halfBoxY}`,
                      `${pt.x - halfBoxX},${pt.y + halfBoxY}`,
                      `${pt.x - halfBoxX},${pt.y - halfBoxY + chamfer}`,
                    ].join(' ')}
                    stroke={color}
                    strokeWidth={2.2}
                    strokeOpacity={0.92}
                    fill={color}
                    fillOpacity={0.1}
                  />

                  {/* Expanding Starburst Shock Ring */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={ringR}
                    className={`${uid}-ring`}
                    stroke={color}
                    strokeWidth={2.2}
                    fill="none"
                  />

                  {/* Sharp 4-Point Nitro Starburst Flare */}
                  <polygon
                    points={[
                      `${pt.x},${pt.y - 10}`,
                      `${pt.x + 2.5},${pt.y - 2.5}`,
                      `${pt.x + 10},${pt.y}`,
                      `${pt.x + 2.5},${pt.y + 2.5}`,
                      `${pt.x},${pt.y + 10}`,
                      `${pt.x - 2.5},${pt.y + 2.5}`,
                      `${pt.x - 10},${pt.y}`,
                      `${pt.x - 2.5},${pt.y - 2.5}`,
                    ].join(' ')}
                    fill="#F2F6FF"
                    fillOpacity={0.95}
                  />
                </g>
              ))}

              {/* Skewed Chamfered Motorsport Payout Tag */}
              {showPayoutBadges && payout > 0 && !isDimmed && (
                <g transform={`translate(${bx.toFixed(1)}, ${by.toFixed(1)})`}>
                  <g className={`${uid}-badge`} style={{ animationDelay: `${delayMs + 35}ms` }}>
                    <polygon
                      points={[
                        `${-pillW * 0.5 + 6},${-pillH * 0.5}`,
                        `${pillW * 0.5},${-pillH * 0.5}`,
                        `${pillW * 0.5 - 6},${pillH * 0.5}`,
                        `${-pillW * 0.5},${pillH * 0.5}`,
                      ].join(' ')}
                      fill="#070911"
                      fillOpacity={0.96}
                      stroke={color}
                      strokeWidth={2}
                    />
                    <text
                      x={0}
                      y={4.5}
                      textAnchor="middle"
                      fill="#FFE49E"
                      fontFamily="'JetBrains Mono', monospace"
                      fontWeight="700"
                      fontSize="12.5"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {badgeText}
                    </text>
                  </g>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
