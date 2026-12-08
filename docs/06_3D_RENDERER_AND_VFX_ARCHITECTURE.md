# Three.js 3D Renderer & AAA VFX Architecture

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
**Subsystem:** `src/three/` (opt-in via `?renderer=3d` or `bs.renderer=3d`; Phaser 2D remains the default renderer)
**Runtime Stack:** Vendored Three.js r160 static ES modules (`src/three/vendor/`), zero client build step, zero external runtime asset downloads.

This document is the single architectural reference for Bug Smash's 3D Cyber-Office renderer, replacing earlier per-champion and per-subsystem build briefs.

---

## 1. Art Direction & Theme Contract

Every arena surface, structure, creature, champion, and skill effect must read unmistakably as a **stylized programmer-office / server-campus battlefield** ("The Open Office"):

- **Programmer-Office Identity:** Raised-floor server tiles, smoked glass partitions, framed `codewalls`, dual monitors, coffee mugs, rubber ducks, mechanical keyboards, patch-cable trays, server-rack towers, production cores, and the full Bug Bestiary (`Null`, `Memory Leak`, `Race Condition`, `Legacy`, `Heisenbug`, `Ladybug`, `Critical/Dead Bug`, `Golden Bug`, and `THE DEADLINE`). Generic fantasy rocks, pine trees, or arcane circles are forbidden.
- **Form Before Glow:** Multi-tiered chamfered silhouettes, baked vertex ambient occlusion, and PBR roughness/metalness contrast carry legibility before emissives.
- **Luminance & Selective Bloom Split:** `UnrealBloomPass` is locked to `threshold: 1.06`, `radius: 0.28`, `strength: 0.32`.
  - Walkable terrain albedo stays restrained (`sRGB 0.14–0.28`).
  - Idle world/character accents and status LEDs stay strictly below `0.90` linear luminance (zero idle bloom).
  - Active focal beacons, tower aggro emitters, and 5-beat VFX climax peaks drive `1.40–2.60+` HDR emissive values to trigger selective bloom cleanly.

---

## 2. Render Pipeline, Depth Split & Quality Tiers

Owned by `src/three/core/Renderer.js` and `src/three/core/Quality.js`:

- **WebGL Configuration:** `ACESFilmicToneMapping` (exposure `1.06` high/med, `1.12` low), `SRGBColorSpace`, `PCFShadowMap`, `powerPreference: 'high-performance'`, and a GPU-baked procedural `RoomEnvironment` PMREM IBL (zero network fetches; emitter intensity scaled during bake because Three.js r160 ignores `scene.environmentIntensity`).
- **2-Pass Depth Split (Zero WebGL2 Feedback Loops):** The scene graph is explicitly partitioned into `opaqueGroup` (world, units, structures) and `vfxRootGroup` (depth-sampling transparent VFX/overlays). On desktop `high`, a WebGL2 `FloatType` `DepthTexture` pre-pass renders `opaqueGroup` first and binds `depthShared.tDepth` (`uHasDepth = 1.0`) for soft particles and floor-contact rims; `med`/`low` bind a 1x1 dummy texture (`uHasDepth = 0.0`).
- **HDR Post-Processing (`high` tier):** `HalfFloatType` MSAA `EffectComposer` -> `RenderPass` -> `UnrealBloomPass` -> `ImpactPostPass` (optical shockwave, radial aberration, impact vignette/desaturation via `src/three/fx/vfx-kit/ImpactPostPass.js`) -> `OutputPass`.
- **Quality Presets & Auto-Reduce (`Quality.js`):** Hardware-aware initial tier via `qualityFromUrl()` (or `?q=low|med|high`). A one-way auto-reduce state machine steps down when rolling frame time exceeds `26 ms` (desktop) or `30 ms` (mobile) for 1 s after a 1.5 s warm-up: `depthPass` off -> `impactMode` (`full` -> `lite` -> `off`) -> `bloom` off -> `composer`/`msaa` off -> `shadow` step-down -> `low` tier -> pixel-ratio floor (`0.65` desktop / `0.55` mobile).

