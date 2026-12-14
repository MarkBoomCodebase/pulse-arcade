export const bets = [1, 2, 5, 10, 20, 50, 100, 200];
export const multipliers = [1, 2, 3, 4, 5];
export const opening = [
  3, 0, 2, 2, 1, 1, 3, 1, 3, 2, 0, 0, 0, 1, 0, 1, 0, 0, 3, 0, 1, 3, 1, 3, 3, 1, 1, 2, 0, 3,
];
const draw = (rng: () => number) => Math.floor(rng() * 4);

export function clusters(board: number[]) {
  const seen = new Set();
  const groups = [];
  for (let start = 0; start < 30; start++) {
    if (seen.has(start)) continue;
    const cells = [start];
    seen.add(start);
    for (const i of cells) {
      const neighbors = [i - 6, i + 6, i % 6 === 0 ? -1 : i - 1, i % 6 === 5 ? -1 : i + 1];
      for (const n of neighbors) {
        if (n < 0 || n >= 30 || seen.has(n) || board[n] !== board[start]) continue;
        seen.add(n);
        cells.push(n);
      }
    }
    if (cells.length >= 5) groups.push(cells);
  }
  return groups;
}

function collapse(board: number[], hit: number[], rng: () => number) {
  const removed = new Set(hit);
  const next = board.slice(),
    offset = Array(30).fill(0);
  for (let col = 0; col < 6; col++) {
    let target = col + 24;
    for (let i = target; i >= 0; i -= 6) {
      if (removed.has(i)) continue;
      next[target] = board[i];
      offset[target] = (target - i) / 6;
      target -= 6;
    }
    const depth = 1 + (target - col) / 6;
    for (; target >= 0; target -= 6) {
      next[target] = draw(rng);
      offset[target] = depth;
    }
  }
  return { next, offset };
}

// Gross payouts as hundredths of the bet. Each connected group pays independently.
export const paytable = [18, 28, 40, 65, 90, 140];
export function spin(bet: number, rng = Math.random) {
  if (!bets.includes(bet)) throw new RangeError('Invalid demo bet');
  const initial = Array.from({ length: 30 }, () => draw(rng));
  let board = initial;
  const steps = [];
  let cents = 0;
  // Bound the simulation before a wager is committed if a broken RNG never settles.
  for (let index = 0; index < 64; index++) {
    const groups = clusters(board);
    if (!groups.length) {
      const totalWin = cents / 100;
      const ratio = totalWin / bet;
      const winTier =
        ratio >= 10
          ? 'EUPHORIA'
          : ratio >= 5
            ? 'MEGA'
            : ratio >= 2
              ? 'BIG'
              : ratio > 0
                ? 'COMBO'
                : 'NONE';
      return {
        initial,
        board,
        steps,
        totalWin,
        winTier,
        maxMultiplier: steps.at(-1)?.multiplier ?? 1,
      };
    }
    const multiplier = multipliers[Math.min(index, multipliers.length - 1)];
    const base = groups.reduce((sum, group) => sum + paytable[Math.min(5, group.length - 5)], 0);
    const gain = bet * base * multiplier;
    cents += gain;
    const hit = groups.flat();
    const fall = collapse(board, hit, rng);
    steps.push({ hit, groups, multiplier, gain: gain / 100, ...fall });
    board = fall.next;
  }
  throw Error('Solaris cascade limit exceeded');
}
