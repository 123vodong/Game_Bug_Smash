# Three.js AAA VFX Implementation Brief — Brew (`barista`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** `src/three/fx/skills/barista.js`

---

## 1. Header & Rig Contract

| Field | Authoritative Value (`shared/moba/champions.js` & `src/three/units/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `barista` / **Brew** — *the Office Barista* |
| **Role / Lane** | Support / `support` |
| **Attack Type / Range** | Ranged / `480 px` (`4.80` scene units at `S = 0.01`) |
| **3D Rig Type** | Procedural Rig (`ProcRig` `'P:round'`, right-hand prop `mug` / brass portafilter, `SIZE_K: [0.95, 1.0]`, cast anim style `'slam'`) |
| **Office Gear (`look`)** | `outfit: 'barista'`, `hat: 'flatcap'`, `prop: 'mug'`, `palette: [0x6F4E37, 0xF5E6D3]` |
| **Primary Palette Hex** | `#C8864A` (espresso crema caramel) / `#6F4E37` (dark roast) / `#F5E6D3` (steamed milk ivory) |
| **Module Registration** | `export default { atk: { upgraded: true, ... }, q, w, e, r }` — every slot sets `upgraded: true` to suppress legacy `skill-presentation.js`, `signature-layers.js`, and `sprites.cast` overlap |

### Unified Bone & Socket Anchor Map (`units.getSocketWorldPos` / `units.getSocketBasis`)

| Socket Name | Rig Node Binding (`ProcRig P:round`) | Primary VFX Attachment Role |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at spout of `mug` / portafilter (or `handslot.r` at local `(0, 0, 0.48)`) | `AA` coffee-bean crema toss, `Q` 3-jet espresso spray nozzle, `E` syrup pour spout |
| `hand_r` | `armR -> handslot.r` (`(0, -0.55, 0.05)`) | Beat 1 tamper flick and portafilter lock recoil |
| `hand_l` | `armL -> handslot.l` (`(0, -0.55, 0.05)`) | Secondary steam-wand nozzle for `W` Steamed Milk and `R` brass service bell tap |
| `chest` | `chest` | Floating 3-slot ingredient mix indicator (`kit:mix:<S|M|G>`) orbiting smoothly around apron/tray height |
| `head` | `head` | Flatcap steam puff and `R` service-bell ding acoustic ring |
| `feet` | `root` (`y = 0.04`) | `W` milk-foam wave base, `R` Latte Art dome / Sugar Rush swirl / Mocha Break floor contact |

### Authoritative Sim Wire Events, Mix Rules & Scaling

- **Basic Attack (`atk`):** `{ f, t, r: true }` — ranged `480 px`, replaces legacy `ATK_STYLE.barista` (`BLOT` at `speed: 1400`).
- **Mix Accumulation (`kit:mix:<str>`, up to 3 ingredients, `15 s` window):**
  - `Q` adds `S` (Shot), `W` adds `M` (Milk), `E` adds `G` (Syrup/Sugar). Synced on `TeamChamp.buffs` as `kit:mix:SSG`, `kit:mix:M`, etc.
  - Up to 3 tiny orbiting cafe ingredient pips hover near `chest` (dark espresso drop `S`, ivory foam bead `M`, amber honey crystal `G`), fading cleanly if the `15 s` window expires unused.
- **Q (`proj`, 3-stream):** 3 `{ k: 'proj', sid, slot: 'q', x, y, dx, dy, range: 700, speed: 1450, width: 70, color: 0xC8864A }` across `spread: 28 deg` + `hit` + `cc` (`blind 1000 ms`, `slow 20% 1200 ms`).
- **W (`allies`):** `{ k: 'heal', sid, slot: 'w', x, y, r: 450, color: 0xF5E6D3 }` + `{ k: 'buff', sid, slot: 'w', color: 0xF5E6D3 }` (`duration: 3000 ms`, `+12% MS`).
- **E (`circle`):** `{ k: 'circle', sid, slot: 'e', x, y, r: 190, delay: 400, color: 0xFFB347 }` (`range: 700 px`, `slow 50% 1800 ms`).
- **R (`serve` — 5 Multi-Outcome Recipes + `sizeMul: [0.6, 0.85, 1.0]`):**
  - Emits `{ k: 'serve', sid, mix: '<S|M|G>{0..3}', outcome: 'shot' | 'milk' | 'syrup' | 'mocha' | 'plain', x, y, r, color, fx: 'serveShot' | 'serveMilk' | 'serveSugar' | 'serveMocha' | 'servePlain' }` immediately followed by its inner cast wire event (`circle` for `shot`/`plain`, `heal`+`buff` for `milk`, `buff` for `syrup`, `zone` for `mocha`), then clears `kit:mix`.
  - **Outcome Resolution Rule:** Empty (`0` ingredients) -> `plain`; strict majority `S` -> `shot`; strict majority `M` -> `milk`; strict majority `G` -> `syrup`; any tie (`SM`, `SG`, `MG`) or all three (`SMG`) -> `mocha`.
  - **Ingredient Count Power/Scale Factor (`sizeMul`):** `1` ingredient -> `0.60x`, `2` ingredients -> `0.85x`, `3` ingredients -> `1.00x` (`0` ingredients `plain` uses fixed `1.0x` of its modest `200 px` base). Visual core height, particle count, and HDR boost scale proportionally with ingredient count while preserving exact authoritative hitbox radius `m.r`.

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact mirror of [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 3, Champion 17 — all 9 locked rows):

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `barista` AA | Basic Attack (Ranged) | `Cresting Wave` | Arcing roasted-coffee bean and hot crema droplet trailing a tiny aromatic steam curl from `RightHand` portafilter | `#2B1A0E` / `#C8864A` / `#FFF2DC (2.0x)` | Ranged 480 px; socket `RightHand` pour | 35ms tamper flick; warm crema splash dot; dissipating coffee steam |
| `barista` Q | Espresso Shot (`projectile`, 3-stream) | `Angular Cone` | Three pressurized dark-roast espresso jets spraying from a brass portafilter across 28 degrees with scalding crema mist | `#2E160A` / `#C8864A` / `#FFE8B8 (2.6x)` | Range 700 px, speed 1450, width 70 px, 3 jets, spread 28 deg; slow 20% 1200 ms, blind 1000 ms; +SHOT | 50ms steam-valve hiss; triple scalding coffee arcs + blinding dark-roast splatter; evaporating crema froth |
| `barista` W | Steamed Milk (`allies`) | `Cresting Wave` | Billowing velvety ivory micro-foam cloud curling gently outward with swirling latte-rosetta ribbons around nearby allies | `#3B3126` / `#F5E6D3` / `#FFFFFF (2.4x)` | Self radius 450 px, 3000 ms; heal + +12% MS; +MILK | 55ms steam-wand hiss; plush rising foam crest + warm ivory heal wash; soft dissipating milk vapor |
| `barista` E | Syrup Spill (`circle`) | `Spline Tendrils` | Viscous golden caramel-syrup ropes splashing outward and hardening into sticky honey-amber tendrils across the floor | `#382206` / `#FFAD33` / `#FFF3B8 (2.5x)` | Range 700 px, radius 190 px, delay 400 ms; slow 50% 1800 ms; +SYRUP | 60ms bottle tip; glossy amber splash + stretching sticky caramel strands; slowly hardening amber glaze |
| `barista` R (Shot) | Serve: Triple Espresso (`circle`) | `Fault-Line Rupture` | Over-extracted volcanic espresso geyser cracking a dark-roast caldera with high-pressure brass steam spikes and a stunning blast | `#291208` / `#C8864A` / `#FFF5C2 (3.0x)` | Range 700 px, radius 290 px (scaled by mix 0.6/0.85/1.0), delay 450 ms; stun 800 ms | 85ms service-bell ding + pressure silence; 2-frame espresso-gold shockwave + fractured roast crust; rising espresso steam |
| `barista` R (Milk) | Serve: Latte Art (`allies`) | `Curved Refractive Dome/Wall` | Giant delicate translucent porcelain-foam rosetta dome enveloping allies in layered latte-art shield shells | `#3B3228` / `#F5E6D3` / `#FFFFFF (2.8x)` | Self radius 650 px, 3000 ms; heal + shield | 75ms bell chime; sweeping silk-foam cupola + frosted shield rim seams; gently floating rosetta wisps |
| `barista` R (Syrup) | Serve: Sugar Rush (`allies`) | `Flocking Swarm` | Hyperactive swarm of 90 glittering caramelized sugar-crystal prisms zipping around every ally to hyper-charge speed and attack rate | `#3B2408` / `#FFAD33` / `#FFFFFF (2.9x)` | Self radius 650 px, 4000 ms; +35% MS, +35% AS | 70ms bell ding; shimmering golden crystal tornado orbiting each ally; sparkling sugar-dust trails |
| `barista` R (Mocha) | Serve: Mocha Break (`zone`) | `Cresting Wave` | Dual-swirl chocolate-and-cream cafe vortex swirling continuously for 4s, healing allies with warm froth while scalding and slowing foes | `#241712` / `#7ED957` / `#F5E6D3 (2.8x)` | Range 700 px, radius 330 px, 4000 ms, tick 500 ms; ally heal + enemy dmg & 35% slow | 80ms double bell chime; marbled chocolate-mint swirl crest + 500ms aroma ripples; slow foam dissipation |
| `barista` R (Plain) | Serve: Plain Drip (`circle`) | `Architectural Drop` | Single comical oversized office drip-carafe splash falling vertically onto target with lukewarm brown ripples | `#261F1A` / `#8D6E63` / `#E0D4CC (2.1x)` | Range 700 px, radius 200 px, delay 350 ms; slow 30% 1000 ms | 55ms hollow drip echo; modest brown splash drop + damp floor puddle; thin lukewarm wisp |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### Ground-Pinned Idle Loop
- **Cycle Period:** `1.85 s` warm break-room sway (`evaluateAt(t)` modulo `1.85`), zero foot drift on `feet` (`y = 0.04`).
- **Pose & Squash/Stretch:** Cheerful rounded cafe bounce (`+/- 2.0%` vertical squash/stretch), `hand_r` gently swirls the `mug` / brass portafilter in a slow horizontal figure-8 while `hand_l` rests ready on the espresso apron.
- **Prop Follow-Through:** Soft curling non-bloom `#F5E6D3` aroma wisps (`0.68` luminance, `smokePuff` atlas) drift lazily `0.35` units above `weapon_tip` with `3-frame` liquid-slosh lag.

### Basic Attack (`AA`) — Roasted-Bean Crema Droplet (`Cresting Wave`)
- **Handler Contract:** `atk: { upgraded: true, fire(k, a, fromPos, toPos), hit(k, a, hitPos) }`.
- **Beat 1 (Wind-Up, `0–35 ms`):** `units.triggerCastRecoil(sid, 'atk', 0.40)` tilts the portafilter spout forward (`35 ms` tamper flick) with a warm crema glint at `weapon_tip`.
- **Beat 2–3 (Flight, `speed: 1400 px/s`, range `480 px`):** Launches a tumbling dark-roast coffee bean (`#2B1A0E`) wrapped in a curved teardrop crema crest (`#C8864A` mid + `2.0x` `#FFF2DC` hot highlight) trailing a tiny curling aromatic steam ribbon (`createRibbonTrail`).
- **Hit Impact (`hit`):** Warm crema splash dot at target `chest` + `units.pulseRim(tid, 0xC8864A, 0.85, 0.16)` + 5 seeded coffee droplets and 2 curling steam puffs (`smokePuff`).
- **Miss / Blind Path:** Bean arcs cleanly to target coordinate and splashes lightly on the floor with zero target rim flash.

---

## 4. Per-Skill 5-Beat Choreography

### Q — Espresso Shot (`Angular Cone`, 3-Stream Blind + `+SHOT`)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'projectile'`, `mana: 35`, `cd: 5 s`, `addMix: 'S'`, `range: 700 px`, `speed: 1450 px/s` (`0.483 s` flight), `width: 70 px`, `count: 3`, `spread: 28 deg`, `dmg: 45 + 10/lv + 0.38 AP`, `slow: 20% 1200 ms`, `blind: 1000 ms`.
- **Wire Events:** 3 fanned `{ k: 'proj', sid, slot: 'q', ... }` + `hit` + `{ k: 'cc', id, type: 'blind', ms: 1000 }` + `kit:mix` appends `S`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–50 ms`):** `units.triggerCastRecoil(sid, 'q', 0.65)`; `units.pulseRim(sid, 0xC8864A, 1.25, 0.25)`; a pressurized white-crema steam-valve hiss jets backward out of `weapon_tip` while a dark espresso pip (`S`) snaps into the `chest` mix orbit.
2. **Beat 2 — Telegraph (`0–50 ms` + fan corridors):** `telegraph.js` projects the 3 exact `700 x 70 px` lanes fanned across `28 deg` (`-14, 0, +14 deg`).
3. **Beat 3 — Pre-Impact Hold (`0–50 ms` valve pressure) + Release & Hit Climax:** `50 ms` pressure hiss snaps into triple scalding `2.6x` HDR `#FFE8B8` crema-nozzle bursts + pooled `PointLight` (`intensity: 10`, `#C8864A`). Struck enemies splash dark-roast espresso across `head` (`1000 ms` dark visor-splatter blind ring so enemies clearly read why basic attacks `MISS`).
4. **Beat 4 — Sustained Payload (`50–535 ms` flight):** Three pressurized fluid jet streams (`createArcRibbonGeometry` tapered liquid cones with 2-phase curl-flowmap froth, `#2E160A` dark roast underside + `#C8864A` mid body + `2.6x` `#FFE8B8` scalding leading crema arc) fan across `28 deg` trailing curling steam plumes (`smokePuff`).
5. **Beat 5 — Cooling Aftermath (`535–1080 ms`):** Espresso froth evaporates upward via curl-flowmap alpha dissolve into `#2E160A` coffee-stain specks and soft rising steam wisps; `PointLight` fades to `0.0`.

**Test Scene Setup**
- Place 3 Enemy Dummies fanned across `28 deg` at `500 px`, plus 1 Dummy outside the `28 deg` wedge. Verify all 3 inner streams connect cleanly, apply `1000 ms` dark-roast blind splatters, and add `S` to Brew's `chest` mix pips.

---

### W — Steamed Milk (`Cresting Wave`, Team Heal/MS + `+MILK`)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'allies'`, `mana: 40`, `cd: 8 s`, `addMix: 'M'`, `radius: 450 px` (`4.50` units), `duration: 3000 ms`, `heal: 40 + 9/lv + 0.28 AP`, `buff: { msPct: 0.12 }`.
- **Wire Events:** `{ k: 'heal', sid, slot: 'w', x, y, r: 450, color: 0xF5E6D3 }` + `{ k: 'buff', sid, slot: 'w', color: 0xF5E6D3 }` + `kit:mix` appends `M`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–55 ms`):** Brew angles `hand_l` steam wand downward (`units.triggerCastRecoil(sid, 'w', 0.55)`); `units.pulseRim(sid, 0xF5E6D3, 1.2, 0.28)`; an ivory micro-foam pip (`M`) snaps into the `chest` mix orbit.
2. **Beat 2 — Telegraph (`0–55 ms`):** Soft ivory perimeter contour (`createSdfSigilMaterial`) marks the exact `r = 450 px` ally-heal reach at `feet`.
3. **Beat 3 — Pre-Impact Hold (`55 ms` steam-wand hiss) + Wave Climax (`55–145 ms`):** Tight `55 ms` pressurized hiss dip blooms outward into a plush `2.4x` HDR `#FFFFFF` warm ivory foam crest + pooled `PointLight` (`intensity: 9`, `#F5E6D3`).
4. **Beat 4 — Sustained Payload (`145–850 ms` foam wave + `3000 ms` ally ribbons):** A velvety 3D ivory micro-foam wave (`Cresting Wave`: bent `createPolarRingGeometry` billowing foam torus with 2-phase curl-flowmap latte-rosetta swirls, `#3B3126` mocha-shaded foam troughs + `#F5E6D3` plush body + `2.4x` `#FFFFFF` foam peaks + `DEPTH_FADE_GLSL` floor contact seam) rolls cleanly to `r = 450 px`, wrapping Brew and every nearby ally in gentle swirling latte-rosetta heal ribbons and soft ivory `+12% MS` foot trails for `3000 ms`.
5. **Beat 5 — Cooling Aftermath (`850–1500 ms` wave / `3000–3500 ms` trails):** Micro-foam erodes gently into rising translucent milk-vapor puffs (`smokePuff`); `PointLight` decays cleanly to `0.0`.

**Test Scene Setup**
- Place Ally 1 at `300 px` (inside `450 px`) and Ally 2 at `520 px` (outside). Cast `W` and verify the curling micro-foam crest stops flush at `450 px`, wraps Ally 1 in rosetta ribbons for `3000 ms`, leaves Ally 2 untouched, and appends `M` to `chest` mix pips.

---

### E — Syrup Spill (`Spline Tendrils`, Sticky Slow Zone + `+SYRUP`)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'circle'`, `mana: 40`, `cd: 8 s`, `addMix: 'G'`, `range: 700 px`, `radius: 190 px` (`1.90` units), `delay: 400 ms`, `dmg: 35 + 8/lv + 0.30 AP`, `slow: 50% for 1800 ms`.
- **Wire Events:** `{ k: 'circle', sid, slot: 'e', x, y, r: 190, delay: 400, color: 0xFFB347 }` + `hit` + `kit:mix` appends `G`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–110 ms`):** Brew tips a glossy amber syrup bottle from `weapon_tip` (`units.triggerCastRecoil(sid, 'e', 0.60)`); `units.pulseRim(sid, 0xFFAD33, 1.2, 0.25)`; a golden caramel crystal pip (`G`) snaps into the `chest` mix orbit while a thick parabolic caramel glob arcs toward `(x, y)`.
2. **Beat 2 — Telegraph (`0–340 ms`):** `telegraph.js` renders the authoritative `r = 190 px` circle at `(x, y)` edged with a warm honey-drop perimeter bezel.
3. **Beat 3 — Pre-Impact Hold (`340–400 ms`) + Impact Climax (`400–470 ms`):** `60 ms` bottle-tip / apex hang at `[340 ms, 400 ms]` before the caramel glob splats flush at exact `t = 400 ms`: `2.5x` HDR `#FFF3B8` glossy amber splash peak, pooled `PointLight` (`intensity: 10`, `#FFAD33`), and subtle `ImpactPostPass` sticky radial ripple (`strength: 0.12`).
4. **Beat 4 — Sustained Payload (`470–1350 ms`):** Viscous golden caramel-syrup ropes (`Spline Tendrils`: 10 seeded stretching spline strands with `#382206` dark-amber glossy undersides + `#FFAD33` translucent syrup body + `2.5x` `#FFF3B8` wet specular rim + `DEPTH_FADE_GLSL` floor seam) splash outward to `r = 190 px` and pull taut across the ankles of slowed enemies (`50%` slow `1800 ms`).
5. **Beat 5 — Cooling Aftermath (`1350–2100 ms`):** Sticky strands harden into a dull `#382206` caramelized glaze and dissolve smoothly via curl-flowmap alpha erosion; 10 seeded amber sugar droplets settle; `PointLight` fades to `0.0`.

**Test Scene Setup**
- Cast `E` at `B` (`550 px`) with a patrolling Enemy Dummy crossing the `190 px` zone during the `400 ms` delay. Confirm exact `t = 400 ms` splat, `60 ms` pre-impact hold, stretching caramel tendrils, `50%` slow, and `+G` pip at `chest`.

---

### R — Serve (All 5 Multi-Outcome Recipes)

Every `R` cast begins with a unified `serve` wire event (`{ k: 'serve', sid, mix, outcome, x, y, r, color, fx }`): Brew taps a brass cafe counter service bell at `hand_l`, collapsing all `0–3` orbiting `chest` ingredient pips into the bell flash (`sizeMul` scales core intensity & particle density `0.60x / 0.85x / 1.00x` for `1 / 2 / 3` ingredients without altering authoritative `m.r`). Each of the 5 outcomes then executes its locked distinct 3D topology and full 5-beat choreography:

#### R Variant 1 (`outcome: 'shot'`) — Serve: Triple Espresso (`Fault-Line Rupture`)
- **Gameplay & Sim Event Contract:** Triggered by majority `S` (`S`, `SS`, `SSS`, `SSM`, `SSG`). Inner cast: `circle`, `range: 700 px`, `radius: 290 px`, `delay: 450 ms`, `dmg: 200 + 26/lv + 0.80 AP` (`x sizeMul`), `stun: 800 ms`, `fx: 'serveShot'`, `color: 0xC8864A`.
- **5-Beat Breakdown:**
  1. **Beat 1 (`0–130 ms`):** High-pressure espresso portafilter lock at `weapon_tip`; `units.pulseRim(sid, 0xC8864A, 1.7, 0.42)`; dark roasted steam vents down onto `(x, y)`.
  2. **Beat 2 (`0–365 ms`):** `telegraph.js` draws exact `r = 290 px` caldera circle with vibrating brass pressure-gauge ticks (`createSdfSigilMaterial`).
  3. **Beat 3 (`365–450 ms` hold -> `450–540 ms` climax):** `85 ms` service-bell ding + pressure silence dip at `[365 ms, 450 ms]`; at `t = 450 ms`, over-extracted volcanic espresso geyser erupts: 2-frame `3.0x` HDR `#FFF5C2` espresso-gold shockwave, `ImpactPostPass` strong radial shockwave (`strength: 0.26`) + brief impact accent (`reducedMotion`-clamped), `k.bloomPulse(0.55, 0.24)`, pooled `PointLight` (`intensity: 18`, `#C8864A`), and `k.shake(0.15)`.
  4. **Beat 4 (`540–1300 ms`):** Jagged dark-roast fault-line caldera (`Fault-Line Rupture`: 10 beveled `#291208` cracked espresso-crust slabs + high-pressure brass steam spikes + `DEPTH_FADE_GLSL` glowing `#C8864A` floor crevices) rings the `290 px` zone while stunned enemies (`800 ms`) carry rattling brass coffee-cup stun pips.
  5. **Beat 5 (`1300–2100 ms`):** Fractured crust settles and dissolves via alpha erosion into `#291208` dark coffee-grounds scorch while 22 rising scalding espresso steam plumes (`smokePuff`) dissipate; `PointLight` -> `0.0`.

#### R Variant 2 (`outcome: 'milk'`) — Serve: Latte Art (`Curved Refractive Dome/Wall`)
- **Gameplay & Sim Event Contract:** Triggered by majority `M` (`M`, `MM`, `MMM`, `MMS`, `MMG`). Inner cast: `allies`, self-centered `radius: 650 px`, `duration: 3000 ms`, `heal: 150 + 20/lv + 0.55 AP`, `shield: 90 + 12/lv + 0.30 AP` (`x sizeMul`), `fx: 'serveMilk'`, `color: 0xF5E6D3`.
- **5-Beat Breakdown:**
  1. **Beat 1 (`0–75 ms`):** Brew sweeps a wide pitcher-pour arc overhead; `units.pulseRim(sid, 0xF5E6D3, 1.6, 0.40)`; warm ivory mist draws inward toward `chest`.
  2. **Beat 2 (`0–75 ms`):** Delicate porcelain-rim perimeter ring outlines the exact `r = 650 px` team range at `feet`.
  3. **Beat 3 (`75–150 ms` hold -> `150–240 ms` climax):** `75 ms` brass bell chime pause snaps into a sweeping `2.8x` HDR `#FFFFFF` silk-foam flash, `ImpactPostPass` soft warm-ivory color wash (`0.14`) + gentle shockwave (`0.14`), `k.bloomPulse(0.50, 0.22)`, and pooled `PointLight` (`intensity: 15`, `#F5E6D3`).
  4. **Beat 4 (`240–1150 ms` main cupola + `3000 ms` ally shields):** A giant translucent porcelain-foam rosetta hemisphere (`createEnergyDomeGeometry` + `createEnergyDomeMaterial` with etched latte-art rosetta curl-flowmap veins, `#3B3228` espresso-etch contrast lines + `#F5E6D3` silk-foam dome + `2.8x` `#FFFFFF` frosted crest + `DEPTH_FADE_GLSL` floor seam) sweeps across `650 px`, leaving layered curved latte-art shield shells hugging every buffed ally for `3000 ms`.
  5. **Beat 5 (`1150–1850 ms` cupola / `3000–3600 ms` shields):** Rosetta veins peel upward into 20 gently floating ivory foam wisps via alpha erosion; `PointLight` -> `0.0`.

#### R Variant 3 (`outcome: 'syrup'`) — Serve: Sugar Rush (`Flocking Swarm`)
- **Gameplay & Sim Event Contract:** Triggered by majority `G` (`G`, `GG`, `GGG`, `GGS`, `GGM`). Inner cast: `allies`, self-centered `radius: 650 px`, `duration: 4000 ms`, `buff: { msPct: 0.35, as: 0.35 }` (`x sizeMul`), `fx: 'serveSugar'`, `color: 0xFFB347`.
- **5-Beat Breakdown:**
  1. **Beat 1 (`0–70 ms`):** Brew shakes the syrup shaker overhead with rapid wrist recoil; `units.pulseRim(sid, 0xFFAD33, 1.6, 0.38)`; glittering golden sugar grains converge around `weapon_tip`.
  2. **Beat 2 (`0–70 ms`):** Crisp amber-gold range ring (`r = 650 px`) flashes at `feet` with sparkling corner chevrons.
  3. **Beat 3 (`70–140 ms` hold -> `140–230 ms` climax):** `70 ms` bell ding stillness snaps into a sparkling `2.9x` HDR `#FFFFFF` / `#FFAD33` caramelized crystal burst, `ImpactPostPass` crisp radial shockwave (`strength: 0.18`), `k.bloomPulse(0.52, 0.20)`, and pooled `PointLight` (`intensity: 16`, `#FFAD33`).
  4. **Beat 4 (`230–4000 ms`):** A single pooled `InstancedMesh` hyperactive swarm of **90 glittering caramelized sugar-crystal prisms** (`Flocking Swarm`, `createShardGeometry`, `#3B2408` burnt-sugar facet shadow + `#FFAD33` amber prism + `2.9x` `#FFFFFF` glinting specular edges; capped at `45` on Mobile `med`) explodes across `650 px` and splits into tight orbiting golden crystal tornadoes around Brew and every buffed ally for the full `4000 ms` (`+35% MS`, `+35% AS`), trailing sparkling sugar-dust ribbons at `feet`.
  5. **Beat 5 (`4000–4750 ms`):** Orbiting sugar prisms decelerate, scatter gently outward, and dissolve via alpha threshold into warm golden glitter dust; `PointLight` -> `0.0`.

#### R Variant 4 (`outcome: 'mocha'`) — Serve: Mocha Break (`Cresting Wave`)
- **Gameplay & Sim Event Contract:** Triggered by any tie (`SM`, `SG`, `MG`) or balanced 3-mix (`SMG`). Inner cast: `zone`, `range: 700 px`, `radius: 330 px`, `duration: 4000 ms`, `tickMs: 500 ms` (8 pulses), ally `heal: 16 + 3/lv + 0.08 AP`, enemy `dmg: 22 + 4/lv + 0.10 AP` + `slow: 35% 700 ms` (`x sizeMul`), `fx: 'serveMocha'`, `color: 0x7ED957`.
- **5-Beat Breakdown:**
  1. **Beat 1 (`0–80 ms`):** Brew swirls both hands in a synchronized pour-and-froth gesture; `units.pulseRim(sid, 0x7ED957, 1.6, 0.40)`; dual chocolate-brown and mint-ivory streams spiral down onto `(x, y)`.
  2. **Beat 2 (`0–80 ms`):** `telegraph.js` stamps the exact `r = 330 px` cafe zone bordered by alternating mint-green (ally heal) and dark-mocha (enemy scald) ticks.
  3. **Beat 3 (`80–160 ms` hold -> `160–240 ms` climax):** `80 ms` double bell chime pause opens into a marbled `2.8x` HDR `#F5E6D3` / `#7ED957` dual-swirl ignition wave, `ImpactPostPass` gentle concentric ripple (`strength: 0.16`), `k.bloomPulse(0.48, 0.22)`, and pooled `PointLight` (`intensity: 14`, `#7ED957`).
  4. **Beat 4 (`240–4000 ms`, harmonic `500 ms` ticks):** A continuous dual-swirl chocolate-and-cream cafe vortex (`Cresting Wave`: `createGroundVortexMaterial` counter-rotating 2-phase curl flowmap blending `#241712` dark cocoa, `#7ED957` fresh mint-cafe heal bands, and `2.8x` `#F5E6D3` whipped-cream crests with `DEPTH_FADE_GLSL` floor seam) spins across `r = 330 px`. Every `500 ms` tick sends an aromatic ripple ring outward—lifting emerald-ivory heal wisps on allies inside and scalding dark-cocoa splashes on slowed enemies inside.
  5. **Beat 5 (`4000–4900 ms`):** The marbled vortex slows smoothly, foam bands break up via curl-flowmap alpha erosion into 18 drifting chocolate-mint steam wisps; `PointLight` fades to `0.0`.

#### R Variant 5 (`outcome: 'plain'`) — Serve: Plain Drip (`Architectural Drop`)
- **Gameplay & Sim Event Contract:** Triggered when `kit:mix` is empty (`0` ingredients). Inner cast: `circle`, `range: 700 px`, `radius: 200 px`, `delay: 350 ms`, `dmg: 70 + 12/lv + 0.40 AP`, `slow: 30% 1000 ms`, `fx: 'servePlain'`, `color: 0x8D6E63`.
- **5-Beat Breakdown:**
  1. **Beat 1 (`0–90 ms`):** Brew shrugs and casually tosses a generic office glass drip-carafe upward (`units.triggerCastRecoil(sid, 'r', 0.45)`); subtle muted `#8D6E63` rim pulse (`0.9`).
  2. **Beat 2 (`0–295 ms`):** `telegraph.js` renders the modest `r = 200 px` circle at `(x, y)` while a comical oversized glass break-room drip-carafe descends vertically overhead.
  3. **Beat 3 (`295–350 ms` hold -> `350–410 ms` climax):** `55 ms` hollow glass-drip echo pause at `[295 ms, 350 ms]`; at `t = 350 ms`, the carafe splashes straight down in an intentionally understated `2.1x` HDR `#E0D4CC` lukewarm pop + low pooled `PointLight` (`intensity: 6`, `#8D6E63`) and minimal `k.shake(0.05)` (zero heavy bloom surge, contrasting comically with a full 3-ingredient serve).
  4. **Beat 4 (`410–950 ms`):** Oversized glass carafe splash silhouette (`Architectural Drop` + `#261F1A` dark drip coffee base + `#8D6E63` muddy ripples + `DEPTH_FADE_GLSL` wet floor rim) settles into a damp lukewarm break-room puddle across `200 px`.
  5. **Beat 5 (`950–1550 ms`):** Thin lukewarm vapor wisp drifts lazily upward as the brown puddle erodes smoothly away; `PointLight` -> `0.0`.

**Test Scene Setup (R Multi-Outcome Matrix)**
- Place Ally 1 (`350 px`), Ally 2 (`600 px`), Enemy 1 (`500 px`), and Enemy 2 (`580 px`). Cycle all 5 recipes sequentially with identical camera angle: (1) `QQQ -> R` (Triple Espresso `290 px` caldera + stun), (2) `WWW -> R` (Latte Art `650 px` rosetta dome + ally shields), (3) `EEE -> R` (Sugar Rush `650 px` 90-prism crystal swarm), (4) `QWE -> R` (Mocha Break `330 px` 4s marbled vortex healing allies + hurting foes), (5) Empty `-> R` (Plain Drip `200 px` comical carafe splash), plus (6) single-ingredient `Q -> R` verifying `0.60x` intensity/density scaling vs `QQQ -> R` (`1.00x`).

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this deterministic mixology rotation (`seed(42)`):
1. **Setup:** Brew at `A`, Ally 1 at `340 px`, Enemy Dummies 1 & 2 clustered at `560 px`.
2. **Step 1 (`t = 0.0 s` — `Q` Espresso Shot):** Spray 3 jets across both enemies -> confirm `1000 ms` blind splatter and `kit:mix:S` (`1` espresso pip orbiting `chest`).
3. **Step 2 (`t = 1.0 s` — `W` Steamed Milk):** Cast `W` -> confirm `450 px` micro-foam crest heals Ally 1 and `kit:mix:SM` (`1` espresso + `1` milk pip).
4. **Step 3 (`t = 2.0 s` — `E` Syrup Spill):** Cast `E` on enemy cluster -> confirm `400 ms` delay splat, `50%` slow caramel tendrils, and `kit:mix:SMG` (`3` distinct pips).
5. **Step 4 (`t = 2.8 s` — `R` Serve: Mocha Break):** Fire `R` onto the contested zone bridging Ally 1 and both enemies. Confirm all 3 `chest` pips collapse into the service-bell ding, launching the `1.00x`-scale `330 px` Mocha Break vortex (`4000 ms`, `8` harmonic ticks healing Ally 1 and scalding/slowing Enemies 1 & 2) while `kit:mix` resets cleanly to empty.
6. **Step 5 (`t = 7.5 s` — Empty `R` Plain Drip Check):** Immediately trigger `R` (practice reset CD) with empty mix -> confirm comical `200 px` Plain Drip carafe drops cleanly with zero leftover Mocha assets.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### Practice Ground Controls & Determinism Hooks
- **Layer Isolation Toggles:** Independent toggles for `ProcRig Pose`, `Chest Mix Pips (S/M/G)`, `Telegraph (telegraph.js)`, `Core 3D Mesh`, `Secondary Steam/Foam/Crystals`, and `Optical Post`, plus a **Recipe Preset Selector** (`Plain`, `1x Shot`, `3x Shot`, `3x Milk`, `3x Syrup`, `Mocha Tie`, `Mocha SMG`) to inspect every R variant and `sizeMul` scale directly.
- **Scrubbable Timeline (`window.__three.fxDebug`):** Pure parametric `evaluateAt(t)` (`0.25x–2.0x` + `1/60 s` step), deterministic `seed(42)` (`createSeededRng`, zero `Math.random()`), `setPausedForScreenshot(true)` with live `depthTarget` + `EffectComposer`, and `setBloomEnabled(true/false)` check.
- **Reduced Motion (`setReducedMotion(true)`):** Clamps `uImpactFrame = 0`, `k.shake = 0`, and high-frequency sparkle flicker on Sugar Rush while preserving all 5 distinct R silhouettes, Mocha ticks, and milk-foam shields.

### Quality Tier Fallback & Hard Budgets
- **Desktop (`high`):** Delta `<= 45` draw calls (Sugar Rush 90 crystals = 1 single `InstancedMesh` draw call); `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` floor seams on foam crests, syrup tendrils, espresso caldera, latte dome, and mocha vortex); selective HDR bloom (`threshold: 1.06`, `radius: 0.28`, `strength: 0.32 -> 0.55`); `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** Delta `<= 20` draw calls; `uHasDepth = 0.0` analytic fade fallback; `ImpactPostPass` `'lite'`; `<= 1` pooled `PointLight`; Sugar Rush prisms capped at `45` instances, steam puffs halved.
- **Low-End (`low`):** Direct `gl.render`, `0` lights, crisp 5-way silhouette and palette separation (dark espresso caldera vs ivory dome vs gold crystals vs marbled mint-cocoa vortex vs brown drip carafe) stays 100% distinct without bloom.

### Quantitative & Theme QA Acceptance Gate
- **Zero Allocations & Zero Leaks:** 100-cast cycle spanning all 5 `R` outcomes returns `renderer.info.memory.geometries` and `.textures` to `delta === 0`; all `PointLight`s and `ImpactPostPass` uniforms settle to `0.0`.
- **NaN-Safe GLSL Gate:** Guard every `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`, and `precision highp float;` in depth/post shaders.
- **Programmer-Office Theme Check:** Confirm portafilter espresso sprays, micro-foam steam wands, sticky caramel spills, service-bell mixology outcomes, and the underwhelming office drip-carafe preserve Bug Smash's break-room humor cleanly alongside arena props and bug bestiary units.
