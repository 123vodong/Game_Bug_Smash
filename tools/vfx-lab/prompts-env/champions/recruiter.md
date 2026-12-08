# 3D Champion Model, PBR Material & Animation Brief — Recruiter (`recruiter`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Silhouette Matrix:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Master Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/recruiter.md`](../../prompts/recruiter.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| **ID / Display Name** | `recruiter` — **Recruiter, the Headhunter** |
| **Role / Lane** | Assassin / `jungle` |
| **Blurb** | "Your skills are a great fit for her pipeline. Her pipeline is your health bar." |
| **Attack Type / Range** | `melee` / `125 px` (`base.as: 0.67`, `base.ms: 350`) |
| **Primary Color (`colorHex`)** | `#e0447c` (Headhunter Magenta) |
| **Look Spec (`look`)** | `outfit: 'suit'`, `hat: 'earpiece'`, `prop: 'briefcase'`, `palette: [0xe0447c, 0x222b3a]` |
| **Stance / Kit Mechanic** | **CV Pickup Pipeline (`kit:cv:<0-6>`):** Skill hits on enemy champions drop `1` CV, takedowns drop `2`, and `E` Poach drops `2` CVs at launch origin (max `6` live). Collecting CVs heals and grants CDR (`700 ms` Q/W/E, `350 ms` R); enemy champions can deny them. `R` Headhunted executes (`+40%` missing HP), resets `E` on kill, and vacuums every CV in `900 px`. |

### 1.2 Locked Archetype & Isometric Silhouette Read

- **Archetype Lock:** `A3_PHANTOM` (Sleek Assassin / Stealth)
- **Base Archetype Proportions:** `H: 1.94 / ShW: 0.84 / WaistW: 0.50 / HipY: 0.88 / ShY: 1.52 / NeckY: 1.70` (world height convention `feet y = 0.00`, facing `+Z`, multiplied by `CHAMP_SCALE = 0.72`).
- **Final Scale Multiplier (`[H, W]`):** `[1.00, 0.90]` (razor-slim predatory executive contour, clearly separated from `zero` cyber-hoodie + forked scarf, `cabler` hardhat + dorsal cable reel, and `indie` gaming headphones + arcade cannon).
- **18-Unit Isometric Silhouette Read (`FOV 32 deg`, `pitch 55 deg`):** Sharp popped high-collar midnight-charcoal stealth blazer with unmistakable hot-magenta inner lining, sleek wireless headhunter earpiece with forward glowing mic stalk, razor-edged slim obsidian **Executive Attache Blade** angled back from `hand_r`, glowing fanned pink **CV-Contract Daggers** in `hand_l`, and a sweeping split crimson-lined coat-tail (`coatTail`) trailing behind the hips.

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)

All sockets expose zero-allocation world transforms via `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` for [`../../prompts/recruiter.md`](../../prompts/recruiter.md):

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` | Authoritative VFX Consumers (`src/three/fx/skills/recruiter.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, +0.64, +0.04)` (attache-blade razor tip) | `AA` razor business-card slash, `E` Poach arrival stab, `R` Headhunted execute cut |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(+0.02, -0.30, +0.04)` (`rotX = +PI/2`) | Beat 1 dial-tone flick sparks, `R` Headhunted offer-stamp blade cue |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(-0.02, -0.30, +0.06)` (fanned CV-contract grip) | `Q` Cold Call waveform bolt launch, `W` Non-Compete scroll cast, `E` Poach 2-CV origin scatter |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.36, +0.07)` | `W` Non-Compete pulse hub, `CV` vacuum convergence receiver (`take` heal/CDR chime), `E` dash slipstream |
| `head` | `torso -> headG -> head` | `(0.00, 1.84, +0.03)` | Wireless earpiece ring ping on `Q` Cold Call, reactive Fresnel rim (`bs-champ-rim-v1`) |
| `feet` | `this.root` | `(0.00, 0.04, 0.00)` | `W` `170 px` Non-Compete contract circle anchor, `E` origin CV drop pads, `R` target crosshair lock |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built in plain ES-module Three.js r160 (`src/three/units/proc.js` and `gear.js`) with tapered lathe forms, beveled blazer lapels, and articulated split coat-tails (zero raw boxes). Each limb merges its 3 PBR groups into one cached `BufferGeometry`.

