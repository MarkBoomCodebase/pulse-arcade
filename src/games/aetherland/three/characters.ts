import * as THREE from 'three';
import type { BeatTick, CharacterMood } from '../types';
import { STAGE_COLORS } from './lighting';

export type CharacterSlot = 'djAether' | 'lyra' | 'bassBot';

export interface CharacterEnsemble {
  root: THREE.Group;
  slots: Record<CharacterSlot, THREE.Group>;
  setMood: (mood: CharacterMood) => void;
  attachCustomModel: (slot: CharacterSlot, model: THREE.Object3D) => void;
  restoreProceduralModel: (slot: CharacterSlot) => void;
  update: (
    dt: number,
    elapsed: number,
    beat: BeatTick,
    reducedMotion: boolean
  ) => void;
  dispose: () => void;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

function createSculptedPodium(accentColor: number): THREE.Group {
  const podium = new THREE.Group();
  const baseMat = new THREE.MeshPhysicalMaterial({
    color: 0x10182e,
    roughness: 0.24,
    metalness: 0.78,
    clearcoat: 0.8,
    clearcoatRoughness: 0.16,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: new THREE.Color(accentColor),
    emissiveIntensity: 0.78,
    roughness: 0.22,
  });

  // Smooth Lathe sculpted stepped festival podium
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.06, 0.0),
    new THREE.Vector2(1.02, 0.08),
    new THREE.Vector2(0.9, 0.14),
    new THREE.Vector2(0.92, 0.22),
    new THREE.Vector2(0.84, 0.24),
    new THREE.Vector2(0.0, 0.24),
  ];
  const base = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), baseMat);
  podium.add(base);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.91, 0.028, 10, 36), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.22;
  podium.add(rim);

  return podium;
}

function createSparkleDotTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0.0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(255,245,210,0.85)');
    g.addColorStop(0.65, 'rgba(0,240,255,0.22)');
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// 1. DJ AETHER (Center Headliner — Mythic Tomorrowland Stage Maestro)
// ============================================================================

interface DjAetherRig {
  slotGroup: THREE.Group;
  proceduralRoot: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  capeMesh: THREE.Mesh;
  capeBasePositions: Float32Array;
  crownHalo: THREE.Mesh;
  crownHaloMat: THREE.MeshStandardMaterial;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftPlatter: THREE.Group;
  rightPlatter: THREE.Group;
  leftHoloWave: THREE.Mesh;
  rightHoloWave: THREE.Mesh;
  vuBars: THREE.Mesh[];
  vuMats: THREE.MeshStandardMaterial[];
  crossfaderKnob: THREE.Mesh;
  customModel: THREE.Object3D | null;
}

function buildDjAether(parent: THREE.Group): DjAetherRig {
  const slotGroup = new THREE.Group();
  slotGroup.position.set(0, 0, 0.05);

  const coatMat = new THREE.MeshPhysicalMaterial({
    color: 0x152142,
    emissive: new THREE.Color(0x06142e),
    emissiveIntensity: 0.35,
    roughness: 0.24,
    metalness: 0.72,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: STAGE_COLORS.pyroGold,
    emissive: new THREE.Color(0x5e3804),
    emissiveIntensity: 0.55,
    roughness: 0.18,
    metalness: 0.94,
    clearcoat: 0.8,
    clearcoatRoughness: 0.14,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: STAGE_COLORS.laserCyan,
    emissive: new THREE.Color(STAGE_COLORS.laserCyan),
    emissiveIntensity: 0.92,
    roughness: 0.2,
  });
  const holoGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x10284c,
    emissive: new THREE.Color(0x004966),
    emissiveIntensity: 0.65,
    roughness: 0.12,
    metalness: 0.35,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.76,
  });
  const vinylMat = new THREE.MeshPhysicalMaterial({
    color: 0x101424,
    roughness: 0.14,
    metalness: 0.85,
    iridescence: 1.0,
    iridescenceIOR: 1.4,
    clearcoat: 1.0,
  });

  // Sculpted Curved Floating Riser Pedestal (LatheGeometry — zero boxy rectangles)
  const riserPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.56, 0.0),
    new THREE.Vector2(1.48, 0.12),
    new THREE.Vector2(1.36, 0.22),
    new THREE.Vector2(1.44, 0.36),
    new THREE.Vector2(1.36, 0.4),
    new THREE.Vector2(0.0, 0.4),
  ];
  const riser = new THREE.Mesh(new THREE.LatheGeometry(riserPts, 40), coatMat);
  slotGroup.add(riser);

  const riserGlow = new THREE.Mesh(new THREE.TorusGeometry(1.41, 0.036, 10, 40), cyanGlowMat);
  riserGlow.rotation.x = Math.PI / 2;
  riserGlow.position.y = 0.38;
  slotGroup.add(riserGlow);

  // Floating Holographic Crescent DJ Console Deck
  const boothGroup = new THREE.Group();
  boothGroup.position.set(0, 0.4, 0.52);

  // Curved sculptural front pedestal legs supporting levitating holographic deck
  const supportPedestal = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.36, 0.0),
        new THREE.Vector2(0.24, 0.22),
        new THREE.Vector2(0.2, 0.48),
        new THREE.Vector2(0.42, 0.66),
      ],
      20
    ),
    coatMat
  );
  supportPedestal.position.set(0, 0, -0.02);
  boothGroup.add(supportPedestal);

  // Sleek curved crescent deck wing (ExtrudeGeometry with bevel)
  const deckShape = new THREE.Shape();
  deckShape.moveTo(-1.02, -0.22);
  deckShape.quadraticCurveTo(0, -0.36, 1.02, -0.22);
  deckShape.quadraticCurveTo(1.12, 0.18, 0.88, 0.32);
  deckShape.quadraticCurveTo(0, 0.44, -0.88, 0.32);
  deckShape.quadraticCurveTo(-1.12, 0.18, -1.02, -0.22);
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  deckGeo.rotateX(Math.PI / 2);
  const floatingDeck = new THREE.Mesh(deckGeo, holoGlassMat);
  floatingDeck.position.set(0, 0.78, 0.06);
  boothGroup.add(floatingDeck);

  // Curved golden filigree edge rail along deck front
  const deckRimArc = new THREE.Mesh(
    new THREE.TorusGeometry(1.16, 0.026, 8, 32, Math.PI * 0.66),
    goldMat
  );
  deckRimArc.rotation.x = Math.PI / 2;
  deckRimArc.rotation.z = -Math.PI * 0.83;
  deckRimArc.position.set(0, 0.74, -0.72);
  boothGroup.add(deckRimArc);

  // Twin Spinning Iridescent Vinyl Platters + Hovering Lightwave Rings
  const holoWaveMat = new THREE.MeshBasicMaterial({
    color: STAGE_COLORS.laserCyan,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });

  const buildPlatter = (xPos: number) => {
    const platter = new THREE.Group();
    platter.position.set(xPos, 0.82, 0.06);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.31, 0.032, 32), vinylMat);
    platter.add(disc);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.018, 8, 32), cyanGlowMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.014;
    platter.add(rim);

    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.04, 20), goldMat);
    platter.add(label);

    const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.15, 4, 6), cyanGlowMat);
    stripe.rotation.z = Math.PI / 2;
    stripe.position.set(0.16, 0.022, 0);
    platter.add(stripe);

    const holoWave = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.014, 6, 28), holoWaveMat);
    holoWave.rotation.x = Math.PI / 2 + 0.18;
    holoWave.position.set(xPos, 0.9, 0.06);
    boothGroup.add(holoWave);

    return { platter, holoWave };
  };

  const leftDeck = buildPlatter(-0.56);
  const rightDeck = buildPlatter(0.56);
  boothGroup.add(leftDeck.platter, rightDeck.platter);

  const crossfaderKnob = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.05, 4, 8), goldMat);
  crossfaderKnob.position.set(0, 0.84, 0.16);
  boothGroup.add(crossfaderKnob);

  // 11 Curved Floating Glowing Equalizer Light Bars in an illuminated front arc
  const vuBars: THREE.Mesh[] = [];
  const vuMats: THREE.MeshStandardMaterial[] = [];
  const vuGeo = new THREE.CapsuleGeometry(0.044, 0.42, 4, 8);
  vuGeo.translate(0, 0.21, 0);
  for (let i = 0; i < 11; i++) {
    const t = (i / 10 - 0.5) * 1.15;
    const isCenter = i === 5;
    const mat = new THREE.MeshStandardMaterial({
      color: isCenter ? STAGE_COLORS.pyroGold : STAGE_COLORS.laserCyan,
      emissive: new THREE.Color(isCenter ? STAGE_COLORS.pyroGold : STAGE_COLORS.laserCyan),
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    const bar = new THREE.Mesh(vuGeo, mat);
    bar.position.set(Math.sin(t) * 1.05, 0.16, Math.cos(t) * 0.44 - 0.06);
    bar.scale.y = 0.45;
    boothGroup.add(bar);
    vuBars.push(bar);
    vuMats.push(mat);
  }
  slotGroup.add(boothGroup);

  // Sculpted Maestro Character Body (LatheGeometry Coat + Capsule Limbs + Animated Cape)
  const proceduralRoot = new THREE.Group();
  proceduralRoot.position.set(0, 0.4, -0.06);

  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.72, 0);
  proceduralRoot.add(pelvis);

  // Sculpted tailored coat-tails + legs
  const legGeo = new THREE.CapsuleGeometry(0.095, 0.56, 6, 12);
  const leftLeg = new THREE.Mesh(legGeo, coatMat);
  leftLeg.position.set(-0.17, -0.34, 0);
  const rightLeg = new THREE.Mesh(legGeo, coatMat);
  rightLeg.position.set(0.17, -0.34, 0);
  pelvis.add(leftLeg, rightLeg);

  // Contoured Maestro Torso (LatheGeometry hourglass/athletic V-taper)
  const torso = new THREE.Group();
  pelvis.add(torso);

  const torsoPts = [
    new THREE.Vector2(0.26, 0.0),
    new THREE.Vector2(0.21, 0.14),
    new THREE.Vector2(0.26, 0.34),
    new THREE.Vector2(0.35, 0.54),
    new THREE.Vector2(0.32, 0.64),
    new THREE.Vector2(0.14, 0.68),
  ];
  const chestMesh = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 24), coatMat);
  torso.add(chestMesh);

  // Sculpted luminous golden lapel filigree & glowing cyan heart V-trim
  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.42, 4, 8), goldMat);
    lapel.position.set(side * 0.12, 0.36, 0.25);
    lapel.rotation.z = -side * 0.32;
    torso.add(lapel);

    const glowTrim = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.38, 4, 8), cyanGlowMat);
    glowTrim.position.set(side * 0.09, 0.35, 0.27);
    glowTrim.rotation.z = -side * 0.32;
    torso.add(glowTrim);

    // Flared sculpted golden crescent shoulder pauldrons
    const pauldron = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.055, 10, 18, Math.PI * 1.15),
      goldMat
    );
    pauldron.position.set(side * 0.36, 0.55, 0);
    pauldron.rotation.z = side > 0 ? -0.45 : Math.PI - 0.65;
    pauldron.rotation.y = side * 0.35;
    torso.add(pauldron);
  }

  // Animated Flowing Energy Cape draped behind shoulders
  const capeGeo = new THREE.PlaneGeometry(0.96, 1.32, 6, 10);
  capeGeo.translate(0, -0.66, 0);
  const capeBasePositions = new Float32Array(
    (capeGeo.getAttribute('position') as THREE.BufferAttribute).array
  );
  const capeMat = new THREE.MeshPhysicalMaterial({
    color: 0x162452,
    emissive: new THREE.Color(0x0b3a66),
    emissiveIntensity: 0.72,
    roughness: 0.32,
    metalness: 0.45,
    iridescence: 0.85,
    side: THREE.DoubleSide,
  });
  const capeMesh = new THREE.Mesh(capeGeo, capeMat);
  capeMesh.position.set(0, 0.62, -0.24);
  capeMesh.rotation.x = 0.24;
  torso.add(capeMesh);

  // Sculpted Venetian / Celestial Masquerade Helmet + Sunburst Crest + LED Headphones
  const head = new THREE.Group();
  head.position.set(0, 0.72, 0);
  torso.add(head);

  const helmetPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.14, 0.02),
    new THREE.Vector2(0.22, 0.14),
    new THREE.Vector2(0.25, 0.26),
    new THREE.Vector2(0.21, 0.38),
    new THREE.Vector2(0.08, 0.44),
    new THREE.Vector2(0.0, 0.45),
  ];
  const helmetMesh = new THREE.Mesh(new THREE.LatheGeometry(helmetPts, 24), coatMat);
  head.add(helmetMesh);

  // Sleek curved glowing wrap-around masquerade visor
  const visorArc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.248, 0.23, 0.085, 22, 1, true, -Math.PI * 0.35, Math.PI * 0.7),
    cyanGlowMat
  );
  visorArc.position.set(0, 0.22, 0.015);
  head.add(visorArc);

  // Sculpted Curved Golden Sunburst Crown Crest (7 tapered rays)
  const sunBand = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.026, 8, 24), goldMat);
  sunBand.rotation.x = Math.PI / 2 - 0.16;
  sunBand.position.set(0, 0.34, 0.01);
  head.add(sunBand);

  const rayGeo = new THREE.ConeGeometry(0.042, 0.3, 6);
  rayGeo.translate(0, 0.15, 0);
  for (let s = 0; s < 7; s++) {
    const t = (s - 3) / 3;
    const ang = t * 0.95;
    const isCenter = s === 3;
    const ray = new THREE.Mesh(rayGeo, isCenter ? cyanGlowMat : goldMat);
    ray.position.set(Math.sin(ang) * 0.19, 0.34, Math.cos(ang) * 0.12 - 0.02);
    ray.rotation.z = -ang * 0.92;
    ray.rotation.x = -0.18;
    ray.scale.set(0.85, isCenter ? 1.25 : 0.8 + (1 - Math.abs(t)) * 0.35, 0.45);
    head.add(ray);
  }

  // Sculpted Clearcoat LED Headphones
  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.028, 8, 24, Math.PI), goldMat);
  headband.position.y = 0.21;
  head.add(headband);

  const earCupGeo = new THREE.SphereGeometry(0.105, 16, 12);
  const earHaloGeo = new THREE.TorusGeometry(0.095, 0.018, 8, 20);
  for (const side of [-1, 1]) {
    const cup = new THREE.Mesh(earCupGeo, coatMat);
    cup.scale.set(0.55, 1, 1);
    cup.position.set(side * 0.275, 0.21, 0);
    head.add(cup);

    const halo = new THREE.Mesh(earHaloGeo, cyanGlowMat);
    halo.rotation.y = Math.PI / 2;
    halo.position.set(side * 0.33, 0.21, 0);
    head.add(halo);
  }

  // Celestial Halo Ring floating behind DJ Aether's sunburst crown
  const crownHaloMat = new THREE.MeshStandardMaterial({
    color: STAGE_COLORS.pyroGold,
    emissive: new THREE.Color(STAGE_COLORS.pyroGold),
    emissiveIntensity: 0.85,
    transparent: true,
    opacity: 0.42,
    roughness: 0.2,
  });
  const crownHalo = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.028, 10, 36), crownHaloMat);
  crownHalo.position.set(0, 0.38, -0.2);
  head.add(crownHalo);

  // Smooth Sculpted Capsule Articulated Arms
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.38, 0.54, 0);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.26, 6, 10), coatMat);
    upperArm.position.y = -0.17;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.35, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.26, 6, 10), coatMat);
    forearm.position.y = -0.17;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.018, 8, 16), cyanGlowMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.3;
    elbow.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 10), goldMat);
    hand.scale.set(0.9, 1.15, 0.8);
    hand.position.y = -0.38;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  torso.add(leftArm.shoulder, rightArm.shoulder);

  slotGroup.add(proceduralRoot);
  parent.add(slotGroup);

  return {
    slotGroup,
    proceduralRoot,
    pelvis,
    torso,
    head,
    capeMesh,
    capeBasePositions,
    crownHalo,
    crownHaloMat,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftPlatter: leftDeck.platter,
    rightPlatter: rightDeck.platter,
    leftHoloWave: leftDeck.holoWave,
    rightHoloWave: rightDeck.holoWave,
    vuBars,
    vuMats,
    crossfaderKnob,
    customModel: null,
  };
}

