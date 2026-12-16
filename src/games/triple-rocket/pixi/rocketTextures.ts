import { Assets, Texture } from 'pixi.js';
import type { RocketId, RocketStage, RocketSymbolId } from '../math/types';

export const ROCKET_ASSETS = {
  stageSky: '/assets/triple-rocket/stage-sky.jpg',
  rocketPurple1: '/assets/triple-rocket/rocket-purple-1.png',
  rocketPurple3: '/assets/triple-rocket/rocket-purple-3.png',
  rocketRed1: '/assets/triple-rocket/rocket-red-1.png',
  rocketRed3: '/assets/triple-rocket/rocket-red-3.png',
  rocketGreen1: '/assets/triple-rocket/rocket-green-1.png',
  rocketGreen3: '/assets/triple-rocket/rocket-green-3.png',
  tokenPurple: '/assets/triple-rocket/token-rocket-purple.png',
  tokenRed: '/assets/triple-rocket/token-rocket-red.png',
  tokenGreen: '/assets/triple-rocket/token-rocket-green.png',
  symDrum: '/assets/triple-rocket/sym-drum.png',
  symFrog: '/assets/triple-rocket/sym-frog.png',
  symFan: '/assets/triple-rocket/sym-fan.png',
  symEnvelope: '/assets/triple-rocket/sym-envelope.png',
  symWild: '/assets/triple-rocket/sym-wild.png',
  symWheel: '/assets/triple-rocket/sym-wheel.png',
  coinGold: '/assets/triple-rocket/coin-gold.png',
} as const;

export const ROCKET_PALETTE: Readonly<
  Record<
    RocketId,
    {
      main: number;
      bright: number;
      deep: number;
      plateFill: number;
      plateBorder: number;
      cssMain: string;
      cssBright: string;
      badgeEn: string;
      badgeTh: string;
      stage1Asset: string;
      stage3Asset: string;
      tokenAsset: string;
    }
  >
> = {
  purple: {
    main: 0xc044ff,
    bright: 0xf5d0fe,
    deep: 0x3b0764,
    plateFill: 0x3b0963,
    plateBorder: 0xe879f9,
    cssMain: '#C044FF',
    cssBright: '#F5D0FE',
    badgeEn: 'ULTRA SPINS',
    badgeTh: 'อัลตร้าสปิน',
    stage1Asset: ROCKET_ASSETS.rocketPurple1,
    stage3Asset: ROCKET_ASSETS.rocketPurple3,
    tokenAsset: ROCKET_ASSETS.tokenPurple,
  },
  red: {
    main: 0xff2e4d,
    bright: 0xfde047,
    deep: 0x6b0718,
    plateFill: 0x6e0819,
    plateBorder: 0xffd24c,
    cssMain: '#FF2E4D',
    cssBright: '#FDE047',
    badgeEn: 'DOUBLE UP',
    badgeTh: 'ดับเบิ้ลอัป',
    stage1Asset: ROCKET_ASSETS.rocketRed1,
    stage3Asset: ROCKET_ASSETS.rocketRed3,
    tokenAsset: ROCKET_ASSETS.tokenRed,
  },
  green: {
    main: 0x10f28a,
    bright: 0xbfffe0,
    deep: 0x054026,
    plateFill: 0x06482b,
    plateBorder: 0x4ade80,
    cssMain: '#10F28A',
    cssBright: '#BFFFE0',
    badgeEn: 'EXTRA SPINS',
    badgeTh: 'เอ็กซ์ตร้าสปิน',
    stage1Asset: ROCKET_ASSETS.rocketGreen1,
    stage3Asset: ROCKET_ASSETS.rocketGreen3,
    tokenAsset: ROCKET_ASSETS.tokenGreen,
  },
};

export const ROCKET_GOLD = 0xffd24c;
export const ROCKET_GOLD_BRIGHT = 0xfff3b0;

