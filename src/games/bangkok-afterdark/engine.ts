export const bets = [1, 2, 5, 10, 20, 50, 100, 200];
export const names = ['เสือ', 'ยักษ์', 'ตุ๊กตุ๊ก', 'นวม', 'บัว', 'มะพร้าว', 'A', 'K', 'Q'];
export const lines = [
  '00000',
  '11111',
  '22222',
  '01210',
  '21012',
  '00100',
  '22122',
  '11011',
  '11211',
  '01110',
  '21112',
  '10001',
  '12221',
  '01010',
  '21212',
  '10101',
  '12121',
  '00122',
  '22100',
  '21001',
].map((s) => Array.from(s, Number));
// Amount in hundredths of the total stake, per winning line for 3, 4, 5.
export const rates = [
  [90, 240, 750],
  [],
  [54, 135, 420],
  [42, 105, 270],
  [30, 75, 210],
  [24, 60, 180],
  [15, 36, 105],
  [13, 33, 96],
  [12, 30, 87],
];
const weights = [4, 4, 7, 9, 11, 12, 16, 18, 19];
export const opening = [2, 6, 4, 4, 0, 7, 1, 3, 2, 8, 5, 6, 3, 7, 4];
export type Hit = { line: number; icon: number; cells: number[]; amount: number };
export function draw(rng = Math.random) {
  const board: number[] = [];
  for (let i = 0; i < 5; i++) {
    const pool = [...weights];
    for (let r = 0; r < 3; r++) {
      let n = rng() * pool.reduce((a, b) => a + b);
      const icon = pool.findIndex((w) => (n -= w) < 0);
      if (icon < 0) throw RangeError('Invalid draw');
      board.push(icon);
      pool[icon] = 0;
    }
  }
  return board;
}
export function resolve(board: number[], bet: number, free = false) {
  if (!bets.includes(bet) || board.length !== 15 || board.some((v) => !Number.isInteger(v) || v < 0 || v > 8))
    throw RangeError('Invalid round');
  const hits: Hit[] = [];
  let cents = 0;
  const factor = free ? 2 : 1;
  lines.forEach((rows, line) => {
    const path = rows.map((row, reel) => reel * 3 + row);
    let best = 0,
      symbol = 0,
      count = 0;
    for (let icon = 0; icon < names.length; icon++) {
      if (icon === 1) continue;
      let n = 0;
      while (n < 5 && (board[path[n]] === 0 || board[path[n]] === icon)) n++;
      if (n < 3) continue;
      const rate = rates[icon][n - 3];
      if (rate > best) {
        best = rate;
        symbol = icon;
        count = n;
      }
    }
    if (best) {
      const payout = bet * factor * best;
      cents += payout;
      hits.push({ line, icon: symbol, cells: path.slice(0, count), amount: payout / 100 });
    }
  });
  const masks = board.flatMap((v, i) => (v === 1 ? [i] : []));
  const bonus = !free && masks.length >= 3 ? 5 : 0;
  const win = cents / 100;
  return {
    board,
    win,
    bonus,
    masks,
    hits,
    factor,
    tier: tierFor(win, bet),
  };
}
export type Round = ReturnType<typeof resolve>;
export type Wallet = {
  balance: number;
  stake: number;
  free: number;
  rounds: number;
  best: number;
  board: number[];
  last: number;
  lights: Record<number, number>;
  route?: number[];
};
export const fresh = (): Wallet => ({
  balance: 10000,
  stake: 10,
  free: 0,
  rounds: 0,
  best: 0,
  board: [...opening],
  last: 0,
  lights: {},
});

function tierFor(win: number, bet: number) {
  return win >= bet * 10 ? 3 : win >= bet * 5 ? 2 : win >= bet * 2 ? 1 : 0;
}

export const multipliers = [1, 2, 3, 5];
export const goal = 6;
type Rng = () => number;
export type Stage = { round: Round; removed: number[]; origins: number[] };
export type Sequence = { stages: Stage[]; result: Round };

