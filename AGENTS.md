---
description: PULSE ARCADE workspace architecture, Windows CLI, audio, visual, and deploy guardrails.
---

# PULSE ARCADE Workspace Rules

## Start a session
- For an existing Pulse Arcade checkout, confirm the intended repo and branch, then run `git pull --no-edit origin main` before work. Inspect `git status --short` and preserve concurrent changes, especially Neon Drift. Never discard local files to resolve a pull.
- Read the workspace and checkout `AGENTS.md`, `.agents/skills/web-slot-craft/SKILL.md`, `PRODUCT.md`, `DESIGN.md`, `GLOSSARY.md`, `src/core/{contracts,catalog,anticipation,studioAudio}.ts`, `src/App.tsx`, `src/styles/{anticipation,voiceBanner}.css`, and `src/games/aetherland/audio/iosUnlock.ts` before editing. Resolve project paths from the checkout.
- Keep gameplay, visual assets and demos scoped to the requested title. Inspect shared component changes for effects on other games. Stage explicit paths and verify the staged diff. Treat a source push and a public deployment as separate actions.

## Shell & Tooling (Windows PowerShell)
- Always invoke `npm.cmd` and `npx.cmd` (never bare `npm` or `npx`, as `.ps1` shims are blocked by execution policy).
- Use `;` (not `&&`/`||`) in Windows PowerShell 5.1 commands.

## Platform & Game Module Invariants
- Preserve strict `GameModule`, async `OutcomeProvider`, and async `WalletProvider` boundaries (`src/core/contracts.ts`); never couple RNG or wallet mutations directly inside UI components.
- Follow canonical terminology in `GLOSSARY.md` and confirmed product scope in `PRODUCT.md`.
- Lazy-load every game module route in `src/App.tsx` and keep heavy engines split in `vite.config.ts` (`vendor-three`, `vendor-pixi`).
- Keep `/` (`ArcadeHub.tsx`) visual-first: immediate 16:9 game cover grid above the fold on desktop (`4-col`) and mobile (`2-col`) with clean `lobbyAudio` handoff on game launch.
- Keep Lobby Priority ordering (`src/core/priority.ts`) and `GameDetailStage` (`src/hub/GameDetailStage.tsx`) compact above the fold, using `<article>` card roots with sibling `<button>` controls (never nested `<button>` elements).
- Give every game 100% bespoke, theme-exclusive UX/UI chrome — distinct reel silhouette, Magnific transparent RGBA 3D spin centerpiece/button plaques/corner ornaments, custom solid theme SVG icons, and sculpted multiplier/meter bars (prefer `PixiJS v8` + studio key-art sprites + GLSL shaders for PG Soft–grade titles). Never reuse another game's wireframe icons, SaaS pill bars, or generic 2D vector treasure bowls, and never display developer/tech badges (`PIXIJS v8`, `96.7% sample`, `BPM / LINES`) over the player stage (keep technical specs inside the Paytable/Info modal).
- For three-guardian games use `StudioVaultShrine` with large portraits and theme-specific collection art. Preserve existing vessel games. For a visual charge display, keep faces clear at every stage, map animation to actual per-bet progress, and expose exact counts in the details view and to screen readers. Keep `Shift+F` synchronized without mutating saved progress.
- Wrap every `/play/:slug` route with a themed full-bleed `GameSplashLoader` + `GameSplashFallback` (`src/core/visual/GameSplashLoader.tsx`) showing that game's backdrop artwork and real asset-preload progress (`0% → 100%`), and update `document.title` dynamically per active game.
- For persistent multi-character/collection slots, enforce per-bet vault isolation (`vaultsByBet[betLevel]`), honest fixed-threshold progress with surplus carryover & selective reset, `idempotencyKey` replay protection, and zero loss-chasing RNG (`docs/adr/0005-per-bet-honest-guardian-collection.md`).
- For 3-pot perceived-growth Hold & Win titles (`docs/adr/0006-three-pot-perceived-growth-hold-and-win.md`, e.g. `BEANSTALK FORTUNE`), keep them separate from `ADR-0005` titles: use single-silhouette 3-color tokens, unmistakable 3-stage visual evolution (`Form 1→2→3`, no raw `X/Y` counters on stage), per-fly-up random trigger with simultaneous 1/2/3-pot bursts + safety pity ceiling + transparent Paytable disclosure, **Manual-First Hold & Win** (`autoBonus = false` by default, slow-mo suspense on final respin / 12–14 of 15 cells), and zero loss-chasing RNG.
- Match art & animation style strictly to the target mood: for bright 2D/2.5D storybook/cartoon slots, use hand-painted 2D/2.5D illustrations with silky-smooth 60fps continuous PixiJS motion (damped springs, Bezier arcs, crossfade morphs) — never dark plastic 3D CGI or choppy stop-motion.
- For roaming/swimming arena characters, use real-time articulated actors over a clean character-free environment plate (reserve `MeshPlane` warping for anchored boss busts only).
- Wire every built-in slot game with slow-mo anticipation (`src/core/anticipation.ts` + `src/styles/anticipation.css`): decelerating reel crawl, non-active column dimming, bilingual tease banner, `cancellableSleep` tap-skip, and accelerating heartbeat tension riser on 2+ Scatters and major final-reel wins.
- Wire every built-in slot game with theme-matched studio voiceovers & SFX via `StudioAudioBank` (`src/core/studioAudio.ts`, with automatic BGM ducking and anti-overlap voice channel) plus a floating broadcast callout banner (`src/styles/voiceBanner.css`) and signature theme VFX bursts on features, Free Spins, and Major/Grand wins.
- Wire every Web Audio engine through `src/games/aetherland/audio/iosUnlock.ts` so sound works on iPhone even with the physical Silent Switch enabled and recovers from iOS `'interrupted'` states.
- Include a discreet `DIRECTOR` (`Shift+D`) sales trigger panel in every playable game module.

