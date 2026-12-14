import type { WinTier } from '../types';
import { midiToFreq } from './synthVoices';

export type FireworkBurstSize = 'small' | 'large' | 'grand';

export type AudioOverrideSlot =
  | 'bgm_base'
  | 'bgm_freespins'
  | 'spin_start'
  | 'reel_stop'
  | 'scatter_land'
  | 'anticipation_riser'
  | 'cascade_win'
  | 'encore_laser'
  | 'win_big'
  | 'win_mega'
  | 'win_euphoria'
  | 'coin_tick'
  | 'ui_click'
  | 'free_spins_trigger'
  | 'firework_launch'
  | 'firework_burst'
  | 'pyro_flame'
  | 'energy_orb';

export interface SfxContext {
  ctx: AudioContext;
  sfxInput: AudioNode;
  reverbSend: AudioNode;
  noiseBuffer: AudioBuffer;
  getOverrideBuffer: (slot: AudioOverrideSlot) => AudioBuffer | undefined;
}

/** Play an overridden AudioBuffer if registered for a slot. Returns true if handled. */
function tryPlayOverride(
  sfx: SfxContext,
  slot: AudioOverrideSlot,
  playbackRate = 1.0,
  gainValue = 0.9,
): AudioBufferSourceNode | null {
  const buf = sfx.getOverrideBuffer(slot);
  if (!buf) return null;
  const src = sfx.ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.setValueAtTime(playbackRate, sfx.ctx.currentTime);
  const g = sfx.ctx.createGain();
  g.gain.setValueAtTime(gainValue, sfx.ctx.currentTime);
  src.connect(g);
  g.connect(sfx.sfxInput);
  src.start();
  return src;
}

/**
 * Helper to create a safe StereoPannerNode (graceful fallback if unavailable).
 */
function createPanner(ctx: AudioContext, pan: number): AudioNode {
  if (typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime);
    return p;
  }
  return ctx.createGain();
}

/**
 * Crisp mechanical-synth launch whoosh + tactile click on Spin press.
 */
export function playSpinStartSfx(sfx: SfxContext): void {
  if (tryPlayOverride(sfx, 'spin_start')) return;
  const { ctx, sfxInput, noiseBuffer } = sfx;
  const now = ctx.currentTime;

  // Tactile mechanical latch click
  const click = ctx.createOscillator();
  const clickGain = ctx.createGain();
  click.type = 'triangle';
  click.frequency.setValueAtTime(1180, now);
  click.frequency.exponentialRampToValueAtTime(220, now + 0.025);
  clickGain.gain.setValueAtTime(0.32, now);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
  click.connect(clickGain);
  clickGain.connect(sfxInput);
  click.start(now);
  click.stop(now + 0.036);

  // Rising filtered air whoosh
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.setValueAtTime(2.6, now);
  bp.frequency.setValueAtTime(320, now);
  bp.frequency.exponentialRampToValueAtTime(2600, now + 0.16);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.0001, now);
  nGain.gain.linearRampToValueAtTime(0.24, now + 0.045);
  nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);

  noise.connect(bp);
  bp.connect(nGain);
  nGain.connect(sfxInput);
  noise.start(now, Math.random() * 0.8, 0.24);

  // Subtle upward synth blip
  const blip = ctx.createOscillator();
  const blipGain = ctx.createGain();
  blip.type = 'sine';
  blip.frequency.setValueAtTime(330, now + 0.01);
  blip.frequency.exponentialRampToValueAtTime(660, now + 0.11);
  blipGain.gain.setValueAtTime(0.14, now + 0.01);
  blipGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
  blip.connect(blipGain);
  blipGain.connect(sfxInput);
  blip.start(now + 0.01);
  blip.stop(now + 0.14);
}

/**
 * Punchy tactile reel stop thud per column (0..4).
 * When `isScatter` is true, rings a resonant rising harmonic festival chord scaled by `colIndex`.
 */
