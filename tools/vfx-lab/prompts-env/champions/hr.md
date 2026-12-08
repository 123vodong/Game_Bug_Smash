# Three.js AAA Character Model, PBR & Animation Brief — Hira (`hr`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Silhouette Contract:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Directory Index:** [`README.md`](../README.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/hr.md`](../../prompts/hr.md)  
**Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| **Champion ID / Name** | `hr` / **Hira** — *the People Partner* |
| **Role / Lane** | Support / `support` |
| **Attack Type / Range** | Ranged / `460 px` (`4.60` scene units at `S = 0.01`) |
| **Primary Color Hex** | `#f7a072` |
| **Office Look (`look`)** | `outfit: 'blazer'`, `hat: 'bun'`, `prop: 'clipboard'`, `palette: [0x6d597a, 0xf7a072]` |
| **Legacy Rig Replaced** | KayKit GLB `Mage` (`2H_Staff`, medieval wizard retired) -> Authored Procedural `A6_PACK_SUPPORT` Rig |
| **Locked Archetype** | **`A6_PACK_SUPPORT`** (Utility Support / Field Medic) |
| **Base Archetype Proportions** | `H: 1.92` / `ShW: 0.94` / `WaistW: 0.66` / `HipY: 0.78` / `ShY: 1.48` / `NeckY: 1.66` |
| **Final `[H, W]` Scale Multiplier** | **`[1.06, 0.94]`** (applied on top of `CHAMP_SCALE = 0.72`, feet pinned at `y = 0.00`, facing `+Z`) |
| **Isometric Silhouette Read (18u Zoom)** | High sculpted hair bun pierced by an angled coral hairpin, tailored warm-plum corporate blazer with crisp peach lapels, upright leather-and-brass **Dorsal Personnel-Folio Organizer Pack** with staggered file tabs, tall illuminated **HR Policy Clipboard Staff** in `hand_r`, and swinging **Buddy-Badge Lanyard Rig** on `chest` / `hand_l`. |

### Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)

