# Three.js AAA VFX Champion Brief: Mod (`mod`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
- **Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)
- **Target Module:** [`src/three/fx/skills/mod.js`](../../../src/three/fx/skills/mod.js)
- **Authoritative Data:** `shared/moba/champions.js` (`CHAMPIONS.mod`), `src/three/units/champions.js` (`LOOK.mod`)

---

## 1. Header & Rig Contract

### 1.1 Champion Identity & Authoritative Simulation Contract
- **ID / Name / Title:** `mod` / **Mod** — *the Community Moderator*
- **Role / Lane:** Warden / Support
- **Blurb:** "Closes threads. Opens a very large cooldown."
- **Attack Type / Range:** Ranged (`460 px`, `4.60 m` at world scale `S = 0.01`)
- **Base Stats (`shared/moba/champions.js`):** HP `545` (+88/lvl), Mana `410` (+44/lvl), AD `45` (+2.6/lvl), AP `0`, Armor `24` (+3.5/lvl), MR `30` (+1.2/lvl), AS `0.62` (+0.01/lvl), MS `330`
- **Kit Mechanics:** Defensive anti-dive / anti-projectile Warden with visible area-denial **Q (`Flag Post`)** pins (up to `3` active, `25 s`, `champOnly`, `Spotted` `3000 ms`), projectile-absorbing **W (`Rules of Engagement`)** firewall (`420x28 px`, `3500 ms`, integrity `220 + 45/lvl + 0.8 AP`, `-1s` W CD per absorbed projectile up to `3s`), targeted **E (`Mute`)** `1100 ms` silence, and **R (`Community Guidelines`)** `360 px` radius `4500 ms` grounding no-fly zone blocking all dashes, blinks, swaps, and Flash (`lingerMs: 350 ms`).
- **Authoritative Palette Reference:** Primary `#7A8AA0` (`0x7a8aa0`), Secondary `#E04848` (`0xe04848`); Flair `c2: 0xffffff`, `g: -3`, `v: 0.9`, `sz: 1.1`, `head: SH.HEX`; `ATK_STYLE.mod = { head: SH.HEX, speed: 1500, size: 0.25, tLen: 2.1, tW: 0.9, spin: 3, hitCol: 0xe04848, hitSh: SH.HEX }`.

### 1.2 3D Rig & Unified Socket Anchor Map
- **3D Rig Type:** `ProcRig` (`LOOK.mod = ['P:robot', null, null]`, `SIZE_K.mod = [1.05, 1.0]`, `WEAPON_STYLE.mod = 'slam'`)
- **Office Gear (`look`):** Moderator `hoodie`, `hat: headset`, right-hand `prop: hammer` (heavy ban-hammer mounted via `gear.js` onto `handslot.r`).
- **Standard 6-Socket Anchor Contract (`units.getSocketWorldPos` / `units.getSocketBasis`):**

| Socket Name | Rig Node / Local Offset | Primary VFX Attachment Role |
| --- | --- | --- |
| `weapon_tip` | Ban-hammer head face on `this.propMesh` (fallback `handslot.r` `(0, 0, 0.48)`) | AA moderation-badge launch, Q flag-stake toss, R lockdown slam driver |
| `hand_r` | `ProcRig` `handslot.r` on `armR` | Hammer slam pivot, E acoustic-mute snap gesture |
| `hand_l` | `ProcRig` `handslot.l` on `armL` (`(0, -0.55, 0.05)`, `rot.x = PI/2`) | W firewall projection palm, headset mic-mute control |
| `chest` | `ProcRig` torso core (`chest`) | Reactive Fresnel rim pulse (`units.pulseRim`), W projectile-absorb CD-shave return spark |
| `head` | `ProcRig` headset visor (`head`) | Target `Mute` crossed-microphone core and `Spotted` alert alignment |
| `feet` | `ProcRig` root ground contact (`y = 0.04`) | Authoritative `telegraph.js` pin/firewall/zone alignment, `DEPTH_FADE_GLSL` firewall & stanchion base |

