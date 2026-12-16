# ASTRA BRIEF — PULSE ARCADE AAA+ Visual Standard & `TRIPLE ROCKET FORTUNE` (`PLS-011`)

> **Repository:** `https://github.com/jkripper62/pulse-arcade` (branch `main`, latest rules commit `24389f6`)  
> **Live Showcase:** `https://pulse-arcade.booktoborkor.workers.dev`  
> **Reference Mechanics Live Now:** `/play/beanstalk-fortune` (`ADR-0006`)  
> **Active Flagship in Production:** `/play/triple-rocket` (`PLS-011` — **TRIPLE ROCKET FORTUNE**)

---

## 1. Executive Mandate from Owner & Customer (2026-12-16)

1. **NO MORE CHILDS-BOOK / PASTEL / LOW-POLY GRAPHICS — STRICTLY `AAA+` ADULT LUXURY CASINO SPECTACLE:**
   - Customer feedback on `Beanstalk Fortune`: mechanics and manual Hold & Win pacing are right, **but** bright pastel fairytale visuals feel too soft/childish for real casino players.
   - Owner's explicit directive: **"ทำให้กราฟิกเป็นเกมระดับ AAA+ เลย ไม่เอาแบบเด็กๆ แล้ว ไม่เอาแบบโพลีกอน"** (codified permanently in `AGENTS.md`, `GLOSSARY.md`, and `.agents/skills/web-slot-craft/SKILL.md` at commit `24389f6`).
2. **FLAGSHIP GAME #1 FOR CUSTOMER LAUNCH — `TRIPLE ROCKET FORTUNE` (`PLS-011`):**
   - Customer explicitly requested the iconic land-based Vegas **3-Rocket / Firecracker Slot** (*Bao Zhu Zhao Fu* / *Rising Rockets — TRIPLE POP!*) because players immediately recognize it and crave an online version — **powered by the exact `beanstalk-fortune` system (`ADR-0006`)** + **AAA+ nocturnal luxury pyro graphics & heavy VFX** (`Dragon Bass Temple` × `Golden Trinity Fortune` visual tier).

---

## 2. Mandatory AAA+ Visual & Motion Law (Read `AGENTS.md` First!)

### A. Zero-Polygon & Zero-Childish Ban (3 Levels)
- **NO Low-Poly 3D Primitives:** Never build characters, vehicles, vessels, rockets, or props out of `BoxGeometry`, `CylinderGeometry`, `ConeGeometry`, or flat polygonal meshes.
- **NO Flat 2D Canvas / SVG Vector Props:** Never draw bowls, coins, rockets, reel symbols, or prize medallions with `ctx.arc` or flat SVG shapes. Every visual prop MUST be a **high-detail Studio Key-Art / Transparent RGBA PNG Sprite** (Magnific / Nano Banana, alpha-normalized `252–254 → 255`, trimmed with ~3% margin, provenance-embedded with `0 missing`) or textured PBR GLB.
- **NO Plain Angular CSS Boxes / Dev Badges:** Every spin centerpiece, action plaque, and corner ornament uses bespoke Magnific transparent RGBA 3D chrome (`ui-spin-*.png`, `ui-btn-*.png`, `ui-corner-*.png` with **blank smooth centers** at `z-index: 0; pointer-events: none` beneath `z-index: 2` localized labels). Never show `PIXIJS v8`, `96.7% sample`, or `BPM / LINES` over the player stage (keep technical specs inside the Paytable modal).

### B. High-Contrast Luxury Lighting Benchmark
- **Benchmark:** `Dragon Bass Temple` × `Golden Trinity Fortune` × `Triple Rocket Fortune` (PG Soft / Aristocrat flagship polish).
- **Default Palette Discipline:** Deep nocturnal / obsidian-crimson / volumetric luxury backgrounds + dark high-contrast `5×3` reel wells framed in gleaming 24K molten gold so jewel symbols, 3-color glowing rockets, sparks, and massive numbered Hold & Win coins pop off the screen.

### C. Mandatory 3-Layer AAA+ VFX & Juice Stack (60fps Smooth, Zero Stop-Motion)
1. **Living Ambient Stage:** Nonstop 60fps life — sparkling fuses, drifting embers, volumetric lights, distant night-sky fireworks, smooth sinusoidal sway/breathing (NEVER choppy stop-motion).
2. **Tactile Impact & Recoil:** Elastic cushioned reel landings, **Bezier Comet Trails** when colored tokens fly up, damped-spring **"ดุ๊งๆ"** recoil + spark bursts on impact.
3. **Full-Screen Climax Pyro:** Slow-mo suspense + accelerating heartbeat on 2+ Scatters / 1 respin left / 12–14 of 15 locked cells; Screen Shake + GLSL Shockwave + Multi-Wave Fireworks + Coin Fountain + ElevenLabs Studio Voiceovers (`StudioAudioBank` with BGM ducking) on Features, Major/Grand Wins, and **TRIPLE POP!**
- **Optional Video Loops:** Compressed **Google Flow / Veo / Magnific Video** loops are allowed for backdrops, intros, or big-win cutscenes with static image fallbacks (never stalling spin FPS).
- **License Hygiene:** Keep any local evaluation Spine runtime strictly out of public builds (build/deploy public releases via clean temporary `git worktree` at `origin/main` with `SPINE_FILES_IN_DIST=0`).

