# Three.js AAA VFX Champion Brief — Clip (`clip`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
- **Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 6, Entry #34)
- **Target Implementation Module:** [`src/three/fx/skills/clip.js`](../../../src/three/fx/skills/clip.js)

---

## 1. Header & Rig Contract

### 1.1 Champion Metadata & Authoritative Palette

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| `id` / `name` / `title` | `clip` / **Clip** / *the Content Creator* |
| `role` / `lane` | `Marksman` / `bot` |
| `attackType` / `atkRange` | `ranged` / `500 px` (`5.0 u` at `S = 0.01`) |
| Primary / Secondary Palette | `#FF6B35` (`0xff6b35`) / `#1B1B1B` (`0x1b1b1b`); Q `#FFD23F` (`0xffd23f`), W `#FFFFFF`, R `#FF2D2D` (`0xff2d2d`) |
| Character Look (`look`) | `outfit: 'tracksuit'`, `hat: 'headband'`, `prop: 'camera'` |
| 3D Rig (`LOOK.clip`) | `ProcRig` (`'P:block'`, `null`, `null`), `SIZE_K: [0.95, 0.92]`, `WEAPON_STYLE: 'channel'` |

### 1.2 Unified Bone & Socket Anchor Map (`src/three/units/proc.js` + `champions.js`)

All anchors resolve via zero-allocation `k.socketPos(id, socketName, outVec3)` and `k.socketBasis(id, socketName, outPos, outDir)`:

| Logical Socket | Rig Node (`ProcRig P:block`) | VFX Role |
| --- | --- | --- |
| `weapon_tip` | Child of right-hand camera prop lens (or `handslot.r` local `(0, 0, 0.48)`) | AA film-sprocket bolt muzzle, Q clapperboard snap origin, W ring-light toss launch |
| `hand_r` (`RightHand`) | `armR` -> `handslot.r` | Shutter-click recoil and clapperboard upper arm |
| `hand_l` (`LeftHand`) | `armL` -> `handslot.l` (`(0, -0.55, 0.05)`) | Clapperboard lower slate brace and E timecode scissor-cut gesture |
| `chest` (`Chest`) | `torso` / `chest` | R `REC` viewfinder 3D cage center and E Jump Cut splice core |
| `head` | `head` (headband) | R pulsing red tally-light indicator and CC crown |
| `feet` (`Ground`) | `root` (`y = 0.04`) | Ground-pinned idle anchor, passive `step` attack-hop trails (doubled during R), E origin splice marker |

### 1.3 Gameplay & Sim Event Contract (`src/three/fx/skills/clip.js`)

Every slot in `src/three/fx/skills/clip.js` sets `upgraded: true` so `router.js` suppresses legacy 2D flipbooks and `signature-layers.js` clutter while preserving `telegraph.js`.

