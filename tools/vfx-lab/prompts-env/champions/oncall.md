# Three.js AAA Character Model, PBR & Animation Brief — Pager (`oncall`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Silhouette Contract:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Directory Index:** [`README.md`](../README.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/oncall.md`](../../prompts/oncall.md)  
**Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| **Champion ID / Name** | `oncall` / **Pager** — *the On-Call SRE* |
| **Role / Lane** | Jungler / `jungle` |
| **Attack Type / Range** | Melee / `140 px` (`1.40` scene units at `S = 0.01`) |
| **Primary Color Hex** | `#ff5252` |
| **Office Look (`look`)** | `outfit: 'hoodie'`, `hat: 'sleepmask'`, `prop: 'pager'`, `palette: [0x2b2d42, 0xff5252]` |
| **Legacy Rig Replaced** | Generic `ProcRig P:tall:hood` cylinder clone -> Authored Procedural `A8_MOBILITY_RIDER` Rig |
| **Locked Archetype** | **`A8_MOBILITY_RIDER`** (Action-Prop Specialist) |
| **Base Archetype Proportions** | `H: 2.04` / `ShW: 0.96` / `WaistW: 0.62` / `HipY: 0.84` / `ShY: 1.56` / `NeckY: 1.74` |
| **Final `[H, W]` Scale Multiplier** | **`[1.02, 1.00]`** (applied on top of `CHAMP_SCALE = 0.72`, feet pinned at `y = 0.00`, facing `+Z`) |
| **Isometric Silhouette Read (18u Zoom)** | Pushed-up navy sleepmask resting across forehead over a rumpled midnight-indigo 3-AM hoodie, single-ear **SRE Comms Headset** with glowing boom mic, towering **Multi-Antenna Emergency Pager Pack** crowned by dual high-gain whip antennas and a spinning red strobe beacon mast, chunky backlit 90s **Incident Pager Brick** in `hand_r`, and tangled coiled-cord handset / 5-Whys incident clipboard in `hand_l`. |

### Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)

