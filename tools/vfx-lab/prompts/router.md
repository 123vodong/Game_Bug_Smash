# Three.js AAA VFX Champion Brief — Router (`router`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Skill Module:** [`src/three/fx/skills/router.js`](../../../src/three/fx/skills/router.js)

---

## 1. Header & Rig Contract

### 1.1 Champion Metadata & Visual Identity

| Field | Authoritative Value (`shared/moba/champions.js` / `src/three/units/champions.js`) |
| --- | --- |
| **ID / Display Name** | `router` — **Router, the Network Engineer** |
| **Role / Lane** | Marksman / Bot |
| **Attack Type / Range** | Ranged (`500 px`, `base.as: 0.66`, `base.ms: 330`) |
| **3D Rig Type** | `ProcRig` (`LOOK.router = ['P:block', null, null]`), `SIZE_K: [0.95, 1.0]`, `WEAPON_STYLE: 'pulse'` |
| **Office Gear (`look`)** | `outfit: 'polo'`, `hat: 'lanyard'`, `prop: 'cable'` |
| **Authoritative Palette** | Primary `#2EE6A6` (`0x2ee6a6`, Link-Up Mint), Rack Slate `#1F2937` (`0x1f2937`), Port Scan Aquamarine `#7FFFD4` (`0x7fffd4`), ACK White `#E0FFF4` / `#FFFFFF` |
| **Core Kit Mechanic** | **Packet Bounce & Scanned Priority (`Bounce.js`):** Every `AA` bounces up to `2` extra targets within `350 px` (`55% / 35%` dmg; champions-first from champion, minions-only from minion, excludes structures). `W` Port Scan blinds (`1000 ms`) and tags enemies `scanned` (`3000 ms`), prioritizing them for bounces. `E` Port Forward opens an allies-only paired RJ45 portal (`r = 70 px`, `6000 ms`, `range2: 900 px`). `R` Broadcast Storm (`5000 ms`, `+25% AS`) upgrades `AA` bounces to `4` hops in `450 px` (`60 / 50 / 40 / 30%`). |

### 1.2 Unified Bone & Socket Anchor Map

All VFX emitters resolve world coordinates via zero-allocation `k.socketPos(id, socketName, outVec3)` and `k.socketBasis(id, socketName, outPos, outDir)` on `ProcRig` (`P:block` with mirrored `handslot.l` added in Phase 1 and deterministic facing-offset fallback):

| Socket Name | Rig Node Binding (`ProcRig P:block`) | Primary VFX Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at local `(0, 0, 0.48)` on `handslot.r` (patch-cable antenna emitter) | `AA` TCP chevron release, `Q` Ping Burst hop-packet launch |
| `hand_r` | `handslot.r` (`armR`) | Beat 1 antenna blip charge, ACK blink feedback |
| `hand_l` | `handslot.l` (`armL` — network crimper / port-scanner hand) | `W` Port Scan matrix cast, `E` Port Forward RJ45 jack deploy |
| `chest` | `chest` chassis center | `R` Broadcast Storm 80-packet orbiting swarm hub |
| `head` | `head` chassis top (dual Wi-Fi antennae) | `R` Broadcast Storm flood-switch crown arcs, reactive Fresnel rim (`k.pulseRim`) |
| `feet` | Ground contact root (`y = 0.04`) | `E` fiber-optic floor conduit links between Port A & Port B, `R` broadcast floor grid |

### 1.3 Gameplay & Sim Event Contract (`src/three/fx/skills/router.js`)

The upgraded `router.js` module exports `{ atk, q, w, e, r }` with `upgraded: true` on every slot so `router.js` suppresses legacy 2D flipbooks (`sprites.js`) and boxy `signature-layers.js` bursts while keeping `telegraph.js` authoritative for gameplay fairness.

