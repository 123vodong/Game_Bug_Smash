# Three.js 3D Champion Model, PBR Material & Animation Brief — Patch (`dev`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Archetype Matrix:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`dev.md`](../../prompts/dev.md)  
**Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)
- **ID / Display Name / Title:** `dev` / **Patch** / *"the Software Engineer"*
- **Role / Lane:** Fighter / Top
- **Attack Type / Range:** `melee` / `150 px` (`1.50` scene units at `S = 0.01`)
- **Primary Hex:** `#8e44ad` (`0x8e44ad`)
- **Authoritative `look` Contract:** `outfit: 'hoodie'`, `hat: 'headset'`, `prop: 'laptop'`, `palette: [0x5b2c83, 0x39c2ff]` (deep developer purple hoodie + terminal cyan)
- **3-Branch Stance Contract (`kit.stance`):** `names: ['main', 'hotfix', 'feature']`, `default: 'main'`, `affectsSkills: true`, driven via `TeamChamp.buffs` tags (`kit:stance:main` / `kit:stance:hotfix` / `kit:stance:feature`). Rig/screen tint map: `main = #7dffb0` / `#39c2ff` (balanced terminal green-cyan), `hotfix = #ffb0d0` / `#ff4f8b` (crimson execute/mobility), `feature = #b8f5a0` / `#39ff9a` (emerald tank/zone/release).
- **Theme Lock:** Full-stack software engineer smashing bugs in production — over-ear noise-canceling dev headset with boom mic, deep purple zip-up hoodie with rolled sleeves, sleek dev-sticker hardshell backpack, and an oversized 17-inch armored battle-laptop swung open-clamshell like a two-handed great-axe. Replaces the legacy medieval `Barbarian` + `2H_Axe` GLB.

### 1.2 Locked Archetype & Isometric Silhouette Read
- **Archetype ID:** `A2_STRIKER` (Agile Fighter / Skirmisher)
- **Base Proportions (`H / ShW / WaistW / HipY / ShY / NeckY`):** `2.02 / 1.06 / 0.62 / 0.84 / 1.60 / 1.78`
- **Final Scale Multiplier `[H, W]`:** `[1.04, 1.12]` (applied atop `CHAMP_SCALE = 0.72`; feet locked at `y = 0.00`, facing `+Z`)
- **18-Unit Isometric Read (`FOV 32 deg`, `pitch 55 deg`):** Dynamic athletic V-taper silhouette (`+0.10 rad` forward lean) anchored by thick over-ear studio headset earcups + projecting boom mic, a curved sleek hardshell dev backpack, and the unmistakable oversized **17-Inch Clamshell Battle-Laptop** angled diagonally across the front/right profile like a heavy cleaver.

### 1.3 Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)
All 6 sockets preserve exact compatibility with [`../../prompts/dev.md`](../../prompts/dev.md) across all 11 branch-switched skill variants:

| Socket | Rig Node Path | Local Offset `(x, y, z)` | Primary VFX Consumers (`src/three/fx/skills/dev.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propBattleLaptop -> screenCornerTip` | `(0.00, 0.72, 0.14)` at laptop lid outer corner | `AA` keycap cleave origin, `Q (Main)` 200-deg Refactor diff sweep tip, `Q (Hotfix)` crimson suture blade tip, `R (Hotfix)` `--force` aim lock |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.32, 0.06)` (rotX `+PI/2`) | Primary laptop hinge/keyboard grip, `E (Hotfix)` cherry-commit pluck, `E (Feature)` backlog toss |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.32, 0.08)` (rotX `+PI/2`) | Stabilizing keyboard brace & git-branch hologram emitter, `W` HEAD-pointer prism spin, `R (Main)` dual-branch clamp |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.42, 0.10)` | `W` 3-node Git commit-graph prism & branch flare, `Q (Main)` / `R (Main)` emerald `+` heal siphon destination, `E (Main)` armed recast pip |
| `head` | `torso -> headG -> head` | `(0.00, 1.92, 0.00)` | Headset earcup & boom-mic status LED (shifts per Git branch), `R (Feature)` release banner flare |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | `Q (Feature)` creeping git-branch vine roots, `E (Main)` twin diverging fork tracks, `R (Feature)` shipping-crate ground wave |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built in plain ES-module Three.js r160 (`proc.js` + `gear.js`) with zero raw un-beveled boxes or fantasy axe assets.

| Limb / Rig Node | Plain-JS Three.js r160 Primitives (Zero Box Clones) | Triangle Count (LOD0) | Material Groups |
| --- | --- | :---: | :---: |
| `torso` + `packRig` | Athletic V-taper zip-hoodie torso (`LatheGeometry` `10` segs), sculpted draped open hoodie collar & hood resting behind neck (`ExtrudeGeometry` beveled cowl), drawstring cords (`2`-frame spring), sleek curved hardshell dev-sticker backpack (`LatheGeometry`/beveled `ExtrudeGeometry` aero shell at `z = -0.30` with metallic zipper ridge and beveled geometric sticker relief tiles) | `265 tris` | `matte`, `metal`, `accent` |
| `head` (`torso -> headG`) | Sculpted jaw-tapered `LatheGeometry` head (`10` segs) with tousled hair tuft (`ExtrudeGeometry`), over-ear noise-canceling dev headset (`TubeGeometry` arch headband + `2x` beveled oval `CylinderGeometry` earcups + curved boom mic with glowing mute/status tip LED) | `165 tris` | `matte`, `metal`, `accent` |
| `armR` + `propBattleLaptop` | Rolled-sleeve hoodie upper arm + tapered forearm (`CylinderGeometry` `8` segs), oversized reinforced **17-Inch Armored Battle-Laptop** (`ExtrudeGeometry` chamfered space-gray aluminum keyboard deck with raised beveled keycap grid + hinged `115 deg` open display lid with protective corner bumpers and glowing recessed terminal screen plane; hinge `lidPivot` snaps shut/open on `W` checkout!) | `220 tris` | `matte`, `metal`, `accent` |
| `armL` | Rolled-sleeve upper arm + tapered forearm (`8` segs) + wrist smartband (`accent` branch LED pip) positioned to brace laptop palm-rest or project git-branch holo-dial | `85 tris` | `matte`, `metal`, `accent` |
| `legL` + `legR` | Tapered dark-denim legs (`CylinderGeometry` `8` segs, articulated hip + knee pivots) + agile sculpted runner sneakers with beveled midsoles | `135 tris` | `matte` |
| **Total (LOD0 High/Med)** | **6 articulated limbs + hinged `propBattleLaptop` + hardshell backpack** | **`870 tris`** (budget `<= 900`) | **`<= 3` draw calls** |

- **Vertex-AO Bake Rule:** Smooth normals computed pre-merge; vertical AO baked from `0.72` at sneaker soles, under-hoodie hem, and backpack underside to `1.00` at headset arch, shoulder seams, and laptop screen bezel.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

All 3 materials share one compiled shader program patched via `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`).

| Material Slot | Assigned Surfaces | Base Hex | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective Bloom Rule (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Deep developer purple zip-up hoodie, dark denim jeans, sneaker uppers, backpack matte shell, laptop rubber corner bumpers & keycaps | `#5b2c83` (dev purple hoodie), `#252a34` (dark denim/shell), `#1b1f27` (keycaps/bumpers) | `0.82` | `0.00` | `0.35` | `0x000000` idle; vertex-color vertical AO (`0.72 -> 1.00`). |
| **Mat 1 (`metal`)** | Space-gray machined aluminum 17-inch laptop unibody & hinges, brushed steel headset band & earcup rings, backpack zipper hardware | `#7c8794` (space-gray aluminum), `#b8c2cc` (hinges/zipper) | `0.30` | `0.84` | `0.85` | `0x000000` idle; sharp specular plane across the giant clamshell lid makes swings read clearly in motion. |
| **Mat 2 (`accent`)** | Laptop terminal screen, headset earcup ring LEDs & boom-mic tip, wrist branch diode, backpack status strip | `#7dffb0` (`main` idle screen), shifts dynamically to `#ffb0d0` / `#ff4f8b` (`hotfix`) or `#b8f5a0` / `#39ff9a` (`feature`) | `0.12` | `0.10` | `1.00` | **Idle `< 0.90`:** `emissiveIntensity = 0.70` (typing fidget briefly reaches `0.88`, strictly `< 0.90` zero idle bloom). **Active Cast Peak `> 1.15`:** ramps to `1.65` on `Q`/`W`/`E` and `2.20` on `R` Merge Conflict / Force Push / Release climax. |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) Tint Contract
- **Idle:** `uRimIntensity = 0.0` (branch identity carried cleanly by laptop screen, headset LED, and subtle stance collar).
- **Live Branch Stance Tint (`W` `git checkout`):**
  - `main`: `#39c2ff` / `#5c7cfa` (balanced cyan-violet pulse on checkout).
  - `hotfix`: `#ffb0d0` / `#ff4f8b` (urgent crimson-pink pulse + faster `2 Hz` headset LED blink).
  - `feature`: `#b8f5a0` / `#39ff9a` (steady emerald pulse).
