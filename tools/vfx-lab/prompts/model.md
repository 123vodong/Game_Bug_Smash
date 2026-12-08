# Model (`model`) — Three.js AAA VFX Implementation Brief

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** [`src/three/fx/skills/model.js`](../../../src/three/fx/skills/model.js)

---

## 1. Header & Rig Contract

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `model` / **Model** — *the Data Sorcerer* |
| **Role / Lane** | `Controller` / `mid` |
| **Attack Type / Range** | `ranged` / `480 px` (`4.80` world units at `S = 0.01`) |
| **Primary Palette** | `colorHex: #00d4aa`, `look.palette: [0x00d4aa, 0x005f4b]` |
| **Office Gear & Theme** | `outfit: sweater`, `hat: glasses`, `prop: chart`; geodesic tensor nodes, 3D loss-landscape funnels, regression polygon hulls, binary decision-tree canopies, neural black-hole accretion discs |
| **3D Rig Type** | `GLB` (`Skeleton_Mage`) via `ChampView` (`src/three/units/champions.js`) |

### Unified Bone & Socket Anchor Map

| Socket Name | Rig Binding (`ChampView` GLB) | VFX Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at tip of right-hand `chart`/wand prop (`handslot.r` fallback `(0, 0, 0.55)`) | `AA` geodesic tensor-node release, `Q` loss-funnel target vector, `E` decision-tree seed cast |
| `hand_r` | `handslot.r` bone | Primary cast recoil (`k.recoil`) and orb-spend dispatch origin |
| `hand_l` | `handslot.l` bone | `W` polygon hull weave gesture, `R` gravitational compression brace |
| `chest` | `chest` bone | `kit:orbs:N` (0–3) orbital telemetry center, `W` shrink-wrapped regression hull anchor, `k.pulseRim` Fresnel flash |
| `head` | `head` bone (glasses visor) | Data-prediction gleam during `R` `850 ms` windup |
| `feet` | Root ground plane (`y = 0.04`) | Ground-pinned idle stance, `W` depth-faded base ring |

### Gameplay & Sim Event Contract

- Module exports `atk`, `q`, `w`, `e`, `r`, each declaring `upgraded: true` so `router.js` suppresses legacy `skill-presentation.js`, `signature-layers.js`, and `sprites.cast` overlap while preserving authoritative `telegraph.js` footprints.
- **Resource State (`kit:orbs:N`, `N = 0..3`):** Model accumulates up to `3` orbiting teal geodesic data orbs tracked via `c.buffs` (`parseKitTags(c.buffs).orbs`) in `objects.js`. Every ability spend visually detaches `N` orbiting orbs along curved homing splines into the cast geometry so players can read exact power scaling (`0–3` orbs) instantaneously.
- **Wire Events Consumed:**
  - `atk` (`{ f, t, r: true }`): Ranged geodesic tensor node (`480 px`).
  - `Q` (`Gradient Descent`): `circle` (`sid, slot: 'q', x, y, r: 200 * (1 + 0.08 * orbs), delay: 350`, `range: 850 px`), `hit` (slow `40%` for `1500 ms`; spends `0–3` orbs for `+30%` dmg and `+8%` radius per orb).
  - `W` (`Overfit`): `buff` (`sid, slot: 'w', duration: 3500 ms`, `+15%` MS; spends `1–3` orbs to wrap `1–3` nested shield layers around Model).
  - `E` (`Random Forest`): `obj` (`kind: 'barrier'`, `oid, sid, slot: 'e', x, y, x2, y2, len: 360 * (1 + 0.12 * orbs), thick: 44 px, ms: 3500, orient: 'perp', maxActive: 1`), `cc` (`type: 'root'`, `ms: 700 + 250 * orbs`), `objEnd`. Range `880 px`; spends `0–3` orbs.
  - `R` (`Big Data`): `circle` (`sid, slot: 'r', x, y, r: 340 * (1 + 0.07 * orbs), delay: 850`, `range: 1050 px`), `knock` (`pullInDist: 210 px`), `cc` (`type: 'stun'`, `ms: 250 * orbs`). Spends `1–3` orbs (`+25%` dmg, `+7%` radius, `+250 ms` stun per orb).
