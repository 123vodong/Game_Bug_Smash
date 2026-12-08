# 3D Champion Model, PBR Material & Animation Brief — Viral (`viral`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Art Direction:** [`00_MASTER_3D_ART_DIRECTION.md`](../00_MASTER_3D_ART_DIRECTION.md)
- **Silhouette Matrix:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md) (Batch 6, Entry #33)
- **Animation Architecture:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)
- **Companion 5-Beat VFX Brief:** [`viral.md`](../../prompts/viral.md)
- **Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| `id` / `name` / `title` | `viral` / **Viral** / *the Social Media Manager* |
| `role` / `lane` | `Mage` / `mid` |
| `attackType` / `atkRange` | `ranged` / `460 px` (`4.6 u` at `S = 0.01`) |
| `colorHex` | `#ff4f8b` (`0xff4f8b`) |
| `look` (`outfit` / `hat` / `prop`) | `hoodie` / `headset` / `phone` |
| `look.palette` | `[0xff4f8b (#FF4F8B), 0x1b1b2a (#1B1B2A)]` |
| Legacy Rig Replaced | `ProcRig ('P:round', null, null)` (`SIZE_K: [0.98, 0.95]`) -> Sculpted `A5_MARKSMAN` Live-Stream Caster |

### 1.2 Archetype Lock & Isometric Silhouette Read

- **Locked Archetype:** `A5_MARKSMAN` (Precision Ranged / Tech-Gadgeteer)
- **Base Archetype Proportions (`H / ShW / WaistW / HipY / ShY / NeckY`):** `1.98 / 0.92 / 0.58 / 0.86 / 1.56 / 1.74`
- **Final Scale Multiplier `[H, W]`:** `[0.98, 0.96]` (compact dynamic height `~1.40 u` after `CHAMP_SCALE = 0.72`)
- **Isometric Silhouette Read (`FOV 32 deg`, `pitch 55 deg`, `18 u` zoom):** Immediately legible from overhead via sculpted **neon-pink cat-ear streamer headset with curved studio boom stream-mic**, cropped dark streetwear hoodie with angled neon hem, long forward-extending **telescopic selfie-stick gimbal smartphone** in `hand_r`, compact **megaphone-flash / pocket ring-light emitter** in `hand_l`, and a hovering miniature **neon `#` octothorpe badge** over the left shoulder (`orbitFocus`).

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)

All 6 sockets resolve deterministically via `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` to preserve 100% alignment with `src/three/fx/skills/viral.js`:

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` (Pre-Scale Rig Space) | VFX Consumer Anchor (`../../prompts/viral.md`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, +0.78, +0.06)` (top gimbal smartphone lens & flash emitter) | AA like-heart shard flick, Q Hot Take flame-draft charging core, W Hashtag laser tag |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(+0.48, +0.98, +0.18)` (grip rotated `+PI/2` on X) | Beat 1 thumb-post flick, `triggerCastRecoil` impulse |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(-0.48, +0.96, +0.18)` | Q two-hand spicy-draft typing gesture, E Clickbait spotlight megaphone cone |
| `chest` | `hips -> torso -> chest` | `(0.00, +1.38, +0.08)` | R Going Viral offline dissolve/re-materialization core |
| `head` | `torso -> headG -> head` | `(0.00, +1.90, +0.04)` | Cat-ear headset & stream-mic cone, E megaphone flash, CC indicator crown |
| `feet` | `this.root` | `(0.00, +0.04, 0.00)` | Ground-pinned idle anchor, E Clickbait cone floor seam, R pink glitch-rain landing pad |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Plain ES-module Three.js r160 geometry (`src/three/units/proc.js` + `gear.js`) eliminating the legacy `P:round` sphere clone. Sub-parts merge per limb into cached 3-group `BufferGeometry` instances.

