# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite + TypeScript + React (UI and **Arcade Hub** shell) paired with a decoupled Three.js 3D engine and procedural Web Audio EDM Beat-Clock engine, producing a static `dist/` bundle deployable to Cloudflare Pages, Vercel, or handoff archives.

## Users

- **Primary end user (Player):** Casual and iGaming web players on mobile portrait screens and desktop browsers seeking high-energy EDM festival spectacle, crisp single-thumb slot controls, and kinetic win celebrations.
- **Commercial buyer (Operator):** Game studios, brand/event agencies, casino aggregators, and digital marketplace buyers evaluating a production-ready white-label slot game and multi-game platform shell for licensing, rebranding, or backend **Remote Game Server (RGS)** integration.

## Product Purpose

Deliver **PULSE ARCADE**, a commercial-grade multi-game **Arcade Hub** anchored by the original fantasy EDM festival 3D slot **AETHERLAND: MAIN STAGE**. Success means a buyer can play the flagship game immediately in any browser with zero backend friction, trigger showcase events on command during live pitches, inspect multi-game scalability across the hub catalog, and integrate their own branding or server-side RNG/wallet adapter without rewriting core game code.

## Positioning

Combines mobile portrait-first PG Soft tactile pacing, laser **Energy Beams**, and cascading multiplier tension with a real-time Three.js 3D mainstage populated by three articulated, beat-synced **Festival Characters** (`DJ AETHER`, `LYRA`, `BASS-BOT`)—driven by a zero-dependency procedural Web Audio EDM Beat-Clock and packaged inside a modular white-label hub with 100% copyright-safe original IP.

## Operating Context

- Played primarily in portrait 9:16 mobile viewports (full-screen **Cabinet Stage**) and desktop browsers (centered vertical cabinet flanked by a live theatrical festival stage backdrop), while the **PULSE ARCADE** hub lobby adapts responsively across desktop and mobile.
- Distributed as a live web showcase and white-label deliverable; runs standalone with a persistent client-side **Virtual Wallet** (`10,000.00` starting demo credits, free top-up, last 50 spins history in `localStorage`) and supports direct game launch routes (`/play/aetherland`) for single-game iframe embedding.
- Includes a discreet **Sales Director Panel** allowing presenters to deterministically trigger Combo Cascades, Big/Mega/Euphoria Jackpot wins, Hype Fever, or Festival Drop Free Spins during commercial demos.

## Capabilities and Constraints

