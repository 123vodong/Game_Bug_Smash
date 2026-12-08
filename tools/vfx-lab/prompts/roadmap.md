# Three.js AAA VFX Champion Brief — Roadmap (`roadmap`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Skill Module:** [`src/three/fx/skills/roadmap.js`](../../../src/three/fx/skills/roadmap.js)

---

## 1. Header & Rig Contract

### 1.1 Champion Metadata & Visual Identity

| Field | Authoritative Value (`shared/moba/champions.js` / `src/three/units/champions.js`) |
| --- | --- |
| **ID / Display Name** | `roadmap` — **Roadmap, the Product Manager** |
| **Role / Lane** | Vanguard / Top |
| **Attack Type / Range** | Melee (`125 px`, `base.as: 0.65`, `base.ms: 340`) |
| **3D Rig Type** | `GLB` (`LOOK.roadmap = ['Knight', '2H_Sword', null]`), `SIZE_K: [1.12, 1.12]`, `WEAPON_STYLE: 'slam'` |
| **Office Gear (`look`)** | `outfit: 'shirt'`, `hat: 'lanyard'`, `prop: 'stickynotes'` |
| **Authoritative Palette** | Primary `#3F8CFF` (`0x3f8cff`, Roadmap Cobalt), Secondary `#FFF1A8` (`0xfff1a8`, Post-it Yellow), Pivot `#6FA8FF` (`0x6fa8ff`), Hard Deadline `#FF5252` (`0xff5252`) |
| **Core Kit Mechanic** | **Milestone Beacon + Conditional Pivot + Unstoppable Carry Charge:** `W` plants a single `8000 ms` `beacon` (`r = 60 px`). `E` dashes `420 px` and opens a `3000 ms` free recast that runs straight to the live Milestone (consuming it) or pivots back to origin if none is active. `R` (`Charge.js`) winds up `300 ms`, rushes `760 px` unstoppable carrying up to `4` enemies (`maxCarryNonChampion: 2`), and slams in a `230 px` radius (`900 ms` airborne; `50%` CD refund on empty rush). |

### 1.2 Unified Bone & Socket Anchor Map

All VFX emitters resolve world coordinates via zero-allocation `k.socketPos(id, socketName, outVec3)` and `k.socketBasis(id, socketName, outPos, outDir)` on the KayKit `Knight` skeleton with `2H_Sword` equipped (with deterministic facing-offset fallback before GLB load):

| Socket Name | Rig Node Binding (`Knight`) | Primary VFX Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at max-Z/Y tip of `2H_Sword` (Gantt-bar greatsword) | `AA` greatsword cleave ribbon, `R` Hard Deadline bulldozer plow crest |
| `hand_r` | `handslot.r` | `Q` Sticky Note toss release, `W` Milestone obelisk toss arc |
| `hand_l` | `handslot.l` (free off-hand / sticky-note pad grip) | `Q` note peel cue, `E` flowchart pivot gesture |
| `chest` | `chest` torso bone | `E` recast U-turn tether anchor, `R` unstoppable amber-red hull brace |
| `head` | `head` bone | Reactive Fresnel rim pulse (`k.pulseRim`), `R` countdown alarm flash |
| `feet` | Ground contact root (`y = 0.04`) | `E` flowchart lane & origin marker, `R` `760 px` gouged calendar trench & `230 px` landing upheaval |

### 1.3 Gameplay & Sim Event Contract (`src/three/fx/skills/roadmap.js`)

The upgraded `roadmap.js` module exports `{ atk, q, w, e, r }` with `upgraded: true` on every slot so `router.js` suppresses legacy 2D flipbooks (`sprites.js`) and boxy `signature-layers.js` bursts while keeping `telegraph.js` authoritative for gameplay fairness.

