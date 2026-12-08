# Three.js AAA VFX Champion Brief: Closer (`closer`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
- **Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)
- **Target Module:** [`src/three/fx/skills/closer.js`](../../../src/three/fx/skills/closer.js)
- **Authoritative Data:** `shared/moba/champions.js` (`CHAMPIONS.closer`), `src/three/units/champions.js` (`LOOK.closer`)

---

## 1. Header & Rig Contract

### 1.1 Champion Identity & Authoritative Simulation Contract
- **ID / Name / Title:** `closer` / **Closer** — *the Sales Rep*
- **Role / Lane:** Skirmisher / Top
- **Blurb:** "Never takes no for an answer. Takes your health instead."
- **Attack Type / Range:** Melee (`125 px`, `1.25 m` at world scale `S = 0.01`)
- **Base Stats (`shared/moba/champions.js`):** HP `600` (+98/lvl), Mana `300` (+34/lvl), AD `64` (+4.2/lvl), AP `0`, Armor `30` (+4.2/lvl), MR `32` (+1.6/lvl), AS `0.68` (+0.014/lvl), MS `350`
- **Passive Kit (`kit.lifesteal` + `kit.res`):** Built-in lifesteal (`10%` vs champions, `3%` vs units, `30%` cap) plus `leads` resource (`0..5`, starts at `0`, `+1` lead on every hit against an enemy champion). `W` (`Quota Pressure`) and `R` (`Quota Season`) both require `min: 1` lead and spend all current leads (`1..5`) to scale speed, lifesteal, shield, damage, and radius (`+4%/lead` on R).
- **Authoritative Palette Reference:** Primary `#1FB5A8` (`0x1fb5a8`), Secondary `#FFFFFF` (`0xffffff`); Flair `c2: 0xffd23f`, `g: -1`, `v: 1.2`, `head: SH.CHEVRON`; `ATK_STYLE.closer = { swing: 'jab', hitCol: 0x1fb5a8, hitSh: SH.RAYS }`.

### 1.2 3D Rig & Unified Socket Anchor Map
- **3D Rig Type:** KayKit GLB (`LOOK.closer = ['Rogue', 'Knife', null]`, `SIZE_K.closer = [1.0, 0.95]`, `WEAPON_STYLE.closer = 'thrust'`)
- **Office Gear (`look`):** Crisp dress `shirt`, `hat: none`, `prop: lanyard` paired with KayKit `Rogue` `Knife` styled as a razor teal executive fountain-pen blade on `handslot.r`.
- **Standard 6-Socket Anchor Contract (`units.getSocketWorldPos` / `units.getSocketBasis`):**

| Socket Name | Rig Node / Local Offset | Primary VFX Attachment Role |
| --- | --- | --- |
| `weapon_tip` | Tip of mounted `Knife` / fountain-pen blade (`propMesh` max-Z tip, fallback `handslot.r` `(0, 0, 0.55)`) | AA diagonal signature-slash tip, Q 3-chain sales-funnel lunge spearhead |
| `hand_r` | KayKit GLB `handslot.r` | Brisk pen-flourish windup, Q3 upward hockey-wedge uppercut drive |
| `hand_l` | KayKit GLB `handslot.l` | E redlined contract slam palm, R briefcase-vault drop release |
| `chest` | KayKit GLB `chest` | Orbiting `1..5` golden `leads` coin ring anchor, W upward-arrow lifesteal aura core, Fresnel rim pulse |
| `head` | KayKit GLB `head` | Lead-cap chime flash, Q recast window indicator alignment |
| `feet` | GLB root ground contact (`y = 0.04`) | Q fault-line floor crack origin, E `250 px` tabletop dome seam, R `300-360 px` briefcase vault slam base |

