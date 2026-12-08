# 3D Champion Model, PBR Material & Animation Brief — Roadmap (`roadmap`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Silhouette Matrix:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Master Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/roadmap.md`](../../prompts/roadmap.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| **ID / Display Name** | `roadmap` — **Roadmap, the Product Manager** |
| **Role / Lane** | Vanguard / `top` |
| **Blurb** | "Moves fast and breaks timelines. Has never once shipped on the original date." |
| **Attack Type / Range** | `melee` / `125 px` (`base.as: 0.65`, `base.ms: 340`) |
| **Primary Color (`colorHex`)** | `#3f8cff` (Roadmap Cobalt) |
| **Look Spec (`look`)** | `outfit: 'shirt'`, `hat: 'lanyard'`, `prop: 'stickynotes'`, `palette: [0x3f8cff, 0xfff368]` |
| **Stance / Kit Mechanic** | **Milestone Beacon + Conditional Pivot + Unstoppable Carry Charge (`kit:charge:1`):** `W` plants an `8000 ms` `beacon` (`r = 60 px`); `E` Pivot dashes `420 px` and opens a `3000 ms` free recast that snaps to the live Milestone (consuming it) or back to origin; `R` Hard Deadline winds up `300 ms` and rushes `760 px` unstoppable carrying up to `4` enemies into a `230 px` airborne slam (`50%` CD refund if empty). |

### 1.2 Locked Archetype & Isometric Silhouette Read

- **Archetype Lock:** `A1_BULWARK` (Heavy Tank / Vanguard)
- **Base Archetype Proportions:** `H: 2.18 / ShW: 1.38 / WaistW: 0.86 / HipY: 0.74 / ShY: 1.68 / NeckY: 1.88` (world height convention `feet y = 0.00`, facing `+Z`, multiplied by `CHAMP_SCALE = 0.72`).
- **Final Scale Multiplier (`[H, W]`):** `[1.14, 1.14]` (tallest, broad-chested PM vanguard silhouette with unmistakable asymmetric vertical banner height).
- **18-Unit Isometric Silhouette Read (`FOV 32 deg`, `pitch 55 deg`):** Wide-shouldered cobalt dress-shirt frame strapped into an industrial PM chest harness with hanging conference lanyard, massive steel-framed **Gantt-Chart Whiteboard Cleaver / Milestone Banner Blade** bristling with stepped neon sticky-note tabs in `hand_r`, thick glowing yellow sticky-note pad held at the ready in `hand_l`, and a diagonal dorsal rolled timeline-banner tube + milestone flag quiver protruding above the left shoulder.

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)

All sockets expose zero-allocation world transforms via `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` for [`../../prompts/roadmap.md`](../../prompts/roadmap.md):

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` | Authoritative VFX Consumers (`src/three/fx/skills/roadmap.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, +0.92, +0.05)` (Gantt whiteboard cleaver apex) | `AA` Gantt-bar greatsword cleave ribbon, `W` Milestone cast point, `R` Hard Deadline bulldozer plow crest |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(+0.03, -0.34, +0.05)` (`rotX = +PI/2`) | `Q` Sticky Note toss release, `W` Milestone obelisk throw arc |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(-0.03, -0.32, +0.06)` (sticky-note deck grip) | `Q` note peel cue, `E` flowchart pivot hand gesture |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.52, +0.09)` | `E` recast U-turn tether anchor (and live Milestone sightline origin), `R` unstoppable crimson-cobalt hull brace |
| `head` | `torso -> headG -> head` | `(0.00, 2.04, +0.03)` | `R` Hard Deadline countdown alarm flash, reactive Fresnel rim (`bs-champ-rim-v1`) |
| `feet` | `this.root` | `(0.00, 0.04, 0.00)` | `E` `420 px` flowchart lane & origin marker, `R` `760 px` gouged calendar trench & `230 px` landing crater upheaval |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built in plain ES-module Three.js r160 (`src/three/units/proc.js` and `gear.js`) with chamfered extruded plates, lathed anatomical forms, and zero raw box primitives. Each limb merges its 3 PBR groups into one cached `BufferGeometry`.

