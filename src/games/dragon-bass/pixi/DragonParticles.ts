import { Container, Sprite, type Texture } from 'pixi.js';
import type { WinTier } from '../../aetherland/types';
import {
  createGlowSpriteTexture,
  createGoldCoinTexture,
  createStarFlareTexture,
  DRAGON_COLORS,
} from './DragonShaders';

interface SparkItem {
  sprite: Sprite;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  drag: number;
  gravity: number;
  twinkle: boolean;
  tint: number;
}

interface CoinItem {
  sprite: Sprite;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  spinSpeed: number;
  rotSpeed: number;
  scale: number;
  life: number;
  maxLife: number;
}

interface SoulOrbItem {
  sprite: Sprite;
  active: boolean;
  p0x: number;
  p0y: number;
  p1x: number;
  p1y: number;
  p2x: number;
  p2y: number;
  t: number;
  duration: number;
  scale: number;
  trailAccum: number;
}

interface SkyRocket {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuse: number;
  isWillow: boolean;
  primaryColor: number;
  secondaryColor: number;
  trailAccum: number;
}

interface EmberItem {
  sprite: Sprite;
  x: number;
  y: number;
  speedY: number;
  phase: number;
  baseScale: number;
}

export interface DragonParticleSystem {
  root: Container;
  setBounds: (width: number, height: number) => void;
  setAmbientEmbers: (enabled: boolean) => void;
  setAmbientFireworks: (enabled: boolean) => void;
  triggerDragonBreath: (jawX: number, jawY: number, intensity?: number) => void;
  triggerFireworkSalvo: (count?: number) => void;
  triggerCoinShower: (tier: WinTier) => void;
  triggerBurstAt: (x: number, y: number, count?: number, color?: number, spread?: number) => void;
  triggerSoulOrb: (fromX: number, fromY: number, toX: number, toY: number, color?: number) => void;
  update: (dt: number, elapsed: number, jawX: number, jawY: number, reducedMotion: boolean) => void;
  clear: () => void;
  dispose: () => void;
}

