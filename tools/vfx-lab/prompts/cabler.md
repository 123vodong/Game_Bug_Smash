# Three.js AAA VFX Champion Brief — Cabler (`cabler`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
- **Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 6, Entry #32)
- **Target Implementation Module:** [`src/three/fx/skills/cabler.js`](../../../src/three/fx/skills/cabler.js)

---

## 1. Header & Rig Contract

### 1.1 Champion Metadata & Authoritative Palette

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| `id` / `name` / `title` | `cabler` / **Cabler** / *the Cable Technician* |
| `role` / `lane` | `Skirmisher` / `jungle` |
| `attackType` / `atkRange` | `melee` / `125 px` (`1.25 u` at `S = 0.01`) |
| Primary / Secondary Palette | `#F2A900` (`0xf2a900`) / `#2B2D42` (`0x2b2d42`); W `#FFFFFF`, E `#FFE14D` (`0xffe14d`), R `#4FC3F7` (`0x4fc3f7`) |
| Character Look (`look`) | `outfit: 'vest'`, `hat: 'hardhat'`, `prop: 'cable'` |
| 3D Rig (`LOOK.cabler`) | `GLB` (`'Rogue'`, `'1H_Crossbow'`, `null`), `SIZE_K: [1.0, 1.0]`, `WEAPON_STYLE: 'thrust'` |

### 1.2 Unified Bone & Socket Anchor Map (`src/three/units/champions.js`)

All anchors resolve via zero-allocation `k.socketPos(id, socketName, outVec3)` and `k.socketBasis(id, socketName, outPos, outDir)`:

| Logical Socket | Rig Node (KayKit `Rogue` + `1H_Crossbow`) | VFX Role |
| --- | --- | --- |
| `weapon_tip` | Child of `1H_Crossbow` / cable-crimper prop max-Z tip | AA crimper-jab spark origin, Q RJ45 grapple launch, W zip-tie lance muzzle, R Live Wire harpoon origin |
| `hand_r` (`RightHand`) | `handslot.r` | Beat 1 winch-lock recoil and cable-reeling anchor |
| `hand_l` (`LeftHand`) | `handslot.l` | Secondary braided Cat6 cable guide and zip-tie brace |
| `chest` (`Chest`) | `chest` | E Static Shock copper harness discharge center and shield shell |
| `head` | `head` (hard-hat crown) | CC indicators and high-voltage arc halo peak |
| `feet` (`Ground`) | `root` (`y = 0.04`) | Ground-pinned idle anchor, E radial floor arcs, Q/R landing skids |

### 1.3 Gameplay & Sim Event Contract (`src/three/fx/skills/cabler.js`)

Every slot in `src/three/fx/skills/cabler.js` sets `upgraded: true` so `router.js` suppresses legacy 2D flipbooks and `signature-layers.js` clutter while preserving `telegraph.js` footprints.

