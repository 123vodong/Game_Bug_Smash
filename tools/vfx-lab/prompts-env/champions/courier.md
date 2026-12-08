# Three.js 3D Champion Model, PBR Material & Animation Brief — Rush (`courier`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Archetype Matrix:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`courier.md`](../../prompts/courier.md)  
**Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)
- **ID / Display Name / Title:** `courier` / **Rush** / *"the Delivery Rider"*
- **Role / Lane:** Jungler / Jungle
- **Attack Type / Range:** `melee` / `125 px` (`1.25` scene units at `S = 0.01`)
- **Primary Hex:** `#ff7a1a` (`0xff7a1a`)
- **Authoritative `look` Contract:** `outfit: 'jacket'`, `hat: 'helmet'`, `prop: 'box'`, `vehicle: 'scooter'`, `palette: [0xff7a1a, 0xffffff]` (blaze orange delivery jacket + reflective white stripes)
- **Package / Tip Contract (`kit.pkg`):** `maxCarryMs: 25000`, `tipDist: 2600 px`, `tipMin: 0.25`, synced via `TeamChamp.buffs` tag `kit:pkg` (`-8% MS` while carrying).
- **Theme Lock:** High-speed urban delivery rider zooming through the office jungle — glossy blaze-orange crash helmet with tinted visor, standing electric kick-scooter chassis under boots, tall insulated square thermal delivery box pack on back, and heavy industrial orange box-cutter knife. Replaces the legacy medieval `Rogue` GLB.

### 1.2 Locked Archetype & Isometric Silhouette Read
- **Archetype ID:** `A8_MOBILITY_RIDER` (Action-Prop Specialist — Sculpted Rider + Articulated Electric Kick-Scooter Chassis)
- **Base Proportions (`H / ShW / WaistW / HipY / ShY / NeckY`):** `2.04 / 0.96 / 0.62 / 0.84 / 1.56 / 1.74` (rider elevated on `model.position.y = 0.16` scooter deck offset)
- **Final Scale Multiplier `[H, W]`:** `[1.02, 0.98]` (applied atop `CHAMP_SCALE = 0.72`; wheel contact locked at `y = 0.00`, facing `+Z`)
- **18-Unit Isometric Read (`FOV 32 deg`, `pitch 55 deg`):** Immediately identifiable from every champion on the roster via three bold layered shapes: (1) the elongated two-wheel **Electric Kick-Scooter** deck and T-bar handlebars projecting forward along `+Z`, (2) the tall square **Insulated Thermal Delivery Cube Pack** towering behind the shoulders (`-Z`), and (3) the glossy rounded crash helmet leaning dynamically over the stem.

### 1.3 Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)
Preserves exact `model.position.y = 0.16` deck offset and locks all 6 sockets to [`../../prompts/courier.md`](../../prompts/courier.md):

