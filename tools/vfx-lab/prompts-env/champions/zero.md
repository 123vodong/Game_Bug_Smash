# Zero (`zero`) — 3D Champion Model, PBR Material & Animation Brief

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Art Direction:** [`../00_MASTER_3D_ART_DIRECTION.md`](../00_MASTER_3D_ART_DIRECTION.md)  
**Silhouette Matrix:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/zero.md`](../../prompts/zero.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `zero` / **Zero** — *the Security Ninja* |
| **Role / Lane** | `Assassin` / `jungle` |
| **Attack Type / Range** | `melee` / `125 px` (`1.25` world units at `S = 0.01`) |
| **Primary Color & Look Palette** | `colorHex: #b084ff`; `look`: `outfit: hoodie`, `hat: mask`, `prop: dagger`, `palette: [0x1a1a2e, 0xb084ff]` |
| **Locked Archetype & Base Frame** | `A3_PHANTOM` (`H: 1.94 / ShW: 0.84 / WaistW: 0.50 / HipY: 0.88 / ShY: 1.52 / NeckY: 1.70`) |
| **Final Scale Multiplier `[H, W]`** | `[0.95, 0.88]` (applied on top of `CHAMP_SCALE = 0.72`; feet grounded at `y = 0.00`, front facing `+Z`) |
| **Legacy Silhouette Retired** | KayKit `Skeleton_Rogue` fantasy undead skull and medieval rogue tunic (`rig: 'Skeleton_Rogue', null, null`) |

### Isometric Silhouette Read (18-Unit Camera Zoom, 55-deg Pitch, FOV 32 deg)
Zero reads immediately from overhead as a **narrow, coiled dart-like cybersecurity infiltrator**: a **deep stealth cyber-hoodie** drawn over a **sculpted half-face respirator mask** with a razor-thin violet visor slit, a **flowing forked twin-tail data scarf** (`coatTail`) trailing behind the crouched spine, and **matched twin reverse-grip hex-address daggers** angled close to the ribs. Zero undead bones or medieval ninja tropes.

### Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)

| Socket Name | Rig Node Path | Authoring Local Offset (`units`) | Primary VFX Consumers ([`../../prompts/zero.md`](../../prompts/zero.md)) |
| --- | --- | --- | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh -> tip` | `(0.00, +0.58, 0.00)` at right hex-dagger point (`+PI/2` X on `handslot.r`; fallback `(0, 0, 0.55)`) | `AA` right-hand hex-address cross-slash, `E` Brute Force keygen blade-fan origin, `R` Zero-Day void spear thrust |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.50, 0.06)` | Primary reverse-grip dagger pivot, `triggerCastRecoil` wrist flick |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.50, 0.06)` | Paired left hex-dagger pivot for alternating `AA` X-cut, `Q` Fork Process floor slash, `E` 360 spin, `R` twin X-slash |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.34, 0.08)` (`shY - 0.18`) | `Q` shadow-process memory thread anchor, `W` shattered silhouette husk center, `pulseRim` Fresnel flash |
| `head` | `torso -> headG -> head` | `(0.00, 1.83, 0.04)` (`neckY + 0.13`) | `W` stealth hood fade cue, overhead violet visor slit anchor |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | Ground-pinned predator crouch, `Q` ink-black floor tendrils, `W` memory-address shear line, `E` cyclone base seam |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly in plain ES-module Three.js r160 (`src/three/units/proc.js` + `src/three/units/gear.js`) with zero raw un-beveled cubes. Sub-parts per articulated limb merge via `mergeGeometries([matteGeo, metalGeo, accentGeo], true)` into a single cached multi-group `BufferGeometry` per `champId`, with smooth `computeVertexNormals()` and baked vertical vertex-AO darkening (`0.72` inside hood cowl/underarms to `1.00` on hood ridge, scarf folds, and blade bevels).