| Slot | Wire Events (`m.k`) & Real Payload Fields | Existing Handler Hook |
| --- | --- | --- |
| `atk` | `atk`: `{ f, t }` (melee) | `atk.fire(k, a, fromPos, toPos)`, `atk.hit(k, a, hitPos)` |
| `q` | `grapple`: `{ k: 'grapple', sid, slot: 'q', mode: 'anchor', x0, y0, ax, ay, x1, y1, color: 0xf2a900 }`; `grappleMiss`: `{ k: 'grappleMiss', sid, x, y }`; 3-chain recast within `3000 ms` (`swingMul: 1.1`, `manaMul: 0.5`, `missCdMs: 2000`, `crossMax: 380`, `overshoot: 220`, `hitRadius: 60`) | `q.cast(k, m)` + statusFx parity for `grapple` / `grappleMiss` |
| `w` | `proj`: `{ k: 'proj', sid, slot: 'w', x, y, dx, dy, speed: 1900, range: 700, width: 70, color: 0xffffff }`; `hit` / `land(k, m, x, y)`; `cc`: `{ type: 'root', ms: 900 }` | `w.cast(k, m)`, `w.land(k, m, x, y)` |
| `e` | `circle`: `{ k: 'circle', sid, slot: 'e', x, y, r: 260, delay: 250, color: 0xffe14d }`; slow `40%` for `1500 ms`; self shield `2500 ms` | `e.cast(k, m)`, `e.land(k, m, x, y)` |
| `r` | `grapple`: `{ k: 'grapple', sid, slot: 'r', mode: 'champ', x0, y0, x1, y1, color: 0x4fc3f7 }` (`range: 750`, `hookSpeed: 2600`, `swingSpeed: 2200`, `crossMax: 380`, `hitRadius: 70`); `cc`: `{ type: 'stun', ms: 900 }` | `r.cast(k, m)`, `r.land(k, m, x, y)` |

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Only `Hot Core (> 1.05)` triggers selective bloom (`threshold: 1.06`).

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `cabler` AA | Basic Attack (Melee) | `Angular Cone` | Snappy yellow wire-crimper jab throwing hot copper-spark arcs from `RightHand` crossbow-crimper | `#362605` / `#F2A900` / `#FFF7CC (2.0x)` | Melee 125 px; socket `RightHand` thrust | 35ms crimper snap; crisp amber-copper spark; tiny flying wire clippings |
| `cabler` Q | Grapple Shot (`grapple`, 3-chain) | `Catenary Chains` | Taut braided yellow Cat6 Ethernet cable with a spring-loaded RJ45 wall-clamp firing into walls and swinging Cabler across up to 380 px terrain (3-chain) | `#382804` / `#F2A900` / `#FFFFFF (2.7x)` | Range 650 px, hookSpeed 2400, swingSpeed 1500, crossMax 380 px, hitRadius 60 px; 3-chain in 3000 ms | 45ms winch-bolt latch; taut yellow catenary swing trail + sparking RJ45 wall-anchor; recoiling cable whip |
| `cabler` W | Zip Tie (`projectile`, root) | `Spline Tendrils` | High-speed white nylon cable-tie lance that ratchets tightly around the first enemy hit in an audible zip-coil root | `#282C38` / `#FFFFFF` / `#FFF2B8 (2.5x)` | Range 700 px, speed 1900, width 70 px; root 900 ms | 45ms ratchet toss; tight coiled white nylon cinch rings around target legs; snapping plastic tail |
| `cabler` E | Static Shock (`circle`, self shield) | `Stepped Fractal Arcs` | Crackling 24fps golden-white carpet-static discharge jumping radially from Cabler's copper harness while raising an ionized spark-shield | `#382C08` / `#FFE875` / `#FFFFFF (2.7x)` | Self radius 260 px, delay 250 ms; slow 40% 1500 ms; 2500 ms shield | 60ms static hair-raise hiss; stepped yellow-white radial arcs + crackling shield shell; drifting ozone sparks |
| `cabler` R | Live Wire (`grapple`, champ) | `Stepped Fractal Arcs` | Exposed cyan-copper high-voltage busbar harpoon hooking an enemy champion across walls and reeling Cabler in along a screaming Tesla-arc rail | `#0C283B` / `#4FC3F7` / `#FFFFFF (3.1x)` | Range 750 px enemyChamp, hookSpeed 2600, swingSpeed 2200, crossMax 380 px, hitRadius 70 px; stun 900 ms | 85ms high-voltage latch; 3-frame electric cyan-gold arrival slam + stunning arc burst; smoking melted insulation |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop
- **Cycle Period:** `1.7 s` seamless loop (`evaluateAt(t % 1.7)`).
- **Foot Lock:** KayKit `Rogue` boots stay planted at `feet` (`y = 0.04`) with zero slip against floor grid lines.
- **Body Motion:** Light technician crouch-bounce (`scale.y` `0.98 -> 1.02`), head scanning left/right toward nearby walls (`+/- 6 deg`), and periodic `hand_r` test-click of the `1H_Crossbow` crimper latch.
- **Prop Follow-Through:** Coiled yellow Cat6 cable loop at hip/wrist lags torso bob by `2 frames` (`33 ms`); faint amber LED continuity indicator blinks once per cycle (`emissive <= 0.80`, no bloom).