- **Skill Pulses:** `AA` (`0x8e44ad`, `0.9`, `0.16 s`), `Q` (`0xb084ff` Main / `0xff3e5a` Hotfix / `0x7ed957` Feature, `1.3-1.4`, `0.22 s`), `W` (target branch hue, `1.6`, `0.32 s`), `E` (`0xb8f2ff` / `0xff3e5a` / `0x7ed957`, `1.3-1.5`, `0.25 s`), `R` (`0xff575e` Main / `0xff1f44` Hotfix / `0x7ed957` Feature, `1.8-2.0`, `0.35 s`).

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` + `hand_l` brace — 17-Inch Armored Battle-Laptop):**
   - Oversized clamshell developer workstation (`0.56 x 0.42` base + `0.56 x 0.38` lid open at `115 deg` via articulated `lidPivot`). Gripped firmly by the reinforced chassis edge like a two-handed great-axe so the glowing terminal screen (`Mat 2`) faces upward/outward into the 55-deg isometric camera.
   - **Live 3-Branch Hardware Sync (`kit:stance:*`):**
     - `main`: Terminal screen displays crisp green-cyan `#7dffb0` code lines (`0.70` idle), balanced `115 deg` lid angle.
     - `hotfix`: Screen shifts urgent pink-crimson `#ff4f8b` (`0.82` idle), lid snaps tighter (`95 deg` aerodynamic blade angle) and headset boom LED blinks at `2 Hz`.
     - `feature`: Screen shifts rich emerald `#39ff9a` (`0.74` idle), lid opens wider (`130 deg` broad shield-cleaver profile) with steady calm glow.
2. **Off-Hand Tool (`hand_l` — Keyboard Stabilizer & Git-Branch Hologram Emitter):**
   - Braces the lower keyboard frame during `MELEE_CLEAVE` and `Q (Main)`, detaches on `W (git checkout)` to spin the 3-node Git commit-graph dial, and flashes a miniature orbiting `#b8f2ff` branch-fork pip near `chest` while `E (Main)` `3000 ms` recast is armed.
3. **Dorsal & Head Silhouette Anchor (`packRig` + Dev Headset):**
   - Sleek curved dark hardshell laptop backpack (`z = -0.30`) accented with beveled geometric dev-sticker reliefs + bulky over-ear noise-canceling headset with forward-jutting boom mic — cleanly differentiating Patch from `closer` (sleek blazer/lanyard), `growth` (slim ultrabook + hockey-stick fin), `sprint` (stopwatch/board), and `em` (tailored blazer).

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` locomotion/recovery).

### 5.1 Ground-Pinned `IDLE` & Office-Prop Fidget
- **Archetype Posture (`A2_STRIKER`):** Sneakers pinned strictly to `y = 0.00`, athletic boxer bounce (`2.1 s` period, `sy: +/- 0.022`, `+0.09 rad` forward lean; increases to `+0.14 rad` crouched lean in `hotfix`, steadies to `+0.05 rad` broad stance in `feature`), knees lightly flexed, 17-inch battle-laptop angled diagonally across torso ready to cleave.
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.8 s` duration, `0.08 s` cancel blend):**
  - *Emergency Debugging Type-Burst:* Tilts the battle-laptop horizontal at chest height (`0.00 -> 0.25 s`), executes rapid two-hand finger-tap typing (`11 Hz` alternating wrist micro-oscillation, `0.25 -> 1.35 s`) while terminal screen pulses cleanly `0.70 -> 0.88` (strictly `< 0.90` zero idle bloom), slams `Enter` decisively at `1.40 s`, and swings laptop back to diagonal battle guard.

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- **Walk (`70 - 259 px/s`):** Confident fighter stride (`freq = 6.5 + speed * 0.015`, lean `0.09 rad`, arm/leg swing `0.45 / 0.50 rad`, bob `0.04 m`), laptop rested diagonally over right shoulder.
- **Run (`260 - 419 px/s`):** Aggressive skirmisher sprint (`freq = 8.5 + speed * 0.016`, lean `0.20 rad`, arm/leg swing `0.88 / 0.90 rad`, knee lift `0.72`, bob `0.085 m`), laptop trailed low at right flank ready to swing.
- **Haste Sprint (`>= 420 px/s`):** Forward aerodynamic dash lean (`0.30 rad`, `sz: 1.04`), subtle sneaker dust puffs at `feet` every half-stride (`high`/`med` only). Teleport filter `TELEPORT_PX = 500` prevents false sprint spikes on `E (Hotfix)` `450 px` Cherry-pick blink.
- **Secondary Spring (`omega = 14 rad/s`, `zeta = 0.72`):** Hoodie collar/drawstrings and backpack weight lag `2` frames behind torso bounce and turn velocity, clamped at `+/- 0.55 rad`.

