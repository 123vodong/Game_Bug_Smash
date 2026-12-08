# 3D Champion Model, PBR Material & Animation Brief — Ledger (`ledger`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Silhouette Matrix:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Master Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/ledger.md`](../../prompts/ledger.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| **ID / Display Name** | `ledger` — **Ledger, the Accountant** |
| **Role / Lane** | Juggernaut / `top` |
| **Blurb** | "Every hit is an expense. Every kill is a write-off. Nobody has ever audited him and lived." |
| **Attack Type / Range** | `melee` / `125 px` (`base.as: 0.64`, `base.ms: 335`) |
| **Primary Color (`colorHex`)** | `#2e7d5b` (Ledger Emerald) |
| **Look Spec (`look`)** | `outfit: 'vest'`, `hat: 'visor'`, `prop: 'calculator'`, `palette: [0x2e7d5b, 0xf4e04d]` |
| **Stance / Kit Mechanic** | **Budget Bar & Forced Stance (`kit:stance:solvent` / `kit:stance:overdraft`, `kit:budget:<0-100>`):** Budget absorbs post-mitigation damage; breaking budget (`0%`) forces `overdraft` for `6000 ms` (`+20% MS`, `+30% AS`, `+10% AD`, `-30% Armor/MR`) and swaps `Q`, `W`, and `R` to crimson red-ink variants (`Write-Off`, `Bailout`, `Liquidation`). |

### 1.2 Locked Archetype & Isometric Silhouette Read

- **Archetype Lock:** `A1_BULWARK` (Heavy Tank / Juggernaut)
- **Base Archetype Proportions:** `H: 2.18 / ShW: 1.38 / WaistW: 0.86 / HipY: 0.74 / ShY: 1.68 / NeckY: 1.88` (world height convention `feet y = 0.00`, facing `+Z`, multiplied by `CHAMP_SCALE = 0.72`).
- **Final Scale Multiplier (`[H, W]`):** `[1.12, 1.16]` (broad, immovable banker-juggernaut footprint distinct from `stack` server pauldrons, `guard` peaked security cap, `lex` briefcase cleaver, and `roadmap` whiteboard banner).
- **18-Unit Isometric Silhouette Read (`FOV 32 deg`, `pitch 55 deg`):** Unmistakable wide emerald translucent accountant eyeshade visor projecting forward from the brow, broad chamfered banker waistcoat shoulders with gold fob-chain trim, heavy mechanical adding-machine maul with trailing paper-roll ribbon in `hand_r`, wide gold-trimmed Balance-Sheet Vault Shield on `hand_l`, and twin stacked locked ledger-binders strapped across the upper back.

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)

All sockets expose zero-allocation world transforms via `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` for [`../../prompts/ledger.md`](../../prompts/ledger.md):

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` | Authoritative VFX Consumers (`src/three/fx/skills/ledger.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, +0.72, +0.06)` (calculator impact platen) | `AA` abacus-blade chop, `Q (Solvent)` Audit Trail receipt printer feed, `Q (Overdraft)` Write-Off crayon-slash tip, `R (Solvent)` Foreclosure slam |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(+0.02, -0.34, +0.04)` (`rotX = +PI/2`) | Beat 1 anticipation sparks, melee follow-through ink motes |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(-0.04, -0.32, +0.08)` (vault shield hub) | `W (Solvent)` Quarterly Close vault-shutter hinge anchor, `R (Solvent)` Foreclosure padlock seal cast, Budget intact/broken shield readout |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.50, +0.08)` | `W (Solvent)` vault cupola hub, `W (Overdraft)` Bailout HP-burn flash, `E` Compound Interest 60-coin swarm hub, `budget` break/restore pulse |
| `head` | `torso -> headG -> head` | `(0.00, 2.02, +0.04)` | Green accountant visor glint, Overdraft deficit alarm flicker, reactive Fresnel rim (`bs-champ-rim-v1`) |
| `feet` | `this.root` | `(0.00, 0.04, 0.00)` | `Q (Solvent)` `480x130 px` receipt carpet start, `Q (Overdraft)` `380 px` floor trench, `E` `250 px` coin aura rim, `R (Overdraft)` `340 px` Liquidation shock-crest |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

