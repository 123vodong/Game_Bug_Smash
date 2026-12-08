# Three.js 3D Character Model, PBR Material & Animation Brief: Indie (`indie`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Silhouette Matrix Lock:** [`../05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md) (Batch 4, #23)  
**Animation Contract:** [`../06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`../../prompts/indie.md`](../../prompts/indie.md)  
**Target Code Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Metadata (`shared/moba/champions.js`)
| Field | Value |
| --- | --- |
| **ID / Name / Title** | `indie` / **Indie** — *the Game Developer* |
| **Role / Lane** | Marksman / Bot |
| **Blurb** | "Ships in early access. Crits in beta." |
| **Attack Type / Range** | Ranged (`500 px` / `5.00 m` at world scale `S = 0.01`) |
| **Authoritative Color Hex** | `#9b6bff` (`0x9b6bff`) |
| **Authoritative `look` Spec** | `{ outfit: 'hoodie', hat: 'headphones', prop: 'joystick', palette: [0x9b6bff, 0x7cf7c8] }` |
| **Legacy Rig Replaced** | `LOOK.indie = ['P:round', null, null]` (generic round orb clone) |
| **VFX Brief Cross-Link** | [`../../prompts/indie.md`](../../prompts/indie.md) (`q: tumble`, `w: crashReport`, `e: savePoint`, `r: goldMaster`) |

### 1.2 Locked Archetype & Isometric Silhouette Read
- **Locked Archetype:** **`A3_PHANTOM`** (Sleek Agile Silhouette / Coiled Skirmishing Marksman)
- **Base Archetype Proportions:** `H = 1.94 / ShW = 0.84 / WaistW = 0.50 / HipY = 0.88 / ShY = 1.52 / NeckY = 1.70` (feet plane `y = 0.00`, front facing `+Z`, scaled by `CHAMP_SCALE = 0.72`).
- **Final Scale Multiplier `[H, W]`:** `[0.96, 0.94]`
- **Isometric Silhouette Read (18-Unit Camera Zoom, 55-deg Pitch):** Coiled low-stance game dev wearing **oversized studio-purple gaming headphones with glowing earcup rings** and a dark violet dev hoodie whose **unzipped cape-like rear hem (`coatTail`)** trails beneath a compact **Retro CRT/Console Backpack** with a coiled controller cord; armed in `hand_r` with a sculpted **Retro-Arcade Joystick Blaster Rig** and in `hand_l` with a glowing **Pixel-Cartridge Quick-Load Pack**. Instantly readable against `zero` (hood + forked scarf + twin daggers), `recruiter` (crimson blazer + attache blade), and `cabler` (amber hardhat + cable reel).

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)
All 6 sockets are exposed through `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` for `src/three/fx/skills/indie.js`:

| Socket Name | Rig Node Path | Authoritative Local Offset `(x, y, z)` | Primary VFX & Gameplay Consumers |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, 0.68, 0.04)` (front emitter barrel of retro arcade-stick cannon along `+Y` prop axis, projecting `+Z` under `handslot.r` `+PI/2` X-rotation) | AA low-poly sprite-bullet muzzle, Q `3000 ms` primed mint shader barrel gleam, W `Crash Report` dialog launch, Crunch `-1s Q` return spark |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.46, 0.05)` (`rot.x = +PI/2`) | Arcade blaster recoil pivot, Q empowered AA charge ring |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.46, 0.05)` (`rot.x = +PI/2`) | Pixel-cartridge reload grip, E `Save Point` floppy-disk drop gesture, R CD-ROM spin-up cue |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.34, 0.10)` (`shY - 0.18` sternum center) | Q `Tumble` curved smear shell center, E `Save Point` load-bar teleport core, R `Gold Master` golden CD-ROM halo axis |
| `head` | `torso -> headG -> head` | `(0.00, 1.88, 0.00)` (`neckY + 0.18` skull center) | Oversized gaming headphone LED crown, R orbiting framerate spark crown alignment |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | Q `300 px` roll arc floor wake, E `60 px` floppy-disk pedestal ground contact anchor |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built strictly with plain-JS Three.js r160 procedural geometries merged per articulated limb (`mergeGeometries([matteGeo, metalGeo, accentGeo], true)`), zero raw orb/cube clones, cached once per `champId` in `src/three/units/proc.js`.

