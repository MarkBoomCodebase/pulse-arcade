/**
 * Shared production-grade Studio Audio Bank for Magnific ElevenLabs voiceovers
 * and studio SFX across PULSE ARCADE game engines.
 *
 * Features:
 * - Preloads & decodes MP3 buffers into a host AudioContext safely (no-op in SSR/Vitest).
 * - Anti-overlap voiceover channel (stops/fades previous VO smoothly before new callout).
 * - Automatic BGM ducking while a voiceover speaks so the announcer always cuts through clearly.
 * - Per-cue cooldown guard so rapid cascades never spam the same voice clip.
 */

export interface StudioClipManifest {
  readonly [key: string]: string;
}

export interface StudioAudioOptions {
  /** Optional BGM GainNode to duck smoothly while a voiceover plays. */
  bgmGain?: GainNode | null;
  /** Ratio to duck bgmGain by while voiceover plays (0..1, default 0.38). */
  duckRatio?: number;
}

export class StudioAudioBank<K extends string> {
  private readonly manifest: Record<K, string>;
  private readonly buffers = new Map<K, AudioBuffer>();
  private readonly pendingLoads = new Map<K, Promise<AudioBuffer | null>>();
  private readonly lastPlayedMs = new Map<K, number>();

  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeVoiceGain: GainNode | null = null;
  private duckRestoreTimer: number | null = null;
  private duckTargetGain: GainNode | null = null;
  private duckBaseLevel = 1;

  constructor(manifest: Record<K, string>) {
    this.manifest = manifest;
  }

  /**
   * Kick off non-blocking preload of all manifest clips into the given AudioContext.
   */
  public preloadAll(ctx: AudioContext | null): void {
    if (!ctx || typeof fetch !== 'function') return;
    const keys = Object.keys(this.manifest) as K[];
    for (const key of keys) {
      void this.loadClip(ctx, key);
    }
  }

  protected async loadClip(ctx: AudioContext, key: K): Promise<AudioBuffer | null> {
    const existing = this.buffers.get(key);
    if (existing) return existing;

    const inflight = this.pendingLoads.get(key);
    if (inflight) return inflight;

    const url = this.manifest[key];
    if (!url || typeof fetch !== 'function') return null;

    const promise = (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        this.buffers.set(key, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.pendingLoads.delete(key);
      }
    })();

