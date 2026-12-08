# 3D Champion Model, PBR Material & Animation Brief — Cloudy (`cloudy`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Silhouette Matrix:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Master Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/cloudy.md`](../../prompts/cloudy.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| **ID / Display Name** | `cloudy` — **Cloudy, the Cloud Engineer** |
| **Role / Lane** | Marksman / `bot` |
| **Blurb** | "Spins up a new weapon every ten seconds and sends you the invoice." |
| **Attack Type / Range** | `ranged` / `400 px` (`edge`), `600 px` (`core`); `base.as: 0.66`, `base.ms: 330` |
| **Primary Color (`colorHex`)** | `#3fc6ff` (Edge Sky Cyan) |
| **Look Spec (`look`)** | `outfit: 'hoodie'`, `hat: 'headset'`, `prop: 'tablet'`, `palette: [0x3fc6ff, 0xffffff]` |
| **Stance / Kit Mechanic** | **Dual-Region Stance (`kit:stance:edge` / `kit:stance:core`):** `W` Switch Region cycles `edge` (`400 px`, `+25% AS`, `Autoscale Burst` cone & `Load Spike` self-buff) and `core` (`600 px`, `-20% AS`, `+15% AD`, `Cold Storage` 900 px lance & `Orbital Strike` 1000 px disarm rail), granting `+10% MS` (`1000 ms`) and empowering the next basic attack. |

### 1.2 Locked Archetype & Isometric Silhouette Read

- **Archetype Lock:** `A7_CHASSIS_MECH` (Hover / Non-Human Tech Chassis)
- **Base Archetype Proportions:** `H: 1.88 / ShW: 1.10 / WaistW: 0.74 / HipY: 0.66 / ShY: 1.42 / NeckY: 1.62` (world height convention `feet y = 0.00`, chassis hovers cleanly at `y = 0.08 +/- 0.045 m`, facing `+Z`, multiplied by `CHAMP_SCALE = 0.72`).
- **Final Scale Multiplier (`[H, W]`):** `[0.96, 0.96]` (smooth aerodynamic white cloud-pod silhouette unmistakably distinct from `embedded` brass-goggle PCB workbench, `router` quad-antenna tri-wheel monolith, and `mod` armored crimson-hammer sentinel).
- **18-Unit Isometric Silhouette Read (`FOV 32 deg`, `pitch 55 deg`):** Smooth ceramic-white cloud-curved **Hovering Pod Chassis** with glossy cyan hemispherical sky-dome visor, sculpted white cloud-ring hover base (`chassisBase`), twin articulated rear-shoulder thruster/antenna wings (`wingL`/`wingR`) that physically fold tight in `edge` stance and unfold wide in `core` stance, sleek cloud-tablet beam emitter on right servo arm (`hand_r`), and regional uplink dish on left servo arm (`hand_l`).

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)

All sockets expose zero-allocation world transforms via `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` for [`../../prompts/cloudy.md`](../../prompts/cloudy.md):

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` | Authoritative VFX Consumers (`src/three/fx/skills/cloudy.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, +0.58, +0.06)` (cloud-tablet beam emitter nozzle) | `AA` Edge packet tracer / Core cryo frost bolt muzzle, `Q (Edge)` Autoscale cone origin, `Q (Core)` Cold Storage lance barrel, `W` empowered AA halo |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(+0.02, -0.26, +0.05)` (`rotX = +PI/2`) | Beat 1 nozzle charge, `W` empowered next-AA telemetry ring |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(-0.02, -0.26, +0.07)` (regional uplink dish / tablet) | `W` Switch Region meridian-globe projection, `R (Core)` satellite downlink lock |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.24, +0.09)` | `W` region hologram hub, `R (Edge)` Load Spike Grafana CPU waveform arcs |
| `head` | `torso -> headG -> head` | `(0.00, 1.66, +0.04)` | Glossy sky-dome visor stance readout (`#3fc6ff` Edge / `#2a5bd7` Core), `R (Edge)` Load Spike dome pulse, reactive Fresnel rim (`bs-champ-rim-v1`) |
| `feet` | `this.root` | `(0.00, 0.04, 0.00)` | `E` Spot Instance `320 px` thruster hop pop & 20-cube voxel wake, `R (Core)` `1000 x 140 px` orbital beam corridor base |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built in plain ES-module Three.js r160 (`src/three/units/proc.js` and `gear.js`) with smooth lathed cloud-pod shells, multi-joint servo arms, and articulated folding region wings (zero humanoid clones, zero raw boxes). Each limb merges its 3 PBR groups into one cached `BufferGeometry`.

