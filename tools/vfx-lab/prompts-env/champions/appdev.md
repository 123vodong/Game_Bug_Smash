# Three.js 3D Champion Model, PBR Material & Animation Brief — Swipe (`appdev`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Archetype Matrix:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Contract:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)  
**Companion 5-Beat VFX Brief:** [`appdev.md`](../../prompts/appdev.md)  
**Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)
- **ID / Display Name / Title:** `appdev` / **Swipe** / *"the App Developer"*
- **Role / Lane:** Marksman / Bot
- **Attack Type / Range:** `ranged` / `500 px` (`5.00` scene units at `S = 0.01`)
- **Primary Hex:** `#ff4fa3` (`0xff4fa3`)
- **Authoritative `look` Contract:** `outfit: 'tshirt'`, `hat: 'beanie'`, `prop: 'phone'`, `palette: [0xff4fa3, 0x222222]` (app-store hot pink + matte obsidian streetwear)
- **Magazine / Active-Reload Contract (`kit.res`):** `{ key: 'ammo', max: 6, start: 6, gainPerSec: 0, show: 'ammo' }` synced live via `TeamChamp.buffs` tag `kit:ammo:<0..6>` and `reload` / `reloadEnd` wire events (`1700 ms` reload, `40-60%` Gold Perfect window -> `+35% AS / +20% MS` `3000 ms`, `500 ms` Jam penalty on missed timing).
- **Theme Lock:** Mobile app developer slinging last year's flagship phones mid-fight — slouchy magenta knit beanie with pom, layered obsidian streetwear graphic tee, oversized holographic **Smartphone Rail-Launcher** with thumb-flick rail grip, `hand_l` quick-reload stylus magazine clip hosting a live `0-6` holographic app-dock ammo counter, and an asymmetric shoulder floating app-icon carousel arc. Replaces the legacy raw-cube `P:block` template.

### 1.2 Locked Archetype & Isometric Silhouette Read
- **Archetype ID:** `A5_MARKSMAN` (Precision Ranged / Tech-Gadgeteer)
- **Base Proportions (`H / ShW / WaistW / HipY / ShY / NeckY`):** `1.98 / 0.92 / 0.58 / 0.86 / 1.56 / 1.74`
- **Final Scale Multiplier `[H, W]`:** `[1.06, 0.95]` (applied atop `CHAMP_SCALE = 0.72`; feet locked at `y = 0.00`, facing `+Z`)
- **18-Unit Isometric Read (`FOV 32 deg`, `pitch 55 deg`):** Crisp streamlined three-quarter marksman posture (`torso yaw -0.22 rad`) crowned by a tilted slouchy knit beanie + pom, an unmistakable forward-extending glowing **Oversized Smartphone Rail-Launcher** projecting past the `+Z` profile, a live `0-6` glowing app-tile magazine stack beside `hand_l`, and a curved 3-tile **Floating App-Icon Carousel Arc** orbiting asymmetrically over the left shoulder.

### 1.3 Unified 6-Socket Compatibility Contract (100% Phase 1 VFX Parity)
All 6 sockets match [`../../prompts/appdev.md`](../../prompts/appdev.md) without offset drift across rapid `Q`/`W`/`R` fire or `E` backsteps:

