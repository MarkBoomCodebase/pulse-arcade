import { Application, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { KOI_PALETTES, KoiFishActor } from './KoiFishActor';
import { KoiParticleEmitter } from './KoiParticles';
import {
  KOI_COLORS,
  KoiWaterRippleFilter,
  createKoiGlowTexture,
  createSafeKoiRippleFilter,
  loadKoiPondTexture,
} from './KoiShaders';

export type KoiArenaMood = 'idle' | 'spin' | 'goldMorph' | 'bigWin' | 'freeSpins';

interface PondRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: number;
  alpha: number;
  lineWidth: number;
}

interface WakeTrailPoint {
  x: number;
  y: number;
  radius: number;
  color: number;
  life: number;
  maxLife: number;
}

interface FloatingLotus {
  xRatio: number;
  yRatio: number;
  scale: number;
  phase: number;
  petalColor: number;
  coreColor: number;
}

const CORNER_LOTUSES: readonly FloatingLotus[] = [
  { xRatio: 0.09, yRatio: 0.78, scale: 0.92, phase: 0.3, petalColor: 0xffc857, coreColor: 0x00f0ff },
  { xRatio: 0.91, yRatio: 0.28, scale: 0.86, phase: 2.1, petalColor: 0xff78b4, coreColor: 0xffe48f },
  { xRatio: 0.88, yRatio: 0.82, scale: 0.78, phase: 4.0, petalColor: 0x3ef5c5, coreColor: 0xffd56b },
];

export class KoiArenaController {
  private readonly host: HTMLElement;
  private app: Application | null = null;
  private stageLayer = new Container();
  private pondSprite: Sprite | null = null;
  private causticsGfx = new Graphics();
  private wakeGfx = new Graphics();
  private fishLayer = new Container();
  private rippleGfx = new Graphics();
  private canopyLotusGfx = new Graphics();
  private particles: KoiParticleEmitter | null = null;
  private rippleFilter: KoiWaterRippleFilter | null = null;

  private readonly koiList: KoiFishActor[] = [];
  private readonly pondRings: PondRing[] = [];
  private readonly wakes: WakeTrailPoint[] = [];

  private mood: KoiArenaMood = 'idle';
  private isFreeSpins = false;
  private beatPulse = 0;
  private surgeEnergy = 0;
  private shockTime = -1;
  private shockCenter: [number, number] = [0.5, 0.5];
  private orbitAngle = 0;
  private elapsed = 0;
  private ambientTimer = 0;
  private width = 420;
  private height = 215;
  private destroyed = false;
  private resizeObs: ResizeObserver | null = null;
  private glowTextures: Texture[] = [];

  constructor(host: HTMLElement) {
    this.host = host;
    void this.init();
  }

