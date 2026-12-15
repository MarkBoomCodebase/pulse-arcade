import { Assets, Filter, GlProgram, Texture, UniformGroup } from 'pixi.js';
import { GUARDIAN_BY_ID } from '../config/guardiansConfig';
import type { GuardianId, TrinityLowSymbolId, TrinitySymbolId } from '../types';

export const TRINITY_BACKDROP_IMG = '/assets/golden-trinity/backdrop.jpg';
export const TRINITY_STAGE_BG_IMG = '/assets/golden-trinity/stage-bg.jpg';

export const TRINITY_GUARDIAN_IMAGES: Readonly<Record<GuardianId, string>> = {
  guardian_gold: '/assets/golden-trinity/guardian-gold.jpg',
  guardian_jade: '/assets/golden-trinity/guardian-jade.jpg',
  guardian_crimson: '/assets/golden-trinity/guardian-crimson.jpg',
};

export const TRINITY_SYMBOL_IMAGES: Partial<Record<TrinitySymbolId, string>> = {
  WILD: '/assets/golden-trinity/sym-wild.jpg',
  SCATTER: '/assets/golden-trinity/sym-scatter.jpg',
  COL_GOLD: '/assets/golden-trinity/sym-col-gold.jpg',
  COL_JADE: '/assets/golden-trinity/sym-col-jade.jpg',
  COL_RUBY: '/assets/golden-trinity/sym-col-ruby.jpg',
  CROWN: '/assets/golden-trinity/sym-crown.jpg',
  INGOT: '/assets/golden-trinity/sym-ingot.jpg',
  LANTERN: '/assets/golden-trinity/sym-lantern.jpg',
  FAN: '/assets/golden-trinity/sym-fan.jpg',
  DRUM: '/assets/golden-trinity/sym-drum.jpg',
};

export const TRINITY_COLORS = {
  obsidian: 0x0a0810,
  palaceDeep: 0x160a14,
  lacquerDark: 0x1b0d17,
  gold: 0xffb830,
  goldBright: 0xffeba8,
  goldDeep: 0x8f5608,
  jade: 0x10e8a0,
  jadeBright: 0xbaffea,
  jadeDeep: 0x065c42,
  crimson: 0xff2a55,
  crimsonBright: 0xffa6ba,
  crimsonDeep: 0x6e081f,
  ivory: 0xfff7e6,
  celestialSlate: 0x2f2544,
} as const;

export const GUARDIAN_HEX_COLOR: Readonly<Record<GuardianId, number>> = {
  guardian_gold: TRINITY_COLORS.gold,
  guardian_jade: TRINITY_COLORS.jade,
  guardian_crimson: TRINITY_COLORS.crimson,
};

export const GUARDIAN_BRIGHT_COLOR: Readonly<Record<GuardianId, number>> = {
  guardian_gold: TRINITY_COLORS.goldBright,
  guardian_jade: TRINITY_COLORS.jadeBright,
  guardian_crimson: TRINITY_COLORS.crimsonBright,
};

export function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

