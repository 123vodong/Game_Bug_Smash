# Stack (`stack`) — Three.js AAA VFX Implementation Brief

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** [`src/three/fx/skills/stack.js`](../../../src/three/fx/skills/stack.js)

---

## 1. Header & Rig Contract

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `stack` / **Stack** — *the Backend Tank* |
| **Role / Lane** | `Tank` / `top` |
| **Attack Type / Range** | `melee` / `125 px` (`1.25` world units at `S = 0.01`) |
| **Primary Palette** | `colorHex: #7ed957`, `look.palette: [0x3b7a2a, 0x7ed957]` |
| **Office Gear & Theme** | `outfit: armor`, `hat: hardhat`, `prop: database`; SQL foreign-key hooks, RBAC keycard louvers, row-index database gateways, obsidian schema monoliths |
| **3D Rig Type** | `GLB` (`Knight`, `1H_Sword`, `Rectangle_Shield`) via `ChampView` (`src/three/units/champions.js`) |

### Unified Bone & Socket Anchor Map

| Socket Name | Rig Binding (`ChampView` GLB) | VFX Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at tip of `1H_Sword` (`handslot.r` fallback `(0, 0, 0.55)`) | `AA` SQL bracket-cleave blade arc, `Q` foreign-key trident launch and chain reel anchor |
| `hand_r` | `handslot.r` bone | `Q` chain winch tension anchor, Beat 1 sword brace recoil |
| `hand_l` | `handslot.l` bone (`Rectangle_Shield`) | `W` RBAC badge cupola louver trigger, `R` deadlock slam brace |
| `chest` | `chest` bone | `W` shield cupola core, reactive Fresnel rim pulse (`k.pulseRim`) |
| `head` | `head` bone | Hardhat warning flash during `R` hydraulic lock |
| `feet` | Root ground plane (`y = 0.04`) | Ground-pinned idle stance, `W` floor contact seam, `R` 4-monolith vise floor impact |

### Gameplay & Sim Event Contract

- Module exports `atk`, `q`, `w`, `e`, `r`, each declaring `upgraded: true` so `router.js` suppresses legacy `skill-presentation.js`, `signature-layers.js`, and `sprites.cast` overlap while preserving authoritative `telegraph.js` footprints.
- **Wire Events Consumed:**
  - `atk` (`{ f, t, r: false }`): Melee cleave (`125 px`).
  - `Q` (`SQL Hook`): `proj` (`sid, slot: 'q', x, y, dx, dy, range: 820, speed: 1750, width: 72`), `hit`, `knock` (`x0, y0, x1, y1`, pulls `680 px` toward Stack), `cc` (`type: 'stun'`, `ms: 600`).
  - `W` (`Access Control`): `stance` (`sid, slot: 'w', stance: 'open'|'allies', color`), `buff` (`duration: 2500 ms` shield), `objUpd` (`oid, access: 'open'|'allies'`) propagating permission color to active portals; `kit:stance:open` / `kit:stance:allies` buff tags.
  - `E` (`Portal Pair`): `obj` (`kind: 'portal'`, `oid, pair, sid, slot: 'e', access, r: 70, ms: 9000, x, y`), `objUpd`, `objEnd`, `tp` (`x0, y0, x1, y1`, `gapMs: 1500` per-unit cooldown); recast window `6000 ms` (`mode: 'place2'`, `range2: 900 px`).
  - `R` (`Database Lock`): `circle` (`sid, slot: 'r', x, y, r: 350, delay: 0`), `knock` (`pullInDist: 170 px`), `cc` (`type: 'airborne'`, `ms: 900`).
- **Persistent Kit Objects (`objects.js` integration):** Twin `portal` objects (`r: 70 px`, `9000 ms`) upgrade from flat crossed planes into vertical database gateway arches with rotating SQL row-index aperture irises, paired underground link conduits, and `DEPTH_FADE_GLSL` floor contact rims; live `access` toggles immediately shift portal louvers between open-emerald (`#55EFC4`) and allies-only cyan-amber (`#39C2FF` / `#FFF7C2`).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Selective bloom triggers strictly on **Hot Core** (`linear > 1.05`, `UnrealBloomPass` threshold `1.06`).

| Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `AA` | Basic Attack (Melee) | `Angular Cone` | Heavy emerald SQL bracket-cleave blade arc carrying floating semicolon chips from `RightHand` sword | `#142E12` / `#7ED957` / `#E4FFCC (2.0x)` | Melee 125 px; socket `RightHand` cleave arc | 40ms broadsword brace; green-gold terminal spark chop; fading bracket dust |
| `Q` | SQL Hook (`projectile`, pull) | `Catenary Chains` | Barbed 3D foreign-key trident tethered by sagging hexagonal database-index chain links that winch taut on hit | `#163314` / `#7ED957` / `#F2FFE0 (2.7x)` | Range 820 px, speed 1750, width 72 px; pull 680 px; stun 600 ms | 65ms reel tension click; chain-lock flash + heavy metallic yank shockwave; dropped index pins skittering on floor |
| `W` | Access Control (`stance`) | `Curved Refractive Dome/Wall` | Faceted translucent RBAC badge cupola snapping between open-green louvers and fortified amber-locked keycard plates | `#1D2F18` / `#B7F27A` / `#FFF7C2 (2.2x)` | Self stance cycle `open`/`allies`, 2500 ms shield | 50ms louver shutter snap; Fresnel keycard flash + depth-faded floor seam; hovering permission glyph fade |
| `E` | Portal Pair (`place`, recast) | `Curved Refractive Dome/Wall` | Twin vertical database gateway arches with rotating SQL row-index aperture irises and glowing base contact rims | `#0F2E28` / `#39C2FF` / `#B8FF9E (2.5x)` | Range 600 px; portal r 70 px, 9000 ms, gap 1500 ms, pair range2 900 px; recast 6000 ms | 60ms aperture iris dilation; twin-gate lens warp ripple on entry/exit; cooling scanline rim burn |
| `R` | Database Lock (`circle`, pullIn) | `Architectural Drop` | Four towering obsidian SQL table-monolith slabs slamming down in a square vise, pulling foes inward and launching a central row-lift piston | `#0E2914` / `#55FF55` / `#FFFFFF (3.0x)` | Self-centered radius 350 px, delay 0 ms; pullIn 170 px; airborne 900 ms | 85ms hydraulic lock clunk; 2-frame inverted deadlock flash + floor slab upheaval; cracked schema floor tiles settling |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### Ground-Pinned Idle Loop
- **Cycle Period:** `2.8 s` heavy-armored cadence (`evaluateAt(t)`).
- **Root Pinning:** `feet` remains locked to `y = 0.04` with zero slide; chest plates breathe with `+/- 2.0%` vertical mass shift while `Rectangle_Shield` in `hand_l` holds steady defensive framing.
- **Prop Follow-Through:** `1H_Sword` rests with a subtle `3 deg` counter-phase wrist settle; stance louver trim on the shield reflects active `open` (emerald) or `allies` (cyan-amber) access state at `<= 0.85` linear luminance (zero idle bloom).

### Basic Attack (`AA`) — `atk.upgraded: true`
- **Wind-Up (`0–40 ms`):** `k.recoil(f, 'atk', 0.48)` braces broadsword shoulder back; `#142E12`/`#7ED957` edge-glint charges along `weapon_tip` with `k.pulseRim(f, 0x7ed957, 0.85, 0.18)`.
- **Release & Arc (`40–170 ms`):** Sweeps a pooled `createArcRibbonGeometry` SQL bracket-cleave wedge (`68 deg`, radius `1.25` units) anchored to `weapon_tip`, combining `#142E12` dark ink-backing, `#7ED957` carved bracket edge, and `#E4FFCC (2.0x)` leading razor rim.
- **Hit Impact (`atk.hit`):** Green-gold terminal spark chop at target `chest` + `5` seeded floating semicolon and bracket chips (`createShardGeometry`) tumbling with heavy gravity (`g = -9`).
- **Miss / Cleave-End Path:** Arc ribbon dissolves from tail to tip over `140 ms` into fading emerald bracket dust with zero residual light.

---

## 4. Per-Skill 5-Beat Choreography

