# ADR-0006: Three-Pot Perceived-Growth Random Trigger & Manual Hold & Win (`BEANSTALK FORTUNE`)

- **Status:** Accepted
- **Date:** 2026-12-16
- **Scope:** `src/games/beanstalk-fortune/` (does **not** alter `ADR-0005` fixed-threshold collection games such as `GOLDEN TRINITY FORTUNE`)

## Context

`ADR-0005` established a strict deterministic fixed-threshold collection architecture with visible `X/Y` counters for `GOLDEN TRINITY FORTUNE`. However, commercial operator feedback (2026-12-16 review referencing *Rocket Riches / Triple Pot* and *Huff N' Even More Puff Grand*) explicitly requested a **separate high-volatility 3-pot Hold & Win game family** with four distinct behavioral properties:

1. **Per-fly-up random trigger ("Pot Burst"):** Every landed colored `Magic Bean Token` rolls immediately for entry into the bonus (including simultaneous 2-pot or 3-pot combined triggers on the same spin).
2. **Visual 3-stage evolution (`Growth Form 1 → 2 → 3`) instead of raw `2/15` text:** Players read escalating visual drama through unmistakable physical height/form upgrades (`Sprout → Vine Cottage → Golden Cloud Castle`) rather than plain arithmetic counters.
3. **High-volatility feature-heavy RTP split:** Approximately `26%` of total RTP in the base game (frequent small rhythm wins + `~55%` collection-token hit rate) and `~70.5%` concentrated in the `Manual Hold & Win` bonus & Jackpots (`~96.5%` combined RTP).
4. **Manual-first Hold & Win pacing:** The 15-cell (`5×3`) lock-and-respin bonus MUST wait for manual player spins by default (with suspense slow-mo on the final respin or 12–14/15 filled cells) rather than racing through on forced auto-turbo.

## Decision

1. **Introduce a dedicated `PerceivedGrowthPotEngine` for `BEANSTALK FORTUNE` (`PLS-010`):**
   - Each of the three pots (Gold Boost, Emerald Extra Life, Crimson Collector + Grand Sky Wheel) rolls an independent random trigger on every landed matching `Magic Bean Token`.
   - When a roll does not trigger, the pot advances its `Growth Form` visual tier smoothly (`Form 1` → `Form 2` → `Form 3`) and increments a per-bet dry-streak counter backed by an internal **Safety Pity Ceiling** so players cannot experience pathological infinite dry streaks while preserving genuine random trigger excitement at any form.
   - Multi-pot collisions on the same spin stack all triggered modifiers simultaneously inside one `Manual Hold & Win` round, resetting only the triggered pot(s) back to `Form 1` while preserving sibling pot states per stake level (`potsByBet[betLevel]`).
2. **Mandatory Transparency & Zero Loss-Chasing:**
   - The in-game Paytable/Info modal explicitly discloses that each `Magic Bean Token` rolls a random bonus trigger and that `Growth Form` visuals represent escalating collection energy rather than a guaranteed next-spin payout.
   - RNG never adapts to player balance, cumulative losses, or session spend.
3. **Interactive Manual-First Hold & Win + Grand Sky Wheel:**
   - Bonus rounds ALWAYS initialize with `autoBonus = false` (manual player click-to-spin per respin, optional user-enabled toggle).
   - Landing ≥1 new coin resets remaining respins to `3` (or `4` when Emerald Extra Life is active); filling all `15/15` cells awards the `GRAND` Jackpot.

## Alternatives Considered

- **Reuse `ADR-0005` fixed-threshold `15/15` bars:** Rejected for this title because operator feedback specifically flagged visible `2/15` counters as making the game feel predictable and mechanically flat compared to commercial 3-pot Hold & Win hits.
- **Pure un-capped perceived persistence without pity ceiling:** Rejected to prevent extreme tail-risk dead sessions during live commercial demos and player sessions while keeping the trigger genuinely unpredictable across Forms 1–3.

## Consequences

- `GOLDEN TRINITY FORTUNE` and existing `ADR-0005` titles remain untouched and deterministic.
- `BEANSTALK FORTUNE` cleanly isolates its `PerceivedGrowthPotEngine` and `ManualHoldAndWinEngine` behind the standard async `OutcomeProvider` / `WalletProvider` contract and is verified over `200,000` Monte Carlo spins before shipping.
