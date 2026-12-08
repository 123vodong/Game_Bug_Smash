# Three.js AAA Character Model, PBR & Animation Brief — Lint (`lint`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Silhouette Contract:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Directory Index:** [`README.md`](../README.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/lint.md`](../../prompts/lint.md)  
**Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| **Champion ID / Name** | `lint` / **Lint** — *the Code Reviewer* |
| **Role / Lane** | Controller / `mid` |
| **Attack Type / Range** | Ranged / `470 px` (`4.70` scene units at `S = 0.01`) |
| **Primary Color Hex** | `#e17055` |
| **Office Look (`look`)** | `outfit: 'cardigan'`, `hat: 'monocle'`, `prop: 'redpen'`, `palette: [0xe17055, 0x2d3436]` |
| **Legacy Rig Replaced** | Generic `ProcRig P:tall` cylinder clone -> Authored Procedural `A4_COAT_MAGE` Rig |
| **Locked Archetype** | **`A4_COAT_MAGE`** (Arcane Tech-Caster / Controller) |
| **Base Archetype Proportions** | `H: 2.14` / `ShW: 0.88` / `WaistW: 0.56` / `HipY: 0.96` / `ShY: 1.68` / `NeckY: 1.88` |
| **Final `[H, W]` Scale Multiplier** | **`[1.12, 0.94]`** (applied on top of `CHAMP_SCALE = 0.72`, feet pinned at `y = 0.00`, facing `+Z`) |
| **Isometric Silhouette Read (18u Zoom)** | Tall slender buttoned terracotta wool cardigan with flared split coat tails, gleaming brass jewelers monocle with dangling chain, hip-slung leather **Review-Pin Satchel** bristling with pushpin heads, oversized crimson **Red-Ink Fountain Pen Spear** in `hand_r`, floating PR diff-sheet in `hand_l`, and 3 orbiting red/amber/green review pin badges (`orbitFocus`). |

### Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)

