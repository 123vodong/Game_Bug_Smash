# Three.js 3D Character Model, PBR Material & Animation Brief: Mod (`mod`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Silhouette Matrix Lock:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md) (Batch 4, #24)  
**Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/mod.md`](../../prompts/mod.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Metadata (`shared/moba/champions.js`)
| Field | Value |
| --- | --- |
| **ID / Name / Title** | `mod` / **Mod** — *the Community Moderator* |
| **Role / Lane** | Warden / Support |
| **Blurb** | "Closes threads. Opens a very large cooldown." |
| **Attack Type / Range** | Ranged (`460 px` / `4.60 m` at world scale `S = 0.01`) |
| **Authoritative Color Hex** | `#7a8aa0` (`0x7a8aa0`) |
| **Authoritative `look` Spec** | `{ outfit: 'hoodie', hat: 'headset', prop: 'hammer', palette: [0x7a8aa0, 0xe04848] }` |
| **Legacy Rig Replaced** | `LOOK.mod = ['P:robot', null, null]` (generic un-beveled robot cube rig) |
| **VFX Brief Cross-Link** | [`../../prompts/mod.md`](../../prompts/mod.md) (`q: flagPin`, `w: ruleWall`, `e: muteHammer`, `r: noFlyZone`) |

### 1.2 Locked Archetype & Isometric Silhouette Read
- **Locked Archetype:** **`A7_CHASSIS_MECH`** (Hover / Non-Human Tech Chassis)
- **Base Archetype Proportions:** `H = 1.88 / ShW = 1.10 / WaistW = 0.74 / HipY = 0.66 / ShY = 1.42 / NeckY = 1.62` (hover clearance centered over `y = 0.00`, front facing `+Z`, scaled by `CHAMP_SCALE = 0.72`).
- **Final Scale Multiplier `[H, W]`:** `[1.05, 1.02]`
- **Isometric Silhouette Read (18-Unit Camera Zoom, 55-deg Pitch):** Zero humanoid clone — an **Armored Steel-Gray Moderation Sentinel Hover-Sled Chassis** (`chassisBase`) topped by a charcoal cowl-draped server-sentinel torso, a smooth **Glowing Visor-Headset Sensor Dome** with dual moderator earcups and boom mic, a hovering **"READ RULES" Shoulder Holo-Plate** on the left pauldron, a holographic warning-flag projector in `hand_l`, and a massive oversized **Crimson-Stamped Ban-Hammer** mounted on the articulated right servo arm (`hand_r`). Unmistakably distinct from `embedded` (oscilloscope dome + PCB ring), `cloudy` (white cloud pod + folding wings), and `router` (quad Wi-Fi antennas + tri-wheel base).

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)
All 6 sockets are exposed through `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` for `src/three/fx/skills/mod.js`:

| Socket Name | Rig Node Path | Authoritative Local Offset `(x, y, z)` | Primary VFX & Gameplay Consumers |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, 0.78, 0.06)` (glowing crimson Ban-Hammer strike face along `+Y` prop axis, projecting `+Z` under `handslot.r` `+PI/2` X-rotation) | AA steel moderation-badge launch, Q `Flag Post` stake toss, E `Mute` hammer snap, R lockdown driver |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.46, 0.06)` (`rot.x = +PI/2`) | Articulated servo wrist / Ban-Hammer pivot |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.46, 0.06)` (`rot.x = +PI/2`) | W `Rules of Engagement` hex-firewall projection palm, Q `Flag Post` emitter, boom-mic mute tap |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.24, 0.14)` (`shY - 0.18` armored sentinel chest plate) | W projectile-absorb `-1s CD` pulse receiver, Reactive Fresnel rim focus |
| `head` | `torso -> headG -> head` | `(0.00, 1.80, 0.00)` (`neckY + 0.18` headset-visor dome center) | Mechanical sensor-sweep pivot, status/CC crown alignment |
| `feet` | `this.root` (ground-clamped below hover sled) | `(0.00, 0.04, 0.00)` | Hover downwash ring, authoritative `telegraph.js` pin/firewall/no-fly octagon alignment, `DEPTH_FADE_GLSL` floor seams |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly with plain-JS Three.js r160 procedural geometries merged per articulated module (`mergeGeometries([matteGeo, metalGeo, accentGeo], true)`), zero raw cube torsos or humanoid clones, cached once per `champId` in `src/three/units/proc.js`.

