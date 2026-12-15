import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { VisualFillStage } from '../guardianCollection';
import { getVisualFillStage } from '../guardianCollection';

export type PixiPileTheme = 'gold' | 'jade' | 'crimson';

export interface PixiPileSlotSpec {
  readonly id: string;
  readonly theme: PixiPileTheme;
  readonly color: number;
  readonly brightColor: number;
}

interface PyramidPieceSlot {
  /** Normalized X offset relative to basin width (-0.52..+0.52). */
  nx: number;
  /** Normalized Y offset upward from basin interior floor (0..1.05). */
  ny: number;
  /** Slight organic tilt angle in radians. */
  rotation: number;
  /** Relative sprite size multiplier. */
  sizeMult: number;
  /** 0 = primary token (coin / lotus / ruby), 1 = secondary hero treasure (sycee / emerald / fire gem). */
  variant: 0 | 1;
  /** True for Stage 4 rim-overflow pieces rendered in front of the front bowl lip! */
  isOverflow: boolean;
}

interface MoundPieceNode {
  sprite: Sprite;
  spec: PyramidPieceSlot;
  visibleProgress: number;
  targetVisible: boolean;
  glintPhase: number;
}

interface DropToken {
  sprite: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  bounces: number;
  life: number;
  maxLife: number;
  rotSpeed: number;
  baseScale: number;
}

interface EruptionToken {
  sprite: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  rotSpeed: number;
  spinPhase: number;
  baseScale: number;
  isSpark: boolean;
}

interface SparkleMote {
  sprite: Sprite;
  x: number;
  y: number;
  vy: number;
  vx: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

/**
 * 28 physical layered 3D token coordinates forming a lush bottom-to-top pyramid
 * inside the sculpted basin plus 4 Stage-4 overflow pieces spilling over the edges!
 */
const PYRAMID_SLOTS: readonly PyramidPieceSlot[] = [
  // Row 0: Basin floor (7 tokens — Stage 1 base)
  { nx: -0.37, ny: 0.04, rotation: -0.18, sizeMult: 0.96, variant: 0, isOverflow: false },
  { nx: -0.24, ny: 0.02, rotation: 0.12, sizeMult: 1.0, variant: 1, isOverflow: false },
  { nx: -0.11, ny: 0.05, rotation: -0.06, sizeMult: 0.98, variant: 0, isOverflow: false },
  { nx: 0.02, ny: 0.01, rotation: 0.05, sizeMult: 1.06, variant: 1, isOverflow: false },
  { nx: 0.14, ny: 0.05, rotation: -0.1, sizeMult: 0.98, variant: 0, isOverflow: false },
  { nx: 0.26, ny: 0.03, rotation: 0.14, sizeMult: 1.0, variant: 1, isOverflow: false },
  { nx: 0.38, ny: 0.05, rotation: 0.2, sizeMult: 0.95, variant: 0, isOverflow: false },

  // Row 1: Mid-lower mound (6 tokens — Stage 1 -> 2)
  { nx: -0.31, ny: 0.22, rotation: -0.14, sizeMult: 1.0, variant: 1, isOverflow: false },
  { nx: -0.18, ny: 0.24, rotation: 0.08, sizeMult: 0.96, variant: 0, isOverflow: false },
  { nx: -0.06, ny: 0.21, rotation: -0.04, sizeMult: 1.04, variant: 0, isOverflow: false },
  { nx: 0.07, ny: 0.24, rotation: 0.09, sizeMult: 1.02, variant: 1, isOverflow: false },
  { nx: 0.19, ny: 0.22, rotation: -0.11, sizeMult: 0.98, variant: 0, isOverflow: false },
  { nx: 0.31, ny: 0.23, rotation: 0.16, sizeMult: 1.0, variant: 1, isOverflow: false },

  // Row 2: Mid-upper heap (5 tokens — Stage 2 -> 3)
  { nx: -0.24, ny: 0.42, rotation: -0.12, sizeMult: 1.02, variant: 0, isOverflow: false },
  { nx: -0.11, ny: 0.45, rotation: 0.06, sizeMult: 1.05, variant: 1, isOverflow: false },
  { nx: 0.01, ny: 0.43, rotation: -0.03, sizeMult: 1.08, variant: 0, isOverflow: false },
  { nx: 0.13, ny: 0.45, rotation: 0.08, sizeMult: 1.04, variant: 1, isOverflow: false },
  { nx: 0.25, ny: 0.41, rotation: 0.14, sizeMult: 1.0, variant: 0, isOverflow: false },

  // Row 3: High crest above rim (4 tokens — Stage 3)
  { nx: -0.16, ny: 0.64, rotation: -0.1, sizeMult: 1.04, variant: 1, isOverflow: false },
  { nx: -0.05, ny: 0.67, rotation: 0.04, sizeMult: 1.08, variant: 0, isOverflow: false },
  { nx: 0.07, ny: 0.66, rotation: -0.07, sizeMult: 1.08, variant: 1, isOverflow: false },
  { nx: 0.17, ny: 0.63, rotation: 0.12, sizeMult: 1.02, variant: 0, isOverflow: false },

  // Row 4: Crown apex (2 tokens — top of heaped mountain)
  { nx: -0.06, ny: 0.85, rotation: -0.06, sizeMult: 1.06, variant: 0, isOverflow: false },
  { nx: 0.05, ny: 0.89, rotation: 0.06, sizeMult: 1.14, variant: 1, isOverflow: false },

  // Row 5: Stage 4 OVERFLOWING SPILLOVER (4 tokens spilling over front & side rims!)
  { nx: -0.47, ny: 0.16, rotation: -0.42, sizeMult: 0.96, variant: 0, isOverflow: true },
  { nx: 0.47, ny: 0.16, rotation: 0.42, sizeMult: 0.96, variant: 0, isOverflow: true },
  { nx: -0.22, ny: -0.05, rotation: -0.22, sizeMult: 1.02, variant: 1, isOverflow: true },
  { nx: 0.21, ny: -0.04, rotation: 0.22, sizeMult: 1.02, variant: 0, isOverflow: true },
];

function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function makeCanvas(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

function createSameHueGlowTexture(hex: number, size = 64): Texture {
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const c = size / 2;
    const [r, g, b] = hexToRgb(hex);
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.22, `rgba(${r}, ${g}, ${b}, 0.92)`);
    grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.3)`);
    grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  return Texture.from(canvas);
}

function createStarGlintTexture(hex: number, size = 48): Texture {
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const c = size / 2;
    const [r, g, b] = hexToRgb(hex);
    const halo = ctx.createRadialGradient(c, c, 0, c, c, c * 0.85);
    halo.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
    halo.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, 0.65)`);
    halo.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(c, c);
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < 2; i += 1) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(0, -c * 0.88);
      ctx.quadraticCurveTo(c * 0.09, -c * 0.09, c * 0.88, 0);
      ctx.quadraticCurveTo(c * 0.09, c * 0.09, 0, c * 0.88);
      ctx.quadraticCurveTo(-c * 0.09, c * 0.09, -c * 0.88, 0);
      ctx.quadraticCurveTo(-c * 0.09, -c * 0.09, 0, -c * 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  return Texture.from(canvas);
}

