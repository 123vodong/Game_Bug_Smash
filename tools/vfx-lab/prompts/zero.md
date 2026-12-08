# Zero (`zero`) — Three.js AAA VFX Implementation Brief

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Target Module:** [`src/three/fx/skills/zero.js`](../../../src/three/fx/skills/zero.js)

---

## 1. Header & Rig Contract

| Field | Authoritative Value (`shared/moba/champions.js`) |
| --- | --- |
| **Champion ID / Name** | `zero` / **Zero** — *the Security Ninja* |
| **Role / Lane** | `Assassin` / `jungle` |
| **Attack Type / Range** | `melee` / `125 px` (`1.25` world units at `S = 0.01`) |
| **Primary Palette** | `colorHex: #b084ff`, `look.palette: [0x1a1a2e, 0xb084ff]` |
| **Office Gear & Theme** | `outfit: hoodie`, `hat: mask`, `prop: dagger`; hex-address twin daggers, forked wireframe shadow processes, memory-address shear rifts, keygen shard cyclones, kernel-panic zero-day execution spears |
| **3D Rig Type** | `GLB` (`Skeleton_Rogue`) via `ChampView` (`src/three/units/champions.js`) |

### Unified Bone & Socket Anchor Map

| Socket Name | Rig Binding (`ChampView` GLB) | VFX Usage |
| --- | --- | --- |
| `weapon_tip` | Child `Object3D` at tip of right-hand dagger prop (`handslot.r` fallback `(0, 0, 0.55)`) | `AA` right-hand hex-address slash, `E` keygen blade-fan release, `R` kernel-panic void spear thrust |
| `hand_r` | `handslot.r` bone | Dual-dagger primary slash pivot and `k.recoil` wrist flick |
| `hand_l` | `handslot.l` bone | `AA` alternating left-hand cross-slash, `Q` forked thread launch, `R` second X-slash blade |
| `chest` | `chest` bone | `Q` shadow tether anchor, `W` shattered silhouette husk center, `k.pulseRim` Fresnel flash |
| `head` | `head` bone | `W` stealth hood fade, `Vuln` mark anchor on enemy targets |
| `feet` | Root ground plane (`y = 0.04`) | Ground-pinned assassin crouch, `Q` ink-black floor tendrils, `W` memory-address fault-line shear, `E` cyclone base seam |

### Gameplay & Sim Event Contract

- Module exports `atk`, `q`, `w`, `e`, `r`, each declaring `upgraded: true` so `router.js` suppresses legacy `skill-presentation.js`, `signature-layers.js`, and `sprites.cast` overlap while preserving authoritative `telegraph.js` footprints.
- **Wire Events Consumed:**
  - `atk` (`{ f, t, r: false }`): Dual-dagger melee cross-slash (`125 px`).
  - `Q` (`Fork Process`): `shadow` (`sid, slot: 'q', x, y, ms: 6000, color`), `shadowEnd` (`sid`). Range `650 px`; untargetable shadow process clone.
  - `W` (`Context Switch`): `tp` / `blink` (`sid, slot: 'w', x0, y0, x1, y1`), `shadow` position update, `buff` (`invisMs: 900`, `duration: 1500 ms` `+25%` MS; `c.stealthed` flag).
  - `E` (`Brute Force`): `circle` (`sid, slot: 'e', x, y, r: 240, delay: 0`, `alsoAtShadow: true` triggers simultaneously around Zero and active shadow), `hit`; applies `vuln` mark (`4000 ms`, `max: 1`).
  - `R` (`Zero-Day`): `tp` (`behindTarget: true`, `range: 520 px`) + `shadow` (`shadowAt: 'origin'`) + `suppress` (`tid, sid, ms: 1000`, `strikeAtEnd: true`, `breakDist: 420`, `cancelCdPct: 0.5`) + `suppressEnd` (`tid, sid, why: 'done'|'cancel'`). On `why === 'done'`: execute `38%` missing HP, detonates `vuln` (`+30%` true damage), kill resets R.
