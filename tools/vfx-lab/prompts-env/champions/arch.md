# 3D Champion Model, PBR Material & Animation Brief — Arch (`arch`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Silhouette Matrix:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Master Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/arch.md`](../../prompts/arch.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| **ID / Display Name** | `arch` — **Arch, the Software Architect** |
| **Role / Lane** | Artillery / `mid` |
| **Blurb** | "Draws the system on a whiteboard. Then drops it on you from the cloud." |
| **Attack Type / Range** | `ranged` / `520 px` (`base.as: 0.63`, `base.ms: 330`; `noAttack: true` during `flight`) |
| **Primary Color (`colorHex`)** | `#8a6cff` (Architect Violet) |
| **Look Spec (`look`)** | `outfit: 'blazer'`, `hat: 'glasses'`, `prop: 'blueprint'`, `palette: [0x8a6cff, 0xe8e8ff]` |
| **Stance / Kit Mechanic** | **Cloud Migration Stance (`kit:stance:base` / `kit:stance:flight`):** Casting `R` Cloud Migration elevates Arch into `flight` for `5000 ms` (`-30% MS`, `noAttack: true`, untargetable by `minion`, `monster`, `tower`, and `melee` champions; hard CC forces knockdown). While airborne, `Q`, `W`, `E`, and `R` transform into aerial bombardments (`Bombard`, `Carpet Run`, `Server Crash`, and free `Land` tectonic slam). |

### 1.2 Locked Archetype & Isometric Silhouette Read

- **Archetype Lock:** `A4_COAT_MAGE` (Arcane Tech-Caster / Artillery Controller)
- **Base Archetype Proportions:** `H: 2.14 / ShW: 0.88 / WaistW: 0.56 / HipY: 0.96 / ShY: 1.68 / NeckY: 1.88` (world height convention `feet y = 0.00`, facing `+Z`, multiplied by `CHAMP_SCALE = 0.72`).
- **Final Scale Multiplier (`[H, W]`):** `[1.12, 0.96]` (tall commanding architectural silhouette cleanly distinct from `pixel` beret + CSS box, `model` 3 neural orbs, `lint` monocle + red pen spear, and `wire` white drafting coat + UI card).
- **18-Unit Isometric Silhouette Read (`FOV 32 deg`, `pitch 55 deg`):** Architectural geometric wire-frame glasses + silver-gray draped scarf, tall sweeping deep-indigo architect overcoat with sharp angular lapels and wide articulated split coat skirts (`coatL`/`coatR`) that flare outward into flight hover wings during `R` Cloud Migration, towering metallic **Rolled Blueprint Tube Staff** in `hand_r`, floating microservice-cube matrix above `hand_l`, and orbiting wireframe system-diagram rings (`orbitFocus`) around the off-hand shoulder.

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)

All sockets expose zero-allocation world transforms via `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` for [`../../prompts/arch.md`](../../prompts/arch.md):

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` | Authoritative VFX Consumers (`src/three/fx/skills/arch.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, +0.88, +0.05)` (blueprint tube staff crown) | `AA` UML class-box prism release, `Q (Ground)` Monolith plumb-line, `W (Ground)` Event Bus cue, `Q/W/E (Flight)` aerial targeting laser origin |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(+0.02, -0.32, +0.05)` (`rotX = +PI/2`) | Staff channeling sparks, `W (Ground)` Event Bus rail gate launch |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(-0.02, -0.30, +0.07)` (microservice-cube matrix palm) | `Q (Ground)` Monolith coordinate drop gesture, `E (Ground)` Circuit Breaker lever trip |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.50, +0.08)` | `E (Ground)` Circuit Breaker magnetic-coil shield hub, `R (Ground)` Cloud Migration flight thrusters & stratospheric cloud platform anchor |
| `head` | `torso -> headG -> head` | `(0.00, 2.02, +0.04)` | Wire-frame architect glasses glint, `ccBreak` hard-CC takedown shatter, reactive Fresnel rim (`bs-champ-rim-v1`) |
| `feet` | `this.root` | `(0.00, 0.04, 0.00)` | `R (Ground)` Cloud Migration updraft rim & ground-locked altitude shadow stencil during flight, `R (Flight)` `300 px` Land tectonic fracture center |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built in plain ES-module Three.js r160 (`src/three/units/proc.js` and `gear.js`) with tapered lathe forms, beveled architectural lapels, and articulated coat wings (zero raw boxes). Each limb merges its 3 PBR groups into one cached `BufferGeometry`.

