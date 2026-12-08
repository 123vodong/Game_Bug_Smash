# Three.js AAA VFX Implementation Brief — Patch (`dev`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** [`src/three/fx/skills/dev.js`](../../../src/three/fx/skills/dev.js)

---

## 1. Header & Rig Contract

### 1.1 Authoritative Champion Metadata
- **ID / Display Name:** `dev` / **Patch** ("the Software Engineer")
- **Role / Lane:** Fighter / Top
- **Attack Type / Range:** Melee (`150 px`, `1.50` scene units at `S = 0.01`)
- **Blurb & Theme Anchor:** "Fixes one bug, ships two. Fights with a mechanical keyboard and pure caffeine." All VFX read as Git version-control operations and software-engineering combat: mechanical keycap axe chops, syntax-diff (`+`/`-`) sweeping cleaves, crimson emergency hotfix suture rails, tangled green git-branch creeping vines, 3-node commit-graph checkout prisms, cherry-pick commit crystals, colliding `<<<<<<< / >>>>>>>` merge-conflict walls, `--force` hydraulic pistons, and green shipping-crate release waves.
- **Authoritative Palette (`shared/moba/champions.js`):**
  - Primary champion hex: `#8e44ad` (`0x8e44ad`)
  - Rig palette: `[0x5b2c83, 0x39c2ff]` (hoodie violet + terminal cyan)
  - Visual flair (`router.js`): `c2: 0x39ff9a`, `g: 2.5`, `v: 0.9`, `up: 1.6`, `sz: 0.8`, `head: SH.CHEVRON`
  - Branch Stance System (`kit.stance`): `names: ['main', 'hotfix', 'feature']`, `default: 'main'`, `affectsSkills: true`.
    - Wire & rig stance colors: `main = 0x5c7cfa` (cyan-violet balanced), `hotfix = 0xff4f8b` / rig tint `0xffb0d0` (crimson execute/mobility), `feature = 0x39ff9a` / rig tint `0xb8f5a0` (emerald tank/zone/team buff).

### 1.2 3D Rig & Unified Socket Anchor Map
- **3D Rig Type:** KayKit GLB (`Barbarian`, `rightHand = '2H_Axe'`, `leftHand = null`, `SIZE_K = [1.0, 1.1]`, `WEAPON_STYLE = 'chop'`)
- **Office Gear (`gear.js` / `look`):** `outfit: 'hoodie'`, `hat: 'headset'`, `prop: 'laptop'` (re-skinned mechanical keyboard/laptop 2H axe silhouette)
- **Animation Clips (`SLOT_ANIM.melee`):** `Q = 2H_Melee_Attack_Slice`, `W = Block_Attack`, `E = Dodge_Forward`, `R = 2H_Melee_Attack_Spin`
- **Unified Bone/Socket Anchors (`units.getSocketWorldPos` / `units.getSocketBasis`):**