| Socket | Rig Node Path | Local Offset `(x, y, z)` | Primary VFX Consumers (`src/three/fx/skills/appdev.js`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propPhoneLauncher -> topEdgeTip` | `(0.00, 0.68, 0.00)` at top bezel muzzle | `AA` phone-card toss, `Q` Push Notification dart launch, `W` 3-phone Burst Update muzzle, `R` 7-phone App Store Launch apex |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(0.00, -0.30, 0.06)` (rotX `+PI/2`) | Ergonomic thumb-flick rail grip, `E` touchscreen swipe spark & jam smoke sputter |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(0.00, -0.30, 0.08)` (rotX `+PI/2`) | Quick-reload stylus magazine clip, live `0-6` holographic app-dock ammo pip stack, `E` reload tray brace |
| `chest` | `hips -> torso -> chest` | `(0.00, 1.38, 0.08)` | `E` curved holographic glass touchscreen swipe-back arc, Perfect Reload gold overdrive aura |
| `head` | `torso -> headG -> head` | `(0.00, 1.88, 0.00)` | Slouchy beanie & pom anchor, `E` gold timing-bar lock glint or crimson jam error icon |
| `feet` | `this.root` (ground-clamped) | `(0.00, 0.04, 0.00)` | `E` `220 px` backstep heel-skid touch ripple, `R` 7-phone launch recoil floor wave |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Built in plain ES-module Three.js r160 (`proc.js` + `gear.js`). Replaces raw `P:block` rectangles with tapered streetwear contours, chamfered titanium phone rail hardware, and a live instanced/grouped `0-6` ammo dock.

| Limb / Rig Node | Plain-JS Three.js r160 Primitives (Zero Box Clones) | Triangle Count (LOD0) | Material Groups |
| --- | --- | :---: | :---: |
| `torso` (`hips -> torso`) | Streamlined layered streetwear tee torso (`LatheGeometry` `10` segs with lower hem flare over dark long-sleeve underlayer), diagonal crossbody tech-sling strap (`ExtrudeGeometry` beveled belt + metallic clasp), rear belt clip dock | `195 tris` | `matte`, `metal`, `accent` |
| `head` (`torso -> headG`) | Sculpted `LatheGeometry` head (`10` segs), slouchy tilted magenta knit beanie (`LatheGeometry` `10` segs curved back + ribbed cuff rim + faceted spherical knit pom-pom `IcosahedronGeometry` detail `1`), subtle wireless earbuds | `150 tris` | `matte`, `metal` |
| `armR` + `propPhoneLauncher` | Tapered layered sleeve & forearm (`CylinderGeometry` `8` segs), oversized **Holographic Smartphone Rail-Launcher** (`ExtrudeGeometry` chamfered satin-titanium frame `0.30 x 0.62 x 0.07` mounted on an angled ergonomic thumb-flick rail grip, triple-lens camera bump on rear, glowing OLED bezel screen + raised notification-badge dot at top edge `+0.68`) | `175 tris` | `matte`, `metal`, `accent` |
| `armL` + `ammoDock` | Tapered sleeve & forearm (`8` segs), sleek brushed-titanium quick-reload stylus magazine clip (`CylinderGeometry` `6` segs) + `6` miniature beveled rounded-square **Holographic App-Dock Ammo Pips** (`ammoPips[0..5]` toggled cleanly by `kit:ammo:<0..6>`) | `120 tris` | `matte`, `metal`, `accent` |
| `orbitFocus` (Left Shoulder Arc) | Asymmetric curved shoulder halo holding `3` sleek beveled floating app-icon tiles (`ExtrudeGeometry` rounded-square badges suspended along a `70 deg` arc above left shoulder, spring-tracked to torso) | `85 tris` | `metal`, `accent` |
| `legL` + `legR` | Tapered streetwear cargo joggers (`CylinderGeometry` `8` segs, articulated hip + knee pivots) + chunky modern high-top sneakers with beveled sole accents | `125 tris` | `matte`, `accent` |
| **Total (LOD0 High/Med)** | **6 articulated limbs + `propPhoneLauncher` + `ammoDock` + shoulder `orbitFocus`** | **`850 tris`** (budget `<= 900`) | **`<= 3` draw calls** |

- **Vertex-AO Bake Rule:** Smooth normals computed pre-merge; vertical AO baked from `0.73` at sneaker soles, tee hem underside, and arm pits to `1.00` at beanie pom, shoulder icon tiles, and titanium phone frame top bevel.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

All 3 materials share one compiled shader program patched via `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`).

| Material Slot | Assigned Surfaces | Base Hex | `roughness` | `metalness` | `envMapIntensity` | Emissive / Selective Bloom Rule (`threshold: 1.06`) |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Hot-pink slouchy knit beanie & pom, matte obsidian streetwear graphic tee & joggers, sneaker rubber, thumb-flick grip sleeve | `#ff4fa3` (hot-pink beanie/trim), `#222222` (obsidian tee/joggers), `#16161c` (phone grip) | `0.84` | `0.00` | `0.35` | `0x000000` idle; vertex-color vertical AO (`0.73 -> 1.00`). |
| **Mat 1 (`metal`)** | Satin titanium smartphone launcher frame & camera bezel, crossbody sling clasp, stylus reload clip, icon-tile rims | `#aeb8c4` (satin titanium), `#74808e` (camera bezel) | `0.28` | `0.86` | `0.85` | `0x000000` idle; sleek polished bevel catchlights along the oversized smartphone edge. |
| **Mat 2 (`accent`)** | App-store OLED smartphone screen, top red-pink notification dot, `0-6` holographic app-dock ammo pips, floating shoulder app-icon arc | `#ff4fa3` (OLED UI), `#ffffff` (notification highlight), shifts `#fff3a8` gold on Perfect Reload or `#ff3b3b` on Jam | `0.10` | `0.12` | `1.00` | **Idle `< 0.90`:** `emissiveIntensity = 0.78` (zero idle bloom halo under `threshold: 1.06`). **Active Cast Peak `> 1.15`:** ramps to `1.70` on `Q`/`W`, `2.00` gold on `E` Perfect Reload, and `2.20` on `R` App Store Launch climax. |

### Reactive Fresnel Rim (`bs-champ-rim-v1`) Tint Contract
- **Idle:** `uRimIntensity = 0.0`.
- **Perfect Reload Overdrive (`E`, `3000 ms`, `+35% AS / +20% MS`):** Warm gold Fresnel rim tint (`#fff3a8`, `0.55` sustained pulse) signaling boosted fire rate.
- **Jam Penalty (`E`, `500 ms`):** Flickering crimson-orange rim (`#ff3b3b`, `0.90` stutter) matching hand smoke sputter.
- **Skill Pulses:** `AA` (`0xff4fa3`, `0.85`, `0.12 s`), `Q` (`0xff4b83`, `1.1`, `0.16 s`), `W` (`0xff2965`, `1.3`, `0.22 s`), `E` (`0xff4fa3` start / `0xfff3a8` perfect / `0xff3b3b` jam, `1.2-1.8`, `0.24 s`), `R` (`0xff2965`, `2.0`, `0.35 s`).

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` — Oversized Smartphone Rail-Launcher):**
   - Oversized flagship smartphone (`0.30 x 0.62`) locked onto an angled forward-pointing thumb-flick rail chassis so the glossy `#ff4fa3`/`#ffffff` OLED screen faces up toward the 55-deg isometric camera. Top bezel hosts the `weapon_tip` muzzle (`+0.68`) where phone cards, notification darts, 3-phone fans, and 7-phone rocket volleys launch.
2. **Off-Hand Tool & Live Magazine Dock (`hand_l` — Stylus Magazine Clip + `0-6` App-Dock Pips):**
   - Brushed-titanium quick-reload stylus grip paired with `6` floating rounded-square app-icon pips (`ammoPips[0..5]`) driven directly by `kit:ammo:<0..6>`:
     - *Loaded (`2-6` ammo):* Matching count `0..ammo-1` visible in glossy `#ff4fa3` (`0.78` non-blooming idle glow); spent pips hidden cleanly.
     - *Low Magazine (`ammo === 1`):* Remaining single pip blinks briskly amber-pink (`3 Hz`), signaling `W` (`min: 2` ammo) is unavailable.
     - *Empty (`ammo === 0`):* All 6 pips dim to dark `#330d22` wireframe outline with muted low-battery pulse until `E (Swipe Left)` completes.
     - *Reloading (`E` active, `1700 ms`):* Pips sweep progressively into place across the curved glass touchscreen arc; snap all `6/6` blazing `#fff3a8` gold on Perfect (`40-60%`), or jitter crimson on Jam (`500 ms`).
3. **Shoulder Silhouette Anchor (`orbitFocus` — Floating App-Icon Carousel Arc):**
   - Three sculpted beveled rounded-square app badges hover in an asymmetric `70 deg` arc over the left shoulder (`orbitFocus` bobbing `+/- 0.03 m`), fanning tighter during `W (Burst Update)` and `R (App Store Launch)` — visually separating Swipe cleanly from `tester` (visor + caliper rifle + drone), `cache` (snapback + USB carbine), `clip` (cinema camera + ring light), and `viral` (selfie-stick gimbal).

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` stride/recovery).

### 5.1 Ground-Pinned `IDLE` & Office-Prop Fidget
- **Archetype Posture (`A5_MARKSMAN`):** High-top sneakers pinned rigidly to `y = 0.00`, three-quarter sideways firing stance (`torso yaw -0.22 rad`), `2.3 s` breathing period (`sy: +/- 0.016`), smartphone launcher braced cleanly along chest-shoulder line while `hand_l` hovers the live `0-6` app-dock pips. Shoulder `orbitFocus` carousel hovers gently `+/- 0.03 m`. Under Perfect Reload Overdrive (`3000 ms`), cadence tightens `+20%` with golden screen/heel glint.
- **Signature Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.5 s` duration, `0.08 s` cancel blend):**
  - *Notification Check & Scroll Flick:* Snaps smartphone launcher up to eye-line (`0.00 -> 0.28 s`), executes two sharp thumb-scroll swipes across the OLED screen (`0.40 s`, `0.72 s`, `2`-frame wrist follow-through) as a shoulder icon tile spins `180 deg`, shakes head briefly with a quick non-blooming notification LED blink (`0.78 -> 0.88`), and snaps back to firing stance.

