# Three.js AAA VFX Implementation Brief — Brick (`guard`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** [`src/three/fx/skills/guard.js`](../../../src/three/fx/skills/guard.js)

---

## 1. Header & Rig Contract

### 1.1 Authoritative Champion Metadata
- **ID / Display Name:** `guard` / **Brick** ("the Security Guard")
- **Role / Lane:** Tank / Top
- **Attack Type / Range:** Melee (`125 px`, `1.25` scene units at `S = 0.01`)
- **Blurb & Theme Anchor:** "Nobody gets past the lobby without a badge. Throws trespassers into the nearest wall." All VFX read as corporate lobby security hardware: caution-stripe riot bumpers, policy compliance clipboards, concrete-and-steel traffic barricades with amber strobes, and overhead steel blast-door shutters.
- **Authoritative Palette (`shared/moba/champions.js`):**
  - Primary champion hex: `#4a7bd0` (`0x4a7bd0`)
  - Rig palette: `[0x24324f, 0xffd23f]` (navy security uniform + safety gold)
  - Visual flair (`router.js`): `c2: 0xffd23f`, `g: -4`, `v: 1`, `up: 0.8`, `sz: 1.1`, `head: SH.HEX`
  - Skill sim colors: `Q = 0xff575e`, `W = 0x9ec4ff`, `E = 0x4a7bd0`, `R = 0xffd23f`

### 1.2 3D Rig & Unified Socket Anchor Map
- **3D Rig Type:** KayKit GLB (`Skeleton_Warrior`, `rightHand = null`, `leftHand = null`, `SIZE_K = [1.12, 1.15]`, `WEAPON_STYLE = 'slam'`)
- **Office Gear (`gear.js` / `look`):** `outfit: 'uniform'`, `hat: 'cap'`, `prop: 'flashlight'` (mounted on right hand; clipboard/bumper silhouettes emanate from sockets)
- **Animation Clips (`SLOT_ANIM.melee`):** `Q = 2H_Melee_Attack_Slice`, `W = Block_Attack`, `E = Dodge_Forward`, `R = 2H_Melee_Attack_Spin`
- **Unified Bone/Socket Anchors (`units.getSocketWorldPos` / `units.getSocketBasis`):**