### `Q` — SQL Hook (`projectile`, pull) | Topology: `Catenary Chains`
- **Authoritative Contract:** Wire events `proj` (`range: 820 px`, `speed: 1750 px/s`, `width: 72 px`), `hit`, `knock` (`pullDist: 680 px`), `cc` (`stun`, `600 ms`). `kit.line` / `telegraph.js` corridor matches exact `820 x 72 px` hitbox.
- **Beat 1 — Anticipation (`0–50 ms`):** `hand_r` snaps backward (`k.recoil(sid, 'q', 0.65)`); barbed 3D foreign-key trident tip charges at `weapon_tip` (`#163314` dark steel + `#7ED957` query prongs) with `k.pulseRim(sid, 0x7ed957, 1.25, 0.28)`.
- **Beat 2 — Telegraph (`0–90 ms`):** Crisp `72 px`-wide floor query-rail corridor flashes along `(dx, dy)` while the trident launches forward trailing an instanced catenary chain (`18` hexagonal database-index links sagging naturally under parabolic droop from `hand_r` to the flying head).
- **Beat 3 — Pre-Impact Hold + Climax (`65 ms` reel tension click on `hit` + climax):** Upon enemy collision (`hit` / `knock`), chain links snap dead-straight in a `65 ms` tension freeze (`holdDip`) as the barbed foreign-key prongs clamp around target `chest`, then detonate a `#F2FFE0 (2.7x)` chain-lock flash, heavy metallic yank shockwave (`k.impactPost` radial impulse `0.26`), `k.shake(0.11)`, and pooled `k.light` burst (`7.0`).
- **Beat 4 — Sustained Payload (Flight `<= 468 ms` + Pull `~320 ms` + `600 ms` stun):** During the `680 px` yank back to Stack, chain links reel sequentially into `hand_r` while twin emerald friction sparks shear along the victim's floor contact line (`DEPTH_FADE_GLSL` floor seam); a rotating `#7ED957` lock-key icon orbits target `head` for the `600 ms` stun.
- **Beat 5 — Cooling Aftermath (`320–780 ms` post-pull or max-range miss):** Chain unlinks cleanly; `8` seeded hexagonal index pins skitter across the arena floor and alpha-erode away while `k.light` decays to `0.0`.
- **Test Scene Setup:** Place one enemy dummy at `620 px` (`hit` + `680 px` yank + `600 ms` stun) and cast a second shot into empty space (`820 px` max-range miss) to verify both sagging-to-taut chain tension and clean miss retraction.

### `W` — Access Control (`stance`) | Topology: `Curved Refractive Dome/Wall`
- **Authoritative Contract:** Wire events `stance` (`stance: 'open'|'allies'`), `buff` (`2500 ms` shield), and `objUpd` on active portals. Zero mana, `1.5 s` CD.
- **Beat 1 — Anticipation (`0–35 ms`):** `hand_l` (`Rectangle_Shield`) lifts forward; RBAC louver frame condenses around `chest` with `k.pulseRim(sid, 0xb7f27a, 1.2, 0.25)`.
- **Beat 2 — Telegraph (`35–50 ms`):** Instant-cast compressed hexagonal permission bezel snaps around `feet` at `1.15` world radius (`#1D2F18` base with `#B7F27A` corner ticks).
- **Beat 3 — Pre-Impact Hold + Climax (`50 ms` louver shutter snap + 2-frame climax):** Faceted cupola louvers rotate closed/open with a `50 ms` mechanical snap pause, then fire a crisp `#FFF7C2 (2.2x)` Fresnel keycard flash, soft floor contact glow (`DEPTH_FADE_GLSL`), and a subtle `k.impactPost` shield color wash (`0.12`).
- **Beat 4 — Sustained Payload (`100–2500 ms`):** Translucent faceted RBAC badge cupola (`createEnergyDomeMaterial`, `uHasDepth` floor contact rim) wraps Stack for the `2500 ms` shield duration, displaying open-green angled louvers (`open` stance: `#B7F27A`) or interlocking amber-locked keycard plates (`allies` stance: `#FFF7C2` trim). Active `E` portals receive synchronized `objUpd` color pulses.
- **Beat 5 — Cooling Aftermath (`2500–2950 ms` or shield break):** Faceted plates peel upward via alpha-erosion dissolve and a brief permission badge glyph fades above `chest`; `k.light` returns to `0.0`.
- **Test Scene Setup:** Toggle `W` twice (`open -> allies -> open`) with an active `Portal Pair` deployed nearby to verify distinct louver silhouettes, `2500 ms` shield cupola floor seam, and synchronized portal permission color shifts.

