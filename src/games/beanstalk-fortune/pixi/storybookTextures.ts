import { Assets, Texture } from 'pixi.js';
import type { BeanSymbolId, GrowthForm, PotId } from '../math/types';

export const BEANSTALK_ASSETS = {
  stageMeadow: '/assets/beanstalk-fortune/stage-meadow.jpg',
  charGold: '/assets/beanstalk-fortune/char-jack.png',
  charEmerald: '/assets/beanstalk-fortune/char-pip.png',
  charCrimson: '/assets/beanstalk-fortune/char-gilda.png',
  form1: '/assets/beanstalk-fortune/form-1-sprout.png',
  form2: '/assets/beanstalk-fortune/form-2-cottage.png',
  form3: '/assets/beanstalk-fortune/form-3-castle.png',
  beanGold: '/assets/beanstalk-fortune/bean-gold.png',
  beanEmerald: '/assets/beanstalk-fortune/bean-emerald.png',
  beanCrimson: '/assets/beanstalk-fortune/bean-crimson.png',
  symHarp: '/assets/beanstalk-fortune/sym-harp.png',
  symEgg: '/assets/beanstalk-fortune/sym-egg.png',
  symCan: '/assets/beanstalk-fortune/sym-watering-can.png',
  symBag: '/assets/beanstalk-fortune/sym-bag.png',
  symWild: '/assets/beanstalk-fortune/sym-wild.png',
  symWheel: '/assets/beanstalk-fortune/sym-wheel.png',
  coinHold: '/assets/beanstalk-fortune/coin-hold.png',
} as const;

export const POT_PALETTE: Readonly<
  Record<
    PotId,
    {
      main: number;
      bright: number;
      deep: number;
      cssMain: string;
      cssBright: string;
      charAsset: string;
      beanAsset: string;
    }
  >
> = {
  gold: {
    main: 0xf59e0b,
    bright: 0xfef08a,
    deep: 0x92400e,
    cssMain: '#F59E0B',
    cssBright: '#FEF08A',
    charAsset: BEANSTALK_ASSETS.charGold,
    beanAsset: BEANSTALK_ASSETS.beanGold,
  },
  emerald: {
    main: 0x10b981,
    bright: 0xa7f3d0,
    deep: 0x065f46,
    cssMain: '#10B981',
    cssBright: '#A7F3D0',
    charAsset: BEANSTALK_ASSETS.charEmerald,
    beanAsset: BEANSTALK_ASSETS.beanEmerald,
  },
  crimson: {
    main: 0xe11d48,
    bright: 0xfde047,
    deep: 0x881337,
    cssMain: '#E11D48',
    cssBright: '#FDE047',
    charAsset: BEANSTALK_ASSETS.charCrimson,
    beanAsset: BEANSTALK_ASSETS.beanCrimson,
  },
};

export const FORM_ASSET_BY_STAGE: Readonly<Record<GrowthForm, string>> = {
  1: BEANSTALK_ASSETS.form1,
  2: BEANSTALK_ASSETS.form2,
  3: BEANSTALK_ASSETS.form3,
};

export const SYMBOL_IMAGE_URL: Partial<Record<BeanSymbolId, string>> = {
  WILD: BEANSTALK_ASSETS.symWild,
  HARP: BEANSTALK_ASSETS.symHarp,
  EGG: BEANSTALK_ASSETS.symEgg,
  CAN: BEANSTALK_ASSETS.symCan,
  BAG: BEANSTALK_ASSETS.symBag,
  WHEEL: BEANSTALK_ASSETS.symWheel,
  BEAN_GOLD: BEANSTALK_ASSETS.beanGold,
  BEAN_EMERALD: BEANSTALK_ASSETS.beanEmerald,
  BEAN_CRIMSON: BEANSTALK_ASSETS.beanCrimson,
};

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
 * Safely loads an image texture via PixiJS Assets without throwing in offline/test contexts.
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
export function createRadialGlowTexture(hex: number, size = 128): Texture {
  const c = makeCanvas(size, size);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const [r, g, b] = hexToRgb(hex);
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 1, half, half, half);
  grad.addColorStop(0, `rgba(255, 255, 240, 0.95)`);
  grad.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, 0.72)`);
  grad.addColorStop(0.62, `rgba(${r}, ${g}, ${b}, 0.24)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return Texture.from(c);
}

/**
 * Soft hand-painted sunlit storybook sky-and-meadow fallback backdrop texture.
 */
