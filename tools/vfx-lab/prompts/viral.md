# Three.js AAA VFX Champion Brief — Viral (`viral`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
- **Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 6, Entry #33)
- **Target Implementation Module:** [`src/three/fx/skills/viral.js`](../../../src/three/fx/skills/viral.js)

---

## 1. Header & Rig Contract

### 1.1 Champion Metadata & Authoritative Palette

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| `id` / `name` / `title` | `viral` / **Viral** / *the Social Media Manager* |
| `role` / `lane` | `Mage` / `mid` |
| `attackType` / `atkRange` | `ranged` / `460 px` (`4.6 u` at `S = 0.01`) |
| Primary / Secondary Palette | `#FF4F8B` (`0xff4f8b`) / `#1B1B2A` (`0x1b1b2a`); Q `#FF7A45` (`0xff7a45`), E `#FF9ECB` (`0xff9ecb`) |
| Character Look (`look`) | `outfit: 'hoodie'`, `hat: 'headset'`, `prop: 'phone'` |
| 3D Rig (`LOOK.viral`) | `ProcRig` (`'P:round'`, `null`, `null`), `SIZE_K: [0.98, 0.95]`, `WEAPON_STYLE: 'channel'` |

### 1.2 Unified Bone & Socket Anchor Map (`src/three/units/proc.js` + `champions.js`)

All anchors resolve via zero-allocation `k.socketPos(id, socketName, outVec3)` and `k.socketBasis(id, socketName, outPos, outDir)`:

| Logical Socket | Rig Node (`ProcRig P:round`) | VFX Role |
| --- | --- | --- |
| `weapon_tip` | Child of right-hand smartphone prop (or `handslot.r` local `(0, 0, 0.48)`) | AA heart-shard flick, Q Hot Take flame-draft charging core, E Clickbait spotlight projector |
| `hand_r` (`RightHand`) | `armR` -> `handslot.r` | Beat 1 thumb-post flick and `triggerCastRecoil` |
| `hand_l` (`LeftHand`) | `armL` -> `handslot.l` (`(0, -0.55, 0.05)`) | Q two-hand spicy-draft typing gesture and W Hashtag frame snap |
| `chest` (`Chest`) | `torso` / `chest` | R Going Viral dissolve/re-materialization core |
| `head` | `head` (headset mic) | E Clickbait megaphone flash and CC indicator crown |
| `feet` (`Ground`) | `root` (`y = 0.04`) | Ground-pinned idle anchor, E spotlight cone floor seam, R glitch-rain landing pad |

### 1.3 Gameplay & Sim Event Contract (`src/three/fx/skills/viral.js`)

Every slot in `src/three/fx/skills/viral.js` sets `upgraded: true` so `router.js` suppresses legacy 2D flipbooks and `signature-layers.js` clutter while preserving `telegraph.js`.