| Socket | Bone / Fallback Mapping | VFX Attachment Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` on right-hand `flashlight` prop tip (fallback: `handslot.r` at local `(0, 0, 0.55)`) | `AA` clipboard-edge slam arc origin, `Q` riot bumper apex charge, `W` clipboard stamp spark |
| `hand_r` | `handslot.r` | `AA` follow-through tape sparks, `E` barricade drop throw gesture |
| `hand_l` | `handslot.l` | `W` front spell-shield compliance visor brace |
| `chest` | `chest` | `Q` forward bumper mount, `W` max-HP shield + armor shell + spell-shield visor, `R` alarm siren pulse |
| `head` | `head` | `W` taunt broadcast chevron pulse, `R` overhead blast-door strobe reflection |
| `feet` | `root` (`y = 0.04`) | `Q` tire-screech caution skid rails, `W` orthogonal policy stamp grid, `E` barricade anchor pad, `R` floor shutter shockwave |

### 1.3 Gameplay & Sim Event Contract
All VFX sync strictly to existing server/offline wire events without altering authoritative hitboxes or timings:
- **Basic Attack (`atk`):** Melee slam (`125 px`), handled via upgraded `guard.atk.fire` / `guard.atk.hit` replacing legacy `ATK_STYLE.guard`.
- **Q — Shoulder Bash (`m.k === 'charge'` / `'chargeEnd'` / `'dash'` / `'knock'` / `'cc'`):**
  - `charge` / `chargeEnd`: Hold charge window `200-1100 ms` (`moveSlow: 0.5`).
  - `dash`: Authoritative `m.x0, m.y0, m.x1, m.y1`, `hitRadius: 95 px`, `stopAtFirst: true`, scaled range `260-728 px` (`0.5x-1.4x` of `520 px`), scaled knockback `156-416 px` (`0.6x-1.6x` of `260 px`).
  - `knock` + `cc` (`m.type === 'stun'`, `m.ms === 1000`): Wall/barricade collision triggers concrete splat fracture + stun burst.
- **W — Clipboard of Rules (`m.k === 'circle'` / `'buff'` / `'cc'` / `'ccBlock'`):**
  - Immediate self buff (`4000 ms` shield + `+20 armor`, `2000 ms` spell shield) followed by `circle` (`m.r = 300 px`, `m.delay = 200 ms`) emitting `cc` (`m.type === 'taunt'`, `m.ms = 1000`) with tether beams to taunted enemies.
  - `ccBlock`: Spell-shield shatter climax if an enemy spell hits within `2000 ms`.
- **E — Barricade (`m.k === 'obj'` / `'objEnd'`):**
  - `obj` (`kind: 'barricade'`, `m.r = 62 px`, `m.ms = 6000`, `maxActive: 2`, destructible HP) placed up to `380 px` away. Upgraded `objects.js` renders the striped sawhorse bollard with depth-softened floor seam; `objEnd` triggers concrete crumble on destruction or clean hydraulic retraction on timeout.
- **R — Building Lockdown (`m.k === 'circle'` / `'knock'` / `'cc'`):**
  - Self-centered `circle` (`m.r = 390 px`, `m.delay = 250 ms`), radial `knockback: 320 px`, `wallStun: 1000 ms` (against terrain walls or Brick's own `E` barricades), and `slow: 35%` for `2000 ms`.

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact lock mirrored from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Only the **Hot Core (`> 1.05`)** crosses the `UnrealBloomPass` threshold (`1.06`).

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `guard` AA | Basic Attack (Melee) | `Angular Cone` | Heavy steel-blue clipboard-edge shoulder-bash arc throwing yellow caution-stripe sparks from `RightHand` | `#121B30` / `#4A7BD0` / `#FFF0A8 (2.0x)` | Melee 125 px; socket `RightHand` slam | 45ms shoulder dip; blunt yellow-blue impact thud; tumbling tape flecks |
| `guard` Q | Shoulder Bash (`dash`, hold) | `Linear Rail` | Plowing V-shaped hazard-chevron riot bumper rail with twin tire-screech caution stripes intensifying during 1.1s charge | `#18223A` / `#FF575E` / `#FFE885 (2.7x)` | Hold 200-1100 ms; range 260-728 px, hitRadius 95 px; knockback 156-416 px; wallStun 1000 ms | 75ms stance compression; heavy bumper shockwave + concrete wall-splat crack on wallStun; skidding hazard-tape trail |
| `guard` W | Clipboard of Rules (`circle`, taunt/self) | `Orthogonal Cage` | Expanding rectilinear policy-handbook stamp frame projecting glowing yellow compliance checkboxes and a front spell-shield visor | `#1A2740` / `#9EC4FF` / `#FFF5B8 (2.5x)` | Self radius 300 px, delay 200 ms, taunt 1000 ms; 4000 ms shield/+20 armor + 2000 ms spell shield | 60ms gavel-clip snap; sharp golden-blue checkbox cage flash + taunt line tethers; lingering rule-grid outline |
| `guard` E | Barricade (`place`) | `Architectural Drop` | Heavy steel-and-concrete striped traffic sawhorse bollard dropping vertically with twin amber flashing beacon strobes | `#1C2538` / `#4A7BD0` / `#FFD23F (2.4x)` | Range 380 px; obj r 62 px, 6000 ms, max 2, destructible HP | 55ms drop shadow lock; solid thud + dust ring + active amber beacon blink; crumbling concrete debris on break |
| `guard` R | Building Lockdown (`circle`, knockback) | `Architectural Drop` | Giant overhead blast-door alarm bell descending with concentric steel shutter ribs that slam downward and blast enemies outward | `#212B42` / `#FFD23F` / `#FFFFFF (3.0x)` | Self radius 390 px, delay 250 ms; knockback 320 px; wallStun 1000 ms; slow 35% 2000 ms | 95ms siren breath-in; 2-frame amber security strobe + heavy radial blast-shutter shockwave; cracked floor plates & ringing alarm dust |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop
- **Cycle Period:** `2.0 s` continuous deterministic loop (`evaluateAt(t % 2.0)`).
- **Foot Lock Contract:** Both boots stay rigidly pinned to `feet` ground contact (`y = 0.04`) with `0.00` lateral foot slide; verify with two floor heel-tick markers during two back-to-back cycles.
- **Pose & Prop Choreography:**
  - `0.00-0.60 s`: Broad lobby-guard stance; chest expands `+3%` vertical squash-stretch inhale while head sweeps `-15 deg` left to scan corridor.
  - `0.60-1.15 s`: Right hand (`hand_r`) lifts the flashlight/clipboard prop `12 deg` upward for a crisp badge-inspection tap (`2` frames prop follow-through lag).
  - `1.15-1.70 s`: Head sweeps `+15 deg` right; subtle navy-gold collar badge glint (`#FFF0A8`, `0.9x` non-blooming metallic specular).
  - `1.70-2.00 s`: Smooth settle back to exact `t = 0` keyframe pose.