| Limb / Rig Node | Sculpted Three.js Primitives (Zero Raw Boxes) | Baked Vertex-AO Range | LOD0 Tris (`high`/`med`) |
| --- | --- | :---: | :---: |
| `torso` (`hips -> torso`) | Tall slender tapered architect overcoat bodice (`LatheGeometry`, 10 radial segs), wide geometric beveled lapels (`ExtrudeGeometry` angular facets), draped silver-gray architectural scarf wrap (`TubeGeometry` looped collar + hanging front tail), slim anodized waist belt. | `0.72` waist/hem -> `1.00` scarf/lapel ridge | `164` |
| `head` (`torso -> headG`) | Sculpted angular head (`LatheGeometry`, 10 segs), neatly swept silver-streaked architect hair crest (`ExtrudeGeometry` bevel), wide hexagonal wire-frame spectacles (`TubeGeometry` rims + thin translucent cyan-violet optical bridge). | `0.76` chin/neck -> `1.00` crown/glasses | `132` |
| `armR` (`armR -> forearmR` + `propMesh`) | Long tailored overcoat sleeve with buttoned cuff (`CylinderGeometry` 8 segs) + **Rolled Blueprint Tube Staff** (tall `1.15 m` anodized violet-aluminum drafting cylinder `CylinderGeometry` 10 segs, machined screw-cap crown, rolled protruding blueprint scroll lip, and holographic emitter finial cone). | `0.74` cuff/grip -> `1.00` staff finial | `158` |
| `armL` (`armL -> forearmL` + off-hand) | Matching overcoat sleeve + **Floating Microservice-Cube Matrix** (3 tiny chamfered octahedral/beveled node prisms suspended in a clean triangle `0.14 m` above the open palm). | `0.74` palm/sleeve -> `1.00` floating cubes | `102` |
| `legL` & `legR` (mirrored pair) | Tall poised stance (`x = +/- 0.18`), slim charcoal tailored trousers (`CylinderGeometry` tapered thighs/calves) and sleek pointed minimalist Chelsea boots (`LatheGeometry`). | `0.72` sole/ankle -> `0.98` knee/hip | `116` (`58 x 2`) |
| `coatL` & `coatR` (articulated flight-wing skirts) | Paired sweeping geometric **Architect Overcoat Skirts** (`ExtrudeGeometry` beveled trapezoid wing-panels pivoted at `hips` `y = 0.96, x = +/- 0.24`), lined underneath with glowing ultraviolet circuit-grid ribs that deploy outward `+0.45 rad` into hover wings during `flight`. | `0.72` lower hem -> `1.00` hip pivot | `124` (`62 x 2`) |
| `orbitFocus` (shoulder diagram rings) | Dual tilted intersecting **Wireframe System-Diagram Rings** (`TorusGeometry` low-poly octagonal rings + 2 tiny orbiting UML node diamond studs pivoted over left shoulder). | `0.80` inner ring -> `1.00` outer diamond | `84` |
| **Totals & Draw Calls** | **9 merged limb/accessory geometries (`3` pooled PBR materials sharing `bs-champ-rim-v1`)** | **Continuous `0.72 - 1.00` vertical AO** | **`880 tris`** (`<= 900` cap), **`<= 3` draw calls** |

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Arch uses strictly 3 pooled `MeshStandardMaterial` slots patched with `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`):

