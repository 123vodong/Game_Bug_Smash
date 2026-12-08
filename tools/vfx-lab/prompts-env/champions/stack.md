# Stack (`stack`) — 3D Champion Model, PBR Material & Animation Brief

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Art Direction:** [`../00_MASTER_3D_ART_DIRECTION.md`](../00_MASTER_3D_ART_DIRECTION.md)  
**Silhouette Matrix:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/stack.md`](../../prompts/stack.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `stack` / **Stack** — *the Backend Tank* |
| **Role / Lane** | `Tank` / `top` |
| **Attack Type / Range** | `melee` / `125 px` (`1.25` world units at `S = 0.01`) |
| **Primary Color & Look Palette** | `colorHex: #7ed957`; `look`: `outfit: armor`, `hat: hardhat`, `prop: database`, `palette: [0x3b7a2a, 0x7ed957]` |
| **Locked Archetype & Base Frame** | `A1_BULWARK` (`H: 2.18 / ShW: 1.38 / WaistW: 0.86 / HipY: 0.74 / ShY: 1.68 / NeckY: 1.88`) |
| **Final Scale Multiplier `[H, W]`** | `[1.12, 1.18]` (applied on top of `CHAMP_SCALE = 0.72`; feet grounded at `y = 0.00`, front facing `+Z`) |
| **Legacy Silhouette Retired** | KayKit `Knight` medieval plate armor, broadsword, and kite shield (`rig: 'Knight', '1H_Sword', 'Rectangle_Shield'`) |

### Isometric Silhouette Read (18-Unit Camera Zoom, 55-deg Pitch, FOV 32 deg)
Stack dominates the isometric camera as an immovable **yellow ribbed safety hardhat** above **broad chamfered server-plate pauldrons**, carrying a towering **3-tier stacked SQL database cylinder maul** in the right hand, a wide **brushed-steel server-rack louver shield** in the left hand, and **twin vertical RAID drive canisters** bolted across the upper back. Unmistakably reads as a heavy backend infrastructure engineer even in pure black silhouette.

### Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)

| Socket Name | Rig Node Path | Authoring Local Offset (`units`) | Primary VFX Consumers ([`../../prompts/stack.md`](../../prompts/stack.md)) |
| --- | --- | --- | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh -> tip` | `(0.00, +0.78, 0.00)` at top database platter (`+PI/2` X on `handslot.r` projects `+0.78` along `+Z`; fallback `(0, 0, 0.55)`) | `AA` SQL bracket-cleave blade arc, `Q` SQL Hook foreign-key trident launch & chain reel, `E` Portal Pair ground plant |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.58, 0.08)` | `Q` catenary chain winch tension anchor, Beat 1 maul brace recoil |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.56, 0.12)` | Centers brushed-steel server-rack louver shield, `W` RBAC cupola trigger, `R` deadlock slam brace |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.50, 0.12)` (`shY - 0.18`) | `W` Access Control RBAC badge cupola core, reactive Fresnel rim pulse (`pulseRim`) |
| `head` | `torso -> headG -> head` | `(0.00, 2.04, 0.00)` (`neckY + 0.16`) | Hardhat warning strobe pulse during `R` Database Lock hydraulic clamp |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | Ground-pinned wide tank stance (`x = +/- 0.28`), `W` floor contact seam, `R` 4-monolith vise impact origin |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly in plain ES-module Three.js r160 (`src/three/units/proc.js` + `src/three/units/gear.js`) with zero raw un-beveled cubes. Sub-parts per articulated limb merge via `mergeGeometries([matteGeo, metalGeo, accentGeo], true)` into one cached multi-group `BufferGeometry` per `champId`, with smooth `computeVertexNormals()` and baked vertical vertex-AO darkening (`0.72` at boot cuff/underarm to `1.00` at hardhat crown and pauldron ridges).

