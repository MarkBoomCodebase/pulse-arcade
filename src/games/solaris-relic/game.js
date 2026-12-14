import { owl } from './owl.js';
import { createEffects } from './effects.js';
import { spin, bets, multipliers, opening, paytable } from './engine.ts';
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

const fmt = (n) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
if (en) {
  document.documentElement.lang = 'en';
  $('#exit').ariaLabel = 'Back to lobby';
  $('#audio').textContent = 'Sound';
  $('#board').ariaLabel = 'Six reels of gems, five rows';
  $('nav').ariaLabel = 'Game controls';
  $('.ladder').ariaLabel = 'Cascade multiplier';
  $('#minus').ariaLabel = 'Decrease bet';
  $('#plus').ariaLabel = 'Increase bet';
  $('#credits label').firstChild.textContent = 'Credits ';
  for (const [id, label] of Object.entries({
    stake: 'Bet',
    winLabel: 'Win',
    fundTitle: 'Demo credits',
    vip: 'VIP',
    turbo: 'Turbo',
    auto: 'Auto',
    help: 'Rules',
    vipTitle: 'VIP Card',
    autoTitle: 'Auto spin',
    ruleTitle: 'How to play',
  })) {
    $('#' + id).lastChild.textContent = label;
  }
  document
    .querySelectorAll('form button:not(#refill)')
    .forEach((el) => (el.textContent = el.closest('#autoplay') ? 'Cancel' : 'Back to game'));
}
$('#refill').textContent = t('เติมฟรี +5,000', 'Free +5,000');
const payouts = paytable
  .map((v, i) => 5 + i + (i === 5 ? '+' : '') + ' → ×' + (v / 100).toFixed(2))
  .join('   ·   ');
