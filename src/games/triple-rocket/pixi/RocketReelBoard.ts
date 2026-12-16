import {
  Application,
  BlurFilter,
  Container,
  Graphics,
  Sprite,
  Text,
  TextStyle,
  Texture,
} from 'pixi.js';
import {
  ROCKET_ALL_SYMBOLS,
  ROCKET_GRID_COLS,
  ROCKET_GRID_ROWS,
  ROCKET_PAYLINE_COLORS,
} from '../math/paytable';
import type {
  HoldAndWinState,
  HoldCellState,
  HoldRespinStepResult,
  RocketFlyEvent,
  RocketGrid,
  RocketSymbolId,
  RocketWinLine,
} from '../math/types';
import {
  createCometStreakTexture,
  createElectricSparkTexture,
  createFallbackGoldMedallion,
  createFireworkStarTexture,
  createObsidianGoldRoyalTexture,
  createPyroGlowTexture,
  loadTextureSafe,
  prefersReducedMotion,
  ROCKET_ASSETS,
  ROCKET_GOLD,
  ROCKET_GOLD_BRIGHT,
  ROCKET_PALETTE,
  SYMBOL_IMAGE_URL,
} from './rocketTextures';

const COLS = ROCKET_GRID_COLS;
const ROWS = ROCKET_GRID_ROWS;

const DEFAULT_BASE_GRID: RocketGrid = [
  ['DRUM', 'ROCKET_PURPLE', 'A'],
  ['FROG', 'WILD', 'K'],
  ['FAN', 'ROCKET_RED', 'Q'],
  ['ENVELOPE', 'FROG', 'J'],
  ['DRUM', 'ROCKET_GREEN', 'A'],
];

const SPIN_POOL: readonly RocketSymbolId[] = [
  'DRUM',
  'FROG',
  'FAN',
  'ENVELOPE',
  'A',
  'K',
  'Q',
  'J',
  'WILD',
  'ROCKET_PURPLE',
  'ROCKET_RED',
  'ROCKET_GREEN',
  'WHEEL',
];

