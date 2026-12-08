# Three.js AAA VFX Implementation Brief — Mop (`cleaner`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** [`src/three/fx/skills/cleaner.js`](../../../src/three/fx/skills/cleaner.js)

---

## 1. Header & Rig Contract

### 1.1 Authoritative Champion Metadata
- **ID / Display Name:** `cleaner` / **Mop** ("the Night-Shift Cleaner")
- **Role / Lane:** Mage / Mid
- **Attack Type / Range:** Ranged (`450 px`, `4.50` scene units at `S = 0.01`; hybrid melee/ranged skill stances)
- **Blurb & Theme Anchor:** "Has seen everything this office did after 9 p.m. Mops the floor with you, literally." Every effect reads as after-hours janitorial equipment and industrial floor care: yellow mop-bristle squeegee wedges, galvanized dirty-water buckets, Wet-Floor caution corridors, iridescent commercial soap bubbles, swirling mop-yarn cyclones, and scalding janitor floodwaters draining into floor grates.
- **Authoritative Palette (`shared/moba/champions.js`):**
  - Primary champion hex: `#2ecc71` (`0x2ecc71`)
  - Rig palette: `[0x2e8b57, 0xffe066]` (janitor apron green + yellow mop head)
  - Visual flair (`router.js`): `c2: 0xffffff`, `g: 1.5`, `v: 0.6`, `up: 1.2`, `sz: 1.9`, `head: SH.FLASH`
  - Stance system (`kit.stance`): `names: ['mop', 'bucket']`, `default: 'mop'`, `affectsSkills: true` (`STANCE_COL`: `mop = 0x39c2ff`, `bucket = 0xffd23f`; `STANCE_TINT.bucket = 0xb0dcff`).

### 1.2 3D Rig & Unified Socket Anchor Map
- **3D Rig Type:** Custom GLB `models.presentation.mop` (`mop.glb`) featuring stance-switched nodes `Tool_Mop` and `Tool_Bucket`; automatic fallback to `ProcRig` (`P:round`, `SIZE_K = [1.08, 0.88]`, `WEAPON_STYLE = 'sweep'`) when `mop.glb` is unavailable.
- **Office Gear (`gear.js` / `look`):** `outfit: 'apron'`, `hat: 'bandana'`, `prop: 'broom'` (fallback rig)
- **Unified Bone/Socket Anchors (`units.getSocketWorldPos` / `units.getSocketBasis`):**

| Socket | Bone / Fallback Mapping | VFX Attachment Usage |
| --- | --- | --- |
| `weapon_tip` | Stance-aware child `Object3D`: attached to `Tool_Mop` yarn-head tip in `mop` stance, or `Tool_Bucket` pouring rim in `bucket` stance (`this.bucketTool.visible` switch); fallback `handslot.r` `(0, 0, 0.48)` | `AA` soapy glob flick, `Q (Mop)` bristle wedge origin, `Q (Bucket)` bucket-arc release, `E (Bucket)` bubble wand blow |
| `hand_r` | `handslot.r` | `W` stance gear-spin ribbon anchor, `R (Mop)` cyclone yarn pivot |
| `hand_l` | `handslot.l` (added on `ProcRig.armL` fallback) | `W` off-hand bucket catch, `R (Bucket)` overhead two-hand dump |
| `chest` | `chest` | `W` stance-swap torso spin halo and `+15% MS` speed slipstream |
| `head` | `head` | `W` bandana flutter glint, `R (Mop)` top vortex mist crown |
| `feet` | `root` (`y = 0.04`) | `E (Mop)` twin bow-wave rooster-tails, `R (Mop)` spiral squeegee floor grooves |

### 1.3 Gameplay & Sim Event Contract
Stance identity is carried by `TeamChamp.buffs` tags (`kit:stance:mop` / `kit:stance:bucket`) and `m.k` event signatures:
- **Basic Attack (`atk`):** Ranged `450 px` soapy water glob from active `weapon_tip` (`Tool_Mop` or `Tool_Bucket`).
- **Q — Stance-Switched:**
  - **Mop Stance — Sweep (`m.k === 'area'`, `m.shape === 'cone'`):** `range: 380 px`, `angle: 90 deg`, `delay: 120 ms`, `knockback: 160 px` (`m.k === 'knock'`), `fx: 'broomCone'`.
  - **Bucket Stance — Bucket Toss (`m.k === 'circle'`):** `range: 760 px`, `radius: 190 px`, `delay: 450 ms`, `slow: 30%` for `1200 ms`, `fx: 'bucketToss'`.