| Material Slot | Assigned Surfaces | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive & Selective Bloom Gate (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Deep indigo architect overcoat & split skirts, silver-gray draped scarf, dark trousers, matte blueprint paper scroll, Chelsea boots, hair, skin | Overcoat `#2c2448`, Scarf `#e8e8ff`, Trousers `#1a162b`, Blueprint `#d8dcff` | `0.82` | `0.00` | `0.35` | `0x000000` idle (vertical AO baked `0.72 -> 1.00`). Clean silhouette separation between indigo coat and crisp silver scarf. |
| **Mat 1 (`metal`)** | Anodized violet-aluminum blueprint tube staff body, machined staff caps, wire-frame spectacle rims, diagram ring frames, cuff studs | Anodized Violet `#8a6cff`, Brushed Silver `#c4ced8` | `0.30` | `0.84` | `0.85` | `0x000000` idle; sharp metallic sheen along the tall vertical staff tube and geometric glasses. |
| **Mat 2 (`accent`)** | Blueprint staff finial hologram emitter, floating microservice-cube cores, orbiting diagram node studs, under-coat flight thruster strips (`coatL`/`coatR`) | Architect Violet `#8a6cff`, Flight Lavender `#c6b3ff`, Landing Scorch `#ff9e7c` | `0.12` | `0.12` | `1.00` | **Idle luminance `< 0.90`:** `0.80` linear emissive on staff crown and diagram nodes (`0.85` on under-coat ribs during `flight`, still `< 0.90` idle bloom cap). **Active Cast / Climax:** Peaks to `1.60 - 2.60` (`> 1.15`) during `Q`/`W`/`E`/`R` Beat 3 climaxes. |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) Tint Contract

- **Idle (`base` ground stance):** `uRimIntensity = 0.00`.
- **Active Flight Stance (`kit:stance:flight`, `5000 ms`):** Persistent ultraviolet flight trim `_stanceCol = 0xc6b3ff`, `uRimIntensity = 0.34` (pulsing gently `0.28 - 0.40` at `1.8 Hz` without tripping bloom).
- **Hover Highlight:** `_hoverCol = 0x8a6cff`, `uRimIntensity = 0.40`.
- **Skill Cast Pulses:** `Q (Ground)` `0x8a6cff` (`peak 1.3`, `0.35 s`), `Q (Flight)` `0xc6b3ff` (`peak 1.2`, `0.22 s`), `W (Ground)` `0xb7a2ff` (`peak 1.2`, `0.22 s`), `W (Flight)` `0xc6b3ff` (`peak 1.5`, `0.35 s`), `E (Ground)` `0xe8e8ff` (`peak 1.3`, `0.25 s`), `E (Flight)` `0xff6e9e` (`peak 1.6`, `0.35 s`), `R (Ground)` `0x8a6cff` (`peak 1.9`, `0.40 s`), `R (Flight)` `0xff9e7c` (`peak 2.2`, `0.40 s`).

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

### 4.1 Primary Weapon (`hand_r`) — Rolled Blueprint Tube Staff
- Towering `1.15 m` anodized violet-aluminum cylindrical blueprint carrying case fitted with machined silver endcaps, a coiled white architecture scroll lip, and a faceted ultraviolet hologram emitter at `weapon_tip`.
- Projects a crisp downward plumb-line laser when drafting `Q (Ground)` Monolith Drop or aerial `Q/W/E (Flight)` strikes.

### 4.2 Off-Hand Tool (`hand_l`) & Shoulder Anchor (`orbitFocus`)
- **Microservice-Cube Matrix (`hand_l`):** Three tiny glowing geometric cube prisms hovering over the open left palm, rearranging rapidly during casts.
- **Orbiting System-Diagram Rings (`orbitFocus`):** Twin tilted interlocking wireframe rings with 2 UML diamond studs orbiting behind the left shoulder (`1.2 rad/s`), visually setting Arch apart from `model` (3 round tensor orbs) and `pixel` (square CSS wireframe box).

### 4.3 Live Ground vs Flight Visual Stance Shift (`kit:stance:base` <-> `kit:stance:flight`)
- **Ground Stance (`base`):**
  - Overcoat skirts (`coatL`/`coatR`) drape vertically with natural cloth sway (`+/- 0.12 rad`), hiding their underside thruster circuit ribs.
  - Feet remain strictly ground-pinned (`y = 0.00`), blueprint staff rests upright as a drafting conduit, and `orbitFocus` orbits calmly at `1.2 rad/s`.
- **Flight Stance (`kit:stance:flight`, `5000 ms` via `R` Cloud Migration):**
  - **Hover-Wing Coat Flare:** `coatL` and `coatR` flare outward `+0.45 rad` laterally and lock into rigid aerodynamic hover-wings, exposing glowing ultraviolet under-coat thruster circuit strips (`#c6b3ff` @ `0.85` linear).
  - **Vertical Cloud Hover Lift:** Model elevates cleanly (`+0.55 m` rig hover offset layered cleanly into the `+2.4 m` flight platform presentation in `arch.js`), boots tuck slightly back (`legs +0.28 rad`), torso leans gracefully into an aerial overseer hover (`pitch +0.14 rad`), and `orbitFocus` rings tilt horizontal beneath `chest` spinning at `2.6 rad/s` like a halo radar gimbal.
  - **Ground Shadow Lock:** `feet` remains projected on the ground plane (`y = 0.04`) anchoring the high-contrast altitude shadow stencil so skillshot hitbox clarity never drifts.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snap, `tau = 0.055 s` locomotion/recovery).

