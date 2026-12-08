# Three.js 3D Character Model, PBR Material & Animation Brief: Growth (`growth`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Silhouette Matrix Lock:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md) (Batch 4, #21)  
**Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/growth.md`](../../prompts/growth.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Metadata (`shared/moba/champions.js`)
| Field | Value |
| --- | --- |
| **ID / Name / Title** | `growth` / **Growth** — *the Growth Hacker* |
| **Role / Lane** | Jungler / Jungle |
| **Blurb** | "Everything is a funnel. Including you." |
| **Attack Type / Range** | Melee (`125 px` / `1.25 m` at world scale `S = 0.01`) |
| **Authoritative Color Hex** | `#5fd35f` (`0x5fd35f`) |
| **Authoritative `look` Spec** | `{ outfit: 'hoodie', hat: 'none', prop: 'laptop', palette: [0x5fd35f, 0xff8a1f] }` |
| **Legacy Rig Replaced** | `LOOK.growth = ['P:tall:hood', null, null]` (generic tall procedural box rig) |
| **VFX Brief Cross-Link** | [`../../prompts/growth.md`](../../prompts/growth.md) (`q: growthHack`, `w: trackTag`, `e: viralCharge`, `r: hockeyStick`) |

### 1.2 Locked Archetype & Isometric Silhouette Read
- **Locked Archetype:** **`A2_STRIKER`** (Agile Fighter / Skirmisher)
- **Base Archetype Proportions:** `H = 2.02 / ShW = 1.06 / WaistW = 0.62 / HipY = 0.84 / ShY = 1.60 / NeckY = 1.78` (feet plane `y = 0.00`, front facing `+Z`, scaled by `CHAMP_SCALE = 0.72`).
- **Final Scale Multiplier `[H, W]`:** `[1.02, 0.96]`
- **Isometric Silhouette Read (18-Unit Camera Zoom, 55-deg Pitch):** Asymmetric charcoal-and-lime startup zip-hoodie with an unmistakably tall **popped collar**, forward-tilted slim **Metrics Ultrabook** displaying a glowing ascending green conversion curve in `hand_r`, orange UTM tracking-tag dart in `hand_l`, and a crisp diagonal **Upward Hockey-Stick Shoulder Holo-Fin** anchored off a compact startup crossbody sling pack. Reads immediately distinct from `dev` (heavy 17-inch battle-laptop + headset) and `closer` (white shirt + lanyard).

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)
All 6 sockets are exposed through `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` for `src/three/fx/skills/growth.js`:

| Socket Name | Rig Node Path | Authoritative Local Offset `(x, y, z)` | Primary VFX & Gameplay Consumers |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, 0.52, 0.06)` (outer top corner edge of tilted Metrics Ultrabook along `+Y` prop axis) | AA upward chart-arrow slash origin, Q `Growth Loop` feedback-spline launch/return node, W UTM dart emitter |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.48, 0.06)` (`rot.x = +PI/2`) | Ultrabook thrust pivot, laptop typing fidget base |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.48, 0.06)` (`rot.x = +PI/2`) | W `Track & Tag` orange beacon-dart throw, E viral-charge compression gesture, R ignition brace |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.42, 0.12)` (`shY - 0.18` sternum core) | Q kill-stack permanent AD-orb siphon receiver, E heal-on-hit tether anchor, R `3000 ms` rocket shield shell |
| `head` | `torso -> headG -> head` | `(0.00, 1.96, 0.00)` (`neckY + 0.18` skull center) | Growth-stack milestone ping, status/CC crown alignment |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | E `182-338 px` hold-scaled wave origin, R `1400 px` exponential J-curve rocket trench & afterburner rings |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly with plain-JS Three.js r160 procedural geometries merged per articulated limb (`mergeGeometries([matteGeo, metalGeo, accentGeo], true)`), zero raw un-beveled cube torsos, cached once per `champId` in `src/three/units/proc.js`.