---

## 3. Core Game Specification — `TRIPLE ROCKET FORTUNE` (`PLS-011`)

Built on the **exact proven `ADR-0006` math & interaction architecture of `beanstalk-fortune`**:

| System Pillar | Specification |
| :--- | :--- |
| **3 Vertical Sparkling Rockets (Above `5×3` Reels)** | **Purple (`ULTRA SPINS`):** Boosts locked coins `×2`/`×3` · **Red (`DOUBLE UP`):** Collector coin + **Grand Firework Wheel** · **Green (`EXTRA SPINS`):** Resets Hold & Win quota to **`4`** instead of `3` |
| **Unified 3-Color Collection Tokens** | Identical chunky ornate 3D Rocket silhouette in **Purple / Red / Green** (`token-rocket-{purple,red,green}.png`) flying up along blazing Bezier trails |
| **3-Stage Visual Growth (NO `2/15` Text!)** | **Stage 1 (Lit Fuse)** → **Stage 2 (Tall Blazing Cluster)** → **Stage 3 (Colossal Sparkling Overdrive showering continuous white-gold sparks!)** |
| **Trigger Logic (`ADR-0006`)** | Independent random **Pot Pop** roll on every rocket fly-up (can fire **SOLO / DOUBLE / TRIPLE POP!** simultaneously) + hidden Safety Pity Ceiling + selective reset + per-bet persistence + transparent Paytable disclosure |
| **High-Volatility Economy (200k–1M Verified)** | **`~96.5%` Total RTP** = **`~26%` Base Game** (`~30%` rhythm hits + **`~56%` base rocket fly-up rate**) + **`~70.5%` Manual Hold & Win + Jackpots** (`MINI 20×`, `MINOR 100×`, `MAJOR 1000×`, `SUPER 2500×`, `GRAND 5000×`) |
| **Manual-First 15-Cell (`5×3`) Hold & Win** | ALWAYS starts **`autoBonus = false`** (manual player SPIN every respin; optional OFF-by-default Auto toggle). Huge bold numbered coins (`50`, `250`, `1,000`), slow-mo suspense on `1` life left or `12–14/15` cells, **`15/15` = GRAND JACKPOT!** |
| **Interactive Grand Firework Wheel** | Manual-tap 10-wedge wheel (`MINI`–`GRAND` + `×2 ALL COINS`); center hub drawn **after** `ctx.restore()` so hub text stays upright |
| **Commercial Extras** | `BUY PASS` (`80×` Single Rocket / `200×` **TRIPLE POP!**) · `DIRECTOR` (`Shift+D`) 5 live pitch cues · `Shift+F` Stage-3 Overdrive showcase · Full-bleed `GameSplashLoader` + dynamic `document.title` · iOS Safari silent-mode Web Audio (`iosUnlock.ts`) |

---

## 4. Responsive Zero-Gap Layout Law (Honor Magic V3 / Foldable Proof)

Verified across **5 real-device viewports** (`980×1850` Honor V3 Telegram WebView, `412×915` Honor V3 Folded, `780×860` Honor V3 Unfolded, `390×844` iPhone Portrait, `1440×900` Desktop):
- **Flip Flex Priority on Mobile/Foldable (`< 1024px`):**
  - Top 3-Rocket Stage = **Elastic Hero Stage** (`flex: 1 1 auto; min-height: 150px`) so all extra vertical screen height expands the towering sparkling rockets seamlessly with **`0px` dark vertical voids**.
  - `5×3` Reel Board = **Skin-Tight Aspect Lock** (`flex: 0 0 auto; aspect-ratio: 5 / 3.38; max-height: 46dvh`) paired with PixiJS `cellH <= cellW * 1.16` guard inside `RocketReelBoard.ts`.
  - Cabinet uses `container-type: inline-size` (`cqw` scaling) + `width: min(100%, max(480px, calc(100dvh * 0.56)))` so tall Telegram WebViews (`980×1850`) fill full width cleanly instead of turning into a skinny strip.
- **Impeccable Gate:** `npx.cmd impeccable detect --json` MUST return `[]` (**0 findings**) across all routes (no colored blurred `box-shadow`, no `repeating-*-gradient`, no `>8`-vertex `clip-path`, no purple/violet gradient pills, WCAG contrast `>= 4.5:1`, zero `text-occlusion`, zero `buried-raster`).

---

## 5. Essential Reading Checklist for Astra

1. `AGENTS.md` — Non-negotiable workspace rules, Windows PowerShell (`npm.cmd`/`npx.cmd`, `;`), AAA+ visual standard, and clean worktree deploy protocol.
2. `.agents/skills/web-slot-craft/SKILL.md` — Complete technical playbook (PixiJS v8, Magnific RGBA pipeline, `ADR-0006` 3-Pot Hold & Win, iOS silent-mode audio).
3. `GLOSSARY.md` & `docs/adr/0006-three-pot-perceived-growth-hold-and-win.md` — Canonical domain vocabulary and architectural decision record.
4. Reference Implementations:
   - Math & Zero-Gap Responsive Reference: `src/games/beanstalk-fortune/` + `src/styles/beanstalk.css`
   - AAA+ Luxury Visual Chrome Reference: `src/games/dragon-bass/` + `src/styles/dragon.css`
   - New Flagship Target: `src/games/triple-rocket/`
