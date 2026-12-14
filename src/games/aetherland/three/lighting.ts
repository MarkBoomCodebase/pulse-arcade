import * as THREE from 'three';
import type { BeatTick, StageMode } from '../types';

export const STAGE_COLORS = {
  slateGround: 0x070911,
  recessedSlate: 0x0d1323,
  activeStage: 0x131b31,
  trussDark: 0x26304a,
  trussLight: 0x3b4c73,
  pyroGold: 0xffb830,
  warmHighlight: 0xffe29c,
  laserCyan: 0x00f0ff,
  dropMagenta: 0xff2a7a,
  ultraviolet: 0x7c5cff,
  specularWhite: 0xf2f6ff,
} as const;

export type StageVariant = 'cabinet' | 'backdrop';

interface FresnelLaserHandle {
  pivot: THREE.Group;
  material: THREE.ShaderMaterial;
  emitterMat: THREE.MeshBasicMaterial;
  baseRotZ: number;
  baseRotX: number;
  sweepAmpZ: number;
  sweepAmpX: number;
  phaseOffset: number;
  speedMult: number;
  twilightColor: THREE.Color;
  midnightColor: THREE.Color;
  baseOpacity: number;
}

interface LedNodeHandle {
  material: THREE.MeshStandardMaterial;
  index: number;
  group: 'arch' | 'wing' | 'apron';
}

interface HazePlaneHandle {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  baseX: number;
  baseY: number;
  speed: number;
  phase: number;
  baseOpacity: number;
}

interface CrowdLightHandle {
  mesh: THREE.InstancedMesh;
  count: number;
  basePositions: Float32Array;
  phases: Float32Array;
  silhouettes: THREE.InstancedMesh | null;
  silBasePos: Float32Array | null;
  silPhases: Float32Array | null;
  silCount: number;
}

interface FloatingLanternsHandle {
  points: THREE.Points;
  positions: Float32Array;
  baseX: Float32Array;
  phases: Float32Array;
  speeds: Float32Array;
  count: number;
  maxY: number;
}

export interface MainstageRig {
  root: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    beat: BeatTick,
    mode: StageMode,
    hypeEnergy: number,
    reducedMotion: boolean
  ) => void;
  setModeImmediate: (mode: StageMode) => void;
  flashStrobe: (strength: number) => void;
  pulseSkyFlash: (strength: number, color?: THREE.Color) => void;
  dispose: () => void;
}

// ============================================================================
// Custom GLSL Starry Night + Flowing Aurora Nebula Sky Dome
// ============================================================================

const AURORA_SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const AURORA_SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uMidnight;
  uniform float uBeatPulse;
  uniform float uSkyFlash;
  uniform vec3 uFlashColor;

  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float elev = clamp(dir.y, -0.25, 1.0);
    float azim = atan(dir.x, -dir.z);

    // Deep velvet midnight concert-slate sky gradient (#05070E -> #0B1328)
    vec3 zenithCol = mix(vec3(0.014, 0.020, 0.048), vec3(0.010, 0.012, 0.032), uMidnight);
    vec3 midSkyCol = mix(vec3(0.024, 0.042, 0.098), vec3(0.038, 0.022, 0.102), uMidnight);
    vec3 horizonCol = mix(vec3(0.043, 0.074, 0.157), vec3(0.085, 0.028, 0.145), uMidnight);

    float midFactor = smoothstep(-0.08, 0.24, elev);
    float zenithFactor = smoothstep(0.18, 0.72, elev);
    vec3 col = mix(horizonCol, midSkyCol, midFactor);
    col = mix(col, zenithCol, zenithFactor);

    // Subtle deep festival horizon accent right along deck rim
    float rimBand = exp(-pow((elev - 0.025) * 9.5, 2.0));
    vec3 rimTint = mix(vec3(0.14, 0.095, 0.055), vec3(0.03, 0.15, 0.22), uMidnight);
    col += rimTint * rimBand * (0.36 + uBeatPulse * 0.16);

    // Saturated flowing Aurora Nebula Curtains in upper velvet sky
    if (elev > -0.02) {
      vec2 aUv1 = vec2(azim * 1.45 + uTime * 0.045, elev * 2.4 - uTime * 0.02);
      float wave1 = fbm(aUv1 + vec2(0.0, sin(azim * 2.5 + uTime * 0.22) * 0.35));
      float curtain1 = smoothstep(0.42, 0.84, wave1) * smoothstep(0.02, 0.22, elev) * smoothstep(0.76, 0.24, elev);

      vec2 aUv2 = vec2(azim * 2.1 - uTime * 0.06, elev * 3.1 + uTime * 0.03);
      float wave2 = fbm(aUv2 + vec2(cos(azim * 3.0 - uTime * 0.18) * 0.3, 0.0));
      float curtain2 = smoothstep(0.46, 0.88, wave2) * smoothstep(0.06, 0.28, elev) * smoothstep(0.68, 0.2, elev);

      float streaks = 0.72 + 0.28 * sin(azim * 22.0 + wave1 * 6.0 + uTime * 0.7);

      vec3 auroraCyan = vec3(0.0, 0.68, 0.88);
      vec3 auroraViolet = vec3(0.38, 0.22, 0.88);
      vec3 auroraRose = vec3(0.88, 0.12, 0.44);

      vec3 c1 = mix(auroraCyan, auroraRose, uMidnight * 0.65);
      vec3 c2 = mix(auroraViolet, auroraCyan, uMidnight * 0.55);

      float auroraGain = (0.24 + uMidnight * 0.26 + uBeatPulse * 0.1) * streaks;
      col += c1 * curtain1 * auroraGain;
      col += c2 * curtain2 * auroraGain * 0.8;
    }

    // Crisp twinkling starfield in upper dome
    if (elev > 0.04) {
      vec2 starGrid = vec2(azim * 38.0, elev * 56.0);
      vec2 cell = floor(starGrid);
      vec2 local = fract(starGrid) - 0.5;
      float rnd = hash21(cell);
      if (rnd > 0.968) {
        float dist = length(local);
        float starCore = smoothstep(0.24, 0.02, dist);
        float twinkle = 0.55 + 0.45 * sin(uTime * (2.5 + rnd * 5.0) + rnd * 40.0);
        vec3 starColor = mix(vec3(0.76, 0.9, 1.0), vec3(1.0, 0.82, 0.52), step(0.985, rnd));
        col += starColor * starCore * twinkle * smoothstep(0.04, 0.25, elev) * 0.82;
      }
    }

    // Subtle capped Firework Sky-Flash illumination
    float clampedFlash = min(0.14, uSkyFlash);
    if (clampedFlash > 0.002) {
      float flashPool = smoothstep(-0.05, 0.42, elev) * (1.0 - smoothstep(0.42, 0.92, elev));
      col += uFlashColor * clampedFlash * flashPool * 0.35;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

// ============================================================================
// Custom GLSL Fresnel Soft-Edge Volumetric Laser Beam Shader
// ============================================================================

const FRESNEL_LASER_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRESNEL_LASER_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    // Soft Fresnel radial falloff: bright luminous center fading smoothly to zero at silhouette edges
    float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
    float edgeFade = pow(clamp(ndotv, 0.0, 1.0), 1.75);

    // Longitudinal falloff: intense near emitter (uv.y = 1), feathered out smoothly along beam length
    float tipFade = pow(clamp(vUv.y, 0.0, 1.0), 1.35);
    float originSoft = smoothstep(1.0, 0.93, vUv.y);

    // Subtle drifting air-haze shimmer inside laser cone
    float shimmer = 0.88 + 0.12 * sin(vUv.y * 16.0 - uTime * 2.8 + vUv.x * 6.283);

    float alpha = edgeFade * tipFade * originSoft * shimmer * uOpacity;
    // Slightly hotter specular core down beam centerline
    vec3 beamCol = mix(uColor, vec3(1.0, 0.98, 0.95), pow(ndotv, 4.0) * 0.38 * vUv.y);
    gl_FragColor = vec4(beamCol, alpha);
  }