| Limb Group / Node | Sculpted Three.js r160 Primitives | Material Buckets | LOD0 Triangles (`high`/`med`) | LOD1 Triangles (`low`) |
| --- | --- | --- | :---: | :---: |
| **`torso`** (Popped-Collar Zip-Hoodie) | Athletic V-taper `LatheGeometry` hoodie body (`10` radial segments) with `+0.10 rad` forward lean, sculpted asymmetric unzipped lapel flaps (`ExtrudeGeometry` beveled) showing bright lime inner lining, tall flared popped hood collar cradling neck, diagonal crossbody sling strap, and ribbed waist hem. | `Mat 0` (charcoal hoodie, lime lining, inner tee), `Mat 1` (zipper rail, strap buckle), `Mat 2` (chest metric pip) | `234` | `120` |
| **`head`** (Startup Hustler) | Tapered `LatheGeometry` cranium & jaw, sculpted messy forward-swept startup hair tuft (`ExtrudeGeometry` beveled), tucked rear half-hood cowl framing the nape. | `Mat 0` (skin/hair/hood cowl), `Mat 1` (collar grommets) | `124` | `66` |
| **`armL`** (Tag-Dart Arm) | Tapered `CylinderGeometry` hoodie sleeve (`rTop 0.12, rBot 0.095`) pushed slightly above wrist, ribbed cuff ring, agile forearm, and dart-throwing hand (`handslot.l`). | `Mat 0` (sleeve/hand), `Mat 1` (smartwatch band), `Mat 2` (orange watch display) | `88` | `46` |
| **`armR`** (Ultrabook Arm) | Matched tapered hoodie sleeve + cuff ring, braced forearm supporting tilted ultrabook grip (`handslot.r`). | `Mat 0` (sleeve/hand) | `80` | `44` |
| **`legL` & `legR`** (Runner Stance) | Slim charcoal tech-fleece joggers (`CylinderGeometry` tapered thigh + articulated knee bend + ribbed ankle cuff) and bright lime-accent chunky startup running sneakers (`ExtrudeGeometry` curved sole + heel tab). | `Mat 0` (joggers/sneakers), `Mat 2` (heel reflection strip) | `132` (`66 x 2`) | `68` (`34 x 2`) |
| **Secondary Node (`packRig` + `holoFin`)** | Compact diagonal startup sling pack on upper back (`ExtrudeGeometry` beveled shell, `z = -0.26`, 2-frame spring damp) featuring a raised glowing upward-arrow patch and a cantilevered diagonal **Hockey-Stick Shoulder Holo-Fin** rising cleanly above the left shoulder. | `Mat 0` (sling pack), `Mat 1` (aluminum fin bracket), `Mat 2` (lime/orange upward arrow patch + hockey-stick fin edge) | `96` | `38` (pack welded, fin simplified) |
| **Weapons (`hand_r` + `hand_l` Props)** | Slim Anodized Metrics Ultrabook (`82` tris, open at `115 deg` clamshell) + Orange UTM Tracking-Tag Beacon Dart (`38` tris) via `gear.js`. | `Mat 0`, `Mat 1`, `Mat 2` | `120` | `68` |
| **TOTAL** | **All limbs merged by material slot (`<= 3` draw calls)** | **3 pooled PBR roles (`bs-champ-rim-v1`)** | **`874 tris` (`<= 900`)** | **`450 tris` (`<= 480`)** |

- **Draw-Call Budget:** `<= 3` draw calls on `high`/`med` (`3` pooled PBR roles + shared ground ring); `1` draw call on `low` (`lite: true`).
- **Baked Vertical Vertex-AO Gradient:** Vertical AO darkening baked from `0.73` at hoodie hem, jogger cuffs, and underside of sling pack up to `1.00` at popped collar, shoulders, and hockey-stick fin bracket.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

All 3 materials use `MeshStandardMaterial` with `RoomEnvironment` IBL and `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`).

