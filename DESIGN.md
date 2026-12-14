---
name: "PULSE ARCADE & AETHERLAND: MAIN STAGE"
description: "Nocturnal concert light-rig and portrait-first 3D arcade slot design system built on blackened stage slate, aluminum truss hairlines, and three calibrated lighting accents."
colors:
  gold: "#FFB830"
  gold-bright: "#FFD26E"
  gold-tint: "rgba(255, 184, 48, 0.14)"
  cyan: "#00F0FF"
  cyan-tint: "rgba(0, 240, 255, 0.12)"
  magenta: "#FF2A7A"
  magenta-text: "#FF6CA4"
  magenta-tint: "rgba(255, 42, 122, 0.15)"
  stage-ground: "#070911"
  reel-well: "#060912"
  cabinet-shell: "#0A0F1D"
  stage-bay: "#0D1323"
  deck-surface: "#131B31"
  rig-elevated: "#1A2442"
  truss-subtle: "#1A233A"
  truss-hairline: "#26304A"
  truss-strong: "#394A74"
  ink-primary: "#F2F6FF"
  ink-secondary: "#A6B8DD"
  ink-muted: "#8E9FC4"
typography:
  display:
    fontFamily: "'Unbounded', 'Noto Sans Thai', system-ui, sans-serif"
    fontSize: "clamp(2.15rem, 3.2vw, 3.15rem)"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  multiplier:
    fontFamily: "'Unbounded', 'Noto Sans Thai', system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 4.4vw, 2.05rem)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0em"
    fontFeature: '"tnum"'
  headline:
    fontFamily: "'Unbounded', 'Noto Sans Thai', system-ui, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  title:
    fontFamily: "'Unbounded', 'Noto Sans Thai', system-ui, sans-serif"
    fontSize: "0.92rem"
    fontWeight: 700
    lineHeight: 1.24
    letterSpacing: "-0.01em"
  body:
    fontFamily: "'Sora', 'Noto Sans Thai', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: "'Sora', 'Noto Sans Thai', system-ui, sans-serif"
    fontSize: "0.72rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0.03em"
  telemetry:
    fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.76rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0em"
    fontFeature: '"tnum"'
rounded:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  pill: "999px"
spacing:
  2xs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "36px"
  cue-bar: "52px"
components:
  button-gold:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.stage-ground}"
    rounded: "{rounded.sm}"
    padding: "14px 26px"
  button-gold-hover:
    backgroundColor: "{colors.gold-bright}"
  button-cyan:
    backgroundColor: "{colors.cyan-tint}"
    textColor: "{colors.cyan}"
    rounded: "{rounded.sm}"
    padding: "13px 20px"
  button-truss:
    backgroundColor: "{colors.stage-bay}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.xs}"
    padding: "8px 12px"
  button-truss-active:
    backgroundColor: "{colors.gold-tint}"
    textColor: "{colors.gold}"
  stage-slider:
    backgroundColor: "{colors.rig-elevated}"
    textColor: "{colors.cyan}"
    rounded: "{rounded.pill}"
    height: "20px"
  cue-bar:
    backgroundColor: "{colors.stage-ground}"
    textColor: "{colors.ink-primary}"
    height: "52px"
    padding: "0 24px"
  module-card:
    backgroundColor: "{colors.stage-bay}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "14px"
  module-card-hover:
    backgroundColor: "{colors.deck-surface}"
  spin-trigger:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.stage-ground}"
    rounded: "{rounded.pill}"
    width: "72px"
    height: "72px"
  deck-sub-button:
    backgroundColor: "{colors.stage-bay}"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.sm}"
    height: "48px"
    padding: "4px 2px"
  deck-sub-button-vip:
    backgroundColor: "{colors.magenta-tint}"
    textColor: "{colors.magenta-text}"
  stage-telemetry-bar:
    backgroundColor: "{colors.stage-bay}"
    textColor: "{colors.ink-primary}"
    padding: "8px 12px"
  dialog-shell:
    backgroundColor: "{colors.stage-bay}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
---

# Design System: PULSE ARCADE & AETHERLAND: MAIN STAGE

## Overview

