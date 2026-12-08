# Model (`model`) — 3D Champion Model, PBR Material & Animation Brief

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Art Direction:** [`../00_MASTER_3D_ART_DIRECTION.md`](../00_MASTER_3D_ART_DIRECTION.md)  
**Silhouette Matrix:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/model.md`](../../prompts/model.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `model` / **Model** — *the Data Sorcerer* |
| **Role / Lane** | `Controller` / `mid` |
| **Attack Type / Range** | `ranged` / `480 px` (`4.80` world units at `S = 0.01`) |
| **Primary Color & Look Palette** | `colorHex: #00d4aa`; `look`: `outfit: sweater`, `hat: glasses`, `prop: chart`, `palette: [0x00d4aa, 0x005f4b]` |
| **Locked Archetype & Base Frame** | `A4_COAT_MAGE` (`H: 2.14 / ShW: 0.88 / WaistW: 0.56 / HipY: 0.96 / ShY: 1.68 / NeckY: 1.88`) |
| **Final Scale Multiplier `[H, W]`** | `[1.08, 0.94]` (applied on top of `CHAMP_SCALE = 0.72`; feet grounded at `y = 0.00`, front facing `+Z`) |
| **Legacy Silhouette Retired** | KayKit `Skeleton_Mage` fantasy undead skull and hooded necromancer robe (`rig: 'Skeleton_Mage', null, null`) |

### Isometric Silhouette Read (18-Unit Camera Zoom, 55-deg Pitch, FOV 32 deg)
Model reads instantaneously from overhead as a **tall, stately ML scientist**: **thick-rimmed silver analyst spectacles**, a **long flared split ocean-teal sweater and dark charcoal academic trench coat** (`coatL` / `coatR`), a **glowing holographic bar-chart/tensor slate wand** in the right hand, an **open conducting left palm**, and **up to 3 orbiting faceted teal geodesic tensor-node icosahedra** (`orbitFocus`, dynamically driven by live `kit:orbs:0..3` state) circling the upper torso.

### Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)

| Socket Name | Rig Node Path | Authoring Local Offset (`units`) | Primary VFX Consumers ([`../../prompts/model.md`](../../prompts/model.md)) |
| --- | --- | --- | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh -> tip` | `(0.00, +0.64, 0.00)` at chart-wand apex (`+PI/2` X on `handslot.r` projects `+0.64` along `+Z`; fallback `(0, 0, 0.55)`) | `AA` geodesic tensor-node release, `Q` Gradient Descent target vector, `E` Random Forest binary root-node seed cast |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.54, 0.06)` | Primary cast recoil (`triggerCastRecoil`) and orb-spend dispatch pivot |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.52, 0.10)` | Open conducting palm guiding orbiting tensor nodes, `W` Overfit polygon hull weave, `R` Big Data gravitational crush brace |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.50, 0.08)` (`shY - 0.18`; `orbitFocus` orbital center `(0.00, 1.50, 0.00)` radius `0.68`) | `kit:orbs:0..3` orbital telemetry center, `W` shrink-wrapped regression hull anchor, `pulseRim` Fresnel flash |
| `head` | `torso -> headG -> head` | `(0.00, 2.02, 0.00)` (`neckY + 0.14`) | Analyst glasses prediction gleam during `R` `850 ms` windup and passive orb regen |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | Ground-pinned scholar stance, `W` depth-faded base contact ring |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly in plain ES-module Three.js r160 (`src/three/units/proc.js` + `src/three/units/gear.js`) with zero raw un-beveled cubes. Sub-parts per articulated limb merge via `mergeGeometries([matteGeo, metalGeo, accentGeo], true)` into a single cached multi-group `BufferGeometry` per `champId`, with smooth `computeVertexNormals()` and baked vertical vertex-AO darkening (`0.72` at coat hem/underarm to `1.00` at trench lapels, spectacles, and tensor facets).

