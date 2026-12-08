# Three.js AAA VFX Champion Brief: Indie (`indie`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
- **Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)
- **Target Module:** [`src/three/fx/skills/indie.js`](../../../src/three/fx/skills/indie.js)
- **Authoritative Data:** `shared/moba/champions.js` (`CHAMPIONS.indie`), `src/three/units/champions.js` (`LOOK.indie`)

---

## 1. Header & Rig Contract

### 1.1 Champion Identity & Authoritative Simulation Contract
- **ID / Name / Title:** `indie` / **Indie** — *the Game Developer*
- **Role / Lane:** Marksman / Bot
- **Blurb:** "Ships in early access. Crits in beta."
- **Attack Type / Range:** Ranged (`500 px`, `5.00 m` at world scale `S = 0.01`)
- **Base Stats (`shared/moba/champions.js`):** HP `550` (+90/lvl), Mana `300` (+36/lvl), AD `60` (+3.5/lvl), AP `0`, Armor `23` (+3.5/lvl), MR `30` (+1.2/lvl), AS `0.67` (+0.022/lvl), MS `330`
- **Passive Kit (`kit.crunch` — Crunch Counter):** Every `3rd` consecutive hit on the same target (or every `2nd` hit during **R `Gold Master`**) detonates bonus max-HP damage (`6%` target max HP, min `20 + 3/lvl`, `0.3x` vs units, capped `150` monster / `100` epic), resets after `3000 ms` idle, and refunds `1000 ms` off **Q (`Tumble`)** cooldown (`qCdRefundMs: 1000`). **W (`Crash Report`)** carries `crunchCount: true` so piercing dialog hits advance the counter.
- **Authoritative Palette Reference:** Primary `#9B6BFF` (`0x9b6bff`), Secondary `#7CF7C8` (`0x7cf7c8`); Flair `c2: 0x7cf7c8`, `g: 0`, `v: 1.2`, `sz: 0.8`, `head: SH.RING`; `ATK_STYLE.indie = { head: SH.RING, speed: 1750, size: 0.23, tLen: 2.3, tW: 0.75, spin: 6, hitCol: 0x9b6bff, hitSh: SH.RING }`.

### 1.2 3D Rig & Unified Socket Anchor Map
- **3D Rig Type:** `ProcRig` (`LOOK.indie = ['P:round', null, null]`, `SIZE_K.indie = [0.95, 0.95]`, `WEAPON_STYLE.indie = 'channel'`)
- **Office Gear (`look`):** Cozy dev `hoodie`, `hat: headphones`, right-hand `prop: joystick` (arcade game-controller prop mounted via `gear.js` onto `handslot.r`).
- **Standard 6-Socket Anchor Contract (`units.getSocketWorldPos` / `units.getSocketBasis`):**

| Socket Name | Rig Node / Local Offset | Primary VFX Attachment Role |
| --- | --- | --- |
| `weapon_tip` | Arcade joystick emitter tip on `this.propMesh` (fallback `handslot.r` `(0, 0, 0.48)`) | AA sprite-bullet muzzle, Q empowered mint shader barrel gleam, W error-dialog launch |
| `hand_r` | `ProcRig` `handslot.r` on `armR` | Rapid fire recoil pivot, Q empowered AA charge ring |
| `hand_l` | `ProcRig` `handslot.l` on `armL` (`(0, -0.55, 0.05)`, `rot.x = PI/2`) | E floppy-disk save drop gesture, R CD-ROM spin-up cue |
| `chest` | `ProcRig` torso core (`chest`) | Q tumble smear shell center, E save-load teleport flash core, R golden CD-ROM halo axis |
| `head` | `ProcRig` headphones head (`head`) | R `Gold Master` orbiting framerate spark crown, Crunch proc target pip alignment |
| `feet` | `ProcRig` root ground contact (`y = 0.04`) | Q `300 px` roll arc floor wake, E `60 px` floppy-disk pedestal ground anchor |

