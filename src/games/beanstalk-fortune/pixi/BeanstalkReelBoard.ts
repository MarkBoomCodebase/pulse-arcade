import {
  Application,
  Container,
  Graphics,
  Sprite,
  Text,
  TextStyle,
  Texture,
} from 'pixi.js';
import {
  BEAN_ALL_SYMBOLS,
  BEAN_GRID_COLS,
  BEAN_GRID_ROWS,
  BEAN_PAYLINE_COLORS,
} from '../math/paytable';
import type {
  BeanGrid,
  BeanSymbolId,
  BeanWinLine,
  HoldAndWinState,
  HoldCellState,
  HoldRespinStepResult,
  PotFlyEvent,
} from '../math/types';
import {
  BEANSTALK_ASSETS,
  createFairyStarTexture,
  createFallbackCoinTexture,
  createGoldenFeatherTexture,
  createMeadowLeafTexture,
  createRadialGlowTexture,
  createRoyalWoodTileTexture,
  loadTextureSafe,
  POT_PALETTE,
  prefersReducedMotion,
  SYMBOL_IMAGE_URL,
} from './storybookTextures';

const COLS = BEAN_GRID_COLS;
const ROWS = BEAN_GRID_ROWS;

const DEFAULT_BASE_GRID: BeanGrid = [
  ['HARP', 'BEAN_GOLD', 'A'],
  ['EGG', 'WILD', 'K'],
  ['CAN', 'BEAN_EMERALD', 'Q'],
  ['BAG', 'EGG', 'J'],
  ['HARP', 'BEAN_CRIMSON', 'A'],
];

