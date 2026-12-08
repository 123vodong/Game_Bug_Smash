# Three.js AAA VFX Implementation Brief — Volt (`embedded`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** [`src/three/fx/skills/embedded.js`](../../../src/three/fx/skills/embedded.js) (plus coordinated upgrade of [`src/three/fx/turret-burst.js`](../../../src/three/fx/turret-burst.js) / [`src/three/fx/objects.js`](../../../src/three/fx/objects.js) turret states)

---

## 1. Header & Rig Contract

### 1.1 Authoritative Champion Metadata
- **ID / Display Name:** `embedded` / **Volt** ("the Embedded Engineer")
- **Role / Lane:** Support / Support
- **Attack Type / Range:** Ranged (`470 px`, `4.70` scene units at `S = 0.01`)
- **Companion Pet (`pet`):** **Servo** (autonomous microcontroller buddy: `range: 320 px`, `atkMs: 900 ms`, `follow: 110 px`; receives `+50%` damage buff during `W` Overclock; attacks emit `m.k === 'petatk'`).
- **Blurb & Theme Anchor:** "Built Servo from a toaster and a microcontroller. Servo does most of the work." All VFX read as hardware bench electronics and embedded systems engineering: soldering-iron tin arcs, PCB-chassis hex turrets with glowing copper heat-sinks, quartz clock-crystal overclock lightning, pressurized liquid-nitrogen coolant louver vents, and capacitor-bank PCB fault-line detonations.
- **Authoritative Palette (`shared/moba/champions.js`):**
  - Primary champion hex: `#00bcd4` (`0x00bcd4`)
  - Rig palette: `[0xe0f7fa, 0x00bcd4]` (labcoat ice-white + oscilloscope cyan)
  - Visual flair (`router.js`): `c2: 0xfff35c`, `g: 0`, `v: 1.8`, `up: 1`, `sz: 0.6`, `head: SH.RAYS`
  - Skill sim colors: `Q = 0x00e5ff`, `W = 0xff9800`, `E = 0x9be7ff`, `R = 0x00ffff`

### 1.2 3D Rig & Unified Socket Anchor Map
- **3D Rig Type:** Procedural `ProcRig` (`P:robot:dome`, `SIZE_K = [0.86, 0.92]`, `WEAPON_STYLE = 'pulse'`)
- **Office Gear (`gear.js` / `look`):** `outfit: 'labcoat'`, `hat: 'goggles'`, `prop: 'solder'` (mounted on right arm)
- **Unified Bone/Socket Anchors (`units.getSocketWorldPos` / `units.getSocketBasis`):**