export function playReelStopSfx(
  sfx: SfxContext,
  colIndex: number,
  isScatter = false,
): void {
  const clampedCol = Math.max(0, Math.min(4, Math.floor(colIndex)));
  const panPos = (clampedCol - 2) * 0.22;

  if (isScatter) {
    if (tryPlayOverride(sfx, 'scatter_land', 1 + clampedCol * 0.08)) return;
  } else if (tryPlayOverride(sfx, 'reel_stop', 1 + clampedCol * 0.03)) {
    return;
  }

  const { ctx, sfxInput, reverbSend } = sfx;
  const now = ctx.currentTime;
  const pan = createPanner(ctx, panPos);
  pan.connect(sfxInput);

  // Punchy weighted mechanical thud
  const thud = ctx.createOscillator();
  const thudGain = ctx.createGain();
  thud.type = 'sine';
  const basePitch = 132 + clampedCol * 11;
  thud.frequency.setValueAtTime(basePitch, now);
  thud.frequency.exponentialRampToValueAtTime(48 + clampedCol * 3, now + 0.068);

  thudGain.gain.setValueAtTime(0.0001, now);
  thudGain.gain.linearRampToValueAtTime(0.42, now + 0.004);
  thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

  thud.connect(thudGain);
  thudGain.connect(pan);
  thud.start(now);
  thud.stop(now + 0.11);

  // Crisp snap transient
  const snap = ctx.createOscillator();
  const snapGain = ctx.createGain();
  snap.type = 'triangle';
  snap.frequency.setValueAtTime(640 + clampedCol * 75, now);
  snap.frequency.exponentialRampToValueAtTime(160, now + 0.02);
  snapGain.gain.setValueAtTime(0.18, now);
  snapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);
  snap.connect(snapGain);
  snapGain.connect(pan);
  snap.start(now);
  snap.stop(now + 0.03);

  // Resonant rising harmonic chord if a Golden Mainstage Vinyl Scatter landed!
  if (isScatter) {
    // Ascending uplifting A-major / Lydian chord ladder across columns 0..4
    const scatterChords: readonly (readonly number[])[] = [
      [69, 73, 76], // A4, C#5, E5
      [71, 76, 80], // B4, E5, G#5
      [73, 76, 81], // C#5, E5, A5
      [76, 81, 85], // E5, A5, C#6
      [81, 85, 88], // A5, C#6, E6
    ];
    const chord = scatterChords[clampedCol];

    for (let i = 0; i < chord.length; i += 1) {
      const freq = midiToFreq(chord[i]);
      const t = now + i * 0.024;

      const bell = ctx.createOscillator();
      const shimmer = ctx.createOscillator();
      const g = ctx.createGain();

      bell.type = 'triangle';
      shimmer.type = 'sine';
      bell.frequency.setValueAtTime(freq, t);
      shimmer.frequency.setValueAtTime(freq * 2, t);

      const shimmerGain = ctx.createGain();
      shimmerGain.gain.setValueAtTime(0.28, t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);

      bell.connect(g);
      shimmer.connect(shimmerGain);
      shimmerGain.connect(g);
      g.connect(pan);

      const rev = ctx.createGain();
      rev.gain.setValueAtTime(0.42, t);
      g.connect(rev);
      rev.connect(reverbSend);

      bell.start(t);
      shimmer.start(t);
      bell.stop(t + 0.66);
      shimmer.stop(t + 0.66);
    }
  }
}

/**
 * Dramatic rising white-noise sweep + accelerating synth snare roll when 2 Scatters land
 * and remaining reels are teasing! Returns a cancel/stop function to cut cleanly on stop.
 */
export function playAnticipationRiserSfx(
  sfx: SfxContext,
  durationSec = 1.65,
): () => void {
  const override = tryPlayOverride(sfx, 'anticipation_riser');
  if (override) {
    return () => {
      try {
        override.stop();
      } catch {
        // already stopped
      }
    };
  }

  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const now = ctx.currentTime;
  const dur = Math.max(0.45, Math.min(3.5, durationSec));
  const stopNodes: AudioScheduledSourceNode[] = [];

  const master = ctx.createGain();
  master.gain.setValueAtTime(1.0, now);
  master.connect(sfxInput);

  // 1. Resonant rising white-noise sweep
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.setValueAtTime(4.2, now);
  bp.frequency.setValueAtTime(340, now);
  bp.frequency.exponentialRampToValueAtTime(6800, now + dur);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.02, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.32, now + dur * 0.92);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.06);

  noise.connect(bp);
  bp.connect(noiseGain);
  noiseGain.connect(master);
  noise.start(now);
  noise.stop(now + dur + 0.08);
  stopNodes.push(noise);

  // 2. Climbing dual-detuned synth pitch riser
  for (const detune of [-10, 10]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.detune.setValueAtTime(detune, now);
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + dur);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(750, now);
    lp.frequency.exponentialRampToValueAtTime(4600, now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.015, now);
    g.gain.exponentialRampToValueAtTime(0.14, now + dur * 0.95);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.05);

    osc.connect(lp);
    lp.connect(g);
    g.connect(master);
    g.connect(reverbSend);
    osc.start(now);
    osc.stop(now + dur + 0.07);
    stopNodes.push(osc);
  }

  // 3. Accelerating synth snare roll (progressively tighter hits!)
  let t = 0;
  let step = 0.14;
  while (t < dur - 0.04) {
    const hitTime = now + t;
    const progress = t / dur;
    const hitSrc = ctx.createBufferSource();
    hitSrc.buffer = noiseBuffer;

    const hitFilter = ctx.createBiquadFilter();
    hitFilter.type = 'bandpass';
    hitFilter.frequency.setValueAtTime(1400 + progress * 2400, hitTime);
    hitFilter.Q.setValueAtTime(1.8, hitTime);

    const hitGain = ctx.createGain();
    hitGain.gain.setValueAtTime(0.0001, hitTime);
    hitGain.gain.linearRampToValueAtTime(0.12 + progress * 0.18, hitTime + 0.003);
    hitGain.gain.exponentialRampToValueAtTime(0.0001, hitTime + 0.055);

    hitSrc.connect(hitFilter);
    hitFilter.connect(hitGain);
    hitGain.connect(master);
    hitSrc.start(hitTime, Math.random() * 1.2, 0.065);
    stopNodes.push(hitSrc);

    t += step;
    step = Math.max(0.042, step * 0.87);
  }

  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    const cancelTime = ctx.currentTime;
    try {
      master.gain.cancelScheduledValues(cancelTime);
      master.gain.setValueAtTime(master.gain.value, cancelTime);
      master.gain.exponentialRampToValueAtTime(0.0001, cancelTime + 0.045);
      for (const node of stopNodes) {
        try {
          node.stop(cancelTime + 0.05);
        } catch {
          // ignore already finished nodes
        }
      }
    } catch {
      // safe cleanup
    }
  };
}

