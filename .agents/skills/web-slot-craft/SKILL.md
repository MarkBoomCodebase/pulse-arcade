---
name: web-slot-craft
description: >-
  Production playbook for building commercial white-label web slot and arcade
  platforms (PixiJS v8, Three.js WebGL, Magnific MCP 3D rigged GLB, ElevenLabs
  themed voiceovers & studio SFX, Studio Key-Art sprites, GLSL shaders, iOS
  Safari silent-mode Web Audio, and Cloudflare Workers SPA deployment). Use when
  designing, building, or upgrading web slot games, multi-game arcade lobbies,
  or real-time WebGL/PixiJS game effects.
---

# Commercial Web Slot & Arcade Craft

Use this playbook when building sellable, mobile-first (9:16 portrait + desktop
theatrical backdrop) web slot games and multi-game arcade hubs.

## 1. Visual Engine & Art Pipeline Selection

- **Default for PG Soft–grade commercial slots (Free, MIT):** Prefer
  **`PixiJS v8`** (WebGPU/WebGL2) + **Studio Key-Art Pre-rendered Sprites** +
  **Custom GLSL Shaders** over hand-coded procedural 3D primitives.
  - **Match animation technique to character locomotion:**
    - Use a subdivided **`PIXI.MeshPlane` (24×16)** only for stationary/anchored
      boss busts (e.g., an altar dragon breathing or lunging in place).
    - For **roaming, swimming, flying, or playful arena characters** (e.g.,
      swimming koi, drifting mascots), NEVER bake them into a static plate and
      wobble it. Generate a **clean character-free environment backdrop** and
      render **real-time articulated actors** (multi-segment kinematic spines,
      curved Bezier silk fins/limbs, cast shadows, autonomous steering, wake
      trails, interactive tap/pointer response, and celebratory leap/breach arcs).
    - Avoid layering crude flat vector props on top of studio-painted plates;
      let studio art handle environment details and keep procedural overlays
      limited to refined lights, particles, wakes, and articulated actors.
  - Render high-pay/special slot symbols as 1:1 studio pre-rendered jewel plates
    on matching dark obsidian grounds inside sculpted GPU metallic frames
    (avoids jagged chroma-key halos).
  - Apply GPU vertical `BlurFilter` motion blur during fast spin, elastic
    spring-bounce landings, diagonal liquid-gold foil sheen, and a custom GLSL
    screen-space **Shockwave Distortion Filter** on major wins.
- **When using `Three.js` (e.g., 3D racing highways or kinetic stages):**
  - Use HDR `THREE.HalfFloatType` `WebGLRenderTarget` with `UnrealBloomPass`
    tuned to selective glow (`threshold: 0.90`, `strength: 0.28`, hard cap
    `<= 0.48`, `radius: 0.30`) and low `scene.environmentIntensity` (`0.22–0.28`)
    so nocturnal scenes never wash out into milky glare.
  - Never mount duplicate hero characters or hero vehicles inside the wide
    desktop `backdrop` canvas behind a centered 9:16 cabinet.

## 1b. Magnific AAA Asset, 3D GLB & ElevenLabs Voiceover Pipeline

When Magnific MCP is connected, use it to elevate every game to AAA commercial polish:

- **Session & Concurrency Discipline:** Call `magnific_start` first to verify plan/credits and concurrency caps (`image: 24`, `video: 8`, `audio: 4`). Batch `creations_wait` with 1–8 IDs (omit `timeoutSeconds`, never re-submit queued/running jobs), and never display internal Magnific creation IDs in user-facing responses.
- **3D Rigged Hero Characters (`models3d_generate` + `Tripo-P1`):**
  - Generate an isolated full-body 3D character turnaround/key-art image first, then run `models3d_generate` (`Tripo-P1`, `rig: true`).
  - **Orientation Gotcha:** Tripo rigged humanoid GLBs export facing **`+X`** by default — apply `root.rotation.y = -Math.PI / 2` in Three.js (`GLTFLoader`) so the hero faces straight toward the `+Z` camera, then animate rigged spine/arm/staff bones procedurally on beat ticks and feature triggers.