| Socket | Bone / Fallback Mapping | VFX Attachment Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` on right-hand `solder` prop tip (fallback: `handslot.r` at local `(0, 0, 0.48)`) | `AA` solder-arc probe origin, `Q` turret placement beam, `W` overclock crystal transmitter |
| `hand_r` | `handslot.r` (`armR`) | `W` quartz oscillator voltage pulse, `R` detonator switch press |
| `hand_l` | `handslot.l` (`armL`, added in Phase 1 `ProcRig` update) | `E` coolant purge valve gesture, `R` dual-capacitor grounding |
| `chest` | `chest` | `W` global turret link hub, `R` command broadcast core |
| `head` | `head` (dome visor) | `W` clock-frequency pulse reflection, `R` high-voltage dome arc |
| `feet` | `root` (`y = 0.04`) | `Q` PCB solder-pad ground trace, `R` circuit-trace fault origin |

### 1.3 Gameplay, Sim Event Contract & Turret Heat State Machine
- **Turret Heat States (`obj` kind `turret`, `r: 34 px`, `range: 520 px`, `20000 ms`, `maxActive: 3`, `atkMs: 700 ms`; `heat`: `perShot: 6`, `max: 100`, `coolPerSec: 10`, `coolDelayMs: 1500`):**
  1. **Cold (`heat: 0-39`):** Clean PCB teal chassis (`#082933`) with crisp cyan `#00E5FF` LED ring and cool copper heat-sink fins (`< 0.9` non-blooming); standard cyan laser bolts on `m.k === 'shot'`.
  2. **Warm (`heat: 40-74`):** Copper heat-sink fins shift progressively from cyan toward glowing amber-orange `#FF944D` (`uHdrBoost` climbs `1.0 -> 1.6`); faint vertical heat-shimmer wisps rise from louver vents.
  3. **Critical / Pre-Overheat (`heat: 75-99`):** Fins blaze `#FF944D -> #FFF9C4` (`2.2x` bloom), rapid warning LED strobe (`6 Hz`), and pressurized orange sparks pop from barrel collar; signals imminent `100` heat auto-explosion (`r: 230 px`, `stun: 400 ms`).
  4. **Overclocked (`W`, `4000 ms`, `atkMul: 0.5` = 2x fire rate, `heatMul: 2` = 2x heat):** Synchronized `24 fps` amber-orange `createLightningStrip` arcs tether Volt to every live turret; heat fins spin white-hot (`#FFF9C4`, `2.6x`), Servo pet gains an amber clock-crystal aura (`+50%` dmg).
  5. **Vented / Cooled (`E`, `heat -> 0`):** Pressurized frost-white liquid-nitrogen mist jets radially out of louver vents across the `110-260 px` annulus (strictly leaving `0-110 px` clear), snapping chassis glow instantly back to Cold state with lingering ice condensation.
  6. **Detonated (`100` Heat Overheat or `R` Controlled Burst):** Capacitor-bank PCB fault-line rupture scaled linearly by `m.turretHeat` (`0 -> 100`, up to `2x` damage + stun).
- **Wire Events:**
  - `atk`: Ranged `470 px` solder-arc bolt (`speed: 1900`).
  - `petatk`: Servo companion shot (`320 px`).
  - `Q`: `m.k === 'obj'` (`kind: 'turret'`, `m.r = 34`, `m.ms = 20000`), `m.k === 'shot'` (turret firing), `m.k === 'objHeat'` (heat updates), `m.k === 'circle'` (`m.r >= 140`, `r = 230 px` overheat explosion), `m.k === 'objEnd'`.
  - `W`: `m.k === 'buff'` + turret overclock command (`4000 ms`, `petPct: 0.5`).
  - `E`: `m.k === 'circle'` (`m.r = 260 px`, `inner = 110 px`, `slow: 50%` `1500 ms`, fired at every turret).
  - `R`: `m.k === 'circle'` with `m.turretCommand === 'r'`, `m.turretHeat`, `m.oid`, `m.r = 230 px` (detonates every turret; supersedes legacy flat `turret-burst.js` ring with full 5-beat PCB fault-line detonation) + `m.k === 'objEnd'` (`boom: false` deduplication).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact lock mirrored from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Only **Hot Core (`> 1.05`)** triggers selective bloom (`threshold: 1.06`).

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `embedded` AA | Basic Attack (Ranged) | `Stepped Fractal Arcs` | Short jagged cyan solder-arc bolt jumping cleanly from `RightHand` probe with tiny tin-spark flecks | `#062830` / `#00BCD4` / `#E0FFFF (2.1x)` | Ranged 470 px; socket `RightHand` -> target | 30ms capacitor charge; sharp cyan spark pop; 4 cooling solder beads |
| `embedded` Q | Deploy Turret (`place`) | `Architectural Drop` | Compact PCB-chassis hex-turret dropping into a soldered floor pad with an escalating copper heat-sink glow (explodes at 100 heat) | `#082933` / `#00E5FF` / `#FF944D (2.6x)` | Range 650 px; turret r 34 px, range 520 px, 20000 ms, max 3; overheat r 230 px stun 400 ms | 60ms PCB anchor drop; tripod lock-spark + heat-glow escalation; scorched PCB ring on overheat detonation |
| `embedded` W | Overclock (`objcmd`) | `Stepped Fractal Arcs` | Synchronized 24fps jagged amber-orange clock-crystal voltage arcs linking Volt to all active turrets, spinning their heat fins white-hot | `#361C05` / `#FF9800` / `#FFF9C4 (2.8x)` | Global turret cmd 4000 ms; 2x fire rate, 2x heat; Servo +50% dmg | 65ms quartz-oscillator buzz; stepped amber lightning links across every turret + thermal shimmer; glowing copper cool-down |
| `embedded` E | Coolant Vent (`objcmd`) | `Cresting Wave` | Pressurized liquid-nitrogen mist torus jetting out from each turret's louver vents, strictly carving an inner clear pocket (110-260 px) | `#0B2838` / `#9BE7FF` / `#FFFFFF (2.6x)` | All turrets annulus 110-260 px; heat -> 0; slow 50% 1500 ms | 55ms pressure-valve hiss; crisp white-cyan annular frost wave with dry inner eye; drifting cold-vapor wisps |
| `embedded` R | Controlled Burst (`objcmd`) | `Fault-Line Rupture` | Simultaneous capacitor-bank detonations cracking glowing circuit-trace fault lines between all turrets, scaling violently with heat | `#0B2438` / `#00FFFF` / `#FFFFFF (3.2x)` | Detonates all turrets; radius 230 px; heat scales up to 2x dmg + stun | 95ms capacitor whine silence; 3-frame electric cyan-white overexposure + branching PCB floor fractures; smoking silicon debris |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop
- **Cycle Period:** `1.9 s` continuous deterministic loop (`evaluateAt(t % 1.9)`).
- **Foot Lock Contract:** Chassis feet stay locked to `feet` (`y = 0.04`) with zero slip while Servo orbits smoothly at `110 px` follow offset.
- **Pose & Prop Choreography:**
  - `0.00-0.95 s`: Subtle dome-head oscilloscope telemetry scan (`+/-12 deg`), right-hand soldering iron (`weapon_tip`) taps twice with a tiny non-blooming cyan diagnostic diode blink (`#00BCD4`, `0.85x`).
  - `0.95-1.90 s`: Left hand adjusts goggles visor; faint capacitor hum bounce (`+/-2%` torso vertical scale) returning cleanly to `t = 0`.