### 1.3 Gameplay & Sim Event Contract (`m.k` Wire Fields)
- **`atk` / `hit`:** Ranged basic attack (`speed: 1500`, `460 px` range) flicking steel-grey moderation-badge disks from `weapon_tip`.
- **`obj` / `objEnd` / `pinBoom` (Q `Flag Post`):** `{ k: 'obj', oid, sid, slot: 'q', kind: 'pin', x, y, r: 90, ms: 25000, hiddenAfterMs: 0, color: 0xe04848 }` (`champOnly: true`, `armMs: 300 ms`, always visible) and `{ k: 'objEnd', oid, boom }` / `{ k: 'pinBoom', oid, x, y }`. `objects.js` tracks persistent pins (max `3`); `mod.js` `q.land(k, m, x, y)` renders the crimson pennant flagpole drop and trip spotlight flare (`upgraded: true`).
- **`obj` / `objHit` / `objEnd` (W `Rules of Engagement`):** `{ k: 'obj', oid, sid, slot: 'w', kind: 'firewall', x, y, x2, y2, thick: 28, ms: 3500, color: 0x9fb4d0 }` paired with `{ k: 'objHit', x, y }` (`statusfx.js`) on every enemy projectile absorbed. `mod.js` `w.cast(k, m)` / `w.land(k, m, x, y)` raises the curved faceted hex-shield firewall and fires crimson impact ripples + CD-shave pulses back to Mod's `chest`.
- **`tgt` + `cc` (E `Mute`):** `{ k: 'tgt', sid, slot: 'e', x0, y0, x1, y1, color: 0x8893a6 }` paired with `{ k: 'cc', id, type: 'silence', ms: 1100 }`. `mod.js` `e.cast(k, m)` / `e.land(k, m, x, y)` collapses the acoustic-vacuum dampening sphere into a crossed-microphone silence core over target `head`.
- **`zone` + `trapEnd` + `deny` (R `Community Guidelines`):** `{ k: 'zone', tid, sid, slot: 'r', x, y, r: 360, delay: 300, ms: 4500, tickMs: 250, color: 0xe04848 }` paired with `{ k: 'deny', id }` (`statusfx.js`) whenever an enemy inside attempts a dash, blink, swap, or Flash, and `{ k: 'trapEnd', tid }` on expiry. `mod.js` `r.cast(k, m)` / `r.land(k, m, x, y)` drops the octagonal no-fly laser-stanchion perimeter.

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 4, Row 24). Only `Hot Core` outputs exceed `1.06` for selective `UnrealBloomPass`.

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `mod` AA | Basic Attack (Ranged) | `Linear Rail` | Steel-grey moderation-badge disk trailing a crisp warning-red edge tracer from `RightHand` | `#1F2733` / `#7A8AA0` / `#FFD6D6 (2.0x)` | Ranged 460 px; socket `RightHand` -> target | 30ms badge flick; metallic grey-red spark; fading rule-tick |
| `mod` Q | Flag Post (`place`, pin) | `Architectural Drop` | Visible tall crimson pennant flagpole anchored in a steel thread-marker base that snaps into a spotlight flare when an enemy champion steps on it | `#361214` / `#E04848` / `#FFFFFF (2.5x)` | Range 650 px; pin r 90 px, arm 300 ms, visible, 25s (max 3), champOnly; Spotted 3000 ms | 45ms pole plant; flapping crimson pennant + loud siren-flare pop on trip; settling red ash |
| `mod` W | Rules of Engagement (`place`, firewall) | `Curved Refractive Dome/Wall` | Curved faceted slate-blue translucent firewall barrier etched with crisp hex-shield honeycomb panels that flashes crimson on every absorbed projectile | `#1E2838` / `#9FB4D0` / `#FFFFFF (2.7x)` | Range 450 px; len 420 px, thick 28 px, 3500 ms; absorbs projectiles up to integrity (-1s CD/absorb, max 3s) | 60ms barrier raise; Fresnel glass firewall with `DEPTH_FADE_GLSL` floor seam + ripple on block; shattering blue-glass shards |
| `mod` E | Mute (`target`, silence) | `Gravitational Singularity` | Acoustic-vacuum dampening sphere collapsing sound into a dark crossed-microphone silence core directly over the enemy champion | `#222938` / `#8893A6` / `#FFE0E0 (2.6x)` | Range 600 px enemyChamp; silence 1100 ms | 55ms audio-cut implosion; crisp crossed-mic photon-ring snap + dark acoustic compression; hovering mute emblem |
| `mod` R | Community Guidelines (`zone`, ground) | `Orthogonal Cage` | Massive crimson-slate octagonal no-fly airspace perimeter framed by angled anti-dash laser stanchions and bold crossed-arrow ground stencils | `#360E14` / `#E04848` / `#FFFFFF (3.0x)` | Range 700 px, radius 360 px, delay 300 ms, 4500 ms, tick 250 ms; grounds all dashes/blinks/Flash | 90ms lockdown buzzer; 2-frame crimson perimeter drop + glowing anti-flight tether beams on dash attempts; cooling stenciled floor borders |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Cycle
- **Cycle Period:** `2.0 s` vigilant sentinel loop (`evaluateAt(t % 2.0)`), with robot chassis feet locked cleanly to `y = 0.04` (zero drift).
- **Body & Squash/Stretch:** Measured mechanical torso scan (`+-8 deg` head/headset sweep left-right, `scaleY: 1.00 -> 1.015`) while resting the ban-hammer upright in `hand_r` and tapping the headset mute-boom once per cycle with `hand_l`.
- **Prop Follow-Through:** Ban-hammer head lags torso rotation by `2 frames` (`33 ms`); a tiny `#E04848` status LED on the headset blinks cleanly once every `2.0 s` (`0.75x`, below bloom threshold).