| Material Slot | Role & Surface Coverage | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective Bloom Rule (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Charcoal startup zip-hoodie (`#26302a`), vibrant lime hood lining & sneaker trim (`#5fd35f`), dark tech joggers & crossbody pack body (`#1a201d`), matte skin/hair | `#26302a`, `#5fd35f`, `#1a201d` | `0.83` | `0.00` | `0.35` | `emissive: 0x000000`, `emissiveIntensity: 0.0`. Matte charcoal shell lets the lime lining and silver ultrabook pop crisply. |
| **Mat 1 (`metal`)** | Brushed silver anodized ultrabook unibody & hinge (`#b8c2cc`), sling-pack aluminum fin mount, zipper teeth, tracking-dart collar (`#8d9aa8`) | `#b8c2cc`, `#8d9aa8` | `0.32` | `0.84` | `0.85` | `emissive: 0x000000`, `emissiveIntensity: 0.0`. Clean metallic sheen distinguishes the thin ultrabook silhouette from `dev`'s dark armored laptop. |
| **Mat 2 (`accent`)** | Ultrabook rising KPI chart screen (`#5fd35f`), shoulder hockey-stick holo-fin & sling arrow patch, orange UTM tracking-tag dart tip (`#ff8a1f`) | `#5fd35f`, `#ff8a1f` | `0.12` | `0.10` | `1.00` | **Idle:** `#5fd35f` / `#ff8a1f` @ `0.78` linear (`< 0.90`, strictly zero idle bloom halo; typing fidget pulses `0.78 -> 0.88`). **Active Casts:** Q/W/E peak `1.55 - 1.95` (`> 1.15`); **R (`Hockey Stick`)** climax peak `2.40` (`#ffad33` / `#ffffff`). |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) State Tints
- **Idle:** `uRimIntensity = 0.0`.
- **Hover / Target Highlight:** `uRimColor = 0x5fd35f`, `uRimIntensity = 0.45`.
- **Q (`Growth Loop`):** `pulseRim(0x5fd35f, 1.4, 0.32 s)` (extra bright lime flash on unit kill stack gain).
- **W (`Track & Tag`):** `pulseRim(0xff8a1f, 1.45, 0.30 s)`.
- **E (`Viral Burst` Hold):** Ramps smoothly `0.80 -> 1.50` in `#7ee07e`, snapping to `#ff8a1f` orange-lime edge when crossing `>= 80%` fullMark charge (`1000 ms`).
- **R (`Hockey Stick`):** `pulseRim(0xffad33, 2.0, 0.50 s)`.

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

### 4.1 Primary Weapon (`hand_r`): Slim Metrics Ultrabook
- **3D Construction:** Thin chamfered brushed-silver `13-inch` ultrabook (`0.38 m x 0.26 m`, `ExtrudeGeometry` unibody base + angled lid at `115 deg`, `Mat 1`), displaying a sharp inlaid lime-green ascending exponential KPI curve (`Mat 2`) across the screen face. Held forward-tilted on `handslot.r` for slashing upward chart arcs and instant code/funnel tweaking.
- **Socket Anchor:** `weapon_tip` sits at the outer top edge of the open lid `(0, 0.52, 0.06)` for AA chart slashes and Q feedback-loop splines.

### 4.2 Off-Hand Prop (`hand_l`): Orange UTM Tracking-Tag Beacon Dart
- **3D Construction:** Compact tapered neon-orange barcode-scanner / UTM dart (`LatheGeometry` body + `3` beveled stabilizer fins, `Mat 1` collar + `Mat 2` `#ff8a1f` tip) held ready between thumb and forefinger on `handslot.l` to fire W (`Track & Tag`).

