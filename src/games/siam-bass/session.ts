import type { WalletProvider } from '../../core/contracts';
import type { RocketRngFn } from '../triple-rocket/math';
import { RocketSession } from '../triple-rocket/RocketSession';

export type { Request } from '../triple-rocket/RocketSession';
export const growthKey = 'pulse_siam_bass_growth_v1';

export class SiamSession extends RocketSession {
  constructor(wallet: WalletProvider, rng?: RocketRngFn) {
    super(wallet, 'siam-bass', growthKey, 'pulse_siam_bass_hold_v1', rng);
  }
}
