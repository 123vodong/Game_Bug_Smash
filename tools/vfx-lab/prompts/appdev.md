# Three.js AAA VFX Implementation Brief — Swipe (`appdev`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** [`src/three/fx/skills/appdev.js`](../../../src/three/fx/skills/appdev.js)

---

## 1. Header & Rig Contract

### 1.1 Authoritative Champion Metadata
- **ID / Display Name:** `appdev` / **Swipe** ("the App Developer")
- **Role / Lane:** Marksman / Bot
- **Attack Type / Range:** Ranged (`500 px`, `5.00` scene units at `S = 0.01`)
- **Blurb & Theme Anchor:** "Throws last year's flagship phones at you. Ships an update mid-fight." All VFX read as mobile-app UI hardware and touchscreen gestures: beveled smartphone-card projectiles, red-badge push-notification darts, 3-phone app-update progress-bar fans, curved holographic touchscreen swipe-to-reload arcs with active-reload gold timing bars and crimson jam sputters, and 7-phone App Store rocket-launch volleys trailing 5-star review shards.
- **Authoritative Palette (`shared/moba/champions.js`):**
  - Primary champion hex: `#ff4fa3` (`0xff4fa3`)
  - Rig palette: `[0xff4fa3, 0x222222]` (app-store hot pink + obsidian phone bezel)
  - Visual flair (`router.js`): `c2: 0xffffff`, `g: 0`, `v: 1.2`, `up: 0.6`, `sz: 1.2`, `head: SH.RING`
  - Ammo / Magazine Kit (`kit.res`): `{ key: 'ammo', max: 6, start: 6, gainPerSec: 0, show: 'ammo' }` (synced via `TeamChamp.buffs` tag `kit:ammo:<0..6>`).

### 1.2 3D Rig & Unified Socket Anchor Map
- **3D Rig Type:** Procedural `ProcRig` (`P:block`, `SIZE_K = [1.1, 0.95]`, `WEAPON_STYLE = 'channel'`)
- **Office Gear (`gear.js` / `look`):** `outfit: 'tshirt'`, `hat: 'beanie'`, `prop: 'phone'` (mounted on right arm)
- **Unified Bone/Socket Anchors (`units.getSocketWorldPos` / `units.getSocketBasis`):**

| Socket | Bone / Fallback Mapping | VFX Attachment Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` on right-hand `phone` prop tip (fallback: `handslot.r` at local `(0, 0, 0.48)`) | `AA` phone-card toss, `Q` push-notification dart launch, `W` 3-phone fan muzzle, `R` 7-phone rocket-launch apex |
| `hand_r` | `handslot.r` (`armR`) | `E` touchscreen swipe gesture spark, `E` jam smoke sputter |
| `hand_l` | `handslot.l` (`armL`, added in Phase 1 `ProcRig` update) | `E` holographic glass reload tray brace, floating `0-6` magazine app-pip stack |
| `chest` | `chest` | `E` curved holographic touchscreen swipe-back arc, Perfect Reload gold overdrive aura |
| `head` | `head` | `E` gold timing-bar lock glint or red jam error icon |
| `feet` | `root` (`y = 0.04`) | `E` `220 px` backstep heel-skid touch ripple, `R` launch recoil floor wave |

### 1.3 Gameplay, Sim Event Contract & Magazine/Reload State Machine
- **Magazine & Reload States (Synced from `kit:ammo:<0..6>` + `reload` / `reloadEnd` events):**
  1. **Loaded (`ammo: 2-6`):** Compact translucent holographic app-dock pip indicator orbits softly beside `hand_l` showing live ammo count (`#FF4FA3` glossy tiles, `< 0.9` idle luminance).
  2. **Low Magazine (`ammo: 1`):** Single remaining tile blinks amber-pink at `3 Hz` (signals `W` needs `>= 2` ammo, only `Q` or 1-ammo `R` available).
  3. **Empty (`ammo: 0`):** Dock dims to dark `#330D22` outline with muted battery-low blip; casting `Q/W/R` blocked until `E` reload.
  4. **Reloading (`E` Active, `0-1700 ms`, `lockCasts: true`):** Curved holographic glass touchscreen arc wraps Swipe's torso displaying a live progressing sweep bar (`0.0 -> 1.0` over `1700 ms`) with a distinct **Gold Perfect Zone (`40%-60%` = `680-1020 ms`)** highlighted in `#FFF3A8`.
  5. **Perfect Reload (`m.k === 'reloadEnd'`, `m.perfect || m.ok`):** Instant full `6/6` refill + explosive `#FFF3A8 (2.7x)` gold lock flash + `+35% AS / +20% MS` overdrive wisps for `3000 ms`.
  6. **Jammed Reload (`m.k === 'reloadEnd'`, missed press outside `40-60%`, `jamMs: 500 ms`):** Crimson-orange error crackle (`#FF3B3B` / `#FF8C42`), flickering frozen-screen glass glitch shards, and sputtering dark smoke at `hand_r` for `500 ms` before completing refill.
  7. **Passive Normal Completion (no second E press at `1700 ms`):** Clean crisp pink-white dock refill chime with zero buff and zero jam penalty.