| Tier | Shadow Map | Composer / Bloom / Depth | IBL / Lite | Pool Caps (`particles` / `flips` / `teles` / `vfxLights` / `maxActiveVfx`) | Target Budget (Peak 5v5 Calls / Tris) |
| --- | --- | --- | --- | --- | --- |
| `high` | `1024` (`medium`, every 2 frames) | ON / ON / Desktop ON | IBL ON, PBR | `1600 / 50 / 22 / 2 / 28` | `<= 120` calls, `<= 150,000` tris (`>= 55 FPS`) |
| `med` | `512` (`low`, every 3 frames) | OFF / OFF / OFF | IBL ON, PBR | `800 / 28 / 14 / 1 / 16` | `<= 60` calls, `<= 60,000` tris (`>= 30 FPS`) |
| `low` | `off` | OFF / OFF / OFF | IBL OFF, `lite` (`MeshLambertMaterial`) | `180 / 10 / 8 / 0 / 8` | `<= 42` calls, `<= 32,000` tris (`>= 30 FPS`) |

---

## 3. World, Lighting & Bug Bestiary

- **Spatial Scale:** `S = 0.01` (`6000x6000` sim px -> `60x60` scene units; sim `y` maps to scene `z`). Works for both the 5v5 Open Office and Story Mode 2.0 floors (`src/three/world/index.js`).
- **Four Biome Zones (`shared/moba/map.js`):**
  1. **Blue Startup Wing (SW):** Raised data-center tiles, brushed cool slate, cyan floor conduits.
  2. **Sunken Cooling-Channel River (NW–SE):** Recessed liquid-coolant trough with scrolling data-stream shader and mid cable-tray crosswalk.
  3. **Red Legacy MegaCorp Wing (NE):** Heavy graphite server plating, tungsten-amber trim, crimson firewall grates.
  4. **Dark Server-Room Jungle:** Anti-static acoustic tiles, break-room planters (`bushes.js`), codewalls (`codewalls.js`), hardware alcoves (`camps.js`), office micro-storytelling props (`props.js`), epic pits (`epics.js`), relics (`relics.js`), and distant campus skyline (`outskirts.js`).
- **3-Point Cyber-Office Lighting (`world/lights.js`):** One camera-following, texel-snapped directional key light (`PCFShadowMap`), hemisphere/fill balance, exponential fog (`0x0d151d`), and 96 pooled ambient data-dust motes (`high` tier only). Static world modules allocate **zero** `PointLight`s; pooled lights are reserved strictly for combat VFX.
- **Sculpted Bestiary & Structures (`units/bugs.js`, `units/structures.js`, `units/instanced.js`):** All lane creeps, jungle bugs (`Null` hollow void ring, `Memory Leak` RAM-studded slime, `Race Condition` twin-stripe speedster, `Legacy`, `Heisenbug`, `Ladybug`, `Critical/Dead Bug`, `Golden Bug`, `THE DEADLINE`), wards, and Server Rack Towers / Production Cores are vertex-colored with baked AO, merged per archetype, and rendered via shared `InstancedMesh` batches.

---

## 4. 36 Procedural Champions, 6-Socket Rig & Animation

Owned by `src/three/units/proc.js`, `proc-archetypes.js`, `proc-anim.js`, `gear.js`, and `champions-b1.js`..`champions-b6.js`:

- **8 Non-Boxy Archetypes (`ARCHETYPE_METRICS`):** Every champion is built from sculpted geometry primitives (`SCULPT.lathe`, `bevelBox`, `taperCyl`, `torus`; zero un-beveled raw boxes) across 8 proportion families:
  - `A1_BULWARK`, `A2_STRIKER`, `A3_PHANTOM`, `A4_COAT_MAGE`, `A5_MARKSMAN`, `A6_PACK_SUPPORT`, `A7_CHASSIS_MECH`, `A8_MOBILITY_RIDER`.
