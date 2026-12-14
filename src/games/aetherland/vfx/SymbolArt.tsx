import { useId, type CSSProperties } from 'react';
import type { SymbolId } from '../types';

export * from './Icons';

export interface SymbolArtProps {
  symbol: SymbolId;
  size?: number | string;
  winning?: boolean;
  className?: string;
  style?: CSSProperties;
}

export const SYMBOL_ACCENT_COLORS: Record<SymbolId, string> = {
  WILD: '#00F0FF',
  SCATTER: '#FF2A7A',
  CROWN: '#FFB830',
  OWL: '#FFB830',
  SYNTH: '#00F0FF',
  PRISM: '#7C5CFF',
  A: '#FFB830',
  K: '#FF2A7A',
  Q: '#00F0FF',
  J: '#7C5CFF',
};

export const SYMBOL_TIER: Record<SymbolId, 'special' | 'high' | 'low'> = {
  WILD: 'special',
  SCATTER: 'special',
  CROWN: 'high',
  OWL: 'high',
  SYNTH: 'high',
  PRISM: 'high',
  A: 'low',
  K: 'low',
  Q: 'low',
  J: 'low',
};

/**
 * 10 Lush Jewel-Grade Bespoke Authored SVG Slot Symbols for AETHERLAND: MAIN STAGE.
 * Dimensional sculpted metallic bevels, enameled jewel depth, and specular glass
 * highlights with unique per-instance gradient IDs via useId().
 */
