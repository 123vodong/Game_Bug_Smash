# Pixel (`pixel`) — 3D Champion Model, PBR Material & Animation Brief

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Art Direction:** [`../00_MASTER_3D_ART_DIRECTION.md`](../00_MASTER_3D_ART_DIRECTION.md)  
**Silhouette Matrix:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/pixel.md`](../../prompts/pixel.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `pixel` / **Pixel** — *the Frontend Wizard* |
| **Role / Lane** | `Mage` / `mid` |
| **Attack Type / Range** | `ranged` / `460 px` (`4.60` world units at `S = 0.01`) |
| **Primary Color & Look Palette** | `colorHex: #39c2ff`; `look`: `outfit: turtleneck`, `hat: beret`, `prop: stylus`, `palette: [0x39c2ff, 0xff4fa3]` |
| **Locked Archetype & Base Frame** | `A4_COAT_MAGE` (`H: 2.14 / ShW: 0.88 / WaistW: 0.56 / HipY: 0.96 / ShY: 1.68 / NeckY: 1.88`) |
| **Final Scale Multiplier `[H, W]`** | `[1.00, 0.95]` (applied on top of `CHAMP_SCALE = 0.72`; feet grounded at `y = 0.00`, front facing `+Z`) |
| **Legacy Silhouette Retired** | KayKit `Mage` medieval robe, wizard wand, and fantasy spellbook (`rig: 'Mage', '1H_Wand', 'Spellbook'`) |

### Isometric Silhouette Read (18-Unit Camera Zoom, 55-deg Pitch, FOV 32 deg)
Pixel reads instantly from overhead as an **asymmetric tilted magenta French beret** crowned with a 4-pixel geometric pin badge, above a **tall slender flared studio-cardigan triangle** (`coatL` / `coatR` split tails trimmed in cyan), anchored by a **beveled cyan-magenta drafting stylus wand** in the right hand, an **open glowing grid-sketch tablet** in the left hand, and a **floating orbiting 3D wireframe CSS bounding-box** (`orbitFocus`) hovering over the left shoulder. Zero medieval cloaks, pointed wizard hats, or boxy clones.

### Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)

| Socket Name | Rig Node Path | Authoring Local Offset (`units`) | Primary VFX Consumers ([`../../prompts/pixel.md`](../../prompts/pixel.md)) |
| --- | --- | --- | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh -> tip` | `(0.00, +0.68, 0.00)` on prop (`+PI/2` X on `handslot.r` projects `+0.68` along `+Z`; fallback `(0, 0, 0.55)`) | `AA` CSS bounding-box cursor shard launch, `Q` Laser Fence caliper sightline, `W` Flexbox Orbs beam origin, `R` Framework Rewrite JSX rail muzzle |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.54, 0.06)` | Beat 1 anticipation charge core, `triggerCastRecoil` stylus pull-back |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.52, 0.08)` | Open sketch tablet grip, `E` Ctrl+Z undo keycap dial pivot, `R` dual-hand framing brace |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.50, 0.08)` (`shY - 0.18`) | Reactive Fresnel rim pulse (`pulseRim`), `orbitFocus` orbital reference center, `E` inverted ghost ribbon tether |
| `head` | `torso -> headG -> head` | `(0.00, 2.02, 0.00)` (`neckY + 0.14`) | `E` CC cleanse shimmer, overhead beret tilt anchor |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | Ground-pinned idle anchor, `E` counter-clockwise scrub-timeline dial, `R` lane scorch origin |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly in plain ES-module Three.js r160 (`src/three/units/proc.js` + `src/three/units/gear.js`) with zero raw un-beveled cubes. All sub-parts per articulated limb are merged via `mergeGeometries([matteGeo, metalGeo, accentGeo], true)` into a single cached multi-group `BufferGeometry` per `champId`, with smooth `computeVertexNormals()` and baked vertical vertex-AO darkening (`0.72` at coat hem/underarm to `1.00` at collar/crown).