### 1.3 Gameplay & Sim Event Contract (`m.k` Wire Fields)
- **`atk` / `hit`:** Melee basic attack (`swing: 'jab'`). Champion hits emit lead gain state (`kit:leads:<1..5>` in `TeamChamp.buffs`) and trigger teal-emerald lifesteal siphon mote back to `chest`.
- **`dash` + `dashChain` (Q `Pitch, Follow-up, Close`):** `{ k: 'dash', sid, slot: 'q', x0, y0, x1, y1, color: 0x1fb5a8 }` paired with `{ k: 'dashChain', sid, step }` (`statusfx.js`, `step = 1 | 2 | 3`) and `{ k: 'cc', id, type: 'airborne', ms: 650 }` on step 3. `closer.js` `q.cast(k, m)` and `q.land(k, m, x, y)` escalate topology across steps 1, 2, and 3 (`upgraded: true`).
- **`buff` (W `Quota Pressure`):** `{ k: 'buff', sid, slot: 'w', ms: 3000, color: 0xffa94d }` — `closer.js` `w.cast(k, m)` reads active spent leads count (or `m.n` / `kit:leads` transition) to implode `1..5` golden commission-bar coins inward.
- **`circle` (E `Counteroffer`):** `{ k: 'circle', sid, slot: 'e', x, y, r: 250, delay: 200, color: 0xff9e43 }` — `closer.js` `e.cast(k, m)` / `e.land(k, m, x, y)` drives the slammed redlined contract dome + immediate self-shield cupola.
- **`circle` (R `Quota Season`):** `{ k: 'circle', sid, slot: 'r', x, y, r: 300..360, delay: 250, color: 0xffd23f }` — radius scales `300 * (1 + 0.04 * leads)` (`312..360 px`), `closer.js` `r.cast(k, m)` / `r.land(k, m, x, y)` slams the quarterly briefcase vault, heals/shields Closer, and flashes Q reset glint on kill.

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 4, Row 20). Only `Hot Core` outputs exceed `1.06` to drive selective `UnrealBloomPass`.

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `closer` AA | Basic Attack (Melee) | `Angular Cone` | Sharp teal fountain-pen signature-slash cutting brisk diagonal sales-curve strokes from `RightHand` knife | `#0C302D` / `#1FB5A8` / `#E0FFF9 (2.0x)` | Melee 125 px; socket `RightHand` thrust | 30ms pen flourish; crisp teal-white stab glint; fading ink-stroke curl |
| `closer` Q | Pitch, Follow-up, Close (`dashChain` 3x) | `Fault-Line Rupture` | Escalating 3-stage teal sales-funnel dash sequence (two razor lunges + a 3rd upward hockey-wedge uppercut cracking the floor to knock airborne) | `#0D3330` / `#1FB5A8` / `#FFFFFF (2.8x)` | 3 dashes in 2500 ms (gap 180 ms): 280/280/340 px, hitRadius 90/90/110 px; step 3 airborne 650 ms | 40/40/75ms escalating holds; step-3 rising floor-wedge knockup + 2-frame teal flash; skidding presentation slides |
| `closer` W | Quota Pressure (`self`, spend leads) | `Flocking Swarm` | 1 to 5 orbiting golden commission-bar coins collapsing inward into a rising upward-arrow aura wrapping Closer in lifesteal sheen | `#382606` / `#FFA84D` / `#FFFCE0 (2.5x)` | Self 3000 ms; spends 1-5 leads (+6% MS, +3% LS, shield per lead) | 50ms cash-register chime; inward gold-bar absorption flash + sleek teal-gold aura; drifting percentage ticks |
| `closer` E | Counteroffer (`circle`, self shield) | `Curved Refractive Dome/Wall` | Translucent redlined contract-page dome snapping outward like a slammed boardroom tabletop, shielding Closer while shoving back foes | `#361C12` / `#FF9E43` / `#FFFFFF (2.5x)` | Self radius 250 px, delay 200 ms; slow 25% 1500 ms; 3000 ms shield | 55ms contract slam; curved redline-sheet shock dome + glass tabletop flash; floating redlined paper corners |
| `closer` R | Quota Season (`circle`, spend leads) | `Architectural Drop` | Giant golden quarterly-close briefcase vault slamming down around Closer, expanding with each spent lead into a radiant handshake seal | `#3B2805` / `#FFD23F` / `#FFFFFF (3.1x)` | Self radius 300 px (+4%/lead), delay 250 ms; spends 1-5 leads; heal + shield; kill resets Q | 95ms end-of-quarter bell toll; 3-frame gold-teal climax flash + expanding vault shockwave; raining golden confetti bars |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Cycle
- **Cycle Period:** `1.65 s` alert sales-rep loop (`evaluateAt(t % 1.65)`), with both feet planted cleanly at `y = 0.04` (zero ground slip).
- **Body & Squash/Stretch:** Brisk athletic poise (`scaleY: 1.00 -> 1.018`, `4 deg` torso pivot left-right), flicking the `hand_r` teal fountain-pen knife in a confident wrist roll while `hand_l` straightens his lanyard badge.
- **Passive Lead Satellites:** Whenever `leads` count is `1..5`, `1..5` small beveled golden commission-bar coins (`createShardGeometry` instanced, `#FFA84D` mid / `#FFFCE0` glint) orbit smoothly around `chest` at radius `0.62 m`, `y = 1.05 m`, pulsing once on each newly earned lead.
- **Prop Follow-Through:** Lanyard and pen tip trail shoulder turn by `2 frames` (`33 ms`), keeping the sleek `#1FB5A8` / `#FFFFFF` corporate silhouette razor-sharp.

