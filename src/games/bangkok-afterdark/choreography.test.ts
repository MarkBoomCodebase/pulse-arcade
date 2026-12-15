import { expect, it } from 'vitest';
import { cue, moves } from './choreography';

it('increases the finishing sequence with the win tier and keeps the bonus distinct', () => {
  const clips = (['big','mega','afterdark','bonus'] as const).map(k => moves[k]!);
  expect(clips.map(c => c.hits.length)).toEqual([2,3,4,2]);
  expect(new Set(clips.map(c => c.hits.at(-1)![1])).size).toBe(4);
  for (const name of ['idle','spin','anticipate','escape'] as const) {
    expect(cue(name,.5).amount).toBe(0);
  }
});

it('reaches each contact at the authored time, then returns to a resting pose', () => {
  for (const name of ['small','cross','knee','sweep','big','mega','afterdark','bonus'] as const) {
    const hits=moves[name]!.hits;
    hits.forEach(([at,move], index) => {
      expect(at).toBeGreaterThan(hits[index-1]?.[0] ?? 0);
      expect(cue(name,at)).toMatchObject({index,move,amount:1,phase:0});
    });
    for (const t of [0,1]) expect(cue(name,t).amount).toBe(0);
  }
});
