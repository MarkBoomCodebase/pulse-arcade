import { Application, Assets, Container, Graphics, MeshPlane, Texture } from 'pixi.js';
import { createSafeShockwaveFilter } from '../dragon-bass/pixi/DragonShaders';
import {
  ROCKET_IDS,
  type RocketId,
  type RocketVisualState,
  type RocketSymbolId,
} from '../triple-rocket/math';
import type { FestivalSound } from './sound';

export const art = (key: string) => '/assets/siam-bass/' + key + '.png';
export const records: Record<RocketSymbolId, string> = {
  ROCKET_PURPLE: art('purple'),
  ROCKET_RED: art('red'),
  ROCKET_GREEN: art('green'),
  WILD: art('wild'),
  WHEEL: art('wheel'),
  DRUM: art('drum'),
  FROG: art('elephant'),
  FAN: art('phones'),
  ENVELOPE: art('speaker'),
  A: art('A'),
  K: art('K'),
  Q: art('Q'),
  J: art('J'),
};

type Forms = Record<RocketId, RocketVisualState>;
const colors = [0xcd70ff, 0xff2269, 0x13ffc2];
const eyes = [
  [
    [0.58, 0.38, 0.58],
    [0.58, 0.37, 0.58],
    [0.58, 0.39, 0.58],
  ],
  [
    [0.51, 0.38, 0.61],
    [0.5, 0.37, 0.6],
    [0.465, 0.43, 0.55],
  ],
  [
    [0.45, 0.43, 0.55],
    [0.45, 0.41, 0.55],
    [0.45, 0.45, 0.55],
  ],
];
const grid = 41;

function makePerformer(texture: Texture, slot: number, form: number) {
  const mesh = new MeshPlane({ texture, verticesX: grid, verticesY: grid });
  mesh.pivot.set(256, 512);
  const buffer = mesh.geometry.getAttribute('aPosition').buffer;
  const vertices = buffer.data as Float32Array;
  const rest = vertices.slice();
  const [left, ey, right] = eyes[slot][form];
  // Precompute skin weights for head, eyelids, hair, shoulders and outer wing/arm joints.
  const weights = new Float32Array(grid * grid * 5);
  for (let p = 0; p < grid * grid; p++) {
    const x = rest[p * 2] / 512,
      y = rest[p * 2 + 1] / 512;
    const edge = Math.abs(x - 0.5);
    const face = Math.exp(-18 * ((x - (left + right) / 2) ** 2 + (y - ey) ** 2));
    weights.set(
      [
        face,
        Math.exp(-((y - ey) ** 2 * 800 + Math.min((x - left) ** 2, (x - right) ** 2) * 430)),
        Math.exp(-((y - 0.7) ** 2 * 28 + edge ** 2 * 5)),
        Math.max(0, (edge - 0.19) * 3.2) * (1 - y),
        slot === 1 && x < 0.4 ? Math.sin(Math.PI * y) * (0.4 - x) : 0,
      ],
      p * 5,
    );
  }
  return {
    mesh,
    pose(time: number, beat: number, lift: number) {
      const cycle = time * (slot === 0 ? 1.8 : 2.5) + slot * 2;
      const sway = Math.sin(cycle) * (slot === 0 ? 21 : slot === 1 ? 10 : 5);
      const breath = Math.sin(cycle * 0.78) * 7;
      const nod = beat * (slot === 1 ? 12 : 6) + breath * 0.65;
      const blink = Math.max(0, 1 - Math.abs(((time + slot) % (3.8 + slot * 0.24)) - 0.11) / 0.11);
      const fan = Math.sin(cycle * 1.35) * 16 + beat * 20 + lift * 29;
      for (let p = 0; p < grid * grid; p++) {
        const w = p * 5,
          a = p * 2;
        const side = rest[a] / 256 - 1;
        vertices[a] =
          rest[a] +
          sway * weights[w] +
          side * (breath * weights[w + 2] + fan * weights[w + 3]) +
          Math.sin(cycle * 1.8 + rest[a + 1] * 0.012) * weights[w + 4] * 38;
        vertices[a + 1] =
          rest[a + 1] +
          nod * weights[w] -
          breath * weights[w + 2] -
          fan * weights[w + 3] -
          (rest[a + 1] - ey * 512) * blink * weights[w + 1] * 0.96;
      }
      buffer.update();
    },
  };
}

