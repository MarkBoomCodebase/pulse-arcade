import * as THREE from 'three';
import type { DriftBeatTick, HighwayMode } from '../types';

export const DRIFT_COLORS = {
  nightGround: 0x05070e,
  asphaltDark: 0x0a0e1a,
  cobaltMetal: 0x102252,
  crimsonMetal: 0x2b0b24,
  neonCyan: 0x00f0ff,
  turboOrange: 0xff4d1a,
  pyroGold: 0xffb830,
  hyperMagenta: 0xe02bff,
  dropPink: 0xff2a7a,
  nitroGreen: 0x39ff88,
  iceWhite: 0xf2f6ff,
} as const;

export type DriftStageVariant = 'cabinet' | 'backdrop';

interface PortalArchHandle {
  group: THREE.Group;
  neonMat: THREE.MeshStandardMaterial;
  baseZ: number;
  index: number;
}

interface SkylineTowerHandle {
  mesh: THREE.Mesh;
  baseZ: number;
}

export interface HighwayRig {
  root: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    speedKmh: number,
    beat: DriftBeatTick,
    mode: HighwayMode,
    nitroLevel: number,
    reducedMotion: boolean
  ) => void;
  setModeImmediate: (mode: HighwayMode) => void;
  pulseSkyFlash: (strength: number, color?: THREE.Color) => void;
  flashBoost: (strength: number) => void;
  dispose: () => void;
}

// ============================================================================
// 1. Custom GLSL Midnight Sky-Expressway Aurora & Starfield Sky Dome
// ============================================================================

