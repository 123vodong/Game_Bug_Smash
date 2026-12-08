# Tester (`tester`) — Three.js AAA VFX Implementation Brief

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** [`src/three/fx/skills/tester.js`](../../../src/three/fx/skills/tester.js)

---

## 1. Header & Rig Contract

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `tester` / **Tester** — *the QA Sniper* |
| **Role / Lane** | `Marksman` / `bot` |
| **Attack Type / Range** | `ranged` / `500 px` (`5.00` world units at `S = 0.01`) |
| **Primary Palette** | `colorHex: #ff9800`, `look.palette: [0xff9800, 0xffffff]` |
| **Office Gear & Theme** | `outfit: shirt`, `hat: visor`, `prop: magnifier`; brass unit-assertion needles, vernier-caliper railguns, quad-rotor QA camera drones, boundary-test grapple nets, orbital regression rails |
| **3D Rig Type** | `ProcRig` (`P:block`) via `src/three/units/proc.js` |

### Unified Bone & Socket Anchor Map

| Socket Name | Rig Binding (`ProcRig P:block`) | VFX Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at barrel tip of right-hand `magnifier`/scope prop (`handslot.r` fallback `(0, 0, 0.48)`) | `AA` assertion needle launch, `Q` telescoping vernier-caliper muzzle rings, `R` global sightline origin |
| `hand_r` | `armR` -> `handslot.r` node | Beat 1 bolt-cock recoil and `Q`/`R` barrel brace |
| `hand_l` | `armL` -> `handslot.l` node (mirrored `(0, -0.55, 0.05)`) | `W` quad-rotor drone launch pad, `E` grapple-net release |
| `chest` | Torso `chest` node | Reactive Fresnel rim pulse (`k.pulseRim`), `E` recoil thrust origin |
| `head` | `head` QA visor node | `Q`/`R` scope-lock glint, `W` telemetry uplink blink |
| `feet` | Root ground plane (`y = 0.04`) | Ground-pinned marksman stance, `E` heel-kick vault dust and wall-phase trail |

### Gameplay & Sim Event Contract

- Module exports `atk`, `q`, `w`, `e`, `r`, each declaring `upgraded: true` so `router.js` suppresses legacy `skill-presentation.js`, `signature-layers.js`, and `sprites.cast` overlap while preserving authoritative `telegraph.js` footprints.
- **Wire Events Consumed:**
  - `atk` (`{ f, t, r: true }`): High-velocity ranged assertion needle (`500 px`).
  - `Q` (`Unit Test`): `charge` (`sid, slot: 'q', color`) across hold window (`250–1400 ms`, move slow `50%`, scales range `600–1500 px`, width `75 -> 60 px`, dmg `0.6x–1.8x`), `chargeEnd`, `proj` (`speed: 1950`, `pierce: true`), `hit`; detonates `spotted` mark (`+20%` damage).
  - `W` (`Scout Drone`): `cast` / `summon` (`range: 900 px`), unit-backed pet (`u.kind === 'pet'` in `state.units`, `ms: 7000`, `speed: 520`, `vision: 650 px`, `maxActive: 1`), applies `spotted` buff tag (`3000 ms`, max `1`).
  - `E` (`Edge Case`): `dash` (`sid, slot: 'e', x0, y0, x1, y1`, `range: 400 px`, `hitRadius: 120 px`, `phase.maxWall: 200 px`), `hit` (slow `40%` for `1600 ms`).
  - `R` (`Regression Barrage`): `gping` (`x0, y0, x1, y1, ms: 450` global warning laser during `windupMs: 450`) + `proj` (`global: true`, `range: 5600 px`, `speed: 2600`, `width: 120 px`, `champOnly: true`), `hit`; detonates `spotted` mark (`+25%` true damage).