| Rig Node / Limb Group | Plain-JS Three.js r160 Primitives (Zero Raw Boxes) | Material Groups | LOD0 Tris (`high`/`med`) | LOD1 Tris (`low`) |
| --- | --- | --- | :---: | :---: |
| `torso` | Wide chamfered trapezoid server-chassis chest (`ExtrudeGeometry` bevel) + dual angled server-plate shoulder pauldrons (`ExtrudeGeometry`) + thick utility tool belt with steel buckle | `matte`, `metal`, `accent` | `196` | `108` |
| `packRig` (Back RAID Rack) | Twin vertical 10-seg `CylinderGeometry` RAID drive canisters mounted on chamfered steel backplate with recessed emerald/amber activity LED bars | `matte`, `metal`, `accent` | `96` | `48` |
| `head` (`headG`) | Sculpted stout jaw/neck `LatheGeometry` + iconic 12-seg `LatheGeometry` yellow safety hardhat with extruded central top ridge and front brim visor | `matte`, `metal`, `accent` | `144` | `78` |
| `armL` + `armR` (`forearmL`/`R`) | Heavy tapered 8-seg `CylinderGeometry` reinforced utility sleeves + chamfered bracer cuffs + rugged gloved fists | `matte`, `metal` | `124` | `72` |
| `legL` + `legR` (Articulated Knee) | Planted wide-stance (`x = +/- 0.28`) tapered slate utility trousers + heavy steel-toe pillar work boots (`ExtrudeGeometry` bevel toe caps) | `matte`, `metal` | `116` | `66` |
| `propMesh` (`hand_r` Maul + `hand_l` Shield) | `hand_r`: Brushed steel shaft + 3 stacked 10-seg beveled `CylinderGeometry` SQL database platters with emerald ring channels + coiled winch hook collar (`+0.78`). `hand_l`: Beveled `ExtrudeGeometry` server-rack door shield with 4 angled louver slats and glowing RBAC status strip | `matte`, `metal`, `accent` | `204` | `98` |
| **Total per Champion** | **7 articulated rig nodes sharing 3 pooled PBR material roles** | **3 slots (`<= 3` draw calls)** | **`880 tris`** (`<= 900` cap) | **`470 tris`** (`<= 480` cap) |

- **Draw Call Budget:** `<= 3` draw calls on `high`/`med` (`bs-champ-rim-v1` shared shader); `1` draw call on `low` (`lite: true` single merged vertex-color `MeshStandardMaterial`).
- **Baked Vertex AO Range:** `0.72` beneath pauldrons, belt underside, and inner boots up to `1.00` on hardhat ridge, platter rims, and shield top bezel.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Strict selective bloom discipline (`UnrealBloomPass` `threshold: 1.06`): idle emissive stays `< 0.90` for crisp silhouette readability, pulsing `> 1.15` strictly during ability casts and stance switches.

| Material Slot | Role & Surface Coverage | Base Hex | `roughness` | `metalness` | `envMapIntensity` | Emissive / HDR Rule |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Deep forest-slate utility armor/trousers (`#3B7A2A`, `#263238`), yellow safety hardhat (`#FFD23F`), rubber boot soles & maul grip (`#1E2428`) | `#3B7A2A`, `#263238`, `#FFD23F` (vertex colors) | `0.84` | `0.00` | `0.35` | `0x000000` idle; vertical vertex-AO (`0.72 - 1.00`) baked during build |
| **Mat 1 (`metal`)** | Machined steel 3-tier database platters, server-rack louver shield body, pauldron trim, steel-toe boot caps, RAID rack rails, winch collar | `#9AB0BD` | `0.34` | `0.86` | `0.85` | `0x000000` idle; high specular contrast carves stacked platters and louvers under 55-deg key light |
| **Mat 2 (`accent`)** | Dorsal RAID status LEDs, database platter ring seams, shield RBAC permission bar, hardhat micro-strobe | `#7ED957` (`open` default), `#FFD23F` (`allies` stance) | `0.14` | `0.12` | `1.00` | **Idle:** `0.70` linear (`< 0.90`, zero idle bloom). **Active Cast / Stance:** `1.60` on `W` toggle, `2.10` on `Q` hook lock and `R` deadlock slam (`> 1.15`) |

