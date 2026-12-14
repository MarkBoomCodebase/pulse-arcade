import { useId, type CSSProperties, type SVGProps } from 'react';
import type { DriftSymbolId } from '../types';

export interface DriftSymbolArtProps {
  symbol: DriftSymbolId;
  size?: number | string;
  winning?: boolean;
  className?: string;
  style?: CSSProperties;
}

export const DRIFT_SYMBOL_ACCENTS: Record<DriftSymbolId, string> = {
  NOS: '#00F0FF',
  APEX: '#FF2A7A',
  TURBO: '#FF4D1A',
  RIM: '#FFB830',
  ENGINE: '#FFB830',
  HELMET: '#00F0FF',
  GT: '#FFB830',
  RS: '#FF4D1A',
  V8: '#00F0FF',
  S1: '#E02BFF',
};

export const DRIFT_SYMBOL_TIER: Record<DriftSymbolId, 'special' | 'high' | 'low'> = {
  NOS: 'special',
  APEX: 'special',
  TURBO: 'high',
  RIM: 'high',
  ENGINE: 'high',
  HELMET: 'high',
  GT: 'low',
  RS: 'low',
  V8: 'low',
  S1: 'low',
};

// ---------------------------------------------------------------------------
// Cockpit HUD Racing Icons (matching unified 24x24 authored SVG stroke weight)
// ---------------------------------------------------------------------------

export interface DriftHudIconProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  size?: number | string;
  strokeWidth?: number;
}

const hudIconBase = (size: number | string, strokeWidth: number): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
});

export function GaugeIcon({ size = 20, strokeWidth = 1.9, ...rest }: DriftHudIconProps) {
  return (
    <svg {...hudIconBase(size, strokeWidth)} {...rest}>
      <path d="M4.2 17.8a9 9 0 1 1 15.6 0" />
      <path d="M12 14l4.8-5.2" />
      <circle cx="12" cy="14" r="1.8" fill="currentColor" stroke="none" />
      <line x1="7" y1="17.8" x2="17" y2="17.8" />
    </svg>
  );
}

export function FlameTurboIcon({ size = 20, strokeWidth = 1.9, ...rest }: DriftHudIconProps) {
  return (
    <svg {...hudIconBase(size, strokeWidth)} {...rest}>
      <circle cx="10.5" cy="12.5" r="6.5" />
      <circle cx="10.5" cy="12.5" r="2.2" />
      <path d="M10.5 6h8.5v4.5h-3" />
      <path d="M18.5 13.5c1.5 1.1 2.2 2.4 2 4-1.5-.3-2.6-1-3.4-2.1" />
    </svg>
  );
}

export function TireIcon({ size = 20, strokeWidth = 1.9, ...rest }: DriftHudIconProps) {
  return (
    <svg {...hudIconBase(size, strokeWidth)} {...rest}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <line x1="12" y1="7" x2="12" y2="10.5" />
      <line x1="16.3" y1="14.5" x2="13.3" y2="12.8" />
      <line x1="7.7" y1="14.5" x2="10.7" y2="12.8" />
    </svg>
  );
}

