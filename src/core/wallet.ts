import type {
  SpinHistoryEntry,
  WalletListener,
  WalletProvider,
  WalletSnapshot,
  WalletTransaction,
  WalletTransactionMeta,
  WalletTransactionType,
} from './contracts';

export const DEFAULT_DEMO_BALANCE = 10000;
export const DEFAULT_TOP_UP_AMOUNT = 5000;
export const MAX_SPIN_HISTORY = 50;
export const WALLET_STORAGE_KEY = 'pulse_arcade_virtual_wallet_v1';

interface PersistedWalletState {
  balance: number;
  history: SpinHistoryEntry[];
}

export class InsufficientFundsError extends Error {
  readonly requested: number;
  readonly available: number;

  constructor(requested: number, available: number) {
    super(`Insufficient demo credits: requested ${requested.toFixed(2)}, available ${available.toFixed(2)}`);
    this.name = 'InsufficientFundsError';
    this.requested = requested;
    this.available = available;
  }
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isValidHistoryEntry(item: unknown): item is SpinHistoryEntry {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.gameId === 'string' &&
    typeof candidate.timestamp === 'number' &&
    typeof candidate.bet === 'number' &&
    typeof candidate.totalWin === 'number' &&
    typeof candidate.maxMultiplier === 'number' &&
    typeof candidate.winTier === 'string' &&
    typeof candidate.triggeredFreeSpins === 'boolean'
  );
}

export class LocalDemoWalletProvider implements WalletProvider {
  readonly name = 'PULSE Virtual Wallet (Local Demo)';
  readonly isDemo = true;

  private readonly storageKey: string;
  private readonly initialBalance: number;
  private readonly defaultTopUp: number;
  private balance: number;
  private history: SpinHistoryEntry[];
  private lastTransaction?: WalletTransaction;
  private readonly listeners = new Set<WalletListener>();

  constructor(options?: {
    storageKey?: string;
    initialBalance?: number;
    defaultTopUp?: number;
  }) {
    this.storageKey = options?.storageKey ?? WALLET_STORAGE_KEY;
    this.initialBalance = roundCurrency(options?.initialBalance ?? DEFAULT_DEMO_BALANCE);
    this.defaultTopUp = roundCurrency(options?.defaultTopUp ?? DEFAULT_TOP_UP_AMOUNT);

    const restored = this.loadState();
    this.balance = restored.balance;
    this.history = restored.history;
  }

  private loadState(): PersistedWalletState {
    const storage = getSafeStorage();
    if (!storage) {
      return { balance: this.initialBalance, history: [] };
    }

    try {
      const raw = storage.getItem(this.storageKey);
      if (!raw) {
        return { balance: this.initialBalance, history: [] };
      }

      const parsed = JSON.parse(raw) as Partial<PersistedWalletState>;
      const balance =
        typeof parsed.balance === 'number' && Number.isFinite(parsed.balance) && parsed.balance >= 0
          ? roundCurrency(parsed.balance)
          : this.initialBalance;

      const history = Array.isArray(parsed.history)
        ? parsed.history.filter(isValidHistoryEntry).slice(0, MAX_SPIN_HISTORY)
        : [];

      return { balance, history };
    } catch {
      return { balance: this.initialBalance, history: [] };
    }
  }

  private persist(): void {
    const storage = getSafeStorage();
    if (!storage) return;
    try {
      const payload: PersistedWalletState = {
        balance: this.balance,
        history: this.history.slice(0, MAX_SPIN_HISTORY),
      };
      storage.setItem(this.storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or privacy-mode write errors gracefully.
    }
  }

  private createSnapshot(): WalletSnapshot {
    return {
      balance: this.balance,
      history: [...this.history],
      lastTransaction: this.lastTransaction,
    };
  }

  private emit(): void {
    const snapshot = this.createSnapshot();
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch {
        // Keep other subscribers healthy if one callback fails.
      }
    }
  }

  private buildTransaction(
    type: WalletTransactionType,
    amount: number,
    meta?: WalletTransactionMeta,
  ): WalletTransaction {
    return {
      id: createId(`tx_${type}`),
      type,
      amount: roundCurrency(amount),
      balanceAfter: this.balance,
      timestamp: Date.now(),
      meta,
    };
  }

  getSnapshot(): WalletSnapshot {
    return this.createSnapshot();
  }

  async getBalance(): Promise<number> {
    return this.balance;
  }

