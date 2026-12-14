import type { BeatTick } from '../types';
import {
  isAudioContextRunning,
  kickAudioContextSync,
  needsAudioContextResume,
  primeIosAudioSession,
  registerGlobalGestureUnlock,
} from './iosUnlock';
import {
  createMainstageImpulse,
  createNoiseBuffer,
  midiToFreq,
  triggerSidechainDuck,
} from './synthVoices';

export const LOBBY_BPM = 124;

const LOOKAHEAD_INTERVAL_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.11;
const STEPS_PER_BAR = 16;
const TOTAL_PATTERN_STEPS = 64; // 4-bar euphoric arcade VIP lounge phrase

/**
 * Uplifting futuristic Arcade Festival Lounge progression in A Minor / C Major:
 * Bar 0: Am9  | Bar 1: Fmaj9  | Bar 2: Cadd9  | Bar 3: G6 -> E7sus4 lift
 */
const LOBBY_BASS_MIDI: readonly number[] = [
  33, // A1 (55.00 Hz)
  29, // F1 (43.65 Hz)
  36, // C2 (65.41 Hz)
  31, // G1 (49.00 Hz)
];

const LOBBY_PAD_CHORDS: readonly (readonly number[])[] = [
  [57, 60, 64, 67, 71], // Am9:   A3 C4 E4 G4 B4
  [53, 57, 60, 64, 67], // Fmaj9: F3 A3 C4 E4 G4
  [55, 60, 62, 64, 67], // Cadd9: G3 C4 D4 E4 G4
  [55, 59, 62, 64, 69], // G6/9:  G3 B3 D4 E4 A4
];

const LOBBY_ARP_MIDI: readonly (readonly number[])[] = [
  // Bar 0 (Am9)
  [69, 72, 76, 79, 83, 79, 76, 72, 69, 76, 79, 83, 84, 83, 79, 76],
  // Bar 1 (Fmaj9)
  [69, 72, 76, 79, 81, 79, 76, 72, 69, 72, 76, 79, 84, 81, 79, 76],
  // Bar 2 (Cadd9)
  [67, 72, 74, 76, 79, 76, 74, 72, 67, 72, 76, 79, 84, 79, 76, 74],
  // Bar 3 (G6/9 uplifting turnaround)
  [67, 71, 74, 79, 81, 79, 74, 71, 67, 71, 74, 79, 83, 81, 79, 74],
];

const BASS_GROOVE_STEPS = new Set([0, 3, 6, 8, 10, 14]);

export interface LobbyAudioState {
  isUnlocked: boolean;
  isPlaying: boolean;
  isMuted: boolean;
  volume: number;
  bpm: number;
}

export type LobbyStateListener = (state: LobbyAudioState) => void;
export type LobbyBeatListener = (tick: BeatTick) => void;

interface ScheduledLobbyBeat {
  audioTime: number;
  beatIndex: number;
  barIndex: number;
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
 * Dedicated 124 BPM High-Energy Arcade Festival Lobby BGM & UI Chime Engine.
 * Built with full iOS Safari silent-mode (`playback` session + silent WAV) and
 * `'interrupted'` recovery so the game hall bursts alive on first touch anywhere.
 */
export class LobbyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sidechainGain: GainNode | null = null;
  private drumGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private reverbInput: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private schedulerTimer: number | null = null;
  private visualRafId: number | null = null;

  private isUnlocked = false;
  private isPlaying = false;
  private musicWanted = false;
  private isMuted = false;
  private volume = 0.5;

  private nextStepTime = 0;
  private currentStep16 = 0;
  private totalBeatCount = 0;

  private pendingVisualBeats: ScheduledLobbyBeat[] = [];
  private lastBeatAudioTime = 0;
  private lastEmittedBeatIndex = -1;

  // Wall-clock visual pulse fallback for top-bar equalizer before unlock
  private fallbackAccumBeats = 0;
  private fallbackLastMs = nowMs();
  private fallbackLastWholeBeat = -1;

  private beatListeners = new Set<LobbyBeatListener>();
  private stateListeners = new Set<LobbyStateListener>();
  private detachGlobalUnlock: (() => void) | null = null;
  private readonly onContextStateChange = () => {
    this.handleContextStateChange();
  };
  private disposed = false;

  /**
   * Register capture-phase iOS-safe gesture & visibility listeners.
   * Strictly checks `this.musicWanted` so lobby audio NEVER interferes once
   * the player navigates into Aetherland, Neon Drift, or Santa Countdown.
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
        }
      },
      () => {
        if (this.disposed) return;
        if (this.musicWanted && this.ctx && needsAudioContextResume(this.ctx)) {
          void this.unlock();
        }
      },
    );
  }

  /**
   * Synchronously prime iOS playback audio session and unlock the Lobby AudioContext.
   */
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

