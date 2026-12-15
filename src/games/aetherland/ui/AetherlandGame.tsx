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
import { formatCredits, getDictionary } from '../../../core/i18n';
import { TreasurePileDock } from '../../../core/visual/TreasurePileDock';
import { InsufficientFundsError } from '../../../core/wallet';
import { useModalDialog } from '../../../hub/useModalDialog';
import { edmAudio, type AudioEngineState } from '../audio';
import {
  BET_LEVELS,
  DEFAULT_BET,
  DemoOutcomeProvider,
  getVipStagePassCost,
  VIP_STAGE_PASS_MULTIPLIER,
} from '../math';
import { Stage3DController } from '../three';
import type {
  GridMatrix,
  OutcomeProvider,
  PaylineWin,
  SalesTriggerType,
  SpinOutcome,
  WinTier,
} from '../types';
import {
  ArrowLeftIcon,
  CloseIcon,
  CrownIcon,
  FireworksCanvas,
  GlobeIcon,
  HistoryIcon,
  MuteIcon,
  PlayIcon,
  PlusIcon,
  SlidersIcon,
  VolumeIcon,
  triggerHaptic,
  type FireworksCanvasHandle,
  type FireworksTier,
  type ReelVfxHandle,
} from '../vfx';
import { ControlDeck } from './ControlDeck';
import { DropMultiplierLadder, HypeMeterBar } from './HypeMeterBar';
import { PaytableModal } from './PaytableModal';
import { ReelMatrix } from './ReelMatrix';
import { SalesDirectorPanel } from './SalesDirectorPanel';
import { WinCelebrationOverlay } from './WinCelebrationOverlay';

const INITIAL_SHOWCASE_GRID: GridMatrix = [
  ['OWL', 'CROWN', 'A'],
  ['PRISM', 'WILD', 'SYNTH'],
  ['SCATTER', 'CROWN', 'K'],
  ['SYNTH', 'OWL', 'Q'],
  ['A', 'PRISM', 'J'],
];

const AETHERLAND_GUARDIANS: readonly SharedGuardianConfig[] = [
  {
    id: 'dj_aether',
    nameEn: 'DJ AETHER',
    nameTh: 'ดีเจ อีเธอร์',
    roleEn: 'Vinyl Vault',
    roleTh: 'คลังแผ่นเสียงทอง',
    color: '#FFB830',
    brightColor: '#FFE89A',
    accentBg: '#271A0A',
    shapeGlyph: '⬡',
    tokenKind: 'vinyl',
    target: 15,
    bonusMultiplier: 18,
  },
  {
    id: 'lyra',
    nameEn: 'LYRA',
    nameTh: 'ไลร่า',
    roleEn: 'Prism Wings',
    roleTh: 'ปีกผีเสื้อนีออน',
    color: '#00F0FF',
    brightColor: '#B6FBFF',
    accentBg: '#092233',
    shapeGlyph: '✿',
    tokenKind: 'butterfly',
    target: 12,
    bonusMultiplier: 15,
  },
  {
    id: 'bass_bot',
    nameEn: 'BASS-BOT',
    nameTh: 'เบสบอท',
    roleEn: 'Sub-Bass Core',
    roleTh: 'แกนเบสพลังสูง',
    color: '#FF2A7A',
    brightColor: '#FF9BC4',
    accentBg: '#2A0B1E',
    shapeGlyph: '◆',
    tokenKind: 'subcore',
    target: 18,
    bonusMultiplier: 24,
  },
];

function extractAetherlandVaultHits(outcome: SpinOutcome): Record<string, number> {
  let crownOwl = 0;
  let wildPrism = 0;
  let scatterSynth = 0;

  for (const col of outcome.initialGrid) {
    for (const sym of col) {
      if (sym === 'CROWN' || sym === 'OWL') crownOwl += 1;
      else if (sym === 'WILD' || sym === 'PRISM') wildPrism += 1;
      else if (sym === 'SCATTER' || sym === 'SYNTH') scatterSynth += 1;
    }
  }

  const winCascades = outcome.cascades.filter((step) => step.wins.length > 0).length;
  const djHits = Math.min(3, (crownOwl > 0 ? Math.min(2, crownOwl) : 0) + (winCascades >= 1 ? 1 : 0));
  const lyraHits = Math.min(
    3,
    (wildPrism > 0 ? Math.min(2, wildPrism) : 0) + (outcome.encoreTriggered ? 2 : 0),
  );
  const bassHits = Math.min(
    3,
    (scatterSynth > 0 ? Math.min(2, scatterSynth) : 0) + (winCascades >= 2 ? 1 : 0),
  );

  return {
    dj_aether: djHits,
    lyra: lyraHits,
    bass_bot: bassHits,
  };
}

const EMPTY_SET = new Set<string>();
const IDLE_COLS: readonly boolean[] = [false, false, false, false, false];
const ALL_SPINNING: readonly boolean[] = [true, true, true, true, true];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export interface AetherlandGameExtraProps extends GameModuleProps {
  outcomeProvider?: OutcomeProvider;
}

