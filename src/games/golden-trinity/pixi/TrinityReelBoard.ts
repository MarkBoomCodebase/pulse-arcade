import {
  Application,
  BlurFilter,
  Container,
  Graphics,
  Rectangle,
  Sprite,
  Text,
  TextStyle,
  Texture,
} from 'pixi.js';
import type { AnticipationKind } from '../../../core/anticipation';
import { GUARDIAN_BY_SYMBOL, isCollectionSymbol } from '../config/guardiansConfig';
import { TRINITY_ALL_SYMBOLS, TRINITY_GRID_COLS, TRINITY_GRID_ROWS } from '../math/paytable';
import type {
  CollectionEvent,
  GuardianId,
  TrinityGridMatrix,
  TrinityGridPosition,
  TrinitySymbolId,
  WaysWin,
} from '../types';
import { ParticleEffectController } from './ParticleEffectController';
import {
  GUARDIAN_BRIGHT_COLOR,
  GUARDIAN_HEX_COLOR,
  TRINITY_COLORS,
  TrinityShockwaveFilter,
  createFallbackSymbolTexture,
  createSafeTrinityShockwaveFilter,
  createTrinityFoilSheenTexture,
  createTrinityGlowTexture,
  loadTrinitySymbolTextures,
} from './TrinityShaders';

export interface StopColumnOptions {
  isScatter?: boolean;
  doubleRows?: number[];
  collectionRows?: number[];
  instant?: boolean;
}

export interface CollectionCellAnchor {
  event: CollectionEvent;
  x: number;
  y: number;
  normX: number;
  normY: number;
  /** X coordinate along the top rim of the reel canvas aligned directly beneath the target Guardian. */
  targetTopX: number;
  /** Normalized 0..1 X target along the top rim for seamless cross-canvas handoff to CharacterManager. */
  targetTopNormX: number;
}

interface TileNode {
  root: Container;
  glowSprite: Sprite;
  frameBg: Graphics;
  artWrap: Container;
  artMask: Graphics;
  artSprite: Sprite;
  sheenSprite: Sprite;
  badgeWrap: Container;
  badgeBg: Graphics;
  badgeText: Text;
  shapeBadgeWrap: Container;
  shapeBadgeBg: Graphics;
  shapeBadgeText: Text;
  doubleBadgeWrap: Container;
  doubleBadgeBg: Graphics;
  doubleBadgeText: Text;
  winRing: Graphics;
  symbol: TrinitySymbolId;
  isDouble: boolean;
  isWinning: boolean;
  isCollectedHighlight: boolean;
  collectColor: number;
  scalePulse: number;
  sheenPhase: number;
}

interface ColumnState {
  container: Container;
  maskGfx: Graphics;
  blurFilter: BlurFilter;
  tiles: TileNode[];
  spinStrip: TileNode[];
  spinning: boolean;
  spinOffset: number;
  spinSpeed: number;
  landingBounce: number;
  landingVel: number;
}

interface ExpandedWildPillar {
  col: number;
  root: Container;
  pillarBg: Graphics;
  glowBeam: Sprite;
  crestBg: Graphics;
  crestText: Text;
  progress: number;
}

const COLS = TRINITY_GRID_COLS;
const ROWS = TRINITY_GRID_ROWS;

const GUARDIAN_TOP_NORM_X: Readonly<Record<GuardianId, number>> = {
  guardian_gold: 0.19,
  guardian_jade: 0.5,
  guardian_crimson: 0.81,
};

function createDefaultGrid(): TrinityGridMatrix {
  return [
    ['CROWN', 'COL_GOLD', 'A'],
    ['INGOT', 'WILD', 'K'],
    ['COL_JADE', 'SCATTER', 'LANTERN'],
    ['FAN', 'WILD', 'Q'],
    ['DRUM', 'COL_RUBY', 'TEN'],
  ];
}

function drawImperialOctagon(
  gfx: Graphics,
  hw: number,
  hh: number,
  cut: number,
): void {
  gfx.poly([
    -hw + cut,
    -hh,
    hw - cut,
    -hh,
    hw,
    -hh + cut,
    hw,
    hh - cut,
    hw - cut,
    hh,
    -hw + cut,
    hh,
    -hw,
    hh - cut,
    -hw,
    -hh + cut,
  ]);
}

function drawDiamondAccentCorners(
  gfx: Graphics,
  hw: number,
  hh: number,
  color: number,
  bright: number,
): void {
  const s = Math.max(4, Math.min(hw, hh) * 0.22);
  const corners: Array<[number, number]> = [
    [-hw + 2, -hh + 2],
    [hw - 2, -hh + 2],
    [hw - 2, hh - 2],
    [-hw + 2, hh - 2],
  ];
  for (const [cx, cy] of corners) {
    gfx
      .poly([cx, cy - s * 0.65, cx + s * 0.65, cy, cx, cy + s * 0.65, cx - s * 0.65, cy])
      .fill({ color, alpha: 0.9 })
      .stroke({ color: bright, width: 1, alpha: 0.9 });
  }
}

function drawLotusCornerPetals(
  gfx: Graphics,
  hw: number,
  hh: number,
  color: number,
  bright: number,
): void {
  const r = Math.max(3.2, Math.min(hw, hh) * 0.14);
  const corners: Array<[number, number]> = [
    [-hw + 5, -hh + 5],
    [hw - 5, -hh + 5],
    [hw - 5, hh - 5],
    [-hw + 5, hh - 5],
  ];
  for (const [cx, cy] of corners) {
    gfx
      .circle(cx, cy, r)
      .fill({ color, alpha: 0.32 })
      .stroke({ color: bright, width: 1.3, alpha: 0.92 });
  }
}

/**
 * 5×3 243-Ways PixiJS v8 GPU Reel Board for GOLDEN TRINITY FORTUNE (PLS-008).
 * Features:
 * - Imperial octagonal-seal tile frames with Color+Shape dual-coded Collection borders
 *   (`COL_GOLD` octagon `#FFB830`, `COL_JADE` lotus `#10E8A0`, `COL_RUBY` diamond `#FF2A55`)
 * - True Slow-Mo Anticipation (cubic-out reel deceleration, vertical blur clearing,
 *   non-active column dimming to `alpha = 0.46`, animated golden-crimson spotlight frame)
 * - Expanding Jade Wild full-reel pillars on reels 2–4
 * - Exact cell coordinate extraction + Bezier light trail launch to top Guardians
 * - Screen-space GLSL Shockwave Distortion Filter
 */
export class TrinityReelBoard {
  private readonly host: HTMLElement;
  private app: Application | null = null;

  private readonly boardRoot = new Container();
  private readonly boardBg = new Graphics();
  private readonly colsLayer = new Container();
  private readonly expandedWildLayer = new Container();
  private readonly waysTraceGfx = new Graphics();
  private readonly teaseGfx = new Graphics();
  private readonly payoutPillLayer = new Container();
  private particles: ParticleEffectController | null = null;
  private shockFilter: TrinityShockwaveFilter | null = null;

