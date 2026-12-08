# Deployed Objects, Traps, Portals, Turrets & Status VFX Architecture

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Date:** 2026-12-08
- **Status:** Approved Gameplay Object & Status VFX Specification
- **Target Subsystem:** `src/three/fx/objects.js`, `src/three/fx/objects/builders-*.js`, `src/three/fx/statusfx.js`, `src/three/fx/telegraph.js`, `src/three/fx/turret-burst.js`
- **Synchronized Specs:**
  - [`00_MASTER_3D_ART_DIRECTION.md`](./00_MASTER_3D_ART_DIRECTION.md)
  - [`05_CHARACTER_SILHOUETTE_MATRIX.md`](./05_CHARACTER_SILHOUETTE_MATRIX.md)
  - [`08_GAME_FEEL_AUDIO_AND_QA_SCORECARD.md`](./08_GAME_FEEL_AUDIO_AND_QA_SCORECARD.md)
  - [`.agents/rules/keep-bug-theme.md`](../../../.agents/rules/keep-bug-theme.md)

---

## 1. Purpose & Problem Statement

Bug Smash's Phase 1 VFX rework upgraded champion spell projectiles and impacts, but persistent gameplay objects, traps, walls, portals, turrets, wards, shadows, telegraphs, and status-effect cues still rely on legacy prototype primitives in `src/three/fx/objects.js`, `src/three/fx/statusfx.js`, `src/three/fx/telegraph.js`, and `src/three/fx/turret-burst.js`.

### 1.1 Legacy Failure Modes to Retire
1. **Indistinguishable Generic Primitives:** Walls and barriers recycle a flat vertical `PlaneGeometry` (`planeUp`) flanked by 6-sided cylinders (`postGeo`); all pins and traps (`lint.Q/W/E`, `lex.W`, `mod.Q`, `ticket.E`) collapse into recolored upside-down cones (`coneGeo`); portals and beacons reuse intersecting vertical planes (`pillars`); turrets stack three bare cylinders (`baseGeo`, `bodyGeo`, `barrelGeo`); barricades render as a single striped cylinder (`crateGeo`); packages render as bare tan cubes (`cubeGeo`); Zero's shadow clone is a capsule-and-sphere dummy.
2. **Unlit Bloom-Bleeding Materials:** Legacy object pools apply `MeshBasicMaterial({ toneMapped: false })` directly to structural bodies, ignoring `RoomEnvironment` IBL and directional sun shadows while pushing persistent idle props above the `UnrealBloomPass` threshold (`1.06`).
3. **Raw Text Emojis in 3D World Sprites:** `objects.js` draws raw Unicode emoji sprites for `silenced` status, `sk.icon` cast bursts, and mark glyphs (`MARK_GLYPH`), violating the Zero-Emoji UI rule and producing inconsistent cross-platform rendering.
4. **Flat Status & Telegraph Visuals:** `statusfx.js` (23 roster-expansion event kinds) emits bare flat shapes without programmer-office visual storytelling, and `telegraph.js` renders flat uniform fills lacking tech-HUD calibration ticks, anti-aliased edge clarity, or `setLite` degradation.
5. **Un-Merged Child Meshes & Missing Mobile Tier Scaling:** `turret-burst.js` allocates 14 separate child meshes and per-call `new THREE.Color()` objects per burst, while `objects.js` lacks a `setLite(isLite)` path to swap PBR materials and trim particle density for weak PCs and low-end mobile GPUs.

### 1.2 Core Mandate
Retire every legacy generic placeholder so **every** champion's deployed trap, wall, barrier, firewall, guide, portal, beacon, turret, barricade, ward, pet, shadow clone, package, tether, link, timebox, echo, zone, telegraph, and status effect reads instantly at isometric camera zoom (`ZOOM_DEFAULT = 18`) as a unique, sculpted **programmer-office 3D silhouette** within strict browser draw-call, triangle, and zero-allocation budgets.

---

## 2. Complete Champion-by-Champion Deployed Object Matrix

All world positions follow the locked simulation scale (`S = 0.01`, sim `(x, y) -> scene (x * S, y_height, y * S)`), preserving true simulation hitboxes, collision footprints, stealth timers (`hiddenAfterMs`), and server/offline parity (`fx` message keys and `TeamChamp.buffs` kit tags).

### 2.1 Category A — Walls, Barriers, Guides & Firewalls (`builders-walls-portals.js`)

Triggered by `m.k === 'obj'` with `kind: 'wall' | 'barrier'`, resolved by `owner.champ` + `m.slot`. Each structure spawns sculpted paired endpoint stanchions + a span-scaled central energy/lattice curtain + crisp ground contact seam.

