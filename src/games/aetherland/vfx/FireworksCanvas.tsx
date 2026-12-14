import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type CSSProperties,
} from 'react';

export type FireworksTier =
  | 'ambient'
  | 'combo'
  | 'big'
  | 'mega'
  | 'euphoria'
  | 'freeSpins';

export type FireworkShellType =
  | 'willow'
  | 'chrysanthemum'
  | 'crown'
  | 'crossette'
  | 'butterfly';

export interface FireworksCanvasHandle {
  launchSalvo: (tier: FireworksTier) => void;
  burstAt: (
    normX: number,
    normY: number,
    palette?: readonly string[],
    shellType?: FireworkShellType,
  ) => void;
  launchRocket: (
    targetNormX: number,
    targetNormY: number,
    shellType?: FireworkShellType,
    palette?: readonly string[],
  ) => void;
  clear: () => void;
}

export interface FireworksCanvasProps {
  /** Periodically launches graceful Tomorrowland sky fireworks in the upper zone. */
  ambientMode?: boolean;
  /** Vertical sky band `[minY, maxY]` in normalized `0..1` coordinates for ambient bursts. */
  ambientSkyBand?: readonly [number, number];
  /** Particle scale & density multiplier (default `1`). */
  intensity?: number;
  /** Optional callback fired when a rocket launches. */
  onLaunch?: () => void;
  /** Optional callback fired when a shell bursts. */
  onDetonate?: (size: 'small' | 'large' | 'grand') => void;
  className?: string;
  style?: CSSProperties;
}

const PALETTES: readonly (readonly string[])[] = [
  ['#FFF4CC', '#FFB830', '#FF7A1A', '#FFE38A'], // Molten Gold Willow
  ['#E8FFFF', '#00F0FF', '#7C5CFF', '#FF2A7A'], // Aether Cyan-Violet-Magenta
  ['#FFF0F6', '#FF2A7A', '#FFB830', '#00F0FF'], // Drop Magenta-Gold-Cyan
  ['#FFFFFF', '#5CE1FF', '#FFB830', '#FFD166'], // Electric Cyan-Gold
  ['#FFF6D6', '#FFD166', '#FF4D94', '#9D7BFF'], // Euphoria Sunset Aurora
];

const MAX_PARTICLES = 920;
const MAX_CONFETTI = 160;
const MAX_TRAIL_LEN = 11;

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  age: number;
  flightTime: number;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  shellType: FireworkShellType;
  palette: readonly string[];
  scale: number;
  soundSize: 'small' | 'large' | 'grand';
  trailX: Float32Array;
  trailY: Float32Array;
  trailCount: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  age: number;
  life: number;
  size: number;
  colorStart: string;
  colorMid: string;
  colorEnd: string;
  twinkle: boolean;
  twinklePhase: number;
  canSplit: boolean;
  hasSplit: boolean;
  trailLen: number;
  trailX: Float32Array;
  trailY: Float32Array;
  trailHead: number;
  trailCount: number;
}

