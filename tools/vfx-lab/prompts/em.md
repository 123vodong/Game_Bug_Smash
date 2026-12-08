# Three.js AAA VFX Champion Brief — EM (`em`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
- **Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 6, Entry #31)
- **Target Implementation Module:** [`src/three/fx/skills/em.js`](../../../src/three/fx/skills/em.js)

---

## 1. Header & Rig Contract

### 1.1 Champion Metadata & Authoritative Palette

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| `id` / `name` / `title` | `em` / **EM** / *the Engineering Manager* |
| `role` / `lane` | `Warden` / `top` |
| `attackType` / `atkRange` | `melee` / `125 px` (`1.25 u` at `S = 0.01`) |
| Primary / Secondary Palette | `#4A7BD0` (`0x4a7bd0`) / `#E8E8E8` (`0xe8e8e8`); Q accent `#F5D442` (`0xf5d442`), W accent `#6FA8FF` (`0x6fa8ff`) |
| Character Look (`look`) | `outfit: 'blazer'`, `hat: 'none'`, `prop: 'laptop'` |
| 3D Rig (`LOOK.em`) | `ProcRig` (`'P:tall'`, `null`, `null`), `SIZE_K: [1.1, 1.0]`, `WEAPON_STYLE: 'slam'` (`PROC_KIND_MAP -> 'slam'`) |

### 1.2 Unified Bone & Socket Anchor Map (`src/three/units/proc.js` + `champions.js`)

All anchors resolve via zero-allocation `k.socketPos(id, socketName, outVec3)` and `k.socketBasis(id, socketName, outPos, outDir)` with deterministic facing-offset fallback:

| Logical Socket | Rig Node (`ProcRig P:tall`) | VFX Role |
| --- | --- | --- |
| `weapon_tip` | Child of right-hand laptop/marker prop (or `handslot.r` local `(0, 0, 0.48)`) | AA baton sweep tip, Q Jira task-card launch origin, E rubric beam emitter |
| `hand_r` (`RightHand`) | `armR` -> `handslot.r` | Beat 1 anticipation charge core and `triggerCastRecoil` impulse |
| `hand_l` (`LeftHand`) | `armL` -> `handslot.l` (`(0, -0.55, 0.05)`) | E dual-hand evaluation ledger framing and R door-lock gesture |
| `chest` (`Chest`) | `torso` / `chest` | W Pep Talk acoustic resonance origin and R self-buff aura core |
| `head` | `head` | CC indicator crown and R "DO NOT DISTURB" authority glint |
| `feet` (`Ground`) | `root` (`y = 0.04`) | Ground-pinned idle anchor, E evaluation rail floor contact, R frosted-glass cylinder base |

### 1.3 Gameplay & Sim Event Contract (`src/three/fx/skills/em.js`)

Every slot in `src/three/fx/skills/em.js` sets `upgraded: true` so `router.js` suppresses legacy `skill-presentation.js`, `signature-layers.js`, and `sprites.cast` overlaps while preserving authoritative `telegraph.js` footprints.