- **Persistent Kit Objects (`objects.js` integration):** Unit-backed `pet` drone (`vision: 650 px`, `7000 ms`) renders as a hovering quad-rotor QA camera rig accompanied by `12` orbiting micro-lens ping drones projecting a downward depth-softened volumetric amber scan frustum (`DEPTH_FADE_GLSL`); `spotted` victims display a crisp rotating 3D crimson-amber QA bug-ticket lock chevron reticle.

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Selective bloom triggers strictly on **Hot Core** (`linear > 1.05`, `UnrealBloomPass` threshold `1.06`).

| Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `AA` | Basic Attack (Ranged) | `Linear Rail` | High-velocity brass unit-assertion needle with a crisp white crosshair fletching tail from `RightHand` barrel | `#331D05` / `#FF9800` / `#FFF6E0 (2.1x)` | Ranged 500 px; socket `RightHand` -> target | 30ms bolt cock; razor orange spark needle; fading assertion ping |
| `Q` | Unit Test (`projectile`, hold) | `Linear Rail` | Telescoping precision railgun lance with spinning concentric vernier-caliper muzzle rings that tighten during 1.4s hold charge | `#381E04` / `#FFAD33` / `#FFFFFF (2.9x)` | Hold 250-1400 ms; range 600-1500 px, speed 1950, width 75->60 px, pierce; +20% vs Spotted | 75ms caliper lock click; piercing white-orange railgun discharge + heat-haze wake; glowing orange scorch lane |
| `W` | Scout Drone (`summon`) | `Flocking Swarm` | Hovering quad-rotor QA camera rig accompanied by 12 orbiting micro-lens ping drones casting a downward volumetric amber scan frustum | `#362006` / `#FF9800` / `#FFF3B0 (2.4x)` | Range 900 px; 7000 ms, speed 520, vision 650 px; Spotted mark 3000 ms | 50ms rotor spin-up; sweeping volumetric scan cone + blinking red lock-on chevrons; drone fold-down vanish |
| `E` | Edge Case (`dash`) | `Catenary Chains` | Recoil-launched boundary-test grapple net woven from taut white-orange corner brackets thrown across the vault corridor | `#2E1F0C` / `#FF9800` / `#FFFFFF (2.4x)` | Range 400 px, hitRadius 120 px, phase 200 px wall; slow 40% 1600 ms | 45ms heel-kick recoil; unfolding rectangular edge-case snare net; snapping corner stakes dissolving |
| `R` | Regression Barrage (`projectile`, global) | `Linear Rail` | Map-spanning crimson-amber laser sightline followed by an oversized orbital assertion rail-slug shredding 5 stacked acoustic shock cones | `#3D0B12` / `#FF575E` / `#FFFFFF (3.2x)` | Global range 5600 px, windup 450 ms, speed 2600, width 120 px; +25% true vs Spotted | 100ms laser sight snap-narrow; 3-frame chromatic impact flash + supersonic shock cones; blistering plasma trench |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### Ground-Pinned Idle Loop
- **Cycle Period:** `2.0 s` disciplined marksman breath (`evaluateAt(t)`).
- **Root Pinning:** `feet` remains locked to `y = 0.04` with zero foot slip; torso executes a restrained `+/- 1.5%` tactical breathing sway.
- **Prop Follow-Through:** Right-hand `magnifier`/scope barrel tracks forward cleanly with a faint amber optical lens glint (`0.78` linear — below `1.06` bloom threshold, zero idle bloom) while the `visor` periodically scans horizontally.

### Basic Attack (`AA`) — `atk.upgraded: true`
- **Wind-Up (`0–30 ms`):** `k.recoil(f, 'atk', 0.35)` snaps the bolt handle back; a tiny white-gold crosshair ticks once on `weapon_tip` with `k.pulseRim(f, 0xff9800, 0.85, 0.14)`.
- **Release & Flight (`speed: 2150 px/s`, `500 px` range):** Fires a pooled brass unit-assertion needle (`#331D05` tail casing, `#FF9800` beveled needle body, `#FFF6E0 2.1x` core tip) sporting crisp white crosshair fletching fins and a taut `4`-point `createRibbonTrail`.
- **Hit Impact (`atk.hit`):** Razor orange spark needle pops at target `chest`, stamping a `100 ms` miniature pass/fail tick crosshair and `4` seeded brass sparks.
- **Miss / Max-Range Path:** Needle blinks out into a tiny horizontal crosshair dash and returns its ribbon handle to `k.vfxPool`.