| Limb Group / Node | Sculpted Three.js r160 Primitives | Material Buckets | LOD0 Triangles (`high`/`med`) | LOD1 Triangles (`low`) |
| --- | --- | --- | :---: | :---: |
| **`torso`** (Unzipped Dev Hoodie) | Narrow tapered `LatheGeometry` hoodie torso (`10` radial segments) with `+0.16 rad` coiled predatory stance, high beveled tech-hood collar nestled around neck, dark inner graphic dev-tee placket, unzipped left/right front hoodie edges (`ExtrudeGeometry` beveled), and utility hip strap. | `Mat 0` (indie-violet hoodie, dark inner tee), `Mat 1` (zipper pulls, strap clip), `Mat 2` (tiny chest pixel-heart graphic) | `208` | `108` |
| **`head`** (Oversized Studio Headphones) | Tapered `LatheGeometry` head with youthful forward-swept bangs (`ExtrudeGeometry`), crowned by **oversized studio-purple gaming headphones** (wide arched `TubeGeometry` headband + twin thick beveled circular earcups (`CylinderGeometry`) + glowing outer earcup LED rings (`TorusGeometry`) + short flip mic). | `Mat 0` (skin, hair, headphone cups/band), `Mat 1` (chrome yoke sliders), `Mat 2` (neon violet/mint earcup LED rings) | `164` | `86` |
| **`armL`** (Cartridge Arm) | Slim tapered `CylinderGeometry` hoodie sleeve (`rTop 0.105, rBot 0.088`) with thumb-hole cuff, agile forearm, and cartridge-loading hand (`handslot.l`). | `Mat 0` (sleeve/hand), `Mat 2` (wristband LED pip) | `78` | `42` |
| **`armR`** (Arcade Blaster Arm) | Matched slim hoodie sleeve + braced shooter forearm supporting the retro arcade-stick cannon (`handslot.r`). | `Mat 0` (sleeve/hand) | `76` | `42` |
| **`legL` & `legR`** (Agile Tumble Stance) | Slim dark joggers (`CylinderGeometry` tapered thigh + articulated knee + narrow cuffed ankle) and high-top retro pixel-accent sneakers (`ExtrudeGeometry` sculpted sole + ankle collar). | `Mat 0` (joggers/sneakers), `Mat 2` (neon sole piping) | `124` (`62 x 2`) | `64` (`32 x 2`) |
| **Secondary Nodes (`coatTail` + `consolePack`)** | Flowing unzipped cape-like rear hoodie hem (`coatTail` spring pivot at `y = 0.86, z = -0.22`, `ExtrudeGeometry` split notched tail with 2-frame spring sway) + compact **Retro CRT/Console Backpack** (`z = -0.28`, beveled retro cartridge bay + curved coiled controller cord looping toward `armR`). | `Mat 0` (hoodie tail, console shell), `Mat 1` (cartridge slot pins, cord clip), `Mat 2` (console power LED & cartridge glow) | `108` (`44` hem + `64` console pack) | `44` (hem welded, cord omitted) |
| **Weapons (`hand_r` + `hand_l` Props)** | Sculpted Retro-Arcade Joystick Blaster Rig (`94` tris, angled arcade fight-stick deck with chrome ball-top stick, 4 glowing fire buttons & forward pixel muzzle) + Glowing Pixel-Cartridge Quick-Load Pack (`34` tris) via `gear.js`. | `Mat 0`, `Mat 1`, `Mat 2` | `128` | `70` |
| **TOTAL** | **All limbs merged by material slot (`<= 3` draw calls)** | **3 pooled PBR roles (`bs-champ-rim-v1`)** | **`886 tris` (`<= 900`)** | **`456 tris` (`<= 480`)** |