- **Single-Draw-Call Per-Vertex PBR (`aPbr`) & Rim Shader:** Each limb merges three material roles (`matte`, `metal`, `accent`) into one `BufferGeometry` carrying a per-vertex `aPbr` vec3 (`roughness`, `metalness`, `accentMask`) driven by a single shared `MeshStandardMaterial` program with built-in Fresnel rim (`uRimColor`, `uRimIntensity`) for hover/target/CC feedback. `low` tier swaps cleanly to `MeshLambertMaterial`. Stances (e.g., Dev branches, Mop/Bucket) toggle pre-built mesh groups with zero runtime rebuilds; LOD0/LOD1 switches dynamically by quality/distance.
- **Unified 6-Socket API:** Every champion rig exposes six named world-transform sockets under `rig.bones` consumed by VFX and gear:
  - `head`, `chest`, `handslot.r`, `handslot.l`, `weapon_tip`, `feet`.
- **Procedural Animation State Machine (`proc-anim.js`):** Zero per-frame allocations; drives biped/hover locomotion, 6 basic-attack families, 5-beat VFX-synced skill casts (`cast_slam`, `cast_thrust`, `cast_sweep`, `cast_channel`, `cast_dash`), CC overrides, recall, stance flourishes, hit flinch, office-prop fidgets, and damped 2nd-order secondary springs (coats, packs, orbiting focuses).

---

## 5. AAA 3D VFX Runtime, Deployed Objects & Culling

Owned by `src/three/fx/`:

- **Zero-Allocation `VfxPool` (`fx/vfx-kit/`):** Pre-allocates fixed pools of 7 custom-shader mesh types (`ribbon`, `dome`, `beam`, `vortex`, `sigil`, `smoke`, `solid`), procedural noise/flowmap/voronoi textures (`ProceduralVfxTextures.js`), shared non-circle 3D topologies (`VfxGeometry.js`: arcs, helix beams, fault slabs, cages, monoliths, singularity discs, wave crests), dynamic fractal lightning strips, dynamic ribbon trails, and 4 shared `InstancedMesh` burst/swarm banks (`shard`, `debris`, `box`, `glint`).
- **5-Beat VFX Choreography (`VfxTimeline.js`):** Deterministic seeded RNG + scrubbable timeline (`anticipation` -> `telegraph` -> `climax` -> `sustain` -> `aftermath`) so casts, impacts, and screenshot/QA scrubs remain reproducible.
- **Full 36-Champion & Spell Coverage (`fx/skills/`, `fx/router.js`, `fx/statusfx.js`):** Dedicated per-champion skill modules (`aide.js`..`zero.js`) plus `spells.js`, per-champion `FLAIR` and `ATK_STYLE` tables in `router.js`, and roster-expansion status handlers in `statusfx.js`.
- **Sculpted Deployed Objects (`fx/objects/`):** Persistent gameplay objects render at true sim scale/position via 4 pooled builder modules:
  - `builders-walls-portals.js` (walls, barriers, guides, firewalls, paired portals, beacons)
  - `builders-traps-pins.js` (pins, traps, support tickets)
  - `builders-turrets-units.js` (turrets, barricades, CCTV wards, pets, Zero shadow clone, Courier package)
  - `builders-tethers-auras.js` (tethers, links, timeboxes, echoes, suppress cages, reload rings, charge cones, zone plinths)
- **Camera Culling & Screen-FX Isolation (`fx/router.js`, `core/Renderer.js`):**
  - Non-persistent VFX beyond `VFX_CULL_DIST = 2050` sim px from camera ground focus are culled; persistent objects still track sim state.
  - Spatial audio culls beyond `AUDIO_CULL_DIST = 1850` sim px.
  - Full-screen `ImpactPostPass` and camera shake are strictly isolated to the local player (or non-local ultimates within `NEAR_ULT_SHAKE_DIST = 750` sim px) with a `SCREEN_FX_COOLDOWN_MS = 550` ms anti-stack cooldown.