| Socket | Rig Node Path | Local Offset `(x, y, z)` | Primary VFX Consumers (`src/three/fx/skills/courier.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propBoxCutter -> tip` | `(0.00, 0.46, 0.00)` on blade tip | `AA` box-cutter barcode slash origin, `Q` leading GPS speed-gate nose |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.30, 0.06)` (rotX `+PI/2`) | `AA` parcel-tape flick sparks, `E` package hand-off throw, `R` W-reset chime glint |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.28, 0.10)` (grips handlebar) | Steering bar grip anchor, `W` parcel hoist stabilization strap |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.38, 0.06)` (in rider space) | `W` carried parcel & odometer ribbon rear mount (`packRig`), `R` surge-pricing lightning arc cage, `E` returning tip-coin bank target |
| `head` | `torso -> headG -> head` | `(0.00, 1.88, 0.02)` (in rider space) | Crash helmet visor anchor, `R` floating `2x` multiplier neon chevron crown |
| `feet` | `this.root` (world ground contact below scooter wheels) | `(0.00, 0.04, 0.00)` | `Q` scorching twin rubber-tire skid rails, `W` route odometer dust, `R` street-heat shimmer wake, haste tire sparks |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built in plain ES-module Three.js r160 (`proc.js` + `gear.js`) with zero raw boxes. Rider limbs and articulated scooter vehicle share 3 pooled PBR material roles.

| Limb / Rig Node | Plain-JS Three.js r160 Primitives (Zero Box Clones) | Triangle Count (LOD0) | Material Groups |
| --- | --- | :---: | :---: |
| `vehicle` (`root -> vehicle`, deck `y = 0.16`) | Chamfered low-slung kick-scooter deck (`ExtrudeGeometry`, `bevelThickness: 0.02`, grip-tape surface), angled steering fork & telescopic stem (`CylinderGeometry` `8` segs, `fork` yaw pivot for counter-steering), ergonomic T-bar grips + front LED headlight housing, spinning front & rear wheels (`2x` `CylinderGeometry` `12` segs + metallic hub rings, `wheelF`/`wheelR` pitch pivots) | `340 tris` | `matte`, `metal`, `accent` |
| `packRig` (`torso` rear, `z = -0.34`) | Tall beveled insulated thermal delivery cube (`ExtrudeGeometry` rounded-edge cube with hinged top lid seam, reflective white corner stripes, rear orange LED tailstrip, shoulder harness straps) + expandable top parcel strap clasp (`pkgParcel` toggled/scaled by `kit:pkg`) | `205 tris` | `matte`, `metal`, `accent` |
| `torso` (`hips -> torso`) | Athletic tapered courier zip-jacket (`LatheGeometry` `10` segs), high windbreaker collar (`ExtrudeGeometry`), reflective white chest chevrons, utility waist-pouch | `175 tris` | `matte`, `metal` |
| `head` (`torso -> headG`) | Glossy aerodynamic motorcycle/scooter crash helmet (`LatheGeometry` `12` segs with rear spoiler ridge) + curved wrap-around tinted visor (`CylinderGeometry` arc segment) | `140 tris` | `matte`, `accent` |
| `armR` + `propBoxCutter` | Capsule upper/forearm (`8` segs) + padded riding glove, heavy industrial orange box-cutter knife (`ExtrudeGeometry` ergonomic grip + thumb slider + beveled trapezoidal steel blade) | `120 tris` | `matte`, `metal` |
| `armL` + `legL` + `legR` | Capsule `armL` braced on scooter T-bar (`55 tris`); staggered-stance tapered `legL`/`legR` (`8` segs, front foot planted forward on deck, rear foot angled on kicktail, `105 tris`) | `160 tris` | `matte` |
| **Total (LOD0 High/Med)** | **6 rider limbs + articulated `vehicle` (fork + 2 wheels) + `packRig`** | **`1,140 tris`** (budget `<= 1,200`) | **`<= 3` draw calls** |

- **Vertex-AO Bake Rule:** Vertical ambient-occlusion baked from `0.72` at tire treads, deck underside, and backpack bottom seam to `1.00` at helmet crown, thermal pack top lid, and handlebar grips.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

All 3 materials share one compiled shader program patched via `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`).

| Material Slot | Assigned Surfaces | Base Hex | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective Bloom Rule (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Blaze-orange delivery jacket & insulated pack shell, reflective white stripes, dark rubber scooter tires & grip deck, charcoal riding pants, cardboard parcel base | `#ff7a1a` (orange), `#ffffff` (reflective stripes), `#262a32` (tires/deck/pants), `#a87846` (cardboard parcel) | `0.80` | `0.00` | `0.35` | `0x000000` idle; vertex-color vertical AO (`0.72 -> 1.00`). |
| **Mat 1 (`metal`)** | Brushed aluminum scooter stem, fork & wheel hubs, retractable steel box-cutter blade, pack buckle clasps | `#c4ced8` (brushed aluminum/steel), `#8894a2` (fork joints) | `0.30` | `0.84` | `0.85` | `0x000000` idle; bright specular glint down steering column and cutter blade. |
| **Mat 2 (`accent`)** | Tinted helmet visor reflection, front scooter LED headlight, rear thermal-pack orange-amber tailstrip, `kit:pkg` packing-slip barcode strip | `#ffd23f` (headlight/barcode), `#ff7a1a` (tailstrip), `#2a3648` (tinted visor) | `0.12` | `0.12` | `1.00` | **Idle `< 0.90`:** `emissiveIntensity = 0.75` (zero idle bloom halo). **Active Cast Peak `> 1.15`:** ramps to `1.75` on `W`/`E` and `2.30` on `Q` Express Delivery / `R` Peak Hours climax. |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) Tint Contract
- **Idle:** `uRimIntensity = 0.0`.
- **Peak Hours (`R`, `6000 ms`):** Subtle pulsing crimson-gold rim accent (`#ff3e3b`, `0.55` base peaking to `1.8` on cast) signaling `+25% MS` and `2x` tips.
- **Skill Pulses:** `AA` (`0xff7a1a`, `0.9`, `0.14 s`), `Q` (`0xff7a1a`, `1.4`, `0.22 s`), `W` (`0xffd23f`, `1.3`, `0.22 s`), `E` (`0xffba49`, `1.6`, `0.28 s`), `R` (`0xff3e3b`, `1.8`, `0.35 s`).

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Vehicle Rig (`vehicle` — Electric Kick-Scooter Chassis):**
   - Deck sits strictly at `y = 0.16` above ground contact (`feet` at `y = 0.04`). Features a rotating front `fork` pivot (`+/- 0.28 rad` turn steer), independently spinning `wheelF` and `wheelR` hubs (`omega = speed * 0.055 rad/s`), front LED headlight beam lens, and rear fender mudguard.
