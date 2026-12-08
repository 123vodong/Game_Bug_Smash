# Map Geometry, Navigation, Vision, Spells, Network & Playtest Balance

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
**Sources:** `shared/moba/map.js`, `shared/moba/nav.js`, `shared/moba/spells.js`, `server/game/moba/tuning.js`, `server/rooms/TeamRoom.js`, `src/entities/moba/MobaMap.js`

---

## 1. Open Office Map Geometry & Symmetry (`shared/moba/map.js`)

### 1.1. Coordinate System & Mirror Symmetry
- **Dimensions:** `6000 x 6000 px` (`MAP_W = 6000`, `MAP_H = 6000`).
- **Team Orientation:** Startup (`blue`) spawns at bottom-left fountain `(380, 5620)`; MegaCorp (`red`) spawns at top-right fountain `mirror(380, 5620) = (5620, 380)`.
- **Symmetry:** Team structures use diagonal mirror `mirror(p) = { x: p.y, y: p.x }`. Camps, walls, and bushes use 180-degree rotation `rot180(p) = { x: 6000 - p.x, y: 6000 - p.y }`; epic objectives are paired at opposite map locations.
- **River:** `RIVER_PATH` contains the curved centerline; `RIVER` gives its approximate endpoints and `420 px` width.

### 1.2. Lanes, River & Bases
| Region | Geometry / Waypoints | Width / Radius | Tactical Purpose |
| :--- | :--- | :---: | :--- |
| **Top Lane** | `(850,4650) -> (650,4000) -> (650,1000) -> (1000,650) -> (4000,650) -> (4650,850)` | `320 px` | Long solo lane; open river corner above `y = 1620` |
| **Mid Lane** | `(1200,4800) -> (3000,3000) -> (4800,1200)` | `320 px` | Shortest lane; fastest roam access to both river objectives |
| **Bot Lane** | `(1350,5150) -> (2000,5350) -> (5000,5350) -> (5350,5000) -> (5350,2000) -> (5150,1350)` | `320 px` | Carry + Support duo lane; Dragon/Golden Bug contest |
| **River ("Data Stream")** | S-curved `RIVER_PATH` from northwest to southeast; envelope `(700,700)` to `(5300,5300)` | `420 px` | Central neutral corridor housing both Epic Pits |
| **Bases / Fountains** | Blue `(380,5620)` / Red `(5620,380)` | `BASE_RADIUS = 1150 px`, `FOUNTAIN_RADIUS = 520 px` | Heal/Shop safe zone + `1200 DPS` enemy fountain laser |

### 1.3. Structures (`26` Total = `13` per Team)
- **Breakdown per Team:** `3` Tier-1 Towers + `3` Tier-2 Towers + `3` Tier-3 High-Ground Core Firewalls (`9` Towers per team, `3` per lane) + `3` non-attacking **Deploy Gate Inhibitors (`kind: 'inhibitor'`, `tier: 4`)** + `1` Production Server Core (`tier: 5`) = **`13` Structures per team** (`18` Towers + `6` Deploy Gate Inhibitors + `2` Cores = **`26` total**).
- **Collision Radii:** `STRUCTURE_RADIUS.tower = 70 px`, `STRUCTURE_RADIUS.inhibitor = 62 px`, `STRUCTURE_RADIUS.core = 115 px`.
- **Invulnerability Chain (`unlockedBy`):**
  1. `tier 1` (`top_1`, `mid_1`, `bot_1`) -> vulnerable from `0:00`.
  2. `tier 2` (`top_2`, `mid_2`, `bot_2`) -> unlocked strictly when **same-lane** `tier 1` falls.
  3. `tier 3` (`top_3`, `mid_3`, `bot_3` Core Firewalls) -> unlocked strictly when **same-lane** `tier 2` falls (no cross-lane skipping; `TOWER.tier3RespawnMs = 0`).
  4. `tier 4` (`top_inhib`, `mid_inhib`, `bot_inhib` **Deploy Gate Inhibitors**) -> unlocked strictly when **same-lane** `tier 3` falls; each rebuilds automatically after **`300s`** (`5 min`, `INHIBITOR.respawnMs = 300000`) with a `15s` pre-respawn warning (`inhib_soon`).
  5. `tier 5` (`core`, **Production Server**) -> unlocked when **any** same-team Deploy Gate Inhibitor is down (re-locks immediately if all `3` Deploy Gate Inhibitors are standing again).

| Blue Structure ID | Kind | Lane | Tier | Coordinates `(x, y)` | Red Mirror `(x, y)` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `blue_top_1` | Tower | `top` | 1 | `(650, 2000)` | `(2000, 650)` |
| `blue_top_2` | Tower | `top` | 2 | `(650, 3500)` | `(3500, 650)` |
| `blue_top_3` | Tower (Core Firewall) | `top` | 3 | `(850, 4650)` | `(4650, 850)` |
| `blue_top_inhib` | Deploy Gate Inhibitor | `top` | 4 | `(850, 4880)` | `(4880, 850)` |
| `blue_mid_1` | Tower | `mid` | 1 | `(2250, 3750)` | `(3750, 2250)` |
| `blue_mid_2` | Tower | `mid` | 2 | `(1650, 4350)` | `(4350, 1650)` |
| `blue_mid_3` | Tower (Core Firewall) | `mid` | 3 | `(1200, 4800)` | `(4800, 1200)` |
| `blue_mid_inhib` | Deploy Gate Inhibitor | `mid` | 4 | `(1040, 4960)` | `(4960, 1040)` |
| `blue_bot_1` | Tower | `bot` | 1 | `(4000, 5350)` | `(5350, 4000)` |
| `blue_bot_2` | Tower | `bot` | 2 | `(2500, 5350)` | `(5350, 2500)` |
| `blue_bot_3` | Tower (Core Firewall) | `bot` | 3 | `(1350, 5150)` | `(5150, 1350)` |
| `blue_bot_inhib` | Deploy Gate Inhibitor | `bot` | 4 | `(1120, 5150)` | `(5150, 1120)` |
| `blue_core` | Core (Attacks `640 px`) | `base` | 5 | `(850, 5150)` | `(5150, 850)` |

### 1.4. Jungle Camps (`12`), Epic Pits (`2`), Walls (`50`) & Bushes (`34`)
- **Jungle camps:** Six blue-side camps are authored in `CAMPS`; their red counterparts are rotated 180 degrees. Exact coordinates are listed in §7.1.
- **Epic Pits:** Upper river pit (`deadline`) at `(1995, 1645)` hosts **CI Runner (`herald`)** from `6:00` to `13:00` before handing over to **THE DEADLINE (`deadline`)** at `13:00`; lower river pit (`golden`) at `(4005, 4355)` hosts **THE CEO'S GOLDEN BUG** (`3:00` first / `3:00` respawn, granting Sprint Stacks `1..4` -> **Release Soul**).
- **Walls:** `50` polygon obstacles (`25` authored and rotated 180 degrees for the opposite side). A targeted Wolf-alcove shelf trim on `w8` (auto-mirrored to `w33`) guarantees a global minimum wall-to-wall gap of **`142.5 px`** (`>= CLEAR.gap = 135 px` in `nav_check.mjs`) across all 50 walls so every visible gap is reliably passable at `CHAMP_RADIUS = 30`.
- **Bushes & Tactical Ward Spots:** `34` bushes total (`17` authored and rotated 180 degrees for the opposite side: capsule segments and circles), paired with `16` verified walkable `WARD_SPOTS` (`server/game/moba/MobaBots.js`) covering mid-river pixel bushes (`b5`/`b8`/`b22`/`b25`), both epic pits/approaches, and defensive jungle chokes for proactive bot CCTV warding.

---

## 2. Navigation & Wall Collision Engine (`shared/moba/nav.js`)
- **Grid Resolution & Radius-Aware Margin:** `NAV_CELL = 40 px` (`150 x 150 = 22,500` cells across `6000 x 6000`), baked lazily per entity radius (`CHAMP_RADIUS = 30`, `MINION_RADIUS = 22`, `PET_RADIUS = 16`) using the exact minimal corner-clearance margin `gridMarginFor(r) = Math.ceil(Math.hypot(r, NAV_CELL * 0.5) - r)` (`7 px` for `r = 30`, `8 px` for `r = 22`, `10 px` for `r = 16`). Search windows scale cleanly with `NAV_CELL` (`VIS_WINDOW = 6`, `OPEN_BFS_DEPTH = 30`).
- **Pathfinding (`findPath`):**
  1. Fast-path: if `segmentClear(x0, y0, x1, y1, r)` is true, returns `[goal]` directly without A*.
  2. Otherwise runs 8-neighbor A* (`SQ2` diagonal cost, **no corner cutting** across blocked cardinal neighbors) followed by line-of-sight string-pulling smoothing.
  3. Goal inside a wall snaps to `nearestFree(goal, r)`.
