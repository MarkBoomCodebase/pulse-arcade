# PULSE ARCADE — EDM Festival Arcade Platform

A modular white-label web arcade platform hosting original 3D slot games inspired by fantasy EDM festivals, anchored by **AETHERLAND: MAIN STAGE**.

## Language

### Platform & Commercial Roles

**Arcade Hub**:
The unified storefront shell (**PULSE ARCADE**) that presents playable and upcoming **Game Modules**, maintains the shared **Virtual Wallet**, and provides global language, audio, and **Operator** specification controls.
_Avoid_: Platform page, portal, website

**Game Module**:
A self-contained playable game mounted inside the **Arcade Hub** or launched directly on its own standalone entry route.
_Avoid_: Mini-game, widget, sub-app

**Player**:
The person browsing the **Arcade Hub** and placing spins inside a **Game Module**.
_Avoid_: User, guest, visitor

**Operator**:
A commercial B2B licensee, studio, or agency that acquires the **Arcade Hub** or a standalone **Game Module** to rebrand or connect to their own **Remote Game Server**.
_Avoid_: Client, buyer, customer, partner

**Virtual Wallet**:
The shared demo-credit ledger persisted for a **Player** across **Game Modules** when running without an **Operator** backend.
_Avoid_: Account, bankroll, cash balance

**Remote Game Server (RGS)**:
The authoritative external service an **Operator** supplies in production deployments to generate certified spin outcomes and settle wagers.
_Avoid_: Game backend, slot server

**Sales Director Panel**:
A discreet demo control drawer inside a **Game Module** that lets a presenter trigger specific outcomes or **Win Tiers** on command during commercial pitches.
_Avoid_: Cheat menu, debug panel, dev tools

### Stage, Audio & Characters

**Cabinet Stage**:
The portrait-first (9:16) framed play surface inside a **Game Module** that houses the reels, tactile controls, and live 3D festival arena, flanked by ambient stage scenery on wider desktop screens.
_Avoid_: Game canvas, viewport box, frame

**Festival Character**:
An original 3D stage performer (`DJ AETHER`, `LYRA`, or `BASS-BOT`) whose articulated poses and celebration choreography react dynamically to spin anticipation, the **Beat Clock**, and **Win Tiers**.
_Avoid_: Avatar, NPC, mascot model

**Beat Clock**:
The musical tempo reference governing EDM rhythm progression so stage lights, reel accents, and **Festival Character** choreography move in lockstep with the music.
_Avoid_: BPM timer, music loop, animation ticker

### Slot Mechanics (`AETHERLAND: MAIN STAGE`)

**Energy Beam**:
The luminous connecting trace linking every winning symbol along an active payline before those symbols burst into a **Cascading Tumble**.
_Avoid_: Payline highlight, win line, laser line

**Cascading Tumble**:
The sequence where winning symbols shatter after payout and upper symbols drop into vacated reel slots within the same spin, escalating the **Drop Multiplier**.
_Avoid_: Avalanche, collapse, refill

**Drop Multiplier**:
The progressive payout multiplier that steps upward on each consecutive **Cascading Tumble** within a single spin, doubling its scale during **Festival Drop Free Spins**.
_Avoid_: Combo bonus, win factor

**Hype Meter**:
The stage energy gauge charged by consecutive **Cascading Tumbles** until it unleashes an **Encore Laser Strike**.
_Avoid_: Energy bar, fever gauge, charge bar

**Encore Laser Strike**:
The stage-triggered reel modifier fired when the **Hype Meter** fills, transforming multiple reel positions into Wild symbols.
_Avoid_: Random wilds, wild drop

**Festival Drop Free Spins**:
The high-tempo bonus round triggered by three or more Scatter symbols (or via a **VIP Stage Pass**), shifting the stage to midnight laser mode with elevated **Drop Multipliers** and faster tempo.
_Avoid_: Bonus round, free games

