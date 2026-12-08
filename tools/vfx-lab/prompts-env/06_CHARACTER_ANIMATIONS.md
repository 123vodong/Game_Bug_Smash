# Master 36-Champion Procedural & Hybrid Character Animation Architecture

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Target Modules:** `src/three/units/proc.js`, `src/three/units/champions.js`, `src/three/assets/skill-assets.js`, `src/three/hud/champ-stage3d.js`  
**Silhouette Contract:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](./05_CHARACTER_SILHOUETTE_MATRIX.md)  
**VFX Choreography Reference:** [`../prompts/MASTER_TOPOLOGY_MATRIX.md`](../prompts/MASTER_TOPOLOGY_MATRIX.md)

---

## 1. Animation State Machine & Deterministic Pose Blending

### 1.1 Architecture Overview
Replace the current snap-driven `ProcRig.update(dt, speed, dead)` (which overwrites raw Euler angles directly with zero blending) and the limited 4-clip GLB cycle with a unified **Procedural + GLB-Blended Animation State Machine** exposed through a deterministic pure-evaluation contract:

```js
// Deterministic evaluation signature on ProcRig and hybrid ChampView controller:
evaluatePose(state, dt, t) -> void // mutates pre-allocated limb transforms in-place; zero allocations
```

- **Priority Stack (Highest -> Lowest):**
  1. `DEATH` (`dead === true`) — overrides all layers, freezes sockets on floor, ramps emissive screens down to `0`.
  2. `CC_OVERRIDE` (`cc:airborne` > `cc:stun` / `cc:suppress` > `cc:fear` > `cc:charm` > `cc:root`) — parsed from `TeamChamp.buffs` tags.
  3. `STANCE_SWAP` (`0.28 - 0.36 s` flourish on stance transition for `cleaner`, `dev`, `stack`, `cloudy`, `ledger`, `arch`).
  4. `CAST_SKILL` (`cast_slam`, `cast_thrust`, `cast_sweep`, `cast_channel`, `cast_dash`) — triggered by `c.action_seq` change on slots `q`, `w`, `e`, `r`.
  5. `BASIC_ATTACK` (3-beat `MELEE_CLEAVE`, `MELEE_JAB`, `MELEE_SLAM`, `RANGED_WAND_CAST`, `RANGED_RIFLE_SNAP`, `HYBRID_MOP_BUCKET`).
  6. `RECALL` (channel active during authoritative `RECALL_MS`).
  7. `LOCOMOTION` (`sprint` > `run` > `walk`, velocity-driven with hysteresis `start > 70 px/s`, `stop < 25 px/s`).
  8. `IDLE` (archetype breathing + per-champion office-prop fidget cycle).
  - **Additive Overlay Layer (`HIT_FLINCH`):** Applies a `0.10 s` upper-torso and head kickback impulse additively on top of `IDLE`, `LOCOMOTION`, or `BASIC_ATTACK` without interrupting stride phase or canceling skill casts.

### 1.2 Smooth Cross-Fade Blending (Zero Jerky Snapping)
- **Procedural Rigs (`ProcRig`):** Every state outputs a target `PoseFrame` (preallocated typed struct storing `hipsY`, `hipsPitch`, `torsoRot[3]`, `headRot[3]`, `armLRot[3]`, `armRRot[3]`, `forearmL`, `forearmR`, `legLRot[2]`, `legRRot[2]`, `propOffset[6]`, `squash[3]`). Transitioning between states blends current pose -> target pose via critically damped exponential smoothing `alpha = 1 - Math.exp(-dt / tau)` with:
  - `tau = 0.035 s` (`~0.10 s` 95% settle) for combat snaps (`BASIC_ATTACK`, `CAST_SKILL`, `CC_OVERRIDE`).
  - `tau = 0.055 s` (`~0.16 - 0.18 s` 95% settle) for `IDLE <-> LOCOMOTION`, `RECALL`, and post-cast recovery.
- **GLB Hybrid Rigs (`mop.glb` / KayKit clips):** Uses `action.crossFadeFrom(prev, fadeSec, false)` with `fade = 0.10 s` for attack/cast entry and `0.16 - 0.18 s` for return to `Idle`/`Walk`.
- **Determinism & Practice Ground Scrubbing:** When `evaluatePose(state, 0, fixedT)` is called under `setPausedForScreenshot(true)` in VFX Practice Ground, the evaluator bypasses stateful smoothing and computes the exact analytical pose at time `t` so screenshots are 100% reproducible.
- **Reduced Motion (`setReducedMotion(true)`):** Clamps idle breathing/fidget amplitude to `0.35x`, disables secondary spring overshoot, disables hit-flinch head kick, and disables sprint boot dust bursts.

---

## 2. Role-Specific Idle (8 Archetype Idles + Prop Micro-Motion)