| Limb / Rig Node | Sculpted Three.js Primitives (Zero Raw Boxes) | Baked Vertex-AO Range | LOD0 Tris (`high`/`med`) |
| --- | --- | :---: | :---: |
| `torso` (`hips -> torso`) | Sleek hourglass-tapered executive stealth suit torso (`LatheGeometry`, 10 radial segs), high popped angular lapel collar (`ExtrudeGeometry` bevel with crimson inner lining faces), slim waist clasp belt, subtle asymmetric silk lapel pin. | `0.72` waist/hem -> `1.00` high collar peak | `162` |
| `head` (`torso -> headG`) | Sculpted angular head (`LatheGeometry`, 10 segs), sharp asymmetric bob/swept-back executive hairstyle (`ExtrudeGeometry` beveled sweep), curved chrome **Bluetooth Headhunter Earpiece** (`TubeGeometry` ear-arch + forward mic stalk with glowing magenta LED tip). | `0.76` jawline -> `1.00` crown/earpiece | `136` |
| `armR` (`armR -> forearmR` + `propMesh`) | Slim tailored suit sleeve (`CylinderGeometry` 8 segs) + tapered gloved wrist + **Slim Executive Attache Blade** (razor-chamfered obsidian briefcase-blade `ExtrudeGeometry` with satin black-chrome handle, metallic corner clasps, and magenta laser-cut edge channel). | `0.74` inner cuff -> `1.00` razor edge | `154` |
| `armL` (`armL -> forearmL` + off-hand) | Matching slim gloved arm + **Fanned CV-Contract Daggers** (3 splayed beveled translucent-edged resume sheets `ExtrudeGeometry` arranged in an unmistakable assassin throwing-fan arc with glowing magenta seal headers). | `0.74` palm/base -> `1.00` CV fan tips | `132` |
| `legL` & `legR` (mirrored pair) | Narrow predatory stance (`x = +/- 0.19`), slim tailored stealth slacks (`CylinderGeometry` tapered thigh/calf) and sleek pointed-toe stiletto/tactical executive boots (`LatheGeometry`). | `0.72` sole/ankle -> `0.98` hip fold | `124` (`62 x 2`) |
| `coatTail` (secondary spring node) | Forked twin-panel **Crimson-Lined Tailcoat Hem** (`ExtrudeGeometry` tapered split panels pivoted at `hips` `y = 0.88, z = -0.16`, inner underside painted crimson `#e0447c` for high-contrast flip read during dashes). | `0.72` inner vent -> `1.00` upper hip seam | `96` |
| **Totals & Draw Calls** | **7 merged limb geometries (`3` pooled PBR materials sharing `bs-champ-rim-v1`)** | **Continuous `0.72 - 1.00` vertical AO** | **`804 tris`** (`<= 900` cap), **`<= 3` draw calls** |

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Recruiter uses strictly 3 pooled `MeshStandardMaterial` slots patched with `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`):

| Material Slot | Assigned Surfaces | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive & Selective Bloom Gate (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Midnight-charcoal tailored stealth blazer, slacks, crimson inner collar & coat-tail lining, matte obsidian attache shell, gloves, hair, skin | Suit `#222b3a`, Inner Lining `#e0447c`, Gloves `#141922`, CV Paper `#f8eef2` | `0.80` | `0.00` | `0.35` | `0x000000` idle (vertical AO baked `0.72 -> 1.00`). High value contrast between dark charcoal shell and crimson inner lining. |
| **Mat 1 (`metal`)** | Satin black-chrome attache blade bevels, briefcase clasps, earpiece arch, belt buckle, blazer lapel pin | Satin Black Chrome `#667080`, Highlight Steel `#b8c2cc` | `0.28` | `0.86` | `0.85` | `0x000000` idle; razor specular glint catches key light along the attache-blade edge. |
| **Mat 2 (`accent`)** | Hot-magenta wireless earpiece stalk LED, attache-blade edge seam, glowing CV-contract wax seals on `hand_l` fan | Headhunter Magenta `#e0447c`, Poach Coral `#ff9f67`, Rose `#ff7896` | `0.12` | `0.12` | `1.00` | **Idle luminance `< 0.90`:** `0.78` linear emissive on earpiece LED and CV seals (zero idle bloom halo). **Active Cast / Climax:** Peaks to `1.55 - 2.60` (`> 1.15`) during `Q`/`W`/`E` snaps and `R` Headhunted execute. |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) Tint Contract

