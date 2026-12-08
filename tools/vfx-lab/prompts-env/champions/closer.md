# Three.js 3D Character Model, PBR Material & Animation Brief: Closer (`closer`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Silhouette Matrix Lock:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md) (Batch 4, #20)  
**Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/closer.md`](../../prompts/closer.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Metadata (`shared/moba/champions.js`)
| Field | Value |
| --- | --- |
| **ID / Name / Title** | `closer` / **Closer** — *the Sales Rep* |
| **Role / Lane** | Skirmisher / Top |
| **Blurb** | "Never takes no for an answer. Takes your health instead." |
| **Attack Type / Range** | Melee (`125 px` / `1.25 m` at world scale `S = 0.01`) |
| **Authoritative Color Hex** | `#1fb5a8` (`0x1fb5a8`) |
| **Authoritative `look` Spec** | `{ outfit: 'shirt', hat: 'none', prop: 'lanyard', palette: [0x1fb5a8, 0xffffff] }` |
| **Legacy Rig Replaced** | `LOOK.closer = ['Rogue', 'Knife', null]` (medieval KayKit rogue silhouette) |
| **VFX Brief Cross-Link** | [`../../prompts/closer.md`](../../prompts/closer.md) (`q: lungeChain`, `w: leadSpend`, `e: counteroffer`, `r: seasonClose`) |

### 1.2 Locked Archetype & Isometric Silhouette Read
- **Locked Archetype:** **`A2_STRIKER`** (Agile Fighter / Skirmisher)
- **Base Archetype Proportions:** `H = 2.02 / ShW = 1.06 / WaistW = 0.62 / HipY = 0.84 / ShY = 1.60 / NeckY = 1.78` (feet plane `y = 0.00`, front facing `+Z`, scaled by `CHAMP_SCALE = 0.72`).
- **Final Scale Multiplier `[H, W]`:** `[1.00, 0.96]`
- **Isometric Silhouette Read (18-Unit Camera Zoom, 55-deg Pitch):** Sleek athletic V-taper frame in a crisp open-collar white dress shirt with rolled-up sleeves and dark tailored vest back, anchored by a long fluttering **Teal VIP Conference Lanyard** trailing off `hand_l` / collarbone and a forward-angled **Retractable Deal-Signing Executive Stylus Blade** in `hand_r`. Orbiting golden `leads` commission-bar coins (`0..5`) ring his chest during skirmishes. Instant read distinct from `dev` (battle-laptop), `growth` (popped hoodie + ultrabook), `sprint` (stopwatch + headband), and `em` (tall cobalt blazer).

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)
All 6 sockets are exposed through `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` for `src/three/fx/skills/closer.js`:

| Socket Name | Rig Node Path | Authoritative Local Offset `(x, y, z)` | Primary VFX & Gameplay Consumers |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, 0.56, 0.00)` (distal stylus-blade nib along `+Y` prop axis, projecting `+Z` under `handslot.r` `+PI/2` X-rotation) | AA fountain-pen signature slash origin, Q 3-step funnel lunge spearhead, R kill Q-reset teal glint |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.48, 0.05)` (`rot.x = +PI/2`) | Executive pen-blade thrust pivot, Q3 upward hockey-wedge uppercut drive |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.48, 0.05)` (`rot.x = +PI/2`) | Teal VIP lanyard whip, E `Counteroffer` redlined contract slam palm, R vault drop release |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.42, 0.11)` (`shY - 0.18` sternum center) | Orbiting `1..5` golden `leads` coin ring axis, W `Quota Pressure` coin implosion & lifesteal sheen, Fresnel rim pulse |
| `head` | `torso -> headG -> head` | `(0.00, 1.96, 0.00)` (`neckY + 0.18` skull center) | Lead-cap chime flash, Q recast-window awareness alignment |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | Q fault-line floor crack origin & 3-segment recast ticks, E `250 px` tabletop dome seam, R `300-360 px` briefcase vault base |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly with plain-JS Three.js r160 procedural geometries merged per articulated limb (`mergeGeometries([matteGeo, metalGeo, accentGeo], true)`), zero raw un-beveled boxes or medieval GLB reuse, cached once per `champId` in `src/three/units/proc.js`.

