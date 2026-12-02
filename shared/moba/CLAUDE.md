# shared/moba/

Data and rules shared by the server and both renderers.

- `champions.js` is the single source for champions: `CHAMPIONS`, `SKILL_FX`, `CHAMPION_PASSIVES`, `ROLE_PICKS`, `KIT_TUNING`, `CC_TYPES`. The header comment documents every spec key. Insert new entries above the `@@NEW_*_B<n>_END` markers.
- Amount specs are `{ base, perLevel, ad, ap, hp }`, evaluated by `rules.scaledAmount` as `base + perLevel * (level - 1) + ratios`.
- Keep numbers in data; no balance constants in logic. A new champion or skill needs the whole checklist in the `add-champion` skill.
- `items.js` (shop and passives), `spells.js` (summoner spells), `map.js`/`nav.js` (geometry), `augments.js`, `ranks.js` are imported by the server too, so no browser or Phaser APIs here.