  private readonly columns: ColumnState[] = [];
  private readonly expandedPillars = new Map<number, ExpandedWildPillar>();
  private readonly ownedTextures: Texture[] = [];

  private symbolTextures: Record<TrinitySymbolId, Texture> | null = null;
  private foilSheenTex: Texture | null = null;
  private glowGoldTex: Texture | null = null;
  private glowJadeTex: Texture | null = null;
  private glowCrimsonTex: Texture | null = null;

  // Reusable payout pill
  private readonly pillContainer = new Container();
  private readonly pillBg = new Graphics();
  private readonly pillText = new Text({
    text: '',
    style: new TextStyle({
      fontFamily: '"Unbounded", "JetBrains Mono", monospace',
      fontSize: 15,
      fontWeight: '800',
      fill: '#FFEBA8',
    }),
  });

  private currentGrid: TrinityGridMatrix;
  private doubleKeys = new Set<string>();
  private activeWaysWins: WaysWin[] = [];
  private isBonusMode = false;
  private bonusModifiers: GuardianId[] = [];
  private reducedMotion = false;

  // Slow-Mo Anticipation state
  private anticipationCol: number | null = null;
  private anticipationElapsed = 0;
  private anticipationDuration = 1.15;
  private anticipationColor: number = TRINITY_COLORS.gold;
  private anticipationSecondary: number = TRINITY_COLORS.crimson;

  // Shockwave state
  private shockActive = false;
  private shockProgress = 0;
  private shockStrength = 0;
  private shockCenterX = 0.5;
  private shockCenterY = 0.5;
  private shockTint: number = TRINITY_COLORS.gold;

  private width = 410;
  private height = 280;
  private padX = 8;
  private padY = 8;
  private gapX = 5;
  private gapY = 5;
  private cellW = 74;
  private cellH = 84;
  private elapsed = 0;

  private resizeObs: ResizeObserver | null = null;
  private destroyed = false;

  constructor(host: HTMLElement, initialGrid?: TrinityGridMatrix) {
    this.host = host;
    this.currentGrid = (initialGrid ?? createDefaultGrid()).map((col) => [...col]);
    void this.init();
  }