All sockets expose deterministic `getSocketWorldPos(name, outVec3)` and `getSocketBasis(name, outPos, outDir)` transforms aligned with [`../../prompts/hr.md`](../../prompts/hr.md):

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` | Primary Shipped VFX Consumers (`src/three/fx/skills/hr.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `handslot.r -> clipboardStaff -> claspTop` | `(0.00, 0.80, 0.03)` | `AA` origami memo-card launch, `Q` Feedback Hook calendar-invite toss, `E` policy stamp projection |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.50, 0.05)` | Tall HR Policy Clipboard Staff grip (`+PI/2` X-rotation projects tip `+0.80` along `+Z`), calligraphy ribbon origin |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.50, 0.05)` | Floating buddy-badge lanyard charm trigger for `W` Buddy System and `R` calendar hold |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.32, 0.09)` | Corporate lanyard strap clasp, `W` Buddy System catenary strap anchor (when Hira is paired), Fresnel rim focus |
| `head` | `torso -> headG -> head` | `(0.00, 1.86, 0.00)` | Sculpted hair bun + angled coral hairpin mount, `Q` charm halo elevation, `R` mute-bar seal height |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | `E` floor handbook grid grounding, `R` conference-room calendar block impact plane |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly with plain-JS Three.js r160 procedural geometries (`LatheGeometry`, beveled `ExtrudeGeometry`, tapered `CylinderGeometry`, capsule limbs — zero un-beveled box clones). Each limb merges its `matte`, `metal`, and `accent` sub-parts into one multi-group `BufferGeometry` cached once per `champId`.

| Rig Node / Limb | Three.js r160 Procedural Primitives (Zero Raw Boxes) | Baked Vertical Vertex-AO | Target Tris (`high`/`med`) |
| --- | --- | :---: | :---: |
| `torso` | Tailored `LatheGeometry` corporate blazer torso (nipped waist to structured shoulders), beveled `ExtrudeGeometry` peaked coral-lined lapels, cream blouse V-inset, sculpted waist belt, and front corporate **ID Lanyard Strap** (`TubeGeometry` V-loop) terminating in a chamfered badge holder at sternum. | `0.72` blazer hem -> `1.00` collar | `195` |
| `head` | Sculpted head (`LatheGeometry`, 12 segs), swept side bangs, prominent high-mounted rounded **Hair Bun** (`LatheGeometry` torus-sphere crown), and angled beveled coral hairpin (`CylinderGeometry` + teardrop finial) projecting asymmetrically for instant overhead read. | `0.78` chin -> `1.00` bun crown | `145` |
| `armL` + `armR` | Tapered blazer sleeves with chamfered gold cuff buttons + slender forearm capsules (`CylinderGeometry` 8 segs) with graceful diplomatic elbow posture. | `0.75` underarm -> `0.98` shoulder | `120` |
| `legL` + `legR` | Tailored plum corporate slacks (`CylinderGeometry` 8 segs) with clean knee pivots and sleek beveled low-heel office loafers (`ExtrudeGeometry`). | `0.72` ankle -> `0.95` hip | `125` |
| `packRig` (Secondary) | Upright **Dorsal Personnel-File Organizer Folio Pack** (`z = -0.34`): chamfered leather accordion briefcase body (`ExtrudeGeometry`), brushed-gold corner brackets & top handle loop, and 4 staggered glowing coral/cream tabbed personnel folders protruding cleanly above the shoulders for unmistakable `A6` top-down silhouette. | `0.74` lower folio -> `1.00` file tabs | `135` |
| `hand_r` / `hand_l` Props | Tall illuminated **HR Policy Clipboard Staff** (`CylinderGeometry` brushed-gold staff pole topped with a beveled plum-and-peach illuminated clipboard frame & heavy golden spring clasp at `+0.80`) + `hand_l` floating **Buddy-Badge Lanyard Charm** (chamfered ID badge card suspended on a short gold clip chain). | `0.76` lower pole -> `1.00` clasp | `140` |
| **Total Budget** | **Merged per-limb multi-group buffers, 1 shared shader program (`bs-champ-rim-v1`)** | **Continuous `0.72 - 1.00` AO** | **`860 tris` (`<= 900` cap)** |

- **Draw Calls:** `<= 2-3` draw calls total per champion (merged multi-group limb buffers sharing 3 pooled PBR materials).
- **Per-Frame Allocations:** Strictly `0` (`new Vector3/Matrix4/Euler/Color` forbidden in `update()`).

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Every material instance in `ChampView.mats` is patched via `patchChampRim(mat, this._rimUniforms)` (`customProgramCacheKey = () => 'bs-champ-rim-v1'`, Fresnel exponent `2.6`).

| Material Slot | Role & Assigned Parts | Hex Colors | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective HDR Gate (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Tailored plum corporate blazer & slacks (`#6d597a`), warm coral lapel trim & hairpin (`#f7a072`), dark espresso hair bun & leather folio casing (`#3b2a36`), cream silk blouse (`#f5ebe2`) | `#6d597a`, `#f7a072`, `#3b2a36`, `#f5ebe2` | `0.84` | `0.00` | `0.35` | `0x000000` idle; vertex-color vertical AO (`0.72 -> 1.00`) defines lapel depth, hair bun volume, and folio pockets cleanly. |
| **Mat 1 (`metal`)** | Brushed gold clipboard spring clasp, staff shaft, lanyard carabiner chain, folio corner latches, cuff buttons (`#e6c269`), satin brass hairpin stem (`#d4a84e`) | `#e6c269`, `#d4a84e` | `0.30` | `0.84` | `0.85` | `0x000000` idle; warm golden specular highlights frame the clipboard staff crown and lanyard rig under the 55-deg key light. |
| **Mat 2 (`accent`)** | Illuminated warm-peach clipboard policy sheet, floating `hand_l` buddy-badge hologram face, protruding dossier tab edge glow (`#f7a072`), emerald link diode (`#7ed957`) | `#f7a072`, `#7ed957` | `0.14` | `0.10` | `1.00` | **Idle:** Linear emissive `0.70` (`< 0.90`, zero idle bloom halo). **Active Cast / Link:** Scales to `1.45 - 2.00` (`> 1.15`) on Q/W/E/R casts and `linkShare` pulses. |

### Reactive Fresnel Rim Tint Table (`bs-champ-rim-v1`)