| Limb / Rig Node | Sculpted Three.js Primitives (Zero Raw Boxes) | Baked Vertex-AO Range | LOD0 Tris (`high`/`med`) |
| --- | --- | :---: | :---: |
| `torso` (`hips -> torso`) | Broad chamfered V-trapezoid cobalt PM dress shirt (`ExtrudeGeometry` bevel), rolled open collar with crisp neck-v cutout, X-braced tactical PM utility harness straps (`ExtrudeGeometry` beveled bands), swinging VIP badge lanyard (`TubeGeometry` cord + beveled badge plate on `chest`), heavy tool belt with whiteboard-marker holsters. | `0.72` waist/belt -> `1.00` shoulder harness | `172` |
| `head` (`torso -> headG`) | Tapered sculpted head (`LatheGeometry`, 10 radial segs), high swept executive quiff hair (`ExtrudeGeometry` beveled crest), sleek wireless conference ear-hook (`TubeGeometry`), chin/jaw contour taper. | `0.76` under-jaw -> `1.00` hair crest | `124` |
| `armR` (`armR -> forearmR` + `propMesh`) | Rolled-cuff cobalt shirt bicep (`CylinderGeometry` 8 segs) + athletic tapered forearm + **Gantt-Chart Whiteboard Cleaver** (large chamfered brushed-aluminum whiteboard blade `ExtrudeGeometry`, horizontal extruded cobalt Gantt-bar relief strips, 3 angled yellow/red sticky-note edge tabs, aluminum pole haft). | `0.74` inner elbow -> `1.00` whiteboard bevel | `178` |
| `armL` (`armL -> forearmL` + off-hand) | Matching rolled-cuff arm + **Neon Sticky-Note Deck** (`ExtrudeGeometry` stacked chamfered pad with peeled top corner curl and magnetic thumb clip) + steel wrist smartwatch. | `0.74` palm/inner arm -> `1.00` peeled note tip | `118` |
| `legL` & `legR` (mirrored pair) | Wide vanguard stance (`x = +/- 0.28`), tapered khaki-slate tactical chinos (`CylinderGeometry` with articulated knee crease) and heavy squared-toe commuter boots (`LatheGeometry` + tread cuff). | `0.72` sole/ankle -> `0.98` hip joint | `132` (`66 x 2`) |
| `packRig` (dorsal quiver) | Diagonal rolled **Timeline Banner Tube** (`CylinderGeometry` 10 segs with aluminum endcaps) paired with a compact **Milestone Flag Quiver** (`ExtrudeGeometry` housing + 2 protruding cobalt-tipped diamond flag pennants rising behind the left shoulder). | `0.74` lower tube -> `1.00` flag tips | `134` |
| **Totals & Draw Calls** | **7 merged limb geometries (`3` pooled PBR materials sharing `bs-champ-rim-v1`)** | **Continuous `0.72 - 1.00` vertical AO** | **`858 tris`** (`<= 900` cap), **`<= 3` draw calls** |

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Roadmap uses strictly 3 pooled `MeshStandardMaterial` slots patched with `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`):

| Material Slot | Assigned Surfaces | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive & Selective Bloom Gate (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Cobalt PM dress shirt, dark slate-khaki tactical slacks, harness webbing, sticky-note matte paper stack, rolled canvas banner, skin, hair, boots | Shirt `#3f8cff`, Slacks `#323a46`, Harness `#1d2533`, Sticky Pad `#fff368`, Whiteboard Matte `#e8eef5` | `0.80` | `0.00` | `0.35` | `0x000000` idle (baked vertical AO `0.72 -> 1.00`). Zero idle bloom. |
| **Mat 1 (`metal`)** | Brushed aluminum whiteboard cleaver frame, flag poles, banner tube endcaps, harness buckles, smartwatch bezel, marker clips | Brushed Aluminum `#c4ced8`, Dark Steel `#5a6675` | `0.30` | `0.85` | `0.85` | `0x000000` idle; bright aluminum edge catchlights along the massive whiteboard rim. |
| **Mat 2 (`accent`)** | Illuminated Gantt deadline chevron on whiteboard face, conference lanyard status LED strip, dorsal milestone flag diamond tips, smartwatch indicator | Cobalt `#3f8cff`, Deadline Crimson `#ff5252`, Sticky Glow `#fff368` | `0.14` | `0.10` | `1.00` | **Idle luminance `< 0.90`:** `0.75` linear emissive on Gantt chevron and badge LED (zero idle bloom halo). **Active Cast / Climax:** Peaks to `1.50 - 2.50` (`> 1.15`) during `Q`/`W`/`E` snaps and `R` Hard Deadline crimson overdrive (`#ff5252`). |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) Tint Contract