- **W — Switch Gear (`m.k === 'stance'`):** Cycles `mop` <-> `bucket` (`cd: 3 s`, `0 mana`), grants `+15% MS` for `1500 ms` (`m.stance`, `m.color`). Synchronizes immediately with `Tool_Mop` / `Tool_Bucket` visibility toggle on `mop.glb`.
- **E — Stance-Switched:**
  - **Mop Stance — Mop Slide (`m.k === 'dash'` + `m.k === 'zone'` + `'trapEnd'`):** Dash `range: 460 px`, `hitRadius: 70 px`, `phase.maxWall: 200 px`, `slow: 25%` (`1200 ms`), leaving Wet Floor trail `zone` (`r: 230 px`, `duration: 3000 ms`, `tickMs: 500 ms`, `slow: 45%` `700 ms`).
  - **Bucket Stance — Soap Bubble (`m.k === 'circle'`):** `range: 800 px`, `radius: 200 px`, `delay: 700 ms`, `slow: 60%` for `2000 ms`, `fx: 'bubble'`.
- **R — Stance-Switched:**
  - **Mop Stance — Mop Up (`m.k === 'zone'`, self-centered `r = 380 px`):** `duration: 3500 ms`, `tickMs: 500 ms`, `slow: 60%` (`700 ms`), `fx: 'mopSpin'`.
  - **Bucket Stance — Flood (`m.k === 'zone'`, targeted up to `900 px`, `r = 420 px`):** `duration: 4500 ms`, `tickMs: 500 ms`, `slow: 65%` (`700 ms`), `fx: 'flood'`.

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact lock mirrored from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) covering all 8 distinct entries (`AA`, `W`, and both `Mop` and `Bucket` stance variants of `Q`, `E`, `R`). Only **Hot Core (`> 1.05`)** triggers selective bloom (`threshold: 1.06`).

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `cleaner` AA | Basic Attack (Ranged) | `Cresting Wave` | Spinning teardrop soapy-water glob with a 7-segment parabolic foam wake flicked from mop head or bucket rim | `#14382A` / `#7EC8FF` / `#FFFCE0 (2.0x)` | Ranged 450 px; socket `RightHand` prop tip | 35ms wrist flick; clean cyan splash crown; 8 gravity-arcing water beads |
| `cleaner` Q (Mop) | Sweep (`cone`) | `Angular Cone` | Low ground-hugging dual-tone yellow bristle-sweep crest pushing a foamy floor-squeegee wedge that shoves targets back | `#2E2A0B` / `#FFE066` / `#FFFCE6 (2.5x)` | Range 380 px, angle 90 deg, delay 120 ms; knockback 160 px | 55ms mop-head crouch; snapping golden-cyan bristle fan + twin edge floor-grooves; evaporating wet sheen |
| `cleaner` Q (Bucket) | Bucket Toss (`circle`) | `Cresting Wave` | Tumbling galvanized bucket arcing high to burst into a ragged upward dirty-water splash crown and radial suds crest | `#0F2C3D` / `#7EC8FF` / `#FFFFFF (2.6x)` | Range 760 px, radius 190 px, delay 450 ms; slow 30% 1200 ms | 65ms bucket apex tilt; 1-frame white foam core pop + high/low gravity splash crown; glossy wet puddle decal |
| `cleaner` W | Switch Gear (`stance`) | `Cresting Wave` | Spiral mop-to-bucket torso spin slinging either heavy falling water drops (to Bucket) or a tight golden bristle ribbon (to Mop) | `#16362B` / `#FFE066` / `#E0F9FF (2.3x)` | Self stance cycle `mop`/`bucket`; +15% MS 1500 ms | 50ms knee compress; 1-frame stance silhouette swap flash + heel speed wisps; settling water droplets |
| `cleaner` E (Mop) | Mop Slide (`dash` + trail) | `Cresting Wave` | Twin bow-wave water rooster-tails parting along a slick Wet-Floor caution-sign corridor that burns and slows for 3s | `#0F3338` / `#BFE6FF` / `#FFF5A8 (2.5x)` | Dash range 460 px, hitRadius 70 px, phase 200 px; trail r 230 px, 3000 ms, tick 500 ms | 50ms forward lunge lean; twin side-curling wakes + glowing yellow wet-floor border; rippling puddle receding to dry |
| `cleaner` E (Bucket) | Soap Bubble (`circle`) | `Curved Refractive Dome/Wall` | Thin-film iridescent soap hemisphere inflating over target with Fresnel rainbow seams and trembling apex before popping | `#132B3D` / `#7EC8FF` / `#FFF0FC (2.7x)` | Range 800 px, radius 200 px, delay 700 ms; slow 60% 2000 ms | 80ms 3% apex wobble silence; crisp membrane shatter-slices + refractive shockwave; 14 floating mini-suds fading |
| `cleaner` R (Mop) | Mop Up (`zone`) | `Cresting Wave` | Tornado-like swirling mop-yarn water cyclone carving nested spiral squeegee grooves with rising rim-foam bursts every 0.5s | `#12363B` / `#39C2FF` / `#FFFFFF (2.9x)` | Self radius 380 px, 3500 ms, tick 500 ms; slow 60% | 85ms anchor-foot windup; spinning yarn-ribbon vortex + rhythmic 500ms foam pulses; draining spiral streaks |
| `cleaner` R (Bucket) | Flood (`zone`) | `Cresting Wave` | Sweeping industrial-janitor tidal surge rolling outward from target center in layered cyan foam bands and scalding steam plumes | `#082236` / `#00E5FF` / `#FFFFFF (3.0x)` | Range 900 px, radius 420 px, 4500 ms, tick 500 ms; slow 65% | 95ms overhead dump pause; huge multi-tier cresting floodwall + rising steam clouds; water draining back into 3 floor grates |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop (Both Stances)
- **Cycle Period:** `1.8 s` continuous deterministic loop (`evaluateAt(t % 1.8)`).
- **Foot Lock Contract:** Boots remain anchored to `feet` (`y = 0.04`) with zero slip across both `mop` and `bucket` stances.
- **Stance-Specific Idle Silhouette:**
  - **Mop Stance (`Tool_Mop` active):** Mop handle rests diagonally across torso; subtle figure-eight wrist sway (`+/-6 deg`) with a `2`-frame delayed yellow yarn-fringe follow-through and occasional single water bead drip from `weapon_tip` (`seed` deterministic).
  - **Bucket Stance (`Tool_Bucket` active):** Heavy hip counterbalance shifting `3%` away from the bucket hand; surface water disk inside the bucket tilts with damped slosh lag (`3` frames behind torso bob) and casts a faint `#7EC8FF` specular glint (`< 0.9` non-blooming).

