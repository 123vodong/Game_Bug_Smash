# Three.js AAA Character Model, PBR & Animation Brief — Brew (`barista`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Silhouette Contract:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Directory Index:** [`README.md`](../README.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/barista.md`](../../prompts/barista.md)  
**Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| **Champion ID / Name** | `barista` / **Brew** — *the Office Barista* |
| **Role / Lane** | Support / `support` |
| **Attack Type / Range** | Ranged / `480 px` (`4.80` scene units at `S = 0.01`) |
| **Primary Color Hex** | `#c8864a` |
| **Office Look (`look`)** | `outfit: 'barista'`, `hat: 'flatcap'`, `prop: 'mug'`, `palette: [0x6f4e37, 0xf5e6d3]` |
| **Legacy Rig Replaced** | Generic `ProcRig P:round` sphere clone -> Authored Procedural `A6_PACK_SUPPORT` Rig |
| **Locked Archetype** | **`A6_PACK_SUPPORT`** (Utility Support / Field Medic) |
| **Base Archetype Proportions** | `H: 1.92` / `ShW: 0.94` / `WaistW: 0.66` / `HipY: 0.78` / `ShY: 1.48` / `NeckY: 1.66` |
| **Final `[H, W]` Scale Multiplier** | **`[0.98, 1.02]`** (applied on top of `CHAMP_SCALE = 0.72`, feet pinned at `y = 0.00`, facing `+Z`) |
| **Isometric Silhouette Read (18u Zoom)** | Tweed flatcap with curved front bill, rich leather barista apron with crimson bowtie over rolled-sleeve cream shirt, prominent pressurized **Copper Espresso Boiler Backpack** with twin brass pressure gauges and vertical steam-vent chimneys, oversized brass **Portafilter / Shot Mug Cannon** in `hand_r`, and stainless **Frothing Milk Pitcher** in `hand_l`. |

### Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)

