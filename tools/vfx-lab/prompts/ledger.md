# Three.js AAA VFX Champion Brief — Ledger (`ledger`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Skill Module:** [`src/three/fx/skills/ledger.js`](../../../src/three/fx/skills/ledger.js)

---

## 1. Header & Rig Contract

### 1.1 Champion Metadata & Visual Identity

| Field | Authoritative Value (`shared/moba/champions.js` / `src/three/units/champions.js`) |
| --- | --- |
| **ID / Display Name** | `ledger` — **Ledger, the Accountant** |
| **Role / Lane** | Juggernaut / Top |
| **Attack Type / Range** | Melee (`125 px`, `base.as: 0.64`, `base.ms: 335`) |
| **3D Rig Type** | `GLB` (`LOOK.ledger = ['Knight', '1H_Sword', 'Badge_Shield']`), `SIZE_K: [1.1, 1.15]`, `WEAPON_STYLE: 'slam'` |
| **Office Gear (`look`)** | `outfit: 'vest'`, `hat: 'visor'`, `prop: 'calculator'` |
| **Authoritative Palette** | Primary `#2E7D5B` (`0x2e7d5b`, Ledger Emerald), Secondary `#F4E04D` (`0xf4e04d`, Audit Gold), Interest `#7ED957` (`0x7ed957`), Overdraft Alert `#FF533C` (`0xff533c`, `16734780`) |
| **Core Kit Mechanic** | **Budget Bar & Forced Stance (`solvent` / `overdraft`):** Budget absorbs post-mitigation physical/magic damage (`max = 70 + 16/lvl + 5% HP`). Breaking budget (`0%`) forces `overdraft` for `6000 ms` (`+20% MS`, `+30% AS`, `+10% AD`, `-30% Armor/MR`) and swaps Q, W, and R to aggressive red-ink variants (`Write-Off`, `Bailout`, `Liquidation`). Exiting Overdraft restores `35%` budget (`50%` via `Bailout` at `12%` non-lethal max HP cost). |

### 1.2 Unified Bone & Socket Anchor Map

All VFX emitters resolve world coordinates via zero-allocation `k.socketPos(id, socketName, outVec3)` and `k.socketBasis(id, socketName, outPos, outDir)` on the KayKit `Knight` skeleton (with deterministic facing-offset fallback before GLB load):

| Socket Name | Rig Node Binding (`Knight`) | Primary VFX Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at max-Z/Y tip of `1H_Sword` (abacus-ledger blade) | `AA` melee cleave origin, `Q` Audit Trail printer feed, `Q (Overdraft)` Write-Off crayon-slash tip |
| `hand_r` | `handslot.r` | Beat 1 anticipation charge sparks, melee follow-through ink motes |
| `hand_l` | `handslot.l` (`Badge_Shield` / calculator visor off-hand) | `W (Solvent)` Quarterly Close vault-shutter hinge anchor, `R (Solvent)` Foreclosure padlock seal cast |
| `chest` | `chest` torso bone | `W` vault plates & Bailout HP-burn flash, `E` Compound Interest orbit hub, `budget` break/restore pulse |
| `head` | `head` bone (green accountant visor) | Reactive Fresnel rim pulse (`k.pulseRim`), Overdraft deficit alarm flicker |
| `feet` | Ground contact root (`y = 0.04`) | `Q` receipt carpet start, `Q (Overdraft)` floor gouge trench, `E` coin aura contact rim, `R (Overdraft)` radial shock-crest |

### 1.3 Gameplay & Sim Event Contract (`src/three/fx/skills/ledger.js`)

The upgraded `ledger.js` module exports `{ atk, q, w, e, r }` with `upgraded: true` on every slot so `router.js` suppresses legacy 2D flipbooks (`sprites.js`) and boxy `signature-layers.js` bursts while leaving `telegraph.js` intact as the authoritative hitbox fairness baseline.