| Slot | Wire Events (`m.k`) & Real Payload Fields | Existing Handler Hook |
| --- | --- | --- |
| `atk` | `atk`: `{ f, t, r: 1 }` (ranged `460 px`) | `atk.fire(k, a, fromPos, toPos)`, `atk.hit(k, a, hitPos)` |
| `q` | `charge` / `chargeEnd` during `200-1300 ms` hold (`moveSlow: 0.5`, `quick: 0.3`); `proj`: `{ k: 'proj', sid, slot: 'q', x, y, dx, dy, speed: 1650, range: 546..1014, width: 70, color: 0xff7a45 }`; `hit` / `land(k, m, x, y)`; `hop` / `zap` for `0..2` bounces within `380 px` (`mul: [0.5, 0.35]`); slow `25%` `1000 ms` | `q.cast(k, m)`, `q.land(k, m, x, y)` |
| `w` | `tgt`: `{ k: 'tgt', sid, slot: 'w', x0, y0, x1, y1, color: 0xff4f8b }` (`range: 700`, `enemyChamp`); applies `trending` mark (`6000 ms`, max 1) | `w.cast(k, m)`, `w.land(k, m, x, y)` |
| `e` | `area`: `{ k: 'area', shape: 'cone', sid, slot: 'e', x, y, a, len: 560, ang: 1.2217, delay: 200, color: 0xff9ecb }` (`70 deg`); `cc`: `{ type: 'charm', ms: 900 }` | `e.cast(k, m)`, `e.land(k, m, x, y)` |
| `r` | `ricochet`: `{ k: 'ricochet', sid, ms: 2200, color: 0xff4f8b }` + `untarget` while offline; `ricochetHop`: `{ k: 'ricochetHop', x0, y0, x1, y1, color: 0xff4f8b }` (up to `5` hops, `range: 520`, `hopMs: 260`, `firstDelayMs: 150`, `ramp: +12%/hop`, `rehitMax: 2`, detonates `trending` `+20%`, `postSlow: 30% 1200 ms`); `ricochetEnd`: `{ k: 'ricochetEnd', sid, why }` | `r.cast(k, m)` + statusFx parity for `ricochet`, `ricochetHop`, `ricochetEnd` |

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Only `Hot Core (> 1.05)` crosses `UnrealBloomPass` (`threshold: 1.06`).

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `viral` AA | Basic Attack (Ranged) | `Flocking Swarm` | Spinning neon-pink like-heart shard trailing 3 tiny notification dots from `RightHand` | `#360D20` / `#FF4F8B` / `#FFE6F2 (2.0x)` | Ranged 460 px; socket `RightHand` flick | 30ms post flick; bright magenta heart pop; fading pink engagement dots |
| `viral` Q | Hot Take (`projectile`, hold/bounce) | `Cresting Wave` | Charging molten coral-magenta quote-flame orb swelling during 1.3s hold before surging forward and cresting into up to 2 fiery repost bounces | `#3B1218` / `#FF7B54` / `#FFF5CC (2.7x)` | Hold 200-1300 ms; range 546-1014 px, speed 1650, width 70 px; slow 25% 1s; 0-2 bounces (380 px) | 70ms spicy-draft swell; blazing coral-pink flame crest + bouncing quote-spark leaps; smoldering comment embers |
| `viral` W | Hashtag (`target`, mark) | `Orthogonal Cage` | Crisp interlocking 3D neon-pink `#` octothorpe bars snapping instantaneously around the target champion to brand them Trending for 6s | `#3B0B1E` / `#FF4B83` / `#FFFFFF (2.6x)` | Range 700 px enemyChamp; Trending mark 6000 ms | 50ms tag-stamp click; rigid glowing `#` cage snap + rotating overhead Trending crown; fading neon grid lines |
| `viral` E | Clickbait (`cone`, charm) | `Angular Cone` | Irresistible 70-degree holographic thumbnail-spotlight fan lined with giant pulsing red-arrow chevrons pulling charmed foes inward | `#3B1A14` / `#FF9F67` / `#FFE6F2 (2.6x)` | Range 560 px, angle 70 deg, delay 200 ms; charm 900 ms | 60ms thumbnail flash-charge; dazzling coral-pink spotlight wedge + floating red-arrow charms; glittering hype motes |
| `viral` R | Going Viral (`target`, ricochet 5x) | `Flocking Swarm` | Viral vanishes offline into a roaring swarm of 120 glowing repost-arrows and share-ribbons ricocheting across up to 5 targets with ramping intensity | `#3D0820` / `#FF4B83` / `#FFFFFF (3.2x)` | Range 700 px enemyChamp; 5 hops (520 px, 260ms/hop, firstDelay 150ms, max 2200ms); +12% ramp/hop; +20% Trending; untargetable | 90ms "POST" click silence; 5 escalating chromatic hop flashes + swirling share-arrow swarm; Viral re-materializing in pink glitch rain |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop
- **Cycle Period:** `1.6 s` seamless loop (`evaluateAt(t % 1.6)`).
- **Foot Lock:** `feet` socket remains planted at `y = 0.04` with zero horizontal drift.
- **Body Motion:** Bouncy social-manager sway (`scale.y` `0.975 -> 1.025`), quick thumb-scroll flicks on the right-hand smartphone, and subtle headset tilt (`+/- 5 deg`) toward the nearest target.
- **Prop Follow-Through:** Phone screen casts a soft non-blooming `#FF4F8B` (`emissive <= 0.85`) glow onto Viral's hoodie collar, lagging torso bounce by `2 frames` (`33 ms`).