### 3.2 Basic Attack (`AA`) — Wire-Crimper Copper Jab (`Angular Cone`)
- **Topology & Silhouette:** Narrow `55 deg` forward thrust wedge (`createArcRibbonGeometry` tilted `18 deg` on pitch) erupting from `weapon_tip` across `1.25 u` (`125 px`), with `#362605` insulated dark edge, `#F2A900` amber-copper body, and `#FFF7CC (2.0x)` hot crimper bite at the leading apex.
- **Wind-up (`0 -> 35 ms`):** Quick `35 ms` crimper cock-back (`triggerCastRecoil(sid, 'atk', 0.4)`), micro amber glint at `weapon_tip`.
- **Release (`35 -> 130 ms`):** Crisp forward thrust arc snapping from `weapon_tip` to target chest.
- **Hit Impact (`t = 70 ms`):** Tight `#FFF7CC (2.0x)` copper-spark flash, `5` seeded clipped copper-wire shards (`createShardGeometry` instanced) tumbling cleanly under gravity, and target hit-flash.
- **Miss / Cancel Path:** Arc wedge completes its `95 ms` travel and fades cleanly without spawning wire clippings or hit flash.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

### 4.1 Q — Grapple Shot (`Catenary Chains`, Wall Grapple + 3-Chain Recast)
- **Authoritative Anchor:** `range: 650 px`, `hookSpeed: 2400 px/s`, `swingSpeed: 1500 px/s` (`x1.1` per chain), `crossMax: 380 px` terrain traversal, `overshoot: 220 px`, `hitRadius: 60 px`; up to 3 swings within `3000 ms` (`grapple` with `ax, ay` on wall hit; `grappleMiss` on open-air whiff).
- **Beat 1 — Anticipation (`0 -> 45 ms`):** Cabler braces `1H_Crossbow` at `hand_r` (`45 ms` winch-bolt latch), spinning a spring-loaded golden RJ45 clamp at `weapon_tip` with `pulseRim(sid, 0xf2a900, 1.2, 0.22)`.
- **Beat 2 — Telegraph (`0 -> hookFlight`):** Crisp `telegraph.js` line along aim vector (`650 px` max) plus faint dashed amber cable sightline snapping to the exact wall anchor point `(ax, ay)`.
- **Beat 3 — Pre-Impact Hold + Climax (`45 ms` latch snap on wall impact + arrival pop):**
  - *Wall Anchor Hit:* At `t_anchor = dist(x0,y0 -> ax,ay) / 2400`, a `45 ms` winch-bolt compression locks the 3D RJ45 clamp into the wall face, detonating a 2-frame `#FFFFFF (2.7x)` contact spark burst, `bloomPulse(0.45, 0.16)`, `impactPost` micro-shock (`strength: 0.22`), and pooled `PointLight` (`#F2A900`, `peak: 10`, `dur: 0.22 s`).
  - *Miss (`grappleMiss`):* Cable fires full range, slackens into a sagging curve, snaps back with `6` amber sparks at `(m.x, m.y)`, and enters `2000 ms` miss CD with zero shockwave.
- **Beat 4 — Sustained Payload (Swing & 3-Chain Window):**
  - *Taut Catenary Cable:* Instanced segmented braided Cat6 yellow cable (`#382804` dark jacket striping, `#F2A900` mid sheath, `#FFFFFF (2.7x)` tension core) curving with physically driven catenary sag between `weapon_tip` and `(ax, ay)`, pulling taut as Cabler swings to `(x1, y1)` across walls.
  - *Swing Trail:* Pooled `createRibbonTrail` behind `feet` + `hand_r` showing the `60 px` damage swath; chain counter pips (`1 / 2 / 3`) glow sequentially on Cabler's harness during the `3000 ms` recast window (chain 2 and 3 add brighter `#FFF7CC` speed chevrons matching `swingMul: 1.1`).
- **Beat 5 — Cooling Aftermath (`t_land -> +480 ms`):** RJ45 clamp unclips from wall and recoils as a whipping ribbon curve back toward `hand_r`; `10` seeded yellow insulation sparks settle on the floor while wall-scorch contact point fades to `0.0`.
- **Test Scene Setup:** Place a `280 px` thick code-wall obstacle between Spawn A and Dummy B (`420 px` beyond). Run: (1) Wall hit + 3-chain swing passing through Dummy B across wall; (2) Open-air cast verifying `grappleMiss` cable recoil; (3) Wall thicker than `380 px` verifying safe stop.