  private async init(): Promise<void> {
    if (typeof window === 'undefined' || this.destroyed) return;
    const rect = this.host.getBoundingClientRect();
    this.width = Math.max(260, Math.round(rect.width || 410));
    this.height = Math.max(190, Math.round(rect.height || 280));

    const app = new Application();
    try {
      await app.init({
        width: this.width,
        height: this.height,
        backgroundColor: TRINITY_COLORS.obsidian,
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

    // Prepare instant procedural fallback textures so reels are 100% crisp immediately
    const initialMap: Partial<Record<TrinitySymbolId, Texture>> = {};
    for (const sym of TRINITY_ALL_SYMBOLS) {
      const fallback = createFallbackSymbolTexture(sym);
      initialMap[sym] = fallback;
      this.ownedTextures.push(fallback);
    }
    this.symbolTextures = initialMap as Record<TrinitySymbolId, Texture>;

    this.foilSheenTex = createTrinityFoilSheenTexture();
    this.glowGoldTex = createTrinityGlowTexture(TRINITY_COLORS.gold, 80);
    this.glowJadeTex = createTrinityGlowTexture(TRINITY_COLORS.jade, 80);
    this.glowCrimsonTex = createTrinityGlowTexture(TRINITY_COLORS.crimson, 80);
    this.ownedTextures.push(
      this.foilSheenTex,
      this.glowGoldTex,
      this.glowJadeTex,
      this.glowCrimsonTex,
    );

    this.waysTraceGfx.blendMode = 'add';
    this.teaseGfx.blendMode = 'add';

    this.pillText.anchor.set(0.5);
    this.pillContainer.addChild(this.pillBg, this.pillText);
    this.pillContainer.visible = false;
    this.payoutPillLayer.addChild(this.pillContainer);

    this.particles = new ParticleEffectController(140);

    this.shockFilter = createSafeTrinityShockwaveFilter();
    if (this.shockFilter) {
      this.boardRoot.filters = [this.shockFilter];
    }

    this.boardRoot.addChild(
      this.boardBg,
      this.colsLayer,
      this.expandedWildLayer,
      this.waysTraceGfx,
      this.teaseGfx,
      this.particles.container,
      this.payoutPillLayer,
    );
    app.stage.addChild(this.boardRoot);

    this.buildColumns();
    this.layout();

    // Progressive swap to Magnific studio key-art symbol sprites once loaded
    void loadTrinitySymbolTextures().then((loadedMap) => {
      if (this.destroyed) return;
      this.symbolTextures = loadedMap;
      this.refreshAllTileVisuals();
    });

    this.resizeObs = new ResizeObserver(() => {
      if (this.destroyed || !this.app) return;
      const r = this.host.getBoundingClientRect();
      const nw = Math.max(260, Math.round(r.width));
      const nh = Math.max(190, Math.round(r.height));
      if (Math.abs(nw - this.width) > 2 || Math.abs(nh - this.height) > 2) {
        this.width = nw;
        this.height = nh;
        this.app.renderer.resize(nw, nh);
        this.layout();
      }
    });
    this.resizeObs.observe(this.host);

    app.ticker.add((ticker) => this.tick(Math.min(0.05, ticker.deltaMS / 1000)));
  }

  private createTileNode(symbol: TrinitySymbolId, isDouble = false): TileNode {
    const root = new Container();

    const glowSprite = new Sprite(this.glowGoldTex ?? Texture.WHITE);
    glowSprite.anchor.set(0.5);
    glowSprite.blendMode = 'add';
    glowSprite.alpha = 0;

    const frameBg = new Graphics();

    const artWrap = new Container();
    const artMask = new Graphics();
    const artSprite = new Sprite(this.symbolTextures?.[symbol] ?? Texture.WHITE);
    artSprite.anchor.set(0.5);

    const sheenSprite = new Sprite(this.foilSheenTex ?? Texture.WHITE);
    sheenSprite.anchor.set(0.5);
    sheenSprite.blendMode = 'add';
    sheenSprite.alpha = 0;

    artWrap.addChild(artSprite, sheenSprite);
    artWrap.mask = artMask;

    // WILD / BONUS bottom plaque
    const badgeWrap = new Container();
    const badgeBg = new Graphics();
    const badgeText = new Text({
      text: '',
      style: new TextStyle({
        fontFamily: '"Unbounded", "Sora", sans-serif',
        fontSize: 9,
        fontWeight: '900',
        fill: '#0A0810',
        letterSpacing: 0.7,
      }),
    });
    badgeText.anchor.set(0.5);
    badgeWrap.addChild(badgeBg, badgeText);
    badgeWrap.visible = false;

    // Dual-coded top-right shape glyph badge for COL_GOLD / COL_JADE / COL_RUBY
    const shapeBadgeWrap = new Container();
    const shapeBadgeBg = new Graphics();
    const shapeBadgeText = new Text({
      text: '',
      style: new TextStyle({
        fontFamily: '"Sora", sans-serif',
        fontSize: 11,
        fontWeight: '900',
        fill: '#0A0810',
      }),
    });
    shapeBadgeText.anchor.set(0.5);
    shapeBadgeWrap.addChild(shapeBadgeBg, shapeBadgeText);
    shapeBadgeWrap.visible = false;

    // Super-emblem +2 badge on rare doublePositions
    const doubleBadgeWrap = new Container();
    const doubleBadgeBg = new Graphics();
    const doubleBadgeText = new Text({
      text: '+2',
      style: new TextStyle({
        fontFamily: '"Unbounded", "JetBrains Mono", monospace',
        fontSize: 10,
        fontWeight: '900',
        fill: '#0A0810',
      }),
    });
    doubleBadgeText.anchor.set(0.5);
    doubleBadgeWrap.addChild(doubleBadgeBg, doubleBadgeText);
    doubleBadgeWrap.visible = false;

    const winRing = new Graphics();
    winRing.blendMode = 'add';
    winRing.visible = false;

    root.addChild(
      glowSprite,
      frameBg,
      artWrap,
      artMask,
      badgeWrap,
      shapeBadgeWrap,
      doubleBadgeWrap,
      winRing,
    );

    return {
      root,
      glowSprite,
      frameBg,
      artWrap,
      artMask,
      artSprite,
      sheenSprite,
      badgeWrap,
      badgeBg,
      badgeText,
      shapeBadgeWrap,
      shapeBadgeBg,
      shapeBadgeText,
      doubleBadgeWrap,
      doubleBadgeBg,
      doubleBadgeText,
      winRing,
      symbol,
      isDouble,
      isWinning: false,
      isCollectedHighlight: false,
      collectColor: TRINITY_COLORS.gold,
      scalePulse: 0,
      sheenPhase: Math.random() * Math.PI * 2,
    };
  }

  private buildColumns(): void {
    for (let c = 0; c < COLS; c += 1) {
      const container = new Container();
      const maskGfx = new Graphics();
      const blurFilter = new BlurFilter({ strengthX: 0, strengthY: 0, quality: 2 });

      const tiles: TileNode[] = [];
      for (let r = 0; r < ROWS; r += 1) {
        const sym = this.currentGrid[c]?.[r] ?? 'CROWN';
        const isDbl = this.doubleKeys.has(`${c},${r}`);
        const node = this.createTileNode(sym, isDbl);
        container.addChild(node.root);
        tiles.push(node);
      }

      const spinStrip: TileNode[] = [];
      for (let s = 0; s < ROWS + 1; s += 1) {
        const sym = TRINITY_ALL_SYMBOLS[(c * 3 + s) % TRINITY_ALL_SYMBOLS.length];
        const node = this.createTileNode(sym, false);
        node.root.visible = false;
        container.addChild(node.root);
        spinStrip.push(node);
      }

      container.mask = maskGfx;
      this.colsLayer.addChild(container, maskGfx);

      this.columns.push({
        container,
        maskGfx,
        blurFilter,
        tiles,
        spinStrip,
        spinning: false,
        spinOffset: 0,
        spinSpeed: 1520 + c * 85,
        landingBounce: 0,
        landingVel: 0,
      });
    }
  }

  private styleTile(node: TileNode): void {
    const w = this.cellW;
    const h = this.cellH;
    const hw = w * 0.5;
    const hh = h * 0.5;
    const cut = Math.max(6, Math.min(w, h) * 0.14);

    const sym = node.symbol;
    const isWild = sym === 'WILD';
    const isScatter = sym === 'SCATTER';
    const isCol = isCollectionSymbol(sym);
    const isHigh =
      sym === 'CROWN' ||
      sym === 'INGOT' ||
      sym === 'LANTERN' ||
      sym === 'FAN' ||
      sym === 'DRUM';

    let borderColor: number = isWild
      ? TRINITY_COLORS.gold
      : isScatter
        ? TRINITY_COLORS.crimson
        : isHigh
          ? 0xa87a2e
          : 0x3b2c52;
    let brightColor: number = TRINITY_COLORS.goldBright;
    let bgColor = isWild ? 0x1a1106 : isScatter ? 0x1d0914 : 0x0d0915;

    if (isCol) {
      const cfg = GUARDIAN_BY_SYMBOL[sym];
      borderColor = GUARDIAN_HEX_COLOR[cfg.id];
      brightColor = GUARDIAN_BRIGHT_COLOR[cfg.id];
      bgColor =
        cfg.id === 'guardian_gold'
          ? 0x1d1305
          : cfg.id === 'guardian_jade'
            ? 0x061b16
            : 0x1f0710;
    }

    // 1. Distinct Imperial Octagonal-Seal Tile Frame
    node.frameBg.clear();
    drawImperialOctagon(node.frameBg, hw, hh, cut);
    node.frameBg
      .fill({ color: bgColor, alpha: 0.98 })
      .stroke({
        color: node.isWinning ? TRINITY_COLORS.goldBright : borderColor,
        width: isCol || isWild || isScatter || node.isWinning ? 2.4 : 1.2,
        alpha: 0.96,
      });

    // Dual-coded geometric inner filigree matching each Guardian shape!
    if (sym === 'COL_GOLD') {
      drawImperialOctagon(node.frameBg, hw - 3.2, hh - 3.2, Math.max(4, cut - 2));
      node.frameBg.stroke({ color: TRINITY_COLORS.goldBright, width: 1.1, alpha: 0.78 });
    } else if (sym === 'COL_JADE') {
      drawLotusCornerPetals(node.frameBg, hw, hh, TRINITY_COLORS.jade, TRINITY_COLORS.jadeBright);
    } else if (sym === 'COL_RUBY') {
      drawDiamondAccentCorners(
        node.frameBg,
        hw,
        hh,
        TRINITY_COLORS.crimson,
        TRINITY_COLORS.crimsonBright,
      );
    } else if (isWild || isScatter) {
      drawImperialOctagon(node.frameBg, hw - 3, hh - 3, Math.max(4, cut - 2));
      node.frameBg.stroke({ color: brightColor, width: 0.95, alpha: 0.6 });
    }

    // 2. Masked Studio Key-Art Sprite (aspect-contain so emblems never clip!)
    const inset = 3.5;
    const innerW = Math.max(8, w - inset * 2);
    const innerH = Math.max(8, h - inset * 2);
    node.artMask.clear();
    drawImperialOctagon(node.artMask, innerW * 0.5, innerH * 0.5, Math.max(4, cut - 2));
    node.artMask.fill(0xffffff);

    const tex = this.symbolTextures?.[sym];
    if (tex) {
      node.artSprite.texture = tex;
      const tw = Math.max(1, tex.width);
      const th = Math.max(1, tex.height);
      const fit = Math.min(innerW / tw, innerH / th) * (isWild || isScatter ? 1.04 : 1.08);
      node.artSprite.scale.set(fit);
      node.artSprite.position.set(0, isWild || isScatter ? -innerH * 0.05 : 0);
    }

    node.sheenSprite.width = innerW * 1.45;
    node.sheenSprite.height = innerH * 1.45;

    // 3. Soft radial back-glow on specials, collection symbols, or winning tiles
    if (isCol) {
      const cfg = GUARDIAN_BY_SYMBOL[sym];
      const glowTex =
        cfg.id === 'guardian_gold'
          ? this.glowGoldTex
          : cfg.id === 'guardian_jade'
            ? this.glowJadeTex
            : this.glowCrimsonTex;
      if (glowTex) node.glowSprite.texture = glowTex;
      node.glowSprite.width = w * 1.42;
      node.glowSprite.height = h * 1.42;
      node.glowSprite.alpha = node.isCollectedHighlight ? 0.68 : 0.36;
    } else if (isWild || isScatter || node.isWinning) {
      if (this.glowGoldTex && this.glowCrimsonTex) {
        node.glowSprite.texture = isScatter ? this.glowCrimsonTex : this.glowGoldTex;
      }
      node.glowSprite.width = w * 1.38;
      node.glowSprite.height = h * 1.38;
      node.glowSprite.alpha = node.isWinning ? 0.45 : 0.3;
    } else {
      node.glowSprite.alpha = 0;
    }

    // 4. Bottom plaque for WILD / SCATTER
    if (isWild || isScatter) {
      node.badgeWrap.visible = true;
      const bw = Math.min(innerW * 0.88, Math.max(40, w * 0.78));
      const bh = Math.max(14, Math.min(18, h * 0.21));
      node.badgeWrap.position.set(0, hh - bh * 0.5 - 3);
      node.badgeBg.clear();
      if (isWild) {
        node.badgeBg
          .roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 4)
          .fill(TRINITY_COLORS.gold)
          .stroke({ color: TRINITY_COLORS.goldBright, width: 1.2 });
        node.badgeText.style.fill = '#0A0810';
        node.badgeText.text = 'WILD';
      } else {
        node.badgeBg
          .roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 4)
          .fill(0xa81336)
          .stroke({ color: TRINITY_COLORS.gold, width: 1.3 });
        node.badgeText.style.fill = '#FFF6D8';
        node.badgeText.text = 'BONUS';
      }
      node.badgeText.style.fontSize = Math.max(8, Math.min(10, Math.round(bh * 0.58)));
    } else {
      node.badgeWrap.visible = false;
    }

    // 5. Dual-coded Shape Badge (top-right) & Super-Emblem +2 Badge (bottom-left) on Collection symbols
    if (isCol) {
      const cfg = GUARDIAN_BY_SYMBOL[sym];
      const badgeR = Math.max(8, Math.min(11, Math.min(w, h) * 0.14));
      node.shapeBadgeWrap.visible = true;
      node.shapeBadgeWrap.position.set(hw - badgeR - 3, -hh + badgeR + 3);
      node.shapeBadgeBg.clear();
      node.shapeBadgeBg
        .circle(0, 0, badgeR)
        .fill({ color: borderColor, alpha: 0.96 })
        .stroke({ color: 0x0a0810, width: 1.6 });
      node.shapeBadgeText.text = cfg.shapeGlyph;
      node.shapeBadgeText.style.fontSize = Math.max(9, Math.round(badgeR * 1.15));

      if (node.isDouble) {
        node.doubleBadgeWrap.visible = true;
        const dbw = Math.max(22, badgeR * 2.5);
        const dbh = Math.max(15, badgeR * 1.5);
        node.doubleBadgeWrap.position.set(-hw + dbw * 0.5 + 3, hh - dbh * 0.5 - 3);
        node.doubleBadgeBg.clear();
        node.doubleBadgeBg
          .roundRect(-dbw * 0.5, -dbh * 0.5, dbw, dbh, 5)
          .fill(0xfff5cc)
          .stroke({ color: borderColor, width: 1.6 });
        node.doubleBadgeText.style.fontSize = Math.max(9, Math.round(dbh * 0.62));
      } else {
        node.doubleBadgeWrap.visible = false;
      }
    } else {
      node.shapeBadgeWrap.visible = false;
      node.doubleBadgeWrap.visible = false;
    }

    // 6. Winning / Collection highlight ring
    node.winRing.clear();
    const ringCol = node.isCollectedHighlight ? node.collectColor : TRINITY_COLORS.gold;
    const ringInner = node.isCollectedHighlight ? 0xffffff : TRINITY_COLORS.jade;
    drawImperialOctagon(node.winRing, hw + 1.5, hh + 1.5, cut + 1);
    node.winRing.stroke({ color: ringCol, width: 3.0, alpha: 0.96 });
    drawImperialOctagon(node.winRing, hw - 2, hh - 2, Math.max(4, cut - 1));
    node.winRing.stroke({ color: ringInner, width: 1.4, alpha: 0.82 });
    node.winRing.visible = node.isWinning || node.isCollectedHighlight;
  }

  private refreshAllTileVisuals(): void {
    for (let c = 0; c < this.columns.length; c += 1) {
      const col = this.columns[c];
      for (const tv of col.tiles) this.styleTile(tv);
      for (const stv of col.spinStrip) this.styleTile(stv);
    }
  }

  private layout(): void {
    this.boardRoot.filterArea = new Rectangle(0, 0, this.width, this.height);
    this.padX = Math.max(6, Math.round(this.width * 0.02));
    this.padY = Math.max(6, Math.round(this.height * 0.024));
    this.gapX = Math.max(4, Math.round(this.width * 0.013));
    this.gapY = Math.max(4, Math.round(this.height * 0.018));

    this.cellW = Math.max(24, (this.width - this.padX * 2 - this.gapX * (COLS - 1)) / COLS);
    this.cellH = Math.max(24, (this.height - this.padY * 2 - this.gapY * (ROWS - 1)) / ROWS);

    const accentColor = this.isBonusMode
      ? this.bonusModifiers.includes('guardian_crimson')
        ? TRINITY_COLORS.crimson
        : this.bonusModifiers.includes('guardian_jade')
          ? TRINITY_COLORS.jade
          : TRINITY_COLORS.gold
      : TRINITY_COLORS.gold;

    // Imperial Lacquer Obsidian Reel Bay
    this.boardBg.clear();
    this.boardBg
      .roundRect(1, 1, Math.max(4, this.width - 2), Math.max(4, this.height - 2), 12)
      .fill({ color: this.isBonusMode ? 0x120916 : TRINITY_COLORS.obsidian, alpha: 0.97 })
      .stroke({ color: accentColor, width: 1.8, alpha: 0.72 });

    // Subtle column well bays + gilded crimson-gold divider hairlines
    for (let c = 0; c < COLS; c += 1) {
      const colLeft = this.padX + c * (this.cellW + this.gapX);
      this.boardBg
        .roundRect(colLeft - 1, this.padY - 1, this.cellW + 2, this.height - this.padY * 2 + 2, 7)
        .fill({ color: c % 2 === 1 ? 0x130c1b : 0x0e0914, alpha: 0.82 });
      if (c > 0) {
        const divX = colLeft - this.gapX * 0.5;
        this.boardBg
          .moveTo(divX, this.padY + 6)
          .lineTo(divX, this.height - this.padY - 6)
          .stroke({ color: TRINITY_COLORS.gold, width: 1, alpha: 0.34 });
      }
    }

    for (let c = 0; c < this.columns.length; c += 1) {
      const col = this.columns[c];
      const colLeft = this.padX + c * (this.cellW + this.gapX);
      const colCenterX = colLeft + this.cellW * 0.5;

      col.maskGfx.clear();
      col.maskGfx
        .rect(colLeft - 2, this.padY - 2, this.cellW + 4, this.height - this.padY * 2 + 4)
        .fill(0xffffff);

      for (let r = 0; r < ROWS; r += 1) {
        const tv = col.tiles[r];
        this.styleTile(tv);
        tv.root.position.set(
          colCenterX,
          this.padY + r * (this.cellH + this.gapY) + this.cellH * 0.5,
        );
      }
      for (let s = 0; s < col.spinStrip.length; s += 1) {
        const stv = col.spinStrip[s];
        this.styleTile(stv);
        stv.root.x = colCenterX;
      }
    }

    this.layoutExpandedPillars();
  }

  private layoutExpandedPillars(): void {
    const colH = this.height - this.padY * 2;
    for (const pillar of this.expandedPillars.values()) {
      const colLeft = this.padX + pillar.col * (this.cellW + this.gapX);
      const cx = colLeft + this.cellW * 0.5;
      const cy = this.padY + colH * 0.5;

      pillar.root.position.set(cx, cy);
      pillar.pillarBg.clear();
      pillar.pillarBg
        .roundRect(-this.cellW * 0.5, -colH * 0.5, this.cellW, colH, 8)
        .fill({ color: 0x06291f, alpha: 0.82 })
        .stroke({ color: TRINITY_COLORS.jade, width: 2.6, alpha: 0.96 })
        .roundRect(-this.cellW * 0.5 + 3, -colH * 0.5 + 3, this.cellW - 6, colH - 6, 6)
        .stroke({ color: TRINITY_COLORS.goldBright, width: 1.2, alpha: 0.85 });

      pillar.glowBeam.width = this.cellW * 1.45;
      pillar.glowBeam.height = colH * 1.12;

      const bw = Math.min(this.cellW * 0.9, 68);
      const bh = 22;
      pillar.crestBg.clear();
      pillar.crestBg
        .roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 6)
        .fill(TRINITY_COLORS.jade)
        .stroke({ color: TRINITY_COLORS.goldBright, width: 1.6 });
      pillar.crestText.style.fontSize = Math.max(9, Math.min(11, Math.round(bw * 0.17)));
    }
  }