  /**
   * Start the exciting 124 BPM Arcade Lobby BGM. If autoplay is still locked,
   * arms `musicWanted = true` so the very first tap/touch anywhere launches music immediately.
   */
  public startLobbyMusic(): void {
    if (this.disposed) return;
    this.musicWanted = true;

    if (isAudioContextRunning(this.ctx)) {
      if (!this.isPlaying) {
        this.beginSequencer();
        this.emitState();
      } else {
        this.applyMixVolumes(false);
      }
    } else {
      if (this.ctx && needsAudioContextResume(this.ctx)) {
        void this.unlock();
      }
      this.ensureVisualLoop();
      this.emitState();
    }
  }

  /**
   * Fade out smoothly (~80ms) and stop the Lobby BGM cleanly when launching a game.
   */
  public stopLobbyMusic(): void {
    this.musicWanted = false;
    this.isPlaying = false;

    if (this.schedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }

    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.0001, now, 0.022);
    }

    this.pendingVisualBeats.length = 0;
    this.fallbackAccumBeats = this.totalBeatCount;
    this.fallbackLastMs = nowMs();
    this.fallbackLastWholeBeat = Math.floor(this.fallbackAccumBeats);

    this.emitState();
  }

  public setVolume(volume: number): void {
    this.volume = clamp01(volume);
    this.applyMixVolumes(false);
    this.emitState();
  }

  /** Alias for convenience when syncing with shared BGM mix controls. */
  public setBgmVolume(volume: number): void {
    this.setVolume(volume);
  }

  public setMuted(muted: boolean): void {
    this.isMuted = Boolean(muted);
    this.applyMixVolumes(false);
    this.emitState();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  public getState(): LobbyAudioState {
    return {
      isUnlocked: this.isUnlocked,
      isPlaying: this.isPlaying,
      isMuted: this.isMuted,
      volume: this.volume,
      bpm: LOBBY_BPM,
    };
  }

  public subscribeState(listener: LobbyStateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.getState());
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  /**
   * Subscribe to exact 124 BPM quarter-note BeatTicks to animate top-bar equalizer bars.
   */
  public onBeat(listener: LobbyBeatListener): () => void {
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
    const beatDur = 60 / LOBBY_BPM;
    if (this.ctx && this.isPlaying && isAudioContextRunning(this.ctx)) {
      const elapsed = Math.max(0, this.ctx.currentTime - this.lastBeatAudioTime);
      const phase = (((elapsed % beatDur) + beatDur) % beatDur) / beatDur;
      const beatIndex = Math.max(0, this.lastEmittedBeatIndex);
      const barIndex = Math.floor(beatIndex / 4);
      const isDownbeat = beatIndex % 4 === 0;
      return {
        beatIndex,
        barIndex,
        bpm: LOBBY_BPM,
        phase,
        intensity: Math.min(1, Math.exp(-4.2 * phase) * (isDownbeat ? 1.0 : 0.86)),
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
      bpm: LOBBY_BPM,
      phase,
      intensity: Math.min(1, Math.exp(-4.0 * phase) * (isDownbeat ? 0.9 : 0.72)),
      isDownbeat,
    };
  }

  /**
   * Crisp futuristic arcade tile-tap chime when selecting games or filter tabs.
   */
  public playSelectClick(): void {
    if (this.disposed || this.isMuted) return;
    if (!this.ctx) {
      void this.unlock();
    }
    if (!this.ctx || !this.uiGain || !this.reverbInput) return;
    if (needsAudioContextResume(this.ctx)) {
      void this.unlock();
    }
    if ((this.ctx.state as string) === 'closed') return;

    const now = this.ctx.currentTime;

    // Tactile click transient
    const click = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1480, now);
    click.frequency.exponentialRampToValueAtTime(520, now + 0.015);
    cg.gain.setValueAtTime(0.0001, now);
    cg.gain.linearRampToValueAtTime(0.18, now + 0.002);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
    click.connect(cg);
    cg.connect(this.uiGain);
    click.start(now);
    click.stop(now + 0.025);

    // Sparkling ascending crystal fifth arcade chime (E5 -> B5)
    for (const [idx, midi] of [76, 83].entries()) {
      const t = now + idx * 0.026;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(midi), t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

      osc.connect(g);
      g.connect(this.uiGain);
      g.connect(this.reverbInput);
      osc.start(t);
      osc.stop(t + 0.16);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.detachGlobalUnlock?.();
    this.detachGlobalUnlock = null;
    this.stopLobbyMusic();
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
  // Internal Graph, State Machine & 124 BPM Arcade Festival Lounge Sequencer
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
    compressor.threshold.setValueAtTime(-12, ctx.currentTime);
    compressor.knee.setValueAtTime(16, ctx.currentTime);
    compressor.ratio.setValueAtTime(5.5, ctx.currentTime);
    compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    compressor.release.setValueAtTime(0.2, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.9, ctx.currentTime);

    const musicGain = ctx.createGain();
    musicGain.gain.setValueAtTime(this.musicWanted ? this.volume : 0.0001, ctx.currentTime);

    const sidechainGain = ctx.createGain();
    sidechainGain.gain.setValueAtTime(1.0, ctx.currentTime);

    const drumGain = ctx.createGain();
    drumGain.gain.setValueAtTime(0.95, ctx.currentTime);

    const uiGain = ctx.createGain();
    uiGain.gain.setValueAtTime(0.82, ctx.currentTime);

    // Shimmering stereo VIP lounge reverb send
    const reverbInput = ctx.createGain();
    reverbInput.gain.setValueAtTime(0.26, ctx.currentTime);
    const convolver = ctx.createConvolver();
    convolver.buffer = createMainstageImpulse(ctx, 1.55, 2.6);
    const revHp = ctx.createBiquadFilter();
    revHp.type = 'highpass';
    revHp.frequency.setValueAtTime(260, ctx.currentTime);

    reverbInput.connect(convolver);
    convolver.connect(revHp);
    revHp.connect(compressor);

    sidechainGain.connect(musicGain);
    drumGain.connect(musicGain);
    musicGain.connect(compressor);
    uiGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.masterGain = masterGain;
    this.musicGain = musicGain;
    this.sidechainGain = sidechainGain;
    this.drumGain = drumGain;
    this.uiGain = uiGain;
    this.reverbInput = reverbInput;
  }

  private applyMixVolumes(immediate: boolean): void {
    if (!this.ctx || !this.masterGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const masterTarget = this.isMuted ? 0 : 0.9;
    const musicTarget = this.musicWanted ? Math.max(0.0001, this.volume) : 0.0001;

    if (immediate) {
      this.masterGain.gain.setValueAtTime(masterTarget, now);
      this.musicGain.gain.setValueAtTime(musicTarget, now);
    } else {
      this.masterGain.gain.setTargetAtTime(masterTarget, now, 0.02);
      this.musicGain.gain.setTargetAtTime(musicTarget, now, 0.025);
    }
  }

  private beginSequencer(): void {
    if (!this.ctx || !this.musicGain || this.disposed) return;

    this.isPlaying = true;
    this.currentStep16 = 0;
    this.nextStepTime = this.ctx.currentTime + 0.04;
    this.lastBeatAudioTime = this.nextStepTime;
    this.pendingVisualBeats.length = 0;

    // Fade in smoothly over ~90ms for lush instant excitement
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(0.0001, now);
    this.musicGain.gain.linearRampToValueAtTime(Math.max(0.0001, this.volume), now + 0.09);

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
    const beatDur = 60 / LOBBY_BPM;
    const step16Dur = beatDur / 4;
    let guard = 0;

    while (this.nextStepTime < horizon && guard < 16) {
      guard += 1;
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

    const barIdx = Math.floor(step64 / STEPS_PER_BAR); // 0..3
    const stepInBar = step64 % STEPS_PER_BAR; // 0..15
    const isQuarterBeat = stepInBar % 4 === 0;

    if (isQuarterBeat) {
      const beatIndex = this.totalBeatCount;
      this.totalBeatCount += 1;
      this.pendingVisualBeats.push({
        audioTime: time,
        beatIndex,
        barIndex: Math.floor(beatIndex / 4),
        isDownbeat: beatIndex % 4 === 0,
      });
      if (this.pendingVisualBeats.length > 32) {
        this.pendingVisualBeats.splice(0, this.pendingVisualBeats.length - 16);
      }

      // 1. Warm Punchy 4-on-the-Floor Deep Kick + Smooth Sidechain Pump
      this.triggerDeepKick(time, stepInBar === 0 ? 0.92 : 0.84);
      triggerSidechainDuck(this.sidechainGain, time, beatDur, 0.42);
    }

    // 2. Crisp Offbeat Hi-Hat + Shimmering Stereophonic 16th Percussion Shaker
    if (stepInBar % 4 === 2) {
      this.triggerSilkHat(time, true, 0.56, 0.14);
    } else {
      const pan = stepInBar % 2 === 0 ? -0.26 : 0.26;
      const vel = stepInBar % 4 === 3 ? 0.34 : 0.22;
      this.triggerSilkHat(time, false, vel, pan);
    }

    // Subtle crisp lounge clap-snap on beats 2 & 4
    if (stepInBar === 4 || stepInBar === 12) {
      this.triggerLoungeClap(time, 0.52);
    }

    // 3. Bouncy Sidechained Futuristic Synth Bassline
    if (BASS_GROOVE_STEPS.has(stepInBar)) {
      const rootMidi = LOBBY_BASS_MIDI[barIdx];
      const bassNote = stepInBar === 10 || stepInBar === 14 ? rootMidi + 12 : rootMidi;
      this.triggerLobbyBass(time, bassNote, step16Dur * 1.45, stepInBar === 0 ? 0.78 : 0.64);
    }

    // 4. Lush Warm Festival Pad Chords with 4-bar Sweeping Lowpass Filter
    if (stepInBar === 0) {
      const barDur = beatDur * 4;
      const brightness = 0.85 + (barIdx / 3) * 0.55;
      this.triggerWarmPad(time, LOBBY_PAD_CHORDS[barIdx], barDur, brightness);
    }

    // 5. Sparkling Stereophonic 16th-Note Crystalline Synth Arpeggio
    const arpMidi = LOBBY_ARP_MIDI[barIdx][stepInBar];
    const phraseNorm = step64 / TOTAL_PATTERN_STEPS;
    const pan = Math.sin(stepInBar * 0.85 + barIdx) * 0.55;
    const cutoff = 1600 + Math.sin(phraseNorm * Math.PI * 2 - Math.PI / 2) * 950 + 750;
    const accent = stepInBar % 4 === 0 || stepInBar % 4 === 2 ? 0.62 : 0.44;
    this.triggerCrystalArp(time, arpMidi, step16Dur * 0.92, cutoff, pan, accent);
  }

  private triggerDeepKick(time: number, vel: number): void {
    if (!this.ctx || !this.drumGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(138, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.052);
    osc.frequency.exponentialRampToValueAtTime(36, time + 0.25);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.76 * vel, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.31);

    osc.connect(g);
    g.connect(this.drumGain);
    osc.start(time);
    osc.stop(time + 0.33);

    // Subtle crisp beater click for clarity on iPhone speakers
    const click = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(720, time);
    click.frequency.exponentialRampToValueAtTime(120, time + 0.015);
    cg.gain.setValueAtTime(0.18 * vel, time);
    cg.gain.exponentialRampToValueAtTime(0.0001, time + 0.02);
    click.connect(cg);
    cg.connect(this.drumGain);
    click.start(time);
    click.stop(time + 0.025);
  }

  private triggerSilkHat(time: number, open: boolean, vel: number, panVal: number): void {
    if (!this.ctx || !this.drumGain || !this.noiseBuffer) return;
    const dur = open ? 0.16 : 0.042;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(open ? 7400 : 8800, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime((open ? 0.17 : 0.11) * vel, time + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const pan = createSafePanner(this.ctx, panVal);
    src.connect(hp);
    hp.connect(g);
    g.connect(pan);
    pan.connect(this.drumGain);
    src.start(time, Math.random() * 1.4, dur + 0.02);
  }

  private triggerLoungeClap(time: number, vel: number): void {
    if (!this.ctx || !this.drumGain || !this.reverbInput || !this.noiseBuffer) return;
    for (const [idx, offset] of [0, 0.009].entries()) {
      const t = time + offset;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650 + idx * 240, t);
      bp.Q.setValueAtTime(1.3, t);

      const g = this.ctx.createGain();
      const dur = idx === 1 ? 0.14 : 0.03;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime((idx === 1 ? 0.24 : 0.16) * vel, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.drumGain);
      if (idx === 1) {
        g.connect(this.reverbInput);
      }
      src.start(t, Math.random() * 1.2, dur + 0.02);
    }
  }

  private triggerLobbyBass(time: number, midi: number, dur: number, vel: number): void {
    if (!this.ctx || !this.sidechainGain) return;
    const freq = midiToFreq(midi);

    // Warm sine sub
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, time);
    sg.gain.setValueAtTime(0.0001, time);
    sg.gain.linearRampToValueAtTime(0.28 * vel, time + 0.008);
    sg.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.02);
    sub.connect(sg);
    sg.connect(this.sidechainGain);
    sub.start(time);
    sub.stop(time + dur + 0.03);

    // Plucky bouncy mid-bass octave harmonic for punch on phone speakers
    const pluck = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const pg = this.ctx.createGain();
    pluck.type = 'sawtooth';
    pluck.frequency.setValueAtTime(freq * 2, time);
    lp.type = 'lowpass';
    lp.Q.setValueAtTime(2.6, time);
    lp.frequency.setValueAtTime(1150, time);
    lp.frequency.exponentialRampToValueAtTime(240, time + dur);

    pg.gain.setValueAtTime(0.0001, time);
    pg.gain.linearRampToValueAtTime(0.15 * vel, time + 0.006);
    pg.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    pluck.connect(lp);
    lp.connect(pg);
    pg.connect(this.sidechainGain);
    pluck.start(time);
    pluck.stop(time + dur + 0.03);
  }

  private triggerWarmPad(
    time: number,
    midiNotes: readonly number[],
    barDur: number,
    brightness: number,
  ): void {
    if (!this.ctx || !this.sidechainGain || !this.reverbInput) return;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.1, time);
    filter.frequency.setValueAtTime(520 * brightness, time);
    filter.frequency.exponentialRampToValueAtTime(
      Math.min(3400, 1750 * brightness),
      time + barDur * 0.52,
    );
    filter.frequency.exponentialRampToValueAtTime(680 * brightness, time + barDur);

    const env = this.ctx.createGain();
    const perNote = 0.085 / Math.sqrt(midiNotes.length);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(perNote, time + 0.14);
    env.gain.setValueAtTime(perNote * 0.88, time + barDur * 0.82);
    env.gain.exponentialRampToValueAtTime(0.0001, time + barDur + 0.12);

    filter.connect(env);
    env.connect(this.sidechainGain);

    const rev = this.ctx.createGain();
    rev.gain.setValueAtTime(0.42, time);
    env.connect(rev);
    rev.connect(this.reverbInput);

    for (const midi of midiNotes) {
      const f = midiToFreq(midi);
      for (const detune of [-9, 9]) {
        const osc = this.ctx.createOscillator();
        osc.type = detune < 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f, time);
        osc.detune.setValueAtTime(detune, time);
        osc.connect(filter);
        osc.start(time);
        osc.stop(time + barDur + 0.15);
      }
    }
  }

  private triggerCrystalArp(
    time: number,
    midi: number,
    dur: number,
    cutoffHz: number,
    panVal: number,
    vel: number,
  ): void {
    if (!this.ctx || !this.sidechainGain || !this.reverbInput) return;
    const freq = midiToFreq(midi);

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 2, time);

    const shimmerMix = this.ctx.createGain();
    shimmerMix.gain.setValueAtTime(0.26, time);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.setValueAtTime(2.0, time);
    lp.frequency.setValueAtTime(Math.min(7200, cutoffHz * 1.6), time);
    lp.frequency.exponentialRampToValueAtTime(Math.max(520, cutoffHz * 0.48), time + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.14 * vel, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.04);

    const pan = createSafePanner(this.ctx, panVal);

    osc1.connect(lp);
    osc2.connect(shimmerMix);
    shimmerMix.connect(lp);
    lp.connect(env);
    env.connect(pan);
    pan.connect(this.sidechainGain);

    const rev = this.ctx.createGain();
    rev.gain.setValueAtTime(0.36, time);
    pan.connect(rev);
    rev.connect(this.reverbInput);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.06);
    osc2.stop(time + dur + 0.06);
  }

  // ---------------------------------------------------------------------------
  // Visual BeatTick Dispatcher for Top-Bar Equalizer Bars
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
        this.lastEmittedBeatIndex = beat.beatIndex;
        this.emitBeat({
          beatIndex: beat.beatIndex,
          barIndex: beat.barIndex,
          bpm: LOBBY_BPM,
          phase: 0,
          intensity: beat.isDownbeat ? 1.0 : 0.86,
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
        bpm: LOBBY_BPM,
        phase: 0,
        intensity: isDownbeat ? 0.92 : 0.74,
        isDownbeat,
      });
    }
  }

  private advanceFallbackClock(): void {
    const t = nowMs();
    const dtSec = Math.max(0, Math.min(0.25, (t - this.fallbackLastMs) / 1000));
    this.fallbackLastMs = t;
    this.fallbackAccumBeats += dtSec * (LOBBY_BPM / 60);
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

/**
 * Shared singleton 124 BPM Arcade Festival Lobby BGM & UI Chime engine.
 */
export const lobbyAudio = new LobbyAudioEngine();
lobbyAudio.attachGlobalGestureUnlock();
