# 3D Champion Model, PBR Material & Animation Brief — Aide (`aide`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Art Direction:** [`00_MASTER_3D_ART_DIRECTION.md`](../00_MASTER_3D_ART_DIRECTION.md)
- **Silhouette Matrix:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md) (Batch 6, Entry #36)
- **Animation Architecture:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)
- **Companion 5-Beat VFX Brief:** [`aide.md`](../../prompts/aide.md)
- **Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| `id` / `name` / `title` | `aide` / **Aide** / *the Executive Assistant* |
| `role` / `lane` | `Enchanter` / `support` |
| `attackType` / `atkRange` | `ranged` / `470 px` (`4.7 u` at `S = 0.01`) |
| `colorHex` | `#b39ddb` (`0xb39ddb`) |
| `look` (`outfit` / `hat` / `prop`) | `blazer` / `bun` / `planner` |
| `look.palette` | `[0xb39ddb (#B39DDB), 0x37474f (#37474F)]` |
| Legacy Rig Replaced | `ProcRig ('P:tall', null, null)` (`SIZE_K: [1.05, 0.9]`) -> Sculpted `A6_PACK_SUPPORT` Executive Assistant Enchanter |

### 1.2 Archetype Lock & Isometric Silhouette Read

- **Locked Archetype:** `A6_PACK_SUPPORT` (Utility Support / Executive Escort)
- **Base Archetype Proportions (`H / ShW / WaistW / HipY / ShY / NeckY`):** `1.92 / 0.94 / 0.66 / 0.78 / 1.48 / 1.66`
- **Final Scale Multiplier `[H, W]`:** `[1.04, 0.92]` (poised slender height `~1.44 u` after `CHAMP_SCALE = 0.72`)
- **Isometric Silhouette Read (`FOV 32 deg`, `pitch 55 deg`, `18 u` zoom):** Immediately readable from overhead by a sculpted **high executive hair bun accented with a brushed-silver lavender comb**, tailored soft-lavender blazer over deep plum trousers, a distinctive rear-mounted **Executive Calendar Satchel & Twin-Thermos Caddy Pack** (`packRig`), an illuminated leather-bound **Executive Day-Planner Grimoire** in `hand_r`, and a balanced chrome **Espresso Coffee-Tray Carrier** in `hand_l`.

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)

All 6 sockets resolve deterministically via `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` to preserve 100% parity with `src/three/fx/skills/aide.js`. **Host-Cast Forwarding Rule:** While Aide is attached via **E (Plus One)** (`castFromHost: true`), Aide hovers cleanly at `70 px` orbital offset beside the host while Q/W/R VFX resolve cleanly from Aide's live orbit sockets or host coordinates.

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` (Pre-Scale Rig Space) | VFX Consumer Anchor (`../../prompts/aide.md`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, +0.58, +0.06)` (illuminated spine & bookmark edge of executive day-planner) | AA folded calendar paper plane, Q Out of Office Reply envelope launch |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(+0.48, +0.94, +0.16)` (grip rotated `+PI/2` on X) | Beat 1 envelope seal flick, planner flip recoil |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(-0.48, +0.96, +0.20)` | W Coffee Run espresso tray dispatch, R calendar-sweep hand |
| `chest` | `hips -> torso -> chest` | `(0.00, +1.34, +0.08)` | E Plus One VIP-lanyard escort tether & merge core, R Clear Your Schedule epicenter |
| `head` | `torso -> headG -> head` | `(0.00, +1.88, +0.02)` | Executive bun & comb crown, E untargetable escort halo, CC crown |
| `feet` | `this.root` | `(0.00, +0.04, 0.00)` | Ground-pinned idle anchor, W/R ally-radius floor seams |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Plain ES-module Three.js r160 geometry (`src/three/units/proc.js` + `gear.js`) replacing the legacy `P:tall` block clone. Sub-parts merge per limb into cached 3-group `BufferGeometry` instances.