| Rig Node / Limb Group | Plain-JS Three.js r160 Primitives (Zero Raw Boxes) | Material Groups | LOD0 Tris (`high`/`med`) | LOD1 Tris (`low`) |
| --- | --- | --- | :---: | :---: |
| `torso` | 10-seg `LatheGeometry` narrow tapered stealth cyber-hoodie + high beveled tech-collar cowl (`ExtrudeGeometry`) + angled dark-titanium chest lanyard buckle + slim belt pouches | `matte`, `metal`, `accent` | `164` | `90` |
| `coatTail` (Secondary Spring) | Articulated **forked twin-tail data scarf** (`2` tapered beveled `ExtrudeGeometry` ribbons notched with subtle violet hex-code edge stripes, pivoted behind high collar) | `matte`, `accent` | `92` | `44` |
| `head` (`headG`) | Deep sculpted 12-seg `LatheGeometry` cyber-hood shell + beveled half-face respirator mask (`ExtrudeGeometry` intake vents) + recessed narrow glowing violet ocular visor slit | `matte`, `metal`, `accent` | `156` | `84` |
| `armL` + `armR` (`forearmL`/`R`) | Lean tapered 8-seg `CylinderGeometry` compression sleeves + dark anodized forearm bracer plates + tactical fingerless grip gloves | `matte`, `metal` | `110` | `64` |
| `legL` + `legR` (Articulated Knee) | Slim tapered stealth joggers + articulated ankle wraps + low-profile beveled parkour infiltrator boots (`ExtrudeGeometry`) | `matte`, `metal` | `112` | `64` |
| `propMesh` (`hand_r` + `hand_l` Twin Daggers) | Matched pair of beveled `ExtrudeGeometry` dark anodized titanium **Hex-Address Daggers** (`0.58`-unit length each) with hexagonal finger-ring pommels and glowing violet fuller edge channels (`weapon_tip` at right tip) | `matte`, `metal`, `accent` | `156` | `78` |
| **Total per Champion** | **7 articulated rig nodes sharing 3 pooled PBR material roles** | **3 slots (`<= 3` draw calls)** | **`790 tris`** (`<= 900` cap) | **`424 tris`** (`<= 480` cap) |

- **Draw Call Budget:** `<= 3` draw calls on `high`/`med` (`bs-champ-rim-v1`); `1` draw call on `low` (`lite: true`).
- **Baked Vertex AO Range:** `0.72` inside deep hoodie shadow, respirator underside, and inner thighs up to `1.00` on hood crest, collar bevels, and dagger spines.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Strict selective bloom discipline (`UnrealBloomPass` `threshold: 1.06`): idle emissive stays `< 0.90` (zero idle bloom halo), surging `> 1.15` strictly during shadow swaps, keygen cyclones, and Zero-Day executions.

| Material Slot | Role & Surface Coverage | Base Hex | `roughness` | `metalness` | `envMapIntensity` | Emissive / HDR Rule |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Pitch-charcoal stealth cyber-hoodie, mask shell, joggers & forked data-scarf fabric (`#1A1A2E`), deep obsidian grip wraps & boot soles (`#11111E`) | `#1A1A2E`, `#11111E` (vertex colors) | `0.86` | `0.00` | `0.35` | `0x000000` idle; vertical vertex-AO (`0.72 - 1.00`) carves deep stealth hood folds |
| **Mat 1 (`metal`)** | Dark anodized titanium twin hex-address dagger blades, respirator vent grilles, forearm bracer edges, chest buckle | `#586274` | `0.28` | `0.88` | `0.85` | `0x000000` idle; razor-sharp dark-metallic specular edge highlights under 55-deg key light |
| **Mat 2 (`accent`)** | Recessed ocular visor slit, twin dagger violet edge channels, forked data-scarf hex embroidery ticks | `#B084FF` (primary), `#FF3E5A` (`R` execute climax) | `0.10` | `0.14` | `1.00` | **Idle:** `0.75` linear (`< 0.90`, zero idle bloom). **Active Cast:** `1.80` on `Q`/`W`/`E`, `2.50` crimson-violet flare on `R` Zero-Day execute (`> 1.15`) |

