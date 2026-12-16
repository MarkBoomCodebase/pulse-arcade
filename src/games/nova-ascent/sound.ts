import { StudioAudioBank } from '../../core/studioAudio';
import { startHeartbeatSuspenseRiser, type SuspenseRiserHandle } from '../../core/anticipation';
import {
  kickAudioContextSync,
  needsAudioContextResume,
  primeIosAudioSession,
  registerGlobalGestureUnlock,
} from '../aetherland/audio/iosUnlock';
import { prizeCues, type Award } from '../triple-rocket/presentation';

const samples = [
  'spin',
  'latch',
  'coin',
  'rune',
  'burst',
  'award',
  'roll',
  'rise',
  'halo',
  'corona',
  'solo',
  'duo',
  'triple',
  'drop',
  'wheel',
  'grand',
  'major',
  'undertow',
  'perihelion',
] as const;
type Sample = (typeof samples)[number];
type Voice = 'drop' | 'wheel' | 'grand' | 'major';

class AscentBank extends StudioAudioBank<Sample> {
  constructor() {
    super(
      Object.fromEntries(samples.map((id) => [id, '/assets/nova-ascent/audio/' + id + '.mp3'])) as Record<
        Sample,
        string
      >,
    );
  }

  ready(ctx: AudioContext, key: Sample) {
    return this.loadClip(ctx, key);
  }
}

function route(c: AudioContext, target: AudioNode, level = 1) {
  const gain = c.createGain();
  gain.gain.value = level;
  gain.connect(target);
  return gain;
}

function ramp(bus: GainNode | undefined, to: number, fade = 0.024) {
  if (!bus) return;
  const now = bus.context.currentTime;
  bus.gain.cancelScheduledValues(now);
  bus.gain.setTargetAtTime(to, now, fade);
}

// The music runs independently of render FPS. Flight, tension and celebration each
// have their own cancellable submix, including any samples still being decoded.
export class NovaSound {
  private bank = new AscentBank();
  private ctx?: AudioContext;
  private master?: GainNode;
  private music?: GainNode;
  private effects?: GainNode;
  private backing?: AudioBufferSourceNode;
  private backingGain?: GainNode;
  private flight?: GainNode;
  private tension?: GainNode;
  private fanfare?: GainNode;
  private roll?: GainNode;
  private riser?: SuspenseRiserHandle;
  private unbind?: () => void;
  private trackRevision = 0;
  private voiceRevision = 0;
  private beatStart = 0;
  private inBonus = false;
  private called = false;
  muted = false;

