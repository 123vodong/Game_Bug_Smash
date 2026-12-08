# Three.js AAA VFX Champion Brief: Lex (`lex`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
- **Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)
- **Target Module:** [`src/three/fx/skills/lex.js`](../../../src/three/fx/skills/lex.js)
- **Authoritative Data:** `shared/moba/champions.js` (`CHAMPIONS.lex`), `src/three/units/champions.js` (`LOOK.lex`)

---

## 1. Header & Rig Contract

### 1.1 Champion Identity & Authoritative Simulation Contract
- **ID / Name / Title:** `lex` / **Lex** — *the Lawyer*
- **Role / Lane:** Juggernaut / Top
- **Blurb:** "Bills by the hour. Collects by the stack."
- **Attack Type / Range:** Melee (`125 px`, `1.25 m` at world scale `S = 0.01`)
- **Base Stats (`shared/moba/champions.js`):** HP `640` (+105/lvl), Mana `260` (+28/lvl), AD `64` (+4/lvl), AP `0`, Armor `33` (+4.4/lvl), MR `32` (+1.6/lvl), AS `0.65` (+0.01/lvl), MS `335`
- **Passive Kit (`kit.bleed`):** Basic attacks and abilities apply `Bleed` stacks (max `5`, duration `4000 ms`, `tickMs: 500`, `perHit: 1`, tick damage `1.5 + 0.45/lvl + 0.025 AD` per stack). `R` (`Closing Argument`) requires at least 1 active Bleed stack on an enemy champion, consumes all stacks for true damage plus missing-HP% damage, and detonates all live `exhibit` pins (`1.4x` radius).
- **Authoritative Palette Reference:** Primary `#1F3A6B` (`0x1f3a6b`), Secondary `#D4AF37` (`0xd4af37`); Flair `c2: 0xffe08a`, `g: -2`, `head: SH.CHEVRON`; `ATK_STYLE.lex = { swing: 'slam', hitCol: 0xd4af37, hitSh: SH.HEX }`.

### 1.2 3D Rig & Unified Socket Anchor Map
- **3D Rig Type:** `ProcRig` (`LOOK.lex = ['P:block', null, null]`, `SIZE_K.lex = [1.1, 1.1]`, `WEAPON_STYLE.lex = 'chop'`)
- **Office Gear (`look`):** Navy tailored `suit`, `hat: none`, right-hand `prop: briefcase` (mounted via `gear.js` onto `handslot.r`).
- **Standard 6-Socket Anchor Contract (`units.getSocketWorldPos` / `units.getSocketBasis`):**

| Socket Name | Rig Node / Local Offset | Primary VFX Attachment Role |
| --- | --- | --- |
| `weapon_tip` | Briefcase brass clasp corner on `this.propMesh` (fallback `handslot.r` at `(0, 0, 0.48)`) | Beat 1 gilt charge glint, AA law-tome cleave origin, Q parchment fan apex |
| `hand_r` | `ProcRig` `handslot.r` on `armR` | Heavy briefcase swing pivot, E subpoena scroll launch wrist |
| `hand_l` | `ProcRig` `handslot.l` on `armL` (`(0, -0.55, 0.05)`, `rot.x = PI/2`) | W evidence-folder toss, R gavel-call offhand brace |
| `chest` | `ProcRig` torso core (`chest`) | Reactive Fresnel rim pulse (`units.pulseRim`), E subpoena chest-impact stamp |
| `head` | `ProcRig` head center (`head`) | Bleed stack counter cue alignment, status/CC crown anchor |
| `feet` | `ProcRig` root ground contact (`y = 0.04`) | Authoritative `telegraph.js` cone/dash/pin footprint, E dash rail start, R gavel shockwave base |

