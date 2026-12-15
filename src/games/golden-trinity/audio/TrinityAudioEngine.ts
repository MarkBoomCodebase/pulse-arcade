import {
  startHeartbeatSuspenseRiser,
  type SuspenseRiserHandle,
} from '../../../core/anticipation';
import { StudioAudioBank } from '../../../core/studioAudio';
import {
  isAudioContextRunning,
  kickAudioContextSync,
  needsAudioContextResume,
  primeIosAudioSession,
  registerGlobalGestureUnlock,
} from '../../aetherland/audio/iosUnlock';
import {
  createMainstageImpulse,
  createNoiseBuffer,
  midiToFreq,
  triggerSidechainDuck,
} from '../../aetherland/audio/synthVoices';
import type { TrinityAudioDriver } from '../pixi/AnimationController';
import type { GuardianId, TrinityWinTier } from '../types';

export const TRINITY_BASE_BPM = 126;
export const TRINITY_BONUS_BPM = 138;

export type TrinityVoiceKey = 'voGold' | 'voJade' | 'voCrimson' | 'voTrinity';
export type TrinityStudioClipKey = TrinityVoiceKey | 'sfxVaultBurst';

export const TRINITY_STUDIO_CLIPS: Readonly<Record<TrinityStudioClipKey, string>> = {
  voGold: '/assets/golden-trinity/vo-gold.mp3',
  voJade: '/assets/golden-trinity/vo-jade.mp3',
  voCrimson: '/assets/golden-trinity/vo-crimson.mp3',
  voTrinity: '/assets/golden-trinity/vo-trinity.mp3',
  sfxVaultBurst: '/assets/golden-trinity/sfx-vault-burst.mp3',
};

export interface TrinityAudioState {
  isUnlocked: boolean;
  isPlaying: boolean;
  isBonusMode: boolean;
  bpm: number;
  isMuted: boolean;
  bgmVolume: number;
  sfxVolume: number;
}

export type TrinityAudioStateListener = (state: TrinityAudioState) => void;
export type TrinityBeatListener = (strength: number, step: number) => void;

type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

const LOOKAHEAD_INTERVAL_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.12;
const STEPS_PER_BAR = 16;
const TOTAL_PATTERN_STEPS = 64;

/**
 * 4-bar Celestial Imperial D-Major Pentatonic / Mixolydian Progression:
 * Bar 0: Dmaj9  | Bar 1: Bm7(add11)  | Bar 2: Gmaj7  | Bar 3: Asus4 -> A7 ascent
 */
const BAR_BASS_MIDI: readonly number[] = [
  26, // D1 (36.71 Hz — deep festival sub)
  35, // B1 (61.74 Hz)
  31, // G1 (49.00 Hz)
  33, // A1 (55.00 Hz)
];

const BAR_BRONZE_CHIME_MIDI: readonly number[] = [
  62, // D4
  69, // A4
  67, // G4
  69, // A4
];

/**
 * Bright plucked D-Major Pentatonic Guzheng 16th-note arpeggio (D, E, F#, A, B).
 */
const GUZHENG_MELODY_MIDI: readonly (readonly number[])[] = [
  // Bar 0 (Dmaj)
  [62, 66, 69, 71, 74, 71, 69, 66, 62, 69, 74, 76, 78, 74, 71, 69],
  // Bar 1 (Bm)
  [71, 69, 66, 62, 66, 69, 71, 74, 71, 74, 76, 78, 76, 74, 71, 69],
  // Bar 2 (Gmaj)
  [67, 71, 74, 76, 78, 76, 74, 71, 67, 71, 74, 78, 81, 78, 74, 71],
  // Bar 3 (A -> celestial peak!)
  [69, 71, 74, 76, 78, 81, 78, 76, 74, 76, 78, 81, 83, 86, 81, 78],
];

const BASE_GUZHENG_STEPS = new Set([0, 2, 4, 6, 8, 10, 12, 14]);
const BASS_GROOVE_STEPS = new Set([0, 2, 3, 6, 8, 10, 12, 14]);

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function createSafePanner(ctx: AudioContext, pan: number): AudioNode {
  if (typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime);
    return p;
  }
  return ctx.createGain();
}

