import { owl } from './owl.js';
import { createEffects } from './effects.js';
import { levels, ring, rotate } from './engine.js';
const en = new URLSearchParams(location.search).get('lang') === 'en';
const t = (th, english) => (en ? english : th);
const $ = (s) => document.querySelector(s),
  board = $('#board'),
  ctx = board.getContext('2d');
$('#exit').onclick = () => {
  if (parent === window) location.assign('/');
  else parent.postMessage('solaris:exit', location.origin);
};
if (parent === window && location.protocol === 'file:') $('#exit').style.visibility = 'hidden';
if (en) {
  document.documentElement.lang = 'en';
  $('#exit').ariaLabel = 'Back to lobby';
  $('#audio').textContent = 'Sound';
  $('.hud div').firstChild.textContent = 'Turn ';
  $('.hud div:last-child').firstChild.textContent = 'Points ';
  $('#board').ariaLabel = 'Six by five board. Rotate the four gems inside the golden frame.';
  $('.foot').textContent = 'Collect 3 different seals for 220 bonus points';
  $('nav').ariaLabel = 'Game controls';
  for (const [id, label] of Object.entries({
    vip: 'VIP',
    turbo: 'Turbo',
    auto: 'Auto',
    help: 'Rules',
    spinText: 'Spin',
    vipTitle: 'VIP Card',
    autoTitle: 'Auto spin',
    ruleTitle: 'Awaken the Solar Owl',
  })) {
    $('#' + id).lastChild.textContent = label;
  }
  const paragraphs = [
    'Choose how many of the remaining turns to play. Each turn picks left or right at random.',
    'Stop completes the current turn immediately and cancels the rest.',
    'Rotate the gold dial 90° once per turn. Each button previews the seal and total points including combos. See upcoming seal pairs above the board.',
    'Five or more matching gems connected horizontally or vertically clear for 10 points each. A second cascade doubles its points.',
    'Only the first match grants a seal. Collect Sun, Moon and Star in three turns to trigger an Eclipse worth 220 bonus points.',
    'Replay the same challenge using the arrow keys to find the highest score.',
    'Spin picks a random direction. Auto plays the selected number of turns. Turbo doubles animation speed.',
    'Your VIP card records your best score and awards a star for each Eclipse.',
  ];
  document
    .querySelectorAll('#autoplay p,#rules p')
    .forEach((el, i) => (el.textContent = paragraphs[i]));
  document
    .querySelectorAll('form button')
    .forEach((el) => (el.textContent = el.closest('#autoplay') ? 'Cancel' : 'Back to game'));
}
let pose = () => {};
const bird = $('#bird');
function fallbackBird() {
  if (!bird.isConnected) return;
  const image = new Image();
  image.id = 'bird';
  image.alt = '';
  image.src = new URL('./guardian.webp', import.meta.url).href;
  bird.replaceWith(image);
  pose = () => {};
}
try {
  pose = owl(bird);
  bird.addEventListener('webglcontextlost', fallbackBird, { once: true });
} catch {
  fallbackBird();
}
const star = $('#stars').getContext('2d');
for (let i = 0; i < 300; i++) {
  star.fillStyle = 'rgba(250,231,168,' + Math.random() * 0.8 + ')';
  star.fillRect(Math.random() * 500, Math.random() * 700, Math.random() * 2.6, 2);
}
const colors = ['#ffca4d', '#52ffe6', '#ff689c', '#8887ff'];
const names = en ? ['Sun', 'Moon', 'Star', 'Crystal'] : ['อาทิตย์', 'จันทร์', 'ดาว', 'ผลึก'],
  signs = ['☀', '☾', '✦', '♢'];