- **Persistent Kit Objects (`objects.js` integration):** Orbiting `orbs` (`0–3`) upgrade into rotating faceted teal geodesic icosahedra (`#052620` core + `#00D4AA` wireframe + `#6CFFDA` vertices); `barrier` wall (`3500 ms`) upgrades from a flat curtain into a procedural row of branching binary-decision tree trunks with interlocking solid canopy geometry and `DEPTH_FADE_GLSL` root-floor seams.

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Selective bloom triggers strictly on **Hot Core** (`linear > 1.05`, `UnrealBloomPass` threshold `1.06`).

| Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `AA` | Basic Attack (Ranged) | `Flocking Swarm` | Rotating teal geodesic tensor-node icosahedron trailing 3 tiny gradient weight dots from `RightHand` | `#052620` / `#00D4AA` / `#C8FFF4 (2.1x)` | Ranged 480 px; socket `RightHand` -> target | 35ms tensor spin; crisp teal node pop; fading loss-curve motes |
| `Q` | Gradient Descent (`circle`, spend orbs) | `Gravitational Singularity` | Collapsing teal 3D loss-landscape wireframe funnel that pulls spent orbs into a descending minimum-point implosion | `#042420` / `#00D4AA` / `#D4FFF5 (2.7x)` | Range 850 px, radius 200 px (+8%/orb), delay 350 ms; slow 40% 1500 ms; spend 0-3 orbs | 70ms orb plunge into local minimum; downward contour collapse + crisp radial teal pulse; eroding topographic contour rings |
| `W` | Overfit (`self`, spend orbs) | `Curved Refractive Dome/Wall` | 1 to 3 nested faceted polygon-mesh regression hulls tightly shrink-wrapped around Model with glowing vertex seams | `#082924` / `#6CFFDA` / `#FFFFFF (2.4x)` | Self 3500 ms; +15% MS; spend 1-3 orbs for shield layers | 50ms mesh-snapping click; layered faceted Fresnel barrier + depth-faded base ring; peeling triangle facets on expiry |
| `E` | Random Forest (`place`, barrier, spend orbs) | `Spline Tendrils` | Procedural row of branching teal binary-decision tree trunks sprouting upward into an interlocking solid canopy wall | `#092B1B` / `#2ECC71` / `#B8FFE0 (2.6x)` | Range 880 px; wall len 360 px (+12%/orb), thick 44 px, 3500 ms; root 700 ms (+250 ms/orb) | 60ms root-node crack; progressive `TubeGeometry` branch growth + glowing leaf-node flash; withered wireframe bark dissolve |
| `R` | Big Data (`circle`, pullIn, spend orbs) | `Gravitational Singularity` | Massive void-teal neural black hole surrounded by a tilted accretion disc of orbiting vectorized data shards and Einstein-ring post lensing | `#031A1D` / `#00FFCC` / `#FFFFFF (3.2x)` | Range 1050 px, radius 340 px (+7%/orb), delay 850 ms; pullIn 210 px; stun 250ms/orb; spend 1-3 orbs | 105ms deep gravitational hush; 3-frame lensing crunch + super-bright cyan photon ring burst; drifting weight-matrix ash |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### Ground-Pinned Idle Loop
- **Cycle Period:** `2.6 s` contemplative scholar hover (`evaluateAt(t)`).
- **Root Pinning:** `feet` remains locked to `y = 0.04` with zero foot slip; torso executes a smooth `+/- 2.0%` breathing rise while `0–3` orbiting geodesic data orbs trace a tilted elliptical orbit (`radius 0.68`, `y = 1.05 +/- 0.10`) at `<= 0.88` linear luminance (zero resting bloom).
- **Prop Follow-Through:** Right-hand `chart` prop gently sways `0.2 s` phase-lagged behind chest motion; glasses glint subtly whenever a new orb finishes regenerating (`kit:orbs:N` increment).

