# Technical Specification: Laning Objectives, Turret Plating, CI Runner & Bot AI Upgrade

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
**Date:** 2026-12-08
**Status:** Implementation-Ready
**Target Systems:** Shared MOBA Rules (`shared/moba/`), Colyseus Server (`server/`), Offline Simulation (`src/entities/moba/OfflineSim.js`), 3D Three.js Client (`src/three/`), 2D Phaser Client (`src/entities/moba/`, `src/scenes/TeamModeScene.js`), Headless Playtest Harness (`tools/playtest/team_ff.mjs`)

---

## Executive Summary

This specification defines five coordinated gameplay and simulation upgrades for Team Mode ("The Open Office"):

1. **Pillar 1 — Outer Turret Plating (0:00-10:00):** Adds 5 destructible Firewall Plates to all Tier-1 outer lane towers with threshold-based local shared gold, stacking temporary armor per broken plate, clean 10:00 plate shedding, zero Colyseus `TeamStructure` schema changes, and synchronized 3D/2D segmented gold HP bars and shatter VFX/SFX.
2. **Pillar 2 — Golden Bug Sprint Stacks & Release Soul:** Upgrades `Golden Bug` kills to increment team `sprintStacks` (`0..4`), cycling four cumulative cyber-office stat tiers (`Build Speed`, `Cloud Scale`, `Firewall Harden`, `Hotfix Regen`) and unlocking permanent **Release Soul** at 4 stacks (4s combat proc: adaptive burst + brief +15% MS + golden ground aura + HUD Soul badge).
3. **Pillar 3 — CI Runner Push Objective (`herald` -> `siege_bot`):** Introduces an early-to-mid game upper-river push boss (`6:00-13:00`) sharing the upper pit cove (`EPIC_SPOTS.deadline`) before `THE DEADLINE` spawns at `13:00`. Slaying `CI Runner` immediately deploys an allied `CI Runner Siege Bot` down the nearest lane with standing enemy towers to charge and ram towers for `450 + 18% tower maxHp` true damage at a 40% self-HP recoil cost.
4. **Pillar 4 — Bot AI Upgrade:** Upgrades `MobaBots.js` and `OfflineSim.js` with role-based jungling (guaranteed team jungler, 6-camp circuit, lane ganks, 15s pre-spawn epic staging), proactive CCTV warding across verified river/pit/jungle bushes, and non-jittery perpendicular linear skillshot dodging on `advanced`/`expert` tiers (including active projectile tracking in `OfflineSim.js`).
5. **Pillar 5 — `team_ff.mjs` `v4 view-churn` Fix:** Repairs the stale `{ x: 1250, y: 3350 }` coordinate in `tools/playtest/team_ff.mjs` by deriving the `b5` bush spot directly from `BUSHES` in `shared/moba/map.js` (`{ x: 2524, y: 2620 }`).

### Programmer-Office Theme Compliance Checklist

All new features strictly preserve the Bug Smash / Open Office identity:

| Element | Programmer-Office Identity | Visual / Audio Read |
|---|---|---|
| Outer Turret Plates | **Firewall Plating** (5 gold security layers protecting outer server racks until 10:00 Sprint Freeze) | 5 antique-gold bar segments on Tier-1 towers; metallic shard burst + gold chime on plate crack; announcer banner when Firewall Plates expire at 10:00 |
| Dragon-Equivalent Stacks | **Golden Bug Sprint Stacks** (`Build Speed`, `Cloud Scale`, `Firewall Harden`, `Hotfix Regen`) | 4 gold diamond pips per team in top score bar; HUD tooltip names each sprint tier |
| Dragon Soul Equivalent | **Release Soul** (production-ready 4-stack permanent combat proc) | Gold `SOUL` crest badge in top HUD, pulsing gold deployment aura under champions, adaptive burst bolt VFX on proc |
| Rift Herald Equivalent | **CI Runner** (neutral upper-pit automation boss) -> **CI Runner Siege Bot** (allied Cyber-Bulldozer / Rack-Ram unit) | Sculpted server-rack bulldozer chassis with glowing amber/team status visor, angled plow ram, tread pods, charge telegraph cone, and shockwave tower slam |
| Bot Vision | **CCTV Wards** placed in break-room plants (`BUSHES`) and epic coves | Uses existing CCTV ward entities (`_doWard` / `_placeWard`) and vision radius (`WARD.sightRadius = 750`) |
| Cast & Tone | Startup vs MegaCorp, Golden Bug, CI Runner, THE DEADLINE, Production Server | Zero generic fantasy terms (no "dragon", "baron", "herald" in player-facing strings; internal kind key `herald` maps to display title `CI RUNNER`) |

---

## 1. Wire-Contract & Colyseus Schema Architecture

### 1.1 Zero-Breakage Schema Design (`server/game/moba/schema.js`)

Colyseus `@colyseus/schema` assigns binary wire indices sequentially from property registration order. Existing fields must never be reordered or retyped.

1. **`TeamStructure` — ZERO Schema Changes:**
   - Current fields (`schema.js:170-194`): `x, y, team, kind, lane, tier, hp, maxHp, alive, invulnerable`.
   - Outer towers (`kind === 'tower' && tier === 1 && alive`) never regenerate HP and are always unlocked from `0:00`.
   - Therefore, visual plate count before `10:00` (`TURRET_PLATE_END_MS = 600000`) is a pure deterministic function of existing synced fields:
     `turretPlatesRemaining(struct, matchMs)` -> `0` if `!struct.alive || struct.kind !== 'tower' || struct.tier !== 1 || matchMs >= 600000`, else `Math.min(5, Math.ceil((struct.hp / Math.max(1, struct.maxHp)) * 5))`.
   - Internal simulation-only tracking fields (`platesBroken`, `platesActive`) live strictly on server `TeamRoom.structs` records and `OfflineSim.state.structures` records, never on `TeamStructure`.

2. **`TeamState` — Single Additive Appended String Field (`objectivesJson`):**
   - Current tail of `TeamState` (`schema.js:268-297`): `relicsJson`, `botLevel`, `spectatorsJson` (all NOT `view()`-filtered, decoded by clients and `team_ff.mjs` via `Reflection`).
   - Append ONE primitive string field at the very end of `TeamState` (immediately after `spectatorsJson`):
     ```js
     // In TeamState constructor (after this.spectatorsJson = '[]'):
     this.objectivesJson = '';

     // After type('string')(TeamState.prototype, 'spectatorsJson'):
     type('string')(TeamState.prototype, 'objectivesJson');
     ```
   - **Payload format** (compact JSON, mutated ONLY on discrete transitions: match start, Golden Bug kill, CI Runner spawn/kill/despawn -> **0 bytes/tick steady-state bandwidth**):
     ```json
     {"b":0,"r":0,"heraldAt":1750000360000,"heraldUp":false,"heraldDone":false}
     ```
     - `b`: Blue team `sprintStacks` (`0..4`, capped at `SPRINT_MAX_STACKS = 4`).
     - `r`: Red team `sprintStacks` (`0..4`).
     - `heraldAt`: Absolute server epoch ms (`Date.now()` basis, matching `epicGoldenAt`/`epicDeadlineAt`) when CI Runner spawns, or `0` when currently alive or finished (`heraldDone === true`).
     - `heraldUp`: Boolean indicating neutral CI Runner is currently alive in the upper pit.
     - `heraldDone`: Boolean indicating the CI Runner window has concluded (slain or despawned at `13:00` handover to `THE DEADLINE`).
   - **OfflineSim parity:** `OfflineSim.state` exposes the identical `objectivesJson` string property (updated via `this._syncObjectives()`) using `this.t` epoch basis so 3D (`src/three/hud/*`, `src/three/world/epics.js`) and 2D (`src/entities/moba/MobaHud.js`) clients consume one unified helper `parseObjectivesState(state)` with zero branching between online and offline modes.

3. **`TeamChamp` — Zero Schema Changes (`buffs` tag reuse):**
   - `TeamChamp.buffs` (`schema.js:49, 118`) is already a comma-separated string (`q,w,e,r,deadline,recall,coffee,ghost,ignited,cc:...,kit:...`).
   - When a champion's team reaches `sprintStacks >= 4`, `_buildBuffs()` appends `'releaseSoul'` (alongside `'deadline'`).
   - Both 3D (`src/three/fx/objects.js`) and 2D (`src/entities/moba/ChampionView.js`) already parse `c.buffs` tags via `hasBuff(c.buffs, tag)`.

4. **`TeamUnit` — Zero Schema Changes (`kind` enum extension):**
   - `TeamUnit.kind` (`schema.js:149, 161`) is already a `string` (`melee|ranged|siege|small|medium|big|golden|deadline|pet`).
   - Two new `kind` values ride the existing string field:
     - `'herald'` — Neutral CI Runner epic boss in the upper pit (`team: 'neutral'`, `campId: 'herald'`).
     - `'siege_bot'` — Allied deployed CI Runner Siege Bot pushing a lane (`team: 'blue' | 'red'`, `campId: ''`, `owner: killerId`).

### 1.2 New `fx` and `announce` Wire Messages

All transient VFX/SFX events use the existing room `fx` and `announce` channels (vision-filtered via `id` / `(x, y)` on `TeamRoom._fx`):

| Message | Payload Schema | Vision Rule | Consumers |
|---|---|---|---|
| `fx` `plateBreak` | `{ k: 'plateBreak', id: structId, x, y, team: structTeam, remaining: 0..4, gold: shareGold }` | Broadcast to all (structures are always visible) | 3D `statusfx.js`, 2D `TeamModeScene.js`, `AudioManager.plateBreak()` |
| `fx` `soulProc` | `{ k: 'soulProc', sid: attackerId, id: victimId, x, y, color: 0xffd700, dmgType: 'physical'\|'magic' }` | Filtered by `id` (victim visibility) | 3D `statusfx.js`, 2D `TeamModeScene.js` |
| `fx` `heraldSpawn` | `{ k: 'heraldSpawn', id: unitId, x, y, team: 'neutral'\|'blue'\|'red', lane }` | Global on pit spawn; team/vision filtered on bot deploy | 3D `statusfx.js`, 2D `TeamModeScene.js` |
| `fx` `heraldCharge` | `{ k: 'heraldCharge', id: unitId, x, y, tx, ty, team, durMs: 700 }` | Vision-filtered by `id` | 3D `statusfx.js` (telegraph corridor), 2D `TeamModeScene.js` |
| `fx` `heraldSlam` | `{ k: 'heraldSlam', id: unitId, x, y, tx, ty, team, r: 220, dmg }` | Global (structure hit) | 3D `statusfx.js` (shockwave + camera shake), 2D `TeamModeScene.js`, `AudioManager` |
| `announce` `plates_fall` | `{ title: 'FIREWALL PLATES EXPIRED', sub: 'Outer tower bonus plating has dropped at 10:00', color: '#ffd23f', cue: 'plates_fall' }` | Global | 3D `hud.js` + `Renderer.js`, 2D `MobaHud.js` |
| `announce` `release_soul` | `{ title: '<TEAM> UNLOCKED RELEASE SOUL', sub: 'Permanent combat burst + haste every 4s', color: '#ffd700', big: true, cue: 'release_soul' }` | Global | 3D `hud.js` + `Renderer.js`, 2D `MobaHud.js` |
| `announce` `herald` | `{ title: 'CI RUNNER HAS SPAWNED' / '<TEAM> DEPLOYED CI RUNNER', sub: '...', color: '#ff9800' / teamCss, cue: 'herald' }` | Global | 3D `hud.js` + `Renderer.js`, 2D `MobaHud.js` |

---

## 2. Pillar 1 — Outer Turret Plating (0:00-10:00)

