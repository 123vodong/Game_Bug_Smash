# Three.js AAA VFX Champion Brief — Arch (`arch`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Skill Module:** [`src/three/fx/skills/arch.js`](../../../src/three/fx/skills/arch.js)

---

## 1. Header & Rig Contract

### 1.1 Champion Metadata & Visual Identity

| Field | Authoritative Value (`shared/moba/champions.js` / `src/three/units/champions.js`) |
| --- | --- |
| **ID / Display Name** | `arch` — **Arch, the Software Architect** |
| **Role / Lane** | Artillery / Mid |
| **Attack Type / Range** | Ranged (`520 px`, `base.as: 0.63`, `base.ms: 330`; `noAttack: true` during `flight`) |
| **3D Rig Type** | `GLB` (`LOOK.arch = ['Mage', '2H_Staff', null]`), `SIZE_K: [1.1, 0.95]`, `WEAPON_STYLE: 'channel'` |
| **Office Gear (`look`)** | `outfit: 'blazer'`, `hat: 'glasses'`, `prop: 'blueprint'` |
| **Authoritative Palette** | Primary `#8A6CFF` (`0x8a6cff`, Architect Violet), Blueprint White `#E8E8FF` (`0xe8e8ff`), Event Bus Lavender `#B7A2FF` (`0xb7a2ff`), Flight Aerial `#C6B3FF` (`0xc6b3ff`), Touchdown Scorch `#FF9E7C` (`0xff9e7c`) |
| **Core Kit Mechanic** | **Cloud Migration Stance (`base` / `flight` via `Flight.js`):** Casting `R` Cloud Migration launches Arch into `flight` for `5000 ms` (`-30% MS`, `noAttack: true`, untargetable by `minion`, `monster`, `tower`, and `melee` champions; hard CC knocks Arch down via `ccBreak`). While airborne, ALL four skills transform into aerial bombardment forms (`Q` Bombard, `W` Carpet Run, `E` Server Crash, `R` free Land slam with `keepCd: true`). |

### 1.2 Unified Bone & Socket Anchor Map

All VFX emitters resolve world coordinates via zero-allocation `k.socketPos(id, socketName, outVec3)` and `k.socketBasis(id, socketName, outPos, outDir)` on the KayKit `Mage` skeleton with `2H_Staff` equipped (with deterministic facing-offset fallback before GLB load):

| Socket Name | Rig Node Binding (`Mage`) | Primary VFX Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at max-Y/Z finial of `2H_Staff` (whiteboard/blueprint staff) | `AA` UML prism release, `Q/W/E` Ground cast cues, `Q/W/E` Flight overhead targeting laser origin |
| `hand_r` | `handslot.r` | Staff grip channeling sparks, `W (Ground)` Event Bus launch cue |
| `hand_l` | `handslot.l` (blueprint drafting hand) | `Q (Ground)` Monolith coordinate drop gesture, `E (Ground)` breaker trip snap |
| `chest` | `chest` torso bone | `E (Ground)` Circuit Breaker magnetic-coil shield hub, `R` Flight cloud-platform anchor (`y + 2.4 m` elevated offset while `flight` is active) |
| `head` | `head` bone (architect glasses) | Reactive Fresnel rim pulse (`k.pulseRim`), `ccBreak` hard-CC takedown shatter cue |
| `feet` | Ground contact root (`y = 0.04`) | `R (Ground)` Cloud Migration updraft rim & ground altitude shadow stencil during flight, `R (Flight)` `300 px` Land tectonic rupture center |

### 1.3 Gameplay & Sim Event Contract (`src/three/fx/skills/arch.js`)

The upgraded `arch.js` module exports `{ atk, q, w, e, r }` with `upgraded: true` on every slot so `router.js` suppresses legacy 2D flipbooks (`sprites.js`) and boxy `signature-layers.js` bursts while keeping `telegraph.js` authoritative for gameplay fairness.

