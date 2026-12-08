# Environment Spec 02 — Layered Cyber-Office Floor, Cooling-Channel River & Campus Outskirts

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Date:** 2026-12-08
- **Target Files:**
  - `src/three/world/ground.js`
  - `src/three/world/outskirts.js`
  - `src/three/world/materials.js` (procedural floor/concrete/flowmap textures)
- **Prerequisite:** [`00_MASTER_3D_ART_DIRECTION.md`](./00_MASTER_3D_ART_DIRECTION.md), [`01_LIGHTING_AND_DEPTH.md`](./01_LIGHTING_AND_DEPTH.md)

---

## 1. Current Baseline Diagnosis & Theme Correction

Inspection of `src/three/world/ground.js` and `src/three/world/outskirts.js` reveals critical theme and visual gaps:
1. **Forest Drift in Ground & Outskirts:** `ground.js` loads external `.jpg` files (`mud_forest_diff.jpg`, `dirty_carpet_diff.jpg`, `metal_plate_diff.jpg`) and tints jungle terrain mossy forest green; `outskirts.js` fills the horizon with low-poly pine cones (`treeParts`) and forest boulders (`stone`). This directly violates `.agents/rules/keep-bug-theme.md`.
2. **External Texture Fetches & Unguarded Normals:** `ground.js` fetches 6 separate `.jpg` textures at runtime via `TextureLoader`, and its normal-map blend uses bare `normalize(nm)` without epsilon guards (NaN risk under `HalfFloatType` bloom).
3. **Flat Floor Readability:** Lanes, jungle corridors, and base decks lack recessed floor-conduit depth, crisp raised-floor tile bevels, ambient-occlusion embankment seams, or framed base inlays.
4. **Simple River Plane:** The sunken river reads as a flat translucent ribbon without 2-phase curl-flowmap refraction motion, wet-concrete embankment darkening, or overhead cable-tray architecture crossing Mid lane.

---

## 2. Layered Cyber-Office Floor Architecture (`src/three/world/ground.js`)

### 2.1 Strict Gameplay & Height Invariant
- **`terrainHeight(wx, wz, world)` MUST remain bit-for-bit compatible with gameplay navigation and click-raycasting:**
  - All walkable lanes, jungle corridors, camp clearings, and bases stay strictly at `y = 0.00`.
  - The curved sunken cooling-channel river depresses smoothly to `y = -0.32` (with Mid lane crossing kept flush at `y = 0.00` via `midBridge`).
  - Beyond the playable `60 x 60` arena apron (plus NW/SE corner alcoves), the terrain drops smoothly to `y = -2.75` into sunken server courtyards.

### 2.2 Procedural PBR Floor Textures (Zero Runtime Network Fetches)
Eliminate all 6 runtime `.jpg` `TextureLoader` fetches in `ground.js`. Replace them with 3 compact procedural PBR texture sets baked once inside `src/three/world/materials.js` (`512 x 512` desktop `high`, `256 x 256` mobile `med`/`low`):
1. **Raised-Floor Data-Center Tile (`tileDiff` / `tileNorm` / `tileRough`):**
   - `2 x 2` modular `60cm` raised-floor panels with beveled micro-seams, corner hex-screw dimples, perforated cold-aisle vent sub-tiles, and subtle anti-static micro-grain.
   - Base albedo restrained to neutral dark slate (`0.16–0.24` linear) with `roughness 0.78–0.88` on matte panel centers and `0.55` on brushed aluminum seam lips.
2. **Brushed Office Corridor Concrete & Anti-Static Carpet (`laneDiff` / `laneNorm`):**
   - Subtle directional weave / aggregate variation + crisp architectural expansion joints along lane corridors (`R` channel of `tSplat`).
   - Dual-scale UV sampling (`uv * 0.34` mixed with `uv * 0.085 + 0.31`) eliminates obvious tiling repetition across the `60 x 60` arena.
3. **Heavy Server-Bay Deck Plating (`baseDiff` / `baseNorm`):**
   - Diamond/ribbed access panels and flush floor cable-grate inlays used inside Blue Startup Campus and Red Legacy Wing (`G` channel of `tSplat`).

### 2.3 Brushed Lane Trim Borders & Recessed Floor-Conduit Channels
Enhance the `ground.js` fragment shader (`onBeforeCompile`) while keeping the entire playable floor as **1 draw call**:
- **Brushed Lane Trim Borders:** Compute the exact lane shoulder mask `laneEdge = smoothstep(0.08, 0.28, gLane) * (1.0 - smoothstep(0.55, 0.85, gLane))`. Render a chamfered brushed-metal curb (`roughness: 0.42`, `metalness: 0.55`) inlaid with subtle dashed routing ticks instead of muddy tan stripes.
- **Recessed Glass Floor-Conduit Channels:** Along the centerline of each lane (`smoothstep(0.86, 0.96, gLane)`) and radiating from each base fountain into the three lanes, carve a narrow recessed glass conduit channel:
  - Dark recessed interior cavity (`albedo * 0.45`, `roughness: 0.18` glossy glass sheen).
  - Subtle scrolling data-packet dashes (`fract(along * 0.75 - uTime * 0.45)`) tinted Blue (`0x39a8ff`) on Startup half and Red (`0xff4d5e`) on MegaCorp half.
  - **Strict Bloom Safety:** Clamp conduit emissive contribution strictly to `<= 0.42` linear radiance so floor traces read crisply without ever crossing the `1.06` bloom threshold or competing with skillshot telegraphs!
