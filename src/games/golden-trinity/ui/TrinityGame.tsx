import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  getAnticipationLabel,
  type AnticipationKind,
} from '../../../core/anticipation';
import { GOLDEN_TRINITY_GAME } from '../../../core/catalog';
import type { GameModuleProps } from '../../../core/contracts';
import { getVisualFillStage } from '../../../core/guardianCollection';
import { formatCredits, getDictionary } from '../../../core/i18n';
import { InsufficientFundsError } from '../../../core/wallet';
import { useModalDialog } from '../../../hub/useModalDialog';
import {
  ArrowLeftIcon,
  CloseIcon,
  CrownIcon,
  FireworksCanvas,
  GlobeIcon,
  HistoryIcon,
  MuteIcon,
  SlidersIcon,
  VolumeIcon,
  triggerHaptic,
  type FireworksCanvasHandle,
} from '../../aetherland/vfx';
import { trinityAudio, type TrinityAudioState } from '../audio';
import {
  GUARDIAN_CONFIGS,
  TRINITY_BET_LEVELS,
  TRINITY_DEFAULT_BET,
  TrinityDemoOutcomeProvider,
  getAnteBetCost,
  getBuyTrinityPassCost,
  getJackpotValues,
} from '../math';
import {
  AnimationController,
  CharacterManager,
  TRINITY_BACKDROP_IMG,
  TrinityReelBoard,
  preloadTrinityVisualAssets,
} from '../pixi';
import type {
  ActiveFreeSpinsState,
  GuardianId,
  GuardianShape,
  GuardianVaultState,
  JackpotTier,
  TrinityGridMatrix,
  TrinityOutcomeProvider,
  TrinitySalesTrigger,
  TrinitySpinOutcome,
} from '../types';
import { TrinityControlDeck } from './TrinityControlDeck';
import { TrinityDirectorPanel } from './TrinityDirectorPanel';
import { TrinityRulesModal } from './TrinityRulesModal';
import {
  TrinityWinOverlay,
  type MajorTrinityWinTier,
} from './TrinityWinOverlay';

const INITIAL_TRINITY_GRID: TrinityGridMatrix = [
  ['CROWN', 'COL_GOLD', 'A'],
  ['INGOT', 'WILD', 'K'],
  ['COL_JADE', 'SCATTER', 'LANTERN'],
  ['FAN', 'WILD', 'Q'],
  ['DRUM', 'COL_RUBY', 'J'],
];

const JACKPOT_ORDER: readonly JackpotTier[] = ['MINI', 'MINOR', 'MAJOR', 'GRAND'];

function GuardianShapeIcon({ shape }: { shape: GuardianShape }) {
  if (shape === 'octagon') {
    return (
      <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <polygon points="5,1 11,1 15,5 15,11 11,15 5,15 1,11 1,5" />
      </svg>
    );
  }
  if (shape === 'lotus') {
    return (
      <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M8 1.5C9.6 4.2 10.2 6.8 8 10.2C5.8 6.8 6.4 4.2 8 1.5ZM2 8.2C4.6 7.5 6.8 8.3 8 11.2C4.7 11.6 2.8 10.4 2 8.2ZM14 8.2C13.2 10.4 11.3 11.6 8 11.2C9.2 8.3 11.4 7.5 14 8.2ZM4.5 13.8H11.5L8 12.1L4.5 13.8Z" />
      </svg>
    );
  }
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <polygon points="8,1 14.5,8 8,15 1.5,8" />
    </svg>
  );
}

export interface TrinityGameProps extends GameModuleProps {
  outcomeProvider?: TrinityOutcomeProvider;
}

interface VoiceBannerState {
  key: number;
  eyebrow: string;
  headline: string;
  accent: string;
  secondary: string;
}

interface GuardianDeltaPop {
  key: number;
  points: number;
}