All idle poses enforce **Strict Ground-Pinned Feet (`y = 0.00`)**: ankle/foot contacts stay anchored on the ground plane during breathing and weight-shift cycles by compensating `hips.position.y` and subtle knee bend (`legL.knee`, `legR.knee`) whenever torso height shifts. Champion phase offsets (`phase0 = (hash(champId) % 628) * 0.01`) guarantee teammates never breathe in unison.

### 2.1 Eight Archetype Idle Signatures

| Archetype | Breathing Period & Squash | Base Posture & Weight Shift | Secondary Node Micro-Motion |
| --- | :---: | --- | --- |
| **`A1_BULWARK`** | `3.0 s` (`sy: +/- 0.015`) | Wide planted feet (`+/- 0.28`), proud upright chest (`pitch -0.04 rad`), shield/off-hand braced forward, slow lateral weight rock (`+/- 0.03 m`). | Utility belt & back canisters steady; shoulder pauldrons rise slightly on inhale. |
| **`A2_STRIKER`** | `2.1 s` (`sy: +/- 0.022`) | Athletic boxer bounce (`+0.09 rad` forward lean), knees lightly flexed, primary weapon angled diagonally ready to cleave or lunge. | Hoodie collar / lanyard gently bobs with vertical bounce (`2-frame` spring lag). |
| **`A3_PHANTOM`** | `2.4 s` (`sy: +/- 0.016`) | Low coiled predator crouch (`hipsY -0.06`, torso `+0.15 rad`), narrow foot stance, twin blades/grapple held close to ribs. | Split scarf / hood tail (`coatTail`) sways in slow figure-8 ambient breeze (`0.7 Hz`). |
| **`A4_COAT_MAGE`** | `2.8 s` (`sy: +/- 0.014`) | Tall poised upright stance, off-hand raised slightly palm-up conducting floating focus geometry, calm head scan left-right. | `orbitFocus` orbits at `1.2 rad/s` with `+/- 0.05 m` vertical sine bob; split coat hem (`coatL`/`coatR`) sways gently. |
| **`A5_MARKSMAN`** | `2.3 s` (`sy: +/- 0.016`) | Three-quarter sideways firing stance (`torso yaw -0.22 rad`), barrel/camera/launcher resting across chest-shoulder line, subtle scope sight-check. | Shoulder drone/ring-light pod hovers `+/- 0.03 m`; visor/lens specular catches key light. |
| **`A6_PACK_SUPPORT`** | `2.5 s` (`sy: +/- 0.020`) | Slightly forward counter-balanced posture carrying heavy dorsal pack, cheerful attentive head tilt (`+/- 0.08 rad`), hands ready on tool/mug/clipboard. | `packRig` settles with weight lag; antennas sway (`1.4 Hz`); Barista boiler vents tiny ambient steam puffs every `2.8 s`. |
| **`A7_CHASSIS_MECH`** | `1.9 s` (gyro bob `+/- 0.045 m`) | Zero leg drift: hovering pods (`embedded`, `cloudy`, `mod`) float smoothly at `y = 0.08 +/- 0.045 m`; wheeled chassis (`router`) settles on locked hubs with faint engine hum (`8 Hz`, `0.004 m`). | Domed head performs crisp mechanical `+/- 0.25 rad` sensor sweeps every `3.2 s`; antennas/LEDs blink in deterministic status pattern. |
| **`A8_MOBILITY_RIDER`** | `2.2 s` (`sy: +/- 0.020`) | `courier`: one boot planted on scooter deck, leaning over handlebars revving throttle; `cleaner`: casual mop-handle lean / bucket heft; `oncall`: caffeinated micro-jitter (`5.5 Hz`, `0.008 m`) peering at glowing pager. | Scooter headlight flicker / mop yarn gentle sway / oncall red beacon dome continuous `3.5 rad/s` rotation. |