| Limb / Node | Plain-JS Three.js r160 Primitives & Sculpting Rules | Material Groups | Tri Count (LOD0) |
| --- | --- | :---: | :---: |
| `torso` | Tailored slender 10-segment `LatheGeometry` soft-lavender blazer torso, beveled `ExtrudeGeometry` shawl lapels & cinched blazer waist flare, crisp ivory blouse neckline with minimalist silver VIP lanyard clasp | `0, 1, 2` | `186` |
| `head` | Sculpted 10x8 oval `LatheGeometry` head with sleek parted hair cap + high sculpted **Executive Hair Bun** (`LatheGeometry` twisted chignon perched at rear-top crown) pinned with a beveled silver-and-lilac decorative comb (`ExtrudeGeometry`) | `0, 1, 2` | `142` |
| `armR` + `forearmR` | Slim tapered `CylinderGeometry(0.082, 0.066, 0.34, 8)` tailored blazer sleeve + sculpted hand cradling day-planner | `0` | `72` |
| `armL` + `forearmL` | Symmetrical slim blazer sleeve + upward-turned balancing palm supporting the chrome coffee-tray carrier | `0` | `72` |
| `legL` + `legR` | Articulated tailored deep-plum trousers (`0.105 -> 0.078` thigh, knee crease, `0.078 -> 0.064` tapered ankle) + sleek low-block executive loafers pinned flat at `y = 0.00` | `0` | `128` |
| `packRig` (Executive Calendar Satchel & Thermos Caddy) | Structured vertical leather-and-lavender **Executive Calendar Satchel** (`ExtrudeGeometry` at `z = -0.32`, `y = +1.34`) displaying protruding illuminated lilac schedule tabs, flanked by twin brushed-silver **Vacuum Thermos Flasks** (`CylinderGeometry` 8-seg with polished caps) | `0, 1, 2` | `134` |
| `hand_r` Prop (Executive Day-Planner Grimoire) | Beveled open-folio leather-bound executive planner (`ExtrudeGeometry`, `0.28 x 0.34`), brushed-silver spine clasp, luminous lilac calendar grid & floating OOO tab strip (`+0.58` tip) | `0, 1, 2` | `66` |
| `hand_l` Prop (Chrome Espresso Coffee-Tray Carrier) | Circular brushed-chrome serving tray (`CylinderGeometry` beveled rim) carrying two miniature mocha espresso cups with glowing warm crema tops | `0, 1, 2` | `78` |
| **Total (LOD0 High/Med)** | **6 articulated limb buckets + `packRig` satchel/thermos + planner + coffee tray** | **3 Mats (`<= 3` DC)** | **`878 tris` (`<= 900`)** |

- **Draw-Call Budget:** `<= 3` draw calls per champion sharing 1 compiled `bs-champ-rim-v1` shader program.
- **Baked Vertical Vertex-AO:** Baked `0.72` beneath blazer hem, satchel underside, and coffee-tray shadow ramping to `1.00` across executive hair bun crown and blazer shoulders.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Patched with `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`). Idle emissive stays strictly `< 0.90` for zero idle bloom halo under `UnrealBloomPass(threshold: 1.06)`.

| Material Slot | Assigned Surfaces | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive / HDR Rule |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Soft lavender tailored blazer (`#B39DDB`), deep plum-slate trousers & loafers (`#37474F`), espresso leather satchel & mocha cups (`#5D4037`), ivory blouse, hair & skin | `#B39DDB`, `#37474F`, `#5D4037`, `#E4C0A4` | `0.82` | `0.00` | `0.35` | `0x000000` idle; carries baked `0.72 - 1.00` vertical vertex-AO gradient. |
| **Mat 1 (`metal`)** | Brushed silver twin thermos flasks, chrome coffee serving tray, planner clasp, hair comb & VIP lanyard clip (`#CFD8DC`) | `#CFD8DC`, `#E6D5F5` | `0.28` | `0.86` | `0.85` | `0x000000` idle; crisp metallic reflections make the twin dorsal thermoses and serving tray pop from top-down view. |
| **Mat 2 (`accent`)** | Illuminated lilac day-planner grid & OOO tabs (`#D1C4E9`), dorsal calendar satchel holo-tabs, espresso crema sheen (`#FFF5E6`) | `#D1C4E9`, `#FFF5E6` (idle) / `#E1BEE7` (R) | `0.12` | `0.08` | `1.00` | **Idle:** `0.72` (`< 0.90`, zero bloom). **Cast Peaks:** Q `#D1C4E9 @ 1.65`, W `#FFF5E6 @ 1.60`, E `#B39DDB @ 1.75`, R `#FFFFFF @ 2.15`. |

