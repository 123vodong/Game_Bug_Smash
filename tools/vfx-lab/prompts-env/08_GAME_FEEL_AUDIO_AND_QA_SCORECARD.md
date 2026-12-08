# Game Feel, Layered Procedural Audio & Visual Scorecard QA — Technical Specification

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Date:** 2026-12-08
- **Status:** Architecture Specification (Ready for Implementation)
- **Target Subsystem:** Opt-in Three.js 3D Renderer Core (`src/three/core/`, `src/three/units/`, `src/three/fx/router.js`), Shared Procedural Audio (`src/core/AudioManager.js`), and Playwright QA Harness (`tools/playtest/`)

---

## 1. Scope & Architectural Alignment

This specification defines the kinesthetic game feel layer, procedural Web Audio synthesis coupled to the 5-beat VFX grammar, and the quantitative 10-category Visual Scorecard and Playwright performance QA harness for Bug Smash's opt-in Three.js 3D renderer (`?renderer=3d`).

**Synchronized References:**
- `docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md` (5-beat timing grammar, 12-family topology taxonomy, selective HDR bloom, `ImpactPostPass`, `reducedMotion`, `fxDebug`).
- `tools/vfx-lab/prompts-env/07_IN_MATCH_HUD_AND_ICONS.md` (Cyber-IDE HUD & zero-emoji vector icon compliance).
- `threejs-aaa-graphics-builder/references/visual-scorecard.md` (10-category scoring rubric and automatic failure gates).
- `.agents/rules/keep-bug-theme.md` (programmer-office and bug-smashing theme lock).

**Hard Constraints:**
- Plain JavaScript ES modules (zero client build step, vendored Three.js r160).
- Zero external audio assets (100% procedural Web Audio API in `src/core/AudioManager.js`, lazy `AudioContext` unlock on first user gesture).
- Zero per-frame heap allocations inside `Camera.js`, `Renderer.js`, `units/index.js`, and `fx/router.js`.
- Every motion/screen-space accent (hitstop, camera trauma, FOV punch, click-mark sparks) MUST respect `Renderer.fxDebug.setReducedMotion(true)` and `prefers-reduced-motion: reduce`.

---

## 2. Kinesthetic Game Feel & Camera Polish

### 2.1 3D Click-Move & Attack-Move Ground Reticle (`src/three/fx/router.js` & `src/three/core/Input.js`)
Currently `Input.js` triggers `hooks.clickMark(x, y, isAttack)` (`Input.js:138,146`), which `Renderer.js:384` forwards to `router.js:806-812`. The current implementation spawns a generic `SH.RING`, `SH.FLASH`, and `parts.burst` with `Math.random()`.

**Upgrade Contract (`createClickReticlePool` mounted on `vfxRootGroup`):**
- Pre-allocate a fixed ring buffer of **4 pooled ground reticle instances** (`0` per-click allocations, `1` draw call via `InstancedMesh` or small pooled `ShaderMaterial` quads, `depthWrite: false`, `renderOrder: 14`, `toneMapped: false`).
- **Move Order (`attack = false`):**
  - Palette: Emerald cyan `#50e88a` core + `#0b2e1e` dark contrast rim (reads cleanly over sunlit concrete, river water, and dark shadows).
  - Geometry/Shader SDF: 4 crisp inward-converging directional chevrons (`0.95 -> 0.25` radius over `300ms` via `easeOutExpo`) + subtle pulsing center cursor dot + thin vertical `0.35`-unit ground tap pin that settles downward.
- **Attack / Attack-Move Order (`attack = true`):**
  - Palette: Alert crimson `#ff4a5a` core + `#3a0b12` dark rim.
  - Geometry/Shader SDF: 4 sharp 90-degree targeting corner brackets snapping inward (`1.10 -> 0.38` radius over `340ms`) + rotating inner reticle cross + seeded 5-spark micro-burst (`createSeededRng`, omitted when `reducedMotion === true`).
- **Determinism & Pause:** Evaluates analytically from `age / dur` so `pausedForScreenshot` freezes reticles cleanly without drift.