- **Idle:** `uRimIntensity = 0.00`.
- **Hover Highlight:** `_hoverCol = 0xe0447c`, `uRimIntensity = 0.40`.
- **Skill Cast & Reset Pulses:** `Q` `0xe0447c` (`peak 1.1`, `0.20 s`), `W` `0xff7896` (`peak 1.2`, `0.30 s`), `E` `0xff9f67` (`peak 1.4`, `0.25 s`), `R` `0xe0447c` (`peak 2.1`, `0.45 s`), `R` kill `E`-reset glint `0xf4e04d` (`peak 1.6`, `0.30 s`).

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

### 4.1 Primary Weapon (`hand_r`) — Slim Executive Attache Blade
- Sleek ultra-thin obsidian briefcase sculpted with a beveled razor-chrome leading edge (`0.68 m` long) and recessed magenta laser-trim channel (`Mat 2`).
- Held close to the right hip in a coiled reverse-ready grip for fast jab-slashes (`AA`), lunging `E` Poach stabs, and lethal `R` Headhunted cuts.

### 4.2 Off-Hand Tool (`hand_l`) — Fanned CV-Contract Daggers
- Three fanned glowing-seal CV contracts splayed sharply from the left gloved hand (`0.38 m` fan width), serving as visual source for `Q` Cold Call waveform bolts and `W` Non-Compete red-tape scrolls.

### 4.3 Dorsal & Head Silhouette Anchor (`coatTail` + Earpiece)
- **Split Crimson-Lined Coat-Tail (`coatTail`):** Articulated rear coat panels flare dynamically during sprints and `E` Poach dashes, exposing the vivid `#e0447c` crimson inner lining from the 55-deg isometric angle.
- **Wireless Earpiece:** Curved chrome ear-arch with forward glowing magenta LED stalk that blinks once per idle cycle and pulses on `Q` Cold Call.

### 4.4 Live Kit State Indicators (`kit:cv:<0-6>`)
- **Pipeline CV Counter (`kit:cv:<n>`):** As Recruiter has `1..6` live CVs on the map, the `hand_l` CV-fan seal brightness steps subtly within the safe non-bloom band (`0.62 -> 0.86` linear) and the earpiece LED pulses at a faster scan cadence (`0.6 Hz -> 1.8 Hz`), flaring sharply when `R` Headhunted vacuums CVs within `900 px`.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snap, `tau = 0.055 s` locomotion/recovery).

### 5.1 Idle & Office-Prop Fidget
- **Archetype `A3_PHANTOM` Idle (`2.4 s` breathing period, `sy: +/- 0.016`):** Ground-pinned narrow feet (`y = 0.00`), low coiled predator crouch (`hipsY -0.06`, torso `+0.15 rad`), attache blade and CV fan tucked close to ribs, `coatTail` swaying in slow figure-8 breeze (`0.7 Hz`).
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration):** Taps the glowing chrome earpiece briefly with `hand_l` index gesture while tilting head as if screening a candidate call, then executes a crisp `360 deg` wrist-twirl on the attache blade (`armR`) and fans the CV daggers sharply; cancels in `0.08 s` on input.

