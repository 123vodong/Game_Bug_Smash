# Three.js AAA VFX Implementation Brief — Rush (`courier`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** [`src/three/fx/skills/courier.js`](../../../src/three/fx/skills/courier.js)

---

## 1. Header & Rig Contract

### 1.1 Authoritative Champion Metadata
- **ID / Display Name:** `courier` / **Rush** ("the Delivery Rider")
- **Role / Lane:** Jungler / Jungle
- **Attack Type / Range:** Melee (`125 px`, `1.25` scene units at `S = 0.01`)
- **Blurb & Theme Anchor:** "Rides a scooter through the jungle. Delivers in 30 minutes or your death is free." All VFX read as high-speed urban parcel-delivery gear: box-cutter tracking-barcode slashes, burning scooter tire-track GPS turn chevrons, taped cardboard shipping parcels with route odometers, bursting tip-coin and receipt deliveries, and crimson-gold surge-pricing street signs.
- **Authoritative Palette (`shared/moba/champions.js`):**
  - Primary champion hex: `#ff7a1a` (`0xff7a1a`)
  - Rig palette: `[0xff7a1a, 0xffffff]` (delivery jacket orange + reflective white)
  - Visual flair (`router.js`): `c2: 0xffffff`, `g: 0`, `v: 1.7`, `up: 0.3`, `sz: 0.8`, `head: SH.CHEVRON`
  - Package & Tip kit (`kit.pkg`): `maxCarryMs: 25000`, `tipDist: 2600 px`, `tipMin: 0.25` (synced via `TeamChamp.buffs` tag `kit:pkg`).

### 1.2 3D Rig & Unified Socket Anchor Map
- **3D Rig Type:** KayKit GLB (`Rogue`, `rightHand = 'Knife'`, `leftHand = null`, `SIZE_K = [0.95, 0.95]`, `WEAPON_STYLE = 'thrust'`)
- **Office Gear (`gear.js` / `look`):** `outfit: 'jacket'`, `hat: 'helmet'`, `prop: 'box'`, `vehicle: 'scooter'`
- **Animation Clips (`SLOT_ANIM.melee`):** `Q = 2H_Melee_Attack_Slice`, `W = Block_Attack`, `E = Dodge_Forward`, `R = 2H_Melee_Attack_Spin`
- **Unified Bone/Socket Anchors (`units.getSocketWorldPos` / `units.getSocketBasis`):**

| Socket | Bone / Fallback Mapping | VFX Attachment Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` on `Knife` blade tip (fallback: `handslot.r` `(0, 0, 0.55)`) | `AA` box-cutter barcode slash origin, `Q` leading GPS speed-gate nose |
| `hand_r` | `handslot.r` | `AA` parcel-tape flick sparks, `E` package hand-off throw |
| `hand_l` | `handslot.l` | `W` parcel hoist stabilization strap |
| `chest` | `chest` | `W` carried cardboard shipping parcel + holographic odometer ribbon (back/shoulder mount), `R` surge-pricing arc cage |
| `head` | `head` | `R` floating `2x` multiplier neon chevron crown |
| `feet` | `root` (`y = 0.04`) | `Q` scorching twin rubber-tire skid rails, `W` distance-progress odometer dust, `R` street-heat shimmer wake |

### 1.3 Gameplay & Sim Event Contract & Package State Machine
- **Package States (Synced from `kit:pkg` in `objects.js` + wire events):**
  1. **Empty (`!hasPkg`):** Standard agility stance; `E (Deliver)` cannot be cast.
  2. **Carrying — Low Tip (`hasPkg`, distance `< 1300 px`, `-8% MS`):** Taped cardboard parcel rides securely on Rush's back (`chest` rear offset, visible only when alive and unstealthed) with subtle warm amber `#FFD23F` packing-slip tape glow.
  3. **Carrying — High/Max Tip (`hasPkg`, distance `1300-2600 px` or Peak Hours `2x` active):** Parcel straps intensify to HDR `#FFFBE0`, trailing an elongating holographic route odometer ribbon behind `chest`.
  4. **Expiring Warning (`remaining < 4000 ms` of `25000 ms`):** Packing-slip barcode pulses briskly amber-red to warn of impending order timeout.
  5. **Lost / Timed Out / Death:** Parcel drops and shreds into cardboard/tape confetti without delivery rewards.
