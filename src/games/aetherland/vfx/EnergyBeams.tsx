import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import type { PaylineWin } from '../types';

export const ENERGY_BEAM_PALETTE: readonly string[] = [
  '#00F0FF',
  '#FFB830',
  '#FF2A7A',
  '#5CE1FF',
  '#FFD166',
  '#7C5CFF',
];

export interface EnergyBeamsProps {
  wins: PaylineWin[];
  cols?: number;
  rows?: number;
  /** Optional horizontal CSS grid gap in px for exact cell-center alignment (default 0). */
  gapX?: number;
  /** Optional vertical CSS grid gap in px for exact cell-center alignment (default 0). */
  gapY?: number;
  /** Optional inner container horizontal padding in px (default 0). */
  paddingX?: number;
  /** Optional inner container vertical padding in px (default 0). */
  paddingY?: number;
  /** Highlight a single payline index while dimming others, or null/undefined to show all. */
  activeLineIndex?: number | null;
  /** Optional color overrides by payline index (array or map). */
  accentColors?: readonly string[] | Record<number, string>;
  /** Render floating payout pill badges over winning lines (default true). */
  showPayoutBadges?: boolean;
  /** Custom numeric payout formatter (default `+{n.toFixed(2)}`). */
  formatPayout?: (amount: number) => string;
  className?: string;
  style?: CSSProperties;
}