| Wire Event (`m.k`) / Tag | Authoritative Payload Fields | Handler Binding & Parity Notes |
| --- | --- | --- |
| `atk` (`a.f`, `a.t`, `a.r: true`) | Caster/target IDs (disabled while `flight`) | `atk.fire` / `atk.hit`: faceted lavender-white UML class-box prism gliding along a clean architecture connector line from `weapon_tip`. |
| `circle` (`slot: 'q'`, `fx: 'monolith'` / `'bombard'`) | Ground: `r: 170`, `delay: 650`, `color: 0x8a6cff`; Flight: `r: 160`, `delay: 400`, `color: 0xc6b3ff` | `q.cast` + `q.land`: branches on `parseKitTags(caster.buffs).stance === 'flight'` (or `m.delay <= 450` / `m.fx === 'bombard'`) to dispatch brutalist Monolith Drop vs 3-shell microservice Bombard. |
| `proj` (`slot: 'w'`, `fx: 'eventBus'`) | `sid`, `x`, `y`, `dx`, `dy`, `range: 760`, `speed: 1500`, `width: 90`, `pierce: true`, `color: 0xb7a2ff` | `w.cast` (Ground): articulated multi-car lavender message-queue transit pod piercing lane with `140 px` knockback wake. |
| `area` (`slot: 'w'`, `fx: 'carpetRun'`) | `sid`, `x`, `y`, `a`, `len: 700`, `w: 140`, `delay: 350`, `color: 0xc6b3ff` | `w.cast` + `w.land` (Flight): sequential 6-crater aerial microservice carpet-bomb cascade down exact `700 x 140 px` lane. |
| `buff` (`slot: 'e'`, `fx: 'breaker'`) | `sid`, `duration: 1500`, `color: 0xe8e8ff` | `e.cast` (Ground): stepped dielectric arc-breaker snapping into magnetic-coil shield halo + `+30% MS` slipstream. |
| `circle` + `cc` (`slot: 'e'`, `fx: 'serverCrash'`) | `sid`, `x`, `y`, `r: 150`, `delay: 650`, `color: 0xc6b3ff`; `cc.type: 'stun'`, `ms: 700` | `e.cast` + `e.land` (Flight): plummeting 42U cloud-rack cabinet shattering in BSOD violet-rose sparks and `700 ms` stun. |
| `flight` (`Flight.js` / `statusfx.js`, `slot: 'r'`, `fx: 'cloudMigrate'`) | `sid`, `on: 1 | 0`, `ms: 5000`, `why?: 'expire' | 'land' | 'downed' | 'death'` | `r.cast` (Ground `on: 1`): raises iridescent cumulus dome & stratospheric server-cloud platform (`5000 ms`) with ground-projected altitude shadow ring; `on: 0` handles smooth descent (`expire`), hard-CC crash (`downed` paired with `ccBreak`), or slam (`land`). |
| `circle` (`slot: 'r'`, `fx: 'landSlam'`) | `sid`, `x`, `y`, `r: 300`, `delay: 0`, `color: 0xff9e7c` | `r.cast` + `r.land` (Flight): instant `300 px` tectonic touchdown shockwave + `50%` (`1500 ms`) slow crater. |

### 1.4 Architectural Guardrails

- **Selective HDR Bloom:** `UnrealBloomPass` at `threshold: 1.06`, `radius: 0.28`, base `strength: 0.32` (pulsing up to `0.55` on `Monolith Drop`, `Carpet Run`, `Server Crash`, and `Land`). Only Hot Core elements (`> 1.05`) bloom; dark obsidian-violet `#1A1038` monoliths and racks remain razor-sharp with bloom OFF.
- **Depth-Softened Contact Seams:** Cloud dome base, monolith impact craters, BSOD shock skirts, and ground altitude stencil bind `DEPTH_FADE_GLSL` with shared `depthShared` (`uHasDepth = 1.0` desktop, `uHasDepth = 0.0` mobile fallback).
- **Zero-Alloc, NaN-Safe, Deterministic:** Pre-allocated `k.vfxPool` handles and module-level scratch vectors only; guarded `pow(max(0.0001, x), p)` and `normalize(v + vec3(1e-5))`; `k.rng()` exclusively; scrubbable `evaluateAt(t)` timelines.
- **Hard Draw-Call Budget:** Desktop peak delta `<= 45` draw calls (`<= 3` pooled `PointLight`s), Mobile peak delta `<= 20` (`0–1` `PointLight`, `uHasDepth = 0.0`).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact mirror of [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 5, Entry 28 — 9 locked silhouettes covering `AA` plus all Ground and Flight variants of `Q`, `W`, `E`, `R`):

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `arch` AA | Basic Attack (Ranged) | `Linear Rail` | Faceted lavender-white UML class-box prism gliding along a clean architecture-diagram connector line from `RightHand` staff | `#1E143B` / `#8A6CFF` / `#F2F0FF (2.1x)` | Ranged 520 px; socket `RightHand` staff | 35ms staff point; crisp violet UML node pop; fading connector dashes |
| `arch` Q (Ground) | Monolith Drop (`circle`) | `Architectural Drop` | Towering brutalist obsidian-violet legacy-monolith server tower descending vertically for 0.65s to crush the circle in a seismic shockwave | `#1A1038` / `#8A6CFF` / `#FFFFFF (2.9x)` | Range 720 px, radius 170 px, delay 650 ms | 85ms shadow convergence; monolithic slab slam + radial dust ring + floor cracks; crumbling concrete server fins |
| `arch` Q (Flight) | Bombard (`circle`, flight) | `Architectural Drop` | Rapid-fire cluster of 3 streamlined lavender microservice-pod mortar shells whistling straight down from Arch's cloud altitude | `#221847` / `#C6B3FF` / `#FFFFFF (2.7x)` | Range 650 px, radius 160 px, delay 400 ms; 2.2s CD | 55ms whistling descent; crisp tight mortar pop + vertical ionized streak; fading scorch circle |
| `arch` W (Ground) | Event Bus (`projectile`, pierce) | `Linear Rail` | Articulated multi-car lavender message-queue transit pod thundering down the lane with glowing pub/sub chevron bumpers shoving foes | `#1D1540` / `#B7A2FF` / `#FFFFFF (2.6x)` | Range 760 px, speed 1500, width 90 px, pierce; knockback 140 px | 55ms bus-horn pulse; heavy glowing transit-rail pass + knockback wake; glowing dual bus-track lines |
| `arch` W (Flight) | Carpet Run (`line`, flight) | `Fault-Line Rupture` | Sequential cascade of 6 aerial microservice-bomb craters detonating down a 700x140 px lane in rapid domino progression | `#21174A` / `#C6B3FF` / `#FFFFFF (2.9x)` | Range 700 px, width 140 px, delay 350 ms | 70ms target-lane paint; sequential domino fissure explosions + heat-haze shimmer; smoking 6-crater trench |
| `arch` E (Ground) | Circuit Breaker (`self`) | `Stepped Fractal Arcs` | Crisp white-violet dielectric arc-breaker snapping open around Arch into a pulsing magnetic-coil shield halo with +30% speed boost | `#241C47` / `#E8E8FF` / `#FFFFFF (2.5x)` | Self 1500 ms; shield + +30% MS | 45ms breaker-trip clack; sharp stepped dielectric spark ring + crisp glowing halo; fading ionized wisps |
| `arch` E (Flight) | Server Crash (`circle`, flight) | `Architectural Drop` | Blazing toppled 42U cloud-rack cabinet plummeting from the sky to shatter in blue-screen sparks and a 0.7s stun | `#23144A` / `#C6B3FF` / `#FF6E9E (2.9x)` | Range 600 px, radius 150 px, delay 650 ms; stun 700 ms | 85ms plummet whine; 2-frame BSOD violet-white shatter + stunning radial blast; flickering broken rack plates |
| `arch` R (Ground) | Cloud Migration (`flight`) | `Curved Refractive Dome/Wall` | Ascending iridescent cloud-cluster updraft lifting Arch onto a translucent stratospheric server-cloud platform for 5s | `#19123B` / `#8A6CFF` / `#FFFFFF (2.9x)` | Self flight 5000 ms; immune to melee/minion/tower; Q/W/E become aerial | 80ms lift-off compression; upward refractive cumulus dome + glowing cloud-altitude shadow stencil; drifting cumulus wisps |
| `arch` R (Flight) | Land (`circle`, flight) | `Fault-Line Rupture` | Dramatic vertical touch-down slam fracturing a 300 px radial violet-orange tectonic cloud-burst that slows enemies 50% | `#361C12` / `#FF9E7C` / `#FFFFFF (3.0x)` | Self radius 300 px, delay 0 ms; slow 50% 1500 ms | 65ms fast drop plunge; 2-frame touch-down shockwave + jagged basalt-cloud floor fractures; swirling landing dust |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned & Aerial Idle Loops