/** 3D-shaded perspective Gold Coin texture for Aurelius's growing coin mountain. */
function createGoldCoinPieceTexture(size = 56): Texture {
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.52;
    const rx = size * 0.42;
    const ry = size * 0.34;

    // 3D bottom metallic coin thickness edge
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * 0.08, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#7D4104';
    ctx.fill();

    // Raised 24k gold face
    const face = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
    face.addColorStop(0.0, '#FFF8D2');
    face.addColorStop(0.28, '#FFD454');
    face.addColorStop(0.68, '#D9860C');
    face.addColorStop(1.0, '#995005');
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = face;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#FFF5C2';
    ctx.stroke();

    // Square imperial center hole
    const sqW = rx * 0.32;
    const sqH = ry * 0.32;
    ctx.fillStyle = '#381805';
    ctx.fillRect(cx - sqW, cy - sqH, sqW * 2, sqH * 2);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#FFE79A';
    ctx.strokeRect(cx - sqW, cy - sqH, sqW * 2, sqH * 2);

    // Top specular crescent
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.16, cy - ry * 0.44, rx * 0.36, ry * 0.16, -0.25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fill();
  }
  return Texture.from(canvas);
}

/** 3D-shaded sculpted Imperial Gold Sycee Ingot (Yuanbao) texture for Aurelius! */
function createGoldSyceePieceTexture(size = 64): Texture {
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.56;

    // Glowing raised center gold dome
    const dome = ctx.createRadialGradient(cx - 4, cy - 16, 2, cx, cy - 10, 14);
    dome.addColorStop(0.0, '#FFFFFF');
    dome.addColorStop(0.35, '#FFE88C');
    dome.addColorStop(0.85, '#E29412');
    dome.addColorStop(1.0, '#8A4804');
    ctx.beginPath();
    ctx.ellipse(cx, cy - 9, 13, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = dome;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#FFF7CE';
    ctx.stroke();

    // Curved upturned boat wings (Yuanbao silhouette)
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy - 10);
    ctx.quadraticCurveTo(cx - 12, cy - 2, cx, cy - 3);
    ctx.quadraticCurveTo(cx + 12, cy - 2, cx + 26, cy - 10);
    ctx.quadraticCurveTo(cx + 22, cy + 12, cx + 11, cy + 16);
    ctx.lineTo(cx - 11, cy + 16);
    ctx.quadraticCurveTo(cx - 22, cy + 12, cx - 26, cy - 10);
    ctx.closePath();

    const body = ctx.createLinearGradient(cx - 26, cy - 10, cx + 24, cy + 16);
    body.addColorStop(0.0, '#FFF4BA');
    body.addColorStop(0.3, '#FFC53D');
    body.addColorStop(0.7, '#C47108');
    body.addColorStop(1.0, '#783B03');
    ctx.fillStyle = body;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#FFEFA8';
    ctx.stroke();

    // Rim specular sheen
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy - 6);
    ctx.quadraticCurveTo(cx, cy + 1, cx + 20, cy - 6);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  return Texture.from(canvas);
}