- **Theme-Matched ElevenLabs Voiceovers & Studio SFX (`audio_tts` + `audio_sfx_generate`):**
  - Always call `audio_tts_direction` before authoring `audio_tts` scripts. For `eleven_v3`, use short inline `[tag]` cues (`[excited]`, `[shouting]`, `[commanding]`, `[enchanted]`, `[playful]`), `stability: 0.35`, CAPITALS + ellipses for punch (never SSML tags).
  - Cast **one distinct ElevenLabs voice per game** from `audio_voices_list` matching its world (e.g., EDM MC, gritty drift announcer, thunderous dragon guardian, Japanese shrine spirit, midnight Bangkok host).
  - Generate **3 event voiceovers** (signature feature/wild trigger, Free Spins trigger, Major/Grand Win) + **1 signature 3s studio SFX** (`audio_sfx_generate`) per game under `public/assets/<gameId>/`.
  - Play all voiceovers & SFX via `StudioAudioBank` (`src/core/studioAudio.ts`) with **automatic BGM ducking (`duckRatio: 0.34–0.40`)**, exclusive anti-overlap VO channel, and cooldown guards, paired with a floating broadcast callout banner (`src/styles/voiceBanner.css`) and a signature theme VFX burst (laser cones, warp speedlines, flame vortex, lotus petals, sky-lanterns/neon arcs).
- **Audio Asset Verification:** Confirm every MP3 under `public/assets/<gameId>/` is served at `/assets/<gameId>/*.mp3` (absolute path so nested routes and iframes resolve cleanly) and returns HTTP `200 OK` on `vite preview`.
- **Swarm + MCP Delegation Rule:** Native Swarm workers (`swarm{action:"add"}`) do NOT have MCP servers attached. When running `/swarm` on a task that needs Magnific generation, spin up a dedicated coordinator subagent via `define_subagent(EnableMCPTools: true, EnableWriteTools: true)` + `invoke_subagent` so Magnific asset production runs in parallel with the code swarm workers.
- **Media Fact-Check (Client Recordings):** iOS strips VoIP/Telegram call audio during Screen Recording (`-91.0 dB` silent AAC tracks). Always verify amplitude with `ffmpeg -i <file> -af volumedetect -f null -` before assuming speech exists in a user-provided recording.
- **Transparent RGBA 3D UI Chrome, Vessels & Treasure Tokens (`images_generate` + `images_remove_background`):**
  - Generate isolated subjects on solid pure black backgrounds; for button plaques and spin gongs, explicitly prompt for a **completely blank smooth center panel** (no baked text, letters, or arrows) so localized TH/EN labels and custom theme icons render crisply on top.
  - Run `images_remove_background` on every sprite to obtain true 4-channel RGBA PNGs (`89 50 4E 47`), normalize neural-matting near-opaque interior alpha (`252–254 -> 255`) while keeping smooth anti-aliased edge ramps, trim excessive transparent padding leaving ~3–4% breathing margin, and resize to crisp web targets (`~512px` vessels, `256×256` tokens & spin medallions, `320×148` horizontal button plaques, `192×192` corner brackets).
  - Visually inspect every final on-disk PNG via `read_file` before wiring, then embed provenance with `impeccable embed-prompt` and verify `0 missing` via `--scan`.

## 2. Multi-Game Arcade Lobby UX

- **Visual Table First (Zero Text Wall):** On `/` (both `1440×900` desktop and
  `390×844` mobile), lead immediately with a compact header + category filter
  bar + full-bleed **16:9 Game Cover Thumbnail Grid** (4-column desktop,
  2-column mobile) so players see playable covers on the first screen without
  scrolling past prose or a heavy embedded game cabinet.
- **Lazy-Load Heavy Engines:** Code-split each game module (`React.lazy` +
  separate `vendor-three` / `vendor-pixi` chunks) so the lobby opens instantly
  on mobile networks.
- **Lobby BGM + Clean Handoff:** Play an exciting procedural Lobby BGM loop
  armed on first touch, with a live beat-synced equalizer indicator; always stop
  Lobby BGM cleanly when mounting a game module so soundtracks never overlap.
- **Priority Ranking & Game Detail Stage:** Provide compact Top-Hits / High-RTP sorting, an inline `PRIORITY` reorder mode persisted in `localStorage` (`src/core/priority.ts`), and a `SPECS` trigger opening a `GameDetailStage` modal (`MAX WIN`, `VOLATILITY`, `RTP`, `FEATURES`, `< Back To Games`, `Full Screen`, `PLAY NOW`). Always root game tiles in `<article>` with sibling `<button>` actions so interactive buttons are never nested.
- **Distinct Per-Game Reel Geometry & Bespoke Themed Controls:** Give every game a visibly distinct reel cell silhouette, tactile button language (e.g., DJ jog-wheel pads, chamfered carbon rocker switches, notched imperial lacquer seals, Omamori petal porcelain, octagonal chiseled temple slabs, neon-tube plaques), and cohesive cabinet chrome. Keep blurred `box-shadow` bevels strictly achromatic (`rgba(0,0,0,...)` / `rgba(255,255,255,...)`) and telemetry strips flat hairlines to avoid `impeccable detect` `dark-glow` and `nested-cards` findings.