- **Ground Idle (`kit:stance:base`, period `1.80 s`):** Both feet anchored strictly at `feet` (`y = 0.04`, zero slide). `chest` breathes with `0.020 m` amplitude (`1.012 / 0.988` squash-stretch). `2H_Staff` finial (`weapon_tip`) holds a rotating wireframe UML class diagram cube (`0.70x` mid-value, below bloom threshold) that lags wrist motion by `2 frames`.
- **Flight Hover (`kit:stance:flight`, period `1.50 s`):** Arch hovers smoothly at `+2.4 m` vertical elevation atop the translucent stratospheric server-cloud platform (`DEPTH_FADE_GLSL` cumulus ring). A crisp, authoritative ground-pinned shadow stencil + altitude ring remains locked directly underneath at `(x, 0.04, z)` so every player can still judge Arch's exact skillshot hitbox coordinates on the ground plane.

### 3.2 Basic Attack (`AA` — Ranged UML Class-Box Prism; Ground Only)

- **Topology:** `Linear Rail` (collimated diagram connector bolt).
- **Palette:** Dark `#1E143B` / Mid `#8A6CFF` / Hot Core `#F2F0FF (2.1x)`.
- **Breakdown (`0.38 s` flight at `520 px` max range):**
  1. **Wind-up (`0–35 ms`):** `k.recoil(sid, 'atk', 0.32)` tilts `2H_Staff` forward; `weapon_tip` draws a miniature 3-box UML bracket glint + `k.pulseRim(sid, 0x8a6cff, 0.85, 0.12)`.
  2. **Socket Release & Trail (`35 ms` -> impact):** Faceted beveled lavender-white UML class-box prism (`0.28 m x 0.18 m x 0.18 m`, `#1E143B` dark wireframe edge, `#8A6CFF` face, `#F2F0FF (2.1x)` inner core) glides cleanly from `weapon_tip` along a segmented dashed `createRibbonTrail` architecture connector line (`1550 px/s`).
  3. **Hit Impact:** Crisp violet UML node square-pop at target `chest`, `4` orthogonal connector-arrow flecks dissolving outward via `k.rng()`, subtle `PointLight` (`peak 5`, `0.14 s`).
  4. **Miss / Flight Gate:** If target becomes untargetable mid-flight, bolt terminates cleanly at last position with fading connector dashes. Basic attacks are strictly disabled (`noAttack: true`) while `kit:stance:flight` is active.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R` — Ground & Flight Variants)

### 4.1 `Q (Ground)` — Monolith Drop (`circle`, `Architectural Drop`)

- **Authoritative Spec:** `range: 720 px`, `radius: 170 px` (`1.7 m`), `delay: 650 ms`, wire `circle` (`fx: 'monolith'`).
- **Beat 1 (Anticipation, `0–180 ms`):** Arch raises `2H_Staff` vertically and drafts a ground footprint with `hand_l` (`k.recoil(sid, 'q', 0.55)`); a faint violet plumb-line beam drops from `y = 7.5 m` onto the target center; `k.pulseRim(sid, 0x8a6cff, 1.2, 0.35)`.
- **Beat 2 (Telegraph, `0–565 ms`):** Authoritative `telegraph.js` renders exact `170 px` (`1.7 m`) circle, paired with a tightening octagonal blueprint shadow (`createSdfSigilMaterial`) that shrinks linearly as the brutalist server monolith descends from altitude `7.5 m -> 1.6 m`.
- **Beat 3 (Pre-Impact Hold + Climax, `565–650 ms` hold -> `650 ms` impact):** Full `85 ms` shadow convergence hover where the monolith stalls `0.8 m` above floor (`holdDip` dims outline while dark drop shadow locks tight), then slams down at exact `t = 650 ms`: `#FFFFFF (2.9x)` horizontal seismic impact ring, `k.impactPost` heavy ground-compression shockwave, `k.bloomPulse(0.52, 0.22)`, `k.light(..., 0x8a6cff, 16, 0.35)`, `k.shake(0.16)`.
- **Beat 4 (Sustained Payload, `650–1250 ms`):** Towering brutalist obsidian-violet legacy-monolith server tower (`#1A1038` monolithic concrete fins, `#8A6CFF` illuminated LED rack slits, `#FFFFFF` fractured edge veins) embeds into the `1.7 m` circle, ringed by a `DEPTH_FADE_GLSL` seismic dust collar (`createSoftSmokeMaterial`) and 10 radial concrete-server fin chunks (`createDebrisChunkGeometry`).
- **Beat 5 (Cooling Aftermath, `1250–1900 ms`):** Monolith fractures along horizontal rack seams and erodes downward via thresholded alpha dissolve into dark `#1A1038` rubble dust; radial floor cracks fade; `PointLight` decays to `0.0`.
- **Test Scene Setup:** Place 1 stationary dummy at center (`0 px`), 1 dummy at inner edge (`155 px`), and 1 dummy outside (`195 px`). Verify exact `650 ms` slam alignment with `telegraph.js` and clean `170 px` radius parity.

