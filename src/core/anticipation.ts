import type { Locale } from './contracts';

export type AnticipationKind = 'scatter' | 'bigWin' | 'goldRush';

export interface AnticipationLabels {
  scatter: { en: string; th: string };
  bigWin: { en: string; th: string };
  goldRush: { en: string; th: string };
}

const LABELS: AnticipationLabels = {
  scatter: {
    en: 'FREE SPINS TEASE · 1 MORE!',
    th: 'ลุ้นฟรีสปิน! ขาดอีก 1 ตัว!',
  },
  bigWin: {
    en: 'BIG WIN INCOMING · SLOW-MO!',
    th: 'ลุ้นรางวัลใหญ่! กำลังสโลว์…',
  },
  goldRush: {
    en: 'GOLD WILD RUSH · SLOW-MO!',
    th: 'ลุ้นคอมโบทองคำแตกหนัก!',
  },
};

export function getAnticipationLabel(kind: AnticipationKind, locale: Locale): string {
  return locale === 'th' ? LABELS[kind].th : LABELS[kind].en;
}

/**
 * Sleep that aborts cleanly in <=25ms if the player taps fast-stop or unmounts.
 */
export function cancellableSleep(
  ms: number,
  shouldAbort: () => boolean,
): Promise<void> {
  if (ms <= 0 || shouldAbort()) return Promise.resolve();
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = () => {
      if (shouldAbort() || performance.now() - start >= ms) {
        resolve();
        return;
      }
      window.setTimeout(tick, 24);
    };
    window.setTimeout(tick, Math.min(24, ms));
  });
}

export interface SuspenseRiserHandle {
  stop: (hit?: boolean) => void;
}

/**
 * Synthesizes a cinema-grade PG Soft anticipation riser:
 * - Accelerating heartbeat sub-drum ("lub-dub… lub-dub!")
 * - Smooth pitch-rising tension shimmer oscillator
 * - Optional hit impact drop or near-miss breathy release on stop()
 */
export function startHeartbeatSuspenseRiser(
  ctx: AudioContext | null,
  dest: AudioNode | null,
  durationSec = 1.35,
  basePitchHz = 210,
): SuspenseRiserHandle {
  if (!ctx || !dest || (ctx.state as string) !== 'running') {
    return { stop: () => undefined };
  }

  let stopped = false;
  const now = ctx.currentTime;
  const nodesToStop: AudioScheduledSourceNode[] = [];
  const gainsToFade: GainNode[] = [];

  // 1. Pitch-rising tension shimmer bed
  try {
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(basePitchHz, now);
    osc.frequency.exponentialRampToValueAtTime(basePitchHz * 3.1, now + durationSec);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(basePitchHz * 1.5, now);
    osc2.frequency.exponentialRampToValueAtTime(basePitchHz * 4.5, now + durationSec);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(basePitchHz * 2.2, now);
    filter.frequency.exponentialRampToValueAtTime(basePitchHz * 9.5, now + durationSec);
    filter.Q.value = 3.2;

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + durationSec * 0.85);
    g.gain.exponentialRampToValueAtTime(0.001, now + durationSec + 0.08);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g).connect(dest);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + durationSec + 0.12);
    osc2.stop(now + durationSec + 0.12);
    nodesToStop.push(osc, osc2);
    gainsToFade.push(g);
  } catch {
    // Ignore audio scheduling failure in restricted contexts
  }

  // 2. Accelerating heartbeat "lub-dub" sub-drum pulses (builds real chest-thumping suspense!)
  const pulseOffsets: number[] = [];
  let tCursor = 0.02;
  let interval = 0.34;
  while (tCursor < durationSec - 0.06) {
    pulseOffsets.push(tCursor);
    tCursor += interval;
    interval = Math.max(0.125, interval * 0.82);
  }

  for (let i = 0; i < pulseOffsets.length; i++) {
    const t = now + pulseOffsets[i];
    const progress = pulseOffsets[i] / Math.max(0.1, durationSec);
    try {
      // Primary "lub" thump
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(98 + progress * 36, t);
      kick.frequency.exponentialRampToValueAtTime(38, t + 0.09);
      kg.gain.setValueAtTime(0.24 + progress * 0.16, t);
      kg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      kick.connect(kg).connect(dest);
      kick.start(t);
      kick.stop(t + 0.12);
      nodesToStop.push(kick);
      gainsToFade.push(kg);

      // Subtle high metallic tick synced to accelerating pulse
      const tick = ctx.createOscillator();
      const tg = ctx.createGain();
      tick.type = 'triangle';
      tick.frequency.setValueAtTime(880 + progress * 760, t);
      tg.gain.setValueAtTime(0.06 + progress * 0.08, t);
      tg.gain.exponentialRampToValueAtTime(0.0008, t + 0.05);
      tick.connect(tg).connect(dest);
      tick.start(t);
      tick.stop(t + 0.06);
      nodesToStop.push(tick);
      gainsToFade.push(tg);
    } catch {
      // Safe guard
    }
  }

  return {
    stop(hit?: boolean) {
      if (stopped) return;
      stopped = true;
      const stopAt = ctx.currentTime;
      for (const g of gainsToFade) {
        try {
          g.gain.cancelScheduledValues(stopAt);
          g.gain.setTargetAtTime(0.0001, stopAt, 0.02);
        } catch {
          // Ignore
        }
      }
      for (const n of nodesToStop) {
        try {
          n.stop(stopAt + 0.07);
        } catch {
          // Already stopped
        }
      }

      if (hit === true) {
        // Dramatic euphoria hit chord + sub boom!
        try {
          const boom = ctx.createOscillator();
          const bg = ctx.createGain();
          boom.type = 'sine';
          boom.frequency.setValueAtTime(150, stopAt);
          boom.frequency.exponentialRampToValueAtTime(36, stopAt + 0.35);
          bg.gain.setValueAtTime(0.36, stopAt);
          bg.gain.exponentialRampToValueAtTime(0.001, stopAt + 0.38);
          boom.connect(bg).connect(dest);
          boom.start(stopAt);
          boom.stop(stopAt + 0.4);

          for (const [idx, freq] of [587.33, 880, 1174.66].entries()) {
            const bell = ctx.createOscillator();
            const cg = ctx.createGain();
            bell.type = 'triangle';
            bell.frequency.setValueAtTime(freq, stopAt + idx * 0.03);
            cg.gain.setValueAtTime(0.16, stopAt + idx * 0.03);
            cg.gain.exponentialRampToValueAtTime(0.001, stopAt + 0.42);
            bell.connect(cg).connect(dest);
            bell.start(stopAt + idx * 0.03);
            bell.stop(stopAt + 0.44);
          }
        } catch {
          // Ignore
        }
      } else if (hit === false) {
        // Soft near-miss exhale release
        try {
          const sigh = ctx.createOscillator();
          const sg = ctx.createGain();
          sigh.type = 'sine';
          sigh.frequency.setValueAtTime(420, stopAt);
          sigh.frequency.exponentialRampToValueAtTime(160, stopAt + 0.18);
          sg.gain.setValueAtTime(0.1, stopAt);
          sg.gain.exponentialRampToValueAtTime(0.001, stopAt + 0.2);
          sigh.connect(sg).connect(dest);
          sigh.start(stopAt);
          sigh.stop(stopAt + 0.22);
        } catch {
          // Ignore
        }
      }
    },
  };
}