| State / Event | `uRimColor` Hex | Peak `uRimIntensity` | Duration / Behavior |
| --- | :---: | :---: | --- |
| Idle | `0x000000` | `0.00` | Clean non-glowing corporate silhouette |
| Hover / Target Select | `0xf7a072` | `0.55` | Soft warm peach highlight while hovered |
| `Q` Feedback Hook | `0xf7a072` | `1.50` | `0.34 s` warm peach charm-invite flare |
| `W` Buddy System (`kit:link:<id>`) | `0x7ed957` | `1.50` (lock) / `1.75` (`linkShare`) | `0.35 s` clasp glow + steady `0.30` emerald badge rim while link active |
| `E` Policy Update | `0xffd59e` | `1.80` | `0.42 s` warm parchment stamp flash |
| `R` Mandatory Meeting | `0xff6b6b` | `2.10` | `0.55 s` crimson-plum acoustic lock + `GOLD_HEX` (`0xf0d58a`, `2.35`, `0.85 s`) on Lock-In |

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r`) — Illuminated HR Policy Clipboard Staff:**
   - Tall brushed-gold ceremonial office staff (`l = 1.15`) topped with a chamfered plum-backed policy clipboard, glowing peach-parchment compliance sheet, and prominent golden clip crown (`weapon_tip` at `(0, 0.80, 0.03)`). Preserves 100% of the legacy `2H_Staff` reach while reading unmistakably as corporate HR hardware instead of a medieval wizard staff.
2. **Off-Hand Tool (`hand_l`) + Chest Rig — Buddy-Badge Lanyard Rig:**
   - **Chest Lanyard:** Braided peach-and-gold lanyard strap draped cleanly from the blazer collar to a gleaming sternum ID holder (`chest` socket).
   - **Off-Hand Buddy Charm:** Detachable floating emerald-peach visitor-badge lanyard loop held ready in `hand_l`, swung forward to clasp onto allies during `W` Buddy System.
3. **Dorsal Rig (`packRig`) — Upright Personnel-File Organizer Folio Pack:**
   - Structured vertical leather-and-brass dossier pack (`z = -0.34`) holding 4 staggered protruding personnel folders topped with crisp peach/cream index tabs. Guarantees instant top-down silhouette separation from `ops` (dual server canisters), `barista` (copper boiler), `ticket` (ticket printer), and `aide` (calendar/thermos caddy).
4. **Live Kit State Visual Indicators (`TeamChamp.buffs`):**
   - **`kit:link:<partnerId>` (`W` Buddy System active):** Both the `chest` lanyard clasp and `hand_l` buddy badge shift to glowing emerald (`#7ed957` @ `1.35` HDR) for the `6000 ms` duration, tightening and flashing `1.75` HDR peach-white whenever a `linkShare` 50% damage-split bead travels along the catenary strap.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated via deterministic zero-allocation `evaluatePose(state, dt, t)` with critically damped cross-fade blending (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/recovery).

### 5.1 Idle & Office-Prop Fidget (`IDLE`)
- **Base Posture (`A6_PACK_SUPPORT`):** Ground-pinned feet (`y = 0.00`), poised slightly forward counter-balanced support posture (`2.5 s` period, `sy: +/- 0.020`), cheerful attentive head tilt (`+/- 0.08 rad`), clipboard staff planted upright at right side while `hand_l` cradles the buddy-badge lanyard charm.
- **Secondary Micro-Motion:** Dorsal personnel folio (`packRig`) settles with gentle weight lag; file tabs sway subtly (`1.4 Hz`); clipboard sheet glows steadily at `0.70` (strictly sub-bloom).
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration, `0.08 s` cancel):** Off-hand lifts neatly to adjust the angled coral hairpin / temple (`0.35 s`) with a crisp warm specular gleam pulse, then flips a page on the illuminated clipboard staff with a composed nod.

### 5.2 Locomotion (`LOCOMOTION`)
- **Walk (`70 - 259 px/s`):** Stride `6.5 + speed * 0.015 rad/s`, upright corporate stride (`torso lean 0.07 rad`, arm/leg swing `0.42 / 0.50 rad`), CoM bob `0.04 m`.
- **Run (`260 - 419 px/s`):** Stride `8.5 + speed * 0.016 rad/s`, lean `0.16 rad`, crisp knee-lift (`kneePitch = max(0, -cos(ph)) * 0.72`), clipboard staff angled backward-diagonal for clearance (`leg swing 0.90 rad`), CoM bob `0.085 m`.
- **Haste Sprint (`>= 420 px/s`):** Stride `12.5 + min(speed, 700) * 0.012 rad/s`, brisk lean `0.26 rad`, `0.04` Z-stretch, subtle warm parchment-tinted boot puffs at `feet` (`high`/`med`).
- **Secondary Spring (`omega = 14 rad/s`, `zeta = 0.72`, capped `+/- 0.65 rad`):** Dorsal folio pack, staggered file divider tabs, and swinging chest/off-hand lanyard straps lag naturally behind turns and stops.