### 2.2 Target Hover & Selection Rim (`src/three/units/index.js`, `src/three/units/champions.js`, `src/three/core/Input.js`)
Currently:
- `Input.js:429-431` calls `hooks.hoverPick` (`units.pickAny`) and `hooks.setHover` (`units.setHover`).
- `ChampView.setHover(rel)` (`src/three/units/champions.js:540-549`) multiplies flat uniform `emissive` across every champion mesh (`0.38`), washing out albedo and PBR shading.
- `units/index.js:25-32` renders a plain flat `RingGeometry` (`hoverRing`) for all hovered entities and displays no 3D ring for left-click `Input.selectedId`.

**Upgrade Contract:**
1. **Crisp Fresnel Hover Rim on Champions (`src/three/units/champions.js`):**
   - Extend `patchChampRim(mat, uniforms)` (already wired at `champions.js:295-300`) with two additional lightweight uniforms: `uHoverColor` (`THREE.Color`) and `uHoverIntensity` (`float`, `0.0` at rest, `0.95` when hovered).
   - Compute Fresnel edge factor in the fragment patch: `pow(max(0.0001, 1.0 - abs(dot(normal, viewDir))), 2.6)` and add `uHoverColor * fresnel * uHoverIntensity` independently of `uRimIntensity` (so ability anticipation pulses via `triggerRim()` never erase or fight with hover highlight).
   - Remove the flat uniform `emissive.multiplyScalar(0.38)` wash in `_applyBaseEmissive()` (`champions.js:540`), restoring full PBR material contrast on hovered champions!
   - Color roles: Enemy `#ff4a5a`, Ally `#5fe36a`, Neutral `#ffd23f`.
