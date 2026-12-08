# 3D Champion Model, PBR Material & Animation Brief — Cabler (`cabler`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Art Direction:** [`00_MASTER_3D_ART_DIRECTION.md`](../00_MASTER_3D_ART_DIRECTION.md)
- **Silhouette Matrix:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md) (Batch 6, Entry #32)
- **Animation Architecture:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)
- **Companion 5-Beat VFX Brief:** [`cabler.md`](../../prompts/cabler.md)
- **Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| `id` / `name` / `title` | `cabler` / **Cabler** / *the Cable Technician* |
| `role` / `lane` | `Skirmisher` / `jungle` |
| `attackType` / `atkRange` | `melee` / `125 px` (`1.25 u` at `S = 0.01`) |
| `colorHex` | `#f2a900` (`0xf2a900`) |
| `look` (`outfit` / `hat` / `prop`) | `vest` / `hardhat` / `cable` |
| `look.palette` | `[0xf2a900 (#F2A900), 0x2b2d42 (#2B2D42)]` |
| Legacy Rig Replaced | KayKit `GLB ('Rogue', '1H_Crossbow', null)` (`SIZE_K: [1.0, 1.0]`) -> Sculpted `A3_PHANTOM` Infrastructure Technician |

### 1.2 Archetype Lock & Isometric Silhouette Read

- **Locked Archetype:** `A3_PHANTOM` (Sleek Assassin / Agile Cable Skirmisher)
- **Base Archetype Proportions (`H / ShW / WaistW / HipY / ShY / NeckY`):** `1.94 / 0.84 / 0.50 / 0.88 / 1.52 / 1.70`
- **Final Scale Multiplier `[H, W]`:** `[1.00, 1.00]` (agile crouched height `~1.40 u` after `CHAMP_SCALE = 0.72`)
- **Isometric Silhouette Read (`FOV 32 deg`, `pitch 55 deg`, `18 u` zoom):** Immediately distinct from every medieval/hooded assassin by a ribbed **amber utility hardhat with front headlamp ridge**, high-vis yellow utility vest over lean dark charcoal coveralls, a large dorsal rotating **Cat6 Ethernet Cable Spool Drum** (`packRig`) mounted horizontally across the upper back, a pneumatic **Crimper-Grapple Launcher** in `hand_r`, and **crimping pliers + white zip-tie bundle** in `hand_l`.

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)

All 6 sockets resolve deterministically via `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` to preserve 100% parity with `src/three/fx/skills/cabler.js` (replacing the KayKit `Rogue` + `1H_Crossbow` anchors seamlessly):

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` (Pre-Scale Rig Space) | VFX Consumer Anchor (`../../prompts/cabler.md`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, +0.72, +0.06)` (distal RJ45 clamp & pneumatic grapple muzzle) | AA wire-crimper copper jab spark, Q Grapple Shot RJ45 launch, W Zip Tie lance muzzle, R Live Wire busbar harpoon |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(+0.46, +0.96, +0.18)` (grip rotated `+PI/2` on X) | Beat 1 winch-lock recoil, cable-reeling origin |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(-0.46, +0.94, +0.16)` | Secondary braided Cat6 cable guide, W Zip Tie flick |
| `chest` | `hips -> torso -> chest` | `(0.00, +1.34, +0.10)` | E Static Shock copper harness discharge center & ionized shield dome |
| `head` | `torso -> headG -> head` | `(0.00, +1.86, +0.04)` | Hardhat crown, CC indicators, R high-voltage arc halo peak |
| `feet` | `this.root` | `(0.00, +0.04, 0.00)` | Ground-pinned idle anchor, E radial floor arcs, Q/R landing skids |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Plain ES-module Three.js r160 geometry (`src/three/units/proc.js` + `gear.js`) replacing the medieval KayKit `Rogue` GLB with zero boxy clones. All sub-parts merge per limb into cached 3-group `BufferGeometry` instances.

