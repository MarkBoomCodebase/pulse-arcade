import { Assets, Filter, GlProgram, Texture, UniformGroup } from 'pixi.js';
import type { KoiSymbolId } from '../types';

export const KOI_ARENA_IMAGE = '/assets/cyber-koi/koi-arena.jpg';
export const KOI_POND_BG_IMAGE = '/assets/cyber-koi/koi-pond-bg.jpg';
export const KOI_BACKDROP_IMAGE = '/assets/cyber-koi/koi-backdrop.jpg';

export const KOI_SYMBOL_IMAGE_MAP: Partial<Record<KoiSymbolId, string>> = {
  WILD: '/assets/cyber-koi/sym-wild.jpg',
  SCATTER: '/assets/cyber-koi/sym-scatter.jpg',
  KOI_GOLD: '/assets/cyber-koi/sym-koi.jpg',
  INGOT: '/assets/cyber-koi/sym-ingot.jpg',
  FAN: '/assets/cyber-koi/sym-fan.jpg',
  COIN: '/assets/cyber-koi/sym-coin.jpg',
};

export const KOI_COLORS = {
  pondDark: 0x050c16,
  lacquerIndigo: 0x0a1628,
  imperialGold: 0xffb830,
  goldBright: 0xffe8a3,
  koiCyan: 0x00f0ff,
  jadeNeon: 0x1ef5b8,
  sakuraPink: 0xff5fa2,
  lanternCrimson: 0xff2e63,
  iceWhite: 0xf4f9ff,
} as const;

// ============================================================================
// 1. Custom PixiJS v8 GLSL Liquid Water-Ripple & Shockwave Filter
// ============================================================================