### Reactive Fresnel Rim Contract (`patchChampRim`, Cache Key `bs-champ-rim-v1`)
- **Idle State:** `uRimIntensity = 0.0`, Fresnel exponent `2.6`.
- **Stealth State (`W` Context Switch `invisMs: 900 ms`, `c.stealthed`):** Allies see translucent `#140F2E` cloak outline with subtle `#8A6CFF` rim (`uRimIntensity = 0.55`, material opacity `0.38`); enemies render completely invisible.
- **Hit Flinch Flash:** `flashT = 0.14 s` additive violet-white flash, restoring cleanly afterward.
- **Skill Cast Pulses (Synced to VFX Brief):**
  - `AA`: `pulseRim(0xb084ff, 0.90, 0.16)`
  - `Q` (`Fork Process`): `pulseRim(0xb084ff, 1.50, 0.34)`
  - `W` (`Context Switch`): `pulseRim(0x8a6cff, 1.40, 0.32)`
  - `E` (`Brute Force`): `pulseRim(0xd0a2ff, 1.60, 0.38)`
  - `R` (`Zero-Day`): `pulseRim(0xff3e5a, 2.10, 1.00)`

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary & Off-Hand Weapons (`hand_r` + `hand_l` — Twin Reverse-Grip Hex-Address Daggers):**
   - Identical pair of `0.58`-unit dark anodized titanium blades (`#586274`) modeled as sleek beveled security-key/hex-blade daggers with hexagonal pommel finger-rings and narrow `#B084FF` luminescent fuller strips. Held in an agile reverse-grip close to the torso; `sockets.weapon_tip` sits at `(0.00, +0.58, 0.00)` on the right blade while `hand_l` mirrors the left blade for dual X-slashes and `E` 360 cyclones.
2. **Dorsal / Overhead Silhouette Anchor (Cyber-Hoodie + Respirator Mask + Forked Data Scarf):**
   - **Stealth Hood & Half-Mask:** Deep sculpted pointed-bevel hoodie cowl framing a beveled half-face respirator mask with a single thin glowing violet visor line — instantly distinct from `recruiter` (high-collar crimson blazer + earpiece), `cabler` (amber hardhat + cable reel), and `indie` (gaming headphones).
   - **Forked Data Scarf (`coatTail`):** Twin split ribbon tails trailing backward from the high tech-collar with crisp terminal-hex trim, creating an unmistakable dart-and-tail top-down silhouette.
3. **Live Kit / Buff Visual Indicators:**
   - **`W` Context Switch Stealth (`900 ms`):** Applies translucent dark cloak shader override (`#140F2E`, opacity `0.38` for allies) with trailing `#8A6CFF` speed wisps for the `1500 ms` `+25%` MS window.
   - **`Q` Fork Process Shadow Clone (`6000 ms`):** `objects.js` reuses Zero's exact `A3_PHANTOM` geometry shell in a crisp wireframe-hollow `#0E0A1F` + `#B084FF` Fresnel variant so the shadow mirrors Zero's `E` 360 spin unmistakably while remaining distinguishable from the real body.
   - **`R` Kill Reset Cue:** On lethal `Zero-Day` kill reset, both dagger edge channels pulse a crisp `#FF3E5A` (`1.65` linear for `0.6 s`) reset-ready glint.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Driven by deterministic pure-evaluation `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/idle recovery).

### 5.1 Ground-Pinned `IDLE` & Signature Office-Prop Fidget
- **Idle Posture (`A3_PHANTOM`):** Period `2.4 s`, squash `sy: +/- 0.016`, `phase0 = (hash('zero') % 628) * 0.01`. Feet strictly pinned at `y = 0.00` in a narrow coiled predator crouch (`hipsY -0.06`, torso `+0.15 rad`), twin hex daggers tucked tight to the ribs. `coatTail` forked scarf sways in a slow ambient figure-8 breeze (`0.7 Hz`).
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.4 s` duration, cancels in `0.08 s`):** Zero executes a razor-fast reverse-grip dagger finger-ring twirl (`360 deg` on `hand_r`, counter-`360 deg` on `hand_l`, `t = 0.25 -> 0.85 s`), snapping both blades back to guard with a subtle `#B084FF` fuller glint (`0.75 -> 0.88`).

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- Driven by smoothed horizontal speed (`TELEPORT_PX = 500` filter prevents phantom run bursts after `W` Context Switch or `R` behind-target blink; hysteresis `start > 70 px/s`, `stop < 25 px/s`):
  - **Walk (`70 - 259 px/s`):** Stalking crouched prowl (`6.5 + speed * 0.015 rad/s`), torso lean `+0.11 rad`, arm/leg swing `0.42 / 0.50 rad`, CoM bob `0.04 m`.
  - **Run (`260 - 419 px/s`):** Low agile sprint (`8.5 + speed * 0.016 rad/s`), torso lean `+0.22 rad`, articulated knee lift (`max(0, -cos(ph)) * 0.72`), CoM bob `0.085 m`, daggers swept diagonally behind hips.
  - **Haste Sprint (`>= 420 px/s`, e.g., `W` `+25%` MS):** Full aerodynamic stealth dash (`12.5 + min(speed, 700) * 0.012 rad/s`), torso lean `+0.34 rad`, both arms swept sharply back (`+0.95 rad`) in classic infiltrator sprint posture, `0.04` forward Z-stretch, subtle dust puffs at `feet` (`high`/`med` only).