### 3.2 Basic Attack (`AA`) — Jagged Solder-Arc Bolt
- **Topology:** `Stepped Fractal Arcs` (`470 px` ranged projectile, `speed: 1900 px/s`).
- **Palette:** Dark `#062830` / Mid `#00BCD4` / Hot Core `#E0FFFF (2.1x)`.
- **Cast-to-Impact Timing:**
  1. **Wind-Up (`30 ms` capacitor charge):** `units.triggerCastRecoil(sid, 'atk', -0.18)`; tiny `#E0FFFF` solder-tip bead brightens at `weapon_tip`; `units.pulseRim(sid, 0x00bcd4, 0.9, 0.14)`.
  2. **Projectile & Stepped Trail:** Short jagged cyan solder-arc segment (`createLightningStrip` miniature bolt quantized at `24 fps` with `#062830` dark contrast backing and `#E0FFFF (2.1x)` inner core) zips from `weapon_tip` toward target `chest`.
  3. **Hit Impact:** Sharp cyan solder-spark pop + `4` seeded cooling tin-solder beads (`createDebrisChunkGeometry`, gravity `-6`) + brief `PointLight` (`peak: 5`, `0.11 s`).
  4. **Miss / Max Range:** Bolt grounds out into 3 tiny sparks at `470 px`.
- **Test Scene Setup:** Place dummy at `430 px` (hit) and `510 px` (out of range / lateral miss); verify Servo `petatk` bolt remains visually distinct and lower-intensity than Volt's `AA`.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R` + Heat Variants)