/**
 * Shimmering crystal chord chime climbing an uplifting A-major pentatonic/harmonic scale
 * on every consecutive Cascading Tumble (x1 -> x2 -> x3 -> x5 -> x10+) + electric Energy Beam zap!
 */
export function playCascadeWinSfx(sfx: SfxContext, cascadeStepIndex: number): void {
  const step = Math.max(0, Math.min(8, Math.floor(cascadeStepIndex)));
  if (tryPlayOverride(sfx, 'cascade_win', Math.pow(2, (step * 2) / 12))) return;

  const { ctx, sfxInput, reverbSend } = sfx;
  const now = ctx.currentTime;

  // Ascending A-major pentatonic + bright 9th harmonic ladder
  const scaleOffsets = [0, 2, 4, 7, 9, 12, 14, 16, 19];
  const rootMidi = 69 + scaleOffsets[step]; // starts at A4 and climbs brightly
  const chordIntervals = step >= 3 ? [0, 4, 7, 12, 16] : [0, 4, 7, 12];

  // 1. Electric Energy Beam laser zap accent
  const zapOsc = ctx.createOscillator();
  const zapMod = ctx.createOscillator();
  const zapModGain = ctx.createGain();
  const zapGain = ctx.createGain();

  zapOsc.type = 'sawtooth';
  zapOsc.frequency.setValueAtTime(1650 + step * 180, now);
  zapOsc.frequency.exponentialRampToValueAtTime(420, now + 0.065);
  zapOsc.frequency.exponentialRampToValueAtTime(2100 + step * 220, now + 0.14);

  zapMod.type = 'sine';
  zapMod.frequency.setValueAtTime(95, now);
  zapModGain.gain.setValueAtTime(340, now);
  zapMod.connect(zapModGain);
  zapModGain.connect(zapOsc.frequency);

  const zapBp = ctx.createBiquadFilter();
  zapBp.type = 'bandpass';
  zapBp.frequency.setValueAtTime(1900, now);
  zapBp.Q.setValueAtTime(2.0, now);

  zapGain.gain.setValueAtTime(0.0001, now);
  zapGain.gain.linearRampToValueAtTime(0.18, now + 0.008);
  zapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

  zapOsc.connect(zapBp);
  zapBp.connect(zapGain);
  zapGain.connect(sfxInput);
  zapOsc.start(now);
  zapMod.start(now);
  zapOsc.stop(now + 0.19);
  zapMod.stop(now + 0.19);

  // 2. Shimmering crystal chord arpeggio chime
  for (let i = 0; i < chordIntervals.length; i += 1) {
    const t = now + 0.02 + i * 0.036;
    const freq = midiToFreq(rootMidi + chordIntervals[i]);

    const main = ctx.createOscillator();
    const sparkle = ctx.createOscillator();
    const sparkleGain = ctx.createGain();
    const env = ctx.createGain();

    main.type = 'triangle';
    sparkle.type = 'sine';
    main.frequency.setValueAtTime(freq, t);
    sparkle.frequency.setValueAtTime(freq * 2, t);
    sparkleGain.gain.setValueAtTime(0.35, t);

    const level = 0.2 / Math.sqrt(chordIntervals.length) + step * 0.008;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(Math.min(0.24, level), t + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.44 + step * 0.035);

    main.connect(env);
    sparkle.connect(sparkleGain);
    sparkleGain.connect(env);
    env.connect(sfxInput);

    const rev = ctx.createGain();
    rev.gain.setValueAtTime(0.38, t);
    env.connect(rev);
    rev.connect(reverbSend);

    main.start(t);
    sparkle.start(t);
    main.stop(t + 0.55 + step * 0.04);
    sparkle.stop(t + 0.55 + step * 0.04);
  }
}

/**
 * Futuristic Encore Laser Strike: high-voltage charge-up -> wide stereo zap burst + sub impact!
 */