---

## 4. Per-Skill 5-Beat Choreography

### `Q` — Unit Test (`projectile`, hold) | Topology: `Linear Rail`
- **Authoritative Contract:** Wire events `charge` (`250–1400 ms` hold scaling range `600–1500 px`, width `75 -> 60 px`), `chargeEnd`, `proj` (`speed: 1950 px/s`, `pierce: true`), and `hit` (`+20%` vs `spotted`). Authoritative `kit.line` / `telegraph.js` corridor matches exact charge-scaled range and width.
- **Beat 1 — Anticipation (`charge` hold `0–1400 ms`):** Tester drops into sniper brace (`k.pulseRim(sid, 0xffad33, 0.9 + 0.7 * chargeFrac, 0.2)`); 3 concentric 3D vernier-caliper muzzle rings (`createMuzzleRingGeometry` in `#381E04` / `#FFAD33`) telescope outward along `weapon_tip` and tighten inward monotonically as charge climbs from `250 ms` to `1400 ms`.
- **Beat 2 — Telegraph (`charge` duration):** A laser-etched rangefinder floor line extends live from `600 px` to `1500 px` while narrowing from `75 px` to `60 px`, matching exact authoritative hitbox scaling with crisp vernier tick marks.
- **Beat 3 — Pre-Impact Hold + Climax (`75 ms` caliper lock click on release + climax):** Upon release (`chargeEnd` -> `proj`), the concentric caliper rings lock dead-still for `75 ms` (`holdDip`, compressed to `40 ms` on quick tap `< 350 ms`) and snap white-hot (`#FFFFFF 2.9x`), discharging the telescoping precision railgun lance with `k.recoil(sid, 'q', 0.85)`, `k.impactPost` directional heat-haze wake (`0.22`), `k.bloomPulse(0.48, 0.18)`, and pooled `k.light` (`8.5`). Piercing a `spotted` enemy triggers a crisp red-white `+20%` assertion-pass burst.
- **Beat 4 — Sustained Payload (Flight `307–769 ms` + wake `450 ms`):** Core piercing lance (`createVolumetricBeamMaterial` shell + `#FFFFFF 2.9x` razor spine + 3 trailing acoustic caliper rings) slices through every target along the `600–1500 px` corridor, leaving a `DEPTH_FADE_GLSL` floor scorch wake.
- **Beat 5 — Cooling Aftermath (`450–1050 ms`):** Glowing orange scorch lane alpha-erodes via curl noise into `#381E04` soot while spent brass caliper sparks fall and `k.light` fades to `0.0`.
- **Test Scene Setup:** Fire once at minimum quick tap (`250 ms`, `600 px` range, `75 px` width) and once at full hold (`1400 ms`, `1500 px` range, `60 px` width) piercing 2 aligned dummies where Dummy 2 is `spotted`, verifying tightening caliper rings, range/width parity, and `spotted` bonus pop.

