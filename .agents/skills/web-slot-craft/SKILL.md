---
name: web-slot-craft
description: >-
  Production playbook for building commercial white-label web slot and arcade
  platforms (PixiJS v8, Three.js WebGL, Studio Key-Art sprites, GLSL shaders,
  iOS Safari silent-mode Web Audio, and Cloudflare Workers SPA deployment).
  Use when designing, building, or upgrading web slot games, multi-game arcade
  lobbies, or real-time WebGL/PixiJS game effects.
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
- **Distinct Per-Game Reel Geometry:** Give every game a visibly distinct reel
  cell silhouette, lane structure, and cockpit/stage chrome (never reskin the
  exact same rounded-square box across titles).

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
  For high-volatility multi-way (`1,024 Ways`) or cascade-wild math, calibrate
  reel-strip asymmetry (complementary Col 0 / Col 1 weights) and verify long-run
  RTP over **80,000–200,000+ Monte Carlo spins** before shipping.
- Ship a discreet `DIRECTOR` (`Shift+D`) sales panel in every game with
  deterministic triggers for combos, feature wilds, free spins, top jackpots,
  and an instant Grand Pyro/Show button for live client demos.
- For static Cloudflare Workers hosting (`0` D1 `rows_read`), configure
  `wrangler.jsonc` with `"assets": { "directory": "./dist", "not_found_handling": "single-page-application" }`
  and `"observability": { "enabled": true, "traces": { "enabled": true } }`.
- Before shipping any game or lobby change, verify visually on live rendered
  `1440×900` desktop and `390×844` mobile screenshots (idle + mid-win action)
  with 0 console/WebGL/shader errors.
