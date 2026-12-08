# Three.js AAA VFX Champion Brief: Growth (`growth`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
- **Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)
- **Target Module:** [`src/three/fx/skills/growth.js`](../../../src/three/fx/skills/growth.js)
- **Authoritative Data:** `shared/moba/champions.js` (`CHAMPIONS.growth`), `src/three/units/champions.js` (`LOOK.growth`)

---

## 1. Header & Rig Contract

### 1.1 Champion Identity & Authoritative Simulation Contract
- **ID / Name / Title:** `growth` / **Growth** — *the Growth Hacker*
- **Role / Lane:** Jungler / Jungle
- **Blurb:** "Everything is a funnel. Including you."
- **Attack Type / Range:** Melee (`125 px`, `1.25 m` at world scale `S = 0.01`)
- **Base Stats (`shared/moba/champions.js`):** HP `605` (+98/lvl), Mana `320` (+36/lvl), AD `62` (+4/lvl), AP `0`, Armor `28` (+4/lvl), MR `32` (+1.6/lvl), AS `0.68` (+0.014/lvl), MS `350`
- **Passive Kit (`kit.stacks`):** Permanent `growth` stacks (`max: 50`, `+0.6 AD` per stack, `keepOnDeath: true`). Earned when **Q (`Growth Loop`)** kills minions (`+1`), small camps (`+1`), medium camps (`+2`), or big camps (`+3`), plus `50%` Q cooldown refund on kill. **W (`Track & Tag`)** and **E (`Viral Burst` >= 80% hold)** apply caster-owned `Tracked` (`6000 ms`) required by **R (`Hockey Stick`)** (`1400 px` target-lock rocket dash).
- **Authoritative Palette Reference:** Primary `#5FD35F` (`0x5fd35f`), Secondary `#FF8A1F` (`0xff8a1f`); Flair `c2: 0x7ee07e`, `g: 2` (rising upward metric sparks), `up: 1.6`, `head: SH.CHEVRON`; `ATK_STYLE.growth = { swing: 'chevron', hitCol: 0x5fd35f, hitSh: SH.CHEVRON }`.

### 1.2 3D Rig & Unified Socket Anchor Map
- **3D Rig Type:** `ProcRig` (`LOOK.growth = ['P:tall:hood', null, null]`, `SIZE_K.growth = [1.0, 0.95]`, `WEAPON_STYLE.growth = 'thrust'`)
- **Office Gear (`look`):** Startup `hoodie` (hooded tall procedural rig), `hat: none`, right-hand `prop: laptop` (mounted via `gear.js` onto `handslot.r`).
- **Standard 6-Socket Anchor Contract (`units.getSocketWorldPos` / `units.getSocketBasis`):**

| Socket Name | Rig Node / Local Offset | Primary VFX Attachment Role |
| --- | --- | --- |
| `weapon_tip` | Front screen edge of `laptop` prop on `this.propMesh` (fallback `handslot.r` `(0, 0, 0.48)`) | AA upward chart-arrow slash origin, Q feedback-loop launch/return node, W UTM dart emitter |
| `hand_r` | `ProcRig` `handslot.r` on `armR` | Laptop thrust pivot, W barcode-scanner aim hand |
| `hand_l` | `ProcRig` `handslot.l` on `armL` (`(0, -0.55, 0.05)`, `rot.x = PI/2`) | E viral-charge compression gesture, R rocket ignition brace |
| `chest` | `ProcRig` torso core (`chest`) | Q kill-stack siphon receiver, E heal-on-hit tether anchor, R `3000 ms` rocket shield shell |
| `head` | `ProcRig` hooded head (`head`) | Overhead `Tracked` beacon spire alignment on targets, growth-stack milestone ping |
| `feet` | `ProcRig` root ground contact (`y = 0.04`) | E `182-338 px` hold-scaled wave origin, R `1400 px` exponential J-curve trench start |

