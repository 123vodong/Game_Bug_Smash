# 3D Champion Model, PBR Material & Animation Brief — EM (`em`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Art Direction:** [`00_MASTER_3D_ART_DIRECTION.md`](../00_MASTER_3D_ART_DIRECTION.md)
- **Silhouette Matrix:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md) (Batch 6, Entry #31)
- **Animation Architecture:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)
- **Companion 5-Beat VFX Brief:** [`em.md`](../../prompts/em.md)
- **Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| `id` / `name` / `title` | `em` / **EM** / *the Engineering Manager* |
| `role` / `lane` | `Warden` / `top` |
| `attackType` / `atkRange` | `melee` / `125 px` (`1.25 u` at `S = 0.01`) |
| `colorHex` | `#4a7bd0` (`0x4a7bd0`) |
| `look` (`outfit` / `hat` / `prop`) | `blazer` / `none` / `laptop` |
| `look.palette` | `[0x4a7bd0 (#4A7BD0), 0xe8e8e8 (#E8E8E8)]` |
| Legacy Rig Replaced | `ProcRig ('P:tall', null, null)` (`SIZE_K: [1.1, 1.0]`) -> Sculpted `A2_STRIKER` Executive Warden |

### 1.2 Archetype Lock & Isometric Silhouette Read

- **Locked Archetype:** `A2_STRIKER` (Agile Fighter / Executive Warden)
- **Base Archetype Proportions (`H / ShW / WaistW / HipY / ShY / NeckY`):** `2.02 / 1.06 / 0.62 / 0.84 / 1.60 / 1.78`
- **Final Scale Multiplier `[H, W]`:** `[1.10, 1.04]` (world height `~1.60 u` after `CHAMP_SCALE = 0.72`, tallest and broadest of the `A2_STRIKER` roster)
- **Isometric Silhouette Read (`FOV 32 deg`, `pitch 55 deg`, `18 u` zoom):** Instantly readable by tall structured cobalt-blue tailored blazer shoulders with beveled notched lapels, crisp white V-collar shirt contrast, heavy angled brushed-silver **Executive Ultrabook** held ready to slam in `hand_r`, and an illuminated **Whiteboard Clipboard / 1-on-1 Calendar Tablet** braced on `hand_l`. Zero box-clone contour; distinguishes cleanly from `dev` (no hoodie/headset) and `closer` (broader blazer shoulders + dual-slate executive loadout).

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)

All 6 sockets resolve deterministically via `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` to maintain 100% alignment with `src/three/fx/skills/em.js`:

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` (Pre-Scale Rig Space) | VFX Consumer Anchor (`../../prompts/em.md`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, +0.62, +0.08)` (outer silver corner of clamshell ultrabook / dry-erase edge) | AA whiteboard-marker baton sweep arc, Q Action Item Jira-card launch, E Performance Review rubric rail origin |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(+0.56, +1.02, +0.16)` (grip rotated `+PI/2` on X) | Beat 1 slam/toss anticipation core, `triggerCastRecoil` impulse |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(-0.56, +1.00, +0.18)` | E dual-hand clipboard rubric framing, R frosted-door lock gesture |
| `chest` | `hips -> torso -> chest` | `(0.00, +1.42, +0.10)` | W Pep Talk acoustic crest epicenter, R self-buff aura core |
| `head` | `torso -> headG -> head` | `(0.00, +1.96, +0.02)` | CC indicator crown, R "DO NOT DISTURB" authority glint |
| `feet` | `this.root` | `(0.00, +0.04, 0.00)` | Ground-pinned idle contact, E evaluation rail seam, R `340 px` frosted-glass cylinder base |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

All geometry is built in plain ES-module Three.js r160 (`src/three/units/proc.js` + `gear.js`) using chamfered extrusions, lathed profiles, and tapered limbs with zero un-beveled cubes. Sub-parts merge into per-limb multi-group `BufferGeometry` (`[matteGeo, metalGeo, accentGeo]`) cached once for `em`.