- **Embankment Ambient-Occlusion Seam:** Darken terrain albedo by `22%` along the sunken river drop-off (`smoothstep(-0.02, -0.26, vWPos.y)`) and wet its roughness (`roughnessFactor = mix(roughnessFactor, 0.34, wetBank)`) so the sunken cooling channel has unmistakable sculptural depth.
- **NaN-Safe Normal Blending:** Replace bare `normalize(nm)` with:
  ```glsl
  vec3 nm = nC * gLane + nJ * gJ + nB * gBase + vec3(0.0, 0.0, 1.0) * gRiver;
  nm.xy *= 0.85;
  nm = normalize(nm + vec3(0.0, 0.0, 1e-4));
  vec3 nWorld = vec3(nm.x, nm.z, -nm.y);
  normal = normalize((viewMatrix * vec4(nWorld, 0.0)).xyz + vec3(1e-5));
  ```

### 2.4 Fountain & Base Floor Inlays (`makePads`)
Upgrade `makePads(world)` from flat `MeshBasicMaterial` rings (currently `14+` separate `Mesh` draw calls!) into **1 merged/instanced architectural floor-inlay mesh** (or `2` calls max: 1 opaque metallic base inlay + 1 subtle emissive perimeter ring):
- **Fountain Platforms (`FOUNTAIN.blue`, `FOUNTAIN.red`):** Multi-ring brushed aluminum bezel around the `300`-px heal pad, radial server-conduit spokes, and crisp team-colored status arc (`emissive <= 0.75` idle so healing fountains glow cleanly without blowing out local champions).
- **Camp & Epic Pit Floor Trim:** Flush hexagonal/octagonal recessed floor grates under `CAMPS` and `EPIC_SPOTS` (`golden` gold-trim hazard octagon, `deadline` crimson-steel warning octagon) so pits look engineered into the floor rather than stamped rings.

---

## 3. Multi-Layered Sunken Cooling-Channel River (`makeRiverWater`)

Upgrade the sunken river surface (`y = -0.09`, **1 draw call**) into an engineered liquid-cooling data channel using NaN-safe 2-phase curl-flowmap advection (reusing the procedural `flow256` and `noise256` textures from `materials.js` — zero extra texture assets):

### 3.1 2-Phase Curl-Flowmap Water Shader
```glsl
precision highp float;
// Two half-cycle shifted phases eliminate flow stretching/reset pops
float phase0 = fract(uTime * 0.18);
float phase1 = fract(uTime * 0.18 + 0.5);
float blend  = abs(2.0 * phase0 - 1.0);

vec2 flow = (texture2D(tFlow, riverUv * 0.45).rg * 2.0 - 1.0) * 0.18;
// Base downstream drift along NW -> SE diagonal
vec2 dirUv = riverUv + vec2(0.0, -uTime * 0.14);
float n0 = texture2D(tNoise, dirUv - flow * phase0).r;
float n1 = texture2D(tNoise, dirUv - flow * phase1 + vec2(0.37, 0.19)).r;
float wave = mix(n0, n1, blend);
```
- **Visual Layers (Single Fragment Pass):**
  1. **Deep Coolant Absorption:** Blend from translucent cyan-teal shallows (`#166a87`, alpha `0.48`) along beveled embankments to deep server-coolant indigo-teal (`#092d42`, alpha `0.86`) in the channel center.
  2. **Shoreline Contact Foam & Wet Seam:** Use geometric bank mask (`smoothstep(0.82, 1.0, edgeFactor)`) modulated by animated `wave` noise to paint crisp coolant-foam ripples hugging embankments and epic-pit alcoves (avoiding any `tDepth` feedback loop by keeping river water mounted cleanly or using analytic terrain-height depth `max(0.0001, waterY - bedY)`!).
  3. **Subsurface Data-Packet Shimmer:** Subtle directional cyan micro-pulses riding along the center current (`luminance <= 0.65`, zero bloom glare) with tiny speculative specular glints from the key directional light (`pow(max(0.0001, specDot), 28.0)`).
  4. **Mobile `low` Fallback:** Single-phase noise lookup + flat shoreline gradient (`uLow > 0.5`), cutting fragment ALU cost in half.