## 2b. Slow-Mo Anticipation & Suspense Pacing

Every playable slot MUST build emotional tension on **2+ landed Scatters** and
**final-reel Major Wins (`BIG`/`MEGA`/`JACKPOT`)**:

- **True Deceleration (Slow-Mo Crawl):** Extend tease reel duration to
  `~1.15s` normal (`~0.42s` turbo) using a cancellable sleep (`<=25ms` abort on
  tap-to-skip). Smoothly **decelerate** reel speed (cubic/power ease-out) while
  **clearing vertical motion blur** so symbols visibly crawl past one by one
  instead of speeding up into an unreadable blur.
- **Spotlight Focus:** Dim non-active columns (`alpha ~0.44–0.50`), frame the
  active tease column with an animated scanning neon/gold border + rising
  sparks, and show a compact pulsing bilingual callout badge.
- **Heartbeat Tension Audio:** Drive an accelerating heartbeat sub-drum +
  pitch-rising synth riser during the tease window, resolving with a sub-bass
  impact chord on a hit or a soft descending exhale on a near-miss.

## 2c. Multi-Character Honest Collection & Fairness Architecture

When building multi-character / 3-pot collection slots (e.g., `GOLDEN TRINITY FORTUNE`, `ADR-0005`):

- **Per-Bet Vault Isolation:** Persist independent character vaults keyed by `betLevel` (`vaultsByBet[betLevel]`) so switching stakes never leaks low-bet grind into high-bet triggers, and switching back restores exact prior progress.
- **Honest Fixed-Threshold + Carryover:** Display exact `current / target` counts paired with Color + Shape dual coding (`⬡ / ✿ / ◆`). Never use fake perceived-persistence progress bars or adapt RNG to player loss history. On trigger, apply **surplus carryover** (`next = current - target`) and **selective reset** (untriggered sibling characters keep their counts untouched).
- **Atomic Scenarios & Crash Recovery:** Explicitly support and separate `Base Win` vs `Collection Delta` across all 7 cases (`CASE 01` No-Win+Collect through `CASE 07` Dual/Triple Synergy Bonus), enforce `idempotencyKey` replay guards, and persist active Free Spins / pending rewards so browser refresh resumes cleanly.
- **Speed Invariance:** Support Normal, Turbo, and tap-to-Skip timelines (`AnimationController`) without ever altering server-resolved payouts, carryover, or vault state.
- **Studio-Sprite Growing Treasure Mounds (`StudioVaultShrine`):** Never reuse flat 2D Canvas vector bowls or microscopic 26px avatar circles across games. Render each guardian portrait large behind a game-specific 3D vessel (`loading="eager"`, `decoding="sync"`, radial `mask-image` blend), stack a 28-piece depth-sorted pyramid of real transparent `tokenSpriteSrc` PNGs (`Stage 0` seed → `Stage 4` overflowing spillover/tremor/sunbeams → `Stage 5` spinning PNG fountain), and draw the **Front-Lip Overlay** (lower vessel slice drawn over Row 0) so base treasures sit physically *inside* the cauldron/urn/pedestal. Ensure `Shift+F` demo hotkeys sync both the visual Stage-4 mounds and HUD numeric counters without mutating persisted vaults.

## 2d. Bespoke Per-Game UX/UI Chrome & Pre-Game Splash Loader