**Creative North Star: "The Nocturnal Concert Rig"**

PULSE ARCADE & AETHERLAND: MAIN STAGE treats a multi-game web arcade and its live 3D festival slot as a precision concert lighting rig and show elevation. Rather than floating glowing tiles across generic purple gradients, every surface locks into an architectural grid of blackened stage-slate bays separated by crisp 1px aluminum truss hairlines. The visual restraint of the dark structural shell makes the three calibrated stage lamps—pyrotechnic gold, laser cyan, and drop magenta—hit with genuine theatrical force when reels tumble, Energy Beams fire, or Midnight Free Spins take over the mainstage.

Density is calibrated for dual duty across commercial evaluation and one-thumb play. On desktop, a continuous two-bay elevation pairs a live 9:16 Three.js cabinet framed inside a curved cross-braced truss arch with immediate hero controls, four tabular spec readouts, and an expandable three-bay module shelf. Inside the cabinet and on mobile portrait viewports, every millimeter serves tactile single-thumb ergonomics: a compact 3D stage arena above, an oversized parametric Drop Multiplier and Hype Meter strip in the middle, a recessed 5x3 reel well, and a centered circular spin trigger anchored within natural thumb reach.

**Key Characteristics:**
- Monochromatic cool stage-slate hierarchy (`265°–272°` hue family) rising cleanly from recessed reel wells to elevated rig panels without purple haze.
- Strict three-lamp lighting discipline separating primary gold actions, cyan telemetry and focus cues, and magenta overdrive/bonus states.
- Bilingual display, UI, and monospace typography (`Unbounded`, `Sora`, `JetBrains Mono`, with `Noto Sans Thai` fallback) engineered for zero-jitter live numeric counters.
- Single-mechanism elevation where recessed bays rely solely on structural hairlines and floating surfaces rely solely on deep neutral drop shadows.
- Authored 24px vector stroke iconography (`Icons.tsx`) and inline architectural SVG rigging with zero glyph icons, eyebrow labels, or gradient text.

## Colors

A blackened cool-slate stage architecture illuminated by three strictly segregated concert light sources, paired with high-contrast tinted cool inks (`>= 4.5:1` on dark bays).

### Primary
- **Pyrotechnic Gold** (`#FFB830`): Primary action fill for mainstage launch buttons, the circular spin trigger core, platform brand wordmark, wallet credit values, win count-ups, active Drop Multiplier step, and Big Win celebration titles.
- **Molten Gold Hover** (`#FFD26E`): Elevated hover highlight on solid gold primary action buttons.
- **Pyrotechnic Gold Wash** (`rgba(255, 184, 48, 0.14)`): Translucent surface fill for active truss utility toggles, the Drop Multiplier readout chip, top-up buttons, selected Director triggers, and Big/Mega spin history badges.

### Secondary
- **Laser Cyan** (`#00F0FF`): Secondary action borders and text, universal `:focus-visible` outlines (`2px solid`), live BPM cue indicator, Hype Meter percentage, Energy Beam arcs, active cabinet deck toggles (Turbo/Auto), range slider thumbs, links, and Mega Win headlines.
- **Laser Cyan Wash** (`rgba(0, 240, 255, 0.12)`): Translucent tint backing secondary Operator Spec buttons, active cabinet deck buttons, and Combo history badges.

### Tertiary
- **Drop Magenta** (`#FF2A7A`): Reserved exclusively for high-voltage bonus and overdrive states—Free Spins cabinet border shifts, active Free Spins multiplier ladder steps, VIP Stage Pass frames, Encore Laser Strike wild cells, Hype Meter overdrive end-stop, and Euphoria Jackpot accents.
- **Contrast-Lifted Drop Rose** (`#FF6CA4`): Legibility-tuned magenta ink used whenever magenta typography sits on dark stage bays (Free Spins banner headings, hot `x5+` Drop Multiplier values, VIP button labels, queued Director badges, and Euphoria titles).
- **Drop Magenta Wash** (`rgba(255, 42, 122, 0.15)`): Translucent tint backing VIP Stage Pass buttons, hot Drop Multiplier badges, Director queue indicators, and Euphoria spin history badges.

