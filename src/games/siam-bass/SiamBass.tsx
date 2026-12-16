import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameModuleProps } from '../../core/contracts';
import { InsufficientFundsError } from '../../core/wallet';
import { cancellableSleep } from '../../core/anticipation';
import { FireworksCanvas, triggerHaptic, type FireworksCanvasHandle } from '../aetherland/vfx';
import { RocketReelBoard } from '../triple-rocket/pixi/RocketReelBoard';
import {
  BET_LEVELS,
  DEFAULT_BET,
  ROCKET_IDS,
  getRocketJackpotValues,
  classifyRocketWinTier,
  type RocketGrid,
  type HoldAndWinState,
} from '../triple-rocket/math';
import { SiamSession, type Request } from './session';
import { FestivalSound } from './sound';
import { art, GrandSiamStage, records } from './stage';
import { BuyPass, cues, Dialog, Plaque, Rules, Wheel, type Panel } from './controls';
import { fountain, launch, reduceMotion } from './show';
import { GoldAmount, Marquee, WinShow } from './WinShow';
import type { CoinRain } from './coinRain';
import { bonusBeat, showDuration, dropTime, prizeCues, type Award } from './timing';
import { DeckSpectrum } from './DeckSpectrum';
import './siam.css';

const initialGrid: RocketGrid = [
  ['DRUM', 'ROCKET_PURPLE', 'Q'],
  ['K', 'FROG', 'FAN'],
  ['WHEEL', 'ROCKET_RED', 'WILD'],
  ['FAN', 'ENVELOPE', 'A'],
  ['FROG', 'ROCKET_GREEN', 'DRUM'],
];
const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
const names = ['NAGA KING', 'FIRE EMPRESS', 'THUNDER GIANT'];
const plaques = ['violet', 'ruby', 'jade'];
const features = ['×2 / ×3', 'COLLECT + WHEEL', '4 RESPINS'];
const powers = ['พญานาค ×2 / ×3', 'ราชินีดูดเหรียญ + กงล้อ', 'ยักษ์ 4 รีสปิน'];

