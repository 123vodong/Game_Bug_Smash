# Three.js 3D Character Model, PBR Material & Animation Brief: Lex (`lex`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Silhouette Matrix Lock:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md) (Batch 4, #19)  
**Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/lex.md`](../../prompts/lex.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Metadata (`shared/moba/champions.js`)
| Field | Value |
| --- | --- |
| **ID / Name / Title** | `lex` / **Lex** — *the Lawyer* |
| **Role / Lane** | Juggernaut / Top |
| **Blurb** | "Bills by the hour. Collects by the stack." |
| **Attack Type / Range** | Melee (`125 px` / `1.25 m` at world scale `S = 0.01`) |
| **Authoritative Color Hex** | `#1f3a6b` (`0x1f3a6b`) |
| **Authoritative `look` Spec** | `{ outfit: 'suit', hat: 'none', prop: 'briefcase', palette: [0x1f3a6b, 0xd4af37] }` |
| **Legacy Rig Replaced** | `LOOK.lex = ['P:block', null, null]` (un-beveled cube clone) |
| **VFX Brief Cross-Link** | [`../../prompts/lex.md`](../../prompts/lex.md) (`q: crossExam`, `w: exhibitPin`, `e: subpoena`, `r: closingArg`) |

### 1.2 Locked Archetype & Isometric Silhouette Read
- **Locked Archetype:** **`A1_BULWARK`** (Heavy Tank / Juggernaut)
- **Base Archetype Proportions:** `H = 2.18 / ShW = 1.38 / WaistW = 0.86 / HipY = 0.74 / ShY = 1.68 / NeckY = 1.88` (feet plane `y = 0.00`, front facing `+Z`, scaled by `CHAMP_SCALE = 0.72`).
- **Final Scale Multiplier `[H, W]`:** `[1.12, 1.12]`
- **Isometric Silhouette Read (18-Unit Camera Zoom, 55-deg Pitch):** Broad-shouldered sharp navy pinstripe power-suit with wide beveled gilded lapels and squared executive shoulder pads, anchored on the right by a massive **Armored Steel-Cornered Legal Briefcase** swung as a blunt cleaver, balanced on the left by a brass courtroom gavel and subpoena folio, and crowned at the left collarbone by a sculpted brass **Scale-of-Justice shoulder clasp**. Recognizable in under `150 ms` without color and completely distinct from `stack` (hardhat + database maul), `guard` (security cap + clipboard shield), `ledger` (green eyeshade + calculator), and `roadmap` (Gantt whiteboard blade).

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)
All 6 sockets are exposed through `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` for `src/three/fx/skills/lex.js`:

| Socket Name | Rig Node Path | Authoritative Local Offset `(x, y, z)` | Primary VFX & Gameplay Consumers |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, 0.66, 0.04)` (briefcase brass corner clasp along `+Y` prop axis, projecting `+Z` under `handslot.r` `+PI/2` X-rotation) | AA law-tome cleave origin, Q `Cross-Examination` parchment fan apex, Beat 1 gilt charge glint |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.52, 0.06)` (`rot.x = +PI/2`) | Heavy briefcase swing pivot, E `Subpoena` scroll launch wrist, R briefcase upright plant |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.52, 0.06)` (`rot.x = +PI/2`) | W `Exhibit A` evidence-folder toss, brass gavel off-hand brace |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.50, 0.14)` (`shY - 0.18` sternum core) | E `Subpoena` dash ribbon & chest impact stamp, R `50%` kill-refund `"CASE CLOSED"` seal return, Fresnel rim focus |
| `head` | `torso -> headG -> head` | `(0.00, 2.08, 0.00)` (`neckY + 0.20` skull center) | CC indicator crown, Bleed-stack target alignment reference |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | Q `100 deg` cone telegraph base, E `520 px` summons rail start, R gavel shockwave contact plane |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly with plain-JS Three.js r160 procedural geometries merged per articulated limb (`mergeGeometries([matteGeo, metalGeo, accentGeo], true)`), zero raw un-beveled `BoxGeometry` clones, and cached once per `champId` in `src/three/units/proc.js`.