### 3.2 Basic Attack (`AA`) — Moderation-Badge Disk
- **Topology:** `Linear Rail` (spinning beveled hexagonal moderation-badge disk + crisp warning-red edge `createRibbonTrail`).
- **Beat 1 (Wind-Up, `0-80 ms`):** `hand_r` snaps back (`recoil(sid, 'atk', 0.35)`), executing a **`30 ms` badge-flick hold** (`[50 ms, 80 ms]`) with a metallic `#7A8AA0` / `#FFD6D6` rim glint at `weapon_tip`.
- **Beat 2-3 (Release, Flight & Impact):** Travels at `1500 px/s` up to `460 px` (`307 ms` max flight) — dark `#1F2733` steel badge core, `#7A8AA0` brushed bezel, and `2.0x` `#FFD6D6` warning-red leading edge tracer. On hit: crisp metallic grey-red spark (`starGlint`) on target `chest`.
- **Beat 4-5 (Aftermath & Miss Path, `220 ms`):** `4` tiny steel-red rule-ticks fall cleanly (`g = -3.0`). On **miss**, the badge disk completes `460 px` travel and dissolves cleanly without any hit-flash on target.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

All shaders enforce NaN-safe GLSL (`pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`), `DEPTH_FADE_GLSL` seams (`uHasDepth`), `createSeededRng(seed)`, and pooled `k.vfxPool` handles.

### 4.1 Q — Flag Post (`place`, `pin`, `fx: 'flagPin'`)
- **Locked Spec:** `Architectural Drop` | `#361214` / `#E04848` / `#FFFFFF (2.5x)` | Range `650 px`, `r: 90 px` (`0.90 m`), `armMs: 300 ms`, always visible (`hideAfterMs: 0`), `25 s` lifetime, max `3` active, `champOnly: true`, `Spotted` `3000 ms`.
- **Beat 1 — Anticipation (`0-70 ms`):** `hand_r` swings ban-hammer to launch a folded steel flagpole stake (`recoil(sid, 'q', 0.5)`, `pulseRim(sid, 0xe04848, 0.9, 0.2)`).
- **Beat 2 — Telegraph (`0-300 ms` arming window):** Authoritative `telegraph.js` exact `90 px` (`0.90 m`) trigger circle locks visibly for **both** teams (`hideAfterMs: 0`) with a crimson arming progress ring closing over `armMs: 300 ms`.
- **Beat 3 — Pre-Impact Hold + Climax (Plant & Trip Variants):**
  - *Pole Plant (`255-300 ms` -> `300 ms`):* **`45 ms` pole-plant lock hold** drives the steel thread-marker base solidly into the arena with a crisp `#FFFFFF` lock flash and `DEPTH_FADE_GLSL` base collar.
  - *Champion Trip (`pinBoom` / `objEnd` with `boom: true`):* Instant-cast snap (`45 ms` flare compression) bursting a loud `2.5x` `#FFFFFF` / `#E04848` vertical siren-spotlight flare (`1.8 m` tall), firing `ImpactPostPass` ring (`0.22`), `PointLight` (`#E04848`, peak `9.0`, `0.24 s`), and planting a crisp `3000 ms` `Spotted` beacon above the enemy champion's `head`.