  // ==========================================================================
  // Public Reel Board API
  // ==========================================================================

  public getCellCenter(col: number, row: number): { x: number; y: number } {
    const clampedCol = Math.max(0, Math.min(COLS - 1, col));
    const clampedRow = Math.max(0, Math.min(ROWS - 1, row));
    return {
      x: this.padX + clampedCol * (this.cellW + this.gapX) + this.cellW * 0.5,
      y: this.padY + clampedRow * (this.cellH + this.gapY) + this.cellH * 0.5,
    };
  }

  public getParticles(): ParticleEffectController | null {
    return this.particles;
  }

  public setGridImmediate(
    grid: TrinityGridMatrix,
    opts?: { doublePositions?: TrinityGridPosition[]; expandedWildCols?: number[] },
  ): void {
    this.currentGrid = grid.map((col) => [...col]);
    this.doubleKeys.clear();
    if (opts?.doublePositions) {
      for (const pos of opts.doublePositions) {
        this.doubleKeys.add(`${pos.col},${pos.row}`);
      }
    }

    this.clearHighlights();

    for (let c = 0; c < this.columns.length; c += 1) {
      const col = this.columns[c];
      col.spinning = false;
      col.landingBounce = 0;
      col.landingVel = 0;
      col.container.filters = null;
      col.container.alpha = 1;
      for (const stv of col.spinStrip) stv.root.visible = false;
      for (let r = 0; r < ROWS; r += 1) {
        const tv = col.tiles[r];
        tv.symbol = this.currentGrid[c]?.[r] ?? 'CROWN';
        tv.isDouble = this.doubleKeys.has(`${c},${r}`);
        tv.isWinning = false;
        tv.isCollectedHighlight = false;
        tv.scalePulse = 0;
        tv.root.visible = true;
        this.styleTile(tv);
      }
    }

    if (opts?.expandedWildCols && opts.expandedWildCols.length > 0) {
      this.expandWildCols(opts.expandedWildCols);
    }
  }