### 1.3 Gameplay & Sim Event Contract (`m.k` Wire Fields)
- **`atk` / `hit`:** Melee basic attack (`swing: 'chevron'`) delivering upward-angled lime chart slashes.
- **`tgt` + `growth` (Q `Growth Loop`):** `{ k: 'tgt', sid, slot: 'q', x0, y0, x1, y1, color: 0x5fd35f }` paired on kill with `{ k: 'growth', sid }` (`statusfx.js`). `growth.js` `q.cast(k, m)` / `q.land(k, m, x, y)` drives the emerald loop spline and kill-triggered AD-orb return siphon (`upgraded: true`).
- **`proj` + `track` (W `Track & Tag`):** `{ k: 'proj', sid, slot: 'w', x, y, dx, dy, speed: 1800, range: 800, width: 70, color: 0xff8a1f }` paired on champion hit with `{ k: 'track', id }` (`statusfx.js`) applying `Tracked` (`6000 ms`) + `Spotted` (`3000 ms`). `growth.js` `w.cast(k, m)` / `w.land(k, m, x, y)` spawns the UTM dart rail and rotating 3D beacon-tag spire.
- **`charge` / `chargeEnd` + `circle` (E `Viral Burst`):** `objects.js` `charge` live record during `200-1200 ms` hold (`moveSlow: 0.4`), followed on release by `{ k: 'circle', sid, slot: 'e', x, y, r: 182..338, delay: 0, color: 0x7ee07e }`. Radius scales `[0.7, 1.3] * 260 = 182..338 px`; at `>= 80%` charge (`>= 1000 ms`), applies `Tracked` (`6000 ms`) to all hit champions and triggers heal siphons (up to `3` hits).
- **`dash` (R `Hockey Stick`):** `{ k: 'dash', sid, slot: 'r', x0, y0, x1, y1, color: 0xffb347 }` — requires caster-owned `Tracked` on target within `1400 px`, travels at `2200 px/s` phasing walls up to `200 px`, `hitRadius: 70 px`, consumes `Tracked`, grants `3000 ms` shield.

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 4, Row 21). Only `Hot Core` values trigger `UnrealBloomPass` above `1.06`.

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `growth` AA | Basic Attack (Melee) | `Angular Cone` | Upward-angled lime chart-arrow slash ripping crisp green-orange metric ticks from `RightHand` | `#153615` / `#5FD35F` / `#E6FFE0 (2.0x)` | Melee 125 px; socket `RightHand` thrust | 35ms upward flick; bright lime slash; tiny rising `+1` sparks |
| `growth` Q | Growth Loop (`target`) | `Spline Tendrils` | Looping emerald feedback-cycle ribbon snapping from Growth to target and whipping back a glowing permanent-AD stack orb on kill | `#123818` / `#5FD35F` / `#D4FFCC (2.6x)` | Range 575 px enemy; 1.35x vs units; permanent AD stack on kill + 50% CD refund | 50ms loop snap; crisp circular metric-ribbon strike + bright lime return siphon on kill; fading loop-arrow trail |
| `growth` W | Track & Tag (`projectile`) | `Linear Rail` | High-speed neon-orange UTM tracking-pixel dart planting a tall rotating 3D beacon-tag spire above the first champion hit | `#3B1E05` / `#FF8A1F` / `#FFF5D6 (2.5x)` | Range 800 px, speed 1800, width 70 px; Tracked 6000 ms + Spotted 3000 ms | 45ms scanner trigger; crisp orange barcode dart + overhead spinning Tracked reticle; drifting UTM sparkle |
| `growth` E | Viral Burst (`circle`, hold) | `Cresting Wave` | Expanding concentric lime-emerald K-factor viral wave swelling over 1.2s hold, erupting into a cascading multi-crest ring that tags at 80%+ charge | `#103318` / `#7EE07E` / `#FFFFFF (2.7x)` | Self hold 200-1200 ms; radius 182-338 px; fullMark >=80% Tracked; heal up to 3 hits | 70ms charge peak compression; explosive emerald wave crest + green siphon tendrils back to Growth; receding metric ripples |
| `growth` R | Hockey Stick (`dash`, toTarget) | `Linear Rail` | Blazing orange-green exponential J-curve rocket rail launching Growth up to 1400 px onto a Tracked champion with roaring afterburner rings | `#3B2206` / `#FFAD33` / `#FFFFFF (3.2x)` | Range 1400 px (needs Tracked), speed 2200, hitRadius 70 px, phase 200 px; 3000 ms shield | 95ms ignition lock-on; 3-frame rocket impact frame + massive exponential-curve contrail + shield flare; smoking orange-lime chart trench |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Cycle
- **Cycle Period:** `1.8 s` hoodie-bouncing startup cycle (`evaluateAt(t % 1.8)`), with `feet` pinned cleanly to `y = 0.04` (zero slide).
- **Body & Squash/Stretch:** Energetic metrics-check sway (`scaleY: 1.00 -> 1.02`, subtle `6 deg` hood bob) as Growth types two quick bursts onto his `hand_r` laptop screen.
- **Prop Follow-Through:** Laptop screen glows softly `#5FD35F` (`0.65x`, below bloom threshold) with a `2-frame` (`33 ms`) hinge lag on torso motion; once per cycle a tiny rising green spark lifts `0.15 m` above the screen to telegraph accumulated `growth` AD stacks (subtle glow boost at `>= 15` and `>= 30` stacks).

