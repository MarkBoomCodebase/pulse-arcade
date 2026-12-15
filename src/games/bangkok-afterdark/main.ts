import type { StageFrame } from './BangkokAfterdarkGame';
import {
  PerBetGuardianVaultStore,
  type SharedGuardianConfig,
  type SharedVaultSnapshot,
  type TreasureTokenKind,
  type VisualFillStage,
} from '../../core/guardianCollection';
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
const isThai = pulse.locale === 'th';
const key = 'pulse_arcade_bangkok_progress_v1';
$('#lobby').ariaLabel = isThai ? 'กลับล็อบบี้' : 'Return to lobby';
$('#lobby').onclick = onExitToHub;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const modal = document.querySelector('dialog')!;

const BKK_GUARDIAN_CONFIGS: readonly SharedGuardianConfig[] = [
  {
    id: 'mali',
    nameEn: 'MALI',
    nameTh: 'มะลิ',
    roleEn: 'GOLD COIN',
    roleTh: 'เหรียญทอง',
    color: '#FFB830',
    brightColor: '#FFE596',
    accentBg: '#241308',
    shapeGlyph: '⬡',
    tokenKind: 'coin',
    portraitSrc: '/assets/bangkok-afterdark/guardian-mali.jpg',
    target: 15,
    bonusMultiplier: 18,
  },
  {
    id: 'tuktuk',
    nameEn: 'TUK-TUK',
    nameTh: 'ตุ๊กตุ๊ก',
    roleEn: 'NEON RIDE',
    roleTh: 'ตุ๊กตุ๊ก',
    color: '#29F6FF',
    brightColor: '#B8FDFF',
    accentBg: '#081E2B',
    shapeGlyph: '✿',
    tokenKind: 'tuktuk',
    portraitSrc: '/assets/bangkok-afterdark/guardian-tuktuk.jpg',
    target: 12,
    bonusMultiplier: 15,
  },
  {
    id: 'yaksha',
    nameEn: 'YAKSHA',
    nameTh: 'ยักษ์เยาวราช',
    roleEn: 'RUBY MASK',
    roleTh: 'ทับทิมยักษ์',
    color: '#FF5CA8',
    brightColor: '#FFB8DB',
    accentBg: '#27091D',
    shapeGlyph: '◆',
    tokenKind: 'ruby',
    portraitSrc: '/assets/bangkok-afterdark/guardian-yaksha.jpg',
    target: 18,
    bonusMultiplier: 24,
  },
];

const vaultStore = new PerBetGuardianVaultStore('bangkok-afterdark', BKK_GUARDIAN_CONFIGS);