| Limb / Rig Node | Sculpted Three.js Primitives (Zero Raw Boxes) | Baked Vertex-AO Range | LOD0 Tris (`high`/`med`) |
| --- | --- | :---: | :---: |
| `torso` (`hips -> torso`) | Smooth ceramic-white cloud-curved ovoid pod fuselage (`LatheGeometry`, 12 radial segs), recessed storm-slate dorsal intake louver collar (`ExtrudeGeometry` bevel), contoured cloud-hoodie cowl trim ring framing the neck. | `0.72` lower hull -> `1.00` dorsal cowl | `168` |
| `head` (`torso -> headG`) | Hemispherical glossy **Cyan Sky-Dome Visor** (`LatheGeometry` smooth dome + chrome headset ear-pod cups on `x = +/- 0.28` `CylinderGeometry` 8 segs + slender chrome top bridge arch `TubeGeometry`). | `0.76` collar rim -> `1.00` dome apex | `146` |
| `armR` (`armR -> forearmR` + `propMesh`) | Articulated 2-segment chrome servo arm (`CylinderGeometry` 8 segs + spherical elbow gimbal) mounting the **Cloud-Tablet Beam Emitter** (beveled white-and-chrome emitter tablet `ExtrudeGeometry` with tri-fin collimating nozzle & cyan lens aperture). | `0.74` elbow joint -> `1.00` emitter lens | `144` |
| `armL` (`armL -> forearmL` + off-hand) | Mirrored articulated chrome servo arm holding a **Regional Uplink Dish / Ops Pad** (shallow parabolic `LatheGeometry` chrome dish with glowing central telemetry feed pin). | `0.74` dish rear -> `1.00` feed pin | `124` |
| `chassisBase` (replaces humanoid legs) | Sculpted white **Cloud-Ring Hover Base** (`LatheGeometry` lobed cloud-cushion torus hull floating at `y = 0.08`, underside storm-slate thruster plenum + glowing annular sky-cyan thruster ring facing downward). | `0.72` thruster plenum -> `1.00` cloud cushion rim | `162` |
| `wingL` & `wingR` (folding `edge`/`core` pods) | Twin articulated **Folding Region Thruster Wings** (`ExtrudeGeometry` curved airfoil cloud-blades with chrome micro-dish tips, pivoted at rear shoulders `y = 1.32, x = +/- 0.42, z = -0.22`) that sweep tight inward in `edge` and unfold wide `+0.95 rad` in `core`. | `0.74` hinge root -> `1.00` airfoil tip | `128` (`64 x 2`) |
| **Totals & Draw Calls** | **7 merged chassis/limb geometries (`3` pooled PBR materials sharing `bs-champ-rim-v1`)** | **Continuous `0.72 - 1.00` vertical AO** | **`872 tris`** (`<= 900` cap), **`<= 3` draw calls** |

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Cloudy uses strictly 3 pooled `MeshStandardMaterial` slots patched with `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`):