- **Idle:** `uRimIntensity = 0.00`.
- **Hover Highlight:** `_hoverCol = 0x3f8cff`, `uRimIntensity = 0.40`.
- **Active Unstoppable Charge (`kit:charge:1` during `R`):** `_stanceCol = 0xff5252`, `uRimIntensity = 0.85` pulsing to `2.20` on `land` slam.
- **Skill Cast Pulses:** `Q` `0xfff1a8` (`peak 1.1`, `0.20 s`), `W` `0x3f8cff` (`peak 1.2`, `0.25 s`), `E` `0x6fa8ff` (`peak 1.3`, `0.25 s`), `R` `0xff5252` (`peak 2.0`, `0.50 s`).

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

### 4.1 Primary Weapon (`hand_r`) — Gantt-Chart Whiteboard Cleaver
- Oversized `1.05 m` brushed-aluminum framed magnetic whiteboard mounted on a two-hand-capable pole hilt, wielded as a colossal cleaver/ram.
- Front surface carries stepped horizontal cobalt Gantt progress bars (`ExtrudeGeometry`) intersected by a glowing red vertical "DEADLINE" marker bar (`Mat 2`) that flares crimson during `R` Hard Deadline. Three protruding neon yellow sticky notes break the straight rectangular edge into an unmistakable irregular top-down contour.

### 4.2 Off-Hand Tool (`hand_l`) — Neon Sticky-Note Deck
- Thick bright yellow pad (`#fff368`) with a sculpted curled peel corner ready to be flicked for `Q` Sticky Note; includes a dark magnetic holder clipped across the palm.

### 4.3 Dorsal Silhouette Anchor (`packRig`) — Rolled Timeline Banner & Milestone Flag Quiver
- Diagonal steel-capped rolled roadmap tube paired with a 2-flag diamond pennant quiver jutting past the left shoulder, immediately distinguishing Roadmap from `stack` (twin vertical canisters), `guard` (diagonal sawhorse), `lex` (clean suit vent), and `ledger` (twin flat ledger binders).

### 4.4 Live Kit State Indicators (`W` Milestone, `E` Recast, `R` Charge)
- **Live `W` Milestone Active:** One dorsal quiver flag dims while the cobalt badge LED on `chest` pulses calmly (`0.82` linear, `< 0.90`), visually linking to the planted obelisk during `E` recast windows.
- **Active `R` Hard Deadline (`kit:charge:1`):** The whiteboard cleaver rotates horizontally crosswise across `chest` like a snowplow bulldozer blade; the vertical deadline bar on the whiteboard shifts to `#ff5252` (`2.1x` HDR) while the unstoppable Fresnel rim locks crimson-white.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snap, `tau = 0.055 s` locomotion/recovery).

### 5.1 Idle & Office-Prop Fidget
- **Archetype `A1_BULWARK` Idle (`3.0 s` breathing period, `sy: +/- 0.015`):** Ground-pinned wide stance (`feet y = 0.00`, `x = +/- 0.28`), proud executive posture (`pitch -0.04 rad`), Gantt whiteboard cleaver rested angled over right shoulder (`weapon_tip` lag `3 frames`), sticky-note deck held forward-left at waist height.
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.6 s` duration):** Plants the whiteboard cleaver butt briefly onto the floor, peels an imaginary sticky note off `hand_l` and slaps it briskly onto the whiteboard face while checking wrist smartwatch, then hefts the board back onto the shoulder; cancels in `0.08 s` on input.

### 5.2 Locomotion (`Walk` / `Run` / `Haste Sprint`)
- **Walk (`70 - 259 px/s`):** Confident executive stride (`6.5 + speed * 0.015 rad/s`), forward lean `0.08 rad`, arm/leg swing `0.45 / 0.50 rad`, CoM bob `0.04 m`, hanging lanyard swings with `2-frame` damped spring (`omega = 14`, `zeta = 0.72`).
- **Run (`260 - 419 px/s`):** Heavy vanguard charge stride (`8.5 + speed * 0.016 rad/s`), lean `0.19 rad`, whiteboard cleaver swept slightly back diagonally (`armR +0.42 rad`), dorsal flag pennants trailing back up to `0.45 rad`.
- **Haste Sprint (`>= 420 px/s`):** Deep forward lean `0.30 rad`, lanyard swept tightly back against chest, whiteboard lowered into ramming readiness, subtle `feet` dust puffs on `high`/`med`.

### 5.3 Basic Attack (`MELEE_SLAM` — 3-Beat Kinesthetic Curve)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `0 - 45 ms` VFX lock):** Hefts the Gantt whiteboard cleaver wide and high behind the right shoulder (`armR -2.25 rad`, torso yaw `-0.40 rad`), priming `weapon_tip` for `atk.fire` diamond glint.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, damage at `p = 0.36`):** Broad downward-diagonal overhead chop-slam (`armR -> +0.78 rad`, `hipsY -0.08 m`, root lunge `+0.22 m`, `0.03 s` impact hold) synced to Gantt-bar cleave ribbon and 6 date-tick sparks.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`):** Heavy weight-recovery lift back onto right shoulder.