**VIP Stage Pass**:
The direct feature-buy entry that lets a **Player** purchase immediate admission into **Festival Drop Free Spins**.
_Avoid_: Feature buy, bonus buy

**Win Tier**:
The celebration threshold classifying a spin's total payout relative to wager—Combo Win, Big Win, Mega Win, or Euphoria Jackpot—each escalating stage vibration, camera choreography, pyrotechnics, and **Festival Character** celebrations.
_Avoid_: Payout level, celebration rank

### Racing Slot Mechanics (`NEON DRIFT TURBO`)

**Drift Beam**:
The luminous tire-skid and nitro energy trace linking every winning automotive symbol along one of the 40 active paylines on the 5×4 reel grid.
_Avoid_: Payline, speed line, track highlight

**Gear-Shift Cascade**:
A consecutive winning refill sequence inside **NEON DRIFT TURBO** that shifts the transmission upward (`1ST` through `NITRO`), multiplying subsequent wins within the spin and persisting without reset across **Apex Checkpoint Free Spins**.
_Avoid_: Tumble chain, combo step

**Slipstream Expanding Wild**:
A vertical reel transformation triggered when a Nitrous (`NOS`) Wild activates on center lanes or when the **Nitro Gauge** peaks, engulfing all four rows of that reel in Wild coverage.
_Avoid_: Stacked wild, full-reel wild

**Tandem Reel Sync**:
A lane modifier that locks two adjacent reels into synchronized motion so both land identical columns of symbols like twin drifting cars.
_Avoid_: Linked reels, twin reels

**Nitro Gauge**:
The boost reserve charged by consecutive **Gear-Shift Cascades** until it discharges a **Slipstream Expanding Wild** and exhaust overboost.
_Avoid_: Boost bar, hype meter

**Apex Checkpoint Free Spins**:
The high-speed bonus mode triggered by three or more Apex Scatters (or purchased via a **Nitro Pass**) where **Gear-Shift Cascade** multipliers persist across spins up to `x50`.
_Avoid_: Racing bonus, free games

**Nitro Pass**:
The direct feature-buy entry purchasing immediate admission into **Apex Checkpoint Free Spins** (`80×` wager).
_Avoid_: Feature buy, VIP pass

**Tandem Drift**:
The synchronized dual-car 3D choreography pairing `APEX-ZERO` and `PHANTOM-GT` door-to-door during Scatter teases, high-tier wins, and **Apex Checkpoint Free Spins**.
_Avoid_: Chase animation, dual car mode

### Multi-Character Collection Mechanics (`GOLDEN TRINITY FORTUNE`)

**Guardian**:
One of three independent celestial characters positioned above the reels (**Gold Sovereign**, **Jade Oracle**, or **Crimson Dragonlord**), each owning a distinct color identity, **Collection Symbol**, **Guardian Vault**, and bonus ability.
_Avoid_: Pot, mascot, avatar, top character

**Collection Symbol**:
A color-coded emblem landing on the reels that transfers verifiable progress exclusively to its matching **Guardian** without altering the base paytable result.
_Avoid_: Coin token, scatter orb, trigger icon

**Guardian Vault**:
The independent persistent accumulator tracking a **Guardian**'s current progress, target threshold, and pending reward state for the active stake level.
_Avoid_: Pot meter, progress bar, bank

**Guardian Awakening**:
The deterministic completion event triggered when a **Guardian Vault** reaches its target threshold, queueing that **Guardian**'s signature bonus or **Triple Trinity Bonus** and resetting only the triggered **Guardian** while preserving carryover surplus and sibling **Guardian** states.
_Avoid_: Pot burst, random crack, pop bonus

**Triple Trinity Bonus**:
The combined super-bonus round activated when two or all three **Guardians** achieve **Guardian Awakening** on the same spin, stacking their modifiers simultaneously.
_Avoid_: Super free spins, triple pot mode