All sockets expose deterministic `getSocketWorldPos(name, outVec3)` and `getSocketBasis(name, outPos, outDir)` transforms aligned with [`../../prompts/lint.md`](../../prompts/lint.md):

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` | Primary Shipped VFX Consumers (`src/three/fx/skills/lint.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `handslot.r -> redPenSpear -> nib` | `(0.00, 0.82, 0.02)` | `AA` red-pen nib dart launch, `Q`/`W`/`E` persistent comment-pin placement arcs, `R` thread-chain lightning emitter |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.54, 0.05)` | Oversized crimson red-pen spear grip (`+PI/2` X-rotation projects nib `+0.82` along `+Z`), Beat 1 pen-click recoil |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.54, 0.05)` | Floating PR diff-sheet & pin-satchel draw hand, `R` Merge When Resolved checklist flourish |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.50, 0.08)` | `kit:pins:<1..5>` review badge orbit hub, buttoned cardigan center line, Fresnel rim focus |
| `head` | `torso -> headG -> head` | `(0.00, 2.08, 0.00)` | Brass jewelers monocle frame & lens glint on `W` Blocker Pin and `R` resolution |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | Ground anchor for persistent pin footprints and `R` `1.5x` detonation shockwaves |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly with plain-JS Three.js r160 procedural geometries (`LatheGeometry`, beveled `ExtrudeGeometry`, tapered `CylinderGeometry`, capsule limbs — zero un-beveled box clones). Each articulated node merges its `matte`, `metal`, and `accent` sub-parts into one multi-group `BufferGeometry` cached once per `champId`.

| Rig Node / Limb | Three.js r160 Procedural Primitives (Zero Raw Boxes) | Baked Vertical Vertex-AO | Target Tris (`high`/`med`) |
| --- | --- | :---: | :---: |
| `torso` | Tall slender `LatheGeometry` charcoal turtleneck core wrapped in a buttoned terracotta academic cardigan shell (`ExtrudeGeometry` shawl collar + 4 beveled brass-rim cardigan buttons) plus a crossbody leather strap anchoring the **Hip Pin Satchel** (`x = -0.30, y = 0.96, z = -0.14`, beveled messenger pouch with 3 angled colored pushpin heads protruding from top flap). | `0.72` waist -> `1.00` shawl collar | `205` |
| `coatL` + `coatR` (Secondary) | Flared left and right split cardigan lower hem skirts (`ExtrudeGeometry` beveled curved panels hinged at hip `y = 0.96`) creating the signature tall `A4_COAT_MAGE` triangular silhouette. | `0.72` hem tip -> `0.94` waist hinge | `90` |
| `head` | Tall aristocratic head (`LatheGeometry`, 12 segs), swept-back neat academic hair crest (`ExtrudeGeometry` sculpted ridges), prominent **Brass Jewelers Monocle** (`TorusGeometry` rim + beveled glass disc over right eye) with a delicate draped brass monocle chain (`TubeGeometry`) clipped to the cardigan collar. | `0.78` chin -> `1.00` crown | `145` |
| `armL` + `armR` | Slender knitted cardigan sleeves with ribbed cuff rings + elongated tapered forearms (`CylinderGeometry` 8 segs) with refined conductor wrist posture. | `0.75` underarm -> `0.98` shoulder | `120` |
| `legL` + `legR` | Tall slim charcoal dress trousers (`CylinderGeometry` 8 segs) with knee pivots and pointed beveled academic oxford shoes (`ExtrudeGeometry`). | `0.72` ankle -> `0.95` hip | `115` |
| `orbitFocus` (Secondary) | Three miniature floating review-pin badges (`Q` crimson pushpin cone, `W` dark-red octagon blocker tile, `E` mint suggestion bulb prism) orbiting smoothly above left shoulder (`r = 0.44`). | `0.80` base -> `1.00` apex | `75` |
| `hand_r` / `hand_l` Props | Oversized **Crimson Red-Ink Reviewer Fountain Pen Spear** (`LatheGeometry` lacquered tapered barrel + pocket clip + ornate brass ferrule + razor-sharp split gold/crimson nib at `+0.82`) + `hand_l` angled **Floating PR Diff-Sheet** (`ExtrudeGeometry` thin curved sheet with red/green diff lines). | `0.76` lower barrel -> `1.00` nib tip | `130` |
| **Total Budget** | **Merged per-limb multi-group buffers, 1 shared shader program (`bs-champ-rim-v1`)** | **Continuous `0.72 - 1.00` AO** | **`880 tris` (`<= 900` cap)** |

- **Draw Calls:** `<= 2-3` draw calls total per champion (merged multi-group limb buffers sharing 3 pooled PBR materials).
- **Per-Frame Allocations:** Strictly `0` (`new Vector3/Matrix4/Euler/Color` forbidden in `update()`).

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Every material instance in `ChampView.mats` is patched via `patchChampRim(mat, this._rimUniforms)` (`customProgramCacheKey = () => 'bs-champ-rim-v1'`, Fresnel exponent `2.6`).

| Material Slot | Role & Assigned Parts | Hex Colors | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective HDR Gate (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Terracotta knit wool cardigan (`#e17055`), charcoal turtleneck & tailored slacks (`#2d3436`), dark espresso leather pin satchel (`#3b221a`), off-white PR diff-sheet backing (`#ebe6df`), crimson lacquered pen body (`#b83a2d`) | `#e17055`, `#2d3436`, `#3b221a`, `#ebe6df` | `0.86` | `0.00` | `0.35` | `0x000000` idle; vertex-color vertical AO (`0.72 -> 1.00`) deepens cardigan shawl folds, split coat tails, and satchel flap. |
| **Mat 1 (`metal`)** | Brass monocle rim & collar chain, fountain-pen nib ferrule & pocket clip, satchel clasp buckle, cardigan button rims (`#e0b84c`), satin dark-bronze pen cap trim (`#8c4a38`) | `#e0b84c`, `#8c4a38` | `0.28` | `0.86` | `0.85` | `0x000000` idle; crisp brass gleam along monocle ring and fountain-pen nib separates Lint visually from `pixel`, `model`, `wire`, and `arch`. |
| **Mat 2 (`accent`)** | Glowing crimson red-pen ink nib tip (`#ff5252`), monocle glass inspection sheen, PR diff-sheet redline/greenline accents, and 3 orbiting pin badge halos (`#ff7755`, `#d63031`, `#55efc4`) | `#ff5252`, `#ff7755`, `#55efc4` | `0.12` | `0.10` | `1.00` | **Idle:** Linear emissive `0.75` (`< 0.90`, zero idle bloom halo). **Active Cast / Resolve:** Peaks to `1.50 - 2.40` (`> 1.15`) on pin throws, monocle flare, and `R` Merge When Resolved. |

### Reactive Fresnel Rim Tint Table (`bs-champ-rim-v1`)