### Basic Attack (`AA`) — `atk.upgraded: true`
- **Wind-Up (`0–35 ms`):** `k.recoil(f, 'atk', 0.32)` spins `hand_r`; a miniature teal geodesic icosahedron spools at `weapon_tip` with `k.pulseRim(f, 0x00d4aa, 0.85, 0.16)`.
- **Release & Flight (`speed: 1450 px/s`, `480 px` range):** Launches a rotating teal geodesic tensor-node icosahedron (`#052620` dark facets, `#00D4AA` wireframe ridges, `#C8FFF4 2.1x` inner core) trailed by `3` tiny flocking gradient-weight dots (`InstancedMesh` dots weaving gentle sinusoidal convergence behind the node).
- **Hit Impact (`atk.hit`):** Crisp teal node pop at target `chest` scattering `5` seeded loss-curve motes drifting gently upward (`g = +3.0`) over `260 ms`.
- **Miss / Max-Range Path:** Icosahedron folds flat into a disappearing teal vertex dot and recycles its flocking dot handles.

---

## 4. Per-Skill 5-Beat Choreography

### `Q` — Gradient Descent (`circle`, spend orbs) | Topology: `Gravitational Singularity`
- **Authoritative Contract:** Wire events `circle` (`x, y`, `r: 200 px` base + `+8%` per orb up to `248 px`, `delay: 350 ms`, `range: 850 px`) + `hit` (`40%` slow for `1500 ms`). Authoritative `telegraph.js` radius reflects exact orb-scaled `m.r`.
- **Beat 1 — Anticipation (`0–110 ms`):** `weapon_tip` gestures downward (`k.recoil(sid, 'q', 0.5)`, `k.pulseRim(sid, 0x00d4aa, 1.2, 0.35)`); `0–3` spent geodesic orbs break orbit from Model's `chest` and arc rapidly into the sky above `(x, y)`.
- **Beat 2 — Telegraph (`0–280 ms` of `350 ms` delay):** Alongside `telegraph.js`, a translucent 3D topographic loss-landscape wireframe funnel (`#042420` dark contour mesh + `#00D4AA` stepped elevation rings) spans exact `m.r` (`200–248 px`) with low interior alpha so targets inside remain readable.
- **Beat 3 — Pre-Impact Hold + Climax (`280–350 ms` hold = `70 ms`, climax at exact `t = 350 ms`):** Spent orbs plunge into the funnel's local minimum point and pause for `70 ms` (`holdDip`) as all wireframe contour rings pull downward in tension; at `t = 350 ms`, the funnel implodes into the floor with a `#D4FFF5 (2.7x)` radial teal pulse, `k.impactPost` inward-outward shockwave (`0.20 + 0.04 * orbs`), `k.bloomPulse(0.45, 0.18)`, and pooled `k.light` (`6.0 + orbs`).
- **Beat 4 — Sustained Payload (`350–780 ms`):** Collapsing topographic contour ripples (`createGroundVortexMaterial` + `DEPTH_FADE_GLSL` floor seam) sweep across `m.r`, scaled visibly in density and height by `0–3` spent orbs; slowed enemies carry faint descending teal gradient arrows for `1500 ms`.
- **Beat 5 — Cooling Aftermath (`780–1300 ms`):** Topographic contour rings alpha-erode from outer rim to center via curl noise while tiny teal regression dots float upward; `k.light` decays smoothly to `0.0`.
- **Test Scene Setup:** Cast `Q` at `700 px` with `0` orbs (`r = 200 px`) and again with `3` orbs (`r = 248 px`) over 2 dummies spaced `225 px` from center to verify exact `350 ms` telegraph sync, `70 ms` orb-plunge hold, visible orb-spend transfer, and radius expansion parity.