| Rig Node / Limb Group | Plain-JS Three.js r160 Primitives (Zero Raw Boxes) | Material Groups | LOD0 Tris (`high`/`med`) | LOD1 Tris (`low`) |
| --- | --- | --- | :---: | :---: |
| `torso` | 10-seg `LatheGeometry` slender turtleneck bodice + beveled `ExtrudeGeometry` open studio-cardigan lapels + sculpted collar ring + slim woven belt buckle | `matte`, `metal`, `accent` | `186` | `102` |
| `coatL` / `coatR` (Secondary Spring) | Twin flared asymmetric beveled `ExtrudeGeometry` cardigan hem panels with cyan edge trim strip (`hips` rear-side spring pivots) | `matte`, `accent` | `84` | `40` |
| `head` (`headG`) | 10-seg sculpted `LatheGeometry` head + cropped side-swept studio hair shell (`ExtrudeGeometry`) + tilted 12-seg `LatheGeometry` asymmetric French beret (`roll +0.26 rad`) with 4-pixel beveled badge pin | `matte`, `metal`, `accent` | `174` | `96` |
| `armL` + `armR` (`forearmL`/`R`) | Tapered 8-seg `CylinderGeometry` cardigan sleeves with flared wrist cuffs + capsule hands (`SphereGeometry` + tapered cylinder) | `matte`, `accent` | `116` | `68` |
| `legL` + `legR` (Articulated Knee) | Tapered slim trousers (`CylinderGeometry` thigh + calf) + beveled ankle-boot studio sneakers with cyan sole welt (`ExtrudeGeometry`) | `matte`, `accent` | `112` | `64` |
| `propMesh` (`hand_r` + `hand_l`) | `hand_r`: 8-seg tapered brushed-aluminum stylus wand + beveled grip ring + glowing cyan nib cone (`+0.68`). `hand_l`: chamfered `ExtrudeGeometry` drafting tablet bezel + recessed CSS grid glass screen | `matte`, `metal`, `accent` | `124` | `62` |
| `orbitFocus` (Secondary Node) | Floating open-frame 3D CSS bounding-box wireframe (`12` thin extruded corner-bracket rails + `4` tiny magenta corner resize handles) orbiting left shoulder | `metal`, `accent` | `72` | `32` |
| **Total per Champion** | **7 articulated rig nodes sharing 3 pooled PBR material roles** | **3 slots (`<= 3` draw calls)** | **`868 tris`** (`<= 900` cap) | **`464 tris`** (`<= 480` cap) |

- **Draw Call Budget:** `<= 3` draw calls on `high`/`med` (merged multi-group limb buckets sharing 3 pooled PBR material instances under single compiled program `bs-champ-rim-v1`); `1` draw call on `low` (`lite: true` single merged vertex-color `MeshStandardMaterial`).
- **Baked Vertex AO Range:** `0.72` at cardigan under-hem, inner knees, and underarms up to `1.00` on beret crown, shoulder seams, and tablet top edge so sculpted contours read cleanly without shadows on `low`.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Selective bloom threshold is locked at `UnrealBloomPass(threshold: 1.06)`. All idle linear emissives MUST stay strictly `< 0.90` (zero white bloom halo at rest) and cross `> 1.15` strictly during active cast/climax windows.

| Material Slot | Role & Surface Coverage | Base Hex | `roughness` | `metalness` | `envMapIntensity` | Emissive / HDR Rule |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Charcoal turtleneck (`#1B2230`), deep studio cardigan body (`#232E42`), magenta French beret (`#FF4FA3`), slim slate trousers (`#1A1F2B`), skin & matte sneakers | `#1B2230`, `#232E42`, `#FF4FA3` (vertex colors) | `0.82` | `0.00` | `0.35` | `0x000000` idle; vertical vertex-AO (`0.72 - 1.00`) baked into geometry |
| **Mat 1 (`metal`)** | Brushed aluminum stylus barrel, tablet unibody bezel, beret pin backing, belt clasp, CSS bounding-box corner brackets | `#C4D0DC` | `0.32` | `0.82` | `0.85` | `0x000000` idle; crisp specular edge separation under 55-deg directional key light |
| **Mat 2 (`accent`)** | Stylus nib cone, tablet CSS grid glass screen, cardigan cyan piping, 4-pixel beret dots, orbiting CSS bounding-box resize handles | `#39C2FF` (primary), `#FF4FA3` (pixel pins) | `0.12` | `0.10` | `1.00` | **Idle:** `0.75` linear (`< 0.90`, zero idle bloom). **Active Cast:** `1.65` on `W`/`E`, `2.00` on `Q` ignition and `R` beam climax (`> 1.15`) |