- **Beat 4 — Sustained Payload (`300 ms - 25000 ms`):** Tall steel-pole (`#361214`) anchored in a heavy octagonal thread-marker plinth flying a softly fluttering crimson `#E04848` pennant cloth (vertex-wave shader using seeded phase). Minions walking over the `90 px` circle do not trigger it (`champOnly: true`); planting a 4th Flag Post cleanly folds and dissolves the oldest pole (`boom: false`).
- **Beat 5 — Cooling Aftermath (`400 ms` on trip/expiry):** On trip, crimson spotlight beams retract into `10` settling red ash flakes (`g = -3.0`); on silent expiry, flagpole lowers smoothly into ground seam and lights return to `0.0`.
- **Test Scene Setup:** Plant 3 Flag Posts (`250 px` apart). Walk an enemy Minion directly across Flag 1 (verify `champOnly: true` ignores minion). Walk an enemy Champion across Flag 1 at `t = 200 ms` (still arming, no trip), then across Flag 2 at `t = 500 ms` (armed -> triggers siren-flare pop + `3000 ms` `Spotted` mark). Plant a 4th Flag Post to confirm oldest eviction.

### 4.2 W — Rules of Engagement (`place`, `firewall`, `fx: 'ruleWall'`)
- **Locked Spec:** `Curved Refractive Dome/Wall` | `#1E2838` / `#9FB4D0` / `#FFFFFF (2.7x)` | Range `450 px`, `len: 420 px` (`4.20 m`), `thick: 28 px` (`0.28 m`), `orient: 'perp'`, `ms: 3500 ms`, `maxActive: 1`, integrity `220 + 45/lvl + 0.8 AP`, absorbs enemy projectiles (`-1s` W CD per absorb, max `3s`).
- **Beat 1 — Anticipation (`0-60 ms`):** Mod thrusts `hand_l` palm forward perpendicular to aim (`recoil(sid, 'w', 0.6)`, `pulseRim(sid, 0x9fb4d0, 1.1, 0.25)`), snapping twin `#1E2838` steel-blue emitter pylons into place at both ends of the `4.20 m` span.
- **Beat 2 — Telegraph (`0-60 ms`):** Authoritative `420x28 px` (`4.20 m x 0.28 m`) `telegraph.js` perpendicular footprint illuminates cleanly on the arena floor.
- **Beat 3 — Pre-Impact Hold + Climax (`60 ms` barrier raise + `objHit` absorb ripples):**
  - *Raise Climax (`60 ms`):* **`60 ms` barrier-raise compression hold** snaps the curved faceted slate-blue translucent firewall upward to `1.45 m` height with a `2.7x` `#FFFFFF` top-bezel ignition flash, crisp `DEPTH_FADE_GLSL` glowing floor seam (`uHasDepth = 1.0`), and `PointLight` (`#9FB4D0`, peak `8.5`, `0.22 s`).
  - *Projectile Absorb (`objHit` event):* At exact impact coordinate `(m.x, m.y)`, a concentric `#E04848` crimson warning hex-ripple flares across the honeycomb panels (`2.4x` `#FFFFFF` center spark), while a crisp slate-cyan `-1s CD` pulse zips back to Mod's `chest` (up to `3` shaves). Integrity depletion cracks the hex seams progressively (`< 50%` integrity shows glowing amber-red stress fractures).
