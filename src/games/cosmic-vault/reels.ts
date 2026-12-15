import {
  Application,
  Assets,
  BlurFilter,
  Container,
  Filter,
  GlProgram,
  Graphics,
  Rectangle,
  Sprite,
  Texture,
  UniformGroup,
} from 'pixi.js';
import type { Hit } from './engine';

const vertex = `
in vec2 aPosition;
out vec2 vUv;
out vec2 vNormUv;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
void main(){
 vec2 p = aPosition*uOutputFrame.zw+uOutputFrame.xy;
 gl_Position=vec4(p*vec2(2./uOutputTexture.x,2.*uOutputTexture.z/uOutputTexture.y)+vec2(-1.,-uOutputTexture.z),0.,1.);
 vNormUv=aPosition;
 vUv=aPosition*uOutputFrame.zw*uInputSize.zw;
}`;
const fragment = `
in vec2 vUv;
in vec2 vNormUv;
uniform sampler2D uTexture;
uniform float uWave;
uniform float uScan;
out vec4 finalColor;
void main(){
 vec2 ray=(vNormUv-0.5)*vec2(1.667,1.);
 float d=length(ray);
 float ring=exp(-pow(abs(d-uWave)*13.,2.))*(1.-smoothstep(.55,1.08,uWave));
 vec2 offset=ray*ring*.065;
 vec4 c=texture(uTexture,vUv-offset);
 c.r=mix(c.r,texture(uTexture,vUv-offset*1.35).r,ring);
 float sheen=pow(max(0.,1.-abs(vNormUv.x+vNormUv.y*.34-uScan)*12.),2.);
 finalColor=vec4(c.rgb*(1.+sheen*.55)+vec3(.65,.82,1.)*ring*.38,c.a);
}`;
const center = (i: number) => [100 + (i % 5) * 200, 100 + Math.floor(i / 5) * 200];
export const opening = [0, 3, 6, 4, 1, 7, 5, 8, 2, 7, 1, 6, 0, 3, 5];

