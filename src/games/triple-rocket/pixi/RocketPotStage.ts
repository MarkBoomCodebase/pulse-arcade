import { Application, Container, Graphics, Sprite, Text, TextStyle, Texture } from 'pixi.js';
import type { Locale } from '../../../core/contracts';
import type { RocketId, RocketStage, RocketVisualState } from '../math/types';
import {
  createCometStreakTexture,
  createElectricSparkTexture,
  createFireworkStarTexture,
  createNightSkyFallbackTexture,
  createPyroGlowTexture,
  createPyroSunbeamTexture,
  loadTextureSafe,
  prefersReducedMotion,
  ROCKET_ASSETS,
  ROCKET_GOLD,
  ROCKET_GOLD_BRIGHT,
  ROCKET_PALETTE,
} from './rocketTextures';

const ROCKET_ORDER: readonly RocketId[] = ['purple', 'red', 'green'] as const;

const STAGE_SCALE_BY_TIER: Readonly<Record<RocketStage, number>> = {
  1: 0.72,
  2: 0.96,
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

interface PyroParticle {
  sprite: Sprite;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  rotSpeed: number;
  alignVelocity: boolean;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  active: boolean;
}

interface FlyingRocketArc {
  sprite: Sprite;
  glow: Sprite;
  rocketId: RocketId;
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
  nextStage: RocketStage;
  triggeredPop: boolean;
  trailAccum: number;
  resolve: () => void;
}

interface PyroShockwave {
  gfx: Graphics;
  cx: number;
  cy: number;
  color: number;
  elapsed: number;
  duration: number;
  maxRadius: number;
}

interface RocketRig {
  id: RocketId;
  index: number;
  root: Container;
  sunbeamFan: Sprite;
  auraHalo: Sprite;
  fuseGlow: Sprite;
  shadowGfx: Graphics;
  rocketWrap: Container;
  spriteStage1: Sprite;
  spriteStage3: Sprite;
  alphaStage1: number;
  alphaStage3: number;
  plateWrap: Container;
  plateBg: Graphics;
  plateText: Text;
  currentStage: RocketStage;
  phaseOffset: number;
  scaleSpring: DampedSpring;
  squashSpring: DampedSpring;
  jumpSpring: DampedSpring;
  popGlowTimer: number;
  sparkAccum: number;
  bonusDimTarget: number;
  bonusDimCurrent: number;
  baseX: number;
  baseY: number;
  colW: number;
  rocketBoxH: number;
}

export interface RocketPotStageOptions {
  initialRockets?: Record<RocketId, RocketVisualState>;
  locale?: Locale;
  onRocketImpact?: (rocketId: RocketId, nextStage: RocketStage, triggeredPop: boolean) => void;
}

/**
 * Epic 60fps Pyrotechnic 3-Rocket Nocturnal Palace Stage for TRIPLE ROCKET FORTUNE (`PLS-011`).
 *
 * - Renders `stage-sky.jpg` cover-scaled cleanly across tall Honor Magic V3 elastic stages & desktop,
 *   plus ambient distant night-sky fireworks.
 * - Hosts 3 massive vertical sparkling rockets:
 *   - Left (`purple`): **ULTRA SPINS** (Royal Violet-Gold Phoenix Rocket)
 *   - Center (`red`): **DOUBLE UP** (Blazing Crimson-Gold Dragon Rocket)
 *   - Right (`green`): **EXTRA SPINS** (Luminous Emerald-Gold Jade-Lion Rocket)
 * - Unmistakable 3-stage escalation (`0.72` Lit Fuse → `0.96` Blazing Cluster → `1.22` Sparkling Overdrive)
 *   with nonstop electric white-gold sparkling showers, rotating golden sunbeams, excited tremor,
 *   bold glowing feature nameplates, cubic Bezier comet fly-ups with "ดุ๊งๆ" damped-spring recoil,
 *   and massive 120+ particle multi-wave TRIPLE POP firework barrages!
 */
export class RocketPotStage {
  private readonly hostEl: HTMLElement;
  private readonly options: RocketPotStageOptions;
  private app: Application | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private destroyed = false;
  private ready = false;
  private reducedMotion = prefersReducedMotion();

  private locale: Locale = 'en';
  private width = 440;
  private height = 240;
  private clockSec = 0;

  // Scene layer stack
  private bgLayer = new Container();
  private skyFxLayer = new Container();
  private rocketLayer = new Container();
  private plateLayer = new Container();
  private pyroLayer = new Container();
  private flyLayer = new Container();

  private backdropSprite: Sprite | null = null;
  private rigs = new Map<RocketId, RocketRig>();
  private flyingRockets: FlyingRocketArc[] = [];
  private shockwaves: PyroShockwave[] = [];
  private particles: PyroParticle[] = [];
  private skyParticles: PyroParticle[] = [];

  // Textures
  private sparkTex: Texture = Texture.WHITE;
  private cometTex: Texture = Texture.WHITE;
  private starTex: Texture = Texture.WHITE;
  private sunbeamTex: Texture = Texture.WHITE;
  private glowByRocket: Record<RocketId, Texture> = {
    purple: Texture.WHITE,
    red: Texture.WHITE,
    green: Texture.WHITE,
  };
  private tokenTextures: Record<RocketId, Texture> = {
    purple: Texture.WHITE,
    red: Texture.WHITE,
    green: Texture.WHITE,
  };
  private stage1Textures: Record<RocketId, Texture> = {
    purple: Texture.WHITE,
    red: Texture.WHITE,
    green: Texture.WHITE,
  };
  private stage3Textures: Record<RocketId, Texture> = {
    purple: Texture.WHITE,
    red: Texture.WHITE,
    green: Texture.WHITE,
  };

  private pendingSnapshot: Record<RocketId, RocketVisualState> | null = null;
  private bonusActive = false;
  private bonusActiveRockets = new Set<RocketId>();
  private distantFireworkTimer = 0.8;

  constructor(hostEl: HTMLElement, options: RocketPotStageOptions = {}) {
    this.hostEl = hostEl;
    this.options = options;
    this.locale = options.locale ?? 'en';
    if (options.initialRockets) {
      this.pendingSnapshot = options.initialRockets;
    }
    void this.init();
  }

  private async init(): Promise<void> {
    if (this.destroyed) return;
    const rect = this.hostEl.getBoundingClientRect();
    this.width = Math.max(280, Math.round(rect.width || 440));
    this.height = Math.max(140, Math.round(rect.height || 240));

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

    // Procedural pyro textures immediately ready on frame 0
    this.sparkTex = createElectricSparkTexture(64);
    this.cometTex = createCometStreakTexture(96, 24);
    this.starTex = createFireworkStarTexture(80);
    this.sunbeamTex = createPyroSunbeamTexture(256);

    for (const id of ROCKET_ORDER) {
      const pal = ROCKET_PALETTE[id];
      this.glowByRocket[id] = createPyroGlowTexture(pal.main, 160);
      this.tokenTextures[id] = createPyroGlowTexture(pal.main, 64);
      this.stage1Textures[id] = createPyroGlowTexture(pal.main, 128);
      this.stage3Textures[id] = createPyroGlowTexture(pal.bright, 160);
    }

    app.stage.addChild(
      this.bgLayer,
      this.skyFxLayer,
      this.rocketLayer,
      this.plateLayer,
      this.pyroLayer,
      this.flyLayer,
    );

    this.buildBackdrop();
    this.buildRocketRigs();
    this.initParticlePool(this.pyroLayer, this.particles, 240);
    this.initParticlePool(this.skyFxLayer, this.skyParticles, 96);
    this.layoutScene();

    if (this.pendingSnapshot) {
      this.syncRockets(this.pendingSnapshot, { immediate: true });
    }

    this.ready = true;

    app.ticker.add((ticker) => {
      const dt = Math.min(0.05, ticker.deltaMS / 1000);
      this.update(dt);
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize();
      });
      this.resizeObserver.observe(this.hostEl);
    }

    void this.loadPyroAssets();
  }

  private buildBackdrop(): void {
    const fallback = createNightSkyFallbackTexture(640, 360);
    const sprite = new Sprite(fallback);
    sprite.anchor.set(0.5);
    this.backdropSprite = sprite;
    this.bgLayer.addChild(sprite);
  }

  private buildRocketRigs(): void {
    ROCKET_ORDER.forEach((id, index) => {
      const pal = ROCKET_PALETTE[id];
      const root = new Container();

      // Rotating 24K golden sunbeam fan behind Stage 3 Sparkling Overdrive rocket
      const sunbeamFan = new Sprite(this.sunbeamTex);
      sunbeamFan.anchor.set(0.5);
      sunbeamFan.tint = id === 'purple' ? 0xf5d0fe : id === 'green' ? 0xbfffe0 : 0xffe891;
      sunbeamFan.alpha = 0;
      sunbeamFan.blendMode = 'add';

      // Blazing color-matched pyro aura halo
      const auraHalo = new Sprite(this.glowByRocket[id]);
      auraHalo.anchor.set(0.5);
      auraHalo.alpha = 0.48;
      auraHalo.blendMode = 'add';

      // Bright electric spark core right at the rocket's fuse tip
      const fuseGlow = new Sprite(this.sparkTex);
      fuseGlow.anchor.set(0.5);
      fuseGlow.blendMode = 'add';
      fuseGlow.tint = ROCKET_GOLD_BRIGHT;
      fuseGlow.alpha = 0.85;

      // Ground glow contact ellipse
      const shadowGfx = new Graphics();

      // Rocket container (crossfades smoothly between Stage 1 & Stage 3 hero art)
      const rocketWrap = new Container();
      const spriteStage1 = new Sprite(this.stage1Textures[id]);
      const spriteStage3 = new Sprite(this.stage3Textures[id]);
      spriteStage1.anchor.set(0.5, 0.96);
      spriteStage3.anchor.set(0.5, 0.96);
      spriteStage1.alpha = 1;
      spriteStage3.alpha = 0;
      rocketWrap.addChild(spriteStage1, spriteStage3, fuseGlow);

      // Bold Glowing Casino Feature Nameplate (ULTRA SPINS / DOUBLE UP / EXTRA SPINS)
      const plateWrap = new Container();
      const plateBg = new Graphics();
      const plateText = new Text({
        text: this.locale === 'th' ? pal.badgeTh : pal.badgeEn,
        style: new TextStyle({
          fontFamily: '"Cinzel", "Kanit", "Trebuchet MS", system-ui, sans-serif',
          fontSize: 12,
          fontWeight: '900',
          fill: '#FFFCE6',
          stroke: { color: '#14050C', width: 3.5 },
          letterSpacing: 0.6,
          align: 'center',
        }),
      });
      plateText.anchor.set(0.5);
      plateWrap.addChild(plateBg, plateText);
      this.plateLayer.addChild(plateWrap);

      root.addChild(sunbeamFan, auraHalo, shadowGfx, rocketWrap);
      this.rocketLayer.addChild(root);

      const rig: RocketRig = {
        id,
        index,
        root,
        sunbeamFan,
        auraHalo,
        fuseGlow,
        shadowGfx,
        rocketWrap,
        spriteStage1,
        spriteStage3,
        alphaStage1: 1,
        alphaStage3: 0,
        plateWrap,
        plateBg,
        plateText,
        currentStage: 1,
        phaseOffset: index * 2.1,
        scaleSpring: {
          value: STAGE_SCALE_BY_TIER[1],
          velocity: 0,
          target: STAGE_SCALE_BY_TIER[1],
          stiffness: 220,
          damping: 12,
        },
        squashSpring: { value: 1, velocity: 0, target: 1, stiffness: 270, damping: 13 },
        jumpSpring: { value: 0, velocity: 0, target: 0, stiffness: 190, damping: 11.5 },
        popGlowTimer: 0,
        sparkAccum: index * 0.1,
        bonusDimTarget: 1,
        bonusDimCurrent: 1,
        baseX: 0,
        baseY: 0,
        colW: 120,
        rocketBoxH: 140,
      };
      this.rigs.set(id, rig);
    });
  }

  private initParticlePool(target: Container, pool: PyroParticle[], count: number): void {
    for (let i = 0; i < count; i += 1) {
      const sp = new Sprite(this.sparkTex);
      sp.anchor.set(0.5);
      sp.visible = false;
      target.addChild(sp);
      pool.push({
        sprite: sp,
        vx: 0,
        vy: 0,
        gravity: 0,
        drag: 0,
        rotSpeed: 0,
        alignVelocity: false,
        life: 0,
        maxLife: 1,
        startScale: 0.4,
        endScale: 0,
        active: false,
      });
    }
  }

  private async loadPyroAssets(): Promise<void> {
    const tasks: Array<Promise<void>> = [
      loadTextureSafe(ROCKET_ASSETS.stageSky).then((tex) => {
        if (tex && this.backdropSprite && !this.destroyed) {
          this.backdropSprite.texture = tex;
          this.layoutBackdrop();
        }
      }),
      ...ROCKET_ORDER.map((id) => {
        const pal = ROCKET_PALETTE[id];
        return Promise.all([
          loadTextureSafe(pal.stage1Asset).then((tex) => {
            if (tex && !this.destroyed) {
              this.stage1Textures[id] = tex;
              const rig = this.rigs.get(id);
              if (rig) {
                rig.spriteStage1.texture = tex;
                this.layoutRocketRig(rig);
              }
            }
          }),
          loadTextureSafe(pal.stage3Asset).then((tex) => {
            if (tex && !this.destroyed) {
              this.stage3Textures[id] = tex;
              const rig = this.rigs.get(id);
              if (rig) {
                rig.spriteStage3.texture = tex;
                this.layoutRocketRig(rig);
              }
            }
          }),
          loadTextureSafe(pal.tokenAsset).then((tex) => {
            if (tex && !this.destroyed) {
              this.tokenTextures[id] = tex;
            }
          }),
        ]).then(() => undefined);
      }),
    ];
    await Promise.allSettled(tasks);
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
      this.layoutRocketRig(rig);
    }
  }

  private layoutBackdrop(): void {
    const bg = this.backdropSprite;
    if (!bg) return;
    const tw = Math.max(1, bg.texture.width);
    const th = Math.max(1, bg.texture.height);
    const scale = Math.max(this.width / tw, this.height / th) * 1.03;
    const isTall = this.height / Math.max(1, this.width) >= 0.65;
    bg.anchor.set(0.5, isTall ? 0.54 : 0.5);
    bg.scale.set(scale);
    bg.position.set(this.width * 0.5, this.height * (isTall ? 0.54 : 0.5));
  }

  private layoutRocketRig(rig: RocketRig): void {
    const pal = ROCKET_PALETTE[rig.id];
    const colFrac = rig.index === 0 ? 0.18 : rig.index === 1 ? 0.5 : 0.82;
    const colW = this.width / 3.02;
    const isTallStage = this.height >= colW * 1.3;

    rig.colW = colW;
    rig.baseX = this.width * colFrac;
    rig.baseY = this.height * 0.96;
    rig.root.position.set(rig.baseX, rig.baseY);

    // Base shadow / pedestal radiance
    rig.shadowGfx.clear();
    rig.shadowGfx.ellipse(0, 0, colW * 0.36, Math.max(6, colW * 0.08));
    rig.shadowGfx.fill({ color: pal.main, alpha: 0.28 });
    rig.shadowGfx.position.set(0, -1);

    // Reserve crisp top band for the glowing Feature Nameplate so it NEVER clips or overlaps!
    const plateH = Math.max(20, Math.min(44, Math.round(colW * 0.2)));
    const plateW = Math.min(colW * 0.94, Math.max(106, colW * 0.92));
    const fontSize = Math.max(10, Math.min(22, Math.round(colW * 0.095)));

    rig.plateText.text = this.locale === 'th' ? pal.badgeTh : pal.badgeEn;
    rig.plateText.style.fontSize = fontSize;
    this.redrawNameplate(rig, plateW, plateH);
    rig.plateWrap.position.set(rig.baseX, Math.max(plateH * 0.5 + 5, this.height * 0.09));

    // Towering vertical rocket sizing scaled cleanly below the nameplate
    const availH = Math.max(84, rig.baseY - (rig.plateWrap.y + plateH * 0.6) - 6);
    const maxW = colW * 0.94;
    const maxH = isTallStage ? availH * 0.78 : availH * 0.74;
    rig.rocketBoxH = Math.min(maxW * 1.18, maxH);

    for (const sp of [rig.spriteStage1, rig.spriteStage3]) {
      const tw = Math.max(1, sp.texture.width);
      const th = Math.max(1, sp.texture.height);
      const fit = Math.min(maxW / tw, maxH / th);
      sp.scale.set(fit);
    }

    // Fuse electric core sits right near top-center tip of the rocket
    const renderedH = Math.max(1, rig.spriteStage3.texture.height) * rig.spriteStage3.scale.y;
    rig.fuseGlow.position.set(0, -renderedH * 0.9);
    const fuseFit = Math.max(24, colW * 0.32) / Math.max(1, rig.fuseGlow.texture.width);
    rig.fuseGlow.scale.set(fuseFit);

    // Pyro halo & rotating golden sunbeam fan centered behind rocket torso
    const haloScale = (colW * 1.48) / Math.max(1, rig.auraHalo.texture.width);
    rig.auraHalo.scale.set(haloScale);
    rig.auraHalo.position.set(0, -renderedH * 0.52);

    const beamScale = (colW * 1.72) / Math.max(1, rig.sunbeamFan.texture.width);
    rig.sunbeamFan.scale.set(beamScale);
    rig.sunbeamFan.position.set(0, -renderedH * 0.56);
  }

  private redrawNameplate(rig: RocketRig, w: number, h: number): void {
    const pal = ROCKET_PALETTE[rig.id];
    const isHot = rig.currentStage === 3 || rig.popGlowTimer > 0;
    const g = rig.plateBg;
    g.clear();
    const hw = w * 0.5;
    const hh = h * 0.5;
    const cut = Math.max(6, Math.round(h * 0.28));

    // Octagonal luxury Vegas casino badge plaque
    g.poly([
      -hw + cut, -hh,
      hw - cut, -hh,
      hw, -hh + cut,
      hw, hh - cut,
      hw - cut, hh,
      -hw + cut, hh,
      -hw, hh - cut,
      -hw, -hh + cut,
    ]);
    g.fill({ color: isHot ? pal.plateFill : 0x160718, alpha: 0.94 });
    g.stroke({
      color: isHot ? ROCKET_GOLD : pal.plateBorder,
      width: isHot ? 2.4 : 1.7,
      alpha: 0.96,
    });
  }

  // ============================================================================
  // PUBLIC CONTROLLER API
  // ============================================================================

  public setLocale(locale: Locale): void {
    if (this.locale === locale) return;
    this.locale = locale;
    if (!this.ready) return;
    for (const rig of this.rigs.values()) {
      this.layoutRocketRig(rig);
    }
  }

  public syncRockets(
    snapshot: Record<RocketId, RocketVisualState>,
    opts?: { immediate?: boolean },
  ): void {
    this.pendingSnapshot = snapshot;
    if (!this.ready) return;

    for (const id of ROCKET_ORDER) {
      const rig = this.rigs.get(id);
      const snap = snapshot[id];
      if (!rig || !snap) continue;

      const prevStage = rig.currentStage;
      rig.currentStage = snap.stage;
      const targetScale = STAGE_SCALE_BY_TIER[snap.stage];
      rig.scaleSpring.target = targetScale;

      if (opts?.immediate) {
        rig.scaleSpring.value = targetScale;
        rig.scaleSpring.velocity = 0;
        rig.alphaStage1 = snap.stage === 1 ? 1 : 0;
        rig.alphaStage3 = snap.stage === 1 ? 0 : 1;
        rig.spriteStage1.alpha = rig.alphaStage1;
        rig.spriteStage3.alpha = rig.alphaStage3;
      } else if (snap.stage > prevStage) {
        rig.scaleSpring.velocity += 3.0;
        rig.squashSpring.velocity -= 2.8;
        rig.jumpSpring.velocity -= 125;
        this.spawnPyroExplosion(rig.baseX, rig.baseY - rig.rocketBoxH * 0.72, id, 28, false);
      }

      this.layoutRocketRig(rig);
    }
  }

  /**
   * Launches a gleaming Rocket token along a silky cubic Bezier comet arc from the reels
   * up into the target Rocket, firing juicy "ดุ๊งๆ" recoil + sparks + optional TRIPLE POP burst!
   */
  public playRocketFlyUp(
    rocketId: RocketId,
    startNormX: number,
    nextStage: RocketStage,
    triggeredPop: boolean,
  ): Promise<void> {
    if (!this.ready || this.destroyed) return Promise.resolve();
    const rig = this.rigs.get(rocketId);
    if (!rig) return Promise.resolve();

    return new Promise<void>((resolve) => {
      const startX = Math.max(20, Math.min(this.width - 20, startNormX * this.width));
      const startY = this.height + 16;
      const endX = rig.baseX;
      const endY = rig.baseY - rig.rocketBoxH * 0.56;

      const midX = (startX + endX) * 0.5;
      const curvePull = (startX < endX ? -1 : 1) * Math.min(54, Math.abs(endX - startX) * 0.3 + 20);
      const p1x = startX + curvePull * 0.65;
      const p1y = startY - this.height * 0.5;
      const p2x = midX + curvePull * 0.35;
      const p2y = Math.min(endY - 30, this.height * 0.16);

      const glow = new Sprite(this.glowByRocket[rocketId]);
      glow.anchor.set(0.5);
      glow.blendMode = 'add';
      glow.scale.set(0.48);
      glow.alpha = 0.92;
      glow.position.set(startX, startY);

      const sprite = new Sprite(this.tokenTextures[rocketId]);
      sprite.anchor.set(0.5);
      const targetPx = Math.max(32, Math.min(52, this.width * 0.105));
      const fit = targetPx / Math.max(1, Math.max(sprite.texture.width, sprite.texture.height));
      sprite.scale.set(fit);
      sprite.position.set(startX, startY);

      this.flyLayer.addChild(glow, sprite);

      this.flyingRockets.push({
        sprite,
        glow,
        rocketId,
        p0x: startX,
        p0y: startY,
        p1x,
        p1y,
        p2x,
        p2y,
        p3x: endX,
        p3y: endY,
        elapsed: 0,
        duration: this.reducedMotion ? 0.16 : 0.44,
        nextStage,
        triggeredPop,
        trailAccum: 0,
        resolve,
      });
    });
  }

  /**
   * Fires a MASSIVE multi-wave pyrotechnic firework explosion (120+ glittering sparks on TRIPLE POP!).
   */
  public celebratePop(rocketIds: RocketId[]): void {
    if (!this.ready || this.destroyed) return;
    const isTriple = rocketIds.length >= 2;
    const countPerRocket = isTriple ? 44 : 58;

    for (const id of rocketIds) {
      const rig = this.rigs.get(id);
      if (!rig) continue;
      const pal = ROCKET_PALETTE[id];
      rig.popGlowTimer = 1.9;
      rig.scaleSpring.velocity += 3.8;
      rig.squashSpring.velocity -= 3.6;
      rig.jumpSpring.velocity -= 210;

      const burstY = rig.baseY - rig.rocketBoxH * 0.65;
      this.spawnShockwave(rig.baseX, burstY, pal.main, rig.colW * 1.35);
      this.spawnShockwave(rig.baseX, burstY, ROCKET_GOLD, rig.colW * 0.95);
      this.spawnPyroExplosion(rig.baseX, burstY, id, countPerRocket, true);
    }

    if (isTriple) {
      // Center celebratory golden crown firework shell!
      this.spawnShockwave(this.width * 0.5, this.height * 0.36, ROCKET_GOLD_BRIGHT, this.width * 0.46);
      this.spawnPyroExplosion(this.width * 0.5, this.height * 0.34, 'red', 42, true);
    }
  }

  public setBonusMode(active: boolean, activeRockets: RocketId[] = []): void {
    this.bonusActive = active;
    this.bonusActiveRockets = new Set(activeRockets);
    for (const rig of this.rigs.values()) {
      if (!active) {
        rig.bonusDimTarget = 1;
      } else {
        rig.bonusDimTarget = this.bonusActiveRockets.has(rig.id) ? 1 : 0.36;
      }
    }
  }

  public onBeat(strength: number): void {
    if (!this.ready || this.reducedMotion) return;
    for (const rig of this.rigs.values()) {
      const amp = rig.currentStage === 3 ? 0.52 : 0.24;
      rig.squashSpring.velocity -= strength * amp;
    }
  }

  public getRocketScreenPos(id: RocketId): { x: number; y: number; normX: number } {
    const rig = this.rigs.get(id);
    if (!rig) return { x: this.width * 0.5, y: this.height * 0.5, normX: 0.5 };
    return {
      x: rig.baseX,
      y: rig.baseY - rig.rocketBoxH * 0.55,
      normX: rig.baseX / Math.max(1, this.width),
    };
  }

  // ============================================================================
  // 60FPS PYROTECHNIC ANIMATION LOOP
  // ============================================================================

  private update(dt: number): void {
    if (this.destroyed) return;
    this.clockSec += dt;

    // 1. Ambient distant palace night-sky fireworks
    if (!this.reducedMotion) {
      this.distantFireworkTimer -= dt;
      if (this.distantFireworkTimer <= 0) {
        this.distantFireworkTimer = 1.45 + Math.random() * 1.35;
        this.spawnDistantSkyFirework();
      }
    }

    // 2. Three Massive Vertical Sparkling Rockets
    for (const rig of this.rigs.values()) {
      this.updateRocketRig(rig, dt);
    }

    // 3. Cubic Bezier Flying Rocket Comets
    this.updateFlyingRockets(dt);

    // 4. Firework Shockwaves & Particle Pools
    this.updateShockwaves(dt);
    this.updateParticles(this.skyParticles, dt);
    this.updateParticles(this.particles, dt);
  }

  private updateRocketRig(rig: RocketRig, dt: number): void {
    const t = this.clockSec;
    const isStage3 = rig.currentStage === 3;
    const isStage2 = rig.currentStage === 2;
    const isBonusHero = this.bonusActive && this.bonusActiveRockets.has(rig.id);
    const pal = ROCKET_PALETTE[rig.id];

    // Smooth highlight/dim during Hold & Win
    rig.bonusDimCurrent += (rig.bonusDimTarget - rig.bonusDimCurrent) * Math.min(1, dt * 7);
    rig.root.alpha = rig.bonusDimCurrent;
    rig.plateWrap.alpha = 0.45 + rig.bonusDimCurrent * 0.55;

    // Crossfade Stage 1 -> Stage 2/3 art smoothly
    const targetS1 = rig.currentStage === 1 ? 1 : 0;
    const targetS3 = rig.currentStage === 1 ? 0 : 1;
    const fadeSpeed = this.reducedMotion ? 16 : 6.5;
    rig.alphaStage1 += (targetS1 - rig.alphaStage1) * Math.min(1, dt * fadeSpeed);
    rig.alphaStage3 += (targetS3 - rig.alphaStage3) * Math.min(1, dt * fadeSpeed);
    rig.spriteStage1.alpha = rig.alphaStage1;
    rig.spriteStage1.visible = rig.alphaStage1 > 0.01;
    rig.spriteStage3.alpha = rig.alphaStage3;
    rig.spriteStage3.visible = rig.alphaStage3 > 0.01;

    // 2nd-order damped harmonic springs ("ดุ๊งๆ" recoil + joyful vertical bounce)
    const sc = stepSpring(rig.scaleSpring, dt);
    const sq = stepSpring(rig.squashSpring, dt);
    const jumpY = stepSpring(rig.jumpSpring, dt);

    // Organic sway + excited Stage 3 ignition tremor!
    const swaySpeed = isStage3 || isBonusHero ? 4.8 : isStage2 ? 3.2 : 2.1;
    const swayRot = this.reducedMotion
      ? 0
      : Math.sin(t * swaySpeed + rig.phaseOffset) * (isStage3 ? 0.036 : 0.018);
    const tremorX =
      !this.reducedMotion && (isStage3 || rig.popGlowTimer > 0)
        ? Math.sin(t * 32 + rig.phaseOffset) * (rig.popGlowTimer > 0 ? 2.8 : 1.35)
        : 0;
    const floatY = this.reducedMotion ? 0 : Math.sin(t * (swaySpeed * 0.85) + rig.phaseOffset) * (isStage3 ? 3.5 : 1.8);

    rig.rocketWrap.position.set(tremorX, floatY + jumpY * 0.65);
    rig.rocketWrap.rotation = swayRot;
    const scaleX = sc * (2 - sq);
    const scaleY = sc * sq;
    rig.rocketWrap.scale.set(
      Math.max(0.5, Math.min(1.65, scaleX)),
      Math.max(0.5, Math.min(1.65, scaleY)),
    );

    // Nameplate subtle golden excitement pulse on Stage 3 / Pop
    const plateScale =
      !this.reducedMotion && (isStage3 || rig.popGlowTimer > 0 || isBonusHero)
        ? 1.03 + 0.04 * Math.sin(t * 6.5 + rig.phaseOffset)
        : 1;
    rig.plateWrap.scale.set(plateScale);

    // Sunbeams & Blazing Pyro Halo
    if (rig.popGlowTimer > 0) {
      rig.popGlowTimer = Math.max(0, rig.popGlowTimer - dt);
    }
    const targetBeamAlpha =
      rig.popGlowTimer > 0 ? 0.96 : isStage3 || isBonusHero ? 0.68 : isStage2 ? 0.24 : 0;
    rig.sunbeamFan.alpha += (targetBeamAlpha - rig.sunbeamFan.alpha) * Math.min(1, dt * 5.5);
    if (!this.reducedMotion && rig.sunbeamFan.alpha > 0.01) {
      rig.sunbeamFan.rotation += dt * (rig.popGlowTimer > 0 ? 1.3 : 0.55);
    }

    const pulse = 0.5 + 0.5 * Math.sin(t * (isStage3 ? 7.5 : 3.2) + rig.phaseOffset);
    rig.auraHalo.alpha =
      rig.popGlowTimer > 0
        ? 0.98
        : isStage3 || isBonusHero
          ? 0.72 + pulse * 0.26
          : isStage2
            ? 0.46 + pulse * 0.16
            : 0.28 + pulse * 0.12;

    // Electric Fuse Tip Flicker
    rig.fuseGlow.alpha = isStage3 ? 0.85 + pulse * 0.15 : isStage2 ? 0.65 + pulse * 0.25 : 0.45 + pulse * 0.3;
    rig.fuseGlow.rotation += dt * (isStage3 ? 6 : 2.5);

    // NONSTOP SPARKLING FUSE FOUNTAINS! (Stage 1 trickle -> Stage 2 twin ember jets -> Stage 3 SPARKLING OVERDRIVE ✨!)
    if (!this.reducedMotion) {
      rig.sparkAccum += dt;
      const emitInterval =
        rig.popGlowTimer > 0 ? 0.018 : isStage3 || isBonusHero ? 0.026 : isStage2 ? 0.062 : 0.15;
      const scaleFactor = Math.max(0.85, Math.min(1.85, this.width / 440));

      while (rig.sparkAccum >= emitInterval) {
        rig.sparkAccum -= emitInterval;
        const tipX = rig.baseX + tremorX + (Math.random() - 0.5) * rig.colW * (isStage3 ? 0.34 : 0.16);
        const tipY = rig.baseY - rig.rocketBoxH * (isStage3 ? 0.92 : isStage2 ? 0.78 : 0.62);

        const spreadAngle = -Math.PI * 0.5 + (Math.random() - 0.5) * (isStage3 ? 1.85 : 1.1);
        const speed = (isStage3 ? 115 : isStage2 ? 78 : 48) + Math.random() * (isStage3 ? 135 : 65);
        const isElectricWhite = Math.random() > 0.36;

        this.spawnParticle(this.particles, {
          x: tipX,
          y: tipY,
          vx: Math.cos(spreadAngle) * speed,
          vy: Math.sin(spreadAngle) * speed,
          gravity: isStage3 ? 210 : 165,
          drag: 0.9,
          life: isStage3 ? 0.52 + Math.random() * 0.38 : 0.38 + Math.random() * 0.25,
          startScale: (isStage3 ? 0.34 : 0.22) * scaleFactor,
          endScale: 0.02,
          tint: isElectricWhite ? 0xfffce8 : Math.random() > 0.45 ? ROCKET_GOLD : pal.main,
          tex: isStage3 && Math.random() > 0.62 ? this.cometTex : this.sparkTex,
          alignVelocity: true,
        });
      }
    }
  }

  private updateFlyingRockets(dt: number): void {
    const scaleFactor = Math.max(0.85, Math.min(1.8, this.width / 440));

    for (let i = this.flyingRockets.length - 1; i >= 0; i -= 1) {
      const fr = this.flyingRockets[i];
      fr.elapsed += dt;
      const rawT = Math.min(1, fr.elapsed / fr.duration);
      const u = 1 - Math.pow(1 - rawT, 2.3);
      const inv = 1 - u;

      const x =
        inv * inv * inv * fr.p0x +
        3 * inv * inv * u * fr.p1x +
        3 * inv * u * u * fr.p2x +
        u * u * u * fr.p3x;
      const y =
        inv * inv * inv * fr.p0y +
        3 * inv * inv * u * fr.p1y +
        3 * inv * u * u * fr.p2y +
        u * u * u * fr.p3y;

      const dx = x - fr.sprite.x;
      const dy = y - fr.sprite.y;
      if (Math.hypot(dx, dy) > 0.5) {
        fr.sprite.rotation = Math.atan2(dy, dx) + Math.PI * 0.5;
      }

      fr.sprite.position.set(x, y);
      fr.glow.position.set(x, y);
      const swell = 1 + Math.sin(rawT * Math.PI) * 0.34;
      fr.glow.scale.set(0.45 * swell);

      // Blazing golden comet trail sparks
      fr.trailAccum += dt;
      if (!this.reducedMotion && fr.trailAccum >= 0.018) {
        fr.trailAccum = 0;
        const pal = ROCKET_PALETTE[fr.rocketId];
        this.spawnParticle(this.particles, {
          x: x + (Math.random() - 0.5) * 6,
          y: y + (Math.random() - 0.5) * 6,
          vx: -dx * 2.5 + (Math.random() - 0.5) * 42,
          vy: -dy * 2.5 + (Math.random() - 0.5) * 42,
          gravity: 95,
          drag: 1.5,
          life: 0.36 + Math.random() * 0.2,
          startScale: 0.34 * scaleFactor,
          endScale: 0.02,
          tint: Math.random() > 0.45 ? ROCKET_GOLD_BRIGHT : pal.main,
          tex: this.sparkTex,
          alignVelocity: false,
        });
      }

      if (rawT >= 1) {
        fr.sprite.destroy();
        fr.glow.destroy();
        this.flyingRockets.splice(i, 1);

        const rig = this.rigs.get(fr.rocketId);
        if (rig) {
          rig.currentStage = fr.nextStage;
          rig.scaleSpring.target = STAGE_SCALE_BY_TIER[fr.nextStage];
          // Juicy "ดุ๊งๆ" damped-spring recoil bounce!
          rig.squashSpring.velocity -= 4.4;
          rig.scaleSpring.velocity += 3.1;
          rig.jumpSpring.velocity -= 140;
          this.layoutRocketRig(rig);

          if (fr.triggeredPop) {
            this.celebratePop([fr.rocketId]);
          } else {
            this.spawnShockwave(
              rig.baseX,
              rig.baseY - rig.rocketBoxH * 0.62,
              ROCKET_PALETTE[fr.rocketId].main,
              rig.colW * 0.72,
            );
            this.spawnPyroExplosion(
              rig.baseX,
              rig.baseY - rig.rocketBoxH * 0.62,
              fr.rocketId,
              24,
              false,
            );
          }
        }

        this.options.onRocketImpact?.(fr.rocketId, fr.nextStage, fr.triggeredPop);
        fr.resolve();
      }
    }
  }

  private spawnDistantSkyFirework(): void {
    const cx = this.width * (0.14 + Math.random() * 0.72);
    const cy = this.height * (0.14 + Math.random() * 0.32);
    const colors = [0xffd24c, 0xc044ff, 0xff2e4d, 0x10f28a];
    const tint = colors[Math.floor(Math.random() * colors.length)];
    const count = 14;
    for (let i = 0; i < count; i += 1) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const spd = 34 + Math.random() * 44;
      this.spawnParticle(this.skyParticles, {
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 52,
        drag: 1.4,
        life: 0.72 + Math.random() * 0.35,
        startScale: 0.22,
        endScale: 0.02,
        tint,
        tex: i % 2 === 0 ? this.cometTex : this.sparkTex,
        alignVelocity: true,
      });
    }
  }

  private spawnPyroExplosion(
    cx: number,
    cy: number,
    rocketId: RocketId,
    count: number,
    massive: boolean,
  ): void {
    const pal = ROCKET_PALETTE[rocketId];
    const scaleFactor = Math.max(0.85, Math.min(1.85, this.width / 440));
    for (let i = 0; i < count; i += 1) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.32;
      const speed = (massive ? 110 : 65) + Math.random() * (massive ? 185 : 105);
      const roll = Math.random();
      const tex = roll < 0.38 ? this.cometTex : roll < 0.7 ? this.starTex : this.sparkTex;
      const tint =
        roll < 0.35 ? 0xfffce8 : roll < 0.68 ? pal.main : ROCKET_GOLD;

      this.spawnParticle(this.particles, {
        x: cx + (Math.random() - 0.5) * 14,
        y: cy + (Math.random() - 0.5) * 14,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - (massive ? 45 : 20),
        gravity: massive ? 210 : 150,
        drag: 1.15,
        life: (massive ? 0.75 : 0.48) + Math.random() * 0.45,
        startScale: (massive ? 0.44 : 0.32) * scaleFactor,
        endScale: 0.02,
        tint,
        tex,
        alignVelocity: tex === this.cometTex,
      });
    }
  }

  private spawnShockwave(cx: number, cy: number, color: number, maxRadius: number): void {
    const gfx = new Graphics();
    this.pyroLayer.addChild(gfx);
    this.shockwaves.push({
      gfx,
      cx,
      cy,
      color,
      elapsed: 0,
      duration: 0.58,
      maxRadius,
    });
  }

  private updateShockwaves(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
      const sw = this.shockwaves[i];
      sw.elapsed += dt;
      const p = Math.min(1, sw.elapsed / sw.duration);
      const ease = 1 - Math.pow(1 - p, 3);
      const r = 12 + ease * sw.maxRadius;
      const alpha = (1 - p) * 0.88;

      sw.gfx.clear();
      sw.gfx.circle(sw.cx, sw.cy, r);
      sw.gfx.stroke({ color: sw.color, width: Math.max(1.5, 7 * (1 - p)), alpha });
      sw.gfx.circle(sw.cx, sw.cy, r * 0.78);
      sw.gfx.stroke({ color: 0xfffce8, width: Math.max(1, 3.5 * (1 - p)), alpha: alpha * 0.8 });

      if (p >= 1) {
        sw.gfx.destroy();
        this.shockwaves.splice(i, 1);
      }
    }
  }

  private spawnParticle(
    pool: PyroParticle[],
    cfg: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      gravity: number;
      drag: number;
      life: number;
      startScale: number;
      endScale: number;
      tint: number;
      tex: Texture;
      alignVelocity: boolean;
    },
  ): void {
    const p = pool.find((item) => !item.active);
    if (!p) return;
    p.active = true;
    p.life = 0;
    p.maxLife = cfg.life;
    p.vx = cfg.vx;
    p.vy = cfg.vy;
    p.gravity = cfg.gravity;
    p.drag = cfg.drag;
    p.rotSpeed = cfg.alignVelocity ? 0 : (Math.random() - 0.5) * 7;
    p.alignVelocity = cfg.alignVelocity;
    p.startScale = cfg.startScale;
    p.endScale = cfg.endScale;

    p.sprite.texture = cfg.tex;
    p.sprite.tint = cfg.tint;
    p.sprite.blendMode = 'add';
    p.sprite.position.set(cfg.x, cfg.y);
    p.sprite.rotation = cfg.alignVelocity ? Math.atan2(cfg.vy, cfg.vx) : Math.random() * Math.PI * 2;
    p.sprite.scale.set(cfg.startScale);
    p.sprite.alpha = 1;
    p.sprite.visible = true;
  }

  private updateParticles(pool: PyroParticle[], dt: number): void {
    for (const p of pool) {
      if (!p.active) continue;
      p.life += dt;
      const t = Math.min(1, p.life / p.maxLife);
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * dt;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      if (p.alignVelocity) {
        p.sprite.rotation = Math.atan2(p.vy, p.vx);
      } else {
        p.sprite.rotation += p.rotSpeed * dt;
      }
      p.sprite.scale.set(p.startScale + (p.endScale - p.startScale) * t);
      p.sprite.alpha = t < 0.14 ? t / 0.14 : 1 - (t - 0.14) / 0.86;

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
    for (const fr of this.flyingRockets) {
      fr.resolve();
    }
    this.flyingRockets = [];
    this.shockwaves = [];
    this.rigs.clear();
    this.particles = [];
    this.skyParticles = [];
    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
  }
}