### 1.3 Gameplay & Sim Event Contract (`m.k` Wire Fields)
- **`atk` / `hit`:** Melee basic attack swing (`swing: 'slam'`) and target hit; triggers `bleed` stack application (`perHit: 1`).
- **`bleed` (`statusfx.js`):** `{ k: 'bleed', id, n }` — emitted on Bleed application/tick (`n` = `1..5` stacks). Drives crimson legal-ink bleed droplets and stack-scaled target rim glow without duplicating generic circles.
- **`area` (Q `Cross-Examination`):** `{ k: 'area', sid, slot: 'q', shape: 'cone', x, y, a, len: 330, ang: 100 deg, delay: 150, color: 0xd4af37 }` — `lex.js` `q.cast(k, m)` replaces legacy `signature-layers` / `sprites.cast` via `upgraded: true` while preserving `telegraph.js` cone footprint.
- **`obj` / `objEnd` / `pinBoom` (W `Exhibit A`):** `{ k: 'obj', oid, sid, slot: 'w', kind: 'pin', x, y, r: 80, ms: 30000, hiddenAfterMs: 2000, color: 0xffe08a }`, `{ k: 'objEnd', oid, boom }`, `{ k: 'pinBoom', oid, x, y }` — `objects.js` manages persistent stealth lifecycle (visible to allies at `0.55` alpha after `2000 ms`, hidden from enemies); `lex.js` `w.land(k, m, x, y)` renders brass-trimmed Exhibit plinth drop and trip detonation.
- **`dash` (E `Subpoena`):** `{ k: 'dash', sid, slot: 'e', x0, y0, x1, y1, color: 0xc99e47 }` — `lex.js` `e.cast(k, m)` and `e.land(k, m, x, y)` drive the court-summons scroll rail and impact seal.
- **`tgt` + `verdict` + chained `objEnd` (R `Closing Argument`):** `{ k: 'tgt', sid, slot: 'r', x0, y0, x1, y1, color: 0xff5a5a }` paired with `{ k: 'verdict', x, y, n }` (`statusfx.js`) and `{ k: 'objEnd', oid, boom: true }` for every live `exhibit` detonated at `1.4x` radius (`112 px`).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 4, Row 19). `Dark` grounds the silhouette (linear `< 0.35`), `Mid` carries saturated hue (linear `0.50-0.95`), and only `Hot Core` exceeds the `UnrealBloomPass` extraction threshold (`1.06`).

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `lex` AA | Basic Attack (Melee) | `Angular Cone` | Heavy navy-and-gold law-tome cleave sweeping a crisp gilded legal-pad edge arc from `RightHand` | `#12203B` / `#D4AF37` / `#FFF5CC (2.0x)` | Melee 125 px; socket `RightHand` chop | 45ms briefcase heft; brass-gold slash glint; drifting gilt paper flecks |
| `lex` Q | Cross-Examination (`cone`) | `Angular Cone` | Wide 100-degree razor legal-brief fan slicing through targets in three layered gold-and-navy parchment blades that apply 2 Bleed | `#152542` / `#D4AF37` / `#FFECE0 (2.6x)` | Range 330 px, angle 100 deg, delay 150 ms; +2 Bleed stacks | 60ms binder whip-open; sweeping triple-paper shear fan + crimson ink bleed droplets; settling shredded clauses |
| `lex` W | Exhibit A (`place`, pin) | `Architectural Drop` | Armed brass-trimmed evidence-folder plinth with a glowing yellow "EXHIBIT" wax seal that vanishes into stealth until tripped | `#2E240B` / `#FFE26A` / `#FFFFFF (2.4x)` | Range 600 px; pin r 80 px, arm 400 ms, hide 2000 ms, 30s (max 3); +2 Bleed, slow 30% 1200 ms | 50ms evidence stamp; subtle golden seal arm-flash + razor paper-cut burst on trip; floating evidence tags |
| `lex` E | Subpoena (`dash`, toTarget) | `Linear Rail` | Taut crimson-gold sealed court-summons scroll lance firing Lex straight onto the target with spinning wax-seal acceleration rings | `#2B1B0C` / `#C99E47` / `#FFFFFF (2.6x)` | Range 520 px, hitRadius 70 px, stopAtFirst; +1 Bleed, slow 35% 1500 ms | 50ms wax-seal snap; gold-white summons corridor + crisp stamp impact on chest; trailing golden ribbon |
| `lex` R | Closing Argument (`target` + exhibits) | `Architectural Drop` | Monumental glowing crimson-gold judge's gavel descending from overhead onto the bleeding target while every live Exhibit erupts in linked verdict columns | `#3B0E14` / `#FF535A` / `#FFF7CC (3.2x)` | Range 450 px enemyChamp (needs Bleed); consumes Bleed as true dmg + missing HP; detonates exhibits 1.4x; 50% CD refund on kill | 105ms courtroom hush; 3-frame crimson-gold verdict impact frame + seismic shockwave + chained exhibit detonations; cracked brass courtroom seal |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Cycle
- **Cycle Period:** `2.0 s` seamless loop (`evaluateAt(t % 2.0)`), strictly deterministic with zero foot translation (`feet` socket locked to ground contact `y = 0.04`).
- **Body & Squash/Stretch:** Measured corporate-juggernaut breathing (`scaleY: 1.00 -> 1.022`, `scaleXZ: 1.00 -> 0.99`), subtle `4 deg` shoulder shift toward the target dummy while checking a brass pocket-ledger gesture on `hand_l`.
- **Prop Follow-Through:** The navy-and-gold briefcase on `hand_r` lags torso heave by `2 frames` (`33 ms`), swinging `+-5 deg` around its handle pivot with a subtle `#D4AF37` brass latch specular glint once per cycle (`0.18 s` envelope, below bloom threshold `0.85x`).
- **Theme Readability:** Crisp navy suit blocks, gold tie/clasp accents, and rigid briefcase silhouette stay unobscured by ground rings.

