# Bug Smash Three.js AAA VFX Rework — Master Technical Specification

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Date:** 2026-12-07
- **Status:** Approved Architecture Spec (Ready for Phase 1 Implementation)
- **Target Subsystem:** Opt-in Three.js 3D Renderer (`src/three/`)

---

## 1. Header & Scope Lock

### 1.1 Scope Definition

This specification governs the complete AAA visual effects (VFX) rework for the opt-in Three.js 3D renderer activated via `?renderer=3d` or `localStorage['bs.renderer'] === '3d'`.

**In Scope:**
- Shared Three.js VFX infrastructure under `src/three/core/`, `src/three/units/`, and `src/three/fx/` (including the new plain-JS `src/three/fx/vfx-kit/` library).
- All **36 champions** defined in `shared/moba/champions.js`:
  - **144 ability slots** (Q, W, E, R per champion) plus all stance/form variants (e.g., `dev` `main`/`hotfix`/`feature`, `cleaner` `mop`/`bucket`, `stack`, `courier`, `ledger`, `arch`, `cloudy` kit-tag variants).
  - **36 champion basic attacks** (melee swings and ranged projectiles currently configured in `ATK_STYLE` inside `src/three/fx/router.js`).
- All **6 summoner spells** in `src/three/fx/skills/spells.js`: `flash` (Alt+Tab), `heal`, `ghost` (Overtime), `barrier` (Undo), `ignite` (Escalate), and `smite` (`kill -9`).
- Deterministic testing and motion-capture hooks for the practice harness under `tools/vfx-lab/cleaner/`.

**Strictly Out of Scope:**
- The default Phaser 2D client (`src/scenes/`, `src/entities/moba/`, `src/systems/`, `src/ui/`). No Phaser 2D rendering or gameplay files may be modified.
- Authoritative gameplay rules, damage math, hitboxes, cooldowns, or Colyseus schema definitions in `server/` and `shared/moba/`. VFX are strictly presentation synchronized to existing wire events.

### 1.2 Static Hosting & Plain ES Modules Constraint

Bug Smash ships with **zero client build step** (`index.html` loads `src/main.js` directly as a browser ES module). All new and modified client code MUST adhere to:
- **Plain JavaScript ES Modules (`.js`):** Zero TypeScript syntax, zero JSX, zero bundler-only imports, zero npm client dependencies.
- **Vendored Three.js r160 Target:** Imports MUST resolve through the existing import map in `index.html`:
  - `"three": "./src/three/vendor/three.module.js"` (verified `THREE.REVISION === '160'`).
  - `"three/addons/": "./src/three/vendor/addons/"`, which already vendors `postprocessing/EffectComposer.js`, `postprocessing/RenderPass.js`, `postprocessing/UnrealBloomPass.js`, `postprocessing/ShaderPass.js`, `postprocessing/OutputPass.js`, `postprocessing/Pass.js`, `postprocessing/MaskPass.js`, and `shaders/{CopyShader,LuminosityHighPassShader,OutputShader}.js`.
- **No External Runtime Asset Dependencies:** Shared VFX noise, curl flowmap, smoke puff, and star glint textures are baked procedurally into `THREE.DataTexture` instances at startup (`0` network fetches).

### 1.3 Programmer-Office & Bug-Smashing Theme Mandate

Per `.agents/rules/keep-bug-theme.md`, Bug Smash is a programmer-office bug-smashing game. Every reworked 3D VFX silhouette MUST read unmistakably as software engineering tooling, office hardware, network/compiler artifacts, or bug combat:
- **Forbidden Generic Tropes:** Generic fantasy fireballs, arcane runes, elven leaves, medieval swords/shields without office/tech framing, or recolored glowing torus rings.
- **Required Visual Vocabulary:** Syntax brackets, compiler lint markers, packet chevrons, terminal cursors (`>_`), PCB copper traces, oscilloscope waveforms, fiber/patch cables, sticky-note/Kanban tiles, coffee/espresso splashes, mop/soap suds, firewall hex panels, binary `0/1` glyphs, git branch rails, crash-dump shards, and bug swarm carapaces.
- **Preserved World & Cast Anchors:** Rework validation MUST confirm that existing office props (`codewalls.js`, `props.js` monitors/mugs/racks/rubber ducks/bugs), bug bestiary minions/camps (`instanced.js`: Coffee Drone, Shredder Bot, Legacy Mainframe, Golden Bug, THE DEADLINE), and champion office gear (`gear.js`) remain unobstructed and legible alongside new VFX.
- **Camera & Art Style Lock:** Preserve the existing isometric MOBA camera angle (`Camera.js` / `stubCamera`) and stylized low-poly palette aesthetic.

---

## 2. Core Craft Laws & Hard Budgets

### 2.1 The 5-Beat Timing Grammar

Flat constant-opacity loops and instant pop-ins are forbidden. Every signature ability and summoner spell MUST follow an analytical 5-beat timing grammar:

| Beat | Target Window | Visual & Motion Purpose | Required Techniques |
| --- | --- | --- | --- |
| **1. Anticipation / Buildup** | 15–25% of event (compressed to 30–50ms for instant casts) | Identifies caster and builds kinetic energy before release. | Socket-anchored charge core (`weapon_tip` / `hand_r` / `chest`), inward suction glints, reactive character Fresnel rim pulse, recoil lean. |
| **2. Telegraph** | 10–20% (or exact server `delay` / `windup` duration) | Communicates exact threat geometry and timing for counterplay. | Existing authoritative `telegraph.js` ground footprint + crisp themed SDF perimeter bezel (low interior alpha so hitboxes stay readable). |
| **3. Pre-Impact Hold + Impact Climax** | **50–110ms** stillness/implosion dip followed by **1–3 frame** climax peak | Creates visceral contrast between compression and detonation. | Intensity curve dips near `0` (inward contraction), then snaps via `easeOutExpo` to `2.2–3.0x` HDR core + radial optical shockwave (`ImpactPostPass`) + brief pooled `PointLight` + optional 1–3 frame impact accent (clamped off under `reducedMotion`). |
| **4. Sustained Payload** | 30–45% (or server `ms` zone/channel lifetime) | Carries the unique 3D silhouette and gameplay state. | 3–5 layered authored primitives (dark contrast backing + carved shader ribbon/shell + instanced debris/glints + depth-softened contact rim). |
| **5. Cooling Aftermath** | 15–25% (asymmetric 400–1200ms tail) | Grounds the event into the arena without abrupt popping. | Thresholded alpha erosion dissolve (hot edge transitioning to dark soot/scorch), drifting embers/motes, monotonic `PointLight` decay to `0.0`. |