  public startSpin(): void {
    this.clearHighlights();
    this.setAnticipationCol(null);
    this.doubleKeys.clear();

    for (let c = 0; c < this.columns.length; c += 1) {
      const col = this.columns[c];
      col.spinning = true;
      col.spinOffset = Math.random() * this.cellH;
      col.spinSpeed = 1480 + c * 95;
      col.landingBounce = 0;
      col.landingVel = 0;
      col.container.alpha = 1;
      col.blurFilter.strengthX = 0;
      col.blurFilter.strengthY = this.reducedMotion ? 2.5 : 10;
      col.container.filters = [col.blurFilter];

      for (const tv of col.tiles) {
        tv.isWinning = false;
        tv.isCollectedHighlight = false;
        tv.isDouble = false;
        tv.root.visible = false;
      }

      for (let s = 0; s < col.spinStrip.length; s += 1) {
        const stv = col.spinStrip[s];
        stv.symbol =
          TRINITY_ALL_SYMBOLS[
            (c * 2 + s + Math.floor(Math.random() * TRINITY_ALL_SYMBOLS.length)) %
              TRINITY_ALL_SYMBOLS.length
          ];
        stv.isDouble = false;
        this.styleTile(stv);
        stv.root.visible = true;
      }
    }
  }

  public stopColumn(
    colIdx: number,
    colSymbols: TrinitySymbolId[],
    opts?: StopColumnOptions,
  ): void {
    if (colIdx < 0 || colIdx >= COLS) return;
    this.currentGrid[colIdx] = colSymbols.slice(0, ROWS);

    const doubleRowSet = new Set(opts?.doubleRows ?? []);
    for (let r = 0; r < ROWS; r += 1) {
      const key = `${colIdx},${r}`;
      if (doubleRowSet.has(r)) this.doubleKeys.add(key);
      else this.doubleKeys.delete(key);
    }

    const col = this.columns[colIdx];
    if (!col) return;

    col.spinning = false;
    col.container.filters = null;
    col.container.alpha = 1;
    col.landingBounce = opts?.instant ? 0 : -Math.max(12, this.cellH * 0.22);
    col.landingVel = opts?.instant ? 0 : 340;

    if (this.anticipationCol === colIdx) {
      this.setAnticipationCol(null);
    }

    for (const stv of col.spinStrip) stv.root.visible = false;

    for (let r = 0; r < ROWS; r += 1) {
      const sym = colSymbols[r] ?? this.currentGrid[colIdx][r] ?? 'CROWN';
      const tv = col.tiles[r];
      tv.symbol = sym;
      tv.isDouble = doubleRowSet.has(r);
      tv.isWinning = false;
      tv.isCollectedHighlight = false;
      tv.root.visible = true;

      const isCol = isCollectionSymbol(sym);
      tv.scalePulse =
        sym === 'SCATTER' || sym === 'WILD' || isCol ? (opts?.instant ? 0.14 : 0.32) : 0.08;
      this.styleTile(tv);

      if (!opts?.instant) {
        const pt = this.getCellCenter(colIdx, r);
        if (sym === 'SCATTER' && opts?.isScatter) {
          this.particles?.burstSymbolHighlight(pt.x, pt.y, TRINITY_COLORS.crimson, 16);
          this.triggerShockwave(pt.x / this.width, pt.y / this.height, 0.72, TRINITY_COLORS.gold);
        } else if (isCol) {
          const cfg = GUARDIAN_BY_SYMBOL[sym];
          this.particles?.burstSymbolHighlight(
            pt.x,
            pt.y,
            GUARDIAN_HEX_COLOR[cfg.id],
            tv.isDouble ? 14 : 8,
          );
        }
      }
    }

    if (!opts?.instant) {
      const bottomPt = this.getCellCenter(colIdx, ROWS - 1);
      this.particles?.burstSymbolHighlight(
        bottomPt.x,
        bottomPt.y + this.cellH * 0.35,
        opts?.isScatter ? TRINITY_COLORS.crimson : TRINITY_COLORS.gold,
        opts?.isScatter ? 12 : 6,
      );
    }
  }

