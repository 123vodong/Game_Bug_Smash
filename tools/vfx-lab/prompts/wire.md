# Three.js AAA VFX Champion Brief: Wire (`wire`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
- **Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)
- **Target Module:** [`src/three/fx/skills/wire.js`](../../../src/three/fx/skills/wire.js)
- **Authoritative Data:** `shared/moba/champions.js` (`CHAMPIONS.wire`), `src/three/units/champions.js` (`LOOK.wire`)

---

## 1. Header & Rig Contract

### 1.1 Champion Identity & Authoritative Simulation Contract
- **ID / Name / Title:** `wire` / **Wire** — *the UX Designer*
- **Role / Lane:** Mage / Mid
- **Blurb:** "Makes it look good, then makes you look like a placeholder."
- **Attack Type / Range:** Ranged (`470 px`, `4.70 m` at world scale `S = 0.01`)
- **Base Stats (`shared/moba/champions.js`):** HP `515` (+86/lvl), Mana `430` (+43/lvl), AD `46` (+2.9/lvl), AP `0`, Armor `20` (+3.4/lvl), MR `30` (+1.2/lvl), AS `0.63` (+0.01/lvl), MS `330`
- **Kit Mechanics:** Precision UX vector control mage with two drag-aimed vector constructs (**W `Auto Layout`** `500 px` guide accelerating allies `+30% MS` for `1s` and slowing enemies `35%` for `800 ms`; **R `Final Mockup`** `700x300 px` dragged artboard monolith), **Q `Sketch`** applying a `4000 ms` `sketch` wireframe mark, and dual wireframe polymorph CC (**E `Lo-Fi Filter`** `900 ms` poly, **R `Final Mockup`** `1300 ms` poly).
- **Authoritative Palette Reference:** Primary `#35E0C0` (`0x35e0c0`), Secondary `#FFFFFF` (`0xffffff`); Flair `c2: 0xffffff`, `g: 0`, `sz: 0.9`, `head: SH.HEX`; `ATK_STYLE.wire = { head: SH.HEX, speed: 1700, size: 0.24, tLen: 2.4, tW: 0.8, spin: 4, hitCol: 0x35e0c0, hitSh: SH.HEX }`.

### 1.2 3D Rig & Unified Socket Anchor Map
- **3D Rig Type:** KayKit GLB (`LOOK.wire = ['Mage', '1H_Wand', null]`, `SIZE_K.wire = [1.0, 0.92]`, `WEAPON_STYLE.wire = 'channel'`)
- **Office Gear (`look`):** Minimalist designer `turtleneck`, `hat: glasses`, offhand/prop `tablet`, paired with KayKit `Mage` `1H_Wand` styled as a sleek mint-white digital vector stylus on `handslot.r`.
- **Standard 6-Socket Anchor Contract (`units.getSocketWorldPos` / `units.getSocketBasis`):**

| Socket Name | Rig Node / Local Offset | Primary VFX Attachment Role |
| --- | --- | --- |
| `weapon_tip` | Stylus nib tip on mounted `1H_Wand` (`propMesh` max-Z tip, fallback `handslot.r` `(0, 0, 0.55)`) | AA Bezier-pen handle dart muzzle, Q vector-ink spline origin, W/R drag cursor beam |
| `hand_r` | KayKit GLB `handslot.r` | Precision stylus drag flick, E wireframe snap gesture |
| `hand_l` | KayKit GLB `handslot.l` | Drawing tablet support plane, R artboard framing brace |
| `chest` | KayKit GLB `chest` | Reactive Fresnel rim pulse (`units.pulseRim`), W ally haste chevron pass-through |
| `head` | KayKit GLB `head` | Wireframe polymorph placeholder cube centering on victims, glasses specular tick |
| `feet` | GLB root ground contact (`y = 0.04`) | Authoritative `telegraph.js` circle/line/guide base plane, `DEPTH_FADE_GLSL` artboard seam |

