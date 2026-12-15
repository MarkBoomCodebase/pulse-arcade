import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  cancellableSleep,
  getAnticipationLabel,
  type AnticipationKind,
} from '../../../core/anticipation';
import type { GameModuleProps } from '../../../core/contracts';
import {
  PerBetGuardianVaultStore,
  type SharedGuardianConfig,
  type SharedVaultSnapshot,
} from '../../../core/guardianCollection';
import { formatCredits } from '../../../core/i18n';
import { TreasurePileDock } from '../../../core/visual/TreasurePileDock';
import { InsufficientFundsError } from '../../../core/wallet';
import { useModalDialog } from '../../../hub/useModalDialog';
import {
  ArrowLeftIcon,
  BoltIcon,
  CloseIcon,
  FireworksCanvas,
  GlobeIcon,
  HistoryIcon,
  InfoIcon,
  MinusIcon,
  MuteIcon,
  PlusIcon,
  RepeatIcon,
  SlidersIcon,
  SparklesIcon,
  VolumeIcon,
  triggerHaptic,
  type FireworksCanvasHandle,
} from '../../aetherland/vfx';
import { solarisAudio, type SolarisAudioState } from '../audio/SolarisAudioEngine';
import {
  SOLARIS_BET_LEVELS,
  SOLARIS_BUY_FEATURE_MULTIPLIER,
  SOLARIS_COLS,
  SOLARIS_DEFAULT_BET,
  SOLARIS_PAYTABLE_INFO,
  SolarisDemoOutcomeProvider,
  getSolarisBuyFeatureCost,
  getSolarisEffectiveBet,
} from '../math';
import { SolarisReelsController } from '../pixi/SolarisReelBoard';
import {
  SOLARIS_ARENA_BG,
  SOLARIS_BACKDROP_IMG,
  SOLARIS_SYMBOL_IMAGES,
  loadSolarisSymbolTextures,
} from '../pixi/SolarisShaders';
import { SolarisDeityArena } from '../three/SolarisDeityArena';
import type {
  SolarisCell,
  SolarisDirectorTrigger,
  SolarisGridMatrix,
  SolarisOutcomeProvider,
  SolarisSpinOutcome,
  SolarisSymbolId,
} from '../types';

function mk(symbol: SolarisSymbolId, orbMultiplier?: number): SolarisCell {
  return orbMultiplier ? { symbol, orbMultiplier } : { symbol };
}

const INITIAL_SOLARIS_GRID: SolarisGridMatrix = [
  [mk('CROWN'), mk('RUBY'), mk('HOURGLASS'), mk('EMERALD'), mk('RING')],
  [mk('SAPPHIRE'), mk('CHALICE'), mk('ORB', 25), mk('TOPAZ'), mk('AMETHYST')],
  [mk('SCATTER'), mk('CROWN'), mk('RUBY'), mk('HOURGLASS'), mk('SAPPHIRE')],
  [mk('EMERALD'), mk('ORB', 100), mk('CHALICE'), mk('CROWN'), mk('TOPAZ')],
  [mk('RING'), mk('AMETHYST'), mk('SCATTER'), mk('RUBY'), mk('HOURGLASS')],
  [mk('TOPAZ'), mk('CROWN'), mk('EMERALD'), mk('CHALICE'), mk('RING')],
];

const SOLARIS_GUARDIANS: readonly SharedGuardianConfig[] = [
  {
    id: 'solaris',
    nameEn: 'SOLARIS',
    nameTh: 'สุริยเทพ',
    roleEn: 'Solar Orb Vault',
    roleTh: 'คลังลูกแก้วสุริยะ',
    color: '#FFB830',
    brightColor: '#FFE79A',
    accentBg: '#271908',
    shapeGlyph: '⬡',
    tokenKind: 'orb',
    portraitSrc: '/assets/solaris-relic/guardian-solaris.jpg',
    target: 15,
    bonusMultiplier: 20,
  },
  {
    id: 'astrolabe',
    nameEn: 'ASTROLABE',
    nameTh: 'เทพธิดาดารา',
    roleEn: 'Astral Crown Vault',
    roleTh: 'คลังมงกุฎดารา',
    color: '#00F0FF',
    brightColor: '#B8FAFF',
    accentBg: '#082034',
    shapeGlyph: '✿',
    tokenKind: 'crown',
    portraitSrc: '/assets/solaris-relic/guardian-astrolabe.jpg',
    target: 12,
    bonusMultiplier: 16,
  },
  {
    id: 'eclipse',
    nameEn: 'ECLIPSE',
    nameTh: 'ไททันคราส',
    roleEn: 'Eclipse Relic Vault',
    roleTh: 'คลังคราสสุริยะ',
    color: '#C44DFF',
    brightColor: '#E8B8FF',
    accentBg: '#210C35',
    shapeGlyph: '◆',
    tokenKind: 'eclipse',
    portraitSrc: '/assets/solaris-relic/guardian-eclipse.jpg',
    target: 18,
    bonusMultiplier: 26,
  },
];

