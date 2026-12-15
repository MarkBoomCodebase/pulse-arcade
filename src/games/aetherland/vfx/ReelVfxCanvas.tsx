import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type CSSProperties,
} from 'react';

export interface ReelVfxHandle {
  /** Subtle tactile spark puff when a column lands (plus gold ring burst on Scatter). */
  triggerReelStopImpact: (colIndex: number, isScatter?: boolean) => void;
  /** Explosive shockwaves, crystal shard burst, and flying curved Hype Energy Orbs. */
  triggerWinShatter: (
    positions: Array<{ col: number; row: number }>,
    cascadeStep?: number,
  ) => void;
  /** Top-down cyan/gold lightning bolts slamming onto Encore Wild cells + plasma rings. */
  triggerEncoreStrike: (wildPositions: Array<{ col: number; row: number }>) => void;
  /** Volumetric EDM Main Stage strobe laser sweep + prismatic shockwave + confetti burst. */
  triggerFestivalDropBurst: (intensity?: number) => void;
  /** Roaring animated plasma-flame edge aura along teasing Scatter columns. */
  setAnticipationCols: (cols: number[]) => void;
  clear: () => void;
}

export interface ReelVfxCanvasProps {
  cols?: number;
  rows?: number;
  gapX?: number;
  gapY?: number;
  paddingX?: number;
  paddingY?: number;
  className?: string;
  style?: CSSProperties;
}

interface ShardParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  size: number;
  rot: number;
  rotSpeed: number;
  color: string;
  age: number;
  life: number;
  kind: 'shard' | 'spark' | 'ember';
}

interface ShockwaveRing {
  x: number;
  y: number;
  startR: number;
  endR: number;
  color: string;
  lineWidth: number;
  age: number;
  life: number;
  flashAlpha: number;
}

interface EnergyOrb {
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

interface LightningBolt {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  color: string;
  age: number;
  life: number;
  seed: number;
  reseedTimer: number;
  points: Array<{ x: number; y: number }>;
  branches: Array<Array<{ x: number; y: number }>>;
}

interface LaserBeamCone {
  originX: number;
  angleStart: number;
  angleEnd: number;
  spreadRad: number;
  color: string;
  age: number;
  life: number;
}

const MAX_SHARDS = 520;
const SHATTER_COLORS = ['#FFB830', '#00F0FF', '#FF2A7A', '#FFE49E', '#7C5CFF', '#F2F6FF'];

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

function getOrCreateGlow(
  cache: Map<string, HTMLCanvasElement>,
  color: string,
): HTMLCanvasElement {
  const cached = cache.get(color);
  if (cached) return cached;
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
    g.addColorStop(0.58, hexToRgba(color, 0.28));
    g.addColorStop(1, hexToRgba(color, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, size, size);
  }
  cache.set(color, off);
  return off;
}

function buildBoltGeometry(
  sx: number,
  sy: number,
  ex: number,
  ey: number,
): { points: Array<{ x: number; y: number }>; branches: Array<Array<{ x: number; y: number }>> } {
  const segments = 10;
  const points: Array<{ x: number; y: number }> = [];
  const branches: Array<Array<{ x: number; y: number }>> = [];

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const jitter = i === 0 || i === segments ? 0 : Math.sin(t * Math.PI) * 20;
    const px = sx + (ex - sx) * t + rand(-jitter, jitter);
    const py = sy + (ey - sy) * t;
    points.push({ x: px, y: py });

    if (i >= 3 && i <= segments - 2 && Math.random() < 0.45) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      const b1x = px + dir * rand(12, 26);
      const b1y = py + rand(14, 28);
      const b2x = b1x + dir * rand(8, 18);
      const b2y = b1y + rand(10, 22);
      branches.push([
        { x: px, y: py },
        { x: b1x, y: b1y },
        { x: b2x, y: b2y },
      ]);
    }
  }
  return { points, branches };
}

/**
 * 60fps Additive Canvas VFX overlay mounted directly over the 5x3 Reel Matrix.
 * Renders reel landing puffs, Scatter rings, win shatter shockwaves + crystal shards,
 * flying curved Hype Energy Orbs, Encore Laser lightning bolts, and Anticipation plasma rails.
 */