### 1.3 Gameplay & Sim Event Contract (`m.k` Wire Fields)
- **`atk` / `hit`:** Ranged basic attack (`speed: 1700`, `470 px` range) emitting Bezier-pen handle darts from `weapon_tip` to target `chest`.
- **`proj` (Q `Sketch`):** `{ k: 'proj', sid, slot: 'q', x, y, dx, dy, speed: 1800, range: 850, width: 70, color: 0x35e0c0 }` — `wire.js` `q.cast(k, m)` / `q.land(k, m, x, y)` draws the hand-drawn turquoise vector-ink spline and stamps a loose `4000 ms` `sketch` wireframe outline around hit champions (`upgraded: true`).
- **`obj` / `objEnd` (W `Auto Layout`):** `{ k: 'obj', oid, sid, slot: 'w', kind: 'guide', x, y, x2, y2, thick: 40, ms: 5000, color: 0x7ef0dc }` — `objects.js` owns the persistent `5000 ms` drag-placed guide object (`len <= 500 px`, `rehitMs: 500 ms`); `wire.js` `w.land(k, m, x, y)` renders the translucent Figma smart-guide plane with live spacing ticks and directional ally-haste / enemy-slow chevrons.
- **`circle` + `cc` (E `Lo-Fi Filter`):** `{ k: 'circle', sid, slot: 'e', x, y, r: 160, delay: 450, color: 0x35e0c0 }` paired with `{ k: 'cc', id, type: 'poly', ms: 900 }`. `wire.js` `e.cast(k, m)` / `e.land(k, m, x, y)` collapses the low-poly bounding-box cage and wraps polymorphed victims in crisp cyan placeholder wireframes.
- **`area` + `cc` (R `Final Mockup`):** `{ k: 'area', sid, slot: 'r', shape: 'line', x, y, x2, y2, a, len: <=700, w: 300, delay: 700, color: 0x2ad0b0 }` paired with `{ k: 'cc', id, type: 'poly', ms: 1300 }`. `wire.js` `r.cast(k, m)` / `r.land(k, m, x, y)` tilts the colossal `700x300 px` beveled Figma artboard down from overhead onto the dragged corridor.

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 4, Row 22). Only `Hot Core` values exceed `1.06` for selective `UnrealBloomPass` extraction.

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `wire` AA | Basic Attack (Ranged) | `Linear Rail` | Crisp white-mint vector Bezier-pen handle dart with two tiny tangent control-point squares from `RightHand` wand | `#0D302A` / `#35E0C0` / `#FFFFFF (2.1x)` | Ranged 470 px; socket `RightHand` wand | 30ms nib flick; sharp vector anchor snap; fading control-handle dots |
| `wire` Q | Sketch (`projectile`) | `Spline Tendrils` | Hand-drawn glowing turquoise vector-ink spline streaking forward, sketching a loose wireframe outline around hit champions | `#0A2E28` / `#35E0C0` / `#E0FFF9 (2.5x)` | Range 850 px, speed 1800, width 70 px; slow 25% 1000 ms; Sketch mark 4000 ms | 45ms stylus press; smooth ink-tube extension + crisp anchor-node burst; slowly erasing pencil trail |
| `wire` W | Auto Layout (`place`, drag) | `Orthogonal Cage` | Translucent mint Figma smart-guide ruler plane with live numeric pixel-spacing ticks that accelerate allies and brake enemies | `#10302B` / `#7EF0DC` / `#FFFFFF (2.4x)` | Range 600 px; guide len 500 px, thick 40 px, 5000 ms, rehit 500 ms; ally +30% MS 1s / enemy 35% slow | 55ms snap-to-grid click; glowing red-mint spacing bars + dual directional chevron flow; dissolving drafting marks |
| `wire` E | Lo-Fi Filter (`circle`, poly) | `Orthogonal Cage` | Collapsing low-poly wireframe bounding-box cage snapping onto enemies after 0.45s, stripping them into faceted cyan placeholder boxes | `#0B2624` / `#35E0C0` / `#FFFFFF (2.7x)` | Range 700 px, radius 160 px, delay 450 ms; polymorph (wireframe) 900 ms | 75ms shader-strip blink; 2-frame wireframe-inversion flash + snapping 3D bounding-box struts; fading polygon vertex dots |
| `wire` R | Final Mockup (`line`, drag) | `Architectural Drop` | Colossal 700x300 px beveled Figma artboard monolith tilting down from sky to crush the dragged lane in a sweeping wireframe print | `#092420` / `#2AD0B0` / `#FFFFFF (3.1x)` | Reach 850 px, drag len 700 px, width 300 px, delay 700 ms; wireframe poly 1300 ms | 100ms artboard shadow lock; 3-frame blueprint inversion flash + massive planar shockwave; crisp glowing artboard crop-marks |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Cycle
- **Cycle Period:** `1.9 s` composed designer loop (`evaluateAt(t % 1.9)`), feet anchored cleanly at `y = 0.04` (zero drift).
- **Body & Squash/Stretch:** Subtle turtleneck posture poise (`scaleY: 1.00 -> 1.016`), tilting head `5 deg` to align visual composition while tapping `hand_r` stylus twice against an imaginary artboard plane above `hand_l`.
- **Prop Follow-Through:** `1H_Wand` stylus tip lags wrist motion by `2 frames` (`33 ms`), projecting a tiny floating `#35E0C0` vector anchor diamond (`0.08 m`, `0.7x` non-blooming) that blinks cleanly between the two taps.

