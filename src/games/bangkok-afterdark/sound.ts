import {
  startHeartbeatSuspenseRiser,
  type SuspenseRiserHandle,
} from '../../core/anticipation';
import { StudioAudioBank } from '../../core/studioAudio';
import {
  kickAudioContextSync,
  needsAudioContextResume,
  primeIosAudioSession,
  registerGlobalGestureUnlock,
} from '../aetherland/audio/iosUnlock';

let ctx: AudioContext | undefined;
let master: GainNode;
let enabled = false;
let activeTease: SuspenseRiserHandle | null = null;
let detachIosUnlock: (() => void) | null = null;
const studioBank = new StudioAudioBank({
  voNightRide: '/assets/bangkok-afterdark/vo-nightride.mp3',
  voTukTuk: '/assets/bangkok-afterdark/vo-tuktuk.mp3',
  voMegaWin: '/assets/bangkok-afterdark/vo-megawin.mp3',
  sfxCelebrate: '/assets/bangkok-afterdark/sfx-bangkok-celebrate.mp3',
});
const clips = ['spin', 'stop', 'win', 'crowd', 'coins', 'laugh'] as const;
type Cue = (typeof clips)[number];
const buffers = new Map<Cue, AudioBuffer>();
const notesPlaying = new Set<OscillatorNode>();
const live = new Map<AudioBufferSourceNode, GainNode>();
async function preload(context: AudioContext) {
  await Promise.allSettled(
    clips.map(async (key) => {
      const response = await fetch('./' + key + '.mp3');
      if (response.ok) buffers.set(key, await context.decodeAudioData(await response.arrayBuffer()));
    }),
  );
}
function sample(key: Cue, volume: number, rate = 1, delay = 0, cut = 10, hz = 16000) {
  const b = buffers.get(key);
  if (!enabled || !ctx || !b) return;
  const src = ctx.createBufferSource(),
    env = ctx.createGain(),
    filter = ctx.createBiquadFilter();
  src.buffer = b;
  src.playbackRate.value = rate;
  filter.type = 'lowpass';
  filter.frequency.value = hz;
  const start = ctx.currentTime + delay,
    len = Math.min(cut, b.duration / rate);
  env.gain.setValueAtTime(volume, start);
  env.gain.setValueAtTime(volume, start + len * 0.7);
  env.gain.linearRampToValueAtTime(0, start + len);
  src.connect(filter).connect(env).connect(master);
  live.set(src, env);
  src.onended = () => {
    live.delete(src);
    src.disconnect();
    env.disconnect();
    filter.disconnect();
  };
  src.start(start);
  src.stop(start + len);
}
export function silence() {
  activeTease?.stop();
  activeTease = null;
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const [src, env] of live) {
    env.gain.cancelScheduledValues(now);
    env.gain.setTargetAtTime(0.0001, now, 0.015);
    src.stop(now + 0.06);
  }
  live.clear();
  for (const voice of notesPlaying) voice.stop();
  notesPlaying.clear();
}
export function toggleSound() {
  if (ctx && enabled) {
    enabled = false;
    silence();
    studioBank.stopVoice(ctx);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
    return false;
  }
  primeIosAudioSession();
  if (!ctx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0.58;
    const limiter = ctx.createDynamicsCompressor();
    master.connect(limiter).connect(ctx.destination);
    void preload(ctx);
    studioBank.preloadAll(ctx);
    detachIosUnlock = registerGlobalGestureUnlock(
      () => {
        if (enabled && ctx && needsAudioContextResume(ctx)) {
          primeIosAudioSession();
          void kickAudioContextSync(ctx);
        }
      },
      () => {
        if (enabled && ctx && needsAudioContextResume(ctx)) {
          void kickAudioContextSync(ctx);
        }
      },
    );
  }
  enabled = true;
  master.gain.setTargetAtTime(0.65, ctx.currentTime, 0.02);
  void kickAudioContextSync(ctx);
  note(660, 910, 0.18, 0, 0.1);
  return true;
}

export function voiceNightRide() {
  if (!enabled || !ctx) return;
  studioBank.playSfx(ctx, master, 'sfxCelebrate', { volume: 0.78, cooldownMs: 900 });
  studioBank.playVoice(ctx, master, 'voNightRide', { volume: 1.15, cooldownMs: 1800 });
}

export function voiceTukTuk() {
  if (!enabled || !ctx) return;
  studioBank.playSfx(ctx, master, 'sfxCelebrate', {
    volume: 0.65,
    rate: 1.08,
    cooldownMs: 900,
    maxDurationSec: 1.8,
  });
  studioBank.playVoice(ctx, master, 'voTukTuk', { volume: 1.12, cooldownMs: 1600 });
}