| Socket | Bone / Fallback Mapping | VFX Attachment Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` on `2H_Axe` / keyboard-blade tip (fallback: `handslot.r` `(0, 0, 0.55)`) | `AA` keycap cleave origin, `Q (Main)` 200-deg diff sweep tip, `Q (Hotfix)` crimson suture blade tip |
| `hand_r` | `handslot.r` | `R (Hotfix)` `--force` piston launch grip, `E (Hotfix)` cherry-commit pluck |
| `hand_l` | `handslot.l` | `W` HEAD-pointer prism spin, `R (Main)` dual-branch clamp gesture |
| `chest` | `chest` | `W` 3-node Git commit-graph prism & persistent branch aura (`objects.js`), `Q (Main)` / `R (Main)` green `+` heal siphon destination |
| `head` | `head` | `W` branch-color headset visor shift, `R (Feature)` release banner flare |
| `feet` | `root` (`y = 0.04`) | `Q (Feature)` creeping git-branch vine roots, `E (Main)` twin diverging fork tracks, `R (Feature)` shipping-crate ground wave |

### 1.3 Gameplay & Sim Event Contract (All 3 Git Branches)
Active branch propagates via `TeamChamp.buffs` tag `kit:stance:main` / `kit:stance:hotfix` / `kit:stance:feature` and `m.k` event fields:
- **Basic Attack (`atk`):** Melee `150 px` mechanical-keyboard axe chop (tints subtly with active branch).
- **Q — Branch-Switched:**
  - **Main — Refactor (`m.k === 'area'`, `m.shape === 'arc'`):** `range: 330 px`, `inner: 40 px`, `angle: 200 deg`, `sweepMs: 260 ms`, `delay: 80 ms`, `healOnHit` (`m.k === 'heal'` per champ hit).
  - **Hotfix — Hotfix (`m.k === 'dash'`):** `range: 300 px`, `hitRadius: 100 px`, `phase.maxWall: 200 px`, `slow: 25%` (`800 ms`).
  - **Feature — Feature Creep (`m.k === 'zone'` + `'trapEnd'`):** Self-centered `r: 280 px`, `duration: 2500 ms`, `tickMs: 500 ms`, `slow: 35%` (`700 ms`).
- **W — `git checkout` (`m.k === 'stance'` + `'buff'`):** Cycles `main -> hotfix -> feature -> main` (`cd: 2.5 s`, `0 mana`), grants `+10% AD` for `3000 ms`, tints rig & stance collar.
- **E — Branch-Switched:**
  - **Main — `git checkout -b` (`m.k === 'dash'`):** `range: 380 px`, `hitRadius: 90 px`, `phase.maxWall: 200 px`, `recast: 3000 ms` (`mode: 'again'`, second fork dash).
  - **Hotfix — Cherry-pick (`m.k === 'blink'`):** Instant blink `range: 450 px` (`m.x0, m.y0 -> m.x1, m.y1`).
  - **Feature — Scope Creep (`m.k === 'circle'` + `'knock'`):** Targeted `range: 500 px`, `radius: 260 px`, `delay: 500 ms`, `pullIn: true`, `pullInDist: 150 px`.
- **R — Branch-Switched:**
  - **Main — Merge Conflict (`m.k === 'tgt'` + `'cc'` + `'heal'`):** Targeted enemy champ `range: 420 px`, `stun: 1500 ms`, `healOnHit`.
  - **Hotfix — Force Push (`m.k === 'tgt'`):** Targeted enemy champ `range: 520 px`, `execute: 50% missing HP`.
  - **Feature — Release (`m.k === 'allies'` / `'buff'` + `'heal'`):** Self-centered `radius: 800 px`, `duration: 5000 ms`, team heal + shield + `+20% AD`.

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact lock mirrored from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) covering all 11 distinct entries (`AA`, `W`, plus all 3 branch variants of `Q`, `E`, `R`). Only **Hot Core (`> 1.05`)** triggers selective bloom (`threshold: 1.06`).

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `dev` AA | Basic Attack (Melee) | `Angular Cone` | Mechanical-keyboard axe chop cleaving a wide violet-cyan keycap spray ribbon from `RightHand` 2H axe | `#1E1033` / `#8E44AD` / `#D6F0FF (2.1x)` | Melee 150 px; socket `RightHand` 2H chop | 40ms axe heft; crisp keycap-clack arc flash; bouncing 3D keycap cubes |
| `dev` Q (Main) | Refactor (`arc`) | `Angular Cone` | Sweeping 200-degree violet-cyan syntax-diff blade wave carving left-to-right over 260ms with green `+` heal siphons on champ hit | `#201038` / `#B084FF` / `#B8FFE0 (2.6x)` | Range 330 px, inner 40 px, angle 200 deg, sweep 260 ms, delay 80 ms; heal on hit | 60ms wide backswing; progressive sweeping diff-crescent + emerald heal ribbons; eroding violet slash furrow |
| `dev` Q (Hotfix) | Hotfix (`dash`) | `Linear Rail` | Blistering crimson-magenta emergency-patch rail streak cutting a narrow razor slash through enemies and thin walls | `#3B0B1A` / `#FF3E5A` / `#FFE0EC (2.7x)` | Range 300 px, hitRadius 100 px, phase 200 px; slow 25% 800 ms | 45ms urgent crouch; red-hot suture-tape dash blade + sharp impact spark; smoking crimson cut line |
| `dev` Q (Feature) | Feature Creep (`zone`) | `Spline Tendrils` | Tangled emerald-green creeping git-branch vines sprouting continuously outward around Patch, pulsing every 0.5s | `#0F2E18` / `#7ED957` / `#E0FFCC (2.5x)` | Self radius 280 px, 2500 ms, tick 500 ms; slow 35% | 55ms branch-fork thump; expanding procedural spline tendrils with glowing commit nodes; receding green root-mesh |
| `dev` W | git checkout (`stance`) | `Orthogonal Cage` | Spinning 3-node Git commit-graph prism snapping around Patch to tint the rig (cyan Main / crimson Hotfix / green Feature) | `#14263B` / `#39C2FF` / `#FFFFFF (2.4x)` | Self cycle `main`/`hotfix`/`feature`; +10% AD 3000 ms | 50ms HEAD-pointer click; 1-frame branch-color switch flash + commit-node halo; trailing branch-line fade |
| `dev` E (Main) | git checkout -b (`dash`, recast) | `Spline Tendrils` | Twin diverging cyan-violet branch-fork trails splitting sharply along the dash path, armed for a 3s second fork | `#24143D` / `#FF3E5A` / `#B8F2FF (2.6x)` | Range 380 px, hitRadius 90 px, phase 200 px; recast 3000 ms | 50ms fork stance; curving branch-node ribbon streak + commit dot at origin; fading git-tree line |
| `dev` E (Hotfix) | Cherry-pick (`blink`) | `Flocking Swarm` | Instant blink leaving a burst of 24 crimson cherry-commit crystal cubes at origin that zip rapidly to the arrival point | `#380A18` / `#FF3E5A` / `#FFD6E4 (2.7x)` | Blink range 450 px instant | 40ms pluck compression; dual-point crimson pop + zipping commit shards; drifting red cherry-cube embers |
| `dev` E (Feature) | Scope Creep (`circle`, pullIn) | `Gravitational Singularity` | Expanding green sprint-backlog wireframe crater that snaps inward after 0.5s, yanking enemies into the bloated scope core | `#0E2B16` / `#7ED957` / `#F0FFE0 (2.6x)` | Range 500 px, radius 260 px, delay 500 ms; pullIn 150 px | 75ms scope bloat tension; inward elastic snap + radial green shockwave; collapsing backlog tick-marks |
| `dev` R (Main) | Merge Conflict (`target`, stun) | `Fault-Line Rupture` | Two opposing red/green `<<<<<<< / >>>>>>>` code-slab walls colliding violently around the target, locking them in a 1.5s jagged rift | `#331020` / `#FF575E` / `#FFFFFF (3.1x)` | Range 420 px enemyChamp; stun 1500 ms + heal on hit | 95ms dual-branch clash pause; 3-frame red/green split impact frame + jagged ground fissure; smoking conflict chevrons |
| `dev` R (Hotfix) | Force Push (`target`, execute) | `Architectural Drop` | Colossal crimson `--force` hydraulic piston slamming horizontally/downward onto the target, scaling explosively with missing HP | `#3D0610` / `#FF1F44` / `#FFFFFF (3.2x)` | Range 520 px enemyChamp; execute 50% missing HP | 100ms terminal override silence; 3-frame red-white execute slam + optical shockwave; deep scorched override stamp |
| `dev` R (Feature) | Release (`allies`) | `Cresting Wave` | Triumphant emerald-white shipping-crate confetti wave rolling outward across the team with upward rocket-launch vapor pillars | `#0D301C` / `#7ED957` / `#FFFFFF (2.9x)` | Self radius 800 px, 5000 ms; heal + shield + +20% AD | 85ms launch countdown beat; rolling emerald release wave + crisp ally shield bands; drifting green version-tag sparkles |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop (Branch-Aware)
- **Cycle Period:** `1.8 s` continuous deterministic loop (`evaluateAt(t % 1.8)`).
- **Foot Lock Contract:** Heavy fighter boots remain pinned at `feet` (`y = 0.04`) with zero slip across all 3 Git branches.
- **Branch Visual Tells:**
  - `main`: Cool cyan-violet (`#39C2FF`) subtle headset LED pulse and balanced 2H keyboard-axe rest across shoulder.
  - `hotfix`: Urgent crimson-pink (`#FF4F8B`) faster `2 Hz` LED blink and forward-ready crouched lean (`+4 deg`).
  - `feature`: Steady emerald (`#39FF9A`) slow pulse and broad grounded stance.