| Wire Event (`m.k`) / Tag | Authoritative Payload Fields | Handler Binding & Parity Notes |
| --- | --- | --- |
| `atk` (`a.f`, `a.t`, `a.r: false`) | Caster/target entity IDs | `atk.fire` / `atk.hit`: emerald-gold abacus-blade arc (shifts to crimson-trimmed strike in `overdraft`). |
| `area` (`slot: 'q'`, `fx: 'auditLine'`) | `sid`, `x`, `y`, `a`, `len: 480`, `w: 130`, `delay: 250`, `color: 0x2e7d5b` | `q.cast` + `q.land` (Solvent): unrolling audit receipt carpet synced to exact `480 x 130 px` `telegraph.js` lane. |
| `dash` (`slot: 'q'`, `fx: 'writeOffDash'`) | `sid`, `x0`, `y0`, `x1`, `y1`, `color: 0xff533c` | `q.cast` (Overdraft): crimson red-crayon floor trench (`range: 380 px`, `hitRadius: 85 px`). |
| `buff` (`slot: 'w'`, `fx: 'ledgerClose'` / `'bailout'`) | `sid`, `color` (`0xf4e04d` or `0xff533c`), `duration` | `w.cast`: dispatches Solvent vault shutters vs Overdraft Bailout crate by reading `parseKitTags(caster.buffs).stance` or `m.color` / `m.fx`. |
| `budget` (`Budget.js` / `statusfx.js`) | `id`, `ev: 'break' | 'gain' | 'restore'`, `pct`, `x`, `y` | Drives forced stance break explosion (`break`), Solvent budget top-up glint (`gain`), and Overdraft exit relief flash (`restore`). |
| `stance` + `kit:stance:solvent|overdraft`, `kit:budget:<0-100>` | `sid`, `stance`, `buffs` tags (5% steps) | Updates persistent stance Fresnel trim and budget saturation cues without per-frame allocation. |
| `zone` / `trapEnd` (`slot: 'e'`, `fx: 'interestAura'`) | `sid`, `tid`, `x`, `y`, `r: 250`, `ms: 3000`, `tickMs: 500`, `color: 0x7ed957` | `e.cast`: spawns follow-anchored orbiting coin & compound-curve swarm; intensifies angular speed on every `500 ms` tick; dissolves cleanly on `trapEnd`. |
| `tgt` + `cc` (`slot: 'r'`, `fx: 'foreclose'`) | `sid`, `x0`, `y0`, `x1`, `y1`, `color: 0xf4e04d`; `cc.type: 'disarm'`, `ms: 1800` | `r.cast` + `r.land` (Solvent): catenary gold bank-chains & padlock seal slamming onto `enemyChamp` within `420 px`. |
| `circle` + `knock` + `heal` (`slot: 'r'`, `fx: 'liquidate'`) | `sid`, `x`, `y`, `r: 340`, `delay: 200`, `color: 0xff533c`; `knock` (`dist: 220`); `heal` | `r.cast` + `r.land` (Overdraft): crimson clearance-sale shock-crest + returning emerald heal receipt ribbons per champion hit. |

### 1.4 Architectural Guardrails

- **Selective HDR Bloom:** `UnrealBloomPass` runs at `threshold: 1.06`, `radius: 0.28`, base `strength: 0.32` (pulsing up to `0.55` via `k.bloomPulse` during Beat 3 climax). Only Hot Core geometry (`> 1.05` linear) triggers bloom; Dark and Mid layers stay crisp when bloom is OFF.
- **Depth-Softened Contact Seams:** All ground planes, vault shutters, and shock-crest skirts bind `DEPTH_FADE_GLSL` with shared `depthShared` uniforms (`uHasDepth = 1.0` desktop, `uHasDepth = 0.0` mobile fallback).
- **Zero-Alloc, NaN-Safe, Deterministic:** Pre-allocated `k.vfxPool` handles and module-level scratch `Vector3`/`Matrix4`/`Color` objects only; guarded `pow(max(0.0001, x), p)` and `normalize(v + vec3(1e-5))` in GLSL; `k.rng()` (`createSeededRng`) exclusively; pure parametric `evaluateAt(t)` timelines.
- **Hard Draw-Call Budget:** Desktop peak delta `<= 45` draw calls (`<= 3` pooled `PointLight`s), Mobile peak delta `<= 20` (`0–1` `PointLight`, `uHasDepth = 0.0`).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact mirror of [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 5, Entry 25 — 8 locked silhouettes covering `AA`, `E`, and both `Solvent` and `Overdraft` variants of `Q`, `W`, `R`):

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `ledger` AA | Basic Attack (Melee) | `Angular Cone` | Heavy emerald-and-gold abacus-blade chop throwing metallic green-ledger ink sparks from `RightHand` sword | `#0E2B1E` / `#2E7D5B` / `#FFF5A8 (2.0x)` | Melee 125 px; socket `RightHand` slam | 45ms blade weight; brass-emerald cleave flash; 5 bouncing gold cent sparks |
| `ledger` Q (Solvent) | Audit Trail (`line`) | `Linear Rail` | Unrolling 480 px glowing emerald receipt-tape carpet stamped with bold red-ink audit checkmarks marching down the lane | `#0C291C` / `#2E7D5B` / `#F4E04D (2.6x)` | Range 480 px, width 130 px, delay 250 ms; slow 30% 1500 ms | 65ms receipt printer whirr; crisp illuminated paper-lane slam + checkmark sparks; curling perforated paper edges |
| `ledger` Q (Overdraft) | Write-Off (`dash`) | `Fault-Line Rupture` | Violent crimson red-crayon slash-dash tearing a jagged negative-balance strikethrough trench straight through the floor | `#3B0E0E` / `#FF533C` / `#FFF0CC (2.8x)` | Range 380 px, hitRadius 85 px | 50ms pen-grind lean; jagged crimson gouge across floor + flying wax-crayon shards; glowing red deficit scar |
| `ledger` W (Solvent) | Quarterly Close (`self`) | `Curved Refractive Dome/Wall` | Hinged gold-trimmed bank-ledger vault shutters clamping around Ledger for 2s damage reduction while filling the budget bar | `#2E2608` / `#F4E04D` / `#E0FFF0 (2.4x)` | Self 2000 ms; +30% budget, 20% DR | 50ms vault-bolt click; solid golden-green ledger plates with Fresnel trim; settling gold dust |
| `ledger` W (Overdraft) | Bailout (`self`) | `Architectural Drop` | Emergency crimson-gold federal relief crate parachuting onto Ledger, burning 12% max HP in red sparks to refill 50% budget | `#3B0E12` / `#FF533C` / `#FFF5A8 (2.8x)` | Self Overdraft only; ends Overdraft, 50% budget, costs 12% max HP (non-lethal) | 70ms siren drop; abrupt crimson blood-price flash + gold bailout beam; fading emergency flare smoke |
| `ledger` E | Compound Interest (`zone`) | `Flocking Swarm` | Accelerating spiral swarm of 60 spinning emerald-gold percentage coins and rising compound-curve bars orbiting Ledger for 3s | `#123320` / `#7ED957` / `#FFF5A8 (2.6x)` | Self radius 250 px, 3000 ms, tick 500 ms; slow 30% | 55ms coin-stack chime; escalating orbit speed each 500ms tick + bright chime rings; scattering clinking coins |
| `ledger` R (Solvent) | Foreclosure (`target`, disarm) | `Catenary Chains` | Heavy gilded padlock-and-chain shackles slamming from floor anchors onto the enemy champion, binding their weapons for 1.8s | `#332908` / `#F4E04D` / `#FFFFFF (3.0x)` | Range 420 px enemyChamp; disarm 1800 ms, slow 30% 1500 ms, +30% budget | 90ms padlock clank; 2-frame golden seal flash + taut crossed bank-chains; fading foreclosure notice stamp |
| `ledger` R (Overdraft) | Liquidation (`circle`, knockback) | `Cresting Wave` | Explosive crimson "CLEARANCE SALE" price-tag shockwave crest blasting everyone outward while emerald heal receipts whip back to Ledger | `#3D0B10` / `#FF533C` / `#FFFFFF (3.1x)` | Self radius 340 px, delay 200 ms; knockback 220 px + heal per champ hit | 90ms auction-gavel silence; 3-frame red-gold shock-crest + radial price-tag blast; raining red discount tags |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop

- **Cycle Period:** `1.80 s` deterministic sine/cubic loop evaluated via `evaluateAt(t % 1.80)`.
- **Pose & Squash/Stretch:** Heavy juggernaut stance anchored at `feet` (`y = 0.04`, zero foot slide verified against floor grid). Torso (`chest`) executes a `0.025` vertical breath compression paired with subtle `1.015 / 0.985` squash-stretch.
- **Prop Follow-Through:** `1H_Sword` (`hand_r`) dips slightly on exhale with a `2-frame` delayed wrist recovery; `Badge_Shield` / calculator visor (`hand_l`) tilts forward every second half-cycle as if checking the balance sheet.
- **Stance Ambient Cue (Zero Clutter):**
  - **Solvent (`kit:stance:solvent`):** Faint emerald hairline glint along the `weapon_tip` abacus edge (`HDR 0.85x`, below bloom threshold) plus a crisp gold sheen pulse whenever `budget` ticks upward.
  - **Overdraft (`kit:stance:overdraft`):** Visor (`head`) and blade seam pulse low-frequency red-ink warning ticks (`#FF533C`, `0.95x` mid-value, never obstructing silhouettes) with 4 sparse rising crimson deficit embers per second from `chest`.

### 3.2 Basic Attack (`AA` — Melee Abacus-Blade Chop)

