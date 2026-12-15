import { Assets, Filter, GlProgram, Texture, UniformGroup } from 'pixi.js';
import type { SolarisSymbolId } from '../types';

export const SOLARIS_ARENA_BG = '/assets/solaris-relic/solaris-arena-bg.jpg';
export const SOLARIS_BACKDROP_IMG = '/assets/solaris-relic/solaris-backdrop.jpg';

export const SOLARIS_SYMBOL_IMAGES: Partial<Record<SolarisSymbolId, string>> = {
  SCATTER: '/assets/solaris-relic/sym-scatter.jpg',
  ORB: '/assets/solaris-relic/sym-orb.jpg',
  CROWN: '/assets/solaris-relic/sym-crown.jpg',
  HOURGLASS: '/assets/solaris-relic/sym-hourglass.jpg',
  CHALICE: '/assets/solaris-relic/sym-chalice.jpg',
  RING: '/assets/solaris-relic/sym-ring.jpg',
};

export const SOLARIS_COLORS = {
  cosmosDark: 0x070914,
  templeIndigo: 0x101730,
  solarGold: 0xffb830,
  goldBright: 0xffe89e,
  astralCyan: 0x00f0ff,
  eclipseCrimson: 0xff3b6b,
  emeraldGlow: 0x1ef5b8,
  amethystGlow: 0xc06cff,
} as const;

// ============================================================================
// 1. Custom PixiJS v8 GLSL Solar Shockwave Filter (Vertex-normalized vNormUv!)
// ============================================================================