- **Wire Events:**
  - `atk`: Ranged `500 px` smartphone-card bolt (`speed: 1700`).
  - `Q`: `m.k === 'proj'` (`range: 840 px`, `speed: 1900`, `width: 62 px`, `slow: 15%` `600 ms`, spends `1` ammo) + `m.k === 'hit'`.
  - `W`: `m.k === 'proj'` x3 fan (`range: 760 px`, `speed: 1800`, `width: 62 px`, `spread: 24 deg`, `slow: 25%` `1000 ms`, spends `2-3` ammo) + `m.k === 'hit'`.
  - `E`: `m.k === 'reload'` + `m.k === 'dash'` (`220 px` backstep) -> `m.k === 'reloadEnd'` (`m.perfect` / `m.ok` vs jam) + `m.k === 'buff'` (`3000 ms`).
  - `R`: `m.k === 'proj'` x7 fan (`range: 1200 px`, `speed: 1950`, `width: 72 px`, `spread: 50 deg`, `execute: 15% missing HP`, dumps `1-6` ammo with `+10%` damage per ammo spent) + `m.k === 'hit'`.

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact lock mirrored from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Only **Hot Core (`> 1.05`)** triggers selective bloom (`threshold: 1.06`).

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `appdev` AA | Basic Attack (Ranged) | `Linear Rail` | Spinning beveled smartphone-card bolt with a hot-pink touch-ripple tail fired from `RightHand` | `#330D22` / `#FF4FA3` / `#FFE6F4 (2.0x)` | Ranged 500 px; socket `RightHand` -> target | 25ms thumb flick; pink glass tap-flash; 4 glowing UI pixel tiles |
| `appdev` Q | Push Notification (`projectile`) | `Linear Rail` | Sleek glowing red-badge notification-banner dart slicing straight forward with a sharp ping-bell shock-ring | `#380E20` / `#FF4B83` / `#FFFFFF (2.5x)` | Range 840 px, speed 1900, width 62 px; slow 15% 600 ms; 1 ammo | 40ms quick draw; glossy pink-red badge impact pop; fading unread-count blip |
| `appdev` W | Burst Update (`projectile`, 3-fan) | `Angular Cone` | Synchronized 3-phone splayed fan carving a translucent pink app-update progress-bar wedge across 24 degrees | `#360B24` / `#FF2965` / `#FFD6EC (2.6x)` | Range 760 px, speed 1800, width 62 px, 3 projectiles, spread 24 deg; slow 25% 1000 ms; 2-3 ammo | 55ms carousel cock; 3-lane fanned streak + shimmering update-bar sweep; scattered glowing app icons |
| `appdev` E | Swipe Left (`reload`) | `Curved Refractive Dome/Wall` | Curved holographic glass touchscreen arc swiping behind Swipe during the 220 px backstep, flashing gold on perfect reload or sputtering red on jam | `#2B142E` / `#FF4FA3` / `#FFF3A8 (2.7x)` | Backstep 220 px; reload 1700 ms (perfect 40-60%, jam 500 ms); perfect +35% AS/+20% MS 3000 ms | 50ms glass swipe-back; gold timing-bar lock flash (or crimson crackle on jam); glowing touch-arc dissolve |
| `appdev` R | App Store Launch (`projectile`, 7-fan) | `Flocking Swarm` | Massive 7-phone rocket-launch volley trailing 70 orbiting glowing 5-star review shards and magenta contrails across a 50-degree spread | `#3D0820` / `#FF2965` / `#FFFFFF (3.1x)` | Range 1200 px, speed 1950, width 72 px, 7 projectiles, spread 50 deg; execute 15% missing HP; dumps 1-6 ammo | 90ms launch-button press silence; 2-frame magenta-white star-burst + 7-rail shockwave; raining golden star fragments |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop (Magazine-Aware)
- **Cycle Period:** `1.6 s` continuous deterministic loop (`evaluateAt(t % 1.6)`).
- **Foot Lock Contract:** Sneakers remain firmly pinned on `feet` (`y = 0.04`) with zero slip across two cycles.
- **State Behavior:**
  - Right hand (`hand_r`) performs a crisp thumb-scroll flick across the glowing smartphone prop (`2` frames wrist follow-through); `hand_l` floats the subtle `0-6` holographic app-dock ammo pips.
  - Under Perfect Reload Overdrive (`+35% AS / +20% MS` `3000 ms`), the phone rim and heel taps glow warm gold `#FFF3A8` with brisk cadence.

