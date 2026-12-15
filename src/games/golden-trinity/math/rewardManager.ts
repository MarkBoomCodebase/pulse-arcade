import type {
  GuardianId,
  JackpotAward,
  JackpotTier,
  PendingGuardianReward,
} from '../types';
import {
  TRINITY_HARD_WIN_CAP_MULTIPLIER,
  roundTrinityCurrency,
} from './paytable';

export type TrinityRngFn = () => number;

/** Fixed-multiplier 4-Tier Jackpots scaled linearly to the active base bet. */
export const JACKPOT_MULTIPLIERS: Readonly<Record<JackpotTier, number>> = {
  MINI: 20,
  MINOR: 50,
  MAJOR: 250,
  GRAND: 5000,
};

/** Instant coin payout per COL_GOLD symbol landed during Gold-enhanced Free Spins (Gold+Jade / Triple Trinity). */
export const GOLD_COIN_FS_BONUS_MULTIPLIER = 2;

export interface GoldVaultOddsEntry {
  readonly id: string;
  readonly labelEn: string;
  readonly labelTh: string;
  readonly multiplier: number;
  readonly jackpotTier: JackpotTier | null;
  /** Probability weight in basis points (total = 10,000 = 100.00%). */
  readonly weightBps: number;
  /** Exact probability percentage displayed transparently in the Rules Modal. */
  readonly probabilityPct: number;
}

/**
 * Transparent Imperial Coin Vault probability table (Gold Sovereign Solo / Dual Vault).
 * Total weight = 10,000 bps (100.00%); exact EV = 27.9875x Bet.
 */
export const GOLD_VAULT_ODDS: readonly GoldVaultOddsEntry[] = [
  {
    id: 'coins_15x',
    labelEn: 'Imperial Coins 15×',
    labelTh: 'เหรียญจักรพรรดิ 15×',
    multiplier: 15,
    jackpotTier: null,
    weightBps: 4600,
    probabilityPct: 46.0,
  },
  {
    id: 'jp_mini',
    labelEn: 'MINI Jackpot 20×',
    labelTh: 'แจ็คพอต MINI 20×',
    multiplier: 20,
    jackpotTier: 'MINI',
    weightBps: 2200,
    probabilityPct: 22.0,
  },
  {
    id: 'coins_25x',
    labelEn: 'Imperial Coins 25×',
    labelTh: 'เหรียญจักรพรรดิ 25×',
    multiplier: 25,
    jackpotTier: null,
    weightBps: 1400,
    probabilityPct: 14.0,
  },
  {
    id: 'coins_40x',
    labelEn: 'Imperial Coins 40×',
    labelTh: 'เหรียญจักรพรรดิ 40×',
    multiplier: 40,
    jackpotTier: null,
    weightBps: 900,
    probabilityPct: 9.0,
  },
  {
    id: 'jp_minor',
    labelEn: 'MINOR Jackpot 50×',
    labelTh: 'แจ็คพอต MINOR 50×',
    multiplier: 50,
    jackpotTier: 'MINOR',
    weightBps: 550,
    probabilityPct: 5.5,
  },
  {
    id: 'coins_75x',
    labelEn: 'Imperial Coins 75×',
    labelTh: 'เหรียญจักรพรรดิ 75×',
    multiplier: 75,
    jackpotTier: null,
    weightBps: 245,
    probabilityPct: 2.45,
  },
  {
    id: 'jp_major',
    labelEn: 'MAJOR Jackpot 250×',
    labelTh: 'แจ็คพอต MAJOR 250×',
    multiplier: 250,
    jackpotTier: 'MAJOR',
    weightBps: 100,
    probabilityPct: 1.0,
  },
  {
    id: 'jp_grand',
    labelEn: 'GRAND Jackpot 5,000×',
    labelTh: 'แจ็คพอต GRAND 5,000×',
    multiplier: 5000,
    jackpotTier: 'GRAND',
    weightBps: 5,
    probabilityPct: 0.05,
  },
] as const;

/**
 * Triple Trinity Super Bonus Grand Vault odds (guaranteed >= MINOR 50x up to GRAND 5,000x!).
 * Total weight = 10,000 bps (100.00%).
 */