export function hexToRgbNorm(hex: number): [number, number, number] {
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

export function hexStringToNumber(hex: string, fallback = TRINITY_COLORS.gold): number {
  const cleaned = hex.trim().replace(/^#/, '');
  const parsed = Number.parseInt(cleaned, 16);
  return Number.isFinite(parsed) ? parsed : fallback;
}

// ============================================================================
// 1. Custom PixiJS v8 GLSL Shockwave Distortion Filter
//    Computes uInputSize / uOutputFrame UV normalization in the vertex shader
//    and passes `out vec2 vNormUv` + `out vec2 vUvMax` to fragment shader
//    to eliminate WebGL1/WebGL2 cross-stage uniform precision compile errors.
// ============================================================================

const TRINITY_SHOCKWAVE_VERT = /* glsl */ `
in vec2 aPosition;
out vec2 vTextureCoord;
out vec2 vNormUv;
out vec2 vUvMax;

uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;

vec4 filterVertexPosition( void )
{
    vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
    position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
    position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
    return vec4(position, 0.0, 1.0);
}

vec2 filterTextureCoord( void )
{
    return aPosition * (uOutputFrame.zw * uInputSize.zw);
}

void main(void)
{
    gl_Position = filterVertexPosition();
    vTextureCoord = filterTextureCoord();
    vNormUv = aPosition;
    vUvMax = max(uOutputFrame.zw * uInputSize.zw, vec2(0.0001));
}
`;

const TRINITY_SHOCKWAVE_FRAG = /* glsl */ `
in vec2 vTextureCoord;
in vec2 vNormUv;
in vec2 vUvMax;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform vec2 uCenter;
uniform float uRadius;
uniform float uStrength;
uniform float uBandWidth;
uniform float uAspect;
uniform vec3 uTint;

void main()
{
    vec2 delta = vNormUv - uCenter;
    vec2 aspectDelta = vec2(delta.x * uAspect, delta.y);
    float dist = length(aspectDelta);
    float diff = dist - uRadius;
    float absDiff = abs(diff);

    if (uStrength <= 0.0004 || absDiff > uBandWidth) {
        finalColor = texture(uTexture, vTextureCoord);
        return;
    }

    float norm = diff / max(uBandWidth, 0.001);
    float waveMask = max(0.0, cos(norm * 1.5707963));
    float ridge = waveMask * waveMask;
    float disp = sin(norm * 3.14159265) * ridge * uStrength;

    vec2 dir = dist > 0.0001 ? normalize(aspectDelta) : vec2(0.0, 1.0);
    vec2 uvOff = vec2(dir.x / max(uAspect, 0.1), dir.y) * disp * vUvMax;

    vec2 uvR = clamp(vTextureCoord + uvOff * 1.18, vec2(0.0005), vUvMax - vec2(0.0005));
    vec2 uvG = clamp(vTextureCoord + uvOff, vec2(0.0005), vUvMax - vec2(0.0005));
    vec2 uvB = clamp(vTextureCoord + uvOff * 0.82, vec2(0.0005), vUvMax - vec2(0.0005));

    float r = texture(uTexture, uvR).r;
    vec4 gSample = texture(uTexture, uvG);
    float b = texture(uTexture, uvB).b;

    vec3 secondary = vec3(1.0, 0.88, 0.56);
    vec3 corona = mix(uTint, secondary, clamp(0.5 + norm * 0.65, 0.0, 1.0));
    float glowAmt = ridge * min(0.52, uStrength * 9.5);
    finalColor = vec4(vec3(r, gSample.g, b) + corona * glowAmt * gSample.a, gSample.a);
}
`;

export class TrinityShockwaveFilter extends Filter {
  private readonly uniforms: {
    uCenter: Float32Array;
    uRadius: number;
    uStrength: number;
    uBandWidth: number;
    uAspect: number;
    uTint: Float32Array;
  };

  constructor() {
    const [r, g, b] = hexToRgbNorm(TRINITY_COLORS.gold);
    const uniformGroup = new UniformGroup({
      uCenter: { value: new Float32Array([0.5, 0.5]), type: 'vec2<f32>' },
      uRadius: { value: 0.0, type: 'f32' },
      uStrength: { value: 0.0, type: 'f32' },
      uBandWidth: { value: 0.16, type: 'f32' },
      uAspect: { value: 1.4, type: 'f32' },
      uTint: { value: new Float32Array([r, g, b]), type: 'vec3<f32>' },
    });

    const glProgram = GlProgram.from({
      vertex: TRINITY_SHOCKWAVE_VERT,
      fragment: TRINITY_SHOCKWAVE_FRAG,
      name: 'trinity-shockwave-filter',
    });

    super({
      glProgram,
      resources: { trinityUniforms: uniformGroup },
      padding: 0,
    });

    this.uniforms = uniformGroup.uniforms as unknown as typeof this.uniforms;
    this.enabled = false;
  }

  public setState(
    cx: number,
    cy: number,
    radius: number,
    strength: number,
    bandWidth: number,
    aspect: number,
    tintHex: number = TRINITY_COLORS.gold,
  ): void {
    const [r, g, b] = hexToRgbNorm(tintHex);
    this.uniforms.uCenter[0] = cx;
    this.uniforms.uCenter[1] = cy;
    this.uniforms.uRadius = radius;
    this.uniforms.uStrength = strength;
    this.uniforms.uBandWidth = bandWidth;
    this.uniforms.uAspect = Math.max(0.25, aspect);
    this.uniforms.uTint[0] = r;
    this.uniforms.uTint[1] = g;
    this.uniforms.uTint[2] = b;
    this.enabled = strength > 0.0005;
  }
}

export function createSafeTrinityShockwaveFilter(): TrinityShockwaveFilter | null {
  try {
    return new TrinityShockwaveFilter();
  } catch {
    return null;
  }
}

// ============================================================================
// 2. Zero-Black-Ring Procedural Particle & Effect Textures
// ============================================================================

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

/**
 * Same-hue zero-alpha radial glow texture (`rgba(r,g,b,0)` outer stop, NEVER `rgba(0,0,0,0)`).
 * Guarantees zero dark halo rings under additive (`blendMode = 'add'`) rendering.
 */
export function createTrinityGlowTexture(hexColor: number, size = 64): Texture {
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const c = size / 2;
    const [r, g, b] = hexToRgb(hexColor);
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.2, `rgba(${r}, ${g}, ${b}, 0.94)`);
    grad.addColorStop(0.52, `rgba(${r}, ${g}, ${b}, 0.34)`);
    grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  return Texture.from(canvas);
}

/**
 * Crisp 4-point celestial star flare with same-hue zero-alpha falloff.
 */
export function createStarSparkTexture(hexColor: number, size = 64): Texture {
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const c = size / 2;
    const [r, g, b] = hexToRgb(hexColor);

    const halo = ctx.createRadialGradient(c, c, 0, c, c, c * 0.85);
    halo.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
    halo.addColorStop(0.24, `rgba(${r}, ${g}, ${b}, 0.72)`);
    halo.addColorStop(0.6, `rgba(${r}, ${g}, ${b}, 0.16)`);
    halo.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(c, c);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    for (let i = 0; i < 2; i += 1) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(0, -c * 0.9);
      ctx.quadraticCurveTo(c * 0.08, -c * 0.08, c * 0.9, 0);
      ctx.quadraticCurveTo(c * 0.08, c * 0.08, 0, c * 0.9);
      ctx.quadraticCurveTo(-c * 0.08, c * 0.08, -c * 0.9, 0);
      ctx.quadraticCurveTo(-c * 0.08, -c * 0.08, 0, -c * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  return Texture.from(canvas);
}

/**
 * Sculpted 3D Imperial Gold Coin texture with beveled rim, octagonal inner recess,
 * and specular highlight for coin fountains and Aurelius's orbiting ring.
 */
export function createTrinityCoinTexture(size = 64): Texture {
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const c = size / 2;
    const r = c - 3;

    // Outer 3D metallic edge bevel
    const rim = ctx.createLinearGradient(4, 4, size - 4, size - 4);
    rim.addColorStop(0.0, '#FFF8D4');
    rim.addColorStop(0.28, '#FFD358');
    rim.addColorStop(0.62, '#D9860D');
    rim.addColorStop(0.84, '#9B5404');
    rim.addColorStop(1.0, '#FFE79A');

    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fillStyle = rim;
    ctx.fill();

    // Inner recessed gold face
    const face = ctx.createRadialGradient(c - r * 0.28, c - r * 0.28, 2, c, c, r * 0.84);
    face.addColorStop(0.0, '#FFF6C8');
    face.addColorStop(0.42, '#FFB830');
    face.addColorStop(0.85, '#B66306');
    face.addColorStop(1.0, '#783B02');

    ctx.beginPath();
    ctx.arc(c, c, r * 0.82, 0, Math.PI * 2);
    ctx.fillStyle = face;
    ctx.fill();

    ctx.lineWidth = Math.max(2, size * 0.04);
    ctx.strokeStyle = '#FFF5C4';
    ctx.stroke();

    // Imperial octagonal-framed square center aperture
    const sq = r * 0.28;
    ctx.fillStyle = '#3A1708';
    ctx.fillRect(c - sq, c - sq, sq * 2, sq * 2);
    ctx.lineWidth = Math.max(1.5, size * 0.032);
    ctx.strokeStyle = '#FFE9A3';
    ctx.strokeRect(c - sq, c - sq, sq * 2, sq * 2);

    // Specular arc glint on top-left rim
    ctx.beginPath();
    ctx.arc(c, c, r * 0.88, -Math.PI * 0.85, -Math.PI * 0.32);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = Math.max(1.8, size * 0.036);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  return Texture.from(canvas);
}

/**
 * Luminous curved Jade Lotus Petal texture for Jadeia's aura & Free Spins bursts.
 */
export function createJadeLotusPetalTexture(
  hexColor: number = TRINITY_COLORS.jade,
  size = 56,
): Texture {
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const c = size / 2;
    const [r, g, b] = hexToRgb(hexColor);
    ctx.save();
    ctx.translate(c, c);

    // Outer petal silhouette
    ctx.beginPath();
    ctx.moveTo(0, -c * 0.88);
    ctx.bezierCurveTo(c * 0.68, -c * 0.34, c * 0.56, c * 0.52, 0, c * 0.88);
    ctx.bezierCurveTo(-c * 0.56, c * 0.52, -c * 0.68, -c * 0.34, 0, -c * 0.88);
    ctx.closePath();

    const grad = ctx.createRadialGradient(0, -c * 0.16, 1, 0, 0, c * 0.9);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
    grad.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, 0.92)`);
    grad.addColorStop(0.78, `rgba(${r}, ${g}, ${b}, 0.45)`);
    grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
    ctx.fillStyle = grad;
    ctx.fill();

    // Fine luminous central vein
    ctx.beginPath();
    ctx.moveTo(0, -c * 0.62);
    ctx.lineTo(0, c * 0.58);
    ctx.strokeStyle = 'rgba(235, 255, 248, 0.82)';
    ctx.lineWidth = Math.max(1.2, size * 0.028);
    ctx.stroke();

    ctx.restore();
  }
  return Texture.from(canvas);
}

/**
 * Faceted Ruby Flame Shard texture for Ignis's flickering halo & Overdrive bursts.
 */
export function createRubyFlameShardTexture(
  hexColor: number = TRINITY_COLORS.crimson,
  size = 56,
): Texture {
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const c = size / 2;
    const [r, g, b] = hexToRgb(hexColor);
    ctx.save();
    ctx.translate(c, c);

    // Outer fiery glow aura (same-hue zero-alpha)
    const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, c * 0.95);
    aura.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, 0.55)`);
    aura.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
    ctx.fillStyle = aura;
    ctx.fillRect(-c, -c, size, size);

    // Sharp faceted diamond flame tongue
    ctx.beginPath();
    ctx.moveTo(0, -c * 0.92);
    ctx.lineTo(c * 0.46, -c * 0.08);
    ctx.lineTo(c * 0.24, c * 0.58);
    ctx.lineTo(0, c * 0.88);
    ctx.lineTo(-c * 0.24, c * 0.58);
    ctx.lineTo(-c * 0.46, -c * 0.08);
    ctx.closePath();

    const flame = ctx.createLinearGradient(0, -c * 0.9, 0, c * 0.85);
    flame.addColorStop(0.0, '#FFF5C2');
    flame.addColorStop(0.28, '#FF8C42');
    flame.addColorStop(0.62, `rgba(${r}, ${g}, ${b}, 0.96)`);
    flame.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.12)`);
    ctx.fillStyle = flame;
    ctx.fill();

    // Inner incandescent core facet
    ctx.beginPath();
    ctx.moveTo(0, -c * 0.48);
    ctx.lineTo(c * 0.18, 0);
    ctx.lineTo(0, c * 0.38);
    ctx.lineTo(-c * 0.18, 0);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 248, 224, 0.92)';
    ctx.fill();

    ctx.restore();
  }
  return Texture.from(canvas);
}

/**
 * Diagonal liquid-gold foil sheen sweep texture for winning/premium tiles.
 */
export function createTrinityFoilSheenTexture(): Texture {
  const created = makeCanvas(128, 128);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0.0, 'rgba(255, 224, 150, 0.0)');
    grad.addColorStop(0.35, 'rgba(255, 224, 150, 0.0)');
    grad.addColorStop(0.47, 'rgba(255, 244, 198, 0.56)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.88)');
    grad.addColorStop(0.54, 'rgba(255, 200, 96, 0.48)');
    grad.addColorStop(0.66, 'rgba(255, 184, 48, 0.0)');
    grad.addColorStop(1.0, 'rgba(255, 184, 48, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  return Texture.from(canvas);
}

// ============================================================================
// 3. Crisp Royal Cards (A, K, Q, J, TEN) & Studio Fallback Symbol Cards
// ============================================================================

interface RoyalStyle {
  glyph: string;
  primary: string;
  bright: string;
  deep: string;
  glowRgb: [number, number, number];
}

const ROYAL_STYLES: Record<TrinityLowSymbolId, RoyalStyle> = {
  A: {
    glyph: 'A',
    primary: '#FF466E',
    bright: '#FFC7D4',
    deep: '#5C081C',
    glowRgb: [255, 70, 110],
  },
  K: {
    glyph: 'K',
    primary: '#FFB830',
    bright: '#FFF2BF',
    deep: '#6E3E05',
    glowRgb: [255, 184, 48],
  },
  Q: {
    glyph: 'Q',
    primary: '#10E8A0',
    bright: '#C4FFEC',
    deep: '#064A34',
    glowRgb: [16, 232, 160],
  },
  J: {
    glyph: 'J',
    primary: '#57B8FF',
    bright: '#D1ECFF',
    deep: '#0D3661',
    glowRgb: [87, 184, 255],
  },
  TEN: {
    glyph: '10',
    primary: '#C98BFF',
    bright: '#F0DCFF',
    deep: '#3D146B',
    glowRgb: [201, 139, 255],
  },
};

function drawChamferedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut, y);
  ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x + cut, y + h);
  ctx.lineTo(x, y + h - cut);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
}

export function createRoyalCardTexture(symbol: TrinityLowSymbolId): Texture {
  const size = 256;
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;

  if (ctx) {
    const st = ROYAL_STYLES[symbol];
    const [r, g, b] = st.glowRgb;
    const cx = size / 2;
    const cy = size / 2;

    // Matching dark #0A0810 obsidian ground
    ctx.fillStyle = '#0A0810';
    ctx.fillRect(0, 0, size, size);

    // Same-hue zero-alpha radial glow behind carved plaque
    const aura = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.48);
    aura.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, 0.34)`);
    aura.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, size, size);

    // Imperial Lacquer Chamfered Plaque
    drawChamferedRectPath(ctx, 26, 22, 204, 212, 24);
    const bodyGrad = ctx.createLinearGradient(26, 22, 230, 234);
    bodyGrad.addColorStop(0.0, '#22152C');
    bodyGrad.addColorStop(0.5, '#130B1B');
    bodyGrad.addColorStop(1.0, '#0B0712');
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    const borderGrad = ctx.createLinearGradient(26, 22, 230, 234);
    borderGrad.addColorStop(0.0, st.bright);
    borderGrad.addColorStop(0.35, st.primary);
    borderGrad.addColorStop(0.75, '#8F6224');
    borderGrad.addColorStop(1.0, st.bright);
    ctx.lineWidth = 6;
    ctx.strokeStyle = borderGrad;
    ctx.stroke();

    // Inner engraved hairline filigree
    drawChamferedRectPath(ctx, 40, 36, 176, 184, 16);
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.45)`;
    ctx.stroke();

    // Sculpted 3D Metallic Letterform
    ctx.save();
    const fontSize = symbol === 'TEN' ? 106 : 126;
    ctx.font = `900 ${fontSize}px "Unbounded", "Sora", "Georgia", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Cast drop shadow
    ctx.fillStyle = 'rgba(4, 2, 10, 0.9)';
    ctx.fillText(st.glyph, cx + 4, cy + 7);

    // Thick dark bevel stroke
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = st.deep;
    ctx.strokeText(st.glyph, cx, cy + 2);

    // Metallic highlight fill
    const fillGrad = ctx.createLinearGradient(cx, cy - 64, cx, cy + 62);
    fillGrad.addColorStop(0.0, '#FFFFFF');
    fillGrad.addColorStop(0.28, st.bright);
    fillGrad.addColorStop(0.68, st.primary);
    fillGrad.addColorStop(1.0, st.deep);
    ctx.fillStyle = fillGrad;
    ctx.fillText(st.glyph, cx, cy + 2);

    // Crisp rim highlight
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.strokeText(st.glyph, cx, cy + 2);
    ctx.restore();
  }

  return Texture.from(canvas);
}