| State / Event | `uRimColor` Hex | Peak `uRimIntensity` | Duration / Behavior |
| --- | :---: | :---: | --- |
| Idle | `0x000000` | `0.00` | Clean non-bloom matte knit / brass silhouette |
| Hover / Target Select | `0xe17055` | `0.55` | Warm terracotta review rim while hovered |
| `Q` Nit Pin | `0xff7755` | `1.50` | `0.34 s` crimson-orange throw pulse |
| `W` Blocker Pin | `0xd63031` | `1.80` | `0.42 s` stark red "Request Changes" stamp flash |
| `E` Suggestion Pin | `0x55efc4` | `1.50` | `0.34 s` warm mint lightbulb flick |
| `R` Merge When Resolved | `0xe17055` | `2.10` | `0.55 s` high-voltage diagnostic surge + `GOLD_HEX` (`0xf0d58a`, `2.35`, `0.85 s`) on Lock-In |

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r`) — Oversized Crimson Red-Ink Fountain Pen Spear:**
   - Sculpted `1.28`-unit tapered lacquer fountain pen wielded like an aristocratic fencing wand/spear, featuring a flared brass grip section, arched brass pocket clip along the upper shaft, and a prominent split fountain-pen nib glowing with crimson review ink (`weapon_tip` at `(0, 0.82, 0.02)`).
2. **Off-Hand Tool (`hand_l`) + Hip Rig — PR Diff-Sheet & Leather Pin Satchel:**
   - **PR Diff-Sheet (`hand_l`):** Semi-floating curved pull-request diff folio hovered beside `hand_l`, marked with miniature glowing `-` red and `+` mint code lines.
   - **Hip Pin Satchel (`torso` left-hip mount):** Structured espresso leather reviewer satchel with brass buckle and 3 protruding colored pushpin heads (`#ff7755` Nit, `#d63031` Blocker, `#55efc4` Suggestion) reinforcing Lint's 5-pin deployment kit visually on the character mesh.
3. **Headgear & Shoulder Focus (`head` + `orbitFocus`) — Brass Monocle & Orbiting Comment Pins:**
   - **Jewelers Monocle:** Oversized brass ring over right eye with a thin draped chain down to the cardigan lapel — flares bright crimson-white during `W` Blocker stamps and `R` Merge When Resolved.
   - **Orbiting Review Pins (`orbitFocus`):** Three miniature geometric pin charms orbiting above Lint's off-hand shoulder at `1.2 rad/s`.
4. **Live Kit State Visual Indicators (`TeamChamp.buffs`):**
   - **`kit:pins:<1..5>` (Active Pin Counter):** Orbit velocity of `orbitFocus` scales smoothly from `1.2 rad/s` (`0` pins) up to `3.0 rad/s` (`5` live pins), and the orbiting pin halos brighten progressively (`0.75 -> 0.88` idle sub-bloom; pulsing `1.35` on each newly placed pin) so players immediately feel when `R` Merge When Resolved is armed (`>= 1` pin) vs unavailable (`0` pins).

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated via deterministic zero-allocation `evaluatePose(state, dt, t)` with critically damped cross-fade blending (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/recovery).

### 5.1 Idle & Office-Prop Fidget (`IDLE`)
- **Base Posture (`A4_COAT_MAGE`):** Ground-pinned feet (`y = 0.00`), tall pedantic upright posture (`2.8 s` breathing period, `sy: +/- 0.014`), `hand_l` raised slightly palm-up holding the floating PR diff-sheet while `hand_r` holds the oversized red pen poised vertically, calm left-right line-scanning head turn.
- **Secondary Micro-Motion:** `orbitFocus` orbits at `1.2 rad/s` with `+/- 0.05 m` vertical sine bob; split cardigan coat tails (`coatL`/`coatR`) sway gently; red-pen nib holds crisp `0.75` non-bloom ink glow.
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.6 s` duration, `0.08 s` cancel):** Off-hand lifts neatly to adjust the brass monocle rim (`0.35 s`) with a subtle specular gleam pulse, then `hand_r` taps the crimson red-pen nib twice against the PR diff-sheet (`t = 0.50 s`, `t = 0.72 s`) with a disapproving slight head shake.

### 5.2 Locomotion (`LOCOMOTION`)
- **Walk (`70 - 259 px/s`):** Stride `6.5 + speed * 0.015 rad/s`, composed upright stride (`torso lean 0.06 rad`, arm/leg swing `0.40 / 0.50 rad`), CoM bob `0.04 m`.
- **Run (`260 - 419 px/s`):** Stride `8.5 + speed * 0.016 rad/s`, lean `0.16 rad`, crisp knee-lift (`kneePitch = max(0, -cos(ph)) * 0.72`), red pen angled sweeping backward-right (`leg swing 0.90 rad`), split cardigan tails streaming behind, CoM bob `0.085 m`.
- **Haste Sprint (`>= 420 px/s`, e.g. `E` Suggestion Pin `+25% MS`):** Stride `12.5 + min(speed, 700) * 0.012 rad/s`, sleek lean `0.26 rad`, `0.04` Z-stretch, subtle terracotta dust puffs at `feet` (`high`/`med`).
- **Secondary Spring (`omega = 14 rad/s`, `zeta = 0.72`, capped `+/- 0.65 rad`):** Split cardigan tails (`coatL`/`coatR`), hip pin-satchel flap, and brass monocle chain trail smoothly behind acceleration and yaw turns.

### 5.3 Basic Attack (`BASIC_ATTACK` — `RANGED_WAND_CAST`)
- **Timing Curve (`0.28 - 0.36 s` scaled inversely by Attack Speed, synced to `lint.md` `AA`):**
  - **Beat A Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`):** Crisp pen-click wrist retraction (`30 ms` glint on `weapon_tip` nib), upper torso turns onto target while legs keep striding smoothly.
  - **Beat B Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Sharp aristocratic fencing-flick forward (`armR` extends toward target) launching the crimson red-pen nib dart at `p = 0.36` while `hand_l` PR diff-sheet lifts in counter-balance and `orbitFocus` pulses forward.
  - **Beat C Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Controlled damped recovery back into poised reviewer stance.