| Rig Node / Limb Group | Plain-JS Three.js r160 Primitives (Zero Raw Boxes) | Material Groups | LOD0 Tris (`high`/`med`) | LOD1 Tris (`low`) |
| --- | --- | --- | :---: | :---: |
| `torso` | 10-seg `LatheGeometry` ocean-teal knit sweater chest + beveled `ExtrudeGeometry` open dark-charcoal academic trench coat with crisp peaked lapels + subtle collar shawl | `matte`, `metal`, `accent` | `184` | `100` |
| `coatL` / `coatR` (Secondary Spring) | Twin long flared beveled `ExtrudeGeometry` trench-coat tail panels (`hips` rear-side spring pivots) with thin teal inner-lining accent trim | `matte`, `accent` | `88` | `42` |
| `head` (`headG`) | 10-seg sculpted `LatheGeometry` head + neat swept scholar hair shell (`ExtrudeGeometry`) + iconic **thick-rimmed brushed-silver rectangular analyst glasses** (twin beveled lens frames + bridge + temple bars) | `matte`, `metal`, `accent` | `162` | `88` |
| `armL` + `armR` (`forearmL`/`R`) | Tapered 8-seg `CylinderGeometry` trench sleeves with buttoned cuff straps + articulated conducting hands (`hand_l` open palm) | `matte`, `metal` | `112` | `64` |
| `legL` + `legR` (Articulated Knee) | Tall slim tailored charcoal slacks + beveled academic leather oxfords with subtle teal heel accents (`ExtrudeGeometry`) | `matte`, `accent` | `112` | `64` |
| `propMesh` (`hand_r` Chart Wand) | Sleek `0.64`-unit brushed-silver baton rod supporting an angled translucent **holographic bar-chart / tensor slate wand** (`ExtrudeGeometry` bezel + 3 ascending glowing teal histogram bars; `weapon_tip` at top bar apex) | `matte`, `metal`, `accent` | `116` | `58` |
| `orbitFocus` (3x Live Tensor Orbs) | **3 orbiting faceted geodesic icosahedra** (`IcosahedronGeometry(0.11, 0)` x 3, `20 tris` each + slim orbital ring frame), individually toggled `visible = (i < orbCount)` from live `kit:orbs:N` | `matte`, `metal`, `accent` | `108` | `48` |
| **Total per Champion** | **7 articulated rig nodes sharing 3 pooled PBR material roles** | **3 slots (`<= 3` draw calls)** | **`882 tris`** (`<= 900` cap) | **`464 tris`** (`<= 480` cap) |

- **Draw Call Budget:** `<= 3` draw calls on `high`/`med` (`bs-champ-rim-v1`); `1` draw call on `low` (`lite: true`).
- **Baked Vertex AO Range:** `0.72` inside open trench coat underside, inner coat tails, and knees up to `1.00` on spectacles top rim, shoulder lapels, and top bar of chart wand.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Strict selective bloom discipline (`UnrealBloomPass` `threshold: 1.06`): idle emissive stays `< 0.90` (zero idle bloom halo), rising `> 1.15` strictly during orb-spend casts and `R` Big Data singularity climaxes.

| Material Slot | Role & Surface Coverage | Base Hex | `roughness` | `metalness` | `envMapIntensity` | Emissive / HDR Rule |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Deep ocean-teal knit sweater (`#005F4B`), dark charcoal academic trench coat & slacks (`#182028`), hair, leather oxfords & dark tensor core facets (`#052620`) | `#005F4B`, `#182028`, `#052620` (vertex colors) | `0.83` | `0.00` | `0.35` | `0x000000` idle; vertical vertex-AO (`0.72 - 1.00`) sculpted into trench folds |
| **Mat 1 (`metal`)** | Brushed silver analyst spectacle frames, chart-wand baton shaft & slate bezel, trench cuff buttons, orbital ring struts | `#B8C2CC` | `0.30` | `0.85` | `0.85` | `0x000000` idle; crisp metallic edge highlights on spectacles and wand bezel |
| **Mat 2 (`accent`)** | Holographic bar-chart bars on wand, 3 orbiting geodesic tensor-node cores, trench inner-hem piping, spectacle prediction sheen | `#00D4AA` (primary), `#6CFFDA` (overfit/peak) | `0.10` | `0.12` | `1.00` | **Idle:** `0.80` linear (`< 0.90`, zero idle bloom). **Active Cast:** `1.80` on `Q`/`W`/`E` orb-spend, `2.60` cyan-white HDR peak on `R` Big Data crunch (`> 1.15`) |