### 3.2 Basic Attack (`AA`) — Soapy Water Glob
- **Topology:** `Cresting Wave` (`450 px` ranged projectile, `speed: 1550 px/s`).
- **Palette:** Dark `#14382A` / Mid `#7EC8FF` / Hot Core `#FFFCE0 (2.0x)`.
- **Cast-to-Impact Timing:**
  1. **Wind-Up (`35 ms` wrist flick):** `units.triggerCastRecoil(sid, 'atk', -0.2)`; in Mop stance, `Tool_Mop` snaps back `-22 deg`; in Bucket stance, `Tool_Bucket` tilts forward `25 deg`. A crisp `#FFFCE0` foam bead swells at active `weapon_tip`.
  2. **Projectile & Trail:** Sculpted spinning teardrop glob (`createShardGeometry` smoothed fluid shell) with dark `#14382A` underside refraction, `#7EC8FF` body, and `#FFFCE0 (2.0x)` foam highlight, towing a `7`-segment parabolic `createRibbonTrail` foam wake.
  3. **Hit Impact:** Clean cyan-white splash crown (`createPolarRingGeometry` ruffled wave rim) at target `chest` + `8` gravity-arcing water beads (`g = -9.5` deterministic seeded arcs) + brief `PointLight` (`peak: 5`, `0.12 s`).
  4. **Miss / Max Range:** Glob bursts softly into 5 mist droplets at `450 px` with no target flash.