| Champion & Slot | Sculpted Office 3D Silhouette | Primary Geometry & Material Breakdown | Dynamic State & Visual Telemetry | Max Tris (LOD0 / LOD1) |
| --- | --- | --- | --- | :---: |
| **`pixel.Q`** | **CSS Laser Fence** | Twin chamfered brushed-aluminum stanchions with angled cyan/magenta `#HEX` top caps; translucent vertical CSS-grid laser sheet with horizontal flexbox scanlines and glowing top rail; 3 hovering miniature box-model margin tiles spaced evenly along `(x, y) -> (x2, y2)`. | Scroll speed tracks `uTime`; margin tiles oscillate gently (`+/- 0.04` y) and pulse cyan (`#39c2ff`) / magenta (`#ff4fa3`) on odd/even indices. | `240 / 96` |
| **`model.E`** | **Random Forest Decision-Tree Lattice** | Dual dark-enamel compute-node pylons with recessed teal status slits; angled translucent decision-tree node-and-branch holographic lattice connecting the span (diamond split nodes + leaf-weight tick bars; zero fantasy wood or foliage). | Branch links softly ripple upward along decision paths; top pylon beacons remain `< 0.85` idle luminance. | `260 / 104` |
| **`wire.W`** | **Auto Layout Alignment Ruler Guide** | Architectural white-anodized drafting rail posts with corner snap-brackets; crisp translucent ruler beam carrying procedural millimeter tick marks (`8px`/`16px` cadence) and centered magenta/cyan spacing chevrons. | Clean alignment flash on spawn; ruler ticks shimmer linearly without blurring lane visibility. | `220 / 88` |
| **`mod.W`** | **Rules of Engagement Hex-Shield Firewall Gate** | Heavy gunmetal sentinel gate pylons with top amber-red caution light housings; reinforced hexagonal firewall grid barrier sheet framed by top/bottom steel trim rails (`height = 1.25`). | Ripples outward from hit point on `objHit` with brief `1.35x` amber-crimson edge highlight; clearly distinguishes blocking barrier from pass-through walls. | `280 / 110` |

### 2.2 Category B — Pins, Traps & Tickets (`builders-traps-pins.js`)

Triggered by `m.k === 'obj'` with `kind: 'pin'` (or fallback trap). All stealthed traps strictly enforce `hiddenAfterMs`: enemy view hides mesh, telegraph, and ground ring (`visible = false`), while ally view fades smoothly to `0.55` translucent ghost alpha.

| Champion & Slot | Sculpted Office 3D Silhouette | Primary Geometry & Material Breakdown | Dynamic State & Visual Telemetry | Max Tris (LOD0 / LOD1) |
| --- | --- | --- | --- | :---: |
| **`lint.Q`** | **Nit Red Pushpin** | Tilted (`14 deg`) sculpted ergonomic thumbtack (`LatheGeometry` fluted coral-red plastic cap `#ff7675` + tapered brushed-steel needle pinned into a floor review dot). | Gentle vertical bob (`0.04` amplitude) + slow yaw spin; pairs with dashed coral Mode-1 radius telegraph and `nit` stack clear on `pinBoom`. | `180 / 76` |
| **`lint.W`** | **Blocker Octagonal STOP Tripod** | Three-legged matte-slate safety tripod (`y = 0.82`) supporting a beveled crimson octagonal `STOP` plate (`#d63031`) with brushed-white chamfered border and amber collar ring. | High-contrast stationary blocker posture; subtle collar pulse (`< 0.86` idle) and radial red burst on detonation (`pinBoom`). | `240 / 96` |
| **`lint.E`** | **Suggestion Emerald Diff Badge** | Low charcoal docking puck supporting a beveled emerald-green `+` git-diff shield badge (`#55efc4`) with clean recessed inner bevel. | Counter-rotates gently above base puck; unmistakable friendly/utility emerald silhouette versus hostile `lint.Q`/`W` traps. | `170 / 72` |
| **`lex.W`** | **Exhibit A Brass Legal Evidence Seal** | Heavy embossed antique-brass evidence seal disc (`metalness: 0.72`, `roughness: 0.36`) with raised gavel-stamp relief and angled stainless evidence marker tent card (`EXHIBIT A`) on a crimson perimeter ring. | Transitions cleanly into semi-transparent brass outline for allies once `hiddenAfterMs` triggers; bursts with brass/crimson sparks on trigger. | `230 / 92` |
| **`mod.Q`** | **Flag Post Fluttering Crimson Pennant** | Anodized circular floor baseplate + vertical brushed-steel flagpole mounting a sculpted multi-segment crimson moderation pennant (`#ff4d5e`) angled outward. | Pennant waves cleanly via deterministic vertex-phase tilt/oscillation (zero CPU vertex-buffer rebuild per frame; uses simple matrix skew/pivot or lightweight shader phase). | `190 / 80` |
| **`ticket.E`** | **Illuminated Jira Support Ticket Kiosk** | Upright sculpted mini desk-kiosk terminal with slanted dark-slate bezel, cyan-amber backlit ticket header bar (`< 0.85` idle), recessed paper-ticket output slot, and circular queue pad. | Flashes gold (`#ffd23f`) on `ticketUse` (`stage === 'wind'`) and emits dispatch line on `stage === 'go'`. | `270 / 108` |

### 2.3 Category C — Portals & Beacons (`builders-walls-portals.js`)

