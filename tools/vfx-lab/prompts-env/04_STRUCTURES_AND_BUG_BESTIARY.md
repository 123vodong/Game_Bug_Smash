# Environment & Units Spec 04 — Server-Rack Structures, Production Core & Full Bug Bestiary

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Date:** 2026-12-08
- **Target Files:**
  - `src/three/units/structures.js`
  - `src/three/units/bugs.js`
  - `src/three/units/instanced.js`
  - `src/three/units/geo.js`
  - `src/three/units/index.js` (bestiary archetype routing)
  - `src/three/world/camps.js`, `src/three/world/epics.js`, `src/three/world/relics.js`
- **Prerequisite:** [`00_MASTER_3D_ART_DIRECTION.md`](./00_MASTER_3D_ART_DIRECTION.md), [`01_LIGHTING_AND_DEPTH.md`](./01_LIGHTING_AND_DEPTH.md)

---

## 1. Current Baseline Diagnosis

Inspection of `src/three/units/bugs.js`, `instanced.js`, `structures.js`, `camps.js`, `epics.js`, and `relics.js` identifies four opportunities to elevate gameplay readability and programmer-office identity while keeping tight `InstancedMesh` batching:
1. **Towers Lack Damage Storytelling:** `towerGeos()` currently disables rack status LEDs (`if (false)` on line 72 of `bugs.js`) and renders identical pristine geometry from `100%` HP down to `1%` HP until popping instantly into rubble.
2. **Production Core Lacks Presence:** The Nexus (`cbody` + `ccrystal`) reads as two stacked gray boxes with a floating icosahedron rather than a dramatic multi-tier production mainframe pedestal with counter-rotating holographic uptime rings and base floor conduits.
3. **Incomplete Bug Bestiary Differentiation:** `instanced.js` currently covers only 3 lane minions (`melee`, `ranged`, `siege`), 3 generic camp bots (`drone`, `shredder`, `mainframe`), 1 fallback `monster` sphere, `scarab`, and `clock`. Canonical Bug Smash bestiary creatures (`Null`, `Memory Leak`, `Race Condition`, `Legacy`, `Heisenbug`, `Ladybug`, `Critical/Dead Bug`) need distinct, unmistakable isometric silhouettes with `1` instanced draw call per active archetype.
4. **Basic Camp, Epic & Relic Pads:** `camps.js`, `epics.js`, and `relics.js` use primitive flat `RingGeometry` and low-detail decor clusters that can be upgraded into engineered server-bay alcoves, crisp countdown shaders, and faceted heal code-chips within the exact same `2` draw calls per module.

---

## 2. Server-Rack Towers & Production Core (`src/three/units/structures.js`, `bugs.js`)

### 2.1 Layered Server-Rack Tower Architecture
Preserve `STRUCTURE_RADIUS.tower = 70` (`0.70` scene units) and `1` instanced `Batch` per structural sub-layer (`tBody`, `tLedBay`, `tEmitter`, `tRubble`, `tSmoke`):