| Material Slot | Assigned Surfaces | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive & Selective Bloom Gate (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Ceramic matte-white cloud pod shell, cloud-ring hover base cushion, outer wing fairings, storm-slate underside plenum & intake louvers | Ceramic White `#f0f6fc`, Storm Slate `#2e3b4e` | `0.78` | `0.00` | `0.35` | `0x000000` idle (vertical AO baked `0.72 -> 1.00`). Clean porcelain-white vs storm-slate contrast reads crisply from top-down camera. |
| **Mat 1 (`metal`)** | Polished chrome servo arm joints, headset arch & ear-cups, regional uplink dish, folding wing hinges & antenna tips, emitter nozzle fins | Polished Chrome `#d0dae4`, Satin Titanium `#8e9eac` | `0.28` | `0.86` | `0.85` | `0x000000` idle; bright environmental sky reflections via `RoomEnvironment` IBL. |
| **Mat 2 (`accent`)** | Glossy cyan sky-dome visor glass, hover-base underside thruster ring, cloud-tablet emitter lens, wing edge telemetry strips, uplink dish feed pin | Edge Sky Cyan `#3fc6ff`, Core Deep Indigo `#2a5bd7`, Region Cloud `#bfe6ff` | `0.12` | `0.14` | `1.00` | **Idle luminance `< 0.90`:** `0.78` linear emissive at rest (ramping `+20%` during high-speed hover travel while capped strictly `<= 0.88`, zero idle bloom halo). **Active Cast / Climax:** Peaks to `1.50 - 2.60` (`> 1.15`) during `Q`/`W`/`E`/`R` climaxes. |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) Tint Contract

- **Idle (`edge` / `core`):** `uRimIntensity = 0.00` (stance reads cleanly via wing fold geometry and `Mat 2` sky-dome / thruster hue).
- **Hover Highlight:** `_hoverCol = 0x3fc6ff`, `uRimIntensity = 0.40`.
- **Skill Cast & Stance Swap Pulses:** `W` (`-> edge`) `0x3fc6ff` (`peak 1.35`, `0.35 s`), `W` (`-> core`) `0x2a5bd7` (`peak 1.35`, `0.35 s`), `Q (Edge)` `0x3fc6ff` (`peak 1.15`, `0.20 s`), `Q (Core)` `0x2a5bd7` (`peak 1.30`, `0.25 s`), `E` `0xbfe6ff` (`peak 1.25`, `0.22 s`), `R (Edge)` `0x3fc6ff` (`peak 1.80`, `0.45 s`), `R (Core)` `0x2a5bd7` (`peak 2.10`, `0.50 s`).

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

### 4.1 Primary Weapon (`hand_r`) — Cloud-Tablet Beam Emitter
- Sleek ceramic-white and chrome handheld emitter tablet fitted with a 3-fin adjustable collimating nozzle at `weapon_tip`.
- Nozzle fins stay flared slightly wide in `edge` for `70 deg` `Autoscale Burst` volleys, and clamp tightly forward in `core` forming a long cryogenic barrel for `Cold Storage` and `Orbital Strike`.

### 4.2 Off-Hand Tool (`hand_l`) — Regional Uplink Dish
- Parabolic chrome telemetry dish on the left servo arm that projects the meridian-globe hologram during `W` Switch Region and aims skyward to lock satellite coordinates during `R (Core)` Orbital Strike.

### 4.3 Live Edge vs Core Hover-Pod Stance Shift (`kit:stance:edge` <-> `kit:stance:core`)
- **Edge Stance (`kit:stance:edge` — High-RPS Speed Profile, `400 px` range, `+25% AS`):**
  - **Folded Wing Profile:** `wingL` and `wingR` fold tightly swept-back along the pod flanks (`rotY = +/- 0.25 rad`, `rotZ = +/- 0.18 rad`), giving Cloudy a compact, sleek dart-like high-speed silhouette.
  - **Sky-Cyan Dome & Thruster:** `Mat 2` visor dome, thruster ring, and wing strips illuminate bright sky-cyan (`#3fc6ff` @ `0.78` linear).
  - **Hover Altitude:** Agile low hover (`y = 0.08 m`) with crisp `1.9 s` bob cadence.