| Slot | Wire Events (`m.k`) & Real Payload Fields | Existing Handler Hook |
| --- | --- | --- |
| `atk` + Passive | `atk`: `{ f, t, r: 1 }` (ranged `500 px`); passive `step`: `{ k: 'step', sid, x0, y0, x1, y1, ms }` (attack-hop doubled by R `hopMul: 2`) | `atk.fire(k, a, fromPos, toPos)`, `atk.hit(k, a, hitPos)` + statusFx parity for `step` |
| `q` | `proj`: `{ k: 'proj', sid, slot: 'q', x, y, dx, dy, speed: 1900, range: 700, width: 60, color: 0xffd23f }`; `hit` / `land(k, m, x, y)` | `q.cast(k, m)`, `q.land(k, m, x, y)` |
| `w` | `summon`: `{ k: 'summon', sid, id, kind: 'light', x, y, ms: 6000, r: 400, color: 0xffffff }` (`range: 600`, `speed: 1400`, `maxActive: 1`; aura `+25%` ally AS and `spotted` `1000 ms` on enemies) | `w.cast(k, m)` + persistent summon lifecycle |
| `e` | `blink`: `{ k: 'blink', sid, slot: 'e', x0, y0, x1, y1, color: 0xff6b35 }` (`range: 340`; self `+20% AS` for `2000 ms`; free recast `mode: 'back'` within `3000 ms` emitting second `blink` back to origin) | `e.cast(k, m)`, `e.land(k, m, x, y)` |
| `r` | `buff`: `{ k: 'buff', sid, slot: 'r', color: 0xff2d2d }` (`duration: 5000`, `kitTag: 'live'`; `+60% AS`, `+15% AD`, `+12% MS`, `hopMul: 2`) | `r.cast(k, m)` |

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Only `Hot Core (> 1.05)` crosses `UnrealBloomPass` (`threshold: 1.06`).

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `clip` AA | Basic Attack (Ranged) | `Linear Rail` | High-speed tangerine film-frame sprocket bolt snapping forward with a crisp shutter-click flash from `RightHand` | `#361908` / `#FF6B35` / `#FFF5D6 (2.0x)` | Ranged 500 px; socket `RightHand` shoot | 25ms shutter click; warm orange frame spark; fading sprocket ticks |
| `clip` Q | Cold Open (`projectile`) | `Angular Cone` | Oversized black-and-amber studio clapperboard jaws snapping shut at muzzle to fire a razor tungsten flash-bolt downrange | `#382406` / `#FFD23F` / `#FFFFFF (2.6x)` | Range 700 px, speed 1900, width 60 px | 45ms slate clap; crisp amber-white muzzle wedge + fast tungsten streak; drifting film-grain sparks |
| `clip` W | Ring Light (`summon`, aura) | `Curved Refractive Dome/Wall` | Tripod-less levitating studio LED ring-light halo projecting a crisp soft-box studio light dome (400 px) that buffs allies and exposes foes | `#2E2A20` / `#FFFFFF` / `#FFF6C2 (2.5x)` | Range 600 px; 6000 ms, speed 1400; aura r 400 px (+25% ally AS, Spotted enemies) | 50ms studio-bulb hum; crisp depth-faded key-light dome + warm lens flare rim; soft dimming dimmer fade |
| `clip` E | Jump Cut (`blink`, recast) | `Fault-Line Rupture` | Spliced orange celluloid film-strip tear cutting instantaneously to target with floating timecode scissors; free recast slices back to origin | `#3B1608` / `#FF6B35` / `#FFFFFF (2.7x)` | Blink range 340 px; +20% AS 2000 ms; recast 3000 ms back to origin | 45ms tape-splice cut; 1-frame film-burn jump flash + jagged orange film-strip tear; lingering origin splice marker |
| `clip` R | Go Live (`self`) | `Orthogonal Cage` | Blazing crimson `REC` viewfinder corner-brackets and live-viewer counter HUD framing Clip in 3D space while doubling attack-hop trails for 5s | `#3D0A0E` / `#FF2938` / `#FFFFFF (3.0x)` | Self 5000 ms; +60% AS, +15% AD, +12% MS, 2x hopMul | 85ms 3-2-1 live countdown cue; 2-frame crimson REC strobe + rotating 3D camera-frame cage; pulsing red tally-light trail |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop
- **Cycle Period:** `1.5 s` seamless loop (`evaluateAt(t % 1.5)`).
- **Foot Lock:** `feet` socket remains planted at `y = 0.04` with zero slide across floor grid lines.
- **Body Motion:** Energetic athletic marksman bounce (`scale.y` `0.98 -> 1.02`), panning the `hand_r` camera smoothly across a `16 deg` framing arc as if vlogging mid-lane.
- **Prop Follow-Through:** Camera lens lags torso pan by `2 frames` (`33 ms`); subtle red standby LED on top of the camera body pulses softly (`emissive <= 0.85`, no bloom until R `Go Live`).