const rules = [
  t(
    'กด SPIN หรือ Space เพื่อหมุนทั้ง 6 รีล ใช้เครดิตทดลองตามเดิมพันหนึ่งครั้งต่อรอบ',
    'Spin all six reels with SPIN or Space. One demo bet per spin.',
  ),
  t(
    'อัญมณีชนิดเดียวกันติดกันแนวตั้งหรือแนวนอนตั้งแต่ 5 ชิ้นจ่ายตามขนาดกลุ่ม คูณด้วยเดิมพัน',
    'Groups of 5 or more matching gems connected horizontally or vertically pay the following multiples of your bet.',
  ),
  payouts,
  t(
    'ทุกกลุ่มจ่ายแยกกันก่อนตกเติม ตัวคูณเพิ่มจาก ×1 ถึง ×5 ต่อเนื่องในรอบเดียว ชนะรวมตั้งแต่ 2, 5 และ 10 เท่าของเดิมพันเปิดฉาก BIG, MEGA และ ECLIPSE ตามลำดับ หยุดเพื่อข้ามภาพและยกเลิกออโต้',
    'Groups pay separately, then refill. Each cascade raises the multiplier up to ×5. Total wins of 2×, 5× and 10× the bet trigger BIG, MEGA and ECLIPSE. Stop skips the animation and cancels auto.',
  ),
];
document.querySelectorAll('#rules p').forEach((el, i) => (el.textContent = rules[i]));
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
function draw(arr, { reels, hit = [], zoom = 1, drop, phase = 0, light = 0 } = {}) {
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
    bg.addColorStop(0, lit ? '#724e39' : '#2b2b57');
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
    if (reels) break;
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
  if (reels) {
    for (const { col, strip, distance, blur } of reels) {
      const base = Math.floor(distance);
      const x = 105 + 150 * col;
      for (let row = -1; row < 5; row++) {
        const sprite = sprites[strip[base - row + 5]];
        const y = 105 + 150 * (row + distance - base);
        if (blur > 0.02) {
          g.globalAlpha = blur * 0.35;
          g.drawImage(sprite, x - 61, y - 140, 122, 216);
          g.drawImage(sprite, x - 61, y - 102, 122, 211);
        }
        g.globalAlpha = 1 - 0.43 * blur;
        g.drawImage(sprite, x - 65, y - 65 - blur * 24, 130, 130 + blur * 48);
      }
      g.globalAlpha = 1;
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
  enabled = false;
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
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

let wallet = null,
  locked = false,
  betIndex = bets.indexOf(10),
  idleBoard = opening;
let balance = 0;
const ladder = $('.ladder');
for (const m of multipliers) {
  const chip = document.createElement('span');
  chip.textContent = '×' + m;
  ladder.append(chip);
}
function highlight(multiplier) {
  for (const [i, el] of [...ladder.children].entries())
    el.classList.toggle('active', multipliers[i] === multiplier);
}
const msg = (text) => ($('#msg').textContent = text);
const bet = () => bets[betIndex];
const statsKey = 'solaris.slot.stats.v1';
function readStats() {
  const stats = { games: 0, eclipses: 0, best: 0 };
  try {
    const data = JSON.parse(localStorage.getItem(statsKey));
    for (const k of Object.keys(stats))
      if (Number.isFinite(data?.[k]) && data[k] >= 0) stats[k] = data[k];
  } catch {}
  return stats;
}
const stats = readStats();
function saveStats(result) {
  stats.games++;
  if (result.winTier === 'EUPHORIA') stats.eclipses++;
  stats.best = Math.max(stats.best, result.totalWin);
  try {
    localStorage.setItem(statsKey, JSON.stringify(stats));
  } catch {}
}
function updateBar() {
  const busy = locked || pending > 0;
  const ready = !!wallet && !!sprites;
  $('#spin').disabled = !ready;
  $('#spin').classList.toggle('stopping', busy);
  $('#spinText').textContent = busy ? t('หยุด', 'Stop') : 'SPIN';
  $('#remaining').hidden = !pending;
  $('#remaining').textContent = pending;
  for (const id of ['vip', 'auto', 'help', 'credits']) $('#' + id).disabled = busy || !ready;
  $('#minus').disabled = busy || betIndex === 0;
  $('#plus').disabled = busy || betIndex === bets.length - 1;
  $('#bet').textContent = fmt(bet());
  $('#balance').textContent = fmt(balance);
}
function showFunds(low = false) {
  $('#summary').textContent =
    (low ? t('เครดิตไม่พอ · ', 'Insufficient credits · ') : '') +
    t('คงเหลือ ', 'Balance ') +
    fmt(balance);
  const list = $('#history');
  list.replaceChildren();
  for (const item of wallet
    .getSnapshot()
    .history.filter((e) => e.gameId === 'solaris-relic')
    .slice(0, 8)) {
    const li = document.createElement('li');
    li.textContent = t('เดิมพัน ', 'Bet ') + fmt(item.bet);
    const amount = document.createElement('strong');
    amount.textContent = t('ชนะ ', 'Win ') + fmt(item.totalWin);
    li.append(amount);
    list.append(li);
  }
  if (!$('#funds').open) $('#funds').showModal();
}
function connect(provider) {
  if (wallet || !provider?.isDemo) return;
  wallet = provider;
  balance = wallet.getSnapshot().balance;
  const unsubscribe = wallet.subscribe((snapshot) => {
    balance = snapshot.balance;
    if (!locked) updateBar();
  });
  window.addEventListener('pagehide', (e) => {
    if (!e.persisted) unsubscribe();
  });
  updateBar();
}
if (parent === window) {
  import('../../core/wallet.ts').then((m) => connect(m.demoWallet));
} else {
  window.addEventListener('solaris:wallet', (event) => connect(event.detail), { once: true });
}
$('#refill').onclick = async () => {
  $('#refill').disabled = true;
  try {
    await wallet.topUpDemo();
    $('#funds').close();
    msg(t('เติมเครดิตทดลองแล้ว', 'Demo credits added'));
  } finally {
    $('#refill').disabled = false;
  }
};
$('#credits').onclick = () => showFunds();
$('#minus').onclick = () => {
  if (betIndex > 0) betIndex--;
  updateBar();
};
$('#plus').onclick = () => {
  if (betIndex < bets.length - 1) betIndex++;
  updateBar();
};
$('#help').onclick = () => $('#rules').showModal();
$('#vip').onclick = () => {
  const stars = Math.min(3, stats.eclipses);
  $('#rank').textContent = t(
    ['ผู้มาเยือน', 'ผู้ค้นพบ', 'ผู้พิทักษ์', 'จ้าวสุริยะ'],
    ['Visitor', 'Explorer', 'Guardian', 'Solar Master'],
  )[stars];
  $('.medals').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  $('#stats').textContent =
    t('หมุนแล้ว ', 'Spins ') + stats.games + t(' · ชนะสูงสุด ', ' · Best win ') + fmt(stats.best);
  $('#nextRank').textContent =
    'Eclipse × ' +
    stats.eclipses +
    t(' · ครบ 3 ครั้ง รับดาวเต็ม', ' · Earn all stars with 3 Eclipses');
  $('#profile').showModal();
};
$('#turbo').onclick = () => {
  turbo = !turbo;
  $('#turbo').setAttribute('aria-pressed', String(turbo));
  $('#turbo').lastChild.textContent = t('เทอร์โบ', 'Turbo') + (turbo ? ' ×2' : '');
  tone(turbo ? 880 : 440, 0.12);
};
function cancelAuto() {
  clearTimeout(nextTurn);
  nextTurn = null;
  pending = 0;
  updateBar();
}
function stop() {
  cancelAuto();
  if (locked) {
    skip = true;
    endWait?.();
    fx.clear();
  }
}
$('#spin').onclick = () => (locked || pending ? stop() : play());
$('#auto').onclick = () => {
  $('#autoplay p').textContent =
    t('เลือกจำนวนรอบ เดิมพันรอบละ ', 'Choose spin count. Bet per spin ') + fmt(bet());
  $('#autoplay p:last-of-type').textContent = t(
    'กดหยุดเพื่อยกเลิกรอบที่เหลือ ออโต้หยุดเมื่อเครดิตไม่พอ',
    'Stop cancels remaining spins. Auto stops when credits run out.',
  );
  $('#counts').replaceChildren();
  for (const count of [5, 10, 20, 50]) {
    const btn = document.createElement('button');
    btn.textContent = count;
    btn.onclick = () => {
      $('#autoplay').close();
      pending = count - 1;
      play();
    };
    $('#counts').append(btn);
  }
  $('#autoplay').showModal();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) cancelAuto();
});
window.addEventListener('pagehide', (event) => {
  stop();
  if (!event.persisted) audio?.close();
});
addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || $('dialog[open]') || e.target.closest?.('button')) return;
  e.preventDefault();
  if (!e.repeat) $('#spin').click();
});
function tween(ms, drawFrame) {
  return new Promise((resolve) => {
    const start = performance.now(),
      duration = ms / (turbo ? 2 : 1);
    function update(now) {
      const t = reduce || skip ? 1 : Math.min(1, Math.max(0, now - start) / duration);
      drawFrame(t);
      if (t === 1) resolve();
      else requestAnimationFrame(update);
    }
    update(start);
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
    const timer = setTimeout(done, (reduce ? Math.min(240, ms) : ms) / (turbo ? 2 : 1));
    endWait = done;
  });
}
// A strip begins on the old column and lands on the already settled outcome.
// The intermediate symbols are visual only and never enter the payout calculation.
function roll(next) {
  const reels = Array.from({ length: 6 }, (_, col) => {
    const turns = 12 + col * 2;
    const strip = Array.from({ length: turns + 8 }, () => Math.floor(Math.random() * 4));
    for (let row = 0; row < 5; row++) {
      strip[5 - row] = idleBoard[row * 6 + col];
      strip[turns + 5 - row] = next[row * 6 + col];
    }
    return { col, turns, strip, distance: 0, blur: 0, landed: false };
  });
  return tween(1360, (p) => {
    for (const reel of reels) {
      const end = 760 + reel.col * 120;
      const u = Math.min(1, (p * 1360) / end);
      const travel = u < 0.8 ? u / 0.9 : 1 - (1 - u) ** 2 / 0.36;
      reel.distance =
        reel.turns * travel + (u > 0.9 ? 0.115 * Math.sin((u - 0.9) * Math.PI * 10) : 0);
      reel.blur = Math.max(0, Math.min(1, 10 * u, 6 * (1 - u)));
      if (u === 1 && !reel.landed) {
        reel.landed = true;
        if (!reduce) tone(240 + reel.col * 47, 0.15, 0, 'triangle', 0.12, 94);
      }
    }
    draw(next, { reels });
  });
}