export default function SiamBass({
  wallet,
  locale,
  onLocaleChange,
  onExitToHub,
  onOpenHistory,
}: GameModuleProps) {
  const th = locale === 'th';
  const session = useMemo(() => new SiamSession(wallet), [wallet]);
  const sound = useMemo(() => new FestivalSound(), []);
  const root = useRef<HTMLDivElement>(null),
    cast = useRef<HTMLDivElement>(null),
    board = useRef<HTMLDivElement>(null);
  const stage = useRef<GrandSiamStage | null>(null),
    reels = useRef<RocketReelBoard | null>(null);
  const platter = useRef<HTMLImageElement>(null);
  const cinema = useRef<HTMLVideoElement>(null);
  const coins = useRef<HTMLDivElement>(null);
  const rain = useRef<CoinRain | null>(null);
  const fx = useRef<FireworksCanvasHandle>(null);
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
  const [phase, setPhase] = useState(-1);
  const [award, setAward] = useState<Award>();
  const [muted, setMuted] = useState(false);
  const [lastHold, setLastHold] = useState(false);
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
    const actors = new GrandSiamStage(cast.current!, sound);
    stage.current = actors;
    let active = true;
    const boardReady = new Promise<void>((resolve, reject) => {
      reels.current = new RocketReelBoard(board.current!, initialGrid, {
        festival: true,
        symbols: records,
        coin: art('coin'),
        columnColors: [0x100d2e, 0x190f32],
        divider: 0x5be6ff,
        onLoad: (ok) => (ok ? resolve() : reject(Error('Reel assets unavailable'))),
      });
    });
    Promise.all([boardReady, actors.mount()])
      .then(() => {
        if (!active) return;
        if (session.hold) {
          reels.current?.enterHoldMode(session.hold);
          sound.bonus = true;
        }
        setReady(true);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      gone.current = true;
      window.removeEventListener('pointerdown', awake);
      unsubscribe();
      sound.destroy();
      actors.destroy();
      reels.current?.destroy();
    };
  }, [session, sound, wallet]);

  useEffect(() => {
    const host = coins.current;
    if (!ready || !host || reduceMotion() || !window.WebGL2RenderingContext) return;
    let active = true;
    void import('./coinRain')
      .then(({ CoinRain }) => {
        if (active) rain.current = new CoinRain(host);
      })
      .catch(() => {
        /* The lightweight coin animation remains available on constrained devices. */
      });
    return () => {
      active = false;
      rain.current?.destroy();
      rain.current = null;
    };
  }, [ready]);

  useEffect(() => {
    stage.current?.sync(
      preview ? session.growth.forceStage3Preview(bet) : session.growth.getRocketsForBet(bet),
      hold?.activeRockets,
    );
  }, [session, bet, preview, hold, ready]);

  useEffect(() => {
    if (!callout) return;
    const id = window.setTimeout(() => setCallout(''), 1900);
    return () => window.clearTimeout(id);
  }, [callout]);

  // Accelerate the platter without resetting its angle when a player taps Stop.
  useEffect(() => {
    const vinyl = platter.current?.getAnimations()[0];
    if (!vinyl || reduceMotion()) return;
    const rate = vinyl.playbackRate,
      target = busy ? 8 : 1,
      start = performance.now();
    let frame = 0;
    const ramp = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / (busy ? 190 : 410)));
      vinyl.updatePlaybackRate(rate + (target - rate) * t * t * (3 - 2 * t));
      if (t < 1) frame = requestAnimationFrame(ramp);
    };
    frame = requestAnimationFrame(ramp);
    return () => cancelAnimationFrame(frame);
  }, [busy]);

  const shower = useCallback((power: 'grand' | 'major' | 'drop') => {
    if (reduceMotion() || gone.current) return;
    if (rain.current) rain.current.burst(power);
    else if (root.current) fountain(root.current);
  }, []);

  function burst(large = false, drop = false) {
    if (reduceMotion()) return;
    stage.current?.shock();
    fx.current?.launchSalvo(large ? 'euphoria' : 'big');
    triggerHaptic(large ? 'euphoria' : 'big');
    if (large) shower(drop ? 'drop' : 'major');
  }

  const finale = useCallback(() => {
    if (!award || reduceMotion() || gone.current) return;
    fx.current?.launchSalvo(award === 'grand' ? 'euphoria' : 'big');
    shower(award === 'grand' ? 'grand' : 'major');
  }, [award, shower]);

  function present(label: Award, value: number) {
    const cues = prizeCues(label, value, bet);
    setAward(label);
    sound.celebrate(label, value, bet);
    if (!cues.quiet) burst(cues.major);
  }

  function clearEffects() {
    rain.current?.clear();
    root.current?.querySelectorAll('.sb-particle').forEach((el) => {
      el.getAnimations().forEach((a) => a.cancel());
      el.remove();
    });
  }

  async function tripleDrop() {
    const actors = stage.current!;
    if (reduceMotion()) {
      sound.voice('drop');
      setPhase(4);
      await cancellableSleep(600, () => skip.current || gone.current);
    } else {
      const start = performance.now();
      const film = cinema.current;
      // Never delay a spin on bandwidth or a decoder. Pixi runs the same cues underneath.
      let playing = !!film && film.readyState >= 2;
      if (film && playing) {
        film.currentTime = 0;
        void film.play().catch(() => {
          playing = false;
        });
      }
      let last = -1;
      await new Promise<void>((resolve) => {
        const tick = (now: number) => {
          const t = (now - start) / 1000;
          if (t >= showDuration || skip.current || gone.current) {
            film?.pause();
            film?.classList.remove('is-live');
            resolve();
            return;
          }
          if (film && playing) {
            if (Math.abs(film.currentTime - t) > 0.32) {
              playing = false;
              film.pause();
            }
            film.classList.toggle('is-live', playing && film.currentTime > 0);
          }
          actors.showTime = t;
          sound.drop(t);
          const cue = Math.min(dropTime, Math.floor(t));
          if (cue !== last) {
            last = cue;
            setPhase(cue);
            if (cue === dropTime) burst(true, true);
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }
    clearEffects();
    actors.showTime = -1;
    sound.drop(-1);
    if (!gone.current) setPhase(-1);
  }

  function applyHold(h: HoldAndWinState, total: number) {
    setWin(total);
    if (h.active || h.pendingWheelSpins) {
      setHold(h);
      return;
    }
    setHold(null);
    setAutoBonus(false);
    setLastHold(true);
    sound.bonus = false;
    setCallout('');
    present(h.grandAwarded ? 'grand' : 'total', total);
  }

  function dismiss() {
    clearEffects();
    sound.dismiss();
    if (lastHold) reels.current?.exitHoldMode();
    setAward(undefined);
    setLastHold(false);
  }

  async function play(request: Request = {}) {
    if (locked.current) {
      skip.current = true;
      reels.current?.skipCurrentSpin();
      sound.resolve();
      root.current
        ?.querySelectorAll('.sb-particle')
        .forEach((el) => el.getAnimations().forEach((a) => a.finish()));
      return;
    }
    if (!ready || error || hold?.pendingWheelSpins || award || (hold && (request.buy || request.cue)))
      return;
    if (request.cue === 'STAGE_3_ALL') {
      setPreview((v) => !v);
      setPanel(undefined);
      return;
    }
    locked.current = true;
    setPanel(undefined);
    setCallout('');
    setBusy(true);
    setLineCount(0);
    setPreview(false);
    skip.current = false;
    const boardView = reels.current!,
      performers = stage.current!;
    sound.start();
    sound.spin();
    try {
      if (hold) {
        const tease = hold.respinsLeft === 1 || hold.lockedCount >= 12;
        if (tease) {
          setHeadline(
            hold.lockedCount >= 12
              ? th
                ? 'ลุ้น GRAND!'
                : 'GRAND IN SIGHT'
              : th
                ? 'รีสปินสุดท้าย'
                : 'LAST RESPIN',
          );
          if (!reduceMotion()) sound.suspense(5.5 * bonusBeat);
        }
        const { step, total } = await session.respin();
        await boardView.spinManualHoldStep(step, {
          suspense: tease,
          onCoinLock: (_, n) => sound.lock(n),
          onBoost: () => {
            sound.charge(2);
            setCallout(th ? 'เพิ่มตัวคูณ' : 'NAGA BOOST');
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
      const {
        grid,
        baseWin,
        winLines,
        flyEvents,
        holdAndWinInit: bonus,
        triggeredRockets: ids,
      } = outcome;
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
        await launch(root.current!, performers, flyEvents, turbo || skip.current);
      }
      if (gone.current) return;
      performers.sync(outcome.rocketsSnapshot, ids);
      if (bonus) {
        setAuto(0);
        setAutoBonus(false);
        if (ids.length === 3) await tripleDrop();
        else {
          setCallout(ids.length === 2 ? 'DOUBLE DROP' : names[ROCKET_IDS.indexOf(ids[0])]);
          sound.boom();
          burst();
          await cancellableSleep(turbo ? 380 : 820, () => skip.current || gone.current);
        }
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
      if (e.repeat || freeze || error || document.querySelector('dialog[open]')) return;
      if (e.shiftKey && !blocked) {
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
  const spinLabel = busy ? (th ? 'หยุด' : 'STOP') : th ? 'หมุน' : 'SPIN';
  const showLabel = ['', '', 'SIAM…', 'SIAM…', 'TRIPLE DROP'][phase];

  return (
    <div
      className={'sb-page' + (phase >= 0 ? ' sb-show' : '') + (phase === 4 ? ' sb-drop' : '')}
      ref={root}
    >
      <div className="sb-horizon" />
      <div className="sb-cabinet" inert={!!award || phase >= 0}>
        <header className="sb-header">
          <button disabled={busy} onClick={onExitToHub} aria-label="Lobby">
            <svg viewBox="0 0 24 24">
              <path d="M12 2 1 12l11 10v-6h10V8H12Z" />
            </svg>
          </button>
          <button onClick={() => onLocaleChange?.(th ? 'en' : 'th')}>{th ? 'EN' : 'TH'}</button>
          <img className="sb-logo" alt="SIAM BASS" src={art('logo')} />
          <button
            aria-label="History"
            onClick={() => {
              setAuto(0);
              setAutoBonus(false);
              onOpenHistory?.();
            }}
            disabled={busy}
          >
            <svg viewBox="0 0 24 24">
              <path d="M12 2A10 10 0 1 1 2 12h4a6 6 0 1 0 2-4L11 11H1V1l4 4q3-3 7-3m-1 5v6l5 3 1-2-4-2V7Z" />
            </svg>
          </button>
          <button
            aria-label="Sound"
            aria-pressed={!muted}
            onClick={() => {
              sound.start();
              setMuted(sound.toggle());
              setCallout(sound.muted ? 'SOUND OFF' : 'SOUND ON');
            }}
          >
            <svg viewBox="0 0 24 24">
              <path d="M2 8h5l7-5v18l-7-5H2Z" />
              <path
                d={
                  muted
                    ? 'm16 9 2-2 2 3 2-3 2 2-2 3 2 3-2 2-2-3-2 3-2-2 2-3Z'
                    : 'M16 7q6 5 0 10V7m3-4q10 9 0 18l-1-3q7-6 0-12Z'
                }
              />
            </svg>
          </button>
        </header>
        <div className="sb-prizes">
          {Object.entries(jackpots)
            .reverse()
            .map(([key, n]) => (
              <div key={key}>
                <b>{key}</b>
                <strong>{fmt(n)}</strong>
              </div>
            ))}
        </div>
        <section className="sb-stage">
          <div className="sb-cast" ref={cast} />
          {ready && !reduceMotion() && (
            <video
              ref={cinema}
              className="sb-concert"
              aria-hidden="true"
              muted
              playsInline
              preload="auto"
              src="/assets/siam-bass/triple-drop.mp4"
            />
          )}
          <div className="sb-names">
            {ROCKET_IDS.map((id, i) => (
              <div key={id} className={hold && !hold.activeRockets.includes(id) ? 'sb-dim' : ''}>
                <img alt="" src={art(plaques[i])} />
                <b>{names[i]}</b>
                <span>{th ? powers[i] : features[i]}</span>
              </div>
            ))}
          </div>
          {callout && !showWheel && (
            <div className="pa-vo-banner sb-callout" role="status">
              {callout.startsWith('+') ? (
                <span>
                  + <GoldAmount text={callout.slice(1)} />
                </span>
              ) : (
                <b>{callout}</b>
              )}
            </div>
          )}
        </section>
        <section className="sb-reels">
          <div
            className="sb-board"
            ref={board}
            onClick={() => {
              if (busy) void play();
            }}
          />
          {[0, 1, 2, 3].map((i) => (
            <img className="sb-corner" key={i} src={art('corner')} alt="" />
          ))}
          {headline && <span className="pulse-tease-banner">{headline}</span>}
        </section>
        <footer className="sb-deck">
          <div className="sb-strip">
            <button disabled={blocked} onClick={() => setPanel('director')}>
              DIRECTOR
            </button>
            <strong>
              {hold
                ? (session.demo ? 'DEMO · ' : '') +
                  'HOLD & WIN · ' +
                  (th ? 'เหลือ ' : '') +
                  hold.respinsLeft +
                  (th ? ' ครั้ง' : ' LEFT')
                : preview
                  ? 'FULL POWER'
                  : lineCount
                    ? th
                      ? 'ชนะ ' + lineCount + ' เส้น'
                      : lineCount + (lineCount === 1 ? ' WINNING LINE' : ' WINNING LINES')
                    : th
                      ? 'รวมสามพลัง ปลดล็อกทริปเปิลดรอป'
                      : 'THE GRAND SIAM'}
            </strong>
            <button onClick={() => setPanel('rules')} disabled={busy}>
              {th ? 'กติกา' : 'INFO'}
            </button>
          </div>
          <div className="sb-stats">
            <div>
              <span>{th ? 'เครดิต' : 'BALANCE'}</span>
              <b>{fmt(balance)}</b>
            </div>
            <div>
              <span>{th ? 'เดิมพัน' : 'BET'}</span>
              <b>
                <button
                  aria-label="Lower bet"
                  onClick={() => changeBet(-1)}
                  disabled={blocked || !!auto || betIndex === 0}
                >
                  −
                </button>
                {bet}
                <button
                  aria-label="Raise bet"
                  onClick={() => changeBet(1)}
                  disabled={blocked || !!auto || betIndex === BET_LEVELS.length - 1}
                >
                  +
                </button>
              </b>
            </div>
            <div>
              <span>{th ? 'รางวัล' : 'WIN'}</span>
              <b aria-live="polite">{fmt(win)}</b>
            </div>
          </div>
          <div className="sb-buttons">
            <DeckSpectrum sound={sound} />
            <div>
              <Plaque accent disabled={blocked || !!auto} onClick={() => setPanel('buy')}>
                {th ? 'ซื้อบัตร' : 'BUY PASS'}
              </Plaque>
            </div>
            <button
              className="sb-spin"
              disabled={!ready || showWheel}
              aria-label={busy ? 'Stop' : 'Spin'}
              onClick={() => void play()}
            >
              <img ref={platter} src={art('spin')} alt="" />
              <strong>{spinLabel}</strong>
            </button>
            <div>
              <Plaque onClick={openAuto} accent={autoOn} disabled={busy && !autoOn}>
                {autoOn ? (hold ? 'AUTO ON' : 'STOP ' + auto) : 'AUTO'}
              </Plaque>
              <button
                className="sb-turbo"
                aria-pressed={turbo}
                disabled={!!hold}
                onClick={() => setTurbo((v) => !v)}
              >
                TURBO
              </button>
            </div>
          </div>
        </footer>
        {!ready && !error && <div className="sb-loading">{th ? 'กำลังเปิดเวที…' : 'SOUND CHECK…'}</div>}
      </div>
      <div className="sb-rain" ref={coins} aria-hidden="true" />
      {!reduceMotion() && <FireworksCanvas ref={fx} ambientMode={false} style={{ zIndex: 8 }} />}
      {phase >= 0 && (
        <button
          aria-label="Skip"
          className="sb-skip"
          onClick={() => {
            skip.current = true;
          }}
        >
          {phase === 4 ? <Marquee name="triple" label={showLabel} /> : <strong>{showLabel}</strong>}
          <span>{th ? 'แตะเพื่อข้าม' : 'TAP TO SKIP'}</span>
        </button>
      )}
      {award && (
        <WinShow
          finale={finale}
          bet={bet}
          award={award}
          win={win}
          sound={sound}
          demo={session.demo}
          th={th}
          dismiss={dismiss}
        />
      )}
      {panel && (
        <Dialog title={titles[panel]} close={() => setPanel(undefined)}>
          {panel === 'rules' && <Rules th={th} />}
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
                {th
                  ? 'พรีวิว ไม่มีผลกับเครดิตหรือพลังสะสม'
                  : 'Preview only · Credits and progress stay unchanged'}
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
          onError={() => setError(true)}
          key={hold.pendingWheelSpins}
          count={hold.pendingWheelSpins}
          session={session}
          sound={sound}
          th={th}
          collect={(total, h) => {
            setBalance(latestBalance.current);
            reels.current?.updateHoldCoinValues(h);
            applyHold(h, total);
          }}
        />
      )}
      {error && (
        <Dialog title={th ? 'โหลดเกมไม่สำเร็จ' : 'Stage unavailable'}>
          <Plaque onClick={() => location.reload()}>{th ? 'โหลดใหม่' : 'RELOAD'}</Plaque>
          <Plaque onClick={onExitToHub}>LOBBY</Plaque>
        </Dialog>
      )}
    </div>
  );
}
