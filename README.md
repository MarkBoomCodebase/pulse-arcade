# PULSE ARCADE

Modular white-label 3D web arcade platform built with **Vite + React 19 + TypeScript + Three.js + Web Audio**, designed for instant commercial pitching, mobile portrait-first play, and clean async **Remote Game Server (RGS)** / **WalletProvider** integration.

## Game Modules

| Code | Title | Status | Direct Route | Highlights |
| --- | --- | --- | --- | --- |
| `PLS-001` | **AETHERLAND: MAIN STAGE** | Live | `/play/aetherland` | 5×3 · 25 Energy Beams · Cascading Tumbles (`x1–x20` Drop Multiplier) · Hype Meter & Encore Laser Strike · 128/138 BPM Web Audio Beat Clock · 3 sculpted HDR-bloom 3D Festival Characters (`DJ AETHER`, `LYRA`, `LUMI-BEAT`) |
| `PLS-002` | **SANTA COUNTDOWN 2027** | Live | `/play/santa-countdown` | Interactive 3D Holiday Countdown & Arcade Showcase wrapped inside the PULSE ARCADE stage launcher with fullscreen & direct external fallback |
| `PLS-003` | **NEON DRIFT TURBO** | Live | `/play/neon-drift` | 5×4 · 40 Drift Beams · Persistent Gear-Shift Cascades (`1ST x1 → NITRO x50`) · Tandem Reel Sync · Slipstream Expanding NOS Wilds · 3D Midnight Sky-Expressway (`APEX-ZERO` & `PHANTOM-GT`) · Roaring procedural turbo/BOV & 134/144 BPM Drift-Phonk audio |
| `PLS-004` | **SOLARIS RELIC** | Coming Soon | Hub Spec Preview | 6×5 Astral Clockwork Temple Cluster showcase preview demonstrating multi-game catalog expansion |
| `PLS-009` | **BANGKOK AFTERDARK** | Live | `/play/bangkok-afterdark` | 5×3 · 20 lines · Night Ride 5 free spins ×2 · PixiJS + Three.js · Thai game UI |

## Commercial Pitch & Demo Features

- **Shared Virtual Wallet**: Persistent `10,000.00` demo credits in `localStorage` with instant `+5,000.00` free top-up and 50-spin history drawer.
- **Sales Director Panel (`Shift + D`)**: Discreet presenter console inside playable slots to deterministically queue Combo Cascades, Expanding Wilds, Tandem Sync, Big/Mega/Jackpot tiers, Free Spins, or launch an instant Fireworks / Drift Donut showcase.
- **Bilingual `EN / TH` Localization**: Complete English and Thai UI, paytables, rules, and operator architecture specs.
- **White-Label Operator Boundaries**: Async `OutcomeProvider` and `WalletProvider` adapters cleanly decouple client demo math from UI, 3D rendering, and audio scheduling.

## Scripts

```bash
# Start local development server
npm run dev

# Run unit & Monte Carlo slot math tests (Vitest)
npm test

# Type-check strict TypeScript
npm run typecheck

# Build static production bundle (dist/)
npm run build

# Build and deploy to Cloudflare Workers Static Assets
npm run deploy
```

## Architecture Documentation

- [PRODUCT.md](./PRODUCT.md) — Product capabilities, positioning, and commercial boundaries
- [GLOSSARY.md](./GLOSSARY.md) — Platform and gameplay terminology
- [DESIGN.md](./DESIGN.md) — Nocturnal Concert Rig visual & interaction design system
- [docs/adr/](./docs/adr/) — Architecture Decision Records (`0001`–`0004`)
- [wrangler.jsonc](./wrangler.jsonc) — Cloudflare Workers Static Assets SPA deployment config