| Limb Group / Node | Sculpted Three.js r160 Primitives | Material Buckets | LOD0 Triangles (`high`/`med`) | LOD1 Triangles (`low`) |
| --- | --- | --- | :---: | :---: |
| **`torso`** (Open-Collar Shirt & Slim Vest) | Athletic V-taper `LatheGeometry` torso (`10` radial segments) with `+0.10 rad` striker posture, flared asymmetric open shirt collar (`ExtrudeGeometry` beveled), fitted dark tailored waistcoat back panel with notched lower hem, slim belt with satin chrome buckle, and draped chest lanyard strap loop. | `Mat 0` (white shirt, slate vest/belt), `Mat 1` (chrome buckle, vest buttons), `Mat 2` (teal VIP lanyard neck-strip) | `224` | `116` |
| **`head`** (Confident Sales Rep) | Tapered `LatheGeometry` head with crisp jawline, swept-back sales-exec pompadour hair crest (`ExtrudeGeometry` beveled multi-ridge), subtle wireless Bluetooth earpiece clip on right ear. | `Mat 0` (skin/hair), `Mat 1` (earpiece clip), `Mat 2` (micro teal earpiece LED) | `132` | `70` |
| **`armL`** (Lanyard / Contract Hand) | Tapered `CylinderGeometry` rolled-sleeve upper shirt (`rTop 0.115, rBot 0.095`), folded white sleeve cuff torus ring, lean bare forearm (`rTop 0.085, rBot 0.072`), chrome wristwatch band, and agile grip hand (`handslot.l`). | `Mat 0` (sleeve/forearm), `Mat 1` (watch bezel), `Mat 2` (watch face pip) | `90` | `48` |
| **`armR`** (Stylus-Blade Arm) | Matched tapered rolled-sleeve upper arm + folded cuff ring, athletic forearm, chrome cufflink stud, and forward-angled fencing grip hand (`handslot.r`). | `Mat 0` (sleeve/forearm), `Mat 1` (cufflink) | `84` | `46` |
| **`legL` & `legR`** (Agile Skirmisher Stance) | Slim tailored dark-slate trousers (`CylinderGeometry` tapered thigh + articulated knee joint + tapered calf), crisp ankle break, and sleek low-profile dress-sneaker runners (`ExtrudeGeometry` beveled sole + curved vamp). | `Mat 0` (trousers/shoes), `Mat 1` (shoe eyelet strip) | `128` (`64 x 2`) | `68` (`34 x 2`) |
| **Secondary Node (`lanyardTail` + `leadRing`)** | Articulated spring-driven teal VIP conference lanyard badge ribbon (`ExtrudeGeometry` strap + framed badge card, `2-frame` spring lag) + pooled `5`-slot `InstancedMesh` / lightweight beveled golden `leads` coin ring around `chest` (visible count driven by `kit:leads:0..5`). | `Mat 1` (badge clasp), `Mat 2` (teal VIP badge OLED + gold lead coins) | `82` | `28` (badge rigidly parented) |
| **Weapons (`hand_r` + `hand_l` Props)** | Retractable Executive Fountain-Pen / Laser-Pointer Blade (`78` tris) + Off-Hand VIP Badge Whip Tether (`36` tris) via `gear.js`. | `Mat 0`, `Mat 1`, `Mat 2` | `114` | `64` |
| **TOTAL** | **All limbs merged by material slot (`<= 3` draw calls)** | **3 pooled PBR roles (`bs-champ-rim-v1`)** | **`854 tris` (`<= 900`)** | **`440 tris` (`<= 480`)** |

