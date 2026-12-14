import type { WinTier } from '../../aetherland/types';
import { midiToFreq } from '../../aetherland/audio/synthVoices';

export interface DragonSfxContext {
  ctx: AudioContext;
  sfxInput: AudioNode;
  reverbSend: AudioNode;
  noiseBuffer: AudioBuffer;
}

function createPanner(ctx: AudioContext, pan: number): AudioNode {
  if (typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime);
    return p;
  }
  return ctx.createGain();
}

function createRoarDistortionCurve(drive = 3.2): Float32Array<ArrayBuffer> {
  const n = 512;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i += 1) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = Math.tanh((x + 0.16) * drive) - Math.tanh(0.16 * drive);
  }
  return curve;
}

/**
 * Punchy Taiko War-Drum hit + crisp silk banner whoosh on Spin launch.
 */
export function playTaikoSpinStartSfx(sfx: DragonSfxContext): void {
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const now = ctx.currentTime;

  // Deep resonant Taiko drum membrane thump
  const body = ctx.createOscillator();
  const bodyG = ctx.createGain();
  body.type = 'sine';
  body.frequency.setValueAtTime(132, now);
  body.frequency.exponentialRampToValueAtTime(52, now + 0.085);
  body.frequency.exponentialRampToValueAtTime(42, now + 0.24);
  bodyG.gain.setValueAtTime(0.0001, now);
  bodyG.gain.linearRampToValueAtTime(0.5, now + 0.005);
  bodyG.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
  body.connect(bodyG);
  bodyG.connect(sfxInput);
  bodyG.connect(reverbSend);
  body.start(now);
  body.stop(now + 0.3);

  // Warm wooden bachi rim click transient
  const rim = ctx.createOscillator();
  const rimG = ctx.createGain();
  rim.type = 'triangle';
  rim.frequency.setValueAtTime(920, now);
  rim.frequency.exponentialRampToValueAtTime(340, now + 0.022);
  rimG.gain.setValueAtTime(0.24, now);
  rimG.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
  rim.connect(rimG);
  rimG.connect(sfxInput);
  rim.start(now);
  rim.stop(now + 0.035);

  // Silk banner air sweep
  const whoosh = ctx.createBufferSource();
  whoosh.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.setValueAtTime(2.2, now);
  bp.frequency.setValueAtTime(420, now);
  bp.frequency.exponentialRampToValueAtTime(2400, now + 0.17);
  const wg = ctx.createGain();
  wg.gain.setValueAtTime(0.0001, now);
  wg.gain.linearRampToValueAtTime(0.2, now + 0.045);
  wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
  whoosh.connect(bp);
  bp.connect(wg);
  wg.connect(sfxInput);
  whoosh.start(now, Math.random() * 0.9, 0.24);
}

/**
 * Shimmering metallic FM Temple Bass Gong helper (used for Scatters & Win Fanfares).
 */
function triggerTempleGongAt(
  sfx: DragonSfxContext,
  time: number,
  rootMidi: number,
  durationSec = 1.6,
  gainVal = 0.28,
  panVal = 0,
): void {
  const { ctx, sfxInput, reverbSend } = sfx;
  const pan = createPanner(ctx, panVal);
  pan.connect(sfxInput);

  const carrierFreq = midiToFreq(rootMidi);
  // Inharmonic bronze metallic FM ratios (sqrt(2) & 2.756)
  const ratios = [1.414, 2.756];

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(gainVal, time + 0.014);
  env.gain.exponentialRampToValueAtTime(gainVal * 0.55, time + durationSec * 0.35);
  env.gain.exponentialRampToValueAtTime(0.0001, time + durationSec);
  env.connect(pan);

  const wet = ctx.createGain();
  wet.gain.setValueAtTime(0.55, time);
  env.connect(wet);
  wet.connect(reverbSend);

  const carrier = ctx.createOscillator();
  carrier.type = 'sine';
  carrier.frequency.setValueAtTime(carrierFreq, time);
  carrier.connect(env);

  for (const [idx, ratio] of ratios.entries()) {
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(carrierFreq * ratio, time);
    const peakIndex = carrierFreq * (idx === 0 ? 1.8 : 0.95);
    modGain.gain.setValueAtTime(peakIndex, time);
    modGain.gain.exponentialRampToValueAtTime(Math.max(12, peakIndex * 0.14), time + durationSec * 0.6);
    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    mod.start(time);
    mod.stop(time + durationSec + 0.05);
  }

  // Deep gong sub resonance
  const sub = ctx.createOscillator();
  const subG = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(carrierFreq * 0.5, time);
  subG.gain.setValueAtTime(0.0001, time);
  subG.gain.linearRampToValueAtTime(gainVal * 0.9, time + 0.02);
  subG.gain.exponentialRampToValueAtTime(0.0001, time + durationSec * 0.85);
  sub.connect(subG);
  subG.connect(pan);

  carrier.start(time);
  sub.start(time);
  carrier.stop(time + durationSec + 0.05);
  sub.stop(time + durationSec + 0.05);
}

