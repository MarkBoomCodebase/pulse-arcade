import type { WalletProvider } from '../../core/contracts';
import type { RocketRngFn } from '../triple-rocket/math';
import { RocketSession } from '../triple-rocket/RocketSession';

export type { Request } from '../triple-rocket/RocketSession';
export const growthKey = 'pulse_nova_ascent_growth_v1';

export class NovaSession extends RocketSession {
  constructor(wallet: WalletProvider, rng?: RocketRngFn) {
    super(wallet, 'nova-ascent', growthKey, 'pulse_nova_ascent_hold_v1', rng);
  }
}
