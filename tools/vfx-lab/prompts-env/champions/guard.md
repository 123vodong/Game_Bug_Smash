# Three.js 3D Champion Model, PBR Material & Animation Brief — Brick (`guard`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Archetype Matrix:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`guard.md`](../../prompts/guard.md)  
**Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)
- **ID / Display Name / Title:** `guard` / **Brick** / *"the Security Guard"*
- **Role / Lane:** Tank / Top
- **Attack Type / Range:** `melee` / `125 px` (`1.25` scene units at `S = 0.01`)
- **Primary Hex:** `#4a7bd0` (`0x4a7bd0`)
- **Authoritative `look` Contract:** `outfit: 'uniform'`, `hat: 'cap'`, `prop: 'flashlight'`, `palette: [0x24324f, 0xffd23f]` (security navy uniform + safety hazard gold)
- **Theme Lock:** Lobby security officer enforcing badge policy — peaked security cap, brass shield emblem, wide navy riot shoulder pads, knurled tactical flashlight baton, steel-framed Policy Clipboard riot shield, and a collapsible caution sawhorse slung across the back. Replaces the legacy recycled medieval `Skeleton_Warrior` GLB.

### 1.2 Locked Archetype & Isometric Silhouette Read
- **Archetype ID:** `A1_BULWARK` (Heavy Tank / Juggernaut)
- **Base Proportions (`H / ShW / WaistW / HipY / ShY / NeckY`):** `2.18 / 1.38 / 0.86 / 0.74 / 1.68 / 1.88`
- **Final Scale Multiplier `[H, W]`:** `[1.14, 1.18]` (applied atop `CHAMP_SCALE = 0.72`; world feet locked at `y = 0.00`, facing `+Z`)
- **18-Unit Isometric Read (`FOV 32 deg`, `pitch 55 deg`):** Unmistakable broad hexagonal shoulder profile framed by dual navy riot pauldrons, peaked officer cap visor projecting forward, oversized steel clipboard shield extending on the left flank (`-X/+Z`), heavy flashlight baton projecting forward on the right (`+X/+Z`), and diagonal yellow-striped sawhorse legs breaking the rear silhouette.

### 1.3 Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)
All socket queries via `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` remain locked to [`../../prompts/guard.md`](../../prompts/guard.md):