| Slot | Wire Events (`m.k`) & Real Payload Fields | Existing Handler Hook |
| --- | --- | --- |
| `atk` | `atk`: `{ f, t }` (melee) | `atk.fire(k, a, fromPos, toPos)`, `atk.hit(k, a, hitPos)` |
| `q` | `proj`: `{ k: 'proj', sid, slot: 'q', x, y, dx, dy, speed: 1700, range: 760, width: 80, color: 0xf5d442 }`; `hit` on impact; applies `actionitem` mark (`6000 ms`, max 1) | `q.cast(k, m)`, `q.land(k, m, x, y)` |
| `w` | `buff`: `{ k: 'buff', sid, slot: 'w', r: 400, color: 0x6fa8ff }`; grants allies within `400 px` shield + `+10% MS` for `2500 ms` | `w.cast(k, m)` |
| `e` | `charge` / `chargeEnd` during `200-1200 ms` hold (`moveSlow: 0.5`, `quick: 0.3`); `area`: `{ k: 'area', shape: 'line', sid, slot: 'e', x, y, a, len: 364..676, w: 88..154, delay: 250, color: 0xe8e8e8 }`; `cc`: `{ type: 'disarm', ms: 800..2240 }`; detonates `actionitem` (`+35%` true dmg) | `e.cast(k, m)`, `e.land(k, m, x, y)` |
| `r` | `arena`: `{ k: 'arena', oid, sid, tid, x, y, r: 340, thick: 40, delay: 400, ms: 4500, color: 0x4a7bd0 }`; `arenaPulse`: `{ k: 'arenaPulse', tid }` every `1000 ms`; `arenaEnd`: `{ k: 'arenaEnd', oid, why: 'whiff'|'end'|'break' }` (`breakHpPct: 0.15`, `whiffCdPct: 0.5`) | `r.cast(k, m)` + statusFx parity for `arena`, `arenaPulse`, `arenaEnd` |

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Only `Hot Core (> 1.05)` crosses `UnrealBloomPass` (`threshold: 1.06`).

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `em` AA | Basic Attack (Melee) | `Angular Cone` | Clean steel-blue whiteboard-marker baton sweep leaving a crisp white-slate checklist arc from `RightHand` | `#16243D` / `#4A7BD0` / `#F0F6FF (2.0x)` | Melee 125 px; socket `RightHand` slam | 40ms measured windup; crisp slate-blue impact arc; fading dry-erase dust |
| `em` Q | Action Item (`projectile`, mark) | `Architectural Drop` | Spinning ivory-blue Jira task-card slate flying straight forward to pin a floating high-priority checkbox badge over the target | `#2B2A20` / `#F5D662` / `#FFFFFF (2.5x)` | Range 760 px, speed 1700, width 80 px; Action Item mark 6000 ms | 45ms card toss; crisp stamp snap + hovering golden task-card sigil; fading checkbox sparks |
| `em` W | Pep Talk (`allies`) | `Cresting Wave` | Warm rising cobalt-sky acoustic resonance wave expanding calmly across nearby allies, draping crisp motivational shoulder-chevrons | `#142642` / `#6FA8FF` / `#FFFFFF (2.4x)` | Self radius 400 px, 2500 ms; shield + +10% MS | 55ms mic-check inhale; smooth upward acoustic crest + clean blue ally shields; drifting sky-blue sparkles |
| `em` E | Performance Review (`line`, hold) | `Linear Rail` | Scaling steel-white evaluation-rubric laser corridor widening and extending during 1.2s hold, stripping enemy weapons in a 1.6-2.2s disarm | `#242B38` / `#E8E8E8` / `#FFF5A8 (2.8x)` | Hold 200-1200 ms; range 364-676 px, width 88-154 px, delay 250 ms; disarm 800-2240 ms; +35% true vs Action Item | 80ms silent rubric tally; razor white-gold evaluation rail + Action Item true-dmg flash; scorched scorecard bars |
| `em` R | Mandatory 1-on-1 (`arena`) | `Curved Refractive Dome/Wall` | Frosted-glass conference-room cylinder wall (340 px radius, 40 px thick) rising around EM and target with glowing "DO NOT DISTURB" door blinds | `#12203B` / `#4A7BD0` / `#FFFFFF (3.1x)` | Range 520 px enemyChamp; arena r 340 px, thick 40 px, delay 400 ms, 4500 ms, 1s pulse; +30% AD/+40 Arm/MR/+10% MS | 95ms frosted-door lock clunk; 2-frame glass-wall seal + `DEPTH_FADE_GLSL` floor seam + 1s pulse waves; shattering privacy blinds on end |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop
- **Cycle Period:** `2.0 s` seamless loop (`evaluateAt(t % 2.0)`).
- **Foot Lock:** Both feet remain rigidly anchored at `y = 0.04` on the `feet` socket; zero horizontal heel slide across the floor grid.
- **Body Motion:** Subtle vertical chest-breathing squash/stretch (`scale.y` oscillates `0.985 -> 1.015`) with composed executive posture; torso turns `+/- 4 deg` as EM checks the laptop/clipboard slate in `hand_r`.
- **Prop Follow-Through:** Right-hand prop lags torso rotation by `2 frames` (`33 ms`), tapping a brief `#F0F6FF` status blink on the screen corner every `2.0 s` without triggering bloom (`emissive <= 0.85`).

