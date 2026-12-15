import { Application, Container, Graphics, MeshPlane, Sprite, Texture } from 'pixi.js';
import { KoiParticleEmitter } from './KoiParticles';
import {
  KOI_COLORS,
  KoiWaterRippleFilter,
  createKoiGlowTexture,
  createSafeKoiRippleFilter,
  loadKoiArenaTexture,
} from './KoiShaders';

export type KoiArenaMood = 'idle' | 'spin' | 'goldMorph' | 'bigWin' | 'freeSpins';

interface PondRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: number;
  alpha: number;
}

export class KoiArenaController {
  private readonly host: HTMLElement;
  private app: Application | null = null;
  private stageLayer = new Container();
  private koiMesh: MeshPlane | null = null;
  private baseVertices: Float32Array | null = null;
  private rippleGfx = new Graphics();
  private auraLeft: Sprite | null = null;
  private auraRight: Sprite | null = null;
  private particles: KoiParticleEmitter | null = null;
  private rippleFilter: KoiWaterRippleFilter | null = null;

  private readonly pondRings: PondRing[] = [];
  private mood: KoiArenaMood = 'idle';
  private isFreeSpins = false;
  private beatPulse = 0;
  private surgeEnergy = 0;
  private shockTime = -1;
  private elapsed = 0;
  private ambientTimer = 0;
  private ringTimer = 0;
  private width = 420;
  private height = 210;
  private destroyed = false;
  private resizeObs: ResizeObserver | null = null;

  constructor(host: HTMLElement) {
    this.host = host;
    void this.init();
  }