### Reactive Fresnel Rim Contract (`patchChampRim`, Cache Key `bs-champ-rim-v1`)
- **Idle State:** `uRimIntensity = 0.0`, Fresnel exponent `2.6`.
- **Stance Persistence Tint (`_stanceCol`):** Shifts `Mat 2 (accent)` LED color between emerald `#7ED957` (`kit:stance:open`) and amber `#FFD23F` (`kit:stance:allies`) while keeping idle emissive `<= 0.75` (`< 0.90`).
- **Hit Flinch Flash:** `flashT = 0.14 s` additive steel-white flash, cleanly restoring stance LED state.
- **Skill Cast Pulses (Synced to VFX Brief):**
  - `AA`: `pulseRim(0x7ed957, 0.85, 0.18)`
  - `Q` (`SQL Hook`): `pulseRim(0x7ed957, 1.50, 0.34)`
  - `W` (`Access Control` stance swap): `pulseRim(0xb7f27a, 1.35, 0.30)` (`open`) / `pulseRim(0xffd23f, 1.35, 0.30)` (`allies`)
  - `E` (`Portal Pair`): `pulseRim(0x39c2ff, 1.60, 0.38)`
  - `R` (`Database Lock`): `pulseRim(0x55ff55, 1.80, 0.55)`

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` — 3-Tier Stacked SQL Database Maul):**
   - Heavy cylindrical steel handle topped by **three stacked beveled database cylinder platters** separated by recessed `#7ED957` query-activity LED rings, plus a compact coiled metallic winch collar at the base of the top platter for `Q` (`SQL Hook`). `sockets.weapon_tip` sits at `(0.00, +0.78, 0.00)` on the apex platter rim.
2. **Off-Hand Tool (`hand_l` — Server-Rack Louver Shield):**
   - Rectangular chamfered brushed-steel server-cabinet door (`0.48 x 0.66 x 0.08`) featuring 4 angled ventilation louvers, a yellow-and-black corner caution trim, and a central illuminated RBAC access-control strip. Centered on `hand_l` to anchor `W` Access Control cupola domes.
3. **Dorsal / Overhead Silhouette Anchor (Yellow Hardhat + Twin RAID Canisters):**
   - **Hardhat:** Bright safety-yellow dome (`#FFD23F`) with an unmistakable raised center ridge and front bill separating Stack cleanly from `guard` (peaked navy cap), `lex` (pinstripe suit), `ledger` (green eyeshade visor), and `roadmap` (bare head + whiteboard).
   - **Twin RAID Canisters (`packRig`):** Two upright vertical cylindrical storage pods (`z = -0.34`) strapped behind the broad server pauldrons with twin vertical LED activity columns.