| Limb Group / Node | Sculpted Three.js r160 Primitives | Material Buckets | LOD0 Triangles (`high`/`med`) | LOD1 Triangles (`low`) |
| --- | --- | --- | :---: | :---: |
| **`torso`** (Power-Suit & Vent) | Wide chamfered trapezoid executive jacket (`ExtrudeGeometry` with `bevelEnabled: true, bevelThickness: 0.04, bevelSegments: 2`), sculpted notched V-lapels + crisp white dress shirt collar insert, tapered crimson silk tie (`ExtrudeGeometry`), dual beveled shoulder-pad pauldrons, thick leather utility belt with brass buckle, and structured dorsal trench-suit vent. | `Mat 0` (suit/tie), `Mat 1` (brass lapel pin, buckle, scale clasp), `Mat 2` (verdict seal cuff strip) | `248` | `124` |
| **`head`** (Stern Executive) | Tapered `LatheGeometry` jaw-and-cranium profile (`10` radial segments), sculpted swept-back executive silver-streaked hair crest (`ExtrudeGeometry` beveled), firm brow ridge, subtle metallic tie-bar reflection below chin. | `Mat 0` (skin/hair), `Mat 1` (collar stays) | `128` | `68` |
| **`armL`** (Gavel Arm) | Tapered 8-segment `CylinderGeometry` upper arm (`rTop 0.14, rBot 0.11`), beveled shoulder seam cuff, forearm sleeve (`rTop 0.11, rBot 0.095`) with white french-cuff collar, gold cufflink stud, and sculpted 2-part grip mitt (`handslot.l`). | `Mat 0` (sleeve/hand), `Mat 1` (cufflink) | `84` | `46` |
| **`armR`** (Briefcase Arm) | Matched heavy tapered `CylinderGeometry` upper/lower suit sleeve (`rTop 0.15, rBot 0.115`) reinforced at elbow to carry the heavy briefcase, french cuff, brass cufflink, and heavy grip fist (`handslot.r`). | `Mat 0` (sleeve/hand), `Mat 1` (cufflink) | `84` | `46` |
| **`legL` & `legR`** (Wide Bulwark Stance) | Planted wide-stance hips (`x = +/- 0.28`), tapered pleated pinstripe trousers (`CylinderGeometry` thigh + articulated shin segments with knee crease ring), and chunky beveled Oxford leather pillar boots (`ExtrudeGeometry` sole + tapered toe cap). | `Mat 0` (trousers/boots), `Mat 1` (boot heel plate) | `136` (`68 x 2`) | `72` (`36 x 2`) |
| **Secondary Node (`coatVent` + `scaleClasp`)** | Articulated split rear suit-coat vent (`coatTail` spring pivot at `y = 0.78, z = -0.24`, 2-frame spring lag) + left-shoulder cantilevered brass **Scale-of-Justice** shoulder clasp (`ExtrudeGeometry` beam + twin micro-pans). | `Mat 0` (suit vent), `Mat 1` (brass scale), `Mat 2` (micro parchment balance tag) | `62` | `20` (vent welded, scale simplified) |
| **Weapons (`hand_r` + `hand_l` Props)** | Armored Steel-Cornered Legal Briefcase (`104` tris) + Brass Courtroom Gavel & Subpoena Folio (`42` tris) mounted via `gear.js`. | `Mat 0`, `Mat 1`, `Mat 2` | `146` | `84` |
| **TOTAL** | **All limbs merged by material slot (`<= 3` draw calls)** | **3 pooled PBR roles (`bs-champ-rim-v1`)** | **`888 tris` (`<= 900`)** | **`460 tris` (`<= 480`)** |

- **Draw-Call Budget:** `<= 3` draw calls on `high`/`med` (`1` merged body/limb multi-group or max `3` limb buckets sharing `3` pooled PBR materials + `1` shared pooled ground ring); `1` draw call on `low` (`lite: true` single vertex-color `MeshStandardMaterial`).
- **Baked Vertical Vertex-AO Gradient:** Smooth vertex-color luminance multiplier baked linearly during geometry construction from `0.72` at suit hem, underarms, and boot soles up to `1.00` at broad shoulders, lapels, and crown so chamfered folds read clearly with shadows off.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

