import type { SpinHistoryEntry, WalletProvider } from '../../core/contracts';
import type { Round } from './engine';

export async function recordRound(provider: WalletProvider, fee: number, result: Round) {
  const round: SpinHistoryEntry = {
    id: crypto.randomUUID(),
    gameId: 'bangkok-afterdark',
    timestamp: Date.now(),
    bet: fee,
    totalWin: result.win,
    maxMultiplier: result.factor,
    triggeredFreeSpins: result.bonus > 0,
    winTier: result.tier === 3 ? 'EUPHORIA' : result.tier === 2 ? 'MEGA' :
      result.tier === 1 ? 'BIG' : result.win > 0 ? 'COMBO' : 'NONE',
  };
  const meta = { gameId: round.gameId, roundId: round.id };
  if (fee) await provider.debit(fee, meta);
  if (result.win) await provider.credit(result.win, meta);
  await provider.recordSpin?.(round);
  return provider.getBalance();
}