### 1.3 Gameplay & Sim Event Contract (`m.k` Wire Fields)
- **`atk` / `hit` + `crunchHit`:** Ranged basic attack (`speed: 1750`, `500 px`). Every Crunch Counter proc emits `{ k: 'crunchHit', x, y }` (`statusfx.js`) triggering a sharp violet-white crit burst and a subtle `-1s` Q cooldown spark returning to Indie's `weapon_tip`.
- **`dash` (Q `Tumble`):** `{ k: 'dash', sid, slot: 'q', x0, y0, x1, y1, color: 0x9b6bff }` — `300 px` dodge roll empowering the next AA for `3000 ms` (`resetAttack: true`). `indie.js` `q.cast(k, m)` renders the curved violet dodge-roll smear shell and mint primed barrel gleam (`upgraded: true`).
- **`proj` (W `Crash Report`):** `{ k: 'proj', sid, slot: 'w', x, y, dx, dy, speed: 1900, range: 900, width: 80, color: 0xff5a5a }` (piercing, `crunchCount: true`). `indie.js` `w.cast(k, m)` / `w.land(k, m, x, y)` launches the beveled 3D `"FATAL ERROR"` dialog window and OK-button glitch shatter on impact.
- **`obj` / `objEnd` + `tp` (E `Save Point`):** `{ k: 'obj', oid, sid, slot: 'e', kind: 'beacon', x, y, r: 60, ms: 6000, color: 0x7cf7c8 }` placed at self (`range: 0`, `saveHp: true`), plus `{ k: 'tp', sid, slot: 'e', x0, y0, x1, y1, color: 0x7cf7c8 }` on recast within `6000 ms` restoring saved HP. `objects.js` tracks persistent beacon lifetime; `indie.js` `e.cast(k, m)` renders the hovering 3D floppy-disk pedestal and load-screen restore snap.
- **`buff` (R `Gold Master`):** `{ k: 'buff', sid, slot: 'r', ms: 7000, color: 0xffd23f }` — `+25% AS`, Crunch every `2nd` hit for `7000 ms`, resets Q (`resetOnCast: ['q']`). `indie.js` `r.cast(k, m)` drives the radiant spinning golden CD-ROM master halo and 64 orbiting framerate sparks.

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 4, Row 23). Only `Hot Core` values exceed `1.06` to drive selective `UnrealBloomPass`.

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `indie` AA | Basic Attack (Ranged) | `Flocking Swarm` | Tumbling violet-mint low-poly game-engine sprite bullet trailing 3 tiny pixel-frame ghosts from `RightHand` | `#22143B` / `#9B6BFF` / `#D6FFF0 (2.1x)` | Ranged 500 px; socket `RightHand` fire | 25ms trigger snap; crisp violet-mint sprite pop; 4 pixel dust dots |
| `indie` Q | Tumble (`dash`, empower) | `Curved Refractive Dome/Wall` | Violet dodge-roll motion-smear ribbon shell curving 300 px along the roll arc and charging Indie's weapon with a bright mint shader gleam | `#241440` / `#9B6BFF` / `#FFFFFF (2.5x)` | Range 300 px; empowers next AA for 3000 ms + attack reset | 40ms tuck-in; sleek curved violet afterimage shell + primed barrel spark; fading dodge ghost |
| `indie` W | Crash Report (`projectile`, pierce) | `Orthogonal Cage` | Flying 3D beveled red-titlebar "FATAL ERROR" dialog window slicing straight through enemies and stacking Crunch Counter | `#3B0E14` / `#FF535A` / `#FFFFFF (2.6x)` | Range 900 px, speed 1900, width 80 px, pierce; counts toward Crunch Counter | 50ms modal chime; piercing floating dialog box + glitching OK-button shatter on impact; trailing stack-trace strips |
| `indie` E | Save Point (`place`, beacon, recast) | `Architectural Drop` | Rotating hovering 3D floppy-disk save pedestal casting a soft mint checkpoint beam; recast snaps Indie back in a crisp load-screen flash | `#0E3328` / `#7CF7C8` / `#FFFFFF (2.7x)` | Place at self, r 60 px, 6000 ms; recast teleports + restores saved HP | 55ms save chime (recast: 60ms load-bar snap); mint vertical beam + instant restore flash; dissolving pixel sparkles |
| `indie` R | Gold Master (`self`) | `Flocking Swarm` | Radiant spinning golden CD-ROM master disc halo surrounded by 64 orbiting gold-violet frame-rate sparks turbo-charging Crunch Counter | `#382606` / `#FFD23F` / `#FFFCE0 (3.0x)` | Self 7000 ms; +25% AS, Crunch every 2nd AA, resets Q | 85ms gold-disc spin-up; 2-frame golden master shine + orbiting particle swarm; trailing golden build-number glints |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Cycle
- **Cycle Period:** `1.7 s` rhythmic gamer-bop cycle (`evaluateAt(t % 1.7)`), feet planted cleanly at `y = 0.04` (zero drift).
- **Body & Squash/Stretch:** Subtle headphone head-nod (`+-4 deg` pitch) synchronized with gentle hoodie bounce (`scaleY: 1.00 -> 1.02`), thumbing the `hand_r` arcade joystick in two quick directional clicks.
- **Prop Follow-Through:** Joystick handle and mint LED ring lag torso bounce by `2 frames` (`33 ms`). When Q empower is active (`3000 ms`), `weapon_tip` sustains a crisp mint-white shader gleam (`1.15x` mild bloom rim) until the empowered shot fires.