### 2.2 Anti-"Spinning Circle" Topology Diversity

No two abilities within a champion kit — and no two signature spells across adjacent archetypes — may share the same 3D geometric silhouette. Every ability slot MUST be assigned an explicit geometric family from the 12-family topology taxonomy:
1. **Linear Rail / Corridor** (collimated lances, accelerator chevrons, git-rebase rails)
2. **Angular Cone / Wedge (45°–75°)** (sweeping volumetric fans, coolant/coffee sprays, packet floods)
3. **90° Orthogonal Cage / Grid** (rectilinear firewall frames, terminal window locks, Kanban columns)
4. **Spline-Growth Organic Tendrils** (progressive `drawRange` cable vines, dependency graph roots)
5. **Catenary Chains / Tethers** (instanced patch-cable/link segments sagging between sockets)
6. **Cresting Fluid Wave & Crown** (bent wave crest + 2-phase curl flowmap foam + splash crown)
7. **Flocking / Murmuration Swarm** (single `InstancedMesh` dart/bug/packet flocks on curled spline paths)
8. **Sculpted Architectural Drop** (monolithic vertical anvil/server-rack/stamp drops + radial fracture)
9. **Curved Refractive Wall / Dome** (faceted firewall cupola with depth-softened floor contact seam)
10. **Gravitational Singularity** (dark absorbing null-pointer core + photon ring + Einstein-ring lensing)
11. **Zigzag Fault-Line Rupture** (segmented ground crack + beveled erupted PCB/shard slabs)
12. **Stepped Fractal Arcs** (24fps quantized camera-facing lightning strips jumping between nodes)

Canonical per-slot topology assignments across all 36 champions and 6 summoner spells live in `tools/vfx-lab/prompts/MASTER_TOPOLOGY_MATRIX.md` (**New Deliverable** to be generated prior to Phase 2 fan-out; complements the 18 existing champion prompt briefs in `tools/vfx-lab/prompts/<id>.md` and 18 new expansion briefs).

### 2.3 Selective HDR Bloom Policy

- **Shape and Value Before Bloom:** Every effect MUST read as a crisp dark-rim to bright-core 3D silhouette when `bloomPass.enabled = false`.
- **HDR Framebuffer:** `EffectComposer` MUST allocate a `THREE.HalfFloatType` MSAA render target so emissive/shader RGB outputs above `1.0` are preserved prior to bloom extraction (default 8-bit `UnsignedByteType` clamps HDR and is forbidden).
- **Selective Extraction Parameters:**
  - `threshold`: `>= 1.05` (target **`1.06`**) — guarantees non-HDR PBR world geometry, terrain, and units remain razor-sharp with zero fog washout.
  - `radius`: `0.22–0.34` (target **`0.28`**) — tight graphic halo.
  - `strength`: `0.25–0.45` (target **`0.32`** resting base; dynamically modulated up to **`0.55`** during 1–3 frame Impact Climax peaks, decaying monotonically back to `0.32`).

### 2.4 Hard Performance & Memory Budget Table

| Budget Item (Peak 5v5 Teamfight) | Desktop Target (`high`) | Mobile Target (`med` / `low`) |
| --- | --- | --- |
| Additional VFX draw calls (delta over idle) | `<= 45` | `<= 20` |
| Shared procedural VFX textures (baked once at init) | `4` (`noise` `320px`, `flowmap` `256px`, `smokePuff` `256px`, `starGlint` `128px`; all `<= 384px`) | `4` (`noise` `256px`, `flowmap` `192px`, `smokePuff` `192px`, `starGlint` `128px`; all `<= 256px`) |
| Pooled dynamic `PointLight`s for VFX | `<= 3` (intensity `0.0` at rest) | `0–1` (`0` on `low`, `1` or floor light cards on `med`) |
| Transparent full-screen overdraw layers | `<= 3` stacked | `<= 1–2` stacked |
| Opaque `DepthTexture` pre-pass | Enabled (`uHasDepth = 1.0`, `opaqueGroup` only) | Disabled (`uHasDepth = 0.0` shader fallback) |
| Optical `ImpactPostPass` | Enabled (dormant fast-path at idle) | `med`: shockwave & color wash only; `low`: bypassed |

### 2.5 Zero-Allocation, NaN-Safe GLSL, and Seeded Determinism

1. **Zero Per-Frame Heap Allocations:** Pre-allocate all `BufferGeometry`, `InstancedMesh` matrices, `DynamicDrawUsage` vertex buffers, `ShaderMaterial` pools, and module-level scratch `Vector3` / `Quaternion` / `Matrix4` / `Color` objects at initialization. Zero `new THREE.*` calls inside `update()` or per-cast hot paths.
2. **NaN-Safe GLSL Mandate:** A single `NaN` fragment corrupts the entire `HalfFloatType` bloom mip chain into a persistent black screen. Every custom VFX shader (including upgraded `shapes.js` and `particles.js`) MUST enforce:
   - Guard all fractional exponents: `pow(max(0.0001, x), p)` (never bare `pow(1.0 - d, 1.4)` as currently exists in `src/three/fx/shapes.js`).
   - Guard all vector normalizations: `normalize(v + vec3(1e-5))`.
   - Guard all divisions and depth denominators: `max(0.0001, denom)`.
   - Use explicit `highp float` precision in depth-linearization and post-processing fragment shaders (note `Renderer.js` currently requests `precision: 'mediump'` on `WebGLRenderer`; depth-reading and optical shaders must declare `precision highp float;`).
