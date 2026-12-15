import {
  cancellableSleep,
  type AnticipationKind,
} from '../../../core/anticipation';
import { GUARDIAN_IDS } from '../config/guardiansConfig';
import { TRINITY_GRID_COLS } from '../math/paytable';
import type {
  CollectionEvent,
  GuardianId,
  GuardianVaultState,
  TrinitySpeedMode,
  TrinitySpinOutcome,
  TrinityWinTier,
  WaysWin,
} from '../types';
import type { CharacterManager } from './CharacterManager';
import type { TrinityReelBoard } from './TrinityReelBoard';
import { GUARDIAN_HEX_COLOR, TRINITY_COLORS } from './TrinityShaders';

export interface TrinityTimingProfile {
  readonly reelSpinBaseMs: number;
  readonly reelStaggerMs: number;
  readonly anticipationMs: number;
  readonly wildExpandMs: number;
  readonly baseWinHighlightMs: number;
  readonly symbolDetectMs: number;
  readonly trailDurationMs: number;
  readonly trailStaggerMs: number;
  readonly valueUpdateMs: number;
  readonly awakeningMs: number;
  readonly synergyShowMs: number;
  readonly rewardPresentationMs: number;
  readonly resetReturnMs: number;
}

export const TRINITY_TIMING_PROFILES: Readonly<
  Record<TrinitySpeedMode, TrinityTimingProfile>
> = {
  normal: {
    reelSpinBaseMs: 360,
    reelStaggerMs: 145,
    anticipationMs: 1150,
    wildExpandMs: 420,
    baseWinHighlightMs: 560,
    symbolDetectMs: 220,
    trailDurationMs: 520,
    trailStaggerMs: 95,
    valueUpdateMs: 260,
    awakeningMs: 880,
    synergyShowMs: 1120,
    rewardPresentationMs: 920,
    resetReturnMs: 340,
  },
  turbo: {
    reelSpinBaseMs: 155,
    reelStaggerMs: 52,
    anticipationMs: 420,
    wildExpandMs: 210,
    baseWinHighlightMs: 260,
    symbolDetectMs: 100,
    trailDurationMs: 250,
    trailStaggerMs: 45,
    valueUpdateMs: 120,
    awakeningMs: 420,
    synergyShowMs: 520,
    rewardPresentationMs: 420,
    resetReturnMs: 160,
  },
  skip: {
    reelSpinBaseMs: 0,
    reelStaggerMs: 0,
    anticipationMs: 0,
    wildExpandMs: 70,
    baseWinHighlightMs: 90,
    symbolDetectMs: 40,
    trailDurationMs: 0,
    trailStaggerMs: 0,
    valueUpdateMs: 50,
    awakeningMs: 180,
    synergyShowMs: 220,
    rewardPresentationMs: 140,
    resetReturnMs: 60,
  },
};

export interface TrinityAudioDriver {
  playSpinStart(): void;
  playReelStop(colIndex: number, hasSpecial?: boolean): void;
  playWildExpand(): void;
  playWaysWin(winTier?: TrinityWinTier, multiplier?: number): void;
  playCollectionTransfer(guardianId: GuardianId, isDouble?: boolean): void;
  playCollectionArrive(guardianId: GuardianId, isComplete?: boolean): void;
  playGuardianAwakening(triggeredGuardians: GuardianId[]): void;
  playWinTierFanfare(tier: TrinityWinTier): void;
  startAnticipationRiser(durationSec?: number, basePitchHz?: number): void;
  stopAnticipationRiser(hit?: boolean): void;
}