### 2.2 Per-Champion Office-Prop Fidget Cycle (`4.5 - 7.5 s` Idle Interval)
When a champion remains stationary in `IDLE` for `4.5 - 7.5 s` (seeded per champion, also triggered on the Champion Select turntable), a `1.4 - 2.0 s` non-interrupting fidget plays and cancels instantly (`0.08 s` blend) on any move, attack, or cast input:
- **Typing / Debugging Laptop (`dev`, `growth`, `em`):** Tilts laptop horizontal at chest height, rapid two-hand finger-tap oscillation (`11 Hz`) with brief terminal screen brightness pulse (`0.70 -> 0.88`).
- **Tapping Stylus / Drafting Tablet (`pixel`, `wire`, `cloudy`):** Flicks stylus twice against off-hand tablet while `orbitFocus` snaps `90 deg`.
- **Sipping / Swirl Mug (`barista`, `aide`):** Raises mug/cup carrier toward head (`0.5 s`), pauses for sip (`0.4 s`), lowers with satisfied nod.
- **Spinning Wrench / Hefting Hammer (`ops`, `mod`, `stack`, `guard`, `lex`, `ledger`, `roadmap`):** Quick `360 deg` wrist flip on wrench/flashlight or authoritative two-hand tap on briefcase/ban-hammer/database maul.
- **Adjusting Glasses / Monocle (`model`, `lint`, `arch`, `hr`):** Off-hand lifts to temple/monocle frame (`0.35 s`) with subtle specular gleam pulse.
- **Checking Stopwatch / Pager / Phone (`sprint`, `oncall`, `appdev`, `viral`, `ticket`):** Snaps wrist up to eye-line, double-taps screen/crown, shakes head with quick alert LED blink.
- **Scout Drone / Camera Focus (`tester`, `clip`, `cache`, `router`, `embedded`):** Checks optic/lens zoom ring or hovers drone/ring-light in a tight figure-8 inspection loop.
- **Blade Twirl / Cable Tension (`zero`, `recruiter`, `closer`, `cabler`, `indie`):** Reverse-grip dagger spin, cable-reel ratchet click, or arcade joystick double-flick.
- **Scooter Rev / Mop Twirl (`courier`, `cleaner`):** Quick handlebar throttle blip with tiny rear-wheel spark, or jaunty `180 deg` mop-handle spin.

---

## 3. Locomotion (Walk / Run / Haste Sprint)

Locomotion is driven continuously by smoothed horizontal speed `this.speed` (sim `px/s`) with teleport filtering (`TELEPORT_PX = 500`, so Flash/blink/recall never triggers a phantom run burst).

### 3.1 Three Speed Bands & Kinematic Curves

| Band | Speed Range (`px/s`) | Stride Frequency (`rad/s`) | Forward Torso Lean | Arm / Leg Swing Amp | CoM Vertical Bob | Secondary & Ground Feedback |
| --- | :---: | :---: | :---: | :---: | :---: | --- |
| **Walk** | `70 - 259` | `6.5 + speed * 0.015` | `0.06 - 0.11 rad` | Arm `0.45 rad` / Leg `0.50 rad` | `0.04 m` | Relaxed upright stride, subtle shoulder counter-twist (`+/- 0.10 rad`), zero dust. |
| **Run** | `260 - 419` | `8.5 + speed * 0.016` | `0.15 - 0.22 rad` | Arm `0.88 rad` / Leg `0.90 rad` | `0.085 m` | Athletic knee-lift arc (`kneePitch = max(0, -cos(ph)) * 0.72`), crisp counter-phase torso twist (`+/- 0.20 rad`), coat/scarf trailing back. |
| **Haste Sprint** | `>= 420` (Overtime, Peak Hours, Rush buffs) | `12.5 + min(speed, 700) * 0.012` | `0.26 - 0.34 rad` | Arm `1.15 rad` / Leg `1.10 rad` (arms swept back on `A3_PHANTOM`) | `0.11 m` | Aerodynamic lean, `0.04` forward Z-stretch, subtle boot dust puffs spawned at `feet` socket every half-stride (`high`/`med` quality only). |

### 3.2 Articulated Two-Segment Limb Stride & Secondary Spring Physics
- **Articulated Knee & Ankle Clearance:** Legs compute both hip pitch `lx = -sin(ph) * amp` and knee bend `knee = max(0, sin(ph + 0.6)) * 0.65` so feet clear the floor cleanly during swing recovery and plant flat at `y = 0.00` during stance contact.
- **2nd-Order Secondary Spring (`2-3` frame lag):** Coat tails (`A4`), scarves/hood hems (`A3`), dorsal backpacks/antennas (`A6`/`A7`), and ties/lanyards (`A1`/`A2`) integrate a damped spring (`omega = 14 rad/s`, `zeta = 0.72`) driven by torso acceleration and turn rate `yawVel`, preventing stiff robotic motion while capping maximum angle at `+/- 0.65 rad` to avoid torso clipping.
- **Non-Human & Vehicle Locomotion Overrides:**
  - `A7_CHASSIS_MECH` (Hover: `embedded`, `cloudy`, `mod`): Pitch forward `0.18 - 0.30 rad` proportional to speed, bank into turns (`roll = clamp(-yawVel * 0.14, -0.35, 0.35)`), thruster glow ramps `+20%` (staying `< 0.90` idle bloom cap).
  - `A7_CHASSIS_MECH` (Wheeled: `router`): Tri-wheel hubs spin at `speed * 0.045 rad/s`, chassis leans into turns (`0.12 rad`), quad antennas flex backward by `speed * 0.0005 rad`.
  - `A8_MOBILITY_RIDER` (`courier`): Scooter wheels spin proportionally, rider crouches forward over handlebars, counter-steers fork `+/- 0.28 rad` with `yawVel`, emits subtle tire-friction sparks above `420 px/s`.

