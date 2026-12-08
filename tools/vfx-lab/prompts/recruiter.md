# Three.js AAA VFX Champion Brief — Recruiter (`recruiter`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Skill Module:** [`src/three/fx/skills/recruiter.js`](../../../src/three/fx/skills/recruiter.js)

---

## 1. Header & Rig Contract

### 1.1 Champion Metadata & Visual Identity

| Field | Authoritative Value (`shared/moba/champions.js` / `src/three/units/champions.js`) |
| --- | --- |
| **ID / Display Name** | `recruiter` — **Recruiter, the Headhunter** |
| **Role / Lane** | Assassin / Jungle |
| **Attack Type / Range** | Melee (`125 px`, `base.as: 0.67`, `base.ms: 350`) |
| **3D Rig Type** | `GLB` (`LOOK.recruiter = ['Skeleton_Rogue', null, null]`), `SIZE_K: [1.0, 0.9]`, `WEAPON_STYLE: 'thrust'` |
| **Office Gear (`look`)** | `outfit: 'suit'`, `hat: 'earpiece'`, `prop: 'briefcase'` |
| **Authoritative Palette** | Primary `#E0447C` (`0xe0447c`, Headhunter Magenta), Dark Suit `#222B3A` (`0x222b3a`), Non-Compete Rose `#FF7896` (`0xff7896`), Poach Coral `#FF9F67` (`0xff9f67`) |
| **Core Kit Mechanic** | **CV Pickup Pipeline (`Cv.js`):** Hitting an enemy champion with a skill drops `1` CV at the victim (`victimGapMs: 2000 ms`), takedowns drop `2` CVs, and `E` Poach drops `2` CVs at launch origin (max `6` live CVs, `r = 50 px`, `ms = 12000 ms`). Walking over own CV collects it (heal + CDR `700 ms` Q/W/E, `350 ms` R; rolling cap `4000 ms / 6000 ms`). Enemy champions stepping on a CV destroy/deny it. `R` Headhunted deals `40%` missing HP execute, resets `E` on kill, and vacuums every CV within `900 px`. |

### 1.2 Unified Bone & Socket Anchor Map

All VFX emitters resolve world coordinates via zero-allocation `k.socketPos(id, socketName, outVec3)` and `k.socketBasis(id, socketName, outPos, outDir)` on the KayKit `Skeleton_Rogue` skeleton (with deterministic facing-offset fallback before GLB load):

| Socket Name | Rig Node Binding (`Skeleton_Rogue`) | Primary VFX Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at local `(0, 0, 0.55)` on `handslot.r` (business-card flick edge) | `AA` razor business-card slash, `Q` Cold Call waveform bolt muzzle |
| `hand_r` | `handslot.r` | Beat 1 dial-tone flick sparks, `R` Headhunted execute offer-stamp cut |
| `hand_l` | `handslot.l` (briefcase grip) | `E` Poach briefcase launch burst & 2-CV origin scatter |
| `chest` | `chest` torso bone | CV vacuum convergence receiver (`take` heal/CDR chime), `E` dash slipstream |
| `head` | `head` bone (corporate earpiece) | `Q` Cold Call earpiece ring ping, reactive Fresnel rim (`k.pulseRim`) |
| `feet` | Ground contact root (`y = 0.04`) | `W` Non-Compete anchor boundary, `E` origin CV drop pads, `R` target crosshair lock |

### 1.3 Gameplay & Sim Event Contract (`src/three/fx/skills/recruiter.js`)

The upgraded `recruiter.js` module exports `{ atk, q, w, e, r }` with `upgraded: true` on every slot so `router.js` suppresses legacy 2D flipbooks (`sprites.js`) and boxy `signature-layers.js` bursts while keeping `telegraph.js` authoritative for gameplay fairness.