  private unlock = () => {
    if (this.ctx && !document.hidden && needsAudioContextResume(this.ctx)) {
      primeIosAudioSession();
      void kickAudioContextSync(this.ctx)?.catch(() => {});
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
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.knee.value = 6;
    limiter.ratio.value = 10;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.16;
    limiter.connect(c.destination);
    this.master = route(c, limiter, this.muted ? 0 : 0.86);
    this.effects = route(c, this.master);
    this.music = route(c, this.master, 0.32);
    this.bank.preloadAll(c);
    void this.changeTrack();
    this.unbind = registerGlobalGestureUnlock(this.unlock);
    document.addEventListener('visibilitychange', this.visibility);
    c.onstatechange = () => {
      if ((c.state as string) === 'interrupted') this.unlock();
    };
  }

  toggle() {
    this.muted = !this.muted;
    if (this.muted) this.stopVoice();
    ramp(this.master, this.muted ? 0 : 0.86, 0.01);
    return this.muted;
  }

  set bonus(next: boolean) {
    if (this.inBonus === next) return;
    this.inBonus = next;
    void this.changeTrack();
  }

  private bedLevel() {
    return this.flight ? 0.045 : this.fanfare ? 0.28 : this.tension ? 0.46 : 1;
  }

  private async changeTrack() {
    const c = this.ctx;
    if (!c || !this.music) return;
    const revision = ++this.trackRevision;
    const next = this.inBonus ? 'perihelion' : 'undertow';
    const buffer = await this.bank.ready(c, next);
    if (!buffer || this.ctx !== c || revision !== this.trackRevision) return;
    ramp(this.backingGain, 0, 0.105);
    this.backing?.stop(c.currentTime + 0.56);
    this.beatStart = c.currentTime;
    this.backingGain = route(c, this.music, 0);
    this.backing = c.createBufferSource();
    this.backing.buffer = buffer;
    this.backing.loop = true;
    this.backing.loopEnd = Math.min(buffer.duration, (64 * 60) / (this.inBonus ? 144 : 96));
    this.backing.connect(this.backingGain);
    this.backing.start(this.beatStart);
    ramp(this.backingGain, this.bedLevel(), 0.12);
  }

  beat() {
    const phase = ((this.ctx?.currentTime ?? 0) - this.beatStart) % (60 / (this.inBonus ? 144 : 96));
    return Math.exp(-phase * 8);
  }

  private fx(key: Sample, volume: number, rate = 1, bus = this.effects, pan = 0, delaySec = 0) {
    const c = this.ctx;
    if (!c || !bus || this.muted) return;
    const start = c.currentTime;
    void this.bank.ready(c, key).then((buffer) => {
      const late = c.currentTime - start;
      if (!buffer || this.muted || this.ctx !== c || late > delaySec + 0.24) return;
      let dest: AudioNode = bus;
      if (pan && c.createStereoPanner) {
        const panner = c.createStereoPanner();
        panner.pan.value = pan;
        panner.connect(bus);
        dest = panner;
      }
      this.bank.playSfx(c, dest, key, {
        volume,
        rate,
        delaySec: Math.max(0, delaySec - late),
        cooldownMs: key === 'latch' ? 30 : 68,
      });
    });
  }

  spin() {
    this.fx('spin', 0.39, this.inBonus ? 0.88 : 1);
  }

  stopReel(column: number) {
    this.fx('latch', 0.42 + column * 0.017, 0.79 + column * 0.042, this.effects, (column - 2) * 0.24);
  }

  charge(index: number, thrust = 0) {
    const pan = (index - 1) * 0.39;
    this.fx('rune', 0.43, [1, 0.75, 1.125][index] ?? 1, this.effects, pan);
    if (thrust > 0) this.fx('burst', 0.045 + 0.2 * thrust, 1.24 - 0.48 * thrust, this.effects, pan, 0.058);
  }

  lock(count: number) {
    this.fx('coin', 0.55, [0.75, 0.84, 1, 1.125][count % 4]);
  }

  payout() {
    this.fx('award', 0.57);
  }
  boom() {
    this.fx('burst', 0.62);
  }
  wheelLaunch() {
    this.fx('spin', 0.53, 0.76);
    this.fx('burst', 0.36, 1.09);
  }

  tick(progress: number) {
    this.fx('latch', 0.115 + 0.21 * progress ** 3, 1.18 - 0.35 * progress);
  }

  wheelResult(tier: string | undefined, delta: number) {
    this.fx('latch', 0.52, 0.77);
    if (delta <= 0) return;
    if (tier === 'GRAND' || tier === 'MAJOR' || tier === 'SUPER') {
      this.fx('halo', 0.58);
      this.voice(tier === 'GRAND' ? 'grand' : 'major');
    } else this.fx('award', 0.62, tier ? 0.75 : 1);
  }

  suspense(duration: number) {
    this.resolve();
    const c = this.ctx;
    if (!c || !this.effects || this.muted || duration <= 0) return;
    this.tension = route(c, this.effects);
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 188;
    filter.connect(this.tension);
    this.riser = startHeartbeatSuspenseRiser(c, filter, duration, 86);
    ramp(this.backingGain, this.bedLevel(), 0.072);
    if (duration > 0.65) this.fx('rise', 0.25, Math.min(2.7, 3.2 / duration), this.tension);
  }

  resolve(hit?: boolean) {
    if (!this.tension) return;
    this.riser?.stop();
    this.riser = undefined;
    ramp(this.tension, 0);
    this.tension = undefined;
    ramp(this.backingGain, this.bedLevel(), 0.083);
    if (hit) this.fx('burst', 0.32, 1.12);
  }

  private stopVoice() {
    this.voiceRevision++;
    if (this.ctx) this.bank.stopVoice(this.ctx);
  }

  voice(key: Voice) {
    const c = this.ctx;
    if (!c || this.muted) return;
    const id = ++this.voiceRevision;
    const start = c.currentTime;
    void this.bank.ready(c, key).then((buffer) => {
      if (
        !buffer ||
        this.ctx !== c ||
        !this.master ||
        this.muted ||
        this.voiceRevision !== id ||
        c.currentTime - start > 0.52
      )
        return;
      this.bank.playVoice(c, this.master, key, {
        bgmGain: this.music,
        duckRatio: 0.38,
        volume: 0.88,
        cooldownMs: key === 'wheel' ? 8000 : 1600,
      });
    });
  }

  // Cue timings in the three takes line up with ignition at 10%, water at
  // 35%, and the return of treble and brass as the sky opens at 62.5%.
  drop(seconds: number, duration = 4) {
    const c = this.ctx;
    if (!c || !this.effects) return;
    if (seconds < 0) {
      if (!this.flight) return;
      ramp(this.flight, 0, 0.016);
      this.flight = undefined;
      this.stopVoice();
      ramp(this.backingGain, this.bedLevel(), 0.1);
      return;
    }
    if (!this.flight) {
      this.resolve();
      this.stopVoice();
      const bus = (this.flight = route(c, this.effects, 0.72));
      ramp(this.backingGain, this.bedLevel(), 0.041);
      this.called = false;
      const start = c.currentTime - seconds;
      const key = duration < 2.25 ? 'solo' : duration < 3.3 ? 'duo' : 'triple';
      void this.bank.ready(c, key).then((buffer) => {
        if (!buffer || this.ctx !== c || this.flight !== bus) return;
        const offset = c.currentTime - start;
        if (offset >= buffer.duration) return;
        const track = c.createBufferSource();
        track.buffer = buffer;
        track.connect(bus);
        track.start(c.currentTime, offset);
      });
    }
    if (!this.called && duration >= 3.3 && seconds >= duration * 0.6375 && seconds < duration - 0.95) {
      this.called = true;
      this.voice('drop');
    }
  }

  celebrate(award: Award, win: number, bet: number, durationMs?: number) {
    const c = this.ctx;
    if (!c || !this.effects) return;
    const { major, grand, quiet, duration } = prizeCues(award, win, bet);
    this.dismiss();
    if (quiet) {
      if (win > 0) this.fx('award', 0.35);
      return;
    }
    this.fanfare = route(c, this.effects);
    ramp(this.backingGain, this.bedLevel(), 0.06);
    this.fx(grand ? 'corona' : 'halo', major ? 0.71 : 0.46, 1, this.fanfare);
    if (major) {
      this.voice(grand ? 'grand' : 'major');
      this.roll = route(c, this.fanfare);
      this.fx('roll', 0.34, 1, this.roll, 0, Math.max(0, (durationMs ?? duration) / 1000 - 0.89));
    }
  }

  finishCount(major: boolean) {
    if (!this.fanfare) return;
    ramp(this.roll, 0);
    this.roll = undefined;
    this.fx('award', 0.54, 1, this.fanfare);
    if (major) this.fx('burst', 0.53, 1, this.fanfare);
  }

  dismiss() {
    this.stopVoice();
    ramp(this.fanfare, 0);
    this.roll = undefined;
    this.fanfare = undefined;
    ramp(this.backingGain, this.bedLevel(), 0.14);
  }

  destroy() {
    document.removeEventListener('visibilitychange', this.visibility);
    this.unbind?.();
    this.resolve();
    this.drop(-1);
    this.dismiss();
    this.backing?.stop();
    this.backing = undefined;
    this.backingGain = undefined;
    this.bank.dispose();
    if (this.ctx) {
      this.ctx.onstatechange = null;
      void this.ctx.close().catch(() => {});
      this.ctx = undefined;
    }
  }
}
