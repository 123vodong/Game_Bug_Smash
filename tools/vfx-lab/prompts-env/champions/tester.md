# Tester (`tester`) — 3D Champion Model, PBR Material & Animation Brief

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Art Direction:** [`../00_MASTER_3D_ART_DIRECTION.md`](../00_MASTER_3D_ART_DIRECTION.md)  
**Silhouette Matrix:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/tester.md`](../../prompts/tester.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `tester` / **Tester** — *the QA Sniper* |
| **Role / Lane** | `Marksman` / `bot` |
| **Attack Type / Range** | `ranged` / `500 px` (`5.00` world units at `S = 0.01`) |
| **Primary Color & Look Palette** | `colorHex: #ff9800`; `look`: `outfit: shirt`, `hat: visor`, `prop: magnifier`, `palette: [0xff9800, 0xffffff]` |
| **Locked Archetype & Base Frame** | `A5_MARKSMAN` (`H: 1.98 / ShW: 0.92 / WaistW: 0.58 / HipY: 0.86 / ShY: 1.56 / NeckY: 1.74`) |
| **Final Scale Multiplier `[H, W]`** | `[1.00, 0.96]` (applied on top of `CHAMP_SCALE = 0.72`; feet grounded at `y = 0.00`, front facing `+Z`) |
| **Legacy Silhouette Retired** | Generic un-beveled `ProcRig` `P:block` cube marksman (`rig: 'P:block', null, null`) |

### Isometric Silhouette Read (18-Unit Camera Zoom, 55-deg Pitch, FOV 32 deg)
Tester reads instantaneously from overhead as a **crisp three-quarter sniper stance** defined by a **wide translucent cyan QA inspection visor** wrapping the brow, an unmistakable **long forward-pointing brass-and-orange vernier caliper sniper rail** extending `+0.88` units along `+Z` with a circular magnifier optics lens, and a **folded quad-rotor QA Scout Drone pod** perched on the left shoulder cradle.

### Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)

| Socket Name | Rig Node Path | Authoring Local Offset (`units`) | Primary VFX Consumers ([`../../prompts/tester.md`](../../prompts/tester.md)) |
| --- | --- | --- | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh -> tip` | `(0.00, +0.88, 0.00)` at extended caliper rail muzzle (`+PI/2` X on `handslot.r` projects `+0.88` along `+Z`; fallback `(0, 0, 0.48)`) | `AA` brass assertion needle launch, `Q` Unit Test telescoping vernier-caliper muzzle rings, `R` Regression Barrage global laser sightline |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.50, 0.08)` | Beat 1 bolt-cock recoil, `Q`/`R` barrel stock brace |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.48, 0.16)` | Foregrip stabilizing brace on caliper rail, `W` Scout Drone launch pad, `E` boundary grapple-net throw |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.38, 0.08)` (`shY - 0.18`) | Reactive Fresnel rim pulse (`pulseRim`), `W` Scout Drone dispatch origin, `E` recoil vault thrust center |
| `head` | `torso -> headG -> head` | `(0.00, 1.88, 0.02)` (`neckY + 0.14`, cyan visor center `z = +0.17`) | QA visor target-lock glint (`Q`/`R`), telemetry uplink blink (`W`) |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | Ground-pinned marksman stance, `E` Edge Case heel-kick vault dust and wall-phase trail |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly in plain ES-module Three.js r160 (`src/three/units/proc.js` + `src/three/units/gear.js`) with zero raw un-beveled cubes. Sub-parts per articulated limb merge via `mergeGeometries([matteGeo, metalGeo, accentGeo], true)` into a single cached multi-group `BufferGeometry` per `champId`, with smooth `computeVertexNormals()` and baked vertical vertex-AO darkening (`0.72` at harness undersides/hem to `1.00` at visor brow, shoulder drone cradle, and rifle rail spine).

