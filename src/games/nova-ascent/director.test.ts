import { describe, expect, it, vi } from 'vitest';
import {
  createInitialRocketsRecord,
  PerceivedGrowthRocketStore,
  ROCKET_TRIGGER_CONFIG,
  type RocketGrid,
} from '../triple-rocket/math';
import { Director, engineCharge } from './director';

describe('NOVA ASCENT engine charge', () => {
  it('keeps adding thrust within each form, including long streaks in form three', () => {
    expect(engineCharge(0)).toBe(0);
    for (let i = 1; i < ROCKET_TRIGGER_CONFIG.pityCeiling; i++) {
      expect(engineCharge(i)).toBeGreaterThan(engineCharge(i - 1));
    }
    expect(engineCharge(ROCKET_TRIGGER_CONFIG.pityCeiling - 1)).toBe(1);
    expect(engineCharge(999)).toBe(1);
  });

  it.each([false, true])(
    'advances only the ship reached by each crystal, once per arrival (turbo %s)',
    (turbo) => {
      const dir = new Director();
      const store = new PerceivedGrowthRocketStore({ persist: false });
      const states = createInitialRocketsRecord();
      states.red.streak = 3;
      store.setRocketsForBet(10, states);
      dir.sync(store.getRocketsForBet(10));
      const grid: RocketGrid = [
        ['ROCKET_RED', 'ROCKET_PURPLE', 'ROCKET_RED'],
        ['A', 'A', 'A'],
        ['A', 'A', 'A'],
        ['A', 'A', 'A'],
        ['A', 'A', 'A'],
      ];
      const round = store.processLandedRockets(10, grid, () => 0.9);
      dir.send(round.flyEvents, turbo);
      const onHit = vi.fn();
      const arrival = dir.trails[0].start + dir.trails[0].duration;
      dir.collect(arrival - 0.001, onHit);
      expect(onHit).not.toHaveBeenCalled();
      dir.collect(arrival, onHit);
      expect(dir.thrust).toEqual([0, engineCharge(4), 0]);
      expect(dir.levels).toEqual([1, 2, 1]);
      dir.collect(arrival + 1, onHit);
      dir.collect(arrival + 2, onHit);
      expect(onHit.mock.calls).toEqual([[1], [0], [1]]);
      expect(dir.thrust).toEqual([engineCharge(1), engineCharge(5), 0]);
      const before = dir.thrust.slice();
      dir.sync(round.rocketsSnapshot);
      expect(dir.thrust).toEqual(before);
    },
  );

  it('uses saved values on skip and preview exit, keeping a launched ship hot until bonus exit', () => {
    const dir = new Director();
    const states = createInitialRocketsRecord();
    states.green = { ...states.green, streak: 36, stage: 3 };
    const saved = structuredClone(states);
    dir.sync(states, [], true);
    expect(dir.thrust).toEqual([1, 1, 1]);
    dir.sync(states, ['purple']);
    expect(dir.thrust).toEqual([1, 0, engineCharge(36)]);
    dir.sync(states);
    expect(dir.thrust).toEqual([0, 0, engineCharge(36)]);
    expect(states).toEqual(saved);
  });
});
