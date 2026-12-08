# Ops (`ops`) — 3D Champion Model, PBR Material & Animation Brief

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Art Direction:** [`../00_MASTER_3D_ART_DIRECTION.md`](../00_MASTER_3D_ART_DIRECTION.md)  
**Silhouette Matrix:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/ops.md`](../../prompts/ops.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `ops` / **Ops** — *the DevOps Medic* |
| **Role / Lane** | `Support` / `support` |
| **Attack Type / Range** | `ranged` / `450 px` (`4.50` world units at `S = 0.01`) |
| **Primary Color & Look Palette** | `colorHex: #ffd23f`; `look`: `outfit: vest`, `hat: headlamp`, `prop: wrench`, `palette: [0xffd23f, 0x333333]` |
| **Locked Archetype & Base Frame** | `A6_PACK_SUPPORT` (`H: 1.92 / ShW: 0.94 / WaistW: 0.66 / HipY: 0.78 / ShY: 1.48 / NeckY: 1.66`) |
| **Final Scale Multiplier `[H, W]`** | `[1.06, 1.08]` (applied on top of `CHAMP_SCALE = 0.72`; feet grounded at `y = 0.00`, front facing `+Z`) |
| **Legacy Silhouette Retired** | Generic un-beveled `ProcRig` `P:robot` cube torso and primitive spheres (`rig: 'P:robot', null, null`) |

### Isometric Silhouette Read (18-Unit Camera Zoom, 55-deg Pitch, FOV 32 deg)
Ops reads unmistakably from overhead as a **compact field-engineer silhouette dominated by a bulky dual-tank YAML Med-Server Backpack** (`packRig` with whip antenna and coiled umbilical hose) protruding behind a **high-visibility safety-yellow vest**, topped by a **glowing miner headlamp strap** and flanked by a **heavy chrome pipe-wrench telemetry emitter** in the right hand and a **fiber-optic patch coupler** in the left hand.

### Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)

| Socket Name | Rig Node Path | Authoring Local Offset (`units`) | Primary VFX Consumers ([`../../prompts/ops.md`](../../prompts/ops.md)) |
| --- | --- | --- | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh -> tip` | `(0.00, +0.56, 0.00)` at wrench jaw telemetry emitter (`+PI/2` X on `handslot.r` projects `+0.56` along `+Z`; fallback `(0, 0, 0.48)`) | `AA` 200-OK telemetry packet dart launch, `Q` Health Check radar-scan relay, `W` Hotfix Tether jack emitter |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.50, 0.06)` | Beat 1 beacon charge, `triggerCastRecoil` wrench kick |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.50, 0.06)` | Fiber-optic patch coupler grip, `E` Hot Swap dual-rail trigger, `R` cluster switch gesture |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.30, 0.09)` (`shY - 0.18`; `packRig` dorsal pivot `(0.00, 1.24, -0.34)`) | `W` fiber-optic catenary jumper cable port, `E` position-swap afterimage core, `pulseRim` Fresnel flash |
| `head` | `torso -> headG -> head` | `(0.00, 1.80, 0.02)` (`neckY + 0.14`) | Headlamp diagnostic sonar chirp (`Q`), alternating blue-green cluster strobe (`R`) |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | Ground-pinned field-medic stance, `R` dual counter-rotating blue-green wave origin |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly in plain ES-module Three.js r160 (`src/three/units/proc.js` + `src/three/units/gear.js`) with zero raw un-beveled cubes. Sub-parts per articulated limb merge via `mergeGeometries([matteGeo, metalGeo, accentGeo], true)` into a single cached multi-group `BufferGeometry` per `champId`, with smooth `computeVertexNormals()` and baked vertical vertex-AO darkening (`0.72` at vest hem/under-pack to `1.00` at headlamp rim and shoulder harness).