Triggered by `m.k === 'obj'` with `kind: 'portal' | 'beacon'`, updated dynamically via `objUpd` (`m.access`: `'open'` vs `'allies'`). Paired portals share a pulsing ground conduit (`pairHs`).

| Champion & Slot | Sculpted Office 3D Silhouette | Primary Geometry & Material Breakdown | Dynamic State & Visual Telemetry | Max Tris (LOD0 / LOD1) |
| --- | --- | --- | --- | :---: |
| **`stack.E`** | **Database Gateway Server Arch** | Twin chamfered 2U server-rack columns with horizontal drive-bay grooves bridged by an arched rack lintel; vertical scrolling SQL-stream hologram curtain inside the arch (`vfxRootGroup`). | Live `objUpd` switch: `access === 'open'` shifts header LEDs, arch trim, and SQL curtain to emerald (`#55efc4`); `access === 'allies'` shifts to secure cyan (`#39c2ff`) with lock chevron; emits confirmation ring on toggle. | `290 / 116` |
| **`router.E`** | **Quad-Antenna Wi-Fi Wormhole Ring** | Low octagonal graphite router pad surrounded by 4 canted dual-band Wi-Fi blade antennas cradling a tilted toroidal RF wormhole ring + scrolling packet-stream link beam to its mate (`pairHs`). | Wormhole aperture rotates at steady angular velocity; antenna tips carry sub-threshold cyan/emerald LED pips (`< 0.85`). | `280 / 112` |
| **`indie.E`** | **Spinning Floppy-Disk Save Point Pedestal** | Stepped retro-dev save pedestal with violet trim ring projecting a hovering, beveled 3.5-inch sculpted floppy disk (metallic sliding shutter, chamfered notch, write-protect dot) inside a soft hologram beam. | Floppy disk spins smoothly (`1.4 rad/s`) and bobs vertically (`+/- 0.06`); bursts crisp pixel-save flash on recall/expiry. | `250 / 100` |
| **`roadmap.W`** | **Quarter-Milestone Gantt Obelisk & Flag** | Tapered matte-whiteboard obelisk displaying recessed color-coded horizontal Gantt progress bars on its faces, crowned by a tilted triangular milestone flag and sweeping deadline perimeter ring. | Flag sways lightly; ground ring sweeps with subtle quarter-tick marks matching the true effect radius `rec.r * S`. | `240 / 96` |

### 2.4 Category D — Turrets, Barricades, Wards, Pets, Shadows, Packages & Champion Attachments (`builders-turrets-units.js`)

Driven by `unitPass(st)` (`state.units`: `kind: 'obj' | 'pet' | 'ward'`), `shadowsLive`, `champPass(st)` (`TeamChamp.buffs` kit tags), and `turret-burst.js`.