All sub-parts are built in plain ES-module Three.js r160 (`src/three/units/proc.js` and `gear.js`) with zero raw un-beveled cubes. Each limb merges its `matte`, `metal`, and `accent` sub-meshes into a single multi-group `BufferGeometry` cached once per `champId`.

| Limb / Rig Node | Sculpted Three.js Primitives (Zero Raw Boxes) | Baked Vertex-AO Range | LOD0 Tris (`high`/`med`) |
| --- | --- | :---: | :---: |
| `torso` (`hips -> torso`) | Beveled `ExtrudeGeometry` broad trapezoid banker waistcoat (`bevelThickness: 0.05`, `bevelSegments: 2`), sculpted V-collar crisp shirt insert, beveled brass waistcoat buttons + curved pocket-watch fob chain (`TubeGeometry`, 4 radial segs), stout chamfered utility belt (`LatheGeometry` profile). | `0.72` waist/underarm -> `1.00` collar/lapels | `176` |
| `head` (`torso -> headG`) | Sculpted tapered oval skull (`LatheGeometry`, 10 radial segs), combed executive hair crest (`ExtrudeGeometry` beveled sweep), curved translucent green accountant eyeshade visor (`CylinderGeometry` arc sector + beveled brass brow strap + headband). | `0.76` chin/neck -> `1.00` crown/visor rim | `134` |
| `armR` (`armR -> forearmR` + `propMesh`) | Rolled shirt-sleeve bicep (`CylinderGeometry` 8 segs with elastic arm-garter ring) + tapered capsule forearm + **Mechanical Adding-Machine Maul** (`ExtrudeGeometry` chamfered stepped calculator housing, tilted brass keybank strip, steel platen roller, curled receipt paper-roll tail). | `0.74` inner arm -> `1.00` platen/keys | `168` |
| `armL` (`armL -> forearmL` + off-hand) | Matching gartered banker sleeve + **Balance-Sheet Vault Shield** (chamfered octagonal `ExtrudeGeometry` steel-and-brass ledger vault door with central combination dial `CylinderGeometry`, recessed LED budget-meter bar, and corner brass reinforcements). | `0.74` shield back -> `1.00` dial/frame | `156` |
| `legL` & `legR` (mirrored pair) | Planted wide-stance (`x = +/- 0.28`) tailored charcoal trousers (`CylinderGeometry` tapered thighs + articulated knee cuff + heavy brogue-plated pillar boots sculpted via 2-step `LatheGeometry`). | `0.72` ankle/sole -> `0.98` hip crease | `132` (`66 x 2`) |
| `packRig` (dorsal harness) | Twin stacked locked **Accountant Ledger Binders** mounted horizontally/angled across upper back (`z = -0.30`): beveled hardbound spines (`ExtrudeGeometry`), brass corner clasps, and leather harness cross-straps (`TubeGeometry`). | `0.74` pack underside -> `1.00` top spine | `98` |
| **Totals & Draw Calls** | **7 merged limb geometries (`3` pooled PBR materials sharing `bs-champ-rim-v1`)** | **Continuous `0.72 - 1.00` vertical AO** | **`864 tris`** (`<= 900` cap), **`<= 3` draw calls** |

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Ledger uses strictly 3 pooled `MeshStandardMaterial` slots (`matte`, `metal`, `accent`) patched with `patchChampRim(mat, this._rimUniforms)` (`customProgramCacheKey = () => 'bs-champ-rim-v1'`, Fresnel exponent `2.6`):