- **Draw-Call Budget:** `<= 3` draw calls on `high`/`med` (`3` pooled PBR roles + shared ground ring; orbiting `leads` coins toggle visibility inside the `accent` bucket or 1 pooled micro-mesh); `1` draw call on `low` (`lite: true`).
- **Baked Vertical Vertex-AO Gradient:** Linear vertical shading baked from `0.74` at trouser cuffs, vest underside, and rolled-cuff creases to `1.00` at crisp white collar, shoulders, and hair crown.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

All 3 materials use `MeshStandardMaterial` with `RoomEnvironment` IBL and `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`).

| Material Slot | Role & Surface Coverage | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective Bloom Rule (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Crisp white open-collar dress shirt (`#f4f7fa`), dark slate trousers and tailored slim vest (`#263238`), matte skin/hair, dark charcoal dress-runner soles (`#1b2228`) | `#f4f7fa`, `#263238`, `#1b2228` | `0.80` | `0.00` | `0.35` | `emissive: 0x000000`, `emissiveIntensity: 0.0`. Clean crisp high-value white torso keeps silhouette razor-readable against dark arena floor. |
| **Mat 1 (`metal`)** | Chrome executive fountain-pen chassis, blade spine, wristwatch bezel, belt buckle, cufflinks, VIP lanyard swivel clip (`#cfd8dc`), golden commission-bar trim (`#e6b84c`) | `#cfd8dc`, `#e6b84c` | `0.28` | `0.88` | `0.85` | `emissive: 0x000000`, `emissiveIntensity: 0.0`. High specular catch along the diagonal pen-blade edge under 55-deg key light. |
| **Mat 2 (`accent`)** | Teal VIP conference pass face, laser-pointer blade core edge, earpiece LED (`#1fb5a8`), warm gold commission-coin face (`#ffd23f`) | `#1fb5a8`, `#ffd23f` | `0.12` | `0.12` | `1.00` | **Idle:** `#1fb5a8` @ `0.75` linear (`< 0.90`, zero idle bloom halo). **Active Casts:** Q1/Q2/W/E peak `1.50 - 1.85` (`> 1.15`); **Q3** and **R (`Quota Season`)** climax peak `2.20` (`#ffd23f` / `#ffffff` HDR pop). |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) State Tints
- **Idle:** `uRimIntensity = 0.0`.
- **Hover / Target Highlight:** `uRimColor = 0x1fb5a8`, `uRimIntensity = 0.45`.
- **Q (`Pitch, Follow-up, Close`):** Escalates `pulseRim(0x1fb5a8, 1.1 / 1.3 / 1.75, 0.25 - 0.38 s)` across Steps 1, 2, and 3.
- **W (`Quota Pressure`) & E (`Counteroffer`):** `pulseRim(0xffa84d / 0xff9e43, 1.5, 0.35 s)`; W sustains a faint `0.35` gold-teal lifesteal rim tint for `3000 ms`.
- **R (`Quota Season`):** `pulseRim(0xffd23f, 2.0, 0.50 s)`.

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

### 4.1 Primary Weapon (`hand_r`): Retractable Deal-Signing Executive Stylus Blade
- **3D Construction:** Sleek `0.58 m` tapered chrome executive fountain-pen barrel (`LatheGeometry`, `Mat 1`) with an angled pocket clip guard, extending into a beveled wedge-shaped teal laser-pointer nib blade (`ExtrudeGeometry`, `Mat 2` edge channel framed by `Mat 1` chrome spine). Mounted along `+Y` in `handslot.r` (`+PI/2` X-rot) so the tapered blade projects forward cleanly along `+Z`.
- **Socket Anchor:** `weapon_tip` locks to the exact distal laser-nib point `(0, 0.56, 0)` for AA signature slashes and Q 3-step funnel lunges.