### `W` — Scout Drone (`summon`) | Topology: `Flocking Swarm`
- **Authoritative Contract:** Wire cast (`range: 900 px`) spawns unit-backed `pet` (`ms: 7000`, `speed: 520 px/s`, `vision: 650 px`, `maxActive: 1`) applying `spotted` (`3000 ms`) to revealed enemies.
- **Beat 1 — Anticipation (`0–40 ms`):** `hand_l` flips open a compact `#362006` quad-rotor QA camera frame; `k.pulseRim(sid, 0xff9800, 1.05, 0.22)`.
- **Beat 2 — Telegraph (`40–90 ms`):** Launch trajectory tick-line flashes toward target coordinate while the `650 px` ground vision ring fades smoothly into place (`telegraph.js` / `objects.js` perimeter parity).
- **Beat 3 — Pre-Impact Hold + Climax (`50 ms` rotor spin-up + climax):** Quad-rotor arms unfold and pause `50 ms` at hover pitch, then spin up with a crisp `#FFF3B0 (2.4x)` camera-shutter ring flash as `12` instanced micro-lens ping drones fan out into a murmuration orbit.
- **Beat 4 — Sustained Payload (`7000 ms` active patrol):** The central quad-rotor QA camera rig glides at `520 px/s` while `12` micro-lens drones weave curled spline orbits around it (`InstancedMesh`, 1 draw call), projecting a downward translucent volumetric amber scan frustum (`#362006`/`#FF9800`, `DEPTH_FADE_GLSL` floor sweep edge). Whenever an enemy enters the `650 px` scan radius (`spotted` buff), blinking red lock-on chevrons snap onto the target and hold for `3000 ms`.
- **Beat 5 — Cooling Aftermath (final `350 ms` / expiry):** Scan frustum powers down, the `12` micro-lens drones converge into the hub, and the quad-rotor folds shut into a vanishing amber telemetry ping.
- **Test Scene Setup:** Launch `W` across a brush/wall toward a hidden enemy dummy `750 px` away; verify `50 ms` spin-up, `12`-drone flocking orbit, `650 px` volumetric scan frustum, `spotted` chevron lock-on, and clean `7000 ms` fold-down vanish.

### `E` — Edge Case (`dash`) | Topology: `Catenary Chains`
- **Authoritative Contract:** Wire events `dash` (`x0, y0, x1, y1`, `range: 400 px`, `hitRadius: 120 px`, `phase.maxWall: 200 px`) + `hit` (slow `40%` for `1600 ms`).
- **Beat 1 — Anticipation (`0–45 ms` compressed instant-cast):** Tester plants front foot for a `45 ms` heel-kick recoil crouch (`k.recoil(sid, 'e', 0.65)`, `k.pulseRim(sid, 0xff9800, 1.2, 0.24)`) while `hand_l` primes 4 glowing white-orange corner-bracket stakes.
- **Beat 2 — Telegraph (`0–60 ms`):** Crisp `120 px`-half-width rectangular boundary corridor frames `(x0, y0) -> (x1, y1)` across the vault path, highlighting wall-phase clearance if crossing a `<= 200 px` wall.
- **Beat 3 — Pre-Impact Hold + Climax (`45 ms` heel-kick recoil + climax):** After the `45 ms` recoil snap, Tester vaults backward/away `400 px` while throwing an unfolding rectangular boundary-test grapple net (`#2E1F0C` corner anchors, `#FF9800` catenary tension lines, `#FFFFFF 2.4x` glowing corner brackets) across the passed enemies; `k.impactPost` adds a tight `0.16` recoil shockwave and `k.light` flashes `5.0`.
- **Beat 4 — Sustained Payload (`90–550 ms` net + `1600 ms` slow):** Taut catenary boundary cords (`12` instanced cord segments) sag and snap taut across the `120 px` corridor, briefly wrapping hit victims in glowing orange `EDGE_CASE` corner-bracket clamps for the `1600 ms` slow (`DEPTH_FADE_GLSL` stake floor seams).
- **Beat 5 — Cooling Aftermath (`550–980 ms`):** Corner stakes snap loose and dissolve upward into fading white-orange boundary dashes; `k.light` decays to `0.0`.
- **Test Scene Setup:** Place one enemy dummy at `110 px` from vault path and position a thin `160 px` wall behind Tester; cast `E` to verify `45 ms` recoil, wall-phase vault (`<= 200 px`), rectangular catenary net unfolding over the enemy, and `1600 ms` slow markers.

