# Three.js AAA VFX Champion Brief — Cloudy (`cloudy`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Skill Module:** [`src/three/fx/skills/cloudy.js`](../../../src/three/fx/skills/cloudy.js)

---

## 1. Header & Rig Contract

### 1.1 Champion Metadata & Visual Identity

| Field | Authoritative Value (`shared/moba/champions.js` / `src/three/units/champions.js`) |
| --- | --- |
| **ID / Display Name** | `cloudy` — **Cloudy, the Cloud Engineer** |
| **Role / Lane** | Marksman / Bot |
| **Attack Type / Range** | Ranged (`400 px` in `edge`, `600 px` in `core`; `base.as: 0.66`, `base.ms: 330`) |
| **3D Rig Type** | `ProcRig` (`LOOK.cloudy = ['P:robot:dome', null, null]`), `SIZE_K: [0.95, 0.95]`, `WEAPON_STYLE: 'pulse'` |
| **Office Gear (`look`)** | `outfit: 'hoodie'`, `hat: 'headset'`, `prop: 'tablet'` |
| **Authoritative Palette** | Primary Edge Sky `#3FC6FF` (`0x3fc6ff`), Region Cloud White `#BFE6FF` (`0xbfe6ff`), Core Deep Cerulean `#2A5BD7` (`0x2a5bd7`, `2776023`), Pure Core White `#FFFFFF` |
| **Core Kit Mechanic** | **Dual-Region Stance (`edge` / `core`):** `W` Switch Region cycles `edge` (`range: 400 px`, `+25% AS`, rapid container bursts & Load Spike) and `core` (`range: 600 px`, `-20% AS`, `+15% AD`, long-range cryogenic Cold Storage & Orbital Strike), granting `+10% MS` (`1000 ms`) and empowering the next basic attack. Q and R both transform completely across stances. |

### 1.2 Unified Bone & Socket Anchor Map

All VFX emitters resolve world coordinates via zero-allocation `k.socketPos(id, socketName, outVec3)` and `k.socketBasis(id, socketName, outPos, outDir)` on `ProcRig` (`P:robot:dome` with mirrored `handslot.l` added in Phase 1 and deterministic facing-offset fallback):

| Socket Name | Rig Node Binding (`ProcRig P:robot:dome`) | Primary VFX Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at local `(0, 0, 0.48)` on `handslot.r` (cloud-emitter nozzle) | `AA` Edge packet tracer / Core cryo frost bolt muzzle, `Q (Edge)` Autoscale cone origin, `Q (Core)` Cold Storage lance barrel |
| `hand_r` | `handslot.r` (`armR`) | Empowered next-AA charge halo after `W` Switch Region, Beat 1 nozzle charge |
| `hand_l` | `handslot.l` (`armL` — cloud-ops tablet) | `W` Switch Region meridian-globe projection, `R (Core)` satellite downlink lock tablet |
| `chest` | `chest` dome torso center | `W` region hologram hub, `R (Edge)` Load Spike Grafana arc emitter |
| `head` | `head` glass dome visor | Stance color indicator (bright sky `#3FC6FF` in `edge` vs deep cerulean `#2A5BD7` in `core`), reactive Fresnel rim (`k.pulseRim`) |
| `feet` | Ground contact root (`y = 0.04`) | `E` Spot Instance thruster hop pop & voxel wake, `R (Core)` satellite rail corridor base |

### 1.3 Gameplay & Sim Event Contract (`src/three/fx/skills/cloudy.js`)

The upgraded `cloudy.js` module exports `{ atk, q, w, e, r }` with `upgraded: true` on every slot so `router.js` suppresses legacy 2D flipbooks (`sprites.js`) and boxy `signature-layers.js` bursts while keeping `telegraph.js` authoritative for gameplay fairness.

