# Three.js 3D Champion Model, PBR Material & Animation Brief — Volt (`embedded`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Archetype Matrix:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`embedded.md`](../../prompts/embedded.md)  
**Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)
- **ID / Display Name / Title:** `embedded` / **Volt** / *"the Embedded Engineer"*
- **Role / Lane:** Support / Support
- **Attack Type / Range:** `ranged` / `470 px` (`4.70` scene units at `S = 0.01`)
- **Primary Hex:** `#00bcd4` (`0x00bcd4`)
- **Authoritative `look` Contract:** `outfit: 'labcoat'`, `hat: 'goggles'`, `prop: 'solder'`, `palette: [0xe0f7fa, 0x00bcd4]` (off-white ESD lab coat + oscilloscope cyan)
- **Companion Pet & Turret Contract:** Accompanied by autonomous microcontroller buddy **Servo** (`follow: 110 px`, `range: 320 px`, `atkMs: 900 ms`, `+50%` damage on `W`), and deploys up to `3` heat-tracked PCB turrets (`Q` `maxActive: 3`, `heat: 0..100`).
- **Theme Lock:** Hardware bench robotics engineer — non-humanoid domed glass oscilloscope head with twin brass bench goggles, off-white ESD lab-coat apron draped over a hovering copper-trace PCB-workbench chassis, twin dorsal copper heat-sink fins and coil antennas, precision glowing-tip soldering iron lance, and miniaturized turret-deployer caliper claw.

### 1.2 Locked Archetype & Isometric Silhouette Read
- **Archetype ID:** `A7_CHASSIS_MECH` (Wheeled / Hover / Non-Human Tech Chassis — Hovering PCB-Workbench Variant)
- **Base Proportions (`H / ShW / WaistW / HipY / ShY / NeckY`):** `1.88 / 1.10 / 0.74 / 0.66 / 1.42 / 1.62`
- **Final Scale Multiplier `[H, W]`:** `[0.92, 0.96]` (applied atop `CHAMP_SCALE = 0.72`; hover base floats cleanly at `y = 0.08 +/- 0.045 m` above ground plane, facing `+Z`)
- **18-Unit Isometric Read (`FOV 32 deg`, `pitch 55 deg`):** Zero humanoid silhouette overlap: wide circular beveled **Copper-Trace PCB Hover Ring** underneath, broad crisp white ESD lab-coat shoulder cape, twin angled copper heat-sink fins + coil antennas behind the dome, bright domed oscilloscope head crowned by oversized brass goggles, and a long forward-pointing **Soldering Iron Lance** paired with an articulated caliper claw.

### 1.3 Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)
All 6 sockets match [`../../prompts/embedded.md`](../../prompts/embedded.md) with zero drift during hover bob or turn banking:

| Socket | Rig Node Path | Local Offset `(x, y, z)` | Primary VFX Consumers (`src/three/fx/skills/embedded.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propSolderLance -> tip` | `(0.00, 0.76, 0.00)` at glowing orange solder nib | `AA` jagged solder-arc probe origin, `Q` turret placement trace beam, `W` overclock crystal transmitter |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.28, 0.06)` (rotX `+PI/2`) | `W` quartz-oscillator voltage pulse, `R` remote capacitor detonator press |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.28, 0.06)` (rotX `+PI/2`) | Turret-deployer caliper claw, `E` coolant purge valve twist, `R` dual-capacitor grounding |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.24, 0.12)` | `W` global turret Overclock link hub, `E` Coolant Vent trigger ring, `R` command broadcast core |
| `head` | `torso -> headG -> head` | `(0.00, 1.76, 0.00)` | Oscilloscope dome center; pulses on `W` Overclock frequency sweep & `R` high-voltage arc |
| `feet` | `this.root` (ground-clamped below hover ring) | `(0.00, 0.04, 0.00)` | `Q` PCB solder-pad ground trace, `R` circuit-trace fault origin, hover downwash ring |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built in plain ES-module Three.js r160 (`proc.js` + `gear.js`). Replaces legacy box-body `P:robot:dome` with sculpted `LatheGeometry` oscilloscope glass, multi-joint articulated servo arms, and beveled PCB hover ring.

| Limb / Rig Node | Plain-JS Three.js r160 Primitives (Zero Box Clones) | Triangle Count (LOD0) | Material Groups |
| --- | --- | :---: | :---: |
| `chassisBase` (`hips -> chassisBase`, hover `y = 0.08`) | Wide octagonal chamfered green-teal PCB hover-ring deck (`ExtrudeGeometry`, `bevelThickness: 0.03`), beveled copper edge traces & gold contact fingers, underside circular thruster shroud (`LatheGeometry` `12` segs) with recessed cyan hover-emitter disc | `215 tris` | `matte`, `metal`, `accent` |
| `torso` (`hips -> torso`) | Compact cylindrical microcontroller chassis core (`LatheGeometry` `10` segs) draped in a flared split off-white ESD lab-coat apron (`ExtrudeGeometry` lapels + pocket meter), twin dorsal angled copper heat-sink fin stacks (`2x` beveled ribbed blocks) and twin coil whip antennas (`2x` tapered `CylinderGeometry` `6` segs + coil tip beads, secondary spring pivot) | `225 tris` | `matte`, `metal`, `accent` |
| `head` (`torso -> headG`) | Smooth glass oscilloscope hemisphere dome (`LatheGeometry` `14` segs) atop a brushed steel bezel collar, internal green-cyan waveform reticle arc, twin oversized cylindrical brass bench goggles (`2x` `CylinderGeometry` `10` segs + leather strap band) mounted across front dome | `180 tris` | `matte`, `metal`, `accent` |
| `armR` + `propSolderLance` | Articulated multi-joint servo arm (ball shoulder + `CylinderGeometry` upper arm + articulated `elbow` hinge + tapered forearm), precision soldering iron lance (`LatheGeometry` insulated grip, ventilated stainless barrel, sharp conical glowing orange solder nib extending to `+0.76`) | `145 tris` | `matte`, `metal`, `accent` |
| `armL` + `propCaliperClaw` | Articulated multi-joint servo arm (`8` segs + `elbow` hinge) terminating in a 3-prong miniaturized turret-deployer caliper claw (`3x` beveled curved `ExtrudeGeometry` jaws holding a tiny diagnostic cyan pin) | `115 tris` | `matte`, `metal`, `accent` |
| **Total (LOD0 High/Med)** | **Hover `chassisBase` + `torso`/fins + domed `head` + 2 articulated servo arms** | **`880 tris`** (budget `<= 900`) | **`<= 3` draw calls** |

- **Vertex-AO Bake Rule:** Smooth normals computed pre-merge; vertical AO baked from `0.74` at hover-ring underside, apron hem, and heat-sink recesses to `1.00` at dome apex, goggle rims, and copper fin crests.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

All 3 materials share one compiled shader program patched via `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`).

| Material Slot | Assigned Surfaces | Base Hex | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective Bloom Rule (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Off-white ESD lab coat apron, dark teal PCB solder-mask deck, insulated solder-iron handle, goggle strap | `#e0f7fa` (ESD lab coat), `#006978` (PCB solder mask), `#1e2a30` (insulation/joints) | `0.82` | `0.00` | `0.35` | `0x000000` idle; vertex-color AO (`0.74 -> 1.00`) maintains clean lab-coat drape folds. |
| **Mat 1 (`metal`)** | Copper PCB traces & dorsal heat-sink fins, brushed steel servo arms, caliper claw & solder barrel, brass bench goggles | `#d48248` (copper traces/fins), `#b8c2cc` (brushed steel), `#d4a23e` (brass goggles) | `0.30` | `0.86` | `0.85` | `0x000000` idle; warm copper speculars contrast crisply against cool cyan PCB/coat. |
| **Mat 2 (`accent`)** | Glowing orange solder-iron nib, cyan oscilloscope dome waveform/visor, underside hover-thruster ring, antenna tip status diodes | `#ff6a00` (solder nib), `#00bcd4` (oscilloscope dome & thruster), `#fff9c4` (overclock peak) | `0.12` | `0.10` | `1.00` | **Idle `< 0.90`:** `emissiveIntensity = 0.80` (hover boost stays `<= 0.88`, zero idle bloom halo). **Active Cast Peak `> 1.15`:** shifts to `1.85` amber-gold on `W` Overclock and `2.20` cyan-white on `R` Controlled Burst climax. |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) Tint Contract
- **Idle:** `uRimIntensity = 0.0`.
- **Overclock Active (`W`, `4000 ms`):** Subtle warm amber rim pulse (`#ff9800`, `0.50` breathing sync) mirroring overclocked turrets and Servo.
- **Skill Pulses:** `AA` (`0x00bcd4`, `0.9`, `0.14 s`), `Q` (`0x00e5ff`, `1.2`, `0.22 s`), `W` (`0xff9800`, `1.5`, `0.28 s`), `E` (`0x9be7ff`, `1.2`, `0.22 s`), `R` (`0x00ffff`, `2.0`, `0.35 s`).

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` — Precision Soldering Iron Lance):**
   - Length `0.80` local units (`weapon_tip` at glowing orange conical nib `+0.76`). Features a ribbed teal grip, perforated chrome cooling collar (`Mat 1`), and hot-orange `#ff6a00` ceramic heating tip (`Mat 2`) that brightens on `AA` and `Q` placement beams.