### 3.2 Basic Attack (`AA`) — Mechanical-Keyboard Axe Chop
- **Topology:** `Angular Cone` (`150 px` melee reach, `95 deg` heavy 2H cleave).
- **Palette:** Dark `#1E1033` / Mid `#8E44AD` / Hot Core `#D6F0FF (2.1x)` (accent edge subtly echoes active branch tint).
- **Cast-to-Impact Timing (`0.40 s` total):**
  1. **Wind-Up (`40 ms` axe heft):** `units.triggerCastRecoil(sid, 'atk', -0.26)`; `weapon_tip` charges a `#D6F0FF` keycap glint; `units.pulseRim(sid, 0x8e44ad, 0.9, 0.16)`.
  2. **Socket Release & Arc (`0.04-0.15 s`):** Wide `createArcRibbonGeometry` anchored to `weapon_tip` carves across `150 px` with `#1E1033` dark chassis backing, `#8E44AD` body, and `2.1x` `#D6F0FF` keycap-edge highlights.
  3. **Hit Impact (`t = 0.09 s`):** Crisp keycap-clack arc flash at target `chest` + `6` seeded bouncing 3D keycap cubes (`createDebrisChunkGeometry`, crisp elastic floor bounce at `y = 0.05`) + `PointLight` (`peak: 6`, `0.14 s`).
  4. **Miss Path:** Cleave completes full `95 deg` arc with `2` loose keycaps and zero hit flash.