- **Persistent Kit Objects (`objects.js` integration):** Active `shadow` clone (`6000 ms`) upgrades from basic capsules into a crisp wireframe-hollow dark process silhouette (`#0E0A1F` inner void + `#B084FF` Fresnel wireframe rim + `DEPTH_FADE_GLSL` floor anchor + pulsing thread tether back to Zero) that mirrors Zero's `E` cyclone and flashes brightly on cast; `vuln` mark renders a sharp crimson-violet security breach lock above marked victims (`4000 ms`).

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Selective bloom triggers strictly on **Hot Core** (`linear > 1.05`, `UnrealBloomPass` threshold `1.06`).

| Slot | Skill Name (Sim Type) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `AA` | Basic Attack (Melee) | `Angular Cone` | Razor twin-dagger violet-black hex-address cross-slashes tearing brief data-corrupt streaks from `RightHand`/`LeftHand` | `#120C24` / `#B084FF` / `#F2E6FF (2.2x)` | Melee 125 px; dual dagger socket | 35ms wrist flick; violet-white data-tear slash; 6 black-violet bit flakes |
| `Q` | Fork Process (`shadow`, place) | `Spline Tendrils` | Ink-black forked thread tendrils erupting along the floor to weave a crisp wireframe-hollow shadow process clone at target | `#0E0A1F` / `#B084FF` / `#E0CCFF (2.5x)` | Range 650 px; shadow 6000 ms untargetable | 55ms thread-split snap; hollow violet wireframe clone crystallization; lingering dark floor thread fading |
| `W` | Context Switch (`shadow`, swap) | `Fault-Line Rupture` | Jagged memory-address shear line fracturing space between Zero and shadow, leaving a shattered silhouette husk during 0.9s stealth | `#140F2E` / `#8A6CFF` / `#D6F0FF (2.6x)` | Swap with shadow; invis 900 ms, +25% MS 1500 ms | 50ms register-dump glitch; 1-frame chromatic double-vision swap + stealth smoke veil; dissolving memory-page shards |
| `E` | Brute Force (`circle`, alsoAtShadow) | `Flocking Swarm` | Synchronized twin cyclones of 48 orbiting razor keygen blade-shards shredding simultaneously around Zero and his shadow | `#1B0D33` / `#D0A2FF` / `#FFFFFF (2.7x)` | Self + shadow radius 240 px, delay 0 ms; Vuln mark 4000 ms | 45ms blade-fan draw; twin simultaneous razor bursts + red-violet Vuln lock sigil; raining spent shard sparks |
| `R` | Zero-Day (`target`, suppress/execute) | `Gravitational Singularity` | Pitch-black kernel-panic void spear pinning the target behind their back while an imploding crimson-violet accretion ring counts down 1s to execution | `#1A061A` / `#FF3E5A` / `#FFFFFF (3.3x)` | Range 520 px; suppress 1000 ms, execute 38% missing HP, +30% Vuln, kill reset, shadow at origin | 110ms total audio-visual implosion at 900ms; 3-frame black-crimson X-slash impact frame + Einstein lensing pulse; dark glitch crater |

---

## 3. Idle Loop & Basic Attack (`AA`) Specification

### Ground-Pinned Idle Loop
- **Cycle Period:** `2.1 s` coiled predator crouch (`evaluateAt(t)`).
- **Root Pinning:** `feet` remains locked to `y = 0.04` with zero foot slide; hunched spine executes a quiet `+/- 2.0%` tension rise while twin daggers stay angled low.
- **Prop Follow-Through:** Faint `#B084FF` hex-edge gleam (`0.70` linear — strictly below `1.06` bloom threshold, zero resting bloom) traces both blade bevels; during `W` stealth (`900 ms`), the model shifts into a translucent `#140F2E` cloak outline for allies while vanishing cleanly for enemies.