export function AetherlandGame({
  wallet,
  locale,
  mode,
  onExitToHub,
  onLaunchStandalone,
  onLocaleChange,
  onOpenHistory,
  outcomeProvider: injectedProvider,
}: AetherlandGameExtraProps) {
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
    () => new PerBetGuardianVaultStore('aetherland', AETHERLAND_GUARDIANS),
    [],
  );
  const [vaults, setVaults] = useState<Record<string, SharedVaultSnapshot>>(() =>
    vaultStore.getVaults(bet),
  );
  const [recentVaultDeltas, setRecentVaultDeltas] = useState<Record<string, number>>({});
  const [vaultPulseNonce, setVaultPulseNonce] = useState(0);
  const [eruptingVaultIds, setEruptingVaultIds] = useState<string[]>([]);
  const eruptTimerRef = useRef<number | null>(null);

  const [grid, setGrid] = useState<GridMatrix>(INITIAL_SHOWCASE_GRID);
  const [spinningCols, setSpinningCols] = useState<readonly boolean[]>(IDLE_COLS);
  const [landingCols, setLandingCols] = useState<readonly boolean[]>(IDLE_COLS);
  const [anticipationCol, setAnticipationCol] = useState<number | null>(null);
  const [anticipationKind, setAnticipationKind] = useState<AnticipationKind | null>(null);
  const [activeWins, setActiveWins] = useState<PaylineWin[]>([]);
  const [winningPositions, setWinningPositions] = useState<ReadonlySet<string>>(EMPTY_SET);
  const [clearingPositions, setClearingPositions] = useState<ReadonlySet<string>>(EMPTY_SET);
  const [droppingPositions, setDroppingPositions] = useState<ReadonlySet<string>>(EMPTY_SET);
  const [encorePositions, setEncorePositions] = useState<ReadonlySet<string>>(EMPTY_SET);
  const [stepToast, setStepToast] = useState<{
    text: string;
    variant: 'win' | 'encore' | 'freespins';
  } | null>(null);

  const [isSpinning, setIsSpinning] = useState(false);
  const [winDisplay, setWinDisplay] = useState(0);
  const [dropMultiplier, setDropMultiplier] = useState(1);
  const [multPopKey, setMultPopKey] = useState(0);
  const [hype, setHype] = useState(25);
  const [encoreActive, setEncoreActive] = useState(false);

  const [freeSpinsRemaining, setFreeSpinsRemaining] = useState(0);
  const [freeSpinsBonusWin, setFreeSpinsBonusWin] = useState(0);
  const isFreeSpins = freeSpinsRemaining > 0;

  const [turbo, setTurbo] = useState(false);
  const [autoRemaining, setAutoRemaining] = useState(0);
  const [shakeClass, setShakeClass] = useState<'' | 'cabinet-shake-sm' | 'cabinet-shake-md' | 'cabinet-shake-lg'>('');

  const [celebration, setCelebration] = useState<{
    tier: Exclude<WinTier, 'NONE' | 'COMBO'>;
    amount: number;
    maxMultiplier: number;
  } | null>(null);

  const [paytableOpen, setPaytableOpen] = useState(false);
  const [directorOpen, setDirectorOpen] = useState(false);
  const [vipDialogOpen, setVipDialogOpen] = useState(false);
  const [queuedTrigger, setQueuedTrigger] = useState<SalesTriggerType | null>(null);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<AudioEngineState>(() => edmAudio.getState());
  const [encoreFlashKey, setEncoreFlashKey] = useState(0);
  const [voiceCallout, setVoiceCallout] = useState<{
    key: number;
    eyebrow: string;
    headline: string;
    accent: string;
    secondary: string;
  } | null>(null);
  const voTimerRef = useRef<number | null>(null);

  const showVoiceCallout = useCallback(
    (eyebrow: string, headline: string, accent = '#FFB830', secondary = '#00F0FF') => {
      if (voTimerRef.current !== null) window.clearTimeout(voTimerRef.current);
      setVoiceCallout({ key: Date.now(), eyebrow, headline, accent, secondary });
      voTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setVoiceCallout(null);
      }, 2400);
    },
    [],
  );

  const cabinetArenaRef = useRef<HTMLDivElement | null>(null);
  const backdropArenaRef = useRef<HTMLDivElement | null>(null);
  const cabinetStageRef = useRef<Stage3DController | null>(null);
  const backdropStageRef = useRef<Stage3DController | null>(null);
  const arenaFwRef = useRef<FireworksCanvasHandle | null>(null);
  const backdropFwRef = useRef<FireworksCanvasHandle | null>(null);
  const reelVfxRef = useRef<ReelVfxHandle | null>(null);
  const showResetTimerRef = useRef<number | null>(null);

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const fastStopRef = useRef(false);
  const turboRef = useRef(turbo);
  turboRef.current = turbo;
  const celebrationResolveRef = useRef<(() => void) | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  const vipTitleId = useId();
  const vipDialogRef = useModalDialog(vipDialogOpen, () => setVipDialogOpen(false));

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
  useEffect(() => edmAudio.subscribeState(setAudioState), []);

  // Sync per-bet performer treasure vaults whenever bet level changes
  useEffect(() => {
    setVaults(vaultStore.getVaults(bet));
    setRecentVaultDeltas({});
    setEruptingVaultIds([]);
  }, [bet, vaultStore]);

  // Mount Three.js 3D Stages (cabinet + desktop standalone backdrop)
  useEffect(() => {
    mountedRef.current = true;
    const cabinetEl = cabinetArenaRef.current;
    let cabinetStage: Stage3DController | null = null;
    let backdropStage: Stage3DController | null = null;

    if (cabinetEl) {
      cabinetStage = new Stage3DController(cabinetEl, {
        variant: 'cabinet',
        initialMode: 'twilight',
        initialMood: 'idle',
        maxPixelRatio: 2,
      });
      cabinetStageRef.current = cabinetStage;
    }

    const isWideDesktop =
      mode === 'standalone' &&
      typeof window !== 'undefined' &&
      window.innerWidth > 680;

    if (isWideDesktop && backdropArenaRef.current) {
      backdropStage = new Stage3DController(backdropArenaRef.current, {
        variant: 'backdrop',
        initialMode: 'twilight',
        initialMood: 'idle',
        maxPixelRatio: 1.75,
      });
      backdropStageRef.current = backdropStage;
    }

    const unsubBeat = edmAudio.onBeat((tick) => {
      cabinetStage?.onBeat(tick);
      backdropStage?.onBeat(tick);
    });

    return () => {
      mountedRef.current = false;
      unsubBeat();
      cabinetStage?.dispose();
      backdropStage?.dispose();
      cabinetStageRef.current = null;
      backdropStageRef.current = null;
      edmAudio.stopAnticipationRiser();
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
      if (showResetTimerRef.current !== null) {
        window.clearTimeout(showResetTimerRef.current);
      }
      if (voTimerRef.current !== null) {
        window.clearTimeout(voTimerRef.current);
      }
      if (eruptTimerRef.current !== null) {
        window.clearTimeout(eruptTimerRef.current);
      }
    };
  }, [mode]);

  const triggerCabinetShake = useCallback((size: 'sm' | 'md' | 'lg') => {
    setShakeClass('');
    window.requestAnimationFrame(() => {
      if (!mountedRef.current) return;
      setShakeClass(`cabinet-shake-${size}`);
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
      shakeTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setShakeClass('');
      }, 540);
    });
  }, []);

  const broadcast3D = useCallback((fn: (stage: Stage3DController) => void) => {
    if (cabinetStageRef.current) fn(cabinetStageRef.current);
    if (backdropStageRef.current) fn(backdropStageRef.current);
  }, []);

  const broadcastFireworks = useCallback((tier: FireworksTier) => {
    arenaFwRef.current?.launchSalvo(tier);
    backdropFwRef.current?.launchSalvo(tier);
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

      // Unlock Web Audio cleanly on user gesture
      void edmAudio.unlock().then((ok) => {
        if (ok && !edmAudio.getState().isPlaying) {
          edmAudio.startMusic();
        }
      });

      setAlertMessage(null);

      // Debit Virtual Wallet via async WalletProvider boundary
      if (wagerCost > 0) {
        try {
          await wallet.debit(wagerCost, {
            gameId: 'aetherland',
            bet: wagerCost,
            reason: buyFeature ? 'vip-stage-pass' : 'spin',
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
      setActiveWins([]);
      setWinningPositions(EMPTY_SET);
      setClearingPositions(EMPTY_SET);
      setDroppingPositions(EMPTY_SET);
      setEncorePositions(EMPTY_SET);
      setEncoreActive(false);
      setStepToast(null);
      setAnticipationCol(null);
      setAnticipationKind(null);
      setDropMultiplier(activeFreeSpin ? 2 : 1);

      // Consume queued Sales Director trigger (one-shot)
      const forceTrigger = !buyFeature ? queuedTrigger ?? undefined : undefined;
      if (forceTrigger) {
        setQueuedTrigger(null);
      }

      const nextFsCount = activeFreeSpin ? Math.max(0, freeSpinsRemaining - 1) : freeSpinsRemaining;
      if (activeFreeSpin) {
        setFreeSpinsRemaining(nextFsCount);
      }

      edmAudio.playSpinStart();
      triggerHaptic('tap');
      reelVfxRef.current?.clear();
      reelVfxRef.current?.setAnticipationCols([]);
      broadcast3D((s) => s.setMood('anticipation'));
      setSpinningCols(ALL_SPINNING);
      setLandingCols(IDLE_COLS);

      let outcome;
      try {
        outcome = await provider.resolveSpin({
          bet,
          isFreeSpin: activeFreeSpin,
          currentHype: hype,
          buyFeature,
          forceTrigger,
        });
      } catch {
        spinningRef.current = false;
        setIsSpinning(false);
        setSpinningCols(IDLE_COLS);
        return;
      }

      if (!mountedRef.current) return;

      // Staggered left-to-right column landing with 2-Scatter anticipation riser
      const baseSpinWait = turboRef.current ? 150 : 280;
      await sleep(fastStopRef.current ? 70 : baseSpinWait);
      if (!mountedRef.current) return;

      const workingGrid: GridMatrix = grid.map((col) => [...col]);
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
          setAnticipationCol(col);
          setAnticipationKind(kind);
          reelVfxRef.current?.setAnticipationCols([col]);
          broadcast3D((s) => s.setMood('anticipation'));
          if (!riserStarted) {
            riserStarted = true;
            edmAudio.playAnticipationRiser(teaseMs / 1000 + 0.25);
          }
          triggerHaptic('combo');
          await cancellableSleep(teaseMs, abortCheck);
        } else if (col > 0) {
          const stepDelay = fastStopRef.current ? 32 : turboRef.current ? 70 : 125;
          await sleep(stepDelay);
        }

        if (!mountedRef.current) return;

        workingGrid[col] = [...outcome.initialGrid[col]];
        setGrid(workingGrid.map((c) => [...c]));

        const colHasScatter = outcome.initialGrid[col].includes('SCATTER');
        if (colHasScatter) landedScatters += 1;
        if (isTeasing && (colHasScatter || bigWinTease)) {
          triggerCabinetShake('sm');
        }

        setSpinningCols((prev) => prev.map((v, idx) => (idx <= col ? false : v)));
        setLandingCols([0, 1, 2, 3, 4].map((idx) => idx === col));

        reelVfxRef.current?.triggerReelStopImpact(col, colHasScatter);
        edmAudio.playReelStop(col, colHasScatter);
        triggerHaptic('reelStop');
      }

      setAnticipationCol(null);
      setAnticipationKind(null);
      reelVfxRef.current?.setAnticipationCols([]);
      if (riserStarted) {
        edmAudio.stopAnticipationRiser();
      }
      await sleep(turboRef.current ? 90 : 150);
      if (!mountedRef.current) return;
      setLandingCols(IDLE_COLS);

      // Cascading Tumble & Encore Laser Strike Choreography
      let runningWin = 0;
      let runningHype = outcome.hypeBefore;

      for (let idx = 0; idx < outcome.cascades.length; idx++) {
        if (!mountedRef.current) return;
        const step = outcome.cascades[idx];

        // Encore Laser Strike Wild Transformation Step
        if (step.encoreWildPositions && step.encoreWildPositions.length > 0) {
          setEncoreActive(true);
          setEncoreFlashKey((k) => k + 1);
          setHype(100);
          setStepToast({ text: dict.cabinet.encoreReady, variant: 'encore' });
          reelVfxRef.current?.triggerEncoreStrike(step.encoreWildPositions);
          edmAudio.playEncoreLaserStrike();
          showVoiceCallout(
            locale === 'th' ? 'เสียงพากย์ MC เวทีหลัก' : 'MAIN STAGE MC',
            locale === 'th' ? 'ENCORE LASER STRIKE!' : 'ENCORE LASER STRIKE!',
            '#00F0FF',
            '#FFB830',
          );
          edmAudio.playPyroFlameJet();
          triggerHaptic('big');
          triggerCabinetShake('md');
          broadcast3D((s) => {
            s.setHypeLevel(1);
            s.triggerEncoreStrike();
            s.triggerFlameJets(1.0);
            s.triggerFireworkSalvo(4);
            s.triggerShake(0.7);
          });
          broadcastFireworks('combo');

          await sleep(turboRef.current ? 300 : 540);
          if (!mountedRef.current) return;

          const encoreSet = new Set(
            step.encoreWildPositions.map((p) => `${p.col}:${p.row}`),
          );
          setGrid(step.gridAfter.map((c) => [...c]));
          setEncorePositions(encoreSet);
          runningHype = 0;
          setHype(0);
          broadcast3D((s) => s.setHypeLevel(0));

          await sleep(turboRef.current ? 380 : 680);
          if (!mountedRef.current) return;
          setEncorePositions(EMPTY_SET);
          setEncoreActive(false);
          setStepToast(null);
          continue;
        }

        // Standard Cascading Tumble Win Step
        if (step.wins.length > 0) {
          const winPosSet = new Set<string>(
            step.clearedPositions.map((p) => `${p.col}:${p.row}`),
          );

          setDropMultiplier(step.multiplier);
          setMultPopKey((k) => k + 1);
          setWinningPositions(winPosSet);
          setActiveWins(step.wins);

          runningWin = Math.round((runningWin + step.stepWin) * 100) / 100;
          setWinDisplay(runningWin);
          setStepToast({
            text: `+${formatCredits(step.stepWin, locale)} (x${step.multiplier})`,
            variant: 'win',
          });

          edmAudio.playCascadeWin(step.stepIndex);
          edmAudio.playEnergyOrbCharge();
          triggerHaptic('combo');
          triggerCabinetShake(step.stepIndex >= 2 ? 'md' : 'sm');

          runningHype = Math.min(100, runningHype + 25);
          setHype(runningHype);

          reelVfxRef.current?.triggerWinShatter(step.clearedPositions, step.stepIndex);
          broadcast3D((s) => {
            s.setMood('combo');
            s.setHypeLevel(runningHype / 100);
            s.triggerFlameJets(Math.min(1, 0.65 + step.stepIndex * 0.14));
            s.triggerFireworkSalvo(2 + Math.min(4, step.stepIndex));
            s.triggerShake(Math.min(0.65, 0.25 + step.stepIndex * 0.12));
          });
          broadcastFireworks('combo');

          await sleep(turboRef.current ? 460 : 880);
          if (!mountedRef.current) return;

          // Shatter winning symbols
          setActiveWins([]);
          setWinningPositions(EMPTY_SET);
          setClearingPositions(winPosSet);
          await sleep(turboRef.current ? 160 : 250);
          if (!mountedRef.current) return;

          // Drop new symbols from top
          setClearingPositions(EMPTY_SET);
          setGrid(step.gridAfter.map((c) => [...c]));
          setDroppingPositions(winPosSet);
          await sleep(turboRef.current ? 180 : 280);
          if (!mountedRef.current) return;
          setDroppingPositions(EMPTY_SET);
        }
      }

      if (!mountedRef.current) return;

      setGrid(outcome.finalGrid.map((c) => [...c]));
      setHype(outcome.hypeAfter);
      setStepToast(null);
      broadcast3D((s) => s.setHypeLevel(outcome.hypeAfter / 100));

      // Commit honest per-bet 3-performer growing treasure vault progress
      const vaultCommit = vaultStore.commitRound(
        bet,
        extractAetherlandVaultHits(outcome),
        outcome.roundId,
      );
      const deltaMap: Record<string, number> = {};
      for (const delta of vaultCommit.deltas) {
        if (delta.points > 0) deltaMap[delta.id] = delta.points;
      }
      setVaults(vaultCommit.vaultsAfter);
      setRecentVaultDeltas(deltaMap);
      setVaultPulseNonce((n) => n + 1);

      let vaultBonusWin = 0;
      if (vaultCommit.triggeredIds.length > 0) {
        setEruptingVaultIds([...vaultCommit.triggeredIds]);
        if (eruptTimerRef.current !== null) window.clearTimeout(eruptTimerRef.current);
        eruptTimerRef.current = window.setTimeout(() => {
          if (mountedRef.current) setEruptingVaultIds([]);
        }, 1850);

        vaultBonusWin = vaultCommit.bonusWin;
        if (vaultBonusWin > 0) {
          await wallet.credit(vaultBonusWin, {
            gameId: 'aetherland',
            roundId: `${outcome.roundId}:vault`,
            totalWin: vaultBonusWin,
            reason: 'guardian-vault-bonus',
          });
          if (activeFreeSpin) {
            setFreeSpinsBonusWin((prev) => Math.round((prev + vaultBonusWin) * 100) / 100);
          }
        }

        const names = vaultCommit.triggeredIds
          .map((id) => {
            const cfg = AETHERLAND_GUARDIANS.find((g) => g.id === id);
            return cfg ? (locale === 'th' ? cfg.nameTh : cfg.nameEn) : id;
          })
          .join(' + ');
        edmAudio.playWinTierFanfare('BIG');
        broadcastFireworks('mega');
        triggerHaptic('big');
        triggerCabinetShake('md');
        showVoiceCallout(
          locale === 'th'
            ? `คลังสมบัติแตก! (${vaultCommit.synergyTier})`
            : `STAGE VAULT ERUPTION · ${vaultCommit.synergyTier}`,
          `${names} +${formatCredits(vaultBonusWin, locale)}`,
          '#FFB830',
          '#00F0FF',
        );
      }

      // Settle winnings & record spin in Virtual Wallet
      const combinedWin = Math.round((outcome.totalWin + vaultBonusWin) * 100) / 100;
      if (outcome.totalWin > 0) {
        setWinDisplay(combinedWin);
        await wallet.credit(outcome.totalWin, {
          gameId: 'aetherland',
          roundId: outcome.roundId,
          totalWin: outcome.totalWin,
          maxMultiplier: outcome.maxMultiplier,
          winTier: outcome.winTier,
          triggeredFreeSpins: outcome.freeSpinsAwarded > 0,
        });
        if (activeFreeSpin) {
          setFreeSpinsBonusWin((prev) => Math.round((prev + outcome.totalWin) * 100) / 100);
        }
      } else if (vaultBonusWin > 0) {
        setWinDisplay(vaultBonusWin);
      }

      if (wallet.recordSpin) {
        await wallet.recordSpin({
          id: outcome.roundId,
          gameId: 'aetherland',
          timestamp: Date.now(),
          bet: wagerCost,
          totalWin: outcome.totalWin,
          maxMultiplier: outcome.maxMultiplier,
          winTier: outcome.winTier,
          triggeredFreeSpins: outcome.freeSpinsAwarded > 0,
        });
      }

      if (!mountedRef.current) return;

      // 4-Tier Win Celebration (BIG / MEGA / EUPHORIA)
      if (
        outcome.winTier === 'BIG' ||
        outcome.winTier === 'MEGA' ||
        outcome.winTier === 'EUPHORIA'
      ) {
        const tier = outcome.winTier;
        edmAudio.playWinTierFanfare(tier);
        reelVfxRef.current?.triggerFestivalDropBurst(tier === 'EUPHORIA' ? 1.35 : 1.05);
        showVoiceCallout(
          locale === 'th' ? 'เสียงพากย์ MC เวทีหลัก' : 'MAIN STAGE MC',
          tier === 'EUPHORIA'
            ? 'EUPHORIA MAIN STAGE DROP!'
            : tier === 'MEGA'
              ? 'MEGA FESTIVAL DROP!'
              : 'MAIN STAGE DROP!',
          '#FFB830',
          '#FF2A7A',
        );
        edmAudio.playPyroFlameJet();
        edmAudio.playFireworkBurst(tier === 'EUPHORIA' ? 'grand' : 'large');
        triggerHaptic(tier === 'EUPHORIA' ? 'euphoria' : tier === 'MEGA' ? 'mega' : 'big');
        triggerCabinetShake('lg');
        broadcast3D((s) => s.triggerWinCelebration(tier));
        broadcastFireworks(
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

      // Free Spins Trigger / Retrigger
      const updatedFsRemaining = nextFsCount + outcome.freeSpinsAwarded;
      if (outcome.freeSpinsAwarded > 0) {
        edmAudio.playFreeSpinsTrigger();
        reelVfxRef.current?.triggerFestivalDropBurst(1.25);
        showVoiceCallout(
          locale === 'th' ? 'โหมดมิดไนท์ 138 BPM' : 'MIDNIGHT MODE · 138 BPM',
          'FESTIVAL DROP FREE SPINS!',
          '#FF2A7A',
          '#00F0FF',
        );
        edmAudio.playPyroFlameJet();
        edmAudio.playFireworkBurst('grand');
        edmAudio.setFreeSpinsMode(true);
        triggerHaptic('mega');
        triggerCabinetShake('lg');
        broadcast3D((s) => {
          s.setStageMode('midnight');
          s.setMood('freeSpins');
          s.triggerFireworkSalvo(14);
          s.triggerFlameJets(1.0);
          s.triggerConfetti(140);
        });
        broadcastFireworks('freeSpins');
        setFreeSpinsRemaining(updatedFsRemaining);
        if (!activeFreeSpin) {
          setFreeSpinsBonusWin(0);
        }
        setStepToast({
          text: activeFreeSpin
            ? dict.cabinet.retriggerToast
            : dict.cabinet.freeSpinsTriggerToast,
          variant: 'freespins',
        });
        await sleep(turboRef.current ? 850 : 1450);
        if (!mountedRef.current) return;
        setStepToast(null);
      } else if (activeFreeSpin && updatedFsRemaining === 0) {
        // Exit Festival Drop Free Spins back to 128 BPM Twilight Base Game
        edmAudio.setFreeSpinsMode(false);
        broadcast3D((s) => {
          s.setStageMode('twilight');
          s.setMood('idle');
        });
      } else {
        broadcast3D((s) => s.setMood(updatedFsRemaining > 0 ? 'freeSpins' : 'idle'));
      }

      spinningRef.current = false;
      setIsSpinning(false);
    },
    [
      bet,
      broadcast3D,
      broadcastFireworks,
      dict.cabinet,
      freeSpinsRemaining,
      grid,
      hype,
      locale,
      provider,
      queuedTrigger,
      showVoiceCallout,
      triggerCabinetShake,
      vaultStore,
      wallet,
    ],
  );

  // Auto-advance Free Spins & Auto Spin rounds
  useEffect(() => {
    if (isSpinning || celebration || vipDialogOpen || paytableOpen) return;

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
    paytableOpen,
    turbo,
    vipDialogOpen,
  ]);

  // Keyboard shortcuts: Shift+D toggles Sales Director Panel; Shift+F previews Stage-4 overflowing mounds; Space spins
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        setDirectorOpen((prev) => !prev);
        return;
      }
      if (e.shiftKey && (e.key === 'F' || e.key === 'f')) {
        e.preventDefault();
        let nextVaults = vaultStore.getVaults(bet);
        const demoDeltas: Record<string, number> = {};
        for (const cfg of AETHERLAND_GUARDIANS) {
          nextVaults = vaultStore.forceSetStage(bet, cfg.id, cfg.target - 1);
          demoDeltas[cfg.id] = 2;
        }
        setVaults(nextVaults);
        setRecentVaultDeltas(demoDeltas);
        setVaultPulseNonce((n) => n + 1);
        showVoiceCallout(
          locale === 'th' ? 'คลังสมบัติใกล้เต็ม!' : 'STAGE VAULTS OVERFLOWING!',
          locale === 'th' ? 'พร้อมแตกทั้ง 3 เวที!' : 'ALL 3 VAULTS READY TO ERUPT!',
          '#FFB830',
          '#00F0FF',
        );
        return;
      }
      if (
        e.key === ' ' &&
        mode === 'standalone' &&
        !paytableOpen &&
        !vipDialogOpen &&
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
  }, [bet, celebration, executeSpin, locale, mode, paytableOpen, showVoiceCallout, vaultStore, vipDialogOpen]);

  const handleSpinOrStop = () => {
    if (autoRemaining > 0) {
      setAutoRemaining(0);
      fastStopRef.current = true;
      edmAudio.playUiClick();
      return;
    }
    if (spinningRef.current) {
      fastStopRef.current = true;
      edmAudio.playUiClick();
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

  const handleConfirmVipPass = () => {
    setVipDialogOpen(false);
    void executeSpin({ buyFeature: true });
  };

  const handleResetWallet = () => {
    void edmAudio.unlock();
    edmAudio.playUiClick();
    if (wallet.resetDemo) {
      void wallet.resetDemo(10000);
    }
  };

  const handleTopUpWallet = () => {
    void edmAudio.unlock();
    edmAudio.playUiClick();
    void wallet.topUpDemo(5000);
    setAlertMessage(null);
  };

  const handleLaunchFireworksShow = useCallback(() => {
    void edmAudio.unlock().then((ok) => {
      if (ok && !edmAudio.getState().isPlaying) {
        edmAudio.startMusic();
      }
    });
    setDirectorOpen(false);
    edmAudio.playWinTierFanfare('EUPHORIA');
    edmAudio.playPyroFlameJet();
    edmAudio.playFireworkBurst('grand');
    triggerHaptic('euphoria');
    triggerCabinetShake('lg');

    broadcast3D((s) => s.triggerGrandShow());
    broadcastFireworks('euphoria');

    window.setTimeout(() => {
      if (!mountedRef.current) return;
      arenaFwRef.current?.burstAt(0.5, 0.28, undefined, 'butterfly');
      backdropFwRef.current?.burstAt(0.22, 0.26, undefined, 'butterfly');
      backdropFwRef.current?.burstAt(0.78, 0.26, undefined, 'butterfly');
      broadcastFireworks('euphoria');
      edmAudio.playFireworkBurst('grand');
    }, 680);

    if (showResetTimerRef.current !== null) {
      window.clearTimeout(showResetTimerRef.current);
    }
    showResetTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current || spinningRef.current) return;
      broadcast3D((s) => s.setMood(isFreeSpins ? 'freeSpins' : 'idle'));
    }, 4600);
  }, [broadcast3D, broadcastFireworks, isFreeSpins, triggerCabinetShake]);

  const handleToggleMute = () => {
    void edmAudio.unlock().then((ok) => {
      if (ok && !audioState.isPlaying && audioState.isMuted) {
        edmAudio.startMusic();
      }
    });
    edmAudio.setMuted(!audioState.isMuted);
  };

  const vipCost = getVipStagePassCost(bet);
  const canAffordVip = balance >= vipCost;

  const cabinetCore = (
    <div
      className={`cabinet-shell${isFreeSpins ? ' is-freespins' : ''}${
        shakeClass ? ` ${shakeClass}` : ''
      }`}
    >
      <div className="cabinet-topbar">
        <div className="cabinet-brand">
          {mode === 'standalone' && (
            <button
              type="button"
              className="cab-icon-btn mobile-only-ctrl"
              onClick={() => {
                edmAudio.playUiClick();
                onExitToHub();
              }}
              aria-label={dict.cueBar.backToHub}
            >
              <ArrowLeftIcon size={13} />
            </button>
          )}
          <span className="cabinet-brand-title">
            {mode === 'hub-preview' ? (
              <>
                <span className="cab-title-full">AETHERLAND LIVE</span>
                <span className="cab-title-short">AETHERLAND</span>
              </>
            ) : (
              <>
                <span className="cab-title-full">AETHERLAND: MAIN STAGE</span>
                <span className="cab-title-short">AETHERLAND</span>
              </>
            )}
          </span>
        </div>

        <div className="cabinet-topbar-actions">
          {mode === 'hub-preview' && onLaunchStandalone && (
            <button
              type="button"
              className="cab-icon-btn is-gold"
              onClick={() => {
                edmAudio.playUiClick();
                onLaunchStandalone();
              }}
            >
              <PlayIcon size={11} />
              <span className="cab-expand-full">{dict.hub.enterFullStage}</span>
              <span className="cab-expand-short">FULL STAGE</span>
            </button>
          )}

          {mode === 'standalone' && (
            <>
              <button
                type="button"
                className="cab-icon-btn mobile-only-ctrl"
                onClick={handleToggleMute}
                aria-label={audioState.isMuted ? dict.audio.unmuteAll : dict.audio.muteAll}
              >
                {audioState.isMuted ? <MuteIcon size={13} /> : <VolumeIcon size={13} />}
              </button>
              {onLocaleChange && (
                <button
                  type="button"
                  className="cab-icon-btn mobile-only-ctrl"
                  onClick={() => {
                    edmAudio.playUiClick();
                    onLocaleChange(locale === 'en' ? 'th' : 'en');
                  }}
                >
                  {locale.toUpperCase()}
                </button>
              )}
              {onOpenHistory && (
                <button
                  type="button"
                  className="cab-icon-btn mobile-only-ctrl"
                  onClick={() => {
                    edmAudio.playUiClick();
                    onOpenHistory();
                  }}
                  aria-label={dict.cueBar.history}
                >
                  <HistoryIcon size={13} />
                </button>
              )}
            </>
          )}

          <button
            type="button"
            className={`cab-icon-btn${
              mode === 'standalone' ? ' mobile-only-ctrl' : ''
            }${queuedTrigger ? ' is-queued' : directorOpen ? ' is-gold' : ''}`}
            onClick={() => {
              edmAudio.playUiClick();
              setDirectorOpen((prev) => !prev);
            }}
            aria-expanded={directorOpen}
            title={`${dict.director.title} (Shift+D)`}
          >
            <SlidersIcon size={12} />
            <span>{dict.cueBar.director}</span>
          </button>
        </div>
      </div>

      {/* Live Three.js 3D Mainstage Arena Header + Synchronized Sky Fireworks */}
      <div className="cabinet-arena">
        <div ref={cabinetArenaRef} className="cabinet-arena-canvas" />
        <div className="arena-fireworks-layer">
          <FireworksCanvas
            ref={arenaFwRef}
            ambientMode
            ambientSkyBand={[0.08, 0.42]}
            intensity={1}
          />
        </div>

        {isFreeSpins ? (
          <div className="freespins-banner" role="status">
            <span className="freespins-banner-label">{dict.cabinet.freeSpinsBanner}</span>
            <div className="freespins-banner-stats">
              <span>
                {dict.cabinet.spinsLeft}: <strong>{freeSpinsRemaining}</strong>
              </span>
              <span>
                {dict.cabinet.bonusTotalWin}:{' '}
                <strong>{formatCredits(freeSpinsBonusWin, locale)}</strong>
              </span>
            </div>
          </div>
        ) : (
          <div className="arena-hud-top">
            <span className="arena-mode-badge">
              {audioState.bpm.toFixed(0)} BPM / 25 LINES
            </span>
            <span className="arena-mode-badge">96.7% sample</span>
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

      {/* Drop Multiplier + Parametric Ladder + Hype Meter Telemetry Strip */}
      <div className="stage-telemetry-bar">
        <div className="drop-mult-box">
          <span
            key={multPopKey}
            className={`drop-mult-val${isFreeSpins || dropMultiplier >= 5 ? ' is-hot' : ''}${
              multPopKey > 0 ? ' is-pop' : ''
            }`}
            aria-label={`${dict.cabinet.dropMultiplier} x${dropMultiplier}`}
          >
            x{dropMultiplier}
          </span>
        </div>

        <div className="stage-telemetry-right">
          <DropMultiplierLadder
            activeMultiplier={dropMultiplier}
            isFreeSpins={isFreeSpins}
          />
          <HypeMeterBar hype={hype} encoreActive={encoreActive} locale={locale} />
        </div>
      </div>

      {/* 3-Performer Per-Bet Growing Treasure Mound Dock */}
      <TreasurePileDock
        compact
        configs={AETHERLAND_GUARDIANS}
        vaults={vaults}
        recentDeltas={recentVaultDeltas}
        pulseNonce={vaultPulseNonce}
        eruptingIds={eruptingVaultIds}
        locale={locale}
        themeAccent={isFreeSpins ? '#FF2A7A' : '#FFB830'}
      />

      {/* 5x3 Cascading Reel Matrix + Laser Energy Beams + Explosive Reel VFX */}
      <ReelMatrix
        grid={grid}
        spinningCols={spinningCols}
        landingCols={landingCols}
        anticipationCol={anticipationCol}
        anticipationLabel={
          anticipationKind ? getAnticipationLabel(anticipationKind, locale) : null
        }
        anticipationKind={anticipationKind}
        winningPositions={winningPositions}
        clearingPositions={clearingPositions}
        droppingPositions={droppingPositions}
        encorePositions={encorePositions}
        activeWins={activeWins}
        isFreeSpins={isFreeSpins}
        stepToast={stepToast}
        locale={locale}
        reelVfxRef={reelVfxRef}
      />

      {/* PG Soft Single-Thumb Control Deck */}
      <ControlDeck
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
          edmAudio.playUiClick();
          setBetIndex((i) => Math.max(0, i - 1));
        }}
        onBetIncrease={() => {
          edmAudio.playUiClick();
          setBetIndex((i) => Math.min(BET_LEVELS.length - 1, i + 1));
        }}
        onSpinOrStop={handleSpinOrStop}
        onToggleTurbo={() => {
          edmAudio.playUiClick();
          setTurbo((t) => !t);
        }}
        onSelectAuto={(rounds) => {
          edmAudio.playUiClick();
          setAutoRemaining(rounds);
        }}
        onCancelAuto={() => {
          edmAudio.playUiClick();
          setAutoRemaining(0);
        }}
        onRequestVipPass={() => {
          edmAudio.playUiClick();
          setVipDialogOpen(true);
        }}
        onOpenPaytable={() => {
          edmAudio.playUiClick();
          setPaytableOpen(true);
        }}
      />

      {encoreFlashKey > 0 && encoreActive && (
        <div key={encoreFlashKey} className="cabinet-encore-flash" aria-hidden="true" />
      )}

      {alertMessage && (
        <div className="cabinet-alert" role="alert">
          <span>{alertMessage}</span>
          <button type="button" className="cue-topup-btn" onClick={handleTopUpWallet}>
            <PlusIcon size={11} />
            <span>+5,000</span>
          </button>
        </div>
      )}

      {celebration && (
        <WinCelebrationOverlay
          tier={celebration.tier}
          amount={celebration.amount}
          maxMultiplier={celebration.maxMultiplier}
          locale={locale}
          onComplete={handleCelebrationDone}
        />
      )}

      <SalesDirectorPanel
        open={directorOpen}
        queuedTrigger={queuedTrigger}
        locale={locale}
        onQueueTrigger={(t) => {
          edmAudio.playUiClick();
          setQueuedTrigger(t);
        }}
        onLaunchFireworksShow={handleLaunchFireworksShow}
        onResetWallet={handleResetWallet}
        onTopUpWallet={handleTopUpWallet}
        onClose={() => setDirectorOpen(false)}
      />

      <PaytableModal
        open={paytableOpen}
        bet={bet}
        locale={locale}
        onClose={() => setPaytableOpen(false)}
      />

      {/* Native VIP Stage Pass Confirmation Dialog */}
      <dialog
        ref={vipDialogRef}
        className="pulse-dialog"
        style={{ width: 'min(92vw, 440px)' }}
        aria-labelledby={vipTitleId}
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        <div className="dialog-head">
          <h1 id={vipTitleId} className="dialog-title">
            {dict.cabinet.vipStagePassTitle}
          </h1>
          <button
            type="button"
            className="dialog-close"
            onClick={() => setVipDialogOpen(false)}
            aria-label={dict.cabinet.cancel}
            autoFocus
          >
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="dialog-body">
          <p className="spec-lead">{dict.cabinet.vipStagePassDesc}</p>
          <div className="spec-kv-grid">
            <div className="spec-kv">
              <span>{dict.cabinet.vipStagePassCost}</span>
              <strong style={{ color: 'var(--gold)' }}>{formatCredits(vipCost, locale)}</strong>
            </div>
            <div className="spec-kv">
              <span>{dict.cabinet.balance}</span>
              <strong>{formatCredits(balance, locale)}</strong>
            </div>
          </div>
          {!canAffordVip && (
            <p className="notice-box">{dict.cabinet.insufficientFunds}</p>
          )}
        </div>
        <div className="dialog-foot">
          <button
            type="button"
            className="btn-truss"
            onClick={() => setVipDialogOpen(false)}
          >
            {dict.cabinet.cancel}
          </button>
          <button
            type="button"
            className="btn-gold"
            disabled={!canAffordVip}
            onClick={handleConfirmVipPass}
          >
            <CrownIcon size={16} />
            <span>
              {dict.cabinet.vipConfirm} ({VIP_STAGE_PASS_MULTIPLIER}x)
            </span>
          </button>
        </div>
      </dialog>
    </div>
  );

  if (mode === 'hub-preview') {
    return cabinetCore;
  }

  return (
    <div className="standalone-stage">
      {/* Desktop Theatrical 3D Festival Backdrop + Full-Sky Fireworks */}
      <div ref={backdropArenaRef} className="standalone-backdrop" aria-hidden="true" />
      <div className="standalone-backdrop-scrim" aria-hidden="true" />
      <div className="standalone-fireworks-layer" aria-hidden="true">
        <FireworksCanvas
          ref={backdropFwRef}
          ambientMode
          ambientSkyBand={[0.06, 0.46]}
          intensity={1.1}
        />
      </div>

      {/* Desktop Ambient Corner Chrome */}
      <div className="standalone-chrome-left">
        <button
          type="button"
          className="btn-truss"
          onClick={() => {
            edmAudio.playUiClick();
            onExitToHub();
          }}
        >
          <ArrowLeftIcon size={15} />
          <span>{dict.cueBar.backToHub}</span>
        </button>
      </div>

      <div className="standalone-chrome-right">
        <button
          type="button"
          className="btn-truss"
          onClick={handleToggleMute}
          aria-label={audioState.isMuted ? dict.audio.unmuteAll : dict.audio.muteAll}
        >
          {audioState.isMuted ? <MuteIcon size={15} /> : <VolumeIcon size={15} />}
          <span>{audioState.bpm.toFixed(0)} BPM</span>
        </button>

        {onLocaleChange && (
          <button
            type="button"
            className="btn-truss"
            onClick={() => {
              edmAudio.playUiClick();
              onLocaleChange(locale === 'en' ? 'th' : 'en');
            }}
          >
            <GlobeIcon size={14} />
            <span>{locale === 'en' ? 'EN / TH' : 'TH / EN'}</span>
          </button>
        )}

        {onOpenHistory && (
          <button
            type="button"
            className="btn-truss"
            onClick={() => {
              edmAudio.playUiClick();
              onOpenHistory();
            }}
          >
            <HistoryIcon size={15} />
            <span>{dict.cueBar.history}</span>
          </button>
        )}

        <button
          type="button"
          className={`btn-truss${directorOpen || queuedTrigger ? ' is-active' : ''}`}
          onClick={() => {
            edmAudio.playUiClick();
            setDirectorOpen((prev) => !prev);
          }}
        >
          <SlidersIcon size={14} />
          <span>{dict.cueBar.director}</span>
        </button>
      </div>

      <main className="standalone-cabinet-slot">{cabinetCore}</main>
    </div>
  );
}