export function playEncoreLaserStrikeSfx(sfx: SfxContext): void {
  if (tryPlayOverride(sfx, 'encore_laser')) return;
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const now = ctx.currentTime;

  // Phase 1: Futuristic turbine/capacitor charge-up (0.00s -> 0.34s)
  const chargeOsc = ctx.createOscillator();
  const chargeGain = ctx.createGain();
  chargeOsc.type = 'sawtooth';
  chargeOsc.frequency.setValueAtTime(210, now);
  chargeOsc.frequency.exponentialRampToValueAtTime(1920, now + 0.33);

  const chargeLp = ctx.createBiquadFilter();
  chargeLp.type = 'lowpass';
  chargeLp.Q.setValueAtTime(6.0, now);
  chargeLp.frequency.setValueAtTime(600, now);
  chargeLp.frequency.exponentialRampToValueAtTime(5800, now + 0.33);

  chargeGain.gain.setValueAtTime(0.0001, now);
  chargeGain.gain.linearRampToValueAtTime(0.22, now + 0.28);
  chargeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

  chargeOsc.connect(chargeLp);
  chargeLp.connect(chargeGain);
  chargeGain.connect(sfxInput);
  chargeOsc.start(now);
  chargeOsc.stop(now + 0.36);

  // Phase 2: Wide stereo twin laser zap strike at t = +0.32s
  const strikeTime = now + 0.32;
  const pans = [-0.82, 0.82];
  const detunes = [-18, 18];

  for (let i = 0; i < 2; i += 1) {
    const pan = createPanner(ctx, pans[i]);
    pan.connect(sfxInput);

    const laser = ctx.createOscillator();
    laser.type = 'sawtooth';
    laser.detune.setValueAtTime(detunes[i], strikeTime);
    laser.frequency.setValueAtTime(3400, strikeTime);
    laser.frequency.exponentialRampToValueAtTime(190, strikeTime + 0.26);

    const fm = ctx.createOscillator();
    const fmGain = ctx.createGain();
    fm.type = 'square';
    fm.frequency.setValueAtTime(140 + i * 27, strikeTime);
    fmGain.gain.setValueAtTime(620, strikeTime);
    fmGain.gain.exponentialRampToValueAtTime(20, strikeTime + 0.26);
    fm.connect(fmGain);
    fmGain.connect(laser.frequency);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, strikeTime);
    g.gain.linearRampToValueAtTime(0.28, strikeTime + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, strikeTime + 0.36);

    laser.connect(g);
    g.connect(pan);
    g.connect(reverbSend);

    laser.start(strikeTime);
    fm.start(strikeTime);
    laser.stop(strikeTime + 0.38);
    fm.stop(strikeTime + 0.38);
  }

  // Sub-bass beam impact punch
  const sub = ctx.createOscillator();
  const subGain = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(140, strikeTime);
  sub.frequency.exponentialRampToValueAtTime(38, strikeTime + 0.28);
  subGain.gain.setValueAtTime(0.48, strikeTime);
  subGain.gain.exponentialRampToValueAtTime(0.0001, strikeTime + 0.38);
  sub.connect(subGain);
  subGain.connect(sfxInput);
  sub.start(strikeTime);
  sub.stop(strikeTime + 0.4);

  // Electric plasma crackle burst
  const burst = ctx.createBufferSource();
  burst.buffer = noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(3200, strikeTime);
  const bGain = ctx.createGain();
  bGain.gain.setValueAtTime(0.26, strikeTime);
  bGain.gain.exponentialRampToValueAtTime(0.0001, strikeTime + 0.22);
  burst.connect(hp);
  hp.connect(bGain);
  bGain.connect(sfxInput);
  bGain.connect(reverbSend);
  burst.start(strikeTime, Math.random() * 1.1, 0.24);
}

/**
 * Internal helper: brassy supersaw festival stab chord.
 */
function triggerFestivalStab(
  sfx: SfxContext,
  time: number,
  midiNotes: readonly number[],
  durationSec: number,
  gainAmount = 0.28,
): void {
  const { ctx, sfxInput, reverbSend } = sfx;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(680, time);
  filter.frequency.exponentialRampToValueAtTime(6200, time + 0.03);
  filter.frequency.exponentialRampToValueAtTime(1800, time + durationSec);
  filter.Q.setValueAtTime(1.5, time);

  const env = ctx.createGain();
  const perNote = gainAmount / Math.max(1, Math.sqrt(midiNotes.length));
  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(perNote, time + 0.014);
  env.gain.setValueAtTime(perNote * 0.85, time + durationSec * 0.65);
  env.gain.exponentialRampToValueAtTime(0.0001, time + durationSec + 0.12);

  filter.connect(env);
  env.connect(sfxInput);

  const wet = ctx.createGain();
  wet.gain.setValueAtTime(0.45, time);
  env.connect(wet);
  wet.connect(reverbSend);

  const detunes = [-15, 0, 15];
  for (const midi of midiNotes) {
    const freq = midiToFreq(midi);
    for (const detune of detunes) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime(detune, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + durationSec + 0.16);
    }
  }
}

/**
 * Internal helper: iconic festival EDM synth airhorn burst.
 */
function triggerFestivalAirhorn(sfx: SfxContext, time: number, dur = 0.52): void {
  const { ctx, sfxInput, reverbSend } = sfx;
  // Classic festival airhorn interval cluster (bright stacked harmonic chord with slight pitch dive-up)
  const baseNotes = [69, 73, 76, 81]; // A major power voicing
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(0.18, time + 0.025);
  env.gain.setValueAtTime(0.17, time + dur * 0.72);
  env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1650, time);
  bp.Q.setValueAtTime(1.1, time);

  bp.connect(env);
  env.connect(sfxInput);
  env.connect(reverbSend);

  for (const midi of baseNotes) {
    const f = midiToFreq(midi);
    for (const d of [-22, 0, 22]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.detune.setValueAtTime(d, time);
      osc.frequency.setValueAtTime(f * 0.94, time);
      osc.frequency.exponentialRampToValueAtTime(f, time + 0.055);
      osc.connect(bp);
      osc.start(time);
      osc.stop(time + dur + 0.04);
    }
  }
}