| Limb / Node | Plain-JS Three.js r160 Primitives & Sculpting Rules | Material Groups | Tri Count (LOD0) |
| --- | --- | :---: | :---: |
| `torso` | Streamlined 10-segment `LatheGeometry` cropped dark streetwear hoodie torso, beveled `ExtrudeGeometry` draped hood collar resting behind neck, contrasting neon-pink drawstring tabs & diagonal tech-strap across chest, fitted dark undersleeve waist | `0, 1, 2` | `188` |
| `head` | Sculpted 10x8 oval `LatheGeometry` head with sleek asymmetrical hair bob + oversized **Streamer Cat-Ear Headset** (`TorusGeometry` headband arch + twin sculpted cylindrical earcups with glowing rings + twin beveled triangular cat-ear housings + curved studio boom **stream-mic** with foam windscreen) | `0, 1, 2` | `174` |
| `armR` + `forearmR` | Tapered `CylinderGeometry(0.088, 0.072, 0.34, 8)` streetwear hoodie sleeve with puffed neon-pink rib cuff + articulated wrist/hand | `0` | `72` |
| `armL` + `forearmL` | Symmetrical hoodie sleeve + neon cuff + articulated hand holding megaphone/flash disc | `0` | `72` |
| `legL` + `legR` | Articulated slim joggers (`0.11 -> 0.082` thigh, knee joint, `0.082 -> 0.068` tapered ankle) + chunky beveled streetwear high-top sneakers flat at `y = 0.00` | `0, 2` | `134` |
| `hand_r` Prop (Selfie-Stick Gimbal Smartphone) | Telescopic anodized rose-chrome monopod pole (`CylinderGeometry`, length `0.56`), 2-axis mini gimbal yoke, beveled vertical smartphone slab (`ExtrudeGeometry`) with glowing live-stream OLED screen (`+0.78` distal tip) | `0, 1, 2` | `92` |
| `hand_l` Prop (Mini Stream Megaphone / Flash Disc) | Compact flared studio megaphone-ring flash emitter (`LatheGeometry` acoustic horn + glowing front LED ring bezel) used for E Clickbait projection | `0, 1, 2` | `68` |
| `orbitFocus` (Floating `#` Neon Badge) | Four interlocking miniature beveled 3D bars forming a crisp `#` octothorpe (`ExtrudeGeometry`) orbiting smoothly above left shoulder (`radius 0.24`, `y = +1.76`) | `0, 2` | `64` |
| **Total (LOD0 High/Med)** | **6 articulated limb buckets + `orbitFocus` `#` badge + dual stream props** | **3 Mats (`<= 3` DC)** | **`864 tris` (`<= 900`)** |

- **Draw-Call Budget:** `<= 3` draw calls per champion sharing 1 compiled `bs-champ-rim-v1` shader program.
- **Baked Vertical Vertex-AO:** Baked `0.72` inside hood collar, beneath cropped jacket hem, and sneaker soles ramping to `1.00` across headset cat-ears and shoulder line.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Patched with `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`). Idle emissive stays strictly `< 0.90` for zero idle bloom halo under `UnrealBloomPass(threshold: 1.06)`.

| Material Slot | Assigned Surfaces | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive / HDR Rule |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Charcoal streetwear hoodie & joggers (`#1B1B2A`), neon-pink trim & cuffs (`#FF4F8B`), matte foam mic windscreen, sneaker uppers, hair & skin | `#1B1B2A`, `#FF4F8B`, `#E2BEA2` | `0.84` | `0.00` | `0.35` | `0x000000` idle; carries baked `0.72 - 1.00` vertical vertex-AO gradient. |
| **Mat 1 (`metal`)** | Anodized rose-chrome telescopic gimbal pole & yoke (`#D8B4C8`), headset sliding band, smartphone side bezel, megaphone clip | `#D8B4C8`, `#AEB8C4` | `0.30` | `0.84` | `0.85` | `0x000000` idle; bright rose-chrome specular glint separates the long forward gimbal vector. |
| **Mat 2 (`accent`)** | Smartphone live-stream OLED screen, headset cat-ear & earcup LED rings, floating `#` badge core (`#FF4F8B`), pocket megaphone flash ring | `#FF4F8B` (idle) / `#FF7B54` (Q) / `#FF9F67` (E) / `#FFFFFF` (R) | `0.12` | `0.10` | `1.00` | **Idle:** `0.82` (`< 0.90`, zero bloom). **Cast Peaks:** Q hold ramp `0.90 -> 1.95` `#FF7B54`, W `#FF4B83 @ 1.75`, E `#FF9F67 @ 1.85`, R `#FFFFFF @ 2.20`. |