2. **Off-Hand Tool (`hand_l` — Miniaturized Turret-Deployer Caliper Claw):**
   - Articulated 3-prong brushed-steel bench pincer holding a faint cyan status pin. Opens wider during `Q (Deploy Turret)`, twists sharply on `E (Coolant Vent)` purge-valve gesture, and slams downward alongside `hand_r` on `R (Controlled Burst)`.
3. **Chassis Base & Dorsal Silhouette (`chassisBase` + Copper Heat-Sink Fins + Twin Coil Antennas):**
   - Octagonal PCB hover ring (`radius 0.44`) replaces humanoid legs completely, floating on a steady cyan thruster emitter (`Mat 2`). Rear copper heat-sink fins flare warm `#ff9800` (`1.55` emissive) during `W (Overclock)` and flash crisp frost-cyan `#9be7ff` on `E (Coolant Vent)`.
4. **Companion Pet Sync (Servo):**
   - Autonomous microcontroller buddy orbiting at `110 px` follow offset shares Volt's exact 3-role PBR palette (`#006978` PCB body, `#d48248` copper trim, `#00bcd4` visor shifting `#ff9800` during `W` `+50%` pet damage buff).

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero heap allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` hover/recovery).

### 5.1 Hover-Pinned `IDLE` & Office-Prop Fidget
- **Archetype Posture (`A7_CHASSIS_MECH` — Hover Variant):** Zero leg drift; entire `chassisBase` floats smoothly above ground at `y = 0.08 + sin(t * 2*PI / 1.9) * 0.045 m` (`1.9 s` gyro period). Domed oscilloscope head performs crisp mechanical `+/- 0.25 rad` sensor sweeps every `3.2 s` while twin antenna LEDs blink in a deterministic diagnostic pattern.
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.6 s` duration, `0.08 s` cancel blend):**
  - *Optic Focus & Solder Tap:* Left caliper claw rises to adjust the brass bench goggles (`0.35 s`) while right soldering iron taps twice in mid-air with a tiny non-blooming cyan/orange diagnostic blink (`0.80 -> 0.88`), then dome snaps back forward.

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint — Hover Override)
- **Hover Physics:** Zero stride leg animation. Instead, `chassisBase` and `torso` pitch forward smoothly proportional to horizontal speed (`Walk 70-259 px/s: +0.16 rad`, `Run 260-419 px/s: +0.24 rad`, `Haste Sprint >= 420 px/s: +0.30 rad`), bank dynamically into turns (`roll = clamp(-yawVel * 0.14, -0.35, 0.35)`), and ramp underside thruster glow by `+20%` (strictly capped `< 0.90` idle bloom threshold). Teleport filter `TELEPORT_PX = 500`.
- **Secondary Spring (`omega = 14 rad/s`, `zeta = 0.72`):** Twin dorsal coil antennas and lower ESD lab-coat apron tails flex backward proportionally to speed and yaw acceleration, clamped at `+/- 0.55 rad`.

### 5.3 `BASIC_ATTACK` (`RANGED_RIFLE_SNAP` — 3-Beat Solder Probe Shot)
- **Duration:** `0.30 s` (scaled inversely with Attack Speed), firing `470 px` jagged cyan solder-arc bolt from `weapon_tip`.
  1. **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `30 ms` capacitor charge):** Servo `armR` braces forward along `+Z`, `armL` caliper locks under elbow for stability; solder nib brightens.
  2. **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Sharp axial kickback (`-0.14 m` lance recoil + `+0.16 rad` tip climb, bolt emitted at `p = 0.36`, `atkRecoil -0.14 m`).
  3. **Beat C — Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Mechanical servo damp returns lance to level aim while hover motion continues uninterrupted.

### 5.4 Per-Slot `Q / W / E / R` Cast Archetypes & 5-Beat VFX Sync

