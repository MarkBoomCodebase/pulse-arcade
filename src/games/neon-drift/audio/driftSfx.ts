import type { DriftWinTier } from '../types';
import { midiToFreq } from '../../aetherland/audio/synthVoices';

export interface DriftSfxContext {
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

/**
 * Aggressive clutch-drop engine launch surge + crisp rear tire chirp!
 */
export function playEngineLaunchSfx(sfx: DriftSfxContext): void {
  const { ctx, sfxInput, noiseBuffer } = sfx;
  const now = ctx.currentTime;

  // Aggressive clutch-drop rev surge
  const rev = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const bp = ctx.createBiquadFilter();
  const g = ctx.createGain();

  rev.type = 'sawtooth';
  sub.type = 'square';
  rev.frequency.setValueAtTime(98, now);
  rev.frequency.exponentialRampToValueAtTime(290, now + 0.16);
  rev.frequency.exponentialRampToValueAtTime(175, now + 0.34);

  sub.frequency.setValueAtTime(49, now);
  sub.frequency.exponentialRampToValueAtTime(145, now + 0.16);
  sub.frequency.exponentialRampToValueAtTime(88, now + 0.34);

  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(420, now);
  bp.frequency.exponentialRampToValueAtTime(1350, now + 0.18);
  bp.Q.setValueAtTime(1.6, now);

  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.26, now + 0.025);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

  rev.connect(bp);
  sub.connect(bp);
  bp.connect(g);
  g.connect(sfxInput);

  rev.start(now);
  sub.start(now);
  rev.stop(now + 0.4);
  sub.stop(now + 0.4);

  // Quick asphalt rear-tire launch chirp
  const chirp = ctx.createBufferSource();
  chirp.buffer = noiseBuffer;
  const chirpFilter = ctx.createBiquadFilter();
  chirpFilter.type = 'bandpass';
  chirpFilter.Q.setValueAtTime(12, now);
  chirpFilter.frequency.setValueAtTime(1480, now + 0.02);
  chirpFilter.frequency.exponentialRampToValueAtTime(2150, now + 0.11);
  chirpFilter.frequency.exponentialRampToValueAtTime(1620, now + 0.19);

  const cg = ctx.createGain();
  cg.gain.setValueAtTime(0.0001, now + 0.02);
  cg.gain.linearRampToValueAtTime(0.18, now + 0.045);
  cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);

  chirp.connect(chirpFilter);
  chirpFilter.connect(cg);
  cg.connect(sfxInput);
  chirp.start(now + 0.02, Math.random() * 1.1, 0.24);
}

/**
 * Tactile brake-stop thud + crisp rising Turbo Spool Whine per column (0..4).
 * If `isScatter` (Apex Gate), triggers a dramatic redline shift-light alarm chime!
 */
export function playReelStopTurboSfx(
  sfx: DriftSfxContext,
  colIndex: number,
  isScatter = false,
): void {
  const col = Math.max(0, Math.min(4, Math.floor(colIndex)));
  const { ctx, sfxInput, reverbSend } = sfx;
  const now = ctx.currentTime;
  const pan = createPanner(ctx, (col - 2) * 0.25);
  pan.connect(sfxInput);

  // Heavy sequential brake-lock mechanical thud
  const thud = ctx.createOscillator();
  const tg = ctx.createGain();
  thud.type = 'triangle';
  thud.frequency.setValueAtTime(148 + col * 14, now);
  thud.frequency.exponentialRampToValueAtTime(48, now + 0.06);
  tg.gain.setValueAtTime(0.0001, now);
  tg.gain.linearRampToValueAtTime(0.36, now + 0.004);
  tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.088);
  thud.connect(tg);
  tg.connect(pan);
  thud.start(now);
  thud.stop(now + 0.1);

  // Crisp rising Turbo Spool Turbine Whine
  const turbo = ctx.createOscillator();
  const turboG = ctx.createGain();
  turbo.type = 'sine';
  const startHz = 1650 + col * 360;
  turbo.frequency.setValueAtTime(startHz, now);
  turbo.frequency.exponentialRampToValueAtTime(startHz * 1.38, now + 0.095);
  turboG.gain.setValueAtTime(0.0001, now);
  turboG.gain.linearRampToValueAtTime(0.075, now + 0.015);
  turboG.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  turbo.connect(turboG);
  turboG.connect(pan);
  turbo.start(now);
  turbo.stop(now + 0.13);

  // Dramatic redline shift-light dual-chime when Apex Gate Scatter lands!
  if (isScatter) {
    const notes = [72 + col * 2, 79 + col * 2, 84 + col * 2];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.042;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(notes[i]), t);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400, t);
      bp.Q.setValueAtTime(1.5, t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);

      osc.connect(bp);
      bp.connect(g);
      g.connect(pan);
      g.connect(reverbSend);
      osc.start(t);
      osc.stop(t + 0.35);
    }
  }
}