/** 5-Petal Glowing Jade Lotus texture for Jadeia's mound. */
function createJadeLotusPieceTexture(size = 56): Texture {
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.58;
    const petals: Array<{ ang: number; len: number; wid: number }> = [
      { ang: -0.82, len: 21, wid: 8 },
      { ang: 0.82, len: 21, wid: 8 },
      { ang: -0.4, len: 24, wid: 9 },
      { ang: 0.4, len: 24, wid: 9 },
      { ang: 0, len: 26, wid: 10 },
    ];
    for (const p of petals) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p.ang);
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.bezierCurveTo(p.wid, -p.len * 0.35, p.wid * 0.85, -p.len * 0.85, 0, -p.len);
      ctx.bezierCurveTo(-p.wid * 0.85, -p.len * 0.85, -p.wid, -p.len * 0.35, 0, 4);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, -p.len, 0, 4);
      grad.addColorStop(0.0, '#E8FFF7');
      grad.addColorStop(0.35, '#3AF7B8');
      grad.addColorStop(0.85, '#07996B');
      grad.addColorStop(1.0, '#044F38');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = '#C6FFEC';
      ctx.stroke();
      ctx.restore();
    }

    // Golden-jade stamen jewel core
    ctx.beginPath();
    ctx.arc(cx, cy - 6, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF3B8';
    ctx.fill();
  }
  return Texture.from(canvas);
}

/** Faceted Emerald Jewel Crystal texture for Jadeia's mound. */
function createJadeEmeraldPieceTexture(size = 56): Texture {
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    const r = size * 0.38;

    const poly = [
      [cx - r * 0.55, cy - r],
      [cx + r * 0.55, cy - r],
      [cx + r, cy - r * 0.45],
      [cx + r, cy + r * 0.45],
      [cx + r * 0.55, cy + r],
      [cx - r * 0.55, cy + r],
      [cx - r, cy + r * 0.45],
      [cx - r, cy - r * 0.45],
    ];

    ctx.beginPath();
    poly.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0.0, '#D4FFF0');
    g.addColorStop(0.35, '#10E8A0');
    g.addColorStop(0.78, '#057B54');
    g.addColorStop(1.0, '#023B29');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#B8FFEA';
    ctx.stroke();

    // Inner brilliant emerald table facet
    const ir = r * 0.54;
    ctx.beginPath();
    ctx.rect(cx - ir * 0.72, cy - ir, ir * 1.44, ir * 2);
    ctx.fillStyle = 'rgba(218, 255, 242, 0.52)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
  }
  return Texture.from(canvas);
}

/** Faceted Ruby Dragon Crystal texture for Ignis's mound. */
function createRubyCrystalPieceTexture(size = 56): Texture {
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    const rx = size * 0.34;
    const ry = size * 0.44;

    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.lineTo(cx + rx, cy - ry * 0.12);
    ctx.lineTo(cx + rx * 0.72, cy + ry * 0.72);
    ctx.lineTo(cx, cy + ry);
    ctx.lineTo(cx - rx * 0.72, cy + ry * 0.72);
    ctx.lineTo(cx - rx, cy - ry * 0.12);
    ctx.closePath();

    const grad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
    grad.addColorStop(0.0, '#FFD4E0');
    grad.addColorStop(0.28, '#FF2A55');
    grad.addColorStop(0.72, '#9E0628');
    grad.addColorStop(1.0, '#4A0213');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2.1;
    ctx.strokeStyle = '#FFA8BE';
    ctx.stroke();

    // Inner bright ruby ridge facet
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry * 0.68);
    ctx.lineTo(cx + rx * 0.44, cy - ry * 0.05);
    ctx.lineTo(cx, cy + ry * 0.52);
    ctx.lineTo(cx - rx * 0.44, cy - ry * 0.05);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 224, 232, 0.54)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
  }
  return Texture.from(canvas);
}

/** Incandescent Molten Ruby Ember Gem texture for Ignis's mound. */
function createRubyEmberPieceTexture(size = 56): Texture {
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    const r = size * 0.36;

    const grad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.28, 2, cx, cy, r);
    grad.addColorStop(0.0, '#FFF8D6');
    grad.addColorStop(0.28, '#FF9E3B');
    grad.addColorStop(0.62, '#FF2A55');
    grad.addColorStop(1.0, '#6E051E');
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#FFD19C';
    ctx.stroke();

    // Specular star crescent
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.28, cy - r * 0.34, r * 0.28, r * 0.14, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.fill();
  }
  return Texture.from(canvas);
}

function computeVisibleTokenCount(
  current: number,
  target: number,
  stage: VisualFillStage,
): number {
  const total = PYRAMID_SLOTS.length; // 28
  if (stage === 0 || current <= 0) return 0;
  if (stage >= 4) return total;
  const ratio = Math.max(0, Math.min(1, current / Math.max(1, target)));
  // Smooth monotonic progression: Stage 1 (4..8), Stage 2 (9..15), Stage 3 (16..23)
  if (stage === 1) {
    const t = ratio / 0.3;
    return Math.min(8, Math.max(4, Math.round(4 + t * 4)));
  }
  if (stage === 2) {
    const t = (ratio - 0.3) / 0.3;
    return Math.min(15, Math.max(9, Math.round(9 + t * 6)));
  }
  const t = (ratio - 0.6) / 0.25;
  return Math.min(23, Math.max(16, Math.round(16 + t * 7)));
}

/**
 * Single Guardian's PixiJS v8 Physical Growing Treasure Mound:
 * - Sculpted metallic imperial basin/pedestal overlapping lower ~28% of Guardian frame
 * - 28 layered 3D-shaded sprites arranged in a bottom-to-top pyramid + Stage 4 rim overflow
 * - Juicy squash-and-stretch spring swell & 3 bouncing drop-in tokens per collection hit
 * - Stage 4 overflowing tremor + upward light rays + radiant pulsing rim
 * - Stage 5 eruption coin/gem fountain settling cleanly to Surplus Carryover height
 */