| Limb / Node | Plain-JS Three.js r160 Primitives & Sculpting Rules | Material Groups | Tri Count (LOD0) |
| --- | --- | :---: | :---: |
| `torso` | Lean 10-segment crouched `LatheGeometry` charcoal coverall torso, beveled `ExtrudeGeometry` high-vis amber utility vest panels with reflective chest harness straps, copper Static Shock chest discharge bus-bar clips, heavy utility toolbelt with clipped RJ45 pouch | `0, 1, 2` | `196` |
| `head` | Contoured 10x8 `LatheGeometry` head with protective safety-goggle rim + ribbed amber **Utility Hardhat** (`LatheGeometry` dome + beveled front brim + center reinforcement crest + cylindrical headlamp housing) | `0, 1, 2` | `144` |
| `armR` + `forearmR` | Slim tapered `CylinderGeometry(0.09, 0.072, 0.34, 8)` dark coverall sleeve + insulated rubber forearm gauntlet with amber cuff band | `0` | `72` |
| `armL` + `forearmL` | Symmetrical slim sleeve + insulated gauntlet + wrist cable-loop cuff | `0` | `72` |
| `legL` + `legR` | Articulated lean utility trousers (`0.11 -> 0.085` thigh, knee pad bevel, `0.085 -> 0.072` shin) + steel-toe insulated work boots pinned flat at `y = 0.00` | `0, 1` | `132` |
| `packRig` (Dorsal Cat6 Cable Spool) | Rotating horizontal flanged cable drum (`CylinderGeometry` 12-seg yellow wound Cat6 core + twin beveled steel end-flanges + curved steel mounting yoke + dangling braided yellow tail loop `coatTail` spring) | `0, 1, 2` | `118` |
| `hand_r` Prop (Pneumatic Crimper-Grapple) | Beveled amber-and-steel pistol-grip grapple chassis (`ExtrudeGeometry`), twin steel crimper jaws, coiled copper capacitor barrel, spring-loaded RJ45 clamp nose at `+0.72` | `0, 1, 2` | `94` |
| `hand_l` Prop (Crimping Pliers & Zip Ties) | Twin-handle insulated yellow wire-crimping pliers (`ExtrudeGeometry`) + fanned bundle of 3 white nylon zip-tie strips strapped at wrist | `0, 1` | `54` |
| **Total (LOD0 High/Med)** | **6 articulated limb buckets + `packRig` spool + dual tools sharing 3 pooled PBR materials** | **3 Mats (`<= 3` DC)** | **`882 tris` (`<= 900`)** |

- **Draw-Call Budget:** `<= 3` draw calls per champion sharing 1 compiled `bs-champ-rim-v1` shader program.
- **Baked Vertical Vertex-AO:** Baked `0.72` beneath hardhat brim, vest hem, spool underside, and boot ankles ramping to `1.00` on hardhat crest and upper shoulder harness.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Patched with `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`). Idle emissive stays strictly `< 0.90` for zero idle bloom halo under `threshold: 1.06`.

| Material Slot | Assigned Surfaces | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive / HDR Rule |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Industrial amber hardhat & hi-vis vest (`#F2A900`), dark charcoal coveralls (`#2B2D42`), insulated rubber gloves & boots, yellow Cat6 cable jacket, white nylon zip-tie strips (`#EEF2F6`) | `#F2A900`, `#2B2D42`, `#EEF2F6`, `#D8AF90` | `0.84` | `0.00` | `0.35` | `0x000000` idle; carries baked `0.72 - 1.00` vertical vertex-AO gradient. |
| **Mat 1 (`metal`)** | Brushed steel grapple winch barrel, crimper jaws, cable-spool end flanges & axle (`#AEB8C4`), copper harness clips & busbar (`#D48248`), steel boot caps | `#AEB8C4`, `#D48248` | `0.34` | `0.84` | `0.85` | `0x000000` idle; metallic glints define the grapple barrel and rotating reel flanges. |
| **Mat 2 (`accent`)** | Hardhat headlamp lens, continuity LED on grapple side, high-voltage copper-cyan arc coils (`#FFD23F` / `#39E8FF`), 3-chain Q harness pip indicators | `#FFD23F`, `#39E8FF` | `0.12` | `0.12` | `1.00` | **Idle:** `0.75` (`< 0.90`, zero bloom). **Cast Peaks:** Q `#F2A900 @ 1.70`, W `#FFF2B8 @ 1.55`, E `#FFE875 @ 1.95`, R `#4FC3F7 @ 2.20`. |

### Reactive Fresnel Rim Tint Map (`uRimColor` / `uRimIntensity`)