### 3.2 Basic Attack (`AA`) — Low-Poly Sprite Bullet & Crunch Counter
- **Topology:** `Flocking Swarm` (instanced tumbling low-poly pixel-sprite projectile + `3` lagging pixel-frame ghost copies).
- **Beat 1 (Wind-Up, `0-65 ms`):** Quick joystick flick (`recoil(sid, 'atk', 0.3)`), **`25 ms` trigger snap hold** (`[40 ms, 65 ms]`) lighting a crisp `#D6FFF0` pixel glint at `weapon_tip`.
- **Beat 2-3 (Release, Flight & Hit):** Launches at `1750 px/s` up to `500 px` (`285 ms` max flight): a tumbling `#22143B` / `#9B6BFF` low-poly diamond sprite trailed by `3` stepped-opacity pixel-frame ghosts (`100% -> 65% -> 30%`) and `2.1x` `#D6FFF0` core.
  - *Empowered Q AA Variant:* Enlarged `1.25x` mint-white `#7CF7C8` / `#FFFFFF` sprite core with crisp Fresnel shock ring on target hit.
  - *Crunch Counter Progression (Passive):* Hits 1 and 2 stamp compact violet-mint build-pip rings (`1/3`, `2/3`, or `1/2` under R) floating cleanly at target `chest`; the triggering hit (`crunchHit`) pops a crisp `2.6x` `#FFFFFF` / `#9B6BFF` `"BUILD CRUNCH"` burst and arcs a mint `-1s Q` spark back to Indie's `weapon_tip`.
- **Beat 4-5 (Aftermath & Miss Path, `200 ms`):** `4` instanced pixel dust dots scatter and alpha-erode (`g = 0`). On **miss**, the tumbling sprite and its 3 pixel ghosts complete full flight cleanly with zero target pip increment.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

All shaders enforce NaN-safe GLSL (`pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`), `DEPTH_FADE_GLSL` contact seams (`uHasDepth`), `createSeededRng(seed)`, and pooled `k.vfxPool` handles.

