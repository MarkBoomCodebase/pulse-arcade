import type { BeatTick, WinTier } from '../../aetherland/types';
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
import {
  type DragonSfxContext,
  playDragonAnticipationRiserSfx,
  playDragonCascadeWinSfx,
  playDragonCoinTickSfx,
  playDragonReelStopSfx,
  playDragonRoarSfx,
  playDragonUiClickSfx,
  playDragonWinTierFanfareSfx,
  playShockwaveBoomSfx,
  playTaikoSpinStartSfx,
} from './dragonSfx';

export const DRAGON_BASE_BPM = 130;
export const DRAGON_FREESPINS_BPM = 140;

const LOOKAHEAD_INTERVAL_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.11;
const STEPS_PER_BAR = 16;
const TOTAL_PATTERN_STEPS = 64; // 4-bar Asian-EDM imperial anthem

/**
 * 4-bar D Minor Pentatonic / Dorian Imperial Progression:
 * Bar 0: Dm9  | Bar 1: Bbmaj7  | Bar 2: Csus2  | Bar 3: Am7 -> Dm ascent
 */
const BAR_BASS_MIDI: readonly number[] = [
  26, // D1  (36.71 Hz — deep festival sub)
  34, // Bb1 (58.27 Hz)
  36, // C2  (65.41 Hz)
  33, // A1  (55.00 Hz)
];

const BAR_PAD_CHORDS: readonly (readonly number[])[] = [
  [50, 53, 57, 60, 64], // Dm9
  [46, 50, 53, 57, 62], // Bbmaj7
  [48, 55, 57, 60, 62], // C6/9
  [45, 52, 55, 57, 60], // Am7
];

/**
 * Sparkling D-minor pentatonic Guzheng / Koto 16th-note melodies (D, F, G, A, C).
 */
const GUZHENG_ARP_MIDI: readonly (readonly number[])[] = [
  // Bar 0 (Dm)
  [62, 65, 67, 69, 72, 74, 72, 69, 62, 69, 72, 74, 77, 74, 72, 69],
  // Bar 1 (Bb)
  [62, 65, 69, 72, 74, 77, 74, 72, 65, 69, 72, 74, 77, 79, 77, 74],
  // Bar 2 (C)
  [60, 62, 67, 69, 72, 74, 72, 67, 60, 67, 69, 72, 74, 77, 74, 72],
  // Bar 3 (Am7 -> soaring pentatonic climax run!)
  [69, 67, 65, 62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 81, 79, 74],
];

const BASE_GUZHENG_STEPS = new Set([0, 2, 3, 6, 8, 10, 12, 14]);
const BASS_SYNC_STEPS = new Set([0, 2, 3, 6, 8, 10, 11, 14]);

export interface DragonAudioState {
  isUnlocked: boolean;
  isPlaying: boolean;
  isFreeSpins: boolean;
  bpm: number;
  bgmVolume: number;
  sfxVolume: number;
  isMuted: boolean;
}

export type DragonBeatListener = (tick: BeatTick) => void;
export type DragonStateListener = (state: DragonAudioState) => void;

interface ScheduledDragonBeat {
  audioTime: number;
  beatIndex: number;
  barIndex: number;
  bpm: number;
  isDownbeat: boolean;
}

type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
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
 * 130 / 140 BPM Asian-EDM Dragon Bass Audio Engine (`PLS-006`).
 * Combines thunderous Taiko War-Drum kicks, sparkling D-minor pentatonic
 * Guzheng/Koto synth arpeggios, heavy festival sub-bass, temple pads,
 * Dragon Roar, FM Temple Bass Gongs, and iOS Safari silent-mode unlock.
 */