| Wire Event (`m.k`) / Tag | Authoritative Payload Fields | Handler Binding & Parity Notes |
| --- | --- | --- |
| `atk` (`a.f`, `a.t`, `a.r: true`) | Caster/target IDs | `atk.fire` / `atk.hit`: reads `parseKitTags(caster.buffs).stance` to fire crisp rapid sky-blue `edge` packet tracer (`400 px`) vs heavy crystalline cerulean `core` frost bolt (`600 px`), with extra `#FFFFFF` outer chevron ring on `W`-empowered next AA. |
| `area` (`slot: 'q'`, `fx: 'autoscale'`) | `sid`, `x`, `y`, `a`, `shape: 'cone'`, `len: 330`, `ang: 70 deg`, `delay: 100`, `color: 0x3fc6ff` | `q.cast` + `q.land` (Edge): rapid 12-dart staggered container-instance volley inside exact `330 px / 70 deg` cone. |
| `proj` + `hit` (`slot: 'q'`, `fx: 'coldStorage'`) | `sid`, `x`, `y`, `dx`, `dy`, `range: 900`, `speed: 2000`, `width: 60`, `color: 0x2a5bd7` | `q.cast` + `q.land` (Core): long-range deep-cerulean cryogenic glacier-archive lance trailing crystalline frost ribs. |
| `stance` + `buff` (`slot: 'w'`, `fx: 'regionSwitch'`) + `kit:stance:edge|core` | `sid`, `stance: 'edge' | 'core'`, `color: 0xbfe6ff`, `duration: 1000` | `w.cast`: meridian-globe Fresnel cupola rotating between warm-cyan `edge` and deep-cerulean `core`, igniting empowered weapon ring on `hand_r`. |
| `dash` (`slot: 'e'`, `fx: 'spotHop'`) | `sid`, `x0`, `y0`, `x1`, `y1`, `color: 0xbfe6ff` | `e.cast`: crisp `320 px` thruster hop shedding `20` transient sky-white cloud-node cubes + `1500 ms` `+20% MS` speed ribbons. |
| `buff` (`slot: 'r'`, `fx: 'loadSpike'`) | `sid`, `duration: 5000`, `color: 0x3fc6ff` | `r.cast` (Edge): towering `24 fps` jagged sky-blue CPU-utilization Grafana waveform arcs orbiting `chest` for `5000 ms` (`+35% AS`, `+15% MS`). |
| `area` + `cc` (`slot: 'r'`, `fx: 'orbital'`) | `sid`, `x`, `y`, `a`, `len: 1000`, `w: 140`, `delay: 650`, `color: 0x2a5bd7`; `cc.type: 'disarm'`, `ms: 1200` | `r.cast` + `r.land` (Core): high-altitude satellite downlink laser column sweeping exact `1000 x 140 px` rail after `650 ms`, disarming foes for `1200 ms`. |

### 1.4 Architectural Guardrails