### 3.2 Basic Attack (`AA`) — Whiteboard-Marker Baton Sweep (`Angular Cone`)
- **Topology & Silhouette:** Socket-anchored `createArcRibbonGeometry` spanning `115 deg` at `1.25 u` (`125 px`) reach, backed by a dark `#16243D` dry-erase shadow rail, saturated `#4A7BD0` slate-blue body, and a razor `#F0F6FF (2.0x)` leading marker edge accented by 3 tiny ticked checklist dashes along the arc.
- **Wind-up (`0 -> 40 ms`):** `triggerCastRecoil(sid, 'atk', 0.45)` draws `hand_r` back `-28 deg`; `pulseRim(sid, 0x4a7bd0, 0.9, 0.14)` accents blazer shoulders.
- **Socket Release & Swing (`40 -> 160 ms`):** Arc ribbon sweeps from `weapon_tip` across the target chest height (`y = 0.72 u`) using pooled `createEnergyRibbonMaterial` with curl-eroded trailing edge.
- **Hit Impact (`t = 90 ms`):** Directional `#F0F6FF (2.0x)` checklist cross-spark at `hitPos`, `6` seeded dry-erase dust shards (`createShardGeometry` instanced, zero alloc), and target hit-flash (`units.flash`).
- **Miss / Cancel Path:** If target dies or steps out of melee lock before impact frame, the slate-blue ribbon completes its `120 ms` sweep and dissolves cleanly with zero hit spark or camera shake.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

### 4.1 Q — Action Item (`Architectural Drop`, Projectile + Mark)
- **Authoritative Anchor:** `range: 760 px`, `speed: 1700 px/s` (`flight <= 447 ms`), `width: 80 px`; applies `actionitem` mark (`6000 ms`, max 1) consumed by E.
- **Beat 1 — Anticipation (`0 -> 45 ms`):** EM flicks `hand_r` forward with a crisp `45 ms` card-toss windup; a miniature spinning `#F5D662` Jira card materializes at `weapon_tip` while `pulseRim(sid, 0xf5d662, 1.1, 0.18)` highlights the arm.
- **Beat 2 — Telegraph (`0 -> 90 ms`):** Authoritative `telegraph.js` corridor (`760 x 80 px`) plus thin `#2B2A20` / `#F5D662` drafting perimeter rails indicating exact projectile lane width.
- **Beat 3 — Pre-Impact Hold + Climax (`45 ms` launch snap; impact frame `t_hit`):** Instant-cast compression launches the card on frame 0 with a `45 ms` wrist snap; upon `hit` / `land`, a `50 ms` micro-compression pins the card flush onto the target before a 2-frame `#FFFFFF (2.5x)` stamp flash, `bloomPulse(0.42, 0.16)`, `impactPost` subtle radial shockwave (`strength: 0.18`), and pooled `PointLight` (`peak: 9`, `dur: 0.22 s`).
- **Beat 4 — Sustained Payload (Flight + `6000 ms` Mark):**
  - *In Flight:* Beveled 3D Jira task-card prism (`#2B2A20` slate border, `#F5D662` priority header, `#FFFFFF (2.5x)` ticket header glow) spinning cleanly along travel vector with a pooled `createRibbonTrail` (`width: 0.45 u`).
  - *On Hit (`actionitem` Mark):* A crisp hovering 3D high-priority checkbox badge orbits `0.45 u` above the target's `head` socket for `6000 ms`, pulsing gently at `1.5 Hz` until expired or detonated by E.
- **Beat 5 — Cooling Aftermath (`t_end -> +420 ms`):** Thresholded alpha-erosion dissolves the spent card edges from `#FFFFFF` through `#F5D662` to `#2B2A20` dark slate; `8` seeded checkbox spark shards drift downward as the `PointLight` decays monotonically to `0.0`.
- **Test Scene Setup:** Place Dummy A at `500 px` (hit case — verify mark attaches to moving Dummy A for full `6000 ms`) and Dummy B offset `100 px` laterally (miss case — verify card flies full `760 px` and dissolves cleanly at max range without spawning a mark).