const atlas = new Image();
atlas.src = new URL('./gems.webp', import.meta.url).href;
function sprite(n) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 192;
  const p = cv.getContext('2d');
  const [cx, cy, side] = [
    [314, 296, 600],
    [942, 300, 534],
    [314, 920, 598],
    [942, 922, 627],
  ][n];
  p.drawImage(atlas, cx - side / 2, cy - side / 2, side, side, 0, 0, 192, 192);
  const pixel = p.getImageData(0, 0, 192, 192);
  for (let i = 3; i < pixel.data.length; i += 4) {
    pixel.data[i] = (pixel.data[i] - 76) * 1.47;
  }
  p.putImageData(pixel, 0, 0);
  return cv;
}
let sprites;
$('#spin').disabled = $('#auto').disabled = true;
const cell = 150,
  loc = (i) => [105 + cell * (i % 6), 105 + cell * Math.floor(i / 6)];
function draw(arr, { angle = 0, hit = [], zoom = 1, drop, phase = 0, light = 0 } = {}) {
  const g = ctx;
  g.clearRect(0, 0, 960, 810);
  function rect(x, y, w, h, r, bg, border, lw = 2) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = bg;
    g.fill();
    if (border) {
      g.strokeStyle = border;
      g.lineWidth = lw;
      g.stroke();
    }
  }
  const trim = g.createLinearGradient(0, 0, 0, 795);
  for (const [n, c] of [
    [0, '#ffefb9'],
    [0.21, '#9c5514'],
    [0.46, '#ffe39a'],
    [0.72, '#8f4810'],
    [1, '#f4c665'],
  ])
    trim.addColorStop(n, c);
  rect(11, 11, 938, 788, 40, '#170e27', trim, 16);
  rect(22, 22, 916, 766, 31, '#07081e', '#ffe6a3', 3);
  for (const x of [28, 932])
    for (const y of [28, 782]) {
      g.save();
      g.translate(x, y);
      g.rotate(Math.PI / 4);
      rect(-19, -19, 38, 38, 4, '#8e431c', '#ffdc80', 4);
      rect(-12, -12, 24, 24, 3, '#08b1c3', '#ffdd86', 3);
      g.restore();
    }
  g.save();
  g.beginPath();
  g.roundRect(28, 28, 904, 754, 23);
  g.clip();
  for (let i = 0; i < 30; i++) {
    const [x, y] = loc(i),
      lit = hit.includes(i);
    const bg = g.createLinearGradient(0, y - 70, 0, y + 70);
    bg.addColorStop(0, lit ? '#724e39' : ring.includes(i) ? '#563451' : '#2b2b57');
    bg.addColorStop(0.53, lit ? '#be7448' : '#101334');
    bg.addColorStop(1, lit ? '#623657' : '#1d193c');
    rect(x - 73, y - 73, 146, 146, 13, bg, lit ? '#fff4ac' : '#514470', lit ? 6 : 2);
    if (lit) {
      g.shadowColor = colors[arr[i]];
      g.shadowBlur = 21;
      rect(x - 66, y - 66, 132, 132, 15, '#ffffff0f', colors[arr[i]], 4);
      g.shadowBlur = 0;
    }
  }
  for (let i = 0; i < 30; i++) {
    if (ring.includes(i) && angle) continue;
    const [x, y] = loc(i),
      s = hit.includes(i) ? zoom : 1;
    const falling = drop?.[i] || 0;
    const lift = falling
      ? cell * falling * (1 - phase) ** 3 +
        Math.max(0, Math.sin(((phase - 0.71) * Math.PI) / 0.29)) * 8 * (phase > 0.71)
      : 0;
    const size = 130 * s;
    g.globalAlpha = hit.length && !hit.includes(i) ? 0.46 : 1;
    if (size > 0) g.drawImage(sprites[arr[i]], x - size / 2, y - size / 2 - lift, size, size);
    g.globalAlpha = 1;
  }
  g.translate(480, 330);
  g.rotate(angle);
  if (angle) rect(-149, -149, 298, 298, 20, '#160f3f', trim, 5);
  if (angle)
    for (const i of ring) {
      const [x, y] = loc(i);
      g.drawImage(sprites[arr[i]], x - 545, y - 395, 130, 130);
    }
  if (!hit.length && !drop) {
    g.shadowColor = '#ff9c12';
    g.shadowBlur = 14;
    rect(-150, -150, 300, 300, 22, '#ffba2409', '#ffb62f', 10);
    rect(-148, -148, 296, 296, 21, 'transparent', '#fff6c4', 4);
    for (let j = 0; j < 4; j++) {
      g.rotate(Math.PI / 2);
      g.beginPath();
      g.moveTo(-160, -103);
      g.lineTo(-160, -160);
      g.lineTo(-103, -160);
      g.lineTo(-138, -138);
      g.fillStyle = '#ffdc80';
      g.fill();
    }
  }
  g.restore();
  if (light) {
    for (const i of hit) {
      const [x, y] = loc(i);
      for (let j = 0; j < 10; j++) {
        const a = j * 2.4 + i,
          r = light * (70 + j * 7);
        g.fillStyle = 'rgba(255,231,158,' + (1 - light) + ')';
        g.beginPath();
        g.arc(x + r * Math.sin(a), y + r * Math.cos(a), 7 * (1 - light), 0, Math.PI * 2);
        g.fill();
      }
    }
  }
}
let audio,
  enabled = false,
  round = 0,
  score = 0,
  locked = false,
  finished = false;