All sockets expose deterministic `getSocketWorldPos(name, outVec3)` and `getSocketBasis(name, outPos, outDir)` transforms aligned with [`../../prompts/oncall.md`](../../prompts/oncall.md):

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` | Primary Shipped VFX Consumers (`src/three/fx/skills/oncall.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `handslot.r -> pagerBrick -> antennaStub` | `(0.00, 0.56, 0.03)` | `AA` 3-bar Wi-Fi baton swipe, `Q` ICMP ping-arc launch, `W` SEV-1 alert ticker beam muzzle |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.52, 0.05)` | Chunky 90s Incident Pager brick grip (`+PI/2` X-rotation projects antenna stub `+0.56` along `+Z`), Beat 1 vibrate recoil |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.52, 0.05)` | Tangled coiled-cord handset & `E` Postmortem 5-Whys incident-dossier clipboard slam |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.38, 0.09)` | `R` Rollback magnetic tape-reel singularity hub, hoodie drawstring/strap anchor, Fresnel rim focus |
| `head` | `torso -> headG -> head` | `(0.00, 1.94, 0.00)` | Forehead sleepmask & SRE comms headset mount, `E` glaring interrogation spotlight origin, low-HP beacon alert height |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | `Q` dash takeoff/landing ping rings, `E` root-cause fissure plane, `R` `900 px` tape-rewind ground trails |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly with plain-JS Three.js r160 procedural geometries (`LatheGeometry`, beveled `ExtrudeGeometry`, tapered `CylinderGeometry`, capsule limbs — zero un-beveled box clones). As an `A8_MOBILITY_RIDER` hero-prop specialist, Pager carries an expanded `<= 1,200` tris budget to sculpt the towering multi-antenna incident pack and headset cleanly while maintaining `<= 3` draw calls.

| Rig Node / Limb | Three.js r160 Procedural Primitives (Zero Raw Boxes) | Baked Vertical Vertex-AO | Target Tris (`high`/`med`) |
| --- | --- | :---: | :---: |
| `torso` | Slightly hunched rumpled `LatheGeometry` midnight-indigo 3-AM hoodie with sculpted kangaroo front pocket (`ExtrudeGeometry`), bunched hood cowl draped around neck, uneven dangling hoodie drawstrings (`TubeGeometry`), and heavy-duty tactical waist belt carrying a clipped spare battery brick. | `0.72` hem -> `1.00` hood cowl | `215` |
| `head` | Sculpted sleep-deprived head (`LatheGeometry`, 12 segs) with disheveled hair tufts, a plush contoured **Navy Sleepmask** (`ExtrudeGeometry` dual eye-cup cushion + elastic band) pushed up onto the forehead, and an over-head **SRE On-Call Comms Headset** (`TorusGeometry` arched yoke, chamfered earcup, and angled boom microphone with glowing status tip). | `0.78` chin -> `1.00` sleepmask | `195` |
| `armL` + `armR` | Loose rumpled hoodie sleeves with ribbed wrist cuffs + lean forearms (`CylinderGeometry` 8 segs) held close to ribs in caffeinated alert posture. | `0.75` underarm -> `0.98` shoulder | `130` |
| `legL` + `legR` | Baggy midnight sweatpants (`CylinderGeometry` 8 segs) with knee joints and scuffed beveled running sneakers (`ExtrudeGeometry`). | `0.72` ankle -> `0.95` hip | `135` |
| `packRig` (Secondary Hero Prop) | Towering **Multi-Antenna Emergency Pager Incident Pack** (`z = -0.36`, mast rising to `y = 2.62`): chamfered tactical transceiver housing (`ExtrudeGeometry` with cooling vents & top handle), **3 angled high-gain whip antennas** (twin long outer telemetry masts + center stub dipole, `CylinderGeometry` tapered rods with glowing tip caps), a protective steel cage surrounding a **Spinning Crimson Strobe Beacon Dome** (`LatheGeometry` beacon rotator child pivot spinning at `3.5 rad/s`), and a coiled umbilical cable linking to the headset. | `0.74` lower pack -> `1.00` beacon mast | `265` |
| `hand_r` / `hand_l` Props | Chunky 90s **Incident Pager Brick** (`ExtrudeGeometry` beveled housing, backlit green LCD screen, red broadcast button, short top rubber antenna at `+0.56`) + `hand_l` **Tangled Coiled-Cord Handset & Clipped Incident Dossier** (`TubeGeometry` curled cord + angled clipboard plate). | `0.76` underside -> `1.00` LCD face | `160` |
| **Total Budget** | **Merged per-limb multi-group buffers, 1 shared shader program (`bs-champ-rim-v1`)** | **Continuous `0.72 - 1.00` AO** | **`1,100 tris` (`<= 1,200` `A8` cap)** |

- **Draw Calls:** `<= 3` draw calls total per champion (merged multi-group body/limbs + rotating beacon dome sharing 3 pooled PBR materials).
- **Per-Frame Allocations:** Strictly `0` (`new Vector3/Matrix4/Euler/Color` forbidden in `update()`).

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Every material instance in `ChampView.mats` is patched via `patchChampRim(mat, this._rimUniforms)` (`customProgramCacheKey = () => 'bs-champ-rim-v1'`, Fresnel exponent `2.6`).

| Material Slot | Role & Assigned Parts | Hex Colors | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective HDR Gate (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Rumpled midnight-indigo hoodie & sweatpants (`#2b2d42`), forehead navy sleepmask (`#39406b`), matte rubber headset earcup & coiled handset cord (`#1d2030`), scuffed sneakers (`#343a4d`), incident dossier paper (`#e8e6e1`) | `#2b2d42`, `#39406b`, `#1d2030`, `#343a4d` | `0.86` | `0.00` | `0.35` | `0x000000` idle; deep vertical vertex-AO (`0.72 -> 1.00`) carves rumpled hoodie creases and sleepmask contour cleanly. |
| **Mat 1 (`metal`)** | Matte gunmetal multi-antenna masts, strobe protection grille, headset yoke band, pager belt clip (`#6a7684`), brushed steel pager bezel & transceiver latches (`#9aa6b4`) | `#6a7684`, `#9aa6b4` | `0.32` | `0.84` | `0.85` | `0x000000` idle; cool metallic specular lines trace the triple antenna masts and headset arch clearly against dark indigo fabric. |
| **Mat 2 (`accent`)** | Spinning crimson alert beacon dome & headset boom LED (`#ff5252`), retro backlit 90s green pager LCD (`#7dffb0`), amber SEV-1 alert indicator (`#ffad33`) | `#ff5252`, `#7dffb0`, `#ffad33` | `0.10` | `0.10` | `1.00` | **Idle:** Linear emissive `0.85` (`< 0.90`, zero idle bloom halo). **Active Cast:** Spikes to `1.80 - 2.60` (`> 1.15`) on `Q` Ping, `W` Page Everyone (`#ffad33`), `E` Postmortem (`#ffffff`), and `R` Rollback (`#ff1f44`). |