### 3.2 Basic Attack (`AA`) — Law-Tome Briefcase Cleave
- **Topology:** `Angular Cone` (`createArcRibbonGeometry` from `vfx-kit/VfxGeometry.js`).
- **Beat 1 (Wind-Up, `0-115 ms`):** Lex draws `hand_r` briefcase back `-38 deg` (`units.triggerCastRecoil(sid, 'atk', 0.45)`), tightening into a `45 ms` briefcase heft hold (`[70 ms, 115 ms]`) with a warm `#D4AF37` glint on `weapon_tip` and subtle `0.6x` gold Fresnel rim pulse.
- **Beat 2-3 (Socket Release & Impact Climax, `115-210 ms`):** Heavy downward-horizontal `115 deg` chop spanning `125 px` (`1.25 m`). Layered double-ribbon cleave: dark `#12203B` navy contrast backing beneath a gilded `#D4AF37` legal-pad edge ribbon with a `2.0x` `#FFF5CC` leading razor line. On target contact: 1-frame brass-gold impact spark (`starGlint` billboard) at target `chest` + `1` crimson `#D02A2A` legal-ink Bleed drop confirming `kit.bleed` stack increment.
- **Beat 4-5 (Follow-Through & Miss Path, `210-460 ms`):** `6` instanced gilt paper flecks (`createShardGeometry`) flutter with `g = -2` drag while the cleave ribbon erodes along its trailing UV via `flowmap` noise. On **miss** (target stepped out of `125 px`), the full briefcase arc and gilt flecks still complete cleanly with zero target hit-flash, zero Bleed drop, and smooth recoil return to idle.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

All shaders enforce NaN-safe guards (`pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`), consume `DEPTH_FADE_GLSL` with `uHasDepth` mobile fallback, use `createSeededRng(seed)` exclusively, and borrow pooled primitives from `k.vfxPool` (zero per-frame heap allocations).

