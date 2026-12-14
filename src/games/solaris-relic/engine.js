export const ring = [8, 9, 15, 14];
export function rotate(b, dir) {
  const n = b.slice();
  ring.forEach((k, i) => (n[ring[(i + dir + 4) % 4]] = b[k]));
  return n;
}
function clusters(b) {
  const seen = new Set(),
    found = [];
  for (let i = 0; i < 30; i++) {
    if (seen.has(i)) continue;
    const cells = [i];
    seen.add(i);
    for (const k of cells)
      for (const n of [k - 6, k + 6, k % 6 ? k - 1 : -1, k % 6 < 5 ? k + 1 : -1]) {
        if (n >= 0 && n < 30 && !seen.has(n) && b[k] === b[n]) {
          seen.add(n);
          cells.push(n);
        }
      }
    if (cells.length >= 5) found.push(cells);
  }
  return found;
}

// The middle dial's refill stream runs right to left to mirror the authored layout.
const puzzles = [
  {
    seed: 1,
    board: [
      3, 0, 2, 2, 1, 1, 3, 1, 3, 2, 0, 0, 0, 1, 0, 1, 0, 0, 3, 0, 1, 3, 1, 3, 3, 1, 1, 2, 0, 3,
    ],
    reverse: false,
  },
  {
    seed: 7,
    board: [
      1, 3, 1, 2, 2, 2, 0, 1, 0, 1, 2, 3, 1, 0, 3, 2, 1, 3, 3, 0, 3, 1, 1, 1, 1, 0, 2, 2, 3, 3,
    ],
    reverse: true,
  },
  {
    seed: 2,
    board: [
      0, 0, 0, 3, 2, 1, 1, 0, 2, 3, 2, 3, 1, 2, 0, 1, 1, 3, 3, 2, 2, 1, 3, 2, 1, 0, 2, 0, 0, 1,
    ],
    reverse: false,
  },
];
export function resolve(puzzle, direction) {
  let board = rotate(puzzle.board, direction);
  let seed = puzzle.seed;
  const steps = [];
  for (let multiplier = 1; multiplier <= 3; multiplier++) {
    const found = clusters(board);
    if (!found.length) return steps;
    if (found.length !== 1 || multiplier > 2) throw Error('Invalid authored cascade');
    const [hit] = found;
    const next = board.slice(),
      offset = Array(30).fill(0);
    for (let n = 0; n < 6; n++) {
      const col = puzzle.reverse ? 5 - n : n;
      let target = 24 + col;
      for (let i = target; i >= 0; i -= 6) {
        if (hit.includes(i)) continue;
        next[target] = board[i];
        offset[target] = (target - i) / 6;
        target -= 6;
      }
      const depth = 1 + (target - col) / 6;
      for (; target >= 0; target -= 6) {
        seed = (seed * 16807) % 2147483647;
        next[target] = seed % 4;
        offset[target] = depth;
      }
    }
    steps.push({ hit, next, offset, color: board[hit[0]], points: 10 * hit.length * multiplier });
    board = next;
  }
}
export const levels = puzzles.map((p) => ({ b: p.board, l: resolve(p, -1), r: resolve(p, 1) }));