| Rig Node / Limb Group | Plain-JS Three.js r160 Primitives (Zero Raw Boxes) | Material Groups | LOD0 Tris (`high`/`med`) | LOD1 Tris (`low`) |
| --- | --- | --- | :---: | :---: |
| `torso` | 10-seg `LatheGeometry` crisp collared dress-shirt torso + beveled `ExtrudeGeometry` orange QA tactical chest harness with angled cross-straps + waist bug-ticket pouch | `matte`, `metal`, `accent` | `168` | `92` |
| `shoulderDrone` (Secondary Node) | Left-shoulder gimbal cradle (`ExtrudeGeometry`) holding a docked folded **Quad-Rotor QA Scout Drone** (central camera housing + 4 folded beveled rotor arms + glowing amber lens eye) | `matte`, `metal`, `accent` | `118` | `54` |
| `head` (`headG`) | 10-seg sculpted `LatheGeometry` head + sharp swept hair cap + iconic wide curved **translucent cyan QA inspection visor** (`CylinderGeometry` partial arc) framed by brushed gunmetal temple arms | `matte`, `metal`, `accent` | `150` | `82` |
| `armL` + `armR` (`forearmL`/`R`) | Tapered 8-seg `CylinderGeometry` rolled-sleeve white shirt forearms + fingerless tactical grip gloves | `matte`, `metal` | `108` | `62` |
| `legL` + `legR` (Articulated Knee) | Tapered charcoal field chinos + sculpted beveled athletic tactical sneakers with orange heel stabilizers (`ExtrudeGeometry`) | `matte`, `accent` | `110` | `64` |
| `propMesh` (`hand_r` Sniper Rail) | Long `0.88`-unit **Magnifier-Rail Sniper Rifle**: extruded gunmetal split rail barrel + 3 machined brass vernier-caliper gauge rings (`TorusGeometry`/`CylinderGeometry`) + top-mounted circular brass-ring magnifier optics lens + beveled orange ergonomic stock & foregrip | `matte`, `metal`, `accent` | `214` | `108` |
| **Total per Champion** | **7 articulated rig nodes sharing 3 pooled PBR material roles** | **3 slots (`<= 3` draw calls)** | **`868 tris`** (`<= 900` cap) | **`462 tris`** (`<= 480` cap) |

- **Draw Call Budget:** `<= 3` draw calls on `high`/`med` (`bs-champ-rim-v1`); `1` draw call on `low` (`lite: true`).
- **Baked Vertex AO Range:** `0.72` beneath tactical harness, inner knees, and underside of sniper rail up to `1.00` on shirt collar, visor top rim, and magnifier scope ring.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Strict selective bloom discipline (`UnrealBloomPass` `threshold: 1.06`): idle emissive stays `< 0.90` (zero idle bloom halo), surging `> 1.15` strictly during sniper charges, shots, and global ultimate windups.

| Material Slot | Role & Surface Coverage | Base Hex | `roughness` | `metalness` | `envMapIntensity` | Emissive / HDR Rule |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Crisp white collared office shirt (`#FFFFFF`), high-contrast orange tactical harness & rifle stock (`#FF9800`), charcoal field chinos & gloves (`#232830`) | `#FFFFFF`, `#FF9800`, `#232830` (vertex colors) | `0.80` | `0.00` | `0.35` | `0x000000` idle; vertical vertex-AO (`0.72 - 1.00`) baked during geometry build |
| **Mat 1 (`metal`)** | Machined gunmetal sniper rail barrel & visor frame (`#8A96A3`), brass vernier-caliper rings, bolt handle & magnifier bezel (`#D4A23E`) | `#8A96A3`, `#D4A23E` | `0.30` | `0.86` | `0.85` | `0x000000` idle; specular glint separates gunmetal rail from brass caliper graduations |
| **Mat 2 (`accent`)** | Translucent cyan QA inspection visor (`#66CCFF`), orange magnifier reticle lens (`#FF9800`), drone camera eye, caliper rail charge strip | `#66CCFF` (visor), `#FF9800` (reticle) | `0.10` | `0.12` | `1.00` | **Idle:** `0.70` linear (`< 0.90`, zero idle bloom). **Active Cast:** climbs `0.70 -> 1.85` during `Q` `1.4 s` hold; spikes `2.40` on `Q` discharge & `R` crimson-amber global rail climax (`> 1.15`) |