### Neutral
- **Deep Reel Well** (`#060912`): Deepest recessed backing inside the 5x3 reel matrix so illuminated symbol artwork and laser Energy Beams read cleanly.
- **Blackened Stage Slate** (`#070911`): Root document ground, 3D festival arena base, code blocks, slider thumb cut-out border, and inverse ink on gold or cyan button fills.
- **Cabinet Shell Slate** (`#0A0F1D`): Structural housing backing for the 9:16 playable cabinet container in both hub preview and standalone desktop stage modes.
- **Recessed Stage Bay** (`#0D1323`): Primary recessed container surface for upcoming module cards, native `<dialog>` bodies, the Drop Multiplier telemetry strip, cue wallet readouts, and idle truss/deck buttons.
- **Stage Deck Surface** (`#131B31`): Secondary panel surface for dialog headers and footers, Audio Mix and Auto Spin popovers, spec key-value tiles, paytable cards, spin history rows, and hovered module bays.
- **Elevated Rig Surface** (`#1A2442`): Highest neutral fill for range slider tracks and interactive hover states inside dialogs and bet steppers.
- **Subtle Truss Hairline** (`#1A233A`): Quiet internal 1px dividers separating module card footers, control deck readouts, and resting reel cells.
- **Structural Truss Aluminum** (`#26304A`): Default 1px architectural seam dividing the sticky cue bar, arch bay, telemetry strip, module cards, dialog sections, and truss buttons.
- **Reinforced Truss Frame** (`#394A74`): High-visibility 1px structural frame around the BPM badge, arena mode badges, 5x3 reel frame, bet stepper buttons, and notice callouts.
- **Cool Stage White** (`#F2F6FF`): Primary ink for display titles, headings, active controls, and primary telemetry values on dark surfaces.
- **Cool Slate Secondary** (`#A6B8DD`): Supporting copy ink for hero descriptions, modal leads, card subtitles, and idle sub-button labels.
- **Tinted Telemetry Muted** (`#8E9FC4`): De-emphasized ink for metadata labels, monospace units, cue telemetry keys, and unreached multiplier steps.

### Named Rules
**The Three-Lamp Lighting Rule.** Every accent color maps to one concert lighting job: Pyrotechnic Gold (`#FFB830`) drives primary triggers and credit/win value; Laser Cyan (`#00F0FF`) drives telemetry, focus outlines, secondary actions, and Energy Beams; Drop Magenta (`#FF2A7A`) is withheld for Free Spins, Scatters, VIP Stage Pass, and Hype Overdrive so mode shifts feel unmistakable.

**The Contrast-Lifted Rose Rule.** Saturated Drop Magenta (`#FF2A7A`) is restricted to borders, fills, and light beams; whenever magenta text sits on dark stage bays, switch to Contrast-Lifted Drop Rose (`#FF6CA4`) to hold WCAG AA legibility (`>= 4.5:1`).

## Typography

**Display Font:** `Unbounded` (with `Noto Sans Thai`, `system-ui`, `sans-serif` fallback)
**Body Font:** `Sora` (with `Noto Sans Thai`, `system-ui`, `sans-serif` fallback)
**Label/Mono Font:** `JetBrains Mono` (with `ui-monospace`, `SFMono-Regular`, `monospace` fallback)

**Character:** Monumental wide-stance geometric display forms (`Unbounded`) collide with crisp neo-grotesque interface copy (`Sora`) and precision tabular telemetry (`JetBrains Mono`), echoing broadcast show-control consoles while supporting seamless English and Thai localization.

