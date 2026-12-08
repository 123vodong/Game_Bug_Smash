# Pixel (`pixel`) — Three.js AAA VFX Implementation Brief

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** [`src/three/fx/skills/pixel.js`](../../../src/three/fx/skills/pixel.js)

---

## 1. Header & Rig Contract

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `pixel` / **Pixel** — *the Frontend Wizard* |
| **Role / Lane** | `Mage` / `mid` |
| **Attack Type / Range** | `ranged` / `460 px` (`4.60` world units at `S = 0.01`) |
| **Primary Palette** | `colorHex: #39c2ff`, `look.palette: [0x39c2ff, 0xff4fa3]` |
| **Office Gear & Theme** | `outfit: turtleneck`, `hat: beret`, `prop: stylus`; CSS grid calipers, DOM/JSX refactoring beams, bounding-box cursors, `Ctrl+Z` scrub timelines |
| **3D Rig Type** | `GLB` (`Mage`, `1H_Wand`, `Spellbook`) via `ChampView` (`src/three/units/champions.js`) |

### Unified Bone & Socket Anchor Map

| Socket Name | Rig Binding (`ChampView` GLB) | VFX Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at tip of `1H_Wand` / stylus prop (`handslot.r` fallback `(0, 0, 0.55)`) | `AA` cursor shard launch, `Q` caliper sightline, `W` flexbox beam origin, `R` JSX rail muzzle |
| `hand_r` | `handslot.r` bone | Beat 1 anticipation charge core and `k.recoil` stylus pull-back |
| `hand_l` | `handslot.l` bone (`Spellbook` / spec sheet grip) | `E` Ctrl+Z undo dial pivot, `R` secondary framing gesture |
| `chest` | `chest` bone | Reactive Fresnel rim pulse (`k.pulseRim`), `E` ghost ribbon tether |
| `head` | `head` bone | `E` cleanse shimmer, `Glitch` mark target anchor |
| `feet` | Root ground plane (`y = 0.04`) | Ground-pinned idle anchor, `E` scrub timeline dial, `R` lane scorch origin |

### Gameplay & Sim Event Contract

- Module exports `atk`, `q`, `w`, `e`, `r`, each declaring `upgraded: true` so `router.js` suppresses legacy `skill-presentation.js`, `signature-layers.js`, and `sprites.cast` overlap while preserving authoritative `telegraph.js` footprints.
- **Wire Events Consumed:**
  - `atk` (`{ f, t, r: true }`): Ranged basic attack projectile (`460 px`).
  - `Q` (`Laser Fence`): `obj` (`kind: 'wall'`, `oid, sid, slot: 'q', x, y, x2, y2, thick: 46, ms: 4000`), `hit` (rehit every `700 ms`, applies `glitch` mark for `5000 ms`, slow `30%` for `800 ms`), `objEnd` (`oid`).
  - `W` (`Flexbox Orbs`): `tgt` (`sid, slot: 'w', x0, y0, x1, y1, tid`) + `zap` (`x0, y0, x1, y1`) for up to `2` chain bounces within `360 px` (`0.8` decay); detonates `glitch` mark (`+30%` true damage).
  - `E` (`Ctrl+Z`): `rewind` (`sid, slot: 'e', list: [{ x0, y0, x1, y1 }]` or `x, y`); `3000 ms` position lookback, cleanses stun/root/slow.
  - `R` (`Framework Rewrite`): `area` (`sid, slot: 'r', shape: 'line', x, y, a, len: 1050, w: 170, delay: 700`), `hit`; detonates `glitch` mark (`+25%` true damage).
- **Persistent Kit Objects (`objects.js` integration):** `wall` object (`maxActive: 1`) upgrades its vertical curtain and end posts to consume `vfx-kit` `depthShared` (`DEPTH_FADE_GLSL` floor seam); `glitch` mark renders a crisp CSS bounding-box glitch reticle above marked enemies (`5000 ms`).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Selective bloom triggers strictly on **Hot Core** (`linear > 1.05`, `UnrealBloomPass` threshold `1.06`).

| Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `AA` | Basic Attack (Ranged) | `Linear Rail` | Rotating 3D CSS bounding-box cursor shard with twin magenta pixel-snapping whiskers from `RightHand` wand tip | `#0A2438` / `#39C2FF` / `#E0FAFF (2.1x)` | Ranged 460 px; socket `RightHand` -> target chest | 35ms stylus pullback; crisp cyan hit-snap square; 4 disintegrating 8-bit voxels |
| `Q` | Laser Fence (`place`, drag) | `Orthogonal Cage` | Twin vertical drafting caliper pylons spanning 3 stacked CSS laser grid-lines with draggable tick-mark rulers | `#102038` / `#39C2FF` / `#FFE6F4 (2.5x)` | Range 700 px; wall len 520 px, thick 46 px, 4000 ms, rehit 700 ms; Glitch mark 5000 ms | 65ms pylon drop-lock; 2-frame magenta ruler snap + laser ignition; fading chalk blueprint seam |
| `W` | Flexbox Orbs (`target`, chain) | `Stepped Fractal Arcs` | Snapping 3D CSS container-box nodes linked by stepped right-angle flexbox alignment rails bouncing across 3 targets | `#1D123D` / `#7EC8FF` / `#FFF0FA (2.6x)` | Range 620 px; 2 bounces within 360 px; +30% Glitch detonate | 55ms layout collapse dip; 24fps stepped container-snap arc jump + chromatic glitch frame; vanishing dotted flex-guides |
| `E` | Ctrl+Z (`rewind`) | `Gravitational Singularity` | Counter-clockwise 3D scrub-timeline dial shrinking into an undo keycap aperture while spooling an inverted ghost ribbon back 3s | `#161B2E` / `#B084FF` / `#FFFFFF (2.8x)` | Self rewind 3000 ms lookback; cleanses stun/root/slow | 60ms time-freeze shutter; inverted shutter flash + timeline reel snap; floating Ctrl+Z ghost keyframes dissolving |
| `R` | Framework Rewrite (`line`) | `Linear Rail` | Collimated full-lane DOM refactoring beam framed by scrolling angled JSX chevron accelerator gates that bulldoze the lane | `#2B0D2C` / `#FF4FA3` / `#E6FBFF (3.0x)` | Range 1050 px, width 170 px, delay 700 ms; +25% Glitch detonate | 95ms wireframe lock-in silence; 3-frame high-contrast blueprint invert + lane shockwave; charred grid-tile scorch with rising magenta syntax embers |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### Ground-Pinned Idle Loop
- **Cycle Period:** `2.4 s` deterministic sine loop (`evaluateAt(t)`).
- **Root Pinning:** `feet` remains locked to `y = 0.04` with zero horizontal foot drift; torso applies subtle `+/- 2.5%` vertical squash-and-stretch breathing.
- **Prop Follow-Through:** `1H_Wand` (stylus) traces a tight figure-eight micro-hover (`0.04` world units) with a faint resting cyan cursor dot (`0.75` linear — below `1.06` bloom threshold, zero resting bloom); `Spellbook` in `hand_l` bobs `0.15 s` phase-lagged behind chest breath.

### Basic Attack (`AA`) — `atk.upgraded: true`
- **Wind-Up (`0–35 ms`):** `k.recoil(f, 'atk', 0.35)` snaps the stylus wrist back; a tight `#39C2FF` bounding-box reticle converges on `weapon_tip` (`hand_r` fallback) with `k.pulseRim(f, 0x39c2ff, 0.85, 0.16)`.
- **Release & Flight (`speed: 1650 px/s`, `460 px` range):** Spawns a pooled rotating 3D CSS bounding-box cursor shard (`#0A2438` chamfered backing frame, `#39C2FF` edge bevels, `#E0FAFF` `2.1x` HDR core cross) flanked by twin `#FF4FA3` pixel-snapping whiskers rendered via a 6-point `createRibbonTrail`.
- **Hit Impact (`atk.hit`):** Snaps a crisp `#E0FAFF` square alignment bracket around target `chest` for `90 ms`, fires `4` seeded disintegrating 8-bit voxel shards (`createShardGeometry` instanced pool) with `#39C2FF`/`#FF4FA3` alternation, and fades within `240 ms`.
- **Miss / Max-Range Path:** If target dies or vanishes mid-flight, the cursor shard collapses cleanly into a `4`-pixel horizontal scanline blink and recycles its trail handle with zero lingering light or geometry.

