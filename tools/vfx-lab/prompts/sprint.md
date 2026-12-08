# Three.js AAA VFX Implementation Brief — Sprint (`sprint`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** `src/three/fx/skills/sprint.js`

---

## 1. Header & Rig Contract

| Field | Authoritative Value (`shared/moba/champions.js` & `src/three/units/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `sprint` / **Sprint** — *the Scrum Master* |
| **Role / Lane** | Jungler / `jungle` |
| **Attack Type / Range** | Melee / `125 px` (`1.25` scene units at `S = 0.01`) |
| **3D Rig Type** | KayKit GLB (`Skeleton_Minion`, right-hand prop `stopwatch`, `SIZE_K: [1.25, 1.0]`, cast anim style `'pulse'`) |
| **Office Gear (`look`)** | `outfit: 'polo'`, `hat: 'headband'`, `prop: 'stopwatch'`, `palette: [0xFFB300, 0x1E3A5F]` |
| **Primary Palette Hex** | `#FFB300` (amber stopwatch gold) / `#1E3A5F` (navy scrum-board polo) |
| **Module Registration** | `export default { atk: { upgraded: true, ... }, q, w, e, r }` — every slot sets `upgraded: true` to suppress legacy `skill-presentation.js`, `signature-layers.js`, and `sprites.cast` overlap |

### Unified Bone & Socket Anchor Map (`units.getSocketWorldPos` / `units.getSocketBasis`)

| Socket Name | Rig Node Binding (`Skeleton_Minion`) | Primary VFX Attachment Role |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` on `stopwatch` prop (or `handslot.r` at local `(0, 0, 0.55)`) | `AA` stopwatch-hand jab origin, `W` timebox latch flash, `E` apex card-slam focal point |
| `hand_r` | `handslot.r` | Beat 1 anticipation charge core and `AA` wrist-snap ribbon root |
| `hand_l` | `handslot.l` | Secondary Kanban spark counter-flick during `Q` stomp and `R` whistle call |
| `chest` | `chest` | `W` 4-second burndown wireframe cage anchor, `R` rally aura badge, Fresnel rim focus |
| `head` | `head` | `R` megaphone whistle blast cone, CC crown / headband glint |
| `feet` | `root` (`y = 0.04`) | `Q` fault-line floor slam origin, `E` jump takeoff/landing crater, `R` stadium start-lanes |

### Authoritative Sim Wire Events & Kit Tags

- **Basic Attack (`atk`):** `{ f, t }` — melee `125 px`, replaces legacy `ATK_STYLE.sprint` (`jab`).
- **Q (`circle`):** `{ k: 'circle', sid, slot: 'q', x, y, r: 260, delay: 0, color: 0xFFC94D }` + `hit` events.
- **W (`timebox`):** `{ k: 'timebox', sid, ms: 4000 }` on open; `{ k: 'timeboxEnd', sid, refund: ['q', 'e'] }` on expiry; synced state tag `kit:tbox:1` on `TeamChamp.buffs`.
- **E (`dash`):** `{ k: 'blink', sid, slot: 'e', x0, y0, x1, y1, ghost: 1 }` (from `untarget: { ms: 350 }`) + `hit` + `cc` (`stun`, `700 ms`) + `{ k: 'buff', sid, slot: 'e', color: 0xFFD23F }` on champion kill reset.
- **R (`allies`):** `{ k: 'buff', sid, slot: 'r', color: 0xFF9800 }` (self-centered `radius: 750 px`, `duration: 5000 ms`).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact mirror of [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 3, Champion 13):

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `sprint` AA | Basic Attack (Melee) | `Angular Cone` | Snappy brass stopwatch-hand jab-arc throwing gold Kanban-card sparks from `RightHand` | `#332205` / `#FFB300` / `#FFF7CC (2.0x)` | Melee 125 px; socket `RightHand` punch | 35ms wrist snap; amber-white clock-tick spark; fluttering mini sticky bits |
| `sprint` Q | Daily Stand-up (`circle`) | `Fault-Line Rupture` | Jagged circular conference-table floor slam erupting radial amber time-slice fracture slabs around Sprint | `#382304` / `#FFC94D` / `#FFFFFF (2.6x)` | Self radius 260 px, delay 0 ms; slow 35% 1500 ms | 55ms boot stomp; radial fractured floor slabs + crisp amber shockwave; settling golden plaster dust |
| `sprint` W | Sprint Planning (`timebox`) | `Orthogonal Cage` | Floating 3D 4-second burndown-chart wireframe box orbiting Sprint with crisp ticking quadrant ticks that flash brightly on 60% CD refund | `#1B2840` / `#FFE166` / `#FFFFFF (2.5x)` | Self 4000 ms; +12% AD, +15% AS; 60% Q/E CD refund on end | 50ms stopwatch click; crisp rectilinear burndown frame + closing refund chime burst; fading velocity bars |
| `sprint` E | Story Points (`dash`, toTarget) | `Architectural Drop` | High-arcing untargetable leap slamming a giant glowing Fibonacci poker-card monolith (`13`) straight onto the target | `#332008` / `#FFD23F` / `#FFFFFF (2.8x)` | Range 520 px, hitRadius 65 px, phase 200 px; stun 700 ms; untarget 350 ms; kill reset | 65ms airborne apex hang; crashing card-slab impact + 2-frame gold flash; scattered poker-card chips |
| `sprint` R | All Hands Sprint (`allies`) | `Linear Rail` | Sweeping golden stadium-track start-lanes radiating beneath every nearby ally with pulsing amber megaphone boost chevrons | `#3D2104` / `#FF9800` / `#FFFCE0 (2.9x)` | Self radius 750 px, 5000 ms; +40% MS, +15% AD, +20% AS | 85ms whistle inhale; erupting golden track lanes + speed-chevron shockwave; lingering amber runner wakes |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### Ground-Pinned Idle Loop
- **Cycle Period:** `1.60 s` seamless parametric loop (`evaluateAt(t)` modulo `1.60`), zero foot drift (both heels pinned on `feet` ground plane `y = 0.04`).
- **Pose & Squash/Stretch:** Upright agile jog-in-place torso bounce (`+/- 2.5%` vertical squash/stretch synced to `2x` stopwatch beat at `0.80 s`), chest leaned `6 deg` forward in Scrum Master stance.
- **Prop Follow-Through:** Right hand raises the brass `stopwatch` prop `12 deg` on beat 1 (`t = 0.20 s`), clicks the top crown button with a `2-frame` subtle `#FFF7CC` glint on `weapon_tip` (sub-bloom `0.85` luminance so idle never triggers bloom), and relaxes with `2-frame` wrist lag.

### Basic Attack (`AA`) — Stopwatch-Hand Jab (`Angular Cone`)
- **Handler Contract:** `atk: { upgraded: true, fire(k, a, fromPos, toPos), hit(k, a, hitPos) }`.
- **Beat 1 (Wind-Up, `0–35 ms`):** `units.triggerCastRecoil(sid, 'atk', 0.45)` draws `hand_r` back `-22 deg`; a tight brass bevel glints at `weapon_tip` (`#332205` chassis outline + `#FFB300` rim).
- **Beat 2–3 (Release & Climax, `35–95 ms`):** Sweeps a pooled `createArcRibbonGeometry` `55 deg` angular jab wedge (`1.25` units reach) anchored from `hand_r` toward `toPos` with a carved clock-hand taper (`createEnergyRibbonMaterial`, dark `#332205` backing + `#FFB300` mid + `2.0x` `#FFF7CC` leading tick edge).
- **Hit Impact (`hit`):** Crisp amber-white stopwatch tick-cross glint (`starGlint` atlas) at target `chest` + `units.pulseRim(tid, 0xFFB300, 0.9, 0.14)` + 6 seeded instanced miniature gold Kanban sticky-note chips (`createShardGeometry`) fluttering outward with low gravity (`g = -2.2`).
- **Miss / Blind Path (`miss` event):** Arc ribbon completes its `140 ms` sweep at full `125 px` range, but impact glint, rim pulse, and sticky-note chips are suppressed.

---

## 4. Per-Skill 5-Beat Choreography

### Q — Daily Stand-up (`Fault-Line Rupture`)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'circle'`, `mana: 35`, `cd: 5.5 s`, `range: 0` (self-centered), `radius: 260 px` (`2.60` units), `delay: 0 ms`, `dmg: 65 + 15/lv + 0.85 AD`, `slow: 35% for 1500 ms`.
- **Wire Events:** `{ k: 'circle', sid, slot: 'q', x, y, r: 260, delay: 0, color: 0xFFC94D }` (instant-cast compression rule applies: visual punch fires on `t = 0` while preserving micro-anticipation contrast).

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–35 ms` compressed):** `units.triggerCastRecoil(sid, 'q', 0.7)` drives a crisp right-boot raise and `stopwatch` chest-check; `units.pulseRim(sid, 0xFFC94D, 1.2, 0.25)`; a tight downward suction cone pulls golden dust toward `feet`.
2. **Beat 2 — Telegraph (`0–55 ms`):** `telegraph.js` draws the authoritative `r = 260 px` circle at `feet` paired with a sharp `createSdfSigilMaterial` 12-tick conference-clock perimeter bezel (low `0.14` interior alpha for clear hitbox contrast).
3. **Beat 3 — Pre-Impact Hold (`35–55 ms`) + Impact Climax (`55–105 ms`):** Brief `55 ms` boot-stomp compression dip into `feet`, snapping via `easeOutExpo` to a `2.6x` HDR `#FFFFFF` radial fracture flash, pooled `PointLight` peak (`intensity: 12`, `#FFC94D`), subtle `k.shake(0.08)`, and `ImpactPostPass` tight radial shockwave (`strength: 0.14`, `radius: 0.18`).
4. **Beat 4 — Sustained Payload (`105–480 ms`):** Eight beveled radial amber fault-line fracture slabs (`createDebrisChunkGeometry` arranged along 8 seeded zigzag spokes via `createSeededRng`) erupt upward along the `260 px` conference-table floor perimeter, backed by dark `#382304` recessed fissure cracks (`DEPTH_FADE_GLSL` floor contact seam, `uHasDepth = 1.0` desktop / soft radial falloff when `uHasDepth = 0.0` mobile) and a carved `createGroundVortexMaterial` time-slice shock ring with curl-flowmap erosion.
5. **Beat 5 — Cooling Aftermath (`480–1150 ms`):** Fracture slabs sink smoothly back into the floor while thresholded alpha erosion dissolves the glowing `#FFC94D` fissure edges into dark `#382304` scorch lines; 16 seeded golden plaster dust motes drift upward (`smokePuff` atlas); `PointLight` decays monotonically to `0.0`.

**Test Scene Setup**
- Place Sprint at origin `A`, Dummy 1 at `180 px` (inside `260 px` radius), Dummy 2 at `255 px` (perimeter edge), and Dummy 3 at `290 px` (outside radius). Verify only Dummies 1 and 2 show hit sparks and `35%` slow indicators while the fault-line slab ring terminates flush against `telegraph.js` at `260 px`.

---

### W — Sprint Planning (`Orthogonal Cage`)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'timebox'`, `mana: 40`, `cd: 16 s`, `timebox.ms: 4000 ms`, `refundPct: 0.6` (`60%` CD refund on `Q` and `E` cast inside window; `exclude: ['w', 'r']`), `buff: { adPct: 0.12, as: 0.15 }`.
- **Wire Events:** `{ k: 'timebox', sid, ms: 4000 }` on activation; `kit:tbox:1` synced on `TeamChamp.buffs`; `{ k: 'timeboxEnd', sid, refund: [...] }` at `t = 4000 ms` (or early on death with `refund: []`).

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–50 ms`):** Sprint clicks the `stopwatch` at `weapon_tip`; `units.pulseRim(sid, 0xFFE166, 1.3, 0.30)`; four navy-gold rectilinear corner brackets snap inward toward `chest`.
2. **Beat 2 — Telegraph (`50–120 ms`):** Self-centered `120 px` (`1.20` unit) orthogonal square floor guide (`createSdfSigilMaterial`) projects four crisp burndown-quadrant corner ticks around `feet`.
3. **Beat 3 — Pre-Impact Hold (`50–100 ms`) + Opening Climax (`100–160 ms`):** `50 ms` stopwatch-click stillness, then the 3D burndown-chart wireframe box snaps open around `chest` with a `2.5x` HDR `#FFFFFF` top-frame ignition flash and brief `PointLight` (`intensity: 7`, `#FFE166`).
4. **Beat 4 — Sustained Payload (`160–4000 ms` — Active 4s Timebox):** A floating, ground-tracked 3D rectilinear burndown-chart wireframe cage (`4` vertical `#1B2840` dark-navy corner rails + glowing `#FFE166` horizontal sprint-velocity grid bars + diagonal ideal-burndown ribbon) orbits Sprint smoothly while following `chest`. Each elapsed `1000 ms` quadrant (`t = 1s, 2s, 3s`) triggers a crisp stepped tick-pulse along one cage face; whenever Sprint casts `Q` or `E` during `kit:tbox:1`, a golden "logged story ticket" glint snaps onto the cage frame to visually telegraph banked cooldown refund.
5. **Beat 5 — Closing Refund Climax & Aftermath (`4000–4850 ms`, triggered by `timeboxEnd`):**
   - **With Refund (`m.refund.length > 0`):** The 4-sided wireframe box implodes `50 ms` into `chest`, then bursts outward in a `2.5x` HDR `#FFFFFF` / `#FFE166` closing-chime ring (`bloomPulse(0.48, 0.22)`), throwing 12 ascending golden velocity-bar slivers before eroding to `0.0`.
   - **Without Refund (`m.refund.length === 0`):** Clean quiet shutter-collapse of the burndown bars into `#1B2840` dark soot ticks with no bloom spike.

**Test Scene Setup**
- Run two back-to-back passes on Sprint at `A`: Pass 1 activates `W`, casts `Q` at `t = 0.6 s` and `E` at `t = 1.4 s`, verifying logged-ticket glints on the cage and the bright `timeboxEnd` refund burst at `t = 4.0 s`. Pass 2 activates `W` with zero Q/E casts, verifying the restrained empty expiry collapse.

---

### E — Story Points (`Architectural Drop`)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'dash'`, `mana: 45`, `cd: 10 s`, `range: 520 px`, `toTarget: true`, `hitRadius: 65 px`, `stopAtFirst: true`, `phase: { maxWall: 200 }`, `dmg: 65 + 15/lv + 0.8 AD`, `stun: 700 ms`, `untarget: 350 ms`, `killReset: true`.
- **Wire Events:** `{ k: 'blink', sid, slot: 'e', x0, y0, x1, y1, ghost: 1 }` + `hit` + `{ k: 'cc', id, type: 'stun', ms: 700 }` + optional `{ k: 'buff', sid, slot: 'e', color: 0xFFD23F }` on champion kill reset.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–55 ms`):** Crouch coil at `(x0, y0)` with `units.triggerCastRecoil(sid, 'e', 0.85)`; golden untargetable Fresnel ghost shimmer wraps Sprint (`units.pulseRim(sid, 0xFFD23F, 1.5, 0.35)`) while a vertical takeoff launch bracket snaps around `feet`.
2. **Beat 2 — Telegraph (`0–220 ms`):** `telegraph.js` renders the exact `65 px` (`0.65` unit) impact footprint at `(x1, y1)` plus a thin dashed parabolic trajectory arc from `(x0, y0)` to `(x1, y1)` (clearly indicating thin-wall phasing up to `200 px`).
3. **Beat 3 — Pre-Impact Hold (`220–285 ms`) + Impact Climax (`285–350 ms`):** Sprint hangs for a crisp `65 ms` airborne apex over `(x1, y1)` as a sculpted oversized 3D Fibonacci planning-poker card monolith (`13` embossed via procedural canvas/SDF alpha mask, `#332008` beveled dark-wood edge + `#FFD23F` gilded face) locks vertical directly overhead, then slams straight down via `easeInExpo` -> `easeOutExpo`: 2-frame `2.8x` HDR `#FFFFFF` slam flash, `ImpactPostPass` directional shockwave (`strength: 0.22`) + brief impact frame (`reducedMotion`-clamped), `k.bloomPulse(0.52, 0.18)`, pooled `PointLight` (`intensity: 16`, `#FFD23F`), and `k.shake(0.14)`.
4. **Beat 4 — Sustained Payload (`350–700 ms`):** The slammed `13` poker-card monolith stands embedded at `(x1, y1)` with a `DEPTH_FADE_GLSL` glowing amber floor contact seam and crisp radial crack decal while a `createRibbonTrail` golden ghost arc lingers along the high leap trajectory through the `350 ms` untargetable window. If `killReset` fires, a secondary crisp golden stopwatch-reset ring snaps upward around Sprint's `chest`.
5. **Beat 5 — Cooling Aftermath (`700–1350 ms`):** The embedded poker monolith dissolves top-down via curl-flowmap alpha erosion into dark `#332008` charred card ash; 18 seeded Fibonacci poker chips (`1`, `2`, `3`, `5`, `8`, `13` shard geometry) skitter and settle on the floor; `PointLight` decays cleanly to `0.0`.

**Test Scene Setup**
- Place a `160 px`-thick code-wall obstacle between Sprint at `A` and a low-HP Enemy Dummy at `B` (`460 px` away). Verify wall-phasing leap arc crosses cleanly over the wall, `untarget` ghost shimmer persists `350 ms`, card monolith slams exact `65 px` impact circle, `700 ms` stun ring plays on Dummy, and killing Dummy triggers the E-reset chime ring.

---

### R — All Hands Sprint (`Linear Rail`)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'allies'`, `mana: 100`, `cd: 75 s`, `radius: 750 px` (`7.50` units), `duration: 5000 ms`, `buff: { msPct: 0.40, adPct: 0.15, as: 0.20 }`.
- **Wire Events:** `{ k: 'buff', sid, slot: 'r', color: 0xFF9800 }` (self-centered `750 px` rally aura).

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–85 ms`):** Sprint raises a golden scrum whistle/megaphone pose at `head` / `hand_r`; `units.pulseRim(sid, 0xFF9800, 1.7, 0.45)`; inward golden air-intake streamlines converge on `head` while dark `#3D2104` start-block chocks materialize behind `feet`.
2. **Beat 2 — Telegraph (`0–85 ms`):** `telegraph.js` flashes the exact `r = 750 px` ally-inclusion perimeter with a crisp stadium-track chalk boundary (`createSdfSigilMaterial`).
3. **Beat 3 — Pre-Impact Hold (`85–170 ms`) + Impact Climax (`170–260 ms`):** `85 ms` whistle-inhale stillness dip (radial lines freeze and pinch `15%` inward), then erupt via `easeOutExpo`: 2-frame `2.9x` HDR `#FFFCE0` start-gun flash at `head`, `ImpactPostPass` wide radial shockwave (`strength: 0.24`, `radius: 0.45`) + subtle warm amber color wash (`0.12`), `k.bloomPulse(0.55, 0.24)`, pooled `PointLight` (`intensity: 18`, `#FF9800`), and `k.shake(0.12)`.
4. **Beat 4 — Sustained Payload (`260–5000 ms`):** Radial golden stadium-track start-lanes (`Linear Rail` topology: 8 collimated lane stripes built from pooled `createBeamGeometry` strips with `DEPTH_FADE_GLSL` floor grounding and dark `#3D2104` lane gutters) launch outward from Sprint across the `750 px` radius, spawning synchronized pulsing amber megaphone speed-chevron rails (`createArcRibbonGeometry` stacked chevrons) beneath Sprint and every allied champion inside `750 px`. Every buffed ally trails a sleek twin-line amber runner wake (`createRibbonTrail`) anchored to `feet` for the full `5000 ms` duration.
5. **Beat 5 — Cooling Aftermath (`5000–5950 ms`):** Track lanes retract inward along their UV flowmap while eroding to dark chalk streaks; ally runner wakes taper off smoothly into 20 seeded drifting amber stopwatch sparks; `PointLight` and `ImpactPostPass` uniforms return strictly to `0.0`.

**Test Scene Setup**
- Place Sprint at `A`, Ally 1 at `400 px` (inside `750 px`), Ally 2 at `720 px` (near boundary), and Ally 3 at `840 px` (outside `750 px`), all moving forward at patrol speed. Fire `R` and verify start-lanes span exact `750 px`, Allies 1 and 2 receive chevron rail boosts and `5000 ms` runner wakes, and Ally 3 receives zero boost VFX.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this deterministic end-to-end combat script in the VFX Practice Ground (`seed(42)`):
1. **Setup:** Sprint at `A`, Ally 1 at `350 px` behind, a `150 px` code-wall ahead, Enemy Dummy 1 (`low HP`) at `450 px` behind wall, Enemy Dummy 2 at `560 px`.
2. **Step 1 (`t = 0.0 s` — `R` All Hands Sprint):** Cast `R`. Confirm `750 px` stadium start-lanes erupt, both Sprint and Ally 1 acquire `5000 ms` runner wakes (`+40% MS`).
3. **Step 2 (`t = 0.5 s` — `W` Sprint Planning):** Cast `W` (`kit:tbox:1`). Confirm the 3D 4-second burndown wireframe cage locks cleanly around `chest` without occluding `R` floor lanes.
4. **Step 3 (`t = 0.9 s` — `E` Story Points across wall):** Cast `E` onto Enemy Dummy 1. Confirm untargetable wall-phase leap, `13` poker-card monolith drop on `65 px` circle, logged-ticket glint on the `W` burndown cage, and `700 ms` stun.
5. **Step 4 (`t = 1.4 s` — `Q` Daily Stand-up + `AA` finish):** Cast `Q` (`260 px` fault-line slam hitting both dummies; second logged-ticket glint on `W` cage), followed by `AA` stopwatch jab killing Dummy 1 -> confirm `E` kill-reset golden flash fires cleanly.
6. **Step 5 (`t = 4.5 s` — `W` Timebox Expiry):** At `t = 4.5 s` (`4.0 s` after `W` cast), `timeboxEnd` fires with `refund: ['e', 'q']`. Confirm the `50 ms` implosion and closing HDR refund burst, followed by `R` trail cooling at `t = 5.0 s`.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### Practice Ground Controls & Determinism Hooks
- **Layer Isolation Toggles:** Independent checkboxes for `Rig/Pose`, `Telegraph (telegraph.js)`, `Core 3D Mesh`, `Secondary Trails & Debris`, and `Optical Post (Bloom + ImpactPostPass)` without desynchronizing the shared timeline.
- **Scrubbable Timeline (`window.__three.fxDebug`):** `evaluateAt(t)` supports playback speeds `0.25x–2.0x`, single-frame `1/60 s` stepping, `seed(42)` deterministic `createSeededRng` verification (zero `Math.random()` calls), `setPausedForScreenshot(true)` keeping `depthTarget` + `EffectComposer` live, and `setBloomEnabled(true/false)` side-by-side silhouette inspection.
- **Reduced Motion (`setReducedMotion(true)`):** Clamps `uImpactFrame = 0`, `k.shake = 0`, and high-frequency chromatic aberration while keeping all 3D meshes (`13` card monolith, fault-line slabs, burndown wireframe cage, stadium rails), telegraphs, and gentle amber washes intact.

### Quality Tier Fallback & Hard Budgets
- **Desktop (`high`):** Delta `<= 45` draw calls over idle; `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` soft floor seams on slabs, card monolith, and track rails); selective HDR bloom (`threshold: 1.06`, `radius: 0.28`, `strength: 0.32 -> 0.55` climax); `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** Delta `<= 20` draw calls; `uHasDepth = 0.0` (analytic smooth radial/vertical edge fade); `ImpactPostPass` `'lite'` (radial shockwave + color wash only); `<= 1` pooled `PointLight`; halved debris instance counts.
- **Low-End (`low`):** Direct `gl.render` (composer/bloom/impact bypassed); `0` dynamic lights; dark-to-bright 3-value palette contrast preserves every silhouette cleanly without bloom.

### Quantitative & Theme QA Acceptance Gate
- **Zero Per-Frame Allocations & Leak Gate:** 100-cast stress loop returns `renderer.info.memory.geometries` and `.textures` to exact baseline (`delta === 0`); all pooled `PointLight` intensities and `ImpactPostPass` uniforms return strictly to `0.0`.
- **NaN-Safe GLSL Gate:** Every shader guards `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, and `max(0.0001, denom)` with `precision highp float;` on depth/post passes; zero bloom blackouts across all 6 captured beats.
- **Programmer-Office Theme Check:** Confirm stopwatch jab, conference-table stand-up cracks, 4s burndown-chart box, Fibonacci `13` planning-poker monolith, and All-Hands stadium lanes read unambiguously as Agile/Scrum engineering comedy alongside arena props and bug bestiary units.