### 4.2 `Q (Flight)` — Bombard (`circle`, flight, `Architectural Drop`)

- **Authoritative Spec:** `range: 650 px`, `radius: 160 px` (`1.6 m`), `delay: 400 ms`, `cd: 2.2 s`, wire `circle` (`fx: 'bombard'`).
- **Beat 1 (Anticipation, `0–110 ms`):** Airborne Arch sweeps `2H_Staff` downward (`k.recoil(sid, 'q', 0.35)`); 3 streamlined lavender microservice-pod mortar shells materialize beneath Arch's cloud platform (`y = 2.2 m`) with bright `#FFFFFF` nose cones.
- **Beat 2 (Telegraph, `0–345 ms`):** Authoritative `telegraph.js` draws exact `160 px` (`1.6 m`) target circle augmented by a triangular 3-dot SDF mortar cluster reticle.
- **Beat 3 (Pre-Impact Hold + Climax, `345–400 ms` hold -> `400 ms` detonation):** `55 ms` whistling vertical descent lock where all 3 pods streak vertically down ionized lavender contrails, detonating in a tight `30 ms` staggered triple pop at exact `t = 400 ms`: `#FFFFFF (2.7x)` crisp cluster flash, `k.impactPost` compact radial shockwave, `k.bloomPulse(0.46, 0.14)`, `k.light(..., 0xc6b3ff, 12, 0.22)`.
- **Beat 4 (Sustained Payload, `400–760 ms`):** Three vertical ionized contrail columns (`#221847` core, `#C6B3FF` outer sheath, `DEPTH_FADE_GLSL` floor contact seam) anchor into a crisp `1.6 m` tri-lobe blast crater with 9 micro-pod shrapnel chips.
- **Beat 5 (Cooling Aftermath, `760–1180 ms`):** Ionized streaks thin and erode top-down; triple scorch circle fades smoothly; `PointLight` returns to `0.0` well before the `2.2 s` cooldown loops.
- **Test Scene Setup:** Activate `R` Cloud Migration (`flight`), fire 2 consecutive `Q (Flight)` Bombards spaced `2.2 s` apart onto a moving dummy at `580 px`. Verify zero pool exhaustion and distinct silhouette vs Ground Monolith Drop.

### 4.3 `W (Ground)` — Event Bus (`projectile`, pierce, `Linear Rail`)