---

## 4. Per-Skill 5-Beat Choreography

### `Q` — Laser Fence (`place`, drag) | Topology: `Orthogonal Cage`
- **Authoritative Contract:** Wire event `obj` (`kind: 'wall'`, `x, y, x2, y2`, `len <= 520 px`, `thick: 46 px`, `ms: 4000`, `rehitMs: 700`) + `hit` + `objEnd`. `telegraph.js` ground footprint remains aligned to exact `(x, y) -> (x2, y2)` segment width `46 px`.
- **Beat 1 — Anticipation (`0–55 ms`):** Stylus sweeps laterally from `weapon_tip` with `k.pulseRim(sid, 0x39c2ff, 1.1, 0.25)`; dual drafting-caliper target ticks snap at `(x, y)` and `(x2, y2)`.
- **Beat 2 — Telegraph (`55–120 ms`):** Crisp blueprint ruler ticks (`createSdfSigilMaterial`) connect the two drag endpoints across exact `46 px` width while twin dark-slate caliper pylons (`#102038`) descend vertically.
- **Beat 3 — Pre-Impact Hold + Climax (`120–185 ms` hold = `65 ms`, climax `185–235 ms`):** Both pylons lock onto the floor with a `65 ms` stillness clamp (`holdDip`), then snap with a 2-frame `#FFE6F4 (2.5x)` magenta ruler flash, igniting 3 stacked horizontal CSS laser beams; `k.impactPost` fires a tight `0.18` radial shockwave along the midpoint and `k.light` peaks briefly at `4.5` intensity.
- **Beat 4 — Sustained Payload (`235–3650 ms`):** Twin vertical caliper pylons span 3 stacked `#39C2FF` laser grid-lines (`createVolumetricBeamMaterial`) plus a translucent blueprint curtain (`createEnergyRibbonMaterial` with curl-flowmap tick scroll and `DEPTH_FADE_GLSL` floor contact seam at `uHasDepth = 1.0`). Each enemy crossing (`hit`, `700 ms` rehit) flashes the crossed segment `#FFE6F4 (2.5x)` and stamps a rotating 3D CSS `Glitch` bounding-box tag above the victim for `5000 ms`.
- **Beat 5 — Cooling Aftermath (`3650–4000 ms` / `objEnd`):** Laser lines step-shut from top to bottom, alpha-eroding into a fading chalk-blue blueprint seam on the floor while pylons retract downward; `k.light` decays monotonically to `0.0`.
- **Test Scene Setup:** Place one stationary dummy perpendicular to the `520 px` drag span and one moving dummy patrolling across the wall at `0.8 s` intervals to verify initial drop, `700 ms` rehit flash, `Glitch` mark application, and clean `4000 ms` dissolve.