### 4.1 Q — Deploy Turret (`place`, Persistent PCB Turret + `100` Heat Overheat Blast)
- **Topology:** `Architectural Drop` | **Palette:** `#082933` / `#00E5FF` / `#FF944D (2.6x)`
- **Authoritative Contract:** Placement range `650 px`; turret `r: 34 px`, firing range `520 px`, lifetime `20000 ms`, `maxActive: 3`, `atkMs: 700 ms`, `heat.perShot: 6`, `max: 100`; at `100` heat auto-explodes (`r: 230 px`, `stun: 400 ms`).
- **5-Beat Breakdown (Deployment):**
  - **Beat 1 — Anticipation (`0-55 ms`):** Volt points `weapon_tip` solder iron toward `(m.x, m.y)`, projecting a crisp cyan PCB silkscreen target trace.
  - **Beat 2 — Telegraph (`0-60 ms`):** Hexagonal soldered floor-pad footprint (`r: 34 px`, `createSdfSigilMaterial`) + subtle `520 px` dashed firing-range tick arc visible to owner.
  - **Beat 3 — Pre-Impact Hold (`60 ms`) + Impact Climax:** `60 ms` PCB anchor drop-shadow lock, then compact hex-turret drops vertically onto pad: tripod lock-spark (`#00E5FF` / `#FF944D (2.6x)`), solder smoke puff (`createSoftSmokeMaterial`, `DEPTH_FADE_GLSL`), and `PointLight` (`peak: 9`, `0.18 s`).
  - **Beat 4 — Sustained Payload (`20000 ms` Live Heat States):** Upgraded `objects.js` PCB hex-turret (`#082933` dark solder-mask base, `#00E5FF` optical barrel, copper heat-sink fins) rotates toward `m.k === 'shot'` targets and continuously interpolates fin emissive + shader heat jitter from Cold (`0-39`) -> Warm (`40-74`) -> Critical (`75-99`). Base ring uses `DEPTH_FADE_GLSL` floor seam (`uHasDepth = 0.0` soft border fallback on mobile).
  - **Beat 5 — Cooling Aftermath / Overheat Detonation (`m.k === 'circle'`, `r = 230 px` vs `objEnd`):**
    - *Timeout / Replaced (4th turret):* Clean power-down LED fade and tripod fold into floor pad.
    - *`100` Heat Overheat Explosion:* `65 ms` critical whine compression -> `2.6x` `#FF944D` thermal blast across exact `230 px` radius + `10` seeded copper-fin shards + scorched PCB ring decal eroding over `650 ms` + `400 ms` stun ring on victims.
- **Test Scene Setup:** Deploy 3 turrets in a triangle (`350 px` spacing), let Turret 1 shoot a dummy until `heat = 100` (auto-overheat blast `r = 230 px`), keep Turret 2 at `heat = 50` (Warm), and keep Turret 3 at `heat = 10` (Cold); deploy a 4th turret to verify oldest cleanup.

### 4.2 W — Overclock (`objcmd`, Global Turret + Servo Surge)
- **Topology:** `Stepped Fractal Arcs` | **Palette:** `#361C05` / `#FF9800` / `#FFF9C4 (2.8x)`
- **Authoritative Contract:** Global turret command `4000 ms` (`2x` fire rate, `2x` heat generation) + Servo pet `+50%` damage buff (`4000 ms`).
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-65 ms`):** Volt raises both hands (`hand_r` + `hand_l`), snapping a glowing quartz-oscillator crystal waveform around `chest`; `units.pulseRim(sid, 0xff9800, 1.5, 0.28)`.
  - **Beat 2 — Telegraph (`0-65 ms`):** Faint amber clock-pulse wave sweeps out from Volt's `chest` toward every active turret and Servo, highlighting which units will receive Overclock.
  - **Beat 3 — Pre-Impact Hold (`65 ms`) + Impact Climax:** `65 ms` quartz-oscillator buzz stillness, then synchronized high-voltage ignition: 2-frame `#FFF9C4 (2.8x)` lightning lock across Volt, Servo, and all active turrets (`bloomPulse(0.48, 0.16)`), subtle `ImpactPostPass` amber wave, and `PointLight` (`peak: 13`, `0.22 s`).
  - **Beat 4 — Sustained Payload (`4000 ms`):** Quantized `24 fps` jagged amber-orange `createLightningStrip` arcs fire initial voltage links from Volt to each turret (`0.55 s` tether flash), while every active turret spins its copper heat-sink fins white-hot (`#FFF9C4`, `2.6x`), vents rising 2-phase curl thermal shimmer (`createSoftSmokeMaterial`), and fires rapid double-rate `#FF9800` bolts. Servo trails crisp amber `#FF9800` clock-pulse sparks for `4000 ms`.
  - **Beat 5 — Cooling Aftermath (`500 ms`):** White-hot fins cool monotonically back to current heat state color; residual amber sparks pop off; `PointLight` settles to `0.0`.
