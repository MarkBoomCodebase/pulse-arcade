import { StudioAudioBank } from '../../core/studioAudio';
import { startHeartbeatSuspenseRiser, type SuspenseRiserHandle } from '../../core/anticipation';
import {
  kickAudioContextSync,
  needsAudioContextResume,
  primeIosAudioSession,
  registerGlobalGestureUnlock,
} from '../aetherland/audio/iosUnlock';

const samples = [
  'drop',
  'wheel',
  'grand',
  'impact',
  'latch',
  'rush',
  'forge',
  'mint',
  'titan',
  'arena',
  'surge',
  'mainstage',
  'aftershock',
] as const;
type Sample = (typeof samples)[number];
type Track = 'mainstage' | 'aftershock';
type Effect = Exclude<Sample, Track | 'drop' | 'wheel' | 'grand'>;

class FestivalBank extends StudioAudioBank<Sample> {
  constructor() {
    super(
      Object.fromEntries(samples.map((key) => [key, '/assets/siam-bass/' + key + '.mp3'])) as Record<
        Sample,
        string
      >,
    );
  }

  // Loops need explicit stop handles when the bonus begins or the player leaves.
  track(ctx: AudioContext, key: Track) {
    return this.loadClip(ctx, key);
  }
}

export class FestivalSound {
  private bank = new FestivalBank();
  private ctx?: AudioContext;
  private master?: GainNode;
  private music?: GainNode;
  private effects?: GainNode;
  private heartbeat?: BiquadFilterNode;
  private backing?: AudioBufferSourceNode;
  private backingGain?: GainNode;
  private sweep?: GainNode;
  private fanfare?: GainNode;
  private beatStart = 0;
  private beatLength = 60 / 128;
  private removeUnlock?: () => void;
  private tension?: SuspenseRiserHandle;
  private building = false;
  private shouted = false;
  private hit = false;
  private inBonus = false;
  private revision = 0;
  muted = false;

  private unlock = () => {
    const c = this.ctx;
    if (c && !document.hidden && needsAudioContextResume(c)) {
      primeIosAudioSession();
      void kickAudioContextSync(c)?.catch(() => {});
    }
  };

  private visibility = () => {
    if (document.hidden) void this.ctx?.suspend().catch(() => {});
    else this.unlock();
  };

  start() {
    if (this.ctx) return this.unlock();
    if (typeof AudioContext === 'undefined') return;
    primeIosAudioSession();
    const c = (this.ctx = new AudioContext());
    void kickAudioContextSync(c)?.catch(() => {});
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 0.88;
    this.music = c.createGain();
    this.music.gain.value = 0.41;
    this.effects = c.createGain();
    this.effects.gain.value = 0.92;
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 9;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.17;
    this.effects.connect(this.master);
    // Keep the shared accelerating sub drum, attenuate its high bell and tick layers.
    this.heartbeat = c.createBiquadFilter();
    this.heartbeat.type = 'lowpass';
    this.heartbeat.frequency.value = 165;
    this.heartbeat.connect(this.effects);
    this.music.connect(this.master).connect(limiter).connect(c.destination);
    this.bank.preloadAll(c);
    void this.changeTrack();
    this.removeUnlock = registerGlobalGestureUnlock(this.unlock);
    document.addEventListener('visibilitychange', this.visibility);
    c.onstatechange = () => {
      if ((c.state as string) === 'interrupted') this.unlock();
    };
  }

  toggle() {
    this.muted = !this.muted;
    if (this.ctx) this.master?.gain.setTargetAtTime(this.muted ? 0 : 0.88, this.ctx.currentTime, 0.015);
    return this.muted;
  }

  set bonus(next: boolean) {
    if (next === this.inBonus) return;
    this.inBonus = next;
    void this.changeTrack();
  }

  private fade(bus?: GainNode) {
    if (!this.ctx || !bus) return;
    const now = this.ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(0, now, 0.023);
  }

  private async changeTrack() {
    const c = this.ctx,
      id = ++this.revision;
    this.fade(this.backingGain);
    this.backing?.stop((c?.currentTime ?? 0) + 0.13);
    this.backing = undefined;
    this.backingGain = undefined;
    if (!c || !this.music || this.building) return;
    const loop = await this.bank.track(c, this.inBonus ? 'aftershock' : 'mainstage');
    if (!loop || id !== this.revision || this.ctx !== c) return;
    this.beatLength = 60 / (this.inBonus ? 144 : 128);
    this.beatStart = c.currentTime;
    const source = (this.backing = c.createBufferSource());
    const gain = (this.backingGain = c.createGain());
    source.buffer = loop;
    source.loop = true;
    // Both stems are cut on downbeats, sixteen bars each.
    source.loopEnd = Math.min(loop.duration, 64 * this.beatLength);
    gain.gain.value = this.fanfare ? 0.36 : 1;
    source.connect(gain).connect(this.music);
    source.start(this.beatStart);
  }