| Rig Node / Limb Group | Plain-JS Three.js r160 Primitives (Zero Raw Boxes) | Material Groups | LOD0 Tris (`high`/`med`) | LOD1 Tris (`low`) |
| --- | --- | --- | :---: | :---: |
| `torso` | 10-seg `LatheGeometry` compact coveralls torso + beveled `ExtrudeGeometry` hi-vis safety vest with dual diagonal reflective stripe bands + shoulder backpack harness straps | `matte`, `metal`, `accent` | `172` | `94` |
| `packRig` (Secondary Spring) | Sculpted dual-rail **YAML Med-Server Backpack** (`z = -0.34`): chamfered `ExtrudeGeometry` field server casing + twin vertical 8-seg pressure/battery tanks + tapered whip telemetry antenna (`+0.52` height) + curved `TubeGeometry` coiled umbilical hose + blue-green status LED bar | `matte`, `metal`, `accent` | `188` | `92` |
| `head` (`headG`) | 10-seg sculpted `LatheGeometry` head + snug charcoal knit tech-cap + elastic headlamp band (`TorusGeometry` arc) + beveled chrome headlamp housing and warm optic lens | `matte`, `metal`, `accent` | `142` | `78` |
| `armL` + `armR` (`forearmL`/`R`) | Tapered 8-seg `CylinderGeometry` rolled-cuff dark coveralls sleeves + padded utility work gloves | `matte`, `metal` | `110` | `64` |
| `legL` + `legR` (Articulated Knee) | Tapered charcoal field coveralls trousers + beveled heavy rubber-tread technician work boots (`ExtrudeGeometry`) | `matte`, `metal` | `112` | `64` |
| `propMesh` (`hand_r` Wrench + `hand_l` Coupler) | `hand_r`: Heavy beveled `ExtrudeGeometry` chrome pipe-wrench body + serrated jaw telemetry emitter (`+0.56`). `hand_l`: Machined cylindrical fiber-optic patch coupler plug with twin glowing cyan ferrule pins | `matte`, `metal`, `accent` | `148` | `76` |
| **Total per Champion** | **7 articulated rig nodes sharing 3 pooled PBR material roles** | **3 slots (`<= 3` draw calls)** | **`872 tris`** (`<= 900` cap) | **`468 tris`** (`<= 480` cap) |

- **Draw Call Budget:** `<= 3` draw calls on `high`/`med` (`bs-champ-rim-v1`); `1` draw call on `low` (`lite: true`).
- **Baked Vertex AO Range:** `0.72` under dorsal server pack, inner legs, and vest hem up to `1.00` on headlamp bevel, vest shoulders, and top of server rack pack.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Strict selective bloom discipline (`UnrealBloomPass` `threshold: 1.06`): idle emissive stays `< 0.90` with zero resting bloom halo, spiking `> 1.15` strictly during cast climaxes.

| Material Slot | Role & Surface Coverage | Base Hex | `roughness` | `metalness` | `envMapIntensity` | Emissive / HDR Rule |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Hi-vis safety yellow vest (`#FFD23F`), dark charcoal coveralls & gloves (`#333333`), knit cap (`#23272E`), rubber boot soles & backpack bumper | `#FFD23F`, `#333333`, `#23272E` (vertex colors) | `0.84` | `0.00` | `0.35` | `0x000000` idle; vertical vertex-AO (`0.72 - 1.00`) baked during geometry build |
| **Mat 1 (`metal`)** | Heavy chrome pipe wrench, YAML med-server pack aluminum frame, whip antenna mast, headlamp bezel, vest reflective buckle clips, patch coupler body | `#B8C2CC` | `0.30` | `0.85` | `0.85` | `0x000000` idle; bright metallic specular separation on wrench jaw and server rails |
| **Mat 2 (`accent`)** | Miner headlamp lens (`#FFF3A0`), dorsal blue-green LED bar (`#39C2FF` / `#7ED957`), wrench emitter diode, left-hand fiber ferrule tips | `#FFF3A0` (headlamp), `#39C2FF` (pack LED) | `0.12` | `0.10` | `1.00` | **Idle:** `0.75` linear (`< 0.90`, zero idle bloom). **Active Cast:** `1.65` on `Q`/`W`/`E`, `2.10` alternating cobalt/emerald strobe on `R` (`> 1.15`) |

