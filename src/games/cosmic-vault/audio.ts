import { StudioAudioBank } from '../../core/studioAudio';
import type { SuspenseRiserHandle } from '../../core/anticipation';
import {
  kickAudioContextSync,
  needsAudioContextResume,
  primeIosAudioSession,
  registerGlobalGestureUnlock,
} from '../aetherland/audio/iosUnlock';

const root = '/assets/cosmic-vault/score/';
const files = {
  rotor: root + 'rotor.mp3',
  treasure: root + 'treasure.mp3',
  power: root + 'power.mp3',
  spin: root + 'spin.mp3',
  brake: root + 'brake.mp3',
  bolt: root + 'bolt.mp3',
  seal: root + 'seal.mp3',
  pulse: root + 'pulse.mp3',
  miss: root + 'miss.mp3',
  hit: root + 'hit.mp3',
  laser: root + 'laser.mp3',
  scan: root + 'scan.mp3',
  lock: root + 'lock.mp3',
  multiplier: root + 'multiplier.mp3',
  breach: root + 'breach.mp3',
  win: root + 'win.mp3',
  mega: root + 'mega.mp3',
  grand: root + 'grand.mp3',
  orbit: root + 'orbit.mp3',
  escape: root + 'escape.mp3',
  voiceLock: '/assets/cosmic-vault/lock.mp3',
  voiceBreach: '/assets/cosmic-vault/breach.mp3',
  voiceGrand: '/assets/cosmic-vault/jackpot.mp3',
};
type Cue = keyof typeof files;
type Track = 'orbit' | 'escape';
type Sound = Exclude<Cue, Track | 'voiceLock' | 'voiceBreach' | 'voiceGrand'>;
type Voice = 'voiceLock' | 'voiceBreach' | 'voiceGrand';
type Layer = { source: AudioBufferSourceNode; level: GainNode };

// Two independently scored, seam-edited loops. Crossfade below the voice ducking bus.
export class VaultAudio extends StudioAudioBank<Cue> {
  private context?: AudioContext;
  private master?: GainNode;
  private music?: GainNode;
  private fx?: GainNode;
  private spinBus?: GainNode;
  private scoreFilter?: BiquadFilterNode;
  private scanStep = 0;
  private tension?: SuspenseRiserHandle;
  private layer?: Layer;
  private wanted: Track = 'orbit';
  private playing?: Track;
  private revision = 0;
  private speech = 0;
  private enabled = false;
  private disposed = false;
  private detach?: () => void;

