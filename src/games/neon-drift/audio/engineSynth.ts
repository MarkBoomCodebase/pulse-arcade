/**
 * Real-time continuous multi-cylinder tuned-exhaust engine simulator for NEON DRIFT TURBO.
 * Tracks live target RPM (2200 lumpy cammed idle -> 9200 screaming redline) using detuned
 * sawtooth + sub-octave pulse oscillators routed through an asymmetric soft-clip WaveShaper
 * and an RPM-tracking resonant muffler bandpass filter.
 */

export const IDLE_RPM = 2200;
export const REDLINE_RPM = 9200;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Build an asymmetric warm tube/exhaust soft-clipping distortion curve
 * that generates rich even + odd internal-combustion harmonic grit.
 */
function createExhaustDistortionCurve(drive = 2.6): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / (samples - 1) - 1;
    // Slight asymmetry accentuates growly 2nd-order exhaust harmonics
    const shifted = x + 0.14;
    const clipped = Math.tanh(shifted * drive) - Math.tanh(0.14 * drive);
    curve[i] = clamp(clipped * 0.92, -1, 1);
  }
  return curve;
}

export class EngineExhaustSynth {
  private ctx: AudioContext;
  private output: GainNode;
  private engineGain: GainNode;
  private mufflerFilter: BiquadFilterNode;
  private lowBodyFilter: BiquadFilterNode;
  private primaryOsc: OscillatorNode;
  private twinOsc: OscillatorNode;
  private subPulseOsc: OscillatorNode;
  private camLfo: OscillatorNode;
  private camLfoGain: GainNode;
  private shaper: WaveShaperNode;

  private currentRpm = IDLE_RPM;
  private targetRpm = IDLE_RPM;
  private currentThrottle = 0.14;
  private targetThrottle = 0.14;
  private running = false;
  private disposed = false;
  private updateTimer: number | null = null;
  private burstReleaseTimer: number | null = null;

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;

    // Output stage kept tasteful & punchy so exhaust roars cleanly under music
    this.output = ctx.createGain();
    this.output.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.output.connect(destination);

    this.engineGain = ctx.createGain();
    this.engineGain.gain.setValueAtTime(0.18, ctx.currentTime);

    // Resonant tuned muffler bandpass filter (180Hz idle -> 1420Hz redline!)
    this.mufflerFilter = ctx.createBiquadFilter();
    this.mufflerFilter.type = 'bandpass';
    this.mufflerFilter.frequency.setValueAtTime(220, ctx.currentTime);
    this.mufflerFilter.Q.setValueAtTime(1.45, ctx.currentTime);

    // Warm low-end exhaust pipe body shelf
    this.lowBodyFilter = ctx.createBiquadFilter();
    this.lowBodyFilter.type = 'lowshelf';
    this.lowBodyFilter.frequency.setValueAtTime(145, ctx.currentTime);
    this.lowBodyFilter.gain.setValueAtTime(6.5, ctx.currentTime);

    // Asymmetric soft-clip WaveShaper for throaty titanium exhaust rasp
    this.shaper = ctx.createWaveShaper();
    this.shaper.curve = createExhaustDistortionCurve(2.8);
    this.shaper.oversample = '2x';

    // Detuned twin cylinder-bank sawtooth oscillators (V6/I6 firing harmonics)
    this.primaryOsc = ctx.createOscillator();
    this.primaryOsc.type = 'sawtooth';
    this.primaryOsc.frequency.setValueAtTime(74, ctx.currentTime);

    this.twinOsc = ctx.createOscillator();
    this.twinOsc.type = 'sawtooth';
    this.twinOsc.frequency.setValueAtTime(111, ctx.currentTime); // 3/2 firing order fifth harmonic
    this.twinOsc.detune.setValueAtTime(-11, ctx.currentTime);
    const twinMix = ctx.createGain();
    twinMix.gain.setValueAtTime(0.46, ctx.currentTime);

    // Sub-octave combustion pulse oscillator for lumpy idle & heavy throttle growl
    this.subPulseOsc = ctx.createOscillator();
    this.subPulseOsc.type = 'square';
    this.subPulseOsc.frequency.setValueAtTime(37, ctx.currentTime);
    const subMix = ctx.createGain();
    subMix.gain.setValueAtTime(0.55, ctx.currentTime);

    // Lumpy cammed idle flutter LFO (modulates gain softly at low RPM)
    this.camLfo = ctx.createOscillator();
    this.camLfo.type = 'sine';
    this.camLfo.frequency.setValueAtTime(14, ctx.currentTime);
    this.camLfoGain = ctx.createGain();
    this.camLfoGain.gain.setValueAtTime(0.055, ctx.currentTime);

    this.primaryOsc.connect(this.shaper);
    this.twinOsc.connect(twinMix);
    twinMix.connect(this.shaper);
    this.subPulseOsc.connect(subMix);
    subMix.connect(this.shaper);

    this.shaper.connect(this.mufflerFilter);
    this.mufflerFilter.connect(this.lowBodyFilter);
    this.lowBodyFilter.connect(this.engineGain);
    this.engineGain.connect(this.output);

