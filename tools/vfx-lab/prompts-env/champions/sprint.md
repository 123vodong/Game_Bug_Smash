# Three.js AAA Character Model, PBR & Animation Brief — Sprint (`sprint`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Silhouette Contract:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Directory Index:** [`README.md`](../README.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/sprint.md`](../../prompts/sprint.md)  
**Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| **Champion ID / Name** | `sprint` / **Sprint** — *the Scrum Master* |
| **Role / Lane** | Jungler / `jungle` |
| **Attack Type / Range** | Melee / `125 px` (`1.25` scene units at `S = 0.01`) |
| **Primary Color Hex** | `#ffb300` |
| **Office Look (`look`)** | `outfit: 'polo'`, `hat: 'headband'`, `prop: 'stopwatch'`, `palette: [0xffb300, 0x1e3a5f]` |
| **Legacy Rig Replaced** | KayKit GLB `Skeleton_Minion` (medieval skeleton retired) -> Authored Procedural `A2_STRIKER` Rig |
| **Locked Archetype** | **`A2_STRIKER`** (Agile Fighter / Skirmisher) |
| **Base Archetype Proportions** | `H: 2.02` / `ShW: 1.06` / `WaistW: 0.62` / `HipY: 0.84` / `ShY: 1.60` / `NeckY: 1.78` |
| **Final `[H, W]` Scale Multiplier** | **`[1.08, 1.00]`** (applied on top of `CHAMP_SCALE = 0.72`, feet pinned at `y = 0.00`, facing `+Z`) |
| **Isometric Silhouette Read (18u Zoom)** | Sharp athletic V-taper polo torso with popped collar, amber headband with white center stripe, dorsal magnetic Kanban sprint-board pack with angled sticky columns, chest chrome Scrum whistle lanyard, oversized circular chronograph stopwatch buckler-baton in `hand_r`, and rolled burndown-chart relay baton in `hand_l`. |

### Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)