- **Core Stance (`kit:stance:core` — Long-Range Artillery Profile, `600 px` range, `+15% AD`):**
  - **Unfolded Artillery Wings:** `wingL` and `wingR` swing wide outward and tilt upright (`rotY = +/- 1.15 rad`, `rotZ = +/- 0.42 rad`), dramatically expanding Cloudy's top-down wingspan (`+38%` silhouette width) like an orbital satellite array.
  - **Deep-Indigo Cryo Shift:** `Mat 2` visor dome, thruster ring, and wing strips shift to deep cerulean-indigo (`#2a5bd7` @ `0.80` linear), immediately communicating `600 px` sniper range and `Orbital Strike` threat.
  - **Stabilized Hover Altitude:** Slightly higher, steadier artillery hover (`y = 0.13 m`, bob amplitude reduced to `+/- 0.025 m`).
- **Empowered Next-AA Indicator (post-`W`):** A crisp bright telemetry ring (`#bfe6ff` @ `0.86` linear) spins around `weapon_tip` until the next `AA` consumes it.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snap, `tau = 0.055 s` locomotion/recovery).

### 5.1 Idle & Office-Prop Fidget
- **Archetype `A7_CHASSIS_MECH` Hover Idle (`1.9 s` gyro bob `+/- 0.045 m`):** Zero leg drift — white cloud-ring `chassisBase` floats smoothly at `y = 0.08 +/- 0.045 m` (`0.13 +/- 0.025 m` in `core`). Sky-dome `head` performs crisp mechanical `+/- 0.25 rad` sensor sweeps every `3.2 s`; thruster glow breathes gently (`0.72 - 0.80` linear).
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration):** Tilts `hand_l` uplink dish upward to ping an orbital satellite while `hand_r` taps the cloud-tablet emitter twice and both folding wings perform a quick synchronized `15 deg` calibration flutter; cancels in `0.08 s` on input.

### 5.2 Locomotion (`Walk` / `Run` / `Haste Sprint` — Hover Chassis Override)
- **Non-Human Hover Kinematics (`A7_CHASSIS_MECH`):** Zero leg stride; chassis pitches forward proportional to speed (`0.14 rad` Walk `70-259`, `0.24 rad` Run `260-419`, `0.30 rad` Haste Sprint `>= 420`, e.g., `E` Spot Instance `+20% MS` or `R` Load Spike `+15% MS`).
- **Turn Banking:** Smoothly banks into yaw turns (`roll = clamp(-yawVel * 0.14, -0.35, 0.35)`).
- **Thruster & Wing Response:** Underside thruster ring ramps `+20%` brightness during movement (strictly capped `<= 0.88` to obey zero idle bloom); `wingL`/`wingR` flex back smoothly by `speed * 0.0004 rad` via 2nd-order spring (`omega = 14`, `zeta = 0.72`).