- **Wire Events:**
  - `atk`: Melee box-cutter thrust (`125 px`).
  - `Q` (`m.k === 'dash'`): `m.x0, m.y0, m.x1, m.y1`, `range: 620 px`, `hitRadius: 85 px`, `phase.maxWall: 200 px`, `-1.5 s` Q CD refund per enemy champion hit; distance contributes to `kit:pkg` tip.
  - `W` (`m.k === 'pkg'`): Self pickup (`cd: 14 s`, `-8% MS`, `25000 ms` carry window).
  - `E` (`m.k === 'deliver'` + `'buff'`/`'heal'`/`'gold'`): `m.x0, m.y0, m.x1, m.y1` or `m.tid`/`m.to`, `range: 700 px`, targets ally champion (`shield` + `+30% MS` / `+20% AS` `3000 ms`) or allied tower (`structHealPct: 0.2`), awards `30 + 90 * tip` gold.
  - `R` (`m.k === 'buff'`): Self `6000 ms`, `+25% MS`, `2x` tip multiplier, instant `W` cooldown reset.

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact lock mirrored from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Only **Hot Core (`> 1.05`)** triggers selective bloom (`threshold: 1.06`).

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `courier` AA | Basic Attack (Melee) | `Angular Cone` | Rapid box-cutter parcel-tape slash leaving a hot orange tracking-barcode arc from `RightHand` knife | `#361905` / `#FF7A1A` / `#FFF2D6 (2.0x)` | Melee 125 px; socket `RightHand` thrust | 30ms cutter flick; sharp orange tape-snap spark; shredded brown-tape bits |
| `courier` Q | Express Delivery (`dash`) | `Linear Rail` | Scorching twin rubber-tire exhaust tracks framed by glowing orange GPS turn-chevron speed gates slicing straight through thin walls | `#3B1A06` / `#FF7A1A` / `#FFFFFF (2.8x)` | Range 620 px, hitRadius 85 px, phase 200 px wall; -1.5s CD per champ hit | 55ms throttle rev dip; blazing orange speed-gate streak + wall-phase glitch burst; smoking asphalt skid marks |
| `courier` W | Pick Up Order (`pickup`) | `Architectural Drop` | Cardboard shipping parcel with holographic glowing packing-slip tape snapping onto Rush's back with a rising route odometer ribbon | `#33200B` / `#FFD23F` / `#FFFBE0 (2.2x)` | Self package buff (25s), -8% MS; distance builds tip | 45ms box hoist; crisp barcode-scanner flash + glowing parcel straps; drifting shipping-label motes |
| `courier` E | Deliver (`deliver`) | `Flocking Swarm` | High-speed ribbon dash ending in an exploding fountain of 40 golden tip coins, receipt slips, and a wrapping shield ribbon on ally/tower | `#382308` / `#FFBA49` / `#FFFFFF (2.7x)` | Range 700 px (ally or tower); shield + +30% MS / +20% AS 3000 ms; tower 20% heal | 60ms doorbell-ring pause; burst of swirling tip coins + wrapped shield halo; fluttering paper receipts settling |
| `courier` R | Peak Hours (`self`) | `Stepped Fractal Arcs` | High-voltage crimson-gold surge-pricing lightning arcs snapping around Rush with floating 2x multiplier neon street-sign chevrons | `#3D0E0E` / `#FF3E3B` / `#FFF59E (3.0x)` | Self 6000 ms; +25% MS, 2x tip multiplier, resets W | 80ms surge-meter spike; 2-frame neon rush-hour flash + red-gold afterimage trail; sizzling street-heat shimmer |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop (Empty vs Carrying Package)
- **Cycle Period:** `1.6 s` continuous deterministic loop (`evaluateAt(t % 1.6)`).
- **Foot Lock Contract:** Both feet/scooter stance points stay locked on `feet` (`y = 0.04`) with zero drift across two cycles.
- **State Variants:**
  - **Empty State:** Impatient runner bounce (`+/-2.5%` vertical cadence), `hand_r` flips the box-cutter knife casually while helmet checks left-right for incoming pings.
  - **Carrying Package (`kit:pkg` active):** Forward-braced torso posture (`+8 deg` lean) supporting the strapped cardboard parcel on `chest` back; parcel bobs with `2`-frame inertia lag behind torso bounce while the holographic packing-slip barcode flickers softly (`#FFFBE0`, `< 0.9` idle luminance).