4. **Live Stance Visual Swap (`kit:stance:open` <-> `kit:stance:allies`):**
   - **`open` Stance:** Shield louver mesh rotates open (`0 deg` neutral angle), shield RBAC strip and dorsal RAID LEDs emit `#7ED957` emerald (`0.70` linear).
   - **`allies` Stance:** Shield louver slats snap locked (`+90 deg` fortify turn during `W` flourish), shield RBAC strip and dorsal RAID LEDs shift to `#FFD23F` amber (`0.72` linear), visually matching active `E` Portal Pair permissions.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Driven by deterministic pure-evaluation `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/idle recovery).

### 5.1 Ground-Pinned `IDLE` & Signature Office-Prop Fidget
- **Idle Posture (`A1_BULWARK`):** Period `3.0 s`, squash `sy: +/- 0.015`, `phase0 = (hash('stack') % 628) * 0.01`. Wide planted feet (`x = +/- 0.28`) strictly pinned at `y = 0.00`, proud upright chest (`pitch -0.04 rad`), server-rack shield braced forward at ready angle, slow lateral weight rock (`+/- 0.03 m`). Dorsal RAID canisters remain heavy and steady while shoulder pauldrons rise subtly on inhale.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.8 s` duration, cancels in `0.08 s`):** Stack hefts the 3-tier database maul firmly twice against the rim of his steel louver shield (`t = 0.55 s`, `1.00 s`) with an authoritative shoulder settle and brief emerald RAID LED blink (`0.70 -> 0.86`).

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- Driven by smoothed horizontal speed (`TELEPORT_PX = 500` filter prevents phantom burst after `E` Portal Pair teleport; hysteresis `start > 70 px/s`, `stop < 25 px/s`):
  - **Walk (`70 - 259 px/s`):** Heavy deliberate stride (`6.5 + speed * 0.015 rad/s`), torso lean `+0.07 rad`, arm/leg swing `0.42 / 0.48 rad`, CoM bob `0.04 m`, shield held forward across left torso.
  - **Run (`260 - 419 px/s`):** Driving juggernaut charge (`8.5 + speed * 0.016 rad/s`), torso lean `+0.17 rad`, arm/leg swing `0.85 / 0.88 rad`, articulated knee lift (`max(0, -cos(ph)) * 0.72`), CoM bob `0.085 m`, heavy maul swung low at right flank.
  - **Haste Sprint (`>= 420 px/s`):** Full bulldozer rush (`12.5 + min(speed, 700) * 0.012 rad/s`), lean `+0.28 rad`, shield rammed forward, boot dust puffs spawned at `feet` every half-stride (`high`/`med` only).
- **Secondary Spring Physics:** Heavy utility belt clasp and coiled winch hook loop integrate a damped spring (`omega = 14 rad/s`, `zeta = 0.72`, clamped `+/- 0.45 rad`) responding to heavy footfall deceleration.

### 5.3 `BASIC_ATTACK` (`MELEE_CLEAVE` 3-Beat Curve)
Duration `0.36 s` (scaled inversely with Attack Speed):
1. **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`, `0 - 40 ms` brace sync):** Torso coils wide right (`yaw +0.42 rad`), heavy database maul cocks back over right shoulder (`+115 deg` windup), `weapon_tip` aligns for emerald SQL bracket-cleave glint.
2. **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`, damage at `p = 0.36`):** Explosive diagonal chop across `+Z` (`+115 deg -> -65 deg` torso twist) with slight forward lunge (`atkRecoil = +0.22`) and `0.03 s` weapon-apex impact hold.
3. **Beat C — Follow-Through Settle (`p: 0.52 -> 1.00`, `easeInOutSine`):** Heavy downward follow-through dip recovers smoothly back into wide guard stance.

### 5.4 Per-Slot `Q / W / E / R` Cast Archetypes & 5-Beat VFX Sync

