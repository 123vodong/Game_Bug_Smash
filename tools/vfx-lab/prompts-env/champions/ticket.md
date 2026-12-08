# 3D Champion Model, PBR Material & Animation Brief — Ticket (`ticket`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Art Direction:** [`00_MASTER_3D_ART_DIRECTION.md`](../00_MASTER_3D_ART_DIRECTION.md)
- **Silhouette Matrix:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](../05_CHARACTER_SILHOUETTE_MATRIX.md) (Batch 6, Entry #35)
- **Animation Architecture:** [`06_CHARACTER_ANIMATIONS.md`](../06_CHARACTER_ANIMATIONS.md)
- **Companion 5-Beat VFX Brief:** [`ticket.md`](../../prompts/ticket.md)
- **Target Modules:** `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js`, `src/three/hud/champ-stage3d.js`

---

## 1. Header, Archetype Lock & Socket Contract

### 1.1 Authoritative Champion Metadata (`shared/moba/champions.js`)

| Field | Authoritative Value |
| --- | --- |
| `id` / `name` / `title` | `ticket` / **Ticket** / *the IT Helpdesk* |
| `role` / `lane` | `Catcher` / `support` |
| `attackType` / `atkRange` | `ranged` / `460 px` (`4.6 u` at `S = 0.01`) |
| `colorHex` | `#4fc3f7` (`0x4fc3f7`) |
| `look` (`outfit` / `hat` / `prop`) | `polo` / `headset` / `lanyard` |
| `look.palette` | `[0x4fc3f7 (#4FC3F7), 0x2d3336 (#2D3336)]` |
| Legacy Rig Replaced | `ProcRig ('P:robot:dome', null, null)` (`SIZE_K: [1.0, 0.95]`) -> Sculpted `A6_PACK_SUPPORT` IT Helpdesk Catcher |

### 1.2 Archetype Lock & Isometric Silhouette Read

- **Locked Archetype:** `A6_PACK_SUPPORT` (Utility Support / Field Helpdesk)
- **Base Archetype Proportions (`H / ShW / WaistW / HipY / ShY / NeckY`):** `1.92 / 0.94 / 0.66 / 0.78 / 1.48 / 1.66`
- **Final Scale Multiplier `[H, W]`:** `[1.00, 0.98]` (compact utility height `~1.38 u` after `CHAMP_SCALE = 0.72`)
- **Isometric Silhouette Read (`FOV 32 deg`, `pitch 55 deg`, `18 u` zoom):** Instantly legible from overhead by dual-earcup **cyan helpdesk support headset with boom mic**, sky-blue IT collared polo, towering rear-mounted **Dorsal Jira-Queue Ticket Dispenser Backpack** (`packRig`) feeding a protruding ribbon of perforated printed tickets with a top amber P1 alert beacon, a **retractable badge-lanyard escalation grapple reel** in `hand_r`, and an illuminated **Helpdesk Diagnostic Tablet** in `hand_l`.

### 1.3 Unified 6-Socket Compatibility Contract (Phase 1 VFX Parity)

All 6 sockets resolve deterministically via `ChampView.getSocketWorldPos(name, outVec3)` and `ChampView.getSocketBasis(name, outPos, outDir)` to preserve 100% parity with `src/three/fx/skills/ticket.js`:

| Socket Name | Rig Node Path | Local Offset `(x, y, z)` (Pre-Scale Rig Space) | VFX Consumer Anchor (`../../prompts/ticket.md`) |
| --- | --- | :---: | --- |
| `weapon_tip` | `armR -> forearmR -> handslot.r -> propMesh` | `(0.00, +0.62, +0.06)` (distal badge-lanyard grapple reel & ticket punch nozzle) | AA perforated ticket-stub dart launch, Q Escalate coiled telephone-cord grapple, W Knowledge Base wiki spline |
| `hand_r` | `armR -> forearmR -> handslot.r` | `(+0.50, +0.92, +0.16)` (grip rotated `+PI/2` on X) | Beat 1 punch-card flick, Q cord-winch recoil |
| `hand_l` | `armL -> forearmL -> handslot.l` | `(-0.50, +0.92, +0.18)` | E Raise Ticket beacon drop stamp, R P1 alarm trigger & E-reset glint |
| `chest` | `hips -> torso -> chest` | `(0.00, +1.30, +0.10)` | W Knowledge Base tether anchor, Q `520 px` pull destination pivot |
| `head` | `torso -> headG -> head` | `(0.00, +1.82, +0.02)` | Dual-earcup support headset crown, R P1 siren pulse, CC crown |
| `feet` | `this.root` | `(0.00, +0.04, 0.00)` | Ground-pinned idle anchor, E golden Raise Ticket beacon placement base |

---

## 2. Sculpted 3D Geometry Breakdown & Silhouette Budget

Plain ES-module Three.js r160 geometry (`src/three/units/proc.js` + `gear.js`) replacing the legacy `P:robot:dome` primitive. Sub-parts merge per limb into cached 3-group `BufferGeometry` instances.

| Limb / Node | Plain-JS Three.js r160 Primitives & Sculpting Rules | Material Groups | Tri Count (LOD0) |
| --- | --- | :---: | :---: |
| `torso` | Agile 10-segment `LatheGeometry` sky-blue IT collared polo torso, beveled `ExtrudeGeometry` crisp polo collar & 2-button placket, chest ID lanyard strap with steel badge clip, utility canvas belt with belt-mounted coiled phone handset holster | `0, 1, 2` | `184` |
| `head` | Sculpted 10x8 oval `LatheGeometry` head with neat parted hair cap + prominent **IT Helpdesk Support Headset** (`TorusGeometry` brushed-steel headband + dual oversized cyan-rimmed cylindrical earcups + articulated curved mic boom with glowing mute LED) | `0, 1, 2` | `146` |
| `armR` + `forearmR` | Tapered `CylinderGeometry(0.09, 0.072, 0.32, 8)` short-sleeve polo cuff + forearm + sculpted gripping hand | `0` | `72` |
| `armL` + `forearmL` | Symmetrical short-sleeve polo cuff + forearm + sculpted hand bracing diagnostic tablet | `0` | `72` |
| `legL` + `legR` | Articulated dark navy IT chinos (`0.115 -> 0.086` thigh, knee crease, `0.086 -> 0.072` cuff) + comfortable matte-slate office sneakers flat at `y = 0.00` | `0` | `128` |
| `packRig` (Dorsal Jira Ticket Dispenser Pack) | Tall beveled steel-and-cyan thermal **Ticket Queue Printer Backpack** (`ExtrudeGeometry` housing at `z = -0.34`, `y = +1.34`), recessed cyan queue-count OLED readout, curved protruding stack/ribbon of perforated printed tickets (`ExtrudeGeometry` fan), top cylindrical amber **P1 Strobe Beacon** | `0, 1, 2` | `146` |
| `hand_r` Prop (Lanyard Grapple Reel & Handset) | Brushed-steel retractable spring-loaded badge-lanyard winch reel (`CylinderGeometry`) + curled ergonomic helpdesk escalation clasp (`+0.62` tip) | `0, 1, 2` | `74` |
| `hand_l` Prop (Helpdesk Diagnostic Tablet) | Beveled dark-slate IT rugged tablet (`ExtrudeGeometry`, `0.26 x 0.34`) with glowing cyan-white Knowledge Base screen & status corner LEDs | `0, 1, 2` | `58` |
| **Total (LOD0 High/Med)** | **6 articulated limb buckets + `packRig` printer + grapple reel + tablet** | **3 Mats (`<= 3` DC)** | **`880 tris` (`<= 900`)** |

- **Draw-Call Budget:** `<= 3` draw calls per champion sharing 1 compiled `bs-champ-rim-v1` shader program.
- **Baked Vertical Vertex-AO:** Baked `0.72` beneath polo hem, dispenser pack underside, and earcup inner shadow ramping to `1.00` on headset crown and P1 beacon top.

---

## 3. 3-Role PBR Material & HDR Screen/LED Specification

Patched with `patchChampRim(mat, this._rimUniforms)` (`bs-champ-rim-v1`, Fresnel exponent `2.6`). Idle emissive stays strictly `< 0.90` for zero idle bloom halo under `UnrealBloomPass(threshold: 1.06)`.

| Material Slot | Assigned Surfaces | Base Hex Palette | `roughness` | `metalness` | `envMapIntensity` | Emissive / HDR Rule |
| --- | --- | --- | :---: | :---: | :---: | --- |
| **Mat 0 (`matte`)** | Sky-blue IT polo (`#4FC3F7`), dark navy chinos & sneakers (`#2D3436`), perforated white ticket paper stack (`#F2F6FA`), headset cushions, hair & skin | `#4FC3F7`, `#2D3436`, `#F2F6FA`, `#DFB89A` | `0.84` | `0.00` | `0.35` | `0x000000` idle; carries baked `0.72 - 1.00` vertical vertex-AO gradient. |
| **Mat 1 (`metal`)** | Brushed steel ticket-dispenser housing, lanyard grapple winch reel, headset headband band, rugged tablet bumpers (`#B8C2CC`) | `#B8C2CC`, `#788492` | `0.32` | `0.82` | `0.85` | `0x000000` idle; bright metallic corners separate the dorsal printer box from the blue polo. |
| **Mat 2 (`accent`)** | Dorsal queue-status LED display, diagnostic tablet KB screen, headset earcup LED rings (`#4FC3F7`), top P1 strobe dome (`#FFD23F` idle -> `#FF3B3B` R climax) | `#4FC3F7`, `#FFD23F` (idle) / `#B2EBF2` (W) / `#FF3B3B` (R) | `0.12` | `0.10` | `1.00` | **Idle:** `0.75` (`< 0.90`, zero bloom). **Cast Peaks:** Q `#4FC3F7 @ 1.75`, W `#B2EBF2 @ 1.55`, E `#FFD23F @ 1.80`, R `#FF3E3B @ 2.20`. |

### Reactive Fresnel Rim Tint Map (`uRimColor` / `uRimIntensity`)

| Trigger State | `uRimColor` | Peak `uRimIntensity` | Decay / Behavior |
| --- | :---: | :---: | --- |
| Idle | `0x000000` | `0.00` | Clean silhouette |
| Cursor Hover / Target Lock | `0x4fc3f7` | `0.45` | Crisp cyan helpdesk rim |
| Hit Flash (`flashT = 0.14 s`) | `0xffffff` | `1.10` | `0.14 s` additive flash |
| Q — Escalate | `0x4fc3f7` | `1.65` | `0.34 s` quadratic decay |
| W — Knowledge Base (Active Tether `5000 ms`) | `0xb2ebf2` | `1.45` -> `0.45` sustained | Soft periwinkle rim pulsing every `500 ms` heal/shield tick |
| E — Raise Ticket | `0xffd23f` | `1.60` | `0.36 s` golden priority flare |
| R — Major Incident (+ E Reset) | `0xff3e3b` | `2.20` | `0.55 s` crimson P1 alarm surge + brief gold flash on `hand_l` |
| Champ Select Lock-In Salute | `0xf0d58a` (`GOLD_HEX`) | `2.35` | `0.85 s` golden rim surge |

---

## 4. Signature Weapon, Back/Shoulder Prop & Stance Gear

1. **Primary Weapon (`hand_r` — Retractable Badge-Lanyard Escalation Grapple Reel):**
   - Brushed-steel heavy-duty retractable cord winch paired with an ergonomic P1 escalation clasp at `weapon_tip` (`+0.62`), visibly anchoring **Q (Escalate)** coiled telephone-cord pulls and **AA** perforated ticket-stub darts.
2. **Off-Hand Tool (`hand_l` — Helpdesk Diagnostic Tablet):**
   - Ruggedized dark-slate IT support slate displaying glowing Knowledge Base articles and P1 severity toggles; drops **E (Raise Ticket)** golden beacons and triggers **R (Major Incident)** emergency escalations.
3. **Dorsal Silhouette Anchor (`packRig` — Jira-Queue Ticket Dispenser Backpack):**
   - Large rear-mounted vertical printer chassis (`z = -0.34`, `y = +1.34`, `A6_PACK_SUPPORT` defining landmark) featuring a glowing cyan queue screen, a fanned ribbon of freshly printed white ticket stubs curling out the top slot, and a prominent amber/red cylindrical **P1 Strobe Beacon** on the upper right shoulder edge.
   - `packRig` settles with heavy weight-lag (`omega = 14`, `zeta = 0.72`), and the protruding paper ticket ribbon flutters dynamically when moving or printing on `Q`/`E`.
4. **Live Kit / Buff Visual State Feedback:**
   - **W Active Tether (`5000 ms`):** `hand_l` tablet screen brightens (`1.30` `#B2EBF2`) and pulses every `500 ms` in lockstep with ally heal/shield ticks.
   - **R E-Reset Cue:** Casting **R (Major Incident)** flashes the dorsal P1 strobe dome crimson (`2.20` HDR) for `0.65 s` while pulsing a golden `#FFD23F` ticket-ready gleam across `hand_l` to confirm E cooldown reset.

---

## 5. Full Animation State Machine & 5-Beat VFX Pose Sync

Evaluated deterministically via `evaluatePose(state, dt, t)` with zero per-frame allocations (`tau = 0.035 s` combat snaps, `tau = 0.055 s` recovery).

### 5.1 Ground-Pinned Idle & Office-Prop Fidget (`A6_PACK_SUPPORT`)
- **Base Idle (`2.5 s` breathing cycle, `sy: +/- 0.020`):** Slightly forward counter-balanced stance carrying the dorsal ticket dispenser (`packRig` weight lag), attentive helpful head tilt (`+/- 0.08 rad`), feet strictly pinned at `y = 0.00`, headset mic nodding gently (`1.4 Hz` ticket ribbon flutter).
- **Office-Prop Fidget (`4.5 - 7.5 s` interval, `1.7 s` duration, cancels in `0.08 s`):** **Checking Queue Tablet & Tearing Ticket** — raises `hand_l` diagnostic tablet to eye-line, double-taps the screen, reaches `hand_r` briefly toward the dorsal dispenser slot as a queue chime flashes the amber P1 LED (`0.75 -> 0.88`, zero idle bloom), and shakes head with a quick sigh.

### 5.2 Locomotion (`Walk` / `Run` / `Haste Sprint`)
- **Walk (`70 - 259 px/s`):** Stride `6.5 + speed * 0.015`, slight forward lean `0.09 rad`, arm/leg swing `0.45 / 0.50 rad`, CoM bob `0.04 m`; dorsal dispenser bobs with `2`-frame weight lag.
- **Run (`260 - 419 px/s`):** Stride `8.5 + speed * 0.016`, forward lean `0.18 rad`, crisp knee lift (`0.72 rad`), torso counter-twist `+/- 0.20 rad`, CoM bob `0.085 m`; printed ticket ribbon streams backward (`clamp +/- 0.55 rad`).
- **Haste Sprint (`>= 420 px/s`, e.g., W tether / haste buffs):** Stride `12.5 + min(speed, 700) * 0.012`, forward lean `0.28 rad`, `0.04` Z-stretch, subtle boot dust puffs at `feet` (`high`/`med`).

### 5.3 Basic Attack (`RANGED_WAND_CAST`, `0.28 - 0.36 s` Scaled by AS)
- **Beat A — Wind-Up (`p: 0.00 -> 0.28`, `30 ms` sync):** `triggerCastRecoil(sid, 'atk', 0.35)`; crisp hole-punch flick back on `hand_r` reel while `hand_l` diagnostic tablet lifts in counter-balance.
- **Beat B — Release Snap (`p: 0.28 -> 0.52`, dart at `p = 0.36`):** Snappy forward wrist flick firing the perforated cyan ticket-stub dart (`-0.12 m` recoil); lower body continues walking uninterrupted.
- **Beat C — Follow-Through (`p: 0.52 -> 1.00`):** Smooth recovery into attentive helpdesk stance.

### 5.4 Per-Slot Q / W / E / R Cast Archetype & 5-Beat VFX Sync (`../../prompts/ticket.md`)

| Slot | Skill Name | Cast Archetype | Beat 1 -> Beat 2 (Anticipation / Telegraph) | Beat 3 (Pre-Impact Hold + Climax) | Beat 4 -> Beat 5 (Payload / Recovery) | Rim & Recoil Hooks |
| :---: | --- | :---: | --- | --- | --- | --- |
| **Q** | Escalate | `cast_thrust` | `0 -> 55 ms` whips coiled lanyard reel back (`-0.45 rad` shoulder coil), back-foot plant aiming down `900 px` corridor | `55 ms` hold-music snap extension (`armR -1.65 rad`, `prop pz +0.28`) firing escalation clasp; torso braces backward on `520 px` yank | Braced two-hand reel pull while target slides inward; `0.14 s` cord-retract settle | `pulseRim(0x4fc3f7, 1.65, 0.34)`, `triggerCastRecoil('q', 0.50)` |
| **W** | Knowledge Base | `cast_channel` | `0 -> 45 ms` opens holographic wiki index on `hand_l` tablet drawn near `chest` (`armL/armR -1.35 rad`) | `45 ms` KB handshake dip (`scale 0.95`), then open-palm conduit gesture toward ally locking `600 px` spline | Relaxed linked support posture with subtle rhythmic `500 ms` wrist nods; `0.16 s` settle on `tetherEnd` | `pulseRim(0xb2ebf2, 1.45, 0.36)`, `triggerCastRecoil('w', 0.34)` |
| **E** | Raise Ticket | `cast_slam` | `0 -> 50 ms` hoists golden priority slip overhead (`armL -2.4 rad`), knees flex (`hipsY -0.08 m`) | Crisp downward stamp onto floor at `feet` (`armL +0.75 rad`, `torso pitch +0.34 rad`) activating `300 ms` arming bezel | Brief grounded confirmation crouch (`0.12 s`), rises cleanly as golden ticket beacon hovers | `pulseRim(0xffd23f, 1.60, 0.36)`, `triggerCastRecoil('e', 0.40)` |
| **R** | Major Incident | `cast_channel` | `0 -> 180 ms` slams both hands onto emergency red P1 panel at `chest` while dorsal strobe spins fast during `650 ms` telegraph | `95 ms` P1 siren swell crouch (`[555..650 ms]` `holdDip`, `scale 0.93`), then explosive dual-arm thrust outward at exact `t = 650 ms` slamming hollow `110..330 px` cable ring | Commanding alert posture radiating crimson beacon light; `0.18 s` descent to ready stance | `pulseRim(0xff3e3b, 2.20, 0.55)`, `triggerCastRecoil('r', 0.65)` |

### 5.5 Reactive States (`HIT_FLINCH`, CC, `RECALL`, `DEATH`)
- **Hit-Flinch (`0.10 s` additive):** `torso.rotation.x -0.14 rad`, alternating roll `+/- 0.10 rad`, `headG.rotation.x +0.12 rad`.
- **CC Overrides (`0.10 s` cross-fade):** Standard `06_CHARACTER_ANIMATIONS.md` poses for `cc:stun`/`cc:suppress`, `cc:airborne`, `cc:root`, `cc:charm`, and `cc:fear`.
- **Recall (`RECALL_MS`):** Perches cleanly on an instant holographic swivel office-stool (`0.25 s`), frantically tapping through incoming P1 tickets on the diagnostic tablet while tapping the headset earcup during the office-break loop, then levitates `+0.18 m` during final `0.60 s` upload ramp (`uRimIntensity -> 1.85`) before `0.08 s` vanish.
- **Death Collapse (`0.65 s`):** `0.00 -> 0.18 s` buckle; `0.18 -> 0.50 s` slump (`hips.rotation.x -> -1.45 rad`, `hipsY -> 0.24`, `12%` bounce cushioned slightly by dorsal printer pack); `0.50 -> 0.65 s` lanyard reel rolls loose, `Mat 2` queue OLED, tablet, and P1 strobe flicker twice (`0.8 -> 0.1 -> 0.6 -> 0.0`) and power off (`uRimIntensity = 0.0`).

---

## 6. 3D Showcase Stage, Quality Tier LOD & Verification Checklist

### 6.1 Champion Select Showcase (`src/three/hud/champ-stage3d.js`)
- **Entrance Drop-In (`0.42 s`):** Spawns at `HERO_Y + 0.35 m` scaled `0.72` (`easeOutBack`), lands on hexagonal plinth at `t = 0.18 s` (`sy: 0.88 -> 1.0`, `packRig` weight settle), plinth pulse, and `pulseRim(0x4fc3f7, 1.65, 0.42)`.
- **Turntable Idle Fidget (`5.5 s` interval):** Triggers the queue-tablet double-tap and dorsal ticket-check fidget automatically when idle.
- **Q / W / E / R Skill Previews:** `triggerPose('q'|'w'|'e'|'r')` plays `cast_thrust`, `cast_channel`, `cast_slam`, and `cast_channel` with dorsal P1 beacon flare and `#4FC3F7` rim pulse.
- **Lock-In Signature Salute (`0.75 s`):** Ticket taps the headset earcup with `hand_l`, rips a fresh glowing ticket ribbon upward off the dorsal dispenser with `hand_r`, and flashes a confident "Ticket Assigned" tablet tilt, synced to `pulseRim(0xf0d58a, 2.35, 0.85)`.

### 6.2 Quality Tier LOD & Reduced Motion
| Quality Tier | Geometry & Tri Budget | Materials & Rim | Secondary Motion & Shadows |
| --- | --- | --- | --- |
| **`high`** | Full LOD0 (`880 tris`), dual-earcup headset + boom mic, full dorsal ticket dispenser + printed ribbon + P1 beacon | 3-role PBR + `RoomEnvironment` IBL + `bs-champ-rim-v1` | 2nd-order `packRig` & paper ribbon spring + fidgets + `castShadow = true` (`2048`) |
| **`med`** | Full LOD0 (`880 tris`) | 3-role PBR + IBL + Fresnel rim | 1st-order `packRig` damp + `castShadow = true` (`1024`) |
| **`low` (`lite: true`)** | Simplified LOD1 (`464 tris` `<= 480`: belt holster, mic boom tip, individual ticket fan creases, tablet corner bumpers omitted; 6-seg limbs) | Single merged vertex-color `MeshStandardMaterial` (`1` draw call), rim off | Rigidly parented `packRig` (springs off), `castShadow = false` |

- **`setReducedMotion(true)`:** Clamps idle head tilt, `packRig` sway, and fidget amplitude to `0.35x`, disables paper-ribbon spring overshoot, disables hit-flinch head kick, and disables sprint dust bursts.

### 6.3 5-Point Visual & Technical Acceptance Checklist
1. **Unlit Black-Fill Isometric Silhouette Test (`18 u` zoom, `55 deg` pitch):** Pure black fill confirms dual-earcup support headset + tall dorsal Jira ticket-dispenser pack with protruding printed paper stack + top P1 beacon read immediately distinct from `ops`, `hr`, `barista`, and `aide`.
2. **6-Socket Phase 1 VFX Alignment:** Trigger `AA`, `Q`, `W`, `E` (including ally `ticketUse` zip-line), and `R` (hollow `110..330 px` annulus) in VFX Practice Ground and verify zero drift across all 6 sockets.
3. **Zero Idle Bloom Gate:** Confirm `Mat 2` (`0.75` idle emissive `< 0.90`) produces zero white bloom halo under `UnrealBloomPass(threshold: 1.06)`, blooming strictly during active skill climaxes.
4. **Zero Per-Frame Allocations & Ground Pin:** Confirm `0` allocations in `evaluatePose()` / `update()`, `<= 3` draw calls, and office sneakers stay pinned within `y in [-0.02, +0.03]`.
5. **Programmer-Office Theme Lock:** Confirm IT helpdesk headset, sky-blue polo, dorsal Jira ticket printer pack, retractable lanyard grapple reel, and diagnostic tablet read unmistakably as IT Helpdesk support with zero generic robot/fantasy primitives.