export function NitroBoltIcon({ size = 20, strokeWidth = 1.9, ...rest }: DriftHudIconProps) {
  return (
    <svg {...hudIconBase(size, strokeWidth)} {...rest}>
      <polygon points="13.8 2.2 5.2 13 11.2 13 9.8 21.8 18.8 11 12.8 11 13.8 2.2" />
      <line x1="3.5" y1="7" x2="6.5" y2="7" />
      <line x1="17.5" y1="17" x2="20.5" y2="17" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Full-Lane Fused 4-Row Vertical SLIPSTREAM NOS Expanding Wild Pillar SVG
// ---------------------------------------------------------------------------

export interface SlipstreamPillarArtProps {
  className?: string;
  style?: CSSProperties;
}

/**
 * Full-lane 4-row vertical fused NOS Overdrive Pillar rendered when Slipstream
 * Expanding Wild blasts across an entire column (120x480 aspect).
 */
export function SlipstreamPillarArt({ className, style }: SlipstreamPillarArtProps) {
  const rawId = useId();
  const id = `pillar-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 120 480"
      preserveAspectRatio="none"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ display: 'block', ...style }}
      role="img"
      aria-label="SLIPSTREAM NOS WILD"
    >
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="480" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#041932" />
          <stop offset="22%" stopColor="#083B66" />
          <stop offset="50%" stopColor="#051E3E" />
          <stop offset="80%" stopColor="#0B4C7D" />
          <stop offset="100%" stopColor="#071124" />
        </linearGradient>
        <linearGradient id={`${id}-core`} x1="60" y1="0" x2="60" y2="480" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00F0FF" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#F2F6FF" stopOpacity="0.88" />
          <stop offset="68%" stopColor="#00F0FF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#FFB830" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id={`${id}-tank`} x1="30" y1="140" x2="90" y2="340" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A6FBFF" />
          <stop offset="35%" stopColor="#00D9F5" />
          <stop offset="78%" stopColor="#0066A8" />
          <stop offset="100%" stopColor="#062852" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="16" y1="18" x2="104" y2="462" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF5CC" />
          <stop offset="50%" stopColor="#FFB830" />
          <stop offset="100%" stopColor="#FF4D1A" />
        </linearGradient>
      </defs>

      {/* Chamfered Full-Lane Speed Conduit Chassis */}
      <polygon
        points="14,4 116,4 116,466 106,476 4,476 4,14"
        fill={`url(#${id}-bg)`}
        stroke="#00F0FF"
        strokeWidth="3.2"
      />

      {/* Twin Vertical Plasma Energy Rails */}
      <line x1="14" y1="18" x2="14" y2="462" stroke="#00F0FF" strokeWidth="3" strokeOpacity="0.85" />
      <line x1="106" y1="18" x2="106" y2="462" stroke="#00F0FF" strokeWidth="3" strokeOpacity="0.85" />
      <rect x="46" y="16" width="28" height="448" fill={`url(#${id}-core)`} fillOpacity="0.22" />

      {/* Ascending Speed Chevrons (Top & Bottom Boost Thrusters) */}
      <g stroke="#00F0FF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="30,54 60,26 90,54" />
        <polyline points="30,82 60,54 90,82" stroke="#F2F6FF" />
        <polyline points="30,110 60,82 90,110" strokeOpacity="0.7" />
        <polyline points="30,410 60,382 90,410" strokeOpacity="0.7" />
        <polyline points="30,438 60,410 90,438" stroke="#FFB830" />
        <polyline points="30,462 60,436 90,462" stroke="#FF4D1A" />
      </g>

      {/* Towering Twin Pressurized NOS Cylinder Core */}
      <rect x="26" y="156" width="30" height="168" rx="13" fill={`url(#${id}-tank)`} stroke="#F2F6FF" strokeWidth="2.2" />
      <rect x="64" y="156" width="30" height="168" rx="13" fill={`url(#${id}-tank)`} stroke="#F2F6FF" strokeWidth="2.2" />
      <rect x="31" y="166" width="7" height="146" rx="3.5" fill="#F2F6FF" fillOpacity="0.45" />
      <rect x="69" y="166" width="7" height="146" rx="3.5" fill="#F2F6FF" fillOpacity="0.45" />

      {/* Brass Valves & Pressure Gauge Bridge */}
      <rect x="35" y="140" width="12" height="18" rx="3" fill={`url(#${id}-gold)`} />
      <rect x="73" y="140" width="12" height="18" rx="3" fill={`url(#${id}-gold)`} />
      <path d="M41 142 H79" stroke="#F2F6FF" strokeWidth="3" strokeLinecap="round" />
      <circle cx="60" cy="142" r="10" fill="#070911" stroke={`url(#${id}-gold)`} strokeWidth="2.4" />
      <line x1="60" y1="142" x2="66" y2="136" stroke="#FF4D1A" strokeWidth="2.2" strokeLinecap="round" />

      {/* Diagonal Crackling Lightning Filaments */}
      <polyline
        points="22,190 48,214 34,234 86,258 68,284 98,308"
        stroke="#F2F6FF"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Crisp Motorsport SLIPSTREAM + x4 WILD Banner */}
      <polygon
        points="12,216 112,208 108,274 8,282"
        fill="#070911"
        fillOpacity="0.94"
        stroke={`url(#${id}-gold)`}
        strokeWidth="2.8"
      />
      <text
        x="60"
        y="238"
        textAnchor="middle"
        fill="#00F0FF"
        fontFamily="Unbounded, Sora, sans-serif"
        fontWeight="800"
        fontSize="11.5"
        letterSpacing="1.2"
      >
        SLIPSTREAM
      </text>
      <text
        x="60"
        y="264"
        textAnchor="middle"
        fill="#FFB830"
        fontFamily="Unbounded, Sora, sans-serif"
        fontWeight="800"
        fontSize="19"
        letterSpacing="1.6"
      >
        x4 WILD
      </text>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// 10 Aerodynamic Chamfered Motorsport Speed-Pod Automotive SVG Symbols
// ---------------------------------------------------------------------------

/**
 * 10 Jewel-Shaded Aerodynamic Motorsport SVG Symbols for NEON DRIFT TURBO (5x4).
 * Designed specifically for chamfered racing speed-pod cells with chrome/carbon/neon depth.
 */
export function DriftSymbolArt({
  symbol,
  size = '100%',
  winning = false,
  className,
  style,
}: DriftSymbolArtProps) {
  const rawId = useId();
  const id = `dsym-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const accent = DRIFT_SYMBOL_ACCENTS[symbol];

  const mergedStyle: CSSProperties = {
    display: 'block',
    flexShrink: 0,
    filter: winning
      ? `drop-shadow(0 0 9px ${accent}) brightness(1.12)`
      : 'drop-shadow(0 3px 5px rgba(3, 5, 12, 0.7))',
    transition: 'filter 180ms ease-out, transform 180ms ease-out',
    ...style,
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={mergedStyle}
      role="img"
      aria-label={symbol}
    >
      {winning && (
        <g aria-hidden="true">
          <polygon
            points="14,3 117,3 117,106 106,117 3,117 3,14"
            stroke={accent}
            strokeWidth="3"
            fill={accent}
            fillOpacity="0.14"
          />
        </g>
      )}
      {renderDriftSymbol(symbol, id)}
    </svg>
  );
}

function renderDriftSymbol(symbol: DriftSymbolId, id: string) {
  switch (symbol) {
    case 'NOS':
      return <NosWildSymbol id={id} />;
    case 'APEX':
      return <ApexScatterSymbol id={id} />;
    case 'TURBO':
      return <TwinTurboSymbol id={id} />;
    case 'RIM':
      return <ForgedRimSymbol id={id} />;
    case 'ENGINE':
      return <V12EngineSymbol id={id} />;
    case 'HELMET':
      return <DriftHelmetSymbol id={id} />;
    case 'GT':
      return <CarbonGtSymbol id={id} />;
    case 'RS':
      return <ShifterRsSymbol id={id} />;
    case 'V8':
      return <PistonV8Symbol id={id} />;
    case 'S1':
      return <SparkS1Symbol id={id} />;
  }
}

/** NOS — Twin Pressurized Cyan Nitrous Oxide Bottles + Gauge + Plasma Bolts + WILD badge */
function NosWildSymbol({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="44%" r="56%">
          <stop offset="0%" stopColor="#00F0FF" stopOpacity="0.52" />
          <stop offset="56%" stopColor="#09305C" />
          <stop offset="100%" stopColor="#070D1D" />
        </radialGradient>
        <linearGradient id={`${id}-bottle`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#063F7A" />
          <stop offset="32%" stopColor="#00F0FF" />
          <stop offset="52%" stopColor="#E5FEFF" />
          <stop offset="78%" stopColor="#0095D6" />
          <stop offset="100%" stopColor="#042447" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="16" y1="14" x2="104" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF5CC" />
          <stop offset="48%" stopColor="#FFB830" />
          <stop offset="100%" stopColor="#C46200" />
        </linearGradient>
      </defs>

      {/* Chamfered motorsport intake pod */}
      <polygon
        points="18,6 114,6 114,102 102,114 6,114 6,18"
        fill={`url(#${id}-bg)`}
        stroke="#00F0FF"
        strokeWidth="3.2"
      />
      <polygon
        points="21,11 109,11 109,99 99,109 11,109 11,21"
        stroke="#F2F6FF"
        strokeOpacity="0.32"
        strokeWidth="1.2"
      />

      {/* Left Angled Pressurized NOS Bottle */}
      <g transform="rotate(-10 42 54)">
        <rect x="28" y="28" width="26" height="58" rx="11" fill={`url(#${id}-bottle)`} stroke="#F2F6FF" strokeWidth="1.8" />
        <rect x="35" y="18" width="12" height="12" rx="2.5" fill={`url(#${id}-gold)`} />
        <rect x="31" y="15" width="20" height="4.5" rx="2" fill="#FF4D1A" />
        <rect x="29" y="46" width="24" height="15" fill="#070911" fillOpacity="0.82" />
        <text x="41" y="57.5" textAnchor="middle" fill="#00F0FF" fontFamily="Unbounded, sans-serif" fontWeight="800" fontSize="9">
          N2O
        </text>
      </g>

      {/* Right Angled Pressurized NOS Bottle */}
      <g transform="rotate(10 78 54)">
        <rect x="66" y="28" width="26" height="58" rx="11" fill={`url(#${id}-bottle)`} stroke="#F2F6FF" strokeWidth="1.8" />
        <rect x="73" y="18" width="12" height="12" rx="2.5" fill={`url(#${id}-gold)`} />
        <rect x="69" y="15" width="20" height="4.5" rx="2" fill="#FF4D1A" />
        <rect x="67" y="46" width="24" height="15" fill="#070911" fillOpacity="0.82" />
        <text x="79" y="57.5" textAnchor="middle" fill="#00F0FF" fontFamily="Unbounded, sans-serif" fontWeight="800" fontSize="9">
          N2O
        </text>
      </g>

      {/* Center Brass High-Pressure Gauge + Crackling Cyan Bolts */}
      <circle cx="60" cy="30" r="11" fill="#070911" stroke={`url(#${id}-gold)`} strokeWidth="2.4" />
      <path d="M53 33 A7.5 7.5 0 0 1 67 33" stroke="#00F0FF" strokeWidth="2" />
      <line x1="60" y1="30" x2="66" y2="24" stroke="#FF4D1A" strokeWidth="2.2" strokeLinecap="round" />
      <polyline points="14,56 32,48 26,64 60,54 94,64 88,48 106,56" stroke="#F2F6FF" strokeWidth="2.2" strokeLinejoin="round" />

      {/* Skewed Motorsport WILD Plaque */}
      <polygon
        points="16,84 110,84 102,110 8,110"
        fill="#070911"
        stroke={`url(#${id}-gold)`}
        strokeWidth="2.6"
      />
      <text
        x="59"
        y="102.5"
        textAnchor="middle"
        fill="#00F0FF"
        fontFamily="Unbounded, Sora, sans-serif"
        fontWeight="800"
        fontSize="16"
        letterSpacing="2.2"
      >
        WILD
      </text>
    </g>
  );
}

/** APEX — Checkered Finish-Line Arch + Redline Tachometer + BONUS badge */
function ApexScatterSymbol({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="48%" r="56%">
          <stop offset="0%" stopColor="#FF2A7A" stopOpacity="0.52" />
          <stop offset="56%" stopColor="#3B0B36" />
          <stop offset="100%" stopColor="#090814" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="12" y1="8" x2="108" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF5CC" />
          <stop offset="45%" stopColor="#FFB830" />
          <stop offset="100%" stopColor="#FF4D1A" />
        </linearGradient>
        <linearGradient id={`${id}-tach`} x1="20" y1="68" x2="100" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00F0FF" />
          <stop offset="52%" stopColor="#FFB830" />
          <stop offset="100%" stopColor="#FF2A7A" />
        </linearGradient>
      </defs>

      {/* Chamfered Finish Gate Frame */}
      <polygon
        points="18,6 114,6 114,102 102,114 6,114 6,18"
        fill={`url(#${id}-bg)`}
        stroke={`url(#${id}-gold)`}
        strokeWidth="3.2"
      />

      {/* Checkered Finish-Line Overhead Beam */}
      <rect x="14" y="13" width="92" height="16" rx="3" fill="#070911" stroke="#F2F6FF" strokeWidth="1.5" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
        <g key={idx}>
          <rect
            x={16 + idx * 10}
            y={idx % 2 === 0 ? 15 : 21}
            width="8"
            height="6"
            fill={idx % 2 === 0 ? '#F2F6FF' : '#FFB830'}
          />
        </g>
      ))}

      {/* Glowing Redline Tachometer Gauge */}
      <circle cx="60" cy="64" r="30" fill="#0A0E1E" stroke="#3B4C73" strokeWidth="2.2" />
      <path d="M36 74 A26 26 0 1 1 84 74" stroke={`url(#${id}-tach)`} strokeWidth="6.5" strokeLinecap="round" />
      {/* Redline danger zone highlight */}
      <path d="M77 45 A26 26 0 0 1 84 74" stroke="#FF2A7A" strokeWidth="7.5" strokeLinecap="round" />
      {/* Blazing Redline Needle */}
      <line x1="60" y1="64" x2="82" y2="54" stroke="#F2F6FF" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="60" cy="64" r="5.5" fill="#FFB830" stroke="#F2F6FF" strokeWidth="1.6" />
      <text
        x="60"
        y="78"
        textAnchor="middle"
        fill="#00F0FF"
        fontFamily="'JetBrains Mono', monospace"
        fontWeight="700"
        fontSize="9"
      >
        9.2K
      </text>

      {/* Skewed Motorsport BONUS Plaque */}
      <polygon
        points="14,84 112,84 104,110 6,110"
        fill="#24081D"
        stroke={`url(#${id}-gold)`}
        strokeWidth="2.8"
      />
      <text
        x="59"
        y="102.5"
        textAnchor="middle"
        fill="#FFF5CC"
        fontFamily="Unbounded, Sora, sans-serif"
        fontWeight="800"
        fontSize="14.5"
        letterSpacing="1.8"
      >
        BONUS
      </text>
    </g>
  );
}