/**
 * Crisp stone-and-gold temple reel stop clack per column (0..4).
 * When `isScatter` is true, rings a shimmering metallic FM Temple Bass Gong rising per Scatter!
 */
export function playDragonReelStopSfx(
  sfx: DragonSfxContext,
  colIndex: number,
  isScatter = false,
): void {
  const col = Math.max(0, Math.min(4, Math.floor(colIndex)));
  const { ctx, sfxInput } = sfx;
  const now = ctx.currentTime;
  const panVal = (col - 2) * 0.22;
  const pan = createPanner(ctx, panVal);
  pan.connect(sfxInput);

  // Weighted carved-stone landing thud
  const thud = ctx.createOscillator();
  const tg = ctx.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(140 + col * 10, now);
  thud.frequency.exponentialRampToValueAtTime(52, now + 0.06);
  tg.gain.setValueAtTime(0.0001, now);
  tg.gain.linearRampToValueAtTime(0.36, now + 0.004);
  tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.088);
  thud.connect(tg);
  tg.connect(pan);
  thud.start(now);
  thud.stop(now + 0.1);

  // Crisp gold-jade stone clack overtone
  const clack = ctx.createOscillator();
  const cg = ctx.createGain();
  clack.type = 'triangle';
  clack.frequency.setValueAtTime(760 + col * 95, now);
  clack.frequency.exponentialRampToValueAtTime(280, now + 0.02);
  cg.gain.setValueAtTime(0.2, now);
  cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);
  clack.connect(cg);
  cg.connect(pan);
  clack.start(now);
  clack.stop(now + 0.032);

  // Rising D-pentatonic FM Temple Bass Gong on Scatter!
  if (isScatter) {
    const gongNotes = [50, 53, 55, 57, 62]; // D3 -> F3 -> G3 -> A3 -> D4
    triggerTempleGongAt(sfx, now, gongNotes[col], 1.35 + col * 0.12, 0.3, panVal);
  }
}

/**
 * Visceral layered low-register resonant Dragon Roar + roaring volumetric fire-breath sweep!
 */