### Reactive Fresnel Rim Tint Map (`uRimColor` / `uRimIntensity`)

| Trigger State | `uRimColor` | Peak `uRimIntensity` | Decay / Behavior |
| --- | :---: | :---: | --- |
| Idle | `0x000000` | `0.00` | Clean crisp silhouette |
| Cursor Hover / Target Lock | `0xff4f8b` | `0.45` | Subtle magenta hover rim |
| Hit Flash (`flashT = 0.14 s`) | `0xffffff` | `1.10` | `0.14 s` additive flash |
| Q — Hot Take (Hold -> Release) | `0xff7b54` | `0.90 -> 1.80` | Scales with `200 - 1300 ms` hold, bursts on release |
| W — Hashtag | `0xff4b83` | `1.55` | `0.32 s` sharp neon click |
| E — Clickbait | `0xff9f67` | `1.70` | `0.38 s` studio-flash flare |
| R — Going Viral (Launch & Re-Materialize) | `0xff4b83` | `2.20` | Spikes on dissolve (`90 ms`) and glitch-rain exit (`ricochetEnd`) |
| Champ Select Lock-In Salute | `0xf0d58a` (`GOLD_HEX`) | `2.35` | `0.85 s` golden rim surge |

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` — Telescopic Selfie-Stick Gimbal Smartphone):**
   - Extends `0.78` rig units forward past the torso profile (`A5_MARKSMAN` long forward vector) with a rose-chrome monopod, 2-axis stabilizer hinge, and upright neon-lit smartphone displaying live chat/heart streams.
   - `weapon_tip` anchors precisely at the top smartphone camera/flash bezel (`(0.00, +0.78, +0.06)`).
2. **Off-Hand Tool (`hand_l` — Mini Stream Megaphone / Pocket Ring-Light Flash):**
   - Compact flared studio megaphone horn ringed by a luminous pink-coral LED halo. Raises toward the headset mic during **E (Clickbait)** to project the `70 deg` thumbnail-spotlight charm cone and flares during **Q (Hot Take)** typing charges.
3. **Headgear & Shoulder Anchor (Streamer Cat-Ear Headset + Floating `#` Badge):**
   - High-readability cat-ear headset with curved boom stream-mic breaks up the head contour instantly from 55-deg top-down view.
   - Floating 3D `#` octothorpe badge (`orbitFocus`) orbits smoothly behind the left shoulder (`1.2 rad/s`, `+/- 0.04 m` vertical bob).
4. **Live Kit / Buff Visual State Feedback:**
   - **Q Hot Take Hold (`200 - 1300 ms`):** Gimbal pole tilts back slightly as `orbitFocus` `#` badge accelerates spin (`1.2 -> 6.0 rad/s`) and shifts color `#FF4F8B -> #FF7B54` (`0.90 -> 1.95`) at `50%` and `90%` bounce thresholds.
   - **R Going Viral Offline (`untarget` up to `2200 ms`):** Character mesh scales vertically to `0` (`0.06 s` glitch-compress) at the end of the `90 ms` "POST" silence while the 120-arrow swarm executes hops, then pops back in with pink glitch-rain on `ricochetEnd`.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` recovery).

### 5.1 Ground-Pinned Idle & Office-Prop Fidget (`A5_MARKSMAN`)
- **Base Idle (`2.3 s` breathing cycle, `sy: +/- 0.016`):** Three-quarter sideways streaming stance (`torso yaw -0.22 rad`), selfie-stick gimbal held angled forward across chest line, feet strictly pinned at `y = 0.00`, subtle headset tilt `+/- 5 deg`, floating `#` badge orbiting steadily.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration, cancels in `0.08 s`):** **Checking Live Feed / Smartphone Tap** — snaps `hand_r` gimbal smartphone up to eye-line, double-taps screen with `hand_l`, tilts head with a quick amused nod as the screen LED blinks (`0.82 -> 0.89`, zero idle bloom) and `#` badge flips `90 deg`.

