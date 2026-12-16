/**
 * NOVA ASCENT • Original stereo score, foley, and mission control.
 * Offline authoring only. No model or rendering code is shipped to the browser.
 *
 * From the checkout, with Node 22+, ffmpeg and its libmp3lame encoder installed:
 *   node tools/nova-ascent/audio.mjs
 *   node tools/nova-ascent/audio.mjs --score
 *   node tools/nova-ascent/audio.mjs --fx
 *
 * The four announcements can be rebuilt separately with a local Kokoro install.
 *   npm.cmd install --prefix <external-tools-directory> kokoro-js@1.2.1
 *   node tools/nova-ascent/audio.mjs --voice <external-tools-directory>
 * First use caches the ONNX weights. Inference and mixing are local.
 * An optional --out <directory> redirects the MP3s for auditioning.
 */
import { execFileSync as exec } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const voiceIndex = args.indexOf('--voice');
const out = args.indexOf('--out');
const folder = out < 0 ? 'public/assets/nova-ascent/audio' : args[out + 1];
const both = voiceIndex < 0 && !args.includes('--score') && !args.includes('--fx');
mkdirSync(folder, { recursive: true });
const SR = 32000,
  tau = 2 * Math.PI,
  sin = Math.sin;
const freq = (note) => 440 * 2 ** ((note - 69) / 12);
const clamp = (v) => Math.min(1, Math.max(v, 0));
const toFrames = (seconds) => Math.round(SR * seconds);
const samples = (n) => new Float32Array(n);
let seed, len, cycle, L, R, W;
function noise() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
}
function begin(sec, loop = false) {
  seed = 42 + toFrames(sec);
  cycle = loop;
  len = toFrames(sec);
  L = samples(len);
  R = samples(len);
  W = samples(len);
}
function play(time, duration, pan, send, sample) {
  let start = toFrames(time),
    n = toFrames(duration);
  let gl = Math.sqrt(1 - pan),
    gr = Math.sqrt(1 + pan);
  for (let i = 0; i < n; i++) {
    let j = i + start;
    if (cycle) j = (len + j) % len;
    if (j < 0 || j >= len) continue;
    let p = typeof pan === 'function' ? pan(i / n) : undefined;
    let x = sample(i / SR, i / n) * Math.min(1, (n - i) / 64);
    L[j] += x * (p == null ? gl : Math.sqrt(1 - p));
    R[j] += x * (p == null ? gr : Math.sqrt(1 + p));
    W[j] += x * send;
  }
}
// Diffusion into a stereo Householder feedback-delay network. For the loops, render the
// previous pass to settle the reverberation and wrap tails across the downbeat.
function space(feedback) {
  let lines = [1709, 1811, 2053, 2237, 2473, 2749, 3011, 3109].map(samples);
  let lp = samples(8),
    pos = samples(8),
    delay = samples(1097);
  for (let i = cycle ? -len : 0; i < len; i++) {
    let j = (len + i) % len,
      s = W[j],
      k = j % delay.length,
      pre = delay[k];
    delay[k] = s - pre * 0.66;
    s = pre + delay[k] * 0.66;
    let sum = 0;
    for (let h = 0; h < 8; h++) {
      lp[h] += 0.55 * (lines[h][pos[h]] - lp[h]);
      sum += lp[h];
    }
    for (let h = 0; h < 8; h++) {
      let d = lines[h];
      d[pos[h]] = s * 0.19 + feedback * (lp[h] - sum * 0.25);
      pos[h] = (pos[h] + 1) % d.length;
    }
    if (i < 0) continue;
    L[i] += lp[0] + lp[1] - lp[2] - lp[3];
    R[i] += lp[4] + lp[5] - lp[6] - lp[7];
  }
}
function finish(name, fb = 0.75, drive = 1.45) {
  space(fb);
  let p = 0,
    sq = 0;
  let out = samples(len * 2);
  // Gentle saturation and conservative peak target to leave room for summing multiple cues.
  for (let i = 0; i < len; i++)
    for (let ch = 0; ch < 2; ch++) {
      let v = (ch ? R[i] : L[i]) * (cycle ? 1 : Math.min(1, i / 26, (len - i) / (SR * 0.055)));
      out[2 * i + ch] = v;
      p = Math.max(p, Math.abs(v));
    }
  for (let i = 0; i < out.length; i++) {
    out[i] = (0.84 * Math.tanh((drive * out[i]) / p)) / Math.tanh(drive);
    sq += out[i] ** 2;
  }
  console.log(
    name,
    (len / SR).toFixed(2),
    's',
    (10 * Math.log10(sq / out.length)).toFixed(2),
    'dB RMS',
  );
  exec(
    'ffmpeg',
    [
      '-v',
      'error',
      '-nostdin',
      '-y',
      '-f',
      'f32le',
      '-ac',
      '2',
      '-ar',
      String(SR),
      '-i',
      '-',
      '-af',
      'highpass=f=28',
      '-c:a',
      'libmp3lame',
      '-b:a',
      cycle ? '144k' : '128k',
      folder + '/' + name + '.mp3',
    ],
    { input: out },
  );
}
// Curves and transient shapers
function curve(points) {
  let i = 0;
  return (t) => {
    while (i + 2 < points.length - 1 && t > points[i + 2]) i += 2;
    return (
      points[i + 1] +
      clamp((t - points[i]) / (points[i + 2] - points[i])) * (points[i + 3] - points[i + 1])
    );
  };
}
function air(at, d, gain, lo, hi, shape, pan = 0, send = 0.32, flutter = 0) {
  let a = 0,
    b = 0,
    amp = curve(shape),
    fl = Array.isArray(lo) ? curve(lo) : () => lo,
    fh = Array.isArray(hi) ? curve(hi) : () => hi;
  play(at, d, pan, send, (t, u) => {
    let v = noise();
    let f = Math.min(1, (6.28 * fh(u)) / SR);
    a += (v - a) * f;
    b += (a - b) * Math.min(1, (6.28 * fl(u)) / SR);
    return (
      (((a - b) * gain * amp(u)) / Math.sqrt(f + 0.002)) *
      (1 + flutter * (sin(26 * t) + sin(78.1 * t) + sin(37.3 * t)) * 0.32)
    );
  });
}
function swell(at, d, gain, pan = 0) {
  air(
    at,
    d,
    gain,
    300,
    [0, 700, 0.8, 6100, 1, 2300],
    [0, 0, 0.54, 0.16, 0.91, 0.71, 1, 0],
    pan,
    0.51,
    0.45,
  );
}
function drum(at, gain, base = 55, scale = 1, pan = 0) {
  const decay = 0.36 * scale;
  play(at, 1.3 * scale, pan, 0.16, (t) => {
    let p = tau * (base * t + 1.41 * (1 - Math.exp(-t * 70)) + 0.47 * (1 - Math.exp(-t * 195)));
    return (
      gain *
      Math.tanh(1.4 * sin(p) + 0.36 * sin(1.98 * p) + 0.14 * sin(3.95 * p)) *
      Math.exp((-t * 2.35) / decay) *
      Math.min(1, t * 940)
    );
  });
  air(
    at,
    0.12 * scale,
    0.34 * gain,
    390,
    3200,
    [0, 0, 0.014, 1, 0.06, 0.4, 0.44, 0.05, 1, 0],
    pan,
    0.34,
  );
}
function glass(at, d, f, gain, pan = 0, send = 0.8) {
  for (const [h, weight] of [
    [1, 1],
    [2.001, 0.47],
    [3.004, 0.24],
    [5.082, 0.18],
    [7.621, 0.073],
    [8.83, 0.046],
  ]) {
    let phi = noise() * 0.22;
    play(
      at,
      d,
      pan,
      send,
      (t, u) =>
        gain *
        weight *
        sin(tau * f * h * t + phi) *
        Math.min(1, t / 0.004) *
        Math.exp(-u * (4 + h * 0.7)),
    );
  }
}
function pluck(at, d, f, gain, pan) {
  play(at, d, pan, 0.45, (t, u) => {
    let p = tau * f * t;
    return (
      gain *
      Math.min(1, t * 220) *
      Math.exp(-u * 5) *
      (sin(p) + 0.47 * sin(2.006 * p) + 0.23 * sin(3 * p) + 0.19 * sin(4.02 * p) * Math.exp(-50 * t))
    );
  });
  air(at, 0.082, 0.07 * gain, 600, 3000, [0, 0, 0.12, 1, 1, 0], pan, 0.31);
}
// Additive bow ensemble with independent vibrato, voice jitter, moving formant peaks
// and individually panned desks. Horns emphasize the third harmonic during the attack.
function ensemble(kind, at, d, note, gain, pan = 0, attack = 0.16, send = 0.49) {
  let voices = kind === 'choir' ? 4 : kind === 'horn' ? 2 : 3;
  let center = freq(note),
    choir = kind === 'choir',
    horn = kind === 'horn';
  for (let j = 0; j < voices; j++) {
    let start = at + noise() * 0.019;
    let hz = center * 2 ** ((j - (voices - 1) * 0.5) * 0.0075 + noise() * 0.0008),
      phase = noise() * tau;
    let wobble = 4.34 + 0.52 * noise(),
      bias = 0.32 * noise();
    let env = curve([0, 0, attack, 0.83, 0.55, 1, 0.8, 0.8, 1, 0]);
    let spec = [];
    for (let k = 1; k <= Math.min(19, 8000 / hz); k++) {
      let x = k * hz;
      let weight = 1 / Math.pow(k, horn ? 0.85 : 1.23);
      if (choir)
        weight *=
          0.24 +
          2.75 * Math.exp(-((x - 680) ** 2) / 49000) +
          3.25 * Math.exp(-((x - 1130) ** 2) / 46000) +
          0.89 * Math.exp(-((x - 2680) ** 2) / 122000);
      else if (!horn)
        weight *=
          0.53 +
          0.76 * Math.exp(-((x - 530) ** 2) / 44000) +
          0.6 * Math.exp(-((x - 2150) ** 2) / 490000);
      spec.push(weight);
    }
    let jitter = 0,
      finalPan = Math.max(-0.93, Math.min(0.93, pan + 0.32 * (j - (voices - 1) / 2)));
    play(start, d, finalPan, send, (t, u) => {
      jitter = 0.998 * jitter + 0.002 * noise();
      phase +=
        ((tau * hz) / SR) *
        (1 +
          0.0037 * sin(t * tau * wobble + bias * 20) * Math.min(1, u * 8) +
          jitter * 0.022 -
          (horn ? 0.056 : 0.015) * Math.exp(-t * 26));
      let a = sin(phase),
        b = 0,
        x = 0,
        co = 2 * Math.cos(phase);
      for (let k = 0; k < spec.length; k++) {
        x += a * spec[k];
        let next = co * a - b;
        b = a;
        a = next;
      }
      return (x * gain * env(u) * (1 + 0.17 * sin(t * 4.3 + bias * 7))) / Math.sqrt(voices);
    });
  }
}
function chord(kind, at, d, notes, gain, attack = 0.12) {
  notes.forEach((n, i) =>
    ensemble(kind, at, d, n, gain, -0.38 + (0.76 * i) / (notes.length - 1), attack),
  );
}
function pulse(at, d, n, gain, pan = 0) {
  const f = freq(n);
  play(at, d, pan, 0.04, (t, u) => {
    let p = tau * f * t;
    return (
      gain *
      Math.min(1, t * 115, (1 - u) * 4) *
      (1 - u * 0.42) *
      Math.tanh(sin(p) + 0.58 * sin(2 * p) + 0.39 * sin(3 * p) * Math.exp(-u * 4))
    );
  });
}
// The same eight-note figure appears in the main and flight themes at a 3:2 ratio.
function score(bonus) {
  const beat = 60 / (bonus ? 144 : 96),
    bar = 4 * beat,
    d = 2 * bar;
  begin(16 * bar, true);
  const harmony = bonus
    ? [
        [38, 45, 50, 53, 57, 62, 65, 69],
        [34, 46, 50, 53, 58, 62, 65, 70],
        [41, 48, 53, 57, 60, 65, 69, 72],
        [36, 43, 48, 52, 55, 62, 67, 72],
        [38, 45, 50, 53, 57, 62, 65, 69],
        [34, 46, 50, 53, 58, 62, 65, 70],
        [31, 43, 50, 53, 58, 62, 67, 70],
        [33, 45, 52, 55, 57, 61, 64, 69],
      ]
    : [
        [38, 45, 50, 53, 57, 62, 64, 69],
        [34, 46, 50, 53, 57, 60, 65, 70],
        [41, 48, 53, 57, 60, 65, 69, 72],
        [36, 43, 48, 52, 55, 60, 62, 67],
        [38, 45, 50, 53, 57, 62, 65, 69],
        [41, 48, 53, 57, 60, 65, 67, 69],
        [34, 46, 50, 53, 57, 62, 65, 70],
        [36, 43, 48, 52, 55, 60, 62, 67],
      ];
  for (let i = 0; i < 8; i++) {
    let h = harmony[i],
      at = i * d;
    chord('string', at - 0.11, d + 0.58, h.slice(1, 5), 0.073, 0.2);
    if (i === 0 || i === 4 || i === 6 || bonus || i === 7)
      chord('choir', at, d + 0.32, [h[3], h[5], h[6]], 0.037, 0.32);
    if (i >= 4 || bonus) {
      const motif = i === 7 ? [h[5], h[4], h[3], h[2]] : [h[4], h[5], h[6], h[5]];
      for (let j = 0; j < 4; j++)
        ensemble(
          'horn',
          at + beat * [0, 1.5, 3, 5][j],
          beat * [1.63, 1.7, 2.45, 3.2][j],
          motif[j] - 12,
          0.073,
          0.12,
          0.11,
          0.65,
        );
    }
    for (let b = 0; b < 8; b++) {
      let s = at + beat * b;
      if (bonus || i >= 2) {
        pulse(s, beat * 0.85, h[0] - 12, 0.21);
        if (bonus && b % 2 === 0) pulse(s + beat * 0.75, beat * 0.22, h[0], 0.087);
      } else if (!(b % 2)) pulse(s, beat * 2.3, h[0] - 12, 0.195);
      if (b === 0 || (b === 4 && i !== 7)) drum(s, bonus ? 0.48 : 0.36, 52, 1.02);
      if ((i >= 2 && b === 3) || (bonus && (b === 1 || b === 5 || b === 6)))
        drum(s + 0.5 * beat, 0.27, 72, 0.78, -0.18);
      if ((bonus || i >= 2) && (b === 2 || b === 6) && !(b === 6 && i === 7)) {
        drum(s, 0.21, 96, 0.93, 0.12);
        drum(s + 0.029, 0.13, 127, 0.65, -0.16);
        air(s, 0.44, 0.079, 600, 3900, [0, 0, 0.01, 1, 0.042, 0.45, 0.28, 0.16, 1, 0], 0.18, 0.8);
      }
      if (bonus || i > 3)
        air(
          s + beat * 0.5,
          0.18,
          0.027,
          1200,
          6800,
          [0, 0, 0.05, 1, 0.32, 0.14, 1, 0],
          b % 2 ? 0.43 : -0.38,
          0.45,
        );
    }
    for (let k = 0; k < 16; k++) {
      let s = at + k * 0.5 * beat + (k % 2 ? 0.008 : 0);
      let arp = [1, 2, 3, 4, 2, 4, 3, 2, 1, 3, 4, 5, 3, 2, 3, 4][k];
      let n = h[arp];
      if (!(i === 7 && k > 13))
        pluck(s, beat * 0.97, freq(n), k % 3 === 0 ? 0.11 : 0.065, Math.sin(k * 0.76) * 0.43);
      if (!bonus && i < 2 && k % 4 !== 0) continue;
      if (i > 3 || bonus)
        ensemble('string', s - 0.01, beat * 0.54, n - 12, 0.056, k % 2 ? 0.13 : -0.15, 0.1, 0.28);
    }
    const top = i % 2 === 0 ? [h[7], h[6], h[5], h[4] + 12] : [h[6], h[5], h[7], h[5]];
    for (let j = 0; j < 4; j++) {
      let t = at + beat * [0.02, 1.51, 4.02, 5.51][j];
      glass(t, 2.11, freq(top[j]), 0.062, j % 2 ? 0.52 : -0.46, 0.88);
      glass(t + 0.75 * beat, 1.33, freq(top[j]), 0.018, j % 2 ? -0.26 : 0.32, 0.78);
    }
    if (bonus && i !== 7) {
      for (let t of [1.75, 3.25, 6.75, 7.25])
        drum(at + t * beat, 0.16, 76 + noise() * 17, 0.58, 0.36 * noise());
    }
    if (i === 3 || i === 7) {
      swell(at + d - 2.4, 2.55, 0.044, (u) => u - 0.5);
      for (let q = 0; q < 4; q++)
        drum(
          at + d - beat * (1 - 0.25 * q),
          0.055 + q * 0.017,
          108 - q * 5,
          0.51,
          q % 2 ? 0.26 : -0.34,
        );
    }
    if (i % 2 === 1)
      air(at + d, 0.98, 0.044, 1800, 7600, [0, 0, 0.02, 1, 0.38, 0.16, 1, 0], 0.22, 0.63);
  }
  finish(bonus ? 'perihelion' : 'undertow', 0.846, 1.65);
}
if (both || args.includes('--score')) {
  score(false);
  score(true);
}
function strike(at, gain, rate = 1, pan = 0) {
  const d = 0.19 / rate;
  drum(at, 0.66 * gain, 81 * rate, 0.37, pan);
  air(
    at,
    d * 0.36,
    0.47 * gain,
    480,
    3600,
    [0, 0, 0.013, 1, 0.12, 0.32, 0.32, 0.21, 1, 0],
    pan,
    0.14,
  );
  air(
    at + 0.021 / rate,
    d * 0.57,
    0.3 * gain,
    600,
    4800,
    [0, 0, 0.025, 0.94, 0.11, 0.21, 0.26, 0.14, 1, 0],
    pan,
    0.35,
  );
  [413, 671, 1021, 1717, 2811].forEach((f, i) =>
    play(
      at,
      d,
      pan,
      0.22,
      (t, u) =>
        gain * sin(tau * f * rate * t) * 0.078 * Math.min(1, 1260 * t) * Math.exp(-u * (5 + i)),
    ),
  );
}
function shatter(at, n, range, gain) {
  for (let i = 0; i < n; i++) {
    let s = at + range * (0.5 + 0.5 * noise()) ** 1.4,
      pan = noise() * 0.89;
    let f = freq([74, 81, 86, 89, 93, 98][i % 6]) * (1 + noise() * 0.012);
    glass(s, 0.21 + 0.12 * noise(), f, gain * (0.8 + noise() * 0.37), pan, 0.44);
    air(s, 0.13, 0.57 * gain, 1200, 7800, [0, 0, 0.014, 1, 0.11, 0.41, 1, 0], pan, 0.27);
  }
}
function boom(at, gain) {
  drum(at, gain, 46, 1.86);
  drum(at + 0.021, 0.27 * gain, 64, 1.32, 0.28);
  drum(at + 0.037, 0.26 * gain, 103, 0.84, -0.32);
  air(
    at,
    0.98,
    0.18 * gain,
    120,
    1020,
    [0, 0, 0.026, 1, 0.067, 0.68, 0.31, 0.27, 1, 0],
    0.24,
    0.71,
    0.64,
  );
  air(at, 1.6, 0.21 * gain, 34, 308, [0, 0, 0.09, 1, 0.32, 0.5, 1, 0], -0.13, 0.59, 0.54);
}
function launch(span, name) {
  begin(span);
  const release = span - 0.17;
  const start = span * 0.1,
    surf = span * 0.35,
    dawn = span * 0.625;
  swell(0, start, 0.19);
  glass(0.032, 0.74, 440, 0.059, -0.3);
  glass(0.091, 0.72, 587.32, 0.043, 0.3);
  boom(start, 0.86);
  drum(start + 0.12, 0.46, 78, 1.3, -0.17);
  air(
    start,
    span * 0.38,
    0.41,
    31,
    [0, 240, 0.67, 360, 0.75, 115, 1, 102],
    [0, 0, 0.06, 0.86, 0.6, 1, 0.8, 0.64, 1, 0],
    0.12,
    0.26,
    0.92,
  );
  for (let side of [-1, 1]) {
    air(
      start + 0.03,
      span * 0.307,
      0.184,
      [0, 80, 0.76, 330, 1, 110],
      [0, 630, 0.8, 5100, 0.92, 5600, 1, 270],
      [0, 0, 0.22, 0.6, 0.92, 1, 1, 0],
      (u) => side * (0.14 + u * 0.62),
      0.26,
      0.72,
    );
    play(
      start,
      span * 0.32,
      side * 0.39,
      0.25,
      (t, u) =>
        0.061 *
        sin(tau * (72 * t + 62 * t * t + 6 * t ** 4) + 0.03 * side * t) *
        Math.min(1, u * 4, (1 - u) * 5),
    );
  }
  drum(surf, 0.77, 51, 1.21);
  // High-end falls away as ships cross the water. A handful of damped
  // bubbles accelerate, then the air pulls inward before the final release.
  air(
    surf,
    0.28,
    0.33,
    132,
    [0, 8240, 0.43, 1400, 1, 180],
    [0, 0, 0.07, 0.94, 0.41, 0.56, 1, 0],
    0,
    0.17,
    0.47,
  );
  air(surf, span * 0.252, 0.38, 62, 294, [0, 0, 0.16, 1, 0.66, 0.34, 1, 0], 0, 0.33, 0.43);
  for (let i = 0; i < 22; i++) {
    const s = surf + span * (0.071 + 0.068 * noise()),
      f = 445 + noise() * 289;
    play(
      s,
      0.124,
      0.7 * noise(),
      0.46,
      (t, u) => 0.076 * sin(tau * f * t * (1 + u * 0.43)) * Math.min(u * 18, 1) * Math.exp(-u * 6),
    );
  }
  swell(dawn - span * 0.151, span * 0.138, 0.093, (u) => u - 0.5);
  boom(dawn, 0.89);
  chord('horn', dawn, span * 0.42, [38, 45, 50, 53, 57], 0.16, 0.083);
  chord('choir', dawn, span * 0.45, [57, 62, 65, 69], 0.078, 0.18);
  shatter(dawn, 26, span * 0.26, 0.033);
  air(dawn, span * 0.35, 0.093, 1100, 7011, [0, 0, 0.014, 1, 0.32, 0.26, 1, 0], 0.21, 0.7);
  for (let i = toFrames(release); i < len; i++) {
    const trim = Math.sqrt((len - i) / toFrames(0.17));
    L[i] *= trim;
    R[i] *= trim;
    W[i] *= trim;
  }
  finish(name, 0.8, 1.42);
}
if (both || args.includes('--fx')) {
  for (const [d, s] of [
    [1.9, 'solo'],
    [2.6, 'duo'],
    [4, 'triple'],
  ])
    launch(d, s);
  begin(0.32);
  strike(0.001, 0.72);
  finish('latch', 0.54, 1.12);
  begin(1.03);
  strike(0.006, 0.47, 0.7);
  for (const i of [-1, 1]) {
    air(
      0.005,
      0.82,
      0.22,
      56,
      [0, 200, 0.36, 1900, 0.64, 740, 1, 261],
      [0, 0, 0.16, 0.76, 0.63, 0.29, 1, 0],
      (u) => i * (u * 0.66),
      0.55,
      0.39,
    );
    play(
      0.007,
      0.59,
      i * 0.42,
      0.34,
      (t, u) =>
        0.052 * sin(tau * ((164 + i * 2.2) * t - 110 * t * t + 30 * t ** 3)) * sin(u * 3.14) ** 1.6,
    );
  }
  for (let i = 0; i < 8; i++)
    strike(0.038 + 0.048 * i, 0.14 - i * 0.013, 1.1 - i * 0.066, i * 0.1 - 0.36);
  finish('spin', 0.68, 1.31);
  begin(1.21);
  strike(0.001, 0.69, 0.83);
  [587.32, 882.8, 1169.3, 2339.2].forEach((f, i) =>
    glass(i * 0.014, 0.81, f, 0.114 - i * 0.022, 0.3 * noise()),
  );
  shatter(0.086, 10, 0.21, 0.029);
  finish('coin', 0.8, 1.28);
  begin(1.44);
  swell(0, 0.17, 0.25);
  strike(0.12, 0.43, 0.88);
  drum(0.126, 0.65, 68, 1.07);
  [293.66, 440, 587.32].forEach((f, i) => glass(0.096 + i * 0.025, 0.91, f, 0.168, -0.41 + 0.37 * i));
  shatter(0.29, 10, 0.31, 0.045);
  finish('rune', 0.783, 1.37);
  begin(1.74);
  boom(0.004, 0.83);
  shatter(0.06, 18, 0.32, 0.054);
  finish('burst', 0.71, 1.31);
  begin(1.63);
  glass(0.002, 0.84, 293.66, 0.46, -0.21);
  glass(0.064, 0.96, 440, 0.32, 0.3);
  drum(0.008, 0.55, 73, 0.82);
  shatter(0.01, 14, 0.36, 0.054);
  finish('award', 0.75, 1.42);
  begin(1.26);
  swell(0.001, 0.78, 0.23);
  for (let i = 0; i < 10; i++) drum(0.09 * i, 0.23 + i * 0.052, 90 - 3.6 * i, 0.56, 0.28 * noise());
  finish('roll', 0.68, 1.35);
  begin(3.2);
  swell(0, 3.2, 0.15, (u) => 0.42 * sin(u * tau));
  air(
    0.05,
    3.09,
    0.41,
    38,
    [0, 154, 0.66, 238, 0.96, 510, 1, 320],
    [0, 0, 0.21, 0.36, 0.68, 0.47, 0.94, 1, 1, 0],
    0,
    0.35,
    0.81,
  );
  for (let k = 0; k < 9; k++)
    drum(3.05 * (1 - (1 - k / 9) ** 1.45), 0.14 + k * 0.033, 66 + noise() * 11, 0.85, noise() * 0.32);
  for (let p of [-1, 1])
    play(
      0.01,
      3.2,
      0.43 * p,
      0.31,
      (t, u) =>
        0.049 *
        (u + 0.05) *
        sin(tau * ((74 + p) * t + 4 * t ** 2 + 0.71 * t ** 3)) *
        Math.min(1, (1 - u) * 8),
    );
  finish('rise', 0.7, 1.04);
  begin(4.9);
  boom(0.01, 0.93);
  chord('horn', 0, 1.29, [34, 41, 46, 50, 53], 0.156, 0.11);
  chord('choir', 0.11, 1.41, [53, 57, 62, 65], 0.072, 0.18);
  chord('horn', 0.91, 1.02, [36, 43, 48, 52, 55], 0.142, 0.09);
  chord('choir', 1.02, 1.19, [55, 60, 64, 67], 0.084, 0.16);
  chord('horn', 1.65, 2.48, [38, 45, 50, 54, 57], 0.162, 0.052);
  chord('choir', 1.64, 2.97, [54, 57, 62, 66, 69], 0.096, 0.18);
  ensemble('string', 1.68, 2.27, 74, 0.062, 0.31, 0.18, 0.72);
  for (let t of [0.55, 0.81, 1.32, 1.53, 1.66]) drum(t, 0.47, 83, 1.14, 0.13 * noise());
  boom(1.65, 0.84);
  swell(0.03, 1.7, 0.17);
  shatter(1.74, 42, 1.82, 0.036);
  finish('corona', 0.865, 1.63);
  begin(2.38);
  boom(0.02, 0.85);
  chord('horn', 0.006, 1.61, [38, 45, 50, 57, 62], 0.16, 0.13);
  chord('choir', 0.16, 1.98, [57, 62, 65], 0.09, 0.14);
  shatter(0.026, 26, 1.18, 0.041);
  finish('halo', 0.83, 1.42);
}
// The four callouts use Kokoro's standard am_michael voice, slowed slightly
// before high-passing, compression and the reflected stereo transmissions.
if (voiceIndex >= 0) {
  const dir = args[voiceIndex + 1];
  if (!dir)
    throw new Error('Pass the directory containing the local kokoro-js install after --voice.');
  const load = createRequire(resolve(dir, 'package.json'));
  const { KokoroTTS } = load('kokoro-js');
  const synth = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
    dtype: 'q8',
    device: 'cpu',
  });
  const lines = {
    drop: 'Ascension!',
    wheel: 'Eclipse wheel.',
    grand: 'Grand... jackpot!',
    major: 'Stellar win!',
  };
  for (const [name, line] of Object.entries(lines)) {
    const take = await synth.generate(line, { voice: 'am_michael', speed: 0.93 });
    const f = exec(
      'ffmpeg',
      [
        '-v',
        'error',
        '-f',
        'f32le',
        '-ac',
        '1',
        '-ar',
        '24000',
        '-i',
        '-',
        '-af',
        'highpass=f=88,equalizer=f=2800:t=q:w=1.4:g=3,acompressor=threshold=0.059:ratio=3:attack=4:release=120:makeup=2.4,asetrate=22300,aresample=' +
          SR,
        '-f',
        'f32le',
        '-ac',
        '1',
        '-',
      ],
      { input: take.audio },
    );
    let a = new Float32Array(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength));
    let b = Math.max(0, a.findIndex((v) => Math.abs(v) > 0.018) - toFrames(0.043));
    let end = a.findLastIndex((v) => Math.abs(v) > 0.014) + toFrames(0.038);
    let d = (end - b) / SR;
    begin(d + (name === 'drop' ? 0.32 : 0.62));
    for (let [start, rate, level, pan] of [
      [0, 1, 1, 0],
      [0.022, 0.984, 0.2, -0.67],
      [0.042, 1.007, 0.16, 0.64],
      [0.182, 1, 0.13, -0.23],
      [0.34, 1, 0.075, 0.37],
    ]) {
      play(start, d / rate, pan, 0.67, (t, u) => {
        let i = b + SR * t * rate,
          j = Math.floor(i),
          x = (a[j] || 0) + (i - j) * ((a[j + 1] || 0) - (a[j] || 0));
        return level * Math.tanh(1.4 * x) * Math.min(1, (1 - u) * 52);
      });
    }
    finish(name, 0.798, 1.55);
  }
}