/** TURBO — Gleaming Chrome & Molten-Orange Twin-Turbocharger Snail + Impeller Blades */
function TwinTurboSymbol({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-bg`} cx="48%" cy="52%" r="54%">
          <stop offset="0%" stopColor="#FF4D1A" stopOpacity="0.48" />
          <stop offset="56%" stopColor="#2A1216" />
          <stop offset="100%" stopColor="#090C18" />
        </radialGradient>
        <linearGradient id={`${id}-chrome`} x1="16" y1="16" x2="96" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="28%" stopColor="#C8D7F2" />
          <stop offset="62%" stopColor="#5D74A3" />
          <stop offset="100%" stopColor="#1D2742" />
        </linearGradient>
        <linearGradient id={`${id}-hot`} x1="50" y1="16" x2="108" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0B8" />
          <stop offset="38%" stopColor="#FFB830" />
          <stop offset="78%" stopColor="#FF4D1A" />
          <stop offset="100%" stopColor="#941704" />
        </linearGradient>
      </defs>

      <polygon
        points="18,6 114,6 114,102 102,114 6,114 6,18"
        fill={`url(#${id}-bg)`}
        stroke="#FF4D1A"
        strokeWidth="2.8"
      />

      {/* Glowing Molten Exhaust Scroll Outlet (Rear Hot Side) */}
      <path
        d="M66 20 H104 V46 H86 C94 58 94 82 76 96 C62 106 38 106 24 94 Z"
        fill={`url(#${id}-hot)`}
        stroke="#FFF0B8"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Gleaming Brushed Chrome Compressor Snail Housing */}
      <path
        d="M52 24 H96 V40 H74 C82 52 84 74 72 88 C58 102 34 102 22 86 C10 70 14 42 30 30 C37 25 44 24 52 24 Z"
        fill={`url(#${id}-chrome)`}
        stroke="#F2F6FF"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Specular curved chrome reflection arc */}
      <path
        d="M24 52 C27 36 40 28 56 28 H90"
        stroke="#FFFFFF"
        strokeOpacity="0.65"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Deep Recessed Compressor Intake Mouth */}
      <circle cx="48" cy="64" r="24" fill="#090F22" stroke="#FFB830" strokeWidth="2.8" />
      <circle cx="48" cy="64" r="19" fill="#0F1D3A" stroke="#00F0FF" strokeWidth="1.6" />

      {/* 8 Swirling Glowing Turbine Impeller Blades */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <path
          key={deg}
          d="M48 64 Q56 54 66 56"
          transform={`rotate(${deg} 48 64)`}
          stroke={deg % 90 === 0 ? '#00F0FF' : '#FFB830'}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      ))}

      {/* Machined Titanium Compressor Nut */}
      <polygon points="48,56 55,60 55,68 48,72 41,68 41,60" fill="#F2F6FF" stroke="#00F0FF" strokeWidth="1.6" />
      <circle cx="48" cy="64" r="2.6" fill="#FF4D1A" />

      {/* Boost pressure flare */}
      <path d="M98 28L108 24M98 34L110 34M98 40L106 44" stroke="#FFB830" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
}