### 3.2 Basic Attack (`AA`) — Vector Bezier-Pen Handle Dart
- **Topology:** `Linear Rail` (`createBeamGeometry` micro-dart + twin flanking tangent control squares + `createRibbonTrail`).
- **Beat 1 (Wind-Up, `0-80 ms`):** `hand_r` pulls stylus back `-22 deg` (`recoil(sid, 'atk', 0.35)`), snapping through a **`30 ms` nib flick hold** (`[50 ms, 80 ms]`) as a sharp `#FFFFFF` anchor vertex flashes at `weapon_tip`.
- **Beat 2-3 (Release & Flight -> Impact):** Launches at `1700 px/s` up to `470 px` (`276 ms` max flight) — a crisp `#0D302A` shadowed diamond anchor flanked by two orbiting `#35E0C0` tangent control-point squares joined by a `2.1x` `#FFFFFF` Bezier handlebar spine. On hit: crisp square anchor-snap pop (`starGlint`) on target `chest`.
- **Beat 4-5 (Aftermath & Miss Path, `220 ms`):** `4` instanced tangent control-handle dots detach and fade (`g = 0`). On **miss** (target leaves point), dart completes full `470 px` vector path and snaps cleanly out with zero target flash.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

All custom shaders enforce NaN-safe GLSL (`pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`), `DEPTH_FADE_GLSL` floor seams (`uHasDepth`), `createSeededRng(seed)`, and pooled `k.vfxPool` geometry/material handles.

### 4.1 Q — Sketch (`projectile`, `fx: 'sketchLine'`)
- **Locked Spec:** `Spline Tendrils` | `#0A2E28` / `#35E0C0` / `#E0FFF9 (2.5x)` | Range `850 px`, `speed: 1800`, `width: 70 px`, `25%` slow (`1000 ms`), `sketch` mark (`4000 ms` on champions).
- **Beat 1 — Anticipation (`0-45 ms`):** Wire presses stylus nib firmly into air (`recoil(sid, 'q', 0.55)`), snapping **`45 ms` stylus-press hold** with a glowing turquoise ink bead at `weapon_tip` (`pulseRim(sid, 0x35e0c0, 1.0, 0.2)`).
- **Beat 2 — Telegraph (`0-45 ms` + flight):** `kit.line` flashes exact `850 px` x `70 px` (`8.50 m x 0.70 m`) faint drafting-guideline corridor.
- **Beat 3 — Pre-Impact Hold + Climax (`45 ms` press -> flight `472 ms` max -> impact):** Progressive `drawRange` `TubeGeometry` / dynamic vector-ink spline streaks forward with a live nib-head vertex node. On hit, a `2.5x` `#E0FFF9` anchor-node burst snaps around the target with crisp square selection handles, `PointLight` (`#35E0C0`, peak `8.5`, `0.22 s`), and `bloomPulse(0.42, 0.14)`.
- **Beat 4 — Sustained Payload (Flight + `4000 ms` Sketch Outline):** Hit champion receives a crisp, slightly hand-jittered `4000 ms` turquoise wireframe bounding-outline (`8` corner vertex ticks + thin edge struts) floating lightly around their torso without occluding their health bar or kit silhouette, plus cool cyan ankle-tick slow lines for `1000 ms`.
- **Beat 5 — Cooling Aftermath (`320-760 ms`):** Trailing vector ink spline erases progressively from origin to impact like a digital eraser sweep via 2-phase curl-flowmap threshold into `#0A2E28` graphite dust.
- **Test Scene Setup:** Place Champion Dummy A at `600 px` and Minion B in an adjacent lane. Fire Q into Dummy A (confirm `70 px` width hit, `25%` slow, and `4000 ms` loose wireframe Sketch outline), then fire Q into open lane (`850 px` max range) to confirm clean end-of-stroke erase.