All sockets expose deterministic `getSocketWorldPos(name, outVec3)` and `getSocketBasis(name, outPos, outDir)` transforms aligned with [`../../prompts/sprint.md`](../../prompts/sprint.md):

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` | Primary Shipped VFX Consumers (`src/three/fx/skills/sprint.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `handslot.r -> stopwatchProp -> tip` | `(0.00, 0.58, 0.04)` | `AA` stopwatch-hand jab spark origin, `W` timebox crown click flash, `E` apex card-slam focal anchor |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.52, 0.05)` | Primary stopwatch grip (`+PI/2` X-rotation projects `+Y` axis along `+Z`), `AA` wrist-snap ribbon root |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.52, 0.05)` | Rolled burndown-chart relay baton grip, secondary Kanban spark counter-flick on `Q` and `R` |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.42, 0.10)` | Chrome Kanban whistle lanyard rest, `W` 4-second burndown wireframe cage hub, `R` rally aura badge, Fresnel rim focus |
| `head` | `torso -> headG -> head` | `(0.00, 1.98, 0.00)` | Amber athletic sweatband mount, `R` megaphone/whistle call cone origin, CC overhead icon anchor |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | `Q` Daily Stand-up fault-line slam origin, `E` track-lane takeoff/landing chevrons, `R` stadium start-lanes |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly with plain-JS Three.js r160 procedural geometries (`LatheGeometry`, beveled `ExtrudeGeometry`, tapered `CylinderGeometry`, capsule limbs — zero un-beveled box clones). Each limb merges its `matte`, `metal`, and `accent` sub-parts into one multi-group `BufferGeometry` (`mergeGeometries([matteGeo, metalGeo, accentGeo], true)`) cached once per `champId`.

| Rig Node / Limb | Three.js r160 Procedural Primitives (Zero Raw Boxes) | Baked Vertical Vertex-AO | Target Tris (`high`/`med`) |
| --- | --- | :---: | :---: |
| `torso` | Athletic V-taper `LatheGeometry` polo torso (12 radial segs, flared chest to slim waist), beveled `ExtrudeGeometry` popped polo collar & 3-button placket, sculpted utility waist belt, and front chest Kanban whistle lanyard cord (`TubeGeometry` V-loop) with miniature tapered cylinder whistle resting at sternum. | `0.72` hem -> `1.00` collar | `190` |
| `head` | Sculpted capsule-tapered skull (`LatheGeometry`, 12 segs), swept athletic hair tufts (`ExtrudeGeometry` beveled wedges), and wrapped torus-band amber sweatband (`CylinderGeometry` tapered band with raised white center stripe and twin fluttering rear tie-tails). | `0.78` chin -> `1.00` crown | `145` |
| `armL` + `armR` | Tapered capsule biceps + forearms (`CylinderGeometry` 8 segs with beveled polo sleeve cuffs and athletic wrist sweatbands); articulated `elbow` bend joint (`+0.10 rad` athletic ready posture). | `0.75` underarm -> `0.98` shoulder | `130` |
| `legL` + `legR` | Tapered athletic navy track-pant thighs + calves (`CylinderGeometry` 8 segs) with articulated knee pivots and sculpted runner sneakers (`ExtrudeGeometry` beveled sole wedge + angled heel counter). | `0.72` ankle -> `0.95` hip | `140` |
| `packRig` (Secondary) | Dorsal magnetic Kanban sprint-board clip (`ExtrudeGeometry` chamfered aluminum board frame at `z = -0.32`, angled `12 deg` for top-down read) divided into `TODO / DOING / DONE` columns with 6 beveled staggered sticky-note plates (`ExtrudeGeometry`) and dual shoulder harness straps. | `0.74` lower board -> `1.00` top edge | `115` |
| `hand_r` / `hand_l` Props | Oversized beveled chronograph stopwatch (`LatheGeometry` stepped bezel + crimson crown + angled top pushers + knuckle strap) and rolled burndown-chart relay baton (`CylinderGeometry` tapered tube with banded rubber grips). | `0.76` underside -> `1.00` face | `135` |
| **Total Budget** | **Merged per-limb multi-group buffers, 1 shared shader program (`bs-champ-rim-v1`)** | **Continuous `0.72 - 1.00` AO** | **`855 tris` (`<= 900` cap)** |

- **Draw Calls:** `<= 2-3` draw calls total per champion (merged body/limb geometry buckets sharing 3 pooled PBR material roles).
- **Per-Frame Allocations:** Strictly `0` (`new Vector3/Matrix4/Euler/Color` forbidden in `update()`).

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Every material instance in `ChampView.mats` is patched via `patchChampRim(mat, this._rimUniforms)` (`customProgramCacheKey = () => 'bs-champ-rim-v1'`, Fresnel exponent `2.6`) for `RoomEnvironment` IBL and directional key/rim separation.

| Material Slot | Role & Assigned Parts | Hex Colors | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective HDR Gate (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Amber polo & headband (`#ffb300`), navy track pants (`#1e3a5f`), white sweatband stripe & sneaker soles (`#f2f5f8`), dark slate trim (`#242c38`), Kanban sticky tabs (`#ffe166`, `#ff7a1a`), skin/hair | `#ffb300`, `#1e3a5f`, `#f2f5f8`, `#242c38` | `0.82` | `0.00` | `0.35` | `0x000000` idle; relies on baked vertical vertex-AO (`0.72 -> 1.00`) for clean bevel contrast on `low` tier. |
| **Mat 1 (`metal`)** | Polished steel chronograph stopwatch housing & bezel, chest Scrum whistle body, magnetic Kanban board frame, sneaker lace eyelets (`#d0d8e0`), brass stopwatch lug ring (`#d4a23e`) | `#d0d8e0`, `#d4a23e` | `0.32` | `0.84` | `0.85` | `0x000000` idle; crisp specular highlights under 55-deg directional key light separate stopwatch and whistle silhouette from amber polo. |
| **Mat 2 (`accent`)** | Crimson stopwatch start/stop crown (`#ff3b3b`), glowing amber chronograph timebox dial face & 12-tick bezel (`#ffb300`), relay baton end-cap telemetry LED | `#ff3b3b`, `#ffb300` | `0.14` | `0.10` | `1.00` | **Idle:** Linear emissive `0.75` (`< 0.90`, zero idle bloom halo). **Active Cast / Timebox (`kit:tbox:1`):** Scales to `1.45 - 2.10` (`> 1.15`) on Q/W/E/R climax and `timeboxEnd` refund chime. |

### Reactive Fresnel Rim Tint Table (`bs-champ-rim-v1`)

