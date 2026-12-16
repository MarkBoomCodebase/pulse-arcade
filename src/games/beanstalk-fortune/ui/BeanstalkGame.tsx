import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { GameModuleProps } from '../../../core/contracts';
import { formatCredits } from '../../../core/i18n';
import { InsufficientFundsError } from '../../../core/wallet';
import { triggerHaptic } from '../../aetherland/vfx';
import { beanstalkAudio, type BeanstalkAudioState } from '../audio';
import {
  BET_LEVELS,
  BeanstalkOutcomeProvider,
  DEFAULT_BET,
  JACKPOT_MULTS,
  POT_DESCRIPTORS,
  PerceivedGrowthPotStore,
  classifyBeanWinTier,
  getBeanJackpotValues,
  getBuyPassCost,
  roundBeanCurrency,
  type BeanGrid,
  type BeanWinTier,
  type BeanstalkBaseOutcome,
  type BeanstalkDirectorTrigger,
  type BuyPassTier,
  type GrandWheelSpinResult,
  type HoldAndWinState,
  type JackpotTierId,
} from '../math';
import { BeanstalkPotStage, BeanstalkReelBoard } from '../pixi';
import { BeanstalkControlDeck } from './BeanstalkControlDeck';
import {
  StorybookBackIcon,
  StorybookCrownPassIcon,
  StorybookDirectorIcon,
  StorybookHistoryIcon,
  StorybookMuteIcon,
  StorybookSoundIcon,
} from './BeanstalkIcons';
import {
  BeanstalkBuyModal,
  BeanstalkDirectorPanel,
  BeanstalkPaytableModal,
} from './BeanstalkModals';
import { GrandSkyWheel } from './GrandSkyWheel';

const INITIAL_GRID: BeanGrid = [
  ['HARP', 'BEAN_GOLD', 'A'],
  ['EGG', 'WILD', 'K'],
  ['CAN', 'BEAN_EMERALD', 'Q'],
  ['BAG', 'EGG', 'J'],
  ['HARP', 'BEAN_CRIMSON', 'A'],
];

const JACKPOT_TIERS: readonly JackpotTierId[] = ['GRAND', 'SUPER', 'MAJOR', 'MINOR', 'MINI'];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export interface BeanstalkGameProps extends GameModuleProps {
  outcomeProvider?: BeanstalkOutcomeProvider;
}