  constructor() {
    super(files);
  }
  private unlock = () => {
    const c = this.context;
    if (!this.enabled || !c || document.hidden || !needsAudioContextResume(c)) return;
    primeIosAudioSession();
    void kickAudioContextSync(c)?.catch(() => {});
  };
  private visibility = () => {
    if (!this.context || !this.master || !this.enabled) return;
    if (document.hidden) {
      this.cancel();
      this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.012);
    } else {
      this.unlock();
      this.master.gain.setTargetAtTime(0.68, this.context.currentTime, 0.05);
    }
  };
  enable(on: boolean) {
    if (this.disposed) return;
    this.enabled = on;
    if (on && !this.context && typeof AudioContext !== 'undefined') {
      primeIosAudioSession();
      const c = (this.context = new AudioContext());
      void kickAudioContextSync(c)?.catch(() => {});
      const compressor = c.createDynamicsCompressor();
      compressor.threshold.value = -9;
      compressor.knee.value = 8;
      compressor.ratio.value = 5;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.18;
      const master = (this.master = c.createGain());
      master.gain.value = 0;
      master.connect(compressor).connect(c.destination);
      this.music = c.createGain();
      this.music.gain.value = 0.42;
      this.scoreFilter = c.createBiquadFilter();
      this.scoreFilter.type = 'lowpass';
      this.scoreFilter.frequency.value = 20000;
      this.scoreFilter.Q.value = -3;
      this.music.connect(this.scoreFilter).connect(master);
      this.fx = c.createGain();
      this.fx.connect(master);
      this.detach = registerGlobalGestureUnlock(this.unlock, this.unlock);
      document.addEventListener('visibilitychange', this.visibility);
      c.onstatechange = () => {
        if (String(c.state) === 'interrupted') this.unlock();
      };
      this.preloadAll(c);
    }
    if (!this.master || !this.context) return;
    if (!on) {
      this.cancel();
      this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.012);
      return;
    }
    this.visibility();
    this.track(this.wanted);
    this.sfx('power', 0.62);
  }
  private track(name: Track) {
    this.wanted = name;
    const c = this.context,
      music = this.music;
    const request = ++this.revision;
    if (!c || !music || this.playing === name || !this.enabled) return;
    void this.loadClip(c, name).then((buffer) => {
      if (!buffer || this.disposed || !this.enabled || request !== this.revision) return;
      const t = c.currentTime;
      const source = c.createBufferSource(),
        level = c.createGain();
      source.buffer = buffer;
      source.loop = true;
      level.gain.setValueAtTime(0, t);
      level.gain.linearRampToValueAtTime(1, t + 0.42);
      source.connect(level).connect(music);
      source.onended = () => {
        source.disconnect();
        level.disconnect();
      };
      source.start(t);
      if (this.layer) {
        const old = this.layer;
        old.level.gain.cancelScheduledValues(t);
        old.level.gain.setTargetAtTime(0.0001, t, 0.145);
        old.source.stop(t + 0.7);
      }
      this.layer = { source, level };
      this.playing = name;
    });
  }
  // Retire the entire previous routing path, including decodes still in flight.
  private fade(node?: GainNode) {
    if (!node || !this.context) return;
    node.gain.setTargetAtTime(0, this.context.currentTime, 0.012);
    window.setTimeout(() => node.disconnect(), 90);
  }
  private sfx(key: Sound, volume: number, rate = 1, cut?: number, bus = this.fx, delay = 0) {
    const c = this.context;
    if (!this.enabled || !c || !bus || document.hidden || this.disposed) return;
    this.playSfx(c, bus, key, {
      volume,
      rate,
      delaySec: delay,
      maxDurationSec: cut,
      cooldownMs: key === 'pulse' ? 0 : 42,
    });
  }
  private announce(key: Voice) {
    const c = this.context,
      target = this.fx;
    if (!c || !target || !this.enabled || document.hidden) return;
    const id = ++this.speech;
    void this.loadClip(c, key).then((buffer) => {
      if (buffer && id === this.speech && this.enabled && !this.disposed && !document.hidden)
        this.playVoice(c, target, key, {
          bgmGain: this.music,
          duckRatio: 0.36,
          volume: 0.82,
          cooldownMs: 850,
        });
    });
  }
  cancel() {
    this.speech++;
    this.stop();
    this.stopVoice(this.context);
    this.fade(this.fx);
    this.fx = undefined;
    if (this.context && this.master && !this.disposed) {
      this.fx = this.context.createGain();
      this.fx.connect(this.master);
    }
  }
  launch(turbo: boolean) {
    this.cancel();
    this.scanStep = 0;
    this.track('orbit');
    if (!this.enabled || !this.context || !this.fx) return;
    this.spinBus = this.context.createGain();
    this.spinBus.connect(this.fx);
    this.sfx('rotor', 0.63, turbo ? 1.26 : 1, turbo ? 0.5 : 1.1, this.spinBus);
    this.sfx('spin', 0.73, turbo ? 1.16 : 1, turbo ? 0.54 : 1.22, this.spinBus);
  }
  tick(i: number) {
    if (i === 5) {
      this.fade(this.spinBus);
      this.spinBus = undefined;
    }
    this.sfx(
      i === 5 ? 'seal' : i % 2 ? 'brake' : 'bolt',
      i === 5 ? 0.73 : 0.87,
      0.96 + i * 0.019,
      i === 5 ? 0.62 : 0.255,
    );
  }
  suspense(ms: number) {
    const c = this.context;
    if (!this.enabled || !c || !this.fx) return;
    this.stop();
    const bus = c.createGain();
    bus.connect(this.fx);
    const t = c.currentTime,
      len = ms / 1000;
    this.scoreFilter?.frequency.setTargetAtTime(580, t, 0.06);
    bus.gain.setValueAtTime(0.67, t);
    bus.gain.linearRampToValueAtTime(1, t + len);
    // The recorded double beat accelerates against the final reel, on the audio clock.
    const beats = ms < 600 ? [0, 0.57] : [0, 0.42, 0.76];
    beats.forEach((phase, i) =>
      this.sfx('pulse', 1.04, (ms < 600 ? 1.32 : 1) + i * 0.09, undefined, bus, len * phase),
    );
    this.sfx('rotor', 0.28, 0.82, len, bus, len * 0.28);
    this.tension = {
      stop: (hit) => {
        this.scoreFilter?.frequency.setTargetAtTime(20000, c.currentTime, 0.045);
        bus.gain.cancelScheduledValues(c.currentTime);
        this.fade(bus);
        if (hit !== undefined) this.sfx(hit ? 'hit' : 'miss', hit ? 0.61 : 0.28);
      },
    };
  }
  stop(hit?: boolean) {
    this.tension?.stop(hit);
    this.tension = undefined;
    this.fade(this.spinBus);
    this.spinBus = undefined;
  }
  lines(count: number) {
    this.sfx('laser', 0.46);
    this.sfx('win', 0.5, 1, count > 1 ? 1.35 : 0.84, this.fx, 0.09);
  }
  scan(turbo: boolean) {
    const rate = [0.89, 1, 0.95, 1.05][this.scanStep++ % 4];
    this.sfx('scan', turbo ? 0.19 : 0.31, rate, turbo ? 0.21 : 0.5);
  }
  latch(boost: number) {
    this.sfx('lock', 0.47, this.scanStep % 2 ? 0.86 : 0.97, 0.4);
    if (boost > 1) this.sfx('multiplier', 0.34, 1, 1.12, this.fx, 0.06);
  }
  speak(key: 'lock' | 'breach' | 'jackpot') {
    if (key === 'breach') {
      this.track('escape');
      this.sfx('breach', 0.61);
    }
    this.announce(key === 'breach' ? 'voiceBreach' : key === 'lock' ? 'voiceLock' : 'voiceGrand');
  }
  celebrate(grand: boolean) {
    this.sfx(grand ? 'grand' : 'mega', grand ? 0.69 : 0.76);
    if (grand) this.sfx('treasure', 0.39, 0.93, undefined, this.fx, 0.32);
  }
  finish() {
    this.stop();
    this.track('orbit');
  }
  close() {
    this.disposed = true;
    this.enabled = false;
    this.detach?.();
    document.removeEventListener('visibilitychange', this.visibility);
    this.cancel();
    this.dispose();
    this.layer?.source.stop();
    this.layer = undefined;
    if (this.context) {
      this.context.onstatechange = null;
      void this.context.close();
    }
  }
}