### 4.2 W — Pep Talk (`Cresting Wave`, Ally Aura Buff)
- **Authoritative Anchor:** Self-centered `radius: 400 px`, `duration: 2500 ms`; shields and grants `+10% MS` to EM and nearby allies.
- **Beat 1 — Anticipation (`0 -> 55 ms`):** EM inhales and lifts chin/chest (`triggerCastRecoil(sid, 'w', 0.35)`), drawing `10` inward `#6FA8FF` acoustic motes into the `chest` socket (`55 ms` mic-check inhale) with `pulseRim(sid, 0x6fa8ff, 1.2, 0.28)`.
- **Beat 2 — Telegraph (`0 -> 70 ms`):** Crisp `telegraph.js` perimeter at exact `400 px` (`4.0 u`) radius with low interior alpha (`0.08`) and calm cobalt acoustic tick-marks around the bezel.
- **Beat 3 — Pre-Impact Hold + Climax (`55 ms` hold -> `55..115 ms` peak):** Following the `55 ms` inward inhale compression, a 2-frame `#FFFFFF (2.4x)` acoustic crest snaps outward from `chest`, triggering `bloomPulse(0.40, 0.18)` and a brief soft `PointLight` (`#6FA8FF`, `peak: 8`, `dur: 0.25 s`).
- **Beat 4 — Sustained Payload (`0.11 -> 2.50 s`):** A 3D curved acoustic crest shell (`createPolarRingGeometry` with raised bell-wave profile, NOT a flat circle) expands smoothly to `4.0 u` with 2-phase curl-flowmap modulation and `DEPTH_FADE_GLSL` floor contact seam (`uHasDepth` mobile fallback). Every affected ally (including EM) receives crisp floating 3D cobalt-white motivational shoulder-chevrons (`#142642` backing, `#6FA8FF` mid, `#FFFFFF` rim) orbiting `chest` for `2500 ms`.
- **Beat 5 — Cooling Aftermath (`2.50 -> 2.95 s`):** Acoustic wave edge erodes via noise threshold dissolve; `12` seeded sky-blue sparkles drift upward while ally shoulder-chevrons taper cleanly to `0.0` alpha.
- **Test Scene Setup:** Place Ally A at `280 px` (inside `400 px` — receives shield chevrons + haste wake) and Ally B at `480 px` (outside `400 px` — remains untouched); verify Ally A's chevrons track smoothly while moving.

### 4.3 E — Performance Review (`Linear Rail`, Hold-Charged Line + Disarm + Detonate)
- **Authoritative Anchor:** Hold `200-1200 ms` (`moveSlow: 0.5`, quick tap `0.3`); scales `range: 364-676 px`, `width: 88-154 px`, `disarm: 800-2240 ms`; `delay: 250 ms` after release; detonates `actionitem` for `+35%` true damage.
- **Beat 1 — Anticipation (`0 -> holdDuration`, `200..1200 ms`):** EM plants feet and frames an expanding holographic clipboard rubric between `hand_l` and `hand_r`. During hold, twin `#E8E8E8` scorecard rails slide progressively wider (`88 -> 154 px`) and deeper (`364 -> 676 px`) with escalating `pulseRim(sid, 0xfff5a8, 0.8..1.5, 0.2)`.
- **Beat 2 — Telegraph (`release -> release + 170 ms`):** Authoritative `telegraph.js` line (`m.len`, `m.w`) renders exact post-hold footprint overlaid with a crisp `#242B38` / `#E8E8E8` rubric grid and grade-band tick dividers.
- **Beat 3 — Pre-Impact Hold + Climax (`[delay - 80 ms, delay]` -> `t = delay`):** An `80 ms` silent rubric-tally freeze pulls all grade lines sharply to center axis (`holdDip`), then detonates at exact `t = 250 ms` into a 2-frame `#FFF5A8 (2.8x)` laser corridor slam, `bloomPulse(0.50, 0.22)`, `impactPost` directional shockwave (`strength: 0.32`), `shake(0.09)`, and pooled `PointLight` (`peak: 12`, `dur: 0.30 s`). Any target bearing `actionitem` triggers an extra golden-white checkbox shatter burst (`#FFF5A8 (3.0x)`).
- **Beat 4 — Sustained Payload (`0.25 -> 0.65 s` + Disarm `0.80..2.24 s`):** Multi-layered `createVolumetricBeamMaterial` rail flanked by beveled `#242B38` dark contrast rubric bars, scrolling `#E8E8E8` evaluation stripes, and `DEPTH_FADE_GLSL` floor seam. Disarmed targets display a crossed-weapon review-lock bracket orbiting `hand_r` for exact sim `disarm` duration.
- **Beat 5 — Cooling Aftermath (`0.65 -> 1.25 s`):** Scorched scorecard bars erode inward from edges via flowmap threshold, emitting `14` seeded white-gold embers while `PointLight` and `ImpactPostPass` decay smoothly to `0.0`.
- **Test Scene Setup:** Run 3 passes: (1) Quick-tap (`200 ms` hold, `364 x 88 px`) against unmarked Dummy A; (2) Full-charge (`1200 ms` hold, `676 x 154 px`) against Q-marked Dummy A (verify `+35%` true-damage gold burst + `2.24 s` disarm lock); (3) Dummy B positioned at `710 px` (just outside max range — zero hit reaction).