export function playDragonRoarSfx(sfx: DragonSfxContext): void {
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const now = ctx.currentTime;
  const dur = 1.18;

  // Layer 1: Growling distorted low-register dragon vocal cords through sweeping throat formants
  const shaper = ctx.createWaveShaper();
  shaper.curve = createRoarDistortionCurve(3.4);

  const formant1 = ctx.createBiquadFilter();
  formant1.type = 'bandpass';
  formant1.Q.setValueAtTime(2.6, now);
  formant1.frequency.setValueAtTime(320, now);
  formant1.frequency.exponentialRampToValueAtTime(840, now + 0.24);
  formant1.frequency.exponentialRampToValueAtTime(260, now + dur);

  const formant2 = ctx.createBiquadFilter();
  formant2.type = 'bandpass';
  formant2.Q.setValueAtTime(3.0, now);
  formant2.frequency.setValueAtTime(920, now);
  formant2.frequency.exponentialRampToValueAtTime(1640, now + 0.28);
  formant2.frequency.exponentialRampToValueAtTime(580, now + dur);

  // Guttural growl vibrato LFO
  const growlLfo = ctx.createOscillator();
  const growlDepth = ctx.createGain();
  growlLfo.type = 'sine';
  growlLfo.frequency.setValueAtTime(24, now);
  growlDepth.gain.setValueAtTime(18, now);

  const roarEnv = ctx.createGain();
  roarEnv.gain.setValueAtTime(0.0001, now);
  roarEnv.gain.linearRampToValueAtTime(0.28, now + 0.09);
  roarEnv.gain.setValueAtTime(0.24, now + 0.52);
  roarEnv.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  for (const [baseHz, detune] of [
    [94, -16],
    [141, 14],
  ] as const) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.detune.setValueAtTime(detune, now);
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 1.38, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 0.62, now + dur);
    growlDepth.connect(osc.frequency);
    osc.connect(shaper);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }
  growlLfo.connect(growlDepth);
  growlLfo.start(now);
  growlLfo.stop(now + dur + 0.05);

  shaper.connect(formant1);
  shaper.connect(formant2);
  formant1.connect(roarEnv);
  formant2.connect(roarEnv);
  roarEnv.connect(sfxInput);

  const revSend = ctx.createGain();
  revSend.gain.setValueAtTime(0.45, now);
  roarEnv.connect(revSend);
  revSend.connect(reverbSend);

  // Layer 2: Roaring volumetric dragon fire-breath plasma jet sweep
  const fire = ctx.createBufferSource();
  fire.buffer = noiseBuffer;
  fire.loop = true;

  const fireBp = ctx.createBiquadFilter();
  fireBp.type = 'bandpass';
  fireBp.Q.setValueAtTime(1.1, now);
  fireBp.frequency.setValueAtTime(280, now + 0.06);
  fireBp.frequency.exponentialRampToValueAtTime(1850, now + 0.34);
  fireBp.frequency.exponentialRampToValueAtTime(340, now + dur);

  const fireG = ctx.createGain();
  fireG.gain.setValueAtTime(0.0001, now + 0.05);
  fireG.gain.linearRampToValueAtTime(0.32, now + 0.16);
  fireG.gain.setValueAtTime(0.24, now + 0.56);
  fireG.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  fire.connect(fireBp);
  fireBp.connect(fireG);
  fireG.connect(sfxInput);
  fireG.connect(reverbSend);
  fire.start(now + 0.05);
  fire.stop(now + dur + 0.06);
}

/**
 * Thunderous cinematic sub-bass shockwave boom (`95Hz -> 24Hz`) synced to the GLSL Shockwave filter!
 */
export function playShockwaveBoomSfx(sfx: DragonSfxContext): void {
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const now = ctx.currentTime;

  // Deep tectonic sub-bass drop
  const sub = ctx.createOscillator();
  const sg = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(95, now);
  sub.frequency.exponentialRampToValueAtTime(24, now + 0.58);

  sg.gain.setValueAtTime(0.0001, now);
  sg.gain.linearRampToValueAtTime(0.68, now + 0.008);
  sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

  sub.connect(sg);
  sg.connect(sfxInput);
  sub.start(now);
  sub.stop(now + 0.88);

  // Broadband shockwave air displacement burst
  const blast = ctx.createBufferSource();
  blast.buffer = noiseBuffer;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1400, now);
  lp.frequency.exponentialRampToValueAtTime(180, now + 0.45);
  const bg = ctx.createGain();
  bg.gain.setValueAtTime(0.36, now);
  bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
  blast.connect(lp);
  lp.connect(bg);
  bg.connect(sfxInput);
  bg.connect(reverbSend);
  blast.start(now, Math.random() * 0.9, 0.54);
}

/**
 * Ascending D-minor pentatonic jade-chime + golden lightning crackle per cascade step!
 */