### 5.2 `LOCOMOTION` (Walk / Run / Haste Sprint)
- **Walk (`70 - 259 px/s`):** Relaxed streetwear stride (`freq = 6.5 + speed * 0.015`, lean `0.07 rad`, arm/leg swing `0.42 / 0.50 rad`, bob `0.04 m`), glancing over phone screen.
- **Run (`260 - 419 px/s`):** Agile kiting marksman sprint (`freq = 8.5 + speed * 0.016`, lean `0.17 rad`, arm/leg swing `0.82 / 0.90 rad`, knee lift `0.72`, bob `0.085 m`), upper torso cleanly decoupled to keep phone launcher aimed smoothly during attacks.
- **Haste Sprint (`>= 420 px/s`, e.g. Perfect Reload `+20% MS` + Overtime):** Low sprinter kite lean (`0.27 rad`, `sz: 1.04`), crisp sneaker dust puffs at `feet` every half-stride (`high`/`med` only). Teleport filter `TELEPORT_PX = 500`.
- **Secondary Spring (`omega = 14 rad/s`, `zeta = 0.72`):** Beanie slouch/pom, crossbody sling tail, and shoulder `orbitFocus` tiles lag `2` frames behind motion and turn velocity, clamped at `+/- 0.50 rad`.

### 5.3 `BASIC_ATTACK` (`RANGED_RIFLE_SNAP` — 3-Beat Thumb-Flick Launch)
- **Duration:** `0.28 s` (scaled inversely with Attack Speed), firing `500 px` smartphone-card bolt from `weapon_tip` without consuming `kit:ammo`.
  1. **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `25 ms` thumb flick):** Two-hand braced aim along `+Z`, sharp right-thumb cocking flick across phone rail; OLED bezel glints `#ffe6f4`.
  2. **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Crisp axial kickback (`-0.14 m` launcher recoil + `+0.18 rad` bezel climb, bolt emitted at `p = 0.36`, `atkRecoil -0.14 m`).
  3. **Beat C — Follow-Through (`p: 0.52 -> 1.00`, `easeInOutSine`):** Rapid re-sight settle while lower body continues kiting seamlessly.