| Wire Event (`m.k`) / Tag | Authoritative Payload Fields | Handler Binding & Parity Notes |
| --- | --- | --- |
| `atk` (`a.f`, `a.t`, `a.r: false`) | Caster/target entity IDs | `atk.fire` / `atk.hit`: cobalt Gantt-bar greatsword cleave arc with pale-yellow timeline hashmarks. |
| `proj` + `hit` (`slot: 'q'`, `fx: 'stickyNote'`) | `sid`, `x`, `y`, `dx`, `dy`, `range: 620`, `speed: 1600`, `width: 70`, `color: 0xfff1a8` | `q.cast` + `q.land`: tumbling Post-it square projectile slapping flat onto first enemy hit with `40%` (`1500 ms`) slow decal. |
| `obj` / `objEnd` (`slot: 'w'`, `fx: 'milestoneFlag'`) | `oid`, `kind: 'beacon'`, `sid`, `x`, `y`, `r: 60`, `ms: 8000`, `color: 0x3f8cff` | `w.cast` + `w.land` + `objects.js` hook: tall cobalt diamond obelisk with rotating `Q1-Q4` holographic pennant; cleanly shatters/fades on `objEnd` (expiry or `E` consumption). |
| `dash` (`slot: 'e'`, `fx: 'pivotBack'`) | `sid`, `x0`, `y0`, `x1`, `y1`, `color: 0x6fa8ff` | `e.cast`: initial `420 px` (`hitRadius: 90 px`) curved flowchart arrow lane + persistent origin marker during `3000 ms` recast; recast draws sharp high-speed return rail to Milestone or origin. |
| `rush` (`Charge.js` / `statusfx.js`, `slot: 'r'`, `fx: 'deadlineRush'`) | `sid`, `phase: 'wind' | 'go' | 'land'`, `x0`, `y0`, `x1`, `y1`, `ms`, `w` (`150` grab / `460` land), `ids[]`, `color: 0xff5252` | `r.cast` + `r.land`: `wind` (`300 ms`) red-calendar lane telegraph & hold -> `go` unstoppable `760 px` plow trench dragging carried units in front fan (`FAN_AHEAD_PX: 60`, `FAN_PX: 160`) -> `land` (`r = 230 px`) massive slam (`ids.length > 0`) vs muted skidding empty-refund stop (`ids.length === 0`). |
| `ccBlock` (`why: 'unstoppable'` / `'shield'`) + `cc` (`type: 'airborne'`, `900 ms`) + `kit:charge:1` | `id`, `type`, `why`, `x`, `y`, `ms` | Paints crisp cobalt-white unstoppable deflection ring on CC immunity during `go`, and vertical air-lift plumes on slammed victims. |

### 1.4 Architectural Guardrails

- **Selective HDR Bloom:** `UnrealBloomPass` at `threshold: 1.06`, `radius: 0.28`, base `strength: 0.32` (pulsing up to `0.55` on `R` landing climax). Only Hot Core edges (`> 1.05`) bloom; dark navy/crimson silhouettes remain sharp with bloom OFF.
- **Depth-Softened Contact Seams:** Milestone obelisk base, flowchart lane borders, and `R` fault-line crater cracks bind `DEPTH_FADE_GLSL` with shared `depthShared` (`uHasDepth = 1.0` desktop, `uHasDepth = 0.0` mobile fallback).
- **Zero-Alloc, NaN-Safe, Deterministic:** Pre-allocated `k.vfxPool` handles and module-level scratch vectors only; guarded `pow(max(0.0001, x), p)` and `normalize(v + vec3(1e-5))`; `k.rng()` exclusively; scrubbable `evaluateAt(t)` timelines.
- **Hard Draw-Call Budget:** Desktop peak delta `<= 45` draw calls (`<= 3` pooled `PointLight`s), Mobile peak delta `<= 20` (`0–1` `PointLight`, `uHasDepth = 0.0`).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact mirror of [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 5, Entry 26 — 5 locked silhouettes):

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `roadmap` AA | Basic Attack (Melee) | `Angular Cone` | Broad cobalt Gantt-bar greatsword swing trailing pale-yellow timeline hashmarks from `RightHand` 2H sword | `#102442` / `#3F8CFF` / `#FFF9CC (2.0x)` | Melee 125 px; socket `RightHand` 2H slam | 45ms greatsword heft; crisp blue-yellow timeline cleave; drifting date ticks |
| `roadmap` Q | Sticky Note (`projectile`) | `Architectural Drop` | Tumbling oversized pale-yellow Post-it square that slaps flat onto the first enemy's torso with a curled adhesive corner | `#383214` / `#FFF1A8` / `#FFFFFF (2.4x)` | Range 620 px, speed 1600, width 70 px; slow 40% 1500 ms | 40ms flick; crisp paper slap + stuck glowing sticky-note debuff decal; peeling yellow paper curl |
| `roadmap` W | Milestone (`place`, beacon) | `Architectural Drop` | Tall cobalt-blue diamond milestone obelisk planting firmly in the ground with a rotating Q1-Q4 holographic date pennant | `#0F2647` / `#3F8CFF` / `#FFFFFF (2.5x)` | Range 600 px; beacon r 60 px, 8000 ms, max 1 | 50ms obelisk spike; bright cobalt anchor flash + vertical beacon line; fading diamond dust |
| `roadmap` E | Pivot (`dash`, recast) | `Linear Rail` | Sweeping curved cobalt-white U-turn flowchart arrow lane; recast snaps Roadmap swiftly back to origin or straight to the live Milestone | `#132B4D` / `#6FA8FF` / `#FFFFFF (2.6x)` | Range 420 px, hitRadius 90 px; recast 3000 ms to Milestone or origin | 45ms direction plant; crisp flowchart arrow rail + sharp pivot-turn spark on recast; vanishing dotted arrow path |
| `roadmap` R | Hard Deadline (`charge`, carry) | `Fault-Line Rupture` | Unstoppable crimson-cobalt calendar-bulldozer plow gouging a 760 px trench while dragging up to 4 foes, ending in a massive crimson slam | `#3B0E14` / `#FF5252` / `#FFF5B8 (3.2x)` | Windup 300 ms, range 760 px, speed 1500, grab r 75 px (max 4), land r 230 px; airborne 900 ms; 50% CD refund if empty | 100ms red-calendar countdown lock; 3-frame red-white slam frame + colossal floor upheaval on land; smoking calendar-page debris |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop

- **Cycle Period:** `1.75 s` deterministic cycle via `evaluateAt(t % 1.75)`.
- **Pose & Squash/Stretch:** Broad vanguard posture with both boots locked on `feet` (`y = 0.04`, zero drift). `chest` rises/compresses by `0.024 m` (`1.015` / `0.985` squash-stretch) while the heavy `2H_Sword` rests angled across the right shoulder.
- **Prop Follow-Through:** `2H_Sword` tip (`weapon_tip`) exhibits a `3-frame` inertial lag behind shoulder rotation; `hand_l` periodically taps a tiny holographic yellow sticky-note cue above the forearm once per cycle (`0.65x` mid-value, zero bloom).

### 3.2 Basic Attack (`AA` — Melee Gantt-Bar Greatsword Swing)

- **Topology:** `Angular Cone` (wide 115-degree horizontal-canted greatsword arc).
- **Palette:** Dark `#102442` / Mid `#3F8CFF` / Hot Core `#FFF9CC (2.0x)`.
- **Breakdown (`0.44 s` total):**
  1. **Wind-up (`0–45 ms`):** `k.recoil(sid, 'atk', 0.55)` hefts `2H_Sword` wide behind right hip; `weapon_tip` flashes a clean `#FFF9CC` milestone diamond glint + `k.pulseRim(sid, 0x3f8cff, 0.85, 0.14)`.
  2. **Socket Release & Trail (`45–165 ms`):** Pooled `createArcRibbonGeometry` spans `125 px` (`1.25 m`) reach from `weapon_tip`. Dark `#102442` structural underside backs a crisp `#3F8CFF` segmented Gantt-bar ribbon ruled with evenly spaced `#FFF9CC (2.0x)` timeline hashmarks along its leading edge.
  3. **Hit Impact (`125 ms`):** Sharp blue-yellow timeline cleave cross at target `chest`, `6` drifting date-tick hash shards ejected via `k.rng()`, pooled `PointLight` (`peak 6`, `0.15 s`), and target hit flash.
  4. **Miss / Cancel Path:** Ribbon completes its arc and dissolves cleanly via curl erosion with zero sparks or light pulse, returning through a `150 ms` weight-recovery follow-through to idle.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

### 4.1 `Q` — Sticky Note (`projectile`, `Architectural Drop`)