| Source / Champion | Sculpted Office 3D Silhouette | Primary Geometry & Material Breakdown | Dynamic State & Visual Telemetry | Max Tris (LOD0 / LOD1) |
| --- | --- | --- | --- | :---: |
| **`embedded.Q/W/E/R`** (`campId === 'turret'`) | **PCB Spider-Tripod Solder Turret** | Solder-mask emerald PCB hexagonal chassis mounted on 3 splayed articulated legs with brass footpads; independent turret yaw head (`barrel` pivot) holding a precision solder-iron barrel + 6 radial copper cooling fins. | `shot` updates `angOf` (smooth yaw aim) and triggers barrel kickback (`kickOf`); `objHeat` (`0..10`) lerps copper fin tint from cool bronze (`heat = 0`, `< 0.82`) to incandescent orange-red (`heat = 10`, peak `1.55x` selective HDR). | `295 / 118` |
| **`turret-burst.js`** (`embedded` turret boom) | **PCB Shrapnel & Copper-Arc Detonation** | Replaces 14 per-burst child meshes with 1 pooled merged/instanced debris batch (solder-mask PCB shards + miniature copper capacitor cylinders) + 1 heat-tinted radial shockwave ring + 1 collapsing arc core. | Heat parameter (`0..1`) shifts arc tint from cyan (`#28b9ed`) to overheated amber (`#ffa849`) using pre-allocated scratch `Color` (zero per-call allocation). | `240 / 100` |
| **`guard.E`** (`campId !== 'turret'`) | **Security Sawhorse Riot Barricade** | Folded gunmetal A-frame sawhorse barricade with angled yellow-black PBR hazard cross-beam (`hazardTex` mapped to `MeshStandardMaterial`), weighted rubber feet, and top dual-lens amber strobe housing. | Strobe alternates softly (`0.65` idle / `1.22` pulse flash); ground footprint ring matches true collision radius (`0.66`). | `220 / 88` |
| **`ward`** (`kind === 'ward'`) | **Pole-Mounted CCTV Camera** | Brushed-steel floor stanchion (`y = 1.05`) supporting a hooded box-and-lens CCTV camera head with a dark-glass optical aperture and crisp red `REC` LED pip. | Camera head sweeps smoothly `+/- 45 deg` on yaw; `REC` LED blinks at `1.2 Hz`; subtle team-tinted floor vision boundary (`r = 7.5`, alpha `0.32`). | `210 / 84` |
| **`tester.W`** (`kind === 'pet'`, `tester`) | **Hovering Quad-Rotor QA Scout Drone** | Compact X-frame dark-slate inspection drone hovering at `y = 1.15` with 4 angled rotor arms, translucent spinning rotor discs, and downward cyan caliper-scan emitter cone. | Tilts slightly into movement velocity vector; pairs with amber scout detection ring (`r = 6.5`) and `spotted` targeting reticle on revealed foes. | `260 / 104` |
| **`clip.W`** (`kind === 'pet'` / `obj`, `clip`) | **Studio Ring Light Tripod** | Slim collapsible matte-black tripod mounting a sculpted toroidal studio LED ring light (`TorusGeometry` warm-white diffuser `< 0.86` idle) and central mini camera clamp. | Faces active target/facing direction; pulses brief soft key-light flash (`1.25x`) on cast/ricochet trigger. | `240 / 96` |
| **`zero.Q/W`** (`shadowsLive`) | **Hooded Twin-Dagger Holographic Stealth Phantom** | Sculpted `A3_PHANTOM` silhouette hologram: peaked stealth cowl, tapered cloak torso, split data scarf, and dual swept hex daggers rendered with translucent deep-indigo core (`#120a22`) + `BackSide` violet Fresnel rim shell (`#b084ff`). | Faces owner `sid`, bobs gently, links to owner via violet data-tether; flashes crisp white-violet (`shadowFlash`) whenever Zero casts. | `280 / 112` |
| **`courier`** (`kit:pkg`) | **Thermal Delivery Box** | Sculpted insulated orange-charcoal courier thermal crate with dark corner bumpers, top carry strap, metallic front latch, and reflective tape strip (replaces bare tan `cubeGeo`). | Hover-mounted/bobbing cleanly above or behind Rush when `kit:pkg` is active; strictly hidden when dead or enemy-stealthed. | `160 / 68` |
| **Champion Attachments** (`champPass`) | **Orbs, Mixes, Shields, Marks & Vector Icons** | `model` (`kit:orbs`): 1..3 orbiting faceted cyan tensor octahedrons; `barista` (`kit:mix`): floating miniature espresso/milk/glaze cup tokens; `shield`/`spellshield`: hexagonal Fresnel `EnergyDome` (`vfxRootGroup`); `marks` (`glitch`, `vuln`, `stale`, `nit`, `paged`), `silenced`, `stance`, and cast `icons`: **procedural 2D Canvas vector icons** (zero raw Unicode/OS emojis). | All sprites use cached vector-drawn `CanvasTexture` badges (`<= 90` LRU entries); `spotted` uses counter-rotating caliper reticle; `cc:revive` uses floating golden backup-ring halo; `recall` uses dual counter-rotating cyan/gold deployment rings. | `48–160` per attachment |

### 2.5 Category E — Tethers, Links, Timeboxes, Echoes, Zones, Telegraphs & All 23 StatusFX (`builders-tethers-auras.js`, `telegraph.js`, `statusfx.js`)

#### E.1 Live Timed Auras, Tethers & Themed Ground Zones (`builders-tethers-auras.js`)