| Limb Group / Node | Sculpted Three.js r160 Primitives | Material Buckets | LOD0 Triangles (`high`/`med`) | LOD1 Triangles (`low`) |
| --- | --- | --- | :---: | :---: |
| **`torso`** (Armored Sentinel & Cowl) | Chamfered octagonal armored moderation chassis core (`ExtrudeGeometry` beveled heavy steel-gray chest & dorsal server vents), draped charcoal moderator hood-cowl shoulders (`ExtrudeGeometry`), recessed chest status LED bar, and twin rear heatsink fins. | `Mat 0` (slate-steel armor, charcoal cowl), `Mat 1` (machined shoulder bumpers, vent louvers), `Mat 2` (amber/crimson chest status strip) | `222` | `116` |
| **`head`** (Visor-Headset Dome) | Smooth domed `LatheGeometry` armored visor-sensor helmet (`12` radial segments) with recessed dark crimson visor slit, flanked by heavy oversized moderator headset earcups (`2x` beveled `CylinderGeometry`), steel headband yoke, and articulated boom microphone with red mute-tip LED. | `Mat 0` (cowl helmet, earcups), `Mat 1` (headset yoke, mic stalk), `Mat 2` (crimson visor bar + boom mute LED) | `152` | `80` |
| **`armL`** (Multi-Joint Projector Servo) | Articulated 2-segment robotic servo arm (`CylinderGeometry` upper strut + spherical `elbow` joint collar + beveled armored forearm guard) terminating in a 3-prong holographic projector emitter claw (`handslot.l`). | `Mat 0` (arm guard), `Mat 1` (servo joint, emitter prongs), `Mat 2` (warning-flag projector lens) | `92` | `48` |
| **`armR`** (Heavy Ban-Hammer Servo) | Reinforced multi-joint heavy servo arm (`CylinderGeometry` + piston collar + wide forearm housing) engineered to heft the oversized Ban-Hammer (`handslot.r`). | `Mat 0` (heavy guard), `Mat 1` (hydraulic piston, wrist clamp) | `92` | `48` |
| **`chassisBase`** (Armored Hover-Sled) | Zero humanoid legs: wide beveled octagonal **Armored Hover-Sled Chassis** (`LatheGeometry` outer skirt + `ExtrudeGeometry` heavy steel front bumper rails + underside glowing hover thruster ring at `y = 0.08 +/- 0.045 m`), banking and pitching with movement. | `Mat 0` (sled armor skirt), `Mat 1` (steel front bumper rails), `Mat 2` (underside hover thruster glow + amber hazard strip) | `136` | `68` |
| **Secondary Node (`rulesPlate`)** | Cantilevered left-shoulder holographic **"READ RULES"** warning display plate (`ExtrudeGeometry` thin beveled frame + crisp glowing crimson/amber warning bezel, `2-frame` spring micro-bob). | `Mat 1` (shoulder mount arm), `Mat 2` (crimson-amber holo-plate face) | `48` | `18` (rigidly parented) |
| **Weapons (`hand_r` + `hand_l` Props)** | Oversized Heavy Anodized **Crimson Ban-Hammer** (`112` tris: turned steel shaft, chamfered double-bevel machined hammer block with glowing crimson `"BANNED"` stamp face) + Off-Hand Warning-Flag Projector Emitter Ring (`34` tris) via `gear.js`. | `Mat 0`, `Mat 1`, `Mat 2` | `146` | `78` |
| **TOTAL** | **All modules merged by material slot (`<= 3` draw calls)** | **3 pooled PBR roles (`bs-champ-rim-v1`)** | **`888 tris` (`<= 900`)** | **`456 tris` (`<= 480`)** |

- **Draw-Call Budget:** `<= 3` draw calls on `high`/`med` (`3` pooled PBR roles + shared ground ring); `1` draw call on `low` (`lite: true`).
- **Baked Vertical Vertex-AO Gradient:** Smooth mechanical vertical AO baked from `0.72` at hover-sled underside and servo recesses up to `1.00` at armored shoulders, headset yoke, and hammer crown.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