| Slot | Skill Name | Cast Archetype | Beat 1-2 Windup & Telegraph Pose | Beat 3 `holdDip` & Climax Sync ([`../../prompts/stack.md`](../../prompts/stack.md)) | Beat 4-5 Recovery + Rim & Recoil Hook |
| :---: | --- | --- | --- | --- | --- |
| `Q` | **SQL Hook** (`projectile`, pull) | `cast_thrust` | Back-foot anchor, torso coils `-0.45 rad` yaw (`0 - 50 ms`), database maul pulls back to hip while query corridor flashes along `(dx, dy)`. | `65 ms` reel tension click on hit: maul snaps dead-forward (`armR -1.65 rad`, `prop pz +0.28`, `2.1x` platter HDR), then yanks torso backward (`pitch -0.18 rad`) as catenary chain reels enemy `680 px` inward. | Braced tug follow-through (`0.22 s`) into `0.14 s` settle. `pulseRim(0x7ed957, 1.5, 0.34)`, `triggerCastRecoil('q', 0.65)`. |
| `W` | **Access Control** (`stance`) | `STANCE_SWAP` (`0.32 s`) | Left arm raises steel louver shield squarely across `chest` (`0 - 35 ms`), hexagonal permission bezel snaps at `feet`. | `50 ms` louver shutter snap at midpoint `p = 0.50`: shield rotates `+90 deg` snap-click, RAID/shield LEDs flip `#7ED957` (`open`) <-> `#FFD23F` (`allies`) (`1.6x` HDR pulse) as RBAC cupola wraps `chest`. | Solid guard plant (`0.14 s`). `pulseRim(stanceCol, 1.35, 0.30)`, `triggerCastRecoil('w', 0.30)`. |
| `E` | **Portal Pair** (`place`, recast) | `cast_slam` | Knee dip (`hipsY -0.08`, `0 - 40 ms`), maul hoists mid-high (`armR -2.1 rad`) tracking target portal coordinate (`40 - 80 ms`). | `60 ms` aperture iris dilation (`holdDip`): crisp downward plant of database maul (`armR -> +0.75 rad`, `torso pitch +0.30 rad`) anchoring Portal A or Portal B gateway arch. | Upright recovery (`0.16 s`) ready for 6 s recast. `pulseRim(0x39c2ff, 1.6, 0.38)`, `triggerCastRecoil('e', 0.40)`. |
| `R` | **Database Lock** (`circle`, `delay: 0`) | `cast_slam` | Compressed instant-cast deep crouch (`hipsY -0.12`, `0 - 45 ms`), both database maul (`armR -2.7 rad`) and steel shield (`armL -1.4 rad`) hoist skyward. | `85 ms` hydraulic lock clunk (`holdDip`): violent two-handed ground smash (`armR -> +0.85 rad`, `torso pitch +0.38 rad`, `2.1x` RAID/platter HDR + hardhat strobe) as 4 SQL monolith slabs clamp `350 px` and launch the row-lift piston. | Held grounded slam crouch (`0.18 s`) during monolith eruption, heavy `0.18 s` push-up rise. `pulseRim(0x55ff55, 1.8, 0.55)`, `triggerCastRecoil('r', 0.90)`. |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `STANCE_SWAP`, `DEATH`)
- **`HIT_FLINCH` (`0.10 s` Additive):** Heavy-armored dampened kickback (`torso.rotation.x -0.11 rad`, `torso.rotation.z +/- 0.08 rad`, `headG.rotation.x +0.10 rad`); never interrupts stride or `R` slam.
- **`CC_OVERRIDE` (`0.10 s` cross-fade):**
  - `cc:stun` / `cc:suppress`: Hunched `+0.28 rad`, heavy maul and shield drooping `+0.35 rad`, dizzy hardhat wobble (`sin(t * 20) * 0.22`), knees buckled `hipsY -0.07`.
  - `cc:airborne`: Tracks knockup parabola, tucked limbs (`legs -0.75 rad`, `arms -1.35 rad`), heavy `2.4 rad/s` tumble, `0.12 s` landing squash (`sy: 0.84, sx/sz: 1.12`).
  - `cc:root`: Wide boots locked at `y = 0.00`, torso leaning `+0.26 rad` forward straining with `4.5 Hz` shoulder tug.
  - `cc:charm`: Upright drift (`hipsY +0.06`), shield lowered loosely, dreamy head tilt `+0.20 rad`.
  - `cc:fear`: Arms-up flail (`-2.4 +/- sin(t * 28) * 0.35 rad`), backward glance, double-cadence heavy steps.