- **Selective HDR Bloom:** `UnrealBloomPass` at `threshold: 1.06`, `radius: 0.28`, base `strength: 0.32` (pulsing up to `0.55` on `Orbital Strike` and `Load Spike` climax). Only Hot Cores (`> 1.05`) trigger bloom; dark cerulean `#051633` / `#0A2638` silhouettes remain crisp with bloom OFF.
- **Depth-Softened Contact Seams:** `W` meridian cupola floor rim, `R (Core)` orbital beam corridor skirt, and `Q (Edge)` muzzle cone base bind `DEPTH_FADE_GLSL` with shared `depthShared` (`uHasDepth = 1.0` desktop, `uHasDepth = 0.0` mobile fallback).
- **Zero-Alloc, NaN-Safe, Deterministic:** Pre-allocated `k.vfxPool` handles and module-level scratch vectors only; guarded `pow(max(0.0001, x), p)` and `normalize(v + vec3(1e-5))`; `k.rng()` exclusively; scrubbable `evaluateAt(t)` timelines.
- **Hard Draw-Call Budget:** Desktop peak delta `<= 45` draw calls (`<= 3` pooled `PointLight`s), Mobile peak delta `<= 20` (`0–1` `PointLight`, `uHasDepth = 0.0`).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact mirror of [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 5, Entry 29 — 7 locked silhouettes covering `AA`, `W`, `E`, and both `Edge` and `Core` variants of `Q` and `R`):

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `cloudy` AA | Basic Attack (Ranged) | `Linear Rail` | Crisp sky-blue edge-packet tracer (Edge) or heavy crystalline cold-tier frost bolt (Core) from `RightHand` nozzle | `#0A2638` / `#3FC6FF` / `#FFFFFF (2.1x)` | Ranged 400 px (stance-scaled); socket `RightHand` | 25ms quick pulse / 40ms Core rail; sharp sky-white spark; cooling mist fleck |
| `cloudy` Q (Edge) | Autoscale Burst (`cone`) | `Angular Cone` | Tight 70-degree high-RPS volley of 12 staggered sky-blue container-instance darts fanning out rapidly in 100ms | `#0B283D` / `#3FC6FF` / `#E0FAFF (2.6x)` | Range 330 px, angle 70 deg, delay 100 ms | 40ms auto-scale hum; dense staggered sky-blue chevron volley + crisp cone muzzle; vanishing packet wakes |
| `cloudy` Q (Core) | Cold Storage (`projectile`) | `Linear Rail` | Long-range deep-cerulean cryogenic glacier-archive lance trailing crystalline frost ribs across 900 px | `#071E38` / `#2A5BD7` / `#D6F6FF (2.8x)` | Range 900 px, speed 2000, width 60 px | 60ms cryo-chamber latch; razor glacial blue lance + frost refraction wake; drifting sub-zero ice dust |
| `cloudy` W | Switch Region (`stance`) | `Curved Refractive Dome/Wall` | Translucent meridian-globe hologram snapping around Cloudy as region coordinates rotate between warm-cyan Edge and deep-blue Core | `#0E2A3D` / `#BFE6FF` / `#FFFFFF (2.4x)` | Self cycle `edge`/`core`; +10% MS 1000 ms; empowers next AA | 45ms DNS route switch; glowing longitude-latitude cupola flash + empowered weapon ring; fading globe grid |
| `cloudy` E | Spot Instance (`dash`) | `Flocking Swarm` | Crisp 320 px thruster hop shedding 20 transient sky-white cloud-node cubes that vanish cleanly behind the speed boost | `#0E2B3D` / `#BFE6FF` / `#FFFFFF (2.5x)` | Range 320 px; +20% MS 1500 ms | 40ms thruster pop; crisp cloud-cube jet trail + speed ribbons; evaporating white voxels |
| `cloudy` R (Edge) | Load Spike (`self`) | `Stepped Fractal Arcs` | Jagged sky-blue CPU-utilization spike waveforms arcing vertically around Cloudy like a maxed-out Grafana dashboard for 5s | `#0A243B` / `#3FC6FF` / `#FFFFFF (2.9x)` | Self 5000 ms; +35% AS, +15% MS | 75ms spike threshold alarm; towering 24fps jagged sky-blue metric arcs + rapid-fire glow; cooling blue spark trail |
| `cloudy` R (Core) | Orbital Strike (`line`) | `Linear Rail` | High-altitude satellite downlink column sweeping down a 1000x140 px glacial-cyan rail that fries enemy weapons in a 1.2s disarm | `#051633` / `#2A5BD7` / `#FFFFFF (3.2x)` | Range 1000 px, width 140 px, delay 650 ms; disarm 1200 ms | 100ms orbital lock silence; 3-frame white-cerulean laser column + blinding optical shockwave; frosted scorched lane |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop

- **Cycle Period:** `1.65 s` deterministic robotic hover-step cycle evaluated via `evaluateAt(t % 1.65)`.
- **Pose & Squash/Stretch:** `P:robot:dome` chassis stays locked over `feet` (`y = 0.04`, zero drift). Dome `head` bobs gently (`0.020 m` amplitude, `1.012 / 0.988` torso compression).
- **Prop Follow-Through & Stance Read:** `hand_l` cloud-ops tablet angles upward with `2-frame` delay; `weapon_tip` emitter vents subtle stance cues (`0.75x` mid-value, zero bloom): fast pale-sky heartbeat ticks in `edge`, slow crystalline sub-zero frost vapor wisps in `core`. After casting `W`, an unmistakable spinning `#FFFFFF` empowered telemetry ring locks around `weapon_tip` until the next `AA` fires.

### 3.2 Basic Attack (`AA` — Dual-Stance Packet Tracer / Cold-Tier Frost Bolt)

- **Topology:** `Linear Rail` (stance-adaptive projectile).
- **Palette:** Dark `#0A2638` / Mid `#3FC6FF` (Edge) or `#2A5BD7` (Core) / Hot Core `#FFFFFF (2.1x)`.
- **Edge Stance Breakdown (`range: 400 px`, rapid `+25% AS`):**
  1. **Wind-up (`0–25 ms`):** Snappy `k.recoil(sid, 'atk', 0.25)` wrist pulse; crisp sky-blue chevron flash at `weapon_tip`.
  2. **Release & Trail:** Sleek sky-blue edge-packet chevron dart (`1900 px/s`) towing a tight thin `createRibbonTrail` (`0.14 m` wide, `#3FC6FF` -> `#FFFFFF` core).
  3. **Hit Impact:** Sharp sky-white directional spark + 3 cooling mist flecks (`k.rng()`).
