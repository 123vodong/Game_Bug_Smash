# Ops (`ops`) — Three.js AAA VFX Implementation Brief

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** [`src/three/fx/skills/ops.js`](../../../src/three/fx/skills/ops.js)

---

## 1. Header & Rig Contract

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `ops` / **Ops** — *the DevOps Medic* |
| **Role / Lane** | `Support` / `support` |
| **Attack Type / Range** | `ranged` / `450 px` (`4.50` world units at `S = 0.01`) |
| **Primary Palette** | `colorHex: #ffd23f`, `look.palette: [0xffd23f, 0x333333]` |
| **Office Gear & Theme** | `outfit: vest`, `hat: headlamp`, `prop: wrench`; 200-OK telemetry darts, EKG radar-scan cubes, fiber-optic jumper cables, load-balancer hot-swap rails, blue-green deployment failover containers |
| **3D Rig Type** | `ProcRig` (`P:robot`) via `src/three/units/proc.js` |

### Unified Bone & Socket Anchor Map

| Socket Name | Rig Binding (`ProcRig P:robot`) | VFX Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at tip of right-hand `wrench`/emitter prop (`handslot.r` fallback `(0, 0, 0.48)`) | `AA` telemetry packet dart launch, `Q` sonar cube target relay, `W` fiber-optic jack emitter |
| `hand_r` | `armR` -> `handslot.r` node | Beat 1 anticipation beacon charge and `k.recoil` wrist kick |
| `hand_l` | `armL` -> `handslot.l` node (mirrored `(0, -0.55, 0.05)`) | `E` dual-socket swap rail grip, `R` cluster switch trigger |
| `chest` | Torso `chest` node | `W` catenary cable chassis port, `E` position-swap afterimage core, `k.pulseRim` Fresnel flash |
| `head` | `head` headlamp visor node | `Q` diagnostic sonar chirp flare, `R` cluster telemetry ping |
| `feet` | Root ground plane (`y = 0.04`) | Ground-pinned robot idle chassis, `R` dual blue-green wave origin |

### Gameplay & Sim Event Contract

- Module exports `atk`, `q`, `w`, `e`, `r`, each declaring `upgraded: true` so `router.js` suppresses legacy `skill-presentation.js`, `signature-layers.js`, and `sprites.cast` overlap while preserving authoritative `telegraph.js` footprints.
- **Wire Events Consumed:**
  - `atk` (`{ f, t, r: true }`): Ranged telemetry packet dart (`450 px`).
  - `Q` (`Health Check`): `circle` (`sid, slot: 'q', x, y, r: 200, delay: 300`), `hit` (slow `35%` for `1500 ms`), `heal` (heals Ops per enemy champion hit).
  - `W` (`Hotfix Tether`): `tether` (`tid, sid, to, ms: 5000, color`), `heal` every `500 ms` (ally heal + `40%` self heal; Ops `-25%` MS, ally `+10%` MS), `tetherEnd` (`tid`, via `850 px` break range, recast cancel, or `5000 ms` expiry).
  - `E` (`Hot Swap`): `tp` / `swap` (`sid, slot: 'e', x0, y0, x1, y1, to`) + `buff` (`duration: 2500 ms` shield + `+30%` MS on both Ops and ally).
  - `R` (`Blue-Green Deploy`): `cast` / `allies` / `buff` (`sid, slot: 'r', r: 800, duration: 3000 ms`; heal + shield + `15%` DR + `cc:revive` buff tag for `3000 ms`), plus `revive` / `untarget` (`x, y`, `1000 ms` untargetable reboot at `30%` HP on lethal trigger).
- **Persistent Kit Objects (`objects.js` integration):** Active `tether` upgrades from flat crossed streaks into a braided amber-green fiber-optic catenary jumper cable anchored between Ops' `weapon_tip`/`chest` and ally's `chest`, pulsing LED ferrules every `500 ms`; `cc:revive` standby displays a floating dual blue-green failover container halo around guarded allies until triggered or expired.

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Selective bloom triggers strictly on **Hot Core** (`linear > 1.05`, `UnrealBloomPass` threshold `1.06`).

| Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `AA` | Basic Attack (Ranged) | `Linear Rail` | Twin-fin telemetry packet dart trailing a thin amber heartbeat-waveform ribbon from `RightHand` emitter | `#2B2308` / `#FFD23F` / `#FFF8CC (2.0x)` | Ranged 450 px; socket `RightHand` -> target | 30ms beacon chirp; crisp 200-OK amber pop; fading telemetry tick |
| `Q` | Health Check (`circle`) | `Orthogonal Cage` | Ascending 3D radar-scan cube projecting cross-hatched EKG waveform planes and corner telemetry brackets over the target zone | `#26210B` / `#FFD23F` / `#E0FFF9 (2.5x)` | Range 820 px, radius 200 px, delay 300 ms; slow 35% 1500 ms; heal on hit | 65ms sonar lock tone; crisp amber-cyan EKG pulse sweep + heal siphons back to Ops; fading diagnostic grid ticks |
| `W` | Hotfix Tether (`tether`) | `Catenary Chains` | Braided amber-green fiber-optic jumper cable with sliding status-LED ferrules arcing between Ops and ally | `#182914` / `#7ED957` / `#FFF29C (2.4x)` | Range 600 px, break 850 px, 5000 ms, tick 500 ms; heal + self 40% | 50ms jack plug-in snap; bi-directional emerald pulse beads every 500 ms; clean cable unplug spark |
| `E` | Hot Swap (`swap`) | `Stepped Fractal Arcs` | Twin inverted amber-cyan swap-rail brackets linked by a high-voltage stepped load-balancer arc switching caster and ally | `#122638` / `#7EC8FF` / `#FFF4B8 (2.7x)` | Range 650 px; ally swap + 2500 ms shield & +30% MS | 65ms dual-socket freeze; simultaneous 2-frame optical position-swap flash + lens warp; dual warm chassis afterimages |
| `R` | Blue-Green Deploy (`allies`) | `Cresting Wave` | Dual counter-rotating cobalt-blue and emerald-green deployment curtain waves sweeping outward with floating failover container pods | `#0D263B` / `#39C2FF` / `#B8FFE0 (2.9x)` | Self-centered radius 800 px, 3000 ms; heal + shield + 15% DR + 3s 30% HP revive guard | 90ms cluster switch silence; sweeping two-tone wave crest + container reboot spire on revive trigger; cooling green-blue grid mist |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### Ground-Pinned Idle Loop
- **Cycle Period:** `2.2 s` servo-stabilized hum (`evaluateAt(t)`).
- **Root Pinning:** `feet` remains locked to `y = 0.04` with zero horizontal drift; robotic torso executes a crisp `+/- 2.0%` vertical suspension cycle while the `headlamp` visor subtly scans `+/- 6 deg`.
- **Prop Follow-Through:** Right-hand `wrench` emitter holds a soft resting amber status LED (`0.72` linear — strictly below `1.06` bloom threshold) pulsing gently in sync with the `2.2 s` heartbeat.

### Basic Attack (`AA`) — `atk.upgraded: true`
- **Wind-Up (`0–30 ms`):** `k.recoil(f, 'atk', 0.3)` flicks the right emitter wrist; a miniature amber beacon chirp flashes on `weapon_tip` with `k.pulseRim(f, 0xffd23f, 0.8, 0.14)`.
- **Release & Flight (`speed: 1600 px/s`, `450 px` range):** Launches a pooled twin-fin telemetry packet dart (`#2B2308` matte casing, `#FFD23F` fin trim, `#FFF8CC 2.0x` nose core) trailing a thin amber EKG heartbeat-waveform `createRibbonTrail`.
- **Hit Impact (`atk.hit`):** Snaps a crisp `200-OK` amber pulse pop at target `chest` with `4` seeded status-tick sparks fading over `220 ms`.
- **Miss / Max-Range Path:** Dart packet dissolves smoothly into a horizontal amber telemetry blip and returns its trail to `k.vfxPool`.

---

## 4. Per-Skill 5-Beat Choreography