export const TRIPLE_TRINITY_VAULT_ODDS: readonly GoldVaultOddsEntry[] = [
  {
    id: 'trinity_minor',
    labelEn: 'MINOR Jackpot 50×',
    labelTh: 'แจ็คพอต MINOR 50×',
    multiplier: 50,
    jackpotTier: 'MINOR',
    weightBps: 6800,
    probabilityPct: 68.0,
  },
  {
    id: 'trinity_surge_75x',
    labelEn: 'Sovereign Surge 75×',
    labelTh: 'คลังสวรรค์ 75×',
    multiplier: 75,
    jackpotTier: null,
    weightBps: 2200,
    probabilityPct: 22.0,
  },
  {
    id: 'trinity_major',
    labelEn: 'MAJOR Jackpot 250×',
    labelTh: 'แจ็คพอต MAJOR 250×',
    multiplier: 250,
    jackpotTier: 'MAJOR',
    weightBps: 950,
    probabilityPct: 9.5,
  },
  {
    id: 'trinity_grand',
    labelEn: 'GRAND Jackpot 5,000×',
    labelTh: 'แจ็คพอต GRAND 5,000×',
    multiplier: 5000,
    jackpotTier: 'GRAND',
    weightBps: 50,
    probabilityPct: 0.5,
  },
] as const;

export interface WeightedMultiplierOption {
  readonly multiplier: number;
  readonly weight: number;
}

/** Crimson Overdrive per-spin multiplier distribution (x3 / x5 / x8 / x10). */
export const CRIMSON_MULTIPLIER_TABLE: readonly WeightedMultiplierOption[] = [
  { multiplier: 3, weight: 45 },
  { multiplier: 5, weight: 30 },
  { multiplier: 8, weight: 17 },
  { multiplier: 10, weight: 8 },
] as const;

/** Triple Trinity Super Bonus per-spin multiplier distribution (x3 / x5 / x8 / x10 / x15). */
export const TRINITY_MULTIPLIER_TABLE: readonly WeightedMultiplierOption[] = [
  { multiplier: 3, weight: 30 },
  { multiplier: 5, weight: 30 },
  { multiplier: 8, weight: 20 },
  { multiplier: 10, weight: 12 },
  { multiplier: 15, weight: 8 },
] as const;

/** Computes current 4-Tier Jackpot values for any base bet level. */
export function getJackpotValues(bet: number): Record<JackpotTier, number> {
  return {
    MINI: roundTrinityCurrency(bet * JACKPOT_MULTIPLIERS.MINI),
    MINOR: roundTrinityCurrency(bet * JACKPOT_MULTIPLIERS.MINOR),
    MAJOR: roundTrinityCurrency(bet * JACKPOT_MULTIPLIERS.MAJOR),
    GRAND: roundTrinityCurrency(bet * JACKPOT_MULTIPLIERS.GRAND),
  };
}

function drawFromVaultTable(
  table: readonly GoldVaultOddsEntry[],
  rng: TrinityRngFn,
): GoldVaultOddsEntry {
  let totalWeight = 0;
  for (let i = 0; i < table.length; i++) {
    totalWeight += table[i].weightBps;
  }
  let roll = rng() * totalWeight;
  for (let i = 0; i < table.length; i++) {
    roll -= table[i].weightBps;
    if (roll < 0) {
      return table[i];
    }
  }
  return table[0];
}

/** Rolls a per-spin Crimson Overdrive (x3..x10) or Triple Trinity (x3..x15) multiplier. */
export function rollOverdriveSpinMultiplier(
  rng: TrinityRngFn,
  isTripleTrinity: boolean,
): number {
  const table = isTripleTrinity
    ? TRINITY_MULTIPLIER_TABLE
    : CRIMSON_MULTIPLIER_TABLE;
  let total = 0;
  for (let i = 0; i < table.length; i++) {
    total += table[i].weight;
  }
  let roll = rng() * total;
  for (let i = 0; i < table.length; i++) {
    roll -= table[i].weight;
    if (roll < 0) {
      return table[i].multiplier;
    }
  }
  return table[0].multiplier;
}

/** Enforces the strict 10,000x Bet hard win cap per spin/round. */
export function applyHardWinCap(
  rawWin: number,
  bet: number,
): { totalWin: number; winCapApplied: boolean } {
  const cap = roundTrinityCurrency(bet * TRINITY_HARD_WIN_CAP_MULTIPLIER);
  const rounded = roundTrinityCurrency(Math.max(0, rawWin));
  if (rounded > cap) {
    return { totalWin: cap, winCapApplied: true };
  }
  return { totalWin: rounded, winCapApplied: false };
}