- **Core Stance Breakdown (`range: 600 px`, heavy `-20% AS`, `+15% AD`):**
  1. **Wind-up (`0–40 ms`):** Deliberate `k.recoil(sid, 'atk', 0.42)` cryo-rail lock; twin frost crystals clamp onto `weapon_tip`.
  2. **Release & Trail:** Elongated crystalline cold-tier frost bolt (`#071E38` spine, `#2A5BD7` ice fins, `#FFFFFF (2.1x)` inner core, `2100 px/s`) leaving a wider frosted refraction ribbon.
  3. **Hit Impact:** Crisp glacial shatter cross + 6 sub-zero ice chips + brief `PointLight` (`peak 6`, `0.15 s`).
- **W-Empowered AA & Miss Path:** When empowered by `W`, adds a bright `#FFFFFF` outer DNS-packet halo on launch and `+35%` impact spark intensity. On miss/vanish, bolts dissipate cleanly via curl erosion with zero hit light.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R` + Variants)

### 4.1 `Q (Edge)` — Autoscale Burst (`cone`, `Angular Cone`)

- **Authoritative Spec:** `range: 330 px` (`3.3 m`), `angle: 70 deg`, `delay: 100 ms`, `cd: 4 s`, wire `area` (`shape: 'cone'`, `fx: 'autoscale'`).
- **Beat 1 (Anticipation, `0–60 ms`):** Cloudy braces `weapon_tip` forward (`k.recoil(sid, 'q', 0.4)`); emitter splits into 3 brief micro-nozzle fins humming with sky-blue RPS ticks; `k.pulseRim(sid, 0x3fc6ff, 1.15, 0.2)`.
- **Beat 2 (Telegraph, `0–60 ms`):** Authoritative `telegraph.js` draws exact `330 px / 70 deg` cone wedge, layered with crisp SDF container-pod fan guide lines (`#0B283D` backing, `#3FC6FF` perimeter ticks).
- **Beat 3 (Pre-Impact Hold + Climax, `60–100 ms` hold -> `100 ms` volley):** `40 ms` auto-scale hum dip (`holdDip`), then unleashes a tight high-RPS volley at exact `t = 100 ms`: crisp `#E0FAFF (2.6x)` 70-degree muzzle flash fan (`createArcRibbonGeometry`), `k.bloomPulse(0.44, 0.12)`, `k.light(..., 0x3fc6ff, 11, 0.22)`.
- **Beat 4 (Sustained Payload, `100–380 ms`):** Single `InstancedMesh` volley of `12` staggered sky-blue container-instance darts (`#0B283D` chassis, `#3FC6FF` chevron hull, `#E0FAFF (2.6x)` nose tip) fans outward across the exact `70 deg` arc to `330 px` with `DEPTH_FADE_GLSL` floor spray wakes and brief curl-flowmap packet vapor trails.
- **Beat 5 (Cooling Aftermath, `380–720 ms`):** Darts dissolve into vanishing packet wakes at `3.3 m` cone rim via alpha erosion; muzzle vapor fades; `PointLight` decays to `0.0`.
- **Test Scene Setup:** Place 2 dummies inside the `330 px / 70 deg` wedge (`180 px` center and `300 px` near the `35 deg` flank) and 1 dummy at `370 px` (beyond tip). Verify exact cone spread and zero hits past `330 px`.

### 4.2 `Q (Core)` — Cold Storage (`projectile`, `Linear Rail`)

