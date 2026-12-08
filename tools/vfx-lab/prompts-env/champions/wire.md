# Three.js 3D Character Model, PBR Material & Animation Brief: Wire (`wire`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Silhouette Matrix Lock:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md) (Batch 4, #22)  
**Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/wire.md`](../../prompts/wire.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Metadata (`shared/moba/champions.js`)
| Field | Value |
| --- | --- |
| **ID / Name / Title** | `wire` / **Wire** — *the UX Designer* |
| **Role / Lane** | Mage / Mid |
| **Blurb** | "Makes it look good, then makes you look like a placeholder." |
| **Attack Type / Range** | Ranged (`470 px` / `4.70 m` at world scale `S = 0.01`) |
| **Authoritative Color Hex** | `#35e0c0` (`0x35e0c0`) |
| **Authoritative `look` Spec** | `{ outfit: 'turtleneck', hat: 'glasses', prop: 'tablet', palette: [0x35e0c0, 0xffffff] }` |
| **Legacy Rig Replaced** | `LOOK.wire = ['Mage', '1H_Wand', null]` (medieval KayKit wizard robe silhouette) |
| **VFX Brief Cross-Link** | [`../../prompts/wire.md`](../../prompts/wire.md) (`q: sketchLine`, `w: guideLine`, `e: loFiFilter`, `r: artboardDrop`) |

### 1.2 Locked Archetype & Isometric Silhouette Read
- **Locked Archetype:** **`A4_COAT_MAGE`** (Arcane Tech-Caster / Controller)
- **Base Archetype Proportions:** `H = 2.14 / ShW = 0.88 / WaistW = 0.56 / HipY = 0.96 / ShY = 1.68 / NeckY = 1.88` (feet plane `y = 0.00`, front facing `+Z`, scaled by `CHAMP_SCALE = 0.72`).
- **Final Scale Multiplier `[H, W]`:** `[1.02, 0.92]`
- **Isometric Silhouette Read (18-Unit Camera Zoom, 55-deg Pitch):** Tall slender minimalist UX designer wearing crisp **circular silver designer spectacles** over a charcoal turtleneck and an asymmetric **studio-white architectural trench coat with flared geometric split tails (`coatL`/`coatR`)**, wielding a mint **Drafting Tablet-Wand** in `hand_r`, guiding a floating translucent **Bezier Anchor Handle** in `hand_l`, and accompanied by a crisp orbiting **Auto-Layout Wireframe UI Card Artboard** (`orbitFocus`) over the off-hand shoulder. Instantly distinct from `pixel` (tilted beret + cyan cardigan), `model` (teal trench + 3 tensor orbs), `lint` (brass monocle + red-ink spear), and `arch` (indigo overcoat + blueprint tube staff).

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)
All 6 sockets are exposed through `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` for `src/three/fx/skills/wire.js`:

| Socket Name | Rig Node Path | Authoritative Local Offset `(x, y, z)` | Primary VFX & Gameplay Consumers |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, 0.62, 0.00)` (distal mint drafting stylus-wand nib along `+Y` prop axis, projecting `+Z` under `handslot.r` `+PI/2` X-rotation) | AA Bezier-pen handle dart muzzle, Q `Sketch` vector-ink spline origin, W/R drag cursor beam |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.52, 0.05)` (`rot.x = +PI/2`) | Precision drafting stylus drag flick, E wireframe snap gesture |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.52, 0.05)` (`rot.x = +PI/2`) | Floating translucent Bezier anchor guide, R artboard framing brace |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.50, 0.10)` (`shY - 0.18` sternum center) | E `Lo-Fi Filter` marquee emission origin, W ally haste chevron pass-through, Fresnel rim focus |
| `head` | `torso -> headG -> head` | `(0.00, 2.06, 0.00)` (`neckY + 0.18` skull center) | Circular designer glasses specular tick, status/CC crown alignment |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | Authoritative `telegraph.js` circle/guide/line base plane, `DEPTH_FADE_GLSL` artboard seam anchor |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly with plain-JS Three.js r160 procedural geometries merged per articulated limb (`mergeGeometries([matteGeo, metalGeo, accentGeo], true)`), zero medieval wizard robes or raw cube torsos, cached once per `champId` in `src/three/units/proc.js`.