### Reactive Fresnel Rim Contract (`patchChampRim`, Cache Key `bs-champ-rim-v1`)
- **Idle State:** `uRimIntensity = 0.0`, Fresnel exponent `2.6`.
- **Hover / Selection Highlight:** `_hoverCol = 0xffd23f`, `uRimIntensity = 0.45`.
- **Hit Flinch Flash:** `flashT = 0.14 s` additive amber-white flash, restoring cleanly afterward.
- **Skill Cast Pulses (Synced to VFX Brief):**
  - `AA`: `pulseRim(0xffd23f, 0.80, 0.14)`
  - `Q` (`Health Check`): `pulseRim(0xffd23f, 1.50, 0.35)`
  - `W` (`Hotfix Tether`): `pulseRim(0x7ed957, 1.50, 0.34)`
  - `E` (`Hot Swap`): `pulseRim(0x7ec8ff, 1.40, 0.32)`
  - `R` (`Blue-Green Deploy`): `pulseRim(0x39c2ff, 2.10, 0.65)`

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` — Heavy Chrome Pipe-Wrench Telemetry Emitter):**
   - Chunky machined chrome plumber/server-rack pipe wrench (`#B8C2CC`) fitted with a recessed amber telemetry emitter diode nested between the wrench jaws (`sockets.weapon_tip` at `(0.00, +0.56, 0.00)`). Fires `AA` 200-OK telemetry darts and projects `Q` radar-scan telemetry uplinks.
2. **Off-Hand Tool (`hand_l` — Plug-In Fiber-Optic Patch Coupler):**
   - Brushed aluminum cylindrical fiber-optic jack grip trailing a short looped patch cable into the chest harness, capped with dual cyan-green glowing ferrule pins. Raises during `E` (`Hot Swap`) and plugs toward allies on `W` (`Hotfix Tether`).
3. **Dorsal Silhouette Anchor (`packRig` — Dual-Tank YAML Med-Server Backpack + Headlamp):**
   - Large chamfered rear pack (`0.54 x 0.62 x 0.32` at `z = -0.34`) combining a miniature 2U server blade chassis, twin side-mounted battery/coolant cylinders, a coiled umbilical tether hose, and a tall right-side whip antenna (`+0.52` above shoulders) that makes Ops instantly distinct from `hr` (leather folio), `barista` (copper coffee boiler), `ticket` (printer stack), and `aide` (calendar/thermos caddy).
   - Forehead headlamp lens provides an unmistakable warm overhead pinpoint landmark at 18-unit zoom.