### Reactive Fresnel Rim Contract (`patchChampRim`, Cache Key `bs-champ-rim-v1`)
- **Idle State:** `uRimIntensity = 0.0`, Fresnel exponent `2.6` (clean silhouette, zero neon wash).
- **Hover / Selection Highlight:** `_hoverCol = 0x39c2ff`, `uRimIntensity = 0.45`.
- **Hit Flinch Flash:** `flashT = 0.14 s` additive warm-white flash, restoring `_hoverCol` or `0.0` afterward.
- **Skill Cast Pulses (Synced to VFX Brief):**
  - `AA`: `pulseRim(0x39c2ff, 0.85, 0.16)`
  - `Q` (`Laser Fence`): `pulseRim(0x39c2ff, 1.50, 0.34)`
  - `W` (`Flexbox Orbs`): `pulseRim(0x7ec8ff, 1.50, 0.34)`
  - `E` (`Ctrl+Z`): `pulseRim(0xb084ff, 1.40, 0.35)`
  - `R` (`Framework Rewrite`): `pulseRim(0xff4fa3, 2.10, 0.70)`

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` — Beveled Drafting Stylus Wand):**
   - `0.68`-unit tapered brushed-aluminum cylinder (`#C4D0DC`) with a chamfered charcoal rubber grip collar (`#1B2230`), twin magenta shortcut side-buttons (`ExtrudeGeometry`), and a conical translucent cyan LED pressure nib (`#39C2FF`) housing `sockets.weapon_tip` at `(0.00, +0.68, 0.00)`.
   - Held forward-angled along `+Z` via `+PI/2` X rotation on `handslot.r` so wand-flick vectors align cleanly with ranged projectiles and laser fence drags.
2. **Off-Hand Focus (`hand_l` — Open Glowing Grid-Sketch Tablet):**
   - Chamfered `0.38 x 0.28 x 0.03` aluminum drafting slate (`ExtrudeGeometry`) cradling an inset `#39C2FF` CSS grid screen (`0.75` idle luminance) with subtle corner crop marks. During `E` (`Ctrl+Z`), the tablet tilts flat-upward as the origin anchor for the undo keycap aperture.
3. **Shoulder / Overhead Silhouette Anchor (`orbitFocus` + Tilted Beret):**
   - **Beret:** 12-segment asymmetrical beret tilted `+0.26 rad` over the right temple with a 4-square pixel cluster pin (`#39C2FF` / `#FF4FA3`) that creates an unmistakable top-down silhouette separate from `model` (glasses), `lint` (monocle), `wire` (round spectacles), and `arch` (wire-frame glasses + staff).
   - **Orbiting CSS Bounding Box (`orbitFocus`):** Lightweight 3D wireframe box (`0.22` unit cube frame with 4 corner resize nodes) orbiting smoothly over Pixel's left shoulder (`radius 0.52`, `y = 1.62`).
4. **Live Kit / Buff Visual Indicators:**
   - **No Stance Swap** (`pixel` is single-stance), but `orbitFocus` reacts live to gameplay: during `Q` drag placement it stretches momentarily into a wide rectangular aspect ratio; during `R` (`700 ms` windup) it splits into rotating `< />` chevron brackets; when `E` (`Ctrl+Z`) rewinds, the bounding box flashes `#B084FF` (`1.80` emissive) and snaps counter-clockwise `180 deg`.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Driven by deterministic pure-evaluation `evaluatePose(state, dt, t)` with zero per-frame allocations and critically damped exponential blending (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/idle recovery).