| Wire Event (`m.k`) / Tag | Authoritative Payload Fields | Handler Binding & Parity Notes |
| --- | --- | --- |
| `atk` (`a.f`, `a.t`, `a.r: false`) | Caster/target entity IDs | `atk.fire` / `atk.hit`: sleek magenta business-card flick-slash arc + fluttering mini resume scraps. |
| `proj` + `hit` (`slot: 'q'`, `fx: 'coldCall'`) | `sid`, `x`, `y`, `dx`, `dy`, `range: 720`, `speed: 1900`, `width: 56`, `color: 0xe0447c` | `q.cast` + `q.land`: stepped phone-ring waveform bolt; on champ hit, pairs seamlessly with `Cv.js` CV spawn at victim. |
| `circle` + `cc` (`slot: 'w'`, `fx: 'nonCompete'`) | `sid`, `x`, `y`, `r: 170`, `delay: 500`, `color: 0xff7896`; `cc.type: 'root'`, `ms: 1000` | `w.cast` + `w.land`: `500 ms` contract-clause telegraph -> snapping catenary red-tape legal ropes lacing all rooted foes for `1000 ms`. |
| `dash` (`slot: 'e'`, `fx: 'poach'`) | `sid`, `x0`, `y0`, `x1`, `y1`, `color: 0xff9f67` | `e.cast` + `e.land`: `480 px` target lunge (`hitRadius: 65 px`, `stopAtFirst: true`) exploding a sheaf of 24 paper shards at `(x0, y0)` as 2 CVs drop at origin. |
| `tgt` (`slot: 'r'`, `fx: 'headhunted'`) | `sid`, `x0`, `y0`, `x1`, `y1`, `color: 0xe0447c` | `r.cast` + `r.land`: crimson-magenta collapsing crosshair singularity over `enemyChamp` (`range: 480 px`), accelerating all live CVs in `900 px` along inward vacuum arcs into the execute slash + `E` reset glint on kill. |
| `obj` / `objEnd` (`Cv.js` persistent ground CVs) + `kit:cv:<n>` | `oid: 'cv_*'`, `kind: 'cv'`, `sid`, `team`, `x`, `y`, `ms: 12000`; `objEnd.by: 'take' | 'deny' | 'expire'`, `id?` | Upgraded `objects.js` CV dossier prop (hovering gold-edged resume page + `r = 50 px` depth-faded pickup ring): `take` snaps a glowing ribbon to Recruiter's `chest` (heal + CDR glint), `deny` shreds it in grey-red paper scraps at enemy `feet`, `expire` erodes smoothly. |

### 1.4 Architectural Guardrails

- **Selective HDR Bloom:** `UnrealBloomPass` at `threshold: 1.06`, `radius: 0.28`, base `strength: 0.32` (pulsing up to `0.55` on `R` Headhunted execute). Only Hot Core cores/edges (`> 1.05`) bloom; dark wine `#360D20` and suit accents stay razor-sharp with bloom OFF.
- **Depth-Softened Contact Seams:** Ground CV rings, `W` legal-clause borders, and `R` crosshair projection bind `DEPTH_FADE_GLSL` with shared `depthShared` (`uHasDepth = 1.0` desktop, `uHasDepth = 0.0` mobile fallback).
- **Zero-Alloc, NaN-Safe, Deterministic:** Pre-allocated `k.vfxPool` handles and module-level scratch vectors only; guarded `pow(max(0.0001, x), p)` and `normalize(v + vec3(1e-5))`; `k.rng()` exclusively; scrubbable `evaluateAt(t)` timelines.
- **Hard Draw-Call Budget:** Desktop peak delta `<= 45` draw calls (`<= 3` pooled `PointLight`s), Mobile peak delta `<= 20` (`0–1` `PointLight`, `uHasDepth = 0.0`).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact mirror of [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 5, Entry 27 — 5 locked silhouettes):

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `recruiter` AA | Basic Attack (Melee) | `Angular Cone` | Razor magenta business-card flick-slash drawing a sleek corporate-crimson arc from `RightHand` | `#360D20` / `#E0447C` / `#FFE6F0 (2.1x)` | Melee 125 px; socket `RightHand` thrust | 35ms wrist snap; sharp magenta glint; fluttering mini resume scraps |
| `recruiter` Q | Cold Call (`projectile` + CV) | `Stepped Fractal Arcs` | Pulsing magenta-white phone-ring waveform bolt snapping straight forward and popping a glowing floating CV page onto the floor on champ hit | `#380E22` / `#E0447C` / `#FFFFFF (2.5x)` | Range 720 px, speed 1900, width 56 px; drops CV on champ hit | 45ms dial-tone snap; crisp acoustic ring-arc impact + spinning CV pickup drop; fading soundwave ticks |
| `recruiter` W | Non-Compete Clause (`circle`, root) | `Catenary Chains` | Red-tape legal-clause ribbons snapping tight around the target circle after 0.5s, lacing foes in taut magenta-pink contract tethers | `#3B1226` / `#FF7896` / `#FFFFFF (2.6x)` | Range 500 px, radius 170 px, delay 500 ms; root 1000 ms | 75ms fine-print clinch; taut glowing contract ropes wrapping ankles + wax-seal lock flash; snapping red-tape strips |
| `recruiter` E | Poach (`dash`, toTarget + 2 CVs) | `Flocking Swarm` | High-speed magenta briefcase-lunge scattering 2 glowing golden-trimmed CV dossiers at launch origin while slicing into the target | `#381420` / `#FF9F67` / `#FFFFFF (2.7x)` | Range 480 px, hitRadius 65 px, stopAtFirst; drops 2 CVs at origin | 45ms lunge coil; bursting sheaf of 24 fluttering paper shards + crisp arrival stab; hovering origin CV markers |
| `recruiter` R | Headhunted (`target`, execute + CV collect) | `Gravitational Singularity` | Crimson-magenta crosshairs collapsing onto the target while every CV within 900 px accelerates inward along vacuum-arc trails into a fatal offer-stamp execute | `#3D081C` / `#E0447C` / `#FFFFFF (3.2x)` | Range 480 px enemyChamp; execute 40% missing HP; kill resets E; collects all CVs in 900 px | 105ms sniper-offer silence; 3-frame rose-white execute cut + inward spiraling CV storm; drifting gold-edged offer letters |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop

- **Cycle Period:** `1.60 s` sleek assassin idle evaluated via `evaluateAt(t % 1.60)`.
- **Pose & Squash/Stretch:** Agile poised stance with both feet locked at `feet` (`y = 0.04`, zero drift). `chest` shifts subtly (`0.018 m` vertical breath, `1.012 / 0.988` squash-stretch) while `head` scans target sightlines.
- **Prop Follow-Through:** `hand_l` briefcase tilts with a `2-frame` pendulum lag; `hand_r` executes a quick micro-flick of a glowing magenta business-card edge once per cycle (`0.75x` mid-value, no bloom). An earpiece ping LED on `head` blinks softly once per `1.60 s`.

### 3.2 Basic Attack (`AA` — Melee Business-Card Flick-Slash)

- **Topology:** `Angular Cone` (razor-thin 85-degree high-speed diagonal slash).
- **Palette:** Dark `#360D20` / Mid `#E0447C` / Hot Core `#FFE6F0 (2.1x)`.
- **Breakdown (`0.36 s` total):**
  1. **Wind-up (`0–35 ms`):** `k.recoil(sid, 'atk', 0.38)` snaps `hand_r` wrist inward across `chest`; `weapon_tip` flashes a sharp rectangular card-corner glint + `k.pulseRim(sid, 0xe0447c, 0.9, 0.12)`.
  2. **Socket Release & Trail (`35–135 ms`):** Pooled `createArcRibbonGeometry` slices across `125 px` (`1.25 m`) reach with dark wine `#360D20` contrast backing, sleek `#E0447C` corporate-crimson body, and `#FFE6F0 (2.1x)` paper-cut leading edge.
  3. **Hit Impact (`95 ms`):** Crisp sharp magenta glint cross at target `chest`, `5` fluttering miniature resume-paper scraps (`InstancedMesh`) tumbling via `k.rng()`, pooled `PointLight` (`peak 6`, `0.14 s`), and target hit flash.
  4. **Miss / Cancel Path:** Ribbon completes cleanly and erodes in `110 ms` with zero impact sparks, returning smoothly to poised idle.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

### 4.1 `Q` — Cold Call (`projectile` + CV, `Stepped Fractal Arcs`)