### 3.2 Basic Attack (`AA`) + Passive Attack-Hop (`Linear Rail`)
- **Topology & Silhouette:** Crisp perforated 35mm tangerine film-frame sprocket bolt (`#361908` dark celluloid border, `#FF6B35` amber-orange frame, `#FFF5D6 (2.0x)` shutter-flash core) streaking down a taut `Linear Rail` from `weapon_tip` across `500 px` (`speed: 2100 px/s`).
- **Wind-up (`0 -> 25 ms`):** Snappy `25 ms` shutter-click recoil (`triggerCastRecoil(sid, 'atk', 0.3)`), emitting a rectangular camera-flash glint at `weapon_tip`.
- **Flight & Hit Impact:** Bolt leaves fading rectangular sprocket-hole ticks; impact snaps a warm `#FFF5D6 (2.0x)` frame-crop flash + `4` seeded tangerine film-grain flecks.
- **Passive Attack-Hop (`step` event):** Whenever Clip hops (`(x0, y0) -> (x1, y1)`), a low floor-hugging perforated orange film-strip ribbon traces the exact dash arc (`feet` socket). While `kitTag: 'live'` (R active), hop length doubles (`hopMul: 2`) and the ribbon upgrades to crimson-white tally-light edges (`#FF2938` / `#FFFFFF`).
- **Miss / Cancel Path:** Bolt travels to last target point and fades into 2 dim sprocket ticks with zero hit flash.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

### 4.1 Q — Cold Open (`Angular Cone`, Clapperboard Muzzle + Fast Bolt)
- **Authoritative Anchor:** `range: 700 px`, `speed: 1900 px/s` (`flight <= 368 ms`), `width: 60 px`; damages first enemy hit.
- **Beat 1 — Anticipation (`0 -> 45 ms`):** Oversized stylized black-and-amber studio clapperboard jaws open `48 deg` at `weapon_tip` (`hand_l` braces lower slate, `hand_r` snaps top striped bar) with `pulseRim(sid, 0xffd23f, 1.2, 0.18)`.
- **Beat 2 — Telegraph (`0 -> 70 ms`):** Authoritative `telegraph.js` corridor (`700 x 60 px`) paired with crisp angular tungsten light-cone brackets at muzzle.
- **Beat 3 — Pre-Impact Hold + Climax (`45 ms` slate clap + impact flash):** At `t = 45 ms`, the clapperboard jaws slam shut (`holdDip -> easeOutExpo`), firing a 2-frame `#FFFFFF (2.6x)` tungsten wedge blast across a `45 deg` muzzle cone (`Angular Cone`), `bloomPulse(0.45, 0.16)`, `impactPost` micro-shock (`strength: 0.22`), and pooled `PointLight` (`#FFD23F`, `peak: 10`, `dur: 0.20 s`). Impact at target snaps a crisp golden exposure flash.
- **Beat 4 — Sustained Payload (`0.045 -> 0.41 s`):** Razor tungsten flash-bolt (`createVolumetricBeamMaterial` short lance, `#382406` dark matte flag shadow, `#FFD23F` warm tungsten mid, `#FFFFFF (2.6x)` filament core) trailing a crisp `createRibbonTrail` and `6` diagonal black-and-yellow slate-bar ticks along the muzzle wedge.
- **Beat 5 — Cooling Aftermath (`t_hit -> +420 ms`):** Muzzle cone erodes along flowmap streaks; `10` seeded warm film-grain sparks drift downward as `PointLight` decays to `0.0`.
- **Test Scene Setup:** Place Dummy A at `520 px` (hit -> verify crisp clapperboard muzzle wedge at Clip + impact flash on Dummy A) and Dummy B outside `60 px` lane (miss -> verify bolt dissolves cleanly at `700 px`).