### Reactive Fresnel Rim Tint Map (`uRimColor` / `uRimIntensity`)

| Trigger State | `uRimColor` | Peak `uRimIntensity` | Decay / Behavior |
| --- | :---: | :---: | --- |
| Idle | `0x000000` | `0.00` | Clean executive silhouette |
| Cursor Hover / Target Lock | `0xb39ddb` | `0.45` | Soft lavender rim |
| Hit Flash (`flashT = 0.14 s`) | `0xffffff` | `1.10` | `0.14 s` additive flash |
| Q — Out of Office Reply | `0xd1c4e9` | `1.50` | `0.32 s` crisp lilac snap |
| W — Coffee Run | `0xfff5e6` | `1.55` | `0.36 s` warm cream-steam flare |
| E — Plus One (Attached Untargetable `3500 ms`) | `0xb39ddb` | `1.70` -> `0.65` sustained | Translucent glass-lilac escort rim pulsing on every `500 ms` heal tick |
| R — Clear Your Schedule | `0xe1bee7` | `2.15` | `0.55 s` radiant amethyst calendar-wipe surge |
| Champ Select Lock-In Salute | `0xf0d58a` (`GOLD_HEX`) | `2.35` | `0.85 s` golden rim surge |

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` — Illuminated Executive Day-Planner Grimoire):**
   - Leather-bound executive organizer opened at a poised `125 deg` angle with brushed-silver clasp hardware and glowing lilac schedule tabs along its outer margin (`weapon_tip` at `(0.00, +0.58, +0.06)`).
   - Serves as the launch slate for **AA** folded calendar paper planes, **Q (Out of Office Reply)** auto-reply envelopes, and **R (Clear Your Schedule)** amethyst waves.
2. **Off-Hand Tool (`hand_l` — Balanced Chrome Espresso Coffee-Tray Carrier):**
   - Sleek circular chrome serving tray holding two steaming miniature mocha espresso cups, permanently visible in the isometric silhouette and lifted cleanly during **W (Coffee Run)** to dispatch the 18-cup healing flock.
3. **Dorsal Silhouette Anchor (`packRig` — Executive Calendar Satchel & Twin-Thermos Caddy):**
   - Compact vertical schedule satchel strapped neatly across the upper back (`z = -0.32`, `y = +1.34`) displaying fanned glowing calendar divider tabs flanked by twin vertical brushed-silver thermos flasks, creating a clear, refined `A6_PACK_SUPPORT` rear outline distinct from `hr` (leather folio only) and `barista` (wide copper boiler).
4. **Live Kit / Buff Visual State Feedback:**
   - **E Plus One Attached (`3500 ms`, `offset: 70 px`, untargetable):** Feet lift off the floor (`hipsY +0.26 m` weightless escort hover), `uRimIntensity` holds `0.65` translucent glass-lilac, and every `500 ms` heal tick triggers a soft wrist-pulse from the day-planner toward the host.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` recovery).