- **Test Scene Setup:** Test melee hit at `135 px` and miss at `190 px` across all 3 branches.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R` + All 3 Branch Variants)

### 4.1 Q — Branch-Switched Variants

#### 4.1.1 Q (`main`) — Refactor (`arc`, `200 deg` Left-to-Right Sweep)
- **Topology:** `Angular Cone` | **Palette:** `#201038` / `#B084FF` / `#B8FFE0 (2.6x)`
- **Authoritative Contract:** `area` (`shape: 'arc'`), `range: 330 px`, `inner: 40 px`, `angle: 200 deg`, `sweepMs: 260 ms`, `delay: 80 ms`, `healOnHit` per champion hit.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-20 ms`):** Wide backswing cocking `2H_Axe` far left (`-100 deg`); `units.pulseRim(sid, 0xb084ff, 1.3, 0.22)`.
  - **Beat 2 — Telegraph (`0-80 ms`):** Authoritative `telegraph.js` `200 deg` arc (`r = 40..330 px`) with sweeping syntax-diff cursor line at the leading edge.
  - **Beat 3 — Pre-Impact Hold (`60 ms`, `20-80 ms`) + Impact Climax (`t = 80 ms`):** `60 ms` backswing torque lock, then progressive sweeping cleave over `260 ms`: `#B8FFE0 (2.6x)` leading diff-blade flash (`bloomPulse(0.45, 0.16)`), `ImpactPostPass` subtle arc ripple, and `PointLight` (`peak: 11`, `0.24 s`).
  - **Beat 4 — Sustained Payload (`80-340 ms`):** Progressive `drawRange`-revealed `200 deg` `createArcRibbonGeometry` blade wave (`#201038` red-deleted diff shadow tail -> `#B084FF` refactor sweep -> `#B8FFE0` hot leading edge, `DEPTH_FADE_GLSL` floor seam). Every champion struck launches a crisp emerald `#7ED957` `+` heal siphon ribbon arcing cleanly back into Patch's `chest`.
  - **Beat 5 — Cooling Aftermath (`480 ms`):** Violet slash furrow erodes tail-to-head via 2-phase curl flowmap; floating `+`/`-` diff sparks fade; `PointLight` decays to `0.0`.
- **Test Scene Setup:** Place Dummy A at `200 px` (`-45 deg`), Dummy B at `260 px` (`+60 deg`, both struck sequentially during `260 ms` sweep -> 2 emerald heal siphons), and Dummy C behind Patch at `180 deg` (outside `200 deg` arc -> untouched).

#### 4.1.2 Q (`hotfix`) — Hotfix (`dash`, Emergency Patch Rail)
- **Topology:** `Linear Rail` | **Palette:** `#3B0B1A` / `#FF3E5A` / `#FFE0EC (2.7x)`
- **Authoritative Contract:** `dash`, `range: 300 px`, `hitRadius: 100 px`, `phase.maxWall: 200 px`, `slow: 25%` (`800 ms`), short `4 s` CD.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-35 ms`):** Urgent low crouch angling keyboard-axe blade forward; `units.pulseRim(sid, 0xff3e5a, 1.4, 0.20)`.
  - **Beat 2 — Telegraph (`0-45 ms`):** Crisp `300 x 200 px` (`2 * hitRadius`) emergency-patch rail outline (`telegraph.js`) + red suture cross-ticks.
  - **Beat 3 — Pre-Impact Hold (`45 ms`) + Impact Climax:** `45 ms` urgent lunge compression, then razor crimson dash (`easeOutExpo`): 2-frame `#FFE0EC (2.7x)` suture-blade flash (`bloomPulse(0.46, 0.14)`), directional `ImpactPostPass` slash wave, and `PointLight` (`peak: 12`, `0.18 s`).
  - **Beat 4 — Sustained Payload (Dash Corridor):** Blistering red-hot suture-tape rail blade (`createBeamGeometry` + `createRibbonTrail`, `DEPTH_FADE_GLSL` floor seam) slicing cleanly through enemies and `<= 200 px` thin walls, stamping crimson slow-stitch marks onto hit enemies for `800 ms`.
  - **Beat 5 — Cooling Aftermath (`450 ms`):** Smoking crimson cut line erodes along the dash path; `8` seeded hotfix shards settle; `PointLight` hits `0.0`.
- **Test Scene Setup:** Place a `160 px` thin wall and Dummy A at `240 px`; verify wall phase + `25%` slow stamp.

#### 4.1.3 Q (`feature`) — Feature Creep (`zone`, Creeping Git-Branch Vines)
- **Topology:** `Spline Tendrils` | **Palette:** `#0F2E18` / `#7ED957` / `#E0FFCC (2.5x)`
- **Authoritative Contract:** Self-centered `zone`, `radius: 280 px`, `duration: 2500 ms`, `tickMs: 500 ms`, `slow: 35%` (`700 ms`).
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-45 ms`):** Patch slams axe pommel down toward `feet`; `units.pulseRim(sid, 0x7ed957, 1.3, 0.24)`.
  - **Beat 2 — Telegraph (`0-55 ms`):** Authoritative `telegraph.js` `280 px` perimeter with 6 sprouting commit-node pips around `feet`.
  - **Beat 3 — Pre-Impact Hold (`55 ms`) + Impact Climax:** `55 ms` branch-fork thump pause, then 6 tangled emerald git-branch tendrils erupt radially via progressive `drawRange`: `#E0FFCC (2.5x)` root-node flash (`bloomPulse(0.42, 0.15)`) and `PointLight` (`peak: 10`, `0.20 s`).
  - **Beat 4 — Sustained Payload (`2500 ms`, 5 ticks at `500 ms`):** Pooled 3D branching spline tendrils (`createBeamHelixGeometry` / procedural floor splines, `#0F2E18` root shadow + `#7ED957` branch lines + `#E0FFCC` glowing commit-node dots, `DEPTH_FADE_GLSL` floor seam) expand organically to exact `280 px`, pulsing brighter across every commit node on each `500 ms` burn/slow tick.
  - **Beat 5 — Cooling Aftermath (`500 ms`):** Green root-mesh recedes inward via reverse `drawRange` + alpha erosion; `PointLight` decays to `0.0`.