- **Test Scene Setup:** Run two passes at `420 px` (one in Mop stance verifying `Tool_Mop` origin, one in Bucket stance verifying `Tool_Bucket` origin), plus a lateral-moving dummy miss pass.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R` + All Stance Variants)

### 4.1 Q (Mop Stance) — Sweep (`cone`, `range: 380 px`, `angle: 90 deg`)
- **Topology:** `Angular Cone` | **Palette:** `#2E2A0B` / `#FFE066` / `#FFFCE6 (2.5x)`
- **Authoritative Contract:** `area` (`shape: 'cone'`), `range: 380 px`, `angle: 90 deg`, `delay: 120 ms`, `knockback: 160 px`.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-65 ms`):** Mop crouches low, drawing `Tool_Mop` wide to the right flank; `units.pulseRim(sid, 0xffe066, 1.2, 0.2)`; golden foam builds along the mop head (`weapon_tip`).
  - **Beat 2 — Telegraph (`0-120 ms`):** Authoritative `telegraph.js` `90 deg` cone (`380 px`) reinforced with a crisp floor squeegee edge rail (`createSdfSigilMaterial`) marking exact left/right `45 deg` sweep boundaries.
  - **Beat 3 — Pre-Impact Hold (`55 ms`, `65-120 ms`) + Impact Climax (`t = 120 ms`):** Mop head compresses low to the floor for `55 ms` (suction pause), then snaps horizontally left-to-right across `90 deg`: 2-frame `#FFFCE6 (2.5x)` leading foam-edge bloom flash (`bloomPulse(0.42, 0.14)`), directional `ImpactPostPass` wave pulse, and `PointLight` (`peak: 10`, `0.20 s`).
  - **Beat 4 — Sustained Payload (`120-340 ms`):** Low ground-hugging dual-tone yellow bristle-sweep crest (`createArcRibbonGeometry`, `y = 0.06 -> 0.42`) driving a sculpted foamy squeegee wedge forward to `380 px` with 2-phase curl-flowmap suds (`createEnergyRibbonMaterial`) and `DEPTH_FADE_GLSL` floor seam. Twin parallel floor-groove streaks score the outer cone edges while hit targets slide back `160 px` (`knock`) on soapy skid sparks.
  - **Beat 5 — Cooling Aftermath (`450 ms`):** Wet sheen decal evaporates from outer edge inward via alpha erosion; 10 seeded foam suds pop quietly; `PointLight` reaches `0.0`.
- **Test Scene Setup:** Place Dummy A at `240 px` dead-center, Dummy B at `340 px` at `+40 deg` edge (hit + knockback `160 px`), and Dummy C at `340 px` at `+52 deg` (outside `90 deg` cone -> untouched).

### 4.2 Q (Bucket Stance) — Bucket Toss (`circle`, `range: 760 px`, `r: 190 px`)
- **Topology:** `Cresting Wave` | **Palette:** `#0F2C3D` / `#7EC8FF` / `#FFFFFF (2.6x)`
- **Authoritative Contract:** `circle`, `range: 760 px`, `radius: 190 px`, `delay: 450 ms`, `slow: 30%` for `1200 ms`.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-90 ms`):** Mop swings `Tool_Bucket` behind hip (`units.triggerCastRecoil`), sloshing `#7EC8FF` droplets from `weapon_tip`; `units.pulseRim(sid, 0x7ec8ff, 1.2, 0.25)`.
  - **Beat 2 — Telegraph (`0-385 ms`):** Authoritative `telegraph.js` `190 px` landing ring paired with a subtle rising water-ripple target reticle (`createSdfSigilMaterial`). Simultaneously, a pooled 3D galvanized bucket silhouette tumbles along an exact parabolic arc from `weapon_tip` to `(m.x, m.y)`, spilling a thin `createRibbonTrail` water ribbon.
  - **Beat 3 — Pre-Impact Hold (`65 ms`, `385-450 ms`) + Impact Climax (`t = 450 ms`):** Bucket tilts inverted at landing apex for `65 ms` (momentary hang stillness), then smashes downward: 1-frame `#FFFFFF (2.6x)` white foam core pop (`bloomPulse(0.46, 0.16)`), radial `ImpactPostPass` splash ripple, and `PointLight` (`peak: 12`, `0.24 s`).
  - **Beat 4 — Sustained Payload (`450-850 ms`):** Multi-tiered ragged upward dirty-water splash crown (`createPolarRingGeometry` displaced crown mesh + `#0F2C3D` deep shadow trough + `#7EC8FF` fluid wall + `DEPTH_FADE_GLSL` floor seam) erupting `1.3` units high alongside `16` seeded high-arc and low-skid water beads (`createDebrisChunkGeometry`). Slowed enemies drip cyan droplets for `1200 ms`.
  - **Beat 5 — Cooling Aftermath (`700 ms`):** Glossy wet puddle decal (`createGroundVortexMaterial`, slow 2-phase curl drift) erodes organically from perimeter holes inward to dry floor; `PointLight` fades to `0.0`.
- **Test Scene Setup:** Place Dummy A at `(550 px, 0)` (center hit + `30%` slow) and Dummy B at `(780 px, 0)` (outside `r = 190 px` edge). Scrub `evaluateAt(0.41)` to verify the `65 ms` inverted-bucket apex hold.

