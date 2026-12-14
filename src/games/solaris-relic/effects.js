// Coordinates are in a 500-unit stage. Resolve DOM anchors at cue time.
export function createEffects(canvas, board, reduce) {
  const ctx = canvas.getContext('2d');
  const bursts = [];
  let frame = 0;
  const TAU = 2 * Math.PI;
  function anchor(el, u = 0.5, v = 0.5) {
    const box = el.getBoundingClientRect(),
      stage = canvas.getBoundingClientRect();
    return [
      ((box.x - stage.x + u * box.width) * canvas.width) / stage.width,
      ((box.y - stage.y + v * box.height) * canvas.height) / stage.height,
    ];
  }
  function glint(x, y, r, c) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = c;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8,
        k = i % 2 ? 0.17 * r : r;
      ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    }
    ctx.fill();
    ctx.restore();
  }
  function animate(time) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'lighter';
    for (let n = bursts.length - 1; n >= 0; n--) {
      const { at, duration, draw } = bursts[n],
        t = (time - at) / duration;
      if (t >= 1) {
        bursts.splice(n, 1);
        continue;
      }
      if (t < 0) continue;
      ctx.save();
      draw(t);
      ctx.restore();
    }
    frame = bursts.length ? requestAnimationFrame(animate) : 0;
  }
  function add(duration, draw, delay = 0) {
    if (reduce) return;
    bursts.push({ at: performance.now() + delay, duration, draw });
    if (!frame) frame = requestAnimationFrame(animate);
  }
  function blast(x, y, color, big, speed) {
    const radius = big ? 250 : 46;
    add(850 / speed, (t) => {
      const travel = 1 - (1 - t) ** 3;
      ctx.globalAlpha = (1 - t) ** 2;
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 7;
      ctx.lineWidth = 3 * (1 - t);
      ctx.beginPath();
      ctx.arc(x, y, radius * travel, 0, TAU);
      ctx.stroke();
      ctx.shadowBlur = 0;
      for (let k = 0; k < (big ? 64 : 10); k++) {
        const a = k * 2.4,
          r = radius * travel * (0.44 + (k % 7) * 0.16);
        const px = x + Math.cos(a) * r,
          py = y + Math.sin(a) * r + t * t * 65;
        ctx.strokeStyle = k % 2 ? color : '#ffe8a0';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(
          px - Math.cos(a) * (1 - t) * radius * 0.19,
          py - Math.sin(a) * (1 - t) * radius * 0.19,
        );
        ctx.stroke();
        if (k % 2 === 0) glint(px, py, (big ? 10 : 6) * (1 - t), '#ffe7b7');
      }
    });
  }
  function collect(hit, target, color, speed) {
    const [tx, ty] = anchor(target);
    hit.forEach((i, k) => {
      const [x, y] = anchor(
        board,
        (105 + (i % 6) * 150) / 960,
        (105 + Math.floor(i / 6) * 150) / 810,
      );
      blast(x, y, color, false, speed);
      add(
        590 / speed,
        (t) => {
          for (let j = 0; j < 12; j++) {
            const u = Math.max(0, t - j * 0.016);
            const px = x + (tx - x) * u + Math.sin(u * Math.PI) * (k % 2 ? 47 : -47);
            const py = y + (ty - y) * u * u;
            ctx.globalAlpha = (1 - j / 12) * 0.87;
            glint(px, py, j === 0 ? 12 : 5 - j * 0.4, j === 0 ? 'white' : color);
          }
        },
        (k * 24) / speed,
      );
    });
    if (!reduce)
      target.animate([{ scale: 1 }, { scale: 1.42, filter: 'brightness(2.1)' }, { scale: 1 }], {
        duration: 360 / speed,
        delay: 570 / speed,
      });
  }
  function celebration(el, color, speed) {
    const [x, y] = anchor(el);
    blast(x, y, color, true, speed);
    add(1140 / speed, (t) => {
      ctx.translate(x, y);
      ctx.rotate(t * 0.26);
      ctx.globalAlpha = 0.44 * Math.sin(Math.PI * t) ** 2;
      const grad = ctx.createRadialGradient(0, 0, 26, 0, 0, 320);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      for (let i = 0; i < 32; i++) {
        ctx.rotate(TAU / 32);
        ctx.beginPath();
        ctx.moveTo(38, 0);
        ctx.lineTo(320, -6 - (i % 3) * 5);
        ctx.lineTo(320, 6 + (i % 3) * 5);
        ctx.fill();
      }
    });
  }
  function finale(tier, speed) {
    const [x, y] = anchor(board, 0.5, 0.48);
    const hue = tier === 3 ? '#46fff6' : tier === 2 ? '#fc68b9' : '#ffbc35';
    celebration(board, hue, speed);
    if (tier === 0 || reduce) return;
    // The temple dial opens behind the winged sun, then dissolves.
    add((1300 + tier * 450) / speed, (t) => {
      ctx.translate(x, y);
      ctx.scale(0.65 + 0.35 * Math.min(1, t * 7), 0.65 + 0.35 * Math.min(1, t * 7));
      ctx.globalAlpha = Math.min(1, t * 8, (1 - t) * 3) * 0.74;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.rotate(side * t * 0.68);
        const radius = 184 + side * 11;
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = side > 0 ? hue : '#ffda7f';
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, TAU);
        ctx.stroke();
        for (let j = 0; j < 72; j++) {
          ctx.beginPath();
          ctx.rotate(TAU / 72);
          ctx.moveTo(radius, 0);
          ctx.lineTo(radius + side * (j % 3 ? 5 : 12), 0);
          ctx.stroke();
          if (j % 9 === 0) glint(radius, 0, 12, '#fff3b6');
        }
        ctx.restore();
      }
    });
    // Small gold coins arc clear of the win total and roll along their own axes.
    for (let i = 0; i < 18 + tier * 12; i++) {
      const side = i % 2 ? 1 : -1;
      const dx = side * (70 + Math.random() * 265);
      const lift = 180 + Math.random() * 140 + tier * 40;
      const phase = Math.random() * TAU;
      const rad = 5 + Math.random() * 11;
      add(
        (1170 + Math.random() * 610) / speed,
        (t) => {
          const px = x + dx * t * 1.58;
          const py = y + 35 - 4 * lift * t * (1 - t) + 460 * t * t;
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = Math.min(1, t * 12, (1 - t) * 5);
          ctx.translate(px, py);
          ctx.rotate(phase + side * t * 4);
          ctx.scale(0.13 + 0.87 * Math.abs(Math.sin(phase + t * 10)), 1);
          const gold = ctx.createLinearGradient(-rad, -rad, rad, rad);
          gold.addColorStop(0, '#fff7b6');
          gold.addColorStop(0.32, '#ffcb3e');
          gold.addColorStop(0.53, '#fffbc1');
          gold.addColorStop(0.78, '#e58709');
          gold.addColorStop(1, '#a94600');
          ctx.fillStyle = gold;
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, TAU);
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#ffc257';
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, rad * 0.76, 0, TAU);
          ctx.strokeStyle = '#bc5f02';
          ctx.stroke();
          glint(0, 0, rad * 0.67, '#b05503');
          if (Math.sin(phase + t * 19) > 0.7) glint(-rad * 0.55, -rad * 0.6, rad * 0.74, 'white');
        },
        ((i % 10) * 36) / speed,
      );
    }
    for (let i = 0; i < tier * 2; i++) {
      const [ox, oy] = anchor(board, i % 2 ? 0.88 : 0.12, -0.36 + (i % 3) * 0.25);
      add(
        1060 / speed,
        (t) => {
          const radius = 132 * (1 - (1 - t) ** 3);
          ctx.globalAlpha = 1 - t;
          for (let j = 0; j < 32; j++) {
            const a = j * 2.4;
            const distance = radius * (0.6 + (j % 4) * 0.13);
            const sx = ox + Math.cos(a) * distance,
              sy = oy + Math.sin(a) * distance + t * t * 86;
            ctx.lineWidth = 2;
            ctx.strokeStyle = j % 3 ? hue : '#ff8ced';
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx - 20 * (1 - t) * Math.cos(a), sy - 20 * (1 - t) * Math.sin(a));
            ctx.stroke();
            glint(sx, sy, 5 * (1 - t), 'white');
          }
        },
        (120 + i * 188) / speed,
      );
    }
  }
  function clear() {
    bursts.length = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  return { collect, finale, clear };
}