### Reactive Fresnel Rim Contract (`patchChampRim`, Cache Key `bs-champ-rim-v1`)
- **Idle State:** `uRimIntensity = 0.0`, Fresnel exponent `2.6`.
- **Hover / Selection Highlight:** `_hoverCol = 0xff9800`, `uRimIntensity = 0.45`.
- **Hit Flinch Flash:** `flashT = 0.14 s` additive amber-white flash, restoring cleanly afterward.
- **Skill Cast Pulses (Synced to VFX Brief):**
  - `AA`: `pulseRim(0xff9800, 0.85, 0.14)`
  - `Q` (`Unit Test` hold -> fire): `pulseRim(0xffad33, 0.90 + 0.70 * chargeFrac, 0.25)` -> `1.60` on release
  - `W` (`Scout Drone`): `pulseRim(0xff9800, 1.35, 0.28)`
  - `E` (`Edge Case`): `pulseRim(0xff9800, 1.40, 0.32)`
  - `R` (`Regression Barrage`): `pulseRim(0xff575e, 2.10, 0.65)`

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` + `hand_l` — Vernier-Caliper Magnifier Sniper Rail):**
   - `0.88`-unit twin-rail gunmetal sniper rifle featuring **three concentric machined brass vernier-caliper gauge rings** around the barrel, a bold top-mounted circular **magnifying-glass optics scope** (`#D4A23E` brass frame + `#FF9800` reticle glass), and an orange ergonomic stock. `sockets.weapon_tip` anchors at `(0.00, +0.88, 0.00)` so `Q` charge rings and `R` global sightlines originate squarely from the muzzle.
2. **Off-Hand Support (`hand_l` — Stabilizing Foregrip / Drone & Net Hand):**
   - Braces the caliper rail foregrip during `IDLE`, `AA`, `Q`, and `R`; detaches cleanly to flip-launch the `W` Scout Drone and toss the `E` rectangular boundary-test grapple net.
3. **Shoulder / Headgear Silhouette Anchor (Cyan QA Visor + Shoulder Scout Drone Pod):**
   - **QA Visor:** Wide wrap-around translucent cyan inspection visor (`#66CCFF`) protruding forward across the brow, immediately distinguishing Tester from `appdev` (beanie), `cache` (backward snapback), `clip` (headband + cinema camera), and `viral` (cat-ear headset).
   - **Shoulder Drone Pod (`shoulderDrone`):** Docked mini quad-rotor camera pod hovering `+/- 0.03 m` above the left shoulder cradle.