### 4.3 W — Switch Gear (`stance`: `mop` <-> `bucket`)
- **Topology:** `Cresting Wave` | **Palette:** `#16362B` / `#FFE066` / `#E0F9FF (2.3x)`
- **Authoritative Contract:** Instant `stance` toggle (`cd: 3 s`, `0 mana`), `+15% MS` for `1500 ms`.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-40 ms`):** Knee compression crouch (`units.triggerCastRecoil`); `Tool_Mop` or `Tool_Bucket` pulls tightly against `chest`.
  - **Beat 2 — Telegraph (`0-50 ms`):** Crisp subtle stance-color foot halo (`0x39c2ff` for Mop, `0xffd23f` for Bucket) readable at `feet` without obstructing nearby ground telegraphs.
  - **Beat 3 — Pre-Impact Hold (`50 ms`) + Impact Climax (`t = 50 ms`):** `50 ms` coiled torso pause, followed by a 1-frame `#E0F9FF (2.3x)` silhouette swap flash synced to the exact frame `Tool_Mop` / `Tool_Bucket` visibility flips (`units.pulseRim` tinted to target stance color, `PointLight` `peak: 7`, `0.15 s`).
  - **Beat 4 — Sustained Payload (`50-420 ms` + `1500 ms` MS trail):**
    - *Mop -> Bucket Transition:* Heavy dark-teal and cyan water droplets sling centrifugally off a tilted `createArcRibbonGeometry` wave cuff as `Tool_Bucket` locks into `hand_r` and rig tint shifts subtly (`0xb0dcff`).
    - *Bucket -> Mop Transition:* Tight golden `#FFE066` bristle-ribbon spiral wraps upward around `chest` as `Tool_Mop` spins into ready grip.
    - *MS Buff (`1500 ms`):* Lightweight twin heel speed wisps anchored to `feet` while moving.
  - **Beat 5 — Cooling Aftermath (`380 ms`):** Settling water droplets / bristle glints fade out via alpha erosion; persistent subtle stance collar tag remains legible in `objects.js`.
- **Test Scene Setup:** Trigger `W` twice in sequence (`mop -> bucket` at `t = 0.5 s`, `bucket -> mop` at `t = 4.0 s`) while patrolling to verify `Tool_Mop`/`Tool_Bucket` swap, `weapon_tip` socket remapping, and `+15% MS` heel wisps.

### 4.4 E (Mop Stance) — Mop Slide (`dash` + `zone` Wet Floor Trail)
- **Topology:** `Cresting Wave` | **Palette:** `#0F3338` / `#BFE6FF` / `#FFF5A8 (2.5x)`
- **Authoritative Contract:** `dash` (`range: 460 px`, `hitRadius: 70 px`, `phase.maxWall: 200 px`, `slow: 25%` `1200 ms`) + persistent trail `zone` (`radius: 230 px`, `duration: 3000 ms`, `tickMs: 500 ms`, `slow: 45%` `700 ms`).
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-45 ms`):** Forward lunge lean planting `Tool_Mop` head directly beneath `feet` like a hydroplane board; `units.pulseRim(sid, 0xbfe6ff, 1.1, 0.2)`.
  - **Beat 2 — Telegraph (`0-50 ms`):** Crisp dash corridor edge markers (`width: 140 px`, `len: 460 px`) plus thin-wall phase indicator if crossing a `<= 200 px` wall.
  - **Beat 3 — Pre-Impact Hold (`50 ms`) + Impact Climax:** `50 ms` crouch compression, then high-speed hydroplane launch (`easeOutExpo`) bursting `#FFF5A8 (2.5x)` caution-yellow foam spray at origin and wall-phase exit (`bloomPulse(0.42, 0.14)`, `PointLight` `peak: 9`, `0.18 s`).
  - **Beat 4 — Sustained Payload (`dash` + `3000 ms` Wet Floor Zone):** Twin side-curling bow-wave water rooster-tails (`createRibbonTrail` + `createEnergyRibbonMaterial`) part cleanly off Mop's flanks during the slide. The resulting `230 px` Wet-Floor `zone` renders as a shimmering `#0F3338` / `#BFE6FF` curl-flowmap floor sheet (`createGroundVortexMaterial`, `DEPTH_FADE_GLSL`) bordered by a crisp `#FFF5A8` caution-sign frame (`createSdfSigilMaterial`), pulsing softly every `500 ms` on each sim tick.
  - **Beat 5 — Cooling Aftermath (`550 ms` on `trapEnd` or `t = 3.0 s`):** Rippling puddle recedes cleanly from borders inward via alpha-erosion threshold until dry floor returns; caution frame dissolves cleanly.