| Limb / Node | Plain-JS Three.js r160 Primitives & Sculpting Rules | Material Groups | Tri Count (LOD0) |
| --- | --- | :---: | :---: |
| `torso` | 10-segment athletic V-taper `LatheGeometry` cobalt blazer core, beveled `ExtrudeGeometry` structured shoulder pads + notched lapels, recessed crisp white shirt V-plastron + slate silk tie wedge, chamfered leather belt with brushed-silver buckle, rear center blazer vent flap, gold leadership lapel pin (`CylinderGeometry` + bevel) | `0, 1, 2` | `216` |
| `head` | Sculpted 10x8 oval `LatheGeometry` head with contoured jawline (zero raw sphere), swept-back executive coiffure cap (`ExtrudeGeometry` layered locks with side part), subtle brow ridge & ear tabs | `0` | `132` |
| `armR` + `forearmR` | Tapered `CylinderGeometry(0.11, 0.085, 0.36, 8)` upper blazer sleeve + rolled-cuff tapered forearm (`0.085 -> 0.072`), crisp white shirt cuff ring, beveled sculpted grip hand | `0, 1` | `84` |
| `armL` + `forearmL` | Symmetrical tapered cobalt blazer sleeve + forearm (`8`-sided), silver wristwatch band at wrist, beveled gripping palm cradling off-hand tablet | `0, 1` | `84` |
| `legL` + `legR` | Articulated two-segment tailored slate trousers: tapered thigh (`0.13 -> 0.10`, 8-seg) + knee cap bridge + tapered shin (`0.10 -> 0.082`) + beveled executive derby dress shoes with flat `y = 0.00` sole plane | `0` | `144` |
| `hand_r` Prop (Executive Ultrabook) | Beveled `ExtrudeGeometry` 15-inch silver aluminum deck + 110-deg angled hinged lid (`0.025` chamfer), recessed glowing sky-blue checklist/IDE display plane, subtle hinge cylinder | `0, 1, 2` | `96` |
| `hand_l` Prop (Whiteboard Clipboard Tablet) | Beveled slate-blue executive clipboard frame (`ExtrudeGeometry`), brushed steel top spring clip, glowing translucent 1-on-1 calendar/rubric glass face, clipped dry-erase marker cylinder | `0, 1, 2` | `82` |
| `tieVent` (Secondary Spring Node) | Articulated blazer rear hem & tie tip micro-pivot driven by 2nd-order spring (`omega = 14`, `zeta = 0.72`, clamped `+/- 0.35 rad`) | `0` | `28` |
| **Total (LOD0 High/Med)** | **6 articulated limb buckets + 2 prop nodes sharing 3 pooled PBR materials** | **3 Mats (`<= 3` DC)** | **`866 tris` (`<= 900`)** |

- **Draw-Call Budget:** `<= 3` draw calls per champion (1 merged multi-group body/limb batch or max 3 pooled material buckets using shared `bs-champ-rim-v1` shader program).
- **Baked Vertical Vertex-AO:** Computed during geometry construction (`0.72` at trouser cuffs, lapel undersides, and underarms ramping smoothly to `1.00` at blazer shoulders and hair crown) so bevels read cleanly even with shadows disabled on `low`.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

All three materials are patched via `patchChampRim(mat, this._rimUniforms)` (`customProgramCacheKey = () => 'bs-champ-rim-v1'`, Fresnel exponent `2.6`). Idle emissive remains strictly `< 0.90` to guarantee zero bloom halo under `UnrealBloomPass(threshold: 1.06)`.

| Material Slot | Assigned Surfaces | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive / HDR Rule |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Cobalt executive blazer (`#4A7BD0`), crisp white dress shirt (`#E8EDF5`), slate slacks (`#242C38`), warm skin tone, dark swept hair (`#222834`), charcoal leather dress shoes | `#4A7BD0`, `#E8EDF5`, `#242C38`, `#E0B89A` | `0.82` | `0.00` | `0.35` | `0x000000` idle; carries baked `0.72 - 1.00` vertical vertex-AO gradient. |
| **Mat 1 (`metal`)** | Brushed silver ultrabook unibody (`#CFD8DC`), clipboard spring clip, belt buckle, wristwatch bezel, gold leadership lapel pin (`#E0B84C`) | `#CFD8DC`, `#E0B84C` | `0.32` | `0.82` | `0.85` | `0x000000` idle; crisp specular edge highlights under 55-deg directional key light. |
| **Mat 2 (`accent`)** | Ultrabook checklist screen, 1-on-1 calendar tablet glass (`#7EC8FF`), dry-erase marker cap ring, status LED on ultrabook lid | `#7EC8FF` (idle) / `#F5D442` (Q/E flare) / `#FFFFFF` (R peak) | `0.14` | `0.10` | `1.00` | **Idle:** `0.70` (`< 0.90`, zero bloom). **Cast Peaks:** Q `#F5D442 @ 1.60`, W `#6FA8FF @ 1.55`, E hold ramp `0.85 -> 1.95`, R `#FFFFFF @ 2.15`. |

