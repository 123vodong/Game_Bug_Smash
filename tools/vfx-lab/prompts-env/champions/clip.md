# 3D Champion Model, PBR Material & Animation Brief — Clip (`clip`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Art Direction:** [`00_MASTER_3D_ART_DIRECTION.md`](../00_MASTER_3D_ART_DIRECTION.md)
- **Silhouette Matrix:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md) (Batch 6, Entry #34)
- **Animation Architecture:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)
- **Companion 5-Beat VFX Brief:** [`clip.md`](../../prompts/clip.md)
- **Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| `id` / `name` / `title` | `clip` / **Clip** / *the Content Creator* |
| `role` / `lane` | `Marksman` / `bot` |
| `attackType` / `atkRange` | `ranged` / `500 px` (`5.0 u` at `S = 0.01`) |
| `colorHex` | `#ff6b35` (`0xff6b35`) |
| `look` (`outfit` / `hat` / `prop`) | `tracksuit` / `headband` / `camera` |
| `look.palette` | `[0xff6b35 (#FF6B35), 0x1b1b1b (#1B1B1B)]` |
| Legacy Rig Replaced | `ProcRig ('P:block', null, null)` (`SIZE_K: [0.95, 0.92]`) -> Sculpted `A5_MARKSMAN` Studio Director Marksman |

### 1.2 Archetype Lock & Isometric Silhouette Read

- **Locked Archetype:** `A5_MARKSMAN` (Precision Ranged / Tech-Gadgeteer)
- **Base Archetype Proportions (`H / ShW / WaistW / HipY / ShY / NeckY`):** `1.98 / 0.92 / 0.58 / 0.86 / 1.56 / 1.74`
- **Final Scale Multiplier `[H, W]`:** `[0.96, 0.94]` (nimble athletic height `~1.37 u` after `CHAMP_SCALE = 0.72`)
- **Isometric Silhouette Read (`FOV 32 deg`, `pitch 55 deg`, `18 u` zoom):** Immediately distinct from every other marksman via a vivid **orange director's headband with trailing tie-ribbons**, black-striped athletic tracksuit, shoulder-braced **4K Cinema Camera Rig with flared matte-box hood** extending far forward along `+Z` (`hand_r`), bold diagonal-striped **Director's Clapperboard** braced in `hand_l`, and a docked miniature **tripod-arm LED Ring-Light Halo** hovering cleanly over the left shoulder (`orbitFocus`, detaches on W).

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)

All 6 sockets resolve deterministically via `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` to preserve 100% alignment with `src/three/fx/skills/clip.js`:

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` (Pre-Scale Rig Space) | VFX Consumer Anchor (`../../prompts/clip.md`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, +0.76, +0.08)` (front center of 4K cinema camera matte-box lens hood) | AA tangerine 35mm sprocket bolt muzzle, Q Cold Open clapperboard wedge, W Ring Light launch |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(+0.48, +1.04, +0.18)` (grip rotated `+PI/2` on X) | Shutter-click recoil, cinema rig side handle |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(-0.48, +0.98, +0.20)` | Clapperboard lower slate brace, E Jump Cut timecode scissor gesture |
| `chest` | `hips -> torso -> chest` | `(0.00, +1.36, +0.08)` | W Ring Light pet deploy origin, E Jump Cut splice core, R `REC` 3D viewfinder cage center |
| `head` | `torso -> headG -> head` | `(0.00, +1.88, +0.02)` | Director headband + R pulsing red tally-light indicator and CC crown |
| `feet` | `this.root` | `(0.00, +0.04, 0.00)` | Ground-pinned idle anchor, passive `step` attack-hop film strips (doubled during R), E origin splice marker |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Plain ES-module Three.js r160 geometry (`src/three/units/proc.js` + `gear.js`) eliminating the legacy `P:block` cube clone. Sub-parts merge per limb into cached 3-group `BufferGeometry` instances.

