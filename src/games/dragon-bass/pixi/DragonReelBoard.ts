import {
  BlurFilter,
  Container,
  Graphics,
  Rectangle,
  Sprite,
  Text,
  TextStyle,
  Texture,
} from 'pixi.js';
import type { GridMatrix, PaylineWin, SymbolId } from '../../aetherland/types';
import { createDragonParticleSystem, type DragonParticleSystem } from './DragonParticles';
import {
  createFoilSheenTexture,
  createSafeShockwaveFilter,
  DRAGON_COLORS,
  type DragonShockwaveFilter,
} from './DragonShaders';

const COLS = 5;
const ROWS = 3;
const ALL_SYMBOLS: SymbolId[] = [
  'WILD',
  'SCATTER',
  'CROWN',
  'OWL',
  'SYNTH',
  'PRISM',
  'A',
  'K',
  'Q',
  'J',
];

const PAYLINE_COLORS = [
  DRAGON_COLORS.imperialGold,
  DRAGON_COLORS.dragonCyan,
  DRAGON_COLORS.templeCrimson,
  DRAGON_COLORS.jadeGlow,
  DRAGON_COLORS.emberOrange,
];

interface TileView {
  root: Container;
  frameBg: Graphics;
  artWrap: Container;
  artMask: Graphics;
  artSprite: Sprite;
  sheenSprite: Sprite;
  badgeWrap: Container;
  badgeBg: Graphics;
  badgeText: Text;
  winGlowRing: Graphics;
  symbol: SymbolId;
  // Animation states (per-tile elastic drop / bounce / pop)
  yOffset: number;
  vy: number;
  scalePop: number;
  winHighlight: boolean;
  flashAlpha: number;
}

interface ColumnState {
  container: Container;
  maskGfx: Graphics;
  blurFilter: BlurFilter;
  tiles: TileView[]; // 3 visible rows (0..2)
  spinStrip: TileView[]; // 4 fast-scrolling tiles shown strictly while spinning
  spinning: boolean;
  spinOffset: number;
  spinSpeed: number;
  landingBounce: number;
  landingVel: number;
}

interface BreathBeamAnim {
  col: number;
  row: number;
  timer: number;
  duration: number;
}

export interface DragonReelBoard {
  root: Container;
  setTextures: (textures: Record<SymbolId, Texture>) => void;
  resize: (width: number, height: number) => void;
  setGridImmediate: (grid: GridMatrix) => void;
  startSpinAll: () => void;
  landColumn: (col: number, symbols: SymbolId[], isScatter?: boolean) => void;
  setAnticipationCols: (cols: number[]) => void;
  showWins: (wins: PaylineWin[], multiplier: number, stepWin: number) => void;
  triggerDragonBreathWilds: (
    positions: Array<{ col: number; row: number }>,
    gridAfter: GridMatrix
  ) => void;
  shatterAndCascade: (
    clearedPositions: Array<{ col: number; row: number }>,
    gridAfter: GridMatrix
  ) => void;
  clearOverlays: () => void;
  triggerShockwave: (normX?: number, normY?: number, strength?: number) => void;
  setFreeSpinsMode: (active: boolean) => void;
  update: (dt: number, elapsed: number, reducedMotion: boolean) => void;
  dispose: () => void;
}

function defaultInitialGrid(): GridMatrix {
  return [
    ['OWL', 'CROWN', 'A'],
    ['PRISM', 'WILD', 'SYNTH'],
    ['SCATTER', 'CROWN', 'K'],
    ['SYNTH', 'OWL', 'Q'],
    ['A', 'PRISM', 'J'],
  ];
}