| Material Slot | Assigned Surfaces | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive & Selective Bloom Gate (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Emerald banker waistcoat, crisp off-white dress shirt, charcoal trousers, leather binder covers, skin, hair, shoe leather | Waistcoat `#2e7d5b`, Shirt `#eef2ec`, Trousers `#1e2428`, Binder `#163a2a`, Paper `#f5f2e6` | `0.82` | `0.00` | `0.35` | `0x000000` idle (vertical AO baked `0.72 -> 1.00`). Zero idle bloom. |
| **Mat 1 (`metal`)** | Burnished gold vault-shield border, combination dial, waistcoat buttons & fob chain, brass calculator platen, brushed steel keybank & binder clasps | Gold `#f4e04d`, Steel `#aeb8c4`, Dark Iron `#3a444d` | `0.32` | `0.84` | `0.85` | `0x000000` idle; crisp specular highlights under 55-deg key light and `RoomEnvironment` IBL. |
| **Mat 2 (`accent`)** | Translucent emerald accountant eyeshade visor, vault-shield horizontal budget-meter LED bar, adding-machine digital readout strip | Solvent `#2ecc71` / `#f4e04d`; Overdraft `#ff533c` | `0.14` | `0.12` | `1.00` | **Idle luminance `< 0.90`:** `0.72` linear emissive in `solvent`, `0.84` pulsed red-ink tick in `overdraft` (zero idle bloom halo). **Active Cast / Climax:** Peaks to `1.45 - 2.30` (`> 1.15`) strictly during `Q`/`W`/`E`/`R` Beat 3 climax and `budget` break. |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) Tint Contract

- **Idle (`solvent`):** `uRimIntensity = 0.00` (clean silhouette, zero neon wash).
- **Persistent Overdraft Stance (`kit:stance:overdraft`):** Subtle stance edge trim `_stanceCol = 0xff533c`, `uRimIntensity = 0.28` (pulsing `0.22 - 0.36` at `2.2 Hz`, strictly below bloom threshold).
- **Hover Highlight:** `_hoverCol = 0xf4e04d`, `uRimIntensity = 0.40`.
- **Skill Cast & Stance Pulses:** `Q (Solvent)` `0x2e7d5b` (`peak 1.1`, `0.25 s`), `Q (Overdraft)` `0xff533c` (`peak 1.4`, `0.25 s`), `W (Solvent)` `0xf4e04d` (`peak 1.2`, `0.30 s`), `W (Overdraft)` `0xff533c` (`peak 1.5`, `0.35 s`), `E` `0x7ed957` (`peak 1.1`, `0.25 s`), `R (Solvent)` `0xf4e04d` (`peak 1.8`, `0.42 s`), `R (Overdraft)` `0xff533c` (`peak 2.0`, `0.45 s`).

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

### 4.1 Primary Weapon (`hand_r`) — Mechanical Adding-Machine Maul
- Heavy vintage brass-and-steel mechanical calculator mounted on a reinforced ledger-rod grip (`0.78 m` total reach).
- Top face features stepped rows of brushed-steel keys and an angled emerald/amber numeric LED strip (`Mat 2`); rear drum carries a curled white paper receipt roll (`ExtrudeGeometry` spiral tab) aligned to `weapon_tip` so `Q (Solvent)` Audit Trail feeds naturally from the platen.

### 4.2 Off-Hand Tool (`hand_l`) — Balance-Sheet Vault Shield
- Wide chamfered octagonal steel-and-gold vault door (`0.72 m` tall x `0.58 m` wide) embossed with an upright combination lock wheel and a segmented 5-cell horizontal **Budget Meter LED Bar** across the upper bezel.
- Anchors `W (Solvent)` Quarterly Close vault-shutter deployment and `R (Solvent)` Foreclosure padlock seal casts.

### 4.3 Dorsal Silhouette Anchor (`packRig`) — Locked Ledger-Binder Harness
- Twin thick emerald-and-brass hardbound accounting ledgers strapped horizontally across the upper back with heavy gilded corner locks, widening Ledger's rear-overhead silhouette cleanly against `stack` vertical RAID cylinders and `roadmap` diagonal flag quiver.

### 4.4 Live Stance & Buff Gear Visual Swaps (`kit:stance:*`, `kit:budget:<0-100>`)
- **Solvent Stance (`kit:stance:solvent`):**
  - Accountant visor rests upright at default brow pitch (`0.00 rad`), glowing calm emerald `#2ecc71` (`0.72` idle).
  - Vault shield Budget Meter LEDs illuminate proportionally to `kit:budget` (`0-100%` mapped to LED emissive brightness and gold-emerald saturation); vault louvers remain sealed flush.
  - Adding-machine receipt roll shows clean pale paper with subtle gold trim.
