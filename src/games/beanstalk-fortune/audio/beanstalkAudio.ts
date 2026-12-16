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
} from '../../aetherland/audio/synthVoices';

export type BeanstalkAudioPotId = 'gold' | 'emerald' | 'crimson';

export const BEANSTALK_BASE_BPM = 112;
export const BEANSTALK_BONUS_BPM = 126;

export type BeanstalkVoiceKey = 'voPotBurst' | 'voGrandWheel' | 'voGrandWin';
export type BeanstalkStudioClipKey = BeanstalkVoiceKey | 'sfxBeanGrow';

export const BEANSTALK_STUDIO_CLIPS: Readonly<Record<BeanstalkStudioClipKey, string>> = {
  voPotBurst: '/assets/beanstalk-fortune/vo-pot-burst.mp3',
  voGrandWheel: '/assets/beanstalk-fortune/vo-grand-wheel.mp3',
  voGrandWin: '/assets/beanstalk-fortune/vo-grand-win.mp3',
  sfxBeanGrow: '/assets/beanstalk-fortune/sfx-bean-grow.mp3',
};

export interface BeanstalkAudioState {
  isUnlocked: boolean;
  isPlaying: boolean;
  isBonusMode: boolean;
  bpm: number;
  isMuted: boolean;
  bgmVolume: number;
  sfxVolume: number;
}

export type BeanstalkAudioStateListener = (state: BeanstalkAudioState) => void;
export type BeanstalkBeatListener = (strength: number, step: number) => void;

type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

const LOOKAHEAD_INTERVAL_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.12;
const STEPS_PER_BAR = 16;
const TOTAL_PATTERN_STEPS = 64;

/**
 * 4-Bar Sunlit Fairytale G-Major Storybook Progression:
 * Bar 0: Gmaj9 | Bar 1: Em7 | Bar 2: Cmaj9 | Bar 3: D7sus4 -> D7
 */
const BAR_BASS_MIDI: readonly number[] = [
  43, // G2
  40, // E2
  48, // C3
  50, // D3
];

const BAR_PIZZ_CHORDS: readonly (readonly number[])[] = [
  [55, 59, 62, 66], // Gmaj7 (G3, B3, D4, F#4)
  [52, 55, 59, 62], // Em7   (E3, G3, B3, D4)
  [48, 52, 55, 59], // Cmaj7 (C3, E3, G3, B3)
  [50, 55, 57, 62], // D7sus4(D3, G3, A3, D4)
];

/**
 * Joyful bouncy wooden marimba / fairy-harp arpeggios across 4 bars (16th notes, 0 = rest).
 */
const HARP_ARPEGGIO_MIDI: readonly (readonly number[])[] = [
  [67, 0, 71, 74, 79, 0, 74, 71, 67, 0, 74, 78, 79, 0, 83, 79],
  [64, 0, 67, 71, 76, 0, 71, 67, 64, 0, 71, 74, 76, 0, 79, 76],
  [60, 0, 64, 67, 72, 0, 76, 72, 67, 0, 72, 76, 79, 0, 76, 72],
  [62, 0, 66, 69, 74, 0, 78, 74, 69, 0, 74, 78, 81, 0, 78, 74],
];

/**
 * Warm whimsical wooden flute melody (G-Major pentatonic / Lydian fairytale motif, 0 = rest).
 */
const FLUTE_MELODY_MIDI: readonly (readonly number[])[] = [
  [79, 0, 0, 81, 83, 0, 79, 0, 74, 0, 76, 0, 79, 0, 0, 0],
  [76, 0, 0, 79, 83, 0, 79, 0, 76, 0, 74, 0, 71, 0, 0, 0],
  [72, 0, 74, 0, 76, 0, 79, 0, 84, 0, 83, 0, 79, 0, 76, 0],
  [74, 0, 76, 0, 78, 0, 81, 0, 86, 0, 83, 0, 81, 0, 78, 0],
];

/**
 * Exciting Hold & Win Adventure Glockenspiel / Celesta sparkle pattern.
 */
