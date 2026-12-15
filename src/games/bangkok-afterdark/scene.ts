import { Application, Assets, Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import { createPerformer } from './performer';
import { neon } from './neon';
import type { Round, Stage } from './engine';
function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cvs = document.createElement('canvas');
  cvs.width = w;
  cvs.height = h;
  draw(cvs.getContext('2d')!);
  return Texture.from(cvs);
}
function cabinet() {
  return paint(1500, 870, (c) => {
    c.scale(1.5, 1.5);
    for (let i = 0; i < 5; i++) {
      const x = i * 200;
      const bg = c.createLinearGradient(0, 0, 0, 580);
      bg.addColorStop(0, '#150922');
      bg.addColorStop(0.23, '#33163d');
      bg.addColorStop(0.56, '#271032');
      bg.addColorStop(0.85, '#351538');
      bg.addColorStop(1, '#140620');
      c.fillStyle = bg;
      c.fillRect(x, 0, 200, 580);
      const inset = c.createLinearGradient(x, 0, x + 200, 0);
      inset.addColorStop(0, '#080015ba');
      inset.addColorStop(0.35, '#4d184223');
      inset.addColorStop(0.72, '#32063311');
      inset.addColorStop(1, '#080016ba');
      c.fillStyle = inset;
      c.fillRect(x, 0, 200, 580);
      c.save();
      c.strokeStyle = '#db6fbe13';
      c.lineWidth = 1;
      for (let a = 0; a < 6; a++)
        for (let b = 0; b < 15; b++) {
          const xx = x + a * 40,
            yy = b * 44;
          c.beginPath();
          c.moveTo(xx, yy - 22);
          c.lineTo(xx + 20, yy);
          c.lineTo(xx, yy + 22);
          c.lineTo(xx - 20, yy);
          c.closePath();
          c.stroke();
        }
      c.restore();
      if (!i) continue;
      const g = c.createLinearGradient(0, 0, 0, 580);
      ['#ffde69', '#944029', '#ffd86b', '#8b563e', '#ffc645'].forEach((color, j) =>
        g.addColorStop(j / 4, color),
      );
      c.fillStyle = '#090511';
      c.fillRect(x - 4, 0, 8, 580);
      c.fillStyle = g;
      c.fillRect(x - 1.5, 0, 3, 580);
      for (const y of [193, 387]) {
        c.save();
        c.translate(x, y);
        c.rotate(Math.PI / 4);
        c.fillRect(-5, -5, 10, 10);
        c.restore();
      }
    }
  });
}
function badge(text: string) {
  return paint(340, 86, (c) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'italic 1000 ' + (text === 'WILD' ? 77 : 62) + 'px Arial Black,Arial';
    c.lineJoin = 'round';
    c.strokeStyle = '#250622';
    c.lineWidth = 18;
    c.strokeText(text, 167, 47);
    c.strokeStyle = text === 'WILD' ? '#cf1600' : '#007672';
    c.lineWidth = 8;
    c.strokeText(text, 167, 44);
    const g = c.createLinearGradient(0, 12, 0, 76);
    g.addColorStop(0, 'white');
    g.addColorStop(0.57, text === 'WILD' ? '#ffcf20' : '#56ffeb');
    g.addColorStop(1, '#fffbd0');
    c.fillStyle = g;
    c.fillText(text, 167, 43);
  });
}
function coin() {
  return paint(96, 96, (c) => {
    const g = c.createLinearGradient(7, 8, 88, 88);
    ['#fff7ce', '#ffae00', '#ffeb7d', '#f58700', '#a83b05'].forEach((color, i) =>
      g.addColorStop(i / 4, color),
    );
    c.fillStyle = g;
    c.beginPath();
    c.arc(48, 48, 47, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#984016';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(48, 48, 36, 0, Math.PI * 2);
    c.stroke();
    c.font = '900 50px Arial';
    c.fillStyle = '#a94c00';
    c.textAlign = 'center';
    c.fillText('★', 48, 65);
    c.fillStyle = '#fff4ad';
    c.fillText('★', 47, 62);
  });
}
const cell = 580 / 3;
export async function createScene() {
  const app = new Application();
  await app.init({
    preference: 'webgl',
    resolution: Math.min(devicePixelRatio, 1.65),
    autoDensity: true,
    background: 0x10071d,
    antialias: true,
    sharedTicker: false,
  });
  document.querySelector('#sky')!.append(app.canvas);
  const [bg, atlas, ready, rush, heart] = await Promise.all(
    ['city', 'icons', 'ready', 'rush', 'heart'].map((name) => Assets.load<Texture>('./' + name + '.png')),
  );
  const street = new Container(),
    city = new Sprite(bg),
    actor = createPerformer({ ready, rush, heart }),
    driver = actor.node,
    machine = new Container();
  const { filter, values, lights, beams } = neon();
  street.addChild(city);
  const portraitClip = new Graphics();
  app.stage.addChild(street, portraitClip, driver, machine);

  const panel = new Sprite(cabinet());
  panel.width = 1000;
  panel.height = 580;
  const clip = new Graphics().roundRect(0, 0, 1000, 580, 11).fill(0xffffff);
  const grid = new Container(),
    sparks = new Container(),
    glow = new Graphics(),
    line = new Graphics();
  machine.addChild(clip, grid, sparks);
  grid.mask = clip;
  grid.filters = [lights];
  lights.enabled = false;
  grid.addChild(panel, glow);
  const cuts = [
    [12, 18, 412, 408],
    [427, 0, 819, 403],
    [838, 20, 1235, 406],
    [12, 413, 412, 813],
    [420, 425, 827, 804],
    [852, 409, 1226, 818],
    [23, 835, 416, 1235],
    [436, 832, 817, 1232],
    [830, 830, 1225, 1238],
  ];
  const icons = cuts.map(
    ([x, y, r, b]) => new Texture({ source: atlas.source, frame: new Rectangle(x, y, r - x, b - y) }),
  );
  const badges = [badge('WILD'), badge('SCATTER')];
  const slots = Array.from({ length: 25 }, () => {
    const wrap = new Container(),
      item = new Sprite(),
      flag = new Sprite();
    item.anchor.set(0.5);
    flag.anchor.set(0.5);
    wrap.addChild(item, flag);
    grid.addChild(wrap);
    let current = -1;
    function set(icon: number) {
      if (current === icon) return;
      current = icon;
      item.texture = icons[icon];
      const scale =
        (icon >= 6 ? 134 : icon < 2 ? 166 : 173) / Math.max(item.texture.width, item.texture.height);
      item.scale.set(scale);
      item.y = icon < 2 ? -8 : 0;
      flag.visible = icon < 2;
      if (icon < 2) {
        flag.texture = badges[icon];
        flag.width = icon ? 176 : 146;
        flag.height = icon ? 45 : 46;
        flag.y = 64;
      }
    }
    return { wrap, item, set };
  });
  grid.addChild(line);
  const tuk = new Sprite(icons[2]);
  tuk.anchor.set(0.5);
  tuk.visible = false;
  grid.addChild(tuk);
  const coinArt = coin();
  const starArt = paint(64, 64, (c) => {
    c.fillStyle = '#fffadf';
    c.beginPath();
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4,
        r = j % 2 ? 6 : 32;
      c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
  });
  const particles = Array.from({ length: 148 }, () => {
    const s = new Sprite(starArt);
    s.anchor.set(0.5);
    s.visible = false;
    sparks.addChild(s);
    return { s, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 0, r: 0, coin: false };
  });
  const reels = document.querySelector('#reels')!;
  let driverY = 0,
    driverX = 0,
    baseH = 0,
    boardX = 0,
    boardY = 0;
  const layout = () => {
    const w = innerWidth,
      h = innerHeight;
    app.renderer.resize(w, h);
    const rect = reels.getBoundingClientRect();
    boardX = rect.x;
    boardY = rect.y;
    machine.position.set(boardX, boardY);
    machine.scale.set(rect.width / 1000, rect.height / 580);
    const mobile = w / h <= 1.2;
    const fit = Math.max(w / bg.width, h / bg.height);
    city.scale.set(fit);
    city.position.set((w - city.width) * (mobile ? 0.88 : 0.5), (h - city.height) * 0.49);
    street.filterArea = new Rectangle(0, 0, w, h);
    grid.filterArea = new Rectangle(0, 0, 1000, 580);
    values.uAspect = w / h;
    values.uCenter = (rect.y + rect.height * 0.5) / h;
    baseH = mobile
      ? Math.min(w * 1.29, Math.max(150, (rect.y - 60) / 0.558))
      : Math.min(h * 0.9, Math.max(rect.x * 2.65, h * 0.65));

    driverX = mobile ? rect.x + rect.width * 0.157 : rect.x * 0.56;
    driverY = mobile ? rect.y - baseH * 0.558 : h - baseH + 4;
    actor.layout(driverX, driverY, baseH, rect.x, rect.y, mobile);
    portraitClip
      .clear()
      .rect(0, 0, w, mobile ? rect.y - 2 : h)
      .fill(0xffffff);
    driver.mask = portraitClip;
  };
  layout();
  const observer = new ResizeObserver(layout);
  observer.observe(document.body);
  observer.observe(reels);
  window.addEventListener('resize', layout);
  let enabled = true,
    now = 0,
    power = 0,
    burst = 2,
    tier = 0;
  const fx = (on: boolean) => {
    enabled = on;
    street.filters = on ? [filter] : [];
    if (!on) {
      lights.enabled = false;
      power = 0;
      burst = 2;
      for (const p of particles) p.s.visible = false;
    }
  };
  fx(true);
  let task: ((dt: number) => void) | null = null;
  function run(ms: number, fn: (p: number) => void) {
    let time = 0;
    return new Promise<void>((done) => {
      task = (dt) => {
        time += dt;
        const p = Math.min(1, time / ms);
        fn(p);
        if (p === 1) {
          task = null;
          done();
        }
      };
      task(0);
    });
  }
  const finish = () => task?.(Infinity);
  app.ticker.add((t) => {
    const dt = Math.min(85, t.elapsedMS);
    task?.(dt);
    actor.tick(dt, enabled);
    if (!enabled) {
      machine.position.set(boardX, boardY);
      return;
    }
    now += dt / 1000;
    burst += dt / 1000;
    beams.uFlare = burst;
    beams.uLevel = tier;
    values.uTime = now % 2048;
    values.uWave = Math.min(1, burst / 1.2);
    values.uPulse = power;
    values.uRush *= Math.exp(-dt * 0.003);
    power *= Math.exp(-dt * 0.004);
    const jolt = power * (1 + tier) * 1.5;
    machine.position.set(boardX + Math.cos(burst * 130) * jolt, boardY + Math.sin(burst * 80) * jolt);

    for (const p of particles) {
      if (!p.s.visible) continue;
      p.age += dt / 1000;
      if (p.age >= p.life) {
        p.s.visible = false;
        continue;
      }
      const a = p.age,
        u = a / p.life;
      p.s.position.set(p.x + p.vx * a, p.y + p.vy * a + (p.coin ? 820 : 300) * a * a);
      p.s.rotation = a * (p.coin ? 3 : 5);
      p.s.alpha = Math.min(1, (1 - u) * 3);
      p.s.width = p.r * (p.coin ? 0.16 + 0.84 * Math.abs(Math.sin(a * 10 + p.vx)) : 1 - u);
      p.s.height = p.r * (p.coin ? 1 : 1 - u);
    }
  });
  const x = (i: number) => 100 + 200 * Math.floor(i / 3),
    y = (i: number) => cell * (0.5 + (i % 3));
  function show(board: number[]) {
    tuk.visible = false;
    lights.enabled = false;
    beams.uSpin = -1;
    glow.clear();
    line.clear();
    slots.forEach(({ wrap, set }, i) => {
      wrap.visible = i < 15;
      if (i < 15) {
        set(board[i]);
        wrap.position.set(x(i), y(i));
        wrap.scale.set(1);
        wrap.alpha = 1;
      }
    });
  }
  function spin(
    from: number[],
    to: number[],
    ms: number,
    sound: (i: number) => void,
    opts?: { teaseFromCol?: number; onTeaseStart?: (col: number) => void },
  ) {
    glow.clear();
    line.clear();
    for (const s of slots) {
      s.wrap.visible = true;
      s.wrap.alpha = 1;
      s.wrap.scale.set(1);
    }
    const teaseStart = opts?.teaseFromCol;
    const hasTease = typeof teaseStart === 'number' && teaseStart >= 2 && teaseStart < 5;
    const totalMs = hasTease ? ms + 940 : ms;
    let teaseNotified = false;

    const strips = Array.from({ length: 5 }, (_, col) => {
      const isTeaseCol = hasTease && col >= teaseStart!;
      const turns = 11 + col * 3 + (isTeaseCol ? 9 : 0);
      const strip = Array.from({ length: turns + 6 }, () => Math.floor(Math.random() * 9));
      for (let j = 0; j < 3; j++) {
        strip[3 - j] = from[col * 3 + j];
        strip[turns + 3 - j] = to[col * 3 + j];
      }
      return { turns, strip, landed: false, isTeaseCol };
    });

    // Compute per-column normalized stop time (stretch tease column(s) into dramatic slow-mo!)
    const stopTimes = Array.from({ length: 5 }, (_, col) => {
      if (!hasTease) return 0.56 + col * 0.11;
      if (col < teaseStart!) return 0.24 + col * 0.085;
      const teaseSpan = 5 - teaseStart!;
      const idx = col - teaseStart! + 1;
      return 0.5 + (idx / teaseSpan) * 0.5;
    });

    lights.enabled = enabled;
    return run(totalMs, (p) => {
      const inTeaseWindow = hasTease && p >= stopTimes[teaseStart! - 1];
      if (inTeaseWindow && !teaseNotified) {
        teaseNotified = true;
        opts?.onTeaseStart?.(teaseStart!);
      }
      actor.react(inTeaseWindow ? 'anticipate' : 'spin', p);
      values.uRush = Math.sin(Math.PI * p) * (inTeaseWindow ? 1.15 : 0.92);
      beams.uSpin = p;

      glow.clear();
      // Active spotlight column during slow-mo tease
      const activeTeaseCol = inTeaseWindow
        ? strips.findIndex((r, idx) => idx >= teaseStart! && !r.landed)
        : -1;

      if (activeTeaseCol >= 0) {
        const pulse = 0.55 + 0.45 * Math.sin(p * Math.PI * 22);
        const colLeft = activeTeaseCol * 200 + 4;
        glow
          .roundRect(colLeft, 4, 192, cell * 3 - 8, 16)
          .fill({ color: 0xff2e7a, alpha: 0.1 + pulse * 0.09 })
          .stroke({ color: 0xffd54f, width: 6, alpha: 0.92 })
          .stroke({ color: 0x00f0ff, width: 2.5, alpha: 0.78 * pulse });
      }

      for (const [col, reel] of strips.entries()) {
        const t = Math.min(1, p / stopTimes[col]);
        // Dramatic cubic-out slow-motion crawl on tease columns so symbols visibly slow right before stop!
        const dist = reel.isTeaseCol
          ? (1 - (1 - t) ** 3.1) * reel.turns +
            (t > 0.94 ? Math.sin(((t - 0.94) / 0.06) * Math.PI) * 0.08 : 0)
          : (t < 0.8 ? t / 0.9 : 1 - (1 - t) ** 2 / 0.36) * reel.turns +
            (t > 0.91 ? Math.sin(((t - 0.91) / 0.09) * Math.PI) * 0.1 : 0);

        if (t === 1 && !reel.landed) {
          reel.landed = true;
          sound(col);
        }
        const dimForTease = activeTeaseCol >= 0 && col !== activeTeaseCol;
        for (let row = -1; row <= 3; row++) {
          const { wrap, set } = slots[col * 5 + row + 1];
          set(reel.strip[Math.floor(dist) + 3 - row]);
          wrap.position.set(col * 200 + 100, cell * (row + 0.5 + (dist % 1)));
          const speed = reel.isTeaseCol
            ? Math.min(1, t * 6, (1 - t) * 2.4)
            : Math.min(1, t * 8, (1 - t) * 6);
          wrap.scale.y = 1 + speed * (reel.isTeaseCol ? 0.14 : 0.24);
          wrap.alpha = dimForTease ? 0.44 : 1 - speed * (reel.isTeaseCol ? 0.15 : 0.34);
        }
      }
    });
  }
  function light(result: Round, p: number, step = 0) {
    actor.react(!result.win ? 'anticipate' : (['small','cross','knee','sweep'] as const)[step], p);
    const groups = result.hits;
    const wins = new Set(groups.flatMap((h) => h.cells));
    if (result.bonus) result.masks.forEach((i) => wins.add(i));
    const path = groups[Math.floor(p * groups.length * 0.999)]?.cells;
    glow.clear();
    line.clear();
    for (let i = 0; i < 15; i++) {
      const wrap = slots[i].wrap;
      wrap.alpha = wins.has(i) ? 1 : 0.32;
      if (!wins.has(i)) continue;
      const pulse = Math.sin(Math.PI * p * 3) ** 2;
      wrap.scale.set(1 + 0.065 * pulse);
      const color = path?.includes(i) ? 0xffb52d : 0xff4288;
      glow
        .roundRect(x(i) - 97, y(i) - 94, 194, 188, 15)
        .fill({ color, alpha: 0.25 + pulse * 0.25 })
        .stroke({ color, width: 5 });
    }
    if (path) {
      for (const [width, color, alpha] of [
        [17, 0xff2a5d, 0.65],
        [7, 0xffda42, 1],
        [3, 0xffffff, 1],
      ]) {
        line.moveTo(x(path[0]), y(path[0]));
        for (const i of path.slice(1)) line.lineTo(x(i), y(i));
        line.stroke({ width, color, alpha });
      }
    }
  }
  function tumble(stage: Stage, next: Stage, p: number) {
    const cut = 0.3;
    line.clear();
    glow.clear();
    actor.react('anticipate', p);
    values.uRush = Math.sin(p * Math.PI);
    if (p < cut) {
      const t = p / cut;
      for (const i of stage.removed) {
        const wrap = slots[i].wrap;
        wrap.scale.set(1 + 0.17 * Math.sin(t * Math.PI) - t ** 3);
        wrap.alpha = 1 - t * t;
        glow.circle(x(i), y(i), 35 + 72 * t).stroke({ width: 15 * (1 - t), color: 0xffde76 });
      }
      return;
    }
    for (let i = 0; i < 15; i++) {
      const { wrap, set } = slots[i];
      set(next.round.board[i]);
      const origin = next.origins[i], distance = i % 3 - origin;
      const t = Math.min(1, Math.max(0, (p - cut - 0.026 * Math.floor(i / 3)) / 0.58));
      const fall = t < 0.76 ? (t / 0.76) ** 2 : 1 + 0.054 * Math.sin((t - 0.76) * Math.PI / 0.24);
      wrap.alpha = 1;
      wrap.position.set(x(i), y(i) - cell * distance * (1 - fall));
      wrap.scale.set(1, 1 + (distance ? 0.14 * Math.sin(t * Math.PI * 2) : 0));
    }
  }
  function collect(stops: number[], p: number) {
    glow.clear();
    line.clear();
    actor.react('anticipate', p);
    for (const i of stops) {
      slots[i].wrap.scale.set(1 + 0.14 * Math.sin(p * Math.PI));
      glow.roundRect(x(i)-91, y(i)-90, 182, 180, 18).stroke({ width: 5, color: 0xffcf53 });
      if (!enabled) continue;
      for (let j = 0; j < 9; j++) {
        const a = Math.max(0, p - j * .018);
        const px = x(i) * (1-a) + 191*a;
        const py = y(i) * (1-a) - 31*a - 104*Math.sin(a*Math.PI);
        line.circle(px, py, 13 - j).fill({ color: j ? 0xffad1d : 0xfffee1, alpha: 1-j*.1 });
      }
    }
  }
  function wild(row: number, p: number) {
    const center = 6 + row;
    actor.react('spin', p);
    values.uRush = Math.sin(p * Math.PI);
    glow.clear();
    line.clear();
    const track = y(center);
    const pos = -130 + 1260 * p;
    tuk.visible = enabled && p < 1;
    tuk.position.set(pos, track - 9 * Math.sin(p * Math.PI * 8));
    tuk.rotation = -.05 + .07 * Math.cos(10 * p);
    tuk.width = 166 + 38 * Math.sin(p * Math.PI);
    tuk.height = tuk.width * .94;
    for (let i = 0; i < 15; i++) {
      slots[i].wrap.alpha = i % 3 === row ? 1 : 0.29;
    }
    glow.roundRect(0, track - 93, 1000, 186, 15).fill({color: 0xff8619, alpha: 0.35});
    for (const offset of [-73, 73]) {
      line.moveTo(0, track + offset).lineTo(pos, track + offset).stroke({ color: 0xffdd65, width: 7 });
      line.circle(pos, track + offset, 12).fill(0xfff2bf);
    }
    if (enabled) {
      for (let j=0; j<11; j++) {
        const start = pos - 40 - j * 19;
        const h = track + 57 * Math.sin(j * 16);
        line.moveTo(start - 56, h).lineTo(start, h)
          .stroke({ width: 7, alpha: 1 - j / 12, color: j % 2 ? 0xff458a : 0x7ffaff });
      }
    }
    const scale = Math.abs(Math.cos(Math.PI * p));
    slots[center].wrap.scale.set(scale, 1 + 0.12 * (1 - scale));
    if (p >= 0.5) slots[center].set(0);
  }
  function fire(level: number, hit: number[]) {
    if (!enabled) return;
    tier = level;
    burst = 0;
    beams.uSpin = -1;
    lights.enabled = true;
    power = 0.55 + 0.15 * level;
    for (let i = 0; i < 52 + level * 32; i++) {
      const p = particles[i],
        a = Math.random() * 6.28,
        k = hit[i % hit.length];
      p.coin = level > 0 && i % 3 === 0;
      p.s.texture = p.coin ? coinArt : starArt;
      p.s.tint = p.coin ? 0xffffff : [0xffff86, 0xff4488, 0xffaf14, 0x9effff][i % 4];
      p.s.visible = true;
      p.age = 0;
      p.life = p.coin ? 1.55 : 0.5 + Math.random() * 0.66;
      p.x = p.coin || k == null ? 500 : x(k);
      p.y = p.coin || k == null ? 300 : y(k);
      p.vx = Math.cos(a) * (160 + Math.random() * 630);
      p.vy = p.coin ? -440 - Math.random() * 540 : Math.sin(a) * 460 - 170;
      p.r = p.coin ? 34 + Math.random() * 42 : 14 + Math.random() * 32;
    }
  }
  function clear() {
    tuk.visible = false;
    actor.rest();
    values.uRush = 0;
    for (const p of particles) p.s.visible = false;
    power = 0;
    burst = 2;
  }
  function destroy() {
    actor.dispose();
    observer.disconnect();
    window.removeEventListener('resize', layout);
    app.destroy({ removeView: true }, { children: true, texture: true, textureSource: true });
    lights.destroy();
    filter.destroy();
  }
  return {
    react: actor.react,
    show,
    spin,
    light,
    tumble,
    collect,
    wild,
    fire,
    clear,
    fx,
    run,
    finish,
    destroy,
    night: (on: boolean) => (values.uNight = on ? 1 : 0),
  };
}