| Wire Event (`m.k`) / Tag | Authoritative Payload Fields | Handler Binding & Parity Notes |
| --- | --- | --- |
| `atk` (`a.f`, `a.t`, `a.r: true`) | Caster/target IDs | `atk.fire` / `atk.hit`: mint-emerald TCP frame chevron zipping from `weapon_tip` with crisp ACK blink. |
| `hop` (`Bounce.js` / `statusfx.js`) | `sid`, `x0`, `y0`, `x1`, `y1`, `n` (`1..4`), `color: 0x2ee6a6` | Renders crisp stepped vector ricochet arcs between consecutive bounce targets (shared by passive `AA` bounces, `Q` Ping Burst hops, and `R` 4-hop Broadcast Storm; respects `BOUNCE_FX_PER_SEC` cap without leaking pools). |
| `proj` + `hit` (`slot: 'q'`, `fx: 'pingBurst'`) | `sid`, `x`, `y`, `dx`, `dy`, `range: 700`, `speed: 1900`, `width: 56`, `color: 0x2ee6a6` | `q.cast` + `q.land`: high-speed hop-packet bolt paired with up to `2` `hop` vector ricochets (`400 px`, `60% / 40%`) showing brief `TTL-1 / TTL-2` hop ticks. |
| `circle` + `cc` (`slot: 'w'`, `fx: 'portScan'`) | `sid`, `x`, `y`, `r: 220`, `delay: 400`, `color: 0x7fffd4`; `cc.type: 'blind'`, `ms: 1000` | `w.cast` + `w.land`: sweeping mint-wireframe port-number matrix cube projecting rotating optical scan-slits (`1000 ms` blind veil + `3000 ms` rotating overhead `Scanned` beacon). |
| `obj` / `objEnd` + `tp` (`slot: 'e'`, `fx: 'networkPort'`) | `oid`, `kind: 'portal'`, `r: 70`, `ms: 6000`, `gapMs: 1500`, `pair: true`, `alliesOnly: true`, `color: 0x2ee6a6` | `e.cast` + `e.land` + upgraded `objects.js` portal pair: twin beveled square RJ45 network-jack archways with blinking green-only ally-link LEDs, live fiber-optic floor conduit linking A<->B, and high-speed green fiber-zip burst on ally `tp`. |
| `buff` (`slot: 'r'`, `fx: 'broadcast'`) | `sid`, `duration: 5000`, `color: 0x2ee6a6` | `r.cast`: hyper-dense orbiting halo of `80` swarming mint-white broadcast packets around `chest`/`head` antennae for `5000 ms` (`+25% AS`, 4-hop AA bounce). |

### 1.4 Architectural Guardrails

- **Selective HDR Bloom:** `UnrealBloomPass` at `threshold: 1.06`, `radius: 0.28`, base `strength: 0.32` (pulsing up to `0.54` on `R` Broadcast Storm ignition). Only Hot Cores (`> 1.05`) bloom; dark circuit-green `#062B1E` / `#092E22` chassis frames stay razor-sharp with bloom OFF.
- **Depth-Softened Contact Seams:** `W` Port Scan matrix base, `E` RJ45 archway sills & floor fiber conduit, and `R` broadcast surge skirt bind `DEPTH_FADE_GLSL` with shared `depthShared` (`uHasDepth = 1.0` desktop, `uHasDepth = 0.0` mobile fallback).
- **Zero-Alloc, NaN-Safe, Deterministic:** Pre-allocated `k.vfxPool` handles and module-level scratch vectors only; guarded `pow(max(0.0001, x), p)` and `normalize(v + vec3(1e-5))`; `k.rng()` exclusively; scrubbable `evaluateAt(t)` timelines.
- **Hard Draw-Call Budget:** Desktop peak delta `<= 45` draw calls (`<= 3` pooled `PointLight`s), Mobile peak delta `<= 20` (`0–1` `PointLight`, `uHasDepth = 0.0`).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact mirror of [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 5, Entry 30 — 5 locked silhouettes):

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `router` AA | Basic Attack (Ranged) | `Linear Rail` | Mint-emerald TCP frame chevron zipping straight from `RightHand` antenna with a crisp ACK blink | `#092E22` / `#2EE6A6` / `#E0FFF4 (2.0x)` | Ranged 500 px; socket `RightHand` antenna | 25ms antenna blip; clean mint packet snap; fading green LED trail |
| `router` Q | Ping Burst (`projectile`, bounce) | `Stepped Fractal Arcs` | High-speed mint-green hop-packet bolt that ricochets in sharp geometric vector bounces across up to 3 targets | `#0A3024` / `#2EE6A6` / `#FFFFFF (2.6x)` | Range 700 px, speed 1900, width 56 px; 2 bounces within 400 px (60%/40%) | 45ms packet dispatch; crisp mint-white hop vectors + flashing TTL hop counters; vanishing green bus traces |
| `router` W | Port Scan (`circle`, blind) | `Orthogonal Cage` | Sweeping mint-wireframe port-number matrix cube projecting rotating optical scan-slits that blind targets and tag them Scanned | `#0B2B22` / `#7FFFD4` / `#FFFFFF (2.6x)` | Range 600 px, radius 220 px, delay 400 ms; blind 1000 ms, Scanned 3000 ms | 65ms port sweep ping; bright mint laser-slit flash + overhead rotating Scanned beacon; fading port-grid ticks |
| `router` E | Port Forward (`place`, portal pair) | `Orthogonal Cage` | Twin beveled square RJ45 network-jack archways with blinking green-only ally-link LEDs and fiber-optic floor conduits | `#08291E` / `#2EE6A6` / `#D4FFF0 (2.5x)` | Range 600 px; portal r 70 px, 6000 ms, gap 1500 ms, pair range2 900 px, alliesOnly; recast 6000 ms | 55ms RJ45 latch click; twin glowing green port gates + fast fiber-optic zip on ally transit; cooling jack frame |
| `router` R | Broadcast Storm (`self`, bounce 4) | `Flocking Swarm` | Hyper-dense halo of 80 swarming mint-white broadcast packets orbiting Router's antennae, turning every basic attack into a 4-hop chain storm | `#062B1E` / `#2EE6A6` / `#FFFFFF (3.0x)` | Self 5000 ms; +25% AS, AA bounces 4 times (450 px, 60/50/40/30%) | 85ms flood-switch hum; 2-frame emerald-white broadcast surge + roaring packet halo; raining green LED sparks |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop

- **Cycle Period:** `1.60 s` deterministic robotic network-node idle evaluated via `evaluateAt(t % 1.60)`.
- **Pose & Squash/Stretch:** `P:block` chassis locked cleanly at `feet` (`y = 0.04`, zero drift). `chest` pulses with `0.018 m` vertical breath (`1.012 / 0.988` squash-stretch).
- **Prop Follow-Through:** `hand_r` patch-cable antenna dips with a `2-frame` delay; dual chassis status LEDs on `chest` and `head` blink alternating green link/activity ticks (`0.80x` mid-value, below bloom threshold).

### 3.2 Basic Attack (`AA` — Ranged TCP Frame Chevron + Passive Bounce)

- **Topology:** `Linear Rail` (primary shot) paired with `Stepped Fractal Arcs` on passive `Bounce.js` `hop` events (`2` hops in `350 px`, upgrading to `4` hops in `450 px` during `R`).
- **Palette:** Dark `#092E22` / Mid `#2EE6A6` / Hot Core `#E0FFF4 (2.0x)`.
- **Breakdown (`0.25 s` flight at `500 px`, `2000 px/s`):**
  1. **Wind-up (`0–25 ms`):** Quick `k.recoil(sid, 'atk', 0.25)` antenna dip; tiny `#E0FFF4` link-LED blip at `weapon_tip`.
  2. **Socket Release & Trail:** Sleek mint-emerald 3D TCP frame chevron (`#092E22` dark frame edge, `#2EE6A6` packet body, `#E0FFF4 (2.0x)` header core) zips straight from `weapon_tip` leaving a razor `createRibbonTrail` of fading green LED dashes.
  3. **Hit Impact & Passive Bounce:** Clean mint packet snap + brief ACK blink at target `chest`. Each emitted `{ k: 'hop' }` fires a thin, crisp right-angle quantized vector bus trace (`createLightningStrip`, decreasing width `100% -> 75% -> 60% -> 48%` by `m.n`) hopping to the next valid target (`Scanned` targets receive an extra bright aquamarine priority lock spark).
  4. **Miss / Structure Gate:** Against structures/wards, primary TCP chevron hits cleanly with zero `hop` arcs (`excludeStructures: true`).

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

### 4.1 `Q` — Ping Burst (`projectile`, bounce, `Stepped Fractal Arcs`)