### 2.1 Shared Constants & Pure Helper (`shared/moba/rules.js`)

Add directly below `TOWER` / `CORE` (`shared/moba/rules.js:166`):

```js
// ── Outer Turret Plating ("Firewall Plating", 0:00-10:00) ──
export const TURRET_PLATES = 5;
export const TURRET_PLATE_END_MS = 600000;        // 10:00 match time
export const TURRET_PLATE_GOLD = 125;             // local gold split per broken plate
export const TURRET_PLATE_SHARE_RADIUS = 1200;    // px around tower for local gold share
export const TURRET_PLATE_RESIST_PER_LOST = 25;   // bonus armor per broken plate until 10:00

/**
 * Remaining Firewall Plates (0..TURRET_PLATES) for a structure at matchMs.
 * Pure deterministic function of existing TeamStructure fields (zero schema changes).
 */
export function turretPlatesRemaining(struct, matchMs) {
  if (!struct || !struct.alive || struct.kind !== 'tower' || struct.tier !== 1) return 0;
  if ((matchMs || 0) >= TURRET_PLATE_END_MS) return 0;
  const maxHp = Math.max(1, struct.maxHp || TOWER.hp[1]);
  const hp = Math.max(0, struct.hp || 0);
  if (hp <= 0) return 0;
  return Math.min(TURRET_PLATES, Math.ceil((hp / maxHp) * TURRET_PLATES));
}
```

**Eligibility:** Strictly Tier-1 outer lane towers (`blue_top_1`, `blue_mid_1`, `blue_bot_1`, `red_top_1`, `red_mid_1`, `red_bot_1`), identified by `s.kind === 'tower' && s.tier === 1`. Tier-2 inner towers, Tier-3 Core Firewalls, and Production Cores (`kind === 'core'`, `tier === 4`) never receive plates.

**HP Thresholds:** `TOWER.hp[1] = 2100`. Each plate represents `20%` (`420 HP`):
- Plate 1 breaks at `<= 80%` (`<= 1680 HP`) -> `platesBroken = 1`, bonus armor `+25` (total `65`)
- Plate 2 breaks at `<= 60%` (`<= 1260 HP`) -> `platesBroken = 2`, bonus armor `+50` (total `90`)
- Plate 3 breaks at `<= 40%` (`<= 840 HP`) -> `platesBroken = 3`, bonus armor `+75` (total `115`)
- Plate 4 breaks at `<= 20%` (`<= 420 HP`) -> `platesBroken = 4`, bonus armor `+100` (total `140`)
- Plate 5 breaks at `<= 0%` (`<= 0 HP`, tower destroyed before `10:00`) -> `platesBroken = 5` (awards the 5th plate gold immediately before `_onStructDeath` awards `TOWER_GOLD_TEAM = 120` to the whole team).

### 2.2 Authoritative Server Logic (`server/rooms/TeamRoom.js`)

1. **Structure initialization (`_initStructs`):**
   - For every structure with `s.kind === 'tower' && s.tier === 1`: initialize `s.platesBroken = 0; s.platesActive = true;`. For all other structures: `s.platesBroken = 0; s.platesActive = false;`.
   - In `_startPlaying()` (`TeamRoom.js:1204`): initialize `this._platesExpired = false;`.

2. **Effective resistance calculation (`TeamRoom._dealDamage`, around line 3443):**
   - When `t.utype === 'struct'` and `!trueDmg`:
     ```js
     const plateBonus = (t.kind === 'tower' && t.tier === 1 && t.platesActive && this.matchMs(now) < TURRET_PLATE_END_MS)
       ? (t.platesBroken || 0) * TURRET_PLATE_RESIST_PER_LOST
       : 0;
     const effArmor = (t.armor || 0) + plateBonus;
     ```
   - Apply `damageAfterArmor(raw, effArmor, penPct, shredPct)` before existing `BACKDOOR_DAMAGE_MUL` and `CRUNCH_STRUCT_MUL` multipliers.

3. **Threshold crossing & local gold distribution (helper `_checkTurretPlates(struct, src, now)`):**
   - Called inside `_dealDamage()` immediately after `t.hp = Math.max(0, t.hp - dmg)` and BEFORE `_onStructDeath(t, src, now)`.
   - Guard: `if (struct.kind !== 'tower' || struct.tier !== 1 || !struct.platesActive) return;`.
   - Guard: `if (this.matchMs(now) >= TURRET_PLATE_END_MS) return;`.
   - Compute `const remaining = turretPlatesRemaining(struct, this.matchMs(now));` and `const targetBroken = TURRET_PLATES - remaining;`.
   - Loop `while (struct.platesBroken < targetBroken)` so heavy burst hits (such as a CI Runner Siege Bot ramming slam) cleanly award every crossed plate individually:
     - Increment `struct.platesBroken++`.
     - Compute `const platesLeft = TURRET_PLATES - struct.platesBroken`.
     - Resolve attacking team: `const atkTeam = otherTeam(struct.team)`.
     - Find eligible local recipients: all alive champions `c` on `atkTeam` with `dist(c, struct) <= TURRET_PLATE_SHARE_RADIUS` (`1200 px`).
     - Fallback if `eligible.length === 0`: resolve killer champion (`src?.utype === 'champ'` -> `src`, or `src?.owner` -> `this.champs.get(src.owner)`). If that champion is alive and on `atkTeam`, set `eligible = [killerChamp]`. (If damaged purely by unattended lane minions with 0 allied champions in range, `eligible` remains empty and 0 plate gold is granted.)
     - If `eligible.length > 0`:
       - `const share = Math.round(TURRET_PLATE_GOLD / eligible.length);`
       - For each `c` in `eligible`: add `share` gold (`c.gold += share`), record economy stat if tracked, and emit gold popup via existing `this._pop(c, `+${share}g`, '#ffd700')` / `gold` message to human clients.
     - Emit `this._fx({ k: 'plateBreak', id: struct.id, x: Math.round(struct.x), y: Math.round(struct.y), team: struct.team, remaining: platesLeft, gold: eligible.length ? Math.round(TURRET_PLATE_GOLD / eligible.length) : 0 })`.
     - Emit concise feed line: `this._feed({ text: `${teamLabel(atkTeam)} cracked a Firewall Plate (${struct.lane.toUpperCase()} T1, ${platesLeft}/${TURRET_PLATES} left)`, color: '#ffd23f' })`.

4. **10:00 Plate Expiration (in `TeamRoom._tick`, after `matchMs` calculation):**
   - When `!this._platesExpired && this.matchMs(now) >= TURRET_PLATE_END_MS`:
     - Set `this._platesExpired = true`.
     - Track `let droppedCount = 0`.
     - For every `s` of `this.structs.values()`: if `s.platesActive` -> `s.platesActive = false; if (s.alive) droppedCount++;`.
     - If `droppedCount > 0`:
       - `this._announce({ title: 'FIREWALL PLATES EXPIRED', sub: 'Outer tower bonus plating has dropped at 10:00', color: '#ffd23f', cue: 'plates_fall' });`
       - `this._feed({ text: 'Firewall Plating expired at 10:00 — outer towers lost bonus armor', color: '#ffd23f' });`

### 2.3 Offline Simulation Parity (`src/entities/moba/OfflineSim.js`)

Mirror every rule identically:
- On structure creation (`_initMap` / structure loop): set `s.platesBroken = 0; s.platesActive = (s.kind === 'tower' && s.tier === 1);`. Initialize `this._platesExpired = false` at match start.
- In `OfflineSim._damage` (`OfflineSim.js:1514`):
  - For structure targets (`target.kind === 'tower' || target.kind === 'core'`), include `plateBonus = (target.kind === 'tower' && target.tier === 1 && target.platesActive && this._matchMs() < TURRET_PLATE_END_MS) ? (target.platesBroken || 0) * TURRET_PLATE_RESIST_PER_LOST : 0` in effective armor.
  - Immediately after `target.hp = Math.max(0, target.hp - dmg)` and before `if (target.hp <= 0) this._kill(target, src)`, invoke `this._checkTurretPlates(target, src)` using the exact `while (platesBroken < targetBroken)` loop, `TURRET_PLATE_SHARE_RADIUS` split, `gold` popup emit, `fx: 'plateBreak'`, and `feed`.
- In `OfflineSim.update(dt)`: once `!this._platesExpired && this._matchMs() >= TURRET_PLATE_END_MS`, clear `s.platesActive = false` on all structures and emit the identical `plates_fall` `announce` + `feed`.

### 2.4 3D & 2D Visuals and Audio

1. **3D Structure HP Bars (`src/three/units/structures.js`, `src/three/units/hpbars.js`, `src/three/units/index.js`):**
   - **Visibility bug fix (`src/three/units/structures.js:585`):** Currently, tower HP bars are only drawn when `s.hp < s.maxHp`. Outer towers with active Firewall Plates MUST display their HP bar even at 100% HP so players see all 5 gold plates during early laning:
     - Pass `matchMs` (computed as `Math.max(0, srvNow - (state.startedAt || srvNow))`) inside `_structOpts` from `src/three/units/index.js` into `structures.sync(state, opts)`.
     - Compute `const platesActive = s.alive && s.kind === 'tower' && s.tier === 1 && matchMs < TURRET_PLATE_END_MS;` (using `turretPlatesRemaining(s, matchMs) > 0`).
     - Change HP bar visibility condition at `structures.js:585` to: `if (this._hpBars && s.alive && !s.invulnerable && (s.hp < s.maxHp || platesActive))`.
   - **Zero-attribute Shader Encoding (`src/three/units/hpbars.js`):**
     - Preserve the existing instanced vertex layout (`aPosSize`, `aFill`, `aColor`, `aMeta` — zero new GPU buffer attributes).
     - When `opts.plates === 5` (passed from `structures.js` when `platesActive` is true), encode `aMeta.z = 0.0` (no minor ticks) and `aMeta.w = -5.0` (negative sentinel for 5 gold turret plates).
     - In the HP bar fragment shader (`hpbars.js`):
       ```glsl
       if (vMeta.w < -0.5) {
         float plates = -vMeta.w; // 5.0
         float cell = vUv.x * plates;
         float edge = min(fract(cell), 1.0 - fract(cell));
         bool isDivider = vUv.x > 0.03 && vUv.x < 0.97 && edge < (0.045 * plates * 0.25);
         bool isGoldRim = vUv.y > 0.80;
         vec3 gold = vec3(0.95, 0.78, 0.28);
         if (isDivider) col = vec3(0.10, 0.08, 0.04); // crisp dark plate seam
         else if (isGoldRim && vUv.x <= fillRatio) col = mix(col, gold, 0.72);
       }
       ```
     - Result: 5 crisp golden plate divisions at `20% / 40% / 60% / 80%` that disappear cleanly at `10:00` when `platesActive` turns `false`.
   - **3D Shatter VFX (`src/three/fx/statusfx.js`):** Handle `m.k === 'plateBreak'` by spawning a radial burst of 10 antique-gold prism shards (`0xffd23f`) expanding from the tower's mid-height (`y = 4.2` world units) plus a brief expanding gold shock ring (`r = 120 px`).

2. **2D Structure HP Bars & FX (`src/entities/moba/StructureView.js`, `src/scenes/TeamModeScene.js`):**
   - In `StructureView.js`: store `this.tier = s.tier || 1; this.kind = s.kind;` in constructor; create `this.plateG = scene.add.graphics().setDepth(this.hpFill.depth + 0.2)`.
   - Update `sync(s, matchMs = 0)`: draw 4 vertical gold/dark dividers at `20/40/60/80%` across the HP bar plus a 1px `#ffd23f` top trim whenever `turretPlatesRemaining(s, matchMs) > 0`; clear `this.plateG` otherwise. Ensure `hpBg`/`hpFill` stay visible whenever `plates > 0`.
   - In `TeamModeScene.js`: pass `matchMs` into `view.sync(s, matchMs)`, handle `fx: 'plateBreak'` (gold shard burst + floating `"PLATE +<gold>g"` text), and call `AudioManager.plateBreak()`.