### Hierarchy
- **Display** (`800`, `clamp(2.15rem, 3.2vw, 3.15rem)`, line-height `1.05`, tracking `-0.025em`): Flagship mainstage hero title (`AETHERLAND: MAIN STAGE`) and full-stage win amount slams (`clamp(2.1rem, 8vw, 3.1rem)`).
- **Parametric Multiplier** (`800`, `clamp(1.75rem, 4.4vw, 2.05rem)`, line-height `1`, `tabular-nums`): Oversized active Drop Multiplier readout (`x1`–`x20`) engineered for extreme scale contrast against the compact telemetry bar.
- **Headline** (`700`, `1.15rem` / `1.1rem` dialogs, line-height `1.2`, tracking `-0.015em`): Catalog section headings, native dialog headers, and four-column hero telemetry values (`clamp(1.05rem, 1.55vw, 1.35rem)`).
- **Title** (`700`, `0.92rem`, line-height `1.24`): Upcoming game module titles, primary gold CTA labels (`0.9rem`, weight `800`), and platform cue-bar wordmark (`1rem`, weight `800`, tracking `0.05em`).
- **Body** (`400`, `1rem` base / `0.95rem` hero lead / `0.88rem` modal lead, line-height `1.5`–`1.6`): Descriptive copy constrained to `62ch`–`65ch` maximum line measure for rapid scanning.
- **Label** (`600`–`700`, `0.72rem`, line-height `1.25`, tracking `0.03em`–`0.04em`): Telemetry keys, cabinet deck captions, control sub-buttons, and status badges; never drops below `0.72rem` (`~11.5px`) even inside compact portrait controls.
- **Telemetry / Mono** (`600`–`700`, `0.72rem`–`0.88rem`, line-height `1.3`, `tabular-nums`): Live BPM clock, demo credit wallet, bet stepper, multiplier ladder steps, paytable figures, spin history timestamps, and TypeScript RGS contract blocks (`0.76rem`, line-height `1.55`).

### Named Rules
**The Tabular Telemetry Rule.** All live numeric readouts—BPM tempo, credit balance, bet levels, win count-ups, Drop Multiplier ladders, RTP specs, and spin history—run with `font-variant-numeric: tabular-nums` and `JetBrains Mono` (or `Unbounded` for monumental Drop Multipliers and Win Tier count-ups) so rapid tick updates never cause horizontal jitter.

**The Direct-Headline Rule.** Display headings (`Unbounded`) open directly without decorative uppercase eyebrows, kickers, or gradient text fills; hierarchy comes from scale contrast, weight (`700–800`), and solid ink against blackened stage slate.

## Layout

PULSE ARCADE operates on a continuous, border-seamed architectural stage grid anchored by a sticky `52px` (`--cue-bar-h`) top SMPTE/BPM cue bar, built on a `4px`-anchored modular spacing scale (`4px`, `8px`, `12px`, `16px`, `24px`, `36px`).

- **Desktop Hub Elevation (`>= 1024px`):** A full-viewport two-column, two-row CSS grid (`minmax(470px, 550px) 1fr` columns; `minmax(0, 1.1fr) minmax(0, 0.9fr)` rows; `min-height: calc(100dvh - 52px)`). The left arch bay spans both rows with a `1px` right truss seam (`#26304A`) and centers the live 9:16 cabinet (`min(392px, 100%)` wide, `min(760px, calc(100dvh - 92px))` tall) inside a cross-braced SVG truss arch. The right column stacks the hero bay (`28px 36px 14px` padding, bottom-aligned above a 4-column telemetry strip) directly over the 3-column upcoming module shelf (`16px 36px 28px` padding, `12px` grid gap).
- **Wide Console Compression (`<= 1340px`):** Hides secondary SMPTE telemetry text inside the cue bar, narrows the left arch bay to `minmax(410px, 460px)`, and reduces right-bay horizontal padding to `24px`.
- **Stacked Hub Layout (`<= 1023px`):** Reflows into a single-column vertical sequence explicitly ordered `hero -> arch -> modules` via named grid areas so visitors read the headline and CTAs before encountering the live `362px × 632px` cabinet and stacked single-column module cards. The telemetry strip compresses to 2 columns (`6px 12px` gap).
- **Standalone Theatrical Stage (`/play/aetherland`):** On desktop (`> 680px`), centers a 9:16 cabinet (`min(446px, calc((100dvh - 28px) * 0.5625))` wide, `min(868px, calc(100dvh - 28px))` tall) over a full-bleed Three.js stage backdrop darkened by a radial scrim, flanked by fixed corner utility rails (`16px` top, `20px` side offsets).
- **Mobile Portrait Full-Bleed (`<= 680px` & `<= 560px`):** Below `680px`, the standalone cabinet drops its outer frame and radius to fill `100vw × 100dvh` edge-to-edge with `env(safe-area-inset-bottom)` deck clearance, shrinks the spin trigger to `68px`, and moves locale/history/director triggers into the compact cabinet topbar. Below `560px`, the hub cue bar collapses BPM pills and secondary text labels to keep the brand, locale, wallet, and history controls collision-free on one row.