// Survivors keep their original order. Negative rows are incoming symbols.
function refill(board: number[], removed: number[], rng: Rng) {
  const next: number[] = [], origins: number[] = [];
  for (let col = 0; col < 5; col++) {
    const offset = col * 3;
    const keep = [0, 1, 2].filter(row => !removed.includes(offset + row));
    const pool = [...weights];
    for (const row of keep) pool[board[offset + row]] = 0;
    // Scatter and Tuk Tuk collection are decided on the opening board.
    pool[1] = 0;
    for (let i = keep.length - 3; i < 0; i++) {
      let pick = rng() * pool.reduce((a, b) => a + b);
      const icon = pool.findIndex(w => (pick -= w) < 0);
      if (icon < 0) throw RangeError('Invalid refill');
      next.push(icon);
      origins.push(i);
      pool[icon] = 0;
    }
    for (const row of keep) {
      next.push(board[offset + row]);
      origins.push(row);
    }
  }
  return { next, origins };
}

export function cascade(board: number[], bet: number, free: boolean, rng: Rng = Math.random): Sequence {
  const stages: Stage[] = [];
  let origins: number[] = [], cents = 0, highest = free ? 2 : 1;
  for (const multiplier of multipliers) {
    const round = resolve(board, bet, free);
    if (stages.length) round.bonus = 0;
    round.factor *= multiplier;
    for (const h of round.hits) h.amount = Math.round(h.amount * 100) * multiplier / 100;
    round.win = Math.round(round.win * 100) * multiplier / 100;
    round.tier = tierFor(round.win, bet);
    const removed = [...new Set(round.hits.flatMap(h => h.cells))];
    stages.push({ round, removed, origins });
    if (!removed.length) break;
    highest = round.factor;
    cents += Math.round(round.win * 100);
    if (stages.length === multipliers.length) break;
    ({ next: board, origins } = refill(board, removed, rng));
  }
  const win = cents / 100;
  const result = { ...stages[0].round, board, win, factor: highest, tier: tierFor(win, bet),
    hits: stages.flatMap(s => s.round.hits) };
  return { stages, result };
}

// Three visible lanes. A matching fourth or fifth icon extends the chosen line.
export function makeRoute(rng: Rng = Math.random) {
  const pool = [2, 3, 4, 5, 6, 7, 8];
  const pick = () => pool.splice(Math.floor(rng() * pool.length), 1)[0];
  const pair = [pick(), pick(), pick()];
  const middle = [pick(), pick(), pick()];
  const long = Math.floor(rng() * 3);
  const medium = (long + 1 + Math.floor(rng() * 2)) % 3;
  return [...pair, ...pair, ...middle,
    ...pair.map((icon, i) => i === long || i === medium ? icon : middle[i]),
    ...pair.map((icon, i) => i === long ? icon : middle[i])];
}

export function chooseRoute(w: Wallet, row: number) {
  if (!w.route || ![0, 1, 2].includes(row)) throw RangeError('No route available');
  const board = [...w.route];
  board[6 + row] = 0;
  const round = resolve(board, w.stake);
  const hit = round.hits.find(h => h.line === row);
  if (!hit) throw RangeError('Invalid route');
  const result = { ...round, hits: [hit], win: hit.amount, tier: tierFor(hit.amount, w.stake) };
  const next = { ...w, board, route: undefined, rounds: w.rounds + 1,
    balance: Math.round((w.balance + hit.amount) * 100) / 100,
    best: Math.max(w.best, hit.amount), last: hit.amount };
  return { next, result, stages: [{ round: result, removed: hit.cells, origins: [] }] };
}

export function settle(w: Wallet, board: number[], rng: Rng = Math.random) {
  if (w.route) throw RangeError('Choose a route first');
  const fee = w.free ? 0 : w.stake;
  if (w.balance < fee) throw RangeError('Insufficient credits');
  const sequence = cascade(board, w.stake, w.free > 0, rng);
  const { result } = sequence;
  const lights = (w.lights[w.stake] ?? 0) + (fee ? board.filter(i => i === 2).length : 0);
  const next: Wallet = {
    ...w,
    balance: Math.round((w.balance - fee + result.win) * 100) / 100,
    free: Math.max(0, w.free - 1) + result.bonus,
    board: result.board,
    rounds: w.rounds + 1,
    best: Math.max(w.best, result.win),
    last: result.win,
    lights: { ...w.lights, [w.stake]: lights % goal },
    route: lights >= goal ? makeRoute(rng) : undefined,
  };
  return { ...sequence, next };
}