const DRIFT_SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DRIFT_SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uHyper;
  uniform float uBeatPulse;
  uniform float uSkyFlash;
  uniform vec3 uFlashColor;

  varying vec3 vDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.03 + vec2(3.1, 7.4);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float elev = clamp(dir.y, -0.35, 1.0);
    float azim = atan(dir.x, -dir.z);

    // Velvet midnight expressway sky (#04060D -> deep purple-indigo cloud sea horizon)
    vec3 zenith = mix(vec3(0.012, 0.016, 0.042), vec3(0.018, 0.008, 0.042), uHyper);
    vec3 midSky = mix(vec3(0.032, 0.028, 0.115), vec3(0.075, 0.018, 0.145), uHyper);
    vec3 horizon = mix(vec3(0.078, 0.048, 0.195), vec3(0.18, 0.035, 0.165), uHyper);

    vec3 col = mix(horizon, midSky, smoothstep(-0.08, 0.22, elev));
    col = mix(col, zenith, smoothstep(0.18, 0.68, elev));

    // Glowing fantasy cloud-sea band below & along the suspended sky-bridge horizon
    float cloudBand = exp(-pow((elev + 0.02) * 6.5, 2.0));
    float cloudNoise = fbm(vec2(azim * 2.6 + uTime * 0.035, elev * 4.0));
    vec3 cloudTint = mix(vec3(0.16, 0.08, 0.34), vec3(0.32, 0.06, 0.28), uHyper);
    vec3 cloudRim = mix(vec3(0.0, 0.42, 0.62), vec3(0.85, 0.22, 0.08), uHyper);
    col += mix(cloudTint, cloudRim, smoothstep(0.42, 0.78, cloudNoise)) * cloudBand * (0.42 + uBeatPulse * 0.14);

    // Subtle cyberpunk synthwave sunset/aurora ribbon above the expressway vanishing point
    float frontGlow = exp(-pow(azim * 1.9, 2.0)) * exp(-pow((elev - 0.06) * 7.5, 2.0));
    vec3 vanishCol = mix(vec3(0.04, 0.34, 0.56), vec3(0.68, 0.14, 0.28), uHyper);
    col += vanishCol * frontGlow * (0.48 + uBeatPulse * 0.18);

    // Crisp twinkling starfield in upper sky
    if (elev > 0.06) {
      vec2 grid = vec2(azim * 42.0, elev * 58.0);
      vec2 cell = floor(grid);
      vec2 loc = fract(grid) - 0.5;
      float r = hash21(cell);
      if (r > 0.966) {
        float star = smoothstep(0.24, 0.02, length(loc));
        float twinkle = 0.58 + 0.42 * sin(uTime * (2.6 + r * 4.5) + r * 42.0);
        vec3 sCol = mix(vec3(0.75, 0.92, 1.0), vec3(1.0, 0.8, 0.52), step(0.985, r));
        col += sCol * star * twinkle * smoothstep(0.06, 0.24, elev) * 0.85;
      }
    }

    // Capped sky-flash burst illumination
    float flash = min(0.14, uSkyFlash);
    if (flash > 0.002) {
      float pool = smoothstep(-0.04, 0.38, elev) * (1.0 - smoothstep(0.38, 0.88, elev));
      col += uFlashColor * flash * pool * 0.34;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

// ============================================================================
// 2. Custom GLSL Wet Reflective Animated Midnight Asphalt Expressway
// ============================================================================

const ROAD_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const ROAD_FRAG = /* glsl */ `
  uniform float uScroll;
  uniform float uTime;
  uniform float uHyper;
  uniform float uNitro;
  uniform float uBeatPulse;
  uniform vec3 uHeroPos;
  uniform vec3 uRivalPos;
  uniform float uRivalVis;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  void main() {
    // vUv.x across highway width [0..1] -> laneX [-1..1]; vUv.y along length
    float laneX = (vUv.x - 0.5) * 2.0;
    float absX = abs(laneX);
    float zCoord = vWorldPos.z;
    float scrollZ = zCoord * 0.24 - uScroll;

    // Deep wet dark obsidian asphalt with fine rain-slick specular grain
    vec2 grainCell = floor(vec2(vWorldPos.x * 16.0, scrollZ * 38.0));
    float speckle = hash21(grainCell);
    float puddle = sin(vWorldPos.x * 0.85) * cos(scrollZ * 1.4) * 0.5 + 0.5;
    vec3 asphalt = mix(vec3(0.022, 0.028, 0.056), vec3(0.042, 0.055, 0.105), puddle * 0.65);
    asphalt += vec3(0.025, 0.045, 0.085) * smoothstep(0.92, 1.0, speckle) * 0.45;

    // Crisp outer motorsport red/cyan apex rumble curbs along edges
    float curbZone = smoothstep(0.86, 0.90, absX);
    float curbStripe = step(0.5, fract(scrollZ * 1.6));
    vec3 curbA = mix(vec3(0.0, 0.85, 1.0), vec3(1.0, 0.30, 0.10), uHyper);
    vec3 curbB = vec3(0.08, 0.11, 0.2);
    vec3 col = mix(asphalt, mix(curbB, curbA, curbStripe), curbZone * 0.92);

    // Bright edge neon guard-rail light strips
    float edgeLine = exp(-pow((absX - 0.84) * 58.0, 2.0));
    vec3 edgeCol = mix(vec3(0.0, 0.92, 1.0), vec3(0.95, 0.18, 0.85), uHyper);
    col += edgeCol * edgeLine * (0.95 + uBeatPulse * 0.35);

    // 4-lane highway dashed lane dividers rushing backward
    float laneDist1 = abs(absX - 0.42);
    float dash = smoothstep(0.32, 0.36, fract(scrollZ * 0.95)) * smoothstep(0.86, 0.82, fract(scrollZ * 0.95));
    float laneLine = exp(-pow(laneDist1 * 62.0, 2.0)) * dash;
    col += vec3(0.55, 0.78, 1.0) * laneLine * 0.62;

    // Center rushing neon chevron boost pads (cyan -> molten orange/gold on Nitro/Hyper)
    float centerMask = smoothstep(0.24, 0.08, absX);
    float chevPhase = fract(scrollZ * 0.68 - absX * 1.15);
    float chevron = smoothstep(0.02, 0.08, chevPhase) * smoothstep(0.22, 0.14, chevPhase) * centerMask;
    vec3 boostCol = mix(vec3(0.0, 0.9, 1.0), vec3(1.0, 0.45, 0.12), clamp(uHyper * 0.85 + uNitro * 0.55, 0.0, 1.0));
    col += boostCol * chevron * (0.68 + uNitro * 0.65 + uBeatPulse * 0.3);

    // Wet specular neon reflections from overhead rushing portals
    float portalWave = pow(0.5 + 0.5 * cos(scrollZ * 3.14159 * 0.65), 6.0);
    vec3 portalRefl = mix(vec3(0.0, 0.58, 0.82), vec3(0.88, 0.18, 0.68), uHyper);
    col += portalRefl * portalWave * (0.2 + puddle * 0.25) * (1.0 - curbZone);

    // Dynamic wet asphalt underglow reflection pools directly beneath APEX-ZERO & PHANTOM-GT
    vec2 dHero = (vWorldPos.xz - uHeroPos.xz) * vec2(0.85, 0.52);
    float heroGlow = exp(-dot(dHero, dHero) * 1.1);
    col += vec3(0.0, 0.88, 1.0) * heroGlow * (0.48 + uNitro * 0.3);

    // Headlight beam reflection smeared forward on wet road ahead of hero car
    vec2 dHead = (vWorldPos.xz - (uHeroPos.xz + vec2(0.0, -3.4))) * vec2(0.55, 0.26);
    float headPool = exp(-dot(dHead, dHead) * 0.85);
    col += vec3(0.65, 0.92, 1.0) * headPool * 0.24;

    if (uRivalVis > 0.02) {
      vec2 dRival = (vWorldPos.xz - uRivalPos.xz) * vec2(0.85, 0.52);
      float rivalGlow = exp(-dot(dRival, dRival) * 1.1) * uRivalVis;
      col += vec3(1.0, 0.16, 0.58) * rivalGlow * 0.5;
    }

    // Distance atmospheric fade into the vanishing horizon
    float distFade = smoothstep(-74.0, -14.0, zCoord);
    vec3 fogHorizon = mix(vec3(0.045, 0.036, 0.125), vec3(0.11, 0.028, 0.14), uHyper);
    col = mix(fogHorizon, col, distFade);

    gl_FragColor = vec4(col, 1.0);
  }
`;

// ============================================================================
// Cyber-Monolith Skyline Window Texture
// ============================================================================

function createSkylineWindowTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#070a15';
    ctx.fillRect(0, 0, w, h);

    let seed = 8821;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    const colors = ['#00F0FF', '#FFB830', '#E02BFF', '#FF4D1A', '#5CE1FF'];
    for (let y = 10; y < h - 10; y += 12) {
      for (let x = 8; x < w - 8; x += 14) {
        if (rnd() > 0.58) {
          ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
          ctx.globalAlpha = 0.45 + rnd() * 0.5;
          ctx.fillRect(x, y, 8, 5);
        }
      }
    }
    ctx.globalAlpha = 1;
    // Sleek vertical edge neon trim
    ctx.fillStyle = '#00F0FF';
    ctx.fillRect(0, 0, 3, h);
    ctx.fillStyle = '#E02BFF';
    ctx.fillRect(w - 3, 0, 3, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// Master Fantasy Midnight Sky-Expressway Rig
// ============================================================================

export function createHighwayRig(variant: DriftStageVariant): HighwayRig {
  const root = new THREE.Group();

  // 1. Custom GLSL Starfield & Cloud-Sea Aurora Sky Dome
  const skyUniforms = {
    uTime: { value: 0 },
    uHyper: { value: 0 },
    uBeatPulse: { value: 0 },
    uSkyFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color(DRIFT_COLORS.pyroGold) },
  };
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: DRIFT_SKY_VERT,
    fragmentShader: DRIFT_SKY_FRAG,
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  root.add(new THREE.Mesh(new THREE.SphereGeometry(95, 32, 20), skyMat));

  // 2. Custom GLSL Wet Reflective Scrolling Midnight Asphalt Deck
  const roadWidth = variant === 'backdrop' ? 14.5 : 11.4;
  const roadLength = 110;
  const roadUniforms = {
    uScroll: { value: 0 },
    uTime: { value: 0 },
    uHyper: { value: 0 },
    uNitro: { value: 0 },
    uBeatPulse: { value: 0 },
    uHeroPos: { value: new THREE.Vector3(0, 0, 0) },
    uRivalPos: { value: new THREE.Vector3(2.4, 0, -2.5) },
    uRivalVis: { value: 0 },
  };
  const roadMat = new THREE.ShaderMaterial({
    vertexShader: ROAD_VERT,
    fragmentShader: ROAD_FRAG,
    uniforms: roadUniforms,
    fog: false,
  });
  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, roadLength, 1, 1), roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0, -34);
  root.add(roadMesh);

  // Sculpted illuminated expressway side guardrails flanking the deck
  const railMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x16213d,
    roughness: 0.28,
    metalness: 0.82,
    clearcoat: 0.55,
  });
  const railGlowMat = new THREE.MeshStandardMaterial({
    color: DRIFT_COLORS.neonCyan,
    emissive: new THREE.Color(DRIFT_COLORS.neonCyan),
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  const railHalfW = roadWidth * 0.5 + 0.16;
  const railGeo = new THREE.BoxGeometry(0.24, 0.42, roadLength);
  const railStripGeo = new THREE.BoxGeometry(0.08, 0.08, roadLength);
  for (const side of [-1, 1]) {
    const barrier = new THREE.Mesh(railGeo, railMetalMat);
    barrier.position.set(side * railHalfW, 0.21, -34);
    root.add(barrier);

    const strip = new THREE.Mesh(railStripGeo, railGlowMat);
    strip.position.set(side * (railHalfW - 0.14), 0.34, -34);
    root.add(strip);
  }

  // 3. Sweeping Overhead Illuminated Highway Light-Arches / Hyper-Tunnel Speed Portals
  const portalCount = 14;
  const portalSpacing = 7.4;
  const portalSpanZ = portalCount * portalSpacing;
  const portalHalfW = roadWidth * 0.52;
  const portalHeight = variant === 'backdrop' ? 6.4 : 5.2;

  const archShape = new THREE.Shape();
  archShape.moveTo(-portalHalfW - 0.45, 0);
  archShape.lineTo(-portalHalfW + 0.1, 0);
  archShape.lineTo(-portalHalfW * 0.84, portalHeight - 0.45);
  archShape.lineTo(portalHalfW * 0.84, portalHeight - 0.45);
  archShape.lineTo(portalHalfW - 0.1, 0);
  archShape.lineTo(portalHalfW + 0.45, 0);
  archShape.lineTo(portalHalfW * 0.92, portalHeight + 0.15);
  archShape.lineTo(-portalHalfW * 0.92, portalHeight + 0.15);
  archShape.closePath();

  const portalFrameGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  portalFrameGeo.translate(0, 0, -0.14);

  const portalTubeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-portalHalfW + 0.05, 0.3, 0.16),
    new THREE.Vector3(-portalHalfW * 0.82, portalHeight - 0.48, 0.16),
    new THREE.Vector3(0, portalHeight - 0.36, 0.16),
    new THREE.Vector3(portalHalfW * 0.82, portalHeight - 0.48, 0.16),
    new THREE.Vector3(portalHalfW - 0.05, 0.3, 0.16),
  ]);
  const portalNeonGeo = new THREE.TubeGeometry(portalTubeCurve, 24, 0.065, 6, false);

  const portals: PortalArchHandle[] = [];
  for (let i = 0; i < portalCount; i++) {
    const group = new THREE.Group();
    const baseZ = 10 - i * portalSpacing;
    group.position.set(0, 0, baseZ);

    const frame = new THREE.Mesh(portalFrameGeo, railMetalMat);
    group.add(frame);

    const isAccent = i % 3 === 0;
    const neonCol = isAccent ? DRIFT_COLORS.pyroGold : DRIFT_COLORS.neonCyan;
    const neonMat = new THREE.MeshStandardMaterial({
      color: neonCol,
      emissive: new THREE.Color(neonCol),
      emissiveIntensity: 0.92,
      roughness: 0.18,
    });
    const tube = new THREE.Mesh(portalNeonGeo, neonMat);
    group.add(tube);

    root.add(group);
    portals.push({ group, neonMat, baseZ, index: i });
  }

  // 4. Flanking Cyber-Monolith Skyline Silhouettes & Suspended Bridge Pylons
  const skylineTex = createSkylineWindowTexture();
  const towerMat = new THREE.MeshStandardMaterial({
    map: skylineTex,
    emissiveMap: skylineTex,
    color: 0x10182d,
    emissive: new THREE.Color(0x9be8ff),
    emissiveIntensity: 0.62,
    roughness: 0.45,
    metalness: 0.6,
  });

  const towers: SkylineTowerHandle[] = [];
  const towerCount = variant === 'backdrop' ? 24 : 16;
  const towerSpanZ = 112;
  let seed = 3191;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  for (let i = 0; i < towerCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const w = 2.4 + rnd() * 3.6;
    const h = 11 + rnd() * 24;
    const d = 2.4 + rnd() * 3.4;
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, towerMat);
    const x = side * (railHalfW + 4.8 + rnd() * 14.5);
    const baseZ = 14 - (i / towerCount) * towerSpanZ;
    mesh.position.set(x, h * 0.5 - 7.5, baseZ);
    root.add(mesh);
    towers.push({ mesh, baseZ });
  }

  // 5. Dramatic Racing Expressway Lighting (calibrated for HDR Selective Bloom)
  const hemiLight = new THREE.HemisphereLight(0x4b74c8, 0x0b0a1c, 0.55);
  root.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xdcebff, 1.45);
  keyLight.position.set(4.5, 9.5, 6.0);
  root.add(keyLight);

  const leftCyanRim = new THREE.PointLight(DRIFT_COLORS.neonCyan, 12.5, 22, 1.25);
  leftCyanRim.position.set(-5.8, 3.6, 2.2);
  root.add(leftCyanRim);

  const rightGoldRim = new THREE.PointLight(DRIFT_COLORS.turboOrange, 11.5, 22, 1.25);
  rightGoldRim.position.set(5.8, 3.6, 2.2);
  root.add(rightGoldRim);

  const rearChaseFill = new THREE.PointLight(0xaad6ff, 4.2, 16, 1.35);
  rearChaseFill.position.set(0, 3.2, 7.2);
  root.add(rearChaseFill);

  // Scratch colors (zero per-frame heap allocations)
  const tmpColor = new THREE.Color();
  const cCyan = new THREE.Color(DRIFT_COLORS.neonCyan);
  const cGold = new THREE.Color(DRIFT_COLORS.pyroGold);
  const cOrange = new THREE.Color(DRIFT_COLORS.turboOrange);
  const cMagenta = new THREE.Color(DRIFT_COLORS.hyperMagenta);
  const cPink = new THREE.Color(DRIFT_COLORS.dropPink);

  let hyperBlend = 0;
  let scrollAccum = 0;
  let worldTravelZ = 0;
  let skyFlashEnergy = 0;
  let boostFlash = 0;

  const setModeImmediate = (mode: HighwayMode) => {
    hyperBlend = mode === 'hypertunnel' ? 1 : 0;
    skyUniforms.uHyper.value = hyperBlend;
    roadUniforms.uHyper.value = hyperBlend;
  };

  const pulseSkyFlash = (strength: number, color?: THREE.Color) => {
    skyFlashEnergy = Math.min(0.14, Math.max(skyFlashEnergy, strength));
    if (color) {
      skyUniforms.uFlashColor.value.copy(color);
    }
  };

  const flashBoost = (strength: number) => {
    boostFlash = Math.min(1.4, Math.max(boostFlash, strength));
  };

  const update = (
    dt: number,
    elapsed: number,
    speedKmh: number,
    beat: DriftBeatTick,
    mode: HighwayMode,
    nitroLevel: number,
    reducedMotion: boolean
  ) => {
    const targetHyper = mode === 'hypertunnel' ? 1 : 0;
    hyperBlend += (targetHyper - hyperBlend) * Math.min(1, dt * 3.5);
    skyFlashEnergy = Math.max(0, skyFlashEnergy - dt * 2.8);
    boostFlash = Math.max(0, boostFlash - dt * 3.2);

    const motionScale = reducedMotion ? 0.22 : 1.0;
    const kick = Math.pow(Math.max(0, 1 - beat.phase), 2.7) * (0.65 + beat.intensity * 0.5);

    // Physical scroll velocity scaled smoothly from KM/H (120 cruise -> 380 hyper-tunnel!)
    const metersPerSec = (speedKmh / 3.6) * 0.52 * motionScale;
    worldTravelZ += metersPerSec * dt;
    scrollAccum += metersPerSec * 0.24 * dt;

    skyUniforms.uTime.value = elapsed * motionScale;
    skyUniforms.uHyper.value = hyperBlend;
    skyUniforms.uBeatPulse.value = kick + boostFlash * 0.35;
    skyUniforms.uSkyFlash.value = skyFlashEnergy;

    roadUniforms.uScroll.value = scrollAccum;
    roadUniforms.uTime.value = elapsed;
    roadUniforms.uHyper.value = hyperBlend;
    roadUniforms.uNitro.value = Math.min(1, nitroLevel + boostFlash * 0.5);
    roadUniforms.uBeatPulse.value = kick;

    // Guardrail neon pulse
    railGlowMat.color.lerpColors(cCyan, cPink, hyperBlend * 0.8);
    railGlowMat.emissive.copy(railGlowMat.color);
    railGlowMat.emissiveIntensity = 0.78 + kick * 0.35 + boostFlash * 0.3;

    // Stream overhead speed portals past the camera seamlessly
    const chaseBeat = Math.floor(elapsed * (6 + hyperBlend * 6)) % portalCount;
    for (let i = 0; i < portals.length; i++) {
      const p = portals[i];
      let z = ((p.baseZ + worldTravelZ + portalSpanZ - 14) % portalSpanZ);
      if (z < 0) z += portalSpanZ;
      p.group.position.z = z - (portalSpanZ - 14);

      const isHot = (p.index + chaseBeat) % 3 === 0;
      const baseCol = p.index % 3 === 0 ? cGold : cCyan;
      const hyperCol = p.index % 2 === 0 ? cMagenta : cOrange;
      tmpColor.lerpColors(baseCol, hyperCol, hyperBlend);
      p.neonMat.color.copy(tmpColor);
      p.neonMat.emissive.copy(tmpColor);
      p.neonMat.emissiveIntensity = (isHot ? 1.15 : 0.68) + kick * 0.32 + boostFlash * 0.3;
    }

    // Parallax scroll cyber-monolith towers slowly in the distance
    const parallaxTravel = worldTravelZ * 0.38;
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      let z = (t.baseZ + parallaxTravel + towerSpanZ - 18) % towerSpanZ;
      if (z < 0) z += towerSpanZ;
      t.mesh.position.z = z - (towerSpanZ - 18);
    }

    // Update rim lights
    leftCyanRim.color.lerpColors(cCyan, cMagenta, hyperBlend * 0.7);
    leftCyanRim.intensity = 11.5 + kick * 4.5 + boostFlash * 4.0;
    rightGoldRim.color.lerpColors(cOrange, cCyan, hyperBlend * 0.65);
    rightGoldRim.intensity = 11.0 + kick * 4.5 + boostFlash * 4.0;
  };

  // Expose helper method on userData so controller can push live car positions to wet-asphalt reflection shader
  root.userData.setCarReflectionPositions = (
    heroPos: THREE.Vector3,
    rivalPos: THREE.Vector3,
    rivalVisible: number
  ) => {
    roadUniforms.uHeroPos.value.copy(heroPos);
    roadUniforms.uRivalPos.value.copy(rivalPos);
    roadUniforms.uRivalVis.value = rivalVisible;
  };

  const dispose = () => {
    skylineTex.dispose();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return { root, update, setModeImmediate, pulseSkyFlash, flashBoost, dispose };
}