/** RIM — 10-Spoke Forged Deep-Dish Drift Wheel + Neon Cyan Lip + Crimson Brake Caliper */
function ForgedRimSymbol({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="50%" r="54%">
          <stop offset="0%" stopColor="#FFB830" stopOpacity="0.34" />
          <stop offset="65%" stopColor="#141C33" />
          <stop offset="100%" stopColor="#070A14" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="20" y1="20" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF5CC" />
          <stop offset="45%" stopColor="#FFB830" />
          <stop offset="100%" stopColor="#9E5504" />
        </linearGradient>
        <radialGradient id={`${id}-rotor`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#465980" />
          <stop offset="72%" stopColor="#1D2742" />
          <stop offset="100%" stopColor="#0A0F1F" />
        </radialGradient>
      </defs>

      <polygon
        points="18,6 114,6 114,102 102,114 6,114 6,18"
        fill={`url(#${id}-bg)`}
        stroke="#FFB830"
        strokeWidth="2.6"
      />

      {/* Wide Slick Drift Tire Outer Profile */}
      <circle cx="60" cy="60" r="46" fill="#0B0F1B" stroke="#2D3A59" strokeWidth="3.5" />
      {/* Glowing Electric-Cyan Neon Deep-Dish Rim Lip */}
      <circle cx="60" cy="60" r="39.5" fill={`url(#${id}-rotor)`} stroke="#00F0FF" strokeWidth="3.8" />
      <circle cx="60" cy="60" r="35" stroke="#FFB830" strokeWidth="2.2" />

      {/* Hot Glowing Crimson 6-Piston Racing Brake Caliper (3 o'clock) */}
      <path
        d="M84 42 C92 50 92 70 84 78 L75 72 C80 65 80 55 75 48 Z"
        fill="#FF4D1A"
        stroke="#FFE49E"
        strokeWidth="1.6"
      />

      {/* 10 Forged Deep-Dish Y-Spokes */}
      {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg) => (
        <line
          key={deg}
          x1="60"
          y1="60"
          x2="60"
          y2="24"
          transform={`rotate(${deg} 60 60)`}
          stroke={deg % 72 === 0 ? `url(#${id}-gold)` : '#D6E2FF'}
          strokeWidth={deg % 72 === 0 ? '4.2' : '2.8'}
          strokeLinecap="round"
        />
      ))}

      {/* Center-Lock Gold Forged Hub */}
      <circle cx="60" cy="60" r="12.5" fill="#131B31" stroke={`url(#${id}-gold)`} strokeWidth="2.8" />
      <polygon points="60,52 67,56 67,64 60,68 53,64 53,56" fill="#00F0FF" stroke="#F2F6FF" strokeWidth="1.3" />
      <circle cx="60" cy="60" r="2.8" fill="#070911" />
    </g>
  );
}