- **Authoritative Spec:** `range: 700 px`, `speed: 1900 px/s` (`368 ms` max flight), `width: 56 px`, `bounce: { count: 2, range: 400, mul: [0.6, 0.4] }`, wire `proj` + `hit` + up to `2x` `hop` (`fx: 'pingBurst'`).
- **Beat 1 (Anticipation, `0–45 ms` compressed):** Router snaps `hand_r` antenna forward (`k.recoil(sid, 'q', 0.4)`); twin parallel bus-clock ticks converge at `weapon_tip`; `k.pulseRim(sid, 0x2ee6a6, 1.15, 0.2)`.
- **Beat 2 (Telegraph, `0–75 ms`):** Crisp `700 x 56 px` mint-green packet lane guide flashes downrange via `telegraph.js` + dashed PCB trace centerline.
- **Beat 3 (Pre-Impact Hold + Climax, `0–45 ms` hold -> `45 ms` dispatch & bounce climax):** `45 ms` packet-dispatch pulse launches a sharp `#FFFFFF (2.6x)` ICMP ping bolt (`k.bloomPulse(0.44, 0.12)`, `k.light(..., 0x2ee6a6, 10, 0.22)`). On `hit`, a crisp mint-white impact diamond snaps into up to `2` instantaneous geometric `hop` vector arcs (`400 px` reach), flashing brief crisp `TTL` hop-counter ticks (`1`, `2`) above each bounced target.
- **Beat 4 (Sustained Payload, `45–540 ms`):** High-speed 3D mint-green hop-packet bolt (`#0A3024` chassis spine, `#2EE6A6` chevron fins, `#FFFFFF (2.6x)` core) trails a crisp bus-trace ribbon. Each `hop` renders a quantized `24 fps` stepped right-angle PCB vector arc (`createLightningStrip`, `#2EE6A6` sheath, `#FFFFFF` core) jumping sharply between target chests with directional exit sparks.
- **Beat 5 (Cooling Aftermath, `540–920 ms`):** Bus traces fade sequentially from primary impact outward via alpha erosion; 6 tiny green LED pips drift away; `PointLight` decays to `0.0`.
- **Test Scene Setup:** Arrange 3 enemy champion dummies within `350 px` spacing (target 1 at `480 px`, target 2 at `320 px` offset, target 3 at `360 px` further) and run a second pass with only 1 isolated dummy. Verify 2-hop ricochet stops cleanly when no further target is in `400 px`, and verify a `Scanned` dummy further away (`380 px`) wins tie-break priority over an unscanned closer dummy (`220 px`).

### 4.2 `W` — Port Scan (`circle`, blind, `Orthogonal Cage`)

- **Authoritative Spec:** `range: 600 px`, `radius: 220 px` (`2.2 m`), `delay: 400 ms`, `blind: 1000 ms`, `mark: { tag: 'scanned', ms: 3000 }`, wire `circle` (`fx: 'portScan'`) + `cc` (`type: 'blind'`).
- **Beat 1 (Anticipation, `0–120 ms`):** Router raises `hand_l` scanner unit (`k.recoil(sid, 'w', 0.4)`); a miniature aquamarine wireframe cube expands above `hand_l` and projects a targeting grid onto the floor; `k.pulseRim(sid, 0x7fffd4, 1.15, 0.28)`.
- **Beat 2 (Telegraph, `0–335 ms`):** Authoritative `telegraph.js` renders exact `220 px` (`2.2 m`) circle, inscribed inside a crisp orthogonal mint-wireframe port-number matrix perimeter (`createSdfSigilMaterial`) with rotating corner port brackets (`:80`, `:443`, `:2567`).
- **Beat 3 (Pre-Impact Hold + Climax, `335–400 ms` hold -> `400 ms` scan flash):** `65 ms` port-sweep ping hush where the orthogonal scan-slit locks horizontal and dims (`holdDip`), then sweeps violently across the `2.2 m` cube at exact `t = 400 ms`: blinding `#FFFFFF (2.6x)` mint laser-slit flash, `k.impactPost` crisp radial scan ripple, `k.bloomPulse(0.46, 0.16)`, `k.light(..., 0x7fffd4, 13, 0.28)`.
- **Beat 4 (Sustained Payload, `400–850 ms` cube + `1000 ms` blind + `3000 ms` Scanned):** Rising 3D orthogonal wireframe port-number matrix cube (`#0B2B22` dark corner stanchions, `#7FFFD4` luminous grid edges, `#FFFFFF` sweeping horizontal & vertical optical scan-slits, `DEPTH_FADE_GLSL` floor contact seam) sweeps through the `220 px` zone. Every hit enemy receives:
  - *Blind (`1000 ms`):* Dark-aquamarine scanline visor strip flickering across `head` eyes.
  - *Scanned Mark (`3000 ms`):* Rotating aquamarine diamond beacon hovering `0.55 m` above `head` that pulses brightly whenever a bounce locks onto it.
