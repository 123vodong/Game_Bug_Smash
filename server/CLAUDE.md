# server/

Authoritative Colyseus server. `rooms/TeamRoom.js` is the room (damage, CC, casts, phases); skill systems live in `game/moba/`; data tables in `data/`.

- `game/moba/SkillEngine.js` dispatches skill specs through `TYPE_HANDLERS`; each system has its own module (`Kits`, `Objects`, `Rewind`, `Cc`, `Bleed`, `Chain`, `Grapple`, `Arena`, ...).
- All damage goes through `room._dealDamage`, CC through `room._applyCC`, healing through `_heal`/`_addShield`.
- No schema changes for kits: synced state is `TeamChamp.buffs` tags plus `fx` messages. Every rule needs a twin in `src/entities/moba/OfflineSim.js`.
- Bots: `game/moba/MobaBots.js` and `SkillEngine.classifySkill` read each spec's `bot` hint.
- Verify: `npm run check`; bot matches with `node tools/playtest/team_ff.mjs`.