### Reactive Fresnel Rim Tint Map (`uRimColor` / `uRimIntensity`)

| Trigger State | `uRimColor` | Peak `uRimIntensity` | Decay / Behavior |
| --- | :---: | :---: | --- |
| Idle | `0x000000` | `0.00` | Clean unwashed silhouette |
| Cursor Hover / Target Lock | `0x7ec8ff` | `0.45` | Steady subtle rim |
| Hit Flash (`flashT = 0.14 s`) | `0xffffff` | `1.10` | Additive flash restoring prior state |
| Q — Action Item | `0xf5d442` | `1.50` | `0.34 s` quadratic decay (`pulseRim`) |
| W — Pep Talk | `0x6fa8ff` | `1.65` | `0.40 s` quadratic decay |
| E — Performance Review (Hold -> Release) | `0xfff5a8` | `0.80 -> 1.85` | Scales linearly with `200 - 1200 ms` hold, spikes on release |
| R — Mandatory 1-on-1 (Active Arena Buff) | `0x4a7bd0` | `2.10` -> `0.55` sustained | Climax slam spike settling to `0.55` steady executive aura for `4500 ms` |
| Champ Select Lock-In Salute | `0xf0d58a` (`GOLD_HEX`) | `2.35` | `0.85 s` golden rim surge |

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` — Armored Executive Ultrabook):**
   - Built as a sculpted 15-inch space-silver clamshell laptop opened to `110 deg` (`width 0.44`, `depth 0.32`, beveled chassis edges), gripped firmly by its corner bevel so the brushed-metal deck and luminous `#7EC8FF` checklist/sprint display face outward toward the isometric camera.
   - `weapon_tip` sits at the outer upper corner of the lid (`(0.00, +0.62, +0.08)` local), providing exact origin alignment for AA dry-erase sweeps, Q Action Item card tosses, and E rubric rail projection.
2. **Off-Hand Tool (`hand_l` — Whiteboard Clipboard & 1-on-1 Calendar Tablet):**
   - Chamfered slate-blue clipboard backing (`0.30 x 0.40`) topped with a machined chrome spring clasp, holding an illuminated glass calendar/rubric surface (`Mat 2`) plus a clipped cobalt dry-erase marker baton.
   - During **E (Performance Review)** hold, `hand_l` swings across chest to frame the rubric tablet alongside the ultrabook; during **R (Mandatory 1-on-1)**, the clipboard flashes bright cobalt-white as EM locks the frosted-glass meeting room.
3. **Shoulder & Dorsal Anchor (Structured Executive Blazer Silhouette):**
   - Pronounced chamfered blazer shoulder pads (`ShW = 1.06 * 1.04`), crisp high-contrast white shirt collar + cobalt lapel chevron, gold leadership lapel pin on left chest, and a subtle split rear blazer vent that lags movement via 2nd-order spring physics.
4. **Live Kit / Buff Visual State Feedback:**
   - **R Active Buff (`+30% AD / +40 Armor / +40 MR / +10% MS` during `4500 ms` Mandatory 1-on-1):** Ultrabook lid snaps semi-closed to a rigid shield-cleaver angle, `Mat 2` calendar screen intensifies to `1.35` crisp cobalt-white, and `uRimIntensity` maintains a steady `0.55` `#4A7BD0` executive aura until `arenaEnd`.
   - **E Hold Charge (`200 - 1200 ms`):** Ultrabook and clipboard separate laterally (`+/- 0.14 m`) proportional to normalized charge `0 -> 1` while `Mat 2` screen shifts `#7EC8FF -> #FFF5A8` (`0.85 -> 1.95`).

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/idle recovery).