4. **Live Kit / Buff Visual Indicators:**
   - **Active `Q` Hold (`250 - 1400 ms`):** The 3 brass caliper rings along the rifle barrel visibly telescope forward `+0.16` units and scale tighter inward as `chargeFrac` rises from `0.0 -> 1.0`, while the rail emissive ramps `0.70 -> 1.85`.
   - **Active `W` Scout Drone (`7000 ms`):** While the unit-backed Scout Drone pet is deployed on the map, the shoulder pod switches to an empty illuminated amber cradle ring (`docked = false`), smoothly re-docking once the `7000 ms` patrol expires.
   - **Active `R` Global Sightline (`450 ms` windup):** Visor and optics lens shift from cyan/orange to locked crimson `#FF575E` (`2.40` HDR) at muzzle discharge.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Driven by deterministic pure-evaluation `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/idle recovery).

### 5.1 Ground-Pinned `IDLE` & Signature Office-Prop Fidget
- **Idle Posture (`A5_MARKSMAN`):** Period `2.3 s`, squash `sy: +/- 0.016`, `phase0 = (hash('tester') % 628) * 0.01`. Feet strictly pinned at `y = 0.00` in a three-quarter sideways marksman stance (`torso yaw -0.22 rad`), caliper sniper rail resting across chest-shoulder line with subtle scope sight-check. Shoulder Scout Drone pod hovers `+/- 0.03 m`; cyan visor specular catches key light cleanly.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.7 s` duration, cancels in `0.08 s`):** Tester rotates the brass magnifier focus ring with the left hand (`t = 0.25 -> 0.70 s`) while the docked shoulder Scout Drone lifts `0.18 m` off the shoulder cradle, traces a tight figure-8 inspection loop, and docks back down with a soft amber lens blink (`0.70 -> 0.88`).

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- Driven by smoothed horizontal speed (`TELEPORT_PX = 500` filter; hysteresis `start > 70 px/s`, `stop < 25 px/s`):
  - **Walk (`70 - 259 px/s`):** Crisp tactical patrol (`6.5 + speed * 0.015 rad/s`), torso lean `+0.08 rad`, caliper rail carried diagonally across chest, arm/leg swing `0.40 / 0.50 rad`, CoM bob `0.04 m`.
  - **Run (`260 - 419 px/s`):** Agile kiting stride (`8.5 + speed * 0.016 rad/s`), torso lean `+0.18 rad`, rifle lowered into hip-ready carry, articulated knee lift (`max(0, -cos(ph)) * 0.72`), CoM bob `0.085 m`.
  - **Haste Sprint (`>= 420 px/s`):** Rapid flank reposition (`12.5 + min(speed, 700) * 0.012 rad/s`), lean `+0.28 rad`, `0.04` forward Z-stretch, subtle boot dust puffs at `feet` every half-stride (`high`/`med` only).
- **Secondary Spring Physics:** Shoulder drone pod (`when docked`) and waist ticket pouch integrate a 2nd-order damped spring (`omega = 14 rad/s`, `zeta = 0.72`, clamped `+/- 0.45 rad`) lagging smoothly behind turns and kiting stops.

### 5.3 `BASIC_ATTACK` (`RANGED_RIFLE_SNAP` 3-Beat Curve)
Duration `0.29 s` (scaled inversely with Attack Speed); lower body continues kiting uninterrupted during shots:
1. **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`, `0 - 30 ms` bolt cock):** Two-hand braced aim locks barrel squarely along `+Z`; right fingers flick bolt handle as `weapon_tip` ticks white-gold.
2. **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`, needle spawns at `p = 0.36`):** Crisp axial kickback (`atkRecoil = -0.14`, `+0.18 rad` muzzle climb) launching the brass unit-assertion needle.
3. **Beat C — Follow-Through Settle (`p: 0.52 -> 1.00`, `easeInOutSine`):** Snappy re-sight settle returning magnifier eye-line to target.

### 5.4 Per-Slot `Q / W / E / R` Cast Archetypes & 5-Beat VFX Sync