### 5.3 Basic Attack (`BASIC_ATTACK` — `RANGED_WAND_CAST`)
- **Timing Curve (`0.28 - 0.36 s` scaled inversely by Attack Speed, synced to `hr.md` `AA`):**
  - **Beat A Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`):** Crisp diplomatic wrist coil drawing the clipboard staff tip back `-0.25 rad` (`35 ms` staff flourish glint at `weapon_tip`); lower body continues walking uninterrupted.
  - **Beat B Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Graceful conductor flick forward (`armR` extends toward target) launching the spinning origami memo-card at `p = 0.36` while `hand_l` rises symmetrically in counter-balance (`-0.12` gentle ranged recoil).
  - **Beat C Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Smooth damped staff settle back into `IDLE` or `LOCOMOTION`.

### 5.4 Q / W / E / R Cast Archetypes Synced to 5-Beat VFX (`../../prompts/hr.md`)

| Slot & Skill | Cast Archetype | Beat 1-2 Wind-Up & Telegraph | Beat 3 Hold (`holdDip`) + Climax Pose | Beat 4-5 Payload & Recovery | Rim & Recoil Hooks |
| --- | :---: | --- | --- | --- | --- |
| **Q — Feedback Hook** (`projectile`, charm) | `cast_thrust` | `0-55 ms` back-foot plant, shoulder coil `-0.40 rad`, calligraphy ribbon winds around `weapon_tip` clasp. | `55 ms` invite-toss wrist windup hold, then brisk `+Z` forward staff extension (`armR -1.60 rad`, `prop pz +0.26`) launching the `880 px` calendar envelope. | Poised follow-through tracking target (`0.14 s` draw-back settle). | `pulseRim(0xF7A072, 1.5, 0.34)`, `triggerCastRecoil('q', 0.65)` |
| **W — Buddy System** (`link`, `6000 ms`) | `cast_channel` | `0-50 ms` both hands draw buddy-badge lanyard inward to `chest` (`armL/R -1.35 rad`), aligning partner target. | `50 ms` lanyard clasp-click stillness (`scale 0.94`), then warm open-arm gesture flinging the braided emerald-peach catenary strap between linked allies. | Gentle return to stance (`0.16 s`) while chest lanyard glows emerald for active link duration. | `pulseRim(0x7ED957, 1.5, 0.35)`, `triggerCastRecoil('w', 0.55)` |
| **E — Policy Update** (`zone`, `3000 ms`) | `cast_slam` | `0-60 ms` hoists clipboard staff vertically (`armR -2.4 rad`), angling the glowing policy face downward toward `(x, y)`. | `60 ms` authoritative rubber-stamp press hold, snapping downward (`armR +0.75 rad`, `torso pitch +0.30 rad`) unfurling the `225 px` handbook grid. | Crisp grounded stamp hold (`0.12 s`) followed by smooth upright rise (`0.18 s`). | `pulseRim(0xFFD59E, 1.8, 0.42)`, `triggerCastRecoil('e', 0.60)` |
| **R — Mandatory Meeting** (`circle`, `delay: 650 ms`) | `cast_channel` | `0-555 ms` elevates clipboard staff high above `head` (`armR -2.55 rad`) with `hand_l` steadying lanyard as overhead calendar block descends (`18 Hz` charge hum). | `95 ms` calendar-chime hold at `[555, 650] ms` (`scale 0.94`), then decisive dual-arm downward lock at exact `t = 650 ms` slamming the `360 px` "NO DECLINE" block (`2500 ms` silence). | Sustained executive command stance (`0.22 s`) before settling smoothly (`0.18 s` cross-fade). | `pulseRim(0xFF6B6B, 2.1, 0.55)`, `triggerCastRecoil('r', 0.90)` |

### 5.5 Reactive States (`HIT_FLINCH`, `CC`, `RECALL`, `DEATH`)
- **Additive `HIT_FLINCH` (`0.10 s`):** Upper-torso kickback (`torso.rotation.x -0.14 rad`, `z +/- 0.10 rad`, `headG.rotation.x +0.12 rad`) via `sin(p * PI) * (1 - p)` without disrupting casts or kite movement.
- **CC Overrides (`cc:*`):** Standard priority stack (`airborne` > `stun`/`suppress` > `fear` > `charm` > `root` with feet pinned `y = 0.00`).
- **Recall (`RECALL_MS`):** `0.00-0.25 s` perches gracefully on an instant holographic swivel office-chair (`A6` support perch); loops flipping through glowing HR clipboard pages and checking a floating calendar invite; final `0.60 s` rises `+0.18 m` with quadratic team-color `uRimIntensity 0 -> 1.85` and `0.08 s` vertical scale-compress vanish.
- **Death Collapse (`0.65 s`):** `0.00-0.18 s` knees buckle and clipboard staff tilts free; `0.18-0.50 s` slumps to floor (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`); `0.50-0.65 s` illuminated clipboard sheet and buddy badge flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) and extinguish.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select Showcase Hooks (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`scale 0.72` `easeOutBack`), lands on plinth at `t = 0.18 s` with `0.14 s` composed knee settle (`sy: 0.88 -> 1.0`), peach plinth ring pulse, and `pulseRim(0xf7a072, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Automatically invokes `triggerFidget()` hairpin-adjust and clipboard page check.
- **Q / W / E / R Preview Poses (`triggerPose(slotName)`):** Plays `cast_thrust` (`Q`), `cast_channel` (`W`/`R`), or `cast_slam` (`E`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0xf7a072, 1.65, 0.48)`.
- **Lock-In Signature Salute (`triggerLock()`, `0.75 s`):** Plants clipboard staff crisply on the plinth with `hand_r`, raises glowing buddy-badge lanyard forward with `hand_l` in a warm welcoming wave, and pulses `GOLD_HEX` `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier Degradation & Reduced Motion (`src/three/core/Quality.js`)

| Tier | Geometry & Tris | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full sculpted LOD0 (`860 tris`, 4 protruding folio tabs, coral hairpin finial, buddy lanyard chain) | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full 2nd-order spring + idle fidgets + sprint dust; `castShadow = true` (`2048`) |
| **`med`** | Full sculpted LOD0 (`860 tris`) | 3-role PBR + IBL + Fresnel rim | Simplified 1st-order damp + fidgets; `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`<= 455 tris`: 4 folio tabs merged into 2 blocks, cuff buttons & lanyard chain links omitted) | Single merged vertex-color `MeshStandardMaterial` (1 draw call), rim disabled | Secondary springs disabled (rigidly parented); `castShadow = false` |
| **`setReducedMotion(true)`** | Unchanged LOD | Unchanged PBR; rim intact | Idle sway & fidget amplitude clamped to `0.35x`, spring overshoot off, hit-flinch head kick off, sprint dust off |