- **Authoritative Spec:** `range: 900 px`, `speed: 2000 px/s` (`450 ms` max flight), `width: 60 px`, `cd: 6 s`, wire `proj` + `hit` (`fx: 'coldStorage'`).
- **Beat 1 (Anticipation, `0–60 ms` compressed):** Cloudy clamps `hand_l` tablet beside `weapon_tip` (`k.recoil(sid, 'q', 0.55)`); sub-zero cerulean frost crystals snap radially inward around the barrel; `k.pulseRim(sid, 0x2a5bd7, 1.3, 0.25)`.
- **Beat 2 (Telegraph, `0–85 ms`):** Razor `900 x 60 px` glacial sightline flashes downrange via `telegraph.js` + crisp crystalline center rail.
- **Beat 3 (Pre-Impact Hold + Climax, `0–60 ms` hold -> `60 ms` launch & impact climax):** `60 ms` cryo-chamber latch compression followed by a razor `#D6F6FF (2.8x)` glacial muzzle recoil ring (`createMuzzleRingGeometry`), `k.bloomPulse(0.46, 0.14)`, `k.light(..., 0x2a5bd7, 12, 0.24)`. On `hit` (or max-range `onEnd`), triggers a crisp sub-zero crystalline shatter burst (`k.impactPost` compact frost shockwave).
- **Beat 4 (Sustained Payload, `60–510 ms`):** Elongated deep-cerulean cryogenic glacier-archive lance (`createBeamGeometry` + faceted `#071E38` / `#2A5BD7` beveled frost fins + `#D6F6FF (2.8x)` needle core) streaks `900 px` trailing a dynamic `createRibbonTrail` of refracting frost ribs.
- **Beat 5 (Cooling Aftermath, `510–980 ms`):** Frost ribbon erodes tail-to-head via curl flowmap; 10 sub-zero ice-dust flakes drift downward and melt to zero alpha; `PointLight` decays to `0.0`.
- **Test Scene Setup:** Switch to `core` stance, fire `Q (Core)` at a dummy at `680 px` (hit case) and down an empty `900 px` corridor (miss case). Confirm crisp visual distinction from `Q (Edge)` and exact `60 px` width parity.

### 4.3 `W` — Switch Region (`stance`, `Curved Refractive Dome/Wall`)

- **Authoritative Spec:** `self`, `mana: 0`, `cd: 4 s`, cycles `edge <-> core`, `+10% MS (1000 ms)`, empowers next `AA`, wire `stance` + `buff` (`fx: 'regionSwitch'`).
- **Beat 1 (Anticipation, `0–45 ms` compressed):** Cloudy taps `hand_l` tablet and snaps `weapon_tip` upward (`k.recoil(sid, 'w', 0.3)`); longitude/latitude grid rings begin spinning around `chest`.
- **Beat 2 (Telegraph, `0–45 ms`):** Clean `1.2 m` equator ring ticks beneath `feet` (`#BFE6FF`).
- **Beat 3 (Pre-Impact Hold + Climax, `0–45 ms` hold -> `45 ms` DNS swap):** `45 ms` DNS route-switch pause where the globe wireframe snaps `90 deg` to the target region coordinate: `#FFFFFF (2.4x)` meridian flash, `k.bloomPulse(0.40, 0.12)`, `k.pulseRim(sid, nextColor, 1.35, 0.35)` (`0x3fc6ff` for Edge, `0x2a5bd7` for Core), and immediate ignition of the empowered weapon ring on `weapon_tip`.
- **Beat 4 (Sustained Payload, `45–1000 ms`):** Translucent curved meridian-globe hologram (`createEnergyDomeMaterial`, `#0E2A3D` dark grid base, `#BFE6FF` Fresnel latitude/longitude arcs, `DEPTH_FADE_GLSL` glowing floor contact seam) briefly wraps Cloudy (`450 ms` full cupola transitioning into sleek `+10% MS` heel ribbons for the remainder of `1000 ms`).
- **Beat 5 (Cooling Aftermath, `450–1050 ms`):** Meridian grid lines erode longitudinally into pale-cyan coordinate ticks; speed ribbons taper cleanly; light decays to `0.0`.
- **Test Scene Setup:** Cycle `W` twice (`edge -> core` at `t = 0.5 s`, fire empowered Core `AA` at `t = 1.2 s`, then `core -> edge` at `t = 4.6 s`, fire empowered Edge `AA` at `t = 5.2 s`). Confirm head visor hue, range ring (`400 <-> 600 px`), and empowered weapon halo all synchronize accurately.

### 4.4 `E` — Spot Instance (`dash`, `Flocking Swarm`)