### 3.2 Basic Attack (`AA`) — Like-Heart Shard Flock (`Flocking Swarm`)
- **Topology & Silhouette:** Faceted low-poly 3D heart-shard prism (`#360D20` dark bevel, `#FF4F8B` neon-pink body, `#FFE6F2 (2.0x)` specular edge) flanked by `3` tightly orbiting miniature notification-dot pips (`InstancedMesh`, zero alloc) flying on a gently curled helix from `weapon_tip` across `460 px`.
- **Wind-up (`0 -> 30 ms`):** Brisk `30 ms` thumb-post flick (`triggerCastRecoil(sid, 'atk', 0.35)`).
- **Flight (`speed: 1650 px/s`):** Heart rotates at `5 rad/s` while the 3 notification dots trail in a staggered triangular wake.
- **Hit Impact:** Crisp `#FFE6F2 (2.0x)` heart pop + `4` fading pink engagement dots drifting upward; target hit-flash aligned on impact frame.
- **Miss / Target Death Path:** Heart shard reaches last known target position and pops softly into 3 small unlit dots with zero hit spark.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

### 4.1 Q — Hot Take (`Cresting Wave`, Hold-Charged Projectile + 0-2 Bounces)
- **Authoritative Anchor:** Hold `200-1300 ms` (`moveSlow: 0.5`, quick `0.3`); scales `range: 546-1014 px`, `dmg: 0.7-1.6x`, `bounce: 0-2` within `380 px` (`mul: [0.5, 0.35]`), `speed: 1650 px/s`, `width: 70 px`; slow `25%` for `1000 ms`.
- **Beat 1 — Anticipation (`0 -> holdDuration`, `200..1300 ms`):** Viral furiously types with `hand_l` and `hand_r`; a molten coral-magenta quote-flame crest swells at `weapon_tip` (`scale 0.55 -> 1.35`), adding 1 and then 2 orbiting mini quote-spark satellites at `50%` and `90%` charge thresholds with rising `pulseRim(sid, 0xff7b54, 0.9..1.5, 0.25)`.
- **Beat 2 — Telegraph (During Hold + Launch):** Authoritative `telegraph.js` line dynamically elongates from `546 px` to `1014 px` (`width: 70 px`) with hot coral perimeter ticks indicating unlocked bounce tiers (`0 / 1 / 2`).
- **Beat 3 — Pre-Impact Hold + Climax (`70 ms` release swell + impact pops):** At release, a `70 ms` spicy-draft compression swells the core then snaps forward via `easeOutExpo` with a `#FFF5CC (2.7x)` muzzle flare. Primary impact and each repost bounce trigger a 2-frame `#FFF5CC (2.7x)` coral-white crest flash, `bloomPulse(0.48, 0.18)`, `impactPost` radial shock (`strength: 0.28`), and pooled `PointLight` (`#FF7B54`, `peak: 11`, `dur: 0.24 s`).
- **Beat 4 — Sustained Payload (Flight + Bounces):**
  - *Primary Crest:* Curved 3D flame-wave crest (`createArcRibbonGeometry` + bent wave shell, `#3B1218` dark soot underside, `#FF7B54` molten coral mid, `#FFF5CC (2.7x)` blazing quote-tip) driven by 2-phase curl-flowmap erosion and `DEPTH_FADE_GLSL` floor seam.
  - *Repost Bounces (`0..2`):* Upon hitting primary target, up to 2 arcing fiery repost-wave leaps jump across `<= 380 px` to nearby enemies along dynamic `createRibbonTrail` arcs, scaling down cleanly (`0.85x`, `0.70x`) to reflect `[0.5, 0.35]` damage decay.
