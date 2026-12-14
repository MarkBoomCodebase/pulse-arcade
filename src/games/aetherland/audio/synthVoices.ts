/**
 * Procedural Web Audio synthesizer voices for AETHERLAND: MAIN STAGE.
 * All voices are synthesized in real time with zero external samples and zero
 * per-beat AudioBuffer allocations (shared pre-generated stereo noise buffer).
 */

export interface SynthBus {
  ctx: AudioContext;
  /** Main BGM target (routed through sidechain ducking gain). */
  musicInput: AudioNode;
  /** Direct BGM target bypassing sidechain (kick & punchy drums). */
  drumInput: AudioNode;
  /** Ambient mainstage reverb/delay send bus. */
  reverbSend: AudioNode;
  /** Shared 2-second stereo white noise buffer. */
  noiseBuffer: AudioBuffer;
}

/**
 * Create a reusable 2-second stereo white-noise AudioBuffer.
 */
export function createNoiseBuffer(ctx: AudioContext, durationSec = 2.0): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  return buffer;
}

/**
 * Create a warm, clean procedural mainstage stereo reverb impulse response.
 */
export function createMainstageImpulse(
  ctx: AudioContext,
  durationSec = 1.45,
  decay = 2.8,
): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i += 1) {
      const env = Math.pow(1 - i / length, decay);
      const white = Math.random() * 2 - 1;
      // Gentle one-pole lowpass to keep reverb lush and non-harsh
      lp = lp * 0.68 + white * 0.32;
      // Slight pre-delay fade-in over first 12ms
      const preDelay = Math.min(1, i / (ctx.sampleRate * 0.012));
      data[i] = lp * env * preDelay;
    }
  }
  return impulse;
}

/**
 * Convert MIDI note number to frequency in Hz (A4 = 440 Hz).
 */
export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Punchy Big-Room / Progressive House 4-on-the-floor kick drum.
 */
export function triggerKick(
  bus: SynthBus,
  time: number,
  velocity = 1.0,
  isFreeSpins = false,
): void {
  const { ctx, drumInput, noiseBuffer } = bus;

  // Sub body oscillator with tight exponential pitch drop
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';

  const startFreq = isFreeSpins ? 168 : 152;
  const bodyFreq = isFreeSpins ? 50 : 47;
  osc.frequency.setValueAtTime(startFreq, time);
  osc.frequency.exponentialRampToValueAtTime(bodyFreq, time + 0.048);
  osc.frequency.exponentialRampToValueAtTime(34, time + 0.28);

  const peak = 0.85 * velocity;
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(peak, time + 0.004);
  gain.gain.exponentialRampToValueAtTime(peak * 0.55, time + 0.075);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.34);

  osc.connect(gain);
  gain.connect(drumInput);

  osc.start(time);
  osc.stop(time + 0.36);

  // Subtle punchy mid-click transient so kick cuts through mobile speakers
  const clickOsc = ctx.createOscillator();
  const clickGain = ctx.createGain();
  clickOsc.type = 'triangle';
  clickOsc.frequency.setValueAtTime(isFreeSpins ? 920 : 780, time);
  clickOsc.frequency.exponentialRampToValueAtTime(110, time + 0.018);

  clickGain.gain.setValueAtTime(0.24 * velocity, time);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.022);

  clickOsc.connect(clickGain);
  clickGain.connect(drumInput);

  clickOsc.start(time);
  clickOsc.stop(time + 0.028);

  // Micro air transient burst
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.setValueAtTime(2400, time);
  hp.Q.setValueAtTime(1.4, time);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.09 * velocity, time);
  nGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.014);

  noise.connect(hp);
  hp.connect(nGain);
  nGain.connect(drumInput);
  noise.start(time, Math.random() * 1.2, 0.02);
}

/**
 * Crisp layered festival clap + tight snare snap on beats 2 & 4.
 */