- **Overdraft Stance (`kit:stance:overdraft`, forced at `0%` budget for `6000 ms`):**
  - **Visor Snap:** Accountant visor tilts downward `-0.15 rad` aggressively over the brow, switching `Mat 2` emissive hue from emerald `#2ecc71` to red-ink deficit `#ff533c` (`0.84` pulsing).
  - **Vault Shield Breach State:** The vault shield's central dial unlocks and rotates `+45 deg` while the Budget Meter LED bar flashes hollow crimson warning ticks, visually signaling `-30% Armor/MR` and `+30% AS / +10% AD` overdrive.
  - **Adding-Machine Red-Ink Shift:** Platen LED strip shifts crimson, priming the maul for `Write-Off` dash cleaves and `Liquidation` slams.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

All poses evaluate deterministically through `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snap, `tau = 0.055 s` locomotion/recovery blend).

### 5.1 Idle & Office-Prop Fidget
- **Archetype `A1_BULWARK` Idle (`3.0 s` breathing period, `sy: +/- 0.015`):** Ground-pinned feet (`y = 0.00`, wide `+/- 0.28` stance), proud upright chest (`pitch -0.04 rad`), Balance-Sheet Vault Shield braced forward-left, slow lateral weight rock (`+/- 0.03 m`), dorsal binder pack steady. In `overdraft`, breathing cadence accelerates to `2.0 s` with tighter forward lean (`+0.08 rad`).
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.7 s` duration):** Raises `hand_l` vault shield diagonally into view, taps the adding-machine keys twice with a crisp wrist-heft (`armR`), then snaps the visor rim back with a satisfied authoritative nod; cancels in `0.08 s` on any input.

### 5.2 Locomotion (`Walk` / `Run` / `Haste Sprint`)
- **Walk (`70 - 259 px/s`):** Heavy measured stride (`6.5 + speed * 0.015 rad/s`), upright forward lean `0.07 rad`, arm/leg swing `0.42 / 0.48 rad`, CoM bob `0.04 m`, shield held steady across front-left.
- **Run (`260 - 419 px/s`):** Driving juggernaut march (`8.5 + speed * 0.016 rad/s`), forward lean `0.17 rad`, knee lift `0.68 rad`, counter-phase torso twist `+/- 0.18 rad`, dorsal binder pack damped by 2nd-order spring (`omega = 14`, `zeta = 0.72`).
- **Haste Sprint (`>= 420 px/s`, e.g., Overdraft `+20% MS` + Overtime):** Bull-charge lean `0.28 rad`, shield angled forward as a battering wedge, `feet` emits subtle floor dust puffs every half-stride (`high`/`med` only).

### 5.3 Basic Attack (`MELEE_SLAM` — 3-Beat Kinesthetic Curve)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `0 - 45 ms` VFX lock):** Hoists adding-machine maul high above right shoulder (`armR -2.15 rad`), torso twists `-0.35 rad`, `weapon_tip` aligns to receive `atk.fire` brass-emerald glint.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, damage at `p = 0.36`):** Heavy downward stamp-chop (`armR -> +0.72 rad`, `hipsY -0.08 m`, root lunge `+0.22 m`), `0.03 s` impact hold synced to 5 gold cent sparks. In `overdraft`, cycle compresses proportionally to `+30% AS` with sharper lateral wrist snap.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`):** Damped rise back to wide `A1` guard without halting lower-body recovery.

### 5.4 Per-Slot Skill Cast Archetypes & 5-Beat VFX Timestamp Lock

