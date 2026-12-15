import { Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';

type Sheet = 'ready' | 'rush' | 'heart';
export type Action = 'idle' | 'escape' | 'cross' | 'knee' | 'sweep' | 'spin' | 'anticipate' | 'small' | 'big' | 'mega' | 'afterdark' | 'bonus';
type Cue = [time: number, frame: number];
const clips: Record<Action, Cue[]> = {
  idle: [[0, 0]],
  escape: [[0,1],[.6,0]],
  cross: [[0,1],[.3,2],[.8,4]],
  knee: [[0,4],[.25,3],[.8,1]],
  sweep: [[0,1],[.35,5],[.75,4]],
  spin: [
    [0, 0],
    [0.42, 1],
  ],
  anticipate: [
    [0, 1],
    [0.76, 4],
  ],
  small: [
    [0, 1],
    [0.09, 4],
    [0.2, 2],
    [0.55, 3],
    [0.82, 4],
    [0.95, 0],
  ],
  big: [
    [0, 4],
    [0.1, 2],
    [0.32, 3],
    [0.52, 2],
    [0.78, 3],
    [0.91, 4],
    [0.98, 0],
  ],
  mega: [
    [0, 8],
    [0.12, 9],
    [0.24, 10],
    [0.42, 11],
    [0.72, 10],
    [0.81, 11],
    [0.9, 9],
    [0.96, 8],
  ],
  afterdark: [
    [0, 4],
    [0.055, 5],
    [0.115, 7],
    [0.16, 6],
    [0.37, 7],
    [0.475, 6],
    [0.71, 7],
    [0.82, 5],
    [0.93, 4],
  ],
  bonus: [
    [0, 4],
    [0.075, 5],
    [0.18, 7],
    [0.34, 5],
    [0.45, 8],
    [0.52, 9],
    [0.61, 11],
    [0.77, 10],
    [0.88, 9],
    [0.95, 8],
  ],
};
// The pivot is between the eyes. Each drawing has its own trim and registration.
const frames: [Sheet, number, number, number, number, number, number][] = [
  ['ready', 0, 0, 533, 760, 342, 161],
  ['ready', 514, 0, 444, 760, 354, 171],
  ['ready', 0, 767, 525, 762, 348, 164],
  ['ready', 526, 767, 498, 762, 329, 164],
  ['rush', 0, 0, 514, 747, 339, 165],
  ['rush', 513, 0, 511, 747, 317, 161],
  ['rush', 0, 755, 516, 760, 332, 162],
  ['rush', 517, 766, 507, 749, 322, 160],
  ['heart', 0, 0, 512, 763, 336, 168],
  ['heart', 512, 0, 512, 763, 334, 178],
  ['heart', 0, 768, 512, 760, 334, 179],
  ['heart', 512, 768, 512, 760, 334, 170],
];

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};
function star(g: Graphics, x: number, y: number, r: number, color: number, a: number) {
  g.moveTo(x, y - r)
    .lineTo(x + r * 0.18, y - r * 0.18)
    .lineTo(x + r * 0.7, y)
    .lineTo(x + r * 0.18, y + r * 0.18)
    .lineTo(x, y + r)
    .lineTo(x - r * 0.18, y + r * 0.18)
    .lineTo(x - r * 0.7, y)
    .lineTo(x - r * 0.18, y - r * 0.18)
    .closePath()
    .fill({ color, alpha: a });
}
function heart(g: Graphics, x: number, y: number, r: number, alpha: number) {
  g.moveTo(x, y + r)
    .bezierCurveTo(x - r * 2, y - r * 0.25, x - r * 0.62, y - r * 1.43, x, y - r * 0.6)
    .bezierCurveTo(x + r * 0.62, y - r * 1.43, x + r * 2, y - r * 0.25, x, y + r)
    .fill({ color: 0xff2772, alpha })
    .stroke({ width: 2, color: 0xffefcd, alpha });
}