- **Authoritative Spec:** `range: 720 px`, `speed: 1900 px/s` (`379 ms` max flight), `width: 56 px`, drops 1 CV on champion hit (`victimGapMs: 2000 ms`), wire `proj` + `hit` + `obj` (`kind: 'cv'`).
- **Beat 1 (Anticipation, `0–45 ms` compressed):** Recruiter taps `head` earpiece and flicks `hand_r` forward (`k.recoil(sid, 'q', 0.4)`); concentric acoustic dial-tone ticks pinch into `weapon_tip`; `k.pulseRim(sid, 0xe0447c, 1.1, 0.2)`.
- **Beat 2 (Telegraph, `0–75 ms`):** Crisp `720 x 56 px` magenta waveform corridor flashes along firing vector via `telegraph.js` + hairline SDF dashed call-trace.
- **Beat 3 (Pre-Impact Hold + Climax, `45 ms` dial-tone snap -> impact `hit` climax):** Launch pops a `45 ms` acoustic compression burst (`#FFFFFF (2.5x)` muzzle bar). On `hit`, a quantized `24 fps` stepped acoustic ring-arc snaps across the target `chest` (`k.bloomPulse(0.42, 0.12)`, `k.light(..., 0xe0447c, 10, 0.22)`). If the victim is an enemy champion, a spinning golden-trimmed CV page ejects `0.9 m` upward and lands cleanly at the `Cv.js` pickup spot (`r = 50 px`).
- **Beat 4 (Sustained Payload, flight + CV ground presence):** High-speed quantized `createLightningStrip` waveform bolt (`24 fps` jagged phone-ring oscilloscope oscillations framed inside the `56 px` width; dark `#380E22` core envelope, `#E0447C` mid wave, `#FFFFFF (2.5x)` crest peaks) streaks downrange trailing rhythmic soundwave ticks. Spawned CV dossier floats `0.28 m` above a depth-softened `50 px` pickup halo (`DEPTH_FADE_GLSL`).
- **Beat 5 (Cooling Aftermath, `280 ms` after impact / max range):** Waveform bolt breaks into fading vertical equalizer bars that erode to `0.0` alpha; light decays cleanly to `0.0`.
- **Test Scene Setup:** Place 1 enemy champion dummy at `440 px` and 1 minion dummy at `440 px` on an adjacent lane. Verify champion hit spawns a live CV dossier (`kit:cv:1`) with `50 px` pickup ring, whereas minion hit deals impact arc with zero CV drop. Also verify walking Recruiter over the CV triggers `take` heal/CDR ribbon, while walking an enemy dummy over it triggers `deny` shred.

### 4.2 `W` — Non-Compete Clause (`circle`, root, `Catenary Chains`)

- **Authoritative Spec:** `range: 500 px`, `radius: 170 px` (`1.7 m`), `delay: 500 ms`, `root: 1000 ms`, wire `circle` (`fx: 'nonCompete'`) + `cc` (`type: 'root'`).
- **Beat 1 (Anticipation, `0–150 ms`):** Recruiter snaps `hand_l` briefcase open and flings a red-tape contract scroll toward target coordinates (`k.recoil(sid, 'w', 0.45)`); `k.pulseRim(sid, 0xff7896, 1.15, 0.3)`.
- **Beat 2 (Telegraph, `0–425 ms`):** Authoritative `telegraph.js` draws the exact `170 px` (`1.7 m`) circle, framed by an authored SDF fine-print clause ring (`createSdfSigilMaterial`) displaying crisp paragraph-symbol perimeter ticks and 6 outer red-tape anchor pins.
- **Beat 3 (Pre-Impact Hold + Climax, `425–500 ms` hold -> `500 ms` clinch):** `75 ms` fine-print clinch where the 6 perimeter anchor pins pull `10%` inward and alpha dips (`holdDip`), then snap taut at exact `t = 500 ms`: `#FFFFFF (2.6x)` central wax-seal lock flash, `k.impactPost` crisp radial ring pulse, `k.bloomPulse(0.46, 0.16)`, `k.light(..., 0xff7896, 13, 0.30)`.
- **Beat 4 (Sustained Payload, `500–1500 ms` matching `1000 ms` root):** Taut catenary red-tape legal-clause ribbons (`#3B1226` dark backing, `#FF7896` satin ribbon shader with scrolling clause dashes, `#FFFFFF` seal highlights, `DEPTH_FADE_GLSL` floor contact seam) lace across the `1.7 m` circle and coil tightly around the ankles (`feet`) of every rooted enemy, pinning them with a glowing magenta wax-seal emblem for `1000 ms`.
- **Beat 5 (Cooling Aftermath, `1500–2050 ms`):** Rooted ribbons snap free with recoil whip-back, curling into shredded red-tape strips that dissolve via thresholded alpha erosion; floor wax-seal cools to `#3B1226` and fades; light returns to `0.0`.
- **Test Scene Setup:** Place 2 enemy dummies inside `170 px` (1 stationary, 1 attempting to walk out at `t = 0.45 s`) and 1 dummy `25 px` outside. Verify exact `500 ms` detonation timestamp, `1000 ms` ankle tether lock on inside targets, and clean escape when target crosses outside `170 px` before `500 ms`.