/**
 * 126 BPM Base / 138 BPM Trinity Bonus Asian-EDM Web Audio & ElevenLabs Studio Audio Engine
 * for GOLDEN TRINITY FORTUNE (`PLS-008`).
 *
 * Features:
 * - Plucked D-Major pentatonic Guzheng, deep festival sub-bass, imperial Taiko kick, bronze temple chimes
 * - Strict iOS Safari / WKWebView silent-switch unlock via `iosUnlock.ts`
 * - `StudioAudioBank` (`voGold`, `voJade`, `voCrimson`, `voTrinity`, `sfxVaultBurst`) with
 *   automatic `0.35` BGM ducking & exclusive anti-overlap VO channel
 * - 3 distinct pitched Guardian collection transfer chimes (Gold Bell, Jade Chime, Ruby Ignite)
 * - Heartbeat Slow-Mo Anticipation Riser via `src/core/anticipation.ts`
 */
export class TrinityAudioEngine implements TrinityAudioDriver {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sidechainGain: GainNode | null = null;
  private drumGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbInput: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private schedulerTimer: number | null = null;
  private readonly pendingBeatTimers = new Set<number>();

  private isUnlocked = false;
  private isPlaying = false;
  private musicWanted = false;
  private isBonusMode = false;
  private isMuted = false;
  private bgmVolume = 0.56;
  private sfxVolume = 0.88;

  private currentBpm = TRINITY_BASE_BPM;
  private targetBpm = TRINITY_BASE_BPM;
  private nextStepTime = 0;
  private currentStep64 = 0;

  private activeRiser: SuspenseRiserHandle | null = null;
  private lastCoinTickMs = 0;

  private readonly studioBank = new StudioAudioBank<TrinityStudioClipKey>({
    voGold: TRINITY_STUDIO_CLIPS.voGold,
    voJade: TRINITY_STUDIO_CLIPS.voJade,
    voCrimson: TRINITY_STUDIO_CLIPS.voCrimson,
    voTrinity: TRINITY_STUDIO_CLIPS.voTrinity,
    sfxVaultBurst: TRINITY_STUDIO_CLIPS.sfxVaultBurst,
  });

  private readonly stateListeners = new Set<TrinityAudioStateListener>();
  private readonly beatListeners = new Set<TrinityBeatListener>();
  private detachGlobalUnlock: (() => void) | null = null;
  private readonly onContextStateChange = () => {
    this.handleContextStateChange();
  };

  public attachGlobalGestureUnlock(): void {
    if (this.detachGlobalUnlock) return;
    this.detachGlobalUnlock = registerGlobalGestureUnlock(
      () => {
        if (
          this.musicWanted &&
          (!this.ctx || !this.isUnlocked || needsAudioContextResume(this.ctx))
        ) {
          void this.unlock();
        } else if (this.ctx && needsAudioContextResume(this.ctx)) {
          void this.unlock();
        }
      },
      () => {
        if (this.ctx && needsAudioContextResume(this.ctx) && this.musicWanted) {
          void this.unlock();
        }
      },
    );
  }

  public async unlock(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    try {
      primeIosAudioSession();

      if (!this.ctx) {
        const AudioCtxCtor =
          window.AudioContext || (window as WebkitWindow).webkitAudioContext;
        if (!AudioCtxCtor) return false;
        this.ctx = new AudioCtxCtor();
        this.ctx.addEventListener('statechange', this.onContextStateChange);
        this.buildAudioGraph(this.ctx);
      }

      if (needsAudioContextResume(this.ctx)) {
        const resumePromise = kickAudioContextSync(this.ctx);
        if (resumePromise) {
          await resumePromise;
        }
      }

      this.handleContextStateChange();
      return this.isUnlocked;
    } catch {
      return false;
    }
  }

  public startMusic(): void {
    this.musicWanted = true;
    this.attachGlobalGestureUnlock();

    if (isAudioContextRunning(this.ctx)) {
      if (!this.isPlaying) {
        this.beginSequencer();
        this.emitState();
      }
    } else if (this.ctx && needsAudioContextResume(this.ctx)) {
      void this.unlock();
    } else {
      this.emitState();
    }
  }

  public stopMusic(): void {
    this.musicWanted = false;
    this.isPlaying = false;
    this.stopAnticipationRiser();

    if (this.schedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.clearBeatTimers();
    this.emitState();
  }

  public setBonusMode(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.isBonusMode === next) return;
    this.isBonusMode = next;
    this.targetBpm = next ? TRINITY_BONUS_BPM : TRINITY_BASE_BPM;
    if (!this.isPlaying) {
      this.currentBpm = this.targetBpm;
    }
    this.emitState();
  }

  /** Alias matching platform convention across slot modules. */
  public setFreeSpinsMode(enabled: boolean): void {
    this.setBonusMode(enabled);
  }

