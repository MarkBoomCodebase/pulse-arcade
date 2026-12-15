import type { BeatTick, WinTier } from '../types';
import { StudioAudioBank } from '../../../core/studioAudio';
import {
  isAudioContextRunning,
  kickAudioContextSync,
  needsAudioContextResume,
  primeIosAudioSession,
  registerGlobalGestureUnlock,
} from './iosUnlock';
import {
  type AudioOverrideSlot,
  type FireworkBurstSize,
  type SfxContext,
  playAnticipationRiserSfx,
  playCascadeWinSfx,
  playCoinTickSfx,
  playEncoreLaserStrikeSfx,
  playEnergyOrbChargeSfx,
  playFireworkBurstSfx,
  playFireworkLaunchSfx,
  playFreeSpinsTriggerSfx,
  playPyroFlameJetSfx,
  playReelStopSfx,
  playSpinStartSfx,
  playUiClickSfx,
  playWinTierFanfareSfx,
} from './sfx';
import {
  type SynthBus,
  createMainstageImpulse,
  createNoiseBuffer,
  triggerAcidArpPluck,
  triggerClapSnare,
  triggerCrash,
  triggerHiHat,
  triggerKick,
  triggerSidechainDuck,
  triggerSubBass,
  triggerSupersawChord,
} from './synthVoices';

export const BASE_BPM = 128;
export const FREE_SPINS_BPM = 138;

const LOOKAHEAD_INTERVAL_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.11;
const STEPS_PER_BAR = 16;
const TOTAL_PATTERN_STEPS = 64; // 4-bar euphoric festival progression

/**
 * 4-bar uplifting Tomorrowland-style Progressive House progression in A Major:
 * Bar 0: F#m7  | Bar 1: Dmaj9  | Bar 2: Aadd9  | Bar 3: E (add4 resolve)
 */
const BAR_BASS_MIDI: readonly number[] = [
  30, // F#1 (46.25 Hz)
  38, // D2  (73.42 Hz)
  33, // A1  (55.00 Hz)
  28, // E1  (41.20 Hz)
];

const BAR_CHORDS_MIDI: readonly (readonly number[])[] = [
  [54, 57, 61, 64, 69], // F#m7:  F#3 A3 C#4 E4 A4
  [50, 57, 61, 66, 69], // Dmaj7: D3  A3 C#4 F#4 A4
  [52, 57, 59, 61, 64], // Aadd9: E3  A3 B3  C#4 E4
  [52, 56, 59, 64, 68], // Emaj:  E3  G#3 B3 E4 G#4
];

/**
 * 16-step uplifting arpeggio patterns per bar (MIDI notes, octave-bright for Festival Drop).
 */
const BAR_ARP_MIDI: readonly (readonly number[])[] = [
  // F#m7
  [66, 69, 73, 76, 81, 76, 73, 69, 66, 73, 76, 81, 85, 81, 76, 73],
  // Dmaj9
  [62, 66, 69, 73, 78, 73, 69, 66, 62, 69, 73, 76, 81, 76, 73, 69],
  // Aadd9
  [64, 69, 73, 76, 81, 76, 73, 69, 64, 71, 73, 76, 81, 85, 81, 76],
  // E -> uplifting turnaround
  [64, 68, 71, 76, 80, 76, 71, 68, 64, 68, 71, 76, 80, 83, 80, 76],
];

const BASE_CHORD_STEPS = new Set([0, 3, 6, 10, 12]);
const FREESPINS_CHORD_STEPS = new Set([0, 3, 6, 8, 11, 14]);
const BASS_SYNC_STEPS = new Set([0, 2, 3, 6, 8, 10, 11, 14]);

export interface AudioEngineState {
  isUnlocked: boolean;
  isPlaying: boolean;
  isFreeSpins: boolean;
  bpm: number;
  bgmVolume: number;
  sfxVolume: number;
  isMuted: boolean;
}

