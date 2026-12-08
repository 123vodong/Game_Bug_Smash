# Three.js AAA VFX Champion Brief — Ticket (`ticket`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
- **Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 6, Entry #35)
- **Target Implementation Module:** [`src/three/fx/skills/ticket.js`](../../../src/three/fx/skills/ticket.js)

---

## 1. Header & Rig Contract

### 1.1 Champion Metadata & Authoritative Palette

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| `id` / `name` / `title` | `ticket` / **Ticket** / *the IT Helpdesk* |
| `role` / `lane` | `Catcher` / `support` |
| `attackType` / `atkRange` | `ranged` / `460 px` (`4.6 u` at `S = 0.01`) |
| Primary / Secondary Palette | `#4FC3F7` (`0x4fc3f7`) / `#2D3336` (`0x2d3336`); W `#B2EBF2` (`0xb2ebf2`), E `#FFD23F` (`0xffd23f`), R `#FF3B3B` (`0xff3b3b`) |
| Character Look (`look`) | `outfit: 'polo'`, `hat: 'headset'`, `prop: 'lanyard'` |
| 3D Rig (`LOOK.ticket`) | `ProcRig` (`'P:robot:dome'`, `null`, `null`), `SIZE_K: [1.0, 0.95]`, `WEAPON_STYLE: 'channel'` |

### 1.2 Unified Bone & Socket Anchor Map (`src/three/units/proc.js` + `champions.js`)

All anchors resolve via zero-allocation `k.socketPos(id, socketName, outVec3)` and `k.socketBasis(id, socketName, outPos, outDir)`:

| Logical Socket | Rig Node (`ProcRig P:robot:dome`) | VFX Role |
| --- | --- | --- |
| `weapon_tip` | Child of right-hand lanyard/handset prop (or `handslot.r` local `(0, 0, 0.48)`) | AA ticket-stub dart launch, Q coiled telephone-cord grapple origin, W Knowledge Base wiki-spline emitter |
| `hand_r` (`RightHand`) | `armR` -> `handslot.r` | Beat 1 punch-card flick and Q cord-winch recoil |
| `hand_l` (`LeftHand`) | `armL` -> `handslot.l` (`(0, -0.55, 0.05)`) | E Raise Ticket stamp drop and R P1 alarm trigger |
| `chest` (`Chest`) | `torso` / `chest` | W tether origin anchor and Q pull destination pivot |
| `head` | `head` (dome visor + headset) | R P1 siren beacon pulse and CC crown |
| `feet` (`Ground`) | `root` (`y = 0.04`) | Ground-pinned idle anchor, E golden ticket beacon placement base |

### 1.3 Gameplay & Sim Event Contract (`src/three/fx/skills/ticket.js`)

Every slot in `src/three/fx/skills/ticket.js` sets `upgraded: true` so `router.js` suppresses legacy 2D flipbooks and `signature-layers.js` clutter while preserving `telegraph.js` and upgrading persistent `objects.js` beacons/tethers.

