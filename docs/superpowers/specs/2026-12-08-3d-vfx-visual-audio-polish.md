# Bug Smash 3D Visual, VFX & Audio Polish — Technical Specification

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Date:** 2026-12-08
- **Status:** Draft Architecture Specification (Ready for Implementation)
- **Target Subsystems:** Three.js 3D Renderer (`src/three/`), Core WebAudio (`src/core/`), Match Announcer Parity (`server/rooms/TeamRoom.js`, `src/entities/moba/OfflineSim.js`)

---

## 1. Scope, Architectural Guardrails & Theme Lock

### 1.1 Purpose
This specification defines four modular visual, VFX, and audio polish pillars for the opt-in Three.js 3D renderer (`?renderer=3d` or `localStorage['bs.renderer'] === '3d'`) and shared WebAudio layer. Every pillar is calibrated against the current on-disk architecture (post-PR #42/#43/#44/#45/#46) so zero already-built systems are duplicated and zero Colyseus `TeamState` wire-schema changes are introduced.

### 1.2 Hard Engineering Constraints
- **Zero Build Step / Plain ES Modules:** Pure browser JavaScript ES modules (`.js`) targeting vendored Three.js r160 (`three` + `three/addons/`). Zero TypeScript, zero bundlers, zero external MP3/OGG/texture runtime fetches.
- **Zero Colyseus Schema Breaking Changes:** `server/game/moba/schema.js` (`TeamState`, `TeamChamp`, `TeamUnit`, `TeamStructure`, `TeamScore`) MUST remain wire-identical. Any new announcer metadata rides as optional additive keys on existing broadcast message payloads (`announce`).
- **Scene Graph Isolation (`src/three/core/Renderer.js`):**
  - `scene` holds lights, fog, and `world` (ground, river, bushes, props).
  - `opaqueGroup` (`opaque-root`) holds unit/champion/structure opaque bodies rendered in the WebGL2 DepthTexture pre-pass.
  - `vfxRootGroup` (`vfx-root`) holds `fx` router, structure overlays, and world-space VFX meshes (hidden during DepthTexture pre-pass to prevent feedback loops).
- **World Scale Contract:** `S = 0.01` (`6000 x 6000` sim px maps to `60.0 x 60.0` Three.js world units; sim `(x, y)` maps to world `(x * S, 0, y * S)`).
- **Zero Raw Emojis:** Strictly zero raw Unicode emoji characters in new/modified 3D HUD labels, banners, tooltips, QA overlays, or shader labels. Use crisp uppercase typography and existing SVG icon helpers (`hudIconHtml`, `statIconHtml`, `teamIconHtml`).
- **Programmer-Office & Bug-Smashing Theme Mandate (`.agents/rules/keep-bug-theme.md`):**
  - Fog of War reads as an unmonitored dark server-floor blueprint shroud punched open by allied terminals, minions, Firewalls, and CCTV wards.
  - River wakes disturb the sunken cyber-cooling data channel without washing out subsurface data-packet currents.
  - Recall channels a `git checkout -- base` terminal projection beam.
  - Champion deaths trigger `SEGFAULT` stack-frame voxel dissolves; bug deaths emit bug-ichor/spark splats; tower collapses shatter server racks with high-voltage arcs and persistent smoldering rack sparks; Production Core collapse stages a 5-beat datacenter meltdown.
  - Adaptive BGM and announcer stingers use procedural synthwave and office-PA audio design with zero generic fantasy tropes.

### 1.3 Verified Baseline — What Already Exists (Do Not Duplicate)
Inspected on disk prior to authoring this spec:
- **Ground & River (`src/three/world/ground.js`):** `stdMat` (`MeshStandardMaterial`, key `ground-std-v1`) and `liteMat` (`MeshLambertMaterial`, key `ground-lite-v1`) already compute `suv = clamp(vWPos.xz / max(uWorld, vec2(0.0001)), vec2(0.0), vec2(1.0))` and `gEdgeBlend`. `makeRiverWater` runs as 1 `ShaderMaterial` draw call (`river-water`) with 2-phase curl-flowmap advection, `uLow` fallback, and a `< 0.82` linear HDR ceiling.
- **Bush Champion Rustle (`src/three/world/bushes.js`):** Zero-allocation `uR[8]` `THREE.Vector4` uniform array updated from `world/index.js` via `bushFx.update(ctx, dt)`.
- **State-Transition VFX (`src/three/fx/router.js`):** Already implements off-screen culling (`VFX_CULL_DIST = 2050`), local-only post-FX/bloom/shake gating (`gatedImpactController`, `gatedBloomPulse`, `addShake`), damage/heal floating numbers, **level-up** celebration burst, and **respawn** burst inside `pollHp(dt)`. Does **NOT** yet implement recall channel VFX, champion/bug death VFX, or structure/core collapse cascades.
- **Structure Damage States (`src/three/units/structures.js`):** Already implements progressive charring (`<60%` HP), tower lean (`<30%`), HP-reactive LED bay, exhaust smoke plumes (`<50%`/`<25%`), chassis sparks (`<25%`), targeting lasers, invulnerable hex domes, and static dead rubble + 3 grey smoke puffs. Does **NOT** yet implement collapse explosions or ruined-rack electrical sparks.
- **End Screen Delay (`src/three/hud/endscreen.js`):** Already waits `1.8 s` after `state.phase === 'ended'` specifically to allow a Production Core explosion and camera pan before presenting the modal.
- **PR #45 Audio Overhaul (`src/core/AudioSynth.js`, `src/core/AudioManager.js`, `src/three/core/Renderer.js`):** Detailed audit in Section 5.1.

---

## 2. Pillar 1 — 3D Fog of War (64x64 Vision DataTexture)

### 2.1 Architectural Overview
Implement a client-side tactical Fog of War presentation system driven by a single `64 x 64` `THREE.DataTexture` (`16 KB` VRAM) sampled directly in the existing `ground.js` terrain and river shaders (**+0 draw calls**) and mirrored onto `hud/minimap.js`. Authoritative enemy hiding remains server-owned via Colyseus `StateView` (`TeamRoom.js` `canSee()`) and `OfflineSim.clientState`; this pillar provides crisp spatial vision feedback on the 3D floor and minimap without altering wire state or gameplay authority.

### 2.2 New Module: `src/three/world/vision.js`
Factory contract:
```js
createVisionGrid({ world, source, quality }) -> {
  texture,          // THREE.DataTexture (64x64 RGBAFormat, LinearFilter, ClampToEdgeWrapping)
  uniforms,         // { tVision, uVisionOn, uVisionDark, uVisionTint }
  minimapCanvas,    // Offscreen 64x64 HTMLCanvasElement (fog alpha mask for minimap.js)
  isEnabled(),      // boolean
  setOverride(val), // null (auto) | true (force on) | false (force off)
  setQuality(s),    // updates rebuild/upload cadence
  update(ctx, dt),  // stepped from world/index.js
  dispose(),
}
```

#### Texture Format & Layout
- **Resolution:** `GRID = 64` (`64 x 64 = 4096` cells). On the `6000 x 6000` 5v5 map, each texel spans `93.75` sim px (`0.9375` world units).
- **Format:** `THREE.RGBAFormat`, `THREE.UnsignedByteType`, `minFilter = THREE.LinearFilter`, `magFilter = THREE.LinearFilter`, `wrapS = wrapT = THREE.ClampToEdgeWrapping`, `generateMipmaps = false`, `flipY = false`, `colorSpace = THREE.NoColorSpace`.
  - **Why `RGBAFormat` (16 KB) over `RedFormat` (4 KB):** WebGL1/ANGLE compatibility without `UNPACK_ALIGNMENT` quirks, identical single texture fetch in GLSL, negligible PCIe upload (`16 KB * 10 Hz = 160 KB/s`), and packs auxiliary channels cleanly:
    - `R`: temporally smoothed live team vision `[0..255]` (`0` = shrouded, `255` = fully visible).
    - `G`: explored memory mask `[0..255]` (`0` = never seen, `255` = previously seen; enables slightly deeper tint on unexplored enemy jungle).
    - `B`: unrevealed bush mask `[0..255]` (`255` = cell lies inside a bush with no allied sight; `0` = open floor or ally-sighted bush).
    - `A`: `255`.
- **Fallback Dummy Texture:** When Fog of War is disabled (`uVisionOn === 0.0`), `tVision` stays bound to a valid `1x1` white `DataTexture([255, 255, 255, 255])` so shaders never sample null.

### 2.3 Authoritative Vision Sources & Brush Sight Rules
All radii align strictly with `shared/moba/rules.js`, `shared/moba/map.js`, and `server/rooms/TeamRoom.js` `canSee()`:

| Vision Source | Filter Condition | Sight Radius (Sim px) | World Units (`* S`) | Notes |
| --- | --- | --- | --- | --- |
| **Allied Champion** | `c.team === myTeam && !c.dead` | `1150` | `11.5` | Local player uses predicted `pred` position online when available to eliminate vision lag. |
| **Allied Lane Minion** | `u.team === myTeam && u.alive && (melee/ranged/siege)` | `650` | `6.5` | Keeps active lane fronts illuminated. |
| **Allied Tower** | `s.team === myTeam && s.alive && s.kind === 'tower'` | `850` | `8.5` | Covers `TOWER.range` (`600`) + perimeter warning margin; reveals bushes within `600` px. |
| **Allied Production Core** | `s.team === myTeam && s.alive && s.kind === 'core'` | `1050` | `10.5` | Covers `CORE.range` (`640`) + inner base deck. |
| **Allied Fountain Baseline** | `FOUNTAIN[myTeam]` (always active) | `900` | `9.0` | Mirrors `FOUNTAIN_RADIUS` (`520`) + spawn deck so base stays lit even when dead. |
| **Allied CCTV Ward** | `u.team === myTeam && u.alive && u.kind === 'ward'` | `WARD.sightRadius` (`750`) | `7.5` | Exact constant imported from `shared/moba/rules.js`. |
| **Allied Scout Drone / Pet** | `u.team === myTeam && u.alive && (u.drone \|\| u.kind === 'pet')` | `u.sightRadius \|\| 750` (drone) / `420` (pet) | `7.5` / `4.2` | Flying scout drones bypass bush occlusion (`TeamRoom.js:3987`). |

#### Static Bush Lookup & Sight Occlusion (Zero Per-Frame Geometry Checks)
1. **Startup Pre-bake (1x on world load):** Allocate `bushCellMap = new Uint8Array(4096)`. For each cell `(ix, iy)`, compute world center `cx = (ix + 0.5) / 64 * world.w`, `cy = (iy + 0.5) / 64 * world.h`, call `bushAt(cx, cy)` (`shared/moba/map.js`), and store `1-based bush index` (`0` if open floor). Cost: `< 0.4 ms` once at boot.
2. **Per-Rebuild Allied Bush Occupancy (`allyBushMask = new Uint8Array(BUSHES.length + 1)`):**
   - Mark bush `b` as sighted (`1`) if:
     - Any alive allied champion has `c.inBush === b.id` (matching `TeamRoom.js` `_bushOcc[team]`).
     - Any alive allied CCTV ward (`u.kind === 'ward'`) stands inside bush `b` (`bushAt(u.x, u.y) === b.id`).
     - Any alive allied `tower` (`<= 600` px) or `core` (`<= 640` px) or flying scout drone overlaps bush `b`.
3. **Disc Rasterization & Bush Cap:**
   - Clear `targetBuf.fill(0)` (zero-allocation typed array).
   - For each vision source `(sx, sy, R)`, iterate only its clamped cell bounding box `[minX..maxX] x [minY..maxY]`. Compute squared distance `d2` and apply soft outer feather over `[R - 140, R]` using `smoothstep`: `targetBuf[idx] = Math.max(targetBuf[idx], falloff)`.
   - Post-pass over bush cells (`bushCellIndices` precomputed sparse array of ~140 cells out of 4096): if `allyBushMask[bushId] === 0`, clamp `targetBuf[idx] = Math.min(targetBuf[idx], 0.16)` and mark `B` channel `255`. Thus unwarded, unoccupied bushes visibly darken as tactical ambush zones matching `TeamRoom.js` rules.

### 2.4 Temporal Smoothing & Quality Tier Cadence
To guarantee crisp, fluid vision edges with zero discrete grid stepping as champions walk:
- Maintain two `Float32Array(4096)` buffers: `targetBuf` (rebuilt at tier rebuild Hz) and `smoothBuf` (exponentially approaches `targetBuf` via `k = 1 - Math.exp(-dt * 9.5)`; snaps when `|target - smooth| < 0.004`).
- Upload `texture.needsUpdate = true` only when `maxDelta > 0.003` during the upload tick (zero GPU upload while stationary!).

| Quality Tier (`Quality.js`) | Grid Rebuild Rate | `DataTexture` Upload Rate | Temporal Smoothing | Ground Shader Path |
| --- | --- | --- | --- | --- |
| `high` (`lodMode: 'high'`) | **10 Hz** (`100 ms`) | **30 Hz** (`33 ms`) | Full exponential lerp (`tau = 105 ms`) | `stdMat`: FoW darken + subtle cool slate desaturation + emissive damp + outskirts tint |
| `med` (`lodMode: 'med'`) | **8 Hz** (`125 ms`) | **15 Hz** (`66 ms`) | Exponential lerp (`tau = 105 ms`) | `stdMat`: identical to `high` |
| `low` (`lite: true`) | **5 Hz** (`200 ms`) | **5 Hz** (`200 ms`) | Single-step lerp (`alpha = 0.55` per tick) | `liteMat`: 1 texture tap + linear multiply/tint (zero luma/desaturation ALU) |

### 2.5 Mode & Sandbox Toggle Contract
Fog of War automatically activates (`uVisionOn = 1.0`) ONLY when ALL hold:
1. `world.id === '5v5'` (automatically disabled in Story Mode floors and Practice Ground `world.id === 'practice'`).
2. `!(source.sim && source.sim.sandbox)` (disabled by default in sandbox practice so testing skills across the map is unobstructed).
3. `state.phase === 'playing'` (automatically transitions smoothly to `0.0` during `lobby`, `select`, `loading`, and `ended` so the full arena illuminates for the victory Core explosion pan!).
4. Local player has a valid team (`myTeam === 'blue' || myTeam === 'red'`; spectators default to `uVisionOn = 0.0`).

**Explicit Overrides:**
- URL query: `?fow=0` (force off), `?fow=1` (force on even in offline sandbox).
- QA Debug API: `window.__three.fxDebug.setFogOfWar(true | false | null)` and optional `FOG: ON/OFF` toggle button inside `src/three/practice.js` QA telemetry chip.

### 2.6 NaN-Safe Ground & River Shader Patch (`src/three/world/ground.js`)
Zero extra draw calls. Bump `customProgramCacheKey` to `'ground-std-v2'` and `'ground-lite-v2'`.

- **Added Uniforms (shared across `stdMat`, `liteMat`, and `makeRiverWater`):**
  - `tVision` (`sampler2D`), `uVisionOn` (`float`), `uVisionDark` (`float`, default `0.44`), `uVisionTint` (`vec3`, default `0x091622` linear).
- **GLSL Fragment Injection in `stdMat` (`#include <map_fragment>` after `diffuseColor.rgb = albedo;`):**
```glsl
vec4 vSample = texture2D(tVision, suv);
float vRaw = mix(1.0, clamp(vSample.r, 0.0, 1.0), clamp(uVisionOn, 0.0, 1.0));
float vExplored = mix(1.0, clamp(vSample.g, 0.0, 1.0), clamp(uVisionOn, 0.0, 1.0));
float gFow = mix(uVisionDark * mix(0.84, 1.0, vExplored), 1.0, smoothstep(0.06, 0.92, vRaw));
float vLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
vec3 shrouded = mix(diffuseColor.rgb, uVisionTint + vec3(vLuma * 0.42), 0.36);
// Subtle cool shroud blend on unseen outskirts as well
float outMask = mix(gFow, min(gFow, 0.72), gEdgeBlend * clamp(uVisionOn, 0.0, 1.0));
diffuseColor.rgb = mix(shrouded * outMask, diffuseColor.rgb, smoothstep(0.06, 0.92, vRaw));
```
- **GLSL Emissive Modulation in `stdMat` (`#include <emissivemap_fragment>`):**
```glsl
totalEmissiveRadiance += floorEmit * (1.0 - gEdgeBlend) * mix(0.24, 1.0, gFow);
```
- **GLSL Fragment Injection in `liteMat` (`low` tier — 1 tap, minimal ALU):**
```glsl
float vRaw = mix(1.0, clamp(texture2D(tVision, suv).r, 0.0, 1.0), clamp(uVisionOn, 0.0, 1.0));
float fow = mix(uVisionDark, 1.0, smoothstep(0.08, 0.90, vRaw));
diffuseColor.rgb = mix(uVisionTint * 0.65, diffuseColor.rgb, fow);
```
- **River Water Consistency (`makeRiverWater`):** Add `tVision`, `uVisionOn`, `uVisionDark`, `uWorld` to `makeRiverWater` uniforms. Sample `suv = clamp(vWPos.xz / max(uWorld, vec2(0.0001)), vec2(0.0), vec2(1.0))` and scale final `col *= mix(0.42, 1.0, fow)` before `gl_FragColor`, keeping unseen river channels coherently darkened beneath the fog.

### 2.7 Minimap Fog of War Synchronization (`src/three/hud/minimap.js`)
- `Renderer.js` passes `getVisionCanvas: () => mods.world?.getVisionCanvas?.() || null` into `createHud` -> `createMinimap`.
- `vision.js` maintains a `64 x 64` offscreen `minimapCanvas` (`ImageData` reused once, zero per-frame allocations) updated lazily only when `minimap.js` requests it and `visionDirty === true`:
  - Each pixel writes `(R=4, G=11, B=20, A=Math.round((1 - smoothBuf[i]) * 148))` (`0.58` max shroud opacity so lanes/walls on `bg` remain readable as a dark tactical blueprint!).
- In `minimap.js` `draw()`:
  - **Step 0 (before CCTV ward rings, structures, units, champions, frustum):** If `visionCanvas` is active, set `g.imageSmoothingEnabled = true` and `g.drawImage(visionCanvas, 0, 0, size, size)`.
  - Ward vision rings (Step 1) and structures/allies/visible enemies/frustum (Steps 2–9) draw crisply on top, visually punching luminous teal vision circles out of the minimap fog.

---

## 3. Pillar 2 — Interactive River Ripples & Footstep Wake

### 3.1 Uniform & Tracker Architecture (Reusing `bushes.js` `uR[8]` Pattern)
Zero extra draw calls. Runs completely inside the existing `river-water` `ShaderMaterial` in `src/three/world/ground.js`, driven by a zero-allocation `waterFx.update(ctx, dt)` controller invoked from `src/three/world/index.js`.

#### Uniform Contract on `makeRiverWater`
```js
const NR_WATER = 8;
const uR = Array.from({ length: NR_WATER }, () => new THREE.Vector4(0, 0, 0, 0));
// uR[i] = (worldX, worldZ, speedIntensity [0..1], entrySplashPulse [0..1])
const uRV = Array.from({ length: NR_WATER }, () => new THREE.Vector2(0, 0));
// uRV[i] = smoothed unit velocity heading (dirX, dirZ) in XZ plane
```
- Bound alongside existing `uTime`, `uLow`, `tFlowNoise`, `uCenter`, `uSunDir`, `tVision`, `uVisionOn`, `uWorld`.
- Total added fragment uniform vectors: `16` (trivial across all WebGL1/WebGL2 GPUs).

### 3.2 Zero-Allocation Waker Tracker (`waterFx.update(ctx, dt)`)
- **Strict Low-Tier Bypass:** Immediately `return` when `curLite === true` (`uLow > 0.5`) or `!is5v5(world)`. Zero CPU tracking, zero uniform updates, zero shader loop execution on `low` tier.
- **Eligible Entities & Priority Fill (max 8 slots):**
  1. **Priority 1 — Alive Champions (`st.champions`)**: Local champion uses predicted position `pred` when online.
  2. **Priority 2 — Alive Epic Bosses & River Units (`st.units` where `kind === 'deadline' || kind === 'golden' || kind === 'siege'`)**: Only fill remaining slots if `n < 8`.
- **River Inclusion Test (Exact Bed Alignment, Auto-Excludes Mid Crosswalk Bridge):**
  - Fast reject: `Math.abs(simX - simY) > 1250` (outside diagonal river band) -> not in river.
  - Exact water test: `terrainHeight(wx, wz, world) < -0.105` (since `WATER_Y = -0.09` and `terrainHeight` lifts to `0.0` across the Mid bridge via `midBridge`, champions crossing the dry Mid bridge NEVER trigger false water wakes!).
- **Velocity, Entry Splash & Shoreline Fade-Out:**
  - Reusable `track = new Map()` (`id -> { x, z, dirX, dirZ, spd, splash, inWater, stale }`).
  - On `dt > 0`:
    - `dx = wx - r.x`, `dz = wz - r.z`, `stepDist = Math.hypot(dx, dz)`.
    - **Entry / Dash Splash Impulse:** If `(!r.inWater && nowInWater)` OR `(nowInWater && stepDist > 1.15)` (dash/blink landing in coolant channel), set `r.splash = 1.0`. Otherwise decay `r.splash = Math.max(0, r.splash - dt * 1.65)`.
    - **Speed & Heading:** `rawSpd = nowInWater ? clamp01((stepDist / dt) / 4.2) : 0` (reference sprint speed `420` sim px/s = `4.2` world units/s). Smooth `r.spd += (rawSpd - r.spd) * Math.min(1, dt * 8.0)`. When `nowInWater && stepDist > 0.008`, smoothly slerp `(r.dirX, r.dirZ)` toward `(dx / stepDist, dz / stepDist)` at rate `Math.min(1, dt * 10.0)`.
    - **Idle Wading Pulse:** While standing still in water (`nowInWater && r.spd < 0.14`), hold floor `wSpeed = 0.14` so subtle concentric standing ripples continue around the champion's boots.
    - **Shoreline Memory:** After leaving the river, keep the slot alive until `r.spd < 0.015 && r.splash < 0.015` (~`0.55 s` decay) so wake trails dissipate smoothly rather than popping off at the bank.
  - Zero unused slots: `for (; n < 8; n++) if (uR[n].z !== 0 || uR[n].w !== 0) { uR[n].set(0, 0, 0, 0); uRV[n].set(0, 0); }`.

### 3.3 Procedural Concentric Ripple & Kelvin V-Wake Shader (`makeRiverWater`)
Executed strictly inside the `else` (`uLow < 0.5`) branch of `makeRiverWater` fragment shader, BEFORE normal calculation (`wNorm`) and foam compositing:

```glsl
float wakeFoam = 0.0;
vec2 wakeSlope = vec2(0.0);
for (int i = 0; i < 8; i++) {
  vec4 rw = uR[i];
  if (rw.z + rw.w < 0.01) continue;
  vec2 dVec = vWPos.xz - rw.xy;
  float d2 = dot(dVec, dVec);
  if (d2 > 6.25) continue; // 2.5u cutoff radius
  float d = sqrt(max(1e-5, d2));
  vec2 radDir = dVec / d;

  // 1. Concentric footstep & entry splash rings
  float ringPhase = d * 13.5 - uTime * 7.2;
  float ringEnv = exp(-d * 1.45) * smoothstep(0.08, 0.32, d);
  float ringAmp = max(rw.z * 0.48, rw.w * 0.92);
  float ringCrest = (0.5 + 0.5 * sin(ringPhase)) * ringEnv * ringAmp;
  wakeSlope += radDir * (cos(ringPhase) * ringEnv * ringAmp * 0.95);
  wakeFoam += ringCrest * 0.42;

  // 2. Trailing Kelvin V-wake chevrons when moving
  vec2 fwd = uRV[i];
  float fwdLen = length(fwd);
  if (rw.z > 0.18 && fwdLen > 0.5) {
    vec2 dir = fwd / max(1e-5, fwdLen);
    float back = dot(-dVec, dir);
    if (back > 0.04 && back < 2.25) {
      float lat = abs(dVec.x * (-dir.y) + dVec.y * dir.x);
      float wakeEdge = 0.20 + back * 0.40;
      float bandW = 0.13 + back * 0.08;
      float diff = (lat - wakeEdge) / max(0.05, bandW);
      float vArm = exp(-diff * diff);
      float axialEnv = smoothstep(0.04, 0.30, back) * (1.0 - smoothstep(1.25, 2.25, back));
      float vStrength = vArm * axialEnv * rw.z * (0.55 + 0.45 * ripple);
      wakeFoam += vStrength * 0.85;
      wakeSlope += radDir * (vStrength * 0.55);
    }
  }
}
wakeFoam = clamp(wakeFoam, 0.0, 1.0);
```
- **Normal Integration:** Add `wakeSlope` into the existing `wNorm` perturbation (`vec3((wave - hX) * 1.45 + wakeSlope.x, 1.0, (wave - hZ) * 1.45 + wakeSlope.y)`) so sunlight specular glints dance across concentric footstep rings and V-wake arms.
- **Foam Integration & HDR Cap:** Merge `wakeFoam` with existing shoreline foam tinted cool cyber-coolant cyan-white (`vec3(0.54, 0.84, 0.90)`), preserving the existing strict `col = min(col, vec3(0.82));` ceiling so ripples never blow out HDR bloom.

---

## 4. Pillar 3 — Missing Match-Event 3D VFX

All new match-event VFX mount on `vfxRootGroup`, reuse pre-allocated pools (`vfxPool`, `shapes.js`, `particles.js`, `structures.js` `b.smoke`), strictly respect `VFX_CULL_DIST` (except Production Core climax), and obey `maxActiveVfx` (`28` high / `16` med / `8` low) plus `reducedMotion`.

### 4.1 Recall (`B`) 4-Second Cyber-Terminal Channel (`src/three/fx/router.js`)
**Trigger & Duration Tracking (Zero Protocol Changes):**
- Poll `ch.recallUntil` across `st.champions` in `router.js` (`stepRecalls(dt)` using `source.srvNow()`).
- Maintain a bounded `recallMap = new Map()` (`max 10` entries, one per champion):
  - `{ active, startSrv, endSrv, lastX, lastZ, ringH, hexH, beamHandle, moteAcc, team }`.
  - When `ch.recallUntil > srvNow && !ch.dead` and `!entry.active`: start channel, compute `totalMs = Math.max(800, ch.recallUntil - srvNow)` (automatically supports standard `RECALL_MS = 4000`, `recall_opt = 2600`, and allied beacon short recall!).
  - Progress `p = clamp01(1 - (entry.endSrv - srvNow) / entry.totalMs)`.

**Theme & 3-Layer Visual Design (`git checkout -- base`):**
1. **Rotating Cyber-Terminal Base Ring (`shapes.js`, 0 extra draw calls):**
   - `ringH`: persistent `SH.RING` (`dur: 0`, `z: 0.09`, radius `1.35 -> 0.85` tightening with `p`), ally cyan `#0ac8b9` / visible enemy warning crimson `#ff5e5e`.
   - `hexH`: persistent `SH.HEX` (`dur: 0`, `z: 0.11`, counter-rotating at `rot += dt * (1.6 + 4.5 * p)`, radius `1.05 -> 0.65`).
2. **Ascending Code-Column Volumetric Beam (`vfxPool` `'beam'` slot, `high` & `med` only):**
   - Borrowed ONLY if `isNearCamSim(ch.x, ch.y)` AND `vfxPool` has free `'beam'` headroom (never starves active combat ults; falls back cleanly to `SH.RING` + rising particles on `low` or pool saturation).
   - Vertical cylinder (`geoKey: 'beam'`, anchored at `(ch.x * S, 0.05, ch.y * S)`): height stretches `1.8 -> 4.6`, radius tightens `0.78 -> 0.36`, scroll speed accelerates `2.4 -> 8.5`, `hdrBoost` ramps `1.0 -> 1.95` (peaks in final `0.45 s`).
3. **Spiraling Binary Data Motes (`particles.js`):**
   - Cadence accelerates from `0.11 s` (`p = 0`) to `0.035 s` (`p = 1`) via `parts.puff` rising along cylinder perimeter (`vy: 2.2 + 2.0 * p`), scaled by `particleScale`.
4. **Escalating Channel Audio Sync:**
   - Local player channel invokes `AudioManager.recallChannelUpdate(p)` (smoothly ramps a subtle rising terminal oscillator hum on `sfxGain`; see Section 5.3).
5. **Completion vs Cancel Resolution (when `ch.recallUntil === 0` or `ch.dead`):**
   - Release `ringH`, `hexH`, `beamHandle` immediately.
   - **Completed Teleport (`!ch.dead && (distMoved > 450 || prevProg >= 0.90)`):**
     - Departure origin `(lastX, lastZ)`: bright cyan `SH.FLASH` (`sx: 1.5, dur: 0.32`) + imploding `SH.RING` (`sx: 1.4`) + upward streak burst (`14` scaled particles).
     - Arrival spot `(ch.x, ch.y)` (fountain or beacon): `teleport(ch.x, ch.y, 0x0ac8b9)` + vertical arrival flash + local-only `gatedBloomPulse(0.46, 0.16)` (skipped on `reducedMotion`).
   - **Cancelled / Interrupted (`ch.dead || distMoved <= 450`):**
     - Outward amber-crimson shatter (`6–10` `SH_SHARD` / `parts.puff` fragments in `0xff6b35`, radial speed `3.2`, `dur: 0.35s`) + brief cracked red hex flash (`0.22 s`) + local-only `AudioManager.recallCancel()` descending power-down chirp.

### 4.2 Champion & Bug Death VFX (`src/three/fx/router.js`)
Clearly differentiated from the existing cyan/gold respawn burst (`router.js:840-848`) and level-up gold rays (`router.js:828-837`).

#### Champion Death — `SEGFAULT / Stack-Frame Dissolve`
- **Trigger:** `pollHp` detects `prevDead === false && curDead === true` on `st.champions` (culled when `!isLocal && !isNearCamSim(e.x, e.y)`).
- **Layers (zero extra draw calls; reuses `vfxPool` `'box'` bank + `shapes.js` + `particles.js`):**
  1. **Core Fault Flash + Shock Ring:** `SH.FLASH` (`0xffffff`, `sx: 1.15`, `dur: 0.22`) + `SH.RING` (crimson `0xff3b52` or killer team color, `sx: 1.9`, `dur: 0.45`).
  2. **Pixel/Voxel Stack-Frame Dissolve:** `vfxPool` `burstInstanced('box', ...)` from `(e.x * S, 0.85, e.y * S)`:
     - Count: `14` (`high`), `8` (`med`), `4` (`low`).
     - Velocity: radial outward `1.8..3.8` + upward `2.2..4.4`, `gravity: 7.5`, `drag: 2.1`, `floorClamp: true`, `life: 0.68 s`.
     - Palette: champion primary color (`CHAMPIONS[e.champ].color`) -> dark charcoal crash soot (`#1a2030`), `hdr: 1.4`.
  3. **Upward Digital Static & Crash-Dump Scorch:** `scaleCount(14, 4)` `parts.puff` rising shards + ground `SH.HEX` / `SH.BLOT` (`0x2b1a2e`, `sx: 1.35`, `dur: 0.65`, `alpha: 0.72`).
  4. **Screen Feedback Hygiene:** Local death already triggers `units/index.js` trauma (`0.44`) + hitstop (`52 ms`) and `Renderer.js` grayscale filter — `router.js` MUST NOT stack duplicate screen shake.

#### Bug, Minion, Camp & Epic Death — `Bug-Splat Burst`
- **Trigger:** Track `unitAliveSeen` (`Map<id, { x, y, kind, team }>`) inside `pollHp(dt)` at `10 Hz`. Trigger when `u.alive === false` (while lingering `UNIT_REMOVE_MS = 600 ms`) OR an ID vanishes from `st.units` while `isNearCamSim(prev.x, prev.y)`. Skip `kind === 'pet' || kind === 'obj' || kind === 'ward'`.
- **Budget Discipline:** Regular minions/bugs MUST NOT consume `vfxPool` slots so `maxActiveVfx` stays 100% available for champions and objectives.
- **Tiered Visuals:**
  - **Lane Minions & Small/Medium Bugs (`melee`, `ranged`, `small`, `medium`, bestiary `bug*`):**
    - `1` `SH.BLOT` ground splat (`sx: 0.78`, `dur: 0.45`, color: neon bug-ichor `#5fe36a` for neutral/bestiary bugs, `#39c2ff`/`#ff5a6e` coolant-oil for blue/red robots).
    - `scaleCount(6, 2)` `parts.puff` radial droplets (`speed: 2.0`, `grav: -6`, `life: 0.34 s`).
  - **Siege Printer Tank & Big Mainframe (`siege`, `big`):**
    - `SH.RING` (`sx: 1.45`, `dur: 0.38`) + `SH.BLOT` (`sx: 1.15`, `dur: 0.52`) + `scaleCount(12, 4)` spark/ichor droplets + `SH.RAYS` (`0xffb347` for siege / `0xb084ff` for Mainframe).
  - **CEO's Golden Bug (`golden`):**
    - `vfxPool` `burstInstanced('glint')` (`20` high / `10` med / `4` low gilded coins & sparks, `0xffd23f -> 0xffffff`, `hdr: 1.8`) + `SH.RING` (`sx: 2.6`) + `SH.RAYS` (`sx: 2.2`, `0xffd23f`) + transient `PointLight` (`peak: 14, dur: 0.38 s`).
  - **THE DEADLINE Epic Boss (`deadline`):**
    - `vfxPool` `burstInstanced('shard')` (`24` high / `12` med / `4` low crimson clockwork shards, `0xff2e4c -> 0xff8c42`, `hdr: 2.0`) + dual `SH.RING` (`sx: 3.4, 2.2`, `0xff2e4c`) + transient `PointLight` (`peak: 18, dur: 0.45 s`) + subtle local trauma `0.10` if within `1400` sim px and `!reducedMotion`.

### 4.3 Structure Collapse & Production Core Destruction (`router.js`, `structures.js`, `Camera.js`, `Renderer.js`)

#### A. Server-Rack Tower Explosion (`s.kind === 'tower'`, `alive: true -> false`)
- **Trigger:** Track `structAliveSeen` (`Map<id, boolean>`) in `router.js` (only 20 structures total).
- **Choreography (culled if `!isNearCamSim(s.x, s.y, 2600)`):**
  - **Beat 1 (`0.00–0.12 s`, Rack Overload):** White-hot `SH.FLASH` at rack top (`y = 2.6`, `sx: 1.8`) + `1–2` pooled `vfxPool.borrowLightning` fractal cyan/amber electrical arcs (`0x39e8ff` / `0xffc842`) snapping from rack crown `(x, 2.8, z)` to floor perimeter (`high` & `med` only).
  - **Beat 2 (`0.12–0.65 s`, Chassis Shatter):**
    - Dual ground shockwaves (`SH.RING` `sx: 2.8` team color + `0.07 s` delayed `sx: 2.0` fiery amber `0xff8c32`).
    - `vfxPool` `burstInstanced('debris')` (`18` high / `10` med / `4` low dark server chassis slabs + glowing copper heatsinks, `gravity: 10.5`, `floorClamp: true`, `life: 0.95 s`).
    - `parts.burst(wx, 1.4, wz, 0xff9e3d, 22, 4.2, 0.16, 0.65)` + transient `PointLight(wx, 2.2, wz, 0xff8c32, 18, 0.45)`.
    - Local camera trauma `0.18` if local champion within `1400` sim px and `!reducedMotion`.
- **Persistent Ruined-Rack Smoldering Sparks (`src/three/units/structures.js`):**
  - In `syncStructures` `if (dead)` branch (lines `457–462`), alongside existing `emitSmokePlume`, add `emitRuinedArcSpark(b, x, z, t, seed, isCore)` reusing the existing `b.smoke` instanced batch (**+0 draw calls**, skipped on `isLite || !nearCam`):
    - Deterministic intermittent short-circuit bursts (`Math.sin(t * 2.3 + seed * 3.1) > 0.88`): emits 2 crisp flickering cyan/amber arc sparks (`0x72f6ff` / `0xffb833`, scale `0.18..0.34`) jumping `0.25..0.85` world units above the ruined rubble base.

#### B. Production Core Multi-Beat Cascade Explosion & Victory Camera Pan
- **Trigger:** `s.kind === 'core'` transitions `alive: true -> false` (or `st.phase === 'ended' && st.winReason !== 'rollback'`). **Bypasses `VFX_CULL_DIST`** because the camera pans directly onto the dying Core.
- **Victory Slow-Pan Camera Focus (`src/three/core/Camera.js` + `Renderer.js`):**
  - Extend `createCamera` with:
    - `focusEvent(simX, simY, { zoom = 14.5, dur = 3.0 } = {})`: locks user edge-pan/follow overrides for `dur` seconds; smoothly eases `target` toward `(simX * S, 0, simY * S)` via `approach(dt, 3.2)` and smoothly eases `zoomGoal` toward `14.5` via the existing critically damped zoom spring.
    - `clearFocusEvent()`: restores normal camera behavior (called on match reset / play again / dispose).
  - **`reducedMotion` Contract:** When `reducedMotion === true`, `focusEvent` snaps `target` immediately to `(simX * S, 0, simY * S)` on the first frame, keeps current `zoomGoal` unchanged, and disables camera trauma, FOV punch, and post-FX impact distortion.
- **5-Beat Core Cascade Choreography (`dur = 2.2 s`, aligned with `endscreen.js` `1.8 s` open delay):**

| Beat | Window | Visual & Camera Action | Low Tier Fallback |
| --- | --- | --- | --- |
| **1. Critical Overload** | `0.00–0.40 s` | 3 staggered reactor flashes (`0.00, 0.14, 0.28 s`) + 3 fractal `lightning` arcs arcing across Core plinth; camera pan initiates. | Staggered `SH.FLASH` + `parts.burst` sparks (no lightning strips). |
| **2. Implosion Hold** | `0.40–0.56 s` | `vfxPool` `swarmInstanced('glint', { mode: 'suction' })` pulling reactor energy inward to `(x, 2.4, z)` for `160 ms` contrast hold. | Contracting `SH.RING` (`1.8 -> 0.4`). |
| **3. Main Detonation Climax** | `0.56–0.85 s` | Expanding `dome` shockwave shell + triple concentric `SH.RING` (`sx: 4.8, 3.4, 2.2`, winner accent + `#ffd23f`) + `burstInstanced('debris')` (`28` high / `14` med) + `burstInstanced('shard')` (`20` high / `10` med) + `PointLight(peak: 28, dur: 0.6 s)` + `bloomPulse(0.60, 0.36)` + `impactController.trigger({ shockwave: 0.65, chroma: 0.35 })` + `cam.addTrauma(0.55)` + `cam.pulseFov(2.4, 0.35)` (all screen/camera FX gated off by `reducedMotion`). | Triple `SH.RING` + `SH.FLASH` + `8` debris boxes + `parts.burst`. |
| **4. Chain Server Ruptures** | `0.85–1.55 s` | 3 radial sub-explosions at `r = 1.6 u` (`0.90, 1.15, 1.40 s`) around plinth ejecting amber sparks and broken chassis plates. | 3 compact `SH.FLASH` + `parts.puff` pops. |
| **5. Cooling Aftermath** | `1.55–2.20 s` | Dissolving reactor haze fading cleanly into `structures.js` smoldering Core rubble as `endscreen.js` fades in at `1.80 s`. | `structures.js` rubble mesh visible immediately. |

### 4.4 Global Atmosphere Shifts (`src/three/world/lights.js`, +0 Draw Calls)
Extend `makeLights(scene, opts)` with `setAtmosphere(mode, dt, t, reducedMotion)` called every frame from `world/index.js` `update(ctx)` using pre-allocated scratch `THREE.Color` instances (**zero per-frame heap allocations, zero extra draw calls**).

#### Mode Priority Derivation (`world/index.js`)
1. `'crunch'` when `st.phase === 'playing' && st.startedAt > 0 && (ctx.srvNow - st.startedAt) >= CRUNCH_MS` (`30 min` imported from `shared/moba/rules.js`).
2. `'deadline_blue'` when `st.buffBlue === 'deadline' && ctx.srvNow < st.buffBlueUntil`.
3. `'deadline_red'` when `st.buffRed === 'deadline' && ctx.srvNow < st.buffRedUntil`.
4. `'normal'` otherwise (including lobby, select, ended, Story/Practice modes).

#### Target Color Temperature & Intensity Presets (Smooth Lerp `k = 1 - Math.exp(-dt * 1.4)`)

| State | `fog` & `scene.background` | `fog.density` Mul | `sun.color` | `hemi.color` | `rim.color` & Intensity Pulse (`!isLite`) | Ambient Motes `uTint` (`high` only) |
| --- | --- | --- | --- | --- | --- | --- |
| `normal` | `0x0d151d` | `1.00x` | `0xfff1dc` | `0xc8e4ff` | `0x7ec8f2`, flat `0.55` | `vec3(1.00, 1.00, 1.00)` |
| `deadline_blue` | `0x0b1c2c` | `1.08x` | `0xe6f5ff` | `0xb6e4ff` | `0x39c8ff`, `0.58 + 0.14 * sin(t * 2.2)` | `vec3(0.85, 1.08, 1.15)` |
| `deadline_red` | `0x1c1118` | `1.08x` | `0xffe2cc` | `0xd4c8e8` | `0xff5268`, `0.58 + 0.14 * sin(t * 2.2)` | `vec3(1.15, 0.85, 0.88)` |
| `crunch` | `0x1c1215` | `1.14x` | `0xffd4ad` | `0xc4bce8` | `0xff6842`, `0.66 + 0.16 * (0.5 + 0.5 * sin(t * 3.0))` | `vec3(1.18, 0.84, 0.72)` |

- **Readability & Accessibility Guardrails:**
  - All shifts are deliberately restrained (`<= 30%` chromatic deviation from neutral) so champion silhouettes, skill telegraphs, and team colors stay 100% readable.
  - When `reducedMotion === true`, sinusoidal rim pulses lock to their steady midpoint (`0.60` for deadline, `0.70` for crunch).
  - On `low` (`isLite`), `rim` and `motes` remain hidden (`0` extra cost), while `fog.color`, `scene.background`, `sun.color`, and `hemi.color` still smoothly shift for free.
  - Motes `uTint` output remains strictly `< 0.85` linear luminance (zero unintended HDR bloom).

---

## 5. Pillar 4 — Audio Layer Upgrade (Building on PR #45)

### 5.1 Explicit PR #45 Capability Audit vs Remaining Gaps

| Capability Area | Already Implemented in PR #45 (`7a7410e`) | Exact Remaining Gaps Addressed by This Spec |
| --- | --- | --- |
| **Core Synth Engine (`AudioSynth.js`)** | Lazy `AudioContext`, `masterGain`, `DynamicsCompressorNode`, cached 2s white + Paul Kellet pink noise buffers, 12 procedural primitives (`tone`, `sweep`, `noiseBurst`, `whoosh`, `slash`, `heavySlam`, `zap`, `beam`, `liquid`, `digital`, `trapSnap`, `ultHorn`). | Single flat `masterGain` bus (no SFX / Music / Announcer split); `applyGain()` writes `.gain.value` directly (causing click/pop artifacts); no `document.visibilitychange` suspend/resume; no announcer ducking envelope. |
| **Spatial Culling & Stereo Panning** | `connectOut()` creates `StereoPannerNode` (`[-0.85, +0.85]`) + spatial `GainNode` and skips `gain <= 0.01`. `Renderer.js` computes `spatialAt(x, y, isLocal)` with `AUDIO_CULL_DIST = 1850` and wires it to `atk` and `fx`. | **Bug 1:** `Renderer.js:549` checks `spatialAt` for non-local `teamDeath` but omits the `spatial` argument on `AudioManager.teamDeath(false)`. **Bug 2:** `Renderer.js:562` omits `spatial` on `towerDown`. **Bug 3:** `spatialAt` forces `pan: 0` for `isLocal` even when free-camera is panned away, and ignores true perspective NDC X projection. |
| **Champion & Combat SFX (`AudioManager.js`)** | All 36 champions mapped across 11 `CHAMP_FAMILY` families; `champAttack`, `champSkill`, 6 summoner spells, `levelUp`, `recallStart`, `recallDone`, `shopBuy`, `shopSell`, `ping`, `trapTrigger`, `portalWarp`. | Missing continuous escalating recall channel hum + `recallCancel` shatter audio; missing distinct multi-kill / objective announcer stingers. |
| **Adaptive Background Music** | **None.** Zero BGM engine exists. | Need procedural WebAudio **Adaptive BGM** (`src/core/AudioMusic.js`) with 3 intensity states (`laning` -> `skirmish` -> `teamfight`/`crunch`), dead muffled lowpass, zero external assets, and tab-hide auto-suspend. |
| **Announcer & Multi-Kill Cues** | `Renderer.js:733` routes EVERY `announce` event to generic `combo(2)` (`big`) or `uiClick()` (non-big). Server/OfflineSim emit `FIRST BLOOD`, `STREAKS`, `SHUTDOWN`, `THE DEADLINE`, `Golden Bug`, `tower`, `CRUNCH TIME` without structured `cue` tags and without `Double`/`Triple`/`Quadra`/`Penta`/`Ace` tracking. | Add zero-schema-change multi-kill & Ace tracking (`TeamRoom.js` + `OfflineSim.js`), additive `cue` field on `announce`, priority-queued `AudioManager.announcer(cue, opts)` on `announcerGain`, and lockstep HUD banner sync. |
| **Persistence & Settings UI** | `SaveManager.js` stores single `settings.volume` + `muted`. `panels.js`, `extras.js`, `SettingsPanel.js` expose single Volume slider + Mute toggle. | Add additive `sfxVolume`, `musicVolume`, `announcerVolume` keys (defaulting smoothly to `1.0`, `0.55`, `0.90`) in `SaveManager.js` with backwards-compatible sliders in 3D Settings & Pause modals. |

### 5.2 Multi-Bus Mixer Graph & Click-Free `AudioParam` Ramping (`src/core/AudioSynth.js`)

#### WebAudio Routing Topology
```text
 [SFX Voices + StereoPanner]       --> sfxGain       --+
 [Adaptive BGM Stems + Lowpass]    --> musicGain     --+--> masterGain --> DynamicsCompressorNode --> destination
 [Announcer Stingers + PA Filter]  --> announcerGain --+
```

- **Bus Definitions & Defaults (`SaveManager.settings` additive keys):**
  - `volume` (Master, existing key — never rename): default `0.80` (`[0..1]`).
  - `sfxVolume` (new additive key): default `1.00` (`[0..1]`).
  - `musicVolume` (new additive key): default `0.55` (`[0..1]`).
  - `announcerVolume` (new additive key): default `0.90` (`[0..1]`).
- **Click-Free Gain Ramping (`rampGain(param, target, tcSec = 0.018)`):**
  - Replace every direct `.gain.value = ...` write with:
    ```js
    const now = c.currentTime;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(Math.max(0.0001, target), now, tcSec);
    ```
  - Mute transitions ramp `masterGain` to `0.0001` over `tau = 0.015 s` (zero DC pop on `M` toggle or slider drag); true `0` set after `80 ms` if still muted.
- **Announcer Sidechain Ducking (`AudioSynth.duckMusic(depth = 0.48, holdMs = 900)`):**
  - Smoothly ducks `musicGain` to `musicVolume * depth` (`tau = 0.04 s`) during high-priority announcer cues (`first_blood`, `triple`, `quadra`, `penta`, `ace`, `deadline`, `crunch`), then recovers smoothly (`tau = 0.28 s`) after `holdMs`.
- **Bus Selection in `connectOut(c, node, spatial, bus = 'sfx')`:**
  - Accepts `'sfx' | 'music' | 'announcer'` (or an explicit `AudioNode` for backwards compatibility with any existing callers), defaulting to `sfxGain` so all existing PR #45 SFX route to `sfxGain` automatically.
- **Tab-Hide / Background Suspend Hygiene (`AudioSynth.js`):**
  - Register a single `document.addEventListener('visibilitychange', ...)` and `window.addEventListener('pagehide', ...)` listener once on `getCtx()` creation:
    - When `document.hidden === true`: ramp `masterGain` down (`tau = 0.015 s`), pause `AudioMusic` scheduler, and invoke `ctx.suspend()` after `45 ms` (guarded so a rapid tab-return cancels the suspend).
    - When `document.hidden === false`: if `!muted`, invoke `ctx.resume()`, ramp `masterGain` back up (`tau = 0.025 s`), and resume `AudioMusic` scheduler if a match is active.

### 5.3 True 3D/Viewport `StereoPannerNode` Completion (`src/three/core/Renderer.js`)
1. **Perspective NDC Panning in `spatialAt(x, y, isLocal)`:**
   - Project `(x, y)` through existing `project(x, y)` (zero-allocation scratch `_audProj`):
     - `pan = clamp(((px / sz.w) * 2 - 1) * 0.82, -0.82, 0.82)`.
     - Distance `d = Math.hypot(x - camCx, y - camCy)`.
     - If `isLocal`: `gain = 1.0`, `pan = Math.abs(pan) < 0.12 ? 0 : pan * 0.5` (centered when camera tracks player, gently panned if free-camera peeks away).
     - If `!isLocal`: cull when `d > AUDIO_CULL_DIST` (`1850` sim px); `t = 1 - d / AUDIO_CULL_DIST`; `gain = 0.14 + 0.62 * t * t`.
2. **Fix PR #45 Dropped Spatial Arguments in `Renderer.js`:**
   - Line 548 (`teamDeath`): capture `const sp = spatialAt(c.x, c.y, false); if (sp) AudioManager.teamDeath?.(false, sp);`.
   - Line 562 (`towerDown`): split into (a) spatialized tower collapse boom (`AudioManager.structureCollapse?.(s.kind === 'core', sp)` on `sfxGain` when `sp` audible or `s.kind === 'core'`) AND (b) global announcer cue (`AudioManager.announcer?.('tower_down', { ours: !!(me && s.team === me.team) })` on `announcerGain`).
   - Recall channel loop hooks in `syncStateAudio`: call `AudioManager.recallChannelUpdate?.(prog)` while local champion recalls, and `AudioManager.recallCancel?.()` when recall ends early without arriving near fountain/beacon.

### 5.4 Procedural WebAudio Adaptive BGM (`src/core/AudioMusic.js` — NEW)
Zero external audio files; 100% procedural WebAudio synthesis routing through `AudioSynth.getBus('music')` -> `BiquadFilterNode` (master BGM mood filter) -> `musicGain`.

#### Adaptive State Machine & Transitions

| BGM State | Activation Conditions (Evaluated at 2 Hz in `Renderer.js`) | Tempo & Musical Palette (D Minor Dorian Cyber-Office) | Active Synth Stems | Max Concurrent Oscillators |
| --- | --- | --- | --- | --- |
| `idle` / `lobby` | `phase` in `lobby`, `room`, `select`, `loading` (or 3D menu) | `96 BPM`, warm lowpass pad (`600 Hz`), soft periodic Rhodes-like chord shimmer | Pad (2 detuned triangles) | `2` |
| `laning` | `phase === 'playing'`, calm farm/roam (`> 6 s` since local combat, `< 2` nearby enemies) | `108 BPM`, chill focus synthwave: warm pad + muted 8th-note bass pulse + subtle mechanical keyboard/hi-hat tick | Pad + Bass + Light Hat | `3` |
| `skirmish` | Local player dealt/took champion damage within `6 s` OR `>= 2` enemy champions within `1400` sim px | `108 BPM` (tempo-locked for seamless vertical stem layering!), brighter filter (`1450 Hz`), punchy syncopated synth bass + tight kick/snare groove | Pad + Active Bass + Kick/Hat | `4` |
| `teamfight` | `>= 4` total champions fighting within `1500` sim px OR epic boss engaged nearby OR `THE DEADLINE` buff active OR `CRUNCH_MS` active | `108 BPM` (`116 BPM` smoothly stepped during `CRUNCH_MS`), full filter (`2800 Hz`), driving arpeggiated cyber-lead ostinato + urgent octave sub-pulse + full electronic kit | Pad + Sub/Bass + Arp Lead + Drums | `5` |
| `dead` (Modifier) | `me.dead === true && phase === 'playing'` | Applies `420 Hz` lowpass muffler + `-4 dB` attenuation to current match state; opens smoothly on respawn (`tau = 0.45 s`). | Modifier only (`+0` osc) | `0` |
| `ended` | `phase === 'ended'` | Smooth `350 ms` exponential fade-out to silence so `victory()` / `failure()` fanfare plays cleanly unmasked. | Stopped | `0` |

#### Vertical Stem Layering & CPU Budget Guardrails
- **Lookahead Step Scheduler:** Single `setInterval(..., 40)` (only active while playing and `!document.hidden` and `musicVolume > 0.01` and `!muted`), scheduling `16th`-note steps `120 ms` ahead onto `ctx.currentTime` for rock-solid sample-accurate rhythm immune to frame-rate jitter.
- **Zero Per-Note Buffer Allocations:** Snare and hi-hat drums borrow `AudioSynth`'s pre-allocated `whiteBuf` / `pinkBuf`.
- **Seamless Stem Crossfade:** Each stem (`padGain`, `bassGain`, `drumGain`, `leadGain`) crossfades independently via `setTargetAtTime(target, now, 0.75)` — zero jarring track restarts when skirmishes escalate into teamfights!
- **Auto-Disable Guard:** Immediately halts scheduler (`clearInterval`) on `dispose()`, `setMuted(true)`, `musicVolume <= 0.005`, or `document.hidden === true`.

### 5.5 Multi-Kill & Objective Announcer Cues (`AudioManager.js`, `TeamRoom.js`, `OfflineSim.js`, `hud/feed.js`)

#### A. Server & Offline Multi-Kill / Ace Parity (Zero Schema Changes)
In `server/rooms/TeamRoom.js` (`_onChampDeath`) and `src/entities/moba/OfflineSim.js` (`_kill`):
- **Multi-Kill Window:** Track transient per-champion fields `killer._multiCount` and `killer._multiUntil`:
  - Kills `2`, `3`, `4`: chain window = `10000 ms` (`10 s`).
  - Kill `4 -> 5` (`PENTA`): chain window = `30000 ms` (`30 s`) while at least one enemy remains alive or dead from the same fight.
  - Emit additive `announce` payload with structured `cue` field:
    - `2`: `{ cue: 'double', title: 'DOUBLE KILL', sub: '${killer.name} — 2x Hotfix', color, team: killer.team }`
    - `3`: `{ cue: 'triple', title: 'TRIPLE KILL', sub: '${killer.name} — Sprint Hat-Trick', color, team: killer.team }`
    - `4`: `{ cue: 'quadra', title: 'QUADRA KILL', sub: '${killer.name} — 4x Production Deploy', color, team: killer.team, big: true }`
    - `5`: `{ cue: 'penta', title: 'PENTA KILL', sub: '${killer.name} — FULL REPO WIPE', color, team: killer.team, big: true }`
- **Ace Detection:** Immediately after setting `v.dead = true`, check if every champion on `v.team` is currently `dead === true` (with team size `>= 2`). If so, emit `{ cue: 'ace', title: 'ACE', sub: '${otherTeam} cleared the whole team — push now!', color, team: otherTeam, big: true }`.
- **Additive `cue` Tags on Existing Announcements:** Tag existing `announce` calls in `TeamRoom.js` and `OfflineSim.js` with `cue: 'first_blood' | 'shutdown' | 'streak' | 'deadline' | 'golden' | 'tower_down' | 'tower_respawn' | 'crunch' | 'match_end'` (fully backwards-compatible with 2D Phaser client).

#### B. Synthesized Announcer Cue Library (`AudioManager.announcer(cue, opts)`)
All cues route exclusively to `announcerGain`, trigger `AudioSynth.duckMusic()`, and obey a small anti-overlap priority queue (`maxLen = 3`, minimum gap `650 ms`, priority: `penta > ace > quadra > triple > first_blood > deadline > crunch > shutdown > double > golden > tower_down`):

| Cue ID | Dev/Office Banner Copy (Zero Emojis) | Synthesized Stinger Recipe (`AudioSynth` on `announcerGain`) | Duck Depth / Hold |
| --- | --- | --- | --- |
| `first_blood` | `FIRST BLOOD` | Crisp office PA chime lead-in -> minor-to-fifth brassy sawtooth stab (`293.7 -> 440 Hz`) + sub-drop (`130 -> 45 Hz`). | `0.45` / `900 ms` |
| `double` | `DOUBLE KILL` | Ascending bright 2-note triangle/sine fifth (`587.3 -> 880 Hz`) + tight air whoosh. | `0.65` / `550 ms` |
| `triple` | `TRIPLE KILL` | 3-step heroic triad (`523.3 -> 659.3 -> 784 Hz`) + shimmer harmonic overtone (`1568 Hz`). | `0.55` / `750 ms` |
| `quadra` | `QUADRA KILL` | 4-step escalating synth-brass fanfare (`523.3 -> 659.3 -> 784 -> 1046.5 Hz`) + sub-swell (`80 -> 130 Hz`). | `0.48` / `950 ms` |
| `penta` | `PENTA KILL — FULL REPO WIPE` | 5-step triumphant power arpeggio + wide octave brass chord (`261.6 + 523.3 + 784 + 1046.5 + 1568 Hz`) + sparkling noise-shimmer tail (`1.4 s`). | `0.38` / `1400 ms` |
| `shutdown` | `SHUTDOWN` | Metallic power-down pitch drop (`980 -> 210 Hz`) followed by bright 2-note gold bounty chime (`1318 -> 1760 Hz`). | `0.60` / `650 ms` |
| `ace` | `ACE` | Dual-tone office PA resonance (`784 + 1174.7 Hz`) resolving into allied major victory chord or enemy low warning horn (`164.8 -> 123.5 Hz`). | `0.45` / `1050 ms` |
| `deadline` | `THE DEADLINE EMPOWERED` | Urgent office clock-tower double chime (`659.3 -> 523.3 Hz`) + deep deadline bass impact (`120 -> 34 Hz`). | `0.45` / `1050 ms` |
| `golden` | `CEO'S GOLDEN BUG SECURED` | Sparkling gilded 4-note arpeggio (`880 -> 1108.7 -> 1318.5 -> 1760 Hz`) + crisp register ping. | `0.55` / `800 ms` |
| `tower_down` | `SERVER RACK DOWN` | Enemy taken: triumphant 3-note triad (`523.3 -> 659.3 -> 784 Hz`); Ours lost: urgent two-tone server-down drop (`330 -> 220 Hz`). Layered cleanly with spatial collapse boom on `sfxGain`. | `0.62` / `700 ms` |
| `crunch` | `CRUNCH TIME — 2X DAMAGE` | Prod-incident dual siren pulse (`520 -> 920 Hz`) locking into a tense low octave drone hit (`110 + 220 Hz`). | `0.42` / `1100 ms` |

#### C. Audio-HUD Lockstep Synchronization (`src/three/hud/feed.js` & `Renderer.js`)
- `Renderer.js` stops firing `AudioManager.combo(2)` / `uiClick()` directly on raw `announce` arrival when `hud` is mounted. Instead, `feed.js` `nextBanner()` emits an optional callback `onBannerShow(b)` (wired by `Renderer.js`) so the exact moment a banner animates onto screen from `bq`, its paired `AudioManager.announcer(b.cue, ...)` stinger plays in exact lockstep — preventing audio/banner desync during rapid multi-event teamfights!
- Fallback: when `opts.hud === false` (headless/minimal mode), `Renderer.js` triggers `AudioManager.announcer` directly from the `announce` message.
- **Zero-Emoji Sanitization in `feed.js`:** Strip leading raw Unicode emoji glyphs from `b.title` in `feed.js` `nextBanner()` (mapping known `cue` IDs to crisp SVG accent badges via `hudIconHtml` / CSS `data-cue` styling) so 3D HUD banners maintain 100% zero-emoji compliance even when receiving legacy server strings.

---

## 6. Complete File Touchpoints & Data Contracts

| File | Pillar(s) | Exact Changes & Exported Contracts |
| --- | --- | --- |
| `src/three/world/vision.js` (**NEW**) | Pillar 1 | `createVisionGrid({ world, source, quality })`: 64x64 `RGBAFormat` `DataTexture`, static `bushCellMap`, allied sight disc rasterizer, temporal smoothing, offscreen 64x64 `minimapCanvas`, sandbox/mode/URL override. |
| `src/three/world/ground.js` | Pillar 1, 2 | Patch `stdMat` (`ground-std-v2`), `liteMat` (`ground-lite-v2`), and `makeRiverWater` with `tVision`, `uVisionOn`, `uVisionDark`, `uVisionTint`. Add `uR[8]`, `uRV[8]` river ripple/Kelvin V-wake uniforms + zero-alloc `waterFx.update(ctx, dt)` controller (disabled on `low`). |
| `src/three/world/lights.js` | Pillar 3 | Add `setAtmosphere(mode, dt, t, reducedMotion)` interpolating `fog`, `scene.background`, `sun.color`, `hemi.color`, `rim.color`/`intensity`, and ambient motes `uTint` (`normal`, `deadline_blue`, `deadline_red`, `crunch`). |
| `src/three/world/index.js` | Pillar 1, 2, 3 | Instantiate `vision`, wire `vision.uniforms` into `ground` + `river-water`, expose `getVisionCanvas()` + `setFogOfWar()`, invoke `vision.update(ctx, dt)`, `waterFx.update(ctx, dt)`, and `lights.setAtmosphere(...)` inside `update(ctx)`. |
| `src/three/hud/minimap.js` | Pillar 1 | Accept `getVisionCanvas` option; draw smoothed 64x64 FoW shroud as Step 0 in `dyn` canvas underneath wards/structures/units/champions/frustum. |
| `src/three/fx/router.js` | Pillar 3 | Add `stepRecalls(dt)` (`git checkout -- base` ring/beam/motes + teleport flash / cancel shatter), champion `SEGFAULT` stack-frame dissolve, bug/minion/camp/epic splat bursts, server-rack tower collapse explosion, and 5-beat Production Core cascade explosion. |
| `src/three/units/structures.js` | Pillar 3 | Add `emitRuinedArcSpark(b, x, z, t, seed, isCore)` in dead structure path reusing existing `b.smoke` batch (+0 draw calls, skipped on `isLite || !nearCam`). |
| `src/three/core/Camera.js` | Pillar 3 | Add `focusEvent(simX, simY, opts)` and `clearFocusEvent()` for victory Production Core slow-pan with strict `reducedMotion` snap/no-shake compliance. |
| `src/three/core/Renderer.js` | Pillar 1, 3, 4 | Pass `getVisionCanvas` + `onBannerShow` to HUD; expose `fxDebug.setFogOfWar`; trigger `camBox.focusEvent` on Core death; upgrade `spatialAt` to NDC screen-space pan; fix missing `spatial` args on `teamDeath`/`towerDown`; feed 2 Hz combat intensity to `AudioMusic.setState(...)`; wire `recallChannelUpdate`/`recallCancel`. |
| `src/three/hud/hud.js` & `src/three/hud/feed.js` | Pillar 1, 4 | Forward `getVisionCanvas` to `createMinimap`; add `onBannerShow` callback and zero-emoji `data-cue` SVG badge mapping in `feed.js`. |
| `src/core/AudioSynth.js` | Pillar 4 | Add `sfxGain`, `musicGain`, `announcerGain` sub-buses; click-free `setTargetAtTime` ramping (`rampGain`); `duckMusic()`; `setBusVolume(bus, v)`; `visibilitychange`/`pagehide` auto-suspend & resume. |
| `src/core/AudioMusic.js` (**NEW**) | Pillar 4 | Procedural WebAudio Adaptive BGM engine (`start`, `stop`, `setState`, `setDeadMuffle`, `dispose`) with lookahead 16th-note scheduler, 3 match intensity states (`laning`, `skirmish`, `teamfight`/`crunch`) + `lobby`/`ended`, zero external assets. |
| `src/core/AudioManager.js` | Pillar 4 | Expose bus volume getters/setters (`setBusVolume`, `getBusVolume`), `music` facade, `recallChannelUpdate`/`recallCancel`, `structureCollapse(isCore, spatial)`, and priority-queued `announcer(cue, opts)` covering all 11 office-flavored cues. |
| `src/core/SaveManager.js` | Pillar 4 | Add additive defaults `sfxVolume: 1.0`, `musicVolume: 0.55`, `announcerVolume: 0.9` in `SETTINGS_DEFAULTS` (preserving existing `volume` and `muted` keys untouched). |
| `src/three/menu/panels.js`, `src/three/hud/extras.js`, `src/ui/SettingsPanel.js` | Pillar 4 | Expose SFX / Music / Announcer sliders alongside Master Volume (persisting immediately via `SaveManager.setSettings` and updating `AudioManager.setBusVolume`). |
| `src/three/practice.js` | Pillar 1 | Add `FOG: AUTO/ON/OFF` QA toggle in `#bs-practice-qa-chip` (zero raw emojis). |
| `server/rooms/TeamRoom.js` & `src/entities/moba/OfflineSim.js` | Pillar 4 | Add zero-schema-change multi-kill (`double`, `triple`, `quadra`, `penta`) and `ace` detection plus additive `cue` field on `announce` broadcasts (strict server/offline parity). |

---

## 7. GPU, CPU & Memory Budgets

### 7.1 Target Frame Budgets

| Platform / Tier | Target FPS / Frame Time | Total Added Draw Calls | Added CPU Budget / Frame | Added GPU / VRAM Cost |
| --- | --- | --- | --- | --- |
| **Desktop High** (`high`, 1080p–1440p) | `>= 60 fps` (`<= 16.6 ms`, headroom `< 12 ms`) | **+0 steady-state** (transient Core/Tower/Recall meshes reuse existing `vfxPool` cap `<= 28`) | `<= 0.45 ms` avg (`vision` `0.15 ms` amortized + `waterFx` `0.05 ms` + `AudioMusic` `0.12 ms` + `router`/`lights` `0.13 ms`) | `+16 KB` `tVision` VRAM; `<= 0.35 ms` fragment ALU (river wake loop skips >98% of screen outside river mesh) |
| **Desktop Med** (`med`) | `>= 60 fps` (`<= 16.6 ms`) | **+0 steady-state** (`vfxPool` cap `<= 16`) | `<= 0.35 ms` avg | `+16 KB` VRAM; `<= 0.25 ms` GPU |
| **Mobile / Weak PC Low** (`low`, `lite: true`) | `>= 30–60 fps` (`<= 28 ms` auto-reduce ceiling) | **+0 steady-state** (`vfxPool` cap `<= 8`, zero volumetric recall beams, zero lightning strips, zero river wake loop) | `<= 0.18 ms` avg (`vision` at 5 Hz `0.06 ms` amortized, `waterFx` skipped `0.00 ms`, `AudioMusic` `0.10 ms`) | `+16 KB` VRAM; `1` extra texture tap on `liteMat` (`<= 0.08 ms` GPU) |

### 7.2 Allocation & GC Discipline
- Zero `new THREE.Vector3()`, `new THREE.Color()`, `new Float32Array()`, or `AudioBuffer` allocations inside per-frame `update()` / `sync()` loops or WebAudio note triggers.
- Every new map (`recallMap`, `unitAliveSeen`, `structAliveSeen`, `waterFx.track`) is strictly bounded and pruned on entity removal and cleared on `dispose()`.
- `dispose()` on every touched module releases `DataTexture`, clears `setInterval` timers, disconnects WebAudio nodes, and removes DOM/window listeners (`visibilitychange`, `pagehide`).

---

## 8. Theme Preservation Checklist (`.agents/rules/keep-bug-theme.md`)
Before implementation sign-off, verify every item remains intact and legible:
- [ ] Bug bestiary (`Null`, `Memory Leak`, `Race Condition`, `Legacy`, `Heisenbug`, `Ladybug`, `Critical Bug`) meshes remain unobscured and emit distinct bug-ichor splat deaths.
- [ ] Dev props (code-snippet walls, laptops, monitors, coffee mugs, rubber duck pets, server racks, terminals) remain legible under both normal and THE DEADLINE / CRUNCH TIME lighting shifts and inside Fog of War (`uVisionDark = 0.44` preserves architectural silhouettes).
- [ ] Office cast & terminology (`Startup`, `MegaCorp`, `Firewall`, `Production Server`, `THE DEADLINE`, `CEO's Golden Bug`, `git checkout -- base`, `SEGFAULT`, `Won't Fix`, `Full Repo Wipe`) drive all VFX motifs and announcer cues.
- [ ] Zero raw Unicode emojis exist in any new/modified 3D UI banners, tooltips, QA chips, or settings controls.
- [ ] Isometric MOBA camera angle (`FOV = 32`, `PITCH = 55 deg`) and stylized low-poly art direction are preserved; Production Core slow-pan activates strictly at match end and respects `reducedMotion`.

---

## 9. Verification Checklist

### 9.1 Static & Automated Verification
- [ ] `npm run check` passes with zero syntax errors across all tracked `.js` files and all `server/tests/*` suites pass.
- [ ] Server / OfflineSim parity verified: `TeamRoom.js` and `OfflineSim.js` emit identical `cue` identifiers for `first_blood`, `double`, `triple`, `quadra`, `penta`, `shutdown`, `ace`, `deadline`, `golden`, `tower_down`, `crunch`.
- [ ] `node tools/playtest/team_ff.mjs 2 10` completes cleanly with zero uncaught server exceptions from multi-kill / ace tracking.

### 9.2 Pillar 1 — 3D Fog of War Checks
- [ ] 5v5 match start: allied base, fountain, allied towers, lane minions, and local champion punch smooth circular vision zones into darkened floor & river; enemy jungle and unwarded bushes remain shrouded (`~0.44` brightness).
- [ ] Walking into and out of a bush illuminates/darkens that exact bush matching `TeamRoom.js` `canSee()`; placing a CCTV ward (`[4]`) illuminates `750` sim px radius on both 3D terrain and minimap.
- [ ] Minimap fog shroud aligns 1:1 with 3D ground vision borders; structures, ward rings, champions, and viewport trapezoid render crisply above the shroud.
- [ ] Practice Ground (`world.id === 'practice'`), Story Mode, Lobby/Select, and Match Ended (`phase === 'ended'`) automatically disable Fog of War (`uVisionOn = 0`); `?fow=1` and QA chip toggle override cleanly.
- [ ] Quality switching (`high -> med -> low -> high`) updates cadence cleanly with zero NaN pixels, zero WebGL console warnings, and zero draw-call increase in QA telemetry (`CALLS` unchanged).

### 9.3 Pillar 2 — Interactive River Ripples & Footstep Wake Checks
- [ ] Walking, sprinting, and dashing across the sunken coolant river produces concentric entry splashes, moving specular ripple rings, and trailing Kelvin V-wake foam behind champions.
- [ ] Walking over the dry Mid-lane crosswalk bridge produces **zero** false water ripples (`terrainHeight >= -0.105` exclusion verified).
- [ ] Switching quality to `low` (`?q=low`) disables the wake loop cleanly (`0` ripples, `0.00 ms` tracker cost, `CALLS` unchanged).
- [ ] River luminance stays strictly below HDR bloom threshold (`< 0.82`) even with 4+ champions fighting in the river pit simultaneously.

### 9.4 Pillar 3 — Match-Event 3D VFX Checks
- [ ] Pressing `B` starts the `git checkout -- base` terminal ring, ascending volumetric code-column beam, rising data motes, and escalating audio hum; completing recall fires departure flash + arrival teleport burst; moving or taking damage immediately triggers amber-red cancel shatter and stops channel audio.
- [ ] Champion death triggers `SEGFAULT` voxel stack-frame dissolve distinct from respawn cyan/gold rays; minion/bug/camp/epic deaths emit tiered bug-splat / golden coin / crimson clockwork bursts; off-screen deaths (`> 2050` sim px) are culled cleanly without burning `vfxPool` slots.
- [ ] Destroying a Server-Rack Tower plays overload flash + fractal arcs + falling debris + sparks; destroyed rack displays persistent intermittent electrical short-circuit sparks on `high`/`med` (skipped on `low`).
- [ ] Destroying the Production Core pans the camera smoothly to the Core, plays all 5 explosion cascade beats across `0.0–2.2 s`, and aligns cleanly with the `1.8 s` end-screen reveal. With `REDUCED MOTION: ON`, camera snaps without drift, shake, FOV punch, or impact distortion.
- [ ] Securing THE DEADLINE shifts lighting/fog/rim subtly toward team temperature; reaching `CRUNCH_MS` (`30:00`, testable via sandbox `+30s` or debug clock) shifts atmosphere to late-night incident amber/crimson with zero added draw calls.

### 9.5 Pillar 4 — Audio Layer Checks
- [ ] Off-center nearby `teamDeath` and `towerDown` pan accurately left/right through `StereoPannerNode` and attenuate with distance; off-screen combat (`> 1850` sim px) stays silent.
- [ ] Master, SFX, Music, and Announcer sliders in Settings/Pause persist across reload via `SaveManager` and adjust live with **zero** audible click/pop artifacts.
- [ ] Adaptive BGM transitions smoothly `lobby -> laning -> skirmish -> teamfight/crunch`, muffles (`420 Hz` lowpass) while dead, fades out cleanly on match end, and suspends immediately when switching browser tabs (`document.hidden === true`) with clean resume upon return.
- [ ] Triggering rapid kills (`First Blood`, `Double`, `Triple`, `Quadra`, `Penta`, `Shutdown`, `Ace`) and objectives (`THE DEADLINE`, `Golden Bug`, `Server Rack Down`, `Crunch Time`) fires distinct queued announcer stingers ducking BGM cleanly and synchronized 1:1 with zero-emoji HUD banners.