### Basic Attack (`AA`) — `atk.upgraded: true`
- **Wind-Up (`0–35 ms`):** `k.recoil(f, 'atk', 0.42)` snaps alternating `hand_r` / `hand_l` wrist inward; dark `#120C24` blade trail primes at `weapon_tip` with `k.pulseRim(f, 0xb084ff, 0.9, 0.16)`.
- **Release & Arc (`35–155 ms`):** Fires twin crossed `createArcRibbonGeometry` hex-address dagger slashes (`+38 deg` and `-38 deg` X-cut, `1.25` unit reach) combining pitch-dark `#120C24` shadow backing, `#B084FF` corrupted hex-data band, and `#F2E6FF (2.2x)` razor inner edge.
- **Hit Impact (`atk.hit`):** Violet-white data-tear slash flare at target `chest` ejecting `6` seeded black-violet bit flakes (`createShardGeometry`) drifting upward with light negative gravity (`g = +1.5`).
- **Miss / Cleave-End Path:** Twin cross-ribbons zip shut over `120 ms` with zero residual light.

---

## 4. Per-Skill 5-Beat Choreography

### `Q` — Fork Process (`shadow`, place) | Topology: `Spline Tendrils`
- **Authoritative Contract:** Wire events `shadow` (`sid, x, y, ms: 6000`, `range: 650 px`) and `shadowEnd` (`sid`). Untargetable second body lasting `6000 ms`.
- **Beat 1 — Anticipation (`0–40 ms`):** `hand_l` slashes downward (`k.recoil(sid, 'q', 0.45)`, `k.pulseRim(sid, 0xb084ff, 1.2, 0.25)`); an ink-black `fork()` sigil cracks around `feet`.
- **Beat 2 — Telegraph (`40–95 ms`):** Three progressive `drawRange` ink-black spline tendrils (`#0E0A1F` core with `#B084FF` rim) race across the arena floor from Zero's `feet` to `(x, y)` (`<= 650 px`).
- **Beat 3 — Pre-Impact Hold + Climax (`55 ms` thread-split snap + climax):** Tendrils converge at `(x, y)` and freeze taut for `55 ms` (`holdDip`), then crystallize upward with a crisp `#E0CCFF (2.5x)` vertical wireframe flash and pooled `k.light` (`5.5`), forging the hollow shadow process clone.
- **Beat 4 — Sustained Payload (`6000 ms` active shadow):** The untargetable wireframe-hollow shadow clone floats `0.05` units above a `DEPTH_FADE_GLSL` dark-violet floor rim, linked back to Zero by a faint floor-hugging memory thread that pulses whenever Zero casts `E` or `W`.
- **Beat 5 — Cooling Aftermath (final `450 ms` / `shadowEnd`):** Wireframe lattice decompiles downward via thresholded alpha erosion while lingering dark floor tendrils fade into `#0E0A1F` wisps; `k.light` returns to `0.0`.
- **Test Scene Setup:** Cast `Q` at `600 px` across a thin wall to verify progressive spline tendril routing, `55 ms` crystallization snap, hollow wireframe readability distinct from real Zero, and clean `6000 ms` decompile.