| Slot | Wire Events (`m.k`) & Real Payload Fields | Existing Handler Hook |
| --- | --- | --- |
| `atk` | `atk`: `{ f, t, r: 1 }` (ranged `460 px`; hitting an `open`-marked enemy champion shaves `0.5 s` off Q CD) | `atk.fire(k, a, fromPos, toPos)`, `atk.hit(k, a, hitPos)` |
| `q` | `proj`: `{ k: 'proj', sid, slot: 'q', x, y, dx, dy, speed: 1750, range: 900, width: 70, color: 0x4fc3f7 }`; `hit` / `land(k, m, x, y)`; `knock`: pull `520 px`; `cc`: `{ type: 'silence', ms: 700 }`; applies `open` mark (`4000 ms`, max 1) | `q.cast(k, m)`, `q.land(k, m, x, y)` |
| `w` | `tether`: `{ k: 'tether', tid, sid, to, ms: 5000, color: 0xb2ebf2 }` (`range: 600`, `breakRange: 850`, `tickMs: 500`; ally heal + `1500 ms` shield + `+10% MS`, recast ends); `tetherEnd`: `{ k: 'tetherEnd', tid }` | `w.cast(k, m)` + `objects.js` tether upgrade |
| `e` | `obj`: `{ k: 'obj', oid, sid, slot: 'e', kind: 'ticket', x, y, r: 70, ms: 9000, color: 0xffd23f }` (`armMs: 300`, `useRange: 1500`, `windupMs: 700`, `pullSpeed: 2200`, `maxUses: 1`, `closeBy: 'enemy'`, `arriveShieldMs: 3000`); `ticketUse`: `{ k: 'ticketUse', oid, id, stage: 'wind'|'go'|'closed', x0, y0, x1, y1, ms }`; `objEnd` | `e.cast(k, m)` + statusFx parity for `ticketUse` |
| `r` | `circle`: `{ k: 'circle', sid, slot: 'r', x, y, r: 330, inner: 110, delay: 650, color: 0xff3b3b }` (`range: 800`); `cc`: `{ type: 'root', ms: 1000 }`; resets E on cast | `r.cast(k, m)`, `r.land(k, m, x, y)` |

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Only `Hot Core (> 1.05)` triggers selective bloom (`threshold: 1.06`).

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `ticket` AA | Basic Attack (Ranged) | `Linear Rail` | Crisp sky-cyan helpdesk ticket-stub dart with perforated tear-edges zipped from `RightHand` | `#0B2838` / `#4FC3F7` / `#E6FAFF (2.0x)` | Ranged 460 px; socket `RightHand` -> target | 30ms ticket punch; clean sky-blue pop; tiny paper-chad bits |
| `ticket` Q | Escalate (`projectile`, pull) | `Catenary Chains` | Coiled cyan-white helpdesk telephone-cord grapple with a glowing P1 escalation-tag clasp that yanks and silences the first enemy hit | `#0A2638` / `#4FC3F7` / `#FFFFFF (2.7x)` | Range 900 px, speed 1750, width 70 px; pull 520 px; silence 700 ms; Open mark 4000 ms | 55ms hold-music snap; taut spiral telephone-cord yank + silence flash + hovering Open ticket; recoiling coil sparks |
| `ticket` W | Knowledge Base (`tether`, ally) | `Spline Tendrils` | Floating stream of glowing periwinkle wiki-article pages and curved hyperlinked beam ribbons flowing smoothly from Ticket to ally | `#1E1B3B` / `#B2EBF2` / `#FFFFFF (2.4x)` | Range 600 px, break 850 px, 5000 ms, tick 500 ms; ally heal + shield + +10% MS | 45ms KB link open; braided curved hyperlink splines + rhythmic 500ms shield sheen; clean page-close dissolve |
| `ticket` E | Raise Ticket (`place`, ally pull) | `Catenary Chains` | Hovering golden priority-ticket beacon casting an interactive 1500 px rescue zip-line catenary when clicked by an ally to reel them to safety | `#362A08` / `#FFD23F` / `#FFFFFF (2.7x)` | Place at self, r 70 px, 9000 ms, arm 300 ms, useRange 1500 px, windup 700 ms, pullSpeed 2200; arrival shield 3000 ms | 70ms ally-click zip windup; taut golden rescue zip-line + arrival shield burst; perforated ticket stub tear |
| `ticket` R | Major Incident (`circle`, ring) | `Catenary Chains` | Colossal crimson P1 siren-ring of chained steel server-cables slamming down in a hollow annulus (110-330 px, safe eye in center) to root foes | `#3D0A0E` / `#FF3E3B` / `#FFFFFF (3.1x)` | Range 800 px, radius 330 px, inner 110 px, delay 650 ms; root 1000 ms; resets E | 95ms P1 siren swell; 3-frame red-white annular chain lock + safe-center shadow contrast; sparking severed cables |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop
- **Cycle Period:** `1.8 s` seamless loop (`evaluateAt(t % 1.8)`).
- **Foot Lock:** `feet` socket remains planted at `y = 0.04` with zero horizontal drift.
- **Body Motion:** Steady robotic-dome bob (`scale.y` `0.985 -> 1.015`), headset mic boom nodding gently (`+/- 4 deg`) while `hand_r` taps a phantom helpdesk queue clicker.
- **Prop Follow-Through:** Lanyard ID badge sways `2 frames` (`33 ms`) behind torso movement; dome visor displays a calm non-blooming `#4FC3F7` (`emissive <= 0.85`) status bar.