### 4.1 Q — Cross-Examination (`cone`, `fx: 'crossExam'`)
- **Locked Spec:** `Angular Cone` | `#152542` / `#D4AF37` / `#FFECE0 (2.6x)` | Range `330 px` (`3.30 m`), Angle `100 deg`, Delay `150 ms`, `+2` Bleed stacks.
- **Beat 1 — Anticipation (`0-90 ms`):** Lex whips open an accordion legal binder from `hand_r`/`weapon_tip`, pulling torso back `-24 deg` (`recoil(sid, 'q', 0.7)`). Three stacked `#D4AF37` parchment edge glints fan tight at the wrist while `pulseRim(sid, 0xd4af37, 1.1, 0.25)` rims his suit lapels.
- **Beat 2 — Telegraph (`0-90 ms`, authoritative `150 ms` total):** Preserves `telegraph.js` exact `100 deg` x `330 px` cone footprint (`mode: 3`) framed by a crisp ruled legal-pad margin SDF bezel (`createSdfSigilMaterial`, low `0.14` interior alpha so hitboxes stay clear).
- **Beat 3 — Pre-Impact Hold + Climax (`90-150 ms` hold, Climax at `t = 150 ms`):** **`60 ms` binder whip-open hold (`[90 ms, 150 ms]`)** compresses edge brightness to `0.15x` as three page tabs snap taut. At exact `t = 150 ms`, `easeOutExpo` snaps three staggered vertical-offset parchment blades (`y = 0.42 m, 0.68 m, 0.94 m`) across the full `100 deg` arc at `2.6x` `#FFECE0` HDR edge intensity, firing a tight `ImpactPostPass` directional shockwave (`strength: 0.22`) and `bloomPulse(0.42, 0.14)`.
- **Beat 4 — Sustained Payload (`150-420 ms`):** Three-tier layered `createArcRibbonGeometry` blades (navy `#152542` ink-shadow underside, gold `#D4AF37` ruled parchment body, hot `#FFECE0` cutting rim) shear through the cone with 2-phase curl-flowmap ink-line erosion. Every enemy hit spawns `2` sharp crimson `#D02A2A` redline ink Bleed droplets orbiting torso height plus `DEPTH_FADE_GLSL` floor seam graze marks along the `3.30 m` arc perimeter.
- **Beat 5 — Cooling Aftermath (`420-850 ms`):** Parchment blades erode from trailing edge via noise alpha threshold into `14` instanced shredded legal-clause strips tumbling slowly to ground (`g = -2.0`), while the pooled `PointLight` (`#D4AF37`, peak `7.0`) decays monotonically to `0.0`.
- **Test Scene Setup:** Place Dummy A (`200 px`, dead center in cone), Dummy B (`310 px`, near `+-48 deg` inner edge), and Dummy C (`345 px`, just outside range) plus a moving Dummy D strafing across the outer edge at `t = 140 ms`. Verify A & B receive `+2` Bleed stacks and crimson droplets at exact `t = 150 ms`, C receives nothing, and D only triggers if inside the `330 px / 100 deg` arc at `t = 150 ms`.

### 4.2 W — Exhibit A (`place`, `pin`, `fx: 'exhibitPin'`)
- **Locked Spec:** `Architectural Drop` | `#2E240B` / `#FFE26A` / `#FFFFFF (2.4x)` | Range `600 px`, `r: 80 px` (`0.80 m`), `armMs: 400 ms`, `hideAfterMs: 2000 ms`, `ms: 30000 ms`, max `3` active, `+2` Bleed + `30%` slow (`1200 ms`).
- **Beat 1 — Anticipation (`0-80 ms`):** `hand_l` flips a brass-cornered evidence folder with a `#FFE26A` wax seal glint (`pulseRim(sid, 0xffe26a, 0.9, 0.22)`), lofting a pooled 3D folder plinth along a crisp parabolic arc to `(m.x, m.y)`.
- **Beat 2 — Telegraph (`0-400 ms` arming window):** `telegraph.js` renders exact `80 px` (`0.80 m`) radius trigger boundary; an SDF brass evidence-stamp perimeter ring (`createSdfSigilMaterial`) ticks inward over `armMs: 400 ms`.
- **Beat 3 — Pre-Impact Hold + Climax (Plant & Trip Variants):**
  - *Plant Lock (`350-400 ms` -> `400 ms`):* **`50 ms` evidence-stamp compression hold** before the plinth locks into the floor with a `2.4x` `#FFFFFF` wax-seal arm flash and `DEPTH_FADE_GLSL` circular brass base rim.
  - *Enemy Trip (`pinBoom` / `objEnd` with `boom: true`):* Instant-cast compression (`50 ms` snap-open) bursting radial razor-edged parchment blades and crimson Bleed ink at `2.6x` HDR + brief `PointLight` (`#FFE26A`, peak `8.0`, `0.22 s`) and `ImpactPostPass` micro-shock (`0.20`).
