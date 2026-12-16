import { Application, Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { GrowthForm, PotId, PotVisualState } from '../math/types';
import {
  BEANSTALK_ASSETS,
  createCloudPuffTexture,
  createFairyStarTexture,
  createGoldenFeatherTexture,
  createMeadowFallbackTexture,
  createMeadowLeafTexture,
  createRadialGlowTexture,
  createSunbeamFanTexture,
  FORM_ASSET_BY_STAGE,
  loadTextureSafe,
  POT_PALETTE,
  prefersReducedMotion,
} from './storybookTextures';

const POT_ORDER: readonly PotId[] = ['gold', 'emerald', 'crimson'] as const;

const FORM_SCALE_BY_STAGE: Readonly<Record<GrowthForm, number>> = {
  1: 0.62,
  2: 0.94,
  3: 1.22,
};

interface DampedSpring {
  value: number;
  velocity: number;
  target: number;
  stiffness: number;
  damping: number;
}

function stepSpring(s: DampedSpring, dt: number): number {
  const force = (s.target - s.value) * s.stiffness;
  s.velocity += force * dt;
  s.velocity *= Math.exp(-s.damping * dt);
  s.value += s.velocity * dt;
  return s.value;
}

interface DriftingCloud {
  sprite: Sprite;
  baseScale: number;
  speedPx: number;
  baseY: number;
  bobPhase: number;
  bobAmp: number;
}

interface StageParticle {
  sprite: Sprite;
  vx: number;
  vy: number;
  gravity: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  active: boolean;
}

interface FlyingBeanArc {
  sprite: Sprite;
  glow: Sprite;
  potId: PotId;
  p0x: number;
  p0y: number;
  p1x: number;
  p1y: number;
  p2x: number;
  p2y: number;
  p3x: number;
  p3y: number;
  elapsed: number;
  duration: number;
  nextForm: GrowthForm;
  triggeredBurst: boolean;
  trailAccum: number;
  resolve: () => void;
}

interface ShockwaveRing {
  gfx: Graphics;
  cx: number;
  cy: number;
  color: number;
  elapsed: number;
  duration: number;
  maxRadius: number;
}

interface PotRig {
  id: PotId;
  index: number;
  root: Container;
  auraHalo: Sprite;
  sunbeamFan: Sprite;
  shadowGfx: Graphics;
  charWrap: Container;
  charSprite: Sprite;
  structWrap: Container;
  formSprites: Record<GrowthForm, Sprite>;
  formAlphas: Record<GrowthForm, number>;
  currentForm: GrowthForm;
  phaseOffset: number;
  charScaleSpring: DampedSpring;
  charSquashSpring: DampedSpring;
  structScaleSpring: DampedSpring;
  structSquashSpring: DampedSpring;
  jumpOffsetSpring: DampedSpring;
  burstGlowTimer: number;
  ambientEmitAccum: number;
  bonusDimTarget: number;
  bonusDimCurrent: number;
  baseX: number;
  baseY: number;
  nicheW: number;
  nicheH: number;
  charRenderedH: number;
  structBoxH: number;
}

export interface BeanstalkPotStageOptions {
  initialPots?: Record<PotId, PotVisualState>;
  onBeanImpact?: (potId: PotId, nextForm: GrowthForm, triggeredBurst: boolean) => void;
}

/**
 * Silky 60fps 2D/2.5D Sunlit Storybook Hilltop Stage for BEANSTALK FORTUNE (`PLS-010`).
 *
 * Renders:
 * - Sunlit emerald meadow sky backdrop (`stage-meadow.jpg`) + parallax drifting fluffy clouds
 * - 3 independent storybook character & evolving beanstalk pot rigs:
 *   - Left (`gold` — Jack): sunlit gold aura + Sprout -> Vine Cottage -> Golden Cloud Castle
 *   - Center (`emerald` — Pip): emerald-jade aura + Sprout -> Vine Cottage -> Golden Cloud Castle
 *   - Right (`crimson` — Gilda): ruby-gold aura + Sprout -> Vine Cottage -> Golden Cloud Castle
 * - Smooth damped-spring squash-and-stretch ("ดุ๊งๆ") bounces, crossfade evolution morphs,
 *   rotating golden Form 3 sunbeams, cubic Bezier Magic Bean fly-up arcs with glittering trails,
 *   and celebratory golden cloud-burst shockwaves.
 * - ZERO stop-motion choppiness; strictly respects `prefers-reduced-motion`.
 */
export class BeanstalkPotStage {
  private readonly hostEl: HTMLElement;
  private readonly options: BeanstalkPotStageOptions;
  private app: Application | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private destroyed = false;
  private ready = false;
  private reducedMotion = prefersReducedMotion();

  private width = 440;
  private height = 210;
  private clockSec = 0;

  // Scene layers
  private bgLayer = new Container();
  private cloudLayer = new Container();
  private ambientLayer = new Container();
  private potLayer = new Container();
  private fxLayer = new Container();
  private beanLayer = new Container();

  private backdropSprite: Sprite | null = null;
  private clouds: DriftingCloud[] = [];
  private rigs = new Map<PotId, PotRig>();
  private flyingBeans: FlyingBeanArc[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private particles: StageParticle[] = [];

  // Shared procedural & loaded textures
  private starTex: Texture = Texture.WHITE;
  private leafTex: Texture = Texture.WHITE;
  private featherTex: Texture = Texture.WHITE;
  private sunbeamTex: Texture = Texture.WHITE;
  private cloudTex: Texture = Texture.WHITE;
  private glowByPot: Record<PotId, Texture> = {
    gold: Texture.WHITE,
    emerald: Texture.WHITE,
    crimson: Texture.WHITE,
  };
  private beanTextures: Record<PotId, Texture> = {
    gold: Texture.WHITE,
    emerald: Texture.WHITE,
    crimson: Texture.WHITE,
  };
  private formTextures: Record<GrowthForm, Texture> = {
    1: Texture.WHITE,
    2: Texture.WHITE,
    3: Texture.WHITE,
  };
  private charTextures: Record<PotId, Texture> = {
    gold: Texture.WHITE,
    emerald: Texture.WHITE,
    crimson: Texture.WHITE,
  };

  private pendingSnapshot: Record<PotId, PotVisualState> | null = null;
  private bonusActive = false;
  private bonusActivePots = new Set<PotId>();
  private ambientDriftAccum = 0;

  constructor(hostEl: HTMLElement, options: BeanstalkPotStageOptions = {}) {
    this.hostEl = hostEl;
    this.options = options;
    if (options.initialPots) {
      this.pendingSnapshot = options.initialPots;
    }
    void this.init();
  }

  private async init(): Promise<void> {
    if (this.destroyed) return;
    const rect = this.hostEl.getBoundingClientRect();
    this.width = Math.max(280, Math.round(rect.width || 440));
    this.height = Math.max(130, Math.round(rect.height || 200));

    const app = new Application();
    try {
      await app.init({
        width: this.width,
        height: this.height,
        backgroundAlpha: 0,
        antialias: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
        preference: 'webgl',
      });
    } catch {
      return;
    }

    if (this.destroyed) {
      app.destroy(true, { children: true });
      return;
    }

    this.app = app;
    const canvas = app.canvas;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    this.hostEl.innerHTML = '';
    this.hostEl.appendChild(canvas);

    // Build shared procedural textures immediately so stage paints rich on frame 0
    this.starTex = createFairyStarTexture(48);
    this.leafTex = createMeadowLeafTexture(40);
    this.featherTex = createGoldenFeatherTexture(52);
    this.sunbeamTex = createSunbeamFanTexture(256);
    this.cloudTex = createCloudPuffTexture(220, 110);

    for (const id of POT_ORDER) {
      this.glowByPot[id] = createRadialGlowTexture(POT_PALETTE[id].main, 160);
      this.beanTextures[id] = createRadialGlowTexture(POT_PALETTE[id].main, 64);
      this.charTextures[id] = createRadialGlowTexture(POT_PALETTE[id].bright, 128);
    }
    this.formTextures[1] = createRadialGlowTexture(0x34d399, 128);
    this.formTextures[2] = createRadialGlowTexture(0x10b981, 160);
    this.formTextures[3] = createRadialGlowTexture(0xfbbf24, 192);

    // Assemble layer stack
    app.stage.addChild(
      this.bgLayer,
      this.cloudLayer,
      this.ambientLayer,
      this.potLayer,
      this.fxLayer,
      this.beanLayer,
    );

    this.buildBackdrop();
    this.buildDriftingClouds();
    this.buildPotRigs();
    this.initParticlePool(120);
    this.layoutScene();

    if (this.pendingSnapshot) {
      this.syncPots(this.pendingSnapshot, { immediate: true });
    }

    this.ready = true;

    // Attach 60fps continuous ticker
    app.ticker.add((ticker) => {
      const dt = Math.min(0.05, ticker.deltaMS / 1000);
      this.update(dt);
    });

    // Responsive ResizeObserver
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize();
      });
      this.resizeObserver.observe(this.hostEl);
    }

    // Load high-res Magnific storybook assets asynchronously & hot-swap cleanly
    void this.loadStorybookAssets();
  }

  private buildBackdrop(): void {
    const fallback = createMeadowFallbackTexture(640, 320);
    const sprite = new Sprite(fallback);
    sprite.anchor.set(0.5);
    this.backdropSprite = sprite;
    this.bgLayer.addChild(sprite);
  }

  private buildDriftingClouds(): void {
    const configs = [
      { nx: 0.14, ny: 0.2, scale: 0.52, speed: 9.5, alpha: 0.56 },
      { nx: 0.48, ny: 0.14, scale: 0.64, speed: 6.5, alpha: 0.48 },
      { nx: 0.82, ny: 0.24, scale: 0.46, speed: 12.2, alpha: 0.52 },
      { nx: 0.68, ny: 0.11, scale: 0.38, speed: 15.0, alpha: 0.4 },
    ];
    for (let i = 0; i < configs.length; i += 1) {
      const cfg = configs[i];
      const sp = new Sprite(this.cloudTex);
      sp.anchor.set(0.5);
      sp.scale.set(cfg.scale);
      sp.alpha = cfg.alpha;
      sp.position.set(this.width * cfg.nx, this.height * cfg.ny);
      this.cloudLayer.addChild(sp);
      this.clouds.push({
        sprite: sp,
        baseScale: cfg.scale,
        speedPx: cfg.speed,
        baseY: cfg.ny,
        bobPhase: i * 1.7,
        bobAmp: 2.5 + i * 0.6,
      });
    }
  }

  private buildPotRigs(): void {
    POT_ORDER.forEach((id, index) => {
      const pal = POT_PALETTE[id];
      const root = new Container();

      // Rotating golden sunbeam fan behind Form 3 castle (alpha ramps smoothly in Form 3)
      const sunbeamFan = new Sprite(this.sunbeamTex);
      sunbeamFan.anchor.set(0.5);
      sunbeamFan.tint = id === 'emerald' ? 0xd9f99d : id === 'crimson' ? 0xfef08a : 0xfde047;
      sunbeamFan.alpha = 0;
      sunbeamFan.blendMode = 'add';

      // Soft same-hue glowing meadow aura behind character & pot
      const auraHalo = new Sprite(this.glowByPot[id]);
      auraHalo.anchor.set(0.5);
      auraHalo.alpha = 0.45;
      auraHalo.blendMode = 'add';

      // Character container (faces stay clear & proud in upper-center of niche)
      const charWrap = new Container();
      const charSprite = new Sprite(this.charTextures[id]);
      charSprite.anchor.set(0.5, 0.88);
      charWrap.addChild(charSprite);

      // Evolving Beanstalk Structure container (foreground lower-center)
      const structWrap = new Container();
      const s1 = new Sprite(this.formTextures[1]);
      const s2 = new Sprite(this.formTextures[2]);
      const s3 = new Sprite(this.formTextures[3]);
      for (const s of [s1, s2, s3]) {
        s.anchor.set(0.5, 0.96);
      }
      // Subtle harmonious color accent per pot without muddying painterly detail
      const tintForPot = id === 'gold' ? 0xfff8e1 : id === 'emerald' ? 0xecfdf5 : 0xfff1f2;
      s1.tint = tintForPot;
      s2.tint = tintForPot;
      s3.tint = tintForPot;
      s1.alpha = 1;
      s2.alpha = 0;
      s3.alpha = 0;
      structWrap.addChild(s1, s2, s3);

      // Soft warm ground contact shadow ellipse (redrawn proportionally in layoutPotRig)
      const shadowGfx = new Graphics();
      shadowGfx.ellipse(0, 0, 42, 9);
      shadowGfx.fill({ color: pal.deep, alpha: 0.34 });
      shadowGfx.position.set(0, 2);

      root.addChild(sunbeamFan, auraHalo, shadowGfx, charWrap, structWrap);
      this.potLayer.addChild(root);

      const rig: PotRig = {
        id,
        index,
        root,
        auraHalo,
        sunbeamFan,
        shadowGfx,
        charWrap,
        charSprite,
        structWrap,
        formSprites: { 1: s1, 2: s2, 3: s3 },
        formAlphas: { 1: 1, 2: 0, 3: 0 },
        currentForm: 1,
        phaseOffset: index * 2.15,
        charScaleSpring: { value: 1, velocity: 0, target: 1, stiffness: 210, damping: 12 },
        charSquashSpring: { value: 1, velocity: 0, target: 1, stiffness: 250, damping: 13 },
        structScaleSpring: {
          value: FORM_SCALE_BY_STAGE[1],
          velocity: 0,
          target: FORM_SCALE_BY_STAGE[1],
          stiffness: 200,
          damping: 11.5,
        },
        structSquashSpring: { value: 1, velocity: 0, target: 1, stiffness: 260, damping: 12.5 },
        jumpOffsetSpring: { value: 0, velocity: 0, target: 0, stiffness: 180, damping: 11 },
        burstGlowTimer: 0,
        ambientEmitAccum: index * 0.25,
        bonusDimTarget: 1,
        bonusDimCurrent: 1,
        baseX: 0,
        baseY: 0,
        nicheW: 120,
        nicheH: 150,
        charRenderedH: 110,
        structBoxH: 85,
      };
      this.rigs.set(id, rig);
    });
  }

  private initParticlePool(count: number): void {
    for (let i = 0; i < count; i += 1) {
      const sp = new Sprite(this.starTex);
      sp.anchor.set(0.5);
      sp.visible = false;
      this.fxLayer.addChild(sp);
      this.particles.push({
        sprite: sp,
        vx: 0,
        vy: 0,
        gravity: 0,
        rotSpeed: 0,
        life: 0,
        maxLife: 1,
        startScale: 0.4,
        endScale: 0,
        active: false,
      });
    }
  }

  private async loadStorybookAssets(): Promise<void> {
    const entries: Array<Promise<void>> = [
      loadTextureSafe(BEANSTALK_ASSETS.stageMeadow).then((tex) => {
        if (tex && this.backdropSprite && !this.destroyed) {
          this.backdropSprite.texture = tex;
          this.layoutBackdrop();
        }
      }),
      ...POT_ORDER.map((id) =>
        loadTextureSafe(POT_PALETTE[id].charAsset).then((tex) => {
          if (tex && !this.destroyed) {
            this.charTextures[id] = tex;
            const rig = this.rigs.get(id);
            if (rig) {
              rig.charSprite.texture = tex;
              this.layoutPotRig(rig);
            }
          }
        }),
      ),
      ...POT_ORDER.map((id) =>
        loadTextureSafe(POT_PALETTE[id].beanAsset).then((tex) => {
          if (tex && !this.destroyed) {
            this.beanTextures[id] = tex;
          }
        }),
      ),
      ...([1, 2, 3] as GrowthForm[]).map((stage) =>
        loadTextureSafe(FORM_ASSET_BY_STAGE[stage]).then((tex) => {
          if (tex && !this.destroyed) {
            this.formTextures[stage] = tex;
            for (const rig of this.rigs.values()) {
              rig.formSprites[stage].texture = tex;
              this.layoutPotRig(rig);
            }
          }
        }),
      ),
    ];
    await Promise.allSettled(entries);
  }

  public resize(): void {
    if (!this.app || this.destroyed) return;
    const rect = this.hostEl.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(120, Math.round(rect.height));
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.app.renderer.resize(w, h);
    this.layoutScene();
  }

  private layoutScene(): void {
    this.layoutBackdrop();
    for (const rig of this.rigs.values()) {
      this.layoutPotRig(rig);
    }
    const cloudScaleFactor = Math.max(0.78, Math.min(2.1, this.width / 440));
    for (const c of this.clouds) {
      c.sprite.scale.set(c.baseScale * cloudScaleFactor);
      c.sprite.y = this.height * c.baseY;
    }
  }

  private layoutBackdrop(): void {
    const bg = this.backdropSprite;
    if (!bg) return;
    const tw = Math.max(1, bg.texture.width);
    const th = Math.max(1, bg.texture.height);
    const scale = Math.max(this.width / tw, this.height / th) * 1.03;
    const isTall = this.height / Math.max(1, this.width) >= 0.65;
    // Anchor slightly below center on tall stages so bright sky fills the top & lush meadow grounds the bottom
    bg.anchor.set(0.5, isTall ? 0.56 : 0.52);
    bg.scale.set(scale);
    bg.position.set(this.width * 0.5, this.height * (isTall ? 0.56 : 0.52));
  }

  private layoutPotRig(rig: PotRig): void {
    const colFrac = rig.index === 0 ? 0.178 : rig.index === 1 ? 0.5 : 0.822;
    const colW = this.width / 3.02;
    const isTallStage = this.height >= colW * 1.35;

    rig.nicheW = colW;
    rig.nicheH = this.height;
    rig.baseX = this.width * colFrac;
    rig.baseY = this.height * 0.96;
    rig.root.position.set(rig.baseX, rig.baseY);

    // Proportional meadow ground contact shadow
    const pal = POT_PALETTE[rig.id];
    rig.shadowGfx.clear();
    rig.shadowGfx.ellipse(0, 0, colW * 0.38, Math.max(6, colW * 0.085));
    rig.shadowGfx.fill({ color: pal.deep, alpha: 0.36 });
    rig.shadowGfx.position.set(0, 1);

    // Heroic character sizing: big, crisp & proud while keeping faces 100% unobstructed!
    const charMaxW = colW * 0.96;
    const charMaxH = this.height * 0.72;
    const cTexW = Math.max(1, rig.charSprite.texture.width);
    const cTexH = Math.max(1, rig.charSprite.texture.height);
    const charBaseScale = Math.min(charMaxW / cTexW, charMaxH / cTexH);
    rig.charSprite.scale.set(charBaseScale);
    rig.charRenderedH = cTexH * charBaseScale;

    // Bold unmistakable 3-Stage Evolving Structures (0.62 Sprout -> 0.94 Vine Cottage -> 1.22 Cloud Castle!)
    const structBaseW = colW * 0.88;
    const structBaseH = this.height * (isTallStage ? 0.56 : 0.46);
    const targetBox = Math.min(structBaseW, structBaseH);
    rig.structBoxH = targetBox;
    for (const stage of [1, 2, 3] as GrowthForm[]) {
      const sp = rig.formSprites[stage];
      const sw = Math.max(1, sp.texture.width);
      const sh = Math.max(1, sp.texture.height);
      const fit = Math.min(structBaseW / sw, structBaseH / sh);
      sp.scale.set(fit);
    }
    rig.structWrap.position.set(0, 2);

    // Initial character height above structure base (refined dynamically per Form in updatePotRig)
    const minCharY = -(rig.baseY - rig.charRenderedH * 0.88 - 6);
    const idealCharY = -Math.min(this.height * 0.34, targetBox * 0.74);
    rig.charWrap.position.set(0, Math.max(minCharY, idealCharY));

    // Halo & rotating golden sunbeams scaled generously to match hero structures
    const haloScale = (colW * 1.42) / Math.max(1, rig.auraHalo.texture.width);
    rig.auraHalo.scale.set(haloScale);
    rig.auraHalo.position.set(0, -Math.min(this.height * 0.46, targetBox * 0.98));

    const beamScale = (colW * 1.65) / Math.max(1, rig.sunbeamFan.texture.width);
    rig.sunbeamFan.scale.set(beamScale);
    rig.sunbeamFan.position.set(0, -Math.min(this.height * 0.5, targetBox * 1.05));
  }

  // ============================================================================
  // PUBLIC CONTROLLER API
  // ============================================================================

  /**
   * Sync all 3 pots to a snapshot (e.g., on bet switch, initial load, Director preview,
   * or post-bonus selective reset). Smoothly crossfades + springs unless `immediate: true`.
   */
  public syncPots(
    potsSnapshot: Record<PotId, PotVisualState>,
    opts?: { immediate?: boolean },
  ): void {
    this.pendingSnapshot = potsSnapshot;
    if (!this.ready) return;

    for (const id of POT_ORDER) {
      const rig = this.rigs.get(id);
      const snap = potsSnapshot[id];
      if (!rig || !snap) continue;

      const prevForm = rig.currentForm;
      rig.currentForm = snap.form;
      const targetScale = FORM_SCALE_BY_STAGE[snap.form];
      rig.structScaleSpring.target = targetScale;

      if (opts?.immediate) {
        rig.structScaleSpring.value = targetScale;
        rig.structScaleSpring.velocity = 0;
        rig.formAlphas[1] = snap.form === 1 ? 1 : 0;
        rig.formAlphas[2] = snap.form === 2 ? 1 : 0;
        rig.formAlphas[3] = snap.form === 3 ? 1 : 0;
        rig.formSprites[1].alpha = rig.formAlphas[1];
        rig.formSprites[2].alpha = rig.formAlphas[2];
        rig.formSprites[3].alpha = rig.formAlphas[3];
      } else if (snap.form > prevForm) {
        // Exciting upward growth spring pop!
        rig.structScaleSpring.velocity += 2.6;
        rig.structSquashSpring.velocity -= 2.4;
        rig.charScaleSpring.velocity += 1.6;
        rig.jumpOffsetSpring.velocity -= 115;
        this.spawnBurstParticles(rig.baseX, rig.baseY - this.height * 0.34, id, 22, false);
      }
    }
  }

  /**
   * Launches a glossy Magic Bean along a silky 60fps cubic Bezier arc from the reels
   * up into the target Pot, then fires the juicy "ดุ๊งๆ" spring squash-and-stretch bounce,
   * form morph, and (if triggered) golden cloud-burst shockwave!
   */
  public playBeanFlyUp(
    potId: PotId,
    startNormX: number,
    nextForm: GrowthForm,
    triggeredBurst: boolean,
  ): Promise<void> {
    if (!this.ready || this.destroyed) {
      return Promise.resolve();
    }
    const rig = this.rigs.get(potId);
    if (!rig) return Promise.resolve();

    return new Promise<void>((resolve) => {
      const startX = Math.max(20, Math.min(this.width - 20, startNormX * this.width));
      const startY = this.height + 16;
      const endX = rig.baseX;
      const endY = rig.baseY - this.height * 0.28;

      // Graceful parabolic storybook Bezier control points curving gently upward
      const midX = (startX + endX) * 0.5;
      const curvePull = (startX < endX ? -1 : 1) * Math.min(48, Math.abs(endX - startX) * 0.28 + 18);
      const p1x = startX + curvePull * 0.6;
      const p1y = startY - this.height * 0.52;
      const p2x = midX + curvePull * 0.35;
      const p2y = Math.min(endY - 34, this.height * 0.14);

      const glow = new Sprite(this.glowByPot[potId]);
      glow.anchor.set(0.5);
      glow.blendMode = 'add';
      glow.scale.set(0.42);
      glow.alpha = 0.85;
      glow.position.set(startX, startY);

      const bean = new Sprite(this.beanTextures[potId]);
      bean.anchor.set(0.5);
      const targetPx = Math.max(30, Math.min(44, this.width * 0.095));
      const fit = targetPx / Math.max(1, Math.max(bean.texture.width, bean.texture.height));
      bean.scale.set(fit);
      bean.position.set(startX, startY);

      this.beanLayer.addChild(glow, bean);

      this.flyingBeans.push({
        sprite: bean,
        glow,
        potId,
        p0x: startX,
        p0y: startY,
        p1x,
        p1y,
        p2x,
        p2y,
        p3x: endX,
        p3y: endY,
        elapsed: 0,
        duration: this.reducedMotion ? 0.18 : 0.48,
        nextForm,
        triggeredBurst,
        trailAccum: 0,
        resolve,
      });
    });
  }

  /**
   * Triggers a simultaneous celebratory golden cloud-burst across one or more pots.
   */
  public celebrateBurst(potIds: PotId[]): void {
    if (!this.ready || this.destroyed) return;
    for (const id of potIds) {
      const rig = this.rigs.get(id);
      if (!rig) continue;
      rig.burstGlowTimer = 1.65;
      rig.charScaleSpring.velocity += 3.2;
      rig.charSquashSpring.velocity -= 2.8;
      rig.structScaleSpring.velocity += 3.6;
      rig.structSquashSpring.velocity -= 3.2;
      rig.jumpOffsetSpring.velocity -= 185;
      this.spawnShockwave(rig.baseX, rig.baseY - this.height * 0.38, POT_PALETTE[id].main, rig.nicheW * 1.15);
      this.spawnBurstParticles(rig.baseX, rig.baseY - this.height * 0.36, id, 36, true);
    }
  }

  /**
   * Highlights active Hold & Win pots with continuous golden radiance & gently dims inactive siblings.
   */
  public setBonusMode(active: boolean, activePots: PotId[] = []): void {
    this.bonusActive = active;
    this.bonusActivePots = new Set(activePots);
    for (const rig of this.rigs.values()) {
      if (!active) {
        rig.bonusDimTarget = 1;
      } else {
        rig.bonusDimTarget = this.bonusActivePots.has(rig.id) ? 1 : 0.42;
      }
    }
  }

  /** Gentle rhythmic hilltop bounce synced to the storybook audio beat clock. */
  public onBeat(strength: number): void {
    if (!this.ready || this.reducedMotion) return;
    for (const rig of this.rigs.values()) {
      const boost = rig.currentForm === 3 ? 0.45 : 0.22;
      rig.charSquashSpring.velocity -= strength * boost;
    }
  }

  public getPotScreenPos(potId: PotId): { x: number; y: number; normX: number } {
    const rig = this.rigs.get(potId);
    if (!rig) return { x: this.width * 0.5, y: this.height * 0.5, normX: 0.5 };
    return {
      x: rig.baseX,
      y: rig.baseY - this.height * 0.3,
      normX: rig.baseX / Math.max(1, this.width),
    };
  }

  // ============================================================================
  // 60FPS CONTINUOUS ANIMATION LOOP (ZERO STOP-MOTION!)
  // ============================================================================

  private update(dt: number): void {
    if (this.destroyed) return;
    this.clockSec += dt;

    // 1. Parallax drifting sunlit storybook clouds
    if (!this.reducedMotion) {
      for (const c of this.clouds) {
        c.sprite.x += c.speedPx * dt;
        const margin = c.sprite.width * 0.65;
        if (c.sprite.x > this.width + margin) {
          c.sprite.x = -margin;
        }
        c.sprite.y =
          this.height * c.baseY + Math.sin(this.clockSec * 0.9 + c.bobPhase) * c.bobAmp;
      }
    }

    // 2. Ambient floating golden meadow sparkles
    if (!this.reducedMotion) {
      this.ambientDriftAccum += dt;
      if (this.ambientDriftAccum >= 0.24) {
        this.ambientDriftAccum = 0;
        this.spawnParticle({
          x: Math.random() * this.width,
          y: this.height * (0.35 + Math.random() * 0.6),
          vx: (Math.random() - 0.5) * 14,
          vy: -12 - Math.random() * 18,
          gravity: -2,
          life: 1.6 + Math.random() * 1.1,
          startScale: 0.14 + Math.random() * 0.14,
          endScale: 0.02,
          tint: Math.random() > 0.35 ? 0xfef08a : 0x6ee7b7,
          tex: Math.random() > 0.28 ? this.starTex : this.leafTex,
          addBlend: true,
        });
      }
    }

    // 3. Three Independent Evolving Character & Pot Rigs
    for (const rig of this.rigs.values()) {
      this.updatePotRig(rig, dt);
    }

    // 4. Cubic Bezier Flying Magic Beans
    this.updateFlyingBeans(dt);

    // 5. Golden Cloud-Burst Shockwaves
    this.updateShockwaves(dt);

    // 6. Pooled Fairy-Dust & Meadow Leaf Particles
    this.updateParticles(dt);
  }

  private updatePotRig(rig: PotRig, dt: number): void {
    const t = this.clockSec;
    const isForm3 = rig.currentForm === 3;
    const isForm2 = rig.currentForm === 2;
    const isBonusHero = this.bonusActive && this.bonusActivePots.has(rig.id);

    // Smooth dim/highlight transition during Hold & Win
    rig.bonusDimCurrent += (rig.bonusDimTarget - rig.bonusDimCurrent) * Math.min(1, dt * 7);
    rig.root.alpha = rig.bonusDimCurrent;

    // Smooth crossfade between Form 1 -> Form 2 -> Form 3 sprites
    for (const stage of [1, 2, 3] as GrowthForm[]) {
      const targetAlpha = rig.currentForm === stage ? 1 : 0;
      const speed = this.reducedMotion ? 16 : 6.2;
      rig.formAlphas[stage] += (targetAlpha - rig.formAlphas[stage]) * Math.min(1, dt * speed);
      rig.formSprites[stage].alpha = rig.formAlphas[stage];
      rig.formSprites[stage].visible = rig.formAlphas[stage] > 0.01;
    }

    // Step 2nd-order damped harmonic springs ("ดุ๊งๆ" squash & stretch + joyful jump)
    const cScale = stepSpring(rig.charScaleSpring, dt);
    const cSquash = stepSpring(rig.charSquashSpring, dt);
    const sScale = stepSpring(rig.structScaleSpring, dt);
    const sSquash = stepSpring(rig.structSquashSpring, dt);
    const jumpY = stepSpring(rig.jumpOffsetSpring, dt);

    // Organic continuous breathing, sway, & Form 3 excitement motion
    const breathSpeed = isForm3 || isBonusHero ? 4.4 : isForm2 ? 3.1 : 2.3;
    const breathAmp = this.reducedMotion ? 0 : isForm3 ? 4.6 : isForm2 ? 3.2 : 2.2;
    const bobY = Math.sin(t * breathSpeed + rig.phaseOffset) * breathAmp;
    const swayRot = this.reducedMotion
      ? 0
      : Math.sin(t * (breathSpeed * 0.65) + rig.phaseOffset) * (isForm3 ? 0.045 : 0.025);

    // Lift character smoothly as structure evolves so faces/eyes stay 100% clear without top clipping!
    const formCharLift =
      rig.currentForm === 3
        ? -rig.structBoxH * 0.24
        : rig.currentForm === 2
          ? -rig.structBoxH * 0.12
          : 0;
    const minCharY = -(rig.baseY - rig.charRenderedH * 0.88 - 6);
    const idealCharY = -Math.min(this.height * 0.34, rig.structBoxH * 0.74) + formCharLift;
    const baseCharY = Math.max(minCharY, idealCharY);

    rig.charWrap.position.set(0, baseCharY + bobY + jumpY * 0.85);
    rig.charWrap.rotation = swayRot;
    // Volume-preserving squash & stretch: compressing Y widens X slightly!
    const cScaleX = cScale * (2 - cSquash);
    const cScaleY = cScale * cSquash;
    rig.charWrap.scale.set(
      Math.max(0.55, Math.min(1.55, cScaleX)),
      Math.max(0.55, Math.min(1.55, cScaleY)),
    );

    // Structure gentle tremor when towering at Form 3 Golden Cloud Castle!
    const tremorX =
      !this.reducedMotion && (isForm3 || rig.burstGlowTimer > 0)
        ? Math.sin(t * 24 + rig.phaseOffset) * (rig.burstGlowTimer > 0 ? 2.4 : 1.05)
        : 0;
    const structLift = rig.currentForm === 3 ? -3 : rig.currentForm === 2 ? -1 : 0;
    rig.structWrap.position.set(tremorX, 2 + structLift + jumpY * 0.35);
    const sScaleX = sScale * (2 - sSquash);
    const sScaleY = sScale * sSquash;
    rig.structWrap.scale.set(
      Math.max(0.45, Math.min(1.65, sScaleX)),
      Math.max(0.45, Math.min(1.65, sScaleY)),
    );

    // Aura & rotating Form 3 Golden Sunbeams
    if (rig.burstGlowTimer > 0) {
      rig.burstGlowTimer = Math.max(0, rig.burstGlowTimer - dt);
    }
    const targetBeamAlpha =
      rig.burstGlowTimer > 0 ? 0.92 : isForm3 || isBonusHero ? 0.58 : isForm2 ? 0.16 : 0;
    rig.sunbeamFan.alpha += (targetBeamAlpha - rig.sunbeamFan.alpha) * Math.min(1, dt * 5);
    if (!this.reducedMotion && rig.sunbeamFan.alpha > 0.01) {
      rig.sunbeamFan.rotation += dt * (rig.burstGlowTimer > 0 ? 1.15 : 0.42);
    }

    const pulse = 0.5 + 0.5 * Math.sin(t * (isForm3 ? 5.2 : 2.5) + rig.phaseOffset);
    const baseHaloAlpha = isForm3 || isBonusHero ? 0.65 + pulse * 0.25 : isForm2 ? 0.42 + pulse * 0.14 : 0.28 + pulse * 0.1;
    rig.auraHalo.alpha = rig.burstGlowTimer > 0 ? 0.95 : baseHaloAlpha;

    // Continuous Form 2 drifting emerald leaves & Form 3 rising golden castle sparkles!
    if (!this.reducedMotion && (isForm2 || isForm3 || isBonusHero)) {
      rig.ambientEmitAccum += dt;
      const emitInterval = isForm3 || isBonusHero ? 0.18 : 0.44;
      if (rig.ambientEmitAccum >= emitInterval) {
        rig.ambientEmitAccum = 0;
        const pal = POT_PALETTE[rig.id];
        this.spawnParticle({
          x: rig.baseX + (Math.random() - 0.5) * rig.nicheW * 0.65,
          y: rig.baseY - this.height * (0.14 + Math.random() * 0.45),
          vx: (Math.random() - 0.5) * 18,
          vy: -24 - Math.random() * 28,
          gravity: -4,
          life: 0.85 + Math.random() * 0.6,
          startScale: isForm3 ? 0.24 + Math.random() * 0.16 : 0.18 + Math.random() * 0.1,
          endScale: 0.02,
          tint: isForm3 ? pal.bright : 0x6ee7b7,
          tex: isForm3 ? this.starTex : this.leafTex,
          addBlend: isForm3,
        });
      }
    }
  }

  private updateFlyingBeans(dt: number): void {
    for (let i = this.flyingBeans.length - 1; i >= 0; i -= 1) {
      const fb = this.flyingBeans[i];
      fb.elapsed += dt;
      const rawT = Math.min(1, fb.elapsed / fb.duration);
      // Smooth ease-out-cubic progression along cubic Bezier curve
      const u = 1 - Math.pow(1 - rawT, 2.4);
      const inv = 1 - u;

      const x =
        inv * inv * inv * fb.p0x +
        3 * inv * inv * u * fb.p1x +
        3 * inv * u * u * fb.p2x +
        u * u * u * fb.p3x;
      const y =
        inv * inv * inv * fb.p0y +
        3 * inv * inv * u * fb.p1y +
        3 * inv * u * u * fb.p2y +
        u * u * u * fb.p3y;

      fb.sprite.position.set(x, y);
      fb.glow.position.set(x, y);

      // Arc swell peak mid-flight + graceful spin
      const apexBoost = 1 + Math.sin(rawT * Math.PI) * 0.32;
      fb.sprite.rotation += dt * 7.5;
      fb.glow.scale.set(0.38 * apexBoost);

      // Continuous fairy-dust trail sparkles
      fb.trailAccum += dt;
      if (!this.reducedMotion && fb.trailAccum >= 0.024) {
        fb.trailAccum = 0;
        const pal = POT_PALETTE[fb.potId];
        this.spawnParticle({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 26,
          vy: (Math.random() - 0.5) * 26 + 10,
          gravity: 22,
          life: 0.42 + Math.random() * 0.22,
          startScale: 0.26,
          endScale: 0.02,
          tint: Math.random() > 0.4 ? pal.bright : pal.main,
          tex: this.starTex,
          addBlend: true,
        });
      }

      if (rawT >= 1) {
        // Impact! Clean up flying sprites and fire the juicy "ดุ๊งๆ" bounce!
        fb.sprite.destroy();
        fb.glow.destroy();
        this.flyingBeans.splice(i, 1);

        const rig = this.rigs.get(fb.potId);
        if (rig) {
          rig.currentForm = fb.nextForm;
          rig.structScaleSpring.target = FORM_SCALE_BY_STAGE[fb.nextForm];
          // Signature "ดุ๊งๆ" squash-and-stretch impact bounce!
          rig.structSquashSpring.velocity -= 4.2;
          rig.structScaleSpring.velocity += 2.8;
          rig.charSquashSpring.velocity -= 3.6;
          rig.charScaleSpring.velocity += 2.1;
          rig.jumpOffsetSpring.velocity -= 130;

          if (fb.triggeredBurst) {
            this.celebrateBurst([fb.potId]);
          } else {
            this.spawnShockwave(
              rig.baseX,
              rig.baseY - this.height * 0.3,
              POT_PALETTE[fb.potId].bright,
              rig.nicheW * 0.65,
            );
            this.spawnBurstParticles(
              rig.baseX,
              rig.baseY - this.height * 0.3,
              fb.potId,
              20,
              false,
            );
          }
        }

        this.options.onBeanImpact?.(fb.potId, fb.nextForm, fb.triggeredBurst);
        fb.resolve();
      }
    }
  }

  private spawnShockwave(cx: number, cy: number, color: number, maxRadius: number): void {
    const gfx = new Graphics();
    this.fxLayer.addChild(gfx);
    this.shockwaves.push({
      gfx,
      cx,
      cy,
      color,
      elapsed: 0,
      duration: 0.56,
      maxRadius,
    });
  }

  private updateShockwaves(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
      const sw = this.shockwaves[i];
      sw.elapsed += dt;
      const p = Math.min(1, sw.elapsed / sw.duration);
      const ease = 1 - Math.pow(1 - p, 3);
      const r = 10 + ease * sw.maxRadius;
      const alpha = (1 - p) * 0.78;

      sw.gfx.clear();
      sw.gfx.circle(sw.cx, sw.cy, r);
      sw.gfx.stroke({ color: sw.color, width: Math.max(1.5, 6 * (1 - p)), alpha });
      sw.gfx.circle(sw.cx, sw.cy, r * 0.76);
      sw.gfx.stroke({ color: 0xfffbeb, width: Math.max(1, 3 * (1 - p)), alpha: alpha * 0.75 });

      if (p >= 1) {
        sw.gfx.destroy();
        this.shockwaves.splice(i, 1);
      }
    }
  }

  private spawnBurstParticles(
    cx: number,
    cy: number,
    potId: PotId,
    count: number,
    celebratory: boolean,
  ): void {
    const pal = POT_PALETTE[potId];
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = (celebratory ? 95 : 55) + Math.random() * (celebratory ? 130 : 85);
      const pick = Math.random();
      const tex = celebratory && pick > 0.66 ? this.featherTex : pick > 0.3 ? this.starTex : this.leafTex;
      const tint = tex === this.leafTex ? 0x34d399 : pick > 0.5 ? pal.bright : pal.main;

      this.spawnParticle({
        x: cx + (Math.random() - 0.5) * 14,
        y: cy + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (celebratory ? 65 : 30),
        gravity: celebratory ? 180 : 120,
        life: 0.65 + Math.random() * 0.55,
        startScale: celebratory ? 0.38 : 0.28,
        endScale: 0.04,
        tint,
        tex,
        addBlend: tex === this.starTex,
      });
    }
  }

  private spawnParticle(cfg: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    gravity: number;
    life: number;
    startScale: number;
    endScale: number;
    tint: number;
    tex: Texture;
    addBlend: boolean;
  }): void {
    const p = this.particles.find((item) => !item.active);
    if (!p) return;
    p.active = true;
    p.life = 0;
    p.maxLife = cfg.life;
    p.vx = cfg.vx;
    p.vy = cfg.vy;
    p.gravity = cfg.gravity;
    p.rotSpeed = (Math.random() - 0.5) * 5.2;
    p.startScale = cfg.startScale;
    p.endScale = cfg.endScale;

    p.sprite.texture = cfg.tex;
    p.sprite.tint = cfg.tint;
    p.sprite.blendMode = cfg.addBlend ? 'add' : 'normal';
    p.sprite.position.set(cfg.x, cfg.y);
    p.sprite.rotation = Math.random() * Math.PI * 2;
    p.sprite.scale.set(cfg.startScale);
    p.sprite.alpha = 1;
    p.sprite.visible = true;
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      const t = Math.min(1, p.life / p.maxLife);
      p.vy += p.gravity * dt;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.rotation += p.rotSpeed * dt;
      const s = p.startScale + (p.endScale - p.startScale) * t;
      p.sprite.scale.set(s);
      p.sprite.alpha = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;

      if (t >= 1) {
        p.active = false;
        p.sprite.visible = false;
      }
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.ready = false;
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    for (const fb of this.flyingBeans) {
      fb.resolve();
    }
    this.flyingBeans = [];
    this.shockwaves = [];
    this.rigs.clear();
    this.clouds = [];
    this.particles = [];
    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
  }
}