### 3.2 Basic Attack (`AA`) — Perforated Ticket-Stub Dart (`Linear Rail`)
- **Topology & Silhouette:** Rigid rectangular perforated helpdesk ticket stub (`#0B2838` punched-hole edge shadow, `#4FC3F7` cyan paper body, `#E6FAFF (2.0x)` leading tear-strip) streaking cleanly along a `Linear Rail` from `weapon_tip` across `460 px` (`speed: 1600 px/s`).
- **Wind-up (`0 -> 30 ms`):** Crisp `30 ms` hole-punch flick (`triggerCastRecoil(sid, 'atk', 0.35)`).
- **Hit Impact:** Clean sky-blue pop + `5` seeded square paper-chad flecks (`InstancedMesh`). When striking an enemy marked `open` by Q, emit a subtle `#E6FAFF` CD-shave return spark flying back to Ticket's `hand_r` (`-0.5 s` Q CD visual confirmation).
- **Miss / Target Death Path:** Ticket stub reaches last known point and flutters away into 2 dim chads with zero hit flash.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

### 4.1 Q — Escalate (`Catenary Chains`, Coiled Telephone-Cord Pull + Silence + Mark)
- **Authoritative Anchor:** `range: 900 px`, `speed: 1750 px/s` (`flight <= 514 ms`), `width: 70 px`; pulls first enemy hit `520 px` toward Ticket, silences `700 ms`, applies `open` mark (`4000 ms`, max 1).
- **Beat 1 — Anticipation (`0 -> 55 ms`):** Ticket whips the coiled headset handset back (`55 ms` hold-music snap, `triggerCastRecoil(sid, 'q', 0.5)`), charging a glowing P1 escalation clasp at `weapon_tip` with `pulseRim(sid, 0x4fc3f7, 1.3, 0.22)`.
- **Beat 2 — Telegraph (`0 -> 90 ms`):** Authoritative `telegraph.js` corridor (`900 x 70 px`) lined with subtle coiled-cord wave ticks along its outer bounds.
- **Beat 3 — Pre-Impact Hold + Climax (Impact Frame `t_hit`):** On contact, a `55 ms` cord-tension lock freezes the clasp onto target `chest` (`holdDip`), then detonates into a 2-frame `#FFFFFF (2.7x)` silence flash + crossed-headset mute ring, `bloomPulse(0.48, 0.18)`, `impactPost` radial shockwave (`strength: 0.30`), `shake(0.08)`, and pooled `PointLight` (`#4FC3F7`, `peak: 12`, `dur: 0.25 s`).
- **Beat 4 — Sustained Payload (Flight, `520 px` Pull & `4000 ms` Open Mark):**
  - *Coiled Cord:* Dynamic helical catenary cord (`createBeamHelixGeometry` / instanced coil segments, `#0A2638` shadow troughs, `#4FC3F7` cyan jacket, `#FFFFFF (2.7x)` tension ridge) unspooling from `weapon_tip` during flight and snapping taut during the `520 px` pull.
  - *Open Ticket Mark (`4000 ms`):* Hovering glowing cyan "OPEN" ticket-tag badge rotates `0.45 u` above the pulled target's `head`, flashing briefly each time Ticket lands an AA (`-0.5 s` Q CD).
- **Beat 5 — Cooling Aftermath (`t_pullEnd -> +450 ms`):** Coiled cord retracts back to `hand_r`, shedding `10` seeded cyan-white recoiling sparks as `PointLight` fades to `0.0`. On miss at `900 px`, the cord goes slack and reels back quietly with zero shockwave.
- **Test Scene Setup:** Place Enemy Dummy A at `680 px` (hit -> verify taut helical cord, `520 px` pull stop short of Ticket, `700 ms` silence, `4000 ms` Open mark, plus AA CD-shave ping) and Dummy B offset outside lane (miss -> verify slack recoil at `900 px`).