3. **Audio (`src/core/AudioManager.js`):**
   - Add `plateBreak()` on the SFX bus: layered crisp metallic glass-crack noise transient (bandpass `2400 Hz`, `70 ms`) + bright dual-harmonic coin chime (`1046 Hz` -> `1568 Hz`, `180 ms`, triangle wave, gain `0.18`).
   - Add `'plates_fall'` cue handler in `AudioManager.announcer()` / `Renderer.js` announcer chime map (descending brass/synth cadence signaling laning plate expiry).

---

## 3. Pillar 2 — Golden Bug Sprint Stacks & Release Soul

### 3.1 Shared Constants & Buff Curve (`shared/moba/rules.js`)

Add directly below `EPICS` (`shared/moba/rules.js:196`):

```js
// ── Golden Bug Sprint Stacks & Release Soul ──
export const SPRINT_MAX_STACKS = 4;
export const SPRINT_TIERS = [
  { stack: 1, id: 'build_speed',     name: 'Build Speed',     short: '+4% AS / +4% CDR',        asPct: 0.04, hastePct: 0.04 },
  { stack: 2, id: 'cloud_scale',     name: 'Cloud Scale',     short: '+5% AD / +5% AP',         adPct: 0.05, apPct: 0.05 },
  { stack: 3, id: 'firewall_harden', name: 'Firewall Harden', short: '+6% Armor / +6% MR',      armorPct: 0.06, mrPct: 0.06 },
  { stack: 4, id: 'hotfix_regen',    name: 'Hotfix Regen',    short: '+1.2% Max HP / 5s OOC',   oocHpRegenPer5s: 0.012 },
];
export const RELEASE_SOUL = {
  stacksRequired: 4,
  id: 'releaseSoul',
  name: 'Release Soul',
  cdMs: 4000,
  baseDmg: 65,
  perLevel: 8,
  adRatio: 0.18,
  apRatio: 0.22,
  msPct: 0.15,
  msDurMs: 1500,
  desc: 'Every 4s, damaging an enemy champion deals adaptive burst damage and grants +15% Move Speed for 1.5s.',
};

/**
 * Cumulative stat bonuses for a team's Golden Bug sprint stack count (0..4).
 * Pure helper shared by TeamRoom, OfflineSim, and HUD tooltips.
 */
export function sprintBonusesFor(stacks) {
  const n = Math.max(0, Math.min(SPRINT_MAX_STACKS, Math.floor(stacks || 0)));
  const out = { stacks: n, asPct: 0, hastePct: 0, adPct: 0, apPct: 0, armorPct: 0, mrPct: 0, oocHpRegenPerSec: 0, hasSoul: n >= RELEASE_SOUL.stacksRequired };
  for (let i = 0; i < n; i++) {
    const t = SPRINT_TIERS[i];
    if (t.asPct) out.asPct += t.asPct;
    if (t.hastePct) out.hastePct += t.hastePct;
    if (t.adPct) out.adPct += t.adPct;
    if (t.apPct) out.apPct += t.apPct;
    if (t.armorPct) out.armorPct += t.armorPct;
    if (t.mrPct) out.mrPct += t.mrPct;
    if (t.oocHpRegenPer5s) out.oocHpRegenPerSec += t.oocHpRegenPer5s / 5; // 0.0024 maxHp/s
  }
  return out;
}

/** Safe parser for TeamState.objectivesJson (used by 3D/2D HUD and world/epics.js). */
export function parseObjectivesState(state) {
  const raw = state && state.objectivesJson;
  if (!raw) return { b: 0, r: 0, heraldAt: 0, heraldUp: false, heraldDone: false };
  try {
    const o = JSON.parse(raw);
    return {
      b: Math.max(0, Math.min(SPRINT_MAX_STACKS, o.b | 0)),
      r: Math.max(0, Math.min(SPRINT_MAX_STACKS, o.r | 0)),
      heraldAt: Number(o.heraldAt) || 0,
      heraldUp: Boolean(o.heraldUp),
      heraldDone: Boolean(o.heraldDone),
    };
  } catch {
    return { b: 0, r: 0, heraldAt: 0, heraldUp: false, heraldDone: false };
  }
}
```

Also update `EPICS.golden.reward` in `shared/moba/rules.js:188`:
- Title (clean ASCII, zero raw emoji in new/updated UI copy where appropriate; keep existing `EPICS.golden.title` or normalize to `'THE CEO\'S GOLDEN BUG'`), reward string: `'+200 team gold + 1 Sprint Stack (4 = Release Soul)'`.

### 3.2 Authoritative Simulation Logic (`TeamRoom.js` & `OfflineSim.js`)

1. **Stack Increment on Golden Bug Kill:**
   - Initialize `this._sprintStacks = { blue: 0, red: 0 }` at match start in both `TeamRoom._startPlaying()` and `OfflineSim` constructor/reset.
   - In `TeamRoom._onUnitDeath(u, src, now)` (`TeamRoom.js:4076`) and `OfflineSim._kill(target, src)` (`OfflineSim.js:1741`) when `u.kind === 'golden'` and slayer `team` is `'blue'` or `'red'`:
     - Retain existing `+200` team gold and `300` XP (`XP_SHARE_RADIUS`) reward.
     - Increment `const prev = this._sprintStacks[team]; const next = Math.min(SPRINT_MAX_STACKS, prev + 1); this._sprintStacks[team] = next;`.
     - Call `this._syncObjectives()`.
     - Immediately call `this._recalc(c, now)` (or `this._recalc(c, false)` in OfflineSim) for every champion `c` on `team` so stat bonuses take effect on the same tick.
     - Announce the acquired tier (`SPRINT_TIERS[next - 1]`):
       - For stacks 1-3: `announce` sub line appends `Sprint Stack ${next}/4: ${tier.name} (${tier.short})`.
       - When `prev < 4 && next === 4`: emit a prominent `release_soul` announcement:
         `{ title: `${teamLabel(team)} UNLOCKED RELEASE SOUL`, sub: 'Hotfix Regen + permanent 4s adaptive combat burst & +15% MS', color: '#ffd700', big: true, cue: 'release_soul' }`.

2. **Stat Application (`TeamRoom._recalc` line 2679 & `OfflineSim._recalc` line 354):**
   - Compute `const sb = sprintBonusesFor(this._sprintStacks?.[ch.team] || 0);`.
   - Apply multipliers cleanly on top of base + item + augment totals:
     - **Stack 1 (`Build Speed`):** `ch.as = +(ch.as * (1 + sb.asPct)).toFixed(3);` and `ch.haste = Math.min(MAX_HASTE_PCT, (ch.haste || 0) + sb.hastePct);`.
     - **Stack 2 (`Cloud Scale`):** `ch.ad = Math.round(ch.ad * (1 + sb.adPct));` and `ch.ap = Math.round(ch.ap * (1 + sb.apPct));`.
     - **Stack 3 (`Firewall Harden`):** `ch.armor = Math.round(ch.armor * (1 + sb.armorPct));` and `ch.mr = Math.round((ch.mr ?? ch.armor) * (1 + sb.mrPct));` (note: in `TeamRoom` and `OfflineSim`, if a champion record uses a unified `armor` field for both physical and magic resistance when `mr` is absent, apply `sb.armorPct` to `armor` and `sb.mrPct` to `mr` if present; verify `ch.mr` usage: both `TeamRoom` and `OfflineSim` have `ch.mr` or fall back to `ch.armor` — apply `sb.armorPct` to `ch.armor` and `sb.mrPct` to `ch.mr` when defined, never double-multiplying `ch.armor`).
     - **Release Soul temporary MS buff:** If `(ch._soulMsUntil || 0) > now`, multiply `ch.ms = Math.round(ch.ms * (1 + RELEASE_SOUL.msPct))` (and trigger `_recalc` when `_soulMsUntil` expires, or apply dynamically inside movement speed resolution in `_tickChamp` / `_champTick` to avoid extra `_recalc` churn). Applying `1 + RELEASE_SOUL.msPct` inside `_recalc` AND clearing via a `this._recalc(ch, now)` check when `ch._soulMsUntil > 0 && now >= ch._soulMsUntil` ensures `TeamChamp.ms` on the HUD stays exact!

3. **Stack 4 Out-of-Combat Regen (`TeamRoom._tickChamp` line 2425 & `OfflineSim._champTick` line 1253):**
   - **Parity Requirement (verified on disk):** `TeamRoom` already tracks `ch.lastDamagedAt`; `OfflineSim` currently does NOT set `target._lastDamagedAt` on damage!
   - Add `target._lastDamagedAt = this.t;` inside `OfflineSim._damage()` (`OfflineSim.js:1514`) whenever `target` is a champion taking `dmg > 0`.
   - In both `_tickChamp` and `_champTick`, when `!ch.dead && ch.hp < ch.maxHp`:
     ```js
     const sb = sprintBonusesFor(this._sprintStacks?.[ch.team] || 0);
     if (sb.oocHpRegenPerSec > 0 && (now - (ch.lastDamagedAt || ch._lastDamagedAt || 0)) >= OUT_OF_COMBAT_MS) {
       ch.hp = Math.min(ch.maxHp, ch.hp + ch.maxHp * sb.oocHpRegenPerSec * dt);
     }
     ```
     (`0.0024 * maxHp * dt` = `+1.2% max HP per 5 seconds` strictly out of combat.)

4. **Release Soul 4s Combat Proc (Non-Reentrant):**
   - Trigger site: `TeamRoom._dealDamage()` (after applying damage `dmg > 0` to an enemy champion) and `OfflineSim._damage()` (same site).
   - Exact trigger conditions:
     1. `src` is an alive champion (`src.utype === 'champ'` in `TeamRoom`; `src.isChamp` / champion record in `OfflineSim`) and `!byPet`.
     2. Target `t` is an enemy champion (`t.team !== src.team`, alive before or after the hit; skip if target already died from the triggering hit).
     3. Triggering hit is an attack or champion ability (`kind === 'atk' || kind === 'skill'`, explicitly EXCLUDING `kind === 'soul'`, `'dot'`, `'burn'`, `'item'` to prevent infinite loops or DoT micro-procs).
     4. `(this._sprintStacks[src.team] || 0) >= RELEASE_SOUL.stacksRequired`.
     5. `now >= (src._soulCdUntil || 0)`.
   - Execution (set cooldown BEFORE nested damage call to guarantee zero re-entrancy):
     ```js
     src._soulCdUntil = now + RELEASE_SOUL.cdMs;
     src._soulMsUntil = now + RELEASE_SOUL.msDurMs;
     this._recalc(src, now);
     const isMagic = (src.ap || 0) > (src.ad || 0);
     const soulDmg = Math.round(
       RELEASE_SOUL.baseDmg
       + RELEASE_SOUL.perLevel * Math.max(0, (src.level || 1) - 1)
       + (isMagic ? RELEASE_SOUL.apRatio * (src.ap || 0) : RELEASE_SOUL.adRatio * (src.ad || 0))
     );
     this._fx({
       k: 'soulProc',
       sid: src.id,
       id: t.id,
       x: Math.round(t.x),
       y: Math.round(t.y),
       color: 0xffd700,
       dmgType: isMagic ? 'magic' : 'physical',
     });
     if (t.hp > 0 && !t.dead) {
       this._dealDamage(src, t, soulDmg, {
         kind: 'soul',
         dmgType: isMagic ? 'magic' : 'physical',
         slot: 'soul',
         label: 'Release Soul',
       });
     }
     ```
     (In `OfflineSim._damage`, call `this._damage(target, soulDmg, src, false, false, isMagic ? 'magic' : 'physical', { kind: 'soul', slot: 'soul', label: 'Release Soul' })`.)