const SPIN_POOL: readonly BeanSymbolId[] = [
  'HARP',
  'EGG',
  'CAN',
  'BAG',
  'A',
  'K',
  'Q',
  'J',
  'WILD',
  'BEAN_GOLD',
  'BEAN_EMERALD',
  'BEAN_CRIMSON',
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

function parseHexColor(css: string, fallback = 0xf59e0b): number {
  const cleaned = css.replace('#', '');
  const n = Number.parseInt(cleaned, 16);
  return Number.isFinite(n) ? n : fallback;
}

interface BaseCellVisual {
  container: Container;
  bgCard: Graphics;
  glow: Sprite;
  sprite: Sprite;
  symbol: BeanSymbolId;
  highlightPulse: number;
  highlightColor: number;
  isHighlighted: boolean;
}

interface BaseColumnTrack {
  col: number;
  mask: Graphics;
  strip: Container;
  slots: BaseCellVisual[]; // 5 slots: index 0 = row -1 buffer, 1..3 = rows 0..2, 4 = row 3 buffer
  state: 'idle' | 'spinning' | 'stopping';
  scrollOffset: number;
  velocity: number;
  spinTimeLeft: number;
  stopElapsed: number;
  stopDuration: number;
  targetSymbols: [BeanSymbolId, BeanSymbolId, BeanSymbolId];
  stopNotified: boolean;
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

export interface BaseSpinOptions {
  turbo?: boolean;
  onColumnStop?: (col: number) => void;
}

export interface HoldStepAnimOptions {
  suspense?: boolean;
  onCoinLock?: (cell: HoldCellState, lockedSoFar: number) => void;
  onBoost?: () => void;
  onCollector?: () => void;
  onGrand?: () => void;
}

/**
 * Silky 60fps PixiJS v8 5×3 GPU Reel Board + 15-Cell Manual Hold & Win Coin Lock Engine
 * for BEANSTALK FORTUNE (`PLS-010`).
 *
 * - Base Mode: sunlit storybook cream-parchment reels framed by carved golden oak dividers,
 *   glossy hand-painted symbols + wood-carved crowned `A/K/Q/J`, smooth 60fps reel spin &
 *   elastic stop bounce, golden storybook ribbon paylines, and Magic Bean highlight shimmers.
 * - Hold & Win Mode: rich emerald-gold cloud vault board where ONLY empty cells spin on each
 *   manual player tap, with pulsing golden suspense slow-mo on final life / near-full board,
 *   Gold Boost `×2/×3` flashes, Crimson Collector vacuum orb arcs, and 15/15 GRAND coin &
 *   golden goose feather eruption!
 */
export class BeanstalkReelBoard {
  private readonly hostEl: HTMLElement;
  private app: Application | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private destroyed = false;
  private ready = false;
  private reducedMotion = prefersReducedMotion();

  private width = 420;
  private height = 270;
  private padX = 10;
  private padY = 10;
  private framePadX = 10;
  private framePadY = 10;
  private gapX = 6;
  private gapY = 6;
  private cellW = 74;
  private cellH = 78;
  private gridW = 394;
  private gridH = 246;
  private clockSec = 0;

  private mode: 'base' | 'hold' = 'base';
  private currentGrid: BeanGrid = DEFAULT_BASE_GRID.map((col) => [...col]);
  private activeWinLines: BeanWinLine[] = [];
  private winLineCycleSec = 0;

  // Scene containers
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
  private symbolTextures = new Map<BeanSymbolId, Texture>();
  private coinHoldTex: Texture = Texture.WHITE;
  private goldGlowTex: Texture = Texture.WHITE;
  private emeraldGlowTex: Texture = Texture.WHITE;
  private crimsonGlowTex: Texture = Texture.WHITE;
  private starTex: Texture = Texture.WHITE;
  private leafTex: Texture = Texture.WHITE;
  private featherTex: Texture = Texture.WHITE;

  // Active async operation resolvers & callbacks
  private activeBaseResolve: (() => void) | null = null;
  private activeBaseOnColStop: ((col: number) => void) | null = null;
  private skipRequested = false;

  private activeHoldState: HoldAndWinState | null = null;
  private activeHoldResolve: (() => void) | null = null;
  private pendingHoldStep: {
    result: HoldRespinStepResult;
    opts: HoldStepAnimOptions;
    lockedSoFar: number;
    postEffectsStarted: boolean;
  } | null = null;

  constructor(hostEl: HTMLElement, initialGrid?: BeanGrid) {
    this.hostEl = hostEl;
    if (initialGrid) {
      this.currentGrid = initialGrid.map((c) => [...c]);
    }
    void this.init();
  }

  private async init(): Promise<void> {
    if (this.destroyed) return;
    const rect = this.hostEl.getBoundingClientRect();
    this.width = Math.max(260, Math.round(rect.width || 420));
    this.height = Math.max(170, Math.round(rect.height || 260));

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
    this.initParticlePool(140);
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

    void this.loadStorybookSymbolTextures();
  }

  private initProceduralTextures(): void {
    this.goldGlowTex = createRadialGlowTexture(0xf59e0b, 128);
    this.emeraldGlowTex = createRadialGlowTexture(0x10b981, 128);
    this.crimsonGlowTex = createRadialGlowTexture(0xe11d48, 128);
    this.starTex = createFairyStarTexture(48);
    this.leafTex = createMeadowLeafTexture(40);
    this.featherTex = createGoldenFeatherTexture(52);
    this.coinHoldTex = createFallbackCoinTexture('', '#FDE047', '#D97706', 192);

    // Sculpted wood-carved storybook royals (permanent primary art!)
    this.symbolTextures.set('A', createRoyalWoodTileTexture('A', 224));
    this.symbolTextures.set('K', createRoyalWoodTileTexture('K', 224));
    this.symbolTextures.set('Q', createRoyalWoodTileTexture('Q', 224));
    this.symbolTextures.set('J', createRoyalWoodTileTexture('J', 224));

    // Charming storybook fallbacks while Magnific PNGs download
    const fallbackDefs: Array<[BeanSymbolId, string, string, string]> = [
      ['WILD', 'WILD', '#FDE047', '#D97706'],
      ['HARP', 'HARP', '#FEF08A', '#B45309'],
      ['EGG', 'EGG', '#FDE68A', '#CA8A04'],
      ['CAN', 'CAN', '#7DD3FC', '#0369A1'],
      ['BAG', 'BAG', '#FDBA74', '#9A3412'],
      ['WHEEL', 'WHEEL', '#F472B6', '#9D174D'],
      ['BEAN_GOLD', 'GOLD', '#FDE047', '#D97706'],
      ['BEAN_EMERALD', 'JADE', '#6EE7B7', '#059669'],
      ['BEAN_CRIMSON', 'RUBY', '#FDA4AF', '#BE123C'],
    ];
    for (const [id, label, top, bot] of fallbackDefs) {
      this.symbolTextures.set(id, createFallbackCoinTexture(label, top, bot, 192));
    }
  }

  private async loadStorybookSymbolTextures(): Promise<void> {
    const loads: Array<Promise<void>> = [
      loadTextureSafe(BEANSTALK_ASSETS.coinHold).then((tex) => {
        if (tex && !this.destroyed) {
          this.coinHoldTex = tex;
          this.refreshHoldCoinSprites();
        }
      }),
      ...(Object.entries(SYMBOL_IMAGE_URL) as Array<[BeanSymbolId, string]>).map(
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
    const basePadX = Math.max(7, Math.round(this.width * 0.022));
    const basePadY = Math.max(7, Math.round(this.height * 0.028));
    this.gapX = Math.max(4, Math.round(this.width * 0.014));
    this.gapY = Math.max(4, Math.round(Math.min(this.width, this.height) * 0.016));

    const rawCellW = (this.width - basePadX * 2 - this.gapX * (COLS - 1)) / COLS;
    const rawCellH = (this.height - basePadY * 2 - this.gapY * (ROWS - 1)) / ROWS;

    // Aspect-lock 5x3 cells so extreme tall/foldable viewports (e.g. Honor Magic V3 980x1850)
    // never stretch rows into huge empty gaps, and ultra-wide layouts remain balanced.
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
    this.framePadY = Math.min(basePadY, Math.max(7, Math.round(this.cellH * 0.1)));

    // Center the aspect-locked 5x3 grid cleanly inside the canvas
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
      // Bright sunlit storybook parchment-cream reel frame hugging the centered 5x3 grid!
      g.roundRect(frameX, frameY, frameW, frameH, 12);
      g.fill({ color: 0xfef5dc, alpha: 0.96 });
      g.stroke({ color: 0xd9a441, width: 2, alpha: 0.78 });

      // Column parchment recesses sized strictly to centered gridH
      for (let c = 0; c < COLS; c += 1) {
        const x = this.padX + c * (this.cellW + this.gapX);
        const colColor = c % 2 === 0 ? 0xfffbeb : 0xfaf0d2;
        g.roundRect(x, this.padY, this.cellW, this.gridH, 8);
        g.fill({ color: colColor, alpha: 1 });
        g.stroke({ color: 0xd9a441, width: 1.5, alpha: 0.55 });
      }

      // Subtle warm golden divider beads between columns
      for (let c = 0; c < COLS - 1; c += 1) {
        const divX = this.padX + (c + 1) * this.cellW + c * this.gapX + this.gapX * 0.5;
        g.moveTo(divX, this.padY + 6);
        g.lineTo(divX, this.padY + this.gridH - 6);
        g.stroke({ color: 0xb47720, width: 2, alpha: 0.48 });
      }
    } else {
      // Rich sunlit Emerald-Gold Fairytale Cloud Vault for 15-cell Hold & Win!
      g.roundRect(frameX, frameY, frameW, frameH, 12);
      g.fill({ color: 0x0f3b26, alpha: 0.98 });
      g.roundRect(frameX + 2, frameY + 2, Math.max(10, frameW - 4), Math.max(10, frameH - 4), 10);
      g.stroke({ color: 0xf5b82e, width: 2.5, alpha: 0.9 });
    }
  }

  private buildBaseReels(): void {
    this.baseLayer.removeChildren();
    this.baseCols = [];

    for (let c = 0; c < COLS; c += 1) {
      const colRoot = new Container();
      const colX = this.padX + c * (this.cellW + this.gapX);
      const colH = this.gridH;

      const mask = new Graphics();
      mask.roundRect(colX, this.padY, this.cellW, colH, 8);
      mask.fill({ color: 0xffffff });

      const strip = new Container();
      strip.mask = mask;
      colRoot.addChild(mask, strip);
      this.baseLayer.addChild(colRoot);

      const slots: BaseCellVisual[] = [];
      for (let s = 0; s < ROWS + 2; s += 1) {
        const sym: BeanSymbolId =
          s >= 1 && s <= ROWS
            ? this.currentGrid[c][s - 1]
            : SPIN_POOL[(c * 3 + s) % SPIN_POOL.length];
        const cell = this.createBaseCellVisual(sym);
        strip.addChild(cell.container);
        slots.push(cell);
      }

      this.baseCols.push({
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

  private createBaseCellVisual(sym: BeanSymbolId): BaseCellVisual {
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
      highlightColor: 0xf59e0b,
      isHighlighted: false,
    };
  }

  private setBaseCellSymbol(cell: BaseCellVisual, sym: BeanSymbolId): void {
    cell.symbol = sym;
    const tex = this.symbolTextures.get(sym) ?? Texture.WHITE;
    cell.sprite.texture = tex;
    this.fitSpriteInCell(cell.sprite, 0.88);
    this.drawBaseCellFrame(cell);
  }

  private drawBaseCellFrame(cell: BaseCellVisual): void {
    const g = cell.bgCard;
    g.clear();
    const halfW = this.cellW * 0.46;
    const halfH = this.cellH * 0.46;

    // Special warm storybook highlight backing for Magic Beans, Wild, and Wheel!
    if (cell.symbol === 'BEAN_GOLD' || cell.symbol === 'WILD') {
      g.roundRect(-halfW, -halfH, halfW * 2, halfH * 2, 10);
      g.fill({ color: 0xfef08a, alpha: 0.34 });
      g.stroke({ color: 0xf59e0b, width: 1.8, alpha: 0.8 });
    } else if (cell.symbol === 'BEAN_EMERALD') {
      g.roundRect(-halfW, -halfH, halfW * 2, halfH * 2, 10);
      g.fill({ color: 0xa7f3d0, alpha: 0.34 });
      g.stroke({ color: 0x10b981, width: 1.8, alpha: 0.8 });
    } else if (cell.symbol === 'BEAN_CRIMSON' || cell.symbol === 'WHEEL') {
      g.roundRect(-halfW, -halfH, halfW * 2, halfH * 2, 10);
      g.fill({ color: 0xfecdd3, alpha: 0.32 });
      g.stroke({ color: 0xe11d48, width: 1.8, alpha: 0.8 });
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
      const colH = this.gridH;
      track.mask.clear();
      track.mask.roundRect(colX, this.padY, this.cellW, colH, 8);
      track.mask.fill({ color: 0xffffff });

      const cx = colX + this.cellW * 0.5;
      for (let s = 0; s < track.slots.length; s += 1) {
        const cell = track.slots[s];
        const rowFloat = s - 1; // -1, 0, 1, 2, 3
        const cy = this.padY + rowFloat * pitchY + this.cellH * 0.5 + track.scrollOffset;
        cell.container.position.set(cx, cy);
        this.fitSpriteInCell(cell.sprite, 0.88);
        const glowFit = (Math.min(this.cellW, this.cellH) * 1.18) / Math.max(1, cell.glow.texture.width);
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
  // 15-CELL MANUAL HOLD & WIN BOARD CONSTRUCTION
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

        // Per-cell masked reel spinner (ONLY runs on empty cells during manual Hold respin!)
        const spinContainer = new Container();
        const spinMask = new Graphics();
        const spinGhostA = new Sprite(this.coinHoldTex);
        const spinGhostB = new Sprite(this.leafTex);
        spinGhostA.anchor.set(0.5);
        spinGhostB.anchor.set(0.5);
        spinGhostA.alpha = 0.65;
        spinGhostB.alpha = 0.45;
        spinContainer.addChild(spinGhostA, spinGhostB);
        spinContainer.mask = spinMask;
        spinContainer.visible = false;

        // Locked glossy coin & text assembly
        const coinWrap = new Container();
        coinWrap.visible = false;
        const coinHalo = new Sprite(this.goldGlowTex);
        coinHalo.anchor.set(0.5);
        coinHalo.blendMode = 'add';
        coinHalo.alpha = 0.65;

        const coinSprite = new Sprite(this.coinHoldTex);
        coinSprite.anchor.set(0.5);

        const badgePill = new Graphics();
        const badgeText = new Text({
          text: '',
          style: new TextStyle({
            fontFamily: '"Fredoka", "Trebuchet MS", system-ui, sans-serif',
            fontSize: 11,
            fontWeight: '900',
            fill: '#FFFBEB',
            stroke: { color: '#451A03', width: 3 },
            align: 'center',
          }),
        });
        badgeText.anchor.set(0.5);

        const valueText = new Text({
          text: '',
          style: new TextStyle({
            fontFamily: '"Fredoka", "Trebuchet MS", system-ui, sans-serif',
            fontSize: 17,
            fontWeight: '900',
            fill: '#FFFBEB',
            stroke: { color: '#581C08', width: 4 },
            dropShadow: {
              color: '#2B0D03',
              blur: 2,
              distance: 1.5,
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
          spinSpeed: 420,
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

        // Recess slot frame
        cell.slotFrame.clear();
        cell.slotFrame.roundRect(-hw, -hh, hw * 2, hh * 2, 10);
        cell.slotFrame.fill({ color: 0x092819, alpha: 0.88 });
        cell.slotFrame.stroke({ color: 0xd99b26, width: 1.8, alpha: 0.65 });

        cell.spinMask.clear();
        cell.spinMask.roundRect(-hw + 2, -hh + 2, (hw - 2) * 2, (hh - 2) * 2, 8);
        cell.spinMask.fill({ color: 0xffffff });

        this.fitSpriteInCell(cell.spinGhostA, 0.72);
        this.fitSpriteInCell(cell.spinGhostB, 0.58);

        const haloFit = (Math.min(this.cellW, this.cellH) * 1.18) / Math.max(1, cell.coinHalo.texture.width);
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
        cell.spinGhostA.texture = this.coinHoldTex;
        this.fitSpriteInCell(cell.spinGhostA, 0.72);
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
      ? (this.symbolTextures.get('WHEEL') ?? this.coinHoldTex)
      : this.coinHoldTex;
    cell.coinSprite.texture = tex;
    this.fitSpriteInCell(cell.coinSprite, 0.86);

    // Kind-specific luminous aura & badge pill styling
    const kindStyle: Record<
      HoldCellState['kind'],
      { halo: Texture; pill: number; label: string; showVal: boolean; tint: number }
    > = {
      cash: {
        halo: this.goldGlowTex,
        pill: 0xb45309,
        label: data.boosted ? 'BOOSTED' : '',
        showVal: true,
        tint: data.boosted ? 0xfff7c2 : 0xffffff,
      },
      mini: {
        halo: this.emeraldGlowTex,
        pill: 0x059669,
        label: 'MINI',
        showVal: true,
        tint: 0xd1fae5,
      },
      minor: {
        halo: this.goldGlowTex,
        pill: 0x0284c7,
        label: 'MINOR',
        showVal: true,
        tint: 0xe0f2fe,
      },
      major: {
        halo: this.crimsonGlowTex,
        pill: 0xe11d48,
        label: 'MAJOR',
        showVal: true,
        tint: 0xffe4e6,
      },
      collector: {
        halo: this.crimsonGlowTex,
        pill: 0xbe123c,
        label: 'COLLECT',
        showVal: true,
        tint: 0xfecdd3,
      },
      wheel: {
        halo: this.goldGlowTex,
        pill: 0x9333ea,
        label: 'WHEEL',
        showVal: false,
        tint: 0xffffff,
      },
      boost: {
        halo: this.goldGlowTex,
        pill: 0xd97706,
        label: '×2 BOOST',
        showVal: data.mult > 0,
        tint: 0xfef08a,
      },
    };

    const st = kindStyle[data.kind];
    cell.coinHalo.texture = st.halo;
    cell.coinSprite.tint = st.tint;

    const minDim = Math.min(this.cellW, this.cellH);
    const valFontSize = Math.max(12, Math.min(34, Math.round(minDim * 0.24)));
    const badgeFontSize = Math.max(9, Math.min(18, Math.round(minDim * 0.14)));

    cell.badgePill.clear();
    if (st.label) {
      const pw = Math.min(this.cellW * 0.84, Math.max(62, minDim * 0.82));
      const ph = Math.max(15, Math.round(minDim * 0.22));
      const py = st.showVal ? -this.cellH * 0.25 : this.cellH * 0.2;
      cell.badgePill.roundRect(-pw * 0.5, py - ph * 0.5, pw, ph, 6);
      cell.badgePill.fill({ color: st.pill, alpha: 0.96 });
      cell.badgePill.stroke({ color: 0xfef08a, width: 1.5, alpha: 0.95 });
      cell.badgeText.text = st.label;
      cell.badgeText.style.fontSize = badgeFontSize;
      cell.badgeText.position.set(0, py);
      cell.badgeText.visible = true;
    } else {
      cell.badgeText.visible = false;
    }

    if (st.showVal) {
      cell.valueText.text = formatCoinCredit(data.mult, bet);
      cell.valueText.style.fontSize = valFontSize;
      cell.valueText.position.set(0, st.label ? this.cellH * 0.12 : 0);
      cell.valueText.visible = true;
    } else {
      cell.valueText.visible = false;
    }

    // Highlighted golden border on locked slot
    const hw = this.cellW * 0.48;
    const hh = this.cellH * 0.48;
    cell.slotFrame.clear();
    cell.slotFrame.roundRect(-hw, -hh, hw * 2, hh * 2, 10);
    cell.slotFrame.fill({ color: 0x164a30, alpha: 0.95 });
    cell.slotFrame.stroke({
      color: data.kind === 'collector' || data.kind === 'major' ? 0xfb7185 : 0xfde047,
      width: 2.2,
      alpha: 0.95,
    });
  }

  private initParticlePool(count: number): void {
    for (let i = 0; i < count; i += 1) {
      const sp = new Sprite(this.starTex);
      sp.anchor.set(0.5);
      sp.visible = false;
      this.fxLayer.addChild(sp);
      this.particles.push({
        sprite: sp,
        vx: 0,
        vy: 0,
        gravity: 0,
        rotSpeed: 0,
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

  public setBaseGrid(grid: BeanGrid): void {
    this.currentGrid = grid.map((c) => [...c]);
    if (this.ready) {
      this.applyBaseGridImmediate(this.currentGrid);
    }
  }

  private applyBaseGridImmediate(grid: BeanGrid): void {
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

  /**
   * Spins all 5 base reels at silky 60fps and lands `targetGrid` column-by-column
   * with cushioned elastic stop bounce.
   */
  public spinBaseGrid(targetGrid: BeanGrid, opts: BaseSpinOptions = {}): Promise<void> {
    this.currentGrid = targetGrid.map((c) => [...c]);
    if (!this.ready || this.destroyed) {
      return Promise.resolve();
    }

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
      const baseDur = turbo ? 0.22 : 0.48;
      const stagger = turbo ? 0.065 : 0.14;
      const speed = (this.cellH + this.gapY) * (turbo ? 21 : 15.5);

      for (let c = 0; c < COLS; c += 1) {
        const track = this.baseCols[c];
        track.state = 'spinning';
        track.velocity = speed;
        track.scrollOffset = 0;
        track.spinTimeLeft = baseDur + c * stagger;
        track.stopElapsed = 0;
        track.stopDuration = turbo ? 0.14 : 0.26;
        track.stopNotified = false;
        track.targetSymbols = [
          targetGrid[c][0],
          targetGrid[c][1],
          targetGrid[c][2],
        ];
      }
    });
  }

  /**
   * Draws glowing golden storybook ribbon paylines & pulses winning cells.
   */
  public highlightWinLines(winLines: BeanWinLine[]): void {
    this.activeWinLines = winLines;
    this.winLineCycleSec = 0;

    // Clear previous highlights
    for (const track of this.baseCols) {
      for (const slot of track.slots) {
        slot.isHighlighted = false;
        slot.glow.alpha = 0;
      }
    }

    for (let i = 0; i < winLines.length; i += 1) {
      const line = winLines[i];
      const color = parseHexColor(BEAN_PAYLINE_COLORS[i % BEAN_PAYLINE_COLORS.length], 0xf59e0b);
      for (const pos of line.positions) {
        const slot = this.baseCols[pos.col]?.slots[pos.row + 1];
        if (slot) {
          slot.isHighlighted = true;
          slot.highlightColor = color;
          slot.highlightPulse = 0;
          const center = this.getCellCenter(pos.col, pos.row);
          this.spawnSparkleRing(center.x, center.y, color, 8);
        }
      }
    }

    this.drawActivePaylines();
  }

  /**
   * Pulses landed Magic Bean tiles & emits golden/emerald/crimson shimmer burst.
   */
  public highlightBeanCells(events: PotFlyEvent[]): void {
    for (const ev of events) {
      const slot = this.baseCols[ev.col]?.slots[ev.row + 1];
      if (!slot) continue;
      const pal = POT_PALETTE[ev.id];
      slot.isHighlighted = true;
      slot.highlightColor = pal.main;
      slot.glow.texture =
        ev.id === 'gold'
          ? this.goldGlowTex
          : ev.id === 'emerald'
            ? this.emeraldGlowTex
            : this.crimsonGlowTex;
      const center = this.getCellCenter(ev.col, ev.row);
      this.spawnSparkleRing(center.x, center.y, pal.bright, 12);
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
            visual.lockPopTime = 0.42;
          }
        } else {
          visual.lockedData = null;
          visual.coinWrap.visible = false;
          visual.slotFrame.clear();
          visual.slotFrame.roundRect(-hw, -hh, hw * 2, hh * 2, 10);
          visual.slotFrame.fill({ color: 0x092819, alpha: 0.88 });
          visual.slotFrame.stroke({ color: 0xd99b26, width: 1.8, alpha: 0.6 });
        }
      }
    }
  }

  /**
   * Executes ONE silky 60fps Manual Hold & Win respin step:
   * - Spins ONLY empty cells!
   * - Activates golden slow-mo suspense frames when `respinsLeft === 1` or `lockedCount >= 12`!
   * - Locks new coins with squash-and-stretch + sparkle burst!
   * - Animates Gold Boost `×2/×3` coin upgrades & Crimson Collector vacuum orb arcs!
   * - Fires 15/15 GRAND JACKPOT golden coin & goose feather confetti eruption!
   */
  public spinManualHoldStep(
    stepResult: HoldRespinStepResult,
    opts: HoldStepAnimOptions = {},
  ): Promise<void> {
    const prevState = this.activeHoldState;
    this.activeHoldState = stepResult.state;

    if (!this.ready || this.destroyed) {
      return Promise.resolve();
    }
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

      let emptyIndex = 0;
      const baseDur = this.reducedMotion ? 0.16 : isSuspense ? 1.15 : 0.46;
      const stepStagger = this.reducedMotion ? 0.02 : isSuspense ? 0.12 : 0.048;

      for (let c = 0; c < COLS; c += 1) {
        for (let r = 0; r < ROWS; r += 1) {
          const cell = this.holdCells[c][r];
          if (cell.lockedData) continue; // Locked coins stay rock-solid!

          const key = `${c},${r}`;
          cell.spinning = true;
          cell.resolved = false;
          cell.spinElapsed = 0;
          cell.spinDuration = baseDur + emptyIndex * stepStagger;
          cell.spinSpeed = isSuspense ? 520 : 620;
          cell.spinOffset = Math.random() * this.cellH;
          cell.suspenseMode = isSuspense;
          cell.suspenseFrame.visible = isSuspense;
          cell.spinContainer.visible = true;
          cell.pendingResult = newByKey.get(key) ?? null;
          emptyIndex += 1;
        }
      }

      if (emptyIndex === 0) {
        this.finishHoldPostEffects();
      }
    });
  }

  /**
   * Pops & updates all locked coins on the Hold board (e.g. after Grand Sky Wheel `×2 ALL COINS`).
   */
  public updateHoldCoinValues(state: HoldAndWinState): void {
    this.activeHoldState = state;
    if (!this.ready || this.mode !== 'hold') return;

    for (let c = 0; c < COLS; c += 1) {
      for (let r = 0; r < ROWS; r += 1) {
        const cell = this.holdCells[c][r];
        const data = state.cells[c]?.[r] ?? null;
        if (data) {
          this.renderHoldCellVisual(cell, data, state.bet);
          cell.boostFlashTime = 0.52;
          cell.lockPopTime = 0.42;
          const center = this.getCellCenter(c, r);
          this.spawnSparkleRing(center.x, center.y, 0xfef08a, 8);
        }
      }
    }
  }

  public exitHoldMode(restoreGrid?: BeanGrid): void {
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

  /** Immediately completes any in-progress base spin or Hold & Win cell spin cleanly. */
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

  private updateBaseReels(dt: number): void {
    const pitchY = this.cellH + this.gapY;
    let anyActive = false;

    for (const track of this.baseCols) {
      if (track.state === 'spinning') {
        anyActive = true;
        track.spinTimeLeft -= dt;
        track.scrollOffset += track.velocity * dt;

        while (track.scrollOffset >= pitchY) {
          track.scrollOffset -= pitchY;
          // Shift symbols downward cleanly along the 5-slot strip
          for (let s = track.slots.length - 1; s >= 1; s -= 1) {
            this.setBaseCellSymbol(track.slots[s], track.slots[s - 1].symbol);
          }
          const randSym = SPIN_POOL[Math.floor(Math.random() * SPIN_POOL.length)];
          this.setBaseCellSymbol(track.slots[0], randSym);
        }

        // Subtle silky vertical motion stretch during fast spin
        for (const slot of track.slots) {
          slot.container.scale.set(0.96, 1.07);
        }

        if (track.spinTimeLeft <= 0) {
          track.state = 'stopping';
          track.stopElapsed = 0;
          track.scrollOffset = -pitchY * 0.42;
          // Lock target symbols into visible rows 0..2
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

        // Cushioned squash-and-stretch landing settle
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

      // Position slots smoothly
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
    if (this.activeWinLines.length > 0) {
      this.winLineCycleSec += dt;
      this.drawActivePaylines();
    }

    for (const track of this.baseCols) {
      if (track.state !== 'idle') continue;
      for (const slot of track.slots) {
        if (!slot.isHighlighted) continue;
        slot.highlightPulse += dt * 5.2;
        const wave = 0.5 + 0.5 * Math.sin(slot.highlightPulse);
        const sc = this.reducedMotion ? 1.04 : 1.02 + wave * 0.095;
        slot.container.scale.set(sc);
        slot.glow.alpha = 0.32 + wave * 0.48;
      }
    }
  }

  private drawActivePaylines(): void {
    const g = this.paylineGfx;
    g.clear();
    if (this.mode !== 'base' || this.activeWinLines.length === 0) return;

    const pulse = 0.68 + 0.32 * Math.sin(this.clockSec * 6.5);
    const maxLinesToDraw = Math.min(this.activeWinLines.length, 5);

    for (let i = 0; i < maxLinesToDraw; i += 1) {
      const line = this.activeWinLines[i];
      if (!line.positions.length) continue;
      const color = parseHexColor(BEAN_PAYLINE_COLORS[i % BEAN_PAYLINE_COLORS.length], 0xf59e0b);

      // Soft warm golden ribbon under-glow
      g.moveTo(
        this.getCellCenter(line.positions[0].col, line.positions[0].row).x,
        this.getCellCenter(line.positions[0].col, line.positions[0].row).y,
      );
      for (let p = 1; p < line.positions.length; p += 1) {
        const pt = this.getCellCenter(line.positions[p].col, line.positions[p].row);
        g.lineTo(pt.x, pt.y);
      }
      g.stroke({ color, width: 7, alpha: 0.34 * pulse, cap: 'round', join: 'round' });

      // Crisp inner storybook golden ribbon core
      g.moveTo(
        this.getCellCenter(line.positions[0].col, line.positions[0].row).x,
        this.getCellCenter(line.positions[0].col, line.positions[0].row).y,
      );
      for (let p = 1; p < line.positions.length; p += 1) {
        const pt = this.getCellCenter(line.positions[p].col, line.positions[p].row);
        g.lineTo(pt.x, pt.y);
      }
      g.stroke({ color: 0xfffbeb, width: 2.5, alpha: 0.9 * pulse, cap: 'round', join: 'round' });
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

          // Dramatic smooth deceleration curve (extra prolonged tail in suspense mode!)
          const decel = cell.suspenseMode ? Math.pow(1 - p, 1.9) : 1 - p * 0.55;
          cell.spinOffset = (cell.spinOffset + cell.spinSpeed * Math.max(0.08, decel) * dt) % (this.cellH * 1.4);

          cell.spinGhostA.y = cell.spinOffset - this.cellH * 0.7;
          cell.spinGhostB.y = ((cell.spinOffset + this.cellH * 0.7) % (this.cellH * 1.4)) - this.cellH * 0.7;

          // Pulsing golden anticipation frame & swirling sparkles in suspense mode!
          if (cell.suspenseMode) {
            const glowPulse = 0.55 + 0.45 * Math.sin(this.clockSec * 14 + c + r);
            cell.suspenseFrame.clear();
            cell.suspenseFrame.roundRect(-hw, -hh, hw * 2, hh * 2, 10);
            cell.suspenseFrame.stroke({
              color: 0xfde047,
              width: 3 + glowPulse * 2,
              alpha: 0.65 + glowPulse * 0.35,
            });
            if (!this.reducedMotion && Math.random() < dt * 8) {
              const center = this.getCellCenter(c, r);
              const ang = Math.random() * Math.PI * 2;
              this.spawnParticle({
                x: center.x + Math.cos(ang) * hw * 0.8,
                y: center.y + Math.sin(ang) * hh * 0.8,
                vx: -Math.sin(ang) * 35,
                vy: Math.cos(ang) * 35 - 15,
                gravity: -10,
                life: 0.45,
                startScale: 0.24,
                endScale: 0.02,
                tint: 0xfef08a,
                tex: this.starTex,
                addBlend: true,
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
              cell.lockPopTime = 0.46;

              const center = this.getCellCenter(c, r);
              this.spawnSparkleRing(
                center.x,
                center.y,
                landed.kind === 'collector' || landed.kind === 'major' ? 0xfb7185 : 0xfde047,
                16,
              );

              if (this.pendingHoldStep) {
                this.pendingHoldStep.lockedSoFar += 1;
                this.pendingHoldStep.opts.onCoinLock?.(landed, this.pendingHoldStep.lockedSoFar);
              }
            }
          }
        }

        // Glossy squash-and-stretch lock-in bounce & boost flash on locked coins
        if (cell.lockedData && cell.coinWrap.visible) {
          let sx = 1;
          let sy = 1;
          if (cell.lockPopTime > 0) {
            cell.lockPopTime = Math.max(0, cell.lockPopTime - dt);
            const u = 1 - cell.lockPopTime / 0.46;
            const bounce = Math.sin(u * Math.PI * 2.5) * Math.exp(-u * 4.5) * 0.26;
            sx = 1 + bounce;
            sy = 1 - bounce * 0.85;
          }
          if (cell.boostFlashTime > 0) {
            cell.boostFlashTime = Math.max(0, cell.boostFlashTime - dt);
            const bu = cell.boostFlashTime / 0.52;
            const pop = 1 + Math.sin(bu * Math.PI) * 0.28;
            sx *= pop;
            sy *= pop;
            cell.coinHalo.alpha = 0.65 + bu * 0.35;
          } else {
            const gentle = 0.42 + 0.22 * Math.sin(this.clockSec * 3.6 + c * 0.9 + r * 1.1);
            cell.coinHalo.alpha = gentle;
          }
          cell.coinWrap.scale.set(sx, sy);
        }
      }
    }

    // Once all empty cells have stopped spinning, fire Boost / Collector / 15/15 Grand effects!
    if (!anySpinning && this.pendingHoldStep && !this.pendingHoldStep.postEffectsStarted) {
      this.finishHoldPostEffects();
    }
  }

  private finishHoldPostEffects(): void {
    const pending = this.pendingHoldStep;
    if (!pending) return;
    pending.postEffectsStarted = true;

    const { result, opts } = pending;
    const bet = result.state.bet;
    let delayMs = 80;

    // 1. Gold Boost coin ×2 / ×3 upgrade pops!
    if (result.boostedCoords.length > 0) {
      opts.onBoost?.();
      for (const b of result.boostedCoords) {
        const cell = this.holdCells[b.col]?.[b.row];
        const updated = result.state.cells[b.col]?.[b.row];
        if (cell && updated) {
          this.renderHoldCellVisual(cell, updated, bet);
          cell.boostFlashTime = 0.56;
          cell.lockPopTime = 0.46;
          const center = this.getCellCenter(b.col, b.row);
          this.spawnSparkleRing(center.x, center.y, 0xfef08a, 18);
        }
      }
      delayMs = Math.max(delayMs, 380);
    }

    // 2. Crimson Collector vacuum orb arcs flying from every locked coin into the Collector!
    if (result.collectorEvents.length > 0) {
      opts.onCollector?.();
      for (const cev of result.collectorEvents) {
        const dst = this.getCellCenter(cev.col, cev.row);
        const collectorCell = this.holdCells[cev.col]?.[cev.row];
        const updatedCollector = result.state.cells[cev.col]?.[cev.row];

        cev.sources.forEach((srcPos, idx) => {
          const src = this.getCellCenter(srcPos.col, srcPos.row);
          const midX = (src.x + dst.x) * 0.5;
          const midY = Math.min(src.y, dst.y) - 34 - (idx % 3) * 10;
          const orb = new Sprite(this.starTex);
          orb.anchor.set(0.5);
          orb.tint = 0xfde047;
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
                      collectorCell.boostFlashTime = 0.6;
                      collectorCell.lockPopTime = 0.48;
                      this.spawnSparkleRing(dst.x, dst.y, 0xfb7185, 24);
                    }
                  }
                : undefined,
          });
        });
      }
      delayMs = Math.max(delayMs, 640);
    }

    // 3. 15/15 FULL-BOARD GRAND JACKPOT Coin & Golden Goose Feather Eruption!
    if (result.grandHit) {
      opts.onGrand?.();
      this.spawnGrandEruption();
      delayMs = Math.max(delayMs, 780);
    }

    // Resolve step promise cleanly after post-effects complete
    const finalize = () => {
      if (this.destroyed) return;
      this.pendingHoldStep = null;
      const done = this.activeHoldResolve;
      this.activeHoldResolve = null;
      done?.();
    };

    if (typeof window !== 'undefined' && !this.skipRequested) {
      window.setTimeout(finalize, delayMs);
    } else {
      finalize();
    }
  }

  private spawnGrandEruption(): void {
    // Synchronized golden wave pulse across all 15 coins
    for (let c = 0; c < COLS; c += 1) {
      for (let r = 0; r < ROWS; r += 1) {
        const cell = this.holdCells[c]?.[r];
        if (cell) {
          cell.boostFlashTime = 0.85;
          cell.lockPopTime = 0.55;
        }
      }
    }

    // 70-particle golden coin, star & goose feather fountain!
    const cx = this.padX + this.gridW * 0.5;
    const cy = this.padY + this.gridH * 0.55;
    for (let i = 0; i < 70; i += 1) {
      const ang = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
      const spd = 140 + Math.random() * 260;
      const roll = Math.random();
      const tex =
        roll < 0.36 ? this.coinHoldTex : roll < 0.7 ? this.featherTex : this.starTex;
      this.spawnParticle({
        x: cx + (Math.random() - 0.5) * this.gridW * 0.6,
        y: cy + (Math.random() - 0.5) * this.gridH * 0.3,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        gravity: 310,
        life: 1.1 + Math.random() * 0.75,
        startScale: tex === this.coinHoldTex ? 0.16 : 0.42,
        endScale: tex === this.coinHoldTex ? 0.1 : 0.08,
        tint: 0xfffbeb,
        tex,
        addBlend: tex === this.starTex,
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
      orb.sprite.rotation += dt * 10;

      if (t >= 1) {
        orb.sprite.destroy();
        this.vacuumOrbs.splice(i, 1);
        orb.onArrive?.();
      }
    }
  }

  private spawnSparkleRing(cx: number, cy: number, tint: number, count: number): void {
    if (this.reducedMotion) return;
    for (let i = 0; i < count; i += 1) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const speed = 42 + Math.random() * 78;
      this.spawnParticle({
        x: cx,
        y: cy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 18,
        gravity: 110,
        life: 0.45 + Math.random() * 0.3,
        startScale: 0.28,
        endScale: 0.03,
        tint,
        tex: i % 3 === 0 ? this.leafTex : this.starTex,
        addBlend: i % 3 !== 0,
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
    addBlend: boolean;
  }): void {
    const p = this.particles.find((item) => !item.active);
    if (!p) return;
    p.active = true;
    p.life = 0;
    p.maxLife = cfg.life;
    p.vx = cfg.vx;
    p.vy = cfg.vy;
    p.gravity = cfg.gravity;
    p.rotSpeed = (Math.random() - 0.5) * 6;
    p.startScale = cfg.startScale;
    p.endScale = cfg.endScale;

    p.sprite.texture = cfg.tex;
    p.sprite.tint = cfg.tint;
    p.sprite.blendMode = cfg.addBlend ? 'add' : 'normal';
    p.sprite.position.set(cfg.x, cfg.y);
    p.sprite.rotation = Math.random() * Math.PI * 2;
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
      p.sprite.rotation += p.rotSpeed * dt;
      p.sprite.scale.set(p.startScale + (p.endScale - p.startScale) * t);
      p.sprite.alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;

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

export { BEAN_ALL_SYMBOLS };
