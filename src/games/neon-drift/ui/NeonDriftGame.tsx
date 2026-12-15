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
import { TreasurePileDock } from '../../../core/visual/TreasurePileDock';
import { formatCredits, getDictionary } from '../../../core/i18n';
import { InsufficientFundsError } from '../../../core/wallet';
import { useModalDialog } from '../../../hub/useModalDialog';
import type { WinTier } from '../../aetherland/types';
import {
  ArrowLeftIcon,
  CloseIcon,
  FireworksCanvas,
  FlameIcon,
  GlobeIcon,
  HistoryIcon,
  MuteIcon,
  PlusIcon,
  SlidersIcon,
  VolumeIcon,
  triggerHaptic,
  type FireworksCanvasHandle,
  type FireworksTier,
} from '../../aetherland/vfx';
import { driftAudio, type DriftAudioState } from '../audio';
import {
  DRIFT_BET_LEVELS,
  DRIFT_DEFAULT_BET,
  DriftDemoOutcomeProvider,
  GEAR_LABELS,
  getGearMultiplier,
  getNitroPassCost,
  NITRO_PASS_MULTIPLIER,
} from '../math';
import { DriftStage3DController } from '../three';
import type {
  DriftGridMatrix,
  DriftOutcomeProvider,
  DriftPaylineWin,
  DriftSalesTrigger,
  DriftWinTier,
} from '../types';
import type { DriftVfxHandle } from '../vfx';
import { DriftControlDeck } from './DriftControlDeck';
import { DriftDirectorPanel } from './DriftDirectorPanel';
import { DriftPaytableModal } from './DriftPaytableModal';
import { DriftReelMatrix } from './DriftReelMatrix';
import { DriftWinOverlay, type MajorDriftWinTier } from './DriftWinOverlay';
import { TachometerBar } from './TachometerBar';

const INITIAL_DRIFT_GRID: DriftGridMatrix = [
  ['RIM', 'TURBO', 'GT', 'V8'],
  ['ENGINE', 'NOS', 'HELMET', 'RS'],
  ['APEX', 'TURBO', 'RIM', 'S1'],
  ['HELMET', 'ENGINE', 'GT', 'V8'],
  ['RS', 'RIM', 'S1', 'TURBO'],
];

const EMPTY_STRING_SET = new Set<string>();
const EMPTY_NUM_SET = new Set<number>();
const IDLE_COLS: readonly boolean[] = [false, false, false, false, false];
const ALL_SPINNING: readonly boolean[] = [true, true, true, true, true];

const DRIFT_GUARDIAN_CONFIGS: readonly SharedGuardianConfig[] = [
  {
    id: 'apex',
    nameEn: 'APEX-ZERO',
    nameTh: 'เอเพ็กซ์ ซีโร่',
    roleEn: 'HYPER COIN',
    roleTh: 'เหรียญไฮเปอร์',
    color: '#FFB830',
    brightColor: '#FFE596',
    accentBg: '#1F160A',
    shapeGlyph: '⬡',
    tokenKind: 'coin',
    portraitSrc: '/assets/neon-drift/guardian-apex.jpg',
    target: 15,
    bonusMultiplier: 18,
  },
  {
    id: 'nos',
    nameEn: 'NOS CREW',
    nameTh: 'ทีมไนตรัส',
    roleEn: 'NOS BOOST',
    roleTh: 'บูสต์ไนตรัส',
    color: '#00F0FF',
    brightColor: '#B0FAFF',
    accentBg: '#081D26',
    shapeGlyph: '✿',
    tokenKind: 'nos',
    portraitSrc: '/assets/neon-drift/guardian-nos.jpg',
    target: 12,
    bonusMultiplier: 16,
  },
  {
    id: 'phantom',
    nameEn: 'PHANTOM-GT',
    nameTh: 'แฟนท่อม จีที',
    roleEn: 'TURBO SPOOL',
    roleTh: 'เทอร์โบสปูล',
    color: '#FF4D1A',
    brightColor: '#FFA280',
    accentBg: '#230E0A',
    shapeGlyph: '◆',
    tokenKind: 'turbo',
    portraitSrc: '/assets/neon-drift/guardian-phantom.jpg',
    target: 18,
    bonusMultiplier: 24,
  },
];