### 4.2 W — Ring Light (`Curved Refractive Dome/Wall`, Floating Aura Summon)
- **Authoritative Anchor:** Aimed up to `600 px`, travels at `1400 px/s`, persists `6000 ms` (`maxActive: 1`), aura `radius: 400 px` (`+25%` ally AS, applies `spotted` `1000 ms` to enemies inside).
- **Beat 1 — Anticipation (`0 -> 50 ms`):** Clip spins a compact studio LED halo off `weapon_tip` (`50 ms` studio-bulb hum) with warm `#FFF6C2` lens glint and `pulseRim(sid, 0xfff6c2, 1.1, 0.22)`.
- **Beat 2 — Telegraph (`0 -> arrival`):** Authoritative `telegraph.js` circle at aimed `(x, y)` marking exact `400 px` (`4.0 u`) aura radius with clean photographic rule-of-thirds perimeter ticks.
- **Beat 3 — Pre-Impact Hold + Climax (`50 ms` dimmer pause on arrival -> ignition):** Floating LED ring halts at `y = 2.3 u`, flickers once (`50 ms` ballast hum), then illuminates with a 2-frame `#FFF6C2 (2.5x)` key-light pop, `bloomPulse(0.42, 0.20)`, and pooled `PointLight` (`#FFFFFF`, `peak: 10`, `dur: 0.30 s`).
- **Beat 4 — Sustained Payload (`0 -> 6.0 s`):**
  - *Levitating Ring Light:* Crisp beveled 3D LED ring fixture (`#2E2A20` matte housing back, `#FFFFFF` diffuser ring, `#FFF6C2 (2.5x)` inner LED rim) hovering at `y = 2.3 u` with slow `0.4 rad/s` tilt-panning toward the nearest champion.
  - *Soft-Box Light Dome:* Translucent curved downward studio soft-box cupola (`createEnergyDomeMaterial`, `r = 4.0 u`) casting a clean `DEPTH_FADE_GLSL` floor seam (`uHasDepth = 1.0` desktop / smooth radial ramp on `uHasDepth = 0.0` mobile).
  - *Aura Feedback:* Allies inside `400 px` gain warm white-gold key-light shoulder rims (`+25% AS`); enemies inside display a crisp pulsing amber viewfinder `SPOTTED` lock-bracket above `head`.
- **Beat 5 — Cooling Aftermath (`6.0 -> 6.5 s`):** Smooth studio dimmer ramp brings LED filament from `#FFF6C2` through warm tungsten `#FFD23F` to dark `#2E2A20` as dome alpha erodes smoothly to `0.0` and `PointLight` returns to `0.0`.
- **Test Scene Setup:** Deploy W at `450 px` with Ally A at `250 px` from center (receives key-light rim) and Enemy Dummy B moving across the `400 px` boundary (verify `SPOTTED` bracket activates inside and clears `1000 ms` after leaving). Cast a second W while first is active (`maxActive: 1`) to verify clean dimmer fade-out of the old instance with zero leaked meshes.

