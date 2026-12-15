import {
  isAudioContextRunning,
  kickAudioContextSync,
  needsAudioContextResume,
  primeIosAudioSession,
  registerGlobalGestureUnlock,
} from '../../aetherland/audio/iosUnlock';
import {
  startHeartbeatSuspenseRiser,
  type SuspenseRiserHandle,
} from '../../../core/anticipation';
import { StudioAudioBank } from '../../../core/studioAudio';

export interface KoiAudioState {
  isUnlocked: boolean;
  isMuted: boolean;
  bpm: number;
  isFreeSpins: boolean;
}

type StateListener = (state: KoiAudioState) => void;
type BeatListener = (step: number, strength: number) => void;

// Japanese Hirajoshi / Yo Pentatonic frequencies (D minor / F major nocturnal Kyoto mood)
const KOTO_BASE_NOTES = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
const KOTO_FS_NOTES = [329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0];
const BASS_PATTERN = [73.42, 73.42, 87.31, 98.0, 65.41, 65.41, 82.41, 73.42];
const MELODY_STEPS = [0, -1, 3, 2, -1, 5, 4, 2, 1, -1, 4, 6, 5, -1, 3, 1];

export class KoiAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private isMuted = false;
  private isFreeSpins = false;
  private running = false;
  private timerId: number | null = null;
  private step = 0;
  private nextStepTime = 0;
  private detachRecovery: (() => void) | null = null;
  private activeRiser: SuspenseRiserHandle | null = null;

  // Production Magnific ElevenLabs Neo-Kyoto Shrine Spirit VO & Koi Splash SFX
  private readonly studioBank = new StudioAudioBank({
    voGoldWild: '/assets/cyber-koi/vo-goldwild.mp3',
    voFreeSpins: '/assets/cyber-koi/vo-freespins.mp3',
    voMegaWin: '/assets/cyber-koi/vo-megawin.mp3',
    sfxKoiSplash: '/assets/cyber-koi/sfx-koi-splash.mp3',
  });

  private readonly stateListeners = new Set<StateListener>();
  private readonly beatListeners = new Set<BeatListener>();

  public getState(): KoiAudioState {
    return {
      isUnlocked: Boolean(this.ctx && isAudioContextRunning(this.ctx)),
      isMuted: this.isMuted,
      bpm: this.isFreeSpins ? 134 : 124,
      isFreeSpins: this.isFreeSpins,
    };
  }

  public subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.getState());
    return () => this.stateListeners.delete(listener);
  }

  public subscribeBeat(listener: BeatListener): () => void {
    this.beatListeners.add(listener);
    return () => this.beatListeners.delete(listener);
  }

  private emitState(): void {
    const snap = this.getState();
    for (const l of this.stateListeners) l(snap);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = this.isMuted ? 0 : 0.72;
    master.connect(ctx.destination);

    const music = ctx.createGain();
    music.gain.value = 0.42;
    music.connect(master);

    const sfx = ctx.createGain();
    sfx.gain.value = 0.85;
    sfx.connect(master);

    this.ctx = ctx;
    this.masterGain = master;
    this.musicGain = music;
    this.sfxGain = sfx;
    this.studioBank.preloadAll(ctx);

    ctx.addEventListener('statechange', () => {
      if (isAudioContextRunning(ctx)) {
        this.nextStepTime = ctx.currentTime + 0.05;
      }
      this.emitState();
    });

    this.detachRecovery = registerGlobalGestureUnlock(
      () => {
        if (this.ctx && needsAudioContextResume(this.ctx)) {
          void this.unlock();
        }
      },
      () => {
        if (this.ctx && needsAudioContextResume(this.ctx)) {
          void this.unlock();
        }
      },
    );
    return ctx;
  }

  public async unlock(): Promise<boolean> {
    primeIosAudioSession();
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const resumePromise = kickAudioContextSync(ctx);
    if (resumePromise) {
      try {
        await resumePromise;
      } catch {
        // Ignore resume rejection outside gesture
      }
    }
    const ok = isAudioContextRunning(ctx);
    if (ok) {
      this.nextStepTime = ctx.currentTime + 0.04;
    }
    this.emitState();
    return ok;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted) {
      this.studioBank.stopVoice(this.ctx);
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
    this.emitState();
  }

  public toggleMute(): boolean {
    if (!this.isMuted) {
      this.setMuted(true);
    } else {
      void this.unlock();
      this.setMuted(false);
    }
    return this.isMuted;
  }

  public setFreeSpinsMode(active: boolean): void {
    if (this.isFreeSpins === active) return;
    this.isFreeSpins = active;
    this.emitState();
  }

  public startMusic(): void {
    if (this.running) return;
    this.ensureContext();
    this.running = true;
    this.step = 0;
    if (this.ctx) {
      this.nextStepTime = this.ctx.currentTime + 0.06;
    }
    this.timerId = window.setInterval(() => this.scheduler(), 32);
    this.emitState();
  }

  public stopMusic(): void {
    this.running = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.detachRecovery?.();
    this.detachRecovery = null;
  }

  private scheduler(): void {
    if (!this.running || !this.ctx || !isAudioContextRunning(this.ctx)) return;
    const lookahead = 0.14;
    const bpm = this.isFreeSpins ? 134 : 124;
    const stepDur = 60 / bpm / 4; // 16th-note pulse

    // Prevent catch-up burst after tab sleep or iOS unlock
    if (this.nextStepTime < this.ctx.currentTime - 0.2) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(this.step, this.nextStepTime);
      this.step = (this.step + 1) % 16;
      this.nextStepTime += stepDur;
    }
  }

  private scheduleStep(step: number, time: number): void {
    if (!this.ctx || !this.musicGain) return;

    // 4-on-the-floor liquid cyber kick on 0, 4, 8, 12
    if (step % 4 === 0) {
      this.playSoftKick(time, this.isFreeSpins ? 0.56 : 0.42);
      const strength = step === 0 ? 0.95 : 0.65;
      const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
      window.setTimeout(() => {
        for (const b of this.beatListeners) b(step, strength);
      }, delayMs);
    }

    // Offbeat glassy hi-hat / water-shaker
    if (step % 2 === 1) {
      this.playShaker(time, step % 4 === 2 ? 0.12 : 0.07);
    }

    // Rolling synthwave sub-bass on 8th notes
    if (step % 2 === 0) {
      const bassIdx = (step / 2) % BASS_PATTERN.length;
      const freq = BASS_PATTERN[bassIdx] * (this.isFreeSpins ? 1.122 : 1.0);
      this.playSynthBass(time, freq, this.isFreeSpins ? 0.24 : 0.18);
    }

    // Authentic plucked Japanese Koto pentatonic melody
    const noteIdx = MELODY_STEPS[step];
    if (noteIdx >= 0) {
      const scale = this.isFreeSpins ? KOTO_FS_NOTES : KOTO_BASE_NOTES;
      const freq = scale[noteIdx % scale.length];
      this.playKotoPluck(time, freq, this.isFreeSpins ? 0.24 : 0.18);
    }
  }

  private playSoftKick(time: number, gainAmt: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
    g.gain.setValueAtTime(gainAmt, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
    osc.connect(g).connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  private playShaker(time: number, gainAmt: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(6200 + Math.random() * 1400, time);
    g.gain.setValueAtTime(gainAmt, time);
    g.gain.exponentialRampToValueAtTime(0.0008, time + 0.035);
    osc.connect(g).connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.04);
  }

  private playSynthBass(time: number, freq: number, gainAmt: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.isFreeSpins ? 540 : 380, time);
    g.gain.setValueAtTime(gainAmt, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
    osc.connect(filter).connect(g).connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private playKotoPluck(time: number, freq: number, gainAmt: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.008, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.045);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 2.1, time);
    filter.Q.value = 1.6;
    g.gain.setValueAtTime(gainAmt, time);
    g.gain.exponentialRampToValueAtTime(0.0008, time + 0.34);
    osc.connect(filter).connect(g).connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.36);
  }

  // ============================================================================
  // Interactive Slot SFX (Spin, Bamboo Reel Thud, Gold->Wild Morph, Celebrations)
  // ============================================================================

  public playSpinWhoosh(): void {
    if (!this.ctx || !this.sfxGain || !isAudioContextRunning(this.ctx)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.12);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playReelStop(colIndex: number, hasGoldOrScatter = false): void {
    if (!this.ctx || !this.sfxGain || !isAudioContextRunning(this.ctx)) return;
    const now = this.ctx.currentTime;
    // Crisp mahjong bamboo-tile clack + water droplet pitch
    const baseFreq = 190 + colIndex * 28;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 1.4, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.065);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);

    if (hasGoldOrScatter) {
      const chime = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(880 + colIndex * 110, now);
      cg.gain.setValueAtTime(0.16, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      chime.connect(cg).connect(this.sfxGain);
      chime.start(now);
      chime.stop(now + 0.26);
    }
  }

  public playWaysWin(stepIndex: number): void {
    if (!this.ctx || !this.sfxGain || !isAudioContextRunning(this.ctx)) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 659.25, 783.99, 880.0, 1046.5];
    const startIdx = Math.min(stepIndex, 2);
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.06;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[Math.min(notes.length - 1, startIdx + i)], t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.3);
    }
  }

  public playGoldMorphChime(): void {
    if (!this.ctx || !this.sfxGain || !isAudioContextRunning(this.ctx)) return;
    const now = this.ctx.currentTime;
    // Sparkling ascending golden koi harp arpeggio
    const freqs = [587.33, 783.99, 1046.5, 1318.51, 1567.98];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.042;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.36);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
    this.studioBank.playSfx(this.ctx, this.sfxGain, 'sfxKoiSplash', {
      volume: 0.58,
      rate: 1.08,
      cooldownMs: 1200,
      maxDurationSec: 1.8,
    });
    this.studioBank.playVoice(this.ctx, this.sfxGain, 'voGoldWild', {
      volume: 1.05,
      bgmGain: this.musicGain,
      duckRatio: 0.35,
      cooldownMs: 2600,
    });
  }

  public playFreeSpinsTrigger(): void {
    if (!this.ctx || !this.sfxGain || !isAudioContextRunning(this.ctx)) return;
    this.playMajorCelebrationSynth(true);
    this.studioBank.playSfx(this.ctx, this.sfxGain, 'sfxKoiSplash', {
      volume: 0.85,
      cooldownMs: 900,
    });
    this.studioBank.playVoice(this.ctx, this.sfxGain, 'voFreeSpins', {
      volume: 1.12,
      bgmGain: this.musicGain,
      duckRatio: 0.32,
      cooldownMs: 1800,
    });
  }

  public startAnticipationRiser(durationSec = 1.25): void {
    this.activeRiser?.stop();
    this.activeRiser = startHeartbeatSuspenseRiser(this.ctx, this.sfxGain, durationSec, 240);
  }

  public stopAnticipationRiser(hit?: boolean): void {
    this.activeRiser?.stop(hit);
    this.activeRiser = null;
  }

  private playMajorCelebrationSynth(isGrand = false): void {
    if (!this.ctx || !this.sfxGain || !isAudioContextRunning(this.ctx)) return;
    const now = this.ctx.currentTime;
    // Resonant Kyoto sanctuary gong + pentatonic shimmer chord
    const gong = this.ctx.createOscillator();
    const gg = this.ctx.createGain();
    gong.type = 'sine';
    gong.frequency.setValueAtTime(isGrand ? 110 : 146.83, now);
    gong.frequency.exponentialRampToValueAtTime(isGrand ? 98 : 130.81, now + 1.2);
    gg.gain.setValueAtTime(0.38, now);
    gg.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
    gong.connect(gg).connect(this.sfxGain);
    gong.start(now);
    gong.stop(now + 1.45);

    const chord = [587.33, 783.99, 880, 1174.66, 1567.98];
    chord.forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + 0.06 + i * 0.07;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      o.connect(g).connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.68);
    });
  }

  public playMajorCelebration(isGrand = false): void {
    if (!this.ctx || !this.sfxGain || !isAudioContextRunning(this.ctx)) return;
    this.playMajorCelebrationSynth(isGrand);
    this.studioBank.playSfx(this.ctx, this.sfxGain, 'sfxKoiSplash', {
      volume: isGrand ? 0.88 : 0.68,
      cooldownMs: 1100,
    });
    this.studioBank.playVoice(this.ctx, this.sfxGain, 'voMegaWin', {
      volume: 1.12,
      bgmGain: this.musicGain,
      duckRatio: 0.32,
      cooldownMs: 1800,
    });
  }
}

export const koiAudio = new KoiAudioEngine();