- **Test Scene Setup:** Place Dummy A at `200 px` and Dummy B at `320 px` while Patch walks; verify self-centered zone follow and 5 rhythmic `500 ms` commit-node pulses.

### 4.2 W — `git checkout` (`stance`: `main -> hotfix -> feature -> main`)
- **Topology:** `Orthogonal Cage` | **Palette:** `#14263B` / `#39C2FF` / `#FFFFFF (2.4x)` (mid shifts per target branch: `#39C2FF` Main / `#FF3E5A` Hotfix / `#7ED957` Feature)
- **Authoritative Contract:** Instant cycle (`cd: 2.5 s`, `0 mana`), `+10% AD` for `3000 ms`.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-40 ms`):** `hand_l` twists an invisible branch dial at `chest`; three orthogonal commit-rail vertices converge tightly around Patch.
  - **Beat 2 — Telegraph (`0-50 ms`):** Crisp 3-node Git commit-graph prism (`createSdfSigilMaterial` floor icon + lightweight vertical wireframe) previews the incoming branch color.
  - **Beat 3 — Pre-Impact Hold (`50 ms`) + Impact Climax:** `50 ms` HEAD-pointer click pause, then 1-frame `#FFFFFF (2.4x)` branch-color switch flash (`units.pulseRim` in target branch hue, `PointLight` `peak: 8`, `0.16 s`) snapping rig tint and `objects.js` branch collar cleanly to the new branch.
  - **Beat 4 — Sustained Payload (`50-450 ms` + `3000 ms` `+10% AD`):** Spinning 3-node orthogonal commit-graph prism locks the glowing `HEAD` node onto the active branch rail; `weapon_tip` carries a crisp branch-colored edge glint during the `3000 ms` AD buff.
  - **Beat 5 — Cooling Aftermath (`350 ms`):** Trailing branch-line edges dissolve cleanly via alpha erosion; persistent subtle `objects.js` branch ring stays readable.
- **Test Scene Setup:** Press `W` three times (`main -> hotfix -> feature -> main`) at `3.0 s` intervals to verify all 3 tint states, prism rotation, and zero orphaned overlays.

### 4.3 E — Branch-Switched Variants

#### 4.3.1 E (`main`) — `git checkout -b` (`dash`, `3000 ms` Recast)
- **Topology:** `Spline Tendrils` | **Palette:** `#24143D` / `#FF3E5A` / `#B8F2FF (2.6x)`
- **Authoritative Contract:** `dash`, `range: 380 px`, `hitRadius: 90 px`, `phase.maxWall: 200 px`, `recast: 3000 ms` (`mode: 'again'`).
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-40 ms`):** Fork-step plant at `feet`; glowing origin commit dot stamps at `(m.x0, m.y0)`.
  - **Beat 2 — Telegraph (`0-50 ms`):** `380 x 180 px` forked dash corridor (`telegraph.js`) with twin diverging arrow tips.
  - **Beat 3 — Pre-Impact Hold (`50 ms`) + Impact Climax:** `50 ms` fork stance compression, then brisk dash releasing a `#B8F2FF (2.6x)` commit-branch snap (`bloomPulse(0.44, 0.14)`, `PointLight` `peak: 10`, `0.18 s`).
  - **Beat 4 — Sustained Payload (Dash + `3000 ms` Recast Armed Window):** Twin diverging cyan-violet & magenta curved branch-fork spline ribbons (`createRibbonTrail`, `DEPTH_FADE_GLSL` floor seam) split cleanly from the origin commit dot to `(m.x1, m.y1)`. During the `3000 ms` recast window, a miniature orbiting `#B8F2FF` branch-fork pip circles Patch's `chest`; casting Recast 2 extends a second connected branch node from the first landing dot!
  - **Beat 5 — Cooling Aftermath (`550 ms`):** Git-tree lines erode node-to-node via alpha erosion; recast pip pops out cleanly if unused at `3000 ms`.
- **Test Scene Setup:** Cast `E1` across `380 px` through Dummy A, pause `1.5 s` (verify armed recast pip), then cast `E2` at a `60 deg` angle through a `160 px` thin wall to verify chained branch-fork trails.