/** ENGINE — Chrome & Molten-Amber V12 Twin-Intake Supercharger Engine Block */
function V12EngineSymbol({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="46%" r="56%">
          <stop offset="0%" stopColor="#FFB830" stopOpacity="0.42" />
          <stop offset="56%" stopColor="#261A16" />
          <stop offset="100%" stopColor="#080B16" />
        </radialGradient>
        <linearGradient id={`${id}-metal`} x1="20" y1="16" x2="100" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="35%" stopColor="#B8C9EB" />
          <stop offset="72%" stopColor="#4A5F8C" />
          <stop offset="100%" stopColor="#1B2542" />
        </linearGradient>
        <linearGradient id={`${id}-amber`} x1="18" y1="24" x2="102" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF4C7" />
          <stop offset="48%" stopColor="#FFB830" />
          <stop offset="100%" stopColor="#FF4D1A" />
        </linearGradient>
      </defs>

      <polygon
        points="18,6 114,6 114,102 102,114 6,114 6,18"
        fill={`url(#${id}-bg)`}
        stroke="#FFB830"
        strokeWidth="2.8"
      />

      {/* Glowing Red-Hot Exhaust Headers Sweeping Out Both Sides */}
      <path d="M22 68 C12 72 12 88 26 94" stroke="#FF4D1A" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M98 68 C108 72 108 88 94 94" stroke="#FF4D1A" strokeWidth="4.5" strokeLinecap="round" />

      {/* Cast-Aluminum V12 Lower Block & Angled Golden Valve Covers */}
      <polygon
        points="24,52 60,40 96,52 92,98 60,106 28,98"
        fill={`url(#${id}-metal)`}
        stroke="#F2F6FF"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Left & Right Angled V12 Golden Valve Covers */}
      <polygon points="18,46 54,36 52,58 22,68" fill={`url(#${id}-amber)`} stroke="#070911" strokeWidth="1.6" />
      <polygon points="102,46 66,36 68,58 98,68" fill={`url(#${id}-amber)`} stroke="#070911" strokeWidth="1.6" />

      {/* Towering Chrome Triple-Port Supercharger Blower Scoop */}
      <path
        d="M34 18 H86 L92 42 H28 L34 18 Z"
        fill={`url(#${id}-metal)`}
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* 3 Glowing Hot Intake Butterflies */}
      <circle cx="43" cy="30" r="6.5" fill="#FF4D1A" stroke="#FFF4C7" strokeWidth="1.8" />
      <circle cx="60" cy="30" r="6.5" fill="#FFB830" stroke="#FFFFFF" strokeWidth="1.8" />
      <circle cx="77" cy="30" r="6.5" fill="#FF4D1A" stroke="#FFF4C7" strokeWidth="1.8" />

      {/* Center Serpentine Supercharger Belt & Glowing Cyan Pulleys */}
      <rect x="48" y="48" width="24" height="46" rx="8" fill="#0D1323" stroke="#00F0FF" strokeWidth="2.2" />
      <circle cx="60" cy="60" r="8" fill="#1F2E52" stroke="#FFB830" strokeWidth="2.2" />
      <circle cx="60" cy="82" r="9" fill="#1F2E52" stroke="#00F0FF" strokeWidth="2.4" />
      <circle cx="60" cy="60" r="2.6" fill="#F2F6FF" />
      <circle cx="60" cy="82" r="3.2" fill="#FFB830" />
    </g>
  );
}

