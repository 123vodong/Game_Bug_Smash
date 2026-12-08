# Technical Specification: Combat, Item, Augment, CC & Battlefield VFX Overhaul

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
**Date:** 2026-12-08
**Status:** Implementation-Ready
**Target Systems:** Colyseus Server (`server/rooms/TeamRoom.js`), Offline Simulation (`src/entities/moba/OfflineSim.js`), 3D Three.js VFX & World (`src/three/fx/`, `src/three/units/`, `src/three/world/`, `src/three/core/Renderer.js`), 2D Phaser Parity (`src/scenes/TeamModeScene.js`, `src/entities/moba/MobaFx.js`), Web Audio (`src/core/AudioManager.js`), Headless Smoke Suite (`server/tests/vfx_overhaul_smoke.mjs`)

---

## Executive Summary

This specification defines a comprehensive 3D (and 2D parity) visual-effects overhaul covering four combat clarity and game-feel gaps in Team Mode ("The Open Office"):

1. **Pillar 1 -- 13 Missing Item Active/Passive & Code Augment 3D VFX:** Dedicated, unmistakable programmer-office VFX and server/offline `fx` emissions for all 3 `[1]` Active items (`freeze_frame` / `stasis`, `git_revert` / `cleanse`, `shadow_proxy` / `veil`), 7 core item passives (`crit`/`crit3` with oversized `CRIT!` damage numbers, `lifeline`, `thorns`, `frost`, `grievous`, `execute`, `anti_shield`), and 3 Code Augment procs (`chain_reaction`, `overload` with `overclock` alias, `last_stand`). Also resolves existing 3D stealth-tag sync gaps (`buffs` `'stealth'` vs nonexistent `c.stealthed`) and `TeamRoom`/`OfflineSim` emission parity gaps.
2. **Pillar 2 -- 3 Missing 3D CC Status VFX:** Persistent, pooled, FoW-safe 3D status overlays for `airborne` (vertical lift rings + expanding ground shadow disc), `poly` (glowing neon wireframe prism cage), and `ground` (chained hex anchor grid pinning the champion's feet), plus a root-cause fix for `cc:air` detection in `champions.js` and `proc-anim.js`.
3. **Pillar 3 -- Battlefield & Game-Feel 3D VFX:** Four zero-allocation, quality-tier-aware (`high` / `med` / `low`) systems:
   - Pooled melee weapon ribbon trails tracking the live `weapon_tip` bone during basic-attack swings.
   - Single-draw-call instanced ground scorch / cracked-circuit decals (ring buffer max 16, 5-8s fade) on ultimate (`R`) impacts, CI Runner tower rams (`siegeRam` / `heraldSlam`), and structure collapses.
   - Fountain data-heal particle stream (derived purely from synced state, 0 extra packets) and 3D spinning gold coin parabolic arcs flying from slain minions, monsters, epics, plates, and bounties into the killer's `chest` socket.
   - Dynamic Epic Pit arena mood lighting across `epics.js`, `lights.js`, and `world/index.js` when champions engage `Golden Bug`, `CI Runner`, or `THE DEADLINE`.
4. **Pillar 4 -- Strict Performance Budgets, Zero-Emoji Mandate, Theme Preservation & Automated Smoke Verification:** Zero Colyseus `schema.js` changes, bounded WebGL resource pools with deterministic teardown, strict zero-raw-Unicode-emoji rule across all new VFX/announce/HUD textures, and a deterministic headless verification suite (`server/tests/vfx_overhaul_smoke.mjs`).

### Programmer-Office Theme Compliance Matrix

| Feature | Programmer-Office Identity | Visual / Audio Read |
|---|---|---|
| `freeze_frame` (`stasis`) | **Debugger Breakpoint** -- execution paused mid-frame | Golden faceted crystalline breakpoint prism shell + frozen clockwork astrolabe sigil under feet; rig pose frozen in-place; crisp crystalline chime |
| `git_revert` (`cleanse`) | **Git Revert Charm** -- instant state rollback | Emerald counter-clockwise rewind shockwave + backwards-spinning clockwork sigil + rising emerald commit motes |
| `shadow_proxy` (`veil`) | **Shadow Proxy** -- stealth reverse-proxy tunnel | Translucent digital cloak dissolve (`alpha 0.38` for self/allies, invisible to enemies) + violet-cyan hex proxy shield halo |
| `crit` / `crit3` | **Precision / JIT Compiler Critical Hit** | Razor orange-red lightning flash + oversized bold orange-gold `NNN!` floating damage text (zero emoji) |
| `lifeline` | **Cloud Backup Failover Dome** (`<30% HP`) | Rapid expanding golden protective failover dome pop + gold hex shock ring |
| `thorns` | **Thornmail Firewall Reflection** | High-voltage amber-white jagged spark arc snapping from defender firewall back to attacker |
| `frost` | **Cold Cache Slow** | Crystalline ice-cyan hex frost ring tracking under slowed target + sharp frost shards |
| `grievous` | **Strict Linter Anti-Heal Warning** | Floating crimson red-lint warning octagon billboard (cracked heal-cross + diagonal lint slash, pure Canvas2D vector) above target |
| `execute` | **Git Blame Gauntlet Execution Flare** (`<35% HP`) | Sweeping crimson-obsidian blame slash arc + red spark burst |
| `anti_shield` | **CORS Bypass Shield Shatter** | Shattering cyan-magenta hex-shield shards bursting outward + `SHIELD BREAK` floating callout on shield depletion |
| `chain_reaction` | **Chain Reaction Augment** | Arcing electric-cyan fractal lightning chaining from primary victim to nearby enemy champions (violet-cyan overtone on Cascade Overflow synergy) |
| `overload` / `overclock` | **Overload Augment / Stack Overflow Overclock** | Elevated electric-violet oscilloscope waveform halo + violet plasma pulse on every 4th cast (and target flare on `overclock` passive) |
| `last_stand` | **Last Stand Augment** (`<30% HP`) | Reinforced segmented amber defensive shell + rotating amber hex fortress ring |
| `airborne` / `poly` / `ground` | **Knockup / Wireframed / Grounded CC** | Updraft lift rings + expanding floor shadow; neon cyan-magenta 3D debug wireframe cage; chained steel-crimson hex floor anchor pinning feet |
| Melee Trails / Scorch Decals / Coins / Epic Pit Mood | **Laptop/Weapon Sweeps, Charred Server PCB Craters, Bounty Tokens, Boss Pit Alert Lighting** | Calligraphic weapon ribbons, glowing cracked motherboard scorch marks, spinning gold bounty coins, pit pylon beacon surge and restrained arena rim shift |

---

## 1. Zero-Schema-Change Wire Contract & FoW Safety

### 1.1 `server/game/moba/schema.js` Immutability Guarantee

**ZERO changes are permitted to `server/game/moba/schema.js`.** All existing `@colyseus/schema` wire indices on `TeamChamp`, `TeamUnit`, `TeamStructure`, `TeamScore`, and `TeamState` remain untouched.

All new persistent states ride the existing `TeamChamp.buffs` comma-separated string (`schema.js:49, 118`), and all transient effects ride the existing `fx` and `gold` room messages.

### 1.2 Additive `TeamChamp.buffs` Tags (Online & Offline Parity)

Exact tag placement inside `TeamRoom._buffTags(ch, now)` (`server/rooms/TeamRoom.js:5329`) and `OfflineSim._champTick(c, dt)` (`src/entities/moba/OfflineSim.js:1764`) preserves the v6/v6.1 ordering contract (standard tags -> `silenced` -> `cc:<tag>` -> `kit:<key>:<value>`):

| Tag | Source Condition | Placed Before | 3D & 2D Consumers |
|---|---|---|---|
| `stasis` | `(ch._stasisUntil || 0) > now` | `cc:` tags | `statusfx.js` (golden breakpoint shell + frozen clock sigil), `champions.js` (freeze `proc-anim` + golden tint), `ChampionView.js` |
| `grievous` | `(ch._grievousUntil || 0) > now` | `cc:` tags | `statusfx.js` (crimson red-lint anti-heal warning sigil above head + crimson foot ring), `ChampionView.js` |
| `lastStand` | `(ch._lastStandUntil || 0) > now` | `cc:` tags | `statusfx.js` (reinforced amber defensive shell + counter-rotating hex ring), `ChampionView.js` |
| `stealth` *(already emitted)* | `(ch._stealthUntil || 0) > now` | `cc:` tags | Fix 3D consumers (`champions.js`, `units/index.js`, `objects.js`, `router.js`, `statusfx.js`) to read `hasBuffTag(c.buffs, 'stealth')` alongside `c.stealthed` |
| `cc:air`, `cc:poly`, `cc:ground` *(already emitted)* | `Cc.tags()` / `_ccTags()` | `kit:` tags | `statusfx.js` (persistent 3D CC overlays), `champions.js` & `proc-anim.js` (fix missing `cc:air` match!) |

**Collision Check:** None of `stasis`, `grievous`, or `lastStand` conflict with any existing buff tag (`q`, `w`, `e`, `r`, `ignited`, `deadline`, `releaseSoul`, `recall`, `coffee`, `blueBuff`, `redBuff`, `spellshield`, `stealth`, `silenced`, `ghost`) or any `cc:*` / `kit:*` tag proposed by sibling specs (`kit:bounty:*` in Endgame Spec C).

### 1.3 Transient `fx` and `gold` Message Schemas

Three dedicated `fx.k` names (`itemAct`, `itemProc`, `augProc`) and two additive optional fields (`id`, `src`) on the existing `gold` message carry all transient combat triggers. None collide with existing `fx.k` names or any sibling spec (`plateBreak`, `soulProc`, `heraldSpawn`, `heraldCharge`, `heraldSlam`, `siegeRam`, `emote`).

| Message | Payload Schema | Rate Limit / Throttle | Vision (FoW) Rule |
|---|---|---|---|
| `fx` `itemAct` | `{ k: 'itemAct', item: 'stasis'\|'cleanse'\|'veil', sid: ch.id, id: ch.id, ms: act.ms, x, y }` | Item CD (`50-60s`) | Standard `canSee(team, a, now)`. **Critical ordering for `veil`:** emit `itemAct` *immediately before* setting `ch._stealthUntil = now + act.ms` so enemies who currently have vision see the vanish cloak puff while bush-hidden activations remain completely invisible to enemies. |
| `fx` `itemProc` | `{ k: 'itemProc', proc: 'crit'\|'crit3'\|'lifeline'\|'thorns'\|'frost'\|'grievous'\|'execute'\|'anti_shield'\|'overclock', sid, id, x, y, x0?, y0?, x1?, y1?, dmg?, ms?, broke? }` | Per-proc throttle (see Section 2.1) | Victim-driven FoW rule (see Section 1.4). Never leaks hidden bush attacker coordinates. |
| `fx` `augProc` | `{ k: 'augProc', aug: 'chain_reaction'\|'overload'\|'last_stand', sid, id, x, y, r?, ms?, targets?, cascade? }` | Per-augment CD (`6s` / every 4th cast / `45s`) | Victim-driven FoW rule; `targets[]` on `chain_reaction` is filtered per team via `canSee(team, targetEnt, now)`. |
| `gold` *(extended)* | `{ n: int, x: int, y: int, id: ch.id, src?: 'minion'\|'monster'\|'epic'\|'champ'\|'plate'\|'tower' }` | Unicast to recipient (`!ch.isBot`) | Existing private send to recipient only (0 extra broadcast traffic). Older clients ignore `id`/`src` harmlessly. |

### 1.4 Fog-of-War Sanitization in `TeamRoom._fx(entry)` (`server/rooms/TeamRoom.js:5456`)

Extend `TeamRoom._fx` so victim-visible procs still render on allies hit from Fog of War without leaking hidden attacker coordinates:

```js
const isVictimProc = entry.k === 'cc' || entry.k === 'itemProc' || entry.k === 'augProc';
const seeA = !a || this.canSee(team, a, now);
const seeB = !b || this.canSee(team, b, now);
const seeC = !c || this.canSee(team, c, now);
if ((!isVictimProc && !seeA) || !seeB || !seeC) continue;
```

When `isVictimProc` is true and `a && !seeA`:
- Clone a sanitized copy for `team`: strip `sid` (and strip `x0, y0` if `entry.proc === 'thorns'`) so a hidden attacker's position is never transmitted.
- When `entry.k === 'augProc' && entry.aug === 'chain_reaction' && Array.isArray(entry.targets)`: filter `targets` to only entries whose champion entity `this.canSee(team, foe, now)` is true.

---

## 2. Pillar 1 -- All 13 Item Active/Passive & Code Augment 3D VFX

### 2.1 Codebase Grounding & `overload` vs `overclock` Naming Alignment

Direct inspection of `shared/moba/items.js` and `shared/moba/augments.js` confirms:
- **3 Active `[1]` Items (`items.js:63-66`):** `freeze_frame` (`active.id: 'stasis'`), `git_revert` (`active.id: 'cleanse'`), `shadow_proxy` (`active.id: 'veil'`).
- **7 Core Item Passives (`items.js:34-65`):** `crit` (`ultrawide`) / `crit3` (`crit_compiler`), `lifeline` (`guardian_backup`), `thorns` (`thornmail_rack`), `frost` (`frost_cache`), `grievous` (`grievous_linter`), `execute` (`gauntlet`), `anti_shield` (`shield_breaker`).
- **3 Code Augments (`augments.js:11-22`):** `chain_reaction`, **`overload`** ("Every 4th skill cast deals +28% bonus damage"), and `last_stand`.
- **Additional Item Passive (`items.js:37`):** `stackoverflow` carries `passive.id: 'overclock'` ("+12% skill damage against targets above 50% HP").

To ensure 100% alignment between game mechanics and visual specs:
- The 4th-cast Code Augment emits `{ k: 'augProc', aug: 'overload', ... }` (electric violet overload halo around the caster).
- `statusfx.js` maps both `aug: 'overload'` and `aug: 'overclock'` to the same electric violet overload halo handler, and additionally handles `{ k: 'itemProc', proc: 'overclock', ... }` (compact violet waveform burst on the target when `stackoverflow` amplifies a skill hit on a `>50% HP` enemy, throttled `>= 600 ms`).

### 2.2 Server (`TeamRoom.js`) & Offline (`OfflineSim.js`) Parity Matrix

Every proc below MUST be emitted in BOTH `server/rooms/TeamRoom.js` and `src/entities/moba/OfflineSim.js` with identical field names and throttle intervals.

| # | Trigger | `TeamRoom.js` Hook | `OfflineSim.js` Hook | Payload Emitted | Throttle / Guard |
|---|---|---|---|---|---|
| 1 | `freeze_frame` (`stasis`) | `_doUseActive` (`L4745-4750`) | `_useActiveItem` (`L2939-2944`) | `{ k: 'itemAct', item: 'stasis', sid, id, ms: act.ms, x, y }` + `buffs: 'stasis'` | Active CD (`60s`); remove raw emoji from OfflineSim announce (`'STASIS (2s)'`) |
| 2 | `git_revert` (`cleanse`) | `_doUseActive` (`L4751-4754`) | `_useActiveItem` (`L2945-2949`) | `{ k: 'itemAct', item: 'cleanse', sid, id, ms: act.ms, x, y }` | Active CD (`50s`); remove raw emoji (`'CLEANSED'`) |
| 3 | `shadow_proxy` (`veil`) | `_doUseActive` (`L4755-4760`) | `_useActiveItem` (`L2950-2956`) | Emit `{ k: 'itemAct', item: 'veil', sid, id, ms: act.ms, x, y }` **before** setting `_stealthUntil`; `buffs: 'stealth'` | Active CD (`60s`); remove raw emoji (`'SHADOW VEIL'`) |
| 4 | `crit` / `crit3` | `_dealDamage` (`L4275`, hoist `let critReportDmg = Math.round(dealt)` before `L4398`, override with `clampedDmg` inside `t.etype === 'champ'` at `L4432`, emit after `L4455`) | `_damage` (`L2370-2373`: gate `didCrit` & crit emission on `const isAtk = !meta || meta.kind === 'atk'` inside `!byPet`; emit after `dmg` resolve at `L2480`) | `{ k: 'itemProc', proc: isCrit3 ? 'crit3' : 'crit', sid: src.id, id: t.id, x, y, dmg: critReportDmg }` | Every crit basic attack (`critReportDmg >= 1`; never on skills/items) |
| 5 | `lifeline` | `_dealDamage` (`L4370-4373`) | `_damage` (`L2447-2450`) | `{ k: 'itemProc', proc: 'lifeline', sid: t.id, id: t.id, x, y, ms: 3000 }` | Built-in `45s` CD (`_lifelineCd`) |
| 6 | `thorns` | `_dealDamage` (`L4354-4369`) | `_damage` (`L2444-2446`, align `reflect` clamp + `src.champ`) | `{ k: 'itemProc', proc: 'thorns', sid: t.id, id: src.id, x0: t.x, y0: t.y, x1: src.x, y1: src.y, x: src.x, y: src.y, dmg: Math.round(reflect) }` | `>= 250 ms` per defender (`t._thornsFxAt`) |
| 7 | `frost` | `_dealDamage` (`L4297`) | `_castSkill` `effects()` (`L4494`) | `{ k: 'itemProc', proc: 'frost', sid: src.id, id: t.id, x, y, ms: 1500 }` | `>= 400 ms` per target (`t._frostFxAt`) |
| 8 | `grievous` | `_dealDamage` (`L4302`) | `_damage` (`L2407`) | Sync `buffs: 'grievous'`; emit `{ k: 'itemProc', proc: 'grievous', sid: src.id, id: t.id, x, y, ms: 3000 }` on fresh apply or `>= 1500 ms` (`t._grievFxAt`) | Prevents per-AA burst spam while refreshing 3s duration |
| 9 | `execute` | `_dealDamage` (`L4299`) | `_damage` (`L2404`) | `{ k: 'itemProc', proc: 'execute', sid: src.id, id: t.id, x, y }` | `>= 350 ms` per target (`t._execFxAt`), target `< 35% HP` |
| 10 | `anti_shield` | `_dealDamage` (`L4401-4411`, when `shieldAbsorbed > 0`) | `_damage` (`L2475-2479`, when `absorbed > 0`) | `{ k: 'itemProc', proc: 'anti_shield', sid: src.id, id: t.id, x, y, broke: remShield <= 0.5 }` | `>= 300 ms` per target (`t._antiShFxAt`), always emit when `broke === true` |
| 11 | `chain_reaction` | `_dealDamage` (`L4316-4328`) | `_castSkill` `effects()` (`L4507-4511`, replace generic orange `circle`) | `{ k: 'augProc', aug: 'chain_reaction', sid: src.id, id: t.id, x, y, r: 140, targets: foes.slice(0,4).map(...), cascade: !!isOv }` | Built-in `6s` CD (or 1x Cascade Overflow bypass) |
| 12 | `overload` *(+ `overclock`)* | `_doCast` (`L2082`: snapshot `const isOverload = augs.includes('overload') && nextCastCount % 4 === 0` before `skills.cast`, set `ch._overloadCast = isOverload`, emit on `if (okCast && isOverload)` after `L2102`); plus `L4300` gated by `kind === 'skill'` for `overclock` | `_castSkill` (`L4438-4439` when `isOverload`); plus `L2405` gated by `meta?.kind === 'skill'` for `overclock` | `{ k: 'augProc', aug: 'overload', sid: ch.id, id: ch.id, x, y }` (and `{ k: 'itemProc', proc: 'overclock', sid, id, x, y }` on `kind === 'skill'` vs `>50% HP`, `>= 600 ms`) | Every 4th skill cast (`_castCount % 4 === 0`) |
| 13 | `last_stand` | `_dealDamage` (`L4378-4382`) | `_damage` (`L2454-2458`) | Sync `buffs: 'lastStand'`; emit `{ k: 'augProc', aug: 'last_stand', sid: t.id, id: t.id, x, y, ms: 3000 }` | Built-in `45s` CD (`_augCd.last_stand`) |

**Critical Parity & Race-Condition Notes (`TeamRoom.js` & `OfflineSim.js`):**
- **`TeamRoom._doCast` `overload` + `chain_reaction` race:** `this.skills.cast()` (`L2095`) synchronously invokes `_dealDamage` -> `chain_reaction` (`L4320`), which consumes and resets `src._overloadCast = false`. Reading `ch._overloadCast` after `L2102` would silently drop `augProc: 'overload'` on instant skills. Always snapshot `const isOverload = augs.includes('overload') && nextCastCount % 4 === 0;` before `L2095`, assign `ch._overloadCast = isOverload;`, and check `if (okCast && isOverload)` after `L2102` (matching `OfflineSim.js:4438`).
- **`OfflineSim._damage` `crit` gating & `TeamRoom` non-champ `crit` damage:** In `OfflineSim.js:2366`, `this._noOnHit` is never set to `true`, so `if (!byPet)` at `L2370` currently lets skills and item ticks roll `didCrit`. Gate `didCrit` (and `crit`/`crit3` emission) to `const isAtk = !meta || meta.kind === 'atk';` inside `!byPet` for strict parity with `TeamRoom.js:4273`. In `TeamRoom.js:4432`, `clampedDmg` is block-scoped inside `if (t.etype === 'champ')`; hoist `let critReportDmg = Math.round(dealt);` before `L4398` and update `critReportDmg = clampedDmg;` inside the champ block so non-champion crits (minions, monsters, epics, structures) safely emit `Math.round(dealt)`.
- **`overclock` (`stackoverflow`, `items.js:37`) skill gating:** Gate `overclock` VFX emission (and damage multiplier check) to `kind === 'skill'` (`TeamRoom.js:4300`) and `meta?.kind === 'skill'` (`OfflineSim.js:2405`) so it matches `shared/moba/items.js:37` ("Skills deal +12% dmg to targets >50% HP").
- **`chain_reaction` target list:** Both `TeamRoom` and `OfflineSim` collect all non-dead enemy champions `foe` within `dist(foe, t) <= 140` (prioritizing `foe.id !== t.id` first for arc legs, capped at 4 arc endpoints). If only `t` is in radius, `targets` is `[]` and the VFX still plays an electric-cyan overload ring burst centered on `t`.

### 2.3 Detailed 3D Visual Specifications (`src/three/fx/statusfx.js` & `router.js`)

All new handlers live cleanly inside `createStatusFx` (`src/three/fx/statusfx.js`), receiving `{ THREE, root, pos, ent, kit, vfxPool, parts, sh, SH, floatNumber, suppressHpNum, units, isNearCam }` from `router.js`. Every persistent overlay tracks active champions in bounded pre-allocated slot maps (`<= 10` simultaneous champions) and cleans up automatically on expiration, champion death, FoW disappearance, or `dispose()`.

#### A. 3 Active `[1]` Items (`m.k === 'itemAct'`)

1. **`freeze_frame` (`item: 'stasis'` -- Golden Crystalline Breakpoint Shell + Frozen Clock Sigil, 2.0s):**
   - **Activation Burst:** White-gold flash (`SH.FLASH`, `sx: 1.5`, `dur: 0.24`, `0xfff6cc`) + `vfxPool` `shard` burst (`10/6/3` golden crystal splinters, `#ffd23f` -> `#fff9d6`) + `kit.pulseRim(id, 0xffd23f, 2.0, 0.35)`.
   - **Persistent Overlay (driven by `'stasis'` in `ch.buffs` or `ms` fallback, max 6 concurrent):**
     - **High / Med:** Borrow 1 pooled `dome` mesh (`geoKey: 'icosahedron'`, palette `{ base: '#3d2804', rim: '#ffd23f', hot: '#fff9d6', fresnelPower: 2.0, contactWidth: 0.45, hdrBoost: 1.75, additive: false }`, scale `[1.12, 1.48, 1.12]`, pos `(wx, 0.78, wz)`, static crystalline pose) + 1 pooled `sigil` mesh (`geoKey: 'plane'`, `style: 1` Clockwork Astrolabe from `VfxShaders.js:489`, `spinDir: 0.0`, `uTime: 0.0` so clock hands visibly FREEZE, primary `#ffd23f`, secondary `#ff9800`, core `#fff8d6`, scale `2.2`, flat at `y = 0.09`).
     - **Low / Lite:** 2 persistent `SH` shapes (`SH.HEX` gold `sx: 1.25` at `y = 0.10`, `SH.RING` bright gold `sx: 1.45` at `y = 0.85`), 0 `VfxPool` meshes.
     - **Champion Rig Freeze (`src/three/units/champions.js`):** When `hasBuffTag(tags, 'stasis')` is true, pass `animCtx.paused = true` into `this.rig.update(...)` so limbs freeze mid-stride/mid-cast, and override base emissive to warm golden breakpoint sheen (`0xffd23f * 0.34`).
   - **Release Shatter (when `'stasis'` clears):** `SH.RING` (`0xffd23f`, `sx: 1.6`, `dur: 0.32`) + `8/4/0` golden `shard` burst.

2. **`git_revert` (`item: 'cleanse'` -- Emerald Rewind Shockwave + Burst, 2.0s):**
   - **High / Med:** `vfxPool.spawnEffect({ dur: 0.78 })` with `sigil` (`style: 1` Clockwork Astrolabe, `spinDir: -2.4` reversing counter-clockwise, primary `#39ff14`, secondary `#6cffd6`, core `#ffffff`, expanding scale `0.9 -> 2.4` at `y = 0.12`) + `glint` burst (`14/8/0`, `#39ff14` -> `#ffffff`, rising `upMin: 1.8, upMax: 3.8`).
   - **All Tiers:** Dual expanding rings (`kit.ring` `r = 165 px`, `0x39ff14`, `0.42s`; inner `r = 115 px`, `0x6cffd6`, `0.36s`, delay `0.05s`) + 3 outward rewind chevrons (`SH.CHEVRON` at `0, 120, 240 deg`, `0x39ff14`) + `12/7/4` rising emerald particles (`parts.puff`) + `kit.pulseRim(id, 0x39ff14, 1.8, 0.45)`.

3. **`shadow_proxy` (`item: 'veil'` -- Translucent Digital Stealth Cloak + Shield Halo, 1.8s):**
   - **Activation Dissolve Burst:** Expanding violet hex vanish ring (`SH.HEX` `sx: 1.5`, `0xb084ff`, `dur: 0.38`) + dark-violet digital mist (`SH.BLOT` `0x2b1a4a`, `sx: 1.35`, `dur: 0.42`) + `14/8/4` upward violet-cyan glitch motes (`0xb084ff` / `0x6cffd6`) + `kit.pulseRim(id, 0xb084ff, 1.7, 0.40)`.
   - **Persistent Stealth Cloak (driven by `'stealth'` tag in `ch.buffs`):**
     - **Bug Fix (`champions.js:1280`, `units/index.js:454,628,658,680`, `objects.js:499`, `router.js:2840`):** Replace `c.stealthed` checks with `isStealthed(c)` (`!!(c.stealthed || hasBuffTag(c.buffs, 'stealth'))`). Self and allies render at `_alpha = 0.38` translucent digital cloak; enemies hide the champion in OfflineSim (matching online StateView behavior).
     - **Shield / Proxy Halo (visible to self & allies while `'stealth'` is active):** Rotating violet-cyan hex ground halo (`SH.HEX` `0xb084ff`, `sx: 1.15`, `alpha: 0.65`) + thin cyan outer ring (`SH.RING` `0x6cffd6`, `sx: 1.35`, `alpha: 0.48`) orbiting slowly around feet, plus subtle violet digital glitch dust (`parts.puff`, `6/s` high, `3/s` med, `0` low).

#### B. 7 Core Item Passives (`m.k === 'itemProc'`)

4. **`crit` / `crit3` (Sharp Orange-Red Lightning Flash + Oversized Bold Floating `CRIT!` Number):**
   - **Impact Flash:** Hot white-amber flash (`SH.FLASH`, `sx: 1.25`, `dur: 0.20`, `0xfff0c2`) + crossed razor slash bolts (`SH.STREAK` at `+38 deg` and `-38 deg`, `sx: 1.15, sz: 0.16`, `0xff4500` & `0xff9800`, `dur: 0.22`) + `SH.RAYS` starburst (`0xff6b1a`, `sx: 1.35`, `dur: 0.24`).
   - **High / Med:** 1 short vertical jagged `lightning` arc (`dur: 0.18`, `start: (wx, 2.1, wz)`, `end: (wx, 0.55, wz)`, palette `{ outer: '#661200', mid: '#ff4d00', hot: '#fff4c2', hdrBoost: 2.2 }`, `jitter: 0.28`; on `crit3`, widen by `1.25x` with electric gold core `#ffd23f`) + `8/5/0` hot-orange `glint` sparks.
   - **Rim & Micro-Shake:** `kit.pulseRim(id, 0xff5500, 1.65, 0.22)`; if `m.sid === source.localId`, `addShake(0.035)`.
   - **Oversized Bold Floating CRIT Damage Number (`router.js`):**
     - Extend `floatNumber(x, y, z, txt, color, opts = null)` to support `opts.style === 'crit'`:
       - Text: `${Math.round(m.dmg)}!` (strictly numeric + `!`, zero emojis).
       - Canvas texture (`192x84`, `font: '900 54px "Segoe UI", Arial, sans-serif'`), fiery vertical fill gradient (`#fff8cc` -> `#ff9800` -> `#ff2e1a`), crisp `9px` dark outline `#1a0400`, cached under key `'crit:' + txt` (shares the 120-entry LRU texture cap!).
       - Scale: `1.55x` standard floating number (`bw: 1.45, bh: 0.72`), punchy initial pop-in curve (`1.75x -> 1.12x` over `0.18s`), lifetime `1.15s`, `renderOrder = 64` (above normal numbers).
     - **Duplicate-Number Suppression:** Call `suppressHpNum(m.id, 180)` (180 ms per entity ID) so `pollHp(dt)` does not spawn a redundant plain white damage number on top of the oversized `NNN!` crit callout.

5. **`lifeline` (`proc: 'lifeline'` -- Golden Protective Dome Pop `<30% HP`):**
   - **High / Med:** `vfxPool.spawnEffect({ dur: 1.15 })` borrowing 1 `dome` (`geoKey: 'energyDome'`, palette `{ base: '#4a3204', rim: '#ffd23f', hot: '#fffbe0', fresnelPower: 1.9, contactWidth: 0.65, hdrBoost: 1.95, additive: true }`, rapid pop scale `0.35 -> 1.28` in `0.14s`, gentle pulse then smooth dissolve from `0.75s -> 1.15s` as `objects.js`'s persistent shield bubble sustains for the remaining 3s shield duration) + `14/8/0` golden `glint` burst.
   - **All Tiers:** Dual golden shockwaves (`kit.ring` `r = 155 px`, `0xffd23f`, `0.45s`; `kit.hex` `r = 118 px`, `0xfff3a8`, `0.50s`, delay `0.04s`) + `kit.pulseRim(id, 0xffd23f, 2.0, 0.45)` + `kit.light(x, y, 1.1, 0xffd23f, 12, 0.30)`.

6. **`thorns` (`proc: 'thorns'` -- High-Voltage Reflected Spark Arc Back to Attacker):**
   - **FoW Sanitized Source Guard:** Because Section 1.4 strips `sid`, `x0`, and `y0` when the defender is hidden in a bush/FoW, compute `const hasSrc = Boolean(m.sid || (Number.isFinite(m.x0) && Number.isFinite(m.y0)));`.
   - **High / Med (when `hasSrc`):** `vfxPool.spawnEffect({ dur: 0.24 })` borrowing 1 fractal `lightning` strip connecting live defender `chest` socket (`m.sid`) to live attacker `chest` socket (`m.id`) -- falling back to `(m.x0, m.y0)` -> `(m.x1, m.y1)` -- palette `{ outer: '#4a2400', mid: '#ffb833', hot: '#ffffff', hdrBoost: 2.1 }`, `jitter: 0.34`, `widthStart: 0.14, widthEnd: 0.06`, 24fps quantized seed.
   - **Low / Lite (when `hasSrc`):** Crisp dual `kit.line` segment (`0xffb833`, width `14 px`, `0.20s` + white core `6 px`).
   - **Defender & Attacker Accents:** When `hasSrc`, play defender amber hex deflection flash (`SH.HEX` `0xffb833`, `sx: 1.0`, `dur: 0.22`) + 4 outward barb streaks. Always (including when `!hasSrc` for a FoW-hidden defender) play the attacker-side amber-white spark hit burst (`6/4/2` sparks at attacker `m.id` / `(m.x, m.y)`) + `kit.pulseRim(m.id, 0xffb833, 1.2, 0.18)` without spawning any arc from an unknown origin.

7. **`frost` (`proc: 'frost'` -- Crystalline Ice Slow Ring Under Target, 1.5s):**
   - **Initial Freeze Burst:** `SH.HEX` ice-cyan flash (`0x72f6ff`, `sx: 1.2`, `dur: 0.30`) + `vfxPool` `shard` burst (`8/5/0` angular ice crystals, `#e8ffff` -> `#38bdf8`, `life: 0.45`) + `kit.pulseRim(id, 0x72f6ff, 1.35, 0.35)`.
   - **Persistent 1.5s Target-Following Ring (tracked in bounded `frostMap`, max 10):** Persistent `SH.HEX` (`0x38bdf8`, `sx: 1.05`, `z: 0.095`, slow rotation `0.6 rad/s`) + `SH.RING` (`0xb8f4ff`, `sx: 1.22`, `z: 0.09`, counter-rotating `-0.9 rad/s`) following `pos(id)` until `left <= 0` or target dies/vanishes. Chilly ice mist motes (`parts.puff`, `5/s` high, `2/s` med, `0` low).

8. **`grievous` (`proc: 'grievous'` -- Crimson Red-Lint Anti-Heal Warning Sigil Above Target, 3.0s):**
   - **Application Slash:** Crossed crimson lint X-slash (`SH.STREAK` `0xff2e4c`, `+45/-45 deg`, `sx: 0.85, sz: 0.14`, `dur: 0.24`) + `6/4/2` crimson sparks.
   - **Persistent Overhead Vector Warning Sigil (driven by `'grievous'` tag in `ch.buffs`, max 10 pooled `THREE.Sprite` slots sharing ONE cached `128x128` `CanvasTexture`):**
     - **Pure Canvas2D Vector Glyph (zero raw Unicode emojis):** Dark crimson octagonal shield backdrop (`rgba(28, 6, 12, 0.86)`) with bright `#ff2e4c` border; muted emerald medical cross inside (`#4ade80`, `alpha 0.55`) cleanly bisected by a bold `#ff2e4c` diagonal prohibition slash and a jagged red IDE-linter squiggle underline beneath the cross.
     - Floats smoothly at `head` socket `+ 0.72` world units (`y ~ 2.15`), gentle pulse scale `0.62..0.68`, `renderOrder = 59`, hidden automatically when champion dies, stealths from enemies, or `'grievous'` clears.
     - Paired with subtle crimson foot warning ring (`SH.RING`, `0xd92638`, `sx: 0.96`, `alpha: 0.42`, `z: 0.085`).

9. **`execute` (`proc: 'execute'` -- Crimson Slash Flare `<35% HP`):**
   - **High / Med:** `vfxPool.spawnEffect({ dur: 0.32 })` with sweeping `ribbon` (`geoKey: 'arcRibbon'`, palette `{ outer: '#3a040c', mid: '#ff1e3c', hot: '#ffd6dc', hdrBoost: 2.1, additive: true }`, yaw oriented along attacker->target angle, elevated at `y = 0.85`, rapid sweep dissolve) + `8/5/0` crimson `shard` burst.
   - **All Tiers:** Twin crimson-white diagonal `SH.STREAK` execute slashes (`0xff1e3c` / `0xffffff`, `sx: 1.25, sz: 0.20`, `dur: 0.24`) + `SH.FLASH` crimson core + `kit.pulseRim(id, 0xff1e3c, 1.8, 0.25)`.

10. **`anti_shield` (`proc: 'anti_shield'` -- Shattering Hex-Shield Shards):**
    - **High / Med:** `vfxPool.spawnEffect({ dur: 0.58 })` with `shard` burst (`14/8/0` razor hex-crystal shards spinning violently outward from `chest` socket, `speedMin: 2.6, speedMax: 5.8`, `colorA: '#38e8ff', colorB: '#ff4fa3', hdr: 1.9`).
    - **All Tiers:** Cracking dual hex burst (`SH.HEX` `0x38e8ff`, `sx: 1.35`, `dur: 0.32` + fractured `SH.HEX` `0xff4fa3`, `sx: 1.55`, `rot: 0.52`, `dur: 0.36`) + `6/4/2` cyan-magenta sparks + `kit.pulseRim(id, 0xff4fa3, 1.5, 0.25)`.
    - **On `m.broke === true`:** Crisp floating callout `SHIELD BREAK` (`#ff6ec7`, zero emoji) + `AudioManager.shieldBreak?.()` + wider shock ring (`SH.RING`, `sx: 1.85`, `0xff4fa3`, `dur: 0.40`).

#### C. 3 Code Augment Procs (`m.k === 'augProc'`)

11. **`chain_reaction` (`aug: 'chain_reaction'` -- Arcing Cyan Lightning Chain Between Enemies):**
    - **Primary Node Burst:** Electric-cyan flash (`SH.FLASH`, `0xe0ffff`, `sx: 1.3`, `dur: 0.24`) + AoE shockwave ring at true `m.r || 140` (`kit.ring(x, y, 140, 0x00e5ff, 0.44)`) + secondary ring (`0xc44dff` violet when `m.cascade === true` Cascade Overflow synergy, else `0x72f6ff`).
    - **Chained Arcs to `m.targets` (up to 4 on high, 2 on med, `kit.line` on low):**
      - `vfxPool.spawnEffect({ dur: 0.36 })` borrowing up to `N` fractal `lightning` strips jumping sequentially (`stagger 0.04s` per hop) from primary victim `chest` -> `target[0]` -> `target[1]` (or hub-to-spoke from primary victim to each nearby enemy in `140 px`), palette `{ outer: '#043852', mid: m.cascade ? '#70d6ff' : '#00e5ff', hot: '#ffffff', hdrBoost: 2.2 }`, `jitter: 0.38`.
      - Each chained target receives a cyan spark burst (`6/4/2` sparks) + `SH.RING` (`sx: 0.95`, `0x00e5ff`, `dur: 0.28`) + `kit.pulseRim(foe.id, 0x00e5ff, 1.4, 0.25)`.

12. **`overload` / `overclock` (`aug: 'overload'` | `'overclock'` -- Electric Violet Overload Halo):**
    - **High / Med:** `vfxPool.spawnEffect({ dur: 0.72 })` with `sigil` (`geoKey: 'plane'`, `style: 3` High-Voltage Oscilloscope Waveform Ring from `VfxShaders.js:503`, primary `#c44dff`, secondary `#e879f9`, core `#ffffff`, rising smoothly from `y = 0.35` to `y = 1.35` while scaling `1.45 -> 2.35`, tracking caster `pos(sid)`) + `12/7/0` violet `glint` bursts (`#c44dff` -> `#ffffff`).
    - **All Tiers:** Double violet shock rings (`SH.RING`, `0xc44dff`, `sx: 1.8`, `dur: 0.44`; inner `SH.HEX`, `0xe879f9`, `sx: 1.25`, `dur: 0.38`) + `10/6/3` electric-violet particles (`parts.puff`) + `kit.pulseRim(sid, 0xc44dff, 1.9, 0.45)` + `kit.light(x, y, 1.2, 0xc44dff, 11, 0.28)`.
    - **`itemProc` (`proc: 'overclock'` bonus alias for `stackoverflow` passive):** Compact violet waveform flare (`SH.RING` `0xc44dff`, `sx: 1.15`, `dur: 0.28` + `SH.RAYS` `0xe879f9`, `sx: 1.0`, `dur: 0.24` + `5/3/2` violet sparks) on the target hit.

13. **`last_stand` (`aug: 'last_stand'` -- Reinforced Amber Defensive Shell `<30% HP`, 3.0s):**
    - **Activation Pop:** Interlocking amber hex shockwave (`kit.hex(x, y, 135, 0xff9800, 0.46)`, `kit.ring(x, y, 160, 0xffd23f, 0.42)`) + `10/6/3` upward metallic amber sparks + `kit.pulseRim(id, 0xff9800, 1.9, 0.50)`.
    - **Persistent 3.0s Shell (driven by `'lastStand'` tag in `ch.buffs`, max 6 concurrent):**
      - **High / Med:** 1 pooled `dome` (`geoKey: 'domeHalf'`, palette `{ base: '#4a2204', rim: '#ff9800', hot: '#ffe8a0', fresnelPower: 2.6, contactWidth: 0.50, hdrBoost: 1.55, additive: false }`, scale `[1.06, 1.35, 1.06]`, centered at `(wx, 0.08, wz)`) + persistent ground `SH.HEX` (`0xff9800`, `sx: 1.18`, `alpha: 0.72`, slow counter-rotation `-0.8 rad/s`). Distinct amber faceted silhouette layers cleanly inside/alongside `lifeline`'s bright-gold pop if both trigger simultaneously.
      - **Low / Lite:** Dual persistent ground `SH.HEX` (`0xff9800`, `sx: 1.18`) + `SH.RING` (`0xffb833`, `sx: 1.32`, `alpha: 0.55`).

### 2.4 2D Phaser Parity (`src/scenes/TeamModeScene.js` & `src/entities/moba/MobaFx.js`)

- Add `NUM_STYLE.crit = { color: '#ff5a1f', size: 28, stroke: '#2b0800', rise: 60, life: 1.05 }` in `MobaFx.js`.
- In `TeamModeScene._onFx(m)`:
  - `case 'itemAct'`: `stasis` -> gold hex burst + `STASIS` info text + `AudioManager.itemStasis?.()`; `cleanse` -> emerald rewind burst + `AudioManager.itemCleanse?.()`; `veil` -> violet mist burst + `AudioManager.itemVeil?.()`.
  - `case 'itemProc'`: `crit`/`crit3` -> orange-red slash + spark burst + `this.fx.number(m.x, m.y - 54, `${m.dmg}!`, 'crit')` + `AudioManager.critHit?.()`; `lifeline` -> gold ring burst; `thorns` -> if `Number.isFinite(m.x0) && Number.isFinite(m.y0)` draw `this.fx.zap(m.x0, m.y0 - 30, m.x1, m.y1 - 30, 0xffb833)`, plus always play amber sparks at `(m.x, m.y - 30)`; `frost` -> cyan frost ring + sparks; `grievous` -> crimson X sparks; `execute` -> crimson slash; `anti_shield` -> cyan-magenta sparks + optional `SHIELD BREAK` text; `overclock` -> compact violet spark ring.
  - `case 'augProc'`: `chain_reaction` -> cyan ring + `this.fx.zap` to each target in `m.targets`; `overload` -> violet ring + sparks around caster; `last_stand` -> amber hex ring around defender.
- In `ChampionView._applyBuffs(str)`: render minimal persistent 2D tints/icons for `stasis` (gold tint), `grievous` (crimson anti-heal marker), and `lastStand` (amber ring) matching 3D.

---

## 3. Pillar 2 -- 3 Missing 3D CC Status VFX (`statusfx.js` + `champions.js` / `proc-anim.js`)

### 3.1 Root-Cause Bug Fix for `cc:air` Animation Detection

In `shared/moba/champions.js:160`, `CC_TYPES.airborne.tag` is `'air'`, so both `Cc.tags()` and `OfflineSim._ccTags()` emit `cc:air` into `TeamChamp.buffs`. Currently:
- `src/three/units/champions.js:518` checks `tags.includes('cc:knockup') || tags.includes('cc:airborne')` (misses `cc:air`).
- `src/three/units/proc-anim.js:1065` checks `buffs.includes('cc:airborne') || buffs.includes('cc:knockup')` (misses `cc:air`).

**Fix:** Update both predicates to match `cc:air` (via token-safe `hasBuffTag(tags, 'cc:air')` or checking `'cc:air'`, `'cc:airborne'`, `'cc:knockup'`) so airborne champions physically lift in 3D (`hipsY = 0.42 + ...`) and execute the `landSquashT` touchdown squash on landing. Also add `poly: 0x35e0c0` and `ground: 0x9aa7b8` to `CC_COL` in `router.js:103`.

### 3.2 Hybrid Sync Contract (`fx: cc`/`ccBreak` + `TeamChamp.buffs`)

Each of the 3 persistent 3D CC overlays is managed by `statusfx.js` in a bounded active map (`MAX_CC_OVERLAYS = 10` per CC kind, zero per-frame heap allocation):
- **Primary Source of Truth:** `statusFx.update(dt, st)` inspects `st.champions` every frame for `cc:air`, `cc:poly`, and `cc:ground` tags (plus `stasis`, `grievous`, `lastStand`, `stealth`). Any champion entering camera/FoW mid-CC immediately acquires its pooled overlay; any champion whose tag clears, dies, or exits FoW immediately releases its handles.
- **Event Enhancement:** `statusFx.onCc(m)` receives `{ k: 'cc', id, type, ms, sid, x, y }` to fire the crisp initial impact beat (and record `ms` duration for airborne lift-arc interpolation `u = age / dur`), and `statusFx.onCcBreak(m)` triggers immediate break/shatter VFX (e.g., wireframe shatter on cleansed `poly`).
- **Suppression of Generic Yellow Stun Stars:** In `router.js` (`case 'cc'`), do NOT push `airborne`, `poly`, or `ground` into the generic yellow orbiting-star `ccs[]` array; delegate them to `statusFx.onCc(m)` so their silhouettes stay crisp and uncluttered.

### 3.3 Exact 3D Visuals for the 3 Missing CC Statuses

#### 1. `airborne` (`cc:air` -- Vertical Lift Rings + Expanding Ground Shadow Disc)
- **Initial Launch Beat (`onCc`):** Updraft blast ring (`SH.RING`, `0xffe066`, `sx: 1.45`, `dur: 0.34`) + `10/6/3` upward wind particles (`vy: 2.8..5.0`, `0xe8f9ff` / `0xffe066`).
- **Persistent 3D Overlay (while `cc:air` active):**
  - **3 Stacked Vertical Updraft Lift Rings:** 3 persistent `SH.RING` handles stacked vertically around the airborne champion (`y0 = 0.22 + frac * 1.15`, wrapped cyclically across `0..1.35` world units at `1.8 cycles/s`, radius tapering `0.85 -> 0.58` as they rise, alternating gold `0xffe066` and crisp wind-white `0xe8f9ff`, alpha `0.78`). On low tier: 2 lift rings.
  - **Expanding Ground Shadow Disc:** Pooled dark radial ground shadow disc (`PlaneGeometry(1.5, 1.5).rotateX(-PI/2)`, shared radial-gradient `CanvasTexture` `rgba(4, 8, 16, 0.74) -> transparent`, `depthWrite: false`, `renderOrder = 3`, pool max `10`, 0 allocations after init) pinned flat at `(wx, 0.045, wz)`.
    - Scales dynamically with simulated lift curve `lift01 = Math.sin(clamp01(age / dur) * Math.PI)` (or steady `0.75` if `dur` unknown): `scale = 0.95 + 0.65 * lift01`, `opacity = 0.68 - 0.30 * lift01` -- expanding and softening on the floor as the champion rises higher, giving crystal-clear airborne height parallax!
  - **Touchdown Beat (when `cc:air` ends):** Crisp landing dust ring (`SH.RING`, `0xdbeafe`, `sx: 1.25`, `dur: 0.28`) + `6/3/0` ground dust puffs.

#### 2. `poly` (`cc:poly` -- Glowing Neon Wireframe Prism Cage Enveloping Champion)
- **Theme:** Wire's "Wireframed" CC transforms the victim into a glowing 3D CAD / debug-mesh wireframe bounding prism.
- **Initial Snap Beat (`onCc`):** Cyan-teal scan flash (`SH.FLASH`, `0x35e0c0`, `sx: 1.25`, `dur: 0.20`) + `kit.pulseRim(id, 0x35e0c0, 1.6, 0.35)`.
- **Persistent 3D Overlay (while `cc:poly` active, pool max `8`):**
  - **Shared Cage Geometry (0 runtime geometry builds):**
    - Outer orthogonal bounding frame: `vfxPool.borrowMesh('solid', 'cageFrame', { dark: '#043832', mid: '#35e0c0', core: '#e8fffb', fresnelPower: 1.6, hdrBoost: 1.75, additive: true })` on high/med, scaled `[1.05, 1.48, 1.05]` centered at `(wx, 0.04, wz)`, rotating gently (`ry += dt * 1.1`).
    - Inner neon wireframe prism (`LineSegments` built once from shared `new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.68, 0))`, `LineBasicMaterial({ color: 0x35e0c0, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })`, pool max `8`): counter-rotating (`ry -= dt * 1.6`) around `y = 0.80` on **ALL tiers** (including low/lite, where it provides a crisp 1-draw-call neon wireframe cage without heavy shaders!).
    - Ground wireframe footprint (`SH.HEX`, `0x35e0c0`, `sx: 1.08`, `alpha: 0.68`, `z: 0.09`).
- **Release / Cleanse Break Beat:** `8/4/0` neon-cyan `shard` burst + `SH.RING` (`0x35e0c0`, `sx: 1.4`, `dur: 0.26`).

#### 3. `ground` (`cc:ground` -- Chained Hex Anchor Grid Pinning Champion's Feet)
- **Theme:** Mod's "Grounded" mobility lock pins the champion's boots to the office floor with a locked hex-grid firewall anchor.
- **Initial Lock Beat (`onCc`):** Heavy metallic clamp ring (`SH.HEX`, `0x9aa7b8`, `sx: 1.35`, `dur: 0.28`) + 4 radial spark locks.
- **Persistent 3D Overlay (while `cc:ground` active, pool max `10`):**
  - **Chained Hex Anchor Grid (0 extra draw calls via `SH` instanced batch):**
    - Outer steel-slate hex anchor perimeter (`SH.HEX`, `0x9aa7b8`, `sx: 1.15`, `z: 0.09`, `alpha: 0.85`).
    - Inner crimson-locked warning hex (`SH.HEX`, `0xff5a5a`, `sx: 0.68`, `z: 0.095`, `rot: 0.5236`, `alpha: 0.72`).
    - **4 Diagonal Anchor Chain Tethers** at `45, 135, 225, 315 deg`: 4 `SH.STREAK` chain links spanning from radius `0.38` to `1.12` (`0xc8d3e0`, `sx: 0.38, sz: 0.09`, `z: 0.092`) pinned by 4 outer anchor bolts (`SH.PLUS` rotated `45 deg` at radius `1.15`, `0xff5a5a`, `sx: 0.20`) on high/med (on low tier: 2 orthogonal chain links + outer/inner hex).
  - **High Tier Accent:** Optional `vfxPool.borrowMesh('sigil', 'plane', { style: 5, primary: '#9aa7b8', secondary: '#ff5a5a', core: '#e2e8f0', spinDir: 0.15 })` at `(wx, 0.065, wz)` scale `2.1` when `activeMeshes < 40` headroom check passes.
  - **Mobility Denied Pulse (`fx: { k: 'deny' }`):** Flashes the active ground anchor grid bright crimson (`0xff3b52`, `alpha: 1.0`) for `0.25s` and plays the existing `deny` cross.

---

## 4. Pillar 3 -- Battlefield & Game-Feel 3D VFX

To keep `src/three/fx/router.js` modular and prevent merge hotspots with sibling specs, all three pooled battlefield combat-feel systems live in one new self-contained module: **`src/three/fx/battlefield.js`** (`createBattlefieldFx({ THREE, root, atlas, vfxPool, parts, sh, SH, units, source, isNearCam, terrainHeight })`). Epic pit arena mood lighting lives in `src/three/world/epics.js`, `src/three/world/lights.js`, and `src/three/world/index.js`.

### 4.1 Melee Weapon Ribbon Trails (`src/three/fx/battlefield.js` + `router.js`)

- **Trigger Condition:** In `router.js:onAtk(arr)`, whenever an attacking champion performs a melee basic attack (`f.champ && !a.r`) -- automatically covering all 15 melee champions (`stack, zero, guard, courier, dev, sprint, oncall, lex, closer, growth, ledger, roadmap, recruiter, em, cabler`) AND hybrid `cleaner` in melee `'mop'` stance -- invoke `battlefield.onMeleeAttack(a.f, f.champ, stance, isCrit)` (skipping only if `champAtk && champAtk.upgraded && champAtk.hasWeaponTrail === true`).
- **Pre-Allocated Dedicated Pool (Zero Contention with Skill `VfxPool`):**
  - Pre-allocate `MAX_WEAPON_TRAILS = 6` ribbon instances at init using `createRibbonTrail(14, createEnergyRibbonMaterial(atlas.noise, { additive: true, scrollSpeed: 3.2, hdrBoost: 1.65 }))` from `src/three/fx/vfx-kit/VfxGeometry.js:815`.
  - Active slot caps by quality tier: `high: 6`, `med: 3`, `low: 0` (completely disabled on `low` / `lite` or `reducedMotion`).
  - **Slot Reuse & Eviction:** If `attackerId` already owns an active trail slot (high attack speed), reset and reuse that slot in-place; if all tier slots are busy, evict the oldest slot (ring/LRU).
- **Per-Frame `weapon_tip` Socket Tracking (`stepWeaponTrails(dt, camPos)`):**
  - Swing duration: `activeDur = 0.24 s` (tracks `proc-anim.js`'s 3-beat `evalBasicAttack` wind-to-strike sweep), fade tail `0.24..0.34 s` (`totalDur = 0.34 s`).
  - On start: query `units.getSocketWorldPos(id, 'weapon_tip', _tipPos)` and call `slot.trail.reset(_tipPos)`. Store `lastTip.copy(_tipPos)`.
  - While `age <= activeDur`:
    - Query `units.getSocketWorldPos(id, 'weapon_tip', _tipPos)`.
    - **Teleport / Blink Guard:** If `_tipPos.distanceToSquared(slot.lastTip) > 4.0` (> 200 sim px single-frame jump) or entity died/culled, stop sampling (`slot.stopped = true`) and fast-fade over `0.06 s` so ribbons NEVER stretch across the map!
    - Push `_tipPos` into `slot.trail.push(_tipPos, camPos, width)` where `width = slot.baseWidth * Math.sin((age / activeDur) * Math.PI)`.
    - `baseWidth` by weapon archetype: heavy cleavers/slams (`stack, guard, lex, roadmap, ledger, em, dev`) = `0.30`; sweeping/hybrid (`cleaner, growth, oncall`) = `0.26`; fast blades/jabs (`zero, courier, sprint, closer, recruiter, cabler`) = `0.21`.
  - Palette: `outer` = dark tint (`0.25x` champion color), `mid` = stance color (`STANCE_COL[stance]`) or `CHAMPIONS[champ].color`, `hot` = `FLAIR[champ].c2` or `#ffffff`.
  - **Crit Upgrade:** If a `crit`/`crit3` `itemProc` arrives on the same frame (within `50 ms`) for `sid`, call `battlefield.boostMeleeTrailCrit(m.sid)` to hot-tint the active swing trail (`mid: '#ff5500', hot: '#fff4c2', hdrBoost: 2.1`) and widen `baseWidth *= 1.35`.
  - From `0.24..0.34 s`: smoothly ramp `uOpacity` `1.0 -> 0.0` and `uDissolve` `0.0 -> 0.88`; hide mesh (`visible = false`) on completion.

### 4.2 Pooled Ground Scorch / Cracked-Circuit Decals (`battlefield.js` + `VfxShaders.js`)

- **Architecture (1 Single Draw Call Total, Zero Allocation):**
  - Export `createScorchDecalMaterial(noiseTex)` in `src/three/fx/vfx-kit/VfxShaders.js`:
    - Instanced `ShaderMaterial` rendered on a single `THREE.InstancedBufferGeometry` copied from `PlaneGeometry(2, 2).rotateX(-Math.PI / 2)` with fixed capacity `MAX_DECALS = 16`.
    - Per-instance `InstancedBufferAttribute`s (`DynamicDrawUsage`):
      - `iTransform` (`vec4`): `(wx, wy, wz, radius)`
      - `iState` (`vec4`): `(age01, rotRad, styleId, seed)`
      - `iGlow` (`vec4`): `(glowR, glowG, glowB, opacity)`
    - `transparent: true`, `depthWrite: false`, `blending: THREE.NormalBlending`, `polygonOffset: true`, `polygonOffsetFactor: -1`, `polygonOffsetUnits: -1`, `renderOrder = 3`.
    - **Fragment Shader (NaN-safe, Programmer-Office Aesthetic):**
      - Rotates local `vUv` by `rotRad`, computes radial distance `r = length(p)`. Discards if `r > 1.0`.
      - Samples `uNoise` (`R` = charred soot mask, `A` = Voronoi fracture cracks) + orthogonal Manhattan PCB circuit traces (`abs(fract(p * 5.0) - 0.5)`) clipped inside the fracture radius.
      - Dark charred server-floor core `vec3(0.035, 0.045, 0.06)` blended with cooling thermal-ember circuit seams tinted by `vGlow.rgb`: bright ember glow (`1.35x` HDR during `age01 < 0.18`), cooling smoothly to subtle smolder (`0.30x`), then eroding cleanly via `smoothstep` over the final `28%` of lifetime (`age01: 0.72 -> 1.0`).
      - On `uLow > 0.5`: single noise tap, no ember flicker.
  - **Ring Buffer & Quality Tiers:**
    - `high`: cap `16`, lifetime `6.5s` (R impact) / `7.5s` (CI Runner ram) / `8.0s` (structure collapse).
    - `med`: cap `10`, lifetime `5.5s` / `6.5s` / `7.0s`.
    - `low`: cap `6`, lifetime `4.5s` / `5.0s` / `5.5s`.
    - Strict ring buffer (`cursor = (cursor + 1) % activeCap`) overwrites the oldest slot cleanly when full -- zero GC, zero array growth.
  - **Height Clamping:** Place decal at `wy = Math.max(0.042, terrainHeight(wx, wz) + 0.042)` (skip spawning in deep cooling-channel river where `terrainHeight < -0.14` so charred scorch marks never float over river water).
  - **Exact Trigger Hooks in `router.js`:**
    1. **Ultimate Impacts (`m.slot === 'r'`):** Spawn decal (`styleId = 0`, radius `clamp((m.r || 150) * S * 0.95, 1.2, 2.9)`, glow = skill color) on ultimate detonation (`circle` after delay, `area` after delay, `tgt` impact, `proj` `onEnd`, `dash` landing, and `statusfx` `rush` `phase === 'land'`). Dedup per `(sid, Math.floor(t * 2))` so multi-projectile ultimates stamp 1 primary impact crater rather than 5 overlapping decals.
    2. **CI Runner Tower Rams (`siegeRam` / `heraldSlam`):** Spawn decal (`styleId = 1`, radius `2.45`, glow `0xff9800`) at `(ix, iy)`.
    3. **Tower / Inhibitor / Core Collapses:** Spawn decal (`styleId = 2`, radius `2.65` for tower/inhibitor, `4.20` for Core, glow = team color or `0xff8c32` / `0xffd23f`) in `triggerTowerCollapse` and `triggerCoreCollapse`.

### 4.3 Fountain Data-Heal Stream & 3D Last-Hit Gold Coin Parabolic Arc (`battlefield.js`)

#### A. Fountain Data-Heal Stream (Zero Extra Packets, Zero Extra Draw Calls)
- **Pure Client-Side State Derivation (`stepFountainHeal(dt, st)`):**
  - Iterate `st.champions` every frame while `st.phase === 'playing'`.
  - Resolve own fountain center `f = (source.world?.fountain?.[ch.team]) || FOUNTAIN[ch.team]` (`blue: {380, 5620}`, `red: {5620, 380}`, `FOUNTAIN_RADIUS = 380`).
  - Active when `!ch.dead && isNearCamSim(ch.x, ch.y)` AND `hypot(ch.x - f.x, ch.y - f.y) <= FOUNTAIN_RADIUS` AND `((ch.hp < ch.maxHp - 2) || (ch.maxMana > 0 && ch.mana < ch.maxMana - 2))`.
  - Track per-champion emission accumulator in a bounded `Map` (`<= 10` entries).
  - **Visuals (using existing `parts.puff` + `sh.add`):**
    - Rising emerald data motes (`0x39ff9a` / `0x7ed957`) when `hp < maxHp - 2`, rising cyan mana motes (`0x38e8ff` / `0x0ac8b9`) when `mana < maxMana - 2` (interleaved when both are recovering!).
    - Spawn around radius `0.42..0.78` around champion feet, spiraling gently upward (`vy: 1.5..2.6`, subtle tangential orbit, `life: 0.65..0.95 s`, `size: 0.11..0.15`).
    - Cadence: `high: 14 particles/s`, `med: 8/s`, `low: 4/s`; `reducedMotion: 4/s` vertical drift with zero orbit spin.
    - Rising emerald-cyan `SH.PLUS` data-heal cross every `0.42 s` (high/med only) at `y = 0.25`, `sx: 0.48`, `dur: 0.55 s`.
    - Stops cleanly the moment HP and Mana reach full or champion steps outside `FOUNTAIN_RADIUS`.

#### B. 3D Last-Hit Gold Coin Parabolic Arc (1 Single Draw Call Total)
- **Wire Trigger:** Existing `gold` message extended with optional `{ id: ch.id, src: 'minion'|'monster'|'epic'|'champ'|'plate'|'tower' }` in `TeamRoom._giveGold` (`TeamRoom.js:4642`) and `OfflineSim.js` (`L2613, 2659, 2823, 2841`).
- **Pre-Allocated Instanced Coin Pool (`MAX_COINS = 24`, 1 Draw Call):**
  - Shared coin geometry: flat beveled 10-sided gold token (`new THREE.CylinderGeometry(0.14, 0.14, 0.042, 10)`, rotated `rotateZ(Math.PI * 0.5)` so the coin stands edge-on and tumbles crisply in flight).
  - Shared material: `new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })` with per-instance HDR warm gold color (`(1.42, 1.12, 0.28)` -> subtle selective bloom glint without blinding!).
  - Single `THREE.InstancedMesh(coinGeo, coinMat, 24)` (`DynamicDrawUsage`, `frustumCulled = false`, `renderOrder = 14`, hidden when `activeCount === 0`).
  - Active slot caps by tier: `high: 24`, `med: 12`, `low: 6`.
- **Spawn & Homing Trajectory (`onGoldCoin(m)`):**
  - Resolve recipient ID `targetId = m.id || source.localId` and recipient entity `rec = ent(targetId)`.
  - Skip arc if `!rec || rec.dead` or origin-to-recipient distance is `< 30 px` or `> 1650 px` (still show the `+Ng` floating number!).
  - Coin count by reward tier:
    - Lane minion (`src === 'minion'` or `n < 45`): `high: 2`, `med: 1`, `low: 1`.
    - Siege minion / jungle monster (`n >= 45 && n < 120`): `high: 3`, `med: 2`, `low: 1`.
    - Epic / champion kill / tower plate (`n >= 120`): `high: 5`, `med: 3`, `low: 2`.
  - Each coin slot stores `{ active, age, dur, delay, sx, sy, sz, apex, latX, latZ, spin, targetId, trailAcc }` (zero heap objects created at runtime!):
    - `delay = i * 0.045 s`, `dur = 0.44 + i * 0.035 s`, `apex = 1.45 + rnd(0.55)`.
    - Every frame: query live `units.getSocketWorldPos(slot.targetId, 'chest', _coinEnd)` so coins curve smoothly into moving/kiting killers!
    - Quadratic arc: `u = clamp01((age - delay) / dur)`, ease-in-out `e = u * u * (3 - 2 * u)`, `pos = lerp(start, end, e) + lateral * sin(u * PI) + Y(sin(u * PI) * apex)`.
    - Rapid coin tumble (`rotY = age * 12.5`, `rotX = age * 5.0`), scale pop-in (`0.4 -> 1.0 -> 0.55`).
    - Subtle golden sparkle trail (`parts.puff`, `0xffd23f`, high/med only, every `0.07s`).
    - **Arrival Pop (`u >= 1.0`):** `SH.FLASH` (`0xfff3a8`, `sx: 0.55`, `dur: 0.16`) + `3` gold sparks + subtle `units.pulseRim(targetId, 0xffd23f, 0.85, 0.14)` on first coin arrival + `AudioManager.coinCollect?.()` (throttled `>= 180 ms`).
- **2D Parity (`MobaFx.js`):** Extend `MobaFx.gold(x, y, n, targetId)` so 1-3 pooled golden coin dots arc parabolically toward `this.posOf(targetId)` on 2D Phaser before fading at the killer.

### 4.4 Dynamic Epic Pit Arena Mood Lighting (`epics.js`, `lights.js`, `world/index.js`)

#### A. Pit Engagement Detection & Upper-Pit CI Runner Awareness (`src/three/world/epics.js`)
- Import `parseObjectivesState` from `../../../shared/moba/rules.js` (already synced into `TeamState.objectivesJson`).
- On `epics.update(ctx)`:
  1. **Upper Pit Occupant & Countdown Sync:** Check `obj = parseObjectivesState(st)`. While `!obj.heraldDone && (obj.heraldUp || obj.heraldAt > now)`, drive `uni.uB` from `obj.heraldUp` / `obj.heraldAt` and set new uniform `uUpperHerald.value = 1.0` (switches upper pit pad palette from crimson `THE DEADLINE` `vec3(1.0, 0.22, 0.30)` to industrial CI-amber `vec3(1.0, 0.56, 0.10)`!). Once `obj.heraldDone`, `uUpperHerald.value = 0.0` and `uni.uB` tracks `st.epicDeadlineAt`.
  2. **Live Combat Engagement Weight (Zero Allocation):** Scan `st.units` for alive epics (`u.kind === 'golden' | 'herald' | 'deadline'`). An epic is actively engaged (`wantEng = 1.0`) if:
     - `(u.maxHp > 0 && u.hp < u.maxHp * 0.995)` (epic has taken damage / is fighting), OR
     - At least one alive champion is within `440 px` of the pit center (`wantEng = 0.55` pre-pull standoff tension!).
     - Smooth exponential ramp: `eng += (wantEng - eng) * (1 - Math.exp(-dt * (wantEng > eng ? 3.2 : 1.3)))`.
     - Write `uni.uA.value.w = engGolden` (`0..1`) and `uni.uB.value.w = engUpper` (`0..1`).
  3. **Pit Pad Shader Surge (`PAD_FRAG` in `epics.js`):**
     - When `s.x > 0.5` (boss alive) and `s.w > 0.01`:
       - Accelerate pulse rate: `float engPulse = 0.5 + 0.5 * sin(uTime * mix(3.0, 8.2, s.w));` (clamped steady `0.5` when `uReducedMotion > 0.5`).
       - Add inward-converging tactical alert scan-ring: `float scanR = fract(1.0 - uTime * 0.65); float scanRing = smoothstep(0.06, 0.0, abs(r - scanR)) * s.w * 0.55;`.
       - Boost outer chevron rim & focal ring emission into controlled selective HDR (`1.0 + s.w * (0.28 + 0.18 * engPulse)`).
  4. **Merged Pit Pylon Beacon Glow Mesh (`epic-beacons` -- 1 Draw Call, High/Med Only):**
     - Build 1 merged `BufferGeometry` placing 6 small faceted emitter crystals atop the 4 existing pit pylon caps and 2 shrine alarm crowns (vertex attribute `aId`: `0` = Golden Bug pit, `1` = Upper pit).
     - Driven by a lightweight `ShaderMaterial` sharing `uTime`, `uA`, `uB`, `uUpperHerald` (1 draw call on `high`/`med`, hidden on `low`/`lite`). Idle emission stays strictly `< 0.85` (zero idle bloom); when `s.w > 0.1`, smoothly pulses to `1.15..1.42` HDR glow matching the engaged boss's theme color (royal gold, CI amber, or crimson alarm).
  5. **Expose Read-Only Telemetry:** `epics.getEngagement()` returns a pre-allocated scratch object `{ golden: engGolden, upper: engUpper, upperKind: isHerald ? 'herald' : 'deadline' }` (zero allocation).

#### B. Restrained Local Arena Rim & Atmosphere Mood Shift (`src/three/world/lights.js` & `world/index.js`)
- Add 3 zero-allocation presets to `ATMO_PRESETS` in `src/three/world/lights.js:15` (strictly `<= 22%` chromatic shift so telegraphs and HP bars stay 100% legible):
  ```js
  pit_golden: {
    fogCol: new THREE.Color(0x151513), fogMul: 1.04,
    sunCol: new THREE.Color(0xfff0cc), hemiCol: new THREE.Color(0xd2e2f5),
    rimCol: new THREE.Color(0xffc83b), rimMid: 0.72, rimAmp: 0.12, rimFreq: 3.2, rimSteady: 0.70,
    moteTint: new THREE.Vector3(1.14, 1.04, 0.78),
  },
  pit_herald: {
    fogCol: new THREE.Color(0x171211), fogMul: 1.05,
    sunCol: new THREE.Color(0xffe6cc), hemiCol: new THREE.Color(0xcad8f0),
    rimCol: new THREE.Color(0xff8c24), rimMid: 0.74, rimAmp: 0.14, rimFreq: 3.8, rimSteady: 0.72,
    moteTint: new THREE.Vector3(1.16, 0.94, 0.74),
  },
  pit_deadline: {
    fogCol: new THREE.Color(0x1b1015), fogMul: 1.08,
    sunCol: new THREE.Color(0xffd8cc), hemiCol: new THREE.Color(0xc8bede),
    rimCol: new THREE.Color(0xff3b52), rimMid: 0.80, rimAmp: 0.16, rimFreq: 4.4, rimSteady: 0.76,
    moteTint: new THREE.Vector3(1.18, 0.80, 0.84),
  },
  ```
- In `src/three/world/index.js:deriveAtmosphereMode(st, srvNow, focusSimX, focusSimY)`:
  - Priority order:
    1. `crunch` (`matchMs >= CRUNCH_MS`)
    2. Engaged Epic Pit **within `1350 px` of camera ground focus (or local champion)**:
       - `eng.upper >= 0.35 && dist(focus, EPIC_SPOTS.deadline) <= 1350` -> `eng.upperKind === 'herald' ? 'pit_herald' : 'pit_deadline'`
       - `eng.golden >= 0.35 && dist(focus, EPIC_SPOTS.golden) <= 1350` -> `'pit_golden'`
    3. `deadline_blue` / `deadline_red` (active team Deadline buff)
    4. `normal`
  - **Quality & Accessibility Compliance:**
    - `reducedMotion`: `lights.setAtmosphere` already sets `wantRimAmp = 0` and uses `rimSteady` with smooth exponential crossfade; `epics.js` clamps `engPulse = 0.5` and freezes scan-ring animation.
    - `low / lite`: rim light and motes remain disabled; player still receives the subtle fog shift + low-cost `epic-pad` pulse with 0 added draw calls.

---

## 5. Performance Budgets, Draw-Call Accounting & WebGL Memory-Leak Caps

### 5.1 Net Draw-Call Budget Delta

| Subsystem | High Tier | Med Tier | Low / Lite Tier | Idle Draw Calls |
|---|---:|---:|---:|---:|
| 13 Item/Augment VFX (`statusfx.js`) | `0..3` (reuses `VfxPool` + `SH` + `parts` + 1 pooled Grievous sprite) | `0..2` | `0..1` (`SH` + `parts` + Grievous sprite) | `0` |
| 3 CC Overlays (`airborne`, `poly`, `ground`) | `0..2` per CC'd champ (pooled shadow disc / wireframe prism) | `0..2` | `0..1` (wireframe `LineSegments` / `SH`) | `0` |
| Melee Weapon Ribbon Trails (`battlefield.js`) | `<= 6` (dedicated pool) | `<= 3` | `0` (disabled) | `0` |
| Ground Scorch / Circuit Decals (`battlefield.js`) | `1` (`InstancedMesh`, cap 16) | `1` (cap 10) | `1` (cap 6) | `0` (mesh hidden when `count === 0`) |
| Fountain Data-Heal Stream (`battlefield.js`) | `0` (rides `parts` + `SH`) | `0` | `0` | `0` |
| 3D Last-Hit Gold Coin Arc (`battlefield.js`) | `1` (`InstancedMesh`, cap 24) | `1` (cap 12) | `1` (cap 6) | `0` (mesh hidden when `count === 0`) |
| Epic Pit Beacons (`epics.js`) | `1` (merged `epic-beacons`) | `1` | `0` (hidden) | `1` (`0` on low) |
| **Total Steady-State Worst-Case Delta** | **`+3` persistent + `<= 6` transient** | **`+3` + `<= 3`** | **`+2` peak (`0` idle)** | **`+1` high/med, `0` low** |

All budgets remain well within the `VfxPool` desktop (`<= 45` VFX draw calls) and mobile/low (`<= 20` VFX draw calls) ceilings.

### 5.2 Strict WebGL Memory-Leak & Zero-Allocation Caps

Every new GPU resource MUST be pre-allocated once or cached with a hard cap and explicitly freed in `dispose()`:

| Resource | Hard Cap | Per-Frame Heap Alloc | Disposal Owner |
|---|---|---|---|
| `floatNumber` `numTex` cache (incl. `crit:` keys) | `<= 120` `CanvasTexture`s (existing LRU clear) | `0` | `router.js:dispose()` |
| `grievous` warning sigil `CanvasTexture` | Exactly `1` shared `128x128` texture | `0` | `statusfx.js:dispose()` |
| `grievous` sprite pool (`SpriteMaterial`) | `<= 10` pooled `Sprite`s | `0` | `statusfx.js:dispose()` |
| `airborne` shadow disc `CanvasTexture` & `PlaneGeometry` | Exactly `1` shared tex + `1` shared geo, `<= 10` pooled meshes | `0` | `statusfx.js:dispose()` |
| `poly` wireframe `EdgesGeometry` & `LineBasicMaterial` | Exactly `1` shared geo + `1` shared mat, `<= 8` pooled `LineSegments` | `0` | `statusfx.js:dispose()` |
| Melee weapon trails (`createRibbonTrail` + `ShaderMaterial`) | Fixed `6` geometries + `6` materials | `0` | `battlefield.js:dispose()` |
| Ground scorch decals (`InstancedBufferGeometry` + `ShaderMaterial`) | Fixed `1` instanced geo (cap `16`) + `1` mat | `0` | `battlefield.js:dispose()` |
| Gold coin arcs (`CylinderGeometry` + `InstancedMesh` + mat) | Fixed `1` geo + `1` instanced mesh (cap `24`) + `1` mat | `0` | `battlefield.js:dispose()` |
| Epic pit beacons (`BufferGeometry` + `ShaderMaterial`) | Fixed `1` merged geo + `1` mat | `0` | `world/index.js:disposeTree(root)` |
| Active tracking maps (`frostMap`, `stasisMap`, `lastStandMap`, `ccMap`, `fountainAcc`, `critSuppressUntil`) | Hard cap `<= 16` entries per Map, cleared on `phase !== 'playing'` & `dispose()` | `0` (pooled record structs) | `statusfx.js:dispose()` / `battlefield.js:dispose()` / `router.js:dispose()` |

### 5.3 Zero-Emoji Mandate

- **Zero raw Unicode emoji characters** (`\p{Extended_Pictographic}`) in:
  - Any new 3D Canvas2D sprite texture (`grievous` warning sigil, `CRIT!` numbers, `SHIELD BREAK` callouts).
  - Any active-item `announce` titles updated by this spec (`OfflineSim.js:2944, 2949, 2955`: strip the leading Unicode emoji prefixes (`U+23F8`, `U+21A9`, `U+1F576` + `U+FE0F`) so titles become plain `'STASIS (2s)'`, `'CLEANSED'`, `'SHADOW VEIL'`).
  - Any code comments, debug labels, or smoke test assertions introduced by this overhaul.
- All 3D glyphs use crisp Canvas2D geometric paths, SDF shaders, or high-contrast bold ASCII typography (`"Segoe UI", Arial, sans-serif` — drop `"Segoe UI Emoji"` from `crit` rendering!).

---

## 6. Audio Cues (`src/core/AudioManager.js` & `src/three/core/Renderer.js`)

Add six lightweight, zero-dependency procedural Web Audio SFX methods on `AudioManager` (routed through the existing `sfx` bus with spatial panning and throttling):

| Method | Throttle | Procedural Synthesis Recipe | Triggered By |
|---|---:|---|---|
| `itemStasis(spatial)` | `200 ms` | Crystalline high-Q bandpass shimmer (`1760 -> 2637 Hz`, triangle + sine harmonic, `260 ms`, gain `0.16`) | `fx` `itemAct` (`item === 'stasis'`) |
| `itemCleanse(spatial)` | `200 ms` | Upward reverse-sweep chime (`440 -> 880 -> 1320 Hz`, triangle wave, `210 ms`, gain `0.15`) | `fx` `itemAct` (`item === 'cleanse'`) |
| `itemVeil(spatial)` | `200 ms` | Soft filtered digital noise whoosh (bandpass `900 -> 320 Hz`, `180 ms`, gain `0.12`) | `fx` `itemAct` (`item === 'veil'`) |
| `critHit(spatial)` | `110 ms` | Crisp transient crack (`3200 Hz` bandpass noise `35 ms`) + metallic punch (`520 -> 180 Hz`, sawtooth `75 ms`, gain `0.15`) | `fx` `itemProc` (`proc === 'crit'\|'crit3'`) |
| `shieldBreak(spatial)` | `160 ms` | Shattering high glass-crack burst (`2800 -> 1200 Hz`, `95 ms`) + descending tone (`780 -> 310 Hz`, gain `0.16`) | `fx` `itemProc` (`proc === 'anti_shield' && m.broke`) |
| `coinCollect(spatial)` | `180 ms` | Bright dual-note metallic coin ping (`1318 Hz` 45 ms -> `1760 Hz` 95 ms, sine/triangle, gain `0.11`) | 3D gold coin arrival at local killer (`battlefield.js`) |

In `src/three/core/Renderer.js:wire()` (`sub('fx', ...)`): route `itemAct`, `itemProc`, and `augProc` explicitly to these spatial cues and return early before `SKILL_FX` fallback so item/augment procs never trigger generic champion skill-cast sounds.

---

## 7. Exact File Touchpoint Map & Implementation Sequence

### 7.1 File Touchpoint Summary

| Wave | File | Change Type | Summary |
|---|---|---|---|
| **Wave 1 (Sim & Parity)** | `server/rooms/TeamRoom.js` | Edit | Sync `'stasis'`, `'grievous'`, `'lastStand'` in `_buffTags`; emit `itemAct` (with `veil` emitted before `_stealthUntil`), all 7 `itemProc` + `overclock`, all 3 `augProc`; FoW-safe victim-proc filtering in `_fx`; add optional `id`/`src` on `_giveGold`. |
| **Wave 1 (Sim & Parity)** | `src/entities/moba/OfflineSim.js` | Edit | Exact 1:1 parity for `buffs` tags, `itemAct`/`itemProc`/`augProc` emissions, `gold` `id`/`src`, and strip raw Unicode emojis from active-item `announce` titles. |
| **Wave 2 (3D Core VFX)** | `src/three/fx/vfx-kit/VfxShaders.js` | Edit | Export `createScorchDecalMaterial(noiseTex)`. |
| **Wave 2 (3D Core VFX)** | `src/three/fx/battlefield.js` | **NEW** | Dedicated zero-alloc pooled controller for melee weapon ribbon trails, instanced ground scorch decals (cap 16), fountain data-heal stream, and instanced 3D gold coin parabolic arcs (cap 24). |
| **Wave 2 (3D Core VFX)** | `src/three/fx/statusfx.js` | Edit | Add `itemAct`, `itemProc`, `augProc`, `onCc`/`onCcBreak`, persistent pooled overlays (`stasis`, `veil`, `frost`, `grievous`, `last_stand`, `airborne`, `poly`, `ground`), `update(dt, st)`, `setQuality`, `setReducedMotion`, `dispose`. |
| **Wave 2 (3D Core VFX)** | `src/three/fx/router.js` | Edit | Wire `statusFx` lifecycle & `battlefield` hooks; upgrade `floatNumber` (`crit` style + `suppressHpNum`); update `CC_COL`; fix `stealth` tag check in `stepReleaseSouls`; keep emote section (`L2459-2812`) untouched to avoid merge conflict with Spec D. |
| **Wave 3 (Rig, World & Audio)** | `src/three/units/champions.js` | Edit | Fix `cc:air` detection; add `'stasis'` rig freeze + gold sheen; fix `'stealth'` tag translucency. |
| **Wave 3 (Rig, World & Audio)** | `src/three/units/proc-anim.js` | Edit | Fix `cc:air` detection in `parseCCFromBuffs`. |
| **Wave 3 (Rig, World & Audio)** | `src/three/units/index.js` | Edit | Fix `'stealth'` tag enemy hiding alongside `c.stealthed`. |
| **Wave 3 (Rig, World & Audio)** | `src/three/fx/objects.js` | Edit | Fix `'stealth'` tag check in `champPass` (`L499`) and add `itemAct`/`itemProc`/`augProc` to `NO_CAST`. |
| **Wave 3 (Rig, World & Audio)** | `src/three/world/epics.js` | Edit | Add `CI Runner` amber mode + engagement ramp (`uA.w`/`uB.w`), `epic-beacons` merged pylon glow mesh, and `getEngagement()`. |
| **Wave 3 (Rig, World & Audio)** | `src/three/world/lights.js` | Edit | Add `pit_golden`, `pit_herald`, `pit_deadline` presets to `ATMO_PRESETS`. |
| **Wave 3 (Rig, World & Audio)** | `src/three/world/index.js` | Edit | Update `deriveAtmosphereMode()` with `1350 px` proximity check to engaged epic pits. |
| **Wave 3 (Rig, World & Audio)** | `src/core/AudioManager.js`, `src/three/core/Renderer.js` | Edit | Add 6 procedural SFX cues and spatial routing for `itemAct` / `itemProc` / `augProc`. |
| **Wave 4 (2D Parity & Tests)** | `src/scenes/TeamModeScene.js`, `src/entities/moba/MobaFx.js`, `src/entities/moba/ChampionView.js` | Edit | 2D parity handlers (`itemAct`, `itemProc`, `augProc`, `NUM_STYLE.crit`, 2D gold coin arc particles, `stasis`/`grievous`/`lastStand` indicators). |
| **Wave 4 (2D Parity & Tests)** | `server/tests/vfx_overhaul_smoke.mjs` | **NEW** | Headless deterministic smoke test suite verifying all contracts. |
| **Wave 4 (2D Parity & Tests)** | `tools/check.mjs` | Edit | Register `'node server/tests/vfx_overhaul_smoke.mjs'` in the hardcoded `SMOKE` array (`L8-17`) so `npm run check` executes it. |

**Cross-Spec Merge Safety:** Note that `src/three/fx/router.js` is also touched by Spec D (Emote Wheel in `playMasteryEmote`, lines `2459-2812`). Implementing Pillar 1/2/3 logic primarily inside `statusfx.js` and the new `battlefield.js` keeps our `router.js` edits minimal and completely disjoint from the emote block.

---

## 8. Automated Smoke Tests (`server/tests/vfx_overhaul_smoke.mjs` & `tools/check.mjs`)

Create `server/tests/vfx_overhaul_smoke.mjs` and register `'node server/tests/vfx_overhaul_smoke.mjs'` in the `SMOKE` array of `tools/check.mjs:8-17` (which does NOT auto-discover `server/tests/*`) so `npm run check` executes it automatically. The suite runs headless with a deterministic fake clock (`Date.now`) and zero browser/socket dependencies:

1. **Schema Wire-Index Immutability Check:**
   - Assert `server/game/moba/schema.js` exports identical property lists/order on `TeamChamp`, `TeamUnit`, `TeamStructure`, `TeamScore`, and `TeamState` (zero unexpected schema edits).
2. **All 3 Active `[1]` Items (`TeamRoom` + `OfflineSim` Parity):**
   - Equip `freeze_frame` -> trigger active -> assert `fx` `{ k: 'itemAct', item: 'stasis', ms: 2000 }` emitted in both, `'stasis'` present in `TeamChamp.buffs` during 2s and cleared after, and zero raw Unicode emojis in `OfflineSim` announce title.
   - Equip `git_revert` -> stun champion, trigger active -> assert `fx` `{ k: 'itemAct', item: 'cleanse' }` emitted in both, stun cleared, zero raw emoji in announce.
   - Equip `shadow_proxy` -> trigger active in open vision -> assert `fx` `{ k: 'itemAct', item: 'veil' }` delivered to visible enemy AND ally, `'stealth'` present in `buffs`; repeat while hidden inside isolated bush -> assert enemy client receives ZERO `itemAct` `veil` leak!
3. **All 7 Core Item Passives + `overclock` (`TeamRoom` + `OfflineSim` Parity):**
   - `crit3` (3rd AA with `crit_compiler`): assert `{ k: 'itemProc', proc: 'crit3', dmg > 0 }` emitted in both against both a champion target AND a non-champion (minion/monster) target; also assert `OfflineSim` skill hits with `crit_compiler` / `ultrawide` NEVER emit `crit`/`crit3` (matching `TeamRoom` basic-attack-only gating).
   - `lifeline` (`guardian_backup`, take hit dropping `<30% HP`): assert `{ k: 'itemProc', proc: 'lifeline', ms: 3000 }` emitted once and respects `45s` CD.
   - `thorns` (`thornmail_rack`, take AA): assert `{ k: 'itemProc', proc: 'thorns', x0, y0, x1, y1, dmg > 0 }` emitted and throttled (`>= 250 ms`); also assert when defender is bush-hidden, attacker client receives `thorns` with `sid`/`x0`/`y0` stripped and `statusfx.js` guards `hasSrc` cleanly.
   - `frost` (`frost_cache`, land skill): assert `{ k: 'itemProc', proc: 'frost', ms: 1500 }` emitted and throttled (`>= 400 ms`).
   - `grievous` (`grievous_linter`, deal damage): assert `{ k: 'itemProc', proc: 'grievous', ms: 3000 }` emitted and `'grievous'` tag synced in `buffs`.
   - `execute` (`gauntlet`, hit target `<35% HP`): assert `{ k: 'itemProc', proc: 'execute' }` emitted and throttled (`>= 350 ms`).
   - `anti_shield` (`shield_breaker`, damage shielded target until break): assert `{ k: 'itemProc', proc: 'anti_shield', broke: true }` emitted on shield shatter.
   - `overclock` (`stackoverflow`, land skill on `>50% HP` target vs basic attack): assert `{ k: 'itemProc', proc: 'overclock' }` emits on `kind === 'skill'` and NOT on basic attacks.
   - Hidden-bush attacker FoW test: enemy in isolated bush procs `frost` / `grievous` on visible blue champion -> assert blue client receives `itemProc` with `sid` stripped (zero hidden-position leak).
4. **All 3 Code Augment Procs (`TeamRoom` + `OfflineSim` Parity):**
   - `chain_reaction`: cast skill on clustered enemies -> assert `{ k: 'augProc', aug: 'chain_reaction', r: 140 }` emitted in BOTH `TeamRoom` and `OfflineSim` with `targets` array; verify bush-hidden secondary target is filtered out of enemy team's `targets`!
   - `overload` (including simultaneous `chain_reaction` race regression): cast 4 skills on a champion holding BOTH `overload` and `chain_reaction` (with an instant skill on cast #4) -> assert BOTH `{ k: 'augProc', aug: 'overload' }` AND `{ k: 'augProc', aug: 'chain_reaction', cascade: true }` emit cleanly on cast #4 in both `TeamRoom` and `OfflineSim`.
   - `last_stand`: drop champion `<30% HP` -> assert `{ k: 'augProc', aug: 'last_stand', ms: 3000 }` emitted AND `'lastStand'` tag present in `buffs` for 3s.
5. **3 Missing CC Statuses (`airborne`, `poly`, `ground`) & `cc:air` Detection:**
   - Apply `airborne`, `poly`, and `ground` in `TeamRoom` and `OfflineSim` -> assert `cc:air`, `cc:poly`, `cc:ground` tags appear in `TeamChamp.buffs` AND `{ k: 'cc', type }` fires.
   - Verify `parseCcTags('cc:air')` and source-level check that `champions.js` and `proc-anim.js` match `cc:air`.
6. **Gold Message Additive Fields (`id`, `src`):**
   - Kill a lane minion and a jungle monster in `TeamRoom` and `OfflineSim` -> assert `gold` event carries `{ n > 0, x, y, id, src }` with `src: 'minion'` / `'monster'`.
7. **3D Module & Zero-Emoji Static Audit:**
   - Verify `src/three/fx/battlefield.js`, `src/three/fx/statusfx.js`, `src/three/world/epics.js`, and `src/three/world/lights.js` import cleanly / pass `node --check`, contain zero raw Unicode emoji codepoints (`/\p{Extended_Pictographic}/u`), enforce decal ring-buffer cap `<= 16`, coin pool cap `<= 24`, weapon trail cap `<= 6`, and implement complete `dispose()` methods.
   - Run `npm run check` (`node tools/check.mjs`) with zero errors.