export function voiceMegaWin() {
  if (!enabled || !ctx) return;
  studioBank.playSfx(ctx, master, 'sfxCelebrate', { volume: 0.85, cooldownMs: 1000 });
  studioBank.playVoice(ctx, master, 'voMegaWin', { volume: 1.15, cooldownMs: 1800 });
}
function note(
  from: number,
  to: number,
  len: number,
  delay: number,
  vol: number,
  type: OscillatorType = 'sine',
) {
  if (!enabled || !ctx) return;
  const t = ctx.currentTime + delay,
    o = ctx.createOscillator(),
    env = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(env).connect(master);
  notesPlaying.add(o);
  o.onended = () => { notesPlaying.delete(o); o.disconnect(); env.disconnect(); };
  o.start(t);
  o.stop(t + len);
}
export function tease(durationSec = 1.15) {
  if (!enabled || !ctx) return;
  activeTease?.stop();
  activeTease = startHeartbeatSuspenseRiser(ctx, master, durationSec, 195);
}

export function endTease(hit?: boolean) {
  activeTease?.stop(hit);
  activeTease = null;
}

export function beat(turbo = false) {
  silence();
  sample('spin', 0.35, turbo ? 1.22 : 0.9, 0, turbo ? 0.72 : 1.38, 2900);
  note(190, 36, 0.37, 0, 0.84);
  note(60, 450, 0.7, 0, 0.12, 'triangle');
  for (let j = 0; j < 5; j++) {
    note(j % 2 ? 110 : 82, 46, 0.19, j * 0.125, 0.3, 'triangle');
    note(5100, 650, 0.044, j * 0.125 + 0.07, 0.044, 'square');
  }
}
export function hit(i: number) {
  if (i < 5) sample('stop', 0.34, 0.81 + i * 0.078, 0, 0.31, 8000);
  else sample('coins', 0.29, 1.13, 0, 0.75);
  note(700 + i * 135, 122, 0.09, 0, 0.17, 'triangle');
  note(128, 48, 0.22, 0, 0.4);
}
export function fanfare(tier: number, turbo = false) {
  const length = (1.25 + tier * 0.525) / (turbo ? 2 : 1);
  sample('win', 0.58, 0.95 + 0.04 * tier, 0, length);
  sample('coins', 0.46, 1.03, 0.1, length * 0.72);
  if (tier === 3) sample('crowd', 0.51, 1, 0.15, length * 0.9);
  else if (tier === 2) sample('crowd', 0.25, 1.15, 0.4, length * 0.65);
  note(178, 35, 0.66, 0, 0.93);
  const notes = [330, 392, 494, 660, 784, 988, 1320, 1568, 1976, 2637, 1976, 2637];
  for (let j = 0; j < 3 + tier * 3; j++) {
    const n = notes[j];
    note(n, n * 1.006, 0.4, j * 0.09, 0.18, 'triangle');
    note(n * 2, n * 2, 0.25, j * 0.09, 0.06);
    if (j % 3 === 0) note(n / 5, n / 6, 0.59, j * 0.09, 0.33, 'triangle');
  }
}
export function release() {
  silence();
  studioBank.dispose();
  detachIosUnlock?.();
  detachIosUnlock = null;
  void ctx?.close();
}

export function combo(index: number) {
  const f = [330, 440, 554, 660][index];
  note(95 + 12 * index, 38, .29, 0, .66);
  [1, 1.5, 2].forEach((r,i) => note(f*r, f*r*1.008, .25, i*.055, .18, 'triangle'));
  sample('coins', .27, 1 + index * .12, .06, .45);
}
export function pickup(full: boolean) {
  note(660, 990, .14, 0, .12);
  note(1320, 1480, .2, .09, .09);
  if (full) {
    sample('spin', .35, 1.3, 0, .62);
    note(1760, 1980, .3, .18, .12, 'triangle');
  }
}

export function strike(level: number, heavy: boolean) {
  if (!enabled || !ctx) return;
  const power = heavy ? 1 : .68;
  note(155 + 10 * level, 37, .16 + .035 * level, 0, .88 * power);
  note(78, 32, .25 + level * .05, .025, .49 * power, 'triangle');
  sample('stop', .16 + .035 * level, 1.48 - level * .15, 0, .16, 5000);
  const t = ctx.currentTime;
  const length = .11 + .04 * level;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * length), ctx.sampleRate);
  const wave = buffer.getChannelData(0);
  for (let i = 0; i < wave.length; i++) wave[i] = (Math.random() * 2 - 1) * (1 - i / wave.length) ** 5;
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(6200,t);
  filter.frequency.exponentialRampToValueAtTime(175,t + length * .6);
  gain.gain.value = .7 * power;
  src.buffer = buffer;
  src.connect(filter).connect(gain).connect(master);
  live.set(src,gain);
  src.onended = () => {live.delete(src);src.disconnect();filter.disconnect();gain.disconnect();};
  src.start(t);
}