- **Test Scene Setup:** Deploy 3 turrets at varying distances (`300 px`, `550 px`, `900 px`) + active Servo; cast `W` and verify simultaneous global voltage links, `2x` shot cadence, rapid heat climb toward `100`, and clean `0`-turret fallback (buffs Servo only without errors).

### 4.3 E — Coolant Vent (`objcmd`, Annular Mist `110-260 px` + Heat Reset)
- **Topology:** `Cresting Wave` | **Palette:** `#0B2838` / `#9BE7FF` / `#FFFFFF (2.6x)`
- **Authoritative Contract:** All active turrets drop `heat -> 0` immediately and vent an annular ring (`inner: 110 px` to `outer: 260 px`, `slow: 50%` `1500 ms`). Enemies inside the `0-110 px` inner pocket are strictly unaffected.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-50 ms`):** Volt twists `hand_l` purge valve; every active turret's side louver vents snap open with a crisp white-cyan frost glint (`units.pulseRim(sid, 0x9be7ff, 1.2, 0.22)`).
  - **Beat 2 — Telegraph (`0-55 ms`):** Authoritative `telegraph.js` double-ring footprint around every turret clearly delineates **both** the `260 px` outer threat edge and the `110 px` inner safe pocket (`createSdfSigilMaterial` dashed dry-eye border).
  - **Beat 3 — Pre-Impact Hold (`55 ms`) + Impact Climax:** `55 ms` pressure-valve hiss stillness, then pressurized liquid-nitrogen jets blast sideways out of each turret's louvers: 1-frame `#FFFFFF (2.6x)` flash along the `110 px` nozzle exit lip (`bloomPulse(0.45, 0.15)`), crisp radial `ImpactPostPass` frost pulse, and `PointLight` (`peak: 11`, `0.20 s`). Simultaneously, every turret's chassis snaps visually from Warm/Critical orange back to Cold cyan (`heat = 0`).
  - **Beat 4 — Sustained Payload (`55-520 ms` + `1500 ms` Slow):** Sculpted 3D pressurized nitrogen mist torus (`createPolarRingGeometry` strictly spanning `r = 1.10 -> 2.60` scene units with zero geometry inside `r < 1.10`) driven by 2-phase curl flowmap advection (`createSoftSmokeMaterial` + `DEPTH_FADE_GLSL` floor seam, fallback `uHasDepth = 0.0` soft rim on mobile). The `0-110 px` inner eye stays unmistakably clear and dry. Enemies caught in `110-260 px` wear frosted cyan ankle rime for `1500 ms`.
  - **Beat 5 — Cooling Aftermath (`650 ms`):** Cold-vapor wisps curl gently outward and erode via alpha-erosion dissolve; turret louvers close cleanly; `PointLight` returns to `0.0`.
- **Test Scene Setup:** Heat 2 turrets to `80` heat (`W` active), place Dummy A at `60 px` from Turret 1 (inside `110 px` safe eye -> dry, no slow), Dummy B at `185 px` (inside `110-260 px` annulus -> hit + `50%` slow), and Dummy C at `300 px` (outside -> untouched). Verify `heat -> 0` visual snap on both turrets.