### Reactive Fresnel Rim Contract (`patchChampRim`, Cache Key `bs-champ-rim-v1`)
- **Idle State:** `uRimIntensity = 0.0`, Fresnel exponent `2.6`.
- **Hover / Selection Highlight:** `_hoverCol = 0x00d4aa`, `uRimIntensity = 0.45`.
- **Hit Flinch Flash:** `flashT = 0.14 s` additive teal-white flash, restoring cleanly afterward.
- **Skill Cast Pulses (Synced to VFX Brief):**
  - `AA`: `pulseRim(0x00d4aa, 0.85, 0.16)`
  - `Q` (`Gradient Descent`): `pulseRim(0x00d4aa, 1.50, 0.35)`
  - `W` (`Overfit`): `pulseRim(0x6cffda, 1.50, 0.34)`
  - `E` (`Random Forest`): `pulseRim(0x2ecc71, 1.60, 0.38)`
  - `R` (`Big Data`): `pulseRim(0x00ffcc, 2.10, 0.85)`

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` — Holographic Bar-Chart / Tensor Slate Wand):**
   - Tall `0.64`-unit brushed-silver conductor rod topped by an angled chamfered frame housing **three stepped glowing teal histogram bars** (`#00D4AA`, `0.80` idle luminance). `sockets.weapon_tip` sits at `(0.00, +0.64, 0.00)` at the apex bar so `AA` geodesic tensor nodes and `Q`/`E` aim vectors project cleanly forward.
2. **Off-Hand Focus (`hand_l` — Open Tensor-Conducting Palm):**
   - Left hand remains unencumbered and open palm-up at mid-chest, visually conducting the orbital speed of the floating geodesic tensor orbs and pulling inward to weave `W` Overfit polygon hulls or crush `R` Big Data singularities.
3. **Overhead & Shoulder Silhouette Anchor (Analyst Glasses + Tall Flared Trench + 3 Orbiting Tensor Orbs):**
   - **Spectacles:** Prominent rectangular brushed-silver analyst glasses catching directional key specular, clearly distinct from `pixel` (tilted beret), `lint` (brass monocle + giant red pen), `wire` (round spectacles + white coat + artboard), and `arch` (wire glasses + blueprint staff).
   - **Tall Scale (`[1.08, 0.94]`):** Tallest slender trench-coat profile in Batch 1, framed symmetrically by 3 hovering geodesic icosahedra (`radius 0.68`, `y = 1.50 +/- 0.08`).