- **Authoritative Spec:** `range: 760 px`, `speed: 1500 px/s` (`507 ms` travel), `width: 90 px`, `pierce: true`, `knockback: 140 px`, wire `proj` (`fx: 'eventBus'`) + `knock`.
- **Beat 1 (Anticipation, `0–55 ms` compressed):** Arch sweeps `2H_Staff` sideways to summon a glowing pub/sub rail gate at `feet` (`k.recoil(sid, 'w', 0.45)`); dual lavender bus-track strips snap onto the floor; `k.pulseRim(sid, 0xb7a2ff, 1.1, 0.22)`.
- **Beat 2 (Telegraph, `0–90 ms`):** Authoritative `760 x 90 px` dual-rail bus lane guide flashes cleanly via `telegraph.js` + SDF pub/sub track chevrons.
- **Beat 3 (Pre-Impact Hold + Climax, `0–55 ms` hold -> `55 ms` launch & per-target shove):** `55 ms` bus-horn compression pulse followed by heavy `#FFFFFF (2.6x)` transit-gate ignition (`k.bloomPulse(0.44, 0.14)`, `k.light(..., 0xb7a2ff, 11, 0.25)`). Each pierced enemy pops a directional shove shock-chevron along the `140 px` knockback vector.
- **Beat 4 (Sustained Payload, `55–562 ms`):** Articulated 3-car lavender message-queue transit pod (`#1D1540` armored chassis, `#B7A2FF` glowing window ribs, `#FFFFFF (2.6x)` front pub/sub chevron cowcatcher bumper) thunders down the `760 x 90 px` lane along dual illuminated floor tracks (`DEPTH_FADE_GLSL` rail glow), piercing every unit without stopping.
- **Beat 5 (Cooling Aftermath, `562–1080 ms`):** Transit pod decelerates and dissolves cleanly at max range `760 px`; dual glowing bus-track lines cool via alpha erosion from back to front; light decays to `0.0`.
- **Test Scene Setup:** Line up 3 enemy dummies at `220 px`, `440 px`, and `660 px` inside the `90 px` width. Verify `pierce: true` passes cleanly through all 3, triggering `140 px` knockback wakes on each without terminating the projectile early.

### 4.4 `W (Flight)` — Carpet Run (`line`, flight, `Fault-Line Rupture`)

- **Authoritative Spec:** `range: 700 px`, `width: 140 px`, `delay: 350 ms`, wire `area` (`fx: 'carpetRun'`).
- **Beat 1 (Anticipation, `0–100 ms`):** Airborne Arch sweeps `2H_Staff` along the aimed lane vector (`k.recoil(sid, 'w', 0.5)`); a crisp lavender laser target-painter beam scans rapidly across the `700 px` floor strip from near to far.
- **Beat 2 (Telegraph, `0–280 ms`):** Authoritative `telegraph.js` draws the exact `700 x 140 px` lane, overlaid with 6 sequential numbered SDF bomb-zone boxes marching down the corridor.
- **Beat 3 (Pre-Impact Hold + Climax, `280–350 ms` hold -> `350 ms` domino cascade):** `70 ms` target-lane lock silence where all 6 zone boxes dim briefly (`holdDip`), then detonate in rapid domino progression starting at exact `t = 350 ms` (`30 ms` stagger per crater across `150 ms`): each crater flashes `#FFFFFF (2.9x)`, firing a walking `k.impactPost` heat-haze shimmer & radial micro-shockwave, `k.bloomPulse(0.52, 0.22)`, `k.light(..., 0xc6b3ff, 15, 0.35)`.
- **Beat 4 (Sustained Payload, `350–950 ms`):** Six interlocking jagged basalt-lavender bomb craters (`#21174A` dark fissure crust, `#C6B3FF` ionized rim walls, `#FFFFFF` hot core cracks, `DEPTH_FADE_GLSL` floor seam) erupt sequentially down the `700 x 140 px` trench, lofting 18 instanced microservice chassis shards (`createDebrisChunkGeometry`).
- **Beat 5 (Cooling Aftermath, `950–1600 ms`):** Six-crater smoking trench erodes sequentially from crater 1 to crater 6 via thresholded alpha dissolve; rising lavender smoke puffs (`createSoftSmokeMaterial`) thin out; `PointLight` returns to `0.0`.
- **Test Scene Setup:** In `flight` stance, place 3 dummies spaced along a `700 x 140 px` lane (`150 px`, `400 px`, `650 px`) plus 1 dummy outside the `140 px` width. Verify exact `350 ms` cascade start and zero hit feedback on the out-of-lane dummy.

### 4.5 `E (Ground)` — Circuit Breaker (`self`, `Stepped Fractal Arcs`)