### 5.4 Per-Slot `Q / W / E / R` Cast Archetypes & 5-Beat VFX Sync

| Slot | Skill Name | Cast Archetype | Beat 1-2 Wind-Up & Telegraph | Beat 3 Pre-Impact Hold (`holdDip`) & Climax | Beat 4-5 Payload & Recovery | Rim & Recoil Hooks |
| :---: | --- | --- | --- | --- | --- | --- |
| **Q** | Push Notification (`projectile`, `1` ammo, `cd 0.8 s`) | `cast_thrust` | Quick side-draw flick pulling `1` glowing ammo pip from `hand_l` dock into phone rail (`0-35 ms`, `-0.35 rad` shoulder coil). | `40 ms` crisp thumb-release pause -> razor-fast `+Z` extension (`armR -1.65 rad`, `prop pz +0.26`, `torso +0.22 rad`) firing notification dart. | Rapid draw-back re-sight (`0.12 s`) built for `0.8 s` chain cadence. | `pulseRim(0xff4b83, 1.3, 0.22)`, `triggerCastRecoil('q', 0.35)` |
| **W** | Burst Update (`projectile`, `3`-fan `24 deg`, `2-3` ammo) | `cast_channel` | Fans `3` glowing phone silhouettes across `weapon_tip` while drawing `2` or `3` pips from `hand_l` (`0-45 ms`, both hands inward to `chest`). | `55 ms` carousel cock pause (`scale 0.95`) -> explosive outward braced discharge (`armR` locked forward, `armL` flaring left) across `24 deg`. | Recoil absorb (`0.15 s`) with glowing update-bar follow-through (`0.16 s` settle). | `pulseRim(0xff2965, 1.6, 0.32)`, `triggerCastRecoil('w', 0.42)` |
| **E** | Swipe Left (`reload`, `220 px` backstep, `1700 ms`, `40-60%` Perfect / `500 ms` Jam) | `cast_sweep` | Flicks `hand_r` sharply left across `chest` while kicking off forward foot (`0-40 ms`, `-1.10 rad` coil). | `50 ms` glass swipe-back tension pause -> smooth `220 px` backstep swipe sweep (`120 deg` torso whip). **Active Reload Outcomes:** *Perfect (`40-60%`):* snappy finger-snap lock + golden flourish; *Jam:* `500 ms` frustrated double-shake hitting jammed launcher; *Passive:* clean `1700 ms` slide-click settle. | Clean return to kiting stance (heightened cadence during `3000 ms` Perfect Overdrive). | `pulseRim(0xff4fa3 / 0xfff3a8 / 0xff3b3b, 1.5-1.9, 0.36)`, `triggerCastRecoil('e', 0.38)` |
| **R** | App Store Launch (`projectile`, `7`-fan `50 deg`, dumps `1-6` ammo) | `cast_channel` | Sweeps all remaining `1-6` ammo pips from `hand_l` dock into fanned launcher rack (`armL/armR -1.45 rad`, `18 Hz` charge vibration, `0-70 ms`). | `90 ms` launch-button press silence (`scale 0.93`) -> explosive dual-arm fling outward & heavy recoil brace (`torso pitch -0.18 rad`, `atkRecoil -0.22 m`) unleashing 7-phone rocket barrage + `70` 5-star shards. | Recoil skid recovery (`0.20 s`) leaving `ammoDock` visibly Empty (`0/6`). | `pulseRim(0xff2965, 2.1, 0.52)`, `triggerCastRecoil('r', 0.52)` |