  beat() {
    const age = this.ctx ? this.ctx.currentTime - this.beatStart : performance.now() / 1000;
    return Math.exp(-(age % this.beatLength) * 9);
  }

  private fx(key: Effect, volume: number, rate = 1, maxDurationSec?: number, bus = this.effects) {
    if (!this.ctx || !bus || this.muted) return;
    this.bank.playSfx(this.ctx, bus, key, {
      volume,
      rate,
      maxDurationSec,
      cooldownMs: key === 'latch' ? 32 : 85,
    });
  }

  spin() {
    this.fx('rush', 0.37, 0.72);
  }
  stopReel(column: number) {
    this.fx('latch', 0.44, 0.84 + column * 0.055, 0.18);
    this.fx('impact', 0.24, 1.65 - column * 0.1, 0.2);
  }
  tick() {
    this.fx('latch', 0.26, 1.38, 0.096);
  }
  lock(n: number) {
    this.fx('latch', 0.7, 0.8);
    this.fx('mint', 0.54, 0.82 + Math.min(n, 8) * 0.04, 0.39);
  }
  charge(i: number) {
    this.fx('mint', 0.43, 0.69 + i * 0.08);
    this.fx('forge', 0.22, 1.35, 0.46);
  }
  payout() {
    this.fx('mint', 0.83, 0.87);
    this.fx('impact', 0.43, 1.35, 0.65);
  }
  boom() {
    this.fx('forge', 0.52);
    this.fx('titan', 0.43, 1.1, 1.36);
  }
  suspense(duration: number) {
    this.resolve();
    this.tension = startHeartbeatSuspenseRiser(this.ctx ?? null, this.heartbeat ?? null, duration, 82);
  }
  resolve(hit?: boolean) {
    this.tension?.stop();
    if (hit && this.tension && !this.building) this.fx('impact', 0.45, 0.88, 0.7);
    this.tension = undefined;
  }
  voice(key: 'drop' | 'wheel' | 'grand') {
    if (this.ctx && this.master && !this.muted)
      this.bank.playVoice(this.ctx, this.master, key, {
        bgmGain: this.music,
        duckRatio: 0.48,
        cooldownMs: key === 'wheel' ? 9000 : 1200,
        volume: 1.06,
      });
  }

  celebrate(grand: boolean, major: boolean) {
    if (!this.ctx || !this.effects) return;
    this.fanfare = this.ctx.createGain();
    this.fanfare.connect(this.effects);
    this.backingGain?.gain.setTargetAtTime(0.36, this.ctx.currentTime, 0.045);
    this.fx('titan', grand ? 0.49 : 0.67, major ? 0.92 : 1.12, major ? 3 : 1.5, this.fanfare);
    this.fx('forge', 0.38, 0.94, 1.4, this.fanfare);
    if (major) this.fx('arena', grand ? 0.39 : 0.26, 1, 3.5, this.fanfare);
    if (grand) this.voice('grand');
  }

  finishCount() {
    this.fx('impact', 0.58, 1, 1.4, this.fanfare);
    this.fx('mint', 0.58, 0.76, 0.85, this.fanfare);
  }

  dismiss() {
    this.fade(this.fanfare);
    this.fanfare = undefined;
    if (this.ctx) {
      this.bank.stopVoice(this.ctx);
      this.backingGain?.gain.setTargetAtTime(1, this.ctx.currentTime, 0.16);
    }
  }

  drop(seconds: number) {
    if (!this.ctx || !this.effects) return;
    if (seconds < 0) {
      this.fade(this.sweep);
      this.sweep = undefined;
      if (this.building) {
        this.bank.stopVoice(this.ctx);
        this.building = false;
      }
      this.resolve();
      return;
    }
    if (!this.building && !this.sweep) {
      this.building = true;
      void this.changeTrack();
      this.sweep = this.ctx.createGain();
      this.sweep.connect(this.effects);
      this.fx('surge', 0.31, 0.92, 3.64, this.sweep);
      this.hit = this.shouted = false;
      this.suspense(3.95);
    }
    if (!this.shouted && seconds >= 2.5) {
      this.voice('drop');
      this.shouted = true;
    }
    if (!this.hit && seconds >= 4) {
      this.hit = true;
      this.resolve(true);
      this.fx('forge', 0.59);
      this.fx('arena', 0.36);
      this.building = false;
      this.bonus = true;
    }
  }

  destroy() {
    document.removeEventListener('visibilitychange', this.visibility);
    this.removeUnlock?.();
    this.resolve();
    if (this.ctx) {
      this.bank.stopVoice(this.ctx);
      this.backing?.stop();
      this.backing = undefined;
      this.ctx.onstatechange = null;
      void this.ctx.close();
      this.ctx = undefined;
    }
  }
}