---

## 6. Cyber-IDE HUD & Procedural WebAudio

- **Cyber-IDE DOM HUD (`src/three/hud/`):** Runs at 20 Hz (`hud.js`, `hud.css`, `hud-lol.css`) with full feature parity against Phaser `MobaHud`: minimap (`minimap.js`), shop (`shop.js`), Code Augments picker (`augments.js`), scoreboard (`scoreboard.js`), deduplicated jitter-free unit/tower nameplates (`nameplates.js`, `units/hpbars.js`), 3D turntable Champion Select (`champselect.js`, `champ-stage3d.js`), end screen (`endscreen.js`), and settings/practice controls (`extras.js`).
  - **Zero Raw Unicode Emojis:** All HUD badges, CC tray glyphs, stat icons, and champion crests render via crisp inline SVGs (`select-icons.js`, `shop.js`, `hud.js`).
  - **Responsive Desktop & Mobile Touch:** Clean spatial separation between desktop deck and touch controls (`.bsx-joy`, `.bsx-pad`) with safe-area insets.
- **Procedural WebAudio (`src/core/AudioManager.js`, `AudioSynth.js`):** Zero external sound files. Organizes all 36 champions into 11 audio families (`blade`, `heavy`, `shield`, `laptop`, `jab`, `sonar`, `water`, `sniper`, `electric`, `cyber`, `support`) with per-sound cooldown throttles, distance attenuation, and distinct feedback cues (cast anticipation, impact climax, gold last-hit, tower aggro, level-up, takedown streaks, pings, recall, shop buy/sell).

---

## 7. QA Verification, 10-Category Visual Scorecard & Asset Provenance

### 7.1 10-Category Visual Scorecard & Hard Gates

Active-play desktop (`1280x720`, `1920x1080`, `q=high`) and mobile (`844x390`, `390x844`, `touch=1&q=med`) captures are scored `0–3` across 10 categories: **Form & Silhouette**, **Material & PBR Read**, **Lighting & Atmosphere**, **Terrain & Depth**, **Architecture & Props**, **Character Distinctness**, **Animation & Motion**, **VFX & Selective Bloom**, **UI/HUD Cohesion**, and **Browser Frame Budget** (Premium target: all categories `>= 2`, average `>= 2.3`).

Automatic failure gates (reject regardless of score):
1. Any raw Unicode emoji in `#bsh-root` DOM.
2. Any HUD bounding-box overlap (including `#bs-perf-hud`, Practice toolbar, or mobile touch pads).
3. Any WebGL console warning/error, shader compile error, feedback loop, or HalfFloat NaN blackout.
4. GPU memory leak delta `> 2` geometries or `> 2` textures after 100 casts and 10 champion swaps.
5. Exceeding peak frame budgets (`> 120` calls / `> 150k` tris desktop; `> 60` calls / `> 60k` tris mobile).

### 7.2 Third-Party Asset Provenance

| Asset / Library | Location | License |
| --- | --- | --- |
| Three.js r160 + addons | `src/three/vendor/` | MIT |
| `three.quarks` 0.12.1 ESM | `src/three/assets/skill-presentation/quarks/` | MIT |
| KayKit Rig_Medium animation clips | `src/three/assets/skill-presentation/kaykit/` | CC0 (Kay Lousberg) |
| Effekseer sample effect textures (`burst`, `splash`, `shockwave`, `mist`) | `src/three/assets/skill-presentation/effect-textures/` | CC0 (Effekseer / AndrewFM) |
| Poly Haven PBR floor/wall textures | `three/assets/tex/` (legacy spike) | CC0 |
| Flipbook sheets (`*.webp`) | `assets/moba/fb/` | See `assets/moba/LICENSE.txt` |