### 5.5 Reactive Combat States
- **`HIT_FLINCH` (`0.10 s` Additive):** `torso.rotation.x -0.14 rad`, `torso.rotation.z +/- 0.10 rad`, `headG.rotation.x +0.12 rad`; never stalls kiting footwork or `E` reload bar progression.
- **`CC_OVERRIDE`:** Standard `06_CHARACTER_ANIMATIONS.md` Section 6.2 curves (`cc:stun`/`cc:suppress`, `cc:airborne`, `cc:root`, `cc:charm`, `cc:fear`).
- **`RECALL` (`RECALL_MS`):** `0.00 -> 0.25 s` drops into a casual streetwear crouch on one knee; mid-loop holds smartphone launcher horizontally with both hands, frantically tapping through a live app-store release checklist while `orbitFocus` icons spin slowly above; final `0.60 s` hops up `+0.18 m` with `uRimIntensity 0.0 -> 1.85` beam ramp and vanishes in `0.08 s`.
- **`DEATH` (`0.65 s`):** `0.00 -> 0.18 s` knees buckle and phone slips upward slightly; `0.18 -> 0.50 s` collapses cleanly (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce at `p = 0.78`) with launcher landing face-up beside `hand_r`; `0.50 -> 0.65 s` OLED screen and `ammoDock` pips flicker twice (`0.78 -> 0.1 -> 0.5 -> 0.0`) like a `0%` battery shutoff and extinguish completely.

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 3D Champion Select Showcase (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`SWAP_ANIM_S = 0.42 s`, `HERO_Y = 0.08`, `heroScale = 1.25`):** Spawns at `HERO_Y + 0.35 m` (`scale 0.72`), lands stylishly on plinth at `t = 0.18 s` with `0.14 s` knee-compression bounce (`sy: 0.88 -> 1.0`), plinth ring pulse, and hot-pink `pulseRim(0xff4fa3, 1.65, 0.42)`.
- **Turntable Fidget (`5.5 s` idle timer):** Plays the Notification Check & Scroll Flick fidget automatically while the `6/6` app-dock pips and shoulder icon carousel orbit smoothly.
- **Q / W / E / R Preview Poses:** Clicking skill icons runs exact mapped poses (`Q` quick-draw thrust, `W` 3-phone fan channel, `E` Swipe Left backstep + gold Perfect Reload snap, `R` 7-phone App Store Launch recoil brace) with live ammo-pip feedback.
- **Lock-In Signature Salute (`LOCK_ANIM_S = 0.80 s`):** Swipe flips the smartphone launcher once in `hand_r`, swipes upward across the OLED screen to pop the floating shoulder app icons into a bright fan, and strikes a relaxed sideways marksman pose toward the zooming camera, synced to `pulseRim(0xf0d58a, 2.35, 0.85)` and golden ring surge.