export const SYMBOL_IMAGE_URL: Partial<Record<RocketSymbolId, string>> = {
  WILD: ROCKET_ASSETS.symWild,
  DRUM: ROCKET_ASSETS.symDrum,
  FROG: ROCKET_ASSETS.symFrog,
  FAN: ROCKET_ASSETS.symFan,
  ENVELOPE: ROCKET_ASSETS.symEnvelope,
  WHEEL: ROCKET_ASSETS.symWheel,
  ROCKET_PURPLE: ROCKET_ASSETS.tokenPurple,
  ROCKET_RED: ROCKET_ASSETS.tokenRed,
  ROCKET_GREEN: ROCKET_ASSETS.tokenGreen,
};

export function getRocketStageAsset(id: RocketId, stage: RocketStage): string {
  return stage === 1 ? ROCKET_PALETTE[id].stage1Asset : ROCKET_PALETTE[id].stage3Asset;
}

export function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Safely loads a texture via PixiJS Assets without throwing in offline/test contexts.
 */
export async function loadTextureSafe(url: string): Promise<Texture | null> {
  try {
    const tex = await Assets.load<Texture>(url);
    return tex ?? null;
  } catch {
    return null;
  }
}

/**
 * Same-hue zero-alpha radial glow texture (`rgba(r,g,b,0)` outer stop — NEVER black).
 */
