import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type CSSProperties,
} from 'react';

export interface DriftVfxHandle {
  /** Crisp amber/cyan friction brake-spark shower on column stop (+ redline ring on Apex Scatter). */
  triggerReelStopSparks: (colIndex: number, isScatter?: boolean) => void;
  /** Roaring vertical electric-cyan + white-hot NOS rocket flame pillar blasting bottom-to-top. */
  triggerSlipstreamExpansion: (cols: number[]) => void;
  /** Radial anime/cyber warp speedlines + sonic boom nitro rings + molten spark storm. */
  triggerHyperSpeedBurst: (intensity?: number) => void;
  /** Molten drift sparks, shockwave rings, and curved flying Nitro Energy Orbs into the Tachometer. */
  triggerDriftWinShatter: (
    positions: Array<{ col: number; row: number }>,
    gearIndex?: number,
  ) => void;
  /** Twin pulsing cyan-magenta slipstream lock rails framing synchronized Tandem columns. */
  setTandemSyncCols: (cols: [number, number] | null) => void;
  /** Roaring redline flame rails teasing the 3rd Apex Gate Scatter. */
  setAnticipationCols: (cols: number[]) => void;
  clear: () => void;
}

export interface DriftVfxCanvasProps {
  cols?: number;
  rows?: number;
  gapX?: number;
  gapY?: number;
  paddingX?: number;
  paddingY?: number;
  className?: string;
  style?: CSSProperties;
}

interface DriftSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  size: number;
  color: string;
  age: number;
  life: number;
  streak: boolean;
}

interface DriftRing {
  x: number;
  y: number;
  rxStart: number;
  rxEnd: number;
  ryRatio: number;
  color: string;
  lineWidth: number;
  age: number;
  life: number;
  flashAlpha: number;
}

interface NitroOrb {
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  color: string;
  age: number;
  duration: number;
  trailX: Float32Array;
  trailY: Float32Array;
  trailCount: number;
}

interface SlipstreamPillarBlast {
  col: number;
  age: number;
  life: number;
}

interface SpeedLineBurst {
  angle: number;
  innerR: number;
  length: number;
  width: number;
  color: string;
  age: number;
  life: number;
}

const FLAME_ORANGE = '#FF4D1A';
const MAX_SPARKS = 520;
const DRIFT_COLORS = ['#00F0FF', FLAME_ORANGE, '#FFB830', '#E02BFF', '#39FF88', '#F2F6FF'];

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.slice(0, 6),
    16,
  );
  if (Number.isNaN(num)) return `rgba(242, 246, 255, ${alpha})`;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

/**
 * Same-hue zero-alpha radial glow sprite (zero dark edge rings on screen/lighter blend).
 */