### 3.2 Basic Attack (`AA`) — Clipboard-Edge Shoulder Slam
- **Topology:** `Angular Cone` (`125 px` melee reach, `75 deg` sweep centered on facing vector).
- **Palette:** Dark `#121B30` / Mid `#4A7BD0` / Hot Core `#FFF0A8 (2.0x)`.
- **Cast-to-Impact Timing (`0.38 s` total):**
  1. **Wind-Up (`0.00-0.08 s` + `45 ms` shoulder dip):** `units.triggerCastRecoil(sid, 'atk', -0.25)`; torso twists `-30 deg`, `weapon_tip` charges a tight `#FFF0A8` corner glint, `units.pulseRim(sid, 0x4a7bd0, 0.9, 0.16)`.
  2. **Socket Release & Arc (`0.08-0.16 s`):** Pooled `createArcRibbonGeometry` anchored to `weapon_tip` sweeps `-40 deg -> +35 deg` in `80 ms` using `createEnergyRibbonMaterial` with a dark `#121B30` clipboard backing band, saturated `#4A7BD0` body, and `2.0x` `#FFF0A8` leading cutting edge.
  3. **Hit Impact (`t = 0.11 s` exact hit frame):** Crisp blunt yellow-blue impact thud at target `chest` socket: 1 pooled radial flash shard (`#FFF0A8`), 1 brief `PointLight` pulse (`peak: 6`, `0.14 s`), and `8` seeded tumbling yellow caution-tape flecks (`createDebrisChunkGeometry`, gravity `-4`) fanning along impact normal.
  4. **Miss Path:** When no target is within `125 px`, the `createArcRibbonGeometry` slash completes its full `80 ms` arc with `3` trailing tape flecks and zero target hit-flash or camera shake.
  5. **Recovery (`0.16-0.38 s`):** Follow-through arm return with damped easing into idle; zero snap.
- **Test Scene Setup:** Place one enemy dummy at `115 px` (hit case) and run a second pass with the dummy moved to `165 px` (miss case) to verify arc completeness without phantom hit feedback.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R` + Variants)

### 4.1 Q — Shoulder Bash (`dash`, `hold` 200-1100 ms)
- **Topology:** `Linear Rail` | **Palette:** `#18223A` / `#FF575E` / `#FFE885 (2.7x)`
- **Authoritative Contract:** Hold `200-1100 ms` (`moveSlow: 0.5`); dash range scales `260-728 px`, `hitRadius: 95 px`, `stopAtFirst: true`; knockback scales `156-416 px`; `wallStun: 1000 ms` on wall or `E` Barricade collision.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (Hold Charge `0.00 -> holdMs`):** Brick hunkers into a riot-shield shoulder brace (`units.triggerCastRecoil`). A V-shaped hazard-chevron riot bumper frame builds on `chest` + `weapon_tip` sockets: dark steel `#18223A` chassis plates lock together while crimson `#FF575E` hazard stripes scroll outward faster as charge ratio `q` climbs `0 -> 1`. `units.pulseRim(sid, 0xff575e, 0.7 + 0.9 * q, 0.2)` pulses continuously; inward yellow dust ticks pull toward `feet`.
  - **Beat 2 — Telegraph (During Hold):** Authoritative `telegraph.js` corridor stretches continuously from `260 px` to `728 px` at width `190 px` (`2 * hitRadius`). Paired with a low-alpha SDF caution-stripe lane outline (`createSdfSigilMaterial`, `DEPTH_FADE_GLSL` floor seam) whose end-cap chevrons brighten sharply once `holdMs >= 850 ms` (high-charge threshold).
  - **Beat 3 — Pre-Impact Hold (`75 ms`) + Impact Climax (`1-3` frames):** On release, Brick compresses downward for `75 ms` (intensity dip, twin rear boot spark pins freeze), then erupts forward (`easeOutExpo`). On first enemy collision (`m.k === 'knock'`): 2-frame `#FFE885 (2.7x)` HDR bumper flare triggering selective bloom (`bloomPulse(0.48, 0.16)`), radial `ImpactPostPass` shockwave centered on impact point, and pooled `PointLight` (`peak: 14`, `0.22 s`). **Wall-Stun Variant (`m.k === 'cc'`, `stun`):** When knockback slams the victim into a terrain wall or `E` Barricade, emit a vertical `#FFE885` concrete-fracture fault decal + 14 seeded masonry chunks (`createDebrisChunkGeometry`) + 1-frame high-contrast wall-splat flash (clamped off under `reducedMotion`).
  - **Beat 4 — Sustained Payload (Dash Transit):** Plowing 3D V-chevron riot bumper mesh (`createBeamGeometry` angled flanks + `createEnergyRibbonMaterial` with 2-phase curl flowmap erosion) leads Brick's `chest` socket across the full dash vector, flanked by twin dynamic `createRibbonTrail` tire-screech caution stripes pinned to `feet` (`DEPTH_FADE_GLSL`, fallback `uHasDepth = 0.0` smooth edge fade on mobile).
  - **Beat 5 — Cooling Aftermath (`550 ms`):** Bumper plates dissolve via thresholded alpha erosion from hot `#FFE885` edge to charred `#18223A` soot; twin skid-mark ribbons erode tail-to-head; 12 seeded hazard-tape flecks settle; `PointLight` decays monotonically to `0.0`.
