# 3D Champion Model, PBR Material & Animation Brief — Router (`router`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Silhouette Matrix:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Master Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/router.md`](../../prompts/router.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| **ID / Display Name** | `router` — **Router, the Network Engineer** |
| **Role / Lane** | Marksman / `bot` |
| **Blurb** | "Every packet has a route. Yours leads straight to the respawn screen." |
| **Attack Type / Range** | `ranged` / `500 px` (`base.as: 0.66`, `base.ms: 330`) |
| **Primary Color (`colorHex`)** | `#2ee6a6` (Link-Up Mint) |
| **Look Spec (`look`)** | `outfit: 'polo'`, `hat: 'lanyard'`, `prop: 'cable'`, `palette: [0x2ee6a6, 0x1f2937]` |
| **Stance / Kit Mechanic** | **Packet Bounce & Scanned Priority (`Bounce.js`):** Every `AA` bounces up to `2` extra targets (`350 px`); `W` Port Scan blinds (`1000 ms`) and marks enemies `scanned` (`3000 ms`) to prioritize bounces; `E` Port Forward opens an allies-only paired RJ45 portal (`r = 70 px`, `6000 ms`, `range2: 900 px`); `R` Broadcast Storm (`5000 ms`, `+25% AS`) upgrades `AA` bounces to `4` hops (`450 px`). |

### 1.2 Locked Archetype & Isometric Silhouette Read

- **Archetype Lock:** `A7_CHASSIS_MECH` (Wheeled Non-Human Tech Chassis)
- **Base Archetype Proportions:** `H: 1.88 / ShW: 1.10 / WaistW: 0.74 / HipY: 0.66 / ShY: 1.42 / NeckY: 1.62` (world height convention `feet y = 0.00`, rolling tri-wheel hubs locked directly on floor plane, facing `+Z`, multiplied by `CHAMP_SCALE = 0.72`).
- **Final Scale Multiplier (`[H, W]`):** `[0.96, 1.00]` (compact, bristling network-hardware monolith unmistakable at a glance).
- **18-Unit Isometric Silhouette Read (`FOV 32 deg`, `pitch 55 deg`):** Iconic **Quad High-Gain Wi-Fi Blade-Antenna Monolith** (`4x` angled black paddle antennas fanning outward from the head/upper chassis — zero other champion has a 4-prong crown), sleek matte-obsidian router chassis housing with a glowing emerald 6-port link-activity LED matrix across the chest, nimble **Tri-Wheel Server Base** (`chassisBase`), braided emerald **Cat6 Patch-Cable Whip Launcher** on `hand_r`, and an RJ45 port-forwarding beacon emitter on `hand_l`.

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)

All sockets expose zero-allocation world transforms via `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` for [`../../prompts/router.md`](../../prompts/router.md):

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` | Authoritative VFX Consumers (`src/three/fx/skills/router.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, +0.62, +0.05)` (Cat6 patch-cable launcher muzzle) | `AA` TCP frame chevron release, `Q` Ping Burst hop-packet launch |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(+0.02, -0.26, +0.05)` (`rotX = +PI/2`) | Beat 1 antenna blip charge, ACK blink feedback |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(-0.02, -0.26, +0.07)` (RJ45 beacon / crimper emitter) | `W` Port Scan matrix cast, `E` Port Forward RJ45 jack deploy |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.18, +0.10)` | Emerald port-activity LED bank, `R` Broadcast Storm 80-packet orbiting swarm hub |
| `head` | `torso -> headG -> head` | `(0.00, 1.68, +0.02)` | Quad Wi-Fi blade-antenna crown radiating `W` Port Scan & `R` Broadcast Storm arcs, reactive Fresnel rim (`bs-champ-rim-v1`) |
| `feet` | `this.root` | `(0.00, 0.04, 0.00)` | Tri-wheel floor contact center, `E` fiber-optic floor conduit links between Port A & B, `R` broadcast domain floor grid |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built in plain ES-module Three.js r160 (`src/three/units/proc.js` and `gear.js`) with chamfered extruded router louvers, beveled paddle antennas, and rotating tri-wheel hubs (zero raw box clones). Each limb merges its 3 PBR groups into one cached `BufferGeometry`.