### `R` — Regression Barrage (`projectile`, global) | Topology: `Linear Rail`
- **Authoritative Contract:** Wire events `gping` (`x0, y0, x1, y1`, `windupMs: 450 ms` global warning sightline) + `proj` (`global: true`, `range: 5600 px`, `speed: 2600 px/s`, `width: 120 px`, `champOnly: true`) + `hit` (`+25%` true damage vs `spotted`). Authoritative `120 px` corridor matches `telegraph.js` / `gping`.
- **Beat 1 — Anticipation (`0–180 ms`):** Tester locks into full kneeling railgun stance (`k.recoil(sid, 'r', 0.95)`, `k.pulseRim(sid, 0xff575e, 1.75, 0.65)`); `weapon_tip` unfolds crimson-amber stabilizing rails while `head` visor flashes crimson target acquisition.
- **Beat 2 — Telegraph (`0–350 ms` of `450 ms` windup):** Map-spanning crimson-amber laser sightline (`#3D0B12` containment edge + `#FF575E` twin range rails, `width: 120 px`, extending up to `5600 px`) sweeps across the lane with pulsing QA ticket-severity warning chevrons visible to all players.
- **Beat 3 — Pre-Impact Hold + Climax (`350–450 ms` hold = `100 ms`, launch at `t = 450 ms` + impact climax):** At `350 ms`, the wide `120 px` laser sight snaps razor-thin for `100 ms` of dead silence (`holdDip`), then detonates at `t = 450 ms` launching an oversized orbital assertion rail-slug (`#FFFFFF 3.2x` hot core) that shreds `5` stacked supersonic acoustic shock cones along the muzzle axis. On enemy champion impact (`hit`), triggers a 3-frame chromatic impact flash (`k.impactPost` radial shockwave `0.42` + chromatic split + impact accent, disabled under `reducedMotion`), `k.bloomPulse(0.55, 0.28)`, `k.shake(0.24)`, and `k.light` peak (`12.0`). `Spotted` targets trigger an additional crimson `CRITICAL REGRESSION` true-damage shatter burst.
- **Beat 4 — Sustained Payload (Global flight at `2600 px/s` + `700 ms` wake):** Oversized chamfered rail-slug (`createVolumetricBeamMaterial` + `#3D0B12`/`#FF575E` finned warhead + `5` expanding shock cones + high-energy `createRibbonTrail`) carves a blistering plasma trench along the floor (`DEPTH_FADE_GLSL` contact burn), passing cleanly over non-champion minions (`champOnly: true`) until colliding with the first enemy champion.
- **Beat 5 — Cooling Aftermath (`700–1650 ms`):** Plasma trench cools from white-crimson through ember orange into dark `#3D0B12` scorch via curl-flowmap alpha erosion while 24 seeded sparks drift upward and `k.light` / `ImpactPostPass` decay to `0.0`.
- **Test Scene Setup:** Place an enemy minion at `600 px` and an enemy champion dummy (marked `spotted` by `W`) at `1800 px`; cast `R` to verify full `450 ms` global warning sightline, `100 ms` snap-narrow hold, clean pass-through over the minion, `5` acoustic shock cones, and `3.2x` HDR champion detonation.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute the following scripted combat sequence in the VFX Practice Ground with deterministic `seed(42)`:
1. **Recon & Spot (`t = 0.0 s`):** Tester stands at `(0, 0)` with an enemy dummy behind cover at `(9.5, 0.0)` and an approaching melee dummy at `(1.5, 0.0)`. Launch `W` (`Scout Drone`) toward `(9.5, 0.0)`; verify `50 ms` rotor spin-up, `12` orbiting micro-lens drones, `650 px` scan frustum, and `spotted` chevron lock-on at `t = 1.1 s`.
2. **Disengage Vault (`t = 1.2 s`):** Cast `E` (`Edge Case`) away from the melee dummy across a thin `150 px` wall; verify `45 ms` heel-kick recoil, wall-phase vault, catenary grapple net, and `1600 ms` slow on the melee dummy.
3. **Charged Pierce (`t = 1.6 s`):** Hold `Q` (`Unit Test`) for `1.2 s`, then release through both dummies; verify tightening vernier-caliper muzzle rings, live range/width scaling, `75 ms` caliper lock click, piercing railgun discharge, and `+20%` `spotted` detonation on Dummy 2.
4. **Basic Attack Weave (`t = 3.0 s`):** Fire 2 `AA` brass needles into Dummy 1; confirm crisp `2150 px/s` rail speed and pass/fail crosshair pops.
5. **Global Finisher (`t = 3.5 s`):** Re-spot Dummy 2 with the still-active `Scout Drone` and cast `R` (`Regression Barrage`); verify `450 ms` crimson sightline, `100 ms` snap-narrow hold, `5` acoustic shock cones, `3.2x` HDR champion impact, and clean `7000 ms` drone fold-down at `t = 7.0 s`.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### Practice Ground Controls & Determinism Hooks
- **Layer Isolation Toggles:** `pose` (`ProcRig` sniper brace + recoil + Fresnel rim), `telegraph` (`telegraph.js` + `gping` sightline), `coreMesh` (caliper rings, rail lance, quad-rotor rig, grapple net, rail-slug + 5 shock cones), `secondary` (`12` micro-lens drones, ribbons, sparks, plasma trench), and `opticalPost` (heat-haze wake, chromatic impact, shockwaves, bloom pulse).
- **Scrubbable Timeline:** Pure parametric `evaluateAt(t)` supporting `0.25x–2.0x` playback and `1/60 s` single-frame stepping across hold-charge progression, global projectile flight, and drone flock orbits.
- **Reproducibility & Capture Hooks:** `seed(n)` governs all drone orbits, spark scatters, and net cord jitter (`Math.random()` banned); `setPausedForScreenshot(true)` holds `R` climax and `Q` lock-in frames live; `setBloomEnabled(false)` verifies crisp `#331D05`/`#FF9800`/`#FF575E` silhouettes without bloom.
- **Reduced Motion (`setReducedMotion(true)`):** Suppresses `R` 3-frame chromatic impact flash, heat-haze wobble, and camera shake (`shake = 0`), preserving full rail silhouettes, acoustic cones, and global warning sightlines.