### 3.2 Basic Attack (`AA`) — Upward Chart-Arrow Slash
- **Topology:** `Angular Cone` (`createArcRibbonGeometry` pitched `+26 deg` upward like a rising KPI graph).
- **Beat 1 (Wind-Up, `0-90 ms`):** Growth dips `hand_r` laptop low-left (`recoil(sid, 'atk', 0.4)`), pausing for **`35 ms`** (`[55 ms, 90 ms]`) as a sharp lime-orange chart tick illuminates `weapon_tip`.
- **Beat 2-3 (Release & Impact Climax, `90-175 ms`):** Upward diagonal slash (`125 px` reach) rendered with a dark `#153615` backing blade, `#5FD35F` ascending graph ribbon, and `2.0x` `#E6FFE0` arrowhead edge. On hit: 1-frame bright lime impact spark (`starGlint`) + `5` tiny rising `+1` green-orange metric sparks (`g = +2.0` upward buoyancy).
- **Beat 4-5 (Follow-Through & Miss Path, `175-410 ms`):** Ribbon dissolves cleanly from base to arrowhead tip via `flowmap` erosion. On **miss**, the full upward chart slash and rising ticks complete with zero hit-flash on target.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

All shaders enforce NaN-safe GLSL (`pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`), `DEPTH_FADE_GLSL` seams (`uHasDepth`), `createSeededRng(seed)`, and pooled `k.vfxPool` handles.

