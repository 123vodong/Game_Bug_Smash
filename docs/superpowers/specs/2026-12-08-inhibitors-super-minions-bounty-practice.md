# Technical Specification: Deploy Gate Inhibitors, Production Super Minions, Shutdown Bounty Badges & Practice Tool 2.0

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
**Date:** 2026-12-08
**Status:** Implementation-Ready
**Target Systems:** Shared MOBA Rules & Map (`shared/moba/`), Colyseus Server (`server/rooms/TeamRoom.js`, `server/game/moba/MobaBots.js`, `server/game/moba/lines.js`), Offline Simulation (`src/entities/moba/OfflineSim.js`), 3D Three.js Client (`src/three/units/`, `src/three/hud/`, `src/three/world/vision.js`, `src/three/fx/router.js`, `src/three/practice.js`), 2D Phaser Client (`src/entities/moba/`, `src/ui/moba/Scoreboard.js`, `src/scenes/TeamModeScene.js`), Audio (`src/core/AudioManager.js`), Localization (`src/core/I18n.js`), Automated Smoke Tests (`server/tests/endgame_practice_smoke.mjs`)

---

## Executive Summary

This specification defines three cohesive endgame and training upgrades for Bug Smash Team Mode ("The Open Office") with **zero Colyseus schema wire-index changes** and full server/offline/3D/2D parity:

1. **Pillar 1 — Deploy Gate Inhibitors (`kind: 'inhibitor'`) & Production Super Minions (`kind: 'super'`):**
   - Adds 3 non-attacking **Deploy Gate Inhibitors** per team (6 new structures, expanding `STRUCTURES` from 20 to 26) positioned cleanly between each lane's Tier-3 Core Firewall and the Production Server Core.
   - Replaces temporary Tier-3 tower respawning with an authoritative **5-minute (`300s`) Inhibitor respawn cycle**, complete with passive out-of-combat self-repair (`15 HP/s`), a `15s` pre-respawn announcer warning, Core unlock/re-lock transitions, and zero-schema-change respawn timer sync via `TeamState.objectivesJson`.
   - While an enemy Deploy Gate is down, every allied wave in that lane spawns a heavy armored **Production Mech (`kind: 'super'`)** with high HP, `80` Armor, `0` MR, `190` AD, and a lane-minion rally aura. When **all 3** enemy Deploy Gates are down, **2 Production Mechs** spawn per wave in every lane.
   - Full parity across `TeamRoom.js`, `OfflineSim.js`, `MobaBots.js` (prioritizing exposed Inhibitors and base defense against Super Minions), 3D sculpted instanced meshes, 2D procedural sprites, minimaps, and vision.

2. **Pillar 2 — Visible Shutdown Bounty Badges (`+300g..+700g`):**
   - Exports canonical `shutdownBountyGold(streak)` (and delegates `bountyBonus(streak)` to it) in `shared/moba/rules.js` with crisp progression: `0` (`0..2`), `+300g` (`3`), `+450g` (`4`), `+600g` (`5`), and `+700g` cap (`6+`).
   - Synchronizes live shutdown bounties with **zero schema changes** using a dual surface: `TeamChamp.buffs` tag `kit:bounty:<gold>` for in-world visible nameplates AND `TeamState.objectivesJson.bounties` (`{ [champId]: gold }`) so TAB scoreboards accurately display bounties even when an enemy champion is hidden in Fog of War.
   - Renders high-contrast antique-gold Bounty pills (`+450g`) across 3D `nameplates.js`, 3D `scoreboard.js`, 3D `target.js`, 2D `ChampionView.js`, 2D `Scoreboard.js`, 2D `MobaHud.js`, and a highlighted `SHUTDOWN (+Xg)` tag inside the Kill Feed (`feed.js` and 2D feed).

3. **Pillar 3 — Practice Tool 2.0 (Sandbox Controls & Live Combat Telemetry / DPS Meter):**
   - Extends `OfflineSim.js` (`receive` and `debug`, strictly sandbox-gated) with instant on-demand objective spawning (`Golden Bug`, `CI Runner`, `THE DEADLINE`), immediate wave spawning (`spawnWave`), global structure invulnerability toggle (`setTowerInvuln`), one-click cooldown & resource reset (`resetCd`), and live combat telemetry reset (`resetDps`).
   - Upgrades `dummyDps` telemetry payload (strictly additive, backward-compatible) with rolling `dps`, `3s` `peakBurst`, `dmg` (last hit + damage type), cumulative `sessionTotal`, `hits`, and Physical/Magic/True damage split percentages.
   - Mounts unified zero-emoji Practice Tool 2.0 controls + collapsible **Combat Telemetry / DPS Meter** widget across both 5v5 Sandbox (`src/three/hud/extras.js`) and Practice Ground (`src/three/practice.js`), with full 2D Practice bar parity in `TeamModeScene.js`.

---

## 1. Zero-Breakage Wire Contract & Cross-Spec Isolation

### 1.1 Colyseus Schema Guarantee (`server/game/moba/schema.js`)

**ZERO edits to `server/game/moba/schema.js`.** All existing wire indices across `TeamChamp`, `TeamUnit`, `TeamStructure`, `TeamScore`, and `TeamState` remain untouched:

| Schema Class | Existing Field Reused | New Usage | Wire Impact |
|---|---|---|---|
| `TeamStructure` | `kind` (`string`), `tier` (`uint8`), `hp`, `maxHp`, `alive`, `invulnerable` | `kind = 'inhibitor'`, `tier = 4` (Core `tier = 5`) | 0 wire changes |
| `TeamUnit` | `kind` (`string`) | `kind = 'super'` for Production Super Minions | 0 wire changes |
| `TeamChamp` | `buffs` (`string`) | Appends `kit:bounty:<gold>` at tail of `kit:` tags only when `shutdownBountyGold(streak) > 0` | 0 wire changes; 0 bytes when streak < 3 |
| `TeamState` | `objectivesJson` (`string`, NOT view-filtered) | Adds optional keys `inhibs` and `bounties` (omitted when empty) | 0 wire changes; 0 bytes/tick steady state |

### 1.2 `TeamState.objectivesJson` Contract & Backward Compatibility

Existing payload (established in Spec 2, verified by `server/tests/objectives_ai_smoke.mjs`):

```json
{"b":0,"r":0,"heraldAt":1760200360000,"heraldUp":false,"heraldDone":false}
```

Extended payload when at least one Inhibitor is down and/or at least one champion carries a shutdown bounty:

```json
{
  "b": 2,
  "r": 1,
  "heraldAt": 0,
  "heraldUp": false,
  "heraldDone": true,
  "inhibs": { "red_mid_inhib": 1760200900000 },
  "bounties": { "s1": 450, "bot_3": 300 }
}
```

**Backward-Compatibility Rule (Critical):**
- `server/tests/objectives_ai_smoke.mjs` lines 144-149 executes strict `assert.deepEqual(parseObjectivesState(...), { b, r, heraldAt, heraldUp, heraldDone })`.
- Therefore, **`parseObjectivesState(state)` MUST preserve its exact 5-key return shape `{ b, r, heraldAt, heraldUp, heraldDone }`** without adding extra keys to its return value.
- Two dedicated pure parsers are exported alongside it in `shared/moba/rules.js`:
  - `parseInhibitorRespawns(state)` -> `{ [structId: string]: number }` (returns `{}` when absent or malformed; retains only finite positive timestamps for keys ending in `_inhib`).
  - `parseBounties(state)` -> `{ [champId: string]: number }` (returns `{}` when absent or malformed; retains only finite integers `>= 300` clamped to `<= SHUTDOWN_BOUNTY_CAP`).
- `inhibs` and `bounties` keys are omitted from `JSON.stringify(...)` in `_syncObjectives()` whenever they are empty objects, keeping normal early-game payloads byte-for-byte identical.

### 1.3 `TeamChamp.buffs` Tag Ordering Guarantee

`server/tests/cc_smoke.mjs` line 116 asserts:
```js
/(^|,)silenced,cc:charm,cc:blind,kit:stance:/.test(tags)
```
To preserve strict tag-order compatibility:
- `kit:bounty:<gold>` MUST be appended **after** every existing `kit:` tag (in `TeamRoom._buffTags` immediately after `this.kits.tags(ch, now)`, and in `OfflineSim._champTick` immediately after `this._kitTags(c, t)`).
- When `shutdownBountyGold(streak) === 0` (including at match start, streak 0..2, and immediately on death), no `kit:bounty:*` tag is emitted.
- Existing `parseKitTags(buffs)` in `shared/moba/champions.js:1429` parses `kit:bounty:450` into `{ bounty: '450' }` with zero parser changes.

### 1.4 Cross-Spec Non-Collision Matrix