### `W` — Context Switch (`shadow`, swap) | Topology: `Fault-Line Rupture`
- **Authoritative Contract:** Wire events `tp` / `blink` (`x0, y0, x1, y1`), `shadow` relocation, and `buff` (`invisMs: 900`, `+25%` MS for `1500 ms`). Requires an active shadow.
- **Beat 1 — Anticipation (`0–35 ms`):** Both Zero and his shadow twitch into synchronized register-dump pose (`k.pulseRim(sid, 0x8a6cff, 1.35, 0.28)`).
- **Beat 2 — Telegraph (`35–50 ms`):** A jagged zigzag memory-address fault line (`#140F2E` dark fissure edged in `#8A6CFF`) cracks along the floor directly connecting `(x0, y0)` and `(x1, y1)`.
- **Beat 3 — Pre-Impact Hold + Climax (`50 ms` register-dump glitch + 1-frame climax):** After a `50 ms` glitch freeze (`holdDip`), Zero and shadow swap instantly with a 1-frame chromatic double-vision flash (`#D6F0FF 2.6x`, clamped to clean white-violet flash under `reducedMotion`), `k.impactPost` brief shear pulse (`0.22`), and pooled `k.light` (`6.0`).
- **Beat 4 — Sustained Payload (`900 ms` stealth + `1500 ms` MS buff):** The vacated position leaves a shattered dark wireframe silhouette husk exploding into `18` instanced memory-page shards (`createShardGeometry`) while Zero enters a `900 ms` translucent `#140F2E` stealth smoke veil trailing subtle `#8A6CFF` speed wisps for `1500 ms` (`DEPTH_FADE_GLSL` floor seam).
- **Beat 5 — Cooling Aftermath (`450–900 ms`):** Jagged floor shear line zips shut from both ends; memory-page shards alpha-erode away; `k.light` decays to `0.0`.
- **Test Scene Setup:** Place `Q` shadow `620 px` away, cast `W` to verify jagged fault-line rupture spanning exact `(x0, y0) <-> (x1, y1)`, shattered silhouette husk at origin, `900 ms` stealth visual transition, and zero-error no-op if no shadow exists.

### `E` — Brute Force (`circle`, alsoAtShadow) | Topology: `Flocking Swarm`
- **Authoritative Contract:** Wire events `circle` (`x, y, r: 240 px, delay: 0`, `alsoAtShadow: true`) + `hit`; applies `vuln` mark (`4000 ms`, `max: 1`). Authoritative `240 px` radius at both Zero and shadow matches `telegraph.js`.
- **Beat 1 — Anticipation (`0–45 ms` compressed instant-cast):** Zero and shadow draw twin daggers inward in a `45 ms` blade-fan compression (`k.recoil(sid, 'e', 0.6)`, `k.pulseRim(sid, 0xd0a2ff, 1.3, 0.25)`).
- **Beat 2 — Telegraph (`0–60 ms`):** Dual `240 px` perimeter rings lock instantaneously around Zero (`feet`) and his active shadow (`#1B0D33` dark border with `#D0A2FF` hex teeth).
- **Beat 3 — Pre-Impact Hold + Climax (`45 ms` blade-fan draw + climax):** At frame `0` (with compressed `45 ms` inward snap), twin synchronized cyclones of `48` orbiting razor keygen blade-shards (`24` per origin, 1 `InstancedMesh` draw call) erupt outward to `240 px` with `#FFFFFF (2.7x)` hot edge flashes, `k.impactPost` radial pulse (`0.20`), and pooled `k.light` (`7.0`). Hit enemy champions receive a crisp crimson-violet `Vuln` security-breach lock sigil above `head` (`4000 ms`).
- **Beat 4 — Sustained Payload (`90–420 ms`):** The `48` razor keygen shards whip through dual curled vortex trajectories at `240 px` radius, backed by dark `#1B0D33` slash ribbons and `DEPTH_FADE_GLSL` floor contact rings.
- **Beat 5 — Cooling Aftermath (`420–860 ms`):** Spent keygen shards lose angular momentum, rain downward into the floor, and alpha-erode into violet sparks while `k.light` returns to `0.0`.
- **Test Scene Setup:** Place Dummy 1 within `200 px` of Zero and Dummy 2 within `200 px` of Zero's `Q` shadow (`600 px` away), plus Dummy 3 at `270 px` (outside); cast `E` to verify synchronized twin `240 px` cyclones, `Vuln` mark application on Dummies 1 & 2, and single-cyclone cleanliness when no shadow is active.

