import * as THREE from 'three';
import type { WinTier } from '../types';
import { STAGE_COLORS, type StageVariant } from './lighting';

export interface ParticleSystems {
  root: THREE.Group;
  triggerPyro: (intensity?: number) => void;
  triggerFireworkSalvo: (count?: number) => void;
  triggerFlameJets: (intensity?: number) => void;
  triggerCoinShower: (tier: WinTier) => void;
  triggerConfetti: (count?: number) => void;
  triggerEncoreStrike: () => void;
  update: (dt: number, elapsed: number, reducedMotion: boolean) => void;
  dispose: () => void;
}

export interface ParticleSystemHooks {
  onDetonation?: (intensity: number, color: THREE.Color) => void;
}

function createStarFlareSprite(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.18, 'rgba(255, 252, 235, 0.95)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.42)');
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.08)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle crisp 4-point star glint for firework sparkles
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(c, c, c * 0.72, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(c, c, 2.2, c * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

type ShellType = 'willow' | 'peony' | 'doubleRing' | 'crackle';

interface PyroRocket {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
  colorIdx: number;
  shellType: ShellType;
  trailTimer: number;
}

export function createParticleSystems(
  variant: StageVariant,
  hooks: ParticleSystemHooks = {}
): ParticleSystems {
  const root = new THREE.Group();
  const spriteTex = createStarFlareSprite();

  const palette = [
    new THREE.Color(STAGE_COLORS.pyroGold),
    new THREE.Color(STAGE_COLORS.laserCyan),
    new THREE.Color(STAGE_COLORS.dropMagenta),
    new THREE.Color(STAGE_COLORS.warmHighlight),
    new THREE.Color(STAGE_COLORS.ultraviolet),
  ];
  const whiteHot = new THREE.Color(0xfffcf0);

  // ==========================================================================
  // 1. Ambient Stage Dust / Light Motes (THREE.Points)
  // ==========================================================================
  const moteCount = variant === 'backdrop' ? 190 : 125;
  const motePositions = new Float32Array(moteCount * 3);
  const moteColors = new Float32Array(moteCount * 3);
  const motePhases = new Float32Array(moteCount);
  const moteBaseX = new Float32Array(moteCount);
  const moteSpeedY = new Float32Array(moteCount);

  const spreadX = variant === 'backdrop' ? 15 : 9.6;
  const maxH = variant === 'backdrop' ? 6.8 : 5.2;

  for (let i = 0; i < moteCount; i++) {
    const x = (Math.random() - 0.5) * spreadX;
    const y = Math.random() * maxH;
    const z = -2.4 + Math.random() * 5.6;
    motePositions[i * 3] = x;
    motePositions[i * 3 + 1] = y;
    motePositions[i * 3 + 2] = z;
    moteBaseX[i] = x;
    motePhases[i] = Math.random() * Math.PI * 2;
    moteSpeedY[i] = 0.14 + Math.random() * 0.22;

    const c = palette[i % palette.length];
    moteColors[i * 3] = c.r;
    moteColors[i * 3 + 1] = c.g;
    moteColors[i * 3 + 2] = c.b;
  }

  const moteGeo = new THREE.BufferGeometry();
  const motePosAttr = new THREE.BufferAttribute(motePositions, 3);
  moteGeo.setAttribute('position', motePosAttr);
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteColors, 3));

  const moteMat = new THREE.PointsMaterial({
    size: variant === 'backdrop' ? 0.16 : 0.125,
    map: spriteTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    sizeAttenuation: true,
  });
  root.add(new THREE.Points(moteGeo, moteMat));

  // ==========================================================================
  // 2. Cinema-Grade 3D Multi-Stage Fireworks & Flame-Jet Spark Pool (1,500 pts)
  // ==========================================================================
  const maxSparks = 1500;
  const sparkPos = new Float32Array(maxSparks * 3);
  const sparkCol = new Float32Array(maxSparks * 3);
  const sparkVel = new Float32Array(maxSparks * 3);
  const sparkLife = new Float32Array(maxSparks);
  const sparkMaxLife = new Float32Array(maxSparks);
  const sparkStartCol = new Float32Array(maxSparks * 3);
  const sparkEndCol = new Float32Array(maxSparks * 3);
  const sparkDrag = new Float32Array(maxSparks);
  const sparkGravity = new Float32Array(maxSparks);
  // Flags: bit 1 = twinkle glitter, bit 2 = crossette crackle split on death, bit 4 = trail emitter
  const sparkFlags = new Uint8Array(maxSparks);
  let sparkCursor = 0;

  for (let i = 0; i < maxSparks; i++) {
    sparkPos[i * 3 + 1] = -100;
  }

  const sparkGeo = new THREE.BufferGeometry();
  const sparkPosAttr = new THREE.BufferAttribute(sparkPos, 3);
  const sparkColAttr = new THREE.BufferAttribute(sparkCol, 3);
  sparkGeo.setAttribute('position', sparkPosAttr);
  sparkGeo.setAttribute('color', sparkColAttr);

  const sparkMat = new THREE.PointsMaterial({
    size: variant === 'backdrop' ? 0.3 : 0.21,
    map: spriteTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    sizeAttenuation: true,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  root.add(sparkPoints);

  // Real temporary sky-flash PointLight illuminating the mainstage arch on every detonation!
  const skyFlashLight = new THREE.PointLight(STAGE_COLORS.pyroGold, 0, 24, 1.3);
  skyFlashLight.position.set(0, 4.2, -2.6);
  root.add(skyFlashLight);
  let skyFlashPower = 0;

  const maxRockets = 20;
  const rockets: PyroRocket[] = Array.from({ length: maxRockets }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    fuse: 0,
    colorIdx: 0,
    shellType: 'peony',
    trailTimer: 0,
  }));

  const spawnSpark = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    startColor: THREE.Color,
    endColor: THREE.Color,
    drag = 1.6,
    gravity = 3.6,
    flags = 0
  ) => {
    const idx = sparkCursor;
    sparkCursor = (sparkCursor + 1) % maxSparks;
    const i3 = idx * 3;
    sparkPos[i3] = x;
    sparkPos[i3 + 1] = y;
    sparkPos[i3 + 2] = z;
    sparkVel[i3] = vx;
    sparkVel[i3 + 1] = vy;
    sparkVel[i3 + 2] = vz;
    sparkLife[idx] = life;
    sparkMaxLife[idx] = life;
    sparkStartCol[i3] = startColor.r;
    sparkStartCol[i3 + 1] = startColor.g;
    sparkStartCol[i3 + 2] = startColor.b;
    sparkEndCol[i3] = endColor.r;
    sparkEndCol[i3 + 1] = endColor.g;
    sparkEndCol[i3 + 2] = endColor.b;
    sparkCol[i3] = startColor.r * 1.05;
    sparkCol[i3 + 1] = startColor.g * 1.05;
    sparkCol[i3 + 2] = startColor.b * 1.05;
    sparkDrag[idx] = drag;
    sparkGravity[idx] = gravity;
    sparkFlags[idx] = flags;
  };

  const explodeShell = (r: PyroRocket) => {
    const primary = palette[r.colorIdx % palette.length];
    const secondary = palette[(r.colorIdx + 1) % palette.length];

    // Subtle dramatic burst glint on the mainstage arch without washing dark air
    skyFlashLight.position.set(r.x, r.y, r.z + 0.6);
    skyFlashLight.color.copy(primary);
    skyFlashPower = Math.min(10.5, Math.max(skyFlashPower, 9.5));
    hooks.onDetonation?.(0.75, primary);

    // Hot white core flash sparks
    for (let c = 0; c < 10; c++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.5 + Math.random() * 1.1;
      spawnSpark(
        r.x,
        r.y,
        r.z,
        Math.cos(ang) * spd,
        (Math.random() - 0.5) * spd,
        Math.sin(ang) * spd * 0.5,
        0.24 + Math.random() * 0.14,
        whiteHot,
        primary,
        3.2,
        1.0,
        0
      );
    }

    if (r.shellType === 'willow') {
      // Golden Weeping Willow: long drooping trails with high drag & twinkling golden tips
      const count = 68;
      for (let i = 0; i < count; i++) {
        const u = Math.random();
        const v = Math.random();
        const theta = u * Math.PI * 2;
        const phi = Math.acos(2 * v - 1);
        const speed = 2.6 + Math.random() * 2.2;
        spawnSpark(
          r.x,
          r.y,
          r.z,
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed * 0.9 + 0.85,
          Math.sin(phi) * Math.sin(theta) * speed * 0.45,
          1.45 + Math.random() * 0.75,
          palette[3],
          palette[0],
          2.25,
          2.85,
          1 | 4 // twinkle + subtle trailing shimmer
        );
      }
    } else if (r.shellType === 'doubleRing') {
      // Tilted 3D Double-Ring Crown Burst (inner cyan ring + outer primary/magenta ring)
      const tiltX = (Math.random() - 0.5) * 0.7;
      const tiltZ = (Math.random() - 0.5) * 0.7;
      const cosX = Math.cos(tiltX);
      const sinX = Math.sin(tiltX);
      const cosZ = Math.cos(tiltZ);
      const sinZ = Math.sin(tiltZ);

      const emitRing = (ringCount: number, speed: number, colA: THREE.Color, colB: THREE.Color, life: number) => {
        for (let i = 0; i < ringCount; i++) {
          const a = (i / ringCount) * Math.PI * 2;
          const rx = Math.cos(a) * speed;
          const ry = Math.sin(a) * speed;
          const rz = (Math.random() - 0.5) * 0.35;
          // Rotate ring in 3D space
          const x1 = rx * cosZ - ry * sinZ;
          const y1 = rx * sinZ + ry * cosZ;
          const y2 = y1 * cosX - rz * sinX;
          const z2 = y1 * sinX + rz * cosX;
          spawnSpark(r.x, r.y, r.z, x1, y2 + 0.4, z2 * 0.6, life, colA, colB, 1.85, 2.9, 1);
        }
      };

      emitRing(32, 2.35, whiteHot, palette[1], 0.95);
      emitRing(44, 4.15, primary, secondary, 1.2);
    } else if (r.shellType === 'crackle') {
      // Crossette Palm stars that crackle into glittering micro sub-bursts near end-of-life
      const count = 28;
      for (let i = 0; i < count; i++) {
        const theta = (i / count) * Math.PI * 2 + Math.random() * 0.15;
        const elev = (Math.random() - 0.35) * Math.PI * 0.65;
        const speed = 3.2 + Math.random() * 1.9;
        spawnSpark(
          r.x,
          r.y,
          r.z,
          Math.cos(theta) * Math.cos(elev) * speed,
          Math.sin(elev) * speed + 0.7,
          Math.sin(theta) * Math.cos(elev) * speed * 0.45,
          0.62 + Math.random() * 0.32,
          whiteHot,
          primary,
          1.4,
          3.2,
          2 | 4 // crackle split + trail
        );
      }
    } else {
      // Multi-Chroma Peony / Chrysanthemum spherical burst (78 trails!)
      const count = 78;
      for (let i = 0; i < count; i++) {
        const u = Math.random();
        const v = Math.random();
        const theta = u * Math.PI * 2;
        const phi = Math.acos(2 * v - 1);
        const speed = 2.8 + Math.random() * 2.9;
        spawnSpark(
          r.x,
          r.y,
          r.z,
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed + 0.55,
          Math.sin(phi) * Math.sin(theta) * speed * 0.5,
          0.95 + Math.random() * 0.65,
          i % 3 === 0 ? whiteHot : primary,
          i % 2 === 0 ? secondary : primary,
          1.8,
          3.1,
          i % 2 === 0 ? 1 : 0
        );
      }
    }
  };

  const shellCycle: ShellType[] = ['peony', 'willow', 'doubleRing', 'crackle'];
  let shellCounter = 0;

  const launchSingleRocket = (forcedSide?: number) => {
    for (let i = 0; i < maxRockets; i++) {
      const r = rockets[i];
      if (r.active) continue;
      const side = forcedSide ?? (shellCounter % 2 === 0 ? -1 : 1);
      const xRange = variant === 'backdrop' ? 6.8 : 3.6;
      const apexBoost = variant === 'backdrop' ? 1.25 : 0.92;
      r.active = true;
      r.x = side * (0.8 + Math.random() * xRange * 0.72);
      r.y = 0.35;
      r.z = -2.4 - Math.random() * 1.4;
      r.vx = side * (0.25 + Math.random() * 0.95) * (Math.random() > 0.35 ? 1 : -0.6);
      r.vy = (6.2 + Math.random() * 2.4) * apexBoost;
      r.vz = (Math.random() - 0.5) * 0.35;
      r.fuse = 0.38 + Math.random() * 0.28;
      r.colorIdx = shellCounter % palette.length;
      r.shellType = shellCycle[shellCounter % shellCycle.length];
      r.trailTimer = 0;
      shellCounter++;
      return true;
    }
    return false;
  };

  let queuedSalvoCount = 0;
  let queuedSalvoTimer = 0;
  // Ambient horizon fireworks timer: fire a welcoming burst ~0.85s after mount, then every ~2.8-4.2s
  let ambientTimer = 0.85;

  // Front-Stage Cold-Spark / Flame Pyro Geysers state
  let flameJetDuration = 0;
  let flameJetIntensity = 1;
  let flameEmitAccum = 0;

  const triggerFlameJets = (intensity = 1.0) => {
    flameJetDuration = Math.max(flameJetDuration, 0.75 + intensity * 0.35);
    flameJetIntensity = Math.min(2.0, Math.max(flameJetIntensity, intensity));
  };

  const triggerFireworkSalvo = (count = 6) => {
    const total = Math.max(1, Math.min(28, Math.round(count)));
    const immediate = Math.min(4, total);
    for (let i = 0; i < immediate; i++) {
      launchSingleRocket(i % 2 === 0 ? -1 : 1);
    }
    queuedSalvoCount = Math.min(36, queuedSalvoCount + Math.max(0, total - immediate));
    queuedSalvoTimer = 0.14;
  };

  const triggerPyro = (intensity = 1.0) => {
    const clamped = Math.max(0.4, Math.min(2.5, intensity));
    triggerFlameJets(clamped);
    const rocketCount = Math.max(3, Math.round(clamped * 6));
    triggerFireworkSalvo(rocketCount);
  };

  // ==========================================================================
  // 3. Reflective Metallic 3D Gold Coin Fountain (InstancedMesh, 140 coins)
  // ==========================================================================
  const maxCoins = 140;
  const coinGeo = new THREE.CylinderGeometry(0.155, 0.155, 0.038, 18);
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshPhysicalMaterial({
    color: STAGE_COLORS.pyroGold,
    emissive: new THREE.Color(0x8c5206),
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.96,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const coinMesh = new THREE.InstancedMesh(coinGeo, coinMat, maxCoins);
  coinMesh.frustumCulled = false;

  const coinPos = new Float32Array(maxCoins * 3);
  const coinVel = new Float32Array(maxCoins * 3);
  const coinRot = new Float32Array(maxCoins * 3);
  const coinSpin = new Float32Array(maxCoins * 3);
  const coinLife = new Float32Array(maxCoins);
  const coinActive = new Uint8Array(maxCoins);
  let coinCursor = 0;

  const dummy = new THREE.Object3D();
  dummy.position.set(0, -100, 0);
  dummy.scale.setScalar(0.0001);
  dummy.updateMatrix();
  for (let i = 0; i < maxCoins; i++) {
    coinMesh.setMatrixAt(i, dummy.matrix);
  }
  coinMesh.instanceMatrix.needsUpdate = true;
  root.add(coinMesh);

  let pendingCoinWaves = 0;
  let coinWaveTimer = 0;
  let pendingWaveSize = 0;
  let pendingWaveBoost = 1;

  const emitCoins = (count: number, boost: number) => {
    for (let i = 0; i < count; i++) {
      const idx = coinCursor;
      coinCursor = (coinCursor + 1) % maxCoins;
      const i3 = idx * 3;
      const originX = (Math.random() - 0.5) * (variant === 'backdrop' ? 6.2 : 2.9);
      coinPos[i3] = originX;
      coinPos[i3 + 1] = 0.65 + Math.random() * 0.45;
      coinPos[i3 + 2] = 0.25 + (Math.random() - 0.5) * 0.85;

      const angle = (Math.random() - 0.5) * Math.PI * 0.72;
      const horizSpeed = (1.1 + Math.random() * 2.8) * boost;
      coinVel[i3] = Math.sin(angle) * horizSpeed + originX * 0.28;
      coinVel[i3 + 1] = (4.9 + Math.random() * 3.6) * boost;
      coinVel[i3 + 2] = 0.8 + Math.random() * 2.4;

      coinRot[i3] = Math.random() * Math.PI * 2;
      coinRot[i3 + 1] = Math.random() * Math.PI * 2;
      coinRot[i3 + 2] = Math.random() * Math.PI * 2;

      coinSpin[i3] = (Math.random() - 0.5) * 14;
      coinSpin[i3 + 1] = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 9);
      coinSpin[i3 + 2] = (Math.random() - 0.5) * 10;

      coinLife[idx] = 2.0 + Math.random() * 0.9;
      coinActive[idx] = 1;
    }
  };

  // ==========================================================================
  // 4. Shimmering Multi-Color Festival Confetti Ribbons (InstancedMesh, 180)
  // ==========================================================================
  const maxConfetti = 180;
  const confettiGeo = new THREE.PlaneGeometry(0.16, 0.072);
  const confettiMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0x222222),
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.85,
    clearcoat: 0.8,
    side: THREE.DoubleSide,
  });
  const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, maxConfetti);
  confettiMesh.frustumCulled = false;

  const confPos = new Float32Array(maxConfetti * 3);
  const confVel = new Float32Array(maxConfetti * 3);
  const confRot = new Float32Array(maxConfetti * 3);
  const confSpin = new Float32Array(maxConfetti * 3);
  const confLife = new Float32Array(maxConfetti);
  const confPhase = new Float32Array(maxConfetti);
  const confActive = new Uint8Array(maxConfetti);
  let confCursor = 0;

  for (let i = 0; i < maxConfetti; i++) {
    confettiMesh.setMatrixAt(i, dummy.matrix);
    confettiMesh.setColorAt(i, palette[i % palette.length]);
  }
  confettiMesh.instanceMatrix.needsUpdate = true;
  if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
  root.add(confettiMesh);

  const triggerConfetti = (count = 90) => {
    const emitN = Math.min(maxConfetti, Math.max(12, Math.round(count)));
    const span = variant === 'backdrop' ? 9.5 : 5.2;
    for (let i = 0; i < emitN; i++) {
      const idx = confCursor;
      confCursor = (confCursor + 1) % maxConfetti;
      const i3 = idx * 3;
      confPos[i3] = (Math.random() - 0.5) * span;
      confPos[i3 + 1] = (variant === 'backdrop' ? 4.4 : 3.2) + Math.random() * 2.2;
      confPos[i3 + 2] = -0.8 + Math.random() * 3.0;

      confVel[i3] = (Math.random() - 0.5) * 2.6;
      confVel[i3 + 1] = 1.2 + Math.random() * 2.4;
      confVel[i3 + 2] = (Math.random() - 0.5) * 1.4;

      confRot[i3] = Math.random() * Math.PI * 2;
      confRot[i3 + 1] = Math.random() * Math.PI * 2;
      confRot[i3 + 2] = Math.random() * Math.PI * 2;

      confSpin[i3] = (Math.random() - 0.5) * 10;
      confSpin[i3 + 1] = (Math.random() - 0.5) * 10;
      confSpin[i3 + 2] = (Math.random() - 0.5) * 8;

      confPhase[idx] = Math.random() * Math.PI * 2;
      confLife[idx] = 2.8 + Math.random() * 1.4;
      confActive[idx] = 1;
    }
  };

  const triggerCoinShower = (tier: WinTier) => {
    if (tier === 'NONE') return;
    if (tier === 'COMBO') {
      emitCoins(20, 0.88);
    } else if (tier === 'BIG') {
      emitCoins(45, 1.02);
      triggerConfetti(75);
      pendingCoinWaves = 1;
      pendingWaveSize = 26;
      pendingWaveBoost = 1.02;
      coinWaveTimer = 0.34;
    } else if (tier === 'MEGA') {
      emitCoins(58, 1.15);
      triggerConfetti(130);
      pendingCoinWaves = 2;
      pendingWaveSize = 36;
      pendingWaveBoost = 1.14;
      coinWaveTimer = 0.3;
    } else {
      emitCoins(70, 1.26);
      triggerConfetti(180);
      pendingCoinWaves = 4;
      pendingWaveSize = 42;
      pendingWaveBoost = 1.24;
      coinWaveTimer = 0.26;
    }
  };

  // ==========================================================================
  // 5. Encore Laser Strike Beam Burst (Top-down columns + Shockwave ring)
  // ==========================================================================
  const encoreGroup = new THREE.Group();
  const encoreColumnCount = 5;
  const encoreColumns: THREE.Mesh[] = [];
  const encoreColMats: THREE.MeshBasicMaterial[] = [];
  const colGeo = new THREE.CylinderGeometry(0.18, 0.34, 7.6, 14, 1, true);

  for (let i = 0; i < encoreColumnCount; i++) {
    const color = i % 2 === 0 ? STAGE_COLORS.laserCyan : STAGE_COLORS.pyroGold;
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    });
    const col = new THREE.Mesh(colGeo, mat);
    col.position.set((i - 2) * 1.45, 3.6, 0.25);
    col.visible = false;
    encoreGroup.add(col);
    encoreColumns.push(col);
    encoreColMats.push(mat);
  }

  const shockRingMat = new THREE.MeshBasicMaterial({
    color: STAGE_COLORS.laserCyan,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const shockRing = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.085, 8, 42), shockRingMat);
  shockRing.rotation.x = Math.PI / 2;
  shockRing.position.y = 0.14;
  shockRing.visible = false;
  encoreGroup.add(shockRing);
  root.add(encoreGroup);

  let encoreTimer = 0;
  const encoreDuration = 1.18;

  const triggerEncoreStrike = () => {
    encoreTimer = encoreDuration;
    for (let i = 0; i < encoreColumns.length; i++) {
      encoreColumns[i].visible = true;
    }
    shockRing.visible = true;
    triggerFlameJets(1.2);
    triggerFireworkSalvo(4);

    for (let i = 0; i < 48; i++) {
      const ang = (i / 48) * Math.PI * 2;
      const spd = 2.6 + Math.random() * 3.2;
      spawnSpark(
        (Math.random() - 0.5) * 3.8,
        0.35 + Math.random() * 1.8,
        0.2,
        Math.cos(ang) * spd,
        2.0 + Math.random() * 3.2,
        Math.sin(ang) * spd * 0.5,
        0.6 + Math.random() * 0.45,
        whiteHot,
        i % 2 === 0 ? palette[1] : palette[0],
        1.7,
        4.0,
        1
      );
    }
  };

  // ==========================================================================
  // Per-Frame Update (Zero Heap Allocations)
  // ==========================================================================
  const update = (dt: number, elapsed: number, reducedMotion: boolean) => {
    const motionScale = reducedMotion ? 0.3 : 1.0;

    // 1. Ambient dust motes
    for (let i = 0; i < moteCount; i++) {
      const i3 = i * 3;
      let y = motePositions[i3 + 1] + moteSpeedY[i] * dt * motionScale;
      if (y > maxH) y = 0.1;
      motePositions[i3] = moteBaseX[i] + Math.sin(elapsed * 0.7 + motePhases[i]) * 0.32;
      motePositions[i3 + 1] = y;
    }
    motePosAttr.needsUpdate = true;

    // 2. Ambient Horizon Fireworks + Staggered Multi-Wave Win Salvos
    if (!reducedMotion) {
      ambientTimer -= dt;
      if (ambientTimer <= 0) {
        launchSingleRocket();
        ambientTimer = 2.6 + Math.random() * 1.6;
      }
    }

    if (queuedSalvoCount > 0) {
      queuedSalvoTimer -= dt;
      if (queuedSalvoTimer <= 0) {
        const batch = queuedSalvoCount > 10 ? 2 : 1;
        for (let b = 0; b < batch && queuedSalvoCount > 0; b++) {
          launchSingleRocket();
          queuedSalvoCount--;
        }
        queuedSalvoTimer = 0.15 + Math.random() * 0.12;
      }
    }

    // Front-Stage Cold-Spark / Flame Pyro Geysers
    if (flameJetDuration > 0) {
      flameJetDuration = Math.max(0, flameJetDuration - dt);
      flameEmitAccum += dt * 75 * flameJetIntensity;
      const nozzleOffsets = variant === 'backdrop' ? [-4.4, -2.8, 2.8, 4.4] : [-1.58, 1.58];
      while (flameEmitAccum >= 1) {
        flameEmitAccum -= 1;
        for (let n = 0; n < nozzleOffsets.length; n++) {
          const nx = nozzleOffsets[n];
          const outDir = Math.sign(nx);
          spawnSpark(
            nx + (Math.random() - 0.5) * 0.12,
            0.22,
            0.05 + (Math.random() - 0.5) * 0.25,
            outDir * (0.45 + Math.random() * 0.85) + (Math.random() - 0.5) * 0.65,
            4.8 + Math.random() * 3.4 * flameJetIntensity,
            (Math.random() - 0.5) * 0.75,
            0.48 + Math.random() * 0.34,
            whiteHot,
            palette[0],
            1.25,
            6.2,
            1
          );
        }
      }
      if (flameJetDuration <= 0) {
        flameJetIntensity = 1;
      }
    }

    // Damped detonation PointLight sky-flash
    if (skyFlashPower > 0.05) {
      skyFlashPower = Math.max(0, skyFlashPower - dt * 52);
      skyFlashLight.intensity = skyFlashPower;
    } else if (skyFlashLight.intensity !== 0) {
      skyFlashLight.intensity = 0;
    }

    // Rockets climb + ember trails + detonation
    for (let i = 0; i < maxRockets; i++) {
      const r = rockets[i];
      if (!r.active) continue;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;
      r.vy -= 2.4 * dt;
      r.fuse -= dt;
      r.trailTimer -= dt;
      if (r.trailTimer <= 0) {
        r.trailTimer = 0.022;
        spawnSpark(
          r.x,
          r.y,
          r.z,
          (Math.random() - 0.5) * 0.45,
          -0.95,
          (Math.random() - 0.5) * 0.35,
          0.32,
          whiteHot,
          palette[0],
          2.2,
          2.4,
          0
        );
      }
      if (r.fuse <= 0) {
        r.active = false;
        explodeShell(r);
      }
    }

    // Update all 1,500 firework & flame-jet sparks
    let anySparkAlive = false;
    for (let i = 0; i < maxSparks; i++) {
      if (sparkLife[i] <= 0) continue;
      anySparkAlive = true;
      sparkLife[i] -= dt;
      const i3 = i * 3;
      const flags = sparkFlags[i];

      if (sparkLife[i] <= 0) {
        // Crossette crackle split on end-of-life!
        if ((flags & 2) !== 0) {
          const cx = sparkPos[i3];
          const cy = sparkPos[i3 + 1];
          const cz = sparkPos[i3 + 2];
          for (let k = 0; k < 5; k++) {
            const ang = (k / 5) * Math.PI * 2 + Math.random();
            spawnSpark(
              cx,
              cy,
              cz,
              Math.cos(ang) * (1.2 + Math.random() * 1.1),
              (Math.random() - 0.25) * 1.8,
              Math.sin(ang) * 0.9,
              0.32 + Math.random() * 0.22,
              whiteHot,
              palette[3],
              2.6,
              2.5,
              1
            );
          }
        }
        sparkPos[i3 + 1] = -100;
        sparkCol[i3] = 0;
        sparkCol[i3 + 1] = 0;
        sparkCol[i3 + 2] = 0;
        sparkFlags[i] = 0;
        continue;
      }

      const dragFactor = Math.max(0.2, 1 - sparkDrag[i] * dt);
      sparkVel[i3] *= dragFactor;
      sparkVel[i3 + 1] = sparkVel[i3 + 1] * dragFactor - sparkGravity[i] * dt;
      sparkVel[i3 + 2] *= dragFactor;

      sparkPos[i3] += sparkVel[i3] * dt;
      sparkPos[i3 + 1] += sparkVel[i3 + 1] * dt;
      sparkPos[i3 + 2] += sparkVel[i3 + 2] * dt;

      // Subtle trailing ember drop for weeping willows / palms
      if ((flags & 4) !== 0 && Math.random() < dt * 9.5) {
        spawnSpark(
          sparkPos[i3],
          sparkPos[i3 + 1],
          sparkPos[i3 + 2],
          0,
          -0.25,
          0,
          0.26,
          palette[3],
          palette[0],
          3.0,
          1.4,
          0
        );
      }

      const lifeRatio = Math.max(0, sparkLife[i] / sparkMaxLife[i]);
      const t = 1 - lifeRatio;
      const fade = Math.pow(lifeRatio, 0.78);
      const twinkle = (flags & 1) !== 0 ? 0.58 + 0.52 * Math.sin(elapsed * 28 + i * 3.7) : 1.0;
      const gain = fade * twinkle * 1.08;

      sparkCol[i3] = (sparkStartCol[i3] * (1 - t) + sparkEndCol[i3] * t) * gain;
      sparkCol[i3 + 1] = (sparkStartCol[i3 + 1] * (1 - t) + sparkEndCol[i3 + 1] * t) * gain;
      sparkCol[i3 + 2] = (sparkStartCol[i3 + 2] * (1 - t) + sparkEndCol[i3 + 2] * t) * gain;
    }
    if (anySparkAlive) {
      sparkPosAttr.needsUpdate = true;
      sparkColAttr.needsUpdate = true;
    }

    // 3. Multi-wave reflective 3D Gold Coin Fountain
    if (pendingCoinWaves > 0) {
      coinWaveTimer -= dt;
      if (coinWaveTimer <= 0) {
        emitCoins(pendingWaveSize, pendingWaveBoost);
        pendingCoinWaves--;
        coinWaveTimer = 0.26;
      }
    }

    let coinsDirty = false;
    for (let i = 0; i < maxCoins; i++) {
      if (!coinActive[i]) continue;
      coinsDirty = true;
      coinLife[i] -= dt;
      const i3 = i * 3;
      if (coinLife[i] <= 0) {
        coinActive[i] = 0;
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        coinMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      coinVel[i3 + 1] -= 11.8 * dt;
      coinPos[i3] += coinVel[i3] * dt;
      coinPos[i3 + 1] += coinVel[i3 + 1] * dt;
      coinPos[i3 + 2] += coinVel[i3 + 2] * dt;

      if (coinPos[i3 + 1] < 0.12 && coinVel[i3 + 1] < 0) {
        coinPos[i3 + 1] = 0.12;
        coinVel[i3 + 1] = -coinVel[i3 + 1] * 0.48;
        coinVel[i3] *= 0.82;
        coinVel[i3 + 2] *= 0.82;
      }

      coinRot[i3] += coinSpin[i3] * dt;
      coinRot[i3 + 1] += coinSpin[i3 + 1] * dt;
      coinRot[i3 + 2] += coinSpin[i3 + 2] * dt;

      const scaleFade = Math.min(1, coinLife[i] * 2.5);
      dummy.position.set(coinPos[i3], coinPos[i3 + 1], coinPos[i3 + 2]);
      dummy.rotation.set(coinRot[i3], coinRot[i3 + 1], coinRot[i3 + 2]);
      dummy.scale.setScalar(scaleFade);
      dummy.updateMatrix();
      coinMesh.setMatrixAt(i, dummy.matrix);
    }
    if (coinsDirty) {
      coinMesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Shimmering Festival Confetti Ribbons
    let confDirty = false;
    for (let i = 0; i < maxConfetti; i++) {
      if (!confActive[i]) continue;
      confDirty = true;
      confLife[i] -= dt;
      const i3 = i * 3;
      if (confLife[i] <= 0 || confPos[i3 + 1] < 0.05) {
        confActive[i] = 0;
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        confettiMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      // Gentle air drag + graceful aerodynamic flutter sway
      confVel[i3] *= 1 - Math.min(0.4, dt * 1.4);
      confVel[i3 + 1] = Math.max(-1.6, confVel[i3 + 1] - 3.6 * dt);
      confVel[i3 + 2] *= 1 - Math.min(0.4, dt * 1.4);

      const flutterX = Math.sin(elapsed * 4.5 + confPhase[i]) * 0.75;
      const flutterZ = Math.cos(elapsed * 3.8 + confPhase[i]) * 0.55;

      confPos[i3] += (confVel[i3] + flutterX) * dt;
      confPos[i3 + 1] += confVel[i3 + 1] * dt;
      confPos[i3 + 2] += (confVel[i3 + 2] + flutterZ) * dt;

      confRot[i3] += confSpin[i3] * dt;
      confRot[i3 + 1] += confSpin[i3 + 1] * dt;
      confRot[i3 + 2] += confSpin[i3 + 2] * dt;

      const scaleFade = Math.min(1, confLife[i] * 1.8);
      dummy.position.set(confPos[i3], confPos[i3 + 1], confPos[i3 + 2]);
      dummy.rotation.set(confRot[i3], confRot[i3 + 1], confRot[i3 + 2]);
      dummy.scale.setScalar(scaleFade);
      dummy.updateMatrix();
      confettiMesh.setMatrixAt(i, dummy.matrix);
    }
    if (confDirty) {
      confettiMesh.instanceMatrix.needsUpdate = true;
    }

    // 5. Encore Laser Strike sweep & shockwave ring
    if (encoreTimer > 0) {
      encoreTimer = Math.max(0, encoreTimer - dt);
      const progress = 1 - encoreTimer / encoreDuration;
      const envelope = Math.sin(progress * Math.PI);

      for (let i = 0; i < encoreColumns.length; i++) {
        const col = encoreColumns[i];
        const colMat = encoreColMats[i];
        const sweep = (progress - 0.5) * 2.4 * (i % 2 === 0 ? 1 : -1);
        col.position.x = (i - 2) * 1.45 + sweep;
        col.scale.set(0.45 + envelope * 1.25, 1, 0.45 + envelope * 1.25);
        colMat.opacity = envelope * 0.88;
        if (encoreTimer <= 0) {
          col.visible = false;
        }
      }

      const ringScale = 0.6 + progress * 7.0;
      shockRing.scale.setScalar(ringScale);
      shockRingMat.opacity = (1 - progress) * 0.92;
      if (encoreTimer <= 0) {
        shockRing.visible = false;
      }
    }
  };

  const dispose = () => {
    spriteTex.dispose();
    moteGeo.dispose();
    moteMat.dispose();
    sparkGeo.dispose();
    sparkMat.dispose();
    coinGeo.dispose();
    coinMat.dispose();
    confettiGeo.dispose();
    confettiMat.dispose();
    colGeo.dispose();
    encoreColMats.forEach((m) => m.dispose());
    shockRing.geometry.dispose();
    shockRingMat.dispose();
  };

  return {
    root,
    triggerPyro,
    triggerFireworkSalvo,
    triggerFlameJets,
    triggerCoinShower,
    triggerConfetti,
    triggerEncoreStrike,
    update,
    dispose,
  };
}
