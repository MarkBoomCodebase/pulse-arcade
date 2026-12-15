import { StudioAudioBank } from '../../core/studioAudio';
import { startHeartbeatSuspenseRiser, type SuspenseRiserHandle } from '../../core/anticipation';
import {
  primeIosAudioSession,
  kickAudioContextSync,
  registerGlobalGestureUnlock,
  isAudioContextRunning,
} from '../aetherland/audio/iosUnlock';

export class VaultAudio {
  private ctx?: AudioContext;
  private bgm?: GainNode;
  private main?: GainNode;
  private enabled = false;
  private cleanup?: () => void;
  private timer?: number;
  private next = 0;
  private step = 0;
  private riser?: SuspenseRiserHandle;
  private bank = new StudioAudioBank({
    lock: '/assets/cosmic-vault/lock.mp3',
    breach: '/assets/cosmic-vault/breach.mp3',
    jackpot: '/assets/cosmic-vault/jackpot.mp3',
    blast: '/assets/cosmic-vault/blast.mp3',
  });
  private unlock = () => {
    const c = this.ctx;
    if (!this.enabled || !c || isAudioContextRunning(c)) return;
    primeIosAudioSession();
    void kickAudioContextSync(c)?.catch(() => {});
    this.next = c.currentTime + 0.035;
  };
  enable(on: boolean) {
    this.enabled = on;
    if (on && !this.ctx && typeof AudioContext !== 'undefined') {
      const c = (this.ctx = new AudioContext());
      this.main = c.createGain();
      this.main.gain.value = 0.69;
      this.bgm = c.createGain();
      this.bgm.gain.value = 0.36;
      this.bgm.connect(this.main).connect(c.destination);
      primeIosAudioSession();
      void kickAudioContextSync(c)?.catch(() => {});
      this.bank.preloadAll(c);
      this.cleanup = registerGlobalGestureUnlock(this.unlock, this.unlock);
      c.onstatechange = () => {
        if (isAudioContextRunning(c)) this.next = c.currentTime + 0.045;
        else if (String(c.state) === 'interrupted') this.unlock();
      };
      this.timer = window.setInterval(() => {
        if (!this.enabled || !isAudioContextRunning(c) || document.hidden) return;
        if (this.next < c.currentTime) this.next = c.currentTime + 0.02;
        while (this.next < c.currentTime + 0.105) {
          const i = this.step++ % 32;
          const bass = [55, 41.2, 49, 36.7][Math.floor(i / 8)];
          if (i % 4 === 0) this.tone(143, 36, 0.23, 0.78, 'sine', this.next, true);
          if (i % 4 === 2) this.tone(bass * 2, bass, 0.19, 0.35, 'triangle', this.next, true);
          const arp = bass * [4, 6, 8, 9, 12, 9, 8, 6][i % 8];
          this.tone(arp, arp, 0.16, i % 2 ? 0.115 : 0.07, 'sine', this.next, true);
          if (i % 4 === 2) this.tone(9500, 6000, 0.039, 0.045, 'triangle', this.next, true);
          this.next += 60 / 126 / 4;
        }
      }, 45);
    }
    const c = this.ctx;
    if (!c || !this.main) return;
    if (!on) {
      this.stop();
      this.bank.stopVoice(c);
    }
    this.main.gain.setTargetAtTime(on ? 0.69 : 0, c.currentTime, 0.01);
    this.unlock();
  }
  private tone(
    a: number,
    b: number,
    d: number,
    v: number,
    shape: OscillatorType = 'sine',
    time?: number,
    music = false,
  ) {
    const c = this.ctx,
      out = music ? this.bgm : this.main;
    if (!c || !out || !this.enabled) return;
    const t = time ?? c.currentTime;
    const o = c.createOscillator(),
      g = c.createGain();
    o.type = shape;
    o.frequency.setValueAtTime(a, t);
    o.frequency.exponentialRampToValueAtTime(b, t + d);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + d + 0.02);
  }
  tick(i = 0) {
    this.tone(550 + i * 80, 220 + i * 45, 0.1, 0.2, 'triangle');
    this.tone(88, 40, 0.12, 0.29);
  }
  launch() {
    this.bank.stopVoice(this.ctx);
    this.tone(110, 1500, 0.44, 0.28, 'triangle');
    this.tone(145, 34, 0.38, 0.57);
  }
  strike(i = 0) {
    this.tone(1820, 130, 0.31, 0.22, 'triangle');
    this.tone(170, 38, 0.37, 0.48);
    [1, 1.25, 1.5, 2].forEach((v, j) =>
      this.tone(
        v * (440 + 22 * i),
        v * (440 + 22 * i),
        0.42,
        0.18,
        'sine',
        (this.ctx?.currentTime ?? 0) + j * 0.046,
      ),
    );
  }
  speak(key: 'lock' | 'breach' | 'jackpot') {
    if (!this.enabled || !this.ctx || !this.main) return;
    this.bank.playVoice(this.ctx, this.main, key, {
      bgmGain: this.bgm,
      duckRatio: 0.36,
      rate: 1.08,
      cooldownMs: 1000,
    });
    if (key !== 'lock') this.bank.playSfx(this.ctx, this.main, 'blast', { volume: 0.64 });
  }
  suspense(ms: number) {
    if (this.enabled)
      this.riser = startHeartbeatSuspenseRiser(this.ctx ?? null, this.main ?? null, ms / 1000);
  }
  stop(hit?: boolean) {
    this.riser?.stop(hit);
    this.riser = undefined;
  }
  close() {
    this.enabled = false;
    this.stop();
    this.cleanup?.();
    clearInterval(this.timer);
    if (this.ctx) {
      this.ctx.onstatechange = null;
      this.bank.stopVoice(this.ctx);
      void this.ctx.close();
    }
    this.bank.dispose();
  }
}