    this.pendingLoads.set(key, promise);
    return promise;
  }

  /**
   * Play a voiceover cue on the exclusive VO channel with optional BGM ducking.
   * Returns true if playback started immediately or after async decode.
   */
  public playVoice(
    ctx: AudioContext | null,
    destination: AudioNode | null,
    key: K,
    opts?: {
      volume?: number;
      cooldownMs?: number;
      bgmGain?: GainNode | null;
      duckRatio?: number;
      rate?: number;
    },
  ): void {
    if (!ctx || !destination) return;
    const nowMs = Date.now();
    const cooldown = opts?.cooldownMs ?? 1200;
    const prev = this.lastPlayedMs.get(key) ?? 0;
    if (nowMs - prev < cooldown) return;
    this.lastPlayedMs.set(key, nowMs);

    const playBuffer = (buffer: AudioBuffer) => {
      try {
        this.stopVoice(ctx);
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.playbackRate.value = opts?.rate ?? 1;

        const gain = ctx.createGain();
        const vol = opts?.volume ?? 1.08;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.025);

        src.connect(gain);
        gain.connect(destination);

        this.activeVoiceSource = src;
        this.activeVoiceGain = gain;

        // Smooth BGM ducking while announcer speaks
        const bgm = opts?.bgmGain ?? null;
        if (bgm && typeof window !== 'undefined') {
          this.applyBgmDuck(ctx, bgm, opts?.duckRatio ?? 0.38, buffer.duration / (opts?.rate ?? 1));
        }

        src.onended = () => {
          if (this.activeVoiceSource === src) {
            this.activeVoiceSource = null;
            this.activeVoiceGain = null;
          }
          try {
            src.disconnect();
            gain.disconnect();
          } catch {
            // ignore disconnect errors
          }
        };

        src.start(now);
      } catch {
        // ignore audio scheduling errors on suspended contexts
      }
    };

    const cached = this.buffers.get(key);
    if (cached) {
      playBuffer(cached);
    } else {
      void this.loadClip(ctx, key).then((buf) => {
        if (buf) playBuffer(buf);
      });
    }
  }

  /**
   * Play a one-shot studio SFX layered cleanly over procedural audio.
   */
  public playSfx(
    ctx: AudioContext | null,
    destination: AudioNode | null,
    key: K,
    opts?: {
      volume?: number;
      rate?: number;
      delaySec?: number;
      cooldownMs?: number;
      maxDurationSec?: number;
    },
  ): void {
    if (!ctx || !destination) return;
    const nowMs = Date.now();
    const cooldown = opts?.cooldownMs ?? 240;
    const prev = this.lastPlayedMs.get(key) ?? 0;
    if (nowMs - prev < cooldown) return;
    this.lastPlayedMs.set(key, nowMs);

    const playBuffer = (buffer: AudioBuffer) => {
      try {
        const start = ctx.currentTime + (opts?.delaySec ?? 0);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const rate = opts?.rate ?? 1;
        src.playbackRate.value = rate;

        const gain = ctx.createGain();
        const vol = opts?.volume ?? 0.85;
        gain.gain.setValueAtTime(vol, start);

        const maxDur = opts?.maxDurationSec ?? buffer.duration / rate;
        if (maxDur < buffer.duration / rate) {
          gain.gain.setValueAtTime(vol, start + Math.max(0.05, maxDur - 0.14));
          gain.gain.linearRampToValueAtTime(0.0001, start + maxDur);
        }

        src.connect(gain);
        gain.connect(destination);

        src.onended = () => {
          try {
            src.disconnect();
            gain.disconnect();
          } catch {
            // ignore
          }
        };

        src.start(start);
        if (opts?.maxDurationSec) {
          src.stop(start + opts.maxDurationSec + 0.03);
        }
      } catch {
        // ignore
      }
    };

    const cached = this.buffers.get(key);
    if (cached) {
      playBuffer(cached);
    } else {
      void this.loadClip(ctx, key).then((buf) => {
        if (buf) playBuffer(buf);
      });
    }
  }

  public stopVoice(ctx?: AudioContext | null): void {
    if (this.activeVoiceSource && this.activeVoiceGain) {
      try {
        const now = ctx?.currentTime ?? 0;
        this.activeVoiceGain.gain.cancelScheduledValues(now);
        this.activeVoiceGain.gain.setTargetAtTime(0.0001, now, 0.02);
        this.activeVoiceSource.stop(now + 0.07);
      } catch {
        // ignore
      }
      this.activeVoiceSource = null;
      this.activeVoiceGain = null;
    }
    this.restoreBgmDuck(ctx ?? null);
  }

  private applyBgmDuck(
    ctx: AudioContext,
    bgmGain: GainNode,
    ratio: number,
    durationSec: number,
  ): void {
    if (this.duckRestoreTimer !== null) {
      window.clearTimeout(this.duckRestoreTimer);
      this.duckRestoreTimer = null;
    }
    if (this.duckTargetGain !== bgmGain) {
      this.duckTargetGain = bgmGain;
      this.duckBaseLevel = Math.max(0.05, bgmGain.gain.value);
    }
    const now = ctx.currentTime;
    const ducked = Math.max(0.02, this.duckBaseLevel * ratio);
    bgmGain.gain.cancelScheduledValues(now);
    bgmGain.gain.setTargetAtTime(ducked, now, 0.04);

    this.duckRestoreTimer = window.setTimeout(() => {
      this.duckRestoreTimer = null;
      this.restoreBgmDuck(ctx);
    }, Math.max(250, Math.round(durationSec * 1000) + 120));
  }

  private restoreBgmDuck(ctx: AudioContext | null): void {
    if (this.duckRestoreTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.duckRestoreTimer);
      this.duckRestoreTimer = null;
    }
    if (this.duckTargetGain && ctx) {
      try {
        const now = ctx.currentTime;
        this.duckTargetGain.gain.cancelScheduledValues(now);
        this.duckTargetGain.gain.setTargetAtTime(this.duckBaseLevel, now, 0.14);
      } catch {
        // ignore
      }
    }
    this.duckTargetGain = null;
  }

  public dispose(): void {
    this.stopVoice(null);
    this.buffers.clear();
    this.pendingLoads.clear();
  }
}