| Trigger State | `uRimColor` | Peak `uRimIntensity` | Decay / Behavior |
| --- | :---: | :---: | --- |
| Idle | `0x000000` | `0.00` | Clean silhouette |
| Cursor Hover / Target Lock | `0xf2a900` | `0.45` | Subtle amber utility outline |
| Hit Flash (`flashT = 0.14 s`) | `0xffffff` | `1.10` | `0.14 s` flash restoring active state |
| Q — Grapple Shot (Chain 1 / 2 / 3) | `0xf2a900` | `1.45 / 1.65 / 1.85` | Escalates per chain within `3000 ms` window |
| W — Zip Tie | `0xffffff` | `1.35` | `0.28 s` crisp nylon snap |
| E — Static Shock (Active Shield `2500 ms`) | `0xffe875` | `1.85` -> `0.50` sustained | Holds crackling gold rim while self-shield is active |
| R — Live Wire | `0x4fc3f7` | `2.20` | `0.50 s` high-voltage cyan surge |
| Champ Select Lock-In Salute | `0xf0d58a` (`GOLD_HEX`) | `2.35` | `0.85 s` golden rim surge |

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` — Pneumatic Cat6 Crimper-Grapple Launcher):**
   - Replaces the generic medieval crossbow with an industrial yellow-and-steel pneumatic cable launcher featuring twin crimper jaws, coiled copper arc barrel, side continuity LED, and a docked golden RJ45 wall-clamp nose at `weapon_tip` (`+0.72`).
   - During **Q (Grapple Shot)** and **R (Live Wire)** flight, the RJ45 nose detaches visually (hidden while cable is out) and snaps back into the muzzle with a mechanical recoil kick upon cable retraction.
2. **Off-Hand Tool (`hand_l` — Crimping Pliers & Zip-Tie Bundle):**
   - Yellow-handled steel wire crimpers paired with a fanned cluster of 3 crisp white nylon zip-ties strapped to the forearm gauntlet, providing immediate visual provenance for **W (Zip Tie)** and **AA** copper clippings.
3. **Dorsal Silhouette Anchor (`packRig` — Rotating Cat6 Ethernet Cable Spool Drum):**
   - Large horizontal cable-reel drum mounted at `z = -0.30`, `y = +1.36` with ribbed steel flanges and bright yellow wound Cat6 layers.
   - **Dynamic Spin Coupling:** Spins rapidly (`+18 rad/s`) whenever **Q** or **R** cable pays out and reverses (`-22 rad/s`) during winch reel-in; short braided Cat6 loop tail below the drum uses the `A3_PHANTOM` `coatTail` 2nd-order spring (`omega = 14`, `zeta = 0.72`).
4. **Live Kit / Buff Visual State Indicators:**
   - **Q 3-Chain Window (`3000 ms` recast):** 3 discrete amber LED pips on the dorsal spool yoke illuminate sequentially (`1 / 2 / 3`) as Cabler chains wall swings.
   - **E Static Shield (`2500 ms`):** Copper chest bus-bars and grapple capacitor coils shift `Mat 2` emissive to `1.40` `#FFE875` until shield expires or breaks.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` recovery).