export function createMeadowFallbackTexture(w = 640, h = 320): Texture {
  const c = makeCanvas(w, h);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#4FA8F6');
  sky.addColorStop(0.42, '#9AD9FF');
  sky.addColorStop(0.7, '#FEF3C7');
  sky.addColorStop(0.78, '#5CC965');
  sky.addColorStop(1, '#1E7C3E');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Rolling sunlit meadow hills
  ctx.fillStyle = '#40B556';
  ctx.beginPath();
  ctx.ellipse(w * 0.22, h * 0.96, w * 0.42, h * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2F9B49';
  ctx.beginPath();
  ctx.ellipse(w * 0.78, h * 0.98, w * 0.46, h * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  return Texture.from(c);
}

/**
 * Fluffy hand-painted drifting storybook cloud puff texture.
 */
export function createCloudPuffTexture(w = 220, h = 110): Texture {
  const c = makeCanvas(w, h);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const puffs: Array<[number, number, number]> = [
    [62, 64, 34],
    [102, 48, 42],
    [146, 58, 36],
    [176, 68, 24],
    [42, 72, 22],
  ];

  // Warm sunlight shadow underside
  for (const [x, y, r] of puffs) {
    const g = ctx.createRadialGradient(x, y - r * 0.25, r * 0.12, x, y + r * 0.1, r);
    g.addColorStop(0, 'rgba(255, 253, 244, 0.92)');
    g.addColorStop(0.68, 'rgba(246, 248, 255, 0.72)');
    g.addColorStop(1, 'rgba(220, 236, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return Texture.from(c);
}

/**
 * Sparkling 4-point storybook fairy star texture.
 */
export function createFairyStarTexture(size = 64): Texture {
  const c = makeCanvas(size, size);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const half = size / 2;
  const glow = ctx.createRadialGradient(half, half, 1, half, half, half * 0.9);
  glow.addColorStop(0, 'rgba(255, 255, 240, 0.98)');
  glow.addColorStop(0.35, 'rgba(254, 240, 138, 0.55)');
  glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFDF0';
  ctx.beginPath();
  ctx.moveTo(half, half * 0.12);
  ctx.quadraticCurveTo(half, half, half * 1.88, half);
  ctx.quadraticCurveTo(half, half, half, half * 1.88);
  ctx.quadraticCurveTo(half, half, half * 0.12, half);
  ctx.quadraticCurveTo(half, half, half, half * 0.12);
  ctx.closePath();
  ctx.fill();

  return Texture.from(c);
}

/**
 * Hand-painted emerald meadow leaf particle texture.
 */
export function createMeadowLeafTexture(size = 48): Texture {
  const c = makeCanvas(size, size);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const half = size / 2;
  ctx.save();
  ctx.translate(half, half);
  ctx.rotate(-0.4);

  const grad = ctx.createLinearGradient(-16, -8, 16, 8);
  grad.addColorStop(0, '#6EE7B7');
  grad.addColorStop(0.55, '#10B981');
  grad.addColorStop(1, '#047857');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.quadraticCurveTo(0, -14, 17, 0);
  ctx.quadraticCurveTo(0, 14, -16, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(236, 253, 245, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(13, 0);
  ctx.stroke();

  ctx.restore();
  return Texture.from(c);
}

/**
 * Golden goose feather particle texture for 15/15 GRAND JACKPOT eruption.
 */
export function createGoldenFeatherTexture(size = 56): Texture {
  const c = makeCanvas(size, size);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const half = size / 2;
  ctx.save();
  ctx.translate(half, half);
  ctx.rotate(-0.35);

  const grad = ctx.createLinearGradient(-22, 0, 22, 0);
  grad.addColorStop(0, '#FEF9C3');
  grad.addColorStop(0.5, '#FACC15');
  grad.addColorStop(1, '#D97706');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(-20, 2);
  ctx.quadraticCurveTo(-4, -11, 21, -2);
  ctx.quadraticCurveTo(4, 11, -20, 2);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-22, 3);
  ctx.quadraticCurveTo(0, -1, 19, -2);
  ctx.stroke();

  ctx.restore();
  return Texture.from(c);
}

/**
 * Rotating sunlit golden sunbeam fan texture for Form 3 Golden Cloud Castle & bursts.
 */
export function createSunbeamFanTexture(size = 256): Texture {
  const c = makeCanvas(size, size);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const half = size / 2;
  const rays = 12;
  for (let i = 0; i < rays; i += 1) {
    const a0 = (i / rays) * Math.PI * 2;
    const a1 = a0 + (Math.PI / rays) * 0.65;
    const grad = ctx.createRadialGradient(half, half, 6, half, half, half);
    grad.addColorStop(0, 'rgba(255, 250, 205, 0.72)');
    grad.addColorStop(0.45, 'rgba(253, 224, 71, 0.34)');
    grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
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
 * Sculpted painterly storybook wood-carved A / K / Q / J tile with golden serif crown
 * (inspired by Huff N' Even More Puff Grand — bright, glossy, zero dark neon!).
 */
export function createRoyalWoodTileTexture(letter: 'A' | 'K' | 'Q' | 'J', size = 256): Texture {
  const c = makeCanvas(size, size);
  if (!c) return Texture.WHITE;
  const ctx = c.getContext('2d');
  if (!ctx) return Texture.WHITE;

  const palettes: Record<
    'A' | 'K' | 'Q' | 'J',
    { faceTop: string; faceBot: string; rim: string; shadow: string; badge: string }
  > = {
    A: {
      faceTop: '#FFF5B8',
      faceBot: '#E89114',
      rim: '#78350F',
      shadow: '#451A03',
      badge: '#F59E0B',
    },
    K: {
      faceTop: '#FFE0E8',
      faceBot: '#D91B49',
      rim: '#6B0F26',
      shadow: '#3B0815',
      badge: '#E11D48',
    },
    Q: {
      faceTop: '#D8F6FF',
      faceBot: '#0284C7',
      rim: '#0C4A6E',
      shadow: '#082F49',
      badge: '#0EA5E9',
    },
    J: {
      faceTop: '#D1FAE5',
      faceBot: '#059669',
      rim: '#064E3B',
      shadow: '#022C22',
      badge: '#10B981',
    },
  };
  const pal = palettes[letter];

  const pad = 16;
  const r = 34;
  const w = size - pad * 2;
  const h = size - pad * 2;

  // Rounded carved storybook oak wood plaque
  const drawRoundRect = (x: number, y: number, rw: number, rh: number, rad: number) => {
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + rw - rad, y);
    ctx.quadraticCurveTo(x + rw, y, x + rw, y + rad);
    ctx.lineTo(x + rw, y + rh - rad);
    ctx.quadraticCurveTo(x + rw, y + rh, x + rw - rad, y + rh);
    ctx.lineTo(x + rad, y + rh);
    ctx.quadraticCurveTo(x, y + rh, x, y + rh - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  };

  // Warm parchment-carved oak plaque fill
  const woodGrad = ctx.createLinearGradient(0, pad, 0, pad + h);
  woodGrad.addColorStop(0, '#7C4A1F');
  woodGrad.addColorStop(0.5, '#593011');
  woodGrad.addColorStop(1, '#3D1E09');
  drawRoundRect(pad, pad, w, h, r);
  ctx.fillStyle = woodGrad;
  ctx.fill();

  // Soft golden beveled storybook frame
  ctx.lineWidth = 10;
  const goldRim = ctx.createLinearGradient(0, pad, 0, pad + h);
  goldRim.addColorStop(0, '#FEF08A');
  goldRim.addColorStop(0.48, '#F59E0B');
  goldRim.addColorStop(1, '#92400E');
  ctx.strokeStyle = goldRim;
  ctx.stroke();

  // Inner warm cream-wood inlay
  drawRoundRect(pad + 12, pad + 12, w - 24, h - 24, r - 10);
  const innerGrad = ctx.createLinearGradient(0, pad + 12, 0, pad + h - 12);
  innerGrad.addColorStop(0, '#FFF8E1');
  innerGrad.addColorStop(0.65, '#F5E1B5');
  innerGrad.addColorStop(1, '#DEC08A');
  ctx.fillStyle = innerGrad;
  ctx.fill();

  // Subtle corner emerald vine leaves
  ctx.fillStyle = '#10B981';
  for (const [lx, ly, rot] of [
    [pad + 26, pad + 26, -0.6],
    [size - pad - 26, pad + 26, 0.6],
  ]) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Tiny golden storybook crown above letter
  const cx = size / 2;
  const cy = pad + 42;
  ctx.fillStyle = '#F59E0B';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy + 12);
  ctx.lineTo(cx - 32, cy - 10);
  ctx.lineTo(cx - 12, cy + 1);
  ctx.lineTo(cx, cy - 16);
  ctx.lineTo(cx + 12, cy + 1);
  ctx.lineTo(cx + 32, cy - 10);
  ctx.lineTo(cx + 26, cy + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crown jewel
  ctx.fillStyle = pal.badge;
  ctx.beginPath();
  ctx.arc(cx, cy + 2, 5, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted high-contrast serif royal letter
  ctx.font = '900 132px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Extruded wood drop shadow
  ctx.fillStyle = pal.shadow;
  ctx.fillText(letter, cx, size * 0.62 + 7);

  // Thick dark outline
  ctx.lineWidth = 12;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = pal.rim;
  ctx.strokeText(letter, cx, size * 0.62);

  // Glossy painted letter fill
  const letterGrad = ctx.createLinearGradient(0, size * 0.34, 0, size * 0.84);
  letterGrad.addColorStop(0, pal.faceTop);
  letterGrad.addColorStop(0.55, pal.badge);
  letterGrad.addColorStop(1, pal.faceBot);
  ctx.fillStyle = letterGrad;
  ctx.fillText(letter, cx, size * 0.62);

  // Gloss highlight strip
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.beginPath();
  ctx.ellipse(cx, pad + 72, 62, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  return Texture.from(c);
}

/**
 * Fallback painted storybook medallion for symbols or hold coins while PNGs download.
 */
export function createFallbackCoinTexture(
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

  const g = ctx.createRadialGradient(half - 16, half - 20, 8, half, half, r);
  g.addColorStop(0, '#FFFBEB');
  g.addColorStop(0.32, topHex);
  g.addColorStop(1, botHex);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(half, half, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 9;
  ctx.strokeStyle = '#FEF08A';
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.strokeStyle = '#92400E';
  ctx.beginPath();
  ctx.arc(half, half, r - 10, 0, Math.PI * 2);
  ctx.stroke();

  if (label) {
    ctx.font = '900 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#451A03';
    ctx.fillText(label, half, half + 2);
  }

  return Texture.from(c);
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