- **Authoritative Spec:** `range: 620 px`, `speed: 1600 px/s` (`387 ms` max flight), `width: 70 px`, `slow: 40% (1500 ms)`, wire `proj` + `hit` (`fx: 'stickyNote'`).
- **Beat 1 (Anticipation, `0–40 ms` compressed):** Roadmap flicks `hand_r` forward from `chest` (`k.recoil(sid, 'q', 0.35)`); a crisp pale-yellow Post-it square snaps into view at `hand_r` with a quick `#FFFFFF` edge glint.
- **Beat 2 (Telegraph, `0–80 ms`):** Subtle `620 x 70 px` pale-yellow paper-flight guide flashes along the firing axis via `telegraph.js` + SDF centerline.
- **Beat 3 (Pre-Impact Hold + Climax, `40 ms` flick -> impact `hit` climax):** Upon `hit` (or max-range `onEnd`), a `50 ms` rapid flat-spin lock snaps into a sharp `#FFFFFF (2.4x)` paper-slap flash against the victim's torso (`chest`), `k.bloomPulse(0.40, 0.12)`, and `k.light(..., 0xfff1a8, 9, 0.22)`.
- **Beat 4 (Sustained Payload, flight + `1500 ms` slow):**
  - *In-Flight:* Oversized beveled 3D yellow Post-it square (`0.55 m x 0.55 m`, dark `#383214` adhesive back, `#FFF1A8` face with ruled task lines and 1 curled corner) tumbles end-over-end trailing a slender `createRibbonTrail` of pale-yellow paper dust.
  - *On-Hit Debuff (`1500 ms`):* A curved 3D Sticky Note plaque slaps flush onto the enemy's `chest` (tracking live target motion) with a gently fluttering curled bottom-right corner and `DEPTH_FADE_GLSL` edge blend while the `40%` slow is active.
- **Beat 5 (Cooling Aftermath, `1500–1950 ms` or miss drop):** Adhesive corner peels back `35 deg`, the paper dissolves along its ruled lines via alpha erosion, and 5 tiny yellow paper flecks drift downward; light decays to `0.0`.
- **Test Scene Setup:** Place 1 enemy dummy at `320 px` and a second dummy behind it at `520 px`. Verify projectile stops on the first dummy, slaps the Sticky Note cleanly onto its torso for `1500 ms`, and never pierces to the second dummy. Run a miss shot at empty lane to verify clean max-range (`620 px`) paper flutter-down vanish.

### 4.2 `W` — Milestone (`place`, beacon, `Architectural Drop`)

- **Authoritative Spec:** `range: 600 px`, `obj.kind: 'beacon'`, `r: 60 px` (`0.60 m`), `ms: 8000 ms`, `maxActive: 1`, wire `obj` + `objEnd` (`fx: 'milestoneFlag'`).
- **Beat 1 (Anticipation, `0–50 ms`):** Roadmap points `weapon_tip` toward target coordinates (`k.recoil(sid, 'w', 0.4)`); a miniature cobalt diamond wireframe spins briefly above `hand_r`; `k.pulseRim(sid, 0x3f8cff, 1.0, 0.2)`.
- **Beat 2 (Telegraph, `0–50 ms`):** Authoritative `r = 60 px` (`0.60 m`) cobalt diamond socket bezel locks onto ground target coordinates.
- **Beat 3 (Pre-Impact Hold + Climax, `0–50 ms` hold -> `50 ms` spike):** `50 ms` vertical drop-shadow convergence followed by the tall cobalt diamond milestone obelisk spiking firmly into the ground: `#FFFFFF (2.5x)` vertical beacon lance shoots `3.2 m` skyward for `140 ms`, `k.bloomPulse(0.44, 0.14)`, `k.light(..., 0x3f8cff, 11, 0.28)`.
- **Beat 4 (Sustained Payload, `50–8000 ms`):** Sculpted tall cobalt-blue diamond obelisk (`1.8 m` tall, `#0F2647` beveled steel pedestal, `#3F8CFF` translucent crystal facets, `DEPTH_FADE_GLSL` glowing floor socket seam) topped by a rotating holographic `Q1-Q4` date pennant. Whenever Roadmap has `E` recast active (`3000 ms` window), a subtle pulsing dotted cobalt sightline links Roadmap's `chest` to the live obelisk so players see the Milestone priority jump.
- **Beat 5 (Cooling Aftermath, `objEnd` over `420 ms`):** On `8000 ms` expiry or replacement (`maxActive: 1`), the obelisk dissolves downward into rising cobalt diamond dust; on `E` recast consumption, it shatters radially into crisp blue crystal shards. Light returns to `0.0`.
- **Test Scene Setup:** Place Milestone at `520 px` (`t = 0`), verify `r = 60 px` ground footprint and rotating `Q1-Q4` pennant. At `t = 3.0 s`, place a second Milestone at a new coordinate to confirm the first obelisk cleanly disposes via `objEnd` (`maxActive: 1`).