  private async init(): Promise<void> {
    const rect = this.host.getBoundingClientRect();
    this.width = Math.max(240, Math.round(rect.width || 420));
    this.height = Math.max(135, Math.round(rect.height || 215));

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
    app.canvas.style.cursor = 'pointer';
    this.host.innerHTML = '';
    this.host.appendChild(app.canvas);

    this.rippleFilter = createSafeKoiRippleFilter();
    if (this.rippleFilter) {
      this.stageLayer.filters = [this.rippleFilter];
    }
    app.stage.addChild(this.stageLayer);

    // 1. Calm empty midnight sanctuary pond texture (ZERO static baked fish!)
    const pondTex = await loadKoiPondTexture();
    if (this.destroyed) return;
    this.pondSprite = new Sprite(pondTex);
    this.stageLayer.addChild(this.pondSprite);

    // 2. Underwater luminous caustic ribbons & shimmering fish wake layer
    this.stageLayer.addChild(this.causticsGfx);
    this.stageLayer.addChild(this.wakeGfx);

    // 3. Living 14-Segment Articulated Swimming Cyber-Koi Characters!
    const goldGlow = createKoiGlowTexture(KOI_COLORS.imperialGold, 96);
    const cyanGlow = createKoiGlowTexture(KOI_COLORS.koiCyan, 96);
    const sakuraGlow = createKoiGlowTexture(KOI_COLORS.sakuraPink, 96);
    this.glowTextures = [goldGlow, cyanGlow, sakuraGlow];

    const koiSpecs = [
      {
        x: this.width * 0.32,
        y: this.height * 0.42,
        heading: 0.35,
        scaleSize: 1.05,
        palette: KOI_PALETTES.imperialGold,
        glowTex: goldGlow,
        phaseOffset: 0,
      },
      {
        x: this.width * 0.68,
        y: this.height * 0.62,
        heading: Math.PI + 0.35,
        scaleSize: 0.98,
        palette: KOI_PALETTES.cyberCyan,
        glowTex: cyanGlow,
        phaseOffset: 2.1,
      },
      {
        x: this.width * 0.52,
        y: this.height * 0.28,
        heading: 2.2,
        scaleSize: 0.72,
        palette: KOI_PALETTES.sakuraPearl,
        glowTex: sakuraGlow,
        phaseOffset: 4.2,
      },
    ];

    for (const spec of koiSpecs) {
      const fish = new KoiFishActor(spec);
      this.koiList.push(fish);
      this.fishLayer.addChild(fish.root);
    }

    this.stageLayer.addChild(this.fishLayer);
    this.stageLayer.addChild(this.rippleGfx);
    // 4. Floating foreground lotus blossoms (fish swim gracefully underneath for parallax depth!)
    this.stageLayer.addChild(this.canopyLotusGfx);

    this.particles = new KoiParticleEmitter();
    app.stage.addChild(this.particles.container);

    // Interactive touch/click pond ripples: tap the water and the koi playfully dart to it!
    const onPointerDown = (e: PointerEvent) => {
      if (this.destroyed || !this.app) return;
      const r = this.app.canvas.getBoundingClientRect();
      const px = ((e.clientX - r.left) / Math.max(1, r.width)) * this.width;
      const py = ((e.clientY - r.top) / Math.max(1, r.height)) * this.height;
      this.triggerInteractiveSplash(px, py);
    };
    app.canvas.addEventListener('pointerdown', onPointerDown);

    this.layout();

    this.resizeObs = new ResizeObserver(() => {
      if (this.destroyed || !this.app) return;
      const r = this.host.getBoundingClientRect();
      const nw = Math.max(240, Math.round(r.width));
      const nh = Math.max(135, Math.round(r.height));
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

  private layout(): void {
    if (!this.pondSprite) return;
    const texW = Math.max(1, this.pondSprite.texture.width);
    const texH = Math.max(1, this.pondSprite.texture.height);
    const coverScale = Math.max(this.width / texW, this.height / texH) * 1.04;
    this.pondSprite.scale.set(coverScale);
    this.pondSprite.x = (this.width - texW * coverScale) * 0.5;
    this.pondSprite.y = (this.height - texH * coverScale) * 0.5;
  }

  public setMood(mood: KoiArenaMood, isFreeSpins = this.isFreeSpins): void {
    this.mood = mood;
    this.isFreeSpins = isFreeSpins;
  }

  public pulseBeat(strength = 0.65): void {
    this.beatPulse = Math.min(1.2, Math.max(this.beatPulse, strength));
  }

  public triggerInteractiveSplash(x: number, y: number): void {
    this.shockCenter = [
      Math.max(0.1, Math.min(0.9, x / Math.max(1, this.width))),
      Math.max(0.1, Math.min(0.9, y / Math.max(1, this.height))),
    ];
    this.shockTime = 0;
    this.pondRings.push(
      {
        x,
        y,
        radius: 6,
        maxRadius: this.width * 0.34,
        color: KOI_COLORS.koiCyan,
        alpha: 0.85,
        lineWidth: 2.2,
      },
      {
        x,
        y,
        radius: 2,
        maxRadius: this.width * 0.22,
        color: KOI_COLORS.goldBright,
        alpha: 0.72,
        lineWidth: 1.5,
      },
    );
    this.particles?.burstGoldMorph(x, y, 12);
    // Nearest koi playfully turns & darts near the tap ripple!
    this.koiList.forEach((fish, idx) => {
      const offsetA = idx * 2.1;
      fish.steerToward(
        Math.max(36, Math.min(this.width - 36, x + Math.cos(offsetA) * 44)),
        Math.max(28, Math.min(this.height - 28, y + Math.sin(offsetA) * 32)),
        1.8,
      );
    });
  }

  public triggerGoldMorphShow(): void {
    this.surgeEnergy = Math.min(1.6, this.surgeEnergy + 1.0);
    this.shockCenter = [0.5, 0.5];
    this.shockTime = 0;
    // Imperial Gold Koi breaches in celebration of Gold -> WILD morph!
    this.koiList[0]?.triggerLeap(0);
    this.pondRings.push({
      x: this.width * 0.5,
      y: this.height * 0.52,
      radius: 12,
      maxRadius: this.width * 0.58,
      color: KOI_COLORS.imperialGold,
      alpha: 0.95,
      lineWidth: 2.8,
    });
    this.particles?.burstGoldMorph(this.width * 0.5, this.height * 0.52, 26);
  }

  public triggerCelebration(intensity: 'win' | 'major' | 'grand'): void {
    this.surgeEnergy = intensity === 'grand' ? 2.0 : intensity === 'major' ? 1.45 : 0.95;
    this.shockCenter = [0.5, 0.5];
    this.shockTime = 0;

    if (intensity === 'grand') {
      // Triple Koi Synchronized Water Breach!
      this.koiList.forEach((fish, idx) => fish.triggerLeap(idx * 0.18));
    } else if (intensity === 'major') {
      this.koiList[0]?.triggerLeap(0);
      this.koiList[1]?.triggerLeap(0.22);
    } else {
      this.koiList[Math.floor(Math.random() * this.koiList.length)]?.triggerLeap(0);
    }

    this.pondRings.push({
      x: this.width * 0.5,
      y: this.height * 0.5,
      radius: 14,
      maxRadius: this.width * 0.68,
      color: intensity === 'win' ? KOI_COLORS.koiCyan : KOI_COLORS.imperialGold,
      alpha: 0.96,
      lineWidth: 3.0,
    });

    if (this.particles) {
      const coins = intensity === 'grand' ? 48 : intensity === 'major' ? 30 : 14;
      this.particles.spawnCoinFountain(this.width * 0.5, this.height * 0.86, coins);
      const bursts = intensity === 'grand' ? 4 : intensity === 'major' ? 2 : 1;
      for (let i = 0; i < bursts; i++) {
        this.particles.spawnLanternFirework(
          this.width * (0.2 + Math.random() * 0.6),
          this.height * (0.2 + Math.random() * 0.36),
          26,
        );
      }
    }
  }

  private drawUnderwaterCaustics(): void {
    this.causticsGfx.clear();
    const t = this.elapsed;
    const causticColor = this.isFreeSpins ? KOI_COLORS.imperialGold : KOI_COLORS.koiCyan;
    const baseAlpha = this.isFreeSpins ? 0.14 : 0.085;

    // Soft gently undulating underwater light ribbons
    for (let i = 0; i < 4; i++) {
      const cx = this.width * (0.18 + i * 0.22) + Math.sin(t * 0.7 + i * 1.7) * 28;
      const cy = this.height * (0.35 + (i % 2) * 0.32) + Math.cos(t * 0.6 + i * 2.1) * 18;
      const rx = 44 + Math.sin(t * 1.2 + i) * 12;
      const ry = 18 + Math.cos(t * 1.1 + i) * 6;
      this.causticsGfx
        .ellipse(cx, cy, rx, ry)
        .fill({ color: causticColor, alpha: baseAlpha + this.beatPulse * 0.04 });
    }
  }

  private drawFloatingLotuses(): void {
    // Subtle shimmering water-surface firefly glints over the painted studio pond lotus corners
    this.canopyLotusGfx.clear();
    const t = this.elapsed;
    for (const lotus of CORNER_LOTUSES) {
      const lx = this.width * lotus.xRatio + Math.sin(t * 1.1 + lotus.phase) * 8;
      const ly = this.height * lotus.yRatio + Math.cos(t * 0.9 + lotus.phase) * 6;
      const pulse = 0.45 + 0.55 * Math.sin(t * 2.8 + lotus.phase);
      this.canopyLotusGfx
        .circle(lx, ly, 4.2 * pulse)
        .fill({ color: lotus.petalColor, alpha: 0.28 * pulse });
      this.canopyLotusGfx
        .circle(lx, ly, 1.7)
        .fill({ color: 0xffffff, alpha: 0.78 * pulse });
    }
  }

  private tick(dt: number): void {
    this.elapsed += dt;
    this.beatPulse = Math.max(0, this.beatPulse - dt * 3.0);
    this.surgeEnergy = Math.max(0, this.surgeEnergy - dt * 1.2);
    this.orbitAngle += dt * (this.mood === 'bigWin' ? 3.4 : this.mood === 'goldMorph' ? 2.8 : 2.15);

    this.drawUnderwaterCaustics();

    // 1. Update every living swimming Cyber Koi character!
    const effectiveMode: KoiArenaMood =
      this.surgeEnergy > 0.75
        ? 'bigWin'
        : this.mood === 'spin'
          ? 'spin'
          : this.isFreeSpins
            ? 'freeSpins'
            : this.mood;

    this.koiList.forEach((fish, idx) => {
      fish.update(dt, this.width, this.height, {
        mode: effectiveMode,
        orbitAngle: this.orbitAngle,
        orbitIndex: idx,
        beatPulse: this.beatPulse,
        onWake: (wx, wy, color, isSplash) => {
          if (isSplash) {
            this.pondRings.push({
              x: wx,
              y: wy,
              radius: 8,
              maxRadius: this.width * 0.28,
              color,
              alpha: 0.9,
              lineWidth: 2.4,
            });
            this.particles?.burstGoldMorph(wx, wy, 10);
          } else {
            this.wakes.push({
              x: wx,
              y: wy,
              radius: 5 + Math.random() * 4,
              color,
              life: 0.85,
              maxLife: 0.85,
            });
            if (Math.random() < 0.24) {
              this.pondRings.push({
                x: wx,
                y: wy,
                radius: 4,
                maxRadius: 34 + Math.random() * 24,
                color,
                alpha: 0.42,
                lineWidth: 1.3,
              });
            }
          }
        },
      });
    });

    // 2. Render shimmering glowing koi water-wake ribbons
    this.wakeGfx.clear();
    for (let i = this.wakes.length - 1; i >= 0; i--) {
      const w = this.wakes[i];
      w.life -= dt;
      if (w.life <= 0) {
        this.wakes.splice(i, 1);
        continue;
      }
      const ratio = w.life / w.maxLife;
      const r = w.radius * (1.7 - ratio * 0.7);
      this.wakeGfx.circle(w.x, w.y, r).fill({ color: w.color, alpha: ratio * 0.19 });
    }

    // 3. Render expanding concentric pond surface ripples
    this.rippleGfx.clear();
    for (let i = this.pondRings.length - 1; i >= 0; i--) {
      const ring = this.pondRings[i];
      ring.radius += dt * (82 + this.surgeEnergy * 58);
      const p = ring.radius / ring.maxRadius;
      if (p >= 1) {
        this.pondRings.splice(i, 1);
        continue;
      }
      const a = ring.alpha * (1 - p);
      this.rippleGfx
        .ellipse(ring.x, ring.y, ring.radius, ring.radius * 0.62)
        .stroke({ color: ring.color, width: Math.max(0.8, ring.lineWidth * (1 - p)), alpha: a });
    }

    // 4. Floating corner lotus pads (over fish for depth parallax!)
    this.drawFloatingLotuses();

    // 5. Custom GLSL Water-Ripple Shockwave
    if (this.rippleFilter && this.shockTime >= 0) {
      this.shockTime += dt;
      const dur = 0.82;
      if (this.shockTime >= dur) {
        this.shockTime = -1;
        this.rippleFilter.setState(0.5, 0.5, 0, 0, 0.16, this.width / Math.max(1, this.height));
      } else {
        const p = this.shockTime / dur;
        this.rippleFilter.setState(
          this.shockCenter[0],
          this.shockCenter[1],
          p * 1.15,
          (1 - p) * (1 - p) * 0.044,
          0.17,
          this.width / Math.max(1, this.height),
        );
      }
    }

    // 6. Floating lotus petals & firefly sparkles
    this.ambientTimer += dt;
    const petalRate = this.isFreeSpins ? 0.13 : 0.26;
    if (this.ambientTimer >= petalRate && this.particles) {
      this.ambientTimer = 0;
      this.particles.spawnAmbientPetal(this.width, this.height, this.isFreeSpins);
    }

    this.particles?.update(dt);
  }

  public destroy(): void {
    this.destroyed = true;
    this.resizeObs?.disconnect();
    for (const fish of this.koiList) fish.destroy();
    this.koiList.length = 0;
    for (const tex of this.glowTextures) tex.destroy(true);
    this.glowTextures.length = 0;
    this.particles?.destroy();
    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
  }
}