### 3.2 Basic Attack (`AA`) — Box-Cutter Parcel-Tape Slash
- **Topology:** `Angular Cone` (`125 px` melee reach, `65 deg` snappy diagonal slash).
- **Palette:** Dark `#361905` / Mid `#FF7A1A` / Hot Core `#FFF2D6 (2.0x)`.
- **Cast-to-Impact Timing (`0.30 s` total):**
  1. **Wind-Up (`30 ms` cutter flick):** `units.triggerCastRecoil(sid, 'atk', -0.2)`; `weapon_tip` flashes a hot `#FFF2D6` blade glint; `units.pulseRim(sid, 0xff7a1a, 0.9, 0.14)`.
  2. **Socket Release & Arc (`0.03-0.11 s`):** Pooled `createArcRibbonGeometry` anchored to `weapon_tip` slices diagonally with a dark `#361905` kraft-tape edge, saturated `#FF7A1A` body, and `2.0x` `#FFF2D6` vertical tracking-barcode stripes rendered in shader UV space.
  3. **Hit Impact (`t = 0.07 s`):** Crisp orange tape-snap spark burst at target `chest` + `6` seeded shredded brown-tape curls (`createDebrisChunkGeometry`) + `PointLight` (`peak: 5`, `0.11 s`).
  4. **Miss Path:** Full barcode slash finishes cleanly with `2` loose tape flecks and zero target recoil.
- **Test Scene Setup:** Test melee hit at `110 px` and miss at `160 px`, verifying snappy `30 ms` flick without idle snap.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R` + State Variants)

### 4.1 Q — Express Delivery (`dash`, Wall Phase + CD Refund)
- **Topology:** `Linear Rail` | **Palette:** `#3B1A06` / `#FF7A1A` / `#FFFFFF (2.8x)`
- **Authoritative Contract:** `dash`, `range: 620 px`, `hitRadius: 85 px`, `phase.maxWall: 200 px`, `-1.5 s` Q CD refund per enemy champion hit; distance adds to active `kit:pkg` tip.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-45 ms`):** Rush leans deep into a throttle crouch; rear wheel/boot kicks orange sparks from `feet`; `units.pulseRim(sid, 0xff7a1a, 1.4, 0.22)`.
  - **Beat 2 — Telegraph (`0-55 ms`):** Authoritative `620 x 170 px` (`2 * hitRadius`) lane border (`telegraph.js`) accented with glowing orange GPS turn-chevron lane ticks; if crossing a `<= 200 px` wall, an exit-chevron marker snaps on the far side.
  - **Beat 3 — Pre-Impact Hold (`55 ms`) + Impact Climax:** `55 ms` throttle-rev compression dip, then violent straight-line launch (`easeOutExpo`): 2-frame `#FFFFFF (2.8x)` speed-gate ignition (`bloomPulse(0.50, 0.16)`), directional `ImpactPostPass` speed-warp shockwave, and `PointLight` (`peak: 15`, `0.22 s`).
    - *Wall-Phase Sub-Climax:* Passing through a `<= 200 px` wall pops a tight `#FFFFFF` / `#FF7A1A` shortcut-chevron breach ring on both wall faces.
    - *Champion Hit CD-Refund Accent:* Each enemy champion pierced emits a crisp golden-white `-1.5s` rewind spark streak snapping back toward Rush's `chest`.
  - **Beat 4 — Sustained Payload (Dash Corridor):** Four staggered 3D holographic GPS turn-chevron speed gates (`createMuzzleRingGeometry` angled chevron frames, `#3B1A06` housing + `#FF7A1A` chevron + `#FFFFFF` inner core) remain briefly suspended along the `620 px` corridor while twin scorching rubber-tire exhaust ribbons (`createRibbonTrail`, 2-phase curl smoke edge, `DEPTH_FADE_GLSL` floor seam) trail from `feet`.
  - **Beat 5 — Cooling Aftermath (`650 ms`):** Twin smoking asphalt skid marks erode tail-to-head via alpha-erosion threshold; `14` seeded orange exhaust embers lift and fade; `PointLight` decays to `0.0`.