### 5.1 Idle & Office-Prop Fidget
- **Archetype `A4_COAT_MAGE` Ground Idle (`2.8 s` breathing period, `sy: +/- 0.014`):** Tall poised upright stance (`feet y = 0.00`), `hand_l` raised slightly palm-up conducting the microservice-cube matrix, `orbitFocus` orbiting at `1.2 rad/s` with `+/- 0.05 m` sine bob, split overcoat skirts (`coatL`/`coatR`) swaying gently.
- **Flight Hover Idle (`1.5 s` period):** Smooth buoyant vertical sine float (`+/- 0.06 m`) with flared `+0.45 rad` hover-wing coat skirts, tucked legs, and blueprint staff held horizontal-forward like an orbital targeting pointer.
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.6 s` duration):** Lifts `hand_l` to adjust the hexagonal wire-frame spectacles at the temple (`0.35 s`) triggering a clean specular gleam pulse, then spins the blueprint tube staff `180 deg` as `orbitFocus` rings snap cleanly into alignment; cancels in `0.08 s` on input.

### 5.2 Locomotion (`Walk` / `Run` / `Haste Sprint` / `Flight Glide`)
- **Walk (`70 - 259 px/s`):** Poised long-coat stride (`6.5 + speed * 0.015 rad/s`), subtle lean `0.06 rad`, arm/leg swing `0.40 / 0.48 rad`, `coatL`/`coatR` trailing smoothly via 2nd-order spring (`omega = 14`, `zeta = 0.72`).
- **Run (`260 - 419 px/s`):** Sweeping coat stride (`8.5 + speed * 0.016 rad/s`), forward lean `0.16 rad`, blueprint staff angled forward-down like a surveying lance, scarf tail and coat skirts billowing aft (`capped +/- 0.65 rad`).
- **Haste Sprint (`>= 420 px/s`, e.g., `E` Circuit Breaker `+30% MS`):** Sleek `+0.26 rad` forward glide lean with `feet` dust puffs on `high`/`med`.
- **Flight Locomotion (`kit:stance:flight`, `-30% MS`):** Zero leg cycling; Arch glides horizontally with flared coat wings banking smoothly into turns (`roll = clamp(-yawVel * 0.14, -0.32, 0.32)`) and pitching forward `0.18 rad` along travel vector.

### 5.3 Basic Attack (`RANGED_WAND_CAST` — Ground Only, 3-Beat Kinesthetic Curve)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `0 - 35 ms` VFX lock):** Draws blueprint staff crown slightly back (`armR -0.95 rad`, torso yaw `-0.22 rad`), `hand_l` rises in conductor counter-balance.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, projectile at `p = 0.36`):** Crisp forward conductor wrist-flick (`armR -> -1.55 rad`, recoil `-0.12 m`), `orbitFocus` pulses forward cleanly as the UML class-box prism launches from `weapon_tip`.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`):** Smooth return to poised `A4` upright stance without interrupting lower-body movement. Disabled (`noAttack: true`) while `kit:stance:flight` is active.

### 5.4 Per-Slot Skill Cast Archetypes & 5-Beat VFX Timestamp Lock