All 3 materials derive from `MeshStandardMaterial`, consume `RoomEnvironment` IBL, and are patched with `patchChampRim(mat, this._rimUniforms)` (`customProgramCacheKey = () => 'bs-champ-rim-v1'`, Fresnel exponent `2.6`).

| Material Slot | Role & Surface Coverage | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective Bloom Rule (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Pinstripe courtroom navy wool suit (`#1f3a6b`), crimson silk tie (`#9b2226`), crisp shirt collar (`#eef2f7`), dark leather briefcase body (`#142138`), matte skin/hair, dark Oxford boots (`#161b24`) | `#1f3a6b`, `#9b2226`, `#142138`, `#eef2f7` | `0.82` | `0.00` | `0.35` | `emissive: 0x000000`, `emissiveIntensity: 0.0`. Subtle pinstripe tonal contrast baked via vertex colors. |
| **Mat 1 (`metal`)** | Polished brass briefcase corner guards, twin combination locks, handle rivets, gavel strike head, scale-of-justice shoulder clasp, belt buckle, cufflinks (`#d4af37`), brushed steel spine trim (`#9aa6b5`) | `#d4af37`, `#9aa6b5` | `0.30` | `0.86` | `0.85` | `emissive: 0x000000`, `emissiveIntensity: 0.0`. Sharp directional key-light specular highlights define the heavy blocky briefcase edges. |
| **Mat 2 (`accent`)** | Briefcase parchment wax-seal emblem, subpoena docket scroll seal, gavel verdict stamp face (`#f4e8c1`), crimson bleed-ink highlight channel (`#ff535a`) | `#f4e8c1`, `#ff535a` | `0.14` | `0.10` | `1.00` | **Idle:** `#f4e8c1` @ `0.65` linear (`< 0.90`, strictly zero idle bloom halo). **Active Casts:** Q/W/E peak `1.45 - 1.75` (`> 1.15`); **R (`Closing Argument`)** climax peak `2.20` (`#ff535a` / `#fff7cc` verdict flare). |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) State Tints
- **Idle:** `uRimIntensity = 0.0` (crisp navy-and-brass silhouette, zero neon wash).
- **Hover / Target Highlight:** `uRimColor = 0xd4af37`, `uRimIntensity = 0.45`.
- **Q (`Cross-Examination`) / W (`Exhibit A`) / E (`Subpoena`):** `pulseRim(0xd4af37 / 0xffe26a / 0xc99e47, 1.0 - 1.4, 0.25 - 0.38 s)`.
- **R (`Closing Argument`):** `pulseRim(0xff535a, 1.80, 0.45 s)` crimson-gold verdict flare.
- **Hit Flash:** `flashT = 0.14 s` brief additive white-gold pulse, then restores hover/idle state cleanly.

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

### 4.1 Primary Weapon (`hand_r`): Armored Steel-Cornered Legal Briefcase
- **3D Construction:** Sculpted chamfered hard-shell attache (`0.54 m` wide x `0.40 m` tall x `0.15 m` thick, beveled `ExtrudeGeometry` casing so zero sharp cube edges remain), clad with `8` riveted brass corner-bumper plates (`Mat 1`), twin stepped brass latch clasps along the top edge, an ergonomic arched grip handle aligned to `handslot.r`, and an inlaid glowing parchment `"VERDICT"` wax-seal medallion (`Mat 2`) centered on the outer face.
- **Socket Anchor:** `weapon_tip` sits at the reinforced upper-front brass corner guard (`+0.66` local prop Y), serving as the exact apex for AA cleaves and Q parchment fans.

### 4.2 Off-Hand Prop (`hand_l`): Brass Courtroom Gavel & Subpoena Seal Folio
- **3D Construction:** Turned `LatheGeometry` dark walnut handle (`0.34 m`) capped by a beveled brass gavel head (`Mat 1`) with an emissive verdict stamp ring (`Mat 2`), tucked beside a slim navy subpoena docket clip held across the palm (`handslot.l`) that swings forward when planting W `Exhibit A` folders.