/**
 * Sequential gearbox metallic clunk + iconic Turbo Blow-Off Valve flutter (`STUTUTU / PSSSSHH!`)
 * + loud Anti-Lag Exhaust Backfire (`BANG! POP-POP!`) escalating with gear `0..6` (1ST -> NITRO)!
 */
export function playGearShiftBovSfx(sfx: DriftSfxContext, gearIndex: number): void {
  const gear = Math.max(0, Math.min(6, Math.floor(gearIndex)));
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const now = ctx.currentTime;

  // 1. Metallic sequential dog-box gear clunk
  const clunk = ctx.createOscillator();
  const cg = ctx.createGain();
  clunk.type = 'square';
  clunk.frequency.setValueAtTime(280 + gear * 45, now);
  clunk.frequency.exponentialRampToValueAtTime(88, now + 0.032);
  cg.gain.setValueAtTime(0.24, now);
  cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
  clunk.connect(cg);
  cg.connect(sfxInput);
  clunk.start(now);
  clunk.stop(now + 0.048);

  // 2. Iconic Turbo Blow-Off Valve flutter ("STUTUTU / PSSSSHH!") — 4 rapid modulated air-chops!
  const flutterCount = gear >= 4 ? 5 : 4;
  for (let i = 0; i < flutterCount; i += 1) {
    const ft = now + 0.025 + i * 0.052;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(4.8, ft);
    const freq = 2600 + gear * 280 - i * 240;
    bp.frequency.setValueAtTime(freq, ft);
    bp.frequency.exponentialRampToValueAtTime(Math.max(1100, freq * 0.65), ft + 0.044);

    const fg = ctx.createGain();
    const peak = (0.24 - i * 0.035) * (1 + gear * 0.05);
    fg.gain.setValueAtTime(0.0001, ft);
    fg.gain.linearRampToValueAtTime(Math.max(0.06, peak), ft + 0.006);
    fg.gain.exponentialRampToValueAtTime(0.0001, ft + 0.048);

    src.connect(bp);
    bp.connect(fg);
    fg.connect(sfxInput);
    fg.connect(reverbSend);
    src.start(ft, Math.random() * 1.1, 0.055);
  }

  // 3. Loud Anti-Lag Exhaust Backfire ("BANG! POP-POP!")
  const pops = gear >= 3 ? [0.05, 0.13, 0.21] : [0.05, 0.14];
  for (let i = 0; i < pops.length; i += 1) {
    const pt = now + pops[i];
    const isMainBang = i === 0;

    // Punchy pressure crack
    const crack = ctx.createBufferSource();
    crack.buffer = noiseBuffer;
    const cbp = ctx.createBiquadFilter();
    cbp.type = 'bandpass';
    cbp.frequency.setValueAtTime(isMainBang ? 920 : 1280, pt);
    cbp.Q.setValueAtTime(0.9, pt);

    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.0001, pt);
    cGain.gain.linearRampToValueAtTime(isMainBang ? 0.42 : 0.26, pt + 0.003);
    cGain.gain.exponentialRampToValueAtTime(0.0001, pt + (isMainBang ? 0.11 : 0.068));

    crack.connect(cbp);
    cbp.connect(cGain);
    cGain.connect(sfxInput);
    cGain.connect(reverbSend);
    crack.start(pt, Math.random() * 1.2, 0.14);

    // Exhaust sub-thump boom
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isMainBang ? 128 : 108, pt);
    sub.frequency.exponentialRampToValueAtTime(34, pt + 0.095);
    sg.gain.setValueAtTime(isMainBang ? 0.36 : 0.22, pt);
    sg.gain.exponentialRampToValueAtTime(0.0001, pt + 0.11);
    sub.connect(sg);
    sg.connect(sfxInput);
    sub.start(pt);
    sub.stop(pt + 0.12);
  }

  // 4. Rising neon harmonic gear-up confirmation chime
  const scaleMidi = [64, 67, 69, 71, 74, 76, 81]; // E minor / Dorian driving street climb
  const root = scaleMidi[gear];
  for (const [idx, semi] of [0, 7, 12].entries()) {
    const nt = now + 0.03 + idx * 0.025;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(root + semi), nt);
    g.gain.setValueAtTime(0.0001, nt);
    g.gain.linearRampToValueAtTime(0.12, nt + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, nt + 0.34);
    osc.connect(g);
    g.connect(sfxInput);
    g.connect(reverbSend);
    osc.start(nt);
    osc.stop(nt + 0.36);
  }
}

