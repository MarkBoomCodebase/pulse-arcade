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

export type RocketAudioId = 'purple' | 'red' | 'green';

export const ROCKET_BASE_BPM = 130;
export const ROCKET_BONUS_BPM = 140;

export type RocketVoiceKey = 'voTriplePop' | 'voRocketWheel' | 'voGrandJackpot';
export type RocketStudioClipKey = RocketVoiceKey | 'sfxRocketLaunch';

export const ROCKET_STUDIO_CLIPS: Readonly<Record<RocketStudioClipKey, string>> = {
  voTriplePop: '/assets/triple-rocket/vo-triple-pop.mp3',
  voRocketWheel: '/assets/triple-rocket/vo-rocket-wheel.mp3',
  voGrandJackpot: '/assets/triple-rocket/vo-grand-jackpot.mp3',
  sfxRocketLaunch: '/assets/triple-rocket/sfx-rocket-launch.mp3',
};

export interface RocketAudioState {
  isUnlocked: boolean;
  isPlaying: boolean;
  isBonusMode: boolean;
  bpm: number;
  isMuted: boolean;
  bgmVolume: number;
  sfxVolume: number;
}

export type RocketAudioStateListener = (state: RocketAudioState) => void;
export type RocketBeatListener = (strength: number, step: number) => void;

type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

const LOOKAHEAD_INTERVAL_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.12;
const STEPS_PER_BAR = 16;
const TOTAL_PATTERN_STEPS = 64;

/**
 * 4-Bar High-Energy Imperial Festival D-Major / Mixolydian Progression:
 * Bar 0: Dmaj (D1) | Bar 1: Bm7 (B1) | Bar 2: Gmaj (G1) | Bar 3: Asus4 -> A7 (A1)
 */
const BAR_BASS_MIDI: readonly number[] = [
  38, // D2 (73.4 Hz punchy festival sub)
  35, // B1 (61.7 Hz)
  31, // G1 (49.0 Hz)
  33, // A1 (55.0 Hz)
];

const BAR_BRASS_CHORDS: readonly (readonly number[])[] = [
  [50, 54, 57, 62], // Dmaj (D3, F#3, A3, D4)
  [47, 50, 54, 59], // Bm   (B2, D3, F#3, B3)
  [43, 47, 50, 55], // Gmaj (G2, B2, D3, G3)
  [45, 50, 52, 57], // Asus4(A2, D3, E3, A3)
];

/** Sparkling high-energy D-Major Pentatonic Festival Guzheng / Pipa 16th-note line */
const FESTIVAL_GUZHENG_MIDI: readonly (readonly number[])[] = [
  [62, 66, 69, 74, 76, 74, 69, 66, 62, 69, 74, 78, 81, 78, 74, 69],
  [71, 69, 66, 62, 66, 69, 71, 74, 71, 74, 76, 78, 81, 78, 74, 71],
  [67, 71, 74, 78, 81, 78, 74, 71, 67, 74, 78, 81, 83, 81, 78, 74],
  [69, 71, 74, 76, 78, 81, 83, 81, 78, 81, 83, 86, 88, 86, 81, 78],
];

const BASE_GUZHENG_STEPS = new Set([0, 2, 4, 6, 8, 10, 12, 14]);
const BASS_SYNC_STEPS = new Set([0, 3, 6, 8, 10, 12, 14]);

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
 * High-Energy 130 BPM Base / 140 BPM Hold & Win Imperial Festival Taiko-Brass-EDM
 * Web Audio & ElevenLabs Studio Audio Engine for TRIPLE ROCKET FORTUNE (`PLS-011`).
 *
 * - Strict iOS Safari / WKWebView Silent-Switch unlock via `iosUnlock.ts`.
 * - `StudioAudioBank` (`voTriplePop`, `voRocketWheel`, `voGrandJackpot`, `sfxRocketLaunch`)
 *   with automatic `0.36` BGM ducking & exclusive anti-overlap voice channel.
 * - Authentic pyrotechnic SFX: ascending firework whistles, crackling fuse bounce ("ดุ๊ง!"),
 *   multi-wave firework explosions, heavy gold coin slams, violet boost surge, crimson
 *   vacuum roar, wheel peg clacks, and accelerating Taiko heartbeat suspense.
 */
export class RocketAudioEngine {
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
  private sfxVolume = 0.92;

  private currentBpm = ROCKET_BASE_BPM;
  private targetBpm = ROCKET_BASE_BPM;
  private nextStepTime = 0;
  private currentStep64 = 0;

  private activeRiser: SuspenseRiserHandle | null = null;
  private activeTaikoTimer: number | null = null;
  private lastWheelTickMs = 0;