---

## 4. Basic Attack (3-Beat Kinesthetic Swing & Recoil)

Triggered by `ChampView.attack(tx, ty)` and synchronized with the VFX `atk.fire` socket charge (`weapon_tip` / `hand_r`):

### 4.1 Universal 3-Beat Timing Curve (Normalized `p in [0, 1]`, duration `0.28 - 0.38 s` scaled inversely with Attack Speed)
1. **Beat A — Wind-Up Anticipation (`p: 0.00 -> 0.28`, `easeInQuad`):** Weapon pulls back away from target, torso coils opposite to swing direction (`+/- 0.35 rad` yaw), `weapon_tip` aligns to receive `atk.fire` charge glint.
2. **Beat B — Release Snap (`p: 0.28 -> 0.52`, `easeOutQuart`):** Explosive forward extension; projectile spawns or melee damage registers at `p = 0.36`. Triggers `atkRecoil` root translation (`+0.22` melee lunge, `-0.14` ranged kickback) and brief `0.03 s` weapon-apex hold on heavy cleaves.
3. **Beat C — Follow-Through Settle (`p: 0.52 -> 1.00`, `easeInOutSine`):** Damped overshoot returns weapon smoothly into active `IDLE` or `LOCOMOTION` pose (lower body continues walking/running uninterrupted during ranged attacks).

### 4.2 Six Basic Attack Families (All 36 Champions)

| Attack Family | Motion Choreography | Assigned Champions |
| --- | --- | --- |
| **`MELEE_CLEAVE`** | Two-handed wide diagonal chop (`+115 deg -> -65 deg` torso twist, slight hop on release), heavy follow-through dip. | `stack`, `dev`, `lex` (3) |
| **`MELEE_JAB`** | Alternating right/left snappy forward lunge thrusts (`armR` extends `+0.28 m` along `+Z`, sharp wrist snap, minimal recovery). | `zero`, `courier`, `closer`, `growth`, `recruiter`, `cabler`, `sprint`, `oncall` (8) |
| **`MELEE_SLAM`** | Overhead vertical raise followed by heavy downward stamp/shoulder bash (`hipsY` drops `-0.08 m` on impact). | `guard`, `ledger`, `roadmap`, `em` (4) |
| **`RANGED_WAND_CAST`** | Crisp conductor wrist-flick forward while off-hand (`hand_l`) rises symmetrically in counter-balance; `orbitFocus` pulses forward. | `pixel`, `model`, `hr`, `lint`, `wire`, `arch`, `viral`, `aide`, `barista`, `ticket` (10) |
| **`RANGED_RIFLE_SNAP`** | Two-hand braced aim along `+Z`, sharp axial kickback (`-0.14 m` barrel recoil + `0.18 rad` muzzle climb), rapid re-sight settle. | `tester`, `appdev`, `cache`, `clip`, `indie`, `ops`, `embedded`, `cloudy`, `router`, `mod` (10) |
| **`HYBRID_MOP_BUCKET`** | Stance-aware: `Mop_Sweep` low horizontal bristle arc in `mop` stance vs `Mop_Toss` underhand slosh heave in `bucket` stance. | `cleaner` (1) |

---

## 5. Five Skill Cast Archetypes Synced to Shipped 5-Beat VFX

Every champion skill in `src/three/fx/skills/*.js` runs a deterministic **5-Beat VFX Timeline** (`Beat 1 Anticipation -> Beat 2 Telegraph -> Beat 3 Pre-Impact Hold (holdDip 50-110 ms) + Climax -> Beat 4 Sustained Payload -> Beat 5 Cooling Aftermath`). All 144 Q/W/E/R casts map cleanly to **5 Authoritative Cast Animation Archetypes** whose keyframes lock directly to Beats 1-5:

| Cast Archetype | Beat 1 (Anticipation) | Beat 2 (Telegraph) | Beat 3 (Pre-Impact Hold + Climax) | Beat 4 (Payload) | Beat 5 (Aftermath) | Rim & Recoil Hook |
| --- | --- | --- | --- | --- | --- | --- |
| **`cast_slam`** | Deep knee crouch (`hipsY -0.10`), weapon hoisted overhead (`armR -2.7 rad`, `armL -1.4 rad`). | Brief upward leap (`hipsY +0.26`) or coiled apex pause tracking `delay`. | `60 - 95 ms` apex hold-freeze, then violent downward smash (`armR -> +0.85 rad`, `torso pitch +0.38 rad`). | Held grounded slam crouch (`0.14 s`) while floor shockwave/monoliths erupt from `feet`. | Heavy push-up rise back to stance (`0.18 s` cross-fade). | `pulseRim(col, 1.8, 0.42)`, `triggerCastRecoil(slot, 0.55)` |
| **`cast_thrust`** | Back-foot plant, shoulder coil `-0.45 rad` yaw, weapon drawn close to hip/cheek. | Forward aim-lock line along `faceYaw`; `weapon_tip` illuminates. | `50 - 75 ms` recoil compression, then razor-fast `+Z` extension (`armR -1.65 rad`, `prop pz +0.28`, torso `+0.26 rad`). | Extended lance/muzzle brace absorbing kickback while projectile/hook travels. | Crisp draw-back settle (`0.14 s`). | `pulseRim(col, 1.5, 0.34)`, `triggerCastRecoil(slot, 0.42)` |
| **`cast_sweep`** | Full wind-up twist `-1.25 rad` yaw, arms tucked tight against chest. | Wide weapon flare signaling `cone` / `circle` arc footprint. | `45 - 65 ms` torsion lock, then high-speed `120 deg` (cleave) or `360 deg` (spin) torso whip (`tw = p * 2*PI`). | Follow-through deceleration arc matching ribbon/cyclone sweep. | Stabilizing foot-plant counter-twist (`0.16 s`). | `pulseRim(col, 1.6, 0.38)`, `triggerCastRecoil(slot, 0.35)` |
| **`cast_channel`** | Both hands draw inward to `chest` (`armL/armR -1.4 rad`), head tilts slightly up. | Sustained focus hold matching skill `delay` or `hold` (`minMs..maxMs`): subtle `0.06 m` levitation / weapon charge vibration (`18 Hz`). | `70 - 110 ms` inward implosion dip (`scale 0.94`), then explosive dual-arm fling outward (`armL/armR -2.35 rad`, chest flare). | Sustained open-arm conduit pose while beam/dome/singularity executes. | Smooth descent to ground-pinned stance (`0.18 s`). | `pulseRim(col, 2.1, 0.55)`, `triggerCastRecoil(slot, 0.48)` |
| **`cast_dash`** | Compressed sprinter launch crouch (`hipsY -0.12`, torso `+0.32 rad`). | Burst vector alignment along dash direction. | `40 - 55 ms` spring release into full aerodynamic horizontal tuck (`torso pitch +0.52 rad`, arms swept back `+0.95 rad`). | Velocity-stretched glide (`sz 1.12, sy 0.92`) through travel/wall-phase window. | Dramatic heel-skid brake (`torso pitch -0.10 rad` rebound + dust puff) into stance. | `pulseRim(col, 1.4, 0.32)`, `triggerCastRecoil(slot, 0.38)` |

### 5.1 Complete 36-Champion Q / W / E / R Cast Archetype Map