/**
 * Internal helper: sparkling coin cascade chimes.
 */
function triggerCoinCascade(
  sfx: SfxContext,
  startTime: number,
  count: number,
  spacingSec = 0.055,
): void {
  const { ctx, sfxInput, reverbSend } = sfx;
  const bellNotes = [81, 85, 88, 93, 97, 100]; // A5 -> E7 sparkling metallic tones

  for (let i = 0; i < count; i += 1) {
    const t = startTime + i * spacingSec;
    const freq = midiToFreq(bellNotes[i % bellNotes.length]) * (1 + (Math.random() - 0.5) * 0.012);
    const pan = createPanner(ctx, ((i % 5) - 2) * 0.3);
    pan.connect(sfxInput);

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    overtone.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    overtone.frequency.setValueAtTime(freq * 2.756, t); // metallic coin ring ratio

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.24, t);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

    osc.connect(g);
    overtone.connect(overGain);
    overGain.connect(g);
    g.connect(pan);
    g.connect(reverbSend);

    osc.start(t);
    overtone.start(t);
    osc.stop(t + 0.26);
    overtone.stop(t + 0.26);
  }
}

/**
 * Internal helper: firework aerial detonation boom + broadband thump + sparkling stereo glitter crackle.
 */
function triggerFireworkBurstAt(
  sfx: SfxContext,
  time: number,
  size: FireworkBurstSize,
  panValue: number,
): void {
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const pan = createPanner(ctx, panValue);
  pan.connect(sfxInput);

  const scale = size === 'grand' ? 1.25 : size === 'large' ? 1.0 : 0.72;
  const crackleCount = size === 'grand' ? 14 : size === 'large' ? 9 : 5;

  // 1. Deep punchy sub-bass shell detonation boom (85Hz -> 28Hz)
  const boom = ctx.createOscillator();
  const boomGain = ctx.createGain();
  boom.type = 'sine';
  boom.frequency.setValueAtTime(size === 'grand' ? 92 : 85, time);
  boom.frequency.exponentialRampToValueAtTime(28, time + 0.34 * scale);

  boomGain.gain.setValueAtTime(0.0001, time);
  boomGain.gain.linearRampToValueAtTime(Math.min(0.62, 0.38 * scale), time + 0.006);
  boomGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.44 * scale);

  boom.connect(boomGain);
  boomGain.connect(pan);
  boom.start(time);
  boom.stop(time + 0.48 * scale);

  // 2. Warm broadband aerial pressure thump echoed through mainstage reverb
  const thump = ctx.createBufferSource();
  thump.buffer = noiseBuffer;
  const lp = ctx.createBiquadFilter();
  lp.type = 'bandpass';
  lp.frequency.setValueAtTime(size === 'grand' ? 980 : 1250, time);
  lp.frequency.exponentialRampToValueAtTime(240, time + 0.36 * scale);
  lp.Q.setValueAtTime(0.75, time);

  const tGain = ctx.createGain();
  tGain.gain.setValueAtTime(0.0001, time);
  tGain.gain.linearRampToValueAtTime(Math.min(0.42, 0.28 * scale), time + 0.008);
  tGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.42 * scale);

  thump.connect(lp);
  lp.connect(tGain);
  tGain.connect(pan);

  const revSend = ctx.createGain();
  revSend.gain.setValueAtTime(0.55, time);
  tGain.connect(revSend);
  revSend.connect(reverbSend);
  thump.start(time, Math.random() * 0.9, 0.46 * scale);

  // 3. Sparkling high-frequency crackling glitter sizzle pops
  for (let i = 0; i < crackleCount; i += 1) {
    const ct =
      time +
      0.06 +
      (i / crackleCount) * (size === 'grand' ? 0.56 : 0.38) +
      Math.random() * 0.045;
    const popPan = createPanner(ctx, Math.max(-0.9, Math.min(0.9, panValue + (Math.random() - 0.5) * 0.65)));
    popPan.connect(sfxInput);

    const pop = ctx.createBufferSource();
    pop.buffer = noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(4600 + Math.random() * 4400, ct);
    hp.Q.setValueAtTime(2.1, ct);

    const pg = ctx.createGain();
    const peak = (0.14 + Math.random() * 0.1) * Math.min(1.15, scale);
    pg.gain.setValueAtTime(0.0001, ct);
    pg.gain.linearRampToValueAtTime(peak, ct + 0.002);
    pg.gain.exponentialRampToValueAtTime(0.0001, ct + 0.024 + Math.random() * 0.022);

    pop.connect(hp);
    hp.connect(pg);
    pg.connect(popPan);
    if (i % 3 === 0) {
      pg.connect(reverbSend);
    }
    pop.start(ct, Math.random() * 1.4, 0.055);
  }
}

/**
 * Rising filtered noise whistle sweep + propellant lift for launching firework rockets.
 */