export function playDragonCascadeWinSfx(sfx: DragonSfxContext, stepIndex: number): void {
  const step = Math.max(0, Math.min(8, Math.floor(stepIndex)));
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const now = ctx.currentTime;

  // D minor pentatonic ladder (D5, F5, G5, A5, C6, D6, F6, G6, A6)
  const pentatonic = [74, 77, 79, 81, 84, 86, 89, 91, 93];
  const root = pentatonic[step];
  const chord = [root, root + 3, root + 7, root + 12];

  // Golden lightning plasma crackle snap
  const zap = ctx.createOscillator();
  const zapG = ctx.createGain();
  zap.type = 'sawtooth';
  zap.frequency.setValueAtTime(1800 + step * 160, now);
  zap.frequency.exponentialRampToValueAtTime(520, now + 0.06);
  zap.frequency.exponentialRampToValueAtTime(2400 + step * 180, now + 0.13);
  zapG.gain.setValueAtTime(0.0001, now);
  zapG.gain.linearRampToValueAtTime(0.16, now + 0.008);
  zapG.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
  zap.connect(zapG);
  zapG.connect(sfxInput);
  zap.start(now);
  zap.stop(now + 0.17);

  const crack = ctx.createBufferSource();
  crack.buffer = noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(4200, now);
  const crG = ctx.createGain();
  crG.gain.setValueAtTime(0.14, now);
  crG.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
  crack.connect(hp);
  hp.connect(crG);
  crG.connect(sfxInput);
  crack.start(now, Math.random() * 1.1, 0.11);

  // Shimmering pentatonic jade chime + guzheng pluck chord
  for (let i = 0; i < chord.length; i += 1) {
    const t = now + 0.015 + i * 0.035;
    const freq = midiToFreq(chord[i]);
    const main = ctx.createOscillator();
    const bell = ctx.createOscillator();
    const bellG = ctx.createGain();
    const env = ctx.createGain();

    main.type = 'triangle';
    bell.type = 'sine';
    main.frequency.setValueAtTime(freq, t);
    bell.frequency.setValueAtTime(freq * 2, t);
    bellG.gain.setValueAtTime(0.32, t);

    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.19, t + 0.007);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.45 + step * 0.03);

    main.connect(env);
    bell.connect(bellG);
    bellG.connect(env);
    env.connect(sfxInput);
    env.connect(reverbSend);
    main.start(t);
    bell.start(t);
    main.stop(t + 0.55 + step * 0.03);
    bell.stop(t + 0.55 + step * 0.03);
  }
}

/**
 * Accelerating Taiko war-drum battle roll + swirling temple wind swell on Scatter tease!
 */
export function playDragonAnticipationRiserSfx(
  sfx: DragonSfxContext,
  durationSec = 1.65,
): () => void {
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const now = ctx.currentTime;
  const dur = Math.max(0.45, Math.min(3.5, durationSec));
  const stopNodes: AudioScheduledSourceNode[] = [];

  const master = ctx.createGain();
  master.gain.setValueAtTime(1.0, now);
  master.connect(sfxInput);

  // Temple wind & dragon flame tension swell
  const wind = ctx.createBufferSource();
  wind.buffer = noiseBuffer;
  wind.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.setValueAtTime(3.6, now);
  bp.frequency.setValueAtTime(310, now);
  bp.frequency.exponentialRampToValueAtTime(5600, now + dur);
  const wg = ctx.createGain();
  wg.gain.setValueAtTime(0.02, now);
  wg.gain.exponentialRampToValueAtTime(0.28, now + dur * 0.94);
  wg.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.06);
  wind.connect(bp);
  bp.connect(wg);
  wg.connect(master);
  wg.connect(reverbSend);
  wind.start(now);
  wind.stop(now + dur + 0.08);
  stopNodes.push(wind);

  // Accelerating Taiko war-drum battle roll
  let t = 0;
  let step = 0.15;
  while (t < dur - 0.04) {
    const hitTime = now + t;
    const progress = t / dur;
    const taiko = ctx.createOscillator();
    const tg = ctx.createGain();
    taiko.type = 'sine';
    const startHz = 118 + progress * 56;
    taiko.frequency.setValueAtTime(startHz, hitTime);
    taiko.frequency.exponentialRampToValueAtTime(50 + progress * 16, hitTime + 0.055);
    tg.gain.setValueAtTime(0.0001, hitTime);
    tg.gain.linearRampToValueAtTime(0.18 + progress * 0.24, hitTime + 0.004);
    tg.gain.exponentialRampToValueAtTime(0.0001, hitTime + 0.085);
    taiko.connect(tg);
    tg.connect(master);
    taiko.start(hitTime);
    taiko.stop(hitTime + 0.095);
    stopNodes.push(taiko);

    t += step;
    step = Math.max(0.044, step * 0.87);
  }

  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    const ct = ctx.currentTime;
    try {
      master.gain.cancelScheduledValues(ct);
      master.gain.setValueAtTime(master.gain.value, ct);
      master.gain.exponentialRampToValueAtTime(0.0001, ct + 0.045);
      for (const n of stopNodes) {
        try {
          n.stop(ct + 0.05);
        } catch {
          // ignore finished
        }
      }
    } catch {
      // safe cleanup
    }
  };
}