function extractDriftVaultHits(
  grid: DriftGridMatrix,
  slipstreamCols: readonly number[],
  endGearIndex: number,
): Record<string, number> {
  let apexCount = 0;
  let nosCount = slipstreamCols.length;
  let phantomCount = 0;
  for (const col of grid) {
    for (const sym of col) {
      if (sym === 'HELMET' || sym === 'ENGINE' || sym === 'RIM') apexCount += 1;
      else if (sym === 'NOS') nosCount += 1;
      else if (sym === 'APEX' || sym === 'TURBO') phantomCount += 1;
    }
  }
  const apex = apexCount >= 5 ? 2 : apexCount >= 2 ? 1 : 0;
  const nos = Math.min(3, nosCount);
  const phantom = Math.min(
    3,
    (phantomCount >= 3 ? 2 : phantomCount >= 1 ? 1 : 0) + (endGearIndex >= 2 ? 1 : 0),
  );
  return { apex, nos, phantom };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function mapDriftTierToWalletTier(tier: DriftWinTier): WinTier {
  switch (tier) {
    case 'DRIFT_COMBO':
      return 'COMBO';
    case 'TURBO_WIN':
      return 'BIG';
    case 'SUPER_DRIFT':
      return 'MEGA';
    case 'APEX_OVERDRIVE':
      return 'EUPHORIA';
    default:
      return 'NONE';
  }
}

export interface NeonDriftGameProps extends GameModuleProps {
  outcomeProvider?: DriftOutcomeProvider;
}

export function NeonDriftGame({
  wallet,
  locale,
  onExitToHub,
  onLocaleChange,
  onOpenHistory,
  outcomeProvider: injectedProvider,
}: NeonDriftGameProps) {
  const dict = getDictionary(locale);
  const provider = useMemo(
    () => injectedProvider ?? new DriftDemoOutcomeProvider({ simulatedLatencyMs: 0 }),
    [injectedProvider],
  );

  const [balance, setBalance] = useState<number>(() => wallet.getSnapshot?.().balance ?? 10000);
  const [betIndex, setBetIndex] = useState<number>(() =>
    Math.max(0, DRIFT_BET_LEVELS.indexOf(DRIFT_DEFAULT_BET)),
  );
  const bet = DRIFT_BET_LEVELS[betIndex] ?? DRIFT_DEFAULT_BET;

  const vaultStore = useMemo(
    () => new PerBetGuardianVaultStore('neon-drift', DRIFT_GUARDIAN_CONFIGS),
    [],
  );
  const [vaults, setVaults] = useState<Record<string, SharedVaultSnapshot>>(() =>
    vaultStore.getVaults(bet),
  );
  const [recentDeltas, setRecentDeltas] = useState<Record<string, number>>({});
  const [pulseNonce, setPulseNonce] = useState(0);
  const [eruptingIds, setEruptingIds] = useState<string[]>([]);
  const eruptTimerRef = useRef<number | null>(null);

  const [grid, setGrid] = useState<DriftGridMatrix>(INITIAL_DRIFT_GRID);
  const [spinningCols, setSpinningCols] = useState<readonly boolean[]>(IDLE_COLS);
  const [landingCols, setLandingCols] = useState<readonly boolean[]>(IDLE_COLS);
  const [anticipationCol, setAnticipationCol] = useState<number | null>(null);
  const [anticipationKind, setAnticipationKind] = useState<AnticipationKind | null>(null);
  const [syncedCols, setSyncedCols] = useState<[number, number] | null>(null);
  const [expandedWildCols, setExpandedWildCols] = useState<ReadonlySet<number>>(EMPTY_NUM_SET);
  const [activeWins, setActiveWins] = useState<DriftPaylineWin[]>([]);
  const [winningPositions, setWinningPositions] = useState<ReadonlySet<string>>(EMPTY_STRING_SET);
  const [clearingPositions, setClearingPositions] = useState<ReadonlySet<string>>(EMPTY_STRING_SET);
  const [droppingPositions, setDroppingPositions] = useState<ReadonlySet<string>>(EMPTY_STRING_SET);
  const [stepToast, setStepToast] = useState<{
    text: string;
    variant: 'win' | 'encore' | 'freespins';
  } | null>(null);

  const [isSpinning, setIsSpinning] = useState(false);
  const [winDisplay, setWinDisplay] = useState(0);
  const [gearIndex, setGearIndex] = useState(0);
  const [multiplier, setMultiplier] = useState(1);
  const [gearPopKey, setGearPopKey] = useState(0);
  const [nitro, setNitro] = useState(25);
  const [nitroBoostActive, setNitroBoostActive] = useState(false);
  const [nitroFlashKey, setNitroFlashKey] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(142);
  const [rpm, setRpm] = useState(3400);

  const [freeSpinsRemaining, setFreeSpinsRemaining] = useState(0);
  const [freeSpinsBonusWin, setFreeSpinsBonusWin] = useState(0);
  const isFreeSpins = freeSpinsRemaining > 0;

  const [turbo, setTurbo] = useState(false);
  const [autoRemaining, setAutoRemaining] = useState(0);
  const [shakeClass, setShakeClass] = useState<
    '' | 'cabinet-shake-sm' | 'cabinet-shake-md' | 'cabinet-shake-lg'
  >('');

  const [celebration, setCelebration] = useState<{
    tier: MajorDriftWinTier;
    amount: number;
    maxMultiplier: number;
    gearLabel: string;
  } | null>(null);

  const [paytableOpen, setPaytableOpen] = useState(false);
  const [directorOpen, setDirectorOpen] = useState(false);
  const [nitroPassOpen, setNitroPassOpen] = useState(false);
  const [queuedTrigger, setQueuedTrigger] = useState<DriftSalesTrigger | null>(null);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<DriftAudioState>(() => driftAudio.getState());
  const [voiceCallout, setVoiceCallout] = useState<{
    key: number;
    eyebrow: string;
    headline: string;
    accent: string;
    secondary: string;
  } | null>(null);
  const voTimerRef = useRef<number | null>(null);

  const showVoiceCallout = useCallback(
    (eyebrow: string, headline: string, accent = '#00F0FF', secondary = '#FF4D1A') => {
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
  const cabinetStageRef = useRef<DriftStage3DController | null>(null);
  const backdropStageRef = useRef<DriftStage3DController | null>(null);
  const arenaFwRef = useRef<FireworksCanvasHandle | null>(null);
  const backdropFwRef = useRef<FireworksCanvasHandle | null>(null);
  const driftVfxRef = useRef<DriftVfxHandle | null>(null);

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const fastStopRef = useRef(false);
  const turboRef = useRef(turbo);
  turboRef.current = turbo;
  const celebrationResolveRef = useRef<(() => void) | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const showResetTimerRef = useRef<number | null>(null);

  const nitroPassTitleId = useId();
  const nitroPassDialogRef = useModalDialog(nitroPassOpen, () => setNitroPassOpen(false));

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

  // Sync drift audio state
  useEffect(() => driftAudio.subscribeState(setAudioState), []);

  // Sync per-bet isolated guardian vaults whenever stake changes
  useEffect(() => {
    setVaults(vaultStore.getVaults(bet));
    setRecentDeltas({});
    setEruptingIds([]);
  }, [bet, vaultStore]);

  // Mount Three.js 3D Fantasy Sky-Expressway (cabinet + desktop backdrop)
  useEffect(() => {
    mountedRef.current = true;
    const cabinetEl = cabinetArenaRef.current;
    let cabinetStage: DriftStage3DController | null = null;
    let backdropStage: DriftStage3DController | null = null;

    if (cabinetEl) {
      cabinetStage = new DriftStage3DController(cabinetEl, {
        variant: 'cabinet',
        initialMode: 'midnight',
        initialDriveState: 'cruise',
        maxPixelRatio: 2,
      });
      cabinetStageRef.current = cabinetStage;
    }

    const isWideDesktop = typeof window !== 'undefined' && window.innerWidth > 680;
    if (isWideDesktop && backdropArenaRef.current) {
      backdropStage = new DriftStage3DController(backdropArenaRef.current, {
        variant: 'backdrop',
        initialMode: 'midnight',
        initialDriveState: 'cruise',
        maxPixelRatio: 1.75,
      });
      backdropStageRef.current = backdropStage;
    }

    const unsubBeat = driftAudio.onBeat((tick) => {
      cabinetStage?.onBeat(tick);
      backdropStage?.onBeat(tick);
    });

    return () => {
      mountedRef.current = false;
      unsubBeat();
      driftAudio.stopMusic();
      driftAudio.setHyperTunnelMode(false);
      cabinetStage?.dispose();
      backdropStage?.dispose();
      cabinetStageRef.current = null;
      backdropStageRef.current = null;
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      if (showResetTimerRef.current !== null) window.clearTimeout(showResetTimerRef.current);
      if (eruptTimerRef.current !== null) window.clearTimeout(eruptTimerRef.current);
      if (voTimerRef.current !== null) window.clearTimeout(voTimerRef.current);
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
      }, 520);
    });
  }, []);

  const broadcast3D = useCallback((fn: (stage: DriftStage3DController) => void) => {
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
          ? getNitroPassCost(bet)
          : bet;

      void driftAudio.unlock().then((ok) => {
        if (ok && !driftAudio.getState().isPlaying) {
          driftAudio.startMusic();
        }
      });

      setAlertMessage(null);

      if (wagerCost > 0) {
        try {
          await wallet.debit(wagerCost, {
            gameId: 'neon-drift',
            bet: wagerCost,
            reason: buyFeature ? 'nitro-pass' : 'spin',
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
      setWinningPositions(EMPTY_STRING_SET);
      setClearingPositions(EMPTY_STRING_SET);
      setDroppingPositions(EMPTY_STRING_SET);
      setExpandedWildCols(EMPTY_NUM_SET);
      setSyncedCols(null);
      setNitroBoostActive(false);
      setStepToast(null);
      setAnticipationCol(null);
      setAnticipationKind(null);

      const startGear = activeFreeSpin ? gearIndex : 0;
      const startMult = getGearMultiplier(startGear, activeFreeSpin);
      setGearIndex(startGear);
      setMultiplier(startMult);

      const forceTrigger = !buyFeature ? queuedTrigger ?? undefined : undefined;
      if (forceTrigger) {
        setQueuedTrigger(null);
      }

      const nextFsCount = activeFreeSpin ? Math.max(0, freeSpinsRemaining - 1) : freeSpinsRemaining;
      if (activeFreeSpin) {
        setFreeSpinsRemaining(nextFsCount);
      }

      driftAudio.playEngineLaunch();
      driftAudio.setEngineRpm(activeFreeSpin ? 8200 : 7200, 0.88);
      triggerHaptic('tap');
      driftVfxRef.current?.clear();
      driftVfxRef.current?.setAnticipationCols([]);
      driftVfxRef.current?.setTandemSyncCols(null);

      setSpeedKmh(activeFreeSpin ? 336 : 238);
      setRpm(activeFreeSpin ? 8400 : 7400);
      broadcast3D((s) => {
        s.setDriveState(activeFreeSpin ? 'hyperTunnel' : 'launch');
        s.setSpeedKmh(activeFreeSpin ? 336 : 238);
        s.triggerExhaustPop();
      });

      setSpinningCols(ALL_SPINNING);
      setLandingCols(IDLE_COLS);

      let outcome;
      try {
        outcome = await provider.resolveSpin({
          bet,
          isFreeSpin: activeFreeSpin,
          currentNitro: nitro,
          currentGearIndex: startGear,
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

      // Tandem Reel Sync highlight before columns brake to a stop
      if (outcome.syncedCols) {
        setSyncedCols(outcome.syncedCols);
        driftVfxRef.current?.setTandemSyncCols(outcome.syncedCols);
        driftAudio.playTandemSyncLock();
        broadcast3D((s) => {
          s.setDriveState('tandemTease');
          s.setSpeedKmh(276);
        });
        setSpeedKmh(276);
        setRpm(8000);
        setStepToast({ text: dict.drift.tandemSyncActive, variant: 'encore' });
      }

      const baseWait = turboRef.current ? 140 : 270;
      await sleep(fastStopRef.current ? 65 : baseWait);
      if (!mountedRef.current) return;

      const workingGrid: DriftGridMatrix = grid.map((col) => [...col]);
      let landedScatters = 0;
      const isMajorOutcome =
        outcome.winTier === 'TURBO_WIN' ||
        outcome.winTier === 'SUPER_DRIFT' ||
        outcome.winTier === 'APEX_OVERDRIVE';
      const abortCheck = () => !mountedRef.current || fastStopRef.current;

      for (let col = 0; col < 5; col++) {
        if (!mountedRef.current) return;

        const scatterTease = landedScatters >= 2 && col >= 2;
        const bigWinTease = !scatterTease && col === 4 && isMajorOutcome;
        const isTeasing = (scatterTease || bigWinTease) && !fastStopRef.current;

        if (isTeasing) {
          const kind: AnticipationKind = scatterTease ? 'scatter' : 'bigWin';
          const teaseMs = turboRef.current ? 420 : 1160;
          setAnticipationCol(col);
          setAnticipationKind(kind);
          driftVfxRef.current?.setAnticipationCols([col]);
          driftAudio.setEngineRpm(9400, 1.0);
          driftAudio.startAnticipationRiser(teaseMs / 1000);
          setRpm(9400);
          triggerHaptic('combo');
          await cancellableSleep(teaseMs, abortCheck);
        } else if (col > 0) {
          await sleep(fastStopRef.current ? 30 : turboRef.current ? 66 : 118);
        }

        if (!mountedRef.current) return;

        workingGrid[col] = [...outcome.initialGrid[col]];
        setGrid(workingGrid.map((c) => [...c]));

        const colHasScatter = outcome.initialGrid[col].includes('APEX');
        if (isTeasing) {
          const hit = scatterTease ? colHasScatter : true;
          driftAudio.stopAnticipationRiser(hit);
          if (hit) triggerCabinetShake('sm');
        }
        if (colHasScatter) landedScatters += 1;

        setSpinningCols((prev) => prev.map((v, idx) => (idx <= col ? false : v)));
        setLandingCols([0, 1, 2, 3, 4].map((idx) => idx === col));

        driftVfxRef.current?.triggerReelStopSparks(col, colHasScatter);
        driftAudio.playReelStopTurbo(col, colHasScatter);
        triggerHaptic('reelStop');
      }

      setAnticipationCol(null);
      setAnticipationKind(null);
      driftAudio.stopAnticipationRiser();
      driftVfxRef.current?.setAnticipationCols([]);
      await sleep(turboRef.current ? 85 : 140);
      if (!mountedRef.current) return;
      setLandingCols(IDLE_COLS);

      // Gear-Shift Cascades & Slipstream Expanding NOS Wild Pillars
      let runningWin = 0;
      let runningNitro = outcome.nitroBefore;

      for (let idx = 0; idx < outcome.cascades.length; idx++) {
        if (!mountedRef.current) return;
        const step = outcome.cascades[idx];

        // Slipstream Full-Lane Vertical NOS Pillar Expansion
        if (step.expandedWildCols.length > 0) {
          setNitroBoostActive(true);
          setNitroFlashKey((k) => k + 1);
          setExpandedWildCols(new Set(step.expandedWildCols));
          setStepToast({ text: dict.drift.slipstreamBanner, variant: 'encore' });
          driftVfxRef.current?.triggerSlipstreamExpansion(step.expandedWildCols);
          driftVfxRef.current?.triggerHyperSpeedBurst(0.95);
          driftAudio.playSlipstreamNitroBurst();
          showVoiceCallout(
            locale === 'th' ? 'เสียงพากย์สนามดริฟต์' : 'PIT RADIO · NOS BOOST',
            'NITROUS OVERDRIVE!',
            '#00F0FF',
            '#FF4D1A',
          );
          triggerHaptic('big');
          triggerCabinetShake('md');

          setSpeedKmh(352);
          setRpm(9150);
          broadcast3D((s) => {
            s.setNitroLevel(1);
            s.setSpeedKmh(352);
            s.setDriveState('driftCombo');
            s.triggerNitroBlast();
            s.triggerShake(0.68);
          });
          broadcastFireworks('combo');

          // Show expanded wild grid if wins didn't already occur on this step
          if (step.wins.length === 0) {
            setGrid(step.gridAfter.map((c) => [...c]));
            runningNitro = 0;
            setNitro(0);
            await sleep(turboRef.current ? 380 : 660);
            if (!mountedRef.current) return;
            setNitroBoostActive(false);
            setStepToast(null);
            continue;
          } else {
            await sleep(turboRef.current ? 260 : 440);
            if (!mountedRef.current) return;
          }
        }

        // Winning Drift Beams Cascade Step
        if (step.wins.length > 0) {
          const winPosSet = new Set<string>(
            step.clearedPositions.map((p) => `${p.col}:${p.row}`),
          );

          setGearIndex(step.gearIndex);
          setMultiplier(step.multiplier);
          setGearPopKey((k) => k + 1);
          setWinningPositions(winPosSet);
          setActiveWins(step.wins);

          runningWin = Math.round((runningWin + step.stepWin) * 100) / 100;
          setWinDisplay(runningWin);
          setStepToast({
            text: `+${formatCredits(step.stepWin, locale)} (${step.gearLabel} x${step.multiplier})`,
            variant: 'win',
          });

          const stepSpeed = Math.min(368, 212 + step.gearIndex * 26);
          const stepRpm = Math.min(9300, 5600 + step.gearIndex * 600);
          setSpeedKmh(stepSpeed);
          setRpm(stepRpm);

          driftAudio.playGearShiftBov(step.gearIndex);
          driftAudio.playTireDriftScreech(turboRef.current ? 0.42 : 0.72);
          triggerHaptic('combo');
          triggerCabinetShake(step.gearIndex >= 2 ? 'md' : 'sm');

          runningNitro = Math.min(100, runningNitro + 25);
          setNitro(runningNitro);

          driftVfxRef.current?.triggerDriftWinShatter(step.clearedPositions, step.gearIndex);
          broadcast3D((s) => {
            s.setDriveState('driftCombo');
            s.setSpeedKmh(stepSpeed);
            s.setNitroLevel(runningNitro / 100);
            s.triggerDriftSparks(Math.min(1, 0.65 + step.gearIndex * 0.1));
            s.triggerExhaustPop();
            s.triggerShake(Math.min(0.65, 0.25 + step.gearIndex * 0.1));
          });
          broadcastFireworks('combo');

          await sleep(turboRef.current ? 460 : 860);
          if (!mountedRef.current) return;

          // Shatter & Cascade Tumble
          setActiveWins([]);
          setWinningPositions(EMPTY_STRING_SET);
          setExpandedWildCols(EMPTY_NUM_SET);
          setNitroBoostActive(false);
          setClearingPositions(winPosSet);
          await sleep(turboRef.current ? 150 : 240);
          if (!mountedRef.current) return;

          setClearingPositions(EMPTY_STRING_SET);
          setGrid(step.gridAfter.map((c) => [...c]));
          setDroppingPositions(winPosSet);
          await sleep(turboRef.current ? 170 : 260);
          if (!mountedRef.current) return;
          setDroppingPositions(EMPTY_STRING_SET);
        }
      }

      if (!mountedRef.current) return;

      setGrid(outcome.finalGrid.map((c) => [...c]));
      setNitro(outcome.nitroAfter);
      setSyncedCols(null);
      setExpandedWildCols(EMPTY_NUM_SET);
      setNitroBoostActive(false);
      setStepToast(null);
      driftVfxRef.current?.setTandemSyncCols(null);
      broadcast3D((s) => s.setNitroLevel(outcome.nitroAfter / 100));

      // Persistent gear in Free Spins
      if (activeFreeSpin) {
        setGearIndex(outcome.endGearIndex);
        setMultiplier(getGearMultiplier(outcome.endGearIndex, true));
      }

      // Commit honest per-bet 3-Guardian Treasure Vault collection
      const driftVaultHits = extractDriftVaultHits(
        outcome.initialGrid,
        outcome.slipstreamCols,
        outcome.endGearIndex,
      );
      const vaultCommit = vaultStore.commitRound(bet, driftVaultHits, outcome.roundId);
      setVaults(vaultCommit.vaultsAfter);
      const deltaMap: Record<string, number> = {};
      for (const d of vaultCommit.deltas) {
        if (d.points > 0) deltaMap[d.id] = d.points;
      }
      if (Object.keys(deltaMap).length > 0) {
        setRecentDeltas(deltaMap);
        setPulseNonce((n) => n + 1);
      }

      let combinedWin = outcome.totalWin;
      if (vaultCommit.triggeredIds.length > 0 && vaultCommit.bonusWin > 0) {
        combinedWin = Math.round((outcome.totalWin + vaultCommit.bonusWin) * 100) / 100;
        setEruptingIds([...vaultCommit.triggeredIds]);
        if (eruptTimerRef.current !== null) window.clearTimeout(eruptTimerRef.current);
        eruptTimerRef.current = window.setTimeout(() => {
          if (mountedRef.current) setEruptingIds([]);
        }, 1350);

        await wallet.credit(vaultCommit.bonusWin, {
          gameId: 'neon-drift',
          roundId: `${outcome.roundId}:vault`,
          reason: 'guardian-vault',
        });
        setWinDisplay(combinedWin);
        driftAudio.playSlipstreamNitroBurst();
        driftVfxRef.current?.triggerHyperSpeedBurst(1.2);
        broadcastFireworks(vaultCommit.synergyTier === 'TRIPLE' ? 'euphoria' : 'mega');
        triggerCabinetShake('md');
        showVoiceCallout(
          locale === 'th'
            ? `คลังนักซิ่งปะทุ · ${vaultCommit.synergyTier}`
            : `CREW VAULT ERUPTION · ${vaultCommit.synergyTier}`,
          `+${formatCredits(vaultCommit.bonusWin, locale)}`,
          '#FFB830',
          '#00F0FF',
        );
      }

      if (!mountedRef.current) return;

      // Settle winnings & record spin in Virtual Wallet
      if (outcome.totalWin > 0) {
        setWinDisplay(combinedWin);
        await wallet.credit(outcome.totalWin, {
          gameId: 'neon-drift',
          roundId: outcome.roundId,
          totalWin: outcome.totalWin,
          maxMultiplier: outcome.maxMultiplier,
          winTier: mapDriftTierToWalletTier(outcome.winTier),
          triggeredFreeSpins: outcome.freeSpinsAwarded > 0,
        });
        if (activeFreeSpin) {
          setFreeSpinsBonusWin((prev) => Math.round((prev + combinedWin) * 100) / 100);
        }
      }

      if (wallet.recordSpin) {
        await wallet.recordSpin({
          id: outcome.roundId,
          gameId: 'neon-drift',
          timestamp: Date.now(),
          bet: wagerCost,
          totalWin: outcome.totalWin,
          maxMultiplier: outcome.maxMultiplier,
          winTier: mapDriftTierToWalletTier(outcome.winTier),
          triggeredFreeSpins: outcome.freeSpinsAwarded > 0,
        });
      }

      if (!mountedRef.current) return;

      // 4-Tier Major Celebration (TURBO_WIN / SUPER_DRIFT / APEX_OVERDRIVE)
      if (
        outcome.winTier === 'TURBO_WIN' ||
        outcome.winTier === 'SUPER_DRIFT' ||
        outcome.winTier === 'APEX_OVERDRIVE'
      ) {
        const tier = outcome.winTier;
        driftAudio.playDriftWinFanfare(tier);
        driftVfxRef.current?.triggerHyperSpeedBurst(tier === 'APEX_OVERDRIVE' ? 1.4 : 1.1);
        showVoiceCallout(
          locale === 'th' ? 'เสียงพากย์สนามดริฟต์' : 'RACE ANNOUNCER',
          tier === 'APEX_OVERDRIVE'
            ? 'APEX OVERDRIVE MAXIMUM WIN!'
            : tier === 'SUPER_DRIFT'
              ? 'SUPER DRIFT TURBO WIN!'
              : 'MAXIMUM TURBO WIN!',
          '#FF4D1A',
          '#00F0FF',
        );
        triggerHaptic(
          tier === 'APEX_OVERDRIVE' ? 'euphoria' : tier === 'SUPER_DRIFT' ? 'mega' : 'big',
        );
        triggerCabinetShake('lg');
        broadcast3D((s) => s.triggerWinCelebration(tier));
        broadcastFireworks(
          tier === 'APEX_OVERDRIVE' ? 'euphoria' : tier === 'SUPER_DRIFT' ? 'mega' : 'big',
        );

        await new Promise<void>((resolve) => {
          celebrationResolveRef.current = resolve;
          setCelebration({
            tier,
            amount: outcome.totalWin,
            maxMultiplier: outcome.maxMultiplier,
            gearLabel: GEAR_LABELS[outcome.endGearIndex] ?? 'NITRO',
          });
        });
        if (!mountedRef.current) return;
      }

      // Apex Checkpoint Free Spins Trigger / Retrigger
      const updatedFsRemaining = nextFsCount + outcome.freeSpinsAwarded;
      if (outcome.freeSpinsAwarded > 0) {
        driftAudio.playHyperTunnelTrigger();
        driftAudio.setHyperTunnelMode(true);
        driftVfxRef.current?.triggerHyperSpeedBurst(1.3);
        showVoiceCallout(
          locale === 'th' ? 'ไฮเปอร์อุโมงค์ 144 BPM' : 'REDLINE LOCKED · 144 BPM',
          'APEX CHECKPOINT FREE SPINS!',
          '#E02BFF',
          '#00F0FF',
        );
        triggerHaptic('mega');
        triggerCabinetShake('lg');
        broadcast3D((s) => {
          s.setHighwayMode('hypertunnel');
          s.setDriveState('hyperTunnel');
          s.setSpeedKmh(360);
          s.triggerNitroBlast();
        });
        broadcastFireworks('freeSpins');
        setSpeedKmh(360);
        setRpm(8800);
        setFreeSpinsRemaining(updatedFsRemaining);
        if (!activeFreeSpin) {
          setFreeSpinsBonusWin(0);
          setGearIndex(0);
          setMultiplier(1);
        }
        setStepToast({
          text: activeFreeSpin
            ? dict.drift.retriggerToast
            : dict.drift.freeSpinsTriggerToast,
          variant: 'freespins',
        });
        await sleep(turboRef.current ? 820 : 1400);
        if (!mountedRef.current) return;
        setStepToast(null);
      } else if (activeFreeSpin && updatedFsRemaining === 0) {
        // Exit Hyper-Tunnel back to Midnight Highway
        driftAudio.setHyperTunnelMode(false);
        driftAudio.setEngineRpm(2800, 0.2);
        setSpeedKmh(148);
        setRpm(3400);
        setGearIndex(0);
        setMultiplier(1);
        broadcast3D((s) => {
          s.setHighwayMode('midnight');
          s.setDriveState('cruise');
          s.setSpeedKmh(148);
        });
      } else {
        const settleSpeed = updatedFsRemaining > 0 ? 310 : 148;
        const settleRpm = updatedFsRemaining > 0 ? 7400 : 3200;
        driftAudio.setEngineRpm(settleRpm, updatedFsRemaining > 0 ? 0.65 : 0.2);
        setSpeedKmh(settleSpeed);
        setRpm(settleRpm);
        broadcast3D((s) => {
          s.setDriveState(updatedFsRemaining > 0 ? 'hyperTunnel' : 'cruise');
          s.setSpeedKmh(settleSpeed);
        });
      }

      spinningRef.current = false;
      setIsSpinning(false);
    },
    [
      bet,
      broadcast3D,
      broadcastFireworks,
      dict.cabinet.insufficientFunds,
      dict.drift,
      freeSpinsRemaining,
      gearIndex,
      grid,
      locale,
      nitro,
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
    if (isSpinning || celebration || nitroPassOpen || paytableOpen) return;

    if (freeSpinsRemaining > 0) {
      const timer = window.setTimeout(() => {
        void executeSpin();
      }, turbo ? 500 : 860);
      return () => window.clearTimeout(timer);
    }

    if (autoRemaining > 0) {
      const timer = window.setTimeout(() => {
        setAutoRemaining((prev) => Math.max(0, prev - 1));
        void executeSpin();
      }, turbo ? 440 : 740);
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [
    autoRemaining,
    celebration,
    executeSpin,
    freeSpinsRemaining,
    isSpinning,
    nitroPassOpen,
    paytableOpen,
    turbo,
  ]);

  // Keyboard shortcuts: Shift+D toggles Race Control Director; Space spins
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        setDirectorOpen((prev) => !prev);
        return;
      }
      if (e.shiftKey && (e.key === 'F' || e.key === 'f')) {
        e.preventDefault();
        for (const cfg of DRIFT_GUARDIAN_CONFIGS) {
          vaultStore.forceSetStage(bet, cfg.id, cfg.target - 1);
        }
        setVaults(vaultStore.getVaults(bet));
        setRecentDeltas({ apex: 1, nos: 1, phantom: 1 });
        setPulseNonce((n) => n + 1);
        showVoiceCallout(
          locale === 'th' ? 'คลังนักซิ่งใกล้ล้น · STAGE 4' : 'CREW VAULT · STAGE 4 OVERFLOW',
          locale === 'th' ? 'สมบัติล้นถังพร้อมปะทุ!' : 'TREASURE PILES OVERFLOWING!',
          '#FFB830',
          '#00F0FF',
        );
        return;
      }
      if (
        e.key === ' ' &&
        !paytableOpen &&
        !nitroPassOpen &&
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
  }, [bet, celebration, executeSpin, locale, nitroPassOpen, paytableOpen, showVoiceCallout, vaultStore]);

  const handleSpinOrStop = () => {
    if (autoRemaining > 0) {
      setAutoRemaining(0);
      fastStopRef.current = true;
      driftAudio.playUiClick();
      return;
    }
    if (spinningRef.current) {
      fastStopRef.current = true;
      driftAudio.playUiClick();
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

  const handleLaunchDriftShow = useCallback(() => {
    void driftAudio.unlock().then((ok) => {
      if (ok && !driftAudio.getState().isPlaying) {
        driftAudio.startMusic();
      }
    });
    setDirectorOpen(false);
    driftAudio.playDriftWinFanfare('APEX_OVERDRIVE');
    driftAudio.playTireDriftScreech(1.1);
    driftAudio.playSlipstreamNitroBurst();
    triggerHaptic('euphoria');
    triggerCabinetShake('lg');

    setSpeedKmh(368);
    setRpm(9250);
    setNitroBoostActive(true);
    setGearIndex(6);
    setMultiplier(isFreeSpins ? 50 : 25);
    setGearPopKey((k) => k + 1);

    broadcast3D((s) => s.triggerGrandDriftShow());
    broadcastFireworks('euphoria');

    window.setTimeout(() => {
      if (!mountedRef.current) return;
      arenaFwRef.current?.burstAt(0.5, 0.26, ['#FF4D1A', '#FFB830', '#00F0FF'], 'crown');
      backdropFwRef.current?.burstAt(0.2, 0.26, ['#00F0FF', '#E02BFF', '#FFB830'], 'willow');
      backdropFwRef.current?.burstAt(0.8, 0.26, ['#FF4D1A', '#FFB830', '#00F0FF'], 'chrysanthemum');
      broadcastFireworks('euphoria');
    }, 680);

    if (showResetTimerRef.current !== null) window.clearTimeout(showResetTimerRef.current);
    showResetTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current || spinningRef.current) return;
      setNitroBoostActive(false);
      setSpeedKmh(isFreeSpins ? 310 : 148);
      setRpm(isFreeSpins ? 7400 : 3200);
      broadcast3D((s) => s.setDriveState(isFreeSpins ? 'hyperTunnel' : 'cruise'));
    }, 4600);
  }, [broadcast3D, broadcastFireworks, isFreeSpins, triggerCabinetShake]);

  const handleToggleMute = () => {
    void driftAudio.unlock().then((ok) => {
      if (ok && !audioState.isPlaying && audioState.isMuted) {
        driftAudio.startMusic();
      }
    });
    driftAudio.setMuted(!audioState.isMuted);
  };

  const handleResetWallet = () => {
    driftAudio.playUiClick();
    if (wallet.resetDemo) void wallet.resetDemo(10000);
  };

  const handleTopUpWallet = () => {
    driftAudio.playUiClick();
    void wallet.topUpDemo(5000);
    setAlertMessage(null);
  };

  const nitroPassCost = getNitroPassCost(bet);
  const canAffordNitroPass = balance >= nitroPassCost;

  return (
    <div className="drift-stage">
      {/* Desktop Unobstructed Theatrical 3D Midnight Sky-Expressway Backdrop + Fireworks */}
      <div ref={backdropArenaRef} className="drift-backdrop" aria-hidden="true" />
      <div className="drift-backdrop-scrim" aria-hidden="true" />
      <div className="drift-fireworks-layer" aria-hidden="true">
        <FireworksCanvas
          ref={backdropFwRef}
          ambientMode
          ambientSkyBand={[0.06, 0.44]}
          intensity={1.1}
        />
      </div>

      {/* Desktop Floating Cockpit Corner Chrome */}
      <div className="standalone-chrome-left">
        <button
          type="button"
          className="btn-truss"
          onClick={() => {
            driftAudio.playUiClick();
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
          <span className="tnum">{audioState.bpm.toFixed(0)} BPM</span>
        </button>

        {onLocaleChange && (
          <button
            type="button"
            className="btn-truss"
            onClick={() => {
              driftAudio.playUiClick();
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
              driftAudio.playUiClick();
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
            driftAudio.playUiClick();
            setDirectorOpen((prev) => !prev);
          }}
        >
          <SlidersIcon size={14} />
          <span>{dict.cueBar.director}</span>
        </button>
      </div>

      <main className="drift-cabinet-slot">
        <div
          className={`drift-shell${isFreeSpins ? ' is-hypertunnel' : ''}${
            shakeClass ? ` ${shakeClass}` : ''
          }`}
        >
          <div className="drift-topbar">
            <div className="drift-brand">
              <button
                type="button"
                className="cab-icon-btn mobile-only-ctrl"
                onClick={() => {
                  driftAudio.playUiClick();
                  onExitToHub();
                }}
                aria-label={dict.cueBar.backToHub}
              >
                <ArrowLeftIcon size={13} />
              </button>
              <span className="drift-title-full">NEON DRIFT TURBO</span>
              <span className="drift-title-short">NEON DRIFT</span>
            </div>

            <div className="drift-topbar-actions">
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
                    driftAudio.playUiClick();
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
                    driftAudio.playUiClick();
                    onOpenHistory();
                  }}
                  aria-label={dict.cueBar.history}
                >
                  <HistoryIcon size={13} />
                </button>
              )}
              <button
                type="button"
                className={`cab-icon-btn mobile-only-ctrl${
                  queuedTrigger ? ' is-queued' : directorOpen ? ' is-gold' : ''
                }`}
                onClick={() => {
                  driftAudio.playUiClick();
                  setDirectorOpen((prev) => !prev);
                }}
                aria-expanded={directorOpen}
              >
                <SlidersIcon size={12} />
                <span>{dict.cueBar.director}</span>
              </button>
            </div>
          </div>

          {/* Live 3D Fantasy Sky-Expressway Arena + Sky Fireworks */}
          <div className="drift-arena">
            <div ref={cabinetArenaRef} className="drift-arena-canvas" />
            <div className="drift-arena-fw">
              <FireworksCanvas
                ref={arenaFwRef}
                ambientMode
                ambientSkyBand={[0.08, 0.4]}
                intensity={1}
              />
            </div>

            {isFreeSpins ? (
              <div className="drift-fs-banner" role="status">
                <span className="drift-fs-title">{dict.drift.apexFreeSpins}</span>
                <div className="drift-fs-stats">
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
                  {audioState.bpm.toFixed(0)} BPM / 40 BEAMS
                </span>
                <span className="arena-mode-badge">96.5% sample</span>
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

          {/* 3-Character Growing Treasure Mound Vault Dock */}
          <TreasurePileDock
            compact
            configs={DRIFT_GUARDIAN_CONFIGS}
            vaults={vaults}
            recentDeltas={recentDeltas}
            pulseNonce={pulseNonce}
            eruptingIds={eruptingIds}
            locale={locale}
            themeAccent="#FF4D1A"
          />

          {/* Live Cockpit Redline Tachometer, KM/H, Gear Ladder & Nitro Gauge */}
          <TachometerBar
            gearIndex={gearIndex}
            multiplier={multiplier}
            nitro={nitro}
            speedKmh={speedKmh}
            rpm={rpm}
            isFreeSpins={isFreeSpins}
            nitroBoostActive={nitroBoostActive}
            popKey={gearPopKey}
            locale={locale}
          />

          {/* 5x4 Motorsport Highway-Lane Chamfered Pod Reel Matrix */}
          <DriftReelMatrix
            grid={grid}
            spinningCols={spinningCols}
            landingCols={landingCols}
            anticipationCol={anticipationCol}
            anticipationLabel={
              anticipationKind ? getAnticipationLabel(anticipationKind, locale) : null
            }
            anticipationKind={anticipationKind}
            syncedCols={syncedCols}
            expandedWildCols={expandedWildCols}
            winningPositions={winningPositions}
            clearingPositions={clearingPositions}
            droppingPositions={droppingPositions}
            activeWins={activeWins}
            isHyperTunnel={isFreeSpins}
            stepToast={stepToast}
            locale={locale}
            driftVfxRef={driftVfxRef}
          />

          {/* Single-Thumb Street-Racing Control Deck */}
          <DriftControlDeck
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
              driftAudio.playUiClick();
              setBetIndex((i) => Math.max(0, i - 1));
            }}
            onBetIncrease={() => {
              driftAudio.playUiClick();
              setBetIndex((i) => Math.min(DRIFT_BET_LEVELS.length - 1, i + 1));
            }}
            onSpinOrStop={handleSpinOrStop}
            onToggleTurbo={() => {
              driftAudio.playUiClick();
              setTurbo((t) => !t);
            }}
            onSelectAuto={(rounds) => {
              driftAudio.playUiClick();
              setAutoRemaining(rounds);
            }}
            onCancelAuto={() => {
              driftAudio.playUiClick();
              setAutoRemaining(0);
            }}
            onRequestNitroPass={() => {
              driftAudio.playUiClick();
              setNitroPassOpen(true);
            }}
            onOpenPaytable={() => {
              driftAudio.playUiClick();
              setPaytableOpen(true);
            }}
          />

          {nitroFlashKey > 0 && nitroBoostActive && (
            <div key={nitroFlashKey} className="drift-nitro-flash" aria-hidden="true" />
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
            <DriftWinOverlay
              tier={celebration.tier}
              amount={celebration.amount}
              maxMultiplier={celebration.maxMultiplier}
              gearLabel={celebration.gearLabel}
              locale={locale}
              onComplete={handleCelebrationDone}
            />
          )}

          <DriftDirectorPanel
            open={directorOpen}
            queuedTrigger={queuedTrigger}
            locale={locale}
            onQueueTrigger={(t) => {
              driftAudio.playUiClick();
              setQueuedTrigger(t);
            }}
            onLaunchDriftShow={handleLaunchDriftShow}
            onResetWallet={handleResetWallet}
            onTopUpWallet={handleTopUpWallet}
            onClose={() => setDirectorOpen(false)}
          />

          <DriftPaytableModal
            open={paytableOpen}
            bet={bet}
            locale={locale}
            onClose={() => setPaytableOpen(false)}
          />

          {/* Native Nitro Pass (80x) Confirmation Modal */}
          <dialog
            ref={nitroPassDialogRef}
            className="pulse-dialog"
            style={{ width: 'min(92vw, 440px)' }}
            aria-labelledby={nitroPassTitleId}
            {...({ closedby: 'any' } as Record<string, string>)}
          >
            <div className="dialog-head">
              <h1 id={nitroPassTitleId} className="dialog-title">
                {dict.drift.nitroPassTitle}
              </h1>
              <button
                type="button"
                className="dialog-close"
                onClick={() => setNitroPassOpen(false)}
                aria-label={dict.cabinet.cancel}
                autoFocus
              >
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="dialog-body">
              <p className="spec-lead">{dict.drift.nitroPassDesc}</p>
              <div className="spec-kv-grid">
                <div className="spec-kv">
                  <span>{dict.drift.nitroPassCost}</span>
                  <strong style={{ color: 'var(--gold)' }}>
                    {formatCredits(nitroPassCost, locale)}
                  </strong>
                </div>
                <div className="spec-kv">
                  <span>{dict.cabinet.balance}</span>
                  <strong>{formatCredits(balance, locale)}</strong>
                </div>
              </div>
              {!canAffordNitroPass && (
                <p className="notice-box">{dict.cabinet.insufficientFunds}</p>
              )}
            </div>
            <div className="dialog-foot">
              <button
                type="button"
                className="btn-truss"
                onClick={() => setNitroPassOpen(false)}
              >
                {dict.cabinet.cancel}
              </button>
              <button
                type="button"
                className="btn-gold"
                disabled={!canAffordNitroPass}
                onClick={() => {
                  setNitroPassOpen(false);
                  void executeSpin({ buyFeature: true });
                }}
              >
                <FlameIcon size={16} />
                <span>
                  {dict.drift.nitroPassConfirm} ({NITRO_PASS_MULTIPLIER}x)
                </span>
              </button>
            </div>
          </dialog>
        </div>
      </main>
    </div>
  );
}
