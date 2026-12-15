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
  [300, 800, 2500],
  [],
  [180, 450, 1400],
  [140, 350, 900],
  [100, 250, 700],
  [80, 200, 600],
  [50, 120, 350],
  [45, 110, 320],
  [40, 100, 290],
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
    tier: win >= bet * 10 ? 3 : win >= bet * 5 ? 2 : win >= bet * 2 ? 1 : 0,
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
};
export const fresh = (): Wallet => ({
  balance: 10000,
  stake: 10,
  free: 0,
  rounds: 0,
  best: 0,
  board: [...opening],
  last: 0,
});
export function settle(w: Wallet, board: number[]) {
  const fee = w.free ? 0 : w.stake;
  if (w.balance < fee) throw RangeError('Insufficient credits');
  const result = resolve(board, w.stake, w.free > 0);
  return {
    result,
    next: {
      ...w,
      balance: Math.round((w.balance - fee + result.win) * 100) / 100,
      free: Math.max(0, w.free - 1) + result.bonus,
      board,
      rounds: w.rounds + 1,
      best: Math.max(w.best, result.win),
      last: result.win,
    },
  };
}