### 4.1 Q — Tumble (`dash`, `empower`, `fx: 'tumble'`)
- **Locked Spec:** `Curved Refractive Dome/Wall` | `#241440` / `#9B6BFF` / `#FFFFFF (2.5x)` | Range `300 px` (`3.00 m`), empowers next AA for `3000 ms` (`resetAttack: true`).
- **Beat 1 — Anticipation (`0-40 ms` instant-cast compression):** Indie tucks forward into an acrobatic dodge-roll (`recoil(sid, 'q', 0.55)`), flashing a **`40 ms` tuck-in hold** with a violet Fresnel crouch shell (`pulseRim(sid, 0x9b6bff, 1.2, 0.24)`).
- **Beat 2 — Telegraph (`0-40 ms`):** Crisp `300 px` curved roll-trajectory guideline traces `(x0, y0) -> (x1, y1)` with minimal floor clutter.
- **Beat 3 — Pre-Impact Hold + Climax (`40 ms` tuck -> `160 ms` roll -> snap exit):** Exiting the roll at `(x1, y1)` triggers a sharp `2.5x` `#FFFFFF` / `#7CF7C8` primed-barrel spark on `weapon_tip` (signaling instant attack reset), `bloomPulse(0.40, 0.12)`, and compact `PointLight` (`#9B6BFF`, peak `7.0`, `0.20 s`).
- **Beat 4 — Sustained Payload (Roll Arc + `3000 ms` Empower):** Along the `300 px` path, a sleek arched `Curved Refractive Dome/Wall` violet dodge-roll motion-smear ribbon shell (`createEnergyDomeGeometry` sliced arc with Fresnel rim + `DEPTH_FADE_GLSL` floor graze seam) holds Indie's silhouette curvature for `260 ms`. Simultaneously, a luminous `#7CF7C8` mint shader-gleam ring orbits `weapon_tip` for up to `3000 ms` until consumed by the empowered AA.
- **Beat 5 — Cooling Aftermath (`260-680 ms`):** The curved violet dodge-ghost ribbon erodes cleanly from origin `(x0, y0)` toward `(x1, y1)` via 2-phase curl flowmap into dark `#241440` pixel mist; light decays to `0.0`.
- **Test Scene Setup:** Place Dummy A at `480 px`. Fire AA -> immediately press Q (`Tumble` `300 px` laterally, staying within `500 px` range) -> confirm instant attack-reset empowered AA fires with enlarged mint-white sprite core and advances Crunch Counter. Run a second test letting the `3000 ms` empower expire without attacking to confirm clean gleam fade-out.

### 4.2 W — Crash Report (`projectile`, `pierce`, `fx: 'crashReport'`)
- **Locked Spec:** `Orthogonal Cage` | `#3B0E14` / `#FF535A` / `#FFFFFF (2.6x)` | Range `900 px` (`9.00 m`), `speed: 1900`, `width: 80 px` (`0.80 m`), `pierce: true`, `crunchCount: true`.
- **Beat 1 — Anticipation (`0-50 ms`):** Indie flicks `hand_r` forward like dragging a frozen crash window (`recoil(sid, 'w', 0.6)`), snapping through a **`50 ms` modal-chime hold** as a miniature crimson window frame snaps open at `weapon_tip` (`pulseRim(sid, 0xff535a, 1.1, 0.22)`).
- **Beat 2 — Telegraph (`0-50 ms` + flight):** `kit.line` flashes the exact `900 px` x `80 px` (`9.00 m x 0.80 m`) corridor so allies and enemies read the piercing hitbox cleanly.
- **Beat 3 — Pre-Impact Hold + Climax (`50 ms` chime -> flight `474 ms` -> per-target pierce impact):** Flying 3D beveled red-titlebar `"FATAL ERROR"` dialog box (`0.80 m` width matching exact `width: 80 px`, `#3B0E14` window body, `#FF535A` titlebar, `2.6x` `#FFFFFF` crisp `X` and `OK` button wireframe trim) slices straight through every target without stopping. Each pierced enemy flashes a `2.6x` `#FFFFFF` glitching OK-button shatter burst, triggers `ImpactPostPass` micro-shock (`0.20`), `PointLight` (`#FF535A`, peak `9.0`), and immediately advances Crunch Counter (`crunchCount: true`, firing `crunchHit` if on stack 3 / stack 2 under R).
- **Beat 4 — Sustained Payload (`0-474 ms` flight):** Behind the flying dialog window, two parallel `createRibbonTrail` crimson-white stack-trace strips (`0.80 m` outer edge framing) unspool cleanly at `y = 0.72 m` with scrolling hex-offset erosion lines.
- **Beat 5 — Cooling Aftermath (`320-760 ms`):** At `900 px` max range, the dialog window freezes for `40 ms` ("Not Responding") and shatters cleanly into `12` instanced red-white window-chrome shards and fading stack-trace strips; lights decay to `0.0`.
- **Test Scene Setup:** Line up 3 Dummies (Minion A at `300 px`, Champion B at `550 px` with `2` Crunch pips already stacked, Champion C at `820 px`) plus Dummy D `55 px` off-axis (outside `40 px` half-width). Verify W pierces A, B, and C, detonates Crunch Counter on B (`crunchHit` + `-1s` Q refund spark), misses D, and shatters cleanly at `900 px`.

