# Environment Spec 01 — Lighting, IBL, Shadows & Atmospheric Depth

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Date:** 2026-12-08
- **Target Files:**
  - `src/three/world/lights.js`
  - `src/three/core/Renderer.js` (tone mapping, exposure, `RoomEnvironment` PMREM lifecycle)
  - `src/three/world/materials.js` (shared regional color-temperature tint uniforms)
- **Prerequisite:** [`00_MASTER_3D_ART_DIRECTION.md`](./00_MASTER_3D_ART_DIRECTION.md)

---

## 1. Current Baseline Diagnosis

Inspection of `src/three/world/lights.js` and `src/three/core/Renderer.js` reveals four lighting defects that flatten the 3D scene:
1. **No Image-Based Lighting (IBL):** `scene.environment` is `null`. Metallic surfaces (brushed aluminum stanchions, server racks, Golden Bug carapace, champion weapons) reflect pure black instead of crisp studio highlights.
2. **Uncalibrated Tone Mapping:** `Renderer.js` runs `HalfFloatType` `EffectComposer` + `OutputPass`, yet `gl.toneMapping` defaults to `THREE.NoToneMapping`. Without `ACESFilmicToneMapping`, bright key highlights clip harshly and midtones look chalky.
3. **Flat Green-Forest Ambient Fill:** `lights.js` uses `HemisphereLight(0xc2e2dc, 0x2b3d34, 1.48)` plus a separate `AmbientLight(0x4b6862, 0.52)` that washes out shadow contrast and biases the arena toward muddy forest green instead of crisp Cyber-Office lighting.
4. **Static Shadow Map Sizing & No Regional Color Grading:** `lights.js` initializes the shadow map to `1024` before quality overrides and applies uniform ambient color across Blue Startup Campus, Cooling-Channel River, and Red Legacy Wing.

---

## 2. Vendored `RoomEnvironment` IBL & Tone Mapping (`src/three/core/Renderer.js`)

### 2.1 Zero-Network Vendored IBL Setup
`RoomEnvironment` is already vendored at `src/three/vendor/addons/environments/RoomEnvironment.js` (accessible via the import map as `'three/addons/environments/RoomEnvironment.js'`).

Initialize IBL once during `createRenderer()`:
```js
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Renderer color pipeline calibration
gl.outputColorSpace = THREE.SRGBColorSpace;
gl.toneMapping = THREE.ACESFilmicToneMapping;
gl.toneMappingExposure = 1.06;

// Bake studio IBL once on GPU via PMREMGenerator (zero network fetches)
let pmremGenerator = null;
let envRT = null;
if (!IS_MOBILE || quality.level !== 'low') {
  pmremGenerator = new THREE.PMREMGenerator(gl);
  pmremGenerator.compileEquirectangularShader();
  const roomEnv = new RoomEnvironment();
  envRT = pmremGenerator.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.65; // r160 fallback: modulate mat.envMapIntensity in materials.js
}
```

**Three.js r160 Compatibility Note:** Verify whether `scene.environmentIntensity` is honored in vendored r160; if not supported on `Scene`, enforce calibrated `envMapIntensity` directly per material role inside `src/three/world/materials.js` (`0.45–1.15` per Section 3.2 of `00_MASTER_3D_ART_DIRECTION.md`).

### 2.2 Exposure & Bloom Synchronization
- **`gl.toneMapping = THREE.ACESFilmicToneMapping`** executes inside `OutputPass` (after `UnrealBloomPass` and before `ImpactPostPass`) when `composer` is active, and natively during `gl.render()` on `low` fallback.
- **`gl.toneMappingExposure = 1.06`** (desktop `high` / mobile `med`) and **`1.12`** (mobile `low` without IBL/composer) so dark matte floor tiles stay legible without washing out dark shadow troughs.
- **Selective Bloom Harmony:** With `ACESFilmicToneMapping` + `UnrealBloomPass(threshold: 1.06, radius: 0.28, strength: 0.32)`, standard lit PBR surfaces (albedo `<= 0.45` under key sun + IBL) stay safely below `0.95` linear radiance and NEVER bloom. Only `emissiveHot` and VFX cores outputting `1.4–3.0x` linear radiance cross `1.06`.
- **Clean Disposal:** Inside `Renderer.dispose()`, call `scene.environment = null`, `envRT?.dispose()`, and `pmremGenerator?.dispose()`.

---

## 3. Three-Layer Cyber-Office Lighting Rig (`src/three/world/lights.js`)