### 4.3 `E` — Poach (`dash`, toTarget + 2 CVs, `Flocking Swarm`)

- **Authoritative Spec:** `range: 480 px`, `toTarget: true`, `hitRadius: 65 px`, `stopAtFirst: true`, `cvDrop: { n: 2, at: 'origin' }`, wire `dash` (`fx: 'poach'`) + 2x `obj` (`kind: 'cv'`).
- **Beat 1 (Anticipation, `0–45 ms` compressed):** Recruiter coils low with `hand_l` briefcase swung back (`k.recoil(sid, 'e', 0.6)`); coral-magenta draft lines compress around `feet`; `k.pulseRim(sid, 0xff9f67, 1.3, 0.25)`.
- **Beat 2 (Telegraph, `0–45 ms`):** Sleek `480 x 130 px` (`2 * hitRadius 65 px`) coral-magenta lunge corridor flashes along `(x0, y0) -> (x1, y1)` via `telegraph.js`.
- **Beat 3 (Pre-Impact Hold + Climax, `0–45 ms` hold -> launch & arrival stab):** `45 ms` lunge coil snap triggers a twin climax: at `(x0, y0)`, the briefcase snaps open to eject a bursting sheaf of `24` instanced fluttering paper shards + `2` golden-trimmed CV dossiers settling onto the origin floor (`36 px` offset per `Cv.js`); at `(x1, y1)`, Recruiter lands a razor `#FFFFFF (2.7x)` arrival stab flash (`k.bloomPulse(0.46, 0.15)`, `k.light(..., 0xff9f67, 12, 0.25)`).
- **Beat 4 (Sustained Payload, `45–420 ms` + persistent origin CVs):** Single `InstancedMesh` flocking swarm of `24` curled resume sheets (`#381420` dark underside, `#FF9F67` warm coral tint, `#FFFFFF` bright fold crease) sweeps along a curled spline slipstream from `(x0, y0)` into `(x1, y1)` around Recruiter's lunge silhouette, backed by a dynamic `createRibbonTrail` from `hand_l`. The 2 dropped origin CVs remain live for `12000 ms` (until collected, denied, or capped at `6`).
- **Beat 5 (Cooling Aftermath, `420–880 ms`):** Trailing paper swarm loses lift, drifts downward with seeded `k.rng()` flutter, and erodes smoothly; arrival stab sparks fade; light decays to `0.0`.
- **Test Scene Setup:** Place target dummy at `420 px` and a blocking front dummy at `220 px` along the same line. Run two passes: (A) Direct path -> verify arrival stab at `420 px` and 2 live CVs dropped at origin `(x0, y0)`. (B) Blocked path -> verify `stopAtFirst` halts dash at `220 px` front dummy while still dropping both CVs at `(x0, y0)`.

### 4.4 `R` — Headhunted (`target`, execute + CV collect, `Gravitational Singularity`)