### 3.2 Basic Attack (`AA`) — Smartphone-Card Bolt
- **Topology:** `Linear Rail` (`500 px` ranged projectile, `speed: 1700 px/s`).
- **Palette:** Dark `#330D22` / Mid `#FF4FA3` / Hot Core `#FFE6F4 (2.0x)`.
- **Cast-to-Impact Timing:**
  1. **Wind-Up (`25 ms` thumb flick):** `units.triggerCastRecoil(sid, 'atk', -0.16)`; phone screen flashes `#FFE6F4` at `weapon_tip`; `units.pulseRim(sid, 0xff4fa3, 0.85, 0.12)`.
  2. **Projectile & Trail:** Spinning beveled 3D smartphone-card slab (`#330D22` obsidian chassis + `#FF4FA3` screen bezel + `#FFE6F4 (2.0x)` touch-point core) towing a crisp hot-pink `createRibbonTrail` touch-ripple tail.
  3. **Hit Impact:** Glossy pink glass tap-flash at target `chest` + `4` seeded glowing UI pixel tiles (`createDebrisChunkGeometry`) + `PointLight` (`peak: 5`, `0.10 s`).
  4. **Miss / Max Range:** Card dissolves into 3 tiny pixel blips at `500 px`.
- **Test Scene Setup:** Fire `AA` at a dummy at `470 px` (hit) and lateral-dodging dummy (miss); confirm `AA` does not consume `kit:ammo`.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R` + Reload/Ammo Variants)

### 4.1 Q — Push Notification (`projectile`, `1` Ammo)
- **Topology:** `Linear Rail` | **Palette:** `#380E20` / `#FF4B83` / `#FFFFFF (2.5x)`
- **Authoritative Contract:** `proj`, `range: 840 px`, `speed: 1900`, `width: 62 px`, `slow: 15%` (`600 ms`), spends `1` ammo (`cd: 0.8 s`).
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-35 ms`):** Quick side-draw flick from `weapon_tip`, pulling 1 glowing ammo pip from `hand_l` dock into the launcher; `units.pulseRim(sid, 0xff4b83, 1.1, 0.16)`.
  - **Beat 2 — Telegraph (`0-40 ms`):** Crisp `840 x 62 px` authoritative lane flash (`kit.line` / `telegraph.js`) styled as a sleek notification-banner rail.
  - **Beat 3 — Pre-Impact Hold (`40 ms` quick draw / muzzle release + Impact Climax on `hit`):** `40 ms` crisp thumb-release pause -> launches sleek notification-banner dart (`#380E20` frame + `#FF4B83` red-badge dot + `#FFFFFF (2.5x)` leading banner bevel). On `m.k === 'hit'`: 1-frame glossy pink-red badge impact pop (`bloomPulse(0.42, 0.12)`), tight ping-bell `ImpactPostPass` ring (`0.3` amplitude), and `PointLight` (`peak: 9`, `0.16 s`).
  - **Beat 4 — Sustained Payload (Projectile Transit):** Sleek 3D notification banner dart slices forward at `1900 px/s` surrounded by a tilted ping-bell shock-ring (`createMuzzleRingGeometry`) and taut `createRibbonTrail` (`DEPTH_FADE_GLSL` floor seam where passing near ground/walls). Hit targets display a brief `600 ms` pink slow-ping ring.
  - **Beat 5 — Cooling Aftermath (`380 ms`):** Unread-count badge blip pops and erodes cleanly via alpha erosion; `5` seeded banner shards dissolve; `PointLight` hits `0.0`.
