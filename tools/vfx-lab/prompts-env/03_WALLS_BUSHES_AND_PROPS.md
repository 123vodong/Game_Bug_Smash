# Environment Spec 03 — Tech-Campus Walls, Code Screens, Break-Room Planters & Micro-Props

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Date:** 2026-12-08
- **Target Files:**
  - `src/three/world/walls.js`
  - `src/three/world/codewalls.js`
  - `src/three/world/bushes.js`
  - `src/three/world/props.js`
- **Prerequisite:** [`00_MASTER_3D_ART_DIRECTION.md`](./00_MASTER_3D_ART_DIRECTION.md), [`01_LIGHTING_AND_DEPTH.md`](./01_LIGHTING_AND_DEPTH.md)

---

## 1. Current Baseline Diagnosis

Inspection of the four arena-furniture modules reveals clear visual and thematic defects:
1. **`walls.js` Fantasy Drift:** `buildSculptedPolyCliff` currently displaces `world.walls` polygons into "crevice-carved 3D rock cliffs", adds "multi-tier pine clusters" and "warm jungle braziers", and uses raw procedural sin-wave noise that turns clean architectural corridors into jagged gray caves.
2. **`codewalls.js` Flat Sticker Quads:** Code-editor panels float as unframed flat quads without recessed glass bezels, aluminum trim frames, or subtle screen-scanline depth. Additionally, snippet index 2 references an external AI brand name and MUST be replaced with neutral programmer humor (`import RubberDuck from 'debug'`).
3. **`bushes.js` Faceted Blobs:** Break-room plants currently render as single-pass `IcosahedronGeometry` spheres with flat green shading, lacking planter trim bases, layered foliage card silhouettes, or specular rim readability.
4. **`props.js` Primitive Scatter:** Office props currently bake tiny unshaded `MeshLambertMaterial` primitives (`monitor`, `mug`, `rack`, `keyboard`, `duck`, `bug`) into a single matte pass with no cohesive workstation storytelling clusters (desks, ergonomic chairs, coiled patch-cable spools, sticky-note boards, WET FLOOR cones).

---

## 2. Tech-Campus Partition & Server-Core Walls (`src/three/world/walls.js`)

### 2.1 Strict Collision & Polygon Invariant
- Every wall generated in `walls.js` MUST conform strictly to the authoritative `world.walls` geometry (`kind: 'poly'`, `'seg'`, `'rect'`) and `shared/moba/nav.js` `wallDist()` boundary.
- Visual chamfers, aluminum corner stanchions, and ground contact skirts may extend no more than `<= 0.08` scene units outside the collision polygon so champions never visually clip through solid walls or get blocked by invisible air.
- Preserve Story Mode wall styles (`partition`, `cubicles`, `glass`, `shelf`, `pillar`) and interactive `doors` (`setDoor(id, state)` for `lockin`, `keycard`, `boss`, `auto`).

### 2.2 Multi-Tiered Architectural Wall Assembly
Replace `buildSculptedPolyCliff`, pine trees, and stone braziers with a deterministic 4-tier **Tech-Campus Partition & Server-Core** extrusion along every `poly`, `seg`, and `rect` wall footprint:

| Architectural Tier | Elevation (`y` in scene units) | Geometry & Detail | Material Role (`materials.js`) |
| --- | :---: | --- | --- |
| **Tier 0 — AO Contact Skirt** | `y = 0.004` (`width + 0.16` skirt) | Flat beveled perimeter grounding apron fading from dark charcoal (`alpha 0.55`) to `0.0` at outer edge. Grounds every wall mass onto the raised floor with zero shadow-bias gaps. | Dedicated AO skirt material (`depthWrite: false`, vertex alpha) |
| **Tier 1 — Chamfered Concrete/Steel Plinth** | `y = 0.00` to `0.18` | Extruded polygon footprint with `45 deg` top chamfer and recessed cable-kick strip along the floor base. | `rackEnamel` (dark slate-charcoal `#1c222b`) |
| **Tier 2 — Recessed Louver & Server-Core Body** | `y = 0.18` to `h - 0.10` (`h = 0.78–1.15`) | Stepped inset wall facade featuring horizontal ventilation louvers, recessed server-bay relief ribs, and biome-tinted structural panels (cool slate on Blue half, graphite-bronze on Red half, dark server enamel in Jungle). | `rackEnamel` + `brushedMetal` recessed louver ribs |
| **Tier 3 — Aluminum Stanchions & Top Cap Bevel** | `y = h - 0.10` to `h` (+ corner posts) | Vertical brushed-aluminum corner stanchions at polygon vertices (`minDist >= 0.9` units) + beveled anodized top cap rail that catches directional sun and `RoomEnvironment` IBL edge highlights. | `brushedMetal` (`roughness: 0.36`, `metalness: 0.72`) |
| **Tier 4 — Base Ramparts & Epic Cove Framing** | `baseWall: true` / `EPIC_SPOTS` horseshoe | Blue/Red 3-gate base walls get security-barrier bollards, chamfered glass-and-aluminum security parapets, and thin sub-threshold team LED accent bars (`emissiveIdle <= 0.75`). Epic pit coves (`deadline`, `golden`) get industrial cooling-manifold retaining walls and hazard-striped bumper ribs instead of rock caves. | `brushedMetal` + `smokedGlass` + `emissiveIdle` |

### 2.3 Draw-Call & Triangle Cap (`walls.js`)
- Merge all static wall geometry strictly by material role using `BufferGeometryUtils.mergeGeometries`:
  - Desktop `high`: `<= 6` draw calls (`plinth/enamel`, `brushedMetal` caps/stanchions, `smokedGlass` inserts, `AO contact skirt`, `emissiveIdle` trim bars, `animated doors` when present).
  - Mobile `med` / `low`: `<= 4` draw calls (merge louver ribs + stanchions into primary vertex-colored chassis; keep AO skirt and doors).
- Total wall triangles: `<= 22,000` desktop / `<= 9,500` mobile.

---

## 3. Framed Code-Editor Glass Walls (`src/three/world/codewalls.js`)

Upgrade `codewalls.js` so wall-mounted code panels read as crisp **glass-bezel IDE displays** mounted cleanly onto partition faces and recessed wall tops:
- **Framed Aluminum Bezels (`1` merged mesh on `high`; baked into canvas border on `med`/`low`):** Wrap each code quad with a thin extruded dark-anodized bezel frame (`0.03` units deep) and recessed backing plate so displays sit physically attached to the partition wall rather than floating as naked decals.
- **Upgraded Syntax Atlas (`1024 x 512`, `8` cells, baked once via `CanvasTexture`):**
  - Keep crisp mipmapped VS Code Dark+ syntax highlighting (`LinearMipmapLinearFilter`, `anisotropy: 4`).
  - **Strict Hygiene Clean-up:** Replace snippet index 2 (the legacy third-party brand import snippet) with neutral programmer-office humor:
    - Line 1: `import RubberDuck from 'debug';`
    - Line 2: `// works on my machine`
    - Line 3: `await RubberDuck.explain(bug);`
  - Keep all remaining satirical dev snippets (`deploy('friday')`, `while (bugs > 0)`, `Y2K38`, `ANSWER = 42`, `git push --force`, `catch (e) { /* ignore */ }`, scrolling `0/1` binary dump).
- **Subtle Glass & Scanline Shimmer Shader:**
  - Upgrade fragment shader (`precision highp float;`) to layer subtle horizontal CRT/LCD micro-scanlines (`0.94 + 0.06 * sin(vUv.y * 180.0 + uTime * 2.0)`), faint diagonal glass specular reflection streak from the key light direction, and soft vignette inside each bezel.
  - **Selective Bloom Lock:** Clamp display output luminance strictly to `<= 0.78` linear (`toneMapped: true`) so code text remains sharp and legible without ever triggering `UnrealBloomPass` blur!
- **Draw Calls:** `2` desktop (`code-screen` + `code-bezel`), `1` mobile (`code-screen` with baked border).

---

## 4. Stylized Break-Room Planter Clusters (`src/three/world/bushes.js`)

Replace icosahedron spheres in `bushes.js` with multi-layered **Break-Room Office Planters** that unmistakably read as stylized indoor tech-campus greenery (monstera / ficus / architectural planter beds) while preserving exact stealth boundaries from `world.bushes` (`circle` and `seg` capsules):