  public setBgmVolume(volume: number): void {
    this.bgmVolume = clamp01(volume);
    this.applyMixVolumes(false);
    this.emitState();
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = clamp01(volume);
    this.applyMixVolumes(false);
    this.emitState();
  }

  public setMuted(muted: boolean): void {
    this.isMuted = Boolean(muted);
    if (this.isMuted) {
      this.studioBank.stopVoice(this.ctx);
    }
    this.applyMixVolumes(false);
    this.emitState();
  }

  public toggleMute(): boolean {
    if (this.isMuted) {
      this.setMuted(false);
      void this.unlock();
    } else {
      this.setMuted(true);
    }
    return this.isMuted;
  }

  public getState(): TrinityAudioState {
    return {
      isUnlocked: this.isUnlocked,
      isPlaying: this.isPlaying,
      isBonusMode: this.isBonusMode,
      bpm: Number(this.currentBpm.toFixed(1)),
      isMuted: this.isMuted,
      bgmVolume: this.bgmVolume,
      sfxVolume: this.sfxVolume,
    };
  }

  public subscribeState(listener: TrinityAudioStateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.getState());
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public subscribeBeat(listener: TrinityBeatListener): () => void {
    this.beatListeners.add(listener);
    return () => {
      this.beatListeners.delete(listener);
    };
  }

  public onBeat(listener: TrinityBeatListener): () => void {
    return this.subscribeBeat(listener);
  }

  // ==========================================================================
  // Slot SFX, Distinct 3-Guardian Chimes, Anticipation Riser & Studio VO
  // ==========================================================================