- **Authoritative Spec:** `range: 480 px` (`enemyChamp`), `execute: 40% missingHpPct`, `killRefund: 100% slot 'e'`, `cvCollect: { radius: 900 }`, wire `tgt` (`fx: 'headhunted'`) + batch `objEnd` (`by: 'take'`) on all CVs in `900 px`.
- **Beat 1 (Anticipation, `0–105 ms`):** Recruiter locks `head` sightline onto the target champion and raises `hand_r` offer-stamp blade (`k.recoil(sid, 'r', 0.85)`); dark crimson-magenta sniper crosshairs frame the target (`chest`) while a dark void aperture contracts over the target; `k.pulseRim(sid, 0xe0447c, 1.6, 0.45)`. Every live CV within `900 px` lifts `0.6 m` off the ground and tilts toward Recruiter.
- **Beat 2 (Telegraph, `0–105 ms`):** Sharp crimson-magenta target lock reticle (`1.2 m` radius) + four converging corner brackets tighten around target `feet` and `chest`, paired with a faint `900 px` CV-collection radar sweep ring around Recruiter.
- **Beat 3 (Pre-Impact Hold + Climax, `0–105 ms` hold -> `105 ms` execute cut):** Full `105 ms` sniper-offer silence (`holdDip` dims outer brackets while central void aperture pinches to a pinpoint), followed by a blistering 3-frame `#FFFFFF (3.2x)` rose-white diagonal execute cut across the target: `k.impactPost` radial Einstein-ring lensing pulse + 2-frame high-contrast rose-black impact accent (off under `reducedMotion`), `k.bloomPulse(0.55, 0.28)`, `k.light(..., 0xe0447c, 18, 0.42)`, `k.shake(0.20)`. On kill (`killRefund` on `E`), a crisp golden `"HIRED / E-RESET"` ring flashes around Recruiter's `hand_l` briefcase.
- **Beat 4 (Sustained Payload, `105–760 ms`):** Collapsing gravitational singularity core (`#3D081C` pitch-wine void sphere surrounded by a tilted `#E0447C` / `#FFFFFF` crosshair photon ring with `DEPTH_FADE_GLSL` floor shadow) implodes on the target while every collected CV within `900 px` whips inward along bright magenta-gold curved `createRibbonTrail` vacuum arcs into Recruiter's `chest` (each arrival popping a clean heal + CDR chime glint).
- **Beat 5 (Cooling Aftermath, `760–1450 ms`):** Singularity photon ring erodes outward via curl-flowmap alpha dissolve; `16` gold-edged offer letters drift gently downward from the execute slice and vanish; scorch crosshair cools to `#3D081C` and disappears; `PointLight` decays to `0.0`.
- **Test Scene Setup:** Pre-drop `4` CVs around the arena (`3` inside `900 px` at `250 px`, `550 px`, `840 px`, and `1` outside at `980 px`). Place target champion dummy at `420 px` at `25% HP` (execute kill) for Pass A, and at `85% HP` (non-lethal) for Pass B. Verify Pass A vacuums ONLY the 3 CVs inside `900 px`, fires full execute climax + `E` reset glint; verify Pass B runs full execute VFX + CV vacuum without false `E` reset cue.

---

## 5. Combo, Stance & State-Transition Verification Flow

Run this end-to-end deterministic assassin pipeline script (`seed(42)`) in the VFX Practice Ground:

1. **Cold Call Opener (`t = 0.0–0.8 s`):** Fire `Q` Cold Call at enemy champion dummy (`520 px`). Verify stepped waveform bolt impact and first live CV dossier (`kit:cv:1`) dropping at victim coordinates.
2. **Contract Trap & Gap Close (`t = 0.8–1.9 s`):** Place `W` Non-Compete Clause (`170 px`, `500 ms` delay) on the dummy -> cast `E` Poach (`480 px` target lunge) into the rooted target as `W` clinches (`t = 1.3 s`). Verify 2 additional CVs drop at launch origin (`kit:cv:3`), `24`-sheet paper swarm sweeps cleanly into target, and `W` catenary ankle ropes hold for `1000 ms`.
3. **Melee Weave & Enemy Deny Test (`t = 1.9–2.8 s`):** Land 2 `AA` business-card slashes while a second enemy dummy walks over 1 of the origin CVs (`t = 2.4 s`). Verify `{ k: 'objEnd', by: 'deny' }` shreds that CV in grey-red paper scraps (`kit:cv:2`) without healing Recruiter.
4. **Execute & Pipeline Vacuum (`t = 2.8–4.5 s`):** Cast `R` Headhunted on the low-HP primary dummy (`40%` missing HP execute). Verify `105 ms` sniper hold, 3-frame rose-white execute slash, inward vacuum trails from all remaining live CVs within `900 px` (`by: 'take'`), `E` reset briefcase flash on kill, and `2` fresh takedown CVs spawning at the defeated dummy's position.
5. **Reset Chain Out (`t = 4.5–5.5 s`):** Immediately cast reset `E` Poach onto the second dummy to confirm full multi-kill mobility loop with zero leaked trails or orphaned CV objects.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Practice Ground Controls & Deterministic Runtime Hooks