export class TreasurePileMound {
  public readonly root = new Container();

  private readonly spec: PixiPileSlotSpec;
  private readonly primaryTex: Texture;
  private readonly secondaryTex: Texture;
  private readonly glowTex: Texture;
  private readonly starTex: Texture;

  private readonly raysGfx = new Graphics();
  private readonly underGlow = new Sprite(Texture.WHITE);
  private readonly moundTransform = new Container();
  private readonly basinBackGfx = new Graphics();
  private readonly pileInnerLayer = new Container();
  private readonly basinFrontGfx = new Graphics();
  private readonly overflowLayer = new Container();
  private readonly basinRimPulseGfx = new Graphics();
  private readonly dropLayer = new Container();
  private readonly sparkleLayer = new Container();
  private readonly eruptionLayer = new Container();

  private readonly pieces: MoundPieceNode[] = [];
  private readonly dropTokens: DropToken[] = [];
  private readonly eruptionTokens: EruptionToken[] = [];
  private readonly sparkles: SparkleMote[] = [];

  private baseX = 0;
  private baseY = 0;
  private basinW = 86;
  private pileMaxH = 38;

  private current = 0;
  private target = 15;
  private stage: VisualFillStage = 0;
  private visibleCount = 0;
  private eruptingTimer = 0;

  // Squash-and-stretch spring physics on deposit/eruption
  private stretchX = 1;
  private stretchY = 1;
  private stretchVelX = 0;
  private stretchVelY = 0;

  private elapsed = 0;
  private lastDepositElapsed = -1;
  private beatBoost = 0;
  private sparkleAccum = 0;
  private reducedMotion = false;
  private disposed = false;

  constructor(
    spec: PixiPileSlotSpec,
    textures: {
      primary: Texture;
      secondary: Texture;
      glow: Texture;
      star: Texture;
    },
  ) {
    this.spec = spec;
    this.primaryTex = textures.primary;
    this.secondaryTex = textures.secondary;
    this.glowTex = textures.glow;
    this.starTex = textures.star;

    this.raysGfx.blendMode = 'add';
    this.raysGfx.alpha = 0;

    this.underGlow.texture = this.glowTex;
    this.underGlow.anchor.set(0.5);
    this.underGlow.blendMode = 'add';
    this.underGlow.alpha = 0.25;

    this.basinRimPulseGfx.blendMode = 'add';
    this.basinRimPulseGfx.alpha = 0;

    this.moundTransform.addChild(
      this.basinBackGfx,
      this.pileInnerLayer,
      this.basinFrontGfx,
      this.overflowLayer,
      this.basinRimPulseGfx,
    );

    this.root.addChild(
      this.raysGfx,
      this.underGlow,
      this.moundTransform,
      this.dropLayer,
      this.sparkleLayer,
      this.eruptionLayer,
    );

    // Prebuild all 28 layered pyramid sprite nodes (zero allocation during spins!)
    for (let i = 0; i < PYRAMID_SLOTS.length; i += 1) {
      const slot = PYRAMID_SLOTS[i];
      const tex = slot.variant === 0 ? this.primaryTex : this.secondaryTex;
      const sprite = new Sprite(tex);
      sprite.anchor.set(0.5);
      sprite.visible = false;
      sprite.rotation = slot.rotation;

      if (slot.isOverflow) {
        this.overflowLayer.addChild(sprite);
      } else {
        this.pileInnerLayer.addChild(sprite);
      }

      this.pieces.push({
        sprite,
        spec: slot,
        visibleProgress: 0,
        targetVisible: false,
        glintPhase: i * 0.73,
      });
    }
  }

  public setLayout(x: number, y: number, basinWidth: number, pileHeight: number): void {
    this.baseX = x;
    this.baseY = y;
    this.basinW = Math.max(54, basinWidth);
    this.pileMaxH = Math.max(22, pileHeight);

    this.root.position.set(this.baseX, this.baseY);
    this.underGlow.width = this.basinW * 1.55;
    this.underGlow.height = this.pileMaxH * 1.65;
    this.underGlow.position.set(0, -this.pileMaxH * 0.26);

    this.drawBasinAndRays();
    this.layoutPieces();
  }