- **Beat 4 — Sustained Payload (`60-3500 ms`):** Faceted slightly convex `Curved Refractive Dome/Wall` (`createEnergyDomeGeometry` curved panel slice, dark `#1E2838` structural ribs, translucent `#9FB4D0` Fresnel glass etched with hex-shield honeycomb SDF pattern, 2-phase curl-flowmap scan shimmer, `DEPTH_FADE_GLSL` floor seam).
- **Beat 5 — Cooling Aftermath (`350 ms` on break or `3500 ms` expiry):** On integrity break, `16` instanced faceted blue-glass shards (`createShardGeometry`) burst cleanly away from the final hit point (`g = -3.0`) and alpha-erode; on calm `3500 ms` expiry, the hex panels power down top-to-bottom into the floor seam and lights fade to `0.0`.
- **Test Scene Setup:** Place Mod facing Ranged Enemy Dummy A (`550 px` away). Raise W (`420x28 px` perpendicular wall) between them; fire 3 enemy skillshots into the firewall (verify each emits a crimson hex-ripple at exact `(m.x, m.y)` and zips a `-1s` CD pulse back to Mod), then fire a heavy 4th shot exceeding integrity to verify shattering blue-glass break vs a clean `3500 ms` unharmed expiry.

### 4.3 E — Mute (`target`, `silence`, `fx: 'muteHammer'`)
- **Locked Spec:** `Gravitational Singularity` | `#222938` / `#8893A6` / `#FFE0E0 (2.6x)` | Range `600 px` enemyChamp, `silence: 1100 ms`.
- **Beat 1 — Anticipation (`0-55 ms` instant-cast compression):** Mod snaps `hand_r` hammer upright toward target (`recoil(sid, 'e', 0.55)`, `pulseRim(sid, 0x8893a6, 1.0, 0.22)`), projecting an immediate thin acoustic-cut beam to target `head`.
- **Beat 2 — Telegraph (`0-55 ms`):** Crisp `0.95 m` concentric waveform ring snaps around the target champion as radial soundwave ticks compress violently inward.
- **Beat 3 — Pre-Impact Hold + Climax (`55 ms` audio-cut implosion):** **`55 ms` acoustic-vacuum implosion hold** collapses all soundwave rings inward into a pitch-dark `#222938` dampening core directly above target `head` (`holdDip -> 0.08`), snapping out into a crisp `2.6x` `#FFE0E0` crossed-microphone photon-ring flash, compact `ImpactPostPass` singularity pinch (`0.26`, disabled under `reducedMotion`), `bloomPulse(0.44, 0.14)`, and `PointLight` (`#8893A6`, peak `9.0`, `0.22 s`).
- **Beat 4 — Sustained Payload (`55-1155 ms`, matching `1100 ms` silence):** Dark translucent acoustic-vacuum dampening sphere (`#222938` absorbing interior + `#8893A6` subtle Fresnel shell) frames a crisp hovering 3D crossed-microphone mute emblem (`#FFE0E0` slash bar) rotating cleanly above target `head` for the exact `1100 ms` silence duration.
- **Beat 5 — Cooling Aftermath (`1155-1500 ms`):** Dampening sphere pops gently outward in `6` muted grey-red waveform rings that alpha-erode smoothly while pooled light returns to `0.0`.
- **Test Scene Setup:** Cast E on Enemy Champion Dummy A at `560 px` while Dummy A is channeling or attempting a skill cast. Confirm `55 ms` acoustic implosion, crisp `1100 ms` hovering crossed-microphone silence sphere over `head`, and clean release at `t = 1155 ms`.

