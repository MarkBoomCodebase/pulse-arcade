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
- Give each new game a distinct reel silhouette and visual identity (prefer `PixiJS v8` + studio key-art sprites + GLSL shaders for PG Soft–grade titles).
- Wire every Web Audio engine through `src/games/aetherland/audio/iosUnlock.ts` so sound works on iPhone even with the physical Silent Switch enabled and recovers from iOS `'interrupted'` states.
- Include a discreet `DIRECTOR` (`Shift+D`) sales trigger panel in every playable game module.

## Visual Quality, Provenance & Release
- Keep `impeccable detect --json` at 0 findings across all routes and `impeccable first-viewport` passing on desktop (`1440×900`) and mobile (`390×844`).
- Embed provenance prompts on every shipping raster under `public/assets/` using `impeccable embed-prompt` and verify 0 missing via `--scan`.
- Never commit `node_modules/`, `dist/`, `.wrangler/`, or runtime `.impeccable/{review,mocks,questions,build}/` folders; keep `PRODUCT.md`, `DESIGN.md`, `GLOSSARY.md`, `docs/adr/`, `.impeccable/{config.json,design.json,surfaces/}`, and `wrangler.jsonc` tracked.
- Deploy via `npm.cmd run deploy` (Cloudflare Workers Static Assets SPA defined in `wrangler.jsonc`) and verify `tsc --noEmit` + `vitest run` pass first.