### 6.3 5-Point Visual & Technical Verification Checklist
1. **Unlit Black-Fill Isometric Silhouette Test (`18 u` zoom, `55 deg` pitch):** High hair bun with angled hairpin, upright dorsal tabbed personnel-folio pack, and tall topped clipboard staff read unmistakably as Hira without color and separate cleanly from `ops`, `barista`, `ticket`, and `aide`.
2. **6-Socket & 5-Beat Sync Audit:** Trigger `AA`, `Q`, `W`, `E`, `R` in VFX Practice Ground (`../../prompts/hr.md`) and verify `weapon_tip` aligns to memo-cards/envelopes, `chest` anchors `W` braided catenary straps cleanly, and `R` locks at exact `t = 650 ms`.
3. **Zero Idle Bloom Gate:** Under `UnrealBloomPass(threshold: 1.06)`, confirm idle peach clipboard sheet (`0.70`) and hair/blazer produce zero bloom halo; HDR bloom triggers strictly during active casts and `linkShare` pulses (`> 1.15`).
4. **Zero Per-Frame Allocations & Smooth Blend Gate:** Verify `0` heap allocations inside `evaluatePose()` and `maxDeltaAngle <= 0.45 rad/frame` at `60 FPS` across `IDLE -> RUN -> W -> Q -> E -> R -> IDLE`.
5. **Programmer-Office Theme Lock:** Confirm zero leftover medieval KayKit `Mage` wizard robes or fantasy staves; tailored plum blazer, coral hairpin, lanyard rig, personnel folio pack, and HR clipboard staff read purely as tech-company People Partner comedy.