### `Q` — Health Check (`circle`) | Topology: `Orthogonal Cage`
- **Authoritative Contract:** Wire events `circle` (`x, y`, `r: 200 px`, `delay: 300 ms`, `range: 820 px`), `hit` (slow `35%` for `1500 ms`), and `heal` on Ops when enemy champions are hit. Authoritative `telegraph.js` `200 px` radius ring runs verbatim for `300 ms`.
- **Beat 1 — Anticipation (`0–95 ms`):** Ops angles `weapon_tip` and `head` visor toward target `(x, y)` (`k.recoil(sid, 'q', 0.45)`, `k.pulseRim(sid, 0xffd23f, 1.15, 0.3)`) firing a quick amber telemetry uplink chirp.
- **Beat 2 — Telegraph (`0–235 ms`):** Alongside `telegraph.js`, four dark-chassis corner telemetry brackets (`#26210B` / `#FFD23F`) frame the `200 px` target footprint while a low-alpha cross-hatched diagnostic floor grid initializes.
- **Beat 3 — Pre-Impact Hold + Climax (`235–300 ms` hold = `65 ms`, climax at exact `t = 300 ms`):** Corner brackets lock inward for a `65 ms` sonar lock tone (`holdDip`), then an ascending 3D radar-scan cube erupts upward from the floor at `t = 300 ms` with a crisp `#E0FFF9 (2.5x)` amber-cyan EKG pulse sweep, `k.impactPost` soft radial pulse (`0.18`), and pooled `k.light` (`5.5`).
- **Beat 4 — Sustained Payload (`300–760 ms`):** The 3D orthogonal radar-scan cube elevates `1.6` world units with two intersecting animated EKG waveform shader planes (`createEnergyRibbonMaterial`) and a `DEPTH_FADE_GLSL` floor contact seam. For each enemy champion hit, an emerald-cyan heal siphon ribbon arcs cleanly from victim `chest` back to Ops' `chest` (`heal` event), while slowed targets show faint amber diagnostic lag ticks.
- **Beat 5 — Cooling Aftermath (`760–1250 ms`):** Cube wireframe alpha-erodes from bottom to top into fading diagnostic grid ticks on the arena floor; `k.light` returns smoothly to `0.0`.
- **Test Scene Setup:** Place 2 enemy dummies inside the `200 px` zone and 1 outside at `240 px`; cast `Q` at `700 px` range to verify exact `300 ms` telegraph timing, `65 ms` sonar lock-in, dual heal-siphon ribbons returning to Ops, and clean miss case when cast on empty ground (no heal siphon).

### `W` — Hotfix Tether (`tether`) | Topology: `Catenary Chains`
- **Authoritative Contract:** Wire events `tether` (`tid, sid, to, ms: 5000`), periodic `heal` every `500 ms` (`selfPct: 0.4`), and `tetherEnd` (`tid`) on `850 px` break, recast, or `5000 ms` expiry. Cast range `600 px`.
- **Beat 1 — Anticipation (`0–35 ms`):** `weapon_tip` extends a glowing amber-green fiber-optic connector jack; `k.pulseRim(sid, 0x7ed957, 1.1, 0.22)`.
- **Beat 2 — Telegraph (`35–50 ms`):** Instant-cast compressed green-amber link lock bracket flashes on both Ops' `chest` and target ally's `chest`.
- **Beat 3 — Pre-Impact Hold + Climax (`50 ms` jack plug-in snap + climax):** Connector snaps firmly into ally `chest` after a `50 ms` latch dip, firing a `#FFF29C (2.4x)` plug-in spark and soft emerald rim flash (`k.pulseRim(to, 0x7ed957, 1.25, 0.3)`).
- **Beat 4 — Sustained Payload (`100–5000 ms`, `500 ms` ticks):** A dynamically updated braided fiber-optic jumper cable (`16` instanced catenary segments in `#182914` braided jacket + `#7ED957` translucent light core) sags naturally between Ops and ally, tightening taut and shifting warning-amber as distance approaches `850 px` (`720–850 px` tension band). Every `500 ms` heal tick launches a bright `#FFF29C (2.4x)` status-LED ferrule bead forward to the ally and a smaller `40%` return bead back to Ops.
- **Beat 5 — Cooling Aftermath (`tetherEnd` / `5000 ms`):** Clean jack unplug spark at both sockets (`6` seeded emerald-gold sparks); cable segments dissolve rapidly over `220 ms` with zero residual beam.
- **Test Scene Setup:** Attach `W` to a moving ally dummy at `450 px`, observe three `500 ms` bi-directional LED ferrule heal pulses, then walk ally beyond `850 px` to verify tension-warning tint and clean break spark; repeat with early `W` recast cancel.