### 4.3 E — Save Point (`place`, `beacon`, `recast`, `fx: 'savePoint'`)
- **Locked Spec:** `Architectural Drop` | `#0E3328` / `#7CF7C8` / `#FFFFFF (2.7x)` | Place at self (`range: 0`), `r: 60 px` (`0.60 m`), `ms: 6000 ms`, `maxActive: 1`, `saveHp: true`; recast within `6000 ms` teleports Indie back to beacon and restores saved HP.
- **Beat 1 — Anticipation (Plant & Recast Variants):**
  - *Initial Cast (Save):* Indie drops `hand_l` (`recoil(sid, 'e', 0.45)`) stamping a **`55 ms` save-chime hold** at `feet` (`pulseRim(sid, 0x7cf7c8, 1.1, 0.25)`).
  - *Recast (Load Save):* Indie freezes briefly in a **`60 ms` load-bar snap hold** at current position `(x0, y0)` as a crisp mint horizontal progress bar zips `0% -> 100%` across `chest`.
- **Beat 2 — Telegraph:** Authoritative `60 px` (`0.60 m`) radius `telegraph.js` checkpoint ring anchors firmly at `(x1, y1)` with a subtle mint HP-bookmark arc indicating saved health state; on recast, a crisp dashed tether-blink vector connects `(x0, y0)` to `(x1, y1)` for 2 frames so opponents track the rewind clearly.
- **Beat 3 — Pre-Impact Hold + Climax:**
  - *Plant Climax (`55 ms`):* Rotating hovering 3D beveled floppy-disk save pedestal (`#0E3328` dark slate casing, `#7CF7C8` shutter glow, `2.4x` `#FFFFFF` label highlight) drops onto `(x1, y1)` casting a soft vertical mint checkpoint beam with `DEPTH_FADE_GLSL` floor seam and `PointLight` (`#7CF7C8`, peak `7.5`).
  - *Recast Load Climax (`60 ms` load-bar snap):* Instantaneous `2.7x` `#FFFFFF` load-screen flash at both `(x0, y0)` (pixel-dissolve vanish) and `(x1, y1)` (pixel-reassemble arrival + upward mint HP-restore ribbon surge), firing `ImpactPostPass` ring (`0.28`), `bloomPulse(0.46, 0.16)`, and `PointLight` (`#7CF7C8`, peak `12.0`).
- **Beat 4 — Sustained Payload (`0-6000 ms`):** The hovering 3D floppy disk rotates smoothly at `y = 0.55 m` inside a translucent vertical mint checkpoint pillar (`1.9 m` tall, low alpha so it never blocks teamfight clarity), ticking faster during the final `1200 ms` of the `6000 ms` recast window.
- **Beat 5 — Cooling Aftermath (`450 ms` on recast/expiry):** Pedestal and vertical beam alpha-erode into `14` rising mint-white pixel sparkles (`g = +1.4`); lights and `ImpactPostPass` uniforms decay monotonically to `0.0`.
- **Test Scene Setup:** Cast E at `A` at `100%` HP, walk `450 px` to `B`, take `40%` HP damage from a turret/dummy, then press E recast at `t = 3.5 s` — verify `60 ms` load-bar snap, instantaneous frame-to-frame teleport `B -> A`, upward mint HP-restore surge returning to `100%`, and beacon removal. Run a second test letting the `6000 ms` beacon expire unused.