### 4.2 W — Zip Tie (`Spline Tendrils`, Projectile + Root)
- **Authoritative Anchor:** `range: 700 px`, `speed: 1900 px/s` (`flight <= 368 ms`), `width: 70 px`; roots first enemy hit for `900 ms`.
- **Beat 1 — Anticipation (`0 -> 45 ms`):** Cabler whips a rigid white nylon zip-tie spear in `hand_r` (`45 ms` ratchet toss), flashing a crisp `#FFF2B8` lock-head glint at `weapon_tip` and `pulseRim(sid, 0xffffff, 1.0, 0.18)`.
- **Beat 2 — Telegraph (`0 -> 80 ms`):** Authoritative `telegraph.js` corridor (`700 x 70 px`) accented with fine serrated nylon-tooth perimeter ticks.
- **Beat 3 — Pre-Impact Hold + Climax (Impact frame `t_hit`):** `50 ms` ratchet-cinch snap contracts the nylon band tightly around target ankles (`holdDip`), firing a 2-frame `#FFF2B8 (2.5x)` buckle-lock flash, `bloomPulse(0.42, 0.15)`, and pooled `PointLight` (`peak: 8`, `dur: 0.20 s`).
- **Beat 4 — Sustained Payload (Flight + `900 ms` Root):**
  - *In Flight:* Sleek notched 3D white nylon lance (`#282C38` serrated track shadows, `#FFFFFF` glossy nylon body, `#FFF2B8 (2.5x)` locking pawl head) trailing a tight spiral ribbon.
  - *On Hit (`900 ms` Root):* Three progressive `drawRange` helical spline bands (`createBeamHelixGeometry` pooled) cinch tightly around the target's lower legs (`y = 0.15..0.65 u`) with `DEPTH_FADE_GLSL` ground contact shadow and a protruding angled plastic zip-tie tail vibrating slightly on each ratchet notch.
- **Beat 5 — Cooling Aftermath (`900 ms -> +380 ms`):** Plastic tail snaps cleanly off; coiled nylon bands split into `6` seeded curved `#FFFFFF` / `#282C38` plastic shards that arc outward and dissolve via alpha erosion.
- **Test Scene Setup:** Place moving Dummy A at `480 px` (hit -> verify 3-coil cinch tracks exact root stop position for `900 ms`) and Dummy B outside lane (miss -> verify lance dissolves at `700 px` with zero root coils).

### 4.3 E — Static Shock (`Stepped Fractal Arcs`, Self AoE Circle + Shield)
- **Authoritative Anchor:** Self-centered `radius: 260 px`, `delay: 250 ms`; damages and slows `40%` for `1500 ms`; grants Cabler a `2500 ms` shield.
- **Beat 1 — Anticipation (`0 -> 110 ms`):** Cabler rubs insulated gloves together at `chest` while copper harness coils rise with tiny `#FFE875` corona crackles and `pulseRim(sid, 0xffe875, 1.3, 0.30)`.
- **Beat 2 — Telegraph (`0 -> 190 ms`):** Authoritative `telegraph.js` circle at exact `260 px` (`2.6 u`) radius framed by jagged zigzag high-voltage perimeter markers (low interior alpha `0.07`).
- **Beat 3 — Pre-Impact Hold + Climax (`190 -> 250 ms` hold -> `t = 250 ms`):** A `60 ms` static hair-raise hiss pulls all tiny harness sparks sharply inward (`holdDip`), then discharges at exact `t = 250 ms` with a 2-frame `#FFFFFF (2.7x)` ionized flash, `bloomPulse(0.50, 0.20)`, `impactPost` crisp radial shockwave (`strength: 0.34`), `shake(0.10)`, and pooled `PointLight` (`#FFE875`, `peak: 13`, `dur: 0.28 s`).
- **Beat 4 — Sustained Payload (`0.25 -> 0.70 s` Discharge + `2.50 s` Shield):**
  - *Radial Arcs:* `8` pooled `createLightningStrip` ribbons quantized strictly to `24 fps` (`Math.floor(t * 24)`) branching outward from `chest` to `2.6 u` with `#382C08` dark scorch under-trace, `#FFE875` mid arc, and `#FFFFFF (2.7x)` jagged spine.
  - *Self Shield (`2500 ms`):* Faceted ionized copper-gold cage dome (`createEnergyDomeMaterial`, `DEPTH_FADE_GLSL` floor seam) wrapping Cabler's `chest` with crawling 24fps static arcs for the shield duration.