### 4.3 Dorsal & Shoulder Silhouette Anchor: Crossbody Sling Pack & Hockey-Stick Holo-Fin
- **Crossbody Sling Pack (`packRig`):** Compact asymmetric startup sling bag hugging the upper spine (`z = -0.26`), stamped with an upward-pointing lime conversion arrow patch (`Mat 2`).
- **Hockey-Stick Shoulder Holo-Fin:** Cantilevered anodized bracket (`Mat 1`) projecting a sleek angled translucent lime-to-orange exponential J-curve fin (`0.34 m` tall, `ExtrudeGeometry`) above the left shoulder — creating an unmistakable asymmetric silhouette spike at 18-unit isometric zoom.

### 4.4 Live Passive Indicators (`kit.stacks` Permanent Growth AD)
- **No Stance Swap:** Growth operates in a single agile Jungler stance.
- **Growth Stack Escalation Feedback:** Reads `kit:growth:<0..50>` from `TeamChamp.buffs`. At stack thresholds `>= 15` and `>= 30`, the shoulder hockey-stick fin shifts its inner edge gradient subtly richer from `#5fd35f` (`0.70`) toward `#86ff6b` (`0.86`, remaining `< 0.90` non-blooming idle) to reflect permanent AD scaling.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` recovery).

### 5.1 Ground-Pinned `IDLE` & Signature Office-Prop Fidget
- **Base `A2_STRIKER` Idle:** `2.1 s` energetic startup bounce (`sy: +/- 0.022`), feet strictly ground-pinned (`y = 0.00`), `+0.09 rad` forward lean, ultrabook angled diagonally at chest-hip height, popped collar and sling pack settle with `2-frame` spring lag.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.6 s` duration — Typing / Debugging Laptop):** Growth tilts the Metrics Ultrabook horizontal at chest height, executes rapid two-hand finger-tap oscillation (`11 Hz`) across the keyboard with a brief non-blooming screen brightness pulse (`0.78 -> 0.88`), gives an approving nod at the rising KPI curve, and drops back into ready stance (cancels in `0.08 s` on input).

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- **Walk (`70 - 259 px/s`):** Restless startup pace (`6.5 + speed * 0.015 rad/s`), `+0.10 rad` lean, glancing periodically down at the tilted ultrabook in `hand_r`.
- **Run (`260 - 419 px/s`):** Nimble jungle-prowler run (`8.5 + speed * 0.016 rad/s`), `+0.21 rad` lean, crisp knee lift (`0.72 rad`), `armR` swings ultrabook tight at flank while `armL` pumps forward with UTM dart; `packRig` settles with damped 2nd-order spring (`omega = 14, zeta = 0.72`).
- **Haste Sprint (`>= 420 px/s`):** Deep `+0.32 rad` forward dash posture, `0.04` Z-stretch, rapid stride (`12.5+ rad/s`), subtle boot dust puffs at `feet` every half-stride (`high`/`med` quality).

### 5.3 `BASIC_ATTACK` (`MELEE_JAB`, `0.30 s` nominal scaled by AS)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`):** Growth dips `hand_r` ultrabook low-left while coiling torso `-0.35 rad`, synced to the VFX `35 ms` upward flick hold with a lime-orange tick on `weapon_tip`.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Snappy upward-angled forward jab (`armR` extends `+0.28 m` along `+Z`, pitched `+26 deg` upward like a rising KPI graph) with `+0.18 m` lunge recoil at `p = 0.36`.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Crisp wrist settle returning ultrabook to agile ready guard.