### `W` — Flexbox Orbs (`target`, chain) | Topology: `Stepped Fractal Arcs`
- **Authoritative Contract:** Wire events `tgt` (`x0, y0, x1, y1, tid`) and `zap` (`x0, y0, x1, y1`) for up to `2` chain bounces (`range: 620 px`, bounce `360 px`, `decay: 0.8`). Detonates `glitch` mark (`+30%` true damage).
- **Beat 1 — Anticipation (`0–45 ms`):** `weapon_tip` spawns a compact 3D `#1D123D` flex-container cube outlined in `#7EC8FF`; `k.recoil(sid, 'w', 0.45)` and `k.pulseRim(sid, 0x7ec8ff, 1.2, 0.22)`.
- **Beat 2 — Telegraph (`45–80 ms`):** Instant-cast compressed dashed flexbox alignment guide (`flex-direction` rail) flashes from `weapon_tip` to primary target `chest`.
- **Beat 3 — Pre-Impact Hold + Climax (`55 ms` layout-collapse dip compressed over arrival, 2-frame climax):** Target container frame compresses inward for `55 ms`, then snaps outward at `24 fps` quantized stepped right-angle lightning rails (`createLightningStrip`, `#FFF0FA 2.6x` core) jumping to Bounce 1 and Bounce 2. When detonating a `Glitch` mark, `k.impactPost` adds a brief `2`-frame chromatic glitch wash (clamped off under `reducedMotion`) and `+30%` HDR magenta pop (`#FF4FA3` / `#FFF0FA`).
- **Beat 4 — Sustained Payload (`140–420 ms`):** Each hit target briefly carries a 3D nested CSS container-box wireframe (`#1D123D` dark corners + `#7EC8FF` alignment brackets) linked by decaying 90-degree stepped flex rails.
- **Beat 5 — Cooling Aftermath (`420–780 ms`):** Dotted flex-guide rails erode segment-by-segment via alpha threshold dissolve while 6 seeded pixel shards drift downward; point light returns to `0.0`.
- **Test Scene Setup:** Place 3 dummies in a `300 px` triangle (`<= 360 px` bounce radius), mark Dummy 2 with `Q` (`Glitch`), and fire `W` on Dummy 1 to confirm 2-hop orthogonal rail chaining plus amplified `Glitch` detonation burst on Dummy 2. Also test isolated single-dummy cast (0 bounces).

### `E` — Ctrl+Z (`rewind`) | Topology: `Gravitational Singularity`
- **Authoritative Contract:** Wire event `rewind` (`list: [{ x0, y0, x1, y1 }]` or `x, y`); `3000 ms` lookback position rewind + stun/root/slow cleanse.
- **Beat 1 — Anticipation (`0–35 ms`):** `hand_l` raises as a glowing `Ctrl+Z` undo keycap frame (`#161B2E` base, `#B084FF` bevel) appears around `chest`; `k.pulseRim(sid, 0xb084ff, 1.35, 0.35)`.
- **Beat 2 — Telegraph (`35–60 ms`):** Counter-clockwise 3D scrub-timeline dial (`createPolarRingGeometry` with notched frame ticks) blooms around `feet` at `(x0, y0)` and echoes at destination `(x1, y1)`.
- **Beat 3 — Pre-Impact Hold + Climax (`60 ms` time-freeze shutter + 2-frame climax):** Dial collapses inward for `60 ms` into the keycap aperture (`holdDip`), then triggers an inverted white-violet shutter flash (`#FFFFFF 2.8x`), `k.impactPost` brief radial lens contraction centered on `(x1, y1)`, and a crisp cleanse ring stripping CC visual clutter.
- **Beat 4 — Sustained Payload (`120–560 ms`):** An inverted holographic timeline ribbon (`createEnergyRibbonMaterial`) spools backward from `(x0, y0)` to `(x1, y1)` carrying 4 translucent keyframe wireframe silhouettes of Pixel snapping cleanly into the destination pose, grounded by a `DEPTH_FADE_GLSL` floor rim.
- **Beat 5 — Cooling Aftermath (`560–1050 ms`):** Floating `Ctrl+Z` ghost keyframes alpha-erode from newest to oldest while tiny violet timestamp ticks drift upward and extinguish; `k.light` decays to `0.0`.
- **Test Scene Setup:** Walk Pixel `450 px` along an L-shaped path over `3.0 s`, apply a `slow` or `stun` debuff, then fire `E` to verify exact `(x0, y0) -> (x1, y1)` ghost ribbon spooling, cleanse feedback, and zero-distance fallback when stationary for `3 s`.