## Elevation & Depth

PULSE ARCADE uses a strict hybrid depth model combining recessed architectural framing with deep, neutral dark ambient shadows. Flat surfaces are built from cool-slate tonal steps (`#060912` → `#070911` → `#0D1323` → `#131B31` → `#1A2442`) and `1px` aluminum hairlines; floating layers drop outer borders and detach strictly via soft neutral black shadows paired with backdrop blur (`blur(6px)` over `rgba(4, 6, 13, 0.82)` on modal backdrops).

### Shadow Vocabulary
- **Tactile Action Lift** (`box-shadow: 0 10px 24px -6px rgba(0, 0, 0, 0.72)`): Applied to primary gold CTA buttons and the circular spin trigger so tactile thumb actions float cleanly above the dark deck.
- **Popover Float** (`box-shadow: 0 18px 42px -10px rgba(0, 0, 0, 0.82)`): Applied to floating Audio Mix and Auto Spin control popovers positioned directly off the cue bar or control deck.
- **Modal / Console Canopy** (`box-shadow: 0 32px 80px -12px rgba(0, 0, 0, 0.9)`): Applied to native `<dialog>` modals (Operator Specs, Game Preview, Paytable, VIP Confirm, Spin History drawer) and the floating Sales Director console.

### Named Rules
**The Elevation-Declared-Once Rule.** Recessed architectural surfaces (cards, bay dividers, reel matrix, and the 9:16 cabinet bezel) establish separation through crisp borders (`1px` truss hairlines or `2px` cabinet bezel) with zero box-shadow; floating surfaces (native `<dialog>` modals, Audio Mix and Auto Spin popovers, Sales Director console, and primary gold/spin triggers) drop their outer border and lift exclusively via neutral dark ambient drop shadows (`--shadow-modal`, `--shadow-popover`, `--shadow-spin`).

## Shapes

The geometry balances industrial concert truss precision (sharp hairlines, modular rectangles, and clean internal dividers) with friendly, unmistakable tactile curves on interactive play targets.

- **Corner Radius Scale:** Tight instrumentation (`4px`) for truss utility buttons, BPM pills, wallet readouts, bet steppers, multiplier steps, and paytable thumbnails; tactile controls (`8px`) for primary/secondary CTAs, deck sub-buttons, reel cells, spec tiles, and history rows; major containers (`12px`) for module cards, popovers, dialogs, Sales Director panel, and the 5x3 reel frame; outer proscenium chassis (`16px`) for the desktop 9:16 cabinet bezel (dropped to `0px` on right-edge drawers and mobile full-bleed cabinets); full pills (`999px` / `50%`) reserved for the circular `72px` spin trigger, Hype Meter track/fill, range slider track/thumb, and floating cascade toast pills.
- **Architectural Silhouette:** A single sweeping arched aluminum truss (`560×820` viewBox with outer/inner chords, dashed gold center track, diagonal side cross-bracing, and four shoulder fixture nodes casting cyan, magenta, and gold flank beams) frames the flagship cabinet in the hub without obstructing the playable viewport.
- **Iconography Geometry:** Uniform `24×24` stroked vector icons (`1.85px`–`2.2px` stroke width, round caps and joins) in `src/games/aetherland/vfx/Icons.tsx`; never raw emoji or icon fonts.

### Named Rules
**The Progressive Radius Ladder Rule.** Corner radii scale strictly with architectural containment: `4px` (`--radius-xs`) for tight telemetry badges and truss buttons, `8px` (`--radius-sm`) for CTAs, deck buttons, reel cells, and spec tiles, `12px` (`--radius-md`) for catalog bays, dialogs, popovers, and the reel frame, `16px` (`--radius-lg`) for the 9:16 cabinet chassis, and `999px` (`--radius-pill`) reserved for circular thumb triggers, gauges, and floating toast pills.