3. **Seeded Determinism:** `Math.random()` is strictly banned inside VFX trajectory, particle velocity, lightning jitter, and shard placement code (replacing existing `Math.random()` calls in `router.js`, `kit.js`, and `particles.js`). All stochastic variation MUST flow through `createSeededRng(seed)` from `vfx-kit/VfxTimeline.js`, and every effect instance MUST support pure parametric age evaluation via `evaluateAt(t)` so pause, hitstop, and Playwright visual verification are 100% reproducible.

---

## 3. Phase 1: Shared VFX Infrastructure Blueprint

> **Gate Rule:** Phase 1 MUST be implemented, syntax-checked (`npm run check`), and verified in the practice harness before any Phase 2 champion batch begins.

### 3.1 Plain-JS `vfx-kit` Port (`src/three/fx/vfx-kit/` — New Deliverable)

Port the TypeScript reference kit into 6 plain ES module `.js` files compatible with vendored Three.js r160 (`import * as THREE from 'three'` and `import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'`):

| New File | Required Exports | Pool / Disposal Contract |
| --- | --- | --- |
| `src/three/fx/vfx-kit/VfxTimeline.js` | `clamp01`, `lerp`, `remap`, `smoothstep`, `easeInQuad`, `easeOutQuad`, `easeInCubic`, `easeOutCubic`, `easeOutExpo`, `easeInExpo`, `easeOutBack`, `pulseEnvelope`, `createSeededRng`, `collectCrossedCues`, `evaluateFiveBeat(t, spec)` (new helper returning `{ beat, anticipation, telegraph, holdDip, climax, sustain, aftermath, hdrMul }`) | Pure functions, zero allocations (caller passes reusable output object to `evaluateFiveBeat`). |
| `src/three/fx/vfx-kit/ProceduralVfxTextures.js` | `createVfxNoiseAtlas(size)`, `createFlowmapTexture(size)`, `createSmokePuffTexture(size)`, `createStarGlintTexture(size)`, `createVfxTextureAtlas(mobile)` | Singleton per `createFx` instance; baked once at init; exposes `atlas.dispose()` freeing all 4 `DataTexture`s. |
| `src/three/fx/vfx-kit/VfxGeometry.js` | `createPolarRingGeometry`, `createArcRibbonGeometry`, `createMuzzleRingGeometry`, `createEnergyDomeGeometry`, `createBeamGeometry`, `createBeamHelixGeometry`, `createShardGeometry`, `createDebrisChunkGeometry`, `createLightningStrip(segments, material)`, `createRibbonTrail(maxPoints, material)`, `createSharedGeometryLibrary()` (new shared geometry cache) | Static geometries built once and shared across all 36 champions via `createSharedGeometryLibrary().dispose()`. Dynamic strips/trails use `THREE.DynamicDrawUsage` with zero per-frame allocation and individual `.dispose()`. |
| `src/three/fx/vfx-kit/VfxShaders.js` | `DEPTH_FADE_GLSL`, `makeDepthUniforms(depthShared)`, `createGroundVortexMaterial`, `createEnergyRibbonMaterial`, `createEnergyDomeMaterial`, `createSoftSmokeMaterial`, `createSdfSigilMaterial`, `createVolumetricBeamMaterial` (new r160-safe fresnel-core cylinder shader for linear rails/lances) | All materials bind shared `depthShared` uniform object by reference (resize updates propagate automatically). Every material sets `toneMapped: false` or controlled HDR `uHdrBoost` so selective bloom triggers cleanly above `1.06`. Pool manager disposes every created material on teardown. |
| `src/three/fx/vfx-kit/ImpactPostPass.js` | `ImpactPostShader`, `createImpactPostPass(aspect)`, `resetImpactPostUniforms(pass)`, `setImpactTargetWorldPos(pass, worldPos, camera)`, `createImpactController(pass)` (new arbitration helper merging concurrent shocks/washes without clobbering, enforcing `reducedMotion` and mobile tier caps) | Dormant fast-path (`activeSum <= 0.001`) performs a single texture fetch. `resetImpactPostUniforms` called on match end, pause reset, and `dispose()`. |
| `src/three/fx/vfx-kit/index.js` | Barrel re-export of all 5 modules above plus `createVfxPoolRegistry(sceneGroup, atlas, depthShared)` (**New Deliverable**). | Owns pre-allocated pools of ribbons, domes, beams, shards, lightning strips, and trails so individual champion files borrow handles without ever calling `new THREE.Mesh()` or `new THREE.ShaderMaterial()` during combat. |

**Three.js r160 Compatibility Notes:**
- `THREE.FloatType` `DepthTexture` is natively supported in Three.js r160 under WebGL2 (`new THREE.DepthTexture(w, h, THREE.FloatType)` with `format = THREE.DepthFormat`).
- `EffectComposer` in `src/three/vendor/addons/postprocessing/EffectComposer.js` accepts `(renderer, renderTarget)` with `{ type: THREE.HalfFloatType, samples: isWebGL2 ? 4 : 0 }`.
- `OutputPass` is vendored at `src/three/vendor/addons/postprocessing/OutputPass.js` and MUST sit **after** `UnrealBloomPass` and **before** `ImpactPostPass` so tone mapping and sRGB conversion complete before display-space optical shockwaves/impact frames execute.
- `WebGLRenderer` in `Renderer.js` should use `gl.shadowMap.type = THREE.PCFShadowMap` and upgrade `precision` to `'highp'` on desktop WebGL2 (retaining `'mediump'` only on `low` mobile fallback) while explicitly declaring `precision highp float;` in all depth-sampling shaders.

### 3.2 Renderer & Post-Processing Pipeline (`src/three/core/Renderer.js` & `src/three/core/Quality.js`)

#### Scene Graph Split (Zero WebGL Feedback Loops)

