---
description: PULSE ARCADE workspace architecture, Windows CLI, audio, visual, and deploy guardrails.
---

# PULSE ARCADE Workspace Rules

## Shell & Tooling (Windows PowerShell)
- Always invoke `npm.cmd` and `npx.cmd` (never bare `npm` or `npx`, as `.ps1` shims are blocked by execution policy).
- Use `;` (not `&&`/`||`) in Windows PowerShell 5.1 commands.

## Platform & Game Module Invariants
- Preserve strict `GameModule`, async `OutcomeProvider`, and async `WalletProvider` boundaries (`src/core/contracts.ts`); never couple RNG or wallet mutations directly inside UI components.
- Follow canonical terminology in `GLOSSARY.md` and confirmed product scope in `PRODUCT.md`.
- Lazy-load every game module route in `src/App.tsx` and keep heavy engines split in `vite.config.ts` (`vendor-three`, `vendor-pixi`).
- Keep `/` (`ArcadeHub.tsx`) visual-first: immediate 16:9 game cover grid above the fold on desktop (`4-col`) and mobile (`2-col`) with clean `lobbyAudio` handoff on game launch.
- Keep Lobby Priority ordering (`src/core/priority.ts`) and `GameDetailStage` (`src/hub/GameDetailStage.tsx`) compact above the fold, using `<article>` card roots with sibling `<button>` controls (never nested `<button>` elements).
- Give each new game a distinct reel silhouette, bespoke themed tactile button/cabinet UX-UI, and visual identity (prefer `PixiJS v8` + studio key-art sprites + GLSL shaders for PG Soft–grade titles).
- For persistent multi-character/collection slots, enforce per-bet vault isolation (`vaultsByBet[betLevel]`), honest fixed-threshold progress with surplus carryover & selective reset, `idempotencyKey` replay protection, and zero loss-chasing RNG (`docs/adr/0005-per-bet-honest-guardian-collection.md`).
- For roaming/swimming arena characters, use real-time articulated actors over a clean character-free environment plate (reserve `MeshPlane` warping for anchored boss busts only).
- Wire every built-in slot game with slow-mo anticipation (`src/core/anticipation.ts` + `src/styles/anticipation.css`): decelerating reel crawl, non-active column dimming, bilingual tease banner, `cancellableSleep` tap-skip, and accelerating heartbeat tension riser on 2+ Scatters and major final-reel wins.
- Wire every built-in slot game with theme-matched studio voiceovers & SFX via `StudioAudioBank` (`src/core/studioAudio.ts`, with automatic BGM ducking and anti-overlap voice channel) plus a floating broadcast callout banner (`src/styles/voiceBanner.css`) and signature theme VFX bursts on features, Free Spins, and Major/Grand wins.
- Wire every Web Audio engine through `src/games/aetherland/audio/iosUnlock.ts` so sound works on iPhone even with the physical Silent Switch enabled and recovers from iOS `'interrupted'` states.
- Include a discreet `DIRECTOR` (`Shift+D`) sales trigger panel in every playable game module.

## Visual Quality, Provenance & Release
- Keep `impeccable detect --json` at 0 findings across all routes and `impeccable first-viewport` passing on desktop (`1440×900`) and mobile (`390×844`): never use colored blurred `box-shadow` (including `inset` colored shadows — triggers `dark-glow`), use pure neutral `rgba(0,0,0,...)`/`rgba(255,255,255,...)` bevels + zero-blur rings/clip-paths, and keep internal telemetry strips flat hairlines (no `box-shadow` — prevents `nested-cards`).
- Embed provenance prompts on every shipping raster under `public/assets/` using `impeccable embed-prompt "<path>" --prompt "<text>"` and verify 0 missing via `--scan`.
- Never commit `node_modules/`, `dist/`, `.wrangler/`, or runtime `.impeccable/{review,mocks,questions,build}/` folders; keep `PRODUCT.md`, `DESIGN.md`, `GLOSSARY.md`, `docs/adr/`, `.impeccable/{config.json,design.json,surfaces/}`, and `wrangler.jsonc` tracked.
- Before `git push` or `npm.cmd run deploy`, run `git pull --no-edit origin main` (preserving concurrent game commits), then verify `tsc --noEmit` + `vitest run` pass first.
- Always use GitHub account `jkripper62` (`https://github.com/jkripper62/pulse-arcade`, git identity `jkripper62 <319331284+jkripper62@users.noreply.github.com>`, `gh` CLI authenticated as `jkripper62`) for all commits, branches, PRs, and pushes.