2. **Primary Weapon (`hand_r` — Industrial Box-Cutter Knife):**
   - Chunky high-vis orange safety handle with ribbed thumb slide and snapped-out beveled steel utility blade (`weapon_tip` at distal point, local `y = 0.46`). Held free in `hand_r` for rapid drive-by melee jabs while `hand_l` stabilizes the handlebar.
3. **Dorsal Rig & Live Package State (`packRig` — Insulated Thermal Delivery Box + `kit:pkg` Parcel):**
   - Tall insulated cube (`0.46 x 0.56 x 0.42`) riding on `torso` rear (`z = -0.34`) with white reflective trim and glowing orange tailstrip.
   - **Live `kit:pkg` Parcel Sync (5 States):**
     - *Empty (`!hasPkg`):* Thermal box lid closed flush; standard agility posture.
     - *Low Tip (`hasPkg`, `< 1300 px`):* Thermal lid pops ajar revealing a strapped taped cardboard shipping parcel (`pkgParcel` visible) with warm amber `#ffd23f` barcode tape (`0.78` non-blooming idle glow) and forward `+8 deg` load lean.
     - *High / Max Tip (`1300 - 2600 px` or Peak Hours `2x`):* Parcel straps escalate to `#fffbe0` (`1.25` subtle HDR highlight) pulsing gently with travel odometer distance.
     - *Expiring (`< 4000 ms` left):* Barcode strip blinks briskly amber-red (`4 Hz`).
     - *Delivered / Lost / Dead:* Parcel hides immediately (`pkgParcel.visible = false`), thermal lid snaps shut cleanly.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` cruising/recovery).

### 5.1 Ground-Pinned `IDLE` & Office-Prop Fidget
- **Archetype Posture (`A8_MOBILITY_RIDER`):** Both scooter tires strictly pinned to ground (`y = 0.00`), rider stands with front boot planted on deck (`y = 0.16`) and rear boot braced on kicktail, leaning impatiently over handlebars (`2.2 s` cadence, `sy: +/- 0.020`). Headlight shows a subtle micro-flicker (`0.72 - 0.78`). When `kit:pkg` is active, torso leans `+0.14 rad` forward supporting the strapped parcel (`2`-frame spring inertia lag).
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration, `0.08 s` cancel blend):**
  - *Throttle Rev & Blade Flick:* Rider shifts weight onto kicktail, blips the right throttle wrist twice (`0.30 s`, `0.65 s`) spinning the rear wheel briefly with a tiny orange spark tick while casually flipping the box-cutter blade open-closed and checking helmet left-right.

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint — Vehicle Override)
- **Wheel & Fork Kinematics:** Both scooter wheels spin continuously at `speed * 0.055 rad/s`; steering `fork` counter-steers smoothly `clamp(yawVel * 0.16, -0.28, 0.28)` while rider and chassis bank into corners (`roll = clamp(-yawVel * 0.14, -0.32, 0.32)`). Teleport filter `TELEPORT_PX = 500`.
- **Cruise / Walk (`70 - 259 px/s`):** Relaxed upright deck cruise (`torso lean 0.10 rad`), one foot tapping lightly on push-off (`freq = 5.5 rad/s`), `hand_l` steering smoothly.
- **Fast Ride / Run (`260 - 419 px/s`):** Low athletic crouch over handlebars (`lean 0.24 rad`, `hipsY -0.05`), knees absorbing road vibration (`12 Hz`, `0.008 m`), `hand_r` trailing knife blade back aerodynamically.
- **Haste Sprint (`>= 420 px/s`, Peak Hours / Overtime):** Full speed-tuck (`torso lean 0.36 rad`, `sz: 1.05`), steering fork locked tight, subtle orange tire-friction spark puffs emitted at rear wheel contact (`feet` socket, `high`/`med` only).
- **Secondary Spring (`omega = 14 rad/s`, `zeta = 0.72`):** Thermal pack and carried `pkgParcel` bounce with `2`-frame weight inertia over turns and braking, clamped at `+/- 0.35 rad`.

### 5.3 `BASIC_ATTACK` (`MELEE_JAB` — 3-Beat Drive-By Slash)
- **Duration:** `0.30 s` (scaled inversely with Attack Speed), synced to `courier.atk.fire` / `courier.atk.hit` (`125 px` melee reach).
  1. **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `30 ms` cutter flick):** `hand_r` snaps box-cutter back across ribs (`-0.30 rad` torso twist) while `hand_l` stays locked on steering bar.
  2. **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Razor-fast forward-diagonal drive-by jab (`armR` extends `+0.28 m` along `+Z`, `atkRecoil +0.18 m` forward surge), damage registers at `p = 0.36`.
  3. **Beat C — Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Snappy wrist retract back into cruising guard without breaking scooter ride posture.

### 5.4 Per-Slot `Q / W / E / R` Cast Archetypes & 5-Beat VFX Sync

| Slot | Skill Name | Cast Archetype | Beat 1-2 Wind-Up & Telegraph | Beat 3 Pre-Impact Hold (`holdDip`) & Climax | Beat 4-5 Payload & Recovery | Rim & Recoil Hooks |
| :---: | --- | --- | --- | --- | --- | --- |
| **Q** | Express Delivery (`dash`, `range 620 px`, wall phase `200 px`) | `cast_dash` | Deep throttle crouch (`hipsY -0.12`, `torso +0.34 rad`), rear wheel kicks pre-launch sparks (`0-45 ms`). | `55 ms` throttle-rev compression dip -> violent straight-line tuck (`torso +0.52 rad`, `armR` swept back `+0.95 rad`, `sz 1.14, sy 0.90`). | Aerodynamic speed-streak through GPS speed gates and `<= 200 px` thin walls; dramatic rear-wheel skid-brake rebound (`-0.12 rad`) into cruise. | `pulseRim(0xff7a1a, 1.5, 0.32)`, `triggerCastRecoil('q', 0.42)` |
| **W** | Pick Up Order (`pickup`, `25000 ms`) | `cast_slam` | Glances upward, both arms reach overhead (`armR/armL -2.1 rad`) catching falling parcel (`0-40 ms`). | `45 ms` box-hoist catch freeze -> crisp downward strap-lock onto `packRig` (`hipsY -0.07`, `pkgParcel.visible = true`). | Settles into `+8 deg` parcel-carrying lean (`0.14 s` cross-fade). | `pulseRim(0xffd23f, 1.4, 0.30)`, `triggerCastRecoil('w', 0.35)` |
| **E** | Deliver (`deliver`, `range 700 px`, ally/tower) | `cast_dash` | Detaches glowing parcel from `packRig` into `hand_r` while leaning nose-down toward target (`0-50 ms`). | High-speed ribbon dash ending in `60 ms` doorbell-ring compression pause on arrival -> explosive parcel hand-off thrust (`armR -1.65 rad`, `pkgParcel.visible = false`). | Crisply hops/brakes upright as 40-coin tip fountain banks back into `chest` (`0.16 s` settle). | `pulseRim(0xffba49, 1.6, 0.36)`, `triggerCastRecoil('e', 0.40)` |
| **R** | Peak Hours (`self`, `6000 ms`, `+25% MS`, `2x` tips, `W` reset) | `cast_channel` | Rider pulls front wheel into a brief `15 deg` standing wheelie while slamming helmet visor down (`0-70 ms`). | `80 ms` surge-meter spike silence (`scale 0.94`) -> front tire slams down with arms flung wide (`armR -2.2 rad`), headlight & tailstrip blazing `2.30` HDR. | Drops immediately into aggressive high-speed surge crouch for `6000 ms` duration. | `pulseRim(0xff3e3b, 2.0, 0.50)`, `triggerCastRecoil('r', 0.48)` |

### 5.5 Reactive Combat States
- **`HIT_FLINCH` (`0.10 s` Additive):** `torso.rotation.x -0.14 rad`, `headG.rotation.x +0.12 rad`, slight `+/- 0.08 rad` steering wobble damped immediately without halting scooter velocity.
- **`CC_OVERRIDE`:** Standard `06_CHARACTER_ANIMATIONS.md` Section 6.2 poses adapted for scooter deck (`cc:stun`/`cc:suppress` slouched over handlebars with dizzy helmet wobble; `cc:airborne` rider + scooter tucked together in mid-air kickflip tumble + `0.12 s` landing suspension squash; `cc:root` spinning rear tire locked stationary on `y = 0.00` while rider leans forward straining; `cc:charm` slow one-handed coast; `cc:fear` wild handlebar wobble scramble).
- **`RECALL` (`RECALL_MS`):** `0.00 -> 0.25 s` kicks scooter side-stand down and steps one boot onto ground; mid-loop checks delivery route map on wrist phone and tightens thermal-box straps; final `0.60 s` hops back onto deck, revs headlight (`uRimIntensity 0.0 -> 1.85`), rises `+0.18 m`, and vanishes in `0.08 s`.
- **`DEATH` (`0.65 s`):** `0.00 -> 0.18 s` scooter front wheel jacks sideways and rider stumbles off deck; `0.18 -> 0.50 s` tips cleanly onto side (`hips.rotation.x -> -1.45 rad`, scooter rolls `75 deg` flat beside boots, `pkgParcel` hidden); `0.50 -> 0.65 s` headlight and tailstrip flicker twice (`0.75 -> 0.1 -> 0.5 -> 0.0`) and power off.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 3D Champion Select Showcase (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`SWAP_ANIM_S = 0.42 s`, `HERO_Y = 0.08`, `heroScale = 1.25`):** Drops onto plinth at `t = 0.18 s` with crisp scooter suspension compression (`sy: 0.87 -> 1.0`), orange ring pulse, and `pulseRim(0xff7a1a, 1.65, 0.42)`.
- **Turntable Fidget (`5.5 s` idle timer):** Plays the Throttle Rev & Box-Cutter Flick fidget automatically with tiny wheel spin.
- **Q / W / E / R Preview Poses:** Triggers exact mapped cast archetypes (`Q` Express Delivery speed tuck, `W` Pick Up Order hoist showing `pkgParcel` on back, `E` Deliver arrival flourish, `R` Peak Hours wheelie rev).
- **Lock-In Signature Salute (`LOCK_ANIM_S = 0.80 s`):** Rush snaps the crash helmet visor down with `hand_r`, cranks the throttle into a confident mini-wheelie rev, and points forward as the camera zooms in, synced to `pulseRim(0xf0d58a, 2.35, 0.85)` and golden calibration ring surge.

### 6.2 Quality Tier LOD & Reduced Motion Rules
| Quality Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`1,140 tris`), sculpted helmet visor, articulated fork/wheels, beveled thermal cube & parcel | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Wheel spin, fork counter-steer, pack spring, haste tire sparks & fidgets; `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`1,140 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | Wheel spin, 1st-order fork/pack damp, fidgets; `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`610 tris` <= `650` A8 cap; 8-seg wheels, simplified deck & pack bevels, core scooter + thermal box + helmet silhouette preserved) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Secondary springs & sparks disabled (wheels still spin cleanly); `castShadow = false` |