| Layer / Feature | Visual Specification | Dynamic Behavior & Bloom Calibration |
| --- | --- | --- |
| **Heatsink Plinth & Layered Chassis (`tBody`)** | Octagonal chamfered heatsink base (`1.34` units wide) with cooling fins, stepped `42U` dark-enamel server cabinet (`rackEnamel`), vertical brushed-aluminum corner rails (`brushedMetal`), side exhaust vents, team-colored upper/lower chassis collars (`blue: 0x39a8ff`, `red: 0xff4d5e`), and twin roof patch-cable conduits. | `MeshStandardMaterial` (`roughness: 0.48`, `metalness: 0.35`) receiving `RoomEnvironment` IBL and directional shadows. Hit-flash lerps cleanly via `Batch.add(..., fl)`. |
| **HP-Reactive Status-LED Bay (`tLedBay`)** | Re-enable the vertical front/side drive-bay LED arrays (`8` staggered blade-server indicator bars per face, `aFx.y < 0` staggered blink phases in `geo.js`). | Instance color shifts deterministically with `hpRatio = s.hp / s.maxHp`: **Healthy (`> 50%`)** = Status Green (`0x46e878`), **Damaged (`25%–50%`)** = Warning Amber (`0xffb833`, faster blink), **Critical (`< 25%`)** = Critical Crimson (`0xff3642`, rapid strobe). Kept at `0.85` linear healthy -> `1.35x` HDR pulse when critical or firing. |
| **Rotating Cooling-Dish Emitter (`tEmitter`)** | Topped with a gimballed parabolic cooling-dish / optical lens turret ring (`tRing` + `tCrystal` merged or paired) with cantilevered focus fins that rotate continuously (`t * 1.6`) and yaw to track `s.targetId` when aggroed! | Idle lens core sits at `0.95` linear (subtle sheen); on target lock or shot charge, ramps smoothly to **`1.85x` HDR** so `UnrealBloomPass` (`threshold: 1.06`) lights up the firing aperture cleanly. |
| **Aggro Targeting Laser Beam (`pool.beams`)** | Upgraded `ShaderMaterial` beam mounted in `vfxRootGroup` (never `opaqueGroup`) from tower emitter (`y = 3.12`) to target chest (`y = 0.85`): thin dark-red outer warning sheath + `1.75x` HDR hot-crimson inner core + animated marching dashes toward target. | Zero allocation via `scenePools`; widens slightly and pulses faster when targeting the local champion (`targetId === localId`). |
| **Progressive Damage States (`50%` & `25%` HP)** | - **Below `50%` HP:** Spawn `1` dark rising vent-smoke plume (`b.smoke`) from the side exhaust louvre + amber status LED bay.<br>- **Below `25%` HP:** Spawn `2` dense rising smoke plumes + intermittent cyan/amber spark flickers from the damaged chassis seam + crimson rapid-strobe LED bay. | Driven strictly through existing `b.smoke` `Batch` (`0` extra draw calls, `0` heap allocations). |
| **Destroyed Rubble Footprint (`b.rubble`)** | Dramatic collapsed server-rack wreckage: cracked concrete plinth, toppled bent `42U` frame slab, spilled copper heatsink coils, dark scorch base disc, and slow ember-tinted smoke wisps (`b.smoke`). | `1` draw call across all destroyed towers and cores. |

### 2.2 Production Core (Nexus) Architecture (`cBody`, `cRings`, `cCore`)
Preserve `STRUCTURE_RADIUS.core = 115` (`1.15` scene units):
- **Multi-Tier Mainframe Pedestal (`cBody`):** Stepped octagonal raised-floor dais (`2.4` units wide), 4 radial armored power conduits running outward into the base floor tiles, dual side turbine cooling fans, heavy twin-cabinet mainframe housing, and a large angled front **Live Status Monitor Face** showing server-uptime graph bars (green/blue on Blue Startup core, crimson/amber on Red MegaCorp core; shifts to flashing red `500 ERROR` bars below `35%` HP).
- **Counter-Rotating Holographic Uptime Rings (`cRings`, mounted in `vfxRootGroup` or non-depth-sampling additive batch):** Two tilted segmented concentric holographic rings (`tilt +22 deg` and `-22 deg`, counter-rotating at `+0.75 rad/s` and `-1.15 rad/s`) encircling the upper core spire. Dimmed and locked into a hexagonal firewall cupola (`pool.domes`) whenever `s.invulnerable === true`.
- **Core Reactor Beacon (`cCore`):** Faceted vertical data-crystal / processor prism floating above the mainframe socket with smooth vertical bob and **`1.65x` HDR** core pulse (`0.45x` muted while invulnerable).

### 2.3 Invulnerable Firewall Dome & Range Ring Overlays (`vfxRootGroup`)
- Move `getOverlayPool()` mount from `b.tBody.inst.parent` (`opaqueGroup`) explicitly to **`vfxRootGroup`** (passed from `units/index.js`) so transparent range rings, targeting beams, and invulnerable hex-firewall domes NEVER pollute the `DepthTexture` pre-pass!
- Upgrade `pool.domes` to a subtle Fresnel-rimmed translucent hex-firewall shield (`emissive <= 0.85` so it frames invulnerable towers without blinding bloom).