export interface TrinityAnimationCallbacks {
  /** Called when Slow-Mo Anticipation starts or clears (use for bilingual tease banner). */
  onAnticipationChange?: (kind: AnticipationKind | null) => void;
  /** Called right after each reel column lands (`0..4`). */
  onColumnStopped?: (colIndex: number) => void;
  /** Called when Base 243-Ways win is highlighted (never fired on CASE_01 / CASE_04). */
  onBaseWinShown?: (baseWin: number, wins: WaysWin[]) => void;
  /** Called each time a Bezier collection orb lands on its Guardian (live HUD +1/+2 pop!). */
  onCollectionArrive?: (event: CollectionEvent, liveDisplayedCount: number) => void;
  /** Called when 1, 2, or 3 Guardians awaken (use for Broadcast Voiceover Banner + VFX). */
  onGuardianAwakening?: (outcome: TrinitySpinOutcome) => void;
  /** Called during Reward Presentation phase (vault win / Free Spins / jackpot overlay). */
  onRewardPresentation?: (outcome: TrinitySpinOutcome) => void;
  /** Called when post-spin authoritative vaults (including carryover & selective reset) settle. */
  onVaultsSynced?: (vaultsAfter: Record<GuardianId, GuardianVaultState>) => void;
  /** Always called once choreography completes cleanly (normal, turbo, or fast-stop skip). */
  onSequenceComplete?: (outcome: TrinitySpinOutcome) => void;
}

export interface TrinityAnimationDeps {
  reelBoard?: TrinityReelBoard | null;
  characterManager?: CharacterManager | null;
  audio?: TrinityAudioDriver | null;
}

/**
 * Deterministic GDD Millisecond Timeline Choreography Controller for
 * GOLDEN TRINITY FORTUNE (`PLS-008`).
 *
 * Guarantees identical visual end-state synchronization across **Normal**,
 * **Turbo**, and **Skip (`fastStop`)** modes with `<=25ms` cancellable slow-mo
 * anticipation and seamless two-stage Bezier projectile handoffs between
 * `TrinityReelBoard` and `CharacterManager`.
 */
export class AnimationController {
  private reelBoard: TrinityReelBoard | null;
  private characterManager: CharacterManager | null;
  private audio: TrinityAudioDriver | null;

  private speedMode: TrinitySpeedMode = 'normal';
  private activeRunId = 0;
  private running = false;
  private fastStopRequested = false;
  private disposed = false;

  constructor(deps: TrinityAnimationDeps = {}) {
    this.reelBoard = deps.reelBoard ?? null;
    this.characterManager = deps.characterManager ?? null;
    this.audio = deps.audio ?? null;
  }

  public setDeps(deps: TrinityAnimationDeps): void {
    if ('reelBoard' in deps) this.reelBoard = deps.reelBoard ?? null;
    if ('characterManager' in deps) this.characterManager = deps.characterManager ?? null;
    if ('audio' in deps) this.audio = deps.audio ?? null;
  }

  public setSpeedMode(mode: TrinitySpeedMode): void {
    this.speedMode = mode;
  }

  public getSpeedMode(): TrinitySpeedMode {
    return this.speedMode;
  }

  public isRunning(): boolean {
    return this.running;
  }

  /**
   * Immediately accelerates the active spin sequence (`<=25ms` abort on slow-mo sleep)
   * and snap-completes any in-flight Bezier trails without losing deterministic state sync.
   */
  public requestFastStop(): void {
    if (!this.running) return;
    this.fastStopRequested = true;
    this.audio?.stopAnticipationRiser();
    this.reelBoard?.setAnticipationCol(null);
    this.reelBoard?.fastCompleteTrails();
    this.characterManager?.fastCompleteTrails();
  }

  public cancel(): void {
    this.activeRunId += 1;
    this.running = false;
    this.fastStopRequested = false;
    this.audio?.stopAnticipationRiser();
    this.reelBoard?.setAnticipationCol(null);
    this.reelBoard?.getParticles()?.clear();
    this.characterManager?.fastCompleteTrails();
  }

  private isCancelled(runId: number): boolean {
    return this.disposed || this.activeRunId !== runId;
  }

  private shouldFastSkip(runId: number): boolean {
    return this.isCancelled(runId) || this.fastStopRequested || this.speedMode === 'skip';
  }

  private getTiming(): TrinityTimingProfile {
    if (this.fastStopRequested) return TRINITY_TIMING_PROFILES.skip;
    return TRINITY_TIMING_PROFILES[this.speedMode];
  }