| Socket | Rig Node Path | Local Offset `(x, y, z)` | Primary VFX Consumers (`src/three/fx/skills/guard.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propFlashlight -> tip` | `(0.00, 0.70, 0.00)` on prop (`+Z` in hand space) | `AA` clipboard-edge slam arc origin, `Q` riot bumper apex charge, `W` clipboard stamp spark, `E` placement laser ping |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.34, 0.06)` (rotX `+PI/2`) | `AA` follow-through caution-tape flecks, `E` barricade drop throw gesture |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.32, 0.08)` (rotX `+PI/2`) | Policy Clipboard riot shield center, `W` front compliance spell-shield visor brace |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.50, 0.14)` | `Q` V-shaped hazard-chevron riot bumper mount, `W` max-HP shield/armor collar + taunt tether destination, `R` alarm siren pulse |
| `head` | `torso -> headG -> head` | `(0.00, 2.02, 0.00)` | Peaked cap & badge mount, `W` taunt broadcast chevron pulse, `R` overhead blast-door strobe reflection |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | `Q` tire-screech caution skid rails, `W` orthogonal policy stamp grid, `E` barricade anchor pad, `R` blast-shutter shockwave |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built in plain ES-module Three.js r160 (`proc.js` + `gear.js`) with zero raw un-beveled box torsos or cube heads. Every limb merges its 3 material sub-parts (`matte`, `metal`, `accent`) via `mergeGeometries([matteGeo, metalGeo, accentGeo], true)` and caches once per `champId`.

| Limb / Rig Node | Plain-JS Three.js r160 Primitives (Zero Box Clones) | Triangle Count (LOD0) | Material Groups |
| --- | --- | :---: | :---: |
| `torso` (`hips -> torso`) | Wide chamfered trapezoid chest (`ExtrudeGeometry`, `bevelThickness: 0.05`, `bevelSegments: 2`), tapered waist cylinder (`10` radial segs), sculpted riot shoulder pauldrons (`2x` beveled curved `ExtrudeGeometry` caps), thick utility belt ring with radio/keycard bevel pouches, diagonal dorsal collapsible sawhorse (`2x` chamfered cross-bars + hinge caps) | `290 tris` | `matte`, `metal`, `accent` |
| `head` (`torso -> headG`) | Sculpted jaw-tapered `LatheGeometry` head (`10` segs), peaked security officer cap crown (`LatheGeometry` dome + curved `ExtrudeGeometry` brim), faceted brass 6-point shield badge (`ExtrudeGeometry`), subtle chin strap | `145 tris` | `matte`, `metal`, `accent` |
| `armR` + `propFlashlight` | Tapered capsule upper arm + rolled uniform cuff (`CylinderGeometry` `8` segs), gloved fist (`OctahedronGeometry` detail `1` smoothed), knurled flashlight baton (`LatheGeometry` flared bezel + grip grooves + concave lens disc) | `140 tris` | `matte`, `metal`, `accent` |
| `armL` + `propClipboardShield` | Tapered capsule upper/forearm (`8` segs), reinforced Policy Clipboard riot shield (`ExtrudeGeometry` rounded-corner slab with raised steel top spring-clip, recessed policy-page recess, diagonal caution-stripe trim bars) | `155 tris` | `matte`, `metal`, `accent` |
| `legL` + `legR` | Wide-stance stout tapered pillar thighs/shins (`x = +/- 0.28`, `CylinderGeometry` `8` segs, articulated hip + knee pivots), chamfered heavy tactical security boots with beveled sole treads | `130 tris` | `matte`, `metal` |
| **Total (LOD0 High/Med)** | **6 articulated limb groups + 1 merged dorsal sawhorse on `torso`** | **`860 tris`** (budget `<= 900`) | **`<= 3` draw calls** |

- **Vertex-AO Bake Rule:** Smooth normals computed pre-merge; vertical ambient-occlusion darkening baked into vertex color (`0.72` at boot soles, underarms, and belt underside -> `1.00` at cap crown, pauldron ridges, and clipboard top edge) so chamfers stay legible when shadows are off on `low`.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

All 3 materials share one compiled shader program patched via `patchChampRim(mat, this._rimUniforms)` (`customProgramCacheKey = () => 'bs-champ-rim-v1'`, Fresnel exponent `2.6`).

| Material Slot | Assigned Surfaces | Base Hex | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective Bloom Rule (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Security navy uniform tunic & trousers, cap fabric, gloves, boot rubber, caution-stripe matte yellow panels, sawhorse matte bars | `#24324f` (navy), `#ffd23f` (hazard stripes), `#1b212c` (boots/gloves) | `0.82` | `0.00` | `0.35` | `0x000000` idle; vertex-color vertical AO (`0.72 -> 1.00`). |
| **Mat 1 (`metal`)** | Knurled steel flashlight barrel, clipboard shield armored frame & spring-clip, brass cap badge, belt buckle, sawhorse hinges | `#aeb8c4` (brushed steel), `#e0b84c` (brass badge/clip) | `0.34` | `0.82` | `0.85` | `0x000000` idle; crisp directional rim highlights along shield edges and brass badge. |
| **Mat 2 (`accent`)** | Warm halogen flashlight lens, shoulder security strobe bar, clipboard top compliance LED strip | `#fff3a0` (halogen lens), `#4a7bd0` (shoulder security strobe) | `0.14` | `0.10` | `1.00` | **Idle `< 0.90`:** `emissiveIntensity = 0.70` (zero idle bloom halo). **Active Cast Peak `> 1.15`:** ramps to `1.65` on `Q`/`W`/`E` and `2.20` on `R` Building Lockdown climax. |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) Tint Contract
- **Idle:** `uRimIntensity = 0.0` (clean dark-navy silhouette against warm office floor).
- **Hover / Target Highlight:** `#4a7bd0`, `uRimIntensity = 0.45`.
- **Hit Flash:** `0.14 s` additive flash (`flashT`), smoothly returning to active buff/hover state.
- **Skill Pulses:** `AA` (`0x4a7bd0`, `0.9`, `0.16 s`), `Q` hold (`0xff575e`, `0.7 -> 1.6`, `0.20 s`), `W` (`0x9ec4ff`, `1.3`, `0.25 s`), `E` (`0x4a7bd0`, `1.2`, `0.22 s`), `R` (`0xffd23f`, `1.8`, `0.32 s`).

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` — Knurled Tactical Flashlight Baton):**
   - Length `0.74` local units along `+Y` (`weapon_tip` at `y = 0.70`). Sculpted with tapered knurled grip handle, flared beveled reflector bezel (`LatheGeometry`), protective crown crenellations, and recessed warm-halogen `#fff3a0` lens cap (`Mat 2`).