All 3 materials use `MeshStandardMaterial` with `RoomEnvironment` IBL and `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`).

| Material Slot | Role & Surface Coverage | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective Bloom Rule (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Slate-steel armor plating & hover-sled skirt (`#5c6b7e`), charcoal hood cowl & hammer grip wrap (`#242a33`), dark matte headset housings (`#2c333f`) | `#5c6b7e`, `#242a33`, `#2c333f` | `0.80` | `0.00` | `0.35` | `emissive: 0x000000`, `emissiveIntensity: 0.0`. Industrial slate armor anchors the authoritative Warden silhouette. |
| **Mat 1 (`metal`)** | Heavy machined steel Ban-Hammer head, hover-sled front bumper rails, servo pistons, headset yoke, vent louvers (`#a4b2c2`) | `#a4b2c2` | `0.30` | `0.86` | `0.85` | `emissive: 0x000000`, `emissiveIntensity: 0.0`. Bright brushed steel specular highlights make the hammer and hover bumpers pop at 18-unit zoom. |
| **Mat 2 (`accent`)** | Crimson Ban-Hammer stamp face, visor-dome bar, boom-mic mute LED, hover thruster ring (`#e04a48` / `#e04848`), amber shoulder warning strip (`#ffb347`), slate-cyan firewall emitter (`#9fb4d0`) | `#e04a48`, `#ffb347`, `#9fb4d0` | `0.14` | `0.12` | `1.00` | **Idle:** `#e04a48` / `#ffb347` @ `0.78` linear (`< 0.90`, strictly zero idle bloom halo; thruster ramps `+20%` during sprint while clamped `<= 0.88`). **Active Casts:** Q/W peak `1.55 - 1.85` (`> 1.15`); **E (`Mute`)** and **R (`Community Guidelines`)** climax peak `2.40` (`#e04848` / `#ffffff`). |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) State Tints
- **Idle:** `uRimIntensity = 0.0`.
- **Hover / Target Highlight:** `uRimColor = 0x7a8aa0`, `uRimIntensity = 0.45`.
- **Q (`Flag Post`):** `pulseRim(0xe04848, 1.35, 0.30 s)`.
- **W (`Rules of Engagement`):** `pulseRim(0x9fb4d0, 1.5, 0.35 s)` (brief cyan-slate flash on each `-1s CD` absorbed projectile).
- **E (`Mute`):** `pulseRim(0x8893a6, 1.6, 0.36 s)`.
- **R (`Community Guidelines`):** `pulseRim(0xe04848, 2.0, 0.50 s)`.

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

### 4.1 Primary Weapon (`hand_r`): Oversized Crimson Ban-Hammer
- **3D Construction:** Heavy `0.80 m` machined steel shaft (`CylinderGeometry`, `Mat 1` with charcoal ribbed grip `Mat 0`) capped by an oversized chamfered industrial hammer head (`0.36 m` wide x `0.24 m` tall, `ExtrudeGeometry`, `Mat 1`), featuring a recessed glowing crimson stamp plate (`Mat 2` `#e04a48`) on the front strike face and twin warning stripes along the flanks.
- **Socket Anchor:** `weapon_tip` locks cleanly to the glowing front crimson stamp face `(0, 0.78, 0.06)` for AA moderation-badge launches, Q Flag Post launches, and E Mute slams.

### 4.2 Off-Hand Prop (`hand_l`): Holographic Warning-Flag Projector Emitter
- **3D Construction:** Tri-prong machined steel claw (`Mat 1`) cradling a recessed cyan-crimson emitter lens (`Mat 2`) mounted on `handslot.l`, extending flat forward when raising the `420 x 28 px` W `Rules of Engagement` hex-firewall or launching Q `Flag Post` markers.

### 4.3 Shoulder & Base Anchors (`rulesPlate` + `chassisBase`)
- **Floating "READ RULES" Shoulder Holo-Plate:** Cantilevered above the left pauldron (`Mat 1` articulated strut + `Mat 2` thin crimson-amber header plate), immediately establishing the moderator motif from top-down camera angles.
- **Armored Hover-Sled Chassis (`chassisBase`):** Wide beveled armored hover deck with underside thrust ring floating cleanly at `y = 0.08 +/- 0.045 m` (zero leg clipping or ground drift).