### 4.1 Q — Growth Loop (`target`, `fx: 'growthHack'`)
- **Locked Spec:** `Spline Tendrils` | `#123818` / `#5FD35F` / `#D4FFCC (2.6x)` | Range `575 px` enemy, `1.35x` damage vs units, permanent AD stack (`+1/+2/+3`) + `50%` CD refund on unit/camp kill.
- **Beat 1 — Anticipation (`0-50 ms` instant-cast compression):** Growth thrusts `weapon_tip` forward (`recoil(sid, 'q', 0.55)`), coiling a tight emerald Mobius-loop spark at the laptop edge (`pulseRim(sid, 0x5fd35f, 1.0, 0.22)`).
- **Beat 2 — Telegraph (`0-50 ms`):** Crisp single-stroke emerald vector spline previews the closed feedback loop connecting Growth's `weapon_tip` to target `chest` within `575 px`.
- **Beat 3 — Pre-Impact Hold + Climax (`50 ms` loop snap):** **`50 ms` loop snap compression** triggers frame-0 impact registration: a closed circular emerald metric-ribbon (`TubeGeometry` / dynamic `createRibbonTrail` with progressive `drawRange`) whips around the target `chest` at `2.6x` `#D4FFCC` HDR peak, firing a `PointLight` (`#5FD35F`, peak `8.5`, `0.22 s`) and crisp `bloomPulse(0.42, 0.14)`.
- **Beat 4 — Sustained Payload (`50-480 ms`):**
  - *Non-Kill Hit:* The curved emerald feedback loop completes one clean orbit around the target with directional chevron UV flow and `DEPTH_FADE_GLSL` ground reflection.
  - *Kill Hit (`growth` event):* Immediately launches a bright `2.8x` `#D4FFCC` permanent-AD stack orb (`1-3` orbiting facets scaled to `stackOnKill: 1/2/3`) racing back along the lower return spline straight into Growth's `chest`, flashing a crisp lime `+AD` rising-chevron halo confirming the `50%` CD refund.