### 3.2 Basic Attack (`AA`) — Fountain-Pen Signature Slash
- **Topology:** `Angular Cone` (`createArcRibbonGeometry` angled `+-32 deg` alternating diagonal strokes).
- **Beat 1 (Wind-Up, `0-85 ms`):** Quick wrist flourish drawing `weapon_tip` back `-28 deg` (`recoil(sid, 'atk', 0.35)`), holding for **`30 ms`** (`[55 ms, 85 ms]`) with a crisp `#E0FFF9` nib glint.
- **Beat 2-3 (Release & Impact Climax, `85-165 ms`):** Fast diagonal signature stroke (`125 px` reach) combining a dark `#0C302D` ink-shadow base, saturated `#1FB5A8` calligraphic ribbon, and `2.0x` `#E0FFF9` wet-ink edge. On champion hit: 1-frame teal-white stab glint at target `chest`, a golden lead-coin spark jumping into Closer's orbiting lead ring, and a tiny teal lifesteal droplet arcing back to Closer.
- **Beat 4-5 (Follow-Through & Miss Path, `165-380 ms`):** Trailing ink-stroke curls erode smoothly via `flowmap` UV scroll into `4` teal-white ink droplets. On **miss**, the diagonal calligraphic flourish completes cleanly with zero target spark, zero lead gain, and smooth stance recovery.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

All custom materials enforce NaN-safe GLSL (`pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`), `DEPTH_FADE_GLSL` floor seams (`uHasDepth`), `createSeededRng(seed)`, and zero-alloc `k.vfxPool` borrows.

### 4.1 Q — Pitch, Follow-up, Close (`dashChain` 3x, `fx: 'lungeChain'`)
- **Locked Spec:** `Fault-Line Rupture` | `#0D3330` / `#1FB5A8` / `#FFFFFF (2.8x)` | 3 dashes within `2500 ms` (`gapMs: 180 ms`): Step 1 (`280 px`, `hitRadius: 90 px`), Step 2 (`280 px`, `hitRadius: 90 px`), Step 3 (`340 px`, `hitRadius: 110 px`, `airborne: 650 ms`), `stopAtFirst: true`.
- **Beat 1 — Anticipation (Escalating per Step):**
  - *Step 1 (Pitch) & Step 2 (Follow-up):* Snappy crouch-lunge (`recoil(sid, 'q', 0.5)`), teal funnel-arrow glint at `weapon_tip` (`pulseRim(sid, 0x1fb5a8, 1.0, 0.2)`), **`40 ms` pre-lunge hold**.
  - *Step 3 (Close):* Deep compressed sprinter coil (`recoil(sid, 'q', 0.9)`), twin teal-white floor cracks pre-charging beneath `feet`, **`75 ms` upward-coil hold** (`pulseRim(sid, 0xffffff, 1.5, 0.3)`).
