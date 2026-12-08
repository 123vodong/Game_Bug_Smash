# src/three/

Optional Three.js renderer (the 2D Phaser client stays the default). Unknown champions or fx kinds must fall back to defaults and never throw.

- `fx/router.js` maps server `fx` messages to effects (per-champion `FLAIR`, `ATK_STYLE`); `fx/statusfx.js` handles newer event kinds; `fx/identity.js` holds skill looks.
- Per-skill VFX: `fx/skills/<champion>.js` (`cast(k, m)` at cast, `land(k, m, x, y)` at impact) using `fx/skills/kit.js` helpers; register in `fx/skills/index.js`.
- Characters: `units/champions.js`, `assets/skill-assets.js` (poses), `fx/signature-layers.js`, `fx/sprites.js`. DOM HUD in `hud/`, screens in `screens/`.
- Look at it only when asked (headless Chrome with `playwright-core` from `tools/playtest/node_modules`).