---

## 3. Full Bug Bestiary & Jungle Camps (Instanced, `1` Draw Call per Archetype)

Every minion, neutral camp creature, and epic boss MUST be instantly distinguishable from the `55 deg` isometric camera by **3D silhouette, locomotion cadence, and accent hue** — never by recolored spheres.

### 3.1 Lane Minions (`src/three/units/bugs.js`)

| Archetype | Batch Key | Silhouette & Programmer-Office Design | Locomotion & `aFx` Shader Animation | Triangle Target |
| --- | :---: | --- | --- | :---: |
| **Melee Bug** | `melee` | Armored beetle carapace with split wing-case seam, brushed metallic team-chevron dorsal plates, articulated forward mandible pincers, twin swept antennae, glowing red/team optical eyes, and 6 scuttling legs (`legs6`). | Fast 6-leg alternating scuttle (`aFx.x = +-1`), forward mandible lunge on attack (`units.lunge`). | `<= 280` tris |
| **Ranged Bug** | `ranged` | Hovering syntax-spitter drone-bug: faceted aerodynamic ladybug/wasp carapace with team-tinted dorsal plates, twin tilted micro-ducted hover thrusters, rear translucent energy abdomen, and under-slung angled syntax emitter nozzle. | Hovering bob (`y = 0.22 + sin`), high-frequency thruster hum, rear emitter glow (`1.25x` HDR tip). | `<= 260` tris |
| **Siege Bug** | `siege` | Heavy wheeled **Legacy Printer / Tank Bug**: wide armored beetle-chassis mounted on 4 chunky rubberized treads/wheels, beige retro-printer paper-feed hood with embossed `COBOL` nameplate, dorsal armored carapace plates, and an elevated heavy rhino-horn projectile cannon barrel. | Heavy low-amplitude rolling chassis rumble + recoiling cannon horn. | `<= 380` tris |

### 3.2 Canonical Bug Bestiary & Jungle Camp Creatures (`src/three/units/bugs.js` & `instanced.js`)

Support both the 5v5 camp hardware/creature roster (`small`, `medium`, `big`, `golden`, `deadline`) and the canonical Story/Wave Bug Bestiary (`null`, `memleak`, `race`, `legacy`, `heisenbug`, `ladybug`, `critbug`), routed cleanly in `src/three/units/index.js` by `u.bugType || u.kind`. Remember `Batch.end()` emits **0 draw calls** whenever `batch.count === 0`, so declaring dedicated batches per archetype incurs zero GPU overhead when an archetype is absent from the active view!