Remove the muddy `AmbientLight` entirely. Replace it with a sculpted 3-layer rig that produces crisp silhouette separation, directional readability, and grounded contact shadows at **zero extra dynamic `PointLight` cost**:

### 3.1 Layer 1 — Warm-Cool Split `HemisphereLight`
- **Sky Color:** `0xc8e4ff` (cool fluorescent office skylight / overhead server-bay bounce).
- **Ground Color:** `0x1c2530` (deep cool-charcoal floor bounce so undersides of overhangs and bugs retain rich dark value).
- **Intensity:** `0.85` when IBL is active (`high`/`med`), stepped up to `1.35` on `low` tier (where `scene.environment` is `null`) so low-end mobile never turns pitch black.

### 3.2 Layer 2 — Key Sun `DirectionalLight` with Tight Frustum Tracking
- **Color:** `0xfff1dc` (subtle warm studio key light creating warm-vs-cool contrast against the cool cyan hemisphere fill).
- **Intensity:** `2.45` (`high`/`med`), `2.20` (`low`).
- **Direction Offset:** `(-10.5, 19.0, 7.5)` relative to focus target `(x, 0, z)` — casts diagonal shadows toward the NE-SE away from the camera, carving bevel highlights onto south-facing wall edges and champion shoulders.
- **Shadow Map Calibration (`PCFShadowMap`):**
  - Desktop `high` (`shadow: 'medium'`): `2048 x 2048` (`SHADOW_SIZE.medium`), `radius: 2.5`.
  - Mobile `med` (`shadow: 'low'`): `1024 x 1024` (`SHADOW_SIZE.low`), `radius: 1.5`.
  - Mobile `low` (`shadow: 'off'`): `sun.castShadow = false` (`0` shadow pass cost).
  - **Bias Tuning:** `shadow.bias = -0.00035`, `shadow.normalBias = 0.028` (eliminates shadow acne on flat raised-floor tiles while preventing Peter-Panning on bug legs and server plinths).
  - **Tight Frustum Bounds:** `R = 16.5` (`left: -16.5, right: 16.5, top: 16.5, bottom: -16.5, near: 2.0, far: 54.0`). At `ZOOM_DEFAULT = 18` (`FOV = 32`), a `33 x 33` scene-unit frustum maximizes texel density (`~62 texels/unit` on `2048px`) across the entire active screen.
  - **Texel Snapping (Anti-Shimmer Lock):** Inside `lights.follow(x, z)`, quantize the shadow camera's target `(x, z)` to world-space shadow-texel increments (`step = (2 * R) / mapSize`) before updating `sun.position` and `sun.target.position`. This eliminates crawling pixel jitter on shadow edges during smooth camera panning.

### 3.3 Layer 3 — Atmospheric Depth Separation (`FogExp2` & Background Horizon)
- **Scene Background:** `0x0d151d` (deep cyber-slate midnight blue; replaces flat neutral `0x14161c`).
- **Fog:** `new THREE.FogExp2(0x0d151d, 0.0042)` on 5v5 (`0.0028` on compact Story floors).
- **Depth Curve Calibration:** At camera distance `18` (`ZOOM_DEFAULT`), `exp(-(18 * 0.0042)^2) = 0.994` — playable lanes, champions, and combat VFX suffer `< 1%` fog attenuation (zero washout!). Beyond the arena rim (`distance 35–95` into `outskirts.js`), attenuation rises smoothly to `15–45%`, pushing distant tech-campus towers and HVAC courtyards into cool atmospheric haze and creating unmistakable foreground / midground / background depth layering.

---

## 4. Zero-Cost Regional Color-Temperature Accents

Adding dynamic `PointLight`s for base lighting or river glow violates the strict `0` environment `PointLight` rule (all `3` pooled `PointLight`s are reserved exclusively for VFX climax beats). Instead, inject a lightweight analytical **Regional Ambient Tint** shared across `ground.js`, `walls.js`, and `materials.js` via `onBeforeCompile` (or vertex-baked attributes on static geometry):