- **Test Scene Setup:** Three passes from fixed origin `A`: (1) Quick tap (`250 ms` hold, `~290 px` dash) stopping on dummy; (2) Full charge (`1100 ms` hold, `728 px` dash) slamming dummy into a wall or `E` Barricade to verify `wallStun` fracture; (3) Open-corridor miss pass verifying full `728 px` travel and clean aftermath decay.

### 4.2 W — Clipboard of Rules (`circle`, `taunt` + `self` Buff & Spell Shield)
- **Topology:** `Orthogonal Cage` | **Palette:** `#1A2740` / `#9EC4FF` / `#FFF5B8 (2.5x)`
- **Authoritative Contract:** Instant self buff (`4000 ms` shield + `+20 armor`, `2000 ms` spell shield); `circle` (`m.r = 300 px`, `m.delay = 200 ms`) taunts all enemies inside for `1000 ms`.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-90 ms`):** Brick snaps `hand_r` upright holding the glowing policy clipboard above `chest`, while `hand_l` braces a translucent front compliance visor (`createEnergyDomeMaterial` partial curved shield panel) immediately signaling the active `2000 ms` spell shield. `units.pulseRim(sid, 0x9ec4ff, 1.3, 0.25)`.
  - **Beat 2 — Telegraph (`0-140 ms`):** Authoritative `telegraph.js` `300 px` circle paired with an expanding 90-degree rectilinear policy-handbook stamp border (`createSdfSigilMaterial`) projecting crisp corner brackets and checklist gridlines inside the exact `300 px` radius.
  - **Beat 3 — Pre-Impact Hold (`60 ms`, `140-200 ms`) + Impact Climax (`t = 200 ms`):** The clipboard drops `60 ms` in stillness while the perimeter brackets contract `4%` inward, then slams down like a gavel stamp: 2-frame `#FFF5B8 (2.5x)` checkbox cage flash across the `300 px` zone, subtle `ImpactPostPass` radial ring (`0.35` amplitude), `bloomPulse(0.44, 0.14)`, and `PointLight` (`peak: 11`, `0.22 s`).
  - **Beat 4 — Sustained Payload (`200-1200 ms` taunt + `0-4000 ms` self buffs):**
    - *Taunt State (`1000 ms`):* Rectilinear floating checkbox verticals rise around the perimeter (`DEPTH_FADE_GLSL` floor seam); each taunted enemy receives a taut glowing `#FFF5B8` compliance tether strip (`createLightningStrip` straightened with subtle 24fps tick pulses) linking their `head` to Brick's `chest`.
    - *Self Shield & Armor (`4000 ms`):* Grounded navy-blue `#1A2740` / `#9EC4FF` octagonal badge collar orbiting `chest` at low opacity so Brick's silhouette stays clean.
    - *Spell Shield Visor (`2000 ms`, `ccBlock` variant):* Crisp front-facing curved `#FFF5B8` compliance glass visor (`createEnergyDomeMaterial`) mounted ahead of `chest`. If `m.k === 'ccBlock'` fires before `2000 ms`, the visor shatters into `12` crisp geometric badge panes with a `2.5x` `#FFF5B8` deflection flash and `ImpactPostPass` ring; otherwise it fades cleanly at `2000 ms`.
  - **Beat 5 — Cooling Aftermath (`500 ms`):** Rule-grid floor outline erodes into dotted compliance ticks via curl-flowmap alpha clip; lingering golden ink motes drift upward and extinguish; `PointLight` hits `0.0`.