2. **Off-Hand Tool (`hand_l` — Reinforced Policy Clipboard Riot Shield):**
   - `0.58 x 0.78 x 0.08` beveled rounded-rectangle riot slab angled `18 deg` outward on `handslot.l`. Features a prominent oversized brass spring-clip at top, recessed ivory policy sheet (`#e8e4d4`) with crisp dark rule lines, diagonal black/yellow `#ffd23f` bottom hazard bumper, and a top compliance LED bar (`Mat 2`).
   - **Live `W` Spell-Shield State Sync:** When `W (Clipboard of Rules)` grants the `2000 ms` spell shield (`kit` / buff state), the clipboard LED shifts bright ice-blue (`#9ec4ff`, `1.35` emissive) and braces forward across `chest`; on `ccBlock` shatter or timeout, snaps back to `0.70` idle glow.
3. **Dorsal Silhouette Anchor (`torso` rear — Collapsible Caution Sawhorse):**
   - Folded yellow-and-navy traffic barricade sawhorse slung diagonally across the back (`z = -0.34`), featuring two angled beveled top feet that protrude cleanly above the right shoulder and below the left hip — instantly separating Brick from `stack` (vertical server canisters) and `ledger` (stacked binders) at 18-unit isometric zoom.
   - **Live `E` Active Barricade Cue:** Subtle dim/bright indicator on the dorsal sawhorse strobe pip reflects active placed barricades (`0..2`).

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero heap allocations; critically damped smoothing (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/recovery).

### 5.1 Ground-Pinned `IDLE` & Office-Prop Fidget
- **Archetype Posture (`A1_BULWARK`):** Feet rigidly pinned at `y = 0.00` (`x = +/- 0.28`), proud upright chest (`pitch -0.04 rad`), breathing period `3.0 s` (`sy: +/- 0.015`) with slow lateral weight rock (`+/- 0.03 m`), flashlight resting forward-down and clipboard shield braced across left flank. Pauldrons rise `+0.015 m` on inhale.
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.6 s` duration, `0.08 s` cancel blend):**
  - *Baton Flip & Clipboard Check:* Right wrist performs a crisp `360 deg` baton flip (`0.00 -> 0.55 s`), taps the flashlight butt twice firmly against the Policy Clipboard face (`0.65 s`, `0.90 s`) with a `0.70 -> 0.86` non-blooming halogen blink, scans corridor `-15 deg -> +15 deg`, and settles cleanly back to `IDLE`.

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- **Walk (`70 - 259 px/s`):** Heavy measured patrol stride (`freq = 6.5 + speed * 0.015`, torso lean `0.08 rad`, arm/leg swing `0.45 / 0.50 rad`, CoM bob `0.04 m`), clipboard held steady across torso.
- **Run (`260 - 419 px/s`):** Urgent security intercept (`freq = 8.5 + speed * 0.016`, lean `0.18 rad`, arm/leg swing `0.85 / 0.88 rad`, knee lift `0.72`, CoM bob `0.085 m`), clipboard angled forward like a ram.
- **Haste Sprint (`>= 420 px/s`):** Full riot-charge lean (`0.28 rad`, `sz: 1.04`), heavy boot dust puffs spawned at `feet` every half-stride (`high`/`med` only). Teleport filter `TELEPORT_PX = 500`.
- **Secondary Spring (`omega = 14 rad/s`, `zeta = 0.72`):** Uniform badge lanyard and rear sawhorse strap exhibit `2`-frame inertia lag capped at `+/- 0.55 rad`.

### 5.3 `BASIC_ATTACK` (`MELEE_SLAM` — 3-Beat Kinesthetic Curve)
- **Duration:** `0.38 s` (inversely scaled by Attack Speed), synced to `guard.atk.fire` / `guard.atk.hit` (`125 px` melee reach).
  1. **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`):** Right arm hoists flashlight baton overhead while torso coils `-0.35 rad` yaw (`45 ms` shoulder dip); `weapon_tip` charges `#fff0a8` glint.
  2. **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Heavy downward stamp-slam (`hipsY -0.08 m`, `armR -> +0.80 rad`, `atkRecoil +0.22 m` forward lunge) hitting at `p = 0.36` with a `0.03 s` apex impact hold.
  3. **Beat C — Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Weighty push-up settle back to active stance.