| Champ ID | Q Archetype | W Archetype | E Archetype | R Archetype |
| --- | --- | --- | --- | --- |
| `pixel` | `cast_thrust` (Laser Fence drag) | `cast_thrust` (Flexbox Orbs) | `cast_dash` (Ctrl+Z rewind) | `cast_channel` (Framework Rewrite) |
| `stack` | `cast_thrust` (SQL Hook) | `STANCE_SWAP` (`open`/`allies`) | `cast_slam` (Portal Pair) | `cast_slam` (Database Lock) |
| `ops` | `cast_channel` (Health Check) | `cast_thrust` (Hotfix Tether) | `cast_dash` (Hot Swap) | `cast_channel` (Blue-Green Deploy) |
| `tester` | `cast_channel` -> `cast_thrust` (Unit Test hold) | `cast_slam` (Scout Drone) | `cast_dash` (Edge Case vault) | `cast_channel` -> `cast_thrust` (Regression Barrage) |
| `zero` | `cast_thrust` (Fork Process) | `cast_dash` (Context Switch) | `cast_sweep` (Brute Force 360) | `cast_thrust` (Zero-Day execute) |
| `model` | `cast_channel` (Gradient Descent) | `cast_channel` (Overfit) | `cast_slam` (Random Forest) | `cast_channel` (Big Data) |
| `guard` | `cast_channel` -> `cast_dash` (Shoulder Bash hold) | `cast_slam` (Clipboard of Rules) | `cast_slam` (Barricade) | `cast_slam` (Building Lockdown) |
| `cleaner` | `cast_sweep` (Mop) / `cast_thrust` (Bucket) | `STANCE_SWAP` (`mop`/`bucket`) | `cast_dash` (Mop) / `cast_channel` (Bucket) | `cast_sweep` (Mop 360) / `cast_slam` (Bucket Flood) |
| `courier` | `cast_dash` (Express Delivery) | `cast_slam` (Pick Up Order hoist) | `cast_dash` (Deliver) | `cast_channel` (Peak Hours rev) |
| `embedded` | `cast_slam` (Deploy Turret) | `cast_channel` (Overclock) | `cast_sweep` (Coolant Vent) | `cast_channel` (Controlled Burst) |
| `dev` | `cast_sweep` (Refactor arc) | `STANCE_SWAP` (`main`/`hotfix`/`feature`) | `cast_dash` (git checkout -b) | `cast_slam` (Merge Conflict) |
| `appdev` | `cast_thrust` (Push Notification) | `cast_channel` (Burst Update) | `cast_sweep` (Swipe Left reload) | `cast_channel` (App Store Launch) |
| `sprint` | `cast_slam` (Daily Stand-up) | `cast_channel` (Sprint Planning) | `cast_dash` (Story Points) | `cast_channel` (All Hands Sprint) |
| `cache` | `cast_thrust` (Batch Job) | `cast_channel` (Cache Line) | `cast_dash` (Failover blink) | `cast_channel` (Full Table Scan) |
| `hr` | `cast_thrust` (Feedback Hook) | `cast_channel` (Buddy System) | `cast_slam` (Policy Update) | `cast_channel` (Mandatory Meeting) |
| `lint` | `cast_thrust` (Nit Pin) | `cast_slam` (Blocker Pin) | `cast_thrust` (Suggestion Pin) | `cast_channel` (Merge When Resolved) |
| `barista` | `cast_thrust` (Espresso Shot) | `cast_channel` (Steamed Milk) | `cast_sweep` (Syrup Spill) | `cast_channel` (Serve) |
| `oncall` | `cast_dash` (Ping hop) | `cast_thrust` (Page Everyone) | `cast_slam` (Postmortem) | `cast_channel` (Rollback) |
| `lex` | `cast_sweep` (Cross-Examination) | `cast_slam` (Exhibit A) | `cast_dash` (Subpoena) | `cast_slam` (Closing Argument) |
| `closer` | `cast_dash` (Pitch/Follow-up/Close) | `cast_channel` (Quota Pressure) | `cast_sweep` (Counteroffer) | `cast_channel` (Quota Season) |
| `growth` | `cast_thrust` (Growth Loop) | `cast_thrust` (Track & Tag) | `cast_channel` (Viral Burst) | `cast_dash` (Hockey Stick) |
| `wire` | `cast_thrust` (Sketch) | `cast_slam` (Auto Layout) | `cast_channel` (Lo-Fi Filter) | `cast_channel` (Final Mockup) |
| `indie` | `cast_dash` (Tumble) | `cast_thrust` (Crash Report) | `cast_slam` (Save Point) | `cast_channel` (Gold Master) |
| `mod` | `cast_thrust` (Flag Post) | `cast_slam` (Rules of Engagement) | `cast_slam` (Mute hammer) | `cast_channel` (Community Guidelines) |
| `ledger` | `cast_sweep` (Audit Trail) | `STANCE_SWAP` (Quarterly Close) | `cast_channel` (Compound Interest) | `cast_slam` (Foreclosure) |
| `roadmap` | `cast_thrust` (Sticky Note) | `cast_slam` (Milestone) | `cast_dash` (Pivot) | `cast_dash` -> `cast_slam` (Hard Deadline) |
| `recruiter` | `cast_thrust` (Cold Call) | `cast_slam` (Non-Compete) | `cast_dash` (Poach) | `cast_thrust` (Headhunted) |
| `arch` | `cast_slam` (Monolith Drop) | `cast_thrust` (Event Bus) | `cast_channel` (Circuit Breaker) | `STANCE_SWAP` / `cast_channel` (Cloud Migration flight) |
| `cloudy` | `cast_thrust` (Autoscale Burst) | `STANCE_SWAP` (`edge`/`core`) | `cast_dash` (Spot Instance) | `cast_channel` (Load Spike) |
| `router` | `cast_thrust` (Ping Burst) | `cast_channel` (Port Scan) | `cast_slam` (Port Forward) | `cast_channel` (Broadcast Storm) |
| `em` | `cast_thrust` (Action Item) | `cast_channel` (Pep Talk) | `cast_slam` (Performance Review) | `cast_slam` (Mandatory 1-on-1) |
| `cabler` | `cast_thrust` (Grapple Shot) | `cast_thrust` (Zip Tie) | `cast_slam` (Static Shock) | `cast_thrust` -> `cast_dash` (Live Wire) |
| `viral` | `cast_channel` -> `cast_thrust` (Hot Take hold) | `cast_thrust` (Hashtag) | `cast_sweep` (Clickbait) | `cast_channel` (Going Viral) |
| `clip` | `cast_thrust` (Cold Open) | `cast_slam` (Ring Light) | `cast_dash` (Jump Cut) | `cast_channel` (Go Live) |
| `ticket` | `cast_thrust` (Escalate hook) | `cast_channel` (Knowledge Base) | `cast_slam` (Raise Ticket) | `cast_channel` (Major Incident) |
| `aide` | `cast_thrust` (Out of Office Reply) | `cast_channel` (Coffee Run) | `cast_dash` (Plus One attach) | `cast_channel` (Clear Your Schedule) |