- **Topology:** `Angular Cone` (heavy calligraphic vertical-diagonal chop arc).
- **Palette:** Dark `#0E2B1E` / Mid `#2E7D5B` / Hot Core `#FFF5A8 (2.0x)` (in `overdraft`, edge highlight shifts mid-tint toward `#FF533C` while preserving the `#FFF5A8` core).
- **Breakdown (`0.42 s` total):**
  1. **Wind-up (`0–45 ms`):** `k.recoil(sid, 'atk', 0.45)` pulls `1H_Sword` back over right shoulder; `weapon_tip` gathers a tight brass-emerald bead (`0.18 m` radius) + faint `k.pulseRim(sid, 0xf4e04d, 0.8, 0.12)`.
  2. **Socket Release & Trail (`45–155 ms`):** Pooled `createArcRibbonGeometry` (100-degree vertical-canted wedge spanning `125 px = 1.25 m` reach) sweeps from `weapon_tip` through target `chest`. Two-layer stack: dark `#0E2B1E` ink-backing ribbon (`alpha 0.85`) + carved `#2E7D5B` ledger-ruled mid-ribbon with `#FFF5A8 (2.0x)` leading edge.
  3. **Hit Impact (`120 ms`):** Crisp brass-emerald directional spark cross at target `chest`, `5` instanced metallic gold cent sparks (`createShardGeometry`) bouncing off the floor with deterministic `k.rng()` arcs, brief `PointLight` (`peak 6`, `0.16 s`), and target material hit flash.
  4. **Miss / Cancel Path:** If target steps out of `125 px` or dies mid-swing, the arc ribbon completes its `155 ms` sweep and dissolves via curl erosion with zero hit sparks, zero `PointLight`, and smooth `140 ms` follow-through back to idle pose.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R` + Variants)

### 4.1 `Q (Solvent)` — Audit Trail (`line`, `Linear Rail`)

- **Authoritative Spec:** `range: 480 px`, `width: 130 px`, `delay: 250 ms`, `slow: 30% (1500 ms)`, wire `area` (`fx: 'auditLine'`).
- **Beat 1 (Anticipation, `0–90 ms`):** Ledger braces `1H_Sword` down at `weapon_tip` and raises `hand_l` calculator visor; emerald ink streams inward along 6 micro-ticks into `weapon_tip`; `k.pulseRim(sid, 0x2e7d5b, 1.1, 0.25)` and `k.recoil(sid, 'q', 0.5)`.
- **Beat 2 (Telegraph, `0–185 ms`):** Authoritative `telegraph.js` renders exact `480 x 130 px` rectangle (`len: 4.8 m`, `w: 1.3 m`). Overlaid with a low-alpha emerald perforated receipt-paper SDF perimeter (`createSdfSigilMaterial`) with crisp sprocketed tractor-feed holes along both long edges.
- **Beat 3 (Pre-Impact Hold + Climax, `185–250 ms` hold -> `250 ms` climax):** `65 ms` receipt-printer whirr compression where the perimeter ticks tighten `8%` inward and dim to `0.15` alpha (`holdDip`), then snap at exact `t = 250 ms` via `easeOutExpo`: `#F4E04D (2.6x)` core receipt-lane slam, 2-frame `k.bloomPulse(0.46, 0.14)`, `k.impactPost` directional shockwave down the lane axis, and `k.light(..., 0x2e7d5b, 12, 0.28)`.
- **Beat 4 (Sustained Payload, `250–680 ms`):** Authored 3D unrolling emerald receipt-tape carpet (`4.8 m x 1.3 m`, elevated `0.06 m` with `DEPTH_FADE_GLSL` edge seam) stamped sequentially with 4 bold red-ink audit checkmarks (`InstancedMesh` extruded check glyphs popping along the lane) + 2-phase curl flowmap ink drift along ledger columns. Slowed targets carry a subtle emerald receipt-tag tick at `feet` for `1500 ms`.
- **Beat 5 (Cooling Aftermath, `680–1150 ms`):** Perforated paper edges curl upward slightly and dissolve via thresholded alpha erosion (hot `#F4E04D` edge -> dark `#0C291C` ink soot); 10 drifting paper-chad specks fade out; `PointLight` decays monotonically to `0.0`.
- **Test Scene Setup:** Place 1 stationary dummy at `260 px` inside the `130 px` lane, 1 moving dummy strafing across the `480 px` tip, and 1 out-of-bounds dummy `20 px` outside the lateral edge. Verify exact `480 x 130 px` boundary parity and verify only the inside dummies receive the hit spark and `30%` slow cue.

### 4.2 `Q (Overdraft)` — Write-Off (`dash`, `Fault-Line Rupture`)

- **Authoritative Spec:** `range: 380 px`, `hitRadius: 85 px`, wire `dash` (`fx: 'writeOffDash'`). Instant-cast compression rule applies.
- **Beat 1 (Anticipation, `0–50 ms` compressed):** Ledger hunches forward into an aggressive pen-grind lean (`k.recoil(sid, 'q', 0.7)`), `weapon_tip` ignites with `#FF533C` wax-crayon sparks, `k.pulseRim(sid, 0xff533c, 1.4, 0.25)`.
- **Beat 2 (Telegraph, `0–50 ms`):** Crisp `380 x 170 px` (`2 * hitRadius 85 px`) jagged crimson strikethrough guide flashes along the dash corridor via `telegraph.js` + SDF hairline.
- **Beat 3 (Pre-Impact Hold + Climax, `0–50 ms` hold -> `50 ms` launch):** `50 ms` pen-grind crouch dip followed by violent forward tear at launch: `#FFF0CC (2.8x)` blazing leading slash edge, `k.impactPost` localized shear ripple along dash vector, `k.bloomPulse(0.50, 0.16)`, `k.light(..., 0xff533c, 14, 0.25)`.
- **Beat 4 (Sustained Payload, `50–450 ms`):** Segmented zigzag fault-line floor trench (`3.8 m` length) carved behind `feet` with beveled dark `#3B0E0E` deficit crust, glowing `#FF533C` inner seam (`DEPTH_FADE_GLSL` floor blend), and 14 tumbling crimson wax-crayon shards (`createDebrisChunkGeometry`) ejected laterally from `weapon_tip`. Each enemy struck within `85 px` pops a sharp diagonal red strikethrough cross across `chest`.
- **Beat 5 (Cooling Aftermath, `450–1050 ms`):** Crimson deficit scar cools from `#FFF0CC` core to smoldering `#3B0E0E` fissure via alpha erosion; 8 tiny wax embers drift upward; light returns cleanly to `0.0`.
- **Test Scene Setup:** Force `overdraft` stance (`kit:stance:overdraft`), line up 2 enemy dummies at `160 px` and `340 px` along a `380 px` path plus 1 wall obstacle mid-lane to test wall-clipped stop vs full `380 px` traverse.

