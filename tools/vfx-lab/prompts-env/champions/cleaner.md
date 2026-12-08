# Three.js 3D Champion Model, PBR Material & Animation Brief — Mop (`cleaner`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Archetype Matrix:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`cleaner.md`](../../prompts/cleaner.md)  
**Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)
- **ID / Display Name / Title:** `cleaner` / **Mop** / *"the Night-Shift Cleaner"*
- **Role / Lane:** Mage / Mid
- **Attack Type / Range:** `ranged` / `450 px` (`4.50` scene units at `S = 0.01`; dual-stance hybrid melee/ranged skills)
- **Primary Hex:** `#2ecc71` (`0x2ecc71`)
- **Authoritative `look` Contract:** `outfit: 'apron'`, `hat: 'bandana'`, `prop: 'broom'`, `palette: [0x2e8b57, 0xffe066]` (janitor apron emerald + mop-yarn/bandana yellow)
- **Stance Contract (`kit.stance`):** `names: ['mop', 'bucket']`, `default: 'mop'`, `affectsSkills: true`, driven via `TeamChamp.buffs` tags (`kit:stance:mop` / `kit:stance:bucket`; `STANCE_COL`: `mop = 0x39c2ff`, `bucket = 0xffd23f`; `STANCE_TINT.bucket = 0xb0dcff`).
- **Theme Lock:** After-hours corporate janitor mopping the office floor with bugs — knotted yellow-accent bandana, long waterproof emerald apron, folded yellow "Wet Floor" A-frame caution sign strapped on back, and oversized switchable Industrial Yarn Mop / Galvanized Slosh Bucket.

### 1.2 Locked Archetype & Isometric Silhouette Read
- **Archetype ID:** `A8_MOBILITY_RIDER` (Action-Prop Specialist — Custom `mop.glb` primary rig with matching sculpted `ProcRig` fallback)
- **Base Proportions (`H / ShW / WaistW / HipY / ShY / NeckY`):** `2.04 / 0.96 / 0.62 / 0.84 / 1.56 / 1.74`
- **Final Scale Multiplier `[H, W]`:** `[1.06, 0.92]` (applied atop `CHAMP_SCALE = 0.72`; feet locked at `y = 0.00`, facing `+Z`)
- **18-Unit Isometric Read (`FOV 32 deg`, `pitch 55 deg`):** Instant silhouette lock driven by the knotted rear bandana tails, triangular folded yellow "Wet Floor" sign riding across the upper back, flared waterproof apron skirt, and a dramatic right-hand stance silhouette switch between the towering diagonal **Industrial Yarn Mop** (`mop` stance) and the wide swinging **Galvanized Slosh Bucket** (`bucket` stance).

### 1.3 Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)
Preserves 100% parity with `mop.glb` dual tool nodes (`Tool_Mop` / `Tool_Bucket`) and [`../../prompts/cleaner.md`](../../prompts/cleaner.md):

| Socket | Rig Node Path | Local Offset `(x, y, z)` | Primary VFX Consumers (`src/three/fx/skills/cleaner.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | Atomic alias switching between `Tool_Mop -> _weaponTipMop` (`mop` stance) and `Tool_Bucket -> _weaponTipBucket` (`bucket` stance) | Mop: `(0.00, 1.18, 0.00)` yarn head; Bucket: `(0.00, 0.24, 0.28)` pouring rim | `AA` soapy glob flick, `Q (Mop)` bristle wedge origin, `Q (Bucket)` bucket-arc toss release, `E (Bucket)` soap-bubble wand blow |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.32, 0.05)` (rotX `+PI/2`) | `W` stance gear-spin ribbon anchor, `R (Mop)` yarn-cyclone pivot |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.32, 0.05)` (rotX `+PI/2`) | `W` off-hand bucket catch / mop brace, `R (Bucket)` overhead two-hand flood dump |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.38, 0.08)` | `W` stance-swap torso spin halo & `+15% MS` slipstream |
| `head` | `torso -> headG -> head` | `(0.00, 1.88, 0.00)` | Bandana tail sway anchor, `R (Mop)` top vortex mist crown |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | `E (Mop)` twin bow-wave rooster-tails & Wet-Floor puddle corridor, `R (Mop)` spiral squeegee grooves |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Primary presentation uses the custom rigged `mop.glb` (`models.presentation.mop`) upgraded with the 3-role PBR material contract and Wet-Floor dorsal pack; automatic procedural fallback in `proc.js` mirrors identical silhouette proportions and dual-tool switching using plain Three.js r160 primitives (zero raw sphere/box `P:round` clone).