### 4.2 Off-Hand Prop (`hand_l`): Fluttering Teal VIP Conference Lanyard
- **3D Construction:** Articulated multi-segment teal ribbon strap (`Mat 2` printed trim + `Mat 0` woven backing) terminating in a chrome-clipped rectangular `"VIP SALES"` holographic conference badge (`0.14 m x 0.20 m`). Loops from collar to `hand_l` wrist wrap so Closer whips it dramatically on E `Counteroffer` slams and Q lunges.

### 4.3 Dorsal & Passive Resource Indicators (`kit:leads:0..5`)
- **Tailored Slim Vest Back:** Clean V-cut dark slate waistcoat back with a twin-tab cinch buckle (`Mat 1`) preserving an unobstructed narrow striker contour from rear-isometric angles.
- **Live `leads` Commission-Bar Ring (`0..5`):** Reads `kit:leads:<n>` from `TeamChamp.buffs`. Renders `0..5` small beveled golden commission-bar coins (`Mat 1` brass edge + `Mat 2` `#ffd23f` glow at `0.78` non-blooming idle) orbiting smoothly around `chest` at radius `0.62 m`, `y = 1.05 m`, pulsing briefly on every new champion hit and imploding cleanly into `chest` when W (`Quota Pressure`) or R (`Quota Season`) spends them.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` recovery).

### 5.1 Ground-Pinned `IDLE` & Signature Office-Prop Fidget
- **Base `A2_STRIKER` Idle:** `2.1 s` athletic boxer bounce (`sy: +/- 0.022`), knees lightly flexed with feet pinned cleanly at `y = 0.00`, `+0.09 rad` forward lean, diagonal pen-blade ready posture, lanyard badge bobs with `2-frame` spring lag.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration):** Closer spins the chrome executive stylus blade `360 deg` around his right thumb in a crisp wrist roll while `hand_l` flicks his teal VIP conference badge upright to check his name tag, finishing with a confident half-nod (cancels in `0.08 s` on input).

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- **Walk (`70 - 259 px/s`):** Confident brisk executive stride (`6.5 + speed * 0.015 rad/s`), `+0.09 rad` lean, crisp `0.48 rad` arm swing, lanyard swings rhythmically across chest.
- **Run (`260 - 419 px/s`):** Predatory forward striker run (`8.5 + speed * 0.016 rad/s`), `+0.20 rad` lean, pen-blade swept diagonally downward to side, high knee lift (`0.70 rad`), lanyard ribbon streams back via 2nd-order spring (`omega = 14, zeta = 0.72`, capped `+/- 0.65 rad`).
- **Haste Sprint (`>= 420 px/s`, e.g., 5-lead W `Quota Pressure`):** Aggressive `+0.32 rad` sprint lean, `0.04` Z-stretch, rapid alternating arm drive (`1.15 rad`), subtle boot dust puffs at `feet` every half-stride (`high`/`med` quality).

### 5.3 `BASIC_ATTACK` (`MELEE_JAB`, `0.30 s` nominal scaled by AS)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`):** Rapid alternating left/right shoulder coil (`+/- 0.34 rad`), drawing `weapon_tip` back `-28 deg` synced to the VFX `30 ms` pen flourish hold.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Razor-fast forward fencing jab (`armR` extends `+0.28 m` along `+Z`) with crisp wrist flick and `+0.18 m` lunge recoil (`p = 0.36`) driving the diagonal teal signature slash.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Minimal snapping retraction straight back into active boxer bounce or uninterrupted stride.

