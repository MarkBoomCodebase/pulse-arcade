import {
  Application,
  BlurFilter,
  Container,
  Graphics,
  Sprite,
  Texture,
} from 'pixi.js';
import { KOI_COLS, KOI_ROWS } from '../math';
import type {
  KoiCell,
  KoiGridCoord,
  KoiGridMatrix,
  KoiSymbolId,
  KoiWaysWin,
} from '../types';
import { KoiParticleEmitter } from './KoiParticles';
import {
  KOI_COLORS,
  KoiWaterRippleFilter,
  createKoiFoilSheenTexture,
  createKoiGlowTexture,
  createSafeKoiRippleFilter,
  loadKoiSymbolTextures,
} from './KoiShaders';

interface ReelTileNode {
  root: Container;
  frameBg: Graphics;
  goldShimmer: Sprite;
  iconSprite: Sprite;
  wildGlow: Sprite;
  badgeGfx: Graphics;
  col: number;
  row: number;
  cell: KoiCell;
  baseX: number;
  baseY: number;
  targetY: number;
  fallOffsetY: number;
  fallVelocity: number;
  scalePulse: number;
  morphPhase: number; // > 0 plays dramatic Gold -> WILD 3D flip morph!
  popPhase: number; // > 0 plays winning shatter fade
  isWinning: boolean;
}

interface SpiritOrb {
  x: number;
  y: number;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  endX: number;
  endY: number;
  t: number;
  color: number;
}

const SPIN_POOL: readonly KoiSymbolId[] = [
  'KOI_GOLD',
  'INGOT',
  'FAN',
  'COIN',
  'BAMBOO',
  'CIRCLE',
  'CHAR',
  'WIND',
  'WILD',
  'SCATTER',
];

export class KoiReelsController {
  private readonly host: HTMLElement;
  private app: Application | null = null;
  private boardLayer = new Container();
  private reelBackGfx = new Graphics();
  private goldColGfx = new Graphics();
  private tilesLayer = new Container();
  private beamsGfx = new Graphics();
  private particles: KoiParticleEmitter | null = null;
  private rippleFilter: KoiWaterRippleFilter | null = null;

  private textures: Record<KoiSymbolId, Texture> | null = null;
  private foilTex: Texture | null = null;
  private glowCyanTex: Texture | null = null;
  private glowGoldTex: Texture | null = null;

  private readonly colContainers: Container[] = [];
  private readonly colBlurFilters: BlurFilter[] = [];
  private readonly colSpinning: boolean[] = [false, false, false, false, false];
  private readonly colSpinOffset: number[] = [0, 0, 0, 0, 0];
  private readonly nodes: ReelTileNode[][] = [];
  private readonly spiritOrbs: SpiritOrb[] = [];
  private readonly cellRipples: Array<{ x: number; y: number; r: number; maxR: number; color: number }> = [];

  private anticipationCol: number | null = null;
  private anticipationElapsed = 0;
  private anticipationDuration = 1.15;
  private anticipationColor: number = KOI_COLORS.imperialGold;
  private teaseFrameGfx = new Graphics();

  private currentGrid: KoiGridMatrix;
  private activeWaysWins: KoiWaysWin[] = [];
  private isFreeSpins = false;
  private shockTime = -1;
  private elapsed = 0;
  private width = 390;
  private height = 312;
  private cellW = 72;
  private cellH = 72;
  private padX = 8;
  private padY = 8;
  private gapX = 5;
  private gapY = 5;
  private destroyed = false;
  private resizeObs: ResizeObserver | null = null;

  constructor(host: HTMLElement, initialGrid: KoiGridMatrix) {
    this.host = host;
    this.currentGrid = initialGrid;
    void this.init();
  }