| Limb / Rig Node | Plain-JS Three.js r160 Primitives (Hybrid / Fallback Spec) | Triangle Count (LOD0) | Material Groups |
| --- | --- | :---: | :---: |
| `torso` + `apron` | Tapered `LatheGeometry` work-shirt torso (`10` segs), flared beveled `ExtrudeGeometry` waterproof janitor apron bib + lower split apron skirt (`apronTail` secondary spring pivot), front utility pocket with folded rag bevel | `245 tris` | `matte`, `metal` |
| `packRig` (`torso` rear) | Folded yellow A-frame "Wet Floor" caution sign strapped across shoulders (`2x` beveled `ExtrudeGeometry` flat trapezoidal boards joined at top handle cutout + dark nylon cross-straps) | `120 tris` | `matte`, `accent` |
| `head` (`torso -> headG`) | Sculpted `LatheGeometry` head (`10` segs), wrapped janitor bandana cap (`LatheGeometry` brow band) with twin flared rear bandana knot tails (`ExtrudeGeometry` swept ribbon wedges, `2`-frame spring sway) | `145 tris` | `matte` |
| `armR` + `Tool_Mop` (Stance A) | Capsule shoulder/forearm (`8` segs) + rubber cleaning glove cuff; long tapered wooden shaft (`CylinderGeometry` `8` segs, length `1.45`), brushed steel clamp ferrule, flared scalloped yarn-fringe bell (`LatheGeometry` 12-ribbed ruffled mop head) | `210 tris` | `matte`, `metal`, `accent` |
| `Tool_Bucket` (Stance B, toggled) | Tapered galvanized steel pail (`LatheGeometry` `12` segs with rolled rim bead + wire bail handle `TubeGeometry`), internal sculpted soapy-water meniscus disc (`CircleGeometry` `12` segs with raised foam crest edge) | `170 tris` | `metal`, `accent` |
| `armL` + `legL` + `legR` | Capsule `armL` with rubber glove cuff + spray-bottle hip holster (`60 tris`); articulated tapered `legL`/`legR` (`8` segs) with tall waterproof rubber galoshes (`130 tris`) | `190 tris` | `matte`, `metal` |
| **Total (LOD0 High/Med)** | **Active stance renders `910 tris` (Mop) or `870 tris` (Bucket); both stored = `1,080 tris`** | **`1,080 tris`** (budget `<= 1,200`) | **`<= 3` draw calls** |

- **Vertex-AO Bake Rule:** Vertical ambient-occlusion baked from `0.72` at galosh soles, under-apron hem, and mop-fringe underside to `1.00` at bandana crown, Wet-Floor sign top handle, and bucket rim.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Every material on both `mop.glb` and the `ProcRig` fallback is patched via `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`).