### `W` — Overfit (`self`, spend orbs) | Topology: `Curved Refractive Dome/Wall`
- **Authoritative Contract:** Wire event `buff` (`sid, slot: 'w', duration: 3500 ms`, `+15%` MS; spends `1–3` orbs for `1–3` stacked shield layers).
- **Beat 1 — Anticipation (`0–35 ms`):** `hand_l` pulls inward (`k.recoil(sid, 'w', 0.35)`, `k.pulseRim(sid, 0x6cffda, 1.25, 0.28)`); `1–3` orbiting orbs collapse rapidly into `chest`.
- **Beat 2 — Telegraph (`35–50 ms`):** Instant-cast compressed triangular polygon-mesh wireframe flashes around `chest` and `feet` with vertex count visibly matching `1`, `2`, or `3` spent orbs.
- **Beat 3 — Pre-Impact Hold + Climax (`50 ms` mesh-snapping click + climax):** Polygon vertices snap taut in a `50 ms` shrink-wrap lock (`holdDip`), then fire a `#FFFFFF (2.4x)` faceted Fresnel flash across every shield layer with a crisp `DEPTH_FADE_GLSL` base contact ring and soft `k.impactPost` teal wash (`0.12`).
- **Beat 4 — Sustained Payload (`100–3500 ms`):** `1` to `3` concentric nested faceted polygon-mesh regression hulls (`createEnergyDomeMaterial`, `#082924` translucent dark fill + `#6CFFDA` glowing wireframe vertex seams + `#FFFFFF` specular edge highlights) tightly shrink-wrap Model, subtly tightening and rotating counter-phase to each other while trailing `+15%` MS teal vector ticks. As incoming damage strips shield layers, outer hulls shatter cleanly one layer at a time.
- **Beat 5 — Cooling Aftermath (`3500–3900 ms` or shield break):** Remaining triangle facets peel outward and dissolve via thresholded alpha erosion; `k.light` returns to `0.0`.
- **Test Scene Setup:** Cast `W` with `1` orb (single loose polygon hull) and with `3` orbs (3 nested faceted hulls); apply staged dummy damage to verify progressive layer peeling and clean `3500 ms` expiry.

### `E` — Random Forest (`place`, barrier, spend orbs) | Topology: `Spline Tendrils`
- **Authoritative Contract:** Wire events `obj` (`kind: 'barrier'`, `x, y, x2, y2`, `len: 360 px` + `+12%` per orb up to `490 px`, `thick: 44 px`, `ms: 3500`, `orient: 'perp'`, `maxActive: 1`), `cc` (`type: 'root'`, `ms: 700 + 250 * orbs` up to `1450 ms`), and `objEnd`. Range `880 px`; spends `0–3` orbs.
- **Beat 1 — Anticipation (`0–45 ms`):** `weapon_tip` plants a binary root-node seed along the aim perpendicular (`k.recoil(sid, 'e', 0.45)`, `k.pulseRim(sid, 0x2ecc71, 1.2, 0.28)`); `0–3` spent orbs arc onto the target line.
- **Beat 2 — Telegraph (`45–105 ms`):** Authoritative `360–490 x 44 px` rectangular footprint (`telegraph.js` parity) splits open with dark `#092B1B` root-node fractures spaced evenly along the perpendicular barrier axis.
- **Beat 3 — Pre-Impact Hold + Climax (`60 ms` root-node crack + climax):** After a `60 ms` underground fracture hold (`holdDip`), `5–8` procedural branching teal binary-decision tree trunks (`TubeGeometry` / pooled spline segments) erupt upward synchronously with a `#B8FFE0 (2.6x)` leaf-node flash, `k.impactPost` soft ground thump (`0.18`), and pooled `k.light` (`6.0`). Overlapping enemies are visibly clamped by glowing emerald decision-branch roots for `700–1450 ms`.
- **Beat 4 — Sustained Payload (`3500 ms` solid barrier):** The procedural decision-tree trunks interlock overhead into an unmistakable impassable geometric canopy wall (`#092B1B` dark bark trunks + `#2ECC71` glowing binary-split branches + `#B8FFE0` terminal leaf-node prisms + `DEPTH_FADE_GLSL` root-floor contact seam). Wall length and tree count scale linearly with `0–3` spent orbs (`5` trunks at `0` orbs up to `8` trunks at `3` orbs).
- **Beat 5 — Cooling Aftermath (final `420 ms` / `objEnd`):** Leaf nodes wink out first, followed by withered wireframe bark dissolving downward into `#092B1B` floor dust; `k.light` returns cleanly to `0.0`.
- **Test Scene Setup:** Cast `E` perpendicular to a lane with `0` orbs (`360 px`, `700 ms` root) and `3` orbs (`490 px`, `1450 ms` root) overlapping a moving enemy dummy to verify path-blocking readability, root-branch lock duration, and exact orb-scaled wall span.

