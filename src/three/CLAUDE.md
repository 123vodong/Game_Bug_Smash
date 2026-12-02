# src/three/

Optional Three.js renderer (2D Phaser stays the default). Unknown champions or fx kinds must fall back to defaults and never throw.

- `fx/router.js` maps server `fx` messages to effects: per-champion `FLAIR` and `ATK_STYLE`; `fx/statusfx.js` handles the event kinds of newer kits; `fx/identity.js` holds skill looks and `MOTION`.
- Per-skill VFX: `fx/skills/<champion>.js` (`cast(k, m)` at cast, `land(k, m, x, y)` at impact) built from the helpers in `fx/skills/kit.js`; register in `fx/skills/index.js`.
- Characters: `units/champions.js` (`LOOK`, `SIZE_K`, `WEAPON_STYLE`), `assets/skill-assets.js` (poses), `fx/signature-layers.js`, `fx/sprites.js` (`SIG`).
- DOM HUD in `hud/` (`hud.js`, `nameplates.js`, `champselect.js`). Screens in `screens/select.js`.
- Check visually only when asked: headless Chrome with `playwright-core` from `tools/playtest/node_modules`, URL `?scene=team&champ=<id>&offline=1&sandbox=1&renderer=3d`.