  /**
   * Slow-Mo Anticipation on a target spinning reel column:
   * - Smooth cubic-out reel deceleration + vertical blur clearing
   * - Non-active columns dimmed to `alpha = 0.46`
   * - Animated golden-crimson spotlight frame + rising sparks
   */
  public setAnticipationCol(
    col: number | null,
    durationSec = 1.15,
    kind: AnticipationKind = 'scatter',
  ): void {
    this.anticipationCol = col;
    this.anticipationElapsed = 0;
    this.anticipationDuration = Math.max(0.25, durationSec);
    if (kind === 'goldRush') {
      this.anticipationColor = TRINITY_COLORS.gold;
      this.anticipationSecondary = TRINITY_COLORS.jade;
    } else if (kind === 'bigWin') {
      this.anticipationColor = TRINITY_COLORS.crimson;
      this.anticipationSecondary = TRINITY_COLORS.gold;
    } else {
      this.anticipationColor = TRINITY_COLORS.gold;
      this.anticipationSecondary = TRINITY_COLORS.crimson;
    }

    for (let c = 0; c < this.columns.length; c += 1) {
      this.columns[c].container.alpha = col === null || c === col ? 1 : 0.46;
    }
    if (col === null) {
      this.teaseGfx.clear();
    }
  }

  public highlightWaysWins(
    wins: WaysWin[],
    spinMultiplier = 1,
    baseWin = 0,
  ): void {
    this.activeWaysWins = wins;

    const winKeys = new Set<string>();
    for (const w of wins) {
      for (const p of w.positions) {
        winKeys.add(`${p.col},${p.row}`);
      }
    }

    for (let c = 0; c < this.columns.length; c += 1) {
      for (let r = 0; r < ROWS; r += 1) {
        const tv = this.columns[c].tiles[r];
        const hit = winKeys.has(`${c},${r}`);
        tv.isWinning = hit;
        if (hit) {
          tv.scalePulse = 0.28;
          const pt = this.getCellCenter(c, r);
          this.particles?.burstSymbolHighlight(pt.x, pt.y, TRINITY_COLORS.gold, 8);
        }
        this.styleTile(tv);
      }
    }

    if (wins.length > 0 && baseWin > 0) {
      this.pillText.text =
        spinMultiplier > 1
          ? `×${spinMultiplier}  +${baseWin.toFixed(2)}`
          : `+${baseWin.toFixed(2)}`;
      const pw = Math.max(96, this.pillText.width + 28);
      const ph = 28;
      this.pillBg.clear();
      this.pillBg
        .roundRect(-pw * 0.5, -ph * 0.5, pw, ph, 14)
        .fill({ color: 0x0a0810, alpha: 0.94 })
        .stroke({ color: TRINITY_COLORS.gold, width: 1.8 });
      this.pillContainer.position.set(this.width * 0.5, this.height * 0.5);
      this.pillContainer.scale.set(0.7);
      this.pillContainer.visible = true;

      if (wins.length >= 3 || spinMultiplier >= 3) {
        this.triggerShockwave(0.5, 0.5, 0.9, TRINITY_COLORS.gold);
      }
    } else {
      this.pillContainer.visible = false;
    }
  }

  /**
   * Highlights every landed Collection cell in its matching Guardian's color,
   * emits a GPU symbol highlight burst, and returns exact canvas coordinates
   * `(x, y)` + aligned top-rim target X for `ParticleEffectController`.
   */
  public highlightCollectionCells(events: CollectionEvent[]): CollectionCellAnchor[] {
    const anchors: CollectionCellAnchor[] = [];

    for (const event of events) {
      const col = this.columns[event.col];
      const tv = col?.tiles[event.row];
      const color = GUARDIAN_HEX_COLOR[event.characterId];

      if (tv) {
        tv.isCollectedHighlight = true;
        tv.collectColor = color;
        tv.scalePulse = event.isDouble ? 0.42 : 0.32;
        this.styleTile(tv);
      }

      const pt = this.getCellCenter(event.col, event.row);
      this.particles?.burstSymbolHighlight(pt.x, pt.y, color, event.isDouble ? 16 : 11);

      const targetTopNormX = GUARDIAN_TOP_NORM_X[event.characterId];
      anchors.push({
        event,
        x: pt.x,
        y: pt.y,
        normX: pt.x / Math.max(1, this.width),
        normY: pt.y / Math.max(1, this.height),
        targetTopX: this.width * targetTopNormX,
        targetTopNormX,
      });
    }

    return anchors;
  }