### `R` — Big Data (`circle`, pullIn, spend orbs) | Topology: `Gravitational Singularity`
- **Authoritative Contract:** Wire events `circle` (`x, y`, `r: 340 px` + `+7%` per orb up to `411 px`, `delay: 850 ms`, `range: 1050 px`), `knock` (`pullInDist: 210 px`), and `cc` (`type: 'stun'`, `ms: 250 * orbs` up to `750 ms`). Spends `1–3` orbs (`+25%` dmg, `+7%` radius, `+250 ms` stun per orb). Authoritative `m.r` matches `telegraph.js`.
- **Beat 1 — Anticipation (`0–240 ms`):** Model levitates slightly while drawing both `hand_r` and `hand_l` into a sphere-crushing gesture (`k.recoil(sid, 'r', 0.9)`, `k.pulseRim(sid, 0x00ffcc, 1.75, 0.85)`); `1–3` orbiting geodesic orbs streak along converging spirals into `(x, y)` to seed the event horizon.
- **Beat 2 — Telegraph (`0–745 ms` of `850 ms` delay):** Alongside `telegraph.js`, a massive void-teal neural black hole (`#031A1D` dark event horizon sphere) expands overhead at `(x, y)` encircled by a tilted accretion disc of `40` orbiting vectorized data shards (`InstancedMesh`) spiraling progressively inward across exact `m.r` (`340–411 px`), keeping interior floor alpha low so victim positions stay clear.
- **Beat 3 — Pre-Impact Hold + Climax (`745–850 ms` hold = `105 ms`, climax at exact `t = 850 ms`):** At `745 ms`, all `40` orbiting data shards and the tilted accretion disc freeze and compress inward for `105 ms` of deep gravitational hush (`holdDip`). At exact `t = 850 ms`, the singularity detonates in a 3-frame lensing crunch (`k.impactPost` Einstein-ring gravitational lensing `0.48` + radial shockwave `0.40`, clamped off under `reducedMotion`), unleashing a super-bright cyan-white photon ring burst (`#FFFFFF 3.2x`), `k.bloomPulse(0.55, 0.30)`, `k.shake(0.24)`, and pooled `k.light` (`12.0`) synchronized to the `210 px` inward pull (`knock`) and `250–750 ms` stun.
- **Beat 4 — Sustained Payload (`850–1550 ms`):** The compressed `#031A1D` void core throbs briefly above a swirling `#00FFCC` photon vortex floor (`createGroundVortexMaterial` + `DEPTH_FADE_GLSL` seam) while stunned enemies show teal matrix-lock orbits around `head`.
- **Beat 5 — Cooling Aftermath (`1550–2450 ms`):** Event horizon pinches shut to zero radius; the accretion ring alpha-erodes via 2-phase curl flowmap noise into drifting teal weight-matrix ash while `k.light` and `ImpactPostPass` return strictly to `0.0`.
- **Test Scene Setup:** Place 3 dummies inside `340–411 px` and 1 outside at `440 px`; cast `R` with `1` orb (`r = 364 px`, `250 ms` stun) and with `3` orbs (`r = 411 px`, `750 ms` stun) to verify `850 ms` telegraph parity, `105 ms` gravitational hush, `210 px` inward pull timing, and Einstein-ring post lensing.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute the following orb-economy combat sequence in the VFX Practice Ground with deterministic `seed(42)`:
1. **Orb Stockpile Check (`t = 0.0 s`):** Model starts at `(0, 0)` with `kit:orbs:3` (3 orbiting teal geodesic icosahedra visible around `chest`) facing 3 dummies clustered near `(7.5, 0.0)`.
2. **3-Orb Singularity Opener (`t = 0.2 s`):** Cast `R` (`Big Data`) spending all `3` orbs; verify all 3 orbs break orbit into `(7.5, 0.0)`, `850 ms` tilted accretion disc telegraph (`r = 411 px`), `105 ms` hush at `t = 0.945 s`, `3.2x` Einstein-ring crunch at `t = 1.05 s`, `210 px` inward pull, and `750 ms` stun.
3. **0-Orb Follow-Up Wall (`t = 1.2 s`):** Immediately cast `E` (`Random Forest`) with `0` orbs across the clustered dummies; verify `360 px` `5`-trunk binary decision-tree canopy growth (`60 ms` crack) and `700 ms` root.
4. **Orb Regen + Weave (`t = 1.6 s`):** Fire `AA` tensor nodes while 2 orbs regenerate (`kit:orbs:2`).
5. **2-Orb Overfit Shield (`t = 2.4 s`):** Cast `W` (`Overfit`) spending `2` orbs; verify 2 orbs snap into `chest`, forming 2 nested faceted regression hulls (`3500 ms`) with `DEPTH_FADE_GLSL` base ring.
6. **1-Orb Gradient Descent (`t = 3.2 s`):** Once 1 orb regenerates, cast `Q` (`Gradient Descent`) onto the dummies; verify single-orb plunge into the `216 px` loss-landscape funnel (`350 ms` delay, `70 ms` hold), clean floor contour erosion, and full teardown of `E` forest wall at `t = 4.7 s`.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### Practice Ground Controls & Determinism Hooks
- **Layer Isolation Toggles:** `pose` (`Skeleton_Mage` GLB + recoil + Fresnel rim), `telegraph` (`telegraph.js` orb-scaled circles/barrier), `coreMesh` (orbiting orbs, loss funnel, polygon hulls, decision trees, black hole + accretion disc), `secondary` (weight dots, contour ripples, leaf prisms, `40` orbiting data shards, ash), and `opticalPost` (Einstein lensing, shockwaves, teal washes, bloom pulse).
- **Orb Count Override Control:** Practice Ground toggle `setOrbs(0|1|2|3)` to inspect exact orb-scaling visuals on `Q`, `W`, `E`, and `R` on demand without waiting for passive regeneration.
- **Scrubbable Timeline:** Pure parametric `evaluateAt(t)` supporting `0.25x–2.0x` playback and `1/60 s` single-frame stepping across the `850 ms` `Big Data` windup, `105 ms` gravitational hush, and procedural `TubeGeometry` tree growth.
- **Reproducibility & Capture Hooks:** `seed(n)` governs all decision-tree branch angles, accretion shard orbits, and ash drift (`Math.random()` banned); `setPausedForScreenshot(true)` holds `R` Einstein-lensing climax live; `setBloomEnabled(false)` verifies crisp dark-teal `#031A1D`/`#092B1B` contrast against `#00D4AA`/`#2ECC71`/`#00FFCC` without bloom.
- **Reduced Motion (`setReducedMotion(true)`):** Suppresses `R` Einstein-ring gravitational lensing distortion, 3-frame crunch flash, and camera shake (`shake = 0`), while preserving the tilted accretion disc, photon ring, loss funnel, and `telegraph.js` boundaries.