### 5.2 Locomotion (`Walk` / `Run` / `Haste Sprint`)
- **Walk (`70 - 259 px/s`):** Stride `6.5 + speed * 0.015`, forward lean `0.08 rad`, arm/leg swing `0.45 / 0.50 rad`, CoM bob `0.04 m`; keeps selfie-stick stabilized horizontally while walking.
- **Run (`260 - 419 px/s`):** Stride `8.5 + speed * 0.016`, lean `0.18 rad`, articulated knee lift (`0.72 rad`), torso counter-twist `+/- 0.20 rad`, CoM bob `0.085 m`; `#` badge trails behind shoulder via damped spring.
- **Haste Sprint (`>= 420 px/s`):** Stride `12.5 + min(speed, 700) * 0.012`, lean `0.30 rad`, `0.04` Z-stretch, subtle boot dust puffs at `feet` (`high`/`med`), hoodie drawstring tabs trail back (`clamp +/- 0.65 rad`).

### 5.3 Basic Attack (`RANGED_WAND_CAST`, `0.28 - 0.36 s` Scaled by AS)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `30 ms` sync):** `triggerCastRecoil(sid, 'atk', 0.35)`; crisp wrist draw-back on `hand_r` selfie-stick while `hand_l` lifts symmetrically in counter-balance.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, projectile at `p = 0.36`):** Conductor wrist-flick snaps smartphone forward along `+Z`, kicking subtle `-0.12 m` axial recoil while `orbitFocus` `#` badge pulses forward to launch the like-heart shard flock; lower body continues walking uninterrupted.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`):** Smooth settle back into three-quarter aim stance.

### 5.4 Per-Slot Q / W / E / R Cast Archetype & 5-Beat VFX Sync (`../../prompts/viral.md`)