### `R` — Framework Rewrite (`line`) | Topology: `Linear Rail`
- **Authoritative Contract:** Wire event `area` (`shape: 'line'`, `x, y, a`, `len: 1050 px`, `w: 170 px`, `delay: 700 ms`) + `hit`; detonates `glitch` mark (`+25%` true damage). Authoritative `telegraph.js` rectangle (`1050 x 170 px`) remains fully unobstructed throughout the `700 ms` windup.
- **Beat 1 — Anticipation (`0–220 ms`):** Pixel braces both hands (`weapon_tip` + `hand_l`) forward; `k.recoil(sid, 'r', 0.85)` pulls torso back while `#FF4FA3` syntax brackets orbit `weapon_tip` and `k.pulseRim(sid, 0xff4fa3, 1.6, 0.7)`.
- **Beat 2 — Telegraph (`0–605 ms`):** Alongside `telegraph.js`, 6 angled JSX chevron accelerator gates (`< />` beveled 3D frames in `#2B0D2C` / `#FF4FA3`) erect sequentially down the `1050 x 170 px` corridor, scanning a wireframe DOM grid across the lane floor with low interior alpha (`<= 0.25`) so unit silhouettes remain crystal clear.
- **Beat 3 — Pre-Impact Hold + Climax (`605–700 ms` hold = `95 ms`, climax at exact `t = 700 ms`):** At `605 ms`, all chevron gates snap inward in `95 ms` wireframe lock-in silence (`holdDip`), compressing the lane into a hairline cyan laser; at `t = 700 ms`, the collimated DOM refactoring beam detonates down the full `1050 px` lane with a 3-frame high-contrast blueprint invert (`k.impactPost` shockwave + chromatic pulse, `k.bloomPulse(0.55, 0.24)`), `#E6FBFF (3.0x)` core beam, and `k.light` peak `10.0`. `Glitch`-marked targets erupt with secondary magenta syntax-detonation cubes.
- **Beat 4 — Sustained Payload (`700–1280 ms`):** Multi-layered `createVolumetricBeamMaterial` rail (`#2B0D2C` dark outer containment trench + `#FF4FA3` scrolling JSX chevron energy ribbons + `#E6FBFF 3.0x` hot inner beam + `DEPTH_FADE_GLSL` floor burn contact seam) bulldozes forward through the accelerator gates with 32 instanced refactoring debris cubes.
- **Beat 5 — Cooling Aftermath (`1280–2150 ms`):** Beam width collapses to `0`, revealing a charred cyan-magenta grid-tile floor scorch eroded by 2-phase curl noise while seeded magenta syntax embers rise lazily and `k.light` / `ImpactPostPass` uniforms return cleanly to `0.0`.
- **Test Scene Setup:** Place 3 dummies staggered along the `1050 px` lane (`250 px`, `650 px`, `980 px`), mark the middle dummy with `Q` (`Glitch`), and cast `R` to verify exact `700 ms` telegraph sync, `95 ms` pre-impact lock-in, `170 px` edge fairness, and amplified `Glitch` detonation.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute the following scripted combat sequence in the VFX Practice Ground with deterministic `seed(42)`:
1. **Setup (`t = 0.0 s`):** Pixel stands at `(0, 0)` facing 3 enemy dummies positioned at `(3.2, 0.0)`, `(4.8, 1.4)`, and `(7.5, 0.0)` world units (`S = 0.01`).
2. **Zone & Mark (`t = 0.2 s`):** Cast `Q` (`Laser Fence`) dragging a `520 px` wall across Dummy 1's patrol line; verify pylon drop, `65 ms` lock-in, laser ignition, and `Glitch` mark application when Dummy 1 crosses (`t = 0.6 s`).
3. **Weave & Chain Detonate (`t = 1.0 s`):** Fire `AA` into Dummy 1, then immediately cast `W` (`Flexbox Orbs`) on Dummy 1; verify stepped right-angle chain bounces to Dummy 2 and Dummy 3, `Glitch` mark consumption (`+30%` detonate flash) on Dummy 1, and clean mark clearance in `objects.js`.
4. **Reposition & Re-Mark (`t = 2.0 s`):** Move Pixel `350 px` laterally while Dummy 2 crosses the active `Laser Fence` (`rehitMs: 700 ms`) to gain a fresh `Glitch` mark.
5. **Ultimate Climax (`t = 2.5 s`):** Cast `R` (`Framework Rewrite`) down the corridor covering Dummies 1–3; verify `700 ms` telegraph parity, `95 ms` wireframe silence, `3.0x` HDR beam climax, and `Glitch` detonation on Dummy 2.
6. **Emergency Rewind (`t = 3.8 s`):** Apply a test `slow` CC, then cast `E` (`Ctrl+Z`); verify `60 ms` freeze shutter, `3 s` lookback ribbon back toward `(0, 0)`, CC cleanse, and simultaneous clean fade of `Laser Fence` at `t = 4.2 s` with zero lingering objects or lights.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### Practice Ground Controls & Determinism Hooks
- **Layer Isolation Toggles:** `pose` (rig + `k.recoil` / `k.pulseRim`), `telegraph` (`telegraph.js` baseline), `coreMesh` (pylons, beams, wireframe cages, undo dial), `secondary` (ribbons, stepped arcs, instanced voxels/embers), and `opticalPost` (`ImpactPostPass` + bloom pulse).
- **Scrubbable Timeline:** Every active Pixel effect registers via `k.spawnEffect` with pure parametric `evaluateAt(t)` supporting `0.25x–2.0x` playback and exact `1/60 s` single-frame stepping with zero Euler drift.
- **Reproducibility & Capture Hooks:** `seed(n)` drives all voxel scatter and arc jitter (`Math.random()` banned); `setPausedForScreenshot(true)` freezes VFX age while keeping `depthTarget` and `composer.render()` live; `setBloomEnabled(false)` verifies crisp `#0A2438`/`#39C2FF`/`#FF4FA3` silhouette readability without bloom.
- **Reduced Motion (`setReducedMotion(true)`):** Forces `uImpactFrame = 0`, disables `W`/`R` chromatic invert and camera shake (`shake = 0`), while retaining all 3D meshes, `50–110 ms` hold envelopes, telegraphs, and gentle color washes.