### 4.4 R — Gold Master (`self`, `fx: 'goldMaster'`)
- **Locked Spec:** `Flocking Swarm` | `#382606` / `#FFD23F` / `#FFFCE0 (3.0x)` | Self `7000 ms`; `+25% AS`, Crunch Counter triggers every `2nd` AA (`crunchEvery: 2`), immediately resets Q (`resetOnCast: ['q']`).
- **Beat 1 — Anticipation (`0-85 ms`):** Indie lifts both hands around `chest` as a dark-bronze (`#382606`) prototype disc spins violently up to speed (`recoil(sid, 'r', 0.85)`, `pulseRim(sid, 0xffd23f, 1.5, 0.4)`).
- **Beat 2 — Telegraph (`0-85 ms`):** Compact golden `1.4 m` concentric disc-track SDF ring flashes around `feet` cleanly signaling the `7000 ms` hyper-carry power spike to enemies.
- **Beat 3 — Pre-Impact Hold + Climax (`85 ms` gold-disc spin-up):** **`85 ms` spin-up compression hold** pulls the disc tracks inward, then erupts in a **2-frame `3.0x` `#FFFCE0` golden master shine**, radial `ImpactPostPass` burst (`0.36` + brief warm-gold accent, clamped off under `reducedMotion`), `bloomPulse(0.54, 0.20)`, `shake(0.14)`, and pooled `PointLight` (`#FFD23F`, peak `14.5`). Simultaneously, a sharp `#9B6BFF` / `#FFD23F` Q-reset ring flashes on `weapon_tip`.
- **Beat 4 — Sustained Payload (`85-7000 ms`):** Radiant tilted spinning golden CD-ROM master disc halo (`#FFD23F` specular sheen with iridescent gold-violet data rings) hovers cleanly behind Indie's shoulders (`chest` socket offset), orbited by a single-draw `InstancedMesh` `Flocking Swarm` of `64` gold-violet framerate sparks (`#FFD23F` / `#9B6BFF` / `#FFFCE0`) tracing tight curled spline paths. Every `2nd` AA/W hit fires an amplified golden-violet `crunchHit` proc with `-1s` Q refund sparks.
- **Beat 5 — Cooling Aftermath (`6600-7400 ms`):** CD-ROM halo slows and erodes outward via 2-phase curl flowmap while orbiting framerate sparks trail off into fading golden build-number glints (`v1.0`) and `PointLight` decays cleanly to `0.0`.
- **Test Scene Setup:** Put Q on cooldown first, then cast R (`Gold Master`) near Enemy Dummy A. Verify immediate Q cooldown reset flash on `weapon_tip`, `85 ms` spin-up hold, `64`-spark orbiting CD-ROM halo persisting exactly `7000 ms`, and Crunch Counter firing every `2nd` AA instead of every `3rd`.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this deterministic hyper-carry marksman script (`seed(42)`) against Enemy Champion Dummy A (`450 px`) and Enemy Champion Dummy B (`720 px` behind A):

