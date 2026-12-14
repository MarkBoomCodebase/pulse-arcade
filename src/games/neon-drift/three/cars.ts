import * as THREE from 'three';
import type { CarDriveState, DriftBeatTick } from '../types';
import { DRIFT_COLORS } from './highway';

interface WheelAssembly {
  steerPivot: THREE.Group;
  spinGroup: THREE.Group;
  brakeDiscMat: THREE.MeshStandardMaterial;
  isFront: boolean;
}

interface HyperCarRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  wheels: WheelAssembly[];
  rearLeftAnchor: THREE.Object3D;
  rearRightAnchor: THREE.Object3D;
  flameOuterLeft: THREE.Mesh;
  flameOuterRight: THREE.Mesh;
  flameInnerLeft: THREE.Mesh;
  flameInnerRight: THREE.Mesh;
  flameOuterMat: THREE.MeshBasicMaterial;
  flameInnerMat: THREE.MeshBasicMaterial;
  tailBarMat: THREE.MeshStandardMaterial;
  underglowMat: THREE.MeshStandardMaterial;
}

export interface DriftTelemetry {
  heroPos: THREE.Vector3;
  rivalPos: THREE.Vector3;
  rivalVisible: number;
  heroYaw: number;
  smokeIntensity: number;
  sparkIntensity: number;
  rearTireWorldPositions: THREE.Vector3[];
  activeTireCount: number;
}

