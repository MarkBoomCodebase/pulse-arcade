import {
  Application,
  Container,
  Graphics,
  Rectangle,
  Sprite,
  Text,
  TextStyle,
  Texture,
} from 'pixi.js';
import {
  TreasurePileLayer,
  type PixiPileSlotSpec,
} from '../../../core/visual/TreasurePileLayer';
import { GUARDIAN_IDS } from '../config/guardiansConfig';
import type {
  GuardianAnimState,
  GuardianId,
  GuardianVaultState,
  TrinityWinTier,
} from '../types';
import { ParticleEffectController } from './ParticleEffectController';
import {
  GUARDIAN_BRIGHT_COLOR,
  GUARDIAN_HEX_COLOR,
  TRINITY_COLORS,
  TrinityShockwaveFilter,
  createFallbackGuardianPortraitTexture,
  createFallbackStageBgTexture,
  createJadeLotusPetalTexture,
  createRubyFlameShardTexture,
  createSafeTrinityShockwaveFilter,
  createStarSparkTexture,
  createTrinityCoinTexture,
  createTrinityGlowTexture,
  loadTrinityGuardianTextures,
  loadTrinityStageBgTexture,
} from './TrinityShaders';

export interface GuardianStateOptions {
  deltaPoints?: number;
  winTier?: TrinityWinTier;
}

export interface GuardianAnchor {
  x: number;
  y: number;
  normX: number;
  normY: number;
}

interface OrbitProp {
  sprite: Sprite;
  angleOffset: number;
  orbitSpeed: number;
  radiusRatioX: number;
  radiusRatioY: number;
  baseScale: number;
  bobPhase: number;
}

interface FloatingDeltaPop {
  text: Text;
  life: number;
  maxLife: number;
  startY: number;
}

interface GuardianRig {
  id: GuardianId;
  slotIndex: number;
  color: number;
  brightColor: number;
  root: Container;
  auraSprite: Sprite;
  nearCompleteRing: Graphics;
  swirlRing: Graphics;
  haloRing: Graphics;
  portraitWrap: Container;
  portraitMask: Graphics;
  portraitSprite: Sprite;
  eyeShimmerLeft: Sprite;
  eyeShimmerRight: Sprite;
  frameGfx: Graphics;
  rimFlareGfx: Graphics;
  impactRing: Graphics;
  orbitLayer: Container;
  orbitProps: OrbitProp[];
  popLayer: Container;
  activePops: FloatingDeltaPop[];

  state: GuardianAnimState;
  stateElapsed: number;
  isOneAway: boolean;
  winTier: TrinityWinTier;

  // Smooth spring / damped animation scalars
  baseX: number;
  baseY: number;
  radius: number;
  scaleCur: number;
  bounceY: number;
  bounceVel: number;
  rimFlareAlpha: number;
  impactRingProgress: number;
  blinkTimer: number;
  blinkCooldown: number;
  phaseOffset: number;
}

interface SynergyArcState {
  ids: GuardianId[];
  elapsed: number;
  duration: number;
}

const GUARDIAN_SLOT_X: Readonly<Record<GuardianId, number>> = {
  guardian_gold: 0.19,
  guardian_jade: 0.5,
  guardian_crimson: 0.81,
};

const GUARDIAN_SLOT_Y_BIAS: Readonly<Record<GuardianId, number>> = {
  guardian_gold: 0.345,
  guardian_jade: 0.32,
  guardian_crimson: 0.345,
};

const TRINITY_PILE_SLOTS: readonly PixiPileSlotSpec[] = [
  {
    id: 'guardian_gold',
    theme: 'gold',
    color: TRINITY_COLORS.gold,
    brightColor: TRINITY_COLORS.goldBright,
  },
  {
    id: 'guardian_jade',
    theme: 'jade',
    color: TRINITY_COLORS.jade,
    brightColor: TRINITY_COLORS.jadeBright,
  },
  {
    id: 'guardian_crimson',
    theme: 'crimson',
    color: TRINITY_COLORS.crimson,
    brightColor: TRINITY_COLORS.crimsonBright,
  },
];

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function drawPolygonPath(
  gfx: Graphics,
  sides: number,
  radius: number,
  rotationOffset: number,
): void {
  const pts: number[] = [];
  for (let i = 0; i < sides; i += 1) {
    const a = rotationOffset + (i * Math.PI * 2) / sides;
    pts.push(Math.cos(a) * radius, Math.sin(a) * radius);
  }
  gfx.poly(pts);
}

/**
 * 3-Guardian Living Articulated Celestial Stage in PixiJS v8:
 * - Left: Aurelius (Gold Sovereign, Octagon `#FFB830`, orbiting golden coin ring)
 * - Center: Jadeia (Jade Oracle, Lotus `#10E8A0`, drifting jade lotus petals)
 * - Right: Ignis (Crimson Dragonlord, Diamond `#FF2A55`, flickering ruby flame halo)
 *
 * Implements the full independent 7-state animation machine (`IDLE`, `SYMBOL_DETECTED`,
 * `COLLECTION_TRANSFER`, `VALUE_UPDATE`, `COLLECTION_COMPLETE`, `REWARD_PRESENTATION`,
 * `RESET_AND_RETURN`) with selective reset so sibling Guardians stay uninterrupted.
 */
export class CharacterManager {
  private readonly host: HTMLElement;
  private app: Application | null = null;

  private readonly stageRoot = new Container();
  private readonly bgLayer = new Container();
  private readonly bgSprite = new Sprite(Texture.WHITE);
  private readonly beamLayer = new Container();
  private readonly beamGfx: Graphics[] = [];
  private readonly bonusTintWash = new Graphics();
  private readonly synergyGfx = new Graphics();
  private readonly guardiansLayer = new Container();
  private pileLayer: TreasurePileLayer | null = null;
  private particles: ParticleEffectController | null = null;
  private shockFilter: TrinityShockwaveFilter | null = null;

  private readonly rigs = new Map<GuardianId, GuardianRig>();
  private readonly ownedTextures: Texture[] = [];
  private glowTextures: Record<GuardianId, Texture> | null = null;
  private starTextures: Record<GuardianId, Texture> | null = null;
  private coinTex: Texture | null = null;
  private petalTex: Texture | null = null;
  private flameTex: Texture | null = null;

  private width = 410;
  private height = 210;
  private elapsed = 0;
  private beatEnergy = 0;
  private ambientSpawnAccum = 0;
  private isBonusMode = false;
  private bonusModifiers: GuardianId[] = [];
  private reducedMotion = false;

  // Shockwave state
  private shockActive = false;
  private shockProgress = 0;
  private shockStrength = 0;
  private shockCenterX = 0.5;
  private shockCenterY = 0.45;
  private shockTint: number = TRINITY_COLORS.gold;

  // Active Synergy energy bridge show
  private synergyArc: SynergyArcState | null = null;