### 4.3 E — Jump Cut (`Fault-Line Rupture`, Blink + Free Back Recast)
- **Authoritative Anchor:** Instant `blink` `range: 340 px`, grants `+20% AS` for `2000 ms`; free recast within `3000 ms` blinks back to saved origin `(x0, y0)`.
- **Beat 1 — Anticipation (`0 -> 45 ms`):** Instant-cast compression (`45 ms` tape-splice cut): Clip flashes two diagonal scissor-blade guides across `chest` (`hand_l`, `hand_r`) with `pulseRim(sid, 0xff6b35, 1.3, 0.18)`.
- **Beat 2 — Telegraph (`0 -> 45 ms`):** Crisp origin-to-destination celluloid splice line shows exact `340 px` jump vector without cluttering nearby hitboxes.
- **Beat 3 — Pre-Impact Hold + Climax (`45 ms` splice dip -> 1-frame film-burn flash):** 1-frame `#FFFFFF (2.7x)` / `#FF6B35` celluloid splice-burn flash at both `(x0, y0)` and `(x1, y1)`, `bloomPulse(0.48, 0.16)`, `impactPost` brief horizontal film-gate tear + shockwave (`strength: 0.30`), and pooled `PointLight` (`#FF6B35`, `peak: 11`, `dur: 0.22 s`).
- **Beat 4 — Sustained Payload (Tear + `3000 ms` Origin Splice Marker):**
  - *Film-Strip Rupture:* Jagged segmented orange celluloid tear (`#3B1608` charred film edge, `#FF6B35` sprocket tape, `#FFFFFF (2.7x)` splice seam) bridging `(x0, y0) -> (x1, y1)` for `320 ms` with miniature floating metallic timecode scissors snapping once at the midpoint.
  - *Recast Anchor (`3000 ms`):* While recast is live, a crisp hovering orange splice-tape frame + countdown bar persists at `(x0, y0)` (`DEPTH_FADE_GLSL` floor seam); recasting E fires a reverse film-burn tear snapping Clip straight back to `(x0, y0)` and clearing the marker cleanly.
- **Beat 5 — Cooling Aftermath (`t_end -> +450 ms`):** Film-strip tear curls and dissolves via noise threshold erosion into `10` seeded orange celluloid shards; `PointLight` and `ImpactPostPass` return to `0.0`.
- **Test Scene Setup:** Cast E across a `200 px` thin wall (verify exact `x0,y0 -> x1,y1` frame-to-frame teleport + origin splice marker), wait `1.5 s`, then recast E back to origin (verify reverse splice flash and marker cleanup). Run second pass letting `3000 ms` expire without recast (verify marker fades cleanly).

### 4.4 R — Go Live (`Orthogonal Cage`, 5s Hyper-Carry Self Buff)
- **Authoritative Anchor:** Self `duration: 5000 ms`, `kitTag: 'live'`; grants `+60% AS`, `+15% AD`, `+12% MS`, and `hopMul: 2` (double-length passive attack hops).
- **Beat 1 — Anticipation (`0 -> 85 ms`):** Rapid `85 ms` "3-2-1 LIVE" countdown shutter compression pulls four crimson camera-viewfinder corners inward toward `chest` (`triggerCastRecoil(sid, 'r', 0.55)`) with `pulseRim(sid, 0xff2938, 1.6, 0.35)`.
- **Beat 2 — Telegraph (`0 -> 85 ms`):** Crisp orthogonal viewfinder crop-frame flashes around Clip's `feet` (`1.6 u` square), telegraphing broadcast activation to enemies.
- **Beat 3 — Pre-Impact Hold + Climax (`85 ms` countdown hold -> 2-frame REC strobe):** 2-frame `#FFFFFF (3.0x)` / `#FF2938` broadcast tally strobe (clamped under `reducedMotion`), `bloomPulse(0.55, 0.24)`, `impactPost` radial shockwave + subtle crimson vignette wash (`strength: 0.40`), `shake(0.12)`, and pooled `PointLight` (`#FF2938`, `peak: 15`, `dur: 0.35 s`).
- **Beat 4 — Sustained Payload (`0.085 -> 5.00 s`):**
  - *3D Viewfinder Cage:* Four rigid 90-degree beveled crimson L-brackets (`#3D0A0E` dark camera bezel, `#FF2938` broadcast red, `#FFFFFF (3.0x)` inner tick hairline) slowly rotating around Clip's `chest` (`1.1 u` orthogonal frame), accompanied by a pulsing red `REC` tally orb above `head` (`1.5 Hz` blink) and miniature ascending viewer-count tick bars.
  - *Doubled Hop Trails:* Every passive `step` attack-hop during `5000 ms` upgrades to blazing crimson-white broadcast-stream ribbons (`createRibbonTrail`) twice as long as baseline.