All sockets expose deterministic `getSocketWorldPos(name, outVec3)` and `getSocketBasis(name, outPos, outDir)` transforms aligned with [`../../prompts/barista.md`](../../prompts/barista.md):

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` | Primary Shipped VFX Consumers (`src/three/fx/skills/barista.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `handslot.r -> portafilterMug -> spout` | `(0.00, 0.64, 0.04)` | `AA` roasted coffee-bean crema toss, `Q` 3-stream pressurized espresso nozzle, `E` caramel syrup pour spout |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.48, 0.05)` | Brass portafilter / steaming shot mug handle (`+PI/2` X-rotation projects spout `+0.64` along `+Z`), Beat 1 tamper flick |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.48, 0.05)` | Stainless frothing milk pitcher & `W` steam-wand emitter, `R` brass cafe service bell tap |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.30, 0.10)` | Floating 3-slot ingredient mix pip orbit (`kit:mix:<S|M|G>`), crimson bowtie center, Fresnel rim focus |
| `head` | `torso -> headG -> head` | `(0.00, 1.82, 0.00)` | Tweed flatcap mount, ambient aroma puff clearance, `R` service-bell acoustic ding elevation |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | `W` micro-foam wave base, all 5 `R` Serve floor groundings (`shot`, `milk`, `syrup`, `mocha`, `plain`) |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly with plain-JS Three.js r160 procedural geometries (`LatheGeometry`, beveled `ExtrudeGeometry`, tapered `CylinderGeometry`, capsule limbs — zero un-beveled box clones). Each limb merges its `matte`, `metal`, and `accent` sub-parts into one multi-group `BufferGeometry` cached once per `champId`.

| Rig Node / Limb | Three.js r160 Procedural Primitives (Zero Raw Boxes) | Baked Vertical Vertex-AO | Target Tris (`high`/`med`) |
| --- | --- | :---: | :---: |
| `torso` | Compact warm `LatheGeometry` cream shirt torso overlaid with a full-length sculpted leather **Barista Apron** (`ExtrudeGeometry` beveled bib, front tool pocket, crossed leather shoulder straps), crisp crimson bowtie (`ExtrudeGeometry` dual tapered wedges) at collar, and waist tie-band. | `0.72` apron hem -> `1.00` collar | `190` |
| `head` | Sculpted head (`LatheGeometry`, 12 segs) with neat barista mustache tuft (`ExtrudeGeometry` curved bevel) and iconic **Tweed Flatcap** (`LatheGeometry` flattened domed crown pitched slightly forward over a beveled curved front brim). | `0.78` chin -> `1.00` flatcap top | `140` |
| `armL` + `armR` | Rolled-sleeve cream shirt biceps with folded cuff rings + sturdy forearms (`CylinderGeometry` 8 segs) angled comfortably for brewing and pouring. | `0.75` underarm -> `0.98` shoulder | `120` |
| `legL` + `legR` | Dark espresso cafe trousers (`CylinderGeometry` 8 segs) with articulated knee joints and non-slip beveled leather cafe work-boots (`ExtrudeGeometry`). | `0.72` ankle -> `0.95` hip | `120` |
| `packRig` (Secondary) | Prominent **Pressurized Copper Espresso Boiler Backpack** (`z = -0.34`): riveted vertical `LatheGeometry` copper pressure drum with domed brass top cap, dual angled top steam-vent relief chimneys (`CylinderGeometry`), twin circular brass pressure-gauge dials mounted high on the dorsal rim (readable from 55-deg camera), and a braided flexible pressure hose (`TubeGeometry`) routing toward `hand_r`. | `0.74` lower boiler -> `1.00` brass dome | `165` |
| `hand_r` / `hand_l` Props | Oversized **Brass Portafilter / Steaming Espresso Shot-Mug Cannon** (`LatheGeometry` fluted ceramic-and-brass brew head with dual twin-spout nozzle at `+0.64`, angled ebony handle, glowing crema meniscus) + `hand_l` beveled **Stainless Frothing Milk Pitcher** (`LatheGeometry` tapered spouted jug with loop handle). | `0.76` underside -> `1.00` spout rim | `145` |
| **Total Budget** | **Merged per-limb multi-group buffers, 1 shared shader program (`bs-champ-rim-v1`)** | **Continuous `0.72 - 1.00` AO** | **`880 tris` (`<= 900` cap)** |

- **Draw Calls:** `<= 2-3` draw calls total per champion (merged multi-group limb buffers sharing 3 pooled PBR materials).
- **Per-Frame Allocations:** Strictly `0` (`new Vector3/Matrix4/Euler/Color` forbidden in `update()`).

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Every material instance in `ChampView.mats` is patched via `patchChampRim(mat, this._rimUniforms)` (`customProgramCacheKey = () => 'bs-champ-rim-v1'`, Fresnel exponent `2.6`).

| Material Slot | Role & Assigned Parts | Hex Colors | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective HDR Gate (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Espresso leather barista apron (`#4a3320`), tweed flatcap (`#6f4e37`), rolled-sleeve cream shirt (`#f5e6d3`), crimson bowtie (`#b83232`), dark cafe trousers & boots (`#2b221c`) | `#4a3320`, `#6f4e37`, `#f5e6d3`, `#b83232` | `0.85` | `0.00` | `0.35` | `0x000000` idle; vertex-color vertical AO (`0.72 -> 1.00`) separates cream shirt folds, leather apron bib, and flatcap brim cleanly. |
| **Mat 1 (`metal`)** | Burnished copper pressurized espresso boiler tank (`#c87d4b`), brass pressure-gauge bezels, steam relief valves & portafilter basket (`#e0b84c`), stainless milk pitcher (`#cfd8dc`) | `#c87d4b`, `#e0b84c`, `#cfd8dc` | `0.30` | `0.86` | `0.85` | `0x000000` idle; rich warm copper/brass specular reflections make the dorsal boiler tank and portafilter pop under directional key light. |
| **Mat 2 (`accent`)** | Crema-gold twin pressure-gauge dials, portafilter crema liquid meniscus, boiler sight-glass strip (`#ffd27d` / `#c8864a`) | `#ffd27d`, `#c8864a`, `#f5e6d3`, `#ffad33` | `0.14` | `0.10` | `1.00` | **Idle:** Linear emissive `0.68` (`< 0.90`, zero idle bloom halo). **Active Mix / Cast:** Sight-glass & gauge accents tint to live `kit:mix` color and surge to `1.45 - 1.95` (`> 1.15`) on Q/W/E/R climax. |

### Reactive Fresnel Rim Tint Table (`bs-champ-rim-v1`)