- **Draw-Call Budget:** `<= 3` draw calls on `high`/`med` (`3` pooled PBR roles + shared ground ring); `1` draw call on `low` (`lite: true`).
- **Baked Vertical Vertex-AO Gradient:** Smooth vertex-color darkening baked from `0.72` at hoodie hem, inner console crevices, and sneaker soles up to `1.00` at oversized headphones, collar, and arcade-stick deck.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

All 3 materials use `MeshStandardMaterial` with `RoomEnvironment` IBL and `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`).

| Material Slot | Role & Surface Coverage | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective Bloom Rule (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Deep indie-violet unzipped dev hoodie (`#322254`), dark joggers & console shell (`#1f222e`), matte headphone earcups (`#291d45`), matte skin/hair | `#322254`, `#1f222e`, `#291d45` | `0.84` | `0.00` | `0.35` | `emissive: 0x000000`, `emissiveIntensity: 0.0`. Dark violet-indigo silhouette makes the neon arcade buttons and headphone rings read crisply. |
| **Mat 1 (`metal`)** | Brushed dark-chrome arcade joystick shaft, ball-top ferrule, pixel-cartridge edge connector pins, headphone yoke sliders (`#8e9aa8`) | `#8e9aa8` | `0.34` | `0.84` | `0.85` | `emissive: 0x000000`, `emissiveIntensity: 0.0`. Metallic highlights pick out the joystick stick and cartridge contacts. |
| **Mat 2 (`accent`)** | Neon-violet headphone LED rings & joystick bezel (`#9b6bff`), mint-green arcade fire buttons & cartridge label (`#7cf7c8` / `#7cf888`), golden `Gold Master` pulse (`#ffd23f`) | `#9b6bff`, `#7cf7c8`, `#ffd23f` | `0.12` | `0.10` | `1.00` | **Idle:** `#9b6bff` / `#7cf7c8` @ `0.78` linear (`< 0.90`, zero idle bloom halo). **Active Casts:** Q/W/E peak `1.45 - 1.85` (`> 1.15`, Q empower sustains mild `1.15` barrel gleam on `weapon_tip` until consumed); **R (`Gold Master`)** climax peak `2.30` (`#ffd23f` / `#fffce0`). |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) State Tints
- **Idle:** `uRimIntensity = 0.0`.
- **Hover / Target Highlight:** `uRimColor = 0x9b6bff`, `uRimIntensity = 0.45`.
- **Q (`Tumble`):** `pulseRim(0x9b6bff, 1.4, 0.30 s)`; weapon barrel holds mint `#7cf7c8` empower shimmer until next AA fires (`<= 3000 ms`).
- **W (`Crash Report`):** `pulseRim(0xff535a, 1.4, 0.30 s)`.
- **E (`Save Point`):** `pulseRim(0x7cf7c8, 1.5, 0.35 s)` on both plant and load-save teleport.
- **R (`Gold Master`):** `pulseRim(0xffd23f, 2.0, 0.50 s)`, sustaining a subtle `0.35` golden rim tint across the `7000 ms` buff window.

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

### 4.1 Primary Weapon (`hand_r`): Retro-Arcade Joystick Blaster Rig
- **3D Construction:** Sculpted ergonomic slanted arcade fight-stick housing (`0.42 m` long x `0.24 m` wide, beveled `ExtrudeGeometry`, `Mat 0` dark casing) topped by a dark-chrome joystick shaft + glowing violet ball-top (`Mat 1` + `Mat 2`), `4` inset glowing mint/violet arcade action buttons (`Mat 2`), and a forward-protruding rectangular retro pixel-cannon muzzle (`+0.68` local prop Y).
- **Socket Anchor:** `weapon_tip` locks to `(0, 0.68, 0.04)` at the pixel-cannon muzzle for AA sprite bullets, Q empower gleam, and W Crash Report dialog launches.

