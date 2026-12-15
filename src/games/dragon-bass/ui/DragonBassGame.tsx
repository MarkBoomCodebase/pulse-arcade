import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { GameModuleProps } from '../../../core/contracts';
import {
  cancellableSleep,
  getAnticipationLabel,
  type AnticipationKind,
} from '../../../core/anticipation';
import {
  PerBetGuardianVaultStore,
  type SharedGuardianConfig,
  type SharedVaultSnapshot,
} from '../../../core/guardianCollection';
import { StudioVaultShrine } from '../../../core/visual/StudioVaultShrine';
import { formatCredits, getDictionary } from '../../../core/i18n';
import { InsufficientFundsError } from '../../../core/wallet';
import { useModalDialog } from '../../../hub/useModalDialog';
import {
  BET_LEVELS,
  DEFAULT_BET,
  DemoOutcomeProvider,
  getVipStagePassCost,
  VIP_STAGE_PASS_MULTIPLIER,
} from '../../aetherland/math';
import type {
  GridMatrix,
  OutcomeProvider,
  SalesTriggerType,
  SpinOutcome,
} from '../../aetherland/types';
import {
  CloseIcon,
  FireworksCanvas,
  triggerHaptic,
  type FireworksCanvasHandle,
} from '../../aetherland/vfx';
import { dragonAudio, type DragonAudioState } from '../audio';
import { DragonArenaController, DragonReelsController } from '../pixi';
import { DragonControlDeck } from './DragonControlDeck';
import { DragonDirectorPanel } from './DragonDirectorPanel';
import {
  DragonBackArrowIcon,
  DragonCoinPlusIcon,
  DragonDirectorKeyIcon,
  DragonFlameSealIcon,
  DragonGlobeIcon,
  DragonHistoryIcon,
  DragonSoundOffIcon,
  DragonSoundOnIcon,
} from './DragonIcons';
import { DragonMultiplierBar } from './DragonMultiplierBar';
import { DragonPaytableModal } from './DragonPaytableModal';
import { DragonWinOverlay, type MajorDragonWinTier } from './DragonWinOverlay';

const UI_CORNER_GOLD_SRC = '/assets/dragon-bass/ui-corner-gold.png';

const INITIAL_DRAGON_GRID: GridMatrix = [
  ['OWL', 'CROWN', 'A'],
  ['PRISM', 'WILD', 'SYNTH'],
  ['SCATTER', 'CROWN', 'K'],
  ['SYNTH', 'OWL', 'Q'],
  ['A', 'PRISM', 'J'],
];

const DRAGON_GUARDIANS: readonly SharedGuardianConfig[] = [
  {
    id: 'dragon',
    nameEn: 'EMPEROR',
    nameTh: 'จักรพรรดิมังกร',
    roleEn: 'Imperial Coin Vault',
    roleTh: 'คลังเหรียญจักรพรรดิ',
    color: '#FFB830',
    brightColor: '#FFE596',
    accentBg: '#23160A',
    shapeGlyph: '⬡',
    tokenKind: 'coin',
    portraitSrc: '/assets/dragon-bass/guardian-dragon.jpg',
    vesselSpriteSrc: '/assets/dragon-bass/vessel-dragon.png',
    tokenSpriteSrc: '/assets/dragon-bass/token-dragon-ingot.png',
    target: 15,
    bonusMultiplier: 20,
  },
  {
    id: 'phoenix',
    nameEn: 'PHOENIX',
    nameTh: 'หงส์หยกสวรรค์',
    roleEn: 'Jade Pearl Vault',
    roleTh: 'คลังไข่มุกหยก',
    color: '#10E8A0',
    brightColor: '#A8FFE0',
    accentBg: '#092119',
    shapeGlyph: '✿',
    tokenKind: 'pearl',
    portraitSrc: '/assets/dragon-bass/guardian-phoenix.jpg',
    vesselSpriteSrc: '/assets/dragon-bass/vessel-phoenix.png',
    tokenSpriteSrc: '/assets/dragon-bass/token-phoenix-pearl.png',
    target: 12,
    bonusMultiplier: 16,
  },
  {
    id: 'taiko',
    nameEn: 'TAIKO',
    nameTh: 'เทพกลองอัสนี',
    roleEn: 'Thunder Drum Vault',
    roleTh: 'คลังกลองอัสนี',
    color: '#FF2A55',
    brightColor: '#FF94AA',
    accentBg: '#240B13',
    shapeGlyph: '◆',
    tokenKind: 'taiko',
    portraitSrc: '/assets/dragon-bass/guardian-taiko.jpg',
    vesselSpriteSrc: '/assets/dragon-bass/vessel-taiko.png',
    tokenSpriteSrc: '/assets/dragon-bass/token-taiko-orb.png',
    target: 18,
    bonusMultiplier: 25,
  },
];