- **Reduced Motion (`setReducedMotion(true)`):** Clamps idle bounce/fidget amplitude to `0.35x`, disables spring overshoot, disables `HIT_FLINCH` head kick, and disables sprint tire sparks.

### 6.3 5-Point Visual & Technical Acceptance Checklist
- [ ] **Unlit Black-Fill Silhouette Test (18-Unit Zoom, 55-deg Pitch):** Pure black override reads instantaneously as Rush (rounded crash helmet + towering square thermal backpack + standing electric kick-scooter chassis), distinct from `cleaner` and `oncall`.
- [ ] **6-Socket & Deck-Offset Parity:** `model.position.y = 0.16` stays preserved while `feet` tracks wheel-ground contact (`y = 0.04`), `weapon_tip` aligns to box-cutter blade, and `packRig` / `chest` hosts all 5 `kit:pkg` parcel states cleanly.
- [ ] **Zero Idle Bloom Discipline:** Under `UnrealBloomPass(threshold: 1.06)`, idle headlight, visor & tailstrip (`0.75`) produce zero white halo; selective bloom triggers strictly during `Q`/`W`/`E`/`R` HDR peaks (`> 1.15`).
- [ ] **Zero Per-Frame Allocations & Ground Contact:** Zero heap allocations in `evaluatePose`; scooter wheels stay pinned within `y in [-0.02, 0.03]` across `IDLE`, `LOCOMOTION`, `cc:root`, and `RECALL`.
- [ ] **Programmer-Office Theme Lock:** Urban parcel-delivery rider identity (electric scooter, thermal food/package box, crash helmet, industrial box-cutter) preserved with zero medieval rogue/dagger assets or raw emojis.
