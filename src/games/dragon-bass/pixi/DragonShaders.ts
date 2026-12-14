import { Assets, Filter, GlProgram, Texture, UniformGroup } from 'pixi.js';
import type { SymbolId } from '../../aetherland/types';

// ============================================================================
// Studio Key-Art Paths & Shared Texture Cache
// ============================================================================

export const DRAGON_ARENA_IMAGE = '/assets/dragon-bass/dragon-arena.jpg';

export const DRAGON_SYMBOL_IMAGE_MAP: Partial<Record<SymbolId, string>> = {
  WILD: '/assets/dragon-bass/sym-wild.jpg',
  SCATTER: '/assets/dragon-bass/sym-scatter.jpg',
  CROWN: '/assets/dragon-bass/sym-crown.jpg',
  OWL: '/assets/dragon-bass/sym-drum.jpg',
  SYNTH: '/assets/dragon-bass/sym-orb.jpg',
  PRISM: '/assets/dragon-bass/sym-lantern.jpg',
};

export const DRAGON_COLORS = {
  obsidian: 0x070911,
  lacquerDark: 0x0e1323,
  imperialGold: 0xffb830,
  goldLight: 0xffe49e,
  dragonCyan: 0x00f0ff,
  templeCrimson: 0xff2a55,
  jadeGlow: 0x1ef5b8,
  emberOrange: 0xff6a1a,
  iceWhite: 0xf2f6ff,
} as const;

// ============================================================================
// 1. Custom PixiJS v8 GLSL Screen-Space Shockwave Ripple Filter
// ============================================================================