### 5.3 Basic Attack (`RANGED_RIFLE_SNAP` — Stance-Adaptive 3-Beat Curve)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `0 - 25 ms` Edge / `0 - 40 ms` Core):** Both servo arms brace along `+Z` (in `core`, `hand_l` uplink dish snaps beside `hand_r` emitter as a recoil stabilizer).
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, projectile at `p = 0.36`):** Crisp axial kickback (`-0.10 m` rapid snap in `edge`, heavy `-0.16 m` + `0.20 rad` muzzle climb in `core`) synced to Edge packet tracer or Core crystalline frost bolt.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`):** Rapid gyro-damped re-sight settle while hover base continues gliding uninterrupted.

### 5.4 Per-Slot Skill Cast Archetypes & 5-Beat VFX Timestamp Lock

| Slot & Stance | Skill Name | Cast Archetype | VFX Hold Dip / Delay Lock (`../../prompts/cloudy.md`) | Body Choreography & Hooks (`pulseRim` / `triggerCastRecoil`) |
| --- | --- | --- | --- | --- |
| **`Q` (Edge)** | Autoscale Burst (`cone`) | `cast_thrust` | `delay: 100 ms` (`holdDip: 40 ms`, `60 - 100 ms`) | Braces emitter forward (`0 - 60 ms`), `40 ms` auto-scale hum compression, then rapid micro-vibration fan recoil at `t = 100 ms` unleashing 12 staggered darts across `70 deg`; `pulseRim(0x3fc6ff, 1.15, 0.20)`, `triggerCastRecoil('q', 0.40)`. |
| **`Q` (Core)** | Cold Storage (`projectile`) | `cast_thrust` | Compressed `holdDip: 60 ms` (`0 - 60 ms`) | Clamps `hand_l` dish beside `weapon_tip` in tight sniper lock (`60 ms` cryo-latch dip), fires heavy `-0.22 m` axial rail recoil at `t = 60 ms` launching `900 px` glacier lance; `pulseRim(0x2a5bd7, 1.30, 0.25)`, `triggerCastRecoil('q', 0.55)`. |
| **`W`** | Switch Region (`stance`) | `STANCE_SWAP` | Compressed `holdDip: 45 ms` (`0 - 45 ms`) | Hover chassis pops `+0.14 m` vertically (`0.30 s` flourish); at `p = 0.50` (`45 ms` DNS swap), `wingL`/`wingR` snap smoothly between folded `edge` and unfolded `core` angles as dome hue switches `#3fc6ff <-> #2a5bd7`; `pulseRim(nextCol, 1.35, 0.35)`, `triggerCastRecoil('w', 0.30)`. |
| **`E`** | Spot Instance (`dash`) | `cast_dash` | Compressed `holdDip: 40 ms` (`0 - 40 ms`) | Hover base dips `-0.08 m` (`40 ms` thruster pop), launches cleanly in aerodynamic `+0.46 rad` forward pitch across `320 px` shedding 20 cloud voxels, gyro-levels smoothly on arrival; `pulseRim(0xbfe6ff, 1.25, 0.22)`, `triggerCastRecoil('e', 0.45)`. |
| **`R` (Edge)** | Load Spike (`self`) | `cast_channel` | Compressed `holdDip: 75 ms` (`0 - 75 ms`) | Slams `hand_l` dish toward `chest` (`75 ms` spike-threshold alarm hush), then flings both servo arms and wings wide at `t = 75 ms` as `24 fps` Grafana CPU waveforms ignite around `chest`; `pulseRim(0x3fc6ff, 1.80, 0.45)`, `triggerCastRecoil('r', 0.65)`. |
| **`R` (Core)** | Orbital Strike (`line`) | `cast_channel` | `delay: 650 ms` (`holdDip: 100 ms`, `550 - 650 ms`) | Locks `hand_l` uplink dish vertically skyward (`0 - 550 ms`) while aiming `weapon_tip` down the `1000 x 140 px` corridor, freezes `100 ms` orbital-lock silence (`scale 0.95`), then absorbs heavy downward recoil flare at `t = 650 ms` downlink fire; `pulseRim(0x2a5bd7, 2.10, 0.50)`, `triggerCastRecoil('r', 0.85)`. |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `STANCE_SWAP`, `DEATH`)
- **`HIT_FLINCH` (`0.10 s` additive):** Crisp gyro-tilt kick (`torso.rotation.x -0.14 rad`, `roll +/- 0.10 rad`), dome visor flickers briefly without halting hover glide or skill windup.
- **CC Overrides (`cc:*`):** `cc:stun`/`suppress` drops hover chassis to floor (`y = 0.02`) with erratic gyro-wobble (`sin(t * 20) * 0.22`); `cc:airborne` tumbles pod mid-air with `sy: 0.84` cushion bounce on landing; `cc:root` locks `chassisBase` directly over `feet` while thruster strains forward `+0.26 rad`; `cc:charm` dreamy elevated float; `cc:fear` frantic wing-flapping wobble.
- **`RECALL` (`RECALL_MS`):** Hover chassis descends gently to hover-park (`0 - 0.25 s`), unfolds a glowing holographic cloud-console dashboard between `hand_r` and `hand_l` while sky-dome scans spinning deployment metrics (`0.25 s` to `RECALL_MS - 0.60 s`), then lifts `+0.22 m` with quadratic cyan-gold rim surge (`0 -> 1.85`) and crisp vertical vanish.
- **`STANCE_SWAP` (`0.30 s` `edge` <-> `core`):** `+0.14 m` chassis hop + synchronized folding/unfolding of `wingL`/`wingR` + sky-dome color cross-fade (`#3fc6ff <-> #2a5bd7`) + nozzle fin reconfiguration.
- **`DEATH` (`0.65 s`):** Thruster cuts out (`0 - 0.18 s`), cloud pod drops onto the arena floor (`0.18 - 0.50 s`, `hips.rotation.x -> -1.15 rad`, `12%` bounce settle), wings fold limp, and sky-dome visor + thruster ring flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) like an instance termination shutdown and go dark.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select 3D Stage (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Descends cleanly from `HERO_Y + 0.35 m` (`scale 0.72`, `easeOutBack`) arresting smoothly into its signature `y = 0.08 m` hover cushion at `t = 0.18 s` with a crisp thruster cushion bounce (`sy: 0.90 -> 1.0`) and `pulseRim(0x3fc6ff, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Runs the orbital uplink ping + twin wing calibration flutter automatically while idle.
- **Q / W / E / R Preview Poses:** Triggers `cast_thrust` autoscale volley (`Q`), `STANCE_SWAP` live Edge/Core wing unfold + dome hue flip (`W`), `cast_dash` spot-hop lean (`E`), and `cast_channel` load-spike / orbital downlink salute (`R`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0x3fc6ff, 1.65, 0.48)`.
- **Lock-In Signature Salute (`0.75 s`):** Pops `+0.18 m` upward, unfolds both region wings wide to full artillery span while sweeping `hand_r` emitter forward and locking `hand_l` dish skyward, synced to `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion Rules

| Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`872 tris`), smooth 12-seg cloud pod & hover ring, headset ear-cups, parabolic uplink dish & twin folding wings | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Smooth gyro hover bob, turn banking, 2nd-order wing flex + fidgets + `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`872 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | 1st-order wing flex + hover bob + `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`456 tris` — 8-seg pod/dome, omits headset bridge, nozzle tri-fins & dish feed pin; retains folding wing silhouette) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Wing fold still toggles on `edge`/`core`, flex springs disabled, `castShadow = false` |
| **`setReducedMotion(true)`** | Full geometry for active tier | Unchanged | Clamps hover bob & fidgets to `0.35x`, disables wing spring overshoot and hit-flinch tilt |