- **Beat 5 (Cooling Aftermath, `850–1350 ms`):** Matrix cube collapses vertically into fading port-grid ticks via alpha erosion; floor perimeter cools cleanly; `PointLight` decays to `0.0`.
- **Test Scene Setup:** Place 2 enemy dummies inside `220 px` and 1 dummy at `260 px` (outside). Verify exact `400 ms` scan flash, `1000 ms` blind visor + `3000 ms` rotating `Scanned` beacon on inside dummies only, and immediate bounce attraction from a follow-up `AA` or `Q`.

### 4.3 `E` — Port Forward (`place`, portal pair, `Orthogonal Cage`)

- **Authoritative Spec:** `range: 600 px`, `obj.kind: 'portal'`, `r: 70 px` (`0.70 m`), `ms: 6000 ms`, `gapMs: 1500 ms`, `pair: true`, `range2: 900 px`, `alliesOnly: true`, `recast: 6000 ms`, wire `obj` (A & B) + `tp` + `objEnd` (`fx: 'networkPort'`).
- **Beat 1 (Anticipation, `0–55 ms` compressed):** Router flicks `hand_l` patch-cable connector toward ground (`k.recoil(sid, 'e', 0.35)`); a crisp square RJ45 plug outline snaps above the target tile; `k.pulseRim(sid, 0x2ee6a6, 1.1, 0.22)`.
- **Beat 2 (Telegraph, `0–55 ms`):** Authoritative `r = 70 px` (`0.70 m`) beveled square-framed portal footprint illuminates at Port A (and later Port B within `900 px` of A).
- **Beat 3 (Pre-Impact Hold + Climax, `0–55 ms` hold -> `55 ms` RJ45 latch):** `55 ms` mechanical RJ45 latch-click compression followed by the beveled square archway snapping upright (`#D4FFF0 (2.5x)` top contact-pin flash, `k.bloomPulse(0.42, 0.14)`, `k.light(..., 0x2ee6a6, 11, 0.24)`). When Port B locks in, a twin-gate green link-up pulse shoots rapidly along the floor conduit connecting A <-> B.
- **Beat 4 (Sustained Payload, `55–6000 ms`):** Twin beveled square RJ45 network-jack archways (`1.9 m` tall, `#08291E` matte rack-bezel frame, `#2EE6A6` translucent link curtain with `DEPTH_FADE_GLSL` sill seam, `#D4FFF0` 8-pin gold-mint top contacts, and blinking green-only ally-access status LEDs — zero enemy entry cues). A live glowing fiber-optic floor conduit links Port A to Port B (`<= 900 px`). Whenever Router or an ally steps into either gate (`tp` event, `1500 ms` per-unit cooldown), a crisp `#FFFFFF` / `#2EE6A6` fiber-optic data-zip streak fires instantaneously between both gates with a clean exit decompression ring.
- **Beat 5 (Cooling Aftermath, `objEnd` over `420 ms`):** RJ45 archways unlatch, power down their green link LEDs, and dissolve downward via alpha erosion as the fiber-optic conduit fades cleanly; `PointLight` returns to `0.0`.
- **Test Scene Setup:** Place Port A at `400 px`, recast Port B `780 px` away across a terrain wall (`within range2 900 px`). Walk 1 ally dummy into Port A -> verify instant fiber-optic zip out of Port B and `1500 ms` personal cooldown ring. Walk 1 enemy dummy through Port A -> verify zero teleport (`alliesOnly: true`) and clean green-only access rejection tick.

### 4.4 `R` — Broadcast Storm (`self`, bounce 4, `Flocking Swarm`)

