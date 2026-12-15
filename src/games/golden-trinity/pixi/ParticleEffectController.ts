import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { GuardianId } from '../types';
import {
  GUARDIAN_HEX_COLOR,
  TRINITY_COLORS,
  createJadeLotusPetalTexture,
  createRubyFlameShardTexture,
  createStarSparkTexture,
  createTrinityCoinTexture,
  createTrinityGlowTexture,
} from './TrinityShaders';

export interface CollectionTrailOptions {
  /** Horizontal offset for quadratic Bezier control point (auto-curved if omitted). */
  curveBiasX?: number;
  /** Vertical lift offset for quadratic Bezier control point (auto-curved if omitted). */
  curveLiftY?: number;
  /** Emphasized visual trail for 2-point super-emblem collection symbols. */
  isDouble?: boolean;
}

interface PooledParticle {
  sprite: Sprite;
  active: boolean;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  life: number;
  maxLife: number;
  baseScale: number;
  rotSpeed: number;
  spinCoin: boolean;
  flutter: boolean;
  swayPhase: number;
  swayAmp: number;
}

interface BezierTrail {
  fromX: number;
  fromY: number;
  ctrlX: number;
  ctrlY: number;
  toX: number;
  toY: number;
  color: number;
  elapsed: number;
  durationSec: number;
  isDouble: boolean;
  headGlow: Sprite;
  headStar: Sprite;
  history: Array<{ x: number; y: number }>;
  sparkAccum: number;
  onArrive?: () => void;
  done: boolean;
}

const MAX_POOL_SIZE = 340;
const TRAIL_HISTORY_POINTS = 10;

function pickGlowTexture(
  color: number,
  goldTex: Texture,
  jadeTex: Texture,
  crimsonTex: Texture,
  whiteTex: Texture,
): Texture {
  if (color === TRINITY_COLORS.jade || color === 0x10e8a0) return jadeTex;
  if (color === TRINITY_COLORS.crimson || color === 0xff2a55) return crimsonTex;
  if (color === TRINITY_COLORS.gold || color === 0xffb830) return goldTex;
  return whiteTex;
}

/**
 * Pooled GPU particle & Smooth Quadratic Bezier Light Trail controller for
 * GOLDEN TRINITY FORTUNE (PixiJS v8).
 */
export class ParticleEffectController {
  public readonly container = new Container();

  private readonly trailGfx = new Graphics();
  private readonly spriteLayer = new Container();
  private readonly pool: PooledParticle[] = [];
  private readonly activeTrails: BezierTrail[] = [];

  private readonly glowGold: Texture;
  private readonly glowJade: Texture;
  private readonly glowCrimson: Texture;
  private readonly glowWhite: Texture;
  private readonly starGold: Texture;
  private readonly starJade: Texture;
  private readonly starCrimson: Texture;
  private readonly coinTex: Texture;
  private readonly jadePetalTex: Texture;
  private readonly rubyShardTex: Texture;

  private elapsed = 0;
  private disposed = false;

  constructor(initialPoolSize = 120) {
    this.glowGold = createTrinityGlowTexture(TRINITY_COLORS.gold, 64);
    this.glowJade = createTrinityGlowTexture(TRINITY_COLORS.jade, 64);
    this.glowCrimson = createTrinityGlowTexture(TRINITY_COLORS.crimson, 64);
    this.glowWhite = createTrinityGlowTexture(TRINITY_COLORS.ivory, 64);
    this.starGold = createStarSparkTexture(TRINITY_COLORS.gold, 64);
    this.starJade = createStarSparkTexture(TRINITY_COLORS.jade, 64);
    this.starCrimson = createStarSparkTexture(TRINITY_COLORS.crimson, 64);
    this.coinTex = createTrinityCoinTexture(64);
    this.jadePetalTex = createJadeLotusPetalTexture(TRINITY_COLORS.jade, 56);
    this.rubyShardTex = createRubyFlameShardTexture(TRINITY_COLORS.crimson, 56);

    this.trailGfx.blendMode = 'add';
    this.container.addChild(this.trailGfx, this.spriteLayer);

    const prewarm = Math.min(MAX_POOL_SIZE, Math.max(24, initialPoolSize));
    for (let i = 0; i < prewarm; i += 1) {
      this.pool.push(this.createPooledParticle());
    }
  }