### 5.1 Ground-Pinned Idle & Office-Prop Fidget (`A2_STRIKER`)
- **Base Idle (`2.1 s` breathing cycle, `sy: +/- 0.022`):** Athletic composed executive readiness (`+0.09 rad` forward torso lean), knees gently flexed, feet strictly ground-pinned at `y = 0.00` (compensating `hipsY` and knee pitch). Ultrabook angled diagonally across right hip; calendar clipboard held crisp at left ribs; tie & blazer hem lag by `2` frames.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.8 s` duration, cancels in `0.08 s`):** **Typing / Debugging Laptop** — tilts ultrabook horizontal at chest height, performs rapid two-hand finger-tap oscillation (`11 Hz`) with a subtle non-blooming screen pulse (`0.70 -> 0.88`), glances down at the left-hand 1-on-1 calendar tablet, then snaps back to ready posture.

### 5.2 Locomotion (`Walk` / `Run` / `Haste Sprint`)
- **Walk (`70 - 259 px/s`):** Stride frequency `6.5 + speed * 0.015`, forward lean `0.06 - 0.11 rad`, arm/leg swing `0.45 / 0.50 rad`, CoM bob `0.04 m`; ultrabook carried tucked cleanly at side.
- **Run (`260 - 419 px/s`):** Stride frequency `8.5 + speed * 0.016`, lean `0.15 - 0.22 rad`, articulated knee lift (`0.72 rad` peak), counter-phase torso twist `+/- 0.20 rad`, CoM bob `0.085 m`.
- **Haste Sprint (`>= 420 px/s`, e.g., W Pep Talk / R Arena haste):** Stride `12.5 + min(speed, 700) * 0.012`, forward lean `0.26 - 0.34 rad`, `0.04` Z-stretch, subtle boot dust puffs from `feet` on `high`/`med`; blazer vent and tie stream backward via damped spring (`clamp +/- 0.65 rad`).

### 5.3 Basic Attack (`MELEE_SLAM`, `0.30 - 0.38 s` Scaled by AS)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `40 ms` baseline sync):** `triggerCastRecoil(sid, 'atk', 0.45)`; EM coils torso `-0.28 rad` yaw and raises the ultrabook overhead (`armR -2.2 rad`), syncing `weapon_tip` to `atk.fire` dry-erase charge glint.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, impact at `p = 0.36`):** Crisp downward executive slam (`armR -> +0.55 rad`, `hipsY -0.08 m`, forward lunge `+0.22 m`) sweeping the `115 deg` whiteboard-marker checklist arc at chest height.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`):** Smooth damped recovery back into `IDLE` or `LOCOMOTION`.

### 5.4 Per-Slot Q / W / E / R Cast Archetype & 5-Beat VFX Sync (`../../prompts/em.md`)

