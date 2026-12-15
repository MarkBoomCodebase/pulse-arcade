import { test } from 'vitest';
import assert from 'node:assert/strict';
import { lines, bets, draw, resolve, settle, fresh } from './engine';
const demo = [6, 2, 7, 4, 2, 1, 8, 0, 3, 5, 2, 6, 7, 2, 8];
const noWin = [1, 2, 4, 3, 5, 6, 4, 7, 8, 4, 7, 8, 4, 7, 8];
test('20 unique paths with five reels', () => {
  assert.equal(new Set(lines.map((row) => row.join(''))).size, 20);
  assert.ok(lines.every((r) => r.length === 5 && r.every((n) => n >= 0 && n <= 2)));
});
test('wild substitutes, highest payout per line and valid demo', () => {
  const r = resolve(demo, 10);
  assert.equal(r.tier, 3);
  assert.equal(r.hits[0].amount, 140);
  assert.equal(r.hits[0].line, 1);
  assert.equal(resolve(noWin, 10).win, 0);
  const streak = resolve([0, 2, 1, 0, 2, 3, 0, 6, 1, 8, 5, 2, 7, 6, 5], 10);
  assert.equal(streak.hits.find((h) => h.line === 0)!.amount, 30);
});
test('bonus uses exactly 5 free rounds, doubles line wins, does not retrigger', () => {
  const masks = [1, 2, 4, 1, 5, 6, 1, 7, 8, 4, 7, 8, 4, 7, 8];
  let w = settle({ ...fresh(), balance: 10 }, masks).next;
  assert.equal(w.free, 5);
  assert.equal(w.balance, 0);
  w = settle(w, masks).next;
  assert.equal(w.free, 4);
  for (let i = 0; i < 4; i++) w = settle(w, demo).next;
  assert.equal(w.free, 0);
  assert.equal(w.balance, 8 * resolve(demo, 10).win);
});
test('invalid stake, low credit and malformed boards are rejected', () => {
  assert.throws(() => resolve(demo, 0));
  assert.throws(() => settle({ ...fresh(), balance: 9.99 }, noWin));
  assert.throws(() => settle(fresh(), [2]));
});
test('consistent reels and accounting over 3000 deterministic rounds', () => {
  let state = 200,
    w = fresh();
  const rng = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const tiers = new Set();
  for (let i = 0; i < 3000; i++) {
    const b = draw(rng);
    for (let j = 0; j < 15; j += 3) assert.equal(new Set(b.slice(j, j + 3)).size, 3);
    const { next, result } = settle(w, b);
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
