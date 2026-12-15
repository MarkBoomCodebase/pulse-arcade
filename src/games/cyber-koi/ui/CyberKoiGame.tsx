import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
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
import { formatCredits } from '../../../core/i18n';
import { InsufficientFundsError } from '../../../core/wallet';
import { useModalDialog } from '../../../hub/useModalDialog';
import {
  KOI_BASE_MULTIPLIERS,
  KOI_BET_LEVELS,
  KOI_BUY_FEATURE_MULTIPLIER,
  KOI_COLS,
  KOI_DEFAULT_BET,
  KOI_FS_MULTIPLIERS,
  KoiDemoOutcomeProvider,
  getKoiBuyFeatureCost,
  getKoiEffectiveBet,
} from '../math';
import type {
  KoiCell,
  KoiGridMatrix,
  KoiOutcomeProvider,
  KoiSalesTriggerType,
  KoiSpinOutcome,
  KoiSymbolId,
} from '../types';
import {
  ArrowLeftIcon,
  CloseIcon,
  FireworksCanvas,
  GlobeIcon,
  HistoryIcon,
  MuteIcon,
  SlidersIcon,
  VolumeIcon,
  triggerHaptic,
  type FireworksCanvasHandle,
} from '../../aetherland/vfx';
import { koiAudio, type KoiAudioState } from '../audio';
import {
  KOI_BACKDROP_IMAGE,
  KoiArenaController,
  KoiReelsController,
  preloadKoiAssets,
} from '../pixi';
import { KoiControlDeck } from './KoiControlDeck';
import { KoiDirectorPanel } from './KoiDirectorPanel';
import { KoiPaytableModal } from './KoiPaytableModal';
import { KoiWinOverlay, type MajorKoiWinTier } from './KoiWinOverlay';

function mk(symbol: KoiSymbolId, isGold = false): KoiCell {
  return { symbol, isGold };
}

const INITIAL_KOI_GRID: KoiGridMatrix = [
  [mk('KOI_GOLD'), mk('FAN'), mk('BAMBOO'), mk('COIN')],
  [mk('INGOT', true), mk('KOI_GOLD', true), mk('CIRCLE'), mk('CHAR', true)],
  [mk('SCATTER'), mk('WILD'), mk('INGOT', true), mk('FAN', true)],
  [mk('KOI_GOLD', true), mk('COIN', true), mk('WIND'), mk('BAMBOO', true)],
  [mk('FAN'), mk('INGOT'), mk('KOI_GOLD'), mk('CIRCLE')],
];

const KOI_GUARDIANS: readonly SharedGuardianConfig[] = [
  {
    id: 'gold_koi',
    nameEn: 'GOLD KOI',
    nameTh: 'คาร์ฟทองจักรพรรดิ',
    roleEn: 'Golden Sycee Vault',
    roleTh: 'คลังตำลึงทอง',
    color: '#FFB830',
    brightColor: '#FFE596',
    accentBg: '#231707',
    shapeGlyph: '⬡',
    tokenKind: 'sycee',
    portraitSrc: '/assets/cyber-koi/sym-ingot.jpg',
    target: 15,
    bonusMultiplier: 18,
  },
  {
    id: 'cyan_koi',
    nameEn: 'CYBER KOI',
    nameTh: 'คาร์ฟนีออนฟ้า',
    roleEn: 'Cyber Lotus Vault',
    roleTh: 'คลังบัวนีออน',
    color: '#00F0FF',
    brightColor: '#B0FAFF',
    accentBg: '#07202B',
    shapeGlyph: '✿',
    tokenKind: 'lotus',
    portraitSrc: '/assets/cyber-koi/sym-wild.jpg',
    target: 12,
    bonusMultiplier: 16,
  },
  {
    id: 'sakura_koi',
    nameEn: 'SAKURA KOI',
    nameTh: 'คาร์ฟซากุระ',
    roleEn: 'Lantern Blessing Vault',
    roleTh: 'คลังโคมไฟซากุระ',
    color: '#FF2A85',
    brightColor: '#FF9AC6',
    accentBg: '#260A19',
    shapeGlyph: '◆',
    tokenKind: 'lantern',
    portraitSrc: '/assets/cyber-koi/sym-scatter.jpg',
    target: 18,
    bonusMultiplier: 24,
  },
];