| Shared Resource | Other Specs (A/B/D) | Spec C (This Document) | Conflict Status |
|---|---|---|---|
| `server/game/moba/schema.js` | No schema wire breakages | ZERO changes | Clean |
| `shared/moba/map.js` | Spec A edits `WALLS` (lines 95-168) | Edits ONLY `BLUE_STRUCTURES`, `STRUCTURE_RADIUS`, `unlockedBy()` (lines 38-68). All 6 Inhibitors sit >= 584 px from walls. | Disjoint |
| `TeamState.objectivesJson` | Unused by Specs A, B, D | Adds optional `inhibs` and `bounties` keys; keeps `parseObjectivesState()` 5-key shape | Clean |
| `fx.k` names | Spec B owns item/augment/CC/battlefield `fx.k` | ZERO new `fx.k` wire names needed (3D Inhibitor collapse & respawn VFX trigger directly from `TeamStructure.alive` transitions in `router.js:stepStructures()`) | Clean |
| `announce.cue` names | Existing cues untouched | Adds `'inhib_down'`, `'inhib_soon'`, `'inhib_respawn'` | Disjoint |
| Client-to-server messages | Spec D extends `'emote'` | Sandbox-only `OfflineSim.receive()` messages: `'spawnEpic'`, `'spawnWave'`, `'setTowerInvuln'`, `'resetCd'`, `'resetDps'` (never registered in `TeamRoom.js`) | Disjoint |
| Server-to-client messages | `SimSource.js` `types` list | Uses existing `'dummyDps'`, `'feed'`, `'announce'` (additive fields only) | Clean |

---

## 2. Pillar 1: Deploy Gate Inhibitors & Production Super Minions

### 2.1 Map Geometry & Unlock Chain (`shared/moba/map.js`)

#### Exact Coordinates & Verified Clearances

Every Blue structure mirrors onto Red via `mirror(p) = { x: p.y, y: p.x }`. Measured against `blue_core (850, 5150, R=115)`, Blue T3 towers (`R=70`), Inhibitor radius `R=62`, Champion radius `CHAMP_RADIUS=30` (diameter `60 px`), and `WALLS` via `shared/moba/nav.js`:

| Structure ID (Blue / Red) | `kind` | `lane` | `tier` | Blue `(x, y)` | Red `(x, y)` | Dist to T3 / Clear Gap | Dist to Core / Clear Gap | Min Dist to `WALLS` | `isBlocked(x,y,62)` |
|---|---|---|---|---|---|---|---|---|---|
| `blue_top_inhib` / `red_top_inhib` | `'inhibitor'` | `'top'` | `4` | `(850, 4880)` | `(4880, 850)` | `230 px` / **`98 px`** | `270 px` / **`93 px`** | `598 px` | `false` |
| `blue_mid_inhib` / `red_mid_inhib` | `'inhibitor'` | `'mid'` | `4` | `(1040, 4960)` | `(4960, 1040)` | `226 px` / **`94 px`** | `269 px` / **`92 px`** | `584 px` | `false` |
| `blue_bot_inhib` / `red_bot_inhib` | `'inhibitor'` | `'bot'` | `4` | `(1120, 5150)` | `(5150, 1120)` | `230 px` / **`98 px`** | `270 px` / **`93 px`** | `598 px` | `false` |
| `blue_core` / `red_core` | `'core'` | `'base'` | `5` | `(850, 5150)` | `(5150, 850)` | -- | -- | -- | `false` |

Inter-Inhibitor clearances:
- `top_inhib` to `mid_inhib` center distance = `206 px` -> edge-to-edge gap = `206 - (62 + 62) = 82 px` (`> 60 px` champion diameter).
- `mid_inhib` to `bot_inhib` center distance = `206 px` -> edge-to-edge gap = `82 px`.
- Mid symmetry: `1040 + 4960 = 6000` (lies strictly on the `x + y = 6000` mid-lane diagonal).
- Lane alignment: the segment from each enemy T3 tower (`LANES[lane]` endpoint) to the enemy Core passes directly through that lane's Deploy Gate Inhibitor, so marching minions automatically engage the Inhibitor before the Core.
- Prop exclusion: `src/three/world/props.js:300` already enforces `Math.hypot(x - s.x, y - s.y) < 220` across all `STRUCTURES`, keeping decorative office furniture clear of all 6 Deploy Gates automatically.

#### Code Contract in `shared/moba/map.js`

```js
const BLUE_STRUCTURES = [
  { id: 'top_1',     kind: 'tower',     lane: 'top',  tier: 1, x: 650,  y: 2000 },
  { id: 'top_2',     kind: 'tower',     lane: 'top',  tier: 2, x: 650,  y: 3500 },
  { id: 'top_3',     kind: 'tower',     lane: 'top',  tier: 3, x: 850,  y: 4650 },
  { id: 'top_inhib', kind: 'inhibitor', lane: 'top',  tier: 4, x: 850,  y: 4880 },
  { id: 'mid_1',     kind: 'tower',     lane: 'mid',  tier: 1, x: 2250, y: 3750 },
  { id: 'mid_2',     kind: 'tower',     lane: 'mid',  tier: 2, x: 1650, y: 4350 },
  { id: 'mid_3',     kind: 'tower',     lane: 'mid',  tier: 3, x: 1200, y: 4800 },
  { id: 'mid_inhib', kind: 'inhibitor', lane: 'mid',  tier: 4, x: 1040, y: 4960 },
  { id: 'bot_1',     kind: 'tower',     lane: 'bot',  tier: 1, x: 4000, y: 5350 },
  { id: 'bot_2',     kind: 'tower',     lane: 'bot',  tier: 2, x: 2500, y: 5350 },
  { id: 'bot_3',     kind: 'tower',     lane: 'bot',  tier: 3, x: 1350, y: 5150 },
  { id: 'bot_inhib', kind: 'inhibitor', lane: 'bot',  tier: 4, x: 1120, y: 5150 },
  { id: 'core',      kind: 'core',      lane: 'base', tier: 5, x: 850,  y: 5150 },
];

export const STRUCTURE_RADIUS = { tower: 70, inhibitor: 62, core: 115 };

export function unlockedBy(struct) {
  const t = struct.team;
  if (struct.kind === 'core') return [`${t}_top_inhib`, `${t}_mid_inhib`, `${t}_bot_inhib`];
  if (struct.kind === 'inhibitor') return [`${t}_${struct.lane}_3`];
  if (struct.tier === 3) return [`${t}_${struct.lane}_2`];
  if (struct.tier === 2) return [`${t}_${struct.lane}_1`];
  return [];
}
```

### 2.2 Rules & Tuning Constants (`shared/moba/rules.js`)

Add/update the following exports in `shared/moba/rules.js`:

1. **`INHIBITOR` Configuration:**
   ```js
   export const INHIBITOR = {
     hp: 4000,
     armor: 20,
     regenPerSec: 15,         // passive out-of-combat repair while alive and damaged
     regenDelayMs: 5000,      // seconds after taking damage before regen resumes
     respawnMs: 300000,       // 5:00 (300s) authoritative respawn timer
     warnBeforeMs: 15000,     // 15s pre-respawn announcer warning
     goldTeam: 50,            // global gold to every member of destroying team
     goldKiller: 50,          // bonus last-hit gold to destroying champion
     sightRadius: 750,        // base vision radius while standing
   };
   ```
2. **`TOWER` & `CORE` Updates:**
   - Set `TOWER.tier3RespawnMs = 0` (retained as an export for back-compat; T3 Core Firewalls stay destroyed permanently now that Deploy Gate Inhibitors own the 5-minute respawn loop).
   - Add `dmgSuperPctMaxHp: 0.08` to both `TOWER` and `CORE` (12-13 shots to kill a Production Super Minion).
3. **`MINIONS.super` Definition:**
   ```js
   super: {
     sprite: 'bot-prod-mech',
     fallback: 'bug-robot',
     name: 'Production Mech',
     hp: 1650,
     armor: 80,               // heavy physical plating (~44% physical reduction)
     mr: 0,                   // 0 MR so AP casters clear waves effectively
     dmg: 190,
     range: 85,               // melee brawler reach
     atkMs: 1200,
     speed: 190,
     gold: 90,
     xp: 97,
     size: 72,
     auraRadius: 500,         // rallies nearby allied non-super minions
     auraDmgPct: 0.25,        // +25% damage to nearby allied minions
     auraArmor: 20,           // +20 armor to nearby allied minions
   },
   ```
4. **Pure Wave Composition Helper (`buildWaveKinds`):**
   ```js
   /**
    * Deterministic lane wave composition shared by TeamRoom and OfflineSim.
    * - Normal wave: 3 melee + 3 ranged (+1 siege every SIEGE_EVERY_N_WAVES).
    * - Lane enemy Inhibitor down (1 or 2 total down): 1 Production Super Minion leads the wave (replaces siege).
    * - All 3 enemy Inhibitors down: 2 Production Super Minions lead every lane's wave.
    */
   export function buildWaveKinds(waveNo, laneInhibDown, allInhibsDown) {
     if (allInhibsDown) return ['super', 'super', ...WAVE_COMPOSITION];
     if (laneInhibDown) return ['super', ...WAVE_COMPOSITION];
     const siege = (waveNo > 0) && (waveNo % SIEGE_EVERY_N_WAVES === 0);
     return siege ? [...WAVE_COMPOSITION, 'siege'] : [...WAVE_COMPOSITION];
   }
   ```