| Slot & Stance | Skill Name | Cast Archetype | VFX Hold Dip / Delay Lock (`../../prompts/ledger.md`) | Body Choreography & Hooks (`pulseRim` / `triggerCastRecoil`) |
| --- | --- | --- | --- | --- |
| **`Q` (Solvent)** | Audit Trail (`line`) | `cast_sweep` | `delay: 250 ms` (`holdDip: 65 ms`, `185 - 250 ms`) | Coils `-1.15 rad` yaw bracing `weapon_tip` low, holds `65 ms` receipt-printer whirr dip, then whips maul forward along `480 x 130 px` lane at `t = 250 ms`; `pulseRim(0x2e7d5b, 1.1, 0.25)`, `triggerCastRecoil('q', 0.50)`. |
| **`Q` (Overdraft)** | Write-Off (`dash`) | `cast_dash` | Compressed `holdDip: 50 ms` (`0 - 50 ms`) | Hunches into `+0.38 rad` pen-grind crouch for `50 ms`, launches into horizontal forward blade-tuck across `380 px` gouging trench, heel-skid brake; `pulseRim(0xff533c, 1.4, 0.25)`, `triggerCastRecoil('q', 0.70)`. |
| **`W` (Solvent)** | Quarterly Close (`self`) | `STANCE_SWAP` | Compressed `holdDip: 50 ms` (`0 - 50 ms`) | Snaps visor down `0.15 rad`, slams brass calculator squarely against `hand_l` vault shield at `t = 50 ms` locking 4 vault shutters; `pulseRim(0xf4e04d, 1.2, 0.30)`, `triggerCastRecoil('w', 0.40)`. |
| **`W` (Overdraft)** | Bailout (`self`) | `STANCE_SWAP` / `cast_channel` | `holdDip: 70 ms` (`0 - 70 ms`) | Raises both arms overhead drawing crimson HP-cost sparks inward (`0 - 70 ms`), absorbs crate touchdown at `t = 70 ms` with knee compression (`sy: 0.88`), snapping visor back up to `solvent` emerald; `pulseRim(0xf4e04d, 1.5, 0.35)`, `triggerCastRecoil('w', 0.55)`. |
| **`E`** | Compound Interest (`zone`) | `cast_channel` | Compressed `holdDip: 55 ms` (`0 - 55 ms`) | Draws `hand_r` maul and `hand_l` vault shield inward to `chest` (`0 - 55 ms`), flings both arms outward at `t = 55 ms` launching 60-coin orbit; `pulseRim(0x7ed957, 1.1, 0.25)`, `triggerCastRecoil('e', 0.42)`. |
| **`R` (Solvent)** | Foreclosure (`target`) | `cast_slam` | `holdDip: 90 ms` (`0 - 90 ms`) | Hoists maul upright and stamps `hand_l` vault seal forward, `90 ms` padlock-clank freeze, then heavy downward slam at `t = 90 ms` clamping catenary chains; `pulseRim(0xf4e04d, 1.8, 0.42)`, `triggerCastRecoil('r', 0.80)`. |
| **`R` (Overdraft)** | Liquidation (`circle`) | `cast_slam` | `delay: 200 ms` (`holdDip: 90 ms`, `110 - 200 ms`) | Deep crouch (`hipsY -0.10`) clashing maul and shield overhead, `90 ms` auction-gavel apex freeze (`110 - 200 ms`), violent ground slam at `t = 200 ms` detonating `340 px` shock-crest; `pulseRim(0xff533c, 2.0, 0.45)`, `triggerCastRecoil('r', 0.90)`. |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `STANCE_SWAP`, `DEATH`)
- **`HIT_FLINCH` (`0.10 s` additive):** Upper torso kicks `-0.14 rad` pitch / `+/- 0.10 rad` roll, head nods `+0.12 rad`, never interrupting stride or skill windups.
- **CC Overrides (`cc:*`):** Standard `06_CHARACTER_ANIMATIONS.md` poses (`cc:stun`/`suppress` hunched dizzy wobble, `cc:airborne` tucked tumble + `sy: 0.84` landing squash, `cc:root` floor-locked straining torso, `cc:charm` dreamy drift, `cc:fear` frantic arms-up scramble).
- **`RECALL` (`RECALL_MS`):** Drops onto one knee (`0 - 0.25 s`), rests the Balance-Sheet Vault Shield flat on the knee and rapidly punches numbers on the adding-machine keys while inspecting an imaginary ledger strip (`0.25 s` to `RECALL_MS - 0.60 s`), then rises `+0.18 m` with quadratic gold-cyan rim ramp (`0 -> 1.85`) and crisp vertical vanish.
- **`STANCE_SWAP` (`0.32 s` forced Budget Break / Recovery):** Visor snaps downward `-0.15 rad` (or resets to `0.00 rad`), maul strikes vault shield edge with a sharp `0.06 s` recoil recoil-pop, shifting `Mat 2` accent & Fresnel trim between `#2ecc71`/`#f4e04d` and `#ff533c`.
- **`DEATH` (`0.65 s`):** Knees buckle (`0 - 0.18 s`), heavy banker torso slumps sideways onto floor (`0.18 - 0.50 s`, `hips.rotation.x -> -1.45 rad`, `12%` impact bounce), adding-machine maul rolls beside right hand while visor and vault-shield LEDs flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) and power off (`uRimIntensity = 0.0`).

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select 3D Stage (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`scale 0.72`, `easeOutBack`), lands firmly on hexagonal plinth at `t = 0.18 s` with heavy `A1` knee compression (`sy: 0.88 -> 1.0`), plinth ring pulse, and `pulseRim(0x2e7d5b, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Executes adding-machine double-tap & shield balance-check fidget automatically when idle and not dragging.
- **Q / W / E / R Preview Poses:** Clicking skill icons triggers `cast_sweep` (`Q`), `STANCE_SWAP` visor/shield slam (`W`), `cast_channel` coin-burst fling (`E`), and `cast_slam` foreclosure smash (`R`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0x2e7d5b, 1.65, 0.48)`.
- **Lock-In Signature Salute (`0.75 s`):** Drives the Balance-Sheet Vault Shield squarely onto the plinth, taps the adding-machine maul twice against the brass rim, and snaps the green eyeshade visor forward synced to `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion Rules

| Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`864 tris`), beveled buttons, fob chain, detailed vault dial & paper roll | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full 2nd-order dorsal binder spring + fidgets + `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`864 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | 1st-order damped binder lag + `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`442 tris` — omits waistcoat buttons, fob chain, keybank micro-steps & receipt curl) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Rigidly parented dorsal pack, `castShadow = false` |
| **`setReducedMotion(true)`** | Full geometry for active tier | Unchanged | Clamps idle breathing/fidget to `0.35x`, disables binder spring overshoot, disables hit-flinch head kick and sprint dust bursts |