| Slot | Skill Name | Cast Archetype | Beat 1 -> Beat 2 (Anticipation / Telegraph) | Beat 3 (Pre-Impact Hold + Climax) | Beat 4 -> Beat 5 (Payload / Recovery) | Rim & Recoil Hooks |
| :---: | --- | :---: | --- | --- | --- | --- |
| **Q** | Hot Take | `cast_channel` -> `cast_thrust` | `200 - 1300 ms` hold (`moveSlow 0.5`): both hands type furiously at `chest` (`18 Hz` charge vibration) as gimbal aims down elongating `546 - 1014 px` corridor | `70 ms` spicy-draft release dip (`scale 0.94`), then explosive `cast_thrust` forward snap (`armR -1.65 rad`, `prop pz +0.28`) launching flame wave | Extended follow-through watching up to 2 repost bounces; `0.15 s` draw-back settle | `pulseRim(0xff7b54, 1.8, 0.38)`, `triggerCastRecoil('q', 0.45)` |
| **W** | Hashtag | `cast_thrust` | `0 -> 50 ms` instant finger-snap over smartphone (`-0.38 rad` shoulder coil) | `50 ms` tag-stamp click extension (`armR -1.60 rad`), `#` badge flashes bright white-magenta | Crisp recoil settle (`0.14 s`) as rigid `#` cage locks on target | `pulseRim(0xff4b83, 1.55, 0.32)`, `triggerCastRecoil('w', 0.38)` |
| **E** | Clickbait | `cast_sweep` | `0 -> 140 ms` full wind-up twist (`-1.20 rad` yaw), raises `hand_l` megaphone-flash and `hand_r` gimbal framing `70 deg` cone | `60 ms` thumbnail flash-charge lock (`[140..200 ms]` `holdDip`), then rapid `120 deg` torso whip sweeping spotlight wedge at exact `t = 200 ms` | Follow-through dramatic pose holding megaphone open while foes are charmed; `0.16 s` counter-twist settle | `pulseRim(0xff9f67, 1.70, 0.38)`, `triggerCastRecoil('e', 0.42)` |
| **R** | Going Viral | `cast_channel` | `0 -> 60 ms` both hands draw to `chest` tapping holographic "POST" button above `weapon_tip` | `90 ms` "POST" click silence (`[60..150 ms]` `holdDip`, `scale 0.92`), then dual-arm fling outward as mesh glitch-compresses offline into 120-arrow swarm | Offline/hidden during up to `5` hops (`2200 ms` max); pops back with poised landing flourish on `ricochetEnd` | `pulseRim(0xff4b83, 2.20, 0.55)`, `triggerCastRecoil('r', 0.60)` |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `DEATH`)
- **Hit-Flinch (`0.10 s` additive):** `torso.rotation.x -0.14 rad`, alternating roll `+/- 0.10 rad`, `headG.rotation.x +0.12 rad`.
- **CC Overrides (`0.10 s` cross-fade):** Standard `06_CHARACTER_ANIMATIONS.md` poses for `cc:stun`/`cc:suppress`, `cc:airborne`, `cc:root`, `cc:charm`, and `cc:fear`.
- **Recall (`RECALL_MS`):** Drops into a casual one-knee vlog crouch (`0.25 s`), holds the selfie-stick gimbal out at arm's length posing and double-tapping live comments during the office-break loop, then stands/levitates `+0.18 m` during final `0.60 s` upload ramp (`uRimIntensity -> 1.85`) before `0.08 s` vanish.
- **Death Collapse (`0.65 s`):** `0.00 -> 0.18 s` buckle; `0.18 -> 0.50 s` slump (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce); `0.50 -> 0.65 s` gimbal pole clatters flat, floating `#` badge drops and fades, and `Mat 2` OLED screen & headset LEDs flicker offline (`0.8 -> 0.1 -> 0.6 -> 0.0`, `uRimIntensity = 0.0`).

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select Showcase (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` scaled `0.72` (`easeOutBack`), lands on hexagonal plinth at `t = 0.18 s` (`sy: 0.88 -> 1.0`), plinth ring pulse, and `pulseRim(0xff4f8b, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Triggers smartphone feed check + `#` badge flip automatically when `!dragging && lockT <= 0`.
- **Q / W / E / R Skill Previews:** `triggerPose('q'|'w'|'e'|'r')` plays `cast_channel -> cast_thrust`, `cast_thrust`, `cast_sweep`, and `cast_channel` with `#FF4F8B` rim pulse.
- **Lock-In Signature Salute (`0.75 s`):** Viral extends the selfie-stick gimbal high at a `35 deg` selfie angle, flashes a bright double-tap wink with `hand_l` megaphone disc while the floating `#` badge spins `360 deg`, synced to `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion
| Quality Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`864 tris`), cat-ear headset + boom mic, rose-chrome gimbal, megaphone, `#` badge | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Orbiting `#` badge + 2nd-order spring + fidgets + `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`864 tris`) | 3-role PBR + IBL + Fresnel rim | 1st-order spring damp + `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`442 tris` `<= 480`: drawstring tabs, boom mic windscreen, gimbal yoke micro-bolts omitted; 6-seg limbs) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim off | Rigidly parented `#` badge (springs off), `castShadow = false` |

- **`setReducedMotion(true)`:** Clamps idle sway, `#` badge orbit bob, and fidget amplitude to `0.35x`, disables spring overshoot, disables hit-flinch head kick, and disables sprint dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
1. **Unlit Black-Fill Isometric Silhouette Test (`18 u` zoom, `55 deg` pitch):** Pure black fill confirms cat-ear streamer headset + long forward selfie-stick gimbal + floating `#` shoulder badge read cleanly distinct from `tester`, `appdev`, `cache`, and `clip`.
2. **6-Socket Phase 1 VFX Alignment:** Trigger `AA`, `Q` (quick + full `1300 ms` 2-bounce), `W`, `E`, and `R` (5-hop offline swarm) in VFX Practice Ground and verify zero socket drift.
3. **Zero Idle Bloom Gate:** Confirm `Mat 2` (`0.82` idle emissive `< 0.90`) produces zero white bloom halo under `UnrealBloomPass(threshold: 1.06)`, blooming only during active casts.
4. **Zero Per-Frame Allocations & Ground Pin:** Confirm `0` allocations in `evaluatePose()` / `update()`, `<= 3` draw calls, and sneakers stay pinned within `y in [-0.02, +0.03]`.
5. **Programmer-Office Theme Lock:** Confirm streamer headset + boom mic, selfie-stick smartphone, mini megaphone flash, and floating `#` badge read unmistakably as a tech-company Social Media Manager with zero fantasy shapes.
