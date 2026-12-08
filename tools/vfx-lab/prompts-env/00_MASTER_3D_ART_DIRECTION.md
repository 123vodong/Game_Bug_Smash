# Master 3D Art Direction, Material Library & Browser Budget Contract

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Date:** 2026-12-08
- **Status:** Approved Environment Specification
- **Target Subsystem:** Opt-in Three.js 3D Renderer (`src/three/world/`, `src/three/units/`, `src/three/core/`)
- **Synchronized Specs:**
  - [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
  - [`tools/vfx-lab/prompts/README.md`](../prompts/README.md)
  - [`.agents/rules/keep-bug-theme.md`](../../../.agents/rules/keep-bug-theme.md)

---

## 1. Core Mandate & Theme Lock

Bug Smash is a programmer-office bug-smashing MOBA ("The Open Office"). Every square meter of the 3D arena, lighting pass, perimeter skyline, structure, and neutral creature MUST read unmistakably as a stylized **tech-office / server-campus battlefield** where engineers smash software bugs.

### 1.1 Anti-Drift Theme Guardrails
- **Eliminate Generic Fantasy Drift:** Any residual fantasy rock cliffs, pine-tree forests, stone braziers, medieval ramparts, or forest mud textures in `src/three/world/walls.js`, `src/three/world/outskirts.js`, and `src/three/world/ground.js` MUST be replaced with authored Cyber-Office architecture, raised-floor server tiles, break-room planters, HVAC courtyards, and distant tech-campus skylines.
- **Canonical World Cast & Bestiary:** All programmer-office props (`codewalls`, dual monitors, mugs, rubber ducks, mechanical keyboards, server racks, patch cables, sticky-note boards, WET FLOOR signs, terminals) and the complete Bug Bestiary (`Null`, `Memory Leak`, `Race Condition`, `Legacy`, `Heisenbug`, `Ladybug`, `Critical/Dead Bug`, `Coffee Drone`, `Shredder Bot`, `Legacy Mainframe`, `Golden Bug`, and `THE DEADLINE` boss) MUST be recognizable by silhouette alone from the isometric gameplay camera.
- **Form Before Glow:** Never rely on bloom or neon strips to rescue untextured boxes. Build multi-tiered chamfered silhouettes, recessed panel lines, ambient-occlusion contact skirts, and calibrated PBR roughness variation first; apply selective HDR accents last.
- **Static Browser ES Modules Only:** Target vendored Three.js r160 (`./src/three/vendor/three.module.js`, `"three/addons/"`) with zero client build step, zero npm client dependencies, and zero external runtime network fetches. All PBR textures are procedurally baked into `THREE.DataTexture` or `THREE.CanvasTexture` instances once at initialization.

---

## 2. Cyber-Office Biome Zoning (5v5 Open Office & Story Floors)

The `6000 x 6000` sim-pixel arena (`60 x 60` scene units at `S = 0.01`) is divided into four distinct architectural biomes anchored to `shared/moba/map.js` coordinates (`FOUNTAIN`, `LANES`, `RIVER`, `CAMPS`, `EPIC_SPOTS`). Biome contrast is carried by **material value, temperature, and surface detailing** while keeping walkable ground luminance restrained (`sRGB 0.14–0.28` average) so 36 champions and 208 VFX silhouettes read with instant clarity.

| Biome Zone | World Region (`shared/moba/map.js`) | Architectural Identity | Surface Palette (Linear Albedo Target) | Accent Temperature |
| --- | --- | --- | --- | --- |
| **1. Blue Tech Campus (Startup Wing)** | SW quadrant around `FOUNTAIN.blue (380, 5620)` & `BASE_RADIUS (1150)` | Clean raised-floor data center, brushed cool-slate aluminum, smoked acrylic partitions, crisp blue floor conduits, startup whiteboard accents. | Slate concrete `#26303d`, anodized trim `#586b82`, brushed floor tile `#1f2a38` | Cool Cyan `#39a8ff` (idle LED `< 0.85`, focal peak `1.45x`) |
| **2. Sunken Cooling-Channel River** | Diagonal `RIVER_PATH` (NW to SE) + `EPIC_SPOTS` coves (`deadline`, `golden`) | Recessed liquid-cooling floor trough (`y = -0.32`), beveled concrete/cable embankments, overhead cable-tray crosswalk at Mid, animated data-packet coolant flow. | Dark basalt trough `#122029`, wet embankment concrete `#24343c`, coolant tint `#12739e` | Teal-Emerald Bounce `#2ad4c6` (specular shimmer, no full-width bloom) |
| **3. Red Legacy Wing (MegaCorp Wing)** | NE quadrant around `FOUNTAIN.red (5620, 380)` & `BASE_RADIUS (1150)` | Heavy corporate mainframe wing, dark graphite server plating, warm tungsten-amber trim strips, crimson firewall grates, monolithic steel stanchions. | Graphite floor `#2d242a`, gunmetal trim `#695860`, dark anodized plate `#221b20` | Warm Amber-Crimson `#ff4d5e` / `#ff9b42` (idle LED `< 0.85`, focal peak `1.55x`) |
| **4. Dark Server-Room Jungle** | Four inter-lane quadrants hosting `CAMPS` (`small`, `medium`, `big`) | Low-ceiling cold-aisle server corridors, matte anti-static acoustic floor tiles, modular partition cores, break-room planters (`bushes`), cable raceways, and decommissioned hardware alcoves. | Charcoal anti-static tile `#192026`, dark rack enamel `#202731`, foliage card `#234d3a` | Neutral Desk-Lamp Amber `#d9a441` & Status Green `#5ee376` (low saturation) |

### 2.1 Story Mode Compatibility
Non-5v5 Story floors (`world.id !== '5v5'`) inherit the exact same shared material library (`src/three/world/materials.js`), applying office partition styles (`partition`, `cubicles`, `glass`, `shelf`, `pillar`) and animated doors (`lockin`, `keycard`, `boss`, `auto`) without enabling 5v5-only river depressions or epic pits.

---

## 3. Shared PBR Material Library Contract (`src/three/world/materials.js`)

To eliminate redundant shader programs, visual drift, and ad-hoc `MeshLambertMaterial` overrides across `world/` and `units/`, introduce a single shared material and procedural-texture factory at `src/three/world/materials.js`.

### 3.1 Public Module Interface
```js
// src/three/world/materials.js
// createWorldMaterials({ renderer, quality }) -> WorldMaterials
//   .tex: { tileDiff, tileNorm, tileRough, metalNorm, metalRough, carbonNorm, noise256, flow256 }
//   .mat: {
//     floorTile,        // Matte anti-static raised floor / concrete (ground, bases)
//     brushedMetal,     // Anodized aluminum bevels, corner stanchions, trim rails
//     rackEnamel,       // Dark powder-coated server rack chassis & tower bodies
//     smokedGlass,      // Translucent architectural glass walls & floor conduit covers
//     foliageCard,      // Break-room planter frond material (supports wind + champion parting)
//     propStandard,     // Vertex-colored PBR matte-satin material for instanced dev props
//     outskirtsMat,     // Vertex-colored matte distant campus silhouette material
//     emissiveIdle,     // Sub-threshold status LEDs / monitor screens (luminance < 0.90)
//     emissiveHot,      // Selective HDR accent beacons (luminance 1.40 - 2.20, triggers bloom > 1.06)
//   }
//   .setQuality(settings) -> void
//   .dispose() -> void
```

### 3.2 Calibrated PBR Role Table & Selective Bloom Guardrails

`UnrealBloomPass` in `src/three/core/Renderer.js` is locked to `threshold: 1.06`, `radius: 0.28`, `strength: 0.32` over a `THREE.HalfFloatType` MSAA framebuffer. World materials MUST obey the luminance split below so terrain, walls, and idle monitors stay razor-sharp while only active focal accents bloom:

| Material Role | Three.js Class (`high` / `med`) | `low` (`lite`) Fallback | Roughness | Metalness | EnvMap Intensity | Emissive Ceiling (Linear) | Bloom Behavior |
| --- | --- | --- | :---: | :---: | :---: | :---: | --- |
| `floorTile` | `MeshStandardMaterial` | `MeshLambertMaterial` | `0.78–0.90` | `0.04` | `0.55` | `0.00` (`<= 0.35` trace lines) | Zero bloom |
| `brushedMetal` | `MeshStandardMaterial` | `MeshLambertMaterial` | `0.34–0.44` | `0.72` | `0.95` | `0.00` | Crisp IBL highlight only |
| `rackEnamel` | `MeshStandardMaterial` | `MeshLambertMaterial` | `0.48–0.58` | `0.32` | `0.75` | `0.00` | Zero bloom |
| `smokedGlass` | `MeshPhysicalMaterial` (`high`) / `MeshStandardMaterial` (`med`) | `MeshLambertMaterial` (transparent) | `0.16` | `0.10` | `1.15` | `<= 0.25` edge tint | Zero bloom (depthWrite off) |
| `foliageCard` | `MeshStandardMaterial` | `MeshLambertMaterial` | `0.72` | `0.00` | `0.45` | `0.00` | Zero bloom |
| `propStandard` | `MeshStandardMaterial` (`vertexColors: true`) | `MeshLambertMaterial` (`vertexColors: true`) | `0.62` | `0.14` | `0.65` | `<= 0.45` monitor screen | Zero bloom |
| `emissiveIdle` | `MeshStandardMaterial` (`toneMapped: true`) | `MeshBasicMaterial` | `0.35` | `0.00` | `0.30` | **`0.45–0.88`** (strictly `< 0.90`) | **Never triggers bloom** |
| `emissiveHot` | `MeshBasicMaterial` / `ShaderMaterial` (`toneMapped: false`) | `MeshBasicMaterial` | N/A | N/A | N/A | **`1.40–2.20`** (hot cores, tower aggro emitter, boss beacons) | **Razor-selective HDR bloom** |

### 3.3 Procedural Texture Baking Rules
- Bake every PBR texture once at `createWorldMaterials` init using deterministic integer-hash noise (`mulberry32`, zero `Math.random()`).
- **Resolution Caps:** `<= 512 x 512` on Desktop (`high`), `<= 256 x 256` on Mobile (`med` / `low`).
- **Channel Packing:** Pack Roughness (R), Metallic (G), and Ambient Occlusion (B) into a single `THREE.DataTexture` where practical to stay under the total texture count cap.
- **Disposal:** `materials.dispose()` MUST dispose every `DataTexture`, `CanvasTexture`, and `Material` owned by the library so match restarts leak zero GPU memory.

---

## 4. Combined Browser Render Budget Table

All environment, unit, structure, and VFX work shares a single hard browser frame envelope synchronized with `src/three/core/Quality.js` and `src/three/fx/vfx-kit/`.

| Subsystem / Metric (Worst Peak 5v5 Teamfight Frame) | Desktop (`high`) | Mobile (`med`) | Low-End Mobile (`low`) | Enforcement Owner |
| --- | :---: | :---: | :---: | --- |
| **Total Frame Draw Calls (`info.render.calls`)** | **`<= 120`** | **`<= 60`** | **`<= 42`** | `Renderer.js` + QA harness |
| — World (`ground`, `river`, `outskirts`, `walls`, `codewalls`, `bushes`, `props`, `camps`, `epics`, `relics`) | **`<= 35`** | **`<= 18`** | **`<= 14`** | `src/three/world/` |
| — Units, Structures & Bug Bestiary (10 champions + all instanced minions, jungle bugs, towers, cores) | **`<= 40`** | **`<= 22`** | **`<= 18`** | `src/three/units/` |
| — Active Shipped VFX Delta (abilities, attacks, spells, telegraphs, particles) | **`<= 45`** | **`<= 20`** | **`<= 10`** | `src/three/fx/` |
| **Total Visible Triangles (`info.render.triangles`)** | **`<= 150,000`** | **`<= 60,000`** | **`<= 32,000`** | World + Units + VFX combined |
| — World Triangle Slice | `<= 65,000` | `<= 26,000` | `<= 14,000` | Merged/instanced geometry |
| — Units, Structures & Bestiary Triangle Slice | `<= 55,000` | `<= 22,000` | `<= 12,000` | Instanced `Batch` meshes |
| — VFX Triangle Slice | `<= 30,000` | `<= 12,000` | `<= 6,000` | `vfx-kit` shared pools |
| **Procedural World PBR Texture Resolution** | `<= 512 px` | `<= 256 px` | `<= 256 px` (no normal maps) | `world/materials.js` |
| **Total Resident World Textures** | `<= 10` | `<= 6` | `<= 4` | `world/materials.js` + `ground.js` + `codewalls.js` |
| **Dynamic `PointLight`s in Environment** | **`0`** (all 3 pooled lights reserved for VFX!) | **`0`** | **`0`** | `world/lights.js` |
| **Shadow-Casting Directional Lights** | `1` (`2048 x 2048` `PCFShadowMap`) | `1` (`1024 x 1024` `PCFShadowMap`) | `0` (`shadow: 'off'`) | `world/lights.js` |
| **Scene Graph Depth Split (`opaqueGroup` vs `vfxRootGroup`)** | `DepthTexture` pre-pass ON (`uHasDepth = 1.0`) | Pre-pass OFF (`uHasDepth = 0.0`) | Pre-pass OFF (`uHasDepth = 0.0`) | `core/Renderer.js` |
| **External Runtime Asset Downloads** | **`0`** | **`0`** | **`0`** | Static ES modules + procedural textures |

### 4.1 Per-Module World Draw-Call Allocation (`<= 35` Desktop / `<= 18` Mobile)

| Module | Desktop (`high`) Calls | Mobile (`med`/`low`) Calls | Batching Strategy |
| --- | :---: | :---: | --- |
| `ground.js` (terrain + river water + base floor inlays) | `4` | `2` | 1 terrain mesh + 1 river shader mesh + 1 merged/instanced pad inlays + 1 mid crosswalk tray (`med`: merge pads/trays) |
| `outskirts.js` (distant campus skyline + horizon haze) | `3` | `2` | 1 opaque merged campus mesh + 1 low-emissive window accents mesh + 1 depth-haze skirt (`med`: omit haze skirt) |
| `walls.js` (partitions, server cores, base ramparts, doors) | `6` | `4` | Merged by material role (plinth/enamel, brushed metal trim, AO contact skirts, emissive trim accents, animated doors) |
| `codewalls.js` (framed editor screens) | `2` | `1` | 1 merged glass/code quad mesh + 1 merged bezel frame (`med`: frame baked into atlas) |
| `bushes.js` (break-room planters) | `2` | `1` | 1 instanced tiered frond mesh + 1 instanced planter base trim (`med`: fronds only) |
| `props.js` (micro-storytelling office clusters) | `4` | `2` | 4 instanced/merged material-grouped batches (desks/chairs, electronics/mugs/ducks, cable spools/signs, emissive screens) |
| `camps.js` (camp hardware alcoves + respawn rings) | `2` | `2` | 1 merged camp decor + 1 instanced respawn ring |
| `epics.js` (Golden Bug & THE DEADLINE pit pads + shrines) | `2` | `2` | 1 merged epic decor + 1 shader pad mesh |
| `relics.js` (tower heal code-chips + cooldown rings) | `2` | `2` | 1 instanced code-chip + 1 instanced progress ring |
| **Total World Budget (with headroom)** | **`27 / 35`** | **`18 / 18`** | Leaves `8` desktop draw calls headroom for Story doors/overlays |

---

## 5. Isometric Camera & Gameplay Readability Lock

### 5.1 Camera Preservation (`src/three/core/Camera.js`)
- Preserve exact gameplay camera constants: `PerspectiveCamera(FOV = 32)`, `PITCH = 55 deg`, `ZOOM_MIN = 9`, `ZOOM_MAX = 30`, `ZOOM_DEFAULT = 18`, `FOLLOW_Y_PX = 40`, `S = 0.01`.
- Never lower wall silhouettes below readable separation or raise decorative foreground structures that occlude lanes, tower footprints, or champion click-hitboxes (`units.pick()`).
- Keep all vertical architectural heights bounded:
  - Walkable floor: `y = 0.00` (exact physics plane for raycasting and movement; never perturb walkable tiles).
  - River basin floor: `y = -0.32`, water surface: `y = -0.09` (Mid lane crosswalk stays flush at `y = 0.00`).
  - Jungle partition / server-core walls: `y = 0.72–1.25` (base ramparts `y = 0.65–0.85`).
  - Break-room planters (`bushes`): `y = 0.42–0.58` (must visually conceal a champion yet part/fade cleanly around `localId`).
  - Props: `y = 0.10–0.48`, strictly outside nav paths and lane corridors.

### 5.2 Value Hierarchy & Silhouette Separation
To keep all 36 champions, 208 ability VFX, and 12+ bug archetypes instantly readable during chaotic 5v5 teamfights, enforce a strict 4-tier luminance hierarchy:
1. **Tier 1 — Background / Outskirts (`sRGB 0.06–0.13`):** Desaturated deep slate-navy, softened by `FogExp2`. Zero high-frequency patterns.
2. **Tier 2 — Walkable Floor & River (`sRGB 0.14–0.26`):** Low-contrast architectural tile grids and muted lane borders. Roughness `>= 0.78` on combat lanes to eliminate blinding specular glare under the directional key light.
3. **Tier 3 — Architectural Walls & Props (`sRGB 0.24–0.42`):** Crisp chamfered top bevels catching the warm directional sun and `RoomEnvironment` IBL so wall edges separate immediately from floor planes via dark ambient-occlusion contact skirts.
4. **Tier 4 — Gameplay Actors, Telegraphs & HDR VFX (`sRGB 0.45–1.00`, HDR `1.20–3.00`):** Saturated team tints (`blue: 0x39a8ff`, `red: 0xff4d5e`, `neutral: 0xffd23f`), bright character rim highlights (`units.pulseRim`), crisp SDF telegraphs, and selective bloom above `1.06`.

---

## 6. Scene Graph Mount & Zero-Feedback-Loop Rules

Per `src/three/core/Renderer.js`, `scene` is partitioned into `opaqueGroup` (`opaque-root`) and `vfxRootGroup` (`vfx-root`):
- **Mount in `opaqueGroup`:** Ground terrain mesh, outskirts static meshes, opaque walls, codewall bezels, planter bases, bushes (opaque/alpha-tested or non-depth-sampling), office props, camp static decor, epic static decor, all champion meshes, all instanced bug/minion/structure solid batches.
- **Mount in `vfxRootGroup` (or disable depth-texture sampling):** Any translucent shader that samples `depthShared.tDepth` (e.g., depth-softened river shoreline foam, hologram rings, targeting laser beams, invulnerable domes, camp/epic/relic additive pads, HpBars, hoverRing). Never place a mesh that samples `tDepth` inside `opaqueGroup`, or WebGL2 will emit `GL_INVALID_OPERATION: Feedback loop formed between Framebuffer and active Texture`.
- **Mount on Root `scene`:** `HemisphereLight`, `DirectionalLight` + `sun.target`, `scene.fog`, `scene.environment` (`RoomEnvironment` PMREM texture).

---

## 7. Zero-Allocation & NaN-Safe GLSL Mandate

Every environment and unit shader (`ground.js`, `bushes.js`, `codewalls.js`, `epics.js`, `geo.js`, `materials.js`) MUST obey the same stability rules locked for `vfx-kit`:
1. **Zero Per-Frame Allocations:** Pre-allocate all `Matrix4`, `Quaternion`, `Vector3`, `Vector4`, `Color`, and uniform containers at module or factory initialization. Zero `new THREE.*` calls inside `update()` or `sync()`.
2. **NaN-Safe GLSL:** Because `Renderer.js` renders into a `HalfFloatType` HDR render target feeding `UnrealBloomPass`, a single `NaN` pixel corrupts the entire bloom mip chain into a black frame:
   - Guard every `pow(x, p)` as `pow(max(0.0001, x), p)`.
   - Guard every `normalize(v)` as `normalize(v + vec3(1e-5))` (fix existing bare `normalize()` calls in `ground.js` normal blending).
   - Guard every denominator with `max(0.0001, denom)`.
   - Declare `precision highp float;` in all custom `ShaderMaterial` fragment shaders that evaluate world positions, flowmaps, or depth linearization.
3. **Seeded Determinism:** Replace any `Math.random()` in environment placement or unit phase initialization with deterministic integer hashes (`mulberry32` / FNV-1a) so repeated runs and screenshot baselines are 100% reproducible.