| Limb Group / Node | Sculpted Three.js r160 Primitives | Material Buckets | LOD0 Triangles (`high`/`med`) | LOD1 Triangles (`low`) |
| --- | --- | --- | :---: | :---: |
| **`torso`** (Architectural Turtleneck Coat) | Tall slender `LatheGeometry` turtleneck core (`10` radial segments) with sculpted ribbed mock-neck collar, draped studio-white open architectural overcoat bodice (`ExtrudeGeometry` crisp geometric angular lapels with `0.025` bevel), minimalist single magnetic clasp bar, and mint inner seam piping. | `Mat 0` (studio white coat, charcoal turtleneck), `Mat 1` (silver magnetic clasp), `Mat 2` (mint geometric seam piping) | `218` | `112` |
| **`head`** (Minimalist UX Designer) | Tapered `LatheGeometry` cranium with clean angular jaw, sculpted asymmetrical sleek architectural bob hair silhouette (`ExtrudeGeometry` beveled), and iconic **twin thin circular designer spectacles** (`2x` `TorusGeometry` rims + slim nose bridge + subtle translucent mint lens sheen). | `Mat 0` (skin/hair), `Mat 1` (circular silver spectacle rims), `Mat 2` (subtle lens highlight) | `144` | `78` |
| **`armL`** (Bezier Conductor Arm) | Slender tapered `CylinderGeometry` white architectural coat sleeve (`rTop 0.10, rBot 0.088`) with flared geometric cuff edge, charcoal turtleneck inner cuff, and poised open palm (`handslot.l`). | `Mat 0` (coat sleeve/hand), `Mat 2` (mint cuff trim) | `80` | `44` |
| **`armR`** (Drafting Wand Arm) | Matched slender white coat sleeve + charcoal inner cuff and precision drafting-grip hand (`handslot.r`). | `Mat 0` (coat sleeve/hand), `Mat 2` (mint cuff trim) | `80` | `44` |
| **`legL` & `legR`** (Poised Tall Stance) | Slim charcoal tailored trousers (`CylinderGeometry` tapered thigh + articulated knee + slim ankle) and sleek matte-white minimalist architectural Chelsea boots (`ExtrudeGeometry` beveled wedge sole). | `Mat 0` (trousers/boots), `Mat 1` (heel accent bar) | `124` (`62 x 2`) | `64` (`32 x 2`) |
| **Secondary Nodes (`coatL`/`coatR` + `orbitFocus`)** | Split flared geometric overcoat skirts (`coatL` & `coatR` spring pivots at `y = 0.94`, `ExtrudeGeometry` crisp angled architectural hem panels with 2-frame spring sway) + floating orbiting **Auto-Layout Wireframe UI Card** (`orbitFocus` over left shoulder: thin beveled rectangular wireframe card frame + 4 corner resize-handle squares + interior mint layout bars). | `Mat 0` (coat tails), `Mat 1` (card bezel), `Mat 2` (wireframe layout grid & 4 corner handles) | `134` (`62` coat tails + `72` card) | `54` (tails welded, card simplified to 1 frame) |
| **Weapons (`hand_r` + `hand_l` Props)** | Mint Drafting Tablet-Wand (`72` tris, slender silver stylus rod with snap-grid edge wing) + Floating Off-Hand Bezier Anchor Handle (`34` tris, diamond vertex + 2 tangent node dots) via `gear.js`. | `Mat 0`, `Mat 1`, `Mat 2` | `106` | `58` |
| **TOTAL** | **All limbs merged by material slot (`<= 3` draw calls)** | **3 pooled PBR roles (`bs-champ-rim-v1`)** | **`886 tris` (`<= 900`)** | **`454 tris` (`<= 480`)** |

