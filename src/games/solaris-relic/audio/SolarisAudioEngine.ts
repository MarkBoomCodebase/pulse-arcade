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

export interface SolarisAudioState {
  isUnlocked: boolean;
  isMuted: boolean;
  isEclipse: boolean;
}

type StateListener = (state: SolarisAudioState) => void;

type StudioClipKey =
  | 'bgm'
  | 'voMultiplier'
  | 'voFreeSpins'
  | 'voMegaWin'
  | 'sfxThunder'
  | 'sfxCoins';

const STUDIO_CLIPS: Record<StudioClipKey, string> = {
  bgm: '/assets/solaris-relic/bgm-solaris.mp3',
  voMultiplier: '/assets/solaris-relic/vo-multiplier.mp3',
  voFreeSpins: '/assets/solaris-relic/vo-freespins.mp3',
  voMegaWin: '/assets/solaris-relic/vo-megawin.mp3',
  sfxThunder: '/assets/solaris-relic/sfx-thunder.mp3',
  sfxCoins: '/assets/solaris-relic/sfx-coins.mp3',
};

/**
 * Studio Audio Engine for SOLARIS RELIC combining:
 * - Magnific Google Lyria 124 BPM Mythic Celestial BGM loop
 * - Magnific ElevenLabs ("Eldros the Wise") Deity Voiceovers ("MULTIPLIER TIMES FIVE HUNDRED!")
 * - Magnific ElevenLabs Solar Thunder & Gold Coin Fountain Foley SFX
 * - Real-time Web Audio tactile reel clicks + Heartbeat Slow-Mo Anticipation Riser
 * - Full iOS Safari Silent-Switch unlock via iosUnlock.ts
 */