  // Pre-init state queue so callers can invoke state methods before Pixi async init finishes
  private readonly desiredStates = new Map<
    GuardianId,
    { state: GuardianAnimState; opts?: GuardianStateOptions }
  >();
  private readonly desiredNearComplete = new Map<GuardianId, boolean>();
  private desiredVaultPiles: {
    vaults: Record<GuardianId, GuardianVaultState>;
    triggeredIds?: readonly GuardianId[];
    immediate?: boolean;
  } | null = null;

  private resizeObs: ResizeObserver | null = null;
  private destroyed = false;

  constructor(host: HTMLElement) {
    this.host = host;
    for (const id of GUARDIAN_IDS) {
      this.desiredStates.set(id, { state: 'IDLE' });
      this.desiredNearComplete.set(id, false);
    }
    void this.init();
  }

  private async init(): Promise<void> {
    if (typeof window === 'undefined' || this.destroyed) return;
    const rect = this.host.getBoundingClientRect();
    this.width = Math.max(260, Math.round(rect.width || 410));
    this.height = Math.max(150, Math.round(rect.height || 210));

    const app = new Application();
    try {
      await app.init({
        width: this.width,
        height: this.height,
        backgroundColor: TRINITY_COLORS.obsidian,
        backgroundAlpha: 1,
        antialias: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    if (this.destroyed) {
      app.destroy(true);
      return;
    }

    this.app = app;
    app.canvas.style.width = '100%';
    app.canvas.style.height = '100%';
    app.canvas.style.display = 'block';
    this.host.innerHTML = '';
    this.host.appendChild(app.canvas);

    // Prepare procedural GPU textures (same-hue zero-alpha, zero black rings)
    this.glowTextures = {
      guardian_gold: createTrinityGlowTexture(TRINITY_COLORS.gold, 128),
      guardian_jade: createTrinityGlowTexture(TRINITY_COLORS.jade, 128),
      guardian_crimson: createTrinityGlowTexture(TRINITY_COLORS.crimson, 128),
    };
    this.starTextures = {
      guardian_gold: createStarSparkTexture(TRINITY_COLORS.gold, 64),
      guardian_jade: createStarSparkTexture(TRINITY_COLORS.jade, 64),
      guardian_crimson: createStarSparkTexture(TRINITY_COLORS.crimson, 64),
    };
    this.coinTex = createTrinityCoinTexture(56);
    this.petalTex = createJadeLotusPetalTexture(TRINITY_COLORS.jade, 48);
    this.flameTex = createRubyFlameShardTexture(TRINITY_COLORS.crimson, 48);

    const fallbackBg = createFallbackStageBgTexture();
    this.ownedTextures.push(
      fallbackBg,
      this.glowTextures.guardian_gold,
      this.glowTextures.guardian_jade,
      this.glowTextures.guardian_crimson,
      this.starTextures.guardian_gold,
      this.starTextures.guardian_jade,
      this.starTextures.guardian_crimson,
      this.coinTex,
      this.petalTex,
      this.flameTex,
    );

    // Background layer (renders immediately with dark celestial gradient fallback)
    this.bgSprite.texture = fallbackBg;
    this.bgLayer.addChild(this.bgSprite);

    // Volumetric subtle celestial light shafts behind the 3 Guardians
    const beamColors = [
      TRINITY_COLORS.gold,
      TRINITY_COLORS.jade,
      TRINITY_COLORS.crimson,
    ];
    for (let i = 0; i < 3; i += 1) {
      const beam = new Graphics();
      beam.blendMode = 'add';
      beam.alpha = 0.2;
      this.beamLayer.addChild(beam);
      this.beamGfx.push(beam);
      // Store color reference via tint not needed because we fill in layout()
      void beamColors[i];
    }

    this.bonusTintWash.blendMode = 'add';
    this.bonusTintWash.alpha = 0;

    this.synergyGfx.blendMode = 'add';

    this.pileLayer = new TreasurePileLayer(TRINITY_PILE_SLOTS);
    this.pileLayer.setReducedMotion(this.reducedMotion);

    this.particles = new ParticleEffectController(110);

    this.shockFilter = createSafeTrinityShockwaveFilter();
    if (this.shockFilter) {
      this.stageRoot.filters = [this.shockFilter];
    }

    this.stageRoot.addChild(
      this.bgLayer,
      this.beamLayer,
      this.bonusTintWash,
      this.synergyGfx,
      this.guardiansLayer,
      this.pileLayer.container,
      this.particles.container,
    );
    app.stage.addChild(this.stageRoot);

    this.buildGuardianRigs();
    this.layout();

    // Apply any states or vault piles queued before Pixi finished initializing
    if (this.desiredVaultPiles) {
      this.applyVaultPiles(
        this.desiredVaultPiles.vaults,
        this.desiredVaultPiles.triggeredIds,
        true,
      );
    }
    for (const id of GUARDIAN_IDS) {
      const pending = this.desiredStates.get(id);
      if (pending && pending.state !== 'IDLE') {
        this.applyGuardianState(id, pending.state, pending.opts);
      }
      const oneAway = this.desiredNearComplete.get(id);
      if (oneAway) {
        this.pulseNearComplete(id, true);
      }
    }

    // Asynchronously swap in studio key-art stage background & 3 Guardian portraits
    void loadTrinityStageBgTexture().then((tex) => {
      if (this.destroyed) return;
      this.bgSprite.texture = tex;
      this.layoutBackground();
    });

    void loadTrinityGuardianTextures().then((map) => {
      if (this.destroyed) return;
      for (const id of GUARDIAN_IDS) {
        const rig = this.rigs.get(id);
        if (!rig) continue;
        rig.portraitSprite.texture = map[id];
        this.fitGuardianPortrait(rig);
      }
    });

    this.resizeObs = new ResizeObserver(() => {
      if (this.destroyed || !this.app) return;
      const r = this.host.getBoundingClientRect();
      const nw = Math.max(260, Math.round(r.width));
      const nh = Math.max(150, Math.round(r.height));
      if (Math.abs(nw - this.width) > 2 || Math.abs(nh - this.height) > 2) {
        this.width = nw;
        this.height = nh;
        this.app.renderer.resize(nw, nh);
        this.layout();
      }
    });
    this.resizeObs.observe(this.host);

    app.ticker.add((ticker) => this.tick(Math.min(0.05, ticker.deltaMS / 1000)));
  }

  private buildGuardianRigs(): void {
    if (!this.glowTextures || !this.starTextures || !this.coinTex || !this.petalTex || !this.flameTex) {
      return;
    }

    GUARDIAN_IDS.forEach((id, slotIndex) => {
      const color = GUARDIAN_HEX_COLOR[id];
      const brightColor = GUARDIAN_BRIGHT_COLOR[id];
      const root = new Container();

      const auraSprite = new Sprite(this.glowTextures![id]);
      auraSprite.anchor.set(0.5);
      auraSprite.blendMode = 'add';
      auraSprite.alpha = 0.42;

      const nearCompleteRing = new Graphics();
      nearCompleteRing.blendMode = 'add';
      nearCompleteRing.alpha = 0;

      const swirlRing = new Graphics();
      swirlRing.blendMode = 'add';
      swirlRing.alpha = 0;

      const haloRing = new Graphics();
      haloRing.blendMode = 'add';

      const portraitWrap = new Container();
      const portraitMask = new Graphics();
      const fallbackTex = createFallbackGuardianPortraitTexture(id);
      this.ownedTextures.push(fallbackTex);

      const portraitSprite = new Sprite(fallbackTex);
      portraitSprite.anchor.set(0.5);
      portraitWrap.addChild(portraitSprite);
      portraitWrap.mask = portraitMask;

      const eyeShimmerLeft = new Sprite(this.starTextures![id]);
      eyeShimmerLeft.anchor.set(0.5);
      eyeShimmerLeft.blendMode = 'add';
      eyeShimmerLeft.alpha = 0;

      const eyeShimmerRight = new Sprite(this.starTextures![id]);
      eyeShimmerRight.anchor.set(0.5);
      eyeShimmerRight.blendMode = 'add';
      eyeShimmerRight.alpha = 0;

      const frameGfx = new Graphics();
      const rimFlareGfx = new Graphics();
      rimFlareGfx.blendMode = 'add';
      rimFlareGfx.alpha = 0;

      const impactRing = new Graphics();
      impactRing.blendMode = 'add';
      impactRing.alpha = 0;

      const orbitLayer = new Container();
      const orbitProps: OrbitProp[] = [];
      const propTex =
        id === 'guardian_gold'
          ? this.coinTex!
          : id === 'guardian_jade'
            ? this.petalTex!
            : this.flameTex!;
      const propCount = id === 'guardian_gold' ? 4 : 5;

      for (let i = 0; i < propCount; i += 1) {
        const spr = new Sprite(propTex);
        spr.anchor.set(0.5);
        if (id !== 'guardian_gold') {
          spr.blendMode = 'add';
        }
        orbitLayer.addChild(spr);
        orbitProps.push({
          sprite: spr,
          angleOffset: (i * Math.PI * 2) / propCount,
          orbitSpeed: id === 'guardian_gold' ? 1.15 : id === 'guardian_jade' ? -0.82 : 1.55,
          radiusRatioX: id === 'guardian_gold' ? 1.24 : id === 'guardian_jade' ? 1.28 : 1.22,
          radiusRatioY: id === 'guardian_gold' ? 1.06 : id === 'guardian_jade' ? 1.15 : 1.18,
          baseScale: id === 'guardian_gold' ? 0.24 : 0.28,
          bobPhase: i * 1.4,
        });
      }

      const popLayer = new Container();

      root.addChild(
        auraSprite,
        nearCompleteRing,
        swirlRing,
        haloRing,
        portraitWrap,
        portraitMask,
        eyeShimmerLeft,
        eyeShimmerRight,
        frameGfx,
        rimFlareGfx,
        impactRing,
        orbitLayer,
        popLayer,
      );
      this.guardiansLayer.addChild(root);

      this.rigs.set(id, {
        id,
        slotIndex,
        color,
        brightColor,
        root,
        auraSprite,
        nearCompleteRing,
        swirlRing,
        haloRing,
        portraitWrap,
        portraitMask,
        portraitSprite,
        eyeShimmerLeft,
        eyeShimmerRight,
        frameGfx,
        rimFlareGfx,
        impactRing,
        orbitLayer,
        orbitProps,
        popLayer,
        activePops: [],
        state: 'IDLE',
        stateElapsed: 0,
        isOneAway: false,
        winTier: 'NONE',
        baseX: 0,
        baseY: 0,
        radius: 42,
        scaleCur: 1,
        bounceY: 0,
        bounceVel: 0,
        rimFlareAlpha: 0,
        impactRingProgress: -1,
        blinkTimer: 0,
        blinkCooldown: 2.2 + slotIndex * 1.1,
        phaseOffset: slotIndex * 2.1,
      });
    });
  }

  private layoutBackground(): void {
    const tex = this.bgSprite.texture;
    const tw = Math.max(1, tex.width || 640);
    const th = Math.max(1, tex.height || 360);
    const scale = Math.max(this.width / tw, this.height / th) * 1.02;
    this.bgSprite.scale.set(scale);
    this.bgSprite.position.set(
      (this.width - tw * scale) * 0.5,
      (this.height - th * scale) * 0.45,
    );
  }

  private fitGuardianPortrait(rig: GuardianRig): void {
    const tex = rig.portraitSprite.texture;
    const tw = Math.max(1, tex.width || 256);
    const th = Math.max(1, tex.height || 256);
    const targetDiameter = rig.radius * 2.08;
    const scale = Math.max(targetDiameter / tw, targetDiameter / th);
    rig.portraitSprite.scale.set(scale);
    // Slight upward bias so heroic upper-body portraits keep head/crown centered
    rig.portraitSprite.position.set(0, rig.radius * 0.04);
  }

  private drawGuardianFrame(rig: GuardianRig): void {
    const r = rig.radius;

    // Portrait circular/shaped mask
    rig.portraitMask.clear();
    rig.portraitMask.circle(0, 0, Math.max(10, r - 2.5)).fill(0xffffff);

    // Sculpted ornate celestial medallion bezel with unique shape per Guardian
    rig.frameGfx.clear();
    // Dark beveled outer lip
    rig.frameGfx.circle(0, 0, r + 3).stroke({ color: 0x0a0810, width: 4.5, alpha: 0.92 });

    if (rig.id === 'guardian_gold') {
      // Octagonal Solar Sovereign Medallion
      drawPolygonPath(rig.frameGfx, 8, r + 2.5, Math.PI / 8);
      rig.frameGfx.stroke({ color: rig.color, width: 3.0, alpha: 0.96 });
      rig.frameGfx
        .circle(0, 0, r - 2.2)
        .stroke({ color: rig.brightColor, width: 1.4, alpha: 0.78 });
    } else if (rig.id === 'guardian_jade') {
      // Scalloped Celestial Lotus Medallion (8 soft emerald petal arcs)
      rig.frameGfx
        .circle(0, 0, r + 1.5)
        .stroke({ color: rig.color, width: 3.0, alpha: 0.96 });
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI * 2) / 8;
        const px = Math.cos(a) * (r + 3.5);
        const py = Math.sin(a) * (r + 3.5);
        rig.frameGfx
          .circle(px, py, Math.max(3.2, r * 0.11))
          .fill({ color: rig.color, alpha: 0.25 })
          .stroke({ color: rig.brightColor, width: 1.2, alpha: 0.85 });
      }
      rig.frameGfx
        .circle(0, 0, r - 2.2)
        .stroke({ color: rig.brightColor, width: 1.3, alpha: 0.75 });
    } else {
      // Faceted Ruby Dragon Diamond-Crested Medallion
      rig.frameGfx
        .circle(0, 0, r + 1.2)
        .stroke({ color: rig.color, width: 3.0, alpha: 0.96 });
      for (let i = 0; i < 4; i += 1) {
        const a = -Math.PI / 2 + (i * Math.PI) / 2;
        const tipR = r + 8.5;
        const sideR = r + 1.5;
        const da = 0.2;
        rig.frameGfx
          .poly([
            Math.cos(a) * tipR,
            Math.sin(a) * tipR,
            Math.cos(a + da) * sideR,
            Math.sin(a + da) * sideR,
            Math.cos(a) * (r - 2.5),
            Math.sin(a) * (r - 2.5),
            Math.cos(a - da) * sideR,
            Math.sin(a - da) * sideR,
          ])
          .fill({ color: rig.color, alpha: 0.9 })
          .stroke({ color: rig.brightColor, width: 1.1, alpha: 0.9 });
      }
      rig.frameGfx
        .circle(0, 0, r - 2.2)
        .stroke({ color: rig.brightColor, width: 1.3, alpha: 0.75 });
    }

    // Rotating celestial halo ring behind bezel
    rig.haloRing.clear();
    const haloR = r + 7;
    for (let i = 0; i < 12; i += 1) {
      const a = (i * Math.PI * 2) / 12;
      const len = i % 3 === 0 ? 7 : 4;
      rig.haloRing
        .moveTo(Math.cos(a) * haloR, Math.sin(a) * haloR)
        .lineTo(Math.cos(a) * (haloR + len), Math.sin(a) * (haloR + len))
        .stroke({ color: i % 3 === 0 ? rig.brightColor : rig.color, width: 1.5, alpha: 0.7 });
    }

    // Rim flare highlight ring
    rig.rimFlareGfx.clear();
    rig.rimFlareGfx
      .circle(0, 0, r + 3)
      .stroke({ color: rig.brightColor, width: 4.5, alpha: 0.95 })
      .circle(0, 0, r + 7.5)
      .stroke({ color: rig.color, width: 2.2, alpha: 0.65 });

    // Near-complete 1-away anticipation pulsing halo
    rig.nearCompleteRing.clear();
    rig.nearCompleteRing
      .circle(0, 0, r + 9)
      .stroke({ color: rig.color, width: 3.2, alpha: 0.9 })
      .circle(0, 0, r + 14)
      .stroke({ color: rig.brightColor, width: 1.5, alpha: 0.6 });

    // Magnetic collection intake swirl ring
    rig.swirlRing.clear();
    for (let arc = 0; arc < 3; arc += 1) {
      const start = (arc * Math.PI * 2) / 3;
      rig.swirlRing
        .arc(0, 0, r + 11, start, start + Math.PI * 0.44)
        .stroke({ color: rig.brightColor, width: 2.8, alpha: 0.92 });
      rig.swirlRing
        .arc(0, 0, r + 16, start + 0.3, start + Math.PI * 0.36)
        .stroke({ color: rig.color, width: 1.8, alpha: 0.65 });
    }

    rig.auraSprite.width = r * 3.5;
    rig.auraSprite.height = r * 3.5;

    // Subtle upper-face eye shimmer anchors
    const eyeY = -r * 0.16;
    const eyeSep = r * 0.21;
    rig.eyeShimmerLeft.position.set(-eyeSep, eyeY);
    rig.eyeShimmerRight.position.set(eyeSep, eyeY);
  }

  private layout(): void {
    this.stageRoot.filterArea = new Rectangle(0, 0, this.width, this.height);
    this.layoutBackground();

    // Three subtle vertical sanctuary spotlight cones matching the 3 Guardians
    const beamColors = [
      TRINITY_COLORS.gold,
      TRINITY_COLORS.jade,
      TRINITY_COLORS.crimson,
    ];
    const beamX = [0.19, 0.5, 0.81];
    for (let i = 0; i < this.beamGfx.length; i += 1) {
      const g = this.beamGfx[i];
      g.clear();
      const topW = Math.max(18, this.width * 0.06);
      const botW = Math.max(76, this.width * 0.22);
      const h = this.height * 1.15;
      g.poly([-topW * 0.5, 0, topW * 0.5, 0, botW * 0.5, h, -botW * 0.5, h]).fill({
        color: beamColors[i],
        alpha: 0.09,
      });
      g.position.set(this.width * beamX[i], -6);
    }

    this.bonusTintWash.clear();
    this.bonusTintWash
      .rect(0, 0, this.width, this.height)
      .fill({ color: TRINITY_COLORS.gold, alpha: 0.12 });

    // Compute balanced medallion radius keeping all 3 Guardians spacious and crisp on 390px mobile
    // while leaving lush room for the physical growing treasure basins overlapping the lower ~28%
    const radius = Math.max(25, Math.min(this.width * 0.122, this.height * 0.275));

    for (const id of GUARDIAN_IDS) {
      const rig = this.rigs.get(id);
      if (!rig) continue;
      rig.radius = radius;
      rig.baseX = this.width * GUARDIAN_SLOT_X[id];
      rig.baseY = this.height * GUARDIAN_SLOT_Y_BIAS[id];
      rig.root.position.set(rig.baseX, rig.baseY);
      this.drawGuardianFrame(rig);
      this.fitGuardianPortrait(rig);

      // Place each Guardian's sculpted treasure basin right across the lower ~28% of the frame,
      // cleanly above the bottom Guardian HUD strip so faces/crowns are NEVER occluded!
      const basinW = Math.max(66, Math.min(this.width * 0.285, radius * 2.18));
      const pileH = Math.max(24, Math.min(this.height * 0.24, radius * 0.92));
      const basinY = Math.min(this.height * 0.665, rig.baseY + radius * 0.78);
      this.pileLayer?.setSlotLayout(id, rig.baseX, basinY, basinW, pileH);
    }
  }

  // ==========================================================================
  // Public 7-State Living Animation Machine & Stage API
  // ==========================================================================

  public setGuardianState(
    id: GuardianId,
    state: GuardianAnimState,
    opts?: GuardianStateOptions,
  ): void {
    this.desiredStates.set(id, { state, opts });
    if (this.destroyed) return;
    this.applyGuardianState(id, state, opts);
  }

  private applyGuardianState(
    id: GuardianId,
    state: GuardianAnimState,
    opts?: GuardianStateOptions,
  ): void {
    const rig = this.rigs.get(id);
    if (!rig) return;

    rig.state = state;
    rig.stateElapsed = 0;
    if (opts?.winTier) {
      rig.winTier = opts.winTier;
    }

    switch (state) {
      case 'IDLE':
        rig.winTier = 'NONE';
        break;

      case 'SYMBOL_DETECTED':
        rig.rimFlareAlpha = Math.max(rig.rimFlareAlpha, 0.92);
        rig.bounceVel = Math.min(rig.bounceVel, -95);
        rig.blinkTimer = 0.24;
        break;

      case 'COLLECTION_TRANSFER':
        rig.rimFlareAlpha = Math.max(rig.rimFlareAlpha, 0.72);
        break;

      case 'VALUE_UPDATE': {
        rig.bounceVel = -165;
        rig.rimFlareAlpha = 1.0;
        rig.impactRingProgress = 0;
        const pts = opts?.deltaPoints ?? 1;
        this.spawnDeltaPop(rig, pts);
        this.pileLayer?.triggerDeposit(id, pts);
        this.particles?.burstSymbolHighlight(rig.baseX, rig.baseY, rig.color, pts >= 2 ? 16 : 10);
        break;
      }

      case 'COLLECTION_COMPLETE':
        rig.bounceVel = -220;
        rig.rimFlareAlpha = 1.0;
        rig.impactRingProgress = 0;
        this.pileLayer?.triggerEruption(id);
        this.triggerShockwave(
          rig.baseX / Math.max(1, this.width),
          rig.baseY / Math.max(1, this.height),
          1.25,
          rig.color,
        );
        this.spawnGuardianSignatureBurst(id, rig.baseX, rig.baseY, 1.0);
        break;

      case 'REWARD_PRESENTATION':
        rig.rimFlareAlpha = 0.95;
        this.spawnGuardianSignatureBurst(id, rig.baseX, rig.baseY, 0.85);
        break;

      case 'RESET_AND_RETURN':
        // Graceful settle ONLY on this triggered Guardian (siblings untouched!)
        rig.rimFlareAlpha = Math.min(rig.rimFlareAlpha, 0.45);
        rig.winTier = 'NONE';
        break;
    }
  }

  public getGuardianState(id: GuardianId): GuardianAnimState {
    return this.rigs.get(id)?.state ?? this.desiredStates.get(id)?.state ?? 'IDLE';
  }

  public pulseNearComplete(id: GuardianId, isOneAway: boolean): void {
    this.desiredNearComplete.set(id, isOneAway);
    const rig = this.rigs.get(id);
    if (!rig) return;
    rig.isOneAway = isOneAway;
    if (!isOneAway) {
      rig.nearCompleteRing.alpha = 0;
    }
  }

  public syncVaultNearComplete(vaults: Record<GuardianId, GuardianVaultState>): void {
    for (const id of GUARDIAN_IDS) {
      const v = vaults[id];
      if (!v) continue;
      const remaining = v.targetValue - v.currentCollectionValue;
      this.pulseNearComplete(id, remaining === 1 || remaining === 2);
    }
  }

  /**
   * Synchronizes all 3 physical growing treasure mounds (Gold Coins/Sycees,
   * Jade Lotuses/Emeralds, Ruby Dragon Crystals/Embers) to live vault counts
   * and stages (Stage 0 Seed -> Stage 4 OVERFLOWING -> Stage 5 ERUPTION).
   */
  public syncVaultPiles(
    vaults: Record<GuardianId, GuardianVaultState>,
    opts?: { triggeredIds?: readonly GuardianId[]; immediate?: boolean },
  ): void {
    this.desiredVaultPiles = {
      vaults,
      triggeredIds: opts?.triggeredIds,
      immediate: opts?.immediate,
    };
    this.syncVaultNearComplete(vaults);
    if (this.destroyed) return;
    this.applyVaultPiles(vaults, opts?.triggeredIds, opts?.immediate);
  }

  /**
   * Direct single-guardian mound preview helper (useful for Stage 4 near-full showcases).
   */
  public previewPileStage(
    id: GuardianId,
    current: number,
    target: number,
    opts?: { triggered?: boolean; immediate?: boolean },
  ): void {
    if (this.destroyed) return;
    this.pileLayer?.syncVault(id, current, target, opts);
  }

  private applyVaultPiles(
    vaults: Record<GuardianId, GuardianVaultState>,
    triggeredIds?: readonly GuardianId[],
    immediate = false,
  ): void {
    if (!this.pileLayer) return;
    const triggeredSet = new Set(triggeredIds ?? []);
    for (const id of GUARDIAN_IDS) {
      const v = vaults[id];
      if (!v) continue;
      this.pileLayer.syncVault(id, v.currentCollectionValue, v.targetValue, {
        triggered: triggeredSet.has(id),
        immediate,
      });
    }
  }

  public getGuardianAnchor(id: GuardianId): GuardianAnchor {
    const rig = this.rigs.get(id);
    const x = rig ? rig.baseX : this.width * GUARDIAN_SLOT_X[id];
    const y = rig ? rig.baseY : this.height * GUARDIAN_SLOT_Y_BIAS[id];
    return {
      x,
      y,
      normX: x / Math.max(1, this.width),
      normY: y / Math.max(1, this.height),
    };
  }

  /**
   * Seamless upper-stage Bezier projectile relay arriving from the reel board below
   * straight into the target Guardian's medallion center.
   */
  public receiveCollectionTrail(
    id: GuardianId,
    fromNormX: number,
    durationMs: number,
    deltaPoints: 1 | 2 = 1,
    onArrive?: () => void,
  ): void {
    const anchor = this.getGuardianAnchor(id);
    const startX = Math.max(12, Math.min(this.width - 12, fromNormX * this.width));
    const startY = this.height + 6;
    const color = GUARDIAN_HEX_COLOR[id];

    if (!this.particles || this.destroyed) {
      this.setGuardianState(id, 'VALUE_UPDATE', { deltaPoints });
      onArrive?.();
      return;
    }

    this.particles.launchCollectionTrail(
      startX,
      startY,
      anchor.x,
      anchor.y,
      color,
      durationMs,
      () => {
        if (!this.destroyed) {
          this.setGuardianState(id, 'VALUE_UPDATE', { deltaPoints });
        }
        onArrive?.();
      },
      {
        curveBiasX: (anchor.x - startX) * 0.25,
        curveLiftY: -12,
        isDouble: deltaPoints >= 2,
      },
    );
  }

  public fastCompleteTrails(): void {
    this.particles?.fastCompleteTrails();
  }

  public triggerSynergyShow(ids: GuardianId[]): void {
    if (ids.length === 0 || this.destroyed) return;

    this.synergyArc = {
      ids: [...ids],
      elapsed: 0,
      duration: ids.length >= 3 ? 1.85 : 1.35,
    };

    const tint =
      ids.length >= 3
        ? TRINITY_COLORS.gold
        : GUARDIAN_HEX_COLOR[ids[0]];
    this.triggerShockwave(0.5, 0.44, ids.length >= 3 ? 1.65 : 1.3, tint);

    for (const id of ids) {
      const rig = this.rigs.get(id);
      if (rig) {
        rig.rimFlareAlpha = 1.0;
        rig.bounceVel = -210;
        this.spawnGuardianSignatureBurst(id, rig.baseX, rig.baseY, ids.length >= 3 ? 1.3 : 1.0);
      }
    }

    if (ids.length >= 2) {
      this.particles?.burstSynergySupernova(this.width * 0.5, this.height * 0.44, ids);
    }
  }

  public triggerShockwave(
    normX = 0.5,
    normY = 0.45,
    strength = 1.0,
    tintColor: number = TRINITY_COLORS.gold,
  ): void {
    this.shockCenterX = Math.max(0.05, Math.min(0.95, normX));
    this.shockCenterY = Math.max(0.05, Math.min(0.95, normY));
    this.shockActive = true;
    this.shockProgress = 0;
    this.shockStrength = Math.min(0.058, 0.026 * Math.max(0.45, strength));
    this.shockTint = tintColor;
  }

  public setBonusMode(active: boolean, activeModifiers: GuardianId[] = []): void {
    this.isBonusMode = active;
    this.bonusModifiers = [...activeModifiers];
    if (active && activeModifiers.length > 0) {
      this.triggerShockwave(0.5, 0.45, 1.1, GUARDIAN_HEX_COLOR[activeModifiers[0]]);
    }
  }

  public onBeat(strength: number): void {
    const clamped = Math.max(0, Math.min(1.2, strength));
    this.beatEnergy = Math.max(this.beatEnergy, clamped);
    this.pileLayer?.onBeat(clamped);
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = Boolean(reduced);
    this.pileLayer?.setReducedMotion(this.reducedMotion);
  }

  private spawnGuardianSignatureBurst(
    id: GuardianId,
    x: number,
    y: number,
    intensity: number,
  ): void {
    if (!this.particles) return;
    const count = Math.round(24 * intensity);
    if (id === 'guardian_gold') {
      this.particles.burstCoinFountain(x, y, count);
    } else if (id === 'guardian_jade') {
      this.particles.burstJadePetals(x, y, count);
    } else {
      this.particles.burstRubyFlames(x, y, count);
    }
  }

  private spawnDeltaPop(rig: GuardianRig, deltaPoints: number): void {
    const text = new Text({
      text: `+${deltaPoints}`,
      style: new TextStyle({
        fontFamily: '"Unbounded", "JetBrains Mono", sans-serif',
        fontSize: deltaPoints >= 2 ? 20 : 17,
        fontWeight: '900',
        fill: deltaPoints >= 2 ? '#FFFFFF' : rig.brightColor,
        stroke: { color: '#0A0810', width: 4 },
      }),
    });
    text.anchor.set(0.5);
    const startY = -rig.radius * 0.65;
    text.position.set(0, startY);
    rig.popLayer.addChild(text);
    rig.activePops.push({
      text,
      life: 0.72,
      maxLife: 0.72,
      startY,
    });
  }

  // ==========================================================================
  // Per-Frame Multi-Layer Living Animation Ticker
  // ==========================================================================

  private tick(dt: number): void {
    if (this.destroyed) return;
    this.elapsed += dt;
    this.beatEnergy = Math.max(0, this.beatEnergy - dt * 3.4);
    const motion = this.reducedMotion ? 0.25 : 1.0;

    // 1. Subtle drifting ambient temple embers/petals
    this.ambientSpawnAccum += dt;
    const ambientInterval = this.isBonusMode ? 0.24 : 0.55;
    if (this.ambientSpawnAccum >= ambientInterval && !this.reducedMotion) {
      this.ambientSpawnAccum = 0;
      const palette =
        this.bonusModifiers.length > 0
          ? this.bonusModifiers.map((m) => GUARDIAN_HEX_COLOR[m])
          : [TRINITY_COLORS.gold, TRINITY_COLORS.jade, TRINITY_COLORS.crimson];
      const pick = palette[Math.floor(Math.random() * palette.length)];
      this.particles?.spawnAmbientSpark(this.width, this.height, pick);
    }

    // 2. Volumetric spotlight beams breathing with beat
    for (let i = 0; i < this.beamGfx.length; i += 1) {
      const g = this.beamGfx[i];
      const id = GUARDIAN_IDS[i];
      const rig = this.rigs.get(id);
      const isLit =
        rig &&
        (rig.state === 'COLLECTION_COMPLETE' ||
          rig.state === 'REWARD_PRESENTATION' ||
          this.bonusModifiers.includes(id));
      g.rotation = Math.sin(this.elapsed * 0.65 + i * 1.9) * 0.08 * motion;
      g.alpha = (isLit ? 0.36 : 0.16) + this.beatEnergy * 0.14;
    }

    this.bonusTintWash.alpha = damp(
      this.bonusTintWash.alpha,
      this.isBonusMode ? 0.22 + this.beatEnergy * 0.12 : 0,
      4.5,
      dt,
    );

    // 3. Update each independent Guardian rig
    for (const id of GUARDIAN_IDS) {
      const rig = this.rigs.get(id);
      if (!rig) continue;
      this.tickGuardianRig(rig, dt, motion);
    }

    // 4. Dual Synergy / Triple Trinity Plasma Energy Arcs
    this.synergyGfx.clear();
    if (this.synergyArc) {
      this.synergyArc.elapsed += dt;
      if (this.synergyArc.elapsed >= this.synergyArc.duration) {
        this.synergyArc = null;
      } else {
        const frac = 1 - this.synergyArc.elapsed / this.synergyArc.duration;
        const ids = this.synergyArc.ids;
        const anchors = ids
          .map((id) => this.rigs.get(id))
          .filter((r): r is GuardianRig => Boolean(r));

        if (anchors.length >= 2) {
          for (let a = 0; a < anchors.length; a += 1) {
            const b = (a + 1) % anchors.length;
            if (anchors.length === 2 && a > 0) break;
            const p1 = anchors[a];
            const p2 = anchors[b];
            const steps = 8;
            this.synergyGfx.moveTo(p1.baseX, p1.baseY);
            for (let s = 1; s < steps; s += 1) {
              const u = s / steps;
              const mx = p1.baseX + (p2.baseX - p1.baseX) * u;
              const my =
                p1.baseY +
                (p2.baseY - p1.baseY) * u +
                Math.sin(this.elapsed * 26 + s * 1.8 + a) * 10 * frac;
              this.synergyGfx.lineTo(mx, my);
            }
            this.synergyGfx
              .lineTo(p2.baseX, p2.baseY)
              .stroke({ color: p1.color, width: 6.5 * frac + 1.5, alpha: 0.65 * frac })
              .stroke({ color: 0xffffff, width: 2.2 * frac + 0.6, alpha: 0.95 * frac });
          }

          if (anchors.length >= 3) {
            // Blazing Trinity Nexus Halo in the center
            const pulseR = 14 + 10 * Math.sin(this.elapsed * 18) * frac;
            this.synergyGfx
              .circle(this.width * 0.5, this.height * 0.44, pulseR)
              .fill({ color: TRINITY_COLORS.goldBright, alpha: 0.32 * frac })
              .stroke({ color: 0xffffff, width: 2.2, alpha: 0.9 * frac });
          }
        }
      }
    }

    // 5. GLSL Shockwave Filter progression
    if (this.shockFilter && this.shockActive) {
      this.shockProgress += dt * 1.45;
      if (this.shockProgress >= 1) {
        this.shockActive = false;
        this.shockFilter.setState(
          this.shockCenterX,
          this.shockCenterY,
          0,
          0,
          0.16,
          this.width / Math.max(1, this.height),
          this.shockTint,
        );
      } else {
        const radius = this.shockProgress * 1.18;
        const fade = Math.pow(1 - this.shockProgress, 1.4);
        this.shockFilter.setState(
          this.shockCenterX,
          this.shockCenterY,
          radius,
          this.shockStrength * fade,
          0.12 + this.shockProgress * 0.08,
          this.width / Math.max(1, this.height),
          this.shockTint,
        );
      }
    }

    // 6. Update physical growing treasure mounds & particles
    this.pileLayer?.update(dt);
    this.particles?.update(dt);
  }

  private tickGuardianRig(rig: GuardianRig, dt: number, motion: number): void {
    rig.stateElapsed += dt;

    // Auto-settle RESET_AND_RETURN gracefully back to IDLE after 340ms
    if (rig.state === 'RESET_AND_RETURN' && rig.stateElapsed >= 0.34) {
      rig.state = 'IDLE';
      rig.stateElapsed = 0;
    }

    // Spring physics for bounceY (joyful pop on VALUE_UPDATE / Awakening)
    if (Math.abs(rig.bounceY) > 0.08 || Math.abs(rig.bounceVel) > 1.5) {
      const springK = 240;
      const damping = 15;
      const accel = -springK * rig.bounceY - damping * rig.bounceVel;
      rig.bounceVel += accel * dt;
      rig.bounceY += rig.bounceVel * dt;
    } else {
      rig.bounceY = 0;
      rig.bounceVel = 0;
    }

    // Determine target scale, breathing bob, aura alpha, halo spin speed per 7-state machine
    let targetScale = 1.0;
    let breathAmp = 3.2;
    let breathFreq = 2.15;
    let targetAuraAlpha = 0.36;
    let haloSpeed = 0.28;
    let swirlAlpha = 0;
    let orbitSpeedMult = 1.0;

    switch (rig.state) {
      case 'IDLE':
        targetScale = 1.0 + this.beatEnergy * 0.025 * motion;
        breathAmp = 3.0;
        targetAuraAlpha = (rig.isOneAway ? 0.54 : 0.34) + this.beatEnergy * 0.14;
        haloSpeed = rig.isOneAway ? 0.65 : 0.25;
        break;

      case 'SYMBOL_DETECTED':
        targetScale = 1.085;
        breathAmp = 2.0;
        targetAuraAlpha = 0.72;
        haloSpeed = 1.1;
        orbitSpeedMult = 1.6;
        break;

      case 'COLLECTION_TRANSFER':
        targetScale = 1.06 + 0.025 * Math.sin(this.elapsed * 14);
        breathAmp = 1.8;
        targetAuraAlpha = 0.78;
        haloSpeed = 2.2;
        swirlAlpha = 0.78 + 0.22 * Math.sin(this.elapsed * 16);
        orbitSpeedMult = 2.4;
        break;

      case 'VALUE_UPDATE':
        targetScale = 1.13;
        breathAmp = 1.4;
        targetAuraAlpha = 0.88;
        haloSpeed = 1.8;
        orbitSpeedMult = 2.0;
        break;

      case 'COLLECTION_COMPLETE':
        targetScale = 1.22 + 0.04 * Math.sin(this.elapsed * 12) * motion;
        breathAmp = 4.2;
        breathFreq = 5.5;
        targetAuraAlpha = 1.0;
        haloSpeed = 3.2;
        swirlAlpha = 0.65;
        orbitSpeedMult = 3.2;
        break;

      case 'REWARD_PRESENTATION': {
        const tierBoost =
          rig.winTier === 'EUPHORIA'
            ? 0.08
            : rig.winTier === 'MEGA'
              ? 0.055
              : rig.winTier === 'BIG'
                ? 0.035
                : 0.02;
        targetScale = 1.1 + tierBoost + (0.04 * Math.sin(this.elapsed * 9) + this.beatEnergy * 0.05) * motion;
        breathAmp = 3.8;
        breathFreq = 4.2;
        targetAuraAlpha = 0.88 + 0.12 * Math.sin(this.elapsed * 10);
        haloSpeed = 2.0;
        orbitSpeedMult = 2.3;
        break;
      }

      case 'RESET_AND_RETURN':
        targetScale = 1.0;
        breathAmp = 2.5;
        targetAuraAlpha = 0.36;
        haloSpeed = 0.35;
        orbitSpeedMult = 0.9;
        break;
    }

    if (this.isBonusMode && this.bonusModifiers.includes(rig.id) && rig.state === 'IDLE') {
      targetScale += 0.04;
      targetAuraAlpha = Math.max(targetAuraAlpha, 0.6);
      haloSpeed = Math.max(haloSpeed, 0.9);
      orbitSpeedMult = Math.max(orbitSpeedMult, 1.5);
    }

    rig.scaleCur = damp(rig.scaleCur, targetScale, 8.5, dt);
    const bob = Math.sin(this.elapsed * breathFreq + rig.phaseOffset) * breathAmp * motion;
    rig.root.position.set(rig.baseX, rig.baseY + bob + rig.bounceY * motion);
    rig.root.scale.set(rig.scaleCur);

    // Subtle organic breathing heave on inner portrait
    const portraitBreath = 1 + Math.sin(this.elapsed * 2.4 + rig.phaseOffset) * 0.024 * motion;
    rig.portraitWrap.scale.set(portraitBreath);

    // Aura glow & rotating celestial halo
    rig.auraSprite.alpha = damp(rig.auraSprite.alpha, targetAuraAlpha, 6.5, dt);
    rig.haloRing.rotation += dt * haloSpeed * (rig.slotIndex === 1 ? -1 : 1) * motion;

    // Magnetic intake swirl aura (rotates rapidly inward during COLLECTION_TRANSFER)
    rig.swirlRing.alpha = damp(rig.swirlRing.alpha, swirlAlpha, 9, dt);
    if (rig.swirlRing.alpha > 0.02) {
      rig.swirlRing.rotation -= dt * 4.8 * motion;
      const inwardPulse = 1.05 - 0.12 * ((this.elapsed * 2.6) % 1);
      rig.swirlRing.scale.set(inwardPulse);
    }

    // Near-complete 1-away anticipation ring
    if (rig.isOneAway && rig.state === 'IDLE') {
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 6.5 + rig.phaseOffset);
      rig.nearCompleteRing.alpha = 0.35 + 0.55 * pulse;
      rig.nearCompleteRing.scale.set(0.98 + 0.07 * pulse);
    } else {
      rig.nearCompleteRing.alpha = damp(rig.nearCompleteRing.alpha, 0, 8, dt);
    }

    // Rim flare decay
    rig.rimFlareAlpha = Math.max(0, rig.rimFlareAlpha - dt * 1.9);
    rig.rimFlareGfx.alpha = rig.rimFlareAlpha;

    // Expanding impact sparkle ring (on VALUE_UPDATE / Awakening)
    if (rig.impactRingProgress >= 0) {
      rig.impactRingProgress += dt * 2.4;
      if (rig.impactRingProgress >= 1) {
        rig.impactRingProgress = -1;
        rig.impactRing.alpha = 0;
        rig.impactRing.clear();
      } else {
        const p = rig.impactRingProgress;
        const ringR = rig.radius * (0.95 + p * 0.92);
        rig.impactRing.clear();
        rig.impactRing
          .circle(0, 0, ringR)
          .stroke({ color: rig.brightColor, width: (1 - p) * 4.5 + 0.6, alpha: 1 - p })
          .circle(0, 0, ringR * 0.88)
          .stroke({ color: rig.color, width: (1 - p) * 2.4, alpha: (1 - p) * 0.7 });
        rig.impactRing.alpha = 1;
      }
    }

    // Periodic living eye-shimmer / blink glint
    rig.blinkCooldown -= dt;
    if (rig.blinkCooldown <= 0) {
      rig.blinkTimer = 0.34;
      rig.blinkCooldown = 2.8 + Math.random() * 3.4;
    }
    if (rig.blinkTimer > 0) {
      rig.blinkTimer = Math.max(0, rig.blinkTimer - dt);
      const env = Math.sin((rig.blinkTimer / 0.34) * Math.PI);
      const shimmerScale = (0.24 + 0.14 * env) * (rig.radius / 42);
      rig.eyeShimmerLeft.alpha = env * 0.85;
      rig.eyeShimmerRight.alpha = env * 0.85;
      rig.eyeShimmerLeft.scale.set(shimmerScale);
      rig.eyeShimmerRight.scale.set(shimmerScale);
      rig.eyeShimmerLeft.rotation = this.elapsed * 2.2;
      rig.eyeShimmerRight.rotation = -this.elapsed * 2.2;
    } else if (rig.state === 'COLLECTION_COMPLETE' || rig.state === 'REWARD_PRESENTATION') {
      const glow = 0.55 + 0.35 * Math.sin(this.elapsed * 12);
      const shimmerScale = 0.28 * (rig.radius / 42);
      rig.eyeShimmerLeft.alpha = glow;
      rig.eyeShimmerRight.alpha = glow;
      rig.eyeShimmerLeft.scale.set(shimmerScale);
      rig.eyeShimmerRight.scale.set(shimmerScale);
    } else {
      rig.eyeShimmerLeft.alpha = 0;
      rig.eyeShimmerRight.alpha = 0;
    }

    // Orbiting signature Guardian props (Gold coin ring / Jade lotus petals / Ruby flame halo)
    const propScaleNorm = Math.max(0.65, rig.radius / 44);
    for (let i = 0; i < rig.orbitProps.length; i += 1) {
      const prop = rig.orbitProps[i];
      const ang = prop.angleOffset + this.elapsed * prop.orbitSpeed * orbitSpeedMult * motion;
      const rx = rig.radius * prop.radiusRatioX;
      const ry = rig.radius * prop.radiusRatioY;

      if (rig.id === 'guardian_gold') {
        // Orbiting 3D spinning gold coins
        prop.sprite.x = Math.cos(ang) * rx;
        prop.sprite.y = Math.sin(ang) * ry;
        const flip = Math.cos(this.elapsed * 6.5 + prop.bobPhase);
        const s = prop.baseScale * propScaleNorm;
        prop.sprite.scale.set(s * (0.28 + 0.72 * Math.abs(flip)), s);
        prop.sprite.alpha = 0.72 + 0.28 * Math.sin(ang + 1.2);
      } else if (rig.id === 'guardian_jade') {
        // Gently drifting translucent emerald lotus petals
        prop.sprite.x = Math.cos(ang) * rx + Math.sin(this.elapsed * 2.2 + prop.bobPhase) * 4;
        prop.sprite.y = Math.sin(ang) * ry + Math.cos(this.elapsed * 1.9 + prop.bobPhase) * 4;
        prop.sprite.rotation = ang + Math.PI * 0.5;
        const s = prop.baseScale * propScaleNorm * (0.85 + 0.2 * Math.sin(this.elapsed * 3.4 + prop.bobPhase));
        prop.sprite.scale.set(s);
        prop.sprite.alpha = 0.58 + 0.36 * Math.sin(this.elapsed * 2.8 + prop.bobPhase);
      } else {
        // Flickering fiery ruby flame halo
        const flicker = 0.82 + 0.28 * Math.sin(this.elapsed * 13 + prop.bobPhase * 2);
        prop.sprite.x = Math.cos(ang) * rx * (0.94 + 0.08 * flicker);
        prop.sprite.y = Math.sin(ang) * ry * (0.94 + 0.08 * flicker) - 3;
        prop.sprite.rotation = Math.atan2(prop.sprite.y, prop.sprite.x) + Math.PI * 0.5;
        const s = prop.baseScale * propScaleNorm * flicker;
        prop.sprite.scale.set(s * 0.85, s * 1.15);
        prop.sprite.alpha = 0.55 + 0.42 * flicker;
      }
    }

    // Floating +1 / +2 impact delta pops
    for (let i = rig.activePops.length - 1; i >= 0; i -= 1) {
      const pop = rig.activePops[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        rig.popLayer.removeChild(pop.text);
        pop.text.destroy();
        rig.activePops.splice(i, 1);
        continue;
      }
      const prog = 1 - pop.life / pop.maxLife;
      pop.text.y = pop.startY - prog * 28;
      pop.text.alpha = prog < 0.2 ? prog / 0.2 : Math.max(0, 1 - (prog - 0.2) / 0.8);
      pop.text.scale.set(0.85 + Math.sin(Math.min(1, prog * 2.5) * Math.PI * 0.5) * 0.35);
    }
  }

  public dispose(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.resizeObs?.disconnect();
    this.resizeObs = null;

    this.stageRoot.filters = null;
    this.shockFilter?.destroy();
    this.shockFilter = null;

    this.pileLayer?.dispose();
    this.pileLayer = null;

    this.particles?.dispose();
    this.particles = null;

    for (const tex of this.ownedTextures) {
      tex.destroy(true);
    }
    this.ownedTextures.length = 0;

    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
    this.rigs.clear();
  }

  public destroy(): void {
    this.dispose();
  }
}