- **Test Scene Setup:** Place a `160 px` thin wall at `200 px`, Dummy A at `300 px` (hit by dash + trail ticks), and verify 6 distinct `500 ms` trail pulses across `3000 ms` before receding cleanly.

### 4.5 E (Bucket Stance) — Soap Bubble (`circle`, `range: 800 px`, `r: 200 px`)
- **Topology:** `Curved Refractive Dome/Wall` | **Palette:** `#132B3D` / `#7EC8FF` / `#FFF0FC (2.7x)`
- **Authoritative Contract:** `circle`, `range: 800 px`, `radius: 200 px`, `delay: 700 ms`, `slow: 60%` for `2000 ms`.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-120 ms`):** Mop dips `Tool_Bucket` rim and lofts a pressurized soap-film orb from `weapon_tip` to `(m.x, m.y)`; `units.pulseRim(sid, 0xfff0fc, 1.1, 0.25)`.
  - **Beat 2 — Telegraph (`0-620 ms`):** Authoritative `telegraph.js` `200 px` circle paired with a rising iridescent thin-film soap hemisphere (`createEnergyDomeGeometry` + `createEnergyDomeMaterial` with `DEPTH_FADE_GLSL` glowing floor contact rim, fallback `uHasDepth = 0.0` smooth rim on mobile). As `t -> 620 ms`, Fresnel rainbow interference bands tighten from `#7EC8FF` toward hot `#FFF0FC`.
  - **Beat 3 — Pre-Impact Hold (`80 ms`, `620-700 ms`) + Impact Climax (`t = 700 ms`):** Bubble apex freezes and trembles with a `3%` high-frequency wobble for `80 ms` (tension silence), then violently pops at `t = 700 ms`: crisp triangular membrane shatter-slices (`createShardGeometry`) rip open from apex downward, 2-frame `#FFF0FC (2.7x)` iridescent flash (`bloomPulse(0.48, 0.16)`), `ImpactPostPass` refractive shockwave lens ripple, and `PointLight` (`peak: 13`, `0.22 s`).
  - **Beat 4 — Sustained Payload (`700-1150 ms` + `2000 ms` Slow):** Rapidly expanding misty suds ring hugs the `200 px` floor seam (`createSoftSmokeMaterial`, `DEPTH_FADE_GLSL`); slowed targets carry clinging micro-suds orbiting their `feet` and `chest` for `2000 ms`.
  - **Beat 5 — Cooling Aftermath (`650 ms`):** `14` seeded floating mini-suds bob gently upward (`g = +1.5`) and pop sequentially; floor sheen erodes away; `PointLight` returns to `0.0`.
- **Test Scene Setup:** Place Dummy A inside `200 px` radius and Dummy B `25 px` outside. Scrub `evaluateAt(0.66)` to confirm the `80 ms` `3%` apex wobble and `evaluateAt(0.70)` to confirm exact pop alignment with `delay: 700 ms`.

### 4.6 R (Mop Stance) — Mop Up (`zone`, self-centered `r: 380 px`)
- **Topology:** `Cresting Wave` | **Palette:** `#12363B` / `#39C2FF` / `#FFFFFF (2.9x)`
- **Authoritative Contract:** Self-centered `zone` (`r: 380 px`, `duration: 3500 ms`, `tickMs: 500 ms`, `slow: 60%` `700 ms`).
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-90 ms`):** Mop plants anchor foot firmly at `feet` and winds `Tool_Mop` back `120 deg` horizontally; `units.pulseRim(sid, 0x39c2ff, 1.6, 0.35)`.
  - **Beat 2 — Telegraph (`0-120 ms`):** Authoritative `telegraph.js` `380 px` perimeter locks around Mop with directional spin chevrons indicating counter-clockwise cyclone rotation.
  - **Beat 3 — Pre-Impact Hold (`85 ms`) + Impact Climax:** `85 ms` coiled anchor-foot tension pause, then explosive spin launch: 2-frame `#FFFFFF (2.9x)` vortex ignition (`bloomPulse(0.52, 0.22)`), radial `ImpactPostPass` twist wave, and `PointLight` (`peak: 16`, `0.30 s`).
  - **Beat 4 — Sustained Payload (`3500 ms`, 7 ticks at `500 ms`):** Tornado-like 3D swirling mop-yarn water cyclone built from 3 stacked counter-pitched helical ribbons (`createBeamHelixGeometry` / `createArcRibbonGeometry`, `#12363B` trough, `#39C2FF` swirl body, `#FFFFFF` foaming crest) carving nested spiral squeegee grooves across the floor (`createGroundVortexMaterial`, 2-phase curl flowmap, `DEPTH_FADE_GLSL`). Every `500 ms` tick fires a rising white rim-foam burst around `r = 380 px` and refreshes `PointLight` micro-pulses (`peak: 7`).
  - **Beat 5 — Cooling Aftermath (`800 ms`):** Yarn ribbons spin down and unwind outward via alpha erosion; spiral squeegee streaks drain into center; `18` mist droplets settle; `PointLight` decays to `0.0`.