### 4.2 W — Knowledge Base (`Spline Tendrils`, Ally Remote-Session Tether)
- **Authoritative Anchor:** Target ally within `600 px`; `breakRange: 850 px`, `durationMs: 5000 ms`, `tickMs: 500 ms` (heal + `1500 ms` shield + `+10% MS`); recast ends early.
- **Beat 1 — Anticipation (`0 -> 45 ms`):** Ticket opens a holographic wiki index at `weapon_tip` (`45 ms` KB link open), sending an initial `#B2EBF2` handshake ping toward the ally with `pulseRim(sid, 0xb2ebf2, 1.0, 0.20)`.
- **Beat 2 — Telegraph (`0 -> 45 ms`):** Subtle curved hyperlink preview vector bridges Ticket `chest` to ally `chest`, turning crisp amber-red if distance approaches `>= 750 px` (warning before `850 px` break).
- **Beat 3 — Pre-Impact Hold + Climax (`45 ms` handshake -> lock-in):** Clean 2-frame `#FFFFFF (2.4x)` page-open flash at both `chest` sockets, `bloomPulse(0.38, 0.16)`, and pooled `PointLight` (`#B2EBF2`, `peak: 8`, `dur: 0.20 s`).
- **Beat 4 — Sustained Payload (`0.05 -> 5.00 s`):**
  - *Braided Hyperlink Splines:* Twin curved `createRibbonTrail` / progressive spline tendrils (`#1E1B3B` dark contrast border, `#B2EBF2` periwinkle-cyan ribbon, `#FFFFFF (2.4x)` data packets) arching gracefully between Ticket and ally without clipping through terrain.
  - *Floating Wiki Pages:* `8` instanced miniature beveled translucent wiki-article cards glide along the spline from Ticket to ally; every `500 ms` tick pulses a `#FFFFFF` shield-sheen ripple across the ally's `chest`.
- **Beat 5 — Cooling Aftermath (`tetherEnd` -> `+380 ms`):** On expiry, recast, or `> 850 px` break, wiki cards fold shut and erode cleanly along the spline into `8` seeded periwinkle motes; `PointLight` decays to `0.0`.
- **Test Scene Setup:** Tether Ally A at `450 px`; verify 10 rhythmic `500 ms` heal/shield pulses over `5000 ms`, then run a second pass where Ally A walks past `850 px` (verify distance-warning tint at `750-850 px` and clean snap-off at `850 px`), and a third pass with early W recast.

### 4.3 E — Raise Ticket (`Catenary Chains`, Interactive Rescue Beacon & Zip-Line)
- **Authoritative Anchor:** Placed at Ticket's position (`r: 70 px`, `ms: 9000 ms`, `armMs: 300 ms`, `maxActive: 1`, `maxUses: 1`, `useRange: 1500 px`, `windupMs: 700 ms`, `pullSpeed: 2200 px/s`, `arriveShieldMs: 3000 ms`; enemies close it by stepping inside `70 px`).
- **Beat 1 — Anticipation (`0 -> 50 ms`):** Ticket stamps a golden priority slip downward at `feet` (`triggerCastRecoil(sid, 'e', 0.4)`), illuminating a crisp `#FFD23F` placement bezel during the `300 ms` arm window.
- **Beat 2 — Telegraph (`0 -> 300 ms` arm; `700 ms` `ticketUse stage: 'wind'`):**
  - *Placement:* Authoritative `telegraph.js` `70 px` interaction circle at beacon plus faint golden `1500 px` rescue-range indicator visible to allies.
  - *Ally Click Wind-up (`stage: 'wind'`, `700 ms`):* Crisp golden countdown ring contracts around the clicking ally (`x0, y0`) while a shimmering preview zip-line locks onto the beacon (`x1, y1`), compressing sharply in the final `70 ms` (`70 ms` ally-click zip windup).