- **Authoritative Spec:** `range: 320 px`, `+20% MS (1500 ms)`, wire `dash` (`fx: 'spotHop'`).
- **Beat 1 (Anticipation, `0–40 ms` compressed):** Cloudy bends knees and fires dorsal thruster jets (`k.recoil(sid, 'e', 0.45)`); crisp sky-white air-intake ring pinches at `feet`.
- **Beat 2 (Telegraph, `0–40 ms`):** Clean `320 px` hop trajectory chevrons flash along `(x0, y0) -> (x1, y1)`.
- **Beat 3 (Pre-Impact Hold + Climax, `0–40 ms` hold -> `40 ms` thruster pop):** `40 ms` thruster-pop compression snaps into a clean `#FFFFFF (2.5x)` launch jet burst at `(x0, y0)` (`k.bloomPulse(0.42, 0.12)`, `k.light(..., 0xbfe6ff, 10, 0.22)`), followed by a crisp landing vent pulse at `(x1, y1)`.
- **Beat 4 (Sustained Payload, `40–1500 ms`):** Single `InstancedMesh` flocking swarm of `20` transient sky-white cloud-node cubes (`#0E2B3D` recessed faces, `#BFE6FF` glowing edges, `#FFFFFF (2.5x)` inner voxel core) sheds cleanly along the `320 px` hop arc while twin sleek cyan speed ribbons trail `feet` for the `1500 ms` `+20% MS` boost.
- **Beat 5 (Cooling Aftermath, `360–1550 ms`):** Shed cloud-node cubes spin upward and evaporate cleanly via alpha erosion (evoking preempted spot instances spinning down); speed ribbons taper to `0.0` at `1500 ms`; light decays to `0.0`.
- **Test Scene Setup:** Hop `E` `320 px` across open lane and against a thin wall obstacle (`t = 0.5 s`) while running for `1.5 s` afterward. Verify 20-cube swarm dissolves cleanly without lingering instances and speed ribbons last exact `1500 ms`.

### 4.5 `R (Edge)` — Load Spike (`self`, `Stepped Fractal Arcs`)

- **Authoritative Spec:** `self`, `duration: 5000 ms`, `+35% AS`, `+15% MS`, wire `buff` (`fx: 'loadSpike'`).
- **Beat 1 (Anticipation, `0–75 ms` compressed):** Cloudy slams `hand_l` tablet to trigger an auto-scaling alarm (`k.recoil(sid, 'r', 0.65)`); 4 vertical sky-blue threshold guide bars snap up around `feet`; `k.pulseRim(sid, 0x3fc6ff, 1.5, 0.45)`.
- **Beat 2 (Telegraph, `0–75 ms`):** Crisp `1.5 m` dashboard grid footprint ticks around `feet` with rising metric baseline bars.
- **Beat 3 (Pre-Impact Hold + Climax, `0–75 ms` hold -> `75 ms` threshold spike):** `75 ms` spike-threshold alarm hush (`holdDip`), then erupts at `t = 75 ms`: towering `24 fps` `#FFFFFF (2.9x)` jagged CPU-utilization waveform arcs shoot `2.6 m` upward around Cloudy, `k.impactPost` crisp radial energy ripple, `k.bloomPulse(0.52, 0.22)`, `k.light(..., 0x3fc6ff, 15, 0.35)`.
- **Beat 4 (Sustained Payload, `75–5000 ms`):** Four vertical quantized `createLightningStrip` Grafana-style sawtooth metric waveforms (`#0A243B` graph backing, `#3FC6FF` saturated load line, `#FFFFFF (2.9x)` ceiling spikes) continuously orbit Cloudy's `chest` at `24 fps` for `5000 ms`, pulsing higher on every rapid-fire `AA` shot while dual sky-blue overclock ribbons stream from `weapon_tip` and `feet`.
- **Beat 5 (Cooling Aftermath, `5000–5520 ms`):** Metric waveform amplitude throttles back down to baseline `0.0`, shattering into 12 cooling blue spark motes that drift upward and vanish; `PointLight` decays cleanly to `0.0`.
- **Test Scene Setup:** Start in `edge`, activate `R (Edge)` Load Spike, fire 6 rapid `AA` shots while kiting with `E` Spot Instance across `5000 ms`. Verify waveform arcs follow Cloudy cleanly at high movement speed and terminate cleanly at `5000 ms`.

### 4.6 `R (Core)` — Orbital Strike (`line`, `Linear Rail`)