**Game Detail Stage**:
The optional pre-launch showcase view on the **Arcade Hub** displaying a **Game Module**'s specifications (`Max Win`, `Volatility`, `RTP`, `Pay Structure`, `Features`), fullscreen toggle, and direct launch trigger.
_Avoid_: Info page, splash wrapper, preview card

### Perceived-Growth 3-Pot Hold & Win Mechanics (`BEANSTALK FORTUNE`)

**Magic Bean Token**:
A single-silhouette collection emblem appearing in three color variants (Gold, Emerald, Crimson) on the base reels that arcs upward to its matching storybook character and triggers an immediate **Pot Burst** roll.
_Avoid_: Colored scatter, key drop, generic coin

**Growth Form**:
One of three unmistakable visual evolution tiers (`Form 1 Sprout`, `Form 2 Vine Cottage`, `Form 3 Golden Cloud Castle`) displayed above the reels in place of numeric `X/Y` counters to communicate escalating excitement.
_Avoid_: Progress bar, level meter, numeric pot count

**Pot Burst**:
The per-fly-up random trigger roll that can activate one, two, or all three stackable feature modifiers simultaneously into **Manual Hold & Win**, resetting only the triggered **Growth Form** afterward.
_Avoid_: Guaranteed crack, fixed threshold pop

**Manual Hold & Win**:
A 15-cell (`5×3`) lock-and-respin bonus round starting in player-initiated manual spin mode (resetting to 3 or 4 respins on each newly locked coin, awarding the Grand Jackpot when all 15 cells fill).
_Avoid_: Auto coin bonus, turbo respin loop

**Grand Sky Wheel**:
An interactive storybook prize wheel triggered by the Crimson **Pot Burst** or a Wheel Coin inside **Manual Hold & Win**, spun manually by the **Player** to award Jackpot tiers or board-wide coin upgrades.
_Avoid_: Bonus spinner, wheel popup

### Thai EDM Festival (`SIAM BASS`)

**SIAM BASS**:
An original Thai EDM festival **Game Module** set in Bangkok after dark. Three stage performers each bring a distinct power to **Manual Hold & Win**, and their powers can combine in a single round.
_Avoid_: Aetherland sequel, Triple Rocket EDM

**Triple Drop**:
The **SIAM BASS** event that combines the powers of Naga King, Fire Empress and Thunder Giant in one **Manual Hold & Win** round.
_Avoid_: Triple Pop, Triple Trinity Bonus

**Bass Wheel**:
The interactive prize wheel in **SIAM BASS** that awards credits, jackpots or an upgrade to eligible locked coins.
_Avoid_: Grand Firework Wheel, Grand Sky Wheel

### Sky Ocean (`NOVA ASCENT`)

**NOVA ASCENT** is a fantasy **Game Module** in which three ships fly through an ocean suspended overhead. Prism upgrades eligible coins, Vortex activates the Collector and the Eclipse Wheel, and Echo restores four respins on each new lock.

**Triple Launch** brings all three powers into the same **Manual Hold & Win** round. It starts with six locked coins, four respins and two wheel spins.

**Eclipse Wheel** is the player-operated prize wheel. A spin can award credits, a jackpot or an upgrade to eligible coins. Pending wheel spins resolve before the next respin.

### Visual Craft Standards

**AAA+ Casino Visual Standard**:
The platform's mandatory luxury visual benchmark—rich high-contrast depth, specular metallic gold and jewel craftsmanship, studio-rendered characters and props, and zero low-poly geometric primitives, flat vector props, or childish pastel styling.
_Avoid_: Cartoonish UI, simple graphics, polygon art

**Three-Layer Pyro Climax**:
The mandatory animation and spectacle stack required on every **Game Module**: a continuously alive ambient stage, tactile spin and collection impact trails, and full-screen climax celebrations combining slow-motion suspense, shockwaves, fireworks, coin fountains, and studio voiceovers.
_Avoid_: Simple glow, basic win flash
