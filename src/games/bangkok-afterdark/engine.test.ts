import { test } from 'vitest';
import assert from 'node:assert/strict';
import { lines, bets, draw, chooseRoute, makeRoute, cascade, resolve, settle, fresh } from './engine';
const demo = [6, 2, 7, 4, 2, 1, 8, 0, 3, 5, 2, 6, 7, 2, 8];
const noWin = [1, 2, 4, 3, 5, 6, 4, 7, 8, 4, 7, 8, 4, 7, 8];
test('20 unique paths with five reels', () => {
  assert.equal(new Set(lines.map((row) => row.join(''))).size, 20);
  assert.ok(lines.every((r) => r.length === 5 && r.every((n) => n >= 0 && n <= 2)));
});
test('wild substitutes, highest payout per line and valid demo', () => {
  const r = resolve(demo, 10);
  assert.equal(r.tier, 1);
  assert.equal(r.hits[0].amount, 42);
  assert.equal(r.hits[0].line, 1);
  assert.equal(resolve(noWin, 10).win, 0);
  const streak = resolve([0, 2, 1, 0, 2, 3, 0, 6, 1, 8, 5, 2, 7, 6, 5], 10);
  assert.equal(streak.hits.find((h) => h.line === 0)!.amount, 9);
});
test('bonus uses exactly 5 free rounds, doubles line wins, does not retrigger', () => {
  const masks = [1, 2, 4, 1, 5, 6, 1, 7, 8, 4, 7, 8, 4, 7, 8];
  let w = settle({ ...fresh(), balance: 10 }, masks).next;
  assert.equal(w.free, 5);
  assert.equal(w.balance, 0);
  w = settle(w, masks).next;
  assert.equal(w.free, 4);
  const once = cascade(demo, 10, false, () => .73);
  for (let i = 0; i < 4; i++) w = settle(w, demo, () => .73).next;
  assert.equal(w.free, 0);
  assert.equal(w.balance, Math.round(800 * once.result.win) / 100);
});
test('invalid stake, low credit and malformed boards are rejected', () => {
  assert.throws(() => resolve(demo, 0));
  assert.throws(() => settle({ ...fresh(), balance: 9.99 }, noWin));
  assert.throws(() => settle(fresh(), [2]));
});
test('consistent reels and accounting over 3000 deterministic rounds', () => {
  let state = 200,
    w = { ...fresh(), balance: 100000 };
  const rng = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const tiers = new Set();
  for (let i = 0; i < 3000; i++) {
    if (w.route) w = chooseRoute(w, i % 3).next;
    const b = draw(rng);
    for (let j = 0; j < 15; j += 3) assert.equal(new Set(b.slice(j, j + 3)).size, 3);
    const { next, result, stages } = settle(w, b, rng);
    assert.equal(next.board, stages.at(-1)!.round.board);
    assert.ok(stages.length <= 4);
    for (const [index, s] of stages.entries()) {
      if (!index) continue;
      assert.equal(s.round.bonus, 0);
      for (const [i, row] of s.origins.entries()) {
        if (row < 0) continue;
        const source = i - i % 3 + row;
        assert.ok(!stages[index-1].removed.includes(source));
        assert.equal(s.round.board[i], stages[index-1].round.board[source]);
      }
    }
    assert.equal(
      Math.round(next.balance * 100),
      Math.round((w.balance - (w.free ? 0 : w.stake) + result.win) * 100),
    );
    assert.equal(
      Math.round(result.win * 100),
      result.hits.reduce((s, h) => s + Math.round(h.amount * 100), 0),
    );
    assert.ok(bets.includes(next.stake));
    tiers.add(result.tier);
    w = next;
  }
  assert.equal(tiers.size, 4);
});

test('preview chain has four real wins, free spins double each link', () => {
  const sample = (free: boolean) => {
    let seed = 835;
    const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    return cascade(draw(rng), 10, free, rng);
  };
  const base = sample(false), night = sample(true);
  assert.deepEqual(base.stages.map(s => s.round.factor), [1,2,3,5]);
  assert.deepEqual(night.stages.map(s => s.round.factor), [2,4,6,10]);
  assert.equal(base.result.win, 111.8);
  assert.equal(night.result.win, 223.6);
});
test('lanes persist across reload, pay exactly one line once and preserve free spins', () => {
  const w = { ...fresh(), lights: { 10: 5, 20: 1 } };
  const r = settle(w, [1,2,4,1,2,6,1,7,8,4,7,8,4,7,8], () => .37);
  const saved = JSON.parse(JSON.stringify(r.next));
  assert.equal(saved.free, 5);
  assert.deepEqual(saved.lights, { 10: 1, 20: 1 });
  assert.throws(() => settle(saved, demo));
  assert.throws(() => chooseRoute(saved, -1));
  const sizes = [0,1,2].map(row => {
    const { next, result } = chooseRoute(saved, row);
    assert.equal(next.free, 5);
    assert.equal(next.balance, saved.balance + result.win);
    assert.equal(result.hits.length, 1);
    assert.equal(result.hits[0].line, row);
    assert.throws(() => chooseRoute(next,row));
    return result.hits[0].cells.length;
  });
  assert.deepEqual(sizes.sort(), [3,4,5]);
  assert.equal(makeRoute().length, 15);
});