/**
 * Realistic dual-formant pitch-modulated JDM asphalt tire drift screech!
 */
export function playTireDriftScreechSfx(
  sfx: DriftSfxContext,
  durationSec = 0.72,
): void {
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const now = ctx.currentTime;
  const dur = Math.max(0.25, Math.min(2.0, durationSec));

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;

  // Dual high-Q resonant tire rubber formant filters
  const f1 = ctx.createBiquadFilter();
  f1.type = 'bandpass';
  f1.Q.setValueAtTime(14, now);
  f1.frequency.setValueAtTime(1420, now);
  f1.frequency.linearRampToValueAtTime(1880, now + dur * 0.38);
  f1.frequency.linearRampToValueAtTime(1510, now + dur * 0.78);
  f1.frequency.linearRampToValueAtTime(1180, now + dur);

  const f2 = ctx.createBiquadFilter();
  f2.type = 'bandpass';
  f2.Q.setValueAtTime(16, now);
  f2.frequency.setValueAtTime(2460, now);
  f2.frequency.linearRampToValueAtTime(3120, now + dur * 0.42);
  f2.frequency.linearRampToValueAtTime(2280, now + dur);

  // Micro slip-vibration LFO for authentic asphalt tread chatter
  const lfo = ctx.createOscillator();
  const lfoG = ctx.createGain();
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(24, now);
  lfoG.gain.setValueAtTime(95, now);
  lfo.connect(lfoG);
  lfoG.connect(f1.frequency);
  lfoG.connect(f2.frequency);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(0.14, now + 0.06);
  env.gain.setValueAtTime(0.125, now + dur * 0.72);
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  src.connect(f1);
  src.connect(f2);
  f1.connect(env);
  f2.connect(env);
  env.connect(sfxInput);
  env.connect(reverbSend);

  src.start(now);
  lfo.start(now);
  src.stop(now + dur + 0.04);
  lfo.stop(now + dur + 0.04);
}

/**
 * Pressurized NOS hiss -> massive blue-flame jet whoosh + sub-bass shockwave boom
 * when a Slipstream Expanding NOS Wild blasts vertically across a lane!
 */