5. **Pure Objective Sub-Parsers (`parseInhibitorRespawns`, `parseBounties`):**
   - `parseObjectivesState(state)` stays unchanged (`{ b, r, heraldAt, heraldUp, heraldDone }`).
   - `parseInhibitorRespawns(state)`: parses `objectivesJson`, reads `o.inhibs`, returns plain object of `{ [id]: Math.round(ts) }` for valid keys ending in `_inhib` with finite `ts > 0`.
   - `parseBounties(state)`: parses `objectivesJson`, reads `o.bounties`, returns plain object of `{ [id]: Math.min(SHUTDOWN_BOUNTY_CAP, Math.floor(v)) }` for entries with `v >= 300`.

### 2.3 Authoritative Simulation Parity (`TeamRoom.js` & `OfflineSim.js`)

Both `server/rooms/TeamRoom.js` and `src/entities/moba/OfflineSim.js` MUST implement the exact same rules:

| Behavior | `server/rooms/TeamRoom.js` | `src/entities/moba/OfflineSim.js` |
|---|---|---|
| Structure predicate | `etype === 'struct'` (covers `tower`, `inhibitor`, `core`) | Update `const isStruct = (e) => e.kind === 'tower' \|\| e.kind === 'inhibitor' \|\| e.kind === 'core';` (line 121) |
| Structure init & reset | `maxHp = kind === 'core' ? CORE.hp : kind === 'inhibitor' ? INHIBITOR.hp : TOWER.hp[tier]`; `armor = kind === 'core' ? CORE.armor : kind === 'inhibitor' ? INHIBITOR.armor : TOWER.armor`; `radius = STRUCTURE_RADIUS[kind]`; `_respawnAt = 0; _warned15 = false; lastDamagedAt = 0;`. Reset `_respawnAt = 0; _warned15 = false; lastDamagedAt = 0;` in match-start loop (line 1630). | Same init in constructor (lines 205-213), match-start loop (line 499), and `_radius(e)` (line 1524 adds `e.kind === 'inhibitor' ? STRUCTURE_RADIUS.inhibitor`). |
| Non-attacking gate | `_tickTower` only runs when `s.kind === 'tower' \|\| s.kind === 'core'` (already guarded at line 2867) | `_towerTick` already returns early if `s.kind !== 'tower' && s.kind !== 'core'` (line 1659) |
| Out-of-combat repair | New `_tickStructures(dt, now)` called each playing tick: for `s.kind === 'inhibitor' && s.alive && s.hp < s.maxHp && now - (s.lastDamagedAt \|\| 0) >= INHIBITOR.regenDelayMs`, `s.hp = Math.min(s.maxHp, s.hp + INHIBITOR.regenPerSec * dt)` | Identical `_tickStructures(dt, now)` called inside `update()` (also tracks `target.lastDamagedAt = this.t` on structure hits in `_damage`) |
| Destruction (`_onStructDeath` / `_kill`) | In `_onStructDeath` (right after `if (s.kind === 'core')` at line 5114), handle `if (s.kind === 'inhibitor')`: set `s.alive = false; s.hp = 0; s._respawnAt = now + INHIBITOR.respawnMs; s._warned15 = false;`. Give `INHIBITOR.goldTeam` (`50g`) to every winner teammate + `INHIBITOR.goldKiller` (`50g`) to champion killer. Refresh invulnerability (unlocks Core!). Sync objectives (`inhibs[s.id] = s._respawnAt`). Broadcast `announce` (`cue: 'inhib_down'`, `big: true`, `team: s.team`) and `feed`. Call `this.bots.onStructureDestroyed(s)` and `return;`. | Change `_kill(target, src)` line 2717 from `if (target.kind === 'tower' \|\| target.kind === 'core')` to `if (isStruct(target))`. Add dedicated `if (target.kind === 'inhibitor') { ... return; }` branch immediately after `if (target.kind === 'core')` (line 2725) mirroring `TeamRoom._onStructDeath` 1:1. |
| T3 Tower Destruction Copy | Rewrite line 5122 (`s.tier === 3` branch) to drop the stale `(TOWER.tier3RespawnMs \|\| 180000)` fallback and wrong Core-exposed text: `sub: s.tier === 3 ? \`${owner.name}'s ${s.lane} ${INHIBITOR_NAME} is now exposed · +${TOWER_GOLD_TEAM} gold for every ${teamLabel(winner)} dev\` : \`+${TOWER_GOLD_TEAM} gold for every ${teamLabel(winner)} dev\``. | Rewrite line 2732 (`target.tier === 3` branch) to drop `(R.TOWER.tier3RespawnMs \|\| 180000)` and wrong Production-Server-exposed text: `sub: target.tier === 3 ? \`${owner}'s ${target.lane} Deploy Gate is now exposed\` : undefined`. |
| 15s Pre-Respawn Warning | Inside `_tickStructures(dt, now)`: when `!s.alive && s._respawnAt > 0 && !s._warned15 && now >= s._respawnAt - INHIBITOR.warnBeforeMs`, set `s._warned15 = true`, emit `announce` (`cue: 'inhib_soon'`, `team: s.team`, title: `DEPLOY GATE REBOOTING`, sub: `<Owner>'s <LANE> Deploy Gate respawns in 15s`) + `feed`. | Identical check in `_tickStructures(dt, now)` using `this.t`. |
| 300s Respawn | Inside `_tickStructures(dt, now)`: when `!s.alive && s._respawnAt > 0 && now >= s._respawnAt`, set `s.alive = true; s.hp = s.maxHp; s._respawnAt = 0; s._warned15 = false;`. Call `this._refreshInvulnerability()` (re-locks Core if all 3 team Inhibitors are now alive!). Call `this._syncObjectives()` (removes `s.id` from `inhibs`). Emit `announce` (`cue: 'inhib_respawn'`, `team: s.team`, title: `DEPLOY GATE ONLINE`, sub: `<Owner>'s <LANE> Deploy Gate respawned - Production Mechs halted`) + `feed`. | Identical respawn check in `_tickStructures(dt, now)`. |
| Wave Spawning | `_tickWaves(now)`: for each `team`, count `downInhibs = LANE_IDS.filter(l => !this.structs.get(`${enemy}_${l}_inhib`)?.alive)`. Compute `allDown = downInhibs.length === 3`. Per `lane`, `laneKinds = buildWaveKinds(this._waveNo, downInhibs.includes(lane), allDown)`. Apply `MINION_TOTAL_CAP` truncation AFTER placing `'super'` at front so Super Minions are never truncated first. | `_spawnWave()`: exact same `downInhibs`, `allDown`, and `R.buildWaveKinds(this._wave, laneInhibDown, allDown)`. |
| Structure Resist & Super Minion Stats | `_addMinion`: set `ranged: def.range > 150` (fixes melee `'super'`!), `armor: def.armor \|\| 0`, `mr: def.mr !== undefined ? def.mr : (def.armor \|\| 0)`. In `_dealDamage` (lines 4256-4258): `inhibitor` inherits `t.armor = INHIBITOR.armor` (`20`) for both physical and magic damage; for `t.etype === 'unit'`, magic damage uses `t.mr ?? t.armor ?? 0` (`0` for `'super'`) while physical uses `t.armor` (`80` for `'super'`) + ally super aura (`+20` armor for non-super allied minions within `MINIONS.super.auraRadius`); outgoing damage from allied non-super minions within `auraRadius` of a live allied `'super'` gets `*(1 + MINIONS.super.auraDmgPct)`. | In `_damage` (lines 2337-2339), explicitly patch **BOTH** resist branches to match `TeamRoom`: (1) magic (`isMagic`) branch adds `target.kind === 'inhibitor' ? R.INHIBITOR.armor : target.kind === 'super' ? (R.MINIONS.super.mr ?? 0) :`; (2) physical (`!isMagic`) branch adds `target.kind === 'inhibitor' ? R.INHIBITOR.armor : target.kind === 'super' ? R.MINIONS.super.armor :`. Add identical ally super rally aura (`+25%` dmg, `+20` armor within `500 px`), and fix `_nearestEnemy()` line 1598 to skip `s.invulnerable` structures! |
| Tower/Core Targeting & Damage vs Super | `_towerTarget` priority: `u.kind === 'siege_bot' \|\| u.kind === 'super' \|\| u.kind === 'siege'` -> priority `1` (targeted ahead of melee/ranged). Damage: `t.kind === 'super'` uses `cfg.dmgSuperPctMaxHp ?? TOWER.dmgSuperPctMaxHp` (`0.08 * maxHp`). | `_towerTick` priority: `u.kind === 'siege_bot' \|\| u.kind === 'super' \|\| u.kind === 'siege'` -> tier `0`. Damage: `t.kind === 'super'` uses `0.08 * maxHp`. |
| `CI_BOT` Siege Bot Inhibitor Parity | `_deploySiegeBot` (lines 3570-3597): lane selection prefers lanes with standing enemy towers (`kind === 'tower'`), falls back to lanes with standing enemy Inhibitors (`kind === 'inhibitor'`) if all 9 towers are down, then `LANE_IDS`; spawn clamp uses front tower or standing lane Inhibitor (`- 260 px`). `_tickSiegeBot`: ram-charge (`heraldCharge`, line 3726) remains strictly **`s.kind === 'tower'` ONLY** (matches LoL Rift Herald — never headbutts Inhibitors or Core); melee siege loop (lines 3750-3762) already targets any alive non-invulnerable enemy structure (including exposed Inhibitors and Core). | `_deploySiegeBot` (lines 709-734): exact 1:1 lane priority (standing towers -> standing Inhibitors -> all lanes) and front-structure spawn clamp (`enemyTowers[0] \|\| laneInhib \|\| enemyCore`). `_tickSiegeBot`: ram-charge (line 843) remains strictly **`s.kind === 'tower'` ONLY**; standard melee siege loop (lines 868-876) already attacks any alive non-invulnerable enemy structure (including exposed Inhibitors and Core). |
| Vision & Trap-Sight Parity | Update **BOTH** `_teamHasTrapSight` (line 5474) AND `canSee` (line 5551) to include `s.kind === 'inhibitor'`: alive Inhibitors grant allied vision/trap-sight radius `INHIBITOR.sightRadius` (`750 px`; towers/Core retain their existing radii). | Update `_teamSeesTrap` (line 972) to include `s.kind === 'inhibitor'` with radius `s.kind === 'inhibitor' ? R.INHIBITOR.sightRadius : 1050` (`750 px`). |
| Copy / Labels (`lines.js`) | Export `INHIBITOR_NAME = 'Deploy Gate'`; add `inhibWon` / `inhibLost` to `BOT_TEAM_LINES`; update `_describeDamageSource` (line 189) / `_nameOf` (line 1853) for `'inhibitor'` (`INHIBITOR_NAME`) and `'super'` (`MINIONS.super.name`). | Update `_nameOf` / damage label helper (line 1128) to return `'Deploy Gate'` for `e.kind === 'inhibitor'` and `'Production Mech'` for `e.kind === 'super'`. |