interface SkyFlash {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  age: number;
  life: number;
  ring: boolean;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rot: number;
  rotSpeed: number;
  tilt: number;
  tiltSpeed: number;
  swayPhase: number;
  age: number;
  life: number;
  isCoin: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function pickPalette(): readonly string[] {
  return PALETTES[Math.floor(Math.random() * PALETTES.length)];
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 255,
      parseInt(clean[1] + clean[1], 16) || 255,
      parseInt(clean[2] + clean[2], 16) || 255,
    ];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [255, 255, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbaOf(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Create a cached 64x64 luminous glow sprite for a given hex color.
 * Interpolates strictly within the same hue down to alpha 0 (never black)
 * so overlapping additive sparks never create dark edge rings.
 */
function getGlowSprite(
  cache: Map<string, HTMLCanvasElement>,
  color: string,
): HTMLCanvasElement {
  const existing = cache.get(color);
  if (existing) return existing;

  const size = 64;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (octx) {
    const half = size * 0.5;
    const grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, 'rgba(242, 246, 255, 0.96)');
    grad.addColorStop(0.06, 'rgba(242, 246, 255, 0.88)');
    grad.addColorStop(0.22, rgbaOf(color, 0.78));
    grad.addColorStop(0.52, rgbaOf(color, 0.28));
    grad.addColorStop(1, rgbaOf(color, 0));
    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);
  }
  cache.set(color, off);
  return off;
}

/**
 * Cinema-grade 60fps 2D Canvas Tomorrowland Midnight Fireworks & Celebration Overlay.
 * Supports 5 authentic shell archetypes (Golden Weeping Willow, Multi-Chroma Chrysanthemum,
 * Double-Ring Crown, Crossette Crackle, and Signature Aetherland Butterfly Bloom),
 * sky flash halos, and 3D-projected tumbling metallic confetti ribbons.
 */
export const FireworksCanvas = forwardRef<FireworksCanvasHandle, FireworksCanvasProps>(
  function FireworksCanvas(
    {
      ambientMode = false,
      ambientSkyBand = [0.13, 0.42],
      intensity = 1,
      onLaunch,
      onDetonate,
      className,
      style,
    },
    ref,
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const propsRef = useRef({
      ambientMode,
      ambientSkyBand,
      intensity,
      onLaunch,
      onDetonate,
    });
    propsRef.current = {
      ambientMode,
      ambientSkyBand,
      intensity,
      onLaunch,
      onDetonate,
    };

    const stateRef = useRef<{
      width: number;
      height: number;
      dpr: number;
      rockets: Rocket[];
      sparks: Spark[];
      flashes: SkyFlash[];
      confetti: ConfettiPiece[];
      spriteCache: Map<string, HTMLCanvasElement>;
      timers: Set<number>;
      ambientCountdown: number;
      reducedMotion: boolean;
      rafId: number | null;
      lastTime: number;
      ensureLoop: () => void;
      spawnRocket: (
        nx: number,
        ny: number,
        shellType?: FireworkShellType,
        palette?: readonly string[],
        scale?: number,
        soundSize?: 'small' | 'large' | 'grand',
      ) => void;
      detonate: (
        x: number,
        y: number,
        shellType: FireworkShellType,
        palette: readonly string[],
        scale: number,
        soundSize?: 'small' | 'large' | 'grand',
      ) => void;
      spawnConfetti: (count: number, originNormY?: number) => void;
      schedule: (delayMs: number, fn: () => void) => void;
      clearAll: () => void;
    } | null>(null);

    if (!stateRef.current) {
      stateRef.current = {
        width: 400,
        height: 400,
        dpr: 1,
        rockets: [],
        sparks: [],
        flashes: [],
        confetti: [],
        spriteCache: new Map(),
        timers: new Set(),
        ambientCountdown: 0.45,
        reducedMotion: false,
        rafId: null,
        lastTime: 0,
        ensureLoop: () => undefined,
        spawnRocket: () => undefined,
        detonate: () => undefined,
        spawnConfetti: () => undefined,
        schedule: () => undefined,
        clearAll: () => undefined,
      };
    }

    useImperativeHandle(
      ref,
      () => ({
        launchSalvo(tier: FireworksTier) {
          const st = stateRef.current;
          if (!st) return;
          const [minY, maxY] = propsRef.current.ambientSkyBand;

          if (tier === 'ambient') {
            const types: FireworkShellType[] = [
              'willow',
              'chrysanthemum',
              'crown',
              'crossette',
            ];
            const chosen = types[Math.floor(Math.random() * types.length)];
            st.spawnRocket(
              randRange(0.16, 0.84),
              randRange(minY, maxY),
              chosen,
              pickPalette(),
              0.88,
              'small',
            );
            return;
          }

          if (tier === 'combo') {
            const shells: Array<[number, number, FireworkShellType, number]> = [
              [0.24, randRange(0.18, 0.34), 'chrysanthemum', 0],
              [0.76, randRange(0.18, 0.34), 'crown', 120],
              [0.5, randRange(0.15, 0.28), 'crossette', 260],
            ];
            for (const [nx, ny, type, delay] of shells) {
              st.schedule(delay, () => {
                st.spawnRocket(nx, ny, type, pickPalette(), 0.96, 'small');
              });
            }
            return;
          }

          if (tier === 'big') {
            const wave: Array<[number, number, FireworkShellType, number]> = [
              [0.2, 0.26, 'willow', 0],
              [0.8, 0.26, 'willow', 90],
              [0.5, 0.19, 'crown', 210],
              [0.34, 0.32, 'chrysanthemum', 390],
              [0.66, 0.3, 'crossette', 520],
              [0.5, 0.22, 'willow', 760],
            ];
            for (const [nx, ny, type, delay] of wave) {
              st.schedule(delay, () => {
                st.spawnRocket(nx, ny, type, pickPalette(), 1.1, 'large');
              });
            }
            st.spawnConfetti(32, 0.24);
            return;
          }

          if (tier === 'freeSpins') {
            const wave: Array<[number, number, FireworkShellType, number]> = [
              [0.18, 0.26, 'crown', 0],
              [0.82, 0.26, 'crown', 80],
              [0.5, 0.2, 'butterfly', 200],
              [0.32, 0.32, 'chrysanthemum', 420],
              [0.68, 0.32, 'chrysanthemum', 540],
              [0.24, 0.22, 'crossette', 800],
              [0.76, 0.22, 'willow', 940],
              [0.5, 0.17, 'crown', 1180],
            ];
            for (const [nx, ny, type, delay] of wave) {
              st.schedule(delay, () => {
                st.spawnRocket(
                  nx,
                  ny,
                  type,
                  type === 'butterfly' ? PALETTES[1] : pickPalette(),
                  1.15,
                  'large',
                );
              });
            }
            st.spawnConfetti(48, 0.2);
            return;
          }

          if (tier === 'mega') {
            // Instant double-impact burst + multi-wave synchronized Tomorrowland salvo
            st.detonate(
              st.width * 0.28,
              st.height * 0.26,
              'chrysanthemum',
              PALETTES[1],
              1.15,
              'large',
            );
            st.detonate(
              st.width * 0.72,
              st.height * 0.26,
              'willow',
              PALETTES[0],
              1.15,
              'large',
            );
            st.spawnConfetti(64, 0.18);

            const waves: Array<[number, number, FireworkShellType, number]> = [
              [0.5, 0.2, 'butterfly', 140],
              [0.16, 0.32, 'crown', 320],
              [0.84, 0.32, 'crown', 420],
              [0.36, 0.2, 'crossette', 640],
              [0.64, 0.2, 'crossette', 760],
              [0.22, 0.24, 'willow', 1020],
              [0.78, 0.24, 'willow', 1140],
              [0.5, 0.16, 'chrysanthemum', 1380],
              [0.38, 0.3, 'crown', 1620],
              [0.62, 0.3, 'willow', 1760],
            ];
            for (const [nx, ny, type, delay] of waves) {
              st.schedule(delay, () => {
                st.spawnRocket(
                  nx,
                  ny,
                  type,
                  type === 'butterfly' ? PALETTES[1] : pickPalette(),
                  1.22,
                  delay >= 1300 ? 'grand' : 'large',
                );
              });
            }
            return;
          }

          // EUPHORIA — Grand Mainstage Midnight Finale (instant triple burst + 16-rocket cascade!)
          st.detonate(
            st.width * 0.5,
            st.height * 0.22,
            'butterfly',
            PALETTES[1],
            1.32,
            'grand',
          );
          st.detonate(
            st.width * 0.2,
            st.height * 0.28,
            'willow',
            PALETTES[0],
            1.2,
            'large',
          );
          st.detonate(
            st.width * 0.8,
            st.height * 0.28,
            'crown',
            PALETTES[2],
            1.2,
            'large',
          );
          st.spawnConfetti(96, 0.15);

          const finale: Array<[number, number, FireworkShellType, number]> = [
            [0.32, 0.2, 'chrysanthemum', 180],
            [0.68, 0.2, 'chrysanthemum', 270],
            [0.15, 0.24, 'crossette', 440],
            [0.85, 0.24, 'crossette', 540],
            [0.5, 0.17, 'willow', 700],
            [0.26, 0.32, 'crown', 920],
            [0.74, 0.32, 'crown', 1040],
            [0.42, 0.22, 'chrysanthemum', 1240],
            [0.58, 0.22, 'chrysanthemum', 1360],
            [0.5, 0.2, 'butterfly', 1580],
            [0.18, 0.22, 'willow', 1820],
            [0.82, 0.22, 'willow', 1920],
            [0.34, 0.28, 'crossette', 2140],
            [0.66, 0.28, 'crossette', 2240],
            [0.5, 0.16, 'willow', 2520],
          ];
          for (const [nx, ny, type, delay] of finale) {
            st.schedule(delay, () => {
              st.spawnRocket(
                nx,
                ny,
                type,
                type === 'willow'
                  ? PALETTES[0]
                  : type === 'butterfly'
                    ? PALETTES[1]
                    : pickPalette(),
                1.28,
                delay >= 1500 ? 'grand' : 'large',
              );
              if (delay === 1580) {
                st.spawnConfetti(54, 0.18);
              }
            });
          }
        },

        burstAt(
          normX: number,
          normY: number,
          palette?: readonly string[],
          shellType: FireworkShellType = 'chrysanthemum',
        ) {
          const st = stateRef.current;
          if (!st) return;
          st.detonate(
            clamp(normX, 0.05, 0.95) * st.width,
            clamp(normY, 0.05, 0.9) * st.height,
            shellType,
            palette ?? pickPalette(),
            1.1,
            'large',
          );
        },

        launchRocket(
          targetNormX: number,
          targetNormY: number,
          shellType: FireworkShellType = 'willow',
          palette?: readonly string[],
        ) {
          const st = stateRef.current;
          if (!st) return;
          st.spawnRocket(
            clamp(targetNormX, 0.08, 0.92),
            clamp(targetNormY, 0.08, 0.72),
            shellType,
            palette ?? pickPalette(),
            1.05,
            'large',
          );
        },

        clear() {
          stateRef.current?.clearAll();
        },
      }),
      [],
    );

    useEffect(() => {
      const canvas = canvasRef.current;
      const st = stateRef.current;
      if (!canvas || !st) return;

      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) return;

      st.reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const resize = () => {
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(1, Math.round(rect.width));
        const h = Math.max(1, Math.round(rect.height));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (st.width !== w || st.height !== h || st.dpr !== dpr) {
          st.width = w;
          st.height = h;
          st.dpr = dpr;
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
      };

      resize();

      const pushSpark = (spark: Omit<Spark, 'trailX' | 'trailY' | 'trailHead' | 'trailCount'>) => {
        if (st.sparks.length >= MAX_PARTICLES) {
          st.sparks.shift();
        }
        const tLen = clamp(spark.trailLen, 2, MAX_TRAIL_LEN);
        const trailX = new Float32Array(tLen);
        const trailY = new Float32Array(tLen);
        trailX[0] = spark.x;
        trailY[0] = spark.y;
        st.sparks.push({
          ...spark,
          trailLen: tLen,
          trailX,
          trailY,
          trailHead: 0,
          trailCount: 1,
        });
      };

      const detonate = (
        x: number,
        y: number,
        shellType: FireworkShellType,
        palette: readonly string[],
        scale: number,
        soundSize: 'small' | 'large' | 'grand' = 'large',
      ) => {
        const minDim = Math.min(st.width, st.height);
        const vpScale = clamp(minDim / 620, 0.45, 1.15);
        const sparkScale = scale * vpScale;
        const densityMul =
          (st.reducedMotion ? 0.5 : 1) *
          (minDim < 320 ? 0.72 : 1) *
          propsRef.current.intensity;
        const speedBase = minDim * 0.34 * scale;
        const cCore = palette[0] ?? '#F2F6FF';
        const cPrimary = palette[1] ?? '#FFB830';
        const cSecondary = palette[2] ?? '#00F0FF';
        const cAccent = palette[3] ?? '#FF2A7A';

        // Gentle sky flash halo illuminating the festival night air without whiteout
        st.flashes.push({
          x,
          y,
          radius: 10 * vpScale,
          maxRadius: minDim * (shellType === 'butterfly' ? 0.24 : 0.19) * scale,
          color: cPrimary,
          age: 0,
          life: 0.28,
          ring: soundSize !== 'small',
        });

        propsRef.current.onDetonate?.(soundSize);

        if (shellType === 'willow') {
          // Golden Weeping Willow — long drooping silk trails with shimmering tips
          const count = Math.round(84 * densityMul);
          for (let i = 0; i < count; i += 1) {
            const angle = (i / count) * Math.PI * 2 + randRange(-0.08, 0.08);
            const ringSpeed = speedBase * randRange(0.45, 1.05);
            pushSpark({
              x,
              y,
              vx: Math.cos(angle) * ringSpeed,
              vy: Math.sin(angle) * ringSpeed * 0.9 - 16 * vpScale,
              drag: 0.952,
              gravity: 132 * sparkScale,
              age: 0,
              life: randRange(1.65, 2.3),
              size: randRange(1.8, 2.9) * sparkScale,
              colorStart: '#FFF9E0',
              colorMid: '#FFB830',
              colorEnd: '#FF7A1A',
              twinkle: true,
              twinklePhase: Math.random() * Math.PI * 2,
              canSplit: false,
              hasSplit: false,
              trailLen: 11,
            });
          }
          // Warm central white-gold pistil core
          const coreCount = Math.round(22 * densityMul);
          for (let i = 0; i < coreCount; i += 1) {
            const angle = Math.random() * Math.PI * 2;
            const spd = speedBase * randRange(0.14, 0.42);
            pushSpark({
              x,
              y,
              vx: Math.cos(angle) * spd,
              vy: Math.sin(angle) * spd,
              drag: 0.93,
              gravity: 70 * vpScale,
              age: 0,
              life: randRange(0.6, 0.95),
              size: randRange(1.9, 2.8) * sparkScale,
              colorStart: '#F2F6FF',
              colorMid: '#FFE49E',
              colorEnd: cSecondary,
              twinkle: true,
              twinklePhase: Math.random() * 6.28,
              canSplit: false,
              hasSplit: false,
              trailLen: 5,
            });
          }
        } else if (shellType === 'chrysanthemum') {
          // Multi-Chroma Chrysanthemum — lush 3D spherical burst morphing hue mid-flight
          const count = Math.round(102 * densityMul);
          for (let i = 0; i < count; i += 1) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const projectedR = Math.sin(phi);
            const spd = speedBase * (0.48 + projectedR * 0.62);
            pushSpark({
              x,
              y,
              vx: Math.cos(theta) * spd,
              vy: Math.sin(theta) * spd * 0.92,
              drag: 0.958,
              gravity: 86 * sparkScale,
              age: 0,
              life: randRange(1.2, 1.7),
              size: randRange(1.8, 2.8) * sparkScale,
              colorStart: cCore,
              colorMid: i % 3 === 0 ? cAccent : cPrimary,
              colorEnd: cSecondary,
              twinkle: i % 4 === 0,
              twinklePhase: Math.random() * 6.28,
              canSplit: false,
              hasSplit: false,
              trailLen: 8,
            });
          }
        } else if (shellType === 'crown') {
          // Double-Ring Crown Burst — concentric tilted cyan inner ring + gold/magenta outer ring
          const tilt = randRange(-0.28, 0.28);
          const cosT = Math.cos(tilt);
          const sinT = Math.sin(tilt);

          const outerCount = Math.round(56 * densityMul);
          for (let i = 0; i < outerCount; i += 1) {
            const a = (i / outerCount) * Math.PI * 2;
            const rx = Math.cos(a) * speedBase * 1.02;
            const ry = Math.sin(a) * speedBase * 0.72;
            pushSpark({
              x,
              y,
              vx: rx * cosT - ry * sinT,
              vy: rx * sinT + ry * cosT,
              drag: 0.956,
              gravity: 82 * sparkScale,
              age: 0,
              life: randRange(1.25, 1.65),
              size: randRange(2.0, 3.0) * sparkScale,
              colorStart: '#F2F6FF',
              colorMid: i % 2 === 0 ? cPrimary : cAccent,
              colorEnd: cPrimary,
              twinkle: true,
              twinklePhase: i * 0.4,
              canSplit: false,
              hasSplit: false,
              trailLen: 8,
            });
          }

          const innerCount = Math.round(32 * densityMul);
          for (let i = 0; i < innerCount; i += 1) {
            const a = (i / innerCount) * Math.PI * 2;
            const rx = Math.cos(a) * speedBase * 0.54;
            const ry = Math.sin(a) * speedBase * 0.54;
            pushSpark({
              x,
              y,
              vx: rx,
              vy: ry,
              drag: 0.95,
              gravity: 64 * sparkScale,
              age: 0,
              life: randRange(1.0, 1.4),
              size: randRange(1.8, 2.7) * sparkScale,
              colorStart: '#F2F6FF',
              colorMid: '#00F0FF',
              colorEnd: '#7C5CFF',
              twinkle: false,
              twinklePhase: 0,
              canSplit: false,
              hasSplit: false,
              trailLen: 7,
            });
          }
        } else if (shellType === 'crossette') {
          // Palm / Crossette Crackle — bright thick comets splitting mid-air into 4-way glitter bursts
          const arms = Math.round(16 * densityMul);
          for (let i = 0; i < arms; i += 1) {
            const a = (i / arms) * Math.PI * 2 + randRange(-0.07, 0.07);
            const spd = speedBase * randRange(0.76, 1.06);
            pushSpark({
              x,
              y,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              drag: 0.962,
              gravity: 80 * sparkScale,
              age: 0,
              life: randRange(0.82, 1.06),
              size: 3.3 * sparkScale,
              colorStart: '#F2F6FF',
              colorMid: i % 2 === 0 ? '#FFB830' : cSecondary,
              colorEnd: cAccent,
              twinkle: false,
              twinklePhase: 0,
              canSplit: true,
              hasSplit: false,
              trailLen: 9,
            });
          }
        } else {
          // Signature Aetherland Luminous Butterfly-Wing Particle Bloom!
          const wingPoints = Math.round(104 * densityMul);
          const wingScale = speedBase * 0.34;
          for (let i = 0; i < wingPoints; i += 1) {
            const t = (i / wingPoints) * Math.PI * 2;
            const r =
              Math.exp(Math.sin(t)) -
              2 * Math.cos(4 * t) +
              Math.pow(Math.sin((2 * t - Math.PI) / 24), 5);
            const bx = Math.cos(t) * r * wingScale * 0.96;
            const by = -Math.sin(t) * r * wingScale * 0.86;
            const isOuter = Math.abs(bx) > wingScale * 1.4;
            pushSpark({
              x,
              y,
              vx: bx + randRange(-6, 6),
              vy: by + randRange(-6, 6),
              drag: 0.946,
              gravity: 46 * sparkScale,
              age: 0,
              life: randRange(1.4, 1.95),
              size: (isOuter ? 2.7 : 2.1) * sparkScale,
              colorStart: '#F2F6FF',
              colorMid: isOuter ? '#00F0FF' : '#FF2A7A',
              colorEnd: '#FFB830',
              twinkle: true,
              twinklePhase: i * 0.33,
              canSplit: false,
              hasSplit: false,
              trailLen: 8,
            });
          }
          // Glowing golden butterfly thorax core sparks
          for (let i = -4; i <= 4; i += 1) {
            pushSpark({
              x,
              y,
              vx: randRange(-8, 8),
              vy: i * speedBase * 0.08,
              drag: 0.94,
              gravity: 32 * vpScale,
              age: 0,
              life: 1.6,
              size: 2.8 * sparkScale,
              colorStart: '#F2F6FF',
              colorMid: '#FFB830',
              colorEnd: '#FFE49E',
              twinkle: true,
              twinklePhase: i,
              canSplit: false,
              hasSplit: false,
              trailLen: 6,
            });
          }
        }

        st.ensureLoop();
      };

      const spawnRocket = (
        nx: number,
        ny: number,
        shellType: FireworkShellType = 'chrysanthemum',
        palette: readonly string[] = pickPalette(),
        scale = 1,
        soundSize: 'small' | 'large' | 'grand' = 'large',
      ) => {
        const targetX = clamp(nx, 0.08, 0.92) * st.width;
        const targetY = clamp(ny, 0.08, 0.72) * st.height;
        const startX = clamp(targetX + randRange(-st.width * 0.14, st.width * 0.14), st.width * 0.1, st.width * 0.9);
        const startY = st.height * randRange(0.92, 1.02);
        const ctrlX = (startX + targetX) * 0.5 + randRange(-st.width * 0.08, st.width * 0.08);
        const ctrlY = Math.min(startY, targetY) + (startY - targetY) * 0.35;
        const flightTime = randRange(0.46, 0.68);

        const trailX = new Float32Array(7);
        const trailY = new Float32Array(7);
        trailX[0] = startX;
        trailY[0] = startY;

        st.rockets.push({
          x: startX,
          y: startY,
          vx: 0,
          vy: 0,
          startX,
          startY,
          ctrlX,
          ctrlY,
          targetX,
          targetY,
          age: 0,
          flightTime,
          shellType,
          palette,
          scale: scale * propsRef.current.intensity,
          soundSize,
          trailX,
          trailY,
          trailCount: 1,
        });

        propsRef.current.onLaunch?.();
        st.ensureLoop();
      };

      const spawnConfetti = (count: number, originNormY = 0.2) => {
        const effCount = Math.round(count * (st.reducedMotion ? 0.35 : 1));
        const colors = ['#FFB830', '#FFE49E', '#00F0FF', '#FF2A7A', '#7C5CFF', '#F2F6FF'];
        for (let i = 0; i < effCount; i += 1) {
          if (st.confetti.length >= MAX_CONFETTI) {
            st.confetti.shift();
          }
          const isCoin = i % 5 === 0;
          st.confetti.push({
            x: randRange(st.width * 0.08, st.width * 0.92),
            y: st.height * randRange(originNormY - 0.1, originNormY + 0.14),
            vx: randRange(-110, 110),
            vy: randRange(-190, -40),
            w: isCoin ? randRange(7, 10) : randRange(6, 11),
            h: isCoin ? randRange(7, 10) : randRange(3.5, 6),
            color: isCoin ? '#FFB830' : colors[i % colors.length],
            rot: randRange(0, Math.PI * 2),
            rotSpeed: randRange(-6, 6),
            tilt: randRange(0, Math.PI * 2),
            tiltSpeed: randRange(5, 11),
            swayPhase: randRange(0, Math.PI * 2),
            age: 0,
            life: randRange(2.2, 3.6),
            isCoin,
          });
        }
        st.ensureLoop();
      };

      const schedule = (delayMs: number, fn: () => void) => {
        if (delayMs <= 0) {
          fn();
          return;
        }
        const id = window.setTimeout(() => {
          st.timers.delete(id);
          fn();
        }, delayMs);
        st.timers.add(id);
      };

      const clearAll = () => {
        for (const id of st.timers) {
          window.clearTimeout(id);
        }
        st.timers.clear();
        st.rockets.length = 0;
        st.sparks.length = 0;
        st.flashes.length = 0;
        st.confetti.length = 0;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      };

      const frame = (timestamp: number) => {
        const dt =
          st.lastTime === 0
            ? 0.016
            : Math.min(0.05, Math.max(0.001, (timestamp - st.lastTime) / 1000));
        st.lastTime = timestamp;

        // Ambient sky firework cadence when ambientMode is enabled
        if (propsRef.current.ambientMode) {
          st.ambientCountdown -= dt;
          if (st.ambientCountdown <= 0) {
            const [minY, maxY] = propsRef.current.ambientSkyBand;
            const types: FireworkShellType[] = [
              'willow',
              'chrysanthemum',
              'crown',
              'crossette',
            ];
            const chosen = types[Math.floor(Math.random() * types.length)];
            // Avoid dead-center so fireworks frame the mainstage characters cleanly
            const leftSide = Math.random() < 0.5;
            const nx = leftSide ? randRange(0.12, 0.42) : randRange(0.58, 0.88);
            const ny = randRange(minY, maxY);
            spawnRocket(nx, ny, chosen, pickPalette(), 0.9, 'small');
            st.ambientCountdown = st.reducedMotion
              ? randRange(3.8, 5.5)
              : randRange(1.75, 3.1);
          }
        }

        // Clear frame cleanly (transparent overlay over Three.js / DOM)
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);

        // --- 1. Render Sky Flash Halos & Shockwave Rings (Additive Glow) ---
        const frameVpScale = clamp(Math.min(st.width, st.height) / 620, 0.45, 1.15);
        ctx.globalCompositeOperation = 'lighter';
        for (let i = st.flashes.length - 1; i >= 0; i -= 1) {
          const f = st.flashes[i];
          f.age += dt;
          if (f.age >= f.life) {
            st.flashes.splice(i, 1);
            continue;
          }
          const t = f.age / f.life;
          const easeOut = 1 - Math.pow(1 - t, 3);
          const alpha = (1 - t) * (1 - t);
          const rad = f.radius + (f.maxRadius - f.radius) * easeOut;

          const sprite = getGlowSprite(st.spriteCache, f.color);
          ctx.globalAlpha = Math.min(0.24, alpha * 0.24);
          ctx.drawImage(sprite, f.x - rad, f.y - rad, rad * 2, rad * 2);

          if (f.ring && t < 0.85) {
            ctx.beginPath();
            ctx.arc(f.x, f.y, rad * 0.78, 0, Math.PI * 2);
            ctx.strokeStyle = f.color;
            ctx.lineWidth = Math.max(0.8, 2.2 * frameVpScale * (1 - t));
            ctx.globalAlpha = alpha * 0.48;
            ctx.stroke();
          }
        }

        // --- 2. Update & Render Rising Rockets ---
        for (let i = st.rockets.length - 1; i >= 0; i -= 1) {
          const r = st.rockets[i];
          r.age += dt;
          const t = clamp(r.age / r.flightTime, 0, 1);
          // Slight deceleration near apex for authentic ballistic lift
          const u = 1 - Math.pow(1 - t, 1.65);
          const inv = 1 - u;

          const prevX = r.x;
          const prevY = r.y;
          r.x = inv * inv * r.startX + 2 * inv * u * r.ctrlX + u * u * r.targetX;
          r.y = inv * inv * r.startY + 2 * inv * u * r.ctrlY + u * u * r.targetY;
          r.vx = (r.x - prevX) / dt;
          r.vy = (r.y - prevY) / dt;

          // Shift short comet tail
          const maxLen = r.trailX.length;
          for (let k = Math.min(r.trailCount, maxLen - 1); k > 0; k -= 1) {
            r.trailX[k] = r.trailX[k - 1];
            r.trailY[k] = r.trailY[k - 1];
          }
          r.trailX[0] = r.x;
          r.trailY[0] = r.y;
          r.trailCount = Math.min(maxLen, r.trailCount + 1);

          // Shed tiny golden ember spark from ascending tail
          if (Math.random() < 0.55 && st.sparks.length < MAX_PARTICLES - 20) {
            pushSpark({
              x: r.x + randRange(-1.5, 1.5),
              y: r.y + randRange(-1.5, 1.5),
              vx: -r.vx * 0.08 + randRange(-18, 18),
              vy: -r.vy * 0.06 + randRange(10, 30),
              drag: 0.92,
              gravity: 100 * frameVpScale,
              age: 0,
              life: randRange(0.2, 0.36),
              size: randRange(1.2, 1.9) * frameVpScale,
              colorStart: '#FFF4CC',
              colorMid: '#FFB830',
              colorEnd: '#FF7A1A',
              twinkle: true,
              twinklePhase: Math.random() * 6.28,
              canSplit: false,
              hasSplit: false,
              trailLen: 3,
            });
          }

          // Draw rising comet trail + crisp scaled head
          if (r.trailCount > 1) {
            for (let k = 0; k < r.trailCount - 1; k += 1) {
              const frac = 1 - k / r.trailCount;
              ctx.beginPath();
              ctx.moveTo(r.trailX[k], r.trailY[k]);
              ctx.lineTo(r.trailX[k + 1], r.trailY[k + 1]);
              ctx.strokeStyle = k < 2 ? '#FFF6D6' : '#FFB830';
              ctx.lineWidth = Math.max(0.8, 2.4 * frameVpScale * frac);
              ctx.lineCap = 'round';
              ctx.globalAlpha = frac * 0.85;
              ctx.stroke();
            }
          }

          const headSprite = getGlowSprite(st.spriteCache, '#FFB830');
          const headSize = Math.max(8, 13 * frameVpScale * r.scale);
          ctx.globalAlpha = 0.92;
          ctx.drawImage(
            headSprite,
            r.x - headSize * 0.5,
            r.y - headSize * 0.5,
            headSize,
            headSize,
          );

          if (t >= 1) {
            st.rockets.splice(i, 1);
            detonate(r.targetX, r.targetY, r.shellType, r.palette, r.scale, r.soundSize);
          }
        }

        // --- 3. Update & Render Firework Sparks with Tapered Luminous Trails ---
        const frameDragPow = dt * 60;
        for (let i = st.sparks.length - 1; i >= 0; i -= 1) {
          const p = st.sparks[i];
          p.age += dt;
          if (p.age >= p.life) {
            st.sparks.splice(i, 1);
            continue;
          }

          const progress = p.age / p.life;

          // Crossette mid-air 4-way glitter split!
          if (p.canSplit && !p.hasSplit && progress >= 0.48) {
            p.hasSplit = true;
            const splitAngles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
            const baseSpin = Math.random() * Math.PI * 0.5;
            const splitSpd = Math.min(st.width, st.height) * 0.14;
            for (let s = 0; s < splitAngles.length; s += 1) {
              const a = baseSpin + splitAngles[s];
              pushSpark({
                x: p.x,
                y: p.y,
                vx: p.vx * 0.28 + Math.cos(a) * splitSpd,
                vy: p.vy * 0.28 + Math.sin(a) * splitSpd,
                drag: 0.94,
                gravity: 90 * frameVpScale,
                age: 0,
                life: randRange(0.48, 0.82),
                size: randRange(1.6, 2.5) * frameVpScale,
                colorStart: '#F2F6FF',
                colorMid: p.colorMid,
                colorEnd: p.colorEnd,
                twinkle: true,
                twinklePhase: Math.random() * 6.28,
                canSplit: false,
                hasSplit: false,
                trailLen: 6,
              });
            }
            st.flashes.push({
              x: p.x,
              y: p.y,
              radius: 4 * frameVpScale,
              maxRadius: 22 * frameVpScale,
              color: p.colorMid,
              age: 0,
              life: 0.14,
              ring: false,
            });
            st.sparks.splice(i, 1);
            continue;
          }

          const dragFactor = Math.pow(p.drag, frameDragPow);
          p.vx *= dragFactor;
          p.vy = p.vy * dragFactor + p.gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          // Advance ring-buffer trail history
          p.trailHead = (p.trailHead + 1) % p.trailLen;
          p.trailX[p.trailHead] = p.x;
          p.trailY[p.trailHead] = p.y;
          if (p.trailCount < p.trailLen) p.trailCount += 1;

          // Color morph: white-hot core -> vivid mid -> rich trailing hue
          const activeColor =
            progress < 0.16 ? p.colorStart : progress < 0.62 ? p.colorMid : p.colorEnd;

          let alpha = 1 - Math.pow(progress, 1.55);
          if (p.twinkle && progress > 0.35) {
            const strobe = 0.55 + 0.45 * Math.sin(p.age * 26 + p.twinklePhase);
            alpha *= strobe;
          }
          if (alpha <= 0.02) continue;

          // Draw silky tapered trail segments from head backwards
          if (p.trailCount > 1) {
            ctx.lineCap = 'round';
            for (let k = 0; k < p.trailCount - 1; k += 1) {
              const idxA = (p.trailHead - k + p.trailLen) % p.trailLen;
              const idxB = (p.trailHead - k - 1 + p.trailLen) % p.trailLen;
              const segFrac = 1 - k / p.trailCount;
              ctx.beginPath();
              ctx.moveTo(p.trailX[idxA], p.trailY[idxA]);
              ctx.lineTo(p.trailX[idxB], p.trailY[idxB]);
              ctx.strokeStyle = k === 0 && progress < 0.32 ? '#F2F6FF' : activeColor;
              ctx.lineWidth = Math.max(0.6, p.size * segFrac * 0.84);
              ctx.globalAlpha = alpha * segFrac * 0.78;
              ctx.stroke();
            }
          }

          // Draw crisp starlight glow head sprite scaled tightly to viewport
          const sprite = getGlowSprite(st.spriteCache, activeColor);
          const drawRadius = Math.max(2.2, p.size * (progress < 0.18 ? 1.85 : 1.55));
          ctx.globalAlpha = alpha * 0.88;
          ctx.drawImage(
            sprite,
            p.x - drawRadius,
            p.y - drawRadius,
            drawRadius * 2,
            drawRadius * 2,
          );
        }

        // --- 4. Update & Render 3D-Projected Tumbling Confetti & Gold Coins ---
        ctx.globalCompositeOperation = 'source-over';
        for (let i = st.confetti.length - 1; i >= 0; i -= 1) {
          const c = st.confetti[i];
          c.age += dt;
          if (c.age >= c.life || c.y > st.height + 30) {
            st.confetti.splice(i, 1);
            continue;
          }
          c.vx *= Math.pow(0.985, frameDragPow);
          c.vy = Math.min(240, c.vy + 220 * dt);
          c.x += (c.vx + Math.sin(c.age * 4.5 + c.swayPhase) * 32) * dt;
          c.y += c.vy * dt;
          c.rot += c.rotSpeed * dt;
          c.tilt += c.tiltSpeed * dt;

          const fade = c.age > c.life * 0.75 ? (c.life - c.age) / (c.life * 0.25) : 1;
          const scaleY = Math.cos(c.tilt);

          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.scale(1, Math.abs(scaleY) < 0.14 ? 0.14 : scaleY);
          ctx.globalAlpha = clamp(fade, 0, 1) * 0.94;

          if (c.isCoin) {
            ctx.beginPath();
            ctx.arc(0, 0, c.w * 0.55, 0, Math.PI * 2);
            ctx.fillStyle = scaleY > 0 ? '#FFB830' : '#FFE49E';
            ctx.fill();
            ctx.strokeStyle = '#FFF7D6';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          } else {
            ctx.fillStyle = c.color;
            ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
            // Specular metallic sheen glint on flip edge
            if (Math.abs(scaleY) > 0.82) {
              ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
              ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w * 0.45, c.h);
            }
          }
          ctx.restore();
        }

        ctx.globalAlpha = 1;

        const hasWork =
          propsRef.current.ambientMode ||
          st.rockets.length > 0 ||
          st.sparks.length > 0 ||
          st.flashes.length > 0 ||
          st.confetti.length > 0;

        if (hasWork) {
          st.rafId = window.requestAnimationFrame(frame);
        } else {
          st.rafId = null;
          st.lastTime = 0;
        }
      };

      const ensureLoop = () => {
        if (st.rafId === null) {
          st.lastTime = 0;
          st.rafId = window.requestAnimationFrame(frame);
        }
      };

      st.ensureLoop = ensureLoop;
      st.spawnRocket = spawnRocket;
      st.detonate = detonate;
      st.spawnConfetti = spawnConfetti;
      st.schedule = schedule;
      st.clearAll = clearAll;

      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(() => resize());
        ro.observe(canvas);
      } else {
        window.addEventListener('resize', resize);
      }

      // Kick off immediately when ambientMode is enabled so night sky is alive right away
      if (propsRef.current.ambientMode) {
        st.ambientCountdown = 0.28;
        ensureLoop();
      }

      return () => {
        if (st.rafId !== null) {
          window.cancelAnimationFrame(st.rafId);
          st.rafId = null;
        }
        clearAll();
        if (ro) {
          ro.disconnect();
        } else {
          window.removeEventListener('resize', resize);
        }
      };
    }, []);

    // Wake animation loop whenever ambientMode toggles on dynamically
    useEffect(() => {
      const st = stateRef.current;
      if (ambientMode && st) {
        st.ambientCountdown = Math.min(st.ambientCountdown, 0.35);
        st.ensureLoop();
      }
    }, [ambientMode]);

    return (
      <canvas
        ref={canvasRef}
        className={className}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          display: 'block',
          mixBlendMode: 'screen',
          ...style,
        }}
      />
    );
  },
);