### 4.4 R — Mandatory 1-on-1 (`Curved Refractive Dome/Wall`, Duel Arena)
- **Authoritative Anchor:** Target `enemyChamp` within `520 px`; cylinder `r: 340 px`, wall `thick: 40 px`, `delay: 400 ms`, `ms: 4500 ms`, `arenaPulse` every `1000 ms`; EM gains `+30% AD / +40 Arm / +40 MR / +10% MS`; breaks if EM loses `15%` max HP or target dies (`arenaEnd`).
- **Beat 1 — Anticipation (`0 -> 140 ms`):** EM snaps laptop shut and sweeps both hands outward (`hand_l`, `hand_r`), firing a crisp `#4A7BD0` meeting-invite lock tether from `weapon_tip` to target `chest` with `pulseRim(sid, 0x4a7bd0, 1.5, 0.4)`.
- **Beat 2 — Telegraph (`0 -> 305 ms`):** Authoritative `telegraph.js` ring at `(m.x, m.y)` with exact `340 px` (`3.4 u`) radius and `40 px` (`0.4 u`) wall thickness annulus; conference-room floor mullions sketch around the circumference.
- **Beat 3 — Pre-Impact Hold + Climax (`305 -> 400 ms` hold -> `t = 400 ms` seal):** A `95 ms` frosted-door lock clunk pulls vertical glass louver slats upward from the floor seam (`holdDip`), then slams shut at `t = 400 ms` with a 2-frame `#FFFFFF (3.1x)` perimeter seal flash, `bloomPulse(0.55, 0.25)`, `impactPost` radial shockwave + subtle lens warp (`strength: 0.42`), `shake(0.14)`, and pooled `PointLight` (`peak: 15`, `dur: 0.35 s`).
- **Beat 4 — Sustained Payload (`0.40 -> 4.90 s`):**
  - Translucent 3D faceted frosted-glass conference-room cylinder (`createEnergyDomeMaterial` open-top wall mesh, `r = 3.4 u`, `h = 2.4 u`, `#12203B` mullion frame, `#4A7BD0` frosted mid-tone, `#FFFFFF (3.1x)` horizontal Venetian blind slats and top trim).
  - Mandatory `DEPTH_FADE_GLSL` glowing floor seam where glass meets arena terrain (`uHasDepth = 1.0` desktop / smooth height-ramp fallback when `uHasDepth = 0.0`).
  - Glowing holographic "DO NOT DISTURB" privacy-blind segments along outer wall facing outside observers.
  - Every `1000 ms` (`arenaPulse`), an inward cobalt-white acoustic pulse sweeps from wall mullions to target `tid` while EM retains a crisp executive shield-blazer rim aura.
- **Beat 5 — Cooling Aftermath (`arenaEnd` -> `+750 ms`):**
  - *Normal expiry (`why === 'end'`):* Blinds rotate open and glass panels erode top-to-bottom via noise threshold into `#12203B` framing wisps.
  - *Early break (`why === 'break'`):* Dramatic glass-blind shatter sending `24` seeded faceted `#4A7BD0` / `#FFFFFF` privacy-slat shards outward (`createDebrisChunkGeometry`).
  - *Whiff (`why === 'whiff'`):* Brief `220 ms` desaturated slate-blue shutter fizzle at center with zero camera shake.