### 4.2 Off-Hand Prop (`hand_l`): Pixel-Cartridge Quick-Load Pack
- **3D Construction:** Classic notched retro game cartridge (`0.18 m x 0.16 m`, `Mat 0` purple plastic shell, `Mat 1` exposed metallic gold-chrome edge pins, `Mat 2` glowing mint `"v0.9 BETA"` label strip) held ready in `handslot.l` for quick reload snaps and E Save Point deployment.

### 4.3 Dorsal Silhouette Anchors (`coatTail` + `consolePack`)
- **Retro CRT/Console Backpack:** Compact beveled retro console unit strapped high between the shoulders (`z = -0.28`) with a miniature glowing power LED and a curved coiled controller cord sweeping around the right waist toward the arcade blaster.
- **Unzipped Hoodie Hem (`coatTail`):** Split cape-like rear hoodie tail (`A3_PHANTOM` signature) fluttering dynamically during sprints and Q dodge-rolls.

### 4.4 Live Buff Visual States (Zero Stance Swap)
- **No Stance Swap:** Indie operates in a single agile Marksman stance.
- **Live Kit Visual Toggles:**
  - *Q Empower Active (`<= 3000 ms`):* Arcade cannon muzzle (`weapon_tip`) shifts from violet `#9b6bff` (`0.78`) to primed mint `#7cf7c8` (`1.15`) until the empowered AA fires.
  - *R `Gold Master` Active (`7000 ms`):* Headphone LED rings and arcade buttons shift to gold `#ffd23f` (`1.25` mild gleam) synced with the spinning golden CD-ROM halo and `64`-spark flock in `indie.js`.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` recovery).

### 5.1 Ground-Pinned `IDLE` & Signature Office-Prop Fidget
- **Base `A3_PHANTOM` Idle:** `2.4 s` coiled low-stance breathing (`sy: +/- 0.016`, `hipsY -0.06`, torso `+0.15 rad`), feet strictly ground-pinned (`y = 0.00`), subtle headphone music head-nod (`+/- 4 deg`), unzipped hoodie tail (`coatTail`) swaying in a slow `0.7 Hz` figure-8 ambient breeze.
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration — Arcade Joystick Double-Flick):** Indie pulls the retro arcade blaster up slightly, snaps a rapid "Up-Up-Down-Down" double-flick on the joystick with `hand_l`, mashes two mint arcade buttons (brief `0.78 -> 0.88` non-blooming button blink), and drops back into coiled kiting stance (cancels in `0.08 s` on input).

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- **Walk (`70 - 259 px/s`):** Coiled nimble kiting step (`6.5 + speed * 0.015 rad/s`), `+0.11 rad` lean, arcade blaster kept angled forward for instant orb-walking.
- **Run (`260 - 419 px/s`):** Agile dart-like marksman run (`8.5 + speed * 0.016 rad/s`), `+0.22 rad` forward crouch, high knee clearance (`0.72 rad`), unzipped hoodie tail (`coatTail`) streams backward via 2nd-order spring (`omega = 14, zeta = 0.72`, capped `+/- 0.65 rad`).
- **Haste Sprint (`>= 420 px/s`):** Deep `A3_PHANTOM` `+0.34 rad` forward lean with `armL` swept back, `0.04` Z-stretch, rapid stride cadence, subtle boot dust puffs at `feet` (`high`/`med` quality).

### 5.3 `BASIC_ATTACK` (`RANGED_RIFLE_SNAP`, `0.28 s` nominal scaled inversely by AS / R `+25% AS`)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `easeInQuad`):** Two-hand braced aim along `+Z` (joystick flicked forward), synced to the VFX `25 ms` trigger-snap hold on `weapon_tip`.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Crisp axial blaster kickback (`-0.14 m` barrel recoil + `0.18 rad` muzzle climb) firing the tumbling low-poly sprite bullet at `p = 0.36`; lower body kites uninterrupted during attack frames.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Snappy re-sight settle built to read cleanly even under R `Gold Master` `+25% AS`.

### 5.4 Per-Slot `Q`, `W`, `E`, `R` Cast Archetypes & 5-Beat VFX Sync
| Slot & Skill (`fx`) | Cast Archetype | Beat 1-2 Wind-Up & Telegraph Pose | Beat 3 Hold (`holdDip`) & Climax Frame | Beat 4-5 Recovery & Hooks |
| --- | :---: | --- | --- | --- |
| **Q — Tumble** (`tumble`) | `cast_dash` | Compressed forward dodge-roll crouch (`hipsY -0.13 m`, torso `+0.34 rad`) aligning along `300 px` roll vector. | **`40 ms` tuck-in hold** -> crisp acrobatic horizontal forward tuck (`torso pitch +0.55 rad`, `sz: 1.12, sy: 0.90`) streaking inside the curved violet smear shell (`160 ms` roll). | Immediate low combat pop-up (`0.12 s`) with `weapon_tip` snapping forward primed in mint shader gleam for instant AA reset. `pulseRim(0x9b6bff, 1.4, 0.30)`, `triggerCastRecoil('q', 0.38)`. |
| **W — Crash Report** (`crashReport`) | `cast_thrust` | Back-foot plant, shoulder coil `-0.42 rad`, `hand_r` arcade blaster drawn close to hip aiming along `900 x 80 px` piercing corridor. | **`50 ms` modal-chime hold** -> sharp forward recoil thrust (`armR -1.65 rad`, `prop pz +0.26`, torso `+0.24 rad`) launching the flying 3D `"FATAL ERROR"` dialog box. | Brisk draw-back settle (`0.14 s`) seamlessly chaining back into kiting AAs. `pulseRim(0xff535a, 1.5, 0.32)`, `triggerCastRecoil('w', 0.42)`. |
| **E — Save Point** (`savePoint`) | `cast_slam` | *Plant:* Quick knee drop (`hipsY -0.09 m`), `hand_l` raises pixel-cartridge / floppy-disk token (`armL -2.1 rad`). *Recast:* Brief rigid freeze at `(x0, y0)` as mint load-bar zips across `chest`. | **`55 ms` save-chime hold (plant) / `60 ms` load-bar snap hold (recast)** -> crisp downward stamp (`armL -> +0.75 rad`) planting the `60 px` rotating floppy pedestal; on recast, snaps instantly to `(x1, y1)` in upright arrival crouch. | Clean spring-up recovery (`0.14 s`). `pulseRim(0x7cf7c8, 1.6, 0.36)`, `triggerCastRecoil('e', 0.44)`. |
| **R — Gold Master** (`goldMaster`) | `cast_channel` | Both hands draw inward to `chest` (`armL/armR -1.40 rad`), subtle `0.06 m` levitation and `18 Hz` charge vibration as prototype CD-ROM spins up. | **`85 ms` gold-disc spin-up hold** inward compression (`scale 0.94`) -> explosive dual-arm fling outward (`armL/armR -2.30 rad`, chest flare) unleashing the spinning golden CD-ROM halo, 64-spark flock, and immediate Q reset. | Snappy kiting-stance landing (`0.16 s`) primed for rapid 2-hit Crunch cadence. `pulseRim(0xffd23f, 2.1, 0.55)`, `triggerCastRecoil('r', 0.48)`. |

### 5.5 Reactive Combat States
- **`HIT_FLINCH` (`0.10 s` Additive):** Upper torso kicks `-0.14 rad` pitch / `+/- 0.10 rad` roll, oversized headphones bob `+0.12 rad` without halting kiting stride or attack timing.
- **CC Overrides (`cc:*` tags, `0.10 s` cross-fade):** Full standard CC overrides (`cc:stun`/`cc:suppress`, `cc:airborne` with `0.12 s` landing squash, `cc:root`, `cc:charm`, `cc:fear`).
- **`RECALL` (`RECALL_MS`):** Drops cleanly onto one knee (`0.00 - 0.25 s`), unclips his retro arcade fight-stick into his lap and rapidly taps combo inputs testing a live build (`0.25 -> RECALL_MS - 0.60 s`), then pumps one fist and levitates `+0.18 m` under a `uRimIntensity 0.0 -> 1.85` violet-mint upload beam.
- **`STANCE_SWAP`:** Not applicable (`indie` has no stance-swap ability).
- **`DEATH` (`0.65 s`):** Knee buckle (`0.00 - 0.18 s`), slump to floor (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`), arcade blaster clatters beside `hand_r`, and `Mat 2` headphone rings + console power LED + arcade buttons flicker twice (`0.78 -> 0.10 -> 0.55 -> 0.0`) like a sudden game crash before powering down cleanly.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 `champ-stage3d.js` Showcase Hooks
- **Hero Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` (`easeOutBack`), lands at `t = 0.18 s` in a springy coiled gamer crouch (`sy: 0.88 -> 1.0`), plinth ring pulse, and `pulseRim(0x9b6bff, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Automatically executes Indie's arcade-joystick double-flick combo and rapid button-mash test.
- **Q / W / E / R Preview Poses (`triggerPose(slot)`):** Plays `cast_dash` acrobatic roll tuck (Q), `cast_thrust` Crash Report recoil fire (W), `cast_slam` Save Point cartridge stamp (E), and `cast_channel` Gold Master halo flare (R) with `triggerCastRecoil(slot, 0.32)`.
- **Lock-In Signature Salute (`0.75 s`, `LOCK_ANIM_S = 0.80 s`):** Indie slams his `hand_l` pixel cartridge firmly into the arcade blaster slot, slides one headphone earcup slightly back with a confident nod, aims the joystick cannon cleanly toward camera, and fires `pulseRim(GOLD_HEX, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion Contract
| Quality Tier | Mesh & Triangle Budget | Materials & Secondary Motion | Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 coiled hoodie, oversized LED headphones, `coatTail`, retro console pack + coiled cord, arcade blaster + cartridge (`886 tris`, `<= 3` draw calls) | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` + 2nd-order `coatTail` spring + idle arcade fidget | `castShadow = true` (`2048` map) |
| **`med`** | Full LOD0 (`886 tris`, `<= 3` draw calls) | 3-role PBR + IBL + Fresnel rim + 1st-order damped `coatTail` spring | `castShadow = true` (`1024` map) |
| **`low` (`lite: true`)** | Simplified LOD1 (`456 tris <= 480`, coiled cord/cartridge pins/earcup micro-rings omitted, `coatTail` welded) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled, springs disabled | `castShadow = false` |

- **`setReducedMotion(true)`:** Scales breathing/fidget amplitude to `0.35x`, disables `coatTail` spring overshoot, disables hit-flinch head kick, and disables sprint dust puffs.

### 6.3 5-Point Visual & Technical Verification Checklist
1. **Unlit Black-Fill Silhouette Test (18-Unit Isometric Zoom):** Verify oversized studio headphones, coiled narrow `A3_PHANTOM` stance, unzipped hoodie tail, retro console backpack, and angled arcade-stick blaster read clearly without color against `zero`, `recruiter`, and `cabler`.
2. **6-Socket VFX Alignment Audit:** Verify `weapon_tip` fires AA sprite bullets and W Crash Reports (plus holds Q mint barrel gleam), `hand_l` drops E Save Point floppy pedestal, `chest` centers Q smear shell and R CD-ROM halo, and `feet` grounds Q roll wake and E beacon.
3. **Zero Idle Bloom Verification:** Confirm `Mat 2` headphone LED rings, console power LED, and arcade buttons (`0.78 < 0.90`) emit zero white bloom halo when idle under `UnrealBloomPass(threshold: 1.06)`, blooming strictly during active casts (`> 1.15`, peak `2.30` on R).
4. **Zero Per-Frame Heap Allocations & Smooth Blend Gate:** Confirm `0` runtime allocations in `evaluatePose()`, smooth blending (`maxDeltaAngle <= 0.45 rad/frame`), and ground-pinned feet `y in [-0.02, +0.03]`.
5. **Programmer-Office Theme Lock:** Confirm gaming headphones, unzipped dev hoodie, retro console backpack, arcade joystick cannon, and pixel game cartridge completely replace the legacy generic `P:round` orb clone.
