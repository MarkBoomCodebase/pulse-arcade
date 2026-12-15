import { Container, Sprite, Texture } from 'pixi.js';
import {
  KOI_COLORS,
  createKoiCoinTexture,
  createKoiGlowTexture,
  createLotusPetalTexture,
} from './KoiShaders';

interface KoiParticle {
  sprite: Sprite;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  life: number;
  maxLife: number;
  baseScale: number;
  rotSpeed: number;
  spinCoin: boolean;
  swayPhase: number;
}

export class KoiParticleEmitter {
  public readonly container = new Container();
  private readonly particles: KoiParticle[] = [];
  private readonly glowCyan: Texture;
  private readonly glowGold: Texture;
  private readonly glowSakura: Texture;
  private readonly petalGold: Texture;
  private readonly petalSakura: Texture;
  private readonly coinTex: Texture;
  private elapsed = 0;

  constructor() {
    this.glowCyan = createKoiGlowTexture(KOI_COLORS.koiCyan, 64);
    this.glowGold = createKoiGlowTexture(KOI_COLORS.imperialGold, 64);
    this.glowSakura = createKoiGlowTexture(KOI_COLORS.sakuraPink, 64);
    this.petalGold = createLotusPetalTexture(KOI_COLORS.imperialGold, 48);
    this.petalSakura = createLotusPetalTexture(KOI_COLORS.sakuraPink, 48);
    this.coinTex = createKoiCoinTexture(56);
  }

  private spawn(opts: {
    tex: Texture;
    x: number;
    y: number;
    vx: number;
    vy: number;
    gravity: number;
    drag: number;
    life: number;
    scale: number;
    rotSpeed: number;
    additive?: boolean;
    spinCoin?: boolean;
  }): void {
    if (this.particles.length >= 260) {
      const oldest = this.particles.shift();
      if (oldest) {
        this.container.removeChild(oldest.sprite);
        oldest.sprite.destroy();
      }
    }
    const sprite = new Sprite(opts.tex);
    sprite.anchor.set(0.5);
    sprite.x = opts.x;
    sprite.y = opts.y;
    sprite.scale.set(opts.scale);
    if (opts.additive) sprite.blendMode = 'add';
    this.container.addChild(sprite);

    this.particles.push({
      sprite,
      vx: opts.vx,
      vy: opts.vy,
      gravity: opts.gravity,
      drag: opts.drag,
      life: opts.life,
      maxLife: opts.life,
      baseScale: opts.scale,
      rotSpeed: opts.rotSpeed,
      spinCoin: Boolean(opts.spinCoin),
      swayPhase: Math.random() * Math.PI * 2,
    });
  }

  public spawnAmbientPetal(width: number, height: number, isFreeSpins: boolean): void {
    const isGold = isFreeSpins ? Math.random() < 0.6 : Math.random() < 0.4;
    this.spawn({
      tex: isGold ? this.petalGold : Math.random() < 0.5 ? this.petalSakura : this.glowCyan,
      x: Math.random() * width,
      y: height + 10,
      vx: (Math.random() - 0.5) * 24,
      vy: -(22 + Math.random() * 34),
      gravity: -4,
      drag: 0.995,
      life: 2.2 + Math.random() * 1.4,
      scale: isGold ? 0.24 + Math.random() * 0.2 : 0.16 + Math.random() * 0.16,
      rotSpeed: (Math.random() - 0.5) * 2.4,
      additive: true,
    });
  }