- **Collision & Movement Primitives:**
  - `isBlocked(x, y, r)`: Checks polygon containment and edge distance, plus supported `circle`, `seg` (capsule), and `rect` wall shapes.
  - `pushOut(x, y, r)`: Runs up to `4` resolution passes to push overlapping walkers cleanly out of wall corners.
  - `clipMove(x0, y0, x1, y1, r)` & `clipMarch`: Uses `4 px` coarse marching followed by `5` binary-search bisections (`0.125 px` accuracy) to compute the farthest free point `{ x, y, hit }` along a dash or knockback segment; returns `hit = true` when stopped by a wall (triggering `wallStun` on knockbacks).
  - `moveSlide(x0, y0, x1, y1, r)`: Runs a 3-pass iterative slide (`1` initial contact + up to `2` tangent slides) that probes `wallNormalAt` `0.5 px` ahead along the blocked remainder direction and enforces non-reversing forward progress, shared across `server/game/moba/Mover.js` and `OfflineSim.js` so champions glide cleanly through narrow 2-wall gaps without snagging on opposite lips.
  - `nearestFree(x, y, r)`: Used by `blink` skills, `Alt+Tab` Flash, and `Attach` (`Aide`) detach recovery so blinks cross walls cleanly and detached champions never land inside terrain.
  - **Summon Wall-Clamp Parity (`Rewind.js` & `OfflineSim.js`):** Both server (`server/game/moba/Rewind.js` `summon()` / `_tickDrones()`) and offline (`src/entities/moba/OfflineSim.js` `_summon()` / `_droneTick()`) clamp Ring Light (`clip.w`) and Scout Drone (`tester.w`) spawn coordinates, trajectories, and per-tick steps through `nearestFree` + `clipMove` + `resolveWalls`/`pushOut` (stopping immediately on wall contact), while `MobaBots.js` pre-clamps bot summon aims identically (`kits_smoke.mjs` Sections `9d` & `10`).
  - `setDynamic(id, wall | null)`: Runtime wall mutation updating only affected local grid cells using `gridMarginFor(key)`.

---

## 3. Summoner Spells (D / F — `shared/moba/spells.js`)
- **Selection & Scaling Rules:** Every champion brings **2 distinct spells** (`validSpellPair(d, f)` forbids duplicates). Role defaults assign `['flash', 'smite']` to Junglers (`ROLE_SPELLS`), though human players may swap freely. Cooldowns are **not** reduced by item haste, but scale down with champion level via `spellCooldownMs(sp, level, mul)` (`max(cdMin, cd - cdPerLevel * (level - 3))`). `Flash Cache` augment grants `-20%` spell CD/recharge and `+25% MS` for `2s` on any D/F cast.
- **Smite 2-Charge System (`kill -9`):** Holds up to `2` charges (`maxCharges: 2`, starts match with `2` charges ready). Each cast consumes `1` charge, triggers a `10s` internal inter-cast cooldown (`castCd: 10`, preventing instant double-smite on objectives), and recharges `1` charge every `40s` at Lv 3 (scaling `-1.2s/lv` down to `24s`). Synced via `chargesD` / `chargesF` (`uint8`) on `TeamChamp` and displayed as a charge badge on HUD D/F slots.
- **6 Upgraded Full-Color `48x48` Summoner Spell SVG Emblems (`src/three/hud/augment-spell-icons.js`):** All 6 office perks (`SPELL_ICONS_FULL` + `SPELL_FALLBACK_SVG` + `spellIconRichHtml`, bridged via `spellIconHtml` in `src/three/hud/select-icons.js`) use painted full-color chamfered-inner-ring vector crest cards with globally unique `bsp-<spellId>-*` `<defs>` IDs, zero `<filter>` tags, and zero raw Unicode emojis across 3D HUD slots, tooltips (`tooltip.js`), Champ Select (`champselect.js`, `screens/select.js`), and Scoreboard (`scoreboard.js`). On the 2D Phaser HUD (`MobaHud.js`, `InfoPanel.js`), `src/ui/moba/skillIcons2d.js` lazily rasterizes equipped spells on demand into `64x64` `bs_sp_<id>` `CanvasTexture`s.

| ID | Name | Kind | Base CD -> Min CD (Scaling) | Range / Radius | Exact Parameters & Edge Rules |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `flash` | **Alt+Tab** | `blink` | `120s -> 80s` (`-2.5s/lv`) | 420 px | Instant teleport via `nearestFree` (crosses walls). Blocked while stunned, rooted, or displaced. |
| `heal` | **Coffee Break** | `heal` | `90s -> 60s` (`-2.0s/lv`) | 750 px | Heals self + most-injured nearby ally for `80 + 18/lv`; grants `+30% MS` for `1.0s`. Cut by `-50%` under `Ignite` / `Grievous`. |
| `ghost` | **Overtime** | `haste` | `85s -> 55s` (`-2.0s/lv`) | Self | `+35%` move speed for `6.0s`; ignores unit collision (still affected normally by enemy slows). |
| `barrier` | **Ctrl+Z** | `shield` | `80s -> 50s` (`-2.0s/lv`) | Self | Self-shield of `100 + 22/lv` for `2.5s` (scales with champion level). |
| `ignite` | **Escalate** | `dot` | `95s -> 65s` (`-2.0s/lv`) | 600 px | Deals `60 + 20/lv` True Damage over `5.0s` (ticks every `500 ms`) and cuts healing received by `50%`. |
| `smite` | **kill -9** | `smite` | `2` charges · `40s -> 24s` (`-1.2s/lv`), `10s` cast CD | 500 px | Targets neutral monster/epic or enemy minion: deals `450 + 35/lv` True Damage and heals self `8% max HP` on monsters. |

---

## 4. Vision, Fog of War & Ward Trinket
- **Sight Radii:** Friendly Champions `1100 px`, Friendly Towers & Production Core `1050 px`, Friendly **Deploy Gate Inhibitors `750 px`** (`INHIBITOR.sightRadius`, matching trap sight in `TeamRoom`, `OfflineSim`, 3D `vision.js`, and 2D `TeamModeScene.js`), Ward Trinkets `750 px`, Friendly Minions `680 px`, Allied `CI Runner Siege Bot` (`siege_bot`) `650 px`.
- **Ward Trinket (Key `[4]`):** Places a `3 HP` stealth ward within `550 px` (`750 px` sight, `45s` duration, `90s` CD, max `2` active wards per player; placing a 3rd expires the oldest ward). Wards inside a bush share that bush (`sameBush = true`) and reveal enemies inside to the entire team.
- **Shadow Proxy Stealth:** Veil active grants `1.8s` stealth, invisible beyond `280 px` and broken immediately on basic attack or skill cast.
- **Bush Mechanics:** Standing in any of the `34` bushes hides the unit from opponents unless: (a) an opposing champion or ward occupies the same bush, (b) the unit attacks or casts (`BUSH_REVEAL_MS = 1500 ms`), or (c) `Bush Hacker` reveals within `750 px` (`2s`). Own-team units in bushes render at `HIDDEN_ALPHA = 0.5` with `LEAF_TINT`.
- **Authoritative Visibility & Rendering Performance:**
  - **Server `StateView` (`TeamRoom.js`) & `OfflineSim._hiddenFrom`:** Authoritative source of truth evaluated at `20 Hz` (`VISION_EVERY_TICKS = 1`). Hidden enemies are removed from per-team `StateView`, `atk` / `fx` events beyond `INTEREST_RADIUS = 1600 px` or from hidden sources are filtered, and target orders/spells on hidden IDs are rejected.
  - **Client Rendering (3D `vision.js` / `ground.js` / `minimap.js` & 2D `MobaMap.js` / `TeamModeScene.js`):**
    - **Three.js 3D 96x96 FoW & Bush Shroud (`src/three/world/vision.js`, `ground.js`):** Upgrades the live ground vision texture to `96x96` with smooth bilinear filtering and a dedicated `tVision.b` bush-shroud channel that darkens unrevealed bushes even when adjacent open lanes are lit, paired with emerald/violet stealth rims on `champions.js`.
    - **Minimap 2.0 (`src/three/hud/minimap.js`):** Displays `M:SS` respawn countdowns for epic objectives and Deploy Gate Inhibitors even beyond `> 60s`, adds an interactive clickable objective status strip (`Golden Bug`, `CI Runner`, `THE DEADLINE`), and preserves unlocked free-camera panning without snapping back to the champion.
    - **2D Phaser Fallback (`MobaMap.js`, `TeamModeScene.js`, `MobaHud.js`):** Full-screen dynamic fog canvas overlay is disabled to eliminate full-viewport alpha overdraw and periodic `gl.texImage2D` stalls. Walls are piece-sliced into a single tight canvas atlas (`moba-walls`), `relicsJson` is string-cached, `MobaHud.setTarget()` is dirty-checked and throttled to `10 Hz`, and hover outlines use `4` shared tintFill sprites instead of WebGL `postFX`.

---

## 5. Network, Client Prediction & Performance Architecture