export function playFireworkLaunchSfx(sfx: SfxContext): void {
  if (tryPlayOverride(sfx, 'firework_launch')) return;
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const now = ctx.currentTime;
  const dur = 0.48;

  const pan = createPanner(ctx, (Math.random() - 0.5) * 0.8);
  pan.connect(sfxInput);

  // Propellant air whoosh
  const whoosh = ctx.createBufferSource();
  whoosh.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.setValueAtTime(5.5, now);
  bp.frequency.setValueAtTime(750, now);
  bp.frequency.exponentialRampToValueAtTime(4200, now + dur);

  const wg = ctx.createGain();
  wg.gain.setValueAtTime(0.0001, now);
  wg.gain.linearRampToValueAtTime(0.14, now + 0.05);
  wg.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  whoosh.connect(bp);
  bp.connect(wg);
  wg.connect(pan);
  whoosh.start(now, Math.random() * 1.1, dur + 0.03);

  // Subtle whistling rocket harmonic tail
  const whistle = ctx.createOscillator();
  const whGain = ctx.createGain();
  whistle.type = 'sine';
  const startHz = 980 + Math.random() * 260;
  whistle.frequency.setValueAtTime(startHz, now);
  whistle.frequency.exponentialRampToValueAtTime(startHz * 2.4, now + dur);

  whGain.gain.setValueAtTime(0.0001, now);
  whGain.gain.linearRampToValueAtTime(0.045, now + 0.06);
  whGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  whistle.connect(whGain);
  whGain.connect(pan);
  whGain.connect(reverbSend);
  whistle.start(now);
  whistle.stop(now + dur + 0.02);
}

/**
 * Layered realistic firework detonation (`small`, `large`, `grand`):
 * deep sub-bass boom + broadband detonation thump + sparkling stereo glitter crackle.
 */
export function playFireworkBurstSfx(
  sfx: SfxContext,
  size: FireworkBurstSize = 'large',
): void {
  if (tryPlayOverride(sfx, 'firework_burst', size === 'small' ? 1.15 : size === 'grand' ? 0.88 : 1.0)) {
    return;
  }
  const panVal = (Math.random() - 0.5) * 0.9;
  triggerFireworkBurstAt(sfx, sfx.ctx.currentTime, size, panVal);
}

/**
 * Roaring festival stage pyro / cold-spark flame cannon whoosh.
 */
export function playPyroFlameJetSfx(sfx: SfxContext): void {
  if (tryPlayOverride(sfx, 'pyro_flame')) return;
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const now = ctx.currentTime;
  const dur = 0.62;

  // Low-mid roaring gas-jet turbulence
  const jet = ctx.createBufferSource();
  jet.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.setValueAtTime(1.3, now);
  bp.frequency.setValueAtTime(260, now);
  bp.frequency.exponentialRampToValueAtTime(1080, now + 0.14);
  bp.frequency.exponentialRampToValueAtTime(310, now + dur);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.32, now + 0.035);
  g.gain.setValueAtTime(0.24, now + 0.24);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  jet.connect(bp);
  bp.connect(g);
  g.connect(sfxInput);
  g.connect(reverbSend);
  jet.start(now, Math.random() * 0.9, dur + 0.04);

  // Ignition bass puff
  const ign = ctx.createOscillator();
  const ignG = ctx.createGain();
  ign.type = 'triangle';
  ign.frequency.setValueAtTime(110, now);
  ign.frequency.exponentialRampToValueAtTime(42, now + 0.16);
  ignG.gain.setValueAtTime(0.28, now);
  ignG.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
  ign.connect(ignG);
  ignG.connect(sfxInput);
  ign.start(now);
  ign.stop(now + 0.22);
}

/**
 * Rising crystalline harmonic sparkle chime as shattered win orbs charge the Hype Meter.
 */
export function playEnergyOrbChargeSfx(sfx: SfxContext): void {
  if (tryPlayOverride(sfx, 'energy_orb')) return;
  const { ctx, sfxInput, reverbSend } = sfx;
  const now = ctx.currentTime;

  // Quick ascending luminous triad sweep into a crystalline arrival ping
  const notes = [76, 81, 85, 88, 93]; // E5 -> A5 -> C#6 -> E6 -> A6
  for (let i = 0; i < notes.length; i += 1) {
    const t = now + i * 0.042;
    const freq = midiToFreq(notes[i]);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.03, t + 0.14);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(i === notes.length - 1 ? 0.18 : 0.11, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);

    osc.connect(g);
    g.connect(sfxInput);
    g.connect(reverbSend);
    osc.start(t);
    osc.stop(t + 0.28);
  }
}

/**
 * 4-tier festival celebration fanfare suite (`COMBO`, `BIG`, `MEGA`, `EUPHORIA`).
 */