| Champion & Event | Sculpted / Shader 3D Motif | Geometry & Shader Behavior | Lite (`low`) Fallback |
| --- | --- | --- | --- |
| **`ops.W`** (`tether` / `tetherEnd`) | **YAML Hotfix Helix Tether** | Dual intertwined emerald-cyan helical ribbon strips (`y = 0.88`) spanning `A -> B` with scrolling YAML-indent dash ticks and endpoint connector nodes. | Single solid dual-tint instanced streak (`shapes.js`). |
| **`ticket.W`** (`tether` / `tetherEnd`) | **Knowledge Base Doc Tether** | Amber-cyan citation link cable carrying evenly spaced moving mini document-chevron pulses traveling from support to ally/target. | Single pulsing instanced streak. |
| **`hr.W`** (`link` / `linkEnd` / `linkShare`) | **Buddy System Handshake Pulse Link** | Parallel coral-gold conduit rails with a centered rotating sync-node diamond; emits warm coral-gold ripple flash along the link on `linkShare`. | Single coral-gold streak + center flash. |
| **`sprint.W`** (`timebox` / `timeboxEnd`) | **3D Stopwatch Dial Timebox** | Ground-aligned brushed-amber metallic bezel ring (`y = 0.09`, `<= 140` tris) with 12 radial tick marks and an animated sweep hand ticking clockwise from `1.0 -> 0.0` remaining time. | Instanced shrinking ring + rotating inner hex. |
| **`cache.W`** (`echo` / `echoFire`) | **NVMe Memory-Snapshot Echo Ghost** | Translucent blue-violet holographic NVMe blade monolith + scanline shimmer halo anchored at snapshot position; snaps shut with crisp blue-white discharge on `echoFire`. | Translucent billboard hex + plus marker. |
| **`cleaner.R`** (`zone` / `trapEnd`) | **Soapy Janitor Mop-Foam Puddle** | Translucent iridescent cyan-foam ground disc (`vfxRootGroup`) with bubbling procedural noise mask and rotating mini wet-floor caution chevrons around perimeter. | Dashed Mode-1 cyan telegraph ring. |
| **`hr.E`** (`zone` / `trapEnd`) | **Wellness / Policy Circle** | Warm coral-rose architectural compliance floor ring with subtle rotating radial tick marks and soft perimeter sheen. | Dashed Mode-1 coral telegraph ring. |
| **`mod.R`** (`zone` / `trapEnd`) | **Read-Only Quarantine Lockout Zone** | Crimson-steel octagonal containment grid with diagonal caution hatching and crisp corner lock brackets. | Dashed Mode-1 crimson telegraph ring. |
| **`ledger.E`** (`zone` / `trapEnd`) | **Audit Freeze Spreadsheet Grid** | Gold-emerald accounting ledger grid overlay with orthogonal cell dividers and corner debit/credit brackets. | Dashed Mode-1 gold telegraph ring. |
| **`em.R`** (`arena` / `arenaPulse` / `arenaEnd`) | **Mandatory 1-on-1 Calendar Arena** | Sculpted low-profile cobalt perimeter rail ring (`<= 220` tris) studded with 16 evenly spaced calendar time-slot pillars/ticks and meeting-room corner brackets; pulses inward on `arenaPulse` and flares cleanly on `arenaEnd`. | Instanced perimeter ring + 16 radial ticks. |
| **`cabler.Q/R`** (`grapple` / `grappleMiss`) | **Cat6 Grapple Cable & Anchor** | Braided amber/cyan Cat6 tension cable + sculpted RJ45 clamp anchor pin planted at `(ax, ay)` + secondary pull span `(ax, ay) -> (x1, y1)`; emits copper-amber sparks on `grappleMiss`. | Instanced amber/cyan line + pin ring. |
| **Utility Live States** (`suppress`, `reload`, `charge`) | **Lockout Bars, Active-Reload Arc & Focus Arrow** | `suppress`: crossed crimson lockout bars + floor lock ring; `reload`: radial timing ring highlighting the `0.40..0.60` golden sweet-spot sector (`#ffd23f`); `charge`: scaling directional aim arrow + growing charge reticle. | Instanced `shapes.js` rings and streaks. |

#### E.2 Precision Tech-HUD Ground Telegraphs (`src/three/fx/telegraph.js`)

Upgrade the 4 pooled shader modes (`cap = 28`, `vfxRootGroup`, `renderOrder = 2`) with programmer-office precision and NaN-safe GLSL (`precision highp float`, guarded `max(0.0001, ...)`):
- **Mode 0 (Circle Windup):** Crisp anti-aliased outer ring + subtle cardinal caliper ticks + expanding inner fill ring (`uProg`) with soft interior grid lines (`0.12` alpha) and clean completion flash.
- **Mode 1 (Persistent Dashed Zone):** Crisp architectural segmented perimeter ticks, subtle inner radial pulse, and clean `0.85..1.0` fade-out envelope (never obscures champion silhouettes or floor props).
- **Mode 2 (Line / Rect Skillshot):** Precision chamfered-corner lane box with twin lateral guide rails, forward-sweeping progress bar (`uProg`), and center chevron alignment ticks.
- **Mode 3 (Cone Sweep):** Crisp radial fan with degree-scale rim notches, side-rail boundary bars, and outward-sweeping fill arc (`uProg`).
- **Lite Fallback (`setLite(true)`):** Strips interior micro-grid/notch evaluations to a minimal 2-band SDF ring + fill, cutting fragment ALU cost by ~55% on mobile GPUs.

#### E.3 Complete 23-Event `statusfx.js` Upgrade Table

Every single handler in `src/three/fx/statusfx.js` MUST preserve its exact `m.k` contract, safe `try/catch` isolation, and zero-allocation execution while replacing generic flashes with crisp programmer-office visual cues:

| # | `m.k` Event | Champion / Source | Programmer-Office Visual Motif | Primary Visual Primitives & Palette | `setLite(true)` Mobile Behavior |
| :-: | --- | --- | --- | --- | --- |
| 1 | `bleed` | `lex` (Passive) | Red-Ink Legal Clause Drip | Tight crimson ink droplets (`#d02a2a`, `2 + n`) + subtle downward red-pen slash tick. | Cap drops at `2`, omit slash tick. |
| 2 | `verdict` | `lex.R` | Gavel Verdict Stamp | High-contrast crimson-gold seal flash (`#ff5a5a` / `#ffd23f`), crisp X-stamp cross, and gavel shock droplets (`6 + n * 2`). | Halve droplets, keep flash + cross. |
| 3 | `dashChain` | `closer` | Deal-Stage Step Ring | Expanding teal KPI step ring (`#1fb5a8`, radius `70 + 20 * step`) with crisp double-chevron momentum arc. | Single teal ring only. |
| 4 | `growth` | `growth` | Upward Hockey-Stick KPI Surge | Twin lime-green upward trend chevrons (`#5fd35f`) rising cleanly along champion axis. | Single upward chevron. |
| 5 | `track` | `recruiter` / `tester` | Candidate / Target Lock Pin | Crisp orange-amber radar lock bracket + ground caliper pin (`#ff8a1f`, `r = 50`). | Single amber pin ring. |
| 6 | `crunchHit` | `indie` | Crunch-Time Glitch Crit | Crisp white-violet impact flash (`#ffffff`) + angular pixel-shard scatter (`#9b6bff`, `5` shards). | `2` shards + flash. |
| 7 | `objHit` | `mod.W` / Objects | Firewall / Hull Deflection | Steel-blue spark scatter (`#9fb4d0`, `6` sparks) + tight deflection ring (`r = 40`). | `3` sparks + ring. |
| 8 | `deny` | `mod` | Rule Violation Redact X | Crisp metallic-slate cancel cross (`#9aa7b8`, `r = 50`) with brief block flash. | Cancel cross only. |
| 9 | `budget` | `ledger` | Budget Break / Restore Stamp | `ev === 'break'`: shattering gold ledger hex (`#f4e04d`) + crimson overdraft shards (`#ff5a5a`); `restore`/burn: emerald (`#7ed957`) or gold (`#f4e04d`) balance ring. | Omit shards on `break`; single hex/ring. |
| 10 | `rush` | `roadmap` | Sprint Charge Lane (`wind`/`go`/`land`) | `wind`: translucent crimson timeline lane (`w = 150`); `go`: 3 directional sprint chevrons; `land`: crisp milestone blot + radial deadline rays (`#ff5252`). | `go`: 1 chevron; `land`: ring + blot only. |
| 11 | `flight` | `cloudy` | Cloud-Pod Lift-Off / Touchdown | `on`: crisp white server-vapor puff cluster (`#ffffff`, `8` puffs); off: violet-cyan landing ring (`#8a6cff`, `r = 120`). | `on`: `3` puffs; off: single ring. |
| 12 | `hop` | `router` | Packet Hop Arc | Crisp emerald-teal Cat6 packet line (`#2ee6a6`, `w = 14`) connecting hop endpoints. | Unchanged (1 instanced streak). |
| 13 | `ricochetHop` | `viral` / `clip` | Viral Bounce / Cut Link | Magenta-pink bounce beam (`#ff4f8b`, `w = 16`) + white-hot contact sparks (`4`) at bounce point `(x1, y1)`. | Beam + `2` sparks. |
| 14 | `ricochet` | `viral` / `clip` | Ricochet Ready Halo | Crisp magenta-pink priming ring (`#ff4f8b`, `r = 90`) around caster `sid`. | Unchanged (1 instanced ring). |
| 15 | `step` | `recruiter` / `closer` | Flash-Step Afterimage Streak | Crisp orange-coral dash vector streak (`#ff6b35`, `w = 10`, `0.18 s`). | Unchanged (1 instanced streak). |
| 16 | `arena` | `em.R` | Mandatory 1-on-1 Calendar Arena | Cobalt perimeter ring (`#4a7bd0`, `r = 340`) + 16 calendar-hour radial ticks + pooled sculpted 3D calendar stanchion ring via `builders-tethers-auras.js`. | Ring + 8 ticks (skip 3D stanchion mesh). |
| 17 | `arenaPulse` | `em.R` | Attendance Check Ping | Twin concentric cobalt sonar pings (`#4a7bd0`, `r = 50`) on target `tid`. | Single sonar ping. |
| 18 | `arenaEnd` | `em.R` | Meeting Adjourned Flash | Crisp cobalt dismissal flash (`#4a7bd0`, `r = 80`) at arena anchor `oid` + clean release of arena mesh. | Unchanged (1 flash). |
| 19 | `grapple` | `cabler.Q/R` | Cat6 Cable & RJ45 Anchor | Amber Cat6 braided line (`#f2a900`) to sculpted RJ45 anchor pin `(ax, ay)` + secondary pull span `(ax, ay) -> (x1, y1)`; direct cyan cable (`#4fc3f7`) when unanchored. | Instanced lines + flat pin ring (skip 3D RJ45 head). |
| 20 | `grappleMiss` | `cabler.Q` | Cable Snap Spark Whiff | Tight amber copper-wire spark burst (`#f2a900`, `6` sparks) at miss point `(x, y)`. | `3` sparks. |
| 21 | `ticketUse` | `ticket.E` | Ticket Kiosk Dispatch (`wind`/`go`) | `wind`: golden queue-charge ring (`#ffd23f`) on user `id` for `m.ms`; `go`: golden express ticket cable (`x0, y0 -> x1, y1`). | Unchanged (1 ring / 1 streak). |
| 22 | `attach` | `aide` | Executive Companion Sync Ring | Soft lavender-violet tether-dock ring (`#b39ddb`, `r = 80`) around host `id`. | Unchanged (1 ring). |
| 23 | `attachEnd` | `aide` | Companion Detach Spark | Crisp pale-lavender release sparks (`#d1c4e9`, `6` sparks) at host `id`. | `3` sparks. |

---

## 3. Browser Performance & Weak-PC / Mobile Budget Contract