#### 4.3.2 E (`hotfix`) — Cherry-pick (`blink`, `450 px` Instant)
- **Topology:** `Flocking Swarm` | **Palette:** `#380A18` / `#FF3E5A` / `#FFD6E4 (2.7x)`
- **Authoritative Contract:** Instant `blink` (`m.k === 'blink'`, `range: 450 px`, `m.x0, m.y0 -> m.x1, m.y1`, zero movement interpolation).
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-35 ms`, Instant-Cast Compressed):** Tight `hand_r` pluck gesture; crimson highlight frames Patch's silhouette at `(m.x0, m.y0)`.
  - **Beat 2 — Telegraph (`0-40 ms`):** Twin pinpoint origin/destination commit brackets flash simultaneously at `(x0, y0)` and `(x1, y1)`.
  - **Beat 3 — Pre-Impact Hold (`40 ms` compressed micro-hold) + Impact Climax (`t = 0` authoritative blink frame):** Dual-point `#FFD6E4 (2.7x)` crimson pop at origin and arrival (`bloomPulse(0.48, 0.15)`), subtle `ImpactPostPass` arrival ring, and `PointLight` (`peak: 12`, `0.18 s`).
  - **Beat 4 — Sustained Payload (`0-360 ms`):** Single pooled `InstancedMesh` bursts `24` faceted crimson cherry-commit crystal cubes (`#380A18` dark core + `#FF3E5A` facet + `#FFD6E4` edge) at `(x0, y0)` that zip along curved flocking trajectories straight into Patch's arrived `chest` at `(x1, y1)` over `240 ms`.
  - **Beat 5 — Cooling Aftermath (`450 ms`):** Drifting red cherry-cube embers rise gently and dissolve; `PointLight` hits `0.0`.
- **Test Scene Setup:** Blink `450 px` over a thick wall (`> 200 px`); verify 2 consecutive frames show exact instant teleport from `A` to `B` while the `24` cherry-commit cubes swarm across the gap.

#### 4.3.3 E (`feature`) — Scope Creep (`circle`, `pullIn: 150 px`)
- **Topology:** `Gravitational Singularity` | **Palette:** `#0E2B16` / `#7ED957` / `#F0FFE0 (2.6x)`
- **Authoritative Contract:** Targeted `circle`, `range: 500 px`, `radius: 260 px`, `delay: 500 ms`, `pullIn: 150 px`.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-90 ms`):** Patch tosses a glowing green backlog ticket beacon from `hand_r` to `(m.x, m.y)`; `units.pulseRim(sid, 0x7ed957, 1.3, 0.25)`.
  - **Beat 2 — Telegraph (`0-425 ms`):** Authoritative `telegraph.js` `260 px` circle paired with an expanding green sprint-backlog wireframe crater (`createSdfSigilMaterial` + segmented vertical wireframe brackets inflating outward toward `260 px`).
  - **Beat 3 — Pre-Impact Hold (`75 ms`, `425-500 ms`) + Impact Climax (`t = 500 ms`):** `75 ms` scope-bloat tension freeze where the outer wireframe bows taut, then snaps violently inward (`easeOutExpo`) to the bloated scope core: 2-frame `#F0FFE0 (2.6x)` inward implosion burst (`bloomPulse(0.48, 0.16)`), `ImpactPostPass` inward-pull lens distortion (lite ring on mobile), and `PointLight` (`peak: 13`, `0.24 s`).
  - **Beat 4 — Sustained Payload (`500-880 ms`):** Dark `#0E2B16` singularity core surrounded by collapsing `#7ED957` wireframe backlog rings (`DEPTH_FADE_GLSL` floor seam) yanking all hit enemies `150 px` inward along green elastic pull streaks.
  - **Beat 5 — Cooling Aftermath (`550 ms`):** Backlog tick-marks collapse and erode via curl flowmap; `PointLight` returns to `0.0`.
- **Test Scene Setup:** Place 3 dummies around the `220 px` rim of target `(450 px, 0)` and 1 dummy at `300 px` (outside); verify `75 ms` hold at `t = 0.45 s` and synchronized `150 px` inward yank at `t = 0.50 s`.

### 4.4 R — Branch-Switched Ultimates

#### 4.4.1 R (`main`) — Merge Conflict (`target`, `1500 ms` Stun + Heal)
- **Topology:** `Fault-Line Rupture` | **Palette:** `#331020` / `#FF575E` / `#FFFFFF (3.1x)` (paired with opposing emerald `#39FF9A` incoming branch wall)
- **Authoritative Contract:** Targeted enemy champ (`range: 420 px`), `stun: 1500 ms`, `healOnHit`.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-70 ms`):** Patch crosses arms (`hand_r` + `hand_l`), projecting opposing crimson `<<<<<<< HEAD` and emerald `>>>>>>> branch` slab outlines flanking the target at `+/-160 px`. `units.pulseRim(sid, 0xff575e, 1.8, 0.35)`.
  - **Beat 2 — Telegraph (`0-95 ms`):** Twin opposing fault rails lock onto the target's `feet` showing exact collision line.
  - **Beat 3 — Pre-Impact Hold (`95 ms`) + Impact Climax:** `95 ms` dual-branch clash stillness as the two massive tilted code-slab walls hover poised on either side of the victim, then slam together violently: 3-frame red/green split impact frame (`#FFFFFF (3.1x)` seam core, `bloomPulse(0.55, 0.25)`), `ImpactPostPass` shockwave + brief split chromatic accent (clamped off under `reducedMotion`), and `PointLight` (`peak: 22`, `0.36 s`).
  - **Beat 4 — Sustained Payload (`1500 ms` Stun Lock):** Target is clamped inside a jagged `#331020` / `#FF575E` / `#39FF9A` ground fissure (`createShardGeometry` beveled slab fragments + `DEPTH_FADE_GLSL` floor seam) with interlocking `<<<<<<< / >>>>>>>` conflict chevrons hovering around `chest` for the full `1500 ms` stun, while a thick emerald heal ribbon flows back into Patch's `chest`.
  - **Beat 5 — Cooling Aftermath (`800 ms`):** Smoking conflict chevrons fracture and erode into charred `#331020` syntax ash; `PointLight` and `ImpactPostPass` return to `0.0`.