### 6.2 Quality Tier LOD & Reduced Motion Rules
| Quality Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`850 tris`), sculpted beanie + pom, camera-bump titanium phone, `6` live ammo pips & `3`-tile shoulder carousel | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` | 2nd-order beanie/sling/carousel spring + scroll fidget + sprint dust; `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`850 tris`) | 3-role PBR + IBL + `bs-champ-rim-v1` | 1st-order damped spring + fidgets + dust; `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`430 tris` <= `480` cap; low-seg beanie, flat phone back, simplified 2-tile shoulder arc, `0-6` ammo pips retained as crisp flat quads) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim disabled | Secondary springs disabled (rigidly parented); `castShadow = false` |

- **Reduced Motion (`setReducedMotion(true)`):** Clamps idle breathing/fidget amplitude to `0.35x`, disables spring overshoot, disables `HIT_FLINCH` head kick, and disables sprint dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
- [ ] **Unlit Black-Fill Silhouette Test (18-Unit Zoom, 55-deg Pitch):** Pure black material override unambiguously identifies Swipe (slouchy beanie + pom + three-quarter marksman stance + oversized forward smartphone rail launcher + floating shoulder app-icon arc), distinct from `tester`, `cache`, `clip`, and `viral`.
- [ ] **6-Socket & Magazine-State Parity:** `weapon_tip` (`+0.68`) aligns cleanly with `AA`/`Q`/`W`/`R` phone launches while `hand_l` live `0-6` ammo pips and `E` Perfect/Jam/Passive states sync 1:1 with `kit:ammo:<0..6>` and `reloadEnd`.
- [ ] **Zero Idle Bloom Discipline:** Under `UnrealBloomPass(threshold: 1.06)`, idle OLED screen, notification dot, and ammo pips (`0.78`, `0.88` max on fidget) produce zero white halo; selective bloom triggers strictly during `Q`/`W`/`E`/`R` HDR peaks (`> 1.15`).
- [ ] **Zero Per-Frame Heap Allocations & Ground Pinning:** Zero allocations in `evaluatePose`; high-top sneakers stay within `y in [-0.02, 0.03]` across `IDLE`, `LOCOMOTION`, `cc:root`, and `RECALL` with `maxDeltaAngle <= 0.45 rad/frame`.
- [ ] **Programmer-Office Theme Lock:** Mobile app developer identity (flagship smartphone launcher, knit beanie, streetwear tee, app-dock magazine, touchscreen swipe) verified with zero raw box clones or raw emojis.