| State / Event | `uRimColor` Hex | Peak `uRimIntensity` | Duration / Behavior |
| --- | :---: | :---: | --- |
| Idle | `0x000000` | `0.00` | Clean warm matte/copper silhouette |
| Hover / Target Select | `0xc8864a` | `0.55` | Warm crema-gold edge rim while hovered |
| `Q` Espresso Shot (`+S`) | `0xc8864a` | `1.50` | `0.34 s` dark-roast crema burst |
| `W` Steamed Milk (`+M`) | `0xf5e6d3` | `1.50` | `0.35 s` soft ivory micro-foam sheen |
| `E` Syrup Spill (`+G`) | `0xffad33` | `1.60` | `0.38 s` glossy amber caramel flash |
| `R` Serve (5 Recipes) | `0xc8864a` / `0xf5e6d3` / `0xffad33` / `0x7ed957` / `0x8d6e63` | `2.10` (`1.10` on `plain`) | `0.55 s` recipe-matched service flare + `GOLD_HEX` (`0xf0d58a`, `2.35`, `0.85 s`) on Lock-In |

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r`) — Pressurized Brass Portafilter / Shot-Mug Cannon:**
   - Sculpted heavy brass espresso portafilter head fused with an oversized steaming ceramic-lined shot mug, angled dark-wood handle grip (`hand_r`), twin forward extraction spouts (`weapon_tip` at `(0, 0.64, 0.04)`), and glowing crema surface meniscus connected via flexible hose to the dorsal boiler.
2. **Off-Hand Tool (`hand_l`) — Stainless Frothing Milk Pitcher:**
   - Fluted tapered brushed-steel barista pitcher held in `hand_l` (`(0, -0.48, 0.05)`); sweeps outward on `W` Steamed Milk to spray ivory micro-foam and taps an invisible counter service bell on `R` Serve.
3. **Dorsal Rig (`packRig`) — Pressurized Copper Espresso Boiler Backpack:**
   - Domed vertical burnished-copper pressure vessel (`z = -0.34`) crowned by two brass safety-valve steam chimneys and twin circular pressure gauges readable directly from the 55-deg isometric camera. Differentiates Brew immediately from `ops` (server rack canisters), `hr` (folio tabs), `ticket` (ticket printer), and `aide` (calendar caddy).
4. **Live Mixology State Visual Indicators (`kit:mix:<S|M|G>` on `TeamChamp.buffs`):**
   - **Boiler Sight-Glass & Gauges (`packRig`):** Dynamically reflect current `0-3` ingredient mix (`S` dark espresso `#c8864a`, `M` ivory milk `#f5e6d3`, `G` golden syrup `#ffad33`, balanced `Mocha` `#7ed957`, empty `Plain` dim `#8d6e63`).
   - **Ambient & Active Steam:** Dorsal chimneys vent tiny non-bloom ivory micro-steam puffs every `2.8 s` in idle (`high`/`med`), escalating to a brisk pressurized hiss puff on `Q`/`W` and full boiler vent on 3-ingredient `R` Serve.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated via deterministic zero-allocation `evaluatePose(state, dt, t)` with critically damped cross-fade blending (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/recovery).

### 5.1 Idle & Office-Prop Fidget (`IDLE`)
- **Base Posture (`A6_PACK_SUPPORT`):** Ground-pinned feet (`y = 0.00`), cheerful slightly forward counter-balanced cafe stance carrying the heavy copper boiler (`2.5 s` period, `sy: +/- 0.020`), attentive head tilt (`+/- 0.08 rad`), `hand_r` gently swirling the portafilter mug in a lazy horizontal figure-8 while `hand_l` cradles the frothing pitcher.
- **Secondary Micro-Motion:** `packRig` copper boiler settles with realistic heavy weight lag; dorsal pressure gauges glow softly at `0.68` (sub-bloom); tiny ambient steam wisps vent every `2.8 s` (`high`/`med`).
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration, `0.08 s` cancel):** Raises the steaming portafilter shot mug toward `head` (`0.5 s`), pauses for an appreciative connoisseur sip (`0.4 s`), and lowers with a crisp satisfied nod and slight flatcap dip.

### 5.2 Locomotion (`LOCOMOTION`)
- **Walk (`70 - 259 px/s`):** Stride `6.5 + speed * 0.015 rad/s`, buoyant cafe-floor stride (`torso lean 0.08 rad`, arm/leg swing `0.42 / 0.50 rad`), CoM bob `0.04 m`.
- **Run (`260 - 419 px/s`):** Stride `8.5 + speed * 0.016 rad/s`, lean `0.17 rad`, crisp knee-lift (`kneePitch = max(0, -cos(ph)) * 0.72`), portafilter and milk pitcher held level to avoid spilling (`leg swing 0.90 rad`), CoM bob `0.085 m`.
- **Haste Sprint (`>= 420 px/s`, e.g. `R` Sugar Rush `+35% MS`):** Stride `12.5 + min(speed, 700) * 0.012 rad/s`, energetic lean `0.27 rad`, `0.04` Z-stretch, warm crema-dusted puffs at `feet` (`high`/`med`).
- **Secondary Spring (`omega = 14 rad/s`, `zeta = 0.72`, capped `+/- 0.65 rad`):** Heavy copper boiler pack, braided pressure hose, and apron hem lag realistically behind turns and sudden halts.