### 5.1 Ground-Pinned `IDLE` & Signature Office-Prop Fidget
- **Idle Posture (`A4_COAT_MAGE`):** Period `2.8 s`, squash `sy: +/- 0.014`, champion phase offset `phase0 = (hash('pixel') % 628) * 0.01`. Feet strictly pinned to `y = 0.00` via `hips.position.y` and knee-bend compensation. Tall poised upright torso, `hand_l` tablet held gracefully at mid-chest, `hand_r` stylus tracing a subtle `0.04`-unit figure-8 micro-hover. `orbitFocus` orbits at `1.2 rad/s` with `+/- 0.05 m` vertical sine bob; `coatL`/`coatR` sway gently.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.6 s` duration, cancels in `0.08 s`):** Pixel tilts the off-hand sketch tablet up toward eye level, taps the stylus nib twice against the glass screen (`t = 0.45 s`, `0.75 s`), triggering a brief `0.75 -> 0.88` screen glint while `orbitFocus` snaps cleanly `90 deg` in response before settling back to rest.

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- Driven by smoothed horizontal speed (`TELEPORT_PX = 500` filter blocks phantom bursts after `E` Ctrl+Z or Alt+Tab Flash; hysteresis `start > 70 px/s`, `stop < 25 px/s`):
  - **Walk (`70 - 259 px/s`):** Stride `6.5 + speed * 0.015 rad/s`, torso lean `+0.08 rad`, arm/leg swing `0.45 / 0.50 rad`, CoM bob `0.04 m`, calm shoulder counter-twist `+/- 0.10 rad`.
  - **Run (`260 - 419 px/s`):** Stride `8.5 + speed * 0.016 rad/s`, torso lean `+0.18 rad`, arm/leg swing `0.88 / 0.90 rad`, articulated knee lift (`max(0, -cos(ph)) * 0.72`), CoM bob `0.085 m`, stylus tucked slightly trailing right hip while tablet stays tucked near ribs.
  - **Haste Sprint (`>= 420 px/s`):** Stride `12.5 + min(speed, 700) * 0.012 rad/s`, lean `+0.29 rad`, `0.04` forward Z-stretch, subtle boot dust puffs at `feet` every half-stride (`high`/`med` only).
- **Secondary Spring Physics:** `coatL` and `coatR` integrate a 2nd-order damped spring (`omega = 14 rad/s`, `zeta = 0.72`, clamped `+/- 0.65 rad`) driven by torso acceleration and `yawVel`; `orbitFocus` lags `2` frames behind horizontal turn rate.

### 5.3 `BASIC_ATTACK` (`RANGED_WAND_CAST` 3-Beat Curve)
Duration `0.32 s` (scaled inversely with Attack Speed); lower body keeps walking/running uninterrupted during upper-body casts:
1. **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`, `0 - 35 ms` charge sync):** Right shoulder coils back (`yaw -0.32 rad`), stylus nib draws back to align with `atk.fire` cyan reticle glint.
2. **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`, projectile at `p = 0.36`):** Crisp conductor wrist-flick forward along `+Z` while `hand_l` tablet rises symmetrically in counter-balance; `atkRecoil = -0.14` axial kickback; `orbitFocus` pulses `+0.08` forward.
3. **Beat C — Follow-Through Settle (`p: 0.52 -> 1.00`, `easeInOutSine`):** Damped wrist overshoot settles cleanly back into active `IDLE` or `LOCOMOTION`.

### 5.4 Per-Slot `Q / W / E / R` Cast Archetypes & 5-Beat VFX Sync

| Slot | Skill Name | Cast Archetype | Beat 1-2 Windup & Telegraph Pose | Beat 3 `holdDip` & Climax Sync ([`../../prompts/pixel.md`](../../prompts/pixel.md)) | Beat 4-5 Recovery + Rim & Recoil Hook |
| :---: | --- | --- | --- | --- | --- |
| `Q` | **Laser Fence** (`place`, drag) | `cast_thrust` | Back-foot plant, torso coils `-0.42 rad` yaw; stylus sweeps laterally across drag endpoints while `weapon_tip` ignites `#39C2FF` (`0 - 120 ms`). | `65 ms` pylon drop-lock (`120 - 185 ms`): stylus freezes dead-level, then snaps forward (`armR -1.65 rad`, `prop pz +0.28`) as the 3 laser grid-lines ignite (`2.0x` nib HDR). | Extended drafting brace (`185 - 280 ms`), crisp `0.14 s` draw-back. `pulseRim(0x39c2ff, 1.5, 0.34)`, `triggerCastRecoil('q', 0.42)`. |
| `W` | **Flexbox Orbs** (`target`, chain) | `cast_thrust` | Quick wrist coil (`0 - 45 ms`), `orbitFocus` compresses around `weapon_tip` while dashed flex-rail flashes (`45 - 80 ms`). | `55 ms` layout collapse dip: right arm thrusts cleanly toward target as stepped right-angle flexbox rails jump across 3 targets (`1.65x` accent pulse). | Fast `0.14 s` follow-through settle into stride. `pulseRim(0x7ec8ff, 1.5, 0.34)`, `triggerCastRecoil('w', 0.45)`. |
| `E` | **Ctrl+Z** (`rewind`) | `cast_dash` | Compressed launch tuck (`hipsY -0.10`, `0 - 35 ms`), `hand_l` raises sketch tablet like an undo keycap while scrub dial blooms at `feet` (`35 - 60 ms`). | `60 ms` time-freeze shutter (`holdDip`): full body freezes taut, then releases into backward-leaning aerodynamic rewind glide (`torso pitch +0.48 rad`, `sz 1.12`) snapping to `(x1, y1)`. | Crisp heel-skid brake (`torso pitch -0.10 rad`) with CC cleanse shimmer. `pulseRim(0xb084ff, 1.4, 0.35)`, `triggerCastRecoil('e', 0.38)`. |
| `R` | **Framework Rewrite** (`line`, `700 ms` delay) | `cast_channel` | Both hands draw inward to `chest` (`0 - 220 ms`), levitating `+0.06 m` with `18 Hz` stylus charge vibration while 6 JSX chevron gates erect down the `1050 px` lane (`0 - 605 ms`). | `95 ms` wireframe lock-in silence (`605 - 700 ms`): inward implosion dip (`scale 0.94`), then explosive dual-arm fling outward at exact `t = 700 ms` (`armL/armR -2.35 rad`, `2.0x` nib/tablet HDR) unleashing the full-lane DOM beam. | Sustained open-arm conduit (`700 - 1100 ms`), smooth `0.18 s` descent to ground-pinned stance. `pulseRim(0xff4fa3, 2.1, 0.70)`, `triggerCastRecoil('r', 0.85)`. |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `DEATH`)
- **`HIT_FLINCH` (`0.10 s` Additive):** `torso.rotation.x -0.14 rad`, alternating `torso.rotation.z +/- 0.10 rad`, `headG.rotation.x +0.12 rad` decaying by `sin(p * PI) * (1 - p)`; never interrupts stride or `R` channel.
- **`CC_OVERRIDE` (`0.10 s` cross-fade):**
  - `cc:stun` / `cc:suppress`: Hunched spine `+0.28 rad`, drooping tablet/stylus `+0.35 rad`, dizzy head figure-8 wobble (`sin(t * 20) * 0.22`), knees buckled `hipsY -0.07`.
  - `cc:airborne`: Tracks knockup parabola, tucked limbs (`legs -0.75 rad`, `arms -1.35 rad`), slow `2.4 rad/s` tumble, `0.12 s` landing squash (`sy: 0.84, sx/sz: 1.12`).
  - `cc:root`: Feet locked strictly at `y = 0.00`, torso straining `+0.26 rad` forward with `4.5 Hz` shoulder tug.
  - `cc:charm`: Weightless drift (`hipsY +0.06`), soft raised hands (`-0.85 rad`), dreamy head roll `+0.20 rad`.
  - `cc:fear`: Frantic arms-up flail (`-2.4 +/- sin(t * 28) * 0.35 rad`), backward head glance, double-cadence legs.