- **Test Scene Setup:** Fire 6 rapid `Q` casts at `0.8 s` cadence toward a dummy at `650 px`, verifying magazine decrement `6 -> 0` and clean blocked-cast behavior at `ammo = 0`.

### 4.2 W — Burst Update (`projectile`, `3`-Phone Fan, `2-3` Ammo)
- **Topology:** `Angular Cone` | **Palette:** `#360B24` / `#FF2965` / `#FFD6EC (2.6x)`
- **Authoritative Contract:** `proj` x3 fan, `spread: 24 deg`, `range: 760 px`, `speed: 1800`, `width: 62 px`, `slow: 25%` (`1000 ms`), requires `>= 2` ammo (spends `2` or `3` ammo).
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-45 ms`):** Swipe fans 3 glowing smartphones in a carousel arc across `weapon_tip`, draining `2` or `3` ammo pips from `hand_l` dock; `units.pulseRim(sid, 0xff2965, 1.3, 0.22)`.
  - **Beat 2 — Telegraph (`0-55 ms`):** Authoritative `24 deg` splayed 3-lane corridor (`760 px`) overlaid with a translucent pink app-update progress-bar wedge (`createSdfSigilMaterial`).
  - **Beat 3 — Pre-Impact Hold (`55 ms` carousel cock) + Impact Climax:** `55 ms` fan-lock click, then simultaneous 3-phone discharge (`easeOutExpo`): `#FFD6EC (2.6x)` muzzle burst across `24 deg` (`bloomPulse(0.46, 0.15)`), directional `ImpactPostPass` wedge pulse, and `PointLight` (`peak: 12`, `0.20 s`). When spending `3` ammo (full burst), the center progress-bar wedge intensifies `+20%` luminance compared to a `2`-ammo cast.
  - **Beat 4 — Sustained Payload (`0-420 ms` Transit):** Synchronized 3-phone beveled projectiles fly along `(-12 deg, 0 deg, +12 deg)` connected by a shimmering translucent pink app-update progress-bar ribbon (`createArcRibbonGeometry`, 2-phase curl flowmap scanlines, `DEPTH_FADE_GLSL` floor seam). Hit targets burst into `10` scattered glowing app-icon squares and carry a `1000 ms` update-spinner slow halo.
  - **Beat 5 — Cooling Aftermath (`480 ms`):** Progress-bar wedge erodes outward into square pixel tiles; app-icon debris fades cleanly; `PointLight` decays to `0.0`.
- **Test Scene Setup:** Place 3 dummies arrayed across a `24 deg` fan at `580 px`; run Pass 1 with `ammo = 3` (full 3-ammo spend) and Pass 2 with `ammo = 2` (minimum spend) plus Pass 3 at `ammo = 1` (blocked).