- **Beat 5 — Cooling Aftermath (`t_end -> +520 ms`):** Wave crest dissolves via curl-flowmap erosion from `#FFF5CC` to `#3B1218` soot; `12` seeded smoldering comment embers drift upward while `PointLight` fades to `0.0`.
- **Test Scene Setup:** Place Primary Dummy A at `600 px`, Secondary Dummy B at `850 px` (`250 px` from A), Tertiary Dummy C at `950 px` (`300 px` from B). Run: (1) Quick tap (`200 ms` hold -> `546 px` range, `0` bounces); (2) Full charge (`1300 ms` hold -> hits A and chains 2 fiery repost leaps to B and C); (3) Empty-lane miss.

### 4.2 W — Hashtag (`Orthogonal Cage`, Instant Target + Trending Mark)
- **Authoritative Anchor:** Point-and-click `enemyChamp` within `700 px`; deals damage and brands target with `trending` mark (`6000 ms`, max 1) prioritized by R.
- **Beat 1 — Anticipation (`0 -> 50 ms`):** Instant-cast compression: Viral snaps fingers over phone (`50 ms` tag-stamp click), firing a crisp `#FF4B83` laser-tag vector from `weapon_tip` to target `chest` with `pulseRim(sid, 0xff4b83, 1.1, 0.18)`.
- **Beat 2 — Telegraph (`0 -> 50 ms`):** Crisp orthogonal `#` corner-bracket snap outlines target's footprint (`r = 0.85 u`) at instant cast start.
- **Beat 3 — Pre-Impact Hold + Climax (`50 ms` click -> 2-frame clamp):** Four interlocking 3D neon-pink `#` octothorpe bars slam inward around the target (`2` horizontal, `2` vertical beveled struts) with a 2-frame `#FFFFFF (2.6x)` intersection flash, `bloomPulse(0.44, 0.16)`, and pooled `PointLight` (`#FF4B83`, `peak: 10`, `dur: 0.22 s`).
- **Beat 4 — Sustained Payload (`0.05 -> 0.55 s` Cage + `6000 ms` Trending Mark):**
  - *Cage Stamp:* Rigid beveled 3D `#` lattice (`#3B0B1E` dark chassis bevel, `#FF4B83` neon-pink rails, `#FFFFFF (2.6x)` core weld joints) with `DEPTH_FADE_GLSL` floor projection seam.
  - *Trending Crown (`6000 ms`):* Crisp rotating miniature 3D neon `#` halo hovers `0.5 u` above target `head` socket for `6000 ms`, signaling R priority target and `+20%` detonation bonus.
- **Beat 5 — Cooling Aftermath (`0.55 -> 0.95 s` cage; `6.0 -> 6.35 s` mark):** Outer cage bars erode inward along their axial UV into fading neon grid segments; `8` seeded magenta sparks drift off as `PointLight` decays to `0.0`.
- **Test Scene Setup:** Cast W on moving Dummy A at `550 px` -> verify rigid `#` bars slam cleanly around moving target, Trending crown tracks `head` for full `6000 ms`, and cleanly shatters when consumed by R.

### 4.3 E — Clickbait (`Angular Cone`, Delayed Charm Cone)
- **Authoritative Anchor:** `range: 560 px`, `angle: 70 deg`, `delay: 200 ms`; damages and charms enemies inside cone for `900 ms`.
- **Beat 1 — Anticipation (`0 -> 140 ms`):** Viral thrusts smartphone forward at `weapon_tip`, inflating a dazzling holographic clickbait thumbnail shutter while `pulseRim(sid, 0xff9f67, 1.3, 0.28)` lights the visor.
- **Beat 2 — Telegraph (`0 -> 140 ms`):** Authoritative `telegraph.js` `70 deg` cone (`560 px` radius) framed with flashing coral-pink thumbnail crop-corners and low interior alpha (`0.08`).
- **Beat 3 — Pre-Impact Hold + Climax (`140 -> 200 ms` hold -> `t = 200 ms`):** A `60 ms` thumbnail flash-charge contracts the spotlight aperture (`holdDip`), then bursts at exact `t = 200 ms` into a 2-frame `#FFE6F2 (2.6x)` studio-flash wedge, `bloomPulse(0.48, 0.20)`, `impactPost` subtle lens flare wash (`strength: 0.26`), `shake(0.08)`, and pooled `PointLight` (`#FF9F67`, `peak: 11`, `dur: 0.26 s`).
- **Beat 4 — Sustained Payload (`0.20 -> 0.65 s` Cone + `900 ms` Charm):**
  - *Spotlight Fan:* Layered 3D volumetric `70 deg` angular wedge (`#3B1A14` dark vignette borders, `#FF9F67` glossy coral-pink beam, `#FFE6F2 (2.6x)` core crest) containing `3` staggered pulsing giant 3D red-arrow clickbait chevrons pulling visually inward toward Viral, grounded with `DEPTH_FADE_GLSL`.
  - *Charm Tether (`900 ms`):* Charmed enemies display a glowing neon-pink pointer-arrow ribbon linking their `head` toward Viral's `chest` for `900 ms`.