export function createPyroGlowTexture(hex: number, size = 160): Texture {
  const c = makeCanvas(size, size);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const [r, g, b] = hexToRgb(hex);
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 1, half, half, half);
  grad.addColorStop(0, 'rgba(255, 253, 236, 0.98)');
  grad.addColorStop(0.24, `rgba(${r}, ${g}, ${b}, 0.78)`);
  grad.addColorStop(0.58, `rgba(${r}, ${g}, ${b}, 0.26)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return Texture.from(c);
}

/**
 * Razor-bright electric white-gold fuse spark texture (for Sparkling ✨ Stage 3 fountains).
 */
export function createElectricSparkTexture(size = 64): Texture {
  const c = makeCanvas(size, size);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const half = size / 2;
  const glow = ctx.createRadialGradient(half, half, 1, half, half, half);
  glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
  glow.addColorStop(0.25, 'rgba(255, 244, 178, 0.92)');
  glow.addColorStop(0.55, 'rgba(255, 196, 54, 0.35)');
  glow.addColorStop(1, 'rgba(255, 196, 54, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Razor-sharp 4-point electric flare cross
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(half, 2);
  ctx.quadraticCurveTo(half, half, size - 2, half);
  ctx.quadraticCurveTo(half, half, half, size - 2);
  ctx.quadraticCurveTo(half, half, 2, half);
  ctx.quadraticCurveTo(half, half, half, 2);
  ctx.closePath();
  ctx.fill();

  return Texture.from(c);
}

/**
 * Elongated blazing comet streak texture for firework bursts & Bezier rocket fly-ups.
 */
export function createCometStreakTexture(w = 96, h = 24): Texture {
  const c = makeCanvas(w, h);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const cy = h / 2;
  const grad = ctx.createLinearGradient(0, cy, w, cy);
  grad.addColorStop(0, 'rgba(255, 210, 76, 0)');
  grad.addColorStop(0.55, 'rgba(255, 224, 120, 0.72)');
  grad.addColorStop(0.88, 'rgba(255, 255, 240, 0.98)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(2, cy);
  ctx.quadraticCurveTo(w * 0.72, 2, w - 4, cy);
  ctx.quadraticCurveTo(w * 0.72, h - 2, 2, cy);
  ctx.closePath();
  ctx.fill();

  return Texture.from(c);
}

/**
 * 8-point blazing pyro firework starburst texture.
 */
export function createFireworkStarTexture(size = 80): Texture {
  const c = makeCanvas(size, size);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const half = size / 2;
  const glow = ctx.createRadialGradient(half, half, 2, half, half, half);
  glow.addColorStop(0, 'rgba(255, 255, 245, 0.98)');
  glow.addColorStop(0.32, 'rgba(255, 210, 76, 0.65)');
  glow.addColorStop(1, 'rgba(255, 210, 76, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(half, half);
  ctx.fillStyle = '#FFFDF5';
  for (let i = 0; i < 8; i += 1) {
    ctx.rotate(Math.PI / 4);
    const len = i % 2 === 0 ? half * 0.88 : half * 0.56;
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.lineTo(3.2, -4);
    ctx.lineTo(0, 0);
    ctx.lineTo(-3.2, -4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  return Texture.from(c);
}

/**
 * Rotating Imperial Golden Sunbeam Fan texture for Stage 3 Sparkling Overdrive & TRIPLE POP!
 */
export function createPyroSunbeamTexture(size = 256): Texture {
  const c = makeCanvas(size, size);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const half = size / 2;
  const rays = 14;
  for (let i = 0; i < rays; i += 1) {
    const a0 = (i / rays) * Math.PI * 2;
    const a1 = a0 + (Math.PI / rays) * 0.62;
    const grad = ctx.createRadialGradient(half, half, 6, half, half, half);
    grad.addColorStop(0, 'rgba(255, 252, 224, 0.85)');
    grad.addColorStop(0.42, 'rgba(255, 210, 76, 0.42)');
    grad.addColorStop(1, 'rgba(255, 210, 76, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.arc(half, half, half, a0, a1);
    ctx.closePath();
    ctx.fill();
  }
  return Texture.from(c);
}

/**
 * Nocturnal Imperial Palace Rooftop Sky fallback while `stage-sky.jpg` loads.
 */
export function createNightSkyFallbackTexture(w = 640, h = 360): Texture {
  const c = makeCanvas(w, h);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#070411');
  sky.addColorStop(0.5, '#190A28');
  sky.addColorStop(0.84, '#320B1C');
  sky.addColorStop(1, '#1A0710');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle warm temple lantern horizon glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.92, 10, w * 0.5, h * 0.92, w * 0.65);
  glow.addColorStop(0, 'rgba(255, 168, 48, 0.34)');
  glow.addColorStop(0.5, 'rgba(225, 29, 72, 0.16)');
  glow.addColorStop(1, 'rgba(225, 29, 72, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  return Texture.from(c);
}

/**
 * Luxury Obsidian-and-24K-Gold Sculpted A / K / Q / J Tiles (High-Contrast Dark Metallic Lacquer!).
 * Matches the epic Dragon Bass × Golden Trinity Vegas casino look — ZERO light cream!
 */
export function createObsidianGoldRoyalTexture(letter: 'A' | 'K' | 'Q' | 'J', size = 256): Texture {
  const c = makeCanvas(size, size);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const palettes: Record<
    'A' | 'K' | 'Q' | 'J',
    { faceTop: string; faceMid: string; faceBot: string; jewel: string; darkBg: string; stroke: string }
  > = {
    A: {
      faceTop: '#FFFCE0',
      faceMid: '#FFD24C',
      faceBot: '#C97B0C',
      jewel: 'rgba(255, 210, 76, 0.24)',
      darkBg: '#1D120A',
      stroke: '#5C3104',
    },
    K: {
      faceTop: '#FFE4EC',
      faceMid: '#FF385C',
      faceBot: '#A80B29',
      jewel: 'rgba(255, 46, 77, 0.26)',
      darkBg: '#1F0912',
      stroke: '#4A0412',
    },
    Q: {
      faceTop: '#FCE8FF',
      faceMid: '#D05CFF',
      faceBot: '#7B1FA2',
      jewel: 'rgba(192, 68, 255, 0.26)',
      darkBg: '#190A24',
      stroke: '#36074F',
    },
    J: {
      faceTop: '#DBFFF0',
      faceMid: '#18F28F',
      faceBot: '#058C52',
      jewel: 'rgba(16, 242, 138, 0.24)',
      darkBg: '#071F17',
      stroke: '#033A22',
    },
  };
  const pal = palettes[letter];

  const pad = 16;
  const cut = 26;
  const x0 = pad;
  const y0 = pad;
  const x1 = size - pad;
  const y1 = size - pad;

  const traceOctagon = (inset: number) => {
    const a = x0 + inset;
    const b = y0 + inset;
    const c1 = x1 - inset;
    const d = y1 - inset;
    const k = Math.max(10, cut - inset * 0.4);
    ctx.beginPath();
    ctx.moveTo(a + k, b);
    ctx.lineTo(c1 - k, b);
    ctx.lineTo(c1, b + k);
    ctx.lineTo(c1, d - k);
    ctx.lineTo(c1 - k, d);
    ctx.lineTo(a + k, d);
    ctx.lineTo(a, d - k);
    ctx.lineTo(a, b + k);
    ctx.closePath();
  };

  // Outer 24K antique gold beveled octagonal plaque
  traceOctagon(0);
  const goldFrame = ctx.createLinearGradient(0, y0, 0, y1);
  goldFrame.addColorStop(0, '#FFF2B2');
  goldFrame.addColorStop(0.45, '#E5A628');
  goldFrame.addColorStop(1, '#7D4A08');
  ctx.fillStyle = goldFrame;
  ctx.fill();

  // Inner dark obsidian-lacquer face
  traceOctagon(9);
  const obsidianGrad = ctx.createLinearGradient(0, y0 + 9, 0, y1 - 9);
  obsidianGrad.addColorStop(0, pal.darkBg);
  obsidianGrad.addColorStop(0.55, '#110814');
  obsidianGrad.addColorStop(1, '#09040C');
  ctx.fillStyle = obsidianGrad;
  ctx.fill();

  // Same-hue jewel ambient radiance centered behind letter
  const jewelGlow = ctx.createRadialGradient(size * 0.5, size * 0.52, 8, size * 0.5, size * 0.52, size * 0.4);
  jewelGlow.addColorStop(0, pal.jewel);
  jewelGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = jewelGlow;
  ctx.fill();

  // Crisp inner filigree hairline
  traceOctagon(15);
  ctx.strokeStyle = 'rgba(255, 210, 76, 0.42)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Sculpted high-contrast metallic serif royal letter
  const cx = size * 0.5;
  const cy = size * 0.54;
  ctx.font = '900 144px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Heavy dark cast shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
  ctx.fillText(letter, cx, cy + 8);

  // Outer 24K gold bevel rim
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#FFD24C';
  ctx.strokeText(letter, cx, cy);

  // Inner dark contrast keyline
  ctx.lineWidth = 6;
  ctx.strokeStyle = pal.stroke;
  ctx.strokeText(letter, cx, cy);

  // Gleaming jewel-enamel letter fill
  const letterGrad = ctx.createLinearGradient(0, size * 0.24, 0, size * 0.82);
  letterGrad.addColorStop(0, pal.faceTop);
  letterGrad.addColorStop(0.48, pal.faceMid);
  letterGrad.addColorStop(1, pal.faceBot);
  ctx.fillStyle = letterGrad;
  ctx.fillText(letter, cx, cy);

  return Texture.from(c);
}

/**
 * Fallback 24K gold medallion for symbols or Hold & Win coins while Magnific PNGs download.
 */
export function createFallbackGoldMedallion(
  label: string,
  topHex: string,
  botHex: string,
  size = 192,
): Texture {
  const c = makeCanvas(size, size);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const half = size / 2;
  const r = half - 10;

  const g = ctx.createRadialGradient(half - 16, half - 18, 6, half, half, r);
  g.addColorStop(0, '#FFFBEB');
  g.addColorStop(0.32, topHex);
  g.addColorStop(1, botHex);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(half, half, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 9;
  ctx.strokeStyle = '#FFE891';
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.strokeStyle = '#78350F';
  ctx.beginPath();
  ctx.arc(half, half, r - 11, 0, Math.PI * 2);
  ctx.stroke();

  if (label) {
    ctx.font = '900 36px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#2B0D03';
    ctx.fillText(label, half, half + 2);
  }

  return Texture.from(c);
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