- **White-label architecture:** Async `OutcomeProvider` and `WalletProvider` adapter boundaries isolate client-side demo math from UI and 3D choreography so an **Operator** can connect a certified **Remote Game Server (RGS)** cleanly.
- **Multi-game modularity:** Unified **PULSE ARCADE** shell mounting games via a standardized `GameModule` contract; ships with **3 LIVE playable modules**—**AETHERLAND: MAIN STAGE** (`PLS-001`), **SANTA COUNTDOWN 2027** (`PLS-002`), and **NEON DRIFT TURBO** (`PLS-003`, fantasy midnight street-drift 3D slot at `/play/neon-drift`)—plus 1 labeled Coming Soon showcase (*Solaris Relic* `PLS-004`) with a spec preview modal and locked play state. Includes `wrangler.jsonc` configured for Cloudflare Workers Static Assets with SPA fallback (`not_found_handling: "single-page-application"`).
- **Flagship slot mechanics (`AETHERLAND: MAIN STAGE`):** 5×3 reel grid, 25 paylines with electric plasma **Energy Beams** and reel shatter/Hype Energy Orb VFX, **Cascading Tumble** with progressive **Drop Multiplier** (`x1 → x2 → x3 → x5 → x10` in base game; `x2 → x4 → x6 → x10 → x20` in Free Spins), Luminous Butterfly Wild, Golden Mainstage Vinyl Scatter (3+ triggers 10 **Festival Drop Free Spins**, retriggerable), **Hype Meter** charging into **Encore Laser Strike** (2–4 random Wilds), **VIP Stage Pass** Buy Feature (`75×` bet), 4 **Win Tiers** (Combo, Big ≥5×, Mega ≥15×, Euphoria Jackpot ≥35×) with multi-stage fireworks barrages, screen shake, mobile haptic vibration, and tap-to-skip count-up, Turbo Spin, Auto Spin (`10 / 30 / 50 / 100`), Paytable/Rules, one-click **Sales Director Panel** (`LAUNCH FIREWORKS SHOW` + deterministic win triggers), and ~96.7% target RTP (Medium-High volatility).
- **Second flagship slot (`NEON DRIFT TURBO` — `PLS-003`):** Distinct fantasy midnight hyper-drift 3D slot with a 5×4 reel grid, 40 **Drift Beams**, **Gear-Shift Cascade** (`1ST→6TH→NITRO`, escalating `x1→x25` base / persistent non-resetting `x1→x50` in Free Spins), **Slipstream Expanding Wild** (NOS vertical reel expansion), **Tandem Reel Sync** (locked twin reels), **Apex Checkpoint Free Spins** (10 spins, retriggerable, `80×` **Nitro Pass** buy feature), 10 bespoke automotive speed SVG icons (`NOS`, `APEX`, `TURBO`, `RIM`, `ENGINE`, `HELMET`, `GT`, `RS`, `V8`, `S1`), live Three.js Fantasy Sky-Expressway with tandem drifting 3D hypercars (`APEX-ZERO` & `PHANTOM-GT`), tire smoke/sparks/nitro flames/coins/fireworks, procedural Web Audio revving exhaust + turbo spool/BOV + anti-lag pops + tire screech + 134 BPM Drift-Phonk BGM, **Sales Director Panel** (with `LAUNCH DRIFT DONUT & NITRO SHOW`), and ~96.5% target RTP (High volatility).
- **3D stage & character pipeline:** Three sculpted organic procedural Three.js **Festival Characters** (`DJ AETHER`, `LYRA`, `LUMI-BEAT` in the `bassBot` slot), each with 6 BPM-synced animation states, HDR selective `UnrealBloomPass` + `PMREM` reflections, custom GLSL starry aurora sky, Fresnel volumetric lasers, living crowd lightsticks, 3D multi-stage fireworks, cold-spark flame jets, reflective 3D coins, confetti, and an optional GLTF loader slot.
- **Audio architecture:** Procedural Web Audio API EDM synthesizer & SFX engine (128 BPM base / 138 BPM Free Spins) with deterministic **Beat Clock** driving lights and character dance timing, independent BGM/SFX volume controls, and optional audio-file override hooks.
- **Commercial Hub extras:** Includes an **Operator / White-Label Architecture Specs** modal detailing integration contracts without fabricating third-party endorsements or gambling certifications.
- **Original IP only:** Inspired by fantasy EDM festivals (steampunk-botanical mainstage, glowing butterflies, lasers, pyrotechnics) with zero third-party trademarks or copyrighted logos.
- **Localization:** Bilingual English (default) and Thai (`EN` / `TH`) UI, rules, paytable, and hub copy via structured i18n dictionaries.

## Brand Commitments

- **Platform brand:** `PULSE ARCADE`
- **Flagship game title:** `AETHERLAND: MAIN STAGE`
- **Upcoming showcase catalog:** `Neon Drift Turbo`, `Solaris Relic`, `Cyber Koi Fortune`
- **Tactile benchmark:** PG Soft portrait-first ergonomics, punchy screen shake/haptics, glowing payline energy beams, cascading multiplier build-up, and exhilarating count-up celebrations.
- **Spectacle benchmark:** Fantasy EDM mainstage energy with beat-synced lasers, pyrotechnics, and expressive multi-character 3D choreography.

## Evidence on Hand

- Green-field repository with no pre-existing `.glb` models, audio files, or brand imagery on disk. All visual assets, 3D rigs, shaders, and procedural EDM audio are authored cleanly in-repo; demo credits and synthetic hub specs are clearly labeled as demo/white-label showcase material without fabricating operator logos, real player counts, or regulatory certificates.

## Product Principles

1. **Instant pitchability, commercial depth:** Every screen plays immediately in any browser with zero backend setup while preserving clean async contracts an **Operator** can connect to production RGS/wallet APIs.
2. **Portrait-first tactile ergonomics:** Reels, symbols, **Energy Beams**, and single-thumb controls read effortlessly on a 9:16 phone screen and expand into a theatrical live mainstage backdrop on desktop.
3. **60fps engine isolation:** Three.js rendering, slot math, and Web Audio **Beat Clock** scheduling run outside React UI re-render cycles so particle bursts and laser sweeps remain fluid.
4. **Original IP clarity:** Deliver unmistakable fantasy EDM festival wonder using 100% original names, characters, geometry, and synthesized sound safe for commercial resale.
5. **Modular multi-game scale:** Adding another **Game Module** to **PULSE ARCADE** requires registering a module contract and catalog card rather than modifying the platform shell.
