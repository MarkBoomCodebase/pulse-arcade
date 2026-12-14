import * as THREE from 'three';
import type { DriftWinTier } from '../types';
import type { DriftTelemetry } from './cars';
import { DRIFT_COLORS, type DriftStageVariant } from './highway';

export interface DriftParticleHooks {
  onFireworkDetonation?: (strength: number, color: THREE.Color) => void;
}

export interface DriftParticleSystems {
  root: THREE.Group;
  triggerDriftSparks: (intensity?: number) => void;
  triggerNitroBurst: (heroPos: THREE.Vector3) => void;
  triggerFireworkSalvo: (count?: number) => void;
  triggerCoinShower: (tier: DriftWinTier) => void;
  triggerConfetti: (count?: number) => void;
  update: (
    dt: number,
    elapsed: number,
    speedKmh: number,
    nitroLevel: number,
    telemetry: DriftTelemetry | null,
    reducedMotion: boolean
  ) => void;
  dispose: () => void;
}

function createSmokePuffTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const blobs = [
      { x: 64, y: 64, r: 52, a: 0.55 },
      { x: 46, y: 58, r: 36, a: 0.42 },
      { x: 84, y: 62, r: 34, a: 0.4 },
      { x: 62, y: 46, r: 32, a: 0.36 },
    ];
    for (const b of blobs) {
      const g = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, b.r);
      g.addColorStop(0.0, `rgba(210, 236, 255, ${b.a})`);
      g.addColorStop(0.55, `rgba(155, 200, 238, ${b.a * 0.42})`);
      g.addColorStop(1.0, 'rgba(120, 175, 225, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createSparkStarTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    g.addColorStop(0.22, 'rgba(255, 245, 210, 0.9)');
    g.addColorStop(0.5, 'rgba(255, 220, 160, 0.35)');
    g.addColorStop(1.0, 'rgba(255, 180, 90, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

interface SkyRocket {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
  colorIdx: number;
  isWillow: boolean;
  trailTimer: number;
}

export function createDriftParticleSystems(
  variant: DriftStageVariant,
  hooks: DriftParticleHooks = {}
): DriftParticleSystems {
  const root = new THREE.Group();
  const smokeTex = createSmokePuffTexture();
  const sparkTex = createSparkStarTexture();

  const palette = [
    new THREE.Color(DRIFT_COLORS.pyroGold),
    new THREE.Color(DRIFT_COLORS.neonCyan),
    new THREE.Color(DRIFT_COLORS.turboOrange),
    new THREE.Color(DRIFT_COLORS.hyperMagenta),
    new THREE.Color(DRIFT_COLORS.nitroGreen),
  ];
  const whiteHot = new THREE.Color(0xfffcf2);
  const smokeCyan = new THREE.Color(0xa6e8ff);
  const smokeNeutral = new THREE.Color(0xc8dcf2);

  // ==========================================================================
  // 1. Billowing Tire Smoke Puffs (320 soft cloud-puff sprites)
  // ==========================================================================
  const maxSmoke = 320;
  const smokePos = new Float32Array(maxSmoke * 3);
  const smokeCol = new Float32Array(maxSmoke * 3);
  const smokeVel = new Float32Array(maxSmoke * 3);
  const smokeLife = new Float32Array(maxSmoke);
  const smokeMaxLife = new Float32Array(maxSmoke);
  let smokeCursor = 0;

  for (let i = 0; i < maxSmoke; i++) {
    smokePos[i * 3 + 1] = -100;
  }

  const smokeGeo = new THREE.BufferGeometry();
  const smokePosAttr = new THREE.BufferAttribute(smokePos, 3);
  const smokeColAttr = new THREE.BufferAttribute(smokeCol, 3);
  smokeGeo.setAttribute('position', smokePosAttr);
  smokeGeo.setAttribute('color', smokeColAttr);

  const smokeMat = new THREE.PointsMaterial({
    size: variant === 'backdrop' ? 1.45 : 1.05,
    map: smokeTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    fog: false,
    sizeAttenuation: true,
  });
  const smokePoints = new THREE.Points(smokeGeo, smokeMat);
  smokePoints.frustumCulled = false;
  root.add(smokePoints);

  const spawnSmoke = (x: number, y: number, z: number, speedZ: number, cyanTint: boolean) => {
    const idx = smokeCursor;
    smokeCursor = (smokeCursor + 1) % maxSmoke;
    const i3 = idx * 3;
    smokePos[i3] = x + (Math.random() - 0.5) * 0.25;
    smokePos[i3 + 1] = y + Math.random() * 0.14;
    smokePos[i3 + 2] = z + (Math.random() - 0.5) * 0.25;

    smokeVel[i3] = (Math.random() - 0.5) * 1.4;
    smokeVel[i3 + 1] = 0.75 + Math.random() * 0.95;
    smokeVel[i3 + 2] = speedZ * 0.28 + 1.5 + Math.random() * 2.2;

    const life = 0.65 + Math.random() * 0.55;
    smokeLife[idx] = life;
    smokeMaxLife[idx] = life;

    const c = cyanTint ? smokeCyan : smokeNeutral;
    smokeCol[i3] = c.r;
    smokeCol[i3 + 1] = c.g;
    smokeCol[i3 + 2] = c.b;
  };

  // ==========================================================================
  // 2. Molten Asphalt Drift Sparks + Midnight Sky Fireworks Pool (1,400 pts)
  // ==========================================================================
  const maxSparks = 1400;
  const sparkPos = new Float32Array(maxSparks * 3);
  const sparkCol = new Float32Array(maxSparks * 3);
  const sparkVel = new Float32Array(maxSparks * 3);
  const sparkLife = new Float32Array(maxSparks);
  const sparkMaxLife = new Float32Array(maxSparks);
  const sparkStartCol = new Float32Array(maxSparks * 3);
  const sparkEndCol = new Float32Array(maxSparks * 3);
  const sparkDrag = new Float32Array(maxSparks);
  const sparkGravity = new Float32Array(maxSparks);
  // Bit 1 = bounce on asphalt, bit 2 = twinkle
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
    size: variant === 'backdrop' ? 0.34 : 0.22,
    map: sparkTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    sizeAttenuation: true,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  root.add(sparkPoints);

  const spawnSpark = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    startCol: THREE.Color,
    endCol: THREE.Color,
    drag = 1.4,
    gravity = 5.5,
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
    sparkStartCol[i3] = startCol.r;
    sparkStartCol[i3 + 1] = startCol.g;
    sparkStartCol[i3 + 2] = startCol.b;
    sparkEndCol[i3] = endCol.r;
    sparkEndCol[i3 + 1] = endCol.g;
    sparkEndCol[i3 + 2] = endCol.b;
    sparkCol[i3] = startCol.r * 1.08;
    sparkCol[i3 + 1] = startCol.g * 1.08;
    sparkCol[i3 + 2] = startCol.b * 1.08;
    sparkDrag[idx] = drag;
    sparkGravity[idx] = gravity;
    sparkFlags[idx] = flags;
  };

  // Capped detonation PointLight for midnight skyline fireworks
  const skyFlashLight = new THREE.PointLight(DRIFT_COLORS.pyroGold, 0, 32, 1.3);
  skyFlashLight.position.set(0, 8, -20);
  root.add(skyFlashLight);
  let skyFlashPower = 0;

  const maxRockets = 14;
  const rockets: SkyRocket[] = Array.from({ length: maxRockets }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: -22,
    vx: 0,
    vy: 0,
    vz: 0,
    fuse: 0,
    colorIdx: 0,
    isWillow: false,
    trailTimer: 0,
  }));

  let rocketCounter = 0;
  let queuedSalvos = 0;
  let queuedTimer = 0;
  let ambientFwTimer = 1.6;
  let extraDriftSparkTimer = 0;
  let extraDriftSparkPower = 1;
  let smokeEmitAccum = 0;
  let sparkEmitAccum = 0;

  const launchSkyRocket = (forcedSide?: number) => {
    for (let i = 0; i < maxRockets; i++) {
      const r = rockets[i];
      if (r.active) continue;
      const side = forcedSide ?? (rocketCounter % 2 === 0 ? -1 : 1);
      const xRange = variant === 'backdrop' ? 14.5 : 7.5;
      r.active = true;
      r.x = side * (2.2 + Math.random() * xRange * 0.7);
      r.y = 1.0;
      r.z = -18 - Math.random() * 10;
      r.vx = side * (0.4 + Math.random() * 1.2);
      r.vy = 11.5 + Math.random() * 4.5;
      r.vz = (Math.random() - 0.5) * 0.8;
      r.fuse = 0.42 + Math.random() * 0.28;
      r.colorIdx = rocketCounter % palette.length;
      r.isWillow = rocketCounter % 3 === 1;
      r.trailTimer = 0;
      rocketCounter++;
      return true;
    }
    return false;
  };

  const explodeSkyRocket = (r: SkyRocket) => {
    const primary = palette[r.colorIdx % palette.length];
    const secondary = palette[(r.colorIdx + 1) % palette.length];
    skyFlashLight.position.set(r.x, r.y, r.z + 2);
    skyFlashLight.color.copy(primary);
    skyFlashPower = Math.min(10.5, Math.max(skyFlashPower, 9.5));
    hooks.onFireworkDetonation?.(0.75, primary);

    const count = r.isWillow ? 58 : 66;
    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const speed = (r.isWillow ? 3.8 : 4.6) + Math.random() * 3.4;
      spawnSpark(
        r.x,
        r.y,
        r.z,
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed + 1.0,
        Math.sin(phi) * Math.sin(theta) * speed * 0.5,
        r.isWillow ? 1.5 + Math.random() * 0.65 : 1.0 + Math.random() * 0.55,
        i % 3 === 0 ? whiteHot : primary,
        r.isWillow ? palette[0] : secondary,
        r.isWillow ? 2.1 : 1.7,
        r.isWillow ? 3.2 : 3.6,
        2
      );
    }
  };

  // ==========================================================================
  // 3. Hyper-Tunnel Speed-Line Streaks (InstancedMesh, 72 streaks)
  // ==========================================================================
  const speedLineCount = 72;
  const lineGeo = new THREE.BoxGeometry(0.045, 0.045, 3.6);
  const lineMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const speedLines = new THREE.InstancedMesh(lineGeo, lineMat, speedLineCount);
  speedLines.frustumCulled = false;

  const linePos = new Float32Array(speedLineCount * 3);
  const lineSpeedMult = new Float32Array(speedLineCount);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < speedLineCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * ((variant === 'backdrop' ? 4.4 : 3.2) + Math.random() * 4.8);
    const y = 0.5 + Math.random() * 4.8;
    const z = -60 + Math.random() * 72;
    linePos[i * 3] = x;
    linePos[i * 3 + 1] = y;
    linePos[i * 3 + 2] = z;
    lineSpeedMult[i] = 0.75 + Math.random() * 0.65;

    dummy.position.set(x, y, z);
    dummy.updateMatrix();
    speedLines.setMatrixAt(i, dummy.matrix);
    speedLines.setColorAt(i, palette[i % 4]);
  }
  speedLines.instanceMatrix.needsUpdate = true;
  if (speedLines.instanceColor) speedLines.instanceColor.needsUpdate = true;
  root.add(speedLines);

  // ==========================================================================
  // 4. Reflective Spinning 3D Forged-Gold Coins (120) + Metallic Confetti (150)
  // ==========================================================================
  const maxCoins = 120;
  const coinGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.04, 18);
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshPhysicalMaterial({
    color: DRIFT_COLORS.pyroGold,
    emissive: new THREE.Color(0x7c4804),
    emissiveIntensity: 0.5,
    roughness: 0.14,
    metalness: 0.96,
    clearcoat: 0.9,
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
      const ox = (Math.random() - 0.5) * (variant === 'backdrop' ? 8.0 : 3.6);
      coinPos[i3] = ox;
      coinPos[i3 + 1] = 0.8 + Math.random() * 0.5;
      coinPos[i3 + 2] = -0.5 + (Math.random() - 0.5) * 2.2;

      coinVel[i3] = (Math.random() - 0.5) * 4.5 * boost;
      coinVel[i3 + 1] = (5.4 + Math.random() * 3.6) * boost;
      coinVel[i3 + 2] = 1.4 + Math.random() * 3.2;

      coinRot[i3] = Math.random() * Math.PI * 2;
      coinRot[i3 + 1] = Math.random() * Math.PI * 2;
      coinRot[i3 + 2] = Math.random() * Math.PI * 2;

      coinSpin[i3] = (Math.random() - 0.5) * 14;
      coinSpin[i3 + 1] = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 9);
      coinSpin[i3 + 2] = (Math.random() - 0.5) * 10;

      coinLife[idx] = 2.0 + Math.random() * 0.85;
      coinActive[idx] = 1;
    }
  };

  // Shimmering Metallic Confetti Ribbons (150 strips)
  const maxConfetti = 150;
  const confGeo = new THREE.PlaneGeometry(0.18, 0.08);
  const confMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0x222222),
    emissiveIntensity: 0.4,
    roughness: 0.2,
    metalness: 0.86,
    clearcoat: 0.8,
    side: THREE.DoubleSide,
  });
  const confMesh = new THREE.InstancedMesh(confGeo, confMat, maxConfetti);
  confMesh.frustumCulled = false;

  const confPos = new Float32Array(maxConfetti * 3);
  const confVel = new Float32Array(maxConfetti * 3);
  const confRot = new Float32Array(maxConfetti * 3);
  const confSpin = new Float32Array(maxConfetti * 3);
  const confLife = new Float32Array(maxConfetti);
  const confPhase = new Float32Array(maxConfetti);
  const confActive = new Uint8Array(maxConfetti);
  let confCursor = 0;

  for (let i = 0; i < maxConfetti; i++) {
    confMesh.setMatrixAt(i, dummy.matrix);
    confMesh.setColorAt(i, palette[i % palette.length]);
  }
  confMesh.instanceMatrix.needsUpdate = true;
  if (confMesh.instanceColor) confMesh.instanceColor.needsUpdate = true;
  root.add(confMesh);

  // ==========================================================================
  // Public Triggers
  // ==========================================================================
  const triggerDriftSparks = (intensity = 1.0) => {
    extraDriftSparkTimer = Math.max(extraDriftSparkTimer, 0.65 + intensity * 0.35);
    extraDriftSparkPower = Math.min(2.0, Math.max(extraDriftSparkPower, intensity));
  };

  const triggerNitroBurst = (heroPos: THREE.Vector3) => {
    triggerDriftSparks(1.4);
    for (let i = 0; i < 42; i++) {
      spawnSpark(
        heroPos.x + (Math.random() - 0.5) * 1.1,
        0.3 + Math.random() * 0.25,
        heroPos.z + 2.25,
        (Math.random() - 0.5) * 2.8,
        0.6 + Math.random() * 2.1,
        5.5 + Math.random() * 6.5,
        0.42 + Math.random() * 0.32,
        whiteHot,
        i % 3 === 0 ? palette[2] : palette[1],
        1.5,
        3.5,
        1
      );
    }
  };

  const triggerFireworkSalvo = (count = 6) => {
    const total = Math.max(1, Math.min(24, Math.round(count)));
    const immediate = Math.min(3, total);
    for (let i = 0; i < immediate; i++) {
      launchSkyRocket(i % 2 === 0 ? -1 : 1);
    }
    queuedSalvos = Math.min(30, queuedSalvos + Math.max(0, total - immediate));
    queuedTimer = 0.16;
  };

  const triggerConfetti = (count = 90) => {
    const n = Math.min(maxConfetti, Math.max(12, Math.round(count)));
    const span = variant === 'backdrop' ? 11.5 : 6.2;
    for (let i = 0; i < n; i++) {
      const idx = confCursor;
      confCursor = (confCursor + 1) % maxConfetti;
      const i3 = idx * 3;
      confPos[i3] = (Math.random() - 0.5) * span;
      confPos[i3 + 1] = (variant === 'backdrop' ? 5.2 : 3.6) + Math.random() * 2.2;
      confPos[i3 + 2] = -3.0 + Math.random() * 5.0;

      confVel[i3] = (Math.random() - 0.5) * 3.0;
      confVel[i3 + 1] = 1.0 + Math.random() * 2.2;
      confVel[i3 + 2] = 0.6 + Math.random() * 2.0;

      confRot[i3] = Math.random() * Math.PI * 2;
      confRot[i3 + 1] = Math.random() * Math.PI * 2;
      confRot[i3 + 2] = Math.random() * Math.PI * 2;

      confSpin[i3] = (Math.random() - 0.5) * 10;
      confSpin[i3 + 1] = (Math.random() - 0.5) * 10;
      confSpin[i3 + 2] = (Math.random() - 0.5) * 8;

      confPhase[idx] = Math.random() * Math.PI * 2;
      confLife[idx] = 2.6 + Math.random() * 1.4;
      confActive[idx] = 1;
    }
  };

  const triggerCoinShower = (tier: DriftWinTier) => {
    if (tier === 'NONE') return;
    if (tier === 'DRIFT_COMBO') {
      emitCoins(18, 0.88);
    } else if (tier === 'TURBO_WIN') {
      emitCoins(42, 1.02);
      triggerConfetti(70);
      pendingCoinWaves = 1;
      pendingWaveSize = 24;
      pendingWaveBoost = 1.02;
      coinWaveTimer = 0.34;
    } else if (tier === 'SUPER_DRIFT') {
      emitCoins(55, 1.15);
      triggerConfetti(115);
      pendingCoinWaves = 2;
      pendingWaveSize = 32;
      pendingWaveBoost = 1.12;
      coinWaveTimer = 0.3;
    } else {
      // APEX_OVERDRIVE
      emitCoins(65, 1.25);
      triggerConfetti(150);
      pendingCoinWaves = 4;
      pendingWaveSize = 36;
      pendingWaveBoost = 1.22;
      coinWaveTimer = 0.26;
    }
  };

  // ==========================================================================
  // Per-Frame Update (Zero Heap Allocations)
  // ==========================================================================
  const update = (
    dt: number,
    elapsed: number,
    speedKmh: number,
    nitroLevel: number,
    telemetry: DriftTelemetry | null,
    reducedMotion: boolean
  ) => {
    const motionScale = reducedMotion ? 0.25 : 1.0;
    const roadSpeedZ = (speedKmh / 3.6) * 0.55 * motionScale;

    if (extraDriftSparkTimer > 0) {
      extraDriftSparkTimer = Math.max(0, extraDriftSparkTimer - dt);
      if (extraDriftSparkTimer <= 0) extraDriftSparkPower = 1;
    }

    // 1. Emit Tire Smoke & Molten Asphalt Drift Sparks directly from sliding rear tires
    if (telemetry && !reducedMotion) {
      const smokeRate = telemetry.smokeIntensity * 65;
      if (smokeRate > 2) {
        smokeEmitAccum += smokeRate * dt;
        while (smokeEmitAccum >= 1) {
          smokeEmitAccum -= 1;
          for (let t = 0; t < telemetry.activeTireCount; t++) {
            const p = telemetry.rearTireWorldPositions[t];
            spawnSmoke(p.x, p.y, p.z, roadSpeedZ, t < 2);
          }
        }
      }

      const combinedSpark = Math.max(
        telemetry.sparkIntensity,
        extraDriftSparkTimer > 0 ? extraDriftSparkPower : 0
      );
      if (combinedSpark > 0.08) {
        sparkEmitAccum += combinedSpark * 110 * dt;
        while (sparkEmitAccum >= 1) {
          sparkEmitAccum -= 1;
          const tireIdx = Math.floor(Math.random() * telemetry.activeTireCount);
          const p = telemetry.rearTireWorldPositions[tireIdx];
          const isCyanSpark = Math.random() < nitroLevel * 0.38;
          spawnSpark(
            p.x + (Math.random() - 0.5) * 0.16,
            p.y + 0.04,
            p.z + 0.08,
            (Math.random() - 0.5) * 3.8 - Math.sin(telemetry.heroYaw) * 2.5,
            1.4 + Math.random() * 2.8 * combinedSpark,
            roadSpeedZ * 0.55 + 3.2 + Math.random() * 4.2,
            0.38 + Math.random() * 0.34,
            whiteHot,
            isCyanSpark ? palette[1] : palette[0],
            1.1,
            8.2,
            1 // bounces on wet asphalt!
          );
        }
      }
    }

    // Update tire smoke puffs
    let smokeDirty = false;
    for (let i = 0; i < maxSmoke; i++) {
      if (smokeLife[i] <= 0) continue;
      smokeDirty = true;
      smokeLife[i] -= dt;
      const i3 = i * 3;
      if (smokeLife[i] <= 0) {
        smokePos[i3 + 1] = -100;
        continue;
      }
      smokeVel[i3] *= 1 - Math.min(0.4, dt * 1.8);
      smokeVel[i3 + 1] *= 1 - Math.min(0.4, dt * 1.2);
      smokePos[i3] += smokeVel[i3] * dt;
      smokePos[i3 + 1] += smokeVel[i3 + 1] * dt;
      smokePos[i3 + 2] += smokeVel[i3 + 2] * dt;
      const fade = Math.max(0, smokeLife[i] / smokeMaxLife[i]);
      smokeCol[i3] *= 0.992 + fade * 0.008;
      smokeCol[i3 + 1] *= 0.992 + fade * 0.008;
      smokeCol[i3 + 2] *= 0.992 + fade * 0.008;
    }
    if (smokeDirty) {
      smokePosAttr.needsUpdate = true;
      smokeColAttr.needsUpdate = true;
    }

    // 2. Ambient Midnight Skyline Fireworks + Queued Win Salvos
    if (!reducedMotion) {
      ambientFwTimer -= dt;
      if (ambientFwTimer <= 0) {
        launchSkyRocket();
        ambientFwTimer = 3.2 + Math.random() * 2.2;
      }
    }
    if (queuedSalvos > 0) {
      queuedTimer -= dt;
      if (queuedTimer <= 0) {
        launchSkyRocket();
        queuedSalvos--;
        queuedTimer = 0.16 + Math.random() * 0.12;
      }
    }

    if (skyFlashPower > 0.05) {
      skyFlashPower = Math.max(0, skyFlashPower - dt * 44);
      skyFlashLight.intensity = skyFlashPower;
    } else if (skyFlashLight.intensity !== 0) {
      skyFlashLight.intensity = 0;
    }

    for (let i = 0; i < maxRockets; i++) {
      const r = rockets[i];
      if (!r.active) continue;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;
      r.vy -= 3.2 * dt;
      r.fuse -= dt;
      r.trailTimer -= dt;
      if (r.trailTimer <= 0) {
        r.trailTimer = 0.028;
        spawnSpark(
          r.x,
          r.y,
          r.z,
          (Math.random() - 0.5) * 0.5,
          -1.0,
          0,
          0.26,
          whiteHot,
          palette[0],
          2.2,
          2.5,
          0
        );
      }
      if (r.fuse <= 0) {
        r.active = false;
        explodeSkyRocket(r);
      }
    }

    // Update all drift sparks + firework sparks
    let anySpark = false;
    for (let i = 0; i < maxSparks; i++) {
      if (sparkLife[i] <= 0) continue;
      anySpark = true;
      sparkLife[i] -= dt;
      const i3 = i * 3;
      if (sparkLife[i] <= 0) {
        sparkPos[i3 + 1] = -100;
        sparkCol[i3] = 0;
        sparkCol[i3 + 1] = 0;
        sparkCol[i3 + 2] = 0;
        continue;
      }
      const dragF = Math.max(0.2, 1 - sparkDrag[i] * dt);
      sparkVel[i3] *= dragF;
      sparkVel[i3 + 1] = sparkVel[i3 + 1] * dragF - sparkGravity[i] * dt;
      sparkVel[i3 + 2] *= dragF;

      sparkPos[i3] += sparkVel[i3] * dt;
      sparkPos[i3 + 1] += sparkVel[i3 + 1] * dt;
      sparkPos[i3 + 2] += sparkVel[i3 + 2] * dt;

      // Crisp metallic bounce off wet asphalt for drift sparks
      if ((sparkFlags[i] & 1) !== 0 && sparkPos[i3 + 1] < 0.04 && sparkVel[i3 + 1] < 0) {
        sparkPos[i3 + 1] = 0.04;
        sparkVel[i3 + 1] = -sparkVel[i3 + 1] * 0.45;
      }

      const ratio = Math.max(0, sparkLife[i] / sparkMaxLife[i]);
      const t = 1 - ratio;
      const twinkle = (sparkFlags[i] & 2) !== 0 ? 0.65 + 0.4 * Math.sin(elapsed * 26 + i * 3.1) : 1.0;
      const gain = Math.pow(ratio, 0.8) * twinkle * 1.08;
      sparkCol[i3] = (sparkStartCol[i3] * (1 - t) + sparkEndCol[i3] * t) * gain;
      sparkCol[i3 + 1] = (sparkStartCol[i3 + 1] * (1 - t) + sparkEndCol[i3 + 1] * t) * gain;
      sparkCol[i3 + 2] = (sparkStartCol[i3 + 2] * (1 - t) + sparkEndCol[i3 + 2] * t) * gain;
    }
    if (anySpark) {
      sparkPosAttr.needsUpdate = true;
      sparkColAttr.needsUpdate = true;
    }

    // 3. Hyper-Tunnel Speed-Line Streaks zipping past camera
    const speedFactor = THREE.MathUtils.clamp((speedKmh - 105) / 240, 0.12, 1.4);
    lineMat.opacity = Math.min(0.82, 0.14 + speedFactor * 0.5 + nitroLevel * 0.25);
    const streakLen = 0.65 + speedFactor * 1.9 + nitroLevel * 0.8;
    const streakVel = (26 + speedKmh * 0.22) * motionScale;

    for (let i = 0; i < speedLineCount; i++) {
      const i3 = i * 3;
      linePos[i3 + 2] += streakVel * lineSpeedMult[i] * dt;
      if (linePos[i3 + 2] > 14) {
        linePos[i3 + 2] = -60 - Math.random() * 14;
      }
      dummy.position.set(linePos[i3], linePos[i3 + 1], linePos[i3 + 2]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, streakLen);
      dummy.updateMatrix();
      speedLines.setMatrixAt(i, dummy.matrix);
    }
    speedLines.instanceMatrix.needsUpdate = true;

    // 4. Reflective 3D Forged-Gold Coins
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
      }
      coinRot[i3] += coinSpin[i3] * dt;
      coinRot[i3 + 1] += coinSpin[i3 + 1] * dt;
      coinRot[i3 + 2] += coinSpin[i3 + 2] * dt;

      dummy.position.set(coinPos[i3], coinPos[i3 + 1], coinPos[i3 + 2]);
      dummy.rotation.set(coinRot[i3], coinRot[i3 + 1], coinRot[i3 + 2]);
      dummy.scale.setScalar(Math.min(1, coinLife[i] * 2.5));
      dummy.updateMatrix();
      coinMesh.setMatrixAt(i, dummy.matrix);
    }
    if (coinsDirty) {
      coinMesh.instanceMatrix.needsUpdate = true;
    }

    // 5. Shimmering Confetti Ribbons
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
        confMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      confVel[i3] *= 1 - Math.min(0.4, dt * 1.4);
      confVel[i3 + 1] = Math.max(-1.8, confVel[i3 + 1] - 3.6 * dt);
      confPos[i3] += (confVel[i3] + Math.sin(elapsed * 4.5 + confPhase[i]) * 0.75) * dt;
      confPos[i3 + 1] += confVel[i3 + 1] * dt;
      confPos[i3 + 2] += (confVel[i3 + 2] + Math.cos(elapsed * 3.8 + confPhase[i]) * 0.55) * dt;
      confRot[i3] += confSpin[i3] * dt;
      confRot[i3 + 1] += confSpin[i3 + 1] * dt;
      confRot[i3 + 2] += confSpin[i3 + 2] * dt;

      dummy.position.set(confPos[i3], confPos[i3 + 1], confPos[i3 + 2]);
      dummy.rotation.set(confRot[i3], confRot[i3 + 1], confRot[i3 + 2]);
      dummy.scale.setScalar(Math.min(1, confLife[i] * 1.8));
      dummy.updateMatrix();
      confMesh.setMatrixAt(i, dummy.matrix);
    }
    if (confDirty) {
      confMesh.instanceMatrix.needsUpdate = true;
    }
  };

  const dispose = () => {
    smokeTex.dispose();
    sparkTex.dispose();
    smokeGeo.dispose();
    smokeMat.dispose();
    sparkGeo.dispose();
    sparkMat.dispose();
    lineGeo.dispose();
    lineMat.dispose();
    coinGeo.dispose();
    coinMat.dispose();
    confGeo.dispose();
    confMat.dispose();
  };

  return {
    root,
    triggerDriftSparks,
    triggerNitroBurst,
    triggerFireworkSalvo,
    triggerCoinShower,
    triggerConfetti,
    update,
    dispose,
  };
}
