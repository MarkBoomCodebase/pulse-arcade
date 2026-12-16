import type { WalletProvider } from '../../core/contracts';
import {
  PerceivedGrowthRocketStore,
  TripleRocketOutcomeProvider,
  getBuyPassCost,
  roundRocketCurrency,
  classifyRocketWinTier,
  BET_LEVELS,
  type RocketRngFn,
  type RocketBuyPassTier,
  type RocketDirectorTrigger,
  type HoldAndWinState,
  type TripleRocketBaseOutcome,
} from './math';

export type Request = { buy?: RocketBuyPassTier; cue?: RocketDirectorTrigger; idempotencyKey?: string };
interface Round {
  cost: number;
  base: number;
  hold: HoldAndWinState;
}

// Persist only paid bonus rounds. A Director performance has its own RNG and scratch store.
function resume(pendingKey: string): Round | null {
  try {
    const r = JSON.parse(localStorage.getItem(pendingKey) ?? 'null');
    const h = r?.hold;
    return h && BET_LEVELS.includes(h.bet) && h.cells?.length === 5 && (h.active || h.pendingWheelSpins > 0)
      ? r
      : null;
  } catch {
    return null;
  }
}

export class RocketSession {
  private readonly pendingKey: string;
  readonly growth: PerceivedGrowthRocketStore;
  private readonly provider: TripleRocketOutcomeProvider;
  private preview?: TripleRocketOutcomeProvider;
  private round: Round | null;
  private locked = false;
  private readonly spins = new Map<string, Promise<TripleRocketBaseOutcome>>();
  private saved: boolean;

  constructor(
    private wallet: WalletProvider,
    private readonly gameId: string,
    growthKey: string,
    pendingKey: string,
    rng?: RocketRngFn,
  ) {
    this.pendingKey = pendingKey;
    this.growth = new PerceivedGrowthRocketStore({ storageKey: growthKey });
    this.round = resume(pendingKey);
    this.saved = !!this.round;
    this.provider = new TripleRocketOutcomeProvider(rng);
  }

  get hold() {
    return this.round?.hold ?? null;
  }
  get currentWin() {
    return (this.round?.base ?? 0) + (this.hold?.totalBonusMult ?? 0) * (this.hold?.bet ?? 0);
  }
  get demo() {
    return !!this.preview;
  }

  private remember() {
    if (this.preview) return;
    try {
      if (this.round) localStorage.setItem(this.pendingKey, JSON.stringify(this.round));
      else localStorage.removeItem(this.pendingKey);
      this.saved = !!this.round;
    } catch {
      /* In-memory play is still available if storage is restricted. */
    }
  }

  private async exclusive<T>(fn: () => Promise<T>) {
    if (this.locked) throw Error('Round in progress');
    if (this.saved && this.round) {
      const old = this.round.hold;
      const latest = resume(this.pendingKey)?.hold;
      if (
        !latest ||
        latest.roundId !== old.roundId ||
        latest.stepCount !== old.stepCount ||
        latest.pendingWheelSpins !== old.pendingWheelSpins
      ) {
        throw Error('This round has already advanced');
      }
    }
    this.locked = true;
    try {
      return await fn();
    } finally {
      this.locked = false;
    }
  }

  private async settle(roundId: string, bet: number, cost: number, base: number, bonus: number) {
    const totalWin = roundRocketCurrency(base + bonus);
    if (bonus > 0)
      await this.wallet.credit(bonus, { gameId: this.gameId, roundId, reason: 'hold-win', totalWin });
    await this.wallet.recordSpin?.({
      id: roundId,
      gameId: this.gameId,
      bet: cost,
      totalWin,
      timestamp: Date.now(),
      maxMultiplier: totalWin / bet,
      winTier: classifyRocketWinTier(totalWin, bet),
      triggeredFreeSpins: false,
    });
  }

  start(bet: number, request: Request = {}) {
    const key = request.idempotencyKey;
    const previous = key && this.spins.get(key);
    if (previous) return previous;
    const spin = this.exclusive(async () => {
      if (this.round || !BET_LEVELS.some((v) => v === bet) || (request.buy && request.cue))
        throw Error('Invalid round');
      const cost = request.buy ? getBuyPassCost(bet, request.buy) : bet;
      this.preview = request.cue ? new TripleRocketOutcomeProvider() : undefined;
      if (!this.preview)
        await this.wallet.debit(cost, { gameId: this.gameId, bet: cost, reason: request.buy ?? 'spin' });
      const outcome = request.buy
        ? this.provider.buyPass(bet, request.buy, this.growth)
        : (this.preview ?? this.provider).spinBase(
            bet,
            this.preview ? new PerceivedGrowthRocketStore({ persist: false }) : this.growth,
            request.cue,
          );
      const { roundId, baseWin, holdAndWinInit } = outcome;
      if (!this.preview && baseWin)
        await this.wallet.credit(baseWin, { gameId: this.gameId, roundId, reason: 'base-win' });
      if (holdAndWinInit) {
        this.round = { cost, base: baseWin, hold: holdAndWinInit };
        this.remember();
      } else if (!this.preview) await this.settle(roundId, bet, cost, baseWin, 0);
      return outcome;
    });
    if (key) {
      if (this.spins.size >= 50) this.spins.delete(this.spins.keys().next().value!);
      this.spins.set(key, spin);
      void spin.catch(() => this.spins.delete(key));
    }
    return spin;
  }

  private async advance(hold: HoldAndWinState) {
    const prev = this.round!;
    const total = roundRocketCurrency(prev.base + hold.bet * hold.totalBonusMult);
    if (hold.active || hold.pendingWheelSpins) this.round = { ...prev, hold };
    else {
      if (!this.preview)
        await this.settle(
          hold.roundId,
          hold.bet,
          prev.cost,
          prev.base,
          roundRocketCurrency(hold.bet * hold.totalBonusMult),
        );
      this.round = null;
    }
    this.remember();
    return total;
  }

  respin() {
    return this.exclusive(async () => {
      const h = this.hold;
      if (!h?.active || h.pendingWheelSpins) throw Error('No respin available');
      const step = (this.preview ?? this.provider).stepHoldRespin(h);
      return { step, total: await this.advance(step.state) };
    });
  }

  wheel() {
    return this.exclusive(async () => {
      const h = this.hold;
      if (!h || h.pendingWheelSpins < 1) throw Error('No wheel available');
      const result = (this.preview ?? this.provider).spinWheel(h);
      return { result, total: await this.advance(result.state) };
    });
  }
}