### 4.3 E — Swipe Left (`reload`, Backstep `220 px` + Perfect / Normal / Jammed States)
- **Topology:** `Curved Refractive Dome/Wall` | **Palette:** `#2B142E` / `#FF4FA3` / `#FFF3A8 (2.7x)` (Crimson-Orange `#FF3B3B` / `#FF8C42` on Jam)
- **Authoritative Contract:** Backstep `220 px`, reload duration `1700 ms` (`lockCasts: true`), active recast window `40-60%` (`680-1020 ms`):
  - **Perfect Hit (`40-60%`):** Instant full refill + `+35% AS / +20% MS` for `3000 ms`.
  - **Missed Press (`< 40%` or `> 60%`):** Gun jams (`+500 ms` penalty delay).
  - **No Second Press:** Clean completion at `1700 ms`.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-40 ms`):** Swipe flicks `hand_r` sharply left across `chest` while kicking off forward foot for the `220 px` backstep; `units.pulseRim(sid, 0xff4fa3, 1.2, 0.22)`.
  - **Beat 2 — Telegraph (`0-50 ms`):** Curved refractive glass touchscreen arc (`createEnergyDomeGeometry` partial curved screen) unfolds cleanly along the `220 px` backstep path.
  - **Beat 3 — Pre-Impact Hold (`50 ms` glass swipe-back) + Outcome Climax:**
    - *Launch Hold (`50 ms`):* Crisp glass-swipe tension pause at origin before sliding smoothly `220 px` backward leaving a `#FF4FA3` touch-gesture wake (`DEPTH_FADE_GLSL` floor seam).
    - *Outcome A — Perfect Reload Climax (`m.perfect || m.ok` inside `680-1020 ms`):* `2`-frame `#FFF3A8 (2.7x)` gold timing-bar lock flash snapping across the curved glass screen (`bloomPulse(0.50, 0.16)`), crisp golden `ImpactPostPass` ring, `PointLight` (`peak: 14`, `0.24 s`), and all `6` ammo pips snapping into `hand_l` dock simultaneously.
    - *Outcome B — Jammed Reload Climax (missed press):* Glass screen fractures with crimson-orange `#FF3B3B` / `#FF8C42` glitch lines (`createLightningStrip` miniature sputter arcs), `6` red error shards pop off `hand_r`, and dark smoke puffs hiss for `500 ms` (`jamMs`).
    - *Outcome C — Passive Reload (`1700 ms`):* Clean `#FF4FA3` -> `#FFE6F4` slide-to-unlock chime refill with zero gold flash or jam smoke.
  - **Beat 4 — Sustained Payload (`0-1700 ms` Active Glass Arc + `3000 ms` Overdrive):** Curved holographic touchscreen arc (`createEnergyDomeMaterial`, `#2B142E` tinted glass + `#FF4FA3` Fresnel bezel + live `0 -> 1` progress cursor sweeping across the `40-60%` `#FFF3A8` gold band) tracks Swipe's `chest`. On Perfect Reload, golden speed/AS ribbons trail `feet` and `weapon_tip` for `3000 ms`.
  - **Beat 5 — Cooling Aftermath (`450 ms`):** Curved touch-arc glass dissolves vertically from bottom seam upward via alpha erosion; glowing touch motes drift out; `PointLight` settles to `0.0`.
- **Test Scene Setup:** Start at `ammo = 0` and execute 3 distinct passes from identical origin `A`: (1) Second `E` press at `t = 0.85 s` (`50%`, Perfect Gold Reload + `3000 ms` overdrive); (2) Second `E` press at `t = 0.35 s` (`20%`, Jammed Crimson Sputter `+500 ms`); (3) No second press (Normal `1700 ms` refill).

