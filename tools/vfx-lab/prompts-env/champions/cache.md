# Three.js AAA Character Model, PBR & Animation Brief — Cache (`cache`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Silhouette Contract:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Directory Index:** [`README.md`](../README.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/cache.md`](../../prompts/cache.md)  
**Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| **Champion ID / Name** | `cache` / **Cache** — *the Data Engineer* |
| **Role / Lane** | Marksman / `bot` |
| **Attack Type / Range** | Ranged / `520 px` (`5.20` scene units at `S = 0.01`) |
| **Primary Color Hex** | `#5c7cfa` |
| **Office Look (`look`)** | `outfit: 'flannel'`, `hat: 'snapback'`, `prop: 'usb'`, `palette: [0x5c7cfa, 0xd64545]` |
| **Legacy Rig Replaced** | Generic `ProcRig P:block` cube clone -> Authored Procedural `A5_MARKSMAN` Rig |
| **Locked Archetype** | **`A5_MARKSMAN`** (Precision Ranged / Tech-Gadgeteer) |
| **Base Archetype Proportions** | `H: 1.98` / `ShW: 0.92` / `WaistW: 0.58` / `HipY: 0.86` / `ShY: 1.56` / `NeckY: 1.74` |
| **Final `[H, W]` Scale Multiplier** | **`[0.96, 1.04]`** (applied on top of `CHAMP_SCALE = 0.72`, feet pinned at `y = 0.00`, facing `+Z`) |
| **Isometric Silhouette Read (18u Zoom)** | Backward-worn snapback cap with protruding rear brim, open unbuttoned plaid flannel over dark tee, compact dorsal **Dual RAM-Bus & NVMe Heatsink Sling Pack** with parallel aluminum cooling fins, hip-slung drive belt, and long forward-projecting twin-barrel **USB-C SSD Rail Carbine** braced with a thumb-drive off-hand magazine. |

### Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)

