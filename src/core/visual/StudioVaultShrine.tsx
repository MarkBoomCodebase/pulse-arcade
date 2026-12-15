import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { Locale } from '../contracts';
import {
  getVisualFillStage,
  type SharedGuardianConfig,
  type SharedVaultSnapshot,
  type VisualFillStage,
} from '../guardianCollection';

export type StudioShrineThemeVariant =
  | 'dragon-temple'
  | 'solaris-altar'
  | 'cyber-koi-lotus'
  | 'aether-booth'
  | 'neon-drift-bay'
  | 'cosmic-vault-pod'
  | 'bangkok-shrine';

export interface StudioVaultShrineHandle {
  triggerDeposit: (guardianId: string, points?: number) => void;
  triggerEruption: (guardianId: string) => void;
}

export interface StudioVaultShrineProps {
  configs: readonly SharedGuardianConfig[];
  vaults: Readonly<Record<string, SharedVaultSnapshot>>;
  recentDeltas?: Readonly<Record<string, number>>;
  pulseNonce?: number;
  eruptingIds?: readonly string[];
  locale: Locale;
  themeVariant: StudioShrineThemeVariant;
  themeAccent?: string;
  onGuardianClick?: (guardianId: string) => void;
  className?: string;
}

interface TrimRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

interface LoadedSprite {
  img: HTMLImageElement;
  ready: boolean;
  trim: TrimRect | null;
}

interface ShrinePyramidSlot {
  /** Horizontal offset relative to vessel width (-0.48..+0.48). */
  nx: number;
  /** Upward offset relative to mound height above vessel mouth (-0.10..+0.96). */
  ny: number;
  /** Organic rotation tilt in radians. */
  rot: number;
  /** Progressive 3D depth scale (0.84 back row -> 1.06 front/apex). */
  scale: number;
  /** True for lower base rows drawn BEHIND the front 46% vessel lip slice. */
  behindFrontLip: boolean;
}

interface ShrineDropToken {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  bounces: number;
  rot: number;
  rotSpd: number;
  life: number;
  maxLife: number;
  size: number;
  spriteUrl?: string;
  rgb: [number, number, number];
}

interface ShrineEruptionToken {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  rot: number;
  rotSpd: number;
  spinPhase: number;
  life: number;
  maxLife: number;
  size: number;
  isSpark: boolean;
  spriteUrl?: string;
  rgb: [number, number, number];
}

interface ShrineSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rgb: [number, number, number];
}

interface ShrineSlotAnim {
  current: number;
  target: number;
  stage: VisualFillStage;
  visibleTarget: number;
  pieceVis: Float32Array;
  stretchX: number;
  stretchY: number;
  stretchVelX: number;
  stretchVelY: number;
  eruptingTimer: number;
  sparkAccum: number;
  twinkleAccum: number;
}

interface DeltaPopState {
  key: number;
  points: number;
}

/**
 * 28 physical 3D-layered sprite positions forming a sculpted pyramid mound:
 * - Index 0: Stage-0 gleaming seed token resting right at the vessel rim
 * - Indices 1..11 (behindFrontLip = true): Base & back-mid rows tucked physically INSIDE the sculpted vessel mouth
 * - Indices 12..23 (behindFrontLip = false): Rising upper mound & crown crest piling above the rim
 * - Indices 24..27 (behindFrontLip = false): Stage-4 OVERFLOW spillover pieces tumbling over the rim & front lip!
 */