### 5.2 Locomotion (`Walk` / `Run` / `Haste Sprint`)
- **Walk (`70 - 259 px/s`):** Stalking catwalk prowl (`6.5 + speed * 0.015 rad/s`), forward lean `0.11 rad`, arm/leg swing `0.45 / 0.50 rad`, CoM bob `0.035 m`, smooth counter-hip sway.
- **Run (`260 - 419 px/s`):** Low agile assassin dash-stride (`8.5 + speed * 0.016 rad/s`), torso lean `0.22 rad`, attache blade trailed horizontally backward (`armR +0.75 rad`), `coatTail` lifted back via 2nd-order spring (`omega = 14`, `zeta = 0.72`, capped `+/- 0.65 rad`).
- **Haste Sprint (`>= 420 px/s`):** Full `A3_PHANTOM` aerodynamic swept-back arms sprint (`torso pitch +0.34 rad`, `armL/armR` swept `+1.05 rad` aft, `coatTail` streaming flat showing crimson lining), subtle `feet` dust puffs on `high`/`med`.

### 5.3 Basic Attack (`MELEE_JAB` — 3-Beat Kinesthetic Curve)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `0 - 35 ms` VFX lock):** Snaps `hand_r` wrist tightly across `chest` (alternating with `hand_l` CV-fan flick on even hits), torso coils `-0.32 rad` yaw, priming `weapon_tip`.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, damage at `p = 0.36`):** Razor-fast forward thrust-slash (`armR` extends `+0.28 m` along `+Z`, root lunge `+0.20 m`) synced to business-card flick arc and 5 fluttering resume scraps.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`):** Snappy elastic recoil straight back to coiled `A3` crouch.

### 5.4 Per-Slot Skill Cast Archetypes & 5-Beat VFX Timestamp Lock

| Slot | Skill Name | Cast Archetype | VFX Hold Dip / Delay Lock (`../../prompts/recruiter.md`) | Body Choreography & Hooks (`pulseRim` / `triggerCastRecoil`) |
| --- | --- | --- | --- | --- |
| **`Q`** | Cold Call (`projectile` + CV) | `cast_thrust` | Compressed `holdDip: 45 ms` (`0 - 45 ms`) | Taps `head` earpiece briefly while coiling `armL` (`-0.40 rad` yaw), snaps `hand_l` forward along `+Z` at `t = 45 ms` firing the stepped phone-ring waveform bolt (`720 px`); `pulseRim(0xe0447c, 1.1, 0.20)`, `triggerCastRecoil('q', 0.40)`. |
| **`W`** | Non-Compete Clause (`circle`, root) | `cast_slam` | `delay: 500 ms` (`holdDip: 75 ms`, `425 - 500 ms`) | Snaps attache blade open overhead and drives `hand_l` contract scroll downward (`0 - 150 ms`), holds brief taut clinch pose into `t = 500 ms` as red-tape ropes bind target ankles; `pulseRim(0xff7896, 1.2, 0.30)`, `triggerCastRecoil('w', 0.45)`. |
| **`E`** | Poach (`dash`, toTarget + 2 CVs) | `cast_dash` | Compressed `holdDip: 45 ms` (`0 - 45 ms`) | Deep predator coil (`hipsY -0.12`, `45 ms` spring hold) swinging attache blade wide to scatter 2 CVs at origin, rockets horizontally (`torso pitch +0.52 rad`, `sz 1.12`) up to `480 px`, snapping into a razor arrival lunge stab; `pulseRim(0xff9f67, 1.4, 0.25)`, `triggerCastRecoil('e', 0.60)`. |
| **`R`** | Headhunted (`target`, execute + CV collect) | `cast_thrust` | `holdDip: 105 ms` (`0 - 105 ms` sniper silence) | Locks `head` sightline onto target, draws attache blade back to cheek in dead-still `105 ms` sniper hold while `coatTail` lifts in CV vacuum updraft, then explodes forward in a blistering diagonal execute thrust (`prop pz +0.28`) at `t = 105 ms`; `pulseRim(0xe0447c, 2.1, 0.45)`, `triggerCastRecoil('r', 0.85)`. |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `DEATH`)
- **`HIT_FLINCH` (`0.10 s` additive):** Crisp `-0.14 rad` upper-torso snap and `+0.12 rad` head kickback; never cancels `E` lunge or `R` execute hold.
- **CC Overrides (`cc:*`):** Standard `06_CHARACTER_ANIMATIONS.md` poses (`cc:stun`/`suppress`, `cc:airborne` tucked tumble + `sy: 0.84` squash, `cc:root` floor-pinned straining stance, `cc:charm` weightless drift, `cc:fear` frantic arms-up scramble).
- **`RECALL` (`RECALL_MS`):** Drops cleanly onto one knee (`0 - 0.25 s`), opens the slim attache blade flat across the thigh and flicks through glowing CV cards while speaking into the glowing earpiece (`0.25 s` to `RECALL_MS - 0.60 s`), then rises `+0.18 m` with quadratic magenta-gold rim ramp (`0 -> 1.85`) and crisp vertical vanish.
- **`DEATH` (`0.65 s`):** Knees buckle (`0 - 0.18 s`), sleek suit collapses cleanly to floor (`0.18 - 0.50 s`, `hips.rotation.x -> -1.45 rad`, `12%` bounce settle), crimson coat-tails drape flat, attache blade slides open beside hand, and earpiece LED + CV seals flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) and power off.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select 3D Stage (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Drops cleanly from `HERO_Y + 0.35 m` (`scale 0.72`, `easeOutBack`) into a low assassin crouch at `t = 0.18 s` (`sy: 0.88 -> 1.0`), coat-tails flaring outward on landing with `pulseRim(0xe0447c, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Executes earpiece tap + attache-blade wrist twirl automatically while idle on plinth.
- **Q / W / E / R Preview Poses:** Triggers `cast_thrust` card flick (`Q`), `cast_slam` contract seal drop (`W`), `cast_dash` poach lunge (`E`), and `cast_thrust` headhunted sniper-execute (`R`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0xe0447c, 1.65, 0.48)`.
- **Lock-In Signature Salute (`0.75 s`):** Snaps `hand_r` attache blade cleanly across chest, flicks a single glowing CV forward with `hand_l` while touching the earpiece stalk with a sharp chin dip, synced to `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion Rules

| Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`804 tris`), popped crimson-lined collar, earpiece mic stalk, fanned 3-card CV daggers & forked `coatTail` | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full 2nd-order `coatTail` spring + fidgets + `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`804 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | 1st-order damped `coatTail` lag + `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`430 tris` — merges CV fan into 1 blade wedge, omits earpiece mic stalk, belt buckle & lapel pin) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Rigidly parented `coatTail`, `castShadow = false` |
| **`setReducedMotion(true)`** | Full geometry for active tier | Unchanged | Clamps idle breathing/fidget to `0.35x`, disables `coatTail` spring overshoot, disables hit-flinch head kick and sprint dust |