- **Authoritative Spec:** `self`, `duration: 5000 ms`, `+25% AS`, overrides `AA` bounce to `4` hops (`range: 450 px`, `mul: [0.6, 0.5, 0.4, 0.3]`), wire `buff` (`fx: 'broadcast'`) + 4-hop `hop` chains on every `AA`.
- **Beat 1 (Anticipation, `0–85 ms` compressed):** Router plants feet wide and spreads both antennae/arms (`k.recoil(sid, 'r', 0.75)`); concentric emerald switch-rack rings compress inward toward `head` antennae; `k.pulseRim(sid, 0x2ee6a6, 1.6, 0.5)`.
- **Beat 2 (Telegraph, `0–85 ms`):** Crisp `1.6 m` broadcast-domain grid perimeter flashes around `feet` (`#2EE6A6`).
- **Beat 3 (Pre-Impact Hold + Climax, `0–85 ms` hold -> `85 ms` broadcast surge):** `85 ms` flood-switch hum silence (`holdDip`), then detonates at `t = 85 ms`: 2-frame `#FFFFFF (3.0x)` emerald-white broadcast surge expanding outward from `head` antennae, `k.impactPost` radial electromagnetic shockwave + subtle chromatic accent (off under `reducedMotion`), `k.bloomPulse(0.54, 0.24)`, `k.light(..., 0x2ee6a6, 16, 0.38)`, `k.shake(0.14)`.
- **Beat 4 (Sustained Payload, `85–5000 ms`):** Single `InstancedMesh` hyper-dense flocking swarm of `80` mint-white broadcast packet chevrons (`#062B1E` dark underside, `#2EE6A6` neon packet body, `#FFFFFF (3.0x)` glowing ACK cores) roaring along tilted figure-eight orbital splines around Router's `chest` and `head` antennae for the full `5000 ms`. Every `AA` launched during `R` peels `4` packets briefly out of the halo into the shot, feeding rapid 4-hop (`450 px`) stepped vector chain storms across enemy teams with escalating pitch-bright hop sparks (`n = 1..4`).
- **Beat 5 (Cooling Aftermath, `5000–5650 ms`):** Orbiting packet swarm decelerates and breaks tangentially into raining green LED sparks that bounce lightly off the floor (`DEPTH_FADE_GLSL` fade) and dissolve via alpha erosion; `PointLight` decays cleanly to `0.0`.
- **Test Scene Setup:** Cluster 5 enemy champion dummies within `380 px` step spacing (`4` hops possible). Activate `R` Broadcast Storm and fire 3 consecutive `AA` shots (`+25% AS`). Verify `80`-packet orbiting swarm tracks Router cleanly while moving, each `AA` chains across all 5 dummies (primary + 4 `hop` vectors), and verify `BOUNCE_FX_PER_SEC` throttling never causes missing/stuck trail handles.

---

## 5. Combo, Stance & State-Transition Verification Flow

Run this end-to-end deterministic network-flood verification script (`seed(42)`) in the VFX Practice Ground:

1. **Port Scan Setup (`t = 0.0–1.0 s`):** Place 4 enemy champion dummies in a staggered teamfight formation (`500 px` front-to-back) and 1 ally dummy near a flanking wall. Cast `W` Port Scan (`r = 220 px`, `400 ms` delay) onto the backline pair, confirming orthogonal matrix scan-slit flash, `1000 ms` blind visor, and `3000 ms` overhead `Scanned` beacons.
2. **Ping Burst Priority Chain (`t = 1.0–1.8 s`):** Fire `Q` Ping Burst (`700 px`) into the frontline dummy. Verify `Q` ricochets via sharp stepped vector `hop` arcs directly onto the `Scanned` backline targets (`TTL-1`, `TTL-2`), honoring `Bounce.js` `Scanned` priority.
3. **Broadcast Storm 4-Hop Barrage (`t = 1.8–5.5 s`):** Activate `R` Broadcast Storm (`80`-packet orbiting swarm, `+25% AS`). Fire 4 rapid `AA` shots into the frontline champion -> confirm every shot fans out 4 crisp stepped vector bounces (`450 px` reach) across all 4 enemies with bright aquamarine lock sparks on `Scanned` targets.
4. **Allies-Only Port Forward Escape (`t = 3.2–9.2 s`):** While `R` is active, drop `E` Port Forward Port A next to Router (`t = 3.2 s`) and recast Port B `800 px` away across a terrain wall (`t = 3.6 s`). Step Router and the ally dummy through Port A -> verify fast green fiber-optic zip to Port B and `1500 ms` gap enforcement, while an enemy dummy stepping into Port A is cleanly denied.
5. **Clean Expiry Audit (`t = 9.5 s`):** Confirm `R` swarm (`5000 ms`), `W` `Scanned` marks (`3000 ms`), and `E` RJ45 portal pair (`6000 ms`) all erode cleanly with zero orphaned meshes, zero active `PointLight`s, and zero draw-call drift.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Practice Ground Controls & Deterministic Runtime Hooks