| Material Slot | Assigned Surfaces | Base Hex | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective Bloom Rule (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Emerald waterproof janitor apron, yellow knotted bandana, wooden mop shaft, golden yarn fringe, rubber galoshes & gloves, Wet-Floor sign frame | `#2ecc71` / `#2e8b57` (apron), `#ffe066` (bandana/yarn/sign), `#8b6a3e` (wood shaft), `#1d2b24` (galoshes) | `0.80` | `0.00` | `0.35` | `0x000000` idle; vertex-color AO (`0.72 -> 1.00`). Apron subtly shifts cool-tinted (`#b0dcff` multiplicative tint) in `bucket` stance. |
| **Mat 1 (`metal`)** | Galvanized steel bucket shell & rolled rim, bucket wire bail handle, mop head clamp ferrule, apron brass grommets | `#b8c2cc` (galvanized steel), `#8d99a6` (ferrule) | `0.32` | `0.82` | `0.85` | `0x000000` idle; sharp metallic rim catches directional key light on bucket bevels. |
| **Mat 2 (`accent`)** | Bucket soapy-water cyan meniscus, wet gloss strips on mop fringe tips, Wet-Floor reflective caution triangle decal | `#7ec8ff` (soapy suds), `#ffe066` (reflective caution emblem) | `0.12` | `0.08` | `1.00` | **Idle `< 0.90`:** `emissiveIntensity = 0.65` (zero idle bloom halo). **Active Cast Peak `> 1.15`:** ramps to `1.45` on `Q`/`E`/`W` and `1.90` on `R` Mop Up / Flood climax. |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) Tint Contract
- **Idle:** `uRimIntensity = 0.0`.
- **Stance Accent Shift:** Subtle stance collar readout via `W` switch (`mop`: `#39c2ff`, `bucket`: `#ffd23f`), decaying cleanly back to `0.0` idle rim so no neon wash lingers.
- **Skill Pulses:** `AA` (`0x7ec8ff`, `0.85`, `0.14 s`), `Q (Mop)` (`0xffe066`, `1.2`, `0.20 s`), `Q (Bucket)` (`0x7ec8ff`, `1.2`, `0.25 s`), `W` (`0x39c2ff`/`0xffd23f`, `1.5`, `0.30 s`), `E (Mop)` (`0xbfe6ff`, `1.1`, `0.20 s`), `E (Bucket)` (`0xfff0fc`, `1.1`, `0.25 s`), `R (Mop)` (`0x39c2ff`, `1.6`, `0.35 s`), `R (Bucket)` (`0x00e5ff`, `1.8`, `0.35 s`).

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Stance A Weapon (`Tool_Mop`, `kit:stance:mop` default):**
   - Full-height wooden janitor mop (`1.45` scene units long) with steel collar ferrule and flared golden yarn-fringe bell (`Mat 0` + wet cyan tip glaze `Mat 2`). Held diagonally across front torso in idle; `_weaponTipMop` socket sits at the distal yarn fringe tip.
2. **Stance B Weapon (`Tool_Bucket`, `kit:stance:bucket`):**
   - Oversized galvanized steel janitorial pail (`radius 0.24 -> 0.19`, height `0.34`) suspended from an articulated wire bail in `hand_r`. Internal cyan soapy-water meniscus (`Mat 2`) tilts with damped `3`-frame slosh lag behind torso acceleration. `_weaponTipBucket` socket sits on the forward pouring rim.
3. **Atomic Stance-Swap Gear Sync:**
   - Driven by `TeamChamp.buffs` tag `kit:stance:bucket` / `W (Switch Gear)` event. At midpoint `p = 0.50` of the `0.32 s` `Mop_Switch` 360-deg spin, `Tool_Mop.visible` and `Tool_Bucket.visible` invert atomically while `sockets.weapon_tip` swaps reference between `_weaponTipMop` and `_weaponTipBucket` with zero frame gap.