## Visual Quality, Provenance & Release
- Keep `impeccable detect --json` at 0 findings across all routes and `impeccable first-viewport` passing on desktop (`1440×900`) and mobile (`390×844`): never use colored blurred `box-shadow` (including `inset` — triggers `dark-glow`), `repeating-linear-gradient`/`repeating-conic-gradient` (`repeating-stripes-gradient`), `clip-path: polygon()` with `> 8` vertices (`organic-clip-path`), opaque washes `>= 0.85` alpha over backdrops (`buried-raster`), or unlayered button overlays (keep `<img>`/`<svg>` shells at `z-index: 0; pointer-events: none` below `z-index: 2` labels to prevent `text-occlusion`); use pure neutral `rgba(0,0,0,...)`/`rgba(255,255,255,...)` bevels and keep telemetry strips flat hairlines (`nested-cards`).
- Embed provenance prompts on every shipping raster under `public/assets/` using `impeccable embed-prompt "<path>" --prompt "<text>"` and verify 0 missing via `--scan`.
- Never commit `node_modules/`, `dist/`, `.wrangler/`, or runtime `.impeccable/{review,mocks,questions,build}/` folders; keep `PRODUCT.md`, `DESIGN.md`, `GLOSSARY.md`, `docs/adr/`, `.impeccable/{config.json,design.json,surfaces/}`, and `wrangler.jsonc` tracked.
- Before a push or deployment, run `git pull --no-edit origin main` again, then `npx.cmd tsc --noEmit`, `npx.cmd vitest run`, `npm.cmd run build`, and `npx.cmd impeccable detect --json`. Require passing checks and zero findings. When non-distributable local evaluation files exist in the working tree (e.g., Spine runtime), build and deploy public releases from a clean temporary `git worktree` at `main` and verify zero evaluation runtime files enter `dist/`.
- Always use GitHub account `jkripper62` (`https://github.com/jkripper62/pulse-arcade`, git identity `jkripper62 <319331284+jkripper62@users.noreply.github.com>`, `gh` CLI authenticated as `jkripper62`) for all commits, branches, PRs, and pushes.

## Session handoff · Cosmic Laser Vault
- The December 2026 art and gameplay preview lives in the local Pulse Arcade checkout under `game slot edm tomorrowland`. The documentation-only update does not include the local game code. Review `git status` before continuing. Leave Neon Drift independent.
- The user prefers expressive 2.5D motion, clear faces and growing winged cores. Exact counts live in Star Squad. On the local build, use `/play/cosmic-vault` and `DIRECTOR → CORE CHARGE` to inspect growth, `SUPERNOVA SHOW` for the team and `VAULT BREACH` for the diamond. Inspect `src/games/cosmic-vault/` and `tools/cosmic-vault/` where present.
- Preserve the original artwork and separate the local Spine evaluation from public builds. Check the [Spine runtime terms](https://esotericsoftware.com/spine-runtimes-license) before distributing a build containing that runtime. Do not assume a trial grants release rights.

### Suggested skills
Use the Skill tool for `web-slot-craft` when working on Pulse Arcade. For character animation, Pixi rendering or playtesting, use `game-asset-animation`, `pixijs-2d-runtime` or `game-playtest` respectively when available.
