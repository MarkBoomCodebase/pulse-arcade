import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { GameModuleProps } from '../../../core/contracts';
import { formatCredits } from '../../../core/i18n';
import { InsufficientFundsError } from '../../../core/wallet';
import { FireworksCanvas, triggerHaptic, type FireworksCanvasHandle } from '../../aetherland/vfx';
import { rocketAudio, type RocketAudioState } from '../audio';
import {
  BET_LEVELS,
  DEFAULT_BET,
  PerceivedGrowthRocketStore,
  ROCKET_DESCRIPTORS,
  TripleRocketOutcomeProvider,
  classifyRocketWinTier,
  getBuyPassCost,
  getRocketJackpotValues,
  roundRocketCurrency,
  type GrandWheelSpinResult,
  type HoldAndWinState,
  type JackpotTierId,
  type RocketBuyPassTier,
  type RocketDirectorTrigger,
  type RocketGrid,
} from '../math';
import { RocketPotStage, RocketReelBoard } from '../pixi';
import { GrandFireworkWheel } from './GrandFireworkWheel';
import { RocketControlDeck } from './RocketControlDeck';
import {
  ImperialBackIcon,
  ImperialDirectorIcon,
  ImperialHistoryIcon,
  ImperialMuteIcon,
  ImperialRocketPassIcon,
  ImperialSoundIcon,
} from './RocketIcons';
import {
  RocketBuyModal,
  RocketDirectorPanel,
  RocketPaytableModal,
} from './RocketModals';

interface VoiceCallout {
  key: number;
  eyebrow: string;
  headline: string;
  accent: string;
  secondary: string;
}

interface CelebrationState {
  tier: 'BIG' | 'MEGA' | 'EUPHORIA' | 'GRAND';
  amount: number;
  subtitle: string;
}

const JACKPOT_TIERS: readonly JackpotTierId[] = ['GRAND', 'SUPER', 'MAJOR', 'MINOR', 'MINI'];

