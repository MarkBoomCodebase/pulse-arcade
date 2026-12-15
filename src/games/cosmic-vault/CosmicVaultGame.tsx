import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { GameModule, GameModuleProps, SpinHistoryEntry } from '../../core/contracts';
import { getCatalogEntry } from '../../core/catalog';
import {
  cancellableSleep,
  getAnticipationLabel,
  type AnticipationKind,
} from '../../core/anticipation';
import {
  PerBetGuardianVaultStore,
  type SharedGuardianConfig,
  type SharedVaultSnapshot,
} from '../../core/guardianCollection';
import { TreasurePileDock } from '../../core/visual/TreasurePileDock';
import {
  bets,
  buyCost,
  CORE,
  KEY,
  WILD,
  lines,
  prizes,
  tierFor,
  pays,
  type Core,
  type Showcase,
} from './engine';
import { playRound } from './round';
import { createReels, opening, type Reels } from './reels';
import { makeBurst } from './burst';
import { VaultAudio } from './audio';
import './vault.css';

const paths = {
  exit: 'M20 12H4m7-7-7 7 7 7',
  sound: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3z M16 10l5 5m0-5-5 5',
  turbo: 'M13 2 4 14h7l-1 8 10-13h-8z',
  auto: 'M3 8h17l-4-4m5 12H4l4 4',
  rules: 'M12 11v6m0-10v.5 M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0',
  spin: 'M3 11a9 9 0 0 1 15-6l2 2m0-5v5h-5 M21 13a9 9 0 0 1-15 6l-2-2m0 5v-5h5',
  stop: 'M6 6h12v12H6z',
  crown: 'M4 16 2 6l6 5 4-8 4 8 6-5-2 10z M5 20h14',
  history: 'M3 10a9 9 0 1 1 2 8M3 5v5h5M12 7v6l4 2',
  fx: 'M10 3l2 7 7 2-7 2-2 7-2-7-6-2 6-2zM19 1v6m-3-3h6',
  close: 'M5 5l14 14M5 19 19 5',
};
function Icon({ id }: { id: keyof typeof paths }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill={id === 'stop' ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[id]} />
    </svg>
  );
}
const money = (n: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
type Panel = 'jackpots' | 'buy' | 'rules' | 'auto' | 'history' | 'director' | 'credit';
const colors = ['#43fcdb', '#43cfff', '#ff64c7', '#ffd251'];
const COSMIC_GUARDIAN_CONFIGS: readonly SharedGuardianConfig[] = [
  {
    id: 'starcore',
    nameEn: 'STAR-CORE',
    nameTh: 'แกนดาวทอง',
    roleEn: 'STAR VAULT',
    roleTh: 'คลังดาวทอง',
    color: '#FFB830',
    brightColor: '#FFE596',
    accentBg: '#1D1508',
    shapeGlyph: '⬡',
    tokenKind: 'starcore',
    portraitSrc: '/assets/cosmic-vault/guardian-starcore.jpg',
    target: 15,
    bonusMultiplier: 18,
  },
  {
    id: 'drone',
    nameEn: 'BREAKER',
    nameTh: 'โดรนเจาะเซฟ',
    roleEn: 'VAULT KEY',
    roleTh: 'กุญแจนิรภัย',
    color: '#00F0FF',
    brightColor: '#B0FAFF',
    accentBg: '#081C28',
    shapeGlyph: '✿',
    tokenKind: 'key',
    portraitSrc: '/assets/cosmic-vault/guardian-drone.jpg',
    target: 12,
    bonusMultiplier: 16,
  },
  {
    id: 'nebula',
    nameEn: 'NEBULA',
    nameTh: 'เนบิวลา',
    roleEn: 'CRYSTAL',
    roleTh: 'ผลึกเนบิวลา',
    color: '#FF6CA4',
    brightColor: '#FFC2DB',
    accentBg: '#230C1B',
    shapeGlyph: '◆',
    tokenKind: 'crystal',
    portraitSrc: '/assets/cosmic-vault/guardian-nebula.jpg',
    target: 18,
    bonusMultiplier: 24,
  },
];

function extractCosmicVaultHits(
  board: readonly number[],
  hitLinesCount: number,
  lockedCount: number,
): Record<string, number> {
  let coreHits = 0;
  let keyWildHits = 0;
  let crystalHits = 0;
  for (const sym of board) {
    if (sym === CORE) coreHits += 1;
    else if (sym === KEY || sym === WILD) keyWildHits += 1;
    else if (sym === 4 || sym === 5) crystalHits += 1;
  }
  return {
    starcore: Math.min(3, coreHits + (lockedCount >= 6 ? 1 : 0)),
    drone: Math.min(3, keyWildHits),
    nebula: Math.min(3, (crystalHits >= 4 ? 2 : crystalHits >= 2 ? 1 : 0) + (hitLinesCount >= 2 ? 1 : 0)),
  };
}

function VaultGame({ wallet, locale, onExitToHub, onLocaleChange }: GameModuleProps) {
  const tr = (en: string, th: string) => (locale === 'th' ? th : en);
  const [balance, setBalance] = useState(wallet.getSnapshot?.().balance ?? 0);
  const [history, setHistory] = useState<SpinHistoryEntry[]>([]);
  const [stake, setStake] = useState(3),
    bet = bets[stake];
  const betRef = useRef(bet);
  betRef.current = bet;
  const vaultStore = useMemo(
    () => new PerBetGuardianVaultStore('cosmic-vault', COSMIC_GUARDIAN_CONFIGS),
    [],
  );
  const [vaults, setVaults] = useState<Record<string, SharedVaultSnapshot>>(() =>
    vaultStore.getVaults(bet),
  );
  const [recentDeltas, setRecentDeltas] = useState<Record<string, number>>({});
  const [pulseNonce, setPulseNonce] = useState(0);
  const [eruptingIds, setEruptingIds] = useState<string[]>([]);
  const eruptTimer = useRef<number | null>(null);
  const roundSeq = useRef(0);
  const [panel, setPanel] = useState<Panel>();
  const [sound, setSound] = useState(false),
    [turbo, setTurbo] = useState(false);
  const [quiet, setQuiet] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false),
    [preview, setPreview] = useState(false);
  const [auto, setAuto] = useState(0),
    [win, setWin] = useState(0);
  const [message, setMessage] = useState('');
  const [tease, setTease] = useState<AnticipationKind | 'unlock'>();
  const [banner, setBanner] = useState('');
  const [award, setAward] = useState('');
  const [display, setDisplay] = useState(0);
  const [board, setBoard] = useState(opening);
  const [cores, setCores] = useState<Core[]>([]),
    [left, setLeft] = useState(0);
  const host = useRef<HTMLDivElement>(null),
    sky = useRef<HTMLCanvasElement>(null);
  const reels = useRef<Reels | null>(null),
    fx = useRef<ReturnType<typeof makeBurst> | null>(null);
  const audio = useRef<VaultAudio | null>(null),
    modal = useRef<HTMLDialogElement>(null);
  const mutedMotion = useRef(quiet),
    skip = useRef(false),
    running = useRef(false),
    gone = useRef(false);
  const bonus = cores.length > 0;
  const coreCount = bonus ? cores.length : board.filter((x) => x === CORE).length;
  const keys = board.filter((x) => x === KEY).length;
  const nextTier = prizes.find((j) => j.count > coreCount);
  const [chosen, setChosen] = useState(0);
  const titles = {
    jackpots: tr('VAULT JACKPOTS', 'แจ็กพอตในตู้'),
    buy: tr('VAULT PASS', 'บัตรเปิดตู้'),
    rules: tr('HOW TO PLAY', 'วิธีเล่น'),
    auto: tr('AUTO SPIN', 'หมุนอัตโนมัติ'),
    director: 'DIRECTOR',
    history: tr('SPIN HISTORY', 'ประวัติการหมุน'),
    credit: tr('DEMO CREDITS', 'เครดิตทดลอง'),
  };
  useEffect(() => {
    let alive = true;
    gone.current = false;
    const out = new VaultAudio();
    audio.current = out;
    const burst = makeBurst(sky.current!, () => mutedMotion.current);
    fx.current = burst;
    const el = host.current!;
    // Defer creation until after React strict-mode's probe mount.
    const launch = window.setTimeout(() => {
      void createReels(el, () => mutedMotion.current)
        .then((r) => {
          if (!alive) {
            r.destroy();
            return;
          }
          reels.current = r;
          setReady(true);
        })
        .catch(() => {
          if (alive) setFailed(true);
        });
    }, 0);
    const director = (e: KeyboardEvent) => {
      if (e.shiftKey && e.code === 'KeyD' && !running.current && !e.repeat) {
        setAuto(0);
        setPanel((v) => (v === 'director' ? undefined : 'director'));
      } else if (e.shiftKey && e.code === 'KeyF' && !e.repeat) {
        e.preventDefault();
        const activeBet = betRef.current;
        for (const cfg of COSMIC_GUARDIAN_CONFIGS) {
          vaultStore.forceSetStage(activeBet, cfg.id, cfg.target - 1);
        }
        setVaults(vaultStore.getVaults(activeBet));
        setRecentDeltas({ starcore: 1, drone: 1, nebula: 1 });
        setPulseNonce((n) => n + 1);
        setMessage('STAGE 4 · OVERFLOWING VAULT!');
      }
    };
    const hidden = () => {
      if (document.hidden) {
        setAuto(0);
        skip.current = true;
      }
    };
    window.addEventListener('keydown', director);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      alive = false;
      gone.current = true;
      skip.current = true;
      clearTimeout(launch);
      if (eruptTimer.current !== null) clearTimeout(eruptTimer.current);
      window.removeEventListener('keydown', director);
      document.removeEventListener('visibilitychange', hidden);
      reels.current?.destroy();
      burst.destroy();
      out.close();
    };
  }, []);
  useEffect(() => {
    void wallet.getBalance().then(setBalance);
    return wallet.subscribe((s) => {
      if (!running.current) setBalance(s.balance);
    });
  }, [wallet]);
  useEffect(() => {
    setVaults(vaultStore.getVaults(bet));
    setRecentDeltas({});
    setEruptingIds([]);
  }, [bet, vaultStore]);
  useEffect(() => {
    const d = modal.current!;
    if (panel) {
      if (!d.open) d.showModal();
    } else d.close();
    if (panel === 'history') void wallet.getHistory().then(setHistory);
  }, [panel, wallet]);
  useEffect(() => {
    if (!ready || busy || panel || !auto) return;
    const id = setTimeout(
      () => {
        setAuto((n) => Math.max(0, n - 1));
        void play();
      },
      turbo ? 230 : 600,
    );
    return () => clearTimeout(id);
  }, [auto, busy, panel, ready, turbo, bet, balance]);
  function open(p: Panel) {
    setAuto(0);
    setPanel(p);
  }
  function stop() {
    setAuto(0);
    skip.current = true;
    audio.current?.cancel();
    fx.current?.clear();
  }
  function changeStake(step: number) {
    setStake(stake + step);
    setCores([]);
    setBoard(opening);
    setWin(0);
    setMessage('');
    setPreview(false);
    reels.current?.clear();
  }
  function toggleSound() {
    audio.current?.enable(!sound);
    setSound(!sound);
  }
  async function play(buy = false, show?: Showcase) {
    const scene = reels.current,
      a = audio.current;
    if (!scene || !a || running.current || gone.current) return;
    if (!show && balance < bet * (buy ? buyCost : 1)) {
      open('credit');
      return;
    }
    running.current = true;
    skip.current = false;
    setPanel(undefined);
    setBusy(true);
    setPreview(!!show);
    fx.current?.clear();
    setDisplay(0);
    setWin(0);
    setAward('');
    setCores([]);
    setMessage('');
    const aborted = () => skip.current || gone.current;
    const pause = (ms: number) => cancellableSleep(ms, aborted);
    const fire = (cell: number, level = 1) => {
      if (!aborted() && host.current) fx.current?.fire(host.current, cell, level);
    };
    let settled = false;
    try {
      const o = await playRound(wallet, bet, buy, show);
      settled = true;
      if (gone.current) return;
      if (!show) setBalance(balance - o.fee);
      const earlyKeys = o.board.filter((s, i) => i % 5 < 4 && s === KEY).length;
      const earlyStars = o.board.filter((s, i) => i % 5 < 4 && s === CORE).length;
      const kind =
        earlyKeys === 2
          ? 'scatter'
          : earlyStars === 5
            ? 'goldRush'
            : o.start.length
              ? 'unlock'
              : o.win >= 5 * bet
                ? 'bigWin'
                : undefined;
      const roll = quiet ? 180 : turbo ? 460 : 1150,
        suspense = kind && !quiet ? (turbo ? 420 : 1150) : 0;
      scene.spin(o.board, roll + suspense, suspense);
      a.launch(turbo);
      setMessage(tr('Scanning the laser grid…', 'กำลังสแกนแนวเลเซอร์…'));
      let t = 0;
      for (const [index, portion] of [0.42, 0.61, 0.8, 1].entries()) {
        const end = roll * portion * (suspense ? 1 : 0.83);
        await pause(end - t);
        t = end;
        if (!aborted()) a.tick(index + 1);
      }
      await pause(roll - t);
      if (suspense && !aborted()) {
        setTease(kind);
        a.suspense(suspense);
        await pause(suspense);
        setTease(undefined);
        a.stop(aborted() ? undefined : !!o.start.length || o.win >= 5 * bet);
      }
      if (gone.current) return;
      scene.land();
      setBoard(o.board);
      if (!aborted()) a.tick(5);

      let vaultBonusWin = 0;
      if (!show) {
        roundSeq.current += 1;
        const vaultKey = `cv-${Date.now()}-${roundSeq.current}`;
        const hits = extractCosmicVaultHits(o.board, o.hits.length, o.start.length);
        const commit = vaultStore.commitRound(bet, hits, vaultKey);
        setVaults(commit.vaultsAfter);
        const deltaMap: Record<string, number> = {};
        for (const d of commit.deltas) {
          if (d.points > 0) deltaMap[d.id] = d.points;
        }
        if (Object.keys(deltaMap).length > 0) {
          setRecentDeltas(deltaMap);
          setPulseNonce((n) => n + 1);
        }
        if (commit.triggeredIds.length > 0 && commit.bonusWin > 0) {
          vaultBonusWin = commit.bonusWin;
          setEruptingIds([...commit.triggeredIds]);
          if (eruptTimer.current !== null) window.clearTimeout(eruptTimer.current);
          eruptTimer.current = window.setTimeout(() => {
            if (!gone.current) setEruptingIds([]);
          }, 1350);
          await wallet.credit(commit.bonusWin, {
            gameId: 'cosmic-vault',
            roundId: `${vaultKey}:vault`,
          });
          if (!aborted()) {
            a.celebrate(commit.synergyTier === 'TRIPLE');
            fire(-1, commit.synergyTier === 'TRIPLE' ? 6 : 4);
            setBanner(`${commit.synergyTier} VAULT +${money(commit.bonusWin)}`);
            await pause(turbo ? 620 : 1080);
            if (!gone.current) setBanner('');
          }
        }
      }
      if (o.hits.length) {
        scene.strike(o.hits);
        setMessage(
          tr('Laser lines', 'เส้นเลเซอร์') + ' × ' + o.hits.length + '   +' + money(o.base * bet),
        );
        if (!aborted()) {
          a.lines(o.hits.length);
          o.hits.slice(0, 3).forEach((h) => fire(h.cells[h.cells.length - 1]));
          if (o.base >= 5 && !o.start.length) a.speak('lock');
        }
        await pause(turbo ? 430 : 850);
      }
      if (o.start.length) {
        let held = o.start;
        const update = (remaining: number, cell = -1) => {
          scene.lock(
            held.map((c) => c.cell),
            cell,
          );
          setCores(held);
          setLeft(remaining);
          const sum = held.reduce((s, c) => s + c.value * c.boost, 0);
          setWin((o.base + sum + (tierFor(held.length)?.value ?? 0)) * bet);
          setMessage(
            tr('LOCKED', 'ล็อกแล้ว') +
              ' ' +
              held.length +
              '/15  ·  ' +
              tr('RESPINS', 'รีสปิน') +
              ' ' +
              remaining,
          );
        };
        update(3);
        if (!aborted()) {
          a.speak('breach');
          fire(-1, 3);
          setBanner(tr('FREE RESPINS', 'รีสปินฟรี'));
          await pause(turbo ? 1200 : 2050);
          setBanner('');
        }
        for (const step of o.steps) {
          if (aborted()) break;
          a.scan(turbo);
          const ms = turbo ? 210 : 530;
          scene.scan(ms, step.drop?.cell);
          await pause(ms);
          if (aborted()) break;
          if (step.drop) {
            held = [...held, step.drop];
            update(3, step.drop.cell);
            a.latch(step.drop.boost);
            fire(step.drop.cell, step.drop.boost > 1 ? 2 : 1);
          } else update(step.left);
          await pause(turbo ? 230 : 520);
        }
        if (!aborted()) await pause(450);
        const all = [...o.start, ...o.steps.flatMap((s) => (s.drop ? [s.drop] : []))];
        if (!gone.current) {
          scene.lock(all.map((c) => c.cell));
          setCores(all);
          setLeft(0);
        }
      }
      if (gone.current) return;
      const finalWin = Math.round((o.win + vaultBonusWin) * 100) / 100;
      setWin(finalWin);
      const title = o.prize
        ? o.prize.name + ' JACKPOT'
        : finalWin >= 35 * bet
          ? 'COSMIC WIN'
          : finalWin >= 15 * bet
            ? 'MEGA WIN'
            : finalWin >= 5 * bet
              ? 'BIG WIN'
              : '';
      setMessage(
        title ||
          (finalWin > 0
            ? tr('Laser payout', 'รางวัลเลเซอร์') + '  +' + money(finalWin)
            : tr('3 keys or 6 stars open the vault', 'กุญแจ 3 ดอก หรือดาว 6 ดวง เปิดตู้โบนัส')),
      );
      if (title && !aborted()) {
        if (o.prize) a.speak('jackpot');
        a.celebrate(o.prize?.name === 'GRAND' || finalWin >= 35 * bet);
        fire(-1, o.prize?.name === 'GRAND' ? 7 : 4);
        setAward(title);
        const begin = performance.now(),
          duration = quiet ? 1 : turbo ? 460 : 1100;
        while (!aborted()) {
          const p = Math.min(1, (performance.now() - begin) / duration);
          setDisplay(finalWin * (1 - (1 - p) ** 3));
          if (p >= 1) break;
          await pause(25);
        }
        setDisplay(finalWin);
        await pause(turbo ? 630 : 1100);
      } else if (!aborted() && finalWin) await pause(280);
    } catch {
      setAuto(0);
      setMessage(
        settled
          ? tr('Round saved · Check history', 'บันทึกรอบแล้ว ดูประวัติได้')
          : tr('Round unavailable · Check credits', 'หมุนไม่ได้ โปรดตรวจสอบเครดิต'),
      );
    } finally {
      if (!gone.current) {
        a.finish();
        setAward('');
        setBanner('');
        setTease(undefined);
        setBalance(await wallet.getBalance());
        running.current = false;
        setBusy(false);
      }
    }
  }
  const info =
    bonus && busy && !award && nextTier
      ? tr(
          nextTier.name + ' in ' + (nextTier.count - coreCount) + ' more locks',
          'ล็อกอีก ' + (nextTier.count - coreCount) + ' ดวง รับ ' + nextTier.name,
        )
      : message || tr('3 keys or 6 stars open the vault', 'กุญแจ 3 ดอก หรือดาว 6 ดวง เปิดตู้โบนัส');
  return (
    <main
      className={
        'cv' +
        (quiet ? ' cv-quiet' : '') +
        (busy ? ' cv-live' : '') +
        (bonus ? ' cv-open' : '') +
        (award ? ' cv-pulse' : '')
      }
      aria-label="Cosmic Laser Vault"
    >
      <div className="cv-space" aria-hidden="true" />
      <div className="cv-stars" />
      <div className="cv-orbit">
        <i />
        <i />
        <i />
        <i />
      </div>
      <section className="cv-stage">
        <nav className="cv-nav">
          <button aria-label={tr('Back to Arcade Hub', 'กลับล็อบบี้')} onClick={onExitToHub}>
            <Icon id="exit" />
          </button>
          <button aria-label={tr('Sound', 'เสียง')} aria-pressed={sound} onClick={toggleSound}>
            <Icon id={sound ? 'sound' : 'mute'} />
          </button>
          <span />
          <button
            onClick={() => {
              onLocaleChange?.(locale === 'en' ? 'th' : 'en');
              setMessage('');
            }}
            aria-label="EN / TH"
            disabled={busy}
          >
            {locale === 'en' ? 'TH' : 'EN'}
          </button>
          <button
            aria-label={tr('Motion effects', 'เอฟเฟกต์')}
            aria-pressed={!quiet}
            onClick={() => {
              mutedMotion.current = !quiet;
              setQuiet(!quiet);
            }}
          >
            <Icon id="fx" />
          </button>
        </nav>
        <header className="cv-hero">
          <div className="cv-machine">
            <div className="cv-disc" />
            <div className="cv-disc cv-half" />
            <div className="cv-rim" />
            <div className="cv-light" />
          </div>
          {bonus && (
            <div className="cv-power">
              <div className="cv-axis" />
              <div className="cv-axis cv-axis2" />
              <div className="cv-crystal">
                <i />
              </div>
            </div>
          )}
          <img src="/assets/cosmic-vault/logo.webp" alt="Cosmic Laser Vault" draggable="false" />
          <div className="cv-signal">
            <span />
            {bonus ? tr('VAULT OPEN', 'เปิดตู้แล้ว') : 'HOLD & WIN'}
            <span />
          </div>
        </header>
        <section className="cv-pots" aria-label="Jackpots">
          {prizes.map((j, i) => (
            <button
              type="button"
              key={j.name}
              disabled={busy}
              onClick={() => {
                setChosen(i);
                open('jackpots');
              }}
              aria-label={j.name + ' ' + money(j.value * bet)}
              style={{ '--metal': colors[i] } as CSSProperties}
              className={bonus && coreCount >= j.count ? 'cv-won' : ''}
            >
              <strong>{j.name}</strong>
              <b>{(j.value * bet).toLocaleString('en-US')}</b>
              <small>
                <i />
                {bonus && busy
                  ? coreCount >= j.count
                    ? tr('OPEN', 'เปิด')
                    : tr(j.count - coreCount + ' left', 'อีก ' + (j.count - coreCount))
                  : j.count}
              </small>
              <span className="cv-rank" aria-hidden="true">
                {Array.from({ length: j.count }, (_, n) => (
                  <i key={n} className={bonus && n < coreCount ? 'lit' : ''} />
                ))}
              </span>
            </button>
          ))}
        </section>
        <TreasurePileDock
          compact
          className="cv-vault-dock"
          configs={COSMIC_GUARDIAN_CONFIGS}
          vaults={vaults}
          recentDeltas={recentDeltas}
          pulseNonce={pulseNonce}
          eruptingIds={eruptingIds}
          locale={locale}
          themeAccent="#00F0FF"
        />
        <div className="cv-rig">
          <div className="cv-casing">
            <div className="cv-board" ref={host} />
            <div className="cv-values">
              {cores.map((c) => (
                <span
                  key={c.cell}
                  style={{ gridColumn: (c.cell % 5) + 1, gridRow: Math.floor(c.cell / 5) + 1 }}
                >
                  <b>{Number((c.value * c.boost * bet).toFixed(2)).toLocaleString('en-US')}</b>
                  {c.boost > 1 && <em>×{c.boost}</em>}
                </span>
              ))}
            </div>
            {!ready && (
              <div className="cv-loading">
                {failed
                  ? tr('Unable to load WebGL · Reload', 'โหลด WebGL ไม่ได้ โปรดลองใหม่')
                  : tr('Charging vault…', 'กำลังเปิดระบบ…')}
                {failed && <button onClick={() => location.reload()}>↻</button>}
              </div>
            )}
            {tease && (
              <div className={'pulse-tease-banner pulse-tease-banner--' + tease}>
                {tease === 'unlock'
                  ? tr('VAULT BREACH', 'กำลังเปิดตู้')
                  : tease === 'goldRush'
                    ? tr('ONE MORE STAR', 'อีกหนึ่งดาว')
                    : tease === 'scatter'
                      ? tr('ONE MORE KEY', 'อีกหนึ่งกุญแจ')
                      : getAnticipationLabel(tease, locale)}
              </div>
            )}
            {banner && (
              <div className="pa-vo-banner">
                <span className="pa-vo-eyebrow">VAULT BREACHED</span>
                <b className="pa-vo-headline">{banner}</b>
              </div>
            )}
            {award && (
              <div className="cv-award">
                <div className="pa-vo-banner">
                  <span className="pa-vo-headline">{award}</span>
                </div>
                <b>{money(display)}</b>
              </div>
            )}
          </div>
          <div className="cv-sides" />
          <div className="cv-sides cv-right" />
          <div className="cv-meter">
            {bonus ? (
              <>
                <strong>{coreCount} / 15</strong>
                <span>{tr('FREE RESPINS', 'รีสปินฟรี')}</span>
                <div>
                  {[0, 1, 2].map((i) => (
                    <i className={i < left ? 'on' : ''} key={i} />
                  ))}
                </div>
              </>
            ) : (
              <>
                <div>
                  <b className="cv-key" />
                  {[0, 1, 2].map((i) => (
                    <i className={i < keys ? 'on' : ''} key={i} />
                  ))}
                </div>
                <span>{tr('VAULT LOCK', 'ล็อกตู้')}</span>
                <div>
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <i className={i < coreCount ? 'on' : ''} key={i} />
                  ))}
                  <b className="cv-core" />
                </div>
              </>
            )}
          </div>
        </div>
        <div className="cv-info" role="status">
          {preview && <b>{tr('PREVIEW', 'ตัวอย่าง')} · </b>}
          {info}
        </div>
        <section className="cv-console" aria-label={tr('Vault controls', 'แผงควบคุมตู้')}>
          <div className="cv-readouts">
            <button disabled={busy} onClick={() => open('credit')}>
              <small>
                {tr('CREDITS', 'เครดิต')} <b>＋</b>
              </small>
              <strong>{money(balance)}</strong>
            </button>
            <div>
              <small>{tr('BET', 'เดิมพัน')}</small>
              <div className="cv-step">
                <button
                  aria-label="−"
                  disabled={busy || stake === 0}
                  onClick={() => {
                    changeStake(-1);
                  }}
                >
                  −
                </button>
                <strong>{money(bet)}</strong>
                <button
                  aria-label="+"
                  disabled={busy || stake === bets.length - 1}
                  onClick={() => {
                    changeStake(1);
                  }}
                >
                  +
                </button>
              </div>
            </div>
            <div>
              <small>{preview ? tr('PREVIEW WIN', 'ตัวอย่าง') : tr('WIN', 'ชนะ')}</small>
              <strong>{money(win)}</strong>
            </div>
          </div>
          <div className="cv-deck">
            <button className="cv-pass" disabled={busy || !ready} onClick={() => open('buy')}>
              <i className="cv-pass-key" aria-hidden="true" />
              {tr('VAULT PASS', 'บัตรเปิดตู้')}
            </button>
            <button aria-pressed={turbo} disabled={busy} onClick={() => setTurbo(!turbo)}>
              <Icon id="turbo" />
              {tr('TURBO', 'เทอร์โบ')}
            </button>
            <button
              className="cv-spin"
              disabled={!ready}
              onClick={() => {
                if (running.current || auto) stop();
                else void play();
              }}
            >
              <i className="cv-hub-ring" aria-hidden="true" />
              <svg className="cv-charge" viewBox="0 0 100 100" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r="46"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  pathLength="15"
                  strokeDasharray={(bonus ? cores.length : busy ? 4 : 0) + ' 15'}
                />
              </svg>
              <Icon id={busy || auto ? 'stop' : 'spin'} />
              <span>{busy || auto ? tr('STOP', 'หยุด') : tr('SPIN', 'หมุน')}</span>
              {auto > 0 && <b>{auto}</b>}
            </button>
            <button
              disabled={busy && !auto}
              aria-pressed={!!auto}
              onClick={() => (auto ? setAuto(0) : open('auto'))}
            >
              <Icon id="auto" />
              {tr('AUTO', 'ออโต้')}
            </button>
            <button disabled={busy} onClick={() => open('rules')}>
              <Icon id="rules" />
              {tr('RULES', 'กติกา')}
            </button>
          </div>
        </section>
        <footer>
          <button disabled={busy} onClick={() => open('history')}>
            <Icon id="history" />
            {tr('History', 'ประวัติ')}
          </button>
          <span>{tr('DEMO CREDITS', 'เครดิตทดลอง')}</span>
          <button disabled={busy || !ready} onClick={() => open('director')}>
            DIRECTOR
          </button>
        </footer>
      </section>
      <canvas className="cv-burst" ref={sky} aria-hidden="true" />
      <dialog
        ref={modal}
        className="cv-modal"
        data-page={panel}
        onCancel={() => setPanel(undefined)}
        aria-labelledby="cv-title"
      >
        {panel && (
          <>
            <header>
              <h2 id="cv-title">{titles[panel]}</h2>
              <button aria-label={tr('Close', 'ปิด')} onClick={() => setPanel(undefined)}>
                <Icon id="close" />
              </button>
            </header>
            {panel === 'jackpots' && (
              <>
                <div className="cv-target" style={{ '--metal': colors[chosen] } as CSSProperties}>
                  <strong>{prizes[chosen].name}</strong>
                  <b>{money(prizes[chosen].value * bet)}</b>
                  <div>
                    {Array.from({ length: 15 }, (_, n) => (
                      <i key={n} className={n < prizes[chosen].count ? 'lit' : ''} />
                    ))}
                  </div>
                  {tr(
                    'Lock ' + prizes[chosen].count + ' stars · ×' + prizes[chosen].value + ' bet',
                    'ล็อกดาว ' +
                      prizes[chosen].count +
                      ' ดวง · ×' +
                      prizes[chosen].value +
                      ' ของเดิมพัน',
                  )}
                </div>
                <div className="cv-tabs">
                  {prizes.map((j, i) => (
                    <button key={j.name} aria-pressed={chosen === i} onClick={() => setChosen(i)}>
                      {j.name}
                    </button>
                  ))}
                </div>
                <p>
                  {tr(
                    'Three keys or six stars in one spin open the vault. Each new lock resets your three respins. Only the highest unlocked jackpot pays.',
                    'กุญแจ 3 ดอกหรือดาว 6 ดวงในรอบเดียวจะเปิดตู้ ดาวใหม่ทุกดวงเติมรีสปินกลับเป็น 3 ครั้ง รับแจ็กพอตสูงสุดที่เปิดได้ระดับเดียว',
                  )}
                </p>
              </>
            )}
            {panel === 'director' && (
              <>
                <p>
                  {tr(
                    'Preview a full round without changing credits or history.',
                    'ดูตัวอย่างได้โดยไม่หักเครดิตหรือบันทึกประวัติ',
                  )}
                </p>
                {(['lasers', 'breach', 'grand'] as const).map((v, i) => (
                  <button key={v} disabled={!ready} onClick={() => void play(false, v)}>
                    {['LASER WILD', 'VAULT BREACH', 'GRAND JACKPOT'][i]}
                  </button>
                ))}
                <button
                  onClick={() => {
                    setPanel(undefined);
                    audio.current?.celebrate(true);
                    fx.current?.fire(host.current!, -1, 7);
                  }}
                >
                  SUPERNOVA SHOW
                </button>
              </>
            )}
            {panel === 'history' && (
              <>
                {!history.length && <p>{tr('No rounds yet', 'ยังไม่มีประวัติ')}</p>}
                {history.map((h) => (
                  <p key={h.id}>
                    {getCatalogEntry(h.gameId)?.title ?? h.gameId}
                    <br />
                    {tr('Bet', 'เดิมพัน')} {money(h.bet)} · {tr('Win', 'ชนะ')} {money(h.totalWin)}
                  </p>
                ))}
              </>
            )}
            {panel === 'credit' && (
              <>
                <p>
                  {tr('Play credits only · No cash value', 'เครดิตทดลองเท่านั้น ไม่มีมูลค่าเป็นเงิน')}{' '}
                  · {money(balance)}
                </p>
                {wallet.isDemo && (
                  <button
                    onClick={() => {
                      setPanel(undefined);
                      void wallet.topUpDemo(5000);
                    }}
                  >
                    + 5,000
                  </button>
                )}
              </>
            )}
            {panel === 'auto' &&
              [10, 30, 50, 100].map((n) => (
                <button
                  key={n}
                  onClick={() => {
                    setPanel(undefined);
                    setAuto(n);
                  }}
                >
                  {n} {tr('SPINS', 'รอบ')}
                </button>
              ))}
            {panel === 'buy' && (
              <>
                <p>
                  {tr(
                    'Start with six locked stars and three free respins. Costs 20× your bet in demo credits.',
                    'เริ่มด้วยดาวล็อก 6 ดวงและรีสปินฟรี 3 ครั้ง ใช้เครดิตทดลอง 20 เท่าของเดิมพัน',
                  )}
                </p>
                <button onClick={() => void play(true)}>
                  {tr('CONFIRM', 'ยืนยัน')} · {money(bet * buyCost)}
                </button>
              </>
            )}
            {panel === 'rules' && (
              <>
                <p>
                  {tr(
                    'Match 3–5 gems from the left along any of 10 laser paths. WILD copies a gem. Each line pays its longest match times your bet.',
                    'เรียงอัญมณี 3–5 ชิ้นจากซ้ายตามแนวเลเซอร์ 10 เส้น WILD แทนอัญมณี จ่ายชุดที่ยาวที่สุดต่อเส้น คูณเดิมพัน',
                  )}
                </p>
                <div className="cv-table">
                  <div>
                    <span />
                    {[3, 4, 5].map((n) => (
                      <b key={n}>{n}</b>
                    ))}
                  </div>
                  {pays.map((row, i) => (
                    <div key={i}>
                      <i
                        style={{
                          backgroundPosition: (i % 3) * 50 + '% ' + Math.floor(i / 3) * 50 + '%',
                        }}
                      />
                      {row.map((v) => (
                        <span key={v}>×{v}</span>
                      ))}
                    </div>
                  ))}
                </div>
                <div className="cv-lines">
                  {lines.map((l, i) => (
                    <svg key={i} viewBox="0 0 100 54">
                      <polyline
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="5"
                        points={l
                          .map((v, k) => 10 + k * 20 + ',' + (9 + 18 * Math.floor(v / 5)))
                          .join(' ')}
                      />
                    </svg>
                  ))}
                </div>
                <p>
                  {tr(
                    'In one spin, get 6 stars or 3 keys anywhere. Keys become stars on a key trigger. Fill to at least 6 locks and get 3 free respins. A new lock resets the counter to 3.',
                    'เก็บดาว 6 ดวงหรือกุญแจ 3 ดอกในรอบเดียว กุญแจที่ครบจะแปลงเป็นดาว ล็อกอย่างน้อย 6 ช่อง รับรีสปินฟรี 3 ครั้ง ทุกดาวใหม่จะรีเซ็ตเป็น 3 ครั้ง',
                  )}
                </p>
                <p>
                  {tr(
                    'Each star pays 0.5–5× bet. Satellites boost one star up to ×100. Values include boosts. At zero respins or a full board, collect all stars plus the highest unlocked jackpot.',
                    'ดาวจ่าย 0.5–5 เท่าของเดิมพัน ดาวเทียมคูณดาวแต่ละดวงสูงสุด ×100 ตัวเลขรวมตัวคูณแล้ว เมื่อรีสปินหมดหรือเต็มกระดาน รับยอดรวมและแจ็กพอตที่ปลดได้สูงสุดระดับเดียว',
                  )}
                </p>
                {prizes.map((p) => (
                  <p key={p.name}>
                    {p.name} · {p.count} {tr('stars', 'ดวง')} · ×{p.value}
                  </p>
                ))}
              </>
            )}
          </>
        )}
      </dialog>
    </main>
  );
}
export const cosmicVault: GameModule = {
  id: 'cosmic-vault',
  catalog: getCatalogEntry('cosmic-vault')!,
  Component: VaultGame,
};
export default cosmicVault.Component;