### 4.1 Analytical Region Weights (5v5 Mode, `uTeamSplit = 1.0`)
Given world-space fragment coordinate `vWPos.xz` (`0..60`, river axis `s = (vWPos.z - vWPos.x) * 0.7071`, mid diagonal `m = vWPos.x + vWPos.z`):
- **Blue Startup Campus Weight (`wBlue`):** `smoothstep(24.0, 8.0, length(vWPos.xz - vec2(3.8, 56.2)))` -> cool cyan ambient lift `vec3(0.92, 1.04, 1.16)` + subtle cyan grazing rim bounce.
- **Red Legacy Wing Weight (`wRed`):** `smoothstep(24.0, 8.0, length(vWPos.xz - vec2(56.2, 3.8)))` -> warm amber-crimson ambient lift `vec3(1.14, 0.94, 0.92)` + subtle crimson grazing rim bounce.
- **Cooling-Channel River Weight (`wRiver`):** `1.0 - smoothstep(1.8, 7.5, abs(s))` -> teal-emerald upward bounce `vec3(0.90, 1.08, 1.08)` strongest on sunken embankments and lower wall faces (`smoothstep(1.2, -0.2, vWPos.y)`).
- **Dark Server-Room Jungle:** Residual weight `1.0 - max(wBlue, max(wRed, wRiver))` -> neutral-cool slate `vec3(0.96, 0.98, 1.02)` so jungle camps and champion abilities pop cleanly.

### 4.2 Shader Integration Rule
- Apply the regional multiplier softly (`mix(vec3(1.0), regionTint, 0.35)`) to indirect/diffuse lighting inside `#include <color_fragment>` or `#include <lights_fragment_end>`.
- Keep total cost under **6 ALU instructions** per fragment, **0** extra texture fetches, **0** extra draw calls, and **0** dynamic lights.
- On `low` (`lite`) quality, bake the same regional color weights into vertex colors during mesh build (`walls.js`, `outskirts.js`) and keep the ground fragment tint active (3 ALU instructions).

---

## 5. Quality Tier Matrix & API Contract

### 5.1 `makeLights(scene, { renderer, quality })` Contract
Preserve backwards compatibility with `src/three/world/index.js`:
- Returns `{ sun, hemi, follow(x, z), setQuality(settings), setBiome(world), dispose() }`.
- `follow(x, z)`: snaps `(x, z)` to current shadow texel grid, moves `sun` and `sun.target`, updates matrices with zero heap allocations.
- `setQuality(settings)`:
  - Updates `sun.castShadow` and `sun.shadow.mapSize` from `SHADOW_SIZE[settings.shadow]`.
  - Disposes and recreates `sun.shadow.map` only when `size` actually changes.
  - Adjusts `hemi.intensity` (`0.85` with IBL vs `1.35` when `settings.lite === true` and `scene.environment === null`).
- `dispose()`: removes `hemi`, `sun`, `sun.target` from `scene`, clears `scene.fog = null`, disposes `sun.shadow.map`.

### 5.2 Quality Degradation Verification
| Setting | Desktop (`high`) | Mobile (`med`) | Mobile (`low`) |
| --- | --- | --- | --- |
| `RoomEnvironment` PMREM IBL | Active (`envRT` baked once) | Active (`envRT` baked once) | Disabled (`scene.environment = null`, `hemi = 1.35`) |
| Tone Mapping | `ACESFilmicToneMapping` (`1.06`) | `ACESFilmicToneMapping` (`1.06`) | `ACESFilmicToneMapping` (`1.12`) |
| Directional Key Shadow Map | `2048 x 2048` `PCFShadowMap` (texel-snapped) | `1024 x 1024` `PCFShadowMap` (texel-snapped) | Off (`castShadow = false`) |
| Atmospheric `FogExp2` | Active (`0.0042`) | Active (`0.0042`) | Active (`0.0038`) |
| Dynamic Environment `PointLight`s | `0` | `0` | `0` |

---

## 6. QA Acceptance Gate

1. **Zero Network Fetches:** Confirm `RoomEnvironment` loads strictly from `src/three/vendor/addons/environments/RoomEnvironment.js` with zero external `.hdr` or `.exr` requests in browser Network tab.
2. **Shadow Stability:** Pan camera slowly across Mid lane at `ZOOM_DEFAULT = 18`; confirm tower and wall shadow edges exhibit zero texel crawling/shimmering.
3. **Bloom Selectivity:** Toggle `bloomPass.enabled` on/off while viewing Blue Base, Mid River, and Red Base with no active spells; confirm floor tiles, concrete embankments, and dark server chassis show **zero** bloom halo bleed.
4. **Clean Teardown:** Dispose and recreate renderer 3 times in practice harness; verify `gl.info.memory.textures` returns to baseline with zero leaked PMREM or shadow render targets.