- **Beat 5 — Cooling Aftermath (`0.65 -> 1.15 s`):** Spotlight wedge shutters closed from outer arc inward via noise erosion; `14` seeded glittering hype motes drift upward as `PointLight` settles to `0.0`.
- **Test Scene Setup:** Place Dummy A inside `70 deg` cone at `380 px` (charmed + inward arrow tether for `900 ms`) and Dummy B just outside the `35 deg` half-angle edge at `380 px` (untouched).

### 4.4 R — Going Viral (`Flocking Swarm`, 5-Hop Untargetable Ricochet)
- **Authoritative Anchor:** Target `enemyChamp` within `700 px`; Viral goes offline (untargetable, max `2200 ms`); `firstDelayMs: 150 ms`, up to `5` hops (`range: 520 px`, `hopMs: 260 ms`, `ramp: +12%/hop`, `rehitMax: 2`, detonates `trending` `+20%`, `postSlow: 30%` for `1200 ms`).
- **Beat 1 — Anticipation (`0 -> 60 ms`):** Viral taps a glowing holographic "POST" button above `weapon_tip` (`triggerCastRecoil(sid, 'r', 0.6)`), pulling `32` pink share-shards tightly into `chest` with `pulseRim(sid, 0xff4b83, 1.6, 0.25)`.
- **Beat 2 — Telegraph (`0 -> 150 ms`, `firstDelayMs`):** Authoritative `telegraph.js` lock reticle wraps initial target while a dotted magenta engagement-graph vector links Viral to target #1 (and highlights any `trending`-marked foes within `520 px`).
- **Beat 3 — Pre-Impact Hold + Climax (`60 -> 150 ms` hold -> 5 Escalating Hop Climaxes):**
  - *Launch Silence (`90 ms` "POST" click silence at `60..150 ms`):* Viral's rig dissolves instantaneously into `120` instanced repost-arrows (`#3D0820` backing, `#FF4B83` mid, `#FFFFFF (3.2x)` tips).
  - *Each Hop (`ricochetHop` #1..#5):* Escalating chromatic impact flash (`intensity = 1.0 + 0.12 * hopIndex`), `bloomPulse(0.45..0.55, 0.16)`, `impactPost` radial shockwave + chromatic punch (`strength: 0.25 -> 0.48`), and pooled `PointLight` (`peak: 10 -> 16`, `dur: 0.20 s`). Consuming `trending` triggers an extra `#FFFFFF (3.2x)` `#`-cage detonation burst.
- **Beat 4 — Sustained Payload (`0.15 -> up to 2.20 s` Swarm):** Single zero-alloc `InstancedMesh` murmuration of `120` 3D curved repost-arrows and `3` pooled `createRibbonTrail` share-streamers darting cleanly from `(x0, y0)` to `(x1, y1)` across each `260 ms` hop, swirling tightly around each struck champion while Viral remains offline/untargetable.
- **Beat 5 — Cooling Aftermath (`ricochetEnd` -> `+700 ms`):** Swarm converges onto Viral's exit coordinates; Viral re-materializes vertically inside a crisp neon-pink glitch-rain veil (`DEPTH_FADE_GLSL` floor seam) shedding `20` seeded magenta-white pixel shards while `PointLight` and `ImpactPostPass` decay cleanly to `0.0`.
- **Test Scene Setup:** Place 3 enemy dummies within `400 px` of each other; mark Dummy B with **W (Hashtag)** first. Cast **R** on Dummy A -> verify `90 ms` silence, Viral vanishing offline, swarm prioritizing Trending Dummy B with `+20%` `#`-detonation, completing all `5` escalating hops (respecting `rehitMax: 2`), and re-materializing cleanly. Also test 1-target early end (`ricochetEnd`) and blocked-target abort (`why: 'blocked'`).

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute the following scripted burst sequence (`seed(42)`):
1. **Poke & Mark (`t = 0.0 -> 0.8 s`):** Fire two **AA** like-heart flocks into Dummy A, then cast **W (Hashtag)** on Dummy B (`550 px`) -> verify rigid `#` cage slam and overhead `trending` crown.
2. **Crowd Control Setup (`t = 1.0 -> 1.9 s`):** Cast **E (Clickbait)** catching Dummy A and Dummy B inside the `70 deg` cone -> verify `60 ms` flash hold, red-arrow spotlight wedge, and `900 ms` charm tethers pulling both dummies inward.
3. **Full-Charge Wave (`t = 1.4 -> 2.7 s`):** Hold **Q (Hot Take)** for `1300 ms` and release through Dummy A -> verify `1014 px` flame crest hitting A and bouncing twice into B and C.
4. **Offline Swarm Finisher (`t = 3.0 -> 5.2 s`):** Cast **R (Going Viral)** onto Dummy A -> verify `90 ms` "POST" silence, Viral untargetable disappearance, 120-arrow swarm jumping onto Trending Dummy B first (detonating `#` crown) across 5 escalating hops, and glitch-rain re-materialization on `ricochetEnd`.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

- **Layer Isolation Toggles:** Independent switches for `pose`, `telegraph`, `coreMesh` (flame crest, `#` cage, spotlight wedge, 120-arrow `InstancedMesh` swarm), `secondaryFX` (ribbon trails, embers, glitch rain), and `opticalPost` without desynchronizing playback.
- **Timeline & Determinism Controls:**
  - `evaluateAt(t)` scrubbable at `0.25x - 2.0x` and `1/60 s` steps; all 120 swarm arrow orbits and ember paths derive deterministically from `createSeededRng(seed)` (**zero `Math.random()`**).
  - `setPausedForScreenshot(true)` freezes timeline at exact hop climaxes while keeping `depthTarget` and `EffectComposer` active.
  - `setBloomEnabled(true/false)` verifies dark-chassis `#3B0B1E`/`#3D0820` readability before selective bloom (`threshold: 1.06`).
  - `setReducedMotion(true)` zeroes `uImpactFrame`, camera shake, and high-frequency chromatic hop flicker while preserving the 120-arrow swarm path and all 3D silhouettes.
- **Quality Tier Fallbacks & Budgets:**
  - **Desktop (`high`):** `120` instanced swarm arrows (`1` draw call), `uHasDepth = 1.0`, full `ImpactPostPass`, `<= 3` lights, draw-call delta `<= 45`.
  - **Mobile (`med`):** `64` instanced swarm arrows (`1` draw call), `uHasDepth = 0.0` fallback, `impactMode: 'lite'`, `<= 1` light, draw-call delta `<= 20`.
  - **Low-End (`low`):** `36` instanced swarm arrows, direct `gl.render`, bloom/post off, `0` lights.
- **Hard Technical & Theme Gates:**
  - **Zero Allocations & Zero Leaks:** 100-cast stress test confirms `delta === 0` on geometries/textures and `0.0` reset on all lights/uniforms.
  - **NaN-Safe GLSL:** Guarded `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, and `precision highp float;` across all custom shaders.
  - **Programmer-Office Theme Check:** Like-heart shards, Hot Take quote flames, interlocking `#` octothorpe cage, Clickbait red-arrow thumbnail spotlight, and offline repost-arrow Going Viral swarm read unmistakably as social-media/tech-office satire with zero generic fantasy shapes.