### 5.4 Per-Slot `Q`, `W`, `E`, `R` Cast Archetypes & 5-Beat VFX Sync
| Slot & Skill (`fx`) | Cast Archetype | Beat 1-2 Wind-Up & Telegraph Pose | Beat 3 Hold (`holdDip`) & Climax Frame | Beat 4-5 Recovery & Hooks |
| --- | :---: | --- | --- | --- |
| **Q — Pitch, Follow-up, Close** (`lungeChain`) | `cast_dash` (3-step escalating) | Steps 1-2: crisp crouch-lunge aiming pen-blade spearhead forward; Step 3: deep compressed uppercut coil (`hipsY -0.14 m`) with twin floor-crack stance. | **Escalating holds `40 / 40 / 75 ms`:** Steps 1-2 snap horizontally (`torso +0.52 rad`); Step 3 explodes upward in a rising hockey-wedge uppercut (`armR -2.4 rad`, `hipsY +0.24 m`) synced to `650 ms` airborne knockup. | Crisp heel-skid brake (`0.14 s`) keeping blade poised for next recast within `2500 ms`. `pulseRim(0x1fb5a8, 1.4 - 1.75, 0.32)`, `triggerCastRecoil('q', 0.38 - 0.50)`. |
| **W — Quota Pressure** (`leadSpend`) | `cast_channel` | Both hands pull sharply inward toward `chest` (`armL/armR -1.35 rad`) as `1..5` orbiting golden lead coins flare out. | **`50 ms` cash-register chime implosion hold** (`scale 0.94`) -> snapping dual-arm chest fling outward (`armL/armR -2.15 rad`) absorbing coins into lifesteal aura. | Immediate agile stance recovery (`0.14 s`) while sprint posture boosts. `pulseRim(0xffa84d, 1.6, 0.38)`, `triggerCastRecoil('w', 0.42)`. |
| **E — Counteroffer** (`counteroffer`) | `cast_sweep` | Tight `-1.15 rad` torso wind-up; `hand_l` hoists redlined contract gesture overhead (`delay: 200 ms`). | **`55 ms` contract-slam hold (`[145, 200 ms]`)** -> explosive `120 deg` sweeping tabletop palm slam and lanyard whip at `t = 200 ms` triggering the `250 px` refractive dome. | Crisp counter-twist settle (`0.16 s`) inside active `3000 ms` shield dome. `pulseRim(0xff9e43, 1.6, 0.38)`, `triggerCastRecoil('e', 0.38)`. |
| **R — Quota Season** (`seasonClose`) | `cast_channel` | Both arms draw orbiting lead coins overhead (`hipsY +0.10 m` subtle levitation, `delay: 250 ms`), head tilted upward. | **`95 ms` end-of-quarter bell-toll hold (`[155, 250 ms]`)** inward compression (`scale 0.93`) -> explosive open-arm handshake flare at `t = 250 ms` slamming the golden briefcase vault (`312 - 360 px`). | Grounded triumphant stance descent (`0.18 s`); blade flicks sharply if kill resets Q. `pulseRim(0xffd23f, 2.1, 0.55)`, `triggerCastRecoil('r', 0.50)`. |

