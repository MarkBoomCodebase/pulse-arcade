import type {
  ActiveFreeSpinsState,
  GuardianId,
  GuardianVaultState,
  TrinityOutcomeProvider,
  TrinityPersistedState,
  TrinitySpinOutcome,
  TrinitySpinRequest,
} from '../types';
import { executeTrinitySpin } from './engine';
import {
  TRINITY_STATE_STORAGE_KEY,
  TrinityStateManager,
  type TrinityStateManagerOptions,
} from './stateManager';

export interface TrinityDemoOutcomeProviderOptions
  extends TrinityStateManagerOptions {
  /** Optional simulated async RGS latency in milliseconds (default 0 for instant response). */
  readonly simulatedLatencyMs?: number;
}

/**
 * Local browser-side server-authoritative OutcomeProvider for GOLDEN TRINITY FORTUNE (PLS-008).
 * Implements per-bet isolated vault persistence (ADR-0005), idempotency replay protection,
 * and mid-bonus crash recovery behind the exact async RGS contract (ADR-0002).
 */
export class TrinityDemoOutcomeProvider implements TrinityOutcomeProvider {
  public readonly name = 'PULSE Golden Trinity Local Engine (RGS-Ready)';
  public readonly isDemo = true;
  private readonly stateManager: TrinityStateManager;
  private readonly simulatedLatencyMs: number;

  constructor(options: TrinityDemoOutcomeProviderOptions = {}) {
    this.stateManager = new TrinityStateManager(options);
    this.simulatedLatencyMs = Math.max(0, options.simulatedLatencyMs ?? 0);
  }

  public getVaultsForBet(bet: number): Record<GuardianId, GuardianVaultState> {
    return this.stateManager.getVaultsForBet(bet);
  }

  public getActiveFreeSpins(): ActiveFreeSpinsState | null {
    return this.stateManager.getActiveFreeSpins();
  }

  public getPersistedState(): TrinityPersistedState {
    return this.stateManager.getSnapshot();
  }

  public resetState(): void {
    this.stateManager.reset();
  }

  /** Helper for unit tests / QA to seed per-bet vault states explicitly. */
  public setVaultsForBet(
    bet: number,
    vaults: Record<GuardianId, GuardianVaultState>,
  ): void {
    this.stateManager.setVaultsForBet(bet, vaults);
  }

  public async resolveSpin(
    req: TrinitySpinRequest,
  ): Promise<TrinitySpinOutcome> {
    // 1. Idempotency replay protection: identical key returns exact cached outcome with ZERO double mutation.
    if (req.idempotencyKey) {
      const cached = this.stateManager.getCachedOutcome(req.idempotencyKey);
      if (cached) {
        return cached;
      }
    }

    // 2. Read authoritative per-bet vaults and any ongoing Free Spins recovery state.
    const currentVaults = this.stateManager.getVaultsForBet(req.bet);
    const currentFreeSpins = this.stateManager.getActiveFreeSpins();

    // 3. Resolve spin atomically.
    const outcome = executeTrinitySpin({
      request: req,
      currentVaults,
      currentFreeSpins,
    });

    // 4. Commit vaults + activeFreeSpins + idempotency cache atomically before returning.
    this.stateManager.commitAtomicSpinResult({
      bet: req.bet,
      vaultsAfter: outcome.guardiansAfter,
      activeFreeSpinsAfter: outcome.activeFreeSpinsAfter,
      outcome,
    });

    if (this.simulatedLatencyMs > 0) {
      await new Promise<void>((resolve) =>
        setTimeout(resolve, this.simulatedLatencyMs),
      );
    }

    return outcome;
  }
}

export interface TrinityRemoteRgsConfig {
  readonly endpointUrl: string;
  readonly sessionToken: string;
  readonly gameCode?: string;
  readonly timeoutMs?: number;
}

/**
 * Production-shaped Operator RGS adapter template for GOLDEN TRINITY FORTUNE (PLS-008).
 * Passes `idempotencyKey` via HTTP header and receives authoritative `guardiansAfter`
 * + `activeFreeSpinsAfter` snapshots from the Operator's backend RGS.
 */
export function createRemoteTrinityRgsProvider(
  config: TrinityRemoteRgsConfig,
): TrinityOutcomeProvider {
  const gameCode = config.gameCode ?? 'golden-trinity-fortune';
  const timeoutMs = config.timeoutMs ?? 8000;
  const cacheManager = new TrinityStateManager({ persist: false });

  return {
    name: `Operator RGS (${config.endpointUrl})`,
    isDemo: false,
    getVaultsForBet(bet: number) {
      return cacheManager.getVaultsForBet(bet);
    },
    getActiveFreeSpins() {
      return cacheManager.getActiveFreeSpins();
    },
    getPersistedState() {
      return cacheManager.getSnapshot();
    },
    resetState() {
      cacheManager.reset();
    },
    async resolveSpin(req: TrinitySpinRequest): Promise<TrinitySpinOutcome> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.sessionToken}`,
          'X-Pulse-Game-Code': gameCode,
        };
        if (req.idempotencyKey) {
          headers['X-Idempotency-Key'] = req.idempotencyKey;
        }
        const res = await fetch(`${config.endpointUrl.replace(/\/$/, '')}/spin`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            gameCode,
            bet: req.bet,
            isFreeSpin: Boolean(req.isFreeSpin),
            anteBet: Boolean(req.anteBet),
            buyFeature: Boolean(req.buyFeature),
            idempotencyKey: req.idempotencyKey,
          }),
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`Operator RGS spin rejected (${res.status})`);
        }
        const outcome = (await res.json()) as TrinitySpinOutcome;
        cacheManager.commitAtomicSpinResult({
          bet: outcome.bet,
          vaultsAfter: outcome.guardiansAfter,
          activeFreeSpinsAfter: outcome.activeFreeSpinsAfter,
          outcome,
        });
        return outcome;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export const TRINITY_RGS_INTEGRATION_SPEC = {
  protocolVersion: '1.0',
  gameCode: 'golden-trinity-fortune',
  catalogCode: 'PLS-008',
  architectureDecisions: ['ADR-0002', 'ADR-0005'],
  adapterInterface: 'TrinityOutcomeProvider',
  storageKey: TRINITY_STATE_STORAGE_KEY,
  gridGeometry: '5x3 (243 Ways)',
  targetRtpRange: '95.5%–97.0% (nominal 96.3%)',
  hardWinCap: '10,000x Bet',
  guardianTargets: {
    guardian_gold: 15,
    guardian_jade: 12,
    guardian_crimson: 18,
  },
  features: [
    'Per-Bet Isolated Vault Persistence (vaultsByBet[betLevel])',
    'Honest Fixed-Threshold Collection with Surplus Carryover & Selective Reset',
    'Idempotency Key Replay Protection & Mid-Bonus Free Spins Crash Recovery',
    'Independent RNG Per Spin (Zero Loss-Streak or Balance Manipulation)',
  ],
} as const;