- **Beat 2 — Telegraph:** Step 1/2 project crisp `90 px` wide narrow funnel-chevron lanes (`280 px` length); Step 3 widens to an unmistakable `110 px` (`1.10 m`) radius closing-wedge impact reticle (`telegraph.js` parity) at arrival point `(x1, y1)`.
- **Beat 3 — Pre-Impact Hold + Climax:**
  - *Steps 1 & 2:* **`40 ms` hold** -> snapping forward razor dash with `2.2x` `#FFFFFF` pen-lunge streak and segmented floor gouge.
  - *Step 3 (Close):* **`75 ms` hold** -> violent upward hockey-wedge fault-line eruption splitting the arena floor into beveled `#0D3330` obsidian slabs edged in `2.8x` `#FFFFFF` / `#1FB5A8` light, firing a **2-frame teal-white climax flash**, radial `ImpactPostPass` shockwave (`0.34`), `bloomPulse(0.48, 0.18)`, and pooled `PointLight` (`#1FB5A8`, peak `12.0`). Target launches vertically for the exact `650 ms` `airborne` window.
- **Beat 4 — Sustained Payload:** Each dash leaves a tapered `createRibbonTrail` sales-funnel rail and jagged floor-fault seam (`DEPTH_FADE_GLSL`). Step 3 lifts a rising 3D angled presentation-chart wedge (`createDebrisChunkGeometry` beveled slabs) around the airborne target. Active recast window (`2500 ms`) displays subtle 3-segment teal step ticks hugging Closer's `feet` (`1/3`, `2/3`, `3/3`).
- **Beat 5 — Cooling Aftermath (`320-850 ms`):** Floor fault-line cools from `#FFFFFF` through `#1FB5A8` to `#0D3330` seam scorch via alpha erosion; `12` instanced skidding presentation-slide cards slide flat along the ground with friction drag while lights decay to `0.0`.
- **Test Scene Setup:** Place Dummy A at `240 px` and Dummy B at `520 px`. Fire Q1 into Dummy A (confirm `stopAtFirst` + `90 px` hit + `+1` lead), pause `200 ms` (`> 180 ms` gapMs), fire Q2 toward Dummy B, then Q3 onto Dummy B (confirm `340 px` reach, `110 px` wedge rupture, `650 ms` airborne lift). Also verify letting the `2500 ms` recast window expire after Q1 cleanly clears the step-tick ring.