| State / Event | `uRimColor` Hex | Peak `uRimIntensity` | Duration / Behavior |
| --- | :---: | :---: | --- |
| Idle | `0x000000` | `0.00` | Clean non-glowing matte/metal silhouette |
| Hover / Target Select | `0xffb300` | `0.55` | Soft warm amber edge highlight while hovered |
| `Q` Daily Stand-up | `0xffc94d` | `1.80` | `0.42 s` quadratic decay on floor slam |
| `W` Sprint Planning (`kit:tbox:1`) | `0xffe166` | `1.30` (open) / `1.95` (refund) | `0.30 s` open pulse + subtle `0.35` steady rim while 4s timebox active |
| `E` Story Points (Untargetable) | `0xffd23f` | `1.50` | `0.35 s` golden ghost shimmer during `350 ms` air-phase |
| `R` All Hands Sprint | `0xff9800` | `2.10` | `0.55 s` rally flare + `GOLD_HEX` (`0xf0d58a`, `2.35`, `0.85 s`) on Lock-In |

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r`) — Oversized Scrum Chronograph Stopwatch Buckler-Baton:**
   - Sculpted circular machined-steel casing (`r = 0.24`, beveled front bezel via `LatheGeometry`), reinforced knuckle-grip handle bar across the back so Sprint punches and slams with it directly, oversized crimson top crown button (`weapon_tip` anchor at local `(0, 0.58, 0.04)`), two angled chrome split-timer side pushers, and an illuminated amber 12-tick chronograph dial face with sweeping mechanical hands.
2. **Off-Hand Tool (`hand_l`) — Burndown-Chart Relay Baton:**
   - Tapered aluminum-and-amber sprint relay baton (`l = 0.44`) wrapped with a miniature glowing burndown-slope decal band and chamfered rubber grip rings; flicked outward as a kinetic counterweight on `AA` jabs, `Q` slams, and `E` leaps.
3. **Chest & Dorsal Rig (`torso` + `packRig`) — Kanban Whistle Lanyard & Magnetic Sprint-Board Pack:**
   - **Kanban Whistle Rig:** Navy lanyard strap looping around the popped polo collar down to a polished chrome Scrum Master whistle resting at `chest` (`(0, 1.42, 0.10)`). During `R` All Hands Sprint anticipation and Lock-In salute, `hand_l` lifts the whistle to `head` mouth-line.
   - **Dorsal Sprint-Board Pack:** Lightweight chamfered aluminum Kanban board clipped across the upper back (`z = -0.32`, tilted `+12 deg` upward so the 3 sticky-note columns read unmistakably from the 55-deg isometric camera).
4. **Live Kit State Visual Indicators (`TeamChamp.buffs`):**
   - **`kit:tbox:1` (`W` Sprint Planning active):** The stopwatch dial shifts from idle `0.75` to pulsing `1.45` HDR amber-gold and steps one quarter-turn every `1000 ms` across the 4-second window; each `Q` or `E` cast banked inside the timebox lights a bright white-gold tick around the bezel to telegraph the `60%` cooldown refund.
   - **`E` Kill Reset (`killReset: true`):** Resetting `E` triggers a rapid `360 deg` stopwatch-hand rewind spin and `0.25 s` golden dial flash (`1.90` HDR).

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated via deterministic zero-allocation `evaluatePose(state, dt, t)` with critically damped cross-fade blending (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/recovery).

### 5.1 Idle & Office-Prop Fidget (`IDLE`)
- **Base Posture (`A2_STRIKER`):** Ground-pinned feet (`y = 0.00` compensated via `hips.position.y` and knee flex), athletic boxer bounce (`2.1 s` period, `sy: +/- 0.022`, `+0.09 rad` forward torso lean), stopwatch angled diagonally forward across right ribcage, seeded champion phase offset `phase0`.
- **Secondary Micro-Motion:** Chest Kanban whistle lanyard and polo collar bob with `2-frame` spring lag; headband rear tie-tails flutter gently; stopwatch crown clicks subtly every `0.80 s` (`0.75` sub-bloom luminance).
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration, `0.08 s` instant cancel on input):** Snaps right wrist stopwatch up to eye-line, double-taps the crimson crown button with left index finger, shakes head in disbelief at sprint scope creep, and drops back into boxer bounce with a brief non-bloom dial blink.

### 5.2 Locomotion (`LOCOMOTION`)
- **Walk (`70 - 259 px/s`):** Stride `6.5 + speed * 0.015 rad/s`, torso lean `0.08 rad`, relaxed arm/leg swing (`0.45 / 0.50 rad`), CoM bob `0.04 m`.
- **Run (`260 - 419 px/s`):** Stride `8.5 + speed * 0.016 rad/s`, torso lean `0.19 rad`, crisp runner knee-lift (`kneePitch = max(0, -cos(ph)) * 0.72`), arm/leg swing `0.88 / 0.90 rad`, counter-phase torso twist `+/- 0.20 rad`, CoM bob `0.085 m`.
- **Haste Sprint (`>= 420 px/s`, e.g. `R` All Hands Sprint `+40% MS`):** Stride `12.5 + min(speed, 700) * 0.012 rad/s`, aerodynamic lean `0.30 rad`, `0.04` Z-stretch, arm/leg swing `1.15 / 1.10 rad`, golden track dust puffs spawned at `feet` every half-stride (`high`/`med`).
- **Secondary Spring (`omega = 14 rad/s`, `zeta = 0.72`, capped `+/- 0.65 rad`):** Chest whistle lanyard, headband tails, and dorsal Kanban board sway naturally with acceleration and turn rate `yawVel`.

### 5.3 Basic Attack (`BASIC_ATTACK` — `MELEE_JAB`)
- **Timing Curve (`0.28 - 0.36 s` scaled inversely by Attack Speed, synced to `sprint.md` `AA`):**
  - **Beat A Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`):** Right elbow coils back `-0.35 rad` torso yaw (`35 ms` compressed wrist snap), `weapon_tip` stopwatch crown aligns to receive `atk.fire` brass glint.
  - **Beat B Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Snappy alternating forward jab extending `armR` `+0.28 m` along `+Z` (alternating with crisp `hand_l` relay-baton cross-jab on consecutive hits); damage registers at `p = 0.36` with `+0.22` root melee lunge.
  - **Beat C Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Rapid boxer guard recovery back into `IDLE` or `LOCOMOTION`.