const SHOCKWAVE_VERT = /* glsl */ `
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

const SHOCKWAVE_FRAG = /* glsl */ `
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

    if (uStrength <= 0.0005 || absDiff > uBandWidth) {
        finalColor = texture(uTexture, vTextureCoord);
        return;
    }

    // Smooth bell-shaped refractive wave ring with subtle RGB chromatic fringe
    float waveMask = cos((diff / max(uBandWidth, 0.001)) * 1.5707963);
    waveMask = max(0.0, waveMask);
    float ridge = waveMask * waveMask;
    float dispScalar = sin((diff / max(uBandWidth, 0.001)) * 3.14159265) * ridge * uStrength;

    vec2 dir = dist > 0.0001 ? normalize(aspectDelta) : vec2(0.0, 1.0);
    vec2 uvOffset = vec2(dir.x / max(uAspect, 0.1), dir.y) * dispScalar * vUvMax;

    vec2 uvR = clamp(vTextureCoord + uvOffset * 1.18, vec2(0.0005), vUvMax - vec2(0.0005));
    vec2 uvG = clamp(vTextureCoord + uvOffset, vec2(0.0005), vUvMax - vec2(0.0005));
    vec2 uvB = clamp(vTextureCoord + uvOffset * 0.82, vec2(0.0005), vUvMax - vec2(0.0005));

    float r = texture(uTexture, uvR).r;
    vec4 gSample = texture(uTexture, uvG);
    float b = texture(uTexture, uvB).b;

    // Subtle luminous molten-gold & cyan shockwave crest glint
    vec3 rimGlow = mix(vec3(0.0, 0.94, 1.0), vec3(1.0, 0.72, 0.19), clamp(0.5 + diff / max(uBandWidth, 0.001), 0.0, 1.0));
    float glowAmt = ridge * min(0.45, uStrength * 9.0);

    vec3 outRgb = vec3(r, gSample.g, b) + rimGlow * glowAmt * gSample.a;
    finalColor = vec4(outRgb, gSample.a);
}
`;

export class DragonShockwaveFilter extends Filter {
  private readonly uniforms: {
    uCenter: Float32Array;
    uRadius: number;
    uStrength: number;
    uBandWidth: number;
    uAspect: number;
  };

  constructor() {
    const uniformGroup = new UniformGroup({
      uCenter: { value: new Float32Array([0.5, 0.49]), type: 'vec2<f32>' },
      uRadius: { value: 0.0, type: 'f32' },
      uStrength: { value: 0.0, type: 'f32' },
      uBandWidth: { value: 0.14, type: 'f32' },
      uAspect: { value: 1.77, type: 'f32' },
    });

    const glProgram = GlProgram.from({
      vertex: SHOCKWAVE_VERT,
      fragment: SHOCKWAVE_FRAG,
      name: 'dragon-shockwave-filter',
    });

    super({
      glProgram,
      resources: {
        shockwaveUniforms: uniformGroup,
      },
      padding: 0,
    });

    this.uniforms = uniformGroup.uniforms as unknown as typeof this.uniforms;
    this.enabled = false;
  }

  public setState(
    centerX: number,
    centerY: number,
    radius: number,
    strength: number,
    bandWidth: number,
    aspect: number
  ): void {
    this.uniforms.uCenter[0] = centerX;
    this.uniforms.uCenter[1] = centerY;
    this.uniforms.uRadius = radius;
    this.uniforms.uStrength = strength;
    this.uniforms.uBandWidth = bandWidth;
    this.uniforms.uAspect = Math.max(0.25, aspect);
    this.enabled = strength > 0.0008;
  }
}

export function createSafeShockwaveFilter(): DragonShockwaveFilter | null {
  try {
    return new DragonShockwaveFilter();
  } catch {
    return null;
  }
}

// ============================================================================
// 2. High-DPI Sculpted Metallic Gold & Obsidian Rune Textures (A, K, Q, J)
// ============================================================================

interface RuneStyle {
  accentHex: string;
  secondaryHex: string;
  glowRgba: string;
  innerDark: string;
}

const RUNE_STYLES: Record<'A' | 'K' | 'Q' | 'J', RuneStyle> = {
  A: {
    accentHex: '#FFB830',
    secondaryHex: '#FFF0B8',
    glowRgba: 'rgba(255, 184, 48, 0.42)',
    innerDark: '#1d1208',
  },
  K: {
    accentHex: '#FF3B6B',
    secondaryHex: '#FFC2D1',
    glowRgba: 'rgba(255, 59, 107, 0.42)',
    innerDark: '#1e0b16',
  },
  Q: {
    accentHex: '#00F0FF',
    secondaryHex: '#C2FCFF',
    glowRgba: 'rgba(0, 240, 255, 0.42)',
    innerDark: '#071c26',
  },
  J: {
    accentHex: '#35F2B0',
    secondaryHex: '#C4FFEE',
    glowRgba: 'rgba(53, 242, 176, 0.4)',
    innerDark: '#081f1a',
  },
};

export function createRuneSymbolTexture(rank: 'A' | 'K' | 'Q' | 'J'): Texture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const st = RUNE_STYLES[rank];
    const cx = size / 2;
    const cy = size / 2;

    // Deep obsidian temple lacquer backdrop
    const bg = ctx.createRadialGradient(cx, cy * 0.9, 14, cx, cy, size * 0.56);
    bg.addColorStop(0, st.innerDark);
    bg.addColorStop(0.7, '#090d19');
    bg.addColorStop(1, '#05070e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Subtle colored aura behind imperial crest
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.42);
    aura.addColorStop(0, st.glowRgba);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, size, size);

    // Sculpted Octagonal Imperial Lacquer & Hammered Gold Crest Frame
    const drawOctagon = (r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    // Dark recessed stone plate
    drawOctagon(96);
    const stoneGrad = ctx.createLinearGradient(cx - 80, cy - 90, cx + 80, cy + 90);
    stoneGrad.addColorStop(0, '#182138');
    stoneGrad.addColorStop(0.5, '#0b101e');
    stoneGrad.addColorStop(1, '#141a2e');
    ctx.fillStyle = stoneGrad;
    ctx.fill();

    // Outer hammered gold bevel border
    const goldGrad = ctx.createLinearGradient(cx - 90, cy - 95, cx + 90, cy + 95);
    goldGrad.addColorStop(0, '#FFF1BA');
    goldGrad.addColorStop(0.28, '#FFB830');
    goldGrad.addColorStop(0.55, '#9A5D0C');
    goldGrad.addColorStop(0.82, '#FFD26A');
    goldGrad.addColorStop(1, '#6C3D05');
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 10;
    ctx.stroke();

    // Inner luminous neon-jade/accent filigree ring
    drawOctagon(80);
    ctx.strokeStyle = st.accentHex;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Corner imperial rivets
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const rx = cx + Math.cos(a) * 86;
      const ry = cy + Math.sin(a) * 86;
      ctx.fillStyle = '#FFE49E';
      ctx.beginPath();
      ctx.arc(rx, ry, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sculpted 3D Metallic Beveled Glyph Letter
    ctx.save();
    ctx.font = '800 132px "Unbounded", "Sora", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Deep cast drop-shadow inside crest
    ctx.fillStyle = 'rgba(2, 4, 10, 0.85)';
    ctx.fillText(rank, cx + 4, cy + 12);

    // Metallic gradient letter fill
    const letterGrad = ctx.createLinearGradient(cx, cy - 66, cx, cy + 68);
    letterGrad.addColorStop(0.0, '#FFFFFF');
    letterGrad.addColorStop(0.22, st.secondaryHex);
    letterGrad.addColorStop(0.55, st.accentHex);
    letterGrad.addColorStop(1.0, '#5E2F04');

    // Outer molten-gold stroke
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#331b04';
    ctx.lineJoin = 'round';
    ctx.strokeText(rank, cx, cy + 6);

    ctx.lineWidth = 4;
    ctx.strokeStyle = '#FFE49E';
    ctx.strokeText(rank, cx, cy + 6);

    ctx.fillStyle = letterGrad;
    ctx.fillText(rank, cx, cy + 6);

    // Crisp top specular highlight gleam
    ctx.globalCompositeOperation = 'source-atop';
    const spec = ctx.createLinearGradient(cx - 50, cy - 65, cx + 20, cy + 10);
    spec.addColorStop(0, 'rgba(255,255,255,0.45)');
    spec.addColorStop(0.45, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = spec;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
  }

  return Texture.from(canvas);
}

// ============================================================================
// 3. Pre-Baked GPU Particle & Effect Textures (Zero Black-Ring Fringing!)
// ============================================================================

function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

export function createGlowSpriteTexture(hexColor: number, size = 64): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const [r, g, b] = hexToRgb(hexColor);
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.14, `rgba(${r}, ${g}, ${b}, 0.96)`);
    grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.38)`);
    // Same-hue zero-alpha prevents dark edge fringing under additive blending!
    grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  return Texture.from(canvas);
}