| Slot & Stance | Skill Name | Cast Archetype | VFX Hold Dip / Delay Lock (`../../prompts/arch.md`) | Body Choreography & Hooks (`pulseRim` / `triggerCastRecoil`) |
| --- | --- | --- | --- | --- |
| **`Q` (Ground)** | Monolith Drop (`circle`) | `cast_slam` | `delay: 650 ms` (`holdDip: 85 ms`, `565 - 650 ms`) | Raises blueprint staff vertically (`armR -2.6 rad`) while `hand_l` drafts target circle, pauses `85 ms` at apex, then slams staff downward at `t = 650 ms` syncing monolith impact; `pulseRim(0x8a6cff, 1.3, 0.35)`, `triggerCastRecoil('q', 0.55)`. |
| **`Q` (Flight)** | Bombard (`circle`, flight) | `cast_slam` (aerial) | `delay: 400 ms` (`holdDip: 55 ms`, `345 - 400 ms`) | Airborne rapid downward staff sweep (`armR -1.8 -> -0.6 rad`) releasing 3 mortar shells from beneath hover wings at `t = 400 ms`; `pulseRim(0xc6b3ff, 1.2, 0.22)`, `triggerCastRecoil('q', 0.35)`. |
| **`W` (Ground)** | Event Bus (`projectile`, pierce) | `cast_thrust` | Compressed `holdDip: 55 ms` (`0 - 55 ms`) | Sweeps staff sideways (`-0.45 rad` coil) and snaps `weapon_tip` forward (`+Z`) at `t = 55 ms` opening the pub/sub transit gate; `pulseRim(0xb7a2ff, 1.2, 0.22)`, `triggerCastRecoil('w', 0.45)`. |
| **`W` (Flight)** | Carpet Run (`line`, flight) | `cast_thrust` (aerial) | `delay: 350 ms` (`holdDip: 70 ms`, `280 - 350 ms`) | Sweeps blueprint staff across target lane painting the `700 x 140 px` corridor, locks `70 ms`, then snaps wrist as 6 domino craters detonate at `t = 350 ms`; `pulseRim(0xc6b3ff, 1.5, 0.35)`, `triggerCastRecoil('w', 0.50)`. |
| **`E` (Ground)** | Circuit Breaker (`self`) | `cast_channel` | Compressed `holdDip: 45 ms` (`0 - 45 ms`) | Draws `hand_l` sharply inward to `chest` and snaps outward like tripping a heavy breaker switch at `t = 45 ms`, deploying coil halo; `pulseRim(0xe8e8ff, 1.3, 0.25)`, `triggerCastRecoil('e', 0.35)`. |
| **`E` (Flight)** | Server Crash (`circle`, flight) | `cast_slam` (aerial) | `delay: 650 ms` (`holdDip: 85 ms`, `565 - 650 ms`) | Tips blueprint staff steeply downward pushing a 42U rack over the cloud edge, `85 ms` plummet tension hold, sharp downward chop at `t = 650 ms` BSOD shatter; `pulseRim(0xff6e9e, 1.6, 0.35)`, `triggerCastRecoil('e', 0.60)`. |
| **`R` (Ground)** | Cloud Migration (`flight`) | `STANCE_SWAP` / `cast_channel` | Compressed `holdDip: 80 ms` (`0 - 80 ms`) | Plants staff vertically (`0 - 80 ms` crouch compression), flares `coatL`/`coatR` outward `+0.45 rad` into hover wings while rising smoothly into aerial flight stance at `t = 80 ms`; `pulseRim(0x8a6cff, 1.9, 0.40)`, `triggerCastRecoil('r', 0.75)`. |
| **`R` (Flight)** | Land (`circle`, flight) | `cast_slam` | Compressed `holdDip: 65 ms` (`0 - 65 ms`) | Steep vertical dive plunge staff-first (`65 ms`), slams onto ground at `y = 0.00` (`hipsY -0.10 m`, `sy: 0.86`) folding coat wings cleanly back to `base` stance; `pulseRim(0xff9e7c, 2.2, 0.40)`, `triggerCastRecoil('r', 0.90)`. |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `STANCE_SWAP`, `DEATH`)
- **`HIT_FLINCH` (`0.10 s` additive):** Crisp `-0.14 rad` upper-torso recoil and `+0.12 rad` head tilt; never disrupts aerial hover stability.
- **CC Overrides (`cc:*`):** Standard `06_CHARACTER_ANIMATIONS.md` poses. Receiving hard CC (`cc:stun`/`cc:airborne`/`cc:suppress`) while in `flight` triggers immediate knockdown (`on: 0, why: 'downed'`), folding coat wings abruptly and dropping Arch to `y = 0.00` with `sy: 0.84` impact squash before blending into the CC pose.
- **`RECALL` (`RECALL_MS`):** Perches poised atop an instant holographic drafting hover-pad (`0 - 0.25 s`), unrolls a glowing holographic blueprint sheet between `hand_r` and `hand_l` and sketches rapid system boxes (`0.25 s` to `RECALL_MS - 0.60 s`), then levitates `+0.18 m` with ultraviolet-gold rim ramp (`0 -> 1.85`) and crisp vertical vanish.
- **`STANCE_SWAP` (`0.34 s` Ground <-> Flight):** Smooth `coatL`/`coatR` wing-flare (`0.00 -> +0.45 rad`), `orbitFocus` horizontal tilt, and `+0.55 m` vertical glide lift synced to ultraviolet rim surge.
- **`DEATH` (`0.65 s`):** Forces immediate descent if airborne; knees buckle (`0 - 0.18 s`), tall overcoat slumps backward onto floor (`0.18 - 0.50 s`, `hips.rotation.x -> -1.45 rad`, `12%` bounce), blueprint tube rolls away from right hand, and `orbitFocus` rings + staff crown flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) and extinguish.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select 3D Stage (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Glides down from `HERO_Y + 0.35 m` with coat skirts briefly flared at `+0.30 rad`, touching down gracefully at `t = 0.18 s` (`sy: 0.90 -> 1.0`) as coat wings settle vertically with `pulseRim(0x8a6cff, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Adjusts wire-frame spectacles and snaps `orbitFocus` diagram rings `90 deg` automatically while idle.
- **Q / W / E / R Preview Poses:** Triggers `cast_slam` monolith drop (`Q`), `cast_thrust` event-bus rail gesture (`W`), `cast_channel` breaker snap (`E`), and `STANCE_SWAP` brief Cloud Migration hover-wing lift (`R`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0x8a6cff, 1.65, 0.48)`.
- **Lock-In Signature Salute (`0.75 s`):** Plants the blueprint staff butt cleanly onto the hexagonal plinth, flares coat skirts briefly in a `0.25 m` low levitation hover while conducting the microservice matrix forward, synced to `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion Rules

| Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`880 tris`), wire-frame spectacles, draped scarf, microservice 3-cube matrix, dual `orbitFocus` rings & flared coat wings | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full 2nd-order `coatL`/`coatR` & scarf spring + continuous `orbitFocus` spin + `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`880 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | 1st-order damped coat lag + `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`462 tris` — simplifies `orbitFocus` to 1 ring, merges microservice matrix to 1 prism, omits spectacle bridge & cuff studs) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Rigidly parented coat skirts (still toggle `+0.45 rad` during flight), `castShadow = false` |
| **`setReducedMotion(true)`** | Full geometry for active tier | Unchanged | Clamps idle breathing/fidget/orbit bob to `0.35x`, disables coat spring overshoot, disables hit-flinch head kick and sprint dust |