- **Beat 5 — Cooling Aftermath (`480-900 ms`):** Loop ribbon erodes smoothly along its spline length via 2-phase curl flowmap into `8` rising lime-emerald sparks (`g = +2.0`), while lights decay to `0.0`.
- **Test Scene Setup:** Run two back-to-back cases: (1) Cast Q on a full-HP Enemy Champion at `520 px` (verify loop strike without kill siphon); (2) Cast Q on a low-HP Jungle Camp / Minion at `450 px` (verify `1.35x` kill execution, bright lime AD-orb return spline into Growth's `chest`, and `50%` CD refund flash).

### 4.2 W — Track & Tag (`projectile`, `fx: 'trackTag'`)
- **Locked Spec:** `Linear Rail` | `#3B1E05` / `#FF8A1F` / `#FFF5D6 (2.5x)` | Range `800 px`, `speed: 1800`, `width: 70 px`; `Tracked` (`6000 ms`, caster-owned) + `Spotted` (`3000 ms`) on first champion hit.
- **Beat 1 — Anticipation (`0-45 ms`):** `hand_r` snaps up like a handheld barcode scanner (`recoil(sid, 'w', 0.5)`), pinching an orange crosshair beam at `weapon_tip` (`pulseRim(sid, 0xff8a1f, 1.1, 0.2)`).
- **Beat 2 — Telegraph (`0-45 ms` + flight):** `kit.line` projects the authoritative `800 px` x `70 px` (`8.00 m x 0.70 m`) laser-scanner corridor with faint UTM tick marks along the margins.
- **Beat 3 — Pre-Impact Hold + Climax (`45 ms` scanner trigger -> flight `444 ms` max -> impact):** **`45 ms` scanner trigger hold** launches the neon-orange UTM tracking-pixel dart (`createBeamGeometry` core + 3 barcode collar fins + `createRibbonTrail`). On champion hit, a `2.5x` `#FFF5D6` barcode-scan flash snaps vertically across the target, firing a crisp `ImpactPostPass` ring (`0.22`), `PointLight` (`#FF8A1F`, peak `9.0`), and planting the persistent Tracked beacon.
- **Beat 4 — Sustained Payload (Flight + `6000 ms` Tracked Spire):** On hit champion, a tall rotating 3D beacon-tag spire (`0.85 m` above target `head` socket) spins cleanly with glowing `#FF8A1F` UTM reticle fins and a downward `Spotted` radar-pulse ring for the first `3000 ms`, remaining clearly visible to both Growth and the tagged victim for the full `6000 ms` to telegraph **R (`Hockey Stick`)** lock-on eligibility.
- **Beat 5 — Cooling Aftermath (`350 ms` on miss/expiry):** On max-range miss (`800 px`), the dart collapses cleanly into `8` drifting orange UTM sparkles (`g = +1.0`) with zero beacon planted; on `6000 ms` expiry (or R consumption), the overhead spire folds inward and dissolves smoothly.
- **Test Scene Setup:** Place Champion Dummy A at `620 px` and Minion B at `300 px` off-axis. Fire W through open lane to hit Dummy A (verify `Tracked` 6s spinning spire + `Spotted` 3s radar ring), then fire W into empty space (`800 px` miss path) to confirm clean end-of-range sparkle dissolve.

### 4.3 E — Viral Burst (`circle`, `hold`, `fx: 'viralCharge'`)
- **Locked Spec:** `Cresting Wave` | `#103318` / `#7EE07E` / `#FFFFFF (2.7x)` | Self hold `200-1200 ms` (`moveSlow: 0.4`); radius scales `[0.7, 1.3] * 260 = 182..338 px` (`1.82..3.38 m`); `fullMark >= 80%` (`>= 1000 ms`) applies `Tracked` (`6000 ms`); heals on up to `3` targets hit (bugs included).
- **Beat 1 — Anticipation (`0-1200 ms` dynamic hold):** Growth hunches over laptop while concentric lime-emerald K-factor pressure rings swell smoothly around `feet` (`objects.js` `charge` tracking + reactive `pulseRim(sid, 0x7ee07e, 0.8..1.5)`). Crossing the `80%` threshold (`1000 ms`) triggers an unmistakable orange-lime rim snap (`#FF8A1F` inner notch) signaling that `fullMark` Tracked tagging is armed.
- **Beat 2 — Telegraph (`200-1200 ms` hold):** Authoritative `telegraph.js` ground circle expands smoothly from `182 px` (`1.82 m`) to `338 px` (`3.38 m`) in lockstep with server hold fraction, bounded by a crisp SDF K-factor perimeter ring.
- **Beat 3 — Pre-Impact Hold + Climax (`70 ms` charge-peak compression on release):** Releasing E triggers a **`70 ms` inward compression dip** (instant visual punch on frame 0 for authoritative hit parity while the outer wave crest snaps outward via `easeOutExpo`), detonating at `2.7x` `#FFFFFF` crest intensity with radial `ImpactPostPass` wave (`0.30`), `bloomPulse(0.46, 0.16)`, and `PointLight` (`#7EE07E`, peak `11.5`).
- **Beat 4 — Sustained Payload (`0-520 ms` post-release):** Multi-tier 3D `Cresting Wave` (bent curled wave mesh with 2-phase curl-flowmap foam texture and `DEPTH_FADE_GLSL` floor seam) cascades outward to exact release radius (`182..338 px`). Up to `3` hit enemies/bugs immediately emit bright `#5FD35F` curved heal-siphon tendrils whipping back into Growth's `chest`. If released at `>= 80%` charge, every hit enemy champion immediately sprouts the orange `Tracked` overhead beacon spire.
- **Beat 5 — Cooling Aftermath (`520-1050 ms`):** Concentric emerald ripples decelerate and alpha-erode into `#103318` dark metric rings and `14` rising green sparks (`g = +2.0`), with lights fading monotonically to `0.0`.
- **Test Scene Setup:** Place 2 Minions (`160 px`), Champion A (`220 px`), and Champion B (`310 px`). Case 1: Quick tap release at `250 ms` (`~190 px` radius) — verify only the 2 Minions are hit (2 heal siphons), zero `Tracked` marks. Case 2: Full `1200 ms` hold (`338 px` radius) — verify all 4 targets take wave hit, max `3` heal siphons whip back to Growth, and both Champions A & B receive `Tracked` spires.

### 4.4 R — Hockey Stick (`dash`, `toTarget`, `fx: 'hockeyStick'`)
- **Locked Spec:** `Linear Rail` | `#3B2206` / `#FFAD33` / `#FFFFFF (3.2x)` | Range `1400 px` (requires caster-owned `Tracked` on enemyChamp), `speed: 2200`, `hitRadius: 70 px`, `stopAtFirst: true`, `phase.maxWall: 200 px`, `3000 ms` shield, consumes `Tracked`.
- **Beat 1 — Anticipation (`0-95 ms` compressed rocket ignition):** Growth crouches into rocket-launch posture (`recoil(sid, 'r', 1.0)`), firing a blazing `#FFAD33` lock-on vector line directly to the victim's spinning `Tracked` beacon spire (`pulseRim(sid, 0xffad33, 1.6, 0.45)`).
- **Beat 2 — Telegraph (`0-95 ms` + high-speed flight `<= 636 ms`):** Exponential J-curve trajectory rail (`70 px` width) illuminates across terrain (including a bright orange-white phase chevron where crossing walls `<= 200 px`), while the victim's `Tracked` spire pulses urgently.
- **Beat 3 — Pre-Impact Hold + Climax (`95 ms` ignition lock-on -> Rocket Impact):** **`95 ms` ignition lock-on hold** compresses afterburner cones behind `feet`, then erupts Growth down the exponential J-curve rocket rail (`2200 px/s`). At target contact (`hitRadius: 70 px`), the victim's `Tracked` spire shatters in a **3-frame `3.2x` `#FFFFFF` rocket impact frame** (`ImpactPostPass` radial shockwave `0.44` + heat-haze wake + brief high-contrast impact accent, clamped off under `reducedMotion`), `bloomPulse(0.55, 0.22)`, `shake(0.20)`, and pooled `PointLight` (`#FFAD33`, peak `16.0`).
- **Beat 4 — Sustained Payload (Flight + `3000 ms` Shield):** During transit, Growth rides inside a collimated `createBeamGeometry` orange-green afterburner fuselage framed by `6` expanding `createMuzzleRingGeometry` thrust rings and a wide `createRibbonTrail` exponential-curve contrail (flaring sharply with a wall-phase glitch burst when piercing `<= 200 px` walls). On impact, a faceted orange-lime `3000 ms` aerodynamic shield shell (`createEnergyDomeGeometry` + `DEPTH_FADE_GLSL` floor seam) snaps around Growth's `chest`.
- **Beat 5 — Cooling Aftermath (`350-1400 ms`):** Smoking orange-lime chart trench (`#3B2206` scorch line with rising `#FFAD33` / `#5FD35F` chart embers) erodes smoothly via 2-phase curl flowmap; shield dissolves cleanly at `3000 ms` and all lights + `ImpactPostPass` uniforms return to `0.0`.
- **Test Scene Setup:** Place a thin `160 px` jungle wall between Growth and Champion Dummy A at `1100 px`. Case 1: Untracked Dummy A (confirm R cast is blocked). Case 2: Tag Dummy A with W (or full-charge E), then cast R across the `160 px` wall — verify wall-phase glitch burst, `70 px` impact shockwave, `Tracked` spire consumption, and `3000 ms` shield persistence.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this deterministic jungle-gank script (`seed(42)`) across Jungle Camp C (medium bug), thin `160 px` Wall, and Enemy Champion Dummy A:

1. **Camp Stack (`t = 0.0-0.9 s`):** Weave **AA** -> **Q (`Growth Loop`)** killing Jungle Camp C. Confirm `1.35x` unit kill burst, bright lime AD-orb return spline (`+2` permanent Growth stacks), laptop screen glow tick, and `50%` Q cooldown refund flash.
2. **Tag Across Terrain (`t = 1.2 s`):** Fire **W (`Track & Tag`)** at Dummy A (`720 px` away). Confirm `70 px` orange UTM barcode rail plants the spinning 3D `Tracked` beacon spire (`6000 ms`) + `Spotted` radar pulse (`3000 ms`).
3. **Long-Range Rocket Engage (`t = 1.9 s`):** Step behind the `160 px` wall (`1050 px` from Dummy A) and cast **R (`Hockey Stick`)**. Confirm `95 ms` ignition hold, wall-phase burst through `160 px` obstacle, `3.2x` 3-frame rocket climax consuming Dummy A's `Tracked` spire, and `3000 ms` aerodynamic shield wrapping Growth.
4. **Full-Charge Re-Tag & Sustain (`t = 2.6-3.8 s`):** Hold **E (`Viral Burst`)** for full `1200 ms` (`182 -> 338 px` swelling wave, crossing `80%` orange-lime fullMark cue at `1000 ms`) with Dummy A + 2 nearby bugs inside. Release to verify `70 ms` compression wave crest, `3` emerald heal-siphon tendrils whipping to Growth's `chest`, and fresh `Tracked` spire planted back onto Dummy A.
5. **Cleanup (`t = 6.0 s`):** Verify trench scorch, shield, spires, lights (`0.0`), and `ImpactPostPass` uniforms return cleanly to baseline.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Practice Ground Layer Toggles & Timeline Controls
- **Layer Isolation Toggles:** Separate switches for (1) `ProcRig P:tall:hood` Pose & Laptop Recoil, (2) Authoritative `telegraph.js` Hitboxes (W `70x800 px`, E `182-338 px` hold slider, R `1400 px` corridor), (3) Core 3D Topology Mesh, (4) Secondary Trails / Siphon Orbs / Rising Sparks, and (5) `ImpactPostPass` & Selective Bloom (`setBloomEnabled(bool)`).
- **Scrubbable Determinism (`window.__three.fxDebug`):**
  - `seed(n)` governs all rising `+1` sparks, viral wave crests, and rocket trench embers via `createSeededRng(n)`.
  - `evaluateAt(t)` scrubs seamlessly at `0.25x-2.0x` and `1/60 s` step, including interactive E hold-duration scrub (`200 ms`, `800 ms`, `1000 ms`, `1200 ms`).
  - `setPausedForScreenshot(true)` freezes VFX age while keeping `depthTarget` pre-pass and `EffectComposer` active.
  - `setReducedMotion(true)` clamps `uImpactFrame = 0`, zeroes shake and chromatic aberration, preserving rocket rails, beacon spires, and wave silhouettes.

### 6.2 Quality Tier Fallbacks & Performance Budgets
- **Desktop (`high`):** `uHasDepth = 1.0`, selective bloom (`1.06` / `0.28` / `0.32 -> 0.55`), full `ImpactPostPass` (shockwave + heat-haze wake on R), `<= 45` draw-call delta, `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** `uHasDepth = 0.0`, `impactMode: 'lite'` (shockwave + color wash, heat-haze disabled), `<= 20` draw-call delta, `<= 1` `PointLight`.
- **Low-End (`low`):** Direct `gl.render`, `bloom: false`, `impactMode: 'off'`, `0` lights; dark-green (`#103318`) and burnt-amber (`#3B2206`) backing meshes keep every loop ribbon, barcode spire, viral crest, and J-curve rocket legible without bloom.

### 6.3 Automated QA & Programmer-Office Theme Checklist
- **Zero Resource Leaks:** 100-cast cycle (including hold-cancelled E and max-range R dashes) returns `geometries` and `textures` delta to `0` with zero WebGL console warnings.
- **Zero NaN Bloom Blackouts:** Bloom-ON vs Bloom-OFF climax audit on E (`2.7x`) and R (`3.2x`) confirms finite HDR output and zero blackouts.
- **Programmer-Office Theme Audit:** Confirm startup hoodie + laptop weapon, rising KPI chart slashes, feedback-loop AD siphon, orange UTM tracking-pixel barcode spire, K-factor viral wave, and exponential Hockey-Stick J-curve rocket read unmistakably as growth-hacking software comedy with zero generic fantasy motifs.