Currently `Renderer.js` passes the raw `scene` directly to `createWorld`, `createUnits`, and `createFx`, and renders via a single `gl.render(scene, camBox.camera)`. Refactor `Renderer.js` to partition `scene` into two explicit top-level groups:
- **`opaqueGroup`** (`name = 'opaque-root'`): passed as the mount root for `world/index.js` (terrain, outskirts, pads, walls, codeWalls, props, camps, epics, relics) and `units/index.js` (champions, instanced minions/structures). Lights remain on `scene`.
- **`vfxRootGroup`** (`name = 'vfx-root'`): passed as the mount root for `fx/router.js` (`vfx-kit` pools, `particles.js`, `shapes.js`, `telegraph.js`, `objects.js`, `turret-burst.js`, floating numbers) and unit world-space overlays (`HpBars`, `ChampIcons`, `hoverRing`).

**Strict WebGL2 Pre-Pass Execution Rule:**
```js
if (pipeline.depthEnabled && depthShared.uHasDepth.value > 0.5) {
  vfxRootGroup.visible = false;
  gl.setRenderTarget(depthTarget);
  gl.clear(false, true, false); // depth clear only; color unused
  gl.render(scene, camBox.camera);
  gl.setRenderTarget(null);
  vfxRootGroup.visible = true;
}
if (pipeline.useComposer) {
  composer.render();
} else {
  gl.render(scene, camBox.camera);
}
```
Leaving `vfxRootGroup.visible = true` while rendering into `depthTarget` triggers `GL_INVALID_OPERATION: Feedback loop formed between Framebuffer and active Texture` in WebGL2 because depth-softened VFX shaders sample `depthTarget.depthTexture`. Toggling `vfxRootGroup.visible` around the pre-pass guarantees zero feedback loops.

#### Composer & Resize Wiring in `Renderer.js`

- Allocate `depthTarget` (`THREE.WebGLRenderTarget` with `NearestFilter` and `THREE.DepthTexture(drawBuf.x, drawBuf.y, THREE.FloatType)`), `depthShared` uniform bundle, `hdrTarget` (`THREE.HalfFloatType`, `samples: isWebGL2 && tier.msaa ? 4 : 0`), and `EffectComposer`:
  1. `RenderPass(scene, camBox.camera)` (updated dynamically when `Camera.js` replaces `stubCamera`)
  2. `UnrealBloomPass(vec2(w, h), 0.32, 0.28, 1.06)`
  3. `OutputPass()`
  4. `impactPass = createImpactPostPass(w / h)`
- Synchronize all targets on `resize()`: update `gl.setPixelRatio(pr)`, `gl.setSize(w, h, false)`, `composer.setPixelRatio(pr)`, `composer.setSize(w, h)`, `bloomPass.resolution.set(w, h)`, `gl.getDrawingBufferSize(drawBuf)`, `depthTarget.setSize(drawBuf.x, drawBuf.y)`, `depthShared.uResolution.value.copy(drawBuf)`, `depthShared.uCameraNear.value = cam.near`, `depthShared.uCameraFar.value = cam.far`, and `impactPass.uniforms.uAspect.value = w / Math.max(1, h)`.
- Pass `{ depthShared, bloomPass, impactPass, vfxRootGroup, opaqueGroup, units: mods.units }` into `createFx(...)` (note `mods.units` is initialized right before `mods.fx` in `Renderer.js` lines 113–114, so passing `units: mods.units` adds zero async ordering overhead).
- Cleanly dispose `depthTarget`, `depthTarget.depthTexture`, `hdrTarget`, `composer`, and `bloomPass` inside `Renderer.dispose()`.

#### Fixing `Quality.js` Tiering & Dead `bloom` Flag

Currently `Quality.js` hardcodes `qualityFromUrl()` to return `'low'` on **all** devices (even high-end desktops run at `pr: 0.45`, `lite: true`, `bloom: false`), and `PRESETS.high.bloom: true` is never consumed by `Renderer.js`.

Update `src/three/core/Quality.js` with the following concrete tier table while preserving `?q=low|med|high`, `?autoq=0`, and the automatic FPS downgrade state machine:

| Tier | Default Platform | `pr` (DPR Cap) | `shadow` | `lite` | `composer` | `bloom` | `msaa` | `depthPass` | `impactMode` | `particles` | `flips` | `teles` | `vfxLights` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **`high`** | Desktop default (`!IS_MOBILE`) | `Math.min(dpr, 2.0)` (capped `1.75` or `2.0`, default `1.5–2.0`) | `'medium'` (`2048`) | `false` | `true` | `true` (`0.32/0.28/1.06`) | `4` (WebGL2) | `true` (`uHasDepth = 1.0`) | `'full'` | `2500` | `70` | `28` | `3` |
| **`med`** | Mobile default (`IS_MOBILE` with WebGL2 & `deviceMemory >= 4` / modern GPU) | `Math.min(dpr, 1.5)` (default `1.0–1.5`) | `'low'` (`1024`) | `false` | `true` | `true` (half-res / `0.28` strength) | `0` | `false` (`uHasDepth = 0.0`) | `'lite'` (shockwave + color wash only; disables Voronoi/lensing loops) | `1200` | `40` | `20` | `1` |
| **`low`** | Low-End Mobile Fallback (`IS_MOBILE` low-memory or `?q=low`) | `Math.min(dpr, 1.25)` (floor `0.65`) | `'off'` (`0`) | `true` | `false` (direct `gl.render`) | `false` | `0` | `false` (`uHasDepth = 0.0`) | `'off'` (bypassed) | `400` | `16` | `10` | `0` |

**Auto-Downgrade Progression (`Quality.update`):**
1. Disable `depthPass` first (`uHasDepth = 0.0`), saving an entire scene pass before touching visual identity.
2. Step `impactMode` from `'full'` -> `'lite'`.
3. Step `shadow` down (`medium` -> `low` -> `off`).
4. Step `pr` down incrementally (never below `0.65` on desktop / `0.55` on mobile).
5. Disable `bloom` and `composer` (fallback to direct `gl.render`) as the last resort.

### 3.3 Unified Bone/Socket Anchor API (`src/three/units/`)

To anchor Beat 1 anticipation charges, beam muzzles, weapon trails, and catenary tethers accurately to character limbs rather than floating at ground origin `(x, 0, z)`, extend `ChampView` (`src/three/units/champions.js`), `ProcRig` (`src/three/units/proc.js`), and `createUnits` (`src/three/units/index.js`).