const BONUS_CELESTA_MIDI: readonly (readonly number[])[] = [
  [79, 83, 86, 91, 86, 83, 79, 83, 86, 91, 95, 91, 86, 83, 79, 86],
  [76, 79, 83, 88, 83, 79, 76, 79, 83, 88, 91, 88, 83, 79, 76, 83],
  [72, 76, 79, 84, 79, 76, 72, 76, 79, 84, 88, 84, 79, 76, 72, 79],
  [74, 78, 81, 86, 81, 78, 74, 78, 81, 86, 90, 93, 90, 86, 81, 78],
];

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
 * Playful Fairytale Storybook Web Audio & ElevenLabs Studio Audio Engine
 * for BEANSTALK FORTUNE (`PLS-010`).
 *
 * - Base Game (112 BPM): bouncy pizzicato strings, wooden marimba/harp arpeggios,
 *   warm storybook flute melody, light woodland shaker.
 * - Hold & Win Adventure Mode (126 BPM): driving orchestral timpani, sparkling
 *   celesta/glockenspiel arpeggios, heroic pizzicato strings.
 * - Strict iOS Safari / WKWebView Silent-Switch unlock via `iosUnlock.ts`.
 * - `StudioAudioBank` (`voPotBurst`, `voGrandWheel`, `voGrandWin`, `sfxBeanGrow`)
 *   with automatic `0.36` BGM ducking & anti-overlap voice channel.
 */