### 4.4 R — Controlled Burst (`objcmd`, Heat-Scaled PCB Fault-Line Detonation)
- **Topology:** `Fault-Line Rupture` | **Palette:** `#0B2438` / `#00FFFF` / `#FFFFFF (3.2x)`
- **Authoritative Contract:** Detonates all active turrets simultaneously (`m.k === 'circle'`, `m.turretCommand === 'r'`, `m.r = 230 px`, `m.turretHeat` `0-100`); heat scales damage up to `2x` (`heatMulPerPct: 0.01`) + stun.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-85 ms`):** Volt slams both hands down on a remote capacitor detonator (`hand_r` + `hand_l`); `units.pulseRim(sid, 0x00ffff, 2.0, 0.35)`. Every live turret pulls inward with rising vertical capacitor arcs proportional to `m.turretHeat / 100`.
  - **Beat 2 — Telegraph (`0-95 ms`):** Authoritative `230 px` detonation perimeter around each turret paired with branching gold-cyan PCB copper-trace cracks (`createSdfSigilMaterial`) racing across the floor to interconnect nearby turrets.
  - **Beat 3 — Pre-Impact Hold (`95 ms`) + Impact Climax:** `95 ms` high-pitched capacitor whine silence as each turret's core implodes into a dense `#0B2438` silhouette surrounded by a razor `#FFFFFF` halo. Detonation snaps via `easeOutExpo`: 3-frame electric `#FFFFFF (3.2x)` / `#00FFFF` overexposure climax (`bloomPulse(0.55, 0.25)`), full radial `ImpactPostPass` shockwave + chromatic accent (disabled under `reducedMotion`), and `PointLight` (`peak: 22`, `0.38 s`). At `heat >= 70`, core color shifts hotter (`#00FFFF -> #FF944D -> #FFFFFF`) and vertical spire height scales `+60%`.
  - **Beat 4 — Sustained Payload (`95-650 ms`):** Replaces legacy flat rings in `turret-burst.js` with authored 3D `Fault-Line Rupture` geometry per turret: `6` beveled erupted PCB-trace floor fracture slabs (`createShardGeometry`) + jagged cyan-white circuit fault cracks radiating to exact `230 px` + interconnecting 24fps `createLightningStrip` discharge arcs bridging turrets within `700 px` + `14` seeded silicon/housing debris chunks (`createDebrisChunkGeometry`, `DEPTH_FADE_GLSL` floor seam).
  - **Beat 5 — Cooling Aftermath (`850 ms`):** Branching PCB floor fractures cool from `#00FFFF` through `#0B2438` charred copper to floor via alpha erosion; smoking silicon embers drift upward and die; all detonated turrets are cleanly recycled (`objEnd` deduplicated); `PointLight` and `ImpactPostPass` return to `0.0`.