### 4.3 `E` — Pivot (`dash`, recast, `Linear Rail`)

- **Authoritative Spec:** `range: 420 px`, `hitRadius: 90 px`, `recast: 3000 ms` (`mode: 'back'`, `objFirst: 'beacon'`), wire `dash` (`fx: 'pivotBack'`).
- **Beat 1 (Anticipation, `0–45 ms` compressed):** Roadmap plants front boot (`feet`) and lowers `2H_Sword` shoulder-first (`k.recoil(sid, 'e', 0.55)`); a crisp white-blue flowchart decision diamond snaps beneath `feet`; `k.pulseRim(sid, 0x6fa8ff, 1.2, 0.25)`.
- **Beat 2 (Telegraph, `0–45 ms`):** Clean `420 x 180 px` (`2 * hitRadius 90 px`) cobalt flowchart corridor with directional chevron tips flashes via `telegraph.js` + SDF border.
- **Beat 3 (Pre-Impact Hold + Climax, `0–45 ms` hold -> `45 ms` dash & recast snap):** `45 ms` direction-plant compression followed by crisp cobalt-white launch burst (`#FFFFFF (2.6x)` core arrow tip, `k.bloomPulse(0.44, 0.14)`, `k.light(..., 0x6fa8ff, 10, 0.22)`). On **recast** within `3000 ms`, a sharp `50 ms` U-turn brake spark ignites before Roadmap snaps back along a second high-velocity rail straight to the live Milestone (consuming it) or to the origin marker.
- **Beat 4 (Sustained Payload, dash + `3000 ms` recast window):** Curved cobalt-white flowchart arrow rail (`createEnergyRibbonMaterial`, `#132B4D` dark rail base, `#6FA8FF` mid flow, `#FFFFFF` scrolling arrowheads, `DEPTH_FADE_GLSL` floor seam) links `(x0, y0)` to `(x1, y1)`. A ground-pinned cobalt U-turn origin anchor pulses gently at `(x0, y0)` for `3000 ms` (or dims to secondary priority while a live `W` Milestone beacon highlights as the active recast destination). Every struck enemy pops a crisp cobalt flowchart-node impact tick.
- **Beat 5 (Cooling Aftermath, `450 ms` after dash / recast expiry):** Dotted arrow segments erode sequentially from tail to head via alpha erosion; origin marker fades cleanly when recast fires or `3000 ms` elapses; light decays to `0.0`.
- **Test Scene Setup:** Run two explicit branches: (A) **No Milestone:** Dash `E` through 2 dummies (`420 px`), wait `1.5 s`, press `E` recast -> verify crisp return rail to origin `(x0, y0)`. (B) **Live Milestone:** Plant `W` at `(400, 260)`, dash `E` away to `(-320, 0)`, press `E` recast within `3.0 s` -> verify Roadmap pivots straight to the Milestone, triggers beacon shatter, and clears origin marker.

### 4.4 `R` — Hard Deadline (`charge`, carry, `Fault-Line Rupture`)

