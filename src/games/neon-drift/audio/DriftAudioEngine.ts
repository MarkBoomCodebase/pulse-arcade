import type { DriftBeatTick, DriftWinTier } from '../types';
import { StudioAudioBank } from '../../../core/studioAudio';
import {
  startHeartbeatSuspenseRiser,
  type SuspenseRiserHandle,
} from '../../../core/anticipation';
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
} from '../../aetherland/audio/synthVoices';
import {
  type DriftSfxContext,
  playDriftCoinTickSfx,
  playDriftUiClickSfx,
  playDriftWinFanfareSfx,
  playEngineLaunchSfx,
  playGearShiftBovSfx,
  playReelStopTurboSfx,
  playSlipstreamNitroBurstSfx,
  playTandemSyncLockSfx,
  playTireDriftScreechSfx,
} from './driftSfx';
import { EngineExhaustSynth, IDLE_RPM } from './engineSynth';

export const DRIFT_BASE_BPM = 134;
export const DRIFT_HYPERTUNNEL_BPM = 144;

const LOOKAHEAD_INTERVAL_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.11;
const STEPS_PER_BAR = 16;
const TOTAL_PATTERN_STEPS = 64; // 4-bar midnight street-drift phrase

// E minor dark highway progression: Em -> C -> G -> B7(phrygian tension)
const BAR_BASS_MIDI: readonly number[] = [
  28, // E1 (41.20 Hz)
  36, // C2 (65.41 Hz)
  31, // G1 (49.00 Hz)
  35, // B1 (61.74 Hz)
];

/**
 * Unmistakable Drift-Phonk tuned TR-808 cowbell melody across 4 bars (null = rest).
 */
const COWBELL_HOOK_MIDI: readonly (readonly (number | null)[])[] = [
  // Bar 0 (Em)
  [76, null, 76, 79, null, 76, 83, null, 76, null, 79, null, 76, 74, null, 71],
  // Bar 1 (C)
  [72, null, 72, 76, null, 72, 79, null, 72, null, 76, null, 74, 72, null, 71],
  // Bar 2 (G)
  [79, null, 79, 83, null, 79, 86, null, 79, null, 83, null, 81, 79, null, 76],
  // Bar 3 (B7 turnaround)
  [78, null, 78, 83, null, 78, 86, null, 83, null, 79, null, 78, 76, 74, 71],
];

/**
 * Driving Hyper-Tunnel dark synthwave arpeggio (active at 144 BPM Free Spins).
 */
const HYPER_ARP_MIDI: readonly (readonly number[])[] = [
  [64, 67, 71, 76, 79, 76, 71, 67, 64, 71, 76, 79, 83, 79, 76, 71],
  [60, 64, 67, 72, 76, 72, 67, 64, 60, 67, 72, 76, 79, 76, 72, 67],
  [67, 71, 74, 79, 83, 79, 74, 71, 67, 74, 79, 83, 86, 83, 79, 74],
  [66, 71, 75, 78, 83, 78, 75, 71, 66, 71, 75, 78, 83, 86, 83, 78],
];

const KICK_STEPS_BASE = new Set([0, 3, 6, 8, 10, 14]);
const KICK_STEPS_HYPER = new Set([0, 3, 4, 6, 8, 10, 12, 14]);

export interface DriftAudioState {
  isUnlocked: boolean;
  isPlaying: boolean;
  isHyperTunnel: boolean;
  bpm: number;
  bgmVolume: number;
  sfxVolume: number;
  isMuted: boolean;
  rpm: number;
}

export type DriftBeatListener = (tick: DriftBeatTick) => void;
export type DriftAudioStateListener = (state: DriftAudioState) => void;

interface ScheduledBeat {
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

function create808DriveCurve(amount = 2.4): Float32Array<ArrayBuffer> {
  const n = 512;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i += 1) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = Math.tanh(x * amount);
  }
  return curve;
}

/**
 * 134 / 144 BPM Drift-Phonk & Midnight Synthwave Audio Engine + Continuous
 * Roaring Multi-Cylinder Exhaust Simulator for NEON DRIFT TURBO (PLS-003).
 */