| Limb / Rig Node | Sculpted Three.js Primitives (Zero Raw Boxes) | Baked Vertex-AO Range | LOD0 Tris (`high`/`med`) |
| --- | --- | :---: | :---: |
| `torso` (`hips -> torso`) | Chamfered angular stealth **Enterprise Router Monolith Housing** (`ExtrudeGeometry` beveled trapezoidal chassis with recessed cooling vent louvers), dark-teal tech-polo neck collar cuff (`LatheGeometry` ring), front 6-port RJ45 recessed bay & 6-dot emerald link-activity LED strip, hanging network lanyard badge on front flank. | `0.72` lower chassis -> `1.00` top bezel | `174` |
| `head` (`torso -> headG` + quad antennas) | Low-profile chamfered **Top Switch Crown** (`ExtrudeGeometry` bevel) sporting **4 Angled High-Gain Wi-Fi Blade Antennas** (`4x` tapered beveled paddle blades `ExtrudeGeometry` splayed symmetrically at `+/- 32 deg` lateral and `+/- 18 deg` fore/aft with glowing emerald signal tips) + horizontal optical status visor slit. | `0.76` crown base -> `1.00` antenna tips | `164` |
| `armR` (`armR -> forearmR` + `propMesh`) | Articulated steel-joint servo arm (`CylinderGeometry` 8 segs + elbow gimbal) mounting the **Braided Cat6 Patch-Cable Whip Launcher** (machined RJ45 rail barrel `ExtrudeGeometry`, coiled emerald braided cable loop `TubeGeometry`, clear snap-latch muzzle tip). | `0.74` elbow joint -> `1.00` RJ45 latch | `146` |
| `armL` (`armL -> forearmL` + off-hand) | Mirrored articulated servo arm mounting the **RJ45 Port-Forwarding Beacon Emitter** (beveled crimper-claw projector housing with twin glowing emerald link-status prongs). | `0.74` lower grip -> `1.00` beacon prongs | `118` |
| `chassisBase` (tri-wheel rolling base) | Y-frame chamfered **Tri-Wheel Server Base** (`ExtrudeGeometry` 3-spoke structural spider at `y = 0.24`) supporting **3 Rotating Omni-Wheels** (`3x` beveled tire rings `LatheGeometry` with brushed steel hubs at `120 deg` spacing contacting `y = 0.00`, rotating live with speed). | `0.72` tire contact -> `0.98` axle hub | `198` |
| **Totals & Draw Calls** | **5 merged chassis/limb geometries (`3` pooled PBR materials sharing `bs-champ-rim-v1`)** | **Continuous `0.72 - 1.00` vertical AO** | **`800 tris`** (`<= 900` cap), **`<= 3` draw calls** |

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Router uses strictly 3 pooled `MeshStandardMaterial` slots patched with `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`):

| Material Slot | Assigned Surfaces | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive & Selective Bloom Gate (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Matte-obsidian router chassis housing, 4 black Wi-Fi blade antenna shells, dark-teal tech-polo collar cuff, rubber omni-wheel tires, Cat6 jacket insulation | Obsidian Chassis `#1f2937`, Teal Collar `#174d3d`, Tire Rubber `#141920`, Cat6 Jacket `#12664a` | `0.82` | `0.00` | `0.35` | `0x000000` idle (vertical AO baked `0.72 -> 1.00`). Deep obsidian shell gives maximum readability to the emerald LED matrix and 4-blade silhouette. |
| **Mat 1 (`metal`)** | Brushed steel RJ45 latch clips, crimper jaws, tri-wheel axle hubs & Y-frame struts, antenna hinge knuckles, servo elbow joints | Brushed Steel `#b8c2cc`, Gunmetal `#5c6876` | `0.30` | `0.85` | `0.85` | `0x000000` idle; crisp metallic catchlights on wheel hubs and RJ45 barrels under 55-deg key light. |
| **Mat 2 (`accent`)** | Chest 6-port link-activity LED matrix, 4 Wi-Fi antenna tip pips, optical visor slit, Cat6 muzzle contacts, `hand_l` beacon prongs | Link-Up Mint `#2ee6a6`, Port Scan Aquamarine `#7fffd4`, ACK White `#e0fff4` | `0.12` | `0.12` | `1.00` | **Idle luminance `< 0.90`:** `0.82` linear emissive pulsing deterministically across the chest port LEDs (zero idle bloom halo). **Active Cast / Climax:** Peaks to `1.55 - 2.50` (`> 1.15`) during `Q`/`W`/`E` snaps and `R` Broadcast Storm. |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) Tint Contract