### 6.3 5-Point Visual & Technical Verification Checklist

- [ ] **Unlit Black-Fill Isometric Silhouette Test:** At `55 deg` pitch and `18`-unit zoom in pure black silhouette, Recruiter's popped high blazer collar, swept bob + earpiece stalk, razor attache blade, fanned CV daggers, and forked coat-tails distinguish cleanly from `zero`, `cabler`, and `indie`.
- [ ] **6-Socket Phase 1 VFX Alignment:** Trigger `AA`, `Q`, `W`, `E`, and `R` (with live ground CVs) in VFX Practice Ground and verify exact alignment across `weapon_tip`, `hand_r`, `hand_l`, `chest`, `head`, and `feet`.
- [ ] **Zero Idle Bloom Gate:** Verify `Mat 2` earpiece LED, attache laser-edge, and CV seals stay strictly `< 0.90` linear (`0.78` base, max `0.86` at 6 CVs) producing zero idle bloom halo under `UnrealBloomPass(threshold: 1.06)`, blooming only during Beat 3 casts (`> 1.15`).
- [ ] **Zero Per-Frame Allocations & Budget Lock:** Verify `804 tris` (`<= 900`), `<= 3` draw calls (`1` on `low` at `430 tris`), zero allocations inside `evaluatePose`/`update`, and feet pinned to `y = 0.00`.
- [ ] **Programmer-Office Theme Lock:** Confirm zero medieval rogue armor or fantasy daggers remain; silhouette reads unmistakably as a corporate tech headhunter armed with an executive attache blade, fanned CVs, stealth blazer, and wireless earpiece.