### 5.3 Basic Attack (`BASIC_ATTACK` — `RANGED_WAND_CAST`)
- **Timing Curve (`0.28 - 0.36 s` scaled inversely by Attack Speed, synced to `barista.md` `AA`):**
  - **Beat A Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`):** Tilts brass portafilter spout back slightly (`35 ms` tamper flick glint at `weapon_tip`); lower body continues walking cleanly.
  - **Beat B Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Brisk conductor wrist-flick pitches the roasted-bean crema droplet from `weapon_tip` at `p = 0.36` while `hand_l` milk pitcher lifts symmetrically in counter-balance.
  - **Beat C Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Damped swirl recovery settling back into level cafe carry.

### 5.4 Q / W / E / R Cast Archetypes Synced to 5-Beat VFX (`../../prompts/barista.md`)

| Slot & Skill | Cast Archetype | Beat 1-2 Wind-Up & Telegraph | Beat 3 Hold (`holdDip`) + Climax Pose | Beat 4-5 Payload & Recovery | Rim & Recoil Hooks |
| --- | :---: | --- | --- | --- | --- |
| **Q — Espresso Shot** (`projectile`, 3-stream) | `cast_thrust` | `0-50 ms` plants back foot, coils right elbow `-0.42 rad`, locks portafilter nozzle toward aim as `+S` pip snaps to `chest`. | `50 ms` steam-valve hiss compression, then crisp `+Z` portafilter thrust (`armR -1.62 rad`, `prop pz +0.26`) firing 3 fanned scalding jets (`28 deg`). | Firm recoil absorb (`0.14 s` settle) while boiler vents quick rear steam puff. | `pulseRim(0xC8864A, 1.5, 0.34)`, `triggerCastRecoil('q', 0.65)` |
| **W — Steamed Milk** (`allies`, `450 px`) | `cast_channel` | `0-55 ms` angles `hand_l` milk pitcher and steam wand inward/downward toward `chest` (`armL/R -1.35 rad`) as `+M` pip snaps to orbit. | `55 ms` steam-wand hiss hold (`scale 0.94`), then plush outward twin-arm flourish rolling the ivory micro-foam wave to `450 px`. | Smooth serene return (`0.16 s`) while boiler pressure stabilizes. | `pulseRim(0xF5E6D3, 1.5, 0.35)`, `triggerCastRecoil('w', 0.55)` |
| **E — Syrup Spill** (`circle`, `delay: 400 ms`) | `cast_sweep` | `0-60 ms` winds right arm wide `-1.15 rad` tipping glossy syrup bottle from `weapon_tip` as `+G` pip enters `chest` orbit. | `60 ms` apex bottle-tip hold (`[340, 400] ms` synchronized with glob splat), sweeping `120 deg` across target to sling sticky caramel ropes (`190 px`). | Counter-twist foot-plant settle (`0.16 s`). | `pulseRim(0xFFAD33, 1.6, 0.38)`, `triggerCastRecoil('e', 0.60)` |
| **R — Serve** (`serve`, 5 recipes + `sizeMul`) | `cast_channel` | `0-80 ms` taps brass cafe service bell with `hand_l` while collapsing `0-3` `chest` pips (`armL/R -1.4 rad`); pose weight scales with ingredient count (`0.60x / 0.85x / 1.00x`). | `55-85 ms` service-bell ding stillness (`scale 0.94`), then recipe-matched climax fling: forceful portafilter slam (`shot`), graceful pitcher arc (`milk`), overhead shaker burst (`syrup`), twin-hand cafe swirl (`mocha`), or deadpan casual shrug (`plain`). | Satisfied barista presentation bow (`0.18 s` cross-fade back to `IDLE`/`LOCOMOTION`). | `pulseRim(outcomeCol, 2.1, 0.55)`, `triggerCastRecoil('r', 0.48)` |

### 5.5 Reactive States (`HIT_FLINCH`, `CC`, `RECALL`, `DEATH`)
- **Additive `HIT_FLINCH` (`0.10 s`):** Upper-torso kickback (`torso.rotation.x -0.14 rad`, `z +/- 0.10 rad`, `headG.rotation.x +0.12 rad`) via `sin(p * PI) * (1 - p)` without spilling active casts or slowing movement.
- **CC Overrides (`cc:*`):** Standard priority stack (`airborne` > `stun`/`suppress` > `fear` > `charm` > `root` with feet pinned `y = 0.00`).
- **Recall (`RECALL_MS`):** `0.00-0.25 s` perches comfortably on an instant holographic cafe barstool (`A6` perch); loops pouring silky latte art from the stainless pitcher into the steaming shot mug and taking a relaxed sip; final `0.60 s` rises `+0.18 m` with quadratic team-color `uRimIntensity 0 -> 1.85` and `0.08 s` vertical scale-compress vanish.
- **Death Collapse (`0.65 s`):** `0.00-0.18 s` knees buckle and portafilter/pitcher tilt out; `0.18-0.50 s` slumps cleanly to floor (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`); `0.50-0.65 s` copper boiler releases one dying steam hiss as twin pressure gauges and crema meniscus flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) and extinguish.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select Showcase Hooks (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`scale 0.72` `easeOutBack`), lands on plinth at `t = 0.18 s` with `0.14 s` buoyant knee settle (`sy: 0.88 -> 1.0`), crema-gold ring pulse, and `pulseRim(0xc8864a, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Automatically invokes `triggerFidget()` connoisseur espresso sip and flatcap nod.
- **Q / W / E / R Preview Poses (`triggerPose(slotName)`):** Plays `cast_thrust` (`Q`), `cast_channel` (`W`/`R`), or `cast_sweep` (`E`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0xc8864a, 1.65, 0.48)`.
- **Lock-In Signature Salute (`triggerLock()`, `0.75 s`):** Raises the steaming portafilter shot mug high in a warm celebratory toast (`hand_r`), vents a celebratory puff from the copper boiler, and pulses `GOLD_HEX` `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier Degradation & Reduced Motion (`src/three/core/Quality.js`)

| Tier | Geometry & Tris | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full sculpted LOD0 (`880 tris`, copper boiler rivets, twin brass gauges, braided hose, twin-spout portafilter) | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full 2nd-order spring + ambient boiler steam + idle fidgets + sprint dust; `castShadow = true` (`2048`) |
| **`med`** | Full sculpted LOD0 (`880 tris`) | 3-role PBR + IBL + Fresnel rim | Simplified 1st-order damp + halved ambient steam + fidgets; `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`<= 465 tris`: boiler rivets & hose omitted, twin gauges merged to single brass dial, mustache omitted) | Single merged vertex-color `MeshStandardMaterial` (1 draw call), rim disabled | Secondary springs & idle steam disabled (rigidly parented); `castShadow = false` |
| **`setReducedMotion(true)`** | Unchanged LOD | Unchanged PBR; rim intact | Idle bounce & fidget amplitude clamped to `0.35x`, spring overshoot off, hit-flinch head kick off, sprint dust off |

