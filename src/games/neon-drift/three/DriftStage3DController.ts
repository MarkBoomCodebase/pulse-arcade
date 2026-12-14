import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type {
  CarDriveState,
  DriftBeatTick,
  DriftWinTier,
  HighwayMode,
} from '../types';
import {
  createDriftCarsEnsemble,
  type DriftCarsEnsemble,
  type DriftTelemetry,
} from './cars';
import {
  createHighwayRig,
  DRIFT_COLORS,
  type DriftStageVariant,
  type HighwayRig,
} from './highway';
import {
  createDriftParticleSystems,
  type DriftParticleSystems,
} from './driftParticles';

export interface DriftStage3DOptions {
  variant?: DriftStageVariant;
  initialMode?: HighwayMode;
  initialDriveState?: CarDriveState;
  maxPixelRatio?: number;
  reducedMotion?: boolean;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export class DriftStage3DController {
  private readonly container: HTMLElement;
  private readonly variant: DriftStageVariant;
  private readonly maxPixelRatio: number;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private highway: HighwayRig | null = null;
  private cars: DriftCarsEnsemble | null = null;
  private particles: DriftParticleSystems | null = null;

  private webglAvailable = false;
  private disposed = false;
  private paused = false;
  private contextLost = false;
  private reducedMotion = false;
  private explicitReducedMotion: boolean | undefined;

  private highwayMode: HighwayMode;
  private driveState: CarDriveState;
  private targetSpeedKmh = 148;
  private currentSpeedKmh = 148;
  private nitroLevel = 0;
  private bloomPulseBoost = 0;
  private nitroFovBoost = 0;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsed = 0;

  private lastExternalBeatTime = -10;
  private latestBeat: DriftBeatTick = {
    beatIndex: 0,
    barIndex: 0,
    bpm: 134,
    phase: 0,
    intensity: 0.75,
    isDownbeat: true,
  };
  private internalBeatAccum = 0;

  // Dynamic Racing Chase Camera state
  private camPosCurrent = new THREE.Vector3(1.15, 2.35, 6.2);
  private camLookCurrent = new THREE.Vector3(0, 0.85, -1.8);
  private camRollCurrent = 0;
  private camFovCurrent = 45;
  private camShakeTrauma = 0;
  private viewportAspect = 1.8;
  private lastHeroPos = new THREE.Vector3();

  private resizeObserver: ResizeObserver | null = null;
  private mediaQueryList: MediaQueryList | null = null;

  private readonly onWindowResize = () => this.resize();
  private readonly onVisibilityChange = () => {
    if (document.hidden) this.lastTimestamp = 0;
  };
  private readonly onMediaMotionChange = (e: MediaQueryListEvent) => {
    if (this.explicitReducedMotion === undefined) {
      this.reducedMotion = e.matches;
    }
  };
  private readonly onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };
  private readonly onContextRestored = () => {
    this.contextLost = false;
    this.lastTimestamp = 0;
  };

  constructor(container: HTMLElement, options: DriftStage3DOptions = {}) {
    this.container = container;
    this.variant = options.variant ?? 'cabinet';
    this.highwayMode = options.initialMode ?? 'midnight';
    this.driveState = options.initialDriveState ?? 'cruise';
    this.maxPixelRatio = Math.min(2, Math.max(1, options.maxPixelRatio ?? 2));
    this.explicitReducedMotion = options.reducedMotion;

    if (options.reducedMotion !== undefined) {
      this.reducedMotion = options.reducedMotion;
    } else if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.mediaQueryList = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = this.mediaQueryList.matches;
      if (typeof this.mediaQueryList.addEventListener === 'function') {
        this.mediaQueryList.addEventListener('change', this.onMediaMotionChange);
      }
    }