export class GrandSiamStage {
  private app?: Application;
  private observer?: ResizeObserver;
  private gone = false;
  private motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  private wave = 2;
  private strikes = [0, 0, 0];
  private bounce = [0, 0, 0];
  private targets = [1, 1, 1];
  private active: RocketId[] = [];
  showTime = -1;

  constructor(
    private host: HTMLElement,
    private sound: FestivalSound,
  ) {}

  sync(forms: Forms, active: RocketId[] = []) {
    this.active = active;
    this.targets = ROCKET_IDS.map((id) => (active.includes(id) ? 3 : forms[id].stage));
  }
  impact(id: RocketId, stage: number) {
    const i = ROCKET_IDS.indexOf(id);
    this.targets[i] = stage;
    this.strikes[i] = 3;
    this.sound.charge(i);
  }
  shock() {
    this.wave = 0;
  }

  async mount() {
    const app = new Application();
    await app.init({
      backgroundAlpha: 0,
      preference: 'webgl',
      resolution: Math.min(devicePixelRatio, 2),
      autoDensity: true,
      antialias: true,
    });
    if (this.gone) {
      app.destroy(true);
      return;
    }
    this.app = app;
    const tex = await Promise.all(
      ROCKET_IDS.flatMap((id) => [1, 2, 3].map((form) => Assets.load<Texture>(art(id + '-' + form)))),
    );
    if (this.gone) return;
    const cast = tex.map((t, j) => makePerformer(t, Math.floor(j / 3), j % 3));
    const lights = new Graphics(),
      crowd = new Graphics(),
      actors = new Container();
    const led = new Graphics();
    app.stage.addChild(lights, led, actors, crowd);
    for (const { mesh } of cast) {
      mesh.alpha = 0;
      actors.addChild(mesh);
    }
    const shock = createSafeShockwaveFilter();
    if (shock) app.stage.filters = [shock];
    let width = 0,
      height = 0;
    const resize = () => {
      width = Math.max(1, this.host.clientWidth);
      height = Math.max(1, this.host.clientHeight);
      app.renderer.resize(width, height);
      app.stage.filterArea = app.screen;
    };
    this.host.appendChild(app.canvas);
    resize();
    this.observer = new ResizeObserver(resize);
    this.observer.observe(this.host);
    let t = 0;
    const fans = Array.from({ length: 70 }, (_, i) => ({
      x: (i + 0.5) / 70,
      h: Math.random(),
      phase: Math.random() * 5,
    }));
    const sparks = Array.from({ length: 45 }, () => [Math.random(), Math.random(), Math.random()]);
    app.ticker.add((clock) => {
      const dt = Math.min(0.04, clock.deltaMS * 0.001);
      if (this.motion) t += dt;
      const beat = this.motion ? this.sound.beat() : 0;
      const show = this.showTime;
      const blackout = show >= 0 && show < 4;
      const live = show >= 4;
      const w = width,
        h = height;
      this.wave += dt;
      if (shock && this.motion)
        shock.setState(
          0.5,
          0.55,
          this.wave * 2.2,
          Math.max(0, 0.038 * (1 - this.wave * 1.8)),
          0.095,
          w / h,
        );
      lights.clear();
      crowd.clear();
      led.clear();
      for (let i = 0; i < 3; i++) {
        const x = (w * (i + 0.5)) / 3;
        // Small distant shells stay behind the performers, leaving the foreground to wins.
        const progress = (t + i * 1.29) % 3.9;
        if (this.motion && !blackout && progress < 1.2) {
          const age = progress / 1.2;
          const radius = Math.min(w, h) * 0.18 * (1 - (1 - age) ** 3);
          for (let p = 0; p < 24; p++) {
            const a = (p * Math.PI) / 12;
            const dx = Math.cos(a) * radius,
              dy = Math.sin(a) * radius;
            const y = h * (0.19 + 0.12 * age * age);
            lights
              .moveTo(x + dx * 0.8, y + dy * 0.8)
              .lineTo(x + dx, y + dy)
              .stroke({ width: 1.4, color: p % 2 ? 0xffe291 : colors[i], alpha: 1 - age });
          }
        }
        const dim = this.active.length && !this.active.includes(ROCKET_IDS[i]);
        const tier = blackout && show < 2 + Math.abs(i - 1) * 0.28 ? 2 : this.targets[i];
        const color = colors[i];
        const size = Math.min(w * 0.425, h * 0.937) * (0.87 + 0.044 * tier + (i === 1 ? 0.04 : 0));
        const base = h * 0.98;
        this.strikes[i] += (-180 * this.bounce[i] - 12 * this.strikes[i]) * dt;
        this.bounce[i] += this.strikes[i] * dt;
        const hit = this.motion ? this.bounce[i] : 0;
        for (let b = -2; b <= 2; b++) {
          const tip = x + w * (Math.sin(t * 1.4 + i) * 0.26 + b * 0.09);
          const strength = (blackout ? 0.03 : 0.24) + beat * 0.25;
          lights
            .moveTo(x, h * 0.92)
            .lineTo(tip, -1)
            .stroke({ color, width: 1.35, alpha: strength });
          lights
            .moveTo(x, h * 0.92)
            .lineTo(tip, -1)
            .lineTo(tip + w * 0.065, -1)
            .fill({ color, alpha: strength * 0.26 });
        }
        for (let j = -9; j <= 9; j++) {
          const high = h * (0.06 + beat * 0.14 + 0.22 * (0.5 + 0.5 * Math.sin(t * 4 + j * 1.2 + i)));
          led
            .rect(x + (j * w) / 58, base - high, w / 86, high)
            .fill({ color, alpha: blackout ? 0.015 : 0.39 });
        }
        for (let f = 0; f < 3; f++) {
          const actor = cast[3 * i + f],
            m = actor.mesh;
          const goal = f + 1 === tier ? (dim ? 0.44 : 1) : 0;
          m.alpha += (goal - m.alpha) * Math.min(1, dt * 12);
          m.visible = m.alpha > 0.009;
          if (!m.visible) continue;
          m.position.set(x, base - Math.max(0, hit) * size * 0.26);
          m.scale.set((size / 512) * (1 + hit * 0.22), (size / 512) * (1 + hit * 0.6 + beat * 0.012));
          m.rotation = Math.sin(t * 2.1 + i * 2) * 0.02 + (i - 1) * hit * 0.16;
          m.tint = blackout ? (show < 1.8 ? 0x312341 : 0xa198bc) : 0xffffff;
          actor.pose(t, beat, live ? 1 : blackout ? Math.max(0, show - 2) * 0.5 : 0);
          if (blackout && goal) {
            const [l, yy, r] = eyes[i][f];
            for (const xx of [l, r]) {
              const vertex = (Math.round(yy * 40) * grid + Math.round(xx * 40)) * 2;
              const v = m.geometry.getAttribute('aPosition').buffer.data;
              const pt = m.toGlobal({ x: v[vertex], y: v[vertex + 1] });
              crowd.ellipse(pt.x, pt.y, size * 0.023, size * 0.009).fill({ color, alpha: 0.96 });
            }
          }
        }
      }
      if (!blackout) {
        for (const [x, y, v] of sparks) {
          const a = (y + t * (0.1 + v * 0.17)) % 1;
          lights
            .circle(x * w + Math.sin(t * 2 + y * 7) * 8, h * (1 - a), 1 + v)
            .fill({ color: 0xffdc8a, alpha: Math.sin(a * Math.PI) });
        }
        for (const fan of fans) {
          const x = fan.x * w,
            y = h * (0.965 - 0.043 * fan.h) + Math.sin(t * 6 + fan.phase) * 2 - beat * 3;
          const lean = Math.sin(fan.phase + t * 4) * 6;
          crowd.circle(x, y + 7, w * 0.011).fill(0x100820);
          crowd
            .moveTo(x, y + 7)
            .lineTo(x + lean, y - 1)
            .stroke({ color: 0x140920, width: 3 });
          crowd
            .moveTo(x + lean, y - 1)
            .lineTo(x + lean * 1.5, y - 7)
            .stroke({ color: colors[Math.floor(fan.h * 3)], width: 1.8 });
        }
      }
    });
  }
  destroy() {
    this.gone = true;
    this.observer?.disconnect();
    this.app?.destroy(true, { children: true });
  }
}
