# Three.js AAA VFX Champion Brief — Aide (`aide`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
- **Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 6, Entry #36)
- **Target Implementation Module:** [`src/three/fx/skills/aide.js`](../../../src/three/fx/skills/aide.js)

---

## 1. Header & Rig Contract

### 1.1 Champion Metadata & Authoritative Palette

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| `id` / `name` / `title` | `aide` / **Aide** / *the Executive Assistant* |
| `role` / `lane` | `Enchanter` / `support` |
| `attackType` / `atkRange` | `ranged` / `470 px` (`4.7 u` at `S = 0.01`) |
| Primary / Secondary Palette | `#B39DDB` (`0xb39ddb`) / `#37474F` (`0x37474f`); Q `#D1C4E9` (`0xd1c4e9`), W `#A1887F` (`0xa1887f`), R `#E1BEE7` (`0xe1bee7`) |
| Character Look (`look`) | `outfit: 'blazer'`, `hat: 'bun'`, `prop: 'planner'` |
| 3D Rig (`LOOK.aide`) | `ProcRig` (`'P:tall'`, `null`, `null`), `SIZE_K: [1.05, 0.9]`, `WEAPON_STYLE: 'channel'` |

### 1.2 Unified Bone & Socket Anchor Map (`src/three/units/proc.js` + `champions.js`)

All anchors resolve via zero-allocation `k.socketPos(id, socketName, outVec3)` and `k.socketBasis(id, socketName, outPos, outDir)`. **Host-Cast Forwarding Rule:** While Aide is attached via **E (Plus One)** (`castFromHost: true`), Q/W/R origin sockets resolve cleanly from Aide's live orbit position (`offset: 70 px` around host) or host `chest`/`feet` matching authoritative server coordinates.

| Logical Socket | Rig Node (`ProcRig P:tall`) | VFX Role |
| --- | --- | --- |
| `weapon_tip` | Child of right-hand executive planner prop (or `handslot.r` local `(0, 0, 0.48)`) | AA paper-plane toss, Q Out of Office envelope launch, W espresso tray spin origin |
| `hand_r` (`RightHand`) | `armR` -> `handslot.r` | Beat 1 envelope seal flick and planner flip recoil |
| `hand_l` (`LeftHand`) | `armL` -> `handslot.l` (`(0, -0.55, 0.05)`) | W coffee-tray balance brace and R calendar-sweep hand |
| `chest` (`Chest`) | `torso` / `chest` | E Plus One VIP-lanyard escort merge core and R calendar-wipe epicenter |
| `head` | `head` (bun silhouette) | CC indicator crown and E untargetable escort halo |
| `feet` (`Ground`) | `root` (`y = 0.04`) | Ground-pinned idle anchor, W/R ally-radius floor seams |

### 1.3 Gameplay & Sim Event Contract (`src/three/fx/skills/aide.js`)

Every slot in `src/three/fx/skills/aide.js` sets `upgraded: true` so `router.js` suppresses legacy 2D flipbooks and `signature-layers.js` clutter while preserving `telegraph.js`.