- **Idle:** `uRimIntensity = 0.00`.
- **Active Broadcast Storm (`R`, `5000 ms`):** Persistent emerald surge trim `_stanceCol = 0x2ee6a6`, `uRimIntensity = 0.42` (pulsing `0.34 - 0.50` with antenna packet flood).
- **Hover Highlight:** `_hoverCol = 0x2ee6a6`, `uRimIntensity = 0.40`.
- **Skill Cast Pulses:** `Q` `0x2ee6a6` (`peak 1.15`, `0.20 s`), `W` `0x7fffd4` (`peak 1.25`, `0.28 s`), `E` `0x2ee6a6` (`peak 1.15`, `0.22 s`), `R` `0x2ee6a6` (`peak 2.00`, `0.50 s`).

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

### 4.1 Primary Weapon (`hand_r`) — Braided Cat6 Patch-Cable Whip Launcher
- Compact industrial Ethernet rail launcher fed by a coiled emerald Cat6 cable loop and tipped with a crisp metallic RJ45 latch (`weapon_tip`).
- Emits mint TCP frame chevrons (`AA`) and high-speed bouncing `Q` Ping Burst packets.

### 4.2 Off-Hand Tool (`hand_l`) — RJ45 Port-Forwarding Beacon Emitter
- Sculpted twin-prong crimper/projector claw that projects the orthogonal wireframe cube for `W` Port Scan and latches twin allies-only RJ45 portal archways for `E` Port Forward.

### 4.3 Head & Chassis Silhouette Anchor — Quad Wi-Fi Blade-Antenna Monolith & Tri-Wheel Base
- **4x High-Gain Wi-Fi Blade Antennas (`head`):** Four wide, angled flat-paddle antennas jutting cleanly above the matte-obsidian chassis create a 4-point star silhouette visible from any camera angle — immediately distinguishing Router from `cloudy` (smooth dome + wings), `embedded` (glass oscilloscope + brass goggles), and `mod` (visor dome + crimson ban-hammer).
- **Tri-Wheel Server Base (`chassisBase`):** Three spinning omni-wheels grounded strictly at `y = 0.00` eliminate humanoid walking cycles and read unmistakably as a nimble mobile rack-router.
- **Chest Port-Activity LED Bank:** Six recessed emerald LEDs cycle in a deterministic packet-traffic blink pattern (`< 0.85` linear idle) and accelerate into a rapid synchronized strobe during `R` Broadcast Storm (`5000 ms`).

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snap, `tau = 0.055 s` locomotion/recovery).

### 5.1 Idle & Office-Prop Fidget
- **Archetype `A7_CHASSIS_MECH` Wheeled Idle (`1.9 s` micro-pulse):** Tri-wheel hubs stay strictly locked on `y = 0.00` with a faint server-fan hum vibration (`8 Hz`, `0.004 m` vertical micro-oscillation). Top switch head performs crisp mechanical `+/- 0.25 rad` antenna sweeps every `3.2 s`; chest port LEDs blink deterministic link/activity packets (`0.82` linear peak).
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration):** Rotates the quad antenna head `+/- 0.35 rad` in a rapid signal-hunting calibration sweep while snapping the `hand_r` RJ45 latch twice (audible/visual link-test blink across all 6 chest LEDs); cancels in `0.08 s` on input.

### 5.2 Locomotion (`Walk` / `Run` / `Haste Sprint` — Wheeled Chassis Override)
- **Tri-Wheel Drive Kinematics (`A7_CHASSIS_MECH` Wheeled):** All 3 omni-wheel hubs spin continuously at `speed * 0.045 rad/s` (`Walk 70-259`, `Run 260-419`, `Haste Sprint >= 420`).
- **Turn Lean & Antenna Flex:** Upper router chassis leans cleanly into turns (`roll = clamp(-yawVel * 0.12, -0.28, 0.28)`) and pitches slightly forward (`0.06 - 0.18 rad` with speed); all 4 Wi-Fi blade antennas flex smoothly backward by `speed * 0.0005 rad` via 2nd-order damped spring (`omega = 14`, `zeta = 0.72`).
- **Haste Sprint (`>= 420 px/s`):** Subtle rubber skid sparks / dust puffs emit from the rear omni-wheel contact patch on `high`/`med`.