- **Beat 3 — Pre-Impact Hold + Climax (`stage: 'go'` launch & arrival):** After the `70 ms` pre-launch hold at `t = 700 ms`, a 2-frame `#FFFFFF (2.7x)` harness clip-in flash fires at the ally, launching them at `2200 px/s`; arriving at the beacon triggers a warm golden arrival-shield burst (`bloomPulse(0.48, 0.20)`, `impactPost` radial shock `0.26`, pooled `PointLight` `#FFD23F`, `peak: 12`, `dur: 0.28 s`).
- **Beat 4 — Sustained Payload (Beacon `9000 ms` + Zip-Line + `3000 ms` Arrival Shield):**
  - *Golden Ticket Beacon:* Hovering beveled 3D golden priority ticket slab (`#362A08` dark edge, `#FFD23F` gold body, `#FFFFFF (2.7x)` perforated stub top) rotating above a `DEPTH_FADE_GLSL` glowing floor pad.
  - *Rescue Zip-Line (`stage: 'go'`):* Taut segmented golden catenary zip-cable spanning up to `1500 px` with sliding pulley spark trail and a crisp `3000 ms` golden geodesic shield on the rescued ally upon arrival.
- **Beat 5 — Cooling Aftermath (`stage: 'closed'` / `objEnd` -> `+450 ms`):**
  - *Used:* Ticket stub cleanly tears along its perforation line into two drifting golden halves and `10` sparkles.
  - *Enemy Closed (`stage: 'closed'`):* Sharp red-stamped "CLOSED — WON'T FIX" crunch breaks the beacon into dark `#362A08` scraps with zero shield burst.
- **Test Scene Setup:** Place E at Spawn A. Run 3 passes: (1) Ally A `1100 px` away triggers `ticketUse` (`wind` `700 ms` -> `go` zip-line -> `3000 ms` arrival shield); (2) Enemy Dummy B steps onto `70 px` beacon (`stage: 'closed'`); (3) Full `9000 ms` expiry.

### 4.4 R — Major Incident (`Catenary Chains`, Hollow Annular P1 Ring + Root + E Reset)
- **Authoritative Anchor:** Aimed up to `800 px`; hollow annulus outer `radius: 330 px`, safe inner `radius: 110 px`, `delay: 650 ms`; roots enemies inside `110..330 px` for `1000 ms`; immediately resets E cooldown.
- **Beat 1 — Anticipation (`0 -> 180 ms`):** Ticket slams both hands onto an emergency red P1 escalation button at `chest` (`triggerCastRecoil(sid, 'r', 0.65)`), flashing a rotating crimson strobe off the dome `head` and sending a bright golden cooldown-reset glint into `hand_l` (signaling E reset).
- **Beat 2 — Telegraph (`0 -> 555 ms`):** Authoritative `telegraph.js` dual-circle annulus strictly demarcating outer `330 px` (`3.3 u`) danger border AND inner `110 px` (`1.1 u`) **safe eye** (dark muted interior so counterplay safe-zone is unmistakably legible), with sweeping P1 warning bars along the `110..330 px` ring.
- **Beat 3 — Pre-Impact Hold + Climax (`555 -> 650 ms` hold -> `t = 650 ms`):** A `95 ms` P1 siren swell pulls overhead chained server-cables taut above the `110..330 px` ring (`holdDip`), then slams downward at exact `t = 650 ms` with a 3-frame `#FFFFFF (3.1x)` / `#FF3E3B` annular lock impact frame (clamped under `reducedMotion`), `bloomPulse(0.55, 0.26)`, `impactPost` ring-shockwave + subtle crimson edge wash (`strength: 0.46`), `shake(0.16)`, and pooled `PointLight` (`#FF3E3B`, `peak: 16`, `dur: 0.36 s`).
- **Beat 4 — Sustained Payload (`0.65 -> 1.65 s`, Matching `1000 ms` Root):**
  - *Chained Cable Annulus:* Interlocking 3D heavy crimson-and-steel server-cable catenary wall + chained floor shackles strictly occupying `1.1 u -> 3.3 u` (`#3D0A0E` dark steel jacket, `#FF3E3B` siren-red conduit glow, `#FFFFFF (3.1x)` lock rivets), grounded with `DEPTH_FADE_GLSL` floor contact seam while keeping the `0 -> 1.1 u` center eye starkly shadowed and clear.
  - *Root Shackles (`1000 ms`):* Rooted enemies in the annulus are bound by glowing red catenary cable loops tethered to floor bollards.