export function playSlipstreamNitroBurstSfx(sfx: DriftSfxContext): void {
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const now = ctx.currentTime;

  // Phase 1: High-pressure metallic NOS purge hiss (0.00s -> 0.16s)
  const hiss = ctx.createBufferSource();
  hiss.buffer = noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(4800, now);
  const hg = ctx.createGain();
  hg.gain.setValueAtTime(0.0001, now);
  hg.gain.linearRampToValueAtTime(0.24, now + 0.02);
  hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
  hiss.connect(hp);
  hp.connect(hg);
  hg.connect(sfxInput);
  hiss.start(now, Math.random() * 0.8, 0.22);

  // Phase 2: Massive blue-flame jet whoosh + sub-bass ignition boom (+0.11s)
  const ignite = now + 0.11;
  const flame = ctx.createBufferSource();
  flame.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.setValueAtTime(1.2, ignite);
  bp.frequency.setValueAtTime(260, ignite);
  bp.frequency.exponentialRampToValueAtTime(2200, ignite + 0.18);
  bp.frequency.exponentialRampToValueAtTime(420, ignite + 0.65);

  const fg = ctx.createGain();
  fg.gain.setValueAtTime(0.0001, ignite);
  fg.gain.linearRampToValueAtTime(0.38, ignite + 0.035);
  fg.gain.exponentialRampToValueAtTime(0.0001, ignite + 0.68);
  flame.connect(bp);
  bp.connect(fg);
  fg.connect(sfxInput);
  fg.connect(reverbSend);
  flame.start(ignite, Math.random() * 0.8, 0.72);

  // Sub-bass plasma shockwave drop
  const sub = ctx.createOscillator();
  const sg = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(145, ignite);
  sub.frequency.exponentialRampToValueAtTime(34, ignite + 0.36);
  sg.gain.setValueAtTime(0.56, ignite);
  sg.gain.exponentialRampToValueAtTime(0.0001, ignite + 0.48);
  sub.connect(sg);
  sg.connect(sfxInput);
  sub.start(ignite);
  sub.stop(ignite + 0.5);

  // Rising electric plasma harmonic sweep
  const plasma = ctx.createOscillator();
  const pg = ctx.createGain();
  plasma.type = 'sawtooth';
  plasma.frequency.setValueAtTime(320, ignite);
  plasma.frequency.exponentialRampToValueAtTime(1760, ignite + 0.34);
  pg.gain.setValueAtTime(0.16, ignite);
  pg.gain.exponentialRampToValueAtTime(0.0001, ignite + 0.42);
  plasma.connect(pg);
  pg.connect(sfxInput);
  pg.connect(reverbSend);
  plasma.start(ignite);
  plasma.stop(ignite + 0.44);
}

/**
 * Dual high-tech lock-on synth chirp + twin stereo engine rev sync for Tandem Reel Sync!
 */