All sockets expose deterministic `getSocketWorldPos(name, outVec3)` and `getSocketBasis(name, outPos, outDir)` transforms aligned with [`../../prompts/cache.md`](../../prompts/cache.md):

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` | Primary Shipped VFX Consumers (`src/three/fx/skills/cache.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `handslot.r -> usbCarbine -> muzzle` | `(0.00, 0.74, 0.02)` | `AA` L1 memory-block slug muzzle, `Q` Batch Job 3-cartridge rail launch, `R` Full Table Scan laser emitter |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.52, 0.05)` | USB-C SSD carbine pistol grip (`+PI/2` X-rotation projects barrel `+0.74` along `+Z`), Beat 1 bus-latch recoil |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.52, 0.05)` | Secondary thumb-drive magazine & foregrip brace for `W` mirror arming and `R` beam recoil stabilization |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.38, 0.09)` | `W` twin offset mirror-buffer panel anchor (`+/- 0.72 u`), `E` Failover server-rack cube center, Fresnel rim focus |
| `head` | `torso -> headG -> head` | `(0.00, 1.92, 0.00)` | Backward snapback cap mount, `Stale` read-out reticle alignment, CC icon anchor |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | `E` active/standby failover rack footprint, `R` floor-level sequential scan comb contact |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly with plain-JS Three.js r160 procedural geometries (`LatheGeometry`, beveled `ExtrudeGeometry`, tapered `CylinderGeometry`, capsule limbs — zero un-beveled box clones). Each articulated node merges its `matte`, `metal`, and `accent` sub-parts into one multi-group `BufferGeometry` cached once per `champId`.

| Rig Node / Limb | Three.js r160 Procedural Primitives (Zero Raw Boxes) | Baked Vertical Vertex-AO | Target Tris (`high`/`med`) |
| --- | --- | :---: | :---: |
| `torso` | Streamlined `LatheGeometry` inner dark-tee chest with layered beveled `ExtrudeGeometry` open plaid flannel front panels, folded collar lapels, rolled shoulder yoke, and hip-slung thumb-drive utility belt with 3 beveled NVMe clip pouches. | `0.72` hem -> `1.00` collar | `195` |
| `head` | Sculpted head (`LatheGeometry`, 12 segs) crowned by a backward-worn snapback cap (hemispheric crown dome + prominent beveled flat visor protruding backward along `-Z` + adjustable rear strap notch) and angular fringe hair tuft. | `0.78` chin -> `1.00` crown | `140` |
| `armL` + `armR` | Tapered flannel-sleeve biceps with rolled-cuff bevel rings + slim forearm capsules (`CylinderGeometry` 8 segs) angled in a disciplined three-quarter carbine stance. | `0.75` underarm -> `0.98` shoulder | `125` |
| `legL` + `legR` | Tapered dark-slate tech-cargo trousers (`CylinderGeometry` 8 segs) with knee pivots and chunky low-top streetwear sneakers (`ExtrudeGeometry` beveled midsoles). | `0.72` ankle -> `0.95` hip | `135` |
| `packRig` (Secondary) | Dorsal **Dual RAM-Bus & NVMe Heatsink Sling Pack** (`z = -0.32`, angled diagonally across upper back): two parallel beveled aluminum cold-storage RAM/NVMe module rails with 6 finned heatsink ridges (`ExtrudeGeometry`), cross-linked by dual illuminated data-bus bridges and a diagonal shoulder sling strap. | `0.74` bottom rail -> `1.00` top fins | `140` |
| `hand_r` / `hand_l` Props | Twin-barrel **USB-C SSD Rail Carbine** (`ExtrudeGeometry` chamfered receiver, dual stacked brushed-aluminum USB-C prong shrouds projecting `+0.74`, glowing top bus strip) + `hand_l` thumb-drive quick-reload magazine block. | `0.76` under-barrel -> `1.00` top rail | `145` |
| **Total Budget** | **Merged per-limb multi-group buffers, 1 shared shader program (`bs-champ-rim-v1`)** | **Continuous `0.72 - 1.00` AO** | **`880 tris` (`<= 900` cap)** |

- **Draw Calls:** `<= 2-3` draw calls total per champion (merged multi-group limb buffers sharing 3 pooled PBR materials).
- **Per-Frame Allocations:** Strictly `0` (`new Vector3/Matrix4/Euler/Color` forbidden in `update()`).

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Every material instance in `ChampView.mats` is patched via `patchChampRim(mat, this._rimUniforms)` (`customProgramCacheKey = () => 'bs-champ-rim-v1'`, Fresnel exponent `2.6`).

| Material Slot | Role & Assigned Parts | Hex Colors | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective HDR Gate (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Cobalt-and-crimson plaid flannel (`#5c7cfa`, `#d64545`), backward snapback crown with rose-lavender trim (`#d64585`), obsidian inner tee & cargo joggers (`#1b2130`), rubber sneaker grips | `#5c7cfa`, `#d64545`, `#d64585`, `#1b2130` | `0.84` | `0.00` | `0.35` | `0x000000` idle; vertex-color vertical AO (`0.72 -> 1.00`) carves flannel fold depth and backward brim shadow cleanly. |
| **Mat 1 (`metal`)** | Brushed aluminum USB-C connector shrouds, dual RAM-bus pack heatsink fins, NVMe drive casings & hip latches (`#c0cbd6`), satin gunmetal carbine receiver (`#4e5968`) | `#c0cbd6`, `#4e5968` | `0.30` | `0.85` | `0.85` | `0x000000` idle; bright metallic ridges along the twin USB-C barrel and dorsal heatsink fins read crisply at 18u zoom. |
| **Mat 2 (`accent`)** | Electric cobalt data-transfer bus LED strip on carbine & dual RAM-bus pack (`#5c7cfa`), periwinkle mirror-buffer status bar (`#91a7ff`), crimson R scan-emitter diode (`#d64545`) | `#5c7cfa`, `#91a7ff`, `#d64545` | `0.12` | `0.12` | `1.00` | **Idle:** Linear emissive `0.75` (`< 0.90`, zero idle bloom halo). **Active Cast / Echo:** Peaks to `1.50 - 2.30` (`> 1.15`) on `Q`/`W`/`E` and crimson `2.30` on `R` Full Table Scan. |

### Reactive Fresnel Rim Tint Table (`bs-champ-rim-v1`)