- **Zero Cross-Game UI Reuse:** Give each game its own sculpted 3D spin centerpiece (`ui-spin-*.png`), theme-carved action plaques (`ui-btn-*.png`), mirrored 4-corner frame ornaments (`ui-corner-*.png`), bespoke solid calligraphic SVG icon module (never shared thin wireframe icons), and custom multiplier/meter bar matching the game's material palette.
- **Clean Player Stage:** Keep developer/engine tags (`PIXIJS v8`, `96.7% sample`, `130 BPM / 25 LINES`) off the live stage sky and inside the Paytable/Info modal. Verify desktop floating cue bars keep clear horizontal separation from the cabinet (`>= 48px`) and verify both **TH and EN** labels sit single-line without wrapping/clipping at `1440×900` and `390×844`.
- **Themed Pre-Game Splash Loader (`GameSplashLoader`):** Register every live game in `GAME_SPLASH_THEMES` (`src/core/visual/GameSplashLoader.tsx`) with verified disk paths for its full-bleed backdrop (`opacity: 1`, localized bottom scrim `< 0.78` alpha), themed emblem, TH/EN feature highlights, and `preloadUrls`. Render `GameSplashFallback` as the `<Suspense>` fallback and mount `GameSplashLoader` non-blockingly over the route (parallel `new Image()` preload blended with ~`1250ms` `rAF` ramp, `450ms` under `prefers-reduced-motion`, tap-to-skip at `>= 55%`, auto-dismiss at `100%`) while updating `document.title` dynamically per game.

## 3. Canvas VFX & Shader Anti-Defect Checklist

- **Additive 2D Canvas Glows / Fireworks:** Always use **same-hue zero-alpha**
  outer radial gradient stops (`rgba(r, g, b, 0)` — never `rgba(0, 0, 0, 0)`,
  which creates black rings under `globalCompositeOperation = 'lighter'`) and
  set `mixBlendMode: 'screen'` on the `<canvas>`. Scale spark/flash radii
  proportionally to `Math.min(width, height)`.
- **PixiJS v8 Custom GLSL Filters:** Compute `uInputSize`/`uOutputFrame` UV
  normalization inside the vertex shader and pass `out vec2 vNormUv` to the
  fragment shader to prevent cross-stage uniform precision compile errors across
  WebGL1 and WebGL2.
- **Asset Provenance:** Embed generation prompts into every shipping raster via
  `impeccable embed-prompt "<file>" --prompt "<prompt>"` (explicit `--prompt`
  flag required) and verify zero missing rasters with `--scan`.

## 4. iOS Safari / iPhone Web Audio Unlock (Silent-Mode Proof)

Pure Web Audio API on iOS defaults to `AVAudioSessionCategoryAmbient` (muted if
the physical iPhone Silent Switch is ON) and adds an `'interrupted'` state.
Every game/lobby audio engine MUST:

1. Synchronously set `navigator.audioSession.type = 'playback'` (guarded in
   `try/catch` for Safari 17+).
2. Synchronously play a valid 0.05s silent PCM WAV data URI via a non-muted
   singleton `<audio playsinline>` element inside the active user gesture
   (switches iOS 15/16/WKWebView/iOS Chrome into playback category).
3. Synchronously play a 1-sample silent `AudioBufferSourceNode` into
   `ctx.destination` and call `ctx.resume()` **before** any `await`.
4. Check `ctx.state !== 'running'` (covering both `'suspended'` and iOS
   `'interrupted'`), attach `statechange` + capture-phase
   `touchstart`/`touchend`/`pointerdown`/`click` + `visibilitychange`/`pageshow`
   recovery listeners, and resync lookahead `nextStepTime` after resume so beats
   never burst.

## 5. Commercial White-Label & Verification Gate

- Keep RNG math and balances behind async `OutcomeProvider` and
  `WalletProvider` interfaces (client demo out of the box, RGS-ready for B2B).
  For high-volatility multi-way (`1,024 Ways`), cascade-wild, or `6×5`
  Pay-Anywhere (`8+` matching + `×2–×500` persistent Free Spins Multiplier Orbs)
  math, calibrate symbol/orb/scatter weights and verify long-run RTP, hit rate,
  and Buy-Feature average return over **80,000–200,000+ Monte Carlo spins**
  before shipping.
- Ship a discreet `DIRECTOR` (`Shift+D`) sales panel in every game with
  deterministic triggers for combos, feature wilds, free spins, top jackpots,
  and an instant Grand Pyro/Show button for live client demos.
- For static Cloudflare Workers hosting (`0` D1 `rows_read`), configure
  `wrangler.jsonc` with `"assets": { "directory": "./dist", "not_found_handling": "single-page-application" }`
  and `"observability": { "enabled": true, "traces": { "enabled": true } }`.
- Before shipping any game or lobby change, verify visually on live rendered
  `1440×900` desktop and `390×844` mobile screenshots (idle + mid-win action)
  with 0 console/WebGL/shader errors.