#### Public API on `units/index.js` -> `ChampView`

```js
// Zero-allocation out-parameter queries on the object returned by createUnits()
units.getSocketWorldPos(entityId, socketName, outVec3)        // -> boolean (true if resolved)
units.getSocketBasis(entityId, socketName, outPos, outDir)    // -> boolean (world position + unit forward direction)
units.pulseRim(entityId, colorHex, intensity, durationSec)    // -> void (reactive character Fresnel rim hook)
units.triggerCastRecoil(entityId, slot, strength)             // -> void (anticipation pull-back / cast recoil hook)
```

#### Supported Socket Names (6 Standard Sockets)

| Socket Name | Semantic Anchor |
| --- | --- |
| `weapon_tip` | Emitter muzzle / blade tip / wand tip / mop head (primary cast origin) |
| `hand_r` | Right hand grip (`handslot.r`) |
| `hand_l` | Left hand grip (`handslot.l`) |
| `chest` | Torso center (`chest`, used for shields, buffs, aura cores, tethers) |
| `head` | Head/visor center (`head`, used for CC crowns, pings, psychic/alert waves) |
| `feet` | Ground contact anchor (`root` at `y = 0.04`, used for dashes, slams, shockwaves) |

#### Explicit Rig Coverage Across All 36 Champions

Inspection of `LOOK` in `src/three/units/champions.js` establishes the exact rig breakdown:
1. **KayKit GLB Rigged Champions (16 champions):** `pixel`, `stack`, `zero`, `model`, `guard`, `courier`, `dev`, `sprint`, `hr`, `closer`, `wire`, `ledger`, `roadmap`, `recruiter`, `arch`, `cabler` (`Knight`, `Barbarian`, `Mage`, `Rogue`, `Skeleton_Warrior`, `Skeleton_Mage`, `Skeleton_Rogue`, `Skeleton_Minion`).
   - Update `ChampView` traverse (currently captures `'head'`, `'chest'`, `'handslot.r'`) to also capture `'handslot.l'` and store `this.sockets = { head, chest, hand_r, hand_l, feet }`.
   - Create a lightweight child `THREE.Object3D` named `weapon_tip` attached to `this.propMesh` (when `gear.js` mounts a right-hand prop) using the prop geometry's bounding-box max-Z/max-Y tip offset, or directly to `handslot.r` at local `(0, 0, 0.55)` when no custom prop is mounted.
2. **Custom GLB Champion (1 champion — `cleaner` / Mop in Team Mode):**
   - Loads `models.presentation.mop` with named nodes `Tool_Mop` and `Tool_Bucket`.
   - Traverse `mop.scene` for standard bone names and attach stance-aware `weapon_tip` children to `Tool_Mop` (tip of mop handle/head) and `Tool_Bucket` (bucket rim), switching the active `weapon_tip` node based on `this.bucketTool.visible`.
3. **Procedural `ProcRig` Champions (19 pure `ProcRig` champions + `cleaner` fallback):** `ops`, `tester`, `embedded`, `appdev`, `cache`, `lint`, `barista`, `oncall`, `lex`, `growth`, `indie`, `mod`, `cloudy`, `router`, `em`, `viral`, `clip`, `ticket`, `aide` (`P:robot`, `P:robot:dome`, `P:round`, `P:tall`, `P:tall:hood`, `P:block`).
   - Extend `ProcRig` (`src/three/units/proc.js` line 83) to add `'handslot.l'` on `this.armL` at `(0, -0.55, 0.05)` with `rotation.x = Math.PI / 2`, mirroring `'handslot.r'`.
   - Attach `weapon_tip` to `this.propMesh` (if mounted) or `'handslot.r'` at local `(0, 0, 0.48)`.
4. **Deterministic Facing-Offset Fallback:**
   - Whenever a requested bone is absent, the entity is a non-champion unit/structure (turret, minion, boss), or the model GLB has not finished loading, `getSocketWorldPos` / `getSocketBasis` computes a deterministic world position from `(e.x * S, heightBySocket[socketName], e.y * S)` offset along `(Math.sin(yaw), 0, Math.cos(yaw))` without ever returning `NaN` or throwing.
   - `getSocketWorldPos` calls `node.updateWorldMatrix(true, false)` only if dirty, writing directly into `outVec3` (`getWorldPosition(outVec3)`).

#### Reactive Character Fresnel Rim & Cast-Recoil Coupling

- Extend `ChampView` materials (`this.mats`) via `onBeforeCompile` (one cached shader hook shared across champion `MeshStandardMaterial`s) adding two uniforms per view: `uRimColor` (`vec3`) and `uRimIntensity` (`float`, `0.0` at rest).
- During Beat 1 (Anticipation) and Beat 3 (Impact Climax), VFX handlers call `units.pulseRim(sid, color, 1.4, 0.35)` to paint a crisp view-dependent Fresnel edge glow (`pow(max(0.0001, 1.0 - abs(dot(N, V))), 2.6)`) over the caster/target without overriding existing `flashT` or `_hoverCol` emissive states.
- `triggerCastRecoil(sid, slot, strength)` adds a brief Beat-1 windup pull-back followed by Beat-3 forward release impulse onto `ChampView.atkRecoil` (using the existing `this.model.position` recoil path in `champions.js` lines 328–336).

### 3.4 Legacy Layer Cleanup & Coexistence Contract

Today's 3D FX pipeline stacks **5 overlapping visual layers** for a single skill cast (`telegraph.js` + `objects.js` + `router.js`/`skills/*` via `shapes.js`/`particles.js` + `sprites.js` flipbooks + `skill-presentation.js` via `signature-layers.js` & `texture-bursts.js`), creating visual clutter and per-cast GPU allocations (`signature-layers.js` line 69 calls `new T.MeshBasicMaterial()` on every cast).

Phase 1 establishes a strict coexistence and migration boundary:

| Legacy Module | Disposition | Concrete Phase 1 Action |
| --- | --- | --- |
| **`src/three/fx/telegraph.js`** | **PRESERVE (Baseline)** | Untouched as the authoritative gameplay fairness baseline (true sim `m.r`, `m.len`, `m.w`, `m.half` footprints). Mount inside `vfxRootGroup`. |
| **`src/three/fx/objects.js`** | **UPGRADE (Shared Infra)** | Preserve persistent 3D world-object lifecycle (walls, portals, pins, turrets, barricades, wards, Zero shadows, tethers, links, shields, stance auras). Mount inside `vfxRootGroup` and upgrade translucent curtains, pillars, and shield bubbles to consume `vfx-kit` depth-softened `depthShared` shaders (`createEnergyDomeMaterial` / `DEPTH_FADE_GLSL`) so walls and domes paint glowing floor contact rims instead of clipping harshly. Gate `objects.cast()` generic 1-frame burst when `st.upgraded === true`. |
| **`src/three/fx/signature-layers.js` & `src/three/fx/skill-presentation.js` & `src/three/fx/texture-bursts.js`** | **GATE & DEPRECATE** | Immediately stop per-cast `new T.MeshBasicMaterial()` allocations. In `router.js`, check whether the resolved skill handler (`resolveSkill(champ, slot)`) declares `upgraded: true`: if `true`, **skip** `presentation.event(m)` and `spr.cast(m)` / `spr.head()` for that skill so zero legacy 2D flipbooks or boxy `signature-layers` debris bleed over AAA 3D geometry. Once all 36 champions set `upgraded: true` at the end of Phase 2, remove `skill-presentation.js` and `signature-layers.js` from the default `router.js` mount. |
| **`src/three/fx/sprites.js`** | **GATE (Retain for Non-Champ Units)** | Skip `spr.cast()` and `spr.head()` for upgraded champion skills (`st.upgraded === true`) and upgraded champion basic attacks. Retain `sprites.js` safely for non-champion units (minions, jungle camps, turrets, THE DEADLINE) and unmigrated fallback slots until Phase 2 completes. |
| **`src/three/fx/shapes.js` & `src/three/fx/particles.js`** | **UPGRADE (NaN-Safe & Seeded)** | Mount inside `vfxRootGroup`. Patch all unguarded `pow(...)` expressions in `shapes.js` lines 17–19 and `particles.js` line 15 with `pow(max(0.0001, x), p)` so they can never black out `HalfFloatType` bloom. Replace `Math.random()` in `particles.js`, `router.js`, and `kit.js` with injected seeded RNG (`kit.rng()`). Bind `depthShared` soft fade to `particles.js` when `uHasDepth > 0.5`. |

### 3.5 5-Beat Synchronization With Authoritative Server / Offline Sim

Authoritative timings live in `server/rooms/TeamRoom.js`, `server/game/moba/*.js`, and `src/entities/moba/OfflineSim.js`. **VFX MUST NEVER delay, stretch, or shift authoritative hitboxes or damage timestamps.** Instead, every MOBA wire event maps cleanly onto the 5-beat curve:

| Wire Event (`m.k` / channel) | Authoritative Timing | 5-Beat Visual Mapping |
| --- | --- | --- |
| **`cast` / `action_seq` change** | Fires at cast start | Immediately triggers Beat 1 (Anticipation) on caster's `weapon_tip` / `hand_r` socket + `units.pulseRim` + `units.triggerCastRecoil`. |
| **`circle` (`m.delay > 40ms`)** | Detonates at `t = delay` | Beat 1 socket charge (`0 -> 0.35 * delay`) + Beat 2 `telegraph.js` + themed SDF reticle (`0 -> delay - 80ms`) -> **Beat 3 Pre-Impact Hold** (50–110ms inward implosion dip at `[delay - 80ms, delay]`) -> **Impact Climax** at exact `t = delay` -> Beat 4 payload -> Beat 5 scorch/embers. |
| **`area` (`cone` / `line` / `arc`, `m.delay`)** | Fires at `t = max(150ms, delay)` | Maps Beat 1+2 across full `delay`, compresses Beat 3 hold into final `60–90ms` prior to `t = delay`, releases volumetric cone/rail climax at exact `t = delay`. |
| **`circle` / `tgt` / `zap` / `spell` (instant, `delay <= 40ms`)** | Immediate hit | **Instant-Cast Compression Rule:** Compress Beat 1+2+3 into a snappy `60–90ms` socket flash + micro-hold on the caster/target while firing the core visual impact punch on frame 0 (`t = 0`) so perceived hit-registration remains instantaneous, followed by a `220–450ms` Beat 4 silhouette and `400–800ms` Beat 5 cooling dissolve. |
| **`proj` (skillshot projectile)** | Travels `range / speed` | Beat 1 muzzle flare on `weapon_tip` (`0–70ms`) + Beat 2 `kit.line` corridor read -> Beat 4 traveling 3D hero projectile + dynamic `createRibbonTrail` -> Beat 3 Climax + optical shockwave on `hit` or max-range `onEnd` -> Beat 5 cooling shards. |
| **`zone` (`m.ms`, `m.tickMs`)** | Persists for `ms`, ticks every `tickMs` | Beat 1+2 deployment snap (`0–120ms`) -> Beat 3 lock-in pulse -> Beat 4 sustained 3D field with harmonic pulse on each `tickMs` -> Beat 5 eroding dissolve across final `350ms` (or immediately on `trapEnd`). |
| **`dash` / `blink` / `tp` / `rewind`** | Origin `(x0, y0)` -> Dest `(x1, y1)` | Beat 1 origin compression sigil (`x0, y0`) -> Beat 4 high-velocity 3D ribbon/afterimage bridge -> Beat 3 arrival shockwave + Fresnel flash at `(x1, y1)` -> Beat 5 fading trail embers. |
| **`obj` / `objEnd`** | Persistent entity lifetime | Beat 1+3 deploy anchor drop (`obj`) -> Beat 4 sustained depth-softened 3D prop/wall/dome -> Beat 3 detonation climax (when `m.boom`) or Beat 5 dissolve (`objEnd`). |
| **`hit` / `atk` (basic attacks)** | Per hit / projectile arrival | Ranged `atk`: socket muzzle flash (`weapon_tip`) -> 3D themed bolt + trail -> crisp directional impact burst. Melee `atk`: socket-anchored `createArcRibbonGeometry` calligraphic slash + hit spark + `units.flash`. |