### 5.5 Reactive Combat States
- **`HIT_FLINCH` (`0.10 s` Additive):** Crisp upper-torso kick (`-0.14 rad` pitch, alternating `+/- 0.10 rad` roll) and head snap (`+0.12 rad`), never disrupting Q chain or attack cadence.
- **CC Overrides (`cc:*` tags, `0.10 s` cross-fade):** Full standard CC state coverage (`cc:stun`/`cc:suppress`, `cc:airborne` with `0.12 s` landing squash, `cc:root` ground-pinned strain, `cc:charm`, `cc:fear`).
- **`RECALL` (`RECALL_MS`):** Drops into a brisk one-knee crouch (`0.00 - 0.25 s`), taps his right-ear Bluetooth earpiece while gesturing emphatically with his stylus pen on a closing call (`0.25 -> RECALL_MS - 0.60 s`), then snaps his fingers and levitates `+0.18 m` under a `uRimIntensity 0.0 -> 1.85` teal-gold upload beam.
- **`STANCE_SWAP`:** Not applicable (`closer` has no stance-swap ability; `leads` count `0..5` updates orbiting coin visibility smoothly without interrupting locomotion).
- **`DEATH` (`0.65 s`):** Knee buckle (`0.00 - 0.18 s`), smooth slump to ground (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`), pen-blade rolls loose beside `hand_r`, orbiting lead coins extinguish, and `Mat 2` VIP badge + laser edge flicker twice (`0.75 -> 0.10 -> 0.55 -> 0.0`) before powering down cleanly.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 `champ-stage3d.js` Showcase Hooks
- **Hero Entrance Drop-In (`0.42 s`):** Drops from `HERO_Y + 0.35 m` (`easeOutBack`), lands cleanly at `t = 0.18 s` in a springy boxer crouch (`sy: 0.88 -> 1.0`), pulsing `pulseRim(0x1fb5a8, 1.65, 0.42)` and hexagonal plinth ring.
- **Turntable Idle Fidget (`5.5 s` interval):** Automatically executes Closer's `360 deg` chrome fountain-pen thumb spin and VIP lanyard flick.
- **Q / W / E / R Preview Poses (`triggerPose(slot)`):** Cycles `cast_dash` uppercut lunge (Q), `cast_channel` coin-absorption flare (W), `cast_sweep` tabletop slam (E), and `cast_channel` briefcase vault salute (R) with `triggerCastRecoil(slot, 0.32)`.
- **Lock-In Signature Salute (`0.75 s`, `LOCK_ANIM_S = 0.80 s`):** Closer whips his teal VIP lanyard out with `hand_l`, slashes a crisp invisible signature checkmark across the camera air with his `hand_r` stylus blade, and locks into a sharp forward point synced to `pulseRim(GOLD_HEX, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion Contract
| Quality Tier | Mesh & Triangle Budget | Materials & Secondary Motion | Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 sculpted shirt, rolled cuffs, slim vest, stylus blade, spring lanyard + 5 lead coins (`854 tris`, `<= 3` draw calls) | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` + 2nd-order `lanyardTail` spring + idle fidget | `castShadow = true` (`2048` map) |
| **`med`** | Full LOD0 (`854 tris`, `<= 3` draw calls) | 3-role PBR + IBL + Fresnel rim + 1st-order damped lanyard spring | `castShadow = true` (`1024` map) |
| **`low` (`lite: true`)** | Simplified LOD1 (`440 tris <= 480`, watch/earpiece/vest buttons omitted, lanyard badge welded) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled, springs disabled | `castShadow = false` |

- **`setReducedMotion(true)`:** Scales breathing/fidget amplitude to `0.35x`, disables lanyard spring overshoot and hit-flinch head kick, and disables sprint dust bursts.

### 6.3 5-Point Visual & Technical Verification Checklist
1. **Unlit Black-Fill Silhouette Test (18-Unit Isometric Zoom):** Verify Closer's athletic V-taper shirt contour, forward stylus-blade angle, trailing VIP lanyard badge, and orbiting lead coins read distinctly against all other `A2_STRIKER` rigs with flat black material override.
2. **6-Socket VFX Alignment Audit:** Verify `weapon_tip` leads AA and Q1/Q2/Q3 slashes, `hand_l` drives E Counteroffer slam, `chest` centers orbiting `1..5` golden lead coins and W implosion, and `feet` grounds Q3 fault-line and R vault.
3. **Zero Idle Bloom Verification:** Confirm `Mat 2` VIP badge and laser edge (`0.75 < 0.90`) emit zero white bloom halo when idle under `UnrealBloomPass(threshold: 1.06)`, blooming strictly on active casts (`> 1.15`, peak `2.20` on Q3/R).
4. **Zero Per-Frame Heap Allocations & Smooth Blend Gate:** Confirm `0` runtime allocations in `evaluatePose()`, zero 1-frame limb pops (`maxDeltaAngle <= 0.45 rad/frame` at `60 FPS`), and strict ground contact `y in [-0.02, +0.03]`.
5. **Programmer-Office Theme Lock:** Confirm open-collar sales dress shirt, teal VIP conference lanyard, executive fountain-pen blade, and golden commission coins replace the legacy medieval KayKit Rogue completely.