### `R` — Zero-Day (`target`, suppress/execute) | Topology: `Gravitational Singularity`
- **Authoritative Contract:** Wire events `tp` (`behindTarget: true`, `range: 520 px`), `shadow` (`shadowAt: 'origin'`), `suppress` (`tid, sid, ms: 1000`, `strikeAtEnd: true`, `breakDist: 420`), and `suppressEnd` (`why: 'done'|'cancel'`). Executes for `38%` missing HP, detonates `vuln` (`+30%` true damage), and resets R on kill.
- **Beat 1 — Anticipation (`0–60 ms`):** Zero blinks behind target (`520 px`) leaving a fresh `Q` wireframe shadow at his origin; a pitch-black kernel-panic void spear (`#1A061A` dark core + `#FF3E5A` crimson edge) pins through target `chest` from behind (`k.pulseRim(sid, 0xff3e5a, 1.6, 1.0)`).
- **Beat 2 — Telegraph (`60–890 ms` of `1000 ms` suppress):** An imploding crimson-violet gravitational accretion ring (`createGroundVortexMaterial` + tilted photon ring) tightens steadily around the suppressed victim across the `1000 ms` countdown while a `420 px` break-tether indicator pulses subtly between Zero and target (`DEPTH_FADE_GLSL` floor seam). If `vuln` is present, crimson glitch brackets lock onto the accretion ring.
- **Beat 3 — Pre-Impact Hold + Climax (`890–1000 ms` hold = `110 ms`, climax at exact `t = 1000 ms` on `suppressEnd why === 'done'`):** At `890 ms`, the accretion ring collapses completely into the pinned void spear for `110 ms` of total visual implosion (`holdDip`). At `t = 1000 ms` (`why === 'done'`), Zero executes a colossal 3-frame black-crimson X-slash impact frame (`#FFFFFF 3.3x` core, `k.impactPost` Einstein-ring gravitational lensing pulse `0.45` + brief monochrome/crimson impact frame disabled under `reducedMotion`), `k.bloomPulse(0.55, 0.30)`, `k.shake(0.25)`, and `k.light` peak (`12.0`). On `why === 'cancel'` (Zero stunned/killed/broken `> 420 px`), the accretion ring shatters harmlessly into scattered red abort sparks with zero execute slash. On kill reset, Zero's daggers emit a crisp `#FF3E5A` reset-ready glint.
- **Beat 4 — Sustained Payload (`1000–1450 ms`):** A pitch-black kernel-panic void crater (`#1A061A`) bordered by jagged crimson-white X-slash scars and `24` orbiting void shards lingers over the execute point (`DEPTH_FADE_GLSL` seam).
- **Beat 5 — Cooling Aftermath (`1450–2250 ms`):** Dark glitch crater erodes inward via 2-phase curl flowmap noise as crimson-violet static flakes rise and extinguish; `k.light` and `ImpactPostPass` return strictly to `0.0`.
- **Test Scene Setup:** Test two branches on a `Vuln`-marked dummy (`40%` HP) at `450 px`: (A) full `1000 ms` completion (`why: 'done'`) verifying origin shadow spawn, `110 ms` implosion hold at `890 ms`, `3.3x` X-slash + Einstein lensing climax, and `Vuln` detonation; (B) mid-channel interrupt at `500 ms` (`why: 'cancel'`) verifying immediate shatter abort with zero false execute climax.

---

## 5. Combo, Stance & State-Transition Verification Flow

Execute the following scripted assassin combo in the VFX Practice Ground with deterministic `seed(42)`:
1. **Shadow Fork (`t = 0.0 s`):** Zero stands at `(0, 0)` facing an enemy dummy (`50%` HP) at `(5.0, 0.0)`. Cast `Q` (`Fork Process`) behind the dummy at `(6.0, 0.5)`; verify floor tendrils, `55 ms` snap, and hollow wireframe shadow crystallization.
2. **Twin Cyclone Mark (`t = 0.5 s`):** Walk to `(3.8, 0.0)` and cast `E` (`Brute Force`); verify synchronized `240 px` cyclones around both Zero and his shadow, `48` orbiting keygen shards, and `Vuln` mark application (`4000 ms`).
3. **Dual-Dagger Weave (`t = 0.9 s`):** Strike with `AA`; confirm twin X-cut cross-slash from `hand_r`/`hand_l` sockets.
4. **Zero-Day Execute (`t = 1.2 s`):** Cast `R` (`Zero-Day`) on the `Vuln`-marked dummy; verify blink behind target, new shadow spawned at origin `(3.8, 0.0)`, `1000 ms` kernel-panic void spear pin + accretion countdown, `110 ms` implosion silence at `t = 2.09 s`, and `3.3x` X-slash + Einstein lensing execute at `t = 2.2 s`.
5. **Stealth Escape (`t = 2.4 s`):** Immediately cast `W` (`Context Switch`) to swap back to the origin shadow left by `R`; verify jagged memory-address shear line, shattered silhouette husk at the kill site, `900 ms` stealth smoke veil, and clean shadow teardown.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

