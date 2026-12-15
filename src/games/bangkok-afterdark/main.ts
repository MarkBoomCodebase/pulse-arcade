import type { StageFrame } from './BangkokAfterdarkGame';
import { recordRound } from './account';
import { cascade, chooseRoute, makeRoute, multipliers, goal, bets, draw, fresh, lines, names, rates, resolve, settle, type Wallet } from './engine';
import { createScene } from './scene';
import { combo, endTease, pickup, tease, toggleSound, silence, beat, hit, fanfare, release, voiceMegaWin, voiceNightRide, voiceTukTuk } from './sound';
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
      w.lights = Object.fromEntries(bets.map(bet => {
        const n = w.lights?.[bet];
        return [bet, Number.isInteger(n) && n >= 0 && n < goal ? n : 0];
      }));
      if (w.route) {
        try {
          for (const row of [0, 1, 2]) chooseRoute(w, row);
        } catch { delete w.route; }
      }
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
let voBannerEl: HTMLDivElement | null = null;
let voBannerTimer = 0;
function showVoiceBanner(eyebrow: string, headline: string, accent = '#ff84b1', secondary = '#29f6ff') {
  clearTimeout(voBannerTimer);
  voBannerEl?.remove();
  const host = $('#machine') ?? document.body;
  const el = document.createElement('div');
  el.className = 'bkk-vo-banner';
  el.style.setProperty('--vo-accent', accent);
  el.style.setProperty('--vo-secondary', secondary);
  el.innerHTML = `<span class="bkk-vo-eye">${eyebrow}</span><span class="bkk-vo-head">${headline}</span>`;
  host.append(el);
  voBannerEl = el;
  voBannerTimer = window.setTimeout(() => {
    el.remove();
    if (voBannerEl === el) voBannerEl = null;
  }, 2400);
}
let practice: number[] | undefined;
const lanes = Array.from(document.querySelectorAll<HTMLButtonElement>('#lanes button'));
const lamps = Array.from(document.querySelectorAll('#lamps b'));
const gears = Array.from(document.querySelectorAll('#combo b'));
const choosing = () => !!(wallet.route || practice);
function counter(charge: number) {
  $('#progress').textContent = charge + '/' + goal;
  lamps.forEach((lamp, i) => lamp.classList.toggle('on', i < charge));
}
function shift(index: number, free: boolean) {
  gears.forEach((el, i) => {
    el.classList.toggle('lit', i === index);
    el.textContent = '×' + multipliers[i] * (free ? 2 : 1);
  });
}
function rest() {
  scene.clear();
  const board = wallet.route ?? practice ?? wallet.board;
  scene.show(board);
  describe(board);
  counter(choosing() ? goal : wallet.lights[wallet.stake] ?? 0);
  shift(0, !choosing() && !!wallet.free);
  controls();
  idle();
}
function idle() {
  if (choosing()) {
    message((practice ? 'ซ้อมฟรี' : 'ตุ๊กตุ๊กฟรี') + ' • แตะ WILD ต่อรูปแถวเดียวกัน');
    return;
  }
  message(
    wallet.free ? 'NIGHT RIDE  •  เหลือ ' + wallet.free + ' ฟรีสปิน  ×2' : 'สะสมตุ๊กตุ๊ก 6 คัน • แตะเกจเพื่อซ้อมฟรี',
  );
}
function controls() {
  const active = busy || remaining > 0;
  const picking = choosing() && !active;
  $('#machine').classList.toggle('effects', fx);
  $('#machine').classList.toggle('picking', picking);
  $('#lanes').hidden = !picking;
  btn('#ride').disabled = active || choosing();
  btn('#ride').ariaLabel = 'ตุ๊กตุ๊ก ' + $('#progress').textContent + ' ซ้อมวาง WILD ฟรี';
  for (const id of ['#vip', '#credit', '#help', '#auto', '#preview']) btn(id).disabled = active;
  for (const id of ['#minus', '#plus'])
    btn(id).disabled = active || picking || !!wallet.free || wallet.stake === (id === '#minus' ? bets[0] : bets.at(-1));
  btn('#auto').disabled = btn('#preview').disabled = active || picking;
  btn('#spin').disabled = picking && !practice;
  $('#bet').textContent = fmt(wallet.stake);
  $('#balance').textContent = fmt(wallet.balance);
  $('#win').textContent = fmt(wallet.last);
  if (picking) lanes.forEach((el, i) => {
    const board = wallet.route ?? practice!;
    const symbols = [0, 3, 9, 12].map(col => names[board[col + i]]);
    el.ariaLabel = ['แถวบน', 'แถวกลาง', 'แถวล่าง'][i] + ' ' + symbols.slice(0, 2).join(' ') + ' วาง WILD ' + symbols.slice(2).join(' ');
  });
  $('#spinText').textContent = active ? 'หยุด' : practice ? 'ออก' : picking ? 'เลือก' : wallet.free ? 'FREE' : 'SPIN';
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
      '<p><strong>มะลิ</strong> อดีตนักมวยไทยเดินกลับบ้านผ่านเยาวราช เมื่อคนร้ายบุกเข้ามา เธอจะหลบและสวนกลับตามคอมโบ ท่าปิดฉากขึ้นกับรางวัลรวม ไม่มีผลต่อเครดิต</p>' +
      '<p><strong>คอมโบ</strong> รูปที่ชนะหายไป รูปด้านบนตกลงและเติมช่องว่าง คูณรางวัลทุกเส้นตามลำดับ ×1 → ×2 → ×3 → ×5 จบเมื่อไม่ชนะหรือจ่ายครบ 4 ครั้ง ฟรีสปินคูณเพิ่มอีกสองเท่า</p>' +
      '<p><strong>TUK TUK</strong> นับตุ๊กตุ๊กบนกระดานแรกของรอบที่ใช้เครดิต สะสมแยกตามเดิมพัน ครบ 6 คัน ออโต้จะหยุดให้เลือก WILD ฟรีหนึ่งครั้ง ส่วนเกินเก็บต่อ</p>' +
      '<p>เลือกแถวที่ต่อรูปเดียวกันจากซ้ายได้คุ้มที่สุด จ่ายเฉพาะแถวตรงที่เลือกตามตาราง ไม่มีคอมโบหรือโบนัสซ้อน แตะเกจตุ๊กตุ๊กเพื่อซ้อมโดยไม่ใช้เครดิต</p>' +
      '<p><strong>เสือ WILD</strong> แทนได้ทุกตัวยกเว้นยักษ์</p><p><strong>ยักษ์ SCATTER</strong> 3 ตัวขึ้นไปบนกระดานแรก เปิด NIGHT RIDE 5 ฟรีสปิน รับรางวัล ×2 ล็อกเดิมพันเดิมจนจบและไม่ต่อรอบซ้ำ</p>' +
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
  if (total === -1) {
    voiceNightRide();
    showVoiceBanner('SAWASDEE BANGKOK · ×2', 'NIGHT RIDE FREE SPINS!', '#ff84b1', '#29f6ff');
  } else {
    voiceMegaWin();
    showVoiceBanner(
      'YAOWARAT AFTERDARK',
      tier === 3 ? 'GRAND BANGKOK JACKPOT!' : tier === 2 ? 'MEGA YAOWARAT WIN!' : 'BIG BANGKOK WIN!',
      '#ffb84f',
      '#ff84b1',
    );
  }
  await wait(1450 + tier * 560, (p) => {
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
// Replay examples through the real cascade resolver, outside wallet settlement.
let previewIndex = 0;
function previewRound() {
  let state = [835, 22, 28, 64][previewIndex];
  previewIndex = (previewIndex + 1) % 4;
  const rng = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  return cascade(draw(rng), 10, false, rng);
}
async function play(preview = false, row?: number) {
  if (busy || choosing() !== (row !== undefined)) return;
  const before = wallet;
  const picking = row !== undefined;
  const demo = preview || !!practice;
  const fee = demo || picking || before.free ? 0 : before.stake;
  if (fee > before.balance) {
    cancel();
    credits(true);
    return;
  }
  const debit = preview ? null : row !== undefined
    ? chooseRoute(practice ? { ...before, route: practice } : before, row)
    : settle(before, draw());
  const { result, stages } = debit ?? previewRound();
  busy = true;
  skip = false;
  if (!demo && debit) {
    try {
      const balance = await recordRound(provider, fee, result);
      wallet = { ...debit.next, balance };
      if (wallet.route) remaining = 0;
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
  const free = !demo && !picking && before.free > 0;
  const label = demo ? 'ซ้อม • ' : '';
  controls();
  scene.night(free);
  scene.clear();
  shift(0, free);
  $('#balance').textContent = fmt(before.balance - fee);
  $('#win').textContent = fmt(0);
  message(demo ? 'ตัวอย่าง • ไม่มีผลต่อเครดิต' : picking ? 'TUK TUK • วาง WILD ฟรี' :
    free ? 'NIGHT RIDE  •  ฟรีสปิน ×2' : 'กำลังหมุน…');
  try {
    const first = stages[0].round;
    if (row !== undefined) {
      pickup(true);
      voiceTukTuk();
      showVoiceBanner('BANGKOK STREET HOST', 'TUK-TUK WILD EXPRESS!', '#29f6ff', '#ffb84f');
      await wait(910, p => scene.wild(row, p));
    } else {
      beat(turbo);
      // Detect 2-Yak-Mask Free Spins anticipation OR Big Win final-reel slow-mo tease!
      let masksSeen = 0;
      let teaseFromCol: number | undefined;
      let teaseIsScatter = false;
      for (let c = 0; c < 4; c++) {
        if (first.board.slice(c * 3, c * 3 + 3).includes(1)) masksSeen++;
        if (masksSeen >= 2) {
          teaseFromCol = c + 1;
          teaseIsScatter = true;
          break;
        }
      }
      if (teaseFromCol === undefined && result.win >= before.stake * 6) {
        teaseFromCol = 4;
      }

      if (!reduced) {
        await scene.spin(
          before.board,
          first.board,
          turbo ? 650 : 1260,
          (i) => {
            if (!skip) hit(i);
          },
          teaseFromCol !== undefined && !turbo
            ? {
                teaseFromCol,
                onTeaseStart: () => {
                  if (skip) return;
                  tease(1.15);
                  message(
                    teaseIsScatter
                      ? 'ลุ้นฟรีสปิน! ขาดยักษ์อีก 1 ตัว…'
                      : 'ลุ้นรางวัลใหญ่! กำลังสโลว์…',
                  );
                },
              }
            : undefined,
        );
        if (teaseFromCol !== undefined && !turbo) {
          endTease(teaseIsScatter ? Boolean(result.bonus) : result.win >= before.stake * 6);
        }
      }
    }
    scene.show(first.board);
    if (!skip && fee && first.board.includes(2)) {
      const start = before.lights[before.stake] ?? 0;
      const stops = first.board.flatMap((v,i) => v === 2 ? [i] : []);
      pickup(!!wallet.route);
      await wait(420, p => {
        counter(Math.min(goal, start + Math.ceil(stops.length * p)));
        scene.collect(stops, p);
      });
      scene.show(first.board);
    }
    if (!skip && !result.win && !result.bonus && document.body.classList.contains('cinema'))
      await wait(560, p => scene.react('escape', p));
    let total = 0;
    for (const [index, stage] of stages.entries()) {
      if (skip) break;
      const step = stage.round;
      scene.show(step.board);
      describe(step.board);
      if (!step.win && !step.bonus) break;
      shift(index, free);
      if (step.win) {
        message(label + (picking ? 'ต่อได้ ' + stage.removed.length + ' ตัว' : 'คอมโบ ' + (index + 1)) +
          '  ×' + step.factor + '  •  +' + fmt(step.win));
        combo(index);
      } else message(label + 'SCATTER  ×' + step.masks.length);
      scene.fire(Math.min(2, index), stage.removed.concat(step.bonus ? step.masks : []));
      await wait(picking ? 1250 : 670 + Math.min(3, step.hits.length) * 95, p => {
        scene.light(step, p, index);
        $('#win').textContent = fmt(total + step.win * (1 - (1 - p) ** 3));
      });
      total += step.win;
      const next = stages[index + 1];
      if (!skip && next) {
        hit(5);
        await wait(470, p => scene.tumble(stage, next, p));
        if (!skip) hit(index + 1);
      }
    }
    if (!skip && result.tier)
      await prize(['', 'BIG WIN', 'MEGA WIN', 'AFTERDARK'][result.tier], result.win,
        label + (picking ? 'WILD' : stages.filter(s => s.round.win).length + ' คอมโบ') +
        ' • ×' + Number((result.win / (preview ? 10 : before.stake)).toFixed(2)), result.tier);
    if (!skip && result.bonus) await prize('NIGHT RIDE', -1, 'รางวัลทุกเส้น ×2', 2);
  } finally {
    practice = undefined;
    $('#prize').hidden = true;
    busy = false;
    rest();
    if (picking && demo && !skip) message('ซ้อมฟรี • ต่อได้ ' + result.hits[0].cells.length + ' ตัว • +' + fmt(result.win));
    else if (preview && !skip && !wallet.free)
      message('ตัวอย่างถัดไป  •  ' + ['AFTERDARK', 'MEGA WIN', 'BIG WIN', 'NIGHT RIDE'][previewIndex]);
    else if (!demo && !choosing() && !wallet.free) {
      const net = wallet.last - fee;
      message((picking ? 'ตุ๊กตุ๊กฟรี' : 'รับ') + ' ' + fmt(wallet.last) + ' • สุทธิ ' +
        (net > 0 ? '+' : '') + fmt(net));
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
    else if (practice) { practice = undefined; rest(); }
    else void play();
  };
  $('#ride').onclick = () => {
    practice = makeRoute();
    rest();
    pickup(false);
  };
  lanes.forEach((el, i) => { el.onclick = () => void play(false, i); });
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
    $('#machine').classList.toggle('effects', fx);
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
      rest();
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
  rest();
  bind();
  $('#boot').hidden = true;
}
boot().catch((err) => {
  console.error(err);
  $('#boot p').textContent = 'เปิดเกมไม่ได้ กรุณาตรวจ WebGL แล้วแตะเพื่อลองอีกครั้ง';
  $('#boot').onclick = () => location.reload();
});
