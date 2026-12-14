# Use Vite + TypeScript + React Shell with a Decoupled Three.js Engine

We chose Vite, strict TypeScript, and React for the **Arcade Hub** and HUD shell while keeping Three.js rendering, slot math, and audio scheduling in framework-agnostic TypeScript modules, outputting a static `dist/` bundle. This balances fast multi-game commercial maintainability, unit-testable slot math, and 60fps 3D performance without React re-render overhead.

## Considered Options

- **Zero-build HTML + CDN ES Modules (Importmap):** Rejected because scaling to multiple **Game Modules**, strict TypeScript math verification, i18n bundles, and commercial white-label handoff becomes fragile without a proper build pipeline and automated test runner.
- **Full React Three Fiber (R3F) tightly coupled to UI state:** Rejected so the 3D mainstage engine stays cleanly decoupled, lightweight, and portable even if an **Operator** embeds the engine outside React.