| Slot | Skill Name | Cast Archetype | Beat 1-2 Wind-Up & Telegraph | Beat 3 Pre-Impact Hold (`holdDip`) & Climax | Beat 4-5 Payload & Recovery | Rim & Recoil Hooks |
| :---: | --- | --- | --- | --- | --- | --- |
| **Q** | Deploy Turret (`place`, `range 650 px`, `max 3`) | `cast_slam` | `armR` points solder lance at target pad (`0-55 ms`) while `armL` caliper opens wide overhead (`-2.0 rad`). | `60 ms` PCB anchor drop-shadow lock (`hipsY -0.06` hover dip) -> sharp downward planting snap (`armL/armR -> +0.55 rad`) matching vertical turret tripod lock. | Crisp hover rebound (`0.16 s`) back to level float. | `pulseRim(0x00e5ff, 1.4, 0.32)`, `triggerCastRecoil('q', 0.42)` |
| **W** | Overclock (`objcmd`, `4000 ms`, `2x` fire/heat + Servo `+50%`) | `cast_channel` | Both servo arms draw inward to `chest` (`armL/armR -1.35 rad`), oscilloscope dome tilts upward (`-0.18 rad`), hover rises `+0.06 m` (`0-65 ms`). | `65 ms` quartz-oscillator buzz stillness (`scale 0.95`, `18 Hz` micro-vibe) -> explosive dual-arm fling outward (`armL/armR -2.25 rad`), copper fins & dome blazing amber `1.85` HDR. | Open-arm conduit hold (`0.22 s`) while global `24 fps` voltage links snap to turrets; smooth descent (`0.18 s`). | `pulseRim(0xff9800, 1.8, 0.42)`, `triggerCastRecoil('w', 0.44)` |
| **E** | Coolant Vent (`objcmd`, annulus `110-260 px`, `heat -> 0`) | `cast_sweep` | `armL` caliper grips invisible purge valve and coils torso `-1.10 rad` yaw (`0-50 ms`). | `55 ms` pressure-valve hiss torsion hold -> rapid `120 deg` counter-twist whip (`armL` yanking valve open) releasing frost mist jets across all turrets. | Stabilizing gyro counter-bank (`0.16 s`) as dorsal fins flash cool cyan. | `pulseRim(0x9be7ff, 1.5, 0.36)`, `triggerCastRecoil('e', 0.36)` |
| **R** | Controlled Burst (`objcmd`, detonates all turrets, heat-scaled) | `cast_channel` | Both servo arms raise high gripping a remote capacitor switch (`armR/armL -2.1 rad`), hover elevates `+0.10 m`, dome pulses rapid cyan (`0-85 ms`). | `95 ms` high-pitched capacitor whine implosion dip (`scale 0.93`) -> violent downward two-hand detonator slam + outward blast recoil (`torso pitch +0.30 rad`), dome & fins hitting `2.20` HDR. | Sustained conduit recoil (`0.24 s`) through multi-turret PCB fault-line eruption; smooth gyro level-out (`0.20 s`). | `pulseRim(0x00ffff, 2.2, 0.55)`, `triggerCastRecoil('r', 0.52)` |