1. **Save Point Anchor (`t = 0.0 s`):** Cast **E (`Save Point`)** at safe origin `A` (`100%` HP). Verify `55 ms` save-chime drop and rotating hovering 3D floppy-disk checkpoint beam (`6000 ms` timer).
2. **Q Open + 3-Hit Crunch (`t = 0.4-1.4 s`):** Cast **Q (`Tumble`)** forward `300 px` -> immediate empowered **AA** (`1/3` Crunch) -> **W (`Crash Report`)** piercing Dummy A (`2/3` Crunch) and Dummy B (`1/3` Crunch) -> **AA** on Dummy A (`3/3` Crunch!). Confirm `crunchHit` detonation and `-1000 ms` Q refund spark returning to Indie.
3. **R Gold Master Reset (`t = 1.7 s`):** Cast **R (`Gold Master`)** while Q is still on cooldown. Confirm `85 ms` CD-ROM spin-up, immediate Q-reset flash, 64-spark golden halo, and immediate follow-up **Q (`Tumble`)** -> empowered **AA** (`1/2`) -> **AA** (`2/2` Crunch proc in 2 hits!).
4. **Save Point Load Escape (`t = 4.2 s`):** Simulate incoming damage dropping Indie to `50%` HP, then press **E Recast** before `6000 ms` expires. Verify `60 ms` load-bar snap, instantaneous `B -> A` teleport, mint HP-restore ribbon surge back to `100%`, and clean beacon dissolve.
5. **Teardown (`t = 9.2 s`):** Confirm R halo expires cleanly at `t = 8.7 s`, all Crunch pips expire after `3000 ms` idle, and all pooled lights (`0.0`) and `ImpactPostPass` uniforms reset to baseline.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Practice Ground Layer Toggles & Timeline Controls
- **Layer Isolation Toggles:** Separate switches for (1) `ProcRig P:round` Pose & Joystick Recoil, (2) Authoritative `telegraph.js` Hitboxes (Q `300 px`, W `80x900 px`, E `60 px` beacon), (3) Core 3D Topology Mesh (smear shell, dialog window, floppy pedestal, CD-ROM halo), (4) Secondary Sprite Ghosts / 64-Spark Flock / Pixel Dust, and (5) `ImpactPostPass` & Selective Bloom (`setBloomEnabled(bool)`).
- **Scrubbable Determinism (`window.__three.fxDebug`):**
  - `seed(n)` controls all pixel dust, error-dialog shards, and 64-spark CD-ROM orbits via `createSeededRng(n)`.
  - `evaluateAt(t)` scrubs at `0.25x-2.0x` and `1/60 s` single-frame step, verifying E recast teleport across two adjacent frames (`t_load - 1/60` vs `t_load`).
  - `setPausedForScreenshot(true)` freezes VFX age while preserving live `depthTarget` pre-pass and `EffectComposer`.
  - `setReducedMotion(true)` forces `uImpactFrame = 0`, zeroes shake and chromatic aberration, preserving all 3D game-dev prop silhouettes and telegraphs.

### 6.2 Quality Tier Fallbacks & Performance Budgets
- **Desktop (`high`):** `uHasDepth = 1.0`, selective bloom (`1.06` / `0.28` / `0.32 -> 0.55`), full `ImpactPostPass`, `64`-instance R flock (single `InstancedMesh` draw), `<= 45` draw-call delta, `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** `uHasDepth = 0.0`, `impactMode: 'lite'`, R flock capped to `32` instances (still 1 draw call), `<= 20` draw-call delta, `<= 1` `PointLight`.
- **Low-End (`low`):** Direct `gl.render`, `bloom: false`, `impactMode: 'off'`, `0` lights; dark-crimson (`#3B0E14`), dark-violet (`#241440`), and dark-bronze (`#382606`) housings keep dialog windows, floppy disks, and CD-ROM discs clearly readable without bloom.

### 6.3 Automated QA & Programmer-Office Theme Checklist
- **Zero Resource Leaks:** 100-cast cycle (including rapid Q resets, piercing W, and E save/load recasts) returns `geometries` and `textures` delta to `0` with zero WebGL console warnings.
- **Zero NaN Bloom Blackouts:** Bloom-ON vs Bloom-OFF check on E load (`2.7x`) and R (`3.0x`) confirms finite HDR output and zero blackouts.
- **Programmer-Office Theme Audit:** Confirm headphones + arcade joystick rig, low-poly sprite bullets, `"FATAL ERROR"` crash-report dialog box, hovering 3D floppy-disk Save Point, and spinning golden CD-ROM Gold Master halo read unmistakably as indie game-development comedy while keeping world props unobstructed.