- **Beat 5 — Cooling Aftermath (`discharge + 450 ms`; `shield end + 350 ms`):** Fractured arcs break into `14` seeded drifting ozone sparks (`#FFE875` cooling to `#382C08`); floor static scorch and `PointLight` decay smoothly to `0.0`.
- **Test Scene Setup:** Place Dummy A at `180 px` (inside `260 px` -> hit + `40%` slow) and Dummy B at `310 px` (outside -> untouched). Verify `250 ms` delay matches exact lightning burst frame and shield shell tracks Cabler while running for `2500 ms`.

### 4.4 R — Live Wire (`Stepped Fractal Arcs`, Champion Grapple + Wall-Cross + Stun)
- **Authoritative Anchor:** Target `enemyChamp` within `750 px`; `hookSpeed: 2600 px/s`, `swingSpeed: 2200 px/s`, `crossMax: 380 px` wall crossing, `hitRadius: 70 px`; stuns target for `900 ms` on arrival.
- **Beat 1 — Anticipation (`0 -> 85 ms`):** Cabler slams an exposed high-voltage cyan-copper busbar into `1H_Crossbow` (`85 ms` high-voltage latch); intense `#4FC3F7` / `#FFFFFF` corona spirals around `weapon_tip` with `pulseRim(sid, 0x4fc3f7, 1.6, 0.35)` and `triggerCastRecoil(sid, 'r', 0.65)`.
- **Beat 2 — Telegraph (`0 -> hookFlight`):** Authoritative `telegraph.js` corridor locked from Cabler to enemy champion (`<= 750 px`, `width: 70 px`) with flashing cyan high-voltage warning chevrons.
- **Beat 3 — Pre-Impact Hold + Climax (Hook Latch + Arrival Slam):**
  - *Latch Hold (`85 ms` compression on hook contact):* Exposed copper busbar harpoon clamps target `chest`, snapping a taut primary cyan-white conduit between `weapon_tip` and target.
  - *Arrival Climax (`t_arrive`):** 3-frame `#FFFFFF (3.1x)` / `#4FC3F7` electric impact frame (clamped off under `reducedMotion`), `bloomPulse(0.55, 0.25)`, `impactPost` radial shockwave + chromatic lens punch (`strength: 0.48`), `shake(0.16)`, and pooled `PointLight` (`#4FC3F7`, `peak: 16`, `dur: 0.36 s`).
- **Beat 4 — Sustained Payload (Tesla Reel + `900 ms` Stun):**
  - *Tesla-Arc Rail:* Three braided `createLightningStrip` channels (quantized `24 fps`, `#0C283B` charred insulation shadow, `#4FC3F7` cyan plasma mid, `#FFFFFF (3.1x)` arc core) bridge Cabler and target across walls while Cabler zips at `2200 px/s` inside a sleek electric slipstream ribbon.
  - *Wall-Cross Burst:* Passing through terrain emits a brief vertical cyan-gold insulation-tear spark sheet at wall entry/exit faces.
  - *Stun Cage (`900 ms`):* Crackling cyan busbar ring + `3` orbiting high-voltage sparks lock around the stunned target's `head` and `chest`.