- **Layer Isolation Toggles:** Individual switches for `Pose / Recoil`, `Telegraph (telegraph.js)`, `Core 3D Mesh (Matrix Cube / RJ45 Archways / Packet Bolts)`, `Bounce Vectors & 80-Packet Swarm`, `Depth Seam (DEPTH_FADE_GLSL)`, and `Optical Post (ImpactPostPass + Bloom)`.
- **Timeline & Determinism API (`window.__three.fxDebug`):**
  - `evaluateAt(t)`: Frame-accurate parametric scrubbing (`0.25x–2.0x` and `1/60 s` steps) across primary shots, staggered `hop` arcs, portal transit, and `5000 ms` storm orbits.
  - `seed(n)`: Deterministic `createSeededRng(n)` for `80`-packet orbital phases, `24 fps` vector jitter, and green LED spark rain (`Math.random()` strictly banned).
  - `setPausedForScreenshot(true)`: Freezes `dt = 0` while keeping `depthTarget` pre-pass and `EffectComposer` live for Beat 3a/3b HDR captures.
  - `setBloomEnabled(bool)`: Live toggle verifying crisp dark-emerald `#062B1E` to mint `#2EE6A6` silhouette readability when bloom is OFF.
  - `setReducedMotion(true)`: Clamps `uImpactFrame = 0`, zeroes `k.shake`, disables chromatic aberration on `Broadcast Storm` while preserving all 3D portals, scan cubes, bounce vectors, and telegraphs.

### 6.2 Quality Tier Fallbacks & Budget Gate

| Check | Desktop (`high`) | Mobile (`med`) | Low-End (`low`) |
| --- | --- | --- | --- |
| Peak VFX draw call delta | `<= 45` | `<= 20` | `<= 12` |
| Depth soft-fade (`DEPTH_FADE_GLSL`) | Enabled (`uHasDepth = 1.0`) | Fallback (`uHasDepth = 0.0`) | Fallback (`uHasDepth = 0.0`) |
| `R` Broadcast Storm packet count | `80` packets (1 `InstancedMesh`) | `48` packets (1 `InstancedMesh`) | `28` packets (1 `InstancedMesh`) |
| Optical `ImpactPostPass` | Full broadcast shockwave + impact accent | Lite shockwave + color wash only | Bypassed |
| Pooled `PointLight`s | `<= 3` (`0.0` at rest) | `<= 1` (`0.0` at rest) | `0` |

### 6.3 Acceptance Gate Checklist

- [ ] All 5 locked silhouettes (`AA`, `Q`, `W`, `E`, `R`) plus `Bounce.js` `hop` vectors match [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) with zero generic glowing circles.
- [ ] Every skill executes the full 5-beat curve (`85 ms` flood-switch hold on `R`, `65 ms` sweep hold on `W`, `45–55 ms` holds on `Q/E`) with selective HDR bloom (`threshold: 1.06`) on Hot Cores only.
- [ ] Zero per-frame allocations (`new THREE.*`), zero `Math.random()`, zero `NaN` GLSL operations, and verified `dispose()` teardown.
- [ ] Authoritative `telegraph.js` hitboxes (`700x56`, `r220`, `r70` portals, `350 / 400 / 450 px` bounce ranges) align with visual geometry at `0 px` drift.
- [ ] Programmer-office networking theme reads unmistakably: TCP frame chevrons with ACK blinks, TTL hop-counter Ping Bursts, optical Port Scan matrix cube, allies-only RJ45 Port Forward archways with fiber conduits, and Broadcast Storm packet swarm.