| Slot | Wire Events (`m.k`) & Real Payload Fields | Existing Handler Hook |
| --- | --- | --- |
| `atk` | `atk`: `{ f, t, r: 1 }` (ranged `470 px`) | `atk.fire(k, a, fromPos, toPos)`, `atk.hit(k, a, hitPos)` |
| `q` | `proj`: `{ k: 'proj', sid, slot: 'q', x, y, dx, dy, speed: 1600, range: 800, width: 70, color: 0xd1c4e9 }`; `hit` / `land(k, m, x, y)`; `cc`: `{ type: 'blind', ms: 1200 }` | `q.cast(k, m)`, `q.land(k, m, x, y)` |
| `w` | `buff` / `heal`: `{ k: 'buff'|'heal', sid, slot: 'w', r: 500, color: 0xa1887f }`; heals nearby allies (self included) and grants `+15% MS` for `2000 ms` | `w.cast(k, m)` |
| `e` | `attach`: `{ k: 'attach', sid, id: hostId, ms: 3500, color: 0xb39ddb }` (`range: 700`, `offset: 70`, `tickMs: 500` heal, `+20%` ally MS, untargetable, `castFromHost: true`, `recastEnds: true`, `ejectOnHardCc: true`, `lockMs: 3000`); `attachEnd`: `{ k: 'attachEnd', sid, id: hostId, why }` | `e.cast(k, m)` + statusFx parity for `attach` / `attachEnd` |
| `r` | `buff` / `heal`: `{ k: 'buff'|'heal', sid, slot: 'r', r: 650, color: 0xe1bee7 }` (`duration: 2500`; heal + shield + `+25% MS` + cleanse + `hostSpellShieldMs: 1500` on attached host + `reviveGuard` `3000 ms` rebooting at `25% HP` with `1000 ms` untargetable -> emits `revive` `{ k: 'revive', x, y, color }` and `untarget` on trigger) | `r.cast(k, m)` + `revive` / `untarget` handler |

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Only `Hot Core (> 1.05)` triggers selective bloom (`threshold: 1.06`).

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `aide` AA | Basic Attack (Ranged) | `Flocking Swarm` | Gliding lavender calendar-reminder folded paper plane leaving a delicate lilac ribbon from `RightHand` | `#241B36` / `#B39DDB` / `#F5EEFF (2.0x)` | Ranged 470 px; socket `RightHand` toss | 30ms wrist flick; soft lavender pop; 4 fluttering paper specks |
| `aide` Q | Out of Office Reply (`projectile`, blind) | `Architectural Drop` | Crisply folded glowing lilac auto-reply envelope that snaps open mid-air on hit to plaster a blinding "OOO" screen-curtain over the foe | `#2B1C3D` / `#D1C4E9` / `#FFFFFF (2.5x)` | Range 800 px, speed 1600, width 70 px; blind 1200 ms | 50ms send-chime; unfolding glowing envelope slap + soft blinding lilac veil; drifting postage stamps |
| `aide` W | Coffee Run (`allies`) | `Flocking Swarm` | Orbiting tray-ring of 18 miniature steaming espresso cups zipping outward to every nearby ally to pour a crisp lilac-cream heal and haste | `#261F33` / `#A1887F` / `#FFF5E6 (2.5x)` | Self radius 500 px, 2000 ms; heal + +15% MS | 50ms tray lift; zipping mini-cup ring + warm steam-ribbon heal pop on each ally; fading aroma swirls |
| `aide` E | Plus One (`attach`, ally) | `Curved Refractive Dome/Wall` | Sleek translucent lavender VIP-lanyard escort bubble wrapping seamlessly around the host ally while Aide rides untargetable at 70 px offset | `#221838` / `#B39DDB` / `#FFFFFF (2.6x)` | Range 700 px ally; attach 3500 ms, offset 70 px, tick 500 ms heal, +20% ally MS; skills cast from host | 55ms badge-scan chime; smooth curved escort-shell merge + 500ms lavender pulse ticks; gentle step-off shimmer |
| `aide` R | Clear Your Schedule (`allies`, reviveGuard) | `Cresting Wave` | Sweeping luminous amethyst-white calendar-wipe wave erasing all CC debuffs and placing crystal standby hourglass pillars on allies for 3s revive guard | `#2A1842` / `#E1BEE7` / `#FFFFFF (3.1x)` | Self radius 650 px, 2500 ms; heal + shield + +25% MS + cleanse + 3s 25% HP revive guard + host spell shield 1500 ms | 95ms calendar-clear chime silence; 2-frame radiant amethyst wave crest + crystalline reboot flare on revive trigger; drifting erased calendar tiles |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### 3.1 Ground-Pinned Idle Loop
- **Cycle Period:** `1.9 s` seamless loop (`evaluateAt(t % 1.9)`).
- **Foot Lock:** `feet` socket remains planted at `y = 0.04` with zero horizontal drift (when attached via E, Aide hovers cleanly at `70 px` orbital offset beside host `chest`).
- **Body Motion:** Poised executive-assistant cadence (`scale.y` `0.985 -> 1.015`), turning a page of the `hand_r` planner once per loop while scanning allies (`+/- 5 deg`).
- **Prop Follow-Through:** Planner cover lags wrist rotation by `2 frames` (`33 ms`); subtle lavender tab highlight pulses softly (`emissive <= 0.80`, zero bloom).