### 5.1 Ground-Pinned Idle & Office-Prop Fidget (`A3_PHANTOM`)
- **Base Idle (`2.4 s` breathing cycle, `sy: +/- 0.016`):** Low coiled predator crouch (`hipsY -0.06`, torso pitch `+0.15 rad`), narrow nimble stance with feet strictly pinned at `y = 0.00`, grapple held close to right ribs, head scanning walls `+/- 6 deg`. Dangling Cat6 cable tail sways in a slow `0.7 Hz` figure-8 breeze.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.6 s` duration, cancels in `0.08 s`):** **Cable Tension & Crimper Ratchet** — snaps `hand_r` grapple jaws twice (`click-click`), reaches `hand_l` over shoulder to tug the yellow Cat6 cable reel (`packRig` spins `60 deg` with ratchet snap), and blinks the side continuity LED (`0.75 -> 0.88`, no bloom).

### 5.2 Locomotion (`Walk` / `Run` / `Haste Sprint`)
- **Walk (`70 - 259 px/s`):** Stride `6.5 + speed * 0.015`, crouched lean `0.11 rad`, arm/leg swing `0.45 / 0.50 rad`, CoM bob `0.04 m`.
- **Run (`260 - 419 px/s`):** Stride `8.5 + speed * 0.016`, forward lean `0.20 rad`, crisp knee lift (`0.72 rad`), counter-twist `+/- 0.20 rad`, CoM bob `0.085 m`.
- **Haste Sprint (`>= 420 px/s`):** Stride `12.5 + min(speed, 700) * 0.012`, deep `A3_PHANTOM` aerodynamic lean (`0.34 rad`), arms swept slightly back behind hips (`+0.85 rad`), `0.04` Z-stretch, subtle dust puffs at `feet`, Cat6 tail streaming behind (`clamp +/- 0.65 rad`).

### 5.3 Basic Attack (`MELEE_JAB`, `0.28 - 0.34 s` Scaled by AS)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `35 ms` sync):** `triggerCastRecoil(sid, 'atk', 0.40)`; snappy pull-back of `hand_r` crimper (`-0.30 rad` torso coil), alternating with `hand_l` crimping-pliers jab on every second hit.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, impact at `p = 0.36`):** Razor-fast forward thrust (`armR` extends `+0.28 m` along `+Z`, root lunge `+0.20 m`) biting with the `55 deg` copper-spark wedge.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`):** Crisp wrist snap back to crouched ready stance.

### 5.4 Per-Slot Q / W / E / R Cast Archetype & 5-Beat VFX Sync (`../../prompts/cabler.md`)