2. **Tactical Ground Hover & Selection Bracket Rings (`src/three/units/index.js`):**
   - Replace `hoverRing`'s bare `RingGeometry` with a custom NaN-safe SDF shader quad (`depthWrite: false`, `renderOrder: 12`, `toneMapped: false`) drawing segmented tactical targeting arcs (4 corner brackets + dashed inner circumference) that gently rotate (`0.8 rad/s`, frozen under `reducedMotion`) and scale smoothly to entity footprint (`champ: 0.65`, `minion: 0.44`, `camp: 0.62`, `big: 0.85`, `golden: 0.95`, `tower: 1.05`, `deadline: 1.35`, `core: 1.50`).
   - For instanced minions, jungle camps, and structures (`instanced.js` / `structures.js`), pair the upgraded ground bracket ring with a subtle per-instance highlight pulse (`fl = 0.28` hover tint on the hovered instance's existing `aFlash` attribute) so hovered bugs and turrets pop cleanly without adding draw calls!
   - Add a second pooled SDF ring `selectRing` driven by `Input.selectedId` (passed via `units.setSelected(id)`) in antique gold `#f0d58a` so the unit currently inspected in `.bsh-target` is unmistakably anchored in 3D space.

### 2.3 Micro Hitstop, Camera Trauma & Subtle FOV Punch (`src/three/core/Camera.js` & `src/three/core/Renderer.js`)

#### A. Client-Only Visual Micro Hitstop (`Renderer.js:521-545`)
- **Purpose:** Add visceral weight to major match milestones without ever desyncing authoritative Colyseus simulation or dropping player inputs.
- **Trigger Table (strictly local presentation, `1200ms` global cooldown):**
  - Local champion kills an enemy champion: **`40ms`** visual freeze accent.
  - Local team secures or steals `Golden Bug` or `THE DEADLINE`: **`50ms`** visual freeze accent.
  - Tower or Production Core destruction visible within camera frustum: **`55ms`** visual freeze accent.
- **Execution Rule in `Renderer.frame(dtMs)`:**
  - Maintain `let hitstopRemain = 0;` (clamped strictly to `<= 0.060` s; immediately forced to `0` when `reducedMotion === true` or `pausedForScreenshot === true`).
  - While `hitstopRemain > 0`: decrement `hitstopRemain -= dtS`, keep `mods.input.update(dtS)` and `camBox.update(dtS, ...)` running at full responsiveness, and pass `effectiveDtS = 0` to `mods.units.sync` and `mods.fx.update` for those 2–3 frames before snapping immediately into climax burst + camera trauma!

#### B. Deterministic Camera Trauma & Subtle FOV Punch (`src/three/core/Camera.js`)
Replace the current linear `Math.random()` shake (`Camera.js:121-126`) with a deterministic trauma and FOV spring controller exposed on `camBox`:

| API Method | Behavior | Clamps & Reduced Motion |
| --- | --- | --- |
| `cam.addTrauma(amt)` | Adds to `trauma = Math.min(1, trauma + amt)`; decays via `trauma = Math.max(0, trauma - dt * 2.4)`. Displacement scales quadratically (`amp = trauma * trauma * 0.42`), driven by deterministic multi-frequency sine/cosine harmonics (zero `Math.random()`). | Forced to `0` when `reducedMotion === true`. Max translational offset `<= 0.42` scene units so isometric aiming stays accurate. |
| `cam.punchFov(deltaDeg, durSec)` | Adds an impulse to `fovVelocity` targeting `FOV + deltaDeg` (`+1.4` deg on local ult cast, `+2.2` deg on takedown/tower fall, `+2.8` deg on epic boss kill), returning via critically damped spring (`omega = 16`) to base `FOV = 32` deg over `~220ms`. Calls `camera.updateProjectionMatrix()` only when `|fovOffset| > 0.005`. | Clamped to `[32.0, 35.0]` deg; forced to `0` under `reducedMotion === true`. |
| `cam.setReducedMotion(flag)` | Immediately zeroes `trauma`, `fovOffset`, and `fovVelocity`, restoring `camera.fov = 32`. | Wired from `Renderer.setReducedMotion(flag)`. |

#### C. Spring-Damped Zoom & Smooth Edge-Pan Easing (`Camera.js:76-79, 100-117`)
- **Zoom (`ZOOM_MIN = 9`, `ZOOM_MAX = 30`, `ZOOM_DEFAULT = 18`):** Replace first-order exponential lag (`zoom += (zoomGoal - zoom) * approach(dt, 12)`) with a critically damped spring (`stiffness = 140`, `damping = 23.6`) so mouse-wheel steps feel snappy and silky without harsh start/stop kinks.
- **Edge-Pan Easing:** Replace binary `-1 / 0 / 1` edge pan (`Camera.js:110`) with a smooth proportional ramp across `EDGE_PX = 26` (`ramp = smoothstep(0, EDGE_PX, EDGE_PX - distFromEdge)`) feeding a velocity vector `panVel` with `110ms` exponential inertia decay when the cursor leaves the edge. Eliminates sudden camera jolts in free-cam mode.

---

## 3. Layered Procedural Web Audio Coupling (`src/core/AudioManager.js` & `src/three/core/Renderer.js`)

### 3.1 Replacing Legacy `uiClick()` Fallbacks
In `src/three/core/Renderer.js`, combat audio currently routes nearly all ability casts (`Renderer.js:422-427`), ping confirmations (`Renderer.js:387`), and minor announcements (`Renderer.js:439`) to `AudioManager.uiClick()`, while every gold tick spams `AudioManager.reward()` (`Renderer.js:433`) and basic attacks play a single generic `smashHit()` (`Renderer.js:411`).

### 3.2 Three-Bus Web Audio Graph (`src/core/AudioManager.js`)
Upgrade `getCtx()` in `AudioManager.js` (lines 28-41) to build a leak-free 3-bus mastering topology while remaining 100% procedural:

```
[Combat / Gameplay Synth Voices] ---> sfxBus ---> DynamicsCompressorNode (-10dB, ratio 4:1) ---+
[UI / Shop / Ping Synth Voices]  ---> uiBus  --------------------------------------------------+--> masterGain --> ctx.destination
[Office Ambience Generator]      ---> ambBus (auto-ducked -10dB in combat) --------------------+
```

- **Pre-Baked Shared Noise Buffers:** Allocate 2 reusable `AudioBuffer`s once at context init (`whiteBuf` `0.6s`, `pinkBuf` `1.2s`) instead of allocating `new Float32Array` inside `noise()` (`AudioManager.js:78-81`) on every single hit! Eliminates GC pauses during 5v5 brawls.
- **Voice Budget & Cooldown Guard:** Track `activeVoices`; hard-cap concurrent combat synth voices at **`14`** (dropping lowest-priority distant impact cues if saturated) so a 10-champion teamfight stays punchy and distortion-free.

### 3.3 5-Beat VFX Grammar Audio Coupling Matrix

#### Beat 1: Cast Anticipation Hum / Whir (`AudioManager.castAnticipation(family, slot)`)
Map each ability cast (`CAST_FX` + topology family from `MASTER_TOPOLOGY_MATRIX` / `fx.k`) to a distinct synthesized anticipation signature (`55-140ms`, scaled subtly larger for `R` ultimates):

| Topology Audio Family | Mapped 12-Family VFX Topologies | Synthesis Recipe (Web Audio Primitives) |
| --- | --- | --- |
| `tech-charge` | Linear Rail, 90-deg Orthogonal Cage, Gravitational Singularity | Dual-oscillator rising harmonic sweep (`260 -> 680Hz` sine + `520 -> 1360Hz` triangle, `95ms`) through resonant bandpass (`Q = 4.5`). |
| `cable-snap` | Spline-Growth Tendrils, Catenary Tethers, Stepped Fractal Arcs | Fast high-passed noise transient (`2400Hz`, `35ms`) + plucked sawtooth pitch-bend (`420 -> 740 -> 310Hz`, `80ms`). |
| `liquid-whoosh` | Cresting Fluid Wave, Angular Cone / Wedge | Bandpass-filtered pink noise sweep (`380 -> 1650Hz`, `120ms`, `Q = 1.8`) + soft low-mid swell (`180Hz` sine). |
| `mechanical-click` | Sculpted Architectural Drop, Flocking Swarm | Crisp double-solenoid keycap click (`3800Hz` high-pass `12ms` burst x2 spaced `28ms`) + low hydraulic pre-load (`120 -> 90Hz` triangle). |
| `cyber-glitch` | Curved Refractive Dome, Zigzag Fault-Line, Blink/Stasis | Quantized 4-step arpeggiated square/triangle micro-chirp (`520, 780, 620, 1040Hz`, `18ms` each, low gain `0.032`). |

#### Beat 3: Impact Climax Punch (`AudioManager.impactClimax(style, heavy)`)
Triggered on `atk` connect, `fx` `hit`/`knock`/`boom`, and Beat 3 climax cues:

| Impact Style | Trigger Cases | Synthesis Recipe |
| --- | --- | --- |
| `melee-crunch` | Melee basic attack, melee slash/bash | Low-passed noise punch (`950Hz`, `55ms`) + fast sub-body drop (`175 -> 62Hz` triangle, `65ms`). |
| `ranged-laser-snap` | Ranged basic attack, Linear Rail / Lance hit | Fast crisp sweep (`1650 -> 440Hz` triangle, `60ms`) + `3200Hz` micro-click (`18ms`). |
| `electric-crackle` | Fractal Arcs, Chain/Stun/Shock hit | Three staggered `15ms` bandpass noise sparks (`2600-4400Hz`) + `980 -> 320Hz` saw zap (`55ms`). |
| `heavy-slam` | Architectural Drop, Wall Stun, Fault-Line, Tower/Epic impact | Sub-bass sine drop (`92 -> 36Hz`, `220ms`) + filtered rumble burst (`480Hz` pink noise, `190ms`) + high debris crack (`2200Hz`, `40ms`). |

#### Gameplay Feedback Cues (`AudioManager.*`)
Replace remaining generic fallbacks across `Renderer.js`, `shop.js`, `hud.js`, and `extras.js`:

| Cue Method | Trigger Wire Event / Action | Synthesis Recipe & Throttle |
| --- | --- | --- |
| `goldLastHit()` | `source.on('gold')` when `m.n >= 10` (minion/camp/champ bounty, replacing `reward()` spam at `Renderer.js:433`) | Two-note bright metallic coin clink (`1318Hz` + `1760Hz` sine with `25ms` stagger, `95ms` decay, throttle `160ms`). |
| `towerAggro()` | Enemy Server Rack locks onto local champion (`fx.k === 'towerTarget'` or turret `atk` where `a.t === localId`) | Urgent office-alert double-chirp (`740Hz` -> `988Hz` square through `1800Hz` lowpass, `70ms` each, throttle `900ms`). |
| `levelUp(isUlt)` | Local champion `me.level` increments (`hud.js` / `Renderer.js` delta check) | Ascending warm synth chord (`440, 554, 659, 880Hz` triangle, `45ms` stagger); Level 6 (`ULT_UNLOCK_LEVEL`) adds golden octave shimmer (`1318Hz`, `240ms`). |
| `takedown(streak)` | Champion kill / multikill / shutdown (`announce` event, replacing `combo(2)`/`uiClick()` at `Renderer.js:439`) | Crisp confirmation impact + escalating pitch triad (`streak 1..5` shifts root up by major second per tier; shutdown adds triumphant fifth). |
| `ping(isEnemy)` | `input.hooks.ping` (`Renderer.js:387`, replacing `uiClick()`) | `isEnemy === false`: clean sonar ping (`880 -> 1175Hz` sine, `140ms`). `isEnemy === true`: urgent double-staccato danger klaxon (`622Hz` x2, `55ms` each). |
| `recallStart()` / `recallStop()` / `recallComplete()` | Local `me.recallUntil` transitions | Soft rising resonant chord hum (`220 -> 330Hz` low-gain pad over `RECALL_MS`) cleanly faded out in `60ms` if interrupted; warm arrival chime on completion. |
| `shopBuy()` / `shopSell()` | `shop.js:68,74` (replacing `reward()` and `uiClick()`) | `shopBuy`: crisp mechanical keyswitch click (`3200Hz`, `16ms`) + bright two-note confirmation (`659 -> 988Hz`, `80ms`). `shopSell`: mechanical release latch (`1900Hz`, `18ms`) + descending tone (`523 -> 392Hz`, `90ms`). |

### 3.4 Toggleable Tech-Office Ambience Bed (`AudioManager.setAmbience(enabled)`)
- **Soundscape:** Ultra-subtle background office atmosphere (`-34 dB` resting level on `ambBus`):
  - Soft server-rack hum: two gently detuned sine oscillators (`62Hz` + `124.4Hz`) mixed with heavily low-passed pink noise (`220Hz` cutoff) for steady air-conditioning warmth.
  - Sparse distant mechanical keycap taps: scheduled timer every `1.6s–4.2s` playing 2–4 very quiet high-passed micro-clicks (`-38 dB`, `2600-3800Hz`, `8ms`) so the arena feels alive as a working software office without distracting from combat cues.
- **Automatic Combat Ducking:** Every call to `castAnticipation`, `impactClimax`, `takedown`, or `towerAggro` calls `duckAmbience()` which ramps `ambBus.gain` down by `-10 dB` (`linearRampToValueAtTime`, `150ms`) and schedules smooth recovery (`setTargetAtTime`, `tau = 0.6s`) after `1.6s` of combat silence.
- **User Control:** Persisted in `SaveManager` (`settings.ambience`, default `true`), toggled live from the in-match Pause/Settings modal (`extras.js`) and automatically silenced when `muted === true` or `document.hidden === true`.

---

## 4. 10-Category Visual Scorecard (Bug Smash Isometric MOBA Rubric)

Adapted directly from `threejs-aaa-graphics-builder/references/visual-scorecard.md` to score active-play desktop and mobile captures of Bug Smash's isometric MOBA arena.

**Scoring Scale:** `0` = Placeholder / No Evidence | `1` = Basic Styled | `2` = Premium Stylized | `3` = Showcase

| # | Category (MOBA Equivalent) | Score 1 (Basic) | Score 2 (Premium Target) | Score 3 (Showcase) |
| --- | --- | --- | --- | --- |
| 1 | **Form & Silhouette** *(Art Direction)* | Office theme carried mainly by flat color tints and fog. | Programmer-office language drives terrain, towers, props, units, VFX, and HUD consistently. | Unmistakable visual identity in every silhouette; zero generic fantasy/sci-fi filler. |
| 2 | **Material & PBR Read** *(Materials / Textures)* | Flat roughness/metalness or uniform emissive tinting; washed-out hover states. | Shared PBR material roles, crisp trim/panel lines, wear contrast, Fresnel hover rim preserving albedo. | Rich cohesive surface language (brushed server metal, frosted glass, matte asphalt, wet coolant) within texture budgets. |
| 3 | **Lighting & Atmosphere** *(Lighting / Render)* | Fog or heavy bloom used to mask flat geometry; low contrast (`luminance.contrast < 60`). | Intentional ACES tone mapping, key/fill/rim hierarchy, crisp ground shadows, legible depth separation. | Cinematic yet competitive isometric readability; disciplined post-processing with clean shadow grounding. |
| 4 | **Terrain & Depth** *(World / Environment)* | Sparse flat ground plane with uniform blocks; low visual entropy (`< 3.0 bits`). | Authored 3-lane topology, recessed glowing river bed, layered cliffs/ramps, bushes, and distinct base courtyards. | Dense, readable foreground/midground/background depth that guides lane & jungle navigation effortlessly. |
| 5 | **Architecture & Props** *(Interactables / Props)* | Repeated unrefined boxes for towers, walls, and office objects. | Recognizable Server Rack Towers, Production Core, codewalls, monitors, mugs, rubber ducks, and CCTV wards with state cues. | Expressive diegetic hardware (damaged rack states, core shield geometry, interactive props) staying clear of play paths. |
| 6 | **Character Distinctness** *(Hero & Bug Bestiary)* | Primitives or hard-to-distinguish unit silhouettes during teamfights. | Clear champion silhouettes + gear (`gear.js`), distinct team color trim, recognizable bug bestiary (`Memory Leak`, `Legacy Code`, `Golden Bug`, `THE DEADLINE`). | Expressive role readability across all 36 champions and camps even in dense 5v5 clashes. |
| 7 | **Animation & Motion** *(Kinesthetics)* | Stiff sliding units, instant snaps, linear jitter shake, binary edge-pan. | Smooth locomotion/attack/cast recoil, crisp ground click-reticles, spring-damped zoom, smooth edge-pan. | Visceral timing with 5-beat anticipation/recoil, micro hitstop on marquee kills, quadratic camera trauma, and subtle FOV punch. |
| 8 | **VFX & Selective Bloom** *(Combat Feedback)* | Generic spinning rings, flat discs, or bloom washout over world surfaces. | Event-driven 3D VFX with distinct silhouettes, legible telegraphs, and HalfFloatType bloom (`threshold >= 1.06`). | Studio-grade 5-beat VFX, 12-family topology diversity, depth-softened floor contact, optical `ImpactPostPass`, zero NaN blackouts. |
| 9 | **UI/HUD Cohesion** *(Interface)* | Generic stat cards, visual seam from Champ Select, raw emojis, or layout jitter. | Unified Cyber-IDE obsidian/gold/cyan HUD, zero raw emojis, vector crest atlas, blueprint minimap, tabular numerals, responsive desktop/mobile. | Seamless flow Menu -> Draft -> Match -> End Screen; hardware telemetry kit meters, zero-overlap nameplates, rock-solid touch controls. |
| 10 | **Browser Frame Budget** *(Performance Evidence)* | Informal visual check with no telemetry or memory audit. | Automated Playwright metrics (`calls`, `tris`, `avgMs`), desktop + mobile captures, documented tier budgets. | Before/After regression table proving desktop `<= 120` calls / `<= 150k` tris / `>= 55 FPS`, mobile `<= 60` calls / `<= 60k` tris / `>= 30 FPS`, and 100-cast leak-free soak. |

### 4.1 Passing Thresholds & Automatic Failure Gates
- **Premium Pass:** Every category `>= 2`, overall average `>= 2.3`, and full renderer diagnostics reported.
- **Showcase Pass:** Zero categories below `2`, at least `6` categories at `3`, overall average `>= 2.7`, and full Before/After telemetry attached.
- **Automatic Failures (Immediate Reject Regardless of Average):**
  1. Any raw Unicode emoji rendered inside `#bsh-root` DOM or `ChampIcons` billboard atlas.
  2. Any UI element overlapping `#bs-perf-hud`, the active play path, safe-area insets, or Practice Mode toolbar on desktop (`1280x720` / `1920x1080`) or mobile (`844x390` / `390x844`).
  3. Any WebGL console error/warning (`GL_INVALID_OPERATION` feedback loop, shader compile failure, HalfFloat NaN blackout).
  4. Hero or enemy units reading as unrefined glowing primitives, or bloom/fog washing out arena geometry.
  5. Missing active-play screenshots (title-only or showroom-only captures do not qualify) or missing `gl.info` diagnostics.
- **Advisory Canvas Pixel Signals (`inspect-threejs-canvas.mjs`):** Flag for review if active-play desktop capture measures `colorEntropyBits < 3.0`, `dominantColorShare > 0.60`, `edgeDensity < 0.04`, or `luminance.contrast < 60`.

---

## 5. Quantitative Browser Performance Gates

All measurements MUST be collected in live active gameplay (including peak 5v5 brawl stress) via `window.__three.renderer.info` (`gl.info.render.calls`, `gl.info.render.triangles`, `gl.info.memory.geometries`, `gl.info.memory.textures`) and frame timing hooks matching `tools/playtest/three_perf.mjs`.

| Metric | Desktop High (`1280x720` & `1920x1080`, `q=high`) | Mobile Med (`390x844` & `844x390`, `?touch=1&q=med`) | Gate Type |
| --- | --- | --- | --- |
| **Total Draw Calls** (`gl.info.render.calls`, peak 5v5) | `<= 120` | `<= 60` | Hard Pass/Fail |
| **Total Triangles** (`gl.info.render.triangles`, peak 5v5) | `<= 150,000` | `<= 60,000` | Hard Pass/Fail |
| **Frame Rate / Frame Time** (Hardware GPU) | `>= 55 FPS` (`avgMs <= 18.0ms`) | `>= 30 FPS` (`avgMs <= 33.3ms`) | Hard Pass/Fail |
| **Headless SwiftShader CPU Regression** (CI) | No `> 15%` `avgMs` regression vs baseline | No `> 15%` `avgMs` regression vs baseline | CI Regression Gate |
| **WebGL Console Warnings / Errors** | `0` | `0` | Hard Pass/Fail |
| **GPU Geometry/Texture Leak (100 casts + 10 swaps)** | Delta `geometries <= 2`, `textures <= 2` | Delta `geometries <= 2`, `textures <= 2` | Hard Pass/Fail |
| **JS Heap Drift (100 casts + 10 swaps)** | `< 5%` net growth post-GC | `< 5%` net growth post-GC | Advisory / Fail `> 10%` |
| **DOM Bounding-Box Overlaps** | `0` critical collisions | `0` collisions (incl. touch pad & safe area) | Hard Pass/Fail |
| **DOM Raw Emoji Count (`#bsh-root`)** | `0` | `0` | Hard Pass/Fail |

*Measurement Note:* Because `Renderer.frame()` runs a 2-pass WebGL2 `DepthTexture` pre-pass on `high` (`Renderer.js:568-581`) followed by `EffectComposer.render()`, `gl.info.render.calls` accumulates across render calls within a frame unless `gl.info.autoReset` is inspected cleanly. The QA harness MUST sum calls across a single `renderer.frame()` invocation (resetting `gl.info.reset()` immediately before `frame()`, or capturing `callsAfter - callsBefore` when `autoReset === false`) so pre-pass + main pass + post passes are counted honestly against the `<= 120` ceiling!

---

## 6. Automated Playwright Before/After Verification Protocol

### 6.1 Script Blueprint (`tools/playtest/three_qa_scorecard.mjs`)
Extend the existing Playwright conventions in `tools/playtest/three_perf.mjs` and `tools/playtest/three_hud_check.mjs` into a single deterministic Before/After verification runner:

```bash
# Capture pre-overhaul baseline:
GAME_URL=http://localhost:2567/ node tools/playtest/three_qa_scorecard.mjs tools/playtest/out/qa-before

# Capture post-overhaul build & auto-diff against baseline:
GAME_URL=http://localhost:2567/ node tools/playtest/three_qa_scorecard.mjs tools/playtest/out/qa-after --baseline=tools/playtest/out/qa-before
```

### 6.2 Five Mandatory Capture Scenarios

| Capture ID | Viewport & Query | State Setup & Determinism Hook | Verified Targets |
| --- | --- | --- | --- |
| **1. Idle Lane** (`01_idle_lane_desktop.png`) | `1280x720`, `?scene=team&champ=pixel&offline=1&sandbox=1&renderer=3d&q=high&autoq=0` | Wait for `phase === 'playing'`, teleport to mid lane `(3000, 3000)`, `fxDebug.seed(101)`, settle `1200ms`. | Terrain PBR, lighting contrast, Server Rack Towers, blueprint minimap, bottom action deck, `#bs-perf-hud` + `.bsx-sbx` clearance, idle draw calls. |
| **2. River & Jungle Depth** (`02_river_jungle_depth.png`) | `1280x720`, same session | `cam.setLock(false)`, `cam.panTo(2350, 2350)` (Golden Bug pit / river ford), spawn camp preview if cleared, settle `800ms`. | River coolant shader & depth, cliff layering, jungle camps (`Memory Leak`, `Golden Bug`), minimap epic timer ring. |
| **3. 5v5 Teamfight Peak** (`03_teamfight_peak.png`) | `1280x720`, same session | `fxDebug.seed(42)`, `sim.debug('brawl', 3000, 3000)`, trigger local Q/W/E/R casts + hover over enemy champion, run `3500ms` while recording peak `calls`/`tris`/`avgMs`, then freeze at climax with `fxDebug.setPausedForScreenshot(true)` and capture. | 5-beat VFX silhouettes, selective bloom (`threshold >= 1.06`), Fresnel hover rim, nameplate z-ordering & CC bar, peak `<= 120` calls & `<= 150k` tris. |
| **4. Champion Turntable & Leak Soak** (`04_champ_select_turntable.png`) | `1280x720`, Draft + Practice Soak | Capture `champselect.js` 3D turntable (`?scene=team&offline=1&renderer=3d` before lock-in). Then in sandbox, run **100 deterministic casts across 10 `switchChamp` swaps**, logging `gl.info.memory.geometries` / `textures` before and after, plus toggling Shop (`P`), Info (`C`), Scoreboard (`TAB`), and Pause (`ESC`) to run the DOM Emoji Scanner on every overlay. | Visual parity between Champ Select and In-Match HUD, `0` raw emojis across every modal, `<= 2` geometry/texture leak delta. |
| **5. Mobile Touch Viewports** (`05_mobile_landscape_844x390.png` & `06_mobile_portrait_390x844.png`) | `844x390` & `390x844`, `hasTouch: true, isMobile: true`, `?scene=team&champ=pixel&offline=1&sandbox=1&renderer=3d&touch=1&q=med&autoq=0` | Wait for `phase === 'playing'`, run `sim.debug('brawl', 3000, 3000)` for `4000ms`, dispatch touch drag on `.bsx-joy` and tap on `.bsx-q`, assert movement + cooldown start, compute pairwise bounding-box intersections across `#bs-perf-hud`, `.bsh-top`, `.bsh-mmbox`, `.bsh-panel`, `.bsx-joy`, `.bsx-pad`, `.bsx-chatbtn`, `.bsx-menubtn`. | `<= 60` draw calls, `<= 60k` tris, `0` bounding-box overlaps, `>= 44px` touch targets, verified touch intent emission. |

### 6.3 Automated Assertions & Output Report
At the end of every run, `three_qa_scorecard.mjs` emits `scorecard-report.json` and `scorecard-summary.md` containing:
1. **Console & WebGL Audit:** Complete list of `pageerror`, `console.error`, and WebGL warning strings (must equal `0`).
2. **Emoji Scanner Audit:** Iterates all visible and modal states under `#bsh-root`, running `/\p{Extended_Pictographic}/u` over `innerText`; fails immediately if any match is found and prints the offending CSS selector.
3. **Overlap Matrix:** Exact pixel bounding boxes and intersection areas (must equal `0px^2` for all non-nested HUD regions).
4. **Performance & Leak Diff Table:** Side-by-side `before` vs `after` metrics (`calls`, `tris`, `avgMs`, `maxMs`, `geometriesDelta`, `texturesDelta`) plus canvas pixel metrics (`colorEntropyBits`, `dominantColorShare`, `edgeDensity`, `luminance.contrast`) to inform the human 10-category Visual Scorecard sign-off.