---

## 6. Reactive Combat States

### 6.1 Additive Hit-Flinch Micro-Kick (`0.10 s`)
- Triggered alongside `ChampView.flash()` when damage is taken.
- Applies an additive impulse to `torso.rotation.x` (`-0.14 rad`), `torso.rotation.z` (`+/- 0.10 rad` alternating), and `headG.rotation.x` (`+0.12 rad`) that decays via `Math.sin(p * Math.PI) * (1 - p)`.
- Strictly additive on top of lower-body `LOCOMOTION` and active `CAST_SKILL` poses — never stalls movement stride or cancels ability windups.

### 6.2 Crowd-Control (CC) Poses (`cc:*` Buff Tags)
Parsed directly from `c.buffs` (`parseKitTags` / string checks) with `0.10 s` cross-fade entry:

| CC Tag | Pose Specification |
| --- | --- |
| **`cc:stun` / `cc:suppress`** | Hunched spine (`torso pitch +0.28 rad`), heavy drooping shoulders (`armL/armR +0.35 rad`), figure-8 dizzy head wobble (`head yaw = sin(t * 20) * 0.22`, `roll = cos(t * 10) * 0.16`), knees buckled slightly (`hipsY -0.07`). |
| **`cc:airborne`** | Model lifts along airborne parabola (`hipsY` tracks knockup height), limbs tucked tightly (`legs -0.75 rad`, `arms -1.35 rad`), controlled mid-air tumble (`torso pitch +0.65 rad`, slow `2.4 rad/s` spin), followed by `0.12 s` squash landing (`sy: 0.84, sx/sz: 1.12`) on touchdown. |
| **`cc:root`** | Feet strictly locked at `y = 0.00` (zero stride swing), torso leans `+0.26 rad` forward straining against tether with alternating shoulder pull (`+/- 0.18 rad` at `4.5 Hz`). |
| **`cc:charm`** | Upright weightless drift (`hipsY +0.06 + sin(t * 4) * 0.03`), arms softly half-raised forward (`-0.85 rad`), dreamy head tilt (`roll +0.20 rad`). |
| **`cc:fear`** | Frantic arms-up flail (`armL/armR -2.4 +/- sin(t * 28) * 0.35 rad`), terrified backward head glance (`yaw +/- 0.45 rad`), double-cadence scramble legs. |

### 6.3 Recall Channel Loop (`RECALL_MS`)
When recall channel is active (`buffs` recall tag / channel state):
- **0.00 -> 0.25 s (Settle):** Champion drops cleanly into a grounded kneel (`A1`/`A2`/`A3`/`A5`) or perches on an instant holographic office-chair/hover-pad (`A4`/`A6`/`A7`/`A8`).
- **0.25 -> (RECALL_MS - 0.60 s) (Office Break Loop):** Plays an unmistakable programmer-office recall action: typing urgently on glowing laptop (`dev`, `pixel`, `arch`, `growth`, `em`), sipping espresso (`barista`, `ops`, `aide`), frantically tapping pager (`oncall`, `ticket`), or checking watch/calendar (`sprint`, `hr`, `roadmap`).
- **Final 0.60 s (Upload Beam Ramp):** Champion stands/levitates `+0.18 m`, `uRimIntensity` ramps quadratically `0.0 -> 1.85` in team cyan/gold, ending in a crisp `0.08 s` vertical scale-compress vanish on fountain teleport.

### 6.4 Stance-Swap Flourish (`0.28 - 0.36 s`)
- **`cleaner` (`mop` <-> `bucket`):** `360 deg` torso spin (`Mop_Switch`), tool mesh visibility flips at midpoint `p = 0.50` (`Tool_Mop` <-> `Tool_Bucket`), `sockets.weapon_tip` switches atomically (`_weaponTipMop` <-> `_weaponTipBucket`), water-droplet rim pulse.
- **`dev` (`main` / `hotfix` / `feature`):** Rapid clamshell laptop flip-snap at chest height + `STANCE_TINT` (`0xffb0d0` hotfix / `0xb8f5a0` feature) rim pulse and screen color update.
- **`stack` (`open` <-> `allies`):** Shield-louver slam rotation (`+90 deg` snap), dorsal RAID LEDs switch emerald (`open`) <-> amber (`allies`).
- **`cloudy` (`edge` <-> `core`):** Hover chassis pops `+0.14 m`, dual wing antennas fold inward (`edge`, speed profile) or unfold wide (`core`, artillery profile) with cyan/indigo rim flash.
- **`ledger` (Quarterly Close / Budget Shield):** Accountant visor snaps down `0.15 rad`, brass calculator slams vault shield with gold rim pulse.
- **`arch` (Cloud Migration Flight):** Trench-coat skirts flare outward `+0.45 rad`, body lifts `+0.55 m` into horizontal flight hover with ultraviolet under-glow.