5. **Buff Tag Sync (`_buildBuffs`):**
   - In both `TeamRoom` (`_syncChamp` / `_buildBuffs`) and `OfflineSim` (`_champTick` buff string builder): if `(this._sprintStacks[ch.team] || 0) >= RELEASE_SOUL.stacksRequired`, include `'releaseSoul'` in `ch.buffs`.

### 3.3 3D & 2D Visuals and HUD

1. **3D Release Soul Champion Aura & Proc VFX (`src/three/fx/objects.js`, `src/three/fx/statusfx.js`):**
   - In `src/three/fx/objects.js`: add a pooled `releaseSoul` ground aura ring (identical pooling pattern to existing `'deadline'` ring): rotating antique-gold segmented ring (`0xffd700`, outer radius `1.35`, additive glow with subtle 2 Hz pulse) whenever `hasBuff(c.buffs, 'releaseSoul')` is true and `!c.dead`.
   - In `src/three/fx/statusfx.js`: handle `m.k === 'soulProc'` by spawning a bright gold vertical deployment beam + radial 6-spark burst (`0xffd700` for physical, `0xffe066` with cyan core for magic) at `(m.x, m.y)`.

2. **2D Release Soul Aura & Proc FX (`src/entities/moba/ChampionView.js`, `src/scenes/TeamModeScene.js`):**
   - In `ChampionView.js`: when `hasBuff(c.buffs, 'releaseSoul')`, render a rotating dashed golden aura ring (`0xffd700`, radius `38`) beneath the champion sprite (distinct from `deadline`'s crimson ring).
   - In `TeamModeScene.js`: handle `fx: 'soulProc'` with a quick golden flash ring + spark burst at `(m.x, m.y)`.

3. **3D Top Bar HUD & Spectator HUD (`src/three/hud/hud.js`, `src/three/hud/spectator.js`, `src/three/hud/hud-lol.css`, `src/three/hud/shop.js`):**
   - Strictly ZERO raw Unicode emojis in markup. Use crisp CSS diamond pips (`8px x 8px`, `transform: rotate(45deg)`) and an uppercase `SOUL` pill badge.
   - Layout in top center score strip (`hud.js` & `spectator.js`):
     - Flanking the Blue and Red kill counters, render 4 compact Sprint Stack pips per team (`<div class="tb-sprints tb-sprints-b">` and `tb-sprints-r`), each with a `title` tooltip listing the 4 tiers (`Build Speed`, `Cloud Scale`, `Firewall Harden`, `Hotfix Regen`).
     - Filled pips glow gold (`#ffd700`) with subtle drop-shadow; unfilled pips are muted slate (`rgba(255,255,255,0.16)`).
     - When `stacks >= 4`, show the glowing gold `<span class="tb-soul-badge">SOUL</span>` chip beside the team's pips.
   - In `src/three/hud/hud.js` (own buff strip / status tray): when player's team has `>= 1` Sprint Stack, show a compact gold status tile showing current stack count (`S1..S4` or `SOUL`) with hover tooltip enumerating active cumulative bonuses.

4. **2D Phaser HUD (`src/entities/moba/MobaHud.js`):**
   - Render 4 small diamond pips (`Graphics` / rectangles rotated 45 deg) below or beside the Blue and Red kill counts in the top HUD bar, filling gold as `parseObjectivesState(state).b / r` increases, and displaying a compact `"SOUL"` gold badge label at 4 stacks.

---

## 4. Pillar 3 — CI Runner Push Objective (`herald` -> `siege_bot`)

### 4.1 Pit Sharing & Schedule (`shared/moba/rules.js`, `shared/moba/map.js`)

**Critical Architectural Constraint Verified on Disk:**
`src/entities/moba/MobaMap.js`, `src/three/hud/minimap.js`, `src/three/world/ground.js`, `src/three/world/walls.js`, and `src/three/world/props.js` iterate `Object.entries(EPIC_SPOTS)` to bake pit alcoves, ground decals, and minimap pit markers. Adding a 3rd key to `EPIC_SPOTS` would create an overlapping duplicate pit decal.

**Design Decision:**
- **Keep `EPIC_SPOTS` unchanged** in `shared/moba/map.js`:
  - `EPIC_SPOTS.deadline = { x: 1995, y: 1645 }` (Upper River Pit Cove — hosts **CI Runner** from `6:00` to `13:00`, then **THE DEADLINE** from `13:00` onward).
  - `EPIC_SPOTS.golden = { x: 4005, y: 4355 }` (Lower River Pit Cove — hosts **Golden Bug** from `3:00`, respawning every `3:00`).
- Update `EPICS` and add `CI_BOT` in `shared/moba/rules.js`:

```js
export const EPICS = {
  golden: {
    sprite: 'bug-ladybug', tint: 0xffd700, hp: 2600, dmg: 40, atkMs: 1300, size: 80,
    firstSpawnMs: 180000, respawnMs: 180000, teamGold: 200, xp: 300,
    pit: 'golden',
    title: "THE CEO'S GOLDEN BUG",
    reward: '+200 team gold + 1 Sprint Stack (4 = Release Soul)',
  },
  herald: {
    sprite: 'bot-ci-runner', tint: 0xff9800, hp: 3600, dmg: 78, atkMs: 1550, size: 112,
    firstSpawnMs: 360000,    // 6:00 match time
    despawnMs: 780000,       // 13:00 hard handover window to THE DEADLINE
    combatGraceMs: 15000,    // max 15s grace (13:15 hard cutoff) if actively engaged at 13:00
    respawnMs: 0,            // single-spawn objective per match
    teamGold: 150, xp: 350,
    pit: 'deadline',         // shares upper river pit { x: 1995, y: 1645 }
    title: 'CI RUNNER',
    reward: '+150 team gold + deploys CI Runner Siege Bot in nearest lane',
  },
  deadline: {
    sprite: 'boss-deadline', hp: 4500, dmg: 110, atkMs: 1700, size: 150,
    firstSpawnMs: 780000,    // 13:00 match time (replaces CI Runner in upper pit)
    respawnMs: 240000, teamGold: 100, xp: 400,
    pit: 'deadline',
    buff: { id: 'deadline', ms: 90000, structDmgPct: 0.2, minionBuffPct: 0.4 },
    title: 'THE DEADLINE',
    reward: '+20% structure dmg + empowered waves for 90s',
  },
};

export const CI_BOT = {
  sprite: 'bot-ci-runner',
  name: 'CI Runner Siege Bot',
  hp: 2600,                   // scaled by campScaleAt(matchMs, true).hpMul at deploy time
  armor: 25,
  dmg: 95,                    // standard melee hit damage vs minions / champs / structures
  atkMs: 1600,
  range: 100,
  speed: 195,
  radius: 42,
  size: 108,
  gold: 100,                  // kill bounty for enemy champion who destroys the Siege Bot
  xp: 150,
  chargeRange: 420,           // triggers ramming charge when vulnerable enemy tower is < 420 px
  chargeWindupMs: 700,        // telegraph lock before dashing
  chargeDashSpeed: 780,       // px/s dash into tower
  chargeCdMs: 4500,           // cooldown between charges
  slamBaseDmg: 450,           // true damage base on tower slam
  slamTowerMaxHpPct: 0.18,    // + 18% of target tower's maxHp (true damage, ignores backdoor guard)
  slamSelfHpCostPct: 0.40,    // Siege Bot loses 40% of its own maxHp per slam (caps at 2 slams)
  slamSplashRadius: 220,      // enemy champions inside 220 px of tower impact take splash + knockback
  slamSplashDmg: 120,
  slamKnockbackPx: 220,
};
```

**Critical Tower-Damage Balance Fix (`shared/moba/rules.js`):**
Currently `TOWER.dmgMinionPctMaxHp = 0.28` (`rules.js:152`) deals 28% max HP true damage per 1.0s shot to every non-champion unit (`TeamRoom.js:3111`, `OfflineSim.js:1214`), which would kill a Siege Bot in 3.5 seconds before it can even finish a lane push.
- Add `dmgSiegeBotPctMaxHp: 0.10` to `TOWER` and `CORE` (`rules.js:150-159`).
- In `TeamRoom._tickTower()` (`TeamRoom.js:3111`) and `OfflineSim._towerTick()` (`OfflineSim.js:1214`):
  ```js
  const pct = t.kind === 'siege_bot'
    ? (def.dmgSiegeBotPctMaxHp || 0.10)
    : def.dmgMinionPctMaxHp;
  const dmg = Math.round(t.maxHp * pct);
  ```
- Result: An outer tower requires 10 shots (10s) to solo-kill a full-HP Siege Bot, guaranteeing it reliably lands 1 slam (or 2 slams if defended by minions/champions).

### 4.2 Upper Pit Handover Lifecycle (`6:00` -> `13:00`)

Both `TeamRoom` and `OfflineSim` run the exact same state machine:
1. **Match Start (`0:00`):**
   - `this._heraldAt = now + EPICS.herald.firstSpawnMs` (`360000`).
   - `this._heraldUp = false; this._heraldDone = false;`.
   - `state.epicDeadlineAt = now + EPICS.deadline.firstSpawnMs` (`780000`).
   - `this._syncObjectives()`.
2. **CI Runner Spawn (`6:00`):**
   - When `!this._heraldDone && !this._heraldUp && this._heraldAt > 0 && now >= this._heraldAt`:
     - Call `this._spawnEpic('herald', now)` (using `EPIC_SPOTS[EPICS.herald.pit]` = `EPIC_SPOTS.deadline` `{ 1995, 1645 }`).
     - Set `this._heraldUp = true; this._heraldAt = 0; this._syncObjectives();`.
     - Emit `announce` (`title: 'CI RUNNER HAS SPAWNED'`, `sub: 'Upper river pit · deploys a tower-ramming Siege Bot'`, `color: '#ff9800'`, `cue: 'herald'`), `fx: { k: 'heraldSpawn', id: u.id, x: 1995, y: 1645, team: 'neutral', lane: '' }`, and call `this.bots.onEpicSpawn('herald')`.
3. **13:00 Handover to THE DEADLINE:**
   - Guard `_spawnEpic('deadline', now)`: do NOT spawn `THE DEADLINE` while neutral `herald` is still alive in the pit.
   - When `this._heraldUp && !this._heraldDone && this.matchMs(now) >= EPICS.herald.despawnMs`:
     - Locate neutral `u = this._epicUnit('herald')`.
     - Check whether `u` is actively in combat (`u.target !== '' && !u.resetting`).
     - If out of combat OR `this.matchMs(now) >= EPICS.herald.despawnMs + EPICS.herald.combatGraceMs` (`13:15` hard cutoff):
       - Despawn `u` cleanly without awarding gold/XP/bot (`u.alive = false`, remove from `units` / `state.units`, clear `camp.unitIds`).
       - Set `this._heraldUp = false; this._heraldDone = true; this._heraldAt = 0; this._syncObjectives();`.
       - Emit feed line `'CI Runner recalled for scheduled maintenance — THE DEADLINE is arriving'`.
       - Immediately allow `THE DEADLINE` spawn check (`now >= state.epicDeadlineAt`) to spawn `deadline` on the same tick.
4. **CI Runner Slain (`6:00-13:15`):**
   - Award `+150` team gold to every member of slayer's `team`, `350` XP split in `XP_SHARE_RADIUS`.
   - Set `this._heraldUp = false; this._heraldDone = true; this._heraldAt = 0; this._syncObjectives();`.
   - Note: `state.epicDeadlineAt` remains `startedAt + 780000` (`13:00`) — killing CI Runner early does not advance `THE DEADLINE` ahead of `13:00`.
   - Immediately call `this._deploySiegeBot(team, killerChamp, now)`.

### 4.3 CI Runner Siege Bot Deployment & Ramming Behavior

1. **Nearest-Lane Selection (`_deploySiegeBot(team, killer, now)`):**
   - Identify candidate lanes `['top', 'mid', 'bot']` that still have at least one standing enemy tower (`s.team !== team && s.kind === 'tower' && s.alive`).
   - If all enemy lane towers are destroyed, fall back to all 3 lanes `['top', 'mid', 'bot']` targeting the enemy Production Core.
   - Pick the candidate lane whose nearest waypoint (or nearest standing enemy tower) has minimum Euclidean distance to `(killer ? killer : EPIC_SPOTS.deadline)`. Tie-break: `'top'` -> `'mid'` -> `'bot'`.
   - **Spawn Position:**
     - Project the killer's position (or upper pit `{ 1995, 1645 }`) onto the chosen lane's `LanePath` (`lanePath(team, lane)`).
     - Clamp lane progress `p` to `[ownTier3P + 150, frontEnemyTowerP - TOWER.range - 160]` so the Siege Bot always spawns safely outside enemy tower fire and walks cleanly into lane (never inside an enemy turret or behind own fountain).
     - Resolve final coordinates via `freeSpot(x, y, CI_BOT.radius)` (`shared/moba/nav.js` `nearestFree`).
   - **Unit Record:**
     - `utype: 'minion'` (in `TeamRoom`), `kind: 'siege_bot'`, `team`, `lane`, `owner: killer?.id || ''`, `campId: ''`.
     - **Wave Cap Exclusion:** In `TeamRoom._minionCount()` (and any minion-cap helper), explicitly exclude `u.kind === 'siege_bot'` so an active Siege Bot never blocks normal minion waves, and vice versa.
     - Scaled HP: `Math.round(CI_BOT.hp * campScaleAt(this.matchMs(now), true).hpMul)`.
     - Fields: `chargeState: 'idle'` (`'idle' | 'windup' | 'dash'`), `chargeTargetId: ''`, `chargeAt: 0`, `chargeCdUntil: 0`.
     - Announce: `{ title: `${teamLabel(team)} DEPLOYED CI RUNNER`, sub: `Pushing ${lane.toUpperCase()} lane — charging enemy towers`, color: TEAM_INFO[team].css, cue: 'herald' }`.
     - Emit `fx: { k: 'heraldSpawn', id: u.id, x: Math.round(u.x), y: Math.round(u.y), team, lane }`.

2. **Siege Bot Tick State Machine (`_tickSiegeBot(u, dt, now)` in `TeamRoom` & `OfflineSim`):**
   - **Hard CC interruption:** If `now < u.stunnedUntil` (or suppressed):
     - If `u.chargeState === 'windup'`, cancel windup (`u.chargeState = 'idle'`, `u.chargeCdUntil = now + 2000`).
     - Skip movement/attacks while stunned.
   - **State `'windup'`:**
     - Hold position facing target tower `tw`.
     - If `!tw || !tw.alive || tw.invulnerable`: reset `u.chargeState = 'idle'`.
     - When `now >= u.chargeAt`: transition to `u.chargeState = 'dash'`.
   - **State `'dash'`:**
     - Move straight toward `tw` at `CI_BOT.chargeDashSpeed` (`780 px/s`), ignoring unit collision (clamped to map).
     - On arrival (`dist(u, tw) <= STRUCTURE_RADIUS.tower + u.radius + 18`):
       - **Tower Slam Impact:**
         - Compute `const slamDmg = Math.round(CI_BOT.slamBaseDmg + tw.maxHp * CI_BOT.slamTowerMaxHpPct);` (against a 2100 HP Tier-1 tower: `450 + 378 = 828` true damage — cleanly breaks ~2 Firewall Plates!).
         - Deal `slamDmg` as `trueDmg: true, kind: 'siege_slam', bypassBackdoor: true` (pass `bypassBackdoor: true` in damage opts so an unaccompanied Siege Bot still delivers full ramming impact; normal auto-attacks obey standard backdoor rules).
         - **AoE Knockback on Enemy Champions:** For every alive enemy champion `c` within `CI_BOT.slamSplashRadius` (`220 px`) of `tw`: deal `CI_BOT.slamSplashDmg` (`120`) physical damage and apply knockback `CI_BOT.slamKnockbackPx` (`220 px`) radially away from `tw` using existing knockback helper (`_knockback` / `KNOCKBACK_MS`).
         - Emit `fx: { k: 'heraldSlam', id: u.id, x: Math.round(u.x), y: Math.round(u.y), tx: Math.round(tw.x), ty: Math.round(tw.y), team: u.team, r: CI_BOT.slamSplashRadius, dmg: slamDmg }`.
         - **Self-HP Recoil (40% max HP):**
           `u.hp = Math.max(0, u.hp - Math.round(u.maxHp * CI_BOT.slamSelfHpCostPct));`
           If `u.hp <= 0`: call `_onUnitDeath(u, null, now)` / `_kill(u, null)` (no enemy bounty awarded on self-destruction recoil; enemy champions only get `CI_BOT.gold` if they deal the killing blow).
         - Otherwise reset `u.chargeState = 'idle'; u.chargeTargetId = ''; u.chargeCdUntil = now + CI_BOT.chargeCdMs;`.
   - **State `'idle'`:**
     - Scan for nearest alive, vulnerable enemy **tower** (`s.team !== u.team && s.alive && !s.invulnerable && s.kind === 'tower'`) within `CI_BOT.chargeRange` (`420 px`). (Does NOT ram the Production Core; attacks Core with normal `CI_BOT.dmg` melee hits so the Core cannot be insta-cheesed.)
     - If found and `now >= u.chargeCdUntil` and `now >= u.rootedUntil`:
       - Enter `u.chargeState = 'windup'; u.chargeTargetId = tw.id; u.chargeAt = now + CI_BOT.chargeWindupMs;`.
       - Emit `fx: { k: 'heraldCharge', id: u.id, x: Math.round(u.x), y: Math.round(u.y), tx: Math.round(tw.x), ty: Math.round(tw.y), team: u.team, durMs: CI_BOT.chargeWindupMs }`.
       - Return.
     - Otherwise, march along `lanePath(u.team, u.lane)` using standard minion targeting priority (vulnerable enemy structure in melee reach -> enemy minions -> enemy champions), attacking at `CI_BOT.dmg` / `CI_BOT.atkMs`.
   - **Minimap / Tower / Champion Targeting Parity:**
     - Enemy champions and towers treat `siege_bot` as a valid hostile unit (auto-attackable, skill-targetable, tower-prioritized ahead of ranged/melee minions alongside `siege` Printer Tanks).
     - Allied `siege_bot` grants team vision (`sightRadius: 650`) and counts as an allied minion for `BACKDOOR_RADIUS` checks.

### 4.4 3D & 2D Visuals, Minimap, Vision & Audio

1. **Sculpted 3D Cyber-Bulldozer / Rack-Ram Mesh (`src/three/units/bugs.js`, `src/three/units/instanced.js`, `src/three/units/index.js`):**
   - In `src/three/units/bugs.js`, add `buildCIRunnerGeometry()` matching the existing procedural vertex-colored merged-geometry architecture (zero external asset downloads):
     - **Chassis:** Armored dark-slate 2U server-rack hull (`#1e293b` / `#334155`) with ventilated side louvers and twin rear exhaust stacks.
     - **Tread Pods:** Dual heavy tracked side pods (`#0f172a`) with steel drive rollers.
     - **Plow Ram:** Wide angled bulldozer blade across the front painted in high-contrast hazard amber (`#ff9800`) and steel edge (`#cbd5e1`) with dual hydraulic pistons.
     - **Status Visor & Core:** Glowing front visor strip and dorsal CI pipeline beacon (team-tinted via instance color: amber `#ff9800` when neutral `herald`, cyan `#39c2ff` for Blue `siege_bot`, crimson `#ff5e5e` for Red `siege_bot`).
   - Register a dedicated `ciRunner` instanced batch in `src/three/units/instanced.js` (capacity `4`, scale `1.0` for `herald` and `0.95` for `siege_bot`), routed in `src/three/units/index.js` for `u.kind === 'herald' || u.kind === 'siege_bot'`.
   - **3D Charge & Slam VFX (`src/three/fx/statusfx.js`):**
     - `heraldCharge`: translucent amber/team directional corridor rectangle from `(x, y)` to `(tx, ty)` pulsing over `700 ms`.
     - `heraldSlam`: expanding shockwave torus (`r = 220 px`) + 14 metallic spark particles + short camera impulse shake (`0.22s`) when within viewport.
   - **3D Upper Pit Shrine & Timer (`src/three/world/epics.js`):**
     - Read `const obj = parseObjectivesState(state);`.
     - While `!obj.heraldDone && matchMs < EPICS.herald.despawnMs`, display the upper pit cooldown ring/label for **CI Runner** (`obj.heraldAt`, amber `#ff9800`); once `obj.heraldDone || matchMs >= EPICS.herald.despawnMs`, seamlessly show **THE DEADLINE** (`state.epicDeadlineAt`, crimson `#ff5252`).
   - **3D Vision & Pings (`src/three/world/vision.js`, `src/three/core/Input.js`):**
     - Include allied `u.kind === 'siege_bot'` in `vision.js` vision emitters (radius `650`).
     - In `Input.js` tactical ping targeting, recognize `u.kind === 'herald'` (`"CI Runner"`) and `u.kind === 'siege_bot'` (`"CI Runner Siege Bot"`).

2. **2D Rendering (`src/entities/moba/looks.js`, `src/entities/moba/UnitView.js`, `src/scenes/TeamModeScene.js`):**
   - In `looks.js` (`ensureMobaLooks`), generate procedural canvas texture `'bot-ci-runner'` (`128x128`): top-down armored server-rack bulldozer with dual side treads, hazard-striped amber ram plow, and glowing LED status bar.
   - In `UnitView.js`: map `u.kind === 'herald'` and `u.kind === 'siege_bot'` to texture `'bot-ci-runner'` (size `112` / `108`, team-tinted rim halo, boss-style thicker HP bar).
   - In `TeamModeScene.js`: handle `heraldCharge` (warning line), `heraldSlam` (expanding shockwave circle + screen shake), and `heraldSpawn` (deploy beacon).

3. **Minimap (`src/three/hud/minimap.js` & `src/entities/moba/MobaHud.js`):**
   - Upper pit (`EPIC_SPOTS.deadline`): draw an amber hexagonal/chevron **CI** icon while `obj.heraldUp` (or amber countdown ring while `!obj.heraldDone && obj.heraldAt > 0`), switching to the crimson **THE DEADLINE** icon/countdown after `obj.heraldDone` or `13:00`.
   - Active `siege_bot` unit on map: draw an oversized high-visibility team-colored chevron (`r = 6.5 px` with white stroke) so both teams immediately spot which lane the Siege Bot is pushing.

4. **Audio (`src/core/AudioManager.js`, `src/three/core/Renderer.js`):**
   - Add `heraldSlam()` SFX (low sub-bass thump `95 Hz -> 36 Hz` + metallic crunch noise burst) and `'herald'` + `'release_soul'` announcer cues.

---

## 5. Pillar 4 — Bot AI Upgrade (`MobaBots.js`, `OfflineSim.js`, `botLevels.js`, `map.js`)

### 5.1 Shared Bot Capability Matrix (`shared/moba/botLevels.js`)

Extend every profile in `BOT_LEVEL_META` (`shared/moba/botLevels.js:14-150`) with explicit capability flags so difficulty scaling remains deterministic and shared between online and offline modes:

| Bot Tier | `useJungle` | `useWards` | `wardIntervalMs` | `dodgeSkillshots` | `dodgeProb` | `dodgeHoldMs` | `dodgeCdMs` |
|---|---|---|---|---|---|---|---|
| `beginner` | `false` | `false` | `0` | `false` | `0` | `0` | `0` |
| `basic` | `false` | `false` | `0` | `false` | `0` | `0` | `0` |
| `standard` | `true` | `true` | `15000` | `false` | `0` | `0` | `0` |
| `advanced` | `true` | `true` | `8000` | `true` | `0.62` | `240` | `1400` |
| `expert` | `true` | `true` | `4000` | `true` | `0.90` | `300` | `900` |

### 5.2 Sub-Feature A: Role-Based Jungling

1. **Guaranteed Jungler Assignment (`MobaBots.ensureTeamJunglers()` & `OfflineSim._ensureTeamJunglers()`):**
   - Invoked at match start right after all bot brains are registered (`TeamRoom._startPlaying()` after line 1215; `OfflineSim` constructor after champion creation).
   - Gate: runs only when `this.k.useJungle === true` (`standard`, `advanced`, `expert`).
   - Per team (`'blue'`, `'red'`):
     - Count bots on the team (`teamBots`) and check whether any champion (human or bot) already holds `role === 'jungle'`.
     - If NO champion has `role === 'jungle'` OR (`teamBots.length >= 4` and no bot has `role === 'jungle'`):
       - Select the best bot candidate (preferring a bot whose champion kit/role favors jungle/bruiser/assassin, or the bot assigned to a duplicated lane, avoiding stripping the sole solo `mid` laner when `< 4` bots exist).
       - Set `ch.role = 'jungle'; brain.role = 'jungle'; brain.lane = 'mid'; brain.campCircuitIdx = 0;`.

2. **Deterministic 6-Camp Jungle Circuit:**
   - Ordered circuit on the jungler's own side (verified camp IDs in `shared/moba/map.js:78-89`):
     `const JUNGLE_CIRCUIT = ['tj_small', 'tj_big', 'tj_medium', 'bj_medium', 'bj_big', 'bj_small'];`
     Prefixed with `${ch.team}_` (`blue_tj_small` .. `blue_bj_small`, `red_tj_small` .. `red_bj_small`).
   - Selection logic (`_nextJungleCamp(b, ch, now)`):
     - Starting from `b.campCircuitIdx`, pick the first camp in `JUNGLE_CIRCUIT` that currently has at least one alive monster (`camp.unitIds.size > 0`).
     - If a camp in the current quadrant is closer than `900 px` and alive, clear it before crossing mid to minimize wasted travel.
     - Advance `b.campCircuitIdx = (idx + 1) % JUNGLE_CIRCUIT.length` on camp completion.
     - Fallback when all 6 own camps are on respawn timer: look for a lane gank opportunity, help shove/siege a nearby tanked tower, or place a river ward.

3. **Lane Gank Scoring (Low-HP & Pushed Lanes):**
   - Between camps (or whenever `now >= b.nextGankAt` and `hpPct(ch) >= 0.58`), score every visible enemy champion `e` in `top`, `mid`, or `bot`:
     - `lowHpScore = (1 - hpPct(e)) * 1.4` (strong bonus below 55% HP).
     - `pushedScore`: compute enemy progress along their lane toward the jungler's base; if `e` is pushed past lane midpoint (`> 0.52` progress toward jungler's side), add `+0.95`.
     - `allyHelpScore`: `+0.5` if an alive allied laner is within `950 px` of `e` with `hpPct > 0.35`.
     - `distPenalty = dist(ch, e) / 2800`.
     - Reject if `e` is standing inside enemy tower range (`<= TOWER.range + 60`) unless `hpPct(e) <= DIVE_FOE_HP && ch.level >= DIVE_MIN_LEVEL`.
   - Commit to top-scoring target (`score >= 0.65`) for `gankUntil = now + 9000`, approaching from the river/jungle flank rather than straight down the lane.