`;

// ============================================================================
// Procedural Textures (Glossy Stage Floor, Soft Volumetric Mist, Bokeh Glow)
// ============================================================================

function createStageFloorTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#070a15';
    ctx.fillRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const rad = ctx.createRadialGradient(cx, cy, 18, cx, cy, size * 0.48);
    rad.addColorStop(0.0, 'rgba(0, 240, 255, 0.22)');
    rad.addColorStop(0.35, 'rgba(124, 92, 255, 0.12)');
    rad.addColorStop(0.7, 'rgba(19, 27, 49, 0.06)');
    rad.addColorStop(1.0, 'rgba(7, 9, 17, 0.0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, size, size);

    // Subtle recessed architectural grid
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.2)';
    ctx.lineWidth = 1.2;
    const step = 32;
    for (let i = 0; i <= size; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }

    // Ornate golden concentric compass rings
    ctx.strokeStyle = 'rgba(255, 184, 48, 0.55)';
    ctx.lineWidth = 2.6;
    for (const r of [72, 134, 206]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Luminous filigree compass rays
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.5)';
    ctx.lineWidth = 1.8;
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      const r0 = a % 2 === 0 ? 136 : 188;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
      ctx.lineTo(cx + Math.cos(ang) * 218, cy + Math.sin(ang) * 218);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createStageHazeTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const puffs = [
      { x: 128, y: 128, r: 108, a: 0.42 },
      { x: 84, y: 136, r: 78, a: 0.34 },
      { x: 174, y: 122, r: 82, a: 0.34 },
      { x: 126, y: 92, r: 68, a: 0.28 },
    ];
    for (const p of puffs) {
      const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
      g.addColorStop(0.0, `rgba(210, 232, 255, ${p.a})`);
      g.addColorStop(0.45, `rgba(130, 175, 240, ${p.a * 0.48})`);
      g.addColorStop(1.0, 'rgba(30, 50, 110, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createLanternGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0.0, 'rgba(255, 250, 220, 1.0)');
    g.addColorStop(0.28, 'rgba(255, 200, 95, 0.85)');
    g.addColorStop(0.6, 'rgba(255, 160, 48, 0.22)');
    g.addColorStop(1.0, 'rgba(255, 140, 20, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// Fantasy Botanical-Clockwork Mainstage Arch + Crystal Butterfly Centerpiece
// ============================================================================

function createCrownButterflyEmblem(
  scale: number,
  goldMat: THREE.MeshPhysicalMaterial,
  crystalCyanMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  // Sculpted organic Bézier butterfly wing panels flanking central crystal spire
  for (const side of [-1, 1]) {
    const upper = new THREE.Shape();
    upper.moveTo(0, 0.04);
    upper.bezierCurveTo(side * 0.25, 0.56, side * 0.96, 0.68, side * 0.92, 0.2);
    upper.bezierCurveTo(side * 0.84, -0.08, side * 0.36, -0.1, 0, -0.04);
    upper.closePath();

    const lower = new THREE.Shape();
    lower.moveTo(0, -0.04);
    lower.bezierCurveTo(side * 0.36, -0.12, side * 0.66, -0.44, side * 0.44, -0.62);
    lower.bezierCurveTo(side * 0.24, -0.68, side * 0.08, -0.4, 0, -0.14);
    lower.closePath();

    const upperMesh = new THREE.Mesh(new THREE.ShapeGeometry(upper, 14), crystalCyanMat);
    upperMesh.position.z = 0.04;
    group.add(upperMesh);

    const lowerMesh = new THREE.Mesh(new THREE.ShapeGeometry(lower, 12), crystalCyanMat);
    lowerMesh.position.z = 0.03;
    group.add(lowerMesh);

    // Golden filigree frame outline rib on upper wing
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.026, 8, 22, Math.PI * 1.1), goldMat);
    rib.position.set(side * 0.42, 0.16, 0.06);
    rib.rotation.z = side > 0 ? -0.35 : Math.PI + 0.35;
    group.add(rib);
  }

  // Sculpted slender gold crystal body & antennae
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.56, 6, 12), goldMat);
  body.position.z = 0.08;
  group.add(body);

  const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), crystalCyanMat);
  jewel.position.set(0, 0.14, 0.13);
  group.add(jewel);

  return group;
}

function buildFantasyMainstageArch(
  parent: THREE.Group,
  trussMat: THREE.MeshPhysicalMaterial,
  goldMat: THREE.MeshPhysicalMaterial,
  ledNodes: LedNodeHandle[],
  variant: StageVariant
): {
  medallionGroup: THREE.Group;
  outerClockRing: THREE.Mesh;
  midClockRing: THREE.Mesh;
  butterflyEmblem: THREE.Group;
  crystalCoreMat: THREE.MeshStandardMaterial;
} {
  const archGroup = new THREE.Group();
  archGroup.position.set(0, 0, -2.15);

  const outerRadius = variant === 'backdrop' ? 6.75 : 4.35;
  const innerRadius = variant === 'backdrop' ? 5.72 : 3.68;
  const archBaseY = variant === 'backdrop' ? 0.25 : 0.14;
  const archSegments = 20;

  // Dual sculpted anodized-cobalt truss ribs + golden botanical inner crown rim
  const outerArcGeo = new THREE.TorusGeometry(outerRadius, 0.125, 10, 48, Math.PI);
  const outerArc = new THREE.Mesh(outerArcGeo, trussMat);
  outerArc.position.y = archBaseY;
  archGroup.add(outerArc);

  const innerArcGeo = new THREE.TorusGeometry(innerRadius, 0.105, 10, 48, Math.PI);
  const innerArc = new THREE.Mesh(innerArcGeo, trussMat);
  innerArc.position.y = archBaseY;
  archGroup.add(innerArc);

  // Gleaming golden filigree contour rim inside the arch
  const filigreeArc = new THREE.Mesh(
    new THREE.TorusGeometry(innerRadius - 0.14, 0.042, 8, 48, Math.PI),
    goldMat
  );
  filigreeArc.position.set(0, archBaseY, 0.08);
  archGroup.add(filigreeArc);

  const outerFiligreeArc = new THREE.Mesh(
    new THREE.TorusGeometry(outerRadius + 0.14, 0.046, 8, 48, Math.PI),
    goldMat
  );
  outerFiligreeArc.position.set(0, archBaseY, 0.06);
  archGroup.add(outerFiligreeArc);

  // Back structural depth arch
  const backArc = new THREE.Mesh(outerArcGeo, trussMat);
  backArc.position.set(0, archBaseY, -0.56);
  archGroup.add(backArc);

  const strutGeo = new THREE.CylinderGeometry(0.038, 0.038, 1, 6);
  const ledGeo = new THREE.CapsuleGeometry(0.045, 0.34, 4, 8);
  ledGeo.rotateZ(Math.PI / 2);

  for (let i = 0; i < archSegments; i++) {
    const a0 = (i / archSegments) * Math.PI;
    const a1 = ((i + 1) / archSegments) * Math.PI;
    const aMid = (a0 + a1) * 0.5;

    const pOut0 = new THREE.Vector3(Math.cos(a0) * outerRadius, Math.sin(a0) * outerRadius + archBaseY, 0);
    const pIn1 = new THREE.Vector3(Math.cos(a1) * innerRadius, Math.sin(a1) * innerRadius + archBaseY, 0);
    const pOut1 = new THREE.Vector3(Math.cos(a1) * outerRadius, Math.sin(a1) * outerRadius + archBaseY, 0);
    const pIn0 = new THREE.Vector3(Math.cos(a0) * innerRadius, Math.sin(a0) * innerRadius + archBaseY, 0);

    const dir1 = new THREE.Vector3().subVectors(pIn1, pOut0);
    const len1 = dir1.length();
    const strut1 = new THREE.Mesh(strutGeo, trussMat);
    strut1.position.copy(pOut0).addScaledVector(dir1, 0.5);
    strut1.scale.set(1, len1, 1);
    strut1.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir1.normalize());
    archGroup.add(strut1);

    const dir2 = new THREE.Vector3().subVectors(pOut1, pIn0);
    const len2 = dir2.length();
    const strut2 = new THREE.Mesh(strutGeo, trussMat);
    strut2.position.copy(pIn0).addScaledVector(dir2, 0.5);
    strut2.scale.set(1, len2, 1);
    strut2.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir2.normalize());
    archGroup.add(strut2);

    const ledMat = new THREE.MeshStandardMaterial({
      color: STAGE_COLORS.laserCyan,
      emissive: new THREE.Color(STAGE_COLORS.laserCyan),
      emissiveIntensity: 0.85,
      roughness: 0.22,
    });
    const led = new THREE.Mesh(ledGeo, ledMat);
    const rLed = (outerRadius + innerRadius) * 0.5;
    led.position.set(Math.cos(aMid) * rLed, Math.sin(aMid) * rLed + archBaseY, 0.12);
    led.rotation.z = aMid - Math.PI / 2;
    archGroup.add(led);
    ledNodes.push({ material: ledMat, index: i, group: 'arch' });
  }

  // Sweeping art-nouveau golden botanical wing petals fanning outward left & right
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.bezierCurveTo(0.24, 0.65, 0.22, 1.55, 0, 2.35);
  petalShape.bezierCurveTo(-0.22, 1.55, -0.24, 0.65, 0, 0);
  const petalGeo = new THREE.ShapeGeometry(petalShape, 10);

  for (const side of [-1, 1]) {
    const wingCluster = new THREE.Group();
    wingCluster.position.set(side * (outerRadius * 0.87), variant === 'backdrop' ? 2.5 : 1.95, -0.14);

    for (let k = 0; k < 5; k++) {
      const feather = new THREE.Group();
      feather.rotation.z = side * (-0.36 - k * 0.23);

      const leaf = new THREE.Mesh(petalGeo, k % 2 === 0 ? goldMat : trussMat);
      leaf.scale.set(0.85, 0.85 + k * 0.14, 1);
      feather.add(leaf);

      const veinMat = new THREE.MeshStandardMaterial({
        color: STAGE_COLORS.pyroGold,
        emissive: new THREE.Color(STAGE_COLORS.pyroGold),
        emissiveIntensity: 0.85,
        roughness: 0.22,
      });
      const vein = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 1.35 + k * 0.16, 4, 6), veinMat);
      vein.position.set(0, 0.92 + k * 0.1, 0.04);
      feather.add(vein);
      ledNodes.push({ material: veinMat, index: k + (side > 0 ? 5 : 0), group: 'wing' });

      wingCluster.add(feather);
    }
    archGroup.add(wingCluster);
  }

  // Celestial Rotating Clockwork Rose-Window + Glowing Crystal Butterfly Centerpiece
  const medallionGroup = new THREE.Group();
  const medScale = variant === 'backdrop' ? 1.28 : 0.84;
  medallionGroup.position.set(0, variant === 'backdrop' ? 3.85 : 2.9, -0.18);

  const outerClockRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.16 * medScale, 0.068 * medScale, 10, 36),
    goldMat
  );
  medallionGroup.add(outerClockRing);

  const cogGeo = new THREE.BoxGeometry(0.09 * medScale, 0.24 * medScale, 0.06);
  for (let c = 0; c < 12; c++) {
    const ang = (c / 12) * Math.PI * 2;
    const cog = new THREE.Mesh(cogGeo, goldMat);
    cog.position.set(Math.cos(ang) * 1.24 * medScale, Math.sin(ang) * 1.24 * medScale, 0);
    cog.rotation.z = ang + Math.PI / 2;
    outerClockRing.add(cog);
  }

  const midClockRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.84 * medScale, 0.044 * medScale, 8, 32),
    trussMat
  );
  medallionGroup.add(midClockRing);

  const spokeGeo = new THREE.CylinderGeometry(0.025 * medScale, 0.025 * medScale, 1.66 * medScale, 6);
  for (let s = 0; s < 6; s++) {
    const spoke = new THREE.Mesh(spokeGeo, goldMat);
    spoke.rotation.z = (s / 6) * Math.PI;
    midClockRing.add(spoke);
  }

  const crystalCoreMat = new THREE.MeshStandardMaterial({
    color: STAGE_COLORS.laserCyan,
    emissive: new THREE.Color(STAGE_COLORS.laserCyan),
    emissiveIntensity: 0.85,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
    roughness: 0.16,
    metalness: 0.3,
  });
  const butterflyEmblem = createCrownButterflyEmblem(0.9 * medScale, goldMat, crystalCoreMat);
  medallionGroup.add(butterflyEmblem);

  archGroup.add(medallionGroup);
  parent.add(archGroup);

  return { medallionGroup, outerClockRing, midClockRing, butterflyEmblem, crystalCoreMat };
}

// ============================================================================
// Sculpted Curved Line-Array Speaker Towers
// ============================================================================

function buildSpeakerStacks(
  parent: THREE.Group,
  trussMat: THREE.MeshPhysicalMaterial,
  goldMat: THREE.MeshPhysicalMaterial,
  variant: StageVariant
): THREE.Mesh[] {
  const subwooferCones: THREE.Mesh[] = [];
  const cabinetMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f162b,
    roughness: 0.28,
    metalness: 0.62,
    clearcoat: 0.65,
    clearcoatRoughness: 0.25,
  });
  const coneMat = new THREE.MeshStandardMaterial({
    color: 0x16223c,
    emissive: new THREE.Color(0x1e355e),
    emissiveIntensity: 0.35,
    roughness: 0.32,
    metalness: 0.72,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: STAGE_COLORS.laserCyan,
    emissive: new THREE.Color(STAGE_COLORS.laserCyan),
    emissiveIntensity: 0.78,
    roughness: 0.22,
  });

  const xOffset = variant === 'backdrop' ? 5.45 : 4.02;
  const zOffset = variant === 'backdrop' ? -0.92 : -0.78;

  // Chamfered sleek speaker housings instead of plain sharp cubes
  const housingGeo = new THREE.CylinderGeometry(0.68, 0.72, 1.02, 8);
  const trimRingGeo = new THREE.TorusGeometry(0.69, 0.026, 6, 8);
  const coneGeo = new THREE.ConeGeometry(0.36, 0.22, 20);
  const ringGeo = new THREE.TorusGeometry(0.39, 0.036, 10, 28);

  for (const side of [-1, 1]) {
    const stack = new THREE.Group();
    stack.position.set(side * xOffset, 0, zOffset);
    stack.rotation.y = -side * 0.36;

    for (let tier = 0; tier < 3; tier++) {
      const y = 0.54 + tier * 1.08;
      const box = new THREE.Mesh(housingGeo, cabinetMat);
      box.position.y = y;
      box.rotation.y = Math.PI / 8;
      stack.add(box);

      const trim = new THREE.Mesh(trimRingGeo, tier === 2 ? goldMat : trussMat);
      trim.rotation.x = Math.PI / 2;
      trim.rotation.z = Math.PI / 8;
      trim.position.y = y + 0.51;
      stack.add(trim);

      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, y, 0.62);
      stack.add(ring);

      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(0, y, 0.59);
      cone.userData.baseZ = 0.59;
      stack.add(cone);
      subwooferCones.push(cone);
    }
    parent.add(stack);
  }

  return subwooferCones;
}

// ============================================================================
// Overhead Fresnel-Feathered Volumetric Laser Light-Rig
// ============================================================================

function buildOverheadLasers(
  parent: THREE.Group,
  trussMat: THREE.MeshPhysicalMaterial,
  variant: StageVariant
): FresnelLaserHandle[] {
  const lasers: FresnelLaserHandle[] = [];

  const gantryY = variant === 'backdrop' ? 5.75 : 4.62;
  const gantryWidth = variant === 'backdrop' ? 14.0 : 8.5;
  const gantry = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, gantryWidth, 8),
    trussMat
  );
  gantry.rotation.z = Math.PI / 2;
  gantry.position.set(0, gantryY, -1.25);
  parent.add(gantry);

  const count = variant === 'backdrop' ? 10 : 8;
  const coneLength = variant === 'backdrop' ? 14.2 : 9.6;
  const coneRadius = variant === 'backdrop' ? 1.15 : 0.78;
  const coneGeo = new THREE.ConeGeometry(coneRadius, coneLength, 24, 1, true);
  coneGeo.translate(0, -coneLength * 0.5, 0);

  const emitterGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const housingGeo = new THREE.CylinderGeometry(0.12, 0.16, 0.24, 10);

  const twilightPalette = [
    new THREE.Color(STAGE_COLORS.laserCyan),
    new THREE.Color(STAGE_COLORS.pyroGold),
    new THREE.Color(STAGE_COLORS.ultraviolet),
    new THREE.Color(STAGE_COLORS.dropMagenta),
  ];
  const midnightPalette = [
    new THREE.Color(STAGE_COLORS.dropMagenta),
    new THREE.Color(STAGE_COLORS.laserCyan),
    new THREE.Color(STAGE_COLORS.pyroGold),
    new THREE.Color(STAGE_COLORS.ultraviolet),
  ];

  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const x = (t - 0.5) * (gantryWidth - 0.8);
    const mirroredIdx = Math.min(i, count - 1 - i);
    const sign = t < 0.5 ? -1 : 1;

    const pivot = new THREE.Group();
    pivot.position.set(x, gantryY - 0.08, -1.22);

    const housing = new THREE.Mesh(housingGeo, trussMat);
    pivot.add(housing);

    const twilightColor = twilightPalette[mirroredIdx % twilightPalette.length].clone();
    const midnightColor = midnightPalette[mirroredIdx % midnightPalette.length].clone();

    const material = new THREE.ShaderMaterial({
      vertexShader: FRESNEL_LASER_VERT,
      fragmentShader: FRESNEL_LASER_FRAG,
      uniforms: {
        uColor: { value: twilightColor.clone() },
        uOpacity: { value: variant === 'backdrop' ? 0.55 : 0.44 },
        uTime: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });

    const cone = new THREE.Mesh(coneGeo, material);
    pivot.add(cone);

    const emitterMat = new THREE.MeshBasicMaterial({
      color: twilightColor.clone(),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      fog: false,
    });
    const emitterGlow = new THREE.Mesh(emitterGeo, emitterMat);
    emitterGlow.position.y = -0.11;
    pivot.add(emitterGlow);

    const baseRotZ = sign * (0.18 + mirroredIdx * 0.085);
    const baseRotX = 0.26 + (mirroredIdx % 2) * 0.14;

    parent.add(pivot);
    lasers.push({
      pivot,
      material,
      emitterMat,
      baseRotZ,
      baseRotX,
      sweepAmpZ: 0.36 + (mirroredIdx % 2) * 0.14,
      sweepAmpX: 0.19,
      phaseOffset: mirroredIdx * 0.92,
      speedMult: i % 2 === 0 ? 1.0 : -1.0,
      twilightColor,
      midnightColor,
      baseOpacity: variant === 'backdrop' ? 0.38 : 0.3,
    });
  }

  return lasers;
}

// ============================================================================
// Drifting Volumetric Stage Haze + Floating Golden Lanterns + Living Crowd
// ============================================================================

function buildStageHaze(
  parent: THREE.Group,
  hazeTex: THREE.CanvasTexture,
  variant: StageVariant
): HazePlaneHandle[] {
  const handles: HazePlaneHandle[] = [];
  const count = variant === 'backdrop' ? 4 : 3;
  const planeGeo = new THREE.PlaneGeometry(variant === 'backdrop' ? 7.2 : 5.0, variant === 'backdrop' ? 3.2 : 2.3);

  for (let i = 0; i < count; i++) {
    const material = new THREE.MeshBasicMaterial({
      map: hazeTex,
      color: i % 2 === 0 ? 0x102552 : 0x26144a,
      transparent: true,
      opacity: variant === 'backdrop' ? 0.04 : 0.025,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const mesh = new THREE.Mesh(planeGeo, material);
    const baseX = (i / Math.max(1, count - 1) - 0.5) * (variant === 'backdrop' ? 11.0 : 6.0);
    const baseY = 1.35 + (i % 2) * 0.85;
    const z = -2.85 - (i % 2) * 0.85;
    mesh.position.set(baseX, baseY, z);
    parent.add(mesh);

    handles.push({
      mesh,
      material,
      baseX,
      baseY,
      speed: 0.22 + (i % 3) * 0.1,
      phase: i * 1.45,
      baseOpacity: variant === 'backdrop' ? 0.042 : 0.026,
    });
  }

  return handles;
}

function buildFloatingLanterns(
  parent: THREE.Group,
  lanternTex: THREE.CanvasTexture,
  variant: StageVariant
): FloatingLanternsHandle {
  const count = variant === 'backdrop' ? 72 : 36;
  const positions = new Float32Array(count * 3);
  const baseX = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);
  const spanX = variant === 'backdrop' ? 15.0 : 9.2;
  const maxY = variant === 'backdrop' ? 7.2 : 5.2;

  let seed = 7919;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  for (let i = 0; i < count; i++) {
    const x = (rnd() - 0.5) * spanX;
    const y = 0.4 + rnd() * maxY;
    const z = -4.2 + rnd() * 3.8;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    baseX[i] = x;
    phases[i] = rnd() * Math.PI * 2;
    speeds[i] = 0.16 + rnd() * 0.22;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    size: variant === 'backdrop' ? 0.28 : 0.2,
    map: lanternTex,
    color: 0xffd17a,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geo, mat);
  parent.add(points);

  return { points, positions, baseX, phases, speeds, count, maxY };
}

function buildCrowdWave(parent: THREE.Group, variant: StageVariant): CrowdLightHandle {
  const isBackdrop = variant === 'backdrop';
  const count = isBackdrop ? 150 : 28;
  const stickGeo = new THREE.CapsuleGeometry(0.017, 0.085, 4, 6);
  const stickMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });

  const mesh = new THREE.InstancedMesh(stickGeo, stickMat, count);
  const basePositions = new Float32Array(count * 3);
  const phases = new Float32Array(count);

  const palette = [
    new THREE.Color(STAGE_COLORS.laserCyan),
    new THREE.Color(STAGE_COLORS.pyroGold),
    new THREE.Color(STAGE_COLORS.dropMagenta),
    new THREE.Color(STAGE_COLORS.ultraviolet),
  ];

  const dummy = new THREE.Object3D();
  let seed = 4219;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  for (let i = 0; i < count; i++) {
    let x: number;
    let y: number;
    let z: number;
    if (isBackdrop) {
      const side = i % 2 === 0 ? -1 : 1;
      // Sleek distant crowd lightsticks hugging outer stage horizon rim (never close to camera)
      x = side * (3.1 + nextRand() * 5.8);
      z = 1.2 + nextRand() * 2.1;
      y = 0.2 + nextRand() * 0.28;
    } else {
      x = (nextRand() - 0.5) * 7.6;
      z = 2.25 + nextRand() * 0.85;
      y = 0.04 + nextRand() * 0.16;
    }

    basePositions[i * 3] = x;
    basePositions[i * 3 + 1] = y;
    basePositions[i * 3 + 2] = z;
    phases[i] = nextRand() * Math.PI * 2;

    dummy.position.set(x, y, z);
    dummy.scale.setScalar(0.75 + nextRand() * 0.4);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, palette[i % palette.length]);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  parent.add(mesh);

  // Subtle distant festival silhouette rim flanking desktop backdrop stage horizon
  let silhouettes: THREE.InstancedMesh | null = null;
  let silBasePos: Float32Array | null = null;
  let silPhases: Float32Array | null = null;
  const silCount = isBackdrop ? 52 : 0;

  if (isBackdrop) {
    const silGeo = new THREE.CapsuleGeometry(0.09, 0.2, 4, 8);
    const silMat = new THREE.MeshStandardMaterial({
      color: 0x080c18,
      roughness: 0.85,
      metalness: 0.1,
    });
    silhouettes = new THREE.InstancedMesh(silGeo, silMat, silCount);
    silBasePos = new Float32Array(silCount * 3);
    silPhases = new Float32Array(silCount);

    for (let i = 0; i < silCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (3.2 + nextRand() * 5.5);
      const z = 1.4 + nextRand() * 1.8;
      const y = 0.04 + nextRand() * 0.12;
      silBasePos[i * 3] = x;
      silBasePos[i * 3 + 1] = y;
      silBasePos[i * 3 + 2] = z;
      silPhases[i] = nextRand() * Math.PI * 2;

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.75 + nextRand() * 0.3);
      dummy.updateMatrix();
      silhouettes.setMatrixAt(i, dummy.matrix);
    }
    silhouettes.instanceMatrix.needsUpdate = true;
    parent.add(silhouettes);
  }

  return { mesh, count, basePositions, phases, silhouettes, silBasePos, silPhases, silCount };
}

// ============================================================================
// Master Mainstage Rig Factory
// ============================================================================

export function createMainstageRig(variant: StageVariant): MainstageRig {
  const root = new THREE.Group();

  // Physical metallic materials catching PMREM RoomEnvironment reflections
  const trussMat = new THREE.MeshPhysicalMaterial({
    color: 0x2a395e,
    roughness: 0.28,
    metalness: 0.86,
    clearcoat: 0.45,
    clearcoatRoughness: 0.28,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: STAGE_COLORS.pyroGold,
    emissive: new THREE.Color(0x523104),
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.92,
    clearcoat: 0.7,
    clearcoatRoughness: 0.16,
  });

  // Custom GLSL Starry Night + Flowing Aurora Nebula Sky Dome
  const skyUniforms = {
    uTime: { value: 0 },
    uMidnight: { value: 0 },
    uBeatPulse: { value: 0 },
    uSkyFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color(STAGE_COLORS.pyroGold) },
  };
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: AURORA_SKY_VERT,
    fragmentShader: AURORA_SKY_FRAG,
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 20), skyMat);
  root.add(skyDome);

  // Glossy Reflective Concert Mainstage Floor
  const floorTexture = createStageFloorTexture();
  const floorMat = new THREE.MeshPhysicalMaterial({
    map: floorTexture,
    emissiveMap: floorTexture,
    emissive: new THREE.Color(STAGE_COLORS.laserCyan),
    emissiveIntensity: 0.36,
    roughness: 0.26,
    metalness: 0.68,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(15, 56), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  root.add(floor);

  // Sculpted curved stage apron with chasing LED nodes
  const ledNodes: LedNodeHandle[] = [];
  const apronRing = new THREE.Mesh(
    new THREE.CylinderGeometry(4.45, 4.72, 0.22, 40, 1, false, -Math.PI * 0.44, Math.PI * 0.88),
    trussMat
  );
  apronRing.position.set(0, -0.1, 0.15);
  root.add(apronRing);

  const apronStripGeo = new THREE.CapsuleGeometry(0.036, 0.56, 4, 8);
  apronStripGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 7; i++) {
    const t = (i / 6 - 0.5) * 1.48;
    const ledMat = new THREE.MeshStandardMaterial({
      color: STAGE_COLORS.pyroGold,
      emissive: new THREE.Color(STAGE_COLORS.pyroGold),
      emissiveIntensity: 0.85,
      roughness: 0.22,
    });
    const strip = new THREE.Mesh(apronStripGeo, ledMat);
    strip.position.set(Math.sin(t) * 4.36, 0.045, Math.cos(t) * 2.18 + 0.1);
    strip.rotation.y = t;
    root.add(strip);
    ledNodes.push({ material: ledMat, index: i, group: 'apron' });
  }

  // Fantasy Botanical-Clockwork Mainstage Arch + Crystal Butterfly Centerpiece
  const { medallionGroup, outerClockRing, midClockRing, butterflyEmblem, crystalCoreMat } =
    buildFantasyMainstageArch(root, trussMat, goldMat, ledNodes, variant);

  // Sculpted speaker towers
  const subwooferCones = buildSpeakerStacks(root, trussMat, goldMat, variant);

  // Fresnel soft-edge volumetric laser fans
  const lasers = buildOverheadLasers(root, trussMat, variant);

  // Drifting volumetric stage haze clouds
  const hazeTex = createStageHazeTexture();
  const hazePlanes = buildStageHaze(root, hazeTex, variant);

  // Floating warm golden festival lantern sparks
  const lanternTex = createLanternGlowTexture();
  const lanterns = buildFloatingLanterns(root, lanternTex, variant);

  // Living festival crowd wave & lightsticks
  const crowd = buildCrowdWave(root, variant);

  // Dramatic Concert Stage Lighting (calibrated for HDR selective Bloom + deep midnight contrast)
  const hemiLight = new THREE.HemisphereLight(0x3a5a9e, 0x070a15, 0.42);
  root.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(STAGE_COLORS.warmHighlight, 1.25);
  keyLight.position.set(2.5, 6.4, 5.4);
  root.add(keyLight);

  const leftRimLight = new THREE.PointLight(STAGE_COLORS.laserCyan, 10.5, 19, 1.3);
  leftRimLight.position.set(-4.3, 3.2, 1.6);
  root.add(leftRimLight);

  const rightRimLight = new THREE.PointLight(STAGE_COLORS.pyroGold, 10.5, 19, 1.3);
  rightRimLight.position.set(4.3, 3.2, 1.6);
  root.add(rightRimLight);

  const backHorizonLight = new THREE.PointLight(STAGE_COLORS.ultraviolet, 9.5, 20, 1.3);
  backHorizonLight.position.set(0, 3.3, -2.1);
  root.add(backHorizonLight);

  const centerFrontFill = new THREE.PointLight(0xb8d4ff, 2.2, 13, 1.45);
  centerFrontFill.position.set(0, 2.2, 4.6);
  root.add(centerFrontFill);

  // Reusable zero-allocation scratch instances
  const tmpColor = new THREE.Color();
  const cCyan = new THREE.Color(STAGE_COLORS.laserCyan);
  const cGold = new THREE.Color(STAGE_COLORS.pyroGold);
  const cMagenta = new THREE.Color(STAGE_COLORS.dropMagenta);
  const cViolet = new THREE.Color(STAGE_COLORS.ultraviolet);
  const cHemiTwilight = new THREE.Color(0x5276bd);
  const cHemiMidnight = new THREE.Color(0x6b45e6);
  const dummyCrowd = new THREE.Object3D();

  let midnightBlend = 0;
  let strobeEnergy = 0;
  let skyFlashEnergy = 0;

  const setModeImmediate = (mode: StageMode) => {
    midnightBlend = mode === 'midnight' ? 1 : 0;
    skyUniforms.uMidnight.value = midnightBlend;
  };

  const flashStrobe = (strength: number) => {
    strobeEnergy = Math.min(1.8, Math.max(strobeEnergy, strength));
  };

  const pulseSkyFlash = (strength: number, color?: THREE.Color) => {
    skyFlashEnergy = Math.min(0.14, Math.max(skyFlashEnergy, strength));
    if (color) {
      skyUniforms.uFlashColor.value.copy(color);
    }
  };

  const update = (
    dt: number,
    elapsed: number,
    beat: BeatTick,
    mode: StageMode,
    hypeEnergy: number,
    reducedMotion: boolean
  ) => {
    const targetBlend = mode === 'midnight' ? 1 : 0;
    midnightBlend += (targetBlend - midnightBlend) * Math.min(1, dt * 3.5);
    strobeEnergy = Math.max(0, strobeEnergy - dt * 3.6);
    skyFlashEnergy = Math.max(0, skyFlashEnergy - dt * 2.8);

    const motionScale = reducedMotion ? 0.22 : 1.0;
    const kickPulse = Math.pow(Math.max(0, 1 - beat.phase), 2.7) * (0.65 + beat.intensity * 0.55);
    const downbeatBoost = beat.isDownbeat ? 1.25 : 1.0;
    const energy = kickPulse * downbeatBoost + hypeEnergy * 0.45 + strobeEnergy * 0.7;

    // Update GLSL Aurora Sky Dome
    skyUniforms.uTime.value = elapsed * motionScale;
    skyUniforms.uMidnight.value = midnightBlend;
    skyUniforms.uBeatPulse.value = kickPulse + hypeEnergy * 0.35;
    skyUniforms.uSkyFlash.value = skyFlashEnergy;

    // Update Concert Stage Lights
    hemiLight.color.lerpColors(cHemiTwilight, cHemiMidnight, midnightBlend);
    hemiLight.intensity = 0.42 - midnightBlend * 0.08 + strobeEnergy * 0.14;

    keyLight.color.lerpColors(tmpColor.setHex(STAGE_COLORS.warmHighlight), cCyan, midnightBlend * 0.4);
    keyLight.intensity = 1.22 + kickPulse * 0.25 + strobeEnergy * 0.3;

    leftRimLight.color.lerpColors(cCyan, cMagenta, midnightBlend * 0.6);
    leftRimLight.intensity = 9.5 + energy * 4.5;

    rightRimLight.color.lerpColors(cGold, cCyan, midnightBlend * 0.7);
    rightRimLight.intensity = 9.5 + energy * 4.5;

    backHorizonLight.color.lerpColors(cViolet, cMagenta, midnightBlend * 0.75);
    backHorizonLight.intensity = 8.5 + energy * 4.5 + skyFlashEnergy * 6.0;

    floorMat.emissive.lerpColors(cCyan, cMagenta, midnightBlend * 0.65);
    floorMat.emissiveIntensity = 0.34 + kickPulse * 0.24 + midnightBlend * 0.22 + strobeEnergy * 0.2;

    // Counter-rotating celestial clockwork rose medallion + pulsing crystal butterfly
    outerClockRing.rotation.z = elapsed * (0.24 + midnightBlend * 0.38) * motionScale;
    midClockRing.rotation.z = -elapsed * (0.38 + midnightBlend * 0.52) * motionScale;
    const butterflyPulse = 1 + kickPulse * 0.1 * motionScale + strobeEnergy * 0.06;
    butterflyEmblem.scale.setScalar(0.9 * (variant === 'backdrop' ? 1.28 : 0.84) * butterflyPulse);
    medallionGroup.scale.setScalar(1 + kickPulse * 0.045 * motionScale);

    crystalCoreMat.emissive.lerpColors(cCyan, cMagenta, midnightBlend * 0.65);
    crystalCoreMat.emissiveIntensity = 0.74 + energy * 0.45;

    // Pumping subwoofer cones
    const subDisp = kickPulse * 0.15 * motionScale;
    for (let i = 0; i < subwooferCones.length; i++) {
      const cone = subwooferCones[i];
      const baseZ = (cone.userData.baseZ as number) ?? 0.59;
      cone.position.z = baseZ + subDisp;
      const s = 1 + kickPulse * 0.08 * motionScale;
      cone.scale.set(s, 1, s);
    }

    // Symmetrical chase LEDs
    const chaseStep = Math.floor(elapsed * (5.0 + midnightBlend * 6.0)) % 20;
    for (let i = 0; i < ledNodes.length; i++) {
      const bar = ledNodes[i];
      const isHot = (bar.index + chaseStep) % 3 === 0;
      if (bar.group === 'arch') {
        const altCol = midnightBlend > 0.35 ? cMagenta : cGold;
        tmpColor.lerpColors(cCyan, altCol, isHot ? 0.85 : midnightBlend * 0.45);
        bar.material.color.copy(tmpColor);
        bar.material.emissive.copy(tmpColor);
        bar.material.emissiveIntensity = (isHot ? 1.05 : 0.52) + kickPulse * 0.45 + strobeEnergy * 0.35;
      } else if (bar.group === 'wing') {
        tmpColor.lerpColors(cGold, cMagenta, midnightBlend * 0.7);
        bar.material.color.copy(tmpColor);
        bar.material.emissive.copy(tmpColor);
        bar.material.emissiveIntensity = 0.62 + kickPulse * 0.52 + (isHot ? 0.3 : 0);
      } else {
        tmpColor.lerpColors(cGold, cCyan, (bar.index + beat.beatIndex) % 2 === 0 ? 0.1 : 0.9);
        bar.material.color.copy(tmpColor);
        bar.material.emissive.copy(tmpColor);
        bar.material.emissiveIntensity = 0.65 + kickPulse * 0.48;
      }
    }

    // Fresnel Volumetric Laser Fans sweeping smoothly to BPM
    const sweepSpeed = (1.15 + midnightBlend * 0.95 + hypeEnergy * 0.55) * motionScale;
    const sweepAngle = elapsed * sweepSpeed;
    for (let i = 0; i < lasers.length; i++) {
      const beam = lasers[i];
      const waveZ = Math.sin(sweepAngle * beam.speedMult + beam.phaseOffset);
      const waveX = Math.cos(sweepAngle * 0.72 + beam.phaseOffset * 1.25);

      beam.pivot.rotation.z = beam.baseRotZ + waveZ * beam.sweepAmpZ * (1 + midnightBlend * 0.35);
      beam.pivot.rotation.x = beam.baseRotX + waveX * beam.sweepAmpX;

      const uColor = beam.material.uniforms.uColor.value as THREE.Color;
      uColor.lerpColors(beam.twilightColor, beam.midnightColor, midnightBlend);
      beam.emitterMat.color.copy(uColor);

      beam.material.uniforms.uTime.value = elapsed;
      const op =
        beam.baseOpacity * (1 + midnightBlend * 0.35) +
        kickPulse * 0.14 +
        hypeEnergy * 0.1 +
        strobeEnergy * 0.14;
      beam.material.uniforms.uOpacity.value = Math.min(0.68, op);
    }

    // Drifting subtle deep-indigo stage haze
    for (let i = 0; i < hazePlanes.length; i++) {
      const h = hazePlanes[i];
      h.mesh.position.x = h.baseX + Math.sin(elapsed * h.speed + h.phase) * 1.1 * motionScale;
      h.mesh.position.y = h.baseY + Math.cos(elapsed * h.speed * 0.7 + h.phase) * 0.25 * motionScale;
      h.material.opacity = Math.min(
        0.045,
        h.baseOpacity * (1 + kickPulse * 0.2 + midnightBlend * 0.2)
      );
    }

    // Floating warm golden festival lantern sparks rising smoothly
    const lPosAttr = lanterns.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < lanterns.count; i++) {
      const i3 = i * 3;
      let y = lanterns.positions[i3 + 1] + lanterns.speeds[i] * dt * motionScale;
      if (y > lanterns.maxY) y = 0.25;
      lanterns.positions[i3] = lanterns.baseX[i] + Math.sin(elapsed * 0.55 + lanterns.phases[i]) * 0.45;
      lanterns.positions[i3 + 1] = y;
    }
    lPosAttr.needsUpdate = true;

    // Living festival crowd wave & waving glowing lightsticks
    const bounceWave = Math.abs(Math.sin((beat.phase + 0.15) * Math.PI)) * 0.24 * motionScale;
    for (let i = 0; i < crowd.count; i++) {
      const bx = crowd.basePositions[i * 3];
      const by = crowd.basePositions[i * 3 + 1];
      const bz = crowd.basePositions[i * 3 + 2];
      const ph = crowd.phases[i];
      const waveTilt = Math.sin(elapsed * 3.4 + ph + bx * 0.4) * 0.42 * motionScale;
      const hopY = bounceWave * (0.6 + 0.4 * Math.sin(ph + beat.beatIndex * 0.8));
      dummyCrowd.position.set(bx + Math.sin(elapsed * 2.1 + ph) * 0.08 * motionScale, by + hopY, bz);
      dummyCrowd.rotation.set(0, 0, waveTilt);
      dummyCrowd.scale.setScalar(0.85 + kickPulse * 0.42);
      dummyCrowd.updateMatrix();
      crowd.mesh.setMatrixAt(i, dummyCrowd.matrix);
    }
    crowd.mesh.instanceMatrix.needsUpdate = true;

    if (crowd.silhouettes && crowd.silBasePos && crowd.silPhases) {
      for (let i = 0; i < crowd.silCount; i++) {
        const bx = crowd.silBasePos[i * 3];
        const by = crowd.silBasePos[i * 3 + 1];
        const bz = crowd.silBasePos[i * 3 + 2];
        const ph = crowd.silPhases[i];
        dummyCrowd.position.set(bx, by + bounceWave * 0.55 * (0.65 + 0.35 * Math.sin(ph)), bz);
        dummyCrowd.rotation.set(0, 0, Math.sin(elapsed * 2.4 + ph) * 0.1 * motionScale);
        dummyCrowd.scale.setScalar(1.0);
        dummyCrowd.updateMatrix();
        crowd.silhouettes.setMatrixAt(i, dummyCrowd.matrix);
      }
      crowd.silhouettes.instanceMatrix.needsUpdate = true;
    }
  };

  const dispose = () => {
    floorTexture.dispose();
    hazeTex.dispose();
    lanternTex.dispose();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return { root, update, setModeImmediate, flashStrobe, pulseSkyFlash, dispose };
}