### 3.2 Basic Attack (`AA`) — Folded Calendar Paper Plane (`Flocking Swarm`)
- **Topology & Silhouette:** Crisp origami 3D folded paper plane (`#241B36` crease shadow, `#B39DDB` lavender stationery, `#F5EEFF (2.0x)` leading fold edge) banking slightly along a gentle aerodynamic curve from `weapon_tip` across `470 px` (`speed: 1550 px/s`), trailing a delicate `createRibbonTrail` lilac slipstream and `2` tiny trailing calendar-tick specks.
- **Wind-up (`0 -> 30 ms`):** Graceful `30 ms` wrist toss (`triggerCastRecoil(sid, 'atk', 0.3)`).
- **Hit Impact:** Soft `#F5EEFF (2.0x)` lavender pop + `4` seeded fluttering paper specks spiraling gently downward.
- **Miss / Cancel Path:** Plane glides to last known target point and folds down into 2 soft specks with zero hit flash.

---

## 4. Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R`)

### 4.1 Q — Out of Office Reply (`Architectural Drop`, Envelope Projectile + Blind)
- **Authoritative Anchor:** `range: 800 px`, `speed: 1600 px/s` (`flight <= 500 ms`), `width: 70 px`; blinds first enemy hit for `1200 ms` (attacks miss). Casts from host coordinates if Aide is attached via E.
- **Beat 1 — Anticipation (`0 -> 50 ms`):** Aide seals a glowing lilac envelope at `weapon_tip` (`50 ms` send-chime, `triggerCastRecoil(sid, 'q', 0.4)`) with `pulseRim(sid, 0xd1c4e9, 1.1, 0.20)`.
- **Beat 2 — Telegraph (`0 -> 90 ms`):** Authoritative `telegraph.js` corridor (`800 x 70 px`) edged with crisp airmail lilac-white corner ticks.
- **Beat 3 — Pre-Impact Hold + Climax (Impact Frame `t_hit`):** On contact, a `50 ms` mid-air envelope flap snap pauses flush in front of the target (`holdDip`), then bursts open into a 2-frame `#FFFFFF (2.5x)` auto-reply flash, `bloomPulse(0.44, 0.16)`, `impactPost` micro-shock (`strength: 0.22`), and pooled `PointLight` (`#D1C4E9`, `peak: 9`, `dur: 0.22 s`).
- **Beat 4 — Sustained Payload (Flight + `1200 ms` Blind Curtain):**
  - *In Flight:* Beveled 3D folded lilac envelope (`#2B1C3D` dark seal flap, `#D1C4E9` stationery body, `#FFFFFF (2.5x)` glowing wax-seal stamp) riding a crisp lilac ribbon trail.
  - *On Hit (`1200 ms` Blind):* An unfolded translucent lilac "OOO" auto-reply notification screen-curtain (`#2B1C3D` header bar, `#D1C4E9` frosted veil, `#FFFFFF` corner pins) drapes neatly across the target's `head` visor for `1200 ms`, gently swaying without obscuring enemy HP bars.
- **Beat 5 — Cooling Aftermath (`t_blindEnd -> +420 ms`):** Curtain folds back via noise-threshold erosion into `8` seeded drifting postage-stamp shards; `PointLight` decays cleanly to `0.0`.
- **Test Scene Setup:** Fire Q standalone at Dummy A (`550 px` -> verify `1200 ms` OOO blind curtain), fire Q while attached to Ally A via E (verify origin starts cleanly from host position), and test empty-lane `800 px` miss.