4. **15-Second Pre-Spawn Objective Staging & Contesting (`golden`, `herald`, `deadline`):**
   - Constants in `MobaBots.js`:
     - `EPIC_STAGE_BEFORE_MS = 15000` (jungler rotates to the pit `<= 15s` before spawn).
     - `HERALD_MIN_AVG_LEVEL = 5`, `HERALD_MIN_ALLIES = 2`.
   - **Pre-Spawn Staging (Jungler):**
     - Check upcoming spawn timers (`epicGoldenAt`, `heraldAt` while `!heraldDone`, `epicDeadlineAt`).
     - If any epic spawns within `(0, 15000]` ms and `hpPct(ch) >= 0.55` and `!plan.defend`:
       - Abort current camp clear (unless current monster is `< 25%` HP), walk to the pit entrance (`EPIC_SPOTS[pit]`), drop a CCTV ward in the pit/approach bush if available, and hold position to start on spawn.
   - **Team Plan Update (`MobaBots._plan`, line 216):**
     - Expand epic evaluation loop from `['deadline', 'golden']` to `['deadline', 'herald', 'golden']`:
       - `deadline`: `minLv = DEADLINE_MIN_AVG_LEVEL (6)`, `minAllies = EPIC_MIN_ALLIES (3)`
       - `herald`: `minLv = HERALD_MIN_AVG_LEVEL (5)`, `minAllies = HERALD_MIN_ALLIES (2)`
       - `golden`: `minLv = GOLDEN_MIN_AVG_LEVEL (3)`, `minAllies = EPIC_MIN_ALLIES (3)` (or `2` if jungler is already at the pit and `enemiesAlive <= alive.length`).
     - **Contest Trigger:** If an enemy champion is visible inside `650 px` of an alive epic (`golden`, `herald`, or `deadline`) and team has `>= 2` alive nearby champions (or jungler has Smite ready within `SMITE_STEAL_RANGE`), immediately assign `plan.epic = id` to contest.
   - **OfflineSim Parity (`OfflineSim._botThink`, lines 1389-1495):**
     - Replace the current simplistic `role === 'jungle'` timer wander (`OfflineSim.js:1461-1463`) with the exact same 6-camp circuit (`_nextJungleCamp`), low-HP/pushed lane gank check, 15s pre-spawn epic staging, and `['deadline', 'herald', 'golden']` team objective rallying.