function extractKoiVaultHits(outcome: KoiSpinOutcome): Record<string, number> {
  let goldRaw = 0;
  let cyanRaw = 0;
  let sakuraRaw = 0;

  for (const col of outcome.initialGrid) {
    for (const cell of col) {
      if (cell.isGold || cell.symbol === 'INGOT' || cell.symbol === 'COIN') {
        goldRaw += 1;
      }
      if (cell.symbol === 'WILD' || cell.symbol === 'KOI_GOLD') {
        cyanRaw += 1;
      }
      if (cell.symbol === 'SCATTER' || cell.symbol === 'FAN') {
        sakuraRaw += 1;
      }
    }
  }

  cyanRaw += outcome.goldTransformationsTotal;
  if (outcome.steps.length >= 2) sakuraRaw += 2;

  return {
    gold_koi: goldRaw > 0 ? Math.min(3, Math.ceil(goldRaw / 3)) : 0,
    cyan_koi: cyanRaw > 0 ? Math.min(3, Math.ceil(cyanRaw / 2)) : 0,
    sakura_koi: sakuraRaw > 0 ? Math.min(3, Math.ceil(sakuraRaw / 2)) : 0,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export interface CyberKoiGameProps extends GameModuleProps {
  outcomeProvider?: KoiOutcomeProvider;
}

export function CyberKoiGame({
  wallet,
  locale,
  onExitToHub,
  onLocaleChange,
  onOpenHistory,
  outcomeProvider: injectedProvider,
}: CyberKoiGameProps) {
  const isTh = locale === 'th';
  const provider = useMemo(
    () => injectedProvider ?? new KoiDemoOutcomeProvider({ simulatedLatencyMs: 0 }),
    [injectedProvider],
  );

  const [balance, setBalance] = useState<number>(() => wallet.getSnapshot?.().balance ?? 10000);
  const [betIndex, setBetIndex] = useState<number>(() =>
    Math.max(0, KOI_BET_LEVELS.indexOf(KOI_DEFAULT_BET)),
  );
  const bet = KOI_BET_LEVELS[betIndex] ?? KOI_DEFAULT_BET;
  const [anteBet, setAnteBet] = useState(false);

  const vaultStore = useMemo(
    () => new PerBetGuardianVaultStore('cyber-koi', KOI_GUARDIANS),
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
  const [activeMultIndex, setActiveMultIndex] = useState(0);
  const [anticipationKind, setAnticipationKind] = useState<AnticipationKind | null>(null);
  const [toast, setToast] = useState<{
    text: string;
    tone: 'win' | 'gold' | 'fs';
  } | null>(null);

  const [freeSpinsRemaining, setFreeSpinsRemaining] = useState(0);
  const [freeSpinsBonusWin, setFreeSpinsBonusWin] = useState(0);
  const isFreeSpins = freeSpinsRemaining > 0;

  const [turbo, setTurbo] = useState(false);
  const [autoRemaining, setAutoRemaining] = useState(0);
  const [shakeClass, setShakeClass] = useState<'' | 'koi-shake-sm' | 'koi-shake-lg'>('');

  const [celebration, setCelebration] = useState<{
    tier: MajorKoiWinTier;
    amount: number;
    maxMultiplier: number;
  } | null>(null);

  const [paytableOpen, setPaytableOpen] = useState(false);
  const [directorOpen, setDirectorOpen] = useState(false);
  const [buyDialogOpen, setBuyDialogOpen] = useState(false);
  const [queuedTrigger, setQueuedTrigger] = useState<KoiSalesTriggerType | null>(null);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<KoiAudioState>(() => koiAudio.getState());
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

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const reelsRef = useRef<HTMLDivElement | null>(null);
  const arenaCtrlRef = useRef<KoiArenaController | null>(null);
  const reelsCtrlRef = useRef<KoiReelsController | null>(null);
  const backdropFwRef = useRef<FireworksCanvasHandle | null>(null);

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const fastStopRef = useRef(false);
  const turboRef = useRef(turbo);
  turboRef.current = turbo;
  const freeSpinsRef = useRef(freeSpinsRemaining);
  freeSpinsRef.current = freeSpinsRemaining;
  const anteRef = useRef(anteBet);
  anteRef.current = anteBet;
  const queuedTriggerRef = useRef(queuedTrigger);
  queuedTriggerRef.current = queuedTrigger;

  const buyDialogRef = useModalDialog(buyDialogOpen, () => setBuyDialogOpen(false));

  useEffect(() => {
    mountedRef.current = true;
    void preloadKoiAssets();
    koiAudio.startMusic();

    const unsubWallet = wallet.subscribe?.((snap) => {
      if (mountedRef.current) setBalance(snap.balance);
    });
    const unsubAudio = koiAudio.subscribeState((st) => {
      if (mountedRef.current) setAudioState(st);
    });
    const unsubBeat = koiAudio.subscribeBeat((_step, strength) => {
      arenaCtrlRef.current?.pulseBeat(strength);
    });

    if (arenaRef.current) {
      arenaCtrlRef.current = new KoiArenaController(arenaRef.current);
    }
    if (reelsRef.current) {
      reelsCtrlRef.current = new KoiReelsController(reelsRef.current, INITIAL_KOI_GRID);
    }

    return () => {
      mountedRef.current = false;
      unsubWallet?.();
      unsubAudio();
      unsubBeat();
      koiAudio.stopMusic();
      arenaCtrlRef.current?.destroy();
      arenaCtrlRef.current = null;
      reelsCtrlRef.current?.destroy();
      reelsCtrlRef.current = null;
      if (voTimerRef.current !== null) window.clearTimeout(voTimerRef.current);
      if (eruptTimerRef.current !== null) window.clearTimeout(eruptTimerRef.current);
    };
  }, [wallet]);

  // Sync Per-Bet Guardian Vaults whenever bet changes
  useEffect(() => {
    setVaults(vaultStore.getVaults(bet));
    setRecentDeltas({});
    setEruptingIds([]);
  }, [bet, vaultStore]);

  // Sync Free Spins mode into PixiJS arena, reels, and audio tempo (124 -> 134 BPM)
  useEffect(() => {
    koiAudio.setFreeSpinsMode(isFreeSpins);
    arenaCtrlRef.current?.setMood(isFreeSpins ? 'freeSpins' : 'idle', isFreeSpins);
    reelsCtrlRef.current?.setFreeSpinsMode(isFreeSpins);
  }, [isFreeSpins]);

  // Global Shift+D Director toggle & Shift+F Stage-4 near-full pile showcase
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setDirectorOpen((prev) => !prev);
        return;
      }
      if (e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        vaultStore.forceSetStage(bet, 'gold_koi', 14);
        vaultStore.forceSetStage(bet, 'cyan_koi', 11);
        const nextVaults = vaultStore.forceSetStage(bet, 'sakura_koi', 17);
        setVaults(nextVaults);
        setRecentDeltas({ gold_koi: 1, cyan_koi: 1, sakura_koi: 1 });
        setPulseNonce((n) => n + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bet, vaultStore]);

  const triggerShake = useCallback((size: 'sm' | 'lg') => {
    setShakeClass(size === 'lg' ? 'koi-shake-lg' : 'koi-shake-sm');
    window.setTimeout(() => {
      if (mountedRef.current) setShakeClass('');
    }, size === 'lg' ? 480 : 280);
  }, []);

  const runSpin = useCallback(
    async (opts?: { forcedTrigger?: KoiSalesTriggerType; fromBuyFeature?: boolean }) => {
      if (spinningRef.current) {
        fastStopRef.current = true;
        return;
      }

      void koiAudio.unlock();
      setAlertMessage(null);
      setCelebration(null);
      setToast(null);

      const isFsSpin = freeSpinsRef.current > 0 && !opts?.fromBuyFeature;
      const activeAnte = !isFsSpin && anteRef.current;
      const debitCost = isFsSpin ? 0 : getKoiEffectiveBet(bet, activeAnte);

      if (debitCost > 0) {
        try {
          const debitTx = await wallet.debit(debitCost, {
            gameId: 'cyber-koi',
            reason: activeAnte ? 'ANTE_SPIN' : 'SPIN',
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
      setActiveMultIndex(0);

      if (isFsSpin) {
        setFreeSpinsRemaining((prev) => Math.max(0, prev - 1));
      }

      const activeTrigger = opts?.forcedTrigger ?? queuedTriggerRef.current ?? undefined;
      if (queuedTriggerRef.current) {
        setQueuedTrigger(null);
      }

      koiAudio.playSpinWhoosh();
      triggerHaptic('tap');
      arenaCtrlRef.current?.setMood('spin', isFsSpin);
      reelsCtrlRef.current?.startSpin();

      const outcome = await provider.resolveSpin({
        bet,
        anteBet: activeAnte,
        isFreeSpin: isFsSpin,
        salesTrigger: activeTrigger,
      });

      if (!mountedRef.current) return;

      const isFast = () => turboRef.current || fastStopRef.current;
      await sleep(isFast() ? 160 : 340);

      // Staggered 5-reel stop with PG Soft Slow-Mo Anticipation on 2+ Scatters or Major Win!
      let landedScatters = 0;
      const isMajorOutcome =
        outcome.winTier === 'BIG' ||
        outcome.winTier === 'MEGA' ||
        outcome.winTier === 'EUPHORIA';
      const isGoldRushOutcome = outcome.goldTransformationsTotal >= 3;
      const abortCheck = () => !mountedRef.current || fastStopRef.current;

      for (let col = 0; col < KOI_COLS; col++) {
        if (!mountedRef.current) return;

        const scatterTease = landedScatters >= 2 && col >= 2;
        const bigWinTease = !scatterTease && col === KOI_COLS - 1 && (isMajorOutcome || isGoldRushOutcome);
        const shouldTease = (scatterTease || bigWinTease) && !fastStopRef.current;

        if (shouldTease) {
          const kind: AnticipationKind = scatterTease
            ? 'scatter'
            : isMajorOutcome
              ? 'bigWin'
              : 'goldRush';
          const teaseMs = turboRef.current ? 460 : 1180;
          setAnticipationKind(kind);
          reelsCtrlRef.current?.setAnticipationCol(col, teaseMs / 1000, kind);
          arenaCtrlRef.current?.setMood('goldMorph', isFsSpin);
          koiAudio.startAnticipationRiser(teaseMs / 1000);
          triggerHaptic('combo');

          await cancellableSleep(teaseMs, abortCheck);
          if (!mountedRef.current) return;
        }

        const colCells = outcome.initialGrid[col];
        const colHasScatter = colCells.some((c) => c.symbol === 'SCATTER');
        const colHasGold = colCells.some((c) => c.isGold);
        if (shouldTease) {
          const hit = scatterTease ? colHasScatter : true;
          koiAudio.stopAnticipationRiser(hit);
          if (hit) triggerShake('sm');
        }
        if (colHasScatter) landedScatters += 1;

        reelsCtrlRef.current?.stopColumn(col, colCells);
        koiAudio.playReelStop(col, colHasScatter || colHasGold);
        triggerHaptic('reelStop');

        if (!isFast() && !shouldTease) {
          await sleep(110);
        } else if (col < KOI_COLS - 1 && !shouldTease) {
          await sleep(32);
        }
      }

      setAnticipationKind(null);
      reelsCtrlRef.current?.setAnticipationCol(null);
      koiAudio.stopAnticipationRiser();
      await sleep(isFast() ? 110 : 210);

      // Play every Cascading Ways & Gold-to-Wild Morph step!
      let runningWin = 0;
      for (let sIdx = 0; sIdx < outcome.steps.length; sIdx++) {
        if (!mountedRef.current) return;
        const step = outcome.steps[sIdx];
        const ladder = isFsSpin ? KOI_FS_MULTIPLIERS : KOI_BASE_MULTIPLIERS;
        setActiveMultIndex(Math.min(sIdx, ladder.length - 1));

        const totalWays = step.waysWins.reduce((sum, w) => sum + w.ways, 0);
        reelsCtrlRef.current?.highlightWaysWins(step.waysWins);
        koiAudio.playWaysWin(sIdx);
        triggerHaptic(step.transformedToWilds.length > 0 ? 'big' : 'combo');

        runningWin += step.stepMultipliedWin;
        setWinDisplay(runningWin);
        setToast({
          text: `${totalWays} WAYS · +${formatCredits(step.stepMultipliedWin)} (×${step.multiplier})`,
          tone: 'win',
        });

        await sleep(isFast() ? 320 : 620);
        if (!mountedRef.current) return;

        // Play Gold-Plated -> Cyber Lotus WILD transformation + non-gold shatter!
        reelsCtrlRef.current?.playCascadeAndGoldMorph(
          step.removedPositions,
          step.transformedToWilds,
        );
        if (step.transformedToWilds.length > 0) {
          koiAudio.playGoldMorphChime();
          arenaCtrlRef.current?.triggerGoldMorphShow();
          triggerShake('sm');
          showVoiceCallout(
            isTh ? 'เสียงพากย์เทพธิดาศาลเจ้า' : 'SANCTUARY SPIRIT',
            `CYBER LOTUS WILD ×${step.transformedToWilds.length}!`,
            '#FFB830',
            '#00F0FF',
          );
          setToast({
            text: isTh
              ? `กรอบทองแปลงร่าง WILD ×${step.transformedToWilds.length}!`
              : `GOLD → CYBER WILD ×${step.transformedToWilds.length}!`,
            tone: 'gold',
          });
          await sleep(isFast() ? 320 : 540);
        } else {
          await sleep(isFast() ? 200 : 340);
        }

        if (!mountedRef.current) return;
        reelsCtrlRef.current?.applyCascadeDrop(step.gridAfter);
        await sleep(isFast() ? 190 : 350);
      }

      if (!mountedRef.current) return;

      // Commit Honest Per-Bet 3-Koi Vault Collection
      const vaultHits = extractKoiVaultHits(outcome);
      const vaultCommit = vaultStore.commitRound(bet, vaultHits, outcome.spinId);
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
          setWinDisplay((prev) => Math.round((prev + vaultCommit.bonusWin) * 100) / 100);
          const bonusTx = await wallet.credit(vaultCommit.bonusWin, {
            gameId: 'cyber-koi',
            roundId: `${outcome.spinId}-vault`,
            reason: `guardian-vault-${vaultCommit.synergyTier.toLowerCase()}`,
            totalWin: vaultCommit.bonusWin,
          });
          if (mountedRef.current) setBalance(bonusTx.balanceAfter);
        }
        koiAudio.playMajorCelebration(vaultCommit.synergyTier === 'TRIPLE');
        arenaCtrlRef.current?.triggerCelebration(
          vaultCommit.synergyTier === 'TRIPLE' ? 'grand' : 'major',
        );
        backdropFwRef.current?.launchSalvo(
          vaultCommit.synergyTier === 'TRIPLE' ? 'euphoria' : 'mega',
        );
        triggerShake(vaultCommit.synergyTier === 'TRIPLE' ? 'lg' : 'sm');
        showVoiceCallout(
          isTh
            ? 'คลังปลาคาร์ฟระเบิดโชค!'
            : `${vaultCommit.synergyTier} KOI VAULT ERUPTION!`,
          `+${formatCredits(vaultCommit.bonusWin)}`,
          '#FFB830',
          '#00F0FF',
        );
      }

      // Credit winnings to unified PULSE Virtual Wallet
      if (outcome.totalWin > 0) {
        const creditTx = await wallet.credit(outcome.totalWin, {
          gameId: 'cyber-koi',
          roundId: outcome.spinId,
        });
        if (mountedRef.current) setBalance(creditTx.balanceAfter);
        if (isFsSpin) {
          setFreeSpinsBonusWin((prev) => prev + outcome.totalWin);
        }
      }

      // Record spin into shared history drawer
      void wallet.recordSpin?.({
        id: outcome.spinId,
        gameId: 'cyber-koi',
        timestamp: Date.now(),
        bet: outcome.effectiveCost,
        totalWin: outcome.totalWin,
        maxMultiplier: outcome.maxMultiplierReached,
        winTier: outcome.winTier,
        triggeredFreeSpins: outcome.freeSpinsAwarded > 0,
      });

      // Handle Free Spins Trigger / Retrigger!
      if (outcome.freeSpinsAwarded > 0) {
        setFreeSpinsRemaining((prev) => prev + outcome.freeSpinsAwarded);
        if (!isFsSpin) {
          setFreeSpinsBonusWin(0);
        }
        koiAudio.playFreeSpinsTrigger();
        arenaCtrlRef.current?.triggerCelebration('grand');
        reelsCtrlRef.current?.triggerBoardCelebration(34);
        backdropFwRef.current?.launchSalvo('freeSpins');
        triggerShake('lg');
        showVoiceCallout(
          isTh ? 'บ่อน้ำนีออน · รีล 3 ทอง 100%' : 'NEON POND · 100% GOLD REEL 3',
          'FREE SPINS BLESSING!',
          '#FF2A85',
          '#00F0FF',
        );
        setToast({
          text: isTh
            ? `โคมไฟคู่ ×${outcome.scatterCount} · รับ ${outcome.freeSpinsAwarded} ฟรีสปิน!`
            : `TWIN LANTERNS ×${outcome.scatterCount} · +${outcome.freeSpinsAwarded} FREE SPINS!`,
          tone: 'fs',
        });
      }

      // Major Win Celebration Overlay (brief dramatic slow-mo breath right before explosion!)
      if (
        outcome.winTier === 'BIG' ||
        outcome.winTier === 'MEGA' ||
        outcome.winTier === 'EUPHORIA'
      ) {
        if (!isFast()) {
          await sleep(280);
          if (!mountedRef.current) return;
        }
        const isGrand = outcome.winTier === 'EUPHORIA';
        koiAudio.playMajorCelebration(isGrand);
        arenaCtrlRef.current?.triggerCelebration(isGrand ? 'grand' : 'major');
        reelsCtrlRef.current?.triggerBoardCelebration(isGrand ? 42 : 24);
        backdropFwRef.current?.launchSalvo(isGrand ? 'euphoria' : 'mega');
        triggerShake('lg');
        triggerHaptic(isGrand ? 'euphoria' : 'mega');
        showVoiceCallout(
          isTh ? 'เสียงพากย์เทพธิดาศาลเจ้า' : 'TWIN KOI BLESSING',
          isGrand ? 'FORTUNE OVERFLOWS!' : 'GOLDEN SANCTUARY WIN!',
          '#FFB830',
          '#FF2A85',
        );
        setCelebration({
          tier: outcome.winTier,
          amount: outcome.totalWin,
          maxMultiplier: outcome.maxMultiplierReached,
        });
      } else if (outcome.totalWin > 0) {
        arenaCtrlRef.current?.triggerCelebration('win');
      } else {
        arenaCtrlRef.current?.setMood(isFsSpin ? 'freeSpins' : 'idle', isFsSpin);
      }

      spinningRef.current = false;
      setIsSpinning(false);
    },
    [bet, isTh, provider, showVoiceCallout, triggerShake, vaultStore, wallet],
  );

  // Auto-spin & Free Spins auto-advance loop
  useEffect(() => {
    if (isSpinning || celebration) return;

    if (freeSpinsRemaining > 0) {
      const id = window.setTimeout(() => {
        void runSpin();
      }, turbo ? 520 : 950);
      return () => window.clearTimeout(id);
    }

    if (autoRemaining > 0) {
      const id = window.setTimeout(() => {
        setAutoRemaining((prev) => Math.max(0, prev - 1));
        void runSpin();
      }, turbo ? 460 : 880);
      return () => window.clearTimeout(id);
    }
  }, [autoRemaining, celebration, freeSpinsRemaining, isSpinning, runSpin, turbo]);

  const handleConfirmBuyFeature = async () => {
    const cost = getKoiBuyFeatureCost(bet);
    setBuyDialogOpen(false);
    void koiAudio.unlock();
    try {
      const buyTx = await wallet.debit(cost, {
        gameId: 'cyber-koi',
        reason: 'BUY_FEATURE',
      });
      if (mountedRef.current) setBalance(buyTx.balanceAfter);
      void runSpin({ forcedTrigger: 'FREE_SPINS', fromBuyFeature: true });
    } catch (err) {
      if (err instanceof InsufficientFundsError) {
        setAlertMessage(
          isTh
            ? 'เครดิตไม่พอสำหรับซื้อ Lotus Pass — กดปุ่ม + เติมเครดิตเดโม'
            : 'Insufficient credits for Lotus Pass — tap + to top up demo credits.',
        );
      }
    }
  };

  const handleTopUp = () => {
    void wallet.topUpDemo(5000);
    setAlertMessage(null);
  };

  const handleToggleAudio = () => {
    koiAudio.toggleMute();
  };

  const handleCycleAuto = () => {
    if (autoRemaining > 0) {
      setAutoRemaining(0);
    } else {
      setAutoRemaining(25);
    }
  };

  const multipliers = isFreeSpins ? KOI_FS_MULTIPLIERS : KOI_BASE_MULTIPLIERS;
  const buyCost = getKoiBuyFeatureCost(bet);

  return (
    <div
      className={`koi-stage-page${isFreeSpins ? ' is-freespins' : ''}`}
      style={{ backgroundImage: `url(${KOI_BACKDROP_IMAGE})` }}
    >
      <div className="koi-backdrop-scrim" aria-hidden="true" />
      <FireworksCanvas ref={backdropFwRef} className="koi-backdrop-fireworks" />

      <div className={`koi-cabinet${shakeClass ? ` ${shakeClass}` : ''}`}>
        {/* Compact Sanctuary Header Bar */}
        <header className="koi-topbar">
          <div className="koi-topbar-left">
            {onExitToHub && (
              <button
                type="button"
                className="koi-nav-btn"
                onClick={onExitToHub}
                aria-label={isTh ? 'กลับหน้ารวมเกม' : 'Back to Arcade Hub'}
              >
                <ArrowLeftIcon size={15} />
                <span>HUB</span>
              </button>
            )}
            <div className="koi-brand">
              <span className="koi-brand-title">CYBER KOI</span>
            </div>
          </div>

          <div className="koi-topbar-actions">
            <button
              type="button"
              className={`koi-top-icon-btn${!audioState.isMuted ? ' is-live' : ''}`}
              onClick={handleToggleAudio}
              aria-label={audioState.isMuted ? 'Unmute audio' : 'Mute audio'}
              title={audioState.isMuted ? 'Unmute' : 'Mute'}
            >
              {audioState.isMuted ? <MuteIcon size={15} /> : <VolumeIcon size={15} />}
            </button>

            {onLocaleChange && (
              <button
                type="button"
                className="koi-top-icon-btn"
                onClick={() => onLocaleChange(locale === 'en' ? 'th' : 'en')}
                aria-label="Toggle language"
              >
                <GlobeIcon size={14} />
                <span className="tnum">{locale === 'en' ? 'TH' : 'EN'}</span>
              </button>
            )}

            <button
              type="button"
              className={`koi-top-icon-btn${directorOpen || queuedTrigger ? ' is-armed' : ''}`}
              onClick={() => setDirectorOpen((prev) => !prev)}
              aria-label="Director demo triggers"
              title="Sales Director (Shift+D)"
            >
              <SlidersIcon size={15} />
            </button>

            {onOpenHistory && (
              <button
                type="button"
                className="koi-top-icon-btn"
                onClick={onOpenHistory}
                aria-label="Spin history"
              >
                <HistoryIcon size={15} />
              </button>
            )}
          </div>
        </header>

        {/* Discreet Sales Director Panel */}
        <KoiDirectorPanel
          open={directorOpen}
          locale={locale}
          queuedTrigger={queuedTrigger}
          onClose={() => setDirectorOpen(false)}
          onQueueTrigger={(t) => {
            setQueuedTrigger(t);
            setDirectorOpen(false);
            void runSpin({ forcedTrigger: t });
          }}
          onClearTrigger={() => setQueuedTrigger(null)}
          onTriggerShow={() => {
            void koiAudio.unlock();
            koiAudio.playMajorCelebration(true);
            arenaCtrlRef.current?.triggerCelebration('grand');
            reelsCtrlRef.current?.triggerBoardCelebration(38);
            backdropFwRef.current?.launchSalvo('euphoria');
          }}
        />

        {/* Hero 16:9 Twin Holographic Cyber Koi PixiJS MeshPlane Arena */}
        <div className="koi-arena-wrap">
          <div ref={arenaRef} className="koi-arena-canvas" />
          <div className="koi-arena-hud">
            <span className="koi-hud-chip tnum">
              {isFreeSpins ? '134 BPM · NEON POND' : '124 BPM · 1,024 WAYS'}
            </span>
            {isFreeSpins ? (
              <span className="koi-hud-chip koi-hud-chip--fs tnum">
                FS {freeSpinsRemaining} · {formatCredits(freeSpinsBonusWin)}
              </span>
            ) : (
              <span className="koi-hud-chip koi-hud-chip--gold tnum">96.8% RTP</span>
            )}
          </div>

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

        {/* 3-Koi Per-Bet Growing Treasure Mound Dock */}
        <TreasurePileDock
          compact
          configs={KOI_GUARDIANS}
          vaults={vaults}
          recentDeltas={recentDeltas}
          pulseNonce={pulseNonce}
          eruptingIds={eruptingIds}
          locale={locale}
          themeAccent="#2D6288"
        />

        {/* PG Soft Mahjong-Ways Signature Cascade Multiplier Ribbon */}
        <div className={`koi-mult-ribbon${isFreeSpins ? ' is-freespins' : ''}`}>
          <div className="koi-mult-steps" role="status" aria-label="Cascade Multiplier">
            {multipliers.map((mult, idx) => (
              <span
                key={mult}
                className={`koi-mult-pill tnum${activeMultIndex === idx ? ' is-active' : ''}`}
              >
                ×{mult}
              </span>
            ))}
          </div>
          <div className="koi-mult-status">
            {toast ? (
              <span className={`koi-toast koi-toast--${toast.tone} tnum`}>{toast.text}</span>
            ) : isFreeSpins ? (
              <span className="koi-gold-reel-tag tnum">
                {isTh ? 'รีล 3 กรอบทอง 100%' : 'REEL 3 · 100% GOLD'}
              </span>
            ) : (
              <span className="koi-gold-reel-hint">
                {isTh ? 'กรอบทองชนะ → แปลงเป็น WILD' : 'GOLD WIN → CYBER WILD'}
              </span>
            )}
          </div>
        </div>

        {/* 100% GPU PixiJS v8 5x4 Mahjong-Tile Reel Matrix */}
        <div className={`koi-reels-bezel${isFreeSpins ? ' is-freespins' : ''}`}>
          <div ref={reelsRef} className="koi-reels-canvas" />
          {anticipationKind && (
            <div className={`pulse-tease-banner pulse-tease-banner--${anticipationKind}`} role="status">
              <span className="pulse-tease-dot" aria-hidden="true" />
              <span>{getAnticipationLabel(anticipationKind, locale)}</span>
            </div>
          )}
          {celebration && (
            <KoiWinOverlay
              tier={celebration.tier}
              amount={celebration.amount}
              maxMultiplier={celebration.maxMultiplier}
              locale={locale}
              onDismiss={() => setCelebration(null)}
            />
          )}
        </div>

        {alertMessage && (
          <div className="koi-alert-bar" role="alert">
            <span>{alertMessage}</span>
            <button type="button" onClick={handleTopUp}>
              +5,000
            </button>
          </div>
        )}

        {/* Cockpit Control Deck */}
        <KoiControlDeck
          locale={locale}
          balance={balance}
          bet={bet}
          anteBet={anteBet}
          winDisplay={winDisplay}
          isSpinning={isSpinning}
          isFreeSpins={isFreeSpins}
          freeSpinsRemaining={freeSpinsRemaining}
          turbo={turbo}
          autoRemaining={autoRemaining}
          canDecBet={betIndex > 0}
          canIncBet={betIndex < KOI_BET_LEVELS.length - 1}
          onDecBet={() => setBetIndex((i) => Math.max(0, i - 1))}
          onIncBet={() => setBetIndex((i) => Math.min(KOI_BET_LEVELS.length - 1, i + 1))}
          onToggleAnteBet={() => setAnteBet((v) => !v)}
          onOpenBuyFeature={() => setBuyDialogOpen(true)}
          onOpenPaytable={() => setPaytableOpen(true)}
          onToggleTurbo={() => setTurbo((v) => !v)}
          onCycleAuto={handleCycleAuto}
          onSpinOrStop={() => void runSpin()}
          onTopUp={handleTopUp}
        />
      </div>

      {/* Native <dialog> Paytable Modal */}
      <KoiPaytableModal
        open={paytableOpen}
        locale={locale}
        onClose={() => setPaytableOpen(false)}
      />

      {/* Native <dialog> Lotus Pass Buy Feature Confirmation */}
      <dialog ref={buyDialogRef} className="koi-modal koi-modal--sm">
        <div className="koi-modal-shell">
          <header className="koi-modal-head">
            <div>
              <span className="koi-modal-code tnum">
                LOTUS PASS · {KOI_BUY_FEATURE_MULTIPLIER}× BASE BET
              </span>
              <h2 className="koi-modal-title">
                {isTh ? 'เข้าสู่ฟรีสปินบ่อน้ำนีออนทันที' : 'ENTER NEON POND FREE SPINS'}
              </h2>
            </div>
            <button
              type="button"
              className="koi-icon-close"
              onClick={() => setBuyDialogOpen(false)}
              aria-label="Close"
            >
              <CloseIcon size={18} />
            </button>
          </header>
          <div className="koi-modal-body">
            <p className="koi-buy-dialog-desc">
              {isTh
                ? 'การันตีโคมไฟคู่ 3 ดวง รับ 10 ฟรีสปิน พร้อมตัวคูณคอมโบ x2–x10 และรีล 3 กรอบทอง 100% ทุกตา'
                : 'Guarantees 3 Twin Lantern Scatters awarding 10 Free Spins with x2–x10 cascade multipliers and a 100% Gold-Plated center Reel 3!'}
            </p>
            <div className="koi-buy-dialog-actions">
              <button
                type="button"
                className="koi-btn-ghost"
                onClick={() => setBuyDialogOpen(false)}
              >
                {isTh ? 'ยกเลิก' : 'CANCEL'}
              </button>
              <button
                type="button"
                className="koi-btn-gold tnum"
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