export function playWinTierFanfareSfx(sfx: SfxContext, tier: WinTier): void {
  if (tier === 'NONE') return;
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const now = ctx.currentTime;

  if (tier === 'COMBO') {
    triggerCoinCascade(sfx, now, 3, 0.045);
    return;
  }

  if (tier === 'BIG') {
    if (tryPlayOverride(sfx, 'win_big')) return;

    // Punchy brass/supersaw festival double-stab + sub kick + sparkling coin cascade
    triggerFestivalStab(sfx, now, [57, 64, 69, 73, 76], 0.36, 0.32);
    triggerFestivalStab(sfx, now + 0.24, [61, 69, 73, 76, 81], 0.72, 0.36);

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.3);
    subGain.gain.setValueAtTime(0.48, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    sub.connect(subGain);
    subGain.connect(sfxInput);
    sub.start(now);
    sub.stop(now + 0.45);

    triggerCoinCascade(sfx, now + 0.14, 9, 0.062);
    triggerFireworkBurstAt(sfx, now + 0.22, 'small', -0.45);
    triggerFireworkBurstAt(sfx, now + 0.48, 'large', 0.45);
    return;
  }

  if (tier === 'MEGA') {
    if (tryPlayOverride(sfx, 'win_mega')) return;

    // 1. Dramatic 0.9s EDM riser sweep + rapid build snare
    const dropAt = now + 0.88;
    const riser = ctx.createBufferSource();
    riser.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(3.2, now);
    bp.frequency.setValueAtTime(380, now);
    bp.frequency.exponentialRampToValueAtTime(6400, dropAt);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.02, now);
    rg.gain.exponentialRampToValueAtTime(0.32, dropAt);
    rg.gain.exponentialRampToValueAtTime(0.0001, dropAt + 0.06);
    riser.connect(bp);
    bp.connect(rg);
    rg.connect(sfxInput);
    riser.start(now, 0, 0.96);

    // Rising pitch lead into the drop
    const lead = ctx.createOscillator();
    const lg = ctx.createGain();
    lead.type = 'sawtooth';
    lead.frequency.setValueAtTime(220, now);
    lead.frequency.exponentialRampToValueAtTime(880, dropAt);
    lg.gain.setValueAtTime(0.02, now);
    lg.gain.exponentialRampToValueAtTime(0.16, dropAt);
    lg.gain.exponentialRampToValueAtTime(0.0001, dropAt + 0.04);
    lead.connect(lg);
    lg.connect(sfxInput);
    lead.start(now);
    lead.stop(dropAt + 0.05);

    // 2. Massive Sub-Bass Drop + Festival Airhorn + Anthem Chord at dropAt
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, dropAt);
    sub.frequency.exponentialRampToValueAtTime(36, dropAt + 0.55);
    sg.gain.setValueAtTime(0.62, dropAt);
    sg.gain.exponentialRampToValueAtTime(0.0001, dropAt + 0.85);
    sub.connect(sg);
    sg.connect(sfxInput);
    sub.start(dropAt);
    sub.stop(dropAt + 0.9);

    triggerFestivalAirhorn(sfx, dropAt, 0.42);
    triggerFestivalAirhorn(sfx, dropAt + 0.46, 0.26);
    triggerFestivalStab(sfx, dropAt, [57, 64, 69, 73, 76, 81], 1.15, 0.38);

    // 3. Shimmering rapid arpeggio fanfare + coin cascade
    const arpMidi = [69, 73, 76, 81, 85, 88, 93, 88, 93];
    for (let i = 0; i < arpMidi.length; i += 1) {
      const t = dropAt + 0.08 + i * 0.075;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(arpMidi[i]), t);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.18, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      osc.connect(env);
      env.connect(sfxInput);
      env.connect(reverbSend);
      osc.start(t);
      osc.stop(t + 0.4);
    }

    triggerCoinCascade(sfx, dropAt + 0.12, 14, 0.068);
    triggerFireworkBurstAt(sfx, dropAt + 0.16, 'large', -0.62);
    triggerFireworkBurstAt(sfx, dropAt + 0.52, 'large', 0.62);
    triggerFireworkBurstAt(sfx, dropAt + 0.96, 'grand', 0.0);
    return;
  }

  // EUPHORIA JACKPOT — Full mainstage euphoric anthem drop + crowd roar + fireworks + gold chimes!
  if (tryPlayOverride(sfx, 'win_euphoria')) return;

  const dropAt = now + 0.72;

  // Quick exhilarating pre-drop riser
  const riser = ctx.createBufferSource();
  riser.buffer = noiseBuffer;
  const rbp = ctx.createBiquadFilter();
  rbp.type = 'bandpass';
  rbp.Q.setValueAtTime(2.8, now);
  rbp.frequency.setValueAtTime(420, now);
  rbp.frequency.exponentialRampToValueAtTime(7500, dropAt);
  const rg = ctx.createGain();
  rg.gain.setValueAtTime(0.03, now);
  rg.gain.exponentialRampToValueAtTime(0.35, dropAt);
  rg.gain.exponentialRampToValueAtTime(0.0001, dropAt + 0.08);
  riser.connect(rbp);
  rbp.connect(rg);
  rg.connect(sfxInput);
  riser.start(now, 0, 0.85);

  // Massive euphoric sub drop
  const sub = ctx.createOscillator();
  const sg = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(138, dropAt);
  sub.frequency.exponentialRampToValueAtTime(34, dropAt + 0.65);
  sg.gain.setValueAtTime(0.68, dropAt);
  sg.gain.exponentialRampToValueAtTime(0.0001, dropAt + 1.1);
  sub.connect(sg);
  sg.connect(sfxInput);
  sub.start(dropAt);
  sub.stop(dropAt + 1.15);

  // Stadium euphoric chord progression (F#m -> D -> A -> E -> A!)
  triggerFestivalStab(sfx, dropAt, [54, 61, 66, 69, 73, 76], 0.55, 0.38);
  triggerFestivalStab(sfx, dropAt + 0.52, [50, 62, 66, 69, 74, 78], 0.55, 0.38);
  triggerFestivalStab(sfx, dropAt + 1.04, [57, 64, 69, 73, 76, 81], 0.55, 0.42);
  triggerFestivalStab(sfx, dropAt + 1.56, [52, 64, 68, 71, 76, 80], 0.48, 0.4);
  triggerFestivalStab(sfx, dropAt + 2.02, [57, 64, 69, 73, 76, 81, 85], 1.25, 0.44);

  // Airhorn salute on the drop
  triggerFestivalAirhorn(sfx, dropAt + 0.02, 0.36);
  triggerFestivalAirhorn(sfx, dropAt + 0.42, 0.24);
  triggerFestivalAirhorn(sfx, dropAt + 2.04, 0.55);

  // Synthesized mainstage crowd-roar bandpass formant swell (stereo cheering bed)
  for (const [panVal, freqHz] of [
    [-0.65, 920],
    [0.65, 1380],
  ] as const) {
    const crowd = ctx.createBufferSource();
    crowd.buffer = noiseBuffer;
    crowd.loop = true;

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(freqHz, dropAt);
    formant.frequency.linearRampToValueAtTime(freqHz * 1.35, dropAt + 1.2);
    formant.frequency.linearRampToValueAtTime(freqHz * 0.9, dropAt + 3.2);
    formant.Q.setValueAtTime(1.6, dropAt);

    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, dropAt);
    cg.gain.linearRampToValueAtTime(0.18, dropAt + 0.38);
    cg.gain.setValueAtTime(0.16, dropAt + 2.1);
    cg.gain.exponentialRampToValueAtTime(0.0001, dropAt + 3.35);

    const pan = createPanner(ctx, panVal);
    crowd.connect(formant);
    formant.connect(cg);
    cg.connect(pan);
    pan.connect(sfxInput);
    cg.connect(reverbSend);
    crowd.start(dropAt);
    crowd.stop(dropAt + 3.4);
  }

  // Staggered stereo fireworks grand finale barrage
  triggerFireworkBurstAt(sfx, dropAt + 0.1, 'grand', -0.72);
  triggerFireworkBurstAt(sfx, dropAt + 0.46, 'large', 0.68);
  triggerFireworkBurstAt(sfx, dropAt + 0.92, 'large', -0.35);
  triggerFireworkBurstAt(sfx, dropAt + 1.38, 'grand', 0.4);
  triggerFireworkBurstAt(sfx, dropAt + 1.86, 'large', -0.55);
  triggerFireworkBurstAt(sfx, dropAt + 2.15, 'grand', 0.0);

  // Cascading gold coin chimes across the celebration
  triggerCoinCascade(sfx, dropAt + 0.18, 22, 0.085);
}

