---
name: add-champion
description: Use when adding a new champion or reworking a champion's skills in Bug Smash (shared/moba/champions.js). Lists every table, module and file that must change on server, offline sim, 2D, 3D and translations so none is forgotten.
---

# Add or rework a champion

Work in this order. Use `mechanical-dev` (Haiku) for the table rows (steps 4 to 6), Sonnet agents for steps 2 and 3, and keep design decisions (step 1) in the orchestrator.

1. **Design**: one line per skill with its system (place, hold, drag, resource, recast, summon, tether, stance ...). Every champion needs at least 2 skills with a distinct system; avoid plain projectile, plain self-buff, plain dash. Write the contract (skill specs, fx kinds and fields, `kit:` tags, obj kinds) in `docs/superpowers/specs/`.
2. **Shared data** (`shared/moba/champions.js`, above the `@@NEW_*_END` markers): `CHAMPIONS` entry (`base`/`growth` stats, `kit`, 4 skills, `look`, `build`, `lines`), `SKILL_FX` row, `CHAMPION_PASSIVES` row (else the champion silently gets the `dev` passive), `ROLE_PICKS`, `KIT_TUNING` constants. Items in `build` must exist in `shared/moba/items.js`.
3. **Server** (`server/game/moba/`): a module per new system, hooks in `SkillEngine.js`, `Kits.js` (tags), `TeamRoom.js`; bot hints (`bot` key, `classifySkill`, `MobaBots.js`); feed lines in `server/data/kitFeed.js`.
4. **Offline sim**: the same rules and fx fields in `src/entities/moba/OfflineSim.js` or an `OfflineBatch*.js` module.
5. **2D client**: recipe per skill style in `src/entities/moba/Batch*Fx.js`, costume in `looks.js`, HUD chips and input for new hold/drag/recast skills in `MobaHud.js` and `src/scenes/TeamModeScene.js`.
6. **3D client** (`src/three/`): `fx/skills/<id>.js` + `fx/skills/index.js`, `fx/identity.js` (`SKILL_IDENTITY` and `MOTION`), `fx/router.js` (`FLAIR`, `ATK_STYLE`), `units/champions.js` (`LOOK`, `SIZE_K`, `WEAPON_STYLE`), `assets/skill-assets.js` (poses), `fx/signature-layers.js`, `fx/sprites.js` (`SIG`), `fx/statusfx.js` for new event kinds, nameplate chips in `hud/nameplates.js`.
7. **Translations**: `assets/locales/vi.json` keys `skill.<id>.<slot>` (and `skill.<id>.<slot>.<stance>` for stance variants). Champion names and passive text have no keys.
8. **Verify**: `npm run check`; a bot match `node tools/playtest/team_ff.mjs 2 30 --feature=<id>` (exceptions and stuck bots); one headless 2D and 3D sandbox cast only if the user asks.

Common mistakes: forgetting the passive row, putting numbers in logic instead of data, server rule without the offline twin, new fx kind without a 2D and 3D handler, `scaledAmount` uses `perLevel * (level - 1)`.