export function createDragonReelBoard(): DragonReelBoard {
  const root = new Container();

  const boardBg = new Graphics();
  const colsLayer = new Container();
  const anticipationGfx = new Graphics();
  anticipationGfx.blendMode = 'add';
  const breathBeamsGfx = new Graphics();
  breathBeamsGfx.blendMode = 'add';
  const lightningGfx = new Graphics();
  lightningGfx.blendMode = 'add';
  const payoutPillLayer = new Container();

  const particles: DragonParticleSystem = createDragonParticleSystem({
    maxSparks: 220,
    maxCoins: 24,
    maxOrbs: 32,
    emberCount: 0,
  });
  particles.setAmbientEmbers(false);
  particles.setAmbientFireworks(false);

  root.addChild(
    boardBg,
    colsLayer,
    anticipationGfx,
    breathBeamsGfx,
    lightningGfx,
    particles.root,
    payoutPillLayer
  );

  // Shared pre-baked GPU sheen texture
  const foilSheenTex = createFoilSheenTexture();

  // Custom GLSL Screen-Space Shockwave Filter for explosive shatters & Dragon Breath Wilds
  const shockwaveFilter: DragonShockwaveFilter | null = createSafeShockwaveFilter();
  if (shockwaveFilter) {
    root.filters = [shockwaveFilter];
  }

  let symbolTextures: Partial<Record<SymbolId, Texture>> = {};
  let currentGrid: GridMatrix = defaultInitialGrid();

  let boardW = 390;
  let boardH = 310;
  let padX = 8;
  let padY = 8;
  let gapX = 6;
  let gapY = 6;
  let cellW = 70;
  let cellH = 92;

  let freeSpinsActive = false;
  let anticipationCols = new Set<number>();
  let anticipationElapsed = 0;
  let anticipationDuration = 1.15;
  let activeWins: PaylineWin[] = [];
  let activeStepWin = 0;
  let activeMultiplier = 1;
  let breathBeams: BreathBeamAnim[] = [];

  // Shockwave state
  let shockActive = false;
  let shockProgress = 0;
  let shockStrength = 0;
  let shockCenterX = 0.5;
  let shockCenterY = 0.5;

  // Payout pill UI elements (reused, zero per-frame Text allocations)
  const pillContainer = new Container();
  pillContainer.visible = false;
  const pillBg = new Graphics();
  const pillText = new Text({
    text: '',
    style: new TextStyle({
      fontFamily: '"JetBrains Mono", "Unbounded", monospace',
      fontSize: 15,
      fontWeight: '700',
      fill: '#FFE49E',
    }),
  });
  pillText.anchor.set(0.5);
  pillContainer.addChild(pillBg, pillText);
  payoutPillLayer.addChild(pillContainer);

  const badgeTextStyleWild = new TextStyle({
    fontFamily: '"Unbounded", "Sora", sans-serif',
    fontSize: 9,
    fontWeight: '800',
    fill: '#070911',
    letterSpacing: 0.8,
  });
  const badgeTextStyleScatter = new TextStyle({
    fontFamily: '"Unbounded", "Sora", sans-serif',
    fontSize: 9,
    fontWeight: '800',
    fill: '#FFF3C4',
    letterSpacing: 0.6,
  });

  const createTileView = (sym: SymbolId): TileView => {
    const tileRoot = new Container();
    const frameBg = new Graphics();
    const artWrap = new Container();
    const artMask = new Graphics();
    const artSprite = new Sprite(symbolTextures[sym] ?? Texture.WHITE);
    artSprite.anchor.set(0.5);

    const sheenSprite = new Sprite(foilSheenTex);
    sheenSprite.anchor.set(0.5);
    sheenSprite.blendMode = 'add';
    sheenSprite.alpha = 0;

    artWrap.addChild(artSprite, sheenSprite);
    artWrap.mask = artMask;

    const badgeWrap = new Container();
    const badgeBg = new Graphics();
    const badgeText = new Text({ text: '', style: badgeTextStyleWild });
    badgeText.anchor.set(0.5);
    badgeWrap.addChild(badgeBg, badgeText);
    badgeWrap.visible = false;

    const winGlowRing = new Graphics();
    winGlowRing.blendMode = 'add';
    winGlowRing.visible = false;

    tileRoot.addChild(frameBg, artWrap, artMask, badgeWrap, winGlowRing);

    return {
      root: tileRoot,
      frameBg,
      artWrap,
      artMask,
      artSprite,
      sheenSprite,
      badgeWrap,
      badgeBg,
      badgeText,
      winGlowRing,
      symbol: sym,
      yOffset: 0,
      vy: 0,
      scalePop: 1,
      winHighlight: false,
      flashAlpha: 0,
    };
  };

  const styleTileVisual = (tile: TileView) => {
    const w = cellW;
    const h = cellH;
    const halfW = w * 0.5;
    const halfH = h * 0.5;
    const radius = Math.max(6, Math.min(11, w * 0.13));
    const isWild = tile.symbol === 'WILD';
    const isScatter = tile.symbol === 'SCATTER';
    const isHigh =
      tile.symbol === 'CROWN' ||
      tile.symbol === 'OWL' ||
      tile.symbol === 'SYNTH' ||
      tile.symbol === 'PRISM';

    // 1. Sculpted obsidian-and-gold imperial temple tile medallion frame
    const frameColor = isWild
      ? DRAGON_COLORS.imperialGold
      : isScatter
        ? DRAGON_COLORS.dragonCyan
        : isHigh
          ? 0x9b7430
          : 0x2c3959;
    const bgColor = isWild
      ? 0x0b0f1c
      : isScatter
        ? 0x080d18
        : freeSpinsActive
          ? 0x090e1c
          : 0x080c16;

    tile.frameBg.clear();
    tile.frameBg
      .roundRect(-halfW, -halfH, w, h, radius)
      .fill({ color: bgColor, alpha: 0.98 })
      .stroke({ color: frameColor, width: isWild || isScatter ? 2.1 : 1.25, alpha: 0.95 });

    // Subtle inner filigree gold corner bezel
    tile.frameBg
      .roundRect(-halfW + 2.5, -halfH + 2.5, Math.max(2, w - 5), Math.max(2, h - 5), Math.max(4, radius - 2))
      .stroke({
        color: isWild ? DRAGON_COLORS.goldLight : isScatter ? DRAGON_COLORS.imperialGold : 0x3b4c73,
        width: 0.75,
        alpha: isWild || isScatter ? 0.65 : 0.35,
      });

    // 2. Masked Studio Jewel Sprite cleanly framed inside cell
    const inset = 3;
    const innerW = Math.max(8, w - inset * 2);
    const innerH = Math.max(8, h - inset * 2);
    tile.artMask.clear();
    tile.artMask
      .roundRect(-innerW * 0.5, -innerH * 0.5, innerW, innerH, Math.max(4, radius - 2))
      .fill(0xffffff);

    const tex = symbolTextures[tile.symbol];
    if (tex) {
      tile.artSprite.texture = tex;
      const tw = Math.max(1, tex.width);
      const th = Math.max(1, tex.height);
      // Aspect-contain jewel framing so dragon horns, gong pillars & tassels are NEVER clipped
      const fitScale = Math.min(innerW / tw, innerH / th) * (isWild || isScatter ? 1.04 : 1.08);
      tile.artSprite.scale.set(fitScale);
      tile.artSprite.position.set(0, isWild || isScatter ? -innerH * 0.06 : 0);
    }

    tile.sheenSprite.width = innerW * 1.45;
    tile.sheenSprite.height = innerH * 1.45;

    // 3. Engraved Gold WILD / Crimson-Gold BONUS Ribbon Plaque
    if (isWild || isScatter) {
      tile.badgeWrap.visible = true;
      const bw = Math.min(innerW * 0.88, Math.max(42, w * 0.78));
      const bh = Math.max(15, Math.min(19, h * 0.2));
      tile.badgeWrap.position.set(0, halfH - bh * 0.5 - 3.5);

      tile.badgeBg.clear();
      if (isWild) {
        tile.badgeBg
          .roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 4)
          .fill(DRAGON_COLORS.imperialGold)
          .stroke({ color: DRAGON_COLORS.goldLight, width: 1.2 });
        tile.badgeText.style = badgeTextStyleWild;
        tile.badgeText.text = 'WILD';
      } else {
        tile.badgeBg
          .roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 4)
          .fill(0x9e1538)
          .stroke({ color: DRAGON_COLORS.imperialGold, width: 1.4 });
        tile.badgeText.style = badgeTextStyleScatter;
        tile.badgeText.text = 'BONUS';
      }
      const fontSz = Math.max(8, Math.min(10.5, Math.round(bh * 0.56)));
      tile.badgeText.style.fontSize = fontSz;
    } else {
      tile.badgeWrap.visible = false;
    }

    // 4. Winning Pulse Ring
    tile.winGlowRing.clear();
    tile.winGlowRing
      .roundRect(-halfW - 1, -halfH - 1, w + 2, h + 2, radius + 1)
      .stroke({ color: DRAGON_COLORS.imperialGold, width: 3.0, alpha: 0.95 })
      .roundRect(-halfW + 2, -halfH + 2, w - 4, h - 4, Math.max(4, radius - 1))
      .stroke({ color: DRAGON_COLORS.dragonCyan, width: 1.5, alpha: 0.85 });
  };

  // Build 5 Independent Columns (each with GPU vertical motion BlurFilter)
  const columns: ColumnState[] = [];
  for (let c = 0; c < COLS; c++) {
    const colContainer = new Container();
    const maskGfx = new Graphics();
    const blurFilter = new BlurFilter({ strengthX: 0, strengthY: 0, quality: 2 });

    const tiles: TileView[] = [];
    for (let r = 0; r < ROWS; r++) {
      const tv = createTileView(currentGrid[c][r]);
      colContainer.addChild(tv.root);
      tiles.push(tv);
    }

    const spinStrip: TileView[] = [];
    for (let s = 0; s < ROWS + 1; s++) {
      const tv = createTileView(ALL_SYMBOLS[(c * 3 + s) % ALL_SYMBOLS.length]);
      tv.root.visible = false;
      colContainer.addChild(tv.root);
      spinStrip.push(tv);
    }

    colContainer.mask = maskGfx;
    colsLayer.addChild(colContainer, maskGfx);

    columns.push({
      container: colContainer,
      maskGfx,
      blurFilter,
      tiles,
      spinStrip,
      spinning: false,
      spinOffset: 0,
      spinSpeed: 1550,
      landingBounce: 0,
      landingVel: 0,
    });
  }

  const getCellCenter = (col: number, row: number): { x: number; y: number } => {
    const x = padX + col * (cellW + gapX) + cellW * 0.5;
    const y = padY + row * (cellH + gapY) + cellH * 0.5;
    return { x, y };
  };

  const layoutBoard = () => {
    root.filterArea = new Rectangle(0, 0, boardW, boardH);
    padX = Math.max(6, Math.round(boardW * 0.02));
    padY = Math.max(6, Math.round(boardH * 0.024));
    gapX = Math.max(4, Math.round(boardW * 0.014));
    gapY = Math.max(4, Math.round(boardH * 0.018));

    cellW = Math.max(24, (boardW - padX * 2 - gapX * (COLS - 1)) / COLS);
    cellH = Math.max(24, (boardH - padY * 2 - gapY * (ROWS - 1)) / ROWS);

    // Draw obsidian-and-gold imperial temple reel bay frame
    boardBg.clear();
    boardBg
      .roundRect(1, 1, Math.max(4, boardW - 2), Math.max(4, boardH - 2), 12)
      .fill({ color: freeSpinsActive ? 0x0a0d1c : 0x070911, alpha: 0.96 })
      .stroke({
        color: freeSpinsActive ? DRAGON_COLORS.dragonCyan : DRAGON_COLORS.imperialGold,
        width: 1.5,
        alpha: 0.65,
      });

    // Subtle vertical imperial divider hairlines between columns
    for (let c = 1; c < COLS; c++) {
      const divX = padX + c * (cellW + gapX) - gapX * 0.5;
      boardBg
        .moveTo(divX, padY + 4)
        .lineTo(divX, boardH - padY - 4)
        .stroke({ color: 0x26304a, width: 1, alpha: 0.55 });
    }

    for (let c = 0; c < COLS; c++) {
      const col = columns[c];
      const colLeft = padX + c * (cellW + gapX);
      const colCenterX = colLeft + cellW * 0.5;

      col.maskGfx.clear();
      col.maskGfx
        .rect(colLeft - 2, padY - 2, cellW + 4, boardH - padY * 2 + 4)
        .fill(0xffffff);

      for (let r = 0; r < ROWS; r++) {
        const tv = col.tiles[r];
        styleTileVisual(tv);
        tv.root.position.set(colCenterX, padY + r * (cellH + gapY) + cellH * 0.5 + tv.yOffset);
      }

      for (let s = 0; s < col.spinStrip.length; s++) {
        const stv = col.spinStrip[s];
        styleTileVisual(stv);
        stv.root.position.x = colCenterX;
      }
    }

    particles.setBounds(boardW, boardH);
  };

  // ==========================================================================
  // Public Gameplay Choreography API
  // ==========================================================================

  const setTextures = (textures: Record<SymbolId, Texture>) => {
    symbolTextures = textures;
    layoutBoard();
  };

  const resize = (width: number, height: number) => {
    boardW = Math.max(120, width);
    boardH = Math.max(100, height);
    layoutBoard();
  };

  const setGridImmediate = (grid: GridMatrix) => {
    currentGrid = grid.map((col) => [...col]);
    for (let c = 0; c < COLS; c++) {
      const col = columns[c];
      col.spinning = false;
      col.container.filters = null;
      for (const stv of col.spinStrip) stv.root.visible = false;
      for (let r = 0; r < ROWS; r++) {
        const tv = col.tiles[r];
        tv.symbol = currentGrid[c][r];
        tv.yOffset = 0;
        tv.vy = 0;
        tv.scalePop = 1;
        tv.winHighlight = false;
        tv.winGlowRing.visible = false;
        tv.root.visible = true;
        styleTileVisual(tv);
      }
    }
    layoutBoard();
  };

  const clearOverlays = () => {
    activeWins = [];
    activeStepWin = 0;
    anticipationCols.clear();
    lightningGfx.clear();
    anticipationGfx.clear();
    pillContainer.visible = false;
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const tv = columns[c].tiles[r];
        tv.winHighlight = false;
        tv.winGlowRing.visible = false;
        tv.root.alpha = 1;
      }
    }
  };

  const startSpinAll = () => {
    clearOverlays();
    for (let c = 0; c < COLS; c++) {
      const col = columns[c];
      col.spinning = true;
      col.spinOffset = Math.random() * cellH;
      col.spinSpeed = 1480 + c * 90;
      col.blurFilter.strengthX = 0;
      col.blurFilter.strengthY = 11;
      col.container.filters = [col.blurFilter];
      for (const tv of col.tiles) tv.root.visible = false;
      for (let s = 0; s < col.spinStrip.length; s++) {
        const stv = col.spinStrip[s];
        stv.symbol = ALL_SYMBOLS[(c * 2 + s + Math.floor(Math.random() * 5)) % ALL_SYMBOLS.length];
        styleTileVisual(stv);
        stv.root.visible = true;
      }
    }
  };

  const landColumn = (colIdx: number, symbols: SymbolId[], isScatter = false) => {
    if (colIdx < 0 || colIdx >= COLS) return;
    const col = columns[colIdx];
    col.spinning = false;
    col.container.filters = null;
    col.landingBounce = -Math.max(12, cellH * 0.22);
    col.landingVel = 340;
    anticipationCols.delete(colIdx);

    for (const stv of col.spinStrip) stv.root.visible = false;

    for (let r = 0; r < ROWS; r++) {
      const sym = symbols[r] ?? currentGrid[colIdx][r];
      currentGrid[colIdx][r] = sym;
      const tv = col.tiles[r];
      tv.symbol = sym;
      tv.yOffset = 0;
      tv.vy = 0;
      tv.scalePop = sym === 'SCATTER' || sym === 'WILD' ? 1.18 : 1.06;
      tv.root.visible = true;
      styleTileVisual(tv);

      if (sym === 'SCATTER' && isScatter) {
        const pt = getCellCenter(colIdx, r);
        particles.triggerBurstAt(pt.x, pt.y, 18, DRAGON_COLORS.dragonCyan, 1.0);
        triggerShockwave(pt.x / boardW, pt.y / boardH, 0.7);
      }
    }

    // Crisp golden temple brake sparks at base of landed column
    const bottomPt = getCellCenter(colIdx, ROWS - 1);
    particles.triggerBurstAt(
      bottomPt.x,
      bottomPt.y + cellH * 0.35,
      isScatter ? 16 : 8,
      isScatter ? DRAGON_COLORS.dragonCyan : DRAGON_COLORS.imperialGold,
      0.65
    );
  };

  const setAnticipationCols = (cols: number[], durationSec = 1.15) => {
    anticipationCols = new Set(cols);
    anticipationElapsed = 0;
    anticipationDuration = Math.max(0.25, durationSec);
    const activeLead = cols.length > 0 ? cols[0] : null;
    for (let c = 0; c < COLS; c++) {
      columns[c].container.alpha =
        activeLead === null || c === activeLead || anticipationCols.has(c) ? 1 : 0.48;
    }
  };

  const showWins = (wins: PaylineWin[], multiplier: number, stepWin: number) => {
    activeWins = wins;
    activeMultiplier = multiplier;
    activeStepWin = stepWin;

    // Reset previous win highlights first
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const tv = columns[c].tiles[r];
        tv.winHighlight = false;
        tv.winGlowRing.visible = false;
      }
    }

    const hitSet = new Set<string>();
    for (const w of wins) {
      for (const p of w.positions) {
        if (p.col >= 0 && p.col < COLS && p.row >= 0 && p.row < ROWS) {
          const tv = columns[p.col].tiles[p.row];
          tv.winHighlight = true;
          tv.winGlowRing.visible = true;
          tv.scalePop = 1.15;
          const key = `${p.col}_${p.row}`;
          if (!hitSet.has(key)) {
            hitSet.add(key);
            const pt = getCellCenter(p.col, p.row);
            particles.triggerBurstAt(pt.x, pt.y, 10, DRAGON_COLORS.imperialGold, 0.75);
          }
        }
      }
    }

    // Show crisp imperial payout pill centered over the board
    if (stepWin > 0) {
      const label =
        multiplier > 1
          ? `x${multiplier}  +${stepWin.toFixed(2)}`
          : `+${stepWin.toFixed(2)}`;
      pillText.text = label;
      const pw = Math.max(92, pillText.width + 26);
      const ph = 28;
      pillBg.clear();
      pillBg
        .roundRect(-pw * 0.5, -ph * 0.5, pw, ph, 14)
        .fill({ color: 0x070911, alpha: 0.94 })
        .stroke({ color: DRAGON_COLORS.imperialGold, width: 1.8 });
      pillContainer.position.set(boardW * 0.5, boardH * 0.5);
      pillContainer.scale.set(0.65);
      pillContainer.visible = true;
    } else {
      pillContainer.visible = false;
    }
  };

  const triggerDragonBreathWilds = (
    positions: Array<{ col: number; row: number }>,
    gridAfter: GridMatrix
  ) => {
    currentGrid = gridAfter.map((col) => [...col]);
    for (const pos of positions) {
      if (pos.col < 0 || pos.col >= COLS || pos.row < 0 || pos.row >= ROWS) continue;
      breathBeams.push({ col: pos.col, row: pos.row, timer: 0, duration: 0.58 });
      const pt = getCellCenter(pos.col, pos.row);
      particles.triggerBurstAt(pt.x, pt.y, 24, DRAGON_COLORS.imperialGold, 1.25);

      const tv = columns[pos.col].tiles[pos.row];
      tv.symbol = 'WILD';
      tv.scalePop = 1.26;
      tv.winHighlight = true;
      tv.winGlowRing.visible = true;
      styleTileVisual(tv);
    }

    if (positions.length > 0) {
      const avgX =
        positions.reduce((s, p) => s + getCellCenter(p.col, p.row).x, 0) / positions.length;
      const avgY =
        positions.reduce((s, p) => s + getCellCenter(p.col, p.row).y, 0) / positions.length;
      triggerShockwave(avgX / boardW, avgY / boardH, 1.25);
    }
  };

  const shatterAndCascade = (
    clearedPositions: Array<{ col: number; row: number }>,
    gridAfter: GridMatrix
  ) => {
    // 1. Explosive shatter shards + curving Dragon Soul Orbs rocketing upward!
    const clearedPerCol = new Array<number>(COLS).fill(0);
    const clearedLookup = new Set<string>();
    for (const pos of clearedPositions) {
      if (pos.col < 0 || pos.col >= COLS || pos.row < 0 || pos.row >= ROWS) continue;
      clearedPerCol[pos.col]++;
      clearedLookup.add(`${pos.col}_${pos.row}`);
      const pt = getCellCenter(pos.col, pos.row);
      particles.triggerBurstAt(pt.x, pt.y, 18, DRAGON_COLORS.imperialGold, 1.05);
      // Launch curved glowing Dragon Soul Orb straight to top Dragon Rage bar!
      particles.triggerSoulOrb(
        pt.x,
        pt.y,
        boardW * (0.35 + Math.random() * 0.3),
        6,
        Math.random() > 0.45 ? DRAGON_COLORS.dragonCyan : DRAGON_COLORS.imperialGold
      );
    }

    if (clearedPositions.length >= 4) {
      triggerShockwave(0.5, 0.5, 0.95);
    }

    // Clear payline lightning & payout pill for crisp cascade drop
    activeWins = [];
    lightningGfx.clear();
    pillContainer.visible = false;

    // 2. Apply new gridAfter with realistic gravity drop offsets on shifted/refilled tiles
    currentGrid = gridAfter.map((col) => [...col]);
    for (let c = 0; c < COLS; c++) {
      const dropCount = clearedPerCol[c];
      for (let r = 0; r < ROWS; r++) {
        const tv = columns[c].tiles[r];
        tv.symbol = currentGrid[c][r];
        tv.winHighlight = false;
        tv.winGlowRing.visible = false;
        styleTileVisual(tv);

        if (dropCount > 0) {
          // Tiles above cleared slots drop cleanly down into place with spring bounce
          const rowsToFall = r < dropCount ? dropCount + 0.55 : clearedLookup.has(`${c}_${r}`) ? 1 : 0.6;
          tv.yOffset = -(cellH + gapY) * rowsToFall;
          tv.vy = 180 + r * 40;
          tv.scalePop = 1.04;
        }
      }
    }
  };

  const triggerShockwave = (normX = 0.5, normY = 0.5, strength = 1.0) => {
    shockCenterX = normX;
    shockCenterY = normY;
    shockActive = true;
    shockProgress = 0;
    shockStrength = Math.min(0.055, 0.025 * Math.max(0.4, strength));
  };

  const setFreeSpinsMode = (active: boolean) => {
    if (freeSpinsActive !== active) {
      freeSpinsActive = active;
      layoutBoard();
      if (active) {
        triggerShockwave(0.5, 0.5, 1.15);
      }
    }
  };

  // ==========================================================================
  // Per-Frame GPU Update (Blur Spin, Spring Drop, Lightning Bolts, Foil Sheen)
  // ==========================================================================

  const update = (dt: number, elapsed: number, reducedMotion: boolean) => {
    const motionScale = reducedMotion ? 0.25 : 1.0;

    // 1. Update 5 Columns (Spin Motion Blur + Elastic Landing + Gravity Cascades + Foil Sheen)
    const stepH = cellH + gapY;
    const stripTotalH = stepH * (ROWS + 1);

    for (let c = 0; c < COLS; c++) {
      const col = columns[c];
      const colCenterX = padX + c * (cellW + gapX) + cellW * 0.5;

      if (col.spinning) {
        const isTeasing = anticipationCols.has(c);
        let spd = col.spinSpeed;
        if (isTeasing) {
          anticipationElapsed += dt / Math.max(1, anticipationCols.size);
          const prog = Math.min(1, anticipationElapsed / anticipationDuration);
          const easeOut = 1 - Math.pow(1 - prog, 2.2);
          // Smoothly decelerate into dramatic slow-mo crawl so symbols become crisply visible!
          spd = col.spinSpeed * (1.15 - easeOut * 0.88);
          col.blurFilter.strengthY = reducedMotion ? 2 : Math.max(0, 10 * (1 - prog * 1.2));
        } else {
          col.blurFilter.strengthY = reducedMotion ? 3 : 11;
        }
        col.spinOffset = (col.spinOffset + spd * dt) % stripTotalH;

        for (let s = 0; s < col.spinStrip.length; s++) {
          const stv = col.spinStrip[s];
          const rawY = ((s * stepH + col.spinOffset) % stripTotalH) - stepH * 0.5;
          stv.root.position.set(colCenterX, padY + rawY);
        }
      } else {
        // Spring bounce on column land
        if (Math.abs(col.landingBounce) > 0.08 || Math.abs(col.landingVel) > 1) {
          const springK = 260;
          const damping = 18;
          const accel = -springK * col.landingBounce - damping * col.landingVel;
          col.landingVel += accel * dt;
          col.landingBounce += col.landingVel * dt;
        } else {
          col.landingBounce = 0;
          col.landingVel = 0;
        }

        for (let r = 0; r < ROWS; r++) {
          const tv = col.tiles[r];
          // Individual gravity cascade fall + overshoot settle
          if (tv.yOffset < -0.5 || Math.abs(tv.vy) > 2) {
            tv.vy += 2450 * dt;
            tv.yOffset += tv.vy * dt;
            if (tv.yOffset >= 0) {
              if (tv.vy > 190) {
                tv.yOffset = 0;
                tv.vy = -tv.vy * 0.24; // crisp tactile temple stone bounce!
              } else {
                tv.yOffset = 0;
                tv.vy = 0;
              }
            }
          }

          // Smooth pop scale settle + pulsing win highlight
          const targetScale = tv.winHighlight
            ? 1.06 + Math.sin(elapsed * 9.5 + c + r) * 0.045 * motionScale
            : 1.0;
          tv.scalePop += (targetScale - tv.scalePop) * Math.min(1, dt * 12);

          const baseY = padY + r * stepH + cellH * 0.5;
          tv.root.position.set(colCenterX, baseY + col.landingBounce + tv.yOffset);
          tv.root.scale.set(tv.scalePop);

          // Liquid-Gold Diagonal Foil Sheen across WILD, SCATTER & winning tiles
          const wantsSheen = tv.symbol === 'WILD' || tv.symbol === 'SCATTER' || tv.winHighlight;
          if (wantsSheen && !reducedMotion) {
            const cycle = (elapsed * 0.72 + c * 0.23 + r * 0.17) % 2.4;
            if (cycle < 0.75) {
              const p = cycle / 0.75;
              tv.sheenSprite.position.set((p - 0.5) * cellW * 1.6, (p - 0.5) * cellH * 1.4);
              tv.sheenSprite.alpha = Math.sin(p * Math.PI) * (tv.winHighlight ? 0.8 : 0.55);
            } else {
              tv.sheenSprite.alpha = 0;
            }
          } else {
            tv.sheenSprite.alpha = 0;
          }

          if (tv.winHighlight) {
            tv.winGlowRing.alpha = 0.72 + 0.28 * Math.sin(elapsed * 12 + c);
          }
        }
      }
    }

    // 2. Scatter Anticipation Dragon-Fire Column Rails
    anticipationGfx.clear();
    if (anticipationCols.size > 0) {
      const pulse = 0.65 + 0.35 * Math.sin(elapsed * 18);
      for (const c of anticipationCols) {
        const left = padX + c * (cellW + gapX) - 2;
        const top = padY - 2;
        const w = cellW + 4;
        const h = boardH - padY * 2 + 4;
        anticipationGfx
          .roundRect(left, top, w, h, 9)
          .stroke({ color: DRAGON_COLORS.imperialGold, width: 3.2, alpha: 0.88 * pulse })
          .roundRect(left + 2, top + 2, w - 4, h - 4, 7)
          .stroke({ color: DRAGON_COLORS.dragonCyan, width: 1.8, alpha: 0.78 });

        if (!reducedMotion && Math.random() < dt * 22) {
          const sx = left + (Math.random() > 0.5 ? 2 : w - 2);
          const sy = top + Math.random() * h;
          particles.triggerBurstAt(sx, sy, 2, DRAGON_COLORS.imperialGold, 0.35);
        }
      }
    }

    // 3. Dragon Breath Wilds Vertical Plasma Pillars
    breathBeamsGfx.clear();
    if (breathBeams.length > 0) {
      for (let i = breathBeams.length - 1; i >= 0; i--) {
        const b = breathBeams[i];
        b.timer += dt;
        if (b.timer >= b.duration) {
          breathBeams.splice(i, 1);
          continue;
        }
        const p = b.timer / b.duration;
        const env = Math.sin(p * Math.PI);
        const pt = getCellCenter(b.col, b.row);
        const beamW = cellW * (0.35 + env * 0.45);
        // Blazing top-down molten gold + cyan Dragon Breath jet slamming onto the cell!
        breathBeamsGfx
          .rect(pt.x - beamW * 0.5, 0, beamW, pt.y + cellH * 0.4)
          .fill({ color: DRAGON_COLORS.imperialGold, alpha: env * 0.55 });
        breathBeamsGfx
          .rect(pt.x - beamW * 0.2, 0, beamW * 0.4, pt.y + cellH * 0.35)
          .fill({ color: DRAGON_COLORS.dragonCyan, alpha: env * 0.85 });
        breathBeamsGfx
          .circle(pt.x, pt.y, cellW * (0.25 + p * 0.65))
          .stroke({ color: DRAGON_COLORS.goldLight, width: 3 * env, alpha: env * 0.9 });
      }
    }

    // 4. Crackling GPU Dragon Lightning Payline Beams
    lightningGfx.clear();
    if (activeWins.length > 0) {
      const shownWins = activeWins.slice(0, 6);
      const jitterTick = Math.floor(elapsed * 22);
      for (let wi = 0; wi < shownWins.length; wi++) {
        const win = shownWins[wi];
        const color = PAYLINE_COLORS[win.lineIndex % PAYLINE_COLORS.length];
        const pts = win.positions.map((pos) => getCellCenter(pos.col, pos.row));
        if (pts.length < 2) continue;

        // Outer glowing plasma halo line
        lightningGfx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          lightningGfx.lineTo(pts[i].x, pts[i].y);
        }
        lightningGfx.stroke({ color, width: 6.5, alpha: 0.42, cap: 'round', join: 'round' });

        // Inner crackling jagged lightning bolt connecting winning cell centers!
        lightningGfx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          const p0 = pts[i - 1];
          const p1 = pts[i];
          const segs = 3;
          for (let s = 1; s <= segs; s++) {
            const t = s / segs;
            const bx = p0.x + (p1.x - p0.x) * t;
            const by = p0.y + (p1.y - p0.y) * t;
            const jitter =
              s < segs && !reducedMotion
                ? Math.sin(jitterTick * 13.7 + wi * 7.3 + i * 5.1 + s * 11.3) * 5.5
                : 0;
            lightningGfx.lineTo(bx, by + jitter);
          }
        }
        lightningGfx.stroke({
          color: DRAGON_COLORS.iceWhite,
          width: 2.2,
          alpha: 0.95,
          cap: 'round',
          join: 'round',
        });

        // Glowing impact diamond rings centered on winning nodes
        for (const pt of pts) {
          const ringR = Math.min(cellW, cellH) * (0.22 + 0.04 * Math.sin(elapsed * 11 + wi));
          lightningGfx
            .circle(pt.x, pt.y, ringR)
            .stroke({ color, width: 2.2, alpha: 0.82 });
        }
      }
    }

    // Animate payout pill elastic entrance
    if (pillContainer.visible && activeStepWin > 0) {
      const targetS = 1.0 + Math.sin(elapsed * 7) * 0.03 * motionScale;
      pillContainer.scale.set(
        pillContainer.scale.x + (targetS - pillContainer.scale.x) * Math.min(1, dt * 12)
      );
      void activeMultiplier;
    }

    // 5. Custom GLSL Shockwave Filter progression on reel board
    if (shockwaveFilter && shockActive) {
      shockProgress += dt * 1.55;
      if (shockProgress >= 1) {
        shockActive = false;
        shockwaveFilter.setState(shockCenterX, shockCenterY, 0, 0, 0.14, boardW / Math.max(1, boardH));
      } else {
        const radius = shockProgress * 1.12;
        const fade = Math.pow(1 - shockProgress, 1.35);
        shockwaveFilter.setState(
          shockCenterX,
          shockCenterY,
          radius,
          shockStrength * fade,
          0.11 + shockProgress * 0.06,
          boardW / Math.max(1, boardH)
        );
      }
    }

    // 6. Update Reel-Board GPU Particles (Shatter Sparks + Flying Soul Orbs)
    particles.update(dt, elapsed, boardW * 0.5, 0, reducedMotion);
  };

  const dispose = () => {
    root.filters = null;
    shockwaveFilter?.destroy();
    for (const col of columns) {
      col.container.filters = null;
      col.blurFilter.destroy();
    }
    particles.dispose();
    foilSheenTex.destroy(true);
    root.destroy({ children: true });
  };

  return {
    root,
    setTextures,
    resize,
    setGridImmediate,
    startSpinAll,
    landColumn,
    setAnticipationCols,
    showWins,
    triggerDragonBreathWilds,
    shatterAndCascade,
    clearOverlays,
    triggerShockwave,
    setFreeSpinsMode,
    update,
    dispose,
  };
}