- **Beat 5 — Cooling Aftermath (`1.65 -> 2.40 s`):** Chained cable segments sever with `20` seeded sparking red-white wire bursts; scorched annular floor mark erodes cleanly via flowmap dissolve while `PointLight` and `ImpactPostPass` return to `0.0`.
- **Test Scene Setup:** Place Dummy A at `60 px` from center (inside `110 px` safe eye -> ZERO damage/root), Dummy B at `220 px` from center (inside `110..330 px` annulus -> hit + `1000 ms` cable root), and Dummy C at `380 px` (outside `330 px` -> untouched). Verify `650 ms` delay and E cooldown-reset flash on Ticket.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute the following scripted catcher-support sequence (`seed(42)`):
1. **Safety Line Setup (`t = 0.0 s`):** Drop **E (Raise Ticket)** at backline Spawn A -> verify `300 ms` arming and hovering golden priority ticket beacon.
2. **Pick & Pull (`t = 0.8 s`):** Fire **Q (Escalate)** onto Dummy B (`650 px`) -> verify coiled cyan telephone cord, `520 px` pull, `700 ms` silence, and `open` mark, followed immediately by two **AA** ticket-stub darts confirming `-0.5 s` Q CD sparks.
3. **P1 Annular Lockdown + Reset (`t = 1.6 -> 3.2 s`):** Cast **R (Major Incident)** centered so Dummy B lies in the `110..330 px` danger annulus and Dummy A stands inside the `110 px` safe eye -> verify `650 ms` telegraph, `95 ms` siren swell, hollow annular cable slam, `1000 ms` root on Dummy B only, and E reset cue.
4. **Ally Rescue & Sustain (`t = 2.6 -> 7.6 s`):** Ally A triggers `ticketUse` on the backline E beacon (`700 ms` windup -> `2200 px/s` golden zip-line -> `3000 ms` shield), then Ticket links **W (Knowledge Base)** to Ally A -> verify braided wiki-page splines and `500 ms` heal/shield pulses.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

- **Layer Isolation Toggles:** Toggle `pose`, `telegraph` (including explicit R inner `110 px` safe-eye border), `coreMesh` (coiled cord, wiki splines, golden ticket zip-line, hollow annular cable ring), `secondaryFX` (paper chads, recoiling sparks, severed wire embers), and `opticalPost` independently.
- **Timeline & Determinism Controls:**
  - `evaluateAt(t)` scrubbable across `0.25x - 2.0x` and `1/60 s` single-frame stepping; all sparks and wiki-card phases driven by `createSeededRng(seed)` (**zero `Math.random()`**).
  - `setPausedForScreenshot(true)` freezes timeline while keeping `depthTarget` and `EffectComposer` active for Beat 3a/3b and safe-eye inspection.
  - `setBloomEnabled(true/false)` confirms crisp dark-steel/cyan/gold/crimson silhouettes with bloom off and core-only selective bloom (`threshold: 1.06`) when enabled.
  - `setReducedMotion(true)` clamps R's 3-frame impact flash (`uImpactFrame = 0`) and camera shake while preserving safe-eye contrast, catenary cables, and all 3D geometry.
- **Quality Tier Fallbacks & Budgets:**
  - **Desktop (`high`):** `uHasDepth = 1.0`, full `ImpactPostPass`, `<= 3` lights, draw-call delta `<= 45`.
  - **Mobile (`med`):** `uHasDepth = 0.0` (analytical ground fade on E beacon and R cable wall), `impactMode: 'lite'`, `<= 1` light, draw-call delta `<= 20`.
  - **Low-End (`low`):** Direct `gl.render`, bloom/post off, `0` lights, reduced catenary segments preserving hollow `110..330 px` annulus silhouette.
- **Hard Technical & Theme Gates:**
  - **Zero Allocations & Zero Leaks:** 100-cast stress test confirms `delta === 0` on geometries/textures and `0.0` reset on all lights/post uniforms.
  - **NaN-Safe GLSL:** Guarded `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, and `precision highp float;` across all custom shaders.
  - **Programmer-Office Theme Check:** Perforated ticket-stub darts, coiled helpdesk telephone cord, floating Knowledge Base wiki pages, golden Raise Ticket rescue zip-line, and crimson P1 Major Incident server-cable annulus read unmistakably as IT helpdesk operations with zero generic fantasy shapes.