- **Test Scene Setup:** Place 2 enemy dummies at `180 px` and `330 px` while Mop slowly patrols to confirm self-centered cyclone tracking, 7 synchronized `500 ms` foam ticks, and zero `DEPTH_FADE_GLSL` floor clipping.

### 4.7 R (Bucket Stance) — Flood (`zone`, `range: 900 px`, `r: 420 px`)
- **Topology:** `Cresting Wave` | **Palette:** `#082236` / `#00E5FF` / `#FFFFFF (3.0x)`
- **Authoritative Contract:** Targeted `zone` up to `900 px`, `radius: 420 px`, `duration: 4500 ms`, `tickMs: 500 ms`, `slow: 65%` (`700 ms`).
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-130 ms`):** Mop hoists `Tool_Bucket` overhead with both hands (`hand_r` + `hand_l`), glowing cyan pressure venting from the rim; `units.pulseRim(sid, 0x00e5ff, 1.8, 0.35)`.
  - **Beat 2 — Telegraph (`0-180 ms`):** Authoritative `telegraph.js` `420 px` footprint paired with 3 industrial floor-drain grate sigils (`createSdfSigilMaterial`) stamping near the zone center.
  - **Beat 3 — Pre-Impact Hold (`95 ms`) + Impact Climax:** `95 ms` overhead dump pause as the bucket tips straight down, then a colossal industrial-janitor deluge detonates at `(m.x, m.y)`: 2-frame `#FFFFFF (3.0x)` cresting whitewater climax (`bloomPulse(0.55, 0.24)`), `ImpactPostPass` radial tidal shockwave + heat-haze steam shimmer (lite shockwave on mobile), and `PointLight` (`peak: 20`, `0.36 s`).
  - **Beat 4 — Sustained Payload (`4500 ms`, 9 ticks at `500 ms`):** Multi-tier cresting floodwall (`createPolarRingGeometry` sculpted wave ledges + `createGroundVortexMaterial` with 2-phase curl flowmap advancing outward in layered `#082236` -> `#00E5FF` -> `#FFFFFF` foam bands) with `DEPTH_FADE_GLSL` contact rims wrapping cleanly around enemies and office props. Every `500 ms` scald tick releases rising vertical steam plumes (`createSoftSmokeMaterial`).
  - **Beat 5 — Cooling Aftermath (`1000 ms`):** Floodwaters swirl visibly back into the 3 floor-drain grates as the outer foam bands erode inward; scalding steam wisps lift and dissolve; `PointLight` and `ImpactPostPass` uniforms return to `0.0`.
- **Test Scene Setup:** Cast at `750 px` onto a cluster of 2 dummies + 1 office wall/prop to verify `DEPTH_FADE_GLSL` contact foam around obstacles, 9 `500 ms` steam pulses, and 3-grate drain aftermath over `4.5-5.5 s`.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this full dual-stance cycle (`seed(42)`):
1. **Mop Stance Engage (`t = 0.0 s`, `kit:stance:mop`):** Start in Mop stance facing 2 enemy dummies at `360 px` separated by a `150 px` thin wall. Cast `E (Mop Slide)` through the thin wall; confirm dash bow-waves + `230 px` Wet-Floor trail ticks.
2. **Close-Range Sweep (`t = 0.9 s`, `Q (Mop)`):** Cast `Q (Sweep)` (`90 deg`, `380 px`) to shove Dummy 1 back `160 px` while Dummy 2 sits outside the cone.
3. **Mop Cyclone (`t = 1.6 s`, `R (Mop)`):** Cast `R (Mop Up)` (`r = 380 px`, `3500 ms`); observe 3 ticks, then swap stance mid-fight.
4. **Gear Switch (`t = 3.2 s`, `W`):** Cast `W (Switch Gear)` (`mop -> bucket`). Confirm `Tool_Mop` hides, `Tool_Bucket` shows, `weapon_tip` remaps to bucket rim, rig tint shifts (`0xb0dcff`), and `+15% MS` wisps appear for `1500 ms`.
5. **Bucket Stance Ranged Kit (`t = 3.8 s -> 6.5 s`):**
   - Cast `Q (Bucket Toss)` at `680 px` (`delay: 450 ms`, `r = 190 px`).
   - Cast `E (Soap Bubble)` at `720 px` (`delay: 700 ms`, `r = 200 px`), confirming `80 ms` apex wobble and `60%` slow pop.
   - Cast `R (Flood)` at `800 px` (`r = 420 px`, `4500 ms`), confirming layered floodwall, scalding steam ticks, and 3-grate drain aftermath.