| Canonical Creature | Batch Key | `state.units` Mapping | Unmistakable Isometric Silhouette & Details | Special `geo.js` `aFx` Behavior |
| --- | :---: | --- | --- | --- |
| **`Null` Bug** | `bugNull` | `bugType: 'null'` (or small jungle variant) | Hollow void-ringed beetle: dark obsidian torus/ring abdomen with an empty center hole, stark white-cyan inner rim (`1.35x` HDR), minimalist sharp spider-legs, and `0x00` slit visor. | Slow pulsing void-ring breathing (`aFx.y < 0`) + crisp 6-leg scuttle. |
| **`Memory Leak` Bug** | `bugLeak` | `bugType: 'memleak'` (or medium jungle variant) | Bloated translucent RAM-sludge bug: oversized swelling cyan-teal gelatinous abdomen studded with green PCB/DIMM gold-pin sticks protruding from its back, dripping glowing cyan byte cubes beneath its belly. | Pulsing abdomen swell + bobbing cyan drip motes (`emissive 1.15x`). |
| **`Race Condition` Bug** | `bugRace` | `bugType: 'race'` | Twin-phase offset jitter spider: sleek split-body arachnid built with a primary dark-amber body and a semi-offset cyan/magenta ghost-phase double shell shifted laterally with 8 splayed legs. | High-frequency horizontal phase-jitter oscillation in vertex shader (`aFx.w` stepped snap). |
| **`Legacy` Bug** | `bugLegacy` | `bugType: 'legacy'` | Rusty beige CRT / floppy-disk shell mainframe crab: heavy boxy 1980s beige CRT monitor shell with cracked dark-green phosphor screen face, 3.5-inch floppy slot mouth, oxidized copper pincers, and heavy crab legs. | Slow heavy side-scuttle + flickering dim phosphor screen (`0.70` linear). |
| **`Heisenbug`** | `bugHeisen` | `bugType: 'heisenbug'` | Flickering wireframe-mantis: angular mantis thorax with raised scythe forelegs, faceted skeletal chassis with glowing violet-cyan wireframe rib edges that phase-flicker in visibility. | Quantized `12 Hz` phase-flicker emissive pulse (`aFx.y < 0`, rapid duty cycle) + jagged idle twitch. |
| **`Ladybug`** | `bugLady` | `bugType: 'ladybug'` | Classic glossy crimson-domed office ladybug with crisp black elytra seam, symmetrical black spots, white cheek dots, and curling antennae (used in Story waves & tutorial encounters). | Smooth domed shell specular highlight (`roughness: 0.28`) + brisk scuttle. |
| **`Critical / Dead Bug`** | `bugCrit` | `bugType: 'critical' \| 'dead'` | Jagged high-priority crimson-and-hazard-yellow horned scarab with glowing `X` warning eyes (`1.55x` HDR), spiked dorsal crash-dump shards, and heavy mandibles (flips belly-up with splayed legs for dead-bug state). | Aggressive rapid mandible pulse + high-contrast hazard warning stripe. |
| **`Coffee Drone`** | `drone` | `kind: 'small'` (5v5 Small Camp & Tester drone) | Ceramic office coffee-mug chassis filled with dark espresso, curved side handle, top coaxial counter-spinning matte-carbon quad-rotor blades, cyan optical scanner eyes, and tiny dripping coffee foam rim. | Continuous rotor spin (`aFx.z` vertical-axis spin mode) + smooth hover bob. |
| **`Shredder Bot`** | `shredder` | `kind: 'medium'` (5v5 Medium Camp) | Heavy industrial paper-shredder mech on chunky rubber wheels: beveled gunmetal steel hopper, gleaming zigzag steel shredder teeth, fluttering white paper sheet jamming out the top slot, angry glowing crimson optical bar, and side caution stripes. | Chattering paper flutter + rolling wheel sway + pulsing crimson threat bar. |
| **`Legacy Mainframe`** | `mainframe` | `kind: 'big'` (5v5 Big Camp) | Towering retro beige twin-reel magnetic-tape mainframe golem: heavy plinth feet, dual rotating top tape reels (`aFx.z` rotation), dark console bay with blinking tri-color status rows (`green/amber/red`), copper cooling exhausts, and `COBOL-74` brass plate. | Rotating dual magnetic tape reels + staggered blinkenlight cascade. |
| **`Golden Bug` (Epic)** | `scarab` | `kind: 'golden'` (Lower River Epic) | Faceted royal-gold cyber-scarab (`metalness: 0.78`, `roughness: 0.24`, rich `RoomEnvironment` gold reflections): engraved geometric wing-case seams, armored golden mandibles, iridescent amber-white dorsal core (`1.55x` HDR), 6 bronze-gold jointed legs, and an **orbiting golden coin-prism halo** hovering above its carapace. | Orbiting coin prism rotation (`aFx.z`) + regal scuttling legs + golden sheen. |
| **`THE DEADLINE` Boss (Epic)** | `clock` | `kind: 'deadline'` (Upper River Epic) | Towering crimson-obsidian mechanical **calendar / hourglass dreadnought**: heavy twin steel piston legs, obsidian-and-crimson armored clockwork hull, high-contrast clock face with 12 raised metallic hour indices and **glowing ticking minute/hour hands** (`aFx.z` stepped `2 Hz` tick), twin crimson mechanical alarm bells atop the crown, glowing hourglass sand-core cavity in the lower torso, flashing `00:00` crimson LED countdown banner (`1.75x` HDR), and a sparking rooftop fuse beacon (`2.1x` HDR climax spark). | Stepped mechanical ticking hands (`CLOCK_Y`), vibrating alarm bells when aggroed, strobing `00:00` countdown, and crackling fuse tip. |