4. **Live Kit / Resource State Visuals (`kit:orbs:0..3`):**
   - Parsed continuously from `parseKitTags(c.buffs).orbs` (`0`, `1`, `2`, or `3`).
   - Exact number of visible orbiting geodesic icosahedra (`0..3`) around `chest` matches authoritative orb charges 1:1. When a new orb finishes regenerating, the spectacles emit a crisp `0.18 s` specular gleam (`0.80 -> 0.89`) and the newly spawned orb scales `0.0 -> 1.0` with `easeOutBack`. When `Q`, `W`, `E`, or `R` spends `N` orbs, those exact nodes wink off `orbitFocus` seamlessly as `model.js` launches their homing splines into the cast zone.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Driven by deterministic pure-evaluation `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/idle recovery).

### 5.1 Ground-Pinned `IDLE` & Signature Office-Prop Fidget
- **Idle Posture (`A4_COAT_MAGE`):** Period `2.8 s`, squash `sy: +/- 0.014`, `phase0 = (hash('model') % 628) * 0.01`. Feet strictly pinned at `y = 0.00`. Tall poised upright scholar stance, `hand_l` raised slightly palm-up conducting the `0..3` orbiting geodesic tensor icosahedra (`1.2 rad/s`, tilted ellipse `+/- 0.05 m` vertical sine bob), calm analytical head scan left-right; `coatL`/`coatR` sway softly.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration, cancels in `0.08 s`):** Model lifts the left hand gracefully to the bridge of the silver analyst glasses (`t = 0.30 -> 0.65 s`), pushes them up with a crisp specular gleam pulse (`0.80 -> 0.89`), while the orbiting tensor nodes accelerate briefly (`2.4 rad/s`) in synchronized alignment.

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- Driven by smoothed horizontal speed (`TELEPORT_PX = 500` filter; hysteresis `start > 70 px/s`, `stop < 25 px/s`):
  - **Walk (`70 - 259 px/s`):** Composed academic stride (`6.5 + speed * 0.015 rad/s`), torso lean `+0.07 rad`, arm/leg swing `0.42 / 0.50 rad`, CoM bob `0.04 m`, calm shoulder counter-twist `+/- 0.10 rad`.
  - **Run (`260 - 419 px/s`):** Sweeping brisk pace (`8.5 + speed * 0.016 rad/s`), torso lean `+0.17 rad`, arm/leg swing `0.85 / 0.90 rad`, articulated knee lift (`max(0, -cos(ph)) * 0.72`), CoM bob `0.085 m`, long trench tails streaming rearward.
  - **Haste Sprint (`>= 420 px/s`, e.g., `W` Overfit `+15%` MS + haste buffs):** Urgent glide stride (`12.5 + min(speed, 700) * 0.012 rad/s`), lean `+0.28 rad`, `0.04` forward Z-stretch, subtle boot dust puffs at `feet` (`high`/`med` only).
- **Secondary Spring Physics:** `coatL` and `coatR` integrate a 2nd-order damped spring (`omega = 14 rad/s`, `zeta = 0.72`, clamped `+/- 0.65 rad`); the orbital plane of `orbitFocus` tilts dynamically opposite horizontal acceleration (`+/- 0.22 rad`).

### 5.3 `BASIC_ATTACK` (`RANGED_WAND_CAST` 3-Beat Curve)
Duration `0.32 s` (scaled inversely with Attack Speed); lower body continues walking/running uninterrupted:
1. **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`, `0 - 35 ms` tensor spin):** Right wrist coils back (`yaw -0.30 rad`), chart wand dips to spool a miniature teal icosahedron at `weapon_tip`.
2. **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`, tensor node launches at `p = 0.36`):** Crisp conductor wrist-flick forward along `+Z` while `hand_l` rises in balanced counterpoint; `atkRecoil = -0.14`; orbiting tensor nodes pulse slightly outward.
3. **Beat C — Follow-Through Settle (`p: 0.52 -> 1.00`, `easeInOutSine`):** Graceful damped settle back into poised scholar stance.

### 5.4 Per-Slot `Q / W / E / R` Cast Archetypes & 5-Beat VFX Sync

| Slot | Skill Name | Cast Archetype | Beat 1-2 Windup & Telegraph Pose | Beat 3 `holdDip` & Climax Sync ([`../../prompts/model.md`](../../prompts/model.md)) | Beat 4-5 Recovery + Rim & Recoil Hook |
| :---: | --- | --- | --- | --- | --- |
| `Q` | **Gradient Descent** (`circle`, `350 ms` delay, `0-3` orbs) | `cast_channel` | Both hands draw toward `chest` (`0 - 110 ms`) dispatching `0-3` spent orbs skyward while chart wand points downward over the `200 - 248 px` wireframe loss funnel (`0 - 280 ms`). | `70 ms` orb plunge into local minimum (`280 - 350 ms`): inward compression (`scale 0.94`), then crisp downward-outward dual-arm snap at exact `t = 350 ms` (`1.80x` wand/orb HDR) collapsing the funnel. | Smooth open-hand follow-through (`350 - 520 ms`), `0.18 s` settle. `pulseRim(0x00d4aa, 1.5, 0.35)`, `triggerCastRecoil('q', 0.50)`. |
| `W` | **Overfit** (`self`, `1-3` orbs) | `cast_channel` | `hand_l` pulls `1-3` orbiting tensor nodes sharply into `chest` (`0 - 35 ms`) as triangular polygon wireframe flashes around Model (`35 - 50 ms`). | `50 ms` mesh-snapping click (`holdDip`): inward hug (`scale 0.94`), then crisp dual-arm outward flare (`armL/armR -2.15 rad`, `1.80x` `#6CFFDA` HDR) locking `1-3` nested faceted regression hulls around `chest`. | Poised `+15%` MS glide recovery (`0.16 s`). `pulseRim(0x6cffda, 1.5, 0.34)`, `triggerCastRecoil('w', 0.35)`. |
| `E` | **Random Forest** (`place`, barrier, `0-3` orbs) | `cast_slam` | Deep knee dip (`hipsY -0.10`, `0 - 45 ms`), chart wand hoists high (`armR -2.5 rad`) dispatching `0-3` orbs along the perpendicular `360 - 490 px` fracture line (`45 - 105 ms`). | `60 ms` root-node crack (`holdDip`): decisive downward wand-staff plant (`armR -> +0.80 rad`, `torso pitch +0.34 rad`, `1.80x` emerald-teal HDR) erupting `5-8` branching binary decision-tree trunks. | Grounded hold (`0.12 s`) then tall upright rise (`0.18 s`). `pulseRim(0x2ecc71, 1.6, 0.38)`, `triggerCastRecoil('e', 0.45)`. |
| `R` | **Big Data** (`circle`, `850 ms` delay, `1-3` orbs) | `cast_channel` | Model levitates `+0.08 m` drawing both `hand_r` and `hand_l` into an overhead sphere-crushing brace (`0 - 240 ms`, `18 Hz` charge tremor) while `1-3` orbs spiral into the `340 - 411 px` accretion disc (`0 - 745 ms`); analyst glasses glint intensely. | `105 ms` deep gravitational hush (`745 - 850 ms`): tight inward implosion dip (`scale 0.92`), then explosive dual-arm fling wide at exact `t = 850 ms` (`armL/armR -2.35 rad`, `2.60x` cyan-white HDR peak) triggering the Einstein-ring singularity crunch and `210 px` inward pull. | Sustained open-arm singularity conduit (`850 - 1250 ms`), serene `0.20 s` descent to ground-pinned stance. `pulseRim(0x00ffcc, 2.1, 0.85)`, `triggerCastRecoil('r', 0.90)`. |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `DEATH`)
- **`HIT_FLINCH` (`0.10 s` Additive):** `torso.rotation.x -0.14 rad`, alternating `torso.rotation.z +/- 0.10 rad`, `headG.rotation.x +0.12 rad`, subtly jostling `orbitFocus`; never cancels `Q`/`R` channel.
- **`CC_OVERRIDE` (`0.10 s` cross-fade):**
  - `cc:stun` / `cc:suppress`: Hunched `+0.28 rad`, chart wand drooping `+0.35 rad`, dizzy glasses wobble (`sin(t * 20) * 0.22`), knees buckled `hipsY -0.07`.
  - `cc:airborne`: Tracks knockup parabola, tucked limbs (`legs -0.75 rad`, `arms -1.35 rad`), `2.4 rad/s` tumble, `0.12 s` landing squash (`sy: 0.84, sx/sz: 1.12`).
  - `cc:root`: Oxfords locked strictly at `y = 0.00`, torso leaning `+0.26 rad` forward straining with `4.5 Hz` shoulder tug.
  - `cc:charm`: Weightless drift (`hipsY +0.06`), soft raised arms (`-0.85 rad`), dreamy head tilt `+0.20 rad`.
  - `cc:fear`: Frantic arms-up flail (`-2.4 +/- sin(t * 28) * 0.35 rad`), backward glance, double-cadence legs.