### 5.1 Ground-Pinned Idle & Office-Prop Fidget (`A6_PACK_SUPPORT`)
- **Base Idle (`2.5 s` breathing cycle, `sy: +/- 0.020`):** Poised balanced posture carrying the dorsal calendar satchel (`packRig` subtle weight lag), attentive head tilt (`+/- 0.08 rad`), feet strictly pinned at `y = 0.00` (or smoothly hovering at `70 px` orbital offset when attached via E), `hand_l` keeping the chrome coffee tray level.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.7 s` duration, cancels in `0.08 s`):** **Sipping / Swirl Espresso & Turning Planner Page** — raises `hand_l` coffee-tray carrier slightly toward head (`0.5 s`), pauses for a composed quick sip (`0.4 s`), lowers with a satisfied nod while turning a glowing calendar page on the `hand_r` planner (`0.72 -> 0.86`, zero idle bloom).

### 5.2 Locomotion (`Walk` / `Run` / `Haste Sprint`)
- **Walk (`70 - 259 px/s`):** Stride `6.5 + speed * 0.015`, composed upright lean `0.07 rad`, arm/leg swing `0.42 / 0.50 rad`, CoM bob `0.04 m`; `hand_l` gyro-levels the chrome coffee tray (`pitch/roll` counter-compensated) so cups never tip.
- **Run (`260 - 419 px/s`):** Stride `8.5 + speed * 0.016`, forward lean `0.16 rad`, crisp knee lift (`0.72 rad`), torso counter-twist `+/- 0.18 rad`, CoM bob `0.085 m`; dorsal satchel lags cleanly via 2nd-order spring.
- **Haste Sprint (`>= 420 px/s`, e.g., W Coffee Run `+15% MS` / R `+25% MS`):** Stride `12.5 + min(speed, 700) * 0.012`, forward lean `0.26 rad`, `0.04` Z-stretch, subtle dust puffs at `feet` (`high`/`med`).

### 5.3 Basic Attack (`RANGED_WAND_CAST`, `0.28 - 0.36 s` Scaled by AS)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `30 ms` sync):** `triggerCastRecoil(sid, 'atk', 0.30)`; graceful wrist draw-back on `hand_r` day-planner while `hand_l` balances the coffee tray smoothly.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, paper plane at `p = 0.36`):** Crisp conductor wrist-flick launching the folded lavender calendar paper plane (`-0.10 m` gentle recoil); lower body keeps striding uninterrupted.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`):** Smooth settle back into poised executive posture.

### 5.4 Per-Slot Q / W / E / R Cast Archetype & 5-Beat VFX Sync (`../../prompts/aide.md`)