  private drawBasinAndRays(): void {
    const hw = this.basinW * 0.5;
    const bowlH = Math.max(15, this.basinW * 0.22);
    const rimH = Math.max(6, bowlH * 0.36);

    // 1. Back rim interior cavity (behind coins so mound rises convincingly out of the vessel)
    this.basinBackGfx.clear();
    this.basinBackGfx
      .ellipse(0, 0, hw * 0.96, rimH)
      .fill({ color: 0x0b0712, alpha: 0.96 })
      .stroke({ color: this.spec.color, width: 1.6, alpha: 0.78 });

    // Subtle metallic inner-bowl shimmer arc (Stage 0 visual invitation)
    this.basinBackGfx
      .ellipse(0, 1, hw * 0.74, rimH * 0.52)
      .fill({ color: this.spec.color, alpha: 0.16 });

    // 2. Sculpted front imperial metallic pedestal / cauldron lip
    const darkVessel =
      this.spec.theme === 'gold'
        ? 0x2c1706
        : this.spec.theme === 'jade'
          ? 0x06261d
          : 0x2b0813;
    const midVessel =
      this.spec.theme === 'gold'
        ? 0x5c340b
        : this.spec.theme === 'jade'
          ? 0x0b4c39
          : 0x5c0e22;

    this.basinFrontGfx.clear();
    // Main curved vessel body
    this.basinFrontGfx
      .moveTo(-hw * 0.96, 0)
      .quadraticCurveTo(-hw * 0.88, bowlH * 0.95, -hw * 0.44, bowlH)
      .lineTo(hw * 0.44, bowlH)
      .quadraticCurveTo(hw * 0.88, bowlH * 0.95, hw * 0.96, 0)
      .quadraticCurveTo(0, rimH * 1.45, -hw * 0.96, 0)
      .closePath()
      .fill({ color: darkVessel, alpha: 0.98 })
      .stroke({ color: this.spec.color, width: 2.0, alpha: 0.95 });

    // Inner metallic highlight band along vessel belly
    this.basinFrontGfx
      .moveTo(-hw * 0.78, bowlH * 0.34)
      .quadraticCurveTo(0, bowlH * 0.72, hw * 0.78, bowlH * 0.34)
      .stroke({ color: midVessel, width: 3.0, alpha: 0.85 });

    // Bright upper lip trim
    this.basinFrontGfx
      .moveTo(-hw * 0.96, 0)
      .quadraticCurveTo(0, rimH * 1.45, hw * 0.96, 0)
      .stroke({ color: this.spec.brightColor, width: 1.8, alpha: 0.92 });

    // Ornamental center crest jewel on front of pedestal
    const crestY = bowlH * 0.56;
    const crestS = Math.max(3.6, bowlH * 0.24);
    this.basinFrontGfx
      .poly([0, crestY - crestS, crestS * 1.1, crestY, 0, crestY + crestS, -crestS * 1.1, crestY])
      .fill({ color: this.spec.color, alpha: 0.95 })
      .stroke({ color: this.spec.brightColor, width: 1.1, alpha: 0.95 });

    // 3. Stage 4 radiant pulsing rim overlay
    this.basinRimPulseGfx.clear();
    this.basinRimPulseGfx
      .moveTo(-hw * 1.02, -1)
      .quadraticCurveTo(0, rimH * 1.6, hw * 1.02, -1)
      .stroke({ color: this.spec.brightColor, width: 3.4, alpha: 0.95 })
      .moveTo(-hw * 0.98, 1)
      .quadraticCurveTo(0, rimH * 1.5, hw * 0.98, 1)
      .stroke({ color: this.spec.color, width: 5.5, alpha: 0.45 });

    // 4. Warm upward Stage 4 light rays fanning behind the overflowing treasure mountain
    this.raysGfx.clear();
    const rayAngles = [-0.52, -0.25, 0, 0.25, 0.52];
    const rayH = this.pileMaxH * 1.65;
    for (let i = 0; i < rayAngles.length; i += 1) {
      const a = rayAngles[i];
      const topX = Math.sin(a) * rayH * 0.85;
      const topY = -Math.cos(a) * rayH - this.pileMaxH * 0.15;
      const spread = 8 + (i % 2 === 0 ? 4 : 2);
      this.raysGfx
        .poly([-4, 0, 4, 0, topX + spread, topY, topX - spread, topY])
        .fill({ color: i % 2 === 0 ? this.spec.color : this.spec.brightColor, alpha: 0.14 });
    }
  }

  private layoutPieces(): void {
    const tokenPx = Math.max(13, Math.min(24, this.basinW * 0.22));
    for (const node of this.pieces) {
      const { nx, ny, sizeMult } = node.spec;
      node.sprite.x = nx * this.basinW;
      node.sprite.y = -ny * this.pileMaxH;
      const px = tokenPx * sizeMult;
      const baseTexSize = Math.max(1, node.sprite.texture.width || 56);
      const baseScale = px / baseTexSize;
      node.sprite.scale.set(baseScale * Math.max(0.01, node.visibleProgress));
    }
  }

  public syncVault(
    current: number,
    target: number,
    opts?: { triggered?: boolean; immediate?: boolean },
  ): void {
    const prevCurrent = this.current;
    this.current = Math.max(0, current);
    this.target = Math.max(1, target);
    const triggered = Boolean(opts?.triggered);

    const nextStage = getVisualFillStage(this.current, this.target, triggered);
    this.stage = nextStage;
    this.visibleCount = computeVisibleTokenCount(this.current, this.target, nextStage);

    for (let i = 0; i < this.pieces.length; i += 1) {
      const piece = this.pieces[i];
      piece.targetVisible = i < this.visibleCount;
      if (opts?.immediate) {
        piece.visibleProgress = piece.targetVisible ? 1 : 0;
        piece.sprite.visible = piece.targetVisible;
      }
    }

    if (triggered) {
      this.triggerEruption();
    } else if (!opts?.immediate && this.current > prevCurrent) {
      this.triggerDeposit(this.current - prevCurrent);
    }
  }

