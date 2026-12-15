import type { StageFrame } from './BangkokAfterdarkGame';
import { recordRound } from './account';
import { bets, draw, fresh, lines, names, rates, resolve, settle, type Wallet } from './engine';
import { createScene } from './scene';
import { toggleSound, silence, beat, hit, fanfare, release } from './sound';
const $ = (q: string) => document.querySelector<HTMLElement>(q)!;
const btn = (id: string) => $(id) as HTMLButtonElement;
const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pulse = (window.frameElement as StageFrame | null)?.pulse;
if (!pulse) {
  location.replace('/play/bangkok-afterdark');
  throw new Error('Open this game through Pulse Arcade');
}
const { wallet: provider, onExitToHub } = pulse;
const key = 'pulse_arcade_bangkok_progress_v1';
$('#lobby').ariaLabel = pulse.locale === 'th' ? 'กลับล็อบบี้' : 'Return to lobby';
$('#lobby').onclick = onExitToHub;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const modal = document.querySelector('dialog')!;
function read(): Wallet {
  try {
    const w = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (
      w &&
      [w.rounds, w.free, w.last, w.best].every((n) => Number.isFinite(n) && n >= 0) &&
      Number.isInteger(w.free) && w.free <= 5 &&
      bets.includes(w.stake)
    ) {
      resolve(w.board, w.stake);
      return w;
    }
  } catch {}
  return fresh();
}
let wallet = read(),
  fx = !reduced,
  turbo = false,
  busy = false,
  skip = false,
  remaining = 0,
  timer = 0;
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ ...wallet, balance: undefined }));
  } catch {}
}
let scene: Awaited<ReturnType<typeof createScene>>;
function message(text: string) {
  $('#msg').textContent = text;
}
function idle() {
  message(
    wallet.free ? 'NIGHT RIDE  •  เหลือ ' + wallet.free + ' ฟรีสปิน  ×2' : '3 SCATTER  รับ 5 ฟรีสปิน  ×2',
  );
}
function controls() {
  const active = busy || remaining > 0;
  for (const id of ['#vip', '#credit', '#help', '#auto', '#preview']) btn(id).disabled = active;
  for (const id of ['#minus', '#plus'])
    btn(id).disabled = active || !!wallet.free || wallet.stake === (id === '#minus' ? bets[0] : bets.at(-1));
  $('#bet').textContent = fmt(wallet.stake);
  $('#balance').textContent = fmt(wallet.balance);
  $('#win').textContent = fmt(wallet.last);
  $('#spinText').textContent = active ? 'หยุด' : wallet.free ? 'FREE' : 'SPIN';
  $('#spin').classList.toggle('busy', active);
  $('#remain').hidden = !(remaining || wallet.free);
  $('#remain').textContent = String(remaining || wallet.free);
  $('#fx').setAttribute('aria-pressed', String(fx));
  scene.night(wallet.free > 0);
}
function dialog(title: string, body: string, choices: [string, () => void][] = []) {
  $('h2').textContent = title;
  const content = $('#content');
  content.innerHTML = body;
  for (const [label, action] of choices) {
    const el = document.createElement('button');
    el.textContent = label;
    el.onclick = () => {
      modal.close();
      action();
    };
    content.append(el);
  }
  modal.showModal();
}
function credits(low = false) {
  dialog(
    low ? 'เครดิตไม่พอ' : 'เครดิตทดลอง',
    '<p>คงเหลือ <strong>' +
      fmt(wallet.balance) +
      '</strong> เครดิต</p><p>ใช้เล่นในเดโมนี้เท่านั้น ไม่มีมูลค่าเงินจริง</p>',
    [
      [
        'เติมฟรี +5,000',
        async () => {
          wallet.balance = (await provider.topUpDemo(5000)).balanceAfter;
          controls();
          idle();
        },
      ],
    ],
  );
}
function rules() {
  const rows = rates
    .map((p, i) =>
      p.length
        ? '<tr><td>' + names[i] + '</td>' + p.map((n) => '<td>×' + n / 100 + '</td>').join('') + '</tr>'
        : '',
    )
    .join('');
  dialog(
    'กติกา',
    '<p>กด SPIN หรือ Space เพื่อหมุนทั้ง 5 รีล รับรางวัลเมื่อรูปเดียวกันเรียงจากซ้าย 3 ตัวขึ้นไปตามเส้นจ่าย เลือกรางวัลสูงสุดต่อเส้น แล้วรวมทุกเส้น</p>' +
      '<p><strong>เสือ WILD</strong> แทนได้ทุกตัวยกเว้นยักษ์</p><p><strong>ยักษ์ SCATTER</strong> 3 ตัวขึ้นไปที่ใดก็ได้ เปิด NIGHT RIDE 5 ฟรีสปิน รับรางวัล ×2 ล็อกเดิมพันเดิมจนจบและไม่ต่อรอบซ้ำ</p>' +
      '<table><tr><th>เดิมพัน</th><th>3 ตัว</th><th>4 ตัว</th><th>5 ตัว</th></tr>' +
      rows +
      '</table>' +
      '<p>กดหยุดเพื่อข้ามภาพและยกเลิกออโต้ ผลที่บันทึกไว้จะคงเดิม</p><details><summary>ดู 20 เส้นจ่าย</summary><p>1 = บน • 2 = กลาง • 3 = ล่าง</p>' +
      lines.map((r, i) => '#' + (i + 1) + '　' + r.map((n) => n + 1).join(' — ')).join('<br>') +
      '</details>',
  );
}
function cancel() {
  remaining = 0;
  clearTimeout(timer);
  if (busy) {
    skip = true;
    silence();
    scene.finish();
    scene.clear();
  } else controls();
}
async function wait(ms: number, drawFrame: (p: number) => void = () => {}) {
  if (skip) return;
  if (reduced) {
    drawFrame(1);
    await scene.run(Math.min(ms, 300), () => {});
    return;
  }
  await scene.run(ms / (turbo ? 2 : 1), drawFrame);
}
async function prize(title: string, total: number, detail: string, tier: number) {
  if (skip) return;
  const el = $('#prize');
  el.hidden = false;
  $('#caption').textContent = title;
  $('#detail').textContent = detail;
  scene.fire(tier, []);
  fanfare(tier, turbo);
  await wait(1250 + tier * 525, (p) => {
    scene.react(total === -1 ? 'bonus' : tier === 3 ? 'afterdark' : tier === 2 ? 'mega' : 'big', p);
    const t = reduced ? 0.8 : p;
    const enter = Math.min(1, t * 6);
    const scale = 0.54 + 0.46 * enter + 0.15 * Math.sin(enter * Math.PI);
    el.style.transform = 'scale(' + scale + ')';
    el.style.opacity = String(Math.min(enter, (1 - t) * 9));
    $('#amount').textContent =
      total === -1 ? '5 ฟรีสปิน' : fmt(total * (1 - (1 - Math.min(1, t / 0.57)) ** 3));
  });
  el.hidden = true;
}
function describe(board: number[]) {
  $('#reels').ariaLabel = Array.from(
    { length: 5 },
    (_, i) =>
      'รีล ' +
      (i + 1) +
      ' ' +
      board
        .slice(i * 3, i * 3 + 3)
        .map((v) => names[v])
        .join(' '),
  ).join(', ');
}
// Scripted demonstrations rotate through all four gestures. These never settle a spin.
const previews = [
  [6, 2, 7, 4, 2, 1, 8, 0, 3, 5, 2, 6, 7, 2, 8],
  [6, 4, 7, 3, 4, 1, 8, 4, 3, 5, 4, 6, 7, 4, 8],
  [6, 3, 7, 4, 3, 1, 8, 3, 4, 5, 3, 6, 7, 2, 8],
  [4, 1, 7, 0, 1, 6, 8, 3, 1, 4, 8, 6, 2, 8, 6],
];
let previewIndex = 0;
async function play(preview = false) {
  if (busy) return;
  const before = wallet;
  const fee = before.free ? 0 : before.stake;
  if (!preview && fee > before.balance) {
    cancel();
    credits(true);
    return;
  }
  const outcome = preview ? resolve(previews[previewIndex], 10) : null;
  if (preview) previewIndex = (previewIndex + 1) % previews.length;
  const debit = outcome ? null : settle(before, draw());
  const result = outcome ?? debit!.result;
  busy = true;
  skip = false;
  if (debit) {
    try {
      const balance = await recordRound(provider, fee, result);
      wallet = { ...debit.next, balance };
      save();
    } catch {
      busy = false;
      remaining = 0;
      wallet.balance = await provider.getBalance();
      controls();
      message('ทำรายการไม่สำเร็จ กรุณาตรวจสอบยอดเครดิต');
      return;
    }
  }
  controls();
  scene.night(before.free > 0);
  scene.clear();
  $('#balance').textContent = fmt(before.balance - (preview ? 0 : fee));
  $('#win').textContent = fmt(0);
  message(preview ? 'ตัวอย่าง • ไม่มีผลต่อเครดิต' : before.free ? 'NIGHT RIDE  •  ฟรีสปิน ×2' : 'กำลังหมุน…');
  try {
    beat(turbo);
    if (!reduced)
      await scene.spin(before.board, result.board, turbo ? 720 : 1450, (i) => {
        if (!skip) hit(i);
      });
    scene.show(result.board);
    describe(result.board);
    $('#win').textContent = fmt(preview ? before.last : result.win);
    if (!skip && (result.hits.length || result.bonus)) {
      if (!preview)
        message(
          result.bonus
            ? 'SCATTER  ×' + result.masks.length
            : 'ชนะ ' + result.hits.length + ' เส้น  •  ' + fmt(result.win) + ' เครดิต',
        );
      scene.fire(0, result.hits.flatMap((h) => h.cells).concat(result.masks));
      hit(5);
      await wait(820 + Math.min(5, result.hits.length - 1) * 225, (p) => scene.light(result, p));
      if (result.tier)
        await prize(
          ['', 'BIG WIN', 'MEGA WIN', 'AFTERDARK'][result.tier],
          result.win,
          preview
            ? 'ตัวอย่าง ×' + result.win / 10
            : '×' + Number((result.win / before.stake).toFixed(2)) + ' ของเดิมพัน',
          result.tier,
        );
      if (result.bonus) await prize('NIGHT RIDE', -1, 'รางวัลทุกเส้น ×2', 2);
    }
  } finally {
    $('#prize').hidden = true;
    scene.show(wallet.board);
    describe(wallet.board);
    scene.clear();
    busy = false;
    controls();
    if (preview && !skip && !wallet.free)
      message('ตัวอย่างถัดไป  •  ' + ['AFTERDARK', 'MEGA WIN', 'BIG WIN', 'NIGHT RIDE'][previewIndex]);
    else if (preview || wallet.free) idle();
    else {
      const net = wallet.last - fee;
      message('รับ ' + fmt(wallet.last) + '  •  สุทธิ ' + (net > 0 ? '+' : '') + fmt(net));
    }
    if (remaining > 0)
      timer = window.setTimeout(
        () => {
          remaining--;
          void play();
        },
        turbo ? 280 : 690,
      );
  }
}
function bind() {
  $('#spin').onclick = () => {
    if (busy || remaining) cancel();
    else void play();
  };
  $('#preview').onclick = () => void play(true);
  $('#close').onclick = () => modal.close();
  $('#vip').onclick = () =>
    dialog(
      'บัตร VIP',
      '<p><strong>BANGKOK AFTERDARK</strong></p><p>หมุนแล้ว ' +
        wallet.rounds +
        ' รอบ</p><p>รางวัลสูงสุด ' +
        fmt(wallet.best) +
        ' เครดิต</p><p>บัตรสะสมสถิติส่วนตัว ไม่มีผลต่อรางวัล</p>',
    );
  $('#help').onclick = rules;
  $('#credit').onclick = () => credits();
  $('#turbo').onclick = () => {
    turbo = !turbo;
    $('#turbo').setAttribute('aria-pressed', String(turbo));
  };
  $('#fx').onclick = () => {
    fx = !fx;
    scene.fx(fx);
    $('#fx').setAttribute('aria-pressed', String(fx));
  };
  $('#sound').onclick = () => {
    const on = toggleSound();
    $('#sound').setAttribute('aria-pressed', String(on));
    $('#sound').ariaLabel = on ? 'ปิดเสียง' : 'เปิดเสียง';
  };
  $('#full').hidden = !document.fullscreenEnabled;
  $('#full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      message('เบราว์เซอร์นี้ไม่รองรับเต็มหน้าจอ');
    }
  };
  $('#auto').onclick = () =>
    dialog(
      'ออโต้',
      '<p>เลือกรอบหมุน รวมฟรีสปินที่ใช้ในชุดนี้ กดหยุดเพื่อยกเลิกรอบที่เหลือ</p>',
      [5, 10, 20, 50].map((n) => [
        String(n),
        () => {
          remaining = n - 1;
          void play();
        },
      ]),
    );
  for (const [index, id] of ['#minus', '#plus'].entries())
    $(id).onclick = () => {
      wallet.stake = bets[bets.indexOf(wallet.stake) + (index ? 1 : -1)];
      save();
      controls();
      idle();
    };
  addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || modal.open) return;
    if (e.target instanceof HTMLButtonElement && e.target !== btn('#spin')) return;
    e.preventDefault();
    if (!e.repeat) btn('#spin').click();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancel();
  });
  window.addEventListener('pagehide', (e) => {
    cancel();
    if (!e.persisted) {
      scene.destroy();
      release();
    }
  });
}
async function boot() {
  wallet.balance = await provider.getBalance();
  scene = await createScene();
  scene.fx(fx);
  scene.show(wallet.board);
  describe(wallet.board);
  controls();
  idle();
  bind();
  btn('#spin').disabled = false;
  $('#boot').hidden = true;
}
boot().catch((err) => {
  console.error(err);
  $('#boot p').textContent = 'เปิดเกมไม่ได้ กรุณาตรวจ WebGL แล้วแตะเพื่อลองอีกครั้ง';
  $('#boot').onclick = () => location.reload();
});