// ============================================================================
// 2. LYRA (Left Wing — Ethereal Luminous Butterfly Muse)
// ============================================================================

interface LyraRig {
  slotGroup: THREE.Group;
  proceduralRoot: THREE.Group;
  bodyRoot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftRibbon: THREE.Mesh;
  rightRibbon: THREE.Mesh;
  ribbonBasePos: Float32Array;
  leftUpperWing: THREE.Group;
  leftLowerWing: THREE.Group;
  rightUpperWing: THREE.Group;
  rightLowerWing: THREE.Group;
  wingMat: THREE.MeshPhysicalMaterial;
  wingTexture: THREE.CanvasTexture;
  fairyDust: THREE.Points;
  dustPos: Float32Array;
  dustVel: Float32Array;
  dustLife: Float32Array;
  auraRingOuter: THREE.Mesh;
  auraRingInner: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  comboSpinAngle: number;
  customModel: THREE.Object3D | null;
}

function createIridescentButterflyWingTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich translucent stained-glass gradient (electric cyan -> mystic violet -> molten gold edge)
    const grad = ctx.createRadialGradient(48, 128, 12, 148, 128, 220);
    grad.addColorStop(0.0, 'rgba(180, 255, 255, 0.96)');
    grad.addColorStop(0.28, 'rgba(0, 240, 255, 0.88)');
    grad.addColorStop(0.62, 'rgba(124, 92, 255, 0.82)');
    grad.addColorStop(0.86, 'rgba(255, 42, 122, 0.78)');
    grad.addColorStop(1.0, 'rgba(255, 184, 48, 0.95)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Ornate golden branching butterfly wing veins
    ctx.strokeStyle = 'rgba(255, 212, 110, 0.92)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 7; i++) {
      const yEnd = 22 + i * 36;
      ctx.beginPath();
      ctx.moveTo(0, 128);
      ctx.quadraticCurveTo(118, (128 + yEnd) * 0.5 + (i % 2 === 0 ? -18 : 18), 256, yEnd);
      ctx.stroke();
    }

    // Luminous glowing butterfly eyespots (ocelli)
    const spots = [
      { x: 175, y: 78, r: 22 },
      { x: 196, y: 158, r: 16 },
      { x: 132, y: 188, r: 13 },
    ];
    for (const s of spots) {
      const sg = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.r);
      sg.addColorStop(0.0, 'rgba(255, 252, 225, 1.0)');
      sg.addColorStop(0.42, 'rgba(255, 184, 48, 0.92)');
      sg.addColorStop(0.75, 'rgba(0, 240, 255, 0.65)');
      sg.addColorStop(1.0, 'rgba(124, 92, 255, 0.0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createSculptedButterflyWing(
  isUpper: boolean,
  side: -1 | 1,
  wingMat: THREE.MeshPhysicalMaterial,
  goldMat: THREE.MeshPhysicalMaterial
): THREE.Group {
  const wingPivot = new THREE.Group();
  const shape = new THREE.Shape();

  if (isUpper) {
    shape.moveTo(0, 0);
    shape.bezierCurveTo(side * 0.42, 0.68, side * 1.28, 0.94, side * 1.38, 0.36);
    shape.bezierCurveTo(side * 1.32, -0.08, side * 0.72, -0.28, 0, -0.1);
  } else {
    shape.moveTo(0, 0);
    shape.bezierCurveTo(side * 0.62, -0.06, side * 1.02, -0.48, side * 0.8, -0.88);
    shape.bezierCurveTo(side * 0.48, -1.04, side * 0.14, -0.62, 0, -0.2);
  }
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 18);
  // Normalize UVs smoothly across [0, 1] so the iridescent stained-glass wing pattern maps cleanly
  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const uvArr = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    const x = Math.abs(posAttr.getX(i));
    const y = posAttr.getY(i);
    uvArr[i * 2] = Math.min(1, x / (isUpper ? 1.4 : 1.05));
    uvArr[i * 2 + 1] = isUpper
      ? Math.min(1, Math.max(0, (y + 0.3) / 1.15))
      : Math.min(1, Math.max(0, (y + 1.05) / 1.1));
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));

  const panel = new THREE.Mesh(geo, wingMat);
  wingPivot.add(panel);

  // Curved golden leading-edge wing rib
  const ribCurve = new THREE.CatmullRomCurve3(
    isUpper
      ? [
          new THREE.Vector3(0, 0, 0.015),
          new THREE.Vector3(side * 0.56, 0.46, 0.02),
          new THREE.Vector3(side * 1.24, 0.42, 0.015),
        ]
      : [
          new THREE.Vector3(0, -0.05, 0.015),
          new THREE.Vector3(side * 0.58, -0.34, 0.02),
          new THREE.Vector3(side * 0.74, -0.8, 0.015),
        ]
  );
  const rib = new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 14, 0.018, 6, false), goldMat);
  wingPivot.add(rib);

  return wingPivot;
}