### 4.4 R — Community Guidelines (`zone`, `ground`, `fx: 'noFlyZone'`)
- **Locked Spec:** `Orthogonal Cage` | `#360E14` / `#E04848` / `#FFFFFF (3.0x)` | Range `700 px`, radius `360 px` (`3.60 m`), `delay: 300 ms`, `duration: 4500 ms`, `tickMs: 250 ms`, grounding (`lingerMs: 350 ms`, blocks all dashes, blinks, swaps, and Flash).
- **Beat 1 — Anticipation (`0-210 ms`):** Mod slams ban-hammer overhead (`recoil(sid, 'r', 1.0)`, `pulseRim(sid, 0xe04848, 1.6, 0.45)`) dropping `8` angled steel-crimson laser stanchion pylons around the `360 px` (`3.60 m`) octagon perimeter at `(m.x, m.y)`.
- **Beat 2 — Telegraph (`0-210 ms`, authoritative `300 ms` total):** Authoritative `telegraph.js` exact `360 px` (`3.60 m`) radius circle overlaid with crisp octagonal stanchion sockets and bold crossed-arrow no-fly ground stencils (`createSdfSigilMaterial`, low interior alpha `0.15` so teamfight silhouettes remain unmistakable).
- **Beat 3 — Pre-Impact Hold + Climax (`210-300 ms` hold, Climax at `t = 300 ms`):** **`90 ms` lockdown-buzzer hold (`[210 ms, 300 ms]`)** suspends all 8 stanchions `0.25 m` above their floor sockets while crimson warning beams contract inward (`holdDip -> 0.10`). At exact `t = 300 ms`, all 8 pylons lock into the arena in a **2-frame `3.0x` `#FFFFFF` / `#E04848` crimson perimeter slam**, triggering a wide radial `ImpactPostPass` shockwave (`0.38` + brief crimson-slate accent, clamped off under `reducedMotion`), `bloomPulse(0.54, 0.20)`, `shake(0.16)`, and pooled `PointLight` (`#E04848`, peak `15.0`).
- **Beat 4 — Sustained Payload (`300-4800 ms`, `4500 ms` active + `250 ms` tick):** Eight angled `#360E14` / `#E04848` anti-dash laser stanchions span twin horizontal crimson laser rails around the exact `3.60 m` perimeter with `DEPTH_FADE_GLSL` floor contact seams (`uHasDepth = 1.0`) and a clean central crossed-arrow no-fly floor stencil pulsing softly on every `250 ms` authoritative tick. Whenever an enemy inside triggers a **`deny` event** (attempting any dash, blink, swap, or Flash), two taut `2.8x` `#FFFFFF` / `#E04848` anti-flight laser tether beams snap from the nearest stanchions onto their `feet` for `350 ms` with a crisp crimson `X` lock flash.
- **Beat 5 — Cooling Aftermath (`4500-5300 ms`):** Horizontal laser rails power down sequentially around the octagon over `300 ms`, stanchions retract cleanly into the floor, stenciled floor borders erode via 2-phase curl flowmap into dark `#360E14` scorch ticks, and pooled lights + `ImpactPostPass` uniforms return strictly to `0.0`.
- **Test Scene Setup:** Place Mobile Enemy Dummy A (equipped with dash/Flash) inside the `360 px` octagon and Dummy B at `385 px` (outside). Trigger a dash/Flash attempt on Dummy A at `t = 1.2 s` and `t = 2.5 s` (verify `deny` anti-flight tether beams snapping from stanchions to Dummy A's `feet`), walk Dummy A out at `t = 3.5 s` (verify `350 ms` ground linger clears cleanly), and verify Dummy B outside `360 px` can dash freely.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this deterministic anti-dive Warden sequence (`seed(42)`) defending Ally Carry F against Diver Dummy A and Ranged Carry Dummy B:

1. **Q Perimeter Trap (`t = 0.0 s`):** Plant **Q (`Flag Post`)** in the flanking choke (`500 px` away). Wait `350 ms` to confirm `300 ms` arming completion and fluttering visible crimson pennant.
2. **Flag Trip + R Lockdown (`t = 0.6 s -> 0.8 s`):** Diver Dummy A steps onto the `90 px` Flag Post (confirm crimson siren-flare pop + `3000 ms` `Spotted` mark), then immediately drop **R (`Community Guidelines`)** (`360 px` radius, `300 ms` delay) directly over Dummy A. Verify `90 ms` lockdown-buzzer hold and 2-frame octagonal stanchion lock; trigger a simulated dash attempt by Dummy A at `t = 1.5 s` confirming snapping anti-flight `deny` tether beams.
3. **E Mute Shutdown (`t = 1.6 s`):** Cast **E (`Mute`)** onto grounded Dummy A (`600 px` range). Confirm `55 ms` acoustic implosion and `1100 ms` hovering crossed-microphone silence core over Dummy A's `head`.
4. **W Firewall Peel (`t = 2.0 s`):** As Ranged Dummy B fires 3 projectiles toward Ally F, cast **W (`Rules of Engagement`)** (`420x28 px`) perpendicular between B and F. Confirm `60 ms` Fresnel hex-wall raise, 3 consecutive crimson `objHit` ripples on absorbed projectiles, and 3 slate-cyan `-1s` CD-shave pulses returning to Mod's `chest`.
5. **Teardown (`t = 6.2 s`):** Confirm W firewall powers down at `5.5 s`, R octagonal stanchions retract at `5.6 s`, and all pooled lights (`0.0`) and `ImpactPostPass` uniforms reset to baseline.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Practice Ground Layer Toggles & Timeline Controls
- **Layer Isolation Toggles:** Independent toggles for (1) `ProcRig P:robot` Pose & Hammer Recoil, (2) Authoritative `telegraph.js` Hitboxes (Q `90 px` pin, W `420x28 px` wall, R `360 px` no-fly zone), (3) Core 3D Topology Mesh (flagpole, Fresnel hex firewall, acoustic sphere, octagonal stanchions), (4) Secondary Shards / `objHit` Ripples / `deny` Tethers, and (5) `ImpactPostPass` & Selective Bloom (`setBloomEnabled(bool)`).
- **Scrubbable Determinism (`window.__three.fxDebug`):**
  - `seed(n)` governs pennant wave phase, blue-glass shatter trajectories, and ash fall via `createSeededRng(n)`.
  - `evaluateAt(t)` scrubs at `0.25x-2.0x` and `1/60 s` step across Q (`300 ms` arm), W (`60 ms` raise + `3500 ms` wall), E (`55 ms` implosion + `1100 ms` silence), and R (`300 ms` delay / `90 ms` hold + `4500 ms` zone).
  - `setPausedForScreenshot(true)` freezes VFX age while keeping `depthTarget` pre-pass and `EffectComposer` live.
  - `setReducedMotion(true)` sets `uImpactFrame = 0`, disables shake, chromatic aberration, and E singularity lens warp, while keeping all 3D moderation props and telegraphs unmistakable.

### 6.2 Quality Tier Fallbacks & Performance Budgets
- **Desktop (`high`):** `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` seams on W firewall and R stanchion perimeter), selective bloom (`1.06` / `0.28` / `0.32 -> 0.55`), full `ImpactPostPass`, `<= 45` draw-call delta, `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** `uHasDepth = 0.0` analytic fade fallback, `impactMode: 'lite'` (E lens warp disabled, radial shockwave retained), `<= 20` draw-call delta, `<= 1` `PointLight`.
- **Low-End (`low`):** Direct `gl.render`, `bloom: false`, `impactMode: 'off'`, `0` lights; dark-slate (`#1E2838`) and dark-crimson (`#360E14`) frames preserve full silhouette contrast for flagpoles, hex firewalls, mute cores, and octagonal stanchions without bloom.

### 6.3 Automated QA & Programmer-Office Theme Checklist
- **Zero Resource Leaks:** 100-cast cycle (including 3-pin cap rotation, W integrity breaks, and R `deny` triggers) returns `geometries` and `textures` delta to `0` with zero WebGL console warnings or feedback loops.
- **Zero NaN Bloom Blackouts:** Bloom-ON vs Bloom-OFF check on W (`2.7x`) and R (`3.0x`) confirms finite fragment luminance and zero blackouts.
- **Programmer-Office Theme Audit:** Confirm headset + ban-hammer robot rig, steel moderation-badge disks, crimson thread-marker Flag Posts, hex-panel Rules of Engagement firewall, crossed-microphone Mute sphere, and Community Guidelines no-fly laser stanchions read unmistakably as online moderation tooling while keeping office props unobstructed.