### 4.2 W — Coffee Run (`Flocking Swarm`, Ally AoE Heal + Haste)
- **Authoritative Anchor:** Self/host-centered `radius: 500 px`, `duration: 2000 ms`; heals nearby allies (including Aide) and grants `+15% MS`.
- **Beat 1 — Anticipation (`0 -> 50 ms`):** Aide lifts a balanced serving tray at `hand_r`/`hand_l` (`50 ms` tray lift) as `18` miniature espresso cups materialize around `chest` with `pulseRim(sid, 0xfff5e6, 1.2, 0.24)`.
- **Beat 2 — Telegraph (`0 -> 70 ms`):** Authoritative `telegraph.js` circle at exact `500 px` (`5.0 u`) radius ringed with warm cream-lilac saucer dashes.
- **Beat 3 — Pre-Impact Hold + Climax (`50 ms` lift -> radial dispatch):** A `50 ms` tray-balance dip launches the cup flock outward via `easeOutExpo`, triggering a warm `#FFF5E6 (2.5x)` steam-pop on every ally within `500 px`, `bloomPulse(0.42, 0.18)`, and pooled `PointLight` (`#FFF5E6`, `peak: 9`, `dur: 0.24 s`).
- **Beat 4 — Sustained Payload (`0.05 -> 2.00 s`):**
  - *Mini-Cup Flock:* Single zero-alloc `InstancedMesh` of `18` miniature stylized espresso cups (`#261F33` dark saucer trim, `#A1887F` roasted mocha cup, `#FFF5E6 (2.5x)` hot crema top) zipping along curled splines from Aide to every ally inside `500 px`.
  - *Heal & Haste Wakes (`2000 ms`):* Each buffed ally receives curling warm cream-lilac aroma steam ribbons (`createRibbonTrail` + `DEPTH_FADE_GLSL` floor seam) trailing their heels for `2000 ms`.
- **Beat 5 — Cooling Aftermath (`2.00 -> 2.45 s`):** Mini cups tip cleanly and dissolve via alpha erosion into `10` seeded rising aroma swirls while `PointLight` settles to `0.0`.
- **Test Scene Setup:** Place Ally A at `320 px` (receives mini-cup swarm + steam heal pop + `2000 ms` haste swirls) and Ally B at `580 px` (outside `500 px` -> untouched). Also trigger W while attached to Ally A via E.

### 4.3 E — Plus One (`Curved Refractive Dome/Wall`, Ally Attach Escort)
- **Authoritative Anchor:** Target ally within `700 px`; attaches for `3500 ms` at `70 px` offset; Aide becomes untargetable, heals host every `500 ms`, grants host `+20% MS`, casts Q/W/R from host; recast steps off early; ejects on hard CC (`lockMs: 3000 ms`).
- **Beat 1 — Anticipation (`0 -> 55 ms`):** Aide flashes a luminous lavender VIP lanyard badge at `chest` (`55 ms` badge-scan chime) projecting a sleek curved escort arc toward target ally (`pulseRim(sid, 0xb39ddb, 1.3, 0.25)`).
- **Beat 2 — Telegraph (`0 -> 55 ms`):** Crisp lavender lanyard link bridges Aide to host ally (`<= 700 px`), signaling incoming attach merge.
- **Beat 3 — Pre-Impact Hold + Climax (`55 ms` scan -> escort merge):** After a `55 ms` badge-scan lock, Aide glides smoothly into the `70 px` orbital slot around host with a 2-frame `#FFFFFF (2.6x)` VIP-clearance ring flash, `bloomPulse(0.44, 0.18)`, and pooled `PointLight` (`#B39DDB`, `peak: 10`, `dur: 0.25 s`).
- **Beat 4 — Sustained Payload (`0.055 -> 3.50 s`):**
  - *Escort Bubble:* Sleek curved translucent lavender VIP-escort dome (`createEnergyDomeMaterial`, `#221838` shadow contour, `#B39DDB` Fresnel mid-shell, `#FFFFFF (2.6x)` top-rim sheen) enclosing the host with `DEPTH_FADE_GLSL` floor seam (`uHasDepth = 1.0` desktop / smooth radial ramp fallback on mobile).
  - *Untargetable Orbit & `500 ms` Ticks:* Aide renders with translucent glass-lilac rim while orbiting `70 px` beside host; every `500 ms` heal tick pulses a clean concentric lavender wave from Aide's planner into host `chest`, paired with soft `+20% MS` heel ribbons.