| Limb / Node | Plain-JS Three.js r160 Primitives & Sculpting Rules | Material Groups | Tri Count (LOD0) |
| --- | --- | :---: | :---: |
| `torso` | Athletic 10-segment `LatheGeometry` blaze-orange tracksuit jacket torso, beveled `ExtrudeGeometry` popped track collar + twin obsidian racing stripes along shoulders, matte-black utility gaffer-tape waist pouch + compact folded tripod-clip pack on rear back | `0, 1` | `184` |
| `head` | Sculpted 10x8 oval `LatheGeometry` head with spiky cropped hair cap + beveled **Orange Director's Headband** wrap (`TorusGeometry` band + trailing dual cloth tie-tails on back spring) | `0` | `132` |
| `armR` + `forearmR` | Tapered `CylinderGeometry(0.09, 0.072, 0.34, 8)` striped tracksuit sleeve + ribbed black cuff + sculpted grip hand braced on cinema cage | `0` | `72` |
| `armL` + `forearmL` | Symmetrical striped sleeve + ribbed cuff + sculpted hand holding director's clapperboard | `0` | `72` |
| `legL` + `legR` | Articulated tapered tracksuit pants (`0.11 -> 0.084` thigh, knee crease, `0.084 -> 0.068` ankle cuff) + lightweight orange-and-black running trainers pinned flat at `y = 0.00` | `0` | `130` |
| `hand_r` Prop (4K Cinema Camera Rig) | Beveled matte-black camera body cage (`ExtrudeGeometry`), top carry handle with glowing red REC tally dome, stepped cylindrical telephoto lens barrel (`CylinderGeometry`), flared trapezoidal **Matte-Box Lens Hood** (`+0.76` tip), side flip-out monitor panel | `0, 1, 2` | `118` |
| `hand_l` Prop (Director's Clapperboard) | Beveled black-and-white studio slate slab (`ExtrudeGeometry`) with articulated diagonal-striped top hinged clap-stick (`clapPivot` animates on Q & E) | `0, 1` | `74` |
| `orbitFocus` (Docked Mini Ring-Light Rig) | Folded collapsible mini tripod stem + beveled glowing circular **LED Ring-Light Halo** (`TorusGeometry(0.16, 0.032, 8, 16)`) docked over left shoulder (hides/launches smoothly when W summon is deployed) | `0, 1, 2` | `96` |
| **Total (LOD0 High/Med)** | **6 articulated limb buckets + cinema rig + clapperboard + docked ring-light** | **3 Mats (`<= 3` DC)** | **`878 tris` (`<= 900`)** |

- **Draw-Call Budget:** `<= 3` draw calls per champion sharing 1 compiled `bs-champ-rim-v1` shader program.
- **Baked Vertical Vertex-AO:** Baked `0.72` beneath track collar, camera matte-box interior, and trainer soles ramping to `1.00` across headband crown and upper shoulder stripes.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Patched with `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`). Idle emissive stays strictly `< 0.90` for zero idle bloom halo under `UnrealBloomPass(threshold: 1.06)`.

| Material Slot | Assigned Surfaces | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive / HDR Rule |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Blaze-orange tracksuit & headband (`#FF6B35`), obsidian stripes & slate body (`#1B1B23`), crisp white clapperboard stripes (`#EEF2F6`), matte rubber lens grip, hair & skin | `#FF6B35`, `#1B1B23`, `#EEF2F6`, `#DEB89A` | `0.83` | `0.00` | `0.35` | `0x000000` idle; carries baked `0.72 - 1.00` vertical vertex-AO gradient. |
| **Mat 1 (`metal`)** | Matte-black anodized cinema rig cage, follow-focus lens rings, folded mini tripod stem, clapperboard hinge rivets (`#505864`, `#AEB8C4`) | `#505864`, `#AEB8C4` | `0.34` | `0.80` | `0.85` | `0x000000` idle; dark anodized specular highlights define the chunky cinema cage and matte-box edges. |
| **Mat 2 (`accent`)** | Camera top red REC tally LED (`#FF3B3B`), side monitor viewfinder, docked mini Ring-Light diffuser halo (`#FFF3C4`) | `#FF3B3B`, `#FFF3C4` | `0.12` | `0.10` | `1.00` | **Idle:** `0.78` (`< 0.90`, zero bloom). **Cast Peaks:** Q `#FFD23F @ 1.75`, W `#FFF6C2 @ 1.65`, E `#FF6B35 @ 1.85`, R (`kitTag: 'live'`) `#FF2938 @ 2.10` sustained pulse (`1.5 Hz`). |