const RIPPLE_VERT = /* glsl */ `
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

const RIPPLE_FRAG = /* glsl */ `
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
    // Double concentric pond ripple oscillation
    float dispScalar = sin(norm * 6.2831853) * ridge * uStrength;

    vec2 dir = dist > 0.0001 ? normalize(aspectDelta) : vec2(0.0, 1.0);
    vec2 uvOffset = vec2(dir.x / max(uAspect, 0.1), dir.y) * dispScalar * vUvMax;

    vec2 uvR = clamp(vTextureCoord + uvOffset * 1.15, vec2(0.0005), vUvMax - vec2(0.0005));
    vec2 uvG = clamp(vTextureCoord + uvOffset, vec2(0.0005), vUvMax - vec2(0.0005));
    vec2 uvB = clamp(vTextureCoord + uvOffset * 0.85, vec2(0.0005), vUvMax - vec2(0.0005));

    float r = texture(uTexture, uvR).r;
    vec4 gSample = texture(uTexture, uvG);
    float b = texture(uTexture, uvB).b;

    // Electric-cyan water crest blended with molten-gold koi glint
    vec3 crest = mix(vec3(0.0, 0.94, 1.0), vec3(1.0, 0.78, 0.28), clamp(0.5 + norm, 0.0, 1.0));
    float glowAmt = ridge * min(0.42, uStrength * 8.5);
    finalColor = vec4(vec3(r, gSample.g, b) + crest * glowAmt * gSample.a, gSample.a);
}
`;

export class KoiWaterRippleFilter extends Filter {
  private readonly uniforms: {
    uCenter: Float32Array;
    uRadius: number;
    uStrength: number;
    uBandWidth: number;
    uAspect: number;
  };

  constructor() {
    const uniformGroup = new UniformGroup({
      uCenter: { value: new Float32Array([0.5, 0.5]), type: 'vec2<f32>' },
      uRadius: { value: 0.0, type: 'f32' },
      uStrength: { value: 0.0, type: 'f32' },
      uBandWidth: { value: 0.16, type: 'f32' },
      uAspect: { value: 1.77, type: 'f32' },
    });

    const glProgram = GlProgram.from({
      vertex: RIPPLE_VERT,
      fragment: RIPPLE_FRAG,
      name: 'koi-water-ripple-filter',
    });

    super({
      glProgram,
      resources: {
        rippleUniforms: uniformGroup,
      },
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
  ): void {
    this.uniforms.uCenter[0] = cx;
    this.uniforms.uCenter[1] = cy;
    this.uniforms.uRadius = radius;
    this.uniforms.uStrength = strength;
    this.uniforms.uBandWidth = bandWidth;
    this.uniforms.uAspect = Math.max(0.25, aspect);
    this.enabled = strength > 0.0006;
  }
}

export function createSafeKoiRippleFilter(): KoiWaterRippleFilter | null {
  try {
    return new KoiWaterRippleFilter();
  } catch {
    return null;
  }
}

// ============================================================================
// 2. Sculpted Cyber-Mahjong Lacquer Tile Textures (BAMBOO, CIRCLE, CHAR, WIND)
// ============================================================================

type MahjongTileKey = 'BAMBOO' | 'CIRCLE' | 'CHAR' | 'WIND';

interface TileStyle {
  glyph: string;
  subLabel: string;
  primary: string;
  secondary: string;
  innerDark: string;
  glowRgba: string;
}

const MAHJONG_TILE_STYLES: Record<MahjongTileKey, TileStyle> = {
  BAMBOO: {
    glyph: '條',
    subLabel: '8',
    primary: '#1EF5B8',
    secondary: '#C8FFEE',
    innerDark: '#07221d',
    glowRgba: 'rgba(30, 245, 184, 0.36)',
  },
  CIRCLE: {
    glyph: '筒',
    subLabel: '5',
    primary: '#FF5FA2',
    secondary: '#FFD0E4',
    innerDark: '#230b1c',
    glowRgba: 'rgba(255, 95, 162, 0.36)',
  },
  CHAR: {
    glyph: '萬',
    subLabel: '8',
    primary: '#FFB830',
    secondary: '#FFF0BD',
    innerDark: '#221507',
    glowRgba: 'rgba(255, 184, 48, 0.38)',
  },
  WIND: {
    glyph: '東',
    subLabel: 'E',
    primary: '#00F0FF',
    secondary: '#C7FCFF',
    innerDark: '#061c29',
    glowRgba: 'rgba(0, 240, 255, 0.36)',
  },
};

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function createMahjongTileTexture(kind: MahjongTileKey): Texture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const st = MAHJONG_TILE_STYLES[kind];
    const cx = size / 2;
    const cy = size / 2;

    // Deep pond-obsidian ground matching studio icons
    ctx.fillStyle = '#050C16';
    ctx.fillRect(0, 0, size, size);

    // Subtle colored aura behind carved tablet
    const aura = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.48);
    aura.addColorStop(0, st.glowRgba);
    aura.addColorStop(1, 'rgba(5, 12, 22, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, size, size);

    // 3D Stacked Jade-Lacquer Mahjong Tablet Base (depth edge at bottom)
    drawRoundedRectPath(ctx, 28, 22, 200, 214, 28);
    const backGrad = ctx.createLinearGradient(28, 22, 228, 236);
    backGrad.addColorStop(0, '#0f3f4a');
    backGrad.addColorStop(0.5, '#092433');
    backGrad.addColorStop(1, '#144b57');
    ctx.fillStyle = backGrad;
    ctx.fill();

    // Raised Cyber-Ivory Obsidian Faceplate
    drawRoundedRectPath(ctx, 32, 18, 192, 200, 24);
    const faceGrad = ctx.createLinearGradient(32, 18, 224, 218);
    faceGrad.addColorStop(0, '#162842');
    faceGrad.addColorStop(0.45, st.innerDark);
    faceGrad.addColorStop(1, '#09111f');
    ctx.fillStyle = faceGrad;
    ctx.fill();

    // Brushed metallic bevel rim
    const rimGrad = ctx.createLinearGradient(32, 18, 224, 218);
    rimGrad.addColorStop(0, '#D7F5FF');
    rimGrad.addColorStop(0.3, st.primary);
    rimGrad.addColorStop(0.7, '#1B3854');
    rimGrad.addColorStop(1, st.secondary);
    ctx.lineWidth = 6;
    ctx.strokeStyle = rimGrad;
    ctx.stroke();

    // Inner engraved neon circuit filigree border
    drawRoundedRectPath(ctx, 44, 30, 168, 176, 16);
    ctx.lineWidth = 2;
    ctx.strokeStyle = st.primary;
    ctx.globalAlpha = 0.55;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Decorative Suit Motif + Crisp Calligraphy Glyph
    if (kind === 'BAMBOO') {
      // Twin glowing bamboo stalks flanking the jade crest
      for (const offsetX of [-48, 48]) {
        ctx.fillStyle = 'rgba(30, 245, 184, 0.25)';
        ctx.fillRect(cx + offsetX - 6, 56, 12, 124);
        ctx.fillStyle = '#1EF5B8';
        ctx.fillRect(cx + offsetX - 2, 56, 4, 124);
      }
    } else if (kind === 'CIRCLE') {
      // Four luminous sakura orb rings at corners
      for (const [ox, oy] of [
        [-46, -46],
        [46, -46],
        [-46, 46],
        [46, 46],
      ]) {
        ctx.beginPath();
        ctx.arc(cx + ox, cy - 8 + oy, 15, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 95, 162, 0.45)';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    }

    // Center Embossed Mahjong Calligraphy Glyph
    ctx.save();
    ctx.font = '800 112px "Sora", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Cast shadow
    ctx.fillStyle = 'rgba(2, 6, 14, 0.88)';
    ctx.fillText(st.glyph, cx + 3, cy + 2);

    // Metallic gradient fill
    const textGrad = ctx.createLinearGradient(cx, cy - 58, cx, cy + 54);
    textGrad.addColorStop(0.0, '#FFFFFF');
    textGrad.addColorStop(0.28, st.secondary);
    textGrad.addColorStop(0.68, st.primary);
    textGrad.addColorStop(1.0, '#10253A');

    ctx.lineWidth = 8;
    ctx.strokeStyle = '#050c16';
    ctx.lineJoin = 'round';
    ctx.strokeText(st.glyph, cx, cy - 4);

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = st.secondary;
    ctx.strokeText(st.glyph, cx, cy - 4);

    ctx.fillStyle = textGrad;
    ctx.fillText(st.glyph, cx, cy - 4);

    // Subtle top-left corner index mark (authentic Mahjong tile detail)
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillStyle = st.secondary;
    ctx.fillText(st.subLabel, 64, 52);

    ctx.restore();
  }

  return Texture.from(canvas);
}

// ============================================================================
// 3. GPU Particle Textures (Zero Black-Ring Additive Blends)
// ============================================================================

function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

export function createKoiGlowTexture(hexColor: number, size = 64): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const [r, g, b] = hexToRgb(hexColor);
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.18, `rgba(${r}, ${g}, ${b}, 0.94)`);
    grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.34)`);
    grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  return Texture.from(canvas);
}