export class DragonAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sidechainGain: GainNode | null = null;
  private drumGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbInput: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private schedulerTimer: number | null = null;
  private visualRafId: number | null = null;

  private isUnlocked = false;
  private isPlaying = false;
  private musicWanted = false;
  private isFreeSpins = false;
  private isMuted = false;
  private bgmVolume = 0.6;
  private sfxVolume = 0.85;

  private currentBpm = DRAGON_BASE_BPM;
  private targetBpm = DRAGON_BASE_BPM;
  private nextStepTime = 0;
  private currentStep16 = 0;
  private totalBeatCount = 0;

  private pendingVisualBeats: ScheduledDragonBeat[] = [];
  private lastBeatAudioTime = 0;
  private lastBeatDurationSec = 60 / DRAGON_BASE_BPM;
  private lastEmittedBeatIndex = -1;

  private fallbackAccumBeats = 0;
  private fallbackLastMs = nowMs();
  private fallbackLastWholeBeat = -1;

  private activeRiserStop: (() => void) | null = null;
  private lastCoinTickMs = 0;

  // Production Magnific ElevenLabs Dragon Guardian VO & Roar/Gong SFX
  private readonly studioBank = new StudioAudioBank({
    voBreath: '/assets/dragon-bass/vo-breath.mp3',
    voFreeSpins: '/assets/dragon-bass/vo-freespins.mp3',
    voMegaWin: '/assets/dragon-bass/vo-megawin.mp3',
    sfxDragonRoar: '/assets/dragon-bass/sfx-dragon-roar.mp3',
  });

  private beatListeners = new Set<DragonBeatListener>();
  private stateListeners = new Set<DragonStateListener>();
  private detachGlobalUnlock: (() => void) | null = null;
  private readonly onContextStateChange = () => {
    this.handleContextStateChange();
  };
  private disposed = false;

  public attachGlobalGestureUnlock(): void {
    if (this.disposed || this.detachGlobalUnlock) return;
    this.detachGlobalUnlock = registerGlobalGestureUnlock(
      () => {
        if (this.disposed) return;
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
        if (this.disposed) return;
        if (this.ctx && needsAudioContextResume(this.ctx) && this.musicWanted) {
          void this.unlock();
        }
      },
    );
  }

  public async unlock(): Promise<boolean> {
    if (this.disposed || typeof window === 'undefined') return false;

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
    if (this.disposed) return;
    this.musicWanted = true;

    if (isAudioContextRunning(this.ctx)) {
      if (!this.isPlaying) {
        this.beginSequencer();
        this.emitState();
      }
    } else {
      if (this.ctx && needsAudioContextResume(this.ctx)) {
        void this.unlock();
      }
      this.ensureVisualLoop();
      this.emitState();
    }
  }

  public stopMusic(): void {
    this.musicWanted = false;
    this.isPlaying = false;

    if (this.schedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.pendingVisualBeats.length = 0;

    this.fallbackAccumBeats = this.totalBeatCount;
    this.fallbackLastMs = nowMs();
    this.fallbackLastWholeBeat = Math.floor(this.fallbackAccumBeats);

    this.emitState();
  }

  public setFreeSpinsMode(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.isFreeSpins === next) return;
    this.isFreeSpins = next;
    this.targetBpm = next ? DRAGON_FREESPINS_BPM : DRAGON_BASE_BPM;
    if (!this.isPlaying) {
      this.currentBpm = this.targetBpm;
    }
    this.emitState();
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

  public getState(): DragonAudioState {
    return {
      isUnlocked: this.isUnlocked,
      isPlaying: this.isPlaying,
      isFreeSpins: this.isFreeSpins,
      bpm: Number(this.currentBpm.toFixed(1)),
      bgmVolume: this.bgmVolume,
      sfxVolume: this.sfxVolume,
      isMuted: this.isMuted,
    };
  }

  public subscribeState(listener: DragonStateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.getState());
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public onBeat(listener: DragonBeatListener): () => void {
    this.beatListeners.add(listener);
    this.ensureVisualLoop();
    return () => {
      this.beatListeners.delete(listener);
      if (this.beatListeners.size === 0 && !this.isPlaying) {
        this.stopVisualLoop();
      }
    };
  }

  public getCurrentBeatTick(): BeatTick {
    if (this.ctx && this.isPlaying && isAudioContextRunning(this.ctx)) {
      const beatDur = Math.max(0.25, this.lastBeatDurationSec);
      const elapsed = Math.max(0, this.ctx.currentTime - this.lastBeatAudioTime);
      const phase = (((elapsed % beatDur) + beatDur) % beatDur) / beatDur;
      const beatIndex = Math.max(0, this.lastEmittedBeatIndex);
      const barIndex = Math.floor(beatIndex / 4);
      const isDownbeat = beatIndex % 4 === 0;
      return {
        beatIndex,
        barIndex,
        bpm: Number(this.currentBpm.toFixed(1)),
        phase,
        intensity: Math.min(1, Math.exp(-4.4 * phase) * (this.isFreeSpins ? 1.0 : 0.85)),
        isDownbeat,
      };
    }

    this.advanceFallbackClock();
    const beatIndex = Math.floor(this.fallbackAccumBeats);
    const phase = this.fallbackAccumBeats - beatIndex;
    const barIndex = Math.floor(beatIndex / 4);
    const isDownbeat = beatIndex % 4 === 0;
    return {
      beatIndex,
      barIndex,
      bpm: Number(this.currentBpm.toFixed(1)),
      phase,
      intensity: Math.min(1, Math.exp(-4.2 * phase) * (this.isFreeSpins ? 0.94 : 0.76)),
      isDownbeat,
    };
  }

  // ---------------------------------------------------------------------------
  // Signature Dragon Temple SFX Public API
  // ---------------------------------------------------------------------------

  public playTaikoSpinStart(): void {
    const sfx = this.getReadySfxContext(true);
    if (!sfx) return;
    this.stopAnticipationRiser();
    playTaikoSpinStartSfx(sfx);
  }

  public playReelStop(colIndex: number, isScatter = false): void {
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playDragonReelStopSfx(sfx, colIndex, isScatter);
  }

  public playDragonRoar(): void {
    const sfx = this.getReadySfxContext(true);
    if (!sfx) return;
    playDragonRoarSfx(sfx);
    this.studioBank.playSfx(sfx.ctx, sfx.sfxInput, 'sfxDragonRoar', {
      volume: 0.78,
      cooldownMs: 900,
    });
  }

  public playDragonBreathVoice(): void {
    const sfx = this.getReadySfxContext(true);
    if (!sfx) return;
    this.studioBank.playVoice(sfx.ctx, sfx.sfxInput, 'voBreath', {
      volume: 1.1,
      bgmGain: this.bgmGain,
      duckRatio: 0.36,
      cooldownMs: 1600,
    });
  }

  public playFreeSpinsTrigger(): void {
    const sfx = this.getReadySfxContext(true);
    if (!sfx) return;
    this.stopAnticipationRiser();
    playDragonRoarSfx(sfx);
    playShockwaveBoomSfx(sfx);
    this.studioBank.playSfx(sfx.ctx, sfx.sfxInput, 'sfxDragonRoar', {
      volume: 0.88,
      cooldownMs: 800,
    });
    this.studioBank.playVoice(sfx.ctx, sfx.sfxInput, 'voFreeSpins', {
      volume: 1.12,
      bgmGain: this.bgmGain,
      duckRatio: 0.34,
      cooldownMs: 1800,
    });
  }

  public playShockwaveBoom(): void {
    const sfx = this.getReadySfxContext(true);
    if (!sfx) return;
    playShockwaveBoomSfx(sfx);
  }

  public playCascadeWin(stepIndex: number): void {
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playDragonCascadeWinSfx(sfx, stepIndex);
  }

  public playAnticipationRiser(durationSec = 1.65): () => void {
    this.stopAnticipationRiser();
    const sfx = this.getReadySfxContext();
    if (!sfx) return () => undefined;
    const stop = playDragonAnticipationRiserSfx(sfx, durationSec);
    this.activeRiserStop = stop;
    return () => {
      stop();
      if (this.activeRiserStop === stop) {
        this.activeRiserStop = null;
      }
    };
  }

  public stopAnticipationRiser(): void {
    if (this.activeRiserStop) {
      const stop = this.activeRiserStop;
      this.activeRiserStop = null;
      stop();
    }
  }

  public playWinTierFanfare(tier: WinTier): void {
    const sfx = this.getReadySfxContext(true);
    if (!sfx) return;
    playDragonWinTierFanfareSfx(sfx, tier);
    if (tier === 'BIG' || tier === 'MEGA' || tier === 'EUPHORIA') {
      this.studioBank.playSfx(sfx.ctx, sfx.sfxInput, 'sfxDragonRoar', {
        volume: tier === 'EUPHORIA' ? 0.9 : 0.72,
        cooldownMs: 1100,
      });
      this.studioBank.playVoice(sfx.ctx, sfx.sfxInput, 'voMegaWin', {
        volume: 1.14,
        bgmGain: this.bgmGain,
        duckRatio: 0.34,
        cooldownMs: 1800,
      });
    }
  }

  public playCoinTick(pitchFactor = 1.0): void {
    const t = nowMs();
    if (t - this.lastCoinTickMs < 40) return;
    this.lastCoinTickMs = t;
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playDragonCoinTickSfx(sfx, pitchFactor);
  }

  public playUiClick(): void {
    const sfx = this.getReadySfxContext(true);
    if (!sfx) return;
    playDragonUiClickSfx(sfx);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.detachGlobalUnlock?.();
    this.detachGlobalUnlock = null;
    this.stopAnticipationRiser();
    this.studioBank.dispose();
    this.stopMusic();
    this.stopVisualLoop();
    this.beatListeners.clear();
    this.stateListeners.clear();

    if (this.ctx) {
      const ctxToClose = this.ctx;
      this.ctx = null;
      ctxToClose.removeEventListener('statechange', this.onContextStateChange);
      ctxToClose.close().catch(() => undefined);
    }
  }

  // ---------------------------------------------------------------------------
  // Internal Graph & 130/140 BPM Taiko + Guzheng Asian-EDM Sequencer
  // ---------------------------------------------------------------------------

  private handleContextStateChange(): void {
    if (this.disposed || !this.ctx) return;
    const running = isAudioContextRunning(this.ctx);
    const wasUnlocked = this.isUnlocked;
    this.isUnlocked = running;

    if (running) {
      this.applyMixVolumes(true);
      if (this.musicWanted) {
        if (!this.isPlaying) {
          this.beginSequencer();
        } else if (this.nextStepTime < this.ctx.currentTime - 0.3) {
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
    compressor.threshold.setValueAtTime(-11, ctx.currentTime);
    compressor.knee.setValueAtTime(14, ctx.currentTime);
    compressor.ratio.setValueAtTime(6.0, ctx.currentTime);
    compressor.attack.setValueAtTime(0.003, ctx.currentTime);
    compressor.release.setValueAtTime(0.18, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.9, ctx.currentTime);

    const bgmGain = ctx.createGain();
    bgmGain.gain.setValueAtTime(this.bgmVolume, ctx.currentTime);

    const sidechainGain = ctx.createGain();
    sidechainGain.gain.setValueAtTime(1.0, ctx.currentTime);

    const drumGain = ctx.createGain();
    drumGain.gain.setValueAtTime(1.0, ctx.currentTime);

    const sfxGain = ctx.createGain();
    sfxGain.gain.setValueAtTime(this.sfxVolume, ctx.currentTime);

    // Grand temple hall stereo reverb send
    const reverbInput = ctx.createGain();
    reverbInput.gain.setValueAtTime(0.28, ctx.currentTime);
    const convolver = ctx.createConvolver();
    convolver.buffer = createMainstageImpulse(ctx, 1.65, 2.5);
    const revHp = ctx.createBiquadFilter();
    revHp.type = 'highpass';
    revHp.frequency.setValueAtTime(220, ctx.currentTime);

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
    this.studioBank.preloadAll(ctx);
  }

  private applyMixVolumes(immediate: boolean): void {
    if (!this.ctx || !this.masterGain || !this.bgmGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const masterVal = this.isMuted ? 0 : 0.9;
    if (immediate) {
      this.masterGain.gain.setValueAtTime(masterVal, now);
      this.bgmGain.gain.setValueAtTime(this.bgmVolume, now);
      this.sfxGain.gain.setValueAtTime(this.sfxVolume, now);
    } else {
      this.masterGain.gain.setTargetAtTime(masterVal, now, 0.02);
      this.bgmGain.gain.setTargetAtTime(this.bgmVolume, now, 0.02);
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.02);
    }
  }

  private beginSequencer(): void {
    if (!this.ctx || this.disposed) return;

    this.isPlaying = true;
    this.currentStep16 = 0;
    this.nextStepTime = this.ctx.currentTime + 0.04;
    this.lastBeatAudioTime = this.nextStepTime;
    this.lastBeatDurationSec = 60 / this.currentBpm;
    this.pendingVisualBeats.length = 0;

    if (this.schedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerTimer);
    }

    if (typeof window !== 'undefined') {
      this.schedulerTimer = window.setInterval(() => {
        this.schedulerTick();
      }, LOOKAHEAD_INTERVAL_MS);
    }
    this.schedulerTick();
    this.ensureVisualLoop();
  }

  private schedulerTick(): void {
    if (!this.ctx || !this.isPlaying || !isAudioContextRunning(this.ctx)) return;

    if (this.nextStepTime < this.ctx.currentTime - 0.35) {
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

      this.scheduleStep16(this.currentStep16, this.nextStepTime, beatDur, step16Dur);

      this.nextStepTime += step16Dur;
      this.currentStep16 = (this.currentStep16 + 1) % TOTAL_PATTERN_STEPS;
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
    const freeSpins = this.isFreeSpins;

    if (isQuarter) {
      const beatIndex = this.totalBeatCount;
      this.totalBeatCount += 1;
      this.pendingVisualBeats.push({
        audioTime: time,
        beatIndex,
        barIndex: Math.floor(beatIndex / 4),
        bpm: Number(this.currentBpm.toFixed(1)),
        isDownbeat: beatIndex % 4 === 0,
      });
      if (this.pendingVisualBeats.length > 32) {
        this.pendingVisualBeats.splice(0, this.pendingVisualBeats.length - 16);
      }

      // 1. Thunderous Taiko War-Drum 4-on-the-Floor Kick + EDM Sidechain Pump
      this.triggerTaikoKick(time, stepInBar === 0 ? 1.0 : 0.9, freeSpins);
      triggerSidechainDuck(this.sidechainGain, time, beatDur, freeSpins ? 0.26 : 0.36);
    }

    // Extra syncopated Taiko war-drum accents + bar-3 Free Spins battle fill
    if (stepInBar === 14 || (freeSpins && barIdx === 3 && stepInBar >= 12)) {
      this.triggerTaikoAccent(time, freeSpins ? 0.78 : 0.56);
    }

    // 2. Crisp Wooden Clapper / Temple Snare on beats 2 & 4
    if (stepInBar === 4 || stepInBar === 12) {
      this.triggerTempleSnare(time, freeSpins ? 0.88 : 0.72);
    }

    // 3. Crisp Metallic Cymbal / Offbeat Hi-Hats
    if (stepInBar % 4 === 2) {
      this.triggerTempleHat(time, true, freeSpins ? 0.62 : 0.48);
    } else if (freeSpins && stepInBar % 2 === 1) {
      this.triggerTempleHat(time, false, 0.36);
    }

    // 4. Heavy Festival Sub-Bass Groove
    if (BASS_SYNC_STEPS.has(stepInBar)) {
      const bassMidi = BAR_BASS_MIDI[barIdx];
      this.triggerDragonBass(
        time,
        bassMidi,
        stepInBar % 4 === 2 ? step16Dur * 0.9 : step16Dur * 1.45,
        freeSpins ? 0.84 : 0.72,
      );
    }

    // 5. Lush Sweeping Temple Pad on bar downbeats
    if (stepInBar === 0) {
      this.triggerTemplePad(time, BAR_PAD_CHORDS[barIdx], beatDur * 4, freeSpins ? 1.25 : 0.92);
    }

    // 6. Sparkling D-Minor Pentatonic Guzheng / Koto Synth Pluck Arpeggio!
    if (freeSpins || BASE_GUZHENG_STEPS.has(stepInBar)) {
      const noteMidi = GUZHENG_ARP_MIDI[barIdx][stepInBar];
      const pan = Math.sin(stepInBar * 0.75 + barIdx) * 0.48;
      const vel = freeSpins
        ? stepInBar % 4 === 0
          ? 0.78
          : 0.58
        : stepInBar % 4 === 0
          ? 0.66
          : 0.48;
      this.triggerGuzhengPluck(time, noteMidi, step16Dur * (freeSpins ? 1.2 : 1.75), pan, vel);
    }
  }

  private triggerTaikoKick(time: number, vel: number, overdrive: boolean): void {
    if (!this.ctx || !this.drumGain || !this.reverbInput) return;

    // Deep resonant Taiko war-drum membrane
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(overdrive ? 156 : 142, time);
    osc.frequency.exponentialRampToValueAtTime(52, time + 0.058);
    osc.frequency.exponentialRampToValueAtTime(36, time + 0.28);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.84 * vel, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.34);
    osc.connect(g);
    g.connect(this.drumGain);
    osc.start(time);
    osc.stop(time + 0.36);

    // Warm bachi wooden rim transient strike
    const rim = this.ctx.createOscillator();
    const rg = this.ctx.createGain();
    rim.type = 'triangle';
    rim.frequency.setValueAtTime(860, time);
    rim.frequency.exponentialRampToValueAtTime(220, time + 0.02);
    rg.gain.setValueAtTime(0.24 * vel, time);
    rg.gain.exponentialRampToValueAtTime(0.0001, time + 0.026);
    rim.connect(rg);
    rg.connect(this.drumGain);
    rim.start(time);
    rim.stop(time + 0.032);
  }

  private triggerTaikoAccent(time: number, vel: number): void {
    if (!this.ctx || !this.drumGain || !this.reverbInput) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, time);
    osc.frequency.exponentialRampToValueAtTime(76, time + 0.075);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.32 * vel, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    osc.connect(g);
    g.connect(this.drumGain);
    g.connect(this.reverbInput);
    osc.start(time);
    osc.stop(time + 0.16);
  }

  private triggerTempleSnare(time: number, vel: number): void {
    if (!this.ctx || !this.drumGain || !this.reverbInput || !this.noiseBuffer) return;

    // Crisp wooden clapper (hyoshigi) + bright festival snare layer
    const wood = this.ctx.createOscillator();
    const wg = this.ctx.createGain();
    wood.type = 'triangle';
    wood.frequency.setValueAtTime(1240, time);
    wood.frequency.exponentialRampToValueAtTime(640, time + 0.022);
    wg.gain.setValueAtTime(0.24 * vel, time);
    wg.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    wood.connect(wg);
    wg.connect(this.drumGain);
    wood.start(time);
    wood.stop(time + 0.05);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = ctxBandpass(this.ctx, 1850, 1.2, time);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, time);
    ng.gain.linearRampToValueAtTime(0.28 * vel, time + 0.003);
    ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(this.drumGain);
    ng.connect(this.reverbInput);
    noise.start(time, Math.random() * 1.1, 0.18);
  }

  private triggerTempleHat(time: number, open: boolean, vel: number): void {
    if (!this.ctx || !this.drumGain || !this.noiseBuffer) return;
    const dur = open ? 0.16 : 0.042;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(open ? 7400 : 9000, time);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime((open ? 0.17 : 0.12) * vel, time + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.drumGain);
    src.start(time, Math.random() * 1.3, dur + 0.015);
  }

  private triggerDragonBass(time: number, midi: number, dur: number, vel: number): void {
    if (!this.ctx || !this.sidechainGain) return;
    const freq = midiToFreq(midi);

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, time);
    sg.gain.setValueAtTime(0.0001, time);
    sg.gain.linearRampToValueAtTime(0.32 * vel, time + 0.008);
    sg.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.03);
    sub.connect(sg);
    sg.connect(this.sidechainGain);
    sub.start(time);
    sub.stop(time + dur + 0.04);

    const mid = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const mg = this.ctx.createGain();
    mid.type = 'sawtooth';
    mid.frequency.setValueAtTime(freq * 2, time);
    lp.type = 'lowpass';
    lp.Q.setValueAtTime(2.4, time);
    lp.frequency.setValueAtTime(640, time);
    lp.frequency.exponentialRampToValueAtTime(210, time + dur);
    mg.gain.setValueAtTime(0.0001, time);
    mg.gain.linearRampToValueAtTime(0.14 * vel, time + 0.008);
    mg.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    mid.connect(lp);
    lp.connect(mg);
    mg.connect(this.sidechainGain);
    mid.start(time);
    mid.stop(time + dur + 0.03);
  }

  private triggerTemplePad(
    time: number,
    midiNotes: readonly number[],
    barDur: number,
    brightness: number,
  ): void {
    if (!this.ctx || !this.sidechainGain || !this.reverbInput) return;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.setValueAtTime(1.2, time);
    lp.frequency.setValueAtTime(480 * brightness, time);
    lp.frequency.exponentialRampToValueAtTime(1850 * brightness, time + barDur * 0.55);
    lp.frequency.exponentialRampToValueAtTime(620 * brightness, time + barDur);

    const env = this.ctx.createGain();
    const per = 0.085 / Math.sqrt(midiNotes.length);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(per, time + 0.14);
    env.gain.setValueAtTime(per * 0.85, time + barDur * 0.8);
    env.gain.exponentialRampToValueAtTime(0.0001, time + barDur + 0.14);

    lp.connect(env);
    env.connect(this.sidechainGain);
    const rev = this.ctx.createGain();
    rev.gain.setValueAtTime(0.42, time);
    env.connect(rev);
    rev.connect(this.reverbInput);

    for (const m of midiNotes) {
      const f = midiToFreq(m);
      for (const d of [-10, 10]) {
        const osc = this.ctx.createOscillator();
        osc.type = d < 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f, time);
        osc.detune.setValueAtTime(d, time);
        osc.connect(lp);
        osc.start(time);
        osc.stop(time + barDur + 0.16);
      }
    }
  }

  /**
   * Sparkling plucked Guzheng / Koto string synth voice with crisp pick transient & silk decay.
   */
  private triggerGuzhengPluck(
    time: number,
    midi: number,
    dur: number,
    panVal: number,
    vel: number,
  ): void {
    if (!this.ctx || !this.sidechainGain || !this.reverbInput) return;
    const freq = midiToFreq(midi);

    // Saw + bright harmonic triangle simulating plucked silk string over wooden soundboard
    const str1 = this.ctx.createOscillator();
    const str2 = this.ctx.createOscillator();
    str1.type = 'sawtooth';
    str2.type = 'triangle';
    // Micro upward pluck pitch-settle characteristic of Guzheng strings
    str1.frequency.setValueAtTime(freq * 1.012, time);
    str1.frequency.exponentialRampToValueAtTime(freq, time + 0.025);
    str2.frequency.setValueAtTime(freq * 2, time);

    const str2Mix = this.ctx.createGain();
    str2Mix.gain.setValueAtTime(0.32, time);

    const bodyFilter = this.ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.Q.setValueAtTime(2.6, time);
    bodyFilter.frequency.setValueAtTime(Math.min(7200, freq * 6.5), time);
    bodyFilter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 1.6), time + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.16 * vel, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.06);

    const pan = createSafePanner(this.ctx, panVal);

    str1.connect(bodyFilter);
    str2.connect(str2Mix);
    str2Mix.connect(bodyFilter);
    bodyFilter.connect(env);
    env.connect(pan);
    pan.connect(this.sidechainGain);

    const rev = this.ctx.createGain();
    rev.gain.setValueAtTime(0.38, time);
    pan.connect(rev);
    rev.connect(this.reverbInput);

    str1.start(time);
    str2.start(time);
    str1.stop(time + dur + 0.08);
    str2.stop(time + dur + 0.08);
  }

  private getReadySfxContext(allowLazyUnlock = false): DragonSfxContext | null {
    if (this.disposed || this.isMuted) return null;
    if (!this.ctx) {
      if (allowLazyUnlock) {
        void this.unlock();
      }
      if (!this.ctx) return null;
    }
    if (needsAudioContextResume(this.ctx)) {
      void this.unlock();
    }
    if ((this.ctx.state as string) === 'closed') return null;
    if (!this.sfxGain || !this.reverbInput || !this.noiseBuffer) {
      return null;
    }
    return {
      ctx: this.ctx,
      sfxInput: this.sfxGain,
      reverbSend: this.reverbInput,
      noiseBuffer: this.noiseBuffer,
    };
  }

  // ---------------------------------------------------------------------------
  // Visual BeatTick Dispatcher (Drives Breathing Dragon & Temple Lights)
  // ---------------------------------------------------------------------------

  private ensureVisualLoop(): void {
    if (this.disposed || this.visualRafId !== null) return;
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      return;
    }
    const tick = () => {
      if (this.disposed) {
        this.visualRafId = null;
        return;
      }
      this.pumpVisualBeats();
      if (this.beatListeners.size > 0 || this.isPlaying) {
        this.visualRafId = window.requestAnimationFrame(tick);
      } else {
        this.visualRafId = null;
      }
    };
    this.visualRafId = window.requestAnimationFrame(tick);
  }

  private stopVisualLoop(): void {
    if (this.visualRafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.visualRafId);
      this.visualRafId = null;
    }
  }

  private pumpVisualBeats(): void {
    if (this.ctx && this.isPlaying && isAudioContextRunning(this.ctx)) {
      const now = this.ctx.currentTime;
      while (
        this.pendingVisualBeats.length > 0 &&
        this.pendingVisualBeats[0].audioTime <= now + 0.008
      ) {
        const beat = this.pendingVisualBeats.shift()!;
        this.lastBeatAudioTime = beat.audioTime;
        this.lastBeatDurationSec = 60 / beat.bpm;
        this.lastEmittedBeatIndex = beat.beatIndex;
        this.emitBeat({
          beatIndex: beat.beatIndex,
          barIndex: beat.barIndex,
          bpm: beat.bpm,
          phase: 0,
          intensity: beat.isDownbeat ? 1.0 : this.isFreeSpins ? 0.94 : 0.85,
          isDownbeat: beat.isDownbeat,
        });
      }
      return;
    }

    this.advanceFallbackClock();
    const whole = Math.floor(this.fallbackAccumBeats);
    if (whole > this.fallbackLastWholeBeat) {
      this.fallbackLastWholeBeat = whole;
      const isDownbeat = whole % 4 === 0;
      this.emitBeat({
        beatIndex: whole,
        barIndex: Math.floor(whole / 4),
        bpm: Number(this.currentBpm.toFixed(1)),
        phase: 0,
        intensity: isDownbeat ? 0.92 : 0.76,
        isDownbeat,
      });
    }
  }

  private advanceFallbackClock(): void {
    const t = nowMs();
    const dtSec = Math.max(0, Math.min(0.25, (t - this.fallbackLastMs) / 1000));
    this.fallbackLastMs = t;
    this.fallbackAccumBeats += dtSec * (this.currentBpm / 60);
  }

  private emitBeat(tick: BeatTick): void {
    for (const listener of this.beatListeners) {
      try {
        listener(tick);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  private emitState(): void {
    const snap = this.getState();
    for (const listener of this.stateListeners) {
      try {
        listener(snap);
      } catch {
        // isolate subscriber errors
      }
    }
  }
}

function ctxBandpass(
  ctx: AudioContext,
  freq: number,
  q: number,
  time: number,
): BiquadFilterNode {
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(freq, time);
  bp.Q.setValueAtTime(q, time);
  return bp;
}

/**
 * Shared singleton 130 / 140 BPM Asian-EDM Dragon Bass & Temple SFX engine.
 */
export const dragonAudio = new DragonAudioEngine();
dragonAudio.attachGlobalGestureUnlock();
