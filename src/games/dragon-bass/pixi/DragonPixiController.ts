import { Application, type Ticker } from 'pixi.js';
import type {
  BeatTick,
  CharacterMood,
  GridMatrix,
  PaylineWin,
  StageMode,
  SymbolId,
  WinTier,
} from '../../aetherland/types';
import { createDragonArenaLayer, type DragonArenaLayer } from './DragonArenaLayer';
import { createDragonReelBoard, type DragonReelBoard } from './DragonReelBoard';
import {
  DRAGON_ARENA_IMAGE,
  DRAGON_COLORS,
  loadDragonArenaTexture,
  loadDragonSymbolTextures,
} from './DragonShaders';

export interface DragonPixiOptions {
  maxPixelRatio?: number;
  reducedMotion?: boolean;
  initialMode?: StageMode;
  initialMood?: CharacterMood;
}

export interface DragonReelsOptions {
  maxPixelRatio?: number;
  reducedMotion?: boolean;
  initialGrid?: GridMatrix;
  initialFreeSpins?: boolean;
}

// ============================================================================
// 1. DragonArenaController — 2.5D Breathing Celestial Dragon + GLSL Shockwave
// ============================================================================

export class DragonArenaController {
  private readonly container: HTMLElement;
  private readonly maxPixelRatio: number;
  private app: Application | null = null;
  private arena: DragonArenaLayer | null = null;

  private ready = false;
  private webglAvailable = false;
  private disposed = false;
  private reducedMotion = false;
  private explicitReducedMotion: boolean | undefined;

  private mode: StageMode;
  private mood: CharacterMood;
  private rageLevel = 0;

  private elapsed = 0;
  private lastExternalBeatTime = -10;
  private internalBeatAccum = 0;
  private latestBeat: BeatTick = {
    beatIndex: 0,
    barIndex: 0,
    bpm: 130,
    phase: 0,
    intensity: 0.72,
    isDownbeat: true,
  };

  private resizeObserver: ResizeObserver | null = null;
  private mediaQueryList: MediaQueryList | null = null;
  private readonly onWindowResize = () => this.resize();
  private readonly onMediaMotionChange = (e: MediaQueryListEvent) => {
    if (this.explicitReducedMotion === undefined) {
      this.reducedMotion = e.matches;
    }
  };
  private readonly onTick = (ticker: Ticker) => {
    if (this.disposed || !this.arena) return;
    const dt = Math.min(0.05, Math.max(0.001, ticker.deltaMS / 1000));
    this.elapsed += dt;
    const beat = this.resolveCurrentBeat(dt);
    this.arena.update(dt, this.elapsed, beat, this.reducedMotion);
  };

  constructor(container: HTMLElement, options: DragonPixiOptions = {}) {
    this.container = container;
    this.maxPixelRatio = Math.min(2, Math.max(1, options.maxPixelRatio ?? 2));
    this.mode = options.initialMode ?? 'twilight';
    this.mood = options.initialMood ?? 'idle';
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

    void this.initAsync();
  }