### 4.2 W — Quota Pressure (`self`, spend `1..5` leads, `fx: 'leadSpend'`)
- **Locked Spec:** `Flocking Swarm` | `#382606` / `#FFA84D` / `#FFFCE0 (2.5x)` | Self `3000 ms`; spends `1..5` leads (`+6%` MS, `+3%` lifesteal, shield per lead); requires `min: 1` lead.
- **Beat 1 — Anticipation (`0-50 ms` compressed self-cast):** All `1..5` orbiting golden commission-bar coins around `chest` flare outward `0.35 m` on curled spline paths (`pulseRim(sid, 0xffa84d, 1.1, 0.25)`).
- **Beat 2 — Telegraph (`0-50 ms`):** Compact self-ring (`0.85 m` radius) displays 1-5 radial notch segments matching the exact number of leads being cashed in.
- **Beat 3 — Pre-Impact Hold + Climax (`0-50 ms` hold -> `t = 50 ms`):** **`50 ms` cash-register chime implosion hold** snaps all `1..5` golden coins inward into Closer's `chest` at `2.5x` `#FFFCE0` HDR intensity, triggering a crisp upward golden chevron burst, `bloomPulse(0.42, 0.14)`, and `PointLight` (`#FFA84D`, peak `8.5`, `0.22 s`).
- **Beat 4 — Sustained Payload (`50-3000 ms`):** Single-draw `InstancedMesh` flocking swarm (`12 + 6 * spentLeads` miniature golden upward-arrow commission ticks) spirals upward along curled spline ribbons wrapping Closer's torso and heels, paired with a translucent gold-teal Fresnel lifesteal sheen (`uRimColor` tint) and compact shield ring scaled to spent lead count.
- **Beat 5 — Cooling Aftermath (`2750-3350 ms`):** Upward-arrow swarm decelerates, drifts outward into fading percentage ticks (`%`) eroding via noise alpha threshold, and shield sheen fades cleanly to `0.0`.
- **Test Scene Setup:** Run 3 cases: (1) `0` leads (confirm cast is rejected with no VFX); (2) `1` lead (confirm 1-coin inward collapse and modest golden aura); (3) `5` leads (confirm dense 5-coin cash-in flash, full 42-tick flocking swarm, and sustained `3000 ms` buff trail while Closer sprints at `+30%` MS).

### 4.3 E — Counteroffer (`circle` + self shield, `fx: 'counteroffer'`)
- **Locked Spec:** `Curved Refractive Dome/Wall` | `#361C12` / `#FF9E43` / `#FFFFFF (2.5x)` | Self radius `250 px` (`2.50 m`), `delay: 200 ms`, `25%` slow (`1500 ms`), self shield (`3000 ms`).
- **Beat 1 — Anticipation (`0-145 ms`):** Closer raises `hand_l` holding a glowing redlined contract portfolio overhead (`recoil(sid, 'e', 0.65)`), immediately wrapping his torso in the `3000 ms` amber-white refractive shield cupola (`createEnergyDomeGeometry`, Fresnel seam, `DEPTH_FADE_GLSL`).
- **Beat 2 — Telegraph (`0-145 ms`, authoritative `200 ms` total):** Exact `250 px` (`2.50 m`) radius `telegraph.js` ground circle bordered by a crisp redlined-margin SDF perimeter ring (`#FF9E43`) tightening inward.
- **Beat 3 — Pre-Impact Hold + Climax (`145-200 ms` hold, Climax at `t = 200 ms`):** **`55 ms` contract slam hold (`[145 ms, 200 ms]`)** dips dome alpha as Closer drives his palm down. At exact `t = 200 ms`, a faceted translucent redlined contract-page shock dome (`2.50 m` radius) snaps outward like a slammed boardroom glass tabletop at `2.5x` `#FFFFFF` rim intensity, firing a crisp `ImpactPostPass` ring (`0.26`), `bloomPulse(0.44, 0.16)`, and `PointLight` (`#FF9E43`, peak `9.5`).
- **Beat 4 — Sustained Payload (`200-560 ms` blast; `0-3000 ms` self shield):** The `2.50 m` curved refractive dome ripples with 2-phase curl-flowmap clause lines and a bright `DEPTH_FADE_GLSL` floor contact seam before shattering into angled glass-tabletop facets. Closer's compact `0.85 m` curved shield dome persists smoothly for `3000 ms`, flashing briefly on incoming damage absorption. Hit enemies show amber-red slow stripes for `1500 ms`.
- **Test Scene Setup:** Place Dummy A at `180 px` (inside `250 px`) and Dummy B at `270 px` (outside). Confirm self-shield activates immediately on cast, `250 px` dome snaps at exact `t = 200 ms` damaging and slowing only Dummy A, and self-shield dissolves cleanly at `t = 3000 ms`.