| Slot | Skill Name | Cast Archetype | Beat 1-2 Windup & Telegraph Pose | Beat 3 `holdDip` & Climax Sync ([`../../prompts/tester.md`](../../prompts/tester.md)) | Beat 4-5 Recovery + Rim & Recoil Hook |
| :---: | --- | --- | --- | --- | --- |
| `Q` | **Unit Test** (`projectile`, hold `250 - 1400 ms`) | `cast_channel` -> `cast_thrust` | Drops into wide braced sniper stance (`-50%` MS crouch), caliper rings telescope forward and tighten monotonically with `18 Hz` charge vibration across `250 - 1400 ms`. | `75 ms` caliper lock click on release (`40 ms` quick tap): barrel freezes dead-still, then snaps violent recoil (`armR -1.65 rad`, `prop pz +0.28`, `2.40x` reticle/rail HDR) discharging the piercing railgun lance. | Braced muzzle recovery (`0.16 s`) returning brass rings to rest. `pulseRim(0xffad33, 1.6, 0.34)`, `triggerCastRecoil('q', 0.85)`. |
| `W` | **Scout Drone** (`summon`, `7000 ms`) | `cast_slam` | Quick knee dip (`hipsY -0.07`, `0 - 40 ms`); `hand_l` plucks quad-rotor drone from left shoulder cradle and elevates it overhead (`armL -2.1 rad`). | `50 ms` rotor spin-up (`holdDip`): left hand plants downward/forward (`armL -> +0.55 rad`) releasing the hovering quad-rotor + 12 micro-lens drones (`1.65x` visor uplink glint). | Left hand returns cleanly to rifle foregrip (`0.14 s`). `pulseRim(0xff9800, 1.35, 0.28)`, `triggerCastRecoil('w', 0.35)`. |
| `E` | **Edge Case** (`dash`, `400 px` vault) | `cast_dash` | Compressed heel-kick launch crouch (`hipsY -0.12`, `torso +0.32 rad`, `0 - 45 ms`), `hand_l` primes 4 corner-bracket grapple stakes. | `45 ms` heel-kick recoil (`holdDip`): explosive backward/away aerodynamic vault (`torso pitch +0.52 rad`, `sz 1.12`) while `hand_l` whips the unfolding boundary-test catenary net forward. | Athletic heel-skid brake (`torso pitch -0.10 rad` + vault dust) re-raising rifle. `pulseRim(0xff9800, 1.4, 0.32)`, `triggerCastRecoil('e', 0.65)`. |
| `R` | **Regression Barrage** (`projectile`, global, `450 ms` windup) | `cast_channel` -> `cast_thrust` | Drops into deep kneeling/braced railgun lock (`hipsY -0.16`, `0 - 350 ms`), twin barrel stabilizers flare, cyan visor flashes crimson target acquisition along `5600 px` global sightline. | `100 ms` laser sight snap-narrow (`350 - 450 ms`): dead-still silhouette lock, then massive axial kickback (`t = 450 ms`, `prop pz -0.22`, `2.40x` crimson-white HDR) launching the orbital rail-slug through 5 shock cones. | Heavy shoulder-brace absorption (`450 - 700 ms`), upright rise (`0.18 s`). `pulseRim(0xff575e, 2.1, 0.65)`, `triggerCastRecoil('r', 0.95)`. |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `DEATH`)
- **`HIT_FLINCH` (`0.10 s` Additive):** `torso.rotation.x -0.14 rad`, alternating `torso.rotation.z +/- 0.10 rad`, `headG.rotation.x +0.12 rad`; never cancels `Q` hold-charge or `R` global windup.
- **`CC_OVERRIDE` (`0.10 s` cross-fade):**
  - `cc:stun` / `cc:suppress`: Hunched `+0.28 rad`, caliper rifle barrel dipping low `+0.35 rad`, dizzy visor wobble (`sin(t * 20) * 0.22`), knees buckled `hipsY -0.07`.
  - `cc:airborne`: Tracks knockup parabola, tucked limbs (`legs -0.75 rad`, `arms -1.35 rad`), `2.4 rad/s` tumble, `0.12 s` landing squash (`sy: 0.84, sx/sz: 1.12`).
  - `cc:root`: Feet locked strictly at `y = 0.00`, torso straining `+0.26 rad` forward with `4.5 Hz` shoulder tug.
  - `cc:charm`: Weightless drift (`hipsY +0.06`), rifle lowered loosely (`-0.85 rad`), dreamy head tilt `+0.20 rad`.
  - `cc:fear`: Frantic arms-up flail (`-2.4 +/- sin(t * 28) * 0.35 rad`), backward glance, double-cadence legs.