### 5.4 Q / W / E / R Cast Archetypes Synced to 5-Beat VFX (`../../prompts/sprint.md`)

| Slot & Skill | Cast Archetype | Beat 1-2 Wind-Up & Telegraph | Beat 3 Hold (`holdDip`) + Climax Pose | Beat 4-5 Payload & Recovery | Rim & Recoil Hooks |
| --- | :---: | --- | --- | --- | --- |
| **Q — Daily Stand-up** (`circle`, `delay: 0 ms`) | `cast_slam` | Compressed `0-35 ms` right-boot hoist and stopwatch chest-check (`hipsY +0.10`, `armR -2.2 rad`). | `55 ms` boot-stomp compression hold into `feet`, slamming downward (`torso pitch +0.38 rad`, `armR +0.85 rad`) flush with radial fault-line slabs (`260 px`). | `0.14 s` grounded slam crouch, `0.18 s` push-up cross-fade to stance. | `pulseRim(0xFFC94D, 1.8, 0.42)`, `triggerCastRecoil('q', 0.70)` |
| **W — Sprint Planning** (`timebox`, `4000 ms`) | `cast_channel` | `0-50 ms` both hands draw stopwatch and baton inward to `chest` (`armL/R -1.4 rad`), head tilts down to dial. | `50 ms` stopwatch-click stillness (`scale 0.94`), then crisp dual-arm snap outward as the 3D burndown wireframe cage locks open. | Smooth return (`0.16 s`) while `kit:tbox:1` dial ticks; brief celebratory wrist pop on `timeboxEnd` refund. | `pulseRim(0xFFE166, 1.3, 0.30)`, `triggerCastRecoil('w', 0.45)` |
| **E — Story Points** (`dash`, `untarget: 350 ms`) | `cast_dash` | `0-55 ms` deep sprinter launch crouch (`hipsY -0.12`, `torso +0.32 rad`), golden untargetable rim wraps rig. | High-arcing wall-phase leap (`200 px` max wall) with `65 ms` airborne apex hang (`220-285 ms`), then violent downward slam with stopwatch raised alongside the `13` card monolith (`65 px` hit). | Grounded impact compression (`sy: 0.84`) + heel-skid brake (`0.16 s` recovery). | `pulseRim(0xFFD23F, 1.5, 0.35)`, `triggerCastRecoil('e', 0.85)` |
| **R — All Hands Sprint** (`allies`, `5000 ms`) | `cast_channel` | `0-85 ms` `hand_l` raises chrome Scrum whistle to `head` while `hand_r` hoists stopwatch overhead (`armR -2.4 rad`). | `85 ms` whistle-inhale stillness dip (`scale 0.94`), then explosive chest-out fling outward blasting stadium start-lanes across `750 px`. | `0.20 s` rally command hold before transitioning cleanly into `+40% MS` Haste Sprint stride. | `pulseRim(0xFF9800, 2.1, 0.55)`, `triggerCastRecoil('r', 0.48)` |

