import type {
  DriftOutcomeProvider,
  DriftSpinOutcome,
  DriftSpinRequest,
} from '../types';
import { resolveDriftSpinSync } from './salesTriggers';

export interface DriftDemoOutcomeProviderOptions {
  /** Optional simulated network latency (ms) for previewing async RGS states. Defaults to 0. */
  simulatedLatencyMs?: number;
}

/**
 * Local browser-side OutcomeProvider implementing the async Operator RGS contract (ADR 0002)
 * for NEON DRIFT TURBO (PLS-003). Swappable 1:1 with a certified Remote Game Server.
 */
export class DriftDemoOutcomeProvider implements DriftOutcomeProvider {
  public readonly name = 'PULSE Neon Drift Local Math Engine (RGS-Ready)';
  public readonly isDemo = true;
  private readonly simulatedLatencyMs: number;

  constructor(options: DriftDemoOutcomeProviderOptions = {}) {
    this.simulatedLatencyMs = Math.max(0, options.simulatedLatencyMs ?? 0);
  }

  public async resolveSpin(req: DriftSpinRequest): Promise<DriftSpinOutcome> {
    const outcome = resolveDriftSpinSync(req);
    if (this.simulatedLatencyMs > 0) {
      await new Promise<void>((resolve) =>
        setTimeout(resolve, this.simulatedLatencyMs),
      );
    }
    return outcome;
  }
}

export interface DriftRemoteRgsConfig {
  readonly endpointUrl: string;
  readonly sessionToken: string;
  readonly gameCode?: string;
  readonly timeoutMs?: number;
}

/**
 * Production-shaped Operator RGS adapter template for NEON DRIFT TURBO.
 */
export function createDriftRemoteRgsProvider(
  config: DriftRemoteRgsConfig,
): DriftOutcomeProvider {
  const gameCode = config.gameCode ?? 'neon-drift-turbo';
  const timeoutMs = config.timeoutMs ?? 8000;

  return {
    name: `Operator RGS (${config.endpointUrl})`,
    isDemo: false,
    async resolveSpin(req: DriftSpinRequest): Promise<DriftSpinOutcome> {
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
            currentNitro: req.currentNitro,
            currentGearIndex: req.currentGearIndex,
            buyFeature: Boolean(req.buyFeature),
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error(`Operator RGS spin rejected (${res.status})`);
        }
        return (await res.json()) as DriftSpinOutcome;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export const DRIFT_RGS_INTEGRATION_SPEC = {
  protocolVersion: '1.0',
  gameCode: 'neon-drift-turbo',
  catalogCode: 'PLS-003',
  architectureDecision: 'ADR-0002',
  adapterInterface: 'DriftOutcomeProvider',
  gridGeometry: '5x4 (40 Drift Beams)',
  targetRtpRange: '96.0%–97.0% (nominal 96.5%)',
  volatilityProfile: 'High',
  maxMultiplier: 'x50 NITRO (Persistent Apex Checkpoint Free Spins)',
  nitroPassMultiplier: 80,
} as const;