| Slot | Skill Name | Cast Archetype | Beat 1 -> Beat 2 (Anticipation / Telegraph) | Beat 3 (Pre-Impact Hold + Climax) | Beat 4 -> Beat 5 (Payload / Recovery) | Rim & Recoil Hooks |
| :---: | --- | :---: | --- | --- | --- | --- |
| **Q** | Out of Office Reply | `cast_thrust` | `0 -> 50 ms` seals glowing lilac envelope off `hand_r` planner (`-0.40 rad` shoulder coil, works cleanly while hovering in E attach) | `50 ms` send-chime wrist extension (`armR -1.65 rad`, `prop pz +0.26`) launching envelope down `800 px` lane | Crisp extended follow-through as OOO curtain unfolds on target; `0.14 s` draw-back settle | `pulseRim(0xd1c4e9, 1.50, 0.32)`, `triggerCastRecoil('q', 0.40)` |
| **W** | Coffee Run | `cast_channel` | `0 -> 50 ms` draws chrome coffee tray inward toward `chest` (`hand_l`/`hand_r -1.35 rad`) balancing 18 mini cups | `50 ms` tray-lift dip (`scale 0.95`), then sweeping upward serving flourish (`armL/armR -2.15 rad`) dispatching cup ring across `500 px` | Poised open-arm serving pose as steam ribbons pop on allies; `0.16 s` settle | `pulseRim(0xfff5e6, 1.55, 0.36)`, `triggerCastRecoil('w', 0.36)` |
| **E** | Plus One | `cast_dash` | `0 -> 55 ms` badge-scan chime: leans forward (`+0.30 rad`), flashes chest VIP lanyard toward ally within `700 px` | `55 ms` scan release -> smooth aerodynamic escort glide (`torso +0.46 rad`, `sz 1.10`) locking into `70 px` orbital slot beside host | Transitions into weightless untargetable hover (`hipsY +0.26 m`, `500 ms` heal wrist ticks); graceful step-off landing on `attachEnd` | `pulseRim(0xb39ddb, 1.70, 0.36)`, `triggerCastRecoil('e', 0.38)` |
| **R** | Clear Your Schedule | `cast_channel` | `0 -> 80 ms` opens executive day-planner high above `head` (`armR/armL -1.85 rad`), head tilts upward drawing amethyst calendar tiles inward | `95 ms` calendar-clear silence compression (`scale 0.93`), then wide sweeping two-arm wipe (`armL/armR -2.35 rad`) launching `650 px` amethyst wave | Elevated commanding enchanter posture while standby hourglasses arm; smooth `0.18 s` descent | `pulseRim(0xe1bee7, 2.15, 0.55)`, `triggerCastRecoil('r', 0.60)` |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `DEATH`)
- **Hit-Flinch (`0.10 s` additive):** `torso.rotation.x -0.14 rad`, alternating roll `+/- 0.10 rad`, `headG.rotation.x +0.12 rad`.
- **CC Overrides (`0.10 s` cross-fade):** Standard `06_CHARACTER_ANIMATIONS.md` poses for `cc:stun`/`cc:suppress`, `cc:airborne`, `cc:root`, `cc:charm`, and `cc:fear` (hard CC during E triggers clean `attachEnd` eject pop back to floor).
- **Recall (`RECALL_MS`):** Perches elegantly on a translucent holographic executive hover-chair (`0.25 s`), sips from the chrome espresso carrier while briskly crossing off meetings in the glowing day-planner during the office-break loop, then levitates `+0.18 m` during final `0.60 s` upload ramp (`uRimIntensity -> 1.85`) before `0.08 s` vanish.
- **Death Collapse (`0.65 s`):** `0.00 -> 0.18 s` buckle; `0.18 -> 0.50 s` slump (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce); `0.50 -> 0.65 s` day-planner folds shut and chrome tray tips flat beside hands, `Mat 2` planner tabs and satchel indicators flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) and power off (`uRimIntensity = 0.0`).

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select Showcase (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` scaled `0.72` (`easeOutBack`), lands gracefully on plinth at `t = 0.18 s` (`sy: 0.88 -> 1.0`, coffee tray kept perfectly level), plinth pulse, and `pulseRim(0xb39ddb, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Triggers the espresso-sip & glowing day-planner page-turn fidget automatically when idle.
- **Q / W / E / R Skill Previews:** `triggerPose('q'|'w'|'e'|'r')` plays `cast_thrust`, `cast_channel`, `cast_dash`, and `cast_channel` with `#B39DDB` rim flash.
- **Lock-In Signature Salute (`0.75 s`):** Aide snaps the illuminated executive day-planner crisply shut against `chest`, lifts the chrome espresso coffee tray in a poised welcoming toast, and gives a composed executive nod, synced to `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion
| Quality Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`878 tris`), sculpted bun + comb, dorsal calendar satchel + twin thermoses, planner, chrome tray + 2 espresso cups | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` | 2nd-order `packRig` spring + gyro-leveled tray + fidgets + `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`878 tris`) | 3-role PBR + IBL + Fresnel rim | 1st-order `packRig` damp + `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`458 tris` `<= 480`: comb prongs, lanyard clasp, individual satchel tabs, cup handles omitted; 6-seg thermoses & limbs) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim off | Rigidly parented `packRig` (springs off), `castShadow = false` |

- **`setReducedMotion(true)`:** Clamps idle head tilt, `packRig` sway, and espresso-sip fidget amplitude to `0.35x`, disables spring overshoot, disables hit-flinch head kick, and disables sprint dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
1. **Unlit Black-Fill Isometric Silhouette Test (`18 u` zoom, `55 deg` pitch):** Pure black fill confirms high sculpted hair bun + dorsal calendar satchel with twin flanking thermos flasks + balanced off-hand coffee tray + right-hand day-planner read cleanly distinct from `ops`, `hr`, `barista`, and `ticket`.
2. **6-Socket Phase 1 VFX Alignment:** Trigger `AA`, `Q`, `W`, `E` (including host-forwarded Q/W/R while attached at `70 px` offset), and `R` (with `revive` trigger) in VFX Practice Ground and verify zero drift across all 6 sockets.
3. **Zero Idle Bloom Gate:** Confirm `Mat 2` (`0.72` idle emissive `< 0.90`) produces zero white bloom halo under `UnrealBloomPass(threshold: 1.06)`, blooming strictly during active skill climaxes.
4. **Zero Per-Frame Allocations & Ground Pin:** Confirm `0` allocations in `evaluatePose()` / `update()`, `<= 3` draw calls, and loafers stay pinned within `y in [-0.02, +0.03]` when unattached.
5. **Programmer-Office Theme Lock:** Confirm lavender executive blazer, hair bun & comb, executive calendar satchel + twin thermoses, day-planner grimoire, and chrome espresso coffee tray read unmistakably as a tech-office Executive Assistant with zero fantasy robes/wands.