## Components

Controls feel machined, immediate, and rhythm-locked—crisp tactile snap feedback (`140ms–180ms`, `cubic-bezier(0.22, 1, 0.36, 1)`) paired with high-contrast cyan focus rings (`2px solid #00F0FF`, `2px` offset) and zero-delay response.

### Buttons
- **Primary Gold CTA:** Solid Pyrotechnic Gold fill (`#FFB830`), dark stage ink (`#070911`), `Unbounded` `800` at `0.9rem`, gently curved edges (`8px` radius), generous touch padding (`14px 26px`), no border, lifted with Tactile Action shadow. Hover shifts to Molten Gold (`#FFD26E`) with `-1px` vertical lift; active presses `1px` down and scales to `0.985`.
- **Secondary Cyan CTA:** Translucent Laser Cyan wash (`rgba(0, 240, 255, 0.12)`), `1px` cyan border (`#00F0FF`), cyan `Sora` `700` label at `0.84rem`, `8px` radius, `13px 20px` padding. Hover intensifies wash to `rgba(0, 240, 255, 0.22)` and elevates label ink to Cool Stage White (`#F2F6FF`).
- **Truss Utility Toggle:** Compact architectural button (`4px` radius, `8px 12px` padding, `1px` `#26304A` hairline, `#0D1323` fill, `0.76rem` `Sora` `600`). Hover shifts border to cyan and fill to `#131B31`; pressed/active states flip to gold border (`#FFB830`), gold wash, and gold ink. Disabled controls drop to `0.48` opacity with `not-allowed` cursor.

### Inputs / Range Sliders
- **Stage Audio Mixer Slider:** Native `<input type="range">` styled across WebKit and Firefox with a `6px` full-pill track (`#1A2442`) inside a `20px` touch target and a `16px` circular Laser Cyan thumb (`#00F0FF`) cut cleanly from the track by a `2px` Blackened Stage Slate (`#070911`) ring. Paired with `Sora` labels and right-aligned tabular monospace percentage readouts.

### Cards / Containers
- **Upcoming Game Module Bay:** Interactive `<button>` card (`12px` radius, `14px` padding, `min-height: 168px` on desktop, `#0D1323` bay fill, `1px` `#26304A` hairline, zero shadow). Displays `Unbounded` title, concise subtitle, tabular monospace code (`PLS-002`) + grid/paylines/BPM telemetry, and a `1px` subtle hairline footer (`#1A233A`) separating sample RTP from the locked gold `Coming Soon` status badge. Hover illuminates the perimeter in the module's high-contrast accent, elevates fill to `#131B31`, and lifts `-2px`.
- **Spec Key-Value & Paytable Tiles:** Recessed tiles (`8px` radius, `12px 14px` padding, `#131B31` surface, `1px` `#26304A` hairline) pairing `0.72rem` muted labels with tabular `JetBrains Mono` strong values.

### Navigation & Dialogs
- **Top SMPTE / BPM Cue Bar:** Full-width sticky `52px` console strip (`rgba(7, 9, 17, 0.94)`, `1px` bottom `#26304A` hairline) anchoring the platform wordmark + pulse waveform icon, live `128.0 BPM` badge with a beat-synced `7px` cyan dot (flashing gold and scaling `1.45` on each beat), optional mid-bar engine telemetry, Audio Mix popover button, bilingual `EN / TH` toggle, compact demo wallet chip with gold `+5K` top-up trigger, and Spin History drawer button.
- **Native `<dialog>` Modals & Drawers:** Centered modals (`min(92vw, 760px)`, `12px` radius, `border: none`, Modal Canopy shadow, `220ms` expo entrance) and right-edge drawers (`min(94vw, 440px)`, `100dvh`, `0px` radius, `240ms` slide-in) sharing a structured `#131B31` header/footer seam (`1px` `#26304A`) around a scrollable `#0D1323` body and `blur(6px)` dark backdrop. Reduced-motion queries disable modal, drawer, reel, and shake animations cleanly.