### 4.3 `W (Solvent)` — Quarterly Close (`self`, `Curved Refractive Dome/Wall`)

- **Authoritative Spec:** `self`, `duration: 2000 ms`, `+30% budget`, `20% dmgReduction`, wire `buff` + `budget` (`ev: 'gain'`).
- **Beat 1 (Anticipation, `0–50 ms` compressed):** Ledger snaps `hand_l` `Badge_Shield` inward across `chest`; golden ledger lines contract from `1.3 m` radius toward `chest`; `k.pulseRim(sid, 0xf4e04d, 1.2, 0.3)`.
- **Beat 2 (Telegraph, `0–50 ms`):** Compact `1.1 m` ground perimeter bezel (`#F4E04D`) frames Ledger's stance radius without obscuring melee threat zones.
- **Beat 3 (Pre-Impact Hold + Climax, `0–50 ms` hold -> `50 ms` lock):** `50 ms` mechanical vault-bolt click compression, then 4 hinged gold-trimmed bank-ledger vault shutters slam closed around `chest` with `#E0FFF0 (2.4x)` seam lock flash, `k.bloomPulse(0.42, 0.12)`, and an emerald-gold upward `budget` gain chevron (`+30%`).
- **Beat 4 (Sustained Payload, `50–2000 ms`):** Curved faceted Fresnel vault cupola (`createEnergyDomeMaterial`, `DEPTH_FADE_GLSL` glowing floor contact rim) segmented into 4 hinged brass-bordered plates (`#2E2608` frame, `#F4E04D` beveled louvers, `#E0FFF0` lock rivets). Incoming hits during the `2000 ms` DR window trigger localized hexagonal shutter ripples without spawning new materials.
- **Beat 5 (Cooling Aftermath, `2000–2480 ms`):** Vault shutters swing outward `20 deg` and dissolve via curl-flowmap alpha erosion; fine settling gold ledger dust drifts downward; light fades to `0.0`.
- **Test Scene Setup:** Start in `solvent` with `40%` budget (`kit:budget:40`), trigger `W` while an enemy dummy fires 3 auto-attacks into Ledger to verify shutter ripple feedback, `+30%` budget gain pulse (`kit:budget:70`), and clean `2000 ms` expiry.

### 4.4 `W (Overdraft)` — Bailout (`self`, `Architectural Drop`)

- **Authoritative Spec:** `self` (Overdraft only), `mana: 0`, ends Overdraft, restores `50%` budget, costs `12% max HP` (non-lethal, floor `1 HP`), wire `buff` + `budget` (`ev: 'restore'`).
- **Beat 1 (Anticipation, `0–70 ms`):** Ledger raises both arms (`hand_l`, `hand_r`) while a crimson blood-price tether draws `12%` HP red sparks inward to `chest`; overhead emergency beacon drop-shadow locks onto `feet`.
- **Beat 2 (Telegraph, `0–70 ms`):** Crisp octagonal hazard drop-pad stencil (`1.15 m` radius, crimson-gold dashed border) appears under `feet`.
- **Beat 3 (Pre-Impact Hold + Climax, `0–70 ms` hold -> `70 ms` touchdown):** `70 ms` siren-drop silence, followed by abrupt crimson-gold touchdown: emergency federal relief crate slams onto Ledger (`#FFF5A8 (2.8x)` vertical bailout beam + `#FF533C` HP-burn spark burst), `k.impactPost` radial relief shockwave, `k.bloomPulse(0.52, 0.18)`, `k.light(..., 0xf4e04d, 15, 0.35)`.
- **Beat 4 (Sustained Payload, `70–520 ms`):** Sculpted armored crimson-gold relief crate panels (`#3B0E12` chassis, `#FF533C` emergency striping, `#FFF5A8` core) split open radially into 4 hinged sides as a clean emerald-gold budget restoration column re-initializes `solvent` stance trim (`50%` budget).
- **Beat 5 (Cooling Aftermath, `520–1050 ms`):** Crate panels erode into dark soot; rising crimson emergency flare smoke (`createSoftSmokeMaterial`, depth-faded) dissipates; `PointLight` decays to `0.0`.
- **Test Scene Setup:** Run two cases: (A) `overdraft` at `80% HP` — verify full Bailout drop, HP cost spark, and stance switch back to `solvent` (`50%` budget); (B) `overdraft` at `5% HP` — verify non-lethal floor (`1 HP`) still completes cleanly; (C) `solvent` state — verify cast is rejected with zero VFX leak.

