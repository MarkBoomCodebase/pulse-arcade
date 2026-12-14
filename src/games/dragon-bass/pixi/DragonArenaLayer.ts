import { Container, Graphics, MeshPlane, Rectangle, Sprite, Texture } from 'pixi.js';
import type { BeatTick, CharacterMood, StageMode, WinTier } from '../../aetherland/types';
import { createDragonParticleSystem, type DragonParticleSystem } from './DragonParticles';
import {
  createGlowSpriteTexture,
  createSafeShockwaveFilter,
  createStarFlareTexture,
  DRAGON_COLORS,
  type DragonShockwaveFilter,
} from './DragonShaders';

const VERTS_X = 24;
const VERTS_Y = 16;

// Exact calibrated anchor coordinates on dragon-arena.jpg (16:9 studio key-art)
const LEFT_EYE_UV = { u: 0.475, v: 0.355 };
const RIGHT_EYE_UV = { u: 0.525, v: 0.355 };
const JAW_UV = { u: 0.5, v: 0.49 };

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export interface DragonArenaLayer {
  root: Container;
  setTexture: (texture: Texture) => void;
  resize: (width: number, height: number) => void;
  setMood: (mood: CharacterMood) => void;
  setStageMode: (mode: StageMode) => void;
  setRageLevel: (normalized0To1: number) => void;
  triggerDragonBreath: (intensity?: number) => void;
  triggerShockwave: (intensity?: number, normX?: number, normY?: number) => void;
  triggerWinCelebration: (tier: WinTier) => void;
  triggerGrandDragonShow: () => void;
  triggerShake: (amount: number) => void;
  update: (dt: number, elapsed: number, beat: BeatTick, reducedMotion: boolean) => void;
  dispose: () => void;
}