### 6.3 5-Point Visual & Technical Verification Checklist

- [ ] **Unlit Black-Fill Isometric Silhouette Test:** At `55 deg` pitch and `18`-unit zoom in pure black silhouette, Arch's tall blueprint tube staff, sweeping angular overcoat skirts (and wide `+0.45 rad` flight hover-wing silhouette), and orbiting diagram rings distinguish cleanly from `pixel`, `model`, `lint`, and `wire`.
- [ ] **6-Socket Phase 1 VFX Alignment:** Trigger `AA`, Ground `Q/W/E/R`, and Flight `Q/W/E/R` in VFX Practice Ground and verify exact socket tracking (including `feet` ground-shadow anchor lock during flight).
- [ ] **Zero Idle Bloom Gate:** Verify `Mat 2` staff finial, diagram nodes, and under-coat flight strips stay strictly `< 0.90` linear (`0.80` ground / `0.85` flight) producing zero idle bloom halo under `UnrealBloomPass(threshold: 1.06)`, blooming only during Beat 3 climaxes (`> 1.15`).
- [ ] **Zero Per-Frame Allocations & Budget Lock:** Verify `880 tris` (`<= 900`), `<= 3` draw calls (`1` on `low` at `462 tris`), zero allocations inside `evaluatePose`/`update`, and feet pinned to `y = 0.00` in Ground stance.
- [ ] **Programmer-Office Theme Lock:** Confirm zero wizard robes or medieval staffs remain; silhouette reads unmistakably as a Software Architect wielding a rolled blueprint tube, geometric spectacles, architect overcoat, and floating microservice diagrams.