- **`RECALL` (`RECALL_MS`):** `0.00 -> 0.25 s` drops cleanly into a grounded one-knee field-inspection kneel resting rifle across thigh; middle loop polishes the brass magnifier lens while the docked shoulder drone projects tiny pass/fail checklist ticks in front of the visor; final `0.60 s` rises `+0.18 m` with `uRimIntensity` `0.0 -> 1.85` and `0.08 s` upload vanish.
- **`DEATH` (`0.65 s`):** `0.00 -> 0.18 s` knees buckle (`hipsY -0.18`), chest snaps backward `-0.25 rad`; `0.18 -> 0.50 s` slumps cleanly to ground (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`); `0.50 -> 0.65 s` sniper rail tilts flat beside hand, cyan visor, scope reticle, and shoulder drone LED flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0` power-off) and extinguish; `uRimIntensity = 0.0`.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 3D Champion Select Showcase Hooks (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`SWAP_ANIM_S = 0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`heroScale = 1.25`, `scale 0.72` `easeOutBack`), lands on hexagonal plinth at `t = 0.18 s` into a crisp three-quarter sniper knee-compression settle (`sy: 0.88 -> 1.0`), plinth ring pulse, and `pulseRim(0xff9800, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval when `!dragging && lockT <= 0`):** Calls `champView.triggerFidget()` playing the magnifier focus-ring calibration and tight figure-8 shoulder drone hover loop.
- **Q / W / E / R Skill Preview (`triggerPose(slotName)`):** Plays `cast_channel -> cast_thrust` (`Q`/`R` with live caliper ring telescoping), `cast_slam` (`W`), or `cast_dash` (`E`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0xff9800, 1.65, 0.48)`.
- **Lock-In Signature Salute (`LOCK_ANIM_S = 0.80 s`):** `0.75 s` crisp kneeling aim-lock sweep with caliper rings snapping tight and visor glinting gold, synced to `pulseRim(0xf0d58a, 2.35, 0.85)` and golden calibration ring surge.

### 6.2 Quality Tier LOD & Reduced Motion Contract
| Quality Tier | Geometry & Tris | Materials & Rim | Secondary Motion | Shadows |
| --- | --- | --- | --- | --- |
| **`high`** | Sculpted LOD0 (`868 tris`) | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full shoulder drone hover + pouch spring + telescoping Q rings + sprint dust | `castShadow = true` (`2048`) |
| **`med`** | Sculpted LOD0 (`868 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | Simplified 1st-order damp + fidgets | `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`462 tris`, extra caliper rings & drone arms simplified) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Disabled (rigidly parented) | `castShadow = false` |

- **Reduced Motion (`setReducedMotion(true)`):** Clamps idle breathing and drone hover fidget amplitude to `0.35x`, disables spring overshoot, hit-flinch head kick, and sprint dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
1. **Unlit Black-Fill Silhouette Test (18-Unit Zoom, 55-deg Pitch):** Pure black override confirms Tester reads unmistakably via wide QA inspection visor + `+0.88`-unit vernier-caliper sniper rail with circular magnifier lens + shoulder Scout Drone pod, zero `P:block` cube clone contour and distinct from `appdev`, `cache`, `clip`, and `viral`.
2. **6-Socket Alignment Verification:** Trigger `AA`, `Q` (quick & full `1.4 s` hold), `W`, `E`, `R` in VFX Practice Ground and verify `weapon_tip` (`+0.88`) anchors assertion needles, caliper charge rings, and `5600 px` global sightline; `head` aligns visor lock; `chest`/`hand_l` launches `W` drone; `feet` pins cleanly at `y = 0.00`.
3. **Zero Idle Bloom Gate:** Confirm cyan visor and orange scope reticle stay at `0.70` linear (`< 0.90`, zero idle bloom halo under `threshold: 1.06`), blooming strictly on `Q`/`R` HDR peaks (`1.85 - 2.40`).
4. **Zero-Allocation & Smooth Blend Check:** `evaluatePose(state, dt, t)` executes `0` heap allocations per frame, supports deterministic `evaluatePose(state, 0, fixedT)` screenshot scrubbing, and keeps transitions `<= 0.45 rad/frame` at `60 FPS`.
5. **Programmer-Office Theme Lock:** Confirm zero fantasy bows, crossbows, or generic sci-fi rifles remain; every shape reads as a QA engineer's precision testing caliper and inspection drone rig.