const SOLAR_VERT = /* glsl */ `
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

const SOLAR_FRAG = /* glsl */ `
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
    float disp = sin(norm * 3.14159265) * ridge * uStrength;

    vec2 dir = dist > 0.0001 ? normalize(aspectDelta) : vec2(0.0, 1.0);
    vec2 uvOff = vec2(dir.x / max(uAspect, 0.1), dir.y) * disp * vUvMax;

    vec2 uvR = clamp(vTextureCoord + uvOff * 1.16, vec2(0.0005), vUvMax - vec2(0.0005));
    vec2 uvG = clamp(vTextureCoord + uvOff, vec2(0.0005), vUvMax - vec2(0.0005));
    vec2 uvB = clamp(vTextureCoord + uvOff * 0.84, vec2(0.0005), vUvMax - vec2(0.0005));

    float r = texture(uTexture, uvR).r;
    vec4 g = texture(uTexture, uvG);
    float b = texture(uTexture, uvB).b;

    vec3 corona = mix(vec3(1.0, 0.78, 0.22), vec3(0.0, 0.94, 1.0), clamp(0.5 + norm, 0.0, 1.0));
    float glowAmt = ridge * min(0.46, uStrength * 9.0);
    finalColor = vec4(vec3(r, g.g, b) + corona * glowAmt * g.a, g.a);
}
`;

export class SolarisShockwaveFilter extends Filter {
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
      uAspect: { value: 1.2, type: 'f32' },
    });

    const glProgram = GlProgram.from({
      vertex: SOLAR_VERT,
      fragment: SOLAR_FRAG,
      name: 'solaris-shockwave-filter',
    });

    super({
      glProgram,
      resources: { solarisUniforms: uniformGroup },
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

export function createSafeSolarisFilter(): SolarisShockwaveFilter | null {
  try {
    return new SolarisShockwaveFilter();
  } catch {
    return null;
  }
}

// ============================================================================
// 2. Sculpted Multi-Faceted Celestial Gem Textures (RUBY, AMETHYST, SAPPHIRE, EMERALD, TOPAZ)
// ============================================================================

type GemKey = 'RUBY' | 'AMETHYST' | 'SAPPHIRE' | 'EMERALD' | 'TOPAZ';

interface GemConfig {
  sides: number;
  rot: number;
  bright: string;
  core: string;
  deep: string;
  glow: string;
}

const GEM_CONFIGS: Record<GemKey, GemConfig> = {
  RUBY: {
    sides: 6,
    rot: 0,
    bright: '#FFC2D1',
    core: '#FF2A5F',
    deep: '#6E0522',
    glow: 'rgba(255, 42, 95, 0.42)',
  },
  AMETHYST: {
    sides: 5,
    rot: -Math.PI / 2,
    bright: '#EFCEFF',
    core: '#B64DFF',
    deep: '#3D0A75',
    glow: 'rgba(182, 77, 255, 0.42)',
  },
  SAPPHIRE: {
    sides: 4,
    rot: 0,
    bright: '#C4F0FF',
    core: '#1FA8FF',
    deep: '#05356B',
    glow: 'rgba(31, 168, 255, 0.42)',
  },
  EMERALD: {
    sides: 8,
    rot: Math.PI / 8,
    bright: '#C4FFEE',
    core: '#14E8A5',
    deep: '#044C3B',
    glow: 'rgba(20, 232, 165, 0.4)',
  },
  TOPAZ: {
    sides: 3,
    rot: -Math.PI / 2,
    bright: '#FFF3BD',
    core: '#FFB824',
    deep: '#784100',
    glow: 'rgba(255, 184, 36, 0.4)',
  },
};

export function createCelestialGemTexture(gem: GemKey): Texture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cfg = GEM_CONFIGS[gem];
    const cx = size / 2;
    const cy = size / 2 + (gem === 'TOPAZ' ? 14 : 0);

    ctx.fillStyle = '#070914';
    ctx.fillRect(0, 0, size, size);

    // Subtle colored gem radiance on matching obsidian ground
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 114);
    aura.addColorStop(0, cfg.glow);
    aura.addColorStop(1, 'rgba(7, 9, 20, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, size, size);

    const outerR = gem === 'TOPAZ' ? 98 : 88;
    const innerR = outerR * 0.56;

    const getVerts = (r: number) =>
      Array.from({ length: cfg.sides }, (_, i) => {
        const a = cfg.rot + (i * Math.PI * 2) / cfg.sides;
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
      });

    const outer = getVerts(outerR);
    const inner = getVerts(innerR);

    // Draw outer faceted bezel triangles with alternating bright/deep light angles
    for (let i = 0; i < cfg.sides; i++) {
      const next = (i + 1) % cfg.sides;
      ctx.beginPath();
      ctx.moveTo(outer[i][0], outer[i][1]);
      ctx.lineTo(outer[next][0], outer[next][1]);
      ctx.lineTo(inner[next][0], inner[next][1]);
      ctx.lineTo(inner[i][0], inner[i][1]);
      ctx.closePath();

      const grad = ctx.createLinearGradient(
        outer[i][0],
        outer[i][1],
        inner[next][0],
        inner[next][1],
      );
      if (i % 2 === 0) {
        grad.addColorStop(0, cfg.bright);
        grad.addColorStop(0.55, cfg.core);
        grad.addColorStop(1, cfg.deep);
      } else {
        grad.addColorStop(0, cfg.core);
        grad.addColorStop(1, cfg.deep);
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Center polished crystal table facet
    ctx.beginPath();
    inner.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    const tableGrad = ctx.createLinearGradient(cx - innerR, cy - innerR, cx + innerR, cy + innerR);
    tableGrad.addColorStop(0, '#FFFFFF');
    tableGrad.addColorStop(0.28, cfg.bright);
    tableGrad.addColorStop(0.7, cfg.core);
    tableGrad.addColorStop(1, cfg.deep);
    ctx.fillStyle = tableGrad;
    ctx.fill();
    ctx.strokeStyle = '#FFF2C2';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Sculpted 24k gold setting prongs around outer vertices
    for (const [vx, vy] of outer) {
      ctx.beginPath();
      ctx.arc(vx, vy, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFE499';
      ctx.fill();
      ctx.strokeStyle = '#7C4B00';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Sharp white star glint on top-left facet
    const gx = cx - innerR * 0.35;
    const gy = cy - innerR * 0.35;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.ellipse(gx, gy, 18, 3.2, -Math.PI / 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(gx, gy, 3.2, 18, -Math.PI / 4, 0, Math.PI * 2);
    ctx.fill();
  }

  return Texture.from(canvas);
}

let sharedSolarisSymbolsPromise: Promise<Record<SolarisSymbolId, Texture>> | null = null;

export function loadSolarisSymbolTextures(): Promise<Record<SolarisSymbolId, Texture>> {
  if (!sharedSolarisSymbolsPromise) {
    sharedSolarisSymbolsPromise = (async () => {
      const entries = Object.entries(SOLARIS_SYMBOL_IMAGES) as Array<[SolarisSymbolId, string]>;
      const loaded = await Promise.all(
        entries.map(async ([sym, url]) => {
          try {
            const tex = await Assets.load<Texture>(url);
            return [sym, tex] as const;
          } catch {
            return [sym, createCelestialGemTexture('TOPAZ')] as const;
          }
        }),
      );
      const map: Partial<Record<SolarisSymbolId, Texture>> = {};
      for (const [sym, tex] of loaded) map[sym] = tex;
      map.RUBY = createCelestialGemTexture('RUBY');
      map.AMETHYST = createCelestialGemTexture('AMETHYST');
      map.SAPPHIRE = createCelestialGemTexture('SAPPHIRE');
      map.EMERALD = createCelestialGemTexture('EMERALD');
      map.TOPAZ = createCelestialGemTexture('TOPAZ');
      return map as Record<SolarisSymbolId, Texture>;
    })();
  }
  return sharedSolarisSymbolsPromise;
}