| State / Event | `uRimColor` Hex | Peak `uRimIntensity` | Duration / Behavior |
| --- | :---: | :---: | --- |
| Idle | `0x000000` | `0.00` | Clean non-bloom matte/metal silhouette |
| Hover / Target Select | `0x5c7cfa` | `0.55` | Cool cobalt highlight while hovered |
| `Q` Batch Job | `0x5c7cfa` | `1.50` | `0.34 s` quadratic decay on cartridge launch + brief blue-white tick on CD refund |
| `W` Cache Line (`kit:echo:1`) | `0x91a7ff` | `1.30` (arm) / `1.85` (`echoFire`) | `0.30 s` arm pulse + subtle `0.32` periwinkle steady rim while echo armed |
| `E` Failover (Untargetable) | `0x748ffc` | `1.50` | `0.60 s` crisp untargetable cyan-indigo rack edge glow |
| `R` Full Table Scan | `0xd64545` | `2.10` | `0.55 s` crimson-indigo scan peak + `GOLD_HEX` (`0xf0d58a`, `2.35`, `0.85 s`) on Lock-In |

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r`) — Twin-Barrel USB-C SSD Rail Carbine:**
   - Streamlined compact marksman carbine with twin stacked beveled aluminum USB-C prong barrels (`weapon_tip` at distal `(0, 0.74, 0.02)`), matte charcoal ergonomic chassis, side-mounted SSD heatsink plates, and a central recessed cobalt LED data-bus channel that shifts crimson when priming `R` Full Table Scan.
2. **Off-Hand Tool (`hand_l`) — Hot-Swap Thumb-Drive Magazine:**
   - Sculpted brushed-aluminum NVMe/USB thumb-drive clip gripped in `hand_l` (`(0, -0.52, 0.05)`) to brace the carbine fore-end during `AA`/`Q`/`R` and perform rapid reload/mirror gestures on `W` and idle fidgets.
3. **Dorsal Rig (`packRig`) — Dual RAM-Bus & NVMe Heatsink Sling Pack:**
   - Two parallel finned cold-storage RAM-bus modules linked by glowing blue-indigo transfer rails mounted across the upper back (`z = -0.32`). Provides unmistakable horizontal-ribbed tech hardware contrast from the 55-deg top-down camera, differentiating Cache immediately from `tester` (drone pod), `appdev` (icon carousel), `clip` (cinema camera), and `viral` (selfie gimbal).
4. **Live Kit State Visual Indicators (`TeamChamp.buffs`):**
   - **`kit:echo:1` (`W` Cache Line armed):** The twin parallel dorsal RAM-bus strips switch from steady cobalt (`0.75`) to dual-phase shimmering periwinkle (`#91a7ff`, `1.25` HDR) while a miniature holographic mirror indicator pulses on the carbine rail; once `Q` or `E` is queued, the bus strip counts down the `1200 ms` replay window and flashes white-indigo on `echoFire`.
   - **`E` Failover (`untarget: 600 ms`):** Carbine and dorsal RAM-bus modules shift to translucent failover-standby rim (`0x748ffc`) for the exact `600 ms` invulnerability window.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated via deterministic zero-allocation `evaluatePose(state, dt, t)` with critically damped cross-fade blending (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/recovery).

### 5.1 Idle & Office-Prop Fidget (`IDLE`)
- **Base Posture (`A5_MARKSMAN`):** Ground-pinned feet (`y = 0.00`), crisp three-quarter sideways marksman stance (`2.3 s` period, `sy: +/- 0.016`, `torso yaw -0.22 rad`), USB-C carbine resting along chest-shoulder line angled slightly forward, seeded champion phase `phase0`.
- **Secondary Micro-Motion:** Two subtle cobalt read/write LED ticks alternate along the carbine barrel and dorsal RAM-bus pack (`0.75` sub-bloom luminance); flannel lapels settle subtly with chest breathing.
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.6 s` duration, `0.08 s` cancel):** Tilts carbine sideways, ejects and snaps the `hand_l` thumb-drive magazine into the side slot with a crisp wrist flick, checks the USB-C rail alignment downrange, and lets the dorsal RAM-bus LEDs run one sequential read sweep.

### 5.2 Locomotion (`LOCOMOTION`)
- **Walk (`70 - 259 px/s`):** Stride `6.5 + speed * 0.015 rad/s`, torso lean `0.09 rad`, carbine held steady across torso (`arm swing 0.35 rad`, `leg swing 0.50 rad`), CoM bob `0.04 m`.
- **Run (`260 - 419 px/s`):** Stride `8.5 + speed * 0.016 rad/s`, lean `0.18 rad`, athletic knee-lift (`kneePitch = max(0, -cos(ph)) * 0.72`), carbine tucked low-ready on right side while `hand_l` pumps counter-phase (`leg swing 0.90 rad`), CoM bob `0.085 m`.
- **Haste Sprint (`>= 420 px/s`):** Stride `12.5 + min(speed, 700) * 0.012 rad/s`, aerodynamic lean `0.28 rad`, `0.04` Z-stretch, carbine angled cleanly forward-right, subtle cobalt-dusted boot puffs at `feet` (`high`/`med`).
- **Secondary Spring (`omega = 14 rad/s`, `zeta = 0.72`, capped `+/- 0.65 rad`):** Open flannel hem tails, hip drive pouches, and dorsal RAM-bus sling pack lag smoothly behind turn rate `yawVel` and sprint stops.

### 5.3 Basic Attack (`BASIC_ATTACK` — `RANGED_RIFLE_SNAP`)
- **Timing Curve (`0.28 - 0.36 s` scaled inversely by Attack Speed, synced to `cache.md` `AA`):**
  - **Beat A Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`):** Two-hand braced aim snaps along `faceYaw` (`30 ms` bus-latch click at `weapon_tip`), upper body twists smoothly onto target while lower body continues walking/running uninterrupted.
  - **Beat B Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Sharp axial kickback (`-0.14 m` barrel recoil + `0.18 rad` muzzle climb) as the L1 memory-block slug launches from `weapon_tip` at `p = 0.36`.
  - **Beat C Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Rapid crisp re-sight drop back onto target line.