- **Draw-Call Budget:** `<= 3` draw calls on `high`/`med` (`3` pooled PBR roles + shared ground ring); `1` draw call on `low` (`lite: true`).
- **Baked Vertical Vertex-AO Gradient:** Clean gallery-grade vertical AO baked from `0.76` at lower coat skirt underside and trouser hems up to `1.00` at crisp white architectural shoulders, lapels, and spectacle bridge.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

All 3 materials use `MeshStandardMaterial` with `RoomEnvironment` IBL and `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`).

| Material Slot | Role & Surface Coverage | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective Bloom Rule (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Clean studio-white architectural overcoat (`#f0f4f8`), deep charcoal turtleneck and slim trousers (`#263238`), matte skin/hair, crisp white minimalist boots (`#e6edf3`) | `#f0f4f8`, `#263238`, `#e6edf3` | `0.80` | `0.00` | `0.35` | `emissive: 0x000000`, `emissiveIntensity: 0.0`. High-contrast studio white outer coat over dark charcoal core reads like a stark wireframe mockup. |
| **Mat 1 (`metal`)** | Matte-silver circular designer spectacle rims, drafting wand barrel, magnetic lapel clasp, UI card corner frame (`#c4ced8`) | `#c4ced8` | `0.34` | `0.82` | `0.85` | `emissive: 0x000000`, `emissiveIntensity: 0.0`. Crisp specular highlight traces the round glasses and drafting wand under 55-deg lighting. |
| **Mat 2 (`accent`)** | Mint-cyan vector snap-grid edge on drafting wand, floating Bezier handles, orbiting wireframe UI card layout bars, coat seam piping (`#35e0c0`), pure-white artboard highlight (`#ffffff`) | `#35e0c0`, `#ffffff` | `0.12` | `0.10` | `1.00` | **Idle:** `#35e0c0` @ `0.75` linear (`< 0.90`, strictly zero idle bloom halo). **Active Casts:** Q/W/E peak `1.55 - 1.90` (`> 1.15`); **R (`Final Mockup`)** climax peak `2.30` (`#2ad0b0` / `#ffffff` blueprint flash). |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) State Tints
- **Idle:** `uRimIntensity = 0.0`.
- **Hover / Target Highlight:** `uRimColor = 0x35e0c0`, `uRimIntensity = 0.45`.
- **Q (`Sketch`) & W (`Auto Layout`):** `pulseRim(0x35e0c0 / 0x7ef0dc, 1.3 - 1.5, 0.30 - 0.35 s)`.
- **E (`Lo-Fi Filter`):** `pulseRim(0x35e0c0, 1.7, 0.42 s)`.
- **R (`Final Mockup`):** `pulseRim(0x2ad0b0, 2.1, 0.55 s)`.

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

### 4.1 Primary Weapon (`hand_r`): Mint Drafting Tablet-Wand
- **3D Construction:** Sleek `0.62 m` matte-silver stylus shaft (`LatheGeometry`, `Mat 1`) collared by a translucent beveled snap-grid drafting wing (`ExtrudeGeometry`, `Mat 2` `#35e0c0` calibrated tick lines) and a sharp luminous vector nib at the tip. Mounted along `+Y` in `handslot.r` (`+PI/2` X-rot) so the nib aims crisply along `+Z`.
- **Socket Anchor:** `weapon_tip` sits at `(0, 0.62, 0)` for AA Bezier darts, Q Sketch splines, and W/R drag cursors.

### 4.2 Off-Hand Prop (`hand_l`): Floating Translucent Vector Bezier Anchor Handle
- **3D Construction:** Hovering `0.16 m` mint-cyan diamond anchor vertex flanked by two square tangent control handles connected by a razor-thin matte-silver spline rod (`Mat 1` + `Mat 2`), hovering `0.10 m` above `handslot.l` palm as Wire conducts layouts.