### 4.4 R — App Store Launch (`projectile`, `7`-Phone Rocket Volley, `1-6` Ammo Dump)
- **Topology:** `Flocking Swarm` | **Palette:** `#3D0820` / `#FF2965` / `#FFFFFF (3.1x)` (accented with golden `#FFD23F` 5-star review fragments)
- **Authoritative Contract:** `proj` x7 fan across `50 deg`, `range: 1200 px`, `speed: 1950`, `width: 72 px`, `execute: 15% missing HP`, dumps all remaining ammo (`1-6`) for `+10%` damage per ammo spent.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-70 ms`):** Swipe sweeps all remaining `1-6` ammo pips from `hand_l` dock into a roaring fanned rocket-launcher rack at `weapon_tip`; `units.pulseRim(sid, 0xff2965, 2.0, 0.35)`.
  - **Beat 2 — Telegraph (`0-90 ms`):** Authoritative `50 deg`, `1200 px` 7-lane cone (`telegraph.js`) flashes with crisp App Store launch countdown rails (`createSdfSigilMaterial`).
  - **Beat 3 — Pre-Impact Hold (`90 ms` launch-button press silence) + Impact Climax:** `90 ms` launch-button press stillness as all 7 phones lock fins and compress inward, then ignite simultaneously (`easeOutExpo`): 2-frame `#FFFFFF (3.1x)` / `#FF2965` star-burst flash (`bloomPulse(0.55, 0.24)`), 7-rail `ImpactPostPass` radial shockwave + subtle magenta wash (clamped gentle under `reducedMotion`), and `PointLight` (`peak: 22`, `0.36 s`). Ammo-dump count (`1 -> 6`) scales star-shard swarm density (`25 -> 70`) and muzzle shockwave intensity (`0.7x -> 1.3x`).
  - **Beat 4 — Sustained Payload (`0-620 ms` Volley Transit):** Seven oversized rocket-finned flagship phones roar across `50 deg` towing blistering `#FF2965` / `#FFFFFF` magenta contrails (`createRibbonTrail`, `DEPTH_FADE_GLSL` floor seam). A single pooled `InstancedMesh` drives up to `70` orbiting glowing 5-star review shards (`createShardGeometry` beveled star facets) corkscrewing along the 7 contrails in a dense flocking swarm. Enemies hit at low HP (`< 30%`) trigger a sharp `#FFFFFF` execute star-shatter burst.
  - **Beat 5 — Cooling Aftermath (`850 ms`):** Raining golden-pink 5-star fragments tumble down (`g = -2.2`) and dissolve via alpha erosion; magazine visibly drops to Empty (`0/6`) prompting `E (Swipe Left)`; `PointLight` and `ImpactPostPass` return to `0.0`.