---

## 4. Phase 2: Parallel Subagent Execution Plan

### 4.1 Disjoint File Ownership & 6-Batch Champion Split

After Phase 1 passes verification, all **36 champions** and **6 summoner spells** are fanned out across **6 parallel subagents** (6 champions per batch; Batch 6 additionally owns `spells.js`).

**Strict Concurrency & Isolation Rules:**
1. Each Phase 2 subagent MAY ONLY edit its assigned `src/three/fx/skills/<id>.js` files (and `src/three/fx/skills/spells.js` for Batch 6).
2. Phase 2 subagents are **FORBIDDEN** from modifying `Renderer.js`, `Quality.js`, `router.js`, `skills/index.js`, `units/*`, or `vfx-kit/*`. All shared contracts are frozen at Phase 1 sign-off.
3. Before dispatching Phase 2, `tools/vfx-lab/prompts/MASTER_TOPOLOGY_MATRIX.md` (**New Deliverable**) and the 18 missing expansion prompt briefs (`lex.md` through `aide.md`, **New Deliverables**) MUST be authored alongside the 18 existing briefs (`pixel.md` through `oncall.md`) so every subagent reads a complete topology and palette contract.

| Batch | Assigned Files (Strictly Disjoint) | Champions (6 each) + Spells | Brief Sources (`tools/vfx-lab/prompts/`) |
| --- | --- | --- | --- |
| **Batch 1: Core Mages & Marksmen** | `src/three/fx/skills/{pixel,tester,model,appdev,cache,lint}.js` | Pixel, Tester, Model, Swipe (`appdev`), Cache, Lint | Existing: `pixel.md`, `tester.md`, `model.md`, `appdev.md`, `cache.md`, `lint.md` + `MASTER_TOPOLOGY_MATRIX.md` (new) |
| **Batch 2: Core Tanks, Fighters & Assassins** | `src/three/fx/skills/{stack,zero,guard,courier,dev,sprint}.js` | Stack, Zero, Brick (`guard`), Rush (`courier`), Patch (`dev`), Sprint | Existing: `stack.md`, `zero.md`, `guard.md`, `courier.md`, `dev.md`, `sprint.md` + `MASTER_TOPOLOGY_MATRIX.md` (new) |
| **Batch 3: Core Supports & Specialists** | `src/three/fx/skills/{ops,cleaner,embedded,hr,barista,oncall}.js` | Ops, Mop (`cleaner`), Volt (`embedded`), Hira (`hr`), Brew (`barista`), Pager (`oncall`) | Existing: `ops.md`, `cleaner.md`, `embedded.md`, `hr.md`, `barista.md`, `oncall.md` + `MASTER_TOPOLOGY_MATRIX.md` (new) |
| **Batch 4: Expansion Frontline & Skirmishers** | `src/three/fx/skills/{lex,closer,growth,ledger,roadmap,em}.js` | Lex, Closer, Growth, Ledger, Roadmap, EM | New Deliverables: `lex.md`, `closer.md`, `growth.md`, `ledger.md`, `roadmap.md`, `em.md` + `MASTER_TOPOLOGY_MATRIX.md` (new) |
| **Batch 5: Expansion Mages, Assassins & Supports** | `src/three/fx/skills/{wire,mod,recruiter,arch,viral,aide}.js` | Wire, Mod, Recruiter, Arch, Viral, Aide | New Deliverables: `wire.md`, `mod.md`, `recruiter.md`, `arch.md`, `viral.md`, `aide.md` + `MASTER_TOPOLOGY_MATRIX.md` (new) |
| **Batch 6: Expansion Marksmen, Utility & Summoner Spells** | `src/three/fx/skills/{indie,cloudy,router,cabler,clip,ticket,spells}.js` | Indie, Cloudy, Router, Cabler, Clip, Ticket + 6 Summoner Spells (`flash`, `heal`, `ghost`, `barrier`, `ignite`, `smite`) | New Deliverables: `indie.md`, `cloudy.md`, `router.md`, `cabler.md`, `clip.md`, `ticket.md` + `MASTER_TOPOLOGY_MATRIX.md` (new) |

### 4.2 Registration & Handler Contract (`src/three/fx/skills/index.js` & `src/three/fx/router.js`)

`src/three/fx/skills/index.js` already imports all 36 champion modules and `spells.js` into `REGISTRY`. Phase 1 extends the optional per-slot handler shape without breaking unmigrated files:

```js
// Standard upgraded champion skill module contract (src/three/fx/skills/<id>.js)
export default {
  // Optional champion basic attack override (replaces legacy ATK_STYLE flat streaks when present)
  atk: {
    upgraded: true,
    fire(k, a, fromPos, toPos) { /* spawns socket-anchored 3D slash or projectile */ },
    hit(k, a, hitPos) { /* crisp impact spark + rim flash */ },
  },
  q: {
    upgraded: true, // Signals router.js to suppress legacy skill-presentation / signature-layers / sprites.cast overlap
    topology: 'linear-rail', // Must match MASTER_TOPOLOGY_MATRIX.md
    cast(k, m) { /* returns true if generic switch-case in router.js is replaced; telegraph.js still runs if needed */ },
    land(k, m, x, y) { /* climax detonation at authoritative impact coordinates */ },
  },
  w: { upgraded: true, topology: '...', cast(k, m) {}, land(k, m, x, y) {} },
  e: { upgraded: true, topology: '...', cast(k, m) {}, land(k, m, x, y) {} },
  r: { upgraded: true, topology: '...', cast(k, m) {}, land(k, m, x, y) {} },
};
```