### 3.3 Auxiliary Instanced Entities (`bugs.js`)
Keep existing auxiliary entities sharp within the shared PBR upgrade:
- **Rubber Duck Pet (`duck`):** Glossy bright-yellow bath duck (`roughness: 0.30`) with sculpted wing bevels, orange bill, and dark bead eyes.
- **CCTV Ward (`ward`):** Brushed-metal telescopic pole, articulated security-camera housing, dark glass lens hood with team-tinted optical sensor (`1.15x` HDR lens glint) and slow-blinking red `REC` LED.
- **Practice Dummy (`dummy`):** Weighted steel base, wooden/composite torso cylinder, cross-bar arms, target rings, and crisp green bug-sticker badge.

---

## 4. Upgraded Jungle Camp Alcoves, Epic Pits & Tower Relics (`camps.js`, `epics.js`, `relics.js`)

Preserve the strict **`2` draw calls per module** ceiling while replacing primitive geometry with engineered tech-office landmarks:

1. **Jungle Camp Alcoves (`src/three/world/camps.js`, `2` draw calls):**
   - **Call 1 (`camp-decor`, `propStandard`):** Upgrade static camp clutter beside each pit into crisp architectural hardware stacks: `small` = crooked beige 90s tower PCs + dead CRT + spilled floppy disks; `medium` = tipped 42U server rack + tangled cyan/amber Cat6 cables + floor power strip; `big` = twin industrial server cabinets + overhead red rotary alarm housing + warning bollards.
   - **Call 2 (`camp-respawn`, `vfxRootGroup`):** Upgrade the instanced camp floor ring to a crisp segmented hex/bracket perimeter shader showing calm emerald (`ready`) vs pulsing amber progress arc (`respawning`, respecting teammate fog-of-war sight check `SIGHT = 1100`).
2. **Epic Pit Shrines & Countdown Pads (`src/three/world/epics.js`, `2` draw calls):**
   - **Call 1 (`epic-decor`, `rackEnamel` / `brushedMetal`):** Upgrade pit pedestals into sculpted shrines placed on the pit rim (zero overlap with boss click radius): Golden Bug pit gets a stepped gold-trimmed showcase plinth with miniature scarab relief; THE DEADLINE pit gets a crimson-steel calendar monolith with recessed clock dial and hazard bumper rails.
   - **Call 2 (`epic-pad`, `vfxRootGroup`):** Upgrade the `ShaderMaterial` pad (`precision highp float;`, NaN-safe) with crisp segmented radial ticks, sharp `30s` countdown fill arc (`epicGoldenAt` / `epicDeadlineAt`), and subtle HDR rim surge (`1.35x`) only during the final 5 seconds before spawn.
3. **Tower Heal Relics (`src/three/world/relics.js`, `2` draw calls):**
   - **Call 1 (`relic-chip`, `vfxRootGroup`):** Upgrade the floating heal pickup from a bare octahedron to a sculpted 3D **Green `+` Code-Chip / First-Aid Patch Module** (`1.35x` HDR emerald core + dark circuit trim) rotating gently above the pad when ready (`upAt <= srvNow`).
   - **Call 2 (`relic-glow`, `vfxRootGroup`):** Crisp instanced radial progress ring filling smoothly over `COOL = 60000 ms` with zero per-frame allocations (`relicsJson` cached by string equality).

---

## 5. `geo.js` Shader Extension Contract (`patchFx`)

