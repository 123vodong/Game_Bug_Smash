# Three.js AAA VFX Implementation Brief — Lint (`lint`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** `src/three/fx/skills/lint.js`

---

## 1. Header & Rig Contract

| Field | Authoritative Value (`shared/moba/champions.js` & `src/three/units/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `lint` / **Lint** — *the Code Reviewer* |
| **Role / Lane** | Controller / `mid` |
| **Attack Type / Range** | Ranged / `470 px` (`4.70` scene units at `S = 0.01`) |
| **3D Rig Type** | Procedural Rig (`ProcRig` `'P:tall'`, right-hand prop `redpen`, `SIZE_K: [1.12, 0.95]`, cast anim style `'thrust'`) |
| **Office Gear (`look`)** | `outfit: 'cardigan'`, `hat: 'monocle'`, `prop: 'redpen'`, `palette: [0xE17055, 0x2D3436]` |
| **Primary Palette Hex** | `#E17055` (terracotta red-pen markup) / `#2D3436` (charcoal linter slate) |
| **Module Registration** | `export default { atk: { upgraded: true, ... }, q, w, e, r }` — every slot sets `upgraded: true` to suppress legacy `skill-presentation.js`, `signature-layers.js`, and `sprites.cast` overlap |

### Unified Bone & Socket Anchor Map (`units.getSocketWorldPos` / `units.getSocketBasis`)

| Socket Name | Rig Node Binding (`ProcRig P:tall`) | Primary VFX Attachment Role |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at nib tip of `redpen` (or `handslot.r` at local `(0, 0, 0.48)`) | `AA` red-pen nib dart launch, `Q/W/E` comment-pin placement arc origin, `R` thread-chain lightning emitter |
| `hand_r` | `armR -> handslot.r` (`(0, -0.55, 0.05)`) | Beat 1 pen-click recoil and red-ink charge point |
| `hand_l` | `armL -> handslot.l` (`(0, -0.55, 0.05)`) | Secondary pull-request checklist flourish during `R` Merge When Resolved |
| `chest` | `chest` | Persistent `kit:pins:<1..5>` floating review-badge orbit anchor, Fresnel rim focus |
| `head` | `head` | Monocle glint during `W` Blocker Pin placement and `R` chain resolution |
| `feet` | `root` (`y = 0.04`) | Grounding plane for `Q/W/E` persistent pin footprints and `R` 1.5x detonation shockwaves |

### Authoritative Sim Wire Events & Kit Tags

- **Basic Attack (`atk`):** `{ f, t, r: true }` — ranged `470 px`, replaces legacy `ATK_STYLE.lint` (`SHARD` at `speed: 1750`).
- **Persistent Pins (`Q` / `W` / `E`, shared `group: 'pins'`, `maxActive: 5`, `ms: 30000`):**
  - Place: `{ k: 'obj', oid, kind: 'pin', sid, team, x, y, r: 90 | 100, ms: 30000, pin: 'nit' | 'block' | 'suggest', hidden: 1500 | 0, hiddenAfterMs: 1500 | 0, color }` + synced `kit:pins:<1..5>` on `TeamChamp.buffs`. Placing a 6th pin FIFO-evicts the oldest pin (`objEnd`, `boom: false`).
  - Step-Trigger / Detonate: `{ k: 'pinBoom', oid, r }` + `{ k: 'objEnd', oid, boom: true }` + target `hit` + `cc` (`slow` on Q, `disarm 1800 ms` on W) or `heal` + `+25% MS` buff (on E). Q and W apply `Nit` marks (`tag: 'nit'`, `ms: 6000`, `max: 4`).
- **R (`resolve` — Merge When Resolved):** Requires `>= 1` live pin (`resolve` returns `false` if 0 pins exist). Chains and detonates **every** live pin simultaneously at `1.5x` radius (`Q: 135 px`, `W: 150 px`, `E: 150 px`), emitting `{ k: 'pinBoom', oid, r: round(p.r * 1.5) }` + `{ k: 'objEnd', oid, boom: true }` for each pin, executing each pin's normal effect (enemy dmg/CC or ally heal/MS), and detonating all `Nit` stacks on hit enemy champions for `+18%` true damage per stack (up to `+72%` at 4 stacks).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact mirror of [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 3, Champion 16):

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `lint` AA | Basic Attack (Ranged) | `Linear Rail` | Flicked crimson red-pen nib dart trailing a tiny wavy syntax-error squiggle from `RightHand` | `#361510` / `#E17055` / `#FFE8D6 (2.0x)` | Ranged 470 px; socket `RightHand` flick | 30ms pen click; crisp red-ink slash dot; fading squiggle trace |
| `lint` Q | Nit Pin (`place`) | `Spline Tendrils` | Armed crimson pushpin marker erupting a tangled coil of jagged red squiggly-underline tendrils when an enemy steps onto it | `#3B160E` / `#FF7755` / `#FFF0CC (2.5x)` | Range 700 px; pin r 90 px, arm 400 ms, hide 1500 ms, 30s (max 5); slow 30% 1200 ms; Nit mark 6000 ms | 50ms pin arm click; snapping wavy-underline burst + glowing Nit counter tick; fading red markup ink |
| `lint` W | Blocker Pin (`place`) | `Orthogonal Cage` | Armed dark-crimson octagon stop-sign prism that snaps upright into a rigid "REQUEST CHANGES" weapon-lock cage on trigger | `#380D14` / `#D63031` / `#FFD6D6 (2.6x)` | Range 700 px; pin r 100 px, arm 400 ms, hide 1500 ms; disarm 1800 ms; Nit mark 6000 ms | 55ms blocker stamp; rigid vertical stop-cage slam + weapon-lock icon flash; crumbling red-border bars |
| `lint` E | Suggestion Pin (`place`, ally) | `Curved Refractive Dome/Wall` | Warm glowing lightbulb-glass cupola hovering over a green diff-suggestion pad that pops into an uplifting heal dome for the first ally | `#113022` / `#55EFC4` / `#FFFFE0 (2.4x)` | Range 700 px; pin r 100 px, arm 200 ms, visible; ally heal + +25% MS 1800 ms | 45ms filament warm-up; crisp glass-bulb chime + verdant dome wash; rising warm filament motes |
| `lint` R | Merge When Resolved (`resolve`) | `Stepped Fractal Arcs` | High-voltage red-gold review-thread lightning arcs chaining every live pin on the map before all pins detonate simultaneously at 1.5x radius | `#3D0F16` / `#E17055` / `#FFFFFF (3.1x)` | All live pins (min 1); 1.5x radius; +18% true per Nit stack | 95ms thread-lock silence; 3-frame diagnostic red-white burst across every pin + shockwaves; drifting checkmark embers |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### Ground-Pinned Idle Loop
- **Cycle Period:** `1.90 s` meticulous reviewer loop (`evaluateAt(t)` modulo `1.90`), zero foot drift on `feet` (`y = 0.04`).
- **Pose & Squash/Stretch:** Tall pedantic posture (`+/- 1.4%` vertical breathing), `head` dips slightly to inspect code lines through the `monocle` while `hand_r` taps the `redpen` twice (`t = 0.50 s`, `t = 0.72 s`) against the opposite palm.
- **Prop Follow-Through:** The `redpen` nib emits a crisp non-bloom `#E17055` ink-tip dot (`0.80` luminance) with `2-frame` wrist spring-back on each double tap.

### Basic Attack (`AA`) — Red-Pen Nib Dart (`Linear Rail`)
- **Handler Contract:** `atk: { upgraded: true, fire(k, a, fromPos, toPos), hit(k, a, hitPos) }`.
- **Beat 1 (Wind-Up, `0–30 ms`):** `units.triggerCastRecoil(sid, 'atk', 0.40)` snaps `redpen` forward with a crisp `30 ms` retractable-pen click glint at `weapon_tip`.
- **Beat 2–3 (Flight, `speed: 1750 px/s`, range `470 px`):** Launches a tapered 3D fountain-pen nib dart (`#361510` dark ink spine + `#E17055` crimson bevel + `2.0x` `#FFE8D6` split nib point) trailing a narrow sinusoidal wavy syntax-error squiggle (`createRibbonTrail` with high-frequency UV wave displacement).
- **Hit Impact (`hit`):** Crisp red-ink slash mark (`starGlint` + tilted `createArcRibbonGeometry` red check/strike) at target `chest` + `units.pulseRim(tid, 0xE17055, 0.85, 0.14)` + 4 seeded crimson ink droplets.
- **Miss / Blind Path:** Nib dart completes flight and dissolves cleanly into a fading red squiggle tail without target impact flash.

---

## 4. Per-Skill 5-Beat Choreography

### Q — Nit Pin (`Spline Tendrils`, Persistent Stealth Trap + Nit Stack)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'place'`, `mana: 35`, `cd: 4 s`, `range: 700 px`, `obj: { kind: 'pin', pin: 'nit', r: 90 px, ms: 30000, group: 'pins', maxActive: 5, armMs: 400, trigger: 'enemy', hideAfterMs: 1500 }`, `dmg: 55 + 12/lv + 0.45 AP`, `slow: 30% for 1200 ms`, `mark: { tag: 'nit', ms: 6000, max: 4 }`.
- **Wire Events:** `{ k: 'obj', oid, kind: 'pin', pin: 'nit', x, y, r: 90, ms: 30000, hiddenAfterMs: 1500, color: 0xFF7755 }` -> `{ k: 'pinBoom', oid, r: 90 | 135 }` + `{ k: 'objEnd', oid, boom: true }`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–50 ms`):** `units.triggerCastRecoil(sid, 'q', 0.55)` flicks `redpen` toward `(x, y)`; `units.pulseRim(sid, 0xFF7755, 1.15, 0.24)`; a glowing crimson pushpin launches along a crisp parabolic arc from `weapon_tip` to `(x, y)`.
2. **Beat 2 — Telegraph & Stealth Arming (`0–400 ms` arming, `400–1500 ms` visible armed, `1500–30000 ms` stealthed to enemies):** `telegraph.js` renders the authoritative `r = 90 px` footprint during `armMs: 400 ms`. At `t = 400 ms`, the pin snaps upright with a `50 ms` arm-click glint. At `t = 1500 ms` (`hideAfterMs`), enemy views fade the pin into stealth while friendly views retain a semi-translucent `0.42` alpha pushpin marker and crisp dotted `90 px` floor seam (`DEPTH_FADE_GLSL`).
3. **Beat 3 — Pre-Impact Hold (`50 ms` snap) + Trigger Climax (`pinBoom`):** When an enemy steps inside `90 px` (or `R` chains it at `135 px`), the pushpin compresses `50 ms` into the floor then snaps upward with a `2.5x` HDR `#FFF0CC` markup flash, pooled `PointLight` (`intensity: 10`, `#FF7755`), and an incrementing glowing crimson `Nit` counter tick (`1..4` stacked wavy underline bars) floating beside the struck target for `6000 ms`.
4. **Beat 4 — Sustained Payload (`pinBoom` eruption, `0–480 ms`):** A tangled coil of 6 jagged 3D red squiggly-underline spline tendrils (`Spline Tendrils`: progressive `drawRange` sinusoidal `createArcRibbonGeometry` / `TubeGeometry`-style ribbons with `#3B160E` dark outline + `#FF7755` neon red-orange body + `2.5x` `#FFF0CC` jagged crest + `DEPTH_FADE_GLSL` floor seam) erupts across the exact `r = 90 px` (`135 px` on R) radius, wrapping the target's `feet` during the `1200 ms` slow.
5. **Beat 5 — Cooling Aftermath (`480–1050 ms` or FIFO eviction `objEnd`):** Squiggly tendrils flatten and erode via curl-flowmap alpha dissolve into `#3B160E` dried red-markup ink stains; 10 seeded syntax-warning sparks rise and fade; `PointLight` decays cleanly to `0.0`.

**Test Scene Setup**
- Place Lint at `A`, drop `Q` Nit Pin at `B` (`450 px`). Observe `400 ms` arming click, `1500 ms` stealth transition (toggle Team/Enemy POV), then walk Enemy Dummy across `90 px` boundary -> confirm squiggly tendril burst, `30%` slow, and `Nit x1` stack badge.

---

### W — Blocker Pin (`Orthogonal Cage`, Persistent Disarm Trap + Nit Stack)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'place'`, `mana: 50`, `cd: 9 s`, `range: 700 px`, `obj: { kind: 'pin', pin: 'block', r: 100 px, ms: 30000, group: 'pins', maxActive: 5, armMs: 400, trigger: 'enemy', hideAfterMs: 1500 }`, `dmg: 50 + 11/lv + 0.45 AP`, `disarm: { ms: 1800 }`, `mark: { tag: 'nit', ms: 6000, max: 4 }`.
- **Wire Events:** `{ k: 'obj', oid, kind: 'pin', pin: 'block', x, y, r: 100, ms: 30000, hiddenAfterMs: 1500, color: 0xD63031 }` -> `{ k: 'pinBoom', oid, r: 100 | 150 }` + `{ k: 'cc', id, type: 'disarm', ms: 1800 }` + `{ k: 'objEnd', oid, boom: true }`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–55 ms`):** `units.triggerCastRecoil(sid, 'w', 0.65)`; Lint stamps the `redpen` down sharply; `units.pulseRim(sid, 0xD63031, 1.3, 0.28)`; a heavy dark-crimson octagonal stop-sign prism drops onto `(x, y)`.
2. **Beat 2 — Telegraph & Stealth Arming (`0–400 ms` arming, `400–1500 ms` visible, `1500–30000 ms` stealthed):** `telegraph.js` renders the exact `r = 100 px` perimeter; an octagonal red-border floor plate locks flush at `t = 400 ms` and cloaks to enemies at `t = 1500 ms`.
3. **Beat 3 — Pre-Impact Hold (`55 ms` blocker stamp) + Trigger Climax (`pinBoom`):** Upon enemy step-trigger (or `R` resolve at `150 px`), the octagon base pinches inward `55 ms`, then slams vertically upward into a rigid "REQUEST CHANGES" weapon-lock cage with a 2-frame `2.6x` HDR `#FFD6D6` flash, `ImpactPostPass` tight crisp shockwave (`strength: 0.15`), and pooled `PointLight` (`intensity: 12`, `#D63031`).
4. **Beat 4 — Sustained Payload (`pinBoom` slam `0–550 ms` + `1800 ms` disarm signifier):** Four rigid vertical `#380D14` dark-crimson steel corner stanchions joined by `#D63031` orthogonal "REQUEST CHANGES" red-border warning bars (`Orthogonal Cage`, `DEPTH_FADE_GLSL` floor seam) clamp around the `100 px` (`150 px` on R) zone. Disarmed enemies carry a sharp crossed-weapon padlock badge floating at `hand_r` / `weapon_tip` for `1800 ms` plus a `+1 Nit` stack tick.
5. **Beat 5 — Cooling Aftermath (`550–1200 ms`):** The rigid red-border cage bars fracture into 14 seeded beveled stop-sign shards (`createDebrisChunkGeometry`) that tumble and erode via alpha threshold to `#380D14` soot; `PointLight` decays cleanly to `0.0`.

**Test Scene Setup**
- Place `W` Blocker Pin at `B` (`500 px`), let it stealth at `1500 ms`, then walk an auto-attacking Enemy Dummy into `100 px` -> confirm upright stop-cage slam, `1800 ms` weapon-lock disarm badge suppressing attacks, and `+1 Nit` stack.

---

### E — Suggestion Pin (`Curved Refractive Dome/Wall`, Always-Visible Ally Heal Pad)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'place'`, `mana: 45`, `cd: 8 s`, `range: 700 px`, `obj: { kind: 'pin', pin: 'suggest', r: 100 px, ms: 30000, group: 'pins', maxActive: 5, armMs: 200, trigger: 'ally', hideAfterMs: 0 }`, `heal: 55 + 11/lv + 0.35 AP`, `duration: 1800 ms`, `buff: { msPct: 0.25 }`. Always visible (`hideAfterMs: 0`) to both teams.
- **Wire Events:** `{ k: 'obj', oid, kind: 'pin', pin: 'suggest', x, y, r: 100, ms: 30000, hiddenAfterMs: 0, color: 0x55EFC4 }` -> `{ k: 'pinBoom', oid, r: 100 | 150 }` + `{ k: 'objEnd', oid, boom: true }`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–45 ms`):** `units.triggerCastRecoil(sid, 'e', 0.50)`; `units.pulseRim(sid, 0x55EFC4, 1.15, 0.24)`; a warm mint-gold filament spark hops from `weapon_tip` to `(x, y)`.
2. **Beat 2 — Telegraph & Persistent Idle (`0–200 ms` fast arming, visible `30000 ms`):** `telegraph.js` frames the `r = 100 px` friendly pad. At `t = 200 ms`, a faceted translucent lightbulb-glass cupola (`createEnergyDomeGeometry`, `#113022` emerald diff-pad base + `#55EFC4` mint glass rim + warm glowing tungsten filament core) hovers gently `0.35` units above the green `+` diff pad (`DEPTH_FADE_GLSL` soft floor rim) for up to `30 s` until touched by an ally or resolved by `R`.
3. **Beat 3 — Pre-Impact Hold (`45 ms` filament warm-up) + Trigger Climax (`pinBoom`):** When an ally steps onto `100 px` (or `R` chains it at `150 px`), the filament pulses inward `45 ms` then chimes open in a `2.4x` HDR `#FFFFE0` warm bulb pop + pooled `PointLight` (`intensity: 10`, `#55EFC4`).
4. **Beat 4 — Sustained Payload (`0–520 ms` heal dome + `1800 ms` ally MS trail):** The lightbulb cupola expands swiftly to `r = 100 px` (`150 px` on R) as an uplifting translucent emerald-gold Fresnel heal dome (`createEnergyDomeMaterial` with `DEPTH_FADE_GLSL` floor seam and rising `+` diff glyphs), granting the healed ally a crisp mint-gold speed slipstream ribbon at `feet` for `1800 ms`.
5. **Beat 5 — Cooling Aftermath (`520–1100 ms`):** Glass dome shatters upward into 12 seeded rising warm filament motes while the green diff-pad dissolves smoothly via curl-flowmap erosion; `PointLight` fades to `0.0`.

**Test Scene Setup**
- Place `E` Suggestion Pin at `B` (`420 px`). First walk an Enemy Dummy directly over `B` -> verify zero trigger (pin remains visible and armed). Next walk a damaged Ally Dummy into `100 px` -> verify `45 ms` warm-up, bulb-chime heal dome, and `1800 ms` `+25% MS` mint wake.

---

### R — Merge When Resolved (`Stepped Fractal Arcs`, Sequential Electric Pin Chain Detonation)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'resolve'`, `mana: 90`, `cd: 70 s`, `resolve: { group: 'pins', radiusMul: 1.5, dmgMul: 1, chainWidth: 72, detonate: { tag: 'nit', pctPerStack: 0.18 } }`. Requires `>= 1` live pin (`kit:pins:1..5`). When `>= 2` pins are live, fires sequential electric lightning arcs strictly along consecutive placement-order segments (`P1 -> P2 -> P3 -> P4 -> P5`, never skipping like `1 -> 3 -> 5`) shocking enemies within the `72 px` (`0.72 u`) wire corridor.
- **Wire Events (routed directly to `lint.r.cast` via `STYLE_PASSTHROUGH`):**
  - Per-pin detonation in placement order (`i = 0 .. total - 1`): `{ k: 'pinBoom', oid, sid, slot: 'r', x, y, r: round(p.r * 1.5), idx, total }` + `{ k: 'objEnd', oid, boom: true }` (`Q: 135 px`, `W: 150 px`, `E: 150 px`), executing each pin's normal effect and detonating `Nit` stacks (`+18%` true damage per stack).
  - Per-segment sequential electric wire (`i = 0 .. total - 2`, strictly `P[i] -> P[i+1]`): `{ k: 'zap', sid, slot: 'r', style: 'resolveChain', x0, y0, x1, y1, w: 72, idx, total, color }`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–95 ms`):** Lint lifts `redpen` overhead in a sweeping "Approve & Merge" slash (`units.triggerCastRecoil(sid, 'r', 0.95)`); `units.pulseRim(sid, 0xE17055, 1.8, 0.48)`; monocle (`head`) and pull-request checklist (`hand_l`) flash as pins prepare to fire in strict placement order (`1 -> 2 -> 3 -> 4 -> 5`).
2. **Beat 2 — Telegraph (`0–95 ms` + `idx * 55 ms` stagger):** Each live pin expands a crisp `1.5x` scaled `telegraph.js` perimeter ring (`135 px` for Q, `150 px` for W/E) timed to the arriving electric surge.
3. **Beat 3 — Pre-Impact Hold + Sequential Chain Climax (`idx * 55 ms` cascade):** High-voltage arcs snap strictly `P1 -> P2 -> P3 -> P4 -> P5` (`delay = idx * 0.055 s`): 3-frame `3.1x` HDR `#FFFFFF` / `#E17055` diagnostic burst (`k.bloomPulse(0.55, 0.26)`), `ImpactPostPass` centered radial shockwave (`strength: 0.28`) + diagnostic impact frame (`reducedMotion`-clamped), midpoint pooled `PointLight` flashes (`intensity: 14`, capped at 3 desktop / 1 mobile), and `k.shake(0.16)`. Any enemy champion carrying `1–4` `Nit` stacks triggers a secondary crimson-white true-damage "RESOLVED" stamp explosion scaled by stack count (`1.0x -> 1.75x`).
4. **Beat 4 — Sustained Payload (`0–520 ms` per segment):** Each consecutive segment renders a quantized `24 fps` camera-facing `createLightningStrip` primary bolt (`#3D0F16` / `#E17055` / `3.1x` `#FFFFFF`), twin offset review-spark crackle strand (`#FFE8A0` / `#55EFC4` desktop), volumetric depth-softened core rail (`DEPTH_FADE_GLSL`), mid-segment electric spark burst, and a true-width `72 px` (`0.72 u`) ground electric shock corridor while each pin unleashes its `1.5x`-radius themed payload (`Q` mega squiggle tendrils, `W` oversized stop-cage, `E` expanded mint heal dome).
5. **Beat 5 — Cooling Aftermath (`520–1480 ms`):** Ground shock corridors and chain arcs erode smoothly via sizzling alpha-dissolve; every pin crater dissolves into `#3D0F16` scorch marks while 24 seeded glowing emerald-gold checkmark embers (`createShardGeometry`) drift upward; `PointLight`s and `ImpactPostPass` uniforms settle strictly to `0.0`.

**Test Scene Setup**
- Place 5 live pins in a zigzag across `1000 px` (`P1..P5`: `2x Q`, `2x W`, `1x E`) with 2 Enemy Dummies (`Nit x2` and `Nit x4`, one standing on the `P2 -> P3` segment) and 1 Ally Dummy near the `E` pin. Fire `R` and verify stepped 24fps lightning + `72 px` ground shock corridors fire sequentially strictly along `1 -> 2 -> 3 -> 4 -> 5` (`55 ms` stagger, never skipping), every pin explodes at exact `1.5x` radius (`135/150/150 px`), `Nit` stacks detonate with scaled crimson true-damage bursts, and `E` heals the ally. Also verify attempting `R` with `0` pins produces zero VFX (cast denied).

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this deterministic pin-control & resolve sequence (`seed(42)`):
1. **Setup:** Lint at `A`, Enemy Dummy 1 patrolling `B -> C`, Enemy Dummy 2 at `D` (`620 px`), Ally Dummy at `E` (`400 px`).
2. **Step 1 (`t = 0.0–1.5 s` — Lay 5-Pin Network & Test Cap Eviction):** Cast `Q` at `B`, `W` at `C`, `E` at `E`, `Q` at `D`, `W` near `D` (`kit:pins:5`). Drop a 6th `Q` at `F` -> verify the oldest pin (`B`) cleanly FIFO-evicts (`objEnd`, `boom: false`, soft dissolve with zero explosion) while count stays `5`.
3. **Step 2 (`t = 2.0 s` — Natural Enemy Step Triggers):** Patrol Enemy Dummy 1 onto `W` at `C` -> confirm stealth-to-burst Blocker cage slam, `1800 ms` disarm badge, and `Nit x1`. Patrol onto `Q` at `F` -> confirm squiggle tendril burst, slow, and `Nit x2`.
4. **Step 3 (`t = 3.2 s` — Refresh Pins + `R` Merge When Resolved):** Re-place `Q` near Dummy 1 and `E` near Ally Dummy (`4` active pins total), then fire `R`. Confirm `24 fps` stepped fractal lightning chains all 4 pins simultaneously, detonates every pin at `1.5x` radius, heals Ally Dummy via the `E` dome, cashes in `Nit x2` true-damage burst on Dummy 1, and clears `kit:pins` cleanly to `0`.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### Practice Ground Controls & Determinism Hooks
- **Layer Isolation Toggles:** Independent toggles for `ProcRig Pose`, `Telegraph (telegraph.js)`, `Persistent Pin Props (Q/W/E)`, `Trigger Payloads & R Lightning Chain`, and `Optical Post`, plus a `Viewer Team (Ally vs Enemy POV)` toggle to verify `hideAfterMs: 1500` stealth behavior on Q/W vs always-visible E.
- **Scrubbable Timeline (`window.__three.fxDebug`):** Parametric `evaluateAt(t)` (`0.25x–2.0x` + `1/60 s` step), deterministic `seed(42)` (`createSeededRng` drives all 24fps lightning jitter and shard scatter; zero `Math.random()`), `setPausedForScreenshot(true)`, and `setBloomEnabled(true/false)` check.
- **Reduced Motion (`setReducedMotion(true)`):** Clamps `uImpactFrame = 0`, `k.shake = 0`, and high-frequency flicker on `R` chain lightning (renders steady stepped arcs without strobing) while preserving all 1.5x radii, Nit stack counters, and pin silhouettes.

### Quality Tier Fallback & Hard Budgets
- **Desktop (`high`):** Delta `<= 45` draw calls even with all 5 live pins + simultaneous `R` detonation; `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` floor seams on all pins, cages, and domes); selective HDR bloom (`threshold: 1.06`, `radius: 0.28`, `strength: 0.32 -> 0.55`); `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** Delta `<= 20` draw calls (all 5 pin shells share pooled instanced materials); `uHasDepth = 0.0` analytic fade fallback; `ImpactPostPass` `'lite'`; `<= 1` pooled `PointLight` centered on nearest pin detonation.
- **Low-End (`low`):** Direct `gl.render`, `0` lights, distinct silhouette shapes (pushpin vs octagon stop-sign vs glass lightbulb) guarantee 100% instant pin readability without bloom.

### Quantitative & Theme QA Acceptance Gate
- **Zero Allocations & Zero Leaks:** 100-cast pin-place + resolve stress loop returns `renderer.info.memory.geometries` and `.textures` to `delta === 0`; all `PointLight`s and `ImpactPostPass` uniforms settle to `0.0`.
- **NaN-Safe GLSL Gate:** Enforce `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`, and `precision highp float;` in depth/post shaders.
- **Programmer-Office Theme Check:** Confirm red-pen nib darts, wavy syntax-error squiggle pushpins, "REQUEST CHANGES" octagon stop-cages, green diff-suggestion lightbulbs, and PR review-thread resolution lightning preserve Bug Smash's code-review satire cleanly alongside arena props and bug bestiary units.
