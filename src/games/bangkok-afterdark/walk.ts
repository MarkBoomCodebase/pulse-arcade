// Distances in metres. One cycle takes the same foot from heel strike to heel strike.
export const walkYaw = 1.18;
export const cycleLength = 1.04;
export const stance = .56;
const inward = .068;
const projected = Math.sin(walkYaw);
const clampCos = (x: number) => Math.max(-1, Math.min(1, x));

export function walkPose(distance: number, side: number, thigh: number, shin: number) {
  const phase = (distance / cycleLength + (side < 0 ? .5 : 0)) % 1;
  const u = Math.max(0, (phase - stance) / (1 - stance));
  // Keep the sole locked to the scrolling street. The return arc has the
  // same horizontal speed at lift-off and landing as the planted foot.
  const x = cycleLength * (stance / 2 - phase + u * u * (3 - 2 * u));
  const lift = .135 * Math.sin(Math.PI * u) ** 2 * (1 + .38 * Math.cos(Math.PI * u));
  const hip = .694 + .056 * Math.sin(2 * Math.PI * (phase - .03)) ** 2;
  const forward = x / projected;
  const down = hip - lift;
  const length = Math.hypot(forward, down);
  // Two-link IK in the plane of the stride, allowing for the width of the hips.
  const a = thigh * Math.cos(Math.atan(inward));
  const b = shin * Math.cos(Math.atan(inward));
  const angle = Math.atan2(forward, down);
  return {
    upper: angle + Math.acos(clampCos((a*a + length*length - b*b) / (2*a*length))),
    lower: angle - Math.acos(clampCos((b*b + length*length - a*a) / (2*b*length))),
    out: -side * inward,
    toe: .74 - .37 * Math.sin(2 * Math.PI * u) * Math.sin(Math.PI * u),
    arm: Math.cos(2 * Math.PI * (phase - .035)),
  };
}