### Practice Ground Controls & Determinism Hooks
- **Layer Isolation Toggles:** `pose` (`Skeleton_Rogue` GLB + recoil + Fresnel rim), `telegraph` (`telegraph.js` `240 px` rings + `1000 ms` suppress tether), `coreMesh` (wireframe shadow, shear fissure, `48` keygen shards, void spear + accretion ring), `secondary` (floor tendrils, bit flakes, stealth veil, glitch crater), and `opticalPost` (chromatic swap, Einstein lensing, X-slash impact frame, bloom pulse).
- **Scrubbable Timeline:** Pure parametric `evaluateAt(t)` supporting `0.25x–2.0x` playback and `1/60 s` single-frame stepping across the entire `1000 ms` `Zero-Day` countdown and exact `890–1000 ms` `110 ms` implosion window.
- **Reproducibility & Capture Hooks:** `seed(n)` drives all shard orbits, fault-line jagged vertices, and bit flakes (`Math.random()` banned); `setPausedForScreenshot(true)` captures mid-climax X-slash HDR frames; `setBloomEnabled(false)` verifies crisp pitch-dark `#1A061A`/`#0E0A1F` contrast against `#B084FF`/`#FF3E5A` silhouettes without bloom.
- **Reduced Motion (`setReducedMotion(true)`):** Forces `uImpactFrame = 0`, suppresses `W` chromatic double-vision, `R` Einstein lensing wobble, and camera shake (`shake = 0`), while preserving the void spear, imploding accretion ring, X-slash geometry, and `telegraph.js` zones.

### Quality Tier Fallback & Hard Budgets
- **Desktop (`high`):** `uHasDepth = 1.0` (`DEPTH_FADE_GLSL` floor seams on shadow, cyclones, and void crater), `UnrealBloomPass(0.32, 0.28, 1.06)`, full `ImpactPostPass` (Einstein lensing active), `48` instanced blade-shards, VFX draw-call delta `<= 45`, `<= 3` pooled `PointLight`s.
- **Mobile (`med`):** `uHasDepth = 0.0` shader fallback, `impactMode = 'lite'` (shockwave + crimson color wash only; lensing bypassed), `24` blade-shards, VFX draw-call delta `<= 20`, `<= 1` `PointLight`.
- **Low-End (`low`):** Direct `gl.render`, `0` `PointLight`s, crisp unbloomed wireframe shadow, fault line, and X-slash meshes preserved.

### Quantitative QA & Theme Gate
- **Zero-Alloc & Zero-Leak:** 100-cast stress test across `AA/Q/W/E/R(done+cancel)` returns geometry and texture memory delta to `0`; all `PointLight`s and `ImpactPostPass` uniforms return to `0.0`.
- **NaN-Safe GLSL:** Guarded `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, and `highp float` singularity/depth shaders; zero WebGL console warnings.
- **Programmer-Office Theme Check:** Confirm hex-address twin daggers (`AA`), `fork()` wireframe shadow process (`Q`), memory-address context-switch shear (`W`), brute-force keygen shard cyclones (`E`), and kernel-panic zero-day execution spear (`R`) read unmistakably as cybersecurity/OS engineering with zero generic ninja smoke bombs or flat glowing circles.