  async debit(amount: number, meta?: WalletTransactionMeta): Promise<WalletTransaction> {
    const normalized = roundCurrency(amount);
    if (!Number.isFinite(normalized) || normalized < 0) {
      throw new Error(`Invalid debit amount: ${amount}`);
    }
    if (normalized > this.balance) {
      throw new InsufficientFundsError(normalized, this.balance);
    }

    this.balance = roundCurrency(this.balance - normalized);
    const tx = this.buildTransaction('debit', normalized, meta);
    this.lastTransaction = tx;
    this.persist();
    this.emit();
    return tx;
  }

  async credit(amount: number, meta?: WalletTransactionMeta): Promise<WalletTransaction> {
    const normalized = roundCurrency(amount);
    if (!Number.isFinite(normalized) || normalized < 0) {
      throw new Error(`Invalid credit amount: ${amount}`);
    }

    this.balance = roundCurrency(this.balance + normalized);
    const tx = this.buildTransaction('credit', normalized, meta);
    this.lastTransaction = tx;
    this.persist();
    this.emit();
    return tx;
  }

  async topUpDemo(amount: number = this.defaultTopUp): Promise<WalletTransaction> {
    const normalized = roundCurrency(amount);
    if (!Number.isFinite(normalized) || normalized <= 0) {
      throw new Error(`Invalid demo top-up amount: ${amount}`);
    }

    this.balance = roundCurrency(this.balance + normalized);
    const tx = this.buildTransaction('topup', normalized, { reason: 'demo-top-up' });
    this.lastTransaction = tx;
    this.persist();
    this.emit();
    return tx;
  }

  async resetDemo(balance: number = this.initialBalance): Promise<WalletTransaction> {
    const normalized = roundCurrency(balance);
    if (!Number.isFinite(normalized) || normalized < 0) {
      throw new Error(`Invalid reset balance: ${balance}`);
    }

    this.balance = normalized;
    const tx = this.buildTransaction('reset', normalized, { reason: 'demo-reset' });
    this.lastTransaction = tx;
    this.persist();
    this.emit();
    return tx;
  }

  // Commit balance and history together before the reels animate. A repeated
  // callback for this round must not change either one a second time.
  settleDemoSpin(entry: SpinHistoryEntry): WalletSnapshot {
    if (!entry.id || !Number.isFinite(entry.bet) || entry.bet <= 0 ||
        !Number.isFinite(entry.totalWin) || entry.totalWin < 0) {
      throw new Error('Invalid spin');
    }
    if (this.history.some((item) => item.id === entry.id)) return this.getSnapshot();
    if (entry.bet > this.balance) throw new InsufficientFundsError(entry.bet, this.balance);
    const { id, gameId, bet, totalWin, winTier, maxMultiplier } = entry;
    this.balance = roundCurrency(this.balance - bet + totalWin);
    const net = roundCurrency(totalWin - bet);
    this.lastTransaction = this.buildTransaction(net >= 0 ? 'credit' : 'debit', Math.abs(net), {
      gameId, roundId: id, bet, totalWin, winTier, maxMultiplier,
    });
    this.appendSpin(entry);
    this.persist();
    this.emit();
    return this.getSnapshot();
  }

  private appendSpin(entry: SpinHistoryEntry): void {
    const sanitized: SpinHistoryEntry = {
      id: entry.id || createId('spin'),
      gameId: entry.gameId,
      timestamp: entry.timestamp || Date.now(),
      bet: roundCurrency(entry.bet),
      totalWin: roundCurrency(entry.totalWin),
      maxMultiplier: entry.maxMultiplier,
      winTier: entry.winTier,
      triggeredFreeSpins: Boolean(entry.triggeredFreeSpins),
    };

    const filtered = this.history.filter((item) => item.id !== sanitized.id);
    this.history = [sanitized, ...filtered].slice(0, MAX_SPIN_HISTORY);
  }

  async recordSpin(entry: SpinHistoryEntry): Promise<SpinHistoryEntry[]> {
    this.appendSpin(entry);
    this.persist();
    this.emit();
    return [...this.history];
  }

  async getHistory(): Promise<SpinHistoryEntry[]> {
    return [...this.history];
  }

  subscribe(fn: WalletListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
}

export function createDemoWallet(options?: {
  storageKey?: string;
  initialBalance?: number;
  defaultTopUp?: number;
}): LocalDemoWalletProvider {
  return new LocalDemoWalletProvider(options);
}

export const demoWallet = new LocalDemoWalletProvider();