### Reactive Fresnel Rim Tint Map (`uRimColor` / `uRimIntensity`)

| Trigger State | `uRimColor` | Peak `uRimIntensity` | Decay / Behavior |
| --- | :---: | :---: | --- |
| Idle | `0x000000` | `0.00` | Clean silhouette |
| Cursor Hover / Target Lock | `0xff6b35` | `0.45` | Warm tangerine rim |
| Hit Flash (`flashT = 0.14 s`) | `0xffffff` | `1.10` | `0.14 s` additive flash |
| Q — Cold Open | `0xffd23f` | `1.55` | `0.34 s` tungsten snap |
| W — Ring Light | `0xfff6c2` | `1.45` | `0.36 s` warm studio pop |
| E — Jump Cut (Blink / Recast) | `0xff6b35` | `1.70` | `0.30 s` splice-burn edge |
| R — Go Live (`kitTag: 'live'`, `5000 ms`) | `0xff2938` | `2.15` -> `0.60` sustained | Pulses gently at `1.5 Hz` throughout `5000 ms` broadcast window |
| Champ Select Lock-In Salute | `0xf0d58a` (`GOLD_HEX`) | `2.35` | `0.85 s` golden rim surge |

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` — Shoulder-Braced 4K Cinema Camera Rig):**
   - Braced cleanly over the right shoulder/cheek line with a prominent flared trapezoidal **matte-box lens hood**, stepped focus barrel, top carry handle with crimson REC tally bulb, and angled side monitor.
   - `weapon_tip` sits dead-center on the matte-box front aperture (`(0.00, +0.76, +0.08)`), firing tangerine 35mm sprocket bolts and tungsten Q blasts straight downrange.
2. **Off-Hand Tool (`hand_l` — Hinged Director's Clapperboard):**
   - High-contrast black-and-white striped studio slate held upright near the left ribs. Its top striped clap-stick (`clapPivot`) physically opens `48 deg` and snaps shut on **Q (Cold Open)**, **E (Jump Cut)**, and the **Lock-In Salute**.
3. **Shoulder Prop (`orbitFocus` — Docked Mini Ring-Light Halo & Tripod Stem):**
   - Luminous circular LED ring-light docked on a compact articulated shoulder-mount arm (`radius 0.16`, `y = +1.74`), giving Clip a distinctive glowing studio halo even at 18-unit zoom.
4. **Live Kit / Buff Visual State Feedback:**
   - **W Ring Light Deployed (`maxActive: 1`, `6000 ms`):** Shoulder-docked mini Ring-Light scales cleanly to `0` (`0.12 s`) while the world summon is active, then pops back onto the shoulder bracket when the summon expires or dims out.
   - **R Go Live (`kitTag: 'live'`, `5000 ms`):** Camera top REC tally dome flares to `2.10` HDR crimson (`1.5 Hz` blink), side monitor shifts to broadcast red, and passive attack-hop (`step`) leans deeper with double-length stride extension.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` recovery).