- **Test Scene Setup:** Run two passes across 3 spread dummies at `850 px` (1 dummy at `20% HP` for execute check): Pass 1 with `ammo = 6` (full `70`-star swarm + max shockwave) and Pass 2 with `ammo = 1` (minimal `25`-star swarm) to verify clear ammo-dump scaling.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this complete magazine-cycle marksman flow (`seed(42)`):
1. **Poke & Fan Spend (`t = 0.0-1.6 s`, `ammo: 6 -> 2`):** Start at `6/6` ammo. Fire `Q (Push Notification)` (`6 -> 5`) -> `AA` -> `W (Burst Update)` spending `3` ammo (`5 -> 2`) across 3 spread dummies. Verify live `hand_l` app-dock pip count decrements on every cast.
2. **Low-Ammo Warning & Dump (`t = 2.0-2.8 s`, `ammo: 2 -> 0`):** Fire `Q` (`2 -> 1`, verify Low Magazine blink) -> `R (App Store Launch)` dumping final `1` ammo (or reset to `6/6` in Pass 2 to test full 6-ammo `70`-star launch). Confirm magazine reaches `0/6` Empty state.
3. **Active Reload — Jam Recovery (`t = 3.2 s`, `E` early press at `25%`):** Cast `E (Swipe Left)` backstepping `220 px`; tap `E` early at `t = 3.6 s` (`< 40%`). Verify crimson glass glitch crackle, `500 ms` jam smoke, and delayed refill.
4. **Active Reload — Perfect Overdrive (`t = 6.2 s`, `E` press at `50%`):** Spend ammo, cast `E`, press `E` cleanly inside the `40-60%` (`680-1020 ms`) Gold Perfect Window. Confirm `#FFF3A8 (2.7x)` lock flash, instant `6/6` dock refill, and `3000 ms` `+35% AS / +20% MS` gold trail during rapid follow-up `Q -> W -> R (6-ammo)` finisher.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Required Practice Lab Controls & Hooks
- **Magazine & Reload Outcome Presets:** Interactive lab controls for starting `Ammo (0-6)`, `E Reload Mode (Perfect 50% / Jam 20% / Passive 100%)`, and `Target HP (100% / 20% Execute)`.
- **Layer Isolation Toggles:** Individual switches for (1) Caster Rig & Ammo Dock, (2) Authoritative `telegraph.js` (`62 px` rail, `24 deg` wedge, `50 deg` launch cone), (3) Core 3D Phones / Progress Wedge / Glass Arc / 70-Star Swarm, (4) Secondary Contrails / App Icons / Jam Smoke, (5) Optical `ImpactPostPass` & Selective Bloom.
- **Deterministic Hooks:** `seed(n)` (`createSeededRng`, zero `Math.random()`), `evaluateAt(t)` (`0.25x-2.0x` + `1/60 s` step), `setPausedForScreenshot(true)`, `setBloomEnabled(bool)`, and `setReducedMotion(true)` (clamps launch flash, chromatic aberration, and shake while keeping reload timing bar, phone volleys, and 5-star shards crystal clear).

### 6.2 Architecture, Quality Tiers & Budget Gate
- **Zero Per-Frame Allocations & NaN-Safe GLSL:** All `70` 5-star shards render in a single pooled `InstancedMesh`; all 7 rocket contrails use pre-allocated `DynamicDrawUsage` ribbons; all shaders guard `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`, and `precision highp float;`.
- **Quality Tier Degradation:**
  - **Desktop (`high`):** `uHasDepth = 1.0`, full `70`-star swarm on 6-ammo `R`, full `ImpactPostPass`, `<= 3` pooled `PointLight`s, peak VFX draw-call delta `<= 45`.
  - **Mobile (`med`):** `uHasDepth = 0.0` analytical soft-border fallback, `35`-star swarm cap, `'lite'` `ImpactPostPass`, `<= 1` `PointLight`, peak VFX draw-call delta `<= 20`.
  - **Low-End (`low`):** Direct `gl.render`, `bloom = false`, `0` `PointLight`s; `#330D22`/`#3D0820` dark phone bezels against hot `#FF4FA3` and `#FFF3A8` read cleanly without bloom.
- **Acceptance Sign-Off Checklist:**
  - [ ] All 5 slots (`AA`, `Q`, `W`, `E`, `R`) match `MASTER_TOPOLOGY_MATRIX.md` silhouettes and 3-value HDR palettes.
  - [ ] All magazine states (`6..1`, `0 Empty`) and all 3 `E` reload outcomes (`Perfect Gold`, `Jammed Crimson`, `Passive`) are visually unmistakable and synced to `kit:ammo` + `reloadEnd`.
  - [ ] Authoritative projectile lanes (`Q` `840 x 62 px`, `W` `760 px / 24 deg`, `R` `1200 px / 50 deg`) align 1:1 with sim hitboxes.
  - [ ] 6-frame unpaused Playwright capture (`seed(42)`) and 100-cast stress test pass with `0` WebGL errors, `0` NaN bloom blackouts, and `delta === 0` geometry/texture leaks.
  - [ ] Programmer-office mobile-app developer theme (flagship phones, push badges, update bars, touchscreen swipe, 5-star store launch) verified with zero generic fantasy visuals.