- **Test Scene Setup:** Deploy 3 turrets: Turret 1 at `heat = 0` (Cold), Turret 2 at `heat = 50` (Warm), Turret 3 at `heat = 95` (Critical), each with a dummy at `170 px`. Trigger `R` and verify simultaneous detonation, clear visual scaling between Cold vs Critical blasts, interconnecting circuit fault lines, and zero duplicate `objEnd` burst overlap.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute the full turret-heat management sequence (`seed(42)`):
1. **Turret Array Setup (`t = 0.0-1.2 s`, `Q` x3):** Deploy 3 PCB hex-turrets around two enemy dummies; confirm Cold state (`heat = 0`), tripod drop sparks, and Servo `petatk` cadence.
2. **Overclock Surge (`t = 1.6 s`, `W`):** Cast `W (Overclock)`. Verify `65 ms` buzz hold, global `24 fps` amber lightning links to all 3 turrets, white-hot fin spin, Servo amber buff, and rapid `2x` firing driving heat swiftly to `~75`.
3. **Thermal Save & Annular Slow (`t = 3.6 s`, `E`):** Before turrets hit `100`, cast `E (Coolant Vent)` on Turret 1 & 2 while testing a dummy inside `110 px` (dry) and one in `110-260 px` (frosted + `50%` slow). Verify instant visual heat reset to Cold (`0`).
4. **Re-Heat & Controlled Burst Finale (`t = 4.6-6.2 s`, `Q` + `R`):** Build heat on turrets (mixed `25` / `85` heat), then cast `R (Controlled Burst)`. Verify `95 ms` capacitor whine silence, heat-scaled PCB fault-line detonations, interconnecting circuit arcs, stun rings, and clean recycling of all 3 turrets with `0` leftover `turret-burst` or `objects.js` meshes.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Required Practice Lab Controls & Hooks
- **Turret Heat & Count Sliders:** Interactive lab controls for active turret count (`0-3`) and per-turret heat preset (`0 Cold`, `50 Warm`, `85 Critical`, `100 Auto-Overheat`), plus `Servo Visible` toggle.
- **Layer Isolation Toggles:** Individual switches for (1) Caster & Turret/Servo Rigs, (2) Authoritative `telegraph.js` (`34 px` pad, `110-260 px` annulus, `230 px` blast), (3) Core 3D Fault-Line / Annular Wave / Lightning Meshes, (4) Secondary Sparks / Debris / Vapor, (5) Optical `ImpactPostPass` & Selective Bloom.
- **Deterministic Hooks:** `seed(n)` (`createSeededRng`, zero `Math.random()`), `evaluateAt(t)` (`0.25x-2.0x` + `1/60 s` step), `setPausedForScreenshot(true)`, `setBloomEnabled(bool)`, and `setReducedMotion(true)` (clamps 3-frame `R` overexposure, chromatic split, and shake while keeping PCB fractures, `110 px` safe eye, and heat state colors clear).

### 6.2 Architecture, Quality Tiers & Budget Gate
- **Zero Per-Frame Allocations & NaN-Safe GLSL:** Turret meshes, fracture slabs, annular toruses, and lightning strips are 100% pooled via `k.vfxPool` (removing per-detonation `new T.MeshBasicMaterial` in legacy `turret-burst.js`); all shaders enforce `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`, and `precision highp float;`.
- **Quality Tier Degradation:**
  - **Desktop (`high`):** `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` mist & fracture floor seams), full `ImpactPostPass`, `<= 3` pooled `PointLight`s, peak VFX draw-call delta `<= 45` (even with 3 simultaneous `R` turret detonations).
  - **Mobile (`med`):** `uHasDepth = 0.0` analytical soft-border fallback, `'lite'` `ImpactPostPass`, `<= 1` `PointLight`, peak VFX draw-call delta `<= 20`.
  - **Low-End (`low`):** Direct `gl.render`, `bloom = false`, `0` `PointLight`s; `#0B2438` / `#082933` dark PCB chassis silhouettes maintain sharp contrast without bloom.
- **Acceptance Sign-Off Checklist:**
  - [ ] All 5 slots (`AA`, `Q`, `W`, `E`, `R`) match `MASTER_TOPOLOGY_MATRIX.md` silhouettes and 3-value HDR palettes.
  - [ ] All 6 turret heat states (`Cold`, `Warm`, `Critical`, `Overclocked`, `Vented`, `Detonated`) read unmistakably at a glance.
  - [ ] `E (Coolant Vent)` visually guarantees a strictly clear `0-110 px` inner pocket and crisp `110-260 px` annular frost ring.
  - [ ] `R (Controlled Burst)` cleanly scales with `m.turretHeat` and deduplicates `objEnd` without double-explosions.
  - [ ] 6-frame unpaused Playwright capture (`seed(42)`) and 100-cast stress test pass with `0` WebGL errors, `0` NaN bloom blackouts, and `delta === 0` geometry/texture leaks.
  - [ ] Programmer-office hardware-bench theme (PCB traces, copper heat-sinks, solder arcs, quartz crystal, liquid-nitrogen louvers) verified.