interface BkkPyramidSlot {
  nx: number;
  ny: number;
  rot: number;
  scale: number;
  isOverflow: boolean;
}
const BKK_PYRAMID: readonly BkkPyramidSlot[] = [
  { nx: -0.36, ny: 0.04, rot: -0.18, scale: 0.94, isOverflow: false },
  { nx: -0.22, ny: 0.02, rot: 0.1, scale: 1.0, isOverflow: false },
  { nx: -0.08, ny: 0.05, rot: -0.05, scale: 1.02, isOverflow: false },
  { nx: 0.07, ny: 0.02, rot: 0.06, scale: 1.02, isOverflow: false },
  { nx: 0.21, ny: 0.05, rot: -0.1, scale: 0.98, isOverflow: false },
  { nx: 0.35, ny: 0.04, rot: 0.16, scale: 0.94, isOverflow: false },
  { nx: -0.31, ny: 0.24, rot: -0.14, scale: 0.98, isOverflow: false },
  { nx: -0.18, ny: 0.26, rot: 0.08, scale: 1.02, isOverflow: false },
  { nx: -0.05, ny: 0.23, rot: -0.04, scale: 1.04, isOverflow: false },
  { nx: 0.08, ny: 0.26, rot: 0.09, scale: 1.02, isOverflow: false },
  { nx: 0.2, ny: 0.24, rot: -0.12, scale: 0.98, isOverflow: false },
  { nx: 0.32, ny: 0.25, rot: 0.14, scale: 0.96, isOverflow: false },
  { nx: -0.24, ny: 0.45, rot: -0.12, scale: 1.0, isOverflow: false },
  { nx: -0.11, ny: 0.48, rot: 0.06, scale: 1.05, isOverflow: false },
  { nx: 0.01, ny: 0.46, rot: -0.03, scale: 1.08, isOverflow: false },
  { nx: 0.13, ny: 0.48, rot: 0.08, scale: 1.04, isOverflow: false },
  { nx: 0.24, ny: 0.44, rot: 0.14, scale: 0.98, isOverflow: false },
  { nx: -0.14, ny: 0.68, rot: -0.08, scale: 1.05, isOverflow: false },
  { nx: 0.0, ny: 0.72, rot: 0.03, scale: 1.1, isOverflow: false },
  { nx: 0.14, ny: 0.68, rot: 0.09, scale: 1.04, isOverflow: false },
  { nx: -0.06, ny: 0.9, rot: -0.05, scale: 1.06, isOverflow: false },
  { nx: 0.06, ny: 0.93, rot: 0.05, scale: 1.12, isOverflow: false },
  { nx: -0.47, ny: 0.14, rot: -0.4, scale: 0.95, isOverflow: true },
  { nx: 0.47, ny: 0.14, rot: 0.4, scale: 0.95, isOverflow: true },
  { nx: -0.21, ny: -0.05, rot: -0.2, scale: 1.0, isOverflow: true },
  { nx: 0.21, ny: -0.04, rot: 0.2, scale: 1.0, isOverflow: true },
];

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  const n = Number.parseInt(c, 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [255, 184, 48];
}