export function createLotusPetalTexture(hexColor: number, size = 48): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const [r, g, b] = hexToRgb(hexColor);
    ctx.save();
    ctx.translate(c, c);
    ctx.beginPath();
    ctx.moveTo(0, -c * 0.85);
    ctx.bezierCurveTo(c * 0.65, -c * 0.25, c * 0.55, c * 0.55, 0, c * 0.85);
    ctx.bezierCurveTo(-c * 0.55, c * 0.55, -c * 0.65, -c * 0.25, 0, -c * 0.85);
    ctx.closePath();

    const grad = ctx.createRadialGradient(0, -c * 0.15, 2, 0, 0, c * 0.85);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.45, `rgba(${r},${g},${b},0.88)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0.18)`);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }
  return Texture.from(canvas);
}

export function createKoiCoinTexture(size = 64): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const r = c - 3;
    const rim = ctx.createLinearGradient(4, 4, size - 4, size - 4);
    rim.addColorStop(0, '#FFF6C8');
    rim.addColorStop(0.32, '#FFB830');
    rim.addColorStop(0.68, '#B86A08');
    rim.addColorStop(1, '#FFE499');

    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fillStyle = rim;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FFF6C8';
    ctx.stroke();

    // Inner jade-glow square cutout
    const sq = r * 0.34;
    ctx.fillStyle = '#07353d';
    ctx.fillRect(c - sq, c - sq, sq * 2, sq * 2);
    ctx.strokeStyle = '#00F0FF';
    ctx.lineWidth = 2;
    ctx.strokeRect(c - sq, c - sq, sq * 2, sq * 2);
  }
  return Texture.from(canvas);
}