export function createDragonParticleSystem(options?: {
  maxSparks?: number;
  maxCoins?: number;
  maxOrbs?: number;
  emberCount?: number;
}): DragonParticleSystem {
  const maxSparks = options?.maxSparks ?? 280;
  const maxCoins = options?.maxCoins ?? 64;
  const maxOrbs = options?.maxOrbs ?? 36;
  const emberCount = options?.emberCount ?? 26;

  const root = new Container();
  const emberLayer = new Container();
  const sparkLayer = new Container();
  const coinLayer = new Container();
  const orbLayer = new Container();
  root.addChild(emberLayer, sparkLayer, coinLayer, orbLayer);

  // Pre-baked GPU textures (same-hue transparent outer stops -> zero dark fringing!)
  const glowWhiteTex: Texture = createGlowSpriteTexture(0xffffff, 64);
  const starWhiteTex: Texture = createStarFlareTexture(0xffffff, 64);
  const coinTex: Texture = createGoldCoinTexture(64);

  let width = 420;
  let height = 240;
  let ambientEmbersEnabled = true;
  let ambientFireworksEnabled = false;

  // 1. Continuous Drifting Temple Embers
  const embers: EmberItem[] = [];
  for (let i = 0; i < emberCount; i++) {
    const sprite = new Sprite(glowWhiteTex);
    sprite.anchor.set(0.5);
    sprite.blendMode = 'add';
    sprite.tint = i % 4 === 0 ? DRAGON_COLORS.dragonCyan : DRAGON_COLORS.imperialGold;
    const baseScale = 0.08 + Math.random() * 0.14;
    sprite.scale.set(baseScale);
    sprite.alpha = 0.35 + Math.random() * 0.4;
    const x = Math.random() * width;
    const y = Math.random() * height;
    sprite.position.set(x, y);
    emberLayer.addChild(sprite);
    embers.push({
      sprite,
      x,
      y,
      speedY: 14 + Math.random() * 24,
      phase: Math.random() * Math.PI * 2,
      baseScale,
    });
  }

  // 2. Pooled Additive Sparks / Fire Plumes / Fireworks
  const sparks: SparkItem[] = [];
  for (let i = 0; i < maxSparks; i++) {
    const sprite = new Sprite(i % 3 === 0 ? starWhiteTex : glowWhiteTex);
    sprite.anchor.set(0.5);
    sprite.blendMode = 'add';
    sprite.visible = false;
    sparkLayer.addChild(sprite);
    sparks.push({
      sprite,
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      startScale: 0.2,
      endScale: 0.04,
      drag: 1.5,
      gravity: 120,
      twinkle: false,
      tint: DRAGON_COLORS.imperialGold,
    });
  }
  let sparkCursor = 0;

  const spawnSpark = (
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    startScale: number,
    endScale: number,
    tint: number,
    drag = 1.6,
    gravity = 110,
    twinkle = false
  ) => {
    const p = sparks[sparkCursor];
    sparkCursor = (sparkCursor + 1) % maxSparks;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = life;
    p.maxLife = life;
    p.startScale = startScale;
    p.endScale = endScale;
    p.drag = drag;
    p.gravity = gravity;
    p.twinkle = twinkle;
    p.tint = tint;
    p.sprite.tint = tint;
    p.sprite.position.set(x, y);
    p.sprite.scale.set(startScale);
    p.sprite.alpha = 1;
    p.sprite.visible = true;
  };

  // 3. Pooled 3D-Projected Spinning Gold Coins
  const coins: CoinItem[] = [];
  for (let i = 0; i < maxCoins; i++) {
    const sprite = new Sprite(coinTex);
    sprite.anchor.set(0.5);
    sprite.visible = false;
    coinLayer.addChild(sprite);
    coins.push({
      sprite,
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      spin: 0,
      spinSpeed: 9,
      rotSpeed: 4,
      scale: 0.4,
      life: 0,
      maxLife: 1.8,
    });
  }
  let coinCursor = 0;

  const spawnCoin = (originX: number, originY: number, boost: number) => {
    const c = coins[coinCursor];
    coinCursor = (coinCursor + 1) % maxCoins;
    const minDim = Math.min(width, height);
    const vp = Math.max(0.35, Math.min(1.0, minDim / 340));
    c.active = true;
    c.x = originX + (Math.random() - 0.5) * width * 0.24;
    c.y = originY + (Math.random() - 0.5) * 16;
    c.vx = (Math.random() - 0.5) * (180 + width * 0.42) * boost;
    c.vy = -(165 + Math.random() * 165) * boost * (0.75 + vp * 0.35);
    c.spin = Math.random() * Math.PI * 2;
    c.spinSpeed = (Math.random() > 0.5 ? 1 : -1) * (9 + Math.random() * 9);
    c.rotSpeed = (Math.random() - 0.5) * 6;
    c.scale = (0.34 + Math.random() * 0.18) * vp;
    c.life = 1.65 + Math.random() * 0.65;
    c.maxLife = c.life;
    c.sprite.position.set(c.x, c.y);
    c.sprite.scale.set(c.scale);
    c.sprite.alpha = 1;
    c.sprite.visible = true;
  };

  // 4. Pooled Curving Dragon Soul Orbs (Reel Shatter -> Dragon Rage Bar)
  const orbs: SoulOrbItem[] = [];
  for (let i = 0; i < maxOrbs; i++) {
    const sprite = new Sprite(starWhiteTex);
    sprite.anchor.set(0.5);
    sprite.blendMode = 'add';
    sprite.visible = false;
    orbLayer.addChild(sprite);
    orbs.push({
      sprite,
      active: false,
      p0x: 0,
      p0y: 0,
      p1x: 0,
      p1y: 0,
      p2x: 0,
      p2y: 0,
      t: 0,
      duration: 0.55,
      scale: 0.36,
      trailAccum: 0,
    });
  }
  let orbCursor = 0;

  // 5. Sky Fireworks Rockets
  const rockets: SkyRocket[] = Array.from({ length: 10 }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    fuse: 0,
    isWillow: false,
    primaryColor: DRAGON_COLORS.imperialGold,
    secondaryColor: DRAGON_COLORS.dragonCyan,
    trailAccum: 0,
  }));

  const fwPalette = [
    DRAGON_COLORS.imperialGold,
    DRAGON_COLORS.dragonCyan,
    DRAGON_COLORS.templeCrimson,
    DRAGON_COLORS.jadeGlow,
    DRAGON_COLORS.emberOrange,
  ];
  let fwCounter = 0;
  let queuedFw = 0;
  let queuedFwTimer = 0;
  let ambientFwTimer = 1.8;

  // Active Dragon Fire Breath emitter state
  let breathDuration = 0;
  let breathIntensity = 1;
  let breathOriginX = 210;
  let breathOriginY = 115;
  let breathEmitAccum = 0;

  let pendingCoinWaves = 0;
  let pendingCoinTimer = 0;
  let pendingCoinCount = 0;
  let pendingCoinBoost = 1;

  const launchRocket = (forcedSide?: number) => {
    for (let i = 0; i < rockets.length; i++) {
      const r = rockets[i];
      if (r.active) continue;
      // Launch into dark starry sky flanks left & right of the central dragon
      const side = forcedSide ?? (fwCounter % 2 === 0 ? -1 : 1);
      const targetX = side < 0 ? width * (0.1 + Math.random() * 0.2) : width * (0.7 + Math.random() * 0.2);
      const targetY = height * (0.14 + Math.random() * 0.28);
      r.active = true;
      r.x = targetX + (Math.random() - 0.5) * 26;
      r.y = height * 0.85;
      r.fuse = 0.36 + Math.random() * 0.2;
      r.vx = (targetX - r.x) / r.fuse;
      r.vy = (targetY - r.y) / r.fuse;
      r.isWillow = fwCounter % 2 === 1;
      r.primaryColor = fwPalette[fwCounter % fwPalette.length];
      r.secondaryColor = fwPalette[(fwCounter + 1) % fwPalette.length];
      r.trailAccum = 0;
      fwCounter++;
      return true;
    }
    return false;
  };

  const explodeRocket = (r: SkyRocket) => {
    const vp = Math.max(0.42, Math.min(1.0, Math.min(width, height) / 300));
    const count = r.isWillow ? 28 : 34;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
      const spd = (48 + Math.random() * 88) * vp;
      const tint = i % 3 === 0 ? r.secondaryColor : r.primaryColor;
      spawnSpark(
        r.x,
        r.y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        r.isWillow ? 0.95 + Math.random() * 0.45 : 0.65 + Math.random() * 0.35,
        (0.24 + Math.random() * 0.14) * vp,
        0.04 * vp,
        tint,
        r.isWillow ? 2.1 : 1.75,
        r.isWillow ? 92 : 68,
        true
      );
    }
  };

  // ==========================================================================
  // Public Control Triggers
  // ==========================================================================

  const setBounds = (w: number, h: number) => {
    const prevW = Math.max(1, width);
    const prevH = Math.max(1, height);
    width = Math.max(1, w);
    height = Math.max(1, h);
    const sx = width / prevW;
    const sy = height / prevH;
    for (let i = 0; i < embers.length; i++) {
      embers[i].x *= sx;
      embers[i].y *= sy;
    }
  };

  const setAmbientEmbers = (enabled: boolean) => {
    ambientEmbersEnabled = enabled;
    emberLayer.visible = enabled;
  };

  const setAmbientFireworks = (enabled: boolean) => {
    ambientFireworksEnabled = enabled;
  };

  const triggerDragonBreath = (jawX: number, jawY: number, intensity = 1.0) => {
    breathOriginX = jawX;
    breathOriginY = jawY;
    breathDuration = Math.max(breathDuration, 1.0 + intensity * 0.55);
    breathIntensity = Math.min(2.4, Math.max(breathIntensity, intensity * 1.15));

    // Immediate molten imperial fire-cone & cyan lightning flash at jaw
    const vp = Math.max(0.45, Math.min(1.0, Math.min(width, height) / 300));
    const burstCount = Math.round(32 * Math.min(1.8, intensity));
    const palette = [
      DRAGON_COLORS.imperialGold,
      DRAGON_COLORS.templeCrimson,
      DRAGON_COLORS.dragonCyan,
      0xffffff,
    ];
    for (let i = 0; i < burstCount; i++) {
      const coneAngle = Math.PI * 0.5 + (Math.random() - 0.5) * 1.45;
      const spd = (95 + Math.random() * 195) * vp * Math.max(0.85, intensity);
      spawnSpark(
        jawX + (Math.random() - 0.5) * 20,
        jawY + (Math.random() - 0.5) * 12,
        Math.cos(coneAngle) * spd,
        Math.sin(coneAngle) * spd,
        0.55 + Math.random() * 0.48,
        (0.3 + Math.random() * 0.2) * vp,
        0.04 * vp,
        palette[i % palette.length],
        1.7,
        40,
        i % 3 === 0,
      );
    }
  };

  const triggerFireworkSalvo = (count = 5) => {
    const n = Math.max(1, Math.min(20, Math.round(count)));
    const immediate = Math.min(2, n);
    for (let i = 0; i < immediate; i++) {
      launchRocket(i % 2 === 0 ? -1 : 1);
    }
    queuedFw = Math.min(24, queuedFw + Math.max(0, n - immediate));
    queuedFwTimer = 0.16;
  };

  const triggerCoinShower = (tier: WinTier) => {
    if (tier === 'NONE') return;
    const ox = width * 0.5;
    const oy = height * 0.52;
    const vp = Math.max(0.45, Math.min(1.0, Math.min(width, height) / 300));
    if (tier !== 'COMBO') {
      const flareCount = tier === 'EUPHORIA' ? 42 : tier === 'MEGA' ? 30 : 22;
      for (let i = 0; i < flareCount; i++) {
        const ang = (i / flareCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
        const spd = (80 + Math.random() * 140) * vp;
        spawnSpark(
          ox,
          oy,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd - 35,
          0.65 + Math.random() * 0.45,
          0.26 * vp,
          0.03 * vp,
          i % 3 === 0 ? DRAGON_COLORS.dragonCyan : i % 2 === 0 ? DRAGON_COLORS.imperialGold : DRAGON_COLORS.templeCrimson,
          1.8,
          90,
          true,
        );
      }
    }
    if (tier === 'COMBO') {
      for (let i = 0; i < 12; i++) spawnCoin(ox, oy, 0.85);
    } else if (tier === 'BIG') {
      for (let i = 0; i < 24; i++) spawnCoin(ox, oy, 1.0);
      pendingCoinWaves = 1;
      pendingCoinCount = 16;
      pendingCoinBoost = 1.0;
      pendingCoinTimer = 0.3;
    } else if (tier === 'MEGA') {
      for (let i = 0; i < 32; i++) spawnCoin(ox, oy, 1.12);
      pendingCoinWaves = 2;
      pendingCoinCount = 22;
      pendingCoinBoost = 1.1;
      pendingCoinTimer = 0.26;
    } else {
      for (let i = 0; i < 42; i++) spawnCoin(ox, oy, 1.22);
      pendingCoinWaves = 3;
      pendingCoinCount = 28;
      pendingCoinBoost = 1.18;
      pendingCoinTimer = 0.24;
    }
  };

  const triggerBurstAt = (
    x: number,
    y: number,
    count = 16,
    color: number = DRAGON_COLORS.imperialGold,
    spread = 1.0
  ) => {
    const vp = Math.max(0.45, Math.min(1.0, Math.min(width, height) / 300));
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const spd = (45 + Math.random() * 125) * spread * vp;
      const tint = i % 3 === 0 ? DRAGON_COLORS.dragonCyan : color;
      spawnSpark(
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd - 20,
        0.42 + Math.random() * 0.36,
        (0.26 + Math.random() * 0.16) * vp,
        0.04 * vp,
        tint,
        2.2,
        150,
        true
      );
    }
  };

  const triggerSoulOrb = (
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    color: number = DRAGON_COLORS.dragonCyan
  ) => {
    const orb = orbs[orbCursor];
    orbCursor = (orbCursor + 1) % maxOrbs;
    orb.active = true;
    orb.p0x = fromX;
    orb.p0y = fromY;
    const midX = (fromX + toX) * 0.5 + (Math.random() - 0.5) * width * 0.34;
    const midY = Math.min(fromY, toY) - 24 - Math.random() * 38;
    orb.p1x = midX;
    orb.p1y = midY;
    orb.p2x = toX;
    orb.p2y = toY;
    orb.t = 0;
    orb.duration = 0.48 + Math.random() * 0.18;
    orb.scale = 0.32 + Math.random() * 0.14;
    orb.trailAccum = 0;
    orb.sprite.tint = color;
    orb.sprite.position.set(fromX, fromY);
    orb.sprite.scale.set(orb.scale);
    orb.sprite.alpha = 1;
    orb.sprite.visible = true;
  };

  // ==========================================================================
  // Per-Frame Update
  // ==========================================================================

  const update = (
    dt: number,
    elapsed: number,
    jawX: number,
    jawY: number,
    reducedMotion: boolean
  ) => {
    const motionScale = reducedMotion ? 0.3 : 1.0;

    // 1. Ambient rising temple embers
    if (ambientEmbersEnabled) {
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        e.y -= e.speedY * dt * motionScale;
        if (e.y < -12) {
          e.y = height + 8;
          e.x = Math.random() * width;
        }
        const swayX = e.x + Math.sin(elapsed * 1.4 + e.phase) * 12;
        e.sprite.position.set(swayX, e.y);
        e.sprite.alpha = (0.28 + 0.35 * (0.5 + 0.5 * Math.sin(elapsed * 3.2 + e.phase))) * (1 - Math.max(0, 1 - e.y / Math.max(1, height)) * 0.4);
      }
    }

    // 2. Volumetric Dragon Fire Breath Cone erupting downward from jaws!
    if (breathDuration > 0) {
      breathDuration = Math.max(0, breathDuration - dt);
      breathOriginX = jawX;
      breathOriginY = jawY;
      const vp = Math.max(0.45, Math.min(1.0, Math.min(width, height) / 260));
      breathEmitAccum += dt * 115 * breathIntensity * motionScale;
      while (breathEmitAccum >= 1) {
        breathEmitAccum -= 1;
        // Sweep cone slightly left-right while roaring downward toward reels!
        const sweepAngle = Math.sin(elapsed * 9.5) * 0.32;
        const coneAngle = Math.PI * 0.5 + sweepAngle + (Math.random() - 0.5) * 0.58;
        const spd = (155 + Math.random() * 190) * breathIntensity * vp;
        const roll = Math.random();
        const tint =
          roll < 0.22
            ? DRAGON_COLORS.dragonCyan
            : roll < 0.55
              ? DRAGON_COLORS.imperialGold
              : roll < 0.85
                ? DRAGON_COLORS.emberOrange
                : DRAGON_COLORS.templeCrimson;

        spawnSpark(
          breathOriginX + (Math.random() - 0.5) * 14 * vp,
          breathOriginY + (Math.random() - 0.5) * 8 * vp,
          Math.cos(coneAngle) * spd,
          Math.sin(coneAngle) * spd,
          0.34 + Math.random() * 0.28,
          (0.32 + Math.random() * 0.26) * vp,
          (0.68 + Math.random() * 0.32) * vp,
          tint,
          1.45,
          -20,
          false
        );
      }
      if (breathDuration <= 0) breathIntensity = 1;
    }

    // 3. Ambient Sky Fireworks + Staggered Salvos
    if (ambientFireworksEnabled && !reducedMotion) {
      ambientFwTimer -= dt;
      if (ambientFwTimer <= 0) {
        launchRocket();
        ambientFwTimer = 2.8 + Math.random() * 2.0;
      }
    }
    if (queuedFw > 0) {
      queuedFwTimer -= dt;
      if (queuedFwTimer <= 0) {
        launchRocket();
        queuedFw--;
        queuedFwTimer = 0.16 + Math.random() * 0.1;
      }
    }

    for (let i = 0; i < rockets.length; i++) {
      const r = rockets[i];
      if (!r.active) continue;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.fuse -= dt;
      r.trailAccum += dt;
      if (r.trailAccum >= 0.025) {
        r.trailAccum = 0;
        spawnSpark(
          r.x,
          r.y,
          (Math.random() - 0.5) * 12,
          16,
          0.24,
          0.16,
          0.03,
          DRAGON_COLORS.goldLight,
          2.0,
          35,
          false
        );
      }
      if (r.fuse <= 0) {
        r.active = false;
        explodeRocket(r);
      }
    }

    // 4. Update all sparks & fire particles
    for (let i = 0; i < maxSparks; i++) {
      const p = sparks[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const dragF = Math.max(0.25, 1 - p.drag * dt);
      p.vx *= dragF;
      p.vy = p.vy * dragF + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const t = 1 - p.life / p.maxLife;
      const sc = p.startScale + (p.endScale - p.startScale) * t;
      const fade = Math.pow(1 - t, 0.85);
      const tw = p.twinkle ? 0.62 + 0.38 * Math.sin(elapsed * 28 + i * 3.1) : 1.0;

      p.sprite.position.set(p.x, p.y);
      p.sprite.scale.set(sc);
      p.sprite.alpha = fade * tw;
    }

    // 5. Update 3D-Projected Spinning Gold Coins
    if (pendingCoinWaves > 0) {
      pendingCoinTimer -= dt;
      if (pendingCoinTimer <= 0) {
        for (let i = 0; i < pendingCoinCount; i++) {
          spawnCoin(width * 0.5, height * 0.52, pendingCoinBoost);
        }
        pendingCoinWaves--;
        pendingCoinTimer = 0.25;
      }
    }

    for (let i = 0; i < maxCoins; i++) {
      const c = coins[i];
      if (!c.active) continue;
      c.life -= dt;
      if (c.life <= 0 || c.y > height + 36) {
        c.active = false;
        c.sprite.visible = false;
        continue;
      }
      c.vy += 460 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.spin += c.spinSpeed * dt;

      const flipX = Math.cos(c.spin);
      const sx = (Math.abs(flipX) < 0.14 ? (flipX < 0 ? -0.14 : 0.14) : flipX) * c.scale;
      c.sprite.position.set(c.x, c.y);
      c.sprite.scale.set(sx, c.scale);
      c.sprite.rotation += c.rotSpeed * dt;
      c.sprite.alpha = Math.min(1, c.life * 2.5);
    }

    // 6. Update Curving Dragon Soul Orbs (quadratic Bézier flight to top bar)
    for (let i = 0; i < maxOrbs; i++) {
      const o = orbs[i];
      if (!o.active) continue;
      o.t += dt / o.duration;
      if (o.t >= 1) {
        o.active = false;
        o.sprite.visible = false;
        triggerBurstAt(o.p2x, o.p2y, 6, DRAGON_COLORS.dragonCyan, 0.5);
        continue;
      }
      const ease = 1 - Math.pow(1 - o.t, 2.2);
      const u = 1 - ease;
      const x = u * u * o.p0x + 2 * u * ease * o.p1x + ease * ease * o.p2x;
      const y = u * u * o.p0y + 2 * u * ease * o.p1y + ease * ease * o.p2y;

      o.sprite.position.set(x, y);
      o.sprite.scale.set(o.scale * (0.85 + Math.sin(o.t * Math.PI) * 0.45));
      o.sprite.rotation += dt * 8;

      o.trailAccum += dt;
      if (o.trailAccum >= 0.022) {
        o.trailAccum = 0;
        spawnSpark(
          x,
          y,
          (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 18,
          0.2,
          0.16,
          0.03,
          o.sprite.tint as number,
          2.0,
          0,
          false
        );
      }
    }
  };

  const clear = () => {
    breathDuration = 0;
    queuedFw = 0;
    pendingCoinWaves = 0;
    for (const s of sparks) {
      s.active = false;
      s.sprite.visible = false;
    }
    for (const c of coins) {
      c.active = false;
      c.sprite.visible = false;
    }
    for (const o of orbs) {
      o.active = false;
      o.sprite.visible = false;
    }
    for (const r of rockets) {
      r.active = false;
    }
  };

  const dispose = () => {
    clear();
    glowWhiteTex.destroy(true);
    starWhiteTex.destroy(true);
    coinTex.destroy(true);
    root.destroy({ children: true });
  };

  return {
    root,
    setBounds,
    setAmbientEmbers,
    setAmbientFireworks,
    triggerDragonBreath,
    triggerFireworkSalvo,
    triggerCoinShower,
    triggerBurstAt,
    triggerSoulOrb,
    update,
    clear,
    dispose,
  };
}