All upgraded deployed objects, telegraphs, turret bursts, and status effects MUST remain strictly inside the VFX slice locked in [`00_MASTER_3D_ART_DIRECTION.md`](./00_MASTER_3D_ART_DIRECTION.md) (`<= 45` desktop / `<= 20` mobile / `<= 10` low draw calls; `<= 30,000` / `<= 12,000` / `<= 6,000` triangles).

### 3.1 Geometry, Draw-Call & Pool Caps

| Constraint | Desktop (`high`) | Mobile (`med`) | Low-End Mobile (`low` / `isLite = true`) |
| --- | :---: | :---: | :---: |
| **Triangles per Deployed Object** | **`<= 300` tris (LOD0)** | **`<= 300` tris (LOD0)** | **`<= 120` tris (LOD1)** |
| **Draw Calls per Solid Deployed Object** | **`1` merged mesh** (plus optional `1` articulated yaw/barrel sub-mesh on turrets/CCTV) | **`1` merged mesh** | **`1` merged LOD1 mesh** |
| **Active Pool Caps** | `objs: 14`, `live: 24`, `shadows: 6`, `urec: 40`, `marks: 14`, `telegraphs: 28`, `turretBursts: 6` | Same hard caps | Halve particle bursts & omit secondary accent sub-meshes |
| **Frustum Culling** | `frustumCulled = true` on every bounded deployed object & burst group (bounding spheres precomputed at init) | `frustumCulled = true` | `frustumCulled = true` |
| **Idle Luminance Ceiling** | **`< 0.88` linear** (strictly below `UnrealBloomPass` `threshold: 1.06`) | **`< 0.88` linear** | **`< 0.88` linear** |
| **Active Peak HDR Accent** | `1.25–1.85` linear (only on detonation flash, `heat >= 7` copper fins, cast impact) | `1.25–1.55` linear | Tone-mapped non-bloom fallback |

### 3.2 Single-Draw-Call Merging & Vertex-Color Baking
- Every static or rigid deployed object (`lint.Q/W/E`, `lex.W`, `mod.Q`, `ticket.E`, `stack.E` arch frame, `router.E` pad + antennas, `indie.E` pedestal + floppy, `roadmap.W` obelisk, `guard.E` sawhorse, `clip.W` tripod, `courier` thermal box, `em.R` arena rail) MUST bake its multi-part silhouette into a **single merged `BufferGeometry`** at factory initialization via `mergeGeometries` (`three/addons/utils/BufferGeometryUtils.js`), encoding material albedo and subtle vertical contact-AO (`0.68` bottom -> `1.00` top) directly into the vertex `color` attribute.
- Articulated assemblies (`embedded` turret tripod base + yawing barrel/fin head; `ward` CCTV pole + panning camera head) cap at **2 merged meshes** total.

### 3.3 Dynamic `setLite(isLite)` Material & Quality Switching
Every module (`objects.js`, all 4 `builders-*.js`, `statusfx.js`, `telegraph.js`, `turret-burst.js`) MUST expose a live `setLite(isLite)` method invoked whenever `Quality.js` switches presets:
1. **Material Swap:**
   - `isLite === false` (`high` / `med`): Solid sculpted objects bind shared `MeshStandardMaterial({ vertexColors: true, roughness: 0.54, metalness: 0.24, envMapIntensity: 0.72 })` (plus a shared brushed-metal variant `roughness: 0.36, metalness: 0.70` where separated) so deployed objects integrate naturally with `RoomEnvironment` IBL and directional sun lighting.
   - `isLite === true` (`low` / mobile): Dynamically swaps all pooled object meshes onto shared `MeshLambertMaterial({ vertexColors: true })` (or `MeshBasicMaterial({ vertexColors: true })` for small glowing tokens/orbs), eliminating PBR specular/IBL shader overhead with zero geometry rebuilds.
2. **Depth-Texture & Shader Simplification:**
   - On `isLite === true` (or when `depthShared` is absent), curtain/portal/shield shaders fall back to additive `MeshBasicMaterial` (zero `tDepth` sampling), `telegraph.js` enables its low-ALU 2-band mode, and `statusfx.js` halves emitted particle/debris counts.
3. **Scene Graph Partition (Zero WebGL2 Feedback Loops):**
   - Solid non-depth-sampling deployed objects mount in `opaqueGroup` (via dedicated `fx-objects-solid` sub-group when provided, or fallback root) so they participate cleanly in depth pre-pass and shadows.
   - Depth-sampling holographic curtains, SQL streams, shield domes, ground zones, and telegraphs mount strictly in `vfxRootGroup`, guaranteeing zero `GL_INVALID_OPERATION` framebuffer feedback loops.