- **Beat 5 — Cooling Aftermath (`attachEnd` -> `+400 ms`):**
  - *Normal / Recast step-off:* Escort shell opens softly like velvet-rope curtains into `10` seeded lilac shimmer motes.
  - *Hard-CC Eject (`why: 'cc'`):* Crisp faceted lavender glass fracture (`12` shards) pops Aide off onto the floor while `PointLight` decays to `0.0`.
- **Test Scene Setup:** Attach to moving Ally A at `550 px` -> verify `70 px` offset tracking, untargetable sheen, seven `500 ms` heal ticks over `3500 ms`, casting Q and W from host, early recast step-off, and forced `attachEnd` eject.

### 4.4 R — Clear Your Schedule (`Cresting Wave`, Team Cleanse + Shield + 3s Revive Guard)
- **Authoritative Anchor:** Self/host-centered `radius: 650 px`, `duration: 2500 ms`; heals, shields, grants `+25% MS`, cleanses stun/root/slow/silence, grants attached host a `1500 ms` spell shield, and applies `3000 ms` `reviveGuard` (lethal hit reboots ally at `25% HP` with `1000 ms` untargetable).
- **Beat 1 — Anticipation (`0 -> 80 ms`):** Aide opens executive planner wide above `head` (`triggerCastRecoil(sid, 'r', 0.6)`), sweeping a luminous amethyst bookmark across the air while drawing `24` pale calendar-tile sparkles inward (`pulseRim(sid, 0xe1bee7, 1.6, 0.35)`).
- **Beat 2 — Telegraph (`0 -> 95 ms`):** Authoritative `telegraph.js` `650 px` (`6.5 u`) perimeter outlined with crisp amethyst calendar-grid week markers so allies see exact save range.
- **Beat 3 — Pre-Impact Hold + Climax (`95 ms` silence -> 2-frame calendar wipe + Revive Trigger):**
  - *Cast Climax:* After a `95 ms` calendar-clear chime silence (`holdDip`), a 2-frame `#FFFFFF (3.1x)` / `#E1BEE7` radiant wave crest sweeps outward (`bloomPulse(0.55, 0.28)`, `impactPost` radial shockwave + luminous soft-amethyst color wash `strength: 0.42`, `shake(0.11)`, pooled `PointLight` `#E1BEE7`, `peak: 15`, `dur: 0.38 s`).
  - *Revive Guard Trigger (`revive` event within `3000 ms`):* When a lethal hit procs `reviveGuard`, a dramatic crystalline amethyst-white hourglass shatter + vertical reboot spire erupts on that ally (`#FFFFFF (3.1x)`, `bloomPulse(0.55, 0.24)`, `impactPost` subtle ring pulse) while wrapping them in a translucent `1000 ms` untargetable crystal shell.
- **Beat 4 — Sustained Payload (`0.10 -> 2.50 s` Buff + `3.00 s` Standby Hourglasses):**
  - *Amethyst Wipe Wave:* Multi-tiered 3D cresting calendar-wipe wave (`createPolarRingGeometry` sculpted crest + 2-phase curl-flowmap shimmer, `#2A1842` deep plum base, `#E1BEE7` amethyst mid, `#FFFFFF (3.1x)` erasing edge) grounded with `DEPTH_FADE_GLSL`, physically wiping away active CC rings as it passes over allies.
  - *Standby Hourglass Pillars (`3000 ms`):* Every ally within `650 px` receives a sleek hovering crystalline amethyst standby-hourglass sigil behind `chest` counting down the `3000 ms` revive window. If Aide is attached via E, the host additionally displays a crisp faceted translucent white-amethyst `1500 ms` spell-shield visor.