### Reactive Fresnel Rim Tint Table (`bs-champ-rim-v1`)

| State / Event | `uRimColor` Hex | Peak `uRimIntensity` | Duration / Behavior |
| --- | :---: | :---: | --- |
| Idle | `0x000000` | `0.00` | Clean non-bloom dark-hoodie / red-beacon silhouette |
| Hover / Target Select | `0xff5252` | `0.55` | Alert crimson edge rim while hovered |
| `Q` Ping | `0xff5252` | `1.50` | `0.32 s` sharp ICMP surge (+ `1.95` pop on `Paged` detonation) |
| `W` Page Everyone | `0xffad33` | `1.50` | `0.34 s` amber-crimson broadcast flare |
| `E` Postmortem | `0xffffff` | `1.80` | `0.42 s` stark interrogation spotlight rim |
| `R` Rollback | `0xff1f44` | `2.10` | `0.55 s` magnetic-tape rewind pulse + `GOLD_HEX` (`0xf0d58a`, `2.35`, `0.85 s`) on Lock-In |

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r`) — Backlit 90s Incident Pager Brick:**
   - Oversized industrial belt-clip pager held like a stun-baton/transmitter brick, featuring a glowing retro-green LCD readout (`SEV-1: PROD DOWN`), recessed crimson broadcast button, ruggedized bumper corners, and a stubby rubber whip antenna (`weapon_tip` at `(0, 0.56, 0.03)`).
2. **Off-Hand Tool (`hand_l`) — Tangled Coiled-Cord Handset & 5-Whys Dossier:**
   - Curled black telephone handset cord looping back to the dorsal pack alongside a dog-eared 5-Whys incident clipboard gripped in `hand_l`, slammed shut during `E` Postmortem to trigger the fear rupture.
3. **Headgear & Dorsal Hero Prop (`head` + `packRig`) — Sleepmask, SRE Headset & Multi-Antenna Strobe Pack:**
   - **Forehead Sleepmask + Comms Headset:** Unmistakable 3-AM on-call silhouette — cushioned sleepmask pushed hastily above wide-awake eyes underneath a single-ear SRE incident-bridge headset with glowing red mic tip.
   - **Multi-Antenna Pager-Strobe Pack (`packRig`):** Towering dorsal alert pack featuring **3 angled high-gain whip antennas** and a **caged rotating crimson beacon dome** rising well above shoulder height (`y = 2.62`). Instantly readable in under 150 ms at 18u zoom, completely distinct from `courier` (scooter) and `cleaner` (mop/bucket).
4. **Live Kit & Low-HP State Visual Indicators:**
   - **Spinning Beacon (`packRig.beacon`):** Rotates continuously at `3.5 rad/s` in normal idle (`0.85` non-bloom). When Pager drops below `35%` HP, beacon spin accelerates to `9.0 rad/s` panic mode (luminance still clamped `<= 0.88` outside casts so idle never blooms).
   - **Antenna Vibration:** All 3 whip antennas flex dynamically with velocity and vibrate at `22 Hz` during `W` Page Everyone broadcast and `R` Rollback rewind.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated via deterministic zero-allocation `evaluatePose(state, dt, t)` with critically damped cross-fade blending (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/recovery).

### 5.1 Idle & Office-Prop Fidget (`IDLE`)
- **Base Posture (`A8_MOBILITY_RIDER`):** Ground-pinned feet (`y = 0.00`), hunched sleep-deprived restless stance (`2.2 s` breathing `sy: +/- 0.020`) overlaid with subtle caffeinated micro-jitter (`5.5 Hz`, `0.008 m`, disabled under `setReducedMotion(true)`), peering intensely down at the glowing green pager brick in `hand_r`.
- **Secondary Micro-Motion:** Dorsal crimson beacon dome rotates continuously at `3.5 rad/s`; triple whip antennas sway gently (`1.6 Hz`); green pager LCD blinks a standby tick (`0.85` sub-bloom) every `1.75 s` with `2-frame` wrist shudder.
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration, `0.08 s` cancel):** Snaps pager wrist sharply up to eye-line, double-taps the glowing green LCD screen, taps the SRE headset earcup while muttering into the boom mic, and shakes head with a brief alert LED blink.

### 5.2 Locomotion (`LOCOMOTION`)
- **Walk (`70 - 259 px/s`):** Stride `6.5 + speed * 0.015 rad/s`, hunched hurried shuffle (`torso lean 0.11 rad`, arm/leg swing `0.45 / 0.50 rad`), CoM bob `0.04 m`.
- **Run (`260 - 419 px/s`):** Stride `8.5 + speed * 0.016 rad/s`, urgent lean `0.21 rad`, aggressive knee-lift (`kneePitch = max(0, -cos(ph)) * 0.72`), pager held ready out front while `hand_l` clutches headset/dossier (`leg swing 0.90 rad`), CoM bob `0.085 m`.
- **Haste Sprint (`>= 420 px/s`):** Stride `12.5 + min(speed, 700) * 0.012 rad/s`, frantic forward pitch `0.32 rad`, `0.04` Z-stretch, crimson-tinted dust puffs at `feet` (`high`/`med`).
- **Secondary Spring (`omega = 14 rad/s`, `zeta = 0.72`, capped `+/- 0.65 rad`):** Triple dorsal whip antennas flex backward proportional to speed (`speed * 0.0005 rad`), while hoodie drawstrings and coiled handset cord swing dynamically with yaw turns.

### 5.3 Basic Attack (`BASIC_ATTACK` — `MELEE_JAB`)
- **Timing Curve (`0.28 - 0.36 s` scaled inversely by Attack Speed, synced to `oncall.md` `AA`):**
  - **Beat A Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`):** Draws `hand_r` pager brick back `-0.35 rad` torso coil (`35 ms` crimson LED glint at `weapon_tip`).
  - **Beat B Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Snappy forward baton-jab swipe extending `armR` `+0.28 m` along `+Z` carving the 3-bar Wi-Fi arc; damage registers at `p = 0.36` with `+0.22` melee lunge (alternating with brisk `hand_l` dossier smack on rapid follow-up AAs).
  - **Beat C Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Tight recovery pulling pager back to chest guard.