function getGlow(cache: Map<string, HTMLCanvasElement>, color: string): HTMLCanvasElement {
  const existing = cache.get(color);
  if (existing) return existing;
  const size = 48;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = off.getContext('2d');
  if (c) {
    const h = size * 0.5;
    const g = c.createRadialGradient(h, h, 0, h, h, h);
    g.addColorStop(0, 'rgba(242, 246, 255, 0.96)');
    g.addColorStop(0.1, 'rgba(242, 246, 255, 0.85)');
    g.addColorStop(0.28, hexToRgba(color, 0.78));
    g.addColorStop(0.58, hexToRgba(color, 0.26));
    g.addColorStop(1, hexToRgba(color, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, size, size);
  }
  cache.set(color, off);
  return off;
}

/**
 * 60fps Additive Screen-Blended VFX Canvas mounted directly over the 5x4 Drift Reel Matrix.
 * Renders brake-stop friction sparks, vertical Slipstream NOS rocket pillars, molten drift
 * shatter bursts, flying Nitro Energy Orbs, Tandem Sync lock rails, and Redline anticipation.
 */
export const DriftVfxCanvas = forwardRef<DriftVfxHandle, DriftVfxCanvasProps>(
  function DriftVfxCanvas(
    {
      cols = 5,
      rows = 4,
      gapX = 0,
      gapY = 0,
      paddingX = 0,
      paddingY = 0,
      className,
      style,
    },
    ref,
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const layoutRef = useRef({ cols, rows, gapX, gapY, paddingX, paddingY });
    layoutRef.current = { cols, rows, gapX, gapY, paddingX, paddingY };

    const stRef = useRef<{
      width: number;
      height: number;
      dpr: number;
      sparks: DriftSpark[];
      rings: DriftRing[];
      orbs: NitroOrb[];
      pillars: SlipstreamPillarBlast[];
      speedLines: SpeedLineBurst[];
      tandemCols: [number, number] | null;
      anticipationCols: number[];
      spriteCache: Map<string, HTMLCanvasElement>;
      rafId: number | null;
      lastTime: number;
      clock: number;
      reducedMotion: boolean;
      ensureLoop: () => void;
      clearAll: () => void;
      cellRect: (col: number, row: number) => {
        x: number;
        y: number;
        cx: number;
        cy: number;
        w: number;
        h: number;
      };
    } | null>(null);

    if (!stRef.current) {
      stRef.current = {
        width: 400,
        height: 320,
        dpr: 1,
        sparks: [],
        rings: [],
        orbs: [],
        pillars: [],
        speedLines: [],
        tandemCols: null,
        anticipationCols: [],
        spriteCache: new Map(),
        rafId: null,
        lastTime: 0,
        clock: 0,
        reducedMotion: false,
        ensureLoop: () => undefined,
        clearAll: () => undefined,
        cellRect: () => ({ x: 0, y: 0, cx: 0, cy: 0, w: 72, h: 72 }),
      };
    }

    useImperativeHandle(
      ref,
      () => ({
        triggerReelStopSparks(colIndex: number, isScatter = false) {
          const st = stRef.current;
          if (!st) return;
          const { rows: rowCount } = layoutRef.current;
          const bot = st.cellRect(colIndex, rowCount - 1);
          const mid = st.cellRect(colIndex, Math.floor(rowCount / 2));
          const density = st.reducedMotion ? 0.45 : 1;

          // Friction brake-spark rooster tail shooting sideways & upward from column bottom
          const count = Math.round((isScatter ? 22 : 12) * density);
          for (let i = 0; i < count; i += 1) {
            if (st.sparks.length >= MAX_SPARKS) st.sparks.shift();
            const offset = rand(-bot.w * 0.44, bot.w * 0.44);
            st.sparks.push({
              x: bot.cx + offset,
              y: bot.y + bot.h - 3,
              vx: offset * rand(2.2, 4.0) + rand(-48, 48),
              vy: rand(-130, -40),
              gravity: 280,
              drag: 0.94,
              size: isScatter ? rand(2.2, 3.8) : rand(1.5, 2.7),
              color: isScatter
                ? i % 2 === 0
                  ? '#FF2A7A'
                  : '#FFB830'
                : i % 2 === 0
                  ? '#FF4D1A'
                  : '#00F0FF',
              age: 0,
              life: rand(0.24, 0.48),
              streak: true,
            });
          }

          if (isScatter) {
            st.rings.push({
              x: mid.cx,
              y: mid.cy,
              rxStart: 8,
              rxEnd: Math.max(mid.w, mid.h) * 1.15,
              ryRatio: 1,
              color: '#FF2A7A',
              lineWidth: 3.8,
              age: 0,
              life: 0.48,
              flashAlpha: 0.42,
            });
            st.rings.push({
              x: mid.cx,
              y: mid.cy,
              rxStart: 5,
              rxEnd: Math.max(mid.w, mid.h) * 0.8,
              ryRatio: 1,
              color: '#FFB830',
              lineWidth: 2.4,
              age: 0,
              life: 0.36,
              flashAlpha: 0.25,
            });
          }

          st.ensureLoop();
        },

        triggerSlipstreamExpansion(activeCols: number[]) {
          const st = stRef.current;
          if (!st || !activeCols || activeCols.length === 0) return;
          const { rows: rowCount } = layoutRef.current;
          const density = st.reducedMotion ? 0.45 : 1;

          for (const col of activeCols) {
            st.pillars.push({ col, age: 0, life: 0.78 });

            const bot = st.cellRect(col, rowCount - 1);
            const top = st.cellRect(col, 0);
            const colH = bot.y + bot.h - top.y;

            // Horizontal expanding cyan/gold shockwave rings at bottom, mid, and top of lane!
            for (const frac of [0.88, 0.5, 0.16]) {
              st.rings.push({
                x: top.cx,
                y: top.y + colH * frac,
                rxStart: top.w * 0.25,
                rxEnd: top.w * 1.45,
                ryRatio: 0.32,
                color: frac === 0.5 ? '#F2F6FF' : '#00F0FF',
                lineWidth: 3.4,
                age: 0,
                life: 0.48,
                flashAlpha: 0.36,
              });
            }

            // Upward high-velocity electric-cyan NOS rocket thruster sparks!
            const count = Math.round(36 * density);
            for (let i = 0; i < count; i += 1) {
              if (st.sparks.length >= MAX_SPARKS) st.sparks.shift();
              st.sparks.push({
                x: top.cx + rand(-top.w * 0.42, top.w * 0.42),
                y: bot.y + bot.h - rand(0, colH * 0.5),
                vx: rand(-55, 55),
                vy: rand(-480, -180),
                gravity: -60,
                drag: 0.96,
                size: rand(2.2, 4.2),
                color: i % 3 === 0 ? '#F2F6FF' : i % 3 === 1 ? '#00F0FF' : '#FFB830',
                age: 0,
                life: rand(0.35, 0.72),
                streak: true,
              });
            }
          }

          st.ensureLoop();
        },

        triggerDriftWinShatter(
          positions: Array<{ col: number; row: number }>,
          gearIndex = 0,
        ) {
          const st = stRef.current;
          if (!st || !positions || positions.length === 0) return;

          const density = st.reducedMotion ? 0.45 : 1;
          const boost = 1 + Math.min(5, gearIndex) * 0.14;
          const seen = new Set<string>();

          // Tachometer & Nitro Gauge target right above top-center of 5x4 grid
          const tachTargetX = st.width * 0.5;
          const tachTargetY = -12;

          for (const pos of positions) {
            const key = `${pos.col}:${pos.row}`;
            if (seen.has(key)) continue;
            seen.add(key);

            const cell = st.cellRect(pos.col, pos.row);
            const ringColor =
              gearIndex >= 4 ? '#FF4D1A' : gearIndex >= 2 ? '#FFB830' : '#00F0FF';

            st.rings.push({
              x: cell.cx,
              y: cell.cy,
              rxStart: 8,
              rxEnd: Math.max(cell.w, cell.h) * (0.86 * boost),
              ryRatio: 1,
              color: ringColor,
              lineWidth: 3.4,
              age: 0,
              life: 0.4,
              flashAlpha: 0.44,
            });

            // High-velocity molten drift sparks
            const count = Math.round(14 * density * Math.min(1.35, boost));
            for (let i = 0; i < count; i += 1) {
              if (st.sparks.length >= MAX_SPARKS) st.sparks.shift();
              const angle = (i / count) * Math.PI * 2 + rand(-0.24, 0.24);
              const spd = rand(95, 250) * boost;
              st.sparks.push({
                x: cell.cx + rand(-5, 5),
                y: cell.cy + rand(-5, 5),
                vx: Math.cos(angle) * spd,
                vy: Math.sin(angle) * spd - 26,
                gravity: 290,
                drag: 0.94,
                size: rand(1.8, 3.6),
                color: DRIFT_COLORS[(i + gearIndex) % DRIFT_COLORS.length],
                age: 0,
                life: rand(0.36, 0.68),
                streak: true,
              });
            }

            // Curved flying Nitro Energy Orb rocketing up to charge Tachometer & Nitro Gauge!
            const sideBias = cell.cx < st.width * 0.5 ? -1 : 1;
            const ctrlX =
              (cell.cx + tachTargetX) * 0.5 + sideBias * rand(36, 95) + rand(-20, 20);
            const ctrlY = Math.min(cell.cy, st.height * 0.42) - rand(22, 60);
            const trailX = new Float32Array(9);
            const trailY = new Float32Array(9);
            trailX[0] = cell.cx;
            trailY[0] = cell.cy;

            st.orbs.push({
              startX: cell.cx,
              startY: cell.cy,
              ctrlX,
              ctrlY,
              targetX: tachTargetX + rand(-34, 34),
              targetY: tachTargetY,
              x: cell.cx,
              y: cell.cy,
              color: gearIndex >= 3 ? FLAME_ORANGE : '#00F0FF',
              age: 0,
              duration: rand(0.42, 0.62),
              trailX,
              trailY,
              trailCount: 1,
            });
          }

          st.ensureLoop();
        },

        setTandemSyncCols(colsPair: [number, number] | null) {
          const st = stRef.current;
          if (!st) return;
          st.tandemCols = colsPair;
          if (colsPair) {
            st.ensureLoop();
          }
        },

        setAnticipationCols(activeCols: number[]) {
          const st = stRef.current;
          if (!st) return;
          st.anticipationCols = activeCols
            ? activeCols.filter((c) => Number.isInteger(c) && c >= 0)
            : [];
          if (st.anticipationCols.length > 0) {
            st.ensureLoop();
          }
        },

        triggerHyperSpeedBurst(intensity = 1) {
          const st = stRef.current;
          if (!st) return;
          const density = st.reducedMotion ? 0.45 : 1;
          const cx = st.width * 0.5;
          const cy = st.height * 0.5;
          const maxR = Math.hypot(cx, cy);

          // Radial hyper-drift warp speedlines
          const lineCount = Math.round(44 * intensity * density);
          for (let i = 0; i < lineCount; i += 1) {
            const angle = (i / Math.max(1, lineCount)) * Math.PI * 2 + rand(-0.06, 0.06);
            st.speedLines.push({
              angle,
              innerR: maxR * rand(0.28, 0.55),
              length: maxR * rand(0.35, 0.68),
              width: rand(1.4, 3.6),
              color: i % 3 === 0 ? FLAME_ORANGE : i % 3 === 1 ? '#00F0FF' : '#E02BFF',
              age: 0,
              life: rand(0.45, 0.85),
            });
          }

          // Twin sonic-boom nitro shockwaves
          st.rings.push(
            { x: cx, y: cy, rxStart: 14, rxEnd: maxR * 0.95, ryRatio: 0.72, color: '#00F0FF', lineWidth: 5, age: 0, life: 0.55, flashAlpha: 0.55 },
            { x: cx, y: cy, rxStart: 8, rxEnd: maxR * 0.78, ryRatio: 0.72, color: FLAME_ORANGE, lineWidth: 3.6, age: 0, life: 0.46, flashAlpha: 0.42 },
          );

          // Molten asphalt friction spark blast
          const sparkCount = Math.round(48 * intensity * density);
          for (let i = 0; i < sparkCount; i += 1) {
            if (st.sparks.length >= MAX_SPARKS) st.sparks.shift();
            const ang = rand(0, Math.PI * 2);
            const spd = rand(140, 380) * Math.max(0.85, intensity);
            st.sparks.push({
              x: cx + rand(-st.width * 0.2, st.width * 0.2),
              y: cy + rand(-st.height * 0.15, st.height * 0.15),
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 40,
              gravity: 230,
              drag: 0.94,
              size: rand(1.8, 3.8),
              color: DRIFT_COLORS[i % DRIFT_COLORS.length],
              age: 0,
              life: rand(0.42, 0.86),
              streak: true,
            });
          }

          st.ensureLoop();
        },

        clear() {
          stRef.current?.clearAll();
        },
      }),
      [],
    );

    useEffect(() => {
      const canvas = canvasRef.current;
      const st = stRef.current;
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

      st.cellRect = (col: number, row: number) => {
        const { cols: c, rows: r, gapX: gx, gapY: gy, paddingX: px, paddingY: py } =
          layoutRef.current;
        const usableW = Math.max(1, st.width - px * 2);
        const usableH = Math.max(1, st.height - py * 2);
        const cellW = (usableW - gx * Math.max(0, c - 1)) / Math.max(1, c);
        const cellH = (usableH - gy * Math.max(0, r - 1)) / Math.max(1, r);
        const x = px + col * (cellW + gx);
        const y = py + row * (cellH + gy);
        return { x, y, cx: x + cellW * 0.5, cy: y + cellH * 0.5, w: cellW, h: cellH };
      };

      const clearAll = () => {
        st.sparks.length = 0;
        st.rings.length = 0;
        st.orbs.length = 0;
        st.pillars.length = 0;
        st.speedLines.length = 0;
        st.tandemCols = null;
        st.anticipationCols = [];
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      };

      const frame = (timestamp: number) => {
        const dt =
          st.lastTime === 0
            ? 0.016
            : Math.min(0.05, Math.max(0.001, (timestamp - st.lastTime) / 1000));
        st.lastTime = timestamp;
        st.clock += dt;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
        ctx.globalCompositeOperation = 'lighter';

        const framePow = dt * 60;
        const { rows: rowCount } = layoutRef.current;

        // --- 1. Twin-Lane Tandem Sync Slipstream Lock Rails ---
        if (st.tandemCols) {
          const [colA, colB] = st.tandemCols;
          const leftTop = st.cellRect(Math.min(colA, colB), 0);
          const rightBot = st.cellRect(Math.max(colA, colB), rowCount - 1);
          const x0 = leftTop.x + 2;
          const x1 = rightBot.x + rightBot.w - 2;
          const y0 = leftTop.y + 2;
          const y1 = rightBot.y + rightBot.h - 2;
          const midX = (x0 + x1) * 0.5;
          const pulse = 0.68 + 0.32 * Math.sin(st.clock * 10);

          const wash = ctx.createLinearGradient(x0, y0, x1, y1);
          wash.addColorStop(0, `rgba(0, 240, 255, ${(0.16 * pulse).toFixed(3)})`);
          wash.addColorStop(0.5, `rgba(224, 43, 255, ${(0.1 * pulse).toFixed(3)})`);
          wash.addColorStop(1, `rgba(255, 42, 122, ${(0.16 * pulse).toFixed(3)})`);
          ctx.fillStyle = wash;
          ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

          // Left cyan rail + right magenta rail + dashed centerline pulse
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#00F0FF';
          ctx.globalAlpha = 0.85 * pulse;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x0, y1);
          ctx.stroke();

          ctx.strokeStyle = '#FF2A7A';
          ctx.beginPath();
          ctx.moveTo(x1, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();

          // Traveling chevron speed arrows down the shared twin-lane centerline
          const chevronSpacing = 44;
          const shift = (st.clock * 140) % chevronSpacing;
          ctx.strokeStyle = '#F2F6FF';
          ctx.lineWidth = 1.8;
          ctx.globalAlpha = 0.55 * pulse;
          for (let cy = y0 + shift; cy < y1 - 8; cy += chevronSpacing) {
            ctx.beginPath();
            ctx.moveTo(midX - 8, cy - 5);
            ctx.lineTo(midX, cy + 4);
            ctx.lineTo(midX + 8, cy - 5);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }

        // --- 2. Redline Scatter Anticipation Flame Rails ---
        if (st.anticipationCols.length > 0) {
          for (const colIdx of st.anticipationCols) {
            const top = st.cellRect(colIdx, 0);
            const bot = st.cellRect(colIdx, rowCount - 1);
            const lx = top.x + 2;
            const rx = top.x + top.w - 2;
            const ty = top.y + 2;
            const by = bot.y + bot.h - 2;
            const h = by - ty;
            const pulse = 0.72 + 0.28 * Math.sin(st.clock * 12);

            const wash = ctx.createLinearGradient(lx, ty, lx, by);
            wash.addColorStop(0, `rgba(255, 42, 122, ${(0.22 * pulse).toFixed(3)})`);
            wash.addColorStop(0.5, `rgba(255, 77, 26, ${(0.14 * pulse).toFixed(3)})`);
            wash.addColorStop(1, `rgba(255, 184, 48, ${(0.22 * pulse).toFixed(3)})`);
            ctx.fillStyle = wash;
            ctx.fillRect(lx, ty, rx - lx, h);

            for (const railX of [lx, rx]) {
              ctx.beginPath();
              for (let s = 0; s <= 12; s += 1) {
                const f = s / 12;
                const y = ty + h * f;
                const wave = Math.sin(f * 16 - st.clock * 24 + railX) * 2.2;
                if (s === 0) ctx.moveTo(railX + wave, y);
                else ctx.lineTo(railX + wave, y);
              }
              ctx.strokeStyle = '#FF4D1A';
              ctx.lineWidth = 4.6;
              ctx.globalAlpha = 0.56 * pulse;
              ctx.stroke();
              ctx.strokeStyle = '#FFB830';
              ctx.lineWidth = 2.0;
              ctx.globalAlpha = 0.88;
              ctx.stroke();
            }

            if (!st.reducedMotion && Math.random() < 0.65 && st.sparks.length < MAX_SPARKS - 10) {
              const rxPick = Math.random() < 0.5 ? lx : rx;
              st.sparks.push({
                x: rxPick + rand(-3, 3),
                y: rand(ty + h * 0.2, by),
                vx: rand(-26, 26),
                vy: rand(-170, -80),
                gravity: -40,
                drag: 0.97,
                size: rand(1.6, 2.8),
                color: Math.random() < 0.5 ? FLAME_ORANGE : '#FFB830',
                age: 0,
                life: rand(0.24, 0.46),
                streak: true,
              });
            }
          }
          ctx.globalAlpha = 1;
        }

        // --- 3. Vertical Slipstream NOS Rocket Flame Pillars ---
        for (let i = st.pillars.length - 1; i >= 0; i -= 1) {
          const p = st.pillars[i];
          p.age += dt;
          if (p.age >= p.life) {
            st.pillars.splice(i, 1);
            continue;
          }
          const t = p.age / p.life;
          // Blasts upward rapidly in first 24% of duration, then holds glowing plasma column & fades
          const rise = Math.min(1, t / 0.24);
          const alpha = t < 0.35 ? 1 : 1 - (t - 0.35) / 0.65;

          const top = st.cellRect(p.col, 0);
          const bot = st.cellRect(p.col, rowCount - 1);
          const fullH = bot.y + bot.h - top.y;
          const activeH = fullH * rise;
          const startY = bot.y + bot.h;
          const endY = startY - activeH;

          // Wide electric-cyan NOS jet flame body
          const grad = ctx.createLinearGradient(top.cx, startY, top.cx, endY);
          grad.addColorStop(0, `rgba(255, 184, 48, ${(0.85 * alpha).toFixed(3)})`);
          grad.addColorStop(0.2, `rgba(0, 240, 255, ${(0.82 * alpha).toFixed(3)})`);
          grad.addColorStop(0.75, `rgba(0, 240, 255, ${(0.48 * alpha).toFixed(3)})`);
          grad.addColorStop(1, `rgba(242, 246, 255, ${(0.9 * alpha).toFixed(3)})`);

          const beamW = top.w * (0.76 - t * 0.22);
          ctx.fillStyle = grad;
          ctx.fillRect(top.cx - beamW * 0.5, endY, beamW, activeH);

          // Razor white-hot rocket flame center spine
          const coreW = Math.max(4, beamW * 0.3);
          ctx.fillStyle = '#F2F6FF';
          ctx.globalAlpha = alpha * 0.88;
          ctx.fillRect(top.cx - coreW * 0.5, endY, coreW, activeH);

          // Thruster apex flare sprite at leading blast tip
          const tipSprite = getGlow(st.spriteCache, '#00F0FF');
          const tipR = top.w * 0.58 * alpha;
          ctx.globalAlpha = alpha * 0.92;
          ctx.drawImage(tipSprite, top.cx - tipR, endY - tipR * 0.6, tipR * 2, tipR * 1.2);
          ctx.globalAlpha = 1;
        }

        // --- 3b. Hyper-Drift Radial Warp Speedlines ---
        if (st.speedLines.length > 0) {
          const cx = st.width * 0.5;
          const cy = st.height * 0.5;
          ctx.lineCap = 'round';
          for (let i = st.speedLines.length - 1; i >= 0; i -= 1) {
            const sl = st.speedLines[i];
            sl.age += dt;
            if (sl.age >= sl.life) {
              st.speedLines.splice(i, 1);
              continue;
            }
            const t = sl.age / sl.life;
            const alpha = Math.sin(t * Math.PI) * 0.85;
            const shift = t * 90;
            const r0 = sl.innerR + shift;
            const r1 = r0 + sl.length * (0.6 + 0.4 * (1 - t));
            const cos = Math.cos(sl.angle);
            const sin = Math.sin(sl.angle);
            ctx.beginPath();
            ctx.moveTo(cx + cos * r0, cy + sin * r0);
            ctx.lineTo(cx + cos * r1, cy + sin * r1);
            ctx.strokeStyle = sl.color;
            ctx.lineWidth = sl.width * (1 - t * 0.4);
            ctx.globalAlpha = alpha;
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }

        // --- 4. Shockwave Rings (Circular & Horizontal NOS Ellipses) ---
        for (let i = st.rings.length - 1; i >= 0; i -= 1) {
          const ring = st.rings[i];
          ring.age += dt;
          if (ring.age >= ring.life) {
            st.rings.splice(i, 1);
            continue;
          }
          const t = ring.age / ring.life;
          const ease = 1 - Math.pow(1 - t, 3);
          const rx = ring.rxStart + (ring.rxEnd - ring.rxStart) * ease;
          const ry = rx * ring.ryRatio;
          const alpha = 1 - t;

          if (ring.flashAlpha > 0 && t < 0.6) {
            const sp = getGlow(st.spriteCache, ring.color);
            ctx.globalAlpha = (1 - t / 0.6) * ring.flashAlpha;
            ctx.drawImage(sp, ring.x - rx, ring.y - ry, rx * 2, ry * 2);
          }

          ctx.beginPath();
          ctx.ellipse(ring.x, ring.y, rx, ry, 0, 0, Math.PI * 2);
          ctx.strokeStyle = ring.color;
          ctx.lineWidth = Math.max(0.8, ring.lineWidth * alpha);
          ctx.globalAlpha = alpha * 0.9;
          ctx.stroke();
        }

        // --- 5. High-Velocity Molten Friction & Drift Sparks ---
        for (let i = st.sparks.length - 1; i >= 0; i -= 1) {
          const s = st.sparks[i];
          s.age += dt;
          if (s.age >= s.life) {
            st.sparks.splice(i, 1);
            continue;
          }
          const dragMul = Math.pow(s.drag, framePow);
          const prevX = s.x;
          const prevY = s.y;
          s.vx *= dragMul;
          s.vy = s.vy * dragMul + s.gravity * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;

          const alpha = 1 - Math.pow(s.age / s.life, 1.5);
          if (s.streak) {
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(s.x, s.y);
            ctx.strokeStyle = s.color;
            ctx.lineWidth = Math.max(1, s.size * 0.9);
            ctx.lineCap = 'round';
            ctx.globalAlpha = alpha * 0.92;
            ctx.stroke();
          }

          const sp = getGlow(st.spriteCache, s.color);
          const r = s.size * 2.0;
          ctx.globalAlpha = alpha * 0.85;
          ctx.drawImage(sp, s.x - r, s.y - r, r * 2, r * 2);
        }

        // --- 6. Flying Curved Nitro Energy Orbs Rocketing Into Tachometer ---
        for (let i = st.orbs.length - 1; i >= 0; i -= 1) {
          const orb = st.orbs[i];
          orb.age += dt;
          const t = Math.min(1, orb.age / orb.duration);
          const u = t < 0.25 ? t * 0.7 : 0.175 + Math.pow((t - 0.25) / 0.75, 1.55) * 0.825;
          const inv = 1 - u;

          orb.x = inv * inv * orb.startX + 2 * inv * u * orb.ctrlX + u * u * orb.targetX;
          orb.y = inv * inv * orb.startY + 2 * inv * u * orb.ctrlY + u * u * orb.targetY;

          for (let k = Math.min(orb.trailCount, orb.trailX.length - 1); k > 0; k -= 1) {
            orb.trailX[k] = orb.trailX[k - 1];
            orb.trailY[k] = orb.trailY[k - 1];
          }
          orb.trailX[0] = orb.x;
          orb.trailY[0] = orb.y;
          orb.trailCount = Math.min(orb.trailX.length, orb.trailCount + 1);

          if (orb.trailCount > 1) {
            ctx.lineCap = 'round';
            for (let k = 0; k < orb.trailCount - 1; k += 1) {
              const frac = 1 - k / orb.trailCount;
              ctx.beginPath();
              ctx.moveTo(orb.trailX[k], orb.trailY[k]);
              ctx.lineTo(orb.trailX[k + 1], orb.trailY[k + 1]);
              ctx.strokeStyle = k < 2 ? '#F2F6FF' : orb.color;
              ctx.lineWidth = Math.max(1.2, 4.6 * frac);
              ctx.globalAlpha = frac * 0.88;
              ctx.stroke();
            }
          }

          const sp = getGlow(st.spriteCache, orb.color);
          const r = 12 + Math.sin(t * Math.PI) * 4;
          ctx.globalAlpha = 0.96;
          ctx.drawImage(sp, orb.x - r, orb.y - r, r * 2, r * 2);

          if (t >= 1) {
            st.rings.push({
              x: orb.targetX,
              y: 4,
              rxStart: 4,
              rxEnd: 26,
              ryRatio: 1,
              color: orb.color,
              lineWidth: 2.4,
              age: 0,
              life: 0.22,
              flashAlpha: 0.42,
            });
            st.orbs.splice(i, 1);
          }
        }

        ctx.globalAlpha = 1;

        const hasWork =
          st.tandemCols !== null ||
          st.anticipationCols.length > 0 ||
          st.pillars.length > 0 ||
          st.speedLines.length > 0 ||
          st.sparks.length > 0 ||
          st.rings.length > 0 ||
          st.orbs.length > 0;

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
      st.clearAll = clearAll;

      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(() => resize());
        ro.observe(canvas);
      } else {
        window.addEventListener('resize', resize);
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
          zIndex: 9,
          ...style,
        }}
      />
    );
  },
);