  /**
   * Juicy deposit impulse on collection hit:
   * - Drops 3 bouncing physical tokens onto the top of the mound
   * - Applies squash-and-stretch spring swell (`scaleX 1.18, scaleY 0.84 -> 1.0`)
   * - Emits golden/themed star flash sparkles
   */
  public triggerDeposit(points = 1): void {
    if (this.disposed) return;
    if (this.elapsed - this.lastDepositElapsed < 0.09) return;
    this.lastDepositElapsed = this.elapsed;

    // Squash-and-stretch spring swell
    const intensity = points >= 2 ? 1.24 : 1.16;
    this.stretchX = intensity;
    this.stretchY = 2 - intensity;
    this.stretchVelX = 0;
    this.stretchVelY = 0;

    // Determine current apex height so dropped tokens bounce right off the top of the mound
    const fillFrac = Math.min(1, this.visibleCount / PYRAMID_SLOTS.length);
    const apexY = -fillFrac * this.pileMaxH * 0.82;
    const tokenPx = Math.max(14, Math.min(24, this.basinW * 0.22));
    const dropCount = points >= 2 ? 4 : 3;

    for (let i = 0; i < dropCount; i += 1) {
      const tex = i % 2 === 0 ? this.primaryTex : this.secondaryTex;
      const spr = new Sprite(tex);
      spr.anchor.set(0.5);
      const baseTexSize = Math.max(1, tex.width || 56);
      const baseScale = tokenPx / baseTexSize;
      spr.scale.set(baseScale);

      const startX = (i - (dropCount - 1) * 0.5) * (this.basinW * 0.16) + (Math.random() - 0.5) * 6;
      const startY = apexY - 26 - Math.random() * 14;
      spr.position.set(startX, startY);
      this.dropLayer.addChild(spr);

      this.dropTokens.push({
        sprite: spr,
        x: startX,
        y: startY,
        vx: (Math.random() - 0.5) * 38,
        vy: -30 - Math.random() * 25,
        targetY: apexY + (Math.random() - 0.5) * 5,
        bounces: 0,
        life: 0.62,
        maxLife: 0.62,
        rotSpeed: (Math.random() - 0.5) * 9,
        baseScale,
      });
    }

    // Golden/themed star flash bursts around top of pile
    for (let s = 0; s < (points >= 2 ? 8 : 5); s += 1) {
      this.spawnSparkle(
        (Math.random() - 0.5) * this.basinW * 0.72,
        apexY - Math.random() * 8,
        true,
      );
    }
  }

  /**
   * Stage 5 AWAKENING ERUPTION! Launches a celebratory fountain of 26 spinning
   * 3D coins / jade lotuses / ruby crystals upward out of the vessel.
   */
  public triggerEruption(): void {
    if (this.disposed) return;
    if (this.eruptingTimer > 0.85) return;
    this.eruptingTimer = 1.05;
    this.stretchX = 1.28;
    this.stretchY = 0.74;
    this.stretchVelX = 0;
    this.stretchVelY = 0;

    const tokenPx = Math.max(15, Math.min(25, this.basinW * 0.24));
    const count = this.reducedMotion ? 10 : 26;

    for (let i = 0; i < count; i += 1) {
      const isSpark = i % 4 === 0;
      const tex = isSpark
        ? this.starTex
        : i % 2 === 0
          ? this.primaryTex
          : this.secondaryTex;
      const spr = new Sprite(tex);
      spr.anchor.set(0.5);
      if (isSpark) spr.blendMode = 'add';
      const baseTexSize = Math.max(1, tex.width || 56);
      const baseScale = (isSpark ? tokenPx * 1.15 : tokenPx * (0.85 + Math.random() * 0.32)) / baseTexSize;
      spr.scale.set(baseScale);

      const startX = (Math.random() - 0.5) * this.basinW * 0.6;
      const startY = -this.pileMaxH * (0.35 + Math.random() * 0.4);
      spr.position.set(startX, startY);
      this.eruptionLayer.addChild(spr);

      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.55;
      const spd = 125 + Math.random() * 175;
      this.eruptionTokens.push({
        sprite: spr,
        x: startX,
        y: startY,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        gravity: isSpark ? 140 : 380,
        life: 0.78 + Math.random() * 0.48,
        maxLife: 1.26,
        rotSpeed: (Math.random() - 0.5) * 11,
        spinPhase: Math.random() * Math.PI * 2,
        baseScale,
        isSpark,
      });
    }
  }

  private spawnSparkle(x: number, y: number, intense = false): void {
    if (this.sparkles.length >= 24) return;
    const spr = new Sprite(this.starTex);
    spr.anchor.set(0.5);
    spr.blendMode = 'add';
    spr.position.set(x, y);
    const baseScale = (intense ? 0.34 : 0.22) + Math.random() * 0.18;
    spr.scale.set(baseScale);
    this.sparkleLayer.addChild(spr);

    this.sparkles.push({
      sprite: spr,
      x,
      y,
      vx: (Math.random() - 0.5) * (intense ? 44 : 16),
      vy: -(intense ? 34 + Math.random() * 34 : 18 + Math.random() * 20),
      life: intense ? 0.52 : 0.78,
      maxLife: intense ? 0.52 : 0.78,
      baseScale,
    });
  }

  public onBeat(strength: number): void {
    this.beatBoost = Math.max(this.beatBoost, Math.min(1, strength));
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = Boolean(reduced);
  }

  public getStage(): VisualFillStage {
    return this.stage;
  }