- **`RECALL` (`RECALL_MS`):** `0.00 -> 0.25 s` perches effortlessly on a floating holographic teal wireframe ergonomic stool; middle loop conducts a live floating 3D regression scatter-plot between the chart wand and left palm while calmly adjusting glasses; final `0.60 s` rises `+0.18 m` with `uRimIntensity` `0.0 -> 1.85` and `0.08 s` upload vanish.
- **`DEATH` (`0.65 s`):** `0.00 -> 0.18 s` knees buckle (`hipsY -0.18`), chest snaps backward `-0.25 rad`; `0.18 -> 0.50 s` slumps cleanly to floor (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`); `0.50 -> 0.65 s` chart wand tilts flat beside hand, any orbiting tensor icosahedra drop gently and flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0` convergence failure power-off) alongside the wand histogram bars before extinguishing; `uRimIntensity = 0.0`.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 3D Champion Select Showcase Hooks (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`SWAP_ANIM_S = 0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`heroScale = 1.25`, `scale 0.72` `easeOutBack`, all 3 tensor orbs visible in showcase preview), descends cleanly onto the hexagonal plinth at `t = 0.18 s` with composed `0.14 s` knee-compression settle (`sy: 0.88 -> 1.0`), plinth ring pulse, and `pulseRim(0x00d4aa, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval when `!dragging && lockT <= 0`):** Calls `champView.triggerFidget()` for the signature silver-glasses push-up gleam and synchronized tensor-orb acceleration.
- **Q / W / E / R Skill Preview (`triggerPose(slotName)`):** Plays `cast_channel` (`Q`/`W`/`R`) or `cast_slam` (`E`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0x00d4aa, 1.65, 0.48)`.
- **Lock-In Signature Salute (`LOCK_ANIM_S = 0.80 s`):** `0.75 s` sweeping conductor rise lifting all 3 orbiting geodesic tensor orbs into a glowing golden crown triangle overhead while raising the chart wand, synced to `pulseRim(0xf0d58a, 2.35, 0.85)` and golden outer calibration ring surge.

### 6.2 Quality Tier LOD & Reduced Motion Contract
| Quality Tier | Geometry & Tris | Materials & Rim | Secondary Motion | Shadows |
| --- | --- | --- | --- | --- |
| **`high`** | Sculpted LOD0 (`882 tris`) | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full 2nd-order spring (`coatL`/`coatR`, dynamic `orbitFocus` plane tilt) + fidgets + sprint dust | `castShadow = true` (`2048`) |
| **`med`** | Sculpted LOD0 (`882 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | Simplified 1st-order damp + fidgets | `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`464 tris`, simplified cuff straps & octahedron orbs) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Disabled (`coatL`/`coatR` rigid, orbs fixed rotation) | `castShadow = false` |

- **Reduced Motion (`setReducedMotion(true)`):** Clamps idle breathing, orb bobbing, and glasses-adjust fidget amplitude to `0.35x`, disables coat-tail spring overshoot, hit-flinch head kick, and sprint dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
1. **Unlit Black-Fill Silhouette Test (18-Unit Zoom, 55-deg Pitch):** Pure black override confirms Model reads instantaneously via tall `[1.08, 0.94]` flared split trench coat + rectangular spectacles + angled histogram chart wand + 3 orbiting geodesic tensor icosahedra, zero `Skeleton_Mage` skull silhouette and distinct from `pixel`, `lint`, `wire`, and `arch`.
2. **6-Socket Alignment Verification:** Trigger `AA`, `Q`, `W`, `E`, `R` across `0..3` orbs in VFX Practice Ground and verify `weapon_tip` (`+0.64`) fires tensor nodes and `E` seeds, `chest` syncs `kit:orbs:0..3` orbital display & `W` Overfit hulls, and `feet` pins cleanly at `y = 0.00`.
3. **Zero Idle Bloom Gate:** Confirm teal histogram bars and orbiting tensor cores stay at `0.80` linear (`< 0.90`, zero idle bloom halo under `threshold: 1.06`), blooming strictly on `Q`/`W`/`E`/`R` HDR peaks (`1.80 - 2.60`).
4. **Zero-Allocation & Smooth Blend Check:** `evaluatePose(state, dt, t)` executes `0` heap allocations per frame, supports deterministic `evaluatePose(state, 0, fixedT)` scrubbing, and keeps transitions `<= 0.45 rad/frame` at `60 FPS`.
5. **Programmer-Office Theme Lock:** Confirm zero undead skeletons, arcane staffs, or fantasy wizard robes remain; every form reads unmistakably as a data scientist / ML sorcerer modeling bug trajectories.