function resolveLineColor(
  lineIndex: number,
  accentColors?: readonly string[] | Record<number, string>,
): string {
  if (accentColors) {
    if (Array.isArray(accentColors)) {
      const fromArr = accentColors[lineIndex % accentColors.length];
      if (fromArr) return fromArr;
    } else {
      const fromMap = (accentColors as Record<number, string>)[lineIndex];
      if (fromMap) return fromMap;
    }
  }
  return ENERGY_BEAM_PALETTE[Math.abs(lineIndex) % ENERGY_BEAM_PALETTE.length];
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
 * Generates a deterministic high-frequency jagged electric plasma arc weaving
 * tightly around the straight payline segments between winning cell centers.
 */
function buildElectricArcPath(
  points: ReadonlyArray<{ x: number; y: number }>,
  seed: number,
  amplitude: number,
  subdivisions = 6,
): string {
  if (points.length < 2) return '';
  const cmds: string[] = [`M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`];

  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    // Perpendicular unit normal for electric plasma deflection
    const nx = -dy / len;
    const ny = dx / len;

    for (let s = 1; s <= subdivisions; s += 1) {
      const t = s / subdivisions;
      const bx = a.x + dx * t;
      const by = a.y + dy * t;
      if (s === subdivisions) {
        cmds.push(`L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
      } else {
        // Envelope tapers cleanly to 0 at cell centers so arcs lock onto junction nodes
        const env = Math.sin(t * Math.PI);
        const h1 = Math.sin((i * 11 + s * 3.7 + seed * 5.3) * 1.9);
        const h2 = Math.cos((i * 7 + s * 6.1 - seed * 3.1) * 2.3);
        const offset = (h1 * 0.65 + h2 * 0.35) * amplitude * env;
        cmds.push(
          `L ${(bx + nx * offset).toFixed(1)} ${(by + ny * offset).toFixed(1)}`,
        );
      }
    }
  }
  return cmds.join(' ');
}

/**
 * Living Electric Plasma Energy Beams connecting winning symbols along active
 * 5x3 paylines with animated jagged plasma filaments, racing comet flares,
 * rotating diamond starburst impact rings, and crisp jewel payout callouts.
 */
export function EnergyBeams({
  wins,
  cols = 5,
  rows = 3,
  gapX = 0,
  gapY = 0,
  paddingX = 0,
  paddingY = 0,
  activeLineIndex = null,
  accentColors,
  showPayoutBadges = true,
  formatPayout = defaultFormatPayout,
  className,
  style,
}: EnergyBeamsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ width: number; height: number }>({
    width: 500,
    height: 300,
  });

  const rawId = useId();
  const uid = `beam-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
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

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => updateSize());
      observer.observe(el);
      return () => observer.disconnect();
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', updateSize);
      return () => window.removeEventListener('resize', updateSize);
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

  const bracketInset = Math.min(cellW, cellH) * 0.38;
  const bracketLen = Math.max(7, Math.min(cellW, cellH) * 0.16);
  const nodeRingRadius = Math.max(11, Math.min(cellW, cellH) * 0.24);
  const diamondRadius = Math.max(13, Math.min(cellW, cellH) * 0.26);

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
            animation: ${uid}-enter 220ms cubic-bezier(0.16, 1, 0.3, 1) both;
          }
          .${uid}-comet {
            animation: ${uid}-flow 560ms linear infinite;
          }
          .${uid}-arc-a {
            animation: ${uid}-arc-flow 460ms linear infinite;
          }
          .${uid}-arc-b {
            animation: ${uid}-arc-flow-rev 620ms linear infinite;
          }
          .${uid}-node-ring {
            transform-box: fill-box;
            transform-origin: center;
            animation: ${uid}-ring 860ms ease-out infinite;
          }
          .${uid}-star-spin {
            transform-box: fill-box;
            transform-origin: center;
            animation: ${uid}-spin 2800ms linear infinite;
          }
          .${uid}-badge-pop {
            transform-box: fill-box;
            transform-origin: center;
            animation: ${uid}-pop 300ms cubic-bezier(0.16, 1, 0.3, 1) both;
          }
        }
        @keyframes ${uid}-enter {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        @keyframes ${uid}-flow {
          0% { stroke-dashoffset: 84; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes ${uid}-arc-flow {
          0% { stroke-dashoffset: 68; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes ${uid}-arc-flow-rev {
          0% { stroke-dashoffset: 0; }
          100% { stroke-dashoffset: 76; }
        }
        @keyframes ${uid}-ring {
          0% { transform: scale(0.76); opacity: 0.95; }
          68% { transform: scale(1.32); opacity: 0.3; }
          100% { transform: scale(1.44); opacity: 0; }
        }
        @keyframes ${uid}-spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes ${uid}-pop {
          0% { transform: scale(0.72); opacity: 0; }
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
            <feGaussianBlur stdDeviation="5.5" result="blurWide" />
            <feGaussianBlur stdDeviation="2.0" result="blurTight" />
            <feMerge>
              <feMergeNode in="blurWide" />
              <feMergeNode in="blurTight" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <radialGradient id={`${uid}-node-core`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
        </defs>

        {wins.map((win, winIdx) => {
          if (!win.positions || win.positions.length === 0) return null;

          const color = resolveLineColor(win.lineIndex, accentColors);
          const isDimmed =
            activeLineIndex !== null &&
            activeLineIndex !== undefined &&
            activeLineIndex !== win.lineIndex;

          const sortedPositions = [...win.positions].sort((a, b) => a.col - b.col);
          const points = sortedPositions.map((pos) => cellCenter(pos.col, pos.row));
          const pathData = points
            .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
            .join(' ');

          // Twin high-frequency jagged electric plasma filaments hugging the core laser
          const arcA = buildElectricArcPath(points, win.lineIndex + 1.3, 8.5, 7);
          const arcB = buildElectricArcPath(points, win.lineIndex + 7.9, 6.2, 6);

          // Non-overlapping anchor for payout badge pill
          const midIdx = Math.floor((sortedPositions.length - 1) / 2);
          const midPos = sortedPositions[midIdx];
          const midKey = `${midPos.col}:${midPos.row}`;
          const stackIdx = badgeCellCounts.get(midKey) ?? 0;
          badgeCellCounts.set(midKey, stackIdx + 1);

          const rawMid = points[midIdx];
          const payoutAmount =
            win.multipliedPayout > 0 ? win.multipliedPayout : win.basePayout;
          const badgeText = formatPayout(payoutAmount);
          const pillWidth = Math.max(72, badgeText.length * 8.6 + 26);
          const pillHeight = 26;
          const offsetY =
            stackIdx === 0
              ? 0
              : (stackIdx % 2 === 1 ? -1 : 1) * Math.ceil(stackIdx / 2) * (pillHeight + 5);

          const badgeX = Math.max(
            pillWidth * 0.5 + 6,
            Math.min(width - pillWidth * 0.5 - 6, rawMid.x),
          );
          const badgeY = Math.max(
            pillHeight * 0.5 + 6,
            Math.min(height - pillHeight * 0.5 - 6, rawMid.y + offsetY),
          );

          const delayMs = Math.min(420, winIdx * 70);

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
              {points.length > 1 && (
                <>
                  {/* Layer 1: Wide outer electric plasma glow bloom */}
                  <path
                    d={pathData}
                    stroke={color}
                    strokeWidth={15}
                    strokeOpacity={0.34}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    filter={`url(#${uid}-glow)`}
                  />

                  {/* Layer 2: Primary glowing laser conduit */}
                  <path
                    d={pathData}
                    stroke={color}
                    strokeWidth={5.6}
                    strokeOpacity={0.92}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Layer 3: Animated jagged electric plasma filaments */}
                  <path
                    d={arcA}
                    className={`${uid}-arc-a`}
                    stroke={color}
                    strokeWidth={2.4}
                    strokeDasharray="24 14 10 20"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={0.88}
                    filter={`url(#${uid}-glow)`}
                  />
                  <path
                    d={arcB}
                    className={`${uid}-arc-b`}
                    stroke="#FFFFFF"
                    strokeWidth={1.45}
                    strokeDasharray="14 26 8 28"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={0.85}
                  />

                  {/* Layer 4: Racing white-hot comet flare pulse */}
                  <path
                    d={pathData}
                    className={`${uid}-comet`}
                    stroke="#FFFFFF"
                    strokeWidth={3.8}
                    strokeDasharray="22 62"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={0.98}
                  />

                  {/* Layer 5: Crisp continuous white-hot center filament */}
                  <path
                    d={pathData}
                    stroke="#FFFFFF"
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={0.95}
                  />
                </>
              )}

              {/* Layer 6: Winning cell rotating diamond starburst impact rings & lock-on corners */}
              {points.map((pt, pIdx) => (
                <g key={`${win.lineIndex}-pt-${pIdx}`}>
                  {/* Soft luminous ambient halo over winning cell center */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={nodeRingRadius * 1.35}
                    fill={color}
                    fillOpacity={0.2}
                    filter={`url(#${uid}-glow)`}
                  />

                  {/* Crisp lock-on targeting corner brackets with specular ticks */}
                  <path
                    d={[
                      `M ${pt.x - bracketInset} ${pt.y - bracketInset + bracketLen} V ${pt.y - bracketInset} H ${pt.x - bracketInset + bracketLen}`,
                      `M ${pt.x + bracketInset - bracketLen} ${pt.y - bracketInset} H ${pt.x + bracketInset} V ${pt.y - bracketInset + bracketLen}`,
                      `M ${pt.x - bracketInset} ${pt.y + bracketInset - bracketLen} V ${pt.y + bracketInset} H ${pt.x - bracketInset + bracketLen}`,
                      `M ${pt.x + bracketInset - bracketLen} ${pt.y + bracketInset} H ${pt.x + bracketInset} V ${pt.y + bracketInset - bracketLen}`,
                    ].join(' ')}
                    stroke={color}
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={0.95}
                  />

                  {/* Rotating faceted diamond starburst ring */}
                  <g className={`${uid}-star-spin`}>
                    <polygon
                      points={[
                        `${pt.x},${pt.y - diamondRadius}`,
                        `${pt.x + diamondRadius},${pt.y}`,
                        `${pt.x},${pt.y + diamondRadius}`,
                        `${pt.x - diamondRadius},${pt.y}`,
                      ].join(' ')}
                      stroke={color}
                      strokeWidth={1.8}
                      strokeOpacity={0.78}
                      fill="none"
                    />
                    <polygon
                      points={[
                        `${pt.x - diamondRadius * 0.7},${pt.y - diamondRadius * 0.7}`,
                        `${pt.x + diamondRadius * 0.7},${pt.y - diamondRadius * 0.7}`,
                        `${pt.x + diamondRadius * 0.7},${pt.y + diamondRadius * 0.7}`,
                        `${pt.x - diamondRadius * 0.7},${pt.y + diamondRadius * 0.7}`,
                      ].join(' ')}
                      stroke="#F2F6FF"
                      strokeWidth={1.1}
                      strokeOpacity={0.5}
                      fill="none"
                    />
                  </g>

                  {/* Expanding circular energy shockwave ring */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={nodeRingRadius}
                    className={`${uid}-node-ring`}
                    stroke={color}
                    strokeWidth={2.4}
                    fill="none"
                  />

                  {/* Crisp 8-point double starburst energy flare */}
                  <polygon
                    points={[
                      `${pt.x},${pt.y - 12.5}`,
                      `${pt.x + 2.8},${pt.y - 2.8}`,
                      `${pt.x + 12.5},${pt.y}`,
                      `${pt.x + 2.8},${pt.y + 2.8}`,
                      `${pt.x},${pt.y + 12.5}`,
                      `${pt.x - 2.8},${pt.y + 2.8}`,
                      `${pt.x - 12.5},${pt.y}`,
                      `${pt.x - 2.8},${pt.y - 2.8}`,
                    ].join(' ')}
                    fill="#FFFFFF"
                    fillOpacity={0.96}
                  />
                  <circle cx={pt.x} cy={pt.y} r={7.5} fill={`url(#${uid}-node-core)`} />
                </g>
              ))}

              {/* Layer 7: Beveled luminous payout callout pill */}
              {showPayoutBadges && payoutAmount > 0 && !isDimmed && (
                <g transform={`translate(${badgeX.toFixed(1)}, ${badgeY.toFixed(1)})`}>
                  <g className={`${uid}-badge-pop`} style={{ animationDelay: `${delayMs + 40}ms` }}>
                    <rect
                      x={-pillWidth * 0.5 - 2}
                      y={-pillHeight * 0.5 - 2}
                      width={pillWidth + 4}
                      height={pillHeight + 4}
                      rx={14}
                      fill={color}
                      fillOpacity={0.28}
                      filter={`url(#${uid}-glow)`}
                    />
                    <rect
                      x={-pillWidth * 0.5}
                      y={-pillHeight * 0.5}
                      width={pillWidth}
                      height={pillHeight}
                      rx={13}
                      fill="#070911"
                      fillOpacity={0.96}
                      stroke={color}
                      strokeWidth={2}
                    />
                    <line
                      x1={-pillWidth * 0.34}
                      y1={-pillHeight * 0.5 + 2}
                      x2={pillWidth * 0.34}
                      y2={-pillHeight * 0.5 + 2}
                      stroke="#FFFFFF"
                      strokeOpacity={0.45}
                      strokeWidth={1.2}
                      strokeLinecap="round"
                    />
                    <text
                      x={0}
                      y={4.6}
                      textAnchor="middle"
                      fill="#FFE49E"
                      fontFamily="'JetBrains Mono', monospace"
                      fontWeight="700"
                      fontSize="13"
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