### 5.3 Sub-Feature B: Proactive CCTV Warding

1. **Verified Ward Locations (`shared/moba/map.js`):**
   Export `WARD_SPOTS` directly from `shared/moba/map.js` (every coordinate verified on disk as `isBlocked(x, y, 16) === false` and resolving to its exact `bushAt(x, y)` id):

   ```js
   // Verified tactical CCTV ward spots grounded in BUSHES and EPIC_SPOTS.
   export const WARD_SPOTS = [
     // Mid-river pixel bushes (high priority for both teams)
     { id: 'river_top_b', x: 2524, y: 2620, bush: 'b5',  tag: 'river', side: 'both' },
     { id: 'river_top_r', x: 2423, y: 2483, bush: 'b25', tag: 'river', side: 'both' },
     { id: 'river_bot_b', x: 3577, y: 3517, bush: 'b8',  tag: 'river', side: 'both' },
     { id: 'river_bot_r', x: 3476, y: 3380, bush: 'b22', tag: 'river', side: 'both' },
     // Epic pits & pit approach bushes
     { id: 'pit_upper',   x: 1995, y: 1645, bush: '',    tag: 'epic_upper', side: 'both' },
     { id: 'pit_lower',   x: 4005, y: 4355, bush: '',    tag: 'epic_lower', side: 'both' },
     { id: 'approach_up_b', x: 1842, y: 2525, bush: 'b4',  tag: 'epic_upper', side: 'blue' },
     { id: 'approach_up_r', x: 2435, y: 1683, bush: 'b27', tag: 'epic_upper', side: 'red'  },
     { id: 'approach_lo_b', x: 3565, y: 4317, bush: 'b10', tag: 'epic_lower', side: 'blue' },
     { id: 'approach_lo_r', x: 4158, y: 3475, bush: 'b21', tag: 'epic_lower', side: 'red'  },
     // Defensive jungle choke points
     { id: 'jg_blue_top', x: 1813, y: 3201, bush: 'b7',  tag: 'jungle', side: 'blue' },
     { id: 'jg_blue_mid', x: 2718, y: 4265, bush: 'b9',  tag: 'jungle', side: 'blue' },
     { id: 'jg_blue_tri', x: 4406, y: 4999, bush: 'b14', tag: 'jungle', side: 'blue' },
     { id: 'jg_red_bot',  x: 4188, y: 2799, bush: 'b24', tag: 'jungle', side: 'red'  },
     { id: 'jg_red_mid',  x: 3283, y: 1736, bush: 'b26', tag: 'jungle', side: 'red'  },
     { id: 'jg_red_tri',  x: 1594, y: 1002, bush: 'b31', tag: 'jungle', side: 'red'  },
   ];
   ```

2. **Placement Decision Logic (`_maybePlaceWard(b, ch, now)` in `MobaBots.js` & `OfflineSim.js`):**
   - Gate: `this.k.useWards === true` (`standard`, `advanced`, `expert`), `!ch.dead`, `now >= (ch.wardCdUntil || 0)`, `now >= (b.nextWardCheckAt || 0)`.
   - Throttle check: `b.nextWardCheckAt = now + 1500` (zero per-tick overhead).
   - Skip if recalling, stunned, or actively fleeing below `retreatHp`.
   - Candidate filtering:
     - Keep spots where `spot.side === 'both' || spot.side === ch.team`.
     - Distance check: `dist(ch, spot) <= WARD.castRange` (`550 px`) — bots opportunistically place wards as they rotate past river, pits, or jungle chokes (plus junglers/supports willingly detour up to `380 px` to ward an epic pit within `30s` of spawn).
     - Redundancy check: reject any spot that already has an active allied ward within `650 px`.
   - Priority weights:
     - `+3.0` if `tag === 'epic_upper'` and CI Runner / THE DEADLINE is alive or spawning within `45s`.
     - `+3.0` if `tag === 'epic_lower'` and Golden Bug is alive or spawning within `45s`.
     - `+2.0` if `tag === 'river'` (`b5`, `b8`, `b22`, `b25`).
     - `+1.2` if `tag === 'jungle'` (defensive choke on own side).
   - Action:
     - In `MobaBots.js`: call `this.room._doWard(b.sid, { x: spot.x, y: spot.y })` (uses exact same cooldown `WARD.cdMs = 90000`, `WARD.maxActivePerPlayer = 2`, and `WARD.castRange = 550` validation as humans).
     - In `OfflineSim.js`: call `this._placeWard(c, { x: spot.x, y: spot.y })`.
   - Staggered team spacing: after any bot places a ward, set `b.nextWardCheckAt = now + this.k.wardIntervalMs`.

### 5.4 Sub-Feature C: Linear Skillshot Dodging (`advanced` & `expert`)