### 3.4 Zero Per-Frame Heap Allocations & NaN-Safe Shaders
- Pre-allocate all scratch `THREE.Vector3`, `THREE.Color`, `THREE.Matrix4`, `THREE.Quaternion`, and reusable pool records at module initialization.
- Zero `new THREE.*`, zero `Array.from`, zero ad-hoc string-keyed texture leaks inside `update()`, `unitPass()`, `champPass()`, `add()`, or `pose()`.
- Specifically eliminate `new T.Color(0xffa849)` in `turret-burst.js` `add()` and per-burst `Array.from` material creation by sharing pooled material arrays and a single scratch `Color`.
- All custom GLSL shaders (`makeSoftPlaneMat`, `telegraph.js`, themed zone shaders) MUST declare `precision highp float;` and guard all divisions, `pow()`, and `normalize()` calls (`max(0.0001, x)`).

---

## 4. Module Architecture & Verification Checklist

### 4.1 Clean Plain-JS ES Module Decomposition

No build step or external npm dependency is added. All files remain static browser ES modules targeting vendored Three.js r160:

```text
src/three/fx/
|-- objects.js                          # Orchestrator: onFx, cast, update, setLite, dispose, unitPass, champPass, stepObjs, stepLive, stepShadows, stepMarks
|-- objects/
|   |-- builders-walls-portals.js       # Merged LOD0/LOD1 pools: pixel.Q, model.E, wire.W, mod.W, stack.E, router.E, indie.E, roadmap.W
|   |-- builders-traps-pins.js          # Merged LOD0/LOD1 pools: lint.Q, lint.W, lint.E, lex.W, mod.Q, ticket.E + stealth alpha helper
|   |-- builders-turrets-units.js       # Merged LOD0/LOD1 pools: embedded turret (heat 0..10), guard.E sawhorse, ward CCTV, tester.W drone, clip.W ring light, zero shadow phantom, courier thermal box, vector icon/mark canvas cache
|   `-- builders-tethers-auras.js       # Pooled ribbons & 3D auras: ops.W, ticket.W, hr.W, sprint.W stopwatch, cache.W NVMe echo, themed zones (cleaner.R, hr.E, mod.R, ledger.E), em.R calendar arena, cabler.Q/R grapple anchor, suppress/reload/charge
|-- statusfx.js                         # All 23 roster-expansion status event handlers + setLite(isLite) particle throttling
|-- telegraph.js                        # 4-mode Precision Tech-HUD ground telegraph pool + NaN-safe GLSL + setLite(isLite)
`-- turret-burst.js                     # Pooled PCB shrapnel & copper-arc detonation burst (<= 2 draw calls, zero allocations, setLite)
```

### 4.2 Shared Builder Interface Contract
Every `src/three/fx/objects/builders-*.js` module exports a single factory:

```js
// createXxxBuilders({ THREE, rootSolid, rootVfx, depthShared, atlas, isLite })
// -> {
//   acquire(variantKey, params),   // Returns pooled { group, update(dt, state), setAlpha(a), setColor(hex), release() }
//   setLite(isLite),               // Swaps PBR <-> Lambert/Basic materials & LOD0 <-> LOD1 geometry live
//   dispose(),                     // Disposes all shared BufferGeometries, Materials, and CanvasTextures
// }
```

### 4.3 Pre-Merge Verification Checklist
1. **Syntax & Server Parity:** `npm run check` passes with zero errors across all modified `src/three/fx/` modules; zero edits to simulation rules or `shared/moba/` schemas.
2. **Silhouette & Theme Audit (`.agents/rules/keep-bug-theme.md`):** Every deployed object in Categories A–E (walls, barriers, guides, firewalls, pins, traps, kiosks, portals, beacons, turrets, barricades, CCTV wards, QA drones, ring lights, shadow phantoms, thermal boxes, tethers, stopwatch timebox, NVMe echo, themed zones, 1-on-1 arena, Cat6 grapple, telegraphs, and all 23 `statusfx.js` events) is visually distinct at `ZOOM_DEFAULT = 18` and reads unmistakably as programmer-office hardware/tooling.
3. **Zero Raw Emojis:** Confirm zero raw Unicode emoji characters remain in `objects.js` (`silenced`, `MARK_GLYPH`, cast `icons`) — all replaced by procedural canvas-vector badges.
4. **Budget & Allocation Audit:**
   - Every deployed object `<= 300` tris on LOD0 (`<= 120` tris on LOD1) and `1` draw call for static merged bodies (`<= 2` for articulated turret/CCTV).
   - Zero `new THREE.*` allocations per frame in `update()`, `unitPass()`, `champPass()`, `statusfx.handle()`, `telegraph.update()`, and `turret-burst.add()/pose()`.
   - `frustumCulled = true` on all bounded deployed-object meshes.
5. **Lighting, Bloom & Depth-Loop Safety:**
   - Idle luminance `< 0.88` across all persistent deployed objects (zero idle bloom wash under `threshold: 1.06`); selective HDR peaks (`> 1.20`) verified on `embedded` high-heat fins (`heat >= 7`), `verdict`, and `pinBoom`.
   - Zero WebGL2 `GL_INVALID_OPERATION` depth-texture feedback warnings when switching between `high`, `med`, and `low` via `setLite(isLite)`.
6. **Clean Match Restart Disposal:** Calling `dispose()` on `objects`, `telegraph`, and `turret-burst` leaves zero leaked geometries, materials, textures, or DOM edge-flash nodes in `renderer.info.memory`.
