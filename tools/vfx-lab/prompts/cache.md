# Three.js AAA VFX Implementation Brief — Cache (`cache`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** `src/three/fx/skills/cache.js`

---

## 1. Header & Rig Contract

| Field | Authoritative Value (`shared/moba/champions.js` & `src/three/units/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `cache` / **Cache** — *the Data Engineer* |
| **Role / Lane** | Marksman / `bot` |
| **Attack Type / Range** | Ranged / `520 px` (`5.20` scene units at `S = 0.01`) |
| **3D Rig Type** | Procedural Rig (`ProcRig` `'P:block'`, right-hand prop `usb`, `SIZE_K: [0.9, 1.1]`, cast anim style `'pulse'`) |
| **Office Gear (`look`)** | `outfit: 'flannel'`, `hat: 'snapback'`, `prop: 'usb'`, `palette: [0x5C7CFA, 0xD64545]` |
| **Primary Palette Hex** | `#5C7CFA` (cobalt-indigo L1 cache bus) / `#D64545` (crimson stale-data scanline) |
| **Module Registration** | `export default { atk: { upgraded: true, ... }, q, w, e, r }` — every slot sets `upgraded: true` to suppress legacy `skill-presentation.js`, `signature-layers.js`, and `sprites.cast` overlap |

### Unified Bone & Socket Anchor Map (`units.getSocketWorldPos` / `units.getSocketBasis`)

| Socket Name | Rig Node Binding (`ProcRig P:block`) | Primary VFX Attachment Role |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` on `usb` prop (or `handslot.r` at local `(0, 0, 0.48)`) | `AA` memory-block slug muzzle, `Q` Batch Job cartridge rail launch, `R` Full Table Scan laser emitter |
| `hand_r` | `armR -> handslot.r` (`(0, -0.55, 0.05)`) | Beat 1 bus-latch recoil and charge glint |
| `hand_l` | `armL -> handslot.l` (`(0, -0.55, 0.05)`) | Secondary mirror-buffer tablet stabilizer during `W` arming and `R` beam brace |
| `chest` | `chest` | `W` twin offset mirror-buffer panels anchor, `E` server-rack failover cube center |
| `head` | `head` | Snapback telemetry ping, `Stale` read-out reticle alignment |
| `feet` | `root` (`y = 0.04`) | `E` active/standby rack footprint, `R` floor-level sequential scan comb contact |

### Authoritative Sim Wire Events & Kit Tags

- **Basic Attack (`atk`):** `{ f, t, r: true }` — ranged `520 px`, replaces legacy `ATK_STYLE.cache` (`CHEVRON` at `speed: 1950`).
- **Q (`proj`):** `{ k: 'proj', sid, slot: 'q', x, y, dx, dy, range: 960, speed: 1850, width: 75, pierce: true, color: 0x5C7CFA }` + `hit` + `{ k: 'buff', sid, slot: 'q' }` on champion CD refund (`-1000 ms` all CDs) + `Stale` mark (`6000 ms`, max `3`).
- **W (`echo`):** `{ k: 'echo', sid, ms: 5000 }` when armed; synced state tag `kit:echo:1` on `TeamChamp.buffs`; `{ k: 'echoFire', sid, slot: 'q' | 'e' }` when queued copy replays `1200 ms` later at `60%` power from Cache's **new** position along the recorded `(dx, dy)` vector (followed immediately by the replayed `proj` or `blink` event).
- **E (`blink`):** `{ k: 'blink', sid, slot: 'e', x0, y0, x1, y1, ghost: 1 }` (`range: 400 px`, `untarget: 600 ms`).
- **R (`proj`):** `{ k: 'proj', sid, slot: 'r', x, y, dx, dy, range: 2100, speed: 2450, width: 115, pierce: true, color: 0xD64545 }` + `hit` (detonates `Stale` stacks for `+20%` true damage per stack).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact mirror of [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 3, Champion 14):

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `cache` AA | Basic Attack (Ranged) | `Linear Rail` | Crisp cobalt-indigo L1 memory-block slug trailing twin stepped bus-line tracers from `RightHand` | `#121938` / `#5C7CFA` / `#E0ECFF (2.1x)` | Ranged 520 px; socket `RightHand` -> target | 30ms bus latch; sharp indigo hit-flash; 4 square RAM-bit sparks |
| `cache` Q | Batch Job (`projectile`, pierce) | `Linear Rail` | Articulated train of 3 coupled cobalt data-packet cartridges boring through targets, stamping crimson Stale tags | `#161E42` / `#5C7CFA` / `#D6E4FF (2.6x)` | Range 960 px, speed 1850, width 75 px, pierce; -1s all CDs on champ hit; Stale mark 6000 ms (max 3) | 50ms queue lock; piercing indigo cartridge rail + blue-white CD-tick echo; fading data-bus tracks |
| `cache` W | Cache Line (`echo`) | `Curved Refractive Dome/Wall` | Twin offset holographic mirror-buffer panels hovering beside Cache that record the next Q/E silhouette and replay it 1.2s later | `#1F1B47` / `#91A7FF` / `#FFFFFF (2.5x)` | Self arm 5000 ms; replays Q/E after 1200 ms at 60% power | 55ms mirror-latch chime; refractive double-exposure echo replay flash; dissolving ghost buffer frame |
| `cache` E | Failover (`blink`, untarget) | `Orthogonal Cage` | Server-rack failover wireframe cage flickering at origin while an identical standby cube materializes 400 px away during 0.6s invulnerability | `#141D3D` / `#748FFC` / `#FFFFFF (2.7x)` | Blink range 400 px; untarget 600 ms | 50ms active-passive switch glitch; instantaneous blue-white rack cube swap + scanline ripple; cooling standby grid |
| `cache` R | Full Table Scan (`projectile`, pierce) | `Linear Rail` | Massive 2100 px crimson-indigo sequential-read laser bar sweeping a wide scanning comb that detonates every Stale mark in crimson bursts | `#3B0E14` / `#D64545` / `#FFE8EC (3.1x)` | Range 2100 px, speed 2450, width 115 px, pierce; +20% true per Stale stack | 95ms index-lock whine; 3-frame red-indigo scan-line flash + lane-wide optical shockwave; charred crimson row-scan tracks |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### Ground-Pinned Idle Loop
- **Cycle Period:** `1.80 s` smooth mechanical breathing loop (`evaluateAt(t)` modulo `1.80`), zero foot drift on `feet` (`y = 0.04`).
- **Pose & Squash/Stretch:** Calm analytical marksman posture (`+/- 1.5%` vertical chest bob), `hand_r` holds the glowing `usb` drive emitter angled slightly downward (`-10 deg`) while `hand_l` taps an imaginary terminal readout twice per cycle (`t = 0.45 s`, `t = 0.90 s`).
- **Prop Follow-Through:** Two subtle `#5C7CFA` LED read/write ticks blink on the `usb` housing tip (luminance `0.78`, strictly below `1.06` bloom threshold) with `2-frame` elbow follow-through.

### Basic Attack (`AA`) — L1 Memory-Block Slug (`Linear Rail`)
- **Handler Contract:** `atk: { upgraded: true, fire(k, a, fromPos, toPos), hit(k, a, hitPos) }`.
- **Beat 1 (Wind-Up, `0–30 ms`):** `units.triggerCastRecoil(sid, 'atk', 0.35)`; crisp cobalt bus-latch click glint (`#E0ECFF`) at `weapon_tip`.
- **Beat 2–3 (Flight, `speed: 1950 px/s`, range `520 px`):** Fires a chamfered cobalt-indigo rectangular L1 memory-block slug (`#121938` dark chassis core + `#5C7CFA` edge rails + `2.1x` `#E0ECFF` leading bevel) trailing twin parallel stepped bus-line tracers (`createRibbonTrail` with stepped opacity notches).
- **Hit Impact (`hit`):** Sharp indigo square register-write flash (`starGlint` + `createSdfSigilMaterial` square snap) at target `chest` + `units.pulseRim(tid, 0x5C7CFA, 0.85, 0.14)` + 4 seeded cubic RAM-bit sparks (`createShardGeometry`) popping orthogonally along X/Z.
- **Miss / Blind Path:** Slug completes travel to target point and dissipates cleanly into 2 dim `#121938` parity motes with zero target rim flash.

---

## 4. Per-Skill 5-Beat Choreography

### Q — Batch Job (`Linear Rail`, Pierce + Stale Mark + CD Refund)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'projectile'`, `mana: 40`, `cd: 6 s`, `range: 960 px` (`9.60` units), `speed: 1850 px/s` (`0.519 s` full flight), `width: 75 px` (`0.75` units), `pierce: true`, `dmg: 68 + 15/lv + 0.9 AD`, `cdRefundOnHit: { slot: 'all', ms: 1000 }` (champions only), `mark: { tag: 'stale', ms: 6000, max: 3 }`.
- **Wire Events:** `{ k: 'proj', sid, slot: 'q', x, y, dx, dy, range: 960, speed: 1850, width: 75, pierce: true, color: 0x5C7CFA }` + per-target `hit`. When fired via `W` echo (`echoFire`), render the 60%-power replay cartridge train with translucent refractive holographic cyan-periwinkle tint (`#91A7FF` / `0.72` alpha) so players distinguish original vs echo instantly.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–50 ms`):** `units.triggerCastRecoil(sid, 'q', 0.65)`; `units.pulseRim(sid, 0x5C7CFA, 1.2, 0.25)`; three miniature cobalt packet cartridges rack sequentially into `weapon_tip` with a crisp `50 ms` queue-lock snap.
2. **Beat 2 — Telegraph (`0–50 ms` + travel corridor):** `telegraph.js` projects the exact `960 x 75 px` lane corridor along `(dx, dy)` bordered by a low-alpha double-track data-bus rail.
3. **Beat 3 — Pre-Impact Hold (`0–50 ms`) + Muzzle & Pierce Climax (`50 ms` launch + per-hit):** After the `50 ms` queue lock, a `2.6x` HDR `#D6E4FF` muzzle discharge fires with a pooled `PointLight` (`intensity: 10`, `#5C7CFA`). Each pierced champion hit triggers an instant indigo-white lattice snap, a crimson `#D64545` `Stale` stack chevron stamp hovering above the target (`1`, `2`, or `3` stacked crimson memory-address bars lasting `6000 ms`), and a blue-white CD-refund return tick arcing back toward Cache's `chest`.
4. **Beat 4 — Sustained Payload (`50–570 ms` flight):** An articulated train of 3 coupled 3D cobalt data-packet cartridges (`createBeamGeometry` segmented hull + dark `#161E42` armored couplers + glowing `#5C7CFA` side bus strips + `2.6x` `#D6E4FF` nose wedge) bores straight through all targets, leaving a crisp dual-rail `createRibbonTrail` bus track with `DEPTH_FADE_GLSL` floor skim shimmer.
5. **Beat 5 — Cooling Aftermath (`570–1150 ms`):** At max range (`960 px`), the 3 cartridges decouple and dissolve via curl-flowmap alpha erosion into dark `#161E42` bit dust; bus tracks fade sequentially tail-to-nose; `PointLight` decays cleanly to `0.0`.

**Test Scene Setup**
- Line up Minion Dummy (at `300 px`), Enemy Champ Dummy 1 (at `550 px`), and Enemy Champ Dummy 2 (at `820 px`) along a single `960 px` corridor. Fire `Q` and verify full pierce across all 3, `Stale` crimson stack stamps on both champs, and CD-refund return pulse on champ hits.

---

### W — Cache Line (`Curved Refractive Dome/Wall`, Arming + 1.2s Delayed Echo Replay)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'echo'`, `mana: 40`, `cd: 14 s`, `echo: { armMs: 5000, delayMs: 1200, mulPct: 0.6, exclude: ['w', 'r'] }`.
- **Wire Events:**
  - Arming: `{ k: 'echo', sid, ms: 5000 }` + synced `kit:echo:1` tag on `TeamChamp.buffs`.
  - Recording: Next `Q` or `E` cast within `5000 ms` consumes `kit:echo:1` and queues an echo copy `1200 ms` later (`dx, dy` preserved from original cast).
  - Replay Firing: `{ k: 'echoFire', sid, slot: 'q' | 'e' }` at `t_cast + 1200 ms` immediately followed by the 60%-power `proj` (`Q`) or `blink` (`E`) from Cache's **current** position (note: if Cache is hard-CCed or knocked at `t_cast + 1200 ms`, server skips `echoFire` cleanly).

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–55 ms`):** Cache snaps `hand_l` and `hand_r` outward; `units.pulseRim(sid, 0x91A7FF, 1.3, 0.30)`; twin indigo refractive lens arcs converge on left/right flanks of `chest`.
2. **Beat 2 — Telegraph (`55–120 ms`):** Subtle `90 px` dual-bracket buffer ring around `feet` indicates Cache Line is armed (`kit:echo:1`) without obscuring movement.
3. **Beat 3 — Pre-Impact Hold (`55 ms` mirror-latch) + Arm / Replay Climax:**
   - **Arming Climax (`55–130 ms`):** Twin mirror-buffer panels lock open with a `2.5x` HDR `#FFFFFF` vertical scanline chime and brief `PointLight` (`intensity: 7`, `#91A7FF`).
   - **Recording State (`t_cast` to `t_cast + 1200 ms`):** When `Q` or `E` is cast while armed, the twin curved panels capture a frozen holographic wireframe ghost of that skill's silhouette (`3-cartridge train` for `Q`, `standby rack cube` for `E`) and count down `1200 ms` via a smooth radial phase sweep across both mirror panes.
   - **Echo Replay Climax (`echoFire` at `t_cast + 1200 ms`):** `55 ms` refractive pinch -> double-exposure `2.5x` HDR `#FFFFFF` / `#91A7FF` burst + `ImpactPostPass` crisp chromatic lens pulse (`strength: 0.14`, disabled under `reducedMotion`) + `k.bloomPulse(0.46, 0.18)` as the recorded `Q` or `E` fires out of the twin panels at `60%` visual scale/opacity from Cache's new world position.
4. **Beat 4 — Sustained Payload (`130 ms` up to `5000 ms` arm window + `1200 ms` queue window):** Two curved, beveled holographic mirror-buffer panels (`createEnergyDomeGeometry` partial curved slabs flanking `chest` at `+/- 0.72` units, `#1F1B47` dark backing frame + `#91A7FF` Fresnel refraction rim + scrolling `flowmap` scanlines + `DEPTH_FADE_GLSL` soft ground reflections) track Cache seamlessly.
5. **Beat 5 — Cooling Aftermath (`450 ms` post-`echoFire`, expiry, or CC-skip):** Mirror panels shatter cleanly along horizontal scanlines via alpha erosion into 10 seeded periwinkle buffer shards; if the `5000 ms` arm window expires unused or `echoFire` is skipped by hard CC, panels power down smoothly to `#1F1B47` dark glass and dissolve with zero bloom flash.

**Test Scene Setup**
- Run 3 test tracks: (A) Arm `W`, cast `Q` at `A`, walk `240 px` sideways to `B`, verify `echoFire` launches a 60%-tinted `Q` cartridge train from `B` along the exact recorded `(dx, dy)` vector `1200 ms` later. (B) Arm `W`, cast `E` blink from `A -> B`, verify the queued echo triggers a second failover blink `1200 ms` later (`B -> C`). (C) Arm `W`, apply stun before `t + 1200 ms`, verify clean panel power-down with zero phantom projectile.

---

### E — Failover (`Orthogonal Cage`, Blink + 0.6s Untargetable)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'blink'`, `mana: 50`, `cd: 14 s`, `range: 400 px` (`4.00` units), `untarget: { ms: 600 }`. Storable by `W` Cache Line (replayed copy blinks again `1200 ms` later).
- **Wire Events:** `{ k: 'blink', sid, slot: 'e', x0, y0, x1, y1, ghost: 1 }`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–50 ms` compressed):** Instant `50 ms` active-passive server-rack glitch flicker at `(x0, y0)`: a dark `#141D3D` 3D orthogonal rack wireframe cage slams tightly around Cache while `units.pulseRim(sid, 0x748FFC, 1.5, 0.25)` strobes.
2. **Beat 2 — Telegraph (`0–50 ms`):** Dual `80 px` square rack-mount footprints flash simultaneously at origin `(x0, y0)` and destination `(x1, y1)` connected by a thin stepped failover bus-line.
3. **Beat 3 — Pre-Impact Hold (`0–50 ms`) + Swap Climax (`50–120 ms`):** Instantaneous `2.7x` HDR `#FFFFFF` blue-white rack cube swap flash at `(x1, y1)` + `ImpactPostPass` localized scanline lens ripple (`strength: 0.16`, `radius: 0.20`) + pooled `PointLight` (`intensity: 11`, `#748FFC`) + `k.bloomPulse(0.45, 0.16)`.
4. **Beat 4 — Sustained Payload (`120–600 ms` untargetable window):** At `(x0, y0)`, the vacated active-node wireframe cage collapses inward like a decommissioned server blade (`300 ms`). At `(x1, y1)`, an identical standby orthogonal server-rack cube (`createSdfSigilMaterial` 4-wall bezel + beveled `#141D3D` / `#748FFC` vertical corner posts + `DEPTH_FADE_GLSL` glowing base seam) encases Cache for the exact `600 ms` untargetable duration while Cache's rig carries a crisp translucent cyan-white untargetable Fresnel rim.
5. **Beat 5 — Cooling Aftermath (`600–1100 ms`):** At `t = 600 ms`, the standby rack rails unlatch upward and erode into `#141D3D` cooling grid sparks; 12 seeded server-LED motes drift upward; `PointLight` decays cleanly to `0.0`.

**Test Scene Setup**
- Place Cache at `A`, mark `B` at `400 px` (and a thin obstacle wall at `200 px` between `A` and `B`). Cast `E` and scrub frame-by-frame across the instant position swap (`frame N` at `A`, `frame N+1` at `B`), confirming zero interpolated sliding, exact `600 ms` standby rack cage persistence, and clean disappearance of the origin ghost cage.

---

### R — Full Table Scan (`Linear Rail`, 2100 px Pierce + Stale Detonation)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'projectile'`, `mana: 100`, `cd: 68 s`, `range: 2100 px` (`21.00` units), `speed: 2450 px/s` (`0.857 s` full travel), `width: 115 px` (`1.15` units), `pierce: true`, `dmg: 210 + 28/lv + 1.15 AD`, `detonate: { tag: 'stale', pctPerStack: 0.20 }` (`+20%` true damage per Stale stack, up to `+60%` at 3 stacks).
- **Wire Events:** `{ k: 'proj', sid, slot: 'r', x, y, dx, dy, range: 2100, speed: 2450, width: 115, pierce: true, color: 0xD64545 }` + per-target `hit`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–95 ms`):** Cache braces `hand_l` and `hand_r` forward in dual-bus recoil (`units.triggerCastRecoil(sid, 'r', 0.95)`); `units.pulseRim(sid, 0xD64545, 1.8, 0.45)`; crimson-indigo row-index teeth converge horizontally onto `weapon_tip`.
2. **Beat 2 — Telegraph (`0–95 ms` + full lane):** `telegraph.js` projects the exact `2100 x 115 px` scan corridor lined with crisp crimson table-row ruler notches so allies and enemies read the exact `115 px` beam width immediately.
3. **Beat 3 — Pre-Impact Hold (`0–95 ms` index-lock whine) + Launch & Detonation Climax:** `95 ms` high-tension index-lock compression dip, snapping via `easeOutExpo` into a 3-frame `3.1x` HDR `#FFE8EC` crimson-indigo scan-line flash, `ImpactPostPass` lane-axis optical shockwave (`strength: 0.26`) + brief crimson impact accent (`reducedMotion`-clamped), `k.bloomPulse(0.55, 0.24)`, pooled `PointLight` (`intensity: 18`, `#D64545`), and `k.shake(0.15)`. Whenever the scanning comb hits a champion carrying `1–3` `Stale` stacks, those crimson stack chevrons detonate in a secondary `3.0x` HDR crimson-white purge burst scaled by stack count (`1.0x / 1.3x / 1.6x`).
4. **Beat 4 — Sustained Payload (`95–955 ms` full-lane sweep):** A wide `115 px` horizontal sequential-read laser bar (`createVolumetricBeamMaterial` transverse scanner head + dark `#3B0E14` carriage rails + 9 parallel `#D64545` / `#5C7CFA` comb-tooth data beams + `DEPTH_FADE_GLSL` floor contact burn line) sweeps rapidly down the `2100 px` lane at `2450 px/s`, trailing a wide carved `createRibbonTrail` row-scan wake with curl-flowmap distortion.
5. **Beat 5 — Cooling Aftermath (`955–1850 ms`):** Charred crimson-black `#3B0E14` row-scan tracks cool sequentially along the lane via alpha-threshold erosion; 24 seeded red-indigo address-hex embers drift upward; `PointLight` and `ImpactPostPass` uniforms decay cleanly to `0.0`.

**Test Scene Setup**
- Place 3 Enemy Dummies down a `2100 px` lane: Dummy 1 at `500 px` (`0` Stale), Dummy 2 at `1100 px` (`2` Stale stacks), Dummy 3 at `1800 px` (`3` Stale stacks), plus Dummy 4 offset `95 px` laterally (outside `115 px` half-width `57.5 px`). Fire `R` and verify Dummy 4 is untouched while Dummies 2 and 3 trigger scaled crimson Stale-purge detonations.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this deterministic sequence (`seed(42)`):
1. **Setup:** Cache at `A`, Enemy Dummy 1 at `500 px`, Enemy Dummy 2 at `850 px` behind Dummy 1.
2. **Step 1 (`t = 0.0 s` — `W` Cache Line Arm):** Cast `W`. Confirm `kit:echo:1` twin curved mirror-buffer panels hover cleanly beside `chest`.
3. **Step 2 (`t = 0.4 s` — `Q` Batch Job #1):** Fire `Q` through both dummies. Confirm 3-cartridge train pierces both, applies `Stale x1`, pulses `-1 s` CD refund back to Cache, and locks a holographic `Q` silhouette inside the `W` mirror panels.
4. **Step 3 (`t = 0.9 s` — Reposition + `AA`):** Side-step `180 px` laterally and fire `AA` onto Dummy 1.
5. **Step 4 (`t = 1.6 s` — `W` Echo Replay `echoFire`):** `1200 ms` after Step 2, confirm `echoFire` snaps a refractive flash and launches the 60%-power holographic `Q` copy from Cache's **new** position along the recorded `(dx, dy)` vector, building `Stale x2` on hit targets, then dissolves the mirror panels.
6. **Step 5 (`t = 2.4 s` — `E` Failover):** Blink `400 px` forward to line up both dummies; confirm instant origin/standby rack swap and `600 ms` untargetable cage.
7. **Step 6 (`t = 3.1 s` — `R` Full Table Scan):** Fire `R` across `2100 px`, confirming wide `115 px` scanning comb detonates all `Stale` stacks in bright crimson bursts before tracks erode to soot.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### Practice Ground Controls & Determinism Hooks
- **Layer Isolation Toggles:** Separate toggles for `ProcRig Pose`, `Telegraph (telegraph.js)`, `Core 3D Mesh (Cartridges / Mirror Panels / Rack Cube / Scan Comb)`, `Secondary Trails & Stale Stamps`, and `Optical Post`.
- **Scrubbable Timeline (`window.__three.fxDebug`):** Pure parametric `evaluateAt(t)` (`0.25x–2.0x` + `1/60 s` single-frame step), deterministic `seed(42)` via `createSeededRng` (zero `Math.random()`), `setPausedForScreenshot(true)` preserving live `depthTarget` and `EffectComposer`, and `setBloomEnabled(true/false)` check.
- **Reduced Motion (`setReducedMotion(true)`):** Disables `uImpactFrame`, camera shake, and high-frequency chromatic aberration on `W` echo and `R` scan while preserving all 3D geometry, Stale stack markers, and depth-softened floor tracks.

### Quality Tier Fallback & Hard Budgets
- **Desktop (`high`):** Delta `<= 45` draw calls; `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` soft seams on rack cube, mirror reflections, and R scan beam); selective HDR bloom (`threshold: 1.06`, `radius: 0.28`, `strength: 0.32 -> 0.55`); `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** Delta `<= 20` draw calls; `uHasDepth = 0.0` analytic fade fallback; `ImpactPostPass` `'lite'`; `<= 1` pooled `PointLight`; comb teeth simplified from 9 to 5 strips.
- **Low-End (`low`):** Direct `gl.render`, `0` lights, high-contrast `#121938` / `#5C7CFA` / `#D64545` silhouette clarity without bloom.

### Quantitative & Theme QA Acceptance Gate
- **Zero Leaks & Zero Per-Frame Allocations:** 100-cast stress test returns `renderer.info.memory.geometries` and `.textures` to `delta === 0`; all `PointLight` and `ImpactPostPass` uniforms settle to `0.0`.
- **NaN-Safe GLSL Gate:** All shaders guard `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`, and `precision highp float;` on depth/post passes.
- **Programmer-Office Theme Check:** Confirm L1 memory-block slugs, coupled batch-job data cartridges, holographic cache-line mirror buffers, active-standby server-rack failover cages, and crimson full-table database scan combs read clearly alongside arena props and bug bestiary units.
