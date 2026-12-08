# Three.js AAA VFX Implementation Brief — Pager (`oncall`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** `src/three/fx/skills/oncall.js`

---

## 1. Header & Rig Contract

| Field | Authoritative Value (`shared/moba/champions.js` & `src/three/units/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `oncall` / **Pager** — *the On-Call SRE* |
| **Role / Lane** | Jungler / `jungle` |
| **Attack Type / Range** | Melee / `140 px` (`1.40` scene units at `S = 0.01`) |
| **3D Rig Type** | Procedural Rig (`ProcRig` `'P:tall:hood'`, right-hand prop `pager`, `SIZE_K: [0.98, 1.0]`, cast anim style `'pulse'`) |
| **Office Gear (`look`)** | `outfit: 'hoodie'`, `hat: 'sleepmask'`, `prop: 'pager'`, `palette: [0x2B2D42, 0xFF5252]` |
| **Primary Palette Hex** | `#FF5252` (SEV-1 pager crimson) / `#2B2D42` (3 AM hoodie slate) |
| **Module Registration** | `export default { atk: { upgraded: true, ... }, q, w, e, r }` — every slot sets `upgraded: true` to suppress legacy `skill-presentation.js`, `signature-layers.js`, and `sprites.cast` overlap |

### Unified Bone & Socket Anchor Map (`units.getSocketWorldPos` / `units.getSocketBasis`)

| Socket Name | Rig Node Binding (`ProcRig P:tall:hood`) | Primary VFX Attachment Role |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` on `pager` prop (or `handslot.r` at local `(0, 0, 0.48)`) | `AA` 3-bar Wi-Fi baton swipe, `Q` ICMP ping-arc launch, `W` SEV-1 alert ticker beam muzzle |
| `hand_r` | `armR -> handslot.r` (`(0, -0.55, 0.05)`) | Beat 1 pager-buzz recoil and red LED charge strobe |
| `hand_l` | `armL -> handslot.l` (`(0, -0.55, 0.05)`) | Secondary incident-dossier clipboard slam during `E` Postmortem |
| `chest` | `chest` | `R` Rollback magnetic tape-reel core hub and Fresnel rim anchor |
| `head` | `head` | Sleep-mask glint, `E` glaring incident spotlight origin, `Paged` beacon height reference |
| `feet` | `root` (`y = 0.04`) | `Q` dash takeoff/landing ping rings, `E` root-cause fissure plane, `R` 900 px tape-rewind ground trails |

### Authoritative Sim Wire Events & Kit Tags

- **Basic Attack (`atk`):** `{ f, t }` — melee `140 px`, replaces legacy `ATK_STYLE.oncall` (`sonar`).
- **Q (`dash`, toTarget):** `{ k: 'blink', sid, slot: 'q', x0, y0, x1, y1 }` (`range: 560 px`, `hitRadius: 65 px`, `phase: { maxWall: 200 }`, works on enemy champions and jungle monsters) + `hit` (`slow 40% 1500 ms`; if target has `Paged` mark, detonates mark for `+30%` true damage).
- **W (`proj`, pierce champOnly):** `{ k: 'proj', sid, slot: 'w', x, y, dx, dy, range: 1400, speed: 1800, width: 90, pierce: true, color: 0xFFAD33 }` + champion-only `hit` (`slow 30% 1500 ms`, applies `Paged` mark `tag: 'paged'`, `ms: 6000`, `max: 1`).
- **E (`circle`, fear):** `{ k: 'circle', sid, slot: 'e', x, y, r: 270, delay: 150, color: 0xFFFFFF }` + `hit` + `{ k: 'cc', id, type: 'fear', ms: 800 }` (enemies flee away from Pager for `800 ms`, then stay slowed `40%` for `1500 ms`).
- **R (`rewind`, team-wide):** `{ k: 'rewind', sid, slot: 'r', r: 900, list: [{ id, x0, y0, x1, y1 }, ...], color: 0xFF1744 }` (`lookbackMs: 3000`, `radius: 900 px`; snaps Pager and every living ally within `900 px` back to their `3 s`-ago position, restores HP up to `max(curHp, pastHp)` so allies never lose HP, cleanses CC, and breaks suppress on teleport).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact mirror of [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 3, Champion 18):

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `oncall` AA | Basic Attack (Melee) | `Angular Cone` | Sharp crimson signal-bar swipe carving a 3-bar stepped Wi-Fi arc from `RightHand` pager baton | `#2B1218` / `#FF5252` / `#FFE6E6 (2.1x)` | Melee 140 px; socket `RightHand` swipe | 35ms baton snap; red signal-bar slash flash; fading signal ticks |
| `oncall` Q | Ping (`dash`, toTarget) | `Stepped Fractal Arcs` | Jagged crimson-white ICMP echo-packet lightning dash vaulting straight through walls onto the target, exploding on Paged marks | `#330D14` / `#FF5252` / `#FFFFFF (2.7x)` | Range 560 px, hitRadius 65 px, phase 200 px; slow 40% 1500 ms; +30% true vs Paged | 50ms sonar ping beep; crisp jagged hop-arc + Paged detonate pop; decaying red latency trail |
| `oncall` W | Page Everyone (`projectile`, pierce) | `Linear Rail` | Long 1400 px pulsing amber-crimson pager-alert ticker beam carrying scrolling SEV-1 chevron waves that pierce every champion | `#3B1E08` / `#FFAD33` / `#FFF0E0 (2.6x)` | Range 1400 px, speed 1800, width 90 px, pierce champOnly; slow 30% 1500 ms; Paged mark 6000 ms | 60ms pager vibrate buzz; piercing broadcast corridor + flashing Paged beacons above hit champs; glowing red ticker ghosts |
| `oncall` E | Postmortem (`circle`, fear) | `Fault-Line Rupture` | Blinding white-crimson 5-Whys incident-dossier fissure cracking jagged root-cause fault slabs around Pager to send foes fleeing | `#2E1418` / `#FFFFFF` / `#FF6E6E (2.8x)` | Self radius 270 px, delay 150 ms; fear 800 ms + slow 40% 1500 ms | 65ms clipboard snap-shut; stark white-red spotlight flash + outward fear fissure shockwave; fluttering redacted report sheets |
| `oncall` R | Rollback (`rewind`, allies) | `Gravitational Singularity` | Team-wide crimson-amber magnetic tape-reel rewind vortex snapping every ally within 900 px backward along luminous ghost-tapes to their 3s-ago state | `#380814` / `#FF1F44` / `#FFF3B8 (3.2x)` | Self radius 900 px; rewind 3000 ms pos + HP (never lose) + cleanse for all allies | 105ms VCR tape-stop silence; 3-frame chromatic reverse-scrub flash + converging rewind trails; fading red timecode numbers |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### Ground-Pinned Idle Loop
- **Cycle Period:** `1.75 s` sleep-deprived restless shift (`evaluateAt(t)` modulo `1.75`), zero foot drift on `feet` (`y = 0.04`).
- **Pose & Squash/Stretch:** Slightly hunched hooded posture (`+/- 1.6%` tired torso sway), `hand_r` holds the buzzing `pager` at chest level, twitching `6 deg` every `0.875 s` as if checking an incoming alert.
- **Prop Follow-Through:** A tiny red `#FF5252` standby LED blinks once per cycle on the `pager` casing (`0.82` luminance, strictly below `1.06` bloom threshold) with `2-frame` wrist shudder.

### Basic Attack (`AA`) — 3-Bar Signal Swipe (`Angular Cone`)
- **Handler Contract:** `atk: { upgraded: true, fire(k, a, fromPos, toPos), hit(k, a, hitPos) }`.
- **Beat 1 (Wind-Up, `0–35 ms`):** `units.triggerCastRecoil(sid, 'atk', 0.45)` draws `hand_r` pager baton back with a sharp crimson LED glint on `weapon_tip`.
- **Beat 2–3 (Release & Climax, `35–95 ms`):** Carves a `60 deg` stepped 3-bar Wi-Fi signal-strength arc (`1.40` units reach, `createArcRibbonGeometry` notched into 3 discrete concentric signal bars: dark `#2B1218` chassis backing + `#FF5252` crimson bars + `2.1x` `#FFE6E6` outer signal lip).
- **Hit Impact (`hit`):** Crisp red signal-bar slash flash at target `chest` + `units.pulseRim(tid, 0xFF5252, 0.90, 0.14)` + 5 seeded stepped signal-tick shards (`createShardGeometry`).
- **Miss / Blind Path:** 3-bar arc completes its `140 ms` swipe at full `140 px` reach without impact flash or shard pop.

---

## 4. Per-Skill 5-Beat Choreography

### Q — Ping (`Stepped Fractal Arcs`, Wall-Phase Dash + Paged Detonation)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'dash'`, `mana: 35`, `cd: 6 s`, `range: 560 px`, `toTarget: true`, `targets: 'enemy'` (champions and jungle monsters), `hitRadius: 65 px`, `phase: { maxWall: 200 }`, `dmg: 60 + 14/lv + 0.70 AD`, `slow: 40% 1500 ms`, `detonate: { tag: 'paged', pctPerStack: 0.30 }` (`+30%` true damage vs Paged targets).
- **Wire Events:** `{ k: 'blink', sid, slot: 'q', x0, y0, x1, y1 }` + `hit`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–50 ms` compressed):** `units.triggerCastRecoil(sid, 'q', 0.70)`; `units.pulseRim(sid, 0xFF5252, 1.4, 0.25)`; a razor `50 ms` sonar-ping ring contracts sharply onto `weapon_tip` at `(x0, y0)`.
2. **Beat 2 — Telegraph (`0–50 ms`):** `telegraph.js` flashes the `65 px` impact circle at `(x1, y1)` connected to `(x0, y0)` by a crisp red latency-probe vector line (showing thin-wall crossing up to `200 px`).
3. **Beat 3 — Pre-Impact Hold (`0–50 ms` ping beep) + Arrival & Paged Detonate Climax:** `50 ms` ping-beep compression snaps into instant arrival at `(x1, y1)`: `2.7x` HDR `#FFFFFF` / `#FF5252` ICMP echo burst + pooled `PointLight` (`intensity: 12`, `#FF5252`) + `ImpactPostPass` tight radial shockwave (`strength: 0.16`). If the target carries a `Paged` beacon from `W`, that overhead beacon implodes and detonates in an escalated `3.0x` HDR white-crimson true-damage shatter (`k.bloomPulse(0.50, 0.18)`, `k.shake(0.10)`).
4. **Beat 4 — Sustained Payload (`50–420 ms`):** A quantized `24 fps` jagged crimson-white ICMP echo-packet lightning strip (`Stepped Fractal Arcs`: `createLightningStrip` bridging `(x0, y0)` to `(x1, y1)` through walls, `#330D14` dark core edge + `#FF5252` mid + `2.7x` `#FFFFFF` jagged center) plus a ground-skimming `DEPTH_FADE_GLSL` red packet-hop ring at `(x1, y1)` and 3 sequential wall-phase glitch chevrons whenever the dash crosses an obstacle.
5. **Beat 5 — Cooling Aftermath (`420–950 ms`):** Stepped lightning segments flicker out tail-to-head like decaying ping latency bars; 12 seeded crimson packet sparks scatter; `PointLight` decays cleanly to `0.0`.

**Test Scene Setup**
- Place a `160 px` code-wall between Pager at `A` and two targets behind it: Enemy Champ Dummy 1 (with `Paged` mark) and Jungle Camp Monster Dummy 2 (`500 px` away). Test Dash 1 onto Champ Dummy 1 -> confirm wall-phase lightning bridge and escalated `Paged` true-damage detonation. Test Dash 2 onto Monster Dummy 2 -> confirm clean camp-hop dash without Paged bonus burst.

---

### W — Page Everyone (`Linear Rail`, 1400 px Champ-Only Pierce + Paged Mark)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'projectile'`, `mana: 50`, `cd: 12 s`, `range: 1400 px` (`14.00` units), `speed: 1800 px/s` (`0.778 s` full travel), `width: 90 px` (`0.90` units), `pierce: true`, `champOnly: true`, `dmg: 45 + 10/lv + 0.45 AD`, `slow: 30% 1500 ms`, `mark: { tag: 'paged', ms: 6000, max: 1 }`.
- **Wire Events:** `{ k: 'proj', sid, slot: 'w', x, y, dx, dy, range: 1400, speed: 1800, width: 90, pierce: true, color: 0xFFAD33 }` + champion-only `hit`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–60 ms`):** Pager jams the red broadcast button on `pager` (`units.triggerCastRecoil(sid, 'w', 0.65)`); `units.pulseRim(sid, 0xFFAD33, 1.35, 0.28)`; triple amber-crimson alert brackets snap outward from `weapon_tip` during a `60 ms` pager-vibrate buzz.
2. **Beat 2 — Telegraph (`0–60 ms` + broadcast lane):** `telegraph.js` projects the exact `1400 x 90 px` broadcast corridor bordered by flashing amber-red alert rails.
3. **Beat 3 — Pre-Impact Hold (`0–60 ms` buzz) + Broadcast & Champion Tag Climax:** `60 ms` vibrate dip releases a `2.6x` HDR `#FFF0E0` broadcast muzzle flare + pooled `PointLight` (`intensity: 11`, `#FFAD33`). Every pierced enemy champion flashes crimson-amber and gains a persistent pulsing 3D `Paged` alert-beacon prism hovering `0.55` units above `head` for `6000 ms` (minions and monsters are bypassed cleanly with zero hit burst, visually reinforcing `champOnly: true`).
4. **Beat 4 — Sustained Payload (`60–840 ms` flight):** A pulsing `90 px`-wide amber-crimson pager-alert ticker beam (`Linear Rail`: `createVolumetricBeamMaterial` carriage + 5 scrolling beveled SEV-1 chevron wave plates riding down the corridor, `#3B1E08` dark alert housing + `#FFAD33` amber warning body + `2.6x` `#FFF0E0` scrolling hot leading edge + `DEPTH_FADE_GLSL` floor skim line) pierces smoothly through every champion across `1400 px`.
5. **Beat 5 — Cooling Aftermath (`840–1500 ms`):** Glowing red ticker ghosts and scrolling chevron silhouettes dissolve tail-to-front via curl-flowmap alpha erosion into `#3B1E08` dark soot streaks; `PointLight` decays cleanly to `0.0`.

**Test Scene Setup**
- Line up Minion Dummy (`350 px`), Enemy Champ Dummy 1 (`650 px`), Minion Dummy 2 (`950 px`), and Enemy Champ Dummy 2 (`1250 px`) along a `1400 px` corridor. Fire `W` and confirm the ticker beam passes through both minions with zero hit bursts while tagging both enemy champions with pulsing `6000 ms` `Paged` head beacons.

---

### E — Postmortem (`Fault-Line Rupture`, 150ms Delay + 0.8s Fear + 1.5s Slow)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'circle'`, `mana: 55`, `cd: 16 s`, `range: 0` (self-centered), `radius: 270 px` (`2.70` units), `delay: 150 ms`, `dmg: 55 + 12/lv + 0.50 AP`, `fear: { ms: 800 }`, `slow: { pct: 0.40, ms: 1500 }`.
- **Wire Events:** `{ k: 'circle', sid, slot: 'e', x, y, r: 270, delay: 150, color: 0xFFFFFF }` + `hit` + `{ k: 'cc', id, type: 'fear', ms: 800 }`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–85 ms`):** Pager flips open the 5-Whys incident dossier at `hand_l` (`units.triggerCastRecoil(sid, 'e', 0.80)`); `units.pulseRim(sid, 0xFFFFFF, 1.5, 0.30)`; a stark overhead interrogation spotlight narrows onto Pager's `feet`.
2. **Beat 2 — Telegraph (`0–85 ms`):** `telegraph.js` stamps the exact `r = 270 px` self-centered circle with crisp white-crimson root-cause crosshair ticks (`createSdfSigilMaterial`).
3. **Beat 3 — Pre-Impact Hold (`85–150 ms`) + Fear Detonation Climax (`150–230 ms`):** Crisp `65 ms` clipboard snap-shut silence at `[85 ms, 150 ms]` pinches the spotlight tight, then explodes at exact `t = 150 ms` via `easeOutExpo`: stark 2-frame `2.8x` HDR `#FF6E6E` / `#FFFFFF` interrogation-flash glare, `ImpactPostPass` outward radial fear-fissure shockwave (`strength: 0.22`, `radius: 0.32`) + brief stark flash accent (`reducedMotion`-clamped), `k.bloomPulse(0.52, 0.20)`, pooled `PointLight` (`intensity: 16`, `#FFFFFF`), and `k.shake(0.12)`.
4. **Beat 4 — Sustained Payload (`230–780 ms` rupture + `800 ms` fear signifier):** Eight jagged root-cause fault-line slabs (`Fault-Line Rupture`: beveled `#2E1418` dark obsidian fracture plates + blinding `#FFFFFF` interrogation crack faces + `2.8x` `#FF6E6E` hot crimson fissures + `DEPTH_FADE_GLSL` floor seam) erupt radially outward to `r = 270 px`, sending 18 seeded spinning white-and-black redacted incident-dossier pages (`createShardGeometry`) blasting outward. Feared enemies carry pulsing violet-crimson fleeing exclamation crests above `head` for `800 ms` while fleeing directly away from Pager, transitioning into a `40%` crimson ankle drag for the `1500 ms` slow.
5. **Beat 5 — Cooling Aftermath (`780–1500 ms`):** Fault slabs sink cleanly into `#2E1418` dark floor fissures via alpha-threshold erosion while redacted report sheets flutter down and dissolve; `PointLight` decays cleanly to `0.0`.

**Test Scene Setup**
- Surround Pager with 3 Enemy Dummies at `180 px`, `260 px` (perimeter), and `310 px` (outside). Cast `E` and verify the `65 ms` pre-impact hold `[85 ms, 150 ms]`, exact `t = 150 ms` blinding root-cause rupture, radial flee direction on Dummies 1 & 2 (`800 ms` fear + `1500 ms` slow), and zero effect on Dummy 3.

---

### R — Rollback (`Gravitational Singularity`, Team-Wide 3s Position/HP/Cleanse Rewind)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'rewind'`, `mana: 100`, `cd: 90 s`, `rewind: { lookbackMs: 3000, radius: 900 px, pos: true, hp: true, cleanse: true, allies: true }`.
- **Wire Events:** `{ k: 'rewind', sid, slot: 'r', r: 900, list: [{ id, x0, y0, x1, y1 }, ...], color: 0xFF1744 }`. Rewinds Pager plus every living ally within `900 px` (up to `6` entries in `list`) instantaneously from `(x0, y0)` to their `3000 ms`-ago `(x1, y1)`, restores HP (`Math.max(curHp, pastHp)` — never loses HP), cleanses all cleansable CC, and breaks suppress on teleport. Allies beyond `900 px` are completely unaffected.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–105 ms` compressed + live 3s ghost anchors):** `units.triggerCastRecoil(sid, 'r', 0.95)`; `units.pulseRim(sid, 0xFF1F44, 1.9, 0.50)`; a dark `#380814` twin-spool magnetic backup tape-reel vortex snaps open around Pager's `chest` while luminous crimson-amber 3s-ago destination anchors flash at each rewound ally's `(x1, y1)` from `m.list`.
2. **Beat 2 — Telegraph (`0–105 ms`):** `telegraph.js` sweeps an authoritative `r = 900 px` crimson-amber timecode perimeter ring (`createSdfSigilMaterial` with counter-clockwise `<<` VCR rewind chevrons) clearly distinguishing included allies (`<= 900 px`) from excluded allies (`> 900 px`).
3. **Beat 3 — Pre-Impact Hold (`0–105 ms` VCR tape-stop silence) + Team Rewind Climax (`105–210 ms`):** `105 ms` sharp VCR tape-stop stillness freeze (magnetic vortex pinches `20%` inward at `chest`), then snaps violently backward via `easeOutExpo`: 3-frame `3.2x` HDR `#FFF3B8` / `#FF1F44` chromatic reverse-scrub flash, `ImpactPostPass` full-arena singularity Einstein-ring lensing pulse (`strength: 0.30`) + brief chromatic reverse-scrub accent (`reducedMotion`-clamped), `k.bloomPulse(0.55, 0.28)`, pooled `PointLight` (`intensity: 20`, `#FF1F44`), and `k.shake(0.16)`. Every entry in `m.list` snaps instantaneously from `(x0, y0)` to `(x1, y1)` on exact teleport frame (zero interpolated running backward), firing a crisp cleanse-shatter burst at `(x0, y0)` and an emerald-amber HP-restoration spire at `(x1, y1)`.
4. **Beat 4 — Sustained Payload (`210–1100 ms`):** A tilted crimson-amber magnetic tape-reel singularity core (`Gravitational Singularity`: dark `#380814` absorbing tape-hub + counter-rotating `#FF1F44` / `3.2x` `#FFF3B8` magnetic-tape photon rings + `DEPTH_FADE_GLSL` floor contact seam) spins backward around Pager while **converging luminous magnetic ghost-tape ribbons** (`createRibbonTrail` with counter-scrolling `<<` timecode bars) spool visibly backward from every rewound ally's old `(x0, y0)` to their restored `(x1, y1)` with 3 frozen ghost-silhouette snapshots along each tape path.
5. **Beat 5 — Cooling Aftermath (`1100–2000 ms`):** Ghost-tape ribbons reel cleanly into each ally's `(x1, y1)` arrival anchor and erode via curl-flowmap alpha dissolve; 24 seeded glowing red-amber timecode shards (`createShardGeometry`) drift upward and fade; `PointLight` and `ImpactPostPass` singularity lensing return strictly to `0.0`.

**Test Scene Setup**
- Place Pager and Ally 1 (`400 px`), Ally 2 (`850 px`, inside `900 px`), and Ally 3 (`980 px`, outside `900 px`). Record `3.5 s` of live movement trails while dropping Ally 1 HP by `40%` and applying a `slow`/`root` CC (and `suppress` on Ally 2). Cast `R` at `t = 3.5 s` -> verify instant single-frame position snap to `t = 0.5 s` history points for Pager, Ally 1, and Ally 2; HP restoration without loss; cleanse + suppress break; converging magnetic ghost-tapes for all 3; and zero movement or VFX on Ally 3 (`> 900 px`).

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this deterministic jungler engage-and-rollback script (`seed(42)`):
1. **Setup:** Pager at `A`, Ally 1 at `350 px`, Ally 2 at `1050 px` (outside `R`), a `150 px` code-wall ahead, Enemy Dummies 1 & 2 behind wall at `500 px` and `820 px`.
2. **Step 1 (`t = 0.0 s` — `W` Page Everyone):** Fire `W` across `1400 px` piercing both Enemy Dummies. Confirm both carry pulsing `6000 ms` `Paged` head beacons and `30%` slow.
3. **Step 2 (`t = 0.7 s` — `Q` Ping across wall):** Dash `Q` onto Enemy Dummy 1 (`500 px`, crossing wall). Confirm `24 fps` jagged ICMP lightning bridge through wall, `Paged` mark detonation burst (`+30%` true dmg), and `40%` slow.
4. **Step 3 (`t = 1.2 s` — `AA` + `E` Postmortem):** Land `AA` 3-bar signal swipe, then trigger `E` (`270 px`, `150 ms` delay). Confirm `65 ms` clipboard snap-shut hold, blinding white-crimson root-cause rupture, and `800 ms` radial flee on Dummy 1.
5. **Step 4 (`t = 3.2 s` — Simulated Burst Damage + `R` Rollback):** Take `50%` HP burst + root CC on Pager and Ally 1, then cast `R`. Confirm `105 ms` VCR tape-stop hold, 3-frame reverse-scrub lensing climax, instant rewind of Pager and Ally 1 back to `t = 0.2 s` positions with restored HP and cleansed CC, converging luminous ghost-tapes, and zero effect on out-of-range Ally 2.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### Practice Ground Controls & Determinism Hooks
- **Layer Isolation Toggles:** Independent toggles for `ProcRig Pose`, `Telegraph (telegraph.js)`, `Core 3D Mesh (Lightning / SEV-1 Rail / Fault Slabs / Tape Singularity)`, `Paged Beacons & Ghost-Tape Trails`, and `Optical Post`.
- **Scrubbable Timeline (`window.__three.fxDebug`):** Frame-accurate `evaluateAt(t)` (`0.25x–2.0x`, single-frame `1/60 s` stepping to inspect exact frame-N vs frame-(N+1) Rollback snap), deterministic `seed(42)` (`createSeededRng`, zero `Math.random()`), `setPausedForScreenshot(true)` keeping `depthTarget` + `EffectComposer` active, and `setBloomEnabled(true/false)` check.
- **Reduced Motion (`setReducedMotion(true)`):** Clamps `uImpactFrame = 0`, `k.shake = 0`, chromatic reverse-scrub jitter, and `E` Postmortem stark strobe while preserving the full 3D tape-reel singularity, converging rewind ribbons, root-cause slabs, and `900 px` perimeter read.

### Quality Tier Fallback & Hard Budgets
- **Desktop (`high`):** Delta `<= 45` draw calls; `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` floor seams on `E` fault slabs, `W` beam skim, and `R` tape singularity); selective HDR bloom (`threshold: 1.06`, `radius: 0.28`, `strength: 0.32 -> 0.55`); `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** Delta `<= 20` draw calls; `uHasDepth = 0.0` analytic fade fallback; `ImpactPostPass` `'lite'` (radial shockwave + color wash only; bypasses Einstein-ring lensing loop on `R`); `<= 1` pooled `PointLight`.
- **Low-End (`low`):** Direct `gl.render`, `0` lights, high-contrast `#2B1218` / `#FF5252` / `#FFAD33` / `#FFFFFF` silhouettes keep every alert, fear slab, and rewind tape legible without bloom.

### Quantitative & Theme QA Acceptance Gate
- **Zero Allocations & Zero Leaks:** 100-cast stress loop returns `renderer.info.memory.geometries` and `.textures` to `delta === 0`; all `PointLight` intensities and `ImpactPostPass` uniforms return strictly to `0.0`.
- **NaN-Safe GLSL Gate:** Guard all `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`, and `precision highp float;` in depth and singularity lensing fragment shaders.
- **Programmer-Office Theme Check:** Confirm 3-bar Wi-Fi signal swipes, ICMP wall-hop pings, SEV-1 pager broadcast beams, 5-Whys redacted postmortem fissures, and VCR magnetic-tape team rollbacks preserve Bug Smash's SRE on-call humor cleanly alongside arena props and bug bestiary units.