- **Test Scene Setup:** Target an enemy dummy at `380 px`; confirm opposing red/green slab collision, full `1500 ms` fissure lock, and emerald heal siphon back to Patch.

#### 4.4.2 R (`hotfix`) — Force Push (`target`, `50%` Missing-HP Execute)
- **Topology:** `Architectural Drop` | **Palette:** `#3D0610` / `#FF1F44` / `#FFFFFF (3.2x)`
- **Authoritative Contract:** Targeted enemy champ (`range: 520 px`), heavy burst + `execute: 50% missing HP`.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-75 ms`):** Patch locks `weapon_tip` straight at target; a colossal crimson `--force` hydraulic piston frame materializes angled overhead/behind the target (`#3D0610` industrial casing + `#FF1F44` hazard rails); `units.pulseRim(sid, 0xff1f44, 2.0, 0.35)`.
  - **Beat 2 — Telegraph (`0-100 ms`):** Sharp crimson terminal override target stamp (`createSdfSigilMaterial`) clamps onto the victim's `feet`; its outer brackets glow brighter and larger when target HP `< 40%` (execute threshold visual scaling).
  - **Beat 3 — Pre-Impact Hold (`100 ms`) + Impact Climax:** `100 ms` terminal override silence as piston vents compress inward, then colossal hydraulic slam impacts target (`easeOutExpo`): 3-frame `#FFFFFF (3.2x)` / `#FF1F44` execute slam (`bloomPulse(0.55, 0.26)`), heavy `ImpactPostPass` shockwave + impact frame (clamped off under `reducedMotion`), and `PointLight` (`peak: 24`, `0.40 s`). Missing-HP ratio scales debris count (`12 -> 24`) and shockwave radius (`1.0x -> 1.45x`).
  - **Beat 4 — Sustained Payload (`100-600 ms`):** Deep glowing `--force` override piston shaft punches through impact plane with scorching `#FF1F44` exhaust vents (`createSoftSmokeMaterial`, `DEPTH_FADE_GLSL` floor seam) and radial shattered code-block slabs.
  - **Beat 5 — Cooling Aftermath (`900 ms`):** Piston retracts/erodes upward; deep scorched override stamp fades via alpha erosion; rising crimson override embers die out; `PointLight` hits `0.0`.
- **Test Scene Setup:** Run two passes on target dummy at `460 px`: Pass 1 at `100% HP` (baseline force push) and Pass 2 at `25% HP` (execute-scaled shockwave, debris burst, and kill confirmation).

#### 4.4.3 R (`feature`) — Release (`allies`, `800 px` Team Wave)
- **Topology:** `Cresting Wave` | **Palette:** `#0D301C` / `#7ED957` / `#FFFFFF (2.9x)`
- **Authoritative Contract:** Self-centered `allies` wave (`radius: 800 px`, `duration: 5000 ms`), team heal + shield + `+20% AD`.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-75 ms`):** Patch hoists `2H_Axe` overhead like a deploy lever (`2H_Melee_Attack_Spin`); emerald countdown chevrons rise around `feet`; `units.pulseRim(sid, 0x7ed957, 1.7, 0.35)`.
  - **Beat 2 — Telegraph (`0-85 ms`):** Crisp emerald version-tag perimeter ripple expands rapidly outward to `800 px` (`telegraph.js`), highlighting all allies inside range.
  - **Beat 3 — Pre-Impact Hold (`85 ms`) + Impact Climax:** `85 ms` launch countdown beat, then triumphant deployment slam: 2-frame `#FFFFFF (2.9x)` / `#7ED957` ignition burst (`bloomPulse(0.52, 0.22)`), sweeping radial `ImpactPostPass` wave, and `PointLight` (`peak: 18`, `0.34 s`).
  - **Beat 4 — Sustained Payload (`5000 ms` Team Buff):** Layered emerald-white shipping-crate confetti wave (`createPolarRingGeometry` sculpted wave crest + 2-phase curl flowmap foam + `DEPTH_FADE_GLSL` floor seam) rolls smoothly across `800 px`. Every allied champion touched erupts a vertical upward rocket-launch vapor pillar (`createSoftSmokeMaterial`), gains a crisp translucent emerald shield collar (`createEnergyDomeMaterial`), and carries glowing `#7ED957` `+20% AD` weapon edge streaks for `5000 ms`.
  - **Beat 5 — Cooling Aftermath (`850 ms`):** Drifting green version-tag sparkles and confetti tiles flutter down and erode cleanly; ally shields/AD glints fade at `5000 ms`; `PointLight` returns to `0.0`.
