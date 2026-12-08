# Three.js AAA VFX Implementation Brief — Hira (`hr`)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** `src/three/fx/skills/hr.js`

---

## 1. Header & Rig Contract

| Field | Authoritative Value (`shared/moba/champions.js` & `src/three/units/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `hr` / **Hira** — *the People Partner* |
| **Role / Lane** | Support / `support` |
| **Attack Type / Range** | Ranged / `460 px` (`4.60` scene units at `S = 0.01`) |
| **3D Rig Type** | KayKit GLB (`Mage`, weapon `2H_Staff`, `SIZE_K: [1.1, 0.92]`, cast anim style `'channel'`) |
| **Office Gear (`look`)** | `outfit: 'blazer'`, `hat: 'bun'`, `prop: 'clipboard'`, `palette: [0x6D597A, 0xF7A072]` |
| **Primary Palette Hex** | `#F7A072` (warm peach HR stationery) / `#6D597A` (corporate blazer plum) |
| **Module Registration** | `export default { atk: { upgraded: true, ... }, q, w, e, r }` — every slot sets `upgraded: true` to suppress legacy `skill-presentation.js`, `signature-layers.js`, and `sprites.cast` overlap |

### Unified Bone & Socket Anchor Map (`units.getSocketWorldPos` / `units.getSocketBasis`)

| Socket Name | Rig Node Binding (`Mage` + `2H_Staff` / `clipboard`) | Primary VFX Attachment Role |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at tip of `2H_Staff` / `clipboard` (or `handslot.r` at local `(0, 0, 0.55)`) | `AA` origami memo-card launch, `Q` calendar-invite toss, `E` policy stamp projection |
| `hand_r` | `handslot.r` | Beat 1 staff flourish and calligraphy ribbon spool origin |
| `hand_l` | `handslot.l` | Secondary lanyard clasp trigger for `W` Buddy System and `R` calendar hold |
| `chest` | `chest` | `W` Buddy System lanyard badge-strap catenary anchor (when Hira is paired), Fresnel rim focus |
| `head` | `head` | `Q` charm halo alignment, `R` mute-bar acoustic seal elevation |
| `feet` | `root` (`y = 0.04`) | `E` floor handbook grid grounding, `R` conference-room block impact plane |

### Authoritative Sim Wire Events & Kit Tags

- **Basic Attack (`atk`):** `{ f, t, r: true }` — ranged `460 px`, replaces legacy `ATK_STYLE.hr` (`PLUS` at `speed: 1500`).
- **Q (`proj` + `cc`):** `{ k: 'proj', sid, slot: 'q', x, y, dx, dy, range: 880, speed: 1650, width: 75, color: 0xF7A072 }` + `hit` + `{ k: 'cc', id, type: 'charm', ms: 1100 }` (charmed target walks toward Hira).
- **W (`link` / `linkShare` / `linkEnd`):**
  - Start: `{ k: 'link', lid, a: aId, b: bId, ms: 6000, color: 0x7ED957 }` (links target ally `a` with nearest living teammate `b` within `pairRange: 700 px` — Hira herself counts — and heals both immediately). Synced `kit:link:<partnerId>` on both linked `TeamChamp.buffs`.
  - Damage Split Pulse: `{ k: 'linkShare', lid, a: victimId, b: partnerId, amt }` (throttled `4/s` per link; `50%` mitigated damage transferred non-lethally with partner HP floor `1`).
  - End / Break: `{ k: 'linkEnd', lid }` at `t = 6000 ms`, death, or when distance between `a` and `b` exceeds `breakRange: 900 px`.
- **E (`zone`):** `{ k: 'zone', sid, slot: 'e', x, y, r: 225, ms: 3000, tickMs: 500, color: 0xFFD59E }` (`range: 750 px`, `slow: 45% for 700 ms` refreshed per `500 ms` tick).
- **R (`circle`):** `{ k: 'circle', sid, slot: 'r', x, y, r: 360, delay: 650, color: 0xFF6B6B }` (`range: 800 px`, `silence: 2500 ms`, `slow: 40% for 2500 ms`).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Exact mirror of [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Batch 3, Champion 15):

| Champ & Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `hr` AA | Basic Attack (Ranged) | `Flocking Swarm` | Gliding origami peach-plum memo-card spinning along a gentle arc from `RightHand` staff tip | `#2E1E36` / `#F7A072` / `#FFF0E0 (2.0x)` | Ranged 460 px; socket `RightHand` staff | 35ms staff flourish; warm peach seal pop; 5 floating parchment motes |
| `hr` Q | Feedback Hook (`projectile`, charm) | `Spline Tendrils` | Curving rose-peach calligraphy ribbon unspooling around a glowing calendar-invite envelope that draws the charmed target back | `#361C2E` / `#F7A072` / `#FFF5EB (2.6x)` | Range 880 px, speed 1650, width 75 px; charm 1100 ms | 55ms invite toss; blooming warm speech-bubble heart ribbon + soft charm tether; drifting rose paper petals |
| `hr` W | Buddy System (`link`) | `Catenary Chains` | Twin braided lanyard badge-straps hanging in a shared emerald-peach catenary loop between two linked allies, flashing whenever damage splits | `#193020` / `#7ED957` / `#FFE8D6 (2.4x)` | Range 700 px, pair 700 px, break 900 px, 6000 ms; 50% dmg share + heal | 50ms lanyard clasp click; warm synchronized badge glow + tension pulse on shared hits; clean ribbon untie |
| `hr` E | Policy Update (`zone`) | `Orthogonal Cage` | Spreading floor-bound handbook page grid of glowing amber-plum compliance clauses with raised red-ink margin borders | `#30202E` / `#FFD59E` / `#FFF8E8 (2.4x)` | Range 750 px, radius 225 px, 3000 ms, tick 500 ms; slow 45% | 60ms stamp press; crisp floor-bound handbook sheet unfurl + 500ms ink-burn pulses; curling parchment ash |
| `hr` R | Mandatory Meeting (`circle`, silence) | `Architectural Drop` | Giant translucent conference-room calendar block slamming downward with a looming "NO DECLINE" mute-bar seal across the zone | `#381726` / `#FF6B6B` / `#FFF2E6 (3.0x)` | Range 800 px, radius 360 px, delay 650 ms; silence 2500 ms, slow 40% 2500 ms | 95ms calendar-chime hold; 2-frame muted-plum acoustic dampen flash + heavy block impact; lingering muted-mic floor icons |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### Ground-Pinned Idle Loop
- **Cycle Period:** `2.00 s` composed corporate sway (`evaluateAt(t)` modulo `2.00`), zero foot drift on `feet` (`y = 0.04`).
- **Pose & Squash/Stretch:** Upright diplomatic stance (`+/- 1.8%` gentle torso breathing), right hand rests on the `2H_Staff` / `clipboard` prop while the head tilts `5 deg` as if scanning a roster sheet.
- **Prop Follow-Through:** Two warm `#F7A072` miniature stationery motes orbit lazily around `weapon_tip` (luminance `0.75`, below `1.06` bloom threshold) with `3-frame` staff-tip follow-through on turnaround.

### Basic Attack (`AA`) — Origami Memo-Card (`Flocking Swarm`)
- **Handler Contract:** `atk: { upgraded: true, fire(k, a, fromPos, toPos), hit(k, a, hitPos) }`.
- **Beat 1 (Wind-Up, `0–35 ms`):** `units.triggerCastRecoil(sid, 'atk', 0.40)` performs a neat `2H_Staff` flick; a warm peach wax-seal glint flashes on `weapon_tip`.
- **Beat 2–3 (Flight, `speed: 1500 px/s`, range `460 px`):** Launches a folded 3D origami memo-card (`#2E1E36` dark-plum underside fold + `#F7A072` peach face + `2.0x` `#FFF0E0` crisp folded crest) banked gently along a curved horizontal arc, flanked by 3 tiny instanced paper-slip flockers (`createShardGeometry`) curling along seeded offset splines.
- **Hit Impact (`hit`):** Warm peach wax-seal pop at target `chest` + `units.pulseRim(tid, 0xF7A072, 0.85, 0.16)` + 5 seeded parchment motes drifting upward with gentle flutter drag.
- **Miss / Blind Path:** Memo-card glides to target coordinates and unfolds cleanly into 3 dim `#2E1E36` paper flakes without target flash.

---

## 4. Per-Skill 5-Beat Choreography

### Q — Feedback Hook (`Spline Tendrils`, Charm Pull)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'projectile'`, `mana: 55`, `cd: 11 s`, `range: 880 px` (`8.80` units), `speed: 1650 px/s` (`0.533 s` full travel), `width: 75 px` (`0.75` units), `dmg: 60 + 14/lv + 0.5 AP`, `charm: { ms: 1100 }`.
- **Wire Events:** `{ k: 'proj', sid, slot: 'q', x, y, dx, dy, range: 880, speed: 1650, width: 75, color: 0xF7A072 }` + `hit` + `{ k: 'cc', id, type: 'charm', ms: 1100 }`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–55 ms`):** `units.triggerCastRecoil(sid, 'q', 0.65)`; `units.pulseRim(sid, 0xF7A072, 1.25, 0.28)`; a rose-peach calligraphy ribbon coils tightly around `weapon_tip` with a crisp `55 ms` invite-toss wrist windup.
2. **Beat 2 — Telegraph (`0–55 ms` + flight corridor):** `telegraph.js` renders the exact `880 x 75 px` skillshot lane edged with subtle peach quotation-mark border dashes.
3. **Beat 3 — Pre-Impact Hold (`0–55 ms` launch) + Hit Climax (`hit` + `charm`):** On enemy hit, the calendar-invite envelope snaps open into a blooming warm speech-bubble heart silhouette (`createSdfSigilMaterial`), firing a `2.6x` HDR `#FFF5EB` peach-rose flash, pooled `PointLight` (`intensity: 10`, `#F7A072`), and `ImpactPostPass` soft radial ripple (`strength: 0.12`).
4. **Beat 4 — Sustained Payload (`55–590 ms` flight + `1100 ms` charm tether):** During flight, a beveled 3D calendar-invite envelope (`#361C2E` plum seal backing + `#F7A072` glowing envelope body + `2.6x` `#FFF5EB` top crease) spirals downrange while unspooling twin sinusoidal calligraphy spline ribbons (`createRibbonTrail` with curl-flowmap ink wisps). On champion hit, a soft translucent rose-peach charm-pull tendril links the charmed enemy's `head` back toward Hira's `weapon_tip` for the full `1100 ms` charm walk.
5. **Beat 5 — Cooling Aftermath (`450 ms` post-miss or post-charm expiry):** Unspooled ribbons dissolve via alpha-threshold erosion into 14 seeded drifting rose-peach paper petals (`smokePuff` + `createShardGeometry`); `PointLight` fades monotonically to `0.0`.

**Test Scene Setup**
- Place Hira at `A` and Enemy Dummy at `620 px` (`B`). Pass 1 hits Dummy, verifying envelope pop, speech-bubble heart sigil, and continuous `1100 ms` spline tether while Dummy walks toward `A`. Pass 2 aims `120 px` off-target to verify clean max-range `880 px` ribbon fade with zero charm tether.

---

### W — Buddy System (`Catenary Chains`, Ally Pair Link + 50% Damage Share)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'link'`, `targets: 'ally'`, `mana: 60`, `cd: 14 s`, `range: 700 px`, `link: { ms: 6000, sharePct: 0.5, breakRange: 900, pairRange: 700, heal: 40 + 9/lv + 0.25 AP }`. Pairs target ally `a` with nearest living teammate `b` within `700 px` (including Hira herself). Fails cleanly if no valid partner exists within `700 px`.
- **Wire Events:**
  - Create: `{ k: 'link', lid, a: aId, b: bId, ms: 6000, color: 0x7ED957 }` + `kit:link:<partnerId>` tags.
  - Damage Transfer: `{ k: 'linkShare', lid, a: victimId, b: partnerId, amt }` (throttled `4/s`, non-lethal partner HP floor `1`).
  - Terminate: `{ k: 'linkEnd', lid }` on `6000 ms` expiry, death, or distance `> 900 px`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–50 ms`):** `units.triggerCastRecoil(sid, 'w', 0.55)`; `units.pulseRim(sid, 0x7ED957, 1.2, 0.28)`; emerald-peach lanyard clasps glint simultaneously at Hira's `hand_l` and target ally `a`'s `chest`.
2. **Beat 2 — Telegraph (`50–100 ms`):** Subtle `700 px` pairing lock pulse locates nearest teammate `b`, drawing a crisp alignment line between `a.chest` and `b.chest` and a soft emerald heal ring around both allies' `feet`.
3. **Beat 3 — Pre-Impact Hold (`50 ms` clasp click) + Link Ignition & Share Climax:**
   - **Link Lock (`50–140 ms`):** Twin HR ID-badge medallions snap onto `a.chest` and `b.chest` with a `2.4x` HDR `#FFE8D6` clasp flash + warm emerald heal wash (`units.pulseRim` on both allies).
   - **Damage-Split Climax (`linkShare` event):** Whenever `a` or `b` takes damage, a `2.4x` HDR `#FFE8D6` surge bead races visibly from the struck ally (`m.a`) along the braided catenary strap to the partner (`m.b`) over `180 ms`, tightening the catenary sag momentarily (`35%` tension snap) and pulsing the partner's badge rim so the 50% damage share is unmistakably readable.
4. **Beat 4 — Sustained Payload (`140–6000 ms` active link):** Twin braided lanyard badge-straps (`Catenary Chains`: dynamic `InstancedMesh` / segmented ribbon links updated cleanly from live `getSocketWorldPos(a, 'chest')` to `getSocketWorldPos(b, 'chest')` using exact catenary sag `y_sag = clamp(0.18 + 0.06 * dist, 0.15, 0.65)` with `#193020` dark weave border + `#7ED957` emerald body + `#FFE8D6` stitch core) connect both allies continuously. As separation approaches `750–900 px` (`83%–100%` of `breakRange`), the catenary straightens taut and shifts warm peach-amber (`#F7A072`) to warn players before snap.
5. **Beat 5 — Cooling Aftermath (`linkEnd`, `450 ms`):**
   - **Normal `6000 ms` Expiry:** Lanyard clasps unhook gracefully, straps dissolve symmetrically from midpoint outward into soft emerald-peach motes.
   - **Distance Break (`> 900 px`) or Death:** Strap snaps sharply at midpoint with a crisp `6-spark` peach recoil whip before eroding cleanly to `0.0`.

**Test Scene Setup**
- Place Hira at `A`, Ally 1 at `320 px` (`B`), Ally 2 at `680 px` (`C`, `360 px` from Ally 1), and Enemy Dummy hitting Ally 1 every `0.8 s`. Pass 1 casts `W` on Ally 1 -> verify pairing between Ally 1 and Hira/Ally 2 (nearest within `700 px`), immediate dual heal rings, and visible `linkShare` tension beads traveling from Ally 1 to partner on each hit. Pass 2 moves Ally 2 beyond `900 px` from Ally 1 -> verify warning tautness at `800 px` and clean midpoint snap at `901 px` (`linkEnd`).

---

### E — Policy Update (`Orthogonal Cage`, 3s Floor Handbook Zone)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'zone'`, `mana: 55`, `cd: 10 s`, `range: 750 px`, `radius: 225 px` (`2.25` units), `duration: 3000 ms`, `tickMs: 500 ms` (6 pulses), `dmg: 14 + 3/lv + 0.1 AP` per tick, `slow: 45% for 700 ms`.
- **Wire Events:** `{ k: 'zone', sid, slot: 'e', x, y, r: 225, ms: 3000, tickMs: 500, color: 0xFFD59E }`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–60 ms`):** `units.triggerCastRecoil(sid, 'e', 0.60)` brings `clipboard` / `2H_Staff` downward in an authoritative rubber-stamp press; `units.pulseRim(sid, 0xFFD59E, 1.2, 0.28)`.
2. **Beat 2 — Telegraph (`0–100 ms`):** `telegraph.js` stamps the exact `r = 225 px` target zone at `(x, y)` framed by an orthogonal handbook-margin bezel (`createSdfSigilMaterial`).
3. **Beat 3 — Pre-Impact Hold (`60 ms` stamp press) + Unfurl Climax (`60–150 ms`):** Crisp `2.4x` HDR `#FFF8E8` compliance-seal flash unfolds a rectilinear grid of glowing policy pages across the `225 px` zone + pooled `PointLight` (`intensity: 8`, `#FFD59E`).
4. **Beat 4 — Sustained Payload (`150–3000 ms`, harmonic `500 ms` ticks):** A layered floor-bound handbook page grid (`Orthogonal Cage`: dark `#30202E` plum-ink page backing + raised `#FFD59E` orthogonal paragraph rule-bars + glowing crimson-peach margin brackets clipped smoothly to the authoritative `225 px` boundary via `DEPTH_FADE_GLSL` floor seam). Every `500 ms` tick (`t = 0.5, 1.0, 1.5, 2.0, 2.5, 3.0 s`), a crisp red-ink redline sweep scans left-to-right across the grid lines with `2.4x` `#FFF8E8` underline highlights and subtle upward clause sparks under enemies inside.
5. **Beat 5 — Cooling Aftermath (`3000–3650 ms`):** Page corners curl upward and erode via 2-phase curl flowmap into dark `#30202E` curling parchment ash; 14 seeded amber-plum paper embers float away; `PointLight` fades cleanly to `0.0`.

**Test Scene Setup**
- Place Enemy Dummy 1 standing inside the `225 px` zone and Enemy Dummy 2 walking across its edge. Verify 6 synchronized `500 ms` redline scan pulses, crisp `DEPTH_FADE_GLSL` grounding over terrain elevation, and exact `3000 ms` dissolve timing.

---

### R — Mandatory Meeting (`Architectural Drop`, 650ms Delay + 2.5s Silence)

**Gameplay & Sim Event Contract**
- **Stats:** `type: 'circle'`, `mana: 110`, `cd: 82 s`, `range: 800 px`, `radius: 360 px` (`3.60` units), `delay: 650 ms`, `dmg: 150 + 20/lv + 0.6 AP`, `silence: { ms: 2500 }`, `slow: { pct: 0.40, ms: 2500 }`.
- **Wire Events:** `{ k: 'circle', sid, slot: 'r', x, y, r: 360, delay: 650, color: 0xFF6B6B }` + `hit` + `{ k: 'cc', id, type: 'silence', ms: 2500 }`.

**5-Beat Breakdown**
1. **Beat 1 — Anticipation (`0–180 ms`):** Hira raises `2H_Staff` / `clipboard` high above `head` (`units.triggerCastRecoil(sid, 'r', 0.90)`); `units.pulseRim(sid, 0xFF6B6B, 1.7, 0.50)`; a hovering holographic red-plum calendar-block wireframe materializes `4.2` units above `(x, y)`.
2. **Beat 2 — Telegraph (`0–555 ms`):** `telegraph.js` renders the exact `r = 360 px` circle at `(x, y)` while a sleek procedural calendar-grid countdown bezel (`createSdfSigilMaterial`) ticks rapidly toward `00:00` and the translucent overhead conference-room calendar block descends steadily from `y = 4.2` to `y = 1.6`.
3. **Beat 3 — Pre-Impact Hold (`555–650 ms`) + Impact Climax (`650–740 ms`):** A crisp `95 ms` calendar-chime hold freezes the descending block `1.6` units above ground while inward acoustic dampening rings pinch tight; at exact `t = 650 ms`, the colossal calendar monolith slams flush onto the `360 px` zone via `easeInExpo`: 2-frame `3.0x` HDR `#FFF2E6` muted-plum acoustic dampen flash, `ImpactPostPass` heavy radial shockwave (`strength: 0.28`, `radius: 0.42`) + brief muted-plum desaturation wash (`0.18`, clamped under `reducedMotion`), `k.bloomPulse(0.55, 0.25)`, pooled `PointLight` (`intensity: 18`, `#FF6B6B`), and `k.shake(0.16)`.
4. **Beat 4 — Sustained Payload (`740–1600 ms` zone imprint + `2500 ms` silence markers):** The slammed translucent conference-room calendar block (`#381726` dark plum architectural ribs + `#FF6B6B` glowing "NO DECLINE" grid bars + central mute-slash seal + `DEPTH_FADE_GLSL` floor contact seam) pins the `360 px` footprint before compressing flat into a crisp conference-room floor stencil. Every silenced enemy receives a sharp floating red-white muted-microphone slash crest above `head` lasting `2500 ms`.
5. **Beat 5 — Cooling Aftermath (`1600–2500 ms`):** The floor calendar stencil erodes via curl-flowmap alpha dissolve into `#381726` ink soot; 18 seeded muted-mic and calendar-tile shards scatter and fade; `PointLight` and `ImpactPostPass` uniforms return cleanly to `0.0`.

**Test Scene Setup**
- Place 2 Enemy Dummies inside `360 px` (one stationary, one attempting to walk out across the `650 ms` telegraph) and 1 Enemy Dummy outside at `400 px`. Verify the `95 ms` pre-impact hold occurs cleanly at `[555 ms, 650 ms]`, slam locks at exact `t = 650 ms`, and silenced dummies display muted-mic crests for `2500 ms`.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute this deterministic support teamfight sequence (`seed(42)`):
1. **Setup:** Hira at `A`, Ally 1 at `300 px` ahead (`B`), Enemy Dummy 1 attacking Ally 1 at `520 px`, Enemy Dummy 2 at `640 px`.
2. **Step 1 (`t = 0.0 s` — `W` Buddy System):** Cast `W` on Ally 1. Confirm `kit:link` braided emerald-peach lanyard connects Ally 1 and Hira (`300 px <= 700 px`), heals both, and flashes `linkShare` tension beads when Enemy Dummy 1 hits Ally 1.
3. **Step 2 (`t = 0.6 s` — `Q` Feedback Hook):** Fire `Q` into Enemy Dummy 1. Confirm curving peach calligraphy ribbon connects and charms Dummy 1 for `1100 ms`, pulling it toward `A`.
4. **Step 3 (`t = 1.2 s` — `E` Policy Update):** Cast `E` under the advancing charmed Dummy 1 and Dummy 2 (`r = 225 px`). Confirm floor handbook grid unfurls and pulses redline ticks every `500 ms` (`45%` slow).
5. **Step 4 (`t = 1.5 s` — `R` Mandatory Meeting):** Drop `R` centered on the slowed cluster (`r = 360 px`, `delay: 650 ms`). Confirm `95 ms` chime hold at `2.055 s`, exact slam at `2.150 s`, and `2500 ms` silence crests over both dummies while the `W` lanyard stays cleanly legible and terminates gracefully at `t = 6.0 s`.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### Practice Ground Controls & Determinism Hooks
- **Layer Isolation Toggles:** Independent toggles for `GLB Rig Pose`, `Telegraph (telegraph.js)`, `Core 3D Mesh (Envelope / Lanyard / Handbook Grid / Calendar Block)`, `Secondary Ribbons & Petals`, and `Optical Post`.
- **Scrubbable Timeline (`window.__three.fxDebug`):** Frame-accurate `evaluateAt(t)` (`0.25x–2.0x`, `1/60 s` single-frame step), deterministic `seed(42)` (`createSeededRng`, zero `Math.random()`), `setPausedForScreenshot(true)` keeping `depthTarget` + `EffectComposer` active, and `setBloomEnabled(true/false)` check.
- **Reduced Motion (`setReducedMotion(true)`):** Clamps `uImpactFrame = 0`, `k.shake = 0`, and chromatic distortion on `R` Mandatory Meeting while keeping the descending calendar block, muted-mic crests, braided lanyard, and handbook grid intact.

### Quality Tier Fallback & Hard Budgets
- **Desktop (`high`):** Delta `<= 45` draw calls; `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` floor contact seams on `E` handbook grid and `R` calendar monolith); selective HDR bloom (`threshold: 1.06`, `radius: 0.28`, `strength: 0.32 -> 0.55`); `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** Delta `<= 20` draw calls; `uHasDepth = 0.0` soft analytic seam fallback; `ImpactPostPass` `'lite'`; `<= 1` pooled `PointLight`; `W` catenary segments reduced from 20 to 12.
- **Low-End (`low`):** Direct `gl.render`, `0` lights, crisp `#2E1E36` / `#F7A072` / `#7ED957` / `#FF6B6B` 3-value contrast without bloom.

### Quantitative & Theme QA Acceptance Gate
- **Zero Allocations & Zero Leaks:** 100-cast stress loop returns `renderer.info.memory.geometries` and `.textures` to `delta === 0`; all `PointLight` intensities and `ImpactPostPass` uniforms return strictly to `0.0`.
- **NaN-Safe GLSL Gate:** Guard all `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, `max(0.0001, denom)`, and declare `precision highp float;` in depth/post fragment shaders.
- **Programmer-Office Theme Check:** Confirm origami memo-cards, calendar-invite charm ribbons, braided HR lanyard badge-straps, compliance handbook floor grids, and "NO DECLINE" conference-room blocks preserve Bug Smash's corporate-office satire cleanly alongside arena props and bug bestiary units.