  public update(dt: number): void {
    if (this.disposed) return;
    this.elapsed += dt;
    this.beatBoost = Math.max(0, this.beatBoost - dt * 3.8);
    if (this.eruptingTimer > 0) {
      this.eruptingTimer = Math.max(0, this.eruptingTimer - dt);
    }
    const motion = this.reducedMotion ? 0.25 : 1.0;

    // 1. Damped squash-and-stretch spring physics
    const k = 230;
    const d = 14;
    this.stretchVelX += (-k * (this.stretchX - 1) - d * this.stretchVelX) * dt;
    this.stretchVelY += (-k * (this.stretchY - 1) - d * this.stretchVelY) * dt;
    this.stretchX += this.stretchVelX * dt;
    this.stretchY += this.stretchVelY * dt;

    // 2. Stage 4 OVERFLOWING subtle tremor + upward light rays + pulsing rim!
    const isOverflowing = this.stage === 4 || this.eruptingTimer > 0;
    const tremorX =
      isOverflowing && !this.reducedMotion
        ? Math.sin(this.elapsed * 34) * (this.eruptingTimer > 0 ? 2.4 : 1.15)
        : 0;
    const tremorY =
      isOverflowing && !this.reducedMotion
        ? Math.cos(this.elapsed * 29) * (this.eruptingTimer > 0 ? 1.8 : 0.85)
        : 0;

    const beatScale = 1 + this.beatBoost * (isOverflowing ? 0.045 : 0.018) * motion;
    this.moundTransform.position.set(tremorX, tremorY);
    this.moundTransform.scale.set(this.stretchX * beatScale, this.stretchY * beatScale);

    // Light rays & radiant rim pulse for Stage 4 / Stage 5
    const targetRaysAlpha = this.eruptingTimer > 0 ? 0.92 : this.stage === 4 ? 0.65 : this.stage === 3 ? 0.2 : 0;
    const pulseWave = 0.72 + 0.28 * Math.sin(this.elapsed * 6.5);
    this.raysGfx.alpha += (targetRaysAlpha * pulseWave - this.raysGfx.alpha) * Math.min(1, dt * 6);
    this.raysGfx.rotation = Math.sin(this.elapsed * 1.4) * 0.06 * motion;

    const targetRimAlpha = this.eruptingTimer > 0 ? 1 : this.stage === 4 ? 0.88 * pulseWave : 0;
    this.basinRimPulseGfx.alpha +=
      (targetRimAlpha - this.basinRimPulseGfx.alpha) * Math.min(1, dt * 7);

    this.underGlow.alpha =
      (this.stage === 0 ? 0.16 : 0.22 + this.stage * 0.12) + this.beatBoost * 0.14;

    // 3. Elastic pop-in & subtle shimmer on each of the 28 layered 3D pyramid tokens
    const tokenPx = Math.max(13, Math.min(24, this.basinW * 0.22));
    for (let i = 0; i < this.pieces.length; i += 1) {
      const node = this.pieces[i];
      if (node.targetVisible) {
        if (node.visibleProgress < 1) {
          node.visibleProgress = Math.min(1, node.visibleProgress + dt * 5.8);
        }
        node.sprite.visible = true;
      } else if (node.visibleProgress > 0) {
        node.visibleProgress = Math.max(0, node.visibleProgress - dt * 5.2);
        if (node.visibleProgress <= 0.01) {
          node.visibleProgress = 0;
          node.sprite.visible = false;
        }
      }

      if (!node.sprite.visible) continue;
      // Elastic overshoot curve during reveal
      const p = node.visibleProgress;
      const popScale = p < 1 ? p + Math.sin(p * Math.PI) * 0.22 : 1;
      const shimmer =
        this.stage >= 3
          ? 1 + 0.04 * Math.sin(this.elapsed * 5.2 + node.glintPhase) * motion
          : 1;
      const baseTexSize = Math.max(1, node.sprite.texture.width || 56);
      const s = ((tokenPx * node.spec.sizeMult) / baseTexSize) * popScale * shimmer;
      node.sprite.scale.set(s);
    }

    // 4. Rising ambient sparkles for Stage 2, 3, and intense Stage 4 overflowing mounds
    if (this.stage >= 2 && !this.reducedMotion) {
      this.sparkleAccum += dt;
      const interval = this.stage >= 4 ? 0.16 : this.stage === 3 ? 0.34 : 0.65;
      if (this.sparkleAccum >= interval) {
        this.sparkleAccum = 0;
        const fillFrac = Math.min(1, this.visibleCount / PYRAMID_SLOTS.length);
        this.spawnSparkle(
          (Math.random() - 0.5) * this.basinW * 0.85,
          -Math.random() * fillFrac * this.pileMaxH,
          this.stage >= 4,
        );
      }
    }

    // 5. Update dropping bouncing tokens on deposit hits
    for (let i = this.dropTokens.length - 1; i >= 0; i -= 1) {
      const t = this.dropTokens[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.dropLayer.removeChild(t.sprite);
        t.sprite.destroy();
        this.dropTokens.splice(i, 1);
        continue;
      }
      t.vy += 420 * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      if (t.y >= t.targetY) {
        t.y = t.targetY;
        if (t.bounces < 2) {
          t.vy = -Math.abs(t.vy) * 0.45;
          t.vx *= 0.65;
          t.bounces += 1;
        } else {
          t.vy = 0;
          t.vx *= 0.8;
        }
      }
      t.sprite.position.set(t.x, t.y);
      t.sprite.rotation += t.rotSpeed * dt;
      const ratio = t.life / t.maxLife;
      t.sprite.alpha = Math.min(1, ratio * 2.4);
    }

    // 6. Update Stage 5 explosive eruption fountain tokens
    for (let i = this.eruptionTokens.length - 1; i >= 0; i -= 1) {
      const e = this.eruptionTokens[i];
      e.life -= dt;
      if (e.life <= 0) {
        this.eruptionLayer.removeChild(e.sprite);
        e.sprite.destroy();
        this.eruptionTokens.splice(i, 1);
        continue;
      }
      e.vy += e.gravity * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.sprite.position.set(e.x, e.y);
      e.sprite.rotation += e.rotSpeed * dt;
      const ratio = e.life / e.maxLife;
      e.sprite.alpha = Math.min(1, ratio * 2.2);
      if (!e.isSpark) {
        const flip = Math.cos(this.elapsed * 14 + e.spinPhase);
        e.sprite.scale.set(e.baseScale * (0.28 + 0.72 * Math.abs(flip)), e.baseScale);
      } else {
        e.sprite.scale.set(e.baseScale * (0.4 + 0.6 * ratio));
      }
    }

    // 7. Update rising sparkle motes
    for (let i = this.sparkles.length - 1; i >= 0; i -= 1) {
      const s = this.sparkles[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.sparkleLayer.removeChild(s.sprite);
        s.sprite.destroy();
        this.sparkles.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.sprite.position.set(s.x, s.y);
      s.sprite.rotation += dt * 3.5;
      const ratio = s.life / s.maxLife;
      s.sprite.alpha = Math.sin(ratio * Math.PI);
      s.sprite.scale.set(s.baseScale * (0.5 + 0.5 * ratio));
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const d of this.dropTokens) d.sprite.destroy();
    for (const e of this.eruptionTokens) e.sprite.destroy();
    for (const s of this.sparkles) s.sprite.destroy();
    this.dropTokens.length = 0;
    this.eruptionTokens.length = 0;
    this.sparkles.length = 0;
    this.pieces.length = 0;
    this.root.destroy({ children: true });
  }
}

/**
 * PixiJS v8 multi-character 5-stage Physical Growing Treasure Mound layer.
 * Embeds directly in front of the 3 Guardians inside `CharacterManager`
 * (or any PixiJS stage!) so players feel progress visually as coins, jade lotuses,
 * and ruby crystals pile up until overflowing and erupting!
 */
export class TreasurePileLayer {
  public readonly container = new Container();