export interface DriftCarsEnsemble {
  root: THREE.Group;
  setDriveState: (state: CarDriveState) => void;
  triggerExhaustPop: () => void;
  triggerNitroBlast: () => void;
  update: (
    dt: number,
    elapsed: number,
    speedKmh: number,
    beat: DriftBeatTick,
    nitroLevel: number,
    reducedMotion: boolean
  ) => DriftTelemetry;
  dispose: () => void;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

interface CarPaletteSpec {
  paintColor: number;
  paintEmissive: number;
  trimColor: number;
  neonColor: number;
  tailColor: number;
  flameOuterColor: number;
}

function createSculptedHyperCar(spec: CarPaletteSpec): HyperCarRig {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  // Glossy metallic clearcoat paint catching PMREM RoomEnvironment reflections
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.paintColor,
    emissive: new THREE.Color(spec.paintEmissive),
    emissiveIntensity: 0.28,
    roughness: 0.16,
    metalness: 0.82,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    iridescence: 0.45,
  });
  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1220,
    roughness: 0.34,
    metalness: 0.58,
    clearcoat: 0.65,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x060b18,
    roughness: 0.06,
    metalness: 0.92,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: spec.trimColor,
    emissive: new THREE.Color(spec.trimColor),
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.9,
    clearcoat: 0.75,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: spec.neonColor,
    emissive: new THREE.Color(spec.neonColor),
    emissiveIntensity: 1.15,
    roughness: 0.16,
  });
  const tailBarMat = new THREE.MeshStandardMaterial({
    color: spec.tailColor,
    emissive: new THREE.Color(spec.tailColor),
    emissiveIntensity: 1.35,
    roughness: 0.14,
  });
  const underglowMat = new THREE.MeshStandardMaterial({
    color: spec.neonColor,
    emissive: new THREE.Color(spec.neonColor),
    emissiveIntensity: 1.25,
    roughness: 0.18,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf2f8ff,
    emissive: new THREE.Color(0xb8f4ff),
    emissiveIntensity: 1.4,
    roughness: 0.12,
  });
  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x7b8fb5,
    roughness: 0.22,
    metalness: 0.96,
    iridescence: 0.85,
  });

  // 1. Sculpted Aerodynamic Lower Wedge Body (Beveled ExtrudeGeometry profile along Z-Y)
  // Shape coords: x = Z (-2.15 front nose -> +2.10 rear tail), y = height
  const bodyProfile = new THREE.Shape();
  bodyProfile.moveTo(-2.12, 0.24);
  bodyProfile.lineTo(-1.95, 0.48);
  bodyProfile.quadraticCurveTo(-1.32, 0.66, -0.78, 0.7);
  bodyProfile.lineTo(1.22, 0.76);
  bodyProfile.quadraticCurveTo(1.88, 0.75, 2.08, 0.64);
  bodyProfile.lineTo(2.04, 0.32);
  bodyProfile.lineTo(1.72, 0.24);
  bodyProfile.lineTo(-1.82, 0.22);
  bodyProfile.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyProfile, {
    depth: 1.62,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 4,
  });
  bodyGeo.translate(0, 0, -0.81);
  // Rotate so shape X aligns with car -Z/+Z (front nose at -Z, rear tail at +Z)
  bodyGeo.rotateY(-Math.PI / 2);
  const mainBody = new THREE.Mesh(bodyGeo, paintMat);
  chassisGroup.add(mainBody);

  // 2. Sculpted Sloped Tinted Glass Fastback Canopy
  const canopyProfile = new THREE.Shape();
  canopyProfile.moveTo(-0.88, 0.68);
  canopyProfile.quadraticCurveTo(-0.34, 1.12, 0.12, 1.14);
  canopyProfile.quadraticCurveTo(0.88, 1.13, 1.48, 0.72);
  canopyProfile.closePath();

  const canopyGeo = new THREE.ExtrudeGeometry(canopyProfile, {
    depth: 1.14,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.06,
    bevelSegments: 4,
  });
  canopyGeo.translate(0, 0, -0.57);
  canopyGeo.rotateY(-Math.PI / 2);
  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  chassisGroup.add(canopy);

  // Sleek roofline accent spine + racing center stripe
  const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 1.85), trimMat);
  roofStripe.position.set(0, 0.78, -0.95);
  chassisGroup.add(roofStripe);

  const rearLouver = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.04, 0.68), carbonMat);
  rearLouver.position.set(0, 0.94, 0.96);
  rearLouver.rotation.x = 0.28;
  chassisGroup.add(rearLouver);

  // 3. Wide-Body Blistered Fender Flares + Side Skirts + Front Splitter + Rear Diffuser
  const flareGeo = new THREE.CapsuleGeometry(0.24, 0.52, 6, 12);
  flareGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const frontFlare = new THREE.Mesh(flareGeo, paintMat);
    frontFlare.scale.set(0.62, 0.92, 1.18);
    frontFlare.position.set(side * 0.9, 0.48, -1.28);
    chassisGroup.add(frontFlare);

    const rearFlare = new THREE.Mesh(flareGeo, paintMat);
    rearFlare.scale.set(0.76, 1.02, 1.28);
    rearFlare.position.set(side * 0.95, 0.54, 1.25);
    chassisGroup.add(rearFlare);

    // Carbon side aero skirt + glowing neon underglow rail
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 2.2), carbonMat);
    skirt.position.set(side * 0.95, 0.22, 0);
    chassisGroup.add(skirt);

    const underRail = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 2.0, 4, 8), underglowMat);
    underRail.rotation.x = Math.PI / 2;
    underRail.position.set(side * 0.88, 0.16, 0);
    chassisGroup.add(underRail);
  }

  // Front aggressive carbon aero splitter + neon lip
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.06, 0.44), carbonMat);
  splitter.position.set(0, 0.19, -2.06);
  chassisGroup.add(splitter);

  const frontUnderglow = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 1.65, 4, 8), underglowMat);
  frontUnderglow.rotation.z = Math.PI / 2;
  frontUnderglow.position.set(0, 0.16, -2.02);
  chassisGroup.add(frontUnderglow);

  // Rear aggressive diffuser & vertical aero fins
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.24, 0.36), carbonMat);
  diffuser.position.set(0, 0.27, 2.02);
  chassisGroup.add(diffuser);

  const finGeo = new THREE.BoxGeometry(0.04, 0.22, 0.32);
  for (let f = -2; f <= 2; f++) {
    const fin = new THREE.Mesh(finGeo, trimMat);
    fin.position.set(f * 0.32, 0.24, 2.08);
    chassisGroup.add(fin);
  }

  // 4. Aggressive Multi-Element Carbon GT Rear Wing + Sculpted Endplates
  const wingGroup = new THREE.Group();
  wingGroup.position.set(0, 0.8, 1.88);
  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.46, 0.24), carbonMat);
    pylon.position.set(side * 0.56, 0.2, 0.04);
    pylon.rotation.x = 0.22;
    wingGroup.add(pylon);

    // Angled endplate fin with trim edge
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.52), trimMat);
    endplate.position.set(side * 1.02, 0.42, 0.1);
    endplate.rotation.x = -0.14;
    wingGroup.add(endplate);
  }
  const mainWingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.055, 0.34), carbonMat);
  mainWingBlade.position.set(0, 0.44, 0.12);
  mainWingBlade.rotation.x = 0.14;
  wingGroup.add(mainWingBlade);

  const upperWingFlap = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.036, 0.14), neonMat);
  upperWingFlap.position.set(0, 0.51, 0.24);
  upperWingFlap.rotation.x = 0.28;
  wingGroup.add(upperWingFlap);
  chassisGroup.add(wingGroup);

  // 5. Razor-Sharp Front LED Light-Blades + Full-Width Cyberpunk Neon Tail-Bar
  for (const side of [-1, 1]) {
    const headBlade = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.065, 0.12), headlightMat);
    headBlade.position.set(side * 0.58, 0.46, -2.06);
    headBlade.rotation.y = -side * 0.22;
    headBlade.rotation.z = side * 0.12;
    chassisGroup.add(headBlade);

    // Subtle glowing accent intake fang below headlight
    const fang = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.1), neonMat);
    fang.position.set(side * 0.62, 0.32, -2.08);
    fang.rotation.y = -side * 0.22;
    chassisGroup.add(fang);
  }

  // Full-width cyberpunk glowing tail-bar across entire rear fascia
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.088, 0.08), tailBarMat);
  tailBar.position.set(0, 0.62, 2.13);
  chassisGroup.add(tailBar);

  for (const side of [-1, 1]) {
    const tailWing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.09), tailBarMat);
    tailWing.position.set(side * 0.68, 0.52, 2.12);
    chassisGroup.add(tailWing);
  }

  // 6. Twin Angled Titanium Exhausts + Animated Layered Nitro Afterburner Flame Cones
  const pipeGeo = new THREE.CylinderGeometry(0.082, 0.095, 0.34, 14);
  pipeGeo.rotateX(Math.PI / 2);

  const flameOuterGeo = new THREE.ConeGeometry(0.12, 1.35, 14, 1, true);
  flameOuterGeo.rotateX(Math.PI / 2);
  flameOuterGeo.translate(0, 0, 0.68);

  const flameInnerGeo = new THREE.ConeGeometry(0.068, 0.92, 12, 1, true);
  flameInnerGeo.rotateX(Math.PI / 2);
  flameInnerGeo.translate(0, 0, 0.46);

  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: spec.flameOuterColor,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: 0xe8fbff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });

  const buildExhaust = (xPos: number) => {
    const pipe = new THREE.Mesh(pipeGeo, titaniumMat);
    pipe.position.set(xPos, 0.29, 2.14);
    chassisGroup.add(pipe);

    const flameOuter = new THREE.Mesh(flameOuterGeo, flameOuterMat);
    flameOuter.position.set(xPos, 0.29, 2.26);
    chassisGroup.add(flameOuter);

    const flameInner = new THREE.Mesh(flameInnerGeo, flameInnerMat);
    flameInner.position.set(xPos, 0.29, 2.26);
    chassisGroup.add(flameInner);

    return { flameOuter, flameInner };
  };

  const leftEx = buildExhaust(-0.48);
  const rightEx = buildExhaust(0.48);

  // 7. Four Spinning Deep-Dish Forged Alloy Wheels + Glowing Rim Lips + Hot Brake Rotors
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x10131c,
    roughness: 0.78,
    metalness: 0.15,
  });
  const alloyMat = new THREE.MeshPhysicalMaterial({
    color: 0xaab8d4,
    roughness: 0.2,
    metalness: 0.94,
    clearcoat: 0.8,
  });

  const tireGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.34, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const rimLipGeo = new THREE.TorusGeometry(0.28, 0.028, 8, 24);
  rimLipGeo.rotateY(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.06, 0.5, 0.055);
  const rotorGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.05, 18);
  rotorGeo.rotateZ(Math.PI / 2);

  const wheels: WheelAssembly[] = [];
  const wheelCoords: Array<{ x: number; z: number; isFront: boolean }> = [
    { x: -0.94, z: -1.28, isFront: true },
    { x: 0.94, z: -1.28, isFront: true },
    { x: -0.98, z: 1.25, isFront: false },
    { x: 0.98, z: 1.25, isFront: false },
  ];

  for (const wc of wheelCoords) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wc.x, 0.38, wc.z);
    root.add(steerPivot);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    spinGroup.add(tire);

    const outSign = Math.sign(wc.x);
    const lip = new THREE.Mesh(rimLipGeo, neonMat);
    lip.position.x = outSign * 0.16;
    spinGroup.add(lip);

    // 5 sculpted alloy spokes clearly visible while spinning
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, alloyMat);
      spoke.position.x = outSign * 0.11;
      spoke.rotation.x = (s / 5) * Math.PI;
      spinGroup.add(spoke);
    }

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 12), trimMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.x = outSign * 0.06;
    spinGroup.add(hub);

    // Glowing red-hot racing brake disc rotor inside wheel barrel
    const brakeDiscMat = new THREE.MeshStandardMaterial({
      color: 0x3b1c1c,
      emissive: new THREE.Color(DRIFT_COLORS.turboOrange),
      emissiveIntensity: 0.22,
      roughness: 0.35,
      metalness: 0.85,
    });
    const rotor = new THREE.Mesh(rotorGeo, brakeDiscMat);
    rotor.position.x = outSign * 0.04;
    steerPivot.add(rotor);

    wheels.push({ steerPivot, spinGroup, brakeDiscMat, isFront: wc.isFront });
  }

  // World-space emitter anchors sitting right at rear tire road contact patches
  const rearLeftAnchor = new THREE.Object3D();
  rearLeftAnchor.position.set(-0.98, 0.08, 1.38);
  root.add(rearLeftAnchor);

  const rearRightAnchor = new THREE.Object3D();
  rearRightAnchor.position.set(0.98, 0.08, 1.38);
  root.add(rearRightAnchor);

  return {
    root,
    chassisGroup,
    wheels,
    rearLeftAnchor,
    rearRightAnchor,
    flameOuterLeft: leftEx.flameOuter,
    flameOuterRight: rightEx.flameOuter,
    flameInnerLeft: leftEx.flameInner,
    flameInnerRight: rightEx.flameInner,
    flameOuterMat,
    flameInnerMat,
    tailBarMat,
    underglowMat,
  };
}