### Quality Tier Fallback & Hard Budgets
- **Desktop (`high`):** `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` floor contact seams active), `UnrealBloomPass(0.32, 0.28, 1.06)`, full `ImpactPostPass`, VFX draw-call delta `<= 45`, `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** `uHasDepth = 0.0` shader fallback (soft geometric rim fade), `impactMode = 'lite'` (shockwave + color wash only), reduced voxel instance count (`50%`), VFX draw-call delta `<= 20`, `<= 1` `PointLight`.
- **Low-End (`low`):** Direct `gl.render` (`composer` and `ImpactPostPass` bypassed), `0` `PointLight`s, crisp unbloomed 3D core silhouettes and `telegraph.js` preserved.

### Quantitative QA & Theme Gate
- **Zero-Alloc & Zero-Leak:** 100-cast stress test across `AA/Q/W/E/R` returns `renderer.info.memory.geometries` and `textures` delta to exact `0`; all `PointLight`s and `ImpactPostPass` uniforms return to `0.0`.
- **NaN-Safe GLSL:** Zero unguarded `pow()` or `normalize()` calls; non-zero canvas luminance across all climax frames with zero WebGL console warnings.
- **Programmer-Office Theme Check:** Confirm bounding-box cursor (`AA`), drafting caliper ruler fence (`Q`), CSS flexbox containers (`W`), `Ctrl+Z` undo scrub dial (`E`), and JSX `< />` refactoring beam (`R`) read unmistakably as frontend engineering tooling with zero generic arcane runes or flat glowing rings.