- **Beat 4 — Sustained Payload (`400 ms - 30000 ms`):** Sculpted dark-bronze (`#2E240B`) beveled evidence folder plinth with floating gold `"EXHIBIT"` wax-seal prism (`0.32 m` height). At `t = 2000 ms` (`hideAfterMs`), stealth transition smoothly dissolves opacity to `0.0` for enemies and `0.55` translucent blueprint-wireframe for allies (matching `objects.js` team stealth contract). Placing a 4th Exhibit cleanly dissolves the oldest plinth with a quiet paper-fold fade (`boom: false`).
- **Beat 5 — Cooling Aftermath (`400 ms` on trip/expiry):** On trip, `10` floating numbered evidence-tag shards drift upward and alpha-erode; on silent expiry, the wax seal extinguishes cleanly and floor scorch decal fades to `0.0`.
- **Test Scene Setup:** Plant 3 Exhibits in a triangle (`350 px` apart), wait `2.2 s` to verify enemy-team stealth hide vs ally-team `0.55` translucent read; plant a 4th Exhibit to verify oldest eviction; walk an enemy dummy into an armed Exhibit (triggers `+2` Bleed, `30%` slow `1200 ms`, razor paper-cut burst) and walk another dummy through an unarmed Exhibit at `t = 250 ms` (must not trigger until `400 ms`).

### 4.3 E — Subpoena (`dash`, `toTarget`, `fx: 'subpoena'`)
- **Locked Spec:** `Linear Rail` | `#2B1B0C` / `#C99E47` / `#FFFFFF (2.6x)` | Range `520 px`, `hitRadius: 70 px`, `stopAtFirst: true`, `+1` Bleed, `35%` slow (`1500 ms`).
- **Beat 1 — Anticipation (`0-50 ms` compressed instant dash):** Lex snaps `hand_r` forward unrolling a taut crimson-gold court summons (`recoil(sid, 'e', 0.6)`), triggering a `50 ms` wax-seal snap hold at origin `(x0, y0)` with an inward golden bracket contraction around `feet`.
- **Beat 2 — Telegraph (`0-50 ms`):** Crisp `70 px` half-width summons corridor guideline (`kit.line` / SDF parallel docket rails) projects from `(x0, y0)` toward `(x1, y1)` matching exact `hitRadius: 70 px` and max `520 px` reach.
- **Beat 3 — Pre-Impact Hold + Climax (Arrival at `x1, y1`):** At contact (`stopAtFirst` or max range), **`50 ms` wax-seal snap** culminates in a 2-frame `2.6x` `#FFFFFF` court-stamp flash squarely on target `chest`, accompanied by a crisp radial `ImpactPostPass` ring (`0.24`), `bloomPulse(0.45, 0.14)`, and `PointLight` (`#C99E47`, peak `9.0`, `0.24 s`).
- **Beat 4 — Sustained Payload (`dash flight + 280 ms`):** Collimated `createBeamGeometry` crimson-gold summons scroll lance wraps Lex during transit, threaded through `4` spinning beveled `createMuzzleRingGeometry` wax-seal accelerator hoops spaced evenly along `(x0, y0) -> (x1, y1)` and a dynamic `createRibbonTrail` golden court ribbon anchored to `chest`. Target hit spawns `+1` crimson Bleed ink flare and gold `35%` slow ankle ribbon for `1500 ms`.
- **Beat 5 — Cooling Aftermath (`280-780 ms`):** Accelerator rings stall and dissolve via curl-flowmap threshold; trailing golden docket ribbon erodes backward from origin; pooled light returns smoothly to `0.0`.
- **Test Scene Setup:** Place Target A at `480 px` (direct hit), then place Minion B at `240 px` blocking the line to Target A to confirm `stopAtFirst: true` halts the lance and chest-stamp cleanly on B. Run a third case targeting a moving dummy straddling `520 px` max range.