export const ReelVfxCanvas = forwardRef<ReelVfxHandle, ReelVfxCanvasProps>(
  function ReelVfxCanvas(
    {
      cols = 5,
      rows = 3,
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
      shards: ShardParticle[];
      rings: ShockwaveRing[];
      orbs: EnergyOrb[];
      bolts: LightningBolt[];
      beams: LaserBeamCone[];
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
        height: 260,
        dpr: 1,
        shards: [],
        rings: [],
        orbs: [],
        bolts: [],
        beams: [],
        anticipationCols: [],
        spriteCache: new Map(),
        rafId: null,
        lastTime: 0,
        clock: 0,
        reducedMotion: false,
        ensureLoop: () => undefined,
        clearAll: () => undefined,
        cellRect: () => ({ x: 0, y: 0, cx: 0, cy: 0, w: 80, h: 80 }),
      };
    }

    useImperativeHandle(
      ref,
      () => ({
        triggerReelStopImpact(colIndex: number, isScatter = false) {
          const st = stRef.current;
          if (!st) return;
          const { rows: rowCount } = layoutRef.current;
          const bottomCell = st.cellRect(colIndex, rowCount - 1);
          const midCell = st.cellRect(colIndex, Math.floor(rowCount / 2));
          const density = st.reducedMotion ? 0.45 : 1;

          // Subtle ground-contact dust & gold/cyan spark puff along column base
          const puffCount = Math.round((isScatter ? 20 : 10) * density);
          for (let i = 0; i < puffCount; i += 1) {
            if (st.shards.length >= MAX_SHARDS) st.shards.shift();
            const spread = rand(-bottomCell.w * 0.44, bottomCell.w * 0.44);
            st.shards.push({
              x: bottomCell.cx + spread,
              y: bottomCell.y + bottomCell.h - 4,
              vx: spread * rand(1.6, 3.2) + rand(-35, 35),
              vy: rand(-115, -35),
              gravity: 240,
              drag: 0.94,
              size: isScatter ? rand(2.4, 4.2) : rand(1.6, 2.8),
              rot: rand(0, Math.PI * 2),
              rotSpeed: rand(-8, 8),
              color: isScatter
                ? i % 2 === 0
                  ? '#FFB830'
                  : '#FF2A7A'
                : i % 2 === 0
                  ? '#00F0FF'
                  : '#FFE49E',
              age: 0,
              life: rand(0.28, 0.52),
              kind: 'spark',
            });
          }

          if (isScatter) {
            // Golden-magenta Scatter ring shockwave right over the column!
            st.rings.push({
              x: midCell.cx,
              y: midCell.cy,
              startR: 10,
              endR: Math.max(midCell.w, midCell.h) * 1.15,
              color: '#FFB830',
              lineWidth: 4,
              age: 0,
              life: 0.52,
              flashAlpha: 0.55,
            });
            st.rings.push({
              x: midCell.cx,
              y: midCell.cy,
              startR: 6,
              endR: Math.max(midCell.w, midCell.h) * 0.8,
              color: '#FF2A7A',
              lineWidth: 2.5,
              age: 0,
              life: 0.42,
              flashAlpha: 0.3,
            });
          }

          st.ensureLoop();
        },

        triggerWinShatter(
          positions: Array<{ col: number; row: number }>,
          cascadeStep = 0,
        ) {
          const st = stRef.current;
          if (!st || !positions || positions.length === 0) return;

          const density = st.reducedMotion ? 0.45 : 1;
          const intensityBoost = 1 + Math.min(4, cascadeStep) * 0.16;
          const seen = new Set<string>();

          // Hype Meter target coordinates just above the top edge of the reel matrix
          const hypeTargetX = st.width * 0.52;
          const hypeTargetY = -10;

          for (const pos of positions) {
            const key = `${pos.col}:${pos.row}`;
            if (seen.has(key)) continue;
            seen.add(key);

            const cell = st.cellRect(pos.col, pos.row);
            const ringColor =
              cascadeStep >= 3 ? '#FF2A7A' : cascadeStep >= 1 ? '#FFB830' : '#00F0FF';

            // Expanding explosive shockwave ring + radial flash
            st.rings.push({
              x: cell.cx,
              y: cell.cy,
              startR: 8,
              endR: Math.max(cell.w, cell.h) * (0.85 * intensityBoost),
              color: ringColor,
              lineWidth: 3.6,
              age: 0,
              life: 0.42,
              flashAlpha: 0.62,
            });
            st.rings.push({
              x: cell.cx,
              y: cell.cy,
              startR: 4,
              endR: Math.max(cell.w, cell.h) * 0.58,
              color: '#F2F6FF',
              lineWidth: 2,
              age: 0,
              life: 0.28,
              flashAlpha: 0.35,
            });

            // Faceted crystal shard sparks bursting radially outward
            const shardCount = Math.round(16 * density * Math.min(1.4, intensityBoost));
            for (let i = 0; i < shardCount; i += 1) {
              if (st.shards.length >= MAX_SHARDS) st.shards.shift();
              const angle = (i / shardCount) * Math.PI * 2 + rand(-0.22, 0.22);
              const spd = rand(85, 240) * intensityBoost;
              st.shards.push({
                x: cell.cx + rand(-6, 6),
                y: cell.cy + rand(-6, 6),
                vx: Math.cos(angle) * spd,
                vy: Math.sin(angle) * spd - 24,
                gravity: 270,
                drag: 0.94,
                size: i % 3 === 0 ? rand(4.2, 6.8) : rand(2.2, 4.0),
                rot: rand(0, Math.PI * 2),
                rotSpeed: rand(-11, 11),
                color: SHATTER_COLORS[(i + cascadeStep) % SHATTER_COLORS.length],
                age: 0,
                life: rand(0.42, 0.78),
                kind: i % 3 === 0 ? 'shard' : 'spark',
              });
            }

            // Launch luminous curved Energy Orb streaking up to charge Hype Meter / Drop Multiplier!
            const orbCount = cascadeStep >= 2 ? 2 : 1;
            for (let o = 0; o < orbCount; o += 1) {
              const sideBias = cell.cx < st.width * 0.5 ? -1 : 1;
              const ctrlX =
                (cell.cx + hypeTargetX) * 0.5 + sideBias * rand(40, 110) + rand(-25, 25);
              const ctrlY = Math.min(cell.cy, st.height * 0.4) - rand(20, 65);
              const trailX = new Float32Array(9);
              const trailY = new Float32Array(9);
              trailX[0] = cell.cx;
              trailY[0] = cell.cy;

              st.orbs.push({
                startX: cell.cx,
                startY: cell.cy,
                ctrlX,
                ctrlY,
                targetX: hypeTargetX + rand(-36, 36),
                targetY: hypeTargetY,
                x: cell.cx,
                y: cell.cy,
                color: o === 0 ? '#00F0FF' : '#FFB830',
                age: -o * 0.06,
                duration: rand(0.48, 0.68),
                trailX,
                trailY,
                trailCount: 1,
              });
            }
          }

          st.ensureLoop();
        },

        triggerEncoreStrike(wildPositions: Array<{ col: number; row: number }>) {
          const st = stRef.current;
          if (!st || !wildPositions || wildPositions.length === 0) return;

          const density = st.reducedMotion ? 0.5 : 1;

          for (const pos of wildPositions) {
            const cell = st.cellRect(pos.col, pos.row);
            const startX = cell.cx + rand(-24, 24);
            const startY = -18;
            const geom = buildBoltGeometry(startX, startY, cell.cx, cell.cy);

            // Primary cyan bolt + secondary golden harmonic bolt
            st.bolts.push({
              startX,
              startY,
              endX: cell.cx,
              endY: cell.cy,
              color: '#00F0FF',
              age: 0,
              life: 0.52,
              seed: Math.random(),
              reseedTimer: 0,
              points: geom.points,
              branches: geom.branches,
            });

            const goldGeom = buildBoltGeometry(
              startX + rand(-12, 12),
              startY,
              cell.cx,
              cell.cy,
            );
            st.bolts.push({
              startX: startX + rand(-12, 12),
              startY,
              endX: cell.cx,
              endY: cell.cy,
              color: '#FFB830',
              age: 0,
              life: 0.42,
              seed: Math.random(),
              reseedTimer: 0,
              points: goldGeom.points,
              branches: goldGeom.branches,
            });

            // Double expanding cyan-gold plasma shockwaves on impact
            st.rings.push({
              x: cell.cx,
              y: cell.cy,
              startR: 8,
              endR: Math.max(cell.w, cell.h) * 1.25,
              color: '#00F0FF',
              lineWidth: 4.5,
              age: 0,
              life: 0.55,
              flashAlpha: 0.8,
            });
            st.rings.push({
              x: cell.cx,
              y: cell.cy,
              startR: 6,
              endR: Math.max(cell.w, cell.h) * 0.9,
              color: '#FFB830',
              lineWidth: 3,
              age: 0,
              life: 0.44,
              flashAlpha: 0.5,
            });

            // High-voltage electric arc sparks
            const count = Math.round(24 * density);
            for (let i = 0; i < count; i += 1) {
              if (st.shards.length >= MAX_SHARDS) st.shards.shift();
              const a = Math.random() * Math.PI * 2;
              const spd = rand(110, 290);
              st.shards.push({
                x: cell.cx,
                y: cell.cy,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                gravity: 190,
                drag: 0.93,
                size: rand(2.2, 4.4),
                rot: rand(0, 6.28),
                rotSpeed: rand(-12, 12),
                color: i % 3 === 0 ? '#FFB830' : i % 3 === 1 ? '#00F0FF' : '#F2F6FF',
                age: 0,
                life: rand(0.36, 0.72),
                kind: i % 4 === 0 ? 'shard' : 'spark',
              });
            }
          }

          // Volumetric stage strobe cones sweeping from top truss
          st.beams.push(
            { originX: st.width * 0.18, angleStart: 0.28, angleEnd: -0.18, spreadRad: 0.12, color: '#00F0FF', age: 0, life: 0.78 },
            { originX: st.width * 0.82, angleStart: -0.28, angleEnd: 0.18, spreadRad: 0.12, color: '#FFB830', age: 0, life: 0.78 },
          );

          st.ensureLoop();
        },

        triggerFestivalDropBurst(intensity = 1) {
          const st = stRef.current;
          if (!st) return;
          const density = st.reducedMotion ? 0.45 : 1;
          const cx = st.width * 0.5;
          const cy = st.height * 0.48;

          // Sweeping festival main-stage volumetric laser cones
          const beamPalette = ['#00F0FF', '#FFB830', '#FF2A7A', '#7C5CFF'];
          for (let b = 0; b < 4; b += 1) {
            const originX = st.width * (0.14 + b * 0.24);
            const dir = b % 2 === 0 ? 1 : -1;
            st.beams.push({
              originX,
              angleStart: dir * 0.42,
              angleEnd: -dir * 0.34,
              spreadRad: 0.11 + intensity * 0.03,
              color: beamPalette[b % beamPalette.length],
              age: 0,
              life: 1.05 + b * 0.08,
            });
          }

          // Triple prismatic shockwave rings
          st.rings.push(
            { x: cx, y: cy, startR: 12, endR: Math.max(st.width, st.height) * 0.72, color: '#FFB830', lineWidth: 5, age: 0, life: 0.65, flashAlpha: 0.6 },
            { x: cx, y: cy, startR: 8, endR: Math.max(st.width, st.height) * 0.56, color: '#00F0FF', lineWidth: 3.6, age: 0, life: 0.52, flashAlpha: 0.42 },
            { x: cx, y: cy, startR: 4, endR: Math.max(st.width, st.height) * 0.42, color: '#FF2A7A', lineWidth: 2.6, age: 0, life: 0.42, flashAlpha: 0.35 },
          );

          // Festival confetti & pyrotechnic spark burst
          const sparkTotal = Math.round(58 * intensity * density);
          for (let i = 0; i < sparkTotal; i += 1) {
            if (st.shards.length >= MAX_SHARDS) st.shards.shift();
            const ang = rand(0, Math.PI * 2);
            const spd = rand(120, 340) * Math.max(0.85, intensity);
            st.shards.push({
              x: cx + rand(-st.width * 0.22, st.width * 0.22),
              y: cy + rand(-st.height * 0.18, st.height * 0.18),
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 65,
              gravity: 250,
              drag: 0.945,
              size: i % 2 === 0 ? rand(3.6, 6.2) : rand(2.0, 3.8),
              rot: rand(0, Math.PI * 2),
              rotSpeed: rand(-12, 12),
              color: SHATTER_COLORS[i % SHATTER_COLORS.length],
              age: 0,
              life: rand(0.58, 1.12),
              kind: i % 2 === 0 ? 'shard' : 'spark',
            });
          }

          st.ensureLoop();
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
        st.shards.length = 0;
        st.rings.length = 0;
        st.orbs.length = 0;
        st.bolts.length = 0;
        st.beams.length = 0;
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

        // --- 1. Anticipation Teasing Column Plasma-Flame Rails ---
        if (st.anticipationCols.length > 0) {
          const { rows: rCount } = layoutRef.current;
          for (const colIdx of st.anticipationCols) {
            const topCell = st.cellRect(colIdx, 0);
            const botCell = st.cellRect(colIdx, rCount - 1);
            const leftX = topCell.x + 2;
            const rightX = topCell.x + topCell.w - 2;
            const topY = topCell.y + 2;
            const botY = botCell.y + botCell.h - 2;
            const colH = botY - topY;
            const pulse = 0.7 + 0.3 * Math.sin(st.clock * 11);

            // Soft shimmering plasma backdrop wash inside teasing column
            const wash = ctx.createLinearGradient(leftX, topY, leftX, botY);
            wash.addColorStop(0, `rgba(255, 42, 122, ${(0.22 * pulse).toFixed(3)})`);
            wash.addColorStop(0.5, `rgba(255, 184, 48, ${(0.14 * pulse).toFixed(3)})`);
            wash.addColorStop(1, `rgba(0, 240, 255, ${(0.24 * pulse).toFixed(3)})`);
            ctx.fillStyle = wash;
            ctx.fillRect(leftX, topY, rightX - leftX, colH);

            // Blazing vertical plasma-flame rails along both column edges
            for (const railX of [leftX, rightX]) {
              ctx.beginPath();
              const segs = 14;
              for (let s = 0; s <= segs; s += 1) {
                const f = s / segs;
                const y = topY + colH * f;
                const wave =
                  Math.sin(f * 14 - st.clock * 22 + railX) * 2.2 +
                  Math.cos(f * 23 + st.clock * 15) * 1.1;
                if (s === 0) ctx.moveTo(railX + wave, y);
                else ctx.lineTo(railX + wave, y);
              }
              ctx.strokeStyle = '#FF2A7A';
              ctx.lineWidth = 5.5;
              ctx.globalAlpha = 0.52 * pulse;
              ctx.stroke();

              ctx.strokeStyle = '#FFB830';
              ctx.lineWidth = 2.6;
              ctx.globalAlpha = 0.88;
              ctx.stroke();

              ctx.strokeStyle = '#F2F6FF';
              ctx.lineWidth = 1.1;
              ctx.globalAlpha = 0.9;
              ctx.stroke();
            }

            // Emit rising anticipation sparks along the teasing rails
            if (!st.reducedMotion && Math.random() < 0.72 && st.shards.length < MAX_SHARDS - 10) {
              const railX = Math.random() < 0.5 ? leftX : rightX;
              st.shards.push({
                x: railX + rand(-3, 3),
                y: rand(topY + colH * 0.25, botY),
                vx: rand(-26, 26),
                vy: rand(-150, -70),
                gravity: -40,
                drag: 0.97,
                size: rand(1.8, 3.2),
                rot: 0,
                rotSpeed: 0,
                color: Math.random() < 0.5 ? '#FFB830' : '#FF2A7A',
                age: 0,
                life: rand(0.28, 0.52),
                kind: 'ember',
              });
            }
          }
          ctx.globalAlpha = 1;
        }

        // --- 1b. Volumetric EDM Main Stage Laser Cones ---
        for (let i = st.beams.length - 1; i >= 0; i -= 1) {
          const beam = st.beams[i];
          beam.age += dt;
          if (beam.age >= beam.life) {
            st.beams.splice(i, 1);
            continue;
          }
          const t = beam.age / beam.life;
          const ease = 1 - Math.pow(1 - t, 2.2);
          const angle = beam.angleStart + (beam.angleEnd - beam.angleStart) * ease;
          const fade = Math.sin(Math.min(1, t) * Math.PI);
          const len = Math.hypot(st.width, st.height) * 1.15;
          const ox = beam.originX;
          const oy = -14;
          const leftA = Math.PI * 0.5 + angle - beam.spreadRad;
          const rightA = Math.PI * 0.5 + angle + beam.spreadRad;

          const grad = ctx.createLinearGradient(ox, oy, ox + Math.sin(angle) * len, oy + len);
          grad.addColorStop(0, hexToRgba(beam.color, 0.42 * fade));
          grad.addColorStop(0.55, hexToRgba(beam.color, 0.16 * fade));
          grad.addColorStop(1, hexToRgba(beam.color, 0));

          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox + Math.cos(leftA) * len, oy + Math.sin(leftA) * len);
          ctx.lineTo(ox + Math.cos(rightA) * len, oy + Math.sin(rightA) * len);
          ctx.closePath();
          ctx.fillStyle = grad;
          ctx.globalAlpha = 1;
          ctx.fill();
        }

        // --- 2. Shockwave Rings & Impact Flash Halos ---
        for (let i = st.rings.length - 1; i >= 0; i -= 1) {
          const ring = st.rings[i];
          ring.age += dt;
          if (ring.age >= ring.life) {
            st.rings.splice(i, 1);
            continue;
          }
          const t = ring.age / ring.life;
          const ease = 1 - Math.pow(1 - t, 3);
          const r = ring.startR + (ring.endR - ring.startR) * ease;
          const alpha = 1 - t;

          if (ring.flashAlpha > 0 && t < 0.65) {
            const sprite = getOrCreateGlow(st.spriteCache, ring.color);
            const fr = r * 1.1;
            ctx.globalAlpha = (1 - t / 0.65) * ring.flashAlpha;
            ctx.drawImage(sprite, ring.x - fr, ring.y - fr, fr * 2, fr * 2);
          }

          ctx.beginPath();
          ctx.arc(ring.x, ring.y, r, 0, Math.PI * 2);
          ctx.strokeStyle = ring.color;
          ctx.lineWidth = Math.max(0.8, ring.lineWidth * alpha);
          ctx.globalAlpha = alpha * 0.92;
          ctx.stroke();
        }

        // --- 3. Encore Laser Strike Lightning Bolts ---
        for (let i = st.bolts.length - 1; i >= 0; i -= 1) {
          const bolt = st.bolts[i];
          bolt.age += dt;
          bolt.reseedTimer += dt;
          if (bolt.age >= bolt.life) {
            st.bolts.splice(i, 1);
            continue;
          }
          // Re-jag lightning slightly every 65ms for live high-voltage energy
          if (bolt.reseedTimer >= 0.065) {
            bolt.reseedTimer = 0;
            const g = buildBoltGeometry(bolt.startX, bolt.startY, bolt.endX, bolt.endY);
            bolt.points = g.points;
            bolt.branches = g.branches;
          }

          const alpha = 1 - Math.pow(bolt.age / bolt.life, 1.3);
          const drawPoly = (pts: Array<{ x: number; y: number }>, width: number, color: string, a: number) => {
            if (pts.length < 2) return;
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let k = 1; k < pts.length; k += 1) {
              ctx.lineTo(pts[k].x, pts[k].y);
            }
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.globalAlpha = a;
            ctx.stroke();
          };

          drawPoly(bolt.points, 12, bolt.color, alpha * 0.34);
          drawPoly(bolt.points, 4.8, bolt.color, alpha * 0.9);
          drawPoly(bolt.points, 2.0, '#F2F6FF', alpha * 0.98);

          for (const br of bolt.branches) {
            drawPoly(br, 3.2, bolt.color, alpha * 0.55);
            drawPoly(br, 1.2, '#F2F6FF', alpha * 0.78);
          }

          // Impact plasma bloom right at Wild cell center
          const impactSprite = getOrCreateGlow(st.spriteCache, bolt.color);
          const impR = 32 * alpha + 14;
          ctx.globalAlpha = alpha * 0.85;
          ctx.drawImage(
            impactSprite,
            bolt.endX - impR,
            bolt.endY - impR,
            impR * 2,
            impR * 2,
          );
        }

        // --- 4. Faceted Crystal Shards & Sparks ---
        for (let i = st.shards.length - 1; i >= 0; i -= 1) {
          const p = st.shards[i];
          p.age += dt;
          if (p.age >= p.life) {
            st.shards.splice(i, 1);
            continue;
          }
          const dragMul = Math.pow(p.drag, framePow);
          p.vx *= dragMul;
          p.vy = p.vy * dragMul + p.gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.rotSpeed * dt;

          const alpha = 1 - Math.pow(p.age / p.life, 1.5);
          if (p.kind === 'shard') {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.globalAlpha = alpha * 0.95;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.moveTo(0, -p.size);
            ctx.lineTo(p.size * 0.58, 0);
            ctx.lineTo(0, p.size);
            ctx.lineTo(-p.size * 0.58, 0);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#F2F6FF';
            ctx.globalAlpha = alpha * 0.65;
            ctx.fillRect(-p.size * 0.2, -p.size * 0.45, p.size * 0.4, p.size * 0.4);
            ctx.restore();
          } else {
            const sp = getOrCreateGlow(st.spriteCache, p.color);
            const r = p.size * 2.5;
            ctx.globalAlpha = alpha * 0.92;
            ctx.drawImage(sp, p.x - r, p.y - r, r * 2, r * 2);
          }
        }

        // --- 5. Flying Curved Hype Energy Orbs ---
        for (let i = st.orbs.length - 1; i >= 0; i -= 1) {
          const orb = st.orbs[i];
          orb.age += dt;
          if (orb.age < 0) continue;

          const t = Math.min(1, orb.age / orb.duration);
          // Accelerating magnetic pull into the Hype Meter!
          const u = t < 0.3 ? t * 0.7 : 0.21 + Math.pow((t - 0.3) / 0.7, 1.55) * 0.79;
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

          // Luminous comet tail
          if (orb.trailCount > 1) {
            ctx.lineCap = 'round';
            for (let k = 0; k < orb.trailCount - 1; k += 1) {
              const frac = 1 - k / orb.trailCount;
              ctx.beginPath();
              ctx.moveTo(orb.trailX[k], orb.trailY[k]);
              ctx.lineTo(orb.trailX[k + 1], orb.trailY[k + 1]);
              ctx.strokeStyle = k < 2 ? '#F2F6FF' : orb.color;
              ctx.lineWidth = Math.max(1.2, 5.2 * frac);
              ctx.globalAlpha = frac * 0.85;
              ctx.stroke();
            }
          }

          // Blazing orb head
          const orbSprite = getOrCreateGlow(st.spriteCache, orb.color);
          const orbR = 14 + Math.sin(t * Math.PI) * 5;
          ctx.globalAlpha = 0.98;
          ctx.drawImage(orbSprite, orb.x - orbR, orb.y - orbR, orbR * 2, orbR * 2);

          if (t >= 1) {
            // Arrival splash ring at top Hype Meter boundary
            st.rings.push({
              x: orb.targetX,
              y: 4,
              startR: 4,
              endR: 28,
              color: orb.color,
              lineWidth: 2.5,
              age: 0,
              life: 0.24,
              flashAlpha: 0.55,
            });
            st.orbs.splice(i, 1);
          }
        }

        ctx.globalAlpha = 1;

        const hasWork =
          st.anticipationCols.length > 0 ||
          st.shards.length > 0 ||
          st.rings.length > 0 ||
          st.orbs.length > 0 ||
          st.bolts.length > 0 ||
          st.beams.length > 0;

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