### 5.4 Per-Slot Skill Cast Archetypes & 5-Beat VFX Timestamp Lock

| Slot | Skill Name | Cast Archetype | VFX Hold Dip / Delay Lock (`../../prompts/roadmap.md`) | Body Choreography & Hooks (`pulseRim` / `triggerCastRecoil`) |
| --- | --- | --- | --- | --- |
| **`Q`** | Sticky Note (`projectile`) | `cast_thrust` | Compressed `holdDip: 40 ms` (`0 - 40 ms`) | Quick peel-and-flick motion (`armL` feeds `armR`, shoulder coil `-0.35 rad`), snaps `hand_r` forward along `+Z` at `t = 40 ms` launching tumbling Post-it (`620 px`); `pulseRim(0xfff1a8, 1.1, 0.20)`, `triggerCastRecoil('q', 0.35)`. |
| **`W`** | Milestone (`place`, beacon) | `cast_slam` | Compressed `holdDip: 50 ms` (`0 - 50 ms`) | Hoists whiteboard tip skyward while `hand_r` spikes a cobalt diamond flag downward at `t = 50 ms` (`armR -> +0.65 rad`, `hipsY -0.06 m`) planting the `8000 ms` obelisk; `pulseRim(0x3f8cff, 1.2, 0.25)`, `triggerCastRecoil('w', 0.40)`. |
| **`E`** | Pivot (`dash`, recast) | `cast_dash` | Compressed `holdDip: 45 ms` (`0 - 45 ms`) | Plants front boot (`45 ms` crouch), darts into `+0.48 rad` aerodynamic dash across `420 px` with `hand_l` sweeping a flowchart arc; on `3000 ms` recast, executes a crisp `50 ms` U-turn heel-skid snap toward Milestone or origin; `pulseRim(0x6fa8ff, 1.3, 0.25)`, `triggerCastRecoil('e', 0.55)`. |
| **`R`** | Hard Deadline (`charge`, carry) | `cast_dash` -> `cast_slam` | `windupMs: 300 ms` (`holdDip: 100 ms`, `200 - 300 ms`); `go ~507 ms`; `land` (`55 ms` slam) | **Wind (`0 - 300 ms`):** Slams whiteboard crosswise across `chest` in deep sprinter crouch (`hipsY -0.12`), freezes taut during `200 - 300 ms` countdown lock. **Go (`~507 ms`):** Full unstoppable bulldozer lean (`torso pitch +0.52 rad`, `sz 1.12, sy 0.92`) plowing `760 px`. **Land:** Violent two-hand overhead whiteboard slam (`armR/armL -> +0.85 rad`) when `ids.length > 0`, or upright heel-skid brake when empty (`50%` refund); `pulseRim(0xff5252, 2.0, 0.50)`, `triggerCastRecoil('r', 0.95)`. |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `DEATH`)
- **`HIT_FLINCH` (`0.10 s` additive):** Upper torso kicks `-0.14 rad` pitch / `+/- 0.10 rad` roll; completely suppressed visually during `R` `unstoppable` `go` phase (replaced by `ccBlock` deflection flash).
- **CC Overrides (`cc:*`):** Full `06_CHARACTER_ANIMATIONS.md` poses (`cc:stun`/`suppress`, `cc:airborne`, `cc:root`, `cc:charm`, `cc:fear`). Hard CC during `R` `wind` cleanly cancels crouch back to `CC_OVERRIDE`.
- **`RECALL` (`RECALL_MS`):** Drops to one knee (`0 - 0.25 s`), props the Gantt whiteboard upright in front of knees and furiously rearranges imaginary sticky notes while checking wrist watch (`0.25 s` to `RECALL_MS - 0.60 s`), then stands `+0.18 m` with cobalt-gold rim surge (`0 -> 1.85`) and crisp vertical vanish.
- **`DEATH` (`0.65 s`):** Knees buckle (`0 - 0.18 s`), Vanguard frame tips forward-sideways (`0.18 - 0.50 s`, `hips.rotation.x -> -1.45 rad`, `12%` bounce settle), Gantt whiteboard clatters flat beside right hand, badge LED and red deadline bar flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) and extinguish.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select 3D Stage (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`scale 0.72`, `easeOutBack`), impacts plinth at `t = 0.18 s` driving the whiteboard butt down with `sy: 0.88 -> 1.0` compression and `pulseRim(0x3f8cff, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Plays the sticky-note peel-and-slap + watch check fidget smoothly while idle.
- **Q / W / E / R Preview Poses:** Triggers `cast_thrust` note flick (`Q`), `cast_slam` flag spike (`W`), `cast_dash` pivot lunge (`E`), and `cast_dash -> cast_slam` bulldozer brace + slam (`R`) with `triggerCastRecoil(slot, 0.32)` and `pulseRim(0x3f8cff, 1.65, 0.48)`.
- **Lock-In Signature Salute (`0.75 s`):** Plants the Gantt whiteboard cleaver vertically beside the right boot, snaps a confident thumb-point forward with `hand_l` holding a yellow sticky note, synced to `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion Rules

| Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`858 tris`), extruded Gantt bars, curled sticky tabs, lanyard cord & twin dorsal flags | 3-role PBR (`matte`/`metal`/`accent`) + `RoomEnvironment` IBL + `bs-champ-rim-v1` | Full 2nd-order lanyard & dorsal flag spring + fidgets + `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`858 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | 1st-order damped lanyard/flag lag + `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`448 tris` — omits lanyard cord, marker holsters, Gantt relief sub-bars & peeled note curl) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Rigidly parented quiver/lanyard, `castShadow = false` |
| **`setReducedMotion(true)`** | Full geometry for active tier | Unchanged | Clamps idle breathing/fidget to `0.35x`, disables flag/lanyard spring overshoot, disables hit-flinch head kick and sprint dust |

### 6.3 5-Point Visual & Technical Verification Checklist

- [ ] **Unlit Black-Fill Isometric Silhouette Test:** At `55 deg` pitch and `18`-unit zoom in pure black silhouette, Roadmap's wide Gantt whiteboard cleaver with sticky-note edge tabs, left-hand note pad, and dorsal flag quiver read immediately and never collide with `stack`, `guard`, `lex`, or `ledger`.
- [ ] **6-Socket Phase 1 VFX Alignment:** Trigger `AA`, `Q`, `W`, `E` (plus recast), and `R` (`wind`/`go`/`land`) in VFX Practice Ground and verify exact alignment across `weapon_tip`, `hand_r`, `hand_l`, `chest`, `head`, and `feet`.
- [ ] **Zero Idle Bloom Gate:** Verify `Mat 2` Gantt deadline chevron, lanyard LED, and flag tips stay `< 0.90` linear (`0.75`) at rest under `UnrealBloomPass(threshold: 1.06)`, blooming only during active casts (`> 1.15`).
- [ ] **Zero Per-Frame Allocations & Budget Lock:** Verify `858 tris` (`<= 900`), `<= 3` draw calls (`1` on `low` at `448 tris`), zero per-frame allocations inside `evaluatePose`/`update`, and feet pinned to `y = 0.00`.
- [ ] **Programmer-Office Theme Lock:** Confirm zero fantasy armor or medieval swords remain; silhouette reads unmistakably as a Product Manager charging through timelines with a Gantt whiteboard, sticky notes, lanyard, and milestone flags.