### 5.4 Q / W / E / R Cast Archetypes Synced to 5-Beat VFX (`../../prompts/lint.md`)

| Slot & Skill | Cast Archetype | Beat 1-2 Wind-Up & Telegraph | Beat 3 Hold (`holdDip`) + Climax Pose | Beat 4-5 Payload & Recovery | Rim & Recoil Hooks |
| --- | :---: | --- | --- | --- | --- |
| **Q — Nit Pin** (`place`, `700 px`) | `cast_thrust` | `0-50 ms` `hand_l` plucks a crimson pin from hip satchel while `hand_r` coils red pen `-0.40 rad`. | `50 ms` crisp snap hold, then brisk `+Z` pen flick (`armR -1.60 rad`, `prop pz +0.26`) pitching the Nit pushpin along its parabolic arc. | Clean wrist recoil settle (`0.14 s`) as `orbitFocus` accelerates for the new pin. | `pulseRim(0xFF7755, 1.5, 0.34)`, `triggerCastRecoil('q', 0.55)` |
| **W — Blocker Pin** (`place`, `700 px`) | `cast_slam` | `0-55 ms` hoists red-pen spear vertically overhead (`armR -2.5 rad`), monocle glinting crimson-white. | `55 ms` authoritative blocker-stamp hold, slamming the pen butt downward (`armR +0.80 rad`, `torso pitch +0.34 rad`) dropping the octagonal stop-sign prism. | Brief stern stamp crouch (`0.12 s`) pushing back upright (`0.18 s`). | `pulseRim(0xD63031, 1.8, 0.42)`, `triggerCastRecoil('w', 0.65)` |
| **E — Suggestion Pin** (`place`, ally) | `cast_thrust` | `0-45 ms` gentle open-wrist coil drawing red pen upward toward shoulder while `hand_l` presents diff-sheet. | `45 ms` filament warm-up hold, then graceful upward-forward flick (`armR -1.75 rad`) lobbing the mint lightbulb suggestion cupola. | Light buoyant follow-through settle (`0.14 s`). | `pulseRim(0x55EFC4, 1.5, 0.34)`, `triggerCastRecoil('e', 0.50)` |
| **R — Merge When Resolved** (`resolve`, sequential chain) | `cast_channel` | `0-95 ms` lifts oversized red pen high overhead (`armR -2.6 rad`) and raises PR checklist in `hand_l`, monocle flaring bright as all live pins prime (`P1 -> ... -> Pn`). | `95 ms` thread-lock silence compression (`scale 0.94`), then dramatic sweeping "Approve & Merge" diagonal slash outward triggering the `55 ms`-staggered `24 fps` lightning cascade across all live pins at `1.5x` radius. | Held dramatic conductor finish (`0.22 s`) while pins resolve and `orbitFocus` drops calmly back to `0`-pin orbit (`0.18 s` settle). | `pulseRim(0xE17055, 2.1, 0.55)`, `triggerCastRecoil('r', 0.95)` |