export type BeatTickListener = (tick: BeatTick) => void;
export type AudioStateListener = (state: AudioEngineState) => void;

interface ScheduledVisualBeat {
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

/**
 * Procedural Web Audio EDM Beat Clock & SFX Engine for AETHERLAND: MAIN STAGE.
 *
 * - Sample-accurate Chris Wilson 25ms lookahead Web Audio scheduler.
 * - Seamless 128 BPM (Base) <-> 138 BPM (Festival Drop Free Spins) tempo ramp.
 * - Continuous BeatTick emitter with automatic wall-clock visual fallback prior to
 *   browser autoplay unlock so Three.js characters & BPM telemetry stay alive on load.
 * - Optional audio-file override registry per ADR 0004.
 */
export class EdmAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmSidechainGain: GainNode | null = null;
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
  private bgmVolume = 0.62;
  private sfxVolume = 0.85;

  private currentBpm = BASE_BPM;
  private targetBpm = BASE_BPM;
  private nextStepTime = 0;
  private currentStep16 = 0;
  private totalBeatCount = 0;

  // Visual clock state (shared between Web Audio lock & pre-unlock fallback)
  private pendingVisualBeats: ScheduledVisualBeat[] = [];
  private lastBeatAudioTime = 0;
  private lastBeatDurationSec = 60 / BASE_BPM;
  private lastEmittedBeatIndex = -1;

  // Fallback monotonic Beat Clock before Web Audio unlock or when BGM is paused
  private fallbackEpochMs = nowMs();
  private fallbackAccumBeats = 0;
  private fallbackLastMs = nowMs();
  private fallbackLastWholeBeat = -1;

  // Active anticipation riser handle & coin tick throttle
  private activeRiserStop: (() => void) | null = null;
  private lastCoinTickMs = 0;

  // Production Magnific ElevenLabs MC Voiceovers & Stadium Pyro SFX
  private readonly studioBank = new StudioAudioBank({
    voDrop: '/assets/aetherland/vo-drop.mp3',
    voFreeSpins: '/assets/aetherland/vo-freespins.mp3',
    voLaser: '/assets/aetherland/vo-laser.mp3',
    sfxCrowdPyro: '/assets/aetherland/sfx-crowd-pyro.mp3',
  });

  // Optional custom audio file overrides (ADR 0004)
  private overrideRawBuffers = new Map<AudioOverrideSlot, ArrayBuffer>();
  private overrideDecodedBuffers = new Map<AudioOverrideSlot, AudioBuffer>();
  private activeBgmOverrideNode: AudioBufferSourceNode | null = null;
  private activeBgmOverrideSlot: 'bgm_base' | 'bgm_freespins' | null = null;

  private beatListeners = new Set<BeatTickListener>();
  private stateListeners = new Set<AudioStateListener>();
  private detachGlobalUnlock: (() => void) | null = null;
  private readonly onContextStateChange = () => {
    this.handleContextStateChange();
  };
  private disposed = false;

  /**
   * Attach capture-phase global gesture & visibility listeners so iOS Safari unlocks
   * on the very first touch anywhere and recovers after backgrounding/interruptions.
   */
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

