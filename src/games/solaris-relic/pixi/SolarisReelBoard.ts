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
import { KoiParticleEmitter } from '../../cyber-koi/pixi/KoiParticles';
import { createKoiGlowTexture } from '../../cyber-koi/pixi/KoiShaders';
import { SOLARIS_COLS, SOLARIS_ROWS } from '../math';
import type {
  SolarisCell,
  SolarisClusterWin,
  SolarisCoord,
  SolarisGridMatrix,
  SolarisOrbHit,
  SolarisSymbolId,
} from '../types';
import {
  SOLARIS_COLORS,
  SolarisShockwaveFilter,
  createSafeSolarisFilter,
  loadSolarisSymbolTextures,
} from './SolarisShaders';

interface SolarisTileNode {
  root: Container;
  frameBg: Graphics;
  glowSprite: Sprite;
  iconSprite: Sprite;
  orbBadgeBg: Graphics;
  orbText: Text;
  col: number;
  row: number;
  cell: SolarisCell;
  baseX: number;
  baseY: number;
  fallOffsetY: number;
  fallVelocity: number;
  scalePulse: number;
  popPhase: number;
  isWinning: boolean;
}

interface OrbBolt {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  life: number;
  maxLife: number;
  color: number;
}

const SPIN_POOL: readonly SolarisSymbolId[] = [
  'CROWN',
  'HOURGLASS',
  'CHALICE',
  'RING',
  'RUBY',
  'AMETHYST',
  'SAPPHIRE',
  'EMERALD',
  'TOPAZ',
  'ORB',
  'SCATTER',
];

const ORB_TEXT_STYLE = new TextStyle({
  fontFamily: '"Unbounded", "JetBrains Mono", sans-serif',
  fontSize: 16,
  fontWeight: '900',
  fill: '#FFFFFF',
  stroke: { color: '#140900', width: 4 },
});

function getOrbTierColor(val: number): number {
  if (val >= 250) return 0xff2e63;
  if (val >= 50) return 0xffb830;
  if (val >= 10) return 0x1ef5b8;
  return 0x00f0ff;
}

export class SolarisReelsController {
  private readonly host: HTMLElement;
  private app: Application | null = null;
  private boardLayer = new Container();
  private backGfx = new Graphics();
  private tilesLayer = new Container();
  private teaseGfx = new Graphics();
  private fxGfx = new Graphics();
  private particles: KoiParticleEmitter | null = null;
  private shockFilter: SolarisShockwaveFilter | null = null;

  private textures: Record<SolarisSymbolId, Texture> | null = null;
  private glowGoldTex: Texture | null = null;
  private glowCyanTex: Texture | null = null;

  private readonly colContainers: Container[] = [];
  private readonly colBlurs: BlurFilter[] = [];
  private readonly colSpinning: boolean[] = Array(SOLARIS_COLS).fill(false);
  private readonly colSpinOffset: number[] = Array(SOLARIS_COLS).fill(0);
  private readonly nodes: SolarisTileNode[][] = [];
  private readonly orbBolts: OrbBolt[] = [];

  private currentGrid: SolarisGridMatrix;
  private isEclipse = false;
  private anticipationCol: number | null = null;
  private anticipationElapsed = 0;
  private anticipationDuration = 1.15;
  private anticipationColor: number = SOLARIS_COLORS.solarGold;

  private shockTime = -1;
  private elapsed = 0;
  private width = 410;
  private height = 340;
  private cellW = 62;
  private cellH = 62;
  private padX = 7;
  private padY = 7;
  private gapX = 4;
  private gapY = 4;
  private destroyed = false;
  private resizeObs: ResizeObserver | null = null;

  constructor(host: HTMLElement, initialGrid: SolarisGridMatrix) {
    this.host = host;
    this.currentGrid = initialGrid;
    void this.init();
  }