**Critical Timing & Parity Findings Verified on Disk:**
1. `MobaBots._think()` runs every `300-440 ms` on `advanced`. A `1400 px/s` skillshot `340 px` away impacts in `~242 ms`, meaning checking dodge only inside `_think()` would miss most projectiles. Therefore, `_checkDodge(b, ch, now)` MUST execute on a lightweight **100 ms cadence** (every 2nd 50 ms sim tick) inside `MobaBots.tick()` AND `OfflineSim._champTick()` before normal movement orders!
2. `TeamRoom` (`SkillEngine.js`) already tracks live linear projectiles in `this.room.skills.projectiles` (`{ x, y, dx, dy, speed, left, half, team, owner, ... }`). By contrast, `OfflineSim.js` (`_castSkill` around line 3662) currently fires line skills via delayed `_timers` with NO active projectile list.

**Implementation Design:**

1. **OfflineSim Active Projectile Tracking (`src/entities/moba/OfflineSim.js`):**
   - Add `this._activeProjs = []` initialized in constructor/reset.
   - Whenever a linear projectile skill is cast in `OfflineSim._castSkill()` (shapes `'line'`, `'bolt'`, `'skillshot'`, `'fan'`, `'pierce'`):
     - Push `{ id, x, y, dx, dy, speed, left: range, half: width * 0.5, team: c.team, owner: c.id, endAt: this.t + travelMs }` into `this._activeProjs`.
     - In `OfflineSim.update(dt)`: advance each entry `p.x += p.dx * p.speed * dt; p.y += p.dy * p.speed * dt; p.left -= p.speed * dt;` and prune entries where `p.left <= 0 || this.t >= p.endAt`.
     - **Impact-Time Corridor Verification:** Inside the delayed line-skill hit callback, re-verify that the target champion is still within `distToSeg(target.x, target.y, startX, startY, endX, endY) <= half + CHAMP_RADIUS + 12` (rather than blindly applying hit damage to a dodged champion). This makes sidestep dodging mechanically real in OfflineSim!

2. **Perpendicular Sidestep Geometry (`_checkDodge(b, ch, now)` — identical math in `MobaBots.js` and `OfflineSim.js`):**
   - Gates:
     - `this.k.dodgeSkillshots === true` (`advanced` or `expert`).
     - `!ch.dead`, `now >= ch.stunnedUntil`, `now >= ch.rootedUntil`, `!ch.knock`.
     - If `now < (b.dodgeUntil || 0)`: keep active dodge override (skip normal `_think` movement overwrite so the bot finishes its crisp sidestep without jitter).
     - If `now < (b.dodgeCdUntil || 0)`: return `false`.
     - Run every `100 ms` (`now >= (b.nextDodgeCheckAt || 0)` -> `b.nextDodgeCheckAt = now + 100`).
   - Threat scan across `projectiles` (`room.skills.projectiles` on server; `this._activeProjs` in OfflineSim):
     - Skip allied projectiles (`p.team === ch.team`).
     - Skip projectiles not visible to `ch.team` (`!room.canSee(ch.team, p)` if visibility check applies, or owner/pos inside fog — respect no-wallhack invariant when projectile origin is hidden in unwarded bush and `along > 180`).
     - Vector from projectile to bot: `vx = ch.x - p.x`, `vy = ch.y - p.y`.
     - Unit direction `(dx, dy)` of projectile:
       - `along = vx * dx + vy * dy` (distance ahead along projectile ray).
       - `perp = vx * (-dy) + vy * dx` (signed perpendicular offset).
     - Threat test:
       - `0 < along && along <= Math.min(340, (p.left || 340) + 20)`
       - `const hitR = (p.half || 28) + CHAMP_RADIUS;` (`CHAMP_RADIUS = 30`)
       - `Math.abs(perp) <= hitR + 28`
     - Pick the most imminent threat (minimum `along / Math.max(1, p.speed)`).
   - Sidestep calculation & safety validation:
     - Probability roll once per projectile id (cache `b.seenProjId` so a skipped projectile is not re-rolled 3 times): `if (Math.random() > this.k.dodgeProb) return false;`.
     - Preferred sidestep sign: `const prefSign = perp >= 0 ? 1 : -1;` (move away from ray centerline; if `|perp| < 4`, use `b.side`).
     - Step distance: `const stepDist = hitR + 68;` (`~126 px`, clearing the corridor cleanly within `0.24-0.30s` at standard ~340-400 MS).
     - Evaluate `[prefSign, -prefSign]`:
       - `nx = ch.x + (-dy * sign) * stepDist`, `ny = ch.y + (dx * sign) * stepDist`, clamped to map (`clampToMap`).
       - Validate via `clipMove(ch.x, ch.y, nx, ny, CHAMP_RADIUS)`: must travel at least `55%` of `stepDist` (never sidestep head-first into a wall).
       - Reject candidate if `(nx, ny)` steps INSIDE an alive enemy tower's range (`dist <= TOWER.range + 20`) when `ch` is currently outside enemy tower range.
     - If a valid candidate is found:
       - Set `b.dodgeUntil = now + this.k.dodgeHoldMs` (`240 ms` advanced / `300 ms` expert).
       - Set `b.dodgeCdUntil = now + this.k.dodgeCdMs` (`1400 ms` advanced / `900 ms` expert).
       - Issue immediate move order (`room._doOrder(b.sid, { x: targetX, y: targetY })` / `ch.moveTo = { x: targetX, y: targetY }`).
       - While `now < b.dodgeUntil`, normal `_think()` movement orders are suppressed (casts/attacks may still fire if in range), eliminating back-and-forth movement jitter.

---

## 6. Pillar 5 — `tools/playtest/team_ff.mjs` `v4 view-churn` Fix

### 6.1 Root Cause (Verified on Disk)

In `tools/playtest/team_ff.mjs:273, 288-289`:

```js
// Line 273:
const { bushAt } = await import(pathToFileURL(path.join(ROOT, 'shared/moba/map.js')).href);
// ...
// Lines 288-289:
const spot = { x: 1250, y: 3350 }; // bush b5 (circle r110)
let ok = bushAt(spot.x, spot.y) === 'b5';
```

When `shared/moba/map.js` was updated to the v6/v7 bush geometry (`map.js:176, 190`), `b5` moved to `{ id: 'b5', kind: 'circle', x: 2524, y: 2620, r: 66 }`. At the stale point `{ x: 1250, y: 3350 }`, `bushAt(1250, 3350)` returns `''`, causing `ok = false` before the 30-round flicker loop ever executes and incrementing `totals.exceptions++`.

### 6.2 Verification of Live `b5` Spot

Verified via Node execution against live `shared/moba/map.js` and `shared/moba/nav.js`:
- `BUSHES.find((b) => b.id === 'b5')` -> `{ kind: 'circle', x: 2524, y: 2620, r: 66, id: 'b5' }`.
- `bushAt(2524, 2620) === 'b5'` (`true`).
- `isBlocked(2524, 2620, 30) === false` (unblocked navigable space).
- Distance to nearest Blue tower (`blue_mid_1` at `{ 2250, 3750 }`) = `1162.7 px` (well outside `TOWER.range = 600` and tower vision radius).
- Test runs at `t < 5s` (before `WAVE_FIRST_MS = 20000`), with all Blue champions parked at `{ 500, 5500 }`, so `red` inside `b5` is guaranteed hidden from Blue until `red.revealUntil` is bumped.

### 6.3 Exact Specification Fix (`tools/playtest/team_ff.mjs`)

1. Line 273 — import `BUSHES` alongside `bushAt`:
   ```js
   const { BUSHES, bushAt } = await import(pathToFileURL(path.join(ROOT, 'shared/moba/map.js')).href);
   ```
2. Lines 288-289 — derive `spot` dynamically from `BUSHES` so future map geometry tweaks cannot silently drift the self-test:
   ```js
   const b5 = BUSHES.find((b) => b.id === 'b5');
   const spot = b5 ? (b5.kind === 'circle' ? { x: b5.x, y: b5.y } : { x: Math.round((b5.x1 + b5.x2) / 2), y: Math.round((b5.y1 + b5.y2) / 2) }) : { x: 2524, y: 2620 };
   let ok = Boolean(b5) && bushAt(spot.x, spot.y) === 'b5';
   ```

---

## 7. Parity Matrix & Touchpoint Inventory

### 7.1 Cross-Engine Parity Matrix

| Feature | `TeamRoom.js` (Online Server) | `OfflineSim.js` (Offline Client) | 3D Client (`src/three/`) | 2D Client (`src/entities/moba/`, `TeamModeScene.js`) |
|---|---|---|---|---|
| **Turret Plating** (5 plates, 0:00-10:00, +125g split in 1200px, +25 armor/broken, 10:00 drop) | `_dealDamage` + `_checkTurretPlates` + `_tick` 10:00 expiry | `_damage` + `_checkTurretPlates` + `update` 10:00 expiry | `structures.js` (always-on bar while plates > 0), `hpbars.js` (`majorSegs=-5`), `statusfx.js` (`plateBreak`), `AudioManager.plateBreak` | `StructureView.js` (`plateG` dividers), `TeamModeScene.js` (`plateBreak` FX + `matchMs` pass) |
| **Golden Bug Sprint Stacks & Release Soul** (4 tiers, OOC regen, 4s adaptive burst + 15% MS) | `_sprintStacks`, `_syncObjectives`, `_recalc`, `_tickChamp`, `_dealDamage` (`kind:'soul'`), `buffs` `'releaseSoul'` | `_sprintStacks`, `_syncObjectives`, `_recalc`, `_champTick`, `_lastDamagedAt`, `_damage` (`kind:'soul'`), `buffs` `'releaseSoul'` | `hud.js` & `spectator.js` (4 gold pips + `SOUL` badge), `hud-lol.css`, `objects.js` (gold aura), `statusfx.js` (`soulProc`) | `MobaHud.js` (4 gold pips + `SOUL` badge), `ChampionView.js` (gold aura), `TeamModeScene.js` (`soulProc` FX) |
| **CI Runner Objective** (`herald` 6:00-13:00 upper pit -> `siege_bot` lane rammer, 10% tower dmg) | `_heraldAt/Up/Done`, `_spawnEpic('herald')`, `_deploySiegeBot`, `_tickSiegeBot`, `_tickTower` 10% pct, `_minionCount` exclusion | Identical `_heraldAt/Up/Done`, `_spawnEpic('herald')`, `_deploySiegeBot`, `_tickSiegeBot`, `_towerTick` 10% pct | `bugs.js` (`buildCIRunnerGeometry`), `instanced.js` (`ciRunner`), `units/index.js`, `world/epics.js`, `world/vision.js`, `minimap.js`, `Input.js`, `statusfx.js` | `looks.js` (`bot-ci-runner`), `UnitView.js`, `MobaHud.js` (minimap icon), `TeamModeScene.js` (`heraldCharge`/`Slam`/`Spawn`) |
| **Bot AI: Jungling, Warding, Dodging** | `MobaBots.js`: `ensureTeamJunglers`, 6-camp circuit, ganks, 15s epic staging, `herald` in `_plan`, `_maybePlaceWard` via `_doWard`, 100ms `_checkDodge` reading `skills.projectiles` | `OfflineSim.js`: `_ensureTeamJunglers`, 6-camp circuit, ganks, 15s epic staging, `_maybePlaceWard` via `_placeWard`, `_activeProjs` + corridor hit check + 100ms `_checkDodge` | N/A (bots drive synced champs/wards automatically) | N/A (bots drive synced champs/wards automatically) |
| **`v4 view-churn` Test** | N/A | N/A | N/A | `tools/playtest/team_ff.mjs:273,288-289` |

### 7.2 File Touchpoint Inventory (Disjoint Parallel Workstreams)