  public burstGoldMorph(x: number, y: number, count = 26): void {
    // Inner glowing lotus spiral + outer golden water-droplet halo
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const isOuter = i % 2 === 0;
      const spd = isOuter ? 105 + Math.random() * 145 : 48 + Math.random() * 82;
      this.spawn({
        tex: i % 4 === 0 ? this.petalSakura : i % 3 === 0 ? this.glowCyan : i % 2 === 0 ? this.petalGold : this.glowGold,
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (isOuter ? 28 : 14),
        gravity: isOuter ? 120 : 55,
        drag: 0.952,
        life: 0.62 + Math.random() * 0.42,
        scale: (isOuter ? 0.3 : 0.24) + Math.random() * 0.24,
        rotSpeed: (Math.random() - 0.5) * 7.5,
        additive: true,
      });
    }
  }

  public burstCellPop(x: number, y: number, count = 12): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 110;
      this.spawn({
        tex: i % 2 === 0 ? this.glowCyan : this.glowSakura,
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 15,
        gravity: 90,
        drag: 0.94,
        life: 0.42 + Math.random() * 0.28,
        scale: 0.22 + Math.random() * 0.22,
        rotSpeed: (Math.random() - 0.5) * 5,
        additive: true,
      });
    }
  }

  public spawnCoinFountain(cx: number, cy: number, count = 26): void {
    // Bioluminescent koi water-spray & sakura mist backing the coin fountain
    for (let j = 0; j < 18; j++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const spd = 120 + Math.random() * 185;
      this.spawn({
        tex: j % 3 === 0 ? this.petalSakura : j % 2 === 0 ? this.glowCyan : this.petalGold,
        x: cx + (Math.random() - 0.5) * 56,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        gravity: 190,
        drag: 0.97,
        life: 0.85 + Math.random() * 0.45,
        scale: 0.28 + Math.random() * 0.24,
        rotSpeed: (Math.random() - 0.5) * 7,
        additive: true,
      });
    }
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
      const spd = 160 + Math.random() * 210;
      this.spawn({
        tex: this.coinTex,
        x: cx + (Math.random() - 0.5) * 44,
        y: cy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        gravity: 440,
        drag: 0.992,
        life: 1.05 + Math.random() * 0.55,
        scale: 0.32 + Math.random() * 0.24,
        rotSpeed: (Math.random() - 0.5) * 8,
        spinCoin: true,
      });
    }
  }

  public spawnLanternFirework(x: number, y: number, count = 28): void {
    const palette = [this.glowGold, this.glowCyan, this.glowSakura, this.petalGold];
    const texA = palette[Math.floor(Math.random() * palette.length)];
    const texB = palette[Math.floor(Math.random() * palette.length)];
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
      const spd = 80 + Math.random() * 165;
      this.spawn({
        tex: i % 2 === 0 ? texA : texB,
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 130,
        drag: 0.96,
        life: 0.65 + Math.random() * 0.45,
        scale: 0.26 + Math.random() * 0.28,
        rotSpeed: (Math.random() - 0.5) * 5,
        additive: true,
      });
    }
  }

  public update(dt: number): void {
    this.elapsed += dt;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.container.removeChild(p.sprite);
        p.sprite.destroy();
        this.particles.splice(i, 1);
        continue;
      }
      const ratio = p.life / p.maxLife;
      p.vy += p.gravity * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      p.sprite.x += p.vx * dt + Math.sin(this.elapsed * 3.2 + p.swayPhase) * 8 * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.rotation += p.rotSpeed * dt;
      p.sprite.alpha = Math.min(1, ratio * 1.6);

      if (p.spinCoin) {
        const flip = Math.cos(this.elapsed * 14 + p.swayPhase);
        p.sprite.scale.set(p.baseScale * (0.25 + 0.75 * Math.abs(flip)), p.baseScale);
      } else {
        const s = p.baseScale * (0.45 + 0.55 * ratio);
        p.sprite.scale.set(s);
      }
    }
  }

  public destroy(): void {
    for (const p of this.particles) {
      p.sprite.destroy();
    }
    this.particles.length = 0;
    this.glowCyan.destroy(true);
    this.glowGold.destroy(true);
    this.glowSakura.destroy(true);
    this.petalGold.destroy(true);
    this.petalSakura.destroy(true);
    this.coinTex.destroy(true);
    this.container.destroy({ children: true });
  }
}