function extractDragonVaultHits(outcome: SpinOutcome): Record<string, number> {
  let dragonCount = 0;
  let phoenixCount = 0;
  let taikoCount = 0;

  for (const col of outcome.initialGrid) {
    for (const sym of col) {
      if (sym === 'CROWN' || sym === 'OWL') dragonCount += 1;
      else if (sym === 'WILD' || sym === 'PRISM') phoenixCount += 1;
      else if (sym === 'SCATTER' || sym === 'SYNTH') taikoCount += 1;
    }
  }

  const hasBreathWilds = outcome.cascades.some(
    (step) => step.encoreWildPositions && step.encoreWildPositions.length > 0,
  );
  if (hasBreathWilds) phoenixCount += 2;
  if (outcome.cascades.length >= 2) taikoCount += 2;

  return {
    dragon: dragonCount > 0 ? Math.min(3, Math.ceil(dragonCount / 2)) : 0,
    phoenix: phoenixCount > 0 ? Math.min(3, Math.ceil(phoenixCount / 2)) : 0,
    taiko: taikoCount > 0 ? Math.min(3, Math.ceil(taikoCount / 2)) : 0,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export interface DragonBassGameProps extends GameModuleProps {
  outcomeProvider?: OutcomeProvider;
}

export function DragonBassGame({
  wallet,
  locale,
  onExitToHub,
  onLocaleChange,
  onOpenHistory,
  outcomeProvider: injectedProvider,
}: DragonBassGameProps) {
  const dict = getDictionary(locale);
  const provider = useMemo(
    () => injectedProvider ?? new DemoOutcomeProvider({ simulatedLatencyMs: 0 }),
    [injectedProvider],
  );

  const [balance, setBalance] = useState<number>(() => wallet.getSnapshot?.().balance ?? 10000);
  const [betIndex, setBetIndex] = useState<number>(() =>
    Math.max(0, BET_LEVELS.indexOf(DEFAULT_BET)),
  );
  const bet = BET_LEVELS[betIndex] ?? DEFAULT_BET;

  const vaultStore = useMemo(
    () => new PerBetGuardianVaultStore('dragon-bass', DRAGON_GUARDIANS),
    [],
  );
  const [vaults, setVaults] = useState<Record<string, SharedVaultSnapshot>>(() =>
    vaultStore.getVaults(bet),
  );
  const [recentDeltas, setRecentDeltas] = useState<Record<string, number>>({});
  const [pulseNonce, setPulseNonce] = useState(0);
  const [eruptingIds, setEruptingIds] = useState<readonly string[]>([]);
  const eruptTimerRef = useRef<number | null>(null);

  const [isSpinning, setIsSpinning] = useState(false);
  const [winDisplay, setWinDisplay] = useState(0);
  const [dropMultiplier, setDropMultiplier] = useState(1);
  const [multPopKey, setMultPopKey] = useState(0);
  const [rage, setRage] = useState(25);
  const [breathActive, setBreathActive] = useState(false);
  const [breathFlashKey, setBreathFlashKey] = useState(0);
  const [anticipationKind, setAnticipationKind] = useState<AnticipationKind | null>(null);
  const [stepToast, setStepToast] = useState<{
    text: string;
    variant: 'win' | 'encore' | 'freespins';
  } | null>(null);

  const [freeSpinsRemaining, setFreeSpinsRemaining] = useState(0);
  const [freeSpinsBonusWin, setFreeSpinsBonusWin] = useState(0);
  const isFreeSpins = freeSpinsRemaining > 0;

  const [turbo, setTurbo] = useState(false);
  const [autoRemaining, setAutoRemaining] = useState(0);
  const [shakeClass, setShakeClass] = useState<
    '' | 'cabinet-shake-sm' | 'cabinet-shake-md' | 'cabinet-shake-lg'
  >('');

  const [celebration, setCelebration] = useState<{
    tier: MajorDragonWinTier;
    amount: number;
    maxMultiplier: number;
  } | null>(null);

  const [paytableOpen, setPaytableOpen] = useState(false);
  const [directorOpen, setDirectorOpen] = useState(false);
  const [passDialogOpen, setPassDialogOpen] = useState(false);
  const [queuedTrigger, setQueuedTrigger] = useState<SalesTriggerType | null>(null);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<DragonAudioState>(() => dragonAudio.getState());
  const [voiceCallout, setVoiceCallout] = useState<{
    key: number;
    eyebrow: string;
    headline: string;
    accent: string;
    secondary: string;
  } | null>(null);
  const voTimerRef = useRef<number | null>(null);

  const showVoiceCallout = useCallback(
    (eyebrow: string, headline: string, accent = '#FFB830', secondary = '#FF2A55') => {
      if (voTimerRef.current !== null) window.clearTimeout(voTimerRef.current);
      setVoiceCallout({ key: Date.now(), eyebrow, headline, accent, secondary });
      voTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setVoiceCallout(null);
      }, 2400);
    },
    [],
  );

  const arenaContainerRef = useRef<HTMLDivElement | null>(null);
  const reelsContainerRef = useRef<HTMLDivElement | null>(null);
  const arenaCtrlRef = useRef<DragonArenaController | null>(null);
  const reelsCtrlRef = useRef<DragonReelsController | null>(null);
  const backdropFwRef = useRef<FireworksCanvasHandle | null>(null);

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const fastStopRef = useRef(false);
  const turboRef = useRef(turbo);
  turboRef.current = turbo;
  const celebrationResolveRef = useRef<(() => void) | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const showResetTimerRef = useRef<number | null>(null);

  const passTitleId = useId();
  const passDialogRef = useModalDialog(passDialogOpen, () => setPassDialogOpen(false));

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

  // Sync Dragon Audio state
  useEffect(() => dragonAudio.subscribeState(setAudioState), []);

  // Sync Per-Bet Guardian Vaults whenever bet changes
  useEffect(() => {
    setVaults(vaultStore.getVaults(bet));
    setRecentDeltas({});
    setEruptingIds([]);
  }, [bet, vaultStore]);

  // Mount PixiJS v8 Dragon Arena & 5x3 GPU Reel Board
  useEffect(() => {
    mountedRef.current = true;
    let arenaCtrl: DragonArenaController | null = null;
    let reelsCtrl: DragonReelsController | null = null;

    if (arenaContainerRef.current) {
      arenaCtrl = new DragonArenaController(arenaContainerRef.current, {
        initialMode: 'twilight',
        initialMood: 'idle',
        maxPixelRatio: 2,
      });
      arenaCtrlRef.current = arenaCtrl;
    }

    if (reelsContainerRef.current) {
      reelsCtrl = new DragonReelsController(reelsContainerRef.current, {
        initialGrid: INITIAL_DRAGON_GRID,
        initialFreeSpins: false,
        maxPixelRatio: 2,
      });
      reelsCtrlRef.current = reelsCtrl;
    }

    const unsubBeat = dragonAudio.onBeat((tick) => {
      arenaCtrl?.onBeat(tick);
    });

    return () => {
      mountedRef.current = false;
      unsubBeat();
      dragonAudio.stopAnticipationRiser();
      dragonAudio.stopMusic();
      dragonAudio.setFreeSpinsMode(false);
      arenaCtrl?.dispose();
      reelsCtrl?.dispose();
      arenaCtrlRef.current = null;
      reelsCtrlRef.current = null;
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      if (showResetTimerRef.current !== null) window.clearTimeout(showResetTimerRef.current);
      if (voTimerRef.current !== null) window.clearTimeout(voTimerRef.current);
      if (eruptTimerRef.current !== null) window.clearTimeout(eruptTimerRef.current);
    };
  }, []);

  const triggerCabinetShake = useCallback((size: 'sm' | 'md' | 'lg') => {
    setShakeClass('');
    window.requestAnimationFrame(() => {
      if (!mountedRef.current) return;
      setShakeClass(`cabinet-shake-${size}`);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setShakeClass('');
      }, 540);
    });
  }, []);

  const executeSpin = useCallback(
    async (options?: { buyFeature?: boolean }) => {
      if (spinningRef.current || !mountedRef.current) return;
      const buyFeature = Boolean(options?.buyFeature);
      const activeFreeSpin = !buyFeature && freeSpinsRemaining > 0;
      const wagerCost = activeFreeSpin
        ? 0
        : buyFeature
          ? getVipStagePassCost(bet)
          : bet;

      void dragonAudio.unlock().then((ok) => {
        if (ok && !dragonAudio.getState().isPlaying) {
          dragonAudio.startMusic();
        }
      });

      setAlertMessage(null);

      if (wagerCost > 0) {
        try {
          await wallet.debit(wagerCost, {
            gameId: 'dragon-bass',
            bet: wagerCost,
            reason: buyFeature ? 'dragon-pass' : 'spin',
          });
        } catch (err) {
          setAutoRemaining(0);
          if (err instanceof InsufficientFundsError) {
            setAlertMessage(dict.cabinet.insufficientFunds);
          } else {
            setAlertMessage(dict.cabinet.insufficientFunds);
          }
          return;
        }
      }

      spinningRef.current = true;
      fastStopRef.current = false;
      setIsSpinning(true);
      setWinDisplay(0);
      setBreathActive(false);
      setStepToast(null);
      setDropMultiplier(activeFreeSpin ? 2 : 1);

      const forceTrigger = !buyFeature ? queuedTrigger ?? undefined : undefined;
      if (forceTrigger) {
        setQueuedTrigger(null);
      }

      const nextFsCount = activeFreeSpin ? Math.max(0, freeSpinsRemaining - 1) : freeSpinsRemaining;
      if (activeFreeSpin) {
        setFreeSpinsRemaining(nextFsCount);
      }

      dragonAudio.playTaikoSpinStart();
      triggerHaptic('tap');
      arenaCtrlRef.current?.setMood('anticipation');
      reelsCtrlRef.current?.clearOverlays();
      reelsCtrlRef.current?.startSpinAll();

      let outcome;
      try {
        outcome = await provider.resolveSpin({
          bet,
          isFreeSpin: activeFreeSpin,
          currentHype: rage,
          buyFeature,
          forceTrigger,
        });
      } catch {
        spinningRef.current = false;
        setIsSpinning(false);
        return;
      }

      if (!mountedRef.current) return;

      const baseSpinWait = turboRef.current ? 150 : 280;
      await sleep(fastStopRef.current ? 70 : baseSpinWait);
      if (!mountedRef.current) return;

      let landedScatters = 0;
      let riserStarted = false;
      const isMajorOutcome =
        outcome.winTier === 'BIG' ||
        outcome.winTier === 'MEGA' ||
        outcome.winTier === 'EUPHORIA';
      const abortCheck = () => !mountedRef.current || fastStopRef.current;

      for (let col = 0; col < 5; col++) {
        if (!mountedRef.current) return;

        const scatterTease = landedScatters >= 2 && col >= 2;
        const bigWinTease = !scatterTease && col === 4 && isMajorOutcome;
        const isTeasing = (scatterTease || bigWinTease) && !fastStopRef.current;

        if (isTeasing) {
          const kind: AnticipationKind = scatterTease ? 'scatter' : 'bigWin';
          const teaseMs = turboRef.current ? 440 : 1180;
          setAnticipationKind(kind);
          reelsCtrlRef.current?.setAnticipationCols([col]);
          arenaCtrlRef.current?.setMood('anticipation');
          if (!riserStarted) {
            riserStarted = true;
            dragonAudio.playAnticipationRiser(teaseMs / 1000 + 0.25);
          }
          triggerHaptic('combo');
          await cancellableSleep(teaseMs, abortCheck);
        } else if (col > 0) {
          await sleep(fastStopRef.current ? 34 : turboRef.current ? 72 : 130);
        }

        if (!mountedRef.current) return;

        const colSymbols = outcome.initialGrid[col];
        const colHasScatter = colSymbols.includes('SCATTER');
        if (colHasScatter) landedScatters += 1;
        if (isTeasing && (colHasScatter || bigWinTease)) {
          triggerCabinetShake('sm');
        }

        reelsCtrlRef.current?.landColumn(col, colSymbols, colHasScatter);
        dragonAudio.playReelStop(col, colHasScatter);
        triggerHaptic('reelStop');
      }

      setAnticipationKind(null);
      reelsCtrlRef.current?.setAnticipationCols([]);
      if (riserStarted) {
        dragonAudio.stopAnticipationRiser();
      }
      await sleep(turboRef.current ? 110 : 180);
      if (!mountedRef.current) return;

      // GPU Cascades & Dragon Breath Wilds Choreography
      let runningWin = 0;
      let runningRage = outcome.hypeBefore;

      for (let idx = 0; idx < outcome.cascades.length; idx++) {
        if (!mountedRef.current) return;
        const step = outcome.cascades[idx];

        // Dragon Breath Wilds Transformation
        if (step.encoreWildPositions && step.encoreWildPositions.length > 0) {
          setBreathActive(true);
          setBreathFlashKey((k) => k + 1);
          setRage(100);
          setStepToast({ text: dict.dragon.dragonBreathReady, variant: 'encore' });

          dragonAudio.playDragonRoar();
          dragonAudio.playDragonBreathVoice();
          dragonAudio.playShockwaveBoom();
          showVoiceCallout(
            locale === 'th' ? 'เสียงพากย์ผู้พิทักษ์มังกร' : 'CELESTIAL GUARDIAN',
            'DRAGON BREATH WILD!',
            '#FFB830',
            '#FF2A55',
          );
          triggerHaptic('big');
          triggerCabinetShake('md');

          arenaCtrlRef.current?.setRageLevel(1);
          arenaCtrlRef.current?.triggerDragonBreath(1.0);
          arenaCtrlRef.current?.triggerShockwave(0.95);
          arenaCtrlRef.current?.triggerShake(0.7);
          reelsCtrlRef.current?.triggerDragonBreathWilds(
            step.encoreWildPositions,
            step.gridAfter,
          );
          reelsCtrlRef.current?.triggerShockwave(0.5, 0.45, 0.85);
          backdropFwRef.current?.launchSalvo('combo');

          await sleep(turboRef.current ? 460 : 820);
          if (!mountedRef.current) return;

          runningRage = 0;
          setRage(0);
          arenaCtrlRef.current?.setRageLevel(0);
          setBreathActive(false);
          setStepToast(null);
          continue;
        }

        // Standard GPU Lightning Cascade Win Step
        if (step.wins.length > 0) {
          setDropMultiplier(step.multiplier);
          setMultPopKey((k) => k + 1);

          runningWin = Math.round((runningWin + step.stepWin) * 100) / 100;
          setWinDisplay(runningWin);
          setStepToast({
            text: `+${formatCredits(step.stepWin, locale)} (x${step.multiplier})`,
            variant: 'win',
          });

          dragonAudio.playCascadeWin(step.stepIndex);
          triggerHaptic('combo');
          triggerCabinetShake(step.stepIndex >= 2 ? 'md' : 'sm');

          runningRage = Math.min(100, runningRage + 25);
          setRage(runningRage);

          reelsCtrlRef.current?.showWins(step.wins, step.multiplier, step.stepWin);
          arenaCtrlRef.current?.setMood('combo');
          arenaCtrlRef.current?.setRageLevel(runningRage / 100);
          arenaCtrlRef.current?.triggerShake(Math.min(0.65, 0.25 + step.stepIndex * 0.12));

          if (step.stepIndex >= 1) {
            arenaCtrlRef.current?.triggerDragonBreath(0.72);
            arenaCtrlRef.current?.triggerShockwave(0.65);
            dragonAudio.playShockwaveBoom();
          }
          backdropFwRef.current?.launchSalvo('combo');

          await sleep(turboRef.current ? 480 : 880);
          if (!mountedRef.current) return;

          reelsCtrlRef.current?.shatterAndCascade(step.clearedPositions, step.gridAfter);
          await sleep(turboRef.current ? 340 : 540);
          if (!mountedRef.current) return;
        }
      }

      if (!mountedRef.current) return;

      reelsCtrlRef.current?.setGridImmediate(outcome.finalGrid);
      reelsCtrlRef.current?.clearOverlays();
      setRage(outcome.hypeAfter);
      setStepToast(null);
      arenaCtrlRef.current?.setRageLevel(outcome.hypeAfter / 100);

      // Commit Honest Per-Bet 3-Guardian Vault Collection
      const vaultHits = extractDragonVaultHits(outcome);
      const vaultCommit = vaultStore.commitRound(bet, vaultHits, outcome.roundId);
      const nextDeltas: Record<string, number> = {};
      for (const delta of vaultCommit.deltas) {
        if (delta.points > 0) nextDeltas[delta.id] = delta.points;
      }
      setVaults(vaultCommit.vaultsAfter);
      if (Object.keys(nextDeltas).length > 0) {
        setRecentDeltas(nextDeltas);
        setPulseNonce((n) => n + 1);
      }

      if (vaultCommit.triggeredIds.length > 0) {
        setEruptingIds(vaultCommit.triggeredIds);
        if (eruptTimerRef.current !== null) window.clearTimeout(eruptTimerRef.current);
        eruptTimerRef.current = window.setTimeout(() => {
          if (mountedRef.current) setEruptingIds([]);
        }, 1800);

        if (vaultCommit.bonusWin > 0) {
          setWinDisplay(Math.round((outcome.totalWin + vaultCommit.bonusWin) * 100) / 100);
          await wallet.credit(vaultCommit.bonusWin, {
            gameId: 'dragon-bass',
            roundId: `${outcome.roundId}-vault`,
            reason: `guardian-vault-${vaultCommit.synergyTier.toLowerCase()}`,
            totalWin: vaultCommit.bonusWin,
          });
        }
        dragonAudio.playDragonRoar();
        dragonAudio.playShockwaveBoom();
        arenaCtrlRef.current?.triggerDragonBreath(1.0);
        arenaCtrlRef.current?.triggerShockwave(1.0);
        backdropFwRef.current?.launchSalvo(
          vaultCommit.synergyTier === 'TRIPLE' ? 'euphoria' : 'mega',
        );
        triggerCabinetShake(vaultCommit.synergyTier === 'TRIPLE' ? 'lg' : 'md');
        showVoiceCallout(
          locale === 'th'
            ? 'คลังผู้พิทักษ์ระเบิดพลัง!'
            : `${vaultCommit.synergyTier} VAULT ERUPTION!`,
          `+${formatCredits(vaultCommit.bonusWin, locale)}`,
          '#FFB830',
          '#10E8A0',
        );
      }

      // Settle Virtual Wallet
      if (outcome.totalWin > 0) {
        setWinDisplay(
          Math.round((outcome.totalWin + (vaultCommit.triggeredIds.length > 0 ? vaultCommit.bonusWin : 0)) * 100) / 100,
        );
        await wallet.credit(outcome.totalWin, {
          gameId: 'dragon-bass',
          roundId: outcome.roundId,
          totalWin: outcome.totalWin,
          maxMultiplier: outcome.maxMultiplier,
          winTier: outcome.winTier,
          triggeredFreeSpins: outcome.freeSpinsAwarded > 0,
        });
        if (activeFreeSpin) {
          setFreeSpinsBonusWin((prev) => Math.round((prev + outcome.totalWin) * 100) / 100);
        }
      }

      if (wallet.recordSpin) {
        await wallet.recordSpin({
          id: outcome.roundId,
          gameId: 'dragon-bass',
          timestamp: Date.now(),
          bet: wagerCost,
          totalWin: outcome.totalWin,
          maxMultiplier: outcome.maxMultiplier,
          winTier: outcome.winTier,
          triggeredFreeSpins: outcome.freeSpinsAwarded > 0,
        });
      }

      if (!mountedRef.current) return;

      // 4-Tier Win Celebration (IMPERIAL WIN / CELESTIAL MEGA / DRAGON OVERDRIVE)
      if (
        outcome.winTier === 'BIG' ||
        outcome.winTier === 'MEGA' ||
        outcome.winTier === 'EUPHORIA'
      ) {
        const tier = outcome.winTier;
        dragonAudio.playWinTierFanfare(tier);
        dragonAudio.playShockwaveBoom();
        showVoiceCallout(
          locale === 'th' ? 'เสียงพากย์มังกรจักรพรรดิ' : 'IMPERIAL DRAGON',
          tier === 'EUPHORIA'
            ? 'DRAGON OVERDRIVE GRAND WIN!'
            : tier === 'MEGA'
              ? 'CELESTIAL MEGA WIN!'
              : 'IMPERIAL GRAND WIN!',
          '#FFB830',
          '#00F0FF',
        );
        triggerHaptic(tier === 'EUPHORIA' ? 'euphoria' : tier === 'MEGA' ? 'mega' : 'big');
        triggerCabinetShake('lg');
        arenaCtrlRef.current?.triggerWinCelebration(tier);
        reelsCtrlRef.current?.triggerShockwave(0.5, 0.5, 1.0);
        backdropFwRef.current?.launchSalvo(
          tier === 'EUPHORIA' ? 'euphoria' : tier === 'MEGA' ? 'mega' : 'big',
        );

        await new Promise<void>((resolve) => {
          celebrationResolveRef.current = resolve;
          setCelebration({
            tier,
            amount: outcome.totalWin,
            maxMultiplier: outcome.maxMultiplier,
          });
        });
        if (!mountedRef.current) return;
      }

      // Dragon Temple Free Spins Trigger / Retrigger
      const updatedFsRemaining = nextFsCount + outcome.freeSpinsAwarded;
      if (outcome.freeSpinsAwarded > 0) {
        dragonAudio.playFreeSpinsTrigger();
        dragonAudio.setFreeSpinsMode(true);
        showVoiceCallout(
          locale === 'th' ? 'วิหารมังกร 140 BPM' : 'SACRED GONG · 140 BPM',
          'TEMPLE FREE SPINS!',
          '#FF2A55',
          '#FFB830',
        );
        triggerHaptic('mega');
        triggerCabinetShake('lg');

        arenaCtrlRef.current?.setStageMode('midnight');
        arenaCtrlRef.current?.setMood('freeSpins');
        arenaCtrlRef.current?.triggerDragonBreath(1.0);
        arenaCtrlRef.current?.triggerShockwave(1.0);
        reelsCtrlRef.current?.setFreeSpinsMode(true);
        backdropFwRef.current?.launchSalvo('freeSpins');

        setFreeSpinsRemaining(updatedFsRemaining);
        if (!activeFreeSpin) {
          setFreeSpinsBonusWin(0);
        }
        setStepToast({
          text: activeFreeSpin
            ? dict.dragon.retriggerToast
            : dict.dragon.freeSpinsTriggerToast,
          variant: 'freespins',
        });
        await sleep(turboRef.current ? 840 : 1420);
        if (!mountedRef.current) return;
        setStepToast(null);
      } else if (activeFreeSpin && updatedFsRemaining === 0) {
        dragonAudio.setFreeSpinsMode(false);
        arenaCtrlRef.current?.setStageMode('twilight');
        arenaCtrlRef.current?.setMood('idle');
        reelsCtrlRef.current?.setFreeSpinsMode(false);
      } else {
        arenaCtrlRef.current?.setMood(updatedFsRemaining > 0 ? 'freeSpins' : 'idle');
      }

      spinningRef.current = false;
      setIsSpinning(false);
    },
    [
      bet,
      dict.cabinet.insufficientFunds,
      dict.dragon,
      freeSpinsRemaining,
      locale,
      provider,
      queuedTrigger,
      rage,
      showVoiceCallout,
      triggerCabinetShake,
      vaultStore,
      wallet,
    ],
  );

  // Auto-advance Free Spins & Auto Spin rounds
  useEffect(() => {
    if (isSpinning || celebration || passDialogOpen || paytableOpen) return;

    if (freeSpinsRemaining > 0) {
      const timer = window.setTimeout(() => {
        void executeSpin();
      }, turbo ? 520 : 880);
      return () => window.clearTimeout(timer);
    }

    if (autoRemaining > 0) {
      const timer = window.setTimeout(() => {
        setAutoRemaining((prev) => Math.max(0, prev - 1));
        void executeSpin();
      }, turbo ? 460 : 760);
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [
    autoRemaining,
    celebration,
    executeSpin,
    freeSpinsRemaining,
    isSpinning,
    passDialogOpen,
    paytableOpen,
    turbo,
  ]);

  // Keyboard shortcuts: Shift+D toggles Director; Shift+F previews Stage-4 piles; Space spins
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        setDirectorOpen((prev) => !prev);
        return;
      }
      if (e.shiftKey && (e.key === 'F' || e.key === 'f')) {
        e.preventDefault();
        vaultStore.forceSetStage(bet, 'dragon', 14);
        vaultStore.forceSetStage(bet, 'phoenix', 11);
        const nextVaults = vaultStore.forceSetStage(bet, 'taiko', 17);
        setVaults(nextVaults);
        setRecentDeltas({ dragon: 1, phoenix: 1, taiko: 1 });
        setPulseNonce((n) => n + 1);
        return;
      }
      if (
        e.key === ' ' &&
        !paytableOpen &&
        !passDialogOpen &&
        !celebration &&
        document.activeElement?.tagName !== 'BUTTON' &&
        document.activeElement?.tagName !== 'INPUT'
      ) {
        e.preventDefault();
        if (spinningRef.current) {
          fastStopRef.current = true;
        } else {
          void executeSpin();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bet, celebration, executeSpin, passDialogOpen, paytableOpen, vaultStore]);

  const handleSpinOrStop = () => {
    if (autoRemaining > 0) {
      setAutoRemaining(0);
      fastStopRef.current = true;
      dragonAudio.playUiClick();
      return;
    }
    if (spinningRef.current) {
      fastStopRef.current = true;
      dragonAudio.playUiClick();
      return;
    }
    void executeSpin();
  };

  const handleCelebrationDone = useCallback(() => {
    setCelebration(null);
    const resolve = celebrationResolveRef.current;
    celebrationResolveRef.current = null;
    resolve?.();
  }, []);

  const handleLaunchDragonShow = useCallback(() => {
    void dragonAudio.unlock().then((ok) => {
      if (ok && !dragonAudio.getState().isPlaying) {
        dragonAudio.startMusic();
      }
    });
    setDirectorOpen(false);
    setBreathActive(true);
    setBreathFlashKey((k) => k + 1);
    dragonAudio.playDragonRoar();
    dragonAudio.playShockwaveBoom();
    dragonAudio.playWinTierFanfare('EUPHORIA');
    triggerHaptic('euphoria');
    triggerCabinetShake('lg');

    arenaCtrlRef.current?.triggerGrandDragonShow();
    reelsCtrlRef.current?.triggerShockwave(0.5, 0.5, 1.05);
    backdropFwRef.current?.launchSalvo('euphoria');

    window.setTimeout(() => {
      if (!mountedRef.current) return;
      backdropFwRef.current?.burstAt(0.22, 0.25, ['#FFB830', '#E63946', '#00F0FF'], 'willow');
      backdropFwRef.current?.burstAt(0.78, 0.25, ['#00F0FF', '#FFB830', '#E63946'], 'crown');
      backdropFwRef.current?.launchSalvo('euphoria');
    }, 680);

    if (showResetTimerRef.current !== null) window.clearTimeout(showResetTimerRef.current);
    showResetTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current || spinningRef.current) return;
      setBreathActive(false);
      arenaCtrlRef.current?.setMood(isFreeSpins ? 'freeSpins' : 'idle');
    }, 4600);
  }, [isFreeSpins, triggerCabinetShake]);

  const handleToggleMute = () => {
    void dragonAudio.unlock().then((ok) => {
      if (ok && !audioState.isPlaying && audioState.isMuted) {
        dragonAudio.startMusic();
      }
    });
    dragonAudio.setMuted(!audioState.isMuted);
  };

  const handleResetWallet = () => {
    dragonAudio.playUiClick();
    if (wallet.resetDemo) void wallet.resetDemo(10000);
  };

  const handleTopUpWallet = () => {
    dragonAudio.playUiClick();
    void wallet.topUpDemo(5000);
    setAlertMessage(null);
  };

  const passCost = getVipStagePassCost(bet);
  const canAffordPass = balance >= passCost;
  const clampedRage = Math.max(0, Math.min(100, Math.round(rage)));

  const templeTitleFull = locale === 'th' ? 'วิหารมังกรเบส' : dict.dragon.title;
  const templeTitleShort = locale === 'th' ? 'วิหารมังกรเบส' : dict.dragon.shortTitle;

  return (
    <div className="dragon-stage">
      {/* Unobstructed Studio Nocturnal Temple Backdrop + Live Sky Fireworks */}
      <img
        src="/assets/dragon-bass/dragon-backdrop.jpg"
        alt=""
        aria-hidden="true"
        className="dragon-backdrop-img"
        loading="eager"
      />
      <div className="dragon-fireworks-layer" aria-hidden="true">
        <FireworksCanvas
          ref={backdropFwRef}
          ambientMode
          ambientSkyBand={[0.06, 0.44]}
          intensity={1.1}
        />
      </div>

      {/* Desktop Floating Imperial Bronze-Lacquer Utility Plaques */}
      <div className="standalone-chrome-left">
        <button
          type="button"
          className="dragon-cue-btn"
          onClick={() => {
            dragonAudio.playUiClick();
            onExitToHub();
          }}
        >
          <DragonBackArrowIcon size={14} />
          <span>{dict.cueBar.backToHub}</span>
        </button>
      </div>

      <div className="standalone-chrome-right">
        <button
          type="button"
          className="dragon-cue-btn"
          onClick={handleToggleMute}
          aria-label={audioState.isMuted ? dict.audio.unmuteAll : dict.audio.muteAll}
        >
          {audioState.isMuted ? (
            <DragonSoundOffIcon size={14} />
          ) : (
            <DragonSoundOnIcon size={14} />
          )}
          <span className="tnum">{audioState.bpm.toFixed(0)} BPM</span>
        </button>

        {onLocaleChange && (
          <button
            type="button"
            className="dragon-cue-btn"
            onClick={() => {
              dragonAudio.playUiClick();
              onLocaleChange(locale === 'en' ? 'th' : 'en');
            }}
          >
            <DragonGlobeIcon size={14} />
            <span>{locale === 'en' ? 'EN / TH' : 'TH / EN'}</span>
          </button>
        )}

        {onOpenHistory && (
          <button
            type="button"
            className="dragon-cue-btn"
            onClick={() => {
              dragonAudio.playUiClick();
              onOpenHistory();
            }}
          >
            <DragonHistoryIcon size={14} />
            <span>{dict.cueBar.history}</span>
          </button>
        )}

        <button
          type="button"
          className={`dragon-cue-btn${directorOpen || queuedTrigger ? ' is-active' : ''}`}
          onClick={() => {
            dragonAudio.playUiClick();
            setDirectorOpen((prev) => !prev);
          }}
        >
          <DragonDirectorKeyIcon size={14} />
          <span>{dict.cueBar.director}</span>
        </button>
      </div>

      <main className="dragon-cabinet-slot">
        <div
          className={`dragon-shell${isFreeSpins ? ' is-freespins' : ''}${
            shakeClass ? ` ${shakeClass}` : ''
          }`}
        >
          {/* Carved Imperial Temple Pagoda Beam Header */}
          <div className="dragon-topbar">
            <div className="dragon-topbar-left">
              <button
                type="button"
                className="dragon-top-medallion mobile-only-ctrl"
                onClick={() => {
                  dragonAudio.playUiClick();
                  onExitToHub();
                }}
                aria-label={dict.cueBar.backToHub}
              >
                <DragonBackArrowIcon size={13} />
              </button>
            </div>

            <div className="dragon-brand">
              <span className="dragon-title-flourish" aria-hidden="true">
                ◆
              </span>
              <span className="dragon-title-full">{templeTitleFull}</span>
              <span className="dragon-title-short">{templeTitleShort}</span>
              <span className="dragon-title-flourish" aria-hidden="true">
                ◆
              </span>
            </div>

            <div className="dragon-topbar-actions">
              <button
                type="button"
                className="dragon-top-medallion mobile-only-ctrl"
                onClick={handleToggleMute}
                aria-label={audioState.isMuted ? dict.audio.unmuteAll : dict.audio.muteAll}
              >
                {audioState.isMuted ? (
                  <DragonSoundOffIcon size={13} />
                ) : (
                  <DragonSoundOnIcon size={13} />
                )}
              </button>
              {onLocaleChange && (
                <button
                  type="button"
                  className="dragon-top-medallion dragon-top-medallion--text mobile-only-ctrl"
                  onClick={() => {
                    dragonAudio.playUiClick();
                    onLocaleChange(locale === 'en' ? 'th' : 'en');
                  }}
                >
                  {locale.toUpperCase()}
                </button>
              )}
              {onOpenHistory && (
                <button
                  type="button"
                  className="dragon-top-medallion mobile-only-ctrl"
                  onClick={() => {
                    dragonAudio.playUiClick();
                    onOpenHistory();
                  }}
                  aria-label={dict.cueBar.history}
                >
                  <DragonHistoryIcon size={13} />
                </button>
              )}
              <button
                type="button"
                className={`dragon-top-medallion dragon-top-medallion--director mobile-only-ctrl${
                  queuedTrigger ? ' is-queued' : directorOpen ? ' is-gold' : ''
                }`}
                onClick={() => {
                  dragonAudio.playUiClick();
                  setDirectorOpen((prev) => !prev);
                }}
                aria-expanded={directorOpen}
              >
                <DragonDirectorKeyIcon size={12} />
                <span>{dict.cueBar.director}</span>
              </button>
            </div>
          </div>

          {/* Upper PixiJS v8 2.5D Breathing Dragon Arena + GLSL Shockwave */}
          <div className="dragon-arena">
            <div ref={arenaContainerRef} className="dragon-arena-canvas" />

            {isFreeSpins && (
              <div className="dragon-fs-banner" role="status">
                <span className="dragon-fs-title">{dict.dragon.templeFreeSpins}</span>
                <div className="dragon-fs-stats">
                  <span>
                    {dict.cabinet.spinsLeft}: <strong>{freeSpinsRemaining}</strong>
                  </span>
                  <span>
                    {dict.cabinet.bonusTotalWin}:{' '}
                    <strong>{formatCredits(freeSpinsBonusWin, locale)}</strong>
                  </span>
                </div>
              </div>
            )}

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

          {/* 3-Guardian Imperial Studio-Sprite Treasure Shrine */}
          <StudioVaultShrine
            themeVariant="dragon-temple"
            configs={DRAGON_GUARDIANS}
            vaults={vaults}
            recentDeltas={recentDeltas}
            pulseNonce={pulseNonce}
            eruptingIds={eruptingIds}
            locale={locale}
            themeAccent="#B4822F"
          />

          {/* Bespoke Imperial Temple Multiplier Lanterns & Dragon-Fire Spirit Furnace */}
          <DragonMultiplierBar
            activeMultiplier={dropMultiplier}
            multPopKey={multPopKey}
            isFreeSpins={isFreeSpins}
            rage={clampedRage}
            breathActive={breathActive}
            dropLabel={dict.cabinet.dropMultiplier}
            rageLabel={dict.dragon.dragonRage}
            breathReadyLabel={dict.dragon.dragonBreathReady}
          />

          {/* Lower 100% PixiJS v8 GPU 5x3 Reel Matrix */}
          <div className="dragon-reel-stage">
            <div
              className={`dragon-reel-frame${isFreeSpins ? ' is-freespins' : ''}`}
              role="region"
              aria-label="PixiJS v8 5 by 3 Dragon Bass reel board"
            >
              <div ref={reelsContainerRef} className="dragon-reels-canvas" />

              {/* 4 Mirrored Sculpted Gold Filigree Reel Corner Ornaments */}
              <img
                src={UI_CORNER_GOLD_SRC}
                alt=""
                aria-hidden="true"
                loading="eager"
                decoding="sync"
                className="dragon-reel-corner dragon-reel-corner--tl"
              />
              <img
                src={UI_CORNER_GOLD_SRC}
                alt=""
                aria-hidden="true"
                loading="eager"
                decoding="sync"
                className="dragon-reel-corner dragon-reel-corner--tr"
              />
              <img
                src={UI_CORNER_GOLD_SRC}
                alt=""
                aria-hidden="true"
                loading="eager"
                decoding="sync"
                className="dragon-reel-corner dragon-reel-corner--bl"
              />
              <img
                src={UI_CORNER_GOLD_SRC}
                alt=""
                aria-hidden="true"
                loading="eager"
                decoding="sync"
                className="dragon-reel-corner dragon-reel-corner--br"
              />

              {anticipationKind && (
                <div
                  className={`pulse-tease-banner pulse-tease-banner--${anticipationKind}`}
                  role="status"
                >
                  <span className="pulse-tease-dot" aria-hidden="true" />
                  <span>{getAnticipationLabel(anticipationKind, locale)}</span>
                </div>
              )}

              {stepToast && (
                <div
                  className={`cascade-toast${
                    stepToast.variant !== 'win' ? ' cascade-toast--encore' : ''
                  }`}
                  role="status"
                  aria-live="polite"
                >
                  {stepToast.text}
                </div>
              )}
            </div>
          </div>

          {/* Single-Thumb Imperial Control Deck */}
          <DragonControlDeck
            balance={balance}
            bet={bet}
            betIndex={betIndex}
            winDisplay={winDisplay}
            isSpinning={isSpinning}
            isFreeSpins={isFreeSpins}
            freeSpinsRemaining={freeSpinsRemaining}
            turbo={turbo}
            autoRemaining={autoRemaining}
            locale={locale}
            onBetDecrease={() => {
              dragonAudio.playUiClick();
              setBetIndex((i) => Math.max(0, i - 1));
            }}
            onBetIncrease={() => {
              dragonAudio.playUiClick();
              setBetIndex((i) => Math.min(BET_LEVELS.length - 1, i + 1));
            }}
            onSpinOrStop={handleSpinOrStop}
            onToggleTurbo={() => {
              dragonAudio.playUiClick();
              setTurbo((t) => !t);
            }}
            onSelectAuto={(rounds) => {
              dragonAudio.playUiClick();
              setAutoRemaining(rounds);
            }}
            onCancelAuto={() => {
              dragonAudio.playUiClick();
              setAutoRemaining(0);
            }}
            onRequestDragonPass={() => {
              dragonAudio.playUiClick();
              setPassDialogOpen(true);
            }}
            onOpenPaytable={() => {
              dragonAudio.playUiClick();
              setPaytableOpen(true);
            }}
          />

          {breathFlashKey > 0 && breathActive && (
            <div key={breathFlashKey} className="dragon-breath-flash" aria-hidden="true" />
          )}

          {alertMessage && (
            <div className="cabinet-alert" role="alert">
              <span>{alertMessage}</span>
              <button type="button" className="cue-topup-btn" onClick={handleTopUpWallet}>
                <DragonCoinPlusIcon size={11} />
                <span>+5,000</span>
              </button>
            </div>
          )}

          {celebration && (
            <DragonWinOverlay
              tier={celebration.tier}
              amount={celebration.amount}
              maxMultiplier={celebration.maxMultiplier}
              locale={locale}
              onComplete={handleCelebrationDone}
            />
          )}

          <DragonDirectorPanel
            open={directorOpen}
            queuedTrigger={queuedTrigger}
            locale={locale}
            onQueueTrigger={(t) => {
              dragonAudio.playUiClick();
              setQueuedTrigger(t);
            }}
            onLaunchDragonShow={handleLaunchDragonShow}
            onResetWallet={handleResetWallet}
            onTopUpWallet={handleTopUpWallet}
            onClose={() => setDirectorOpen(false)}
          />

          <DragonPaytableModal
            open={paytableOpen}
            bet={bet}
            locale={locale}
            onClose={() => setPaytableOpen(false)}
          />

          {/* Native Dragon Pass (75x) Confirmation Modal */}
          <dialog
            ref={passDialogRef}
            className="pulse-dialog"
            style={{ width: 'min(92vw, 440px)' }}
            aria-labelledby={passTitleId}
            {...({ closedby: 'any' } as Record<string, string>)}
          >
            <div className="dialog-head">
              <h1 id={passTitleId} className="dialog-title">
                {dict.dragon.dragonPassTitle}
              </h1>
              <button
                type="button"
                className="dialog-close"
                onClick={() => setPassDialogOpen(false)}
                aria-label={dict.cabinet.cancel}
                autoFocus
              >
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="dialog-body">
              <p className="spec-lead">{dict.dragon.dragonPassDesc}</p>
              <div className="spec-kv-grid">
                <div className="spec-kv">
                  <span>{dict.dragon.dragonPassCost}</span>
                  <strong style={{ color: 'var(--gold)' }}>
                    {formatCredits(passCost, locale)}
                  </strong>
                </div>
                <div className="spec-kv">
                  <span>{dict.cabinet.balance}</span>
                  <strong>{formatCredits(balance, locale)}</strong>
                </div>
              </div>
              {!canAffordPass && (
                <p className="notice-box">{dict.cabinet.insufficientFunds}</p>
              )}
            </div>
            <div className="dialog-foot">
              <button
                type="button"
                className="btn-truss"
                onClick={() => setPassDialogOpen(false)}
              >
                {dict.cabinet.cancel}
              </button>
              <button
                type="button"
                className="btn-gold"
                disabled={!canAffordPass}
                onClick={() => {
                  setPassDialogOpen(false);
                  void executeSpin({ buyFeature: true });
                }}
              >
                <DragonFlameSealIcon size={16} />
                <span>
                  {dict.dragon.dragonPassConfirm} ({VIP_STAGE_PASS_MULTIPLIER}x)
                </span>
              </button>
            </div>
          </dialog>
        </div>

        {/* 4 Mirrored 24K Antique Gold Dragon Corner Filigree Ornaments */}
        <img
          src={UI_CORNER_GOLD_SRC}
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="sync"
          className="dragon-corner-ornament dragon-corner-ornament--tl"
        />
        <img
          src={UI_CORNER_GOLD_SRC}
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="sync"
          className="dragon-corner-ornament dragon-corner-ornament--tr"
        />
        <img
          src={UI_CORNER_GOLD_SRC}
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="sync"
          className="dragon-corner-ornament dragon-corner-ornament--bl"
        />
        <img
          src={UI_CORNER_GOLD_SRC}
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="sync"
          className="dragon-corner-ornament dragon-corner-ornament--br"
        />
      </main>
    </div>
  );
}