### Quality Tier Fallback & Hard Budgets
- **Desktop (`high`):** `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` seams on loss funnel, hulls, trees, and singularity vortex), `UnrealBloomPass(0.32, 0.28, 1.06)`, full `ImpactPostPass` (Einstein lensing active), `40` accretion shards, VFX draw-call delta `<= 45`, `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** `uHasDepth = 0.0` shader fallback, `impactMode = 'lite'` (shockwave + cyan color wash only; lensing bypassed), `20` accretion shards, simplified `4`-segment tree branches, VFX draw-call delta `<= 20`, `<= 1` `PointLight`.
- **Low-End (`low`):** Direct `gl.render`, `0` `PointLight`s, crisp unbloomed funnel, hulls, tree barrier, and black-hole silhouettes preserved.

### Quantitative QA & Theme Gate
- **Zero-Alloc & Zero-Leak:** 100-cast stress test across `AA/Q/W/E/R` (varying `0–3` orbs) returns geometry and texture memory delta to `0`; all `PointLight`s and `ImpactPostPass` uniforms return to `0.0`.
- **NaN-Safe GLSL:** Guarded `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, and `highp float` singularity/depth shaders; zero WebGL console warnings.
- **Programmer-Office Theme Check:** Confirm geodesic tensor nodes (`AA`), 3D loss-landscape funnel (`Q`), overfitted polygon regression hulls (`W`), binary decision-tree forest barrier (`E`), and vectorized neural black hole (`R`) read unmistakably as data-science/ML tooling with zero generic arcane magic circles or fantasy trees.