  private detectAnticipation(
    col: number,
    scattersSoFar: number,
    outcome: TrinitySpinOutcome,
  ): AnticipationKind | null {
    // 1. 2+ Scatters already landed on previous columns -> classic Free Spins tease!
    if (scattersSoFar >= 2 && col >= 2) {
      return 'scatter';
    }
    // 2. Final reel anticipation on Guardian Awakening or Major Win (BIG / MEGA / EUPHORIA)
    if (col === TRINITY_GRID_COLS - 1) {
      if (outcome.triggeredGuardians.length > 0) {
        return 'goldRush';
      }
      if (
        outcome.winTier === 'BIG' ||
        outcome.winTier === 'MEGA' ||
        outcome.winTier === 'EUPHORIA'
      ) {
        return 'bigWin';
      }
      // Also tease if any Guardian is 1-away before this spin AND a collection symbol landed on col 4
      const hasOneAway = GUARDIAN_IDS.some((id) => {
        const v = outcome.guardiansBefore[id];
        return v && v.targetValue - v.currentCollectionValue === 1;
      });
      if (hasOneAway && outcome.collectionEvents.some((e) => e.col === col)) {
        return 'goldRush';
      }
    }
    return null;
  }

  /**
   * Executes the full GDD visual & audio sequence for a resolved `TrinitySpinOutcome`.
   * Note: callers should invoke `reelBoard.startSpin()` + `audio.playSpinStart()` immediately
   * when the player presses SPIN (before async outcome resolution), or let this method stop
   * and choreograph the settled outcome.
   */
  public async playSpinSequence(
    outcome: TrinitySpinOutcome,
    callbacks?: TrinityAnimationCallbacks,
  ): Promise<void> {
    if (this.disposed) return;

    const runId = ++this.activeRunId;
    this.running = true;
    this.fastStopRequested = this.speedMode === 'skip';

    const doubleRowsByCol = new Map<number, number[]>();
    for (const pos of outcome.doublePositions) {
      const list = doubleRowsByCol.get(pos.col) ?? [];
      list.push(pos.row);
      doubleRowsByCol.set(pos.col, list);
    }

    const colEventsByCol = new Map<number, CollectionEvent[]>();
    for (const ev of outcome.collectionEvents) {
      const list = colEventsByCol.get(ev.col) ?? [];
      list.push(ev);
      colEventsByCol.set(ev.col, list);
    }

    const involvedGuardians = Array.from(
      new Set<GuardianId>(outcome.collectionEvents.map((e) => e.characterId)),
    );

    try {
      // --------------------------------------------------------------------
      // PHASE 1: Sequential 5-Reel Stops + Slow-Mo Anticipation
      // --------------------------------------------------------------------
      const initialTiming = this.getTiming();
      if (!this.shouldFastSkip(runId) && initialTiming.reelSpinBaseMs > 0) {
        await cancellableSleep(initialTiming.reelSpinBaseMs, () => this.shouldFastSkip(runId));
      }
      if (this.isCancelled(runId)) return;

      let scattersLanded = 0;

      for (let col = 0; col < TRINITY_GRID_COLS; col += 1) {
        if (this.isCancelled(runId)) return;

        const colSymbols = outcome.grid[col] ?? ['CROWN', 'INGOT', 'A'];
        const colHasScatter = colSymbols.includes('SCATTER');
        const colHasCol = (colEventsByCol.get(col)?.length ?? 0) > 0;
        const colHasWild = colSymbols.includes('WILD');
        const doubleRows = doubleRowsByCol.get(col);

        const skipNow = this.shouldFastSkip(runId);

        if (!skipNow) {
          const teaseKind = this.detectAnticipation(col, scattersLanded, outcome);
          if (teaseKind) {
            const durMs = this.getTiming().anticipationMs;
            const durSec = durMs / 1000;
            this.reelBoard?.setAnticipationCol(col, durSec, teaseKind);
            this.audio?.startAnticipationRiser(durSec, teaseKind === 'scatter' ? 230 : 195);
            callbacks?.onAnticipationChange?.(teaseKind);

            await cancellableSleep(durMs, () => this.shouldFastSkip(runId));
            if (this.isCancelled(runId)) return;

            const isHit =
              (teaseKind === 'scatter' && colHasScatter) ||
              (teaseKind === 'goldRush' && (colHasCol || outcome.triggeredGuardians.length > 0)) ||
              (teaseKind === 'bigWin' && outcome.totalWin > 0);
            this.audio?.stopAnticipationRiser(this.fastStopRequested ? undefined : isHit);
            this.reelBoard?.setAnticipationCol(null);
            callbacks?.onAnticipationChange?.(null);
          } else if (col > 0) {
            await cancellableSleep(this.getTiming().reelStaggerMs, () =>
              this.shouldFastSkip(runId),
            );
            if (this.isCancelled(runId)) return;
          }
        }

        const instantStop = this.shouldFastSkip(runId);
        this.reelBoard?.stopColumn(col, colSymbols, {
          isScatter: colHasScatter,
          doubleRows,
          instant: instantStop,
        });
        if (!instantStop || col === TRINITY_GRID_COLS - 1) {
          this.audio?.playReelStop(col, colHasScatter || colHasCol || colHasWild);
        }
        callbacks?.onColumnStopped?.(col);

        for (const sym of colSymbols) {
          if (sym === 'SCATTER') scattersLanded += 1;
        }
      }

      // --------------------------------------------------------------------
      // PHASE 2: Jade Expanding Wilds on Center Reels (if triggered in FS)
      // --------------------------------------------------------------------
      if (outcome.expandedWildCols.length > 0) {
        this.reelBoard?.expandWildCols(outcome.expandedWildCols);
        this.audio?.playWildExpand();
        await cancellableSleep(this.getTiming().wildExpandMs, () => this.shouldFastSkip(runId));
        if (this.isCancelled(runId)) return;
      }

      // --------------------------------------------------------------------
      // PHASE 3: Base 243-Ways Evaluation (Cleanly separated from Collection)
      // --------------------------------------------------------------------
      if (outcome.baseWaysWins.length > 0 && outcome.baseWin > 0) {
        this.reelBoard?.highlightWaysWins(
          outcome.baseWaysWins,
          outcome.spinMultiplier,
          outcome.baseWin,
        );
        this.audio?.playWaysWin(outcome.winTier, outcome.spinMultiplier);
        callbacks?.onBaseWinShown?.(outcome.baseWin, outcome.baseWaysWins);

        await cancellableSleep(this.getTiming().baseWinHighlightMs, () =>
          this.shouldFastSkip(runId),
        );
        if (this.isCancelled(runId)) return;
      }

      // --------------------------------------------------------------------
      // PHASE 4: Independent Collection Transfer (States 02 -> 03 -> 04)
      // --------------------------------------------------------------------
      if (outcome.collectionEvents.length > 0) {
        // Track live incrementing display counters starting from guardiansBefore
        const runningCounts: Record<GuardianId, number> = {
          guardian_gold: outcome.guardiansBefore.guardian_gold.currentCollectionValue,
          guardian_jade: outcome.guardiansBefore.guardian_jade.currentCollectionValue,
          guardian_crimson: outcome.guardiansBefore.guardian_crimson.currentCollectionValue,
        };

        // 02 SYMBOL_DETECTED
        for (const gid of involvedGuardians) {
          this.characterManager?.setGuardianState(gid, 'SYMBOL_DETECTED');
        }
        const anchors = this.reelBoard?.highlightCollectionCells(outcome.collectionEvents) ?? [];

        if (!this.shouldFastSkip(runId)) {
          await cancellableSleep(this.getTiming().symbolDetectMs, () =>
            this.shouldFastSkip(runId),
          );
          if (this.isCancelled(runId)) return;
        }

        // 03 COLLECTION_TRANSFER -> 04 VALUE_UPDATE
        for (const gid of involvedGuardians) {
          this.characterManager?.setGuardianState(gid, 'COLLECTION_TRANSFER');
        }

        if (this.shouldFastSkip(runId) || anchors.length === 0) {
          // Deterministic instant skip resolution
          for (const ev of outcome.collectionEvents) {
            runningCounts[ev.characterId] += ev.points;
            this.characterManager?.setGuardianState(ev.characterId, 'VALUE_UPDATE', {
              deltaPoints: ev.points,
            });
            callbacks?.onCollectionArrive?.(ev, runningCounts[ev.characterId]);
          }
          if (outcome.collectionEvents.length > 0) {
            this.audio?.playCollectionArrive(
              outcome.collectionEvents[0].characterId,
              outcome.triggeredGuardians.length > 0,
            );
          }
        } else {
          await this.runBezierCollectionRelay(
            anchors,
            runningCounts,
            outcome,
            runId,
            callbacks,
          );
          if (this.isCancelled(runId)) return;
        }

        await cancellableSleep(this.getTiming().valueUpdateMs, () => this.shouldFastSkip(runId));
        if (this.isCancelled(runId)) return;
      }

      // --------------------------------------------------------------------
      // PHASE 5: Guardian Awakening, Synergy Show & Selective Reset (05 -> 06 -> 07)
      // --------------------------------------------------------------------
      if (outcome.triggeredGuardians.length > 0) {
        const triggered = outcome.triggeredGuardians;
        const isMulti = triggered.length >= 2;
        const shockColor =
          triggered.length >= 3
            ? TRINITY_COLORS.gold
            : GUARDIAN_HEX_COLOR[triggered[0]];

        // 05 COLLECTION_COMPLETE (Guardian Awakening!)
        for (const gid of triggered) {
          this.characterManager?.setGuardianState(gid, 'COLLECTION_COMPLETE', {
            winTier: outcome.winTier,
          });
        }
        this.characterManager?.triggerSynergyShow(triggered);
        this.reelBoard?.triggerShockwave(0.5, 0.5, isMulti ? 1.4 : 1.1, shockColor);
        this.audio?.playGuardianAwakening(triggered);
        callbacks?.onGuardianAwakening?.(outcome);

        await cancellableSleep(
          isMulti ? this.getTiming().synergyShowMs : this.getTiming().awakeningMs,
          () => this.shouldFastSkip(runId),
        );
        if (this.isCancelled(runId)) return;

        // 06 REWARD_PRESENTATION
        for (const gid of triggered) {
          this.characterManager?.setGuardianState(gid, 'REWARD_PRESENTATION', {
            winTier: outcome.winTier,
          });
        }
        if (outcome.winTier !== 'NONE') {
          this.audio?.playWinTierFanfare(outcome.winTier);
        }
        callbacks?.onRewardPresentation?.(outcome);

        await cancellableSleep(this.getTiming().rewardPresentationMs, () =>
          this.shouldFastSkip(runId),
        );
        if (this.isCancelled(runId)) return;

        // 07 RESET_AND_RETURN — ONLY triggered Guardians reset; siblings remain uninterrupted!
        for (const gid of triggered) {
          this.characterManager?.setGuardianState(gid, 'RESET_AND_RETURN');
        }
        for (const gid of involvedGuardians) {
          if (!triggered.includes(gid)) {
            this.characterManager?.setGuardianState(gid, 'IDLE');
          }
        }

        callbacks?.onVaultsSynced?.(outcome.guardiansAfter);
        this.characterManager?.syncVaultNearComplete(outcome.guardiansAfter);

        await cancellableSleep(this.getTiming().resetReturnMs, () => this.shouldFastSkip(runId));
        if (this.isCancelled(runId)) return;
      } else {
        // No Awakening: gently return collecting Guardians to IDLE and celebrate big base/scatter wins
        for (const gid of involvedGuardians) {
          this.characterManager?.setGuardianState(gid, 'IDLE');
        }

        if (outcome.scatterCount >= 3 && outcome.freeSpinsAwarded > 0) {
          this.reelBoard?.triggerShockwave(0.5, 0.5, 1.25, TRINITY_COLORS.jade);
          this.characterManager?.triggerShockwave(0.5, 0.45, 1.15, TRINITY_COLORS.jade);
          this.audio?.playGuardianAwakening(['guardian_jade']);
          callbacks?.onRewardPresentation?.(outcome);
        } else if (
          outcome.winTier === 'BIG' ||
          outcome.winTier === 'MEGA' ||
          outcome.winTier === 'EUPHORIA'
        ) {
          this.audio?.playWinTierFanfare(outcome.winTier);
          this.characterManager?.triggerShockwave(0.5, 0.45, 1.1, TRINITY_COLORS.gold);
          callbacks?.onRewardPresentation?.(outcome);
        }

        callbacks?.onVaultsSynced?.(outcome.guardiansAfter);
        this.characterManager?.syncVaultNearComplete(outcome.guardiansAfter);
      }
    } finally {
      if (!this.isCancelled(runId)) {
        this.audio?.stopAnticipationRiser();
        this.reelBoard?.setAnticipationCol(null);
        callbacks?.onAnticipationChange?.(null);
        this.characterManager?.syncVaultNearComplete(outcome.guardiansAfter);
        this.running = false;
        this.fastStopRequested = false;
        callbacks?.onSequenceComplete?.(outcome);
      }
    }
  }