- **Beat 5 — Cooling Aftermath (`2.50 -> 3.45 s`):** Wave edge dissolves cleanly into `22` seeded erased calendar-page tiles (`InstancedMesh`) drifting upward; unused standby hourglasses evaporate gently as `PointLight` and `ImpactPostPass` return strictly to `0.0`.
- **Test Scene Setup:** Place CC'd Ally A (`300 px`, attached host) and low-HP Ally B (`520 px`) plus Ally C (`720 px`, outside `650 px`). Cast R -> verify CC cleanse wipe on A & B, `1500 ms` spell shield on attached host A, standby hourglasses on A & B (none on C), and trigger lethal damage on Ally B at `t = 1.5 s` to verify crystalline `revive` reboot spire + `1000 ms` untargetable shell.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute the following scripted enchanter-escort sequence (`seed(42)`):
1. **Harass & Blind (`t = 0.0 -> 0.8 s`):** Fire two **AA** lavender paper planes at Dummy A, then cast **Q (Out of Office Reply)** -> verify unfolding envelope slap and `1200 ms` "OOO" blind curtain.
2. **Escort Merge (`t = 1.0 -> 4.5 s`):** Cast **E (Plus One)** onto moving Ally A (`500 px`) -> verify `55 ms` badge scan, smooth VIP escort bubble, `70 px` offset orbit, and `500 ms` heal pulses.
3. **Host-Forwarded Casts (`t = 1.6 -> 2.4 s`):** While attached to Ally A, cast **W (Coffee Run)** and **Q (Out of Office Reply)** -> verify both originate accurately from host coordinates (mini-cup flock radiating around Ally A; OOO envelope launching from host vector).
4. **Team Save & Reboot (`t = 2.8 -> 6.0 s`):** While still attached to CC'd Ally A beside low-HP Ally B, cast **R (Clear Your Schedule)** -> verify `95 ms` silence, amethyst calendar-wipe wave erasing CC, host `1500 ms` spell shield, `3000 ms` standby hourglasses, and Ally B's crystalline `revive` reboot flare when struck by lethal damage.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

- **Layer Isolation Toggles:** Independent switches for `pose`, `telegraph`, `coreMesh` (envelope/OOO veil, 18-cup flock, VIP escort dome, amethyst wipe crest + hourglasses), `secondaryFX` (paper specks, aroma steam, erased calendar tiles), and `opticalPost` without breaking timeline sync.
- **Timeline & Determinism Controls:**
  - `evaluateAt(t)` scrubbable at `0.25x - 2.0x` and `1/60 s` steps; all 18-cup orbits, postage stamps, and calendar tiles driven by `createSeededRng(seed)` (**zero `Math.random()`**).
  - `setPausedForScreenshot(true)` freezes timeline while keeping `depthTarget` and `EffectComposer` live for Beat 3a/3b and revive-spire frame captures.
  - `setBloomEnabled(true/false)` verifies clean deep-plum `#241B36`/`#2A1842` contrast silhouettes before selective bloom (`threshold: 1.06`).
  - `setReducedMotion(true)` clamps R's 2-frame wipe flash (`uImpactFrame = 0`) and camera shake while retaining standby hourglasses, OOO blind veil, and escort bubble clarity.
- **Quality Tier Fallbacks & Budgets:**
  - **Desktop (`high`):** `uHasDepth = 1.0`, full `ImpactPostPass`, `<= 3` lights, draw-call delta `<= 45`.
  - **Mobile (`med`):** `uHasDepth = 0.0` (analytical ground fade on E escort bubble and R wipe crest), `impactMode: 'lite'`, `<= 1` light, draw-call delta `<= 20`.
  - **Low-End (`low`):** Direct `gl.render`, bloom/post off, `0` lights, `10` instanced coffee cups and crisp unlit silhouettes.
- **Hard Technical & Theme Gates:**
  - **Zero Allocations & Zero Leaks:** 100-cast stress test confirms `delta === 0` on geometries/textures and `0.0` reset on all lights/post uniforms.
  - **NaN-Safe GLSL:** Guarded `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, and `precision highp float;` across all custom shaders.
  - **Programmer-Office Theme Check:** Folded calendar paper planes, unfolding "OOO" auto-reply envelope, orbiting 18-cup Coffee Run tray, VIP-lanyard Plus One escort bubble, and Clear Your Schedule calendar-wipe wave with standby hourglasses read unmistakably as executive-office workflow with zero generic fantasy shapes.