### 4.4 R — Quota Season (`circle`, spend `1..5` leads, `fx: 'seasonClose'`)
- **Locked Spec:** `Architectural Drop` | `#3B2805` / `#FFD23F` / `#FFFFFF (3.1x)` | Self radius `300 px` + `4%/lead` (`312-360 px` / `3.12-3.60 m`), `delay: 250 ms`, spends `1..5` leads (`+30%` dmg, `+4%` radius, shield per lead), self heal + `3000 ms` shield, kill resets Q (`killRefund: 1.0`).
- **Beat 1 — Anticipation (`0-155 ms`):** Closer leaps slightly while all `1..5` orbiting lead coins rocket upward into an overhead golden quarterly-close briefcase vault (`recoil(sid, 'r', 1.0)`, `pulseRim(sid, 0xffd23f, 1.6, 0.45)`). Vault silhouette scales visibly with spent leads (`1.04x` to `1.20x`).
- **Beat 2 — Telegraph (`0-155 ms`, authoritative `250 ms` total):** Authoritative `telegraph.js` ground circle at exact scaled radius (`312..360 px`) etched with a golden quarterly-calendar SDF grid bezel (`Q1 / Q2 / Q3 / Q4` ticks).
- **Beat 3 — Pre-Impact Hold + Climax (`155-250 ms` hold, Climax at `t = 250 ms`):** **`95 ms` end-of-quarter bell toll hold (`[155 ms, 250 ms]`)** suspends the dark-bronze-and-gold (`#3B2805` / `#FFD23F`) briefcase vault at `2.8 m` height while interior light contracts near `0`. At exact `t = 250 ms`, the vault slams down around Closer in a **3-frame gold-teal `3.1x` `#FFFFFF` climax flash**, radial `ImpactPostPass` shockwave (`0.42` + brief gold-accent impact frame, clamped off under `reducedMotion`), `bloomPulse(0.55, 0.22)`, `shake(0.18)`, and pooled `PointLight` (`#FFD23F`, peak `16.0`).
- **Beat 4 — Sustained Payload (`250-760 ms`):** Expanding beveled briefcase-vault lock ribs and a radiant engraved floor handshake seal (`createSdfSigilMaterial` + `DEPTH_FADE_GLSL` contact ring) sweep cleanly to the exact `312..360 px` perimeter. Simultaneously, warm emerald-gold heal ribbons wrap Closer's `chest` into a `3000 ms` gilded shield dome. On enemy champion kill, a sharp `#1FB5A8` teal Q-reset ring flashes around Closer's `weapon_tip`.
- **Beat 5 — Cooling Aftermath (`760-1600 ms`):** Briefcase vault ribs erode via 2-phase curl flowmap into dark `#3B2805` brushed brass dust; `32` instanced golden confetti bar-chart strips flutter downward (`g = -1.2`) while the handshake floor seal and `PointLight` fade monotonically to `0.0`.
- **Test Scene Setup:** Run 3 cases: (1) `0` leads (blocked); (2) `1` lead (`312 px` radius) with Dummy A at `330 px` (misses); (3) `5` leads (`360 px` radius) with Dummy A at `330 px` at low HP (hits, executes, verifies teal Q-reset glint on `weapon_tip` + golden shield on Closer).

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this deterministic skirmisher combo (`seed(42)`) against Enemy Dummy A (champion) and Enemy Dummy B (flank champion):