- **Authoritative Spec:** `range: 1000 px`, `width: 140 px`, `delay: 650 ms`, `disarm: 1200 ms`, wire `area` (`fx: 'orbital'`) + `cc` (`type: 'disarm'`).
- **Beat 1 (Anticipation, `0–180 ms`):** Cloudy locks `hand_l` tablet skyward and aims `weapon_tip` downlane (`k.recoil(sid, 'r', 0.85)`); an orbital telemetry uplink beam shoots straight up from `weapon_tip` to `y = 12 m`; `k.pulseRim(sid, 0x2a5bd7, 1.6, 0.5)`.
- **Beat 2 (Telegraph, `0–550 ms`):** Authoritative `telegraph.js` renders exact `1000 x 140 px` (`10.0 m x 1.4 m`) corridor, overlaid with a sweeping satellite-downlink reticle SDF (`createSdfSigilMaterial`) where twin cerulean focusing rails converge smoothly from outer width `1.4 m` toward centerline.
- **Beat 3 (Pre-Impact Hold + Climax, `550–650 ms` hold -> `650 ms` downlink fire):** Full `100 ms` orbital-lock silence where corridor alpha dips (`holdDip`) and a hairline `#FFFFFF` targeting laser freezes down the `1000 px` centerline, then detonates at exact `t = 650 ms`: 3-frame blinding `#FFFFFF (3.2x)` white-cerulean laser column sweeping the entire `1000 x 140 px` rail, `k.impactPost` full-lane radial shockwave + 2-frame high-contrast cerulean-white impact accent (off under `reducedMotion`), `k.bloomPulse(0.55, 0.28)`, `k.light(..., 0x2a5bd7, 20, 0.45)`, `k.shake(0.22)`.
- **Beat 4 (Sustained Payload, `650–1250 ms` + `1200 ms` disarm):** Multi-layer volumetric orbital rail (`createVolumetricBeamMaterial` + twin helical cryo-downlink ribbons via `createBeamHelixGeometry`, `#051633` outer dark envelope, `#2A5BD7` glacial sheath, `#FFFFFF (3.2x)` collimated beam core, `DEPTH_FADE_GLSL` floor contact seam) sweeps from near to far along `1000 px` accompanied by a descending overhead satellite-beam column. Every disarmed enemy champion carries crackling frozen weapon-lock shackles around `hand_r` / `weapon_tip` for `1200 ms`.
- **Beat 5 (Cooling Aftermath, `1250–2050 ms`):** Beam cylinder pinches inward to a hairline and dissolves via 2-phase curl flowmap erosion; frosted scorched lane (`10.0 m x 1.4 m`) cools from `#2A5BD7` frost glare to `#051633` rime and fades; 16 drifting glacial embers vanish; `PointLight` returns to `0.0`.
- **Test Scene Setup:** Switch to `core` stance, place 3 enemy champion dummies along a `1000 x 140 px` lane (`250 px`, `600 px`, `940 px`) plus 1 dummy `25 px` outside lateral width. Verify exact `650 ms` fire sync, `1000 x 140 px` parity, and `1200 ms` disarm cuffs on all 3 inside targets.

---

## 5. Combo, Stance & State-Transition Verification Flow

Run this end-to-end dual-region marksman verification script (`seed(42)`) in the VFX Practice Ground:

1. **Core Artillery Opener (`t = 0.0–2.4 s`):** Start in `edge`, immediately press `W` Switch Region (`t = 0.0 s`) to enter `core` (`range: 600 px`). Fire `W`-empowered Core `AA` (`t = 0.3 s`) -> fire `Q (Core)` Cold Storage glacial lance (`900 px`, `t = 0.7 s`) -> call `R (Core)` Orbital Strike (`1000 x 140 px`, `650 ms` delay, `t = 1.2 s`) across 2 enemy dummies to apply `1200 ms` disarm.
2. **Reposition & Swap to Edge (`t = 2.6–4.5 s`):** Cast `E` Spot Instance (`320 px` hop shedding `20` cloud-node cubes + `1500 ms` `+20% MS`) to close distance -> press `W` Switch Region (`t = 4.2 s` after `4 s` CD) cycling `core -> edge` (`range: 400 px`, `+25% AS`). Verify meridian-globe rotation, head visor hue shift, and fresh empowered weapon ring.
3. **Edge Close-Range Melt (`t = 4.6–9.8 s`):** Fire `W`-empowered Edge `AA` -> cast `Q (Edge)` Autoscale Burst (`330 px / 70 deg` 12-dart cone) -> activate `R (Edge)` Load Spike (`5000 ms` Grafana CPU-spike waveform arcs, `+35% AS`, `+15% MS`) -> weave continuous rapid Edge `AA` + second `Q (Edge)` (`4 s` CD) while kiting.
4. **Mid-Buff Stance Toggle Check:** Toggle `W` once mid-`Load Spike` (`t = 8.4 s`) to confirm `R (Edge)` waveform arcs continue cleanly for their remaining duration while `AA` and `Q` seamlessly swap to `core` silhouettes with zero shader flicker or leaked pool handles.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Practice Ground Controls & Deterministic Runtime Hooks