Extend `src/three/units/geo.js` cleanly with zero extra vertex attributes (`aFx = vec4(sway, glow, spin, phase)` stays `16` bytes/vertex):
- **`aFx.x` (Locomotion / Jitter):**
  - `abs(aFx.x) <= 1.5`: 6-leg sinusoidal scuttle (`sin(uT * 16.0 + ip)`).
  - `aFx.x > 2.0`: high-frequency quantized horizontal jitter for `Race Condition` spider (`step` snap at `14 Hz`).
- **`aFx.y` (Selective Bloom-Safe Emissive):**
  - `> 0.0`: steady linear emissive multiplier (`0.4–0.9` for idle screens/eyes, `1.2–2.1` ONLY for hot focal tips like tower emitters, Golden Bug core, and THE DEADLINE fuse/countdown).
  - `< 0.0`: blinking LED / `Heisenbug` flicker (`abs(aFx.y)` peak amplitude, frequency modulated by `aFx.w`).
- **`aFx.z` (Mechanical Rotation):**
  - `> 0.0`: stepped Z-axis clock-hand / tape-reel rotation around `(0, CLOCK_Y)` (for `THE DEADLINE` hands and `Legacy Mainframe` reels).
  - `< 0.0`: continuous Y-axis horizontal rotor / halo orbit around `(0, y, 0)` (for `Coffee Drone` quad-rotors and `Golden Bug` orbiting coin prism!).
- **NaN Safety:** Guard any shader normalization or division with `1e-5` epsilon and use `mat.customProgramCacheKey = () => 'unitfx2'`.

---

## 6. Performance Budget & QA Acceptance Gate

| Subsystem (Peak 5v5 Teamfight) | Desktop (`high`) Calls | Mobile (`med`/`low`) Calls | Triangle Ceiling (Desktop / Mobile) |
| --- | :---: | :---: | :---: |
| Champions (10 active rigs, GLB + ProcRig) | `<= 16` | `<= 12` | `<= 28,000` / `<= 12,000` |
| Structures (`tBody`, `tLedBay`, `tEmitter`, `cBody`, `cRings`, `cCore`, `rubble`, `smoke`, pooled overlays) | `<= 11` | `<= 6` | `<= 12,000` / `<= 5,000` |
| Minions + Active Bug Bestiary (`1` call per active archetype) | `<= 10` | `<= 4` | `<= 15,000` / `<= 5,000` |
| Camps + Epics + Relics (`world/` interactive props) | `6` | `6` | `<= 3,500` / `<= 1,800` |
| **Total Units + Structures Budget** | **`<= 37 / 40`** | **`<= 22 / 22`** | **`<= 55,000` / `<= 22,000`** |

### QA Verification Checklist
1. **Silhouette Lineup Test:** Spawn all 3 lane minions, all 12 Bug Bestiary / camp / epic archetypes, both tower states (`100%`, `40%`, `15%`, `0%`), and both Production Cores in the practice scene at `ZOOM_DEFAULT = 18`; confirm every unit is identifiable in `< 0.5s` with HP bars hidden (`hideChampBars = true`).
2. **Tower Damage Progression:** Damage a Blue and Red tower through `100% -> 50% -> 25% -> 0%`; confirm status LED bay shifts `green -> amber -> crimson`, smoke vents trigger at `50%` and intensify at `25%`, targeting beam locks onto aggroed unit, and rubble + smoke appear cleanly at `0%`.
3. **Zero WebGL Feedback Loops:** Verify `structure-overlays`, `camp-respawn`, `epic-pad`, `relic-chip`, and `relic-glow` mount cleanly in `vfxRootGroup` and produce zero WebGL console warnings with `depthPass: true` on WebGL2 Desktop `high`.
4. **Tight Batching Audit:** Inspect `renderer.info.render.calls` during a live 5v5 bot teamfight with full minion waves, jungle camps, and towers visible; confirm Units/Structures stay `<= 40` calls desktop / `<= 22` calls mobile and zero heap allocations occur inside `units.sync()` or `syncStructures()`.