- **Secondary Spring Physics:** `coatTail` forked data scarf integrates a 2nd-order damped spring (`omega = 14 rad/s`, `zeta = 0.72`, clamped `+/- 0.65 rad`) streaming dynamically behind turns and dashes.

### 5.3 `BASIC_ATTACK` (`MELEE_JAB` 3-Beat Curve)
Duration `0.28 s` (scaled inversely with Attack Speed), alternating right-hand and left-hand cross-slashes (`atkFlip = 1 - atkFlip`):
1. **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`, `0 - 35 ms` wrist flick):** Active shoulder coils tight inward (`yaw +/- 0.35 rad`), dagger draws across ribs aligning `weapon_tip`/`hand_l` for dark-violet blade trail.
2. **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`, damage at `p = 0.36`):** Razor-fast forward lunge thrust (`armR` or `armL` extends `+0.28 m` along `+Z`, `atkRecoil = +0.22`), cutting a `+38 deg` / `-38 deg` hex-address cross-slash.
3. **Beat C — Follow-Through Settle (`p: 0.52 -> 1.00`, `easeInOutSine`):** Minimal-recovery wrist snap pulling blade instantly back into coiled guard.

### 5.4 Per-Slot `Q / W / E / R` Cast Archetypes & 5-Beat VFX Sync

