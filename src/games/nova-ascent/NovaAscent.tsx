import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameModuleProps } from '../../core/contracts';
import { InsufficientFundsError } from '../../core/wallet';
import { cancellableSleep } from '../../core/anticipation';
import { triggerHaptic } from '../aetherland/vfx';
import {
  BET_LEVELS,
  DEFAULT_BET,
  ROCKET_IDS,
  getRocketJackpotValues,
  classifyRocketWinTier,
  type RocketId,
  type HoldAndWinState,
} from '../triple-rocket/math';
import { NovaSession, type Request } from './session';
import { NovaSound } from './sound';
import { BuyPass, cues, Dialog, Plaque, Rules, Wheel, type Panel } from './controls';
import { Director, flightSeconds, fmt, names, now, reduceMotion } from './director';
import { bonusBeat, prizeCues, type Award } from '../triple-rocket/presentation';
import { World } from './World';
import { WinShow } from './WinShow';
import './nova.css';

export default function NovaAscent({
  wallet,
  locale,
  onLocaleChange,
  onExitToHub,
  onOpenHistory,
}: GameModuleProps) {
  const th = locale === 'th';
  const session = useMemo(() => new NovaSession(wallet), [wallet]);
  const sound = useMemo(() => new NovaSound(), []);
  const dir = useMemo(() => new Director(), []);
  const locked = useRef(false),
    gone = useRef(false),
    skip = useRef(false);
  const [ready, setReady] = useState(false),
    [error, setError] = useState(false);
  const [balance, setBalance] = useState(() => wallet.getSnapshot?.().balance ?? 0);
  const latestBalance = useRef(balance);
  const [hold, setHold] = useState(session.hold);
  const [betIndex, setBetIndex] = useState(() =>
    BET_LEVELS.findIndex((b) => b === (session.hold?.bet ?? DEFAULT_BET)),
  );
  const bet = BET_LEVELS[betIndex];
  const [win, setWin] = useState(session.currentWin);
  const [panel, setPanel] = useState<Panel>();
  const [busy, setBusy] = useState(false),
    [turbo, setTurbo] = useState(false);
  const [auto, setAuto] = useState(0),
    [autoBonus, setAutoBonus] = useState(false);
  const [preview, setPreview] = useState(false);
  const [headline, setHeadline] = useState('');
  const [launching, setLaunching] = useState(0);
  const [award, setAward] = useState<Award>();
  const [muted, setMuted] = useState(false);
  const [finalHold, setFinalHold] = useState<HoldAndWinState>();
  const [lineCount, setLineCount] = useState(0);
  const [callout, setCallout] = useState('');
  const blocked = !ready || busy || !!hold;
  const jackpots = getRocketJackpotValues(bet);
  const autoOn = hold ? autoBonus : auto > 0;
  const freeze = !!panel || !!award || !!hold?.pendingWheelSpins;
  const titles = {
    director: 'DIRECTOR',
    rules: th ? 'ตารางรางวัล' : 'PAYTABLE',
    buy: th ? 'ซื้อบัตร' : 'BUY PASS',
    auto: th ? 'หมุนอัตโนมัติ' : 'AUTO SPIN',
    funds: th ? 'เครดิตไม่เพียงพอ' : 'LOW CREDITS',
  };

  useEffect(() => {
    gone.current = false;
    // Credit the account immediately, but reveal the balance only once the reel or wheel settles.
    const unsubscribe = wallet.subscribe((s) => {
      latestBalance.current = s.balance;
      if (!locked.current && !session.hold?.pendingWheelSpins) setBalance(s.balance);
    });
    const awake = () => sound.start();
    window.addEventListener('pointerdown', awake, { once: true });
    return () => {
      gone.current = true;
      window.removeEventListener('pointerdown', awake);
      unsubscribe();
      sound.destroy();
    };
  }, [session, sound, wallet]);

  const startWorld = useCallback(() => {
    if (session.hold) {
      dir.reels?.enterHoldMode(session.hold);
      sound.bonus = true;
    }
    setReady(true);
  }, [session, dir, sound]);
  const failWorld = useCallback(() => setError(true), []);
  useEffect(() => {
    dir.sync(session.growth.getRocketsForBet(bet), hold?.activeRockets, preview);
  }, [dir, session, bet, preview, hold, ready]);
  useEffect(() => {
    if (!callout) return;
    const timer = setTimeout(() => setCallout(''), 1700);
    return () => clearTimeout(timer);
  }, [callout]);

  function present(label: Award, value: number) {
    const cues = prizeCues(label, value, bet);
    setAward(label);
    dir.win(label, cues.major);
    sound.celebrate(label, value, bet);
    if (cues.major && !reduceMotion()) triggerHaptic(label === 'grand' ? 'euphoria' : 'big');
  }
  const stop = () => {
    skip.current = true;
    dir.reels?.skipCurrentSpin();
    sound.resolve();
  };
  const done = () => gone.current || skip.current;

  async function launch(ids: RocketId[]) {
    if (done()) return;
    const duration = flightSeconds[ids.length];
    const start = now();
    const still = reduceMotion();
    const length = still ? 0.48 : duration;
    if (!still) dir.flight = { ids, start, duration };
    setLaunching(ids.length);
    if (still) sound.boom();
    else triggerHaptic(ids.length === 3 ? 'euphoria' : 'big');
    await new Promise<void>((resolve) => {
      function frame() {
        const elapsed = now() - start;
        if (elapsed >= length || done()) {
          resolve();
          return;
        }
        if (!still) sound.drop(elapsed, duration);
        requestAnimationFrame(frame);
      }
      frame();
    });
    sound.drop(-1);
    dir.flight = undefined;
    if (!gone.current) setLaunching(0);
  }

  function applyHold(h: HoldAndWinState, total: number) {
    setWin(total);
    if (h.active || h.pendingWheelSpins) {
      setHold(h);
      return;
    }
    setHold(null);
    setAutoBonus(false);
    setFinalHold(h);
    sound.bonus = false;
    setCallout('');
    present(h.grandAwarded ? 'grand' : 'total', total);
  }

  function dismiss() {
    dir.dismiss();
    sound.dismiss();
    if (finalHold) dir.reels?.exitHoldMode();
    setAward(undefined);
    setFinalHold(undefined);
  }

  async function play(request: Request = {}) {
    if (locked.current) {
      stop();
      return;
    }
    if (!ready || error || hold?.pendingWheelSpins || award || (hold && (request.buy || request.cue))) return;
    if (request.cue === 'STAGE_3_ALL') {
      setPreview((v) => !v);
      setPanel(undefined);
      return;
    }
    locked.current = true;
    setPanel(undefined);
    setCallout('');
    setBusy(true);
    dir.spinning = true;
    setLineCount(0);
    setPreview(false);
    skip.current = false;
    const boardView = dir.reels!;
    sound.start();
    sound.spin();
    try {
      if (hold) {
        const tease = hold.respinsLeft === 1 || hold.lockedCount >= 12;
        if (tease) {
          setHeadline(
            hold.lockedCount >= 12 ? (th ? 'ลุ้น GRAND!' : 'GRAND IN SIGHT') : th ? 'รีสปินสุดท้าย' : 'LAST RESPIN',
          );
          if (!reduceMotion()) sound.suspense(5.5 * bonusBeat);
        }
        const { step, total } = await session.respin();
        if (gone.current) return;
        await boardView.spinManualHoldStep(step, {
          suspense: tease,
          onCoinLock: (_, n) => {
            sound.lock(n);
            if (n >= 14) dir.pulse = now();
          },
          onBoost: () => {
            sound.charge(2);
            setCallout(th ? 'เพิ่มตัวคูณ' : 'PRISM BOOST');
          },
          onCollector: () => {
            sound.payout();
            setCallout(th ? 'ดูดเหรียญ' : 'COLLECTOR');
          },
        });
        if (gone.current) return;
        sound.resolve(step.respinReset);
        applyHold(step.state, total);
        return;
      }

      const outcome = await session.start(bet, {
        ...request,
        idempotencyKey: crypto.randomUUID?.() ?? String(performance.now()),
      });
      if (gone.current) return;
      setWin(0);
      const { grid, baseWin, winLines, flyEvents, holdAndWinInit: bonus, triggeredRockets: ids } = outcome;
      const tease =
        grid
          .slice(0, 4)
          .flat()
          .filter((s) => s === 'WHEEL').length >= 2 || baseWin >= bet * 5;
      await boardView.spinBaseGrid(grid, {
        turbo,
        anticipate: tease,
        onColumnStop: (col) => {
          sound.stopReel(col);
          if (col === 3 && tease && !skip.current && !reduceMotion()) {
            setHeadline(th ? 'ลุ้นรีลสุดท้าย' : 'FINAL REEL');
            sound.suspense(turbo ? 0.42 : 1.15);
          }
        },
      });
      if (gone.current) return;
      sound.resolve(!!bonus || baseWin > 0);
      setHeadline('');
      setBalance(latestBalance.current);
      setWin(baseWin);
      if (winLines.length) {
        boardView.highlightWinLines(winLines);
        if (!bonus) setLineCount(winLines.length);
        if (!turbo && !skip.current && !reduceMotion() && (bonus || baseWin >= bet * 5)) {
          await cancellableSleep(350, () => skip.current || gone.current);
          if (gone.current) return;
        }
      }
      if (flyEvents.length) {
        boardView.highlightRocketCells(flyEvents);
        if (!done() && !reduceMotion()) {
          const duration = dir.send(flyEvents, turbo);
          await new Promise<void>((resolve) => {
            const start = now();
            const tick = () => {
              const t = now();
              if (!done()) dir.collect(t, (i) => sound.charge(i, dir.thrust[i]));
              if (done() || (t - start) * 1000 > duration + 18) {
                dir.trails = [];
                resolve();
                return;
              }
              requestAnimationFrame(tick);
            };
            tick();
          });
        }
      }
      if (gone.current) return;
      dir.sync(outcome.rocketsSnapshot, ids);
      if (bonus) {
        setAuto(0);
        setAutoBonus(false);
        await launch(ids);
        if (gone.current) return;
        sound.bonus = true;
        boardView.enterHoldMode(bonus);
        setHold(bonus);
        setWin(baseWin + bonus.totalBonusMult * bet);
      } else if (baseWin >= bet * 5) {
        const tier = classifyRocketWinTier(baseWin, bet);
        present(tier === 'EUPHORIA' ? 'euphoria' : tier === 'MEGA' ? 'mega' : 'big', baseWin);
      } else if (baseWin > 0) {
        sound.payout();
        setCallout('+' + fmt(baseWin));
      }
    } catch (e) {
      setAuto(0);
      setAutoBonus(false);
      if (e instanceof InsufficientFundsError) setPanel('funds');
      else {
        console.error(e);
        setError(true);
      }
    } finally {
      locked.current = false;
      dir.spinning = false;
      if (!gone.current) {
        setBalance(latestBalance.current);
        setBusy(false);
        setHeadline('');
      }
    }
  }

  useEffect(() => {
    if (!ready || busy || freeze || !autoOn || error) return;
    const id = window.setTimeout(
      () => {
        if (!hold) setAuto((v) => Math.max(0, v - 1));
        void play();
      },
      hold ? 820 : turbo ? 170 : 700,
    );
    return () => window.clearTimeout(id);
  }, [auto, autoBonus, hold, busy, ready, freeze, turbo, error]);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.code === 'Escape' && locked.current) {
        stop();
        return;
      }
      if (e.repeat || freeze || error || document.querySelector('dialog[open]')) return;
      if (e.shiftKey && !blocked && !auto) {
        if (e.code === 'KeyD') setPanel('director');
        if (e.code === 'KeyF') setPreview((v) => !v);
      }
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        void play();
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const changeBet = (offset: number) => {
    setBetIndex((i) => i + offset);
    setWin(0);
    setLineCount(0);
    setPreview(false);
  };
  const openAuto = () => {
    if (hold) setAutoBonus((v) => !v);
    else if (auto) setAuto(0);
    else setPanel('auto');
  };
  const showWheel = ready && !!hold?.pendingWheelSpins && !busy && !error;

  const hide = !!(showWheel || award || launching);
  const selected = hold?.activeRockets;
  const bankClosed = blocked || !!auto;
  const message = hold
    ? (session.demo ? 'DEMO · ' : '') +
      'HOLD & WIN  ·  ' +
      hold.lockedCount +
      '/15  ·  ' +
      hold.respinsLeft +
      (th ? ' ครั้ง' : ' LEFT')
    : preview
      ? 'FULL POWER'
      : lineCount
        ? th
          ? 'ชนะ ' + lineCount + ' เส้น'
          : lineCount + (lineCount === 1 ? ' WINNING LINE' : ' WINNING LINES')
        : '';
  const jp = ['MINI', 'MINOR', 'GRAND', 'SUPER', 'MAJOR'] as const;
  return (
    <div className={'na-page' + (hold ? ' na-bonus' : '') + (busy ? ' na-turn' : '')}>
      <World dir={dir} onReady={startWorld} onError={failWorld} />
      <div className={'na-console' + (hide ? ' na-hidden' : '')} inert={hide}>
        <header className="na-header">
          <button disabled={busy} onClick={onExitToHub} aria-label="Lobby">
            <svg viewBox="0 0 24 24">
              <path d="M2 11 13 1v6h9v10h-9v6z" />
            </svg>
          </button>
          <button onClick={() => onLocaleChange?.(th ? 'en' : 'th')} aria-label="Language">
            {th ? 'EN' : 'TH'}
          </button>
          <h1 aria-label="Nova Ascent">
            <span>N</span>
            <i />
            <span>VA ASCENT</span>
          </h1>
          <button
            aria-label="History"
            disabled={busy}
            onClick={() => {
              setAuto(0);
              setAutoBonus(false);
              onOpenHistory?.();
            }}
          >
            <svg viewBox="0 0 24 24">
              <path d="M2 2v9h9L7.4 7.4a6.7 6.7 0 1 1-1.6 7.7H2a10.3 10.3 0 1 0 2.9-10.2zM11 8h2v4l3 2-1.4 1.9L11 13Z" />
            </svg>
          </button>
          <button
            aria-label="Sound"
            aria-pressed={!muted}
            onClick={() => {
              sound.start();
              setMuted(sound.toggle());
              setCallout(th ? (sound.muted ? 'ปิดเสียง' : 'เปิดเสียง') : sound.muted ? 'SOUND OFF' : 'SOUND ON');
            }}
          >
            <svg viewBox="0 0 24 24">
              <path d="M1 8h5l7-6v20l-7-6H1Z" />
              <path
                d={
                  muted
                    ? 'm16 7 3 3 3-3 2 2-3 3 3 3-2 2-3-3-3 3-2-2 3-3-3-3z'
                    : 'M16 7q6 5 0 10ZM19 3q9 9 0 18l-2-2q8-7 0-14Z'
                }
              />
            </svg>
          </button>
        </header>
        <section className="na-prizes">
          {jp.map((id) => (
            <div key={id}>
              <i className="na-bezel" />
              <span>{id}</span>
              <b>{fmt(jackpots[id])}</b>
            </div>
          ))}
        </section>
        <div className="na-hangar">
          {ROCKET_IDS.map((id, i) => (
            <div key={id} data-inactive={!!selected && !selected.includes(id)}>
              <b>{names[i]}</b>
              <span>
                {['×2 / ×3', th ? 'เก็บ + วงล้อ' : 'COLLECT + WHEEL', th ? '4 รีสปิน' : '4 RESPINS'][i]}
              </span>
            </div>
          ))}
        </div>
        <div
          className="na-frame"
          onClick={() => {
            if (busy) stop();
          }}
        >
          <i className="na-wings" />
        </div>
        {headline && (
          <div className="pulse-tease-banner na-tease" role="status">
            {headline}
          </div>
        )}
        {callout && (
          <div role="status" className="pa-vo-banner na-note">
            {callout}
          </div>
        )}
        <footer className="na-deck">
          <div className="na-trim">
            <button disabled={bankClosed} onClick={() => setPanel('director')}>
              DIRECTOR
            </button>
            {message && <strong>{message}</strong>}
            {!hold && (
              <button className="na-speed" aria-pressed={turbo} onClick={() => setTurbo((v) => !v)}>
                ϟ TURBO
              </button>
            )}
            <button
              disabled={busy}
              onClick={() => {
                setAuto(0);
                setAutoBonus(false);
                setPanel('rules');
              }}
            >
              {th ? 'กติกา' : 'INFO'}
            </button>
          </div>
          <div className="na-buttons">
            <Plaque disabled={bankClosed} onClick={() => setPanel('buy')}>
              {th ? 'ซื้อบัตร' : 'BUY'}
            </Plaque>
            <Plaque label="Lower bet" onClick={() => changeBet(-1)} disabled={bankClosed || betIndex === 0}>
              −
            </Plaque>
            <button
              disabled={!ready || showWheel}
              aria-label={busy ? 'Stop' : 'Spin'}
              className="na-spin"
              onPointerDown={() => {
                dir.pressed = true;
              }}
              onPointerUp={() => {
                dir.pressed = false;
              }}
              onPointerLeave={() => {
                dir.pressed = false;
              }}
              onPointerCancel={() => {
                dir.pressed = false;
              }}
              onClick={() => void play()}
            >
              <svg viewBox="0 0 64 64">
                <path
                  d={
                    busy
                      ? 'M16 14h32q2 0 2 2v32q0 2-2 2H16q-2 0-2-2V16q0-2 2-2'
                      : 'M59 25H38l7-7A19 19 0 0 0 13 32H3A29 29 0 0 1 52 11l7-7ZM5 39h21l-7 7a19 19 0 0 0 32-14h10a29 29 0 0 1-49 21l-7 7Z'
                  }
                />
              </svg>
            </button>
            <Plaque
              label="Raise bet"
              onClick={() => changeBet(1)}
              disabled={bankClosed || betIndex === BET_LEVELS.length - 1}
            >
              +
            </Plaque>
            <Plaque accent={autoOn} disabled={busy && !autoOn} onClick={openAuto}>
              {autoOn ? (hold ? 'AUTO ✓' : '■ ' + auto) : 'AUTO'}
            </Plaque>
          </div>
          <div className="na-stats">
            <div>
              <span>{th ? 'เครดิต' : 'BALANCE'}</span>
              <b>{fmt(balance)}</b>
            </div>
            <div>
              <span>{th ? 'เดิมพัน' : 'BET'}</span>
              <b>{bet}</b>
            </div>
            <div>
              <span>{th ? 'รางวัล' : 'WIN'}</span>
              <b aria-live="polite">{fmt(win)}</b>
            </div>
          </div>
        </footer>
      </div>
      {!ready && !error && (
        <div className="na-loading" role="status">
          {th ? 'กำลังเตรียมยาน…' : 'PREPARING LAUNCH…'}
        </div>
      )}
      {launching > 0 && (
        <button className="na-flight" onClick={stop} aria-label="Skip">
          <strong>
            {launching === 3
              ? 'TRIPLE LAUNCH'
              : launching === 2
                ? 'DUAL LAUNCH'
                : names[ROCKET_IDS.indexOf(dir.active[0])] + ' LAUNCH'}
          </strong>
          <span>{th ? 'แตะเพื่อข้าม' : 'TAP TO SKIP'}</span>
        </button>
      )}
      {award && (
        <WinShow
          award={award}
          bet={bet}
          win={win}
          demo={session.demo}
          th={th}
          sound={sound}
          dismiss={dismiss}
          count={finalHold?.lockedCount}
        />
      )}
      {panel && (
        <Dialog title={titles[panel]} close={() => setPanel(undefined)}>
          {panel === 'rules' && <Rules th={th} growth={session.growth.getRocketsForBet(bet)} />}
          {panel === 'buy' && <BuyPass th={th} bet={bet} buy={(buy) => void play({ buy })} />}
          {panel === 'auto' &&
            [10, 30, 50, 100].map((n) => (
              <Plaque
                key={n}
                onClick={() => {
                  setAuto(n);
                  setPanel(undefined);
                }}
              >
                {n} {th ? 'รอบ' : 'SPINS'}
              </Plaque>
            ))}
          {panel === 'director' && (
            <>
              <p>
                {th ? 'พรีวิว ไม่มีผลกับเครดิตหรือพลังสะสม' : 'Preview only · Credits and progress stay unchanged'}
              </p>
              {cues.map(([cue, label]) => (
                <Plaque
                  key={cue}
                  onClick={() => {
                    setAuto(0);
                    void play({ cue });
                  }}
                >
                  {label}
                </Plaque>
              ))}
            </>
          )}
          {panel === 'funds' && (
            <Plaque
              onClick={() => {
                void wallet.topUpDemo(5000);
                setPanel(undefined);
              }}
            >
              +5,000
            </Plaque>
          )}
        </Dialog>
      )}
      {showWheel && hold && (
        <Wheel
          dir={dir}
          onError={() => setError(true)}
          key={hold.pendingWheelSpins}
          count={hold.pendingWheelSpins}
          session={session}
          sound={sound}
          th={th}
          collect={(total, h) => {
            setBalance(latestBalance.current);
            dir.reels?.updateHoldCoinValues(h);
            applyHold(h, total);
          }}
        />
      )}
      {error && (
        <Dialog title={th ? 'เปิดฉาก 3D ไม่สำเร็จ' : 'Unable to open the 3D stage'}>
          <Plaque onClick={() => location.reload()}>{th ? 'โหลดใหม่' : 'RELOAD'}</Plaque>
          <Plaque onClick={onExitToHub}>LOBBY</Plaque>
        </Dialog>
      )}
    </div>
  );
}