### 5.4 Q / W / E / R Cast Archetypes Synced to 5-Beat VFX (`../../prompts/oncall.md`)

| Slot & Skill | Cast Archetype | Beat 1-2 Wind-Up & Telegraph | Beat 3 Hold (`holdDip`) + Climax Pose | Beat 4-5 Payload & Recovery | Rim & Recoil Hooks |
| --- | :---: | --- | --- | --- | --- |
| **Q — Ping** (`dash`, toTarget, wall-phase) | `cast_dash` | `0-50 ms` compressed sprinter launch crouch (`hipsY -0.12`, `torso +0.32 rad`), pager aimed along ICMP probe vector. | `50 ms` sonar-ping beep hold -> explosive horizontal tuck (`torso +0.52 rad`, arms swept back) vaulting `560 px` (`200 px` max wall) onto target with arrival jab burst. | Crisp heel-skid brake (`torso -0.10 rad` rebound, `0.15 s` recovery). | `pulseRim(0xFF5252, 1.5, 0.32)`, `triggerCastRecoil('q', 0.70)` |
| **W — Page Everyone** (`projectile`, `1400 px`) | `cast_thrust` | `0-60 ms` back-foot plant, shoulder coil `-0.45 rad`, `hand_r` jams thumb onto crimson broadcast button as dorsal antennas buzz. | `60 ms` pager-vibrate compression dip, then sharp `+Z` braced thrust (`armR -1.65 rad`, `prop pz +0.28`) firing the `1400 x 90 px` SEV-1 ticker rail. | Recoil brace hold (`0.14 s` draw-back settle) while beacon flashes amber-red. | `pulseRim(0xFFAD33, 1.5, 0.34)`, `triggerCastRecoil('w', 0.65)` |
| **E — Postmortem** (`circle`, `delay: 150 ms`) | `cast_slam` | `0-85 ms` flips open 5-Whys incident dossier in `hand_l` and raises pager high (`armR -2.4 rad`), overhead spotlight narrowing on `head`. | `65 ms` clipboard snap-shut silence at `[85, 150] ms`, slamming both hands violently downward at exact `t = 150 ms` (`torso pitch +0.38 rad`) cracking `270 px` fear fissures. | Grounded slam hold (`0.14 s`) pushing upright into chase stance (`0.18 s`). | `pulseRim(0xFFFFFF, 1.8, 0.42)`, `triggerCastRecoil('e', 0.80)` |
| **R — Rollback** (`rewind`, team `900 px`) | `cast_channel` | `0-105 ms` pulls pager and headset hand tight to `chest` (`armL/R -1.4 rad`), head snapping up as magnetic tape-reel singularity locks around `chest`. | `105 ms` VCR tape-stop silence freeze (`scale 0.94`), then violent dual-arm fling backward/outward (`armL/R -2.35 rad`) snapping Pager and all allies within `900 px` back `3 s` in a single frame. | Held conduit stance (`0.22 s`) while ghost-tapes reel home, settling smoothly (`0.18 s`). | `pulseRim(0xFF1F44, 2.1, 0.55)`, `triggerCastRecoil('r', 0.95)` |

