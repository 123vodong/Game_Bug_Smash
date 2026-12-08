# shared/moba/

Data and rules shared by the server and both renderers (no browser or Phaser APIs here).

- `champions.js` is the single source for champions (`CHAMPIONS`, `SKILL_FX`, `CHAMPION_PASSIVES`, `ROLE_PICKS`, `KIT_TUNING`, `CC_TYPES`); its header comment documents every spec key. Insert new entries above the `@@NEW_*_B<n>_END` markers.
- Amount specs are `{ base, perLevel, ad, ap, hp }`, evaluated by `rules.scaledAmount` as `base + perLevel * (level - 1) + ratios`. Keep numbers in data, not in logic.
- Other files: `items.js` (shop and passives), `spells.js`, `map.js`/`nav.js` (geometry), `augments.js`, `ranks.js`, `rules.js`.
- A new champion or skill needs the whole checklist in the `add-champion` skill.