  /**
   * Launches the lower half of a curved Quadratic Bezier Light Trail from a landed
   * reel cell straight up to the top edge aligned under the matching Guardian.
   */
  public launchCollectionTrailToTop(
    anchor: CollectionCellAnchor,
    durationMs: number,
    onReachTop?: () => void,
  ): void {
    const color = GUARDIAN_HEX_COLOR[anchor.event.characterId];
    if (!this.particles || this.destroyed) {
      onReachTop?.();
      return;
    }
    this.particles.launchCollectionTrail(
      anchor.x,
      anchor.y,
      anchor.targetTopX,
      3,
      color,
      durationMs,
      onReachTop,
      {
        curveBiasX: (anchor.x - anchor.targetTopX) * 0.25,
        curveLiftY: -18,
        isDouble: anchor.event.isDouble,
      },
    );
  }

  /**
   * Expands center reels (`cols` subset of `[1, 2, 3]`) into full-column
   * Jade Oracle Expanding Wild pillars during Jade / Trinity Free Spins.
   */
  public expandWildCols(cols: number[]): void {
    this.clearExpandedWildCols();
    if (cols.length === 0) return;

    for (const c of cols) {
      if (c < 0 || c >= COLS) continue;
      const root = new Container();
      const pillarBg = new Graphics();
      const glowBeam = new Sprite(this.glowJadeTex ?? Texture.WHITE);
      glowBeam.anchor.set(0.5);
      glowBeam.blendMode = 'add';
      glowBeam.alpha = 0.52;

      const crestBg = new Graphics();
      const crestText = new Text({
        text: 'WILD',
        style: new TextStyle({
          fontFamily: '"Unbounded", "Sora", sans-serif',
          fontSize: 11,
          fontWeight: '900',
          fill: '#0A0810',
          letterSpacing: 1.0,
        }),
      });
      crestText.anchor.set(0.5);

      root.addChild(glowBeam, pillarBg, crestBg, crestText);
      root.scale.set(1, 0.15);
      this.expandedWildLayer.addChild(root);

      this.expandedPillars.set(c, {
        col: c,
        root,
        pillarBg,
        glowBeam,
        crestBg,
        crestText,
        progress: 0,
      });

      // Update underlying tile visuals to WILD
      const colState = this.columns[c];
      if (colState) {
        for (let r = 0; r < ROWS; r += 1) {
          this.currentGrid[c][r] = 'WILD';
          const tv = colState.tiles[r];
          tv.symbol = 'WILD';
          tv.scalePulse = 0.25;
          this.styleTile(tv);
        }
      }

      const center = this.getCellCenter(c, 1);
      this.particles?.burstJadePetals(center.x, center.y, 18);
    }

    this.layoutExpandedPillars();
    this.triggerShockwave(0.5, 0.5, 1.05, TRINITY_COLORS.jade);
  }

  private clearExpandedWildCols(): void {
    for (const pillar of this.expandedPillars.values()) {
      this.expandedWildLayer.removeChild(pillar.root);
      pillar.root.destroy({ children: true });
    }
    this.expandedPillars.clear();
  }

  public clearHighlights(): void {
    this.activeWaysWins = [];
    this.waysTraceGfx.clear();
    this.teaseGfx.clear();
    this.pillContainer.visible = false;
    this.clearExpandedWildCols();

    for (let c = 0; c < this.columns.length; c += 1) {
      const col = this.columns[c];
      col.container.alpha = 1;
      for (const tv of col.tiles) {
        if (tv.isWinning || tv.isCollectedHighlight) {
          tv.isWinning = false;
          tv.isCollectedHighlight = false;
          this.styleTile(tv);
        }
      }
    }
  }

  public triggerShockwave(
    nx = 0.5,
    ny = 0.5,
    strength = 1.0,
    tintColor: number = TRINITY_COLORS.gold,
  ): void {
    this.shockCenterX = Math.max(0.05, Math.min(0.95, nx));
    this.shockCenterY = Math.max(0.05, Math.min(0.95, ny));
    this.shockActive = true;
    this.shockProgress = 0;
    this.shockStrength = Math.min(0.055, 0.025 * Math.max(0.45, strength));
    this.shockTint = tintColor;
  }

  public setBonusMode(active: boolean, activeModifiers: GuardianId[] = []): void {
    const changed =
      this.isBonusMode !== active ||
      this.bonusModifiers.join(',') !== activeModifiers.join(',');
    this.isBonusMode = active;
    this.bonusModifiers = [...activeModifiers];
    if (changed && this.app) {
      this.layout();
    }
  }

  public fastCompleteTrails(): void {
    this.particles?.fastCompleteTrails();
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = Boolean(reduced);
  }

  // ==========================================================================
  // Per-Frame GPU Update Loop
  // ==========================================================================