| Slot | Skill Name | Cast Archetype | Beat 1-2 Windup & Telegraph Pose | Beat 3 `holdDip` & Climax Sync ([`../../prompts/zero.md`](../../prompts/zero.md)) | Beat 4-5 Recovery + Rim & Recoil Hook |
| :---: | --- | --- | --- | --- | --- |
| `Q` | **Fork Process** (`shadow`, place) | `cast_thrust` | Low plant (`0 - 40 ms`), `hand_l` slashes downward across `feet` while torso coils `-0.42 rad` yaw as ink-black spline tendrils race to `(x, y)` (`40 - 95 ms`). | `55 ms` thread-split snap (`holdDip`): crisp `+Z` blade-point thrust (`armR -1.65 rad`, `1.80x` visor/blade HDR) crystallizing the wireframe shadow clone. | Fast `0.14 s` draw-back into stalking posture. `pulseRim(0xb084ff, 1.5, 0.34)`, `triggerCastRecoil('q', 0.45)`. |
| `W` | **Context Switch** (`shadow`, swap) | `cast_dash` | Synchronized register-dump crouch (`hipsY -0.12`, `0 - 35 ms`) mirrored by active shadow as memory-address fault line cracks between `(x0, y0)` and `(x1, y1)` (`35 - 50 ms`). | `50 ms` register-dump glitch (`holdDip`): spring release into aerodynamic tuck (`torso pitch +0.52 rad`, `arms +0.95 rad`, `1.80x` violet HDR) snapping into shadow's spot with `900 ms` stealth veil. | Low stealth skid brake (`torso pitch -0.10 rad`) into `+25%` MS sprint. `pulseRim(0x8a6cff, 1.4, 0.32)`, `triggerCastRecoil('w', 0.38)`. |
| `E` | **Brute Force** (`circle`, `alsoAtShadow`) | `cast_sweep` | Compressed `45 ms` blade-fan draw (`0 - 45 ms`), torso coils `-1.25 rad` yaw with twin daggers tucked tightly across chest (mirrored simultaneously on shadow). | `45 ms` torsion lock (`holdDip`), then high-speed `360 deg` torso whip (`tw = p * 2*PI`, arms flung wide, `1.80x` dagger HDR) shredding `48` orbiting keygen shards across `240 px`. | Stabilizing counter-twist foot plant (`0.16 s`). `pulseRim(0xd0a2ff, 1.6, 0.38)`, `triggerCastRecoil('e', 0.60)`. |
| `R` | **Zero-Day** (`target`, `1000 ms` suppress -> execute) | `cast_thrust` | Blinks behind target (`0 - 60 ms`) driving right dagger forward into pinned suppress stance (`60 - 890 ms`) while crouched low behind victim's back as accretion ring tightens. | `110 ms` total implosion (`890 - 1000 ms`): dual daggers cross tight in dead-still compression, then explode at exact `t = 1000 ms` (`why === 'done'`) into a violent twin X-slash lunge (`armR/armL` cross-thrust, `2.50x` crimson-violet HDR). On `why === 'cancel'`, snaps cleanly back into stagger recovery. | Extended low assassin follow-through (`1000 - 1180 ms`), `0.14 s` coiled recover (+ `#FF3E5A` reset glint on kill). `pulseRim(0xff3e5a, 2.1, 1.00)`, `triggerCastRecoil('r', 0.85)`. |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `DEATH`)
- **`HIT_FLINCH` (`0.10 s` Additive):** Crisp `torso.rotation.x -0.14 rad`, `torso.rotation.z +/- 0.10 rad`, `headG.rotation.x +0.12 rad`, with forked scarf twitching reactively; never stalls movement stride.
- **`CC_OVERRIDE` (`0.10 s` cross-fade):**
  - `cc:stun` / `cc:suppress`: Hunched `+0.28 rad`, twin daggers drooping `+0.35 rad`, dizzy hooded head wobble (`sin(t * 20) * 0.22`), knees buckled `hipsY -0.07` (cancels `R` channel immediately on `why === 'cancel'`).
  - `cc:airborne`: Tracks knockup parabola, tucked limbs (`legs -0.75 rad`, `arms -1.35 rad`), nimble `2.4 rad/s` tumble, `0.12 s` landing squash (`sy: 0.84, sx/sz: 1.12`).
  - `cc:root`: Feet locked strictly at `y = 0.00`, crouched torso straining `+0.26 rad` forward with `4.5 Hz` shoulder tug.
  - `cc:charm`: Upright drift (`hipsY +0.06`), blades lowered (`-0.85 rad`), dreamy head tilt `+0.20 rad`.
  - `cc:fear`: Frantic arms-up flail (`-2.4 +/- sin(t * 28) * 0.35 rad`), backward glance, rapid scramble legs.