export function SymbolArt({
  symbol,
  size = '100%',
  winning = false,
  className,
  style,
}: SymbolArtProps) {
  const rawId = useId();
  const id = `sym-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const accent = SYMBOL_ACCENT_COLORS[symbol];

  const mergedStyle: CSSProperties = {
    display: 'block',
    flexShrink: 0,
    filter: winning
      ? `drop-shadow(0 0 10px ${accent}) brightness(1.12)`
      : 'drop-shadow(0 3px 5px rgba(3, 5, 12, 0.65))',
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
          <rect
            x="3"
            y="3"
            width="114"
            height="114"
            rx="18"
            stroke={accent}
            strokeWidth="3"
            strokeOpacity="0.96"
            fill={accent}
            fillOpacity="0.14"
          />
          <path
            d="M15 3H3V15M105 3H117V15M15 117H3V105M105 117H117V105"
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
      {renderSymbolArtwork(symbol, id)}
    </svg>
  );
}

function renderSymbolArtwork(symbol: SymbolId, id: string) {
  switch (symbol) {
    case 'WILD':
      return <WildButterfly id={id} />;
    case 'SCATTER':
      return <ScatterVinylTicket id={id} />;
    case 'CROWN':
      return <AetherCrown id={id} />;
    case 'OWL':
      return <FestivalOwl id={id} />;
    case 'SYNTH':
      return <MainstageSynth id={id} />;
    case 'PRISM':
      return <CelestialPrism id={id} />;
    case 'A':
      return <MonogramA id={id} />;
    case 'K':
      return <MonogramK id={id} />;
    case 'Q':
      return <MonogramQ id={id} />;
    case 'J':
      return <MonogramJ id={id} />;
  }
}

/** WILD — Radiant Luminous Crystalline Butterfly with golden filigree & aurora glow */
function WildButterfly({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-aura`} cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor="#00F0FF" stopOpacity="0.52" />
          <stop offset="48%" stopColor="#4F32B8" stopOpacity="0.58" />
          <stop offset="86%" stopColor="#141C3A" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#0A0F22" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="18" y1="8" x2="102" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7D6" />
          <stop offset="32%" stopColor="#FFD25A" />
          <stop offset="68%" stopColor="#E68A00" />
          <stop offset="100%" stopColor="#8F4800" />
        </linearGradient>
        <linearGradient id={`${id}-wing-u`} x1="10" y1="14" x2="60" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9EFFFF" />
          <stop offset="28%" stopColor="#00F0FF" />
          <stop offset="66%" stopColor="#7C5CFF" />
          <stop offset="100%" stopColor="#FF2A7A" />
        </linearGradient>
        <linearGradient id={`${id}-wing-ur`} x1="110" y1="14" x2="60" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9EFFFF" />
          <stop offset="28%" stopColor="#00F0FF" />
          <stop offset="66%" stopColor="#7C5CFF" />
          <stop offset="100%" stopColor="#FF2A7A" />
        </linearGradient>
        <linearGradient id={`${id}-wing-l`} x1="22" y1="60" x2="58" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF7BB2" />
          <stop offset="45%" stopColor="#FF2A7A" />
          <stop offset="100%" stopColor="#FFB830" />
        </linearGradient>
        <linearGradient id={`${id}-plaque`} x1="20" y1="84" x2="100" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B1034" />
          <stop offset="50%" stopColor="#1A0B24" />
          <stop offset="100%" stopColor="#0D0816" />
        </linearGradient>
      </defs>

      {/* Luminous beveled golden octagon jewel medallion */}
      <polygon
        points="32,6 88,6 114,32 114,88 88,114 32,114 6,88 6,32"
        fill={`url(#${id}-aura)`}
        stroke={`url(#${id}-gold)`}
        strokeWidth="3.6"
      />
      <polygon
        points="35,11 85,11 109,35 109,85 85,109 35,109 11,85 11,35"
        stroke="#9EFFFF"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />

      {/* Radiant sunburst light rays behind wings */}
      <path
        d="M60 52L18 18M60 52L102 18M60 52L12 52M60 52L108 52M60 52L60 12"
        stroke="#FFE49E"
        strokeOpacity="0.34"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Organic curved Upper Left Butterfly Wing */}
      <path
        d="M57 52 C47 32 28 14 14 20 C6 25 8 46 21 59 C32 67 48 64 56 58 Z"
        fill={`url(#${id}-wing-u)`}
        stroke="#FFF7D6"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Specular crystal sheen & golden wing filigree on Upper Left Wing */}
      <path
        d="M53 50 C43 34 27 20 17 24 C13 28 16 40 24 47 C34 54 46 53 53 50 Z"
        fill="#FFFFFF"
        fillOpacity="0.28"
      />
      <circle cx="30" cy="40" r="8.2" fill="#131936" stroke={`url(#${id}-gold)`} strokeWidth="2.4" />
      <circle cx="30" cy="40" r="4.2" fill="#00F0FF" />
      <circle cx="28.4" cy="38.2" r="1.6" fill="#FFFFFF" />

      {/* Organic curved Upper Right Butterfly Wing */}
      <path
        d="M63 52 C73 32 92 14 106 20 C114 25 112 46 99 59 C88 67 72 64 64 58 Z"
        fill={`url(#${id}-wing-ur)`}
        stroke="#FFF7D6"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M67 50 C77 34 93 20 103 24 C107 28 104 40 96 47 C86 54 74 53 67 50 Z"
        fill="#FFFFFF"
        fillOpacity="0.28"
      />
      <circle cx="90" cy="40" r="8.2" fill="#131936" stroke={`url(#${id}-gold)`} strokeWidth="2.4" />
      <circle cx="90" cy="40" r="4.2" fill="#00F0FF" />
      <circle cx="88.4" cy="38.2" r="1.6" fill="#FFFFFF" />

      {/* Curved Lower Left & Right Jeweled Wings */}
      <path
        d="M56 59 C40 60 22 65 22 78 C22 88 38 92 48 84 C54 79 57 70 57 62 Z"
        fill={`url(#${id}-wing-l)`}
        stroke={`url(#${id}-gold)`}
        strokeWidth="2.2"
      />
      <ellipse cx="36" cy="75" rx="5.5" ry="3.6" fill="#FFE49E" fillOpacity="0.72" />

      <path
        d="M64 59 C80 60 98 65 98 78 C98 88 82 92 72 84 C66 79 63 70 63 62 Z"
        fill={`url(#${id}-wing-l)`}
        stroke={`url(#${id}-gold)`}
        strokeWidth="2.2"
      />
      <ellipse cx="84" cy="75" rx="5.5" ry="3.6" fill="#FFE49E" fillOpacity="0.72" />

      {/* Sculpted Golden Antennae with Luminous Cyan Pearls */}
      <path d="M56 35 C51 22 44 17 38 17" stroke={`url(#${id}-gold)`} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M64 35 C69 22 76 17 82 17" stroke={`url(#${id}-gold)`} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="38" cy="17" r="3.4" fill="#00F0FF" stroke="#FFFFFF" strokeWidth="1.2" />
      <circle cx="82" cy="17" r="3.4" fill="#00F0FF" stroke="#FFFFFF" strokeWidth="1.2" />

      {/* Sculpted Jeweled Thorax & Head */}
      <ellipse cx="60" cy="56" rx="5.6" ry="20" fill={`url(#${id}-gold)`} stroke="#4D2400" strokeWidth="1.4" />
      <polygon points="60,44 64,55 60,67 56,55" fill="#00F0FF" stroke="#FFFFFF" strokeWidth="1" />
      <circle cx="60" cy="36" r="4.8" fill={`url(#${id}-gold)`} stroke="#FFF7D6" strokeWidth="1.4" />

      {/* Star sparkle accents */}
      <path d="M22 25V31M19 28H25" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M98 25V31M95 28H101" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />

      {/* Embossed Jewel WILD Ribbon Plaque */}
      <path
        d="M17 85 H103 L110 98 L103 111 H17 L10 98 Z"
        fill={`url(#${id}-plaque)`}
        stroke={`url(#${id}-gold)`}
        strokeWidth="2.8"
      />
      <line x1="22" y1="88" x2="98" y2="88" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.2" />
      <text
        x="60"
        y="103.5"
        textAnchor="middle"
        fill="#FFE99E"
        fontFamily="Unbounded, Sora, sans-serif"
        fontWeight="800"
        fontSize="16"
        letterSpacing="2.4"
      >
        WILD
      </text>
    </g>
  );
}