### 6.5 Death Collapse (`0.65 s`)
- **0.00 -> 0.18 s (Impact Buckle):** Knees buckle (`hipsY -0.18`), chest snaps backward (`-0.25 rad`), arms throw wide.
- **0.18 -> 0.50 s (Slump):** Body tips smoothly to floor (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`), damped `12%` bounce settle on impact at `p = 0.78`.
- **0.50 -> 0.65 s (Power-Down):** Held prop tilts loosely to rest beside hand; `Mat 2 (accent)` screens/visors/beacons flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) like a hardware power-off / BSOD and extinguish completely; `uRimIntensity` locks to `0.0`.

---

## 7. 3D Champion Select Showcase Hooks (`src/three/hud/champ-stage3d.js`)

The 3D turntable stage (`createChampStage3D`) instantiates real `ChampView` rigs on the hexagonal holographic plinth (`HERO_Y = 0.08`, `heroScale = 1.25`). All 36 upgraded rigs integrate seamlessly with these four showcase hooks:

| Stage Event | Existing API Hook | Upgraded Animation Choreography |
| --- | --- | --- |
| **Hero Entrance Drop-In** | `setChampion(id, hat)` -> `spawnHero(id)` (`SWAP_ANIM_S`: extend `0.28 s` -> `0.42 s`) | Hero spawns at `HERO_Y + 0.35 m` scaled `0.72` with `easeOutBack`, drops onto hexagonal plinth at `t = 0.18 s` triggering a `0.14 s` knee-compression landing settle (`sy: 0.88 -> 1.0`), dust/glyph ring pulse (`ringPulse = 1.0`), and champion-accent `pulseRim(targetAccent, 1.65, 0.42)`. |
| **Idle Fidget Showcase Loop** | `tick(nowMs)` idle timer (`5.5 s` interval when `!dragging && lockT <= 0`) | Calls `champView.triggerFidget()` automatically so players inspecting the 3D turntable see each champion's unique office personality (laptop typing, coffee sip, wrench flip, drone hover, monocle adjust, pager check). |
| **Q / W / E / R Skill Preview** | `triggerPose(slotName)` (tap turntable or click skill icon) | Triggers the champion's exact mapped Cast Archetype (`cast_slam`, `cast_thrust`, `cast_sweep`, `cast_channel`, `cast_dash`), matching prop flourish, `triggerCastRecoil(slot, 0.32)`, `pulseRim(targetAccent, 1.65, 0.48)`, and pedestal ring pulse. |
| **Lock-In Signature Salute** | `triggerLock()` (`LOCK_ANIM_S = 0.80 s`, camera zooms `camBasePos -> camLockPos`) | Executes a bespoke `0.75 s` hero salute pose (laptop snap-shut salute for `dev`/`em`, raised mug toast for `barista`, triumphant ban-hammer plant for `mod`, stylus flourish for `pixel`, helmet visor snap + throttle rev for `courier`, database slam for `stack`) synced to `GOLD_HEX (0xf0d58a)` `pulseRim(GOLD_HEX, 2.35, 0.85)` and golden outer calibration ring surge. |

---

## 8. Performance & Verification Gates

1. **Zero Per-Frame Heap Allocations:** All pose structs, temporary vectors/quaternions, and spring state arrays are allocated once in `ProcRig` / `ChampView` constructor.
2. **Smooth Blend Verification:** Switching `Idle -> Run -> Basic Attack -> Skill Cast -> CC -> Idle` must exhibit zero 1-frame limb pops (`maxDeltaAngle <= 0.45 rad/frame` at `60 FPS`).
3. **Ground Contact Audit:** At `60 FPS` and `30 FPS`, verify feet never float above `y = 0.03` or clip below `y = -0.02` during `IDLE`, `LOCOMOTION` stance phase, `cc:root`, or `RECALL`.
4. **Socket Sync Audit:** Verify `weapon_tip` reaches peak extension on the exact VFX Beat 3 climax frame across all 5 cast archetypes (`cast_slam`, `cast_thrust`, `cast_sweep`, `cast_channel`, `cast_dash`).
5. **Reduced Motion & Low Quality Check:** Confirm `setReducedMotion(true)` clamps sway/fidget/dust cleanly and `Quality: low` disables secondary springs while keeping core silhouette and cast readability intact.