### 4.5 `E` — Compound Interest (`zone`, `Flocking Swarm`)

- **Authoritative Spec:** `self`-centered `zone`, `radius: 250 px` (`2.5 m`), `duration: 3000 ms`, `tickMs: 500 ms` (6 ticks), `slow: 30% (700 ms)`, wire `zone` + `trapEnd` (`fx: 'interestAura'`). Works in both `solvent` and `overdraft`.
- **Beat 1 (Anticipation, `0–55 ms` compressed):** Ledger taps `hand_l` calculator prop; 6 gold coin glints spiral rapidly out from `chest`; `k.pulseRim(sid, 0x7ed957, 1.1, 0.25)`.
- **Beat 2 (Telegraph, `0–55 ms`):** Authoritative `telegraph.js` circular footprint (`r = 250 px = 2.5 m`) paired with a low-alpha dark emerald compound-curve axis grid (`#123320`) on the ground.
- **Beat 3 (Pre-Impact Hold + Climax, `0–55 ms` hold -> `55 ms` ignition):** `55 ms` coin-stack chime compression followed by spiral launch burst at `t = 55 ms`: `#FFF5A8 (2.6x)` radial chime ring expands to exact `2.5 m` perimeter (`DEPTH_FADE_GLSL` contact rim), `k.bloomPulse(0.44, 0.14)`, `k.light(..., 0x7ed957, 10, 0.25)`.
- **Beat 4 (Sustained Payload, `55–3000 ms`):** Single `InstancedMesh` flocking swarm of `60` spinning emerald-gold percentage coins (`%` beveled discs) and rising step-bar compound-interest columns orbiting Ledger's live position within `2.5 m`. Every `500 ms` sim tick (`0.5s, 1.0s, 1.5s, 2.0s, 2.5s, 3.0s`), orbit angular velocity escalates `+18%`, bar heights step upward along an exponential curve, and a crisp `#FFF5A8` tick-chime pulse ripples across the floor boundary.
- **Beat 5 (Cooling Aftermath, `3000–3550 ms` or immediate on `trapEnd`):** Coins break orbit tangentially, scatter onto the floor with damped clink bounces, and erode smoothly to zero alpha; ground axis dissolves; light fades to `0.0`.
- **Test Scene Setup:** Move Ledger along a 3-second patrol path through 2 enemy dummies (1 stationary inside `250 px`, 1 entering at `t = 1.2s` and exiting at `t = 2.2s`). Verify swarm tracks Ledger smoothly, ticks fire at exact `500 ms` intervals, and `trapEnd` terminates cleanly without orphaned instances.

### 4.6 `R (Solvent)` — Foreclosure (`target`, disarm, `Catenary Chains`)

- **Authoritative Spec:** `range: 420 px` (`enemyChamp`), `disarm: 1800 ms`, `slow: 30% (1500 ms)`, `+30% budget`, wire `tgt` + `cc` (`type: 'disarm'`) + `budget` (`ev: 'gain'`).
- **Beat 1 (Anticipation, `0–90 ms`):** Ledger drives `1H_Sword` upright and stamps `hand_l` seal forward (`k.recoil(sid, 'r', 0.8)`); 4 dark-gold bank anchor stakes manifest around the target champion's `feet` (`1.1 m` square) while golden tension lines draw inward toward target `chest`; `k.pulseRim(sid, 0xf4e04d, 1.5, 0.4)`.
- **Beat 2 (Telegraph, `0–90 ms`):** Crisp gilded foreclosure seal stencil (`0.95 m` radius) locks under target `feet` with 4 anchor-stake markers linked to Ledger.
- **Beat 3 (Pre-Impact Hold + Climax, `0–90 ms` hold -> `90 ms` padlock clamp):** `90 ms` heavy padlock-clank compression where all 4 chains freeze taut, then snap shut at `t = 90 ms`: 2-frame `#FFFFFF (3.0x)` golden seal climax flash on target `chest`, `k.impactPost` radial shockwave + brief 2-frame impact accent (clamped off under `reducedMotion`), `k.bloomPulse(0.55, 0.22)`, `k.light(..., 0xf4e04d, 16, 0.35)`. Simultaneously fires a golden budget-gain ribbon back to Ledger (`+30%` budget).
- **Beat 4 (Sustained Payload, `90–1890 ms` matching `1800 ms` disarm):** Four instanced catenary gold-iron bank chains (`#332908` dark iron links, `#F4E04D` gilded bevels) anchored to ground stakes cinch across the target champion's `hand_r` and `hand_l` weapon sockets, capped by an oversized spinning 3D brass padlock over `chest` / `head` that pulses while `disarm` persists.
- **Beat 5 (Cooling Aftermath, `1890–2450 ms`):** Padlock pops open and fractures into 8 eroding brass shards; chains slacken onto the floor (`DEPTH_FADE_GLSL` fade) and dissolve alongside a fading `"FORECLOSED"` wax-seal floor stamp; light decays to `0.0`.
- **Test Scene Setup:** Place enemy champion dummy at `380 px` (in range) and second dummy at `460 px` (out of range). Trigger `R (Solvent)` on moving target dummy to confirm chains and padlock track live target motion for full `1800 ms` disarm and clean budget return to Ledger.