#### Track A — Shared Contracts & Schema (Run First — Prerequisite)
1. `shared/moba/rules.js` — `TURRET_PLATE*`, `turretPlatesRemaining`, `SPRINT_*`, `RELEASE_SOUL`, `sprintBonusesFor`, `parseObjectivesState`, `EPICS.herald`, `EPICS.deadline.firstSpawnMs = 780000`, `CI_BOT`, `TOWER.dmgSiegeBotPctMaxHp`, `CORE.dmgSiegeBotPctMaxHp`.
2. `shared/moba/map.js` — Export verified `WARD_SPOTS`.
3. `shared/moba/botLevels.js` — Add `useJungle`, `useWards`, `wardIntervalMs`, `dodgeSkillshots`, `dodgeProb`, `dodgeHoldMs`, `dodgeCdMs` to `BOT_LEVEL_META`.
4. `server/game/moba/schema.js` — Append `objectivesJson` (`string`) at end of `TeamState`.

#### Track B — Authoritative Server & Bot AI (`server-dev`)
5. `server/rooms/TeamRoom.js` — Turret plating (`_dealDamage`, `_checkTurretPlates`, 10:00 expiry), Sprint stacks & Release Soul (`_sprintStacks`, `_syncObjectives`, `_recalc`, `_tickChamp`, `_dealDamage`, `_buildBuffs`), CI Runner (`_spawnEpic('herald')`, 13:00 handover, `_deploySiegeBot`, `_tickSiegeBot`, `_tickTower` 10% pct, `_minionCount` exclusion), `this.bots.ensureTeamJunglers()`.
6. `server/game/moba/MobaBots.js` — `ensureTeamJunglers()`, 6-camp circuit, pushed/low-HP ganking, 15s epic pre-spawn staging, `'herald'` in `_plan`, `_maybePlaceWard()` using `WARD_SPOTS`, 100ms `_checkDodge()` reading `room.skills.projectiles`.
7. `tools/playtest/team_ff.mjs` — Fix `b5` coordinate derivation at lines 273 and 288-289.

#### Track C — Offline Simulation Parity (`client-dev` / sim)
8. `src/entities/moba/OfflineSim.js` — Full parity for Turret Plating, Sprint Stacks + `_lastDamagedAt` + Release Soul, CI Runner + Siege Bot + `_towerTick` 10% pct, `_ensureTeamJunglers` + 6-camp circuit + ganks + epic staging + `_maybePlaceWard`, `_activeProjs` + corridor hit check + 100ms `_checkDodge`.

#### Track D — 3D Client Visuals, HUD & Audio (`client-dev` / 3D)
9. `src/three/units/hpbars.js` — Negative `majorSegs` (`-5.0`) gold plate segment shader branch.
10. `src/three/units/structures.js` — Keep outer tower HP bars visible while `platesActive`; pass `plates: 5`.
11. `src/three/units/bugs.js` — Sculpted `buildCIRunnerGeometry()` Cyber-Bulldozer / Rack-Ram mesh.
12. `src/three/units/instanced.js` — Add `ciRunner` instanced batch.
13. `src/three/units/index.js` — Pass `srvNow` / `matchMs` to `structures.sync`; route `herald` & `siege_bot` to `ciRunner`.
14. `src/three/fx/objects.js` — Pooled `releaseSoul` rotating antique-gold champion ground ring.
15. `src/three/fx/statusfx.js` — Handlers for `plateBreak`, `soulProc`, `heraldSpawn`, `heraldCharge`, `heraldSlam`.
16. `src/three/world/epics.js` — Upper pit timer/label displays CI Runner before `13:00` / `!heraldDone`, then THE DEADLINE.
17. `src/three/world/vision.js` — Allied `siege_bot` sight emission (`650 px`).
18. `src/three/core/Input.js` — Ping recognition for `herald` and `siege_bot`.
19. `src/three/core/Renderer.js` — Announcer SFX routing for `plates_fall`, `herald`, `release_soul`.
20. `src/three/hud/hud.js` — Top score bar Sprint Stack pips + `SOUL` badge + player buff tray tooltip (zero raw emojis).
21. `src/three/hud/spectator.js` — Spectator top bar Sprint Stack pips + `SOUL` badge (zero raw emojis).
22. `src/three/hud/hud-lol.css` — Styles for `.tb-sprints`, `.tb-sprint-pip`, `.tb-soul-badge`.
23. `src/three/hud/minimap.js` — Amber CI Runner upper-pit icon/countdown + oversized `siege_bot` lane chevron.

#### Track E — 2D Client Visuals & Audio (`client-dev` / 2D)
24. `src/entities/moba/StructureView.js` — Store `tier`/`kind`; render `plateG` gold segments while `turretPlatesRemaining > 0`.
25. `src/entities/moba/ChampionView.js` — Render rotating golden `releaseSoul` aura ring.
26. `src/entities/moba/looks.js` — Procedural `'bot-ci-runner'` canvas texture.
27. `src/entities/moba/UnitView.js` — Map `herald` and `siege_bot` to `'bot-ci-runner'` with boss-tier bar.
28. `src/entities/moba/MobaHud.js` — 2D top bar Sprint Stack pips + `SOUL` badge + minimap CI Runner / Siege Bot markers.
29. `src/scenes/TeamModeScene.js` — Pass `matchMs` to `StructureView.sync`; handle `plateBreak`, `soulProc`, `heraldSpawn`, `heraldCharge`, `heraldSlam` FX & SFX.
30. `src/core/AudioManager.js` — Add `plateBreak()`, `heraldSlam()`, and announcer cues (`plates_fall`, `herald`, `release_soul`).

#### Track F — Verification Tests
31. `server/tests/objectives_ai_smoke.mjs` — Comprehensive automated smoke suite covering all 5 pillars.

---

## 8. Verification Plan & Acceptance Criteria

### 8.1 Automated Smoke Suite (`server/tests/objectives_ai_smoke.mjs`)

Create `server/tests/objectives_ai_smoke.mjs` (automatically picked up by `npm run check` via `tools/check.mjs` running `server/tests/*`) executing deterministic fake-clock assertions against BOTH `TeamRoom` and `OfflineSim`:

1. **Pillar 1 — Turret Plating:**
   - Assert `turretPlatesRemaining(blue_top_1, 0) === 5`, `turretPlatesRemaining(blue_top_2, 0) === 0`, `turretPlatesRemaining(blue_core, 0) === 0`.
   - Deal damage to `blue_mid_1` crossing `80%` and `60%` HP with 2 Red champions inside `1200 px` and 1 Red champion at `2500 px`:
     - Assert each nearby Red champion receives `Math.round(125 / 2) = 63g` per broken plate (`+126g` total); distant Red champion receives `0g`.
     - Assert effective tower armor increases from `40` -> `65` -> `90` (`+25` per lost plate) by comparing raw vs post-mitigation damage.
     - Assert 2 `plateBreak` FX messages emitted.
   - Advance fake clock past `600000 ms` (`10:00`):
     - Assert `turretPlatesRemaining(blue_mid_1, 600000) === 0`, `plates_fall` announce fired exactly once, and subsequent damage below `40%` grants `0` plate gold and uses base `40` armor.
   - Repeat core threshold + expiry assertions in `OfflineSim`.

2. **Pillar 2 — Golden Bug Sprint Stacks & Release Soul:**
   - Kill `Golden Bug` 4 consecutive times by Blue team (`_spawnEpic('golden')` -> lethal damage from Blue champion):
     - Assert `parseObjectivesState(room.state).b` increments `1 -> 2 -> 3 -> 4` while `r === 0`.
     - Assert Tier 1 increases `as` (+4%) and `haste` (+4%); Tier 2 increases `ad` (+5%) and `ap` (+5%); Tier 3 increases `armor` (+6%); Tier 4 heals out-of-combat (`>= 6000 ms` since damage) by `~1.2% maxHp / 5s`.
     - At 4 stacks: assert `'releaseSoul'` appears in Blue champions' `buffs`, `release_soul` announce fired once, hitting an enemy champion emits `soulProc` FX + deals bonus adaptive damage + boosts attacker `ms` by `+15%`, and a second hit `500 ms` later does NOT re-proc (4s CD enforced, zero re-entrancy).
   - Repeat 4-stack progression + proc CD assertions in `OfflineSim`.

3. **Pillar 3 — CI Runner & Siege Bot:**
   - Assert upper pit stays empty before `6:00`, spawns `kind === 'herald'` at `360000 ms` (`6:00`) at `{ 1995, 1645 }`, updates `objectivesJson.heraldUp === true`, and `THE DEADLINE` is NOT spawned at `6:00`.
   - Slay `herald` with a Blue champion:
     - Assert Blue team receives `+150g` each, `heraldDone === true`, and an allied `kind === 'siege_bot'` spawns in the nearest lane with a standing Red tower.
     - Tick Siege Bot into `< 420 px` of a Red tower: assert `heraldCharge` windup (`700 ms`), dash impact emitting `heraldSlam`, tower takes `450 + Math.round(tw.maxHp * 0.18)` true damage, enemy champion inside `220 px` is knocked back, and Siege Bot loses `40%` of its `maxHp`.
     - Verify tower shots deal `10%` maxHp (`TOWER.dmgSiegeBotPctMaxHp`) to `siege_bot`, not `28%`.
   - Second room trial: leave `herald` alive and out of combat until `780000 ms` (`13:00`):
     - Assert `herald` cleanly despawns with 0 gold/bot awarded and `THE DEADLINE` spawns at `{ 1995, 1645 }`.
   - Repeat spawn/slay/charge/handover assertions in `OfflineSim`.

4. **Pillar 4 — Bot AI Upgrade:**
   - **Role-Based Jungling:** Start a `standard` / `advanced` 5v5 bot match; assert each team has exactly 1 bot with `role === 'jungle'` and that junglers damage/kill own-side jungle camps within the first `120 s`.
   - **Proactive CCTV Warding:** Run an `advanced` match for `90 s` (or position a bot within `500 px` of `b5` `{ 2524, 2620 }` with ward off cooldown); assert `room.wards.size >= 1` placed at a valid `WARD_SPOTS` coordinate, and assert `beginner` bots place `0` wards.
   - **Linear Skillshot Dodging:** Place an `expert` bot in open space (`{ 3000, 3000 }`) and fire a linear enemy skillshot directly at it from `300 px` away (`speed: 1100`, `half: 28`); tick `350 ms` and assert bot triggers a perpendicular sidestep (`dodgeUntil > now`) and exits the projectile corridor without taking damage. Verify the same dodge corridor avoidance in `OfflineSim`.

5. **Pillar 5 — `b5` Bush Coordinate Regression:**
   - Assert `BUSHES.find(b => b.id === 'b5')` resolves to `{ x: 2524, y: 2620 }` and `bushAt(2524, 2620) === 'b5'`.

### 8.2 Gate Commands & Acceptance Thresholds

Before handing implementation back:

1. **Syntax & Test Suite Gate:**
   ```powershell
   npm run check
   ```
   Must exit `0` with zero syntax errors across all tracked files and 100% pass across all tests in `server/tests/*` (including `objectives_ai_smoke.mjs`).

2. **Headless Playtest Verification (`tools/playtest/team_ff.mjs`):**
   ```powershell
   node tools/playtest/team_ff.mjs 2 18
   ```
   Acceptance criteria:
   - `v4 view-churn self-test (30 flickers inside one patch window): ok` (0 decode errors, `consistent=true`).
   - `exceptions === 0` across both 18-minute matches.
   - Both matches exercise outer turret plating (0:00-10:00), Golden Bug spawns, CI Runner window (`6:00-13:00`), `THE DEADLINE` handover (`13:00+`), bot jungling, and bot warding with zero NaN coordinates, stuck bots, or Colyseus schema reflection errors.