### 4.4 R — Closing Argument (`target` + `exhibits`, `fx: 'closingArg'`)
- **Locked Spec:** `Architectural Drop` | `#3B0E14` / `#FF535A` / `#FFF7CC (3.2x)` | Range `450 px` enemyChamp (`needBleed: true`), consumes Bleed stacks (`1..5`) as true damage + `3%` missing HP per stack, detonates all live `exhibit` pins at `1.4x` radius (`112 px`, `+1` Bleed), `50%` CD refund on kill.
- **Beat 1 — Anticipation (`0-120 ms`):** Lex slams briefcase upright (`recoil(sid, 'r', 1.0)`), pulsing a high-contrast `#FF535A` crimson-gold Fresnel rim (`pulseRim(sid, 0xff535a, 1.6, 0.45)`). Every Bleed stack (`1..5`) on the target pulls upward along taut `#FF535A` verdict filaments into an overhead `3.4 m` focal point directly above the target champion; simultaneously, thin golden docket-tether lines snap from the target to every live Exhibit A plinth on the map.
- **Beat 2 — Telegraph (`0-180 ms`):** Authoritative courtroom seal SDF ring (`createSdfSigilMaterial`) projects beneath the target, while every live Exhibit expands a crisp `1.4x` (`112 px` / `1.12 m`) outer warning perimeter ring (`telegraph.js` parity) showing exact chain-detonation radius.
- **Beat 3 — Pre-Impact Hold + Climax (`180-285 ms` hold, Climax at `t = 285 ms`):** **`105 ms` courtroom hush hold (`[180 ms, 285 ms]`)** freezes the monumental dark-obsidian-and-crimson (`#3B0E14` / `#FF535A`) judge's gavel poised at apex while all Bleed filaments implode silently into the gavel head (`holdDip -> 0.08`). At `t = 285 ms`, the gavel slams vertically onto target `feet` with a **3-frame `3.2x` `#FFF7CC` crimson-gold verdict impact frame** (`ImpactPostPass` shockwave `0.42` + brief monochrome-gold accent frame, disabled under `reducedMotion`), `bloomPulse(0.55, 0.22)`, `shake(0.18)`, and pooled `PointLight` (`#FF535A`, peak `16.0`). Simultaneously (`+35 ms` stagger), every live Exhibit erupts into a vertical `#FF535A` / `#FFF7CC` verdict pillar (`112 px` radius).
- **Beat 4 — Sustained Payload (`285-720 ms`):** Monumental 3D beveled gavel head + brass sounding-block anvil mesh grounded with a `DEPTH_FADE_GLSL` glowing floor fracture seam (`uHasDepth = 1.0`), ringed by `5` radial scales-of-justice shock arcs scaled by consumed Bleed stack count (`1..5`). If the cast executes the target (`killRefund: 0.5`), a bright `#D4AF37` brass `"CASE CLOSED"` seal ring flashes back to Lex's `chest` confirming the `50%` CD refund.
- **Beat 5 — Cooling Aftermath (`720-1650 ms`):** Gavel and Exhibit pillars erode upward via 2-phase curl-flowmap dissolve from molten `#FFF7CC` rim to `#3B0E14` charred soot; a cracked brass courtroom floor seal fades smoothly over `900 ms` while `24` crimson-gold verdict embers drift downward and `PointLight` + `ImpactPostPass` uniforms return strictly to `0.0`.
- **Test Scene Setup:** Configure 3 test cases: (1) Unbled target dummy (confirm `needBleed: true` gate blocks cast with clean UI/deny cue, zero VFX leak); (2) Target with `5` Bleed stacks + `3` live Exhibits surrounding a second dummy at `100 px` from an Exhibit (confirm `1.4x` = `112 px` chain detonation hits second dummy and applies `+1` Bleed); (3) Low-HP target executed by R (confirm `50%` CD refund return flash onto Lex).

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this deterministic end-to-end combat script (`seed(42)`) against Enemy Dummy A (champion) and Enemy Dummy B (champion, `180 px` flank) to validate full state transitions, Bleed stack math, and Exhibit chaining:

1. **Setup (`t = 0.0 s`):** Place Lex at origin `A`, Dummy A at `(420 px, 0)`, Dummy B at `(540 px, 110 px)`. Zero active Bleed stacks, `0/3` Exhibits.
2. **W Plant (`t = 0.2 s`):** Cast **W (`Exhibit A`)** at `(460 px, 60 px)` (between A and B). Verify `400 ms` arming telegraph, `50 ms` stamp lock, and stealth fade at `t = 2.2 s`. Plant a second Exhibit at `(360 px, -40 px)`.
3. **E Engage (`t = 2.5 s`):** Cast **E (`Subpoena`)** targeting Dummy A. Confirm `520 px` scroll rail, `70 px` chest impact, `+1` Bleed stack (`1/5`), and `35%` slow (`1500 ms`).
4. **AA + Q Bleed Ramp (`t = 2.8 s -> 3.4 s`):** Execute **AA** (`2/5` Bleed), immediately follow with **Q (`Cross-Examination`)** covering both A and B (`100 deg` cone, `150 ms` delay, `60 ms` hold). Confirm Dummy A reaches `4/5` Bleed and Dummy B gains `2/5` Bleed; weave one final **AA** on Dummy A (`5/5` max Bleed).
5. **R Verdict Execution (`t = 3.9 s`):** Cast **R (`Closing Argument`)** on 5-stack Dummy A. Verify all 5 crimson Bleed threads pull into the overhead gavel, `105 ms` courtroom hush hold, 3-frame `3.2x` HDR slam consuming all 5 stacks on A, and synchronized `+35 ms` chain-detonation of both live Exhibits at `1.4x` (`112 px`) radius catching Dummy B (`+1` Bleed -> `3/5`). Confirm clean `50%` CD refund pulse if Dummy A HP crosses `0`.
6. **Reset (`t = 6.0 s`):** Verify all pooled lights (`0.0`), `ImpactPostPass` uniforms (`0.0`), Exhibit objects (`0/3`), and Bleed overlays clear with zero orphaned meshes.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Practice Ground Layer Toggles & Timeline Controls
- **Layer Isolation Toggles:** Independent switches for (1) Caster Pose & Recoil, (2) Authoritative `telegraph.js` Hitbox Footprint, (3) Core 3D Topology Mesh, (4) Secondary Trails / Instanced Debris / Bleed Ink, and (5) Optical `ImpactPostPass` & Selective Bloom (`setBloomEnabled(bool)`).
- **Scrubbable Determinism (`window.__three.fxDebug`):**
  - `seed(n)`: Reproducible `createSeededRng(n)` for every paper fleck, Bleed droplet, and gavel crack (`Math.random()` strictly banned).
  - `evaluateAt(t)`: Exact parametric age evaluation supporting `0.25x-2.0x` playback speed and single-frame `1/60 s` stepping across all 5 beats without Euler drift.
  - `setPausedForScreenshot(true)`: Freezes timeline advancement while keeping `depthTarget` pre-pass and `EffectComposer` live for frame-accurate Beat 1/2/3a/3b/4/5 capture.
  - `setReducedMotion(true)`: Clamps `uImpactFrame = 0`, disables camera shake (`shake = 0`) and chromatic aberration, preserving all 3D legal-prop silhouettes, telegraphs, and soft color washes.

### 6.2 Quality Tier Fallbacks & Performance Budgets
- **Desktop (`high`):** `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` floor contact seams on Q cone, W plinth, R gavel), selective bloom (`threshold: 1.06`, `radius: 0.28`, `strength: 0.32 -> 0.55` climax), full `ImpactPostPass`, `<= 45` VFX draw-call delta over idle, `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** `uHasDepth = 0.0` (analytic distance fade fallback), `impactMode: 'lite'` (radial shockwave + color wash only, zero Voronoi/lensing loops), halved shard counts, `<= 20` draw-call delta, `<= 1` pooled `PointLight`.
- **Low-End (`low`):** Direct `gl.render`, `bloom: false`, `impactMode: 'off'`, `0` VFX lights; every silhouette (`Angular Cone` brief fan, `Architectural Drop` Exhibit plinth & gavel, `Linear Rail` summons scroll) must still read crisply via `Dark / Mid` value contrast alone.

### 6.3 Automated QA & Programmer-Office Theme Checklist
- **Zero Resource Leaks:** 100 consecutive Q/W/E/R casts must return `renderer.info.memory.geometries` and `.textures` to exact baseline (`delta === 0`) with zero WebGL console warnings or feedback loops.
- **Zero NaN Bloom Blackouts:** Bloom-ON vs Bloom-OFF climax capture on R (`3.2x` HDR) verifies non-zero luma and zero `NaN` corruption across all shader passes.
- **Programmer-Office Theme Audit:** Confirm briefcase cleave, ruled legal-brief parchment blades, wax-sealed Exhibit A evidence folders, court-summons scroll lance, and judge's gavel read unmistakably as corporate legal warfare with zero generic medieval swords or arcane runes, while leaving office world props (`codewalls.js`, monitors, bugs) fully legible.