- **`RECALL` (`RECALL_MS`):** `0.00 -> 0.25 s` drops cleanly into a low grounded shinobi-hacker squat; middle loop projects a tiny translucent violet terminal holo-pad between both palms and types stealthily with brisk wrist motions while the forked scarf settles; final `0.60 s` rises `+0.18 m` with `uRimIntensity` `0.0 -> 1.85` and `0.08 s` vertical vanish.
- **`DEATH` (`0.65 s`):** `0.00 -> 0.18 s` knees buckle (`hipsY -0.18`), chest snaps backward `-0.25 rad`; `0.18 -> 0.50 s` collapses flat to floor (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`); `0.50 -> 0.65 s` twin hex daggers splay loosely from hands, visor slit and dagger channels flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0` terminal kill `-9` power-off) and extinguish; `uRimIntensity = 0.0`.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 3D Champion Select Showcase Hooks (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`SWAP_ANIM_S = 0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`heroScale = 1.25`, `scale 0.72` `easeOutBack`), lands silently into a deep crouched assassin landing on the hexagonal plinth at `t = 0.18 s` (`sy: 0.88 -> 1.0`), plinth ring pulse, and `pulseRim(0xb084ff, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval when `!dragging && lockT <= 0`):** Calls `champView.triggerFidget()` for the synchronized twin reverse-grip hex-dagger finger-ring twirl.
- **Q / W / E / R Skill Preview (`triggerPose(slotName)`):** Plays `cast_thrust` (`Q`/`R`), `cast_dash` (`W`), or `cast_sweep` (`E` full 360 blade spin) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0xb084ff, 1.65, 0.48)`.
- **Lock-In Signature Salute (`LOCK_ANIM_S = 0.80 s`):** `0.75 s` razor-fast twin-dagger X-cross snap in front of the respirator mask while the forked data scarf whips upward, synced to `pulseRim(0xf0d58a, 2.35, 0.85)` and golden outer calibration ring surge.

### 6.2 Quality Tier LOD & Reduced Motion Contract
| Quality Tier | Geometry & Tris | Materials & Rim | Secondary Motion | Shadows |
| --- | --- | --- | --- | --- |
| **`high`** | Sculpted LOD0 (`790 tris`) | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full 2nd-order spring (`coatTail` forked scarf) + fidgets + sprint dust | `castShadow = true` (`2048`) |
| **`med`** | Sculpted LOD0 (`790 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | Simplified 1st-order damp + fidgets | `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`424 tris`, mask vents & dagger finger-rings simplified) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Disabled (`coatTail` rigid) | `castShadow = false` |

- **Reduced Motion (`setReducedMotion(true)`):** Clamps idle crouch breathing and dagger-twirl fidget amplitude to `0.35x`, disables scarf spring overshoot, hit-flinch head kick, and sprint dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
1. **Unlit Black-Fill Silhouette Test (18-Unit Zoom, 55-deg Pitch):** Pure black override confirms Zero reads immediately via narrow crouched cyber-hoodie + sculpted respirator silhouette + forked twin-tail data scarf + twin reverse-grip hex daggers, zero `Skeleton_Rogue` bone silhouette and clearly distinct from `recruiter`, `cabler`, and `indie`.
2. **6-Socket Alignment Verification:** Trigger `AA`, `Q`, `W`, `E`, `R` in VFX Practice Ground and verify `weapon_tip` (`+0.58`) and `hand_l` anchor dual X-slashes and `E` keygen cyclones, `chest` anchors `Q` shadow thread & `W` husk, and `feet` pins cleanly at `y = 0.00`.
3. **Zero Idle Bloom Gate:** Confirm violet visor slit and dagger edge channels stay at `0.75` linear (`< 0.90`, zero idle bloom halo under `threshold: 1.06`), blooming strictly on `Q`/`W`/`E`/`R` HDR pulses (`1.80 - 2.50`).
4. **Zero-Allocation & Smooth Blend Check:** `evaluatePose(state, dt, t)` executes `0` heap allocations per frame, supports deterministic `evaluatePose(state, 0, fixedT)` scrubbing, and keeps transitions `<= 0.45 rad/frame` at `60 FPS`.
5. **Programmer-Office Theme Lock:** Confirm zero undead skulls, fantasy ninja cloaks, or medieval kunai remain; every shape reads as a sleek cybersecurity penetration tester / stealth process assassin.