### 5.4 Per-Slot `Q / W / E / R` Cast Archetypes & 5-Beat VFX Sync

| Slot | Skill Name | Cast Archetype | Beat 1-2 Wind-Up & Telegraph | Beat 3 Pre-Impact Hold (`holdDip`) & Climax | Beat 4-5 Payload & Recovery | Rim & Recoil Hooks |
| :---: | --- | --- | --- | --- | --- | --- |
| **Q** | Shoulder Bash (`dash`, hold `200-1100 ms`) | `cast_channel` -> `cast_dash` | Deep riot-shield crouch (`hipsY -0.10`, `armL` clipboard locked across `chest`, `armR` braced back) vibrating subtly (`18 Hz`) as charge `q` climbs `0 -> 1` under `moveSlow: 0.5`. | `75 ms` stance compression freeze on release, then explosive forward plow (`torso pitch +0.48 rad`, `sz 1.12, sy 0.92`). | Plowing posture held through `260-728 px` dash; abrupt shield-check recoil on `stopAtFirst` / `wallStun`, or heel-skid brake (`0.16 s`). | `pulseRim(0xff575e, 1.6, 0.32)`, `triggerCastRecoil('q', 0.45)` |
| **W** | Clipboard of Rules (`circle`, `delay 200 ms`) | `cast_slam` | `armR` snaps upright raising clipboard/baton high (`-2.4 rad`), `armL` snaps front visor brace forward (`0-140 ms`). | `60 ms` gavel-clip apex pause (`140-200 ms`), then sharp downward policy stamp at `t = 200 ms` (`hipsY -0.08`, `armR -> +0.70 rad`). | Authoritative open-chest stance during `1000 ms` taunt tethers; crisp `0.16 s` rise. | `pulseRim(0x9ec4ff, 1.5, 0.36)`, `triggerCastRecoil('w', 0.48)` |
| **E** | Barricade (`place`, `range 380 px`) | `cast_slam` | `hand_r` points baton at target coordinates (`0-95 ms`) while torso winds back slightly. | `55 ms` overhead drop-lock compression (`95-150 ms`), then downward planting chop at `t = 150 ms` matching vertical sawhorse thud. | Brief grounded brace (`0.12 s`) followed by smooth `0.16 s` recovery. | `pulseRim(0x4a7bd0, 1.4, 0.32)`, `triggerCastRecoil('e', 0.40)` |
| **R** | Building Lockdown (`circle`, `delay 250 ms`) | `cast_slam` | Wide planted lockdown crouch (`hipsY -0.12`), both arms hoist baton & clipboard shield overhead (`armR -2.7 rad`, `armL -2.1 rad`) tracking descending blast bell (`0-155 ms`). | `95 ms` siren breath-in apex freeze (`155-250 ms`, `scale 0.95`), then violent two-handed ground smash at `t = 250 ms` (`torso pitch +0.38 rad`, `hipsY -0.11`). | Held low impact crouch (`0.18 s`) while `390 px` shutter shockwave blasts outward; heavy push-up settle (`0.20 s`). | `pulseRim(0xffd23f, 2.0, 0.48)`, `triggerCastRecoil('r', 0.55)` |