const DEFAULT_GRID: RocketGrid = [
  ['DRUM', 'ROCKET_PURPLE', 'A'],
  ['FROG', 'WILD', 'K'],
  ['FAN', 'ROCKET_RED', 'Q'],
  ['ENVELOPE', 'FROG', 'J'],
  ['DRUM', 'ROCKET_GREEN', 'A'],
];

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function TripleRocketGame({
  wallet,
  locale,
  onExitToHub,
  onLocaleChange,
  onOpenHistory,
}: GameModuleProps) {
  const isTh = locale === 'th';

  // Core math & per-bet perceived-growth rocket store (isolated per bet level, zero loss-chasing)
  const outcomeProvider = useMemo(() => new TripleRocketOutcomeProvider(), []);
  const rocketStore = useMemo(() => new PerceivedGrowthRocketStore(), []);

  // PixiJS hosts & live backdrop fireworks ref
  const potHostRef = useRef<HTMLDivElement | null>(null);
  const reelHostRef = useRef<HTMLDivElement | null>(null);
  const potStageRef = useRef<RocketPotStage | null>(null);
  const reelBoardRef = useRef<RocketReelBoard | null>(null);
  const fwRef = useRef<FireworksCanvasHandle | null>(null);

  // Core reactive state
  const [balance, setBalance] = useState<number>(() => wallet.getSnapshot?.().balance ?? 10000);
  const [betIndex, setBetIndex] = useState<number>(() =>
    Math.max(0, BET_LEVELS.indexOf(DEFAULT_BET)),
  );
  const bet = BET_LEVELS[betIndex] ?? DEFAULT_BET;

  const [winDisplay, setWinDisplay] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoRemaining, setAutoRemaining] = useState(0);

  // Manual Hold & Win state (ALWAYS starts manual: autoBonus = false!)
  const [holdState, setHoldState] = useState<HoldAndWinState | null>(null);
  const [autoBonus, setAutoBonus] = useState(false);
  const holdStateRef = useRef<HoldAndWinState | null>(null);
  holdStateRef.current = holdState;

  // Modals, overlays & callouts
  const [buyModalOpen, setBuyModalOpen] = useState(false);
  const [paytableOpen, setPaytableOpen] = useState(false);
  const [directorOpen, setDirectorOpen] = useState(false);
  const [voiceCallout, setVoiceCallout] = useState<VoiceCallout | null>(null);
  const [lineToast, setLineToast] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<CelebrationState | null>(null);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<RocketAudioState>(() => rocketAudio.getState());

  // Mutable guards for async loops
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const calloutTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const pendingBonusBaseWinRef = useRef(0);
  const pendingBonusBetRef = useRef<number>(DEFAULT_BET);

  const jackpots = useMemo(() => getRocketJackpotValues(bet), [bet]);

  const showVoiceCallout = useCallback(
    (eyebrow: string, headline: string, accent = '#FFD24C', secondary = '#FF2E4D') => {
      if (calloutTimerRef.current) window.clearTimeout(calloutTimerRef.current);
      setVoiceCallout({ key: Date.now() + Math.random(), eyebrow, headline, accent, secondary });
      calloutTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setVoiceCallout(null);
      }, 2800);
    },
    [],
  );

  const showLineToast = useCallback((text: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setLineToast(text);
    toastTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setLineToast(null);
    }, 1900);
  }, []);

  // Subscribe to wallet + audio
  useEffect(() => {
    mountedRef.current = true;

    const unsubWallet = wallet.subscribe?.((snap) => setBalance(snap.balance));
    const unsubAudio = rocketAudio.subscribe(setAudioState);
    const unsubBeat = rocketAudio.onBeat((strength) => {
      potStageRef.current?.onBeat(strength);
    });

    const onFirstGesture = () => {
      void rocketAudio.unlock().then(() => {
        if (mountedRef.current) rocketAudio.startMusic();
      });
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true });

    return () => {
      mountedRef.current = false;
      window.removeEventListener('pointerdown', onFirstGesture);
      if (calloutTimerRef.current) window.clearTimeout(calloutTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      unsubWallet?.();
      unsubAudio();
      unsubBeat();
      rocketAudio.stopSuspenseHeartbeat(false);
      rocketAudio.stopMusic();
    };
  }, [wallet]);

  // Mount PixiJS v8 3-Rocket Nocturnal Palace Stage & 5x3 Obsidian-Gold Reel Board
  useEffect(() => {
    const potEl = potHostRef.current;
    const reelEl = reelHostRef.current;
    if (!potEl || !reelEl) return;

    const potStage = new RocketPotStage(potEl, {
      locale,
      initialRockets: rocketStore.getRocketsForBet(DEFAULT_BET),
      onRocketImpact: (rocketId, nextStage, triggeredPop) => {
        rocketAudio.playRocketBounce(rocketId, nextStage, triggeredPop || nextStage > 1);
      },
    });
    const reelBoard = new RocketReelBoard(reelEl, DEFAULT_GRID);

    potStageRef.current = potStage;
    reelBoardRef.current = reelBoard;

    return () => {
      potStage.destroy();
      reelBoard.destroy();
      potStageRef.current = null;
      reelBoardRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rocketStore]);

  // Keep Pixi rocket nameplates localized when user switches EN/TH
  useEffect(() => {
    potStageRef.current?.setLocale(locale);
  }, [locale]);

  // Sync 3-Rocket visual escalation cleanly whenever player switches bet level
  useEffect(() => {
    if (holdStateRef.current?.active) return;
    potStageRef.current?.syncRockets(rocketStore.getRocketsForBet(bet), { immediate: true });
  }, [bet, rocketStore]);

  const dismissCelebration = useCallback(() => {
    rocketAudio.playUiClick();
    setCelebration(null);
  }, []);

  const handleToggleMute = useCallback(() => {
    void rocketAudio.unlock();
    rocketAudio.toggleMute();
  }, []);

  const handleTopUp = useCallback(() => {
    rocketAudio.playUiClick();
    setAlertMessage(null);
    void wallet.topUpDemo?.(5000);
  }, [wallet]);

  const handleResetWallet = useCallback(() => {
    rocketAudio.playUiClick();
    setAlertMessage(null);
    void wallet.resetDemo?.();
  }, [wallet]);

  // Settle completed Hold & Win bonus
  const finishHoldAndWin = useCallback(
    async (finalState: HoldAndWinState) => {
      rocketAudio.stopSuspenseHeartbeat(finalState.grandAwarded);
      const bonusCredits = roundRocketCurrency(finalState.totalBonusMult * finalState.bet);
      const combinedWin = roundRocketCurrency(pendingBonusBaseWinRef.current + bonusCredits);

      if (bonusCredits > 0) {
        await wallet.credit(bonusCredits, {
          gameId: 'triple-rocket',
          roundId: finalState.roundId,
          totalWin: bonusCredits,
          reason: finalState.grandAwarded ? 'grand-15-of-15' : 'hold-and-win',
        });
      }

      const totalBet = pendingBonusBetRef.current || finalState.bet;
      const winTier = classifyRocketWinTier(combinedWin, totalBet);
      if (wallet.recordSpin) {
        await wallet.recordSpin({
          id: finalState.roundId,
          gameId: 'triple-rocket',
          timestamp: Date.now(),
          bet: totalBet,
          totalWin: combinedWin,
          maxMultiplier: Math.max(1, Math.round(finalState.totalBonusMult)),
          winTier: finalState.grandAwarded ? 'EUPHORIA' : winTier,
          triggeredFreeSpins: true,
        });
      }

      if (!mountedRef.current) return;

      setWinDisplay(combinedWin);
      setAutoBonus(false);
      rocketAudio.setBonusMode(false);
      potStageRef.current?.setBonusMode(false);
      potStageRef.current?.syncRockets(rocketStore.getRocketsForBet(finalState.bet));

      if (finalState.grandAwarded) {
        rocketAudio.playMajorWinFanfare(true);
        triggerHaptic('euphoria');
        fwRef.current?.launchSalvo('euphoria');
        showVoiceCallout(
          '★ 15/15 GRAND JACKPOT ★',
          isTh ? 'พิชิตแจ็คพอตแกรนด์ 5,000×!' : 'GRAND 5,000× FIREWORK JACKPOT!',
          '#FFD24C',
          '#FF2E4D',
        );
        setCelebration({
          tier: 'GRAND',
          amount: combinedWin,
          subtitle: isTh
            ? 'เหรียญเต็มกระดาน 15/15 · แจ็คพอต GRAND 5,000×!'
            : '15/15 FULL BOARD · 5,000× GRAND JACKPOT!',
        });
      } else if (combinedWin > 0) {
        const mult = combinedWin / Math.max(0.01, finalState.bet);
        const celebTier: CelebrationState['tier'] =
          mult >= 60 ? 'EUPHORIA' : mult >= 25 ? 'MEGA' : 'BIG';
        rocketAudio.playMajorWinFanfare(mult >= 60);
        fwRef.current?.launchSalvo(mult >= 60 ? 'euphoria' : 'mega');
        setCelebration({
          tier: celebTier,
          amount: combinedWin,
          subtitle: isTh
            ? `สรุปรางวัล Hold & Win (${finalState.lockedCount}/15 เหรียญ)`
            : `HOLD & WIN COMPLETE (${finalState.lockedCount}/15 COINS)`,
        });
      }

      // Return PixiJS reel board to Base Mode cleanly
      reelBoardRef.current?.exitHoldMode();
      setHoldState(null);
      holdStateRef.current = null;
      busyRef.current = false;
      setIsBusy(false);
    },
    [isTh, rocketStore, showVoiceCallout, wallet],
  );

  // Execute ONE manual (or opt-in autoBonus) Hold & Win respin step
  const executeManualHoldStep = useCallback(async () => {
    const current = holdStateRef.current;
    if (!current || !current.active) return;
    if (current.pendingWheelSpins > 0) return;

    if (busyRef.current) {
      reelBoardRef.current?.skipCurrentSpin();
      return;
    }

    busyRef.current = true;
    setIsBusy(true);
    void rocketAudio.unlock();
    rocketAudio.playSpinStart();

    const suspense = current.respinsLeft <= 1 || current.lockedCount >= 12;
    if (suspense) {
      rocketAudio.startSuspenseHeartbeat(2.8);
      showVoiceCallout(
        isTh ? 'ลุ้นระทึก!' : 'FINAL SUSPENSE!',
        current.lockedCount >= 12
          ? isTh
            ? `เหลืออีกเพียง ${15 - current.lockedCount} ช่อง พิชิต GRAND 5,000×!`
            : `ONLY ${15 - current.lockedCount} LEFT FOR 5,000× GRAND!`
          : isTh
            ? 'รีสปินสุดท้าย! กดลุ้นเหรียญทอง!'
            : 'LAST RESPIN! LAND A COIN TO RESET!',
        '#FFD24C',
        '#FF2E4D',
      );
    }

    const stepResult = outcomeProvider.stepHoldRespin(current);
    const nextState = stepResult.state;

    await reelBoardRef.current?.spinManualHoldStep(stepResult, {
      suspense,
      onCoinLock: (cell, lockedSoFar) => {
        rocketAudio.playCoinLock(lockedSoFar);
        if (cell.kind === 'major' || cell.kind === 'minor' || cell.kind === 'wheel') {
          fwRef.current?.launchSalvo('combo');
        }
      },
      onBoost: () => {
        rocketAudio.playBoostUpgrade();
        fwRef.current?.burstAt(0.26, 0.22, ['#FFF5FF', '#E879F9', '#C044FF', '#FFD24C'], 'chrysanthemum');
        showVoiceCallout(
          '⚡ ULTRA SPINS BOOST!',
          isTh ? 'จรวดม่วงอัปเกรดเหรียญ ×2 / ×3!' : 'PURPLE ROCKET BOOSTED COINS!',
          '#E879F9',
          '#FFD24C',
        );
      },
      onCollector: () => {
        rocketAudio.playCollectorVacuum();
        fwRef.current?.burstAt(0.5, 0.18, ['#FFF3B0', '#FF2E4D', '#FFD24C'], 'crown');
        showVoiceCallout(
          '🔥 DOUBLE UP COLLECT!',
          isTh ? 'จรวดแดงดูดรวมมูลค่าเหรียญทั้งกระดาน!' : 'RED ROCKET COLLECTED BOARD VALUE!',
          '#FF2E4D',
          '#FFD24C',
        );
      },
      onGrand: () => {
        rocketAudio.playMajorWinFanfare(true);
        fwRef.current?.launchSalvo('euphoria');
      },
    });

    rocketAudio.stopSuspenseHeartbeat(stepResult.newCells.length > 0);
    if (!mountedRef.current) return;

    setHoldState(nextState);
    holdStateRef.current = nextState;
    setWinDisplay(
      roundRocketCurrency(pendingBonusBaseWinRef.current + nextState.totalBonusMult * nextState.bet),
    );

    if (stepResult.triggeredWheel) {
      rocketAudio.playGrandWheelReveal();
      fwRef.current?.launchSalvo('big');
      showVoiceCallout(
        '🎡 GRAND FIREWORK WHEEL!',
        isTh ? 'เปิดกงล้อดอกไม้ไฟแกรนด์ ลุ้นแจ็คพอต 5,000×!' : 'SPIN THE GRAND FIREWORK WHEEL!',
        '#FFD24C',
        '#FF2E4D',
      );
      busyRef.current = false;
      setIsBusy(false);
      return;
    }

    if (stepResult.completed) {
      await waitMs(stepResult.grandHit ? 1100 : 560);
      if (mountedRef.current) {
        await finishHoldAndWin(nextState);
      }
      return;
    }

    busyRef.current = false;
    setIsBusy(false);
  }, [finishHoldAndWin, isTh, outcomeProvider, showVoiceCallout]);

  // Execute a Base Game spin (normal, Buy Pass, or Director Showcase cue)
  const runBaseOutcome = useCallback(
    async (opts?: { buyTier?: RocketBuyPassTier; directorTrigger?: RocketDirectorTrigger }) => {
      if (busyRef.current || holdStateRef.current?.active) return;

      busyRef.current = true;
      setIsBusy(true);
      setAlertMessage(null);
      setCelebration(null);
      void rocketAudio.unlock().then(() => {
        if (mountedRef.current) rocketAudio.startMusic();
      });

      const isDirector = Boolean(opts?.directorTrigger);
      const wagerCost = opts?.buyTier
        ? getBuyPassCost(bet, opts.buyTier)
        : isDirector
          ? 0
          : bet;

      const outcome = opts?.buyTier
        ? outcomeProvider.buyPass(bet, opts.buyTier, rocketStore)
        : outcomeProvider.spinBase(bet, rocketStore, opts?.directorTrigger);

      if (wagerCost > 0) {
        try {
          await wallet.debit(wagerCost, {
            gameId: 'triple-rocket',
            roundId: outcome.roundId,
            bet: wagerCost,
            reason: opts?.buyTier ? `buy-pass-${opts.buyTier.toLowerCase()}` : 'base-spin',
          });
        } catch (err) {
          if (err instanceof InsufficientFundsError) {
            setAlertMessage(
              isTh ? 'เครดิตไม่เพียงพอ — กดเติม +5,000 ได้ทันที' : 'Insufficient balance — tap +5,000 demo top-up',
            );
            setAutoRemaining(0);
          }
          busyRef.current = false;
          setIsBusy(false);
          return;
        }
      }

      if (!mountedRef.current) return;

      setWinDisplay(0);
      rocketAudio.playSpinStart();

      // Spin 5x3 Obsidian-Gold PixiJS Reels
      await reelBoardRef.current?.spinBaseGrid(outcome.grid, {
        turbo,
        onColumnStop: (col) => rocketAudio.playReelStop(col),
      });

      if (!mountedRef.current) return;

      // Director STAGE_3_ALL non-destructive preview
      if (opts?.directorTrigger === 'STAGE_3_ALL') {
        potStageRef.current?.syncRockets(outcome.rocketsSnapshot);
        rocketAudio.playRocketBounce('red', 3, true);
        fwRef.current?.launchSalvo('combo');
        showVoiceCallout(
          '✨ SPARKLING OVERDRIVE ✨',
          isTh ? 'จรวดทั้ง 3 สีพร้อมระเบิดประกายไฟ!' : 'ALL 3 ROCKETS SPARKLING OVERDRIVE!',
          '#FFD24C',
          '#FF2E4D',
        );
      }

      // Base payline wins
      if (outcome.baseWin > 0) {
        reelBoardRef.current?.highlightWinLines(outcome.winLines);
        setWinDisplay(outcome.baseWin);
        const mult = outcome.baseWin / bet;
        rocketAudio.playLineWin(mult);
        showLineToast(`+${formatCredits(outcome.baseWin, locale)}`);
        if (mult >= 8) {
          fwRef.current?.launchSalvo(mult >= 20 ? 'mega' : 'big');
        } else if (mult >= 3) {
          fwRef.current?.launchSalvo('combo');
        }
        await wallet.credit(outcome.baseWin, {
          gameId: 'triple-rocket',
          roundId: outcome.roundId,
          totalWin: outcome.baseWin,
          reason: 'base-line-win',
        });
      }

      // Bezier flying Rocket Tokens with comet trails & "ดุ๊งๆ" spring recoil!
      if (outcome.flyEvents.length > 0) {
        reelBoardRef.current?.highlightRocketCells(outcome.flyEvents);
        const flyPromises: Promise<void>[] = [];
        for (let i = 0; i < outcome.flyEvents.length; i += 1) {
          const ev = outcome.flyEvents[i];
          const startNormX = reelBoardRef.current?.getCellNormX(ev.col) ?? (ev.col + 0.5) / 5;
          rocketAudio.playRocketLaunch(ev.id);
          flyPromises.push(
            (async () => {
              if (i > 0) await waitMs(95);
              await potStageRef.current?.playRocketFlyUp(
                ev.id,
                startNormX,
                ev.nextStage,
                ev.triggeredPop,
              );
            })(),
          );
        }
        await Promise.all(flyPromises);
        if (!mountedRef.current) return;
      }

      // Enter Manual Hold & Win if 1, 2, or all 3 Rockets popped!
      if (outcome.holdAndWinInit && outcome.triggeredRockets.length > 0) {
        setAutoRemaining(0);
        setAutoBonus(false); // ALWAYS start Manual Hold & Win in Manual Spin mode!
        pendingBonusBaseWinRef.current = outcome.baseWin;
        pendingBonusBetRef.current = wagerCost > 0 ? wagerCost : bet;

        const count = outcome.triggeredRockets.length;
        rocketAudio.playRocketPop(count);
        potStageRef.current?.celebratePop(outcome.triggeredRockets);
        fwRef.current?.launchSalvo(count >= 3 ? 'euphoria' : count === 2 ? 'mega' : 'big');

        const headline =
          count >= 3
            ? isTh
              ? 'TRIPLE POP! จรวด 3 สีระเบิดพร้อมกัน!'
              : 'TRIPLE POP! ALL 3 ROCKETS ACTIVE!'
            : count === 2
              ? isTh
                ? 'DOUBLE POP! พลังจรวดคู่ซ้อนทับ!'
                : 'DOUBLE POP! DUAL ROCKET POWERS!'
              : outcome.triggeredRockets[0] === 'purple'
                ? isTh
                  ? 'ULTRA SPINS! บูสต์เหรียญ ×2 / ×3!'
                  : 'ULTRA SPINS! ×2 / ×3 COIN BOOST!'
                : outcome.triggeredRockets[0] === 'green'
                  ? isTh
                    ? 'EXTRA SPINS! รีเซ็ต 4 รีสปิน!'
                    : 'EXTRA SPINS! 4-RESPIN MODE!'
                  : isTh
                    ? 'DOUBLE UP! ดูดเหรียญ + กงล้อแกรนด์!'
                    : 'DOUBLE UP! COLLECTOR + GRAND WHEEL!';

        showVoiceCallout(
          count >= 3 ? '★ TRIPLE POP! ★' : count === 2 ? '★ DOUBLE POP! ★' : '★ ROCKET POP! ★',
          headline,
          '#FFD24C',
          count >= 3 ? '#10F28A' : '#FF2E4D',
        );

        await waitMs(turbo ? 540 : 920);
        if (!mountedRef.current) return;

        rocketAudio.setBonusMode(true);
        potStageRef.current?.setBonusMode(true, outcome.triggeredRockets);
        reelBoardRef.current?.enterHoldMode(outcome.holdAndWinInit);
        setHoldState(outcome.holdAndWinInit);
        holdStateRef.current = outcome.holdAndWinInit;
        setWinDisplay(
          roundRocketCurrency(
            outcome.baseWin + outcome.holdAndWinInit.totalBonusMult * outcome.holdAndWinInit.bet,
          ),
        );

        busyRef.current = false;
        setIsBusy(false);
        return;
      }

      // Base-only round settlement
      if (opts?.directorTrigger !== 'STAGE_3_ALL') {
        potStageRef.current?.syncRockets(outcome.rocketsSnapshot);
      }

      const winTier = classifyRocketWinTier(outcome.baseWin, bet);
      if (wallet.recordSpin) {
        await wallet.recordSpin({
          id: outcome.roundId,
          gameId: 'triple-rocket',
          timestamp: Date.now(),
          bet: wagerCost,
          totalWin: outcome.baseWin,
          maxMultiplier: bet > 0 ? Math.max(1, Math.round(outcome.baseWin / bet)) : 1,
          winTier,
          triggeredFreeSpins: false,
        });
      }

      if (!mountedRef.current) return;

      if (outcome.baseWin >= bet * 15) {
        rocketAudio.playMajorWinFanfare(outcome.baseWin >= bet * 35);
        fwRef.current?.launchSalvo(outcome.baseWin >= bet * 35 ? 'euphoria' : 'mega');
        setCelebration({
          tier: outcome.baseWin >= bet * 35 ? 'EUPHORIA' : 'MEGA',
          amount: outcome.baseWin,
          subtitle: isTh ? 'ชนะรางวัลใหญ่เส้นจ่ายมงคล!' : 'IMPERIAL FESTIVAL BIG LINE WIN!',
        });
      }

      busyRef.current = false;
      setIsBusy(false);
    },
    [bet, isTh, locale, outcomeProvider, rocketStore, showLineToast, showVoiceCallout, turbo, wallet],
  );

  // Grand Firework Wheel callbacks
  const handleWheelRequestSpin = useCallback((): GrandWheelSpinResult | null => {
    const current = holdStateRef.current;
    if (!current || current.pendingWheelSpins <= 0) return null;
    return outcomeProvider.spinWheel(current);
  }, [outcomeProvider]);

  const handleWheelAwardComplete = useCallback(
    async (result: GrandWheelSpinResult) => {
      const updated = result.state;
      setHoldState(updated);
      holdStateRef.current = updated;
      reelBoardRef.current?.updateHoldCoinValues(updated);
      setWinDisplay(
        roundRocketCurrency(pendingBonusBaseWinRef.current + updated.totalBonusMult * updated.bet),
      );

      fwRef.current?.launchSalvo(
        result.wedge.tier === 'GRAND' || result.wedge.tier === 'SUPER' ? 'euphoria' : 'big',
      );
      showVoiceCallout(
        '🎡 GRAND FIREWORK WHEEL!',
        `${isTh ? result.wedge.labelTh : result.wedge.labelEn} (+${formatCredits(
          roundRocketCurrency(result.addedMult * updated.bet),
          locale,
        )})`,
        '#FFD24C',
        '#FF2E4D',
      );

      if (updated.pendingWheelSpins <= 0 && (!updated.active || updated.respinsLeft <= 0 || updated.grandAwarded)) {
        await waitMs(480);
        if (mountedRef.current) {
          await finishHoldAndWin(updated);
        }
      }
    },
    [finishHoldAndWin, isTh, locale, showVoiceCallout],
  );

  // Base Auto-Spin loop
  useEffect(() => {
    if (isBusy || celebration || buyModalOpen || paytableOpen || holdState?.active) return;
    if (autoRemaining <= 0) return;

    const id = window.setTimeout(() => {
      setAutoRemaining((prev) => Math.max(0, prev - 1));
      void runBaseOutcome();
    }, turbo ? 420 : 760);

    return () => window.clearTimeout(id);
  }, [autoRemaining, buyModalOpen, celebration, holdState?.active, isBusy, paytableOpen, runBaseOutcome, turbo]);

  // Optional Hold & Win Auto-Respin loop (strictly OFF by default!)
  useEffect(() => {
    if (!holdState?.active || !autoBonus || isBusy || celebration || holdState.pendingWheelSpins > 0) {
      return;
    }
    const id = window.setTimeout(() => {
      void executeManualHoldStep();
    }, 820);
    return () => window.clearTimeout(id);
  }, [autoBonus, celebration, executeManualHoldStep, holdState, isBusy]);

  // Keyboard shortcuts: Shift+D (Director), Shift+F (Stage 3 non-destructive preview), Space (Manual Spin)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setDirectorOpen((prev) => !prev);
        return;
      }
      if (e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        if (!holdStateRef.current?.active) {
          const preview = rocketStore.forceStage3Preview(bet);
          potStageRef.current?.syncRockets(preview);
          rocketAudio.playRocketBounce('red', 3, true);
          fwRef.current?.launchSalvo('combo');
          showVoiceCallout(
            isTh ? 'พรีวิวจรวดร่าง 3' : 'STAGE 3 SPARKLING PREVIEW',
            isTh ? 'จรวด 3 สีเปล่งประกายไฟพร้อมระเบิด!' : 'ALL 3 ROCKETS SPARKLING OVERDRIVE!',
            '#FFD24C',
            '#FF2E4D',
          );
        }
        return;
      }
      if (
        e.key === ' ' &&
        !buyModalOpen &&
        !paytableOpen &&
        !celebration &&
        !(holdStateRef.current && holdStateRef.current.pendingWheelSpins > 0) &&
        document.activeElement?.tagName !== 'BUTTON' &&
        document.activeElement?.tagName !== 'INPUT'
      ) {
        e.preventDefault();
        if (holdStateRef.current?.active) {
          void executeManualHoldStep();
        } else {
          void runBaseOutcome();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    bet,
    buyModalOpen,
    celebration,
    executeManualHoldStep,
    isTh,
    paytableOpen,
    rocketStore,
    runBaseOutcome,
    showVoiceCallout,
  ]);

  const handleBaseSpinOrStop = () => {
    if (autoRemaining > 0) {
      setAutoRemaining(0);
      reelBoardRef.current?.skipCurrentSpin();
      rocketAudio.playUiClick();
      return;
    }
    if (busyRef.current) {
      reelBoardRef.current?.skipCurrentSpin();
      return;
    }
    void runBaseOutcome();
  };

  const inHoldBonus = Boolean(holdState?.active);
  const wheelOpen = Boolean(holdState && holdState.pendingWheelSpins > 0);

  return (
    <div className="tr-page">
      {/* Unobstructed full-bleed Imperial Night Palace backdrop (zero buried-raster wash!) */}
      <img
        src="/assets/triple-rocket/backdrop.jpg"
        alt=""
        className="tr-backdrop-img"
        loading="eager"
        aria-hidden="true"
      />

      {/* Live Aerial Festival Fireworks behind the cabinet */}
      <FireworksCanvas
        ref={fwRef}
        ambientMode
        ambientSkyBand={[0.04, 0.34]}
        intensity={1.08}
        className="tr-fireworks-bg"
      />

      {/* Desktop Top Floating Utility Rails (>= 1024px) */}
      <div className="tr-desktop-rail tr-desktop-rail--left">
        <button
          type="button"
          className="tr-rail-btn"
          onClick={() => {
            rocketAudio.playUiClick();
            onExitToHub();
          }}
        >
          <ImperialBackIcon size={15} />
          <span>{isTh ? 'ล็อบบี้' : 'LOBBY'}</span>
        </button>
      </div>

      <div className="tr-desktop-rail tr-desktop-rail--right">
        <button
          type="button"
          className="tr-rail-btn"
          onClick={handleToggleMute}
          aria-label={audioState.isMuted ? (isTh ? 'เปิดเสียง' : 'Unmute') : isTh ? 'ปิดเสียง' : 'Mute'}
        >
          {audioState.isMuted ? <ImperialMuteIcon size={15} /> : <ImperialSoundIcon size={15} />}
          <span>{audioState.isMuted ? (isTh ? 'ปิดเสียง' : 'MUTE') : isTh ? 'เสียง' : 'AUDIO'}</span>
        </button>

        {onLocaleChange && (
          <button
            type="button"
            className="tr-rail-btn"
            onClick={() => {
              rocketAudio.playUiClick();
              onLocaleChange(locale === 'en' ? 'th' : 'en');
            }}
          >
            <span>{locale === 'en' ? 'TH' : 'EN'}</span>
          </button>
        )}

        {onOpenHistory && (
          <button
            type="button"
            className="tr-rail-btn"
            onClick={() => {
              rocketAudio.playUiClick();
              onOpenHistory();
            }}
          >
            <ImperialHistoryIcon size={15} />
            <span>{isTh ? 'ประวัติ' : 'HISTORY'}</span>
          </button>
        )}

        <button
          type="button"
          className={`tr-rail-btn${directorOpen ? ' is-armed' : ''}`}
          onClick={() => {
            rocketAudio.playUiClick();
            setDirectorOpen((prev) => !prev);
          }}
        >
          <ImperialDirectorIcon size={14} />
          <span>DIRECTOR</span>
        </button>
      </div>

      {/* Zero-Gap Dual Responsive Shell: Wide Imperial Casino Desktop + Honor V3 / Portrait Mobile */}
      <main className="tr-layout-shell">
        {/* DESKTOP LEFT WING: Carved Imperial Jackpot Ladder + Crimson Buy Pass + 3-Rocket Legend */}
        <aside className="tr-left-wing" aria-label={isTh ? 'แจ็คพอตและทางลัดโบนัส' : 'Jackpots and Buy Pass'}>
          <div className="tr-jp-ladder">
            <div className="tr-jp-ladder-head">
              {isTh ? '★ แจ็คพอตจรวดมหาโชค ★' : '★ IMPERIAL JACKPOTS ★'}
            </div>
            {JACKPOT_TIERS.map((tier) => (
              <div key={tier} className={`tr-jp-row is-${tier.toLowerCase()}`}>
                <span className="tr-jp-name">{tier}</span>
                <strong className="tr-jp-amount tnum">
                  {formatCredits(jackpots[tier], locale)}
                </strong>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="tr-wing-buy-btn"
            disabled={isBusy || inHoldBonus || autoRemaining > 0}
            onClick={() => {
              rocketAudio.playUiClick();
              setBuyModalOpen(true);
            }}
          >
            <img
              src="/assets/triple-rocket/ui-btn-buy.png"
              alt=""
              className="tr-btn-plaque-img"
              loading="eager"
              aria-hidden="true"
            />
            <span className="tr-wing-buy-inner">
              <span className="tr-wing-buy-title">
                <ImperialRocketPassIcon size={15} />
                <span>{isTh ? 'ซื้อโบนัส TRIPLE POP!' : 'BUY TRIPLE POP!'}</span>
              </span>
              <span className="tr-wing-buy-sub tnum">
                {isTh ? '80× · 200× (3 สี)' : '80× · 200× TRIPLE'}
              </span>
            </span>
          </button>

          <div className="tr-wing-rockets-legend">
            {ROCKET_DESCRIPTORS.map((rocket) => (
              <div key={rocket.id} className="tr-wing-rocket-row">
                <span
                  className="tr-wing-rocket-dot"
                  style={{ backgroundColor: rocket.color }}
                  aria-hidden="true"
                />
                <span className="tr-wing-rocket-name">{rocket.badgeEn}</span>
                <span className="tr-wing-rocket-power">
                  {rocket.id === 'purple'
                    ? '×2/×3'
                    : rocket.id === 'green'
                      ? isTh
                        ? '4 รีสปิน'
                        : '4 SPINS'
                      : isTh
                        ? 'ดูด+กงล้อ'
                        : 'COLLECT'}
                </span>
              </div>
            ))}
          </div>
        </aside>

        {/* CENTER OBSIDIAN-GOLD PYRO CABINET */}
        <div className="tr-cabinet">
          {/* Obsidian-Gold Top Header (ZERO developer badges!) */}
          <header className="tr-topbar">
            <div className="tr-topbar-side tr-topbar-side--left">
              <button
                type="button"
                className="tr-mob-btn"
                onClick={() => {
                  rocketAudio.playUiClick();
                  onExitToHub();
                }}
                aria-label={isTh ? 'กลับล็อบบี้' : 'Back to Hub'}
              >
                <ImperialBackIcon size={14} />
              </button>
            </div>

            <h1 className="tr-brand-title">
              {isTh ? '◆ จรวดมหาโชค 3 สี ◆' : '◆ TRIPLE ROCKET FORTUNE ◆'}
            </h1>

            <div className="tr-topbar-side tr-topbar-side--right">
              <button
                type="button"
                className="tr-mob-btn"
                onClick={handleToggleMute}
                aria-label={audioState.isMuted ? 'Unmute' : 'Mute'}
              >
                {audioState.isMuted ? <ImperialMuteIcon size={14} /> : <ImperialSoundIcon size={14} />}
              </button>

              {onLocaleChange && (
                <button
                  type="button"
                  className="tr-mob-btn tnum"
                  onClick={() => {
                    rocketAudio.playUiClick();
                    onLocaleChange(locale === 'en' ? 'th' : 'en');
                  }}
                >
                  {locale.toUpperCase()}
                </button>
              )}

              {onOpenHistory && (
                <button
                  type="button"
                  className="tr-mob-btn"
                  onClick={() => {
                    rocketAudio.playUiClick();
                    onOpenHistory();
                  }}
                  aria-label={isTh ? 'ประวัติสปิน' : 'History'}
                >
                  <ImperialHistoryIcon size={14} />
                </button>
              )}

              <button
                type="button"
                className={`tr-mob-btn${directorOpen ? ' is-armed' : ''}`}
                onClick={() => {
                  rocketAudio.playUiClick();
                  setDirectorOpen((prev) => !prev);
                }}
                aria-label="Director"
              >
                <ImperialDirectorIcon size={14} />
              </button>
            </div>
          </header>

          {/* Mobile-Only Compact 1-Row Jackpot Ticker (< 1024px) */}
          <div className="tr-mobile-jp-strip" aria-label="Jackpots">
            {JACKPOT_TIERS.map((tier) => (
              <div key={tier} className={`tr-mjp-cell is-${tier.toLowerCase()}`}>
                <span className="tr-mjp-tier">{tier}</span>
                <strong className="tr-mjp-val tnum">{formatCredits(jackpots[tier], locale)}</strong>
              </div>
            ))}
          </div>

          {/* 60fps PixiJS v8 Elastic Nocturnal Imperial Sky 3-Rocket Pyro Stage */}
          <div className="tr-pot-stage-wrap">
            <img src="/assets/triple-rocket/ui-corner-gold.png" alt="" className="tr-corner tr-corner--tl" loading="eager" aria-hidden="true" />
            <img src="/assets/triple-rocket/ui-corner-gold.png" alt="" className="tr-corner tr-corner--tr" loading="eager" aria-hidden="true" />
            <div ref={potHostRef} className="tr-pixi-canvas" />
            {voiceCallout && (
              <div
                key={voiceCallout.key}
                className="pa-vo-banner"
                style={
                  {
                    '--vo-accent': voiceCallout.accent,
                    '--vo-secondary': voiceCallout.secondary,
                  } as CSSProperties
                }
                role="status"
                aria-live="polite"
              >
                <span className="pa-vo-eyebrow">{voiceCallout.eyebrow}</span>
                <span className="pa-vo-headline">{voiceCallout.headline}</span>
              </div>
            )}
          </div>

          {/* 60fps PixiJS v8 Skin-Tight 5x3 Obsidian-Gold Base Reels / 15-Cell Pyro Hold & Win Vault */}
          <div className={`tr-reel-stage-wrap${inHoldBonus ? ' is-hold-board' : ''}`}>
            <img src="/assets/triple-rocket/ui-corner-gold.png" alt="" className="tr-reel-corner tr-reel-corner--tl" loading="eager" aria-hidden="true" />
            <img src="/assets/triple-rocket/ui-corner-gold.png" alt="" className="tr-reel-corner tr-reel-corner--tr" loading="eager" aria-hidden="true" />
            <img src="/assets/triple-rocket/ui-corner-gold.png" alt="" className="tr-reel-corner tr-reel-corner--bl" loading="eager" aria-hidden="true" />
            <img src="/assets/triple-rocket/ui-corner-gold.png" alt="" className="tr-reel-corner tr-reel-corner--br" loading="eager" aria-hidden="true" />

            <div ref={reelHostRef} className="tr-pixi-canvas" />
            {lineToast && (
              <div className="tr-line-toast tnum" role="status">
                {lineToast}
              </div>
            )}
          </div>

          {/* Bespoke Magnific 3D Obsidian-Gold & Crimson Rocket Control Deck */}
          <RocketControlDeck
            balance={balance}
            bet={bet}
            betIndex={betIndex}
            winDisplay={winDisplay}
            isBusy={isBusy}
            turbo={turbo}
            autoRemaining={autoRemaining}
            holdState={holdState}
            autoBonus={autoBonus}
            locale={locale}
            onBetDecrease={() => {
              rocketAudio.playUiClick();
              setBetIndex((i) => Math.max(0, i - 1));
            }}
            onBetIncrease={() => {
              rocketAudio.playUiClick();
              setBetIndex((i) => Math.min(BET_LEVELS.length - 1, i + 1));
            }}
            onBaseSpinOrStop={handleBaseSpinOrStop}
            onManualHoldSpin={() => {
              void executeManualHoldStep();
            }}
            onToggleAutoBonus={() => {
              rocketAudio.playUiClick();
              setAutoBonus((prev) => !prev);
            }}
            onToggleTurbo={() => {
              rocketAudio.playUiClick();
              setTurbo((prev) => !prev);
            }}
            onSelectAuto={(rounds) => {
              rocketAudio.playUiClick();
              setAutoRemaining(rounds);
            }}
            onCancelAuto={() => {
              rocketAudio.playUiClick();
              setAutoRemaining(0);
            }}
            onOpenBuyPass={() => {
              rocketAudio.playUiClick();
              setBuyModalOpen(true);
            }}
            onOpenPaytable={() => {
              rocketAudio.playUiClick();
              setPaytableOpen(true);
            }}
          />

          {/* Insufficient Balance Alert */}
          {alertMessage && (
            <div className="tr-alert-toast" role="alert">
              <span>{alertMessage}</span>
              <button type="button" className="tr-alert-topup" onClick={handleTopUp}>
                +5,000
              </button>
            </div>
          )}

          {/* Discreet Sales Director Showcase Panel (Shift+D) */}
          <RocketDirectorPanel
            open={directorOpen}
            locale={locale}
            isBusy={isBusy || inHoldBonus}
            onTrigger={(trigger) => {
              setDirectorOpen(false);
              void runBaseOutcome({ directorTrigger: trigger });
            }}
            onResetWallet={handleResetWallet}
            onTopUpWallet={handleTopUp}
            onClose={() => setDirectorOpen(false)}
          />

          {/* Imperial Pyro Major / Grand Win Celebration Overlay */}
          {celebration && (
            <div
              className={`tr-win-overlay is-${celebration.tier.toLowerCase()}`}
              role="status"
              aria-live="assertive"
              onClick={dismissCelebration}
            >
              <div className="tr-win-card">
                <span className="tr-win-badge">
                  {celebration.tier === 'GRAND'
                    ? '★ GRAND 5,000× JACKPOT ★'
                    : celebration.tier === 'EUPHORIA'
                      ? isTh
                        ? '★ มหาดอกไม้ไฟแจ็คพอต ★'
                        : '★ IMPERIAL PYRO SUPER WIN ★'
                      : celebration.tier === 'MEGA'
                        ? isTh
                          ? '★ รางวัลเมก้าจรวดทอง ★'
                          : '★ MEGA ROCKET WIN ★'
                        : isTh
                          ? '★ รางวัลใหญ่จรวดมหาโชค ★'
                          : '★ BIG FESTIVAL WIN ★'}
                </span>
                <strong className="tr-win-amount tnum">
                  {formatCredits(celebration.amount, locale)}
                </strong>
                <p className="tr-win-sub">{celebration.subtitle}</p>
                <span className="tr-win-hint">
                  {isTh ? 'แตะหน้าจอเพื่อรับรางวัล' : 'TAP ANYWHERE TO COLLECT'}
                </span>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Interactive Manual-Tap 60fps Grand Firework Wheel Overlay */}
      <GrandFireworkWheel
        open={wheelOpen}
        bet={holdState?.bet ?? bet}
        pendingCount={holdState?.pendingWheelSpins ?? 0}
        locale={locale}
        onRequestSpin={handleWheelRequestSpin}
        onAwardComplete={(res) => {
          void handleWheelAwardComplete(res);
        }}
      />

      {/* Native Buy Pass & Paytable Dialogs */}
      <RocketBuyModal
        open={buyModalOpen}
        bet={bet}
        balance={balance}
        locale={locale}
        onSelectTier={(tier) => {
          setBuyModalOpen(false);
          void runBaseOutcome({ buyTier: tier });
        }}
        onClose={() => setBuyModalOpen(false)}
      />

      <RocketPaytableModal
        open={paytableOpen}
        bet={bet}
        locale={locale}
        onClose={() => setPaytableOpen(false)}
      />
    </div>
  );
}
