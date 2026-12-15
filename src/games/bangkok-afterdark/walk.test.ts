import { expect, it } from 'vitest';
import { cycleLength, stance, walkPose, walkYaw } from './walk';

for (const [side, thigh, shin] of [[1,.3666,.4097],[-1,.364,.4117]]) {
  const ankle = (phase: number) => {
    const distance = (phase + (side < 0 ? .5 : 0))*cycleLength;
    const {upper,lower,out,arm} = walkPose(distance,side,thigh,shin);
    const planar = 1 / Math.hypot(1,out);
    const front = (thigh*Math.sin(upper)+shin*Math.sin(lower))*planar;
    const down = (thigh*Math.cos(upper)+shin*Math.cos(lower))*planar;
    const x = Math.sin(walkYaw)*front + Math.cos(walkYaw)*out*(thigh+shin)*planar;
    return {x, down, arm, onStreet:x + distance};
  };

  it('locks the planted ankle to the same street position, side ' + side, () => {
    const contact=ankle(0);
    for (let i=1;i<=56;i++) expect(ankle(i/100).onStreet).toBeCloseTo(contact.onStreet, 5);
    expect(ankle(stance).x).toBeLessThan(contact.x);
  });

  it('passes the other leg above the ground, swings forward and lands smoothly, side ' + side, () => {
    const swing=ankle(.76);
    expect(ankle(.26).down-swing.down).toBeGreaterThan(.1);
    expect(ankle(.85).x).toBeGreaterThan(ankle(.71).x);
    expect(ankle(.99).x).toBeCloseTo(ankle(0).x,1);
    expect(ankle(.9999).onStreet).toBeCloseTo(ankle(1).onStreet,5);
  });
}
