// Presentation only. Outcomes, award amounts and wedge indexes come from SiamSession.
export const bonusBeat = 60 / 144;
export const dropTime = 4;
export const showDuration = 6;

// Integrate a linear acceleration, a short coast, then a friction brake.
// Velocity is continuous at both boundaries. Distance is normalised so the
// pointer lands on the resolved wedge at any frame rate, including on skip.
export function wheelAngle(elapsed: number, wedgeIndex: number, wedges: number) {
  const t = Math.max(0, Math.min(1, elapsed / (8 * bonusBeat)));
  const ramp = 0.105,
    brake = 0.31;
  const cruise = brake - ramp / 2;
  const decel = (1 - brake) / 2.25;
  const distance =
    t < ramp
      ? (t * t) / (2 * ramp)
      : t < brake
        ? t - ramp / 2
        : cruise + decel * (1 - ((1 - t) / (1 - brake)) ** 2.25);
  return (5 - wedgeIndex / wedges) * 360 * (distance / (cruise + decel));
}

export type Award = 'big' | 'mega' | 'euphoria' | 'grand' | 'total';

export function prizeCues(award: Award, win: number, bet: number) {
  const ratio = win / bet;
  const grand = award === 'grand';
  const major = grand || ratio >= 15;
  const beats = grand ? 7 : ratio >= 35 ? 5 : major ? 4 : ratio >= 5 ? 2.5 : 1.5;
  return { grand, major, quiet: ratio < 5, duration: Math.round(1000 * beats * bonusBeat) };
}

export function countAmount(total: number, progress: number) {
  if (progress >= 1) return total;
  const cents = Math.round(total * 100);
  const units = cents % 100 === 0 ? 1 : 100;
  return Math.floor(total * units * (1 - (1 - Math.max(0, progress)) ** 2)) / units;
}