  private readonly studioBank = new StudioAudioBank<RocketStudioClipKey>({
    voTriplePop: ROCKET_STUDIO_CLIPS.voTriplePop,
    voRocketWheel: ROCKET_STUDIO_CLIPS.voRocketWheel,
    voGrandJackpot: ROCKET_STUDIO_CLIPS.voGrandJackpot,
    sfxRocketLaunch: ROCKET_STUDIO_CLIPS.sfxRocketLaunch,
  });

  private readonly stateListeners = new Set<RocketAudioStateListener>();
  private readonly beatListeners = new Set<RocketBeatListener>();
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

  public getState(): RocketAudioState {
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

  public subscribe(listener: RocketAudioStateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.getState());
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public onBeat(listener: RocketBeatListener): () => void {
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
    compressor.threshold.value = -9;
    compressor.knee.value = 16;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    const bgm = ctx.createGain();
    bgm.gain.value = this.bgmVolume;

    const sfx = ctx.createGain();
    sfx.gain.value = this.sfxVolume;

    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.25;

    const convolver = ctx.createConvolver();
    convolver.buffer = createMainstageImpulse(ctx, 1.65, 2.8);

    const reverbLp = ctx.createBiquadFilter();
    reverbLp.type = 'lowpass';
    reverbLp.frequency.value = 4800;

    bgm.connect(master);
    sfx.connect(master);
    reverbSend.connect(convolver);
    convolver.connect(reverbLp);
    reverbLp.connect(master);

    master.connect(compressor);
    compressor.connect(ctx.destination);

    this.masterGain = master;
    this.bgmGain = bgm;
    this.sfxGain = sfx;
    this.reverbInput = reverbSend;
    this.noiseBuffer = createNoiseBuffer(ctx, 1.2);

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

  /** Synchronously unlocks Web Audio + primes iOS Safari silent-switch playback. */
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
        // retry on next gesture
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
    this.targetBpm = active ? ROCKET_BONUS_BPM : ROCKET_BASE_BPM;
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

    // 1. Ceremonial Taiko Kick (4-on-the-floor + imperial syncopation in Bonus Overdrive)
    if (step % 4 === 0 || (this.isBonusMode && (step === 6 || step === 14))) {
      const strong = step === 0 || step === 8;
      this.triggerTaikoKick(ctx, bgm, time, strong ? 0.36 : 0.25);
    }

    // 2. Crisp Festival Rim / Woodblock Accent on Backbeats & Bar-4 Fill
    if (step === 4 || step === 12 || (bar === 3 && (step === 13 || step === 14 || step === 15))) {
      this.triggerFestivalClapBlock(ctx, bgm, time, step === 4 || step === 12 ? 0.16 : 0.11);
    }

    // 3. Punchy Festival EDM Sub-Bass Groove
    if (BASS_SYNC_STEPS.has(step)) {
      const midi = BAR_BASS_MIDI[bar] + (step === 14 ? 12 : 0);
      this.triggerFestivalBass(ctx, bgm, midiToFreq(midi), time, stepDur * 1.65, 0.2);
    }

    // 4. Plucked Imperial Guzheng / Pipa Pentatonic Lead
    if (this.isBonusMode || BASE_GUZHENG_STEPS.has(step)) {
      const midi = FESTIVAL_GUZHENG_MIDI[bar][step];
      this.triggerGuzhengPluck(
        ctx,
        bgm,
        midiToFreq(midi),
        time,
        this.isBonusMode ? 0.15 : 0.12,
        ((step % 4) - 1.5) * 0.24,
      );
    }

    // 5. Heroic Festival Brass Stabs on Downbeats (stronger in Bonus Overdrive)
    if (step === 0 || (this.isBonusMode && step === 8)) {
      const chord = BAR_BRASS_CHORDS[bar];
      for (let i = 0; i < chord.length; i += 1) {
        this.triggerFestivalBrass(
          ctx,
          bgm,
          midiToFreq(chord[i]),
          time,
          stepDur * (this.isBonusMode ? 3.2 : 2.6),
          this.isBonusMode ? 0.068 : 0.048,
        );
      }
    }

    // 6. Crisp Offbeat Metallic Hi-Hat / Cymbal Shimmer
    if (step % 2 === 1) {
      this.triggerCymbalTick(ctx, bgm, time, step % 4 === 2 ? 0.055 : 0.036);
    }

    // Beat sync callback for stage rocket & firework glow pulse
    if (step % 4 === 0 && typeof window !== 'undefined' && this.beatListeners.size > 0) {
      const delayMs = Math.max(0, (time - ctx.currentTime) * 1000);
      const strength = step === 0 ? 1 : 0.62;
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
  // IMPERIAL FESTIVAL SYNTH VOICES
  // ============================================================================

  private triggerTaikoKick(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    gainVal: number,
  ): void {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, time);
      osc.frequency.exponentialRampToValueAtTime(48, time + 0.085);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(gainVal, time + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.24);

      osc.connect(gain).connect(dest);
      osc.start(time);
      osc.stop(time + 0.26);
    } catch {
      // ignore
    }
  }

  private triggerFestivalClapBlock(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    gainVal: number,
  ): void {
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(680, time);
      osc.frequency.exponentialRampToValueAtTime(410, time + 0.045);

      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(gainVal, time + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.075);

      osc.connect(g).connect(dest);
      osc.start(time);
      osc.stop(time + 0.085);
    } catch {
      // ignore
    }
  }