function triggerFireworkBurstAt(
  sfx: DragonSfxContext,
  time: number,
  panVal: number,
  grand: boolean,
): void {
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const pan = createPanner(ctx, panVal);
  pan.connect(sfxInput);

  const boom = ctx.createOscillator();
  const bg = ctx.createGain();
  boom.type = 'sine';
  boom.frequency.setValueAtTime(grand ? 90 : 82, time);
  boom.frequency.exponentialRampToValueAtTime(28, time + (grand ? 0.42 : 0.28));
  bg.gain.setValueAtTime(grand ? 0.46 : 0.3, time);
  bg.gain.exponentialRampToValueAtTime(0.0001, time + (grand ? 0.5 : 0.34));
  boom.connect(bg);
  bg.connect(pan);
  boom.start(time);
  boom.stop(time + 0.52);

  const pops = grand ? 10 : 6;
  for (let i = 0; i < pops; i += 1) {
    const ct = time + 0.06 + i * 0.045 + Math.random() * 0.03;
    const pop = ctx.createBufferSource();
    pop.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(4600 + Math.random() * 4000, ct);
    bp.Q.setValueAtTime(2.0, ct);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.16, ct);
    pg.gain.exponentialRampToValueAtTime(0.0001, ct + 0.03);
    pop.connect(bp);
    bp.connect(pg);
    pg.connect(pan);
    pg.connect(reverbSend);
    pop.start(ct, Math.random() * 1.2, 0.042);
  }
}

function triggerImperialChordStab(
  sfx: DragonSfxContext,
  time: number,
  midiNotes: readonly number[],
  dur: number,
  gainAmount = 0.3,
): void {
  const { ctx, sfxInput, reverbSend } = sfx;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(640, time);
  lp.frequency.exponentialRampToValueAtTime(5200, time + 0.03);
  lp.frequency.exponentialRampToValueAtTime(1400, time + dur);

  const env = ctx.createGain();
  const per = gainAmount / Math.max(1, Math.sqrt(midiNotes.length));
  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(per, time + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.12);
  lp.connect(env);
  env.connect(sfxInput);
  env.connect(reverbSend);

  for (const m of midiNotes) {
    const f = midiToFreq(m);
    for (const d of [-14, 0, 14]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      osc.detune.setValueAtTime(d, time);
      osc.connect(lp);
      osc.start(time);
      osc.stop(time + dur + 0.15);
    }
  }
}

function triggerPentatonicCoinRain(
  sfx: DragonSfxContext,
  startTime: number,
  count: number,
  spacing = 0.06,
): void {
  const { ctx, sfxInput, reverbSend } = sfx;
  const scale = [74, 77, 79, 81, 84, 86, 89, 93]; // D minor pentatonic sparkle
  for (let i = 0; i < count; i += 1) {
    const t = startTime + i * spacing;
    const freq = midiToFreq(scale[i % scale.length]);
    const pan = createPanner(ctx, ((i % 5) - 2) * 0.3);
    pan.connect(sfxInput);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(g);
    g.connect(pan);
    g.connect(reverbSend);
    osc.start(t);
    osc.stop(t + 0.26);
  }
}

/**
 * Escalating Imperial Gong + Dragon Roar + Fireworks + Coin Cascade celebration fanfare!
 */