function formatCoinCredit(mult: number, bet: number): string {
  const val = mult * bet;
  if (val >= 10000) return `${(val / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  if (Number.isInteger(val)) return val.toLocaleString('en-US');
  return val.toFixed(val >= 100 ? 0 : 1).replace(/\.0$/, '');
}

function easeOutBack(t: number, overshoot = 1.55): number {
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + overshoot * Math.pow(t - 1, 2);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function parseHexColor(css: string, fallback = ROCKET_GOLD): number {
  const cleaned = css.replace('#', '');
  const n = Number.parseInt(cleaned, 16);
  return Number.isFinite(n) ? n : fallback;
}

interface BaseCellVisual {
  container: Container;
  bgCard: Graphics;
  glow: Sprite;
  sprite: Sprite;
  symbol: RocketSymbolId;
  highlightPulse: number;
  highlightColor: number;
  isHighlighted: boolean;
}

interface BaseColumnTrack {
  col: number;
  mask: Graphics;
  strip: Container;
  slots: BaseCellVisual[];
  state: 'idle' | 'spinning' | 'stopping';
  scrollOffset: number;
  velocity: number;
  spinTimeLeft: number;
  stopElapsed: number;
  stopDuration: number;
  targetSymbols: [RocketSymbolId, RocketSymbolId, RocketSymbolId];
  stopNotified: boolean;
  roll?: {
    blur: BlurFilter;
    duration: number;
    brake: number;
    steps: number;
    position: number;
  };
}

interface HoldCellVisual {
  col: number;
  row: number;
  root: Container;
  slotFrame: Graphics;
  suspenseFrame: Graphics;
  spinContainer: Container;
  spinMask: Graphics;
  spinGhostA: Sprite;
  spinGhostB: Sprite;
  coinWrap: Container;
  coinHalo: Sprite;
  coinSprite: Sprite;
  badgePill: Graphics;
  badgeText: Text;
  valueText: Text;
  lockedData: HoldCellState | null;
  spinning: boolean;
  spinElapsed: number;
  spinDuration: number;
  spinSpeed: number;
  spinOffset: number;
  suspenseMode: boolean;
  lockPopTime: number;
  boostFlashTime: number;
  pendingResult: HoldCellState | null;
  resolved: boolean;
}

interface BoardParticle {
  sprite: Sprite;
  vx: number;
  vy: number;
  gravity: number;
  rotSpeed: number;
  alignVelocity: boolean;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  active: boolean;
}

interface VacuumOrb {
  sprite: Sprite;
  p0x: number;
  p0y: number;
  p1x: number;
  p1y: number;
  p2x: number;
  p2y: number;
  elapsed: number;
  duration: number;
  onArrive?: () => void;
}

export interface ReelArt {
  festival?: boolean;
  symbols: Record<RocketSymbolId, string>;
  coin: string;
  columnColors: readonly [number, number];
  divider: number;
  onLoad: (ready: boolean) => void;
}

export interface RocketBaseSpinOptions {
  anticipate?: boolean;
  turbo?: boolean;
  onColumnStop?: (col: number) => void;
}

export interface RocketHoldStepAnimOptions {
  suspense?: boolean;
  onCoinLock?: (cell: HoldCellState, lockedSoFar: number) => void;
  onBoost?: () => void;
  onCollector?: () => void;
  onGrand?: () => void;
}

/**
 * High-Contrast Dark Obsidian-Crimson & 24K Gold 5×3 GPU Reel Board + 15-Cell Pyro Hold & Win Vault
 * for TRIPLE ROCKET FORTUNE (`PLS-011`).
 *
 * - Aspect-locked 5×3 cells (`cellH <= cellW * 1.16`, `cellW <= cellH * 1.45`) with tight padding
 *   so Honor Magic V3, foldables, phones, and desktop all render skin-tight with ZERO empty bars.
 * - Base Mode: deep obsidian-crimson velvet reels (`#120814` / `#190B1A`) with 24K gold dividers,
 *   luxury sculpted metallic royals, glowing 3-color Rockets, and molten-gold payline ribbons.
 * - Hold & Win Mode: massive gleaming 24K `coin-gold.png` medallions with ultra-bold numbered values,
 *   fiery slow-mo suspense frames, Purple Boost electric flashes, Red Collector vacuum arcs, and
 *   a 140-particle 15/15 GRAND JACKPOT gold coin + firework starburst eruption!
 */
export class RocketReelBoard {
  private readonly hostEl: HTMLElement;
  private app: Application | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private destroyed = false;
  private ready = false;
  private reducedMotion = prefersReducedMotion();

  private width = 420;
  private height = 270;
  private padX = 6;
  private padY = 4;
  private framePadX = 6;
  private framePadY = 4;
  private gapX = 5;
  private gapY = 4;
  private cellW = 74;
  private cellH = 82;
  private gridW = 390;
  private gridH = 254;
  private clockSec = 0;

  private mode: 'base' | 'hold' = 'base';
  private currentGrid: RocketGrid = DEFAULT_BASE_GRID.map((col) => [...col]);
  private activeWinLines: RocketWinLine[] = [];

  // Scene layers
  private boardBg = new Graphics();
  private baseLayer = new Container();
  private paylineGfx = new Graphics();
  private holdLayer = new Container();
  private fxLayer = new Container();

  private baseCols: BaseColumnTrack[] = [];
  private holdCells: HoldCellVisual[][] = [];
  private particles: BoardParticle[] = [];
  private vacuumOrbs: VacuumOrb[] = [];

  // Textures
  private symbolTextures = new Map<RocketSymbolId, Texture>();
  private coinGoldTex: Texture = Texture.WHITE;
  private goldGlowTex: Texture = Texture.WHITE;
  private purpleGlowTex: Texture = Texture.WHITE;
  private redGlowTex: Texture = Texture.WHITE;
  private greenGlowTex: Texture = Texture.WHITE;
  private sparkTex: Texture = Texture.WHITE;
  private starTex: Texture = Texture.WHITE;
  private cometTex: Texture = Texture.WHITE;

  // Async animation tracking
  private activeBaseResolve: (() => void) | null = null;
  private activeBaseOnColStop: ((col: number) => void) | null = null;
  private skipRequested = false;

  private activeHoldState: HoldAndWinState | null = null;
  private activeHoldResolve: (() => void) | null = null;
  private pendingHoldStep: {
    result: HoldRespinStepResult;
    opts: RocketHoldStepAnimOptions;
    lockedSoFar: number;
    postEffectsStarted: boolean;
  } | null = null;

  private tease = 0;
  private lineAge = 0;
  private lineIndex = -1;

  constructor(hostEl: HTMLElement, initialGrid?: RocketGrid, private readonly art?: ReelArt) {
    this.hostEl = hostEl;
    if (initialGrid) {
      this.currentGrid = initialGrid.map((c) => [...c]);
    }
    if (this.art) void this.init().catch(() => this.art?.onLoad(false));
    else void this.init();
  }

  private async init(): Promise<void> {
    if (this.destroyed) return;
    const rect = this.hostEl.getBoundingClientRect();
    this.width = Math.max(260, Math.round(rect.width || 420));
    this.height = Math.max(165, Math.round(rect.height || 260));

    const app = new Application();
    try {
      await app.init({
        width: this.width,
        height: this.height,
        backgroundAlpha: 0,
        antialias: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
        preference: 'webgl',
      });
    } catch {
      this.art?.onLoad(false);
      return;
    }

    if (this.destroyed) {
      app.destroy(true, { children: true });
      return;
    }

    this.app = app;
    const canvas = app.canvas;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    this.hostEl.innerHTML = '';
    this.hostEl.appendChild(canvas);

    this.initProceduralTextures();
    if (this.art) {
      await this.loadSymbolTextures();
      if (this.destroyed) return;
    }

    this.holdLayer.visible = false;
    app.stage.addChild(
      this.boardBg,
      this.baseLayer,
      this.paylineGfx,
      this.holdLayer,
      this.fxLayer,
    );

    this.computeLayoutMetrics();
    this.buildBaseReels();
    this.buildHoldBoard();
    this.initParticlePool(200);
    this.redrawBoardBackdrop();
    this.applyBaseGridImmediate(this.currentGrid);

    this.ready = true;

    if (this.mode === 'hold' && this.activeHoldState) {
      this.enterHoldMode(this.activeHoldState);
    }

    app.ticker.add((ticker) => {
      const dt = Math.min(0.05, ticker.deltaMS / 1000);
      this.update(dt);
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize();
      });
      this.resizeObserver.observe(this.hostEl);
    }

    if (this.art) {
      this.art.onLoad(this.symbolTextures.size === ROCKET_ALL_SYMBOLS.length && this.coinGoldTex !== Texture.WHITE);
    } else {
      void this.loadSymbolTextures();
    }
  }

  private initProceduralTextures(): void {
    this.goldGlowTex = createPyroGlowTexture(ROCKET_GOLD, 128);
    this.purpleGlowTex = createPyroGlowTexture(ROCKET_PALETTE.purple.main, 128);
    this.redGlowTex = createPyroGlowTexture(ROCKET_PALETTE.red.main, 128);
    this.greenGlowTex = createPyroGlowTexture(ROCKET_PALETTE.green.main, 128);
    this.sparkTex = createElectricSparkTexture(64);
    this.starTex = createFireworkStarTexture(80);
    this.cometTex = createCometStreakTexture(96, 24);
    if (this.art) return;
    this.coinGoldTex = createFallbackGoldMedallion('', '#FFE58A', '#C97B0C', 192);

    // Permanent luxury obsidian-and-24K-gold sculpted royals
    this.symbolTextures.set('A', createObsidianGoldRoyalTexture('A', 224));
    this.symbolTextures.set('K', createObsidianGoldRoyalTexture('K', 224));
    this.symbolTextures.set('Q', createObsidianGoldRoyalTexture('Q', 224));
    this.symbolTextures.set('J', createObsidianGoldRoyalTexture('J', 224));

    const fallbacks: Array<[RocketSymbolId, string, string, string]> = [
      ['WILD', 'WILD', '#FFE58A', '#D97706'],
      ['DRUM', 'DRUM', '#FDA4AF', '#9F1239'],
      ['FROG', 'FROG', '#FDE047', '#B45309'],
      ['FAN', 'FAN', '#FDBA74', '#9A3412'],
      ['ENVELOPE', 'LUCKY', '#FB7185', '#881337'],
      ['WHEEL', 'WHEEL', '#FDE047', '#BE123C'],
      ['ROCKET_PURPLE', 'ULTRA', '#E879F9', '#6B21A8'],
      ['ROCKET_RED', 'DOUBLE', '#FB7185', '#9F1239'],
      ['ROCKET_GREEN', 'EXTRA', '#4ADE80', '#047857'],
    ];
    for (const [id, label, top, bot] of fallbacks) {
      this.symbolTextures.set(id, createFallbackGoldMedallion(label, top, bot, 192));
    }
  }

  private async loadSymbolTextures(): Promise<void> {
    const loads: Array<Promise<void>> = [
      loadTextureSafe(this.art?.coin ?? ROCKET_ASSETS.coinGold).then((tex) => {
        if (tex && !this.destroyed) {
          this.coinGoldTex = tex;
          this.refreshHoldCoinSprites();
        }
      }),
      ...(Object.entries(this.art?.symbols ?? SYMBOL_IMAGE_URL) as Array<[RocketSymbolId, string]>).map(
        ([sym, url]) =>
          loadTextureSafe(url).then((tex) => {
            if (tex && !this.destroyed) {
              this.symbolTextures.set(sym, tex);
              this.refreshBaseSymbolTextures();
              if (sym === 'WHEEL') this.refreshHoldCoinSprites();
            }
          }),
      ),
    ];
    await Promise.allSettled(loads);
  }

  private computeLayoutMetrics(): void {
    const basePadX = Math.max(5, Math.round(this.width * 0.016));
    const basePadY = Math.max(4, Math.round(this.height * 0.015));
    this.gapX = Math.max(4, Math.round(this.width * 0.013));
    this.gapY = Math.max(4, Math.round(Math.min(this.width, this.height) * 0.014));

    const rawCellW = (this.width - basePadX * 2 - this.gapX * (COLS - 1)) / COLS;
    const rawCellH = (this.height - basePadY * 2 - this.gapY * (ROWS - 1)) / ROWS;

    // Aspect-locked 5x3 grid: zero stretched vertical gaps on tall foldables/WebViews
    let cellW = rawCellW;
    let cellH = Math.min(rawCellH, cellW * 1.16);
    if (cellW > cellH * 1.45) {
      cellW = cellH * 1.45;
    }

    this.cellW = Math.max(24, cellW);
    this.cellH = Math.max(24, cellH);
    this.gridW = this.cellW * COLS + this.gapX * (COLS - 1);
    this.gridH = this.cellH * ROWS + this.gapY * (ROWS - 1);
    this.framePadX = basePadX;
    this.framePadY = basePadY;

    this.padX = Math.max(basePadX, Math.floor((this.width - this.gridW) * 0.5));
    this.padY = Math.max(basePadY, Math.floor((this.height - this.gridH) * 0.5));
  }

  private getCellCenter(col: number, row: number): { x: number; y: number } {
    return {
      x: this.padX + col * (this.cellW + this.gapX) + this.cellW * 0.5,
      y: this.padY + row * (this.cellH + this.gapY) + this.cellH * 0.5,
    };
  }

  private redrawBoardBackdrop(): void {
    const g = this.boardBg;
    g.clear();

    const frameX = Math.max(0, this.padX - this.framePadX);
    const frameY = Math.max(0, this.padY - this.framePadY);
    const frameW = Math.min(this.width - frameX * 2, this.gridW + this.framePadX * 2);
    const frameH = Math.min(this.height - frameY * 2, this.gridH + this.framePadY * 2);

    if (this.mode === 'base') {
      // High-contrast dark obsidian-crimson luxury Vegas reel housing framed in 24K gold!
      g.roundRect(frameX, frameY, frameW, frameH, 12);
      g.fill({ color: 0x0d0610, alpha: 0.98 });
      g.stroke({ color: 0xd99b26, width: 2.2, alpha: 0.92 });

      for (let c = 0; c < COLS; c += 1) {
        const x = this.padX + c * (this.cellW + this.gapX);
        const colColor = this.art?.columnColors[c % 2] ?? (c % 2 === 0 ? 0x120814 : 0x190b1a);
        g.roundRect(x, this.padY, this.cellW, this.gridH, this.art ? this.cellW * 0.32 : 8);
        g.fill({ color: colColor, alpha: 1 });
        g.stroke({ color: 0x6b471a, width: 1.2, alpha: 0.65 });
      }

      // Gleaming antique 24K gold column dividers
      for (let c = 0; c < COLS - 1; c += 1) {
        const divX = this.padX + (c + 1) * this.cellW + c * this.gapX + this.gapX * 0.5;
        g.moveTo(divX, this.padY + 6);
        g.lineTo(divX, this.padY + this.gridH - 6);
        g.stroke({ color: this.art?.divider ?? ROCKET_GOLD, width: 2, alpha: 0.62 });
      }
    } else {
      // Blazing Imperial Obsidian-Crimson Pyro Hold & Win Vault!
      g.roundRect(frameX, frameY, frameW, frameH, 12);
      g.fill({ color: 0x1a0611, alpha: 0.99 });
      g.roundRect(frameX + 2, frameY + 2, Math.max(10, frameW - 4), Math.max(10, frameH - 4), 10);
      g.stroke({ color: ROCKET_GOLD, width: 2.6, alpha: 0.96 });
    }
  }

  private buildBaseReels(): void {
    this.baseLayer.removeChildren();
    this.baseCols = [];

    for (let c = 0; c < COLS; c += 1) {
      const colRoot = new Container();
      const colX = this.padX + c * (this.cellW + this.gapX);

      const mask = new Graphics();
      mask.roundRect(colX, this.padY, this.cellW, this.gridH, 8);
      mask.fill({ color: 0xffffff });

      const strip = new Container();
      strip.mask = mask;
      const roll = this.art?.festival && !this.reducedMotion
        ? {
            blur: new BlurFilter({ strengthX: 0, strengthY: 3, quality: 1, kernelSize: 5 }),
            duration: 0, brake: 0, steps: 0, position: 0,
          }
        : undefined;
      if (roll) {
        roll.blur.enabled = false;
        strip.filters = [roll.blur];
      }
      colRoot.addChild(mask, strip);
      this.baseLayer.addChild(colRoot);

      const slots: BaseCellVisual[] = [];
      for (let s = 0; s < ROWS + 2; s += 1) {
        const sym: RocketSymbolId =
          s >= 1 && s <= ROWS
            ? this.currentGrid[c][s - 1]
            : SPIN_POOL[(c * 3 + s) % SPIN_POOL.length];
        const cell = this.createBaseCellVisual(sym);
        strip.addChild(cell.container);
        slots.push(cell);
      }

      this.baseCols.push({
        roll,
        col: c,
        mask,
        strip,
        slots,
        state: 'idle',
        scrollOffset: 0,
        velocity: 0,
        spinTimeLeft: 0,
        stopElapsed: 0,
        stopDuration: 0.28,
        targetSymbols: [
          this.currentGrid[c][0],
          this.currentGrid[c][1],
          this.currentGrid[c][2],
        ],
        stopNotified: true,
      });
    }

    this.layoutBaseReels();
  }

  private createBaseCellVisual(sym: RocketSymbolId): BaseCellVisual {
    const container = new Container();
    const bgCard = new Graphics();
    const glow = new Sprite(this.goldGlowTex);
    glow.anchor.set(0.5);
    glow.alpha = 0;
    glow.blendMode = 'add';

    const tex = this.symbolTextures.get(sym) ?? Texture.WHITE;
    const sprite = new Sprite(tex);
    sprite.anchor.set(0.5);

    container.addChild(bgCard, glow, sprite);
    return {
      container,
      bgCard,
      glow,
      sprite,
      symbol: sym,
      highlightPulse: 0,
      highlightColor: ROCKET_GOLD,
      isHighlighted: false,
    };
  }

  private setBaseCellSymbol(cell: BaseCellVisual, sym: RocketSymbolId): void {
    cell.symbol = sym;
    const tex = this.symbolTextures.get(sym) ?? Texture.WHITE;
    cell.sprite.texture = tex;
    this.fitSpriteInCell(cell.sprite, 0.9);
    this.drawBaseCellFrame(cell);
  }

  private drawBaseCellFrame(cell: BaseCellVisual): void {
    const g = cell.bgCard;
    g.clear();
    const hw = this.cellW * 0.46;
    const hh = this.cellH * 0.46;

    // Let the vinyl silhouette and the metal rim read against the dark reel.
    if (this.art?.festival && cell.symbol.startsWith('ROCKET_')) {
      const tint = cell.symbol === 'ROCKET_GREEN' ? 0x31ffc0 : cell.symbol === 'ROCKET_RED' ? 0xff3986 : 0xc777ff;
      g.circle(0, 0, hw * 0.99).stroke({ color: tint, width: 1.6, alpha: 0.86 });
      return;
    }

    if (cell.symbol === 'ROCKET_PURPLE') {
      g.roundRect(-hw, -hh, hw * 2, hh * 2, 10);
      g.fill({ color: 0x3b0764, alpha: 0.56 });
      g.stroke({ color: 0xd946ef, width: 2, alpha: 0.92 });
    } else if (cell.symbol === 'ROCKET_RED') {
      g.roundRect(-hw, -hh, hw * 2, hh * 2, 10);
      g.fill({ color: 0x5f0718, alpha: 0.58 });
      g.stroke({ color: 0xff2e4d, width: 2, alpha: 0.94 });
    } else if (cell.symbol === 'ROCKET_GREEN') {
      g.roundRect(-hw, -hh, hw * 2, hh * 2, 10);
      g.fill({ color: 0x053d24, alpha: 0.56 });
      g.stroke({ color: 0x10f28a, width: 2, alpha: 0.92 });
    } else if (cell.symbol === 'WILD' || cell.symbol === 'WHEEL') {
      g.roundRect(-hw, -hh, hw * 2, hh * 2, 10);
      g.fill({ color: 0x422006, alpha: 0.5 });
      g.stroke({ color: ROCKET_GOLD, width: 2, alpha: 0.92 });
    }
  }

  private fitSpriteInCell(sprite: Sprite, fillRatio: number): void {
    const tw = Math.max(1, sprite.texture.width);
    const th = Math.max(1, sprite.texture.height);
    const maxW = this.cellW * fillRatio;
    const maxH = this.cellH * fillRatio;
    const scale = Math.min(maxW / tw, maxH / th);
    sprite.scale.set(scale);
  }

  private layoutBaseReels(): void {
    const pitchY = this.cellH + this.gapY;
    for (const track of this.baseCols) {
      const colX = this.padX + track.col * (this.cellW + this.gapX);
      track.mask.clear();
      track.mask.roundRect(colX, this.padY, this.cellW, this.gridH, 8);
      track.mask.fill({ color: 0xffffff });

      const cx = colX + this.cellW * 0.5;
      for (let s = 0; s < track.slots.length; s += 1) {
        const cell = track.slots[s];
        const cy = this.padY + (s - 1) * pitchY + this.cellH * 0.5 + track.scrollOffset;
        cell.container.position.set(cx, cy);
        this.fitSpriteInCell(cell.sprite, 0.9);
        const glowFit = (Math.min(this.cellW, this.cellH) * 1.24) / Math.max(1, cell.glow.texture.width);
        cell.glow.scale.set(glowFit);
        this.drawBaseCellFrame(cell);
      }
    }
  }

  private refreshBaseSymbolTextures(): void {
    for (const track of this.baseCols) {
      for (const cell of track.slots) {
        this.setBaseCellSymbol(cell, cell.symbol);
      }
    }
  }

  // ============================================================================
  // 15-CELL MANUAL HOLD & WIN PYRO VAULT
  // ============================================================================

  private buildHoldBoard(): void {
    this.holdLayer.removeChildren();
    this.holdCells = [];

    for (let c = 0; c < COLS; c += 1) {
      const colArr: HoldCellVisual[] = [];
      for (let r = 0; r < ROWS; r += 1) {
        const root = new Container();
        const slotFrame = new Graphics();
        const suspenseFrame = new Graphics();
        suspenseFrame.visible = false;

        // Per-cell masked reel spinner (ONLY empty slots spin during manual Hold respin!)
        const spinContainer = new Container();
        const spinMask = new Graphics();
        const spinGhostA = new Sprite(this.coinGoldTex);
        const spinGhostB = new Sprite(this.sparkTex);
        spinGhostA.anchor.set(0.5);
        spinGhostB.anchor.set(0.5);
        spinGhostA.alpha = 0.65;
        spinGhostB.alpha = 0.5;
        spinContainer.addChild(spinGhostA, spinGhostB);
        spinContainer.mask = spinMask;
        spinContainer.visible = false;

        // Massive gleaming 24K coin + ultra-bold numbered value assembly
        const coinWrap = new Container();
        coinWrap.visible = false;
        const coinHalo = new Sprite(this.goldGlowTex);
        coinHalo.anchor.set(0.5);
        coinHalo.blendMode = 'add';
        coinHalo.alpha = 0.72;

        const coinSprite = new Sprite(this.coinGoldTex);
        coinSprite.anchor.set(0.5);

        const badgePill = new Graphics();
        const badgeText = new Text({
          text: '',
          style: new TextStyle({
            fontFamily: '"Kanit", "Trebuchet MS", system-ui, sans-serif',
            fontSize: 11,
            fontWeight: '900',
            fill: '#FFFCE8',
            stroke: { color: '#24060A', width: 3.5 },
            align: 'center',
          }),
        });
        badgeText.anchor.set(0.5);

        const valueText = new Text({
          text: '',
          style: new TextStyle({
            fontFamily: '"Kanit", "Trebuchet MS", system-ui, sans-serif',
            fontSize: 20,
            fontWeight: '900',
            fill: '#FFFDF0',
            stroke: { color: '#330A02', width: 5 },
            dropShadow: {
              color: '#140301',
              blur: 3,
              distance: 2,
              angle: Math.PI / 2,
            },
            align: 'center',
          }),
        });
        valueText.anchor.set(0.5);

        coinWrap.addChild(coinHalo, coinSprite, badgePill, badgeText, valueText);
        root.addChild(slotFrame, suspenseFrame, spinMask, spinContainer, coinWrap);
        this.holdLayer.addChild(root);

        colArr.push({
          col: c,
          row: r,
          root,
          slotFrame,
          suspenseFrame,
          spinContainer,
          spinMask,
          spinGhostA,
          spinGhostB,
          coinWrap,
          coinHalo,
          coinSprite,
          badgePill,
          badgeText,
          valueText,
          lockedData: null,
          spinning: false,
          spinElapsed: 0,
          spinDuration: 0.55,
          spinSpeed: 460,
          spinOffset: 0,
          suspenseMode: false,
          lockPopTime: 0,
          boostFlashTime: 0,
          pendingResult: null,
          resolved: true,
        });
      }
      this.holdCells.push(colArr);
    }

    this.layoutHoldBoard();
  }

  private layoutHoldBoard(): void {
    const hw = this.cellW * 0.48;
    const hh = this.cellH * 0.48;

    for (let c = 0; c < COLS; c += 1) {
      for (let r = 0; r < ROWS; r += 1) {
        const cell = this.holdCells[c]?.[r];
        if (!cell) continue;
        const center = this.getCellCenter(c, r);
        cell.root.position.set(center.x, center.y);

        cell.slotFrame.clear();
        cell.slotFrame.roundRect(-hw, -hh, hw * 2, hh * 2, 10);
        cell.slotFrame.fill({ color: 0x100511, alpha: 0.92 });
        cell.slotFrame.stroke({ color: 0x8f621d, width: 1.8, alpha: 0.72 });

        cell.spinMask.clear();
        cell.spinMask.roundRect(-hw + 2, -hh + 2, (hw - 2) * 2, (hh - 2) * 2, 8);
        cell.spinMask.fill({ color: 0xffffff });

        this.fitSpriteInCell(cell.spinGhostA, 0.74);
        this.fitSpriteInCell(cell.spinGhostB, 0.58);

        const haloFit = (Math.min(this.cellW, this.cellH) * 1.24) / Math.max(1, cell.coinHalo.texture.width);
        cell.coinHalo.scale.set(haloFit);

        if (cell.lockedData) {
          this.renderHoldCellVisual(cell, cell.lockedData, this.activeHoldState?.bet ?? 10);
        }
      }
    }
  }

  private refreshHoldCoinSprites(): void {
    const bet = this.activeHoldState?.bet ?? 10;
    for (let c = 0; c < COLS; c += 1) {
      for (let r = 0; r < ROWS; r += 1) {
        const cell = this.holdCells[c]?.[r];
        if (!cell) continue;
        cell.spinGhostA.texture = this.coinGoldTex;
        this.fitSpriteInCell(cell.spinGhostA, 0.74);
        if (cell.lockedData) {
          this.renderHoldCellVisual(cell, cell.lockedData, bet);
        }
      }
    }
  }

  private renderHoldCellVisual(cell: HoldCellVisual, data: HoldCellState, bet: number): void {
    cell.lockedData = data;
    cell.coinWrap.visible = true;
    cell.spinContainer.visible = false;

    const isWheel = data.kind === 'wheel';
    const tex = isWheel
      ? (this.symbolTextures.get('WHEEL') ?? this.coinGoldTex)
      : this.coinGoldTex;
    cell.coinSprite.texture = tex;
    this.fitSpriteInCell(cell.coinSprite, 0.9);

    const kindStyle: Record<
      HoldCellState['kind'],
      { halo: Texture; pill: number; border: number; label: string; showVal: boolean; tint: number }
    > = {
      cash: {
        halo: this.goldGlowTex,
        pill: 0x7e22ce,
        border: ROCKET_GOLD,
        label: data.boosted ? 'BOOSTED' : '',
        showVal: true,
        tint: data.boosted ? 0xfff7c2 : 0xffffff,
      },
      mini: {
        halo: this.greenGlowTex,
        pill: 0x047857,
        border: 0x4ade80,
        label: 'MINI',
        showVal: true,
        tint: 0xd1fae5,
      },
      minor: {
        halo: this.goldGlowTex,
        pill: 0x0369a1,
        border: 0x7dd3fc,
        label: 'MINOR',
        showVal: true,
        tint: 0xe0f2fe,
      },
      major: {
        halo: this.redGlowTex,
        pill: 0xbe123c,
        border: 0xff2e4d,
        label: 'MAJOR',
        showVal: true,
        tint: 0xffe4e6,
      },
      collector: {
        halo: this.redGlowTex,
        pill: 0x9f1239,
        border: 0xff2e4d,
        label: 'COLLECT',
        showVal: true,
        tint: 0xfecdd3,
      },
      wheel: {
        halo: this.goldGlowTex,
        pill: 0x9333ea,
        border: ROCKET_GOLD,
        label: 'WHEEL',
        showVal: false,
        tint: 0xffffff,
      },
      boost: {
        halo: this.purpleGlowTex,
        pill: 0x7e22ce,
        border: 0xe879f9,
        label: '×2 BOOST',
        showVal: data.mult > 0,
        tint: 0xf5d0fe,
      },
    };

    const st = kindStyle[data.kind];
    cell.coinHalo.texture = st.halo;
    cell.coinSprite.tint = st.tint;

    // HUGE ULTRA-BOLD HIGH-CONTRAST VALUES (readable at a glance like Rising Rockets!)
    const minDim = Math.min(this.cellW, this.cellH);
    const valFontSize = Math.max(14, Math.min(38, Math.round(minDim * 0.27)));
    const badgeFontSize = Math.max(9.5, Math.min(18, Math.round(minDim * 0.145)));

    cell.badgePill.clear();
    if (st.label) {
      const pw = Math.min(this.cellW * 0.88, Math.max(64, minDim * 0.86));
      const ph = Math.max(16, Math.round(minDim * 0.23));
      const py = st.showVal ? -this.cellH * 0.26 : this.cellH * 0.2;
      cell.badgePill.roundRect(-pw * 0.5, py - ph * 0.5, pw, ph, 6);
      cell.badgePill.fill({ color: st.pill, alpha: 0.96 });
      cell.badgePill.stroke({ color: ROCKET_GOLD_BRIGHT, width: 1.6, alpha: 0.96 });
      cell.badgeText.text = st.label;
      cell.badgeText.style.fontSize = badgeFontSize;
      if (this.art?.festival) {
        cell.badgeText.scale.set(1);
        cell.badgeText.scale.set(Math.min(1, (pw - 5) / Math.max(1, cell.badgeText.width)));
      }
      cell.badgeText.position.set(0, py);
      cell.badgeText.visible = true;
    } else {
      cell.badgeText.visible = false;
    }

    if (st.showVal) {
      cell.valueText.text = formatCoinCredit(data.mult, bet);
      cell.valueText.style.fontSize = valFontSize;
      if (this.art?.festival) {
        cell.valueText.scale.set(1);
        cell.valueText.scale.set(Math.min(1.11, this.cellW * 0.87 / Math.max(1, cell.valueText.width)));
      }
      cell.valueText.position.set(0, st.label ? this.cellH * 0.14 : 0);
      cell.valueText.visible = true;
    } else {
      cell.valueText.visible = false;
    }

    const hw = this.cellW * 0.48;
    const hh = this.cellH * 0.48;
    cell.slotFrame.clear();
    cell.slotFrame.roundRect(-hw, -hh, hw * 2, hh * 2, 10);
    cell.slotFrame.fill({ color: 0x260917, alpha: 0.95 });
    cell.slotFrame.stroke({ color: st.border, width: 2.3, alpha: 0.96 });
  }

  private initParticlePool(count: number): void {
    for (let i = 0; i < count; i += 1) {
      const sp = new Sprite(this.sparkTex);
      sp.anchor.set(0.5);
      sp.visible = false;
      this.fxLayer.addChild(sp);
      this.particles.push({
        sprite: sp,
        vx: 0,
        vy: 0,
        gravity: 0,
        rotSpeed: 0,
        alignVelocity: false,
        life: 0,
        maxLife: 1,
        startScale: 0.35,
        endScale: 0.02,
        active: false,
      });
    }
  }

  // ============================================================================
  // PUBLIC CONTROLLER API
  // ============================================================================

  public resize(): void {
    if (!this.app || this.destroyed) return;
    const rect = this.hostEl.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(160, Math.round(rect.height));
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.app.renderer.resize(w, h);
    this.computeLayoutMetrics();
    this.redrawBoardBackdrop();
    this.layoutBaseReels();
    this.layoutHoldBoard();
    this.drawActivePaylines();
  }

  public getCellNormX(col: number): number {
    return this.getCellCenter(col, 0).x / Math.max(1, this.width);
  }

  public setBaseGrid(grid: RocketGrid): void {
    this.currentGrid = grid.map((c) => [...c]);
    if (this.ready) {
      this.applyBaseGridImmediate(this.currentGrid);
    }
  }

  private applyBaseGridImmediate(grid: RocketGrid): void {
    for (let c = 0; c < COLS; c += 1) {
      const track = this.baseCols[c];
      if (!track) continue;
      track.state = 'idle';
      track.scrollOffset = 0;
      track.velocity = 0;
      for (let r = 0; r < ROWS; r += 1) {
        const sym = grid[c]?.[r] ?? 'A';
        const slot = track.slots[r + 1];
        if (slot) {
          this.setBaseCellSymbol(slot, sym);
          slot.container.scale.set(1);
          slot.isHighlighted = false;
          slot.glow.alpha = 0;
        }
      }
    }
    this.layoutBaseReels();
  }

  public spinBaseGrid(targetGrid: RocketGrid, opts: RocketBaseSpinOptions = {}): Promise<void> {
    this.currentGrid = targetGrid.map((c) => [...c]);
    if (!this.ready || this.destroyed) return Promise.resolve();

    if (this.mode !== 'base') {
      this.exitHoldMode(targetGrid);
    }

    this.clearHighlights();
    this.skipRequested = false;
    this.activeBaseOnColStop = opts.onColumnStop ?? null;

    if (this.activeBaseResolve) {
      this.activeBaseResolve();
      this.activeBaseResolve = null;
    }

    return new Promise<void>((resolve) => {
      this.activeBaseResolve = resolve;
      const turbo = Boolean(opts.turbo || this.reducedMotion);
      this.tease = opts.anticipate && !this.reducedMotion ? (turbo ? 0.42 : 1.15) : 0;
      const baseDur = turbo ? 0.22 : 0.46;
      const stagger = turbo ? 0.065 : 0.135;
      const speed = (this.cellH + this.gapY) * (turbo ? 22 : 16.5);

      for (let c = 0; c < COLS; c += 1) {
        const track = this.baseCols[c];
        track.state = 'spinning';
        track.velocity = speed;
        track.scrollOffset = 0;
        track.spinTimeLeft = baseDur + c * stagger + (c === COLS - 1 ? this.tease : 0);
        track.stopElapsed = 0;
        track.stopDuration = turbo ? 0.14 : 0.25;
        if (this.art?.festival) {
          const roll = track.roll;
          if (roll) {
            // One sixteenth per landing at 128 BPM. The final tease replaces its beat.
            const step = (60 / 128) / (turbo ? 8 : 4);
            const crawl = c === COLS - 1 ? this.tease : 0;
            roll.duration = step * (4 + c) + (crawl ? crawl - step : 0);
            roll.brake = crawl || 0.065;
            roll.position = 0;
            const travel = this.rollDistance(roll.duration, roll.duration, roll.brake);
            roll.steps = Math.max(4, Math.round(travel * (turbo ? 23 : 17)));
            track.velocity = roll.steps / travel;
            track.spinTimeLeft = roll.duration;
            track.stopDuration = turbo ? 0.1 : 0.18;
          } else {
            track.spinTimeLeft = 0.12;
          }
        }
        track.stopNotified = false;
        track.targetSymbols = [
          targetGrid[c][0],
          targetGrid[c][1],
          targetGrid[c][2],
        ];
      }
    });
  }

  public highlightWinLines(winLines: RocketWinLine[]): void {
    this.activeWinLines = winLines;
    this.lineAge = 0;
    this.lineIndex = -1;

    for (const track of this.baseCols) {
      for (const slot of track.slots) {
        slot.isHighlighted = false;
        slot.glow.alpha = 0;
      }
    }

    for (let i = 0; i < winLines.length; i += 1) {
      const line = winLines[i];
      const color = parseHexColor(ROCKET_PAYLINE_COLORS[i % ROCKET_PAYLINE_COLORS.length], ROCKET_GOLD);
      for (const pos of line.positions) {
        const slot = this.baseCols[pos.col]?.slots[pos.row + 1];
        if (slot) {
          if (this.art?.festival && slot.isHighlighted) continue;
          slot.isHighlighted = true;
          slot.highlightColor = color;
          slot.highlightPulse = 0;
          const center = this.getCellCenter(pos.col, pos.row);
          this.spawnSparkBurst(center.x, center.y, color, 10);
        }
      }
    }

    this.drawActivePaylines();
  }

  public highlightRocketCells(events: RocketFlyEvent[]): void {
    for (const ev of events) {
      const slot = this.baseCols[ev.col]?.slots[ev.row + 1];
      if (!slot) continue;
      const pal = ROCKET_PALETTE[ev.id];
      slot.isHighlighted = true;
      slot.highlightColor = pal.main;
      slot.glow.texture =
        ev.id === 'purple'
          ? this.purpleGlowTex
          : ev.id === 'red'
            ? this.redGlowTex
            : this.greenGlowTex;
      const center = this.getCellCenter(ev.col, ev.row);
      this.spawnSparkBurst(center.x, center.y, pal.bright, 14);
    }
  }

  public clearHighlights(): void {
    this.activeWinLines = [];
    this.paylineGfx.clear();
    for (const track of this.baseCols) {
      for (const slot of track.slots) {
        slot.isHighlighted = false;
        slot.glow.alpha = 0;
        slot.container.scale.set(1);
        if (this.art?.festival) {
          slot.container.alpha = 1;
          slot.glow.texture = this.goldGlowTex;
          slot.highlightPulse = 0;
        }
      }
    }
  }

  // ============================================================================
  // 15-CELL MANUAL HOLD & WIN PUBLIC API
  // ============================================================================

  public enterHoldMode(state: HoldAndWinState): void {
    this.mode = 'hold';
    this.activeHoldState = state;
    if (!this.ready) return;

    this.clearHighlights();
    this.baseLayer.visible = false;
    this.paylineGfx.visible = false;
    this.holdLayer.visible = true;
    this.redrawBoardBackdrop();
    this.renderHoldBoard(state);
  }

  public renderHoldBoard(state: HoldAndWinState): void {
    this.activeHoldState = state;
    if (!this.ready) return;

    const hw = this.cellW * 0.48;
    const hh = this.cellH * 0.48;

    for (let c = 0; c < COLS; c += 1) {
      for (let r = 0; r < ROWS; r += 1) {
        const visual = this.holdCells[c]?.[r];
        if (!visual) continue;
        const data = state.cells[c]?.[r] ?? null;
        visual.spinning = false;
        visual.suspenseMode = false;
        visual.suspenseFrame.visible = false;
        visual.spinContainer.visible = false;
        visual.resolved = true;
        visual.pendingResult = null;

        if (data) {
          this.renderHoldCellVisual(visual, data, state.bet);
          if (data.justLanded) {
            visual.lockPopTime = 0.44;
          }
        } else {
          visual.lockedData = null;
          visual.coinWrap.visible = false;
          visual.slotFrame.clear();
          visual.slotFrame.roundRect(-hw, -hh, hw * 2, hh * 2, 10);
          visual.slotFrame.fill({ color: 0x100511, alpha: 0.92 });
          visual.slotFrame.stroke({ color: 0x8f621d, width: 1.8, alpha: 0.72 });
        }
      }
    }
  }

  public spinManualHoldStep(
    stepResult: HoldRespinStepResult,
    opts: RocketHoldStepAnimOptions = {},
  ): Promise<void> {
    const prevState = this.activeHoldState;
    this.activeHoldState = stepResult.state;

    if (!this.ready || this.destroyed) return Promise.resolve();
    if (this.mode !== 'hold') {
      this.enterHoldMode(stepResult.state);
    }

    this.skipRequested = false;
    if (this.activeHoldResolve) {
      this.activeHoldResolve();
      this.activeHoldResolve = null;
    }

    const prevLocked = prevState?.lockedCount ?? 0;
    const isSuspense = Boolean(
      opts.suspense ||
        (prevState && (prevState.respinsLeft <= 1 || prevState.lockedCount >= 12)),
    );

    const newByKey = new Map<string, HoldCellState>();
    for (const nc of stepResult.newCells) {
      newByKey.set(`${nc.col},${nc.row}`, nc);
    }

    return new Promise<void>((resolve) => {
      this.activeHoldResolve = resolve;
      this.pendingHoldStep = {
        result: stepResult,
        opts,
        lockedSoFar: prevLocked,
        postEffectsStarted: false,
      };

      let emptyIdx = 0;
      const baseDur = this.reducedMotion ? 0.16 : isSuspense ? 1.15 : 0.44;
      const stepStagger = this.reducedMotion ? 0.02 : isSuspense ? 0.12 : 0.046;

      for (let c = 0; c < COLS; c += 1) {
        for (let r = 0; r < ROWS; r += 1) {
          const cell = this.holdCells[c][r];
          if (cell.lockedData) continue;

          cell.spinning = true;
          cell.resolved = false;
          cell.spinElapsed = 0;
          cell.spinDuration = baseDur + emptyIdx * stepStagger;
          cell.spinSpeed = isSuspense ? 540 : 660;
          cell.spinOffset = Math.random() * this.cellH;
          const still = this.art?.festival && this.reducedMotion;
          if (this.art?.festival) {
            // Spread the suspense across the empty cells, including a lone last cell.
            const step = 60 / 144;
            const total = Math.max(1, COLS * ROWS - prevLocked);
            const fraction = total === 1 ? 1 : emptyIdx / (total - 1);
            cell.spinDuration = still ? 0.12 : isSuspense
              ? step * (2.5 + 3 * fraction)
              : step * (1 + emptyIdx / 8);
            cell.spinSpeed = this.cellH * (isSuspense ? 8 : 9);
          }
          cell.suspenseMode = isSuspense && !still;
          cell.suspenseFrame.visible = cell.suspenseMode;
          cell.spinContainer.visible = !still;
          cell.pendingResult = newByKey.get(`${c},${r}`) ?? null;
          emptyIdx += 1;
        }
      }

      if (emptyIdx === 0) {
        this.finishHoldPostEffects();
      }
    });
  }

  public updateHoldCoinValues(state: HoldAndWinState): void {
    this.activeHoldState = state;
    if (!this.ready || this.mode !== 'hold') return;

    for (let c = 0; c < COLS; c += 1) {
      for (let r = 0; r < ROWS; r += 1) {
        const cell = this.holdCells[c][r];
        const data = state.cells[c]?.[r] ?? null;
        if (data) {
          this.renderHoldCellVisual(cell, data, state.bet);
          cell.boostFlashTime = 0.54;
          cell.lockPopTime = 0.44;
          const center = this.getCellCenter(c, r);
          this.spawnSparkBurst(center.x, center.y, ROCKET_GOLD_BRIGHT, 10);
        }
      }
    }
  }

  public exitHoldMode(restoreGrid?: RocketGrid): void {
    this.mode = 'base';
    this.activeHoldState = null;
    this.pendingHoldStep = null;
    if (this.activeHoldResolve) {
      this.activeHoldResolve();
      this.activeHoldResolve = null;
    }
    if (!this.ready) return;

    this.holdLayer.visible = false;
    this.baseLayer.visible = true;
    this.paylineGfx.visible = true;
    this.redrawBoardBackdrop();
    if (restoreGrid) {
      this.setBaseGrid(restoreGrid);
    }
  }

  public skipCurrentSpin(): void {
    this.skipRequested = true;
    for (const track of this.baseCols) {
      if (track.state === 'spinning') {
        track.spinTimeLeft = 0;
      }
    }
    for (let c = 0; c < COLS; c += 1) {
      for (let r = 0; r < ROWS; r += 1) {
        const cell = this.holdCells[c]?.[r];
        if (cell && cell.spinning) {
          cell.spinElapsed = Math.max(cell.spinElapsed, cell.spinDuration - 0.01);
        }
      }
    }
  }

  // ============================================================================
  // 60FPS UPDATE LOOP
  // ============================================================================

  private update(dt: number): void {
    if (this.destroyed) return;
    this.clockSec += dt;

    if (this.mode === 'base') {
      this.updateBaseReels(dt);
      this.updateBaseHighlights(dt);
    } else {
      this.updateHoldCells(dt);
      this.updateVacuumOrbs(dt);
    }

    this.updateParticles(dt);
  }

  // Integral of acceleration, cruise and a cubic brake. Work in cells so resizing
  // or a late frame cannot change which symbol crosses the mask at the stop.
  private rollDistance(time: number, duration: number, brake: number): number {
    const ramp = 0.074;
    if (time < ramp) return time * time / (2 * ramp);
    const cruise = duration - brake;
    if (time <= cruise) return time - ramp / 2;
    const u = (time - cruise) / brake;
    return cruise - ramp / 2 + brake * (0.12 * u + 0.22 * (1 - (1 - u) ** 4));
  }

  private updateFestivalRoll(track: BaseColumnTrack, dt: number, pitch: number): boolean {
    const roll = track.roll;
    if (track.state === 'spinning') {
      track.spinTimeLeft = Math.max(0, track.spinTimeLeft - dt);
      if (roll && !this.skipRequested) {
        const t = roll.duration - track.spinTimeLeft;
        const position = track.spinTimeLeft
          ? Math.min(roll.steps, this.rollDistance(t, roll.duration, roll.brake) * track.velocity)
          : roll.steps;
        const speed = dt > 0 ? Math.min(1, (position - roll.position) / (dt * track.velocity)) : 0;
        for (let i = Math.floor(roll.position) + 1; i <= position; i += 1) {
          // Recycle just the outgoing cell. Feed the actual bottom, middle and
          // top symbols in sequence instead of cutting to a new grid on landing.
          const head = track.slots.pop()!;
          const remaining = roll.steps - i;
          const symbol = remaining >= 1 && remaining <= ROWS
            ? track.targetSymbols[remaining - 1]
            : SPIN_POOL[Math.floor(Math.random() * SPIN_POOL.length)];
          this.setBaseCellSymbol(head, symbol);
          track.slots.unshift(head);
        }
        roll.position = position;
        track.scrollOffset = (position % 1) * pitch;
        roll.blur.enabled = speed > 0.22;
        if (roll.blur.enabled) roll.blur.strengthY = Math.min(6, this.cellH * 0.055) * speed;
        for (const slot of track.slots) slot.container.scale.set(1 - speed * 0.022, 1 + speed * 0.053);
      }
      if (track.spinTimeLeft > 0) return true;
      if (roll) roll.blur.enabled = false;
      if (this.skipRequested || !roll) {
        for (let r = 0; r < ROWS; r += 1) this.setBaseCellSymbol(track.slots[r + 1], track.targetSymbols[r]);
      } else {
        const { x } = this.getCellCenter(track.col, ROWS - 1);
        this.spawnSparkBurst(x, this.padY + this.gridH - 4, this.art?.divider ?? ROCKET_GOLD, 5);
      }
      track.stopNotified = true;
      track.state = 'stopping';
      this.activeBaseOnColStop?.(track.col);
    }
    track.stopElapsed += dt;
    const p = roll && !this.skipRequested ? Math.min(1, track.stopElapsed / track.stopDuration) : 1;
    const spring = Math.sin(p * Math.PI * 2) * (1 - p) ** 2;
    track.scrollOffset = pitch * 0.084 * spring;
    for (const cell of track.slots) cell.container.scale.set(1 + spring * 0.05, 1 - spring * 0.12);
    if (p === 1) track.state = 'idle';
    return p < 1;
  }

  private updateBaseReels(dt: number): void {
    const pitchY = this.cellH + this.gapY;
    let anyActive = false;

    const final = this.baseCols[COLS - 1];
    const teasing = this.tease > 0 && final.state === 'spinning' && final.spinTimeLeft < this.tease;
    for (const track of this.baseCols) {
      if (this.art?.festival) {
        const targetAlpha = teasing && !this.skipRequested && track !== final ? 0.5 : 1;
        track.strip.alpha += (targetAlpha - track.strip.alpha) * Math.min(1, dt * 17);
        if (track.state === 'idle') continue;
        if (this.updateFestivalRoll(track, dt, pitchY)) anyActive = true;
      } else if (track.state === 'spinning') {
        anyActive = true;
        track.spinTimeLeft -= dt;
        const crawl = teasing && track === final ? 0.05 + 0.95 * (Math.max(0, track.spinTimeLeft) / this.tease) ** 3 : 1;
        track.scrollOffset += track.velocity * dt * crawl;

        while (track.scrollOffset >= pitchY) {
          track.scrollOffset -= pitchY;
          for (let s = track.slots.length - 1; s >= 1; s -= 1) {
            this.setBaseCellSymbol(track.slots[s], track.slots[s - 1].symbol);
          }
          const randSym = SPIN_POOL[Math.floor(Math.random() * SPIN_POOL.length)];
          this.setBaseCellSymbol(track.slots[0], randSym);
        }

        for (const slot of track.slots) {
          slot.container.scale.set(0.96, 1.07);
        }

        if (track.spinTimeLeft <= 0) {
          track.state = 'stopping';
          track.stopElapsed = 0;
          track.scrollOffset = -pitchY * 0.42;
          this.setBaseCellSymbol(track.slots[1], track.targetSymbols[0]);
          this.setBaseCellSymbol(track.slots[2], track.targetSymbols[1]);
          this.setBaseCellSymbol(track.slots[3], track.targetSymbols[2]);
          if (!track.stopNotified) {
            track.stopNotified = true;
            this.activeBaseOnColStop?.(track.col);
          }
        }
      } else if (track.state === 'stopping') {
        anyActive = true;
        track.stopElapsed += dt;
        const p = Math.min(1, track.stopElapsed / track.stopDuration);
        const eased = this.reducedMotion ? easeOutCubic(p) : easeOutBack(p, 1.65);
        track.scrollOffset = -pitchY * 0.42 * (1 - eased);

        const settleScaleY = p < 0.7 ? 1.04 - p * 0.08 : 1;
        const settleScaleX = 2 - settleScaleY;
        for (const slot of track.slots) {
          slot.container.scale.set(settleScaleX, settleScaleY);
        }

        if (p >= 1) {
          track.state = 'idle';
          track.scrollOffset = 0;
          for (const slot of track.slots) {
            slot.container.scale.set(1, 1);
          }
        }
      }

      if (!this.art?.festival && this.tease) track.strip.alpha = teasing && track !== final ? 0.46 : 1;
      const colX = this.padX + track.col * (this.cellW + this.gapX);
      const cx = colX + this.cellW * 0.5;
      for (let s = 0; s < track.slots.length; s += 1) {
        const cy = this.padY + (s - 1) * pitchY + this.cellH * 0.5 + track.scrollOffset;
        track.slots[s].container.position.set(cx, cy);
      }
    }

    if (!anyActive && this.activeBaseResolve) {
      const done = this.activeBaseResolve;
      this.activeBaseResolve = null;
      this.activeBaseOnColStop = null;
      done();
    }
  }

  private updateBaseHighlights(dt: number): void {
    if (this.art?.festival) {
      this.updateFestivalHighlights(dt);
      return;
    }
    if (this.activeWinLines.length > 0) {
      this.drawActivePaylines();
    }

    for (const track of this.baseCols) {
      if (track.state !== 'idle') continue;
      for (const slot of track.slots) {
        if (!slot.isHighlighted) continue;
        slot.highlightPulse += dt * 5.6;
        const wave = 0.5 + 0.5 * Math.sin(slot.highlightPulse);
        const sc = this.reducedMotion ? 1.04 : 1.02 + wave * 0.1;
        slot.container.scale.set(sc);
        slot.glow.alpha = 0.36 + wave * 0.54;
      }
    }
  }

  private updateFestivalHighlights(dt: number): void {
    this.lineAge += dt;
    const wins = this.activeWinLines.length;
    if (wins) {
      // Cycle all paid paths, one at a time. Keep all paying cells illuminated.
      const index = this.reducedMotion ? 0 : Math.floor(this.lineAge / 0.9375) % wins;
      if (this.lineIndex !== index) {
        this.lineIndex = index;
        this.drawActivePaylines();
      }
    }
    for (const track of this.baseCols) {
      if (track.state !== 'idle') continue;
      for (const slot of track.slots) {
        if (!slot.isHighlighted && !wins) continue;
        const alpha = slot.isHighlighted ? 1 : 0.48;
        slot.container.alpha = this.reducedMotion ? alpha :
          slot.container.alpha + (alpha - slot.container.alpha) * Math.min(1, dt * 16);
        if (!slot.isHighlighted) continue;
        slot.highlightPulse += dt;
        const age = Math.max(0, slot.highlightPulse - track.col * 0.052);
        const wave = this.reducedMotion ? 0 : Math.sin(age * Math.PI / (60 / 128));
        const hit = this.reducedMotion ? 0 : Math.sin(Math.min(1, age / 0.24) * Math.PI);
        slot.container.scale.set(1.015 + 0.065 * hit + 0.018 * wave);
        slot.glow.alpha = Math.min(1, 0.59 + hit * 0.42 + wave * 0.18);
      }
    }
  }

  private drawActivePaylines(): void {
    const g = this.paylineGfx;
    g.clear();
    if (this.mode !== 'base' || this.activeWinLines.length === 0) return;

    if (this.art?.festival) {
      const line = this.activeWinLines[Math.max(0, this.lineIndex)];
      // Edge-to-edge links keep the faces of winning symbols readable.
      const w = this.cellW * 0.96;
      const h = this.cellH * 0.94;
      for (const style of [
        { color: this.art.divider, width: 5, alpha: 0.66 },
        { color: 0xfff7d0, width: 1.7, alpha: 1 },
      ]) {
        let prev;
        for (const { col, row } of line.positions) {
          const { x, y } = this.getCellCenter(col, row);
          g.roundRect(x - w / 2, y - h / 2, w, h, 10).stroke(style);
          if (prev) {
            const mid = (prev.x + x) / 2;
            g.moveTo(prev.x + w / 2, prev.y)
              .bezierCurveTo(mid, prev.y, mid, y, x - w / 2, y)
              .stroke(style);
          }
          prev = { x, y };
        }
      }
      return;
    }

    const pulse = 0.7 + 0.3 * Math.sin(this.clockSec * 7);
    const maxLines = Math.min(this.activeWinLines.length, 5);

    for (let i = 0; i < maxLines; i += 1) {
      const line = this.activeWinLines[i];
      if (!line.positions.length) continue;
      const color = parseHexColor(ROCKET_PAYLINE_COLORS[i % ROCKET_PAYLINE_COLORS.length], ROCKET_GOLD);

      const first = this.getCellCenter(line.positions[0].col, line.positions[0].row);
      g.moveTo(first.x, first.y);
      for (let p = 1; p < line.positions.length; p += 1) {
        const pt = this.getCellCenter(line.positions[p].col, line.positions[p].row);
        g.lineTo(pt.x, pt.y);
      }
      g.stroke({ color, width: 7.5, alpha: 0.42 * pulse, cap: 'round', join: 'round' });

      g.moveTo(first.x, first.y);
      for (let p = 1; p < line.positions.length; p += 1) {
        const pt = this.getCellCenter(line.positions[p].col, line.positions[p].row);
        g.lineTo(pt.x, pt.y);
      }
      g.stroke({ color: 0xfffce8, width: 2.6, alpha: 0.94 * pulse, cap: 'round', join: 'round' });
    }
  }

  private updateHoldCells(dt: number): void {
    let anySpinning = false;
    const hw = this.cellW * 0.48;
    const hh = this.cellH * 0.48;

    for (let c = 0; c < COLS; c += 1) {
      for (let r = 0; r < ROWS; r += 1) {
        const cell = this.holdCells[c][r];

        if (cell.spinning) {
          anySpinning = true;
          cell.spinElapsed += dt;
          const p = Math.min(1, cell.spinElapsed / cell.spinDuration);

          const decel = cell.suspenseMode ? Math.pow(1 - p, 1.9) : 1 - p * 0.55;
          cell.spinOffset = (cell.spinOffset + cell.spinSpeed * Math.max(0.08, decel) * dt) % (this.cellH * 1.4);

          cell.spinGhostA.y = cell.spinOffset - this.cellH * 0.7;
          cell.spinGhostB.y = ((cell.spinOffset + this.cellH * 0.7) % (this.cellH * 1.4)) - this.cellH * 0.7;

          // Blazing molten-gold & crimson fiery suspense border + spark border shower!
          if (cell.suspenseMode) {
            const glowPulse = 0.5 + 0.5 * Math.sin(this.clockSec * 16 + c + r);
            cell.suspenseFrame.clear();
            cell.suspenseFrame.roundRect(-hw, -hh, hw * 2, hh * 2, 10);
            cell.suspenseFrame.stroke({
              color: glowPulse > 0.5 ? ROCKET_GOLD_BRIGHT : 0xff2e4d,
              width: 3.2 + glowPulse * 2.2,
              alpha: 0.72 + glowPulse * 0.28,
            });
            if (!this.reducedMotion && Math.random() < dt * 11) {
              const center = this.getCellCenter(c, r);
              const ang = Math.random() * Math.PI * 2;
              this.spawnParticle({
                x: center.x + Math.cos(ang) * hw * 0.85,
                y: center.y + Math.sin(ang) * hh * 0.85,
                vx: -Math.sin(ang) * 44,
                vy: Math.cos(ang) * 44 - 20,
                gravity: 60,
                life: 0.42,
                startScale: 0.28,
                endScale: 0.02,
                tint: Math.random() > 0.4 ? ROCKET_GOLD_BRIGHT : 0xff2e4d,
                tex: this.sparkTex,
                alignVelocity: false,
              });
            }
          }

          if (p >= 1 || this.skipRequested) {
            cell.spinning = false;
            cell.resolved = true;
            cell.spinContainer.visible = false;
            cell.suspenseMode = false;
            cell.suspenseFrame.visible = false;

            if (cell.pendingResult) {
              const landed = cell.pendingResult;
              cell.pendingResult = null;
              const bet = this.activeHoldState?.bet ?? 10;
              this.renderHoldCellVisual(cell, landed, bet);
              cell.lockPopTime = 0.48;

              const center = this.getCellCenter(c, r);
              const burstTint =
                landed.kind === 'boost'
                  ? ROCKET_PALETTE.purple.main
                  : landed.kind === 'collector' || landed.kind === 'major'
                    ? ROCKET_PALETTE.red.main
                    : ROCKET_GOLD_BRIGHT;
              this.spawnSparkBurst(center.x, center.y, burstTint, 20);

              if (this.pendingHoldStep) {
                this.pendingHoldStep.lockedSoFar += 1;
                this.pendingHoldStep.opts.onCoinLock?.(landed, this.pendingHoldStep.lockedSoFar);
              }
            }
          }
        }

        if (cell.lockedData && cell.coinWrap.visible) {
          if (this.art?.festival) {
            this.updateFestivalCoin(cell, dt);
            continue;
          }
          let sx = 1;
          let sy = 1;
          if (cell.lockPopTime > 0) {
            cell.lockPopTime = Math.max(0, cell.lockPopTime - dt);
            const u = 1 - cell.lockPopTime / 0.48;
            const bounce = Math.sin(u * Math.PI * 2.5) * Math.exp(-u * 4.5) * 0.28;
            sx = 1 + bounce;
            sy = 1 - bounce * 0.85;
          }
          if (cell.boostFlashTime > 0) {
            cell.boostFlashTime = Math.max(0, cell.boostFlashTime - dt);
            const bu = cell.boostFlashTime / 0.56;
            const pop = 1 + Math.sin(bu * Math.PI) * 0.3;
            sx *= pop;
            sy *= pop;
            cell.coinHalo.alpha = 0.72 + bu * 0.28;
          } else {
            cell.coinHalo.alpha = 0.44 + 0.24 * Math.sin(this.clockSec * 4 + c * 0.9 + r * 1.1);
          }
          cell.coinWrap.scale.set(sx, sy);
        }
      }
    }

    if (!anySpinning && this.pendingHoldStep && !this.pendingHoldStep.postEffectsStarted) {
      this.finishHoldPostEffects();
    }
  }

  private updateFestivalCoin(cell: HoldCellVisual, dt: number): void {
    const still = this.reducedMotion || this.skipRequested;
    cell.lockPopTime = still ? 0 : Math.max(0, cell.lockPopTime - dt);
    cell.boostFlashTime = still ? 0 : Math.max(0, cell.boostFlashTime - dt);
    const p = 1 - Math.min(1, cell.lockPopTime / 0.48);
    const kick = Math.sin(p * Math.PI * 3) * (1 - p) ** 3;
    const flare = Math.sin(Math.PI * Math.min(1, cell.boostFlashTime / 0.6));
    // Only the disc twists. The printed credit retains a level baseline.
    cell.coinSprite.rotation = kick * (cell.col % 2 ? -0.42 : 0.42);
    cell.coinWrap.scale.set(1 + 0.16 * kick + 0.09 * flare);
    const gleam = still ? 0 : Math.sin(this.clockSec * Math.PI * 2 * 144 / 60 - cell.col - cell.row);
    cell.coinHalo.alpha = Math.min(1, 0.51 + 0.12 * gleam + 0.46 * (1 - p + flare));
  }

  private finishHoldPostEffects(): void {
    const pending = this.pendingHoldStep;
    if (!pending) return;
    pending.postEffectsStarted = true;

    const { result, opts } = pending;
    const bet = result.state.bet;
    let delayMs = 80;

    // 1. Purple ULTRA SPINS Boost ×2 / ×3 electric violet-gold coin flash!
    if (result.boostedCoords.length > 0) {
      opts.onBoost?.();
      for (const b of result.boostedCoords) {
        const cell = this.holdCells[b.col]?.[b.row];
        const updated = result.state.cells[b.col]?.[b.row];
        if (cell && updated) {
          this.renderHoldCellVisual(cell, updated, bet);
          cell.boostFlashTime = 0.58;
          cell.lockPopTime = 0.48;
          const center = this.getCellCenter(b.col, b.row);
          this.spawnSparkBurst(center.x, center.y, ROCKET_PALETTE.purple.main, 22);
        }
      }
      delayMs = Math.max(delayMs, 380);
    }

    // 2. Red DOUBLE UP Collector blazing crimson-gold vacuum energy arcs!
    if (result.collectorEvents.length > 0) {
      opts.onCollector?.();
      for (const cev of result.collectorEvents) {
        const dst = this.getCellCenter(cev.col, cev.row);
        const collectorCell = this.holdCells[cev.col]?.[cev.row];
        const updatedCollector = result.state.cells[cev.col]?.[cev.row];
        if (this.art?.festival && (this.reducedMotion || this.skipRequested)) {
          if (collectorCell && updatedCollector) this.renderHoldCellVisual(collectorCell, updatedCollector, bet);
          continue;
        }

        cev.sources.forEach((srcPos, idx) => {
          const src = this.getCellCenter(srcPos.col, srcPos.row);
          const midX = (src.x + dst.x) * 0.5;
          const midY = Math.min(src.y, dst.y) - 36 - (idx % 3) * 10;
          const orb = new Sprite(this.starTex);
          orb.anchor.set(0.5);
          orb.tint = idx % 2 === 0 ? ROCKET_PALETTE.red.main : ROCKET_GOLD_BRIGHT;
          orb.scale.set(0.52);
          orb.blendMode = 'add';
          orb.position.set(src.x, src.y);
          this.fxLayer.addChild(orb);

          this.vacuumOrbs.push({
            sprite: orb,
            p0x: src.x,
            p0y: src.y,
            p1x: midX,
            p1y: midY,
            p2x: dst.x,
            p2y: dst.y,
            elapsed: -idx * 0.025,
            duration: this.reducedMotion ? 0.16 : 0.42,
            onArrive:
              idx === cev.sources.length - 1
                ? () => {
                    if (collectorCell && updatedCollector) {
                      this.renderHoldCellVisual(collectorCell, updatedCollector, bet);
                      collectorCell.boostFlashTime = 0.62;
                      collectorCell.lockPopTime = 0.5;
                      this.spawnSparkBurst(dst.x, dst.y, ROCKET_PALETTE.red.main, 28);
                    }
                  }
                : undefined,
          });
        });
      }
      delayMs = Math.max(delayMs, 640);
    }

    // 3. 15/15 GRAND JACKPOT 140-particle golden coin & firework starburst eruption!
    if (result.grandHit) {
      opts.onGrand?.();
      if (!this.art?.festival || (!this.reducedMotion && !this.skipRequested)) this.spawnGrandEruption();
      delayMs = Math.max(delayMs, 820);
    }

    const finalize = () => {
      if (this.destroyed) return;
      this.pendingHoldStep = null;
      const done = this.activeHoldResolve;
      this.activeHoldResolve = null;
      done?.();
    };

    if (typeof window !== 'undefined' && !this.skipRequested && !(this.art?.festival && this.reducedMotion)) {
      window.setTimeout(finalize, delayMs);
    } else {
      finalize();
    }
  }

  private spawnGrandEruption(): void {
    for (let c = 0; c < COLS; c += 1) {
      for (let r = 0; r < ROWS; r += 1) {
        const cell = this.holdCells[c]?.[r];
        if (cell) {
          cell.boostFlashTime = 0.9;
          cell.lockPopTime = 0.58;
        }
      }
    }

    const cx = this.padX + this.gridW * 0.5;
    const cy = this.padY + this.gridH * 0.52;
    const pyroColors = [ROCKET_GOLD_BRIGHT, 0xff2e4d, 0xc044ff, 0x10f28a];

    for (let i = 0; i < 140; i += 1) {
      const ang = -Math.PI * 0.92 + Math.random() * Math.PI * 0.84;
      const spd = 150 + Math.random() * 290;
      const roll = Math.random();
      const tex =
        roll < 0.34
          ? this.coinGoldTex
          : roll < 0.62
            ? this.starTex
            : roll < 0.84
              ? this.cometTex
              : this.sparkTex;
      const tint = tex === this.coinGoldTex ? 0xfffce8 : pyroColors[i % pyroColors.length];

      this.spawnParticle({
        x: cx + (Math.random() - 0.5) * this.gridW * 0.7,
        y: cy + (Math.random() - 0.5) * this.gridH * 0.35,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 70,
        gravity: 300,
        life: 1.05 + Math.random() * 0.8,
        startScale: tex === this.coinGoldTex ? 0.17 : 0.44,
        endScale: tex === this.coinGoldTex ? 0.1 : 0.04,
        tint,
        tex,
        alignVelocity: tex === this.cometTex,
      });
    }
  }

  private updateVacuumOrbs(dt: number): void {
    for (let i = this.vacuumOrbs.length - 1; i >= 0; i -= 1) {
      const orb = this.vacuumOrbs[i];
      orb.elapsed += dt;
      if (orb.elapsed < 0) continue;

      const t = Math.min(1, orb.elapsed / orb.duration);
      const u = easeOutCubic(t);
      const inv = 1 - u;

      const x = inv * inv * orb.p0x + 2 * inv * u * orb.p1x + u * u * orb.p2x;
      const y = inv * inv * orb.p0y + 2 * inv * u * orb.p1y + u * u * orb.p2y;
      orb.sprite.position.set(x, y);
      orb.sprite.rotation += dt * 11;

      if (t >= 1) {
        orb.sprite.destroy();
        this.vacuumOrbs.splice(i, 1);
        orb.onArrive?.();
      }
    }
  }

  private spawnSparkBurst(cx: number, cy: number, tint: number, count: number): void {
    if (this.reducedMotion) return;
    for (let i = 0; i < count; i += 1) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const speed = 50 + Math.random() * 92;
      const useComet = i % 3 === 0;
      this.spawnParticle({
        x: cx,
        y: cy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 18,
        gravity: 130,
        life: 0.42 + Math.random() * 0.28,
        startScale: useComet ? 0.34 : 0.3,
        endScale: 0.03,
        tint: i % 2 === 0 ? ROCKET_GOLD_BRIGHT : tint,
        tex: useComet ? this.cometTex : this.sparkTex,
        alignVelocity: useComet,
      });
    }
  }

  private spawnParticle(cfg: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    gravity: number;
    life: number;
    startScale: number;
    endScale: number;
    tint: number;
    tex: Texture;
    alignVelocity: boolean;
  }): void {
    const p = this.particles.find((item) => !item.active);
    if (!p) return;
    p.active = true;
    p.life = 0;
    p.maxLife = cfg.life;
    p.vx = cfg.vx;
    p.vy = cfg.vy;
    p.gravity = cfg.gravity;
    p.rotSpeed = cfg.alignVelocity ? 0 : (Math.random() - 0.5) * 7;
    p.alignVelocity = cfg.alignVelocity;
    p.startScale = cfg.startScale;
    p.endScale = cfg.endScale;

    p.sprite.texture = cfg.tex;
    p.sprite.tint = cfg.tint;
    p.sprite.blendMode = cfg.tex === this.coinGoldTex ? 'normal' : 'add';
    p.sprite.position.set(cfg.x, cfg.y);
    p.sprite.rotation = cfg.alignVelocity ? Math.atan2(cfg.vy, cfg.vx) : Math.random() * Math.PI * 2;
    p.sprite.scale.set(cfg.startScale);
    p.sprite.alpha = 1;
    p.sprite.visible = true;
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      const t = Math.min(1, p.life / p.maxLife);
      p.vy += p.gravity * dt;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      if (p.alignVelocity) {
        p.sprite.rotation = Math.atan2(p.vy, p.vx);
      } else {
        p.sprite.rotation += p.rotSpeed * dt;
      }
      p.sprite.scale.set(p.startScale + (p.endScale - p.startScale) * t);
      p.sprite.alpha = t < 0.14 ? t / 0.14 : 1 - (t - 0.14) / 0.86;

      if (t >= 1) {
        p.active = false;
        p.sprite.visible = false;
      }
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.ready = false;
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.activeBaseResolve) {
      this.activeBaseResolve();
      this.activeBaseResolve = null;
    }
    if (this.activeHoldResolve) {
      this.activeHoldResolve();
      this.activeHoldResolve = null;
    }
    for (const orb of this.vacuumOrbs) {
      orb.sprite.destroy();
    }
    this.vacuumOrbs = [];
    for (const track of this.baseCols) track.roll?.blur.destroy();
    this.baseCols = [];
    this.holdCells = [];
    this.particles = [];
    this.symbolTextures.clear();
    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
  }
}

export { ROCKET_ALL_SYMBOLS };
