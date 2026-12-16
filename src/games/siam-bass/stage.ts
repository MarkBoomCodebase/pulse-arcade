import { Application, Assets, Container, MeshPlane, Sprite, Texture } from 'pixi.js';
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
const grid = 33;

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
  // Ease into the downbeat. The heavy shoulders follow the head, then wing
  // tips and ponytail settle, instead of snapping the whole pose on a kick.
  let head = 0,
    shoulders = 0,
    tips = 0;
  return {
    mesh,
    pose(time: number, beat: number, lift: number, dt: number) {
      head += (beat - head) * (1 - Math.exp(-dt * (slot === 2 ? 13 : 24)));
      shoulders += (head - shoulders) * (1 - Math.exp(-dt * 13));
      tips += (shoulders - tips) * (1 - Math.exp(-dt * 10));
      if (time === 0) head = shoulders = tips = 0;
      const cycle = time * (slot === 0 ? 1.8 : 2.5) + slot * 2;
      const sway = Math.sin(cycle) * (slot === 0 ? 21 : slot === 1 ? 10 : 5);
      const breath = Math.sin(cycle * 0.78) * 7 + shoulders * 5;
      const nod = head * (slot === 1 ? 17 : 8) + breath * 0.65;
      const blink = Math.max(0, 1 - Math.abs(((time + slot) % (3.8 + slot * 0.24)) - 0.11) / 0.11);
      const fan = Math.sin(cycle * 1.35) * 16 + tips * 30 + lift * 29;
      let hair = 0;
      for (let p = 0; p < grid * grid; p++) {
        const w = p * 5,
          a = p * 2;
        const side = rest[a] / 256 - 1;
        // All vertices in one mesh row share hair phase.
        if (slot === 1 && p % grid === 0) hair = Math.sin(cycle * 1.8 + rest[a + 1] * 0.012) * 38;
        vertices[a] =
          rest[a] +
          sway * weights[w] +
          side * (breath * weights[w + 2] + fan * weights[w + 3]) +
          hair * weights[w + 4];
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

const clamp = (x: number) => Math.max(0, Math.min(1, x));
function ease(x: number) {
  const p = clamp(x);
  return p * p * (3 - 2 * p);
}

// Cache two optical falloff profiles. The beam has a narrow core plus wider haze
// that scatters as it travels from the rig. Both are tinted in the sprite batch.
function lightProfile(beam: boolean) {
  const image = document.createElement('canvas');
  const size = (image.width = image.height = 128);
  const ctx = image.getContext('2d')!;
  const pixels = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const distance = 1 - y / (size - 1);
    for (let x = 0; x < size; x++) {
      const dx = (2 * x) / (size - 1) - 1;
      const radius = dx ** 2 + (2 * distance - 1) ** 2;
      const falloff = beam
        ? (Math.exp(-580 * dx ** 2) + 0.45 * Math.exp(-5 * (dx / (distance + 0.08)) ** 2)) *
          (1 - distance ** 2)
        : Math.exp(-5 * radius);
      const offset = (y * size + x) * 4;
      pixels.data[offset] = pixels.data[offset + 1] = pixels.data[offset + 2] = 255;
      pixels.data[offset + 3] = 255 * falloff;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return Texture.from(image, true);
}

function light(group: Container, texture: Texture, tint: number) {
  const sprite = group.addChild(new Sprite(texture));
  sprite.tint = tint;
  sprite.blendMode = 'add';
  sprite.anchor.set(0.5);
  return sprite;
}

function illuminate(sprite: Sprite, x: number, y: number, w: number, h: number, strength: number) {
  sprite.visible = strength > 0.003;
  if (!sprite.visible) return;
  sprite.position.set(x, y);
  sprite.scale.set(w / 128, h / 128);
  sprite.alpha = clamp(strength);
}

export class GrandSiamStage {
  private app?: Application;
  private observer?: ResizeObserver;
  private gone = false;
  private preference = matchMedia('(prefers-reduced-motion: reduce)');
  private changed = true;
  private disposeLights?: () => void;
  private wave = 2;
  private impacts = [1, 1, 1];
  private targets = [1, 1, 1];
  private active: RocketId[] = [];
  showTime = -1;

  constructor(
    private host: HTMLElement,
    private sound: FestivalSound,
  ) {}

  sync(forms: Forms, active: RocketId[] = []) {
    this.changed = true;
    this.active = active;
    this.targets = ROCKET_IDS.map((id) => (active.includes(id) ? 3 : forms[id].stage));
  }
  impact(id: RocketId, stage: number) {
    this.changed = true;
    const i = ROCKET_IDS.indexOf(id);
    this.targets[i] = stage;
    this.impacts[i] = 0;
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
    const lights = new Container(),
      actors = new Container(),
      apron = new Container();
    app.stage.addChild(lights, actors, apron);
    // The Empress is on the centre riser, in front of both wings.
    for (const i of [0, 2, 1]) {
      for (let f = 0; f < 3; f++) {
        const mesh = cast[i * 3 + f].mesh;
        mesh.alpha = 0;
        actors.addChild(mesh);
      }
    }
    const shock = createSafeShockwaveFilter();
    if (shock) app.stage.filters = [shock];
    const spot = lightProfile(false),
      cone = lightProfile(true);
    this.disposeLights = () => {
      spot.destroy(true);
      cone.destroy(true);
      shock?.destroy();
    };
    const rigs = colors.map((color) => ({
      fill: light(lights, spot, color),
      crown: light(lights, spot, 0xffcb74),
      wash: light(apron, spot, color),
      flash: light(apron, spot, 0xffdf8d),
      beams: Array.from({ length: 7 }, (_, j) => {
        const beam = light(lights, cone, j === 3 ? 0xffeaca : color);
        beam.anchor.y = 1;
        return beam;
      }),
      // Two shells of different velocities produce separate trails on the way down.
      burst: Array.from({ length: 28 }, (_, j) => {
        const angle = (j * Math.PI) / 14,
          speed = j % 2 ? 1 : 0.72;
        const trail = light(lights, spot, j % 2 ? 0xffdc87 : color);
        trail.rotation = angle;
        return { trail, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed };
      }),
    }));
    const embers = Array.from({ length: 48 }, (_, i) => ({
      mote: light(lights, spot, i % 3 ? 0xffcf78 : 0xfff4d3),
      x: Math.random(),
      y: Math.random(),
      depth: Math.random(),
    }));
    let width = 0,
      height = 0;
    const resize = () => {
      this.changed = true;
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
    app.ticker.add((clock) => {
      const motion = !this.preference.matches;
      // Render a fixed pose on preference change, resize or a real form update.
      if (!motion && !this.changed) return;
      this.changed = motion;
      const dt = Math.min(0.08, clock.deltaMS * 0.001);
      t = motion ? t + dt : 0;
      const beat = motion ? this.sound.beat() : 0;
      const show = motion ? this.showTime : -1;
      const onStage = show >= 0,
        blackout = onStage && show < 4;
      const tension = blackout ? ease((show - 1.65) / 2.1) : 0;
      const w = width,
        h = height;
      const span = onStage ? Math.min(w, h * 2.12) : w;
      this.wave += dt;
      const flash = motion ? clamp(1 - this.wave * 2.8) : 0;
      if (shock) shock.setState(0.5, 0.55, this.wave * 2.2, flash * 0.032, 0.095, w / h);

      for (let i = 0; i < 3; i++) {
        const rig = rigs[i],
          side = i - 1;
        // Spread the cast as the Empress opens her wings to keep all faces readable.
        const x = w / 2 + span * side * (onStage ? 0.354 : this.targets[1] === 3 ? 0.348 : 1 / 3);
        const dim = this.active.length > 0 && !this.active.includes(ROCKET_IDS[i]);
        const entrance = i === 0 ? 0.2 : i === 2 ? 0.94 : 1.68;
        const reveal = blackout ? ease((show - entrance) / 0.35) : 1;
        const tier = this.targets[i];
        const power = (dim ? 0.34 : 1) * (0.18 + 0.82 * reveal);
        const age = (this.impacts[i] += dt);
        // Analytic damped response keeps the recoil stable even on a long mobile frame.
        const recoil = motion && age < 1 ? Math.exp(-6.8 * age) * Math.sin(age * 19) : 0;
        const charge = motion ? clamp(1 - age * 1.9) : 0;
        const strength = power * (0.45 + 0.22 * beat + 0.6 * flash + 0.45 * charge);
        const size =
          Math.min(span * (onStage ? (i === 1 ? 0.452 : 0.49) : 0.45), h * 0.92) *
          (0.84 + tier * 0.052 + (i === 1 ? 0.048 : 0)) *
          (onStage ? 0.85 + 0.15 * reveal : 1);
        const base = h * (onStage ? 0.94 : 1) + (1 - reveal) * size * 0.09;
        const spread = (1 - tension * 0.84) * (0.17 + 0.05 * Math.sin(t * 1.25) + flash * 0.17);
        for (let j = 0; j < rig.beams.length; j++) {
          const beam = rig.beams[j];
          const a = (j - 3) * spread - side * 0.22 + Math.sin(t * 1.3 + i * 2) * (0.35 - tension * 0.28);
          const length = (base + h * 0.28) / Math.cos(a * 0.6);
          beam.rotation = a;
          illuminate(
            beam,
            x,
            base,
            Math.max(22, size * (j % 2 ? 0.34 : 0.18)),
            length,
            strength * (j === 3 ? 0.45 : 1),
          );
        }
        illuminate(rig.fill, x, base - size * 0.59, size * 1.5, size * 1.23, strength * 0.94);
        illuminate(rig.crown, x, base - size * 0.67, size, size, strength * 0.71);
        const phase = (t + i * 1.29) % 3.9;
        const progress = onStage ? show - 4 - Math.abs(side) * 0.23 : phase;
        const burst = motion && progress >= 0 && progress < 1.18;
        const p = clamp(progress / 1.18);
        const r = Math.min(w, h) * (onStage ? 0.29 : 0.18) * (1 - (1 - p) ** 3);
        for (const spark of rig.burst) {
          spark.trail.visible = burst;
          if (burst)
            illuminate(
              spark.trail,
              x + spark.dx * r,
              h * (0.16 + 0.15 * p * p) + spark.dy * r,
              6 + (1 - p) * r * 0.7,
              3.6,
              1 - p * p,
            );
        }

        for (let f = 0; f < 3; f++) {
          const actor = cast[3 * i + f],
            m = actor.mesh;
          const goal = f + 1 === tier ? (dim ? 0.49 : 1) : 0;
          m.alpha += (goal - m.alpha) * (motion ? 1 - Math.exp(-dt * 16) : 1);
          m.visible = m.alpha > 0.009;
          if (!m.visible) continue;
          m.position.set(x, base - size * (0.11 * recoil + flash * 0.032));
          m.scale.set(
            (size / 512) * (1 + recoil * 0.08 + flash * 0.04),
            (size / 512) * (1 + recoil * 0.18 + flash * 0.04),
          );
          m.rotation = motion ? Math.sin(t * 2.1 + i * 2) * 0.018 + side * recoil * 0.076 : 0;
          m.tint = blackout
            ? (Math.round(41 + 186 * reveal) << 16) |
              (Math.round(28 + 188 * reveal) << 8) |
              Math.round(72 + 177 * reveal)
            : 0xffffff;
          actor.pose(t, beat, (onStage ? reveal : 0) + charge, dt);
        }
        // Raking light stays below the faces, even during the impact flash.
        illuminate(rig.wash, x, base, size * 1.24, size * 0.63, strength * 0.94);
        illuminate(
          rig.flash,
          x,
          base - size * 0.082,
          size * (0.8 + charge),
          4 + size * (0.1 + charge * 0.17),
          power * (0.28 + beat * 0.35 + flash + charge),
        );
      }
      for (const { mote, x, y, depth } of embers) {
        const a = (y + t * (0.12 + depth * 0.17)) % 1;
        const d = 2.6 + depth * 4;
        illuminate(
          mote,
          x * w + Math.sin(t * 2 + y * 7) * 8,
          h * (1 - a),
          d,
          d * (1.3 + tension * 3),
          Math.sin(a * Math.PI) * (0.7 + 0.3 * beat),
        );
      }
    });
  }
  destroy() {
    this.gone = true;
    this.observer?.disconnect();
    this.app?.destroy(true, { children: true });
    this.disposeLights?.();
  }
}