### 5.4 Q / W / E / R Cast Archetypes Synced to 5-Beat VFX (`../../prompts/cache.md`)

| Slot & Skill | Cast Archetype | Beat 1-2 Wind-Up & Telegraph | Beat 3 Hold (`holdDip`) + Climax Pose | Beat 4-5 Payload & Recovery | Rim & Recoil Hooks |
| --- | :---: | --- | --- | --- | --- |
| **Q — Batch Job** (`projectile`, pierce) | `cast_thrust` | `0-50 ms` back-foot plant, shoulder coil `-0.42 rad`, `hand_l` racks thumb-drive cartridge into carbine breech. | `50 ms` queue-lock stillness dip, then razor-fast `+Z` braced thrust (`armR -1.65 rad`, `prop pz +0.26`) launching 3-cartridge train (`960 px`). | Firm recoil absorption brace (`0.14 s` draw-back settle); brief chest shimmer on `-1 s` CD refund hit. | `pulseRim(0x5C7CFA, 1.5, 0.34)`, `triggerCastRecoil('q', 0.65)` |
| **W — Cache Line** (`echo`, `5000 ms` arm) | `cast_channel` | `0-55 ms` snaps `hand_l` and `hand_r` apart at chest height (`armL/R -1.4 rad`) flanking `chest` mirror planes. | `55 ms` mirror-latch stillness (`scale 0.94`), then crisp outward palm-flick locking twin curved mirror-buffer panels beside `chest`. | Instant return to mobile firing posture (`0.14 s`); brief shoulder echo-shudder when `echoFire` replays `1200 ms` later. | `pulseRim(0x91A7FF, 1.3, 0.30)`, `triggerCastRecoil('w', 0.42)` |
| **E — Failover** (`blink`, `untarget: 600 ms`) | `cast_dash` | `0-50 ms` compressed crouch tuck (`hipsY -0.10`, `torso +0.30 rad`) inside active-node wireframe glitch. | `50 ms` active-passive switch hold -> instant single-frame blink (`400 px`, zero interpolated slide) emerging in braced landing crouch inside standby rack cage. | `0.14 s` heel-plant stabilize while `600 ms` untargetable cyan-indigo Fresnel rim holds cleanly. | `pulseRim(0x748FFC, 1.5, 0.32)`, `triggerCastRecoil('e', 0.38)` |
| **R — Full Table Scan** (`projectile`, `2100 px`) | `cast_channel` | `0-95 ms` wide marksman anchor stance (`hipsY -0.06`), both hands lock USB-C carbine rigidly horizontal along `faceYaw` as crimson bus diode charges. | `95 ms` high-tension index-lock whine dip (`scale 0.94`, `18 Hz` barrel charge vibration), then violent kickback recoil (`-0.22 m` slide) unleashing the `115 px` scanning comb. | Sustained braced follow-through (`0.22 s`) cooling the crimson barrel back to cobalt idle (`0.18 s` cross-fade). | `pulseRim(0xD64545, 2.1, 0.55)`, `triggerCastRecoil('r', 0.95)` |

