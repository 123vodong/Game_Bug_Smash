# src/entities/moba/

2D Phaser client for Team Mode plus the offline simulation.

- `OfflineSim.js` mirrors the server rules for offline play; newer kits live in `OfflineBatch1.js`, `OfflineBatch2.js`, `OfflineBatch3.js`. Keep rule and fx-field parity with `server/game/moba/`.
- Visuals: `SkillFx.js`/`MobaFx.js` plus per-batch recipes `Batch1Fx.js`, `Batch2Fx.js`, `Batch3Fx.js`; HUD in `MobaHud.js`, `Batch*Hud.js`; characters in `ChampionView.js`, `looks.js` (costumes).
- `LocalDraft.js` is the offline champion-select simulation shared with the 3D select screen.
- Input for hold, drag and recast skills is in `src/scenes/TeamModeScene.js`: reuse the Tester Q (hold) and Pixel Q (drag) code paths.