function buildLyra(parent: THREE.Group, dustTex: THREE.CanvasTexture): LyraRig {
  const slotGroup = new THREE.Group();
  slotGroup.position.set(-2.45, 0, 0.38);
  slotGroup.rotation.y = 0.32;

  slotGroup.add(createSculptedPodium(STAGE_COLORS.laserCyan));

  const proceduralRoot = new THREE.Group();
  proceduralRoot.position.set(0, 0.24, 0);

  const bodyRoot = new THREE.Group();
  proceduralRoot.add(bodyRoot);

  // Lush iridescent silk-armor physical materials
  const gownMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a2458,
    emissive: new THREE.Color(0x0c244f),
    emissiveIntensity: 0.48,
    roughness: 0.22,
    metalness: 0.42,
    iridescence: 0.95,
    iridescenceIOR: 1.35,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: STAGE_COLORS.pyroGold,
    emissive: new THREE.Color(0x633c05),
    emissiveIntensity: 0.55,
    roughness: 0.18,
    metalness: 0.92,
    clearcoat: 0.75,
  });
  const pearlSkinMat = new THREE.MeshPhysicalMaterial({
    color: 0x2a3a6d,
    emissive: new THREE.Color(0x0e2a4a),
    emissiveIntensity: 0.35,
    roughness: 0.24,
    metalness: 0.55,
    iridescence: 0.6,
    clearcoat: 0.8,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: STAGE_COLORS.laserCyan,
    emissive: new THREE.Color(STAGE_COLORS.laserCyan),
    emissiveIntensity: 0.95,
    roughness: 0.18,
  });

  const wingTexture = createIridescentButterflyWingTexture();
  const wingMat = new THREE.MeshPhysicalMaterial({
    map: wingTexture,
    emissiveMap: wingTexture,
    color: 0xffffff,
    emissive: new THREE.Color(0x52cfff),
    emissiveIntensity: 0.58,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
    roughness: 0.16,
    metalness: 0.28,
    iridescence: 1.0,
    clearcoat: 0.85,
  });

  // Graceful Flowing Hourglass Festival Gown Silhouette (LatheGeometry — zero stick legs!)
  const gownPts = [
    new THREE.Vector2(0.46, 0.08),
    new THREE.Vector2(0.39, 0.26),
    new THREE.Vector2(0.28, 0.52),
    new THREE.Vector2(0.24, 0.76),
    new THREE.Vector2(0.15, 0.94),
  ];
  const gown = new THREE.Mesh(new THREE.LatheGeometry(gownPts, 28), gownMat);
  bodyRoot.add(gown);

  // Flowing glowing cyan hem ring + golden waist sash
  const gownHemGlow = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 8, 32), cyanGlowMat);
  gownHemGlow.rotation.x = Math.PI / 2;
  gownHemGlow.position.y = 0.09;
  bodyRoot.add(gownHemGlow);

  const waistSash = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.028, 8, 24), goldMat);
  waistSash.rotation.x = Math.PI / 2;
  waistSash.position.y = 0.94;
  bodyRoot.add(waistSash);

  // Sculpted Contoured Bodice Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.94, 0);
  bodyRoot.add(torso);

  const bodicePts = [
    new THREE.Vector2(0.15, 0.0),
    new THREE.Vector2(0.18, 0.18),
    new THREE.Vector2(0.22, 0.34),
    new THREE.Vector2(0.19, 0.46),
    new THREE.Vector2(0.085, 0.52),
  ];
  const bodice = new THREE.Mesh(new THREE.LatheGeometry(bodicePts, 24), gownMat);
  torso.add(bodice);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 20), goldMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.46;
  torso.add(collar);

  const heartCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.082, 0), cyanGlowMat);
  heartCrystal.position.set(0, 0.32, 0.195);
  torso.add(heartCrystal);

  // Expressive Sculpted Muse Head + Luminous Eyes + Flowing Hair + Butterfly Diadem
  const head = new THREE.Group();
  head.position.set(0, 0.53, 0);
  torso.add(head);

  const headPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.04),
    new THREE.Vector2(0.185, 0.15),
    new THREE.Vector2(0.19, 0.27),
    new THREE.Vector2(0.145, 0.36),
    new THREE.Vector2(0.0, 0.4),
  ];
  const headMesh = new THREE.Mesh(new THREE.LatheGeometry(headPts, 24), pearlSkinMat);
  head.add(headMesh);

  // Expressive luminous curved glowing eyes + delicate visor highlight
  const eyeGeo = new THREE.CapsuleGeometry(0.022, 0.042, 4, 8);
  eyeGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, cyanGlowMat);
    eye.position.set(side * 0.072, 0.2, 0.168);
    eye.rotation.z = side * 0.16;
    eye.rotation.y = side * 0.26;
    head.add(eye);
  }

  // Flowing sculpted celestial hair locks framing face & streaming back
  const hairLockGeo = new THREE.CapsuleGeometry(0.068, 0.44, 6, 10);
  for (const side of [-1, 1]) {
    const lock = new THREE.Mesh(hairLockGeo, gownMat);
    lock.position.set(side * 0.15, 0.12, -0.11);
    lock.rotation.x = -0.34;
    lock.rotation.z = side * 0.28;
    head.add(lock);
  }
  const hairCrown = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.36, 6, 12), gownMat);
  hairCrown.position.set(0, 0.16, -0.16);
  hairCrown.rotation.x = -0.52;
  head.add(hairCrown);

  // Regal Golden Butterfly-Wing Diadem
  const diademGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), cyanGlowMat);
  diademGem.scale.set(0.85, 1.35, 0.65);
  diademGem.position.set(0, 0.33, 0.175);
  head.add(diademGem);

  for (const side of [-1, 1]) {
    const diademCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.32, 0.165),
      new THREE.Vector3(side * 0.14, 0.42, 0.11),
      new THREE.Vector3(side * 0.26, 0.46, 0.02),
    ]);
    const diademWing = new THREE.Mesh(new THREE.TubeGeometry(diademCurve, 12, 0.022, 6, false), goldMat);
    head.add(diademWing);
  }

  // Signature Multi-Layered Articulated Iridescent Butterfly Wings
  const leftUpperWing = createSculptedButterflyWing(true, -1, wingMat, goldMat);
  leftUpperWing.position.set(-0.07, 0.36, -0.15);
  const leftLowerWing = createSculptedButterflyWing(false, -1, wingMat, goldMat);
  leftLowerWing.position.set(-0.07, 0.26, -0.16);

  const rightUpperWing = createSculptedButterflyWing(true, 1, wingMat, goldMat);
  rightUpperWing.position.set(0.07, 0.36, -0.15);
  const rightLowerWing = createSculptedButterflyWing(false, 1, wingMat, goldMat);
  rightLowerWing.position.set(0.07, 0.26, -0.16);

  torso.add(leftUpperWing, leftLowerWing, rightUpperWing, rightLowerWing);

  // Sculpted Capsule Arms + Flowing Animated Silk Energy Ribbons
  const ribbonMat = new THREE.MeshBasicMaterial({
    color: STAGE_COLORS.pyroGold,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const makeRibbonGeo = () => {
    const g = new THREE.PlaneGeometry(0.095, 0.92, 1, 12);
    g.translate(0, -0.46, 0);
    return g;
  };
  const leftRibbonGeo = makeRibbonGeo();
  const rightRibbonGeo = makeRibbonGeo();
  const ribbonBasePos = new Float32Array(
    (leftRibbonGeo.getAttribute('position') as THREE.BufferAttribute).array
  );

  const buildMuseArm = (side: -1 | 1, rGeo: THREE.PlaneGeometry) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.23, 0.42, 0);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.24, 6, 10), pearlSkinMat);
    upper.position.y = -0.15;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.31;
    shoulder.add(elbow);

    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.24, 6, 10), gownMat);
    lower.position.y = -0.15;
    elbow.add(lower);

    const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 6, 14), cyanGlowMat);
    bangle.rotation.x = Math.PI / 2;
    bangle.position.y = -0.27;
    elbow.add(bangle);

    const ribbon = new THREE.Mesh(rGeo, ribbonMat);
    ribbon.position.set(0, -0.3, 0);
    elbow.add(ribbon);

    return { shoulder, elbow, ribbon };
  };

  const leftArm = buildMuseArm(-1, leftRibbonGeo);
  const rightArm = buildMuseArm(1, rightRibbonGeo);
  torso.add(leftArm.shoulder, rightArm.shoulder);

  // Continuous Shedding Fairy-Dust Sparkles around Lyra's Fluttering Wings
  const dustCount = 44;
  const dustPos = new Float32Array(dustCount * 3);
  const dustVel = new Float32Array(dustCount * 3);
  const dustLife = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustLife[i] = Math.random();
    dustPos[i * 3] = (Math.random() - 0.5) * 1.4;
    dustPos[i * 3 + 1] = 0.6 + Math.random() * 1.2;
    dustPos[i * 3 + 2] = -0.2 + (Math.random() - 0.5) * 0.5;
    dustVel[i * 3] = (Math.random() - 0.5) * 0.35;
    dustVel[i * 3 + 1] = -0.15 + Math.random() * 0.45;
    dustVel[i * 3 + 2] = (Math.random() - 0.5) * 0.25;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.14,
    map: dustTex,
    color: 0x9ef7ff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const fairyDust = new THREE.Points(dustGeo, dustMat);
  bodyRoot.add(fairyDust);

  // Levitation Aurora Rings
  const auraMat = new THREE.MeshBasicMaterial({
    color: STAGE_COLORS.pyroGold,
    transparent: true,
    opacity: 0.2,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const auraRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.025, 8, 36), auraMat);
  auraRingOuter.rotation.x = Math.PI / 2 - 0.26;
  auraRingOuter.position.y = 0.95;
  bodyRoot.add(auraRingOuter);

  const auraRingInner = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.02, 8, 28), auraMat);
  auraRingInner.rotation.x = Math.PI / 2 + 0.32;
  auraRingInner.position.y = 1.28;
  bodyRoot.add(auraRingInner);

  slotGroup.add(proceduralRoot);
  parent.add(slotGroup);

  return {
    slotGroup,
    proceduralRoot,
    bodyRoot,
    torso,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftRibbon: leftArm.ribbon,
    rightRibbon: rightArm.ribbon,
    ribbonBasePos,
    leftUpperWing,
    leftLowerWing,
    rightUpperWing,
    rightLowerWing,
    wingMat,
    wingTexture,
    fairyDust,
    dustPos,
    dustVel,
    dustLife,
    auraRingOuter,
    auraRingInner,
    auraMat,
    comboSpinAngle: 0,
    customModel: null,
  };
}