### 4.7 `R (Overdraft)` — Liquidation (`circle`, knockback, `Cresting Wave`)

- **Authoritative Spec:** `self`-centered `circle`, `radius: 340 px` (`3.4 m`), `delay: 200 ms`, `knockback: 220 px`, `healOnHit` per champion hit, wire `circle` (`fx: 'liquidate'`) + `knock` + `heal`.
- **Beat 1 (Anticipation, `0–110 ms`):** Ledger slams `1H_Sword` and `Badge_Shield` together overhead (`k.recoil(sid, 'r', 0.9)`), drawing crimson auction-tag wisps inward to `chest`; `k.pulseRim(sid, 0xff533c, 1.6, 0.45)`.
- **Beat 2 (Telegraph, `0–110 ms`):** Authoritative `telegraph.js` renders exact `340 px` (`3.4 m`) self-centered circle with a jagged crimson-gold `"CLEARANCE SALE"` perforated border SDF (`createSdfSigilMaterial`).
- **Beat 3 (Pre-Impact Hold + Climax, `110–200 ms` hold -> `200 ms` blast):** `90 ms` auction-gavel silence where the ring contracts `10%` inward and darkens to `#3D0B10` (`holdDip`), then detonates at exact `t = 200 ms`: 3-frame `#FFFFFF (3.1x)` crimson-gold blast core, `k.impactPost` radial shockwave + subtle heat-haze distortion (capped on `med`, off on `low`), `k.bloomPulse(0.55, 0.25)`, `k.light(..., 0xff533c, 18, 0.40)`, `k.shake(0.18)`.
- **Beat 4 (Sustained Payload, `200–720 ms`):** 3D curved cresting crimson shockwave wall (`createEnergyDomeGeometry` flared crest, 2-phase curl flowmap erosion, `DEPTH_FADE_GLSL` ground contact rim) expands rapidly from `0.6 m` to `3.4 m`, flinging 28 instanced red price-tag rectangles outward as hit foes slide `220 px` back. For every enemy champion hit, a crisp emerald `#7ED957` heal receipt ribbon whips back along a curved spline from the knocked victim into Ledger's `chest`.
- **Beat 5 (Cooling Aftermath, `720–1350 ms`):** Shock-crest erodes from `#FFFFFF` hot rim into dark `#3D0B10` scorch soot; raining red discount tags flutter down to floor and fade; `PointLight` decays smoothly to `0.0`.
- **Test Scene Setup:** Force `overdraft` stance, surround Ledger with 2 enemy champion dummies at `180 px` and `310 px` (inside `340 px`), 1 minion dummy at `220 px`, and 1 dummy at `380 px` (outside). Verify exact `340 px` radius, `220 px` knockback trails, and returning emerald heal ribbons ONLY from the 2 enemy champions.

---

## 5. Combo, Stance & State-Transition Verification Flow

Run this end-to-end deterministic sequence (`seed(42)`) in the VFX Practice Ground to verify all 8 silhouettes and forced `Budget` stance transitions:

1. **Solvent Open (`t = 0.0–3.2 s`):** Start in `solvent` (`kit:budget:65`). Cast `Q (Solvent)` Audit Trail across 2 moving dummies (`t = 0.2 s`), walk into melee range (`125 px`), weave `AA` -> `E` Compound Interest (`t = 1.0 s`, 6 ticks over `3.0 s`), then cast `W (Solvent)` Quarterly Close (`t = 1.6 s`) while absorbing incoming dummy hits (`budget` climbs to `95%`).
2. **Solvent Ult (`t = 3.5–5.5 s`):** Cast `R (Solvent)` Foreclosure on the front dummy (`360 px`), verifying catenary chains, padlock disarm (`1800 ms`), and `+30%` budget gain glow.
3. **Forced Budget Break -> Overdraft (`t = 6.0 s`):** Apply burst damage to drop `kit:budget` from `100` to `0`. Verify `{ k: 'budget', ev: 'break' }` triggers the emerald-to-crimson shatter burst and swaps Ledger's ambient rim and Q/W/R kit slots immediately to `overdraft`.
4. **Overdraft Burst Rotation (`t = 6.3–9.0 s`):** Cast `Q (Overdraft)` Write-Off dash through 2 dummies (`380 px` red-crayon floor trench) -> weave rapid Overdraft `AA` -> cast `R (Overdraft)` Liquidation (`340 px` cresting price-tag blast, `220 px` knockback, 2 returning emerald heal ribbons).
5. **Emergency Bailout Recovery (`t = 9.5–11.0 s`):** Before the `6000 ms` Overdraft timer expires, cast `W (Overdraft)` Bailout. Verify the parachuting relief crate, `12%` non-lethal HP burn sparks, `{ k: 'budget', ev: 'restore' }` emerald pulse (`50%` budget), and immediate reversion of Q/W/R back to `solvent`.
6. **Natural Overdraft Expiry Test (`t = 12.0–18.5 s`):** Trigger a second budget break and let the full `6000 ms` Overdraft window expire without Bailout; verify clean automatic restoration to `solvent` (`35%` budget) with zero stuck crimson meshes or orphaned `PointLight`s.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Practice Ground Controls & Deterministic Runtime Hooks

- **Layer Isolation Toggles:** Independent toggles for `Pose / Recoil`, `Telegraph (telegraph.js)`, `Core 3D Mesh`, `Secondary Trails & Instanced Swarm`, `Depth Seam (DEPTH_FADE_GLSL)`, and `Optical Post (ImpactPostPass + Bloom)`. Disabling any layer hides only that layer while keeping the shared timeline clock synchronized.
- **Timeline & Determinism API (`window.__three.fxDebug`):**
  - `evaluateAt(t)`: Pure parametric evaluation supporting playback rates `0.25x–2.0x` and exact `1/60 s` single-frame stepping across all 5 beats.
  - `seed(n)`: Reseeds `createSeededRng(n)` for coin swarm orbits, wax-crayon shard trajectories, price-tag rain, and ink sparks (`Math.random()` strictly banned).
  - `setPausedForScreenshot(true)`: Freezes `dt = 0` while keeping `depthTarget` pre-pass and `EffectComposer` live for frame-accurate HDR captures.
  - `setBloomEnabled(bool)`: Toggles `UnrealBloomPass` live to confirm every silhouette reads crisply from dark-rim to mid-hue to hot core with bloom OFF.
  - `setReducedMotion(true)`: Clamps `uImpactFrame = 0`, zeroes `k.shake`, disables chromatic aberration and rapid strobe flashes while retaining all 3D silhouettes, telegraphs, depth seams, and smooth color fades.

### 6.2 Quality Tier Fallbacks & Budget Gate

| Check | Desktop (`high`) | Mobile (`med`) | Low-End (`low`) |
| --- | --- | --- | --- |
| Peak VFX draw call delta | `<= 45` | `<= 20` | `<= 12` |
| Depth soft-fade (`DEPTH_FADE_GLSL`) | Enabled (`uHasDepth = 1.0`, opaque pre-pass) | Fallback (`uHasDepth = 0.0`, radial edge fade) | Fallback (`uHasDepth = 0.0`) |
| `E` Coin Swarm / `R` Price Tags instance count | `60` coins / `28` tags | `36` coins / `16` tags | `20` coins / `10` tags |
| Optical `ImpactPostPass` | Full shockwave + heat-haze + impact accent | Lite shockwave + color wash only | Bypassed |
| Pooled `PointLight`s | `<= 3` (`0.0` at rest) | `<= 1` (`0.0` at rest) | `0` |

### 6.3 Acceptance Gate Checklist

- [ ] All 8 locked silhouettes (`AA`, `Q Solvent/Overdraft`, `W Solvent/Overdraft`, `E`, `R Solvent/Overdraft`) match [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) with zero generic glowing rings.
- [ ] Every skill exhibits the full 5-beat curve including a visible `50–90 ms` pre-impact hold dip and selective bloom (`threshold: 1.06`) on Hot Cores only.
- [ ] Zero per-frame allocations (`new THREE.*`), zero `Math.random()`, zero `NaN` fragments in GLSL (`pow(max(0.0001, ...))`), and clean `dispose()` leak check.
- [ ] Authoritative `telegraph.js` hitboxes (`480x130`, `380/r85`, `r250`, `420`, `r340`) match visual payloads with `0 px` drift.
- [ ] Programmer-office accounting theme reads unmistakably: receipt-tape audit carpet, red-crayon strikethrough, vault shutters, federal bailout crate, compound-interest coins/bars, gilded foreclosure padlock, and clearance-sale price tags.