### 4.3 Shoulder Prop (`orbitFocus`): Orbiting Auto-Layout Wireframe UI Card
- **3D Construction:** Thin beveled floating UI wireframe artboard card (`0.34 m x 0.24 m`, `Mat 1` frame + `Mat 2` `#35e0c0` header bar, thumbnail X-box, and 4 square corner resize handles) orbiting calmly over the off-hand shoulder at `1.2 rad/s` with `+/- 0.05 m` vertical sine bob.
- **Live Kit State Visual Feedback:** During W (`Auto Layout`) placement or drag aim, the wireframe card snaps crisp `90 deg` into alignment with horizontal spacing bars flashing `0.85 -> 1.65`; during E (`Lo-Fi Filter`) or R (`Final Mockup`), its corner handles expand briefly outward (`1.25x`) in sync with the descending wireframe cage/artboard. No `STANCE_SWAP` state exists on `wire`.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` recovery).

### 5.1 Ground-Pinned `IDLE` & Signature Office-Prop Fidget
- **Base `A4_COAT_MAGE` Idle:** `2.8 s` tall poised upright breathing (`sy: +/- 0.014`), feet strictly ground-pinned (`y = 0.00`), `hand_l` raised gently palm-up conducting the floating Bezier handle, calm architectural head scan left-right, `orbitFocus` UI card orbiting at `1.2 rad/s`, and split coat tails (`coatL`/`coatR`) swaying gently.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.6 s` duration — Tapping Stylus / Drafting Artboard):** Wire flicks the `hand_r` drafting wand twice crisply against an imaginary floating artboard plane above `hand_l` while the orbiting `orbitFocus` UI card snaps cleanly `90 deg` from portrait to landscape and back, accompanied by a subtle glasses tilt (cancels in `0.08 s` on input).

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- **Walk (`70 - 259 px/s`):** Composed runway-architect glide (`6.5 + speed * 0.015 rad/s`), slight `+0.06 rad` lean, restrained arm sway (`0.42 rad`), `orbitFocus` UI card trails smoothly behind left shoulder.
- **Run (`260 - 419 px/s`):** Sweeping coat-mage stride (`8.5 + speed * 0.016 rad/s`), `+0.16 rad` lean, crisp knee bend (`0.66 rad`), split white architectural coat panels (`coatL`/`coatR`) billow backward via 2nd-order spring (`omega = 14, zeta = 0.72`, capped `+/- 0.65 rad`).
- **Haste Sprint (`>= 420 px/s`, e.g., crossing own W `Auto Layout` guide):** Crisp `+0.26 rad` aerodynamic lean, `0.04` Z-stretch, wide billowing white coat triangle silhouette, subtle dust puffs at `feet` (`high`/`med` quality).

### 5.3 `BASIC_ATTACK` (`RANGED_WAND_CAST`, `0.32 s` nominal scaled by AS)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`):** `hand_r` pulls drafting wand back `-22 deg` while `hand_l` rises symmetrically in conductor counter-balance, synced to the VFX `30 ms` nib-flick hold.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Crisp forward conductor wrist-flick firing the Bezier-pen handle dart from `weapon_tip` (`p = 0.36`) with `-0.12 m` subtle kickback while `orbitFocus` pulses forward `0.08 m`; lower body continues running uninterrupted.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Elegant wrist settle back to composed caster stance.