### 4.1 Two-Layer Instanced Planter Architecture (`<= 2` Draw Calls Desktop / `1` Mobile)
1. **Instanced Planter Base Trim (`planter-bases`, desktop `high`, `1` draw call):**
   - Low-profile chamfered charcoal concrete/wood-slat planter curbs (`height: 0.11` units) tracing the perimeter or clusters of each `world.bushes` zone so foliage looks intentionally potted into the office floor rather than growing out of raised server tiles. (Omitted on `med`/`low` mobile to save 1 draw call.)
2. **Instanced Multi-Tier Angled Frond Clusters (`planter-fronds`, `1` draw call on all tiers):**
   - Author a compact composite frond-cluster `BufferGeometry` (`~36` triangles on `high`, `~18` triangles on `low`): a central dark-stem core surrounded by **2 tiers of 4–5 curved, angled diamond/blade frond cards** tilted outward at `28–52 deg` with baked vertical AO vertex colors (darker emerald `#133327` at the stem root, crisp sage-emerald `#2c6e4e` toward frond tips).
   - Instance across the exact `world.bushes` footprint (`pts`), scaling slightly taller in the interior and lower at edges for a rounded, readable canopy silhouette from the `55 deg` isometric camera.

### 4.2 Upgraded Wind Sway, Specular Rim & Champion Parting Shader
Preserve the exact `im.userData.fx.update(ctx, dt)` and `uR[8]` champion rustle/local-parting contract, and upgrade the `onBeforeCompile` shader:
- **Dual-Frequency HVAC Wind Sway:** Combine slow air-conditioning draft sway (`sin(uTime * 1.4 + phase)`) with crisp tip flutter weighted by `smoothstep(0.05, 0.55, position.y)` so stems stay anchored in their planters.
- **Champion Stealth Rustle & Local Parting:** Keep `uR[8]` parting (`away / max(0.001, d)` — NaN-safe!) and smooth opacity fade (`0.42` min alpha around `localId`) so the player always sees their own champion cleanly inside a planter without breaking enemy stealth occlusion.
- **Fresnel Rim Accent:** Add a subtle cool-green top/rim bounce (`pow(max(0.0001, 1.0 - abs(dot(normal, viewDir))), 2.5) * 0.18`) so overlapping frond tiers separate cleanly against the dark server-room floor.
- **Bloom Safety:** Zero emissive radiance above `0.35` (stealth-occupied cyan tint stays strictly `<= 0.55` linear).

---

## 5. Instanced Micro-Storytelling Office Props (`src/three/world/props.js`)

Upgrade `props.js` from scattered single primitives into curated **Instanced Micro-Storytelling Vignettes** placed deterministically beside walls, base corners, and planter edges — strictly respecting every clearance rule in `ok(x, y)` (zero overlap with `LANES`, `RIVER`, `CAMPS`, `EPIC_SPOTS`, `STRUCTURES`, `FOUNTAIN`, `doors`, or nav corridors).

### 5.1 Canonical Office Vignettes & Standalone Props
Author 7 compact composite meshes (`40–110` triangles each, built from clean beveled boxes/cylinders/lathes via `BufferGeometryUtils.mergeGeometries`):
1. **Dual-Monitor Dev Desk (`desk_duo`):** Brushed-leg standing desk (`0.58 x 0.30 x 0.34`), angled twin widescreen monitors showing dark-mode IDE frames, mechanical keyboard, mouse pad, and perched ceramic coffee mug.
2. **Ergonomic Mesh Office Chair (`chair`):** 5-caster star base, pneumatic stem, contoured dark-mesh backrest, armrests — placed slightly askew beside desks or rolled near wall alcoves.
3. **Coiled Patch-Cable Spool (`cable_spool`):** Industrial flange drum wrapped in cyan/amber/red Cat6 cable coils with trailing floor-taped cable stub.
4. **Coffee Station & Rubber Duck Tray (`coffee_duck`):** Mini break-table corner with steaming espresso carafe, stacked white mugs (with red bug logo stripe), and an iconic bright-yellow **Rubber Duck** debugger.
5. **Sticky-Note Kanban Board (`kanban`):** Angled aluminum easel/wall-lean whiteboard covered in tiny pastel yellow/cyan/pink/green sprint sticky-note tiles (`TODO / DOING / BUGS`).
6. **WET FLOOR Warning Cone (`wet_floor`):** Classic folded yellow A-frame caution sign with dark slip-icon stripe placed near the cooling-channel river embankments and break-room planters.
7. **Server-Cart / Terminal Rack (`rack_cart`):** Rolling 4U debug crash-cart with angled diagnostic laptop, blinkenlight strip (`emissiveIdle <= 0.80`), and stray floor bug figurine.