### 5.1. Simulation Tick & Message Rate Limits (`rules.js`, `tuning.js`)
- **Authoritative Tick:** `50 ms` (`TICK_MS = 50`, `20 Hz` simulation and `PATCH_MS = 50` delta patches).
- **Ingress Rate Limits (per client):**
  - `order` (move/attack/stop): `50 ms` (`MOVE_ORDER_RATE_MS`)
  - `cast` (Q/W/E/R): `120 ms` (`CAST_RATE_MS`)
  - `buy` / `sell`: `100 ms` (`BUY_RATE_MS`)
  - `pick` / `spells`: `150 ms` (`PICK_RATE_MS`)
  - `recall`: `300 ms` (`RECALL_RATE_MS`)
  - `vote`: `300 ms` (`VOTE_RATE_MS`)
  - `side` (custom room swap): `400 ms` (`SIDE_RATE_MS`)
  - `chat`: `600 ms` (`CHAT_RATE_MS`, `CHAT_MAX = 140` chars, `CHAT_LOG_MAX = 30`)

### 5.2. Client Prediction & Server Reconciliation
- **Prediction:** On local right-click/stick move orders, `TeamModeScene` immediately advances local `_pred` position along `nav.findPath` for zero-latency responsiveness while awaiting the next `50 ms` server snapshot.
- **Reconciliation:** Incoming authoritative snapshots compare server `(x, y)` against `_pred`: minor drift is smoothly blended (`approach`), while large desyncs (`> PRED_SNAP_PX` or after server blink/knockback/stasis) snap cleanly to the authoritative state.
- **Clock Synchronization:** Client samples server `time` (`3` rapid samples at join, then periodically) selecting the lowest-RTT offset for cooldown bars, buff timers, and recall progress.

### 5.3. 100-CCU & Mobile Optimizations
- **Server CPU/Bandwidth:**
  - Hot visibility, tower aggro, and backdoor loops use squared distances (`dx*dx + dy*dy`) instead of `Math.hypot`.
  - `_syncChamp` guards every schema setter (avoiding dirty-flag overhead on unchanged fields).
  - Units split across two staggered patch halves when near cap; `VIEW_GC_MS = 1000` cleans unused `StateView` entries.
  - `@colyseus/schema 3.0.76` add->remove workaround preserves `items` ArraySchema integrity within single-patch windows.
- **Mobile / Touch (`lowFx`):**
  - Disables `postFX.addGlow` on touch devices.
  - Bakes static 2.5D terrain, elevation, shadows, walls, and bushes once into a single `RenderTexture`.
  - Clamps static culling at `10 Hz` and caps Fog of War redraws at `10 Hz` (`5 Hz` in `lowFx`).
- **100-CCU Verification Matrix (Target Benchmark Plan — Pending Load Test):**
  1. `100` concurrent clients across `10` active `5v5` rooms: verify mean server tick `< 25 ms` (within `50 ms` budget) and zero tick overruns.
  2. `5v5` teamfight bursts with multi-projectile fans + persistent zones: verify `StateView` patch size and GC pause `< 10 ms`.
  3. High-latency (`200 ms` RTT, `3%` packet loss) client prediction & reconnect recovery within `TEAM_RECONNECT_GRACE_S = 300s`.
  4. Low-end mobile WebGL frame-time stability (`>= 30 FPS`, `P10 >= 24 FPS`).

---

## 6. Playtest Telemetry KPIs & Balance Targets

### 6.1. Match Pacing & Target Ranges
| Metric | Target Range | Purpose |
| :--- | :---: | :--- |
| **Average Match Duration** | `14 – 22 min` | Ensure Lv 15 Augment milestone is reached in standard games |
| **Level 5 / 6 / 10 / 15 Timings** | `2:45` / `4:00` / `8:30` / `14:00` | Track per-role XP parity (Top, Jg, Mid, Bot, Support) & `%` reaching Lv 15 (`>= 70%`) |
| **First Tower / Golden Bug / CI Runner / Deadline** | `6:30–9:00` / `3:00` / `6:00–13:00` / `13:00` | Separate early Golden Bug (`3:00`), mid CI Runner push window (`6:00–13:00`), and late Deadline (`13:00+`) |
| **Comeback Rate** | `20% – 35%` | `%` of matches won by a team trailing by **`>= 1500g` or `>= 2` towers at `10:00`** |

### 6.2. Extended Telemetry Schema (Aggregates + Event Logs)
| Category | Tracked Fields |
| :--- | :--- |
| **Match & Economy** | `matchId`, `version`, `teamComps`, `goldPerMin`, `xpPerMin`, `goldBySource` (`cs`/`kill`/`assist`/`objective`/`passive`), `csAt10m`, `itemBuyTimestamps` |
| **Combat & Event Log** | Timestamped damage/kill/objective events, `damageDealtByType` (`physical`/`magic`/`true`), `damageTaken`, `healingDone`, `shieldingDone`, `skillHitRate` |
| **CC & Survival** | `meanCcPerDeath`, **`medianCcDurationMs`**, **`p95CcDurationMs`**, **`maxContinuousCcMs`**, `zeroActionDeaths` |
| **Jungle, Vision & Movement** | `firstClearTime`, `goldenBugRate`, `deadlineRate`, `towersDestroyed`, `wardUptimePct`, `bushAmbushKills`, `pathFailures`, `wallStunCount` |
| **Network & Mobile Perf** | `rttMs` (mean/P95), `packetLossPct`, `tickComputeMs`, `tickOverruns`, `fpsP10`, `frameTimeMs`, `reconnectSuccessRate` |
| **Augments** | `augmentPickRate`, **`augmentWinRateByChamp`** (per-champion normalized), `synergyTriggerCount`, `rerollUsage` |

### 6.3. Balance Guardrails & Alert Thresholds
- **Champion Win Rate Window:** Healthy `48.0% – 52.0%`; flag `< 46.0%` or `> 54.0%`, or Pick/Ban presence outliers in Draft rooms.
- **CC Lockout:** Monitor `P95` and `maxContinuousCcMs`; verify 3-stage DR (`1.0x -> 0.50x -> 0.25x` in `4s`) + `2.0s` Chain Immunity prevents `> 2.0s` unavoidable lockouts.
- **Modifier & Crit Separation:** Verify `2.0x` post-resist amplification cap holds separately from single `1.6x` Crit strikes and `+40` flat bonuses.
- **Augment Rarity Parity:** Compare `augmentWinRateByChamp` across Common (`60%`), Rare (`30%`), and Epic (`10%`) within each champion rather than raw tier averages.


---

## 7. Map Coordinate Reference (`shared/moba/map.js`)

Team structures use diagonal mirroring. Camps, walls, and bushes on the red side are generated with a 180-degree rotation; epic objectives are paired at opposite map locations.

### 7.1. Jungle Camps & Heal Relics (Exact Coordinates)
| Entity ID | Region | Type | Coordinates `(x, y)` |
| :--- | :--- | :---: | :---: |
| `blue_tj_small` | Blue top jungle | `small` | `(1280, 2060)` |
| `blue_tj_medium` | Blue top jungle | `medium` | `(1500, 3410)` |
| `blue_tj_big` | Blue top jungle | `big` | `(1475, 2775)` |
| `blue_bj_small` | Blue bottom jungle | `small` | `(3430, 5075)` |
| `blue_bj_medium` | Blue bottom jungle | `medium` | `(2880, 3930)` |
| `blue_bj_big` | Blue bottom jungle | `big` | `(3165, 4465)` |
| `red_tj_small` | Red top jungle | `small` | `(4720, 3940)` |
| `red_tj_medium` | Red top jungle | `medium` | `(4500, 2590)` |
| `red_tj_big` | Red top jungle | `big` | `(4525, 3225)` |
| `red_bj_small` | Red bottom jungle | `small` | `(2570, 925)` |
| `red_bj_medium` | Red bottom jungle | `medium` | `(3120, 2070)` |
| `red_bj_big` | Red bottom jungle | `big` | `(2835, 1535)` |
| `deadline` | Neutral epic | `THE DEADLINE` | `(1995, 1645)` |
| `golden` | Neutral epic | `GOLDEN BUG` | `(4005, 4355)` |
| Heal relics (`6`) | Behind Tier-1 towers | `18% HP + 15% Mana`, `60s` respawn | Each is offset `185 px` from its Tier-1 tower toward its own core; generated from `STRUCTURES` in `TeamRoom` and `OfflineSim` |

### 7.2. Wall & Bush Geometry
- `WALLS` contains `50` polygon obstacles: `25` authored blue-side polygons plus their 180-degree-rotated copies.
- `BUSHES` contains `34` entries: `17` authored capsules/circles plus their 180-degree-rotated copies.
- Exact geometry is intentionally kept in `shared/moba/map.js` rather than duplicated here; the arrays are the authoritative coordinate source.

---

## 8. Client-Server Wire Protocol, Schema Extensions & Draft Ban-Pick