  private async initAsync(): Promise<void> {
    try {
      const width = Math.max(1, this.container.clientWidth || this.container.offsetWidth || 420);
      const height = Math.max(1, this.container.clientHeight || this.container.offsetHeight || 220);
      const resolution = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio);

      const app = new Application();
      await app.init({
        width,
        height,
        preference: 'webgl',
        antialias: true,
        autoDensity: true,
        resolution,
        backgroundColor: DRAGON_COLORS.obsidian,
        backgroundAlpha: 1,
        powerPreference: 'high-performance',
      });

      if (this.disposed) {
        app.destroy(true, { children: true, texture: false });
        return;
      }

      const canvas = app.canvas;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.setAttribute('aria-hidden', 'true');
      this.container.appendChild(canvas);

      const arena = createDragonArenaLayer();
      arena.resize(width, height);
      arena.setMood(this.mood);
      arena.setStageMode(this.mode);
      arena.setRageLevel(this.rageLevel);
      app.stage.addChild(arena.root);

      this.app = app;
      this.arena = arena;
      this.webglAvailable = true;
      this.ready = true;

      this.setupObservers();
      app.ticker.add(this.onTick);

      // Load studio Celestial Dragon key-art plate onto the 24x16 MeshPlane
      const dragonTex = await loadDragonArenaTexture();
      if (this.disposed || !this.arena) return;
      this.arena.setTexture(dragonTex);
      this.resize();
      // Force immediate first render so screenshots and mounts are crisp immediately
      app.render();
    } catch {
      this.webglAvailable = false;
      this.container.style.backgroundImage = `url('${DRAGON_ARENA_IMAGE}')`;
      this.container.style.backgroundSize = 'cover';
      this.container.style.backgroundPosition = 'center 42%';
    }
  }

  private setupObservers(): void {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('resize', this.onWindowResize);
  }

  private resolveCurrentBeat(dt: number): BeatTick {
    if (this.elapsed - this.lastExternalBeatTime < 0.75) {
      const bps = (this.latestBeat.bpm || 130) / 60;
      this.latestBeat.phase = (this.latestBeat.phase + dt * bps) % 1;
      return this.latestBeat;
    }

    const bpm = this.mode === 'midnight' ? 140 : 130;
    this.internalBeatAccum += dt * (bpm / 60);
    const beatIndex = Math.floor(this.internalBeatAccum);
    const phase = this.internalBeatAccum - beatIndex;
    this.latestBeat = {
      beatIndex,
      barIndex: Math.floor(beatIndex / 4),
      bpm,
      phase,
      intensity: this.mode === 'midnight' ? 0.92 : 0.74,
      isDownbeat: beatIndex % 4 === 0,
    };
    return this.latestBeat;
  }

  public isWebGLAvailable(): boolean {
    return this.webglAvailable;
  }

  public isReady(): boolean {
    return this.ready;
  }

  public setMood(mood: CharacterMood): void {
    this.mood = mood;
    this.arena?.setMood(mood);
  }

  public setStageMode(mode: StageMode): void {
    this.mode = mode;
    this.arena?.setStageMode(mode);
  }

  public setRageLevel(normalized0To1: number): void {
    this.rageLevel = Math.max(0, Math.min(1, normalized0To1));
    this.arena?.setRageLevel(this.rageLevel);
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

  public triggerDragonBreath(intensity = 1.0): void {
    this.arena?.triggerDragonBreath(intensity);
  }

  public triggerShockwave(intensity = 1.0, normX?: number, normY?: number): void {
    this.arena?.triggerShockwave(intensity, normX, normY);
  }

  public triggerWinCelebration(tier: WinTier): void {
    this.arena?.triggerWinCelebration(tier);
  }

  public triggerGrandDragonShow(): void {
    this.arena?.triggerGrandDragonShow();
  }

  public triggerShake(amount: number): void {
    this.arena?.triggerShake(amount);
  }

  public resize(): void {
    if (!this.app || !this.arena || this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || this.container.offsetWidth || 420);
    const height = Math.max(1, this.container.clientHeight || this.container.offsetHeight || 220);
    this.app.renderer.resize(width, height);
    this.arena.resize(width, height);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.onWindowResize);

    if (this.mediaQueryList && typeof this.mediaQueryList.removeEventListener === 'function') {
      this.mediaQueryList.removeEventListener('change', this.onMediaMotionChange);
      this.mediaQueryList = null;
    }

    if (this.app) {
      this.app.ticker.remove(this.onTick);
      if (this.arena) {
        this.app.stage.removeChild(this.arena.root);
        this.arena.dispose();
        this.arena = null;
      }
      const canvas = this.app.canvas;
      this.app.destroy(true, { children: true, texture: false });
      if (canvas.parentElement === this.container) {
        this.container.removeChild(canvas);
      }
      this.app = null;
    }
  }
}

// ============================================================================
// 2. DragonReelsController — 100% GPU PixiJS v8 5x3 Reel Matrix Engine
// ============================================================================

export class DragonReelsController {
  private readonly container: HTMLElement;
  private readonly maxPixelRatio: number;
  private app: Application | null = null;
  private board: DragonReelBoard | null = null;

  private ready = false;
  private webglAvailable = false;
  private disposed = false;
  private reducedMotion = false;
  private explicitReducedMotion: boolean | undefined;

  // Queued state applied immediately once async app.init() completes
  private pendingGrid: GridMatrix | null;
  private pendingFreeSpins: boolean;

  private elapsed = 0;
  private resizeObserver: ResizeObserver | null = null;
  private mediaQueryList: MediaQueryList | null = null;
  private readonly onWindowResize = () => this.resize();
  private readonly onMediaMotionChange = (e: MediaQueryListEvent) => {
    if (this.explicitReducedMotion === undefined) {
      this.reducedMotion = e.matches;
    }
  };
  private readonly onTick = (ticker: Ticker) => {
    if (this.disposed || !this.board) return;
    const dt = Math.min(0.05, Math.max(0.001, ticker.deltaMS / 1000));
    this.elapsed += dt;
    this.board.update(dt, this.elapsed, this.reducedMotion);
  };

  constructor(container: HTMLElement, options: DragonReelsOptions = {}) {
    this.container = container;
    this.maxPixelRatio = Math.min(2, Math.max(1, options.maxPixelRatio ?? 2));
    this.pendingGrid = options.initialGrid ?? null;
    this.pendingFreeSpins = options.initialFreeSpins ?? false;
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

    void this.initAsync();
  }