### `E` — Hot Swap (`swap`) | Topology: `Stepped Fractal Arcs`
- **Authoritative Contract:** Wire events `tp` / `swap` (`x0, y0, x1, y1, sid, to`) + `buff` (`duration: 2500 ms` shield + `+30%` MS on both champions). Cast range `650 px`.
- **Beat 1 — Anticipation (`0–35 ms`):** Ops raises both `hand_r` and `hand_l` in a dual-rack pull gesture (`k.recoil(sid, 'e', 0.55)`, `k.pulseRim(sid, 0x7ec8ff, 1.3, 0.3)`).
- **Beat 2 — Telegraph (`35–65 ms`):** Twin inverted amber-cyan 3D swap-rail brackets (`[ ]` chassis clamps in `#122638` / `#7EC8FF`) frame Ops at `(x0, y0)` and ally at `(x1, y1)`.
- **Beat 3 — Pre-Impact Hold + Climax (`65 ms` dual-socket freeze + 2-frame climax):** Both rail brackets clamp tight in a `65 ms` simultaneous freeze (`holdDip`), then discharge a `24 fps` stepped high-voltage load-balancer lightning arc (`createLightningStrip`, `#FFF4B8 2.7x` core) linking `(x0, y0)` and `(x1, y1)` alongside a 2-frame optical position-swap flash, `k.impactPost` dual-point lens warp (`0.24`), and pooled `k.light` (`7.0`).
- **Beat 4 — Sustained Payload (`130–2500 ms`):** Twin warm holographic chassis afterimages dissolve at the vacated coordinates while both swapped champions carry sleek `#7EC8FF` / `#FFF4B8` load-balancer shield arcs and `+30%` MS chevron slipstreams for `2500 ms` (`DEPTH_FADE_GLSL` floor rings).
- **Beat 5 — Cooling Aftermath (`450–900 ms` rail + `2500 ms` buff end):** Stepped arc fractures into fading blue-gold telemetry ticks; chassis afterimages alpha-erode vertically; `k.light` returns to `0.0`.
- **Test Scene Setup:** Position an ally dummy `580 px` away across an obstacle/lane; cast `E` to verify simultaneous dual-bracket clamp, `65 ms` freeze, stepped arc spanning exact `(x0, y0) <-> (x1, y1)`, clean dual afterimages, and `2500 ms` buff shield visibility on both units.