### 5.5 Reactive States (`HIT_FLINCH`, `CC`, `RECALL`, `DEATH`)
- **Additive `HIT_FLINCH` (`0.10 s`):** Upper-torso kickback (`torso.rotation.x -0.14 rad`, `z +/- 0.10 rad`, `headG.rotation.x +0.12 rad`) via `sin(p * PI) * (1 - p)` preserving kite locomotion and attack timing.
- **CC Overrides (`cc:*`):** Standard priority stack (`airborne` > `stun`/`suppress` > `fear` > `charm` > `root` with feet strictly locked at `y = 0.00`).
- **Recall (`RECALL_MS`):** `0.00-0.25 s` drops cleanly into a grounded tech kneel (`A5` crouch); loops plugging the carbine USB-C tether into the dorsal RAM-bus pack to flush stale buffers while tapping the hip drive belt; final `0.60 s` rises `+0.18 m` with quadratic team-color `uRimIntensity 0 -> 1.85` and `0.08 s` vertical scale-compress vanish.
- **Death Collapse (`0.65 s`):** `0.00-0.18 s` knees buckle and carbine slips loose; `0.18-0.50 s` slumps to floor (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`); `0.50-0.65 s` dorsal RAM-bus and USB-C barrel LEDs flash crimson error code twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) and power down dark.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select Showcase Hooks (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`scale 0.72` `easeOutBack`), lands on plinth at `t = 0.18 s` with `0.14 s` knee-bend settle (`sy: 0.88 -> 1.0`), cobalt plinth ring pulse, and `pulseRim(0x5c7cfa, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Triggers the thumb-drive magazine swap and dorsal RAM-bus LED sweep automatically.
- **Q / W / E / R Preview Poses (`triggerPose(slotName)`):** Plays `cast_thrust` (`Q`), `cast_channel` (`W`/`R`), or `cast_dash` (`E`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0x5c7cfa, 1.65, 0.48)`.
- **Lock-In Signature Salute (`triggerLock()`, `0.75 s`):** Slaps thumb-drive magazine home with `hand_l`, levels twin-barrel USB-C carbine toward camera with a confident backward-cap nod, and pulses `GOLD_HEX` `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier Degradation & Reduced Motion (`src/three/core/Quality.js`)

| Tier | Geometry & Tris | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full sculpted LOD0 (`880 tris`, 6 dorsal heatsink fins, 3 hip NVMe pouches, twin USB-C prongs) | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full 2nd-order spring + idle fidgets + sprint dust; `castShadow = true` (`2048`) |
| **`med`** | Full sculpted LOD0 (`880 tris`) | 3-role PBR + IBL + Fresnel rim | Simplified 1st-order damp + fidgets; `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`<= 465 tris`: heatsink fins merged to 2 solid bars, hip pouches removed, snapback strap simplified) | Single merged vertex-color `MeshStandardMaterial` (1 draw call), rim disabled | Secondary springs disabled (rigidly parented); `castShadow = false` |
| **`setReducedMotion(true)`** | Unchanged LOD | Unchanged PBR; rim intact | Idle breathing & fidget amplitude clamped to `0.35x`, spring overshoot off, hit-flinch head kick off, sprint dust off |

### 6.3 5-Point Visual & Technical Verification Checklist
1. **Unlit Black-Fill Isometric Silhouette Test (`18 u` zoom, `55 deg` pitch):** Backward snapback brim, twin-barrel USB-C carbine vector, and dorsal finned dual RAM-bus pack read unmistakably as Cache without color and separate cleanly from `tester`, `appdev`, `clip`, and `viral`.
2. **6-Socket & 5-Beat Sync Audit:** Trigger `AA`, `Q`, `W`, `E`, `R` in VFX Practice Ground (`../../prompts/cache.md`) and verify `weapon_tip` aligns to every cartridge/beam launch, `chest` centers `W` mirror panels and `E` rack cube, and `feet` stays pinned `y in [-0.02, 0.03]`.
3. **Zero Idle Bloom Gate:** Under `UnrealBloomPass(threshold: 1.06)`, confirm idle cobalt LEDs (`0.75`) emit zero bloom halo while `Q`/`W`/`R` cast climaxes flare cleanly (`> 1.15`).
4. **Zero Per-Frame Allocations & Smooth Blend Gate:** Confirm `0` allocations in `evaluatePose()` and `maxDeltaAngle <= 0.45 rad/frame` across rapid `RUN -> AA -> W -> Q -> E -> R` kiting transitions (zero phantom run burst on `E` `400 px` blink).
5. **Programmer-Office Theme Lock:** Confirm zero generic cube limbs remain; plaid flannel, backward snapback, dual RAM-bus heatsink pack, and USB-C SSD carbine read purely as Data Engineering hardware.