### 5.5 Reactive States (`HIT_FLINCH`, `CC`, `RECALL`, `DEATH`)
- **Additive `HIT_FLINCH` (`0.10 s`):** Upper-torso kickback (`torso.rotation.x -0.14 rad`, alternating `z +/- 0.10 rad`, `headG.rotation.x +0.12 rad`) via `sin(p * PI) * (1 - p)` without breaking stride or skill windups.
- **CC Overrides (`cc:*`):** Standard priority stack (`airborne` parabolic tuck + `0.12 s` squash landing > `stun`/`suppress` hunched dizzy figure-8 head wobble > `fear` frantic arms-up scramble > `charm` weightless drift > `root` locked `y = 0.00` forward strain).
- **Recall (`RECALL_MS`):** `0.00-0.25 s` drops to a grounded sprinter kneel (`A2` track-block crouch); loops tapping the glowing stopwatch and frantically re-sorting magnetic Kanban sticky cards across his knee; final `0.60 s` rises `+0.18 m` with quadratic team-color `uRimIntensity 0 -> 1.85` and `0.08 s` vertical scale-compress vanish.
- **Death Collapse (`0.65 s`):** `0.00-0.18 s` knee buckle and arms thrown wide; `0.18-0.50 s` tips backward to floor (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`); `0.50-0.65 s` stopwatch settles beside right hand as amber dial and crimson crown flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) and power off completely.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select Showcase Hooks (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`scale 0.72` `easeOutBack`), lands on the hexagonal plinth at `t = 0.18 s` with `0.14 s` athletic knee compression (`sy: 0.88 -> 1.0`), golden plinth ring pulse, and `pulseRim(0xffb300, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Automatically invokes `triggerFidget()` stopwatch-check + double-tap when not dragging.
- **Q / W / E / R Preview Poses (`triggerPose(slotName)`):** Plays mapped `cast_slam` (`Q`), `cast_channel` (`W`/`R`), or `cast_dash` (`E`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0xffb300, 1.65, 0.48)`.
- **Lock-In Signature Salute (`triggerLock()`, `0.75 s`):** Snaps whistle to lips with `hand_l`, punches the glowing chronograph stopwatch high overhead with `hand_r`, and locks a proud runner lunge synced to `GOLD_HEX` `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier Degradation & Reduced Motion (`src/three/core/Quality.js`)

| Tier | Geometry & Tris | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full sculpted LOD0 (`855 tris`, 6 sticky tabs, detailed whistle & stopwatch crown) | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full 2nd-order spring + idle fidgets + sprint dust; `castShadow = true` (`2048`) |
| **`med`** | Full sculpted LOD0 (`855 tris`) | 3-role PBR + IBL + Fresnel rim | Simplified 1st-order damp + fidgets; `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`<= 460 tris`: sticky tabs merged into 2 stepped blocks, whistle lanyard simplified, sneaker treads omitted) | Single merged vertex-color `MeshStandardMaterial` (1 draw call), rim disabled | Secondary springs disabled (rigidly parented); `castShadow = false` |
| **`setReducedMotion(true)`** | Unchanged LOD | Unchanged PBR; rim intensity intact | Idle bounce & fidget amplitude clamped to `0.35x`, spring overshoot off, hit-flinch head kick off, sprint boot dust disabled |

### 6.3 5-Point Visual & Technical Verification Checklist
1. **Unlit Black-Fill Isometric Silhouette Test (`18 u` zoom, `55 deg` pitch):** Headband silhouette, athletic V-torso, tilted dorsal Kanban board, and circular stopwatch buckler read unmistakably as Sprint without color and never resemble `dev`, `closer`, `growth`, or `em`.
2. **6-Socket & 5-Beat Sync Audit:** Trigger `AA`, `Q`, `W`, `E`, `R` in VFX Practice Ground (`../../prompts/sprint.md`) and confirm `weapon_tip` hits peak jab/slam extension on Beat 3 climax frames while `feet` stays pinned `y in [-0.02, 0.03]` during idle and locomotion stance.
3. **Zero Idle Bloom Gate:** Under `UnrealBloomPass(threshold: 1.06)`, confirm idle stopwatch dial (`0.75`) and amber polo produce zero white bloom halo; HDR bloom fires strictly during active casts and `timeboxEnd` refund peaks (`> 1.15`).
4. **Zero Per-Frame Allocations & Smooth Blend Gate:** Verify `0` heap allocations inside `evaluatePose()` and `maxDeltaAngle <= 0.45 rad/frame` at `60 FPS` across `IDLE -> RUN -> AA -> E -> Q -> CC -> IDLE`.
5. **Programmer-Office Theme Lock:** Confirm zero leftover medieval KayKit `Skeleton_Minion` bones or fantasy gear; stopwatch, Scrum whistle, Kanban sprint board, and burndown baton read purely as Agile office-comedy engineering hardware.