    this.camLfo.connect(this.camLfoGain);
    this.camLfoGain.connect(this.engineGain.gain);
  }

  /**
   * Start the continuous exhaust oscillator bank smoothly (call once unlocked).
   */
  public start(): void {
    if (this.running || this.disposed) return;
    this.running = true;
    const now = this.ctx.currentTime;

    this.primaryOsc.start(now);
    this.twinOsc.start(now);
    this.subPulseOsc.start(now);
    this.camLfo.start(now);

    this.output.gain.cancelScheduledValues(now);
    this.output.gain.setValueAtTime(0.0001, now);
    this.output.gain.linearRampToValueAtTime(0.28, now + 0.18);

    this.applyAcousticParams(now);

    if (typeof window !== 'undefined') {
      this.updateTimer = window.setInterval(() => {
        this.tickPhysics();
      }, 30);
    }
  }

  /**
   * Set live target engine RPM (`2200..9200`) and throttle opening (`0..1`).
   */
  public setRpm(rpm: number, throttle = 0.35): void {
    this.targetRpm = clamp(rpm, IDLE_RPM, REDLINE_RPM);
    this.targetThrottle = clamp(throttle, 0.08, 1.0);
  }

  /**
   * Aggressive rev burst up to `peakRpm` for `durationMs`, then decelerates
   * smoothly back to throaty cammed idle burble.
   */
  public revBurst(peakRpm = 8400, durationMs = 680): void {
    if (this.disposed) return;
    if (this.burstReleaseTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.burstReleaseTimer);
      this.burstReleaseTimer = null;
    }

    this.setRpm(peakRpm, 0.96);

    if (typeof window !== 'undefined') {
      this.burstReleaseTimer = window.setTimeout(() => {
        this.burstReleaseTimer = null;
        this.setRpm(IDLE_RPM + 320, 0.16);
      }, Math.max(120, durationMs));
    }
  }

  public getCurrentRpm(): number {
    return Math.round(this.currentRpm);
  }

  public setActiveLevel(active: boolean): void {
    if (this.disposed || !this.running) return;
    const now = this.ctx.currentTime;
    this.output.gain.setTargetAtTime(active ? 0.28 : 0.0001, now, 0.06);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.updateTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.updateTimer);
      this.updateTimer = null;
    }
    if (this.burstReleaseTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.burstReleaseTimer);
      this.burstReleaseTimer = null;
    }
    if (this.running) {
      const stopAt = this.ctx.currentTime + 0.03;
      try {
        this.output.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.01);
        this.primaryOsc.stop(stopAt);
        this.twinOsc.stop(stopAt);
        this.subPulseOsc.stop(stopAt);
        this.camLfo.stop(stopAt);
      } catch {
        // already stopped
      }
    }
  }

  private tickPhysics(): void {
    if (this.disposed || !this.running || this.ctx.state !== 'running') return;

    // Fast rev-up response, slightly heavier engine-braking burble on lift-off
    const accelRate = this.targetRpm > this.currentRpm ? 0.24 : 0.11;
    this.currentRpm += (this.targetRpm - this.currentRpm) * accelRate;
    this.currentThrottle += (this.targetThrottle - this.currentThrottle) * 0.22;

    this.applyAcousticParams(this.ctx.currentTime);
  }

  private applyAcousticParams(now: number): void {
    const normRpm = clamp((this.currentRpm - IDLE_RPM) / (REDLINE_RPM - IDLE_RPM), 0, 1);

    // 6-cylinder firing fundamental: 2200 RPM ~ 73 Hz -> 9200 RPM ~ 306 Hz
    const fundamentalHz = (this.currentRpm / 60) * 2.0;
    const smooth = 0.035;

    this.primaryOsc.frequency.setTargetAtTime(fundamentalHz, now, smooth);
    this.twinOsc.frequency.setTargetAtTime(fundamentalHz * 1.5, now, smooth);
    this.subPulseOsc.frequency.setTargetAtTime(fundamentalHz * 0.5, now, smooth);

    // Resonant exhaust muffler sweeps open dramatically under throttle & high RPM
    const mufflerHz = 185 + Math.pow(normRpm, 1.2) * 1020 + this.currentThrottle * 240;
    this.mufflerFilter.frequency.setTargetAtTime(mufflerHz, now, smooth);
    this.mufflerFilter.Q.setTargetAtTime(1.25 + normRpm * 1.15, now, smooth);

    // Idle cam lope fades smoothly out as RPM climbs into high-end howl
    this.camLfo.frequency.setTargetAtTime(12 + normRpm * 24, now, smooth);
    this.camLfoGain.gain.setTargetAtTime((1 - normRpm) * 0.062, now, smooth);

    // Dynamic roar loudness: quiet warm rumble at idle, loud screaming roar under full boost!
    const targetGain = 0.13 + normRpm * 0.22 + this.currentThrottle * 0.16;
    this.engineGain.gain.setTargetAtTime(targetGain, now, smooth);
  }
}