- **Test Scene Setup:** Place one enemy dummy at `220 px` (inside `300 px` taunt zone), one enemy dummy at `340 px` (outside), and trigger an incoming spell projectile at `t = 0.8 s` in Pass 2 to verify `ccBlock` visor shatter vs normal `2000 ms` expiration in Pass 1.

### 4.3 E — Barricade (`place`, `obj` Destructible Blocker)
- **Topology:** `Architectural Drop` | **Palette:** `#1C2538` / `#4A7BD0` / `#FFD23F (2.4x)`
- **Authoritative Contract:** Placement range `380 px`; solid obstacle `r = 62 px`, lifetime `6000 ms`, `maxActive: 2`, destructible HP (`260 + 40/lvl + 12% HP`).
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-65 ms`):** Brick signals forward with `hand_r` pointing to `(m.x, m.y)`; a steel-blue `#4A7BD0` placement laser ping snaps from `weapon_tip` to target floor coordinates.
  - **Beat 2 — Telegraph (`0-95 ms`):** Crisp `62 px` authoritative footprint ring (`telegraph.js`) with dark shadow cross-hatch and 4 corner anchor bolts locking onto the floor.
  - **Beat 3 — Pre-Impact Hold (`55 ms`, `95-150 ms`) + Impact Climax (`t = 150 ms`):** Barricade shadow tightens `55 ms` overhead, then the heavy steel-and-concrete striped traffic sawhorse bollard slams vertically onto `(m.x, m.y)` (`easeOutExpo`): 1-frame `#FFD23F (2.4x)` beacon ignition flash, radial dust ring (`createSoftSmokeMaterial` + `DEPTH_FADE_GLSL`), camera micro-thud (`shake: 0.06`), and `PointLight` (`peak: 8`, `0.18 s`).
  - **Beat 4 — Sustained Payload (`6000 ms` Persistent `objects.js` Prop):** Authored 3D sawhorse barricade mesh (`#1C2538` concrete plinth + `#4A7BD0` steel frame + black/yellow hazard crossbar + twin top amber beacon domes pulsing at `1.2 Hz` with `#FFD23F` `2.4x` HDR core). Base rim uses `DEPTH_FADE_GLSL` contact seam (fallback `uHasDepth = 0.0` soft alpha skirt on mobile). When HP drops below `40%`, procedural fracture lines brighten across the concrete plinth.
  - **Beat 5 — Cooling Aftermath (`450 ms`, `objEnd`):**
    - *Destroyed Variant (`m.boom` / HP = 0):* Concrete bollard fractures into `14` seeded rubble chunks (`createDebrisChunkGeometry`) + dust puff + amber beacon spark-out.
    - *Expired / Replaced (3rd cast replaces oldest):* Hydraulic clamp retraction into floor seam with alpha-eroding caution border and zero explosion noise.
- **Test Scene Setup:** Place Barricade 1 at `240 px`, Barricade 2 at `360 px`, test enemy path blocking around `r = 62 px`, damage Barricade 1 to `0 HP` (destruction aftermath), then cast a 3rd Barricade to verify clean oldest-barricade replacement at `maxActive = 2`.