### 8.0. Zero-Schema-Change Wire Contract & `TeamState` JSON Fields (`server/game/moba/schema.js`)
**Both `server/game/moba/schema.js` and `server/game/schema.js` wire indices are frozen.** All Endgame, Combat VFX, Bounty, Emote, Death Recap 2.0, Career Trophy Wall, and Arena 2.0 power-up extensions reuse existing fields (`TeamState` tail JSON strings, `TeamChamp.buffs` comma-separated tags such as `stasis`, `grievous`, `lastStand`, `stealth`, `kit:bounty:<gold>`, Arena pickup ID prefixes `med_`/`coffee_`/`duck_`/`hotfix_`) and existing room message channels (mirrored in `OfflineSim`):

| Field | Type | Default | Wire Shape & Update Cadence |
| :--- | :---: | :---: | :--- |
| `objectivesJson` | `string` | `''` | `{ b, r, heraldAt, heraldUp, heraldDone, inhibs?, bounties? }` — Golden Bug Sprint Stacks (`0..4`) and CI Runner pit timer/state (`parseObjectivesState`), plus optional `inhibs` (`{ [inhibId]: respawnEpochMs }`, `parseInhibitorRespawns`) and `bounties` (`{ [champId]: gold }`, `parseBounties`) for FoW-safe respawn timers and TAB scoreboard bounties. |
| `draftMode` | `string` | `'blind'` | `'blind' \| 'draft'` — Custom Room host toggle (Quick Play always `'blind'`; exposed in `GET /api/team/rooms` metadata). |
| `draftJson` | `string` | `''` | `{ banEndsAt, banSeats: { blue, red }, banned, roles }` — Ban Phase countdown, 3v3 ban seat hovers/locks, deduplicated banned champion IDs, and canonical seat role tags (`parseDraftJson`). |

