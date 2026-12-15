import type {
  SolarisOutcomeProvider,
  SolarisSpinOutcome,
  SolarisSpinRequest,
} from '../types';
import { resolveSolarisSpinSync } from './engine';

export interface SolarisDemoProviderOptions {
  simulatedLatencyMs?: number;
}

export class SolarisDemoOutcomeProvider implements SolarisOutcomeProvider {
  public readonly name = 'PULSE Solaris 6x5 Pay-Anywhere Engine (RGS-Ready)';
  public readonly isDemo = true;
  private readonly simulatedLatencyMs: number;

  constructor(options: SolarisDemoProviderOptions = {}) {
    this.simulatedLatencyMs = options.simulatedLatencyMs ?? 0;
  }

  public async resolveSpin(req: SolarisSpinRequest): Promise<SolarisSpinOutcome> {
    const outcome = resolveSolarisSpinSync(req);
    if (this.simulatedLatencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.simulatedLatencyMs));
    }
    return outcome;
  }
}