### 5.5 Reactive Combat States
- **`HIT_FLINCH` (`0.10 s` Additive):** `torso.rotation.x -0.14 rad`, `torso.rotation.z +/- 0.12 rad` gyro wobble, `headG.rotation.x +0.10 rad` dome jolt, immediately self-righted by hover stabilizer without breaking movement.
- **`CC_OVERRIDE`:** Adapted cleanly for `A7_CHASSIS_MECH` (`cc:stun`/`cc:suppress` hover drops to `y = 0.03` with sputtering tilt and `20 Hz` dome wobble; `cc:airborne` chassis tumbles aloft with servo arms tucked + `0.12 s` bounce on touchdown; `cc:root` hover thruster strains forward `+0.26 rad` locked over ground anchor; `cc:charm` serene elevated hover drift; `cc:fear` erratic gyro wobble + flailing servo arms).
- **`RECALL` (`RECALL_MS`):** `0.00 -> 0.25 s` hover chassis lowers onto three extendable bench stabilization pads (`y = 0.02`); mid-loop Volt projects a miniature diagnostic schematic from `hand_l` and solders a tiny circuit board in mid-air; final `0.60 s` thruster flares (`uRimIntensity 0.0 -> 1.85`), lifts `+0.22 m`, and vanishes in `0.08 s`.
- **`DEATH` (`0.65 s`):** `0.00 -> 0.18 s` hover power cuts abruptly, chassis drops onto ground (`y -> 0.00`) with violent tilt; `0.18 -> 0.50 s` topples sideways (`hips.rotation.x -> -1.40 rad`, `12%` bounce at `p = 0.78`), servo arms going limp; `0.50 -> 0.65 s` oscilloscope dome, thruster ring, and orange solder nib flicker twice (`0.80 -> 0.1 -> 0.5 -> 0.0`) like a brownout power-off and extinguish completely.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 3D Champion Select Showcase (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`SWAP_ANIM_S = 0.42 s`, `HERO_Y = 0.08`, `heroScale = 1.25`):** Spawns at `HERO_Y + 0.35 m` (`scale 0.72`), drops into a damped hover-thruster catch at `t = 0.18 s` (smooth magnetic bounce instead of knee bend, `sy: 0.90 -> 1.0`), plinth ring pulse, and cyan `pulseRim(0x00bcd4, 1.65, 0.42)`.
- **Turntable Fidget (`5.5 s` idle timer):** Plays the Brass Goggle Adjust & Solder Diagnostic Tap fidget automatically while dome performs crisp `+/- 0.25 rad` sweeps.
- **Q / W / E / R Preview Poses:** Triggers exact mapped cast poses (`Q` turret drop slam, `W` Overclock amber channel, `E` Coolant Vent valve whip, `R` Controlled Burst dual-hand detonator slam) with synced dome/fin emissive flares.
- **Lock-In Signature Salute (`LOCK_ANIM_S = 0.80 s`):** Volt hovers up `+0.10 m`, taps the glowing orange solder lance against the steel caliper claw to pop a bright diagnostic spark, and tilts the brass goggles confidently toward the camera, synced to `pulseRim(0xf0d58a, 2.35, 0.85)` and golden ring surge.

### 6.2 Quality Tier LOD & Reduced Motion Rules
| Quality Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`880 tris`), smooth 14-seg dome, brass goggles, ribbed copper heat-sink fins & 3-prong caliper | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Hover bob, turn banking, 2nd-order antenna/apron springs & fidgets; `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`880 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | Hover bob, turn banking, 1st-order spring damp & fidgets; `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`460 tris` <= `480` cap; 8-seg dome, merged solid fin blocks, simplified 2-prong claw, core hover PCB + dome + lance silhouette intact) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Secondary springs & banking disabled (gentle hover kept); `castShadow = false` |

- **Reduced Motion (`setReducedMotion(true)`):** Clamps hover bob/fidget amplitude to `0.35x`, disables antenna spring overshoot, and disables `HIT_FLINCH` dome jolt.

### 6.3 5-Point Visual & Technical Acceptance Checklist
- [ ] **Unlit Black-Fill Silhouette Test (18-Unit Zoom, 55-deg Pitch):** Pure black material override reads unmistakably as Volt (non-humanoid domed oscilloscope head + twin goggles + octagonal hover PCB deck + twin dorsal fins/antennas + soldering lance), clearly distinct from `cloudy`, `router`, and `mod`.
- [ ] **6-Socket Alignment Check:** Triggering `AA`, `Q`, `W`, `E`, `R` in VFX Practice Ground aligns solder bolts and turret beam to `weapon_tip` (`+0.76`), Overclock links to `chest`, and dome pulse to `head` with zero hover-bob drift.
- [ ] **Zero Idle Bloom Discipline:** Under `UnrealBloomPass(threshold: 1.06)`, idle oscilloscope dome, orange solder tip, and hover thruster (`0.80`, `<= 0.88` while moving) produce zero white bloom halo; selective bloom fires strictly during `Q`/`W`/`E`/`R` climax windows (`> 1.15`).
- [ ] **Zero Per-Frame Heap Allocations & Hover Bounds:** `evaluatePose` allocates `0` objects per frame; hover clearance stays strictly deterministic (`y = 0.08 +/- 0.045 m`, grounded on `DEATH`/`RECALL`) with `maxDeltaAngle <= 0.45 rad/frame`.
- [ ] **Programmer-Office Theme Lock:** Embedded hardware-bench engineer identity (oscilloscope dome, brass goggles, ESD lab coat, copper PCB hover deck, soldering iron) verified with zero generic sci-fi robot tropes or raw emojis.