/** HELMET — Cyber-Fantasy Aerodynamic Racing Helmet with Mirrored Cyan-Gold Visor */
function DriftHelmetSymbol({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor="#00F0FF" stopOpacity="0.44" />
          <stop offset="56%" stopColor="#122146" />
          <stop offset="100%" stopColor="#070A16" />
        </radialGradient>
        <linearGradient id={`${id}-shell`} x1="18" y1="16" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B5C9E" />
          <stop offset="48%" stopColor="#172852" />
          <stop offset="100%" stopColor="#0A1124" />
        </linearGradient>
        <linearGradient id={`${id}-visor`} x1="48" y1="36" x2="104" y2="76" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6FFFF" />
          <stop offset="28%" stopColor="#00F0FF" />
          <stop offset="65%" stopColor="#FFB830" />
          <stop offset="100%" stopColor="#FF2A7A" />
        </linearGradient>
      </defs>

      <polygon
        points="18,6 114,6 114,102 102,114 6,114 6,18"
        fill={`url(#${id}-bg)`}
        stroke="#00F0FF"
        strokeWidth="2.8"
      />

      {/* Aggressive Rear Aero Carbon Spoiler Fin */}
      <path d="M12 46 L34 32 L40 50 L18 58 Z" fill="#FF2A7A" stroke="#F2F6FF" strokeWidth="1.6" />

      {/* Sculpted Wind-Tunnel Full-Face Helmet Shell */}
      <path
        d="M24 62 C22 36 40 18 66 18 C88 18 103 34 104 58 L106 78 C106 88 94 96 76 98 L40 96 C28 94 24 80 24 62 Z"
        fill={`url(#${id}-shell)`}
        stroke="#F2F6FF"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Racing Molten-Gold Crown Stripe */}
      <path d="M36 28 C52 20 74 20 88 28 L82 37 C68 31 50 31 38 38 Z" fill="#FFB830" />

      {/* Mirrored Iridescent Cyan-Gold-Magenta Visor */}
      <path
        d="M48 44 H98 C103 52 104 66 99 74 L56 76 C46 72 44 54 48 44 Z"
        fill={`url(#${id}-visor)`}
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Neon Highway Reflection Streaks Across Mirrored Visor */}
      <line x1="56" y1="54" x2="90" y2="48" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
      <line x1="60" y1="64" x2="84" y2="60" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.8" strokeLinecap="round" />

      {/* Chin Intake Vents + Side Pivot Pod */}
      <circle cx="42" cy="60" r="7.5" fill="#070911" stroke="#00F0FF" strokeWidth="2" />
      <circle cx="42" cy="60" r="2.6" fill="#FFB830" />
      <path d="M74 86 H94 M78 91 H92" stroke="#00F0FF" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
}