- **Test Scene Setup:** Place Enemy Dummy A at `380 px` (inside `520 px` cast range) and Bystander Dummy B at `500 px` (outside the `340 px` ring). Verify wall cleanly encloses EM + Dummy A, ticks `arenaPulse` at `1.4s / 2.4s / 3.4s / 4.4s`, blocks Dummy B outside, and test both full `4500 ms` expiry and forced `arenaEnd (why: 'break')` shatter.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute the following scripted combat sequence in the practice harness (`seed(42)`):
1. **Patrol & Basic Attack (`t = 0.0 -> 1.2 s`):** EM walks to melee range of Dummy A (`125 px`), executes two `AA` baton sweeps, and verifies clean `weapon_tip` arc registration and dry-erase dust decay.
2. **Mark Setup (`t = 1.2 s`):** Cast **Q (Action Item)** onto Dummy A at `480 px` -> verify spinning Jira card flight, impact snap, and persistent `actionitem` checkbox overhead mark.
3. **Hold-Charge Detonation (`t = 1.8 -> 3.0 s`):** Hold **E (Performance Review)** for full `1200 ms` (`676 x 154 px` rail) aimed through marked Dummy A and unmarked Dummy B -> verify `80 ms` tally freeze, razor rail climax, extra golden true-damage checkbox detonation on Dummy A only, and `2.24 s` disarm lock.
4. **Team Mitigate (`t = 3.4 s`):** Cast **W (Pep Talk)** beside Ally A (`260 px`) -> verify expanding acoustic crest wave (`400 px`) and motivational shoulder-chevrons on EM + Ally A.
5. **1-on-1 Lockdown (`t = 4.0 -> 8.9 s`):** Cast **R (Mandatory 1-on-1)** on Dummy A -> verify `400 ms` telegraph + `95 ms` louver lock-in, frosted-glass cylinder with `DEPTH_FADE_GLSL` floor seam, four `1000 ms` `arenaPulse` hits, and clean shatter/dissolve on `arenaEnd`.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

- **Layer Isolation Toggles:** Independent toggles for `pose`, `telegraph`, `coreMesh` (3D Jira card / wave / rail / glass cylinder), `secondaryFX` (ribbons, embers, sparks), and `opticalPost` (`ImpactPostPass` + `bloomPass`), keeping timeline synchronized when any layer is hidden.
- **Timeline & Determinism Controls:**
  - Scrubbable `evaluateAt(t)` across `0.25x - 2.0x` playback and `1/60 s` single-frame stepping with zero Euler drift.
  - Shared `seed(n)` (`createSeededRng`) governing all shard scatter and ember trajectories — **zero `Math.random()` calls**.
  - `setPausedForScreenshot(true)` freezes `dt = 0` while keeping `depthTarget` pre-pass and `EffectComposer` live for Beat 3a/3b frame capture.
  - `setBloomEnabled(true/false)` confirms crisp unbloomed 3D silhouettes (dark `#12203B`/`#242B38` framing against mid/core values) before selective bloom (`threshold: 1.06`).
  - `setReducedMotion(true)` clamps `uImpactFrame = 0`, zeroes `shake`, and softens chromatic aberration while preserving every 3D mesh, telegraph, and depth-faded floor seam.
- **Quality Tier Fallbacks & Budgets:**
  - **Desktop (`high`):** `uHasDepth = 1.0`, full `ImpactPostPass`, `<= 3` pooled `PointLight`s, peak teamfight draw-call delta `<= 45`.
  - **Mobile (`med`):** `uHasDepth = 0.0` (analytical ground-height fade fallback on R glass wall and E rail), `impactMode: 'lite'` (shockwave + wash only), `<= 1` light, draw-call delta `<= 20`.
  - **Low-End (`low`):** Direct `gl.render`, bloom/post bypassed, `0` lights, crisp flat-lit 3D silhouettes preserved.
- **Hard Technical & Theme Gates:**
  - **Zero Per-Cast Allocations & Zero Leaks:** 100-cast stress test returns `renderer.info.memory.geometries` and `.textures` to baseline (`delta === 0`); all `PointLight` and `ImpactPostPass` uniforms return to `0.0`.
  - **NaN-Safe GLSL:** All `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, and `precision highp float;` guards verified; zero `HalfFloatType` bloom blackouts.
  - **Programmer-Office Theme Check:** Whiteboard marker checklist arc, Jira Action Item card, executive Pep Talk acoustic chevrons, Performance Review scorecard corridor, and frosted-glass 1-on-1 conference room with "DO NOT DISTURB" blinds read unmistakably as office/engineering comedy with zero generic fantasy shapes.