### 5.4 Per-Slot `Q`, `W`, `E`, `R` Cast Archetypes & 5-Beat VFX Sync
| Slot & Skill (`fx`) | Cast Archetype | Beat 1-2 Wind-Up & Telegraph Pose | Beat 3 Hold (`holdDip`) & Climax Frame | Beat 4-5 Recovery & Hooks |
| --- | :---: | --- | --- | --- |
| **Q — Sketch** (`sketchLine`) | `cast_thrust` | Back-foot plant, shoulder coil `-0.40 rad`, `weapon_tip` nib pressed firmly forward into air along `850 x 70 px` drafting corridor. | **`45 ms` stylus-press hold** -> razor-fast `+Z` drafting stroke (`armR -1.65 rad`, `prop pz +0.26`, torso `+0.22 rad`) drawing the turquoise vector-ink spline. | Crisp draw-back settle (`0.14 s`). `pulseRim(0x35e0c0, 1.5, 0.32)`, `triggerCastRecoil('q', 0.40)`. |
| **W — Auto Layout** (`guideLine`) | `cast_slam` | Poised forward lean (`hipsY -0.06 m`), `hand_r` wand and `hand_l` Bezier handle pinch the start/end drag span (`<= 500 px`), hoisting briefly before snapping to grid. | **`55 ms` snap-to-grid click hold** -> sharp downward caliper stamp (`armR -> +0.72 rad`, `torso pitch +0.30 rad`) locking the `40 px` Figma smart-guide ruler plane onto the floor. | Upright composure recovery (`0.16 s`). `pulseRim(0x7ef0dc, 1.6, 0.36)`, `triggerCastRecoil('w', 0.44)`. |
| **E — Lo-Fi Filter** (`loFiFilter`) | `cast_channel` | Both hands frame an overhead square selection marquee (`armL/armR -1.45 rad`), holding steady with subtle `0.05 m` levitation over the `delay: 450 ms` countdown. | **`75 ms` shader-strip blink hold (`[375, 450 ms]`)** inward marquee compression (`scale 0.94`) -> crisp dual-arm outward snap at `t = 450 ms` (`armL/armR -2.30 rad`) collapsing the `160 px` wireframe polymorph cage. | Smooth ground-pinned descent (`0.18 s`). `pulseRim(0x35e0c0, 1.9, 0.46)`, `triggerCastRecoil('e', 0.46)`. |
| **R — Final Mockup** (`artboardDrop`) | `cast_channel` | Both arms sweep skyward (`armL/armR -2.15 rad`, `0.08 m` levitation, coat skirts flared outward) framing the towering `700 x 300 px` tilted artboard monolith across `delay: 700 ms`. | **`100 ms` artboard shadow-lock hold (`[600, 700 ms]`)** high-tension stillness (`scale 0.93`) -> dramatic downward-outward dual-arm press at `t = 700 ms` crushing the beveled Figma artboard flat across the dragged corridor. | Graceful descent to ground-pinned stance (`0.18 s`). `pulseRim(0x2ad0b0, 2.1, 0.55)`, `triggerCastRecoil('r', 0.50)`. |