  private triggerFestivalBass(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    dur: number,
    gainVal: number,
  ): void {
    try {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(720, freq * 6), time);
      filter.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 1.8), time + dur);

      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(gainVal, time + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(filter).connect(g).connect(dest);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    } catch {
      // ignore
    }
  }

  private triggerGuzhengPluck(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    gainVal: number,
    pan: number,
  ): void {
    try {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      const panner = createSafePanner(ctx, pan);

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(5400, freq * 7.5), time);
      filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.6), time + 0.24);
      filter.Q.value = 1.6;

      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(gainVal, time + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);

      osc.connect(filter).connect(g).connect(panner).connect(dest);
      if (this.reverbInput) panner.connect(this.reverbInput);
      osc.start(time);
      osc.stop(time + 0.3);
    } catch {
      // ignore
    }
  }

  private triggerFestivalBrass(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    dur: number,
    gainVal: number,
  ): void {
    try {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(650, time);
      filter.frequency.exponentialRampToValueAtTime(2400, time + 0.07);
      filter.frequency.exponentialRampToValueAtTime(900, time + dur);

      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(gainVal, time + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(filter).connect(g).connect(dest);
      if (this.reverbInput) g.connect(this.reverbInput);
      osc.start(time);
      osc.stop(time + dur + 0.03);
    } catch {
      // ignore
    }
  }

  private triggerCymbalTick(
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
      hp.frequency.value = 7200;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(gainVal, time + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

      src.connect(hp).connect(g).connect(dest);
      src.start(time);
      src.stop(time + 0.065);
    } catch {
      // ignore
    }
  }

  private triggerCrackleBurst(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    count: number,
    spreadSec: number,
    gainVal: number,
  ): void {
    if (!this.noiseBuffer) return;
    for (let i = 0; i < count; i += 1) {
      try {
        const t = time + Math.random() * spreadSec;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2800 + Math.random() * 4800;
        bp.Q.value = 2.4;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(gainVal * (0.65 + Math.random() * 0.55), t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035 + Math.random() * 0.04);

        src.connect(bp).connect(g).connect(dest);
        src.start(t);
        src.stop(t + 0.09);
      } catch {
        // ignore
      }
    }
  }

  // ============================================================================
  // PYROTECHNIC INTERACTIVE SFX & STUDIO VOICEOVERS
  // ============================================================================

  private ensureActiveSfxContext(): { ctx: AudioContext; sfx: GainNode } | null {
    const ctx = this.ctx;
    const sfx = this.sfxGain;
    if (!ctx || !sfx || this.isMuted || !isAudioContextRunning(ctx)) return null;
    return { ctx, sfx };
  }

  /** Crisp lacquered jade-wood UI button tap */
  public playUiClick(): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(890, now + 0.04);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

      osc.connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch {
      // ignore
    }
  }

  /** Crisp spin launch + ascending festive guzheng sweep */
  public playSpinStart(): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    [62, 66, 69, 74].forEach((midi, idx) => {
      this.triggerGuzhengPluck(ctx, sfx, midiToFreq(midi), now + idx * 0.028, 0.14, (idx - 1.5) * 0.22);
    });
  }

  /** Weighty obsidian-gold reel stop slam */
  public playReelStop(colIndex: number): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    try {
      const baseHz = 128 + colIndex * 20;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseHz * 1.55, now);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.62, now + 0.085);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      osc.connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch {
      // ignore
    }
  }

  /** Authentic ascending firework rocket whistle ("WHEEEEEEW!") + fizzing fuse trail */
  public playRocketLaunch(rocketId: RocketAudioId): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    const pan = rocketId === 'purple' ? -0.45 : rocketId === 'red' ? 0 : 0.45;
    const baseHz = rocketId === 'purple' ? 540 : rocketId === 'red' ? 620 : 700;

    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const panner = createSafePanner(ctx, pan);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseHz, now);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 2.75, now + 0.36);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      osc.connect(g).connect(panner).connect(sfx);
      if (this.reverbInput) panner.connect(this.reverbInput);
      osc.start(now);
      osc.stop(now + 0.44);

      this.triggerCrackleBurst(ctx, sfx, now, 6, 0.34, 0.11);
    } catch {
      // ignore
    }
  }

  /**
   * Crackling fuse pop + juicy "ดุ๊ง!" spring recoil when a Rocket token impacts a top rocket!
   * Layers ElevenLabs `sfxRocketLaunch` on Stage 2 / Stage 3 escalation!
   */
  public playRocketBounce(rocketId: RocketAudioId, stage: 1 | 2 | 3, evolved = false): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    const pan = rocketId === 'purple' ? -0.45 : rocketId === 'red' ? 0 : 0.45;

    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const panner = createSafePanner(ctx, pan);
      const rootHz = rocketId === 'purple' ? 200 : rocketId === 'red' ? 235 : 265;
      const mult = 1 + (stage - 1) * 0.16;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(rootHz * 0.72 * mult, now);
      osc.frequency.exponentialRampToValueAtTime(rootHz * 2.05 * mult, now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(rootHz * 1.25 * mult, now + 0.12);
      osc.frequency.exponentialRampToValueAtTime(rootHz * 1.62 * mult, now + 0.19);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.38, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.27);

      osc.connect(g).connect(panner).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.29);

      // Fiery fuse crackle pops!
      this.triggerCrackleBurst(ctx, sfx, now + 0.01, stage === 3 ? 12 : 6, 0.24, 0.15);

      const chime = stage === 3 ? [81, 86, 90] : stage === 2 ? [78, 81, 86] : [74, 81];
      chime.forEach((m, i) => {
        this.triggerGuzhengPluck(ctx, sfx, midiToFreq(m), now + 0.02 + i * 0.032, 0.18, pan);
      });
    } catch {
      // ignore
    }

    if (evolved || stage === 3) {
      this.studioBank.playSfx(ctx, sfx, 'sfxRocketLaunch', {
        volume: evolved ? 0.88 : 0.56,
        rate: stage === 3 ? 1.12 : 1.0,
        cooldownMs: 360,
        maxDurationSec: 1.5,
      });
    }
  }

  /** Booming multi-pop firework barrage + ElevenLabs `voTriplePop` voiceover! */
  public playRocketPop(rocketCount = 1): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;

    const pops = Math.max(1, Math.min(3, rocketCount));
    for (let i = 0; i < pops; i += 1) {
      const t = now + i * 0.16;
      this.triggerTaikoKick(ctx, sfx, t, 0.52);
      this.triggerCrackleBurst(ctx, sfx, t + 0.04, 14, 0.36, 0.2);
    }

    [62, 66, 69, 74, 78, 81, 86].forEach((m, idx) => {
      this.triggerFestivalBrass(ctx, sfx, midiToFreq(m), now + 0.06 + idx * 0.04, 0.42, 0.11);
    });

    this.studioBank.playVoice(ctx, sfx, 'voTriplePop', {
      volume: 1.08,
      bgmGain: this.bgmGain,
      duckRatio: 0.36,
      cooldownMs: 1400,
    });
  }

  /** Heavy 24K gold coin metallic slam (pitches upward across locks 1..15) */
  public playCoinLock(lockedCount: number): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    const climb = Math.min(14, Math.max(0, lockedCount - 1));
    const rootMidi = 74 + climb;

    this.triggerTaikoKick(ctx, sfx, now, 0.28);
    this.triggerGuzhengPluck(ctx, sfx, midiToFreq(rootMidi), now, 0.26, 0);
    this.triggerGuzhengPluck(ctx, sfx, midiToFreq(rootMidi + 7), now + 0.04, 0.22, 0.16);
    this.triggerCrackleBurst(ctx, sfx, now, 3, 0.08, 0.09);
  }

  /** Electric Violet-Gold Ultra Spins ×2/×3 coin boost surge */
  public playBoostUpgrade(): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    [74, 78, 81, 86, 90, 93].forEach((m, i) => {
      this.triggerGuzhengPluck(ctx, sfx, midiToFreq(m), now + i * 0.032, 0.22, (i - 2.5) * 0.2);
    });
    this.triggerCrackleBurst(ctx, sfx, now + 0.05, 8, 0.22, 0.14);
  }

  /** Blazing Crimson Collector vacuum roar absorbing all board coins */
  public playCollectorVacuum(): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    [62, 66, 69, 71, 74, 78, 81, 86].forEach((m, i) => {
      this.triggerGuzhengPluck(ctx, sfx, midiToFreq(m), now + i * 0.028, 0.2, -0.35 + i * 0.1);
    });
    this.triggerTaikoKick(ctx, sfx, now + 0.22, 0.45);
    this.triggerCrackleBurst(ctx, sfx, now + 0.22, 10, 0.25, 0.16);
  }

  /** Crisp wooden-brass peg clack for each wedge on the Grand Firework Wheel */
  public playWheelTick(velocityNorm = 0.5): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const nowMs = Date.now();
    if (nowMs - this.lastWheelTickMs < 30) return;
    this.lastWheelTickMs = nowMs;

    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const pitch = 820 + clamp01(velocityNorm) * 440;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.42, now + 0.026);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.3, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.034);

      osc.connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.04);
    } catch {
      // ignore
    }
  }

  /** Grand Firework Wheel reveal fanfare + ElevenLabs `voRocketWheel` */
  public playGrandWheelReveal(): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;

    this.triggerTaikoKick(ctx, sfx, now, 0.42);
    [69, 74, 78, 81, 86].forEach((m, i) => {
      this.triggerFestivalBrass(ctx, sfx, midiToFreq(m), now + i * 0.05, 0.45, 0.12);
    });
    this.triggerCrackleBurst(ctx, sfx, now + 0.1, 10, 0.3, 0.15);

    this.studioBank.playVoice(ctx, sfx, 'voRocketWheel', {
      volume: 1.08,
      bgmGain: this.bgmGain,
      duckRatio: 0.36,
      cooldownMs: 1400,
    });
  }

  /** Gleaming guzheng + brass line win flourish */
  public playLineWin(multiplier = 1): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;
    const notes = multiplier >= 5 ? [69, 74, 78, 81, 86, 90] : [69, 74, 78, 81];
    notes.forEach((m, i) => {
      this.triggerGuzhengPluck(ctx, sfx, midiToFreq(m), now + i * 0.038, 0.22, (i - 1.5) * 0.22);
    });
  }

  /** Triumphant Imperial Brass + Firework Barrage Fanfare + `voGrandJackpot` */
  public playMajorWinFanfare(isGrand = false): void {
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;
    const now = ctx.currentTime;

    this.triggerTaikoKick(ctx, sfx, now, 0.5);
    this.triggerTaikoKick(ctx, sfx, now + 0.18, 0.42);
    this.triggerTaikoKick(ctx, sfx, now + 0.36, 0.56);

    const brassMidi = isGrand ? [50, 54, 57, 62, 66, 69, 74] : [50, 54, 57, 62, 66];
    brassMidi.forEach((m, idx) => {
      this.triggerFestivalBrass(ctx, sfx, midiToFreq(m), now + 0.06 + idx * 0.03, 1.15, 0.13);
    });

    this.triggerCrackleBurst(ctx, sfx, now + 0.12, isGrand ? 28 : 16, 0.85, 0.22);

    this.studioBank.playVoice(ctx, sfx, 'voGrandJackpot', {
      volume: 1.1,
      bgmGain: this.bgmGain,
      duckRatio: 0.34,
      cooldownMs: 1600,
    });
  }

  /** Accelerating Imperial Taiko Heartbeat Suspense for Final Respin / 12–14 of 15 Cells */
  public startSuspenseHeartbeat(durationSec = 1.45): void {
    this.stopSuspenseHeartbeat(false);
    const active = this.ensureActiveSfxContext();
    if (!active) return;
    const { ctx, sfx } = active;

    this.activeRiser = startHeartbeatSuspenseRiser(ctx, sfx, durationSec, 220);

    if (typeof window !== 'undefined') {
      let beatCount = 0;
      const tick = () => {
        const current = this.ensureActiveSfxContext();
        if (!current) return;
        const t = current.ctx.currentTime;
        this.triggerTaikoKick(current.ctx, current.sfx, t, 0.34);
        this.triggerTaikoKick(current.ctx, current.sfx, t + 0.1, 0.24);
        beatCount += 1;
        if (beatCount < 6) {
          const nextMs = Math.max(155, 320 - beatCount * 30);
          this.activeTaikoTimer = window.setTimeout(tick, nextMs);
        }
      };
      tick();
    }
  }

  public stopSuspenseHeartbeat(hit = false): void {
    if (this.activeTaikoTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.activeTaikoTimer);
      this.activeTaikoTimer = null;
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
        // ignore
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

export const rocketAudio = new RocketAudioEngine();