  private tick(dt: number): void {
    if (this.destroyed) return;
    this.elapsed += dt;
    const motion = this.reducedMotion ? 0.25 : 1.0;

    // 1. Slow-Mo Anticipation Spotlight Frame & Rising Sparks
    this.teaseGfx.clear();
    if (this.anticipationCol !== null) {
      this.anticipationElapsed += dt;
      const colLeft = this.padX + this.anticipationCol * (this.cellW + this.gapX);
      const colH = this.height - this.padY * 2;
      const pulse = 0.6 + 0.4 * Math.sin(this.elapsed * 18);
      const scanY = this.padY + ((this.elapsed * 2.15) % 1) * colH;

      this.teaseGfx
        .roundRect(colLeft - 2.5, this.padY - 2.5, this.cellW + 5, colH + 5, 10)
        .fill({ color: this.anticipationColor, alpha: 0.09 + 0.07 * pulse })
        .stroke({ color: this.anticipationColor, width: 3.0, alpha: 0.96 })
        .stroke({ color: this.anticipationSecondary, width: 1.5, alpha: 0.78 * pulse });

      this.teaseGfx
        .rect(colLeft, Math.max(this.padY, scanY - 10), this.cellW, 20)
        .fill({ color: TRINITY_COLORS.goldBright, alpha: 0.28 * pulse });

      if (!this.reducedMotion && Math.random() < 0.42) {
        this.particles?.burstSymbolHighlight(
          colLeft + Math.random() * this.cellW,
          this.padY + colH * (0.12 + Math.random() * 0.78),
          Math.random() < 0.5 ? this.anticipationColor : this.anticipationSecondary,
          2,
        );
      }
    }

    // 2. Update 5 Reel Columns (Spin Blur, Cubic-Out Slow-Mo Crawl, Elastic Landing, Sheen)
    const stepH = this.cellH + this.gapY;
    const stripTotalH = stepH * (ROWS + 1);

    for (let c = 0; c < this.columns.length; c += 1) {
      const col = this.columns[c];
      const colCenterX = this.padX + c * (this.cellW + this.gapX) + this.cellW * 0.5;

      if (col.spinning) {
        const isSlowMo = this.anticipationCol === c;
        let speed = col.spinSpeed;
        if (isSlowMo) {
          const prog = Math.min(1, this.anticipationElapsed / this.anticipationDuration);
          // True Cubic-Out deceleration: reels crawl smoothly into readable crystal focus!
          const easeOutCubic = 1 - Math.pow(1 - prog, 3);
          speed = col.spinSpeed * (1.05 - easeOutCubic * 0.86);
          col.blurFilter.strengthY = this.reducedMotion
            ? 0
            : Math.max(0, 9.5 * (1 - prog * 1.22));
        } else {
          col.blurFilter.strengthY = this.reducedMotion ? 2.5 : 10;
        }

        col.spinOffset = (col.spinOffset + speed * dt) % stripTotalH;
        for (let s = 0; s < col.spinStrip.length; s += 1) {
          const stv = col.spinStrip[s];
          const rawY = ((s * stepH + col.spinOffset) % stripTotalH) - stepH * 0.5;
          stv.root.position.set(colCenterX, this.padY + rawY);
        }
      } else {
        // Elastic landing bounce spring
        if (Math.abs(col.landingBounce) > 0.08 || Math.abs(col.landingVel) > 1.2) {
          const springK = 260;
          const damping = 17;
          const accel = -springK * col.landingBounce - damping * col.landingVel;
          col.landingVel += accel * dt;
          col.landingBounce += col.landingVel * dt;
        } else {
          col.landingBounce = 0;
          col.landingVel = 0;
        }

        for (let r = 0; r < ROWS; r += 1) {
          const tv = col.tiles[r];
          const baseY = this.padY + r * (this.cellH + this.gapY) + this.cellH * 0.5;
          tv.root.position.set(colCenterX, baseY + col.landingBounce * motion);

          tv.scalePulse = Math.max(0, tv.scalePulse - dt * 1.8);
          const winBob = tv.isWinning ? 0.065 * Math.sin(this.elapsed * 13) * motion : 0;
          const colBob =
            tv.isCollectedHighlight
              ? 0.08 * Math.sin(this.elapsed * 15) * motion
              : isCollectionSymbol(tv.symbol) || tv.symbol === 'SCATTER'
                ? 0.028 * Math.sin(this.elapsed * 4.2 + c + r) * motion
                : 0;
          tv.root.scale.set(1 + tv.scalePulse * 0.45 + winBob + colBob);

          // Diagonal liquid-gold foil sheen on winning or special/collection tiles
          if (tv.isWinning || tv.isCollectedHighlight || tv.symbol === 'WILD') {
            tv.sheenPhase = (tv.sheenPhase + dt * 2.1) % (Math.PI * 2);
            const sweep = Math.sin(tv.sheenPhase);
            tv.sheenSprite.alpha = Math.max(0, sweep) * 0.42;
            tv.sheenSprite.position.set(sweep * this.cellW * 0.32, sweep * this.cellH * 0.2);
          } else {
            tv.sheenSprite.alpha = 0;
          }

          if (tv.winRing.visible) {
            tv.winRing.alpha = 0.65 + 0.35 * Math.sin(this.elapsed * 12 + c);
          }
        }
      }
    }

    // 3. Expanding Jade Wild Pillars animation
    for (const pillar of this.expandedPillars.values()) {
      if (pillar.progress < 1) {
        pillar.progress = Math.min(1, pillar.progress + dt * 4.4);
        const eased = 1 - Math.pow(1 - pillar.progress, 3);
        pillar.root.scale.set(1, 0.15 + 0.85 * eased);
      }
      pillar.glowBeam.alpha = 0.4 + 0.2 * Math.sin(this.elapsed * 7 + pillar.col);
    }

    // 4. Subtle 243-Ways luminous gold connector traces across winning reels
    this.waysTraceGfx.clear();
    if (this.activeWaysWins.length > 0) {
      const traceAlpha = 0.38 + 0.25 * Math.sin(this.elapsed * 10);
      const maxWaysToTrace = Math.min(4, this.activeWaysWins.length);
      for (let i = 0; i < maxWaysToTrace; i += 1) {
        const w = this.activeWaysWins[i];
        // Connect average Y of each participating column left-to-right
        let prevPt: { x: number; y: number } | null = null;
        for (let colIdx = 0; colIdx < w.count; colIdx += 1) {
          const colMatches = w.positions.filter((p) => p.col === colIdx);
          if (colMatches.length === 0) break;
          const avgRow =
            colMatches.reduce((acc, p) => acc + p.row, 0) / colMatches.length;
          const pt = {
            x: this.padX + colIdx * (this.cellW + this.gapX) + this.cellW * 0.5,
            y: this.padY + avgRow * (this.cellH + this.gapY) + this.cellH * 0.5,
          };
          if (prevPt) {
            this.waysTraceGfx
              .moveTo(prevPt.x, prevPt.y)
              .lineTo(pt.x, pt.y)
              .stroke({
                color: i % 2 === 0 ? TRINITY_COLORS.gold : TRINITY_COLORS.jade,
                width: 3.5,
                alpha: traceAlpha * 0.55,
              })
              .stroke({ color: 0xffffff, width: 1.3, alpha: traceAlpha * 0.85 });
          }
          prevPt = pt;
        }
      }
    }

    // 5. Payout pill smooth entrance scale
    if (this.pillContainer.visible && this.pillContainer.scale.x < 1) {
      const nextS = Math.min(1, this.pillContainer.scale.x + dt * 4.5);
      this.pillContainer.scale.set(nextS);
    }

    // 6. Custom GLSL Shockwave Distortion Filter progression
    if (this.shockFilter && this.shockActive) {
      this.shockProgress += dt * 1.42;
      if (this.shockProgress >= 1) {
        this.shockActive = false;
        this.shockFilter.setState(
          this.shockCenterX,
          this.shockCenterY,
          0,
          0,
          0.16,
          this.width / Math.max(1, this.height),
          this.shockTint,
        );
      } else {
        const radius = this.shockProgress * 1.15;
        const fade = Math.pow(1 - this.shockProgress, 1.45);
        this.shockFilter.setState(
          this.shockCenterX,
          this.shockCenterY,
          radius,
          this.shockStrength * fade,
          0.13 + this.shockProgress * 0.06,
          this.width / Math.max(1, this.height),
          this.shockTint,
        );
      }
    }

    // 7. Update pooled particles & Bezier trails
    this.particles?.update(dt);
  }

  public dispose(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.resizeObs?.disconnect();
    this.resizeObs = null;

    this.boardRoot.filters = null;
    this.shockFilter?.destroy();
    this.shockFilter = null;

    this.particles?.dispose();
    this.particles = null;

    for (const tex of this.ownedTextures) {
      tex.destroy(true);
    }
    this.ownedTextures.length = 0;

    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
    this.columns.length = 0;
    this.expandedPillars.clear();
  }

  public destroy(): void {
    this.dispose();
  }
}