### 5.3 `BASIC_ATTACK` (`MELEE_CLEAVE` — 3-Beat Heavy Keyboard-Axe Chop)
- **Duration:** `0.40 s` (scaled inversely with Attack Speed), synced to `dev.atk.fire` / `dev.atk.hit` (`150 px` melee reach).
  1. **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `40 ms` axe heft):** Both hands hoist the 17-inch battle-laptop diagonally back (`+115 deg` torso twist), screen corner (`weapon_tip`) charging `#d6f0ff` keycap glint.
  2. **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Explosive two-handed diagonal chop (`+115 deg -> -65 deg` torso whip, slight `+0.06 m` release hop, `atkRecoil +0.22 m` forward lunge) hitting at `p = 0.36` with `0.03 s` apex hold.
  3. **Beat C — Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Heavy follow-through dip smoothly recovering into active branch guard.

### 5.4 Per-Slot `Q / W / E / R` Cast Archetypes & 5-Beat VFX Sync (All 3 Git Branches)

| Slot & Branch | Skill Name | Cast Archetype | Beat 1-2 Wind-Up & Telegraph | Beat 3 Pre-Impact Hold (`holdDip`) & Climax | Beat 4-5 Payload & Recovery | Rim & Recoil Hooks |
| --- | --- | --- | --- | --- | --- | --- |
| **Q (`main`)** | Refactor (`arc`, `200 deg`, `delay 80 ms`, `sweep 260 ms`) | `cast_sweep` | Wide left backswing (`-100 deg` yaw), laptop gripped two-handed (`0-20 ms`). | `60 ms` torque lock (`20-80 ms`) -> progressive `200 deg` left-to-right cleaving whip across `260 ms` (`80-340 ms`). | Stabilizing wide foot-plant as emerald `+` heal siphons land in `chest` (`0.16 s`). | `pulseRim(0xb084ff, 1.6, 0.38)`, `triggerCastRecoil('q', 0.38)` |
| **Q (`hotfix`)** | Hotfix (`dash`, `range 300 px`) | `cast_dash` | Urgent low crouch angling laptop blade edge straight along `+Z` (`0-35 ms`). | `45 ms` lunge compression -> blistering razor dash (`torso +0.50 rad`, `sz 1.12`) slicing enemies and `<= 200 px` walls. | Snappy heel-skid brake (`0.14 s`) ready for fast `4 s` CD follow-up. | `pulseRim(0xff3e5a, 1.5, 0.32)`, `triggerCastRecoil('q', 0.40)` |
| **Q (`feature`)** | Feature Creep (`zone`, `r 280 px`, `2500 ms`) | `cast_slam` | Raises laptop pommel high above right shoulder (`0-45 ms`). | `55 ms` branch-fork thump pause -> slams laptop corner downward toward `feet` launching 6 creeping git-branch vines. | Broad grounded stance while vine aura follows Patch (`0.16 s` settle). | `pulseRim(0x7ed957, 1.5, 0.34)`, `triggerCastRecoil('q', 0.38)` |
| **W (All)** | `git checkout` (`stance`: `main`/`hotfix`/`feature`) | `STANCE_SWAP` | `hand_l` twists branch dial at `chest`; laptop swings horizontal in front of sternum (`0-40 ms`). | `50 ms` HEAD-pointer click pause -> `0.30 s` rapid clamshell laptop **flip-snap** (`lidPivot` shuts & snaps open to new branch angle) synced to `STANCE_TINT` & screen hue switch at `p = 0.50`. | Lands crisply in target branch posture with `+10% AD` edge glint (`0.14 s`). | `pulseRim(targetBranchCol, 1.6, 0.34)`, `triggerCastRecoil('w', 0.30)` |
| **E (`main`)** | `git checkout -b` (`dash`, `380 px`, `3000 ms` recast) | `cast_dash` | Fork-step launch crouch planting rear foot (`0-40 ms`). | `50 ms` fork compression -> brisk curved dash (`torso +0.48 rad`, `sz 1.10`) through thin walls. | Brake recovery (`0.14 s`) keeping armed recast pip active at `chest` for 2nd fork. | `pulseRim(0xb8f2ff, 1.4, 0.32)`, `triggerCastRecoil('e', 0.36)` |
| **E (`hotfix`)** | Cherry-pick (`blink`, `450 px` instant) | `cast_dash` | Compressed `hand_r` pluck gesture at origin (`0-35 ms`). | `40 ms` pluck snap -> authoritative instant arrival pose (`torso +0.32 rad` lunge catch, zero fake walk interpolation) as `24` cherry cubes swarm into `chest`. | Instant combat-ready settle (`0.12 s`). | `pulseRim(0xff3e5a, 1.6, 0.30)`, `triggerCastRecoil('e', 0.34)` |
| **E (`feature`)** | Scope Creep (`circle`, `delay 500 ms`, `pullIn 150 px`) | `cast_slam` | Tosses glowing backlog ticket from `hand_r`, then draws both hands wide (`0-90 ms`). | `75 ms` scope-bloat tension freeze (`425-500 ms`) -> violent inward yank-slam (`armL/armR` pulling into `chest` at `t = 500 ms`). | Anchored brace (`0.16 s`) into idle. | `pulseRim(0x7ed957, 1.5, 0.36)`, `triggerCastRecoil('e', 0.40)` |
| **R (`main`)** | Merge Conflict (`target`, `1500 ms` stun) | `cast_slam` | Crosses both arms overhead hoisting laptop high (`armR -2.6 rad`, `armL -1.8 rad`) (`0-70 ms`). | `95 ms` dual-branch clash stillness -> violent downward cleave-clamp slamming opposing `<<<<<<< / >>>>>>>` walls onto target (`torso +0.38 rad`). | Held conflict lock stance (`0.16 s`) receiving emerald heal ribbon; `0.18 s` rise. | `pulseRim(0xff575e, 2.0, 0.48)`, `triggerCastRecoil('r', 0.55)` |
| **R (`hotfix`)** | Force Push (`target`, `50%` missing-HP execute) | `cast_slam` | Locks `weapon_tip` dead-on target, deep power crouch (`hipsY -0.12`) (`0-75 ms`). | `100 ms` terminal override silence (`scale 0.94`) -> colossal forward-downward `--force` execution smash (`armR -> +0.85 rad`, `hipsY -0.10`). | Heavy follow-through recoil (`0.18 s`) scaled with execute impact; `0.20 s` rise. | `pulseRim(0xff1f44, 2.2, 0.52)`, `triggerCastRecoil('r', 0.58)` |
| **R (`feature`)** | Release (`allies`, `800 px`, `5000 ms`) | `cast_slam` | Hoists laptop overhead like a triumphant deploy lever (`0-75 ms`). | `85 ms` launch countdown beat -> decisive overhead pull-down slam sending emerald release wave across team. | Proud raised-fist cheer recovery (`0.18 s`). | `pulseRim(0x7ed957, 1.9, 0.46)`, `triggerCastRecoil('r', 0.48)` |