function darken(hex: string, f = 0.36): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${Math.round(r * f)},${Math.round(g * f)},${Math.round(b * f)})`;
}

function bkkVisibleCount(current: number, target: number, stage: VisualFillStage): number {
  if (stage === 0 || current <= 0) return 0;
  if (stage >= 4) return BKK_PYRAMID.length;
  const ratio = Math.max(0, Math.min(1, current / Math.max(1, target)));
  if (stage === 1) return Math.min(7, Math.max(4, Math.round(4 + (ratio / 0.3) * 3)));
  if (stage === 2) return Math.min(14, Math.max(8, Math.round(8 + ((ratio - 0.3) / 0.3) * 6)));
  return Math.min(22, Math.max(15, Math.round(15 + ((ratio - 0.6) / 0.25) * 7)));
}

function drawBkkToken(
  ctx: CanvasRenderingContext2D,
  kind: TreasureTokenKind,
  r: number,
  color: string,
  bright: string,
) {
  const deep = darken(color, 0.36);
  if (kind === 'tuktuk') {
    ctx.beginPath();
    ctx.roundRect(-r * 0.85, -r * 0.72, r * 1.7, r * 1.25, r * 0.36);
    const g = ctx.createLinearGradient(0, -r * 0.75, 0, r * 0.55);
    g.addColorStop(0, bright);
    g.addColorStop(0.5, color);
    g.addColorStop(1, deep);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = bright;
    ctx.stroke();
    ctx.fillStyle = '#0A0E20';
    ctx.fillRect(-r * 0.56, -r * 0.42, r * 1.12, r * 0.4);
    ctx.fillStyle = '#FFF9C4';
    ctx.beginPath();
    ctx.arc(-r * 0.46, r * 0.24, r * 0.17, 0, Math.PI * 2);
    ctx.arc(r * 0.46, r * 0.24, r * 0.17, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'ruby') {
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.98);
    ctx.lineTo(r * 0.82, -r * 0.12);
    ctx.lineTo(r * 0.56, r * 0.72);
    ctx.lineTo(0, r * 0.98);
    ctx.lineTo(-r * 0.56, r * 0.72);
    ctx.lineTo(-r * 0.82, -r * 0.12);
    ctx.closePath();
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.3, bright);
    g.addColorStop(0.7, color);
    g.addColorStop(1, deep);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = bright;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.56);
    ctx.lineTo(r * 0.34, 0);
    ctx.lineTo(0, r * 0.52);
    ctx.lineTo(-r * 0.34, 0);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, r * 0.16, r, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fillStyle = deep;
    ctx.fill();
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, bright);
    g.addColorStop(0.45, color);
    g.addColorStop(1, deep);
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = bright;
    ctx.stroke();
    const sq = r * 0.28;
    ctx.fillStyle = '#1E0E04';
    ctx.fillRect(-sq, -sq * 0.8, sq * 2, sq * 1.6);
  }
}

function createVaultDock() {
  const host = document.getElementById('vault-dock');
  const canvas = document.getElementById('vault-canvas') as HTMLCanvasElement | null;
  const grid = document.getElementById('vault-grid');
  if (!host || !canvas || !grid) {
    return {
      sync: () => {},
      deposit: () => {},
      erupt: () => {},
      destroy: () => {},
    };
  }

  type SlotAnim = {
    current: number;
    target: number;
    stage: VisualFillStage;
    visTarget: number;
    vis: Float32Array;
    sx: number;
    sy: number;
    vx: number;
    vy: number;
    eruptT: number;
  };
  type Drop = {
    x: number;
    y: number;
    vx: number;
    vy: number;
    ty: number;
    rot: number;
    rs: number;
    life: number;
    max: number;
    kind: TreasureTokenKind;
    color: string;
    bright: string;
  };
  type Burst = {
    x: number;
    y: number;
    vx: number;
    vy: number;
    g: number;
    rot: number;
    rs: number;
    life: number;
    max: number;
    sz: number;
    kind: TreasureTokenKind;
    color: string;
    bright: string;
  };

  const anims = new Map<string, SlotAnim>();
  const cols = new Map<
    string,
    { el: HTMLDivElement; count: HTMLSpanElement; ready: HTMLSpanElement }
  >();
  const drops: Drop[] = [];
  const bursts: Burst[] = [];
  let width = 390;
  let height = 72;
  let rafId = 0;
  let lastT = performance.now();

  grid.innerHTML = '';
  for (const cfg of BKK_GUARDIAN_CONFIGS) {
    anims.set(cfg.id, {
      current: 0,
      target: cfg.target,
      stage: 0,
      visTarget: 0,
      vis: new Float32Array(BKK_PYRAMID.length),
      sx: 1,
      sy: 1,
      vx: 0,
      vy: 0,
      eruptT: 0,
    });
    const col = document.createElement('div');
    col.className = 'vd-col';
    col.style.setProperty('--vd-color', cfg.color);
    col.style.setProperty('--vd-bright', cfg.brightColor);
    col.style.setProperty('--vd-bg', cfg.accentBg);
    col.innerHTML =
      `<div class="vd-head">` +
      `<span class="vd-port"><img src="${cfg.portraitSrc ?? ''}" alt="" loading="lazy" /></span>` +
      `<span class="vd-name">${isThai ? cfg.nameTh : cfg.nameEn}</span>` +
      `</div>` +
      `<div class="vd-foot">` +
      `<span class="vd-ready" hidden>${isThai ? 'พร้อมแตก!' : 'READY!'}</span>` +
      `<span class="vd-pill"><i class="vd-g">${cfg.shapeGlyph}</i><span class="vd-num">0/${cfg.target}</span></span>` +
      `</div>`;
    grid.append(col);
    cols.set(cfg.id, {
      el: col,
      count: col.querySelector('.vd-num') as HTMLSpanElement,
      ready: col.querySelector('.vd-ready') as HTMLSpanElement,
    });
  }

  const slotGeo = (idx: number) => {
    const colW = width / BKK_GUARDIAN_CONFIGS.length;
    const cx = colW * idx + colW * 0.56;
    const basinW = Math.min(colW * 0.66, height * 1.18);
    const pileMaxH = Math.max(20, height * 0.44);
    const basinY = height - Math.max(15, height * 0.24);
    return { cx, basinY, basinW, pileMaxH };
  };

  const resize = () => {
    const rect = host.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  ro?.observe(host);
  resize();

  const render = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    const ctx = canvas.getContext('2d');
    if (ctx && width > 10 && height > 10) {
      ctx.clearRect(0, 0, width, height);
      const t = now / 1000;

      BKK_GUARDIAN_CONFIGS.forEach((cfg, idx) => {
        const a = anims.get(cfg.id);
        if (!a) return;
        const { cx, basinY, basinW, pileMaxH } = slotGeo(idx);
        const rgb = hexToRgb(cfg.color);

        // Spring squash & stretch
        const k = 210;
        const d = 14;
        a.vx += ((1 - a.sx) * k - a.vx * d) * dt;
        a.vy += ((1 - a.sy) * k - a.vy * d) * dt;
        a.sx += a.vx * dt;
        a.sy += a.vy * dt;
        if (a.eruptT > 0) a.eruptT = Math.max(0, a.eruptT - dt);

        // Smooth piece reveals
        for (let i = 0; i < BKK_PYRAMID.length; i += 1) {
          const want = i < a.visTarget ? 1 : 0;
          a.vis[i] += (want - a.vis[i]) * Math.min(1, dt * 11);
        }

        // Ambient stage glow behind mound
        if (a.stage >= 1) {
          const glowR = basinW * (a.stage >= 4 ? 0.72 : 0.54);
          const alpha = a.stage >= 4 ? 0.3 + Math.sin(t * 7 + idx) * 0.08 : 0.14 + a.stage * 0.04;
          const aura = ctx.createRadialGradient(cx, basinY - pileMaxH * 0.38, 2, cx, basinY - pileMaxH * 0.38, glowR);
          aura.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`);
          aura.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(cx, basinY - pileMaxH * 0.38, glowR, 0, Math.PI * 2);
          ctx.fill();
        }

        // Basin back rim
        ctx.fillStyle = 'rgba(10, 4, 20, 0.92)';
        ctx.beginPath();
        ctx.ellipse(cx, basinY + 2, basinW * 0.52, Math.max(5.5, height * 0.095), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = a.stage >= 4 ? 1.8 : 1.1;
        ctx.strokeStyle = a.stage >= 4 ? cfg.brightColor : cfg.color;
        ctx.stroke();

        // Mound pyramid pieces
        const tremorX = !reduced && a.stage >= 4 ? Math.sin(t * 24 + idx * 1.7) * 1.1 : 0;
        const tremorY = !reduced && a.stage >= 4 ? Math.cos(t * 19 + idx) * 0.65 : 0;
        const tokenR = Math.max(4.4, Math.min(7.8, basinW * 0.105));

        ctx.save();
        ctx.translate(cx + tremorX, basinY + tremorY);
        ctx.scale(a.sx, a.sy);
        for (let i = 0; i < BKK_PYRAMID.length; i += 1) {
          const vis = a.vis[i];
          if (vis < 0.04) continue;
          const s = BKK_PYRAMID[i];
          const px = s.nx * basinW;
          const py = -s.ny * pileMaxH;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(s.rot);
          const sc = s.scale * (0.55 + 0.45 * vis);
          ctx.scale(sc, sc);
          ctx.globalAlpha = Math.min(1, vis * 1.2);
          drawBkkToken(ctx, cfg.tokenKind, tokenR, cfg.color, cfg.brightColor);
          ctx.restore();
        }
        ctx.restore();

        // Sculpted front basin lip
        const lipG = ctx.createLinearGradient(cx - basinW * 0.5, basinY, cx + basinW * 0.5, basinY + 9);
        lipG.addColorStop(0, darken(cfg.color, 0.35));
        lipG.addColorStop(0.5, cfg.color);
        lipG.addColorStop(1, darken(cfg.color, 0.32));
        ctx.fillStyle = lipG;
        ctx.beginPath();
        ctx.ellipse(cx, basinY + 4, basinW * 0.49, Math.max(4, height * 0.068), 0, 0, Math.PI);
        ctx.fill();
      });

      // Bouncing drop tokens
      for (let i = drops.length - 1; i >= 0; i -= 1) {
        const p = drops[i];
        p.life -= dt;
        if (p.life <= 0) {
          drops.splice(i, 1);
          continue;
        }
        p.vy += 420 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.rs * dt;
        if (p.y > p.ty) {
          p.y = p.ty;
          p.vy = -Math.abs(p.vy) * 0.38;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, p.life / (p.max * 0.35));
        drawBkkToken(ctx, p.kind, 6, p.color, p.bright);
        ctx.restore();
      }

      // Stage-5 eruption fountain
      for (let i = bursts.length - 1; i >= 0; i -= 1) {
        const b = bursts[i];
        b.life -= dt;
        if (b.life <= 0) {
          bursts.splice(i, 1);
          continue;
        }
        b.vy += b.g * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.rs * dt;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        ctx.globalAlpha = Math.min(1, b.life / (b.max * 0.4));
        drawBkkToken(ctx, b.kind, b.sz, b.color, b.bright);
        ctx.restore();
      }
    }
    if (!reduced) rafId = window.requestAnimationFrame(render);
  };

  if (!reduced) rafId = window.requestAnimationFrame(render);

  return {
    sync(snaps: Record<string, SharedVaultSnapshot>, eruptIds: readonly string[] = []) {
      const eruptSet = new Set(eruptIds);
      for (const cfg of BKK_GUARDIAN_CONFIGS) {
        const snap = snaps[cfg.id];
        const a = anims.get(cfg.id);
        const ui = cols.get(cfg.id);
        if (!snap || !a || !ui) continue;
        a.current = snap.current;
        a.target = snap.target;
        a.stage = eruptSet.has(cfg.id) ? 5 : snap.stage;
        a.visTarget = bkkVisibleCount(snap.current, snap.target, a.stage);
        ui.count.textContent = `${snap.current}/${snap.target}`;
        ui.ready.hidden = !snap.isNearFull;
        ui.el.classList.toggle('is-near-full', snap.isNearFull);
        ui.el.classList.toggle('is-erupting', eruptSet.has(cfg.id));
        ui.el.dataset.stage = String(a.stage);
      }
      if (reduced) render(performance.now());
    },
    deposit(guardianId: string, points: number) {
      const idx = BKK_GUARDIAN_CONFIGS.findIndex((c) => c.id === guardianId);
      if (idx < 0 || points <= 0) return;
      const cfg = BKK_GUARDIAN_CONFIGS[idx];
      const a = anims.get(guardianId);
      const ui = cols.get(guardianId);
      if (a) {
        a.sx = points >= 2 ? 1.2 : 1.15;
        a.sy = points >= 2 ? 0.8 : 0.85;
      }
      if (!reduced) {
        const { cx, basinY, basinW, pileMaxH } = slotGeo(idx);
        const count = points >= 2 ? 4 : 3;
        for (let i = 0; i < count; i += 1) {
          drops.push({
            x: cx + (i - (count - 1) * 0.5) * basinW * 0.18,
            y: basinY - pileMaxH - 14 - Math.random() * 8,
            vx: (Math.random() - 0.5) * 28,
            vy: -22 - Math.random() * 18,
            ty: basinY - pileMaxH * 0.45,
            rot: (Math.random() - 0.5) * 0.5,
            rs: (Math.random() - 0.5) * 8,
            life: 0.55,
            max: 0.55,
            kind: cfg.tokenKind,
            color: cfg.color,
            bright: cfg.brightColor,
          });
        }
      }
      if (ui) {
        const pop = document.createElement('span');
        pop.className = 'vd-pop';
        pop.textContent = `+${points}`;
        ui.el.append(pop);
        window.setTimeout(() => pop.remove(), 820);
      }
    },
    erupt(guardianId: string) {
      const idx = BKK_GUARDIAN_CONFIGS.findIndex((c) => c.id === guardianId);
      if (idx < 0) return;
      const cfg = BKK_GUARDIAN_CONFIGS[idx];
      const a = anims.get(guardianId);
      if (a) {
        a.eruptT = 1.05;
        a.sx = 1.24;
        a.sy = 0.78;
      }
      if (!reduced) {
        const { cx, basinY, basinW, pileMaxH } = slotGeo(idx);
        for (let i = 0; i < 20; i += 1) {
          const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
          const spd = 85 + Math.random() * 130;
          bursts.push({
            x: cx + (Math.random() - 0.5) * basinW * 0.5,
            y: basinY - pileMaxH * 0.4,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            g: 310,
            rot: Math.random() * Math.PI * 2,
            rs: (Math.random() - 0.5) * 10,
            life: 0.85,
            max: 0.85,
            sz: 5 + Math.random() * 2.5,
            kind: cfg.tokenKind,
            color: cfg.color,
            bright: cfg.brightColor,
          });
        }
      }
    },
    destroy() {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    },
  };
}

