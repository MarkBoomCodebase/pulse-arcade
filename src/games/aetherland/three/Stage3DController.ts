import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { BeatTick, CharacterMood, StageMode, WinTier } from '../types';
import {
  createCharacterEnsemble,
  type CharacterEnsemble,
  type CharacterSlot,
} from './characters';
import {
  createMainstageRig,
  STAGE_COLORS,
  type MainstageRig,
  type StageVariant,
} from './lighting';
import { createParticleSystems, type ParticleSystems } from './particles';
import {
  loadExternalCharacterGLB,
  type LoadedGLBCharacter,
  type LoadGLBOptions,
} from './gltfSlot';

export interface Stage3DOptions {
  variant?: StageVariant;
  initialMode?: StageMode;
  initialMood?: CharacterMood;
  maxPixelRatio?: number;
  reducedMotion?: boolean;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export class Stage3DController {
  private readonly container: HTMLElement;
  private readonly variant: StageVariant;
  private readonly maxPixelRatio: number;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private mainstage: MainstageRig | null = null;
  private characters: CharacterEnsemble | null = null;
  private particles: ParticleSystems | null = null;

  private glbOverrides: Partial<Record<CharacterSlot, LoadedGLBCharacter>> = {};

  private webglAvailable = false;
  private disposed = false;
  private paused = false;
  private contextLost = false;
  private reducedMotion = false;
  private explicitReducedMotion: boolean | undefined;

  private mode: StageMode;
  private mood: CharacterMood;
  private hypeEnergy = 0;
  private bloomPulseBoost = 0;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsed = 0;

  // Beat synchronization (external BeatTick overrides internal fallback clock)
  private lastExternalBeatTime = -10;
  private latestBeat: BeatTick = {
    beatIndex: 0,
    barIndex: 0,
    bpm: 128,
    phase: 0,
    intensity: 0.72,
    isDownbeat: true,
  };
  private internalBeatAccum = 0;

  // Camera choreography & damped trauma shake
  private camPosCurrent = new THREE.Vector3(0, 2.22, 8.25);
  private camLookCurrent = new THREE.Vector3(0, 1.98, -0.35);
  private camShakeTrauma = 0;
  private camPunchZ = 0;
  private viewportAspect = 1.8;

  private resizeObserver: ResizeObserver | null = null;
  private mediaQueryList: MediaQueryList | null = null;

  private readonly onWindowResize = () => this.resize();
  private readonly onVisibilityChange = () => {
    if (document.hidden) {
      this.lastTimestamp = 0;
    }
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

  constructor(container: HTMLElement, options: Stage3DOptions = {}) {
    this.container = container;
    this.variant = options.variant ?? 'cabinet';
    this.mode = options.initialMode ?? 'twilight';
    this.mood = options.initialMood ?? 'idle';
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
      // Render frame 0 immediately so screenshots and initial paints are never blank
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
      renderer.toneMappingExposure = 0.96;
      renderer.setClearColor(STAGE_COLORS.slateGround, 1);

      const canvas = renderer.domElement;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.addEventListener('webglcontextlost', this.onContextLost, false);
      canvas.addEventListener('webglcontextrestored', this.onContextRestored, false);
      this.container.appendChild(canvas);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(STAGE_COLORS.slateGround);
      scene.fog = new THREE.FogExp2(
        STAGE_COLORS.slateGround,
        this.variant === 'backdrop' ? 0.028 : 0.032
      );

      // Physical Environment Reflections via PMREMGenerator + RoomEnvironment
      // Low intensity (0.22) keeps obsidian/cobalt surfaces deep nocturnal while gleaming on gold edges
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        const envRT = pmrem.fromScene(roomEnv, 0.04);
        scene.environment = envRT.texture;
        scene.environmentIntensity = 0.22;
        this.envRenderTarget = envRT;
        roomEnv.dispose();
        pmrem.dispose();
      } catch {
        // Proceed gracefully without environment reflections on constrained WebGL contexts
      }

      const fov = this.variant === 'backdrop' ? 46 : 39;
      const camera = new THREE.PerspectiveCamera(fov, 16 / 9, 0.1, 65);

      const mainstage = createMainstageRig(this.variant);
      mainstage.setModeImmediate(this.mode);
      scene.add(mainstage.root);

      // Keep desktop backdrop unobstructed (characters appear strictly in 'cabinet')
      let characters: CharacterEnsemble | null = null;
      if (this.variant === 'cabinet') {
        characters = createCharacterEnsemble();
        characters.setMood(this.mood);
        scene.add(characters.root);
      }

      const particles = createParticleSystems(this.variant, {
        onDetonation: (strength, color) => {
          mainstage.pulseSkyFlash(Math.min(0.14, strength * 0.14), color);
          this.bloomPulseBoost = Math.min(0.12, Math.max(this.bloomPulseBoost, strength * 0.08));
        },
      });
      scene.add(particles.root);

      // Post-Processing Pipeline: HDR HalfFloatType EffectComposer + Selective UnrealBloomPass + OutputPass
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

        const renderPass = new RenderPass(scene, camera);
        composer.addPass(renderPass);

        const bloomPass = new UnrealBloomPass(
          new THREE.Vector2(initW, initH),
          0.28, // crisp selective neon glow — zero screen whiteout
          0.3, // tight jewel-like halo radius
          0.9 // HDR threshold: only genuine neon accents, lasers & firework cores bloom
        );
        composer.addPass(bloomPass);

        const outputPass = new OutputPass();
        composer.addPass(outputPass);

        this.composer = composer;
        this.bloomPass = bloomPass;
      } catch {
        // Fallback to direct renderer.render if composer/render-target creation fails
        this.composer = null;
        this.bloomPass = null;
      }

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.mainstage = mainstage;
      this.characters = characters;
      this.particles = particles;
      this.webglAvailable = true;

      if (this.variant === 'backdrop') {
        this.camPosCurrent.set(0, 2.65, 11.0);
        this.camLookCurrent.set(0, 2.25, -1.0);
      } else {
        this.camPosCurrent.set(0, 2.22, 8.25);
        this.camLookCurrent.set(0, 1.98, -0.35);
      }
      camera.position.copy(this.camPosCurrent);
      camera.lookAt(this.camLookCurrent);
    } catch {
      this.webglAvailable = false;
      this.container.style.background =
        'radial-gradient(ellipse at 50% 25%, rgba(0,240,255,0.22), rgba(13,19,35,0.94) 55%, #070911 100%)';
    }
  }

  private setupObservers(): void {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize();
      });
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('resize', this.onWindowResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  public isWebGLAvailable(): boolean {
    return this.webglAvailable;
  }

  public setMood(mood: CharacterMood): void {
    this.mood = mood;
    this.characters?.setMood(mood);

    if (mood === 'combo') {
      this.camPunchZ = Math.max(this.camPunchZ, 0.36);
      this.mainstage?.flashStrobe(0.35);
      this.bloomPulseBoost = Math.max(this.bloomPulseBoost, 0.05);
    } else if (mood === 'bigWin') {
      this.camPunchZ = Math.max(this.camPunchZ, 0.85);
      this.mainstage?.flashStrobe(0.65);
      this.bloomPulseBoost = Math.max(this.bloomPulseBoost, 0.1);
    } else if (mood === 'euphoria') {
      this.camPunchZ = Math.max(this.camPunchZ, 1.18);
      this.mainstage?.flashStrobe(0.9);
      this.bloomPulseBoost = Math.max(this.bloomPulseBoost, 0.14);
    }
  }

  public setStageMode(mode: StageMode): void {
    if (this.mode !== mode) {
      this.mode = mode;
      this.mainstage?.flashStrobe(0.88);
      if (mode === 'midnight') {
        this.triggerFireworkSalvo(6);
        this.triggerFlameJets(1.2);
      }
    }
  }

  public setHypeLevel(normalizedHype: number): void {
    this.hypeEnergy = Math.max(0, Math.min(1, normalizedHype));
  }

  public onBeat(tick: BeatTick): void {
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

  public triggerPyro(intensity = 1.0): void {
    if (!this.webglAvailable) return;
    this.particles?.triggerPyro(intensity);
    this.mainstage?.flashStrobe(Math.min(0.85, 0.35 * intensity));
    this.bloomPulseBoost = Math.max(this.bloomPulseBoost, Math.min(0.14, 0.06 * intensity));
  }

  public triggerFireworkSalvo(count = 7): void {
    if (!this.webglAvailable) return;
    this.particles?.triggerFireworkSalvo(count);
    this.bloomPulseBoost = Math.max(this.bloomPulseBoost, 0.08);
  }

  public triggerFlameJets(intensity = 1.0): void {
    if (!this.webglAvailable) return;
    this.particles?.triggerFlameJets(intensity);
    this.mainstage?.flashStrobe(Math.min(1.2, 0.4 * intensity));
  }

  public triggerConfetti(count = 100): void {
    if (!this.webglAvailable) return;
    this.particles?.triggerConfetti(count);
  }

  public triggerCoinShower(tier: WinTier): void {
    if (!this.webglAvailable) return;
    this.particles?.triggerCoinShower(tier);
  }

  public triggerEncoreStrike(): void {
    if (!this.webglAvailable) return;
    this.particles?.triggerEncoreStrike();
    this.mainstage?.flashStrobe(0.9);
    this.triggerShake(0.68);
    this.camPunchZ = Math.max(this.camPunchZ, 0.68);
    this.bloomPulseBoost = Math.max(this.bloomPulseBoost, 0.12);
  }

  public triggerShake(amount: number): void {
    if (this.reducedMotion) {
      this.camShakeTrauma = Math.min(0.25, Math.max(this.camShakeTrauma, amount * 0.2));
      return;
    }
    this.camShakeTrauma = Math.min(1.0, Math.max(this.camShakeTrauma, amount));
  }

  /**
   * Synchronized celebration macro combining character mood, multi-wave 3D fireworks,
   * cold-spark flame jets, confetti ribbons, reflective 3D coin fountain, bloom & shake.
   */
  public triggerWinCelebration(tier: WinTier): void {
    if (tier === 'NONE') return;
    if (tier === 'COMBO') {
      this.setMood('combo');
      this.triggerFireworkSalvo(3);
      this.triggerFlameJets(0.85);
      this.triggerCoinShower('COMBO');
      this.triggerShake(0.24);
    } else if (tier === 'BIG') {
      this.setMood('bigWin');
      this.triggerFireworkSalvo(7);
      this.triggerFlameJets(1.25);
      this.triggerCoinShower('BIG');
      this.triggerShake(0.5);
    } else if (tier === 'MEGA') {
      this.setMood('bigWin');
      this.triggerFireworkSalvo(14);
      this.triggerFlameJets(1.65);
      this.triggerCoinShower('MEGA');
      this.triggerShake(0.74);
    } else {
      this.setMood('euphoria');
      this.triggerFireworkSalvo(24);
      this.triggerFlameJets(2.0);
      this.triggerCoinShower('EUPHORIA');
      this.triggerShake(0.95);
    }
  }

  /**
   * Instant grand-finale stage fireworks show (ideal for Sales Director showcase trigger).
   */
  public triggerGrandShow(): void {
    if (!this.webglAvailable) return;
    this.setMood('euphoria');
    this.triggerFireworkSalvo(26);
    this.triggerFlameJets(2.0);
    this.triggerConfetti(180);
    this.triggerCoinShower('EUPHORIA');
    this.triggerShake(0.82);
    this.mainstage?.flashStrobe(0.95);
    this.bloomPulseBoost = 0.15;
  }

  public async loadCharacterGLB(
    slot: CharacterSlot,
    url: string,
    options?: LoadGLBOptions
  ): Promise<boolean> {
    if (!this.webglAvailable || !this.characters || this.disposed) return false;
    try {
      const loaded = await loadExternalCharacterGLB(url, slot, options);
      if (this.disposed) {
        loaded.dispose();
        return false;
      }
      this.glbOverrides[slot]?.dispose();
      this.glbOverrides[slot] = loaded;
      this.characters.attachCustomModel(slot, loaded.scene);
      return true;
    } catch {
      return false;
    }
  }

  public restoreProceduralCharacter(slot: CharacterSlot): void {
    this.glbOverrides[slot]?.dispose();
    delete this.glbOverrides[slot];
    this.characters?.restoreProceduralModel(slot);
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

  private resolveCurrentBeat(dt: number): BeatTick {
    const usingExternal = this.elapsed - this.lastExternalBeatTime < 0.75;
    if (usingExternal) {
      const beatsPerSec = (this.latestBeat.bpm || 128) / 60;
      this.latestBeat.phase = (this.latestBeat.phase + dt * beatsPerSec) % 1;
      return this.latestBeat;
    }

    const bpm = this.mode === 'midnight' ? 138 : 128;
    const beatsPerSec = bpm / 60;
    this.internalBeatAccum += dt * beatsPerSec;
    const beatIndex = Math.floor(this.internalBeatAccum);
    const phase = this.internalBeatAccum - beatIndex;
    const barIndex = Math.floor(beatIndex / 4);
    const isDownbeat = beatIndex % 4 === 0;
    const intensity = this.mode === 'midnight' ? 0.92 : 0.74;

    this.latestBeat = {
      beatIndex,
      barIndex,
      bpm,
      phase,
      intensity,
      isDownbeat,
    };
    return this.latestBeat;
  }

  private updateCamera(dt: number, beat: BeatTick): void {
    if (!this.camera) return;

    const motionScale = this.reducedMotion ? 0.2 : 1.0;
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const halfTan = Math.tan(fovRad * 0.5);

    let targetX = 0;
    let targetY = this.variant === 'backdrop' ? 2.65 : 2.22;
    let targetZ: number;
    let lookX = 0;
    let lookY = this.variant === 'backdrop' ? 2.25 : 1.98;
    let lookZ = this.variant === 'backdrop' ? -1.0 : -0.35;

    if (this.variant === 'cabinet') {
      const requiredHalfWidth = 4.3;
      const distForWidth = requiredHalfWidth / (halfTan * Math.max(0.65, this.viewportAspect));
      targetZ = Math.max(8.2, Math.min(13.8, distForWidth));
    } else {
      targetZ = 11.0;
    }

    const sway = Math.sin(this.elapsed * 0.65) * 0.24 * motionScale;
    const kickBob = Math.pow(Math.max(0, 1 - beat.phase), 2.5) * 0.065 * motionScale;

    if (this.mood === 'anticipation') {
      targetZ -= 0.5;
      targetY -= 0.08;
      targetX = Math.sin(this.elapsed * 1.4) * 0.16 * motionScale;
    } else if (this.mood === 'combo') {
      targetZ -= 0.35;
      targetX = sway * 1.25;
      targetY += kickBob * 1.4;
    } else if (this.mood === 'bigWin') {
      targetZ -= this.variant === 'cabinet' ? 1.0 : 0.75;
      targetY += 0.15 + kickBob * 2.0;
      targetX = Math.sin(this.elapsed * 1.6) * 0.58 * motionScale;
      lookY += 0.12;
    } else if (this.mood === 'euphoria') {
      const orbit = Math.sin(this.elapsed * 1.25);
      targetX = orbit * (this.variant === 'backdrop' ? 2.15 : 1.38) * motionScale;
      targetZ -= this.variant === 'cabinet' ? 1.25 : 0.95;
      targetY += 0.24 + Math.cos(this.elapsed * 2.2) * 0.18 * motionScale;
      lookY += 0.22;
    } else if (this.mood === 'freeSpins') {
      targetX = Math.sin(this.elapsed * 1.15) * 0.45 * motionScale;
      targetY += kickBob * 1.8;
      targetZ -= 0.3;
    } else {
      targetX = sway;
      targetY += kickBob;
    }

    this.camPunchZ = damp(this.camPunchZ, 0, 5.5, dt);
    targetZ -= this.camPunchZ;

    this.camPosCurrent.x = damp(this.camPosCurrent.x, targetX, 4.5, dt);
    this.camPosCurrent.y = damp(this.camPosCurrent.y, targetY, 4.5, dt);
    this.camPosCurrent.z = damp(this.camPosCurrent.z, targetZ, 4.5, dt);

    this.camLookCurrent.x = damp(this.camLookCurrent.x, lookX, 5.5, dt);
    this.camLookCurrent.y = damp(this.camLookCurrent.y, lookY, 5.5, dt);
    this.camLookCurrent.z = damp(this.camLookCurrent.z, lookZ, 5.5, dt);

    let shakeX = 0;
    let shakeY = 0;
    let shakeRoll = 0;
    if (this.camShakeTrauma > 0.001) {
      const shakePower = this.camShakeTrauma * this.camShakeTrauma;
      shakeX = Math.sin(this.elapsed * 47.3) * 0.24 * shakePower;
      shakeY = Math.cos(this.elapsed * 53.7) * 0.18 * shakePower;
      shakeRoll = Math.sin(this.elapsed * 39.1) * 0.045 * shakePower;
      this.camShakeTrauma = Math.max(0, this.camShakeTrauma - dt * 1.65);
    }

    this.camera.position.set(
      this.camPosCurrent.x + shakeX,
      this.camPosCurrent.y + shakeY,
      this.camPosCurrent.z
    );
    this.camera.lookAt(this.camLookCurrent);
    if (shakeRoll !== 0) {
      this.camera.rotation.z += shakeRoll;
    }
  }

  private stepSimulation(dt: number): void {
    this.elapsed += dt;
    const beat = this.resolveCurrentBeat(dt);

    // Dynamically modulate selective UnrealBloomPass strength (strictly capped at 0.46)
    this.bloomPulseBoost = Math.max(0, this.bloomPulseBoost - dt * 0.75);
    if (this.bloomPass) {
      const kick = Math.pow(Math.max(0, 1 - beat.phase), 2.8);
      const modeBonus = this.mode === 'midnight' ? 0.05 : 0;
      const moodBonus =
        this.mood === 'euphoria' ? 0.1 : this.mood === 'bigWin' ? 0.07 : this.mood === 'freeSpins' ? 0.05 : 0;
      const targetStrength = Math.min(
        0.46,
        0.28 + modeBonus + moodBonus + kick * 0.03 + this.bloomPulseBoost
      );
      this.bloomPass.strength = damp(this.bloomPass.strength, targetStrength, 8, dt);
    }

    this.mainstage?.update(
      dt,
      this.elapsed,
      beat,
      this.mode,
      this.hypeEnergy,
      this.reducedMotion
    );
    this.characters?.update(dt, this.elapsed, beat, this.reducedMotion);
    this.particles?.update(dt, this.elapsed, this.reducedMotion);

    for (const key of Object.keys(this.glbOverrides) as CharacterSlot[]) {
      this.glbOverrides[key]?.mixer?.update(dt);
    }

    this.updateCamera(dt, beat);
  }

  private renderFrame(): void {
    if (!this.renderer || !this.scene || !this.camera || this.contextLost) return;
    if (this.composer) {
      try {
        this.composer.render();
        return;
      } catch {
        // Fallback smoothly if postprocessing render fails mid-session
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

    for (const key of Object.keys(this.glbOverrides) as CharacterSlot[]) {
      this.glbOverrides[key]?.dispose();
    }
    this.glbOverrides = {};

    this.mainstage?.dispose();
    this.characters?.dispose();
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
    this.mainstage = null;
    this.characters = null;
    this.particles = null;
  }
}