export function TrinityGame({
  wallet,
  locale,
  onExitToHub,
  onLocaleChange,
  onOpenHistory,
  outcomeProvider: injectedProvider,
}: TrinityGameProps) {
  const dict = getDictionary(locale);
  const isTh = locale === 'th';

  const provider = useMemo<TrinityOutcomeProvider>(
    () => injectedProvider ?? new TrinityDemoOutcomeProvider({ simulatedLatencyMs: 0 }),
    [injectedProvider],
  );

  // Restore persisted active Free Spins session cleanly across browser refresh
  const initialFs = useMemo(() => provider.getActiveFreeSpins(), [provider]);
  const initialBetIndex = useMemo(() => {
    const targetBet = initialFs?.betLevel ?? TRINITY_DEFAULT_BET;
    const idx = TRINITY_BET_LEVELS.indexOf(
      targetBet as (typeof TRINITY_BET_LEVELS)[number],
    );
    return idx >= 0 ? idx : Math.max(0, TRINITY_BET_LEVELS.indexOf(TRINITY_DEFAULT_BET));
  }, [initialFs]);

  const [balance, setBalance] = useState<number>(() => wallet.getSnapshot?.().balance ?? 10000);
  const [betIndex, setBetIndex] = useState<number>(initialBetIndex);
  const bet = TRINITY_BET_LEVELS[betIndex] ?? TRINITY_DEFAULT_BET;
  const [anteBet, setAnteBet] = useState(false);

  const [vaults, setVaults] = useState<Record<GuardianId, GuardianVaultState>>(() =>
    provider.getVaultsForBet(TRINITY_BET_LEVELS[initialBetIndex] ?? TRINITY_DEFAULT_BET),
  );
  const [activeFreeSpins, setActiveFreeSpins] = useState<ActiveFreeSpinsState | null>(initialFs);
  const [isSpinning, setIsSpinning] = useState(false);

  const [baseWinDisplay, setBaseWinDisplay] = useState(0);
  const [winDisplay, setWinDisplay] = useState(0);
  const [collectedCountDisplay, setCollectedCountDisplay] = useState(0);
  const [spinMultDisplay, setSpinMultDisplay] = useState(1);
  const [vaultSyncedNotice, setVaultSyncedNotice] = useState(false);

  const [deltaPops, setDeltaPops] = useState<Partial<Record<GuardianId, GuardianDeltaPop>>>({});
  const [awakeningIds, setAwakeningIds] = useState<GuardianId[]>([]);
  const [anticipationKind, setAnticipationKind] = useState<AnticipationKind | null>(null);
  const [voiceBanner, setVoiceBanner] = useState<VoiceBannerState | null>(null);

  const [turbo, setTurbo] = useState(false);
  const [autoRemaining, setAutoRemaining] = useState(0);
  const [shakeClass, setShakeClass] = useState<'' | 'is-shake-sm' | 'is-shake-lg'>('');

  const [celebration, setCelebration] = useState<{
    tier: MajorTrinityWinTier;
    amount: number;
    subtitle: string | null;
  } | null>(null);

  const [rulesOpen, setRulesOpen] = useState(false);
  const [directorOpen, setDirectorOpen] = useState(false);
  const [buyDialogOpen, setBuyDialogOpen] = useState(false);
  const [queuedTrigger, setQueuedTrigger] = useState<TrinitySalesTrigger | null>(null);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<TrinityAudioState>(() => trinityAudio.getState());

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const reelsRef = useRef<HTMLDivElement | null>(null);
  const charMgrRef = useRef<CharacterManager | null>(null);
  const reelBoardRef = useRef<TrinityReelBoard | null>(null);
  const animCtrlRef = useRef<AnimationController | null>(null);
  const backdropFwRef = useRef<FireworksCanvasHandle | null>(null);

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const turboRef = useRef(turbo);
  turboRef.current = turbo;
  const vaultsRef = useRef(vaults);
  vaultsRef.current = vaults;
  const activeFsRef = useRef(activeFreeSpins);
  activeFsRef.current = activeFreeSpins;
  const betRef = useRef(bet);
  betRef.current = bet;
  const anteRef = useRef(anteBet);
  anteRef.current = anteBet;
  const queuedTriggerRef = useRef(queuedTrigger);
  queuedTriggerRef.current = queuedTrigger;
  const spinSeqRef = useRef(0);
  const celebrationResolveRef = useRef<(() => void) | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const alertTimerRef = useRef<number | null>(null);
  const syncTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const buyTitleId = useId();
  const buyDialogRef = useModalDialog(buyDialogOpen, () => setBuyDialogOpen(false));

  const isFreeSpins = Boolean(activeFreeSpins && activeFreeSpins.remainingSpins > 0);
  const jackpots = useMemo(() => getJackpotValues(bet), [bet]);

  const showAlert = useCallback((msg: string) => {
    setAlertMessage(msg);
    if (alertTimerRef.current !== null) window.clearTimeout(alertTimerRef.current);
    alertTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setAlertMessage(null);
    }, 2600);
  }, []);

  const triggerShake = useCallback((size: 'sm' | 'lg') => {
    setShakeClass(size === 'lg' ? 'is-shake-lg' : 'is-shake-sm');
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setShakeClass('');
    }, size === 'lg' ? 400 : 260);
  }, []);

  const showVoiceCallout = useCallback(
    (eyebrow: string, headline: string, accent: string, secondary: string) => {
      const key = Date.now() + Math.floor(Math.random() * 1000);
      setVoiceBanner({ key, eyebrow, headline, accent, secondary });
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setVoiceBanner(null);
      }, 2450);
    },
    [],
  );

  // Sync Virtual Wallet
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

  // Sync Audio state
  useEffect(() => trinityAudio.subscribeState(setAudioState), []);

  // Preload textures and mount PixiJS v8 CharacterManager + TrinityReelBoard + AnimationController
  useEffect(() => {
    mountedRef.current = true;
    void preloadTrinityVisualAssets();

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let charMgr: CharacterManager | null = null;
    let reelBoard: TrinityReelBoard | null = null;

    if (arenaRef.current) {
      charMgr = new CharacterManager(arenaRef.current);
      charMgr.setReducedMotion(reducedMotion);
      charMgr.syncVaultPiles(vaultsRef.current, { immediate: true });
      charMgrRef.current = charMgr;
    }

    if (reelsRef.current) {
      reelBoard = new TrinityReelBoard(reelsRef.current, INITIAL_TRINITY_GRID);
      reelBoard.setReducedMotion(reducedMotion);
      reelBoardRef.current = reelBoard;
    }

    const animCtrl = new AnimationController({
      reelBoard,
      characterManager: charMgr,
      audio: trinityAudio,
    });
    animCtrlRef.current = animCtrl;

    trinityAudio.attachGlobalGestureUnlock();
    trinityAudio.startMusic();
    const unsubBeat = trinityAudio.onBeat((strength) => {
      charMgrRef.current?.onBeat(strength);
    });

    if (activeFsRef.current && activeFsRef.current.remainingSpins > 0) {
      trinityAudio.setBonusMode(true);
      charMgr?.setBonusMode(true, activeFsRef.current.activeModifiers);
      reelBoard?.setBonusMode(true, activeFsRef.current.activeModifiers);
    }

    return () => {
      mountedRef.current = false;
      unsubBeat();
      animCtrl.dispose();
      animCtrlRef.current = null;
      reelBoard?.dispose();
      reelBoardRef.current = null;
      charMgr?.dispose();
      charMgrRef.current = null;
      trinityAudio.stopMusic();
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      if (alertTimerRef.current !== null) window.clearTimeout(alertTimerRef.current);
      if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  // Shift+D Sales Director hotkey & Shift+F Stage-4 Near-Full mound visual showcase
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setDirectorOpen((prev) => !prev);
      } else if (e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        if (spinningRef.current) return;
        const previewVaults: Record<GuardianId, GuardianVaultState> = {
          ...vaultsRef.current,
        };
        for (const cfg of GUARDIAN_CONFIGS) {
          const cur = previewVaults[cfg.id];
          const target = cur?.targetValue ?? cfg.targetValue;
          previewVaults[cfg.id] = {
            ...cur,
            currentCollectionValue: Math.max(0, target - 1),
          };
        }
        vaultsRef.current = previewVaults;
        setVaults(previewVaults);
        charMgrRef.current?.syncVaultPiles(previewVaults);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Swap per-bet vaults seamlessly whenever Bet Level changes
  const handleBetStep = useCallback(
    (delta: -1 | 1) => {
      if (spinningRef.current || isFreeSpins || autoRemaining > 0) return;
      void trinityAudio.unlock();
      trinityAudio.playUiClick();
      setBetIndex((prev) => {
        const nextIdx = Math.max(0, Math.min(TRINITY_BET_LEVELS.length - 1, prev + delta));
        if (nextIdx === prev) return prev;
        const nextBet = TRINITY_BET_LEVELS[nextIdx] ?? TRINITY_DEFAULT_BET;
        const nextVaults = provider.getVaultsForBet(nextBet);
        setVaults(nextVaults);
        charMgrRef.current?.syncVaultPiles(nextVaults, { immediate: true });
        setVaultSyncedNotice(true);
        if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = window.setTimeout(() => {
          if (mountedRef.current) setVaultSyncedNotice(false);
        }, 1800);
        return nextIdx;
      });
    },
    [autoRemaining, isFreeSpins, provider],
  );

  const presentMajorCelebration = useCallback(
    (tier: MajorTrinityWinTier, amount: number, subtitle: string | null) =>
      new Promise<void>((resolve) => {
        if (!mountedRef.current) {
          resolve();
          return;
        }
        celebrationResolveRef.current = resolve;
        setCelebration({ tier, amount, subtitle });
      }),
    [],
  );

  const handleCelebrationDone = useCallback(() => {
    setCelebration(null);
    const resolve = celebrationResolveRef.current;
    celebrationResolveRef.current = null;
    resolve?.();
  }, []);

  const executeSpin = useCallback(
    async (options?: { buyFeature?: boolean }) => {
      if (spinningRef.current || !mountedRef.current) return;

      void trinityAudio.unlock();
      trinityAudio.startMusic();

      const fsState = activeFsRef.current;
      const inFreeSpin = Boolean(fsState && fsState.remainingSpins > 0);
      const buyFeature = !inFreeSpin && Boolean(options?.buyFeature);
      const currentBet = inFreeSpin && fsState ? fsState.betLevel : betRef.current;
      const useAnte = !inFreeSpin && !buyFeature && anteRef.current;

      const debitStake = inFreeSpin
        ? 0
        : buyFeature
          ? getBuyTrinityPassCost(currentBet)
          : useAnte
            ? getAnteBetCost(currentBet)
            : currentBet;

      spinSeqRef.current += 1;
      const idempotencyKey = `trinity_${Date.now()}_${spinSeqRef.current}`;

      if (debitStake > 0) {
        try {
          await wallet.debit(debitStake, {
            gameId: GOLDEN_TRINITY_GAME.id,
            roundId: idempotencyKey,
            reason: buyFeature ? 'buy-trinity-pass' : useAnte ? 'ante-spin' : 'spin',
            bet: currentBet,
          });
        } catch (err) {
          if (err instanceof InsufficientFundsError) {
            showAlert(dict.cabinet.insufficientFunds);
            setAutoRemaining(0);
            return;
          }
          throw err;
        }
      }

      const consumedTrigger = queuedTriggerRef.current;
      if (consumedTrigger) {
        setQueuedTrigger(null);
      }

      spinningRef.current = true;
      setIsSpinning(true);
      setBaseWinDisplay(0);
      setWinDisplay(0);
      setCollectedCountDisplay(0);
      setSpinMultDisplay(1);
      setAwakeningIds([]);
      setAnticipationKind(null);
      setVaultSyncedNotice(false);

      let outcome: TrinitySpinOutcome;
      try {
        outcome = await provider.resolveSpin({
          bet: currentBet,
          isFreeSpin: inFreeSpin,
          anteBet: useAnte,
          buyFeature,
          activeModifiers: inFreeSpin && fsState ? fsState.activeModifiers : undefined,
          forceTrigger: consumedTrigger ?? undefined,
          idempotencyKey,
        });
      } catch {
        spinningRef.current = false;
        if (mountedRef.current) setIsSpinning(false);
        return;
      }

      if (!mountedRef.current) return;

      setSpinMultDisplay(outcome.spinMultiplier);

      const animCtrl = animCtrlRef.current;
      if (animCtrl) {
        animCtrl.setSpeedMode(turboRef.current ? 'turbo' : 'normal');
        await animCtrl.playSpinSequence(outcome, {
          onAnticipationChange: (kind) => {
            if (mountedRef.current) setAnticipationKind(kind);
          },
          onBaseWinShown: (baseWin) => {
            if (!mountedRef.current) return;
            setBaseWinDisplay(baseWin);
            setWinDisplay(baseWin);
            if (baseWin >= currentBet * 5) {
              triggerShake('sm');
              triggerHaptic('big');
            }
          },
          onCollectionArrive: (event, liveDisplayedCount) => {
            if (!mountedRef.current) return;
            setCollectedCountDisplay((prev) => prev + event.points);
            const nextVaults: Record<GuardianId, GuardianVaultState> = {
              ...vaultsRef.current,
              [event.characterId]: {
                ...vaultsRef.current[event.characterId],
                currentCollectionValue: liveDisplayedCount,
              },
            };
            vaultsRef.current = nextVaults;
            setVaults(nextVaults);
            charMgrRef.current?.syncVaultPiles(nextVaults);
            setDeltaPops((prev) => ({
              ...prev,
              [event.characterId]: {
                key: Date.now() + Math.floor(Math.random() * 10000),
                points: event.points,
              },
            }));
            triggerHaptic('tap');
          },
          onGuardianAwakening: (res) => {
            if (!mountedRef.current) return;
            setAwakeningIds(res.triggeredGuardians);
            charMgrRef.current?.syncVaultPiles(vaultsRef.current, {
              triggeredIds: res.triggeredGuardians,
            });
            triggerShake('lg');
            triggerHaptic(res.triggeredGuardians.length >= 3 ? 'euphoria' : 'mega');
            backdropFwRef.current?.launchSalvo(
              res.triggeredGuardians.length >= 3 ? 'euphoria' : 'mega',
            );

            const count = res.triggeredGuardians.length;
            if (count >= 3) {
              showVoiceCallout(
                isTh ? 'ไตรเทพประสานพลัง!' : 'ALL THREE GUARDIANS UNITE!',
                res.synergyLabel ?? 'TRIPLE TRINITY SUPER BONUS',
                '#FFB830',
                '#10E8A0',
              );
            } else if (count === 2) {
              showVoiceCallout(
                isTh ? 'พลังประสานคู่!' : 'DUAL SYNERGY AWAKENING!',
                res.synergyLabel ?? 'DUAL SYNERGY',
                '#10E8A0',
                '#FFB830',
              );
            } else if (count === 1) {
              const id = res.triggeredGuardians[0];
              const accent =
                id === 'guardian_gold'
                  ? '#FFB830'
                  : id === 'guardian_jade'
                    ? '#10E8A0'
                    : '#FF2A55';
              showVoiceCallout(
                dict.trinity.guardians[id].name,
                res.synergyLabel ?? dict.trinity.guardians[id].rewardShort,
                accent,
                '#FFE49E',
              );
            }
          },
          onRewardPresentation: (res) => {
            if (!mountedRef.current) return;
            setWinDisplay(res.totalWin);
            if (res.bonusInstantWin > 0) {
              trinityAudio.playVaultBurstSfx(0.85);
            }
          },
          onVaultsSynced: (vaultsAfter) => {
            if (!mountedRef.current) return;
            setVaults(vaultsAfter);
            setAwakeningIds([]);
            charMgrRef.current?.syncVaultPiles(vaultsAfter);
          },
        });
      } else {
        setBaseWinDisplay(outcome.baseWin);
        setWinDisplay(outcome.totalWin);
        setVaults(outcome.guardiansAfter);
        charMgrRef.current?.syncVaultPiles(outcome.guardiansAfter);
      }

      if (!mountedRef.current) return;

      // Authoritative wallet settlement & history log
      if (outcome.totalWin > 0) {
        await wallet.credit(outcome.totalWin, {
          gameId: GOLDEN_TRINITY_GAME.id,
          roundId: outcome.roundId,
          bet: outcome.bet,
          totalWin: outcome.totalWin,
          maxMultiplier: outcome.spinMultiplier,
          winTier: outcome.winTier,
          triggeredFreeSpins: outcome.freeSpinsAwarded > 0,
        });
      }

      await wallet.recordSpin?.({
        id: outcome.roundId,
        gameId: GOLDEN_TRINITY_GAME.id,
        timestamp: Date.now(),
        bet: outcome.effectiveStake > 0 ? outcome.effectiveStake : outcome.bet,
        totalWin: outcome.totalWin,
        maxMultiplier: outcome.spinMultiplier,
        winTier: outcome.winTier,
        triggeredFreeSpins: outcome.freeSpinsAwarded > 0,
      });

      // Sync persisted Free Spins state & bonus atmosphere
      setActiveFreeSpins(outcome.activeFreeSpinsAfter);
      const nextBonusActive = Boolean(
        outcome.activeFreeSpinsAfter && outcome.activeFreeSpinsAfter.remainingSpins > 0,
      );
      trinityAudio.setBonusMode(nextBonusActive);
      charMgrRef.current?.setBonusMode(
        nextBonusActive,
        outcome.activeFreeSpinsAfter?.activeModifiers ?? [],
      );
      reelBoardRef.current?.setBonusMode(
        nextBonusActive,
        outcome.activeFreeSpinsAfter?.activeModifiers ?? [],
      );

      // Major Win Celebration Overlay for BIG / MEGA / EUPHORIA
      if (
        outcome.winTier === 'BIG' ||
        outcome.winTier === 'MEGA' ||
        outcome.winTier === 'EUPHORIA'
      ) {
        const sub = outcome.jackpotWon
          ? `${outcome.jackpotWon.tier} JACKPOT (${outcome.jackpotWon.multiplier}×)`
          : outcome.synergyLabel;
        await presentMajorCelebration(outcome.winTier, outcome.totalWin, sub);
      }

      if (!mountedRef.current) return;
      spinningRef.current = false;
      setIsSpinning(false);
    },
    [
      dict.cabinet.insufficientFunds,
      dict.trinity.guardians,
      isTh,
      presentMajorCelebration,
      provider,
      showAlert,
      showVoiceCallout,
      triggerShake,
      wallet,
    ],
  );

  // Auto-spin loop
  useEffect(() => {
    if (isSpinning || celebration || buyDialogOpen || rulesOpen) return;
    if (autoRemaining <= 0) return;

    const timer = window.setTimeout(() => {
      if (!mountedRef.current || spinningRef.current) return;
      setAutoRemaining((prev) => Math.max(0, prev - 1));
      void executeSpin();
    }, turbo ? 280 : 540);

    return () => window.clearTimeout(timer);
  }, [autoRemaining, buyDialogOpen, celebration, executeSpin, isSpinning, rulesOpen, turbo]);

  const handleSpinOrStop = useCallback(() => {
    if (spinningRef.current) {
      animCtrlRef.current?.requestFastStop();
      return;
    }
    if (autoRemaining > 0) {
      setAutoRemaining(0);
      return;
    }
    void executeSpin();
  }, [autoRemaining, executeSpin]);

  const handleConfirmBuyTrinity = useCallback(() => {
    setBuyDialogOpen(false);
    void executeSpin({ buyFeature: true });
  }, [executeSpin]);

  const handleResetVaults = useCallback(() => {
    if (spinningRef.current) return;
    provider.resetState();
    const fresh = provider.getVaultsForBet(bet);
    setVaults(fresh);
    setActiveFreeSpins(null);
    trinityAudio.setBonusMode(false);
    charMgrRef.current?.setBonusMode(false, []);
    reelBoardRef.current?.setBonusMode(false, []);
    charMgrRef.current?.syncVaultPiles(fresh, { immediate: true });
  }, [bet, provider]);

  return (
    <div className="trinity-stage">
      <img
        src={TRINITY_BACKDROP_IMG}
        alt=""
        aria-hidden="true"
        className="trinity-backdrop-img"
      />
      <div className="trinity-fireworks-layer">
        <FireworksCanvas ref={backdropFwRef} ambientMode />
      </div>

      <div className="trinity-cabinet-slot">
        <div
          className={`trinity-shell${isFreeSpins ? ' is-freespins' : ''}${
            shakeClass ? ` ${shakeClass}` : ''
          }`}
          data-game-stage="golden-trinity"
        >
          {/* Imperial Top Bar */}
          <header className="trinity-topbar">
            <div className="trinity-brand">
              <button
                type="button"
                className="trinity-top-btn"
                onClick={() => {
                  trinityAudio.stopMusic();
                  onExitToHub();
                }}
                aria-label={dict.cueBar.backToHub}
              >
                <ArrowLeftIcon size={13} />
              </button>
              <span className="trinity-title-full">{dict.trinity.shortTitle}</span>
              <span className="trinity-title-short">{dict.trinity.shortTitle}</span>
            </div>

            <div className="trinity-topbar-actions">
              <button
                type="button"
                className="trinity-top-btn"
                onClick={() => {
                  void trinityAudio.unlock();
                  trinityAudio.toggleMute();
                }}
                aria-label={audioState.isMuted ? dict.audio.unmuteAll : dict.audio.muteAll}
              >
                {audioState.isMuted ? <MuteIcon size={13} /> : <VolumeIcon size={13} />}
              </button>

              {onLocaleChange && (
                <button
                  type="button"
                  className="trinity-top-btn"
                  onClick={() => {
                    trinityAudio.playUiClick();
                    onLocaleChange(locale === 'en' ? 'th' : 'en');
                  }}
                  aria-label="Toggle language"
                >
                  <GlobeIcon size={12} />
                  <span>{dict.cueBar.localeToggle}</span>
                </button>
              )}

              {onOpenHistory && (
                <button
                  type="button"
                  className="trinity-top-btn"
                  onClick={() => {
                    trinityAudio.playUiClick();
                    onOpenHistory();
                  }}
                  aria-label={dict.cueBar.history}
                >
                  <HistoryIcon size={13} />
                </button>
              )}

              <button
                type="button"
                data-action="toggle-director"
                className={`trinity-top-btn is-gold${queuedTrigger ? ' is-queued' : ''}`}
                aria-label={dict.cueBar.director}
                onClick={() => {
                  trinityAudio.playUiClick();
                  setDirectorOpen((prev) => !prev);
                }}
              >
                <SlidersIcon size={12} />
                <span className="trinity-director-text">{dict.cueBar.director}</span>
              </button>
            </div>
          </header>

          {/* 4-Tier Fixed-Multiplier Jackpot Bar */}
          <div className="trinity-jackpot-bar" aria-label="Imperial Jackpots">
            {JACKPOT_ORDER.map((tier) => (
              <div key={tier} className={`trinity-jp-cell trinity-jp-cell--${tier}`}>
                <span className="trinity-jp-label">{dict.trinity.jackpots[tier]}</span>
                <span className="trinity-jp-val">{formatCredits(jackpots[tier], locale)}</span>
              </div>
            ))}
          </div>

          {/* TOP SECTION: Live PixiJS 3-Guardian Stage + Color/Shape Dual-Coded Vault HUD */}
          <section className="trinity-arena" aria-label="Three Celestial Guardians">
            <div className="trinity-arena-canvas" ref={arenaRef} />

            <div className="trinity-guardian-hud">
              {GUARDIAN_CONFIGS.map((cfg) => {
                const state = vaults[cfg.id];
                const current = state?.currentCollectionValue ?? 0;
                const target = state?.targetValue ?? cfg.targetValue;
                const pct = Math.min(100, Math.round((current / Math.max(1, target)) * 100));
                const isOneAway = target - current === 1;
                const isAwakening = awakeningIds.includes(cfg.id);
                const fillStage = getVisualFillStage(current, target, isAwakening);
                const tone =
                  cfg.id === 'guardian_gold'
                    ? 'gold'
                    : cfg.id === 'guardian_jade'
                      ? 'jade'
                      : 'crimson';
                const pop = deltaPops[cfg.id];

                return (
                  <div
                    key={cfg.id}
                    data-guardian-hud={cfg.id}
                    data-guardian-stage={fillStage}
                    className={`guardian-hud-pod guardian-hud-pod--${tone}${
                      isOneAway ? ' is-one-away' : ''
                    }${isAwakening ? ' is-triggered' : ''}`}
                  >
                    {pop && (
                      <span
                        key={pop.key}
                        className={`guardian-delta-pop guardian-delta-pop--${tone}`}
                      >
                        +{pop.points}
                      </span>
                    )}

                    <div className="guardian-hud-top">
                      <span className="guardian-shape-tag">
                        <GuardianShapeIcon shape={cfg.shape} />
                        <span>{dict.trinity.guardians[cfg.id].name}</span>
                      </span>
                      <span className="guardian-count" data-guardian-count={cfg.id}>
                        {current}/{target}
                      </span>
                    </div>

                    <div className="guardian-meter-track" aria-hidden="true">
                      <div
                        className="guardian-meter-fill"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="guardian-hud-sub">
                      {isAwakening ? (
                        <span className={`guardian-alert-pill guardian-alert-pill--${tone}`}>
                          {dict.trinity.awakenedBadge}
                        </span>
                      ) : isOneAway ? (
                        <span className={`guardian-alert-pill guardian-alert-pill--${tone}`}>
                          {dict.trinity.oneLeftBadge}
                        </span>
                      ) : (
                        <span>{dict.trinity.guardians[cfg.id].rewardShort}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Separate BASE WIN vs COLLECTION Telemetry Strip */}
          <div className="trinity-status-strip">
            <div className="trinity-status-group">
              <div className="trinity-stat-inline">
                <span className="trinity-stat-key">{dict.trinity.baseWinLabel}</span>
                <span className="trinity-stat-val" data-metric="base-win">
                  {formatCredits(baseWinDisplay, locale)}
                </span>
              </div>

              <div className="trinity-stat-inline">
                <span className="trinity-stat-key">{dict.trinity.collectLabel}</span>
                <span
                  className="trinity-stat-val trinity-stat-val--jade"
                  data-metric="collected-points"
                >
                  +{collectedCountDisplay}
                </span>
              </div>
            </div>

            <div className="trinity-mod-pills">
              {spinMultDisplay > 1 && (
                <span className="trinity-mod-chip trinity-mod-chip--crimson">
                  ×{spinMultDisplay}
                </span>
              )}
              {vaultSyncedNotice && (
                <span className="trinity-mod-chip trinity-mod-chip--sync">
                  {dict.trinity.vaultSwitchHint}
                </span>
              )}
              {!vaultSyncedNotice &&
                activeFreeSpins?.activeModifiers.map((mod) => {
                  const tone =
                    mod === 'guardian_gold'
                      ? 'gold'
                      : mod === 'guardian_jade'
                        ? 'jade'
                        : 'crimson';
                  const shortTag =
                    mod === 'guardian_gold' ? 'GOLD' : mod === 'guardian_jade' ? 'JADE' : 'RUBY';
                  return (
                    <span key={mod} className={`trinity-mod-chip trinity-mod-chip--${tone}`}>
                      {shortTag}
                    </span>
                  );
                })}
            </div>
          </div>

          {/* CENTER SECTION: PixiJS v8 5x3 243-Ways Reel Board + Anticipation & VO Banners */}
          <section className="trinity-reels-stage" aria-label="243 Ways Reel Board">
            <div className="trinity-reels-bezel">
              <div className="trinity-reels-canvas" ref={reelsRef} />

              {isFreeSpins && activeFreeSpins && (
                <div className="trinity-fs-banner" data-banner="free-spins">
                  <span>
                    {dict.trinity.freeSpinsLeft}: {activeFreeSpins.remainingSpins}
                  </span>
                  <span>
                    {dict.trinity.bonusTotalWin}:{' '}
                    {formatCredits(activeFreeSpins.totalBonusWin, locale)}
                  </span>
                </div>
              )}

              {anticipationKind && (
                <div
                  className={`pulse-tease-banner pulse-tease-banner--${anticipationKind}`}
                  role="status"
                >
                  <span className="pulse-tease-dot" aria-hidden="true" />
                  <span>{getAnticipationLabel(anticipationKind, locale)}</span>
                </div>
              )}

              {voiceBanner && (
                <div
                  key={voiceBanner.key}
                  className="pa-vo-banner"
                  style={
                    {
                      '--vo-accent': voiceBanner.accent,
                      '--vo-secondary': voiceBanner.secondary,
                    } as CSSProperties
                  }
                  role="status"
                >
                  <span className="pa-vo-eyebrow">{voiceBanner.eyebrow}</span>
                  <span className="pa-vo-headline">{voiceBanner.headline}</span>
                </div>
              )}
            </div>
          </section>

          {/* BOTTOM SECTION: Imperial Gold-Crimson-Jade Control Deck */}
          <TrinityControlDeck
            balance={balance}
            bet={bet}
            betIndex={betIndex}
            winDisplay={winDisplay}
            anteBet={anteBet}
            isSpinning={isSpinning}
            isFreeSpins={isFreeSpins}
            freeSpinsRemaining={activeFreeSpins?.remainingSpins ?? 0}
            turbo={turbo}
            isMuted={audioState.isMuted}
            autoRemaining={autoRemaining}
            locale={locale}
            onBetDecrease={() => handleBetStep(-1)}
            onBetIncrease={() => handleBetStep(1)}
            onSpinOrStop={handleSpinOrStop}
            onToggleTurbo={() => {
              trinityAudio.playUiClick();
              setTurbo((prev) => !prev);
            }}
            onToggleMute={() => {
              void trinityAudio.unlock();
              trinityAudio.toggleMute();
            }}
            onToggleAnte={() => {
              trinityAudio.playUiClick();
              setAnteBet((prev) => !prev);
            }}
            onRequestBuyBonus={() => {
              trinityAudio.playUiClick();
              setBuyDialogOpen(true);
            }}
            onSelectAuto={(rounds) => {
              trinityAudio.playUiClick();
              setAutoRemaining(rounds);
            }}
            onCancelAuto={() => {
              trinityAudio.playUiClick();
              setAutoRemaining(0);
            }}
            onOpenRules={() => {
              trinityAudio.playUiClick();
              setRulesOpen(true);
            }}
          />

          {alertMessage && (
            <div className="trinity-alert-toast" role="alert">
              {alertMessage}
            </div>
          )}

          {celebration && (
            <TrinityWinOverlay
              tier={celebration.tier}
              amount={celebration.amount}
              subtitle={celebration.subtitle}
              locale={locale}
              onTick={() => trinityAudio.playCoinTick()}
              onComplete={handleCelebrationDone}
            />
          )}

          <TrinityDirectorPanel
            open={directorOpen}
            locale={locale}
            queuedTrigger={queuedTrigger}
            onQueueTrigger={(t) => {
              trinityAudio.playUiClick();
              setQueuedTrigger(t);
            }}
            onResetWallet={() => {
              trinityAudio.playUiClick();
              void wallet.resetDemo?.();
            }}
            onTopUpWallet={() => {
              trinityAudio.playUiClick();
              void wallet.topUpDemo(5000);
            }}
            onResetVaults={handleResetVaults}
            onClose={() => setDirectorOpen(false)}
          />
        </div>
      </div>

      <TrinityRulesModal
        open={rulesOpen}
        bet={bet}
        locale={locale}
        onClose={() => setRulesOpen(false)}
      />

      {/* Native <dialog> Confirmation for Buy Trinity Bonus (100x Bet) */}
      <dialog
        ref={buyDialogRef}
        className="pulse-dialog"
        data-modal="trinity-buy-pass"
        aria-labelledby={buyTitleId}
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        <div className="dialog-head">
          <h1 id={buyTitleId} className="dialog-title">
            {dict.trinity.buyTitle}
          </h1>
          <button
            type="button"
            className="dialog-close"
            onClick={() => setBuyDialogOpen(false)}
            aria-label={dict.cabinet.cancel}
            autoFocus
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="dialog-body">
          <p className="spec-lead">{dict.trinity.buyDesc}</p>
          <div className="spec-kv-grid">
            <div className="spec-kv">
              <span>{dict.cabinet.bet}</span>
              <strong>{formatCredits(bet, locale)}</strong>
            </div>
            <div className="spec-kv">
              <span>{dict.trinity.buyLabel}</span>
              <strong>{formatCredits(getBuyTrinityPassCost(bet), locale)}</strong>
            </div>
          </div>
        </div>

        <div className="dialog-foot">
          <button
            type="button"
            className="btn-truss"
            onClick={() => setBuyDialogOpen(false)}
          >
            {dict.cabinet.cancel}
          </button>
          <button
            type="button"
            className="btn-gold"
            data-action="confirm-buy-trinity"
            onClick={handleConfirmBuyTrinity}
          >
            <CrownIcon size={15} />
            <span>{dict.trinity.buyConfirm}</span>
          </button>
        </div>
      </dialog>
    </div>
  );
}