export function createKoiFoilSheenTexture(): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0.0, 'rgba(255, 224, 150, 0.0)');
    grad.addColorStop(0.35, 'rgba(255, 224, 150, 0.0)');
    grad.addColorStop(0.47, 'rgba(255, 245, 204, 0.58)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.88)');
    grad.addColorStop(0.54, 'rgba(255, 210, 110, 0.48)');
    grad.addColorStop(0.66, 'rgba(255, 184, 48, 0.0)');
    grad.addColorStop(1.0, 'rgba(255, 184, 48, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  return Texture.from(canvas);
}

// ============================================================================
// 4. Shared Texture Cache & Preloader
// ============================================================================

let sharedKoiArenaPromise: Promise<Texture> | null = null;
let sharedKoiPondPromise: Promise<Texture> | null = null;
let sharedKoiSymbolsPromise: Promise<Record<KoiSymbolId, Texture>> | null = null;

export function loadKoiPondTexture(): Promise<Texture> {
  if (!sharedKoiPondPromise) {
    sharedKoiPondPromise = Assets.load<Texture>(KOI_POND_BG_IMAGE).catch(() => {
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 360;
      const ctx = c.getContext('2d');
      if (ctx) {
        const g = ctx.createRadialGradient(320, 180, 20, 320, 180, 340);
        g.addColorStop(0, '#0a2236');
        g.addColorStop(0.55, '#061424');
        g.addColorStop(1, '#040a14');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 640, 360);
      }
      return Texture.from(c);
    });
  }
  return sharedKoiPondPromise;
}

export function loadKoiArenaTexture(): Promise<Texture> {
  if (!sharedKoiArenaPromise) {
    sharedKoiArenaPromise = Assets.load<Texture>(KOI_ARENA_IMAGE).catch(() => {
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 360;
      const ctx = c.getContext('2d');
      if (ctx) {
        const g = ctx.createRadialGradient(320, 180, 20, 320, 180, 320);
        g.addColorStop(0, '#0f2b42');
        g.addColorStop(0.55, '#081526');
        g.addColorStop(1, '#050c16');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 640, 360);
      }
      return Texture.from(c);
    });
  }
  return sharedKoiArenaPromise;
}

export function loadKoiSymbolTextures(): Promise<Record<KoiSymbolId, Texture>> {
  if (!sharedKoiSymbolsPromise) {
    sharedKoiSymbolsPromise = (async () => {
      const entries = Object.entries(KOI_SYMBOL_IMAGE_MAP) as Array<[KoiSymbolId, string]>;
      const loaded = await Promise.all(
        entries.map(async ([sym, url]) => {
          try {
            const tex = await Assets.load<Texture>(url);
            return [sym, tex] as const;
          } catch {
            return [sym, createMahjongTileTexture('CHAR')] as const;
          }
        }),
      );

      const map: Partial<Record<KoiSymbolId, Texture>> = {};
      for (const [sym, tex] of loaded) {
        map[sym] = tex;
      }
      map.BAMBOO = createMahjongTileTexture('BAMBOO');
      map.CIRCLE = createMahjongTileTexture('CIRCLE');
      map.CHAR = createMahjongTileTexture('CHAR');
      map.WIND = createMahjongTileTexture('WIND');
      return map as Record<KoiSymbolId, Texture>;
    })();
  }
  return sharedKoiSymbolsPromise;
}

export async function preloadKoiAssets(): Promise<void> {
  await Promise.all([loadKoiPondTexture(), loadKoiSymbolTextures()]);
}