  private createPooledParticle(): PooledParticle {
    const sprite = new Sprite(this.glowGold);
    sprite.anchor.set(0.5);
    sprite.visible = false;
    this.spriteLayer.addChild(sprite);
    return {
      sprite,
      active: false,
      vx: 0,
      vy: 0,
      gravity: 0,
      drag: 0.96,
      life: 0,
      maxLife: 1,
      baseScale: 0.3,
      rotSpeed: 0,
      spinCoin: false,
      flutter: false,
      swayPhase: 0,
      swayAmp: 0,
    };
  }

  private acquireParticle(): PooledParticle | null {
    if (this.disposed) return null;
    for (let i = 0; i < this.pool.length; i += 1) {
      if (!this.pool[i].active) {
        return this.pool[i];
      }
    }
    if (this.pool.length < MAX_POOL_SIZE) {
      const p = this.createPooledParticle();
      this.pool.push(p);
      return p;
    }
    // Recycle particle with lowest remaining life
    let lowest = this.pool[0];
    for (let i = 1; i < this.pool.length; i += 1) {
      if (this.pool[i].life < lowest.life) {
        lowest = this.pool[i];
      }
    }
    return lowest;
  }

  private spawn(opts: {
    tex: Texture;
    x: number;
    y: number;
    vx: number;
    vy: number;
    gravity: number;
    drag: number;
    life: number;
    scale: number;
    rotSpeed: number;
    additive?: boolean;
    spinCoin?: boolean;
    flutter?: boolean;
    swayAmp?: number;
    tint?: number;
  }): void {
    const p = this.acquireParticle();
    if (!p) return;

    p.active = true;
    p.sprite.texture = opts.tex;
    p.sprite.tint = opts.tint ?? 0xffffff;
    p.sprite.x = opts.x;
    p.sprite.y = opts.y;
    p.sprite.rotation = Math.random() * Math.PI * 2;
    p.sprite.scale.set(opts.scale);
    p.sprite.alpha = 1;
    p.sprite.blendMode = opts.additive ? 'add' : 'normal';
    p.sprite.visible = true;

    p.vx = opts.vx;
    p.vy = opts.vy;
    p.gravity = opts.gravity;
    p.drag = opts.drag;
    p.life = Math.max(0.05, opts.life);
    p.maxLife = p.life;
    p.baseScale = opts.scale;
    p.rotSpeed = opts.rotSpeed;
    p.spinCoin = Boolean(opts.spinCoin);
    p.flutter = Boolean(opts.flutter);
    p.swayPhase = Math.random() * Math.PI * 2;
    p.swayAmp = opts.swayAmp ?? 8;
  }

  private pickGlow(color: number): Texture {
    return pickGlowTexture(
      color,
      this.glowGold,
      this.glowJade,
      this.glowCrimson,
      this.glowWhite,
    );
  }

  private pickStar(color: number): Texture {
    if (color === TRINITY_COLORS.jade || color === 0x10e8a0) return this.starJade;
    if (color === TRINITY_COLORS.crimson || color === 0xff2a55) return this.starCrimson;
    return this.starGold;
  }

  /**
   * Launch a luminous Smooth Quadratic Bezier Light Trail curving from `(fromX, fromY)`
   * to `(toX, toY)` over `durationMs`, calling `onArrive()` deterministically on impact.
   */
  public launchCollectionTrail(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    color: number,
    durationMs: number,
    onArrive?: () => void,
    opts?: CollectionTrailOptions,
  ): void {
    if (this.disposed) {
      onArrive?.();
      return;
    }

    const durationSec = Math.max(0.06, durationMs / 1000);
    const dx = toX - fromX;
    const dy = toY - fromY;
    const dist = Math.hypot(dx, dy);

    // Graceful natural quadratic Bezier arc bowing away from center line
    const defaultBiasX =
      Math.abs(dx) < 18
        ? (fromX >= toX ? 1 : -1) * Math.min(54, Math.max(22, dist * 0.24))
        : -dx * 0.24;
    const ctrlX = (fromX + toX) * 0.5 + (opts?.curveBiasX ?? defaultBiasX);
    const ctrlY =
      (fromY + toY) * 0.5 +
      (opts?.curveLiftY ?? -Math.min(72, Math.max(20, dist * 0.22)));

    const isDouble = Boolean(opts?.isDouble);
    const glowTex = this.pickGlow(color);
    const starTex = this.pickStar(color);

    const headGlow = new Sprite(glowTex);
    headGlow.anchor.set(0.5);
    headGlow.blendMode = 'add';
    headGlow.position.set(fromX, fromY);
    headGlow.scale.set(isDouble ? 0.62 : 0.48);

    const headStar = new Sprite(starTex);
    headStar.anchor.set(0.5);
    headStar.blendMode = 'add';
    headStar.position.set(fromX, fromY);
    headStar.scale.set(isDouble ? 0.44 : 0.34);

    this.spriteLayer.addChild(headGlow, headStar);

    // Subtle launch spark puff at reel origin
    this.burstSymbolHighlight(fromX, fromY, color, isDouble ? 10 : 6);

    this.activeTrails.push({
      fromX,
      fromY,
      ctrlX,
      ctrlY,
      toX,
      toY,
      color,
      elapsed: 0,
      durationSec,
      isDouble,
      headGlow,
      headStar,
      history: [{ x: fromX, y: fromY }],
      sparkAccum: 0,
      onArrive,
      done: false,
    });
  }

