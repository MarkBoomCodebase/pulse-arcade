import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { Locale } from '../contracts';
import {
  getVisualFillStage,
  type SharedGuardianConfig,
  type SharedVaultSnapshot,
  type TreasureTokenKind,
  type VisualFillStage,
} from '../guardianCollection';

export interface TreasurePileDockHandle {
  triggerDeposit: (guardianId: string, points?: number) => void;
  triggerEruption: (guardianId: string) => void;
}

export interface TreasurePileDockProps {
  configs: readonly SharedGuardianConfig[];
  vaults: Readonly<Record<string, SharedVaultSnapshot>>;
  /** Optional map of guardianId -> points gained on the latest spin to trigger drop/pop immediately. */
  recentDeltas?: Readonly<Record<string, number>>;
  /** Optional monotonic nonce incremented on each spin commit so identical deltas re-trigger cleanly. */
  pulseNonce?: number;
  /** Guardian IDs currently erupting (Stage 5 fountain burst!). */
  eruptingIds?: readonly string[];
  locale: Locale;
  /** Optional accent color hex for top hairline rim. */
  themeAccent?: string;
  /** Compact 74px height for dense mobile cabinets. */
  compact?: boolean;
  /** Optional click handler for inspecting a guardian vault. */
  onGuardianClick?: (guardianId: string) => void;
  className?: string;
}

interface PyramidSlot {
  nx: number;
  ny: number;
  rot: number;
  scale: number;
  isOverflow: boolean;
}

interface DropParticle {
  slotIdx: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  bounces: number;
  rot: number;
  rotSpd: number;
  life: number;
  maxLife: number;
  kind: TreasureTokenKind;
  color: string;
  bright: string;
}

interface EruptionParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  rot: number;
  rotSpd: number;
  spinPhase: number;
  life: number;
  maxLife: number;
  size: number;
  isSpark: boolean;
  kind: TreasureTokenKind;
  color: string;
  bright: string;
}

interface AmbientSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rgb: [number, number, number];
}

interface SlotAnimState {
  current: number;
  target: number;
  stage: VisualFillStage;
  visibleTarget: number;
  pieceVis: Float32Array;
  stretchX: number;
  stretchY: number;
  stretchVelX: number;
  stretchVelY: number;
  eruptingTimer: number;
  sparkAccum: number;
}

interface DeltaPopBadge {
  key: number;
  points: number;
}

/** 26 physical 3D-shaded layered mound coordinates + 4 Stage-4 rim spillover pieces. */
const DOCK_PYRAMID_SLOTS: readonly PyramidSlot[] = [
  // Row 0: Basin floor (6)
  { nx: -0.36, ny: 0.04, rot: -0.18, scale: 0.94, isOverflow: false },
  { nx: -0.22, ny: 0.02, rot: 0.1, scale: 1.0, isOverflow: false },
  { nx: -0.08, ny: 0.05, rot: -0.05, scale: 1.02, isOverflow: false },
  { nx: 0.07, ny: 0.02, rot: 0.06, scale: 1.02, isOverflow: false },
  { nx: 0.21, ny: 0.05, rot: -0.1, scale: 0.98, isOverflow: false },
  { nx: 0.35, ny: 0.04, rot: 0.16, scale: 0.94, isOverflow: false },

  // Row 1: Mid-lower mound (6)
  { nx: -0.31, ny: 0.24, rot: -0.14, scale: 0.98, isOverflow: false },
  { nx: -0.18, ny: 0.26, rot: 0.08, scale: 1.02, isOverflow: false },
  { nx: -0.05, ny: 0.23, rot: -0.04, scale: 1.04, isOverflow: false },
  { nx: 0.08, ny: 0.26, rot: 0.09, scale: 1.02, isOverflow: false },
  { nx: 0.2, ny: 0.24, rot: -0.12, scale: 0.98, isOverflow: false },
  { nx: 0.32, ny: 0.25, rot: 0.14, scale: 0.96, isOverflow: false },

  // Row 2: Mid-upper heap (5)
  { nx: -0.24, ny: 0.45, rot: -0.12, scale: 1.0, isOverflow: false },
  { nx: -0.11, ny: 0.48, rot: 0.06, scale: 1.05, isOverflow: false },
  { nx: 0.01, ny: 0.46, rot: -0.03, scale: 1.08, isOverflow: false },
  { nx: 0.13, ny: 0.48, rot: 0.08, scale: 1.04, isOverflow: false },
  { nx: 0.24, ny: 0.44, rot: 0.14, scale: 0.98, isOverflow: false },

  // Row 3: Heaped crest above rim (3)
  { nx: -0.14, ny: 0.68, rot: -0.08, scale: 1.05, isOverflow: false },
  { nx: 0.0, ny: 0.72, rot: 0.03, scale: 1.1, isOverflow: false },
  { nx: 0.14, ny: 0.68, rot: 0.09, scale: 1.04, isOverflow: false },

  // Row 4: Crown apex (2)
  { nx: -0.06, ny: 0.9, rot: -0.05, scale: 1.06, isOverflow: false },
  { nx: 0.06, ny: 0.93, rot: 0.05, scale: 1.12, isOverflow: false },

  // Row 5: Stage 4 Overflow Spillover over edges & front lip (4)
  { nx: -0.47, ny: 0.14, rot: -0.4, scale: 0.95, isOverflow: true },
  { nx: 0.47, ny: 0.14, rot: 0.4, scale: 0.95, isOverflow: true },
  { nx: -0.21, ny: -0.05, rot: -0.2, scale: 1.0, isOverflow: true },
  { nx: 0.21, ny: -0.04, rot: 0.2, scale: 1.0, isOverflow: true },
];

