import type { SpinHistoryEntry, WalletProvider } from '../../core/contracts';
import { demo, type OutcomeProvider, type Showcase } from './engine';

// Settle the whole reveal, including every free respin, before starting playback.
export async function playRound(
  wallet: WalletProvider,
  bet: number,
  buy = false,
  show?: Showcase,
  provider: OutcomeProvider = demo,
) {
  const result = await provider.resolveSpin({ bet, buy, show });
  if (show) return result;
  const { win, fee, factor, start } = result;
  const ratio = win / bet;
  const entry: SpinHistoryEntry = {
    id: crypto.randomUUID(),
    gameId: 'cosmic-vault',
    timestamp: Date.now(),
    bet: fee,
    totalWin: win,
    maxMultiplier: factor,
    triggeredFreeSpins: !!start.length,
    winTier:
      ratio >= 50 ? 'EUPHORIA' : ratio >= 15 ? 'MEGA' : ratio >= 5 ? 'BIG' : win ? 'COMBO' : 'NONE',
  };
  const meta = { gameId: entry.gameId, roundId: entry.id };
  await wallet.debit(fee, meta);
  if (win) await wallet.credit(win, meta);
  await wallet.recordSpin?.(entry);
  return result;
}
