import type { ComponentType } from 'react';
import type { WinTier } from '../games/aetherland/types';

export type Locale = 'en' | 'th';

export type WalletTransactionType = 'debit' | 'credit' | 'topup' | 'reset';

export interface WalletTransactionMeta {
  gameId?: string;
  roundId?: string;
  reason?: string;
  bet?: number;
  totalWin?: number;
  maxMultiplier?: number;
  winTier?: WinTier;
  triggeredFreeSpins?: boolean;
}

export interface WalletTransaction {
  id: string;
  type: WalletTransactionType;
  amount: number;
  balanceAfter: number;
  timestamp: number;
  meta?: WalletTransactionMeta;
}

export interface SpinHistoryEntry {
  id: string;
  gameId: string;
  timestamp: number;
  bet: number;
  totalWin: number;
  maxMultiplier: number;
  winTier: WinTier;
  triggeredFreeSpins: boolean;
}

export interface WalletSnapshot {
  balance: number;
  history: SpinHistoryEntry[];
  lastTransaction?: WalletTransaction;
}

export type WalletListener = (snapshot: WalletSnapshot) => void;

export interface WalletProvider {
  readonly name: string;
  readonly isDemo: boolean;
  getBalance(): Promise<number>;
  debit(amount: number, meta?: WalletTransactionMeta): Promise<WalletTransaction>;
  credit(amount: number, meta?: WalletTransactionMeta): Promise<WalletTransaction>;
  topUpDemo(amount?: number): Promise<WalletTransaction>;
  resetDemo?(balance?: number): Promise<WalletTransaction>;
  recordSpin?(entry: SpinHistoryEntry): Promise<SpinHistoryEntry[]>;
  getHistory(): Promise<SpinHistoryEntry[]>;
  getSnapshot?(): WalletSnapshot;
  subscribe(fn: WalletListener): () => void;
}

export type GameCatalogStatus = 'live' | 'coming_soon';

export type GameCategory = 'festival' | 'racing' | 'holiday' | 'fantasy' | 'cyber';

export interface GameCatalogEntry {
  id: string;
  code: string;
  status: GameCatalogStatus;
  category: GameCategory;
  isWebgl3d?: boolean;
  title: string;
  subtitle: string;
  subtitleTh?: string;
  rtp: string;
  volatility: string;
  volatilityTh?: string;
  grid: string;
  paylines: string;
  maxMultiplier: string;
  accentColor: string;
  thumbnail: string;
  features: string[];
  featuresTh?: string[];
  descriptionEn: string;
  descriptionTh: string;
  bpm?: number;
  routePath?: string;
  externalUrl?: string;
}

export type GameLaunchMode = 'hub-preview' | 'standalone';

export interface GameModuleProps {
  wallet: WalletProvider;
  locale: Locale;
  onExitToHub: () => void;
  mode: GameLaunchMode;
  onLaunchStandalone?: () => void;
  onLocaleChange?: (locale: Locale) => void;
  onOpenHistory?: () => void;
  onOpenOperatorSpecs?: () => void;
}

export interface GameModule {
  readonly id: string;
  readonly catalog: GameCatalogEntry;
  readonly Component: ComponentType<GameModuleProps>;
}