### 5.5 Reactive States (`HIT_FLINCH`, `CC`, `RECALL`, `DEATH`)
- **Additive `HIT_FLINCH` (`0.10 s`):** Upper-torso kickback (`torso.rotation.x -0.14 rad`, `z +/- 0.10 rad`, `headG.rotation.x +0.12 rad`) via `sin(p * PI) * (1 - p)` without breaking dash/channel timing.
- **CC Overrides (`cc:*`):** Standard priority stack (`airborne` > `stun`/`suppress` > `fear` > `charm` > `root` with feet strictly locked at `y = 0.00`).
- **Recall (`RECALL_MS`):** `0.00-0.25 s` slumps onto an instant holographic 3-AM server-room crate (`A8` perch); loops frantically tapping the buzzing pager brick and muttering into the SRE headset boom mic while the dorsal beacon spins steadily; final `0.60 s` rises `+0.18 m` with quadratic team-color `uRimIntensity 0 -> 1.85` and `0.08 s` vertical scale-compress vanish.
- **Death Collapse (`0.65 s`):** `0.00-0.18 s` knees buckle and pager/dossier fling wide; `0.18-0.50 s` slumps onto floor (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`); `0.50-0.65 s` spinning dorsal red beacon winds down to a dead stop while the green pager LCD and headset mic LED flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) and extinguish.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select Showcase Hooks (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`scale 0.72` `easeOutBack`), drops onto plinth at `t = 0.18 s` with `0.14 s` tired knee compression (`sy: 0.88 -> 1.0`), crimson ring pulse, and `pulseRim(0xff5252, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Automatically invokes `triggerFidget()` pager-check, headset tap, and sleep-deprived head shake.
- **Q / W / E / R Preview Poses (`triggerPose(slotName)`):** Plays `cast_dash` (`Q`), `cast_thrust` (`W`), `cast_slam` (`E`), or `cast_channel` (`R`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0xff5252, 1.65, 0.48)`.
- **Lock-In Signature Salute (`triggerLock()`, `0.75 s`):** Pulls the navy sleepmask briefly, snaps the SRE headset boom mic down with `hand_l`, slams the red broadcast button on the pager held high in `hand_r` as the dorsal beacon flashes full `GOLD_HEX` `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier Degradation & Reduced Motion (`src/three/core/Quality.js`)

| Tier | Geometry & Tris | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full sculpted LOD0 (`1,100 tris`, triple whip antennas, rotating caged beacon dome, SRE headset + boom mic, coiled cord) | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full 2nd-order antenna spring + rotating beacon + idle micro-jitter & fidgets + sprint dust; `castShadow = true` (`2048`) |
| **`med`** | Full sculpted LOD0 (`1,100 tris`) | 3-role PBR + IBL + Fresnel rim | Simplified 1st-order damp + rotating beacon + fidgets; `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`<= 610 tris`: beacon cage bars, hoodie drawstrings & coiled cord omitted; triple antennas reduced to twin straight masts) | Single merged vertex-color `MeshStandardMaterial` (1 draw call), rim disabled | Secondary springs & micro-jitter disabled (beacon still rotates slowly); `castShadow = false` |
| **`setReducedMotion(true)`** | Unchanged LOD | Unchanged PBR; rim intact | Caffeinated `5.5 Hz` micro-jitter disabled, idle/fidget amplitude clamped to `0.35x`, beacon speed clamped to smooth `1.5 rad/s` (zero panic strobe), hit-flinch head kick & sprint dust off |

### 6.3 5-Point Visual & Technical Verification Checklist
1. **Unlit Black-Fill Isometric Silhouette Test (`18 u` zoom, `55 deg` pitch):** Towering triple-antenna dorsal pager pack + beacon mast, pushed-up forehead sleepmask, SRE headset profile, and chunky handheld pager read unmistakably as Pager without color and separate cleanly from `courier` and `cleaner`.
2. **6-Socket & 5-Beat Sync Audit:** Trigger `AA`, `Q`, `W`, `E`, `R` in VFX Practice Ground (`../../prompts/oncall.md`) and verify `weapon_tip` aligns to `Q`/`W`, `chest` centers `R` tape-reel singularity, single-frame `R` rewind triggers zero phantom run burst, and `feet` stays pinned `y in [-0.02, 0.03]`.
3. **Zero Idle Bloom Gate:** Under `UnrealBloomPass(threshold: 1.06)`, confirm idle beacon dome and green pager LCD (`0.85`, even during low-HP `0.88` panic) produce zero white bloom halo; HDR bloom triggers strictly during active casts (`> 1.15`).
4. **Zero Per-Frame Allocations & Smooth Blend Gate:** Verify `0` heap allocations inside `evaluatePose()` and `maxDeltaAngle <= 0.45 rad/frame` across `IDLE -> RUN -> W -> Q -> E -> R -> IDLE`.
5. **Programmer-Office Theme Lock:** Confirm zero generic hooded cylinders remain; forehead sleepmask, 3-AM rumpled hoodie, SRE headset, multi-antenna strobe pack, 90s incident pager, and 5-Whys clipboard read purely as On-Call SRE engineering comedy.