### `R` — Blue-Green Deploy (`allies`) | Topology: `Cresting Wave`
- **Authoritative Contract:** Wire events `cast` / `allies` / `buff` (`sid, slot: 'r', r: 800 px, duration: 3000 ms`; heal + shield + `15%` DR + `cc:revive` standby) plus `revive` / `untarget` (`x, y`, `1000 ms` untargetable failover reboot at `30%` HP). Authoritative `800 px` radius matches `telegraph.js`.
- **Beat 1 — Anticipation (`0–90 ms`):** Ops slams both palms outward from `chest` (`k.recoil(sid, 'r', 0.85)`, `k.pulseRim(sid, 0x39c2ff, 1.6, 0.65)`); overhead headlamp switches from amber to alternating cobalt-blue (`#39C2FF`) and emerald-green (`#7ED957`) cluster strobes.
- **Beat 2 — Telegraph (`0–90 ms` instant-cast boundary lock):** Crisp `800 px` perimeter deployment bezel locks on the floor (`#0D263B` dark ring + dual blue/green quadrant ticks) with low interior alpha.
- **Beat 3 — Pre-Impact Hold + Climax (`90 ms` cluster switch silence + 2-frame climax):** After a `90 ms` cluster-switch hush (`holdDip`), two counter-rotating 3D cresting deployment curtain waves (cobalt-blue `#39C2FF` leading crest + emerald-green `#7ED957` secondary crest with `#B8FFE0 2.9x` HDR foam edge) surge outward across the full `800 px` radius; `k.impactPost` fires a smooth `0.30` radial shockwave + subtle blue-green color wash, `k.bloomPulse(0.50, 0.25)`, and `k.light` peaks at `9.5`.
- **Beat 4 — Sustained Payload (`180–3000 ms` + `revive` trigger):** `16` instanced floating failover container pods (`#0D263B` chassis with glowing `#39C2FF`/`#B8FFE0` status bars) ride the cresting waves and settle into protective orbital halos around each guarded ally (`cc:revive`, `DEPTH_FADE_GLSL` floor seams). If an ally suffers lethal damage during the `3000 ms` window (`revive` / `untarget`), a vertical emerald-cyan **Container Reboot Spire** locks over `(x, y)` for `1000 ms` with spinning reboot chevrons and a `#B8FFE0 (2.9x)` restore burst at `30%` HP.
- **Beat 5 — Cooling Aftermath (`3000–3850 ms`):** Deployment wave curtains erode through 2-phase curl flowmap noise into cooling green-blue grid mist; remaining standby pods fold shut and dissolve; `k.light` and `ImpactPostPass` return to `0.0`.
- **Test Scene Setup:** Place 3 allied dummies inside `800 px` (`250 px`, `550 px`, `760 px`) and 1 outside at `860 px`; cast `R` to verify dual counter-rotating wave crests, `800 px` exclusion accuracy, `3000 ms` failover pod halos, and deal lethal damage to Ally 2 at `t = 1.5 s` to verify the `1000 ms` Container Reboot Spire trigger.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute the following scripted combat sequence in the VFX Practice Ground with deterministic `seed(42)`:
1. **Poke & Self-Sustain (`t = 0.0 s`):** Ops stands at `(0, 0)` with 1 ally at `(4.2, 0.5)` and 2 enemy dummies at `(6.5, 0.0)` and `(7.2, 0.6)`. Cast `Q` (`Health Check`) on the enemies; verify `300 ms` telegraph, `65 ms` sonar hold, ascending EKG cube, and dual heal-siphon ribbons returning to Ops.
2. **Basic Attack Weave (`t = 0.6 s`):** Fire `AA` into Enemy 1; verify telemetry dart flight and `200-OK` pop.
3. **Fiber Tether (`t = 1.0 s`):** Cast `W` (`Hotfix Tether`) onto Ally 1; verify `50 ms` jack latch and two `500 ms` bi-directional LED ferrule heal pulses while moving toward `(2.0, 0.0)`.
4. **Emergency Peel Swap (`t = 2.2 s`):** Cast `E` (`Hot Swap`) with Ally 1 while tethered; verify `65 ms` dual-socket freeze, stepped load-balancer arc, seamless position swap without breaking or inverting the active `W` catenary cable, and dual `2500 ms` shields.
5. **Teamwide Failover (`t = 3.0 s`):** Cast `R` (`Blue-Green Deploy`); verify `90 ms` cluster silence, counter-rotating `800 px` blue-green curtain waves, failover container pods on Ops and Ally 1, and trigger lethal damage on Ally 1 at `t = 4.0 s` to verify the `1000 ms` Container Reboot Spire.
6. **Clean Teardown (`t = 6.2 s`):** Confirm `W` tether terminates cleanly at `t = 6.0 s`, `R` reboot spire completes at `t = 5.0 s`, and all pooled lights/materials return to `0.0`.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### Practice Ground Controls & Determinism Hooks
- **Layer Isolation Toggles:** `pose` (`ProcRig` recoil + Fresnel rim), `telegraph` (`telegraph.js` `200 px` / `800 px` rings), `coreMesh` (radar cube, catenary cable, swap brackets, dual curtain waves, container pods), `secondary` (EKG ribbons, LED beads, stepped arc, reboot chevrons), and `opticalPost` (lens warp, wave shockwave, bloom pulse).
- **Scrubbable Timeline:** Pure parametric `evaluateAt(t)` supporting `0.25x–2.0x` playback and `1/60 s` single-frame stepping across every skill including periodic `500 ms` tether pulses and `revive` spire sub-timelines.
- **Reproducibility & Capture Hooks:** `seed(n)` governs all spark bursts and container pod orbits (`Math.random()` banned); `setPausedForScreenshot(true)` holds mid-climax HDR frames live; `setBloomEnabled(false)` verifies crisp `#26210B`/`#FFD23F`/`#39C2FF`/`#7ED957` silhouettes with bloom disabled.
- **Reduced Motion (`setReducedMotion(true)`):** Suppresses `E` lens distortion and camera shake (`shake = 0`), clamps `R` flash accents to soft color washes, and preserves full 3D scan cube, cable, and wave silhouettes.

### Quality Tier Fallback & Hard Budgets
- **Desktop (`high`):** `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` floor seams on scan cube and curtain waves), `UnrealBloomPass(0.32, 0.28, 1.06)`, full `ImpactPostPass`, VFX draw-call delta `<= 45`, `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** `uHasDepth = 0.0` shader fallback, `impactMode = 'lite'` (shockwave + color wash only), `8` container pods instead of `16`, VFX draw-call delta `<= 20`, `<= 1` `PointLight`.
- **Low-End (`low`):** Direct `gl.render`, `0` `PointLight`s, crisp unbloomed 3D core meshes and `telegraph.js` baselines preserved.

### Quantitative QA & Theme Gate
- **Zero-Alloc & Zero-Leak:** 100-cast stress test across `AA/Q/W/E/R` + `revive` triggers returns geometry and texture memory delta to `0`; all `PointLight`s and `ImpactPostPass` uniforms return to `0.0`.
- **NaN-Safe GLSL:** Guarded `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, and `highp float` depth math; zero WebGL console warnings.
- **Programmer-Office Theme Check:** Confirm `200-OK` telemetry dart (`AA`), EKG radar-scan cube (`Q`), braided fiber-optic jumper cable (`W`), load-balancer swap brackets (`E`), and blue-green failover deployment waves (`R`) read unmistakably as DevOps infrastructure with zero generic healing halos or flat glowing rings.