  private async init(): Promise<void> {
    const rect = this.host.getBoundingClientRect();
    this.width = Math.max(260, Math.round(rect.width || 410));
    this.height = Math.max(215, Math.round(rect.height || 340));

    const app = new Application();
    try {
      await app.init({
        width: this.width,
        height: this.height,
        backgroundColor: SOLARIS_COLORS.cosmosDark,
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

    this.textures = await loadSolarisSymbolTextures();
    if (this.destroyed) return;

    this.glowGoldTex = createKoiGlowTexture(SOLARIS_COLORS.solarGold, 80);
    this.glowCyanTex = createKoiGlowTexture(SOLARIS_COLORS.astralCyan, 80);

    this.shockFilter = createSafeSolarisFilter();
    if (this.shockFilter) {
      this.boardLayer.filters = [this.shockFilter];
    }

    this.boardLayer.addChild(this.backGfx, this.tilesLayer, this.teaseGfx, this.fxGfx);
    app.stage.addChild(this.boardLayer);

    this.particles = new KoiParticleEmitter();
    app.stage.addChild(this.particles.container);

    this.buildNodes();
    this.layout();

    this.resizeObs = new ResizeObserver(() => {
      if (this.destroyed || !this.app) return;
      const r = this.host.getBoundingClientRect();
      const nw = Math.max(260, Math.round(r.width));
      const nh = Math.max(215, Math.round(r.height));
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

  private buildNodes(): void {
    if (!this.textures || !this.glowGoldTex) return;

    for (let col = 0; col < SOLARIS_COLS; col++) {
      const colCont = new Container();
      const blur = new BlurFilter({ strength: 0, quality: 2 });
      blur.strengthX = 0;
      blur.strengthY = 0;
      this.tilesLayer.addChild(colCont);
      this.colContainers.push(colCont);
      this.colBlurs.push(blur);

      const colNodes: SolarisTileNode[] = [];
      for (let row = 0; row < SOLARIS_ROWS; row++) {
        const cell = this.currentGrid[col]?.[row] ?? { symbol: 'CROWN' };
        const root = new Container();
        const frameBg = new Graphics();

        const glowSprite = new Sprite(this.glowGoldTex);
        glowSprite.anchor.set(0.5);
        glowSprite.blendMode = 'add';
        glowSprite.alpha = 0;

        const iconSprite = new Sprite(this.textures[cell.symbol]);
        iconSprite.anchor.set(0.5);

        const orbBadgeBg = new Graphics();
        const orbText = new Text({ text: '', style: ORB_TEXT_STYLE });
        orbText.anchor.set(0.5);

        root.addChild(glowSprite, frameBg, iconSprite, orbBadgeBg, orbText);
        colCont.addChild(root);

        colNodes.push({
          root,
          frameBg,
          glowSprite,
          iconSprite,
          orbBadgeBg,
          orbText,
          col,
          row,
          cell: { ...cell },
          baseX: 0,
          baseY: 0,
          fallOffsetY: 0,
          fallVelocity: 0,
          scalePulse: 0,
          popPhase: 0,
          isWinning: false,
        });
      }
      this.nodes.push(colNodes);
    }
  }

  private layout(): void {
    this.padX = Math.max(5, Math.round(this.width * 0.018));
    this.padY = Math.max(5, Math.round(this.height * 0.018));
    this.gapX = Math.max(3, Math.round(this.width * 0.01));
    this.gapY = Math.max(3, Math.round(this.height * 0.011));

    this.cellW = (this.width - this.padX * 2 - this.gapX * (SOLARIS_COLS - 1)) / SOLARIS_COLS;
    this.cellH = (this.height - this.padY * 2 - this.gapY * (SOLARIS_ROWS - 1)) / SOLARIS_ROWS;

    this.backGfx.clear();
    this.backGfx
      .roundRect(0, 0, this.width, this.height, 14)
      .fill({ color: this.isEclipse ? 0x110c1e : SOLARIS_COLORS.cosmosDark, alpha: 0.98 });

    // Distinct 6-pillar golden temple column dividers
    for (let col = 0; col < SOLARIS_COLS; col++) {
      const x = this.padX + col * (this.cellW + this.gapX);
      this.backGfx
        .roundRect(x - 1, this.padY - 1, this.cellW + 2, this.height - this.padY * 2 + 2, 8)
        .fill({ color: this.isEclipse ? 0x191229 : 0x0c1226, alpha: 0.9 })
        .stroke({
          color: this.isEclipse ? 0x8f6218 : 0x26355e,
          width: 1,
          alpha: 0.65,
        });
    }

    for (let col = 0; col < SOLARIS_COLS; col++) {
      const colNodes = this.nodes[col];
      if (!colNodes) continue;
      for (let row = 0; row < SOLARIS_ROWS; row++) {
        const n = colNodes[row];
        n.baseX = this.padX + col * (this.cellW + this.gapX) + this.cellW * 0.5;
        n.baseY = this.padY + row * (this.cellH + this.gapY) + this.cellH * 0.5;
        n.root.x = n.baseX;
        n.root.y = n.baseY + n.fallOffsetY;
        this.styleNode(n);
      }
    }
  }

  private styleNode(n: SolarisTileNode): void {
    if (!this.textures) return;
    const { symbol, orbMultiplier } = n.cell;
    n.iconSprite.texture = this.textures[symbol];

    const w = this.cellW;
    const h = this.cellH;
    const hw = w * 0.5;
    const hh = h * 0.5;
    const imgSize = Math.min(w, h) - 6;
    n.iconSprite.width = imgSize;
    n.iconSprite.height = imgSize;

    // Distinct Celestial Octagonal-Chamfered Relic Tile Frame!
    const cut = Math.max(5, Math.min(w, h) * 0.14);
    const octPoly = [
      -hw + cut, -hh,
      hw - cut, -hh,
      hw, -hh + cut,
      hw, hh - cut,
      hw - cut, hh,
      -hw + cut, hh,
      -hw, hh - cut,
      -hw, -hh + cut,
    ];

    n.frameBg.clear();
    n.orbBadgeBg.clear();
    n.orbText.visible = false;

    if (symbol === 'ORB' && orbMultiplier) {
      const tierCol = getOrbTierColor(orbMultiplier);
      n.frameBg
        .poly(octPoly)
        .fill({ color: 0x16122c, alpha: 0.96 })
        .stroke({ color: tierCol, width: 2.3, alpha: 1 });
      if (this.glowGoldTex && this.glowCyanTex) {
        n.glowSprite.texture = orbMultiplier >= 50 ? this.glowGoldTex : this.glowCyanTex;
      }
      n.glowSprite.width = w * 1.45;
      n.glowSprite.height = h * 1.45;
      n.glowSprite.alpha = 0.45;

      // Blazing Multiplier Pill Badge stamped crisply in center of Orb!
      const pillW = Math.min(w * 0.92, 54);
      const pillH = Math.max(18, h * 0.34);
      n.orbBadgeBg
        .roundRect(-pillW * 0.5, -pillH * 0.5 + 2, pillW, pillH, 9)
        .fill({ color: 0x090b18, alpha: 0.88 })
        .stroke({ color: tierCol, width: 1.8, alpha: 1 });
      n.orbText.text = `×${orbMultiplier}`;
      n.orbText.style = new TextStyle({
        fontFamily: '"Unbounded", "JetBrains Mono", sans-serif',
        fontSize: orbMultiplier >= 100 ? Math.max(10, Math.round(w * 0.21)) : Math.max(12, Math.round(w * 0.24)),
        fontWeight: '900',
        fill: orbMultiplier >= 50 ? '#FFE48F' : '#FFFFFF',
        stroke: { color: '#090b18', width: 3.5 },
      });
      n.orbText.y = 2;
      n.orbText.visible = true;
    } else if (symbol === 'SCATTER') {
      n.frameBg
        .poly(octPoly)
        .fill({ color: 0x261606, alpha: 0.98 })
        .stroke({ color: SOLARIS_COLORS.solarGold, width: 2.4, alpha: 1 });
      if (this.glowGoldTex) n.glowSprite.texture = this.glowGoldTex;
      n.glowSprite.width = w * 1.38;
      n.glowSprite.height = h * 1.38;
      n.glowSprite.alpha = 0.36;
    } else {
      n.frameBg
        .poly(octPoly)
        .fill({ color: 0x090d1e, alpha: 0.94 })
        .stroke({
          color: n.isWinning ? SOLARIS_COLORS.goldBright : 0x263861,
          width: n.isWinning ? 2.4 : 1.1,
          alpha: n.isWinning ? 1 : 0.72,
        });
      n.glowSprite.alpha = n.isWinning ? 0.35 : 0;
    }
  }

  public setEclipseMode(active: boolean): void {
    if (this.isEclipse !== active) {
      this.isEclipse = active;
      this.layout();
    }
  }

  public setAnticipationCol(
    col: number | null,
    durationSec = 1.15,
    mode: 'scatter' | 'bigWin' = 'scatter',
  ): void {
    this.anticipationCol = col;
    this.anticipationElapsed = 0;
    this.anticipationDuration = Math.max(0.25, durationSec);
    this.anticipationColor =
      mode === 'bigWin' ? SOLARIS_COLORS.astralCyan : SOLARIS_COLORS.solarGold;

    for (let c = 0; c < SOLARIS_COLS; c++) {
      const container = this.colContainers[c];
      if (!container) continue;
      container.alpha = col === null || c === col ? 1 : 0.46;
    }
    if (col === null) this.teaseGfx.clear();
  }

  public startSpin(): void {
    this.setAnticipationCol(null);
    for (let col = 0; col < SOLARIS_COLS; col++) {
      this.colSpinning[col] = true;
      this.colSpinOffset[col] = 0;
      const blur = this.colBlurs[col];
      if (blur && this.colContainers[col]) {
        blur.strengthY = 7;
        this.colContainers[col].filters = [blur];
      }
      for (const n of this.nodes[col] ?? []) {
        n.isWinning = false;
        n.popPhase = 0;
        n.root.alpha = 1;
      }
    }
  }

  public stopColumn(col: number, cells: SolarisCell[]): void {
    if (col < 0 || col >= SOLARIS_COLS) return;
    this.colSpinning[col] = false;
    this.colSpinOffset[col] = 0;
    if (this.colContainers[col]) this.colContainers[col].filters = [];

    for (let row = 0; row < SOLARIS_ROWS; row++) {
      const n = this.nodes[col]?.[row];
      if (!n) continue;
      const cell = cells[row] ?? { symbol: 'TOPAZ' };
      n.cell = { ...cell };
      n.isWinning = false;
      n.popPhase = 0;
      n.fallOffsetY = -20;
      n.fallVelocity = 230;
      n.scalePulse = cell.symbol === 'ORB' || cell.symbol === 'SCATTER' ? 0.3 : 0.1;
      n.root.alpha = 1;
      this.styleNode(n);
    }
  }

  public highlightClusterWins(wins: SolarisClusterWin[]): void {
    const winKeys = new Set<string>();
    for (const w of wins) {
      for (const pos of w.positions) winKeys.add(`${pos.col},${pos.row}`);
    }
    for (let col = 0; col < SOLARIS_COLS; col++) {
      for (let row = 0; row < SOLARIS_ROWS; row++) {
        const n = this.nodes[col]?.[row];
        if (!n) continue;
        n.isWinning = winKeys.has(`${col},${row}`);
        if (n.isWinning) n.scalePulse = 0.28;
        this.styleNode(n);
      }
    }
    if (wins.length > 0) this.shockTime = 0;
  }

  public shatterRemoved(removed: SolarisCoord[]): void {
    for (const pos of removed) {
      const n = this.nodes[pos.col]?.[pos.row];
      if (n) {
        n.popPhase = 0.001;
        this.particles?.burstGoldMorph(n.baseX, n.baseY, 10);
      }
    }
  }

  public applyTumbleDrop(nextGrid: SolarisGridMatrix): void {
    this.currentGrid = nextGrid;
    for (let col = 0; col < SOLARIS_COLS; col++) {
      for (let row = 0; row < SOLARIS_ROWS; row++) {
        const n = this.nodes[col]?.[row];
        if (!n) continue;
        const nextCell = nextGrid[col][row];
        const changed =
          n.cell.symbol !== nextCell.symbol ||
          n.cell.orbMultiplier !== nextCell.orbMultiplier ||
          n.popPhase > 0;
        n.cell = { ...nextCell };
        n.isWinning = false;
        n.popPhase = 0;
        n.root.alpha = 1;
        n.root.scale.set(1);
        if (changed) {
          n.fallOffsetY = -(this.cellH * 1.18);
          n.fallVelocity = 175;
          n.scalePulse = nextCell.symbol === 'ORB' ? 0.34 : 0.1;
        }
        this.styleNode(n);
      }
    }
  }

  public fireOrbLightningShow(orbs: SolarisOrbHit[]): void {
    this.shockTime = 0;
    for (const orb of orbs) {
      const n = this.nodes[orb.col]?.[orb.row];
      if (!n) continue;
      n.scalePulse = 0.45;
      const color = getOrbTierColor(orb.value);
      this.particles?.burstGoldMorph(n.baseX, n.baseY, 24);
      this.orbBolts.push({
        fromX: n.baseX,
        fromY: n.baseY,
        toX: this.width * 0.5,
        toY: 6,
        life: 0.62,
        maxLife: 0.62,
        color,
      });
    }
  }

  public triggerCoinCelebration(count = 28): void {
    this.shockTime = 0;
    this.particles?.spawnCoinFountain(this.width * 0.5, this.height * 0.85, count);
  }

  private tick(dt: number): void {
    this.elapsed += dt;

    // 1. Anticipation Spotlight Frame & Rising Sparks
    this.teaseGfx.clear();
    if (this.anticipationCol !== null) {
      this.anticipationElapsed += dt;
      const colX = this.padX + this.anticipationCol * (this.cellW + this.gapX);
      const colH = this.height - this.padY * 2;
      const pulse = 0.6 + 0.4 * Math.sin(this.elapsed * 18);
      const scanY = this.padY + ((this.elapsed * 2.2) % 1) * colH;

      this.teaseGfx
        .roundRect(colX - 2, this.padY - 2, this.cellW + 4, colH + 4, 10)
        .fill({ color: this.anticipationColor, alpha: 0.09 + 0.06 * pulse })
        .stroke({ color: this.anticipationColor, width: 2.8, alpha: 0.94 })
        .stroke({ color: 0xffffff, width: 1.1, alpha: 0.72 * pulse });

      this.teaseGfx
        .rect(colX, Math.max(this.padY, scanY - 10), this.cellW, 20)
        .fill({ color: SOLARIS_COLORS.goldBright, alpha: 0.24 * pulse });

      if (Math.random() < 0.42) {
        this.particles?.burstGoldMorph(
          colX + Math.random() * this.cellW,
          this.padY + colH * (0.15 + Math.random() * 0.78),
          2,
        );
      }
    }

    // 2. Column spin & smooth GPU slow-mo deceleration
    for (let col = 0; col < SOLARIS_COLS; col++) {
      const colNodes = this.nodes[col];
      if (!colNodes) continue;

      if (this.colSpinning[col]) {
        const isSlowMo = this.anticipationCol === col;
        let speedMult = 20;
        const blur = this.colBlurs[col];
        if (isSlowMo) {
          const prog = Math.min(1, this.anticipationElapsed / this.anticipationDuration);
          const easeOut = 1 - Math.pow(1 - prog, 2.2);
          speedMult = 18 - easeOut * 14.2;
          if (blur) blur.strengthY = Math.max(0, 6.5 * (1 - prog * 1.25));
        } else if (blur) {
          blur.strengthY = 7;
        }

        this.colSpinOffset[col] += dt * (this.cellH * speedMult);
        const stepH = this.cellH + this.gapY;
        if (this.colSpinOffset[col] >= stepH) {
          this.colSpinOffset[col] -= stepH;
          for (let row = 0; row < SOLARIS_ROWS; row++) {
            const sym = SPIN_POOL[Math.floor(Math.random() * SPIN_POOL.length)];
            colNodes[row].cell =
              sym === 'ORB' ? { symbol: 'ORB', orbMultiplier: [2, 5, 10, 25, 50, 100][Math.floor(Math.random() * 6)] } : { symbol: sym };
            this.styleNode(colNodes[row]);
          }
        }
        for (let row = 0; row < SOLARIS_ROWS; row++) {
          const n = colNodes[row];
          n.root.x = n.baseX;
          n.root.y = n.baseY + this.colSpinOffset[col] - stepH * 0.5;
          n.root.scale.set(1, 1.05);
        }
        continue;
      }

      for (let row = 0; row < SOLARIS_ROWS; row++) {
        const n = colNodes[row];
        if (Math.abs(n.fallOffsetY) > 0.4 || Math.abs(n.fallVelocity) > 4) {
          n.fallVelocity += 2600 * dt;
          n.fallOffsetY += n.fallVelocity * dt;
          if (n.fallOffsetY >= 0) {
            n.fallOffsetY = 0;
            n.fallVelocity = -n.fallVelocity * 0.2;
            if (Math.abs(n.fallVelocity) < 35) n.fallVelocity = 0;
          }
        } else {
          n.fallOffsetY = 0;
          n.fallVelocity = 0;
        }

        if (n.popPhase > 0) {
          n.popPhase += dt * 3.5;
          const p = Math.min(1, n.popPhase);
          n.root.alpha = Math.max(0, 1 - p);
          n.root.scale.set(1 + p * 0.3);
        } else {
          n.scalePulse = Math.max(0, n.scalePulse - dt * 1.7);
          const winBob = n.isWinning ? 0.08 * Math.sin(this.elapsed * 14) : 0;
          const orbPulse =
            n.cell.symbol === 'ORB' || n.cell.symbol === 'SCATTER'
              ? 0.035 * Math.sin(this.elapsed * 4.5 + col + row)
              : 0;
          n.root.scale.set(1 + n.scalePulse * 0.45 + winBob + orbPulse);
          n.root.alpha = 1;
        }

        n.root.x = n.baseX;
        n.root.y = n.baseY + n.fallOffsetY;
      }
    }

    // 3. Flying Celestial Lightning Bolts from Multiplier Orbs to Global Counter!
    this.fxGfx.clear();
    for (let i = this.orbBolts.length - 1; i >= 0; i--) {
      const bolt = this.orbBolts[i];
      bolt.life -= dt;
      if (bolt.life <= 0) {
        this.orbBolts.splice(i, 1);
        continue;
      }
      const alpha = bolt.life / bolt.maxLife;
      const steps = 6;
      this.fxGfx.moveTo(bolt.fromX, bolt.fromY);
      for (let s = 1; s < steps; s++) {
        const u = s / steps;
        const bx = bolt.fromX + (bolt.toX - bolt.fromX) * u + (Math.random() - 0.5) * 26;
        const by = bolt.fromY + (bolt.toY - bolt.fromY) * u;
        this.fxGfx.lineTo(bx, by);
      }
      this.fxGfx
        .lineTo(bolt.toX, bolt.toY)
        .stroke({ color: bolt.color, width: 5, alpha: alpha * 0.55 })
        .stroke({ color: 0xffffff, width: 2, alpha: alpha * 0.95 });
    }

    // 4. GLSL Solar Shockwave
    if (this.shockFilter && this.shockTime >= 0) {
      this.shockTime += dt;
      const dur = 0.72;
      if (this.shockTime >= dur) {
        this.shockTime = -1;
        this.shockFilter.setState(0.5, 0.5, 0, 0, 0.16, this.width / Math.max(1, this.height));
      } else {
        const p = this.shockTime / dur;
        this.shockFilter.setState(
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
    this.glowGoldTex?.destroy(true);
    this.glowCyanTex?.destroy(true);
    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
  }
}