### 4.4 Live Kit Visual Feedback (Zero Stance Swap)
- **No Stance Swap:** Mod operates in a single vigilant Warden sentinel mode.
- **Live Active Object Indicators:** Subtle 3-pip LED counter along the chest status strip (`0.45 -> 0.82` non-blooming) mirrors `0..3` active Q `Flag Post` pins; when W `Rules of Engagement` absorbs enemy projectiles, the chest status strip flashes crisp `#9fb4d0` slate-cyan on each `-1s` cooldown shave.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` recovery).

### 5.1 Ground-Pinned `IDLE` & Signature Office-Prop Fidget
- **Base `A7_CHASSIS_MECH` Idle:** `1.9 s` smooth gyroscopic hover bob (`chassisBase` floats cleanly at `y = 0.08 +/- 0.045 m`, zero leg drift), upright sentinel torso resting the heavy Ban-Hammer poised in `hand_r`, domed headset head executing crisp mechanical `+/- 0.25 rad` sensor sweeps every `3.2 s`, and deterministic status-LED blinks on the chest bar and headset boom mic.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.6 s` duration — Hefting Ban-Hammer / Boom-Mic Check):** Mod lifts the heavy Ban-Hammer with a brief authoritative two-hand heft (`0.45 s`), taps the glowing red mute tip of his headset boom mic twice with `hand_l` (`0.35 s`), and settles smoothly back into sentinel hover (cancels in `0.08 s` on input).

### 5.2 `LOCOMOTION` (Hover Walk / Run / Haste Sprint)
- **Zero Humanoid Stride (`A7_CHASSIS_MECH` Hover Override):**
  - **Walk (`70 - 259 px/s`):** Smooth hover glide pitching `chassisBase` forward `+0.18 rad`, gentle turn banking (`roll = clamp(-yawVel * 0.14, -0.35, 0.35)`).
  - **Run (`260 - 419 px/s`):** Assertive sentinel pursuit glide pitching forward `+0.24 rad`, Ban-Hammer swept cleanly outboard to balance hover momentum, `"READ RULES"` shoulder plate lags turn rate via damped 2nd-order spring (`omega = 14, zeta = 0.72`).
  - **Haste Sprint (`>= 420 px/s`):** Deep `+0.30 rad` forward hover pitch, `0.04` Z-stretch, underside hover thruster glow ramps `+20%` (strictly capped `< 0.90` idle bloom gate), and subtle hover downwash dust rings trail from `feet` (`high`/`med` quality).

### 5.3 `BASIC_ATTACK` (`RANGED_RIFLE_SNAP`, `0.32 s` nominal scaled by AS)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`):** Right servo arm braces the Ban-Hammer horizontally along `+Z` like a heavy badge-launcher rail, synced to the VFX `30 ms` badge-flick hold on `weapon_tip`.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Crisp axial servo kickback (`-0.14 m` hammer-rail recoil + `0.18 rad` upward kick) launching the spinning steel moderation-badge disk at `p = 0.36`; hover chassis continues gliding smoothly without pausing.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Hydraulic servo re-centers hammer swiftly into sentinel ready stance.