### 4.2 W — Auto Layout (`place`, `drag`, `fx: 'guideLine'`)
- **Locked Spec:** `Orthogonal Cage` | `#10302B` / `#7EF0DC` / `#FFFFFF (2.4x)` | Cast range `600 px`, drag guide `len <= 500 px` (`5.00 m`), `thick: 40 px` (`0.40 m`), `ms: 5000 ms`, `rehitMs: 500 ms`; crossing allies gain `+30% MS` (`1000 ms`), crossing enemies suffer `35%` slow (`800 ms`).
- **Beat 1 — Anticipation (`0-55 ms`):** Wire pinches start point `(m.x, m.y)` and sweeps stylus to end point `(m.x2, m.y2)` (`pulseRim(sid, 0x7ef0dc, 0.9, 0.22)`).
- **Beat 2 — Telegraph (`0-55 ms`):** Exact `len` x `40 px` `telegraph.js` rectangle locks between `(m.x, m.y)` and `(m.x2, m.y2)` with snapping end-anchor calipers.
- **Beat 3 — Pre-Impact Hold + Climax (`55 ms` snap-to-grid click):** **`55 ms` grid-snap hold** aligns both end caliper brackets, locking into place with a `2.4x` `#FFFFFF` alignment flash, crisp `DEPTH_FADE_GLSL` floor contact seam along the full `5.00 m` base, and `PointLight` (`#7EF0DC`, peak `7.5`, `0.20 s`).
- **Beat 4 — Sustained Payload (`55-5000 ms`):** Vertical translucent Figma smart-guide ruler plane (`1.15 m` tall, dark `#10302B` edge frame, glowing `#7EF0DC` interior spacing ticks and subtle red-mint pixel-gap markers). Dual directional flow shaders animate cleanly along the plane: when an **ally** crosses (`rehitMs: 500 ms`), bright mint-white forward haste chevrons surge off their heels (`+30% MS` `1000 ms`); when an **enemy** crosses, crisp braking grid-bars clamp across their shins (`35%` slow `800 ms`).
- **Beat 5 — Cooling Aftermath (`4650-5200 ms`):** Over final `350 ms`, the smart-guide ruler retracts symmetrically toward its center alignment crosshair and dissolves into `10` drifting drafting ticks.
- **Test Scene Setup:** Drag a `500 px` Auto Layout guide perpendicular to a lane; walk Ally Dummy A and Enemy Dummy B simultaneously across the `40 px` strip (verify distinct ally haste chevrons vs enemy braking bars, and confirm `500 ms` rehit cadence when pacing back and forth), plus Dummy C walking parallel `30 px` outside the strip (zero effect).

### 4.3 E — Lo-Fi Filter (`circle`, `poly`, `fx: 'loFiFilter'`)
- **Locked Spec:** `Orthogonal Cage` | `#0B2624` / `#35E0C0` / `#FFFFFF (2.7x)` | Range `700 px`, radius `160 px` (`1.60 m`), `delay: 450 ms`, wireframe polymorph `900 ms`.
- **Beat 1 — Anticipation (`0-375 ms`):** Wire draws an overhead square selection marquee (`recoil(sid, 'e', 0.7)`), projecting `8` dark-teal `#0B2624` orthogonal bounding-box corner struts descending slowly toward the target circle (`pulseRim(sid, 0x35e0c0, 1.2, 0.35)`).
- **Beat 2 — Telegraph (`0-375 ms`, authoritative `450 ms` total):** Authoritative `telegraph.js` `160 px` (`1.60 m`) circle bordered by a crisp cyan low-poly wireframe SDF perimeter ring counting inward over `450 ms`.
- **Beat 3 — Pre-Impact Hold + Climax (`375-450 ms` hold, Climax at `t = 450 ms`):** **`75 ms` shader-strip blink hold (`[375 ms, 450 ms]`)** dips interior light to `0.10x` as corner struts hover `0.15 m` above impact. At exact `t = 450 ms`, the orthogonal bounding-box cage snaps shut in a **2-frame wireframe-inversion flash** (`2.7x` `#FFFFFF` edges), firing radial `ImpactPostPass` shockwave (`0.30`), `bloomPulse(0.48, 0.16)`, and pooled `PointLight` (`#35E0C0`, peak `11.0`).
- **Beat 4 — Sustained Payload (`450-1350 ms`, matching `900 ms` polymorph):** Every hit enemy is encased for exact `900 ms` in a faceted cyan low-poly placeholder bounding box (`createEnergyDomeGeometry` low-segment / beveled cube wireframe struts + `DEPTH_FADE_GLSL` floor seam + subtle `"PLACEHOLDER"` corner ticks), reading instantaneously as silenced/disarmed wireframe polymorph.
- **Beat 5 — Cooling Aftermath (`1200-1750 ms`):** Bounding-box struts shatter into `14` crisp polygon vertex dots that shrink and alpha-erode via flowmap threshold while pooled light fades smoothly to `0.0`.
- **Test Scene Setup:** Place Dummy A at `120 px` from circle center, Dummy B at `155 px` (inner edge), and Dummy C at `180 px` (outside `160 px`). Confirm A & B snap into faceted wireframe placeholder boxes at exact `t = 450 ms` for `900 ms` (ending cleanly at `t = 1350 ms`), while C stays unaffected.