export class SolarisAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voGain: GainNode | null = null;

  private readonly buffers = new Map<StudioClipKey, AudioBuffer>();
  private loadingPromise: Promise<void> | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private activeRiser: SuspenseRiserHandle | null = null;

  private isMuted = false;
  private isEclipse = false;
  private wantMusic = false;
  private detachRecovery: (() => void) | null = null;
  private readonly listeners = new Set<StateListener>();

  public getState(): SolarisAudioState {
    return {
      isUnlocked: Boolean(this.ctx && isAudioContextRunning(this.ctx)),
      isMuted: this.isMuted,
      isEclipse: this.isEclipse,
    };
  }

  public subscribeState(fn: StateListener): () => void {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    const snap = this.getState();
    for (const l of this.listeners) l(snap);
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
    master.gain.value = this.isMuted ? 0 : 0.8;
    master.connect(ctx.destination);

    const bgm = ctx.createGain();
    bgm.gain.value = 0.36;
    bgm.connect(master);

    const sfx = ctx.createGain();
    sfx.gain.value = 0.85;
    sfx.connect(master);

    const vo = ctx.createGain();
    vo.gain.value = 0.96;
    vo.connect(master);

    this.ctx = ctx;
    this.masterGain = master;
    this.bgmGain = bgm;
    this.sfxGain = sfx;
    this.voGain = vo;

    ctx.addEventListener('statechange', () => {
      if (isAudioContextRunning(ctx) && this.wantMusic) {
        this.ensureBgmPlaying();
      }
      this.emit();
    });

    this.detachRecovery = registerGlobalGestureUnlock(
      () => {
        if (this.ctx && needsAudioContextResume(this.ctx)) void this.unlock();
      },
      () => {
        if (this.ctx && needsAudioContextResume(this.ctx)) void this.unlock();
      },
    );

    this.preloadClips(ctx);
    return ctx;
  }

  private preloadClips(ctx: AudioContext): void {
    if (this.loadingPromise) return;
    this.loadingPromise = Promise.allSettled(
      (Object.entries(STUDIO_CLIPS) as Array<[StudioClipKey, string]>).map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const ab = await res.arrayBuffer();
          const decoded = await ctx.decodeAudioData(ab);
          this.buffers.set(key, decoded);
          if (key === 'bgm' && this.wantMusic && isAudioContextRunning(ctx)) {
            this.ensureBgmPlaying();
          }
        } catch {
          // Graceful fallback if audio decode fails in headless environments
        }
      }),
    ).then(() => undefined);
  }

  public async unlock(): Promise<boolean> {
    primeIosAudioSession();
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const p = kickAudioContextSync(ctx);
    if (p) {
      try {
        await p;
      } catch {
        // Ignore gesture rejection
      }
    }
    const ok = isAudioContextRunning(ctx);
    if (ok && this.wantMusic) {
      this.ensureBgmPlaying();
    }
    this.emit();
    return ok;
  }

  private ensureBgmPlaying(): void {
    if (!this.ctx || !this.bgmGain || this.bgmSource) return;
    const buf = this.buffers.get('bgm');
    if (!buf || !isAudioContextRunning(this.ctx)) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.playbackRate.value = this.isEclipse ? 1.07 : 1.0;
      src.connect(this.bgmGain);
      src.start(0);
      this.bgmSource = src;
    } catch {
      // Safe guard
    }
  }

  public startMusic(): void {
    this.wantMusic = true;
    const ctx = this.ensureContext();
    if (ctx && isAudioContextRunning(ctx)) {
      this.ensureBgmPlaying();
    }
    this.emit();
  }

  public stopMusic(): void {
    this.wantMusic = false;
    this.activeRiser?.stop();
    this.activeRiser = null;
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
        this.bgmSource.disconnect();
      } catch {
        // Already stopped
      }
      this.bgmSource = null;
    }
    this.detachRecovery?.();
    this.detachRecovery = null;
  }

  public setEclipseMode(active: boolean): void {
    this.isEclipse = active;
    if (this.bgmSource && this.ctx) {
      this.bgmSource.playbackRate.setTargetAtTime(active ? 1.07 : 1.0, this.ctx.currentTime, 0.2);
    }
    this.emit();
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (!this.isMuted) {
      void this.unlock();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.8, this.ctx.currentTime, 0.03);
    }
    this.emit();
    return this.isMuted;
  }

  private playBufferClip(key: StudioClipKey, target: 'sfx' | 'vo', gainMult = 1.0): void {
    if (!this.ctx || !isAudioContextRunning(this.ctx)) return;
    const buf = this.buffers.get(key);
    const dest = target === 'vo' ? this.voGain : this.sfxGain;
    if (!buf || !dest) return;
    try {
      const src = this.ctx.createBufferSource();
      const g = this.ctx.createGain();
      g.gain.value = gainMult;
      src.buffer = buf;
      src.connect(g).connect(dest);
      src.start(0);
    } catch {
      // Safe fallback
    }
  }

  public playSpinWhoosh(): void {
    if (!this.ctx || !this.sfxGain || !isAudioContextRunning(this.ctx)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playReelStop(colIndex: number, hasSpecial = false): void {
    if (!this.ctx || !this.sfxGain || !isAudioContextRunning(this.ctx)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175 + colIndex * 24, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.075);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);

    if (hasSpecial) {
      const bell = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(784 + colIndex * 110, now);
      bg.gain.setValueAtTime(0.18, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      bell.connect(bg).connect(this.sfxGain);
      bell.start(now);
      bell.stop(now + 0.32);
    }
  }

  public playClusterPop(stepIndex: number): void {
    if (!this.ctx || !this.sfxGain || !isAudioContextRunning(this.ctx)) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    const base = Math.min(stepIndex, 2);
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[Math.min(notes.length - 1, base + i)], t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.26);
    }
  }

  public startAnticipationRiser(durationSec = 1.2): void {
    this.activeRiser?.stop();
    this.activeRiser = startHeartbeatSuspenseRiser(this.ctx, this.sfxGain, durationSec, 200);
  }

  public stopAnticipationRiser(hit?: boolean): void {
    this.activeRiser?.stop(hit);
    this.activeRiser = null;
  }

  public playSolarLightning(triggerMultiplierVoice = false): void {
    this.playBufferClip('sfxThunder', 'sfx', 0.95);
    if (triggerMultiplierVoice) {
      this.playBufferClip('voMultiplier', 'vo', 1.0);
    }
  }

  public playFreeSpinsAwaken(): void {
    this.playBufferClip('sfxThunder', 'sfx', 0.9);
    this.playBufferClip('voFreeSpins', 'vo', 1.0);
  }

  public playGrandWinCelebration(isGrand = false): void {
    this.playBufferClip('sfxCoins', 'sfx', 0.95);
    if (isGrand) {
      this.playBufferClip('voMegaWin', 'vo', 1.0);
    } else {
      this.playBufferClip('sfxThunder', 'sfx', 0.85);
    }
  }
}

export const solarisAudio = new SolarisAudioEngine();