### 5.5 Reactive Combat States
- **`HIT_FLINCH` (`0.10 s` Additive):** `torso.rotation.x -0.14 rad`, alternating `torso.rotation.z +/- 0.10 rad`, `headG.rotation.x +0.12 rad`; never interrupts `Q (Main)` sweep or `W` checkout snap.
- **`CC_OVERRIDE`:** Standard `06_CHARACTER_ANIMATIONS.md` Section 6.2 curves (`cc:stun`/`cc:suppress`, `cc:airborne`, `cc:root`, `cc:charm`, `cc:fear`).
- **`RECALL` (`RECALL_MS`):** `0.00 -> 0.25 s` drops to one knee setting the 17-inch battle-laptop squarely on the opposite knee; mid-loop furiously types an urgent production hotfix (`12 Hz` finger tap, terminal screen gently pulsing `0.75 -> 0.88`); final `0.60 s` snaps laptop under arm, rises `+0.18 m` with `uRimIntensity 0.0 -> 1.85` beam ramp, and vanishes in `0.08 s`.
- **`DEATH` (`0.65 s`):** `0.00 -> 0.18 s` knees buckle backward; `0.18 -> 0.50 s` slumps cleanly to floor (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`) with battle-laptop sliding flat beside `hand_r`; `0.50 -> 0.65 s` terminal screen flashes a brief blue-screen flicker (`0.8 -> 0.1 -> 0.6 -> 0.0`), headset LED dies, and `uRimIntensity` locks to `0.0`.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 3D Champion Select Showcase (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`SWAP_ANIM_S = 0.42 s`, `HERO_Y = 0.08`, `heroScale = 1.25`):** Spawns at `HERO_Y + 0.35 m` (`scale 0.72`), drops into a sharp athletic landing crouch at `t = 0.18 s` (`sy: 0.88 -> 1.0`), plinth ring pulse, and purple-cyan `pulseRim(0x8e44ad, 1.65, 0.42)`.
- **Turntable Fidget (`5.5 s` idle timer):** Plays the Emergency Debugging Type-Burst fidget automatically with `11 Hz` keyboard tapping and screen glow pulse.
- **Q / W / E / R Preview Poses:** Clicking `W` cycles live through `main -> hotfix -> feature` on the 3D turntable, flipping the laptop clamshell, screen color, and headset LED so players can preview every branch's `Q`, `E`, and `R` animations.
- **Lock-In Signature Salute (`LOCK_ANIM_S = 0.80 s`):** Patch slams the `Enter` key, snaps the 17-inch battle-laptop clamshell shut with a crisp one-handed salute hoist onto the right shoulder, and nods toward the zooming camera synced to `pulseRim(0xf0d58a, 2.35, 0.85)` and golden calibration ring surge.

### 6.2 Quality Tier LOD & Reduced Motion Rules
| Quality Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`870 tris`), hinged laptop lid with keycap relief, headset boom mic & sticker backpack | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` | 2nd-order hoodie/pack spring + typing fidget + sprint dust; `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`870 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | 1st-order damped spring + fidgets + dust; `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`450 tris` <= `480` cap; flat key deck, simplified earcups & smooth backpack, core headset + purple hoodie + oversized laptop silhouette preserved) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Secondary springs disabled (rigidly parented); `castShadow = false` |

- **Reduced Motion (`setReducedMotion(true)`):** Clamps idle bounce/typing amplitude to `0.35x`, disables spring overshoot, disables `HIT_FLINCH` head kick, and disables sprint boot dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
- [ ] **Unlit Black-Fill Silhouette Test (18-Unit Zoom, 55-deg Pitch):** Pure black material override cleanly identifies Patch (bulky dev headset + boom mic + purple hoodie V-taper + sleek backpack + huge open 17-inch clamshell battle-laptop), distinct from `closer`, `growth`, `sprint`, and `em`.
- [ ] **6-Socket & 3-Branch Parity:** Cycling `W` (`main` / `hotfix` / `feature`) smoothly updates laptop screen hue, `lidPivot` angle, headset LED, and `STANCE_TINT` while keeping `weapon_tip` (`+0.72`) and `chest` locked across all 11 VFX variants.
- [ ] **Zero Idle Bloom Discipline:** Under `UnrealBloomPass(threshold: 1.06)`, idle terminal screen (`0.70`, `0.88` max on typing fidget) and headset LED produce zero idle bloom halo; selective bloom fires strictly during `Q`/`W`/`E`/`R` HDR peaks (`> 1.15`).
- [ ] **Zero Per-Frame Heap Allocations & Ground Pinning:** Zero allocations in `evaluatePose`; sneakers stay within `y in [-0.02, 0.03]` across `IDLE`, `LOCOMOTION`, `cc:root`, and `RECALL` with `maxDeltaAngle <= 0.45 rad/frame`.
- [ ] **Programmer-Office Theme Lock:** Software engineer Git/laptop fighter identity confirmed with zero medieval barbarian axe/armor tropes or raw emojis.