const vaultDock = createVaultDock();
let vaultRoundSeq = 0;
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
  vaultDock.sync(vaultStore.getVaults(wallet.stake));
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

    // Commit honest per-bet 3-Guardian Yaowarat Vault collection on real spins
    if (!demo && !picking) {
      vaultRoundSeq += 1;
      const bkkKey = `bkk-${Date.now()}-${vaultRoundSeq}`;
      const board = first.board;
      const highCount = board.filter((v) => v === 0 || v === 3 || v === 4).length;
      const tukCount = board.filter((v) => v === 2).length;
      const yakCount = board.filter((v) => v === 1).length;
      const winCombos = stages.filter((s) => s.round.win).length;
      const hits: Record<string, number> = {
        mali: Math.min(3, (highCount >= 4 ? 2 : highCount >= 2 ? 1 : 0) + (result.win > 0 ? 1 : 0)),
        tuktuk: Math.min(3, tukCount),
        yaksha: Math.min(3, yakCount + (winCombos >= 2 ? 1 : 0)),
      };
      const commit = vaultStore.commitRound(before.stake, hits, bkkKey);
      for (const d of commit.deltas) {
        if (d.points > 0) vaultDock.deposit(d.id, d.points);
      }
      vaultDock.sync(commit.vaultsAfter, commit.triggeredIds);
      if (commit.triggeredIds.length > 0 && commit.bonusWin > 0) {
        for (const id of commit.triggeredIds) vaultDock.erupt(id);
        try {
          const tx = await provider.credit(commit.bonusWin, {
            gameId: 'bangkok-afterdark',
            roundId: `${bkkKey}:vault`,
          });
          wallet.balance = tx.balanceAfter;
          wallet.last = Math.round((wallet.last + commit.bonusWin) * 100) / 100;
          $('#balance').textContent = fmt(wallet.balance);
          $('#win').textContent = fmt(wallet.last);
        } catch {
          // Ignore vault credit failure if frame unmounted
        }
        if (commit.synergyTier === 'TRIPLE' || commit.synergyTier === 'DUAL') {
          voiceMegaWin();
        } else {
          voiceTukTuk();
        }
        showVoiceBanner(
          isThai
            ? `คลังเยาวราชปะทุ · ${commit.synergyTier}`
            : `YAOWARAT VAULT · ${commit.synergyTier}`,
          `+${fmt(commit.bonusWin)}`,
          '#ffb830',
          '#29f6ff',
        );
        window.setTimeout(() => vaultDock.sync(vaultStore.getVaults(wallet.stake)), 1250);
      }
    }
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
    if (e.shiftKey && e.code === 'KeyF' && !e.repeat) {
      e.preventDefault();
      for (const cfg of BKK_GUARDIAN_CONFIGS) {
        vaultStore.forceSetStage(wallet.stake, cfg.id, cfg.target - 1);
      }
      vaultDock.sync(vaultStore.getVaults(wallet.stake));
      for (const cfg of BKK_GUARDIAN_CONFIGS) vaultDock.deposit(cfg.id, 1);
      showVoiceBanner(
        isThai ? 'คลังเยาวราชใกล้ล้น · STAGE 4' : 'YAOWARAT VAULT · STAGE 4',
        isThai ? 'สมบัติล้นถังพร้อมปะทุ!' : 'OVERFLOWING TREASURE!',
        '#ffb830',
        '#29f6ff',
      );
      return;
    }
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
      vaultDock.destroy();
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