### 2.4 Bot AI Upgrades (`server/game/moba/MobaBots.js` & `OfflineSim.js`)

1. **Lane Structure Progression (`MobaBots._precomputeLaneTowers`):**
   - Change filter from `s.kind !== 'tower'` to `(s.kind !== 'tower' && s.kind !== 'inhibitor')` so each lane's ordered structure chain is `[T1, T2, T3, Inhibitor]`.
   - Keep `_enemyTowerAt()` and `_towerShootingMe()` strictly `s.kind === 'tower'` ONLY (Inhibitors do not shoot champions, so bots must never retreat from an Inhibitor's non-existent attack range!).
2. **Attacking Exposed Inhibitors (`MobaBots._lane`, `_towerTanked`, `_pushLane`):**
   - In `_towerTanked(struct, team)`: if `struct.kind === 'inhibitor'`, return `true` when `!struct.invulnerable && (this._minionsNear(team, struct, BACKDOOR_RADIUS) > 0 || this.room._crunch || this._localPowers(team, struct.x, struct.y, 1000).ally > this._localPowers(team, struct.x, struct.y, 1000).enemy * 1.3)`.
   - In `_lane()`: when `enemyTower && enemyTower.kind === 'inhibitor' && !enemyTower.invulnerable`, do NOT clamp `targetP` back by `TOWER.range + 90`; advance directly to attack range (`enemyTowerP - ch.range * 0.8`) and focus the exposed Deploy Gate!
   - In `_pushLane(team)`:
     - Exposed standing Inhibitor (lane T3 down, Inhibitor alive): `+15` score bonus (bots group to crack the open Deploy Gate).
     - Already-destroyed Inhibitor (`!inhib.alive`): `-8` lane score penalty while at least one other lane still has a standing Inhibitor (encourages bots to rotate and open a second lane rather than over-grouping on an already-down lane, unless grouping to end at Core!).
3. **Defending Base Against Super Minions (`MobaBots._plan`, `_farmTarget`, `_lastHitTarget`):**
   - In `_plan(team, now)`:
     - Existing `if (s.tier > bestTier)` automatically prioritizes `Core (5) > Inhibitor (4) > T3 (3) > T2 (2) > T1 (1)`.
     - Add **Super Minion Base Threat check**: if `!plan.defend`, scan enemy units with `u.alive && u.kind === 'super'` within `1600 px` of our Core (`corePos(team)`). If any exist, set `plan.defend = `${team}_core`` so nearby bots recall/rotate to clear Super Minions before they backdoor the Production Server!
   - In `_farmTarget` and `_lastHitTarget`: when defending base or clearing lane, prioritize `e.kind === 'super'` (and `'siege_bot'`) over standard minions so bots focus down the high-DPS Production Mech first.
4. **`OfflineSim._botThink` Parity (`OfflineSim.js`):**
   - Update line 2188 from `foe.kind !== 'core' && !(foe.kind === 'tower' && foe.invulnerable)` to `!(isStruct(foe) && foe.invulnerable)` so offline bots attack exposed Inhibitors and exposed Core cleanly.
   - Add a base-defense check before lane pushing: if an enemy `'super'` minion is within `1400 px` of `c`'s own Core and `c` is within `2400 px` of base, `c` moves to intercept and attack the `'super'` minion first.

### 2.5 3D Visuals, 2D Visuals, Minimap, Vision & Audio

#### 3D Models & Rendering (`src/three/units/bugs.js`, `instanced.js`, `structures.js`, `index.js`, `world/vision.js`, `fx/router.js`)

1. **Deploy Gate Inhibitor 3D Geometry (`towerGeos()` in `src/three/units/bugs.js`):**
   - `ibody`: Beveled octagonal armored gate plinth (`R = 0.62`, matching `STRUCTURE_RADIUS.inhibitor = 62`), low-profile central data-conduit housing (`height ~ 1.45`), twin flanking angled deployment pylons leaning inward, recessed drive-vent louvres, and team-colored collar trim (`0xffffff`, tinted via `instanceColor`).
   - `icrystal`: Floating central hexagonal commit-prism (`oct` + metallic retaining clips) suspended at `y = 1.65` between the twin pylons (`glow = 1.25` for crisp selective bloom).
   - `iRings`: Single tilted holographic deployment gate ring (`torus(0.62, 0.024)` + 4 cardinal deployment chevrons) rotating continuously around the crystal.
2. **Production Super Minion 3D Geometry (`minionGeos()` in `src/three/units/bugs.js`):**
   - `superMinion`: Heavy bipedal/quad-tracked **Production Mech** armored beetle-golem (`scale ~ 1.42`, clearly larger and broader than `siege` Printer Tank and `melee` creep): broad chamfered server-armor pauldrons (`0xffffff` team-tinted), reinforced gold-trimmed chest reactor core (`1.35x` selective bloom), dual heavy forward piston-gauntlet crushers, dorsal cooling exhaust fins, and armored visor optics.
3. **Instanced Batches (`src/three/units/instanced.js`):**
   - Add to `makeBatches(scene)`:
     - `superMinion: new Batch(scene, mg.superMinion, std({ roughness: 0.36, metalness: 0.42 }), 32)`
     - `iBody: new Batch(scene, tg.ibody, std(rack), 8)`
     - `iCrystal: new Batch(scene, tg.icrystal, turretMat(), 8)`
     - `iRings: new Batch(vfxRoot, tg.iRings, holoRingMat(), 16, { shadow: false })`
   - Empty batches emit 0 draw calls (`visible = false`). `rubble` max capacity (`28`) already covers all 26 structures.
4. **Structure Sync (`src/three/units/structures.js`):**
   - Detect `const isInhib = s.kind === 'inhibitor';`.
   - When `!dead && isInhib`:
     - Render `b.iBody`, bobbing `b.iCrystal` (`bobY = 0.07 * Math.sin(t * 2.0 + seed)`), and counter-rotating `b.iRings` (`nearCam`).
     - Render invulnerable hex-firewall dome (`rad = 1.38`) when `s.invulnerable === true`.
     - **Skip** attack-range ring (`nextRing`) and targeting laser (`nextBeam`) — Inhibitors never attack.
     - Show smoke/sparks when `hpRatio < 0.45` (non-lite, `nearCam`).
   - When `dead && isInhib`:
     - Render `b.rubble` at `k = 1.24` with smoldering sparks.
     - Read `respawnAt = inhibRespawns[id] || 0` from `parseInhibitorRespawns(st.objectivesJson)` (parsed once per `syncStructures` call).
     - When `respawnAt > srvNow` and `nearCam`, render a rising translucent holographic reboot ring (`b.iRings`, scaled by progress `1 - (respawnAt - srvNow) / INHIBITOR.respawnMs`, cyan/team hue) over the rubble to telegraph imminent reconstruction!
5. **Units & Picking (`src/three/units/index.js`):**
   - Add `'iBody'`, `'iCrystal'` to `STRUCTURE_SHADOW_KEYS`.
   - Add `inhibitor: 0.92`, `super: 0.78` to `HOVER_R`.
   - In `sync()`: render `u.kind === 'super'` via `b.superMinion.add(px, bob * 0.25, pz, ms.yaw, 1.42, 1.42, 1.42, col, fl)` with `top = 1.55`, `w = 0.92`, and segmented boss-style HP bar (`isBoss` = true when `u.kind === 'super'`).
   - In `pick()` / `pickAny()`: `u.kind === 'super'` pick radius `88`; `s.kind === 'inhibitor'` pick radius `105` and kind `'inhibitor'`.
6. **3D Fog of War Vision (`src/three/world/vision.js`):**
   - Add `const R_INHIBITOR = INHIBITOR.sightRadius || 750;`.
   - In `onStruct(s)`: handle `else if (s.kind === 'inhibitor') { stampDisc(s.x, s.y, R_INHIBITOR); if (bushesList.length > 0) markBushesOverlapped(s.x, s.y, R_INHIBITOR * 0.75); }`.
7. **3D Collapse & Respawn Cascade (`src/three/fx/router.js`):**
   - In `stepStructures()`:
     - On `wasAlive === true && !alive` for `s.kind === 'inhibitor'`: trigger `triggerTowerCollapse(s.x, s.y, s.team)` (reuses pooled collapse cascade with zero new `fx.k` packets).
     - On `wasAlive === false && alive` for `s.kind === 'inhibitor'`: emit a crisp cyan/team shockwave ring (`SH.RING`) + upward burst puff at `(s.x, s.y)` for the respawn pop.
8. **3D Minimap (`src/three/hud/minimap.js`):**
   - Add `drawInhibitor(g, x, y, col, alive, hpFrac, invuln, remMs, now)`:
     - Alive: crisp octagonal/hexagonal node (`r = 4.3`) with dark backing, team fill, bright inner core dot, and circular HP arc when damaged.
     - Destroyed: dark hollow octagon + clockwise radial progress ring (`1 - remMs / INHIBITOR.respawnMs`) colored in team hue, plus compact seconds text when `remMs <= 60000`.
   - For `u.kind === 'super'`: draw a distinct diamond-chevron pip (`r = 3.1`, team fill with white border) — clearly larger than regular minions (`1.5`) and siege (`2.1`), smaller than CI Siege Bot (`6.5`).
9. **3D Nameplates (`src/three/hud/nameplates.js`):**
   - `UNIT_NAMES`: add `super: 'Production Mech'`, `herald: 'CI Runner'`, `siege_bot: 'CI Siege Bot'`.
   - `worldHeightFor`: `struct` `'inhibitor'` -> `2.85`; unit `'super'` -> `1.65`.
   - `smallPlate`:
     - `isStruct && k === 'inhibitor'`: label `'Deploy Gate'`, segmented HP bar (`width: 104px`) + numeric `hp / maxHp` text.
     - Dead Inhibitor respawn tag: while `!s.alive && inhibRespawns[key] > srvNow`, render a compact world-anchored pill over the rubble showing `REBOOT M:SS` (e.g. `REBOOT 4:32`), turning amber `< 15s`.
     - `u.kind === 'super'`: `big = true` (86px segmented bar + `'Production Mech'` label + last-hit execute glow when `hp <= myAd`).
10. **2D Parity (`mobaGfx.js`, `StructureView.js`, `looks.js`, `UnitView.js`, `MobaHud.js`, `TeamModeScene.js`):**
    - `mobaGfx.js`: add procedural `moba-inhib-blue` / `moba-inhib-red` canvas textures (`128x140`, armored octagonal gate dais + twin pylons + floating commit crystal).
    - `StructureView.js`: support `this.kind === 'inhibitor'` (`height = 112`, `hitRadius = 68`, uses `moba-inhib-${s.team}`, shows `DEPLOY GATE` / HP text, skips `rangeRing` and `laserG`, supports `_setRubble` + `_setRebuilt`).
    - `looks.js`: add procedural `bot-prod-mech` canvas texture (`64x64`, heavy armored bipedal office-mech with glowing chest reactor and twin hydraulic gauntlets) so `UnitView.js` renders `'super'` distinctly.
    - `MobaHud.js`: `_drawMinimap` draws `t.kind === 'inhibitor'` as a distinct diamond/hexagon (`r = 4.5`) and `u.kind === 'super'` as a white-outlined square (`r = 3.0`).
11. **Announcer Audio & Banner Icons (`src/core/AudioManager.js`, `src/three/hud/feed.js`, `src/three/hud/shop.js`):**
    - `shop.js`: add `HUD_ICONS.inhibitor` (clean 20x20 octagonal gate-prism SVG, zero emojis).
    - `feed.js`: add `inhib_down: 'inhibitor'`, `inhib_soon: 'hourglass'`, `inhib_respawn: 'inhibitor'` to `BANNER_CUE_ICON`, plus title inference keywords `'DEPLOY GATE'` / `'INHIBITOR'`.
    - `AudioManager.js`: add `inhib_down: 7`, `inhib_respawn: 3`, `inhib_soon: 2` to `ANN_PRIORITY` with synthesized WebAudio stingers on the `'announcer'` bus (`inhib_down`: heavy power-down sweep + triumphant/urgent triad; `inhib_soon`: crisp 2-note system-boot ping; `inhib_respawn`: ascending harmonic boot chime).

---

## 3. Pillar 2: Visible Shutdown Bounty Badges (`+300g..+700g`)

### 3.1 Pure Shared Formula (`shared/moba/rules.js`)

```js
export const SHUTDOWN_BOUNTY_MIN_STREAK = 3;
export const SHUTDOWN_BOUNTY_CAP = 700;

/**
 * Shutdown bonus gold awarded on top of KILL_GOLD (300g) when ending a champion's
 * 3+ kill streak. Displayed identically on overhead nameplates, scoreboards, and kill feed.
 *   streak 0..2 ->   0g (no badge)
 *   streak 3    -> 300g (+300g badge; 600g total kill gold)
 *   streak 4    -> 450g (+450g badge; 750g total kill gold)
 *   streak 5    -> 600g (+600g badge; 900g total kill gold)
 *   streak 6+   -> 700g (+700g badge cap; 1000g total kill gold)
 */
export function shutdownBountyGold(streak) {
  const s = Math.max(0, Math.floor(streak || 0));
  if (s < SHUTDOWN_BOUNTY_MIN_STREAK) return 0;
  if (s === 3) return 300;
  if (s === 4) return 450;
  if (s === 5) return 600;
  return SHUTDOWN_BOUNTY_CAP;
}

/** Back-compat alias used by existing simulation callers. */
export function bountyBonus(streak) {
  return shutdownBountyGold(streak);
}
```

### 3.2 Authoritative Sync Contract (`TeamRoom.js` & `OfflineSim.js`)

1. **In-World Visible Tag (`TeamChamp.buffs`):**
   - `TeamRoom._buffTags(ch, now)`: after appending `this.kits.tags(ch, now)`, compute `const bGold = shutdownBountyGold(ch.streak); if (bGold > 0) add(\`kit:bounty:${bGold}\`);`.
   - `OfflineSim._champTick(c, dt)`: after pushing `...this._kitTags(c, t)`, compute `const bGold = R.shutdownBountyGold(c._streak); if (bGold > 0) tags.push(\`kit:bounty:${bGold}\`);`.
   - **Immediate Streak Mutation Refresh:** on champion kill (`killer.streak++` / `v.streak = 0`), call `this._syncObjectives()` in both `TeamRoom.js` and `OfflineSim.js` so `objectivesJson.bounties` updates on the exact tick the kill happens!
2. **Fog-Safe Scoreboard Map (`TeamState.objectivesJson.bounties`):**
   - Inside `_syncObjectives()` in both `TeamRoom.js` and `OfflineSim.js`:
     ```js
     const bounties = {};
     for (const ch of this.champs.values()) { // OfflineSim: this.state.champions.values()
       const g = shutdownBountyGold(ch.streak); // OfflineSim: R.shutdownBountyGold(ch._streak)
       if (g > 0) bounties[ch.id] = g;
     }
     ```
   - Include `bounties` in the JSON payload ONLY if `Object.keys(bounties).length > 0`.
   - Because `TeamState.objectivesJson` is NOT view-filtered, enemies hidden in bushes/Fog of War retain their exact shutdown bounty on TAB Scoreboards without leaking position, HP, or vision!
3. **Kill Feed Payload (`feed` message):**
   - Both `TeamRoom.js` (line 4883) and `OfflineSim.js` (line 2696) emit:
     ```js
     const feedPayload = {
       text: bounty > 0
         ? `${killLine} [SHUTDOWN +${bounty}g]`
         : killLine,
       color,
       a: killer.id,
       b: v.id,
       ...(bounty > 0 ? { bounty } : {}),
     };
     ```
   - Both `TeamRoom.js` and `OfflineSim.js` announce `cue: 'shutdown'` with matching clean copy (`SHUTDOWN +${bounty}g`, sub: `${killer.name} ended ${v.name}'s ${vStreak}-kill streak`).

### 3.3 UI Rendering Across All 3D & 2D Surfaces (Zero Raw Emojis in 3D)

| Surface | File | Data Source | Visual Spec |
|---|---|---|---|
| **3D Overhead Nameplate** | `src/three/hud/nameplates.js`, `src/three/hud/hud-lol.css` | `Number(parseKitTags(c.buffs).bounty) \|\| 0` | Compact gold pill `<span class="np-bounty" hidden>` mounted inside `.bsh-np.champ .nm` right of `.nt` (dirty-checked on `p._bounty`). Styled: dark gold gradient `#4a3408 -> #241703`, `1px solid #f0d58a`, `color: #ffe89e`, `font: 800 9.5px/1 Consolas, monospace`, inline `hudIconHtml('gold', 10, '#ffd23f')` + `+${bounty}g`. Hidden cleanly when `bounty <= 0`. |
| **3D TAB Scoreboard** | `src/three/hud/scoreboard.js` | `parseBounties(st)[id] \|\| Number(parseKitTags(c.buffs).bounty) \|\| 0` | Crisp inline pill `<span class="sbr-bounty" title="Shutdown Bounty (+${bounty}g)">${hudIconHtml('gold', 11, '#ffd23f')}+${bounty}g</span>` inside `.sbr .nm b` beside player name. Visible for all 10 champions including fog-hidden enemies (`hiddenRow === true`). |
| **3D Target Frame** | `src/three/hud/target.js` | `Number(parseKitTags(c.buffs).bounty) \|\| 0` | Appends ` · BOUNTY +${bounty}g` in `.ts` when inspecting a bountied champion. |
| **3D Kill Feed** | `src/three/hud/feed.js`, `src/three/hud/hud-lol.css` | `m.bounty` (numeric) or regex `/\[SHUTDOWN \+(\d+)g\]/` fallback | When `bounty > 0`, strips the raw `[SHUTDOWN +Xg]` suffix from plain text and renders structured HTML: `<span>${esc(baseText)}</span><span class="feed-bounty">${hudIconHtml('gold', 11, '#ffd23f')}SHUTDOWN +${bounty}g</span>`, adding `.shutdown` class with subtle antique-gold left border accent. |
| **2D Champion Nameplate** | `src/entities/moba/ChampionView.js` | `Number(parseKitTags(this._buffs).bounty) \|\| 0` | Dedicated Phaser Text pill `this.bountyBadge` in `this.ov` positioned at `(BAR_W / 2 + 12, BAR_Y - 17)` with `#ffd23f` text, `#2a1d04` background, `10px` monospace bold (`+${bounty}g`), toggled via `setVisible(bounty > 0)`. |
| **2D TAB Scoreboard** | `src/ui/moba/Scoreboard.js` | `parseBounties(st)[key] \|\| Number(parseKitTags(live?.buffs).bounty) \|\| 0` | Dedicated `r.bounty` text badge right of `r.name` (`+${bounty}g`, gold `#ffd23f` on `#3a2906` pill), refreshed in `_paintRow`. |
| **2D Bottom HUD & Kill Feed** | `src/entities/moba/MobaHud.js` | `parseKitTags(me.buffs).bounty` & `entry.bounty` | Displays local player's active self-bounty pill (`BOUNTY +Xg`) above K/D/A when `> 0`; highlights kill feed rows with `entry.bounty > 0` using gold background tint and `SHUTDOWN (+Xg)` prefix. |

---

## 4. Pillar 3: Practice Tool 2.0 (Sandbox Controls & Live DPS Meter)

### 4.1 Sandbox Simulation Commands (`src/entities/moba/OfflineSim.js`)

All new commands are **strictly gated by `if (!this.sandbox) return;`** inside `OfflineSim.receive()` and are **never registered** on online `TeamRoom.js`.

| Message Type | Payload | `debug()` Equivalent | Behavior (5v5 Sandbox) | Behavior (Practice Ground 2600x1900) |
|---|---|---|---|---|
| `spawnEpic` | `{ kind: 'golden' \| 'herald' \| 'deadline' }` | `debug('spawnEpic', kind)` | Validates `kind`. If an epic of `kind` is already alive, resets its HP to `maxHp`, clears `_aggro`/`_resetting`, snaps to home pit, and emits `fx` circle flash. Otherwise spawns it immediately at `EPIC_SPOTS[pit]`. **Shared Upper Pit Mutual Exclusion:** spawning `'herald'` despawns any live `'deadline'` and sets `_heraldDone = false`; spawning `'deadline'` despawns any live `'herald'` and sets `_heraldUp = false, _heraldDone = true`. Syncs `objectivesJson` and emits toast/feed confirmation. | Same reset/spawn semantics, placing the epic at a safe arena offset (`nav.nearestFree(center.x + 360, center.y - 180, 60)` clamped inside `world`), overriding `EPIC_SPOTS` so bosses spawn inside the 2600x1900 arena! |
| `spawnWave` | `{}` | `debug('spawnWave')` | Immediately invokes `this._spawnWave()` (spawning full 3-lane waves respecting Inhibitor state) and advances `this._waveAt = this.t + R.WAVE_EVERY_MS`. | Spawns a balanced practice clash wave (3 blue melee + 3 blue ranged from left vs 3 red melee + 3 red ranged from right marching toward arena center) so waveclear combos work in Practice Ground too! |
| `setTowerInvuln` | `{ enabled?: boolean }` | `debug('towerInvuln', enabled)` | Toggles `this.towersInvuln = (enabled !== undefined) ? !!enabled : !this.towersInvuln`. Updates `_refreshInvulnerability()` so when `this.towersInvuln === true`, EVERY alive structure has `s.invulnerable = true`; when `false`, normal `unlockedBy()` invulnerability is restored immediately. | Toggles `this.towersInvuln` boolean cleanly (no-op on empty `structures` map; keeps UI state consistent). |
| `resetCd` | `{}` | `debug('ready')` | Calls `this.debug('ready')` (zeros `cdQ/W/E/R/D/F`, refills multi-charge spells `chargesD/F`, zeros `_activeCd` & `_wardCd`, restores full `mana`) AND restores local champion `hp = me.maxHp` if alive (or instant-respawns at fountain if dead). Works regardless of whether `noCd` is ON or OFF. | Identical. |
| `resetDps` | `{}` | `debug('resetDps')` | Resets `_dmgLog = []`, `_sessionTotal = 0`, `_peakBurst3s = 0`, `_hits = 0`, `_byType = { physical: 0, magic: 0, true: 0 }`, restores `hp = maxHp` on all live dummies, and emits a zeroed `dummyDps` telemetry packet. | Identical. |

**Constructor & `_refreshInvulnerability()` Update in `OfflineSim.js`:**
- Initialize `this.towersInvuln = false;` in `OfflineSim` constructor.
- In `_refreshInvulnerability()`:
  ```js
  _refreshInvulnerability() {
    const st = this.state;
    st.structures.forEach((s) => {
      if (this.towersInvuln && s.alive) { s.invulnerable = true; return; }
      s.invulnerable = s.alive && s._req.length > 0 && !s._req.some((id) => st.structures.get(id)?.alive === false);
    });
  }
  ```

### 4.2 Enhanced Live Combat Telemetry (`dummyDps` Event)

In `OfflineSim._damage()` (`target.kind === 'dummy'`, lines 2489-2503):

```js
if (target.kind === 'dummy') {
  target.hp = Math.max(1, target.hp - dmg);
  target._lastHitAt = this.t;
  const log = (target._dmgLog ||= []);
  const dType = trueDmg ? 'true' : (dmgType === 'magic' ? 'magic' : 'physical');
  log.push({ t: this.t, dmg, dType });
  const cut = this.t - 3000;
  while (log.length && log[0].t < cut) log.shift();
  let win3s = 0;
  for (let i = 0; i < log.length; i++) win3s += log[i].dmg;
  target._sessionTotal = (target._sessionTotal || 0) + dmg;
  target._hits = (target._hits || 0) + 1;
  target._peakBurst3s = Math.max(target._peakBurst3s || 0, win3s);
  const bt = (target._byType ||= { physical: 0, magic: 0, true: 0 });
  bt[dType] = (bt[dType] || 0) + dmg;
  const sumT = Math.max(1, bt.physical + bt.magic + bt.true);
  const span = Math.max(1, (this.t - log[0].t) / 1000);
  if (src?.id === this.localId || this.sandbox) {
    this.emit('dummyDps', {
      dummyId: target.id,
      dmg: Math.round(dmg),
      total: Math.round(win3s),
      dps: Math.round(win3s / span),
      peakBurst: Math.round(target._peakBurst3s),
      sessionTotal: Math.round(target._sessionTotal),
      hits: target._hits,
      dmgType: dType,
      physPct: Math.round((bt.physical / sumT) * 100),
      magicPct: Math.round((bt.magic / sumT) * 100),
      truePct: Math.round((bt.true / sumT) * 100),
      ts: this.t,
    });
  }
  return dmg;
}
```

And in `OfflineSim._unitTick()` (lines 1606-1611):
- After `2500ms` out of combat, dummy HP resets to `maxHp` and rolling `_dmgLog` clears (`_sessionTotal` and `_hits` reset for the next combo), while `_peakBurst3s` is preserved on the UI until the player clicks `RESET` (`resetDps`) or clears dummies so players can compare consecutive burst rotations!

### 4.3 Practice Tool 2.0 UI Architecture (`extras.js`, `practice.js`, `hud-lol.css`, `TeamModeScene.js`)

To serve **both** 5v5 Sandbox (`?scene=team&offline=1&sandbox=1` / War Room `SANDBOX` button) and Practice Ground (`src/three/practice.js`) with zero code duplication:

1. **Upgraded Sandbox Toolbar (`.bsx-sbx` in `src/three/hud/extras.js`):**
   - Structured into two tight zero-emoji rows (plus a collapse toggle button on mobile `< 900px` so mobile touch controls and center arena stay clear):
     - **Row 1 (Champion):** `SWAP CHAMP`, `0s CD: ON/OFF`, `RESET CD`, `NO MANA: ON/OFF`, `NO DMG: ON/OFF`, `+LV`, `+5000g`, `DPS` (toggles Combat Telemetry widget).
     - **Row 2 (World & Objectives):** `TOWERS: LIVE/INVULN`, `SPAWN WAVE`, `+30s`, `GOLDEN BUG`, `CI RUNNER`, `DEADLINE`, `+DUMMY`, `CLEAR`.
   - `practice.js` continues to append its compact `QA` button into Row 1 (`#bsh-root .bsx-sbx .bsx-sbx-row`) cleanly without colliding with Row 2.
   - `syncSandboxUi()` refreshes `TOWERS: INVULN` (amber active highlight) vs `TOWERS: LIVE` alongside `0s CD`, `NO MANA`, `NO DMG` every HUD tick when `sim` flags change.

2. **Live Combat Telemetry / DPS Meter Widget (`#bs-dps-meter` mounted by `src/three/hud/extras.js` when `sandbox === true`):**
   - Styled in the exact Cyber-IDE Obsidian / Antique-Gold / Cyan palette (`tabular-nums`, `Consolas, monospace`, zero raw emojis).
   - Auto-opens on the first `dummyDps` event in sandbox mode (or toggled manually via the `DPS` button in Row 1; starts open in `practiceGround`).
   - **Fields displayed:**
     - Header: `COMBAT TELEMETRY` + `RESET` button (`source.send('resetDps', {})`) + `x` collapse button.
     - Primary KPI row:
       - `DPS`: large emerald/gold tabular readout (e.g. `742 /s`)
       - `3s PEAK`: amber burst readout (e.g. `2,180`)
     - Secondary KPI grid:
       - `LAST HIT`: numeric value tinted by `dmgType` (`#f59e0b` physical, `#a78bfa` magic, `#ffffff` true) + `[PHYS|MAG|TRUE]` tag
       - `TOTAL DMG`: cumulative combo damage + `(${hits} hits)`
     - Damage Mix Bar: thin 4px segmented bar (`#f59e0b` phys / `#a78bfa` magic / `#e9f1f5` true) showing live build mix!
   - **Viewport Spatial Guarantees (Zero Overlap):**
     - Desktop `1280x720`: docked at `left: calc(8px + var(--sa-l)); bottom: calc(272px + var(--sa-b)); width: 236px;` — safely above `.bsh-chat` (`bottom: 164px`), far left of center bottom HUD panel, and completely opposite `#bs-practice-qa-chip` (which lives on the right edge at `right: 10px; bottom: 176px`).
     - Mobile landscape `844x390` & portrait `390x844`: compact mode (`width: 196px`), hidden by default until user taps `DPS` button or strikes a dummy, docked cleanly at `top: calc(108px + var(--sa-t)); right: calc(8px + var(--sa-r))` clear of virtual joystick and skill arc.

3. **2D Practice Mode Parity (`src/scenes/TeamModeScene.js`):**
   - Extend `_buildPracticeBar()` with a compact Row 3 (`y = 78`): `RESET CD`, `TW:LIVE/INV`, `WAVE`, `GOLDEN`, `CI RUN`, `DEADLINE`, `RST DPS`.
   - Upgrade `case 'dummyDps':` (line 786) to render:
     `DUMMY | DPS: ${m.dps}/s | Peak 3s: ${m.peakBurst} | Last: ${m.dmg} (${String(m.dmgType || 'phys').toUpperCase()}) | Total: ${m.sessionTotal} (${m.hits || 0} hits)`
   - Shift `this.hud.status` down slightly when `sandbox === true` so Row 3 never overlaps the status line.

4. **Localization Keys (`src/core/I18n.js`):**
   - Add English & Vietnamese translations for `prac.resetCd`, `prac.towersInvuln`, `prac.towersLive`, `prac.spawnWave`, `prac.golden`, `prac.herald`, `prac.deadline`, `prac.dps`, `prac.resetDps`.

---

## 5. Exact File Ownership & Modification Map

Designed for clean parallel execution in implementation waves with disjoint file ownership:

| Wave / Owner | Files | Summary of Changes |
|---|---|---|
| **Core Data & Rules** | `shared/moba/map.js`, `shared/moba/rules.js`, `server/game/moba/lines.js`, `src/core/I18n.js` | 6 Deploy Gate Inhibitors + `STRUCTURE_RADIUS.inhibitor` + `unlockedBy` chain; `INHIBITOR`, `MINIONS.super`, `buildWaveKinds()`, `shutdownBountyGold()`, `bountyBonus()`, `parseInhibitorRespawns()`, `parseBounties()`; copy & I18n keys. |
| **Server & Bot AI** | `server/rooms/TeamRoom.js`, `server/game/moba/MobaBots.js` | Inhibitor lifecycle (init, 15 HP/s regen, 15s warn, 300s respawn, vision, `objectivesJson.inhibs`); Super Minion wave spawning + melee flag fix + armor/MR + rally aura; `kit:bounty:<gold>` + `objectivesJson.bounties` + `feed.bounty`; bot Inhibitor siege & Super Minion defense. |
| **Offline Simulation** | `src/entities/moba/OfflineSim.js` | Full parity for Inhibitors, Super Minions, `isStruct`, `_nearestEnemy` invuln fix, `kit:bounty:<gold>`, `objectivesJson` (`inhibs` + `bounties`), `feed.bounty`; sandbox commands (`spawnEpic`, `spawnWave`, `setTowerInvuln`, `resetCd`, `resetDps`) & enhanced `dummyDps` telemetry. |
| **3D Units, World & Audio** | `src/three/units/bugs.js`, `src/three/units/instanced.js`, `src/three/units/structures.js`, `src/three/units/index.js`, `src/three/world/vision.js`, `src/three/fx/router.js`, `src/core/AudioManager.js` | Sculpted 3D Deploy Gate Inhibitor & Production Super Minion meshes + batches; Inhibitor hologram respawn ring & non-attacking sync; vision radius; respawn burst cascade; announcer audio cues (`inhib_down`, `inhib_soon`, `inhib_respawn`). |
| **3D HUD & Practice UI** | `src/three/hud/shop.js`, `src/three/hud/nameplates.js`, `src/three/hud/scoreboard.js`, `src/three/hud/target.js`, `src/three/hud/feed.js`, `src/three/hud/minimap.js`, `src/three/hud/extras.js`, `src/three/hud/hud-lol.css`, `src/three/practice.js` | `HUD_ICONS.inhibitor`; gold Bounty pills on nameplates, TAB scoreboard, target frame, kill feed `SHUTDOWN +Xg`; Deploy Gate & Super Minion minimap glyphs + respawn rings; Practice Tool 2.0 2-row toolbar + live Combat Telemetry / DPS Meter widget. |
| **2D Parity** | `src/entities/moba/mobaGfx.js`, `src/entities/moba/looks.js`, `src/entities/moba/StructureView.js`, `src/entities/moba/UnitView.js`, `src/entities/moba/ChampionView.js`, `src/entities/moba/MobaHud.js`, `src/ui/moba/Scoreboard.js`, `src/scenes/TeamModeScene.js` | 2D Deploy Gate & Production Mech procedural sprites; 2D Bounty pills on nameplates, scoreboard, HUD & feed; 2D minimap glyphs; 2D Practice bar Row 3 & enhanced DPS status readout. |
| **Automated Smoke Tests** | `server/tests/endgame_practice_smoke.mjs` (NEW), `tools/check.mjs` | End-to-end automated regression test suite registered in `tools/check.mjs` (`SMOKE` array) so `npm run check` runs it automatically. |

---

## 6. Automated Smoke Test Plan (`server/tests/endgame_practice_smoke.mjs`)

Follows the exact deterministic fake-clock headless harness pattern established by `server/tests/objectives_ai_smoke.mjs` and is registered in `tools/check.mjs` (`SMOKE` array) so `npm run check` executes it on every run. Zero stray files, zero external dependencies, deterministic pass in `< 3s`:

1. **Map & Rules Pure Contract Assertions:**
   - `STRUCTURES.length === 26` (18 towers, 6 inhibitors, 2 cores); every Blue Inhibitor mirrors symmetrically onto Red via `mirror()`.
   - Every Inhibitor satisfies `isBlocked(x, y, STRUCTURE_RADIUS.inhibitor) === false` and edge-to-edge clearance `>= 60 px` from adjacent T3 tower, Core, and sibling Inhibitors.
   - `unlockedBy` chain: `T1 -> T2 -> T3 -> Inhibitor -> Core`; Core lists all 3 team Inhibitors.
   - `shutdownBountyGold(streak)` & `bountyBonus(streak)`: `0->0`, `2->0`, `3->300`, `4->450`, `5->600`, `6->700`, `10->700`.
   - `buildWaveKinds`: wave 1 normal = 6 units; wave 3 normal = 7 units (includes `'siege'`); 1/2 inhibs down in lane = 7 units starting with 1 `'super'` (no `'siege'`); all 3 inhibs down = 8 units starting with 2 `'super'`.
   - `parseObjectivesState()` preserves exact 5-key backward-compatible output even when `inhibs` and `bounties` exist inside `objectivesJson`.
   - `parseInhibitorRespawns()` and `parseBounties()` safely parse valid JSON, clamp/sanitize values, and return `{}` on empty or corrupt JSON.

2. **Deploy Gate Inhibitor Lifecycle, Resist, Vision & Core Lock Parity (`TeamRoom` + `OfflineSim`):**
   - Destroying `red_mid_1 -> red_mid_2 -> red_mid_3` unlocks `red_mid_inhib`, while `red_core` remains `invulnerable === true`. Confirm T3 destruction `announce.sub` reports the lane Deploy Gate exposed and NEVER mentions `180s` or Production Server exposed.
   - Verify **physical AND magic damage mitigation parity** against `red_mid_inhib` (`armor: 20` on both branches in `TeamRoom` and `OfflineSim`) and against a `'super'` minion (`armor: 80`, `mr: 0`).
   - Confirm `red_mid_inhib` NEVER fires attacks at enemy champions standing beside it, and grants `750 px` allied vision/trap-sight (`_teamHasTrapSight` / `canSee` / `_teamSeesTrap`) only while alive.
   - Damage `red_mid_inhib` and advance `> 5s` out of combat -> confirm passive self-repair increases HP (`+15 HP/s`).
   - Destroy `red_mid_inhib`:
     - `red_core.invulnerable` flips `false`.
     - `parseInhibitorRespawns(state).red_mid_inhib === now + 300000`.
     - Blue team receives global gold + killer bonus gold; `announce` with `cue: 'inhib_down'` fires.
     - Next Blue mid wave spawns 1 `'super'` minion (with `armor: 80, mr: 0, ranged: false`); top/bot waves remain standard.
   - Destroy `red_top_inhib` and `red_bot_inhib` (all 3 down): next Blue wave spawns **2 `'super'` minions** in top, mid, AND bot!
   - Verify `CI_BOT` Siege Bot parity: when all 9 enemy towers are down and an Inhibitor stands, `_deploySiegeBot` selects a lane with a standing Inhibitor, never triggers `heraldCharge` ram-charge on an Inhibitor, and melee-attacks exposed Inhibitors cleanly.
   - Advance clock to `285s` (`15s` remaining on `red_mid_inhib`): `announce` with `cue: 'inhib_soon'` fires once.
   - Advance clock to `300s` (and restore all 3): `red_mid_inhib.alive === true`, `hp === maxHp`, removed from `parseInhibitorRespawns()`, `announce` with `cue: 'inhib_respawn'` fires, `red_core.invulnerable` re-locks `true` once all 3 Inhibitors are alive, and subsequent mid wave halts `'super'` spawns.

3. **Shutdown Bounty Sync & Kill Feed Parity (`TeamRoom` + `OfflineSim`):**
   - Award 2 kills to a champion -> `parseKitTags(buffs).bounty === undefined`, `parseBounties(state)[id] === undefined`.
   - Award 3rd, 4th, 5th, 6th kills -> verify `kit:bounty:300 -> 450 -> 600 -> 700` on `TeamChamp.buffs` AND matching entries in `parseBounties(state)`!
   - Verify `cc_smoke.mjs` tag ordering invariant holds even when `kit:bounty:450` is active alongside `silenced`, `cc:*`, and `kit:stance:*`.
   - Kill the 4-streak champion -> killer receives `KILL_GOLD (300) + 450 = 750g` (plus First Blood if applicable), victim's `kit:bounty` tag and `objectivesJson.bounties` entry clear to empty, `announce` (`cue: 'shutdown'`) and `feed` (`bounty: 450`) emit cleanly.

4. **Bot AI Inhibitor & Super Minion Checks (`MobaBots`):**
   - Expose `red_mid_inhib` -> verify `_precomputeLaneTowers()` includes `red_mid_inhib`, `_enemyTowerAt()` ignores Inhibitors, and `_pushLane('blue')` scores mid highest.
   - Spawn an enemy `'super'` minion near `blue_core` -> verify `_plan('blue')` sets `plan.defend = 'blue_core'`.

5. **Practice Tool 2.0 Sandbox & Telemetry Assertions (`OfflineSim`):**
   - Non-sandbox `OfflineSim` (`sandbox: false`): verify `spawnEpic`, `spawnWave`, `setTowerInvuln`, `resetCd`, `resetDps` are all strictly ignored!
   - 5v5 Sandbox (`sandbox: true, practiceGround: false`):
     - `spawnEpic('golden')`, `spawnEpic('herald')`, `spawnEpic('deadline')` spawn/reset epics cleanly with upper-pit mutual exclusion (`herald` <-> `deadline`).
     - `spawnWave` immediately increases lane minion count.
     - `setTowerInvuln({ enabled: true })` marks all alive structures `invulnerable: true` and blocks damage; `enabled: false` restores normal unlock state.
     - `resetCd` zeros active Q/W/E/R/D/F cooldowns even when `noCd === false`.
     - Hitting a Practice Dummy emits `dummyDps` with finite `dmg`, `total`, `dps`, `peakBurst >= total`, `sessionTotal >= dmg`, `hits >= 1`, and `physPct + magicPct + truePct` valid; `resetDps` resets counters and emits zeroed telemetry.
   - Practice Ground (`sandbox: true, practiceGround: true`): verify `spawnEpic('golden')` and `spawnWave` spawn units strictly inside `[0..2600, 0..1900]`.

---

## 7. Theme Preservation & Zero-Emoji Checklist

Before implementation is marked complete, every item below MUST be verified:

| Theme / Quality Criterion | Required Verification |
|---|---|
| **Bug Bestiary Intact** | Null, Memory Leak, Race Condition, Legacy, Heisenbug, Ladybug, Critical/Dead bug meshes & camp variants untouched. |
| **Programmer-Office Terminology** | Player-facing labels strictly use **Deploy Gate** (not fantasy "Inhibitor crystal/altar"), **Production Mech** (not "Super Creep"), **Firewall** (towers), **Production Server** (Core), **Golden Bug**, **CI Runner**, **THE DEADLINE**, **Combat Telemetry**. |
| **Dev Props & Silhouettes** | Deploy Gate reads as an armored server-gate bastion with data-conduit pylons and commit prism; Production Mech reads as a heavy plated cyber-office mech. |
| **Zero Raw Unicode Emojis in 3D UI** | `nameplates.js`, `scoreboard.js`, `target.js`, `feed.js`, `minimap.js`, `extras.js`, `practice.js`, and `hud-lol.css` contain **0** raw Unicode emoji codepoints (all badges use inline SVGs from `shop.js`). |
| **Zero Colyseus Schema Breakage** | `git diff server/game/moba/schema.js` is empty; `npm run check` passes all existing + new smoke tests (`objectives_ai_smoke.mjs`, `cc_smoke.mjs`, `kits_smoke.mjs`, `ux_audio_features.mjs`, `endgame_practice_smoke.mjs`). |
| **No Visual Overlap** | Practice Tool 2.0 toolbar, Combat Telemetry / DPS Meter, QA chip, Bounty pills on nameplates/scoreboard/feed render cleanly across `1280x720`, `844x390`, and `390x844`. |