- **Authoritative Spec:** `self`, `duration: 1500 ms`, `shield` (`60 + 12/lvl + 0.3 AP`), `+30% MS`, wire `buff` (`fx: 'breaker'`).
- **Beat 1 (Anticipation, `0–45 ms` compressed):** Arch snaps `hand_l` outward like flipping a heavy industrial breaker lever (`k.recoil(sid, 'e', 0.35)`); crisp white-violet dielectric sparks gather on `chest`; `k.pulseRim(sid, 0xe8e8ff, 1.3, 0.25)`.
- **Beat 2 (Telegraph, `0–45 ms`):** Clean `1.05 m` dielectric coil perimeter bezel ticks around `feet`.
- **Beat 3 (Pre-Impact Hold + Climax, `0–45 ms` hold -> `45 ms` trip snap):** `45 ms` breaker-trip clack compression followed by a sharp quantized `24 fps` `#FFFFFF (2.5x)` stepped dielectric spark ring exploding around `chest`, `k.bloomPulse(0.42, 0.12)`, `k.light(..., 0xe8e8ff, 10, 0.22)`.
- **Beat 4 (Sustained Payload, `45–1500 ms`):** Orbiting magnetic-coil shield halo composed of 2 counter-tilted quantized `createLightningStrip` arc bands (`#241C47` insulating core, `#E8E8FF` arc strip, `#FFFFFF` node sparks) around `chest`, paired with twin sleek lavender speed-trail ribbons streaming off `feet` during the `+30% MS` burst.
- **Beat 5 (Cooling Aftermath, `1500–1920 ms` or immediate on shield break):** Arc bands snap into 8 short ionized wisps that dissolve cleanly; speed ribbons taper off; light decays to `0.0`.
- **Test Scene Setup:** Trigger `E (Ground)` while running along a `400 px` path and absorb 2 enemy dummy attacks to verify both natural `1500 ms` expiry and early shield-break shatter.

### 4.6 `E (Flight)` — Server Crash (`circle`, flight, `Architectural Drop`)

- **Authoritative Spec:** `range: 600 px`, `radius: 150 px` (`1.5 m`), `delay: 650 ms`, `stun: 700 ms`, wire `circle` (`fx: 'serverCrash'`) + `cc` (`type: 'stun'`).
- **Beat 1 (Anticipation, `0–180 ms`):** Airborne Arch tips `2H_Staff` sharply downward (`k.recoil(sid, 'e', 0.6)`); a blazing toppled 42U cloud-rack cabinet tilts over the edge of Arch's cloud platform and begins plummeting nose-first with trailing `#FF6E9E` error sparks.
- **Beat 2 (Telegraph, `0–565 ms`):** Authoritative `telegraph.js` renders exact `150 px` (`1.5 m`) circle overlaid with a sharp SDF `"ERR_500 / BSOD"` rectangular crash-window crosshair tightening toward impact.
- **Beat 3 (Pre-Impact Hold + Climax, `565–650 ms` hold -> `650 ms` crash):** `85 ms` plummet-whine stillness right above ground (`holdDip` darkens floor zone to `#23144A`), then slams at exact `t = 650 ms`: 2-frame BSOD `#FF6E9E (2.9x)` / `#FFFFFF` violet-rose shatter climax, `k.impactPost` radial distortion shockwave + 2-frame glitch accent (off under `reducedMotion`), `k.bloomPulse(0.54, 0.22)`, `k.light(..., 0xff6e9e, 16, 0.35)`, `k.shake(0.18)`.
- **Beat 4 (Sustained Payload, `650–1350 ms` covering `700 ms` stun):** Shattered 42U cloud-rack frame (`#23144A` bent steel rails, `#C6B3FF` arcing blades, `#FF6E9E` critical-error strobe LEDs, `DEPTH_FADE_GLSL` crater base) blasts 14 flickering broken rack plates outward while stunned targets carry a crisp blue-screen error halo orbiting `head` for `700 ms`.
- **Beat 5 (Cooling Aftermath, `1350–1950 ms`):** Broken rack plates flicker twice and erode via thresholded alpha dissolve into dark ash; electric error sparks drift off; light returns to `0.0`.
- **Test Scene Setup:** In `flight` stance, cast `E (Flight)` onto 2 enemy dummies inside `150 px` (`range 520 px`) and 1 dummy outside (`180 px`). Verify `650 ms` delay lock, `700 ms` stun halo on hits, and crisp silhouette separation from `Q (Flight)` Bombard.

### 4.7 `R (Ground)` — Cloud Migration (`flight`, `Curved Refractive Dome/Wall`)