### 5.5 Reactive States (`HIT_FLINCH`, `CC`, `RECALL`, `DEATH`)
- **Additive `HIT_FLINCH` (`0.10 s`):** Upper-torso kickback (`torso.rotation.x -0.14 rad`, `z +/- 0.10 rad`, `headG.rotation.x +0.12 rad`) via `sin(p * PI) * (1 - p)` without breaking pin casts or movement.
- **CC Overrides (`cc:*`):** Standard priority stack (`airborne` > `stun`/`suppress` > `fear` > `charm` > `root` with feet locked `y = 0.00`).
- **Recall (`RECALL_MS`):** `0.00-0.25 s` perches upright on an instant holographic reviewer chair (`A4` mage perch); loops scribbling furious redlines onto the floating PR diff-sheet while adjusting the monocle; final `0.60 s` rises `+0.18 m` with quadratic team-color `uRimIntensity 0 -> 1.85` and `0.08 s` vertical scale-compress vanish.
- **Death Collapse (`0.65 s`):** `0.00-0.18 s` knees buckle and red pen slips sideways; `0.18-0.50 s` slumps cleanly (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`); `0.50-0.65 s` monocle sheen, orbiting pin badges, and red-pen nib flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) and power off.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select Showcase Hooks (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`scale 0.72` `easeOutBack`), lands on plinth at `t = 0.18 s` with `0.14 s` composed landing settle (`sy: 0.88 -> 1.0`), terracotta ring pulse, and `pulseRim(0xe17055, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Automatically invokes `triggerFidget()` monocle-adjust and double red-pen tap.
- **Q / W / E / R Preview Poses (`triggerPose(slotName)`):** Plays `cast_thrust` (`Q`/`E`), `cast_slam` (`W`), or `cast_channel` (`R`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0xe17055, 1.65, 0.48)`.
- **Lock-In Signature Salute (`triggerLock()`, `0.75 s`):** Adjusts brass monocle with `hand_l`, carves a crisp diagonal crimson checkmark slash through the air with the red-pen spear, and pulses `GOLD_HEX` `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier Degradation & Reduced Motion (`src/three/core/Quality.js`)

| Tier | Geometry & Tris | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full sculpted LOD0 (`880 tris`, monocle chain, 3 satchel pushpins, 3 `orbitFocus` badges, split cardigan tails) | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full 2nd-order spring (`coatL`/`coatR`, satchel) + idle fidgets + sprint dust; `castShadow = true` (`2048`) |
| **`med`** | Full sculpted LOD0 (`880 tris`) | 3-role PBR + IBL + Fresnel rim | Simplified 1st-order damp + fidgets; `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`<= 470 tris`: monocle chain & cardigan buttons omitted, satchel pushpins merged, 3 `orbitFocus` pins simplified to 4-face octahedrons) | Single merged vertex-color `MeshStandardMaterial` (1 draw call), rim disabled | Secondary springs disabled (rigidly parented); `castShadow = false` |
| **`setReducedMotion(true)`** | Unchanged LOD | Unchanged PBR; rim intact | Idle breathing & fidget amplitude clamped to `0.35x`, `orbitFocus` bob reduced, spring overshoot off, hit-flinch head kick off, sprint dust off |

### 6.3 5-Point Visual & Technical Verification Checklist
1. **Unlit Black-Fill Isometric Silhouette Test (`18 u` zoom, `55 deg` pitch):** Tall flared terracotta cardigan, oversized fountain-pen spear, hip pin satchel, and 3 orbiting pin badges read unmistakably as Lint without color and separate cleanly from `pixel`, `model`, `wire`, and `arch`.
2. **6-Socket & 5-Beat Sync Audit:** Trigger `AA`, `Q`, `W`, `E`, `R` in VFX Practice Ground (`../../prompts/lint.md`) and verify `weapon_tip` aligns to pin throws and `R` sequential lightning chains while `feet` stays pinned `y in [-0.02, 0.03]`.
3. **Zero Idle Bloom Gate:** Under `UnrealBloomPass(threshold: 1.06)`, confirm idle nib glow and pin halos (`0.75`) emit zero bloom halo; HDR bloom fires strictly on casts and `R` chain resolution (`> 1.15`).
4. **Zero Per-Frame Allocations & Smooth Blend Gate:** Verify `0` allocations inside `evaluatePose()` and `maxDeltaAngle <= 0.45 rad/frame` across rapid `Q -> W -> E -> R` multi-pin rotations.
5. **Programmer-Office Theme Lock:** Confirm academic knit cardigan, brass monocle, leather pin satchel, PR diff-sheet, and oversized red-ink pen spear read purely as Code Reviewer satire with zero fantasy robes or generic cylinders.