- **Layer Isolation Toggles:** Individual switches for `Pose / Recoil`, `Telegraph (telegraph.js)`, `Core 3D Mesh (Waveform / Ropes / Singularity / CVs)`, `Paper Swarm & Vacuum Trails`, `Depth Seam (DEPTH_FADE_GLSL)`, and `Optical Post (ImpactPostPass + Bloom)`.
- **Timeline & Determinism API (`window.__three.fxDebug`):**
  - `evaluateAt(t)`: Frame-accurate parametric scrubbing (`0.25x–2.0x` and `1/60 s` steps) including synchronized CV vacuum arrival timestamps.
  - `seed(n)`: Deterministic `createSeededRng(n)` for `24 fps` waveform jitter, paper flutter, and offer-letter drift (`Math.random()` strictly banned).
  - `setPausedForScreenshot(true)`: Freezes `dt = 0` while keeping `depthTarget` and `EffectComposer` active for Beat 3a/3b HDR verification.
  - `setBloomEnabled(bool)`: Live toggle verifying crisp dark-wine to magenta silhouette contrast when bloom is OFF.
  - `setReducedMotion(true)`: Clamps `uImpactFrame = 0`, zeroes `k.shake`, disables Einstein-ring lensing distortion while preserving all 3D silhouettes, telegraphs, CV trails, and color fades.

### 6.2 Quality Tier Fallbacks & Budget Gate

| Check | Desktop (`high`) | Mobile (`med`) | Low-End (`low`) |
| --- | --- | --- | --- |
| Peak VFX draw call delta | `<= 45` | `<= 20` | `<= 12` |
| Depth soft-fade (`DEPTH_FADE_GLSL`) | Enabled (`uHasDepth = 1.0`) | Fallback (`uHasDepth = 0.0`) | Fallback (`uHasDepth = 0.0`) |
| `E` Paper swarm / `R` Offer letters | `24` sheets / `16` letters | `14` sheets / `10` letters | `8` sheets / `6` letters |
| Optical `ImpactPostPass` | Full lensing + shockwave + impact accent | Lite shockwave + color wash only | Bypassed |
| Pooled `PointLight`s | `<= 3` (`0.0` at rest) | `<= 1` (`0.0` at rest) | `0` |

### 6.3 Acceptance Gate Checklist

- [ ] All 5 locked silhouettes (`AA`, `Q`, `W`, `E`, `R`) plus persistent CV pickups match [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) with zero generic glowing circles.
- [ ] Every skill follows the 5-beat timing curve (`105 ms` sniper hold on `R`, `75 ms` clinch hold on `W`, `45 ms` compressed holds on `Q`/`E`) with selective HDR bloom (`threshold: 1.06`) on Hot Cores only.
- [ ] Zero per-frame allocations (`new THREE.*`), zero `Math.random()`, zero `NaN` GLSL operations, and verified `dispose()` cleanup.
- [ ] Authoritative `telegraph.js` hitboxes (`720x56`, `r170`, `480/r65`, `480` + `r900` CV radius, `r50` CV pickup) match visual boundaries with `0 px` drift.
- [ ] Programmer-office headhunter theme reads unmistakably: razor business-card slashes, Cold Call phone-ring waveforms, red-tape Non-Compete ropes, briefcase Poach paper burst, floating CV dossiers, and Headhunted offer-letter execute.