### 5.4 Per-Slot `Q`, `W`, `E`, `R` Cast Archetypes & 5-Beat VFX Sync
| Slot & Skill (`fx`) | Cast Archetype | Beat 1-2 Wind-Up & Telegraph Pose | Beat 3 Hold (`holdDip`) & Climax Frame | Beat 4-5 Recovery & Hooks |
| --- | :---: | --- | --- | --- |
| **Q — Growth Loop** (`growthHack`) | `cast_thrust` | Back-foot plant, shoulder coil `-0.42 rad`, `weapon_tip` ultrabook edge drawn close to hip aiming along `faceYaw`. | **`50 ms` loop-snap hold** -> razor-fast `+Z` thrust extension (`armR -1.65 rad`, `prop pz +0.26`, torso `+0.24 rad`) firing the circular emerald feedback ribbon; torso lifts slightly if kill siphon returns to `chest`. | Crisp draw-back settle (`0.14 s`). `pulseRim(0x5fd35f, 1.5, 0.32)`, `triggerCastRecoil('q', 0.42)`. |
| **W — Track & Tag** (`trackTag`) | `cast_thrust` | `hand_l` snaps upward like a handheld barcode scanner along target corridor (`800 x 70 px`), `hand_r` counter-braces ultrabook. | **`45 ms` scanner-trigger hold** -> sharp forward dart snap-throw (`armL -1.68 rad`, torso `+0.22 rad`) launching the high-speed orange UTM tracking dart. | Clean wrist snap-back (`0.14 s`). `pulseRim(0xff8a1f, 1.5, 0.30)`, `triggerCastRecoil('w', 0.40)`. |
| **E — Viral Burst** (`viralCharge`) | `cast_channel` | Dynamic hold (`200 - 1200 ms`, `moveSlow: 0.4`): Growth hunches over ultrabook with both hands drawn inward to `chest` (`armL/armR -1.40 rad`), vibrating at `18 Hz` as charge swells; head snaps up with orange-lime rim cue at `>= 80%` (`1000 ms`). | **`70 ms` charge-peak compression hold** (`scale 0.94`) on release -> explosive dual-arm fling outward (`armL/armR -2.30 rad`) erupting the `182 - 338 px` emerald cresting wave. | Smooth bounce descent into stance (`0.16 s`) while heal-siphon tendrils connect to `chest`. `pulseRim(0x7ee07e, 1.9, 0.48)`, `triggerCastRecoil('e', 0.48)`. |
| **R — Hockey Stick** (`hockeyStick`) | `cast_dash` | Compressed rocket-launch sprinter crouch (`hipsY -0.14 m`, torso `+0.36 rad`), locking aim onto victim's spinning `Tracked` spire (`<= 1400 px`). | **`95 ms` ignition lock-on hold** -> explosive horizontal rocket tuck (`torso pitch +0.54 rad`, arms swept back `+0.95 rad`, `sz: 1.14, sy: 0.90`) blasting down the exponential J-curve rail (`2200 px/s`, wall-phase `<= 200 px`). | High-energy heel-skid brake (`pitch -0.12 rad` rebound + scorch sparks) inside `3000 ms` aerodynamic shield. `pulseRim(0xffad33, 2.0, 0.48)`, `triggerCastRecoil('r', 0.45)`. |