- **`RECALL` (`RECALL_MS`):** `0.00 -> 0.25 s` drops cleanly into a grounded one-knee stance resting shield vertical on the floor; middle loop checks server-rack status dials on the shield back while tapping the database maul steadily; final `0.60 s` rises `+0.18 m` with `uRimIntensity` `0.0 -> 1.85` and `0.08 s` upload vanish.
- **`STANCE_SWAP` (`0.32 s`):** Dedicated `+90 deg` louver-shield snap rotation with emerald/amber LED switch at `p = 0.50`, overriding locomotion upper-body cleanly without halting movement.
- **`DEATH` (`0.65 s`):** `0.00 -> 0.18 s` heavy knee buckle (`hipsY -0.18`), chest snaps back `-0.25 rad`; `0.18 -> 0.50 s` crashes flat onto back/side (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`); `0.50 -> 0.65 s` maul and shield clatter flat, `Mat 2 (accent)` RAID canisters and shield LED bar flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) and power down; `uRimIntensity = 0.0`.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 3D Champion Select Showcase Hooks (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`SWAP_ANIM_S = 0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`heroScale = 1.25`, `scale 0.72` `easeOutBack`), impacts hexagonal plinth at `t = 0.18 s` with heavy `0.14 s` knee-compression settle (`sy: 0.88 -> 1.0`), plinth dust ring pulse, and `pulseRim(0x7ed957, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval when `!dragging && lockT <= 0`):** Calls `champView.triggerFidget()` playing the two-tap database-maul-on-shield inspection heft.
- **Q / W / E / R Skill Preview (`triggerPose(slotName)`):** Plays `cast_thrust` (`Q`), `STANCE_SWAP` (`W` toggling emerald/amber LEDs live), or `cast_slam` (`E`/`R`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0x7ed957, 1.65, 0.48)`.
- **Lock-In Signature Salute (`LOCK_ANIM_S = 0.80 s`):** `0.75 s` authoritative database-maul ground slam + steel rack-shield forward plant synced to `pulseRim(0xf0d58a, 2.35, 0.85)` and golden outer calibration ring surge.

### 6.2 Quality Tier LOD & Reduced Motion Contract
| Quality Tier | Geometry & Tris | Materials & Rim | Secondary Motion | Shadows |
| --- | --- | --- | --- | --- |
| **`high`** | Sculpted LOD0 (`880 tris`) | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full spring belt/winch + shield louver animation + fidgets + sprint dust | `castShadow = true` (`2048`) |
| **`med`** | Sculpted LOD0 (`880 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | Simplified 1st-order damp + fidgets | `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`470 tris`, louver slats & winch collar simplified) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Disabled (rigidly parented) | `castShadow = false` |

- **Reduced Motion (`setReducedMotion(true)`):** Clamps idle breathing/fidget amplitude to `0.35x`, disables spring overshoot, hit-flinch head kick, and sprint boot dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
1. **Unlit Black-Fill Silhouette Test (18-Unit Zoom, 55-deg Pitch):** Pure black override confirms Stack's ribbed hardhat + broad server pauldrons + 3-tier database maul + steel rack shield + twin dorsal RAID canisters read immediately distinct from `guard`, `lex`, `ledger`, and `roadmap`.
2. **6-Socket Alignment Verification:** Trigger `AA`, `Q`, `W`, `E`, `R` in VFX Practice Ground and verify `weapon_tip` (`+0.78`) fires `Q` foreign-key trident & `AA` cleave, `hand_l` centers `W` RBAC cupola, and `feet` pins cleanly at `y = 0.00` during `R` monolith slam.
3. **Zero Idle Bloom Gate:** Confirm `Mat 2 (accent)` RAID LEDs and shield strip stay at `0.70` linear (`< 0.90`, zero idle halo under `threshold: 1.06`) in both `open` and `allies` stances, blooming strictly on active casts (`1.60 - 2.10`).
4. **Zero-Allocation & Smooth Blend Check:** `evaluatePose(state, dt, t)` performs `0` heap allocations per frame, supports deterministic `evaluatePose(state, 0, fixedT)` scrubbing, and keeps `maxDeltaAngle <= 0.45 rad/frame` across `Idle -> Run -> W Stance -> Q -> R`.
5. **Programmer-Office Theme Lock:** Confirm zero medieval plate pauldrons, broadswords, or fantasy shields remain; every form reads as heavy backend database/server-rack infrastructure.