- **Authoritative Spec:** `windupMs: 300 ms`, `range: 760 px`, `speed: 1500 px/s` (`~507 ms` travel), `grabRadius: 75 px` (`maxCarry: 4`, `maxCarryNonChampion: 2`), `landRadius: 230 px`, `airborne: 900 ms`, `emptyRefundPct: 0.5`, `unstoppable: true`, wire `rush` (`phase: 'wind' | 'go' | 'land'`) + `ccBlock` + `cc` (`airborne`).
- **Beat 1 (Anticipation, `0–200 ms` of `wind`):** Roadmap slams `2H_Sword` crosswise like a heavy bulldozer blade in front of `chest`, leaning hard into a sprinter crouch (`k.recoil(sid, 'r', 0.95)`); crimson deadline countdown chevrons compress inward toward `weapon_tip`; `k.pulseRim(sid, 0xff5252, 1.6, 0.5)`.
- **Beat 2 (Telegraph, `0–200 ms` of `wind`):** Authoritative `telegraph.js` draws the exact `760 x 150 px` (`2 * grabRadius 75 px`) crimson lane corridor (`m.phase === 'wind'`), augmented by an SDF calendar-grid strip with bold red deadline tick-lines and an end-zone `230 px` impact preview ring.
- **Beat 3 (Pre-Impact Hold + Climax, `200–300 ms` hold -> `go` launch -> `land` climax):**
  - *Launch Hold (`200–300 ms`):* Full `100 ms` red-calendar countdown lock where lane brightness dips to `0.15` (`holdDip`) and ground dust freezes, then explodes forward on `phase === 'go'` with a `#FFF5B8 (3.2x)` plow ignition burst.
  - *Landing Climax (`phase === 'land'`):* When `ids.length > 0`, a `55 ms` downward sword-slam compression triggers a 3-frame `#FFF5B8 (3.2x)` red-white slam climax, `k.impactPost` heavy radial shockwave + 2-frame high-contrast impact accent (off under `reducedMotion`), `k.bloomPulse(0.55, 0.28)`, `k.light(..., 0xff5252, 20, 0.45)`, and `k.shake(0.24)`. If `ids.length === 0` (empty rush, `50%` CD refund), climax compresses to a muted skidding cobalt-red brake burst with a crisp circular refund-clock chime around `chest` (no full-screen impact accent).
- **Beat 4 (Sustained Payload, `go` ~`507 ms` + `land` `900 ms` airborne):**
  - *Charge (`go`):* Unstoppable crimson-cobalt calendar-bulldozer plow shield (`#3B0E14` iron frame, `#FF5252` glowing red deadline bar, `#FFF5B8` leading edge) rides ahead of `chest`, gouging a segmented zigzag `Fault-Line Rupture` trench (`760 px` max, stopping early on wall/barricade clip) with `DEPTH_FADE_GLSL` floor cracks and tumbling torn calendar pages. Carried units (`max 4` fanned `60 px` ahead, `160 px` wide) are bracketed by taut red-gold deadline clamps; any blocked CC (`ccBlock`) pops a bright unstoppable shield-ring flash.
  - *Slam (`land`):* Colossal `230 px` (`2.3 m`) radial fractured basalt-and-calendar floor upheaval (`createDebrisChunkGeometry` beveled slabs + glowing `#FF5252` magma-ink fissures) launches carried foes skyward for `900 ms` airborne with vertical upward draft ribbons.
- **Beat 5 (Cooling Aftermath, `land + 500–1400 ms`):** Gouged trench and landing crater fissures cool from `#FFF5B8` to `#3B0E14` soot via thresholded alpha erosion; 18 smoking red-white calendar-page scraps drift downward and vanish; `PointLight` decays monotonically to `0.0`.
- **Test Scene Setup:** Run 4 distinct test scenarios: (A) **Multi-Carry Slam:** 3 enemy champion dummies + 1 minion lined inside the `760 x 150 px` corridor + 1 bystander inside `landRadius 230 px` (takes half damage, no airborne) -> verify 4 carried, full slam upheaval, and `900 ms` airborne. (B) **Empty Rush Refund:** Clear lane -> verify full `760 px` trench, muted brake landing, and `50%` refund chime. (C) **Wall Stop:** Place terrain wall at `420 px` -> verify charge stops cleanly at wall and detonates `land` at impact point. (D) **Windup Cancel:** Apply hard CC at `t = 150 ms` during `wind` -> verify clean abort and zero lingering lane meshes.

---

## 5. Combo, Stance & State-Transition Verification Flow

Run this end-to-end deterministic engagement script (`seed(42)`) in the VFX Practice Ground:

1. **Setup & Milestone Anchor (`t = 0.0–1.0 s`):** Place 3 enemy champion dummies in a staggered mid-lane cluster (`450–700 px`) and 1 escape target behind a lane corner. Cast `W` Milestone at safe retreat coordinates (`(x - 320, y + 180)`) and confirm `8000 ms` cobalt diamond obelisk locks cleanly.
2. **Slow Setup (`t = 1.0–1.8 s`):** Fire `Q` Sticky Note at lead dummy (`480 px`). Verify tumbling Post-it hits first dummy, sticks to `chest` for `1500 ms` (`40%` slow), and leaves trailing dummies untouched.
3. **Unstoppable Carry Engage (`t = 1.8–3.2 s`):** Cast `R` Hard Deadline through the slowed dummy and 2 teammates (`300 ms` windup with `100 ms` hold -> unstoppable `760 px` carry trench -> `230 px` slam + `900 ms` airborne). Fire an enemy stun projectile during `go` phase to verify `ccBlock` unstoppable ring without interrupting the charge.
4. **Melee Weave & Pivot Escape (`t = 3.2–5.8 s`):** Land `AA` Gantt-bar cleave on an airborne/landed target -> cast `E` Pivot forward through the cluster (`420 px` flowchart arrow rail) -> wait `1.4 s` -> trigger free `E` recast. Verify Roadmap snaps straight to the live `W` Milestone (not the `E` origin), shattering the obelisk via `objEnd` and cleanly fading all flowchart rails.
5. **Fallback Origin Pivot Check (`t = 6.5–9.5 s`):** With no Milestone active, cast `E` forward and recast at `2.0 s` to verify fallback return to the `E` origin anchor.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Practice Ground Controls & Deterministic Runtime Hooks

- **Layer Isolation Toggles:** Individual switches for `Pose / Recoil`, `Telegraph (telegraph.js)`, `Core 3D Mesh (Post-it / Obelisk / Plow / Crater)`, `Trails & Calendar Debris`, `Depth Seam (DEPTH_FADE_GLSL)`, and `Optical Post (ImpactPostPass + Bloom)`.
- **Timeline & Determinism API (`window.__three.fxDebug`):**
  - `evaluateAt(t)`: Exact parametric playback across `0.25x–2.0x` and `1/60 s` single-frame stepping across `wind`, `go`, and `land` phases.
  - `seed(n)`: Deterministic `createSeededRng(n)` for calendar-page scatter, fracture slab angles, and spark velocities (`Math.random()` strictly banned).
  - `setPausedForScreenshot(true)`: Freezes VFX timelines while keeping `depthTarget` and `EffectComposer` live for Beat 3a/3b bloom-ON vs bloom-OFF captures.
  - `setBloomEnabled(bool)`: Live toggle verifying crisp dark-to-mid silhouette legibility when bloom is disabled.
  - `setReducedMotion(true)`: Forces `uImpactFrame = 0`, zeroes `k.shake` on `R` slam, disables chromatic flashes while preserving full `760 px` trench, `230 px` crater, and telegraphs.

### 6.2 Quality Tier Fallbacks & Budget Gate

| Check | Desktop (`high`) | Mobile (`med`) | Low-End (`low`) |
| --- | --- | --- | --- |
| Peak VFX draw call delta | `<= 45` | `<= 20` | `<= 12` |
| Depth soft-fade (`DEPTH_FADE_GLSL`) | Enabled (`uHasDepth = 1.0`) | Fallback (`uHasDepth = 0.0`) | Fallback (`uHasDepth = 0.0`) |
| `R` Calendar pages / Fracture slabs | `18` pages / `14` slabs | `10` pages / `8` slabs | `6` pages / `5` slabs |
| Optical `ImpactPostPass` | Full slam shockwave + 2-frame impact accent | Lite shockwave + color wash only | Bypassed |
| Pooled `PointLight`s | `<= 3` (`0.0` at rest) | `<= 1` (`0.0` at rest) | `0` |

### 6.3 Acceptance Gate Checklist

- [ ] All 5 locked silhouettes (`AA`, `Q`, `W`, `E`, `R`) match [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) with zero generic glowing circles.
- [ ] Every skill executes the full 5-beat curve (`100 ms` countdown hold on `R`, `40–50 ms` compressed holds on instant/fast skills) with selective HDR bloom (`threshold: 1.06`) restricted to Hot Cores.
- [ ] Zero per-frame allocations (`new THREE.*`), zero `Math.random()`, zero `NaN` fragments in GLSL, and clean `dispose()` teardown.
- [ ] Authoritative `telegraph.js` geometry (`620x70`, `r60`, `420/r90`, `760x150` -> `r230`) aligns identically with visual payloads across all branches (`carry`, `empty`, `wall-stop`, `cancel`).
- [ ] Programmer-office PM theme reads unmistakably: Gantt-bar greatsword hashmarks, curled Post-it note slap, `Q1-Q4` Milestone obelisk, U-turn flowchart rail, and red-calendar bulldozer plow.