4. **Live Kit / Buff Visual Indicators:**
   - **Active `W` Tether:** Coiled umbilical hose port on `packRig` and `chest` pulses emerald `#7ED957` (`1.35` linear) every `500 ms` heal tick; shifts warning-amber when ally distance approaches `720 - 850 px` break range.
   - **Active `R` Blue-Green Deploy (`3000 ms`):** Headlamp lens and dorsal server LED bar alternate crisp cobalt `#39C2FF` and emerald `#7ED957` deployment pulses (`2.10` climax -> `1.30` standby) until failover window closes.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Driven by deterministic pure-evaluation `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/idle recovery).

### 5.1 Ground-Pinned `IDLE` & Signature Office-Prop Fidget
- **Idle Posture (`A6_PACK_SUPPORT`):** Period `2.5 s`, squash `sy: +/- 0.020`, `phase0 = (hash('ops') % 628) * 0.01`. Feet strictly pinned at `y = 0.00`, slightly forward counter-balanced torso posture offsetting the heavy YAML med-server backpack, cheerful attentive head tilt (`+/- 0.08 rad`) scanning the lane with the headlamp, hands ready on wrench and fiber coupler. `packRig` settles with `2`-frame weight lag; whip antenna sways at `1.4 Hz`.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration, cancels in `0.08 s`):** Ops executes a crisp `360 deg` forward wrist-flip spin of the chrome pipe wrench (`t = 0.25 -> 0.85 s`), catches it with a confident elbow tuck, and triggers a quick green diagnostic blink on the backpack LED bar (`0.75 -> 0.88`).

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- Driven by smoothed horizontal speed (`TELEPORT_PX = 500` filter prevents phantom burst after `E` Hot Swap teleport; hysteresis `start > 70 px/s`, `stop < 25 px/s`):
  - **Walk (`70 - 259 px/s`):** Energetic technician stride (`6.5 + speed * 0.015 rad/s`), torso lean `+0.10 rad` counter-balancing `packRig`, arm/leg swing `0.45 / 0.50 rad`, CoM bob `0.04 m`.
  - **Run (`260 - 419 px/s`):** Urgent on-call jog (`8.5 + speed * 0.016 rad/s`), torso lean `+0.20 rad`, arm/leg swing `0.88 / 0.90 rad`, articulated knee lift (`max(0, -cos(ph)) * 0.72`), CoM bob `0.085 m`.
  - **Haste Sprint (`>= 420 px/s`, e.g., `E` Hot Swap `+30%` MS):** Forward sprint (`12.5 + min(speed, 700) * 0.012 rad/s`), lean `+0.30 rad`, `0.04` forward Z-stretch, boot dust puffs at `feet` every half-stride (`high`/`med` only).
- **Secondary Spring Physics:** `packRig` and whip antenna integrate a 2nd-order damped spring (`omega = 14 rad/s`, `zeta = 0.72`, clamped `+/- 0.55 rad`) giving realistic backpack inertia on turns and stops.

### 5.3 `BASIC_ATTACK` (`RANGED_RIFLE_SNAP` 3-Beat Curve)
Duration `0.30 s` (scaled inversely with Attack Speed); lower body continues walking/running uninterrupted:
1. **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`, `0 - 30 ms` beacon chirp):** Two-hand braced aim snapping the chrome wrench emitter forward along `+Z`, `weapon_tip` chirps amber.
2. **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`, dart spawns at `p = 0.36`):** Crisp axial kickback (`atkRecoil = -0.14`, `+0.18 rad` wrench muzzle climb) firing the 200-OK telemetry packet dart.
3. **Beat C — Follow-Through Settle (`p: 0.52 -> 1.00`, `easeInOutSine`):** Rapid re-sight settle back into active `IDLE` or `LOCOMOTION`.

### 5.4 Per-Slot `Q / W / E / R` Cast Archetypes & 5-Beat VFX Sync

| Slot | Skill Name | Cast Archetype | Beat 1-2 Windup & Telegraph Pose | Beat 3 `holdDip` & Climax Sync ([`../../prompts/ops.md`](../../prompts/ops.md)) | Beat 4-5 Recovery + Rim & Recoil Hook |
| :---: | --- | --- | --- | --- | --- |
| `Q` | **Health Check** (`circle`, `300 ms` delay) | `cast_channel` | Both hands draw to `chest` (`0 - 95 ms`), headlamp angles sharply at target `(x, y)` while corner telemetry brackets lock over `200 px` zone (`0 - 235 ms`). | `65 ms` sonar lock tone (`235 - 300 ms`): inward implosion dip (`scale 0.94`), then outward wrench-and-coupler thrust at exact `t = 300 ms` (`1.65x` headlamp/LED HDR) erupting the 3D EKG radar cube. | Brief open-arm telemetry receive pose (`300 - 480 ms`) catching heal-siphon ribbons, `0.18 s` settle. `pulseRim(0xffd23f, 1.5, 0.35)`, `triggerCastRecoil('q', 0.45)`. |
| `W` | **Hotfix Tether** (`tether`, `5000 ms`) | `cast_thrust` | Back-foot plant, shoulder coil `-0.40 rad` (`0 - 35 ms`), right wrench extends glowing fiber-optic jack toward ally (`35 - 50 ms`). | `50 ms` jack plug-in snap (`holdDip`): sharp `+Z` lance thrust (`armR -1.65 rad`, `prop pz +0.26`, `1.65x` emerald LED pulse) seating the catenary jumper cable. | Crisp `0.14 s` draw-back; subtle `-25%` MS braced lean while tether remains active. `pulseRim(0x7ed957, 1.5, 0.34)`, `triggerCastRecoil('w', 0.42)`. |
| `E` | **Hot Swap** (`swap`) | `cast_dash` | Dual-rack pull gesture (`hand_r` + `hand_l` raised, `0 - 35 ms`), compressed launch crouch (`hipsY -0.10`) as twin `[ ]` swap brackets frame Ops and ally (`35 - 65 ms`). | `65 ms` dual-socket freeze (`holdDip`): torso locks rigid, then snaps into horizontal aerodynamic tuck (`torso pitch +0.50 rad`, `1.65x` cyan HDR) across the optical position swap. | Crisp heel-skid brake (`torso pitch -0.10 rad`) landing in ally's vacated spot. `pulseRim(0x7ec8ff, 1.4, 0.32)`, `triggerCastRecoil('e', 0.55)`. |
| `R` | **Blue-Green Deploy** (`allies`, `800 px`) | `cast_channel` | Both hands pull tight to `chest` (`0 - 90 ms`), slight `+0.06 m` levitation vibration while headlamp alternates cobalt/emerald cluster strobes over the `800 px` boundary ring. | `90 ms` cluster switch silence (`holdDip`): inward compression (`scale 0.94`), then explosive dual-arm fling wide outward (`armL/armR -2.35 rad`, `2.10x` blue-green HDR peak) launching counter-rotating curtain waves. | Sustained open-arm conduit (`180 - 520 ms`) as 16 failover pods fan out, `0.18 s` descent to ground-pinned stance. `pulseRim(0x39c2ff, 2.1, 0.65)`, `triggerCastRecoil('r', 0.85)`. |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `DEATH`)
- **`HIT_FLINCH` (`0.10 s` Additive):** `torso.rotation.x -0.14 rad`, alternating `torso.rotation.z +/- 0.10 rad`, `headG.rotation.x +0.12 rad`, with `packRig` absorbing follow-through sway; never interrupts stride or `Q`/`R` channel.
- **`CC_OVERRIDE` (`0.10 s` cross-fade):**
  - `cc:stun` / `cc:suppress`: Hunched `+0.28 rad` under backpack weight, wrench/coupler drooping `+0.35 rad`, dizzy headlamp wobble (`sin(t * 20) * 0.22`), knees buckled `hipsY -0.07`.
  - `cc:airborne`: Tracks knockup parabola, tucked limbs (`legs -0.75 rad`, `arms -1.35 rad`), controlled `2.4 rad/s` tumble, `0.12 s` landing squash (`sy: 0.84, sx/sz: 1.12`).
  - `cc:root`: Work boots locked at `y = 0.00`, torso straining `+0.26 rad` forward with `4.5 Hz` shoulder tug.
  - `cc:charm`: Upright drift (`hipsY +0.06`), soft raised arms (`-0.85 rad`), dreamy head tilt `+0.20 rad`.
  - `cc:fear`: Frantic arms-up flail (`-2.4 +/- sin(t * 28) * 0.35 rad`), backward glance, double-cadence scramble legs.
- **`RECALL` (`RECALL_MS`):** `0.00 -> 0.25 s` perches cleanly on a holographic amber server-crate seat; middle loop pulls a 3 a.m. emergency espresso cup from the vest pocket and takes steady sips while inspecting YAML logs on the pack wrist-display; final `0.60 s` rises `+0.18 m` with `uRimIntensity` `0.0 -> 1.85` and `0.08 s` upload vanish.
- **`DEATH` (`0.65 s`):** `0.00 -> 0.18 s` knees buckle (`hipsY -0.18`), chest snaps backward `-0.25 rad`; `0.18 -> 0.50 s` slumps onto side with heavy dorsal pack thud (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`); `0.50 -> 0.65 s` chrome wrench rolls loosely beside hand, headlamp and dorsal blue-green LED bar flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0` server-shutdown sequence) and extinguish; `uRimIntensity = 0.0`.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 3D Champion Select Showcase Hooks (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`SWAP_ANIM_S = 0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`heroScale = 1.25`, `scale 0.72` `easeOutBack`), lands on hexagonal plinth at `t = 0.18 s` with `0.14 s` backpack-weighted knee-compression settle (`sy: 0.88 -> 1.0`), ring pulse, and `pulseRim(0xffd23f, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval when `!dragging && lockT <= 0`):** Calls `champView.triggerFidget()` for the `360 deg` chrome pipe-wrench wrist spin and diagnostic LED blink.
- **Q / W / E / R Skill Preview (`triggerPose(slotName)`):** Plays `cast_channel` (`Q`/`R`), `cast_thrust` (`W`), or `cast_dash` (`E`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0xffd23f, 1.65, 0.48)`.
- **Lock-In Signature Salute (`LOCK_ANIM_S = 0.80 s`):** `0.75 s` crisp pipe-wrench salute tapped once against the headlamp brim as dorsal server LEDs sweep green-to-gold, synced to `pulseRim(0xf0d58a, 2.35, 0.85)` and golden outer calibration ring surge.