export function playTandemSyncLockSfx(sfx: DriftSfxContext): void {
  const { ctx, sfxInput, reverbSend } = sfx;
  const now = ctx.currentTime;

  const lockNotes = [76, 83, 88]; // E5 -> B5 -> E6 futuristic lock-on triad
  for (let i = 0; i < lockNotes.length; i += 1) {
    const t = now + i * 0.055;
    const pan = createPanner(ctx, i === 0 ? -0.55 : i === 1 ? 0.55 : 0);
    pan.connect(sfxInput);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(lockNotes[i]), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(g);
    g.connect(pan);
    g.connect(reverbSend);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  // Twin stereo engine bark
  for (const [panVal, detune] of [
    [-0.65, -14],
    [0.65, 14],
  ] as const) {
    const pan = createPanner(ctx, panVal);
    pan.connect(sfxInput);
    const rev = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const rg = ctx.createGain();
    rev.type = 'sawtooth';
    rev.detune.setValueAtTime(detune, now);
    rev.frequency.setValueAtTime(110, now);
    rev.frequency.exponentialRampToValueAtTime(240, now + 0.22);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(980, now);
    rg.gain.setValueAtTime(0.0001, now);
    rg.gain.linearRampToValueAtTime(0.14, now + 0.04);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    rev.connect(lp);
    lp.connect(rg);
    rg.connect(pan);
    rev.start(now);
    rev.stop(now + 0.32);
  }
}

function triggerRacingFireworkPop(
  sfx: DriftSfxContext,
  time: number,
  panVal: number,
  heavy: boolean,
): void {
  const { ctx, sfxInput, reverbSend, noiseBuffer } = sfx;
  const pan = createPanner(ctx, panVal);
  pan.connect(sfxInput);

  // Aerial boom
  const boom = ctx.createOscillator();
  const bg = ctx.createGain();
  boom.type = 'sine';
  boom.frequency.setValueAtTime(heavy ? 92 : 84, time);
  boom.frequency.exponentialRampToValueAtTime(28, time + (heavy ? 0.42 : 0.28));
  bg.gain.setValueAtTime(heavy ? 0.5 : 0.32, time);
  bg.gain.exponentialRampToValueAtTime(0.0001, time + (heavy ? 0.5 : 0.34));
  boom.connect(bg);
  bg.connect(pan);
  boom.start(time);
  boom.stop(time + 0.52);

  // Sparkling high-frequency crackle pops
  const count = heavy ? 10 : 6;
  for (let i = 0; i < count; i += 1) {
    const ct = time + 0.06 + i * 0.044 + Math.random() * 0.03;
    const pop = ctx.createBufferSource();
    pop.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(4800 + Math.random() * 3800, ct);
    bp.Q.setValueAtTime(2.0, ct);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.16, ct);
    pg.gain.exponentialRampToValueAtTime(0.0001, ct + 0.032);
    pop.connect(bp);
    bp.connect(pg);
    pg.connect(pan);
    pg.connect(reverbSend);
    pop.start(ct, Math.random() * 1.2, 0.045);
  }
}

function triggerSynthwaveStab(
  sfx: DriftSfxContext,
  time: number,
  midiNotes: readonly number[],
  dur: number,
  gainVal = 0.28,
): void {
  const { ctx, sfxInput, reverbSend } = sfx;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(620, time);
  lp.frequency.exponentialRampToValueAtTime(5600, time + 0.03);
  lp.frequency.exponentialRampToValueAtTime(1600, time + dur);

  const env = ctx.createGain();
  const per = gainVal / Math.max(1, Math.sqrt(midiNotes.length));
  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(per, time + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.1);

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
      osc.stop(time + dur + 0.14);
    }
  }
}

/**
 * Escalating racing celebration fanfares with anti-lag exhaust pops, tire screeches,
 * synthwave brass stabs, and midnight sky firework detonations.
 */