  private async initAsync(): Promise<void> {
    try {
      const width = Math.max(120, this.container.clientWidth || this.container.offsetWidth || 390);
      const height = Math.max(100, this.container.clientHeight || this.container.offsetHeight || 300);
      const resolution = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio);

      const app = new Application();
      await app.init({
        width,
        height,
        preference: 'webgl',
        antialias: true,
        autoDensity: true,
        resolution,
        backgroundColor: DRAGON_COLORS.obsidian,
        backgroundAlpha: 1,
        powerPreference: 'high-performance',
      });

      if (this.disposed) {
        app.destroy(true, { children: true, texture: false });
        return;
      }

      const canvas = app.canvas;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.setAttribute('aria-label', 'Dragon Bass Temple 5x3 Reel Matrix');
      this.container.appendChild(canvas);

      const board = createDragonReelBoard();
      board.resize(width, height);
      board.setFreeSpinsMode(this.pendingFreeSpins);
      if (this.pendingGrid) {
        board.setGridImmediate(this.pendingGrid);
      }
      app.stage.addChild(board.root);

      this.app = app;
      this.board = board;
      this.webglAvailable = true;
      this.ready = true;

      this.setupObservers();
      app.ticker.add(this.onTick);

      // Load all 6 Studio Jewel Plates + 4 Sculpted Metallic Rune Textures
      const textures = await loadDragonSymbolTextures();
      if (this.disposed || !this.board) return;
      this.board.setTextures(textures);
      if (this.pendingGrid) {
        this.board.setGridImmediate(this.pendingGrid);
      }
      this.resize();
      app.render();
    } catch {
      this.webglAvailable = false;
      this.container.style.backgroundColor = '#070911';
    }
  }

  private setupObservers(): void {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('resize', this.onWindowResize);
  }

  public isWebGLAvailable(): boolean {
    return this.webglAvailable;
  }

  public isReady(): boolean {
    return this.ready;
  }

  public setGridImmediate(grid: GridMatrix): void {
    this.pendingGrid = grid.map((col) => [...col]);
    this.board?.setGridImmediate(grid);
  }

  public startSpinAll(): void {
    this.board?.startSpinAll();
  }

  public landColumn(col: number, symbols: SymbolId[], isScatter = false): void {
    if (this.pendingGrid && col >= 0 && col < this.pendingGrid.length) {
      this.pendingGrid[col] = [...symbols];
    }
    this.board?.landColumn(col, symbols, isScatter);
  }

  public setAnticipationCols(cols: number[]): void {
    this.board?.setAnticipationCols(cols);
  }

  public showWins(wins: PaylineWin[], multiplier: number, stepWin: number): void {
    this.board?.showWins(wins, multiplier, stepWin);
  }

  public triggerDragonBreathWilds(
    positions: Array<{ col: number; row: number }>,
    gridAfter: GridMatrix
  ): void {
    this.pendingGrid = gridAfter.map((col) => [...col]);
    this.board?.triggerDragonBreathWilds(positions, gridAfter);
  }

  public shatterAndCascade(
    clearedPositions: Array<{ col: number; row: number }>,
    gridAfter: GridMatrix
  ): void {
    this.pendingGrid = gridAfter.map((col) => [...col]);
    this.board?.shatterAndCascade(clearedPositions, gridAfter);
  }

  public clearOverlays(): void {
    this.board?.clearOverlays();
  }

  public triggerShockwave(normX = 0.5, normY = 0.5, strength = 1.0): void {
    this.board?.triggerShockwave(normX, normY, strength);
  }

  public setFreeSpinsMode(active: boolean): void {
    this.pendingFreeSpins = active;
    this.board?.setFreeSpinsMode(active);
  }

  public resize(): void {
    if (!this.app || !this.board || this.disposed) return;
    const width = Math.max(120, this.container.clientWidth || this.container.offsetWidth || 390);
    const height = Math.max(100, this.container.clientHeight || this.container.offsetHeight || 300);
    this.app.renderer.resize(width, height);
    this.board.resize(width, height);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.onWindowResize);

    if (this.mediaQueryList && typeof this.mediaQueryList.removeEventListener === 'function') {
      this.mediaQueryList.removeEventListener('change', this.onMediaMotionChange);
      this.mediaQueryList = null;
    }

    if (this.app) {
      this.app.ticker.remove(this.onTick);
      if (this.board) {
        this.app.stage.removeChild(this.board.root);
        this.board.dispose();
        this.board = null;
      }
      const canvas = this.app.canvas;
      this.app.destroy(true, { children: true, texture: false });
      if (canvas.parentElement === this.container) {
        this.container.removeChild(canvas);
      }
      this.app = null;
    }
  }
}
