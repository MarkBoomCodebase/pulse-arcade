import type { OutcomeProvider, SpinOutcome, SpinRequest } from '../types';
import { resolveSpinSync } from './salesTriggers';

export interface DemoOutcomeProviderOptions {
  /**
   * Optional artificial network latency (ms) for previewing async RGS spinner states.
   * Defaults to 0ms for crisp tactile responsiveness and instant automated tests.
   */
  simulatedLatencyMs?: number;
}

/**
 * Local browser-side OutcomeProvider implementing the exact async RGS contract (ADR 0002).
 * Enables standalone browser demos with zero backend setup while remaining 1:1 swappable
 * with an Operator's certified Remote Game Server (RGS).
 */
export class DemoOutcomeProvider implements OutcomeProvider {
  public readonly name = 'PULSE Local Math Engine (RGS-Ready)';
  public readonly isDemo = true;
  private readonly simulatedLatencyMs: number;

  constructor(options: DemoOutcomeProviderOptions = {}) {
    this.simulatedLatencyMs = Math.max(0, options.simulatedLatencyMs ?? 0);
  }

  public async resolveSpin(req: SpinRequest): Promise<SpinOutcome> {
    const outcome = resolveSpinSync(req);
    if (this.simulatedLatencyMs > 0) {
      await new Promise<void>((resolve) =>
        setTimeout(resolve, this.simulatedLatencyMs),
      );
    }
    return outcome;
  }
}

export interface RemoteRgsConfig {
  /** Base URL of the Operator's certified Remote Game Server (e.g. https://rgs.operator.example/v1). */
  readonly endpointUrl: string;
  /** Short-lived session token issued at game launch. */
  readonly sessionToken: string;
  /** Operator game identifier (defaults to 'aetherland-main-stage'). */
  readonly gameCode?: string;
  /** Request timeout in milliseconds (defaults to 8000). */
  readonly timeoutMs?: number;
}

/**
 * Production-shaped Operator RGS adapter template demonstrating how an Operator connects
 * their authoritative Remote Game Server without modifying any UI, reel, or 3D stage code.
 */
export function createRemoteRgsOutcomeProvider(
  config: RemoteRgsConfig,
): OutcomeProvider {
  const gameCode = config.gameCode ?? 'aetherland-main-stage';
  const timeoutMs = config.timeoutMs ?? 8000;

  return {
    name: `Operator RGS (${config.endpointUrl})`,
    isDemo: false,
    async resolveSpin(req: SpinRequest): Promise<SpinOutcome> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(`${config.endpointUrl.replace(/\/$/, '')}/spin`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.sessionToken}`,
            'X-Pulse-Game-Code': gameCode,
          },
          body: JSON.stringify({
            gameCode,
            bet: req.bet,
            isFreeSpin: req.isFreeSpin,
            currentHype: req.currentHype,
            buyFeature: Boolean(req.buyFeature),
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error(`Operator RGS spin rejected (${res.status})`);
        }
        return (await res.json()) as SpinOutcome;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/**
 * Structured reference specification surfaced in the Operator / White-Label Specs modal
 * and developer handoff documentation.
 */
export const RGS_INTEGRATION_SPEC = {
  protocolVersion: '1.0',
  gameCode: 'aetherland-main-stage',
  architectureDecision: 'ADR-0002',
  adapterInterface: 'OutcomeProvider',
  targetRtpRange: '96.2%–97.2% (nominal 96.7%)',
  volatilityProfile: 'Medium-High',
  endpoints: {
    resolveSpin: {
      method: 'POST',
      path: '/v1/rgs/spin',
      authHeader: 'Authorization: Bearer <operator-session-token>',
      idempotencyHeader: 'X-Idempotency-Key: <client-request-uuid>',
      requestSchema: {
        gameCode: 'string ("aetherland-main-stage")',
        bet: 'number (validated against Operator BET_LEVELS)',
        isFreeSpin: 'boolean (authoritatively verified by RGS session state)',
        currentHype: 'number (0..100, authoritatively stored server-side in production)',
        buyFeature: 'boolean (optional VIP Stage Pass @ 75x bet)',
      },
      responseSchema: {
        roundId: 'string (Operator RGS audit round identifier)',
        bet: 'number',
        isFreeSpin: 'boolean',
        initialGrid: 'SymbolId[5][3]',
        finalGrid: 'SymbolId[5][3]',
        cascades: 'CascadeStep[]',
        totalWin: 'number',
        maxMultiplier: 'number',
        winTier: "'NONE' | 'COMBO' | 'BIG' | 'MEGA' | 'EUPHORIA'",
        scatterCount: 'number',
        scatterPositions: 'Array<{ col: number; row: number }>',
        freeSpinsAwarded: 'number',
        hypeBefore: 'number',
        hypeAfter: 'number',
        encoreTriggered: 'boolean',
      },
    },
  },
  productionNotes: [
    'Replace DemoOutcomeProvider with createRemoteRgsOutcomeProvider() at GameModule mount time.',
    'Sales Director forceTrigger parameters are strictly stripped before Operator RGS requests.',
    'Wallet settlement pairs with WalletProvider async debit/credit callbacks or server-side atomic round settlement.',
  ],
} as const;