### 5.5 Reactive Combat States
- **`HIT_FLINCH` (`0.10 s` Additive):** Upper torso kicks `-0.14 rad` pitch / `+/- 0.10 rad` roll, head snaps `+0.12 rad` without canceling E hold-charge or stride.
- **CC Overrides (`cc:*` tags, `0.10 s` cross-fade):** Full standard CC overrides (`cc:stun`/`cc:suppress`, `cc:airborne` with `0.12 s` landing squash, `cc:root`, `cc:charm`, `cc:fear`).
- **`RECALL` (`RECALL_MS`):** Drops cleanly into a grounded kneel (`0.00 - 0.25 s`), balances the Metrics Ultrabook across his knee and types furiously on a growth dashboard (`11 Hz` finger taps, `0.25 -> RECALL_MS - 0.60 s`), then snaps the lid half-shut and rises `+0.18 m` under a `uRimIntensity 0.0 -> 1.85` lime-orange upload beam.
- **`STANCE_SWAP`:** Not applicable (`growth` has no stance-swap ability).
- **`DEATH` (`0.65 s`):** Knee buckle (`0.00 - 0.18 s`), smooth slump to floor (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`), ultrabook tips flat beside `hand_r`, and `Mat 2` KPI screen + hockey-stick fin flicker twice (`0.78 -> 0.10 -> 0.55 -> 0.0`) like a sudden battery drain before extinguishing completely.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 `champ-stage3d.js` Showcase Hooks
- **Hero Entrance Drop-In (`0.42 s`):** Drops from `HERO_Y + 0.35 m` (`easeOutBack`), lands cleanly at `t = 0.18 s` with `0.14 s` athletic crouch absorption (`sy: 0.88 -> 1.0`), plinth ring pulse, and `pulseRim(0x5fd35f, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Triggers Growth's rapid `11 Hz` Metrics Ultrabook typing/debugging burst automatically on the turntable.
- **Q / W / E / R Preview Poses (`triggerPose(slot)`):** Plays `cast_thrust` ultrabook loop stab (Q), `cast_thrust` UTM barcode snap (W), `cast_channel` crouched viral wave burst (E), and `cast_dash` rocket-launch tuck (R) with `triggerCastRecoil(slot, 0.32)`.
- **Lock-In Signature Salute (`0.75 s`, `LOCK_ANIM_S = 0.80 s`):** Growth taps one dramatic "SHIP IT" keystroke on his tilted ultrabook, snaps the screen slightly toward the camera with a sharp upward J-curve gesture from `hand_l`, and flares `pulseRim(GOLD_HEX, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion Contract
| Quality Tier | Mesh & Triangle Budget | Materials & Secondary Motion | Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 popped hoodie, crossbody pack, hockey-stick shoulder fin, ultrabook + UTM dart (`874 tris`, `<= 3` draw calls) | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` + 2nd-order `packRig` spring + idle laptop typing fidget | `castShadow = true` (`2048` map) |
| **`med`** | Full LOD0 (`874 tris`, `<= 3` draw calls) | 3-role PBR + IBL + Fresnel rim + 1st-order damped pack spring | `castShadow = true` (`1024` map) |
| **`low` (`lite: true`)** | Simplified LOD1 (`450 tris <= 480`, smartwatch/zipper teeth/fin bracket micro-bolts omitted, pack welded) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled, springs disabled | `castShadow = false` |

- **`setReducedMotion(true)`:** Scales idle breathing/typing fidget amplitude to `0.35x`, disables sling-pack spring overshoot, disables hit-flinch head kick, and disables sprint dust bursts.

### 6.3 5-Point Visual & Technical Verification Checklist
1. **Unlit Black-Fill Silhouette Test (18-Unit Isometric Zoom):** Verify popped startup hoodie collar, forward-tilted slim ultrabook, crossbody sling pack, and asymmetric upward hockey-stick shoulder fin read clearly without color and separate cleanly from `dev` and `closer`.
2. **6-Socket VFX Alignment Audit:** Verify `weapon_tip` drives AA/Q loop splines, `hand_l` fires W UTM barcode dart, `chest` receives Q kill AD-orbs and E heal siphons, and `feet` grounds E viral wave and R rocket afterburners.
3. **Zero Idle Bloom Verification:** Confirm `Mat 2` KPI screen, arrow patch, and orange dart tip (`0.78 < 0.90`, `0.88` max typing pulse) produce zero idle bloom halo under `UnrealBloomPass(threshold: 1.06)`, blooming strictly on active casts (`> 1.15`, peak `2.40` on R).
4. **Zero Per-Frame Heap Allocations & Smooth Blend Gate:** Confirm `0` allocations per frame in `evaluatePose()`, smooth cross-fade (`maxDeltaAngle <= 0.45 rad/frame`), and ground-pinned feet `y in [-0.02, +0.03]`.
5. **Programmer-Office Theme Lock:** Confirm startup zip-hoodie, Metrics Ultrabook, orange UTM tracking-tag dart, and hockey-stick KPI shoulder fin read unmistakably as growth-hacking startup comedy with zero generic box-rig remnants.