### 4.4 R — Final Mockup (`line`, `drag`, `fx: 'artboardDrop'`)
- **Locked Spec:** `Architectural Drop` | `#092420` / `#2AD0B0` / `#FFFFFF (3.1x)` | Cast reach `850 px`, drag `len <= 700 px` (`7.00 m`), `width: 300 px` (`3.00 m`), `delay: 700 ms`, wireframe polymorph `1300 ms`.
- **Beat 1 — Anticipation (`0-600 ms`):** Wire raises both hands (`recoil(sid, 'r', 1.0)`, `pulseRim(sid, 0x2ad0b0, 1.6, 0.55)`) summoning a colossal dark-obsidian-and-mint (`#092420` / `#2AD0B0`) `7.00 m x 3.00 m` beveled Figma artboard monolith tilted `65 deg` upright at the start of the dragged corridor, casting a sweeping orthographic shadow across the entire lane.
- **Beat 2 — Telegraph (`0-600 ms`, authoritative `700 ms` total):** Authoritative `telegraph.js` exact `len x 300 px` (`<= 7.00 m x 3.00 m`) oriented lane rectangle framed with crisp SDF artboard crop-marks and a progressive print-head sweep bar racing from start `(m.x, m.y)` to end `(m.x2, m.y2)`.
- **Beat 3 — Pre-Impact Hold + Climax (`600-700 ms` hold, Climax at `t = 700 ms`):** **`100 ms` artboard shadow-lock hold (`[600 ms, 700 ms]`)** suspends the towering artboard tilted `12 deg` off the deck in crisp pre-slam stillness (`holdDip -> 0.08`). At exact `t = 700 ms`, the artboard crushes flat across the full `700x300 px` lane in a **3-frame blueprint-inversion flash** (`3.1x` `#FFFFFF` crop-mark and grid-line climax), triggering a massive planar `ImpactPostPass` shockwave (`0.42` + brief high-contrast blueprint accent, disabled under `reducedMotion`), `bloomPulse(0.55, 0.22)`, `shake(0.18)`, and pooled `PointLight` (`#2AD0B0`, peak `16.0`).
- **Beat 4 — Sustained Payload (`700-2000 ms`, covering `1300 ms` poly):** The flattened beveled artboard slab prints an illuminated wireframe floor grid with `DEPTH_FADE_GLSL` contact bevels along all four edges (`7.00 m x 3.00 m`) and rising corner registration marks. Every hit enemy snaps into the faceted cyan wireframe placeholder cube for the full `1300 ms` polymorph window.
- **Beat 5 — Cooling Aftermath (`1400-2400 ms`):** Artboard surface erodes inward from its outer bleed margin via 2-phase curl flowmap leaving glowing `#2AD0B0` / `#FFFFFF` corner crop-marks that dim monotonically over `900 ms`, while `20` drifting wireframe vertex shards and pooled light decay cleanly to `0.0`.
- **Test Scene Setup:** Drag a full `700x300 px` corridor across Dummy A (center), Dummy B (`140 px` off-center inside `150 px` half-width), and Dummy C (`175 px` off-center outside). Run a second test with a short `380 px` drag to confirm the artboard monolith scales strictly to authoritative `m.len` without clipping or stretching crop-marks.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this deterministic UX-control combo (`seed(42)`) with Ally Dummy F, Enemy Dummy A, and Enemy Dummy B:

1. **Q Sketch Setup (`t = 0.0 s`):** Fire **Q (`Sketch`)** into Enemy Dummy A (`650 px`). Confirm `70 px` turquoise ink spline, `25%` slow (`1000 ms`), and `4000 ms` hand-drawn Sketch wireframe outline wrapping Dummy A.
2. **W Auto Layout Split (`t = 0.6 s`):** Drag **W (`Auto Layout`)** (`500 px` long) across the mid lane between Ally F and Enemies A/B. Walk Ally F across (`+30% MS` mint haste chevrons) and force Dummy A across (`35%` slow braking bars), confirming distinct ally/enemy feedback on the `500 ms` rehit cadence.
3. **E Lo-Fi Lockdown (`t = 1.5 s`):** Drop **E (`Lo-Fi Filter`)** centered on slowed Dummy A (`160 px` radius, `450 ms` delay). Confirm `75 ms` shader-strip hold (`[375 ms, 450 ms]`), 2-frame wireframe flash, and `900 ms` faceted placeholder box on Dummy A.
4. **R Final Mockup Follow-Up (`t = 2.1 s`):** Drag **R (`Final Mockup`)** (`700x300 px`, `700 ms` delay) lengthwise over locked-down Dummy A and trailing Dummy B so the `t = 2.8 s` slam chains seamlessly off E's polymorph. Verify `100 ms` artboard shadow-lock hold, 3-frame `3.1x` blueprint inversion slam, and `1300 ms` dual wireframe placeholder cages.
5. **Teardown (`t = 5.8 s`):** Confirm W smart-guide retracts at `5.6 s`, crop-marks fade cleanly, and all pooled lights (`0.0`) and `ImpactPostPass` uniforms reset to baseline.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Practice Ground Layer Toggles & Timeline Controls
- **Layer Isolation Toggles:** Independent toggles for (1) `Mage` GLB Pose & Stylus Recoil, (2) Authoritative `telegraph.js` Hitboxes (Q `70x850 px`, W `40x500 px`, E `160 px` circle, R `300x700 px` drag rect), (3) Core 3D Topology Mesh (spline, guide plane, poly cage, artboard monolith), (4) Secondary Vertex Dots / Drafting Sparks, and (5) `ImpactPostPass` & Selective Bloom (`setBloomEnabled(bool)`).
- **Scrubbable Determinism (`window.__three.fxDebug`):**
  - `seed(n)` governs all sketch-ink jitter, vertex scatter, and blueprint dust via `createSeededRng(n)`.
  - `evaluateAt(t)` scrubs at `0.25x-2.0x` and `1/60 s` step across E (`450 ms` delay / `75 ms` hold) and R (`700 ms` delay / `100 ms` hold).
  - `setPausedForScreenshot(true)` freezes VFX age while keeping `depthTarget` pre-pass and `EffectComposer` active.
  - `setReducedMotion(true)` clamps `uImpactFrame = 0`, suppresses blueprint invert flicker, chromatic aberration, and camera shake, while keeping artboard, smart-guide, and wireframe cages crisp.

### 6.2 Quality Tier Fallbacks & Performance Budgets
- **Desktop (`high`):** `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` floor bevels on W guide, E cage, R `700x300 px` artboard), selective bloom (`1.06` / `0.28` / `0.32 -> 0.55`), full `ImpactPostPass`, `<= 45` draw-call delta, `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** `uHasDepth = 0.0`, `impactMode: 'lite'`, `<= 20` draw-call delta, `<= 1` `PointLight`.
- **Low-End (`low`):** Direct `gl.render`, `bloom: false`, `impactMode: 'off'`, `0` lights; dark-teal (`#092420`) artboard chassis and crisp `#35E0C0` / `#FFFFFF` wireframe struts maintain 100% silhouette clarity without bloom.

### 6.3 Automated QA & Programmer-Office Theme Checklist
- **Zero Resource Leaks:** 100-cast stress cycle (including variable-length W/R drags) returns `geometries` and `textures` delta to `0` with zero WebGL console warnings.
- **Zero NaN Bloom Blackouts:** Bloom-ON vs Bloom-OFF check on E (`2.7x`) and R (`3.1x`) verifies finite HDR luminance and clean background isolation.
- **Programmer-Office Theme Audit:** Confirm Bezier-pen tangent handles, vector-ink Sketch lines, Figma Auto Layout smart-guides with spacing ticks, Lo-Fi wireframe placeholder boxes, and beveled Final Mockup artboard with crop-marks read unmistakably as UI/UX design tooling with zero fantasy spell tropes.