export function createDragonArenaLayer(): DragonArenaLayer {
  const root = new Container();
  const stageShakeWrap = new Container();
  root.addChild(stageShakeWrap);

  // Dark obsidian temple placeholder visible immediately before image loads
  const fallbackBg = new Graphics();
  stageShakeWrap.addChild(fallbackBg);

  // Subdivided 24x16 MeshPlane carrying the 2.5D breathing studio Celestial Dragon key-art
  const meshContainer = new Container();
  stageShakeWrap.addChild(meshContainer);

  let meshPlane: MeshPlane | null = null;
  let baseVertices: Float32Array | null = null;
  let texWidth = 1280;
  let texHeight = 720;

  // Sweeping temple volumetric light beams (additive)
  const beamLayer = new Container();
  stageShakeWrap.addChild(beamLayer);
  const beamGraphics: Graphics[] = [];
  const beamColors = [
    DRAGON_COLORS.imperialGold,
    DRAGON_COLORS.dragonCyan,
    DRAGON_COLORS.imperialGold,
    DRAGON_COLORS.dragonCyan,
  ];
  for (let i = 0; i < 4; i++) {
    const g = new Graphics();
    g.blendMode = 'add';
    beamLayer.addChild(g);
    beamGraphics.push(g);
  }

  // Subtle midnight Free Spins atmosphere tint overlay
  const midnightWash = new Graphics();
  midnightWash.blendMode = 'add';
  midnightWash.alpha = 0;
  stageShakeWrap.addChild(midnightWash);

  // Additive GPU Eye Flares + Molten Jaw Furnace Glow
  const flareLayer = new Container();
  stageShakeWrap.addChild(flareLayer);

  const cyanEyeTex = createStarFlareTexture(DRAGON_COLORS.dragonCyan, 96);
  const jawGlowTex = createGlowSpriteTexture(DRAGON_COLORS.imperialGold, 128);
  const breathConeTex = createGlowSpriteTexture(DRAGON_COLORS.emberOrange, 128);

  const leftEyeFlare = new Sprite(cyanEyeTex);
  leftEyeFlare.anchor.set(0.5);
  leftEyeFlare.blendMode = 'add';
  leftEyeFlare.alpha = 0.72;

  const rightEyeFlare = new Sprite(cyanEyeTex);
  rightEyeFlare.anchor.set(0.5);
  rightEyeFlare.blendMode = 'add';
  rightEyeFlare.alpha = 0.72;

  const jawGlow = new Sprite(jawGlowTex);
  jawGlow.anchor.set(0.5);
  jawGlow.blendMode = 'add';
  jawGlow.alpha = 0.35;

  const breathBeamSprite = new Sprite(breathConeTex);
  breathBeamSprite.anchor.set(0.5, 0.08);
  breathBeamSprite.blendMode = 'add';
  breathBeamSprite.alpha = 0;

  flareLayer.addChild(breathBeamSprite, jawGlow, leftEyeFlare, rightEyeFlare);

  // GPU Particles (drifting embers, ambient sky fireworks, Dragon Fire Breath, spinning coins)
  const particles: DragonParticleSystem = createDragonParticleSystem({
    maxSparks: 280,
    maxCoins: 64,
    maxOrbs: 12,
    emberCount: 28,
  });
  particles.setAmbientEmbers(true);
  particles.setAmbientFireworks(true);
  stageShakeWrap.addChild(particles.root);

  // Custom GLSL Screen-Space Shockwave Ripple Filter attached to root
  const shockwaveFilter: DragonShockwaveFilter | null = createSafeShockwaveFilter();
  if (shockwaveFilter) {
    root.filters = [shockwaveFilter];
  }

  // Layout & animation state
  let viewW = 420;
  let viewH = 220;
  let coverScale = 1;
  let coverOffsetX = 0;
  let coverOffsetY = 0;

  let mood: CharacterMood = 'idle';
  let stageMode: StageMode = 'twilight';
  let rageLevel = 0;
  let midnightBlend = 0;

  let zoomCurrent = 1;
  let lungeBoost = 0;
  let breathGlow = 0;
  let eyeFlareBoost = 0;
  let shakeTrauma = 0;

  // Active shockwave state
  let shockActive = false;
  let shockProgress = 0;
  let shockStrength = 0;
  let shockCenterX = JAW_UV.u;
  let shockCenterY = JAW_UV.v;

  // Map key-art UV (0..1, 0..1) into live viewport pixel coordinates (including zoom/lunge)
  const uvToScreen = (u: number, v: number): { x: number; y: number } => {
    const rawX = coverOffsetX + u * texWidth * coverScale;
    const rawY = coverOffsetY + v * texHeight * coverScale;
    const pivotX = viewW * 0.5;
    const pivotY = viewH * 0.46;
    return {
      x: pivotX + (rawX - pivotX) * zoomCurrent,
      y: pivotY + (rawY - pivotY) * zoomCurrent,
    };
  };

  const layoutScene = () => {
    root.filterArea = new Rectangle(0, 0, viewW, viewH);
    fallbackBg.clear();
    fallbackBg.rect(0, 0, viewW, viewH).fill(DRAGON_COLORS.obsidian);

    midnightWash.clear();
    midnightWash.rect(0, 0, viewW, viewH).fill(0x0c3456);

    // Aspect-cover framing keeping dragon's eyes, horns & jaws prominently framed
    coverScale = Math.max(viewW / Math.max(1, texWidth), viewH / Math.max(1, texHeight)) * 1.03;
    const dispW = texWidth * coverScale;
    const dispH = texHeight * coverScale;
    coverOffsetX = (viewW - dispW) * 0.5;
    // Slight vertical framing bias so horns and open fiery jaws sit cleanly above bottom rim
    coverOffsetY = (viewH - dispH) * 0.42;

    if (meshPlane) {
      meshPlane.scale.set(coverScale);
      meshPlane.position.set(coverOffsetX, coverOffsetY);
    }

    // Rebuild temple volumetric spotlight cones
    for (let i = 0; i < beamGraphics.length; i++) {
      const g = beamGraphics[i];
      g.clear();
      const beamH = viewH * 1.35;
      const topW = Math.max(16, viewW * 0.045);
      const botW = Math.max(58, viewW * 0.16);
      g.poly([-topW * 0.5, 0, topW * 0.5, 0, botW * 0.5, beamH, -botW * 0.5, beamH]);
      g.fill({ color: beamColors[i], alpha: 0.085 });
      const side = i < 2 ? -1 : 1;
      const idx = i % 2;
      g.position.set(viewW * (0.5 + side * (0.24 + idx * 0.17)), -14);
    }

    particles.setBounds(viewW, viewH);
  };

  const setTexture = (texture: Texture) => {
    texWidth = Math.max(1, texture.width || 1280);
    texHeight = Math.max(1, texture.height || 720);

    if (meshPlane) {
      meshContainer.removeChild(meshPlane);
      meshPlane.destroy();
    }

    meshPlane = new MeshPlane({
      texture,
      verticesX: VERTS_X,
      verticesY: VERTS_Y,
    });
    const posAttr = meshPlane.geometry.getAttribute('aPosition');
    baseVertices = new Float32Array(posAttr.buffer.data as Float32Array);

    meshContainer.addChild(meshPlane);
    layoutScene();
  };

  const resize = (width: number, height: number) => {
    viewW = Math.max(1, width);
    viewH = Math.max(1, height);
    layoutScene();
  };

  const setMood = (nextMood: CharacterMood) => {
    mood = nextMood;
    if (nextMood === 'combo') {
      lungeBoost = Math.max(lungeBoost, 0.06);
      eyeFlareBoost = Math.max(eyeFlareBoost, 0.7);
    } else if (nextMood === 'bigWin') {
      lungeBoost = Math.max(lungeBoost, 0.1);
      eyeFlareBoost = Math.max(eyeFlareBoost, 1.1);
    } else if (nextMood === 'euphoria') {
      lungeBoost = Math.max(lungeBoost, 0.14);
      eyeFlareBoost = Math.max(eyeFlareBoost, 1.4);
    }
  };

  const setStageMode = (mode: StageMode) => {
    stageMode = mode;
    if (mode === 'midnight') {
      triggerShockwave(0.9);
      particles.triggerFireworkSalvo(4);
    }
  };

  const setRageLevel = (normalized0To1: number) => {
    rageLevel = Math.max(0, Math.min(1, normalized0To1));
  };

  const triggerDragonBreath = (intensity = 1.0) => {
    const jaw = uvToScreen(JAW_UV.u, JAW_UV.v);
    particles.triggerDragonBreath(jaw.x, jaw.y, intensity);
    breathGlow = Math.min(1.6, Math.max(breathGlow, 1.05 * intensity));
    eyeFlareBoost = Math.max(eyeFlareBoost, 1.25);
    lungeBoost = Math.max(lungeBoost, 0.095);
    triggerShake(Math.min(0.85, 0.42 * intensity));
  };

  const triggerShockwave = (intensity = 1.0, normX?: number, normY?: number) => {
    const jaw = uvToScreen(JAW_UV.u, JAW_UV.v);
    shockCenterX = normX ?? jaw.x / Math.max(1, viewW);
    shockCenterY = normY ?? jaw.y / Math.max(1, viewH);
    shockActive = true;
    shockProgress = 0;
    shockStrength = Math.min(0.06, 0.028 * Math.max(0.5, intensity));
  };

  const triggerShake = (amount: number) => {
    shakeTrauma = Math.min(1, Math.max(shakeTrauma, amount));
  };

  const triggerWinCelebration = (tier: WinTier) => {
    if (tier === 'NONE') return;
    if (tier === 'COMBO') {
      setMood('combo');
      triggerDragonBreath(0.75);
      particles.triggerFireworkSalvo(2);
      particles.triggerCoinShower('COMBO');
    } else if (tier === 'BIG') {
      setMood('bigWin');
      triggerDragonBreath(1.15);
      triggerShockwave(1.0);
      particles.triggerFireworkSalvo(5);
      particles.triggerCoinShower('BIG');
    } else if (tier === 'MEGA') {
      setMood('bigWin');
      triggerDragonBreath(1.45);
      triggerShockwave(1.3);
      particles.triggerFireworkSalvo(9);
      particles.triggerCoinShower('MEGA');
    } else {
      setMood('euphoria');
      triggerDragonBreath(1.85);
      triggerShockwave(1.6);
      particles.triggerFireworkSalvo(14);
      particles.triggerCoinShower('EUPHORIA');
    }
  };

  const triggerGrandDragonShow = () => {
    setMood('euphoria');
    triggerDragonBreath(2.0);
    triggerShockwave(1.7);
    particles.triggerFireworkSalvo(16);
    particles.triggerCoinShower('EUPHORIA');
    triggerShake(0.88);
  };

  const update = (dt: number, elapsed: number, beat: BeatTick, reducedMotion: boolean) => {
    const motionScale = reducedMotion ? 0.2 : 1.0;
    const kick = Math.pow(Math.max(0, 1 - beat.phase), 2.6) * (0.65 + beat.intensity * 0.5);

    midnightBlend = damp(midnightBlend, stageMode === 'midnight' ? 1 : 0, 3.5, dt);
    lungeBoost = damp(lungeBoost, 0, 4.5, dt);
    breathGlow = Math.max(0, breathGlow - dt * 1.45);
    eyeFlareBoost = Math.max(0, eyeFlareBoost - dt * 1.8);

    // Target organic Dragon Lunge Zoom per mood
    const moodZoom =
      mood === 'euphoria'
        ? 1.095
        : mood === 'bigWin'
          ? 1.065
          : mood === 'combo'
            ? 1.035
            : mood === 'anticipation'
              ? 0.985
              : mood === 'freeSpins'
                ? 1.04
                : 1.0;
    const targetZoom = moodZoom + lungeBoost + kick * 0.014 * motionScale;
    zoomCurrent = damp(zoomCurrent, targetZoom, 6.5, dt);

    // Apply zoom smoothly around dragon head pivot
    const pivotX = viewW * 0.5;
    const pivotY = viewH * 0.46;
    meshContainer.pivot.set(pivotX, pivotY);
    meshContainer.position.set(pivotX, pivotY);
    meshContainer.scale.set(zoomCurrent);

    // 1. Live 24x16 MeshPlane Vertex Deformation (Breathing Dragon + Whiskers + Clouds)
    if (meshPlane && baseVertices) {
      const posAttr = meshPlane.geometry.getAttribute('aPosition');
      const data = posAttr.buffer.data as Float32Array;
      const breathWave = Math.sin(elapsed * 2.4) * 0.65 + kick * 0.65;
      const coilTension = mood === 'anticipation' ? 1.0 : 0.0;
      const intensityMult = (1.0 + rageLevel * 0.45 + midnightBlend * 0.35 + breathGlow * 0.5) * motionScale;

      for (let iy = 0; iy < VERTS_Y; iy++) {
        const v = iy / (VERTS_Y - 1);
        for (let ix = 0; ix < VERTS_X; ix++) {
          const u = ix / (VERTS_X - 1);
          const idx = (iy * VERTS_X + ix) * 2;
          const bx = baseVertices[idx];
          const by = baseVertices[idx + 1];

          // Anchor edges cleanly to avoid exposing background seams
          const edgePin =
            Math.min(u, 1 - u, v, 1 - v) < 0.04
              ? Math.min(u, 1 - u, v, 1 - v) / 0.04
              : 1.0;

          // Organic breathing heave around chest/coiled neck (0.50, 0.60)
          const dxChest = u - 0.5;
          const dyChest = v - 0.6;
          const distChest = Math.sqrt(dxChest * dxChest + dyChest * dyChest);
          const chestMask = Math.exp(-distChest * distChest * 11.0);

          // Head & jaw subtle rhythmic bob around (0.50, 0.40)
          const dxHead = u - 0.5;
          const dyHead = v - 0.4;
          const headMask = Math.exp(-(dxHead * dxHead + dyHead * dyHead) * 18.0);

          // Flowing sinusoidal wave on dragon whiskers/mane & flanking temple mist clouds
          const flankMask = Math.min(1, Math.abs(u - 0.5) * 3.1) * Math.exp(-Math.pow((v - 0.42) * 2.5, 2));
          const whiskerWaveX = Math.sin(elapsed * 3.1 + v * 7.5 + u * 5.0) * 6.5 * flankMask;
          const whiskerWaveY = Math.cos(elapsed * 2.6 + u * 8.0) * 4.5 * flankMask;

          const breathX = dxChest * chestMask * breathWave * 22.0;
          const breathY =
            dyChest * chestMask * breathWave * 16.0 -
            headMask * (breathWave * 7.5 - coilTension * 10.0) +
            (coilTension > 0 ? Math.sin(elapsed * 36 + u * 12) * 2.5 * headMask : 0);

          data[idx] = bx + (breathX + whiskerWaveX) * edgePin * intensityMult;
          data[idx + 1] = by + (breathY + whiskerWaveY) * edgePin * intensityMult;
        }
      }
      posAttr.buffer.update();
    }

    // 2. Track Eye Flares, Jaw Furnace Glow & Volumetric Fire Breath Cone to exact deformed UVs
    const leftEye = uvToScreen(LEFT_EYE_UV.u, LEFT_EYE_UV.v);
    const rightEye = uvToScreen(RIGHT_EYE_UV.u, RIGHT_EYE_UV.v);
    const jaw = uvToScreen(JAW_UV.u, JAW_UV.v);
    const vpScale = Math.max(0.35, Math.min(1.0, Math.min(viewW, viewH) / 260));

    const eyePulse = 0.28 + kick * 0.14 + rageLevel * 0.12 + eyeFlareBoost * 0.24 + midnightBlend * 0.1;
    const eyeAlpha = Math.min(1.0, 0.62 + kick * 0.25 + eyeFlareBoost * 0.35 + rageLevel * 0.2);
    leftEyeFlare.position.set(leftEye.x, leftEye.y);
    leftEyeFlare.scale.set(eyePulse * vpScale);
    leftEyeFlare.alpha = eyeAlpha;
    leftEyeFlare.rotation = elapsed * 0.55 * motionScale;

    rightEyeFlare.position.set(rightEye.x, rightEye.y);
    rightEyeFlare.scale.set(eyePulse * vpScale);
    rightEyeFlare.alpha = eyeAlpha;
    rightEyeFlare.rotation = -elapsed * 0.55 * motionScale;

    // Molten jaw furnace glow & roaring plasma cone
    jawGlow.position.set(jaw.x, jaw.y);
    const jawScale = (0.28 + kick * 0.12 + breathGlow * 0.45 + rageLevel * 0.15) * vpScale;
    jawGlow.scale.set(jawScale);
    jawGlow.alpha = Math.min(0.95, 0.26 + kick * 0.18 + breathGlow * 0.68 + rageLevel * 0.22);
    jawGlow.tint = midnightBlend > 0.5 ? DRAGON_COLORS.dragonCyan : DRAGON_COLORS.imperialGold;

    breathBeamSprite.position.set(jaw.x, jaw.y - 4);
    breathBeamSprite.alpha = Math.min(0.85, breathGlow * 0.62);
    breathBeamSprite.scale.set(
      (0.55 + breathGlow * 0.55) * vpScale,
      (1.2 + breathGlow * 0.95) * vpScale
    );
    breathBeamSprite.rotation = Math.sin(elapsed * 11) * 0.18 * motionScale;

    // 3. Sweeping Temple Volumetric Light Beams & Midnight Wash
    for (let i = 0; i < beamGraphics.length; i++) {
      const g = beamGraphics[i];
      const side = i < 2 ? -1 : 1;
      const baseRot = side * (0.26 + (i % 2) * 0.14);
      g.rotation = baseRot + Math.sin(elapsed * (0.75 + midnightBlend * 0.6) + i * 1.4) * 0.18 * motionScale;
      g.alpha = 0.55 + kick * 0.4 + midnightBlend * 0.35 + breathGlow * 0.3;
    }
    midnightWash.alpha = midnightBlend * (0.24 + kick * 0.1);

    // 4. Custom GLSL Shockwave Ripple Filter progression
    if (shockwaveFilter && shockActive) {
      shockProgress += dt * 1.38;
      if (shockProgress >= 1) {
        shockActive = false;
        shockwaveFilter.setState(shockCenterX, shockCenterY, 0, 0, 0.14, viewW / Math.max(1, viewH));
      } else {
        const radius = shockProgress * 1.18;
        const fade = Math.pow(1 - shockProgress, 1.35);
        shockwaveFilter.setState(
          shockCenterX,
          shockCenterY,
          radius,
          shockStrength * fade,
          0.11 + shockProgress * 0.08,
          viewW / Math.max(1, viewH)
        );
      }
    }

    // 5. Damped Trauma Camera Shake
    if (shakeTrauma > 0.001) {
      const p = shakeTrauma * shakeTrauma * (reducedMotion ? 0.25 : 1.0);
      stageShakeWrap.position.set(
        Math.sin(elapsed * 54.0) * 11.0 * p,
        Math.cos(elapsed * 61.5) * 8.5 * p
      );
      shakeTrauma = Math.max(0, shakeTrauma - dt * 1.85);
    } else if (stageShakeWrap.position.x !== 0 || stageShakeWrap.position.y !== 0) {
      stageShakeWrap.position.set(0, 0);
    }

    // 6. Update GPU Particles (Embers, Sky Fireworks, Fire Breath, Gold Coins)
    particles.update(dt, elapsed, jaw.x, jaw.y, reducedMotion);
  };

  const dispose = () => {
    root.filters = null;
    shockwaveFilter?.destroy();
    particles.dispose();
    cyanEyeTex.destroy(true);
    jawGlowTex.destroy(true);
    breathConeTex.destroy(true);
    root.destroy({ children: true });
  };

  return {
    root,
    setTexture,
    resize,
    setMood,
    setStageMode,
    setRageLevel,
    triggerDragonBreath,
    triggerShockwave,
    triggerWinCelebration,
    triggerGrandDragonShow,
    triggerShake,
    update,
    dispose,
  };
}