export function playDriftWinFanfareSfx(sfx: DriftSfxContext, tier: DriftWinTier): void {
  if (tier === 'NONE') return;
  const { ctx, sfxInput } = sfx;
  const now = ctx.currentTime;

  if (tier === 'DRIFT_COMBO') {
    triggerSynthwaveStab(sfx, now, [64, 67, 71, 76], 0.26, 0.2);
    return;
  }

  if (tier === 'TURBO_WIN') {
    playTireDriftScreechSfx(sfx, 0.55);
    triggerSynthwaveStab(sfx, now, [52, 59, 64, 67, 71], 0.42, 0.32);
    triggerSynthwaveStab(sfx, now + 0.28, [55, 62, 67, 71, 74], 0.72, 0.36);
    triggerRacingFireworkPop(sfx, now + 0.2, -0.45, false);
    triggerRacingFireworkPop(sfx, now + 0.54, 0.45, true);
    return;
  }

  if (tier === 'SUPER_DRIFT') {
    playTireDriftScreechSfx(sfx, 0.85);
    playGearShiftBovSfx(sfx, 5);
    const drop = now + 0.42;

    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(132, drop);
    sub.frequency.exponentialRampToValueAtTime(34, drop + 0.55);
    sg.gain.setValueAtTime(0.6, drop);
    sg.gain.exponentialRampToValueAtTime(0.0001, drop + 0.82);
    sub.connect(sg);
    sg.connect(sfxInput);
    sub.start(drop);
    sub.stop(drop + 0.86);

    triggerSynthwaveStab(sfx, drop, [52, 59, 64, 67, 71, 76], 0.56, 0.38);
    triggerSynthwaveStab(sfx, drop + 0.48, [55, 62, 67, 71, 74, 79], 0.95, 0.4);
    triggerRacingFireworkPop(sfx, drop + 0.14, -0.62, true);
    triggerRacingFireworkPop(sfx, drop + 0.52, 0.62, true);
    triggerRacingFireworkPop(sfx, drop + 0.96, 0.0, true);
    return;
  }

  // APEX_OVERDRIVE — Full highway midnight grand finale!
  playTireDriftScreechSfx(sfx, 1.15);
  playGearShiftBovSfx(sfx, 6);
  const drop = now + 0.48;

  const sub = ctx.createOscillator();
  const sg = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(140, drop);
  sub.frequency.exponentialRampToValueAtTime(32, drop + 0.72);
  sg.gain.setValueAtTime(0.66, drop);
  sg.gain.exponentialRampToValueAtTime(0.0001, drop + 1.15);
  sub.connect(sg);
  sg.connect(sfxInput);
  sub.start(drop);
  sub.stop(drop + 1.2);

  // Dark neon anthem progression (Em -> C -> G -> D -> Em!)
  triggerSynthwaveStab(sfx, drop, [52, 59, 64, 67, 71, 76], 0.5, 0.4);
  triggerSynthwaveStab(sfx, drop + 0.46, [48, 55, 60, 64, 67, 72], 0.5, 0.4);
  triggerSynthwaveStab(sfx, drop + 0.92, [55, 62, 67, 71, 74, 79], 0.5, 0.42);
  triggerSynthwaveStab(sfx, drop + 1.38, [50, 57, 62, 66, 69, 74], 0.46, 0.4);
  triggerSynthwaveStab(sfx, drop + 1.82, [52, 59, 64, 67, 71, 76, 83], 1.2, 0.45);

  triggerRacingFireworkPop(sfx, drop + 0.08, -0.7, true);
  triggerRacingFireworkPop(sfx, drop + 0.44, 0.68, true);
  triggerRacingFireworkPop(sfx, drop + 0.86, -0.35, true);
  triggerRacingFireworkPop(sfx, drop + 1.3, 0.42, true);
  triggerRacingFireworkPop(sfx, drop + 1.76, 0.0, true);
  triggerRacingFireworkPop(sfx, drop + 2.15, -0.5, true);
}

/**
 * Crisp metallic tachometer/coin count-up tick.
 */
export function playDriftCoinTickSfx(sfx: DriftSfxContext, pitchFactor = 1.0): void {
  const { ctx, sfxInput } = sfx;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  const f = Math.min(5200, Math.max(1900, 2750 * pitchFactor));
  osc.frequency.setValueAtTime(f, now);
  osc.frequency.exponentialRampToValueAtTime(f * 1.15, now + 0.016);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.11, now + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);
  osc.connect(g);
  g.connect(sfxInput);
  osc.start(now);
  osc.stop(now + 0.03);
}

/**
 * Tight carbon-switch cockpit UI click.
 */
export function playDriftUiClickSfx(sfx: DriftSfxContext): void {
  const { ctx, sfxInput } = sfx;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1540, now);
  osc.frequency.exponentialRampToValueAtTime(480, now + 0.013);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.18, now + 0.0015);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
  osc.connect(g);
  g.connect(sfxInput);
  osc.start(now);
  osc.stop(now + 0.022);
}