    this.initRendererAndScene();
    if (this.webglAvailable) {
      this.setupObservers();
      this.resize();
      // Render frame 0 immediately so screenshots and initial mounts are never blank
      this.stepSimulation(0.016);
      this.renderFrame();
      this.startLoop();
    }
  }

  private initRendererAndScene(): void {
    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        stencil: false,
      });
      const dpr = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio);
      renderer.setPixelRatio(dpr);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.98;
      renderer.setClearColor(DRIFT_COLORS.nightGround, 1);

      const canvas = renderer.domElement;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.addEventListener('webglcontextlost', this.onContextLost, false);
      canvas.addEventListener('webglcontextrestored', this.onContextRestored, false);
      this.container.appendChild(canvas);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(DRIFT_COLORS.nightGround);
      scene.fog = new THREE.FogExp2(DRIFT_COLORS.nightGround, 0.014);

      // Physical Clearcoat Reflections via PMREMGenerator + RoomEnvironment (calibrated at 0.28)
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        const envRT = pmrem.fromScene(roomEnv, 0.04);
        scene.environment = envRT.texture;
        scene.environmentIntensity = 0.28;
        this.envRenderTarget = envRT;
        roomEnv.dispose();
        pmrem.dispose();
      } catch {
        // Proceed smoothly without PMREM environment on constrained WebGL contexts
      }

      const initFov = this.variant === 'backdrop' ? 54 : 45;
      this.camFovCurrent = initFov;
      const camera = new THREE.PerspectiveCamera(initFov, 16 / 9, 0.1, 160);

      const highway = createHighwayRig(this.variant);
      highway.setModeImmediate(this.highwayMode);
      scene.add(highway.root);

      // Strictly mount drifting hypercars in 'cabinet' — keep desktop 'backdrop' unobstructed!
      let cars: DriftCarsEnsemble | null = null;
      if (this.variant === 'cabinet') {
        cars = createDriftCarsEnsemble();
        cars.setDriveState(this.driveState);
        scene.add(cars.root);
      }

      const particles = createDriftParticleSystems(this.variant, {
        onFireworkDetonation: (strength, color) => {
          highway.pulseSkyFlash(Math.min(0.14, strength * 0.14), color);
          this.bloomPulseBoost = Math.min(0.12, Math.max(this.bloomPulseBoost, strength * 0.08));
        },
      });
      scene.add(particles.root);

      // HDR Selective Bloom Pipeline (HalfFloatType RT, threshold 0.90, strength 0.30..0.48)
      try {
        const initW = Math.max(1, this.container.clientWidth || 360);
        const initH = Math.max(1, this.container.clientHeight || 200);
        let composer: EffectComposer;
        try {
          const hdrTarget = new THREE.WebGLRenderTarget(initW, initH, {
            type: THREE.HalfFloatType,
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
          });
          composer = new EffectComposer(renderer, hdrTarget);
        } catch {
          composer = new EffectComposer(renderer);
        }
        composer.setPixelRatio(dpr);
        composer.setSize(initW, initH);

        composer.addPass(new RenderPass(scene, camera));
        const bloomPass = new UnrealBloomPass(
          new THREE.Vector2(initW, initH),
          0.3,
          0.3,
          0.9
        );
        composer.addPass(bloomPass);
        composer.addPass(new OutputPass());

        this.composer = composer;
        this.bloomPass = bloomPass;
      } catch {
        this.composer = null;
        this.bloomPass = null;
      }

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.highway = highway;
      this.cars = cars;
      this.particles = particles;
      this.webglAvailable = true;

      if (this.variant === 'backdrop') {
        this.camPosCurrent.set(0, 3.6, 8.8);
        this.camLookCurrent.set(0, 1.8, -28);
      } else {
        this.camPosCurrent.set(1.35, 2.35, 6.2);
        this.camLookCurrent.set(0, 0.85, -2.0);
      }
      camera.position.copy(this.camPosCurrent);
      camera.lookAt(this.camLookCurrent);
    } catch {
      this.webglAvailable = false;
      this.container.style.background =
        'radial-gradient(ellipse at 50% 30%, rgba(0,240,255,0.2), rgba(10,14,26,0.95) 55%, #05070E 100%)';
    }
  }

  private setupObservers(): void {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('resize', this.onWindowResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  public isWebGLAvailable(): boolean {
    return this.webglAvailable;
  }

  public setDriveState(state: CarDriveState): void {
    this.driveState = state;
    this.cars?.setDriveState(state);

    if (state === 'launch') {
      this.targetSpeedKmh = Math.max(this.targetSpeedKmh, 220);
      this.highway?.flashBoost(0.5);
    } else if (state === 'driftCombo') {
      this.targetSpeedKmh = Math.max(this.targetSpeedKmh, 248);
      this.particles?.triggerDriftSparks(1.1);
    } else if (state === 'tandemTease') {
      this.targetSpeedKmh = Math.max(this.targetSpeedKmh, 265);
    } else if (state === 'turboWin') {
      this.targetSpeedKmh = Math.max(this.targetSpeedKmh, 305);
      this.nitroFovBoost = Math.max(this.nitroFovBoost, 6.0);
      this.bloomPulseBoost = Math.max(this.bloomPulseBoost, 0.1);
    } else if (state === 'apexDonut') {
      this.targetSpeedKmh = 340;
      this.nitroFovBoost = Math.max(this.nitroFovBoost, 8.5);
      this.bloomPulseBoost = Math.max(this.bloomPulseBoost, 0.14);
    } else if (state === 'hyperTunnel') {
      this.targetSpeedKmh = 368;
      this.nitroFovBoost = Math.max(this.nitroFovBoost, 9.5);
    } else {
      this.targetSpeedKmh = this.highwayMode === 'hypertunnel' ? 320 : 148;
    }
  }

  public setHighwayMode(mode: HighwayMode): void {
    if (this.highwayMode !== mode) {
      this.highwayMode = mode;
      this.highway?.flashBoost(0.95);
      if (mode === 'hypertunnel') {
        this.targetSpeedKmh = Math.max(this.targetSpeedKmh, 345);
        this.nitroFovBoost = Math.max(this.nitroFovBoost, 8.0);
        this.particles?.triggerFireworkSalvo(5);
      } else if (this.driveState === 'cruise') {
        this.targetSpeedKmh = 148;
      }
    }
  }

  public setSpeedKmh(kmh: number): void {
    this.targetSpeedKmh = THREE.MathUtils.clamp(kmh, 80, 420);
  }

  public setNitroLevel(level: number): void {
    this.nitroLevel = THREE.MathUtils.clamp(level, 0, 1);
  }

  public onBeat(tick: DriftBeatTick): void {
    this.latestBeat = {
      beatIndex: tick.beatIndex,
      barIndex: tick.barIndex,
      bpm: tick.bpm,
      phase: tick.phase,
      intensity: tick.intensity,
      isDownbeat: tick.isDownbeat,
    };
    this.lastExternalBeatTime = this.elapsed;
  }

  public triggerExhaustPop(): void {
    if (!this.webglAvailable) return;
    this.cars?.triggerExhaustPop();
    this.particles?.triggerDriftSparks(0.75);
    this.highway?.flashBoost(0.45);
    this.triggerShake(0.22);
  }

  public triggerDriftSparks(intensity = 1.0): void {
    if (!this.webglAvailable) return;
    this.particles?.triggerDriftSparks(intensity);
  }

  public triggerNitroBlast(): void {
    if (!this.webglAvailable) return;
    this.cars?.triggerNitroBlast();
    this.particles?.triggerNitroBurst(this.lastHeroPos);
    this.highway?.flashBoost(1.25);
    this.nitroFovBoost = Math.max(this.nitroFovBoost, 11.0);
    this.bloomPulseBoost = Math.max(this.bloomPulseBoost, 0.14);
    this.triggerShake(0.62);
  }

  public triggerShake(amount: number): void {
    if (this.reducedMotion) {
      this.camShakeTrauma = Math.min(0.25, Math.max(this.camShakeTrauma, amount * 0.2));
      return;
    }
    this.camShakeTrauma = Math.min(1.0, Math.max(this.camShakeTrauma, amount));
  }

  public triggerWinCelebration(tier: DriftWinTier): void {
    if (tier === 'NONE') return;
    if (tier === 'DRIFT_COMBO') {
      this.setDriveState('driftCombo');
      this.triggerExhaustPop();
      this.particles?.triggerFireworkSalvo(2);
      this.particles?.triggerCoinShower('DRIFT_COMBO');
      this.triggerShake(0.24);
    } else if (tier === 'TURBO_WIN') {
      this.setDriveState('turboWin');
      this.triggerNitroBlast();
      this.particles?.triggerFireworkSalvo(6);
      this.particles?.triggerCoinShower('TURBO_WIN');
      this.triggerShake(0.5);
    } else if (tier === 'SUPER_DRIFT') {
      this.setDriveState('turboWin');
      this.triggerNitroBlast();
      this.particles?.triggerFireworkSalvo(12);
      this.particles?.triggerCoinShower('SUPER_DRIFT');
      this.triggerShake(0.74);
    } else {
      // APEX_OVERDRIVE
      this.setDriveState('apexDonut');
      this.triggerNitroBlast();
      this.particles?.triggerFireworkSalvo(20);
      this.particles?.triggerCoinShower('APEX_OVERDRIVE');
      this.triggerShake(0.95);
    }
  }

  public triggerGrandDriftShow(): void {
    if (!this.webglAvailable) return;
    this.setDriveState('apexDonut');
    this.triggerNitroBlast();
    this.particles?.triggerFireworkSalvo(22);
    this.particles?.triggerConfetti(150);
    this.particles?.triggerCoinShower('APEX_OVERDRIVE');
    this.highway?.flashBoost(1.4);
    this.bloomPulseBoost = 0.16;
    this.triggerShake(0.85);
  }

  public resize(): void {
    if (!this.renderer || !this.camera || this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || this.container.offsetWidth || 360);
    const height = Math.max(1, this.container.clientHeight || this.container.offsetHeight || 200);
    this.viewportAspect = width / height;

    const dpr = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio);
    this.camera.aspect = this.viewportAspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);

    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
  }

  public pause(): void {
    this.paused = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resume(): void {
    if (this.disposed || !this.webglAvailable || !this.paused) return;
    this.paused = false;
    this.lastTimestamp = 0;
    this.startLoop();
  }

  private startLoop(): void {
    if (this.rafId !== null || this.disposed || this.paused) return;
    const tick = (now: number) => {
      if (this.disposed || this.paused) {
        this.rafId = null;
        return;
      }
      this.rafId = requestAnimationFrame(tick);
      if (this.contextLost) return;
      if (this.lastTimestamp === 0) {
        this.lastTimestamp = now;
        return;
      }
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      this.stepSimulation(dt);
      this.renderFrame();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private resolveCurrentBeat(dt: number): DriftBeatTick {
    const usingExternal = this.elapsed - this.lastExternalBeatTime < 0.75;
    if (usingExternal) {
      const bps = (this.latestBeat.bpm || 134) / 60;
      this.latestBeat.phase = (this.latestBeat.phase + dt * bps) % 1;
      return this.latestBeat;
    }

    const bpm = this.highwayMode === 'hypertunnel' ? 144 : 134;
    this.internalBeatAccum += dt * (bpm / 60);
    const beatIndex = Math.floor(this.internalBeatAccum);
    const phase = this.internalBeatAccum - beatIndex;
    this.latestBeat = {
      beatIndex,
      barIndex: Math.floor(beatIndex / 4),
      bpm,
      phase,
      intensity: this.highwayMode === 'hypertunnel' ? 0.94 : 0.75,
      isDownbeat: beatIndex % 4 === 0,
    };
    return this.latestBeat;
  }

  private updateCamera(dt: number, telemetry: DriftTelemetry | null): void {
    if (!this.camera) return;

    const motionScale = this.reducedMotion ? 0.2 : 1.0;
    this.nitroFovBoost = damp(this.nitroFovBoost, 0, 2.4, dt);

    const speedRatio = THREE.MathUtils.clamp((this.currentSpeedKmh - 130) / 230, 0, 1);
    const baseFov = this.variant === 'backdrop' ? 54 : 44;
    const targetFov = THREE.MathUtils.clamp(
      baseFov + speedRatio * 9.5 + this.nitroFovBoost * 0.45,
      44,
      58
    );
    if (Math.abs(targetFov - this.camFovCurrent) > 0.05) {
      this.camFovCurrent = damp(this.camFovCurrent, targetFov, 5.5, dt);
      this.camera.fov = this.camFovCurrent;
      this.camera.updateProjectionMatrix();
    }

    let tx = 0;
    let ty = 3.5;
    let tz = 8.8;
    let lx = 0;
    let ly = 1.65;
    let lz = -26;
    let targetRoll = 0;

    if (this.variant === 'backdrop') {
      tx = Math.sin(this.elapsed * 0.45) * 0.85 * motionScale;
      ty = 3.45 + Math.cos(this.elapsed * 0.7) * 0.16 * motionScale;
      tz = 8.8 - speedRatio * 1.1;
      targetRoll = -Math.cos(this.elapsed * 0.45) * 0.025 * motionScale;
    } else {
      // Dynamic low-angle racing chase camera framing APEX-ZERO & tandem PHANTOM-GT
      const hx = telemetry?.heroPos.x ?? 0;
      const hz = telemetry?.heroPos.z ?? 0;
      const hYaw = telemetry?.heroYaw ?? 0;
      const narrowPull = this.viewportAspect < 1.5 ? (1.5 - this.viewportAspect) * 2.4 : 0;

      if (this.driveState === 'apexDonut') {
        // Dramatic sweeping hero orbit around the spinning tandem drift donuts!
        const orbitAng = this.elapsed * 0.85 * motionScale;
        const rad = 7.4 + narrowPull;
        tx = Math.sin(orbitAng) * rad;
        tz = Math.cos(orbitAng) * rad;
        ty = 2.95 + Math.sin(this.elapsed * 1.6) * 0.25 * motionScale;
        lx = 0;
        ly = 0.72;
        lz = 0;
        targetRoll = Math.sin(orbitAng) * 0.06 * motionScale;
      } else if (this.driveState === 'tandemTease' || this.driveState === 'turboWin') {
        // Wide symmetrical low chase framing BOTH APEX-ZERO & PHANTOM-GT door-to-door
        tx = hx * 0.35 + Math.sin(this.elapsed * 0.9) * 0.55 * motionScale;
        ty = 2.38;
        tz = 6.9 + narrowPull + speedRatio * 0.65;
        lx = hx * 0.4 + 0.35;
        ly = 0.82;
        lz = -2.2;
        targetRoll = -hYaw * 0.12 * motionScale;
      } else {
        // Sleek 3/4 rear racing chase camera dynamically banking with drift yaw
        const quarterOffset = 1.45 - Math.sin(hYaw) * 1.4;
        tx = hx * 0.62 + quarterOffset;
        ty = 2.18 - speedRatio * 0.18;
        tz = hz + 5.75 + narrowPull + speedRatio * 0.75;
        lx = hx * 0.68;
        ly = 0.86;
        lz = hz - 3.6;
        targetRoll = -hYaw * 0.14 * motionScale;
      }
    }

    this.camPosCurrent.x = damp(this.camPosCurrent.x, tx, 4.8, dt);
    this.camPosCurrent.y = damp(this.camPosCurrent.y, ty, 4.8, dt);
    this.camPosCurrent.z = damp(this.camPosCurrent.z, tz, 4.8, dt);

    this.camLookCurrent.x = damp(this.camLookCurrent.x, lx, 5.5, dt);
    this.camLookCurrent.y = damp(this.camLookCurrent.y, ly, 5.5, dt);
    this.camLookCurrent.z = damp(this.camLookCurrent.z, lz, 5.5, dt);
    this.camRollCurrent = damp(this.camRollCurrent, targetRoll, 5.0, dt);

    // Damped quadratic trauma camera shake
    let shakeX = 0;
    let shakeY = 0;
    let shakeRoll = 0;
    if (this.camShakeTrauma > 0.001) {
      const p = this.camShakeTrauma * this.camShakeTrauma;
      shakeX = Math.sin(this.elapsed * 51.2) * 0.22 * p;
      shakeY = Math.cos(this.elapsed * 57.8) * 0.16 * p;
      shakeRoll = Math.sin(this.elapsed * 42.1) * 0.04 * p;
      this.camShakeTrauma = Math.max(0, this.camShakeTrauma - dt * 1.75);
    }

    this.camera.position.set(
      this.camPosCurrent.x + shakeX,
      this.camPosCurrent.y + shakeY,
      this.camPosCurrent.z
    );
    this.camera.lookAt(this.camLookCurrent);
    this.camera.rotation.z += this.camRollCurrent + shakeRoll;
  }

  private stepSimulation(dt: number): void {
    this.elapsed += dt;
    this.currentSpeedKmh = damp(this.currentSpeedKmh, this.targetSpeedKmh, 3.8, dt);

    const beat = this.resolveCurrentBeat(dt);

    // Selective HDR Bloom modulation strictly capped <= 0.48
    this.bloomPulseBoost = Math.max(0, this.bloomPulseBoost - dt * 0.8);
    if (this.bloomPass) {
      const kick = Math.pow(Math.max(0, 1 - beat.phase), 2.8);
      const modeBonus = this.highwayMode === 'hypertunnel' ? 0.05 : 0;
      const stateBonus =
        this.driveState === 'apexDonut' ? 0.1 : this.driveState === 'turboWin' ? 0.07 : 0;
      const targetStr = Math.min(
        0.48,
        0.3 + modeBonus + stateBonus + kick * 0.03 + this.bloomPulseBoost
      );
      this.bloomPass.strength = damp(this.bloomPass.strength, targetStr, 8, dt);
    }

    let telemetry: DriftTelemetry | null = null;
    if (this.cars) {
      telemetry = this.cars.update(
        dt,
        this.elapsed,
        this.currentSpeedKmh,
        beat,
        this.nitroLevel,
        this.reducedMotion
      );
      this.lastHeroPos.copy(telemetry.heroPos);

      // Feed live car coordinates into GLSL wet asphalt underglow reflection shader
      const pushRefl = this.highway?.root.userData.setCarReflectionPositions as
        | ((hero: THREE.Vector3, rival: THREE.Vector3, rivalVis: number) => void)
        | undefined;
      pushRefl?.(telemetry.heroPos, telemetry.rivalPos, telemetry.rivalVisible);
    }

    this.highway?.update(
      dt,
      this.elapsed,
      this.currentSpeedKmh,
      beat,
      this.highwayMode,
      this.nitroLevel,
      this.reducedMotion
    );

    this.particles?.update(
      dt,
      this.elapsed,
      this.currentSpeedKmh,
      this.nitroLevel,
      telemetry,
      this.reducedMotion
    );

    this.updateCamera(dt, telemetry);
  }

  private renderFrame(): void {
    if (!this.renderer || !this.scene || !this.camera || this.contextLost) return;
    if (this.composer) {
      try {
        this.composer.render();
        return;
      } catch {
        this.composer = null;
        this.bloomPass = null;
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.onWindowResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    if (this.mediaQueryList && typeof this.mediaQueryList.removeEventListener === 'function') {
      this.mediaQueryList.removeEventListener('change', this.onMediaMotionChange);
      this.mediaQueryList = null;
    }

    this.highway?.dispose();
    this.cars?.dispose();
    this.particles?.dispose();

    this.bloomPass?.dispose();
    this.bloomPass = null;
    this.composer?.dispose();
    this.composer = null;

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }

    if (this.renderer) {
      const canvas = this.renderer.domElement;
      canvas.removeEventListener('webglcontextlost', this.onContextLost);
      canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
      this.renderer.dispose();
      if (canvas.parentElement === this.container) {
        this.container.removeChild(canvas);
      }
      this.renderer = null;
    }

    this.scene = null;
    this.camera = null;
    this.highway = null;
    this.cars = null;
    this.particles = null;
  }
}