  /**
   * Unlock and initialize the Web Audio graph synchronously inside a user gesture.
   * Handles iPhone hardware Silent Mode (`playback` session + silent WAV) and
   * iOS Safari `'interrupted'` / `'suspended'` AudioContext states.
   */
  public async unlock(): Promise<boolean> {
    if (this.disposed) return false;
    if (typeof window === 'undefined') return false;

    try {
      // 1. Prime iOS audio session synchronously BEFORE any await
      primeIosAudioSession();

      // 2. Create AudioContext & audio graph synchronously inside the gesture tick
      if (!this.ctx) {
        const AudioCtxCtor =
          window.AudioContext || (window as WebkitWindow).webkitAudioContext;
        if (!AudioCtxCtor) return false;
        this.ctx = new AudioCtxCtor();
        this.ctx.addEventListener('statechange', this.onContextStateChange);
        this.buildAudioGraph(this.ctx);
      }

      // 3. Synchronously kick with a 1-sample silent buffer + invoke resume()
      //    Checks !== 'running' so BOTH 'suspended' AND iOS 'interrupted' recover!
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

  private handleContextStateChange(): void {
    if (this.disposed || !this.ctx) return;

    const running = isAudioContextRunning(this.ctx);
    const wasUnlocked = this.isUnlocked;
    this.isUnlocked = running;

    if (running) {
      this.applyMixVolumes(true);
      if (!wasUnlocked) {
        void this.decodePendingOverrides();
      }
      if (this.musicWanted) {
        if (!this.isPlaying) {
          this.beginSequencer();
        } else if (this.nextStepTime < this.ctx.currentTime - 0.25) {
          // Resync cleanly after iOS background interruption without burst-catching up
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

  /**
   * Start the procedural EDM music sequencer. If Web Audio is still locked by
   * browser autoplay policy, marks music as desired so it starts immediately on unlock().
   */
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
      // Ensure visual beat clock runs even before audio unlock
      this.ensureVisualLoop();
      this.emitState();
    }
  }

  /**
   * Stop EDM music playback smoothly without killing SFX capability.
   */
  public stopMusic(): void {
    this.musicWanted = false;
    this.isPlaying = false;

    if (this.schedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.stopBgmOverrideNode();
    this.pendingVisualBeats.length = 0;

    // Resync fallback visual clock seamlessly from current beat count
    this.fallbackAccumBeats = this.totalBeatCount;
    this.fallbackLastMs = nowMs();
    this.fallbackLastWholeBeat = Math.floor(this.fallbackAccumBeats);

    this.emitState();
  }

  /**
   * Switch between Base Game (128 BPM) and Festival Drop Free Spins (138 BPM).
   * Tempo ramps smoothly without audio glitches.
   */
  public setFreeSpinsMode(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.isFreeSpins === next) return;

    this.isFreeSpins = next;
    this.targetBpm = next ? FREE_SPINS_BPM : BASE_BPM;

    if (!this.isPlaying) {
      this.currentBpm = this.targetBpm;
    }

    // If custom BGM audio overrides are loaded, swap to the matching slot
    if (this.isPlaying) {
      this.syncBgmOverridePlayback();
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

  public getState(): AudioEngineState {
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

  /**
   * Subscribe to AudioEngineState changes (for HUD volume sliders, mute state, BPM readout).
   */
  public subscribeState(listener: AudioStateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.getState());
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  /**
   * Subscribe to exact BeatTick events on every quarter-note beat so Three.js
   * stage lights, speakers, and Festival Characters dance in exact sync.
   */
  public onBeat(listener: BeatTickListener): () => void {
    this.beatListeners.add(listener);
    this.ensureVisualLoop();
    return () => {
      this.beatListeners.delete(listener);
      if (this.beatListeners.size === 0 && !this.isPlaying) {
        this.stopVisualLoop();
      }
    };
  }

  /**
   * Poll continuous real-time BeatTick state inside a 60fps Three.js render loop.
   * Returns smooth `phase` (0..1 within current beat) and `intensity` (0..1 pulse).
   */
  public getCurrentBeatTick(): BeatTick {
    if (this.ctx && this.isPlaying && this.ctx.state === 'running') {
      const now = this.ctx.currentTime;
      const beatDur = Math.max(0.25, this.lastBeatDurationSec);
      const elapsed = Math.max(0, now - this.lastBeatAudioTime);
      const phase = ((elapsed % beatDur) + beatDur) % beatDur / beatDur;
      const beatIndex = Math.max(0, this.lastEmittedBeatIndex);
      const barIndex = Math.floor(beatIndex / 4);
      const isDownbeat = beatIndex % 4 === 0;
      const baseIntensity = Math.exp(-4.4 * phase);
      const modeBoost = this.isFreeSpins ? 1.0 : 0.82;
      const downbeatBoost = isDownbeat ? 1.0 : 0.88;
      return {
        beatIndex,
        barIndex,
        bpm: Number(this.currentBpm.toFixed(1)),
        phase,
        intensity: Math.min(1, baseIntensity * modeBoost * downbeatBoost),
        isDownbeat,
      };
    }

    // Wall-clock deterministic Beat Clock fallback prior to unlock / when paused
    this.advanceFallbackClock();
    const beatIndex = Math.floor(this.fallbackAccumBeats);
    const phase = this.fallbackAccumBeats - beatIndex;
    const barIndex = Math.floor(beatIndex / 4);
    const isDownbeat = beatIndex % 4 === 0;
    const baseIntensity = Math.exp(-4.2 * phase);
    const modeBoost = this.isFreeSpins ? 0.92 : 0.72;
    return {
      beatIndex,
      barIndex,
      bpm: Number(this.currentBpm.toFixed(1)),
      phase,
      intensity: Math.min(1, baseIntensity * modeBoost * (isDownbeat ? 1.0 : 0.86)),
      isDownbeat,
    };
  }

  /**
   * Register a custom MP3/OGG/WAV audio override for any music or SFX slot (ADR 0004).
   * If AudioContext is not yet unlocked, buffers the file and decodes lazily on unlock().
   */
  public async registerAudioOverride(
    slot: AudioOverrideSlot,
    url: string,
  ): Promise<void> {
    if (typeof fetch !== 'function') return;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch audio override "${slot}" from ${url}: ${response.status}`);
    }
    const raw = await response.arrayBuffer();
    this.overrideRawBuffers.set(slot, raw);

    if (this.ctx) {
      const decoded = await this.ctx.decodeAudioData(raw.slice(0));
      this.overrideDecodedBuffers.set(slot, decoded);
      if (this.isPlaying && (slot === 'bgm_base' || slot === 'bgm_freespins')) {
        this.syncBgmOverridePlayback();
      }
    }
  }

  /**
   * Remove one or all registered audio file overrides, reverting to procedural synthesis.
   */
  public clearAudioOverride(slot?: AudioOverrideSlot): void {
    if (slot) {
      this.overrideRawBuffers.delete(slot);
      this.overrideDecodedBuffers.delete(slot);
      if (slot === this.activeBgmOverrideSlot) {
        this.stopBgmOverrideNode();
      }
    } else {
      this.overrideRawBuffers.clear();
      this.overrideDecodedBuffers.clear();
      this.stopBgmOverrideNode();
    }
  }

  // ---------------------------------------------------------------------------
  // PG Soft + EDM Festival SFX Public API
  // ---------------------------------------------------------------------------

  public playSpinStart(): void {
    const sfx = this.getReadySfxContext(true);
    if (!sfx) return;
    this.stopAnticipationRiser();
    playSpinStartSfx(sfx);
  }

  public playReelStop(colIndex: number, isScatter = false): void {
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playReelStopSfx(sfx, colIndex, isScatter);
  }

  public playAnticipationRiser(durationSec = 1.65): () => void {
    this.stopAnticipationRiser();
    const sfx = this.getReadySfxContext();
    if (!sfx) return () => undefined;
    const stopFn = playAnticipationRiserSfx(sfx, durationSec);
    this.activeRiserStop = stopFn;
    return () => {
      stopFn();
      if (this.activeRiserStop === stopFn) {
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

  public playCascadeWin(cascadeStepIndex: number): void {
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playCascadeWinSfx(sfx, cascadeStepIndex);
    if (cascadeStepIndex >= 2) {
      this.studioBank.playSfx(sfx.ctx, sfx.sfxInput, 'sfxCrowdPyro', {
        volume: 0.45,
        rate: 1.06,
        cooldownMs: 1400,
        maxDurationSec: 1.6,
      });
    }
  }

  public playEncoreLaserStrike(): void {
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playEncoreLaserStrikeSfx(sfx);
    this.studioBank.playVoice(sfx.ctx, sfx.sfxInput, 'voLaser', {
      volume: 1.05,
      bgmGain: this.bgmGain,
      duckRatio: 0.4,
      cooldownMs: 1400,
    });
  }

  public playWinTierFanfare(tier: WinTier): void {
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playWinTierFanfareSfx(sfx, tier);
    if (tier === 'BIG' || tier === 'MEGA' || tier === 'EUPHORIA') {
      this.studioBank.playSfx(sfx.ctx, sfx.sfxInput, 'sfxCrowdPyro', {
        volume: tier === 'EUPHORIA' ? 0.85 : 0.65,
        cooldownMs: 1200,
      });
      this.studioBank.playVoice(sfx.ctx, sfx.sfxInput, 'voDrop', {
        volume: 1.12,
        bgmGain: this.bgmGain,
        duckRatio: 0.36,
        cooldownMs: 1800,
      });
    }
  }

  public playFreeSpinsTrigger(): void {
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    this.stopAnticipationRiser();
    playFreeSpinsTriggerSfx(sfx);
    this.studioBank.playSfx(sfx.ctx, sfx.sfxInput, 'sfxCrowdPyro', {
      volume: 0.82,
      cooldownMs: 1000,
    });
    this.studioBank.playVoice(sfx.ctx, sfx.sfxInput, 'voFreeSpins', {
      volume: 1.12,
      bgmGain: this.bgmGain,
      duckRatio: 0.35,
      cooldownMs: 1800,
    });
  }

  public playCoinTick(pitchFactor = 1.0): void {
    const t = nowMs();
    if (t - this.lastCoinTickMs < 42) return;
    this.lastCoinTickMs = t;
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playCoinTickSfx(sfx, pitchFactor);
  }

  public playUiClick(): void {
    const sfx = this.getReadySfxContext(true);
    if (!sfx) return;
    playUiClickSfx(sfx);
  }

  public playFireworkLaunch(): void {
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playFireworkLaunchSfx(sfx);
  }

  public playFireworkBurst(size: FireworkBurstSize = 'large'): void {
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playFireworkBurstSfx(sfx, size);
  }

  public playPyroFlameJet(): void {
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playPyroFlameJetSfx(sfx);
  }

  public playEnergyOrbCharge(): void {
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playEnergyOrbChargeSfx(sfx);
  }

  /**
   * Release all Web Audio resources, timers, and listeners.
   */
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
    this.overrideRawBuffers.clear();
    this.overrideDecodedBuffers.clear();

    if (this.ctx) {
      const ctxToClose = this.ctx;
      this.ctx = null;
      ctxToClose.removeEventListener('statechange', this.onContextStateChange);
      ctxToClose.close().catch(() => undefined);
    }
  }

  // ---------------------------------------------------------------------------
  // Internal Audio Graph & Chris Wilson Lookahead Sequencer
  // ---------------------------------------------------------------------------

  private buildAudioGraph(ctx: AudioContext): void {
    this.noiseBuffer = createNoiseBuffer(ctx, 2.0);

    // Master limiter/compressor prevents clipping even during Euphoria Jackpot drops
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-10, ctx.currentTime);
    compressor.knee.setValueAtTime(14, ctx.currentTime);
    compressor.ratio.setValueAtTime(6, ctx.currentTime);
    compressor.attack.setValueAtTime(0.003, ctx.currentTime);
    compressor.release.setValueAtTime(0.18, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.9, ctx.currentTime);

    const bgmGain = ctx.createGain();
    bgmGain.gain.setValueAtTime(this.bgmVolume, ctx.currentTime);

    const bgmSidechain = ctx.createGain();
    bgmSidechain.gain.setValueAtTime(1.0, ctx.currentTime);

    const drumGain = ctx.createGain();
    drumGain.gain.setValueAtTime(1.0, ctx.currentTime);

    const sfxGain = ctx.createGain();
    sfxGain.gain.setValueAtTime(this.sfxVolume, ctx.currentTime);

    // Shared stereo mainstage reverb send
    const reverbInput = ctx.createGain();
    reverbInput.gain.setValueAtTime(0.24, ctx.currentTime);
    const convolver = ctx.createConvolver();
    convolver.buffer = createMainstageImpulse(ctx, 1.45, 2.8);
    const reverbHp = ctx.createBiquadFilter();
    reverbHp.type = 'highpass';
    reverbHp.frequency.setValueAtTime(240, ctx.currentTime);

    reverbInput.connect(convolver);
    convolver.connect(reverbHp);
    reverbHp.connect(compressor);

    bgmSidechain.connect(bgmGain);
    drumGain.connect(bgmGain);
    bgmGain.connect(compressor);
    sfxGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.masterGain = masterGain;
    this.bgmGain = bgmGain;
    this.bgmSidechainGain = bgmSidechain;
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

    this.syncBgmOverridePlayback();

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

  /**
   * Classic Chris Wilson lookahead scheduler: schedules 16th-note events
   * slightly ahead into the Web Audio hardware timeline so timing NEVER jitters.
   */
  private schedulerTick(): void {
    if (!this.ctx || !this.isPlaying || !isAudioContextRunning(this.ctx)) return;

    // Guard against time jumps after iOS Safari background/lockscreen interruption
    if (this.nextStepTime < this.ctx.currentTime - 0.35) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }

    const horizon = this.ctx.currentTime + SCHEDULE_AHEAD_SEC;
    let guard = 0;

    while (this.nextStepTime < horizon && guard < 16) {
      guard += 1;

      // Smoothly ramp BPM between 128 and 138 over ~1.2 seconds
      if (Math.abs(this.targetBpm - this.currentBpm) > 0.05) {
        const prevBpm = Math.round(this.currentBpm * 10);
        this.currentBpm += (this.targetBpm - this.currentBpm) * 0.22;
        if (Math.abs(this.targetBpm - this.currentBpm) <= 0.12) {
          this.currentBpm = this.targetBpm;
        }
        if (Math.round(this.currentBpm * 10) !== prevBpm) {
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
    if (!this.ctx || !this.bgmSidechainGain || !this.drumGain || !this.reverbInput || !this.noiseBuffer) {
      return;
    }

    const barIndexInPhrase = Math.floor(step64 / STEPS_PER_BAR); // 0..3
    const stepInBar = step64 % STEPS_PER_BAR; // 0..15
    const isQuarterBeat = stepInBar % 4 === 0;

    // 1. Always enqueue exact BeatTick metadata on quarter notes (even with BGM file override)
    if (isQuarterBeat) {
      const beatIndex = this.totalBeatCount;
      this.totalBeatCount += 1;
      const barIndex = Math.floor(beatIndex / 4);
      const isDownbeat = beatIndex % 4 === 0;

      this.pendingVisualBeats.push({
        audioTime: time,
        beatIndex,
        barIndex,
        bpm: Number(this.currentBpm.toFixed(1)),
        isDownbeat,
      });

      // Prevent unbounded growth if tab is backgrounded
      if (this.pendingVisualBeats.length > 32) {
        this.pendingVisualBeats.splice(0, this.pendingVisualBeats.length - 16);
      }
    }

    // If a custom BGM file override is currently playing for this mode, skip procedural BGM voices
    if (this.activeBgmOverrideNode) {
      return;
    }

    const bus: SynthBus = {
      ctx: this.ctx,
      musicInput: this.bgmSidechainGain,
      drumInput: this.drumGain,
      reverbSend: this.reverbInput,
      noiseBuffer: this.noiseBuffer,
    };

    const freeSpins = this.isFreeSpins;

    // 2. 4-on-the-floor Kick + EDM Sidechain Pump
    if (isQuarterBeat) {
      triggerKick(bus, time, freeSpins ? 1.0 : 0.92, freeSpins);
      triggerSidechainDuck(
        this.bgmSidechainGain,
        time,
        beatDur,
        freeSpins ? 0.24 : 0.34,
      );
    }

    // 3. Phrase-reset Crash Cymbal on Bar 0 beat 1 (Free Spins overdrive)
    if (step64 === 0 && freeSpins) {
      triggerCrash(bus, time, 0.45);
    }

    // 4. Tight Layered Clap / Snare on beats 2 & 4 (+ energizer fill at end of bar 3 in Free Spins)
    if (stepInBar === 4 || stepInBar === 12) {
      triggerClapSnare(bus, time, freeSpins ? 0.92 : 0.78, freeSpins);
    } else if (freeSpins && barIndexInPhrase === 3 && stepInBar >= 13) {
      triggerClapSnare(bus, time, 0.55 + (stepInBar - 13) * 0.14, true);
    }

    // 5. Crisp Offbeat Metallic Hi-Hats (brighter 16th shaker drive in Free Spins)
    if (stepInBar % 4 === 2) {
      triggerHiHat(bus, time, true, freeSpins ? 0.65 : 0.52);
    } else if (freeSpins && stepInBar % 2 === 1) {
      triggerHiHat(bus, time, false, 0.44);
    } else if (!freeSpins && stepInBar % 4 === 3) {
      triggerHiHat(bus, time, false, 0.28);
    }

    // 6. Warm Pumping Sub-Bass Groove
    const bassMidi = BAR_BASS_MIDI[barIndexInPhrase];
    if (BASS_SYNC_STEPS.has(stepInBar)) {
      const bassDur = stepInBar % 4 === 2 ? step16Dur * 0.85 : step16Dur * 1.45;
      triggerSubBass(bus, time, bassMidi, bassDur, freeSpins ? 0.8 : 0.7);
    }

    // 7. Lush Detuned Supersaw Festival Chord Stabs
    const chordSteps = freeSpins ? FREESPINS_CHORD_STEPS : BASE_CHORD_STEPS;
    if (chordSteps.has(stepInBar)) {
      const chord = BAR_CHORDS_MIDI[barIndexInPhrase];
      const chordDur = stepInBar === 12 || stepInBar === 14 ? step16Dur * 1.75 : step16Dur * 2.2;
      const brightness = freeSpins ? 1.45 : 0.92 + (barIndexInPhrase % 2) * 0.12;
      triggerSupersawChord(
        bus,
        time,
        chord,
        chordDur,
        freeSpins ? 0.62 : 0.48,
        brightness,
      );
    }

    // 8. Uplifting Festival Pluck / 16th Acid Arpeggio
    const arpNote = BAR_ARP_MIDI[barIndexInPhrase][stepInBar];
    if (freeSpins) {
      // Driving 16th-note acid/pluck arpeggio with sweeping filter modulation across 4 bars
      const phrasePos = step64 / TOTAL_PATTERN_STEPS;
      const sweepHz = 1150 + Math.sin(phrasePos * Math.PI * 2 - Math.PI / 2) * 1050 + 950;
      const accent = stepInBar % 4 === 0 || stepInBar % 4 === 2 ? 0.72 : 0.52;
      triggerAcidArpPluck(bus, time, arpNote, step16Dur * 0.88, sweepHz, accent, 4.8);
    } else if (barIndexInPhrase >= 2 && stepInBar % 2 === 0) {
      // Subtle progressive-house counter-pluck shimmer on bars 2-3 in Base Game
      triggerAcidArpPluck(bus, time, arpNote, step16Dur * 1.25, 1350, 0.34, 2.2);
    }
  }

  private syncBgmOverridePlayback(): void {
    const desiredSlot: 'bgm_base' | 'bgm_freespins' = this.isFreeSpins
      ? 'bgm_freespins'
      : 'bgm_base';
    const overrideBuf = this.overrideDecodedBuffers.get(desiredSlot);

    if (!overrideBuf || !this.ctx || !this.bgmGain) {
      this.stopBgmOverrideNode();
      return;
    }

    if (this.activeBgmOverrideSlot === desiredSlot && this.activeBgmOverrideNode) {
      return;
    }

    this.stopBgmOverrideNode();

    const src = this.ctx.createBufferSource();
    src.buffer = overrideBuf;
    src.loop = true;
    src.connect(this.bgmGain);
    src.start();
    this.activeBgmOverrideNode = src;
    this.activeBgmOverrideSlot = desiredSlot;
  }

  private stopBgmOverrideNode(): void {
    if (this.activeBgmOverrideNode) {
      try {
        this.activeBgmOverrideNode.stop();
        this.activeBgmOverrideNode.disconnect();
      } catch {
        // already stopped
      }
      this.activeBgmOverrideNode = null;
      this.activeBgmOverrideSlot = null;
    }
  }

  private async decodePendingOverrides(): Promise<void> {
    if (!this.ctx || this.overrideRawBuffers.size === 0) return;
    const entries = Array.from(this.overrideRawBuffers.entries());
    for (const [slot, raw] of entries) {
      if (this.overrideDecodedBuffers.has(slot)) continue;
      try {
        const decoded = await this.ctx.decodeAudioData(raw.slice(0));
        this.overrideDecodedBuffers.set(slot, decoded);
      } catch {
        // Ignore undecodable optional override gracefully
      }
    }
  }

  private getReadySfxContext(allowLazyUnlock = false): SfxContext | null {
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
      getOverrideBuffer: (slot) => this.overrideDecodedBuffers.get(slot),
    };
  }

  // ---------------------------------------------------------------------------
  // Visual BeatTick Dispatcher (Synced to Web Audio or Wall-Clock Fallback)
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
    if (this.ctx && this.isPlaying && this.ctx.state === 'running') {
      const now = this.ctx.currentTime;
      while (
        this.pendingVisualBeats.length > 0 &&
        this.pendingVisualBeats[0].audioTime <= now + 0.008
      ) {
        const beat = this.pendingVisualBeats.shift()!;
        this.lastBeatAudioTime = beat.audioTime;
        this.lastBeatDurationSec = 60 / beat.bpm;
        this.lastEmittedBeatIndex = beat.beatIndex;

        const payload: BeatTick = {
          beatIndex: beat.beatIndex,
          barIndex: beat.barIndex,
          bpm: beat.bpm,
          phase: 0,
          intensity: beat.isDownbeat ? 1.0 : this.isFreeSpins ? 0.94 : 0.85,
          isDownbeat: beat.isDownbeat,
        };
        this.emitBeat(payload);
      }
      return;
    }

    // Pre-unlock / silent visual Beat Clock fallback
    this.advanceFallbackClock();
    const wholeBeat = Math.floor(this.fallbackAccumBeats);
    if (wholeBeat > this.fallbackLastWholeBeat) {
      this.fallbackLastWholeBeat = wholeBeat;
      const barIndex = Math.floor(wholeBeat / 4);
      const isDownbeat = wholeBeat % 4 === 0;
      this.emitBeat({
        beatIndex: wholeBeat,
        barIndex,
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
    if (this.fallbackEpochMs === 0) {
      this.fallbackEpochMs = t;
    }
    this.fallbackAccumBeats += dtSec * (this.currentBpm / 60);
  }

  private emitBeat(tick: BeatTick): void {
    for (const listener of this.beatListeners) {
      try {
        listener(tick);
      } catch {
        // Isolate subscriber exceptions so beat clock never stalls
      }
    }
  }

  private emitState(): void {
    const snapshot = this.getState();
    for (const listener of this.stateListeners) {
      try {
        listener(snapshot);
      } catch {
        // Isolate subscriber exceptions
      }
    }
  }
}

/**
 * Shared singleton EDM Beat Clock & SFX engine for PULSE ARCADE / AETHERLAND.
 */
export const edmAudio = new EdmAudioEngine();
edmAudio.attachGlobalGestureUnlock();