### 5.1 Ground-Pinned Idle & Office-Prop Fidget (`A5_MARKSMAN`)
- **Base Idle (`2.3 s` breathing cycle, `sy: +/- 0.016`):** Agile three-quarter marksman framing stance (`torso yaw -0.22 rad`), cinema camera resting across right shoulder-chest line panning smoothly across `+/- 8 deg`, clapperboard braced at left hip, feet strictly pinned at `y = 0.00`, docked mini Ring-Light hovering `+/- 0.03 m`.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.6 s` duration, cancels in `0.08 s`):** **Camera Focus & Ring-Light Inspection** — twists lens focus ring with `hand_l` while docked mini Ring-Light sweeps a tight figure-8 hover loop around shoulder, finishing with a crisp single snap of the clapperboard hinge (`clapPivot`).

### 5.2 Locomotion (`Walk` / `Run` / `Haste Sprint` + Passive `step` Attack-Hop)
- **Walk (`70 - 259 px/s`):** Stride `6.5 + speed * 0.015`, forward lean `0.08 rad`, arm/leg swing `0.45 / 0.50 rad`, CoM bob `0.04 m`, cinema camera stabilized cleanly against stride bob.
- **Run (`260 - 419 px/s`):** Stride `8.5 + speed * 0.016`, forward lean `0.18 rad`, crisp knee lift (`0.72 rad`), torso counter-twist `+/- 0.20 rad`, CoM bob `0.085 m`; headband tie-ribbons trail backward via damped spring.
- **Haste Sprint (`>= 420 px/s`, e.g., R Go Live `+12% MS`):** Stride `12.5 + min(speed, 700) * 0.012`, forward lean `0.30 rad`, `0.04` Z-stretch, subtle boot dust at `feet`.
- **Passive Attack-Hop (`step` event):** Crisp `0.18 s` lateral skate-hop (`hipsY +0.10 m`, `torso roll +/- 0.22 rad` into hop vector, `sz 1.08`), doubled distance during R `kitTag: 'live'`.

### 5.3 Basic Attack (`RANGED_RIFLE_SNAP`, `0.26 - 0.34 s` Scaled by AS)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `25 ms` sync):** `triggerCastRecoil(sid, 'atk', 0.30)`; tight two-hand shoulder brace along `+Z` sighting down the matte-box lens.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, bolt at `p = 0.36`):** Crisp axial kickback (`-0.14 m` camera recoil + `0.16 rad` upward muzzle climb) firing the tangerine sprocket bolt while lower body stays free to move or enter passive `step` hop.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`):** Rapid re-sight settle back onto aim line.

### 5.4 Per-Slot Q / W / E / R Cast Archetype & 5-Beat VFX Sync (`../../prompts/clip.md`)