### 5.3 Basic Attack (`RANGED_RIFLE_SNAP` — 3-Beat Kinesthetic Curve)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `0 - 25 ms` VFX lock):** Braces Cat6 launcher straight along `+Z` (`armR -1.45 rad`), tiny `#e0fff4` link-LED blip flashes at `weapon_tip`.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, projectile at `p = 0.36`):** Crisp axial kickback (`-0.12 m` barrel recoil + `0.15 rad` muzzle climb) launching the mint TCP frame chevron; during `R` Broadcast Storm (`+25% AS`), cadence compresses sharply and the 4 head antennas flash in tandem with each 4-hop chain shot.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`):** Snappy servo re-sight settle while tri-wheel base continues rolling smoothly.

### 5.4 Per-Slot Skill Cast Archetypes & 5-Beat VFX Timestamp Lock

| Slot | Skill Name | Cast Archetype | VFX Hold Dip / Delay Lock (`../../prompts/router.md`) | Body Choreography & Hooks (`pulseRim` / `triggerCastRecoil`) |
| --- | --- | --- | --- | --- |
| **`Q`** | Ping Burst (`projectile`, bounce) | `cast_thrust` | Compressed `holdDip: 45 ms` (`0 - 45 ms`) | Snaps `hand_r` Cat6 launcher back `-0.35 rad`, holds `45 ms` packet-dispatch dip, thrusts `+Z` (`prop pz +0.24`) at `t = 45 ms` launching the 2-bounce hop bolt (`700 px`); `pulseRim(0x2ee6a6, 1.15, 0.20)`, `triggerCastRecoil('q', 0.40)`. |
| **`W`** | Port Scan (`circle`, blind) | `cast_channel` | `delay: 400 ms` (`holdDip: 65 ms`, `335 - 400 ms`) | Raises `hand_l` beacon emitter overhead (`armL -2.1 rad`) projecting scan grid while quad antennas spin rapidly (`0 - 335 ms`), locks `65 ms` sweep hush, flares both arms outward at `t = 400 ms` laser-slit flash; `pulseRim(0x7fffd4, 1.25, 0.28)`, `triggerCastRecoil('w', 0.40)`. |
| **`E`** | Port Forward (`place`, portal pair) | `cast_slam` | Compressed `holdDip: 55 ms` (`0 - 55 ms`) | Flicks `hand_l` RJ45 emitter downward (`55 ms` latch-click dip) stamping Port A (and Port B on `6000 ms` recast) onto the floor; `pulseRim(0x2ee6a6, 1.15, 0.22)`, `triggerCastRecoil('e', 0.35)`. |
| **`R`** | Broadcast Storm (`self`, bounce 4) | `cast_channel` | Compressed `holdDip: 85 ms` (`0 - 85 ms`) | Locks tri-wheel base wide, draws both servo arms to `chest` (`85 ms` flood-switch hum compression, `scale 0.94`), then flings both arms and all 4 blade antennas outward at `t = 85 ms` launching the 80-packet orbiting halo (`5000 ms`); `pulseRim(0x2ee6a6, 2.00, 0.50)`, `triggerCastRecoil('r', 0.75)`. |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `DEATH`)
- **`HIT_FLINCH` (`0.10 s` additive):** Crisp chassis jolt (`torso.rotation.x -0.14 rad`, `roll +/- 0.10 rad`), quad antennas whip slightly with 2-frame spring recoil; never interrupts rolling wheels or attacks.
- **CC Overrides (`cc:*`):** `cc:stun`/`suppress` hunches router monolith forward `+0.25 rad` with dizzy erratic antenna jitter (`sin(t * 20) * 0.22`) and amber/dim LED stutter; `cc:airborne` lifts tri-wheel base spinning wheels free mid-air + `sy: 0.84` chassis shock-absorber landing squash; `cc:root` locks wheels dead at `y = 0.00` while spinning tires strain forward; `cc:charm` dreamy upright roll; `cc:fear` frantic spinning wheels and waving servo arms.
- **`RECALL` (`RECALL_MS`):** Locks all 3 wheel brakes (`0 - 0.25 s`), angles the quad antennas straight skyward and plugs `hand_r` Cat6 cable directly into `hand_l` loopback port while chest LEDs race in a rapid firmware-upload sequence (`0.25 s` to `RECALL_MS - 0.60 s`), then levitates `+0.18 m` with emerald-gold rim ramp (`0 -> 1.85`) and crisp vertical vanish.
- **`DEATH` (`0.65 s`):** Chassis shudders (`0 - 0.18 s`), tips forward-sideways off its tri-wheel base onto the floor (`0.18 - 0.50 s`, `hips.rotation.x -> -1.35 rad`, `12%` bounce settle), one omni-wheel spins lazily to a halt, and all 6 chest port LEDs + 4 antenna tips flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) like an unplugged router losing carrier signal and die completely.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select 3D Stage (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Drops from `HERO_Y + 0.35 m` (`scale 0.72`, `easeOutBack`) onto the hexagonal plinth at `t = 0.18 s` with crisp tri-wheel suspension compression (`sy: 0.88 -> 1.0`), antenna bounce, and `pulseRim(0x2ee6a6, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Executes quad-antenna signal sweep + Cat6 RJ45 double-latch link test automatically while idle.
- **Q / W / E / R Preview Poses:** Triggers `cast_thrust` ping snap (`Q`), `cast_channel` port-scan antenna flare (`W`), `cast_slam` RJ45 port stamp (`E`), and `cast_channel` broadcast storm antenna surge (`R`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0x2ee6a6, 1.65, 0.48)`.
- **Lock-In Signature Salute (`0.75 s`):** Spins `360 deg` cleanly on its tri-wheel omni-base, snaps `hand_r` Cat6 launcher straight at the camera while all 4 Wi-Fi blade antennas flare outward and the 6 chest port LEDs cascade green, synced to `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion Rules

| Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`800 tris`), 4 beveled blade antennas, 6-port front LED bay, braided Cat6 loop & 3 beveled omni-wheels | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Live wheel rotation, turn lean, 2nd-order antenna flex + fidgets + `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`800 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | Live wheel rotation + 1st-order antenna flex + `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`438 tris` — retains all 4 blade antennas and 3 wheels as 8-seg cylinders, omits Cat6 coil loop, louver bevels & lanyard) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Live wheel rotation preserved, antenna flex disabled, `castShadow = false` |
| **`setReducedMotion(true)`** | Full geometry for active tier | Unchanged | Clamps idle vibration & fidgets to `0.35x`, disables antenna spring overshoot, hit-flinch jolt and wheel sparks |