### 4.3 Dorsal & Shoulder Silhouette Anchors
- **Left Shoulder Scale-of-Justice Clasp:** Rigid cantilevered brass balance-beam brooch (`0.22 m` span) mounted on the left lapel/pauldron crest so the top-down isometric silhouette breaks symmetry clearly against the right-side briefcase mass.
- **Dorsal Suit Vent (`coatTail`):** Split tailored jacket tails hanging over the lower back with subtle 2-frame spring sway during strides and dashes.

### 4.4 Live Passive & Kit Visual Indicators (Zero Stance Swap)
- **No Stance Swap:** Lex operates in a single authoritative Juggernaut stance (no `STANCE_SWAP` state).
- **Live Exhibit Count / Verdict Readiness Feedback:** Subtle non-blooming brass micro-notches (`3` tiny pips on the briefcase clasp, `0.45 -> 0.82` intensity) illuminate as `1..3` live `Exhibit A` pins are active; when an enemy champion within R range carries Bleed stacks, the briefcase wax-seal shifts subtly from parchment `#f4e8c1` (`0.65`) to warm crimson-gold `#ff8866` (`0.84`, still `< 0.90` idle bloom cap) to telegraph `Closing Argument` readiness.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

All animations evaluate through the zero-allocation deterministic contract `evaluatePose(state, dt, t)` with critically damped cross-fade (`tau = 0.035 s` combat entry, `tau = 0.055 s` recovery).

### 5.1 Ground-Pinned `IDLE` & Signature Office-Prop Fidget
- **Base `A1_BULWARK` Idle:** `3.0 s` slow authoritative breathing (`sy: +/- 0.015`), feet strictly ground-pinned (`y = 0.00`) at wide stance (`x = +/- 0.28`), proud upright chest (`pitch -0.04 rad`), briefcase grounded slightly low in `hand_r`, slow lateral weight rock (`+/- 0.03 m`), briefcase lags torso rise by `2 frames` (`33 ms`).
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.7 s` duration):** Lex lifts the armored briefcase horizontally to chest height, taps its brass latch twice sharply with the `hand_l` courtroom gavel (`0.35 s` apart), glances down to verify the case file is sealed, and lowers back into wide bulwark stance (cancels in `0.08 s` on any combat/move input).

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- **Walk (`70 - 259 px/s`):** Heavy deliberate stride (`6.5 + speed * 0.015 rad/s`), slight `+0.07 rad` forward lean, briefcase carried steady at hip with restrained `0.38 rad` pendulum swing and `+/- 0.09 rad` shoulder counter-twist.
- **Run (`260 - 419 px/s`):** Commanding bulldozer stride (`8.5 + speed * 0.016 rad/s`), `+0.17 rad` forward lean, briefcase angled diagonally behind right thigh for momentum, crisp knee clearance (`kneePitch` up to `0.68 rad`), `coatVent` trails back via damped 2nd-order spring (`omega = 14, zeta = 0.72`, capped `+/- 0.55 rad`).
- **Haste Sprint (`>= 420 px/s`):** Heavy charging lean (`+0.28 rad`), briefcase tucked forward like a battering shield, `0.04` Z-stretch, subtle boot dust bursts at `feet` every half-stride (`high`/`med` quality only).

### 5.3 `BASIC_ATTACK` (`MELEE_CLEAVE`, `0.34 s` nominal scaled by AS)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`):** Torso coils `-0.42 rad` yaw as `hand_r` hoists the armored briefcase diagonally behind right shoulder, matching the VFX `45 ms` briefcase heft hold with brass clasp glint on `weapon_tip`.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Wide two-handed-style diagonal chop (`+115 deg -> -65 deg` torso whip) with `+0.22 m` forward lunge recoil (`atkRecoil`) and `0.03 s` apex hold at `p = 0.36` synced to the `Angular Cone` gilt cleave ribbon.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Heavy downward follow-through dip smoothly settles briefcase back to hip stance.