### 6.3 5-Point Visual & Technical Verification Checklist

- [ ] **Unlit Black-Fill Isometric Silhouette Test:** At `55 deg` pitch and `18`-unit zoom in pure black silhouette, Cloudy's smooth domed hover pod, cloud-ring base, and dramatic folded (`edge`) vs wide-spread (`core`) wing profiles separate immediately from `embedded`, `router`, and `mod`.
- [ ] **6-Socket Phase 1 VFX Alignment:** Trigger `AA` (Edge & Core), `Q` (Edge & Core), `W`, `E`, and `R` (Edge & Core) in VFX Practice Ground and verify exact socket parity across `weapon_tip`, `hand_r`, `hand_l`, `chest`, `head`, and `feet`.
- [ ] **Zero Idle Bloom Gate:** Confirm `Mat 2` sky-dome visor, thruster ring, and wing strips stay strictly `< 0.90` linear (`0.78` idle, `<= 0.88` sprint) producing zero idle bloom halo under `UnrealBloomPass(threshold: 1.06)`, blooming only during Beat 3 casts (`> 1.15`).
- [ ] **Zero Per-Frame Allocations & Budget Lock:** Verify `872 tris` (`<= 900`), `<= 3` draw calls (`1` on `low` at `456 tris`), zero allocations inside `evaluatePose`/`update`, and smooth ground-referenced `feet` socket at `y = 0.04`.
- [ ] **Programmer-Office Theme Lock:** Confirm zero generic sci-fi robot boxes remain; chassis reads unmistakably as an agile cloud-infrastructure hover pod with region-switch wings, cloud-ops tablet emitter, and satellite uplink dish.