  private async init(): Promise<void> {
    const rect = this.host.getBoundingClientRect();
    this.width = Math.max(260, Math.round(rect.width || 390));
    this.height = Math.max(210, Math.round(rect.height || 312));

    const app = new Application();
    try {
      await app.init({
        width: this.width,
        height: this.height,
        backgroundColor: KOI_COLORS.pondDark,
        backgroundAlpha: 1,
        antialias: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    if (this.destroyed) {
      app.destroy(true);
      return;
    }

    this.app = app;
    app.canvas.style.width = '100%';
    app.canvas.style.height = '100%';
    app.canvas.style.display = 'block';
    this.host.innerHTML = '';
    this.host.appendChild(app.canvas);

    this.textures = await loadKoiSymbolTextures();
    if (this.destroyed) return;

    this.foilTex = createKoiFoilSheenTexture();
    this.glowCyanTex = createKoiGlowTexture(KOI_COLORS.koiCyan, 96);
    this.glowGoldTex = createKoiGlowTexture(KOI_COLORS.imperialGold, 96);

    this.rippleFilter = createSafeKoiRippleFilter();
    if (this.rippleFilter) {
      this.boardLayer.filters = [this.rippleFilter];
    }

    this.boardLayer.addChild(this.reelBackGfx);
    this.boardLayer.addChild(this.goldColGfx);
    this.boardLayer.addChild(this.tilesLayer);
    this.boardLayer.addChild(this.teaseFrameGfx);
    this.boardLayer.addChild(this.beamsGfx);
    app.stage.addChild(this.boardLayer);

    this.particles = new KoiParticleEmitter();
    app.stage.addChild(this.particles.container);

    this.buildColumnsAndNodes();
    this.layout();

    this.resizeObs = new ResizeObserver(() => {
      if (this.destroyed || !this.app) return;
      const r = this.host.getBoundingClientRect();
      const nw = Math.max(260, Math.round(r.width));
      const nh = Math.max(210, Math.round(r.height));
      if (Math.abs(nw - this.width) > 2 || Math.abs(nh - this.height) > 2) {
        this.width = nw;
        this.height = nh;
        this.app.renderer.resize(nw, nh);
        this.layout();
      }
    });
    this.resizeObs.observe(this.host);

    app.ticker.add((ticker) => {
      this.tick(Math.min(0.05, ticker.deltaMS / 1000));
    });
  }

  private buildColumnsAndNodes(): void {
    if (!this.textures || !this.foilTex || !this.glowCyanTex || !this.glowGoldTex) return;

    for (let col = 0; col < KOI_COLS; col++) {
      const colContainer = new Container();
      const blur = new BlurFilter({ strength: 0, quality: 2 });
      blur.strengthX = 0;
      blur.strengthY = 0;
      colContainer.filters = [];
      this.tilesLayer.addChild(colContainer);
      this.colContainers.push(colContainer);
      this.colBlurFilters.push(blur);

      const colNodes: ReelTileNode[] = [];
      for (let row = 0; row < KOI_ROWS; row++) {
        const cell = this.currentGrid[col]?.[row] ?? { symbol: 'KOI_GOLD', isGold: false };
        const root = new Container();
        const frameBg = new Graphics();

        const wildGlow = new Sprite(this.glowGoldTex);
        wildGlow.anchor.set(0.5);
        wildGlow.blendMode = 'add';
        wildGlow.alpha = 0;

        const iconSprite = new Sprite(this.textures[cell.symbol]);
        iconSprite.anchor.set(0.5);

        const goldShimmer = new Sprite(this.foilTex);
        goldShimmer.anchor.set(0.5);
        goldShimmer.blendMode = 'add';
        goldShimmer.alpha = 0;

        const badgeGfx = new Graphics();

        root.addChild(wildGlow, frameBg, iconSprite, goldShimmer, badgeGfx);
        colContainer.addChild(root);

        colNodes.push({
          root,
          frameBg,
          goldShimmer,
          iconSprite,
          wildGlow,
          badgeGfx,
          col,
          row,
          cell: { ...cell },
          baseX: 0,
          baseY: 0,
          targetY: 0,
          fallOffsetY: 0,
          fallVelocity: 0,
          scalePulse: 0,
          morphPhase: 0,
          popPhase: 0,
          isWinning: false,
        });
      }
      this.nodes.push(colNodes);
    }
  }

  private layout(): void {
    this.padX = Math.max(6, Math.round(this.width * 0.022));
    this.padY = Math.max(6, Math.round(this.height * 0.024));
    this.gapX = Math.max(4, Math.round(this.width * 0.014));
    this.gapY = Math.max(4, Math.round(this.height * 0.016));

    this.cellW = (this.width - this.padX * 2 - this.gapX * (KOI_COLS - 1)) / KOI_COLS;
    this.cellH = (this.height - this.padY * 2 - this.gapY * (KOI_ROWS - 1)) / KOI_ROWS;

    // Draw recessed jade-obsidian column channels
    this.reelBackGfx.clear();
    this.reelBackGfx
      .roundRect(0, 0, this.width, this.height, 14)
      .fill({ color: KOI_COLORS.pondDark, alpha: 0.96 });

    for (let col = 0; col < KOI_COLS; col++) {
      const colX = this.padX + col * (this.cellW + this.gapX);
      const isCenterGold = col === 2 && this.isFreeSpins;
      this.reelBackGfx
        .roundRect(colX - 1.5, this.padY - 2, this.cellW + 3, this.height - this.padY * 2 + 4, 10)
        .fill({ color: isCenterGold ? 0x1a1506 : 0x091525, alpha: 0.92 })
        .stroke({
          color: isCenterGold ? KOI_COLORS.imperialGold : 0x1b3b54,
          width: isCenterGold ? 1.8 : 1,
          alpha: isCenterGold ? 0.85 : 0.65,
        });
    }

    // Position every 5x4 Mahjong-tablet tile node
    for (let col = 0; col < KOI_COLS; col++) {
      const colNodes = this.nodes[col];
      if (!colNodes) continue;
      for (let row = 0; row < KOI_ROWS; row++) {
        const node = colNodes[row];
        node.baseX = this.padX + col * (this.cellW + this.gapX) + this.cellW * 0.5;
        node.baseY = this.padY + row * (this.cellH + this.gapY) + this.cellH * 0.5;
        node.targetY = node.baseY;
        node.root.x = node.baseX;
        node.root.y = node.baseY + node.fallOffsetY;
        this.styleTileNode(node);
      }
    }
  }

  private styleTileNode(node: ReelTileNode): void {
    if (!this.textures) return;
    const { symbol, isGold } = node.cell;
    node.iconSprite.texture = this.textures[symbol];

    const w = this.cellW;
    const h = this.cellH;
    const innerPad = isGold ? 4.5 : 3.5;
    const imgSize = Math.min(w, h) - innerPad * 2;
    node.iconSprite.width = imgSize;
    node.iconSprite.height = imgSize;

    // Distinct Mahjong-Tablet Beveled Tile Frame (with unmistakable 24k Gold-Plated styling!)
    node.frameBg.clear();
    const radius = Math.max(7, Math.min(w, h) * 0.16);
    const hw = w * 0.5;
    const hh = h * 0.5;

    if (isGold) {
      // Liquid 24k Gold-Plated Mahjong Tile (PG Soft signature!)
      node.frameBg
        .roundRect(-hw, -hh, w, h, radius)
        .fill({ color: 0x3b2504, alpha: 0.98 })
        .stroke({ color: KOI_COLORS.goldBright, width: 2.6, alpha: 1 });
      node.frameBg
        .roundRect(-hw + 3, -hh + 3, w - 6, h - 6, Math.max(4, radius - 2))
        .stroke({ color: KOI_COLORS.imperialGold, width: 1.5, alpha: 0.92 });
      if (this.glowGoldTex) node.wildGlow.texture = this.glowGoldTex;
      node.wildGlow.width = w * 1.28;
      node.wildGlow.height = h * 1.28;
      node.wildGlow.alpha = 0.28;
    } else if (symbol === 'WILD') {
      node.frameBg
        .roundRect(-hw, -hh, w, h, radius)
        .fill({ color: 0x062534, alpha: 0.96 })
        .stroke({ color: KOI_COLORS.koiCyan, width: 2.4, alpha: 1 });
      if (this.glowCyanTex) node.wildGlow.texture = this.glowCyanTex;
      node.wildGlow.width = w * 1.35;
      node.wildGlow.height = h * 1.35;
      node.wildGlow.alpha = 0.42;
    } else if (symbol === 'SCATTER') {
      node.frameBg
        .roundRect(-hw, -hh, w, h, radius)
        .fill({ color: 0x260818, alpha: 0.96 })
        .stroke({ color: KOI_COLORS.lanternCrimson, width: 2.2, alpha: 0.96 });
      if (this.glowGoldTex) node.wildGlow.texture = this.glowGoldTex;
      node.wildGlow.width = w * 1.25;
      node.wildGlow.height = h * 1.25;
      node.wildGlow.alpha = 0.3;
    } else {
      // Crisp jade-obsidian cyber mahjong tile rim
      node.frameBg
        .roundRect(-hw, -hh, w, h, radius)
        .fill({ color: 0x071220, alpha: 0.96 })
        .stroke({
          color: node.isWinning ? KOI_COLORS.goldBright : 0x204260,
          width: node.isWinning ? 2.4 : 1.2,
          alpha: node.isWinning ? 1 : 0.78,
        });
      node.wildGlow.alpha = node.isWinning ? 0.32 : 0;
    }

    // Tiny corner lotus diamond indicator for Gold-Plated tiles
    node.badgeGfx.clear();
    if (isGold) {
      const bx = hw - 9;
      const by = -hh + 9;
      node.badgeGfx
        .poly([bx, by - 5, bx + 5, by, bx, by + 5, bx - 5, by])
        .fill({ color: KOI_COLORS.goldBright, alpha: 1 })
        .stroke({ color: 0x5c3400, width: 1 });
    }

    node.goldShimmer.width = w * 0.95;
    node.goldShimmer.height = h * 0.95;
  }

  public setFreeSpinsMode(active: boolean): void {
    if (this.isFreeSpins !== active) {
      this.isFreeSpins = active;
      this.layout();
    }
  }

  public setAnticipationCol(
    col: number | null,
    durationSec = 1.15,
    mode: 'scatter' | 'bigWin' | 'goldRush' = 'scatter',
  ): void {
    this.anticipationCol = col;
    this.anticipationElapsed = 0;
    this.anticipationDuration = Math.max(0.25, durationSec);
    this.anticipationColor =
      mode === 'bigWin'
        ? KOI_COLORS.koiCyan
        : mode === 'goldRush'
          ? KOI_COLORS.goldBright
          : KOI_COLORS.lanternCrimson;

    for (let c = 0; c < KOI_COLS; c++) {
      const container = this.colContainers[c];
      if (!container) continue;
      if (col === null) {
        container.alpha = 1;
      } else if (c === col) {
        container.alpha = 1;
      } else {
        // Softly dim non-tease columns so eyes lock onto the active slow-mo column!
        container.alpha = 0.5;
      }
    }
    if (col === null) {
      this.teaseFrameGfx.clear();
    }
  }

  public startSpin(): void {
    this.setAnticipationCol(null);
    this.activeWaysWins = [];
    this.beamsGfx.clear();
    for (let col = 0; col < KOI_COLS; col++) {
      this.colSpinning[col] = true;
      this.colSpinOffset[col] = 0;
      const blur = this.colBlurFilters[col];
      if (blur && this.colContainers[col]) {
        blur.strengthX = 0;
        blur.strengthY = 7;
        this.colContainers[col].filters = [blur];
      }
      const colNodes = this.nodes[col];
      if (colNodes) {
        for (const n of colNodes) {
          n.isWinning = false;
          n.popPhase = 0;
          n.morphPhase = 0;
          n.root.alpha = 1;
        }
      }
    }
  }

  public stopColumn(col: number, columnCells: KoiCell[]): void {
    if (col < 0 || col >= KOI_COLS) return;
    this.colSpinning[col] = false;
    this.colSpinOffset[col] = 0;
    if (this.colContainers[col]) {
      this.colContainers[col].filters = [];
    }
    const colNodes = this.nodes[col];
    if (!colNodes) return;

    for (let row = 0; row < KOI_ROWS; row++) {
      const node = colNodes[row];
      const cell = columnCells[row] ?? { symbol: 'KOI_GOLD', isGold: false };
      node.cell = { ...cell };
      node.isWinning = false;
      node.popPhase = 0;
      node.morphPhase = 0;
      node.fallOffsetY = -22;
      node.fallVelocity = 220;
      node.scalePulse = cell.symbol === 'SCATTER' || cell.isGold ? 0.24 : 0.12;
      node.root.alpha = 1;
      this.styleTileNode(node);
    }
  }

  public setGridImmediate(grid: KoiGridMatrix): void {
    this.currentGrid = grid;
    this.activeWaysWins = [];
    this.beamsGfx.clear();
    for (let col = 0; col < KOI_COLS; col++) {
      this.colSpinning[col] = false;
      if (this.colContainers[col]) this.colContainers[col].filters = [];
      const colNodes = this.nodes[col];
      if (!colNodes) continue;
      for (let row = 0; row < KOI_ROWS; row++) {
        const node = colNodes[row];
        node.cell = { ...(grid[col]?.[row] ?? { symbol: 'KOI_GOLD', isGold: false }) };
        node.isWinning = false;
        node.popPhase = 0;
        node.morphPhase = 0;
        node.fallOffsetY = 0;
        node.fallVelocity = 0;
        node.root.alpha = 1;
        node.root.scale.set(1);
        this.styleTileNode(node);
      }
    }
  }

  public highlightWaysWins(wins: KoiWaysWin[]): void {
    this.activeWaysWins = wins;
    const winSet = new Set<string>();
    for (const w of wins) {
      for (const pos of w.positions) {
        winSet.add(`${pos.col},${pos.row}`);
      }
    }
    for (let col = 0; col < KOI_COLS; col++) {
      const colNodes = this.nodes[col];
      if (!colNodes) continue;
      for (let row = 0; row < KOI_ROWS; row++) {
        const node = colNodes[row];
        node.isWinning = winSet.has(`${col},${row}`);
        if (node.isWinning) {
          node.scalePulse = 0.26;
        }
        this.styleTileNode(node);
      }
    }
    if (wins.length > 0) {
      this.shockTime = 0;
    }
  }

  public playCascadeAndGoldMorph(
    removed: KoiGridCoord[],
    transformedToWilds: KoiGridCoord[],
  ): void {
    // Non-gold winners shatter in neon petals
    for (const pos of removed) {
      const node = this.nodes[pos.col]?.[pos.row];
      if (node) {
        node.popPhase = 0.001;
        this.particles?.burstCellPop(node.baseX, node.baseY, 12);
      }
    }
    // Gold-plated winners flip & morph IN PLACE into glowing Cyber Lotus WILDs!
    for (const pos of transformedToWilds) {
      const node = this.nodes[pos.col]?.[pos.row];
      if (node) {
        node.morphPhase = 0.001;
        node.cell = { symbol: 'WILD', isGold: false };
        this.particles?.burstGoldMorph(node.baseX, node.baseY, 28);
        this.cellRipples.push({
          x: node.baseX,
          y: node.baseY,
          r: 8,
          maxR: this.cellW * 1.15,
          color: KOI_COLORS.goldBright,
        });
        // Launch glowing Golden Koi Spirit Orb arcing up toward the swimming Koi Sanctuary!
        this.spiritOrbs.push({
          x: node.baseX,
          y: node.baseY,
          startX: node.baseX,
          startY: node.baseY,
          ctrlX: node.baseX + (Math.random() - 0.5) * 110,
          ctrlY: node.baseY * 0.45,
          endX: this.width * 0.5,
          endY: -12,
          t: 0,
          color: KOI_COLORS.imperialGold,
        });
      }
    }
    if (transformedToWilds.length > 0) {
      this.shockTime = 0;
    }
  }

  public applyCascadeDrop(nextGrid: KoiGridMatrix): void {
    this.currentGrid = nextGrid;
    this.activeWaysWins = [];
    this.beamsGfx.clear();

    for (let col = 0; col < KOI_COLS; col++) {
      const colNodes = this.nodes[col];
      if (!colNodes) continue;
      for (let row = 0; row < KOI_ROWS; row++) {
        const node = colNodes[row];
        const nextCell = nextGrid[col][row];
        const changed =
          node.cell.symbol !== nextCell.symbol ||
          node.cell.isGold !== nextCell.isGold ||
          node.popPhase > 0;
        node.cell = { ...nextCell };
        node.isWinning = false;
        node.popPhase = 0;
        node.morphPhase = 0;
        node.root.alpha = 1;
        node.root.scale.set(1);
        if (changed) {
          node.fallOffsetY = -(this.cellH * 1.15);
          node.fallVelocity = 160;
          node.scalePulse = nextCell.symbol === 'WILD' ? 0.25 : 0.1;
        }
        this.styleTileNode(node);
      }
    }
  }

  public triggerBoardCelebration(coins = 22): void {
    this.shockTime = 0;
    this.particles?.spawnCoinFountain(this.width * 0.5, this.height * 0.85, coins);
  }

  private drawWaysConnections(): void {
    this.beamsGfx.clear();
    if (this.activeWaysWins.length === 0) return;

    const pulse = 0.65 + 0.35 * Math.sin(this.elapsed * 12);
    // Draw glowing water-silk arcs linking winning reels left-to-right for top 3 ways wins
    const shown = this.activeWaysWins.slice(0, 3);
    for (const win of shown) {
      const colorNum = parseInt(win.color.replace('#', ''), 16) || KOI_COLORS.koiCyan;
      const byCol: KoiGridCoord[][] = [[], [], [], [], []];
      for (const pos of win.positions) {
        byCol[pos.col]?.push(pos);
      }
      for (let c = 0; c < win.reelCount - 1; c++) {
        const fromList = byCol[c];
        const toList = byCol[c + 1];
        if (!fromList.length || !toList.length) continue;
        // Connect centroid of col c to centroid of col c+1 for crisp readability on 5x4
        const fx =
          fromList.reduce((s, p) => s + (this.nodes[p.col]?.[p.row]?.baseX ?? 0), 0) /
          fromList.length;
        const fy =
          fromList.reduce((s, p) => s + (this.nodes[p.col]?.[p.row]?.baseY ?? 0), 0) /
          fromList.length;
        const tx =
          toList.reduce((s, p) => s + (this.nodes[p.col]?.[p.row]?.baseX ?? 0), 0) /
          toList.length;
        const ty =
          toList.reduce((s, p) => s + (this.nodes[p.col]?.[p.row]?.baseY ?? 0), 0) /
          toList.length;

        this.beamsGfx
          .moveTo(fx, fy)
          .lineTo(tx, ty)
          .stroke({ color: colorNum, width: 5, alpha: 0.32 * pulse });
        this.beamsGfx
          .moveTo(fx, fy)
          .lineTo(tx, ty)
          .stroke({ color: 0xffffff, width: 1.8, alpha: 0.78 * pulse });
      }
    }
  }

  private tick(dt: number): void {
    this.elapsed += dt;

    // 1. Center Reel 3 Gold Aura Pulse during Neon Pond Free Spins
    this.goldColGfx.clear();
    if (this.isFreeSpins) {
      const colX = this.padX + 2 * (this.cellW + this.gapX);
      const a = 0.25 + 0.18 * Math.sin(this.elapsed * 4.5);
      this.goldColGfx
        .roundRect(colX - 2, this.padY - 2, this.cellW + 4, this.height - this.padY * 2 + 4, 10)
        .stroke({ color: KOI_COLORS.goldBright, width: 3, alpha: a });
    }

    // 1b. Blazing Anticipation Spotlight Column Frame & Slow-Mo Scanner Beam
    this.teaseFrameGfx.clear();
    if (this.anticipationCol !== null) {
      this.anticipationElapsed += dt;
      const colX = this.padX + this.anticipationCol * (this.cellW + this.gapX);
      const colH = this.height - this.padY * 2;
      const pulse = 0.6 + 0.4 * Math.sin(this.elapsed * 18);
      const scanY = this.padY + ((this.elapsed * 2.2) % 1) * colH;

      this.teaseFrameGfx
        .roundRect(colX - 2, this.padY - 2, this.cellW + 4, colH + 4, 11)
        .fill({ color: this.anticipationColor, alpha: 0.08 + 0.06 * pulse })
        .stroke({ color: this.anticipationColor, width: 3, alpha: 0.92 })
        .stroke({ color: 0xffffff, width: 1.2, alpha: 0.7 * pulse });

      this.teaseFrameGfx
        .rect(colX, Math.max(this.padY, scanY - 12), this.cellW, 24)
        .fill({ color: KOI_COLORS.goldBright, alpha: 0.22 * pulse });

      // Emit rising tension sparks along the spotlight reel
      if (Math.random() < 0.45) {
        this.particles?.burstGoldMorph(
          colX + Math.random() * this.cellW,
          this.padY + colH * (0.2 + Math.random() * 0.75),
          2,
        );
      }
    }

    // 2. Column spin motion & tile animations
    for (let col = 0; col < KOI_COLS; col++) {
      const colNodes = this.nodes[col];
      if (!colNodes) continue;

      if (this.colSpinning[col]) {
        const isSlowMoTease = this.anticipationCol === col;
        let speedMult = 19;
        const blur = this.colBlurFilters[col];
        if (isSlowMoTease) {
          // Smooth dramatic deceleration from crisp spin into suspenseful slow-mo crawl!
          const prog = Math.min(1, this.anticipationElapsed / this.anticipationDuration);
          const easeOut = 1 - Math.pow(1 - prog, 2.2);
          speedMult = 17 - easeOut * 13.4; // slows down to 3.6x crawl right before lock-in!
          if (blur) {
            blur.strengthY = Math.max(0, 6.5 * (1 - prog * 1.25));
          }
        } else if (blur) {
          blur.strengthY = 7;
        }

        this.colSpinOffset[col] += dt * (this.cellH * speedMult);
        const stepH = this.cellH + this.gapY;
        if (this.colSpinOffset[col] >= stepH) {
          this.colSpinOffset[col] -= stepH;
          for (let row = 0; row < KOI_ROWS; row++) {
            const sym = SPIN_POOL[Math.floor(Math.random() * SPIN_POOL.length)];
            const isGold =
              sym !== 'WILD' &&
              sym !== 'SCATTER' &&
              col >= 1 &&
              col <= 3 &&
              (this.isFreeSpins && col === 2 ? true : Math.random() < 0.22);
            colNodes[row].cell = { symbol: sym, isGold };
            this.styleTileNode(colNodes[row]);
          }
        }
        for (let row = 0; row < KOI_ROWS; row++) {
          const n = colNodes[row];
          n.root.x = n.baseX;
          n.root.y = n.baseY + this.colSpinOffset[col] - stepH * 0.5;
          n.root.scale.set(1, 1.05);
        }
        continue;
      }

      for (let row = 0; row < KOI_ROWS; row++) {
        const n = colNodes[row];

        // Elastic gravity settle
        if (Math.abs(n.fallOffsetY) > 0.4 || Math.abs(n.fallVelocity) > 4) {
          n.fallVelocity += 2400 * dt;
          n.fallOffsetY += n.fallVelocity * dt;
          if (n.fallOffsetY >= 0) {
            n.fallOffsetY = 0;
            n.fallVelocity = -n.fallVelocity * 0.22;
            if (Math.abs(n.fallVelocity) < 35) n.fallVelocity = 0;
          }
        } else {
          n.fallOffsetY = 0;
          n.fallVelocity = 0;
        }

        // Gold-to-WILD dramatic 3D horizontal card flip!
        if (n.morphPhase > 0) {
          n.morphPhase += dt * 3.1;
          const p = Math.min(1, n.morphPhase);
          const flipX = Math.abs(Math.cos(p * Math.PI));
          const boost = 1 + Math.sin(p * Math.PI) * 0.22;
          if (p >= 0.48 && n.iconSprite.texture !== this.textures?.WILD) {
            this.styleTileNode(n);
          }
          n.root.scale.set(Math.max(0.08, flipX) * boost, boost);
          if (p >= 1) {
            n.morphPhase = 0;
            n.root.scale.set(1);
          }
        } else if (n.popPhase > 0) {
          // Winning non-gold tile shatter fade
          n.popPhase += dt * 3.4;
          const p = Math.min(1, n.popPhase);
          n.root.alpha = Math.max(0, 1 - p);
          n.root.scale.set(1 + p * 0.28);
        } else {
          // Idle / Win pulse & gentle living motion on hero symbols
          n.scalePulse = Math.max(0, n.scalePulse - dt * 1.6);
          const winBob = n.isWinning ? 0.075 * Math.sin(this.elapsed * 14) : 0;
          const heroBreath =
            n.cell.symbol === 'WILD' || n.cell.symbol === 'SCATTER' || n.cell.symbol === 'KOI_GOLD'
              ? 0.025 * Math.sin(this.elapsed * 3.8 + col * 1.1 + row * 0.7)
              : 0;
          const s = 1 + n.scalePulse * 0.45 + winBob + heroBreath;
          n.root.scale.set(s);
          n.root.alpha = 1;
        }

        n.root.x = n.baseX;
        n.root.y = n.baseY + n.fallOffsetY;

        // Sweeping diagonal liquid-gold foil sheen on Gold-Plated tiles & WILDs
        if (n.cell.isGold || n.cell.symbol === 'WILD' || n.isWinning) {
          const wave = Math.sin(this.elapsed * 3.4 + col * 0.9 + row * 0.6);
          n.goldShimmer.alpha = Math.max(0, wave) * (n.cell.isGold ? 0.48 : 0.34);
          n.wildGlow.alpha =
            (n.cell.symbol === 'WILD' ? 0.42 : 0.28) + 0.14 * Math.sin(this.elapsed * 5 + col);
        } else {
          n.goldShimmer.alpha = 0;
        }
      }
    }

    // 3. Ways connection ribbons + expanding Gold->Wild rings + flying Spirit Orbs
    this.drawWaysConnections();

    for (let i = this.cellRipples.length - 1; i >= 0; i--) {
      const cr = this.cellRipples[i];
      cr.r += dt * 165;
      const p = cr.r / cr.maxR;
      if (p >= 1) {
        this.cellRipples.splice(i, 1);
        continue;
      }
      this.beamsGfx
        .circle(cr.x, cr.y, cr.r)
        .stroke({ color: cr.color, width: Math.max(1, 3.2 * (1 - p)), alpha: (1 - p) * 0.9 });
    }

    for (let i = this.spiritOrbs.length - 1; i >= 0; i--) {
      const orb = this.spiritOrbs[i];
      orb.t += dt * 1.65;
      if (orb.t >= 1) {
        this.spiritOrbs.splice(i, 1);
        continue;
      }
      const u = 1 - orb.t;
      orb.x = u * u * orb.startX + 2 * u * orb.t * orb.ctrlX + orb.t * orb.t * orb.endX;
      orb.y = u * u * orb.startY + 2 * u * orb.t * orb.ctrlY + orb.t * orb.t * orb.endY;
      this.beamsGfx
        .circle(orb.x, orb.y, 11 * (1 - orb.t * 0.3))
        .fill({ color: orb.color, alpha: 0.32 * (1 - orb.t * 0.4) });
      this.beamsGfx
        .circle(orb.x, orb.y, 5 * (1 - orb.t * 0.3))
        .fill({ color: 0xffffff, alpha: 0.92 * (1 - orb.t * 0.3) });
    }

    // 4. GLSL Ripple Shockwave on win / gold morph
    if (this.rippleFilter && this.shockTime >= 0) {
      this.shockTime += dt;
      const dur = 0.72;
      if (this.shockTime >= dur) {
        this.shockTime = -1;
        this.rippleFilter.setState(0.5, 0.5, 0, 0, 0.14, this.width / Math.max(1, this.height));
      } else {
        const p = this.shockTime / dur;
        this.rippleFilter.setState(
          0.5,
          0.5,
          p * 1.15,
          (1 - p) * (1 - p) * 0.036,
          0.16,
          this.width / Math.max(1, this.height),
        );
      }
    }

    this.particles?.update(dt);
  }

  public destroy(): void {
    this.destroyed = true;
    this.resizeObs?.disconnect();
    this.particles?.destroy();
    this.foilTex?.destroy(true);
    this.glowCyanTex?.destroy(true);
    this.glowGoldTex?.destroy(true);
    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
  }
}