export class BeanstalkAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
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
  private bgmVolume = 0.54;
  private sfxVolume = 0.9;

  private currentBpm = BEANSTALK_BASE_BPM;
  private targetBpm = BEANSTALK_BASE_BPM;
  private nextStepTime = 0;
  private currentStep64 = 0;

  private activeRiser: SuspenseRiserHandle | null = null;
  private activeTimpaniTimer: number | null = null;
  private lastWheelTickMs = 0;

  private readonly studioBank = new StudioAudioBank<BeanstalkStudioClipKey>({
    voPotBurst: BEANSTALK_STUDIO_CLIPS.voPotBurst,
    voGrandWheel: BEANSTALK_STUDIO_CLIPS.voGrandWheel,
    voGrandWin: BEANSTALK_STUDIO_CLIPS.voGrandWin,
    sfxBeanGrow: BEANSTALK_STUDIO_CLIPS.sfxBeanGrow,
  });

  private readonly stateListeners = new Set<BeanstalkAudioStateListener>();
  private readonly beatListeners = new Set<BeanstalkBeatListener>();
  private detachGlobalUnlock: (() => void) | null = null;

  private readonly onContextStateChange = () => {
    this.handleContextStateChange();
  };

  constructor() {
    if (typeof window !== 'undefined') {
      this.detachGlobalUnlock = registerGlobalGestureUnlock(
        () => {
          if (this.musicWanted || this.ctx) {
            void this.unlock();
          }
        },
        () => {
          this.handleVisibilityResume();
        },
      );
    }
  }

  public getState(): BeanstalkAudioState {
    return {
      isUnlocked: this.isUnlocked,
      isPlaying: this.isPlaying,
      isBonusMode: this.isBonusMode,
      bpm: Math.round(this.currentBpm),
      isMuted: this.isMuted,
      bgmVolume: this.bgmVolume,
      sfxVolume: this.sfxVolume,
    };
  }

  public subscribe(listener: BeanstalkAudioStateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.getState());
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public onBeat(listener: BeanstalkBeatListener): () => void {
    this.beatListeners.add(listener);
    return () => {
      this.beatListeners.delete(listener);
    };
  }

  private emitState(): void {
    const snap = this.getState();
    for (const listener of this.stateListeners) {
      listener(snap);
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;

    const Ctor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
    if (!Ctor) return null;

    const ctx = new Ctor();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.isMuted ? 0 : 1;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 18;
    compressor.ratio.value = 3.5;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.14;

    const bgm = ctx.createGain();
    bgm.gain.value = this.bgmVolume;

    const sfx = ctx.createGain();
    sfx.gain.value = this.sfxVolume;

    // Gentle sunlit concert-hall storybook reverb send
    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.24;

    const convolver = ctx.createConvolver();
    convolver.buffer = createMainstageImpulse(ctx, 1.45, 3.0);

    const reverbFilter = ctx.createBiquadFilter();
    reverbFilter.type = 'lowpass';
    reverbFilter.frequency.value = 4600;

    bgm.connect(master);
    sfx.connect(master);
    reverbSend.connect(convolver);
    convolver.connect(reverbFilter);
    reverbFilter.connect(master);

    master.connect(compressor);
    compressor.connect(ctx.destination);

    this.masterGain = master;
    this.bgmGain = bgm;
    this.sfxGain = sfx;
    this.reverbInput = reverbSend;
    this.noiseBuffer = createNoiseBuffer(ctx, 1.0);

    ctx.addEventListener?.('statechange', this.onContextStateChange);
    this.studioBank.preloadAll(ctx);

    return ctx;
  }

  private handleContextStateChange(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const running = isAudioContextRunning(ctx);
    this.isUnlocked = running;
    if (running && this.musicWanted && !this.isPlaying) {
      this.startSchedulerLoop();
    }
    this.emitState();
  }

  private handleVisibilityResume(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (needsAudioContextResume(ctx)) {
      primeIosAudioSession();
      void kickAudioContextSync(ctx);
    }
  }

  /**
   * Synchronously unlocks Web Audio + primes iOS Safari silent-switch playback
   * inside the user gesture before any `await`.
   */
  public async unlock(): Promise<boolean> {
    primeIosAudioSession();
    const ctx = this.ensureContext();
    if (!ctx) return false;

    const resumePromise = kickAudioContextSync(ctx);
    this.studioBank.preloadAll(ctx);

    if (resumePromise) {
      try {
        await resumePromise;
      } catch {
        // Retry on next gesture
      }
    }

    const running = isAudioContextRunning(ctx);
    this.isUnlocked = running;
    if (running && this.musicWanted && !this.isPlaying) {
      this.startSchedulerLoop();
    }
    this.emitState();
    return running;
  }

  public startMusic(): void {
    this.musicWanted = true;
    primeIosAudioSession();
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (needsAudioContextResume(ctx)) {
      void kickAudioContextSync(ctx);
    }

    if (isAudioContextRunning(ctx)) {
      this.isUnlocked = true;
      this.startSchedulerLoop();
    }
    this.emitState();
  }

  public stopMusic(): void {
    this.musicWanted = false;
    this.isPlaying = false;
    if (this.schedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.clearPendingBeatTimers();
    this.stopSuspenseHeartbeat(false);
    this.studioBank.stopVoice(this.ctx);
    this.emitState();
  }

  public setBonusMode(active: boolean): void {
    if (this.isBonusMode === active) return;
    this.isBonusMode = active;
    this.targetBpm = active ? BEANSTALK_BONUS_BPM : BEANSTALK_BASE_BPM;
    this.emitState();
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.02);
    }
    this.emitState();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  public setBgmVolume(volume: number): void {
    this.bgmVolume = clamp01(volume);
    if (this.ctx && this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(this.bgmVolume, this.ctx.currentTime, 0.03);
    }
    this.emitState();
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = clamp01(volume);
    if (this.ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.03);
    }
    this.emitState();
  }

  private clearPendingBeatTimers(): void {
    if (typeof window === 'undefined') return;
    for (const id of this.pendingBeatTimers) {
      window.clearTimeout(id);
    }
    this.pendingBeatTimers.clear();
  }

  private startSchedulerLoop(): void {
    if (typeof window === 'undefined' || !this.ctx) return;
    if (this.schedulerTimer !== null) return;

    this.isPlaying = true;
    this.nextStepTime = this.ctx.currentTime + 0.04;
    this.schedulerTimer = window.setInterval(() => {
      this.schedulerTick();
    }, LOOKAHEAD_INTERVAL_MS);
    this.emitState();
  }

  private schedulerTick(): void {
    const ctx = this.ctx;
    if (!ctx || !this.isPlaying || !isAudioContextRunning(ctx)) return;

    if (Math.abs(this.currentBpm - this.targetBpm) > 0.25) {
      this.currentBpm += (this.targetBpm - this.currentBpm) * 0.14;
    } else {
      this.currentBpm = this.targetBpm;
    }

    const stepDur = 60 / this.currentBpm / 4;
    const horizon = ctx.currentTime + SCHEDULE_AHEAD_SEC;

    while (this.nextStepTime < horizon) {
      this.scheduleStep(this.currentStep64, this.nextStepTime, stepDur);
      this.nextStepTime += stepDur;
      this.currentStep64 = (this.currentStep64 + 1) % TOTAL_PATTERN_STEPS;
    }
  }

  private scheduleStep(step64: number, time: number, stepDur: number): void {
    const ctx = this.ctx;
    const bgm = this.bgmGain;
    if (!ctx || !bgm) return;

    const bar = Math.floor(step64 / STEPS_PER_BAR) % 4;
    const step = step64 % STEPS_PER_BAR;

    // 1. Bouncy Storybook Pizzicato Bass & Chord Accompaniment
    if (step === 0 || step === 8 || (this.isBonusMode && (step === 4 || step === 12))) {
      const bassMidi = BAR_BASS_MIDI[bar];
      const octaveBoost = step === 8 ? 7 : 0; // playful 5th bounce (oom-pah fairytale feel!)
      this.triggerPizzicatoNote(ctx, bgm, midiToFreq(bassMidi + octaveBoost), time, 0.24, 0.26, -0.18);
    }

    if (step === 4 || step === 12 || (this.isBonusMode && (step === 2 || step === 10))) {
      const chord = BAR_PIZZ_CHORDS[bar];
      for (let i = 0; i < chord.length; i += 1) {
        this.triggerPizzicatoNote(
          ctx,
          bgm,
          midiToFreq(chord[i]),
          time + i * 0.008,
          0.16,
          this.isBonusMode ? 0.11 : 0.09,
          (i - 1.5) * 0.22,
        );
      }
    }

    // 2. Woodland Marimba / Fairy Harp Arpeggio
    const harpMidi = HARP_ARPEGGIO_MIDI[bar][step];
    if (harpMidi > 0) {
      this.triggerMarimbaHarp(
        ctx,
        bgm,
        midiToFreq(harpMidi),
        time,
        this.isBonusMode ? 0.14 : 0.12,
        step % 2 === 0 ? -0.24 : 0.24,
      );
    }

    // 3. Whimsical Storybook Flute Melody (Base Mode) OR Sparkling Adventure Celesta (Hold & Win)
    if (this.isBonusMode) {
      const celestaMidi = BONUS_CELESTA_MIDI[bar][step];
      if (celestaMidi > 0 && (step % 2 === 0 || step === 15)) {
        this.triggerCelestaNote(ctx, bgm, midiToFreq(celestaMidi), time, 0.11, (step % 4 - 1.5) * 0.25);
      }
      // Orchestral adventure timpani groove on downbeats & syncopated pickup
      if (step === 0 || step === 6 || step === 8 || step === 14) {
        const timpMidi = BAR_BASS_MIDI[bar] - 12 + (step === 6 || step === 14 ? 7 : 0);
        this.triggerTimpani(ctx, bgm, midiToFreq(timpMidi), time, step === 0 ? 0.34 : 0.22);
      }
    } else {
      const fluteMidi = FLUTE_MELODY_MIDI[bar][step];
      if (fluteMidi > 0) {
        this.triggerWoodFlute(ctx, bgm, midiToFreq(fluteMidi), time, stepDur * 2.2, 0.11);
      }
      // Gentle light woodland tambourine / leaf shaker on offbeats
      if (step === 2 || step === 6 || step === 10 || step === 14) {
        this.triggerLightShaker(ctx, bgm, time, 0.045);
      }
    }

    // Beat pulse callback on quarter notes for subtle meadow sway sync
    if (step % 4 === 0 && typeof window !== 'undefined' && this.beatListeners.size > 0) {
      const delayMs = Math.max(0, (time - ctx.currentTime) * 1000);
      const strength = step === 0 ? 1 : 0.6;
      const timerId = window.setTimeout(() => {
        this.pendingBeatTimers.delete(timerId);
        for (const fn of this.beatListeners) {
          fn(strength, step64);
        }
      }, delayMs);
      this.pendingBeatTimers.add(timerId);
    }
  }

  // ============================================================================
  // SYNTHESIZED FAIRYTALE INSTRUMENTS
  // ============================================================================

  private triggerPizzicatoNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    dur: number,
    gainVal: number,
    pan: number,
  ): void {
    try {
      const osc = ctx.createOscillator();
      const body = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const panner = createSafePanner(ctx, pan);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      body.type = 'sine';
      body.frequency.setValueAtTime(freq * 2, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(2800, freq * 5.2), time);
      filter.frequency.exponentialRampToValueAtTime(Math.max(260, freq * 1.4), time + dur);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(gainVal, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(filter);
      body.connect(filter);
      filter.connect(gain);
      gain.connect(panner);
      panner.connect(dest);

      osc.start(time);
      body.start(time);
      osc.stop(time + dur + 0.02);
      body.stop(time + dur + 0.02);
    } catch {
      // ignore scheduling error
    }
  }

  private triggerMarimbaHarp(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    gainVal: number,
    pan: number,
  ): void {
    try {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overGain = ctx.createGain();
      const panner = createSafePanner(ctx, pan);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 4, time); // wooden marimba 4th harmonic pop

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(gainVal, time + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);

      overGain.gain.setValueAtTime(0.0001, time);
      overGain.gain.linearRampToValueAtTime(gainVal * 0.24, time + 0.004);
      overGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

      osc.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(panner);
      panner.connect(dest);
      if (this.reverbInput) panner.connect(this.reverbInput);

      osc.start(time);
      overtone.start(time);
      osc.stop(time + 0.3);
      overtone.stop(time + 0.06);
    } catch {
      // ignore
    }
  }

  private triggerWoodFlute(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    dur: number,
    gainVal: number,
  ): void {
    try {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.992, time);
      osc.frequency.linearRampToValueAtTime(freq, time + 0.04);

      // Gentle storybook flute vibrato
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(5.2, time);
      lfoGain.gain.setValueAtTime(freq * 0.007, time);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(gainVal, time + 0.045);
      gain.gain.setValueAtTime(gainVal * 0.88, time + Math.max(0.06, dur * 0.72));
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(gain);
      gain.connect(dest);
      if (this.reverbInput) gain.connect(this.reverbInput);

      osc.start(time);
      lfo.start(time);
      osc.stop(time + dur + 0.03);
      lfo.stop(time + dur + 0.03);
    } catch {
      // ignore
    }
  }

  private triggerCelestaNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    gainVal: number,
    pan: number,
  ): void {
    try {
      const osc = ctx.createOscillator();
      const bell = ctx.createOscillator();
      const gain = ctx.createGain();
      const panner = createSafePanner(ctx, pan);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq * 3.0, time);

      const bellGain = ctx.createGain();
      bellGain.gain.setValueAtTime(0.22, time);
      bellGain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(gainVal, time + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.34);

      osc.connect(gain);
      bell.connect(bellGain);
      bellGain.connect(gain);
      gain.connect(panner);
      panner.connect(dest);
      if (this.reverbInput) panner.connect(this.reverbInput);

      osc.start(time);
      bell.start(time);
      osc.stop(time + 0.36);
      bell.stop(time + 0.1);
    } catch {
      // ignore
    }
  }

  private triggerTimpani(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    gainVal: number,
  ): void {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 1.38, time);
      osc.frequency.exponentialRampToValueAtTime(Math.max(46, freq), time + 0.09);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(gainVal, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.36);

      osc.connect(gain);
      gain.connect(dest);

      osc.start(time);
      osc.stop(time + 0.38);
    } catch {
      // ignore
    }
  }

  private triggerLightShaker(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    gainVal: number,
  ): void {
    if (!this.noiseBuffer) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6200;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(gainVal, time + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(dest);
      src.start(time);
      src.stop(time + 0.07);
    } catch {
      // ignore
    }
  }

  // ============================================================================
  // STORYBOOK INTERACTIVE SFX & STUDIO VOICEOVERS
  // ============================================================================

  private ensureActiveSfxContext(): { ctx: AudioContext; sfx: GainNode } | null {
    const ctx = this.ctx;
    const sfx = this.sfxGain;
    if (!ctx || !sfx || this.isMuted || !isAudioContextRunning(ctx)) return null;
    return { ctx, sfx };
  }

  /** Crisp wooden storybook button tap */
  public playUiClick(): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

      osc.connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.075);
    } catch {
      // ignore
    }
  }

  /** Playful wooden click + soft harp upward swoosh when starting a spin */
  public playSpinStart(): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    const notes = [67, 71, 74, 79]; // G4 B4 D5 G5
    notes.forEach((midi, idx) => {
      this.triggerMarimbaHarp(ctx, sfx, midiToFreq(midi), now + idx * 0.032, 0.14, (idx - 1.5) * 0.2);
    });
  }

  /** Cushioned wooden storybook thump when a reel column lands */
  public playReelStop(colIndex: number): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    try {
      const baseHz = 135 + colIndex * 18;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseHz * 1.45, now);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.65, now + 0.085);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      osc.connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch {
      // ignore
    }
  }

  /** Ascending fairy-dust sparkle chime when a Magic Bean launches toward a top Pot */
  public playBeanLaunch(potId: BeanstalkAudioPotId): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    const scale =
      potId === 'gold'
        ? [79, 83, 86, 91]
        : potId === 'emerald'
          ? [76, 81, 84, 88]
          : [81, 86, 89, 93];
    const pan = potId === 'gold' ? -0.45 : potId === 'emerald' ? 0 : 0.45;
    scale.forEach((midi, i) => {
      this.triggerCelestaNote(ctx, sfx, midiToFreq(midi), now + i * 0.045, 0.16, pan);
    });
  }

  /**
   * Signature juicy "ดุ๊ง!" (DOING!) rubbery spring bounce when a Magic Bean lands on a Pot.
   * Layers ElevenLabs `sfxBeanGrow` when a pot visually evolves (Form 2 / Form 3).
   */
  public playPotBounce(potId: BeanstalkAudioPotId, form: 1 | 2 | 3, evolved = false): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    const pan = potId === 'gold' ? -0.45 : potId === 'emerald' ? 0 : 0.45;

    try {
      // 1. Juicy damped spring pitch boing ("ดุ๊ง!")
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const panner = createSafePanner(ctx, pan);
      const baseHz = potId === 'gold' ? 210 : potId === 'emerald' ? 245 : 275;
      const formBoost = 1 + (form - 1) * 0.14;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseHz * 0.72 * formBoost, now);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 1.92 * formBoost, now + 0.065);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 1.24 * formBoost, now + 0.13);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 1.56 * formBoost, now + 0.2);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.36, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

      osc.connect(g);
      g.connect(panner);
      panner.connect(sfx);
      osc.start(now);
      osc.stop(now + 0.3);

      // 2. Cheerful crystal sparkle chord on top
      const sparkleMidi = form === 3 ? [86, 91, 95] : form === 2 ? [83, 86, 91] : [79, 86];
      sparkleMidi.forEach((m, i) => {
        this.triggerCelestaNote(ctx, sfx, midiToFreq(m), now + 0.02 + i * 0.035, 0.16, pan);
      });
    } catch {
      // ignore
    }

    if (evolved || form === 3) {
      this.studioBank.playSfx(ctx, sfx, 'sfxBeanGrow', {
        volume: evolved ? 0.85 : 0.55,
        rate: form === 3 ? 1.1 : 1.0,
        cooldownMs: 360,
        maxDurationSec: 1.4,
      });
    }
  }

  /** Celebratory golden cloud-burst harp glissando + studio VO when 1–3 Pots burst! */
  public playPotBurst(potCount = 1): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;

    this.triggerTimpani(ctx, sfx, midiToFreq(43), now, 0.45);
    const gliss = [67, 71, 74, 76, 79, 83, 86, 88, 91, 95];
    gliss.forEach((m, i) => {
      this.triggerCelestaNote(
        ctx,
        sfx,
        midiToFreq(m + (potCount >= 3 ? 2 : 0)),
        now + i * 0.038,
        0.2,
        ((i % 5) - 2) * 0.25,
      );
    });

    this.studioBank.playVoice(ctx, sfx, 'voPotBurst', {
      volume: 1.05,
      bgmGain: this.bgmGain,
      duckRatio: 0.36,
      cooldownMs: 1400,
    });
  }

  /** Glossy golden coin lock-in metallic clink (pitches up with lockedCount 1..15) */
  public playCoinLock(lockedCount: number): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    const semitoneClimb = Math.min(14, Math.max(0, lockedCount - 1));
    const rootMidi = 74 + semitoneClimb;

    this.triggerCelestaNote(ctx, sfx, midiToFreq(rootMidi), now, 0.28, 0);
    this.triggerCelestaNote(ctx, sfx, midiToFreq(rootMidi + 7), now + 0.045, 0.22, 0.15);
    this.triggerTimpani(ctx, sfx, midiToFreq(43 + Math.min(7, Math.floor(semitoneClimb / 2))), now, 0.24);
  }

  /** Gold Boost coin ×2/×3 upgrade magic wand sparkle */
  public playBoostUpgrade(): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    const arpeggio = [79, 83, 86, 91, 95];
    arpeggio.forEach((m, idx) => {
      this.triggerCelestaNote(ctx, sfx, midiToFreq(m), now + idx * 0.035, 0.2, (idx - 2) * 0.2);
    });
  }

  /** Crimson Collector vacuum sweep absorbing all coins on the board */
  public playCollectorVacuum(): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    const notes = [72, 74, 76, 79, 81, 83, 86, 91];
    notes.forEach((m, idx) => {
      this.triggerMarimbaHarp(ctx, sfx, midiToFreq(m), now + idx * 0.03, 0.18, -0.3 + idx * 0.09);
    });
    this.triggerTimpani(ctx, sfx, midiToFreq(48), now + 0.24, 0.38);
  }

  /** Crisp wooden peg clacker tick for each wedge during Grand Sky Wheel spin */
  public playWheelTick(velocityNorm = 0.5): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const nowMs = Date.now();
    if (nowMs - this.lastWheelTickMs < 32) return;
    this.lastWheelTickMs = nowMs;

    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const pitch = 780 + clamp01(velocityNorm) * 420;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, now + 0.028);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);

      osc.connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.04);
    } catch {
      // ignore
    }
  }

  /** Grand Sky Wheel launch / reveal callout */
  public playGrandWheelReveal(): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;

    const fanfare = [74, 79, 83, 86, 91];
    fanfare.forEach((m, i) => {
      this.triggerCelestaNote(ctx, sfx, midiToFreq(m), now + i * 0.055, 0.24, (i - 2) * 0.2);
    });

    this.studioBank.playVoice(ctx, sfx, 'voGrandWheel', {
      volume: 1.06,
      bgmGain: this.bgmGain,
      duckRatio: 0.36,
      cooldownMs: 1400,
    });
  }

  /** Bright fairy-harp chord for base game line wins */
  public playLineWin(multiplier = 1): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    const chord = multiplier >= 5 ? [74, 79, 83, 86, 91, 95] : [74, 79, 83, 86];
    chord.forEach((m, i) => {
      this.triggerMarimbaHarp(ctx, sfx, midiToFreq(m), now + i * 0.04, 0.22, (i - 1.5) * 0.2);
    });
  }

  /** Joyful orchestral harp + brass fanfare + ElevenLabs VO on Major / Super / Grand win */
  public playMajorWinFanfare(isGrand = false): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;

    // Orchestral timpani flourish
    this.triggerTimpani(ctx, sfx, midiToFreq(43), now, 0.44);
    this.triggerTimpani(ctx, sfx, midiToFreq(50), now + 0.18, 0.36);
    this.triggerTimpani(ctx, sfx, midiToFreq(43), now + 0.36, 0.5);

    // Warm fairytale brass triad chord (sawtooth gently low-passed)
    const brassMidi = isGrand ? [55, 59, 62, 67, 71, 74] : [55, 59, 62, 67];
    brassMidi.forEach((midi, idx) => {
      try {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const g = ctx.createGain();
        const start = now + 0.08 + idx * 0.03;

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(midiToFreq(midi), start);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(900, start);
        filter.frequency.exponentialRampToValueAtTime(2600, start + 0.22);
        filter.frequency.exponentialRampToValueAtTime(1100, start + 1.1);

        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.11, start + 0.09);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 1.15);

        osc.connect(filter).connect(g).connect(sfx);
        if (this.reverbInput) g.connect(this.reverbInput);
        osc.start(start);
        osc.stop(start + 1.2);
      } catch {
        // ignore
      }
    });

    // Shimmering fairy harp ascent
    const harpNotes = [67, 71, 74, 79, 83, 86, 91, 95, 98];
    harpNotes.forEach((m, i) => {
      this.triggerCelestaNote(ctx, sfx, midiToFreq(m), now + 0.14 + i * 0.05, 0.22, ((i % 5) - 2) * 0.22);
    });

    this.studioBank.playVoice(ctx, sfx, 'voGrandWin', {
      volume: 1.08,
      bgmGain: this.bgmGain,
      duckRatio: 0.34,
      cooldownMs: 1600,
    });
  }

  /**
   * Rising timpani heartbeat suspense riser for Final Respin (`respinsLeft === 1`)
   * or Near-Full Hold & Win (`12–14 / 15` locked cells).
   */
  public startSuspenseHeartbeat(durationSec = 1.45): void {
    this.stopSuspenseHeartbeat(false);
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;

    this.activeRiser = startHeartbeatSuspenseRiser(ctx, sfx, durationSec, 196);

    // Layer warm storybook timpani double-thumps alongside the tension shimmer
    if (typeof window !== 'undefined') {
      let beatCount = 0;
      const tick = () => {
        const current = this.ensureActiveSfxContext();
        if (!current) return;
        const t = current.ctx.currentTime;
        const pitch = midiToFreq(43 + Math.min(7, beatCount));
        this.triggerTimpani(current.ctx, current.sfx, pitch, t, 0.28);
        this.triggerTimpani(current.ctx, current.sfx, pitch * 1.12, t + 0.11, 0.2);
        beatCount += 1;
        if (beatCount < 6) {
          const nextMs = Math.max(165, 340 - beatCount * 32);
          this.activeTimpaniTimer = window.setTimeout(tick, nextMs);
        }
      };
      tick();
    }
  }

  public stopSuspenseHeartbeat(hit = false): void {
    if (this.activeTimpaniTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.activeTimpaniTimer);
      this.activeTimpaniTimer = null;
    }
    if (this.activeRiser) {
      this.activeRiser.stop(hit);
      this.activeRiser = null;
    }
  }

  public dispose(): void {
    this.stopMusic();
    this.studioBank.dispose();
    if (this.detachGlobalUnlock) {
      this.detachGlobalUnlock();
      this.detachGlobalUnlock = null;
    }
    if (this.ctx) {
      this.ctx.removeEventListener?.('statechange', this.onContextStateChange);
      try {
        void this.ctx.close();
      } catch {
        // ignore close errors
      }
      this.ctx = null;
    }
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.reverbInput = null;
    this.noiseBuffer = null;
    this.isUnlocked = false;
    this.isPlaying = false;
    this.stateListeners.clear();
    this.beatListeners.clear();
  }
}

export const beanstalkAudio = new BeanstalkAudioEngine();