- **Layer Isolation Toggles:** Individual switches for `Pose / Visor Stance`, `Telegraph (telegraph.js)`, `Core 3D Mesh (Cone / Lance / Globe / Beam)`, `Instanced Cubes & Grafana Arcs`, `Depth Seam (DEPTH_FADE_GLSL)`, and `Optical Post (ImpactPostPass + Bloom)`.
- **Timeline & Determinism API (`window.__three.fxDebug`):**
  - `evaluateAt(t)`: Frame-accurate parametric scrubbing (`0.25x–2.0x` and `1/60 s` steps) across both `edge` and `core` variants.
  - `seed(n)`: Deterministic `createSeededRng(n)` for `24 fps` Grafana spike waveforms, `20`-cube spot hops, and ice-dust drift (`Math.random()` strictly banned).
  - `setPausedForScreenshot(true)`: Freezes `dt = 0` while preserving `depthTarget` pre-pass and `EffectComposer` for Beat 3a/3b HDR captures.
  - `setBloomEnabled(bool)`: Live toggle verifying crisp dark-cerulean to sky-blue silhouette legibility when bloom is OFF.
  - `setReducedMotion(true)`: Clamps `uImpactFrame = 0`, zeroes `k.shake`, disables chromatic aberration on `Orbital Strike` while retaining all 3D beams, cones, globes, cubes, and telegraphs.

### 6.2 Quality Tier Fallbacks & Budget Gate

| Check | Desktop (`high`) | Mobile (`med`) | Low-End (`low`) |
| --- | --- | --- | --- |
| Peak VFX draw call delta | `<= 45` | `<= 20` | `<= 12` |
| Depth soft-fade (`DEPTH_FADE_GLSL`) | Enabled (`uHasDepth = 1.0`) | Fallback (`uHasDepth = 0.0`) | Fallback (`uHasDepth = 0.0`) |
| `Q (Edge)` Darts / `E` Cubes | `12` darts / `20` cubes | `8` darts / `12` cubes | `6` darts / `8` cubes |
| Optical `ImpactPostPass` | Full orbital shockwave + impact accent | Lite shockwave + color wash only | Bypassed |
| Pooled `PointLight`s | `<= 3` (`0.0` at rest) | `<= 1` (`0.0` at rest) | `0` |

### 6.3 Acceptance Gate Checklist

- [ ] All 7 locked silhouettes (`AA Edge/Core`, `Q Edge/Core`, `W`, `E`, `R Edge/Core`) match [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) with zero generic glowing circles.
- [ ] Every skill executes the full 5-beat timing curve (`100 ms` orbital lock on `R Core`, `75 ms` spike alarm on `R Edge`, `40–60 ms` holds on `Q/W/E`) with selective HDR bloom (`threshold: 1.06`) restricted to Hot Cores.
- [ ] Zero per-frame allocations (`new THREE.*`), zero `Math.random()`, zero `NaN` GLSL operations, and verified `dispose()` teardown.
- [ ] Authoritative `telegraph.js` hitboxes (`330/70deg`, `900x60`, `320`, `1000x140`, AA `400/600`) match visual geometry with `0 px` drift.
- [ ] Programmer-office cloud-engineering theme reads unmistakably: container-instance autoscale darts, cryogenic Cold Storage glacier archive, meridian region-switch globe, transient Spot Instance cubes, Grafana CPU Load Spike arcs, and Orbital Strike satellite downlink.