**`kit` Context Surface (`k`) Provided by Phase 1 (`src/three/fx/skills/kit.js`):**
- Existing coordinate helpers: `k.S`, `k.me(m)`, `k.at(m)`, `k.ang(m)`, `k.n(v)`, `k.pos(id)`, `k.lite`.
- Seeded determinism: `k.rng()` (replaces `rnd` backed by `Math.random()`), `k.mix(a, b)`.
- Socket anchors: `k.socketPos(id, socketName, outVec3)`, `k.socketBasis(id, socketName, outPos, outDir)`, `k.pulseRim(id, col, intensity, dur)`, `k.recoil(id, slot, str)`.
- Pooled AAA 3D primitives (via `vfx-kit` pool registry): `k.spawnEffect(descriptor)` (registers a scrubbable `evaluateAt(t)` effect instance), `k.vfxPool` (borrows pooled ribbons, domes, beams, polar rings, SDF sigils, lightning strips, weapon trails, instanced shards/glints), `k.impactPost` (triggers radial shockwave, heat-haze, lens distortion, singularity lensing, color wash, or 1–3 frame impact mode), `k.bloomPulse(peakStrength, dur)`, `k.light(x, y, z, col, peak, dur)`, `k.shake(amt)`, and `k.telegraph` (delegates to `telegraph.js` for authoritative hit zones).

---

## 5. Motion Verification & Acceptance Gate

### 5.1 Required Deterministic Runtime Hooks

Expose a unified debug/QA handle on `createFx` (wired through `Renderer.js` onto `window.__three.fxDebug` in practice/dev contexts):

| Hook | Behavior |
| --- | --- |
| `seed(n)` | Reseeds the shared `createSeededRng(n)` instance across `router.js`, `kit.js`, `particles.js`, and all active `vfx-kit` generators. |
| `evaluateAt(t)` | Evaluates all active parametric VFX timelines at exact age `t` (seconds), enabling frame-accurate scrubbing across all 5 beats without Euler integration drift. |
| `setPausedForScreenshot(bool)` | Freezes VFX timeline advancement (`dt = 0`) while keeping `depthTarget` pre-pass and `composer.render()` live so screenshots capture exact mid-climax HDR frames. |
| `setReducedMotion(bool)` | Forces `uImpactFrame = 0`, suppresses high-frequency chromatic aberration and camera shake (`shake = 0`), while preserving all 3D silhouettes, telegraphs, depth-softened seams, and gentle color washes. |
| `setBloomEnabled(bool)` | Toggles `bloomPass.enabled` cleanly without rebuilding the composer, enabling direct bloom-ON vs bloom-OFF silhouette inspection. |
| `dispose()` | Releases every `BufferGeometry`, `ShaderMaterial`, `DataTexture`, `WebGLRenderTarget`, `DepthTexture`, `EffectComposer`, and event listener. |

### 5.2 Unpaused Motion Capture Sequence

Visual verification MUST capture **unpaused motion sequences** (never solely static paused stills) using Playwright headless Chrome against the `tools/vfx-lab/cleaner/` practice harness (upgraded in Phase 1 to host the shared `vfx-kit` + `EffectComposer` + `ImpactPostPass` pipeline and champion switcher):

For every audited ability/spell, capture 6 key frames from a deterministic seeded run (`seed(42)`):
1. **Beat 1 — Anticipation (`t = t_anticipation`):** Verify socket attachment (`weapon_tip`/`hand_r`), inward energy pull, and reactive character Fresnel rim.
2. **Beat 2 — Telegraph (`t = t_telegraph`):** Verify crisp perimeter readability and exact hitbox radius parity with `telegraph.js`.
3. **Beat 3a — Pre-Impact Hold (`t = t_hold`):** Verify visible 50–110ms implosion/stillness dip immediately before detonation.
4. **Beat 3b — Impact Climax (Bloom ON & Bloom OFF):** Capture side-by-side frames with `setBloomEnabled(true)` and `setBloomEnabled(false)` — verify selective bloom highlights only hot cores/edges and the unbloomed silhouette reads crisply with zero background washout.
5. **Beat 4 — Sustained Payload (`t = t_sustain`):** Verify unique 3D topology (non-circular silhouette) and depth-softened floor/character contact rims (`uHasDepth = 1.0`).
6. **Beat 5 — Cooling Aftermath (`t = t_aftermath`):** Verify alpha-erosion dissolve, settling embers, and clean return of `PointLight` intensities and `ImpactPostPass` uniforms to `0.0`.

### 5.3 Automated Telemetry & Leak Checks

Every Phase 1 milestone and Phase 2 batch MUST pass all quantitative gates:
- **Draw-Call Delta:** Measure `renderer.info.render.calls` at idle vs peak multi-champion combat (4 simultaneous ultimates + basic attacks):
  - Desktop (`high`): delta `<= 45` draw calls.
  - Mobile (`med`): delta `<= 20` draw calls.
- **Zero WebGL Console Errors/Warnings:** Zero `GL_INVALID_OPERATION`, zero shader compile warnings, zero WebGL feedback-loop warnings across desktop (`high`) and mobile (`med` / `low`) profiles.
- **Zero NaN Bloom Blackouts:** Sample rendered canvas luminance on climax frames across all 36 champions; assert non-zero average luma and zero `NaN` pixel propagation.
- **Zero Resource Leaks (100-Cast Stress Test):** Fire 100 rapid casts in the harness, wait for aftermath completion, and assert `renderer.info.memory.geometries` and `renderer.info.memory.textures` return to exact baseline (`delta === 0`). Verify `ImpactPostPass` uniforms and pooled `PointLight` intensities return to `0.0`.
- **Theme Checklist Verification:** Confirm zero generic fantasy silhouettes and confirm all programmer-office world props, bug bestiary units, and champion gear remain clearly visible.

### 5.4 Repository Integration Gate

Before handing any Phase 1 or Phase 2 deliverable back:
1. Run `npm run check` (`node tools/check.mjs`) — validates ES module syntax across every tracked `.js` file and executes `server/tests/*`.
2. For rapid iteration on touched files only, run `node tools/check.mjs --changed`.
3. Confirm zero modifications to `src/entities/moba/`, `src/scenes/`, `server/`, or `shared/moba/`.