### 6.3 5-Point Visual & Technical Verification Checklist
1. **Unlit Black-Fill Isometric Silhouette Test (`18 u` zoom, `55 deg` pitch):** Tweed flatcap bill, wide cylindrical copper espresso boiler pack with twin top chimneys, portafilter mug, and milk pitcher read unmistakably as Brew without color and separate cleanly from `ops`, `hr`, `ticket`, and `aide`.
2. **6-Socket & 5-Beat Sync Audit:** Trigger `AA`, `Q`, `W`, `E`, and all 5 `R` recipes in VFX Practice Ground (`../../prompts/barista.md`) and verify `weapon_tip` aligns to espresso/syrup pours, `chest` centers `kit:mix:<S|M|G>` pips, and `feet` stays pinned `y in [-0.02, 0.03]`.
3. **Zero Idle Bloom Gate:** Under `UnrealBloomPass(threshold: 1.06)`, confirm idle pressure gauges and crema meniscus (`0.68`) produce zero bloom halo; HDR bloom fires strictly during active casts and `R` Serve climaxes (`> 1.15`).
4. **Zero Per-Frame Allocations & Smooth Blend Gate:** Verify `0` heap allocations inside `evaluatePose()` and `maxDeltaAngle <= 0.45 rad/frame` across rapid `Q -> W -> E -> R` mixology rotations.
5. **Programmer-Office Theme Lock:** Confirm zero generic round orbs remain; tweed flatcap, leather apron, crimson bowtie, pressurized copper espresso tank, brass portafilter, and frothing pitcher read purely as office break-room barista craftsmanship.