/**
 * Rich procedural fallback emblem texture for every non-royal symbol (used before
 * studio .jpg loads or if any asset fails to load).
 */
export function createFallbackSymbolTexture(symbol: TrinitySymbolId): Texture {
  if (
    symbol === 'A' ||
    symbol === 'K' ||
    symbol === 'Q' ||
    symbol === 'J' ||
    symbol === 'TEN'
  ) {
    return createRoyalCardTexture(symbol);
  }

  const size = 256;
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    const palette: Record<
      Exclude<TrinitySymbolId, TrinityLowSymbolId>,
      { hex: number; bright: string; glyph: string; shape: 'octagon' | 'lotus' | 'diamond' | 'seal' }
    > = {
      COL_GOLD: { hex: TRINITY_COLORS.gold, bright: '#FFF2BF', glyph: '⬡', shape: 'octagon' },
      COL_JADE: { hex: TRINITY_COLORS.jade, bright: '#C8FFF0', glyph: '✿', shape: 'lotus' },
      COL_RUBY: { hex: TRINITY_COLORS.crimson, bright: '#FFC2D1', glyph: '◆', shape: 'diamond' },
      WILD: { hex: TRINITY_COLORS.gold, bright: '#FFEBA8', glyph: '龍', shape: 'seal' },
      SCATTER: { hex: 0xffd24d, bright: '#FFF5C4', glyph: '塔', shape: 'octagon' },
      CROWN: { hex: 0xffb830, bright: '#FFF0B8', glyph: '♛', shape: 'seal' },
      INGOT: { hex: 0xffc845, bright: '#FFF6CC', glyph: '寶', shape: 'octagon' },
      LANTERN: { hex: 0xff3b5c, bright: '#FFC9D4', glyph: '福', shape: 'seal' },
      FAN: { hex: 0x10e8a0, bright: '#CCFFF0', glyph: '扇', shape: 'lotus' },
      DRUM: { hex: 0xe84838, bright: '#FFD2BD', glyph: '鼓', shape: 'diamond' },
    };

    const meta = palette[symbol];
    const [r, g, b] = hexToRgb(meta.hex);

    ctx.fillStyle = '#0A0810';
    ctx.fillRect(0, 0, size, size);

    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 118);
    glow.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, 0.52)`);
    glow.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.16)`);
    glow.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(cx, cy);
    if (meta.shape === 'octagon') {
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = Math.PI / 8 + (i * Math.PI * 2) / 8;
        const px = Math.cos(a) * 86;
        const py = Math.sin(a) * 86;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (meta.shape === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(0, -94);
      ctx.lineTo(84, 0);
      ctx.lineTo(0, 94);
      ctx.lineTo(-84, 0);
      ctx.closePath();
    } else if (meta.shape === 'lotus') {
      for (let i = 0; i < 6; i += 1) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);
        ctx.beginPath();
        ctx.ellipse(0, -40, 28, 48, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.34)`;
        ctx.fill();
        ctx.strokeStyle = meta.bright;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
    } else {
      drawChamferedRectPath(ctx, -82, -82, 164, 164, 24);
    }

    const jewel = ctx.createRadialGradient(-20, -24, 6, 0, 0, 92);
    jewel.addColorStop(0.0, '#FFFFFF');
    jewel.addColorStop(0.28, meta.bright);
    jewel.addColorStop(0.68, `rgb(${r}, ${g}, ${b})`);
    jewel.addColorStop(1.0, `rgba(${Math.round(r * 0.3)}, ${Math.round(g * 0.25)}, ${Math.round(b * 0.25)}, 0.96)`);
    ctx.fillStyle = jewel;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = meta.bright;
    ctx.stroke();

    ctx.font = '900 84px "Sora", "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0A0810';
    ctx.fillText(meta.glyph, 0, 4);
    ctx.restore();
  }

  return Texture.from(canvas);
}

/**
 * Graceful dark celestial shrine gradient fallback while `stage-bg.jpg` loads.
 */
export function createFallbackStageBgTexture(): Texture {
  const created = makeCanvas(640, 360);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, 360);
    bg.addColorStop(0.0, '#1B0A16');
    bg.addColorStop(0.45, '#120814');
    bg.addColorStop(1.0, '#0A0810');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 640, 360);

    // Three soft celestial shrine halos positioned behind the 3 Guardian pedestals
    const halos: Array<[number, number, number, number, number]> = [
      [115, 165, 255, 184, 48],
      [320, 150, 16, 232, 160],
      [525, 165, 255, 42, 85],
    ];
    for (const [x, y, r, g, b] of halos) {
      const grad = ctx.createRadialGradient(x, y, 8, x, y, 160);
      grad.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, 0.28)`);
      grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.08)`);
      grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 640, 360);
    }

    // Subtle golden palace horizon arch hairline
    ctx.strokeStyle = 'rgba(255, 184, 48, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 316);
    ctx.quadraticCurveTo(320, 294, 640, 316);
    ctx.stroke();
  }
  return Texture.from(canvas);
}

/**
 * Graceful luminous celestial portrait sigil fallback while `guardian-{gold,jade,crimson}.jpg` loads.
 */
export function createFallbackGuardianPortraitTexture(id: GuardianId): Texture {
  const size = 256;
  const created = makeCanvas(size, size);
  if (!created) return Texture.WHITE;
  const { canvas, ctx } = created;
  if (ctx) {
    const cfg = GUARDIAN_BY_ID[id];
    const hex = GUARDIAN_HEX_COLOR[id];
    const [r, g, b] = hexToRgb(hex);
    const cx = size / 2;
    const cy = size / 2;

    ctx.fillStyle = '#0A0810';
    ctx.fillRect(0, 0, size, size);

    const aura = ctx.createRadialGradient(cx, cy * 0.9, 12, cx, cy, 120);
    aura.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, 0.62)`);
    aura.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.18)`);
    aura.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, size, size);

    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.strokeStyle = cfg.color;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.font = '800 96px "Sora", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFF8E8';
    ctx.fillText(cfg.shapeGlyph, cx, cy + 4);
  }
  return Texture.from(canvas);
}

// ============================================================================
// 4. Shared Asset Cache & Preloader
// ============================================================================

let sharedStageBgPromise: Promise<Texture> | null = null;
let sharedGuardiansPromise: Promise<Record<GuardianId, Texture>> | null = null;
let sharedSymbolsPromise: Promise<Record<TrinitySymbolId, Texture>> | null = null;

export function loadTrinityStageBgTexture(): Promise<Texture> {
  if (!sharedStageBgPromise) {
    sharedStageBgPromise = Assets.load<Texture>(TRINITY_STAGE_BG_IMG).catch(() =>
      createFallbackStageBgTexture(),
    );
  }
  return sharedStageBgPromise;
}

export function loadTrinityGuardianTextures(): Promise<Record<GuardianId, Texture>> {
  if (!sharedGuardiansPromise) {
    sharedGuardiansPromise = (async () => {
      const ids: GuardianId[] = ['guardian_gold', 'guardian_jade', 'guardian_crimson'];
      const entries = await Promise.all(
        ids.map(async (id) => {
          try {
            const tex = await Assets.load<Texture>(TRINITY_GUARDIAN_IMAGES[id]);
            return [id, tex] as const;
          } catch {
            return [id, createFallbackGuardianPortraitTexture(id)] as const;
          }
        }),
      );
      return Object.fromEntries(entries) as Record<GuardianId, Texture>;
    })();
  }
  return sharedGuardiansPromise;
}

export function loadTrinitySymbolTextures(): Promise<Record<TrinitySymbolId, Texture>> {
  if (!sharedSymbolsPromise) {
    sharedSymbolsPromise = (async () => {
      const imageEntries = Object.entries(TRINITY_SYMBOL_IMAGES) as Array<
        [TrinitySymbolId, string]
      >;
      const loaded = await Promise.all(
        imageEntries.map(async ([sym, url]) => {
          try {
            const tex = await Assets.load<Texture>(url);
            return [sym, tex] as const;
          } catch {
            return [sym, createFallbackSymbolTexture(sym)] as const;
          }
        }),
      );

      const map: Partial<Record<TrinitySymbolId, Texture>> = {};
      for (const [sym, tex] of loaded) {
        map[sym] = tex;
      }

      map.A = createRoyalCardTexture('A');
      map.K = createRoyalCardTexture('K');
      map.Q = createRoyalCardTexture('Q');
      map.J = createRoyalCardTexture('J');
      map.TEN = createRoyalCardTexture('TEN');

      return map as Record<TrinitySymbolId, Texture>;
    })();
  }
  return sharedSymbolsPromise;
}

export async function preloadTrinityVisualAssets(): Promise<void> {
  await Promise.all([
    loadTrinityStageBgTexture(),
    loadTrinityGuardianTextures(),
    loadTrinitySymbolTextures(),
  ]);
}