/**
 * Triumphant Festival Drop Free Spins activation sweep (3+ Scatters or VIP Stage Pass).
 */
export function playFreeSpinsTriggerSfx(sfx: SfxContext): void {
  if (tryPlayOverride(sfx, 'free_spins_trigger')) return;
  const { ctx, sfxInput, reverbSend } = sfx;
  const now = ctx.currentTime;

  triggerFestivalStab(sfx, now, [57, 64, 69, 73, 76, 81], 0.9, 0.34);
  triggerCoinCascade(sfx, now + 0.08, 7, 0.05);

  const sweep = ctx.createOscillator();
  const sg = ctx.createGain();
  sweep.type = 'sawtooth';
  sweep.frequency.setValueAtTime(330, now);
  sweep.frequency.exponentialRampToValueAtTime(1760, now + 0.42);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(3200, now);
  sg.gain.setValueAtTime(0.14, now);
  sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
  sweep.connect(lp);
  lp.connect(sg);
  sg.connect(sfxInput);
  sg.connect(reverbSend);
  sweep.start(now);
  sweep.stop(now + 0.52);
}

/**
 * Subtle crisp metallic coin tick synced to count-up numbers.
 */
export function playCoinTickSfx(sfx: SfxContext, pitchFactor = 1.0): void {
  if (tryPlayOverride(sfx, 'coin_tick', pitchFactor, 0.5)) return;
  const { ctx, sfxInput } = sfx;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  const freq = Math.min(5400, Math.max(1800, 2650 * pitchFactor));
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.018);

  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.11, now + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

  osc.connect(g);
  g.connect(sfxInput);
  osc.start(now);
  osc.stop(now + 0.032);
}

/**
 * Tight tactile studio-console UI click.
 */
export function playUiClickSfx(sfx: SfxContext): void {
  if (tryPlayOverride(sfx, 'ui_click', 1.0, 0.65)) return;
  const { ctx, sfxInput } = sfx;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1420, now);
  osc.frequency.exponentialRampToValueAtTime(420, now + 0.014);

  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.18, now + 0.0015);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

  osc.connect(g);
  g.connect(sfxInput);
  osc.start(now);
  osc.stop(now + 0.022);
}
