export type SymbolId = number;
export const CORE = 6,
  KEY = 7,
  WILD = 8;
export const bets = [1, 2, 5, 10, 20, 50, 100];
export const prizes = [
  { name: 'MINI', count: 8, value: 5 },
  { name: 'MINOR', count: 10, value: 15 },
  { name: 'MAJOR', count: 12, value: 50 },
  { name: 'GRAND', count: 15, value: 200 },
] as const;
export const lines = [
  '11111',
  '00000',
  '22222',
  '01210',
  '21012',
  '00122',
  '22100',
  '10001',
  '12221',
  '01010',
].map((s) => Array.from(s, (row, col) => col + 5 * Number(row)));
export const pays = [
  [0.9, 2, 6],
  [1.1, 3, 8],
  [1.5, 4, 10],
  [1.7, 6, 15],
  [2.7, 8, 22],
  [3.5, 11, 35],
];
export type Random = () => number;
export type Core = { cell: number; value: number; boost: number };
export type Step = { drop?: Core; left: number };
export type Showcase = 'lasers' | 'breach' | 'grand';
export type Hit = { cells: number[]; factor: number };
export const buyCost = 20;
export function evaluate(board: SymbolId[]) {
  const hits: Hit[] = [];
  for (const line of lines) {
    const first = board[line.find((i) => board[i] !== WILD) ?? -1];
    const symbol = first < CORE ? first : 5;
    let n = 0;
    while (n < 5 && (board[line[n]] === WILD || board[line[n]] === symbol)) n++;
    if (n >= 3) hits.push({ cells: line.slice(0, n), factor: pays[symbol][n - 3] });
  }
  return hits;
}
function symbol(r: number): SymbolId {
  return r < 0.17
    ? 0
    : r < 0.33
      ? 1
      : r < 0.48
        ? 2
        : r < 0.62
          ? 3
          : r < 0.745
            ? 4
            : r < 0.845
              ? 5
              : r < 0.94
                ? CORE
                : r < 0.975
                  ? KEY
                  : WILD;
}
export function tierFor(count: number) {
  return prizes.filter((j) => count >= j.count).pop();
}
function createCore(cell: number, rng: Random): Core {
  const v = rng(),
    b = rng();
  return {
    cell,
    value: v < 0.52 ? 0.5 : v < 0.87 ? 1 : v < 0.98 ? 2 : 5,
    boost: b < 0.86 ? 1 : b < 0.95 ? 2 : b < 0.99 ? 3 : b < 0.998 ? 5 : b < 0.9998 ? 10 : 100,
  };
}
export function resolve(bet: number, rng: Random, buy = false, show?: Showcase) {
  const board = Array.from({ length: 15 }, () => symbol(rng()));
  if (show === 'lasers') board.splice(5, 5, 5, 5, WILD, 5, 5);
  if (buy || show === 'grand' || show === 'breach') {
    for (let i = 0; i < 15; i++) board[i] = (i * 5 + Math.floor(i / 5)) % 6;
    for (const cell of [1, 3, 5, 9, 11, 13]) board[cell] = CORE;
  }
  const hits = buy || show === 'grand' || show === 'breach' ? [] : evaluate(board);
  const keys = board.filter((x) => x === KEY).length;
  const cells = board.flatMap((s, i) => (s === CORE || (keys >= 3 && s === KEY) ? [i] : []));
  const triggered = keys >= 3 || cells.length >= 6;
  const start: Core[] = [],
    steps: Step[] = [];
  let vault = 0,
    factor = 1;
  if (triggered) {
    const pool = board.flatMap((_, i) => (cells.includes(i) ? [] : [i]));
    const pick = () => pool.splice(Math.floor(rng() * pool.length), 1)[0];
    while (cells.length < 6) cells.push(pick());
    const add = (cell: number) => {
      const c = createCore(cell, rng);
      if (show === 'grand' && !pool.length) c.boost = 100;
      vault += c.value * c.boost;
      factor = Math.max(factor, c.boost);
      return c;
    };
    for (const i of cells) start.push(add(i));
    let left = 3;
    while (pool.length && left > 0) {
      const lock = show === 'grand' || (show === 'breach' ? steps.length < 4 : rng() < 0.3);
      const drop = lock ? add(pick()) : undefined;
      left = drop ? 3 : left - 1;
      steps.push({ drop, left });
    }
  }
  const count = start.length + steps.filter((s) => s.drop).length;
  const prize = tierFor(count);
  const base = hits.reduce((sum, h) => sum + h.factor, 0);
  const win = Math.round((base + vault + (prize?.value ?? 0)) * bet * 100) / 100;
  return {
    board,
    hits,
    keys,
    start,
    steps,
    prize,
    base,
    vault,
    win,
    factor,
    bet,
    fee: buy ? bet * buyCost : bet,
  };
}
export type Outcome = ReturnType<typeof resolve>;
export interface OutcomeProvider {
  resolveSpin(req: { bet: number; buy?: boolean; show?: Showcase }): Promise<Outcome>;
}
export function seeded(seed: number): Random {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export const demo: OutcomeProvider = {
  async resolveSpin({ bet, buy, show }) {
    if (!bets.includes(bet)) throw new RangeError('Invalid bet');
    return resolve(bet, show ? seeded(74) : Math.random, buy, show);
  },
};