  private async runBezierCollectionRelay(
    anchors: ReturnType<TrinityReelBoard['highlightCollectionCells']>,
    runningCounts: Record<GuardianId, number>,
    outcome: TrinitySpinOutcome,
    runId: number,
    callbacks?: TrinityAnimationCallbacks,
  ): Promise<void> {
    const timing = this.getTiming();
    const totalTrailMs = Math.max(160, timing.trailDurationMs);
    const lowerMs = Math.round(totalTrailMs * 0.54);
    const upperMs = Math.round(totalTrailMs * 0.46);
    const staggerMs = timing.trailStaggerMs;

    let remaining = anchors.length;
    const settledEvents = new Set<number>();

    const handleArrive = (idx: number, ev: CollectionEvent) => {
      if (settledEvents.has(idx) || this.isCancelled(runId)) return;
      settledEvents.add(idx);
      remaining -= 1;

      runningCounts[ev.characterId] += ev.points;
      const targetVal = outcome.guardiansBefore[ev.characterId].targetValue;
      const reachedTarget = runningCounts[ev.characterId] >= targetVal;
      this.audio?.playCollectionArrive(ev.characterId, reachedTarget);
      callbacks?.onCollectionArrive?.(ev, runningCounts[ev.characterId]);
    };

    for (let i = 0; i < anchors.length; i += 1) {
      if (this.isCancelled(runId)) return;
      const anchor = anchors[i];
      const ev = anchor.event;

      if (this.shouldFastSkip(runId)) {
        handleArrive(i, ev);
        this.characterManager?.setGuardianState(ev.characterId, 'VALUE_UPDATE', {
          deltaPoints: ev.points,
        });
        continue;
      }

      if (i > 0 && staggerMs > 0) {
        await cancellableSleep(staggerMs, () => this.shouldFastSkip(runId));
        if (this.isCancelled(runId)) return;
      }

      this.audio?.playCollectionTransfer(ev.characterId, ev.isDouble);

      if (this.reelBoard && this.characterManager) {
        // Two-stage seamless Bezier relay: Reel Cell -> Top Rim -> Guardian Medallion
        this.reelBoard.launchCollectionTrailToTop(anchor, lowerMs, () => {
          if (this.isCancelled(runId)) return;
          if (this.shouldFastSkip(runId)) {
            this.characterManager?.setGuardianState(ev.characterId, 'VALUE_UPDATE', {
              deltaPoints: ev.points,
            });
            handleArrive(i, ev);
            return;
          }
          this.characterManager?.receiveCollectionTrail(
            ev.characterId,
            anchor.targetTopNormX,
            upperMs,
            ev.points,
            () => handleArrive(i, ev),
          );
        });
      } else if (this.characterManager) {
        this.characterManager.receiveCollectionTrail(
          ev.characterId,
          anchor.targetTopNormX,
          totalTrailMs,
          ev.points,
          () => handleArrive(i, ev),
        );
      } else {
        handleArrive(i, ev);
      }
    }

    // Wait cleanly for all launched trails to arrive (abortable in <=25ms on fastStop!)
    const maxWaitMs = totalTrailMs + 320;
    await cancellableSleep(
      maxWaitMs,
      () => remaining <= 0 || this.shouldFastSkip(runId),
    );

    if (this.isCancelled(runId)) return;

    // Ensure every single event deterministically arrived even if fast-stopped mid-flight
    if (remaining > 0) {
      this.reelBoard?.fastCompleteTrails();
      this.characterManager?.fastCompleteTrails();
      for (let i = 0; i < anchors.length; i += 1) {
        if (!settledEvents.has(i)) {
          const ev = anchors[i].event;
          this.characterManager?.setGuardianState(ev.characterId, 'VALUE_UPDATE', {
            deltaPoints: ev.points,
          });
          handleArrive(i, ev);
        }
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.cancel();
    this.reelBoard = null;
    this.characterManager = null;
    this.audio = null;
  }
}