### 4.4 R — Building Lockdown (`circle`, Knockback + Wall Stun)
- **Topology:** `Architectural Drop` | **Palette:** `#212B42` / `#FFD23F` / `#FFFFFF (3.0x)`
- **Authoritative Contract:** Self-centered `circle` (`m.r = 390 px`, `m.delay = 250 ms`), `knockback: 320 px` outward, `wallStun: 1000 ms` on wall/barricade hit, `slow: 35%` for `2000 ms`.
- **5-Beat Breakdown:**
  - **Beat 1 — Anticipation (`0-100 ms`):** Brick plants both feet wide, raises both arms in a full lockdown stance (`2H_Melee_Attack_Spin`), and `units.pulseRim(sid, 0xffd23f, 1.8, 0.32)`. Overhead at `y = 4.2`, a colossal steel blast-door alarm bell (`#212B42` ribbed shutter housing + `#FFD23F` caution collar) begins descending with inward acoustic suction rings.
  - **Beat 2 — Telegraph (`0-155 ms`):** Authoritative `telegraph.js` `390 px` circle framed by 8 interlocking steel blast-shutter teeth (`createSdfSigilMaterial`) closing inward along the exact `390 px` perimeter; interior stays low-alpha so enemy positions remain clear.
  - **Beat 3 — Pre-Impact Hold (`95 ms`, `155-250 ms`) + Impact Climax (`t = 250 ms`):** Siren breath-in stillness for `95 ms` as the overhead bell pauses `0.6` units above the floor and shutter ribs contract inward. At `t = 250 ms`: vertical steel slam triggers a 2-frame `#FFFFFF (3.0x)` / `#FFD23F` amber security strobe climax (`bloomPulse(0.55, 0.24)`), full radial `ImpactPostPass` shockwave + subtle chromatic accent (`reducedMotion` disables impact invert & shake), `PointLight` (`peak: 22`, `0.38 s`), and 1-frame high-contrast lockdown silhouette frame.
  - **Beat 4 — Sustained Payload (`250-900 ms` + `2000 ms` Slow):** Concentric 3D steel shutter ribs (`createPolarRingGeometry` segmented armored baffles, NOT a plain flat ring) punch outward across `390 px` with `DEPTH_FADE_GLSL` floor seam and 2-phase curl-flowmap pressure dust (`createSoftSmokeMaterial`). Victims blasted `320 px` outward trail `#FFD23F` skid arcs; any enemy hitting a wall or `E` Barricade triggers the heavy concrete `wallStun` splat fracture (`1000 ms`). Slowed targets wear a subtle ankle caution-clamp glint for `2000 ms`.
  - **Beat 5 — Cooling Aftermath (`950 ms`):** Overhead blast-door frame dissolves upward via thresholded erosion; cracked steel floor plates (`#212B42`) fade back into clean office tiles; `24` seeded ringing-alarm dust sparks drift and die; `PointLight` and `ImpactPostPass` uniforms settle to `0.0`.