4. **Dorsal Silhouette Anchor (`packRig` — Folded "Wet Floor" A-Frame Sign):**
   - Mounted diagonally across the upper back (`z = -0.32`), protruding cleanly above shoulder height in yellow `#ffe066` with a crisp dark slipping-figure icon silhouette. Always visible in both stances for instant isometric readability.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` (procedural) or `action.crossFadeFrom(prev, fadeSec, false)` (`0.10 s` combat entry / `0.16 s` idle return on `mop.glb`).

### 5.1 Ground-Pinned `IDLE` & Office-Prop Fidget
- **Archetype Posture (`A8_MOBILITY_RIDER`):** Boots strictly pinned at `y = 0.00`, `2.2 s` breathing period (`sy: +/- 0.020`).
  - *Mop Stance:* Casual diagonal lean on mop handle (`+/- 6 deg` figure-eight wrist sway with `2`-frame yarn follow-through).
  - *Bucket Stance:* Counter-balanced hip lean (`3%` shift opposite `hand_r`) hefting the heavy bucket while internal water meniscus sloshes softly (`3`-frame damped lag).
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration, `0.08 s` cancel blend):**
  - *Mop Twirl / Bucket Swirl:* In `mop` stance, executes a jaunty `180 deg` baton-style mop-handle spin and plants the ferrule back down; in `bucket` stance, swirls the bucket in a tight wrist circle testing suds foam without spilling.

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- **Walk (`70 - 259 px/s`):** Casual janitor shuffle (`freq = 6.5 + speed * 0.015`, lean `0.08 rad`, arm/leg swing `0.45 / 0.50 rad`, bob `0.04 m`); mop carried angled over right shoulder or bucket swinging slightly out from thigh.
- **Run (`260 - 419 px/s`):** Brisk night-shift hustle (`freq = 8.5 + speed * 0.016`, lean `0.18 rad`, arm/leg swing `0.86 / 0.90 rad`, bob `0.085 m`); `hand_l` pumps forward for balance.
- **Haste Sprint (`>= 420 px/s`, e.g. post-`W` `+15% MS` + haste buffs):** Forward hydroplane lean (`0.28 rad`, `sz: 1.04`), subtle soapy mist/dust ticks from `feet` on half-strides (`high`/`med` only). Teleport filter `TELEPORT_PX = 500`.
- **Secondary Spring (`omega = 14 rad/s`, `zeta = 0.72`):** Bandana knot tails, lower apron skirt, and Wet-Floor sign strap trail velocity/turn rate, clamped at `+/- 0.60 rad`.

### 5.3 `BASIC_ATTACK` (`HYBRID_MOP_BUCKET` — 3-Beat Stance-Aware Swing)
- **Duration:** `0.32 s` (scaled inversely with Attack Speed), firing `450 px` soapy water glob from active `weapon_tip`.
  - **Mop Stance (`Mop_Sweep`):** Beat A (`0.00 -> 0.28`, `35 ms` flick) pulls mop head `-22 deg` right; Beat B (`0.28 -> 0.52`) snaps low horizontal bristle flick forward (`atkRecoil -0.12 m` ranged kickback, projectile at `p = 0.36`); Beat C (`0.52 -> 1.00`) damped return.
  - **Bucket Stance (`Mop_Toss`):** Beat A pulls bucket back beside hip; Beat B heaves underhand forward tilt (`+25 deg` rim pitch) slinging a soapy glob; Beat C swings pail smoothly back to counterbalance.

### 5.4 Per-Slot `Q / W / E / R` Cast Archetypes & 5-Beat VFX Sync (Both Stances)

| Slot & Stance | Skill Name | Cast Archetype | Beat 1-2 Wind-Up & Telegraph | Beat 3 Pre-Impact Hold (`holdDip`) & Climax | Beat 4-5 Payload & Recovery | Rim & Recoil Hooks |
| --- | --- | --- | --- | --- | --- | --- |
| **Q (Mop)** | Sweep (`cone`, `delay 120 ms`) | `cast_sweep` | Low crouch (`hipsY -0.09`), `Tool_Mop` drawn wide right (`-1.20 rad` yaw) (`0-65 ms`). | `55 ms` mop-head suction crouch (`65-120 ms`), then explosive `90 deg` horizontal left-to-right bristle sweep at `t = 120 ms`. | Follow-through low stance matching squeegee wedge (`120-340 ms`), `0.16 s` recover. | `pulseRim(0xffe066, 1.5, 0.34)`, `triggerCastRecoil('q', 0.35)` |
| **Q (Bucket)** | Bucket Toss (`circle`, `delay 450 ms`) | `cast_thrust` | `Tool_Bucket` swings behind hip (`-0.45 rad` yaw), forward aim-lock along `faceYaw` (`0-90 ms`). | `65 ms` bucket release / apex hang sync, followed by crisp forward underhand lob extension (`armR -1.60 rad`, `torso +0.24 rad`). | Brief follow-through watching bucket arc hit at `t = 450 ms`; `0.14 s` settle. | `pulseRim(0x7ec8ff, 1.5, 0.34)`, `triggerCastRecoil('q', 0.40)` |
| **W (Both)** | Switch Gear (`stance`) | `STANCE_SWAP` | Knee compression (`hipsY -0.08`), active tool tucked tight to `chest` (`0-40 ms`). | `50 ms` coiled torso pause -> `360 deg` `Mop_Switch` torso spin (`0.32 s` total); at `p = 0.50`, `Tool_Mop`/`Tool_Bucket` visibility and `weapon_tip` socket flip atomically. | Lands cleanly in new stance posture with `+15% MS` forward lean (`0.14 s` settle). | `pulseRim(0x39c2ff / 0xffd23f, 1.6, 0.36)`, `triggerCastRecoil('w', 0.30)` |
| **E (Mop)** | Mop Slide (`dash`, `range 460 px`) | `cast_dash` | Forward lunge lean planting `Tool_Mop` head directly beneath `feet` like a surf-hydroplane (`0-45 ms`). | `50 ms` compression crouch -> aerodynamic hydroplane glide (`torso pitch +0.50 rad`, `sz 1.12, sy 0.92`) slicing through `<= 200 px` thin walls. | Skids upright with heel-brake rebound (`-0.10 rad`) leaving Wet-Floor puddle trail. | `pulseRim(0xbfe6ff, 1.4, 0.32)`, `triggerCastRecoil('e', 0.38)` |
| **E (Bucket)** | Soap Bubble (`circle`, `delay 700 ms`) | `cast_channel` | Dips `Tool_Bucket` rim (`hand_r`) while `hand_l` raises palm-up guiding inflating soap dome (`0-120 ms`). | Subtle levitation/charge sway synced to `80 ms` bubble apex wobble (`620-700 ms`), then crisp snap-pop gesture at `t = 700 ms`. | Smooth `0.16 s` return to idle bucket carry. | `pulseRim(0xfff0fc, 1.6, 0.40)`, `triggerCastRecoil('e', 0.36)` |
| **R (Mop)** | Mop Up (`zone`, `3500 ms`) | `cast_sweep` | Anchor foot plants hard at `feet`, `Tool_Mop` winds back `120 deg` horizontally (`0-90 ms`). | `85 ms` coiled wind-up hold -> continuous `360 deg` high-speed spin (`tw = p * 2*PI`) driving yarn cyclone. | Rhythmic counter-balanced spin pulses every `500 ms` tick; decelerates cleanly into `0.18 s` settle. | `pulseRim(0x39c2ff, 1.9, 0.46)`, `triggerCastRecoil('r', 0.45)` |
| **R (Bucket)** | Flood (`zone`, `4500 ms`) | `cast_slam` | Both hands (`hand_r` + `hand_l`) hoist `Tool_Bucket` high overhead (`armR/armL -2.55 rad`, `hipsY -0.08`) (`0-130 ms`). | `95 ms` overhead inverted dump pause -> violent downward heave (`torso pitch +0.36 rad`, `armR -> +0.80 rad`) launching tidal surge. | Held grounded heave (`0.16 s`) -> `0.18 s` push-up settle. | `pulseRim(0x00e5ff, 2.1, 0.50)`, `triggerCastRecoil('r', 0.52)` |

### 5.5 Reactive Combat States
- **`HIT_FLINCH` (`0.10 s` Additive):** `torso.rotation.x -0.14 rad`, `torso.rotation.z +/- 0.10 rad`, `headG.rotation.x +0.12 rad`; bucket slosh adds brief `2`-frame ripple without interrupting casts.
- **`CC_OVERRIDE`:** Standard `06_CHARACTER_ANIMATIONS.md` Section 6.2 curves (`cc:stun`/`cc:suppress`, `cc:airborne`, `cc:root`, `cc:charm`, `cc:fear`).
- **`RECALL` (`RECALL_MS`):** `0.00 -> 0.25 s` flips the Wet-Floor sign / bucket over and perches casually on an instant holographic stool/inverted pail; mid-loop wrings out mop yarn and checks night-shift clipboard; final `0.60 s` rises `+0.18 m` with `uRimIntensity 0.0 -> 1.85` beam ramp and `0.08 s` vanish.
- **`DEATH` (`0.65 s`):** `0.00 -> 0.18 s` slippery foot-out-from-under buckle; `0.18 -> 0.50 s` slumps flat (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`) with active mop/bucket clattering beside `hand_r`; `0.50 -> 0.65 s` suds/caution accents dim (`0.65 -> 0.0`) and `uRimIntensity` locks to `0.0`.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 3D Champion Select Showcase (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`SWAP_ANIM_S = 0.42 s`, `HERO_Y = 0.08`, `heroScale = 1.25`):** Spawns at `HERO_Y + 0.35 m` (`scale 0.72`), lands on plinth at `t = 0.18 s` with `0.14 s` knee-compression settle (`sy: 0.88 -> 1.0`) and emerald-cyan `pulseRim(0x2ecc71, 1.65, 0.42)`.
- **Turntable Fidget (`5.5 s` idle timer):** Plays Mop Twirl (`mop` stance) or Bucket Swirl (`bucket` stance) automatically.
- **Q / W / E / R Preview Poses:** Pressing `W` toggles live between `Tool_Mop` and `Tool_Bucket` right on the Champion Select turntable so players can preview both stances' `Q`, `E`, and `R` animations.
- **Lock-In Signature Salute (`LOCK_ANIM_S = 0.80 s`):** Mop spins the active tool once overhead, plants the mop ferrule (or hoists the gleaming bucket) forward with a confident head nod, synced to `pulseRim(0xf0d58a, 2.35, 0.85)` and golden outer ring surge.

