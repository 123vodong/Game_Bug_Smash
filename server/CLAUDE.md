# server/

Authoritative Colyseus 0.16 game server. `rooms/TeamRoom.js` is the 20 Hz room (damage, CC, casts, phases); skill systems live in `game/moba/`.

- `SkillEngine.js` dispatches skill specs through `TYPE_HANDLERS`; new skill type = one handler plus its module.
- `Kits.js` (resources, hold, stances, `kit:` tags), `Objects.js` (placed objects), `Rewind.js` (tether, link, shadow, summon), `Cc.js` (crowd control), `Bleed.js`, `Chain.js`, `Grapple.js`, `Arena.js` and the other per-system modules.
- All damage goes through `room._dealDamage`, all CC through `room._applyCC`, healing through `_heal`/`_addShield`.
- No schema changes: synced state is `TeamChamp.buffs` tags plus `fx` messages. Every rule here needs a twin in `src/entities/moba/OfflineSim.js`.
- Bots: `MobaBots.js` and `SkillEngine.classifySkill` read each spec's `bot` hint.
- Verify with `npm run check`; bot matches with `node tools/playtest/team_ff.mjs`.