### 5.4 Per-Slot `Q`, `W`, `E`, `R` Cast Archetypes & 5-Beat VFX Sync
| Slot & Skill (`fx`) | Cast Archetype | Beat 1-2 Wind-Up & Telegraph Pose | Beat 3 Hold (`holdDip`) & Climax Frame | Beat 4-5 Recovery & Hooks |
| --- | :---: | --- | --- | --- |
| **Q — Flag Post** (`flagPin`) | `cast_thrust` | Torso coils `-0.40 rad`, `hand_l` projector aligns along target coordinate (`<= 650 px`, `armMs: 300 ms`), `hand_r` Ban-Hammer prepped to launch the folded flagpole stake. | **`45 ms` pole-plant hold** -> crisp forward servo thrust (`armR -1.65 rad`, `prop pz +0.26`, torso `+0.22 rad`) launching the visible crimson pennant stake. | Crisp hydraulic return (`0.14 s`). `pulseRim(0xe04848, 1.4, 0.32)`, `triggerCastRecoil('q', 0.40)`. |
| **W — Rules of Engagement** (`ruleWall`) | `cast_slam` | Hover chassis rises slightly (`+0.10 m`), `hand_l` projector palm lifts high perpendicular to aim framing the `420 x 28 px` corridor. | **`60 ms` barrier-raise hold** -> decisive downward-forward palm stamp (`armL -> +0.75 rad`, `chassisBase` dips `-0.08 m`) snapping the curved faceted hex-firewall upward. | Immediate sentinel re-level (`0.16 s`). `pulseRim(0x9fb4d0, 1.6, 0.38)`, `triggerCastRecoil('w', 0.45)`. |
| **E — Mute** (`muteHammer`) | `cast_slam` | `hand_r` hoists the massive crimson Ban-Hammer high overhead (`armR -2.65 rad`, `chassisBase` lifts `+0.14 m`) locking acoustic beam onto target champion (`<= 600 px`). | **`55 ms` audio-cut implosion hold** at hammer apex -> heavy vertical mute-hammer stamp (`armR -> +0.85 rad`, `torso pitch +0.34 rad`) collapsing the crossed-microphone silence core over target `head`. | Crisp upright recoil settle (`0.16 s`). `pulseRim(0x8893a6, 1.7, 0.38)`, `triggerCastRecoil('e', 0.48)`. |
| **R — Community Guidelines** (`noFlyZone`) | `cast_channel` | Hover chassis ascends `+0.16 m`, both servo arms draw inward to `chest` (`armL/armR -1.40 rad`) while Ban-Hammer charges overhead across `delay: 300 ms` as 8 octagonal stanchions align around `360 px` perimeter. | **`90 ms` lockdown-buzzer hold (`[210, 300 ms]`)** inward charge compression (`scale 0.94`) -> explosive dual-arm outward enforcement slam at `t = 300 ms` (`armL/armR -2.35 rad`) locking all 8 crimson anti-dash laser stanchions into the floor. | Measured gyroscopic descent to hover plane (`0.18 s`). `pulseRim(0xe04848, 2.1, 0.55)`, `triggerCastRecoil('r', 0.52)`. |