  private readonly mounds = new Map<string, TreasurePileMound>();
  private readonly ownedTextures: Texture[] = [];
  private disposed = false;

  constructor(slots: readonly PixiPileSlotSpec[]) {
    const goldCoin = createGoldCoinPieceTexture(56);
    const goldSycee = createGoldSyceePieceTexture(64);
    const jadeLotus = createJadeLotusPieceTexture(56);
    const jadeEmerald = createJadeEmeraldPieceTexture(56);
    const rubyCrystal = createRubyCrystalPieceTexture(56);
    const rubyEmber = createRubyEmberPieceTexture(56);

    const glowGold = createSameHueGlowTexture(0xffb830, 80);
    const glowJade = createSameHueGlowTexture(0x10e8a0, 80);
    const glowCrimson = createSameHueGlowTexture(0xff2a55, 80);
    const starGold = createStarGlintTexture(0xffb830, 48);
    const starJade = createStarGlintTexture(0x10e8a0, 48);
    const starCrimson = createStarGlintTexture(0xff2a55, 48);

    this.ownedTextures.push(
      goldCoin,
      goldSycee,
      jadeLotus,
      jadeEmerald,
      rubyCrystal,
      rubyEmber,
      glowGold,
      glowJade,
      glowCrimson,
      starGold,
      starJade,
      starCrimson,
    );

    for (const spec of slots) {
      const texPair =
        spec.theme === 'gold'
          ? { primary: goldCoin, secondary: goldSycee, glow: glowGold, star: starGold }
          : spec.theme === 'jade'
            ? { primary: jadeLotus, secondary: jadeEmerald, glow: glowJade, star: starJade }
            : { primary: rubyCrystal, secondary: rubyEmber, glow: glowCrimson, star: starCrimson };

      const mound = new TreasurePileMound(spec, texPair);
      this.mounds.set(spec.id, mound);
      this.container.addChild(mound.root);
    }
  }

  public setSlotLayout(
    id: string,
    x: number,
    y: number,
    basinWidth: number,
    pileHeight: number,
  ): void {
    this.mounds.get(id)?.setLayout(x, y, basinWidth, pileHeight);
  }

  public syncVault(
    id: string,
    current: number,
    target: number,
    opts?: { triggered?: boolean; immediate?: boolean },
  ): void {
    this.mounds.get(id)?.syncVault(current, target, opts);
  }

  public triggerDeposit(id: string, points = 1): void {
    this.mounds.get(id)?.triggerDeposit(points);
  }

  public triggerEruption(id: string): void {
    this.mounds.get(id)?.triggerEruption();
  }

  public getStage(id: string): VisualFillStage {
    return this.mounds.get(id)?.getStage() ?? 0;
  }

  public onBeat(strength: number): void {
    for (const mound of this.mounds.values()) {
      mound.onBeat(strength);
    }
  }

  public setReducedMotion(reduced: boolean): void {
    for (const mound of this.mounds.values()) {
      mound.setReducedMotion(reduced);
    }
  }

  public update(dt: number): void {
    if (this.disposed) return;
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    for (const mound of this.mounds.values()) {
      mound.update(clampedDt);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const mound of this.mounds.values()) {
      mound.dispose();
    }
    this.mounds.clear();
    for (const tex of this.ownedTextures) {
      tex.destroy(true);
    }
    this.ownedTextures.length = 0;
    this.container.destroy({ children: true });
  }

  public destroy(): void {
    this.dispose();
  }
}