export function createPerformer(sheets: Record<Sheet, Texture>) {
  const node = new Container();
  let disposed = false;
  let live: Awaited<ReturnType<typeof import('./driver').createDriver>> | undefined;
  const mode = document.querySelector<HTMLButtonElement>('#dimension')!;
  function toggle3D(enable: boolean) {
    if (!live) return;
    node.visible = !enable;
    document.body.classList.toggle('cinema', enable);
    document.querySelector<HTMLElement>('#fight')!.hidden = !enable;
    live.canvas.hidden = !enable;
    window.dispatchEvent(new Event('resize'));
    mode.textContent = enable ? '3D' : '2D';
    mode.setAttribute('aria-pressed', String(enable));
    mode.title = enable ? 'เปลี่ยนเป็นตัวละคร 2D' : 'เปลี่ยนเป็นตัวละคร 3D';
  }
  function dispose() {
    disposed = true;
    live?.destroy();
  }
  void import('./driver')
    .then((m) => m.createDriver())
    .then((actor) => {
      if (disposed) {
        actor.destroy();
        return;
      }
      live = actor;
      document.querySelector('#fight')!.append(actor.canvas);
      mode.disabled = false;
      mode.onclick = () => toggle3D(actor.canvas.hidden);
      actor.canvas.addEventListener('webglcontextlost', () => {
        toggle3D(false);
        mode.hidden = true;
      });
      toggle3D(true);
    })
    .catch((err) => {
      mode.hidden = true;
      console.warn('3D unavailable, using sprite animation', err);
    });
  const atlas = frames.map(
    ([key, x, y, w, h]) => new Texture({ source: sheets[key].source, frame: new Rectangle(x, y, w, h) }),
  );
  const body = new Sprite(),
    art = new Container(),
    edge = new Graphics(),
    shine = new Graphics();
  const eyes = new Container();
  art.addChild(body, eyes, shine);
  node.addChild(art, edge);
  // Keep the collar of frame 0 outside frame 1, without trimming the hip.
  edge.poly([-330, -200, 150, -200, 150, 660, -360, 660, -360, 352, -330, 328]).fill(0xffffff);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // A tapered upper lid and curved lash, drawn in the idle portrait's local space.
  for (const [cx, cy, width, angle] of [
    [-17, -8, 32, 0.42],
    [22, 10, 19, 0.23],
  ]) {
    const lid = new Graphics();
    lid.moveTo(-18, 0).quadraticCurveTo(-2, -16, 17, 1).quadraticCurveTo(0, 11, -18, 0).fill(0xc67552);
    lid.moveTo(-21, -2).quadraticCurveTo(-6, 5, 16, 1).quadraticCurveTo(-4, 11, -21, -2).fill(0x260913);
    lid.position.set(cx, cy);
    lid.rotation = angle;
    lid.scale.set(width / 32, 1);
    eyes.addChild(lid);
  }
  let action: Action = 'idle',
    progress = 0,
    time = 0,
    idx = -1;
  let cx = 0,
    cy = 0,
    scale = 1,
    compact = false,
    side = 0,
    limit = 0;
  let offsetX = 0,
    offsetY = 0;
  function layout(x: number, y: number, height: number, left: number, top: number, mobile: boolean) {
    scale = height / (mobile ? 760 : 714);
    compact = mobile;
    side = left;
    limit = top;
    cx = x + height * 0.078;
    cy = y + height * 0.22;
    node.scale.set(scale);
    live?.layout();
  }
  function react(kind: Action, p: number) {
    action = kind;
    progress = p;
  }
  function rest() {
    react('idle', 0);
  }
  function tick(ms: number, effects: boolean) {
    time += ms / 1000;
    if (live && !live.canvas.hidden) {
      live.update(ms, action, progress, effects);
      return;
    }
    const p = reduced && action !== 'idle' ? 0.33 : progress;
    let next = 0;
    for (const [t, frame] of clips[action]) {
      if (t > p) break;
      next = frame;
    }
    if (next !== idx) {
      idx = next;
      body.texture = atlas[idx];
      body.pivot.set(frames[idx][5], frames[idx][6]);
      edge.visible = idx === 1;
      body.mask = idx === 1 ? edge : null;
    }
    const breath = Math.sin(time * 2.15);
    let x = 0,
      y = 0;
    if (action === 'spin') {
      const lean = smooth((p - 0.22) / 0.42);
      x = lean * 14;
      y = lean * 8 + 5 * Math.sin(p * Math.PI);
    } else if (action === 'anticipate') {
      x = 14 * (1 - smooth(p));
      y = 7 + 9 * smooth((p - 0.64) / 0.36);
    } else if (action === 'afterdark') {
      // Shift the whole pose to make room for the raised glove on narrow displays.
      const reach = smooth(p / 0.116) * (1 - smooth((p - 0.77) / 0.21));
      const travel = compact
        ? Math.min(innerWidth * 0.47 - cx, Math.max(0, 264 * scale - cx))
        : Math.min(side - cx - 57 * scale, Math.max(0, 266 * scale - cx));
      x = (reach * travel) / scale;
      y = 15 * Math.cos(p * Math.PI * 5.1) - 11 * reach;
    } else if (action === 'mega') {
      x = (compact ? 10 : -13) * Math.sin(Math.PI * p);
      y = 12 * Math.cos(4 * Math.PI * p);
    } else if (action !== 'idle') {
      const up = Math.sin(Math.PI * p);
      const reach =
        action === 'bonus'
          ? smooth(p / 0.11) * (1 - smooth((p - 0.34) / 0.18))
          : smooth(p / 0.12) * (1 - smooth((p - 0.78) / 0.2));
      const gap = action === 'bonus' ? 246 : 227;
      x = compact ? Math.max(0, gap - cx / scale) * reach : -6 * up;
      y = 12 * Math.cos(p * Math.PI * (action === 'small' ? 3 : 5)) - up * 6;
    }
    const mix = reduced ? 1 : 1 - Math.exp(-ms / 58);
    offsetX += (x - offsetX) * mix;
    offsetY += (y - offsetY) * mix;
    const headY = cy + scale * (offsetY + (reduced ? 0 : breath * 3.5));
    const yPos = compact
      ? Math.min(limit - 96 * scale, Math.max(52 + scale * (idx === 6 ? 154 : 135), headY))
      : Math.max(innerHeight - 575 * scale, headY);
    node.position.set(cx + scale * offsetX, yPos);
    eyes.visible = !reduced && idx === 0 && ((time + 1.7) % 3.85 < 0.14 || (time + 1.45) % 7.7 < 0.1);
    shine.clear();
    if (!effects || reduced) return;
    if (idx === 0) {
      const sparkle = Math.sin(time * 1.24) ** 18;
      if (sparkle > 0.02) star(shine, -72, -128, 16 * sparkle, 0xfff0a4, sparkle);
    }
    if (idx === 10 || idx === 11) {
      const beat = 1 + 0.14 * Math.sin(p * 34);
      const ox = idx === 10 ? -40 : -38,
        oy = idx === 10 ? 145 : 151;
      heart(shine, ox, oy, 25 * beat, 0.96);
      star(shine, ox - 10, oy - 10, 7, 0xfffee8, 0.99);
      for (let i = 0; i < 6; i++) {
        const u = (p * 2.7 + i * 0.1667) % 1;
        heart(
          shine,
          ox - 32 - i * 10 + Math.sin(u * 5 + i) * 12,
          oy - 230 * u,
          7 + 10 * Math.sin(u * Math.PI),
          Math.sin(Math.PI * u),
        );
      }
    }
    if (idx === 2 || idx === 5 || idx === 6 || idx === 7) {
      const [gx, gy] =
        idx === 2 ? [-191, 79] : idx === 5 ? [-136, 62] : idx === 6 ? [-210, -124] : [-189, -78];
      for (let i = 0; i < 12; i++) {
        const u = (p * 4 + i / 12) % 1,
          a = i * 2.4,
          dist = 40 + u * 95;
        star(
          shine,
          gx + Math.cos(a) * dist,
          gy + Math.sin(a) * dist,
          18 * (1 - u),
          i % 2 ? 0xffce46 : 0xfff9cb,
          0.94 * (1 - u),
        );
      }
    }
  }
  return { node, layout, react, rest, tick, dispose };
}
