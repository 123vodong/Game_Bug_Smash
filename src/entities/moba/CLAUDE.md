# src/entities/moba/

2D Phaser client for Team Mode plus the offline simulation.

- `OfflineSim.js` mirrors the server rules for offline play; newer kits live in `OfflineBatch1.js`, `OfflineBatch2.js`, `OfflineBatch3.js`. Keep rule and fx-field parity with `server/game/moba/`.
- Visuals: `SkillFx.js`, `MobaFx.js` and per-batch recipes `Batch1Fx.js` to `Batch3Fx.js`; HUD in `MobaHud.js` and `Batch*Hud.js`; characters in `ChampionView.js` and `looks.js`.
- `LocalDraft.js` is the offline champion-select simulation shared with the 3D select screen.
- Hold, drag and recast inputs are handled in `src/scenes/TeamModeScene.js`.