/** SCATTER — Gleaming Burnished Gold-and-Crimson Spinning Festival Vinyl & BONUS Plaque */
function ScatterVinylTicket({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-halo`} cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor="#FF2A7A" stopOpacity="0.45" />
          <stop offset="60%" stopColor="#FFB830" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#070911" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="14" y1="8" x2="106" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7D4" />
          <stop offset="35%" stopColor="#FFD056" />
          <stop offset="72%" stopColor="#DF8306" />
          <stop offset="100%" stopColor="#7C3C00" />
        </linearGradient>
        <radialGradient id={`${id}-vinyl`} cx="46%" cy="42%" r="54%">
          <stop offset="0%" stopColor="#46355E" />
          <stop offset="48%" stopColor="#261C38" />
          <stop offset="82%" stopColor="#1B1329" />
          <stop offset="100%" stopColor="#3B2415" />
        </radialGradient>
        <radialGradient id={`${id}-ruby`} cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FF9AC7" />
          <stop offset="45%" stopColor="#FF2A7A" />
          <stop offset="100%" stopColor="#8E083E" />
        </radialGradient>
        <linearGradient id={`${id}-ticket`} x1="12" y1="80" x2="108" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B8135A" />
          <stop offset="50%" stopColor="#6D0A3E" />
          <stop offset="100%" stopColor="#330824" />
        </linearGradient>
      </defs>

      {/* Luminous gold-rose ambient bloom */}
      <circle cx="60" cy="52" r="54" fill={`url(#${id}-halo)`} />

      {/* Thick Burnished Golden Vinyl Rim Bezel */}
      <circle cx="60" cy="51" r="45.5" fill={`url(#${id}-gold)`} />
      <circle cx="60" cy="51" r="42" fill={`url(#${id}-vinyl)`} stroke="#FFE7A6" strokeWidth="1.4" />

      {/* Vibrant Iridescent Gold & Cyan Light-Fan Reflections Across Vinyl Grooves */}
      <path d="M60 51 L26 21 A42 42 0 0 1 56 9 Z" fill="#FFD25A" fillOpacity="0.52" />
      <path d="M60 51 L94 81 A42 42 0 0 1 64 93 Z" fill="#FFD25A" fillOpacity="0.46" />
      <path d="M60 51 L96 29 A42 42 0 0 1 101 53 Z" fill="#00F0FF" fillOpacity="0.34" />
      <path d="M60 51 L24 73 A42 42 0 0 1 19 49 Z" fill="#FF2A7A" fillOpacity="0.32" />

      {/* High-contrast gleaming golden vinyl grooves */}
      <circle cx="60" cy="51" r="36.5" stroke="#FFE39A" strokeOpacity="0.72" strokeWidth="1.4" />
      <circle cx="60" cy="51" r="31.5" stroke="#FFB830" strokeOpacity="0.48" strokeWidth="1.2" />
      <circle cx="60" cy="51" r="26.5" stroke="#FFE39A" strokeOpacity="0.72" strokeWidth="1.4" />
      <circle cx="60" cy="51" r="21.5" stroke="#00F0FF" strokeOpacity="0.65" strokeWidth="1.3" />

      {/* Gleaming Crimson-Magenta Center Record Label with Golden Bezel */}
      <circle cx="60" cy="51" r="17.5" fill={`url(#${id}-ruby)`} stroke={`url(#${id}-gold)`} strokeWidth="2.8" />
      {/* Top glass gloss highlight on record label */}
      <path d="M46 44 A15 15 0 0 1 74 44 C68 49 52 49 46 44 Z" fill="#FFFFFF" fillOpacity="0.34" />
      {/* Glowing golden equalizer bars */}
      <rect x="49" y="48" width="3" height="8" rx="1.2" fill="#FFE7A6" />
      <rect x="53.5" y="43.5" width="3" height="12.5" rx="1.2" fill="#FFFFFF" />
      <rect x="63.5" y="45" width="3" height="11" rx="1.2" fill="#FFFFFF" />
      <rect x="68" y="49" width="3" height="7" rx="1.2" fill="#FFE7A6" />
      {/* Center crystal spindle jewel */}
      <circle cx="60" cy="51" r="4" fill="#0D1323" stroke="#00F0FF" strokeWidth="2.2" />
      <circle cx="60" cy="51" r="1.4" fill="#FFFFFF" />

      {/* Starburst lens glint on upper-left vinyl rim */}
      <path d="M35 19V31M29 25H41" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="35" cy="25" r="2.6" fill="#FFFFFF" />

      {/* Sculpted Golden-Trimmed VIP Festival BONUS Plaque */}
      <path
        d="M11 81 H109 V90 A4.5 4.5 0 0 0 109 99 V109 H11 V99 A4.5 4.5 0 0 0 11 90 Z"
        fill={`url(#${id}-ticket)`}
        stroke={`url(#${id}-gold)`}
        strokeWidth="2.8"
      />
      <line x1="20" y1="84" x2="100" y2="84" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.3" />
      <line x1="22" y1="83" x2="22" y2="107" stroke="#00F0FF" strokeWidth="1.6" strokeDasharray="3 2.2" />
      <line x1="98" y1="83" x2="98" y2="107" stroke="#00F0FF" strokeWidth="1.6" strokeDasharray="3 2.2" />

      <text
        x="60"
        y="101"
        textAnchor="middle"
        fill="#FFF5D6"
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

/** CROWN — Royal Hammered Gold Crown Studded with Glowing Cyan & Magenta Sapphires */
function AetherCrown({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-halo`} cx="50%" cy="54%" r="52%">
          <stop offset="0%" stopColor="#FFB830" stopOpacity="0.42" />
          <stop offset="65%" stopColor="#FF7A1A" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#070911" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="14" y1="20" x2="106" y2="102" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF8DA" />
          <stop offset="28%" stopColor="#FFD25A" />
          <stop offset="62%" stopColor="#EE9308" />
          <stop offset="100%" stopColor="#8E4702" />
        </linearGradient>
        <linearGradient id={`${id}-velvet`} x1="60" y1="30" x2="60" y2="84" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9E1255" />
          <stop offset="100%" stopColor="#3B0825" />
        </linearGradient>
        <linearGradient id={`${id}-cyan`} x1="60" y1="48" x2="60" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="30%" stopColor="#42F6FF" />
          <stop offset="75%" stopColor="#0095D6" />
          <stop offset="100%" stopColor="#003E73" />
        </linearGradient>
        <radialGradient id={`${id}-ruby`} cx="38%" cy="34%" r="65%">
          <stop offset="0%" stopColor="#FFB0D4" />
          <stop offset="48%" stopColor="#FF2A7A" />
          <stop offset="100%" stopColor="#7C0635" />
        </radialGradient>
      </defs>

      <circle cx="60" cy="60" r="54" fill={`url(#${id}-halo)`} />

      {/* Royal Crimson-Velvet Inner Crown Cushion for rich 3D depth */}
      <path
        d="M22 76 C24 44 40 32 60 30 C80 32 96 44 98 76 Z"
        fill={`url(#${id}-velvet)`}
        stroke="#C26A06"
        strokeWidth="2"
      />

      {/* Sculpted Curved 5-Spire Royal Hammered Gold Body */}
      <path
        d="M12 36 C21 48 28 58 34 60 C37 46 39 34 43 27 C49 38 54 49 60 52 C66 49 71 38 77 27 C81 34 83 46 86 60 C92 58 99 48 108 36 L98 86 H22 L12 36 Z"
        fill={`url(#${id}-gold)`}
        stroke="#FFF7D6"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Center Tall Golden Fleur-Spire */}
      <path
        d="M60 17 L68 48 L60 58 L52 48 Z"
        fill={`url(#${id}-gold)`}
        stroke="#FFF8DA"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {/* Luminous Spire Crown Pearls & Gems */}
      <circle cx="12" cy="34" r="5.2" fill={`url(#${id}-ruby)`} stroke="#FFF4C8" strokeWidth="1.6" />
      <circle cx="43" cy="25" r="5.4" fill={`url(#${id}-cyan)`} stroke="#FFFFFF" strokeWidth="1.6" />
      <circle cx="60" cy="15" r="6.8" fill={`url(#${id}-cyan)`} stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="77" cy="25" r="5.4" fill={`url(#${id}-cyan)`} stroke="#FFFFFF" strokeWidth="1.6" />
      <circle cx="108" cy="34" r="5.2" fill={`url(#${id}-ruby)`} stroke="#FFF4C8" strokeWidth="1.6" />

      {/* Sculpted Royal Base Rim Band with Sapphire & Ruby Studs */}
      <rect
        x="18"
        y="76"
        width="84"
        height="20"
        rx="6"
        fill="#1E1438"
        stroke={`url(#${id}-gold)`}
        strokeWidth="3.2"
      />
      <line x1="25" y1="80" x2="95" y2="80" stroke="#FFF4C8" strokeOpacity="0.42" strokeWidth="1.3" />

      {/* Left & Right Glowing Ruby Studs in Golden Bezels */}
      <circle cx="33" cy="86" r="5.8" fill={`url(#${id}-ruby)`} stroke="#FFD25A" strokeWidth="2" />
      <circle cx="31.5" cy="84.5" r="1.7" fill="#FFFFFF" />
      <circle cx="87" cy="86" r="5.8" fill={`url(#${id}-ruby)`} stroke="#FFD25A" strokeWidth="2" />
      <circle cx="85.5" cy="84.5" r="1.7" fill="#FFFFFF" />

      {/* Giant Faceted Center Electric-Cyan Aether Sapphire */}
      <polygon
        points="60,49 74,63 69,83 51,83 46,63"
        fill={`url(#${id}-cyan)`}
        stroke="#FFF8DA"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <polygon points="60,54 68,64 60,76 52,64" fill="#FFFFFF" fillOpacity="0.45" />
      <polygon points="60,54 68,64 60,61 52,64" fill="#FFFFFF" fillOpacity="0.72" />

      {/* Crisp Specular Star Glints */}
      <path d="M60 44V56M54 50H66" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      <rect x="22" y="98" width="76" height="6" rx="3" fill={`url(#${id}-gold)`} />
    </g>
  );
}

/** OWL — Intricate Jeweled Festival Owl Medallion with Piercing Golden Eyes */
function FestivalOwl({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor="#6545D8" />
          <stop offset="56%" stopColor="#261F54" />
          <stop offset="100%" stopColor="#0E1228" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="16" y1="12" x2="104" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7D6" />
          <stop offset="38%" stopColor="#FFC94A" />
          <stop offset="76%" stopColor="#D97E04" />
          <stop offset="100%" stopColor="#7C3B00" />
        </linearGradient>
        <radialGradient id={`${id}-eye`} cx="45%" cy="42%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="34%" stopColor="#FFE173" />
          <stop offset="74%" stopColor="#FF9D00" />
          <stop offset="100%" stopColor="#853B00" />
        </radialGradient>
      </defs>

      {/* Ornate Shield Crest Medallion */}
      <path
        d="M19 14 L44 26 H76 L101 14 L108 50 L95 90 L60 110 L25 90 L12 50 Z"
        fill={`url(#${id}-bg)`}
        stroke={`url(#${id}-gold)`}
        strokeWidth="3.4"
        strokeLinejoin="round"
      />

      {/* Luminous Amethyst & Cyan Layered Wing Plumes */}
      <path d="M13 50 C18 42 26 42 32 50 L34 83 L24 89 Z" fill="#8B6BFF" stroke="#E0D6FF" strokeWidth="1.4" />
      <path d="M107 50 C102 42 94 42 88 50 L86 83 L96 89 Z" fill="#8B6BFF" stroke="#E0D6FF" strokeWidth="1.4" />

      {/* Sculpted Curved Golden Brow Horns & Crown Forehead */}
      <path
        d="M20 18 C32 24 44 30 60 40 C76 30 88 24 100 18 C96 34 89 41 60 51 C31 41 24 34 20 18 Z"
        fill={`url(#${id}-gold)`}
        stroke="#FFF7D6"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Forehead Cyan Sapphire Star */}
      <polygon points="60,24 65,32 60,40 55,32" fill="#00F0FF" stroke="#FFFFFF" strokeWidth="1.4" />

      {/* Twin Giant Luminous Golden Jeweled Eyes */}
      <circle cx="41" cy="55" r="16" fill="#121024" stroke={`url(#${id}-gold)`} strokeWidth="3" />
      <circle cx="41" cy="55" r="11.8" fill={`url(#${id}-eye)`} />
      <circle cx="41" cy="55" r="5.2" fill="#0B0F20" stroke="#00F0FF" strokeWidth="2" />
      <circle cx="44.5" cy="50.5" r="2.8" fill="#FFFFFF" />
      <circle cx="37.5" cy="58.5" r="1.3" fill="#9EFFFF" />

      <circle cx="79" cy="55" r="16" fill="#121024" stroke={`url(#${id}-gold)`} strokeWidth="3" />
      <circle cx="79" cy="55" r="11.8" fill={`url(#${id}-eye)`} />
      <circle cx="79" cy="55" r="5.2" fill="#0B0F20" stroke="#00F0FF" strokeWidth="2" />
      <circle cx="82.5" cy="50.5" r="2.8" fill="#FFFFFF" />
      <circle cx="75.5" cy="58.5" r="1.3" fill="#9EFFFF" />

      {/* Sculpted 3D Beveled Golden Beak */}
      <polygon
        points="60,55 70,68 60,86 50,68"
        fill={`url(#${id}-gold)`}
        stroke="#FFF7D6"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <polygon points="60,57 65,68 60,80" fill="#FFF7D6" fillOpacity="0.55" />

      {/* Enameled Cyan & Gold Feather Armor Chevrons */}
      <path d="M33 82 L60 98 L87 82" stroke="#00F0FF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M41 91 L60 103 L79 91" stroke="#FFB830" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/** SYNTH — Richly Dimensional Illuminated Mainstage Synth & Holographic Turntable Deck */
function MainstageSynth({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-body`} x1="12" y1="20" x2="108" y2="106" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2B4278" />
          <stop offset="45%" stopColor="#17254D" />
          <stop offset="100%" stopColor="#0C142B" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="10" y1="20" x2="110" y2="102" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF3C4" />
          <stop offset="50%" stopColor="#FFB830" />
          <stop offset="100%" stopColor="#A65A02" />
        </linearGradient>
        <radialGradient id={`${id}-cyan-pad`} cx="42%" cy="38%" r="58%">
          <stop offset="0%" stopColor="#B8FFFF" />
          <stop offset="35%" stopColor="#00F0FF" />
          <stop offset="72%" stopColor="#0A3B66" />
          <stop offset="100%" stopColor="#09162E" />
        </radialGradient>
        <radialGradient id={`${id}-mag-pad`} cx="42%" cy="38%" r="58%">
          <stop offset="0%" stopColor="#FFC2DF" />
          <stop offset="35%" stopColor="#FF2A7A" />
          <stop offset="72%" stopColor="#5D103F" />
          <stop offset="100%" stopColor="#1B0A22" />
        </radialGradient>
        <linearGradient id={`${id}-holo`} x1="18" y1="12" x2="102" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00F0FF" />
          <stop offset="50%" stopColor="#FFE17A" />
          <stop offset="100%" stopColor="#FF2A7A" />
        </linearGradient>
      </defs>

      {/* Holographic Neon Waveform Crest Floating Above Console */}
      <path
        d="M18 26 C32 8 88 8 102 26 Z"
        fill={`url(#${id}-holo)`}
        fillOpacity="0.22"
      />
      <polyline
        points="20,25 30,25 36,15 43,27 50,12 57,26 63,11 70,26 77,15 84,26 91,18 98,25"
        stroke={`url(#${id}-holo)`}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Sculpted Beveled Console Chassis */}
      <rect
        x="7"
        y="26"
        width="106"
        height="78"
        rx="14"
        fill={`url(#${id}-body)`}
        stroke={`url(#${id}-gold)`}
        strokeWidth="3"
      />
      {/* Top glossy glass bevel strip */}
      <path
        d="M16 29 H104 C107 29 109 32 109 36 V44 H11 V36 C11 32 13 29 16 29 Z"
        fill="#FFFFFF"
        fillOpacity="0.11"
      />

      {/* Top Illuminated Telemetry Strip */}
      <rect x="18" y="33" width="84" height="10" rx="4" fill="#070B19" stroke="#00F0FF" strokeWidth="1.4" />
      <rect x="22" y="36" width="22" height="4" rx="2" fill="#00F0FF" />
      <rect x="48" y="36" width="24" height="4" rx="2" fill="#FFB830" />
      <rect x="76" y="36" width="22" height="4" rx="2" fill="#FF2A7A" />

      {/* Left Radiant Cyan Illuminated Jog Platter */}
      <circle cx="32" cy="68" r="20" fill={`url(#${id}-cyan-pad)`} stroke="#8CFBFF" strokeWidth="2.8" />
      <circle cx="32" cy="68" r="14" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.6" strokeDasharray="6 3.5" />
      <circle cx="32" cy="68" r="7" fill="#0B1328" stroke="#FFE49E" strokeWidth="2" />
      <circle cx="32" cy="68" r="2.8" fill="#FFFFFF" />

      {/* Right Radiant Magenta Illuminated Jog Platter */}
      <circle cx="88" cy="68" r="20" fill={`url(#${id}-mag-pad)`} stroke="#FF99C8" strokeWidth="2.8" />
      <circle cx="88" cy="68" r="14" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.6" strokeDasharray="6 3.5" />
      <circle cx="88" cy="68" r="7" fill="#0B1328" stroke="#FFE49E" strokeWidth="2" />
      <circle cx="88" cy="68" r="2.8" fill="#FFFFFF" />

      {/* Center Luminous Dual VU Equalizer Stack */}
      <rect x="54.2" y="47" width="4.6" height="5.5" rx="1.4" fill="#FF2A7A" />
      <rect x="54.2" y="54" width="4.6" height="5.5" rx="1.4" fill="#FFB830" />
      <rect x="54.2" y="61" width="4.6" height="5.5" rx="1.4" fill="#00F0FF" />
      <rect x="54.2" y="68" width="4.6" height="5.5" rx="1.4" fill="#00F0FF" />

      <rect x="61.2" y="50" width="4.6" height="5.5" rx="1.4" fill="#FFB830" />
      <rect x="61.2" y="57" width="4.6" height="5.5" rx="1.4" fill="#FFB830" />
      <rect x="61.2" y="64" width="4.6" height="5.5" rx="1.4" fill="#00F0FF" />
      <rect x="61.2" y="71" width="4.6" height="2.5" rx="1.2" fill="#00F0FF" />

      {/* Gleaming Golden Crossfader Slider */}
      <rect x="44" y="88" width="32" height="5" rx="2.5" fill="#070B19" stroke="#536CA3" strokeWidth="1.2" />
      <rect x="55" y="84" width="10" height="13" rx="2.8" fill={`url(#${id}-gold)`} stroke="#FFFFFF" strokeWidth="1.4" />

      {/* Illuminated Tactile Performance Pads */}
      <rect x="15" y="92" width="10" height="6" rx="2" fill="#00F0FF" />
      <rect x="28" y="92" width="10" height="6" rx="2" fill="#7C5CFF" />
      <rect x="82" y="92" width="10" height="6" rx="2" fill="#FFB830" />
      <rect x="95" y="92" width="10" height="6" rx="2" fill="#FF2A7A" />
    </g>
  );
}

/** PRISM — Vivid Glowing Multi-Faceted Celestial Aurora Crystal */
function CelestialPrism({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-aura`} cx="50%" cy="50%" r="54%">
          <stop offset="0%" stopColor="#00F0FF" stopOpacity="0.48" />
          <stop offset="48%" stopColor="#7C5CFF" stopOpacity="0.34" />
          <stop offset="80%" stopColor="#FF2A7A" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#070911" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-left`} x1="22" y1="16" x2="60" y2="106" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6FFFF" />
          <stop offset="35%" stopColor="#00F0FF" />
          <stop offset="100%" stopColor="#0068B8" />
        </linearGradient>
        <linearGradient id={`${id}-right`} x1="98" y1="16" x2="60" y2="106" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFBDE0" />
          <stop offset="40%" stopColor="#FF2A7A" />
          <stop offset="100%" stopColor="#7A1372" />
        </linearGradient>
        <linearGradient id={`${id}-core`} x1="60" y1="16" x2="60" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="32%" stopColor="#D6CCFF" />
          <stop offset="68%" stopColor="#8565FF" />
          <stop offset="100%" stopColor="#FFB830" />
        </linearGradient>
      </defs>

      {/* Luminous Aurora Glow Halo */}
      <circle cx="60" cy="60" r="54" fill={`url(#${id}-aura)`} />

      {/* Vivid Refracted Spectral Beams */}
      <path d="M10 38 L58 58 L110 34" stroke="#00F0FF" strokeOpacity="0.62" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M10 82 L60 62 L110 84" stroke="#FF2A7A" strokeOpacity="0.58" strokeWidth="2.8" strokeLinecap="round" />

      {/* Dual Golden & Cyan Orbital Gyroscope Rings */}
      <ellipse
        cx="60"
        cy="60"
        rx="50"
        ry="19"
        transform="rotate(-24 60 60)"
        stroke="#FFD25A"
        strokeWidth="2.6"
      />
      <ellipse
        cx="60"
        cy="60"
        rx="44"
        ry="15"
        transform="rotate(26 60 60)"
        stroke="#00F0FF"
        strokeOpacity="0.68"
        strokeWidth="1.8"
      />

      {/* Sculpted Octagonal-Diamond Crystal Prism */}
      <polygon
        points="60,8 97,46 88,81 60,112 32,81 23,46"
        fill="#161D42"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <polygon points="60,8 23,46 32,81 60,112 46,57" fill={`url(#${id}-left)`} />
      <polygon points="60,8 97,46 88,81 60,112 74,57" fill={`url(#${id}-right)`} />
      <polygon points="60,13 77,53 60,104 43,53" fill={`url(#${id}-core)`} fillOpacity="0.96" />
      {/* Gleaming White Upper Crown Facet */}
      <polygon points="60,13 77,53 60,41 43,53" fill="#FFFFFF" fillOpacity="0.78" />
      {/* Warm Golden Heart Facet */}
      <polygon points="60,41 72,56 60,74 48,56" fill="#FFE49E" fillOpacity="0.45" />

      {/* Facet Ridge Specular Lines */}
      <polyline points="23,46 43,53 77,53 97,46" stroke="#FFFFFF" strokeWidth="1.9" strokeLinejoin="round" />
      <polyline points="32,81 43,53 60,104 77,53 88,81" stroke="#FFF2BF" strokeWidth="1.4" />

      {/* Glowing Orbital Gems */}
      <circle cx="15" cy="80" r="4.5" fill="#FFB830" stroke="#FFFFFF" strokeWidth="1.4" />
      <circle cx="105" cy="40" r="4.5" fill="#00F0FF" stroke="#FFFFFF" strokeWidth="1.4" />

      {/* Crisp Specular Star Sparkle */}
      <path d="M60 31V51M50 41H70" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="60" cy="41" r="3" fill="#FFFFFF" />
    </g>
  );
}

/** A — Lush Cast-Gold & Amber Enamel Hexagonal Jewel Badge */
function MonogramA({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-enamel`} cx="50%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#9E5706" />
          <stop offset="52%" stopColor="#542704" />
          <stop offset="100%" stopColor="#1E0E04" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="16" y1="8" x2="104" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF9DF" />
          <stop offset="32%" stopColor="#FFD25A" />
          <stop offset="68%" stopColor="#E68804" />
          <stop offset="100%" stopColor="#854000" />
        </linearGradient>
        <linearGradient id={`${id}-letter`} x1="60" y1="22" x2="60" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="28%" stopColor="#FFE99E" />
          <stop offset="66%" stopColor="#FFB830" />
          <stop offset="100%" stopColor="#C96B00" />
        </linearGradient>
      </defs>

      {/* Sculpted Beveled Golden Hexagonal Jewel Crest */}
      <polygon
        points="60,6 108,31 108,89 60,114 12,89 12,31"
        fill={`url(#${id}-enamel)`}
        stroke={`url(#${id}-gold)`}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {/* Upper Glass Gloss Reflection Dome */}
      <path
        d="M60 11 L102 33 V54 C80 62 40 62 18 54 V33 Z"
        fill="#FFFFFF"
        fillOpacity="0.16"
      />
      <polygon
        points="60,13 101,35 101,85 60,107 19,85 19,35"
        stroke="#FFE49E"
        strokeOpacity="0.55"
        strokeWidth="1.4"
      />
      {/* Corner Gem Studs */}
      <circle cx="60" cy="17" r="3" fill="#00F0FF" stroke="#FFFFFF" strokeWidth="1" />
      <circle cx="23" cy="83" r="2.6" fill="#FFD25A" />
      <circle cx="97" cy="83" r="2.6" fill="#FFD25A" />

      {/* 3D Extruded Drop Shadow Layer */}
      <path
        d="M52 29 H68 L93 96 H75 L70 80 H50 L45 96 H27 L52 29 Z M60 47 L54 67 H66 L60 47 Z"
        fill="#240D00"
        fillOpacity="0.85"
        fillRule="evenodd"
      />
      {/* Cast-Gold Beveled Geometric A Monogram */}
      <path
        d="M52 24 H68 L93 92 H75 L70 76 H50 L45 92 H27 L52 24 Z M60 42 L54 63 H66 L60 42 Z"
        fill={`url(#${id}-letter)`}
        fillRule="evenodd"
        stroke="#FFF9DF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <line x1="50" y1="69" x2="70" y2="69" stroke="#00F0FF" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M60 22V32M55 27H65" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

/** K — Lush Ruby-Magenta Enamel & Silver-Gold Shield Jewel Badge */
function MonogramK({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-enamel`} cx="50%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#B81663" />
          <stop offset="56%" stopColor="#5C0936" />
          <stop offset="100%" stopColor="#1D0617" />
        </radialGradient>
        <linearGradient id={`${id}-rim`} x1="16" y1="10" x2="104" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD6EB" />
          <stop offset="40%" stopColor="#FF3A88" />
          <stop offset="78%" stopColor="#FFB830" />
          <stop offset="100%" stopColor="#801247" />
        </linearGradient>
        <linearGradient id={`${id}-letter`} x1="34" y1="24" x2="90" y2="94" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="30%" stopColor="#FFC2DF" />
          <stop offset="68%" stopColor="#FF2A7A" />
          <stop offset="100%" stopColor="#B30C52" />
        </linearGradient>
      </defs>

      {/* Beveled Chamfered Ruby Shield Medallion */}
      <polygon
        points="28,9 92,9 111,33 111,87 92,111 28,111 9,87 9,33"
        fill={`url(#${id}-enamel)`}
        stroke={`url(#${id}-rim)`}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M31 15 H89 L105 35 V55 C80 63 40 63 15 55 V35 Z"
        fill="#FFFFFF"
        fillOpacity="0.16"
      />
      <polygon
        points="31,16 89,16 104,36 104,84 89,104 31,104 16,84 16,36"
        stroke="#FFB0D4"
        strokeOpacity="0.52"
        strokeWidth="1.4"
      />

      {/* 3D Extruded Drop Shadow */}
      <path
        d="M33 30 H50 V57 L74 30 H94 L66 61 L95 96 H74 L50 67 V96 H33 V30 Z"
        fill="#240316"
        fillOpacity="0.88"
      />
      {/* Sculpted Beveled K Jewel Monogram */}
      <path
        d="M33 25 H50 V52 L74 25 H94 L66 56 L95 92 H74 L50 63 V92 H33 V25 Z"
        fill={`url(#${id}-letter)`}
        stroke="#FFEBF4"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <line x1="56" y1="54" x2="84" y2="28" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M84 22V32M79 27H89" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

/** Q — Lush Sapphire-Cyan Enamel Aperture Jewel Medallion */
function MonogramQ({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-enamel`} cx="50%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#0E7AA8" />
          <stop offset="56%" stopColor="#073B5E" />
          <stop offset="100%" stopColor="#051326" />
        </radialGradient>
        <linearGradient id={`${id}-rim`} x1="14" y1="12" x2="106" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6FFFF" />
          <stop offset="40%" stopColor="#00F0FF" />
          <stop offset="76%" stopColor="#0095D6" />
          <stop offset="100%" stopColor="#FFD25A" />
        </linearGradient>
        <linearGradient id={`${id}-letter`} x1="28" y1="22" x2="92" y2="94" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="28%" stopColor="#B8FFFF" />
          <stop offset="68%" stopColor="#00F0FF" />
          <stop offset="100%" stopColor="#0082C4" />
        </linearGradient>
      </defs>

      {/* Beveled Circular Sapphire Jewel Crest */}
      <circle cx="60" cy="60" r="52" fill={`url(#${id}-enamel)`} stroke={`url(#${id}-rim)`} strokeWidth="4" />
      <path d="M16 46 A45 45 0 0 1 104 46 C82 58 38 58 16 46 Z" fill="#FFFFFF" fillOpacity="0.18" />
      <circle cx="60" cy="60" r="44" stroke="#9EFFFF" strokeOpacity="0.52" strokeWidth="1.5" strokeDasharray="11 5" />

      {/* 3D Extruded Drop Shadow */}
      <path
        d="M60 27 C80 27 94 41 94 61 C94 81 80 95 60 95 C40 95 26 81 26 61 C26 41 40 27 60 27 Z M60 42 C49 42 42 50 42 61 C42 72 49 80 60 80 C71 80 78 72 78 61 C78 50 71 42 60 42 Z"
        fill="#02192E"
        fillOpacity="0.88"
        fillRule="evenodd"
      />
      {/* Sculpted Beveled Q Monogram */}
      <path
        d="M60 23 C80 23 94 37 94 57 C94 77 80 91 60 91 C40 91 26 77 26 57 C26 37 40 23 60 23 Z M60 38 C49 38 42 46 42 57 C42 68 49 76 60 76 C71 76 78 68 78 57 C78 46 71 38 60 38 Z"
        fill={`url(#${id}-letter)`}
        fillRule="evenodd"
        stroke="#EEFFFF"
        strokeWidth="2.1"
      />
      {/* Sculpted Molten Gold Q Tail Bar */}
      <polygon
        points="65,66 79,61 98,89 84,97"
        fill="#FFB830"
        stroke="#FFF6D6"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M40 28V38M35 33H45" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

/** J — Lush Amethyst-Ultraviolet Enamel Chevron Jewel Crest */
function MonogramJ({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-enamel`} cx="50%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#6E4BF5" />
          <stop offset="56%" stopColor="#351E8C" />
          <stop offset="100%" stopColor="#120933" />
        </radialGradient>
        <linearGradient id={`${id}-rim`} x1="16" y1="10" x2="104" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EFEAFF" />
          <stop offset="40%" stopColor="#9478FF" />
          <stop offset="76%" stopColor="#00F0FF" />
          <stop offset="100%" stopColor="#492BBF" />
        </linearGradient>
        <linearGradient id={`${id}-letter`} x1="60" y1="22" x2="60" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="28%" stopColor="#E1D8FF" />
          <stop offset="68%" stopColor="#8A6CFF" />
          <stop offset="100%" stopColor="#4A29C7" />
        </linearGradient>
      </defs>

      {/* Beveled Amethyst Chevron Shield Crest */}
      <polygon
        points="18,11 102,11 111,31 98,95 60,113 22,95 9,31"
        fill={`url(#${id}-enamel)`}
        stroke={`url(#${id}-rim)`}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M22 16 H98 L104 33 L99 54 C76 62 44 62 21 54 L16 33 Z"
        fill="#FFFFFF"
        fillOpacity="0.16"
      />
      <polygon
        points="24,18 96,18 103,34 92,90 60,105 28,90 17,34"
        stroke="#D4C7FF"
        strokeOpacity="0.52"
        strokeWidth="1.4"
      />

      {/* 3D Extruded Drop Shadow */}
      <path
        d="M42 30 H84 V44 H72 V72 C72 88 61 97 46 97 C34 97 26 91 23 80 L38 74 C40 79 43 82 47 82 C53 82 56 78 56 71 V44 H42 V30 Z"
        fill="#14073D"
        fillOpacity="0.88"
      />
      {/* Sculpted Beveled J Jewel Monogram */}
      <path
        d="M42 25 H84 V39 H72 V68 C72 84 61 93 46 93 C34 93 26 87 23 76 L38 70 C40 75 43 78 47 78 C53 78 56 74 56 67 V39 H42 V25 Z"
        fill={`url(#${id}-letter)`}
        stroke="#F6F2FF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <line x1="47" y1="32" x2="79" y2="32" stroke="#00F0FF" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M77 21V31M72 26H82" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}