### 3.2 Beveled Embankments & Non-Blocking Mid Crosswalk Cable Trays
- **Concrete/Cable Embankments & Mid Crosswalk (`1` merged static mesh on `high`, merged into `walls` or omitted on `low`):**
  - Place beveled concrete/aluminum curb ledges framing the Mid-lane crossing (`(30, 0, 30)` diagonal bridge) and the mouths of the `deadline` and `golden` river coves — strictly outside the walkable lane width so unit paths remain unobstructed.
  - Span two thin overhead/side-mounted **perforated cable-tray rails** flanking the Mid river crossing (positioned outside the `LANE_WIDTH` corridor at `y = 0.02–0.28`, low-profile curb height so they NEVER occlude champions fighting in Mid!) carrying bundled cyan/amber fiber cables across the cooling trough.

---

## 4. Tech-Campus Skyline & Horizon Outskirts (`src/three/world/outskirts.js`)

Replace 100% of the forest pine cones and stone boulders in `outskirts.js` with layered **Cyber-Office Tech-Campus Architecture** extending beyond the `60 x 60` playable rim into the `FogExp2` depth haze.

### 4.1 Hard Draw-Call Cap: `<= 3` Static Draw Calls (`<= 2` Mobile)
Merge all outskirts geometry by material role using `BufferGeometryUtils.mergeGeometries`:
1. **Call 1 — Opaque Campus Architecture (`outskirts-campus`, `outskirtsMat` with vertex colors):**
   - **Sunken Server Courtyards (`y = -2.75`):** Terraced retaining walls, raised cooling-duct walkways, chiller pipes, and stepped cable trenches immediately below the arena drop-off (`offset 2–14` units outside the playable rim).
   - **Distant Tech-Campus Skyline Towers (`offset 14–44` units):** Multi-tiered glass-and-steel office blocks with setback upper floors, vertical aluminum fins, cantilevered skybridges, and asymmetric corporate silhouettes (cool-slate Startup campus on SW/NW/SE, monolithic graphite MegaCorp headquarters on NE).
   - **Rooftop HVAC & Satellite Hardware:** Boxy rooftop chiller arrays, cylindrical cooling-tower silos, exhaust ducts, solar-panel louver racks, and dish antennas perched atop mid-distance roofs so the skyline reads as a real engineering complex.
2. **Call 2 — Subtle Lit Office Windows & Status Beacons (`outskirts-lights`, `emissiveIdle`, `luminance <= 0.72`):**
   - Clustered rectangular window bands (cool cyan/white on Startup side, warm tungsten/amber on MegaCorp side) and small rooftop aviation/server-status bars.
   - Kept strictly below `0.85` linear luminance so distant windows add crisp architectural scale without triggering messy horizon bloom.
3. **Call 3 (Desktop `high` Only) — Soft Depth-Haze Horizon Skirt (`outskirts-haze`, `ShaderMaterial`, `depthWrite: false`, `transparent: true`):**
   - Perimeter vertical gradient planes placed in the sunken chasm (`y = -2.8` to `y = -0.4`) around the outer rim, softly fading upward from `#0d151d` chasm mist into transparent air. Separates the playable elevated campus deck from the lower cooling courtyard. (Omitted on `med`/`low` to save fill rate and 1 draw call.)

### 4.2 Deterministic Quality Scaling (`setLite`)
- Retain `outskirts.userData.setLite(lt)` via `geometry.setDrawRange(0, count)` on the merged campus mesh:
  - Desktop `high`: renders 100% of campus towers, HVAC props, and sunken courtyard details (`<= 14,000` triangles total).
  - Mobile `med`/`low`: renders the inner 55% silhouette ring (`<= 6,000` triangles), hides `outskirts-haze`, and preserves full skyline framing around all four screen edges.

---

## 5. Performance Budget & QA Verification

| Metric | Desktop (`high`) | Mobile (`med`/`low`) |
| --- | :---: | :---: |
| `ground.js` + `pads` + `water` + `crosswalk` Draw Calls | `4` | `2` |
| `outskirts.js` Draw Calls | `3` | `2` |
| Combined Triangle Count (`ground` + `outskirts`) | `<= 32,000` | `<= 12,000` |
| Runtime External Texture Network Requests | `0` | `0` |
| Per-Frame Heap Allocations in `update()` | `0` | `0` |

### QA Acceptance Checklist
1. **Zero Fantasy Elements:** Inspect all 4 arena corners, river banks, and outskirts skyline; confirm zero pine trees, zero forest mud textures, and zero generic stone boulders remain.
2. **Exact Walkable Plane:** Verify `terrainHeight(x, z)` returns `0.00` across all lanes, bases, and jungle corridors; verify right-click ground picking (`Renderer.pick`) matches champion foot position within `<= 0.01` units.
3. **River Flow Continuity:** Watch Mid cooling channel for 15 continuous seconds; confirm 2-phase curl-flowmap water loops smoothly with zero seam pops and zero bloom washout.
4. **NaN-Safe Bloom Test:** Enable `high` tier with `UnrealBloomPass` active and sweep camera across all 4 quadrants; confirm zero NaN black frames and crisp raised-floor specular response.