- **`RECALL` (`RECALL_MS`):** `0.00 -> 0.25 s` perches cleanly on an instant holographic cyan wireframe studio stool; middle loop plays frantic rapid stylus-sketching on the glowing tablet while `orbitFocus` rotates UI layouts; final `0.60 s` rises `+0.18 m` with `uRimIntensity` ramping `0.0 -> 1.85` in team cyan/gold and `0.08 s` vertical scale-compress vanish.
- **`DEATH` (`0.65 s`):** `0.00 -> 0.18 s` knees buckle (`hipsY -0.18`), chest snaps back `-0.25 rad`; `0.18 -> 0.50 s` slumps to floor (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`); `0.50 -> 0.65 s` stylus and tablet tip loosely to ground, `Mat 2 (accent)` tablet screen and `orbitFocus` flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0` BSOD power-off) and extinguish; `uRimIntensity = 0.0`.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 3D Champion Select Showcase Hooks (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`SWAP_ANIM_S = 0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`0.43 m`, `heroScale = 1.25`, `scale 0.72` `easeOutBack`), lands on hexagonal plinth at `t = 0.18 s` with `0.14 s` knee-compression settle (`sy: 0.88 -> 1.0`), plinth ring pulse (`ringPulse = 1.0`), and `pulseRim(0x39c2ff, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval when `!dragging && lockT <= 0`):** Calls `champView.triggerFidget()` for the signature stylus double-tap and `90 deg` CSS bounding-box snap.
- **Q / W / E / R Skill Preview (`triggerPose(slotName)`):** Plays exact mapped `cast_thrust` (`Q`/`W`), `cast_dash` (`E`), or `cast_channel` (`R`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0x39c2ff, 1.65, 0.48)`.
- **Lock-In Signature Salute (`LOCK_ANIM_S = 0.80 s`):** `0.75 s` sweeping drafting-stylus flourish tracing an arc overhead while `orbitFocus` snaps into a crisp golden frame, synced to `pulseRim(0xf0d58a, 2.35, 0.85)` and golden calibration ring surge.

### 6.2 Quality Tier LOD & Reduced Motion Contract
| Quality Tier | Geometry & Tris | Materials & Rim | Secondary Motion | Shadows |
| --- | --- | --- | --- | --- |
| **`high`** | Sculpted LOD0 (`868 tris`) | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full 2nd-order spring (`coatL`/`coatR`, `orbitFocus`) + fidgets + sprint dust | `castShadow = true` (`2048`) |
| **`med`** | Sculpted LOD0 (`868 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | Simplified 1st-order damp + fidgets | `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`464 tris`, beret pin dots & belt clasp omitted) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Disabled (`coatL`/`coatR` rigid, `orbitFocus` static shoulder badge) | `castShadow = false` |

- **Reduced Motion (`setReducedMotion(true)`):** Clamps idle breathing and tablet-tap fidget amplitude to `0.35x`, disables cardigan spring overshoot, hit-flinch head kick, and sprint boot dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
1. **Unlit Black-Fill Silhouette Test (18-Unit Zoom, 55-deg Pitch):** Pure black material override confirms Pixel reads unmistakably via tilted French beret + flared split cardigan + stylus wand + orbiting CSS box, clearly distinct from `model`, `lint`, `wire`, and `arch`.
2. **6-Socket Alignment Verification:** Trigger `AA`, `Q`, `W`, `E`, `R` in VFX Practice Ground and verify `weapon_tip` (`+0.68`) anchors cursor shards, laser fence drag, flexbox rails, and JSX beam; `hand_l` anchors `E` undo keycap; `feet` pins cleanly at `y = 0.00` (drift `<= 0.02`).
3. **Zero Idle Bloom Gate:** Under `UnrealBloomPass(threshold: 1.06)`, confirm idle tablet screen, nib, and `orbitFocus` (`0.75` linear `< 0.90`) emit zero white bloom halo, blooming strictly during `Q`/`W`/`E`/`R` HDR pulses (`1.65 - 2.00`).
4. **Zero-Allocation & Smooth Blend Check:** `evaluatePose(state, dt, t)` executes `0` heap allocations per frame, supports deterministic `evaluatePose(state, 0, fixedT)` screenshot scrubbing, and keeps state transitions `<= 0.45 rad/frame` at `60 FPS`.
5. **Programmer-Office Theme Lock:** Confirm zero medieval robes, fantasy wizard hats, or magic grimoires remain; every element reads as a frontend UI designer/engineer smashing bugs.