function extractSolarisVaultHits(outcome: SolarisSpinOutcome): Record<string, number> {
  let orbCount = outcome.orbsLanded.length;
  let crownCount = 0;
  let relicCount = 0;
  let scatterCount = outcome.scatterCount;

  for (const col of outcome.initialGrid) {
    for (const cell of col) {
      if (cell.symbol === 'ORB') orbCount += 1;
      else if (cell.symbol === 'CROWN') crownCount += 1;
      else if (
        cell.symbol === 'HOURGLASS' ||
        cell.symbol === 'CHALICE' ||
        cell.symbol === 'RING'
      ) {
        relicCount += 1;
      } else if (cell.symbol === 'SCATTER' && scatterCount === 0) {
        scatterCount += 1;
      }
    }
  }

  const solarisHits = Math.min(
    3,
    (orbCount > 0 ? Math.min(2, orbCount) : 0) + (crownCount >= 2 ? 1 : 0),
  );
  const astrolabeHits = Math.min(3, relicCount >= 3 ? Math.floor(relicCount / 3) : 0);
  const eclipseHits = Math.min(
    3,
    (scatterCount > 0 ? Math.min(2, scatterCount) : 0) +
      (outcome.steps.length >= 2 ? 1 : 0) +
      (outcome.steps.length >= 4 ? 1 : 0),
  );

  return {
    solaris: solarisHits,
    astrolabe: astrolabeHits,
    eclipse: eclipseHits,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export interface SolarisRelicGameProps extends GameModuleProps {
  outcomeProvider?: SolarisOutcomeProvider;
}

export function SolarisRelicGame({
  wallet,
  locale,
  onExitToHub,
  onLocaleChange,
  onOpenHistory,
  outcomeProvider: injectedProvider,
}: SolarisRelicGameProps) {
  const isTh = locale === 'th';
  const provider = useMemo(
    () => injectedProvider ?? new SolarisDemoOutcomeProvider({ simulatedLatencyMs: 0 }),
    [injectedProvider],
  );

  const [balance, setBalance] = useState<number>(() => wallet.getSnapshot?.().balance ?? 10000);
  const [betIndex, setBetIndex] = useState<number>(() =>
    Math.max(0, SOLARIS_BET_LEVELS.indexOf(SOLARIS_DEFAULT_BET)),
  );
  const bet = SOLARIS_BET_LEVELS[betIndex] ?? SOLARIS_DEFAULT_BET;
  const [anteBet, setAnteBet] = useState(false);

  const vaultStore = useMemo(
    () => new PerBetGuardianVaultStore('solaris-relic', SOLARIS_GUARDIANS),
    [],
  );
  const [vaults, setVaults] = useState<Record<string, SharedVaultSnapshot>>(() =>
    vaultStore.getVaults(bet),
  );
  const [recentVaultDeltas, setRecentVaultDeltas] = useState<Record<string, number>>({});
  const [vaultPulseNonce, setVaultPulseNonce] = useState(0);
  const [eruptingVaultIds, setEruptingVaultIds] = useState<string[]>([]);
  const eruptTimerRef = useRef<number | null>(null);

  const [isSpinning, setIsSpinning] = useState(false);
  const [winDisplay, setWinDisplay] = useState(0);
  const [globalMult, setGlobalMult] = useState(0);
  const [activeSpinMult, setActiveSpinMult] = useState(1);
  const [anticipationKind, setAnticipationKind] = useState<AnticipationKind | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'win' | 'orb' | 'fs' } | null>(null);

  const [freeSpinsRemaining, setFreeSpinsRemaining] = useState(0);
  const [freeSpinsBonusWin, setFreeSpinsBonusWin] = useState(0);
  const isFreeSpins = freeSpinsRemaining > 0;

  const [turbo, setTurbo] = useState(false);
  const [autoRemaining, setAutoRemaining] = useState(0);
  const [shakeClass, setShakeClass] = useState<'' | 'solaris-shake-sm' | 'solaris-shake-lg'>('');

  const [celebration, setCelebration] = useState<{
    tier: 'BIG' | 'MEGA' | 'EUPHORIA';
    amount: number;
    appliedMultiplier: number;
  } | null>(null);

  const [paytableOpen, setPaytableOpen] = useState(false);
  const [directorOpen, setDirectorOpen] = useState(false);
  const [buyDialogOpen, setBuyDialogOpen] = useState(false);
  const [queuedTrigger, setQueuedTrigger] = useState<SolarisDirectorTrigger | null>(null);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<SolarisAudioState>(() => solarisAudio.getState());

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const reelsRef = useRef<HTMLDivElement | null>(null);
  const arenaCtrlRef = useRef<SolarisDeityArena | null>(null);
  const reelsCtrlRef = useRef<SolarisReelsController | null>(null);
  const backdropFwRef = useRef<FireworksCanvasHandle | null>(null);

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const fastStopRef = useRef(false);
  const turboRef = useRef(turbo);
  turboRef.current = turbo;
  const freeSpinsRef = useRef(freeSpinsRemaining);
  freeSpinsRef.current = freeSpinsRemaining;
  const globalMultRef = useRef(globalMult);
  globalMultRef.current = globalMult;
  const anteRef = useRef(anteBet);
  anteRef.current = anteBet;
  const queuedTriggerRef = useRef(queuedTrigger);
  queuedTriggerRef.current = queuedTrigger;

  const paytableDialogRef = useModalDialog(paytableOpen, () => setPaytableOpen(false));
  const buyDialogRef = useModalDialog(buyDialogOpen, () => setBuyDialogOpen(false));

  useEffect(() => {
    mountedRef.current = true;
    void loadSolarisSymbolTextures();
    solarisAudio.startMusic();

    const unsubWallet = wallet.subscribe?.((snap) => {
      if (mountedRef.current) setBalance(snap.balance);
    });
    const unsubAudio = solarisAudio.subscribeState((st) => {
      if (mountedRef.current) setAudioState(st);
    });

    if (arenaRef.current) {
      arenaCtrlRef.current = new SolarisDeityArena(arenaRef.current);
    }
    if (reelsRef.current) {
      reelsCtrlRef.current = new SolarisReelsController(reelsRef.current, INITIAL_SOLARIS_GRID);
    }

    return () => {
      mountedRef.current = false;
      unsubWallet?.();
      unsubAudio();
      solarisAudio.stopMusic();
      arenaCtrlRef.current?.destroy();
      arenaCtrlRef.current = null;
      reelsCtrlRef.current?.destroy();
      reelsCtrlRef.current = null;
      if (eruptTimerRef.current !== null) {
        window.clearTimeout(eruptTimerRef.current);
      }
    };
  }, [wallet]);

  // Sync per-bet celestial guardian vaults whenever bet level changes
  useEffect(() => {
    setVaults(vaultStore.getVaults(bet));
    setRecentVaultDeltas({});
    setEruptingVaultIds([]);
  }, [bet, vaultStore]);

  useEffect(() => {
    solarisAudio.setEclipseMode(isFreeSpins);
    arenaCtrlRef.current?.setMood(isFreeSpins ? 'eclipse' : 'idle', isFreeSpins);
    reelsCtrlRef.current?.setEclipseMode(isFreeSpins);
  }, [isFreeSpins]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setDirectorOpen((prev) => !prev);
        return;
      }
      if (e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        let nextVaults = vaultStore.getVaults(bet);
        const demoDeltas: Record<string, number> = {};
        for (const cfg of SOLARIS_GUARDIANS) {
          nextVaults = vaultStore.forceSetStage(bet, cfg.id, cfg.target - 1);
          demoDeltas[cfg.id] = 2;
        }
        setVaults(nextVaults);
        setRecentVaultDeltas(demoDeltas);
        setVaultPulseNonce((n) => n + 1);
        setToast({
          text: isTh
            ? 'คลังเทพสุริยะทั้ง 3 เต็มเปี่ยมพร้อมระเบิด!'
            : 'ALL 3 CELESTIAL VAULTS OVERFLOWING!',
          tone: 'orb',
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bet, isTh, vaultStore]);

  const triggerShake = useCallback((size: 'sm' | 'lg') => {
    setShakeClass(size === 'lg' ? 'solaris-shake-lg' : 'solaris-shake-sm');
    window.setTimeout(() => {
      if (mountedRef.current) setShakeClass('');
    }, size === 'lg' ? 480 : 280);
  }, []);

  const runSpin = useCallback(
    async (opts?: { forcedTrigger?: SolarisDirectorTrigger; fromBuyFeature?: boolean }) => {
      if (spinningRef.current) {
        fastStopRef.current = true;
        return;
      }

      void solarisAudio.unlock();
      setAlertMessage(null);
      setCelebration(null);
      setToast(null);
      setAnticipationKind(null);

      const isFsSpin = freeSpinsRef.current > 0 && !opts?.fromBuyFeature;
      const activeAnte = !isFsSpin && anteRef.current;
      const debitCost = isFsSpin ? 0 : getSolarisEffectiveBet(bet, activeAnte);

      if (debitCost > 0) {
        try {
          const debitTx = await wallet.debit(debitCost, {
            gameId: 'solaris-relic',
            reason: activeAnte ? 'SOLAR_BOOST' : 'SPIN',
          });
          if (mountedRef.current) setBalance(debitTx.balanceAfter);
        } catch (err) {
          if (err instanceof InsufficientFundsError) {
            setAutoRemaining(0);
            setAlertMessage(
              isTh
                ? 'เครดิตไม่พอ — กดปุ่ม + เพื่อเติมเครดิตเดโมฟรี'
                : 'Insufficient credits — tap + to top up free demo credits.',
            );
          }
          return;
        }
      }

      spinningRef.current = true;
      fastStopRef.current = false;
      setIsSpinning(true);
      setWinDisplay(0);
      setActiveSpinMult(isFsSpin ? Math.max(1, globalMultRef.current) : 1);

      if (isFsSpin) {
        setFreeSpinsRemaining((prev) => Math.max(0, prev - 1));
      }

      const activeTrigger = opts?.forcedTrigger ?? queuedTriggerRef.current ?? undefined;
      if (queuedTriggerRef.current) setQueuedTrigger(null);

      solarisAudio.playSpinWhoosh();
      triggerHaptic('tap');
      arenaCtrlRef.current?.setMood('spin', isFsSpin);
      reelsCtrlRef.current?.startSpin();

      const outcome = await provider.resolveSpin({
        bet,
        anteBet: activeAnte,
        isFreeSpin: isFsSpin,
        globalMultiplierBefore: isFsSpin ? globalMultRef.current : 0,
        salesTrigger: activeTrigger,
      });

      if (!mountedRef.current) return;

      const isFast = () => turboRef.current || fastStopRef.current;
      const abortCheck = () => !mountedRef.current || fastStopRef.current;
      await sleep(isFast() ? 150 : 320);

      // 6-Reel Landing with Slow-Mo Anticipation on 3+ Scatters OR Major Win / x50+ Orb!
      let landedScatters = 0;
      const isMajorOutcome =
        outcome.winTier === 'BIG' ||
        outcome.winTier === 'MEGA' ||
        outcome.winTier === 'EUPHORIA';
      const hasHugeOrb = outcome.orbsLanded.some((o) => o.value >= 50);

      for (let col = 0; col < SOLARIS_COLS; col++) {
        if (!mountedRef.current) return;
        const scatterTease = landedScatters >= 3 && col >= 3;
        const bigWinTease =
          !scatterTease && col === SOLARIS_COLS - 1 && (isMajorOutcome || hasHugeOrb);
        const shouldTease = (scatterTease || bigWinTease) && !fastStopRef.current;

        if (shouldTease) {
          const kind: AnticipationKind = scatterTease ? 'scatter' : 'bigWin';
          const teaseMs = turboRef.current ? 460 : 1200;
          setAnticipationKind(kind);
          reelsCtrlRef.current?.setAnticipationCol(col, teaseMs / 1000, kind);
          arenaCtrlRef.current?.setMood('anticipation', isFsSpin);
          solarisAudio.startAnticipationRiser(teaseMs / 1000);
          triggerHaptic('combo');

          await cancellableSleep(teaseMs, abortCheck);
          if (!mountedRef.current) return;
        }

        const colCells = outcome.initialGrid[col];
        const colHasScatter = colCells.some((c) => c.symbol === 'SCATTER');
        const colHasOrb = colCells.some((c) => c.symbol === 'ORB');
        if (shouldTease) {
          const hit = scatterTease ? colHasScatter : true;
          solarisAudio.stopAnticipationRiser(hit);
          if (hit) triggerShake('sm');
        }
        if (colHasScatter) landedScatters += 1;

        reelsCtrlRef.current?.stopColumn(col, colCells);
        solarisAudio.playReelStop(col, colHasScatter || colHasOrb);
        triggerHaptic('reelStop');

        if (!isFast() && !shouldTease) {
          await sleep(95);
        } else if (col < SOLARIS_COLS - 1 && !shouldTease) {
          await sleep(28);
        }
      }

      setAnticipationKind(null);
      reelsCtrlRef.current?.setAnticipationCol(null);
      solarisAudio.stopAnticipationRiser();
      await sleep(isFast() ? 100 : 190);

      // Play Pay-Anywhere 8+ Cluster Tumbles!
      let runningRaw = 0;
      for (let sIdx = 0; sIdx < outcome.steps.length; sIdx++) {
        if (!mountedRef.current) return;
        const step = outcome.steps[sIdx];
        reelsCtrlRef.current?.highlightClusterWins(step.wins);
        solarisAudio.playClusterPop(sIdx);
        triggerHaptic('combo');

        runningRaw += step.stepWin;
        setWinDisplay(runningRaw);
        const topWin = step.wins[0];
        setToast({
          text: topWin
            ? `${topWin.count}× ${topWin.symbol} · +${formatCredits(step.stepWin)}`
            : `+${formatCredits(step.stepWin)}`,
          tone: 'win',
        });

        await sleep(isFast() ? 310 : 580);
        if (!mountedRef.current) return;

        reelsCtrlRef.current?.shatterRemoved(step.removedPositions);
        await sleep(isFast() ? 180 : 310);
        if (!mountedRef.current) return;

        reelsCtrlRef.current?.applyTumbleDrop(step.gridAfter);
        await sleep(isFast() ? 180 : 320);
      }

      if (!mountedRef.current) return;

      // SOLARIS MULTIPLIER ORB BLAST! (3D Deity slams lightning + ElevenLabs Voiceover!)
      if (outcome.rawTumbleWin > 0 && outcome.orbsLanded.length > 0) {
        const hasBigOrb = outcome.orbsLanded.some((o) => o.value >= 25) || outcome.appliedMultiplier >= 25;
        arenaCtrlRef.current?.triggerSolarBlast();
        reelsCtrlRef.current?.fireOrbLightningShow(outcome.orbsLanded);
        solarisAudio.playSolarLightning(hasBigOrb);
        triggerShake('lg');
        triggerHaptic('big');

        setActiveSpinMult(outcome.appliedMultiplier);
        if (isFsSpin) {
          setGlobalMult(outcome.globalMultiplierAfter);
        }
        setWinDisplay(outcome.totalWin);
        setToast({
          text: isTh
            ? `ลูกแก้วสุริยะ ×${outcome.appliedMultiplier} · รับ ${formatCredits(outcome.totalWin)}!`
            : `SOLARIS ORB ×${outcome.appliedMultiplier} · ${formatCredits(outcome.totalWin)}!`,
          tone: 'orb',
        });
        await sleep(isFast() ? 420 : 880);
      } else if (outcome.totalWin > 0) {
        setWinDisplay(outcome.totalWin);
      }

      if (!mountedRef.current) return;

      // Commit honest per-bet 3-Guardian celestial treasure vault progress
      const vaultCommit = vaultStore.commitRound(
        bet,
        extractSolarisVaultHits(outcome),
        outcome.spinId,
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
          const vaultCreditTx = await wallet.credit(vaultBonusWin, {
            gameId: 'solaris-relic',
            roundId: `${outcome.spinId}:vault`,
            reason: 'guardian-vault-bonus',
          });
          if (mountedRef.current) setBalance(vaultCreditTx.balanceAfter);
          if (isFsSpin) setFreeSpinsBonusWin((prev) => prev + vaultBonusWin);
        }

        const triggeredNames = vaultCommit.triggeredIds
          .map((id) => {
            const cfg = SOLARIS_GUARDIANS.find((g) => g.id === id);
            return cfg ? (isTh ? cfg.nameTh : cfg.nameEn) : id;
          })
          .join(' + ');

        arenaCtrlRef.current?.triggerSolarBlast();
        reelsCtrlRef.current?.triggerCoinCelebration(
          vaultCommit.synergyTier === 'TRIPLE' ? 42 : 24,
        );
        backdropFwRef.current?.launchSalvo(
          vaultCommit.synergyTier === 'TRIPLE' ? 'euphoria' : 'mega',
        );
        if (vaultCommit.synergyTier === 'SOLO') {
          solarisAudio.playSolarLightning(true);
        } else {
          solarisAudio.playGrandWinCelebration(vaultCommit.synergyTier === 'TRIPLE');
        }
        triggerShake('lg');
        triggerHaptic('big');
        setToast({
          text: isTh
            ? `คลัง ${triggeredNames} ระเบิด! +${formatCredits(vaultBonusWin)}`
            : `${triggeredNames} VAULT ERUPTION! +${formatCredits(vaultBonusWin)}`,
          tone: 'orb',
        });
      }

      // Credit unified Virtual Wallet
      const combinedWin = Math.round((outcome.totalWin + vaultBonusWin) * 100) / 100;
      if (outcome.totalWin > 0) {
        setWinDisplay(combinedWin);
        const creditTx = await wallet.credit(outcome.totalWin, {
          gameId: 'solaris-relic',
          roundId: outcome.spinId,
        });
        if (mountedRef.current) setBalance(creditTx.balanceAfter);
        if (isFsSpin) setFreeSpinsBonusWin((prev) => prev + outcome.totalWin);
      } else if (vaultBonusWin > 0) {
        setWinDisplay(vaultBonusWin);
      }

      void wallet.recordSpin?.({
        id: outcome.spinId,
        gameId: 'solaris-relic',
        timestamp: Date.now(),
        bet: outcome.effectiveCost,
        totalWin: outcome.totalWin,
        maxMultiplier: outcome.appliedMultiplier,
        winTier: outcome.winTier,
        triggeredFreeSpins: outcome.freeSpinsAwarded > 0,
      });

      // Handle Eclipse Free Spins Trigger / Retrigger!
      if (outcome.freeSpinsAwarded > 0) {
        setFreeSpinsRemaining((prev) => prev + outcome.freeSpinsAwarded);
        if (!isFsSpin) {
          setFreeSpinsBonusWin(0);
          setGlobalMult(0);
        }
        arenaCtrlRef.current?.triggerSolarBlast();
        reelsCtrlRef.current?.triggerCoinCelebration(36);
        backdropFwRef.current?.launchSalvo('freeSpins');
        solarisAudio.playFreeSpinsAwaken();
        triggerShake('lg');
        setToast({
          text: isTh
            ? `ประตูสุริยุปราคา ×${outcome.scatterCount} · รับ ${outcome.freeSpinsAwarded} ฟรีสปิน!`
            : `ECLIPSE GATE ×${outcome.scatterCount} · +${outcome.freeSpinsAwarded} FREE SPINS!`,
          tone: 'fs',
        });
      }

      // Reset persistent global multiplier once the final Free Spin concludes
      if (isFsSpin && freeSpinsRef.current <= 1 && outcome.freeSpinsAwarded === 0) {
        window.setTimeout(() => {
          if (mountedRef.current && freeSpinsRef.current === 0) {
            setGlobalMult(0);
          }
        }, 1200);
      }

      // Major Win Celebration Overlay with brief slow-mo breath
      if (
        outcome.winTier === 'BIG' ||
        outcome.winTier === 'MEGA' ||
        outcome.winTier === 'EUPHORIA'
      ) {
        if (!isFast()) {
          await sleep(260);
          if (!mountedRef.current) return;
        }
        const isGrand = outcome.winTier === 'EUPHORIA';
        solarisAudio.playGrandWinCelebration(isGrand);
        arenaCtrlRef.current?.triggerSolarBlast();
        reelsCtrlRef.current?.triggerCoinCelebration(isGrand ? 46 : 26);
        backdropFwRef.current?.launchSalvo(isGrand ? 'euphoria' : 'mega');
        triggerShake('lg');
        triggerHaptic(isGrand ? 'euphoria' : 'mega');
        setCelebration({
          tier: outcome.winTier,
          amount: outcome.totalWin,
          appliedMultiplier: outcome.appliedMultiplier,
        });
      } else {
        arenaCtrlRef.current?.setMood(isFsSpin ? 'eclipse' : 'idle', isFsSpin);
      }

      spinningRef.current = false;
      setIsSpinning(false);
    },
    [bet, isTh, provider, triggerShake, vaultStore, wallet],
  );

  // Auto-spin & Eclipse Free Spins auto-advance
  useEffect(() => {
    if (isSpinning || celebration) return;

    if (freeSpinsRemaining > 0) {
      const id = window.setTimeout(() => void runSpin(), turbo ? 540 : 960);
      return () => window.clearTimeout(id);
    }

    if (autoRemaining > 0) {
      const id = window.setTimeout(() => {
        setAutoRemaining((prev) => Math.max(0, prev - 1));
        void runSpin();
      }, turbo ? 480 : 880);
      return () => window.clearTimeout(id);
    }
  }, [autoRemaining, celebration, freeSpinsRemaining, isSpinning, runSpin, turbo]);

  const handleConfirmBuyFeature = async () => {
    const cost = getSolarisBuyFeatureCost(bet);
    setBuyDialogOpen(false);
    void solarisAudio.unlock();
    try {
      const tx = await wallet.debit(cost, { gameId: 'solaris-relic', reason: 'ECLIPSE_PASS' });
      if (mountedRef.current) setBalance(tx.balanceAfter);
      void runSpin({ forcedTrigger: 'ECLIPSE_FREE_SPINS', fromBuyFeature: true });
    } catch (err) {
      if (err instanceof InsufficientFundsError) {
        setAlertMessage(
          isTh
            ? 'เครดิตไม่พอสำหรับซื้อ Eclipse Pass — กด + เติมเครดิตเดโม'
            : 'Insufficient credits for Eclipse Pass — tap + to top up demo credits.',
        );
      }
    }
  };

  const handleTopUp = () => {
    void wallet.topUpDemo(5000);
    setAlertMessage(null);
  };

  const effectiveBet = getSolarisEffectiveBet(bet, anteBet && !isFreeSpins);
  const buyCost = getSolarisBuyFeatureCost(bet);

  return (
    <div
      className={`solaris-stage-page${isFreeSpins ? ' is-eclipse' : ''}`}
      style={{ backgroundImage: `url(${SOLARIS_BACKDROP_IMG})` }}
    >
      <div className="solaris-backdrop-scrim" aria-hidden="true" />
      <FireworksCanvas ref={backdropFwRef} className="solaris-backdrop-fw" />

      <div className={`solaris-cabinet${shakeClass ? ` ${shakeClass}` : ''}`}>
        {/* Top Astral Header */}
        <header className="solaris-topbar">
          <div className="solaris-topbar-left">
            {onExitToHub && (
              <button
                type="button"
                className="solaris-nav-btn"
                onClick={onExitToHub}
                aria-label={isTh ? 'กลับหน้ารวมเกม' : 'Back to Arcade Hub'}
              >
                <ArrowLeftIcon size={15} />
                <span>HUB</span>
              </button>
            )}
            <span className="solaris-brand-title">SOLARIS RELIC</span>
          </div>

          <div className="solaris-topbar-actions">
            <button
              type="button"
              className={`solaris-top-btn${!audioState.isMuted ? ' is-live' : ''}`}
              onClick={() => solarisAudio.toggleMute()}
              aria-label={audioState.isMuted ? 'Unmute audio' : 'Mute audio'}
            >
              {audioState.isMuted ? <MuteIcon size={15} /> : <VolumeIcon size={15} />}
            </button>

            {onLocaleChange && (
              <button
                type="button"
                className="solaris-top-btn"
                onClick={() => onLocaleChange(locale === 'en' ? 'th' : 'en')}
                aria-label="Toggle language"
              >
                <GlobeIcon size={14} />
                <span className="tnum">{locale === 'en' ? 'TH' : 'EN'}</span>
              </button>
            )}

            <button
              type="button"
              className={`solaris-top-btn${directorOpen || queuedTrigger ? ' is-armed' : ''}`}
              onClick={() => setDirectorOpen((v) => !v)}
              aria-label="Director demo triggers"
              title="Sales Director (Shift+D)"
            >
              <SlidersIcon size={15} />
            </button>

            {onOpenHistory && (
              <button
                type="button"
                className="solaris-top-btn"
                onClick={onOpenHistory}
                aria-label="Spin history"
              >
                <HistoryIcon size={15} />
              </button>
            )}
          </div>
        </header>

        {/* Discreet Sales Director Panel */}
        {directorOpen && (
          <aside className="solaris-director" aria-label="Sales Director Demo Triggers">
            <div className="solaris-director-head">
              <div>
                <span className="solaris-director-eyebrow tnum">SHIFT+D · MAGNIFIC 3D + ELEVENLABS</span>
                <h3 className="solaris-director-title">
                  {isTh ? 'DIRECTOR · คิวโชว์พลังสุริยะ' : 'DIRECTOR · SOLARIS SHOWCASE'}
                </h3>
              </div>
              <button
                type="button"
                className="solaris-icon-close"
                onClick={() => setDirectorOpen(false)}
                aria-label="Close director"
              >
                <CloseIcon size={16} />
              </button>
            </div>
            <div className="solaris-director-grid">
              {(
                [
                  {
                    id: 'ORB_500X',
                    en: 'MULTIPLIER ×500 BLAST',
                    th: 'ระเบิดลูกแก้ว ×500 + เสียงพากย์',
                    descEn: '10 Crowns + ×500 Orb + ElevenLabs Voice!',
                    descTh: 'มงกุฎ 10 ชิ้น + ลูกแก้ว ×500 + เสียงสุริยเทพ!',
                  },
                  {
                    id: 'MEGA_TUMBLE',
                    en: 'DUAL TUMBLE + ORBS',
                    th: 'คอมโบแตกคู่ + ลูกแก้วคูณซ้อน',
                    descEn: 'Dual cluster cascade + ×15 & ×50 Orbs',
                    descTh: 'แตกไหลหลายรอบพร้อมลูกแก้ว ×15 และ ×50',
                  },
                  {
                    id: 'ECLIPSE_FREE_SPINS',
                    en: '15 ECLIPSE FREE SPINS',
                    th: 'เข้า 15 ฟรีสปินสุริยุปราคา',
                    descEn: '4 Scatters (Slow-Mo Tease) + Persistent Mult',
                    descTh: 'ประตูสุริยะ 4 ชิ้น (สโลว์ลุ้น) ตัวคูณสะสมไม่รีเซ็ต',
                  },
                  {
                    id: 'SOLARIS_JACKPOT',
                    en: 'SOLARIS EMPEROR WIN',
                    th: 'แจ็คพอตจักรพรรดิสุริยะ',
                    descEn: '13+ Crowns + ×175 Orbs + Grand Voiceover',
                    descTh: 'มงกุฎ 13+ ชิ้น + ตัวคูณ ×175 + ฝนเหรียญ',
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="solaris-director-btn"
                  onClick={() => {
                    setDirectorOpen(false);
                    void runSpin({ forcedTrigger: item.id });
                  }}
                >
                  <span className="solaris-director-name">{isTh ? item.th : item.en}</span>
                  <span className="solaris-director-desc">{isTh ? item.descTh : item.descEn}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="solaris-director-show-btn"
              onClick={() => {
                void solarisAudio.unlock();
                arenaCtrlRef.current?.triggerSolarBlast();
                reelsCtrlRef.current?.triggerCoinCelebration(40);
                backdropFwRef.current?.launchSalvo('euphoria');
                solarisAudio.playSolarLightning(true);
              }}
            >
              <SparklesIcon size={14} />
              <span>
                {isTh
                  ? 'ยิงสายฟ้าสุริยเทพ + เสียงพากย์ "MULTIPLIER ×500!" ทันที'
                  : 'FIRE 3D SOLARIS BLAST + "MULTIPLIER ×500!" VOICE'}
              </span>
            </button>
          </aside>
        )}

        {/* Hero 3D Rigged Solaris Sun-God Arena (Three.js GLB over Empty Sky Temple!) */}
        <div
          className="solaris-arena-wrap"
          style={{ backgroundImage: `url(${SOLARIS_ARENA_BG})` }}
        >
          <div ref={arenaRef} className="solaris-arena-canvas" />
          <div className="solaris-arena-hud">
            <span className="solaris-hud-chip tnum">
              {isFreeSpins ? `ECLIPSE FS · ${freeSpinsRemaining} LEFT` : '6×5 · PAY ANYWHERE'}
            </span>
            <span className="solaris-hud-chip solaris-hud-chip--gold tnum">
              {isFreeSpins
                ? `TOTAL ×${Math.max(1, globalMult)}`
                : activeSpinMult > 1
                  ? `ORB ×${activeSpinMult}`
                  : 'MAX ×500 ORB'}
            </span>
          </div>
        </div>

        {/* 3-Guardian Per-Bet Celestial Growing Treasure Mound Dock */}
        <TreasurePileDock
          compact
          configs={SOLARIS_GUARDIANS}
          vaults={vaults}
          recentDeltas={recentVaultDeltas}
          pulseNonce={vaultPulseNonce}
          eruptingIds={eruptingVaultIds}
          locale={locale}
          themeAccent={isFreeSpins ? '#00F0FF' : '#F0B232'}
          className="solaris-vault-dock"
        />

        {/* Live Eclipse Multiplier & Tumble Callout Strip */}
        <div className={`solaris-status-bar${isFreeSpins ? ' is-eclipse' : ''}`}>
          <span className="solaris-status-pill tnum">
            {isFreeSpins
              ? `${isTh ? 'ตัวคูณสะสม' : 'GLOBAL MULT'} ×${Math.max(1, globalMult)}`
              : isTh
                ? '8+ ช่องตรงไหนก็ได้ชนะ!'
                : '8+ ANYWHERE PAYS!'}
          </span>
          <span className={`solaris-status-msg${toast ? ` tone-${toast.tone}` : ''} tnum`}>
            {toast
              ? toast.text
              : isFreeSpins
                ? `${isTh ? 'โบนัสรวม' : 'BONUS'} ${formatCredits(freeSpinsBonusWin)}`
                : '96.6% RTP · 3D + VO'}
          </span>
        </div>

        {/* 100% GPU PixiJS v8 6x5 Pay-Anywhere Reel Board */}
        <div className={`solaris-reels-bezel${isFreeSpins ? ' is-eclipse' : ''}`}>
          <div ref={reelsRef} className="solaris-reels-canvas" />
          {anticipationKind && (
            <div
              className={`pulse-tease-banner pulse-tease-banner--${anticipationKind}`}
              role="status"
            >
              <span className="pulse-tease-dot" aria-hidden="true" />
              <span>{getAnticipationLabel(anticipationKind, locale)}</span>
            </div>
          )}

          {celebration && (
            <div
              className="solaris-win-overlay"
              role="status"
              aria-live="assertive"
              onClick={() => setCelebration(null)}
            >
              <div className="solaris-win-card">
                <span className="solaris-win-badge tnum">
                  {celebration.appliedMultiplier > 1
                    ? `SOLARIS ORB ×${celebration.appliedMultiplier}`
                    : 'PAY ANYWHERE'}
                </span>
                <h2 className="solaris-win-title">
                  {celebration.tier === 'EUPHORIA'
                    ? 'SOLARIS EMPEROR'
                    : celebration.tier === 'MEGA'
                      ? 'MEGA CELESTIAL'
                      : 'BIG SOLAR WIN'}
                </h2>
                <div className="solaris-win-amount tnum">{formatCredits(celebration.amount)}</div>
                <span className="solaris-win-hint">
                  {isTh ? 'แตะเพื่อเล่นต่อ' : 'TAP TO CONTINUE'}
                </span>
              </div>
            </div>
          )}
        </div>

        {alertMessage && (
          <div className="solaris-alert-bar" role="alert">
            <span>{alertMessage}</span>
            <button type="button" onClick={handleTopUp}>
              +5,000
            </button>
          </div>
        )}

        {/* Control Deck: Ante Bet + Eclipse Pass 100x + Flat Telemetry + Spin */}
        <section className="solaris-deck" aria-label="Game controls">
          <div className="solaris-feature-strip">
            <button
              type="button"
              className={`solaris-ante-btn${anteBet ? ' is-active' : ''}`}
              disabled={isSpinning || isFreeSpins}
              onClick={() => setAnteBet((v) => !v)}
              aria-pressed={anteBet}
            >
              <span className="solaris-ante-title">
                <SparklesIcon size={13} />
                <span>SOLAR BOOST +25%</span>
              </span>
              <span className="solaris-ante-sub tnum">
                {anteBet
                  ? isTh
                    ? 'โอกาสเข้าฟรีสปิน 2× · เปิด'
                    : '2× SCATTER · ON'
                  : isTh
                    ? 'โอกาสเข้าฟรีสปิน 2×'
                    : '2× SCATTER CHANCE'}
              </span>
            </button>

            <button
              type="button"
              className="solaris-buy-btn"
              disabled={isSpinning || isFreeSpins}
              onClick={() => setBuyDialogOpen(true)}
            >
              <span className="solaris-buy-label">
                {isTh
                  ? `ซื้อฟรีสปิน ${SOLARIS_BUY_FEATURE_MULTIPLIER}×`
                  : `ECLIPSE PASS ${SOLARIS_BUY_FEATURE_MULTIPLIER}×`}
              </span>
              <span className="solaris-buy-cost tnum">{formatCredits(buyCost)}</span>
            </button>

            <button
              type="button"
              className="solaris-info-btn"
              onClick={() => setPaytableOpen(true)}
              aria-label={isTh ? 'ตารางจ่ายรางวัล' : 'Paytable'}
            >
              <InfoIcon size={16} />
            </button>
          </div>

          <div className="solaris-telemetry-row">
            <div className="solaris-stat">
              <span className="solaris-stat-label">{isTh ? 'เครดิต' : 'BALANCE'}</span>
              <div className="solaris-stat-val-row">
                <span className="solaris-stat-value tnum">{formatCredits(balance)}</span>
                <button
                  type="button"
                  className="solaris-mini-topup"
                  onClick={handleTopUp}
                  aria-label="Top up demo credits"
                >
                  <PlusIcon size={11} />
                </button>
              </div>
            </div>

            <div className="solaris-stat solaris-stat--center">
              <span className="solaris-stat-label">{isTh ? 'รางวัล' : 'WIN'}</span>
              <span className="solaris-stat-value solaris-stat-value--gold tnum">
                {formatCredits(winDisplay)}
              </span>
            </div>

            <div className="solaris-stat solaris-stat--right">
              <span className="solaris-stat-label">
                {anteBet && !isFreeSpins ? (isTh ? 'เดิมพัน (บูสต์)' : 'BET (BOOST)') : isTh ? 'เดิมพัน' : 'BET'}
              </span>
              <span className="solaris-stat-value solaris-stat-value--cyan tnum">
                {formatCredits(effectiveBet)}
              </span>
            </div>
          </div>

          <div className="solaris-spin-row">
            <button
              type="button"
              className={`solaris-side-btn${turbo ? ' is-active' : ''}`}
              onClick={() => setTurbo((v) => !v)}
              aria-pressed={turbo}
            >
              <BoltIcon size={15} />
              <span>{isTh ? 'เทอร์โบ' : 'TURBO'}</span>
            </button>

            <button
              type="button"
              className="solaris-step-btn"
              disabled={betIndex <= 0 || isSpinning || isFreeSpins}
              onClick={() => setBetIndex((i) => Math.max(0, i - 1))}
              aria-label="Decrease bet"
            >
              <MinusIcon size={16} />
            </button>

            <button
              type="button"
              className={`solaris-spin-orb${isSpinning ? ' is-spinning' : ''}${isFreeSpins ? ' is-eclipse' : ''}`}
              onClick={() => void runSpin()}
              aria-label={isSpinning ? 'Stop' : 'Spin'}
            >
              <span className="solaris-spin-ring" aria-hidden="true" />
              <span className="solaris-spin-text">
                {isFreeSpins
                  ? isSpinning
                    ? isTh
                      ? 'หยุด'
                      : 'STOP'
                    : `FS ${freeSpinsRemaining}`
                  : isSpinning
                    ? isTh
                      ? 'หยุด'
                      : 'STOP'
                    : isTh
                      ? 'หมุน'
                      : 'SPIN'}
              </span>
            </button>

            <button
              type="button"
              className="solaris-step-btn"
              disabled={betIndex >= SOLARIS_BET_LEVELS.length - 1 || isSpinning || isFreeSpins}
              onClick={() => setBetIndex((i) => Math.min(SOLARIS_BET_LEVELS.length - 1, i + 1))}
              aria-label="Increase bet"
            >
              <PlusIcon size={16} />
            </button>

            <button
              type="button"
              className={`solaris-side-btn${autoRemaining > 0 ? ' is-active' : ''}`}
              onClick={() => setAutoRemaining((n) => (n > 0 ? 0 : 25))}
            >
              <RepeatIcon size={15} />
              <span className={autoRemaining > 0 ? 'tnum' : undefined}>
                {autoRemaining > 0 ? `${autoRemaining}` : isTh ? 'ออโต้' : 'AUTO'}
              </span>
            </button>
          </div>
        </section>
      </div>

      {/* Native <dialog> Paytable Modal */}
      <dialog ref={paytableDialogRef} className="solaris-modal" aria-label="Solaris Relic Paytable">
        <div className="solaris-modal-shell">
          <header className="solaris-modal-head">
            <div>
              <span className="solaris-modal-code tnum">PLS-004 · 6×5 PAY-ANYWHERE · ×500 ORBS</span>
              <h2 className="solaris-modal-title">
                {isTh ? 'SOLARIS RELIC — ตารางจ่าย & พลังสุริยะ' : 'SOLARIS RELIC — PAYTABLE & RULES'}
              </h2>
            </div>
            <button
              type="button"
              className="solaris-icon-close"
              onClick={() => setPaytableOpen(false)}
              aria-label="Close"
            >
              <CloseIcon size={18} />
            </button>
          </header>
          <div className="solaris-modal-body">
            <p className="solaris-rules-lead">
              {isTh
                ? 'สัญลักษณ์เดียวกันตั้งแต่ 8 ช่องขึ้นไปตรงตำแหน่งใดก็ได้บนกระดาน 6×5 ชนะทันทีและระเบิดไหลต่อ! ลูกแก้วสุริยะ (×2 ถึง ×500) จะรวมตัวคูณระเบิดรางวัลท้ายรอบ และสะสมถาวรไม่รีเซ็ตตลอด 15 ฟรีสปิน!'
                : '8+ matching symbols anywhere on the 6×5 grid win & tumble! Celestial Multiplier Orbs (×2 to ×500) sum together after cascades and stack permanently into the Global Multiplier across 15 Eclipse Free Spins!'}
            </p>
            <div className="solaris-pay-grid">
              {SOLARIS_PAYTABLE_INFO.map((entry) => {
                const img = SOLARIS_SYMBOL_IMAGES[entry.id];
                return (
                  <div key={entry.id} className="solaris-pay-row">
                    <div className="solaris-pay-thumb" style={{ borderColor: entry.accentColor }}>
                      {img ? (
                        <img src={img} alt={entry.nameEn} />
                      ) : (
                        <span className="solaris-gem-dot" style={{ backgroundColor: entry.accentColor }} />
                      )}
                    </div>
                    <div className="solaris-pay-meta">
                      <strong>{isTh ? entry.nameTh : entry.nameEn}</strong>
                      {entry.tier === 'special' ? (
                        <p>{isTh ? entry.descriptionTh : entry.descriptionEn}</p>
                      ) : (
                        <div className="solaris-pay-tiers tnum">
                          <span>8–9: {entry.payouts.low}×</span>
                          <span>10–11: {entry.payouts.mid}×</span>
                          <span>12+: {entry.payouts.high}×</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </dialog>

      {/* Native <dialog> Eclipse Pass 100x Buy Feature */}
      <dialog ref={buyDialogRef} className="solaris-modal solaris-modal--sm">
        <div className="solaris-modal-shell">
          <header className="solaris-modal-head">
            <div>
              <span className="solaris-modal-code tnum">
                ECLIPSE PASS · {SOLARIS_BUY_FEATURE_MULTIPLIER}× BASE BET
              </span>
              <h2 className="solaris-modal-title">
                {isTh ? 'เข้า 15 ฟรีสปินสุริยุปราคาทันที' : 'ENTER 15 ECLIPSE FREE SPINS'}
              </h2>
            </div>
            <button
              type="button"
              className="solaris-icon-close"
              onClick={() => setBuyDialogOpen(false)}
              aria-label="Close"
            >
              <CloseIcon size={18} />
            </button>
          </header>
          <div className="solaris-modal-body">
            <p className="solaris-rules-lead">
              {isTh
                ? 'การันตีประตูสุริยุปราคา 4 ชิ้น รับ 15 ฟรีสปินพร้อมลูกแก้วตัวคูณ ×2–×500 สะสมเข้าตัวคูณรวมถาวรไม่รีเซ็ต!'
                : 'Guarantees 4 Solar Eclipse Scatters awarding 15 Free Spins where every winning Multiplier Orb (×2–×500) stacks permanently into the Global Multiplier!'}
            </p>
            <div className="solaris-dialog-actions">
              <button
                type="button"
                className="solaris-btn-ghost"
                onClick={() => setBuyDialogOpen(false)}
              >
                {isTh ? 'ยกเลิก' : 'CANCEL'}
              </button>
              <button
                type="button"
                className="solaris-btn-gold tnum"
                onClick={() => void handleConfirmBuyFeature()}
              >
                {isTh
                  ? `ซื้อทันที · ${formatCredits(buyCost)}`
                  : `BUY PASS · ${formatCredits(buyCost)}`}
              </button>
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
}