export interface GuardianRewardResolution {
  readonly bonusInstantWin: number;
  readonly jackpotWon: JackpotAward | null;
  readonly freeSpinsAwarded: number;
  readonly activeModifiers: GuardianId[];
  readonly synergyLabel: string | null;
  readonly pendingRewards: PendingGuardianReward[];
}

export interface ResolveGuardianRewardsOptions {
  readonly forceGrandJackpot?: boolean;
}

/**
 * Resolves Solo, Dual Synergy, and Triple Trinity Awakening rewards for any subset of
 * triggered Guardians. Strictly obeys fixed-multiplier jackpot scaling and exact rules.
 */
export function resolveGuardianRewards(
  triggeredGuardians: readonly GuardianId[],
  bet: number,
  rng: TrinityRngFn,
  roundId: string,
  options: ResolveGuardianRewardsOptions = {},
): GuardianRewardResolution {
  if (triggeredGuardians.length === 0) {
    return {
      bonusInstantWin: 0,
      jackpotWon: null,
      freeSpinsAwarded: 0,
      activeModifiers: [],
      synergyLabel: null,
      pendingRewards: [],
    };
  }

  const hasGold = triggeredGuardians.includes('guardian_gold');
  const hasJade = triggeredGuardians.includes('guardian_jade');
  const hasCrimson = triggeredGuardians.includes('guardian_crimson');

  // CASE 07: TRIPLE TRINITY (Gold + Jade + Crimson)
  if (hasGold && hasJade && hasCrimson) {
    const entry = options.forceGrandJackpot
      ? TRIPLE_TRINITY_VAULT_ODDS[TRIPLE_TRINITY_VAULT_ODDS.length - 1]
      : drawFromVaultTable(TRIPLE_TRINITY_VAULT_ODDS, rng);
    const amount = roundTrinityCurrency(bet * entry.multiplier);
    const jackpotWon: JackpotAward | null = entry.jackpotTier
      ? { tier: entry.jackpotTier, multiplier: entry.multiplier, amount }
      : null;

    const activeModifiers: GuardianId[] = [
      'guardian_gold',
      'guardian_jade',
      'guardian_crimson',
    ];
    return {
      bonusInstantWin: amount,
      jackpotWon,
      freeSpinsAwarded: 15,
      activeModifiers,
      synergyLabel: 'TRIPLE TRINITY SUPER BONUS',
      pendingRewards: [
        {
          characterId: 'guardian_gold',
          rewardType: 'COIN_VAULT',
          instantPayout: amount,
          freeSpins: 0,
          jackpotTier: entry.jackpotTier,
          roundId,
        },
        {
          characterId: 'guardian_jade',
          rewardType: 'FREE_SPINS',
          instantPayout: 0,
          freeSpins: 15,
          jackpotTier: null,
          roundId,
        },
        {
          characterId: 'guardian_crimson',
          rewardType: 'MULTIPLIER_OVERDRIVE',
          instantPayout: 0,
          freeSpins: 0,
          jackpotTier: null,
          roundId,
        },
      ],
    };
  }

  // CASE 06A: Dual Gold + Jade
  if (hasGold && hasJade) {
    const entry = options.forceGrandJackpot
      ? GOLD_VAULT_ODDS[GOLD_VAULT_ODDS.length - 1]
      : drawFromVaultTable(GOLD_VAULT_ODDS, rng);
    const amount = roundTrinityCurrency(bet * entry.multiplier);
    const jackpotWon: JackpotAward | null = entry.jackpotTier
      ? { tier: entry.jackpotTier, multiplier: entry.multiplier, amount }
      : null;

    return {
      bonusInstantWin: amount,
      jackpotWon,
      freeSpinsAwarded: 10,
      activeModifiers: ['guardian_gold', 'guardian_jade'],
      synergyLabel: 'GOLD × JADE SYNERGY',
      pendingRewards: [
        {
          characterId: 'guardian_gold',
          rewardType: 'COIN_VAULT',
          instantPayout: amount,
          freeSpins: 0,
          jackpotTier: entry.jackpotTier,
          roundId,
        },
        {
          characterId: 'guardian_jade',
          rewardType: 'FREE_SPINS',
          instantPayout: 0,
          freeSpins: 10,
          jackpotTier: null,
          roundId,
        },
      ],
    };
  }

  // CASE 06B: Dual Gold + Crimson (2x boosted Gold Vault + 6 Overdrive Spins)
  if (hasGold && hasCrimson) {
    const entry = options.forceGrandJackpot
      ? GOLD_VAULT_ODDS[GOLD_VAULT_ODDS.length - 1]
      : drawFromVaultTable(GOLD_VAULT_ODDS, rng);
    const boostedMultiplier = entry.multiplier * 2;
    const amount = roundTrinityCurrency(bet * boostedMultiplier);
    const jackpotWon: JackpotAward | null = entry.jackpotTier
      ? { tier: entry.jackpotTier, multiplier: boostedMultiplier, amount }
      : null;

    return {
      bonusInstantWin: amount,
      jackpotWon,
      freeSpinsAwarded: 6,
      activeModifiers: ['guardian_gold', 'guardian_crimson'],
      synergyLabel: 'GOLD × CRIMSON SYNERGY',
      pendingRewards: [
        {
          characterId: 'guardian_gold',
          rewardType: 'COIN_VAULT',
          instantPayout: amount,
          freeSpins: 0,
          jackpotTier: entry.jackpotTier,
          roundId,
        },
        {
          characterId: 'guardian_crimson',
          rewardType: 'MULTIPLIER_OVERDRIVE',
          instantPayout: 0,
          freeSpins: 6,
          jackpotTier: null,
          roundId,
        },
      ],
    };
  }

  // CASE 06C: Dual Jade + Crimson (12 Emerald Dragon Free Spins: Expanding Wilds + x3..x10)
  if (hasJade && hasCrimson) {
    return {
      bonusInstantWin: 0,
      jackpotWon: null,
      freeSpinsAwarded: 12,
      activeModifiers: ['guardian_jade', 'guardian_crimson'],
      synergyLabel: 'JADE × CRIMSON SYNERGY',
      pendingRewards: [
        {
          characterId: 'guardian_jade',
          rewardType: 'FREE_SPINS',
          instantPayout: 0,
          freeSpins: 12,
          jackpotTier: null,
          roundId,
        },
        {
          characterId: 'guardian_crimson',
          rewardType: 'MULTIPLIER_OVERDRIVE',
          instantPayout: 0,
          freeSpins: 0,
          jackpotTier: null,
          roundId,
        },
      ],
    };
  }

  // CASE 05A: Solo Gold Sovereign Coin Vault
  if (hasGold) {
    const entry = options.forceGrandJackpot
      ? GOLD_VAULT_ODDS[GOLD_VAULT_ODDS.length - 1]
      : drawFromVaultTable(GOLD_VAULT_ODDS, rng);
    const amount = roundTrinityCurrency(bet * entry.multiplier);
    const jackpotWon: JackpotAward | null = entry.jackpotTier
      ? { tier: entry.jackpotTier, multiplier: entry.multiplier, amount }
      : null;

    return {
      bonusInstantWin: amount,
      jackpotWon,
      freeSpinsAwarded: 0,
      activeModifiers: [],
      synergyLabel: entry.jackpotTier
        ? `SOVEREIGN ${entry.jackpotTier} JACKPOT`
        : 'SOVEREIGN VAULT',
      pendingRewards: [
        {
          characterId: 'guardian_gold',
          rewardType: 'COIN_VAULT',
          instantPayout: amount,
          freeSpins: 0,
          jackpotTier: entry.jackpotTier,
          roundId,
        },
      ],
    };
  }

  // CASE 05B: Solo Jade Oracle (10 Free Spins with Expanding Jade Wilds)
  if (hasJade) {
    return {
      bonusInstantWin: 0,
      jackpotWon: null,
      freeSpinsAwarded: 10,
      activeModifiers: ['guardian_jade'],
      synergyLabel: 'JADE LOTUS FREE SPINS',
      pendingRewards: [
        {
          characterId: 'guardian_jade',
          rewardType: 'FREE_SPINS',
          instantPayout: 0,
          freeSpins: 10,
          jackpotTier: null,
          roundId,
        },
      ],
    };
  }

  // CASE 05C: Solo Crimson Dragonlord (6 Overdrive Spins with x3..x10 Multiplier)
  return {
    bonusInstantWin: 0,
    jackpotWon: null,
    freeSpinsAwarded: 6,
    activeModifiers: ['guardian_crimson'],
    synergyLabel: 'CRIMSON OVERDRIVE',
    pendingRewards: [
      {
        characterId: 'guardian_crimson',
        rewardType: 'MULTIPLIER_OVERDRIVE',
        instantPayout: 0,
        freeSpins: 6,
        jackpotTier: null,
        roundId,
      },
    ],
  };
}