export function createStarFlareTexture(hexColor: number, size = 96): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const [r, g, b] = hexToRgb(hexColor);
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.16, `rgba(${r}, ${g}, ${b}, 0.92)`);
    grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.25)`);
    grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Crisp four-point star rays for eye glints & impact flares
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.ellipse(c, c, c * 0.86, Math.max(1.8, size * 0.025), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(c, c, Math.max(1.8, size * 0.025), c * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return Texture.from(canvas);
}

export function createGoldCoinTexture(size = 64): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const r = c - 3;

    const rimGrad = ctx.createLinearGradient(4, 4, size - 4, size - 4);
    rimGrad.addColorStop(0.0, '#FFF5C4');
    rimGrad.addColorStop(0.3, '#FFB830');
    rimGrad.addColorStop(0.65, '#B86A08');
    rimGrad.addColorStop(1.0, '#FFE08A');

    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fillStyle = rimGrad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FFF5C4';
    ctx.stroke();

    // Inner imperial coin square cutout & embossed rim
    ctx.beginPath();
    ctx.arc(c, c, r * 0.72, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#7D4404';
    ctx.stroke();

    const sq = r * 0.34;
    ctx.fillStyle = '#522A03';
    ctx.fillRect(c - sq, c - sq, sq * 2, sq * 2);
    ctx.strokeStyle = '#FFE49E';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(c - sq, c - sq, sq * 2, sq * 2);
  }
  return Texture.from(canvas);
}

export function createFoilSheenTexture(): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0.0, 'rgba(255, 224, 150, 0.0)');
    grad.addColorStop(0.36, 'rgba(255, 224, 150, 0.0)');
    grad.addColorStop(0.47, 'rgba(255, 242, 198, 0.52)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.54, 'rgba(255, 210, 110, 0.45)');
    grad.addColorStop(0.65, 'rgba(255, 184, 48, 0.0)');
    grad.addColorStop(1.0, 'rgba(255, 184, 48, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  return Texture.from(canvas);
}

// ============================================================================
// 4. Shared Asset Loader (Studio Plates + Rune Medallions)
// ============================================================================

let sharedSymbolTexturesPromise: Promise<Record<SymbolId, Texture>> | null = null;
let sharedArenaTexturePromise: Promise<Texture> | null = null;

export function loadDragonArenaTexture(): Promise<Texture> {
  if (!sharedArenaTexturePromise) {
    sharedArenaTexturePromise = Assets.load<Texture>(DRAGON_ARENA_IMAGE).catch(() => {
      // Fallback dark temple gradient if network fails
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 360;
      const ctx = c.getContext('2d');
      if (ctx) {
        const g = ctx.createRadialGradient(320, 160, 20, 320, 180, 320);
        g.addColorStop(0, '#2a1c10');
        g.addColorStop(0.5, '#0d1323');
        g.addColorStop(1, '#070911');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 640, 360);
      }
      return Texture.from(c);
    });
  }
  return sharedArenaTexturePromise;
}

export function loadDragonSymbolTextures(): Promise<Record<SymbolId, Texture>> {
  if (!sharedSymbolTexturesPromise) {
    sharedSymbolTexturesPromise = (async () => {
      const entries = Object.entries(DRAGON_SYMBOL_IMAGE_MAP) as Array<[SymbolId, string]>;
      const loaded = await Promise.all(
        entries.map(async ([sym, url]) => {
          try {
            const tex = await Assets.load<Texture>(url);
            return [sym, tex] as const;
          } catch {
            return [sym, createRuneSymbolTexture('A')] as const;
          }
        })
      );

      const map: Partial<Record<SymbolId, Texture>> = {};
      for (const [sym, tex] of loaded) {
        map[sym] = tex;
      }
      map.A = createRuneSymbolTexture('A');
      map.K = createRuneSymbolTexture('K');
      map.Q = createRuneSymbolTexture('Q');
      map.J = createRuneSymbolTexture('J');
      return map as Record<SymbolId, Texture>;
    })();
  }
  return sharedSymbolTexturesPromise;
}

export async function preloadDragonAssets(): Promise<void> {
  await Promise.all([loadDragonArenaTexture(), loadDragonSymbolTextures()]);
}