function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return [255, 184, 48];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function darkenHex(hex: string, factor = 0.42): string {
  const [r, g, b] = parseHexToRgb(hex);
  return `rgb(${Math.round(r * factor)}, ${Math.round(g * factor)}, ${Math.round(b * factor)})`;
}

function computeDockVisibleCount(
  current: number,
  target: number,
  stage: VisualFillStage,
): number {
  const total = DOCK_PYRAMID_SLOTS.length; // 26
  if (stage === 0 || current <= 0) return 0;
  if (stage >= 4) return total;
  const ratio = Math.max(0, Math.min(1, current / Math.max(1, target)));
  if (stage === 1) {
    return Math.min(7, Math.max(4, Math.round(4 + (ratio / 0.3) * 3)));
  }
  if (stage === 2) {
    return Math.min(14, Math.max(8, Math.round(8 + ((ratio - 0.3) / 0.3) * 6)));
  }
  return Math.min(22, Math.max(15, Math.round(15 + ((ratio - 0.6) / 0.25) * 7)));
}

/**
 * Draws any of the 19 themed 3D-shaded physical treasure tokens centered at (0, 0)
 * within radius `r`. Uses crisp metallic shading, facet glints, and zero mud.
 */
function drawTreasureToken(
  ctx: CanvasRenderingContext2D,
  kind: TreasureTokenKind,
  r: number,
  color: string,
  bright: string,
): void {
  const deep = darkenHex(color, 0.36);

  switch (kind) {
    case 'coin': {
      // 3D beveled imperial gold coin with rim depth & square cutout
      ctx.beginPath();
      ctx.ellipse(0, r * 0.16, r, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fillStyle = deep;
      ctx.fill();

      const grad = ctx.createLinearGradient(-r, -r, r, r);
      grad.addColorStop(0, bright);
      grad.addColorStop(0.45, color);
      grad.addColorStop(1, deep);
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = bright;
      ctx.stroke();

      const sq = r * 0.28;
      ctx.fillStyle = '#1E0E04';
      ctx.fillRect(-sq, -sq * 0.8, sq * 2, sq * 1.6);
      ctx.strokeStyle = bright;
      ctx.lineWidth = 0.8;
      ctx.strokeRect(-sq, -sq * 0.8, sq * 2, sq * 1.6);
      break;
    }

    case 'sycee': {
      // Curved boat-shaped 3D gold ingot (yuanbao)
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.26, r * 0.45, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fillStyle = bright;
      ctx.fill();

      const grad = ctx.createLinearGradient(-r, -r * 0.3, r, r * 0.7);
      grad.addColorStop(0, bright);
      grad.addColorStop(0.4, color);
      grad.addColorStop(1, deep);
      ctx.beginPath();
      ctx.moveTo(-r * 1.05, -r * 0.22);
      ctx.quadraticCurveTo(0, r * 0.1, r * 1.05, -r * 0.22);
      ctx.quadraticCurveTo(r * 0.82, r * 0.62, r * 0.42, r * 0.72);
      ctx.lineTo(-r * 0.42, r * 0.72);
      ctx.quadraticCurveTo(-r * 0.82, r * 0.62, -r * 1.05, -r * 0.22);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = bright;
      ctx.stroke();
      break;
    }

    case 'lotus': {
      const petals = [-0.72, 0.72, -0.34, 0.34, 0];
      for (const a of petals) {
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0, r * 0.35);
        ctx.quadraticCurveTo(r * 0.42, -r * 0.25, 0, -r * 0.98);
        ctx.quadraticCurveTo(-r * 0.42, -r * 0.25, 0, r * 0.35);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, -r, 0, r * 0.35);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.35, bright);
        g.addColorStop(0.85, color);
        g.addColorStop(1, deep);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 0.75;
        ctx.strokeStyle = bright;
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF5C4';
      ctx.fill();
      break;
    }

    case 'ruby':
    case 'crystal': {
      const tall = kind === 'crystal' ? 1.12 : 0.96;
      const wide = kind === 'crystal' ? 0.68 : 0.82;
      ctx.beginPath();
      ctx.moveTo(0, -r * tall);
      ctx.lineTo(r * wide, -r * 0.12);
      ctx.lineTo(r * wide * 0.68, r * 0.72);
      ctx.lineTo(0, r * tall);
      ctx.lineTo(-r * wide * 0.68, r * 0.72);
      ctx.lineTo(-r * wide, -r * 0.12);
      ctx.closePath();
      const g = ctx.createLinearGradient(-r, -r, r, r);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.28, bright);
      g.addColorStop(0.68, color);
      g.addColorStop(1, deep);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = bright;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, -r * tall * 0.6);
      ctx.lineTo(r * wide * 0.42, 0);
      ctx.lineTo(0, r * tall * 0.55);
      ctx.lineTo(-r * wide * 0.42, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.fill();
      break;
    }

    case 'vinyl': {
      // Holographic neon EDM vinyl disc
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
      ctx.fillStyle = '#120F1F';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = color;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, -0.7, 1.4);
      ctx.strokeStyle = bright;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      break;
    }

    case 'butterfly': {
      // Glowing cyber-festival butterfly wings
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(dir * r * 0.45, -r * 1.05, dir * r * 1.18, -r * 0.55, dir * r * 0.78, r * 0.08);
        ctx.bezierCurveTo(dir * r * 1.02, r * 0.52, dir * r * 0.46, r * 0.92, 0, r * 0.34);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, -r, dir * r, r);
        g.addColorStop(0, bright);
        g.addColorStop(0.55, color);
        g.addColorStop(1, deep);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = bright;
        ctx.stroke();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r * 0.09, -r * 0.42, r * 0.18, r * 0.85);
      break;
    }

    case 'subcore':
    case 'orb':
    case 'pearl': {
      const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.08, 0, 0, r * 0.95);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.32, bright);
      grad.addColorStop(0.72, color);
      grad.addColorStop(1, deep);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = bright;
      ctx.stroke();

      if (kind === 'subcore') {
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
        ctx.strokeStyle = '#0A0810';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(-r * 0.28, -r * 0.34, r * 0.26, r * 0.14, -0.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fill();
      }
      break;
    }

    case 'crown': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.88, r * 0.56);
      ctx.lineTo(-r * 0.96, -r * 0.38);
      ctx.lineTo(-r * 0.42, r * 0.05);
      ctx.lineTo(0, -r * 0.78);
      ctx.lineTo(r * 0.42, r * 0.05);
      ctx.lineTo(r * 0.96, -r * 0.38);
      ctx.lineTo(r * 0.88, r * 0.56);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, -r, 0, r * 0.6);
      g.addColorStop(0, '#FFFBE0');
      g.addColorStop(0.4, color);
      g.addColorStop(1, deep);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = bright;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -r * 0.78, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'eclipse': {
      // Blazing corona ring around obsidian core
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.1, 0, r * 0.68, 0, Math.PI * 2);
      ctx.fillStyle = '#0D0818';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, -Math.PI * 0.75, Math.PI * 0.45);
      ctx.strokeStyle = bright;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      break;
    }

    case 'taiko': {
      // Ceremonial crimson & gold taiko drum
      ctx.beginPath();
      ctx.roundRect(-r * 0.86, -r * 0.62, r * 1.72, r * 1.24, r * 0.34);
      ctx.fillStyle = deep;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = color;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF3D4';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = color;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      break;
    }

    case 'lantern': {
      // Glowing festival silk lantern with gold end-caps
      const grad = ctx.createRadialGradient(-r * 0.18, -r * 0.15, r * 0.1, 0, 0, r * 0.9);
      grad.addColorStop(0, '#FFF5C4');
      grad.addColorStop(0.45, color);
      grad.addColorStop(1, deep);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.82, r * 0.76, 0, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = bright;
      ctx.stroke();

      // Gold top/bottom caps
      ctx.fillStyle = '#FFB830';
      ctx.fillRect(-r * 0.38, -r * 0.88, r * 0.76, r * 0.22);
      ctx.fillRect(-r * 0.34, r * 0.66, r * 0.68, r * 0.22);
      break;
    }

    case 'nos': {
      // Pressurized Nitrous Oxide boost cylinder
      const grad = ctx.createLinearGradient(-r * 0.55, 0, r * 0.55, 0);
      grad.addColorStop(0, deep);
      grad.addColorStop(0.35, bright);
      grad.addColorStop(0.7, color);
      grad.addColorStop(1, deep);
      ctx.beginPath();
      ctx.roundRect(-r * 0.5, -r * 0.72, r * 1.0, r * 1.5, r * 0.32);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = bright;
      ctx.stroke();
      // Valve neck
      ctx.fillStyle = '#E6F4FF';
      ctx.fillRect(-r * 0.22, -r * 0.98, r * 0.44, r * 0.28);
      // Stripe
      ctx.fillStyle = '#0A0810';
      ctx.fillRect(-r * 0.46, -r * 0.1, r * 0.92, r * 0.28);
      break;
    }

    case 'turbo': {
      // Chrome-crimson racing turbocharger snail spool
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r * 0.9);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.45, color);
      grad.addColorStop(1, deep);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = bright;
      ctx.stroke();

      // Compressor blades
      ctx.strokeStyle = '#0A0810';
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = bright;
      ctx.fill();
      break;
    }

    case 'starcore': {
      // Prismatic 8-point hyper-star core
      ctx.beginPath();
      for (let i = 0; i < 16; i += 1) {
        const rad = i % 2 === 0 ? r * 0.98 : r * 0.44;
        const a = (i * Math.PI) / 8;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, r);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.42, bright);
      grad.addColorStop(0.85, color);
      grad.addColorStop(1, deep);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      break;
    }

    case 'key': {
      // Ornate cyber-vault master key
      ctx.strokeStyle = bright;
      ctx.fillStyle = color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(-r * 0.42, 0, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0A0810';
      ctx.beginPath();
      ctx.arc(-r * 0.42, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = bright;
      ctx.fillRect(-r * 0.04, -r * 0.14, r * 0.98, r * 0.28);
      ctx.fillRect(r * 0.48, r * 0.12, r * 0.16, r * 0.34);
      ctx.fillRect(r * 0.74, r * 0.12, r * 0.16, r * 0.42);
      break;
    }

    case 'tuktuk': {
      // Neon-gold Bangkok midnight tuk-tuk front emblem
      ctx.beginPath();
      ctx.roundRect(-r * 0.85, -r * 0.72, r * 1.7, r * 1.25, r * 0.36);
      const grad = ctx.createLinearGradient(0, -r * 0.75, 0, r * 0.55);
      grad.addColorStop(0, bright);
      grad.addColorStop(0.5, color);
      grad.addColorStop(1, deep);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = bright;
      ctx.stroke();

      // Windshield visor
      ctx.fillStyle = '#0A0E20';
      ctx.fillRect(-r * 0.58, -r * 0.44, r * 1.16, r * 0.42);
      // Twin glowing headlights
      ctx.fillStyle = '#FFF9C4';
      ctx.beginPath();
      ctx.arc(-r * 0.48, r * 0.24, r * 0.18, 0, Math.PI * 2);
      ctx.arc(r * 0.48, r * 0.24, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}

function drawStarSpark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rgb: [number, number, number],
  alpha: number,
): void {
  const [r, g, b] = rgb;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(x, y, 0, x, y, size);
  halo.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
  halo.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, ${alpha * 0.75})`);
  halo.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  ctx.beginPath();
  ctx.moveTo(x, y - size * 0.85);
  ctx.lineTo(x + size * 0.14, y - size * 0.14);
  ctx.lineTo(x + size * 0.85, y);
  ctx.lineTo(x + size * 0.14, y + size * 0.14);
  ctx.lineTo(x, y + size * 0.85);
  ctx.lineTo(x - size * 0.14, y + size * 0.14);
  ctx.lineTo(x - size * 0.85, y);
  ctx.lineTo(x - size * 0.14, y - size * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Universal 60fps Canvas2D + Portrait 3-Character Growing Treasure Mound strip
 * for PULSE ARCADE (drop-in ready for Three.js, PixiJS, and Canvas games).
 *
 * Visually communicates honest per-bet vault progress across 5 physical fill stages
 * (Seed -> Rising -> Building -> Heaped -> OVERFLOWING! -> Stage 5 ERUPTION Fountain).
 */
export const TreasurePileDock = forwardRef<TreasurePileDockHandle, TreasurePileDockProps>(
  function TreasurePileDock(
    {
      configs,
      vaults,
      recentDeltas,
      pulseNonce,
      eruptingIds,
      locale,
      themeAccent,
      compact = false,
      onGuardianClick,
      className,
    },
    ref,
  ) {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [deltaPops, setDeltaPops] = useState<Record<string, DeltaPopBadge>>({});

    // Mutable animation engine state kept strictly outside React render loop for 60fps
    const configsRef = useRef(configs);
    configsRef.current = configs;
    const slotsRef = useRef<Map<string, SlotAnimState>>(new Map());
    const dropsRef = useRef<DropParticle[]>([]);
    const eruptionsRef = useRef<EruptionParticle[]>([]);
    const sparksRef = useRef<AmbientSpark[]>([]);
    const prevSnapshotRef = useRef<
      Map<string, { current: number; target: number; totalAwakenings: number }>
    >(new Map());
    const lastPulseNonceRef = useRef<number | undefined>(pulseNonce);
    const prevEruptSetRef = useRef<Set<string>>(new Set());
    const sizeRef = useRef({ width: 390, height: compact ? 74 : 88 });

    const getSlotGeometry = (slotIndex: number, totalSlots: number) => {
      const { width, height } = sizeRef.current;
      const colW = width / Math.max(1, totalSlots);
      const cx = colW * slotIndex + colW * 0.56;
      const basinW = Math.min(colW * 0.66, height * 1.18);
      const pileMaxH = Math.max(24, height * 0.44);
      const basinY = height - Math.max(18, height * 0.24);
      return { cx, basinY, basinW, pileMaxH, colW };
    };

    const spawnDepositVisual = (guardianId: string, points = 1) => {
      const cfgs = configsRef.current;
      const idx = cfgs.findIndex((c) => c.id === guardianId);
      if (idx < 0) return;
      const cfg = cfgs[idx];
      const slot = slotsRef.current.get(guardianId);
      if (!slot) return;

      const intensity = points >= 2 ? 1.22 : 1.16;
      slot.stretchX = intensity;
      slot.stretchY = 2 - intensity;
      slot.stretchVelX = 0;
      slot.stretchVelY = 0;

      const { cx, basinY, basinW, pileMaxH } = getSlotGeometry(idx, cfgs.length);
      const fillFrac = Math.min(1, slot.visibleTarget / DOCK_PYRAMID_SLOTS.length);
      const apexY = basinY - fillFrac * pileMaxH * 0.8;
      const count = points >= 2 ? 4 : 3;

      for (let i = 0; i < count; i += 1) {
        const startX = cx + (i - (count - 1) * 0.5) * (basinW * 0.18);
        dropsRef.current.push({
          slotIdx: idx,
          x: startX,
          y: apexY - 22 - Math.random() * 10,
          vx: (Math.random() - 0.5) * 34,
          vy: -25 - Math.random() * 20,
          targetY: apexY + (Math.random() - 0.5) * 4,
          bounces: 0,
          rot: (Math.random() - 0.5) * 0.5,
          rotSpd: (Math.random() - 0.5) * 8,
          life: 0.58,
          maxLife: 0.58,
          kind: cfg.tokenKind,
          color: cfg.color,
          bright: cfg.brightColor,
        });
      }

      const rgb = parseHexToRgb(cfg.color);
      for (let s = 0; s < 5; s += 1) {
        sparksRef.current.push({
          x: cx + (Math.random() - 0.5) * basinW * 0.72,
          y: apexY - Math.random() * 6,
          vx: (Math.random() - 0.5) * 38,
          vy: -(24 + Math.random() * 28),
          life: 0.48,
          maxLife: 0.48,
          size: 7 + Math.random() * 5,
          rgb,
        });
      }

      setDeltaPops((prev) => ({
        ...prev,
        [guardianId]: {
          key: Date.now() + Math.floor(Math.random() * 10000),
          points,
        },
      }));
    };

    const spawnEruptionVisual = (guardianId: string) => {
      const cfgs = configsRef.current;
      const idx = cfgs.findIndex((c) => c.id === guardianId);
      if (idx < 0) return;
      const cfg = cfgs[idx];
      const slot = slotsRef.current.get(guardianId);
      if (slot) {
        slot.eruptingTimer = 1.05;
        slot.stretchX = 1.26;
        slot.stretchY = 0.76;
        slot.stretchVelX = 0;
        slot.stretchVelY = 0;
      }

      const { cx, basinY, basinW, pileMaxH } = getSlotGeometry(idx, cfgs.length);
      for (let i = 0; i < 24; i += 1) {
        const isSpark = i % 4 === 0;
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.65;
        const spd = 95 + Math.random() * 145;
        eruptionsRef.current.push({
          x: cx + (Math.random() - 0.5) * basinW * 0.55,
          y: basinY - pileMaxH * (0.3 + Math.random() * 0.4),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          gravity: isSpark ? 110 : 320,
          rot: Math.random() * Math.PI * 2,
          rotSpd: (Math.random() - 0.5) * 10,
          spinPhase: Math.random() * Math.PI * 2,
          life: 0.75 + Math.random() * 0.42,
          maxLife: 1.18,
          size: isSpark ? 8 + Math.random() * 5 : 6.5 + Math.random() * 2.8,
          isSpark,
          kind: cfg.tokenKind,
          color: cfg.color,
          bright: cfg.brightColor,
        });
      }
    };

    useImperativeHandle(ref, () => ({
      triggerDeposit: (guardianId: string, points = 1) => {
        spawnDepositVisual(guardianId, points);
      },
      triggerEruption: (guardianId: string) => {
        spawnEruptionVisual(guardianId);
      },
    }));

    // Sync incoming vaults / recentDeltas / eruptingIds into Canvas2D physics state
    useEffect(() => {
      const eruptSet = new Set(eruptingIds ?? []);
      const nonceChanged =
        pulseNonce !== undefined && pulseNonce !== lastPulseNonceRef.current;
      lastPulseNonceRef.current = pulseNonce;

      for (const cfg of configs) {
        const snap = vaults[cfg.id];
        const current = snap?.current ?? 0;
        const target = snap?.target ?? cfg.target;
        const totalAwakenings = snap?.totalAwakenings ?? 0;
        const isErupting = eruptSet.has(cfg.id) || snap?.stage === 5;
        const stage = getVisualFillStage(current, target, isErupting);
        const visibleTarget = computeDockVisibleCount(current, target, stage);

        let slot = slotsRef.current.get(cfg.id);
        const isFirstInit = !slot;
        if (!slot) {
          const pieceVis = new Float32Array(DOCK_PYRAMID_SLOTS.length);
          for (let i = 0; i < visibleTarget; i += 1) pieceVis[i] = 1;
          slot = {
            current,
            target,
            stage,
            visibleTarget,
            pieceVis,
            stretchX: 1,
            stretchY: 1,
            stretchVelX: 0,
            stretchVelY: 0,
            eruptingTimer: 0,
            sparkAccum: 0,
          };
          slotsRef.current.set(cfg.id, slot);
        } else {
          slot.current = current;
          slot.target = target;
          slot.stage = stage;
          slot.visibleTarget = visibleTarget;
        }

        const prev = prevSnapshotRef.current.get(cfg.id);
        const explicitDelta = recentDeltas?.[cfg.id] ?? 0;
        const wokeUp =
          (isErupting && !prevEruptSetRef.current.has(cfg.id)) ||
          (prev !== undefined && totalAwakenings > prev.totalAwakenings);

        if (!isFirstInit) {
          if (wokeUp) {
            spawnEruptionVisual(cfg.id);
            if (explicitDelta > 0) {
              setDeltaPops((p) => ({
                ...p,
                [cfg.id]: {
                  key: Date.now() + Math.floor(Math.random() * 10000),
                  points: explicitDelta,
                },
              }));
            }
          } else if (
            (nonceChanged && explicitDelta > 0) ||
            (prev !== undefined && current > prev.current && current - prev.current <= 4)
          ) {
            const pts = explicitDelta > 0 ? explicitDelta : Math.max(1, current - (prev?.current ?? 0));
            spawnDepositVisual(cfg.id, pts);
          }
        }

        prevSnapshotRef.current.set(cfg.id, { current, target, totalAwakenings });
      }

      prevEruptSetRef.current = eruptSet;
    }, [configs, eruptingIds, pulseNonce, recentDeltas, vaults]);

    // Single high-efficiency 60fps Canvas2D animation loop across all 3 treasure piles
    useEffect(() => {
      if (typeof window === 'undefined') return;
      const host = hostRef.current;
      const canvas = canvasRef.current;
      if (!host || !canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let rafId = 0;
      let lastTime = performance.now();
      let elapsed = 0;

      const syncCanvasSize = () => {
        const rect = host.getBoundingClientRect();
        const w = Math.max(240, Math.round(rect.width || 390));
        const h = Math.max(64, Math.round(rect.height || (compact ? 74 : 88)));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        sizeRef.current = { width: w, height: h };
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      syncCanvasSize();
      const resizeObs =
        typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncCanvasSize) : null;
      resizeObs?.observe(host);

      const render = (now: number) => {
        rafId = window.requestAnimationFrame(render);
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
          lastTime = now;
          return;
        }

        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += dt;

        const { width, height } = sizeRef.current;
        ctx.clearRect(0, 0, width, height);

        const cfgs = configsRef.current;
        const count = Math.max(1, cfgs.length);

        for (let idx = 0; idx < cfgs.length; idx += 1) {
          const cfg = cfgs[idx];
          const slot = slotsRef.current.get(cfg.id);
          if (!slot) continue;

          if (slot.eruptingTimer > 0) {
            slot.eruptingTimer = Math.max(0, slot.eruptingTimer - dt);
          }

          // Squash-and-stretch spring settle
          const k = 220;
          const d = 14;
          slot.stretchVelX += (-k * (slot.stretchX - 1) - d * slot.stretchVelX) * dt;
          slot.stretchVelY += (-k * (slot.stretchY - 1) - d * slot.stretchVelY) * dt;
          slot.stretchX += slot.stretchVelX * dt;
          slot.stretchY += slot.stretchVelY * dt;

          // Update elastic piece reveal progress
          for (let i = 0; i < DOCK_PYRAMID_SLOTS.length; i += 1) {
            const targetVis = i < slot.visibleTarget ? 1 : 0;
            if (targetVis > slot.pieceVis[i]) {
              slot.pieceVis[i] = Math.min(1, slot.pieceVis[i] + dt * 6.0);
            } else if (targetVis < slot.pieceVis[i]) {
              slot.pieceVis[i] = Math.max(0, slot.pieceVis[i] - dt * 5.2);
            }
          }

          const { cx, basinY, basinW, pileMaxH } = getSlotGeometry(idx, count);
          const hw = basinW * 0.5;
          const bowlH = Math.max(12, basinW * 0.21);
          const rimH = Math.max(4.5, bowlH * 0.34);
          const rgb = parseHexToRgb(cfg.color);
          const [rCol, gCol, bCol] = rgb;
          const isOverflow = slot.stage === 4 || slot.eruptingTimer > 0;

          // Ambient sparkles rising from heaped / overflowing mounds
          if (slot.stage >= 2 && !reducedMotion) {
            slot.sparkAccum += dt;
            const interval = isOverflow ? 0.22 : slot.stage === 3 ? 0.46 : 0.85;
            if (slot.sparkAccum >= interval && sparksRef.current.length < 36) {
              slot.sparkAccum = 0;
              const fillFrac = Math.min(1, slot.visibleTarget / DOCK_PYRAMID_SLOTS.length);
              sparksRef.current.push({
                x: cx + (Math.random() - 0.5) * basinW * 0.8,
                y: basinY - Math.random() * fillFrac * pileMaxH,
                vx: (Math.random() - 0.5) * 14,
                vy: -(16 + Math.random() * 22),
                life: 0.65,
                maxLife: 0.65,
                size: isOverflow ? 7 + Math.random() * 4 : 5 + Math.random() * 3,
                rgb,
              });
            }
          }

          ctx.save();
          // Stage 4 overflowing tremor
          const tremorX =
            isOverflow && !reducedMotion
              ? Math.sin(elapsed * 32 + idx * 1.7) * (slot.eruptingTimer > 0 ? 2.1 : 1.0)
              : 0;
          const tremorY =
            isOverflow && !reducedMotion
              ? Math.cos(elapsed * 28 + idx) * (slot.eruptingTimer > 0 ? 1.5 : 0.7)
              : 0;

          // 1. Same-hue zero-alpha radial glow behind vessel & mound
          const glowR = basinW * (isOverflow ? 0.82 : 0.65);
          const glowAlpha =
            slot.stage === 0 ? 0.14 : 0.18 + slot.stage * 0.08 + (isOverflow ? 0.12 * Math.sin(elapsed * 7) : 0);
          const bgGlow = ctx.createRadialGradient(
            cx,
            basinY - pileMaxH * 0.25,
            2,
            cx,
            basinY - pileMaxH * 0.25,
            glowR,
          );
          bgGlow.addColorStop(0, `rgba(${rCol}, ${gCol}, ${bCol}, ${Math.min(0.62, glowAlpha)})`);
          bgGlow.addColorStop(1, `rgba(${rCol}, ${gCol}, ${bCol}, 0)`);
          ctx.fillStyle = bgGlow;
          ctx.beginPath();
          ctx.arc(cx, basinY - pileMaxH * 0.25, glowR, 0, Math.PI * 2);
          ctx.fill();

          // 2. Warm upward light rays behind Stage 4 overflowing / erupting mounds
          if (slot.stage >= 3 || slot.eruptingTimer > 0) {
            const rayAlpha =
              (slot.eruptingTimer > 0 ? 0.26 : slot.stage === 4 ? 0.18 : 0.08) *
              (0.75 + 0.25 * Math.sin(elapsed * 6 + idx));
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const angles = [-0.48, -0.18, 0.18, 0.48];
            const rayLen = pileMaxH * 1.5;
            for (const a of angles) {
              const tx = cx + Math.sin(a) * rayLen * 0.9;
              const ty = basinY - Math.cos(a) * rayLen;
              const rg = ctx.createLinearGradient(cx, basinY, tx, ty);
              rg.addColorStop(0, `rgba(${rCol}, ${gCol}, ${bCol}, ${rayAlpha})`);
              rg.addColorStop(1, `rgba(${rCol}, ${gCol}, ${bCol}, 0)`);
              ctx.fillStyle = rg;
              ctx.beginPath();
              ctx.moveTo(cx - 3, basinY);
              ctx.lineTo(cx + 3, basinY);
              ctx.lineTo(tx + 9, ty);
              ctx.lineTo(tx - 9, ty);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          }

          // Transform origin at vessel base for juicy squash-and-stretch
          ctx.translate(cx + tremorX, basinY + tremorY);
          ctx.scale(slot.stretchX, slot.stretchY);

          // 3. Back interior rim of treasure vessel
          ctx.beginPath();
          ctx.ellipse(0, 0, hw * 0.96, rimH, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#0B0712';
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = cfg.color;
          ctx.stroke();

          ctx.beginPath();
          ctx.ellipse(0, 1, hw * 0.7, rimH * 0.5, 0, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, 0.22)`;
          ctx.fill();

          // 4. Inner Pyramid Mound Tokens (bottom-to-top layered!)
          const tokenR = Math.max(5.5, Math.min(9.5, basinW * 0.105));
          for (let i = 0; i < DOCK_PYRAMID_SLOTS.length; i += 1) {
            const pSpec = DOCK_PYRAMID_SLOTS[i];
            if (pSpec.isOverflow) continue;
            const vis = slot.pieceVis[i];
            if (vis <= 0.02) continue;

            const pop = vis < 1 ? vis + Math.sin(vis * Math.PI) * 0.24 : 1;
            const px = pSpec.nx * basinW;
            const py = -pSpec.ny * pileMaxH;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(pSpec.rot);
            ctx.scale(pop * pSpec.scale, pop * pSpec.scale);
            drawTreasureToken(ctx, cfg.tokenKind, tokenR, cfg.color, cfg.brightColor);
            ctx.restore();
          }

          // 5. Front Sculpted Metallic Basin Lip
          const bowlGrad = ctx.createLinearGradient(-hw, 0, hw, bowlH);
          bowlGrad.addColorStop(0, darkenHex(cfg.color, 0.34));
          bowlGrad.addColorStop(0.45, darkenHex(cfg.color, 0.56));
          bowlGrad.addColorStop(1, darkenHex(cfg.color, 0.24));

          ctx.beginPath();
          ctx.moveTo(-hw * 0.96, 0);
          ctx.quadraticCurveTo(-hw * 0.86, bowlH * 0.96, -hw * 0.42, bowlH);
          ctx.lineTo(hw * 0.42, bowlH);
          ctx.quadraticCurveTo(hw * 0.86, bowlH * 0.96, hw * 0.96, 0);
          ctx.quadraticCurveTo(0, rimH * 1.48, -hw * 0.96, 0);
          ctx.closePath();
          ctx.fillStyle = bowlGrad;
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = cfg.color;
          ctx.stroke();

          // Specular front upper lip arc
          ctx.beginPath();
          ctx.moveTo(-hw * 0.96, 0);
          ctx.quadraticCurveTo(0, rimH * 1.48, hw * 0.96, 0);
          ctx.lineWidth = isOverflow ? 2.4 : 1.5;
          ctx.strokeStyle = isOverflow ? '#FFFFFF' : cfg.brightColor;
          ctx.stroke();

          // Center front crest diamond
          const cs = Math.max(2.8, bowlH * 0.22);
          const cyCrest = bowlH * 0.58;
          ctx.beginPath();
          ctx.moveTo(0, cyCrest - cs);
          ctx.lineTo(cs * 1.1, cyCrest);
          ctx.lineTo(0, cyCrest + cs);
          ctx.lineTo(-cs * 1.1, cyCrest);
          ctx.closePath();
          ctx.fillStyle = cfg.brightColor;
          ctx.fill();

          // 6. Stage 4 OVERFLOW Spillover Tokens (rendered IN FRONT of front rim!)
          for (let i = 0; i < DOCK_PYRAMID_SLOTS.length; i += 1) {
            const pSpec = DOCK_PYRAMID_SLOTS[i];
            if (!pSpec.isOverflow) continue;
            const vis = slot.pieceVis[i];
            if (vis <= 0.02) continue;

            const pop = vis < 1 ? vis + Math.sin(vis * Math.PI) * 0.24 : 1;
            const px = pSpec.nx * basinW;
            const py = -pSpec.ny * pileMaxH;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(pSpec.rot);
            ctx.scale(pop * pSpec.scale, pop * pSpec.scale);
            drawTreasureToken(ctx, cfg.tokenKind, tokenR, cfg.color, cfg.brightColor);
            ctx.restore();
          }

          ctx.restore();
        }

        // 7. Bouncing drop-in deposit tokens
        for (let i = dropsRef.current.length - 1; i >= 0; i -= 1) {
          const p = dropsRef.current[i];
          p.life -= dt;
          if (p.life <= 0) {
            dropsRef.current.splice(i, 1);
            continue;
          }
          p.vy += 380 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y >= p.targetY) {
            p.y = p.targetY;
            if (p.bounces < 2) {
              p.vy = -Math.abs(p.vy) * 0.45;
              p.vx *= 0.65;
              p.bounces += 1;
            } else {
              p.vy = 0;
              p.vx *= 0.8;
            }
          }
          p.rot += p.rotSpd * dt;
          const alpha = Math.min(1, (p.life / p.maxLife) * 2.2);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          drawTreasureToken(ctx, p.kind, 7.2, p.color, p.bright);
          ctx.restore();
        }

        // 8. Stage 5 explosive eruption fountain tokens
        for (let i = eruptionsRef.current.length - 1; i >= 0; i -= 1) {
          const e = eruptionsRef.current[i];
          e.life -= dt;
          if (e.life <= 0) {
            eruptionsRef.current.splice(i, 1);
            continue;
          }
          e.vy += e.gravity * dt;
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.rot += e.rotSpd * dt;
          const ratio = e.life / e.maxLife;
          const alpha = Math.min(1, ratio * 2.2);
          if (e.isSpark) {
            drawStarSpark(ctx, e.x, e.y, e.size * (0.45 + 0.55 * ratio), parseHexToRgb(e.color), alpha);
          } else {
            const flip = 0.28 + 0.72 * Math.abs(Math.cos(elapsed * 14 + e.spinPhase));
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(e.x, e.y);
            ctx.rotate(e.rot);
            ctx.scale(flip, 1);
            drawTreasureToken(ctx, e.kind, e.size, e.color, e.bright);
            ctx.restore();
          }
        }

        // 9. Ambient & burst star twinkles
        for (let i = sparksRef.current.length - 1; i >= 0; i -= 1) {
          const s = sparksRef.current[i];
          s.life -= dt;
          if (s.life <= 0) {
            sparksRef.current.splice(i, 1);
            continue;
          }
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          const ratio = s.life / s.maxLife;
          drawStarSpark(ctx, s.x, s.y, s.size * (0.5 + 0.5 * ratio), s.rgb, Math.sin(ratio * Math.PI));
        }
      };

      rafId = window.requestAnimationFrame(render);
      return () => {
        window.cancelAnimationFrame(rafId);
        resizeObs?.disconnect();
      };
    }, [compact]);

    const isTh = locale === 'th';
    const readyLabel = isTh ? 'พร้อมแตก!' : 'READY!';

    return (
      <section
        ref={hostRef}
        className={`tv-dock${compact ? ' tv-dock--compact' : ''}${className ? ` ${className}` : ''}`}
        style={
          themeAccent
            ? ({ '--tv-dock-accent': themeAccent } as CSSProperties)
            : undefined
        }
        aria-label={isTh ? 'คลังสมบัติสะสม 3 เทพ' : 'Three-Guardian Growing Treasure Vaults'}
      >
        <canvas ref={canvasRef} className="tv-dock-canvas" aria-hidden="true" />

        <div className="tv-dock-grid">
          {configs.map((cfg) => {
            const snap = vaults[cfg.id];
            const current = snap?.current ?? 0;
            const target = snap?.target ?? cfg.target;
            const isErupting = Boolean(eruptingIds?.includes(cfg.id) || snap?.stage === 5);
            const stage = getVisualFillStage(current, target, isErupting);
            const isNearFull = stage === 4 || Boolean(snap?.isNearFull);
            const pop = deltaPops[cfg.id];
            const name = isTh ? cfg.nameTh : cfg.nameEn;

            const content = (
              <>
                {pop && (
                  <span key={pop.key} className="tv-delta-pop" aria-hidden="true">
                    +{pop.points}
                  </span>
                )}

                <div className="tv-col-head">
                  <div className="tv-portrait-frame">
                    {cfg.portraitSrc ? (
                      <img
                        src={cfg.portraitSrc}
                        alt={name}
                        className="tv-portrait-img"
                        loading="eager"
                        decoding="sync"
                      />
                    ) : (
                      <span className="tv-portrait-glyph" aria-hidden="true">
                        {cfg.shapeGlyph}
                      </span>
                    )}
                  </div>
                  <span className="tv-char-name">{name}</span>
                </div>

                <div className="tv-col-foot">
                  {isNearFull && !isErupting && (
                    <span className="tv-ready-badge">{readyLabel}</span>
                  )}
                  <span className="tv-count-pill" data-vault-count={cfg.id}>
                    <span className="tv-count-glyph" aria-hidden="true">
                      {cfg.shapeGlyph}
                    </span>
                    <span>
                      {current}/{target}
                    </span>
                  </span>
                </div>
              </>
            );

            const colStyle = {
              '--tv-color': cfg.color,
              '--tv-bright': cfg.brightColor,
              '--tv-bg': cfg.accentBg,
            } as CSSProperties;

            const colClass = `tv-col${isNearFull ? ' is-near-full' : ''}${
              isErupting ? ' is-erupting' : ''
            }`;

            if (onGuardianClick) {
              return (
                <button
                  key={cfg.id}
                  type="button"
                  data-vault-guardian={cfg.id}
                  data-vault-stage={stage}
                  className={`${colClass} tv-col--interactive`}
                  style={colStyle}
                  onClick={() => onGuardianClick(cfg.id)}
                >
                  {content}
                </button>
              );
            }

            return (
              <div
                key={cfg.id}
                data-vault-guardian={cfg.id}
                data-vault-stage={stage}
                className={colClass}
                style={colStyle}
              >
                {content}
              </div>
            );
          })}
        </div>
      </section>
    );
  },
);