export async function createReels(host: HTMLDivElement, reduced: () => boolean) {
  const sheet = await Assets.load<Texture>('/assets/cosmic-vault/gems.webp');
  const app = new Application();
  await app.init({
    width: 1000,
    height: 600,
    preference: 'webgl',
    backgroundAlpha: 0,
    antialias: true,
    autoStart: false,
  });
  host.replaceChildren(app.canvas);
  const atlas = Array.from(
    { length: 9 },
    (_, i) =>
      new Texture({
        source: sheet.source,
        frame: new Rectangle(
          Math.round(((i % 3) * sheet.width) / 3) + 1,
          Math.round((Math.floor(i / 3) * sheet.height) / 3) + 1,
          Math.floor(sheet.width / 3) - 2,
          Math.floor(sheet.height / 3) - 2,
        ),
      }),
  );
  const uniforms = new UniformGroup({
    uWave: { value: 2, type: 'f32' },
    uScan: { value: 2, type: 'f32' },
  });
  const filter = new Filter({
    glProgram: GlProgram.from({ vertex, fragment, name: 'orbital-prism' }),
    resources: { prism: uniforms },
  });
  const plate = new Container();
  app.stage.addChild(plate);
  plate.filterArea = new Rectangle(0, 0, 1000, 600);
  plate.filters = [filter];
  const base = plate.addChild(new Graphics());
  const columns = Array.from({ length: 5 }, (_, i) => {
    const container = plate.addChild(new Container());
    container.x = i * 200;
    const blur = new BlurFilter({ strengthX: 0, strengthY: 0, quality: 1 });
    const slots = Array.from({ length: 4 }, () => {
      const s = container.addChild(new Sprite(atlas[0]));
      s.anchor.set(0.5);
      s.blendMode = 'screen';
      return s;
    });
    return { container, blur, slots };
  });
  const lasers = plate.addChild(new Graphics());
  const marks = plate.addChild(new Graphics());
  let board = opening,
    old = opening,
    locked: number[] = [],
    hits: Hit[] = [],
    start = -5000,
    speed = 0,
    tease = -1;
  let wave = -3000,
    lit = -1,
    spinning = false,
    stopped = false,
    teaseAt = 0;
  let scanning = 0,
    scanStart = 0,
    target = -1;
  const tick = () => {
    const now = performance.now(),
      t = now - start,
      calm = reduced();
    const active = spinning && tease >= 0 && t > teaseAt && t < speed;
    const flash = now - wave;
    const scan = calm || !scanning ? 1 : Math.min(1, (now - scanStart) / scanning);
    const free = board.flatMap((_, i) => (locked.includes(i) ? [] : [i]));
    const cursor =
      free.length && scan < 1
        ? free[
            (Math.max(0, free.indexOf(target)) + Math.ceil(2 * free.length * (1 - scan) ** 2)) %
              free.length
          ]
        : -1;
    const wins = new Set(hits.flatMap((h) => h.cells));
    uniforms.uniforms.uWave = calm ? 2 : flash / 600;
    uniforms.uniforms.uScan = calm ? 2 : (now % 4700) / 720 - 0.3;
    base.clear();
    lasers.clear();
    marks.clear();
    for (let col = 0; col < 5; col++) {
      const { container, slots, blur } = columns[col];
      const end = col === 4 ? speed : (tease >= 0 ? teaseAt : speed * 0.83) * (0.42 + col * 0.19);
      const moving = spinning && t < end && !calm;
      const focus = active && col === tease;
      const frac = Math.max(0, Math.min(1, t / Math.max(1, end)));
      const teaseTime = Math.max(0, (t - teaseAt) / Math.max(1, speed - teaseAt));
      // Feed the three actual gems into the strip before it stops.
      const brake = tease >= 0 && col === 4;
      const run = Math.max(4, Math.round((brake ? teaseAt : end) * 0.014));
      const total = run + (brake ? 5 : 0);
      const distance = focus
        ? run + 5 * (1 - (1 - teaseTime) ** 2)
        : (run * t) / Math.max(1, brake ? teaseAt : end);
      const offset = moving
        ? (distance % 1) * 200
        : calm
          ? 0
          : Math.sin(Math.min(1, Math.max(0, t - end) / 130) * Math.PI) * 11;
      const blurOn = moving && !focus;
      if (blurOn && !container.filters?.length) container.filters = [blur];
      if (!blurOn && container.filters?.length) container.filters = null;
      blur.strengthY = blurOn ? Math.min(18, frac * 90) : 0;
      for (let row = 0; row < 4; row++) {
        const i = col + 5 * row;
        const s = slots[row],
          win = wins.has(i),
          lock = locked.includes(i);
        const dim = (active && !focus) || (wins.size > 0 && !win) || (locked.length > 0 && !lock);
        s.visible = row < 3 || moving;
        if (!s.visible) continue;
        const from = (row === 3 ? -1 : row) - Math.floor(distance);
        const to = from + total;
        const feed =
          from >= 0
            ? old[col + from * 5]
            : to < 3
              ? board[col + Math.max(0, to) * 5]
              : (2 * col - from) % 9;
        const id = moving ? feed : board[i];
        s.texture = atlas[id];
        s.position.set(100, (row === 3 ? -100 : 100 + row * 200) + offset);
        s.alpha = cursor === i ? 0.95 : dim ? 0.27 : lock ? 0.66 : 1;
        const size = 170 + (id === 7 ? 13 : 0) + (win && !calm ? 16 * Math.sin(flash * 0.012) : 0);
        s.width = s.height = size;
        if (row === 3) continue;
        const x = col * 200,
          y = row * 200;
        const points = [
          x + 24,
          y + 5,
          x + 176,
          y + 5,
          x + 195,
          y + 24,
          x + 195,
          y + 176,
          x + 176,
          y + 195,
          x + 24,
          y + 195,
          x + 5,
          y + 176,
          x + 5,
          y + 24,
        ];
        const hot = focus || win || lock || cursor === i;
        if (lock && !calm) {
          const a = now * 0.004 + i;
          marks.circle(x + 100 + 87 * Math.cos(a), y + 100 + 87 * Math.sin(a), 5).fill(0xfff6ae);
        }
        if (cursor === i) marks.poly(points).stroke({ width: 9, color: 0x2affff });
        base
          .poly(points)
          .fill(hot ? (lock ? 0x341425 : 0x182456) : 0x080c22)
          .stroke({
            width: hot ? 5 : 2,
            color: hot ? (lock || win ? 0xffce58 : 0x50fbff) : 0x2c426e,
          });
        base
          .moveTo(x + 30, y + 7)
          .lineTo(x + 170, y + 7)
          .stroke({ width: 3, color: hot ? 0xfff9db : 0x446095, alpha: 0.7 });
        if (!moving && !dim && (id === 6 || id === 7)) {
          const a = calm ? 0 : now * 0.002 + i;
          for (let k = 0; k < 3; k++) {
            const angle = a + k * 2.094;
            marks
              .moveTo(x + 100 + 92 * Math.cos(angle), y + 100 + 92 * Math.sin(angle))
              .arc(x + 100, y + 100, 92, angle, angle + 1.05)
              .stroke({ width: 4, color: id === 7 ? 0x53faff : 0xffac3a });
          }
        }
        if (lit === i && flash < 550)
          marks
            .circle(x + 100, y + 100, 18 + flash * 0.22)
            .stroke({ color: 0xffdf89, width: 10, alpha: 1 - flash / 550 });
      }
      if (focus) {
        const y = calm ? 300 : (t * 1.4) % 598;
        marks.roundRect(col * 200 + 3, 3, 194, 594, 16).stroke({ width: 6, color: 0x5ffaff });
        marks
          .moveTo(col * 200, y)
          .lineTo(col * 200 + 200, y)
          .stroke({ width: 8, color: 0xd5ffff });
      }
    }
    hits.forEach(({ cells }, j) => {
      const color = j % 2 ? 0x00eaff : 0xff2394;
      const n = calm ? 1 : Math.min(1, flash / 320);
      for (const [width, alpha] of [
        [27, 0.17],
        [13, 0.75],
        [4, 1],
      ]) {
        lasers.moveTo(0, center(cells[0])[1]);
        for (let k = 0; k < cells.length; k++) {
          const [x, y] = center(cells[k]),
            [px, py] = center(cells[k - 1] ?? cells[0]);
          const p = Math.min(1, Math.max(0, n * cells.length - k));
          lasers.lineTo(px + (x - px) * p, py + (y - py) * p);
          if (p < 1) break;
        }
        lasers.stroke({ width, color: width === 4 ? 0xffffff : color, alpha });
      }
    });
    app.render();
  };
  tick();
  let frame = 0,
    last = 0;
  const loop = (now: number) => {
    if (stopped) return;
    if (
      now - last >
      (spinning || now < scanStart + scanning || now - wave < 900 ? 12 : reduced() ? 120 : 40)
    ) {
      tick();
      last = now;
    }
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);
  return {
    spin(next: number[], duration: number, suspense: number) {
      wave = -3000;
      old = board;
      board = next;
      start = performance.now();
      speed = duration;
      teaseAt = duration - suspense;
      tease = suspense ? 4 : -1;
      spinning = true;
      locked = [];
      hits = [];
      lit = -1;
    },
    land() {
      spinning = false;
      start = -5000;
      tick();
    },
    strike(wins: Hit[]) {
      hits = wins;
      wave = performance.now();
    },
    scan(ms: number, cell = -1) {
      scanning = ms;
      scanStart = performance.now();
      target = cell;
    },
    lock(cells: number[], latest = -1) {
      scanning = 0;
      hits = [];
      locked = cells;
      board = board.map((id, i) => (cells.includes(i) ? 6 : id));
      lit = latest;
      if (latest >= 0 || cells.length === 6) wave = performance.now();
    },
    clear() {
      board = opening;
      hits = [];
      locked = [];
      lit = -1;
      wave = -3000;
      tick();
    },
    destroy() {
      stopped = true;
      cancelAnimationFrame(frame);
      for (const col of columns) col.blur.destroy();
      filter.destroy();
      app.destroy(true, { children: true });
      atlas.forEach((tex) => tex.destroy(false));
    },
  };
}
export type Reels = Awaited<ReturnType<typeof createReels>>;