- **Test Scene Setup:** Place a `180 px` thin wall at `260 px` and two enemy dummies (one before the wall at `160 px`, one after at `460 px`). Verify wall-phase breach rings, dual champion hit CD-refund sparks, and `kit:pkg` odometer gain when carrying a parcel.

### 4.2 W — Pick Up Order (`pickup`, Package State Activation)
- **Topology:** `Architectural Drop` | **Palette:** `#33200B` / `#FFD23F` / `#FFFBE0 (2.2x)`
- **Authoritative Contract:** Self `pickup` (`cd: 14 s`, `30 mana`), grants package for `25000 ms` (`-8% MS`); distance traveled (`tipDist: 2600 px`, `tipMin: 0.25`) scales `E` reward.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-40 ms`):** Rush glances upward and reaches both hands (`hand_r` + `hand_l`) to shoulder height; a subtle floor drop-zone barcode reticle (`createSdfSigilMaterial`) flickers at `feet`.
  - **Beat 2 — Telegraph (`0-45 ms`):** Vertical golden scanline beam drops `1.6` units onto Rush's shoulders signaling parcel receipt.
  - **Beat 3 — Pre-Impact Hold (`45 ms`) + Impact Climax (`t = 45 ms`):** `45 ms` box-hoist catch freeze, then crisp barcode-scanner flash (`#FFFBE0`, `2.2x` HDR horizontal scan bar across the box), `units.pulseRim(sid, 0xffd23f, 1.3, 0.22)`, and `PointLight` (`peak: 8`, `0.18 s`).
  - **Beat 4 — Sustained Payload (`25000 ms` Carried Package State in `objects.js`):** Sculpted 3D corrugated cardboard shipping parcel (`#33200B` shadow creases + `#FFD23F` reflective packing-slip tape + `#FFFBE0` scanner label) straps cleanly onto Rush's back (`chest` rear offset). As travel distance grows `0 -> 2600 px`, a thin holographic route odometer ribbon (`createRibbonTrail`) trails behind `chest`, shifting from warm amber to bright gold at max tip.
  - **Beat 5 — Cooling Aftermath (`400 ms` pickup settle / expiry drop):** `8` seeded shipping-label motes drift upward after pickup; if the `25 s` timer expires undelivered, the parcel unstraps and dissolves in alpha-eroding brown-gold paper confetti.
- **Test Scene Setup:** Cast `W` at origin `A`, walk + cast `Q` across `1400 px` and `2600 px` checkpoints to verify odometer ribbon growth across Low-Tip vs Max-Tip states, plus a fast-forwarded `25 s` timeout expiration check.

### 4.3 E — Deliver (`deliver`, Ally Shield/Buff vs Tower Heal Variants)
- **Topology:** `Flocking Swarm` | **Palette:** `#382308` / `#FFBA49` / `#FFFFFF (2.7x)`
- **Authoritative Contract:** Requires active `kit:pkg`; `range: 700 px`; rushes to ally champion (`shield` + `+30% MS` / `+20% AS` `3000 ms`) or allied tower (`+20%` tower HP heal); pays `30 + 90 * tip` gold.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-50 ms`):** Rush detaches the glowing parcel from `chest` into `hand_r` while aiming a crisp golden delivery beacon arc toward the target ally or allied tower (`m.x1, m.y1`).
  - **Beat 2 — Telegraph (`0-60 ms`):** Dotted express-route line connects `(m.x0, m.y0)` to target `(m.x1, m.y1)` with an expanding arrival drop-mat border (`createSdfSigilMaterial`).
  - **Beat 3 — Pre-Impact Hold (`60 ms` doorbell-ring pause at arrival) + Impact Climax:** Rush streaks along a high-speed golden packing-ribbon bridge (`createRibbonTrail`), pauses `60 ms` on arrival for a crisp doorbell-ring compression dip, then explodes the parcel open: 2-frame `#FFFFFF (2.7x)` starburst climax (`bloomPulse(0.48, 0.18)`), `ImpactPostPass` radial ring, `PointLight` (`peak: 15`, `0.26 s`), and `kit:pkg` clears immediately.
  - **Beat 4 — Sustained Payload (Swarm + Target-Specific Outcome):**
    - *Tip-Coin & Receipt Flocking Swarm:* Single pooled `InstancedMesh` spawns `40` golden tip coins and spinning paper receipt slips (count scales from `18` at `tipMin` to `40` at max tip / `2x` Peak Hours) erupting in a curling fountain arc around `(m.x1, m.y1)` before banking back toward Rush's `chest` to visually pay out gold.
    - *Ally Champion Variant (`3000 ms` Buff):* A sculpted wrapping shield ribbon (`createEnergyDomeMaterial` diagonal gift-tape band with `DEPTH_FADE_GLSL` floor seam) wraps the ally's `chest` with brisk `#FFBA49` speed chevrons at `feet`.
    - *Allied Tower Variant (`toStruct: true`, `20%` Heal):* An oversized golden shipping-crate repair seal wraps the tower base, launching rising emerald-gold restoration receipt ribbons (`#7ED957` accent mixed with `#FFBA49`) up the turret shaft.
  - **Beat 5 — Cooling Aftermath (`750 ms`):** Fluttering paper receipts drift downward via seeded curl wobble (`g = -1.8`) and dissolve cleanly via alpha erosion; `PointLight` fades to `0.0`.