### `E` — Portal Pair (`place`, recast) | Topology: `Curved Refractive Dome/Wall`
- **Authoritative Contract:** Wire events `obj` (`kind: 'portal'`, `r: 70 px`, `ms: 9000`, `gapMs: 1500`, `pair`, `access`), `objUpd`, `tp` (`x0, y0, x1, y1`), `objEnd`. Cast 1 (`range: 600 px`) opens `6000 ms` recast window for Portal B (`range2: 900 px`).
- **Beat 1 — Anticipation (`0–40 ms`):** `weapon_tip` plants downward (`k.recoil(sid, 'e', 0.4)`); SQL row-index ring spins briefly at `hand_r`.
- **Beat 2 — Telegraph (`40–80 ms`):** Authoritative `70 px` ground footprint perimeter (`telegraph.js` parity) projects crisp `#0F2E28`/`#39C2FF` corner brackets at target `(x, y)` and draws a faint range-link tether preview while Portal A awaits Portal B.
- **Beat 3 — Pre-Impact Hold + Climax (`60 ms` aperture iris dilation + 2-frame climax):** Vertical gateway arch frame locks into the ground with a `60 ms` iris-dilation dip, then snaps open with a `#B8FF9E (2.5x)` aperture bloom ring and `k.light` pulse (`5.0`). Whenever a unit traverses (`tp`), both Portal A and Portal B fire a synchronized `k.impactPost` twin-gate lens warp ripple (`0.22`) and emerald-cyan flash.
- **Beat 4 — Sustained Payload (`9000 ms` lifetime):** Each portal renders a sculpted vertical database gateway arch (`#0F2E28` chassis frame) enclosing a rotating concentric SQL row-index aperture iris (`createEnergyDomeMaterial` / `createPolarRingGeometry`) and a glowing `DEPTH_FADE_GLSL` base contact rim (`#39C2FF` when `allies`, `#55EFC4` / `#B8FF9E` when `open`). Once paired, a low-alpha floor conduit ribbon links Portal A and Portal B, dimming briefly during the `1500 ms` per-unit traversal cooldown (`gapMs`).
- **Beat 5 — Cooling Aftermath (final `450 ms` / `objEnd`):** Iris blades spin shut, portal arch dissolves via vertical scanline erosion, and a cooling scanline rim burn fades across `400 ms`.
- **Test Scene Setup:** Place Portal A at `(2.5, 0)`, wait `1.5 s`, place Portal B at `(7.0, 2.0)` (`<= 900 px`), walk an ally and an enemy through under `open` stance, toggle `W` to `allies` to verify enemy rejection and louver tint shift, then verify clean `9000 ms` teardown.