### 8.0b. Draft Ban-Pick, Canonical Role Tags & `?join=<CODE>` Deep Links
- **Custom Room Draft Mode (`blind` vs `draft`):** Host switches mode in `phase === 'room'` via `draftMode`. Starting a `'draft'` room enters a `20s` simultaneous **Ban Phase (`phase === 'ban'`, `BAN_MS = 20000`)** with up to `3` ban seats per team (`BAN_SLOTS_PER_TEAM = 3`, max `6` unique bans; cross-team duplicate bans allowed; opponent hovers stay masked until locked; bots ban from `DRAFT_HIGH_THREAT_BANS` while avoiding human teammates' hovered favorites; fast-forwards `1.5s` via `BAN_ALL_LOCKED_MS` once all seats lock).
- **Ban Rejection & Global No-Mirror Picks (`_canPickChamp`):** In `phase === 'select'`, banned champions are rejected across both teams. In `'draft'` mode, champions locked by either team become globally unavailable (locking a champion clears any conflicting unlocked opponent hover and emits `pickDeny { reason: 'enemy_locked' }`); `'blind'` mode preserves mirror matchups across opposing teams.
- **Canonical Role Tags (`ROLE_TAGS = ['top', 'jg', 'mid', 'bot', 'sup']`):** Selectable in Custom Room and Champion Select (`role` message), normalized via `normalizeRoleTag` / `roleTagToLane` / `laneToRoleTag`, persisted via `SaveManager`, synced via `draftJson.roles`, and honored by `_fillBotSlots`, `_rebalanceBots`, `MobaBots`, and `LocalDraft`.
- **1-Click Invite Deep Links (`?join=<CODE>`):** Canonical invite URLs use `?join=<CODE>` (backward-compatible with legacy `?room=<CODE>`, validated against `/^[A-Za-z0-9_-]{3,40}$/`). Both 3D (`src/three/screens/select.js`, `menu.js`) and 2D (`src/main.js`, `TeamCustomScene.js`) strip `join`/`room` via `history.replaceState` and auto-join the target Custom Room.

### 8.1. Client -> Server Messages (`TeamRoom.js` / `OfflineSim.js`)
| Message | Payload | Rate Limit | Validation & Authoritative Action |
| :--- | :--- | :---: | :--- |
| `hello` / `ready` / `startNow` | `{}` | - | Handshake (`welcome` reply), queue ready check, or host Custom Room start (`room -> ban` in Draft, `room -> select` in Blind) |
| `draftMode` | `{ mode: 'blind'\|'draft' }` | - | Custom room host-only (`hostId`) in `phase === 'room'`; denies via `draftModeDeny` |
| `role` | `{ role: 'top'\|'jg'\|'mid'\|'bot'\|'sup'\|'' }` | `150 ms` | Sets canonical seat role tag in `room`/`ban`/`select`; rebalances unlocked bots & syncs `draftJson.roles` |
| `ban` / `lockBan` | `{ champ }` / `{}` | `150 ms` | Simultaneous 3v3 `ban` phase intent for assigned ban seats; rejects same-team locked duplicate via `banDeny` |
| `pick` / `lock` / `spells` | `{ champ }` / `{ d, f }` | `150 ms` | Champion select (`SELECT_MS = 30s`); enforces ban list, Draft no-mirror (`pickDeny`), and `validSpellPair(d, f)` |
| `side` | `{ team }` | `400 ms` | Custom room team swap (`ROOM_MAX_HUMANS = 10`, `ROOM_MAX_SPECTATORS = 4`) |
| `botLevel` | `{ level: 'beginner'\|'basic'\|'standard'\|'advanced'\|'expert' }` | - | Custom room host-only (`hostId`) 5-tier bot difficulty selector (defaults to `'beginner'`; aliases `easy/normal/hard`) |
| `order` | `{ type: 'move'\|'attack'\|'attackMove'\|'stop', x?, y?, id?, cursorTarget?, champsOnly?, prefer?, objectivePriority? }` | `50 ms` | Rejects hidden IDs (`!canSee`), pets, and dead actors; cancels Recall. `attackMove` supports `prefer: 'objective'` and `objectivePriority: 'structure'\|'minion'` (never acquires enemy champions; exact `TeamRoom` / `OfflineSim` parity) |
| `cast` | `{ slot: 'q'\|'w'\|'e'\|'r', x, y, id? }` | `120 ms` | Checks rank `> 0`, Lv `>= 6` for R, mana, CD, stun, and target visibility |
| `upgrade` | `{ slot: 'q'\|'w'\|'e'\|'r' }` | - | Consumes `skillPoints`; enforces `max 5` (Q/W/E) and `max 3` (R, Lv 6+) |
| `active` | `{}` | - | Triggers equipped `group: 'active'` item (`[1]`): Stasis / Cleanse / Veil |
| `ward` | `{ x, y }` | - | Places `45s` stealth ward within `550 px` (`90s` CD, max `2` live/player) |
| `ping` | `{ kind, x, y, targetId? }` | Token bucket (`4` / `1.5s`) | Team-synced tactical pings (`default`, `danger`, `missing`, `omw`, `assist`) with FoW target sanitization |
| `emote` | `{ kind: 'mastery'\|'lgtm'\|'shipit'\|'coffee'\|'hotfix', level?: 1..7 }` | `4,000 ms` (`EMOTE_COOLDOWN_MS`) | Alive human champions in `playing` phase (hold-`T` Emote Wheel or `Ctrl+6` Mastery quick-fire). Validates against `EMOTE_KINDS`, sends `{ sid, name, champ, team, kind, level, tier, x, y, ts }` to own team + spectators always, and to opposing team **only** if `canSee(enemyTeam, ch, now)` (zero FoW vision leak; cooldown denial `{ denied: true, reason: 'cooldown', retryMs }`; mirrored in `OfflineSim`) |
| `spawnEpic` / `spawnWave` / `setTowerInvuln` / `setDummyResist` / `spawnSpar` / `clearSpar` / `resetCd` / `resetDps` | Sandbox-only (`OfflineSim` Practice Tool 3.0) | - | Strictly gated by `if (!this.sandbox) return;` in `OfflineSim.receive()` and never registered on online `TeamRoom.js`. Spawns/resets epics (`golden`/`herald`/`deadline`), spawns immediate waves, toggles global structure invulnerability, steps dummy Armor/MR (`0..200`), toggles live AI Sparring Bot, resets all cooldowns/HP/Mana, and resets live `dummyDps` telemetry |
| `augmentPick` / `augmentReroll` | `{ id }` / `{}` | - | Picks 1 of 3 offered Augments or consumes the single shared milestone reroll (Lv 5/10/15) |
| `buy` / `sell` / `undo` | `{ item }` / `{ slot }` / `{}` | `100 ms` | Requires fountain (`<= 520 px`) or dead; atomic `smartBuyPlan`, `sellValue`, and fountain purchase undo |
| `recall` | `{}` | `300 ms` | Starts `4.0s` channel (`2.6s` with `Recall Optimization`) |
| `statsReq` | `{}` | `5,000 ms` | Requests live `matchStats` snapshot for extended Scoreboard (`DMG`, `WARDS`) |
| `vote` | `{ yes: boolean }` | `300 ms` | Casts `ROLLBACK` surrender ballot (`>= 12:00`, `4/5` needed, human veto) |
| `chat` | `{ text }` | `600 ms` | Broadcasts sanitized `<= 140` char message (`CHAT_LOG_MAX = 30`, spectator chat isolated) |

### 8.2. Server -> Client Events
- **`welcome`:** `{ serverNow, team, champ, reconnectS: 300, spectator? }`
- **`atk`:** Batched auto-attack / tower shot origins & targets (`{ f, t, r }`), filtered by `INTEREST_RADIUS = 1600 px` and visibility.
- **`fx`:** Skill telegraphs, combat item/augment procs, & objective effects (`proj`, `circle`, `zone`, `dash`, `blink`, `buff`, `heal`, `hit`, `knock`, `petatk`, `spell`, `itemAct`, `itemProc`, `augProc`, `plateBreak`, `soulProc`, `heraldSpawn`, `heraldCharge`, `heraldSlam`), filtered via victim-driven FoW sanitization (`TeamRoom._fx`) so hidden bush attackers never leak `sid`/`x0`/`y0`.
- **`announce` / `feed` / `gold`:** Match milestones (First Blood, Multi-Kills, Shutdown, Ace, Tower Down, `inhib_down`, `inhib_soon`, `inhib_respawn`, `plates_fall`, `release_soul`, `herald` CI Runner spawn/deploy, Epic Spawn/Kill, Augment Unlock, Ward Placed), kill feed (`feed.bounty` for Shutdown `+Xg` highlights), and unicast `gold` popups extended with `{ id, src }` for 3D parabolic gold coin arcs.
- **`emote`:** FoW-filtered 5-sticker Office Emote flash (`{ sid, name, champ, team, kind, level, tier, x, y, ts }`) or sender-only cooldown denial.
- **`dummyDps` (Sandbox Only):** Live Combat Telemetry payload `{ dmg, dmgType, total, dps, peakBurst, sessionTotal, hits, physPct, magicPct, truePct }` emitted by `OfflineSim` on dummy hits and `resetDps`.
- **`ping` / `deathRecap` / `matchStats` / `shopUndo`:** Team tactical pings, rolling 12s lethal Death Recap, end/live telemetry (`matchStats` includes `matchId`, `draftMode`, `custom`, and per-row `role` for `shared/moba/progression.js`), and fountain purchase undo confirmation.
- **`draftModeDeny` / `banDeny` / `pickDeny`:** Sender-only draft validation errors.

### 8.3. Synced Client Transport Message Allowlists
All three client transport bridges maintain synchronized 23-entry message registration lists so online Colyseus events match `OfflineSim`:
- **`src/three/core/SimSource.js` (`RoomSource` `types` — 23 types):** `welcome`, `time`, `atk`, `fx`, `feed`, `announce`, `gold`, `chat`, `chatHistory`, `vote`, `voteEnd`, `voteDeny`, `rank`, `dummyDps`, `story`, `ping`, `deathRecap`, `matchStats`, `shopUndo`, `emote`, `draftModeDeny`, `banDeny`, `pickDeny`.
- **`src/three/net/room.js` (`TYPES` — 23 types):** Identical 23-entry allowlist for the reconnecting `createNetSource` facade.
- **`src/scenes/TeamModeScene.js` (`MSG_TYPES` — 23 types):** Identical 23-entry allowlist in the 2D Phaser client.

---

## 9. 2.5D Rendering, HUD Scaling & Low-FX Pipeline

- **Static Terrain Bake (`MobaMap.js`):** On scene creation, floor tiles, lane decals, river water gradient, 2.5D wall extrusions, drop shadows, and bush foliage are baked once into a single GPU `RenderTexture` to eliminate per-frame static draw calls on mobile and desktop.
- **Depth Sorting & Culling (`mobaGfx.js`, `TeamModeScene.js`):** Dynamic entities (`ChampionView`, `UnitView`, `StructureView`) sort by `depthAt(y)`. Static structure/camp visibility culling runs at `10 Hz` on touch/low-FX devices.
- **Scalable Bottom HUD (`MobaHud.js`):**
  - Default scale is `0.65` (persisted via `localStorage['bugsmash.hud.scale']`, adjustable `0.65`–`1.15` via `-` / `+` buttons).
  - `_syncScaledHud()` dynamically repositions `buyNudge`, `recallBox`, `hideBox`, toasts, and hover tooltips against `_panelTop()` and `_hudScale` so no widget floats detached at any scale.
- **Shop Tile Layout (`ShopPanel.js`, `uiKit.js`):** `41` items render across 9 rows (`1` consumable + `2` basic + `6` core) inside `1174 x 682` panel bounds, showing recipe discounts (`[DISCOUNT]` green badge), `Builds from:` component checklists, and compact stat tags (`MR`, `Pen`, `MPen`, `MP/s`).
- **Smart Default Three.js 3D Renderer (`src/core/RendererPref.js`):** Three.js 3D is now the smart default (`bs.renderer = 'auto'`) on hardware-accelerated WebGL2 devices, with automatic Phaser 2D fallback on unsupported/software GPUs or startup crashes and explicit `?renderer=2d` / `?renderer=3d` overrides. See [06_3D_RENDERER_AND_VFX_ARCHITECTURE.md](./06_3D_RENDERER_AND_VFX_ARCHITECTURE.md) for the 3D render pipeline, quality tiers, world/VFX architecture, touch controls, and QA scorecard.


---

## 10. Wall & Bush Geometry Source

The current map defines `BLUE_JUNGLE_POLYS` and `BLUE_BUSHES` in `shared/moba/map.js`, then generates the opposing-side geometry with a 180-degree rotation. There are `50` polygon walls (`w0`–`w49`) and `34` bushes (`b0`–`b33`). The code arrays are the sole source for the exact points, styles, and collision shapes; keep geometry out of this prose document to avoid a second, drifting map definition.

---

## 11. Client Scene Lifecycle, Camera & Input Bindings (`TeamModeScene.js`, `MobaHud.js`)

### 11.1. Desktop & Touch Controls
| Input | Action | Notes / Rate Rules |
| :--- | :--- | :--- |
| **Right-Click / Left-Click** | Move / Attack Target | Right-click moves or targets enemy under cursor; `MOVE_ORDER_RATE_MS = 50 ms` |
| **`Q` / `W` / `E` / `R`** | Cast Skill at Cursor | Auto-aims via `autoAimsAtEnemy` / `autoAimReach` if cursor is on self (`< 24 px`) |
| **`Ctrl + Q/W/E/R`** | Upgrade Skill Rank | Also clickable via gold `+` badge above each HUD skill slot |
| **`D` / `F`** | Cast Summoner Spell | Casts selected office perk toward cursor / target |
| **`1`** | Trigger Active Item | Activates `Debugger Breakpoint`, `Git Revert Charm`, or `Shadow Proxy` |
| **`4`** | Place Ward Trinket | Places `45s` stealth ward toward cursor within `550 px` (`90s` CD) |
| **`B` / `P` / `C`** | Recall / Shop / Info | `P` toggles `ShopPanel`; `C` toggles champion stat & skill breakdown |
| **`S` / `Space`** | Stop / Attack Nearest | `S` halts movement; `Space` targets nearest visible enemy in range |
| **`G` / `Alt + LMB`** | Tactical Ping Wheel | Broadcasts world ping (`PROD OUTAGE`, `404 MISSING`, `DEPLOYING`, `CODE REVIEW`) |
| **`T` (Hold) / `Ctrl + 6`** | Office Emote Wheel / Mastery | Hold `T` opens 5-sticker Emote Wheel (`mastery`, `lgtm`, `shipit`, `coffee`, `hotfix`; MOBA only, `T` remains NPC talk in Story Mode); `Ctrl+6` quick-fires Mastery Crest (`4s` CD, FoW-safe) |
| **`A` / `~` (`Backquote`)** | Attack-Move / Target Champs Only | Cursor-nearest `attackMove` and hold/toggle champion-only target filter |
| **`Y` / `Z`** | Camera Lock / Center | `Y` toggles Camera Lock (`bugsmash.team.camLock`); hold `Z` to center on champion |
| **`Tab` / `Enter` / `Esc`** | Scoreboard / Chat / Menu | `Esc` closes Shop/Info first, then opens Pause/Settings menu |
| **`-` / `+` (HUD Top-Right)** | Scale Bottom HUD | Adjusts HUD scale (`0.65`–`1.15`, default `0.65`, saved in `localStorage`) |

### 11.2. Camera, Reconnect & Offline Fallback
- **Locked vs. Free Camera:** Defaults to locked (`CAM_LOCK_KEY = '1'`). In free-camera mode (`Y`), moving the cursor to screen edges pans the world camera (suspended while Shop, Scoreboard, Chat, or Modals are open).
- **Watchdog & Reconnect:** Handles browser tab sleep gracefully (`STALL_GRACE_MS = 4000`) before triggering reconnect; preserves match token for `300s` (`TEAM_RECONNECT_GRACE_S`) and offers instant fallback to `OfflineSim` if the online room closes.
- **Audio & Feedback:** Distinct SFX hooks for skill casts, hit flashes, ward placement, augment unlocks, first blood, tower destruction, and `ShopPanel` buy/sell/upgrade confirmations.


---

## 12. 100-CCU Load Test & QA Verification Checklist

All items below define the staged verification suite required before declaring online capacity `100 CCU`-ready:

1. **Syntax & Shared-Module Integrity:**
   - `node --check` passes across `shared/moba/*.js`, `server/rooms/TeamRoom.js`, `server/game/moba/*.js`, `src/entities/moba/*.js`, `src/scenes/TeamModeScene.js`, and `src/ui/moba/*.js`.
   - Navmesh validation (`nav_check.mjs` + `server/tests/nav_passability_smoke.mjs`) confirms `0` blocked lane waypoints across all 84 fountain paths (including the 6 Deploy Gate Inhibitors), `0` trapped jungle camp spawns, `>= 135 px` wall-to-wall gap clearance (`142.5 px` minimum), and valid `moveSlide` / `nearestFree` exits around all `50` walls.
2. **Server Authoritative Load Benchmark (`10 x 5v5` Rooms = `100 CCU`):**
   - Spawn `10` concurrent `TeamRoom` instances with active `MobaBots` and full wave/camp/epic simulation.
   - Measure mean tick duration (target `< 25 ms`), `P99` tick duration (target `< 45 ms` within `50 ms` tick budget), heap RSS stability over `20` minutes, and `StateView` delta patch bandwidth per client (`< 15 KB/s` average).
3. **Visibility & Anti-Map-Hack Verification:**
   - Assert hidden enemy champions inside unwarded bushes (`_hiddenFrom === true`) are omitted from `StateView` patches, `atk` broadcasts, and `fx` telegraphs.
   - Assert placing a Ward Trinket (`[4]`) inside an occupied bush immediately reveals hidden enemies within `750 px` to the entire allied team.
4. **Latency, Packet Loss & Reconnect Recovery:**
   - Simulate `200 ms` RTT + `3%` packet loss: verify `_pred` reconciliation remains smooth without erratic snapping outside `PRED_SNAP_PX`.
   - Simulate mid-match disconnect and rejoin within `TEAM_RECONNECT_GRACE_S = 300s`: verify full inventory, skill ranks, augments, cooldowns, and `StateView` restore cleanly.
5. **Mobile WebGL Performance Verification:**
   - Verify touch devices activate `lowFx` (`postFX.addGlow` disabled, `10 Hz` culling, `5 Hz` Fog Canvas redraw, single `RenderTexture` terrain bake) and hold `>= 30 FPS` (`P10 >= 24 FPS`) during 5v5 teamfights.

---

## 13. Mobile Touch HUD, Virtual Joystick & Aim Preview Mechanics

- **Touch Detection (`TeamModeScene.js`):** Activates touch layout strictly on coarse primary pointers (`pointer: coarse`), keeping Windows/desktop touchscreens on standard mouse+keyboard HUD.
- **Touch Controls (`MobaHud.js`):**
  - Left-side virtual joystick emits `onStick(dir | null)` move orders at `STICK_ORDER_MS = 110 ms` cadence.
  - Right-side ergonomic attack button (`[ATK]`) + skill arc (`Q/W/E/R`) + Summoner Spells (`D/F`) use `autoAimsAtEnemy` and `autoAimReach` for tap-to-cast targeting.
  - Dedicated touch buttons (`Recall`, `Shop`, `Info`) replace desktop keyboard shortcuts (`B`, `P`, `C`).
- **Aim Previews:** Desktop cursor hover and skill-key hold draw range circles, projectile line indicators, fan cones (`count`/`spread`), and `circle` landing telegraphs using the exact `SkillEngine` ranges from `shared/moba/champions.js`.
- **Minimap & Pings:** Clicking or tapping the bottom-left minimap issues move orders or camera jumps (`onMinimap(wx, wy)`); `G` broadcasts tactical pings visible on both the world canvas and minimap.


---

## 14. Visibility Resolution & Map Symmetry Verification

### 14.1. Authoritative `_hiddenFrom(e, team)` / `canSee` Logic
```text
function isHiddenFrom(entity e, team):
  1. if e.team === team OR isStructure(e) -> return false (always visible)
  2. if e._revealUntil > now -> return false (recently attacked/cast or Bush Hacker revealed)
  3. if e.champ && e._stealthUntil > now (Shadow Proxy Veil):
       if any living enemy champion within 280 px -> return false
       return true (stealthed)
  4. sameBush = !e._bush
  5. for each living ally champion on `team`:
       if e._bush && ally._bush === e._bush -> sameBush = true
       if dist2(ally, e) <= 1100^2 && sameBush -> return false
  6. for each living Ward (`kind === 'ward'`) on `team`:
       if e._bush && ward._bush === e._bush -> sameBush = true
       if dist2(ward, e) <= 750^2 && sameBush -> return false
  7. if !sameBush -> return true (hidden in unwarded/unoccupied bush)
  8. for each living ally structure on `team`:
       if dist2(struct, e) <= (struct.kind === 'inhibitor' ? 750 : 1050)^2 -> return false
  9. for each living ally minion (`kind !== 'pet' && kind !== 'ward'`) on `team`:
       if dist2(minion, e) <= 680^2 -> return false
 10. return true (in Fog of War)
```

### 14.2. Map Symmetry
- Team structures are mirrored across `x = y`; the red fountain is the mirrored blue fountain.
- Red camps, walls, and bushes are generated by 180-degree rotation of the authored blue-side data.
- The neutral epic locations are paired by 180-degree rotation: `(1995, 1645)` and `(4005, 4355)`.
- Exact geometry and transformations are implemented in `shared/moba/map.js`; this document does not claim that every map object uses the same transform.

### 14.3. Complete Match End-to-End Scene Flow (`TeamModeScene.js`)
1. **Boot & Asset Load:** Loads procedural textures (`looks.js`), stickman poses (`144x144` SVG), baked terrain (`MobaMap`), and UI panels (`ShopPanel`, `AugmentPanel`, `InfoPanel`, `MobaHud`).
2. **Lobby / Select / Loading:** Submits champion `pick`, `lock`, and `spells` (`D`/`F`); falls back to `OfflineSim` if player chooses offline practice or server room is unreachable.
3. **Live Match Loop (`update`):**
   - Samples server `time` offset, updates `_pred` local movement, renders `ChampionView` / `UnitView` / `StructureView` interpolations, refreshes `10 Hz` Fog Canvas with active wards (`750 px`), and drives `_tickBuyNudge` + `_tickShopAssist`.
4. **Match End (`phase === 'ended'`):** Clears transient banners/toasts/vote UI (`clearTransient()`), displays `EndScreen` with K/D/A, gold, rank LP/star delta, and Rematch / Menu navigation.


---

## 15. 4-Stage Playtest & Live-Telemetry Validation Protocol

To move cleanly from design/architecture specifications to **proven gameplay fun, balance, and 100-CCU stability**, every release candidate executes the 4-stage playtest validation protocol below.

### 15.1. Stage 1 — Core Combat "Feel Check" (Zero Augments, Limited Gear)
- **Scope:** Select `4–6` representative champions across core roles (`Stack` Tank, `Zero` Assassin, `Pixel` Mage, `Tester` Marksman, `Ops` Support, `Patch` Fighter). Disable Code Augments (`AUGMENT_LEVELS = []` in test harness) and cap builds at `2` Core items.
- **Format:** Structured `1v1` lane duels, `2v2` bot skirmishes, and controlled `5v5` river teamfights across `Lv 3 / 6 / 10 / 15` (before & after Crit core items, on squishy vs high-armor targets, focusing first on `Rush`, `Pager`, `Hira`, `Stack`, `Lint`, `Tester`, `Swipe`, and `Cache`).
- **Required Measurements & Pass Criteria:**
  1. **Time-to-Kill (TTK):** Burst assassins (`Zero`, `Pixel`) should require a complete combo rotation (`>= 1.8s–3.0s`) rather than instant sub-`1.0s` deletions; Tank vs Carry duels should last `>= 6s`; ADC sustained DPS overtakes burst mages once protected in extended `5v5` fights.
  2. **CC Counterplay & Zero-Action Ceiling:** Verify `maxContinuousCcMs` stays `< 2.0s` (`1.36s` cap on 3-hit chain + `2.0s` Chain Immunity via `applyHardCcDuration`), measure `wallStun` + knockback lockdown windows separately, and verify `zeroActionDeaths` (`%` deaths with zero player input window).
  3. **Input & Hit Feedback:** Confirm `MOVE_ORDER_RATE_MS = 50 ms`, projectile `ATK_PROJ_SPEED = 1500 px/s`, `circle` telegraph readability (`delay = 400–1200 ms`), and wall-slide smoothness (`nav.pushOut`).

### 15.2. Stage 2 — Progression, Item Choice & Augment Agency Check
- **Scope:** Enable full `41`-item shop (with Basic -> Core recipes) and `26`-augment system (with Lv 10 guaranteed Epic + `1` shared reroll per milestone).
- **Required Measurements & Pass Criteria:**
  1. **Gold-to-Item Pacing:** Record exact timestamps for Boots upgrade (`~3:00–4:30`), 1st Core (`~4:30–6:00`), 2nd Core (`~8:00–10:00`), and full build (`15:00+`).
  2. **Item Build & Active Diversity:** Track `itemPickRate` and `itemWinRateDelta` by role and matchup (including `[1]` Active trade-off distribution across `Git Revert Charm`, `Debugger Breakpoint`, and `Shadow Proxy`); flag any Core item `> 70%` pick rate across unrelated roles.
  3. **Augment Agency & Win-Rate Delta:** Track `augmentPickRate`, `reroll` usage (`1`/milestone), `synergyTriggerCount`, and `augmentWinRateDelta` by champion/milestone/role; flag high pick rate combined with large positive win-rate delta rather than pick rate alone.

### 15.3. Stage 3 — 30-Match Smoke Test & Full-Loop Telemetry Study
- **Important Caveat:** `30` matches across `18` champions (`30 * 10 / 18 ≈ 16.7` appearances/champion if uniform) functions strictly as a **Smoke Test** to catch broken outliers, **not** statistical balance sign-off. Even `150` matches (`≈ 83` appearances/champion) carries `±11%` 95% CI and `200` appearances/champ carries `±7%` CI; confirming a tight `48%–52%` band requires **`>= 1,000` appearances/champion (`±3%` CI)** stratified by role, comp, and patch.
- **Tracked Telemetry Metrics & Verification Gates:**
  - `champId` win rate (`48%–52%` target; immediate outlier investigation `< 44%` or `> 56%`) and pick rate *(ban rate deferred until draft ban phase is implemented)*.
  - `averageMatchDuration` (`14–22 min` hypothesis), `firstBloodAt`, `firstTowerAt`, `goldenBugAt` (`3:00`), `deadlineAt` (`6:00`), plus **Post-Ace 30s/60s Gold & Tower Delta** (`<= 1` uncontested objective/tier swing on pre-`12:00` ace).
  - **Tower Dive & Shutdown Gates:** Track dive survival rate, trade ratio (`kills / towerDmgTaken`), `shutdownGoldCollected`, and post-shutdown objective/match conversion.
  - **Objective Equity Gate:** Compare team win rate and comeback rate after `Golden Bug` (`+200g` Economy) vs `The Deadline` (`90s` `+40%` wave / `+20%` struct Siege) vs team gold deficit at capture time.
  - `levelTimingByRole` (`Lv 5 / 6 / 10 / 15` split across Top / Jungle / Mid / Bot / Support), `deathsPerMatch`, `zeroActionDeaths`, and `repeatPlayRate`.

### 15.4. Stage 4 — 5-Step Interactive Onboarding, Clarity & Mobile Touch Audit
- **5-Step Hands-On Tutorial Targets:** (1) Move + auto-attack + Bush Fog stealth, (2) Single combo rotation + telegraph dodge, (3) Summoner Spell (`D`/`F`) + `[4]` Ward placement, (4) Shop Basic -> Core combine + `[1]` Active trigger, (5) `Golden Bug` / `The Deadline` river contest prompt.
- **Clarity, Mobile & Accessibility Checks:** Verify clear on-screen callouts for `circle` telegraphs, Hard CC Immunity shields, `Ignite` / `Strict Linter` anti-heal debuffs, and Fog of War targeting blocks; test small-screen touch play at `0.65` HUD scale, screen flash/motion comfort, and `<= 2` recall shop mastery.

### 15.5. Release & Engineering Verification Matrix
| Gate | Metric / Proof Required | Status / Owner Target |
| :--- | :--- | :--- |
| **G1: Offline = Online Parity** | `OfflineSim` & `TeamRoom` share wave `30s`, ramp `6` hits, backdoor `0.40x`, `30:00` Crunch, `applyHardCcDuration`, basic-attack Crit/Passives, Death Recap 2.0, Batch 1–3 kit metadata, and `Rewind`/`OfflineSim` summon wall-clamp | Verified (`npm run check`: `374/374` syntax, `12/12` smoke PASS, `0` Node 25 `--localstorage-file` warnings) |
| **G2: Headless Bot Match Stability (`team_ff.mjs`)** | `node tools/playtest/team_ff.mjs 2 12 --seed=2027` full 5v5 simulation | Verified: `exceptions = 0`, `stuck = 0`, `inside a wall = 0`, `unstick hops = 0`, `v4 vision leaks = 0` (`2880` audits), `tick p50 ~2.4-2.8 ms` (`p99 ~13-16 ms`), `4.84 KB/s` avg bandwidth |
| **G3: Full-Stack Hygiene & WebGL Disposal** | Zero raw Unicode emojis across `src/three/`, `src/story2/`, `src/ui/moba/`, `server/game/`, `server/rooms/`; `5/5` `WebGLRenderer` context-loss/`forceContextLoss`/`dispose`; zero-warning Node 25 storage (`SaveManager`/`FxPrefs`/`RendererPref`) | Verified (`renderer_touch_smoke` Sec 5 + `ux_audio_features` Suite 10f + 5-mode rapid-switch browser soak: `0` errors, `60 FPS`) |
| **G4: Multi-Room 100 CCU Load Test** | Simulate `50 / 100 / 150 / 200 ms` latency + packet loss + `10` concurrent 5v5 rooms `< 25 ms` mean tick (`P99 < 45 ms`) | Staged Production Load Benchmark |


---

## 16. Client UI Layers, Rendering Depth Hierarchy & Navigation API

### 16.1. UI & World Depth Stratification (`TeamModeScene`, `MobaHud`, `ShopPanel`, `AugmentPanel`)
For the Phaser 2D renderer, strict depth ordering prevents clicks or visual overlays from bleeding across layers. The optional Three.js renderer has a separate rendering path.

| Layer / Component | Depth | Coordinate Space | Interaction & Lifecycle Notes |
| :--- | :---: | :--- | :--- |
| **Baked 2.5D Terrain (`MobaMap`)** | `0–5` | World (`6000x6000`) | Static floor, lanes, river, shadows baked into single `RenderTexture` |
| **Units / Champs / Structures** | `depthAt(y)` | World (`y`-sorted) | `ChampionView`, `UnitView`, `StructureView`; smooth 2.5D occlusion |
| **Skill Telegraphs & Projectiles (`MobaFx`)** | `y`-sorted + `10–25` | World | Circles, cones, dash trails, Tower Warning Laser |
| **Fog of War Canvas (`MobaMap`)** | `40` | World (`150x150` upscaled) | Redrawn at `10 Hz` (`5 Hz` in `lowFx`); GPU bilinear smoothing |
| **Bottom Scaled HUD (`MobaHud.panelRoot`)** | `46` | Screen (`scrollFactor 0`) | Centered at `(px, H)`, scaled `0.65–1.15` (`bugsmash.hud.scale`) |
| **Minimap (`MobaHud.mm`)** | `46–48` | Screen (Bottom-Left) | Interactive click-to-move / jump camera (`onMinimap`) |
| **Top Score & Epic Timers (`MobaHud`)** | `48–49` | Screen (Top-Center) | Kill scores, match clock, Golden Bug / Deadline timers & active buffs |
| **Floating Context Widgets (`buyNudge`, `recallBox`, `hideBox`)** | `52` | Screen (Anchored) | Synced dynamically via `_syncScaledHud()` to `_panelTop()` |
| **Target Info / Death / Vote / Tip / Hover Tooltip** | `51–60` | Screen (`scrollFactor 0`) | Hover tooltips anchored cleanly to `px + localX * sc` & `_panelTop() - 8` |
| **`ShopPanel` (Office Supply Store)** | `86` | Screen (`1174 x 682`) | Consumes clicks while open; ESC closes cleanly (`P` toggle) |
| **`AugmentPanel` (3-Card Picker)** | `92` | Screen (Centered overlay) | Dark dim (`0.72` alpha); 3-card click + single `REROLL (1 FREE)` button |

### 16.2. Complete `shared/moba/nav.js` Public API Reference
Every module in `server/` and `src/` shares the identical obstacle and pathing math:

| Function | Signature | Algorithm & Complexity Behavior |
| :--- | :--- | :--- |
| **`createNav`** | `({ walls, w, h })` | Instantiates isolated nav solver supporting runtime `setDynamic` walls |
| **`isBlocked`** | `(x, y, r = 0)` | Returns `true` if circle `(x, y, r)` overlaps any wall via `wallDist < r` |
| **`pushOut`** | `(x, y, r = 0)` | Runs up to `4` iterative minimum-penetration pushes to resolve corner overlap |
| **`segmentClear`** | `(x0, y0, x1, y1, r = 0)` | Exact segment-to-wall distance (`segWallDist`); bypasses A* when straight line is clear |
| **`clipMove`** | `(x0, y0, x1, y1, r = 0)` | `4 px` coarse march + `5` binary-search bisections (`0.125 px`) returning `{ x, y, hit }`; used by dashes & knockbacks |
| **`moveSlide`** | `(x0, y0, x1, y1, r = 0)` | 3-pass iterative slide with `0.5 px` probe-ahead normal resolution and forward progress guard; used by `Mover.js` & `OfflineSim.js` |
| **`nearestFree`** | `(x, y, r = 0)` | Expanding ring/grid search returning nearest valid walkable coordinate; used by blinks |
| **`findPath`** | `(x0, y0, x1, y1, r = 0)` | Lazy `40 px` cell A* with exact `gridMarginFor(r)` (`7/8/10 px`, no corner cutting) + string-pull smoothing |
| **`pathLength`** | `(x0, y0, pts)` | Computes total polyline distance from `(x0, y0)` through returned waypoints |

### 16.3. HUD Responsive Anchoring Invariant (`MobaHud.js`)
- Because `panelRoot` scales upward from bottom-center `(this.px, this.H)` (`y` origin at screen bottom), screen height of the bottom bar is always `PANEL_H * this._hudScale`.
- Screen coordinates of any child control at `(localX, localY)` inside `panelRoot` are strictly:
  - `screenX = this.px + localX * this._hudScale`
  - `screenY = this.H + localY * this._hudScale`
- `_syncScaledHud()` enforces this invariant automatically on startup and inside every `adjustHudScale(delta)` call for `buyNudge`, `recallBox`, `hideBox`, `_layoutToasts`, and hover tooltips.

### 16.4. Cross-Document Architecture Map
- **[01_GAME_RULES_AND_MECHANICS.md](./01_GAME_RULES_AND_MECHANICS.md):** Combat math, XP/respawn, economy, waves/Super Minions, Deploy Gate Inhibitors, Shutdown Bounties, camps/epics, Bot AI, Practice Tool 3.0, Death Recap 2.0, Career Trophy Wall, 5-floor Story 2.0, Bug Hunt 2.0, Arena 2.0, and Offline/Online parity.
- **[02_CHAMPIONS_AND_SKILLS.md](./02_CHAMPIONS_AND_SKILLS.md):** Kit systems, CC/delivery states, visual recipes, and champion sheets (36-champion roster in `shared/moba/champions.js`).
- **[03_ITEMS_AND_PASSIVES.md](./03_ITEMS_AND_PASSIVES.md):** 41 items, Basic -> Core combine recipes, Custom Saved Item Sets, stat valuation, active trade-offs, and all 13 Item/Augment VFX contracts.
- **[04_CODE_AUGMENTS.md](./04_CODE_AUGMENTS.md):** 26 Augments (100% Epic coverage), Lv 10 Epic pity, 1 shared milestone reroll, 3 synergies, and champion build lists.
- **[05_MAP_VISION_SPELLS_AND_NETWORK.md](./05_MAP_VISION_SPELLS_AND_NETWORK.md):** Open Office geometry (26 structures, 50 walls), `NAV_CELL = 40` `nav.js`, Summoner Spells, Wards/Fog/Visibility, zero-schema-change Client-Server protocol, and 100-CCU & 4-Stage Playtest Plan.
- **[06_3D_RENDERER_AND_VFX_ARCHITECTURE.md](./06_3D_RENDERER_AND_VFX_ARCHITECTURE.md):** Smart-default Three.js r160 renderer, `VfxPool`, `battlefield.js`, 3D CC overlays, Epic Pit mood lighting, 235 SVG emblems, 5-sticker Emote Wheel, 3D Story 2.0 & Bug Hunt, and 12 automated smoke suites.


---

## 17. Developer Console Helpers & Navigation Check CLI

### 17.1. Offline Practice Harness (`OfflineSim.debug(cmd, a, b)`)
For rapid combat, UI, and regression testing without spinning up a full multiplayer match:

| Command | Arguments | Effect in `OfflineSim` |
| :--- | :--- | :--- |
| **`level`** | `(lv)` | Clamps champion level `1..18`, sets `xp = XP_TABLE[lv - 1]`, triggers `_recalc(me, true)` |
| **`gold`** | `(amount)` | Adds exact `amount` gold to local player for instant build / combine testing |
| **`tp`** | `(x, y)` | Teleports local player immediately to map coordinate `(x, y)` and clears `_order` |
| **`kill`** | `()` | Inflicts lethal debug death on local player to inspect death overlay & respawn timer |
| **`end`** | `(winnerTeam)` | Transitions match immediately to `'ended'` phase for `EndScreen` & ranking checks |
| **`fight`** | `()` | Pulls nearby red champions into combat proximity to test teamfight FPS, CC DR, and VFX |
| **`spawnEpic`** | `('golden'\|'herald'\|'deadline')` | Sandbox-only: spawns or resets the requested epic boss immediately (clamped inside Practice Ground) |
| **`spawnWave`** | `()` | Sandbox-only: spawns an immediate 3-lane wave (or balanced 3v3 clash in Practice Ground) |
| **`towerInvuln`** | `(enabled?)` | Sandbox-only: toggles global structure invulnerability (`setTowerInvuln`) |
| **`setDummyResist`** | `(armor, mr)` | Sandbox-only: sets Practice Dummy Armor & MR (`0..200`, stepped `0/50/100/150/200`) |
| **`spawnSpar` / `clearSpar`** | `()` | Sandbox-only: spawns or clears an active enemy AI Sparring Champion inside Practice Ground |
| **`ready`** | `()` | Sandbox-only (`resetCd`): zeros all Q/W/E/R/D/F, active item, and ward cooldowns + restores full HP/Mana |
| **`resetDps`** | `()` | Sandbox-only: clears Practice Dummy rolling DPS / 3s peak / session totals and restores dummy HP |

### 17.2. Automated Geometry & Balance Sanity Commands
- **Map Navmesh Verification:** Run after any modification to `WALLS`, `LANES`, or `CAMPS` in `shared/moba/map.js`:
  ```bash
  node tools/playtest/nav_check.mjs --map
  ```
- **Syntax & Schema Integrity Check:** Run after edits across `shared/moba/`, `server/`, or `src/`:
  ```bash
  node --check shared/moba/rules.js shared/moba/champions.js shared/moba/items.js shared/moba/augments.js server/rooms/TeamRoom.js server/game/moba/MobaBots.js src/entities/moba/OfflineSim.js src/scenes/TeamModeScene.js src/ui/moba/ShopPanel.js src/ui/moba/AugmentPanel.js src/entities/moba/MobaHud.js
  ```

### 17.3. Complete Telemetry Event-Log JSON Schema (Stage 3 Playtest Capture)
To diagnose *why* a champion, item, or objective overperforms—rather than relying only on end-of-match totals—every Stage 3 playtest logs structured events:

```json
{
  "tMs": 182450,
  "matchId": "room_abc123",
  "event": "kill | objective | tower | augment | item_buy | cc_chain | rollback",
  "actorId": "me",
  "champId": "zero",
  "targetId": "bot_3",
  "pos": { "x": 3950, "y": 3950 },
  "meta": {
    "dmgByType": { "physical": 840, "magic": 55, "true": 210 },
    "ccDurationMs": 1650,
    "goldDelta": 345,
    "augmentId": "evo_zero_reset",
    "itemCostPaid": 450
  }
}
```

- **Why Event Logs Matter:** Separating `physical`, `magic`, and `true` damage breakdown per kill exposes whether a carry died to base kit burst (`Zero Q+E`), uncountered magic AoE (`Pixel R`), item procs (`Crit Surge`), or prolonged CC chains (`> 2.0s` `ccDurationMs`), giving actionable data before making numerical tuning passes.
- **Role-Specific Objective KPIs:** Compare `tMs` distribution of first `Golden Bug` (`180s` spawn, pure `+200g` Economy) vs. first `The Deadline` (`360s` spawn, `90s` pure Siege) and `firstTowerAt` to confirm neither epic forces premature abandonment of Tier-1 laning.
- **Core Design Review Benchmarks (Playtest Evaluation Questions):**
  1. How much gold, XP, and structure advantage does a winning team capture within `30s` and `60s` after winning a `5v5` fight?
  2. Do losing-lane players still retain meaningful tactical options (split-pushing, picking shutdown bounties, contesting Economy vs. Siege epics)?
  3. Under `50 / 100 / 150 / 200 ms` simulated latency + packet loss, do input acceptance (`_doOrder`, `_doCast`), skillshot hit registration, and reconnect synchronization feel crisp without rubberbanding?