- **Test Scene Setup:** Place one `E` Barricade `220 px` north of Brick, Dummy A `140 px` north (between Brick and Barricade -> guarantees barricade `wallStun`), Dummy B `200 px` east (open floor knockback + `35%` slow), and Dummy C `430 px` south (outside `390 px` radius -> unaffected).

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute the following scripted combat sequence in the practice harness (`seed(42)`):
1. **Setup (`t = 0.0 s`):** Brick stands at origin `A`; Enemy Dummy 1 patrols at `280 px` east; Enemy Dummy 2 stands at `210 px` north-east; a terrain wall sits `480 px` east.
2. **Barricade Wall Creation (`t = 0.5 s`, `E`):** Cast `E` behind Dummy 1 at `360 px` east (`r = 62 px`), establishing an artificial stun wall. Verify solid 3D sawhorse drop, beacon pulse, and depth-softened floor rim.
3. **Charged Bash Into Barricade (`t = 1.2 s`, `Q` hold `900 ms` -> release `t = 2.1 s`):** Charge `Q` while walking slowly (`moveSlow: 0.5`), release directly through Dummy 1 (`hitRadius: 95 px`). Verify `stopAtFirst` halt, knockback into the `E` Barricade, and `1000 ms` `wallStun` concrete splat burst.
4. **Compliance Taunt & Spell Shield Absorb (`t = 2.6 s`, `W`):** Cast `W` (`r = 300 px`, `delay = 200 ms`). Verify instant shield + front spell-shield visor on Brick, checkbox cage slam at `t = 2.8 s`, taunt tethers onto Dummy 1 & Dummy 2, and fire a test enemy spell at `t = 3.1 s` to verify `ccBlock` visor shatter while armor/HP shield persists through `t = 6.6 s`.
5. **Lockdown Climax (`t = 3.6 s`, `R`):** Cast `R` (`r = 390 px`, `delay = 250 ms`). Verify `95 ms` pre-impact hold, `t = 3.85 s` amber blast-shutter detonation, Dummy 1 wall-stunned against the barricade/wall, Dummy 2 knocked `320 px` and slowed `35%`, and clean return of all pools, `PointLight`s, and `ImpactPostPass` uniforms to `0.0` by `t = 5.5 s`.
6. **Reset Check:** Loop reset returns Brick, dummies, HP, barricades (`0` active), and cooldowns cleanly to `t = 0` preset with `0` leaked geometries/materials.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### 6.1 Required Practice Lab Controls & Hooks
- **Layer Isolation Toggles:** Individual switches for (1) Caster Pose & Recoil, (2) Authoritative `telegraph.js` + SDF Perimeter, (3) Core 3D Topology Mesh, (4) Secondary Trails / Debris / Sparks, (5) Optical `ImpactPostPass` & Selective Bloom. Toggling any layer never alters simulation timing.
- **Deterministic Timeline & Scrubbing:**
  - `seed(n)`: Routes all debris scatter, caution-tape angles, and dust puff velocities through `createSeededRng(n)` (`0` calls to `Math.random()`).
  - `evaluateAt(t)`: Pure parametric evaluation supporting `0.25x-2.0x` playback speed and single-frame `1/60 s` stepping across all 5 beats without Euler drift.
  - `setPausedForScreenshot(true)`: Freezes VFX age while keeping `depthTarget` pre-pass and `EffectComposer` active.
  - `setBloomEnabled(bool)`: Live toggle for side-by-side Bloom ON (`threshold: 1.06`, `radius: 0.28`, `strength: 0.32 -> 0.55` climax) vs Bloom OFF silhouette verification.
  - `setReducedMotion(true)`: Forces `uImpactFrame = 0`, disables chromatic aberration and camera shake (`shake = 0`), while retaining all 3D riot-bumper, clipboard-cage, barricade, and shutter silhouettes plus gentle color wash.

### 6.2 Architecture, Quality Tiers & Budget Gate
- **Zero Per-Frame Allocations & NaN-Safe GLSL:** All meshes, ribbons, and debris borrow from `k.vfxPool` (`createVfxPoolRegistry`); all shaders enforce `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`, and `precision highp float;` on depth/optical paths.
- **Quality Tier Degradation:**
  - **Desktop (`high`):** `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` contact seams active), full `ImpactPostPass`, up to `3` pooled `PointLight`s, peak VFX draw-call delta `<= 45`.
  - **Mobile (`med`):** `uHasDepth = 0.0` analytical soft-edge shader fallback, `'lite'` `ImpactPostPass` (shockwave + wash only), `<= 1` `PointLight`, peak VFX draw-call delta `<= 20`.
  - **Low-End (`low`):** Direct `gl.render`, `bloom = false`, `impactMode = 'off'`, `0` `PointLight`s; dark-to-bright 3-value palette keeps every riot bumper, clipboard frame, and blast shutter legible without bloom.
- **Acceptance Sign-Off Checklist:**
  - [ ] All 5 slots (`AA`, `Q`, `W`, `E`, `R`) match locked silhouettes and 3-value HDR palettes in `MASTER_TOPOLOGY_MATRIX.md` with zero spinning-circle fallbacks.
  - [ ] Authoritative `telegraph.js` hitboxes (`Q` `260-728 x 190 px`, `W` `r 300 px`, `E` `r 62 px`, `R` `r 390 px`) match 1:1 with zero timing drift.
  - [ ] 6-frame unpaused Playwright capture (`seed(42)`) verifies Anticipation, Telegraph, `55-95 ms` Pre-Impact Hold, Bloom ON/OFF Climax, Sustained Payload, and Cooling Aftermath.
  - [ ] 100-cast stress test reports `0` WebGL errors/feedback loops, `0` NaN bloom blackouts, and `delta === 0` on `renderer.info.memory.geometries` and `.textures`.
  - [ ] Programmer-office theme check confirms security-guard clipboard/barricade/lockdown identity with zero generic fantasy visuals and unobstructed office world props.