- **Test Scene Setup:** Run three passes: (1) Blocked cast check with `!hasPkg` (no VFX fired); (2) Low-tip vs Max-tip delivery onto an ally champion at `620 px`; (3) Delivery onto an allied damaged tower at `650 px` confirming tower repair seal variant.

### 4.4 R — Peak Hours (`self`, Surge Pricing + W Reset)
- **Topology:** `Stepped Fractal Arcs` | **Palette:** `#3D0E0E` / `#FF3E3B` / `#FFF59E (3.0x)`
- **Authoritative Contract:** Self buff `6000 ms`, `+25% MS`, `2x` tip multiplier, instant reset of `W (Pick Up Order)`.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-70 ms`):** Rush slams helmet visor down (`head`), crimson surge-meter bars climb up both shoulders from `feet` to `chest`; `units.pulseRim(sid, 0xff3e3b, 1.8, 0.35)`.
  - **Beat 2 — Telegraph (`0-80 ms`):** High-contrast neon street-sign `2x` multiplier ring (`createSdfSigilMaterial`) flashes crisply on the floor around `feet` (`r = 160 px`) alerting nearby enemies to surge-pricing speed.
  - **Beat 3 — Pre-Impact Hold (`80 ms`) + Impact Climax (`t = 80 ms`):** `80 ms` surge-meter spike silence as crimson lightning tightens around `chest`, then detonates in a 2-frame `#FFF59E (3.0x)` / `#FF3E3B` neon rush-hour flash (`bloomPulse(0.54, 0.22)`), radial `ImpactPostPass` speed-ring + subtle warm crimson color wash (clamped gentle under `reducedMotion`), and `PointLight` (`peak: 18`, `0.32 s`).
  - **Beat 4 — Sustained Payload (`6000 ms`):** Three pooled `createLightningStrip` high-voltage crimson-gold surge-pricing arcs snap at quantized `24 fps` between `feet`, `chest`, and `head`, accompanied by two orbiting floating `2x` neon street-sign chevrons (`#3D0E0E` backing + `#FF3E3B` neon rail + `#FFF59E` core) and a blistering red-gold afterimage speed trail (`createRibbonTrail`, `DEPTH_FADE_GLSL` floor seam) whenever Rush moves. If `W` was on cooldown, a crisp gold reset chime glint flashes at `hand_r`.
  - **Beat 5 — Cooling Aftermath (`600 ms`):** Surge arcs break into sputtering red-gold sparks; street-heat shimmer fades smoothly; `PointLight` and `ImpactPostPass` return to `0.0`.