### 5.4 Per-Slot `Q`, `W`, `E`, `R` Cast Archetypes & 5-Beat VFX Sync
| Slot & Skill (`fx`) | Cast Archetype | Beat 1-2 Wind-Up & Telegraph Pose | Beat 3 Hold (`holdDip`) & Climax Frame | Beat 4-5 Recovery & Hooks |
| --- | :---: | --- | --- | --- |
| **Q — Cross-Examination** (`crossExam`) | `cast_sweep` | Full `-1.25 rad` torso coil; briefcase swung open at hip revealing gilded brief stack (`delay: 150 ms`). | **`60 ms` binder whip-open hold (`[90, 150 ms]`)** torsion lock -> explosive `120 deg` horizontal briefcase sweep at `t = 150 ms` matching `100 deg` triple-parchment fan. | Stabilizing heavy foot-plant counter-twist (`0.16 s`). `pulseRim(0xd4af37, 1.5, 0.36)`, `triggerCastRecoil('q', 0.38)`. |
| **W — Exhibit A** (`exhibitPin`) | `cast_slam` | `hand_l` raises subpoena folio & brass gavel high (`armL -2.2 rad`), leaning forward toward target `(m.x, m.y)` (`armMs: 400 ms`). | **`50 ms` evidence-stamp hold** -> crisp downward stamp-toss snap (`armL -> +0.65 rad`, `hipsY -0.06 m`) launching the Exhibit folder plinth. | Upright posture recovery (`0.15 s`). `pulseRim(0xffe26a, 1.4, 0.30)`, `triggerCastRecoil('w', 0.42)`. |
| **E — Subpoena** (`subpoena`) | `cast_dash` | Compressed bulwark sprint crouch (`hipsY -0.12 m`, torso `+0.32 rad`), `hand_r` briefcase held forward like a ram. | **`50 ms` wax-seal snap hold** -> aerodynamic horizontal charge (`torso pitch +0.50 rad`, `sz: 1.12, sy: 0.92`) driving straight into target `chest` (`stopAtFirst`). | Heavy heel-skid brake (`pitch -0.10 rad` rebound + dust puff) on arrival. `pulseRim(0xc99e47, 1.4, 0.32)`, `triggerCastRecoil('e', 0.40)`. |
| **R — Closing Argument** (`closingArg`) | `cast_slam` | Deep bulwark crouch (`hipsY -0.11 m`), both briefcase and `hand_l` brass gavel hoisted high overhead (`armR -2.7 rad`, `armL -2.1 rad`) as Bleed threads rise (`0 - 180 ms`). | **`105 ms` courtroom hush hold (`[180, 285 ms]`)** suspended at leap apex (`hipsY +0.26 m`) -> violent vertical judgment slam at `t = 285 ms` (`armR -> +0.85 rad`, `torso pitch +0.38 rad`) synced to monumental gavel impact & `1.4x` Exhibit detonations. | Held grounded slam crouch (`0.14 s`) while floor cracks radiate, then authoritative push-up (`0.18 s`). `pulseRim(0xff535a, 1.8, 0.45)`, `triggerCastRecoil('r', 0.55)`. |