- **Beat 5 — Cooling Aftermath (`5.00 -> 5.55 s`):** Viewfinder brackets snap inward into a broadcast "STREAM ENDED" horizontal shutter collapse, eroding cleanly into `14` seeded red tally embers while `PointLight` decays to `0.0`.
- **Test Scene Setup:** Cast R, immediately fire `4` consecutive AAs with passive `step` hops around Dummy A -> verify 3D orthogonal `REC` cage tracks Clip cleanly during double-length crimson hops and collapses cleanly at `t = 5.0 s`.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute the following scripted marksman kiting sequence (`seed(42)`):
1. **Studio Setup (`t = 0.0 s`):** Place **W (Ring Light)** at midfield (`400 px` radius covering Clip and Dummy A) -> verify levitating LED dome, Ally AS rim, and `SPOTTED` reticle on Dummy A.
2. **Burst Opener (`t = 0.6 s`):** Cast **Q (Cold Open)** followed by **AA** + passive `step` hop -> verify clapperboard muzzle wedge, tungsten bolt hit, and baseline orange film-strip hop trail.
3. **Go Live Escalation (`t = 1.4 -> 6.4 s`):** Activate **R (Go Live)** -> verify `85 ms` countdown cue, 3D rotating crimson `REC` viewfinder cage, and `3` rapid AAs with doubled crimson `step` hop ribbons.
4. **Jump Cut Outplay (`t = 2.6 -> 4.4 s`):** Cast **E (Jump Cut)** `340 px` sideways to dodge an incoming dummy line, fire 2 live-boosted AAs, then press **E recast** within `3000 ms` to splice back to the saved origin inside the Ring Light dome.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

- **Layer Isolation Toggles:** Toggle `pose`, `telegraph`, `coreMesh` (clapperboard, LED ring dome, celluloid tear, `REC` viewfinder cage), `secondaryFX` (sprocket ticks, film-grain sparks, hop ribbons), and `opticalPost` independently.
- **Timeline & Determinism Controls:**
  - `evaluateAt(t)` scrubbable across `0.25x - 2.0x` and `1/60 s` steps; all grain sparks and splice shards driven by `createSeededRng(seed)` (**zero `Math.random()`**).
  - `setPausedForScreenshot(true)` freezes VFX age while keeping `depthTarget` pre-pass and `EffectComposer` live for Beat 3a/3b captures.
  - `setBloomEnabled(true/false)` verifies crisp matte-black/crimson/orange studio hardware silhouettes before selective bloom (`threshold: 1.06`).
  - `setReducedMotion(true)` clamps R's 2-frame REC strobe and E's film-burn flash (`uImpactFrame = 0`), zeroes shake, while keeping all 3D brackets, splice markers, and Ring Light soft-box dome readable.
- **Quality Tier Fallbacks & Budgets:**
  - **Desktop (`high`):** `uHasDepth = 1.0` (clean Ring Light floor seam), full `ImpactPostPass`, `<= 3` lights, draw-call delta `<= 45`.
  - **Mobile (`med`):** `uHasDepth = 0.0` (analytical ground-ramp dome fade), `impactMode: 'lite'`, `<= 1` light, draw-call delta `<= 20`.
  - **Low-End (`low`):** Direct `gl.render`, bloom/post off, `0` lights, crisp hardware silhouettes retained.
- **Hard Technical & Theme Gates:**
  - **Zero Allocations & Zero Leaks:** 100-cast stress test confirms `delta === 0` on geometries/textures (including W `maxActive: 1` replacement) and `0.0` reset on all lights/post uniforms.
  - **NaN-Safe GLSL:** Guarded `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, and `precision highp float;` across all custom shaders.
  - **Programmer-Office Theme Check:** 35mm sprocket bolts, black-and-amber studio clapperboard, levitating LED ring light soft-box, spliced orange celluloid Jump Cut with scissors, and crimson `REC` viewfinder cage read unmistakably as content-creator studio hardware with zero generic fantasy shapes.