export function triggerClapSnare(
  bus: SynthBus,
  time: number,
  velocity = 0.85,
  bright = false,
): void {
  const { ctx, drumInput, reverbSend, noiseBuffer } = bus;

  // Multi-tap staggered clap transients (3 micro-bursts + tail)
  const tapOffsets = [0, 0.009, 0.018];
  for (let i = 0; i < tapOffsets.length; i += 1) {
    const t = time + tapOffsets[i];
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(bright ? 1900 + i * 240 : 1450 + i * 180, t);
    bp.Q.setValueAtTime(1.1, t);

    const g = ctx.createGain();
    const isLast = i === tapOffsets.length - 1;
    const dur = isLast ? 0.19 : 0.032;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime((isLast ? 0.34 : 0.22) * velocity, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(drumInput);
    if (isLast) {
      const sendGain = ctx.createGain();
      sendGain.gain.setValueAtTime(0.24, t);
      g.connect(sendGain);
      sendGain.connect(reverbSend);
    }

    src.start(t, Math.random() * 1.3, dur + 0.02);
  }

  // Tight tonal snare body
  const body = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(215, time);
  body.frequency.exponentialRampToValueAtTime(128, time + 0.055);
  bodyGain.gain.setValueAtTime(0.22 * velocity, time);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.08);

  body.connect(bodyGain);
  bodyGain.connect(drumInput);
  body.start(time);
  body.stop(time + 0.09);
}

/**
 * Crisp offbeat metallic hi-hat (closed or open).
 */