### 5.2 Strict Instancing & Draw-Call Budget (`<= 4` Draw Calls Desktop / `<= 2` Mobile)
Instead of 1 flat Lambert mesh or 50 individual prop meshes, pack props into **4 GPU-instanced or material-grouped batches** (`props-workstations`, `props-hardware`, `props-story-accents`, `props-screens`):
- **Batch 1 (`props-furniture`, `propStandard`):** Desks, ergonomic chairs, Kanban frames (`max ~28` instances).
- **Batch 2 (`props-hardware`, `rackEnamel` / `brushedMetal`):** Server crash-carts, coiled cable spools, keyboards (`max ~24` instances).
- **Batch 3 (`props-accents`, `propStandard`):** Coffee mugs, yellow rubber ducks, yellow WET FLOOR cones, ambient dead-bug props (`max ~36` instances).
- **Batch 4 (`props-screens`, `emissiveIdle`, desktop `high` only):** Monitor screen planes and diagnostic LED strips kept strictly `< 0.85` linear luminance (`0` bloom bleed). On `med`/`low` mobile, bake screens into Batch 1/2 vertex colors and disable Batch 3/4 extra clusters via `setLite(true)` (dropping to `2` draw calls total).

### 5.3 Placement & Clearance Discipline
- Use seeded `mulberry32(seedOf(world.id))` (zero `Math.random()`).
- Enforce minimum spacing `>= 2.6` scene units between vignette clusters and minimum clearance `>= 0.85` units from `LANE_WIDTH` edge, `>= 0.70` units from `RIVER` bank, and `>= 0.55` units outside every `world.walls` edge (`navWallDist`).
- Place `wet_floor` cones selectively near river crossings/planters, `desk_duo` + `chair` + `kanban` near Blue/Red base rims and wide jungle alcoves, and `cable_spool` + `rack_cart` near server-core jungle junctions.
- Set `castShadow = false` on tiny floor props (`mug`, `duck`, `wet_floor`) and `castShadow = true` only on `desk_duo` and `rack_cart` on Desktop `high` (`false` on Mobile) to save shadow-pass vertices.

---

## 6. Performance Budget & QA Acceptance Gate

| Module | Desktop (`high`) Calls | Mobile (`med`/`low`) Calls | Desktop Triangle Cap | Mobile Triangle Cap |
| --- | :---: | :---: | :---: | :---: |
| `walls.js` | `<= 6` | `<= 4` | `<= 22,000` | `<= 9,500` |
| `codewalls.js` | `2` | `1` | `<= 2,200` | `<= 1,100` |
| `bushes.js` | `2` | `1` | `<= 7,500` | `<= 2,800` |
| `props.js` | `<= 4` | `<= 2` | `<= 5,500` | `<= 2,200` |
| **Combined Section 03 Total** | **`<= 14`** | **`<= 8`** | **`<= 37,200`** | **`<= 15,600`** |

### QA Verification Checklist
1. **Nav & Collision Parity:** Walk a champion around every jungle wall polygon, base gate, and epic pit cove; verify visual wall edges match `navWallDist` with zero snagging or visual walk-through.
2. **Codewall Hygiene & Clarity:** Zoom into `codewalls` at `ZOOM_MIN = 9` and `ZOOM_DEFAULT = 18`; confirm zero AI brand strings remain, text is non-mirrored on both sides and top faces, and bezels ground screens into walls cleanly.
3. **Planter Stealth Feedback:** Walk local champion into and out of a break-room planter; confirm fronds rustle, part outward smoothly, fade to readable transparency around the player, and return to full canopy density upon exit.
4. **Zero Nav Intrusion by Props:** Verify zero `desk_duo`, `chair`, `cable_spool`, `kanban`, or `wet_floor` instances appear inside lanes, river bed, camp spawn circles, or tower click radii.