### 6.2 Quality Tier LOD & Reduced Motion Contract
| Quality Tier | Geometry & Tris | Materials & Rim | Secondary Motion | Shadows |
| --- | --- | --- | --- | --- |
| **`high`** | Sculpted LOD0 (`872 tris`) | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full 2nd-order spring (`packRig` + whip antenna) + fidgets + sprint dust | `castShadow = true` (`2048`) |
| **`med`** | Sculpted LOD0 (`872 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | Simplified 1st-order damp + fidgets | `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`468 tris`, coiled hose & vest buckles omitted) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Disabled (`packRig` rigid) | `castShadow = false` |

- **Reduced Motion (`setReducedMotion(true)`):** Clamps idle breathing/fidget amplitude to `0.35x`, disables backpack spring overshoot, hit-flinch head kick, and sprint dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
1. **Unlit Black-Fill Silhouette Test (18-Unit Zoom, 55-deg Pitch):** Pure black override confirms Ops reads instantly via bulky dual-tank YAML med-server backpack + tall whip antenna + headlamp ridge + chunky pipe wrench, zero generic `P:robot` box-clone contour and distinct from `hr`, `barista`, `ticket`, and `aide`.
2. **6-Socket Alignment Verification:** Trigger `AA`, `Q`, `W`, `E`, `R` in VFX Practice Ground and verify `weapon_tip` (`+0.56`) launches telemetry darts and `Q` scan uplinks, `chest`/`packRig` anchors `W` catenary fiber cable, `hand_l` fires `E` swap arc, and `feet` pins cleanly at `y = 0.00`.
3. **Zero Idle Bloom Gate:** Confirm headlamp lens and dorsal LED bar remain at `0.75` linear (`< 0.90`, zero idle bloom halo under `threshold: 1.06`), crossing `> 1.15` (`1.65 - 2.10`) strictly during active casts.
4. **Zero-Allocation & Smooth Blend Check:** `evaluatePose(state, dt, t)` executes `0` heap allocations per frame, supports deterministic `evaluatePose(state, 0, fixedT)` screenshot scrubbing, and keeps transitions `<= 0.45 rad/frame` at `60 FPS`.
5. **Programmer-Office Theme Lock:** Confirm zero generic sci-fi robots or fantasy medic staffs remain; every component reads as a 3 a.m. DevOps field medic keeping production servers alive.