| Slot | Skill Name | Cast Archetype | Beat 1 -> Beat 2 (Anticipation / Telegraph) | Beat 3 (Pre-Impact Hold + Climax) | Beat 4 -> Beat 5 (Payload / Recovery) | Rim & Recoil Hooks |
| :---: | --- | :---: | --- | --- | --- | --- |
| **Q** | Cold Open | `cast_thrust` | `0 -> 45 ms` brings `hand_l` clapperboard in front of camera matte-box, opening `clapPivot` `48 deg` while coiling `-0.40 rad` | `45 ms` slate clap shut (`clapPivot -> 0 deg`) synchronized to violent `+Z` camera thrust (`armR -1.65 rad`, `prop pz +0.26`) firing tungsten bolt | Braced recoil stance absorbing muzzle wedge; `0.14 s` settle | `pulseRim(0xffd23f, 1.55, 0.34)`, `triggerCastRecoil('q', 0.42)` |
| **W** | Ring Light | `cast_slam` | `0 -> 50 ms` unhooks shoulder mini Ring-Light with `hand_l` overhead (`armL -2.3 rad`) aiming toward target `(x, y)` | `50 ms` studio-bulb dip, then crisp forward lob/plant thrust (`hipsY -0.08 m`) dispatching levitating halo to `600 px` | Shoulder dock hides smoothly while summon persists (`6000 ms`); `0.16 s` return to camera brace | `pulseRim(0xfff6c2, 1.45, 0.36)`, `triggerCastRecoil('w', 0.38)` |
| **E** | Jump Cut | `cast_dash` | `0 -> 45 ms` compressed sprinter crouch (`hipsY -0.12`), crosses `hand_l` clapperboard & `hand_r` camera in diagonal splice scissor | `45 ms` tape-splice dip -> 1-frame teleport pop into arrival crouch (`torso +0.44 rad`, `sz 1.10`) at `(x1, y1)` | Sharp heel-skid brake (`-0.10 rad` rebound); repeats cleanly in reverse on free `3000 ms` recast | `pulseRim(0xff6b35, 1.70, 0.30)`, `triggerCastRecoil('e', 0.38)` |
| **R** | Go Live | `cast_channel` | `0 -> 85 ms` draws camera and clapperboard inward to `chest` (`armL/armR -1.4 rad`), head tilts slightly up during `3-2-1` countdown | `85 ms` countdown implosion (`scale 0.93`), then explosive dual-arm flare outward as red REC tally locks bright (`2.10` HDR) | High-tempo combat broadcast stance for `5000 ms` (`+60% AS`, `2x` hop trails); `0.18 s` exit settle | `pulseRim(0xff2938, 2.15, 0.55)`, `triggerCastRecoil('r', 0.55)` |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `DEATH`)
- **Hit-Flinch (`0.10 s` additive):** `torso.rotation.x -0.14 rad`, alternating roll `+/- 0.10 rad`, `headG.rotation.x +0.12 rad`.
- **CC Overrides (`0.10 s` cross-fade):** Standard `06_CHARACTER_ANIMATIONS.md` poses for `cc:stun`/`cc:suppress`, `cc:airborne`, `cc:root`, `cc:charm`, and `cc:fear`.
- **Recall (`RECALL_MS`):** Drops into a low director's crouch (`0.25 s`), sets cinema rig on knee to scrub playback clips on the flip-out monitor while hovering the mini Ring-Light overhead during the office-break loop, then rises `+0.18 m` during final `0.60 s` upload ramp (`uRimIntensity -> 1.85`) before `0.08 s` vanish.
- **Death Collapse (`0.65 s`):** `0.00 -> 0.18 s` buckle; `0.18 -> 0.50 s` slump (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce); `0.50 -> 0.65 s` cinema rig and clapperboard drop beside hands, docked Ring-Light and REC tally LED flicker out (`0.8 -> 0.1 -> 0.6 -> 0.0`, `uRimIntensity = 0.0`).

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select Showcase (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` scaled `0.72` (`easeOutBack`), lands on plinth at `t = 0.18 s` (`sy: 0.88 -> 1.0`), plinth pulse, and `pulseRim(0xff6b35, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Plays the lens-focus check, figure-8 mini Ring-Light loop, and crisp clapperboard snap automatically when idle.
- **Q / W / E / R Skill Previews:** `triggerPose('q'|'w'|'e'|'r')` plays `cast_thrust` (with live `clapPivot` snap), `cast_slam`, `cast_dash`, and `cast_channel` with `#FF6B35` rim flash.
- **Lock-In Signature Salute (`0.75 s`):** Clip raises the black-and-white clapperboard in front of the 4K matte-box, snaps `clapPivot` shut with an emphatic "ACTION!" nod, and swings the camera lens straight at the viewer while the REC tally pulses bright gold-red, synced to `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion
| Quality Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`878 tris`), 4K matte-box rig, hinged clapperboard, docked mini Ring-Light, headband ties | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Hovering Ring-Light + 2nd-order headband ties + fidgets + `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`878 tris`) | 3-role PBR + IBL + Fresnel rim | 1st-order headband damp + `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`456 tris` `<= 480`: gaffer waist pouch, headband ties, side monitor, tripod stem bolts omitted; 6-seg lens & limbs) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim off | Rigidly parented Ring-Light (springs off), `castShadow = false` |

- **`setReducedMotion(true)`:** Clamps idle camera pan, Ring-Light hover bob, and fidget amplitude to `0.35x`, disables headband spring overshoot, disables hit-flinch head kick, and disables sprint dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
1. **Unlit Black-Fill Isometric Silhouette Test (`18 u` zoom, `55 deg` pitch):** Pure black fill confirms chunky forward cinema camera matte-box + off-hand clapperboard + glowing shoulder Ring-Light halo read unmistakably distinct from `tester`, `appdev`, `cache`, and `viral`.
2. **6-Socket Phase 1 VFX Alignment:** Trigger `AA` (+ passive `step`), `Q`, `W` (including second-cast replacement), `E` (blink + recast), and `R` (`2x` hop trails) in VFX Practice Ground and verify zero drift across all 6 sockets.
3. **Zero Idle Bloom Gate:** Confirm `Mat 2` (`0.78` idle emissive `< 0.90`) produces zero white bloom halo under `UnrealBloomPass(threshold: 1.06)`, blooming strictly during `Q/W/E/R` climaxes.
4. **Zero Per-Frame Allocations & Ground Pin:** Confirm `0` allocations in `evaluatePose()` / `update()`, `<= 3` draw calls, and running trainers stay pinned within `y in [-0.02, +0.03]`.
5. **Programmer-Office Theme Lock:** Confirm orange director's tracksuit, 4K cinema matte-box camera, hinged clapperboard, and mini Ring-Light rig read unmistakably as a tech-company Content Creator with zero fantasy artifacts.