export class DriftAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbInput: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private kickDriveCurve: Float32Array<ArrayBuffer> | null = null;
  private engineSynth: EngineExhaustSynth | null = null;

  private schedulerTimer: number | null = null;
  private visualRafId: number | null = null;

  private isUnlocked = false;
  private isPlaying = false;
  private musicWanted = false;
  private isHyperTunnel = false;
  private isMuted = false;
  private bgmVolume = 0.62;
  private sfxVolume = 0.85;

  private currentBpm = DRIFT_BASE_BPM;
  private targetBpm = DRIFT_BASE_BPM;
  private nextStepTime = 0;
  private currentStep16 = 0;
  private totalBeatCount = 0;

  private pendingVisualBeats: ScheduledBeat[] = [];
  private lastBeatAudioTime = 0;
  private lastBeatDurationSec = 60 / DRIFT_BASE_BPM;
  private lastEmittedBeatIndex = -1;

  // Wall-clock visual Beat Clock fallback prior to browser autoplay unlock
  private fallbackAccumBeats = 0;
  private fallbackLastMs = nowMs();
  private fallbackLastWholeBeat = -1;

  private lastCoinTickMs = 0;
  private desiredRpm = IDLE_RPM;
  private desiredThrottle = 0.16;

  // Production Magnific ElevenLabs Street-Race Announcer VO & Twin-Turbo SFX
  private readonly studioBank = new StudioAudioBank({
    voNitro: '/assets/neon-drift/vo-nitro.mp3',
    voFreeSpins: '/assets/neon-drift/vo-freespins.mp3',
    voMegaWin: '/assets/neon-drift/vo-megawin.mp3',
    sfxTurboNitro: '/assets/neon-drift/sfx-turbo-nitro.mp3',
  });

  private beatListeners = new Set<DriftBeatListener>();
  private stateListeners = new Set<DriftAudioStateListener>();
  private detachGlobalUnlock: (() => void) | null = null;
  private readonly onContextStateChange = () => {
    this.handleContextStateChange();
  };
  private disposed = false;

  /**
   * Attach capture-phase global gesture & visibility listeners so iOS Safari unlocks
   * on first tap inside Neon Drift Turbo and recovers cleanly after app switching.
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

  public async unlock(): Promise<boolean> {
    if (this.disposed || typeof window === 'undefined') return false;

    try {
      // 1. Prime iOS Safari playback session synchronously BEFORE any await
      primeIosAudioSession();

      // 2. Create AudioContext & graph synchronously inside the active user gesture
      if (!this.ctx) {
        const AudioCtxCtor =
          window.AudioContext || (window as WebkitWindow).webkitAudioContext;
        if (!AudioCtxCtor) return false;
        this.ctx = new AudioCtxCtor();
        this.ctx.addEventListener('statechange', this.onContextStateChange);
        this.buildAudioGraph(this.ctx);
      }

      // 3. Synchronously kick with 1-sample silent buffer + invoke resume()
      //    Handles BOTH 'suspended' AND iOS Safari's 'interrupted' state!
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
      if (this.engineSynth) {
        this.engineSynth.start();
        this.engineSynth.setRpm(this.desiredRpm, this.desiredThrottle);
        this.engineSynth.setActiveLevel(this.musicWanted && !this.isMuted);
      }
      if (this.musicWanted) {
        if (!this.isPlaying) {
          this.beginSequencer();
        } else if (this.nextStepTime < this.ctx.currentTime - 0.25) {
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

  public startMusic(): void {
    if (this.disposed) return;
    this.musicWanted = true;

    if (isAudioContextRunning(this.ctx)) {
      if (this.engineSynth) {
        this.engineSynth.start();
        this.engineSynth.setActiveLevel(!this.isMuted);
      }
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
    this.engineSynth?.setActiveLevel(false);
    this.pendingVisualBeats.length = 0;

    this.fallbackAccumBeats = this.totalBeatCount;
    this.fallbackLastMs = nowMs();
    this.fallbackLastWholeBeat = Math.floor(this.fallbackAccumBeats);

    this.emitState();
  }

  /**
   * Ramp seamlessly between 134 BPM Midnight Highway and 144 BPM Hyper-Tunnel Free Spins.
   */
  public setHyperTunnelMode(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.isHyperTunnel === next) return;
    this.isHyperTunnel = next;
    this.targetBpm = next ? DRIFT_HYPERTUNNEL_BPM : DRIFT_BASE_BPM;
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
    this.engineSynth?.setActiveLevel(this.musicWanted && !this.isMuted);
    this.emitState();
  }

  /**
   * Update continuous multi-cylinder exhaust RPM (`2200..9200`) and throttle (`0..1`).
   */
  public setEngineRpm(rpm: number, throttle = 0.35): void {
    this.desiredRpm = rpm;
    this.desiredThrottle = throttle;
    this.engineSynth?.setRpm(rpm, throttle);
  }

  /**
   * Rev the exhaust simulator aggressively to `peakRpm` for `durationMs`.
   */
  public revEngineBurst(peakRpm = 8500, durationMs = 680): void {
    this.desiredRpm = peakRpm;
    this.desiredThrottle = 0.96;
    this.engineSynth?.revBurst(peakRpm, durationMs);
  }

  public getState(): DriftAudioState {
    return {
      isUnlocked: this.isUnlocked,
      isPlaying: this.isPlaying,
      isHyperTunnel: this.isHyperTunnel,
      bpm: Number(this.currentBpm.toFixed(1)),
      bgmVolume: this.bgmVolume,
      sfxVolume: this.sfxVolume,
      isMuted: this.isMuted,
      rpm: this.engineSynth ? this.engineSynth.getCurrentRpm() : Math.round(this.desiredRpm),
    };
  }

  public subscribeState(listener: DriftAudioStateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.getState());
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public onBeat(listener: DriftBeatListener): () => void {
    this.beatListeners.add(listener);
    this.ensureVisualLoop();
    return () => {
      this.beatListeners.delete(listener);
      if (this.beatListeners.size === 0 && !this.isPlaying) {
        this.stopVisualLoop();
      }
    };
  }

  public getCurrentBeatTick(): DriftBeatTick {
    if (this.ctx && this.isPlaying && this.ctx.state === 'running') {
      const now = this.ctx.currentTime;
      const beatDur = Math.max(0.25, this.lastBeatDurationSec);
      const elapsed = Math.max(0, now - this.lastBeatAudioTime);
      const phase = (((elapsed % beatDur) + beatDur) % beatDur) / beatDur;
      const beatIndex = Math.max(0, this.lastEmittedBeatIndex);
      const barIndex = Math.floor(beatIndex / 4);
      const isDownbeat = beatIndex % 4 === 0;
      const baseIntensity = Math.exp(-4.5 * phase);
      return {
        beatIndex,
        barIndex,
        bpm: Number(this.currentBpm.toFixed(1)),
        phase,
        intensity: Math.min(1, baseIntensity * (this.isHyperTunnel ? 1.0 : 0.85)),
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
      intensity: Math.min(1, Math.exp(-4.2 * phase) * (this.isHyperTunnel ? 0.94 : 0.76)),
      isDownbeat,
    };
  }

  // ---------------------------------------------------------------------------
  // Street-Racing & Drift SFX Public API
  // ---------------------------------------------------------------------------

  public playEngineLaunch(): void {
    this.revEngineBurst(7800, 620);
    const sfx = this.getReadySfxContext(true);
    if (!sfx) return;
    playEngineLaunchSfx(sfx);
  }

  public playReelStopTurbo(colIndex: number, isScatter = false): void {
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playReelStopTurboSfx(sfx, colIndex, isScatter);
  }

  public playGearShiftBov(gearIndex: number): void {
    this.revEngineBurst(Math.min(9200, 5600 + gearIndex * 580), 540);
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playGearShiftBovSfx(sfx, gearIndex);
  }

  public playTireDriftScreech(durationSec = 0.72): void {
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playTireDriftScreechSfx(sfx, durationSec);
  }

  public playSlipstreamNitroBurst(): void {
    this.revEngineBurst(9200, 880);
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playSlipstreamNitroBurstSfx(sfx);
    this.studioBank.playSfx(sfx.ctx, sfx.sfxInput, 'sfxTurboNitro', {
      volume: 0.78,
      cooldownMs: 900,
    });
    this.studioBank.playVoice(sfx.ctx, sfx.sfxInput, 'voNitro', {
      volume: 1.08,
      bgmGain: this.bgmGain,
      duckRatio: 0.38,
      cooldownMs: 1600,
    });
  }

  public playHyperTunnelTrigger(): void {
    this.revEngineBurst(9400, 1200);
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playSlipstreamNitroBurstSfx(sfx);
    this.studioBank.playSfx(sfx.ctx, sfx.sfxInput, 'sfxTurboNitro', {
      volume: 0.85,
      rate: 1.08,
      cooldownMs: 800,
    });
    this.studioBank.playVoice(sfx.ctx, sfx.sfxInput, 'voFreeSpins', {
      volume: 1.12,
      bgmGain: this.bgmGain,
      duckRatio: 0.35,
      cooldownMs: 1800,
    });
  }

  public playTandemSyncLock(): void {
    this.revEngineBurst(7200, 480);
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playTandemSyncLockSfx(sfx);
  }

  public playDriftWinFanfare(tier: DriftWinTier): void {
    if (tier === 'APEX_OVERDRIVE' || tier === 'SUPER_DRIFT') {
      this.revEngineBurst(9200, 1400);
    } else if (tier === 'TURBO_WIN') {
      this.revEngineBurst(8200, 820);
    }
    const sfx = this.getReadySfxContext();
    if (!sfx) return;
    playDriftWinFanfareSfx(sfx, tier);
    if (tier === 'TURBO_WIN' || tier === 'SUPER_DRIFT' || tier === 'APEX_OVERDRIVE') {
      this.studioBank.playSfx(sfx.ctx, sfx.sfxInput, 'sfxTurboNitro', {
        volume: tier === 'APEX_OVERDRIVE' ? 0.88 : 0.68,
        cooldownMs: 1100,
      });
      this.studioBank.playVoice(sfx.ctx, sfx.sfxInput, 'voMegaWin', {
        volume: 1.12,
        bgmGain: this.bgmGain,
        duckRatio: 0.35,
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
    playDriftCoinTickSfx(sfx, pitchFactor);
  }

  public playUiClick(): void {
    const sfx = this.getReadySfxContext(true);
    if (!sfx) return;
    playDriftUiClickSfx(sfx);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.detachGlobalUnlock?.();
    this.detachGlobalUnlock = null;
    this.stopMusic();
    this.studioBank.dispose();
    this.stopVisualLoop();
    this.engineSynth?.dispose();
    this.engineSynth = null;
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
  // Internal Audio Graph & Drift-Phonk Sequencer
  // ---------------------------------------------------------------------------

  private buildAudioGraph(ctx: AudioContext): void {
    this.noiseBuffer = createNoiseBuffer(ctx, 2.0);
    this.kickDriveCurve = create808DriveCurve(2.5);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-11, ctx.currentTime);
    compressor.knee.setValueAtTime(14, ctx.currentTime);
    compressor.ratio.setValueAtTime(6.5, ctx.currentTime);
    compressor.attack.setValueAtTime(0.003, ctx.currentTime);
    compressor.release.setValueAtTime(0.16, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.9, ctx.currentTime);

    const bgmGain = ctx.createGain();
    bgmGain.gain.setValueAtTime(this.bgmVolume, ctx.currentTime);

    const sfxGain = ctx.createGain();
    sfxGain.gain.setValueAtTime(this.sfxVolume, ctx.currentTime);

    // Dark tunnel plate reverb send
    const reverbInput = ctx.createGain();
    reverbInput.gain.setValueAtTime(0.22, ctx.currentTime);
    const convolver = ctx.createConvolver();
    convolver.buffer = createMainstageImpulse(ctx, 1.15, 3.2);
    const revHp = ctx.createBiquadFilter();
    revHp.type = 'highpass';
    revHp.frequency.setValueAtTime(280, ctx.currentTime);

    reverbInput.connect(convolver);
    convolver.connect(revHp);
    revHp.connect(compressor);

    bgmGain.connect(compressor);
    sfxGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Continuous roaring exhaust routed into sfxGain so SFX slider controls engine loudness
    this.engineSynth = new EngineExhaustSynth(ctx, sfxGain);

    this.masterGain = masterGain;
    this.bgmGain = bgmGain;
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

      this.scheduleStep16(this.currentStep16, this.nextStepTime, step16Dur);

      this.nextStepTime += step16Dur;
      this.currentStep16 = (this.currentStep16 + 1) % TOTAL_PATTERN_STEPS;
    }
  }

  private scheduleStep16(step64: number, time: number, step16Dur: number): void {
    if (!this.ctx || !this.bgmGain || !this.reverbInput || !this.noiseBuffer) return;

    const barIdx = Math.floor(step64 / STEPS_PER_BAR);
    const stepInBar = step64 % STEPS_PER_BAR;
    const isQuarterBeat = stepInBar % 4 === 0;
    const hyper = this.isHyperTunnel;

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

      if (this.pendingVisualBeats.length > 32) {
        this.pendingVisualBeats.splice(0, this.pendingVisualBeats.length - 16);
      }
    }

    // 1. Punchy Distorted 808 Drift Kick
    const kickPattern = hyper ? KICK_STEPS_HYPER : KICK_STEPS_BASE;
    if (kickPattern.has(stepInBar)) {
      this.trigger808Kick(time, stepInBar === 0 ? 1.0 : 0.86);
    }

    // 2. Snappy Phonk Snare on beats 2 & 4
    if (stepInBar === 4 || stepInBar === 12) {
      this.triggerPhonkSnare(time, hyper ? 0.9 : 0.78);
    }

    // 3. Crisp 16th-Note Hi-Hats (+ rapid 32nd-note trap rolls on bar turnaround!)
    const hatAccent = stepInBar % 4 === 2 ? 0.62 : 0.36;
    this.triggerDriftHat(time, stepInBar % 4 === 2 && hyper, hatAccent);
    if ((barIdx === 3 && stepInBar >= 14) || (hyper && stepInBar === 11)) {
      this.triggerDriftHat(time + step16Dur * 0.5, false, 0.42);
    }

    // 4. Driving Rolling 16th-Note Midnight Synthwave Saw Bass
    const bassMidi = BAR_BASS_MIDI[barIdx];
    this.triggerSynthwaveBass(
      time,
      stepInBar % 4 === 2 ? bassMidi + 12 : bassMidi,
      step16Dur * 0.88,
      stepInBar % 4 === 0 ? 0.72 : 0.52,
    );

    // 5. Iconic Drift-Phonk Tuned TR-808 Metallic Cowbell Hook!
    const cowMidi = COWBELL_HOOK_MIDI[barIdx][stepInBar];
    if (cowMidi !== null) {
      this.triggerPhonkCowbell(time, cowMidi, hyper ? 0.64 : 0.52);
    }

    // 6. Dark Neon Hyper-Tunnel 16th Arpeggio (full overdrive in Free Spins, subtle lead in bar 2-3 base)
    if (hyper || (barIdx >= 2 && stepInBar % 2 === 0)) {
      const arpMidi = HYPER_ARP_MIDI[barIdx][stepInBar];
      this.triggerDarkNeonArp(
        time,
        arpMidi,
        step16Dur * (hyper ? 0.82 : 1.15),
        hyper ? 0.46 : 0.24,
        hyper,
      );
    }
  }

  private trigger808Kick(time: number, vel: number): void {
    if (!this.ctx || !this.bgmGain || !this.kickDriveCurve) return;
    const osc = this.ctx.createOscillator();
    const shaper = this.ctx.createWaveShaper();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(142, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.055);
    osc.frequency.exponentialRampToValueAtTime(36, time + 0.26);

    shaper.curve = this.kickDriveCurve;
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(280, time);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.68 * vel, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.3);

    osc.connect(shaper);
    shaper.connect(lp);
    lp.connect(g);
    g.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + 0.32);
  }

  private triggerPhonkSnare(time: number, vel: number): void {
    if (!this.ctx || !this.bgmGain || !this.reverbInput || !this.noiseBuffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1850, time);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, time);
    ng.gain.linearRampToValueAtTime(0.32 * vel, time + 0.003);
    ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);

    noise.connect(hp);
    hp.connect(ng);
    ng.connect(this.bgmGain);
    ng.connect(this.reverbInput);
    noise.start(time, Math.random() * 1.2, 0.16);

    const body = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(220, time);
    body.frequency.exponentialRampToValueAtTime(125, time + 0.048);
    bg.gain.setValueAtTime(0.24 * vel, time);
    bg.gain.exponentialRampToValueAtTime(0.0001, time + 0.075);
    body.connect(bg);
    bg.connect(this.bgmGain);
    body.start(time);
    body.stop(time + 0.082);
  }

  private triggerDriftHat(time: number, open: boolean, vel: number): void {
    if (!this.ctx || !this.bgmGain || !this.noiseBuffer) return;
    const dur = open ? 0.14 : 0.038;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(open ? 7400 : 9200, time);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.15 * vel, time + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    src.connect(hp);
    hp.connect(g);
    g.connect(this.bgmGain);
    src.start(time, Math.random() * 1.3, dur + 0.015);
  }

  /**
   * Iconic TR-808 tuned metallic Drift-Phonk Cowbell (twin square oscillators @ 1 : 1.481 ratio).
   */
  private triggerPhonkCowbell(time: number, midi: number, vel: number): void {
    if (!this.ctx || !this.bgmGain || !this.reverbInput) return;
    const f1 = midiToFreq(midi);
    const f2 = f1 * 1.481;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'square';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(f1, time);
    osc2.frequency.setValueAtTime(f2, time);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(f1 * 1.32, time);
    bp.Q.setValueAtTime(3.2, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.16 * vel, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);

    osc1.connect(bp);
    osc2.connect(bp);
    bp.connect(g);
    g.connect(this.bgmGain);

    const rev = this.ctx.createGain();
    rev.gain.setValueAtTime(0.28, time);
    g.connect(rev);
    rev.connect(this.reverbInput);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + 0.16);
    osc2.stop(time + 0.16);
  }

  private triggerSynthwaveBass(
    time: number,
    midi: number,
    dur: number,
    vel: number,
  ): void {
    if (!this.ctx || !this.bgmGain) return;
    const freq = midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    lp.type = 'lowpass';
    lp.Q.setValueAtTime(2.6, time);
    lp.frequency.setValueAtTime(980, time);
    lp.frequency.exponentialRampToValueAtTime(210, time + dur);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.2 * vel, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.02);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  private triggerDarkNeonArp(
    time: number,
    midi: number,
    dur: number,
    vel: number,
    bright: boolean,
  ): void {
    if (!this.ctx || !this.bgmGain || !this.reverbInput) return;
    const freq = midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    lp.type = 'lowpass';
    lp.Q.setValueAtTime(bright ? 4.5 : 2.2, time);
    lp.frequency.setValueAtTime(bright ? 3600 : 1850, time);
    lp.frequency.exponentialRampToValueAtTime(480, time + dur);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.14 * vel, time + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.03);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.bgmGain);
    g.connect(this.reverbInput);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private getReadySfxContext(allowLazyUnlock = false): DriftSfxContext | null {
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
  // Visual BeatTick Dispatcher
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
        this.emitBeat({
          beatIndex: beat.beatIndex,
          barIndex: beat.barIndex,
          bpm: beat.bpm,
          phase: 0,
          intensity: beat.isDownbeat ? 1.0 : this.isHyperTunnel ? 0.95 : 0.86,
          isDownbeat: beat.isDownbeat,
        });
      }
      return;
    }

    this.advanceFallbackClock();
    const whole = Math.floor(this.fallbackAccumBeats);
    if (whole > this.fallbackLastWholeBeat) {
      this.fallbackLastWholeBeat = whole;
      this.emitBeat({
        beatIndex: whole,
        barIndex: Math.floor(whole / 4),
        bpm: Number(this.currentBpm.toFixed(1)),
        phase: 0,
        intensity: whole % 4 === 0 ? 0.94 : 0.78,
        isDownbeat: whole % 4 === 0,
      });
    }
  }

  private advanceFallbackClock(): void {
    const t = nowMs();
    const dtSec = Math.max(0, Math.min(0.25, (t - this.fallbackLastMs) / 1000));
    this.fallbackLastMs = t;
    this.fallbackAccumBeats += dtSec * (this.currentBpm / 60);
  }

  private emitBeat(tick: DriftBeatTick): void {
    for (const listener of this.beatListeners) {
      try {
        listener(tick);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  private activeRiser: SuspenseRiserHandle | null = null;

  public startAnticipationRiser(durationSec = 1.25): void {
    this.activeRiser?.stop();
    this.activeRiser = startHeartbeatSuspenseRiser(this.ctx, this.sfxGain, durationSec, 220);
  }

  public stopAnticipationRiser(hit?: boolean): void {
    this.activeRiser?.stop(hit);
    this.activeRiser = null;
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

/**
 * Shared singleton Drift-Phonk Beat Clock, Roaring Exhaust & SFX engine for NEON DRIFT TURBO.
 */
export const driftAudio = new DriftAudioEngine();
driftAudio.attachGlobalGestureUnlock();