### 5.5 Reactive Combat States
- **`HIT_FLINCH` (`0.10 s` Additive):** Upper sentinel torso kicks `-0.14 rad` pitch / `+/- 0.10 rad` roll and visor dome tilts `+0.12 rad` without halting hover glide or skill animations.
- **CC Overrides (`cc:*` tags, `0.10 s` cross-fade):** `cc:stun`/`cc:suppress` dips hover chassis low with dizzy visor-dome wobble (`sin(t * 20) * 0.22`); `cc:airborne` tumbles hover chassis cleanly with `0.12 s` landing compression; `cc:root` locks `chassisBase` directly over `feet` pitching `+0.26 rad` forward straining against tether; `cc:charm` gentle high float; `cc:fear` erratic yaw spin with arms raised.
- **`RECALL` (`RECALL_MS`):** Hover sled lowers cleanly into stationary park (`0.00 - 0.25 s`), Mod summons a translucent holographic moderation queue panel above `hand_l` and rapidly stamps three `"THREAD LOCKED"` verdicts with his Ban-Hammer (`0.25 -> RECALL_MS - 0.60 s`), then lifts `+0.18 m` under a `uRimIntensity 0.0 -> 1.85` slate-crimson upload beam.
- **`STANCE_SWAP`:** Not applicable (`mod` has no stance-swap ability).
- **`DEATH` (`0.65 s`):** Hover thruster cuts out (`0.00 - 0.18 s`), armored hover-sled drops heavily onto the arena floor (`hipsY -> 0.24`, `12%` heavy metallic bounce at `p = 0.78`), torso slumps forward (`hips.rotation.x -> -1.40 rad`), Ban-Hammer thuds down beside `hand_r`, and `Mat 2` visor bar, thruster ring, `"READ RULES"` plate, and Ban-Hammer crimson stamp flicker twice (`0.78 -> 0.10 -> 0.55 -> 0.0`) before powering down completely.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 `champ-stage3d.js` Showcase Hooks
- **Hero Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`easeOutBack`), hover thrusters flare at `t = 0.18 s` cushioning touchdown onto the hexagonal plinth (`sy: 0.88 -> 1.0`), plinth ring pulse, and `pulseRim(0xe04848, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Automatically executes Mod's mechanical visor-dome sensor sweep, heavy Ban-Hammer heft, and headset boom-mic mute tap.
- **Q / W / E / R Preview Poses (`triggerPose(slot)`):** Plays `cast_thrust` Flag Post launch (Q), `cast_slam` hex-firewall raise (W), `cast_slam` Mute Ban-Hammer drop (E), and `cast_channel` Community Guidelines enforcement flare (R) with `triggerCastRecoil(slot, 0.32)`.
- **Lock-In Signature Salute (`0.75 s`, `LOCK_ANIM_S = 0.80 s`):** Mod hoists the massive crimson Ban-Hammer overhead and drives its steel butt decisively onto the hexagonal plinth ("Thread Closed") while his `"READ RULES"` plate flashes and `pulseRim(GOLD_HEX, 2.35, 0.85)` surges across the armored chassis.

### 6.2 Quality Tier LOD & Reduced Motion Contract
| Quality Tier | Mesh & Triangle Budget | Materials & Secondary Motion | Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 armored hover-sled chassis, visor-headset dome, articulated servo arms, `"READ RULES"` shoulder plate, heavy Ban-Hammer (`888 tris`, `<= 3` draw calls) | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` + 2nd-order `rulesPlate` spring + gyro hover + sensor sweep | `castShadow = true` (`2048` map) |
| **`med`** | Full LOD0 (`888 tris`, `<= 3` draw calls) | 3-role PBR + IBL + Fresnel rim + 1st-order damped `rulesPlate` + gyro hover | `castShadow = true` (`1024` map) |
| **`low` (`lite: true`)** | Simplified LOD1 (`456 tris <= 480`, louver fins/boom mic/piston details omitted, shoulder plate welded) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled, springs disabled | `castShadow = false` |

- **`setReducedMotion(true)`:** Scales hover bob and fidget amplitude to `0.35x`, disables `rulesPlate` spring overshoot, disables hit-flinch visor kick, and suppresses hover downwash dust rings.

### 6.3 5-Point Visual & Technical Verification Checklist
1. **Unlit Black-Fill Silhouette Test (18-Unit Isometric Zoom):** Verify wide armored hover-sled base (zero legs), smooth headset-visor dome, cantilevered `"READ RULES"` shoulder plate, and oversized right-hand Ban-Hammer distinguish Mod immediately from `embedded`, `cloudy`, and `router` under `#000000` material override.
2. **6-Socket VFX Alignment Audit:** Verify `weapon_tip` aligns to the Ban-Hammer crimson strike face on AA/Q/E, `hand_l` projects W hex-firewall, `chest` receives W `-1s CD` absorb pulses, and `feet` centers R `360 px` octagonal no-fly stanchions.
3. **Zero Idle Bloom Verification:** Confirm `Mat 2` visor bar, `"READ RULES"` plate, hover thruster ring, and Ban-Hammer stamp (`0.78 < 0.90`, sprint thruster `<= 0.88`) emit zero white bloom halo when idle under `UnrealBloomPass(threshold: 1.06)`, blooming strictly during active casts (`> 1.15`, peak `2.40` on E/R).
4. **Zero Per-Frame Heap Allocations & Smooth Blend Gate:** Confirm `0` runtime allocations in `evaluatePose()`, zero 1-frame limb pops (`maxDeltaAngle <= 0.45 rad/frame`), and deterministic hover clearance (`y = 0.08 +/- 0.045 m`) with `feet` clamped cleanly at `y = 0.04`.
5. **Programmer-Office Theme Lock:** Confirm armored moderation sentinel hover-sled, headset visor dome, `"READ RULES"` holo-plate, warning-flag projector, and crimson Ban-Hammer completely replace the legacy `P:robot` cube clone.