export function triggerHiHat(
  bus: SynthBus,
  time: number,
  open = false,
  velocity = 0.55,
): void {
  const { ctx, drumInput, noiseBuffer } = bus;

  const dur = open ? 0.19 : 0.048;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(open ? 7200 : 8800, time);

  const bp = ctx.createBiquadFilter();
  bp.type = 'peaking';
  bp.frequency.setValueAtTime(10800, time);
  bp.gain.setValueAtTime(4.5, time);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime((open ? 0.2 : 0.14) * velocity, time + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  src.connect(hp);
  hp.connect(bp);
  bp.connect(g);
  g.connect(drumInput);

  src.start(time, Math.random() * 1.4, dur + 0.02);
}

/**
 * Bright stadium crash cymbal on bar-0 downbeats in Free Spins or phrase resets.
 */
export function triggerCrash(bus: SynthBus, time: number, velocity = 0.42): void {
  const { ctx, musicInput, reverbSend, noiseBuffer } = bus;

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(5200, time);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(0.22 * velocity, time + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 1.15);

  src.connect(hp);
  hp.connect(g);
  g.connect(musicInput);
  g.connect(reverbSend);

  src.start(time, Math.random() * 0.5, 1.2);
}

/**
 * Lush detuned Tomorrowland-style supersaw chord stab routed into sidechain bus.
 */
export function triggerSupersawChord(
  bus: SynthBus,
  time: number,
  midiNotes: readonly number[],
  durationSec: number,
  velocity = 0.52,
  brightness = 1.0,
): void {
  const { ctx, musicInput, reverbSend } = bus;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  const baseCutoff = 520 * brightness;
  const peakCutoff = Math.min(8200, 3200 * brightness);
  filter.frequency.setValueAtTime(baseCutoff, time);
  filter.frequency.exponentialRampToValueAtTime(peakCutoff, time + 0.022);
  filter.frequency.exponentialRampToValueAtTime(
    Math.max(420, baseCutoff * 1.4),
    time + durationSec,
  );
  filter.Q.setValueAtTime(1.3, time);

  const env = ctx.createGain();
  const perVoiceGain = (0.14 * velocity) / Math.max(1, Math.sqrt(midiNotes.length));
  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(perVoiceGain, time + 0.012);
  env.gain.setValueAtTime(perVoiceGain * 0.82, time + Math.max(0.03, durationSec * 0.65));
  env.gain.exponentialRampToValueAtTime(0.0001, time + durationSec + 0.06);

  filter.connect(env);
  env.connect(musicInput);

  const wet = ctx.createGain();
  wet.gain.setValueAtTime(0.32, time);
  env.connect(wet);
  wet.connect(reverbSend);

  const detuneCents = [-13, 0, 13];
  const stopAt = time + durationSec + 0.08;

  for (let n = 0; n < midiNotes.length; n += 1) {
    const freq = midiToFreq(midiNotes[n]);
    for (let d = 0; d < detuneCents.length; d += 1) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime(detuneCents[d], time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(stopAt);
    }
  }
}

/**
 * Warm pumping sub-bass + harmonic mid-bass layer (audible on mobile & club speakers).
 */
export function triggerSubBass(
  bus: SynthBus,
  time: number,
  midiNote: number,
  durationSec: number,
  velocity = 0.72,
): void {
  const { ctx, musicInput } = bus;
  const freq = midiToFreq(midiNote);
  const stopAt = time + durationSec + 0.04;

  // Clean sine sub foundation
  const sub = ctx.createOscillator();
  const subGain = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(freq, time);

  subGain.gain.setValueAtTime(0.0001, time);
  subGain.gain.linearRampToValueAtTime(0.32 * velocity, time + 0.01);
  subGain.gain.exponentialRampToValueAtTime(0.0001, time + durationSec + 0.02);

  sub.connect(subGain);
  subGain.connect(musicInput);
  sub.start(time);
  sub.stop(stopAt);

  // Filtered sawtooth octave upper harmonic for warmth & mobile clarity
  const upper = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const upGain = ctx.createGain();

  upper.type = 'sawtooth';
  upper.frequency.setValueAtTime(freq * 2, time);
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(520, time);
  lp.frequency.exponentialRampToValueAtTime(190, time + durationSec);
  lp.Q.setValueAtTime(2.0, time);

  upGain.gain.setValueAtTime(0.0001, time);
  upGain.gain.linearRampToValueAtTime(0.14 * velocity, time + 0.008);
  upGain.gain.exponentialRampToValueAtTime(0.0001, time + durationSec);

  upper.connect(lp);
  lp.connect(upGain);
  upGain.connect(musicInput);
  upper.start(time);
  upper.stop(stopAt);
}

/**
 * Driving 16th-note festival pluck / acid arpeggio voice (accented in Free Spins).
 */
export function triggerAcidArpPluck(
  bus: SynthBus,
  time: number,
  midiNote: number,
  durationSec: number,
  cutoffHz: number,
  velocity = 0.55,
  resonance = 4.2,
): void {
  const { ctx, musicInput, reverbSend } = bus;
  const freq = midiToFreq(midiNote);
  const stopAt = time + durationSec + 0.05;

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  osc1.type = 'sawtooth';
  osc2.type = 'square';
  osc1.frequency.setValueAtTime(freq, time);
  osc2.frequency.setValueAtTime(freq, time);
  osc2.detune.setValueAtTime(8, time);

  const mix2 = ctx.createGain();
  mix2.gain.setValueAtTime(0.38, time);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.setValueAtTime(resonance, time);
  filter.frequency.setValueAtTime(Math.min(9500, cutoffHz * 2.1), time);
  filter.frequency.exponentialRampToValueAtTime(
    Math.max(260, cutoffHz * 0.42),
    time + Math.max(0.06, durationSec),
  );

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(0.15 * velocity, time + 0.005);
  env.gain.exponentialRampToValueAtTime(0.0001, time + durationSec + 0.03);

  osc1.connect(filter);
  osc2.connect(mix2);
  mix2.connect(filter);
  filter.connect(env);
  env.connect(musicInput);

  const send = ctx.createGain();
  send.gain.setValueAtTime(0.28, time);
  env.connect(send);
  send.connect(reverbSend);

  osc1.start(time);
  osc2.start(time);
  osc1.stop(stopAt);
  osc2.stop(stopAt);
}

/**
 * Trigger the EDM sidechain pumping envelope on the shared BGM bus on each kick.
 */
export function triggerSidechainDuck(
  sidechainGain: GainNode,
  time: number,
  beatDurationSec: number,
  depth = 0.3,
): void {
  const param = sidechainGain.gain;
  param.cancelScheduledValues(time);
  param.setValueAtTime(1.0, time);
  param.linearRampToValueAtTime(depth, time + 0.012);
  param.exponentialRampToValueAtTime(1.0, time + beatDurationSec * 0.72);
}