- **Test Scene Setup:** Place `W` on cooldown, trigger `R` at `t = 0`, immediately sprint + cast reset `W` + `Q` across `1600 px` to verify `24 fps` quantized surge arcs, red-gold afterimage trail, and doubled `2x` tip coin burst on `E`.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this complete jungle-delivery surge combo (`seed(42)`):
1. **Order Pickup (`t = 0.0 s`, `W`):** Cast `W` at origin `A`. Confirm parcel attaches to `chest`, barcode flash fires, and `-8% MS` posture activates.
2. **Shortcut Express Dash (`t = 0.6 s`, `Q`):** Dash `620 px` through a `180 px` thin wall and an enemy champion dummy. Confirm GPS speed-gate rail, wall-phase burst, `-1.5 s` CD refund spark, and odometer ribbon growth.
3. **Surge Activation (`t = 1.4 s`, `R`):** Activate `Peak Hours` (`6000 ms`). Confirm `80 ms` spike hold, `24 fps` crimson-gold surge arcs, floating `2x` neon chevrons, and instant `W` reset.
4. **High-Tip Ally Delivery (`t = 2.4 s`, `E`):** Deliver the charged parcel to an ally champion `600 px` away. Confirm `60 ms` doorbell pause, full `40`-coin flocking tip fountain + fluttering receipts, ally gift-tape shield wrap, and `kit:pkg` clearing.
5. **Instant Re-Pickup & Tower Repair (`t = 3.2 s -> 5.0 s`, `W -> Q -> E`):** Immediately use reset `W`, dash `Q`, and deliver `E` onto a damaged allied tower. Confirm tower heal seal variant and clean expiry of `R` surge arcs at `t = 7.4 s`.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Required Practice Lab Controls & Hooks
- **Package & Surge State Presets:** Quick-toggle controls for `No Package`, `Low Tip (25%)`, `Max Tip (100%)`, `Peak Hours 2x Active`, and `Deliver Target: Ally vs Tower`.
- **Layer Isolation Toggles:** Independent switches for (1) Caster Rig & Carried Parcel, (2) Authoritative `telegraph.js` + GPS/Route Guides, (3) Core 3D Gates / Arcs / Swarm, (4) Tire Smoke / Receipts / Embers, (5) Optical `ImpactPostPass` & Selective Bloom.
- **Deterministic Hooks:** `seed(n)` (`createSeededRng`, zero `Math.random()`), `evaluateAt(t)` (`0.25x-2.0x` + `1/60 s` step), `setPausedForScreenshot(true)`, `setBloomEnabled(bool)`, and `setReducedMotion(true)` (clamps impact flash, chromatic split, and shake while preserving GPS chevrons, parcel states, coin swarm, and surge arcs).

### 6.2 Architecture, Quality Tiers & Budget Gate
- **Zero Per-Frame Allocations & NaN-Safe GLSL:** Coin/receipt swarm uses a single pooled `InstancedMesh`; tire tracks and odometer use pre-allocated `DynamicDrawUsage` ribbons; all shaders guard `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`, and `precision highp float;` on depth/optical paths.
- **Quality Tier Degradation:**
  - **Desktop (`high`):** `uHasDepth = 1.0`, full `40`-instance coin/receipt swarm, `3` `createLightningStrip` arcs, `<= 3` pooled `PointLight`s, peak VFX draw-call delta `<= 45`.
  - **Mobile (`med`):** `uHasDepth = 0.0` analytical soft-edge fallback, `20`-instance swarm, `2` lightning strips, `'lite'` `ImpactPostPass`, `<= 1` `PointLight`, peak VFX draw-call delta `<= 20`.
  - **Low-End (`low`):** Direct `gl.render`, `bloom = false`, `0` `PointLight`s; dark asphalt/cardboard bases (`#3B1A06`, `#33200B`) preserve stark graphic contrast without bloom.
- **Acceptance Sign-Off Checklist:**
  - [ ] All 5 slots (`AA`, `Q`, `W`, `E`, `R`) match `MASTER_TOPOLOGY_MATRIX.md` silhouettes and 3-value HDR palettes.
  - [ ] All 5 package states (`Empty`, `Low Tip`, `Max Tip`, `Expiring`, `Delivered/Lost`) sync cleanly with `kit:pkg` without lingering after death/stealth.
  - [ ] Authoritative `telegraph.js` hitboxes (`Q` `620 x 170 px`, `E` `700 px` range) match 1:1.
  - [ ] 6-frame unpaused Playwright capture (`seed(42)`) verifies all 5 beats + Bloom ON/OFF parity.
  - [ ] 100-cast stress test reports `0` WebGL errors, `0` NaN bloom blackouts, and `delta === 0` geometry/texture leaks.
  - [ ] Programmer-office delivery-rider theme (parcels, barcode tape, GPS gates, receipts, surge signs) confirmed with zero generic fantasy visuals.