/** GT — Sculpted Carbon-Fiber Rear Aero Wing + Glowing Italic Amber GT Emblem */
function CarbonGtSymbol({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-pod`} x1="10" y1="10" x2="110" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B2608" />
          <stop offset="55%" stopColor="#1A1412" />
          <stop offset="100%" stopColor="#0A0C16" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="20" y1="40" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7D6" />
          <stop offset="45%" stopColor="#FFB830" />
          <stop offset="100%" stopColor="#D46B00" />
        </linearGradient>
      </defs>

      <polygon
        points="18,8 112,8 112,102 102,112 8,112 8,18"
        fill={`url(#${id}-pod)`}
        stroke="#FFB830"
        strokeWidth="3.2"
      />
      {/* Diagonal speed-slash reflection */}
      <polygon points="18,12 52,12 24,108 12,108 12,20" fill="#FFB830" fillOpacity="0.14" />

      {/* Sculpted Carbon-Fiber GT Rear Aero Wing Silhouette */}
      <path d="M16 24 L26 19 H94 L104 24 L98 34 H22 Z" fill="#26304A" stroke="#F2F6FF" strokeWidth="1.8" />
      <path d="M40 34 L36 48 M80 34 L84 48" stroke="#FFB830" strokeWidth="3.2" strokeLinecap="round" />

      {/* 3D Extruded Slanted GT Monogram */}
      <text
        x="62"
        y="94"
        textAnchor="middle"
        fill="#240D00"
        fontFamily="Unbounded, Sora, sans-serif"
        fontWeight="800"
        fontSize="40"
        fontStyle="italic"
      >
        GT
      </text>
      <text
        x="59"
        y="90"
        textAnchor="middle"
        fill={`url(#${id}-gold)`}
        stroke="#FFF7D6"
        strokeWidth="1.4"
        fontFamily="Unbounded, Sora, sans-serif"
        fontWeight="800"
        fontSize="40"
        fontStyle="italic"
      >
        GT
      </text>
    </g>
  );
}

/** RS — Precision 6-Speed Gated Shifter Medallion + Glowing Flame-Orange RS Emblem */
function ShifterRsSymbol({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-pod`} x1="10" y1="10" x2="110" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4A1214" />
          <stop offset="56%" stopColor="#1E0E18" />
          <stop offset="100%" stopColor="#090B16" />
        </linearGradient>
        <linearGradient id={`${id}-fire`} x1="20" y1="36" x2="100" y2="102" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0C4" />
          <stop offset="40%" stopColor="#FF7A1A" />
          <stop offset="100%" stopColor="#FF2A7A" />
        </linearGradient>
      </defs>

      <polygon
        points="18,8 112,8 112,102 102,112 8,112 8,18"
        fill={`url(#${id}-pod)`}
        stroke="#FF4D1A"
        strokeWidth="3.2"
      />
      <polygon points="74,12 108,12 108,42 84,108 62,108" fill="#FF4D1A" fillOpacity="0.14" />

      {/* Precision 6-Speed Chrome H-Gate Shifter Diagram */}
      <g stroke="#B8C9EB" strokeWidth="2.4" strokeLinecap="round">
        <line x1="26" y1="22" x2="26" y2="42" />
        <line x1="42" y1="22" x2="42" y2="42" />
        <line x1="58" y1="22" x2="58" y2="42" />
        <line x1="26" y1="32" x2="58" y2="32" />
      </g>
      <circle cx="58" cy="22" r="5.2" fill="#FF4D1A" stroke="#FFF0C4" strokeWidth="1.6" />

      {/* 3D Slanted RS Emblem */}
      <text
        x="62"
        y="95"
        textAnchor="middle"
        fill="#29040C"
        fontFamily="Unbounded, Sora, sans-serif"
        fontWeight="800"
        fontSize="40"
        fontStyle="italic"
      >
        RS
      </text>
      <text
        x="59"
        y="91"
        textAnchor="middle"
        fill={`url(#${id}-fire)`}
        stroke="#FFE4CE"
        strokeWidth="1.4"
        fontFamily="Unbounded, Sora, sans-serif"
        fontWeight="800"
        fontSize="40"
        fontStyle="italic"
      >
        RS
      </text>
    </g>
  );
}

/** V8 — Gleaming Forged Piston & Connecting Rod + Glowing Cyan V8 Emblem */
function PistonV8Symbol({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-pod`} x1="10" y1="10" x2="110" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B3B5E" />
          <stop offset="56%" stopColor="#0D1A36" />
          <stop offset="100%" stopColor="#070A16" />
        </linearGradient>
        <linearGradient id={`${id}-cyan`} x1="20" y1="36" x2="100" y2="102" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="38%" stopColor="#72F7FF" />
          <stop offset="100%" stopColor="#0089CC" />
        </linearGradient>
      </defs>

      <polygon
        points="18,8 112,8 112,102 102,112 8,112 8,18"
        fill={`url(#${id}-pod)`}
        stroke="#00F0FF"
        strokeWidth="3.2"
      />

      {/* Forged Chrome Piston Crown Silhouette Behind Badge */}
      <rect x="34" y="16" width="52" height="24" rx="4" fill="#3B4C73" stroke="#E5FEFF" strokeWidth="1.8" />
      <line x1="36" y1="23" x2="84" y2="23" stroke="#00F0FF" strokeWidth="1.8" />
      <line x1="36" y1="29" x2="84" y2="29" stroke="#FFB830" strokeWidth="1.8" />
      <rect x="54" y="40" width="12" height="14" fill="#667CA8" />

      {/* 3D Slanted V8 Emblem */}
      <text
        x="62"
        y="95"
        textAnchor="middle"
        fill="#02192E"
        fontFamily="Unbounded, Sora, sans-serif"
        fontWeight="800"
        fontSize="40"
        fontStyle="italic"
      >
        V8
      </text>
      <text
        x="59"
        y="91"
        textAnchor="middle"
        fill={`url(#${id}-cyan)`}
        stroke="#E8FFFF"
        strokeWidth="1.4"
        fontFamily="Unbounded, Sora, sans-serif"
        fontWeight="800"
        fontSize="40"
        fontStyle="italic"
      >
        V8
      </text>
    </g>
  );
}

/** S1 — Glowing Iridium Spark Plug Firing Electric Arc + Violet-Cyan S1 Emblem */
function SparkS1Symbol({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-pod`} x1="10" y1="10" x2="110" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3E166B" />
          <stop offset="56%" stopColor="#1B1038" />
          <stop offset="100%" stopColor="#080A16" />
        </linearGradient>
        <linearGradient id={`${id}-vio`} x1="20" y1="36" x2="100" y2="102" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="38%" stopColor="#F0A8FF" />
          <stop offset="100%" stopColor="#A62BFF" />
        </linearGradient>
      </defs>

      <polygon
        points="18,8 112,8 112,102 102,112 8,112 8,18"
        fill={`url(#${id}-pod)`}
        stroke="#E02BFF"
        strokeWidth="3.2"
      />

      {/* Horizontal Ceramic & Chrome Spark Plug Firing Plasma Arc at Top */}
      <rect x="20" y="21" width="38" height="14" rx="3" fill="#D6E2FF" stroke="#070911" strokeWidth="1.5" />
      <rect x="58" y="19" width="14" height="18" rx="2" fill="#FFB830" />
      <path d="M72 28 H82 L94 22 L88 30 L102 27" stroke="#00F0FF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="94" cy="27" r="3.4" fill="#F2F6FF" />

      {/* 3D Slanted S1 Emblem */}
      <text
        x="62"
        y="95"
        textAnchor="middle"
        fill="#1E0636"
        fontFamily="Unbounded, Sora, sans-serif"
        fontWeight="800"
        fontSize="40"
        fontStyle="italic"
      >
        S1
      </text>
      <text
        x="59"
        y="91"
        textAnchor="middle"
        fill={`url(#${id}-vio)`}
        stroke="#FCE8FF"
        strokeWidth="1.4"
        fontFamily="Unbounded, Sora, sans-serif"
        fontWeight="800"
        fontSize="40"
        fontStyle="italic"
      >
        S1
      </text>
    </g>
  );
}