const seals = new Set(),
  reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
const fx = createEffects($('#effects'), board, reduce);
function tone(hz, duration, delay = 0, type = 'sine', gain = 0.1, end = hz) {
  if (!enabled || skip) return;
  const start = audio.currentTime + delay,
    o = audio.createOscillator(),
    g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(hz, start);
  o.frequency.exponentialRampToValueAtTime(end, start + duration);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.011);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  o.connect(g).connect(audio.destination);
  o.start(start);
  o.stop(start + duration);
}
$('#audio').onclick = () => {
  audio ??= new AudioContext();
  enabled = !enabled;
  if (enabled) audio.resume();
  else audio.suspend();
  $('#audio').textContent = enabled ? t('ปิดเสียง', 'Mute') : t('เปิดเสียง', 'Sound');
  tone(523, 0.3);
  tone(784, 0.5, 0.1);
};
let turbo = false;
let pending = 0;
let nextTurn = null;
let skip = false;
let endWait = null;
const vipStorage = 'solaris.relic.demo.stats.v1';
function readStats() {
  const record = { games: 0, eclipses: 0, best: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(vipStorage));
    for (const key of Object.keys(record)) {
      if (Number.isSafeInteger(saved?.[key]) && saved[key] >= 0) record[key] = saved[key];
    }
  } catch {}
  return record;
}
const stats = readStats();
function saveGame() {
  stats.games++;
  stats.best = Math.max(stats.best, score);
  if (seals.size === 3) stats.eclipses++;
  try {
    localStorage.setItem(vipStorage, JSON.stringify(stats));
  } catch {}
}
function renderBar() {
  const busy = locked || pending > 0;
  $('#spin').classList.toggle('stopping', busy);
  $('#spinText').textContent = busy
    ? t('หยุด', 'Stop')
    : finished
      ? t('เล่นใหม่', 'Replay')
      : t('หมุน', 'Spin');
  $('#spin').setAttribute(
    'aria-label',
    busy
      ? t('หยุด', 'Stop') + (pending ? t(' เหลือ ', ' · ') + pending + t(' ตา', ' turns') : '')
      : finished
        ? t('เล่นใหม่', 'Replay')
        : t('หมุนสุ่มหนึ่งตา', 'Spin one random turn'),
  );
  $('#remaining').hidden = pending === 0;
  $('#remaining').textContent = pending;
  $('#auto').disabled = !sprites || busy || finished;
  $('#vip').disabled = busy;
  $('#help').disabled = busy;
  for (const btn of document.querySelectorAll('.choice')) btn.disabled = busy;
}
$('#help').onclick = () => $('#rules').showModal();
$('#vip').onclick = () => {
  const stars = Math.min(3, stats.eclipses);
  $('#rank').textContent = [
    t('ผู้มาเยือน', 'Visitor'),
    t('ผู้ค้นพบ', 'Explorer'),
    t('ผู้พิทักษ์', 'Guardian'),
    t('จ้าวสุริยะ', 'Solar Master'),
  ][stars];
  $('.medals').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  $('#stats').textContent =
    t('จบแล้ว ', 'Games played ') +
    stats.games +
    t(' ชุด · สถิติสูงสุด ', ' · Best ') +
    stats.best +
    t(' แต้ม', ' pts');
  $('#nextRank').textContent =
    t('เปิดสุริยุปราคา ', 'Eclipses ') +
    stats.eclipses +
    t(' ครั้ง · ', ' · ') +
    (stars === 3
      ? t('ได้ดาวครบแล้ว', 'All stars earned')
      : t('เปิดอีกครั้งเพื่อเลื่อนระดับ', 'One more for the next rank'));
  $('#profile').showModal();
};
$('#turbo').onclick = () => {
  turbo = !turbo;
  $('#turbo').setAttribute('aria-pressed', String(turbo));
  $('#turbo').lastChild.textContent = turbo ? t('เทอร์โบ ×2', 'Turbo ×2') : t('เทอร์โบ', 'Turbo');
  tone(turbo ? 880 : 440, 0.12);
};
function randomTurn() {
  if (document.hidden) {
    stopAuto();
    return;
  }
  nextTurn = null;
  if (pending > 0) pending--;
  play(Math.random() < 0.5 ? -1 : 1);
}
function stopAuto() {
  clearTimeout(nextTurn);
  nextTurn = null;
  pending = 0;
  renderBar();
}
function clearAward() {
  for (const a of $('#award').getAnimations()) a.cancel();
}
function celebrate(label, points, duration) {
  if (reduce || skip) return;
  clearAward();
  const banner = $('#award');
  const value = document.createElement('b');
  value.textContent = '+' + points;
  banner.replaceChildren(label, value);
  banner.animate(
    [
      { opacity: 0, transform: 'translateY(10%) scale(.72)' },
      { opacity: 1, transform: 'translateY(0) scale(1.08)', offset: 0.2 },
      { opacity: 1, transform: 'scale(1)', offset: 0.32 },
      { opacity: 1, transform: 'scale(1.02)', offset: 0.78 },
      { opacity: 0, transform: 'translateY(-12%) scale(1.08)' },
    ],
    { duration, easing: 'ease-out' },
  );
}
function restart() {
  clearAward();
  pose('rest');
  document.querySelectorAll('main > i').forEach((spark) => spark.remove());
  fx.clear();
  round = score = 0;
  seals.clear();
  $('main').classList.remove('eclipse');
  show();
}
$('#spin').onclick = () => {
  if (locked || pending) {
    stopAuto();
    if (locked) {
      skip = true;
      clearAward();
      fx.clear();
      endWait?.();
    }
  } else if (finished) restart();
  else randomTurn();
};
$('#auto').onclick = () => {
  const choices = $('#counts');
  choices.replaceChildren();
  for (let count = 1; count <= levels.length - round; count++) {
    const btn = document.createElement('button');
    btn.textContent = count + t(' ตา', count === 1 ? ' turn' : ' turns');
    btn.onclick = () => {
      $('#autoplay').close();
      pending = count;
      randomTurn();
    };
    choices.append(btn);
  }
  $('#autoplay').showModal();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopAuto();
});
const msg = (s) => ($('#msg').textContent = s);
function impact(text) {
  msg(text);
  if (reduce || skip) return;
  $('#msg').animate(
    [
      { transform: 'scale(.9)' },
      { transform: 'scale(1.1)', color: '#fff9be', textShadow: '0 0 10px #ffb120' },
      { transform: 'scale(1)' },
    ],
    { duration: 420 },
  );
}
function hud() {
  $('#route').innerHTML = levels
    .map(
      (level, i) =>
        '<span class="' +
        (i === round ? 'active' : i < round ? 'past' : '') +
        '">' +
        t('ตา ', 'Turn ') +
        (i + 1) +
        ' ' +
        [level.l, level.r]
          .map((path) => {
            const n = path[0].color;
            return (
              '<b style="color:' +
              colors[n] +
              '" aria-label="' +
              names[n] +
              '">' +
              signs[n] +
              '</b>'
            );
          })
          .join('') +
        '</span>',
    )
    .join('');
  $('#round').textContent = round + 1 + '/3';
  $('#points').textContent = score;
  $('#seals').innerHTML = signs
    .slice(0, 3)
    .map(
      (s, i) =>
        '<span aria-label="' +
        names[i] +
        (seals.has(i) ? t(' เก็บแล้ว', ' earned') : t(' ยังขาด', ' missing')) +
        '" class="' +
        (seals.has(i) ? 'lit' : '') +
        '" style="color:' +
        colors[i] +
        '">' +
        (seals.has(i) ? s : '·') +
        '</span>',
    )
    .join('');
}
const total = (steps) => steps.reduce((n, k) => n + k.points, 0);
function show() {
  const level = levels[round];
  draw(level.b);
  hud();
  locked = false;
  finished = false;
  skip = false;
  msg(
    round === 0
      ? t('หมุนกรอบทองให้ติดกัน 5 ชิ้นขึ้นไป', 'Turn the dial to match 5 or more')
      : round === 1
        ? t('เลือกตราที่ขาด หรือเก็บแต้มจากคอมโบ', 'New seal or combo points?')
        : t('หมุนครั้งสุดท้าย', 'Last turn'),
  );
  $('.actions').innerHTML = '';
  for (const d of [-1, 1]) {
    const btn = document.createElement('button'),
      path = d === -1 ? level.l : level.r,
      n = path[0].color;
    btn.className = 'choice';
    btn.innerHTML =
      (d === -1 ? t('↶ หมุนซ้าย', '↶ Left') : t('↷ หมุนขวา', '↷ Right')) +
      '<small style="color:' +
      colors[n] +
      '">' +
      signs[n] +
      ' ' +
      names[n] +
      ' · +' +
      total(path) +
      '</small>';
    btn.onclick = () => play(d);
    $('.actions').append(btn);
  }
  renderBar();
  if (pending > 0) nextTurn = setTimeout(randomTurn, turbo ? 300 : 650);
}
function tween(duration, cb) {
  return new Promise((resolve) => {
    const start = performance.now();
    const speed = turbo ? 2 : 1;
    function frame(now) {
      const p = reduce || skip ? 1 : Math.min(1, ((now - start) * speed) / duration);
      cb(p);
      if (p < 1) requestAnimationFrame(frame);
      else resolve();
    }
    requestAnimationFrame(frame);
  });
}
function wait(ms) {
  if (skip) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      endWait = null;
      resolve();
    };
    const timer = setTimeout(done, (reduce ? 130 : ms) / (turbo ? 2 : 1));
    endWait = done;
  });
}
async function play(dir) {
  if (!sprites || locked || finished || nextTurn !== null) return;
  locked = true;
  skip = false;
  renderBar();
  const level = levels[round],
    steps = dir === -1 ? level.l : level.r;
  pose('turn', dir);
  tone(750, 0.09, 0, 'triangle', 0.045, 230);
  tone(540, 0.06, turbo ? 0.08 : 0.16, 'triangle', 0.04, 180);
  tone(85, 0.28, 0, 'triangle', 0.11, 395);
  msg(t('กำลังหมุนวงแหวน', 'Turning the dial'));
  await tween(370, (t) => draw(level.b, { angle: ((dir * Math.PI) / 2) * (1 - (1 - t) ** 3) }));
  let b = rotate(level.b, dir);
  for (const [i, step] of steps.entries()) {
    const hit = step.hit;
    if (i === 0) seals.add(step.color);
    score += step.points;
    hud();
    const note = [440, 554.37, 659.26, 830.61][step.color];
    tone(152, 0.34, 0, 'sine', 0.23, 45);
    tone(note, 0.46, 0.04, 'triangle');
    tone(note * 1.5, 0.44, 0.12);
    if (!skip) {
      const speed = turbo ? 2 : 1;
      if (i) {
        pose('combo');
        celebrate('COMBO ×2', step.points, 845 / speed);
        tone(1174, 0.6, 0.23);
        fx.celebration(board, colors[step.color], speed);
      } else {
        pose('match');
        fx.collect(hit, $('#seals').children[step.color], colors[step.color], speed);
      }
    }
    impact(
      (i ? t('คอมโบ ×2', 'Combo ×2') : t('ตรา', 'Seal · ') + names[step.color]) +
        '   +' +
        step.points +
        t(' แต้ม', ' pts'),
    );
    draw(b, { hit });
    await wait(300);
    await tween(320, (p) =>
      draw(b, { hit, zoom: Math.max(0, 1 + 0.19 * Math.sin(Math.PI * 2 * p) - p * p), light: p }),
    );
    b = step.next;
    await tween(320, (phase) => draw(b, { drop: step.offset, phase }));
  }
  await wait(320);
  if (round < 2) {
    round++;
    show();
    return;
  }
  finished = true;
  if (seals.size === 3) {
    $('main').classList.add('eclipse');
    score += 220;
    hud();
    if (!reduce && !skip) {
      fx.celebration($('#sun'), '#62fff0', 0.85);
      const panel = $('main');
      panel.animate(
        [
          { transform: 'translateY(0)' },
          { transform: 'translateY(3px)' },
          { transform: 'translateY(-2px)' },
          { transform: 'translateY(0)' },
        ],
        { duration: 180 },
      );
      for (let k = 0; k < 45; k++) {
        const spark = document.createElement('i');
        const a = k * 2.39,
          dist = 110 + Math.random() * 290;
        spark.style.cssText =
          'position:absolute;z-index:4;pointer-events:none;top:19%;left:50%;width:4px;height:7px;background:' +
          (k % 2 ? '#fff1a8' : '#58ffed');
        panel.append(spark);
        spark.animate(
          [
            { opacity: 0, transform: 'translate(0px,0px)' },
            { opacity: 1, offset: 0.15 },
            {
              opacity: 0,
              transform:
                'translate(' +
                Math.sin(a) * dist +
                'px,' +
                Math.cos(a) * dist +
                'px) rotate(360deg)',
            },
          ],
          { duration: 950 + Math.random() * 650, easing: 'ease-out', fill: 'both' },
        ).onfinish = () => spark.remove();
      }
    }
    if (!skip) pose('eclipse');
    celebrate('ECLIPSE', 220, 1860);
    for (const [i, n] of [220, 330, 440, 554.37, 659.26, 880].entries())
      tone(n, 1.45, i * 0.094, 'triangle', 0.125);
    tone(195, 0.8, 0, 'sine', 0.24, 42);
    impact(t('สุริยุปราคา +220  •  รวม ', 'Eclipse +220  •  Total ') + score + t(' แต้ม', ' pts'));
  } else
    msg(
      t('เก็บได้ ', 'Collected ') +
        seals.size +
        t('/3 ตรา  •  รวม ', '/3 seals  •  Total ') +
        score +
        t(' แต้ม', ' pts'),
    );
  locked = false;
  skip = false;
  pending = 0;
  saveGame();
  $('.actions').innerHTML =
    '<button class="choice">' + t('ลองอีกเส้นทาง', 'Try a different path') + '</button>';
  $('.choice').onclick = restart;
  renderBar();
}
addEventListener('keydown', (e) => {
  if (!$('dialog[open]') && !e.repeat && ['ArrowLeft', 'ArrowRight'].includes(e.key))
    play(e.key === 'ArrowLeft' ? -1 : 1);
});
window.addEventListener('pagehide', (event) => {
  stopAuto();
  if (!event.persisted) audio?.close();
});
atlas
  .decode()
  .then(() => {
    sprites = colors.map((_, i) => sprite(i));
    $('#spin').disabled = false;
    show();
  })
  .catch(() => msg(t('โหลดอัญมณีไม่สำเร็จ กรุณาโหลดใหม่', 'Could not load gems. Please reload.')));