// ============================================================================
// Master Tandem Hyper-Drift Ensemble (APEX-ZERO + PHANTOM-GT + Slipstream Ribbons)
// ============================================================================

export function createDriftCarsEnsemble(): DriftCarsEnsemble {
  const root = new THREE.Group();

  // APEX-ZERO (Hero Hyper-Drift Car: Midnight Cobalt + Molten Gold + Cyan Neon)
  const hero = createSculptedHyperCar({
    paintColor: 0x10275e,
    paintEmissive: 0x051435,
    trimColor: DRIFT_COLORS.pyroGold,
    neonColor: DRIFT_COLORS.neonCyan,
    tailColor: DRIFT_COLORS.turboOrange,
    flameOuterColor: DRIFT_COLORS.neonCyan,
  });
  root.add(hero.root);

  // PHANTOM-GT (Rival Tandem Drift Car: Obsidian Crimson + Electric Magenta/Pink Neon)
  const rival = createSculptedHyperCar({
    paintColor: 0x2e0c2a,
    paintEmissive: 0x180417,
    trimColor: DRIFT_COLORS.hyperMagenta,
    neonColor: DRIFT_COLORS.dropPink,
    tailColor: DRIFT_COLORS.dropPink,
    flameOuterColor: DRIFT_COLORS.hyperMagenta,
  });
  rival.root.position.set(2.8, 0, -9.5);
  root.add(rival.root);

  // Luminous Slipstream Wind Ribbons streaming beside the cars during tandem & nitro boost
  const ribbonMat = new THREE.MeshBasicMaterial({
    color: DRIFT_COLORS.neonCyan,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const ribbonGeo = new THREE.PlaneGeometry(0.14, 5.2, 1, 10);
  ribbonGeo.rotateX(-Math.PI / 2);
  const leftSlipRibbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  const rightSlipRibbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  root.add(leftSlipRibbon, rightSlipRibbon);

  let driveState: CarDriveState = 'cruise';
  let exhaustPopBoost = 0;
  let nitroBlastBoost = 0;
  let donutAngle = 0;

  // Persistent telemetry buffers (zero per-frame allocations)
  const heroPos = new THREE.Vector3();
  const rivalPos = new THREE.Vector3();
  const tireWorldPositions = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  const cFlameCyan = new THREE.Color(DRIFT_COLORS.neonCyan);
  const cFlameOrange = new THREE.Color(DRIFT_COLORS.turboOrange);
  const cFlameMagenta = new THREE.Color(DRIFT_COLORS.hyperMagenta);

  const setDriveState = (state: CarDriveState) => {
    if (state !== driveState) {
      driveState = state;
      if (state === 'launch') {
        exhaustPopBoost = Math.max(exhaustPopBoost, 1.0);
      } else if (state === 'apexDonut') {
        donutAngle = 0;
        nitroBlastBoost = Math.max(nitroBlastBoost, 1.2);
      } else if (state === 'turboWin' || state === 'hyperTunnel') {
        nitroBlastBoost = Math.max(nitroBlastBoost, 0.9);
      }
    }
  };

  const triggerExhaustPop = () => {
    exhaustPopBoost = Math.min(1.5, Math.max(exhaustPopBoost, 1.15));
  };

  const triggerNitroBlast = () => {
    nitroBlastBoost = Math.min(1.8, Math.max(nitroBlastBoost, 1.45));
  };

  const updateCarDetails = (
    car: HyperCarRig,
    dt: number,
    elapsed: number,
    wheelSpinRadPerSec: number,
    steerAngle: number,
    flamePower: number,
    brakeHeat: number,
    isRival: boolean
  ) => {
    for (let i = 0; i < car.wheels.length; i++) {
      const w = car.wheels[i];
      w.spinGroup.rotation.x -= wheelSpinRadPerSec * dt;
      if (w.isFront) {
        w.steerPivot.rotation.y = damp(w.steerPivot.rotation.y, steerAngle, 14, dt);
      }
      w.brakeDiscMat.emissiveIntensity = damp(w.brakeDiscMat.emissiveIntensity, 0.2 + brakeHeat * 1.15, 10, dt);
    }

    // Flickering multi-layer nitro afterburner flame cones
    const flicker = 0.78 + 0.42 * Math.sin(elapsed * 52 + (isRival ? 2.1 : 0));
    const lenScale = Math.max(0.01, flamePower * flicker);
    const widthScale = 0.72 + Math.min(0.65, flamePower * 0.45);
    const showFlames = flamePower > 0.08;

    car.flameOuterLeft.visible = showFlames;
    car.flameOuterRight.visible = showFlames;
    car.flameInnerLeft.visible = showFlames;
    car.flameInnerRight.visible = showFlames;

    if (showFlames) {
      car.flameOuterLeft.scale.set(widthScale, widthScale, lenScale);
      car.flameOuterRight.scale.set(widthScale, widthScale, lenScale * (0.9 + 0.2 * Math.cos(elapsed * 47)));
      car.flameInnerLeft.scale.set(widthScale * 0.85, widthScale * 0.85, lenScale * 0.88);
      car.flameInnerRight.scale.set(widthScale * 0.85, widthScale * 0.85, lenScale * 0.84);
      car.flameOuterMat.opacity = Math.min(0.92, 0.42 + flamePower * 0.48);
      car.flameInnerMat.opacity = Math.min(0.95, 0.5 + flamePower * 0.45);
      // Shift from anti-lag molten orange-gold to blazing electric cyan NOS jet!
      const isPop = exhaustPopBoost > 0.25 && nitroBlastBoost < 0.3;
      car.flameOuterMat.color.copy(isPop ? cFlameOrange : isRival ? cFlameMagenta : cFlameCyan);
    }

    car.tailBarMat.emissiveIntensity = 1.15 + brakeHeat * 0.65;
  };

  const update = (
    dt: number,
    elapsed: number,
    speedKmh: number,
    beat: DriftBeatTick,
    nitroLevel: number,
    reducedMotion: boolean
  ): DriftTelemetry => {
    const motionScale = reducedMotion ? 0.25 : 1.0;
    exhaustPopBoost = Math.max(0, exhaustPopBoost - dt * 3.4);
    nitroBlastBoost = Math.max(0, nitroBlastBoost - dt * 1.15);

    const kick = Math.pow(Math.max(0, 1 - beat.phase), 2.8);
    const wheelSpin = (speedKmh / 3.6) / 0.38 * motionScale;

    let hX = 0;
    let hZ = 0;
    let hYaw = 0;
    let hPitch = 0;
    let hRoll = 0;

    let rX = 2.85;
    let rZ = -8.5;
    let rYaw = 0;
    let rPitch = 0;
    let rRoll = 0;
    let rivalVisibleTarget = 0.35;

    let smokeIntensity = 0;
    let sparkIntensity = 0;
    let brakeHeat = 0.15;
    let baseFlame = 0.2 + nitroLevel * 0.4;
    let slipRibbonOpacity = 0;

    switch (driveState) {
      case 'cruise': {
        // Sleek midnight expressway weaving
        const weave = Math.sin(elapsed * 0.95) * 1.05 * motionScale;
        hX = weave;
        hZ = Math.sin(elapsed * 1.4) * 0.25 * motionScale;
        hYaw = -Math.cos(elapsed * 0.95) * 0.14 * motionScale;
        hRoll = Math.cos(elapsed * 0.95) * 0.04 * motionScale;
        hPitch = kick * 0.015 * motionScale;

        // Rival cruises subtly ahead-right in midnight distance
        rX = 2.65 + Math.sin(elapsed * 0.7) * 0.55;
        rZ = -8.8 + Math.cos(elapsed * 0.6) * 0.8;
        rYaw = -Math.cos(elapsed * 0.7) * 0.08;
        rivalVisibleTarget = 0.55;
        baseFlame = 0.24 + kick * 0.22;
        break;
      }

      case 'launch': {
        // Heavy torque rear-squat launch + fiery exhaust pop!
        hX = Math.sin(elapsed * 2.2) * 0.35 * motionScale;
        hZ = -0.65;
        hYaw = Math.sin(elapsed * 6.5) * 0.12 * motionScale;
        hPitch = -0.075 * motionScale;
        smokeIntensity = 0.72;
        sparkIntensity = 0.45;
        baseFlame = 1.15;
        rX = 2.55;
        rZ = -5.4;
        rivalVisibleTarget = 0.75;
        break;
      }

      case 'driftCombo': {
        // Aggressive sideways drift yaw (±34 deg) oscillating across wet midnight lanes!
        const driftSwing = Math.sin(elapsed * 2.15);
        hX = driftSwing * 1.95 * motionScale;
        hZ = -0.15;
        hYaw = (driftSwing >= 0 ? 1 : -1) * (0.48 + Math.abs(driftSwing) * 0.18) * motionScale;
        hRoll = -Math.sign(hYaw) * 0.095 * motionScale;
        hPitch = -0.035;
        brakeHeat = 0.85;
        smokeIntensity = 1.0;
        sparkIntensity = 0.92;
        baseFlame = 0.95 + kick * 0.45;

        // PHANTOM-GT chases closely in tandem drift behind-right
        rX = hX + 2.35;
        rZ = -2.2 + Math.cos(elapsed * 2.15) * 0.45;
        rYaw = hYaw * 0.92;
        rRoll = hRoll;
        rivalVisibleTarget = 1.0;
        slipRibbonOpacity = 0.35;
        break;
      }

      case 'tandemTease': {
        // PHANTOM-GT pulls directly door-to-door alongside APEX-ZERO!
        const sway = Math.sin(elapsed * 2.6) * 0.45 * motionScale;
        hX = -1.25 + sway;
        hZ = 0.0;
        hYaw = (0.34 + Math.sin(elapsed * 4.2) * 0.08) * motionScale;
        hRoll = -0.07 * motionScale;

        rX = 1.25 + sway;
        rZ = -0.15 + Math.sin(elapsed * 3.8) * 0.25;
        rYaw = hYaw;
        rRoll = hRoll;
        rivalVisibleTarget = 1.0;

        brakeHeat = 0.7;
        smokeIntensity = 0.82;
        sparkIntensity = 0.65;
        baseFlame = 0.88 + kick * 0.4;
        slipRibbonOpacity = 0.72;
        break;
      }

      case 'turboWin': {
        // Dramatic wide dual-car tandem drift sweep + roaring NOS!
        const sweep = Math.sin(elapsed * 1.9);
        hX = -1.1 + sweep * 1.35 * motionScale;
        hZ = -0.25;
        hYaw = (0.58 * (sweep >= 0 ? 1 : -1)) * motionScale;
        hRoll = -Math.sign(hYaw) * 0.1 * motionScale;
        hPitch = -0.055;

        rX = hX + 2.45;
        rZ = -0.65;
        rYaw = hYaw * 0.96;
        rRoll = hRoll;
        rPitch = -0.055;
        rivalVisibleTarget = 1.0;

        brakeHeat = 1.0;
        smokeIntensity = 1.15;
        sparkIntensity = 1.25;
        baseFlame = 1.4 + kick * 0.45;
        slipRibbonOpacity = 0.65;
        break;
      }

      case 'apexDonut': {
        // Full 360-degree Fantasy Tandem Drift Donut Showcase!
        donutAngle += dt * 3.4 * motionScale;
        const radius = 1.65;
        hX = Math.cos(donutAngle) * radius;
        hZ = Math.sin(donutAngle) * radius * 0.75;
        hYaw = -donutAngle + Math.PI * 0.32;
        hRoll = 0.11 * motionScale;
        hPitch = -0.05;

        const rAng = donutAngle + Math.PI;
        rX = Math.cos(rAng) * radius;
        rZ = Math.sin(rAng) * radius * 0.75;
        rYaw = -rAng + Math.PI * 0.32;
        rRoll = 0.11 * motionScale;
        rPitch = -0.05;
        rivalVisibleTarget = 1.0;

        brakeHeat = 1.0;
        smokeIntensity = 1.45;
        sparkIntensity = 1.5;
        baseFlame = 1.55 + kick * 0.5;
        slipRibbonOpacity = 0.5;
        break;
      }

      case 'hyperTunnel': {
        // Blazing 360+ KM/H hyper-velocity weave with sustained NOS plasma jets!
        const weave = Math.sin(elapsed * 2.8) * 1.45 * motionScale;
        hX = weave - 0.55;
        hZ = -0.5;
        hYaw = -Math.cos(elapsed * 2.8) * 0.3 * motionScale;
        hRoll = Math.cos(elapsed * 2.8) * 0.08 * motionScale;
        hPitch = -0.065;

        rX = -weave * 0.75 + 1.55;
        rZ = -1.6 + Math.sin(elapsed * 3.1) * 0.5;
        rYaw = Math.cos(elapsed * 2.8) * 0.24 * motionScale;
        rRoll = -hRoll;
        rPitch = -0.065;
        rivalVisibleTarget = 1.0;

        brakeHeat = 0.45;
        smokeIntensity = 0.65;
        sparkIntensity = 0.85;
        baseFlame = 1.45 + kick * 0.4;
        slipRibbonOpacity = 0.85;
        break;
      }
    }

    const l = 7.5;
    hero.root.position.x = damp(hero.root.position.x, hX, l, dt);
    hero.root.position.z = damp(hero.root.position.z, hZ, l, dt);
    if (driveState === 'apexDonut') {
      hero.root.rotation.y = hYaw;
    } else {
      hero.root.rotation.y = damp(hero.root.rotation.y, hYaw, l + 1, dt);
    }

    // Suspension bounce + roll/pitch
    const suspBounce = Math.sin(elapsed * 18) * 0.012 * motionScale + kick * 0.025 * motionScale;
    hero.chassisGroup.position.y = suspBounce;
    hero.chassisGroup.rotation.x = damp(hero.chassisGroup.rotation.x, hPitch, 10, dt);
    hero.chassisGroup.rotation.z = damp(hero.chassisGroup.rotation.z, hRoll, 10, dt);

    rival.root.position.x = damp(rival.root.position.x, rX, l - 1, dt);
    rival.root.position.z = damp(rival.root.position.z, rZ, l - 1, dt);
    if (driveState === 'apexDonut') {
      rival.root.rotation.y = rYaw;
    } else {
      rival.root.rotation.y = damp(rival.root.rotation.y, rYaw, l, dt);
    }
    rival.chassisGroup.position.y = Math.cos(elapsed * 17) * 0.012 * motionScale + kick * 0.022 * motionScale;
    rival.chassisGroup.rotation.x = damp(rival.chassisGroup.rotation.x, rPitch, 10, dt);
    rival.chassisGroup.rotation.z = damp(rival.chassisGroup.rotation.z, rRoll, 10, dt);

    // Authentic counter-steer on front wheels (steers opposite to sideways yaw!)
    const heroSteer = THREE.MathUtils.clamp(-hero.root.rotation.y * 0.85, -0.58, 0.58);
    const rivalSteer = THREE.MathUtils.clamp(-rival.root.rotation.y * 0.85, -0.58, 0.58);

    const totalFlame = Math.min(2.1, baseFlame + exhaustPopBoost * 1.1 + nitroBlastBoost * 1.2);
    updateCarDetails(hero, dt, elapsed, wheelSpin, heroSteer, totalFlame, brakeHeat, false);
    updateCarDetails(rival, dt, elapsed, wheelSpin, rivalSteer, totalFlame * 0.9, brakeHeat * 0.85, true);

    // Slipstream wind ribbons hugging flanks of APEX-ZERO
    ribbonMat.opacity = damp(ribbonMat.opacity, slipRibbonOpacity * (0.75 + kick * 0.25), 8, dt);
    leftSlipRibbon.position.set(hero.root.position.x - 1.25, 0.65, hero.root.position.z + 1.4);
    rightSlipRibbon.position.set(hero.root.position.x + 1.25, 0.65, hero.root.position.z + 1.4);

    // Update live world-space rear-tire anchors for particle smoke & sparks
    hero.root.updateMatrixWorld(true);
    rival.root.updateMatrixWorld(true);

    hero.rearLeftAnchor.getWorldPosition(tireWorldPositions[0]);
    hero.rearRightAnchor.getWorldPosition(tireWorldPositions[1]);
    rival.rearLeftAnchor.getWorldPosition(tireWorldPositions[2]);
    rival.rearRightAnchor.getWorldPosition(tireWorldPositions[3]);

    heroPos.copy(hero.root.position);
    rivalPos.copy(rival.root.position);

    return {
      heroPos,
      rivalPos,
      rivalVisible: rivalVisibleTarget,
      heroYaw: hero.root.rotation.y,
      smokeIntensity: Math.min(1.6, smokeIntensity + exhaustPopBoost * 0.35),
      sparkIntensity: Math.min(1.6, sparkIntensity + nitroBlastBoost * 0.45),
      rearTireWorldPositions: tireWorldPositions,
      activeTireCount: rivalVisibleTarget > 0.7 ? 4 : 2,
    };
  };

  const dispose = () => {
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

  return {
    root,
    setDriveState,
    triggerExhaustPop,
    triggerNitroBlast,
    update,
    dispose,
  };
}