### Circular Tactile Spin Trigger & Single-Thumb Control Deck
- **Single-Thumb Control Deck:** Anchored at the bottom of the 9:16 cabinet (`8px 12px` padding plus bottom safe-area inset, top `1px` `#26304A` seam). Top strip arranges Balance, center Bet stepper (`24×24px` `4px`-radius `−`/`+` controls), and right-aligned gold Win readout in a 3-column grid; bottom 5-column row centers the circular spin trigger between four `48px`-tall `8px`-radius sub-buttons (VIP Stage Pass in Drop Magenta tint/rose ink, Turbo, Auto with floating popover grid, and Paytable).
- **Circular Spin Trigger:** `72×72px` (`68×68px` below `680px`) circular tactile button (`50%` radius, no border, Tactile Action shadow) shaded with a metallic radial gradient that shifts by game mode—amber-gold at rest, electric cyan while spinning (`STOP`), and vivid magenta during Free Spins—with an optional floating `24px` pill counter badge anchored top-right for remaining Auto or Free Spins.

### Drop Multiplier Ladder & Hype Meter
- **Stage Telemetry Bar:** Compact horizontal instrument strip (`8px 12px` padding, `#0D1323` bay fill, `1px` bottom seam) pairing an oversized parametric Drop Multiplier badge (`min-width: 72px`, `Unbounded` `800`, gold by default, flipping to magenta border and rose ink at `x5+` or Free Spins, popping `1.24×` on step-up) beside a 5-step tabular monospace ladder (`x1 x2 x3 x5 x10` base / `x2 x4 x6 x10 x20` Free Spins) stacked over the `9px` full-pill Hype Meter progress bar (filling via a cyan → gold → magenta gradient over `360ms` expo easing and pulsing when Encore Laser Strike charges to `100%`).

## Do's and Don'ts

### Do:
- **Do** declare elevation once per surface: use crisp `1px` truss hairlines (`#26304A` / `#394A74`) for recessed cards and bays, or borderless neutral drop shadows (`--shadow-spin`, `--shadow-popover`, `--shadow-modal`) for floating overlays and tactile gold buttons.
- **Do** reserve Drop Magenta (`#FF2A7A`) strictly for Free Spins, Scatters, VIP Stage Pass, and Hype Overdrive, and pair it with Contrast-Lifted Drop Rose (`#FF6CA4`) whenever magenta text renders on dark bays.
- **Do** apply `font-variant-numeric: tabular-nums` with `JetBrains Mono` (or `Unbounded` for monumental multipliers and win amounts) on every live counter, BPM display, balance, paytable, and history cell.
- **Do** render all UI iconography through authored `24×24` SVG stroke icons (`src/games/aetherland/vfx/Icons.tsx`) and maintain `2px solid #00F0FF` `:focus-visible` outlines across every interactive control.
- **Do** keep native `<dialog>` elements free of unconditional `display` rules (applying flex layout only under `dialog[open]`) and suppress kinetic reel, shake, and entrance animations inside `@media (prefers-reduced-motion: reduce)`.
- **Do** load and pair `Noto Sans Thai` behind `Unbounded` and `Sora` so bilingual `EN / TH` switches retain consistent visual weight and baseline alignment without layout overflow.

### Don't:
- **Don't** combine outer card borders with `box-shadow` drop shadows on the same container, and don't introduce hard offset shadows or colored neon glow shadows outside Three.js/SVG light beams.
- **Don't** add decorative uppercase eyebrows, kickers, or gradient text fills (`background-clip: text`) above `Unbounded` headlines.
- **Don't** substitute dark-purple crypto-casino backgrounds or rainbow gradients for the monochromatic cool stage-slate ramp (`#060912`–`#1A2442`) except when shifting the cabinet shell into dedicated Midnight Free Spins overdrive.
- **Don't** drop interactive labels or telemetry readouts below `0.72rem` or let buttons shrink below comfortable single-thumb touch ergonomics inside the portrait cabinet deck.
- **Don't** use raw Unicode emoji, system display fonts, or third-party icon fonts in place of the authored SVG icon set and loaded display/body/mono fonts.