### 6.3 5-Point Visual & Technical Verification Checklist

- [ ] **Unlit Black-Fill Isometric Silhouette Test:** At `55 deg` pitch and `18`-unit zoom with pure black material override, Ledger's forward eyeshade visor, wide waistcoat shoulders, adding-machine maul, vault shield, and twin dorsal ledgers separate cleanly from `stack`, `guard`, `lex`, and `roadmap`.
- [ ] **6-Socket Phase 1 VFX Alignment:** Trigger `AA`, Solvent/Overdraft `Q/W/R`, and `E` in VFX Practice Ground and verify zero drift from `weapon_tip`, `hand_r`, `hand_l`, `chest`, `head`, and `feet`.
- [ ] **Zero Idle Bloom Gate:** Confirm `Mat 2` visor and vault LEDs stay strictly `< 0.90` linear (`0.72` solvent / `0.84` overdraft) producing zero bloom halo under `UnrealBloomPass(threshold: 1.06)`, blooming only during Beat 3 skill climaxes (`> 1.15`).
- [ ] **Zero Per-Frame Allocations & Budget Lock:** Verify `864 tris` (`<= 900`), `<= 3` draw calls (`1` on `low` at `442 tris`), zero `new THREE.*` inside `evaluatePose`/`update`, and feet locked to `y = 0.00` (`-0.02 .. +0.03`).
- [ ] **Programmer-Office Theme Lock:** Confirm zero medieval armor or fantasy swords remain; every prop reads unmistakably as corporate accounting hardware (eyeshade visor, adding machine, balance-sheet vault shield, locked ledgers).