### 6.3 5-Point Visual & Technical Verification Checklist

- [ ] **Unlit Black-Fill Isometric Silhouette Test:** At `55 deg` pitch and `18`-unit zoom in pure black silhouette, Router's 4 angled high-gain Wi-Fi blade antennas, trapezoidal monolith torso, tri-wheel base, and Cat6 launcher read instantly and never collide with `cloudy`, `embedded`, or `mod`.
- [ ] **6-Socket Phase 1 VFX Alignment:** Trigger `AA` (plus passive `hop` chains), `Q`, `W`, `E` (A/B portal pair), and `R` Broadcast Storm in VFX Practice Ground and verify zero drift across `weapon_tip`, `hand_r`, `hand_l`, `chest`, `head`, and `feet`.
- [ ] **Zero Idle Bloom Gate:** Verify `Mat 2` 6-port chest LED bank, visor slit, and 4 antenna tips stay strictly `< 0.90` linear (`0.82` max idle) producing zero idle bloom halo under `UnrealBloomPass(threshold: 1.06)`, blooming only during Beat 3 casts (`> 1.15`).
- [ ] **Zero Per-Frame Allocations & Budget Lock:** Verify `800 tris` (`<= 900`), `<= 3` draw calls (`1` on `low` at `438 tris`), zero allocations inside `evaluatePose`/`update`, and tri-wheel contact locked to `y = 0.00`.
- [ ] **Programmer-Office Theme Lock:** Confirm zero generic cube robots remain; silhouette reads unmistakably as an enterprise network-engineering Wi-Fi router chassis armed with Cat6 patch-cable launchers, RJ45 port beacons, and blinking switch LEDs.