// ============================================================================
// 3. LUMI-BEAT (Right Wing — Charming Hovering Astro-Bot / Lantern Spirit)
//    (Preserves CharacterSlot key 'bassBot' for 100% API compatibility)
// ============================================================================

interface LumiBeatRig {
  slotGroup: THREE.Group;
  proceduralRoot: THREE.Group;
  hoverGroup: THREE.Group;
  squashGroup: THREE.Group;
  headGroup: THREE.Group;
  leftEarFin: THREE.Group;
  rightEarFin: THREE.Group;
  leftPod: THREE.Group;
  rightPod: THREE.Group;
  leftWisp: THREE.Mesh;
  rightWisp: THREE.Mesh;
  antiGravOuter: THREE.Mesh;
  antiGravInner: THREE.Mesh;
  lanternCoreMat: THREE.MeshStandardMaterial;
  earGlowMat: THREE.MeshStandardMaterial;
  visorCanvas: HTMLCanvasElement;
  visorCtx: CanvasRenderingContext2D | null;
  visorTexture: THREE.CanvasTexture;
  lastVisorKey: string;
  flipPhase: number;
  customModel: THREE.Object3D | null;
}

function drawLumiBeatFace(
  ctx: CanvasRenderingContext2D,
  mood: CharacterMood,
  blink: boolean,
  pulsePhase: number
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  // Deep glossy obsidian curved glass background
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, w * 0.55);
  bg.addColorStop(0, '#0c152b');
  bg.addColorStop(1, '#040712');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle curved LED micro-grid sheen
  ctx.fillStyle = 'rgba(0, 240, 255, 0.05)';
  for (let y = 0; y < h; y += 10) {
    ctx.fillRect(0, y, w, 2);
  }

  let primary = '#00F0FF';
  let secondary = '#FFB830';
  let blush = 'rgba(255, 92, 168, 0.55)';

  if (mood === 'bigWin') {
    primary = '#FFB830';
    secondary = '#FFF0B8';
    blush = 'rgba(255, 184, 48, 0.6)';
  } else if (mood === 'euphoria') {
    primary = pulsePhase > 0.5 ? '#FFB830' : '#00F0FF';
    secondary = '#FF2A7A';
    blush = 'rgba(255, 42, 122, 0.65)';
  } else if (mood === 'freeSpins') {
    primary = '#FF4DA6';
    secondary = '#00F0FF';
    blush = 'rgba(0, 240, 255, 0.5)';
  } else if (mood === 'combo') {
    primary = '#FFB830';
    secondary = '#00F0FF';
  } else if (mood === 'anticipation') {
    primary = '#4AF4FF';
    secondary = '#FFB830';
  }

  // Warm rosy LED glow cheeks (gives instant Astro-Bot warmth!)
  const drawBlush = (cx: number, cy: number) => {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 42);
    g.addColorStop(0, blush);
    g.addColorStop(1, 'rgba(255, 92, 168, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlush(92, 178);
  drawBlush(420, 178);

  ctx.save();
  ctx.shadowColor = primary;
  ctx.shadowBlur = 24;
  ctx.fillStyle = primary;
  ctx.strokeStyle = primary;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (mood === 'idle') {
    // Smooth warm blinking happy curved eyes ^ ◡ ^
    ctx.lineWidth = 18;
    if (blink) {
      ctx.beginPath();
      ctx.moveTo(106, 124);
      ctx.quadraticCurveTo(156, 134, 206, 124);
      ctx.moveTo(306, 124);
      ctx.quadraticCurveTo(356, 134, 406, 124);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(156, 138, 46, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(356, 138, 46, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    // Cute curved smile ◡
    ctx.strokeStyle = secondary;
    ctx.shadowColor = secondary;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(256, 162, 34, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (mood === 'anticipation') {
    // Wide excited sparkling eyes with starlight catchlights!
    const jitter = Math.sin(pulsePhase * Math.PI * 4) * 5;
    for (const cx of [154, 358]) {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(cx, 120 + jitter, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#070b18';
      ctx.beginPath();
      ctx.arc(cx, 120 + jitter, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 14, 104 + jitter, 11, 0, Math.PI * 2);
      ctx.arc(cx + 12, 132 + jitter, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(256, 184, 24, 0, Math.PI);
    ctx.stroke();
  } else if (mood === 'combo') {
    // Radiant spinning golden stars ★ ◡ ★
    const drawStar = (cx: number, cy: number, rOut: number, rIn: number, rot: number) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI) / 5 + rot;
        const r = i % 2 === 0 ? rOut : rIn;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };
    const scale = 1 + (1 - pulsePhase) * 0.16;
    drawStar(154, 118, 52 * scale, 22 * scale, pulsePhase * 0.4);
    drawStar(358, 118, 52 * scale, 22 * scale, -pulsePhase * 0.4);
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.arc(256, 168, 38, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
  } else if (mood === 'bigWin') {
    // Radiant golden ✦ $ ✦ celebration!
    ctx.font = '800 124px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pulsePhase < 0.35 ? secondary : primary;
    ctx.fillText('$', w / 2, h / 2 + 8);

    const drawSparkle = (cx: number, cy: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.quadraticCurveTo(cx, cy, cx + r, cy);
      ctx.quadraticCurveTo(cx, cy, cx, cy + r);
      ctx.quadraticCurveTo(cx, cy, cx - r, cy);
      ctx.quadraticCurveTo(cx, cy, cx, cy - r);
      ctx.fill();
    };
    ctx.fillStyle = '#00F0FF';
    drawSparkle(118, 126, 36 + (1 - pulsePhase) * 10);
    drawSparkle(394, 126, 36 + (1 - pulsePhase) * 10);
  } else if (mood === 'euphoria') {
    // High-voltage party lightning eyes + glowing bouncing spectrum smile
    const drawBolt = (cx: number, cy: number) => {
      ctx.beginPath();
      ctx.moveTo(cx + 16, cy - 58);
      ctx.lineTo(cx - 32, cy + 8);
      ctx.lineTo(cx + 4, cy + 8);
      ctx.lineTo(cx - 18, cy + 62);
      ctx.lineTo(cx + 34, cy - 8);
      ctx.lineTo(cx - 2, cy - 8);
      ctx.closePath();
      ctx.fill();
    };
    drawBolt(148, 112);
    drawBolt(364, 112);
    ctx.fillStyle = secondary;
    for (let i = 0; i < 7; i++) {
      const bh = 18 + Math.abs(Math.sin(pulsePhase * Math.PI * 2 + i * 0.9)) * 42;
      ctx.fillRect(184 + i * 22, 224 - bh, 15, bh);
    }
  } else {
    // freeSpins: dancing neon ♫ ◡ ♫
    const drawNote = (cx: number, cy: number) => {
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(cx - 22, cy + 32, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 32, cy + 20, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 2, cy + 32);
      ctx.lineTo(cx - 2, cy - 44);
      ctx.lineTo(cx + 52, cy - 56);
      ctx.lineTo(cx + 52, cy + 20);
      ctx.stroke();
    };
    const bob = Math.sin(pulsePhase * Math.PI * 2) * 10;
    drawNote(132, 120 + bob);
    drawNote(348, 120 - bob);
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(256, 174, 34, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

function buildLumiBeat(parent: THREE.Group): LumiBeatRig {
  const slotGroup = new THREE.Group();
  slotGroup.position.set(2.45, 0, 0.38);
  slotGroup.rotation.y = -0.32;

  slotGroup.add(createSculptedPodium(STAGE_COLORS.pyroGold));

  const proceduralRoot = new THREE.Group();
  proceduralRoot.position.set(0, 0.24, 0);

  const pearlBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a2648,
    emissive: new THREE.Color(0x07122b),
    emissiveIntensity: 0.35,
    roughness: 0.16,
    metalness: 0.68,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    iridescence: 0.65,
  });
  const goldTrimMat = new THREE.MeshPhysicalMaterial({
    color: STAGE_COLORS.pyroGold,
    emissive: new THREE.Color(0x5e3804),
    emissiveIntensity: 0.5,
    roughness: 0.18,
    metalness: 0.94,
    clearcoat: 0.85,
  });
  const lanternCoreMat = new THREE.MeshStandardMaterial({
    color: STAGE_COLORS.pyroGold,
    emissive: new THREE.Color(STAGE_COLORS.pyroGold),
    emissiveIntensity: 0.95,
    roughness: 0.18,
  });
  const earGlowMat = new THREE.MeshStandardMaterial({
    color: STAGE_COLORS.laserCyan,
    emissive: new THREE.Color(STAGE_COLORS.laserCyan),
    emissiveIntensity: 0.9,
    roughness: 0.18,
  });

  // Weightless Antigravity Magnetic Halo Rings hovering above podium
  const antiGravOuter = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.024, 10, 32), earGlowMat);
  antiGravOuter.rotation.x = Math.PI / 2;
  antiGravOuter.position.y = 0.22;
  proceduralRoot.add(antiGravOuter);

  const antiGravInner = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.02, 8, 24), lanternCoreMat);
  antiGravInner.rotation.x = Math.PI / 2;
  antiGravInner.position.y = 0.34;
  proceduralRoot.add(antiGravInner);

  // Floating hover container + squash-and-stretch elastic container
  const hoverGroup = new THREE.Group();
  hoverGroup.position.y = 0.42;
  proceduralRoot.add(hoverGroup);

  const squashGroup = new THREE.Group();
  hoverGroup.add(squashGroup);

  // Smooth Rounded Pearlescent Obsidian-Gold Teardrop Spirit Body (LatheGeometry — ZERO cubes!)
  const bodyPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.14, 0.06),
    new THREE.Vector2(0.32, 0.24),
    new THREE.Vector2(0.42, 0.48),
    new THREE.Vector2(0.4, 0.68),
    new THREE.Vector2(0.28, 0.82),
    new THREE.Vector2(0.0, 0.86),
  ];
  const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 32), pearlBodyMat);
  squashGroup.add(bodyMesh);

  // Sculpted golden waist collar ring + glowing warm lantern-heart belly core
  const bellyTrim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.026, 10, 32), goldTrimMat);
  bellyTrim.rotation.x = Math.PI / 2;
  bellyTrim.position.y = 0.5;
  squashGroup.add(bellyTrim);

  const heartFrame = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.026, 8, 24), goldTrimMat);
  heartFrame.position.set(0, 0.46, 0.39);
  squashGroup.add(heartFrame);

  const heartCore = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 14), lanternCoreMat);
  heartCore.scale.set(1, 1, 0.55);
  heartCore.position.set(0, 0.46, 0.36);
  squashGroup.add(heartCore);

  // Charming Oversized Rounded Spirit-Bot Head + Curved Glossy Glass Face Shield
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.9, 0);
  squashGroup.add(headGroup);

  const headShell = new THREE.Mesh(new THREE.SphereGeometry(0.44, 32, 24), pearlBodyMat);
  headShell.scale.set(1.12, 0.92, 0.96);
  headShell.position.y = 0.36;
  headGroup.add(headShell);

  // Sculpted golden visor bezel ring wrapping around curved glass face
  const bezelRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.026, 10, 32), goldTrimMat);
  bezelRing.scale.set(1.15, 0.78, 1);
  bezelRing.position.set(0, 0.35, 0.31);
  headGroup.add(bezelRing);

  // High-Res Curved Glossy Glass Visor Screen (Dynamic CanvasTexture)
  const visorCanvas = document.createElement('canvas');
  visorCanvas.width = 512;
  visorCanvas.height = 256;
  const visorCtx = visorCanvas.getContext('2d');
  if (visorCtx) {
    drawLumiBeatFace(visorCtx, 'idle', false, 0);
  }
  const visorTexture = new THREE.CanvasTexture(visorCanvas);
  visorTexture.needsUpdate = true;

  // Curved cylindrical arc visor hugging the rounded helmet cleanly
  const visorGeo = new THREE.CylinderGeometry(0.455, 0.455, 0.44, 24, 1, true, -Math.PI * 0.28, Math.PI * 0.56);
  const visorMat = new THREE.MeshBasicMaterial({
    map: visorTexture,
    toneMapped: false,
  });
  const visorScreen = new THREE.Mesh(visorGeo, visorMat);
  visorScreen.position.set(0, 0.35, 0.0);
  headGroup.add(visorScreen);

  // Twin Expressive Curved Glowing Ear-Fins / Spirit Antennas
  const earFinPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.068, 0.08),
    new THREE.Vector2(0.092, 0.24),
    new THREE.Vector2(0.056, 0.42),
    new THREE.Vector2(0.0, 0.5),
  ];
  const earFinGeo = new THREE.LatheGeometry(earFinPts, 16);
  const buildEarFin = (side: -1 | 1) => {
    const fin = new THREE.Group();
    fin.position.set(side * 0.34, 0.66, -0.02);
    fin.rotation.z = -side * 0.38;

    const shell = new THREE.Mesh(earFinGeo, pearlBodyMat);
    shell.scale.set(0.95, 1.0, 0.55);
    fin.add(shell);

    const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.26, 4, 8), earGlowMat);
    stripe.position.set(0, 0.26, 0.036);
    fin.add(stripe);

    const tipOrb = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), lanternCoreMat);
    tipOrb.position.set(0, 0.5, 0);
    fin.add(tipOrb);

    return fin;
  };

  const leftEarFin = buildEarFin(-1);
  const rightEarFin = buildEarFin(1);
  headGroup.add(leftEarFin, rightEarFin);

  // Floating Detached Rounded Hands / Speaker-Pods + Shimmering Cyan Energy Wisps
  const wispMat = new THREE.MeshBasicMaterial({
    color: STAGE_COLORS.laserCyan,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const wispGeo = new THREE.CylinderGeometry(0.018, 0.028, 1, 8);

  const buildFloatingPod = (side: -1 | 1) => {
    const pod = new THREE.Group();
    pod.position.set(side * 0.68, 0.62, 0.12);

    const handSphere = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.08, 8, 14), pearlBodyMat);
    pod.add(handSphere);

    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.02, 8, 20), earGlowMat);
    glowRing.rotation.x = Math.PI / 2;
    pod.add(glowRing);

    const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), goldTrimMat);
    tipCap.position.y = -0.11;
    pod.add(tipCap);

    const wisp = new THREE.Mesh(wispGeo, wispMat);
    squashGroup.add(wisp);

    squashGroup.add(pod);
    return { pod, wisp };
  };

  const leftHand = buildFloatingPod(-1);
  const rightHand = buildFloatingPod(1);

  slotGroup.add(proceduralRoot);
  parent.add(slotGroup);

  return {
    slotGroup,
    proceduralRoot,
    hoverGroup,
    squashGroup,
    headGroup,
    leftEarFin,
    rightEarFin,
    leftPod: leftHand.pod,
    rightPod: rightHand.pod,
    leftWisp: leftHand.wisp,
    rightWisp: rightHand.wisp,
    antiGravOuter,
    antiGravInner,
    lanternCoreMat,
    earGlowMat,
    visorCanvas,
    visorCtx,
    visorTexture,
    lastVisorKey: '',
    flipPhase: 0,
    customModel: null,
  };
}