### `R` — Database Lock (`circle`, pullIn) | Topology: `Architectural Drop`
- **Authoritative Contract:** Wire events `circle` (`x, y`, self-centered `r: 350 px`, `delay: 0`), `knock` (`pullInDist: 170 px`), `cc` (`type: 'airborne'`, `ms: 900`). Authoritative `350 px` ground radius matches `telegraph.js`.
- **Beat 1 — Anticipation (`0–45 ms` compressed instant-cast):** Stack drives both `1H_Sword` and `Rectangle_Shield` down into `feet` (`k.recoil(sid, 'r', 0.9)`, `k.pulseRim(sid, 0x55ff55, 1.7, 0.55)`) while 4 corner schema anchor pins flash at the `350 px` perimeter.
- **Beat 2 — Telegraph (`0–65 ms` instant-cast punch):** Crisp octagonal-square perimeter bezel (`r = 350 px`, `#0E2914`/`#55FF55`) locks immediately on frame `0` so counterplay and hitbox boundary read instantaneously.
- **Beat 3 — Pre-Impact Hold + Climax (`85 ms` hydraulic lock clunk compressed around slam onset + 2-frame climax):** Four towering obsidian SQL table-monolith slabs (`#0E2914` dark chamfered blocks etched with `#55FF55` row indices) slam down in a square vise around the `350 px` perimeter; after an `85 ms` hydraulic clamp compression (`holdDip`) as enemies are dragged `170 px` inward, a central row-lift piston erupts with a 2-frame inverted deadlock flash (`#FFFFFF 3.0x` core), `k.impactPost` radial shockwave (`0.38`) + brief monochrome invert (disabled under `reducedMotion`), `k.bloomPulse(0.55, 0.26)`, `k.shake(0.22)`, and `k.light` peak (`11.0`).
- **Beat 4 — Sustained Payload (`180–1050 ms`, matching `900 ms` airborne):** Four beveled monolith slabs vibrate in place with `DEPTH_FADE_GLSL` glowing floor seams while the central emerald hydraulic piston holds airborne victims aloft amid 28 instanced shattered schema floor tiles (`createDebrisChunkGeometry`) arcing through gravity.
- **Beat 5 — Cooling Aftermath (`1050–1950 ms`):** Monoliths sink back beneath the arena floor as cracked schema tiles settle and alpha-erode into a dark `#0E2914` scorch grid; `k.light` and `ImpactPostPass` decay smoothly to `0.0`.
- **Test Scene Setup:** Surround Stack with 4 dummies at radii `180 px`, `260 px`, `340 px` (inside), and `390 px` (outside `350 px` boundary) to verify exact `350 px` vise framing, `170 px` inward pull alignment, `900 ms` airborne lift sync, and clean exclusion of the outer dummy.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute the following scripted combat sequence in the VFX Practice Ground with deterministic `seed(42)`:
1. **Stance & Portal Setup (`t = 0.0 s`):** Stack begins in `open` stance; cast `E` (Portal A at `(1.5, 0)`), walk forward, and recast `E` (Portal B at `(6.0, 0)`) within the `6000 ms` window; verify paired arch link conduit.
2. **Access Control Swap (`t = 1.6 s`):** Cast `W` (`Access Control`) switching `open -> allies`; verify RBAC cupola shield (`2500 ms`) on Stack and immediate `objUpd` color/louver shift across both active portals.
3. **Hook Initiation (`t = 2.4 s`):** Fire `Q` (`SQL Hook`) at an enemy dummy `650 px` away; verify sagging catenary chain in flight, `65 ms` tension lock on hit, `680 px` metallic yank, and `600 ms` stun overhead indicator.
4. **Melee Weave (`t = 3.1 s`):** Execute `AA` bracket-cleave into the stunned dummy; confirm `RightHand` arc alignment and semicolon chip debris.
5. **Ultimate Deadlock (`t = 3.4 s`):** Cast `R` (`Database Lock`) catching 3 dummies inside `350 px`; verify 4-monolith vise drop, `85 ms` hydraulic lock hold, `170 px` pull-in, `3.0x` HDR piston climax, and `900 ms` airborne sync.
6. **Portal Exit & Cooldown (`t = 4.5 s`):** Step into Portal B (`tp` back to Portal A); verify twin-gate lens warp ripple, `1500 ms` traversal cooldown dim, and clean `9000 ms` portal expiration with zero leaked meshes.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### Practice Ground Controls & Determinism Hooks
- **Layer Isolation Toggles:** `pose` (Knight GLB recoil + Fresnel rim), `telegraph` (`telegraph.js` ground zones), `coreMesh` (trident/chains, RBAC cupola, portal arches, 4 monolith slabs + piston), `secondary` (cleave ribbon, floor sparks, instanced index pins & floor tiles), and `opticalPost` (lens warp, deadlock shockwave, bloom pulse).
- **Scrubbable Timeline:** Pure parametric `evaluateAt(t)` across `0.25x–2.0x` playback and `1/60 s` single-frame stepping with zero drift on catenary chain physics or monolith drop curves.
- **Reproducibility & Capture Hooks:** `seed(n)` governs all index pin scatter and floor fracture rotations (`Math.random()` banned); `setPausedForScreenshot(true)` holds mid-climax HDR frames live; `setBloomEnabled(false)` verifies dark-obsidian `#0E2914`/`#163314` contrast against `#7ED957`/`#39C2FF` shapes without bloom.
- **Reduced Motion (`setReducedMotion(true)`):** Suppresses `R` 2-frame deadlock invert, chromatic lens distortion, and camera shake (`shake = 0`), preserving full monolith vise silhouettes, portal irises, and `telegraph.js` rings.

### Quality Tier Fallback & Hard Budgets
- **Desktop (`high`):** `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` seams on cupola, portals, and monoliths), `UnrealBloomPass(0.32, 0.28, 1.06)`, full `ImpactPostPass`, VFX draw-call delta `<= 45`, `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** `uHasDepth = 0.0` fallback, `impactMode = 'lite'` (shockwave + color wash only, lens warp bypassed), halved debris instances, VFX draw-call delta `<= 20`, `<= 1` `PointLight`.
- **Low-End (`low`):** Direct `gl.render`, `0` `PointLight`s, simplified static arch/monolith silhouettes with full hitbox readability.

### Quantitative QA & Theme Gate
- **Zero-Alloc & Zero-Leak:** 100-cast stress test across `AA/Q/W/E/R` + portal recasts returns geometry and texture memory delta to `0`; all `PointLight`s and `ImpactPostPass` uniforms return to `0.0`.
- **NaN-Safe GLSL:** Guarded `pow(max(0.0001, x), p)` and `normalize(v + vec3(1e-5))` across every cupola, chain, and monolith shader; zero WebGL console warnings.
- **Programmer-Office Theme Check:** Confirm SQL semicolon cleave (`AA`), foreign-key index chain (`Q`), RBAC keycard cupola (`W`), database row-index gateways (`E`), and obsidian SQL table-lock monoliths (`R`) preserve the backend-engineering identity with zero generic fantasy shields or spinning rings.