- **Beat 5 — Cooling Aftermath (`t_arrive -> +850 ms`):** Melted dark insulation smoke (`createSoftSmokeMaterial`, `#0C283B`, `DEPTH_FADE_GLSL` floor fade) curls upward from arrival crater alongside `18` seeded cyan-copper sparks; `PointLight` and `ImpactPostPass` return strictly to `0.0`.
- **Test Scene Setup:** Place Enemy Dummy A `620 px` away behind a `260 px` code-wall obstacle. Trigger R, verify harpoon latch, screaming 24fps Tesla-arc rail across the wall, 3-frame arrival slam climax, `900 ms` stun cage, and clean aftermath dissipation.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute the following scripted skirmisher sequence (`seed(42)`):
1. **Wall-Hop Engage (`t = 0.0 -> 1.8 s`):** Fire **Q (Grapple Shot)** into Wall A, swing across `280 px` terrain into Dummy A, then chain recast **Q2** onto Wall B and **Q3** onto Wall C within the `3000 ms` window -> verify catenary sag-to-taut transition, 3-pip harness escalation, and clean cable recoil on Q3 end.
2. **Root Lock (`t = 2.0 s`):** Fire **W (Zip Tie)** onto retreating Dummy A -> verify white nylon lance impact and 3-coil ankle cinch for `900 ms`.
3. **Close-Range Burst (`t = 2.2 -> 3.0 s`):** Weave two **AA** crimper jabs and cast **E (Static Shock)** -> verify `250 ms` telegraph + `60 ms` static hold, radial 24fps yellow-white arcs, and persistent `2500 ms` spark shield.
4. **Cross-Wall Finisher (`t = 3.6 -> 5.2 s`):** Dummy B flees behind a `300 px` wall (`640 px` away); cast **R (Live Wire)** -> verify cyan busbar latch, cross-wall Tesla-arc reel, 3-frame arrival climax, `900 ms` stun, and melted insulation smoke fade.
5. **Whiff Verification (`t = 5.5 s`):** Cast **Q** into open lane -> verify `grappleMiss` slack cable recoil with zero shockwave.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

- **Layer Isolation Toggles:** Toggle `pose`, `telegraph`, `coreMesh` (RJ45 clamp/catenary cable, nylon zip-tie, radial fractal arcs, Tesla rail), `secondaryFX` (wire clippings, insulation smoke, ozone sparks), and `opticalPost` independently without pausing the shared clock.
- **Timeline & Determinism Controls:**
  - `evaluateAt(t)` scrubbable at `0.25x - 2.0x` and `1/60 s` single-frame steps; 24fps lightning quantization uses deterministic `Math.floor(t * 24)` + `createSeededRng(seed)` (**zero `Math.random()`**).
  - `setPausedForScreenshot(true)` freezes VFX timelines while preserving live `depthTarget` pre-pass and `EffectComposer` output.
  - `setBloomEnabled(true/false)` verifies crisp dark-insulation (`#382804` / `#0C283B`) contrast silhouettes with bloom disabled and selective core-only bloom (`threshold: 1.06`) when enabled.
  - `setReducedMotion(true)` disables R's 3-frame impact flash (`uImpactFrame = 0`), zeroes camera shake, and reduces lightning jitter amplitude while retaining full geometric readability.
- **Quality Tier Fallbacks & Budgets:**
  - **Desktop (`high`):** `uHasDepth = 1.0`, full `ImpactPostPass`, `<= 3` pooled `PointLight`s, peak draw-call delta `<= 45`.
  - **Mobile (`med`):** `uHasDepth = 0.0` (analytical ground fade on E shield and R smoke), `impactMode: 'lite'`, `<= 1` light, draw-call delta `<= 20`.
  - **Low-End (`low`):** Direct `gl.render`, bloom/post off, `0` lights, simplified 6-segment catenary and 4-ray static discharge.
- **Hard Technical & Theme Gates:**
  - **Zero Allocations & Zero Leaks:** 100-cast stress test confirms `delta === 0` on geometries/textures and `0.0` reset on all lights and post uniforms.
  - **NaN-Safe GLSL:** Guarded `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, and `precision highp float;` across every shader.
  - **Programmer-Office Theme Check:** Yellow wire-crimper clippings, braided Cat6 Ethernet cable + RJ45 wall clamp, serrated white nylon zip tie, carpet-static copper harness arcs, and high-voltage cyan busbar Live Wire read unmistakably as IT infrastructure cabling with zero generic fantasy shapes.