// ============================================================================
// Master Character Ensemble (6 Organic BPM-Synced Moods for All 3 Performers)
// ============================================================================

export function createCharacterEnsemble(): CharacterEnsemble {
  const root = new THREE.Group();
  const dustTex = createSparkleDotTexture();

  const dj = buildDjAether(root);
  const lyra = buildLyra(root, dustTex);
  const lumi = buildLumiBeat(root);

  const slots: Record<CharacterSlot, THREE.Group> = {
    djAether: dj.slotGroup,
    lyra: lyra.slotGroup,
    bassBot: lumi.slotGroup,
  };

  let currentMood: CharacterMood = 'idle';

  const tmpColor = new THREE.Color();
  const cCyan = new THREE.Color(STAGE_COLORS.laserCyan);
  const cGold = new THREE.Color(STAGE_COLORS.pyroGold);
  const cMagenta = new THREE.Color(STAGE_COLORS.dropMagenta);
  const tmpStart = new THREE.Vector3();
  const tmpEnd = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);

  const setMood = (mood: CharacterMood) => {
    if (mood !== currentMood) {
      currentMood = mood;
      if (mood === 'combo') {
        lyra.comboSpinAngle = Math.PI * 2;
      }
      if (mood === 'euphoria') {
        lumi.flipPhase = 0;
      }
    }
  };

  const attachCustomModel = (slot: CharacterSlot, model: THREE.Object3D) => {
    const target = slot === 'djAether' ? dj : slot === 'lyra' ? lyra : lumi;
    if (target.customModel) {
      target.slotGroup.remove(target.customModel);
    }
    target.proceduralRoot.visible = false;
    target.customModel = model;
    target.slotGroup.add(model);
  };

  const restoreProceduralModel = (slot: CharacterSlot) => {
    const target = slot === 'djAether' ? dj : slot === 'lyra' ? lyra : lumi;
    if (target.customModel) {
      target.slotGroup.remove(target.customModel);
      target.customModel = null;
    }
    target.proceduralRoot.visible = true;
  };

  const updateDjAether = (
    dt: number,
    elapsed: number,
    beat: BeatTick,
    kick: number,
    motionScale: number
  ) => {
    const beatSin = Math.sin(beat.phase * Math.PI * 2);
    const halfBeatSin = Math.sin((beat.beatIndex + beat.phase) * Math.PI);
    const barSin = Math.sin(((beat.beatIndex % 4) + beat.phase) * Math.PI * 0.5);

    // Spinning iridescent vinyl platters + floating turntable lightwave halos
    const platterSpin = currentMood === 'combo' ? 8.5 : currentMood === 'freeSpins' ? 6.5 : 2.8;
    dj.leftPlatter.rotation.y += dt * platterSpin * motionScale;
    dj.rightPlatter.rotation.y +=
      dt * (currentMood === 'idle' ? Math.sin(elapsed * 9) * 3.8 : -platterSpin * 0.9) * motionScale;

    dj.leftHoloWave.rotation.z = elapsed * 2.4 * motionScale;
    dj.rightHoloWave.rotation.z = -elapsed * 2.4 * motionScale;
    const waveScale = 1 + kick * 0.16 * motionScale;
    dj.leftHoloWave.scale.setScalar(waveScale);
    dj.rightHoloWave.scale.setScalar(waveScale);

    const faderTarget =
      currentMood === 'freeSpins'
        ? Math.sin(elapsed * 14) * 0.14
        : currentMood === 'combo'
          ? Math.sin(elapsed * 10) * 0.12
          : Math.sin(elapsed * 2.5) * 0.05;
    dj.crossfaderKnob.position.x = damp(dj.crossfaderKnob.position.x, faderTarget, 14, dt);

    // 11 Curved Floating Glowing Equalizer Bars
    const isGoldVu = currentMood === 'bigWin' || currentMood === 'euphoria';
    const isMagentaVu = currentMood === 'freeSpins';
    for (let i = 0; i < dj.vuBars.length; i++) {
      const centerBias = 1 - Math.abs(i - 5) * 0.11;
      const rawH =
        0.24 +
        kick * 0.78 * centerBias +
        Math.abs(Math.sin(elapsed * 7.8 + i * 0.85)) * (currentMood === 'euphoria' ? 0.55 : 0.25);
      dj.vuBars[i].scale.y = damp(dj.vuBars[i].scale.y, Math.min(1.22, rawH), 16, dt);
      tmpColor.copy(
        isGoldVu ? cGold : isMagentaVu && i % 2 === 0 ? cMagenta : i === 5 ? cGold : cCyan
      );
      dj.vuMats[i].color.copy(tmpColor);
      dj.vuMats[i].emissive.copy(tmpColor);
      dj.vuMats[i].emissiveIntensity = 0.72 + kick * 0.45;
    }

    // Animate Flowing Energy Cape vertices like silk caught in festival wind
    const capePos = dj.capeMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const capeEnergy =
      currentMood === 'euphoria' ? 1.8 : currentMood === 'bigWin' ? 1.45 : currentMood === 'freeSpins' ? 1.3 : 1.0;
    for (let i = 0; i < capePos.count; i++) {
      const bx = dj.capeBasePositions[i * 3];
      const by = dj.capeBasePositions[i * 3 + 1];
      const bz = dj.capeBasePositions[i * 3 + 2];
      // Lower hem billows more freely while shoulders stay anchored (by goes 0 down to -1.32)
      const looseness = Math.min(1, Math.abs(by) / 1.32);
      const wave = Math.sin(elapsed * (3.6 * capeEnergy) + by * 3.8 + bx * 2.2) * 0.18 * looseness * capeEnergy * motionScale;
      const flare = looseness * (0.14 + (capeEnergy - 1) * 0.28 + kick * 0.1);
      capePos.setXYZ(i, bx * (1 + looseness * 0.26), by, bz - flare + wave);
    }
    capePos.needsUpdate = true;

    let pelvisY = 0.72;
    let torsoRotX = 0;
    let torsoRotZ = 0;
    let headRotX = 0;
    let headRotY = 0;
    let lShX = 0;
    let lShZ = 0.24;
    let lElX = -0.7;
    let rShX = 0;
    let rShZ = -0.24;
    let rElX = -0.7;
    let haloOpacity = 0.35;
    let haloScale = 1.0;

    switch (currentMood) {
      case 'idle':
        pelvisY = 0.72 + kick * 0.055 * motionScale + Math.sin(elapsed * 2.1) * 0.015;
        torsoRotZ = barSin * 0.07 * motionScale;
        headRotX = kick * 0.16 * motionScale;
        headRotY = barSin * 0.14 * motionScale;
        lShX = -1.38;
        lShZ = 0.62;
        lElX = -1.35;
        rShX = -0.96 + Math.sin(elapsed * 10) * 0.12 * motionScale;
        rShZ = -0.2;
        rElX = -0.65;
        break;

      case 'anticipation':
        pelvisY = 0.75 + Math.abs(beatSin) * 0.06 * motionScale;
        torsoRotX = 0.2;
        headRotX = -0.14;
        lShX = -2.25 + Math.sin(elapsed * 8) * 0.18 * motionScale;
        lShZ = 0.56;
        lElX = -0.35;
        rShX = -2.25 + Math.sin(elapsed * 8 + 0.5) * 0.18 * motionScale;
        rShZ = -0.56;
        rElX = -0.35;
        haloOpacity = 0.7;
        haloScale = 1.15;
        break;

      case 'combo':
        pelvisY = 0.74 + kick * 0.12 * motionScale;
        torsoRotX = 0.08;
        torsoRotZ = halfBeatSin * 0.11 * motionScale;
        headRotX = kick * 0.28 * motionScale;
        lShX = -0.95;
        lShZ = 0.18;
        lElX = -0.55 + Math.sin(elapsed * 16) * 0.24 * motionScale;
        rShX = -2.45 + kick * 0.45 * motionScale;
        rShZ = -0.34;
        rElX = -0.42;
        haloOpacity = 0.78;
        haloScale = 1.2;
        break;

      case 'bigWin':
        pelvisY = 0.8 + Math.abs(Math.sin(beat.phase * Math.PI)) * 0.24 * motionScale;
        torsoRotX = -0.09;
        torsoRotZ = halfBeatSin * 0.12 * motionScale;
        headRotX = -0.12 + kick * 0.22 * motionScale;
        lShX = -2.85 + kick * 0.4 * motionScale;
        lShZ = 0.44;
        lElX = -0.28;
        rShX = -2.85 + kick * 0.4 * motionScale;
        rShZ = -0.44;
        rElX = -0.28;
        haloOpacity = 0.92;
        haloScale = 1.35;
        break;

      case 'euphoria':
        pelvisY = 0.96 + Math.abs(Math.sin(beat.phase * Math.PI * 2)) * 0.34 * motionScale;
        torsoRotX = -0.14;
        torsoRotZ = halfBeatSin * 0.18 * motionScale;
        headRotX = -0.22 + kick * 0.18 * motionScale;
        lShX = -3.05;
        lShZ = 0.56 + Math.sin(elapsed * 9) * 0.18 * motionScale;
        lElX = -0.14;
        rShX = -3.05;
        rShZ = -0.56 - Math.sin(elapsed * 9) * 0.18 * motionScale;
        rElX = -0.14;
        haloOpacity = 1.0;
        haloScale = 1.58 + kick * 0.24;
        break;

      case 'freeSpins':
        pelvisY = 0.76 + kick * 0.14 * motionScale;
        torsoRotX = 0.14;
        torsoRotZ = halfBeatSin * 0.16 * motionScale;
        headRotX = kick * 0.32 * motionScale;
        headRotY = halfBeatSin * 0.22 * motionScale;
        lShX = -1.15 - Math.max(0, halfBeatSin) * 1.15 * motionScale;
        lShZ = 0.36;
        lElX = -0.75;
        rShX = -1.15 - Math.max(0, -halfBeatSin) * 1.15 * motionScale;
        rShZ = -0.36;
        rElX = -0.75;
        haloOpacity = 0.88;
        haloScale = 1.28;
        break;
    }

    const s = 11;
    dj.pelvis.position.y = damp(dj.pelvis.position.y, pelvisY, s, dt);
    dj.torso.rotation.x = damp(dj.torso.rotation.x, torsoRotX, s, dt);
    dj.torso.rotation.z = damp(dj.torso.rotation.z, torsoRotZ, s, dt);
    dj.head.rotation.x = damp(dj.head.rotation.x, headRotX, s + 2, dt);
    dj.head.rotation.y = damp(dj.head.rotation.y, headRotY, s, dt);

    dj.leftShoulder.rotation.x = damp(dj.leftShoulder.rotation.x, lShX, s + 2, dt);
    dj.leftShoulder.rotation.z = damp(dj.leftShoulder.rotation.z, lShZ, s + 2, dt);
    dj.leftElbow.rotation.x = damp(dj.leftElbow.rotation.x, lElX, s + 2, dt);

    dj.rightShoulder.rotation.x = damp(dj.rightShoulder.rotation.x, rShX, s + 2, dt);
    dj.rightShoulder.rotation.z = damp(dj.rightShoulder.rotation.z, rShZ, s + 2, dt);
    dj.rightElbow.rotation.x = damp(dj.rightElbow.rotation.x, rElX, s + 2, dt);

    dj.crownHalo.rotation.z += dt * (currentMood === 'euphoria' ? 4.5 : 1.1) * motionScale;
    dj.crownHaloMat.opacity = damp(dj.crownHaloMat.opacity, haloOpacity, 8, dt);
    dj.crownHalo.scale.setScalar(damp(dj.crownHalo.scale.x, haloScale, 8, dt));
    dj.crownHaloMat.emissive.copy(currentMood === 'freeSpins' ? cMagenta : cGold);
  };

  const updateLyra = (
    dt: number,
    elapsed: number,
    beat: BeatTick,
    kick: number,
    motionScale: number
  ) => {
    const halfBeatSin = Math.sin((beat.beatIndex + beat.phase) * Math.PI);
    const barSin = Math.sin(((beat.beatIndex % 4) + beat.phase) * Math.PI * 0.5);

    let rootY = 0.08;
    let rootRotY = 0;
    let torsoZ = 0;
    let wingAngleUpper = 0.34;
    let wingAngleLower = 0.24;
    let lShX = -0.3;
    let lShZ = 0.65;
    let rShX = -0.3;
    let rShZ = -0.65;
    let auraOpacity = 0.16;
    let wingGlow = 0.56;

    switch (currentMood) {
      case 'idle':
        rootY = 0.08 + Math.sin(elapsed * 2.1) * 0.07 * motionScale;
        torsoZ = barSin * 0.1 * motionScale;
        wingAngleUpper = 0.32 + Math.sin(elapsed * 4.4) * 0.28 * motionScale;
        wingAngleLower = 0.26 + Math.sin(elapsed * 4.4 - 0.55) * 0.24 * motionScale;
        lShX = -0.28 + barSin * 0.24 * motionScale;
        lShZ = 0.58 + Math.sin(elapsed * 2.1) * 0.2 * motionScale;
        rShX = -0.28 - barSin * 0.24 * motionScale;
        rShZ = -0.58 - Math.sin(elapsed * 2.1) * 0.2 * motionScale;
        break;

      case 'anticipation':
        rootY = 0.38 + Math.sin(elapsed * 5.2) * 0.07 * motionScale;
        torsoZ = 0;
        wingAngleUpper = 0.96 + Math.sin(elapsed * 14) * 0.09 * motionScale;
        wingAngleLower = 0.88 + Math.sin(elapsed * 14) * 0.07 * motionScale;
        lShX = -0.7;
        lShZ = 0.32;
        rShX = -0.7;
        rShZ = -0.32;
        auraOpacity = 0.45;
        wingGlow = 0.76;
        break;

      case 'combo':
        lyra.comboSpinAngle = Math.max(0, lyra.comboSpinAngle - dt * 7.2 * motionScale);
        rootY = 0.26 + kick * 0.15 * motionScale;
        rootRotY = lyra.comboSpinAngle;
        wingAngleUpper = 0.16 + kick * 0.42 * motionScale;
        wingAngleLower = 0.12 + kick * 0.35 * motionScale;
        lShX = -1.65;
        lShZ = 1.15;
        rShX = -1.65;
        rShZ = -1.15;
        auraOpacity = 0.55;
        wingGlow = 0.85;
        break;

      case 'bigWin':
        rootY = 0.38 + Math.abs(Math.sin(beat.phase * Math.PI)) * 0.2 * motionScale;
        torsoZ = halfBeatSin * 0.12 * motionScale;
        wingAngleUpper = -0.14 + Math.sin(elapsed * 7.5) * 0.25 * motionScale;
        wingAngleLower = -0.1 + Math.sin(elapsed * 7.5 - 0.35) * 0.2 * motionScale;
        lShX = -2.65;
        lShZ = 0.72 + kick * 0.22 * motionScale;
        rShX = -2.65;
        rShZ = -0.72 - kick * 0.22 * motionScale;
        auraOpacity = 0.72;
        wingGlow = 0.92;
        break;

      case 'euphoria':
        rootY = 0.7 + Math.sin(elapsed * 4.2) * 0.18 * motionScale;
        rootRotY = elapsed * 2.5 * motionScale;
        torsoZ = Math.sin(elapsed * 5) * 0.14 * motionScale;
        wingAngleUpper = 0.08 + Math.sin(elapsed * 12) * 0.48 * motionScale;
        wingAngleLower = 0.04 + Math.sin(elapsed * 12 - 0.4) * 0.4 * motionScale;
        lShX = -2.8;
        lShZ = 0.86;
        rShX = -2.8;
        rShZ = -0.86;
        auraOpacity = 0.86;
        wingGlow = 1.02;
        break;

      case 'freeSpins':
        rootY = 0.28 + kick * 0.18 * motionScale;
        torsoZ = halfBeatSin * 0.16 * motionScale;
        wingAngleUpper = 0.24 + Math.sin(elapsed * 16) * 0.46 * motionScale;
        wingAngleLower = 0.2 + Math.sin(elapsed * 16 - 0.4) * 0.38 * motionScale;
        lShX = -1.9 + halfBeatSin * 0.78 * motionScale;
        lShZ = 0.8;
        rShX = -1.9 - halfBeatSin * 0.78 * motionScale;
        rShZ = -0.8;
        auraOpacity = 0.65;
        wingGlow = 0.9;
        break;
    }

    const s = 10;
    lyra.bodyRoot.position.y = damp(lyra.bodyRoot.position.y, rootY, s, dt);
    if (currentMood === 'euphoria') {
      lyra.bodyRoot.rotation.y = rootRotY;
    } else if (currentMood === 'combo' && lyra.comboSpinAngle > 0.01) {
      lyra.bodyRoot.rotation.y = rootRotY;
    } else {
      lyra.bodyRoot.rotation.y = damp(lyra.bodyRoot.rotation.y, 0, 8, dt);
    }

    lyra.torso.rotation.z = damp(lyra.torso.rotation.z, torsoZ, s, dt);
    lyra.head.rotation.z = damp(lyra.head.rotation.z, -torsoZ * 0.55, s, dt);

    lyra.leftUpperWing.rotation.y = damp(lyra.leftUpperWing.rotation.y, -wingAngleUpper, 14, dt);
    lyra.leftLowerWing.rotation.y = damp(lyra.leftLowerWing.rotation.y, -wingAngleLower, 14, dt);
    lyra.rightUpperWing.rotation.y = damp(lyra.rightUpperWing.rotation.y, wingAngleUpper, 14, dt);
    lyra.rightLowerWing.rotation.y = damp(lyra.rightLowerWing.rotation.y, wingAngleLower, 14, dt);

    lyra.leftShoulder.rotation.x = damp(lyra.leftShoulder.rotation.x, lShX, s + 2, dt);
    lyra.leftShoulder.rotation.z = damp(lyra.leftShoulder.rotation.z, lShZ, s + 2, dt);
    lyra.rightShoulder.rotation.x = damp(lyra.rightShoulder.rotation.x, rShX, s + 2, dt);
    lyra.rightShoulder.rotation.z = damp(lyra.rightShoulder.rotation.z, rShZ, s + 2, dt);

    // Flowing animated silk energy ribbon vertex waves (zero heap allocations)
    const updateRibbonWave = (mesh: THREE.Mesh, phaseShift: number) => {
      const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const bx = lyra.ribbonBasePos[i * 3];
        const by = lyra.ribbonBasePos[i * 3 + 1];
        const t = Math.min(1, Math.abs(by) / 0.92);
        const sx = Math.sin(elapsed * 6.5 + t * 5.2 + phaseShift) * 0.24 * t * motionScale;
        const sz = Math.cos(elapsed * 5.4 + t * 4.5 + phaseShift) * 0.16 * t * motionScale;
        pos.setXYZ(i, bx + sx, by, sz);
      }
      pos.needsUpdate = true;
    };
    updateRibbonWave(lyra.leftRibbon, 0);
    updateRibbonWave(lyra.rightRibbon, 2.2);

    // Shedding fairy-dust sparkles continuously drifting off fluttering wings
    const dustAttr = lyra.fairyDust.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < lyra.dustLife.length; i++) {
      lyra.dustLife[i] -= dt * (0.55 + (currentMood === 'euphoria' ? 0.6 : 0));
      const i3 = i * 3;
      if (lyra.dustLife[i] <= 0) {
        lyra.dustLife[i] = 0.7 + Math.random() * 0.9;
        const side = i % 2 === 0 ? -1 : 1;
        lyra.dustPos[i3] = side * (0.28 + Math.random() * 0.95);
        lyra.dustPos[i3 + 1] = 0.95 + Math.random() * 0.72;
        lyra.dustPos[i3 + 2] = -0.18 + (Math.random() - 0.5) * 0.28;
        lyra.dustVel[i3] = side * (0.12 + Math.random() * 0.28);
        lyra.dustVel[i3 + 1] = 0.12 + Math.random() * 0.36;
        lyra.dustVel[i3 + 2] = (Math.random() - 0.5) * 0.22;
      } else {
        lyra.dustPos[i3] += lyra.dustVel[i3] * dt * motionScale;
        lyra.dustPos[i3 + 1] += lyra.dustVel[i3 + 1] * dt * motionScale;
        lyra.dustPos[i3 + 2] += lyra.dustVel[i3 + 2] * dt * motionScale;
      }
    }
    dustAttr.needsUpdate = true;

    // Wing emissive modulation
    if (currentMood === 'freeSpins') {
      const strobeT = (Math.sin(elapsed * 14) + 1) * 0.5;
      lyra.wingMat.emissive.lerpColors(cCyan, cMagenta, strobeT);
    } else if (currentMood === 'euphoria' || currentMood === 'bigWin') {
      const goldT = (Math.sin(elapsed * 6) + 1) * 0.5;
      lyra.wingMat.emissive.lerpColors(cCyan, cGold, goldT * 0.75);
    } else {
      lyra.wingMat.emissive.lerp(cCyan, Math.min(1, dt * 5));
    }
    lyra.wingMat.emissiveIntensity = damp(lyra.wingMat.emissiveIntensity, wingGlow + kick * 0.2, 10, dt);

    lyra.auraMat.opacity = damp(lyra.auraMat.opacity, auraOpacity, 8, dt);
    lyra.auraRingOuter.rotation.z += dt * (1.8 + auraOpacity * 3.2) * motionScale;
    lyra.auraRingInner.rotation.z -= dt * (2.2 + auraOpacity * 3.8) * motionScale;
    lyra.auraRingOuter.scale.setScalar(1 + kick * 0.14 * auraOpacity);
    lyra.auraRingInner.scale.setScalar(1 + (1 - kick) * 0.1 * auraOpacity);
  };

  const updateWisp = (
    wisp: THREE.Mesh,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number
  ) => {
    tmpStart.set(ax, ay, az);
    tmpEnd.set(bx, by, bz);
    tmpDir.subVectors(tmpEnd, tmpStart);
    const len = Math.max(0.05, tmpDir.length());
    wisp.position.copy(tmpStart).addScaledVector(tmpDir, 0.5);
    wisp.scale.set(1, len, 1);
    wisp.quaternion.setFromUnitVectors(upAxis, tmpDir.normalize());
  };

  const updateLumiBeat = (
    dt: number,
    elapsed: number,
    beat: BeatTick,
    kick: number,
    motionScale: number
  ) => {
    const halfBeatSin = Math.sin((beat.beatIndex + beat.phase) * Math.PI);

    // Spinning antigravity magnetic halo rings
    lumi.antiGravOuter.rotation.z = elapsed * 2.2 * motionScale;
    lumi.antiGravInner.rotation.z = -elapsed * 3.4 * motionScale;
    lumi.antiGravOuter.scale.setScalar(1 + kick * 0.12 * motionScale);

    // Warm lantern-heart belly core pulses with beat
    lumi.lanternCoreMat.emissive.copy(
      currentMood === 'freeSpins' ? cMagenta : currentMood === 'anticipation' ? cCyan : cGold
    );
    lumi.lanternCoreMat.emissiveIntensity = 0.82 + kick * 0.48;
    lumi.earGlowMat.emissive.copy(currentMood === 'freeSpins' ? cMagenta : cCyan);
    lumi.earGlowMat.emissiveIntensity = 0.78 + kick * 0.42;

    // Update high-res curved LED expression screen cleanly
    const blink = currentMood === 'idle' && Math.sin(elapsed * 1.35) > 0.96;
    const phaseBucket = Math.floor(beat.phase * 6);
    const visorKey = `${currentMood}_${blink ? 1 : 0}_${phaseBucket}`;
    if (visorKey !== lumi.lastVisorKey && lumi.visorCtx) {
      drawLumiBeatFace(lumi.visorCtx, currentMood, blink, phaseBucket / 6);
      lumi.visorTexture.needsUpdate = true;
      lumi.lastVisorKey = visorKey;
    }

    let hoverY = 0.44;
    let hoverX = 0;
    let squashY = 1.0;
    let bodyRotX = 0;
    let bodyRotY = 0;
    let bodyRotZ = 0;
    let headTiltZ = 0;
    let headTiltX = 0;
    let earAngle = 0.36;
    let lPodX = -0.68;
    let lPodY = 0.65;
    let lPodZ = 0.16;
    let rPodX = 0.68;
    let rPodY = 0.65;
    let rPodZ = 0.16;

    switch (currentMood) {
      case 'idle':
        hoverY = 0.46 + Math.sin(elapsed * 2.8) * 0.08 * motionScale + kick * 0.09 * motionScale;
        squashY = 1 + (kick - 0.35) * 0.14 * motionScale;
        bodyRotZ = halfBeatSin * 0.08 * motionScale;
        headTiltZ = -halfBeatSin * 0.1 * motionScale;
        headTiltX = kick * 0.12 * motionScale;
        earAngle = 0.35 + kick * 0.18 * motionScale;
        lPodY = 0.68 + Math.sin(elapsed * 3.5) * 0.14 * motionScale;
        rPodY = 0.68 - Math.sin(elapsed * 3.5) * 0.14 * motionScale;
        break;

      case 'anticipation':
        // Coils low with elastic squash, ears perked wide and vibrating with excitement
        hoverY = 0.3;
        squashY = 0.84 + Math.sin(elapsed * 24) * 0.04 * motionScale;
        headTiltX = -0.16;
        bodyRotZ = Math.sin(elapsed * 26) * 0.05 * motionScale;
        earAngle = 0.14 + Math.sin(elapsed * 28) * 0.12 * motionScale;
        lPodX = -0.58;
        lPodY = 0.82;
        lPodZ = 0.36;
        rPodX = 0.58;
        rPodY = 0.82;
        rPodZ = 0.36;
        break;

      case 'combo':
        // Joyful side-to-side elastic hover hop + clapping floating hands!
        hoverY = 0.48 + Math.abs(Math.sin(beat.phase * Math.PI)) * 0.28 * motionScale;
        hoverX = halfBeatSin * 0.24 * motionScale;
        squashY = 1 + Math.sin(beat.phase * Math.PI) * 0.22 * motionScale;
        bodyRotZ = -halfBeatSin * 0.15 * motionScale;
        earAngle = 0.22 + kick * 0.26 * motionScale;
        lPodX = -0.22 - kick * 0.32 * motionScale;
        lPodY = 0.88;
        lPodZ = 0.48;
        rPodX = 0.22 + kick * 0.32 * motionScale;
        rPodY = 0.88;
        rPodZ = 0.48;
        break;

      case 'bigWin':
        // Triumphant elastic bounce + alternating high floating fist pumps!
        hoverY = 0.56 + Math.abs(Math.sin(beat.phase * Math.PI)) * 0.34 * motionScale;
        squashY = 1 + Math.sin(beat.phase * Math.PI) * 0.26 * motionScale;
        headTiltZ = halfBeatSin * 0.16 * motionScale;
        earAngle = 0.16 + kick * 0.28 * motionScale;
        lPodX = -0.76;
        lPodY = 1.25 + Math.max(0, halfBeatSin) * 0.34 * motionScale;
        lPodZ = 0.22;
        rPodX = 0.76;
        rPodY = 1.25 + Math.max(0, -halfBeatSin) * 0.34 * motionScale;
        rPodZ = 0.22;
        break;

      case 'euphoria': {
        // Joyous 360-degree hovering astro-flip + soaring stretch + party hands!
        lumi.flipPhase = (lumi.flipPhase + dt * 1.45 * motionScale) % 1;
        const arc = Math.sin(lumi.flipPhase * Math.PI);
        hoverY = 0.62 + arc * 0.68 * motionScale;
        squashY = 1 + arc * 0.24 * motionScale;
        bodyRotX = -lumi.flipPhase * Math.PI * 2 * motionScale;
        bodyRotY = lumi.flipPhase * Math.PI * 2 * motionScale;
        earAngle = 0.1 + Math.sin(elapsed * 18) * 0.22 * motionScale;
        lPodX = -0.86;
        lPodY = 1.38;
        rPodX = 0.86;
        rPodY = 1.38;
        break;
      }

      case 'freeSpins':
        // High-energy 138 BPM rave conducting with alternating elevated hover-pods!
        hoverY = 0.52 + kick * 0.24 * motionScale;
        hoverX = halfBeatSin * 0.18 * motionScale;
        squashY = 1 + (kick - 0.3) * 0.22 * motionScale;
        bodyRotZ = halfBeatSin * 0.18 * motionScale;
        headTiltZ = -halfBeatSin * 0.22 * motionScale;
        earAngle = 0.2 + halfBeatSin * 0.25 * motionScale;
        lPodX = -0.78;
        lPodY = halfBeatSin > 0 ? 1.38 : 0.72;
        lPodZ = 0.28;
        rPodX = 0.78;
        rPodY = halfBeatSin > 0 ? 0.72 : 1.38;
        rPodZ = 0.28;
        break;
    }

    const s = 12;
    lumi.hoverGroup.position.y = damp(lumi.hoverGroup.position.y, hoverY, s, dt);
    lumi.hoverGroup.position.x = damp(lumi.hoverGroup.position.x, hoverX, s, dt);

    // Volume-preserving elastic squash-and-stretch
    const curSY = damp(lumi.squashGroup.scale.y, squashY, 14, dt);
    const curSXZ = 1 / Math.sqrt(Math.max(0.55, curSY));
    lumi.squashGroup.scale.set(curSXZ, curSY, curSXZ);

    if (currentMood === 'euphoria') {
      lumi.hoverGroup.rotation.x = bodyRotX;
      lumi.hoverGroup.rotation.y = bodyRotY;
    } else {
      lumi.hoverGroup.rotation.x = damp(lumi.hoverGroup.rotation.x, 0, 10, dt);
      lumi.hoverGroup.rotation.y = damp(lumi.hoverGroup.rotation.y, 0, 10, dt);
    }
    lumi.hoverGroup.rotation.z = damp(lumi.hoverGroup.rotation.z, bodyRotZ, s, dt);

    lumi.headGroup.rotation.z = damp(lumi.headGroup.rotation.z, headTiltZ, s, dt);
    lumi.headGroup.rotation.x = damp(lumi.headGroup.rotation.x, headTiltX, s, dt);

    lumi.leftEarFin.rotation.z = damp(lumi.leftEarFin.rotation.z, earAngle, 14, dt);
    lumi.rightEarFin.rotation.z = damp(lumi.rightEarFin.rotation.z, -earAngle, 14, dt);

    lumi.leftPod.position.set(
      damp(lumi.leftPod.position.x, lPodX, s + 2, dt),
      damp(lumi.leftPod.position.y, lPodY, s + 2, dt),
      damp(lumi.leftPod.position.z, lPodZ, s + 2, dt)
    );
    lumi.rightPod.position.set(
      damp(lumi.rightPod.position.x, rPodX, s + 2, dt),
      damp(lumi.rightPod.position.y, rPodY, s + 2, dt),
      damp(lumi.rightPod.position.z, rPodZ, s + 2, dt)
    );

    // Connect shimmering energy wisps between body shoulders & detached floating pods
    updateWisp(
      lumi.leftWisp,
      -0.36,
      0.62,
      0.0,
      lumi.leftPod.position.x,
      lumi.leftPod.position.y,
      lumi.leftPod.position.z
    );
    updateWisp(
      lumi.rightWisp,
      0.36,
      0.62,
      0.0,
      lumi.rightPod.position.x,
      lumi.rightPod.position.y,
      lumi.rightPod.position.z
    );
  };

  const update = (dt: number, elapsed: number, beat: BeatTick, reducedMotion: boolean) => {
    const motionScale = reducedMotion ? 0.25 : 1.0;
    const kick = Math.pow(Math.max(0, 1 - beat.phase), 2.5) * (0.65 + beat.intensity * 0.45);

    if (dj.proceduralRoot.visible) {
      updateDjAether(dt, elapsed, beat, kick, motionScale);
    } else if (dj.customModel) {
      dj.customModel.position.y = 0.4 + kick * 0.12 * motionScale;
    }

    if (lyra.proceduralRoot.visible) {
      updateLyra(dt, elapsed, beat, kick, motionScale);
    } else if (lyra.customModel) {
      lyra.customModel.position.y = 0.24 + Math.sin(elapsed * 3) * 0.08 * motionScale;
    }

    if (lumi.proceduralRoot.visible) {
      updateLumiBeat(dt, elapsed, beat, kick, motionScale);
    } else if (lumi.customModel) {
      lumi.customModel.position.y = 0.24 + kick * 0.1 * motionScale;
    }
  };

  const dispose = () => {
    dustTex.dispose();
    lyra.wingTexture.dispose();
    lumi.visorTexture.dispose();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return {
    root,
    slots,
    setMood,
    attachCustomModel,
    restoreProceduralModel,
    update,
    dispose,
  };
}
