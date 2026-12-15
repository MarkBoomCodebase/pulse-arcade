// Ballistic core fragments, paired laser sweeps and a gold coin fountain.
export function makeBurst(canvas: HTMLCanvasElement, reduced: () => boolean) {
  const ctx = canvas.getContext('2d')!;
  const sheet = new Image();
  sheet.src = '/assets/cosmic-vault/gems.webp';
  let w = 0,
    h = 0,
    frame = 0,
    prizeY = 0;
  type Debris = {
    x: number;
    y: number;
    dx: number;
    dy: number;
    born: number;
    color: string;
    life: number;
    coin: boolean;
    size: number;
  };
  let group: Debris[] = [];
  let beams: { x: number; y: number; born: number }[] = [];
  const fit = () => {
    const scale = Math.min(devicePixelRatio, 1.5);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  };
  const observer = new ResizeObserver(fit);
  observer.observe(canvas);
  fit();
  function draw(now: number) {
    ctx.clearRect(0, 0, w, h);
    if (reduced()) {
      group = [];
      beams = [];
    }
    ctx.globalCompositeOperation = 'lighter';
    beams = beams.filter((b) => now - b.born < 410);
    for (const b of beams) {
      const t = (now - b.born) / 410;
      for (const side of [-1, 1]) {
        const sx = w / 2 + side * Math.min(w * 0.42, h * 0.42),
          sy = h * 0.17;
        const p = Math.min(1, t * 4);
        for (const width of [22, 8, 2]) {
          ctx.globalAlpha = (1 - t) * (width === 22 ? 0.17 : 0.86);
          ctx.lineWidth = width;
          ctx.strokeStyle = width === 2 ? 'white' : side === 1 ? '#ff137d' : '#00bfff';
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + (b.x - sx) * p, sy + (b.y - sy) * p);
          ctx.stroke();
        }
      }
    }
    group = group.filter((p) => now - p.born < p.life);
    for (const p of group) {
      const t = (now - p.born) / 1000;
      if (t < 0) continue;
      const x = p.x + p.dx * t,
        y = p.y + p.dy * t + 520 * t * t;
      ctx.globalAlpha = Math.min(1, Math.max(0, (1 - (t * 1000) / p.life) * 3));
      if (p.coin && sheet.naturalWidth) {
        if (
          Math.abs(y - prizeY) < Math.min(w, h * 0.64) * 0.17 &&
          Math.abs(x - w / 2) < Math.min(w, h * 0.65) * 0.4
        )
          continue;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.dx * t * 0.017);
        ctx.scale(0.14 + 0.86 * Math.abs(Math.cos(t * 11 + p.size)), 1);
        const d = p.size;
        ctx.drawImage(sheet, 0, 683, 340, 340, -d, -d, 2 * d, 2 * d);
        ctx.restore();
      } else {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - p.dx * 0.026, y - (p.dy + 1040 * t) * 0.026);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    frame = group.length || beams.length ? requestAnimationFrame(draw) : 0;
  }
  return {
    fire(target: HTMLElement, cell = -1, level = 1) {
      if (reduced()) return;
      const rect = target.getBoundingClientRect(),
        born = performance.now();
      const x = rect.left + rect.width * (cell < 0 ? 0.5 : ((cell % 5) + 0.5) / 5);
      const y = rect.top + rect.height * (cell < 0 ? 0.5 : (Math.floor(cell / 5) + 0.5) / 3);
      prizeY = rect.top + rect.height / 2;
      beams.push({ x, y, born });
      const scale = Math.min(1, w / 610);
      for (let i = 0; i < 42 * level; i++) {
        const angle = i * 2.4,
          speed = (130 + ((i * 97) % 660)) * scale;
        const coin = level > 1 && i % 3 === 0;
        group.push({
          x: coin ? x + (i % 2 ? 1 : -1) * rect.width * 0.34 : x,
          y,
          born: born + (coin ? i * 4 : 82),
          color: ['#f7d657', '#ff3d93', '#20ceff', '#fff'][i % 4],
          dx: Math.sin(angle) * speed * (coin ? 0.7 : 1),
          dy: coin ? -(310 + ((i * 47) % 590)) : Math.cos(angle) * speed - 180,
          size: coin ? (12 + (i % 22)) * scale : 1 + (i % 3),
          coin,
          life: coin ? 2050 : 390 + ((i * 73) % 500),
        });
      }
      // Fireworks fan out beyond the reels so the count-up remains readable.
      if (level >= 3) {
        for (let k = 0; k < Math.min(6, level); k++) {
          const ex = w * 0.5 + (k % 2 ? 1 : -1) * (w * 0.21 + w * 0.085 * (k % 3)),
            ey = h * (0.12 + (k % 3) * 0.115);
          for (let i = 0; i < 38; i++) {
            const angle = i * 2.4,
              velocity = scale * (117 + 97 * (i % 3));
            group.push({
              x: ex,
              y: ey,
              dx: Math.cos(angle) * velocity,
              dy: Math.sin(angle) * velocity - 168,
              born: born + 225 + k * 185,
              life: 650 + i * 7,
              coin: false,
              size: 2 + (i % 2),
              color: ['#ffb53c', '#18edff', '#ff459e'][k % 3],
            });
          }
        }
      }
      if (!frame) frame = requestAnimationFrame(draw);
    },
    clear() {
      group = [];
      beams = [];
    },
    destroy() {
      cancelAnimationFrame(frame);
      observer.disconnect();
    },
  };
}