| Slot | Skill Name | Cast Archetype | Beat 1 -> Beat 2 (Anticipation / Telegraph) | Beat 3 (Pre-Impact Hold + Climax) | Beat 4 -> Beat 5 (Payload / Recovery) | Rim & Recoil Hooks |
| :---: | --- | :---: | --- | --- | --- | --- |
| **Q** | Grapple Shot | `cast_thrust` | `0 -> 45 ms` winch-bolt brace: back-foot plant, `-0.45 rad` coil, aims RJ45 clamp along `650 px` line | `45 ms` latch compression on wall hit -> `armR -1.65 rad`, `packRig` drum unlocks (`+18 rad/s`), transitions into streamlined grapple-swing tuck | Aerodynamic zip-swing posture (`torso +0.48 rad`, legs tucked) across walls; heel-skid brake + reel-in (`-22 rad/s`) on arrival or `grappleMiss` | `pulseRim(0xf2a900, 1.5, 0.34)`, `triggerCastRecoil('q', 0.42)` |
| **W** | Zip Tie | `cast_thrust` | `0 -> 45 ms` ratchet toss: `hand_l` whips white nylon tie across `hand_r` guide rail | `45 ms` snap extension (`armR/armL` scissor-throw, `prop pz +0.26`) launching lance down `700 px` corridor | Quick follow-through wrist twist mirroring the `900 ms` ankle cinch; `0.14 s` settle | `pulseRim(0xffffff, 1.35, 0.28)`, `triggerCastRecoil('w', 0.38)` |
| **E** | Static Shock | `cast_slam` | `0 -> 190 ms` rubs insulated gloves together at `chest` as copper harness crackles across `260 px` telegraph | `60 ms` static hair-raise crouch (`[190..250 ms]` `holdDip`), then violent stomp-outward burst (`armR/armL` slam wide, `hipsY -0.10 m`) at exact `t = 250 ms` | Grounded ionized stance (`0.14 s`) while 24fps radial arcs fire; rises into shield-boosted posture | `pulseRim(0xffe875, 1.85, 0.42)`, `triggerCastRecoil('e', 0.50)` |
| **R** | Live Wire | `cast_thrust` -> `cast_dash` | `0 -> 85 ms` slams cyan copper busbar into grapple (`-0.45 rad` coil), intense `#4FC3F7` corona at `weapon_tip` | `85 ms` high-voltage latch lock on enemy champ, then snaps into full horizontal `cast_dash` reel-in tuck (`torso +0.52 rad`, `sz 1.12`) across walls (`2200 px/s`) | High-speed electric glide ending in crouched landing slam (`hipsY -0.12 m`) on `900 ms` stun impact; `0.16 s` brake settle | `pulseRim(0x4fc3f7, 2.2, 0.50)`, `triggerCastRecoil('r', 0.65)` |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `DEATH`)
- **Hit-Flinch (`0.10 s` additive):** `torso.rotation.x -0.14 rad`, alternating roll `+/- 0.10 rad`, `headG.rotation.x +0.12 rad`.
- **CC Overrides (`0.10 s` cross-fade):** Standard `06_CHARACTER_ANIMATIONS.md` poses for `cc:stun`/`cc:suppress`, `cc:airborne` (tucked tumble + `0.12 s` landing squash), `cc:root` (locked boots `y = 0.00`, straining `+0.26 rad`), `cc:charm`, and `cc:fear`.
- **Recall (`RECALL_MS`):** Drops to one knee (`0.25 s`), unspools a short glowing Cat6 diagnostic lead from `packRig` and crimps an RJ45 tester plug repeatedly during the office-break loop, then stands/levitates `+0.18 m` during final `0.60 s` upload ramp (`uRimIntensity -> 1.85`) before `0.08 s` vanish.
- **Death Collapse (`0.65 s`):** `0.00 -> 0.18 s` buckle; `0.18 -> 0.50 s` slump (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce, dorsal spool spins down `4 -> 0 rad/s`); `0.50 -> 0.65 s` hardhat headlamp and continuity LEDs short-circuit flicker (`0.8 -> 0.1 -> 0.6 -> 0.0`) and extinguish with `uRimIntensity = 0.0`.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select Showcase (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` scaled `0.72` (`easeOutBack`), lands in agile crouched stance at `t = 0.18 s` (`sy: 0.88 -> 1.0`), plinth pulse, and `pulseRim(0xf2a900, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Plays the crimper-jaw double-click and dorsal Cat6 cable-reel ratchet tug automatically when idle.
- **Q / W / E / R Skill Previews:** `triggerPose('q'|'w'|'e'|'r')` plays `cast_thrust`, `cast_thrust`, `cast_slam`, and `cast_thrust -> cast_dash` with live `packRig` reel spin and `#F2A900` rim pulse.
- **Lock-In Signature Salute (`0.75 s`):** Cabler snaps the hardhat brim down with `hand_l` pliers, fires a quick upward grappling-hook test pop with `hand_r` while the dorsal Cat6 drum ratchets `180 deg`, synced to `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion
| Quality Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`882 tris`), ribbed hardhat, headlamp, full flanged spool, zip-tie fan | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Rotating `packRig` + 2nd-order cable tail spring + fidgets + `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`882 tris`) | 3-role PBR + IBL + Fresnel rim | 1st-order cable tail damp + `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`462 tris` `<= 480`: zip-tie fan, belt pouch, headlamp cylinder, cable tail omitted; 6-seg spool & limbs) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim off | Rigidly parented (springs off), `castShadow = false` |

- **`setReducedMotion(true)`:** Clamps idle crouch-bounce and fidget amplitude to `0.35x`, disables cable-tail spring overshoot, disables hit-flinch head kick, and disables sprint dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
1. **Unlit Black-Fill Isometric Silhouette Test (`18 u` zoom, `55 deg` pitch):** Pure black fill confirms amber hardhat brim + horizontal dorsal Cat6 cable spool + forward pneumatic grapple gun read immediately distinct from `zero`, `recruiter`, and `indie`.
2. **6-Socket Phase 1 VFX Alignment:** Trigger `AA`, `Q` (wall 3-chain + whiff), `W`, `E`, and `R` (cross-wall) in VFX Practice Ground and verify exact registration on `weapon_tip`, `hand_r`, `hand_l`, `chest`, `head`, and `feet`.
3. **Zero Idle Bloom Gate:** Confirm `Mat 2` (`0.75` idle emissive) produces zero bloom halo under `UnrealBloomPass(threshold: 1.06)`, blooming strictly on `Q/W/E/R` climaxes.
4. **Zero Per-Frame Allocations & Ground Pin:** Confirm `0` allocations in `evaluatePose()` / `update()`, `<= 3` draw calls, and steel-toe boots stay pinned within `y in [-0.02, +0.03]`.
5. **Programmer-Office Theme Lock:** Confirm zero leftover medieval KayKit Rogue cloak/crossbow parts; hardhat, hi-vis vest, Cat6 spool, RJ45 grapple, pliers, and zip ties read unmistakably as IT infrastructure cabling.