  public playSpinStart(): void {
    const ctx = this.readySfx(true);
    if (!ctx || !this.sfxGain) return;
    this.stopAnticipationRiser();

    const now = ctx.currentTime;
    // Imperial taiko punch + silky upward silk whoosh
    const kick = ctx.createOscillator();
    const kg = ctx.createGain();
    kick.type = 'sine';
    kick.frequency.setValueAtTime(140, now);
    kick.frequency.exponentialRampToValueAtTime(48, now + 0.12);
    kg.gain.setValueAtTime(0.32, now);
    kg.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
    kick.connect(kg).connect(this.sfxGain);
    kick.start(now);
    kick.stop(now + 0.16);

    const whoosh = ctx.createOscillator();
    const wg = ctx.createGain();
    whoosh.type = 'triangle';
    whoosh.frequency.setValueAtTime(240, now);
    whoosh.frequency.exponentialRampToValueAtTime(640, now + 0.13);
    wg.gain.setValueAtTime(0.14, now);
    wg.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);
    whoosh.connect(wg).connect(this.sfxGain);
    whoosh.start(now);
    whoosh.stop(now + 0.16);
  }

  public playReelStop(colIndex: number, hasSpecial = false): void {
    const ctx = this.readySfx(false);
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    // Tactile imperial lacquer stone-seal stop thud
    const base = 175 + colIndex * 24;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base * 1.35, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.65, now + 0.068);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.095);

    if (hasSpecial) {
      const bell = ctx.createOscillator();
      const bg = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(880 + colIndex * 115, now);
      bg.gain.setValueAtTime(0.18, now);
      bg.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
      bell.connect(bg).connect(this.sfxGain);
      bell.start(now);
      bell.stop(now + 0.3);
    }
  }

  public playWildExpand(): void {
    const ctx = this.readySfx(false);
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((f, idx) => {
      if (!this.sfxGain) return;
      const t = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.34);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playWaysWin(winTier: TrinityWinTier = 'COMBO', multiplier = 1): void {
    const ctx = this.readySfx(false);
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const shift = multiplier >= 5 ? 1.122 : 1.0;
    const notes =
      winTier === 'BIG' || winTier === 'MEGA' || winTier === 'EUPHORIA'
        ? [587.33, 739.99, 880, 1174.66, 1479.98]
        : [587.33, 739.99, 880, 1174.66];

    notes.forEach((f, i) => {
      if (!this.sfxGain) return;
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * shift, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.3);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  /**
   * 3 Distinct Pitched Collection Transfer Chimes:
   * - `guardian_gold`: Shimmering Imperial Gold Bell
   * - `guardian_jade`: Crystalline Pentatonic Jade Chime
   * - `guardian_crimson`: Blazing Ruby Flame Ignite
   */
  public playCollectionTransfer(guardianId: GuardianId, isDouble = false): void {
    const ctx = this.readySfx(false);
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const boost = isDouble ? 1.15 : 1.0;

    if (guardianId === 'guardian_gold') {
      // Resonant Gold Sovereign Bell (metallic harmonic overtone pair)
      const freqs = isDouble ? [1174.66, 1760, 2349.32] : [1174.66, 2349.32];
      freqs.forEach((freq, idx) => {
        if (!this.sfxGain) return;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.018);
        g.gain.setValueAtTime((idx === 0 ? 0.22 : 0.11) * boost, now + idx * 0.018);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.38);
        osc.connect(g).connect(this.sfxGain);
        if (this.reverbInput) g.connect(this.reverbInput);
        osc.start(now + idx * 0.018);
        osc.stop(now + 0.4);
      });
    } else if (guardianId === 'guardian_jade') {
      // Crystalline Jade Oracle Lotus Chime (ascending pure pentatonic shimmer)
      const freqs = isDouble ? [880, 1174.66, 1479.98] : [880, 1318.51];
      freqs.forEach((freq, idx) => {
        if (!this.sfxGain) return;
        const t = now + idx * 0.045;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.015, t + 0.22);
        g.gain.setValueAtTime(0.2 * boost, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.36);
        osc.connect(g).connect(this.sfxGain);
        if (this.reverbInput) g.connect(this.reverbInput);
        osc.start(t);
        osc.stop(t + 0.38);
      });
    } else {
      // Fiery Crimson Dragonlord Ruby Ignite (ember whoosh + rising ignition flare)
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(isDouble ? 960 : 740, now + 0.24);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(2400, now + 0.24);
      filter.Q.value = 2.4;
      g.gain.setValueAtTime(0.18 * boost, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
      osc.connect(filter).connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.3);

      if (this.noiseBuffer) {
        const n = ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(2800, now);
        hp.Q.value = 1.6;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.12 * boost, now);
        ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
        n.connect(hp).connect(ng).connect(this.sfxGain);
        n.start(now, Math.random() * 1.2, 0.2);
      }
    }
  }

  public playCollectionArrive(guardianId: GuardianId, isComplete = false): void {
    const ctx = this.readySfx(false);
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const baseHz =
      guardianId === 'guardian_gold'
        ? 1046.5
        : guardianId === 'guardian_jade'
          ? 1318.51
          : 783.99;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * (isComplete ? 1.5 : 1.25), now + 0.14);
    g.gain.setValueAtTime(isComplete ? 0.26 : 0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + (isComplete ? 0.36 : 0.2));
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playGuardianVoice(key: TrinityVoiceKey, cooldownMs = 1500): void {
    const ctx = this.readySfx(true);
    if (!ctx || !this.sfxGain) return;
    this.studioBank.playVoice(ctx, this.sfxGain, key, {
      volume: 1.12,
      bgmGain: this.bgmGain,
      duckRatio: 0.35,
      cooldownMs,
    });
  }

  public playVaultBurstSfx(volume = 0.88): void {
    const ctx = this.readySfx(true);
    if (!ctx || !this.sfxGain) return;
    this.studioBank.playSfx(ctx, this.sfxGain, 'sfxVaultBurst', {
      volume,
      cooldownMs: 700,
    });
  }

  public playGuardianAwakening(triggeredGuardians: GuardianId[]): void {
    const ctx = this.readySfx(true);
    if (!ctx || !this.sfxGain || triggeredGuardians.length === 0) return;

    this.stopAnticipationRiser(true);
    this.playBronzeGongFanfare(triggeredGuardians.length >= 2);
    this.playVaultBurstSfx(triggeredGuardians.length >= 3 ? 0.96 : 0.84);

    if (triggeredGuardians.length >= 2) {
      this.playGuardianVoice('voTrinity', 1400);
    } else {
      const id = triggeredGuardians[0];
      const voKey: TrinityVoiceKey =
        id === 'guardian_gold'
          ? 'voGold'
          : id === 'guardian_jade'
            ? 'voJade'
            : 'voCrimson';
      this.playGuardianVoice(voKey, 1400);
    }
  }

  public playWinTierFanfare(tier: TrinityWinTier): void {
    const ctx = this.readySfx(true);
    if (!ctx || !this.sfxGain || tier === 'NONE') return;

    const isMajor = tier === 'BIG' || tier === 'MEGA' || tier === 'EUPHORIA';
    this.playBronzeGongFanfare(isMajor);

    if (isMajor) {
      this.playVaultBurstSfx(tier === 'EUPHORIA' ? 0.95 : 0.78);
    }
    if (tier === 'EUPHORIA') {
      this.playGuardianVoice('voTrinity', 2200);
    } else if (tier === 'MEGA') {
      this.playGuardianVoice('voGold', 2200);
    }
  }

  public startAnticipationRiser(durationSec = 1.15, basePitchHz = 220): void {
    this.stopAnticipationRiser();
    if (!this.ctx || !this.sfxGain || !isAudioContextRunning(this.ctx)) return;
    this.activeRiser = startHeartbeatSuspenseRiser(
      this.ctx,
      this.sfxGain,
      durationSec,
      basePitchHz,
    );
  }

  public stopAnticipationRiser(hit?: boolean): void {
    if (this.activeRiser) {
      const riser = this.activeRiser;
      this.activeRiser = null;
      riser.stop(hit);
    }
  }

  public playCoinTick(pitchFactor = 1.0): void {
    const nowMs = Date.now();
    if (nowMs - this.lastCoinTickMs < 42) return;
    this.lastCoinTickMs = nowMs;

    const ctx = this.readySfx(false);
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480 * Math.max(0.7, Math.min(1.6, pitchFactor)), now);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playUiClick(): void {
    const ctx = this.readySfx(true);
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.04);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.048);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public dispose(): void {
    this.stopMusic();
    this.detachGlobalUnlock?.();
    this.detachGlobalUnlock = null;
    this.studioBank.dispose();
    this.stateListeners.clear();
    this.beatListeners.clear();

    if (this.ctx) {
      const ctxToClose = this.ctx;
      this.ctx = null;
      this.masterGain = null;
      this.bgmGain = null;
      this.sidechainGain = null;
      this.drumGain = null;
      this.sfxGain = null;
      this.reverbInput = null;
      this.noiseBuffer = null;
      this.isUnlocked = false;
      ctxToClose.removeEventListener('statechange', this.onContextStateChange);
      ctxToClose.close().catch(() => undefined);
    }
  }

  // ==========================================================================
  // Internal Web Audio Graph & 126 / 138 BPM Asian-EDM Sequencer
  // ==========================================================================

  private emitState(): void {
    const snap = this.getState();
    for (const listener of this.stateListeners) {
      listener(snap);
    }
  }

  private clearBeatTimers(): void {
    if (typeof window === 'undefined') {
      this.pendingBeatTimers.clear();
      return;
    }
    for (const id of this.pendingBeatTimers) {
      window.clearTimeout(id);
    }
    this.pendingBeatTimers.clear();
  }

  private readySfx(tryUnlock: boolean): AudioContext | null {
    if (this.isMuted) return null;
    if (tryUnlock && (!this.ctx || needsAudioContextResume(this.ctx))) {
      void this.unlock();
    }
    if (!this.ctx || !isAudioContextRunning(this.ctx)) return null;
    return this.ctx;
  }

  private handleContextStateChange(): void {
    if (!this.ctx) return;
    const running = isAudioContextRunning(this.ctx);
    const wasUnlocked = this.isUnlocked;
    this.isUnlocked = running;

    if (running) {
      this.applyMixVolumes(true);
      if (this.musicWanted) {
        if (!this.isPlaying) {
          this.beginSequencer();
        } else if (this.nextStepTime < this.ctx.currentTime - 0.25) {
          // Resync lookahead cleanly so iOS lockscreen/app-switch never bursts beats
          this.nextStepTime = this.ctx.currentTime + 0.04;
        }
      }
      if (!wasUnlocked) {
        this.emitState();
      }
    } else if (wasUnlocked) {
      this.emitState();
    }
  }

  private buildAudioGraph(ctx: AudioContext): void {
    this.noiseBuffer = createNoiseBuffer(ctx, 2.0);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-12, ctx.currentTime);
    compressor.knee.setValueAtTime(14, ctx.currentTime);
    compressor.ratio.setValueAtTime(5.5, ctx.currentTime);
    compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    compressor.release.setValueAtTime(0.18, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.88, ctx.currentTime);

    const bgmGain = ctx.createGain();
    bgmGain.gain.setValueAtTime(this.bgmVolume, ctx.currentTime);

    const sidechainGain = ctx.createGain();
    sidechainGain.gain.setValueAtTime(1.0, ctx.currentTime);

    const drumGain = ctx.createGain();
    drumGain.gain.setValueAtTime(1.0, ctx.currentTime);

    const sfxGain = ctx.createGain();
    sfxGain.gain.setValueAtTime(this.sfxVolume, ctx.currentTime);

    const reverbInput = ctx.createGain();
    reverbInput.gain.setValueAtTime(0.24, ctx.currentTime);
    const convolver = ctx.createConvolver();
    convolver.buffer = createMainstageImpulse(ctx, 1.5, 2.6);
    const revHp = ctx.createBiquadFilter();
    revHp.type = 'highpass';
    revHp.frequency.setValueAtTime(260, ctx.currentTime);

    reverbInput.connect(convolver);
    convolver.connect(revHp);
    revHp.connect(compressor);

    sidechainGain.connect(bgmGain);
    drumGain.connect(bgmGain);
    bgmGain.connect(compressor);
    sfxGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.masterGain = masterGain;
    this.bgmGain = bgmGain;
    this.sidechainGain = sidechainGain;
    this.drumGain = drumGain;
    this.sfxGain = sfxGain;
    this.reverbInput = reverbInput;

    // Non-blocking preload of ElevenLabs voiceovers & vault burst SFX
    this.studioBank.preloadAll(ctx);
  }

  private applyMixVolumes(immediate: boolean): void {
    if (!this.ctx || !this.masterGain || !this.bgmGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const masterVal = this.isMuted ? 0 : 0.88;
    if (immediate) {
      this.masterGain.gain.setValueAtTime(masterVal, now);
      this.bgmGain.gain.setValueAtTime(this.bgmVolume, now);
      this.sfxGain.gain.setValueAtTime(this.sfxVolume, now);
    } else {
      this.masterGain.gain.setTargetAtTime(masterVal, now, 0.025);
      this.bgmGain.gain.setTargetAtTime(this.bgmVolume, now, 0.025);
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.025);
    }
  }

  private beginSequencer(): void {
    if (!this.ctx) return;
    this.isPlaying = true;
    this.currentStep64 = 0;
    this.nextStepTime = this.ctx.currentTime + 0.04;

    if (this.schedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerTimer);
    }
    if (typeof window !== 'undefined') {
      this.schedulerTimer = window.setInterval(() => {
        this.schedulerTick();
      }, LOOKAHEAD_INTERVAL_MS);
    }
    this.schedulerTick();
  }

  private schedulerTick(): void {
    if (!this.ctx || !this.isPlaying || !isAudioContextRunning(this.ctx)) return;

    if (this.nextStepTime < this.ctx.currentTime - 0.3) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }

    const horizon = this.ctx.currentTime + SCHEDULE_AHEAD_SEC;
    let guard = 0;

    while (this.nextStepTime < horizon && guard < 16) {
      guard += 1;

      if (Math.abs(this.targetBpm - this.currentBpm) > 0.05) {
        const prev = Math.round(this.currentBpm * 10);
        this.currentBpm += (this.targetBpm - this.currentBpm) * 0.24;
        if (Math.abs(this.targetBpm - this.currentBpm) <= 0.12) {
          this.currentBpm = this.targetBpm;
        }
        if (Math.round(this.currentBpm * 10) !== prev) {
          this.emitState();
        }
      }

      const beatDur = 60 / this.currentBpm;
      const step16Dur = beatDur / 4;
      this.scheduleStep16(this.currentStep64, this.nextStepTime, beatDur, step16Dur);

      this.nextStepTime += step16Dur;
      this.currentStep64 = (this.currentStep64 + 1) % TOTAL_PATTERN_STEPS;
    }
  }

  private scheduleStep16(
    step64: number,
    time: number,
    beatDur: number,
    step16Dur: number,
  ): void {
    if (
      !this.ctx ||
      !this.sidechainGain ||
      !this.drumGain ||
      !this.reverbInput ||
      !this.noiseBuffer
    ) {
      return;
    }

    const barIdx = Math.floor(step64 / STEPS_PER_BAR);
    const stepInBar = step64 % STEPS_PER_BAR;
    const isQuarter = stepInBar % 4 === 0;
    const bonus = this.isBonusMode;

    // 1. Imperial Taiko 4-on-the-Floor Kick + Sidechain Pump + Beat Callback
    if (isQuarter) {
      const strength = stepInBar === 0 ? 1.0 : 0.72;
      this.triggerImperialTaikoKick(time, strength, bonus);
      triggerSidechainDuck(this.sidechainGain, time, beatDur, bonus ? 0.26 : 0.36);

      if (this.beatListeners.size > 0 && typeof window !== 'undefined') {
        const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
        const timerId = window.setTimeout(() => {
          this.pendingBeatTimers.delete(timerId);
          for (const listener of this.beatListeners) {
            listener(bonus ? Math.min(1.15, strength * 1.15) : strength, stepInBar);
          }
        }, delayMs);
        this.pendingBeatTimers.add(timerId);
      }
    }

    // 2. Palace Woodblock Clapper / Snare on beats 2 & 4
    if (stepInBar === 4 || stepInBar === 12) {
      this.triggerPalaceClapper(time, bonus ? 0.85 : 0.65);
    }

    // 3. Silky Offbeat Hi-Hat
    if (stepInBar % 4 === 2 || (bonus && stepInBar % 2 === 1)) {
      this.triggerHiHat(time, stepInBar % 4 === 2, bonus ? 0.52 : 0.36);
    }

    // 4. Deep Festival Sub-Bass Groove
    if (BASS_GROOVE_STEPS.has(stepInBar)) {
      this.triggerFestivalSubBass(
        time,
        BAR_BASS_MIDI[barIdx],
        step16Dur * (stepInBar % 4 === 2 ? 0.95 : 1.45),
        bonus ? 0.82 : 0.68,
      );
    }

    // 5. Shimmering Bronze Temple Chime on Bar Downbeats (and mid-bar in Trinity Bonus)
    if (stepInBar === 0 || (bonus && stepInBar === 8)) {
      this.triggerBronzeChime(
        time,
        BAR_BRONZE_CHIME_MIDI[barIdx] + (stepInBar === 8 ? 12 : 0),
        bonus ? 0.42 : 0.28,
      );
    }

    // 6. Plucked Pentatonic Guzheng Arpeggio
    if (bonus || BASE_GUZHENG_STEPS.has(stepInBar)) {
      const midi = GUZHENG_MELODY_MIDI[barIdx][stepInBar];
      const pan = Math.sin(stepInBar * 0.8 + barIdx * 1.3) * 0.46;
      const vel = bonus
        ? stepInBar % 4 === 0
          ? 0.72
          : 0.54
        : stepInBar % 4 === 0
          ? 0.6
          : 0.44;
      this.triggerGuzhengPluck(time, midi, step16Dur * (bonus ? 1.3 : 1.85), pan, vel);
    }
  }

  private triggerImperialTaikoKick(time: number, vel: number, bonus: boolean): void {
    if (!this.ctx || !this.drumGain) return;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(bonus ? 152 : 138, time);
    osc.frequency.exponentialRampToValueAtTime(52, time + 0.055);
    osc.frequency.exponentialRampToValueAtTime(36, time + 0.26);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.76 * vel, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.3);
    osc.connect(g).connect(this.drumGain);
    osc.start(time);
    osc.stop(time + 0.32);

    // Crisp wooden bachi attack transient
    const rim = this.ctx.createOscillator();
    const rg = this.ctx.createGain();
    rim.type = 'triangle';
    rim.frequency.setValueAtTime(820, time);
    rim.frequency.exponentialRampToValueAtTime(210, time + 0.02);
    rg.gain.setValueAtTime(0.2 * vel, time);
    rg.gain.exponentialRampToValueAtTime(0.0001, time + 0.025);
    rim.connect(rg).connect(this.drumGain);
    rim.start(time);
    rim.stop(time + 0.03);
  }

  private triggerPalaceClapper(time: number, vel: number): void {
    if (!this.ctx || !this.drumGain || !this.noiseBuffer) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650, time);
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22 * vel, time);
    g.gain.exponentialRampToValueAtTime(0.0008, time + 0.11);
    src.connect(bp).connect(g).connect(this.drumGain);
    if (this.reverbInput) g.connect(this.reverbInput);
    src.start(time, Math.random() * 1.2, 0.13);

    const wood = this.ctx.createOscillator();
    const wg = this.ctx.createGain();
    wood.type = 'triangle';
    wood.frequency.setValueAtTime(1120, time);
    wood.frequency.exponentialRampToValueAtTime(640, time + 0.026);
    wg.gain.setValueAtTime(0.14 * vel, time);
    wg.gain.exponentialRampToValueAtTime(0.0008, time + 0.036);
    wood.connect(wg).connect(this.drumGain);
    wood.start(time);
    wood.stop(time + 0.042);
  }

  private triggerHiHat(time: number, open: boolean, vel: number): void {
    if (!this.ctx || !this.drumGain || !this.noiseBuffer) return;
    const dur = open ? 0.12 : 0.04;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(open ? 7400 : 9200, time);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime((open ? 0.14 : 0.09) * vel, time);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    src.connect(hp).connect(g).connect(this.drumGain);
    src.start(time, Math.random() * 1.4, dur + 0.015);
  }

  private triggerFestivalSubBass(
    time: number,
    midi: number,
    dur: number,
    vel: number,
  ): void {
    if (!this.ctx || !this.sidechainGain) return;
    const freq = midiToFreq(midi);
    const stopAt = time + dur + 0.04;

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, time);
    sg.gain.setValueAtTime(0.0001, time);
    sg.gain.linearRampToValueAtTime(0.3 * vel, time + 0.008);
    sg.gain.exponentialRampToValueAtTime(0.0008, time + dur + 0.02);
    sub.connect(sg).connect(this.sidechainGain);
    sub.start(time);
    sub.stop(stopAt);

    const harm = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const hg = this.ctx.createGain();
    harm.type = 'sawtooth';
    harm.frequency.setValueAtTime(freq * 2, time);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(480, time);
    lp.frequency.exponentialRampToValueAtTime(175, time + dur);
    hg.gain.setValueAtTime(0.0001, time);
    hg.gain.linearRampToValueAtTime(0.11 * vel, time + 0.008);
    hg.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    harm.connect(lp).connect(hg).connect(this.sidechainGain);
    harm.start(time);
    harm.stop(stopAt);
  }

  private triggerGuzhengPluck(
    time: number,
    midi: number,
    dur: number,
    pan: number,
    vel: number,
  ): void {
    if (!this.ctx || !this.sidechainGain) return;
    const freq = midiToFreq(midi);
    const stopAt = time + Math.max(0.24, dur) + 0.08;

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    const panner = createSafePanner(this.ctx, pan);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.006, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.032);

    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(freq * 2, time);
    const mix2 = this.ctx.createGain();
    mix2.gain.setValueAtTime(0.22, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(7200, freq * 6.5), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 1.6), time + 0.24);
    filter.Q.value = 1.8;

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.22 * vel, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0008, stopAt - 0.02);

    osc.connect(filter);
    osc2.connect(mix2).connect(filter);
    filter.connect(env).connect(panner).connect(this.sidechainGain);
    if (this.reverbInput) {
      env.connect(this.reverbInput);
    }

    osc.start(time);
    osc2.start(time);
    osc.stop(stopAt);
    osc2.stop(stopAt);
  }

  private triggerBronzeChime(time: number, midi: number, vel: number): void {
    if (!this.ctx || !this.sidechainGain) return;
    const base = midiToFreq(midi);
    // Authentic bronze bell partials (1.0, 2.756)
    const partials = [
      { mult: 1.0, gain: 0.18 * vel, decay: 1.15 },
      { mult: 2.756, gain: 0.075 * vel, decay: 0.55 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * p.mult, time);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(p.gain, time + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0006, time + p.decay);
      osc.connect(g).connect(this.sidechainGain);
      if (this.reverbInput) g.connect(this.reverbInput);
      osc.start(time);
      osc.stop(time + p.decay + 0.04);
    }
  }

  private playBronzeGongFanfare(grand: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Deep resonant Imperial Bronze Gong strike
    const gong = this.ctx.createOscillator();
    const gg = this.ctx.createGain();
    gong.type = 'sine';
    gong.frequency.setValueAtTime(grand ? 110 : 146.83, now);
    gong.frequency.exponentialRampToValueAtTime(grand ? 98 : 130.81, now + 1.15);
    gg.gain.setValueAtTime(0.36, now);
    gg.gain.exponentialRampToValueAtTime(0.0008, now + 1.35);
    gong.connect(gg).connect(this.sfxGain);
    if (this.reverbInput) gg.connect(this.reverbInput);
    gong.start(now);
    gong.stop(now + 1.4);

    // Ascending D-Major Celestial Pentatonic Triumph Chord
    const chord = grand
      ? [587.33, 739.99, 880, 1174.66, 1479.98, 1760]
      : [587.33, 739.99, 880, 1174.66];
    chord.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + 0.04 + idx * 0.06;
      const osc = this.ctx.createOscillator();
      const g = ctxGain(this.ctx);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.58);
      osc.connect(g).connect(this.sfxGain);
      if (this.reverbInput) g.connect(this.reverbInput);
      osc.start(t);
      osc.stop(t + 0.62);
    });
  }
}

function ctxGain(ctx: AudioContext): GainNode {
  return ctx.createGain();
}

export const trinityAudio = new TrinityAudioEngine();