- **Test Scene Setup:** Place Ally A at `350 px`, Ally B at `720 px` (both inside `800 px` -> receive vapor pillar + shield + AD glow), and Ally C at `880 px` (outside -> unaffected).

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this full 3-branch Git workflow combat sequence (`seed(42)`):
1. **Main Branch Engage (`t = 0.0-2.8 s`, `kit:stance:main`):** Cast `E1 (git checkout -b)` `380 px` through Dummy 1 -> `Q (Refactor)` `200 deg` arc hitting Dummy 1 & 2 (confirm 2 green heal siphons) -> `E2` recast fork dash -> `R (Merge Conflict)` locking Dummy 1 in `1500 ms` opposing red/green code walls.
2. **Checkout Hotfix (`t = 3.2 s`, `W` -> `hotfix`):** Cast `W`; confirm 3-node commit prism snap, rig tint shift (`0xffb0d0`), and `+10% AD` glint.
3. **Hotfix Execute Chain (`t = 3.6-5.2 s`, `kit:stance:hotfix`):** Cast `E (Cherry-pick)` `450 px` instant blink over a wall (verify `24` cherry-commit swarm) -> `Q (Hotfix)` crimson suture dash -> `R (Force Push)` onto low-HP (`25%`) Dummy 2 (confirm execute-scaled `--force` hydraulic slam).
4. **Checkout Feature (`t = 6.0 s`, `W` -> `feature`):** Cast `W`; confirm emerald prism snap and rig tint (`0xb8f5a0`).
5. **Feature Teamfight Control (`t = 6.4-9.5 s`, `kit:stance:feature`):** Cast `E (Scope Creep)` pulling 2 dummies `150 px` inward -> `Q (Feature Creep)` `280 px` creeping vine zone (5 ticks) -> `R (Release)` `800 px` shipping wave buffing 2 allies for `5000 ms`.
6. **Checkout Main & Reset (`t = 12.0 s`):** Cycle `W` back to `main`; verify full state cleanup with `0` leaked meshes/tendrils.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Required Practice Lab Controls & Hooks
- **3-Branch Selector & Auto-Cycle:** Dedicated buttons for `main`, `hotfix`, and `feature` stances; selecting `Q`, `E`, or `R` cycles all 3 branch variants sequentially with active branch displayed on the lab status bar; target HP slider (`100%` vs `25%`) for `R (Force Push)` execute scaling.
- **Layer Isolation Toggles:** Independent switches for (1) Caster Pose & Branch Tint, (2) Authoritative `telegraph.js` + SDF Perimeter, (3) Core 3D Arc / Rail / Tendril / Rupture / Drop / Wave Meshes, (4) Secondary Keycaps / Shards / Siphons / Confetti, (5) Optical `ImpactPostPass` & Selective Bloom.
- **Deterministic Hooks:** `seed(n)` (`createSeededRng`, zero `Math.random()`), `evaluateAt(t)` (`0.25x-2.0x` + `1/60 s` step), `setPausedForScreenshot(true)`, `setBloomEnabled(bool)`, and `setReducedMotion(true)` (disables 3-frame impact split/flash and shake while retaining all 11 branch silhouettes).

### 6.2 Architecture, Quality Tiers & Budget Gate
- **Zero Per-Frame Allocations & NaN-Safe GLSL:** All 11 skill variants share pre-allocated pools in `k.vfxPool`; all shaders guard `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`, and `precision highp float;` on depth/optical paths.
- **Quality Tier Degradation:**
  - **Desktop (`high`):** `uHasDepth = 1.0`, full `24`-cube Cherry-pick swarm, full `ImpactPostPass`, `<= 3` pooled `PointLight`s, peak VFX draw-call delta `<= 45`.
  - **Mobile (`med`):** `uHasDepth = 0.0` analytical soft-border fallback, `12`-cube swarm, `'lite'` `ImpactPostPass`, `<= 1` `PointLight`, peak VFX draw-call delta `<= 20`.
  - **Low-End (`low`):** Direct `gl.render`, `bloom = false`, `0` `PointLight`s; distinct branch dark bases (`#201038`, `#3B0B1A`, `#0F2E18`) ensure clear branch readability without bloom.
- **Acceptance Sign-Off Checklist:**
  - [ ] All 11 entries (`AA`, `W`, and all 3 branch variants of `Q`, `E`, `R`) match `MASTER_TOPOLOGY_MATRIX.md` silhouettes and 3-value HDR palettes.
  - [ ] Instant `E (Cherry-pick)` blink shows exact 2-frame teleport parity with zero fake walking interpolation.
  - [ ] `Q (Main)` `200 deg / 260 ms` progressive sweep, `E (Main)` `3000 ms` recast indicator, and `R (Hotfix)` execute scaling all match sim ground truth.
  - [ ] 6-frame unpaused Playwright capture (`seed(42)`) and 100-cast stress test pass across all 3 branches with `0` WebGL errors, `0` NaN bloom blackouts, and `delta === 0` geometry/texture leaks.
  - [ ] Programmer-office Git/keyboard engineering theme verified with zero generic fantasy visuals.