1. **Lead Build (`t = 0.0-1.6 s`):** Engage Dummy A with **Q1 (`Pitch`)** -> **AA** -> **Q2 (`Follow-up`)** -> **AA** -> **Q3 (`Close`)**. Verify `gapMs: 180 ms` spacing, step-3 `Fault-Line Rupture` floor wedge launching Dummy A airborne for `650 ms`, and `leads` resource visibly escalating `1 -> 2 -> 3 -> 4 -> 5` golden coins orbiting Closer's `chest`.
2. **W Spend & Sustain (`t = 1.8 s`):** Cast **W (`Quota Pressure`)** at `5` leads. Confirm all 5 orbiting coins implode into Closer's `chest` (`50 ms` chime hold), activating the 42-tick golden upward-arrow flocking swarm (`+30%` MS, `+15%` LS, shield) for `3000 ms` and resetting orbiting leads to `0`.
3. **E Counteroffer + Re-stack (`t = 2.4-3.6 s`):** Cast **E (`Counteroffer`)** as Dummy B closes to `200 px`. Confirm immediate `3000 ms` shield dome, `55 ms` slam hold at `t = 145-200 ms`, `250 px` redlined dome slowing both targets (`+2` leads earned on hits), followed by 3 rapid **AA** jabs reaching `5/5` leads again.
4. **R Close & Q Reset (`t = 4.0 s`):** Cast **R (`Quota Season`)** at `5` leads (`360 px` scaled radius). Confirm `95 ms` bell-toll hold, 3-frame `3.1x` briefcase-vault slam executing Dummy A, immediate teal Q-reset flash on `weapon_tip`, and instant follow-up **Q1** lunge onto Dummy B.
5. **Teardown (`t = 6.5 s`):** Confirm all shields, confetti bars, pooled lights (`0.0`), and `ImpactPostPass` uniforms return cleanly to idle baseline.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Practice Ground Layer Toggles & Timeline Controls
- **Layer Isolation Toggles:** Independent toggles for (1) `Rogue` GLB Pose & Recoil, (2) Authoritative `telegraph.js` Hitboxes (including Q3 `110 px`, E `250 px`, R `312-360 px` lead scaling), (3) Core 3D Topology Mesh, (4) Secondary Trails / Coin Swarm / Confetti Debris, and (5) `ImpactPostPass` & Selective Bloom (`setBloomEnabled(bool)`).
- **Scrubbable Determinism (`window.__three.fxDebug`):**
  - `seed(n)` drives all coin trajectories, fault-line slabs, and confetti flutter via `createSeededRng(n)` (zero `Math.random()`).
  - `evaluateAt(t)` enables exact `0.25x-2.0x` playback and `1/60 s` single-frame stepping across Q1/Q2/Q3 holds (`40/40/75 ms`), E (`55 ms`), and R (`95 ms`).
  - `setPausedForScreenshot(true)` freezes VFX age while keeping `depthTarget` pre-pass and `EffectComposer` live.
  - `setReducedMotion(true)` sets `uImpactFrame = 0`, zeroes camera shake and chromatic aberration, while preserving every 3D sales-prop silhouette and hitbox border.

### 6.2 Quality Tier Fallbacks & Performance Budgets
- **Desktop (`high`):** `uHasDepth = 1.0`, selective bloom (`1.06` threshold, `0.28` radius, `0.32 -> 0.55` climax), full `ImpactPostPass`, `<= 45` draw-call delta, `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** `uHasDepth = 0.0` analytic fade fallback, `impactMode: 'lite'`, capped flocking/confetti instance counts (`<= 16`), `<= 20` draw-call delta, `<= 1` `PointLight`.
- **Low-End (`low`):** Direct `gl.render`, `bloom: false`, `impactMode: 'off'`, `0` lights; dark-teal (`#0D3330`) and dark-bronze (`#3B2805`) contrast layers keep every 3D wedge, tabletop dome, and briefcase vault crisp without bloom.

### 6.3 Automated QA & Programmer-Office Theme Checklist
- **Zero Resource Leaks:** 100-cast stress cycle (including 3-chain Q and 5-lead W/R spends) returns `geometries` and `textures` delta to `0`, with zero WebGL console errors or feedback loops.
- **Zero NaN Bloom Blackouts:** Bloom-ON vs Bloom-OFF check on Q3 (`2.8x`) and R (`3.1x`) verifies strictly finite fragment luminance.
- **Programmer-Office Theme Audit:** Confirm teal fountain-pen signature slashes, sales-funnel floor wedges, skidding presentation slides, golden commission coins, redlined boardroom contract dome, and quarterly-close briefcase vault read clearly as corporate sales warfare while leaving office props and bug minions unobstructed.