export function BeanstalkGame({
  wallet,
  locale,
  onExitToHub,
  onLocaleChange,
  onOpenHistory,
  outcomeProvider: injectedProvider,
}: BeanstalkGameProps) {
  const isTh = locale === 'th';
  const provider = useMemo(() => injectedProvider ?? new BeanstalkOutcomeProvider(), [injectedProvider]);
  const potStore = useMemo(() => new PerceivedGrowthPotStore(), []);

  const [balance, setBalance] = useState<number>(() => wallet.getSnapshot?.().balance ?? 10000);
  const [betIndex, setBetIndex] = useState<number>(() => Math.max(0, BET_LEVELS.indexOf(DEFAULT_BET)));
  const bet = BET_LEVELS[betIndex] ?? DEFAULT_BET;

  const [isBusy, setIsBusy] = useState(false);
  const [winDisplay, setWinDisplay] = useState(0);
  const [turbo, setTurbo] = useState(false);
  const [autoRemaining, setAutoRemaining] = useState(0);
  const [holdState, setHoldState] = useState<HoldAndWinState | null>(null);
  const [autoBonus, setAutoBonus] = useState(false);

  const [buyModalOpen, setBuyModalOpen] = useState(false);
  const [paytableOpen, setPaytableOpen] = useState(false);
  const [directorOpen, setDirectorOpen] = useState(false);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [lineToast, setLineToast] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<BeanstalkAudioState>(() => beanstalkAudio.getState());

  const [voiceCallout, setVoiceCallout] = useState<{
    key: number;
    eyebrow: string;
    headline: string;
    accent: string;
    secondary: string;
  } | null>(null);

  const [celebration, setCelebration] = useState<{
    tier: Exclude<BeanWinTier, 'NONE' | 'COMBO'> | 'GRAND';
    amount: number;
    subtitle: string;
  } | null>(null);

  const potHostRef = useRef<HTMLDivElement | null>(null);
  const reelHostRef = useRef<HTMLDivElement | null>(null);
  const potStageRef = useRef<BeanstalkPotStage | null>(null);
  const reelBoardRef = useRef<BeanstalkReelBoard | null>(null);

  const mountedRef = useRef(true);
  const busyRef = useRef(false);
  const turboRef = useRef(turbo);
  turboRef.current = turbo;
  const holdStateRef = useRef(holdState);
  holdStateRef.current = holdState;
  const lastBaseGridRef = useRef<BeanGrid>(INITIAL_GRID);
  const celebrationResolveRef = useRef<(() => void) | null>(null);
  const voTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showVoiceCallout = useCallback(
    (eyebrow: string, headline: string, accent = '#FFD25A', secondary = '#24D66E') => {
      if (voTimerRef.current !== null) window.clearTimeout(voTimerRef.current);
      setVoiceCallout({ key: Date.now(), eyebrow, headline, accent, secondary });
      voTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setVoiceCallout(null);
      }, 2400);
    },
    [],
  );

  const showLineToast = useCallback((text: string) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setLineToast(text);
    toastTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setLineToast(null);
    }, 1800);
  }, []);

  // Sync wallet balance
  useEffect(() => {
    let active = true;
    void wallet.getBalance().then((b) => {
      if (active) setBalance(b);
    });
    const unsub = wallet.subscribe((snap) => {
      if (active) setBalance(snap.balance);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [wallet]);

  // Sync audio state
  useEffect(() => beanstalkAudio.subscribe(setAudioState), []);

  // Mount 60fps PixiJS Storybook Pot Stage & 5x3 Reel / Hold & Win Board
  useEffect(() => {
    mountedRef.current = true;
    const potEl = potHostRef.current;
    const reelEl = reelHostRef.current;

    const potStage = potEl ? new BeanstalkPotStage(potEl) : null;
    const reelBoard = reelEl ? new BeanstalkReelBoard(reelEl) : null;
    potStageRef.current = potStage;
    reelBoardRef.current = reelBoard;

    potStage?.syncPots(potStore.getPotsForBet(bet), { immediate: true });
    reelBoard?.setBaseGrid(INITIAL_GRID);

    const unsubBeat = beanstalkAudio.onBeat((strength) => {
      potStage?.onBeat(strength);
    });

    return () => {
      mountedRef.current = false;
      unsubBeat();
      beanstalkAudio.stopSuspenseHeartbeat(false);
      beanstalkAudio.stopMusic();
      beanstalkAudio.setBonusMode(false);
      potStage?.destroy();
      reelBoard?.destroy();
      potStageRef.current = null;
      reelBoardRef.current = null;
      if (voTimerRef.current !== null) window.clearTimeout(voTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync saved per-bet pot visual forms cleanly when switching bet level
  useEffect(() => {
    if (holdStateRef.current?.active) return;
    potStageRef.current?.syncPots(potStore.getPotsForBet(bet));
  }, [bet, potStore]);

  const presentCelebration = useCallback(
    (tier: Exclude<BeanWinTier, 'NONE' | 'COMBO'> | 'GRAND', amount: number, subtitle: string) => {
      return new Promise<void>((resolve) => {
        celebrationResolveRef.current = resolve;
        setCelebration({ tier, amount, subtitle });
      });
    },
    [],
  );

  const dismissCelebration = useCallback(() => {
    setCelebration(null);
    const res = celebrationResolveRef.current;
    celebrationResolveRef.current = null;
    res?.();
  }, []);

  const finishHoldAndWin = useCallback(
    async (finalState: HoldAndWinState) => {
      const totalBonusWin = roundBeanCurrency(finalState.totalBonusMult * finalState.bet);
      setWinDisplay(totalBonusWin);

      if (totalBonusWin > 0) {
        await wallet.credit(totalBonusWin, {
          gameId: 'beanstalk-fortune',
          roundId: `${finalState.roundId}:hold`,
          totalWin: totalBonusWin,
          reason: finalState.grandAwarded ? 'grand-15-of-15' : 'hold-and-win',
        });
      }

      if (wallet.recordSpin) {
        await wallet.recordSpin({
          id: `${finalState.roundId}:hold`,
          gameId: 'beanstalk-fortune',
          timestamp: Date.now(),
          bet: 0,
          totalWin: totalBonusWin,
          maxMultiplier: finalState.totalBonusMult,
          winTier: finalState.grandAwarded
            ? 'EUPHORIA'
            : classifyBeanWinTier(totalBonusWin, finalState.bet),
          triggeredFreeSpins: true,
        });
      }

      if (!mountedRef.current) return;

      const isGrand = finalState.grandAwarded || finalState.totalBonusMult >= JACKPOT_MULTS.GRAND;
      beanstalkAudio.playMajorWinFanfare(isGrand || finalState.totalBonusMult >= 40);
      triggerHaptic(isGrand ? 'euphoria' : 'mega');

      const tier: Exclude<BeanWinTier, 'NONE' | 'COMBO'> | 'GRAND' = isGrand
        ? 'GRAND'
        : finalState.totalBonusMult >= 35
          ? 'EUPHORIA'
          : finalState.totalBonusMult >= 15
            ? 'MEGA'
            : 'BIG';

      const subtitle = isGrand
        ? isTh
          ? 'เต็มกระดาน 15/15 · แจ็คพอต GRAND 5,000×!'
          : 'FULL BOARD 15/15 · GRAND 5,000× JACKPOT!'
        : isTh
          ? `สรุปรางวัล Hold & Win (${finalState.lockedCount}/15 เหรียญ)`
          : `HOLD & WIN COMPLETE (${finalState.lockedCount}/15 COINS)`;

      await presentCelebration(tier, totalBonusWin, subtitle);
      if (!mountedRef.current) return;

      beanstalkAudio.setBonusMode(false);
      potStageRef.current?.setBonusMode(false);
      potStageRef.current?.syncPots(potStore.getPotsForBet(finalState.bet));
      reelBoardRef.current?.exitHoldMode(lastBaseGridRef.current);
      setHoldState(null);
      setAutoBonus(false);
    },
    [isTh, potStore, presentCelebration, wallet],
  );

  const runBaseOutcome = useCallback(
    async (opts?: { directorTrigger?: BeanstalkDirectorTrigger; buyTier?: BuyPassTier }) => {
      if (busyRef.current || !mountedRef.current) {
        reelBoardRef.current?.skipCurrentSpin();
        return;
      }
      if (holdStateRef.current?.active) return;

      void beanstalkAudio.unlock().then((ok) => {
        if (ok && !beanstalkAudio.getState().isPlaying) {
          beanstalkAudio.startMusic();
        }
      });

      setAlertMessage(null);
      setLineToast(null);

      const isPreviewOnly = opts?.directorTrigger === 'FORM_3_ALL';
      const wagerCost = opts?.buyTier
        ? getBuyPassCost(bet, opts.buyTier)
        : isPreviewOnly
          ? 0
          : bet;

      if (wagerCost > 0) {
        try {
          await wallet.debit(wagerCost, {
            gameId: 'beanstalk-fortune',
            bet: wagerCost,
            reason: opts?.buyTier ? `buy-pass-${opts.buyTier.toLowerCase()}` : 'spin',
          });
        } catch (err) {
          setAutoRemaining(0);
          if (err instanceof InsufficientFundsError) {
            setAlertMessage(
              isTh
                ? 'เครดิตไม่พอ — กดปุ่ม +5,000 เพื่อเติมเครดิตเดโมฟรี'
                : 'Insufficient credits — tap +5,000 for free demo credits.',
            );
          } else {
            setAlertMessage(isTh ? 'ไม่สามารถหักเครดิตได้' : 'Unable to place wager.');
          }
          return;
        }
      }

      busyRef.current = true;
      setIsBusy(true);
      setWinDisplay(0);
      beanstalkAudio.playSpinStart();
      triggerHaptic('tap');

      let outcome: BeanstalkBaseOutcome;
      try {
        outcome = opts?.buyTier
          ? provider.buyPass(bet, opts.buyTier, potStore)
          : provider.spinBase(bet, potStore, opts?.directorTrigger);
      } catch {
        busyRef.current = false;
        setIsBusy(false);
        return;
      }

      lastBaseGridRef.current = outcome.grid;

      // Non-destructive Form 3 preview immediately showcases all 3 Golden Cloud Castles!
      if (isPreviewOnly) {
        potStageRef.current?.syncPots(outcome.potsSnapshot);
        showVoiceCallout(
          isTh ? 'โชว์ร่างสูงสุด (ไม่แก้เซฟ)' : 'FORM 3 SHOWCASE (NON-DESTRUCTIVE)',
          isTh ? 'ปราสาทเมฆทองทั้ง 3 กระถาง!' : 'ALL 3 GOLDEN CLOUD CASTLES!',
          '#FFD25A',
          '#24D66E',
        );
      }

      await reelBoardRef.current?.spinBaseGrid(outcome.grid, {
        turbo: turboRef.current,
        onColumnStop: (col) => {
          beanstalkAudio.playReelStop(col);
          triggerHaptic('reelStop');
        },
      });
      if (!mountedRef.current) return;

      // 1. Base Payline Win Highlight & Settlement
      if (outcome.baseWin > 0) {
        reelBoardRef.current?.highlightWinLines(outcome.winLines);
        beanstalkAudio.playLineWin(outcome.baseWin / bet);
        setWinDisplay(outcome.baseWin);
        showLineToast(`+${formatCredits(outcome.baseWin, locale)}`);
        await wallet.credit(outcome.baseWin, {
          gameId: 'beanstalk-fortune',
          roundId: outcome.roundId,
          totalWin: outcome.baseWin,
          reason: 'base-win',
        });
      }

      if (wallet.recordSpin && !isPreviewOnly) {
        await wallet.recordSpin({
          id: outcome.roundId,
          gameId: 'beanstalk-fortune',
          timestamp: Date.now(),
          bet: wagerCost,
          totalWin: outcome.baseWin,
          maxMultiplier: bet > 0 ? roundBeanCurrency(outcome.baseWin / bet) : 0,
          winTier: classifyBeanWinTier(outcome.baseWin, bet),
          triggeredFreeSpins: Boolean(outcome.holdAndWinInit),
        });
      }

      // 2. Silky Bezier Magic Bean Fly-Ups & "ดุ๊งๆ" Spring Pot Growth!
      if (outcome.flyEvents.length > 0) {
        reelBoardRef.current?.highlightBeanCells(outcome.flyEvents);
        const flyPromises: Array<Promise<void>> = [];

        outcome.flyEvents.forEach((ev, idx) => {
          const p = (async () => {
            if (idx > 0) await sleep(turboRef.current ? 75 : 130);
            if (!mountedRef.current) return;
            beanstalkAudio.playBeanLaunch(ev.id);
            const normX = reelBoardRef.current?.getCellNormX(ev.col) ?? (ev.col + 0.5) / 5;
            await potStageRef.current?.playBeanFlyUp(ev.id, normX, ev.nextForm, ev.triggeredBurst);
            if (!mountedRef.current) return;
            beanstalkAudio.playPotBounce(ev.id, ev.nextForm, ev.nextForm > ev.prevForm);
            triggerHaptic('combo');
          })();
          flyPromises.push(p);
        });

        await Promise.all(flyPromises);
        if (!mountedRef.current) return;
        potStageRef.current?.syncPots(outcome.potsSnapshot);
      }

      // 3. Enter Manual Hold & Win Bonus if 1–3 Pots Burst (or Buy Pass / 3+ Wheels)!
      if (outcome.holdAndWinInit) {
        setAutoRemaining(0);
        setAutoBonus(false); // CRITICAL: Always start in Manual Spin mode!

        const activeNames = outcome.holdAndWinInit.activePots
          .map((pid) => {
            const desc = POT_DESCRIPTORS.find((d) => d.id === pid);
            return desc ? (isTh ? desc.characterTh : desc.characterEn) : pid;
          })
          .join(' + ');

        beanstalkAudio.playPotBurst(outcome.holdAndWinInit.activePots.length);
        beanstalkAudio.setBonusMode(true);
        potStageRef.current?.celebrateBurst(outcome.holdAndWinInit.activePots);
        potStageRef.current?.setBonusMode(true, outcome.holdAndWinInit.activePots);
        triggerHaptic('big');

        showVoiceCallout(
          outcome.holdAndWinInit.activePots.length >= 3
            ? isTh
              ? 'ซุปเปอร์โบนัส 3 กระถางพร้อมกัน!'
              : 'TRIPLE-POT SUPER BURST!'
            : isTh
              ? 'กระถางต้นถั่ววิเศษแตกแล้ว!'
              : 'STORYBOOK POT BURST!',
          `${activeNames} · HOLD & WIN!`,
          '#FFD25A',
          '#24D66E',
        );

        await sleep(turboRef.current ? 460 : 880);
        if (!mountedRef.current) return;

        reelBoardRef.current?.enterHoldMode(outcome.holdAndWinInit);
        setHoldState(outcome.holdAndWinInit);
        setWinDisplay(
          roundBeanCurrency(outcome.holdAndWinInit.totalBonusMult * outcome.holdAndWinInit.bet),
        );
      } else if (outcome.baseWin > 0) {
        const tier = classifyBeanWinTier(outcome.baseWin, bet);
        if (tier === 'BIG' || tier === 'MEGA' || tier === 'EUPHORIA') {
          beanstalkAudio.playMajorWinFanfare(tier === 'EUPHORIA');
          await presentCelebration(
            tier,
            outcome.baseWin,
            isTh ? 'รางวัลใหญ่จากต้นถั่ววิเศษ!' : 'STORYBOOK LINE WIN!',
          );
        }
      }

      if (mountedRef.current) {
        busyRef.current = false;
        setIsBusy(false);
      }
    },
    [bet, isTh, locale, potStore, presentCelebration, provider, showLineToast, showVoiceCallout, wallet],
  );

  // Manual Hold & Win single respin step (player clicks SPIN!)
  const executeManualHoldStep = useCallback(async () => {
    const current = holdStateRef.current;
    if (!current || !current.active || current.pendingWheelSpins > 0) return;

    if (busyRef.current) {
      reelBoardRef.current?.skipCurrentSpin();
      return;
    }

    void beanstalkAudio.unlock();
    busyRef.current = true;
    setIsBusy(true);
    beanstalkAudio.playSpinStart();
    triggerHaptic('tap');

    const isSuspense = current.respinsLeft <= 1 || current.lockedCount >= 12;
    if (isSuspense) {
      beanstalkAudio.startSuspenseHeartbeat(1.55);
      showVoiceCallout(
        current.lockedCount >= 14
          ? isTh
            ? 'เหลืออีกช่องเดียว! ลุ้น GRAND 5,000×!'
            : '1 CELL AWAY FROM 5,000× GRAND!'
          : isTh
            ? 'รีสปินสุดท้าย! กดลุ้นระทึก!'
            : 'FINAL RESPIN SUSPENSE!',
        current.lockedCount >= 12
          ? `${current.lockedCount} / 15 LOCKED!`
          : isTh
            ? 'ลุ้นเหรียญต่อชีวิต!'
            : 'HOLD YOUR BREATH!',
        '#FF6B6B',
        '#FFD25A',
      );
    }

    const step = provider.stepHoldRespin(current);

    await reelBoardRef.current?.spinManualHoldStep(step, {
      suspense: isSuspense,
      onCoinLock: (_cell, lockedSoFar) => {
        beanstalkAudio.playCoinLock(lockedSoFar);
        triggerHaptic('reelStop');
      },
      onBoost: () => {
        beanstalkAudio.playBoostUpgrade();
        triggerHaptic('combo');
      },
      onCollector: () => {
        beanstalkAudio.playCollectorVacuum();
        triggerHaptic('big');
      },
      onGrand: () => {
        beanstalkAudio.playMajorWinFanfare(true);
        triggerHaptic('euphoria');
      },
    });

    beanstalkAudio.stopSuspenseHeartbeat(step.newCells.length > 0);
    if (!mountedRef.current) return;

    setHoldState(step.state);
    setWinDisplay(roundBeanCurrency(step.state.totalBonusMult * step.state.bet));

    if (step.triggeredWheel) {
      showVoiceCallout(
        isTh ? 'ปลดล็อกวงล้อพิเศษ!' : 'WHEEL COIN LOCKED!',
        isTh ? 'เตรียมหมุนกงล้อ GRAND SKY WHEEL!' : 'GRAND SKY WHEEL READY!',
        '#FFD25A',
        '#E11D48',
      );
      await sleep(500);
    } else if (step.respinReset && step.newCells.length > 0) {
      showLineToast(
        isTh
          ? `รีเซ็ต ${step.state.maxRespins} รีสปิน! (${step.state.lockedCount}/15)`
          : `RESPINS RESET TO ${step.state.maxRespins}! (${step.state.lockedCount}/15)`,
      );
    }

    if (!mountedRef.current) return;

    if (step.completed && step.state.pendingWheelSpins === 0) {
      await finishHoldAndWin(step.state);
    }

    if (mountedRef.current) {
      busyRef.current = false;
      setIsBusy(false);
    }
  }, [finishHoldAndWin, isTh, provider, showLineToast, showVoiceCallout]);

  const handleWheelRequestSpin = useCallback((): GrandWheelSpinResult | null => {
    const current = holdStateRef.current;
    if (!current || current.pendingWheelSpins <= 0) return null;
    return provider.spinWheel(current);
  }, [provider]);

  const handleWheelAwardComplete = useCallback(
    async (result: GrandWheelSpinResult) => {
      setHoldState(result.state);
      reelBoardRef.current?.updateHoldCoinValues(result.state);
      const updatedTotal = roundBeanCurrency(result.state.totalBonusMult * result.state.bet);
      setWinDisplay(updatedTotal);

      showVoiceCallout(
        isTh ? 'รางวัลจากกงล้อแกรนด์สกาย!' : 'GRAND SKY WHEEL AWARD!',
        `${isTh ? result.wedge.labelTh : result.wedge.labelEn} (+${formatCredits(
          roundBeanCurrency(result.addedMult * result.state.bet),
          locale,
        )})`,
        '#FFD25A',
        '#24D66E',
      );

      if (!result.state.active && result.state.pendingWheelSpins === 0) {
        busyRef.current = true;
        setIsBusy(true);
        await finishHoldAndWin(result.state);
        if (mountedRef.current) {
          busyRef.current = false;
          setIsBusy(false);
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

  // Optional Hold & Win Auto-Respin loop (OFF by default unless player explicitly toggles ON!)
  useEffect(() => {
    if (!holdState?.active || !autoBonus || isBusy || celebration || holdState.pendingWheelSpins > 0) {
      return;
    }
    const id = window.setTimeout(() => {
      void executeManualHoldStep();
    }, 820);
    return () => window.clearTimeout(id);
  }, [autoBonus, celebration, executeManualHoldStep, holdState, isBusy]);

  // Keyboard shortcuts: Shift+D (Director), Shift+F (Form 3 non-destructive preview), Space (Manual Spin)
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
          const preview = potStore.forceForm3Preview(bet);
          potStageRef.current?.syncPots(preview);
          beanstalkAudio.playPotBounce('gold', 3, true);
          showVoiceCallout(
            isTh ? 'พรีวิวร่างสูงสุด 3' : 'FORM 3 PREVIEW',
            isTh ? 'ปราสาทเมฆทองเปล่งประกายทั้ง 3 กระถาง!' : 'ALL 3 CLOUD CASTLES READY!',
            '#FFD25A',
            '#24D66E',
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
    potStore,
    runBaseOutcome,
    showVoiceCallout,
  ]);

  const handleBaseSpinOrStop = () => {
    if (autoRemaining > 0) {
      setAutoRemaining(0);
      reelBoardRef.current?.skipCurrentSpin();
      beanstalkAudio.playUiClick();
      return;
    }
    if (busyRef.current) {
      reelBoardRef.current?.skipCurrentSpin();
      beanstalkAudio.playUiClick();
      return;
    }
    void runBaseOutcome();
  };

  const handleToggleMute = () => {
    void beanstalkAudio.unlock().then((ok) => {
      if (ok && !beanstalkAudio.getState().isPlaying && audioState.isMuted) {
        beanstalkAudio.startMusic();
      }
    });
    beanstalkAudio.toggleMute();
  };

  const handleTopUp = () => {
    beanstalkAudio.playUiClick();
    void wallet.topUpDemo(5000);
    setAlertMessage(null);
  };

  const handleResetWallet = () => {
    beanstalkAudio.playUiClick();
    void wallet.resetDemo?.(10000);
  };

  const jackpots = useMemo(() => getBeanJackpotValues(bet), [bet]);
  const wheelOpen = Boolean(holdState && holdState.pendingWheelSpins > 0 && !isBusy);
  const inHoldBonus = Boolean(holdState?.active);

  return (
    <div className={`bs-page${inHoldBonus ? ' is-bonus-sky' : ''}`}>
      {/* Unobstructed full-bleed sunlit emerald meadow storybook backdrop */}
      <img
        src="/assets/beanstalk-fortune/backdrop.jpg"
        alt=""
        className="bs-backdrop-img"
        loading="eager"
        decoding="async"
        aria-hidden="true"
      />

      {/* Desktop Floating Carved-Oak Utility Rails (>= 1024px) */}
      <div className="bs-desktop-rail bs-desktop-rail--left">
        <button
          type="button"
          className="bs-rail-btn"
          onClick={() => {
            beanstalkAudio.playUiClick();
            onExitToHub();
          }}
        >
          <StorybookBackIcon size={15} />
          <span>{isTh ? 'กลับล็อบบี้' : 'ARCADE HUB'}</span>
        </button>
      </div>

      <div className="bs-desktop-rail bs-desktop-rail--right">
        <button
          type="button"
          className="bs-rail-btn"
          onClick={handleToggleMute}
          aria-label={audioState.isMuted ? (isTh ? 'เปิดเสียง' : 'Unmute') : isTh ? 'ปิดเสียง' : 'Mute'}
        >
          {audioState.isMuted ? <StorybookMuteIcon size={15} /> : <StorybookSoundIcon size={15} />}
          <span>{audioState.isMuted ? (isTh ? 'ปิดเสียง' : 'MUTED') : isTh ? 'เสียงสด' : 'SOUND'}</span>
        </button>

        {onLocaleChange && (
          <button
            type="button"
            className="bs-rail-btn"
            onClick={() => {
              beanstalkAudio.playUiClick();
              onLocaleChange(locale === 'en' ? 'th' : 'en');
            }}
          >
            <span className="tnum">{locale === 'en' ? 'TH / EN' : 'EN / TH'}</span>
          </button>
        )}

        {onOpenHistory && (
          <button
            type="button"
            className="bs-rail-btn"
            onClick={() => {
              beanstalkAudio.playUiClick();
              onOpenHistory();
            }}
          >
            <StorybookHistoryIcon size={15} />
            <span>{isTh ? 'ประวัติ' : 'HISTORY'}</span>
          </button>
        )}

        <button
          type="button"
          className={`bs-rail-btn${directorOpen ? ' is-armed' : ''}`}
          onClick={() => {
            beanstalkAudio.playUiClick();
            setDirectorOpen((prev) => !prev);
          }}
          title="Sales Director (Shift+D)"
        >
          <StorybookDirectorIcon size={15} />
          <span>DIRECTOR</span>
        </button>
      </div>

      {/* Dual Responsive Layout: Wide Desktop Storybook Casino + Compact 9:16 Mobile Portrait */}
      <main className="bs-layout-shell">
        {/* DESKTOP LEFT WING: Carved Storybook Jackpot Ladder + Royal Crimson Buy Pass */}
        <aside className="bs-left-wing" aria-label={isTh ? 'แจ็คพอตและทางลัดโบนัส' : 'Jackpots and Buy Pass'}>
          <div className="bs-jp-ladder">
            <div className="bs-jp-ladder-head">
              {isTh ? '★ แจ็คพอตต้นถั่ววิเศษ ★' : '★ SKY JACKPOTS ★'}
            </div>
            {JACKPOT_TIERS.map((tier) => (
              <div key={tier} className={`bs-jp-row is-${tier.toLowerCase()}`}>
                <span className="bs-jp-name">{tier}</span>
                <strong className="bs-jp-amount tnum">
                  {formatCredits(jackpots[tier], locale)}
                </strong>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="bs-wing-buy-btn"
            disabled={isBusy || inHoldBonus || autoRemaining > 0}
            onClick={() => {
              beanstalkAudio.playUiClick();
              setBuyModalOpen(true);
            }}
          >
            <img
              src="/assets/beanstalk-fortune/ui-btn-buy.png"
              alt=""
              className="bs-btn-plaque-img"
              loading="eager"
              aria-hidden="true"
            />
            <span className="bs-wing-buy-inner">
              <span className="bs-wing-buy-title">
                <StorybookCrownPassIcon size={16} />
                <span>{isTh ? 'ซื้อโบนัสทันที!' : 'BUY BONUS PASS'}</span>
              </span>
              <span className="bs-wing-buy-sub tnum">
                {isTh ? '80× · 200× (3 พลัง)' : '80× · 200× TRIPLE'}
              </span>
            </span>
          </button>

          <div className="bs-wing-pots-legend">
            {POT_DESCRIPTORS.map((pot) => (
              <div key={pot.id} className="bs-wing-pot-row">
                <span className="bs-wing-pot-dot" style={{ backgroundColor: pot.color }} aria-hidden="true" />
                <span className="bs-wing-pot-name">
                  {isTh ? pot.characterTh : pot.characterEn}
                </span>
                <span className="bs-wing-pot-power">
                  {pot.id === 'gold'
                    ? '×2/×3'
                    : pot.id === 'emerald'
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

        {/* CENTER STORYBOOK STAGE CABINET */}
        <div className="bs-cabinet">
          {/* Carved Oak-Leaf Top Header (ZERO developer badges!) */}
          <header className="bs-topbar">
            <div className="bs-topbar-side bs-topbar-side--left">
              <button
                type="button"
                className="bs-mob-btn"
                onClick={() => {
                  beanstalkAudio.playUiClick();
                  onExitToHub();
                }}
                aria-label={isTh ? 'กลับล็อบบี้' : 'Back to Hub'}
              >
                <StorybookBackIcon size={14} />
              </button>
            </div>

            <h1 className="bs-brand-title">
              {isTh ? '◆ ต้นถั่ววิเศษมหัศจรรย์ ◆' : '◆ BEANSTALK FORTUNE ◆'}
            </h1>

            <div className="bs-topbar-side bs-topbar-side--right">
              <button
                type="button"
                className="bs-mob-btn"
                onClick={handleToggleMute}
                aria-label={audioState.isMuted ? 'Unmute' : 'Mute'}
              >
                {audioState.isMuted ? <StorybookMuteIcon size={14} /> : <StorybookSoundIcon size={14} />}
              </button>

              {onLocaleChange && (
                <button
                  type="button"
                  className="bs-mob-btn tnum"
                  onClick={() => {
                    beanstalkAudio.playUiClick();
                    onLocaleChange(locale === 'en' ? 'th' : 'en');
                  }}
                >
                  {locale.toUpperCase()}
                </button>
              )}

              {onOpenHistory && (
                <button
                  type="button"
                  className="bs-mob-btn"
                  onClick={() => {
                    beanstalkAudio.playUiClick();
                    onOpenHistory();
                  }}
                  aria-label={isTh ? 'ประวัติสปิน' : 'History'}
                >
                  <StorybookHistoryIcon size={14} />
                </button>
              )}

              <button
                type="button"
                className={`bs-mob-btn${directorOpen ? ' is-armed' : ''}`}
                onClick={() => {
                  beanstalkAudio.playUiClick();
                  setDirectorOpen((prev) => !prev);
                }}
                aria-label="Director"
              >
                <StorybookDirectorIcon size={14} />
              </button>
            </div>
          </header>

          {/* Mobile-Only Compact 1-Row Jackpot Ticker (< 1024px) */}
          <div className="bs-mobile-jp-strip" aria-label="Jackpots">
            {JACKPOT_TIERS.map((tier) => (
              <div key={tier} className={`bs-mjp-cell is-${tier.toLowerCase()}`}>
                <span className="bs-mjp-tier">{tier}</span>
                <strong className="bs-mjp-val tnum">{formatCredits(jackpots[tier], locale)}</strong>
              </div>
            ))}
          </div>

          {/* 60fps PixiJS v8 Sunlit Storybook 3-Character Evolving Pot Stage (Form 1 -> Form 2 -> Form 3) */}
          <div className="bs-pot-stage-wrap">
            <div ref={potHostRef} className="bs-pixi-canvas" />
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

          {/* 60fps PixiJS v8 5x3 Base Reels / 15-Cell Manual Hold & Win Coin Lock Board */}
          <div className={`bs-reel-stage-wrap${inHoldBonus ? ' is-hold-board' : ''}`}>
            <div ref={reelHostRef} className="bs-pixi-canvas" />
            {lineToast && (
              <div className="bs-line-toast tnum" role="status">
                {lineToast}
              </div>
            )}
          </div>

          {/* Bespoke 2D/2.5D Storybook Cartoon Control Deck */}
          <BeanstalkControlDeck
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
              beanstalkAudio.playUiClick();
              setBetIndex((i) => Math.max(0, i - 1));
            }}
            onBetIncrease={() => {
              beanstalkAudio.playUiClick();
              setBetIndex((i) => Math.min(BET_LEVELS.length - 1, i + 1));
            }}
            onBaseSpinOrStop={handleBaseSpinOrStop}
            onManualHoldSpin={() => {
              void executeManualHoldStep();
            }}
            onToggleAutoBonus={() => {
              beanstalkAudio.playUiClick();
              setAutoBonus((prev) => !prev);
            }}
            onToggleTurbo={() => {
              beanstalkAudio.playUiClick();
              setTurbo((prev) => !prev);
            }}
            onSelectAuto={(rounds) => {
              beanstalkAudio.playUiClick();
              setAutoRemaining(rounds);
            }}
            onCancelAuto={() => {
              beanstalkAudio.playUiClick();
              setAutoRemaining(0);
            }}
            onOpenBuyPass={() => {
              beanstalkAudio.playUiClick();
              setBuyModalOpen(true);
            }}
            onOpenPaytable={() => {
              beanstalkAudio.playUiClick();
              setPaytableOpen(true);
            }}
          />

          {/* Insufficient Balance Alert */}
          {alertMessage && (
            <div className="bs-alert-toast" role="alert">
              <span>{alertMessage}</span>
              <button type="button" className="bs-alert-topup" onClick={handleTopUp}>
                +5,000
              </button>
            </div>
          )}

          {/* Discreet Sales Director Showcase Panel (Shift+D) */}
          <BeanstalkDirectorPanel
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

          {/* Storybook Major / Grand Win Celebration Overlay */}
          {celebration && (
            <div
              className={`bs-win-overlay is-${celebration.tier.toLowerCase()}`}
              role="status"
              aria-live="assertive"
              onClick={dismissCelebration}
            >
              <div className="bs-win-card">
                <span className="bs-win-badge">
                  {celebration.tier === 'GRAND'
                    ? '★ GRAND 5,000× JACKPOT ★'
                    : celebration.tier === 'EUPHORIA'
                      ? isTh
                        ? '★ รางวัลมหาสมบัติยอดเมฆ ★'
                        : '★ SKY CASTLE MEGA WIN ★'
                      : celebration.tier === 'MEGA'
                        ? isTh
                          ? '★ รางวัลเมก้าต้นถั่วทอง ★'
                          : '★ MEGA GOLDEN WIN ★'
                        : isTh
                          ? '★ รางวัลใหญ่ต้นถั่ววิเศษ ★'
                          : '★ BIG STORYBOOK WIN ★'}
                </span>
                <strong className="bs-win-amount tnum">
                  {formatCredits(celebration.amount, locale)}
                </strong>
                <p className="bs-win-sub">{celebration.subtitle}</p>
                <span className="bs-win-hint">
                  {isTh ? 'แตะหน้าจอเพื่อรับรางวัล' : 'TAP ANYWHERE TO COLLECT'}
                </span>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Interactive Manual-Tap 60fps Grand Sky Wheel Overlay */}
      <GrandSkyWheel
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
      <BeanstalkBuyModal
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

      <BeanstalkPaytableModal
        open={paytableOpen}
        bet={bet}
        locale={locale}
        onClose={() => setPaytableOpen(false)}
      />
    </div>
  );
}