const award = $('#award');
const stage = $('main');
function impact(power) {
  if (reduce || skip) return;
  const shift = (x, y) => ({ translate: x * power + 'px ' + y * power + 'px' });
  stage.animate(
    [
      shift(0, 0),
      shift(-1, 0.6),
      shift(0.85, -0.85),
      shift(-0.5, 0.35),
      shift(0.3, 0.15),
      shift(0, 0),
    ],
    { duration: 170 + power * 14 },
  );
}
async function cascade(result) {
  let current = result.initial,
    won = 0;
  for (const [i, step] of result.steps.entries()) {
    if (skip) break;
    const { hit, groups, gain, multiplier, next, offset } = step;
    highlight(multiplier);
    won += gain;
    $('#win').textContent = fmt(won);
    msg(t('คอมโบ ', 'Combo ') + (i + 1) + '  ×' + multiplier + '  ·  +' + fmt(gain));
    draw(current, { hit });
    pose(i ? 'combo' : 'match');
    const hz = 392 * 2 ** (Math.min(i, 8) / 6);
    tone(154, 0.27, 0, 'triangle', 0.25, 40);
    tone(hz, 0.24, 0, 'sine', 0.09, hz * 1.04);
    tone(hz * 1.5, 0.36, 0.08, 'triangle', 0.12);
    const pace = i >= 4 ? 1.4 : 1;
    await wait(190 / pace);
    if (skip) break;
    impact(0.9 + multiplier * 0.48);
    for (const group of groups)
      fx.collect(
        group,
        ladder.children[multiplier - 1],
        colors[current[group[0]]],
        (turbo ? 2 : 1) * pace,
      );
    await tween(215 / pace, (p) =>
      draw(current, { hit, zoom: 1 - p * p + 0.2 * Math.sin(Math.PI * p), light: p }),
    );
    if (skip) break;
    current = next;
    await tween(265 / pace, (phase) => draw(current, { drop: offset, phase }));
  }
}
async function celebrate(result) {
  const tier = ['COMBO', 'BIG', 'MEGA', 'EUPHORIA'].indexOf(result.winTier);
  const speed = turbo ? 2 : 1;
  stage.classList.toggle('eclipse', tier === 3);
  pose(['match', 'combo', 'mega', 'eclipse'][tier]);
  award.dataset.tier = String(tier);
  msg(t('ชนะรวม ', 'Total win ') + fmt(result.totalWin) + t(' เครดิต', ' credits'));
  fx.finale(tier, speed);
  impact(2 + tier * 1.7);
  tone(170, 0.46, 0, 'triangle', 0.29, 43);
  const notes = [392, 494, 587, 784, 988, 1175, 1568, 1175, 1568, 1976, 2349];
  for (let i = 0; i < 3 + tier * 2; i++) {
    const delay = (i * 0.087) / speed;
    tone(notes[i], 0.41, delay, 'triangle', 0.105);
    if (tier > 0) tone(notes[i] / 4, 0.56, delay, 'sine', 0.115);
  }
  const amount = $('#award b');
  $('#award span').textContent = ['WIN', 'BIG WIN', 'MEGA WIN', 'ECLIPSE'][tier];
  function paint(p) {
    const enter = Math.min(1, p * 7);
    const exit = Math.max(0, (p - 0.89) / 0.11);
    const scale = 0.58 + 0.42 * enter + 0.19 * Math.sin(Math.PI * enter) - 0.09 * exit;
    award.style.transform = 'scale(' + scale + ')';
    award.style.opacity = String(enter * (1 - exit));
    amount.textContent = fmt(result.totalWin * (1 - (1 - Math.min(1, p / 0.62)) ** 3));
  }
  if (reduce) {
    paint(0.8);
    await wait(720);
  } else await tween([900, 1780, 2370, 3040][tier], paint);
}
async function play() {
  if (locked || !wallet || !sprites) return;
  const stake = bet();
  if (balance < stake) {
    cancelAuto();
    showFunds(true);
    return;
  }
  locked = true;
  skip = false;
  fx.clear();
  stage.classList.remove('eclipse');
  highlight(1);
  updateBar();
  $('#win').textContent = fmt(0);
  const before = balance;
  let result;
  try {
    const outcome = spin(stake);
    const snapshot = wallet.settleDemoSpin({
      id: crypto.randomUUID?.() ?? 'solar-' + Date.now() + '-' + Math.random(),
      gameId: 'solaris-relic',
      timestamp: Date.now(),
      bet: stake,
      totalWin: outcome.totalWin,
      maxMultiplier: outcome.maxMultiplier,
      winTier: outcome.winTier,
      triggeredFreeSpins: false,
    });
    result = outcome;
    balance = snapshot.balance;
    saveStats(result);
    $('#balance').textContent = fmt(before - stake);
    msg(t('กำลังหมุน…', 'Spinning…'));
    pose('turn');
    tone(72, 0.56, 0, 'triangle', 0.2, 310);
    await roll(result.initial);
    await cascade(result);
    draw(result.board);
    if (!skip && result.totalWin > stake) await celebrate(result);
  } catch (error) {
    console.error('Solaris spin', error);
    cancelAuto();
    if (!result) msg(t('เริ่มรอบไม่ได้ · กรุณาลองอีกครั้ง', 'Spin unavailable. Try again.'));
  } finally {
    award.style.opacity = '0';
    if (result) {
      idleBoard = result.board;
      highlight(result.maxMultiplier);
      $('#win').textContent = fmt(result.totalWin);
      const net = Math.round((result.totalWin - stake) * 100) / 100;
      msg(
        t('รับ ', 'Payout ') +
          fmt(result.totalWin) +
          t('  ·  สุทธิ ', '  ·  Net ') +
          (net > 0 ? '+' : '') +
          fmt(net),
      );
    }
    if (skip) {
      pose('rest');
      fx.clear();
    }
    locked = false;
    skip = false;
    updateBar();
    draw(idleBoard);
    if (pending > 0)
      nextTurn = setTimeout(
        () => {
          nextTurn = null;
          pending--;
          play();
        },
        turbo ? 320 : 740,
      );
  }
}
updateBar();
atlas
  .decode()
  .then(() => {
    sprites = colors.map((_, n) => sprite(n));
    draw(opening);
    highlight(1);
    msg(t('เชื่อมอัญมณีเหมือนกัน 5 ชิ้นขึ้นไป', 'Match 5 or more connected gems'));
    updateBar();
  })
  .catch((error) => {
    console.error('Solaris assets', error);
    msg(t('โหลดภาพไม่สำเร็จ กรุณารีเฟรช', 'Could not load gems. Please reload.'));
  });
