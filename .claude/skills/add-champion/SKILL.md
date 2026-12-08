---
name: add-champion
description: Use when adding a new champion or reworking a champion's skills in Bug Smash (shared/moba/champions.js). Lists every table, module and file that changed in the earlier champion commits, grouped by area, so none is forgotten.
---

# Add or rework a champion

The file list below comes from the three earlier champion commits (`git show --stat ae815b5 673fd89 524b816`); files touched by at least two of them are the ones that always change. Delegate table rows to `mechanical-dev` (haiku), logic to `server-dev`/`client-dev` (sonnet), keep the design (step 1) in the orchestrator or `game-designer`.

1. **Design**: one line per skill with its system (place, hold, drag, resource, recast, summon, tether, stance ...). Each champion needs at least 2 skills with a distinct system. Write the contract (skill specs, fx kinds and fields, `kit:` tags, obj kinds) in `docs/superpowers/specs/`.
2. **Shared data**: `shared/moba/champions.js`, above the `@@NEW_*_B<n>_END` markers: `CHAMPIONS` entry (stats, `kit`, 4 skills, `look`, `build`, `lines`), `SKILL_FX`, `CHAMPION_PASSIVES` (a missing row silently falls back to the `dev` passive), `ROLE_PICKS`, `KIT_TUNING`. Items in `build` must exist in `shared/moba/items.js`.
3. **Server**: a module per new system in `server/game/moba/` plus hooks in `SkillEngine.js`, `Kits.js`, `Objects.js`, `MobaBots.js`, `server/rooms/TeamRoom.js`; feed lines in `server/data/kitFeed.js`.
4. **Offline sim and 2D**: the same rules and fx fields in `src/entities/moba/OfflineSim.js` or an `OfflineBatch*.js`; recipes in `Batch1Fx.js`, `Batch2Fx.js`, `Batch3Fx.js`, `SkillFx.js`, `MobaFx.js`; HUD and input in `MobaHud.js` and `src/scenes/TeamModeScene.js`. Sometimes (touched by only one earlier commit): costume in `looks.js`, `ChampionView.js`, `Batch*View.js`, `Batch*Hud.js`, `Batch3Input.js` (new input kinds), `OfflineBatch2.js`/`OfflineBatch3.js`.
5. **3D**: `src/three/fx/skills/<id>.js` plus `fx/skills/index.js`, `fx/identity.js`, `fx/router.js` (`FLAIR`, `ATK_STYLE`), `units/champions.js`, `assets/skill-assets.js`, `fx/signature-layers.js`, `fx/sprites.js`, `fx/statusfx.js` for new event kinds, `hud/nameplates.js` for new status chips.
6. **Translations**: `assets/locales/vi.json` keys `skill.<id>.<slot>` and `skill.<id>.<slot>.<stance>` for stance variants. Champion names, titles and passive text have no keys.
7. **Verify**: `npm run check`; a bot match `node tools/playtest/team_ff.mjs 2 30 --feature=<id>` (exceptions and stuck bots).

Common mistakes: missing passive row, numbers in logic instead of data, a server rule without its offline twin, a new fx kind without a 2D and 3D handler, `scaledAmount` is `base + perLevel * (level - 1)`.