  /**
   * Immediately snap-complete all active Bezier trails (used on user fast-stop / skip)
   * while deterministically firing every `onArrive` callback.
   */
  public fastCompleteTrails(): void {
    const pending = this.activeTrails.splice(0, this.activeTrails.length);
    for (const trail of pending) {
      if (trail.done) continue;
      trail.done = true;
      this.cleanupTrailSprites(trail);
      this.burstSymbolHighlight(trail.toX, trail.toY, trail.color, 8);
      trail.onArrive?.();
    }
    this.trailGfx.clear();
  }

  public burstSymbolHighlight(
    x: number,
    y: number,
    color: number = TRINITY_COLORS.gold,
    count = 14,
  ): void {
    const glowTex = this.pickGlow(color);
    const starTex = this.pickStar(color);
    const useTint =
      color !== TRINITY_COLORS.gold &&
      color !== TRINITY_COLORS.jade &&
      color !== TRINITY_COLORS.crimson
        ? color
        : 0xffffff;

    for (let i = 0; i < count; i += 1) {
      const a = (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.35;
      const spd = 48 + Math.random() * 115;
      this.spawn({
        tex: i % 3 === 0 ? starTex : glowTex,
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 14,
        gravity: 95,
        drag: 0.94,
        life: 0.38 + Math.random() * 0.28,
        scale: (i % 3 === 0 ? 0.28 : 0.22) + Math.random() * 0.2,
        rotSpeed: (Math.random() - 0.5) * 6,
        additive: true,
        tint: useTint,
      });
    }
  }

  public burstCoinFountain(cx: number, cy: number, count = 28): void {
    // Golden celebratory spark mist behind the 3D spinning coins
    const sparkCount = Math.max(10, Math.round(count * 0.6));
    for (let j = 0; j < sparkCount; j += 1) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.85;
      const spd = 110 + Math.random() * 195;
      this.spawn({
        tex: j % 3 === 0 ? this.starGold : this.glowGold,
        x: cx + (Math.random() - 0.5) * 44,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        gravity: 210,
        drag: 0.97,
        life: 0.72 + Math.random() * 0.45,
        scale: 0.26 + Math.random() * 0.24,
        rotSpeed: (Math.random() - 0.5) * 7,
        additive: true,
      });
    }

    // 3D tumbling imperial gold coins
    for (let i = 0; i < count; i += 1) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
      const spd = 155 + Math.random() * 215;
      this.spawn({
        tex: this.coinTex,
        x: cx + (Math.random() - 0.5) * 36,
        y: cy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        gravity: 440,
        drag: 0.992,
        life: 0.95 + Math.random() * 0.55,
        scale: 0.3 + Math.random() * 0.22,
        rotSpeed: (Math.random() - 0.5) * 7.5,
        spinCoin: true,
      });
    }
  }

  public burstJadePetals(cx: number, cy: number, count = 26): void {
    for (let i = 0; i < count; i += 1) {
      const a = (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.4;
      const spd = 55 + Math.random() * 140;
      const isPetal = i % 3 !== 0;
      this.spawn({
        tex: isPetal ? this.jadePetalTex : this.starJade,
        x: cx + (Math.random() - 0.5) * 28,
        y: cy + (Math.random() - 0.5) * 18,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 36,
        gravity: isPetal ? 52 : 20,
        drag: 0.955,
        life: 0.85 + Math.random() * 0.65,
        scale: (isPetal ? 0.32 : 0.24) + Math.random() * 0.24,
        rotSpeed: (Math.random() - 0.5) * 4.5,
        additive: true,
        flutter: isPetal,
        swayAmp: 22,
      });
    }
  }

  public burstRubyFlames(cx: number, cy: number, count = 28): void {
    for (let i = 0; i < count; i += 1) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const spd = 80 + Math.random() * 185;
      const isShard = i % 2 === 0;
      this.spawn({
        tex: isShard ? this.rubyShardTex : i % 3 === 0 ? this.starGold : this.glowCrimson,
        x: cx + (Math.random() - 0.5) * 32,
        y: cy + (Math.random() - 0.5) * 16,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        gravity: -85, // Fiery updraft lift!
        drag: 0.945,
        life: 0.55 + Math.random() * 0.45,
        scale: (isShard ? 0.36 : 0.26) + Math.random() * 0.24,
        rotSpeed: (Math.random() - 0.5) * 8,
        additive: true,
        swayAmp: 12,
      });
    }
  }

  public burstSynergySupernova(cx: number, cy: number, guardians: GuardianId[]): void {
    if (guardians.includes('guardian_gold')) {
      this.burstCoinFountain(cx, cy, guardians.length >= 3 ? 34 : 24);
    }
    if (guardians.includes('guardian_jade')) {
      this.burstJadePetals(cx, cy, guardians.length >= 3 ? 32 : 22);
    }
    if (guardians.includes('guardian_crimson')) {
      this.burstRubyFlames(cx, cy, guardians.length >= 3 ? 32 : 22);
    }
    for (const id of guardians) {
      this.burstSymbolHighlight(cx, cy, GUARDIAN_HEX_COLOR[id], 12);
    }
  }

  public spawnAmbientSpark(
    width: number,
    height: number,
    color: number = TRINITY_COLORS.gold,
  ): void {
    const tex =
      color === TRINITY_COLORS.jade
        ? this.jadePetalTex
        : color === TRINITY_COLORS.crimson
          ? this.rubyShardTex
          : this.glowGold;
    this.spawn({
      tex,
      x: Math.random() * width,
      y: height + 8,
      vx: (Math.random() - 0.5) * 18,
      vy: -(18 + Math.random() * 28),
      gravity: -5,
      drag: 0.995,
      life: 1.8 + Math.random() * 1.4,
      scale: 0.16 + Math.random() * 0.16,
      rotSpeed: (Math.random() - 0.5) * 2.2,
      additive: true,
      flutter: color === TRINITY_COLORS.jade,
      swayAmp: 14,
    });
  }

  public hasActiveTrails(): boolean {
    return this.activeTrails.length > 0;
  }

  public update(dt: number): void {
    if (this.disposed) return;
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    this.elapsed += clampedDt;

    // 1. Update pooled particles
    for (let i = 0; i < this.pool.length; i += 1) {
      const p = this.pool[i];
      if (!p.active) continue;

      p.life -= clampedDt;
      if (p.life <= 0) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }

      const ratio = p.life / p.maxLife;
      p.vy += p.gravity * clampedDt;
      const damp = Math.pow(p.drag, clampedDt * 60);
      p.vx *= damp;
      p.vy *= damp;

      const sway = Math.sin(this.elapsed * 3.4 + p.swayPhase) * p.swayAmp;
      p.sprite.x += (p.vx + sway) * clampedDt;
      p.sprite.y += p.vy * clampedDt;
      p.sprite.rotation += p.rotSpeed * clampedDt;
      p.sprite.alpha = Math.min(1, ratio * 1.65);

      if (p.spinCoin) {
        const flip = Math.cos(this.elapsed * 14 + p.swayPhase);
        p.sprite.scale.set(
          p.baseScale * (0.24 + 0.76 * Math.abs(flip)),
          p.baseScale,
        );
      } else if (p.flutter) {
        const tilt = 0.55 + 0.45 * Math.cos(this.elapsed * 7 + p.swayPhase);
        const s = p.baseScale * (0.55 + 0.45 * ratio);
        p.sprite.scale.set(s * tilt, s);
      } else {
        const s = p.baseScale * (0.42 + 0.58 * ratio);
        p.sprite.scale.set(s);
      }
    }

    // 2. Update Smooth Quadratic Bezier Light Trails
    this.trailGfx.clear();
    for (let i = this.activeTrails.length - 1; i >= 0; i -= 1) {
      const tr = this.activeTrails[i];
      tr.elapsed += clampedDt;
      const rawT = Math.min(1, tr.elapsed / tr.durationSec);
      // Smooth accelerate-then-snap easing for energetic magnetic collection feel
      const t =
        rawT < 0.5
          ? 2 * rawT * rawT
          : 1 - Math.pow(-2 * rawT + 2, 2) / 2;

      const inv = 1 - t;
      const x = inv * inv * tr.fromX + 2 * inv * t * tr.ctrlX + t * t * tr.toX;
      const y = inv * inv * tr.fromY + 2 * inv * t * tr.ctrlY + t * t * tr.toY;

      tr.history.push({ x, y });
      if (tr.history.length > TRAIL_HISTORY_POINTS) {
        tr.history.shift();
      }

      const pulseScale = (tr.isDouble ? 1.28 : 1.0) * (0.88 + 0.35 * Math.sin(rawT * Math.PI));
      tr.headGlow.position.set(x, y);
      tr.headGlow.scale.set(0.52 * pulseScale);
      tr.headStar.position.set(x, y);
      tr.headStar.scale.set(0.38 * pulseScale);
      tr.headStar.rotation += clampedDt * 9;

      // Tapered luminous Bezier ribbon tail
      if (tr.history.length >= 2) {
        for (let s = 1; s < tr.history.length; s += 1) {
          const prev = tr.history[s - 1];
          const curr = tr.history[s];
          const frac = s / (tr.history.length - 1);
          const outerW = (tr.isDouble ? 8.5 : 6.2) * frac;
          const coreW = (tr.isDouble ? 3.4 : 2.3) * frac;
          this.trailGfx
            .moveTo(prev.x, prev.y)
            .lineTo(curr.x, curr.y)
            .stroke({ color: tr.color, width: outerW, alpha: frac * 0.58 })
            .stroke({ color: 0xffffff, width: coreW, alpha: frac * 0.92 });
        }
      }

      // Shed fine trailing stardust sparks along curve
      tr.sparkAccum += clampedDt;
      if (tr.sparkAccum >= 0.022) {
        tr.sparkAccum = 0;
        this.spawn({
          tex: this.pickGlow(tr.color),
          x: x + (Math.random() - 0.5) * 6,
          y: y + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 28,
          vy: (Math.random() - 0.5) * 28,
          gravity: 20,
          drag: 0.92,
          life: 0.24 + Math.random() * 0.14,
          scale: (tr.isDouble ? 0.24 : 0.18) + Math.random() * 0.1,
          rotSpeed: 0,
          additive: true,
        });
      }

      if (rawT >= 1) {
        tr.done = true;
        this.cleanupTrailSprites(tr);
        this.activeTrails.splice(i, 1);
        this.burstSymbolHighlight(tr.toX, tr.toY, tr.color, tr.isDouble ? 14 : 9);
        tr.onArrive?.();
      }
    }
  }

  private cleanupTrailSprites(trail: BezierTrail): void {
    if (trail.headGlow.parent) trail.headGlow.parent.removeChild(trail.headGlow);
    if (trail.headStar.parent) trail.headStar.parent.removeChild(trail.headStar);
    trail.headGlow.destroy();
    trail.headStar.destroy();
  }

  public clear(): void {
    for (const p of this.pool) {
      p.active = false;
      p.sprite.visible = false;
    }
    const trails = this.activeTrails.splice(0, this.activeTrails.length);
    for (const tr of trails) {
      tr.done = true;
      this.cleanupTrailSprites(tr);
    }
    this.trailGfx.clear();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    for (const p of this.pool) {
      p.sprite.destroy();
    }
    this.pool.length = 0;

    this.glowGold.destroy(true);
    this.glowJade.destroy(true);
    this.glowCrimson.destroy(true);
    this.glowWhite.destroy(true);
    this.starGold.destroy(true);
    this.starJade.destroy(true);
    this.starCrimson.destroy(true);
    this.coinTex.destroy(true);
    this.jadePetalTex.destroy(true);
    this.rubyShardTex.destroy(true);

    this.container.destroy({ children: true });
  }

  public destroy(): void {
    this.dispose();
  }
}