- **Authoritative Spec:** `self` `flight`, `duration: 5000 ms`, `hideFrom: ['minion', 'monster', 'tower', 'melee']`, `downOnStun: true`, transforms Q/W/E/R into aerial variants, wire `flight` (`on: 1` / `on: 0`) + `ccBreak` (on hard-CC takedown).
- **Beat 1 (Anticipation, `0–80 ms` compressed):** Arch plants `2H_Staff` vertically at `feet` (`k.recoil(sid, 'r', 0.75)`); concentric violet server-cloud pressure rings compress inward beneath `feet`; `k.pulseRim(sid, 0x8a6cff, 1.5, 0.4)`.
- **Beat 2 (Telegraph, `0–80 ms`):** Crisp `1.6 m` upward-chevron cloud-migration pad illuminates around `feet`.
- **Beat 3 (Pre-Impact Hold + Climax, `0–80 ms` hold -> `80 ms` lift-off):** `80 ms` lift-off compression dip followed by a dramatic ascending iridescent cumulus dome eruption: `#FFFFFF (2.9x)` vertical cloud-uplift ring, `k.impactPost` soft upward radial lens ripple, `k.bloomPulse(0.50, 0.22)`, `k.light(..., 0x8a6cff, 15, 0.35)`. Arch ascends smoothly to `+2.4 m` flight altitude.
- **Beat 4 (Sustained Payload, `80–5000 ms` flight):** Translucent sculpted stratospheric server-cloud platform (`createEnergyDomeGeometry` inverted cumulus cupola, `#19123B` deep underside, `#8A6CFF` iridescent Fresnel rim, `#FFFFFF` sunlit cloud crest) carries Arch aloft with floating miniature lavender data-center racks tucked in its mist. Directly beneath on the arena floor (`y = 0.04`), a high-contrast `DEPTH_FADE_GLSL` altitude shadow stencil + dotted tether line maintains exact ground-plane hitbox readability for skillshots and enemy counterplay.
- **Beat 5 (Cooling Aftermath, `on: 0` over `450 ms`):**
  - *Natural `expire`:* Cloud platform gently decompresses and erodes into drifting cumulus wisps as Arch descends smoothly to ground.
  - *Hard-CC `downed` (`ccBreak`):* Cloud dome shatters violently in jagged `#FF6E9E` / `#FFFFFF` error fractures as Arch drops immediately to ground (`y = 0.04`), clearing all aerial cues.
- **Test Scene Setup:** Trigger `R (Ground)` near 1 melee dummy, 1 ranged dummy, and 1 tower; verify melee/tower attacks do not target Arch while elevated, ground shadow stays synced to exact `(x, z)`, and test both natural `5000 ms` expiry and a mid-flight stun (`t = 2.5 s`) triggering `downed` shatter.

### 4.8 `R (Flight)` — Land (`circle`, flight, `Fault-Line Rupture`)

- **Authoritative Spec:** `self`-centered `circle`, `radius: 300 px` (`3.0 m`), `delay: 0 ms`, `mana: 0`, `keepCd: true`, `slow: 50% (1500 ms)`, wire `circle` (`fx: 'landSlam'`) + `flight` (`on: 0`, `why: 'land'`).
- **Beat 1 (Anticipation, `0–65 ms` compressed):** Airborne Arch plunges vertically staff-first from `+2.4 m` altitude (`k.recoil(sid, 'r', 0.9)`); warm orange-violet atmospheric reentry streaks trail off `head` and `weapon_tip`; `k.pulseRim(sid, 0xff9e7c, 1.6, 0.35)`.
- **Beat 2 (Telegraph, `0–65 ms`):** Authoritative `telegraph.js` flashes exact `300 px` (`3.0 m`) landing circle around the ground shadow stencil.
- **Beat 3 (Pre-Impact Hold + Climax, `0–65 ms` fast drop -> `65 ms` touchdown slam):** `65 ms` steep dive compression snapping into an explosive touchdown at `y = 0.04`: 2-frame `#FFFFFF (3.0x)` violet-orange tectonic cloud-burst flash, `k.impactPost` heavy radial shockwave + subtle heat-haze distortion, `k.bloomPulse(0.55, 0.25)`, `k.light(..., 0xff9e7c, 18, 0.40)`, `k.shake(0.22)`.
- **Beat 4 (Sustained Payload, `65–680 ms`):** Jagged radial `Fault-Line Rupture` floor cracks spanning exact `3.0 m` radius (`#361C12` charred basalt seams, `#FF9E7C` molten reentry glow, `#FFFFFF` center fracture core, `DEPTH_FADE_GLSL` floor blend) surrounded by a billowing violet-orange cloud-ring wake and 16 tumbling basalt-cloud chunks. Slowed enemies carry swirling orange-violet reentry dust at `feet` for `1500 ms`.
- **Beat 5 (Cooling Aftermath, `680–1380 ms`):** Tectonic cracks cool from `#FF9E7C` to `#361C12` soot via alpha erosion; swirling landing dust dissipates; `PointLight` decays smoothly to `0.0`; Q/W/E/R immediately revert to Ground forms.
- **Test Scene Setup:** While in `flight` at `t = 3.0 s`, move over 2 enemy dummies (`180 px` and `280 px` from ground shadow) + 1 dummy outside (`340 px`) and press `R (Flight)` Land. Verify instant touchdown, exact `300 px` fracture ring, `50%` slow on inside dummies, and immediate reversion to `base` stance.

---

## 5. Combo, Stance & State-Transition Verification Flow

Run this end-to-end deterministic artillery-to-airstrike script (`seed(42)`) in the VFX Practice Ground:

1. **Ground Artillery Open (`t = 0.0–2.4 s`):** Start in `base` stance. Weave `AA` UML class-box prism (`500 px`) -> cast `Q (Ground)` Monolith Drop (`170 px`, `650 ms` delay) on 2 clustered dummies -> shove an approaching melee dummy back `140 px` with piercing `W (Ground)` Event Bus (`760 x 90 px`) -> trip `E (Ground)` Circuit Breaker (`1500 ms` dielectric shield + `+30% MS`) to reposition.
2. **Ascend to Flight (`t = 2.6 s`):** Cast `R (Ground)` Cloud Migration (`5000 ms` flight). Verify iridescent cumulus dome lift-off, `+2.4 m` hover elevation, ground altitude shadow lock, `AA` suppression, and full swap of Q/W/E/R slots.
3. **Aerial Bombardment Chain (`t = 3.0–6.4 s`):** Execute `Q (Flight)` Bombard (`t = 3.0 s`, `400 ms` delay) -> `W (Flight)` Carpet Run (`t = 3.7 s`, `700 x 140 px` 6-crater domino trench) -> `E (Flight)` Server Crash (`t = 4.5 s`, `650 ms` delay, BSOD `700 ms` stun) -> second `Q (Flight)` Bombard (`t = 5.3 s`, confirming `2.2 s` CD loop).
4. **Tectonic Touchdown (`t = 6.6–8.2 s`):** Before `5000 ms` flight expires, move over the stunned cluster and cast `R (Flight)` Land (`300 px` orange-violet fault-line rupture, `50%` slow). Verify instant return to `base` stance and clean restoration of Ground `AA`/Q/W/E.
5. **Hard-CC Takedown Edge Case (`t = 9.0–11.5 s`):** Enter a second `R (Ground)` flight and strike Arch with an enemy stun at `t = 10.2 s`. Verify `{ k: 'ccBreak', type: 'flight' }` + `{ k: 'flight', on: 0, why: 'downed' }` shatters the cloud dome immediately without triggering `Land` damage or leaving orphaned aerial meshes.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Practice Ground Controls & Deterministic Runtime Hooks

- **Layer Isolation Toggles:** Individual switches for `Pose / Flight Elevation`, `Telegraph (telegraph.js)`, `Core 3D Mesh (Monolith / Bus / Cloud / Rack / Craters)`, `Trails & Shrapnel Debris`, `Depth Seam (DEPTH_FADE_GLSL)`, and `Optical Post (ImpactPostPass + Bloom)`.
- **Timeline & Determinism API (`window.__three.fxDebug`):**
  - `evaluateAt(t)`: Frame-accurate scrubbing (`0.25x–2.0x` and `1/60 s` steps) across all 9 silhouettes and Ground/Flight transitions.
  - `seed(n)`: Deterministic `createSeededRng(n)` for crater cracks, rack plates, `24 fps` breaker arcs, and cumulus wisps (`Math.random()` strictly banned).
  - `setPausedForScreenshot(true)`: Freezes `dt = 0` while preserving `depthTarget` pre-pass and `EffectComposer` for Beat 3a/3b HDR captures.
  - `setBloomEnabled(bool)`: Live toggle verifying dark obsidian-violet silhouettes stay legible when bloom is OFF.
  - `setReducedMotion(true)`: Clamps `uImpactFrame = 0`, zeroes `k.shake`, disables BSOD glitch accents and heat-haze distortion while keeping all 3D drops, trenches, domes, and telegraphs clear.

### 6.2 Quality Tier Fallbacks & Budget Gate

| Check | Desktop (`high`) | Mobile (`med`) | Low-End (`low`) |
| --- | --- | --- | --- |
| Peak VFX draw call delta | `<= 45` | `<= 20` | `<= 12` |
| Depth soft-fade (`DEPTH_FADE_GLSL`) | Enabled (`uHasDepth = 1.0`) | Fallback (`uHasDepth = 0.0`) | Fallback (`uHasDepth = 0.0`) |
| `W (Flight)` Shards / `R (Flight)` Chunks | `18` shards / `16` chunks | `10` shards / `9` chunks | `6` shards / `5` chunks |
| Optical `ImpactPostPass` | Full shockwave + heat-haze + BSOD accent | Lite shockwave + color wash only | Bypassed |
| Pooled `PointLight`s | `<= 3` (`0.0` at rest) | `<= 1` (`0.0` at rest) | `0` |

### 6.3 Acceptance Gate Checklist

- [ ] All 9 locked silhouettes (`AA`, Ground & Flight `Q/W/E/R`) match [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) with zero generic glowing circles.
- [ ] Every skill executes the full 5-beat curve (`55–85 ms` pre-impact holds on drops/carpet/flight, `35–55 ms` compressed holds on fast casts) with selective HDR bloom (`threshold: 1.06`) restricted to Hot Cores.
- [ ] Zero per-frame allocations (`new THREE.*`), zero `Math.random()`, zero `NaN` GLSL operations, and clean `dispose()` teardown.
- [ ] Authoritative `telegraph.js` hitboxes (`r170`, `r160`, `760x90`, `700x140`, `r150`, `r300`) and Flight ground-shadow coordinates align with `0 px` drift.
- [ ] Programmer-office architecture theme reads unmistakably: UML class-box bolts, legacy Monolith server tower, microservice mortar pods, pub/sub Event Bus cars, 42U BSOD Server Crash rack, dielectric Circuit Breaker, and Cloud Migration server-cloud platform.