### 5.5 Reactive Combat States
- **`HIT_FLINCH` (`0.10 s` Additive):** `torso.rotation.x -0.12 rad`, alternating `torso.rotation.z +/- 0.08 rad`, `headG.rotation.x +0.10 rad` (slightly heavier tank inertia), never interrupting stride or skill casts.
- **`CC_OVERRIDE`:** Full compliance with `06_CHARACTER_ANIMATIONS.md` Section 6.2 (`cc:stun`/`cc:suppress` hunched dizzy wobble, `cc:airborne` tucked tumble + `0.12 s` landing squash, `cc:root` floor-locked forward strain, `cc:charm` dreamy drift, `cc:fear` frantic arms-up scramble).
- **`RECALL` (`RECALL_MS`):** `0.00 -> 0.25 s` grounded one-knee crouch; loop flips Policy Clipboard flat on knee and rapidly checks off badge log entries with flashlight beam illuminating page (`emissive 0.85`); final `0.60 s` rises `+0.18 m` with team-colored `uRimIntensity 0.0 -> 1.85` upload ramp and `0.08 s` vertical vanish.
- **`DEATH` (`0.65 s`):** `0.00 -> 0.18 s` heavy knee buckle; `0.18 -> 0.50 s` slams forward-sideways (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`) with clipboard shield dropping flat beside `hand_l`; `0.50 -> 0.65 s` halogen flashlight & shoulder strobe flicker twice (`0.7 -> 0.1 -> 0.5 -> 0.0`) and extinguish completely.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 3D Champion Select Showcase (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`SWAP_ANIM_S = 0.42 s`, `HERO_Y = 0.08`, `heroScale = 1.25`):** Spawns at `HERO_Y + 0.35 m` (`scale 0.72`), drops heavily onto the hexagonal plinth at `t = 0.18 s` with `0.14 s` knee compression (`sy: 0.86 -> 1.0`), plinth ring pulse, and `#4a7bd0` `pulseRim(0x4a7bd0, 1.65, 0.42)`.
- **Turntable Fidget (`5.5 s` idle timer):** Plays the Baton Flip & Clipboard Inspection fidget automatically when `!dragging && lockT <= 0`.
- **Q / W / E / R Preview Poses:** Clicking skill icons triggers exact mapped poses (`Q` Shoulder Bash crouch-charge -> dash burst, `W` Clipboard Stamp slam, `E` Barricade plant chop, `R` Building Lockdown overhead two-hand slam) with matching `triggerCastRecoil` and `pulseRim`.
- **Lock-In Signature Salute (`LOCK_ANIM_S = 0.80 s`):** Brick snaps heels together, bangs the flashlight baton decisively once against the Policy Clipboard shield face, and points the glowing beam straight at the zooming camera synced to `pulseRim(0xf0d58a, 2.35, 0.85)` and golden plinth ring surge.

### 6.2 Quality Tier LOD & Reduced Motion Rules
| Quality Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`860 tris`), beveled pauldrons, cap badge, full dorsal sawhorse | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` | 2nd-order lanyard/strap spring + fidgets + sprint dust; `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`860 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | 1st-order damped spring + fidgets + dust; `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`440 tris` <= `480` cap; belt pouches, baton knurling & fine clipboard grooves omitted, core cap + shield + sawhorse preserved) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Secondary springs disabled (rigidly parented); `castShadow = false` |

- **Reduced Motion (`setReducedMotion(true)`):** Clamps idle breathing/fidget amplitude to `0.35x`, disables spring overshoot, disables `HIT_FLINCH` head kick, and disables sprint boot dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
- [ ] **Unlit Black-Fill Silhouette Test (18-Unit Zoom, 55-deg Pitch):** Pure black material override unambiguously reads as Brick (peaked security cap + broad riot pauldrons + left clipboard shield + right baton + diagonal rear sawhorse), distinct from `stack`, `lex`, `ledger`, and `roadmap`.
- [ ] **6-Socket VFX Alignment:** Triggering `AA`, `Q`, `W`, `E`, `R` in VFX Practice Ground aligns riot bumper to `chest`, slam arcs to `weapon_tip`, visor to `hand_l`, and lockdown shockwave to `feet` with zero drift.
- [ ] **Zero Idle Bloom Discipline:** Under `UnrealBloomPass(threshold: 1.06)`, idle halogen lens (`0.70`) and strobe produce zero white halo; selective bloom fires strictly during `Q`/`W`/`E`/`R` HDR peaks (`> 1.15`).
- [ ] **Zero Per-Frame Heap Allocations & Ground Pinning:** `evaluatePose` allocates `0` objects per frame; feet remain within `y in [-0.02, 0.03]` across `IDLE`, `LOCOMOTION` stance, `cc:root`, and `RECALL` with `maxDeltaAngle <= 0.45 rad/frame`.
- [ ] **Programmer-Office Theme Lock:** Zero medieval skeleton bones, fantasy armor, or raw emojis remain; corporate lobby security guard identity is unmistakable across `high`, `med`, and `low` tiers.