  private async init(): Promise<void> {
    const rect = this.host.getBoundingClientRect();
    this.width = Math.max(240, Math.round(rect.width || 420));
    this.height = Math.max(130, Math.round(rect.height || 200));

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

    this.rippleFilter = createSafeKoiRippleFilter();
    if (this.rippleFilter) {
      this.stageLayer.filters = [this.rippleFilter];
    }
    app.stage.addChild(this.stageLayer);

    const arenaTex: Texture = await loadKoiArenaTexture();
    if (this.destroyed) return;

    // 24x16 subdivided MeshPlane for organic twin-koi swimming & liquid pond undulations
    const mesh = new MeshPlane({
      texture: arenaTex,
      verticesX: 24,
      verticesY: 16,
    });
    this.koiMesh = mesh;
    const posAttr = mesh.geometry.getAttribute('aPosition');
    this.baseVertices = new Float32Array(posAttr.buffer.data as Float32Array);
    this.stageLayer.addChild(mesh);

    // Subtle holographic twin-lantern cyan & gold glow blooms
    const cyanTex = createKoiGlowTexture(KOI_COLORS.koiCyan, 96);
    const goldTex = createKoiGlowTexture(KOI_COLORS.imperialGold, 96);
    this.auraLeft = new Sprite(cyanTex);
    this.auraLeft.anchor.set(0.5);
    this.auraLeft.blendMode = 'add';
    this.auraLeft.alpha = 0.22;
    this.auraRight = new Sprite(goldTex);
    this.auraRight.anchor.set(0.5);
    this.auraRight.blendMode = 'add';
    this.auraRight.alpha = 0.22;
    this.stageLayer.addChild(this.auraLeft, this.auraRight);

    this.stageLayer.addChild(this.rippleGfx);

    this.particles = new KoiParticleEmitter();
    app.stage.addChild(this.particles.container);

    this.layout();

    this.resizeObs = new ResizeObserver(() => {
      if (this.destroyed || !this.app) return;
      const r = this.host.getBoundingClientRect();
      const nw = Math.max(240, Math.round(r.width));
      const nh = Math.max(130, Math.round(r.height));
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
    if (!this.koiMesh) return;
    const texW = Math.max(1, this.koiMesh.texture.width);
    const texH = Math.max(1, this.koiMesh.texture.height);
    // Cover-fit with slight 8% overscan so wave displacement never reveals edges
    const coverScale = Math.max(this.width / texW, this.height / texH) * 1.08;
    this.koiMesh.scale.set(coverScale);
    this.koiMesh.x = (this.width - texW * coverScale) * 0.5;
    this.koiMesh.y = (this.height - texH * coverScale) * 0.5;

    if (this.auraLeft && this.auraRight) {
      this.auraLeft.x = this.width * 0.24;
      this.auraLeft.y = this.height * 0.42;
      this.auraLeft.scale.set((this.width * 0.36) / 96);
      this.auraRight.x = this.width * 0.76;
      this.auraRight.y = this.height * 0.44;
      this.auraRight.scale.set((this.width * 0.36) / 96);
    }
  }

  public setMood(mood: KoiArenaMood, isFreeSpins = this.isFreeSpins): void {
    this.mood = mood;
    this.isFreeSpins = isFreeSpins;
  }

  public pulseBeat(strength = 0.65): void {
    this.beatPulse = Math.min(1.2, Math.max(this.beatPulse, strength));
  }

  public triggerGoldMorphShow(): void {
    this.surgeEnergy = Math.min(1.5, this.surgeEnergy + 0.95);
    this.shockTime = 0;
    this.pondRings.push({
      x: this.width * 0.5,
      y: this.height * 0.52,
      radius: 12,
      maxRadius: this.width * 0.55,
      color: KOI_COLORS.imperialGold,
      alpha: 0.9,
    });
    this.particles?.burstGoldMorph(this.width * 0.5, this.height * 0.52, 24);
  }

  public triggerCelebration(intensity: 'win' | 'major' | 'grand'): void {
    this.surgeEnergy = intensity === 'grand' ? 1.8 : intensity === 'major' ? 1.35 : 0.9;
    this.shockTime = 0;
    this.pondRings.push({
      x: this.width * 0.5,
      y: this.height * 0.5,
      radius: 14,
      maxRadius: this.width * 0.65,
      color: intensity === 'win' ? KOI_COLORS.koiCyan : KOI_COLORS.imperialGold,
      alpha: 0.95,
    });

    if (this.particles) {
      const coins = intensity === 'grand' ? 46 : intensity === 'major' ? 28 : 14;
      this.particles.spawnCoinFountain(this.width * 0.5, this.height * 0.85, coins);
      const bursts = intensity === 'grand' ? 4 : intensity === 'major' ? 2 : 1;
      for (let i = 0; i < bursts; i++) {
        this.particles.spawnLanternFirework(
          this.width * (0.2 + Math.random() * 0.6),
          this.height * (0.22 + Math.random() * 0.35),
          26,
        );
      }
    }
  }

  private tick(dt: number): void {
    this.elapsed += dt;
    this.beatPulse = Math.max(0, this.beatPulse - dt * 3.1);
    this.surgeEnergy = Math.max(0, this.surgeEnergy - dt * 1.4);

    // 1. Animate 24x16 Twin-Koi MeshPlane with graceful yin-yang swirl & pond ripple
    if (this.koiMesh && this.baseVertices) {
      const posAttr = this.koiMesh.geometry.getAttribute('aPosition');
      const data = posAttr.buffer.data as Float32Array;
      const base = this.baseVertices;
      const texW = Math.max(1, this.koiMesh.texture.width);
      const texH = Math.max(1, this.koiMesh.texture.height);
      const cx = texW * 0.5;
      const cy = texH * 0.5;
      const amp = (this.isFreeSpins ? 1.45 : 1.0) + this.beatPulse * 0.6 + this.surgeEnergy * 0.9;
      const t = this.elapsed * (this.mood === 'spin' ? 2.6 : 1.85);

      for (let i = 0; i < data.length; i += 2) {
        const bx = base[i];
        const by = base[i + 1];
        const dx = (bx - cx) / texW;
        const dy = (by - cy) / texH;
        const r = Math.hypot(dx, dy);
        // Stronger organic swimming motion in center where the Twin Koi spiral
        const centerWeight = Math.exp(-r * r * 5.2);
        const swirlAngle = Math.sin(t + r * 7.5) * 0.022 * amp * centerWeight;
        const waveX = Math.sin(t * 1.15 + dy * 9.0) * 5.2 * amp * (0.35 + centerWeight);
        const waveY = Math.cos(t * 0.95 + dx * 8.5) * 4.2 * amp * (0.35 + centerWeight);

        data[i] = bx + waveX - (by - cy) * swirlAngle;
        data[i + 1] = by + waveY + (bx - cx) * swirlAngle;
      }
      posAttr.buffer.update();
    }

    // 2. Twin lantern ambient shimmer
    if (this.auraLeft && this.auraRight) {
      const baseAlpha = this.isFreeSpins ? 0.34 : 0.2;
      this.auraLeft.alpha = baseAlpha + Math.sin(this.elapsed * 2.4) * 0.06 + this.beatPulse * 0.15;
      this.auraRight.alpha = baseAlpha + Math.cos(this.elapsed * 2.1) * 0.06 + this.surgeEnergy * 0.18;
    }

    // 3. Concentric holographic pond ripple rings
    this.ringTimer += dt;
    const ringInterval = this.isFreeSpins ? 1.1 : 2.1;
    if (this.ringTimer >= ringInterval) {
      this.ringTimer = 0;
      this.pondRings.push({
        x: this.width * (0.34 + Math.random() * 0.32),
        y: this.height * (0.36 + Math.random() * 0.32),
        radius: 8,
        maxRadius: this.width * 0.34,
        color: this.isFreeSpins ? KOI_COLORS.imperialGold : KOI_COLORS.koiCyan,
        alpha: 0.48,
      });
    }

    this.rippleGfx.clear();
    for (let i = this.pondRings.length - 1; i >= 0; i--) {
      const ring = this.pondRings[i];
      ring.radius += dt * (95 + this.surgeEnergy * 70);
      const p = ring.radius / ring.maxRadius;
      if (p >= 1) {
        this.pondRings.splice(i, 1);
        continue;
      }
      const a = ring.alpha * (1 - p);
      this.rippleGfx
        .ellipse(ring.x, ring.y, ring.radius, ring.radius * 0.54)
        .stroke({ color: ring.color, width: Math.max(1, 2.5 * (1 - p)), alpha: a });
    }

    // 4. Custom GLSL Water-Ripple Shockwave
    if (this.rippleFilter) {
      if (this.shockTime >= 0) {
        this.shockTime += dt;
        const dur = 0.85;
        if (this.shockTime >= dur) {
          this.shockTime = -1;
          this.rippleFilter.setState(0.5, 0.5, 0, 0, 0.16, this.width / Math.max(1, this.height));
        } else {
          const p = this.shockTime / dur;
          const radius = p * 1.18;
          const strength = (1 - p) * (1 - p) * 0.048;
          this.rippleFilter.setState(
            0.5,
            0.5,
            radius,
            strength,
            0.18,
            this.width / Math.max(1, this.height),
          );
        }
      }
    }

    // 5. Ambient floating lotus petals
    this.ambientTimer += dt;
    const petalRate = this.isFreeSpins ? 0.14 : 0.28;
    if (this.ambientTimer >= petalRate && this.particles) {
      this.ambientTimer = 0;
      this.particles.spawnAmbientPetal(this.width, this.height, this.isFreeSpins);
    }

    this.particles?.update(dt);
  }

  public destroy(): void {
    this.destroyed = true;
    this.resizeObs?.disconnect();
    this.particles?.destroy();
    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
  }
}