### 5.5 Reactive Combat States
- **`HIT_FLINCH` (`0.10 s` Additive):** Subtle upper-torso kick (`-0.14 rad` pitch, `+/- 0.10 rad` roll) and head nod (`+0.12 rad`) with brief glasses gleam; never interrupts movement or casting.
- **CC Overrides (`cc:*` tags, `0.10 s` cross-fade):** Full standard CC overrides (`cc:stun`/`cc:suppress`, `cc:airborne` with `0.12 s` landing squash, `cc:root`, `cc:charm`, `cc:fear`).
- **`RECALL` (`RECALL_MS`):** Perches cleanly onto a summoned holographic translucent drafting stool (`0.00 - 0.25 s`), drags and aligns floating wireframe cards in mid-air with the `hand_r` stylus wand (`0.25 -> RECALL_MS - 0.60 s`), then snaps the final layout approved and levitates `+0.18 m` under a `uRimIntensity 0.0 -> 1.85` mint-white upload beam.
- **`STANCE_SWAP`:** Not applicable (`wire` has no stance-swap ability).
- **`DEATH` (`0.65 s`):** Knee buckle (`0.00 - 0.18 s`), smooth slump to ground (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`), drafting wand drops beside `hand_r`, `orbitFocus` UI card drops and flattens into a dim frame, and `Mat 2` vector grid lines flicker twice (`0.75 -> 0.10 -> 0.50 -> 0.0`) before extinguishing cleanly.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 `champ-stage3d.js` Showcase Hooks
- **Hero Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`easeOutBack`), touches down smoothly at `t = 0.18 s` with graceful coat-flare settle (`sy: 0.88 -> 1.0`), plinth ring pulse, and `pulseRim(0x35e0c0, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Automatically plays Wire's double stylus-tap against the floating artboard plane while `orbitFocus` snaps `90 deg`.
- **Q / W / E / R Preview Poses (`triggerPose(slot)`):** Plays `cast_thrust` vector sketch flick (Q), `cast_slam` smart-guide grid snap (W), `cast_channel` marquee box frame (E), and `cast_channel` artboard monolith press (R) with `triggerCastRecoil(slot, 0.32)`.
- **Lock-In Signature Salute (`0.75 s`, `LOCK_ANIM_S = 0.80 s`):** Wire frames the camera with thumb-and-index viewfinder hands (`hand_l` Bezier handle + `hand_r` drafting wand angled cleanly), snaps her orbiting UI card straight ahead, adjusts her circular spectacles with a crisp glint, and pulses `pulseRim(GOLD_HEX, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion Contract
| Quality Tier | Mesh & Triangle Budget | Materials & Secondary Motion | Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 architectural coat, split tails, round spectacles, drafting wand, Bezier handle + orbiting UI card (`886 tris`, `<= 3` draw calls) | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` + 2nd-order `coatL`/`coatR` spring + `orbitFocus` orbit + idle fidget | `castShadow = true` (`2048` map) |
| **`med`** | Full LOD0 (`886 tris`, `<= 3` draw calls) | 3-role PBR + IBL + Fresnel rim + 1st-order damped coat springs + `orbitFocus` | `castShadow = true` (`1024` map) |
| **`low` (`lite: true`)** | Simplified LOD1 (`454 tris <= 480`, coat tails welded, spectacle bridge/card micro-bars simplified) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled, springs disabled | `castShadow = false` |

- **`setReducedMotion(true)`:** Scales breathing/fidget amplitude to `0.35x`, slows `orbitFocus` bob to static clean orbit, disables coat-tail spring overshoot, hit-flinch head kick, and sprint dust bursts.

### 6.3 5-Point Visual & Technical Verification Checklist
1. **Unlit Black-Fill Silhouette Test (18-Unit Isometric Zoom):** Verify tall flared architectural coat triangle, circular spectacles, forward drafting wand, and orbiting rectangular UI wireframe card distinguish Wire instantly from `pixel`, `model`, `lint`, and `arch` with `#000000` override.
2. **6-Socket VFX Alignment Audit:** Verify `weapon_tip` emits AA Bezier darts and Q Sketch splines, `hand_l` aligns Bezier handle during W/R drags, `chest` centers E marquee and W haste chevrons, and `feet` grounds W/E/R floor seams.
3. **Zero Idle Bloom Verification:** Confirm `Mat 2` mint vector grid, handles, and UI card (`0.75 < 0.90`) emit zero white bloom halo when idle under `UnrealBloomPass(threshold: 1.06)`, blooming strictly during active casts (`> 1.15`, peak `2.30` on R).
4. **Zero Per-Frame Heap Allocations & Smooth Blend Gate:** Confirm `0` allocations per frame in `evaluatePose()`, zero 1-frame limb pops (`maxDeltaAngle <= 0.45 rad/frame`), and ground-pinned feet `y in [-0.02, +0.03]`.
5. **Programmer-Office Theme Lock:** Confirm minimalist architectural coat, round designer glasses, drafting tablet-wand, Bezier handles, and Figma wireframe UI card completely replace the legacy medieval KayKit Mage.