### Quality Tier Fallback & Hard Budgets
- **Desktop (`high`):** `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` frustum & plasma trench seams), `UnrealBloomPass(0.32, 0.28, 1.06)`, full `ImpactPostPass`, `12` instanced micro-lens drones, VFX draw-call delta `<= 45`, `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** `uHasDepth = 0.0` shader fallback, `impactMode = 'lite'` (shockwave + color wash only), `6` micro-lens drones, `3` shock cones on `R`, VFX draw-call delta `<= 20`, `<= 1` `PointLight`.
- **Low-End (`low`):** Direct `gl.render`, `0` `PointLight`s, crisp unbloomed rail/drone meshes and full `telegraph.js` / `gping` readability preserved.

### Quantitative QA & Theme Gate
- **Zero-Alloc & Zero-Leak:** 100-cast stress test across `AA/Q(quick+full)/W/E/R` returns geometry and texture memory delta to `0`; all `PointLight`s and `ImpactPostPass` uniforms return to `0.0`.
- **NaN-Safe GLSL:** Guarded `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, and `highp float` depth linearization; zero WebGL console warnings.
- **Programmer-Office Theme Check:** Confirm assertion needle (`AA`), vernier-caliper railgun (`Q`), quad-rotor QA camera drone (`W`), boundary-test grapple net (`E`), and orbital regression rail (`R`) read unmistakably as QA engineering tooling with zero generic bows, arrows, or flat glowing rings.