### 6.2 Quality Tier LOD & Reduced Motion Rules
| Quality Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`1,080 tris` stored / `<= 910` active), full scalloped mop yarn, bucket meniscus & Wet-Floor sign | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` | 2nd-order bandana/apron spring + bucket slosh + fidgets; `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`1,080 tris` stored) | 3-role PBR + IBL + `bs-champ-rim-v1` | 1st-order damped spring + fidgets; `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`580 tris` <= `650` A8 cap; simplified cone yarn bell, low-seg bucket, flat sign board) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Secondary springs & slosh disabled (rigidly parented); `castShadow = false` |

- **Reduced Motion (`setReducedMotion(true)`):** Clamps idle breathing/fidget amplitude to `0.35x`, disables spring overshoot, disables `HIT_FLINCH` head kick, and disables sprint dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
- [ ] **Unlit Black-Fill Silhouette Test (18-Unit Zoom, 55-deg Pitch):** Pure black override clearly identifies Mop (bandana tails + rear A-frame Wet-Floor sign + oversized mop OR bucket), unmistakable from every other mage and `A8` specialist.
- [ ] **6-Socket & Dual-Stance Parity:** Toggling `W` (`mop` <-> `bucket`) atomically swaps `Tool_Mop`/`Tool_Bucket` visibility and remaps `weapon_tip` between `_weaponTipMop` and `_weaponTipBucket` across both `mop.glb` and `ProcRig` fallback.
- [ ] **Zero Idle Bloom Discipline:** Under `UnrealBloomPass(threshold: 1.06)`, idle cyan meniscus & sign gloss (`0.65`) produce zero bloom halo; bloom fires strictly on `Q`/`W`/`E`/`R` climax windows (`> 1.15`).
- [ ] **Zero Per-Frame Allocations & Ground Pinning:** Zero allocations in `evaluatePose`; galoshes remain within `y in [-0.02, 0.03]` across `IDLE`, `LOCOMOTION`, `cc:root`, and `RECALL` with `maxDeltaAngle <= 0.45 rad/frame`.
- [ ] **Programmer-Office Theme Lock:** Night-shift office janitor theme (apron, bandana, Wet-Floor sign, industrial mop & galvanized bucket) preserved with zero fantasy water-mage robes or raw emojis.