6. **Return Swap & Reset (`t = 11.5 s`):** Cast `W` (`bucket -> mop`), confirm full state parity, then reset scene to verify `0` leaked pooled water meshes or persistent puddles.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Required Practice Lab Controls & Hooks
- **Stance Toggle & Preset Switcher:** Explicit UI buttons for `Mop Stance` vs `Bucket Stance` plus automatic sequential playback of both variants when testing `Q`, `E`, or `R`, displaying active stance text on the lab HUD.
- **Layer Isolation Toggles:** Independent switches for (1) Character Pose & `Tool_Mop`/`Tool_Bucket` Rig, (2) Authoritative `telegraph.js` + SDF Perimeter, (3) Core 3D Fluid/Bubble/Vortex Meshes, (4) Secondary Droplets / Foam / Steam, (5) Optical `ImpactPostPass` & Selective Bloom.
- **Deterministic Hooks:** `seed(n)` (`createSeededRng`, zero `Math.random()`), scrubbable `evaluateAt(t)` (`0.25x-2.0x` + `1/60 s` single-frame step), `setPausedForScreenshot(true)`, `setBloomEnabled(bool)`, and `setReducedMotion(true)` (disables impact frames, heat-haze distortion, and shake while preserving all wave, bubble, and floor-seam silhouettes).

### 6.2 Architecture, Quality Tiers & Budget Gate
- **Zero Per-Frame Allocations & NaN-Safe GLSL:** All wave crests, puddles, bubbles, ribbons, and steam puffs borrow from `k.vfxPool`; all custom shaders guard `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`, and use `precision highp float;` in depth/optical shaders.
- **Quality Tier Degradation:**
  - **Desktop (`high`):** `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` contact foam on walls, props, and character ankles), full `ImpactPostPass`, `<= 3` pooled `PointLight`s, peak VFX draw-call delta `<= 45`.
  - **Mobile (`med`):** `uHasDepth = 0.0` analytical soft-border fallback, `'lite'` `ImpactPostPass` (shockwave + wash only; disables lensing/heat-haze), `<= 1` `PointLight`, peak VFX draw-call delta `<= 20`.
  - **Low-End (`low`):** Direct `gl.render`, `bloom = false`, `0` `PointLight`s; dark `#082236`/`#0F3338` troughs against crisp cyan/yellow mids keep every fluid wave readable without bloom.
- **Acceptance Sign-Off Checklist:**
  - [ ] All 8 entries (`AA`, `W`, and Mop/Bucket variants of `Q`, `E`, `R`) match `MASTER_TOPOLOGY_MATRIX.md` silhouettes and HDR palettes with zero spinning-circle fallbacks.
  - [ ] Stance swaps seamlessly switch `Tool_Mop`/`Tool_Bucket` sockets and fallback cleanly on `ProcRig P:round`.
  - [ ] Authoritative `telegraph.js` footprints (`Q` `90 deg / 380 px` vs `r 190 px`; `E` `460 x 140 px` + `r 230 px` vs `r 200 px`; `R` `r 380 px` vs `r 420 px`) align 1:1.
  - [ ] 6-frame unpaused Playwright capture (`seed(42)`) verifies all 5 beats + Bloom ON/OFF parity for both stances.
  - [ ] 100-cast stress test passes with `0` WebGL errors, `0` NaN bloom blackouts, and `delta === 0` geometry/texture leaks.
  - [ ] Programmer-office night-shift janitor theme preserved with zero generic fantasy water magic.