### 5.5 Reactive Combat States
- **`HIT_FLINCH` (`0.10 s` Additive):** Upper torso kicks `-0.14 rad` pitch / `+/- 0.10 rad` roll, head nods `+0.12 rad` via `sin(p * PI) * (1 - p)` without breaking stride or cast windups.
- **CC Overrides (`cc:*` tags, `0.10 s` cross-fade):** Standard `A1_BULWARK` overrides (`cc:stun`/`cc:suppress` hunched torso + dizzy head wobble; `cc:airborne` tucked limbs + `0.12 s` landing squash; `cc:root` ground-locked boots straining forward; `cc:charm` dreamy drift; `cc:fear` frantic arms-up scramble).
- **`RECALL` (`RECALL_MS`):** Drops cleanly onto one knee (`0.00 - 0.25 s`), sets the briefcase flat across his thigh, flips open a glowing parchment contract and signs clauses with `hand_l` gavel-pen (`0.25 -> RECALL_MS - 0.60 s`), then snaps the briefcase shut and rises `+0.18 m` under a quadratic `uRimIntensity 0.0 -> 1.85` gold upload beam.
- **`STANCE_SWAP`:** Not applicable (`lex` has no stance-swap ability).
- **`DEATH` (`0.65 s`):** Knees buckle (`0.00 - 0.18 s`), heavy torso slumps backward to floor (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`), briefcase drops flat beside `hand_r`, and `Mat 2` wax-seal glow flickers twice (`0.65 -> 0.10 -> 0.50 -> 0.0`) before extinguishing completely with `uRimIntensity = 0.0`.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 `champ-stage3d.js` Showcase Hooks
- **Hero Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` scaled `0.72` (`easeOutBack`), lands heavily on the hexagonal plinth at `t = 0.18 s` with `0.14 s` knee compression (`sy: 0.88 -> 1.0`), plinth ring pulse, and `pulseRim(0xd4af37, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Triggers Lex's briefcase-and-gavel double-tap inspection automatically while the player inspects the 3D model.
- **Q / W / E / R Preview Poses (`triggerPose(slot)`):** Plays `cast_sweep` (Q), `cast_slam` off-hand toss (W), `cast_dash` lunge brace (E), and `cast_slam` overhead gavel judgment (R) with `triggerCastRecoil(slot, 0.32)` and pedestal pulse.
- **Lock-In Signature Salute (`0.75 s`, `LOCK_ANIM_S = 0.80 s`):** Lex plants the armored briefcase upright on the plinth with a sharp metallic thud, slams his `hand_l` brass gavel once onto its top latch ("Case Closed"), and flares `GOLD_HEX (0xf0d58a)` Fresnel rim (`pulseRim(GOLD_HEX, 2.35, 0.85)`).

### 6.2 Quality Tier LOD & Reduced Motion Contract
| Quality Tier | Mesh & Triangle Budget | Materials & Secondary Motion | Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 sculpted suit, lapels, scale clasp, riveted briefcase (`888 tris`, `<= 3` draw calls) | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` + 2nd-order `coatVent` spring + idle fidget | `castShadow = true` (`2048` map) |
| **`med`** | Full LOD0 (`888 tris`, `<= 3` draw calls) | 3-role PBR + IBL + Fresnel rim + 1st-order damped `coatVent` | `castShadow = true` (`1024` map) |
| **`low` (`lite: true`)** | Simplified LOD1 (`460 tris <= 480`, rivets/cufflinks/scale micro-pans omitted, vent welded) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled, springs disabled | `castShadow = false` |

- **`setReducedMotion(true)`:** Clamps idle breathing/fidget amplitude to `0.35x`, disables `coatVent` spring overshoot, disables `HIT_FLINCH` head kick, and suppresses sprint dust puffs while preserving every cast silhouette cleanly.

### 6.3 5-Point Visual & Technical Verification Checklist
1. **Unlit Black-Fill Silhouette Test (18-Unit Isometric Zoom):** Render Lex at `55 deg` pitch with flat `#000000` material override; broad power-suit shoulders, oversized right-hand briefcase block, left-hand gavel, and shoulder scale-of-justice outline read unambiguously as Lex against all other `A1_BULWARK` champions.
2. **6-Socket VFX Alignment Audit:** Trigger `AA`, `Q`, `W`, `E`, `R` in VFX Practice Ground and verify `weapon_tip` aligns to briefcase brass corner on Q/AA, `hand_l` releases W Exhibit A, `chest` anchors E Subpoena rail, and `feet` grounds R Closing Argument gavel shockwave at exact Beat 3 frames.
3. **Zero Idle Bloom Verification:** Inspect Lex idle under `UnrealBloomPass(threshold: 1.06)` and confirm zero white bloom halo (`Mat 2` idle strictly `0.65 < 0.90`), blooming exclusively on active casts (`> 1.15`, peak `2.20` on R).
4. **Zero Per-Frame Heap Allocations & Smooth Blend Gate:** Confirm `0` allocations in `evaluatePose()` and `update()`, `maxDeltaAngle <= 0.45 rad/frame` at `60 FPS`, and feet pinned within `[-0.02, +0.03]` during `IDLE`, `LOCOMOTION` stance, `cc:root`, and `RECALL`.
5. **Programmer-Office Theme Lock:** Confirm navy pinstripe courtroom power-suit, brass-cornered legal briefcase, gavel, and subpoena folio read unmistakably as corporate legal warfare with zero medieval armor, swords, or generic cube clones.
