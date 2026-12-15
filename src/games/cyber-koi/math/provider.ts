import type { KoiOutcomeProvider, KoiSpinOutcome, KoiSpinRequest } from '../types';
import { resolveKoiSpinSync } from './engine';

export interface KoiDemoProviderOptions {
  simulatedLatencyMs?: number;
}

export class KoiDemoOutcomeProvider implements KoiOutcomeProvider {
  public readonly name = 'PULSE Cyber Koi 1024-Ways Engine (RGS-Ready)';
  public readonly isDemo = true;
  private readonly simulatedLatencyMs: number;

  constructor(options: KoiDemoProviderOptions = {}) {
    this.simulatedLatencyMs = options.simulatedLatencyMs ?? 0;
  }

  public async resolveSpin(req: KoiSpinRequest): Promise<KoiSpinOutcome> {
    const outcome = resolveKoiSpinSync(req);
    if (this.simulatedLatencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.simulatedLatencyMs));
    }
    return outcome;
  }
}