| Slot | Skill Name | Cast Archetype | Beat 1 -> Beat 2 (Anticipation / Telegraph) | Beat 3 (Pre-Impact Hold + Climax) | Beat 4 -> Beat 5 (Payload / Recovery) | Rim & Recoil Hooks |
| :---: | --- | :---: | --- | --- | --- | --- |
| **Q** | Action Item | `cast_thrust` | `0 -> 45 ms` back-foot plant, `-0.42 rad` shoulder coil, flicks glowing Jira task-card off `weapon_tip` | `45 ms` wrist snap launch (`armR -1.65 rad`, `prop pz +0.26`), torso snaps `+0.24 rad` | Extended pointer follow-through while card spins down `760 px` lane; `0.14 s` draw-back settle | `pulseRim(0xf5d442, 1.5, 0.34)`, `triggerCastRecoil('q', 0.42)` |
| **W** | Pep Talk | `cast_channel` | `0 -> 55 ms` mic-check inhale: hands draw clipboard & laptop inward to `chest`, chin lifts | `55 ms` inward compression (`scale 0.94`), then explosive dual-arm open-gesture fling (`armL/armR -2.25 rad`) | Composed open-chest leadership stance radiating `400 px` crest wave; `0.18 s` settle | `pulseRim(0x6fa8ff, 1.65, 0.40)`, `triggerCastRecoil('w', 0.35)` |
| **E** | Performance Review | `cast_slam` (hold-prefixed) | `200 - 1200 ms` hold: grounded wide stance (`moveSlow 0.5`), `hand_l` & `hand_r` frame expanding rubric tablet; release enters `250 ms` telegraph | `80 ms` silent rubric-tally freeze (`[170..250 ms]` `holdDip`), then violent downward slam (`armR +0.85 rad`, `torso pitch +0.38 rad`) launching laser corridor | Held grounded evaluation crouch (`0.14 s`) while disarm rail burns; heavy `0.18 s` push-up recovery | `pulseRim(0xfff5a8, 1.85, 0.42)`, `triggerCastRecoil('e', 0.55)` |
| **R** | Mandatory 1-on-1 | `cast_slam` | `0 -> 140 ms` laptop snap-shut overhead hoist (`armR -2.7 rad`), `hand_l` throws meeting-invite lock tether toward target during `400 ms` delay | `95 ms` frosted-door lock apex freeze (`[305..400 ms]` `holdDip`), then authoritative two-hand downward seal slam (`hipsY -0.10 m`) | Grounded warden lockdown posture (`0.14 s`), transitions into active `+30% AD` arena stance for `4500 ms` | `pulseRim(0x4a7bd0, 2.1, 0.55)`, `triggerCastRecoil('r', 0.55)` |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `DEATH`)
- **Hit-Flinch (`0.10 s` additive):** `torso.rotation.x -0.14 rad`, alternating roll `+/- 0.10 rad`, `headG.rotation.x +0.12 rad`, never stalling stride or casts.
- **CC Overrides (`0.10 s` cross-fade):** Standard `06_CHARACTER_ANIMATIONS.md` poses for `cc:stun`/`cc:suppress` (dizzy head figure-8), `cc:airborne` (tucked tumble + `0.12 s` landing squash), `cc:root` (feet locked `y = 0.00`, straining `+0.26 rad`), `cc:charm` (drifting upright), and `cc:fear` (arms-up scramble).
- **Recall (`RECALL_MS`):** Drops into a poised single-knee kneel (`0.25 s`), opens the ultrabook across knee and types urgently on a glowing sprint retro deck during the office-break loop, then stands/levitates `+0.18 m` during final `0.60 s` upload beam (`uRimIntensity -> 1.85`) before crisp `0.08 s` vertical vanish.
- **Death Collapse (`0.65 s`):** `0.00 -> 0.18 s` knee buckle & chest snap back; `0.18 -> 0.50 s` slump (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` impact bounce at `p = 0.78`); `0.50 -> 0.65 s` ultrabook and calendar tablet tumble flat beside hands, `Mat 2` screens flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0` BSOD power-off) and extinguish with `uRimIntensity = 0.0`.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select Showcase (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` scaled `0.72` (`easeOutBack`), lands on hexagonal plinth at `t = 0.18 s` with `0.14 s` knee-compression settle (`sy: 0.88 -> 1.0`), plinth ring pulse, and `pulseRim(0x4a7bd0, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Triggers the laptop-typing / calendar-check fidget automatically when `!dragging && lockT <= 0`.
- **Q / W / E / R Skill Previews:** `triggerPose('q'|'w'|'e'|'r')` plays the exact mapped Cast Archetype (`cast_thrust`, `cast_channel`, `cast_slam`, `cast_slam`) with `triggerCastRecoil(slot, 0.32)` and `#4A7BD0` rim flash.
- **Lock-In Signature Salute (`0.75 s`):** EM snaps the silver ultrabook decisively shut against `hand_l` clipboard, straightens cobalt blazer lapels with a sharp executive nod, synced to `pulseRim(0xf0d58a, 2.35, 0.85)` and golden outer calibration ring surge.

### 6.2 Quality Tier LOD & Reduced Motion
| Quality Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`866 tris`), all bevels, lapel pin, wristwatch, marker detail | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` | 2nd-order tie/vent spring + fidgets + `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`866 tris`) | 3-role PBR + IBL + Fresnel rim | Simplified 1st-order damp + `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`448 tris` `<= 480`: lapel pin, wristwatch, marker cylinder, blazer rear vent omitted; 6-seg limbs) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim off | Rigidly parented (springs off), `castShadow = false` |

- **`setReducedMotion(true)`:** Clamps idle breathing and typing fidget amplitude to `0.35x`, disables spring overshoot, disables hit-flinch head kick, and disables sprint boot dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
1. **Unlit Black-Fill Isometric Silhouette Test (`18 u` zoom, `55 deg` pitch):** Pure black material override confirms tall structured blazer shoulders + angled right-hand ultrabook + left-hand clipboard tablet are instantly distinguishable from `dev`, `closer`, `growth`, and `sprint`.
2. **6-Socket Phase 1 VFX Alignment:** Trigger `AA`, `Q`, `W`, `E` (quick + full `1200 ms` hold), and `R` in VFX Practice Ground and verify zero drift across `weapon_tip`, `hand_r`, `hand_l`, `chest`, `head`, and `feet`.
3. **Zero Idle Bloom Gate:** Verify `Mat 2` (`0.70` linear emissive) and `uRimIntensity = 0.0` produce zero white bloom halo under `UnrealBloomPass(threshold: 1.06)` while `Q/W/E/R` climaxes selectively bloom.
4. **Zero Per-Frame Allocations & Ground Pin:** Confirm `0` heap allocations in `evaluatePose()` / `update()`, `<= 3` draw calls, and feet remain pinned within `y in [-0.02, +0.03]` during idle, walk stance, `cc:root`, and recall.
5. **Programmer-Office Theme Lock:** Confirm executive cobalt blazer, silver ultrabook, dry-erase whiteboard clipboard tablet, and leadership lapel pin read unmistakably as a tech-office Engineering Manager with zero medieval/fantasy artifacts.