const SHRINE_PYRAMID_SLOTS: readonly ShrinePyramidSlot[] = [
  // Slot 0: Stage-0 seed jewel resting cleanly right inside the vessel mouth
  { nx: 0.0, ny: 0.05, rot: 0.04, scale: 0.94, behindFrontLip: true },

  // Row 0: Base nestled physically INSIDE cauldron/urn mouth cavity (6 pieces, scale 0.84–0.90)
  { nx: -0.25, ny: 0.02, rot: -0.18, scale: 0.84, behindFrontLip: true },
  { nx: -0.16, ny: 0.06, rot: 0.12, scale: 0.86, behindFrontLip: true },
  { nx: -0.07, ny: 0.02, rot: -0.08, scale: 0.88, behindFrontLip: true },
  { nx: 0.07, ny: 0.03, rot: 0.09, scale: 0.88, behindFrontLip: true },
  { nx: 0.16, ny: 0.06, rot: -0.12, scale: 0.86, behindFrontLip: true },
  { nx: 0.25, ny: 0.02, rot: 0.18, scale: 0.84, behindFrontLip: true },

  // Row 1: Inner rising mid-back row peeking cleanly out of the mouth (5 pieces, scale 0.88–0.94)
  { nx: -0.22, ny: 0.22, rot: -0.14, scale: 0.88, behindFrontLip: true },
  { nx: -0.11, ny: 0.26, rot: 0.07, scale: 0.91, behindFrontLip: true },
  { nx: 0.0, ny: 0.24, rot: -0.04, scale: 0.94, behindFrontLip: true },
  { nx: 0.12, ny: 0.26, rot: 0.08, scale: 0.91, behindFrontLip: true },
  { nx: 0.22, ny: 0.21, rot: 0.15, scale: 0.88, behindFrontLip: true },

  // --- Front Sculpted Vessel Rim Lip Overlay renders RIGHT HERE ---

  // Row 2: Front-mid crest piling wide above the sculpted rim (5 pieces, scale 0.94–1.00)
  { nx: -0.25, ny: 0.3, rot: -0.14, scale: 0.94, behindFrontLip: false },
  { nx: -0.13, ny: 0.34, rot: 0.06, scale: 0.98, behindFrontLip: false },
  { nx: 0.01, ny: 0.32, rot: -0.03, scale: 1.0, behindFrontLip: false },
  { nx: 0.13, ny: 0.34, rot: 0.07, scale: 0.98, behindFrontLip: false },
  { nx: 0.25, ny: 0.29, rot: 0.15, scale: 0.94, behindFrontLip: false },

  // Row 3: Upper heaped mound (4 pieces, wide lush dome, scale 0.98–1.03)
  { nx: -0.18, ny: 0.5, rot: -0.11, scale: 0.98, behindFrontLip: false },
  { nx: -0.06, ny: 0.54, rot: 0.04, scale: 1.02, behindFrontLip: false },
  { nx: 0.07, ny: 0.53, rot: -0.05, scale: 1.02, behindFrontLip: false },
  { nx: 0.19, ny: 0.49, rot: 0.12, scale: 0.98, behindFrontLip: false },

  // Row 4: Crown apex dome (3 pieces — lush overflowing cap clearing guardian eyes!, scale 1.02–1.06)
  { nx: -0.1, ny: 0.68, rot: -0.07, scale: 1.02, behindFrontLip: false },
  { nx: 0.1, ny: 0.68, rot: 0.08, scale: 1.02, behindFrontLip: false },
  { nx: 0.0, ny: 0.76, rot: 0.02, scale: 1.06, behindFrontLip: false },

  // Row 5: Stage-4 OVERFLOW SPILLOVER pieces spilling over front lip & rim sides (4 pieces)
  { nx: -0.35, ny: 0.04, rot: -0.34, scale: 1.02, behindFrontLip: false },
  { nx: 0.35, ny: 0.04, rot: 0.34, scale: 1.02, behindFrontLip: false },
  { nx: -0.16, ny: -0.14, rot: -0.16, scale: 1.05, behindFrontLip: false },
  { nx: 0.16, ny: -0.13, rot: 0.17, scale: 1.06, behindFrontLip: false },
];

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean;
  const parsed = Number.parseInt(full, 16);
  if (!Number.isFinite(parsed)) return [255, 184, 48];
  return [(parsed >> 16) & 255, (parsed >> 8) & 255, parsed & 255];
}

/**
 * One-time offscreen alpha bounding-box trim so studio transparent PNGs fill
 * their exact intended visual scale and the bottom-46% vessel lip slices the
 * actual sculpted rim rather than transparent padding.
 */
function computeAlphaTrimRect(img: HTMLImageElement): TrimRect {
  const nw = Math.max(1, img.naturalWidth);
  const nh = Math.max(1, img.naturalHeight);
  const fallback: TrimRect = { sx: 0, sy: 0, sw: nw, sh: nh };
  if (typeof document === 'undefined') return fallback;

  try {
    const sampleSize = 96;
    const canvas = document.createElement('canvas');
    canvas.width = sampleSize;
    canvas.height = sampleSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return fallback;

    ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
    const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

    let minX = sampleSize;
    let minY = sampleSize;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < sampleSize; y += 1) {
      for (let x = 0; x < sampleSize; x += 1) {
        const a = data[(y * sampleSize + x) * 4 + 3];
        if (a > 18) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) return fallback;

    // Preserve a tiny 1-sample safety cushion around anti-aliased edges
    const padX = Math.max(0, minX - 1);
    const padY = Math.max(0, minY - 1);
    const endX = Math.min(sampleSize, maxX + 2);
    const endY = Math.min(sampleSize, maxY + 2);

    const sx = Math.floor((padX / sampleSize) * nw);
    const sy = Math.floor((padY / sampleSize) * nh);
    const sw = Math.max(1, Math.ceil(((endX - padX) / sampleSize) * nw));
    const sh = Math.max(1, Math.ceil(((endY - padY) / sampleSize) * nh));
    return {
      sx,
      sy,
      sw: Math.min(nw - sx, sw),
      sh: Math.min(nh - sy, sh),
    };
  } catch {
    return fallback;
  }
}

function computeShrineVisibleCount(
  current: number,
  target: number,
  stage: VisualFillStage,
): number {
  const total = SHRINE_PYRAMID_SLOTS.length; // 28
  // Stage 0 shows 1 gleaming seed treasure resting at the vessel rim!
  if (stage === 0 || current <= 0) return 1;
  if (stage >= 4) return total;
  const ratio = Math.max(0, Math.min(1, current / Math.max(1, target)));
  if (stage === 1) {
    return Math.min(9, Math.max(4, Math.round(4 + (ratio / 0.3) * 5)));
  }
  if (stage === 2) {
    return Math.min(16, Math.max(10, Math.round(10 + ((ratio - 0.3) / 0.3) * 6)));
  }
  return Math.min(23, Math.max(17, Math.round(17 + ((ratio - 0.6) / 0.25) * 6)));
}

function drawSpecularStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rgb: [number, number, number],
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const [r, g, b] = rgb;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
  halo.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
  halo.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, ${alpha * 0.72})`);
  halo.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  ctx.beginPath();
  ctx.moveTo(x, y - radius * 0.9);
  ctx.lineTo(x + radius * 0.13, y - radius * 0.13);
  ctx.lineTo(x + radius * 0.9, y);
  ctx.lineTo(x + radius * 0.13, y + radius * 0.13);
  ctx.lineTo(x, y + radius * 0.9);
  ctx.lineTo(x - radius * 0.13, y + radius * 0.13);
  ctx.lineTo(x - radius * 0.9, y);
  ctx.lineTo(x - radius * 0.13, y - radius * 0.13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSpritePiece(
  ctx: CanvasRenderingContext2D,
  sprite: LoadedSprite | undefined,
  x: number,
  y: number,
  drawSize: number,
  rot: number,
  scaleX: number,
  scaleY: number,
  withContactShadow: boolean,
): void {
  if (!sprite || !sprite.ready || !sprite.trim) return;
  const { img, trim } = sprite;
  const aspect = trim.sw / Math.max(1, trim.sh);
  const drawW = aspect >= 1 ? drawSize : drawSize * aspect;
  const drawH = aspect >= 1 ? drawSize / aspect : drawSize;

  ctx.save();
  ctx.translate(x, y);

  if (withContactShadow) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, drawH * 0.34, drawW * 0.44 * Math.abs(scaleX), drawH * 0.22 * scaleY, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(rot);
  ctx.scale(scaleX, scaleY);
  ctx.drawImage(
    img,
    trim.sx,
    trim.sy,
    trim.sw,
    trim.sh,
    -drawW * 0.5,
    -drawH * 0.5,
    drawW,
    drawH,
  );
  ctx.restore();
}

/**
 * AAA Custom Studio-Sprite Shrine (`StudioVaultShrine`) for PULSE ARCADE.
 *
 * Replaces generic 2D vector bowls with:
 * - Big Hero Guardian Portraits seamlessly vignette-masked into the shrine architecture
 * - Real 3D Transparent RGBA Studio Vessel PNGs + 28-Piece Layered Studio Token PNG Pyramids
 * - True 3D Front-Lip Overlay (bottom 46% vessel slice drawn over base rows so treasures
 *   sit physically INSIDE the sculpted cauldron/urn/brazier while upper rows overflow!)
 * - Stage-4 rotating sunbeams, tremor & star twinkles; Stage-5 real-PNG fountain eruption
 */
export const StudioVaultShrine = forwardRef<StudioVaultShrineHandle, StudioVaultShrineProps>(
  function StudioVaultShrine(
    {
      configs,
      vaults,
      recentDeltas,
      pulseNonce,
      eruptingIds,
      locale,
      themeVariant,
      themeAccent,
      onGuardianClick,
      className,
    },
    ref,
  ) {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [deltaPops, setDeltaPops] = useState<Record<string, DeltaPopState>>({});

    const configsRef = useRef(configs);
    configsRef.current = configs;

    const spriteCacheRef = useRef<Map<string, LoadedSprite>>(new Map());
    const slotsRef = useRef<Map<string, ShrineSlotAnim>>(new Map());
    const dropsRef = useRef<ShrineDropToken[]>([]);
    const eruptionsRef = useRef<ShrineEruptionToken[]>([]);
    const sparksRef = useRef<ShrineSpark[]>([]);
    const prevSnapshotRef = useRef<
      Map<string, { current: number; target: number; totalAwakenings: number }>
    >(new Map());
    const lastNonceRef = useRef<number | undefined>(pulseNonce);
    const prevEruptSetRef = useRef<Set<string>>(new Set());
    const sizeRef = useRef({ width: 420, height: 124 });

    const ensureSpriteLoaded = (url?: string): LoadedSprite | undefined => {
      if (!url || typeof Image === 'undefined') return undefined;
      const existing = spriteCacheRef.current.get(url);
      if (existing) return existing;

      const img = new Image();
      img.decoding = 'sync';
      const entry: LoadedSprite = { img, ready: false, trim: null };
      spriteCacheRef.current.set(url, entry);

      const markReady = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          entry.trim = computeAlphaTrimRect(img);
          entry.ready = true;
        }
      };

      img.onload = markReady;
      img.src = url;
      if (img.complete && img.naturalWidth > 0) {
        markReady();
      }
      return entry;
    };

    // Preload all studio vessel & token RGBA PNGs immediately
    useEffect(() => {
      for (const cfg of configs) {
        ensureSpriteLoaded(cfg.vesselSpriteSrc);
        ensureSpriteLoaded(cfg.tokenSpriteSrc);
      }
    }, [configs]);

    const getColumnGeometry = (slotIndex: number, totalSlots: number) => {
      const { width, height } = sizeRef.current;
      const colW = width / Math.max(1, totalSlots);
      const cx = colW * (slotIndex + 0.5);

      // Vessel base rests right above the engraved bottom nameplate so the Guardian's
      // heroic face & eyes shine 100% unobstructed in the upper half of the shrine!
      const nameplateReserve = height <= 120 ? 18 : 20;
      const vesselBottomY = height - nameplateReserve;
      const vesselTargetH = Math.max(42, Math.round(height * 0.43));
      const vesselMaxW = Math.max(58, colW * 0.8);
      const moundMaxH = Math.max(18, height * 0.185);

      return { cx, colW, vesselBottomY, vesselTargetH, vesselMaxW, moundMaxH };
    };

    const spawnDepositTokens = (guardianId: string, points = 1) => {
      const cfgs = configsRef.current;
      const idx = cfgs.findIndex((c) => c.id === guardianId);
      if (idx < 0) return;
      const cfg = cfgs[idx];
      const slot = slotsRef.current.get(guardianId);
      if (!slot) return;

      const intensity = points >= 2 ? 1.2 : 1.15;
      slot.stretchX = intensity;
      slot.stretchY = 2 - intensity;
      slot.stretchVelX = 0;
      slot.stretchVelY = 0;

      const { cx, vesselBottomY, vesselTargetH, vesselMaxW, moundMaxH } = getColumnGeometry(
        idx,
        cfgs.length,
      );
      const mouthY = vesselBottomY - vesselTargetH * 0.77;
      const fillFrac = Math.min(1, slot.visibleTarget / SHRINE_PYRAMID_SLOTS.length);
      const apexY = mouthY - fillFrac * moundMaxH * 0.72;
      const rgb = parseHexRgb(cfg.color);
      const count = points >= 2 ? 4 : 3;
      const tokenPx = Math.max(18, Math.min(27, vesselMaxW * 0.23));

      for (let i = 0; i < count; i += 1) {
        const startX = cx + (i - (count - 1) * 0.5) * (vesselMaxW * 0.22);
        dropsRef.current.push({
          x: startX,
          y: apexY - 26 - Math.random() * 14,
          vx: (Math.random() - 0.5) * 40,
          vy: -32 - Math.random() * 24,
          targetY: apexY + (Math.random() - 0.5) * 5,
          bounces: 0,
          rot: (Math.random() - 0.5) * 0.5,
          rotSpd: (Math.random() - 0.5) * 8,
          life: 0.62,
          maxLife: 0.62,
          size: tokenPx,
          spriteUrl: cfg.tokenSpriteSrc,
          rgb,
        });
      }

      for (let s = 0; s < 6; s += 1) {
        sparksRef.current.push({
          x: cx + (Math.random() - 0.5) * vesselMaxW * 0.75,
          y: apexY - Math.random() * 8,
          vx: (Math.random() - 0.5) * 44,
          vy: -(24 + Math.random() * 34),
          life: 0.52,
          maxLife: 0.52,
          size: 8 + Math.random() * 6,
          rgb,
        });
      }

      setDeltaPops((prev) => ({
        ...prev,
        [guardianId]: {
          key: Date.now() + Math.floor(Math.random() * 10000),
          points,
        },
      }));
    };

    const spawnEruptionFountain = (guardianId: string) => {
      const cfgs = configsRef.current;
      const idx = cfgs.findIndex((c) => c.id === guardianId);
      if (idx < 0) return;
      const cfg = cfgs[idx];
      const slot = slotsRef.current.get(guardianId);
      if (slot) {
        slot.eruptingTimer = 1.15;
        slot.stretchX = 1.24;
        slot.stretchY = 0.78;
        slot.stretchVelX = 0;
        slot.stretchVelY = 0;
      }

      const { cx, vesselBottomY, vesselTargetH, vesselMaxW, moundMaxH } = getColumnGeometry(
        idx,
        cfgs.length,
      );
      const mouthY = vesselBottomY - vesselTargetH * 0.77;
      const rgb = parseHexRgb(cfg.color);
      const basePx = Math.max(19, Math.min(28, vesselMaxW * 0.24));

      for (let i = 0; i < 26; i += 1) {
        const isSpark = i % 5 === 0;
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.65;
        const spd = 115 + Math.random() * 165;
        eruptionsRef.current.push({
          x: cx + (Math.random() - 0.5) * vesselMaxW * 0.52,
          y: mouthY - moundMaxH * (0.15 + Math.random() * 0.45),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          gravity: isSpark ? 110 : 340,
          rot: Math.random() * Math.PI * 2,
          rotSpd: (Math.random() - 0.5) * 10,
          spinPhase: Math.random() * Math.PI * 2,
          life: 0.78 + Math.random() * 0.46,
          maxLife: 1.24,
          size: isSpark ? 10 + Math.random() * 6 : basePx * (0.85 + Math.random() * 0.28),
          isSpark,
          spriteUrl: cfg.tokenSpriteSrc,
          rgb,
        });
      }
    };

    useImperativeHandle(ref, () => ({
      triggerDeposit: (guardianId: string, points = 1) => {
        spawnDepositTokens(guardianId, points);
      },
      triggerEruption: (guardianId: string) => {
        spawnEruptionFountain(guardianId);
      },
    }));

    // Synchronize vault snapshots, deltas & eruptions into physics state
    useEffect(() => {
      const eruptSet = new Set(eruptingIds ?? []);
      const nonceChanged =
        pulseNonce !== undefined && pulseNonce !== lastNonceRef.current;
      lastNonceRef.current = pulseNonce;

      for (const cfg of configs) {
        const snap = vaults[cfg.id];
        const current = snap?.current ?? 0;
        const target = snap?.target ?? cfg.target;
        const totalAwakenings = snap?.totalAwakenings ?? 0;
        const isErupting = eruptSet.has(cfg.id) || snap?.stage === 5;
        const stage = getVisualFillStage(current, target, isErupting);
        const visibleTarget = computeShrineVisibleCount(current, target, stage);

        let slot = slotsRef.current.get(cfg.id);
        const isFirstInit = !slot;
        if (!slot) {
          const pieceVis = new Float32Array(SHRINE_PYRAMID_SLOTS.length);
          for (let i = 0; i < visibleTarget; i += 1) pieceVis[i] = 1;
          slot = {
            current,
            target,
            stage,
            visibleTarget,
            pieceVis,
            stretchX: 1,
            stretchY: 1,
            stretchVelX: 0,
            stretchVelY: 0,
            eruptingTimer: 0,
            sparkAccum: 0,
            twinkleAccum: 0,
          };
          slotsRef.current.set(cfg.id, slot);
        } else {
          slot.current = current;
          slot.target = target;
          slot.stage = stage;
          slot.visibleTarget = visibleTarget;
        }

        const prev = prevSnapshotRef.current.get(cfg.id);
        const explicitDelta = recentDeltas?.[cfg.id] ?? 0;
        const wokeUp =
          (isErupting && !prevEruptSetRef.current.has(cfg.id)) ||
          (prev !== undefined && totalAwakenings > prev.totalAwakenings);

        if (!isFirstInit) {
          if (wokeUp) {
            spawnEruptionFountain(cfg.id);
            if (explicitDelta > 0) {
              setDeltaPops((p) => ({
                ...p,
                [cfg.id]: {
                  key: Date.now() + Math.floor(Math.random() * 10000),
                  points: explicitDelta,
                },
              }));
            }
          } else if (
            (nonceChanged && explicitDelta > 0) ||
            (prev !== undefined && current > prev.current && current - prev.current <= 4)
          ) {
            const pts =
              explicitDelta > 0 ? explicitDelta : Math.max(1, current - (prev?.current ?? 0));
            spawnDepositTokens(cfg.id, pts);
          }
        }

        prevSnapshotRef.current.set(cfg.id, { current, target, totalAwakenings });
      }

      prevEruptSetRef.current = eruptSet;
    }, [configs, eruptingIds, pulseNonce, recentDeltas, vaults]);

    // Single high-efficiency 60fps Canvas2D 3D PNG Sprite renderer
    useEffect(() => {
      if (typeof window === 'undefined') return;
      const host = hostRef.current;
      const canvas = canvasRef.current;
      if (!host || !canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let rafId = 0;
      let lastTime = performance.now();
      let elapsed = 0;

      const syncCanvasSize = () => {
        const rect = host.getBoundingClientRect();
        const w = Math.max(260, Math.round(rect.width || 420));
        const h = Math.max(96, Math.round(rect.height || 124));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        sizeRef.current = { width: w, height: h };
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      syncCanvasSize();
      const resizeObs =
        typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncCanvasSize) : null;
      resizeObs?.observe(host);

      const render = (now: number) => {
        rafId = window.requestAnimationFrame(render);
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
          lastTime = now;
          return;
        }

        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += dt;

        const { width, height } = sizeRef.current;
        ctx.clearRect(0, 0, width, height);

        const cfgs = configsRef.current;
        const count = Math.max(1, cfgs.length);

        for (let idx = 0; idx < cfgs.length; idx += 1) {
          const cfg = cfgs[idx];
          const slot = slotsRef.current.get(cfg.id);
          if (!slot) continue;

          if (slot.eruptingTimer > 0) {
            slot.eruptingTimer = Math.max(0, slot.eruptingTimer - dt);
          }

          // Squash-and-stretch spring physics
          const k = 225;
          const d = 14;
          slot.stretchVelX += (-k * (slot.stretchX - 1) - d * slot.stretchVelX) * dt;
          slot.stretchVelY += (-k * (slot.stretchY - 1) - d * slot.stretchVelY) * dt;
          slot.stretchX += slot.stretchVelX * dt;
          slot.stretchY += slot.stretchVelY * dt;

          // Smooth elastic reveal for each of the 28 layered token PNG slots
          for (let i = 0; i < SHRINE_PYRAMID_SLOTS.length; i += 1) {
            const targetVis = i < slot.visibleTarget ? 1 : 0;
            if (targetVis > slot.pieceVis[i]) {
              slot.pieceVis[i] = Math.min(1, slot.pieceVis[i] + dt * 5.8);
            } else if (targetVis < slot.pieceVis[i]) {
              slot.pieceVis[i] = Math.max(0, slot.pieceVis[i] - dt * 5.2);
            }
          }

          const { cx, vesselBottomY, vesselTargetH, vesselMaxW, moundMaxH } =
            getColumnGeometry(idx, count);
          const rgb = parseHexRgb(cfg.color);
          const [rCol, gCol, bCol] = rgb;
          const isOverflow = slot.stage === 4 || slot.eruptingTimer > 0;

          const vesselSprite = cfg.vesselSpriteSrc
            ? spriteCacheRef.current.get(cfg.vesselSpriteSrc)
            : undefined;
          const tokenSprite = cfg.tokenSpriteSrc
            ? spriteCacheRef.current.get(cfg.tokenSpriteSrc)
            : undefined;

          // Compute exact aspect-preserving vessel draw dimensions from trimmed RGBA bounds
          let vesselDrawW = vesselMaxW;
          let vesselDrawH = vesselTargetH;
          if (vesselSprite?.ready && vesselSprite.trim) {
            const vAspect = vesselSprite.trim.sw / Math.max(1, vesselSprite.trim.sh);
            vesselDrawH = vesselTargetH;
            vesselDrawW = vesselDrawH * vAspect;
            if (vesselDrawW > vesselMaxW) {
              vesselDrawW = vesselMaxW;
              vesselDrawH = vesselDrawW / Math.max(0.4, vAspect);
            }
          }
          const vesselTopY = vesselBottomY - vesselDrawH;
          const vesselLeftX = cx - vesselDrawW * 0.5;
          // Calibrated to the sculpted open mouth cavity of the 3D vessels (~23% down from top rim!)
          const mouthY = vesselTopY + vesselDrawH * 0.23;
          const tokenBasePx = Math.max(14, Math.min(21, vesselDrawW * 0.235));

          // 1. Subtle themed ambient shrine glow + Stage 4 rotating warm sunbeam rays
          const glowRadius = Math.max(vesselDrawW * 0.72, height * 0.48);
          const glowCenterY = mouthY - moundMaxH * 0.2;
          const glowAlpha =
            (slot.stage === 0 ? 0.16 : 0.2 + slot.stage * 0.085) +
            (isOverflow ? 0.1 * Math.sin(elapsed * 6.5 + idx) : 0);

          const aura = ctx.createRadialGradient(
            cx,
            glowCenterY,
            3,
            cx,
            glowCenterY,
            glowRadius,
          );
          aura.addColorStop(0, `rgba(${rCol}, ${gCol}, ${bCol}, ${Math.min(0.62, glowAlpha)})`);
          aura.addColorStop(0.55, `rgba(${rCol}, ${gCol}, ${bCol}, ${glowAlpha * 0.3})`);
          aura.addColorStop(1, `rgba(${rCol}, ${gCol}, ${bCol}, 0)`);
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(cx, glowCenterY, glowRadius, 0, Math.PI * 2);
          ctx.fill();

          if (slot.stage >= 3 || slot.eruptingTimer > 0) {
            const rayAlpha =
              (slot.eruptingTimer > 0 ? 0.28 : slot.stage === 4 ? 0.2 : 0.08) *
              (0.76 + 0.24 * Math.sin(elapsed * 5.8 + idx * 1.4));
            const rotDrift = reducedMotion ? 0 : Math.sin(elapsed * 0.9 + idx) * 0.14;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const rayLen = Math.max(moundMaxH * 1.9, height * 0.65);
            const angles = [-0.62, -0.32, 0, 0.32, 0.62];
            for (const baseAng of angles) {
              const a = baseAng + rotDrift;
              const tx = cx + Math.sin(a) * rayLen;
              const ty = mouthY - Math.cos(a) * rayLen;
              const rg = ctx.createLinearGradient(cx, mouthY, tx, ty);
              rg.addColorStop(0, `rgba(${rCol}, ${gCol}, ${bCol}, ${rayAlpha})`);
              rg.addColorStop(1, `rgba(${rCol}, ${gCol}, ${bCol}, 0)`);
              ctx.fillStyle = rg;
              ctx.beginPath();
              ctx.moveTo(cx - 3.5, mouthY);
              ctx.lineTo(cx + 3.5, mouthY);
              ctx.lineTo(tx + 12, ty);
              ctx.lineTo(tx - 12, ty);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          }

          // Ambient rising sparks & specular twinkles on growing / overflowing mounds
          if (slot.stage >= 2 && !reducedMotion) {
            slot.sparkAccum += dt;
            const sparkEvery = isOverflow ? 0.19 : slot.stage === 3 ? 0.42 : 0.85;
            if (slot.sparkAccum >= sparkEvery && sparksRef.current.length < 44) {
              slot.sparkAccum = 0;
              const fillFrac = Math.min(1, slot.visibleTarget / SHRINE_PYRAMID_SLOTS.length);
              sparksRef.current.push({
                x: cx + (Math.random() - 0.5) * vesselDrawW * 0.82,
                y: mouthY - Math.random() * fillFrac * moundMaxH,
                vx: (Math.random() - 0.5) * 16,
                vy: -(18 + Math.random() * 26),
                life: 0.68,
                maxLife: 0.68,
                size: isOverflow ? 8 + Math.random() * 5 : 5.5 + Math.random() * 3.5,
                rgb,
              });
            }
          }

          // Apply grounded vessel pivot transform (squash-and-stretch + Stage-4 overflowing tremor)
          const tremorX =
            isOverflow && !reducedMotion
              ? Math.sin(elapsed * 33 + idx * 1.9) * (slot.eruptingTimer > 0 ? 2.2 : 1.05)
              : 0;
          const tremorY =
            isOverflow && !reducedMotion
              ? Math.cos(elapsed * 27 + idx) * (slot.eruptingTimer > 0 ? 1.5 : 0.72)
              : 0;

          ctx.save();
          ctx.translate(cx + tremorX, vesselBottomY + tremorY);
          ctx.scale(slot.stretchX, slot.stretchY);
          ctx.translate(-cx, -vesselBottomY);

          // Grounded ambient shadow ellipse beneath the sculpted vessel pedestal
          ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
          ctx.beginPath();
          ctx.ellipse(
            cx,
            vesselBottomY - 2,
            vesselDrawW * 0.46,
            Math.max(4, vesselDrawH * 0.1),
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();

          // 2. LAYER A — Full Sculpted Vessel PNG (back interior wall + handles + base)
          if (vesselSprite?.ready && vesselSprite.trim) {
            const { img, trim } = vesselSprite;
            ctx.drawImage(
              img,
              trim.sx,
              trim.sy,
              trim.sw,
              trim.sh,
              vesselLeftX,
              vesselTopY,
              vesselDrawW,
              vesselDrawH,
            );
          }

          // 3. LAYER B — Lower Base & Inner Mound Rows (physically INSIDE vessel mouth!)
          for (let i = 0; i < SHRINE_PYRAMID_SLOTS.length; i += 1) {
            const pSpec = SHRINE_PYRAMID_SLOTS[i];
            if (!pSpec.behindFrontLip) continue;
            const vis = slot.pieceVis[i];
            if (vis <= 0.02) continue;

            const pop = vis < 1 ? vis + Math.sin(vis * Math.PI) * 0.22 : 1;
            const px = cx + pSpec.nx * vesselDrawW;
            const py = mouthY - pSpec.ny * moundMaxH;
            drawSpritePiece(
              ctx,
              tokenSprite,
              px,
              py,
              tokenBasePx * pSpec.scale,
              pSpec.rot,
              pop,
              pop,
              true,
            );
          }

          // 4. LAYER C — Front 72% Sculpted Vessel Lip & Body Overlay ("INSIDE THE CAULDRON" 3D depth trick!)
          if (vesselSprite?.ready && vesselSprite.trim) {
            const { img, trim } = vesselSprite;
            const lipRatio = 0.72;
            const cutTop = Math.round(trim.sh * (1 - lipRatio));
            const sy = trim.sy + cutTop;
            const sh = Math.max(1, trim.sh - cutTop);
            const dy = vesselTopY + vesselDrawH * (1 - lipRatio);
            const dh = vesselDrawH * lipRatio;
            ctx.drawImage(img, trim.sx, sy, trim.sw, sh, vesselLeftX, dy, vesselDrawW, dh);
          }

          // 5. LAYER D — Rising Upper Mound Pyramid + Stage-4 Overflow Rim Spillover Pieces!
          for (let i = 0; i < SHRINE_PYRAMID_SLOTS.length; i += 1) {
            const pSpec = SHRINE_PYRAMID_SLOTS[i];
            if (pSpec.behindFrontLip) continue;
            const vis = slot.pieceVis[i];
            if (vis <= 0.02) continue;

            const pop = vis < 1 ? vis + Math.sin(vis * Math.PI) * 0.24 : 1;
            const px = cx + pSpec.nx * vesselDrawW;
            const py = mouthY - pSpec.ny * moundMaxH;
            drawSpritePiece(
              ctx,
              tokenSprite,
              px,
              py,
              tokenBasePx * pSpec.scale,
              pSpec.rot,
              pop,
              pop,
              true,
            );
          }

          // Specular twinkle glints gleaming directly on top of heaped / Stage-4 treasure
          if (slot.stage >= 3 && !reducedMotion) {
            const twinkleCount = isOverflow ? 3 : 1;
            for (let t = 0; t < twinkleCount; t += 1) {
              const phase = (elapsed * 1.9 + idx * 1.3 + t * 0.9) % 1;
              const env = Math.sin(phase * Math.PI);
              if (env > 0.15) {
                const slotIdx = Math.min(
                  slot.visibleTarget - 1,
                  14 + ((t * 5 + idx * 3) % Math.max(1, slot.visibleTarget - 14)),
                );
                const targetSlot = SHRINE_PYRAMID_SLOTS[Math.max(0, slotIdx)];
                const gx = cx + targetSlot.nx * vesselDrawW;
                const gy = mouthY - targetSlot.ny * moundMaxH - 2;
                drawSpecularStar(ctx, gx, gy, isOverflow ? 11 : 8, rgb, env * 0.92);
              }
            }
          }

          ctx.restore();
        }

        // 6. Bouncing Real-PNG Deposit Tokens
        for (let i = dropsRef.current.length - 1; i >= 0; i -= 1) {
          const d = dropsRef.current[i];
          d.life -= dt;
          if (d.life <= 0) {
            dropsRef.current.splice(i, 1);
            continue;
          }
          d.vy += 420 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          if (d.y >= d.targetY) {
            d.y = d.targetY;
            if (d.bounces < 2) {
              d.vy = -Math.abs(d.vy) * 0.45;
              d.vx *= 0.65;
              d.bounces += 1;
            } else {
              d.vy = 0;
              d.vx *= 0.8;
            }
          }
          d.rot += d.rotSpd * dt;
          const alpha = Math.min(1, (d.life / d.maxLife) * 2.2);
          const spr = d.spriteUrl ? spriteCacheRef.current.get(d.spriteUrl) : undefined;
          ctx.save();
          ctx.globalAlpha = alpha;
          drawSpritePiece(ctx, spr, d.x, d.y, d.size, d.rot, 1, 1, false);
          ctx.restore();
        }

        // 7. Stage-5 Explosive Fountain of 26 Spinning Real-PNG Tokens!
        for (let i = eruptionsRef.current.length - 1; i >= 0; i -= 1) {
          const e = eruptionsRef.current[i];
          e.life -= dt;
          if (e.life <= 0) {
            eruptionsRef.current.splice(i, 1);
            continue;
          }
          e.vy += e.gravity * dt;
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.rot += e.rotSpd * dt;
          const ratio = e.life / e.maxLife;
          const alpha = Math.min(1, ratio * 2.2);
          if (e.isSpark) {
            drawSpecularStar(ctx, e.x, e.y, e.size * (0.45 + 0.55 * ratio), e.rgb, alpha);
          } else {
            const spr = e.spriteUrl ? spriteCacheRef.current.get(e.spriteUrl) : undefined;
            const flip = 0.3 + 0.7 * Math.abs(Math.cos(elapsed * 14 + e.spinPhase));
            ctx.save();
            ctx.globalAlpha = alpha;
            drawSpritePiece(ctx, spr, e.x, e.y, e.size, e.rot, flip, 1, false);
            ctx.restore();
          }
        }

        // 8. Rising Ambient Ember & Starlight Sparks
        for (let i = sparksRef.current.length - 1; i >= 0; i -= 1) {
          const s = sparksRef.current[i];
          s.life -= dt;
          if (s.life <= 0) {
            sparksRef.current.splice(i, 1);
            continue;
          }
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          const ratio = s.life / s.maxLife;
          drawSpecularStar(
            ctx,
            s.x,
            s.y,
            s.size * (0.45 + 0.55 * ratio),
            s.rgb,
            Math.sin(ratio * Math.PI),
          );
        }
      };

      rafId = window.requestAnimationFrame(render);
      return () => {
        window.cancelAnimationFrame(rafId);
        resizeObs?.disconnect();
      };
    }, []);

    const isTh = locale === 'th';
    const readyLabel = isTh ? 'พร้อมแตก!' : 'READY!';

    return (
      <section
        ref={hostRef}
        className={`svs-shrine svs-theme--${themeVariant}${className ? ` ${className}` : ''}`}
        style={
          themeAccent
            ? ({ '--svs-accent': themeAccent } as CSSProperties)
            : undefined
        }
        aria-label={isTh ? 'ศาลเทพผู้พิทักษ์และคลังสมบัติ' : 'Guardian Shrine Treasure Vaults'}
      >
        {/* Layer 1: Big Heroic Guardian Portraits emerging dramatically behind the vessels */}
        <div className="svs-portraits-grid" aria-hidden="true">
          {configs.map((cfg, index) => {
            const snap = vaults[cfg.id];
            const current = snap?.current ?? 0;
            const target = snap?.target ?? cfg.target;
            const isErupting = Boolean(eruptingIds?.includes(cfg.id) || snap?.stage === 5);
            const stage = getVisualFillStage(current, target, isErupting);
            const isNearFull = stage === 4 || Boolean(snap?.isNearFull);

            return (
              <div
                key={cfg.id}
                className={`svs-hero-niche${isNearFull ? ' is-near-full' : ''}${
                  isErupting ? ' is-erupting' : ''
                }`}
                style={
                  {
                    '--svs-color': cfg.color,
                    '--svs-bright': cfg.brightColor,
                    '--svs-bg': cfg.accentBg,
                    '--svs-delay': `${index * 0.85}s`,
                  } as CSSProperties
                }
              >
                {cfg.portraitSrc && (
                  <img
                    src={cfg.portraitSrc}
                    alt=""
                    className="svs-hero-portrait"
                    loading="eager"
                    decoding="sync"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Layer 2: Carved Architectural Shrine Pillars separating the 3 niches */}
        <div className="svs-pillars" aria-hidden="true">
          <span className="svs-pillar svs-pillar--1" />
          <span className="svs-pillar svs-pillar--2" />
        </div>

        {/* Layer 3: 60fps True 3D Layered PNG Sprite Canvas (Vessels + 28-Piece Pyramids + Front Lip) */}
        <canvas ref={canvasRef} className="svs-canvas" aria-hidden="true" />

        {/* Layer 4: Engraved Top Name Banners + Bottom Nameplate Counter Plaques */}
        <div className="svs-ui-grid">
          {configs.map((cfg) => {
            const snap = vaults[cfg.id];
            const current = snap?.current ?? 0;
            const target = snap?.target ?? cfg.target;
            const isErupting = Boolean(eruptingIds?.includes(cfg.id) || snap?.stage === 5);
            const stage = getVisualFillStage(current, target, isErupting);
            const isNearFull = stage === 4 || Boolean(snap?.isNearFull);
            const pop = deltaPops[cfg.id];
            const name = isTh ? cfg.nameTh : cfg.nameEn;

            const inner = (
              <>
                {pop && (
                  <span key={pop.key} className="svs-delta-pop" aria-hidden="true">
                    +{pop.points}
                  </span>
                )}

                <div className="svs-top-banner">
                  <span className="svs-guardian-name">{name}</span>
                </div>

                <div className="svs-bottom-plaque">
                  {isNearFull && !isErupting && (
                    <span className="svs-ready-tag">{readyLabel}</span>
                  )}
                  <span className="svs-counter-pill" data-vault-count={cfg.id}>
                    <span className="svs-counter-glyph" aria-hidden="true">
                      {cfg.shapeGlyph}
                    </span>
                    <span>
                      {current}/{target}
                    </span>
                  </span>
                </div>
              </>
            );

            const cellStyle = {
              '--svs-color': cfg.color,
              '--svs-bright': cfg.brightColor,
            } as CSSProperties;

            const cellClass = `svs-ui-cell${isNearFull ? ' is-near-full' : ''}${
              isErupting ? ' is-erupting' : ''
            }`;

            if (onGuardianClick) {
              return (
                <button
                  key={cfg.id}
                  type="button"
                  data-vault-guardian={cfg.id}
                  data-vault-stage={stage}
                  className={`${cellClass} svs-ui-cell--interactive`}
                  style={cellStyle}
                  onClick={() => onGuardianClick(cfg.id)}
                >
                  {inner}
                </button>
              );
            }

            return (
              <div
                key={cfg.id}
                data-vault-guardian={cfg.id}
                data-vault-stage={stage}
                className={cellClass}
                style={cellStyle}
              >
                {inner}
              </div>
            );
          })}
        </div>
      </section>
    );
  },
);