export function playDragonWinTierFanfareSfx(sfx: DragonSfxContext, tier: WinTier): void {
  if (tier === 'NONE') return;
  const now = sfx.ctx.currentTime;

  if (tier === 'COMBO') {
    triggerPentatonicCoinRain(sfx, now, 4, 0.045);
    return;
  }

  if (tier === 'BIG') {
    // IMPERIAL WIN
    triggerTempleGongAt(sfx, now, 50, 1.8, 0.34, 0);
    triggerImperialChordStab(sfx, now + 0.04, [50, 57, 62, 65, 69], 0.45, 0.32);
    triggerImperialChordStab(sfx, now + 0.34, [50, 57, 62, 67, 74], 0.75, 0.36);
    triggerPentatonicCoinRain(sfx, now + 0.14, 10, 0.06);
    triggerFireworkBurstAt(sfx, now + 0.24, -0.45, false);
    triggerFireworkBurstAt(sfx, now + 0.56, 0.45, true);
    return;
  }

  if (tier === 'MEGA') {
    // CELESTIAL MEGA
    playShockwaveBoomSfx(sfx);
    playDragonRoarSfx(sfx);
    triggerTempleGongAt(sfx, now + 0.08, 50, 2.2, 0.38, 0);
    triggerImperialChordStab(sfx, now + 0.2, [50, 57, 62, 65, 69, 74], 0.65, 0.38);
    triggerImperialChordStab(sfx, now + 0.78, [46, 53, 58, 62, 65, 70], 0.65, 0.38);
    triggerImperialChordStab(sfx, now + 1.32, [48, 55, 60, 62, 67, 72], 0.9, 0.4);
    triggerPentatonicCoinRain(sfx, now + 0.22, 16, 0.065);
    triggerFireworkBurstAt(sfx, now + 0.25, -0.62, true);
    triggerFireworkBurstAt(sfx, now + 0.68, 0.62, true);
    triggerFireworkBurstAt(sfx, now + 1.15, 0.0, true);
    return;
  }

  // EUPHORIA — DRAGON OVERDRIVE Grand Imperial Finale!
  playShockwaveBoomSfx(sfx);
  playDragonRoarSfx(sfx);
  triggerTempleGongAt(sfx, now + 0.05, 50, 2.6, 0.42, 0);

  // Regal D-minor Asian-EDM anthem progression (Dm -> Bb -> C -> Dm!)
  triggerImperialChordStab(sfx, now + 0.16, [50, 57, 62, 65, 69, 74], 0.56, 0.4);
  triggerImperialChordStab(sfx, now + 0.68, [46, 53, 58, 62, 65, 70], 0.56, 0.4);
  triggerImperialChordStab(sfx, now + 1.2, [48, 55, 60, 62, 67, 72], 0.56, 0.42);
  triggerImperialChordStab(sfx, now + 1.72, [50, 57, 62, 65, 69, 74, 81], 1.25, 0.44);
  triggerTempleGongAt(sfx, now + 1.72, 62, 2.2, 0.3, 0);

  triggerFireworkBurstAt(sfx, now + 0.18, -0.7, true);
  triggerFireworkBurstAt(sfx, now + 0.56, 0.68, true);
  triggerFireworkBurstAt(sfx, now + 0.98, -0.35, true);
  triggerFireworkBurstAt(sfx, now + 1.42, 0.4, true);
  triggerFireworkBurstAt(sfx, now + 1.86, 0.0, true);
  triggerFireworkBurstAt(sfx, now + 2.22, -0.5, true);
  triggerPentatonicCoinRain(sfx, now + 0.2, 24, 0.075);
}

export function playDragonCoinTickSfx(sfx: DragonSfxContext, pitchFactor = 1.0): void {
  const { ctx, sfxInput } = sfx;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  const f = Math.min(5200, Math.max(1900, 2700 * pitchFactor));
  osc.frequency.setValueAtTime(f, now);
  osc.frequency.exponentialRampToValueAtTime(f * 1.16, now + 0.017);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.11, now + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);
  osc.connect(g);
  g.connect(sfxInput);
  osc.start(now);
  osc.stop(now + 0.03);
}

export function playDragonUiClickSfx(sfx: DragonSfxContext): void {
  const { ctx, sfxInput } = sfx;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1380, now);
  osc.frequency.exponentialRampToValueAtTime(460, now + 0.014);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.18, now + 0.0015);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.019);
  osc.connect(g);
  g.connect(sfxInput);
  osc.start(now);
  osc.stop(now + 0.024);
}
