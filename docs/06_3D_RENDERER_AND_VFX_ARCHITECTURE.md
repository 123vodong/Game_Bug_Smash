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
- **3D Fog of War (`world/vision.js`, `world/ground.js`, `hud/minimap.js`):**
  - Zero-allocation `64x64` `RGBAFormat` `DataTexture` (`tVision`) stamped from allied champions, minions, towers, cores, fountain, CCTV wards, drones, and pets using authoritative sight radii and bush-occlusion parity with `TeamRoom.js` (`canSee()`; unrevealed break-room bushes capped at `0.16` tactical ambush shroud).
  - Sampled directly in `ground.js` terrain and cooling-channel river fragment shaders (`uVisionOn`, `uVisionDark`, `uVisionTint`) at **+0 extra draw calls**, with temporal smoothing, quality-tier upload cadence (`high`/`med`/`low`), `?fow=0|1` override, and lazy `64x64` offscreen canvas mirroring onto `hud/minimap.js`.
- **Interactive River Ripples & Footstep Wakes (`world/ground.js`):**
  - The cooling-channel river shader maintains an 8-slot uniform ring buffer (`uR[8]` position/speed/splash + `uRV[8]` heading) updated by `waterFx.update()` for wading champions (priority 1) and large units (`deadline`, `golden`, `siege`; priority 2).
  - Drives concentric footstep/entry splash rings and trailing Kelvin V-wake chevrons with procedural normal perturbation and specular foam on `high`/`med` tiers (automatically disabled and cleared on `low`/`lite`).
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
- **Match-Event 3D VFX (`fx/router.js`, `units/structures.js`):**
  - **`git checkout -- base` Recall Projection Beam (`stepRecalls`):** Tracks up to `10` concurrent recalls with a rotating cyber-terminal base ring + counter-rotating hex (`0` extra draw calls), ascending volumetric code-column beam (`vfxPool` beam borrow capped by quality tier), spiraling binary data motes, arrival flash/teleport on completion, and amber-crimson shatter shards on interrupt.
  - **Champion `SEGFAULT` & Bug-Splat Deaths (`spawnChampDeathVfx`, `spawnUnitDeathVfx`):** Defeated champions dissolve in a `SEGFAULT` stack-frame burst (white flash, crimson ring, hex/blot decal, instanced `box` stack-frame shards, rising data puffs); `THE DEADLINE` and `Golden Bug` trigger tiered `shard`/`glint` bursts with point lights and local trauma; regular lane/jungle bugs splat via shapes and puffs with zero `vfxPool` consumption.
  - **Server Rack Tower Collapse (`triggerTowerCollapse`, `units/structures.js`):** Damaged towers progressively tilt (`< 30%` HP), shift status-LED bays (`Green -> Amber -> Crimson strobe`), and vent exhaust smoke + chassis sparks (`< 50%` / `< 25%` HP). Destruction plays a 2-beat electrical overload flash + fractal lightning arcs -> dual shockwaves, instanced server debris, fire burst, and persistent smoldering rubble with ruined arc sparks (`emitRuinedArcSpark`).
  - **5-Beat Production Core Datacenter Meltdown (`triggerCoreCollapse`):** Triggers camera takeover (`focusEvent`) over a `2.25 s` sequence: Beat 1 (`0.00–0.40 s`) 3 staggered overload flashes + 3 fractal lightning arcs; Beat 2 (`0.40–0.56 s`) `160 ms` implosion contrast hold (contracting ring + suction glints); Beat 3 (`0.56–0.85 s`) main detonation climax (triple shockwave rings, expanding energy dome, debris/shard bursts, bloom pulse, `ImpactPostPass`, trauma & FOV pulse); Beat 4 (`0.85–1.55 s`) 3 radial chain server ruptures; Beat 5 (`1.55–2.20 s`) cooling reactor haze dissolving into smoldering core rubble.
- **Camera Culling & Screen-FX Isolation (`fx/router.js`, `core/Renderer.js`):**
  - Non-persistent VFX beyond `VFX_CULL_DIST = 2050` sim px from camera ground focus are culled; persistent objects still track sim state.
  - Spatial audio culls beyond `AUDIO_CULL_DIST = 1850` sim px.
  - Full-screen `ImpactPostPass` and camera shake are strictly isolated to the local player (or non-local ultimates within `NEAR_ULT_SHAKE_DIST = 750` sim px) with a `SCREEN_FX_COOLDOWN_MS = 550` ms anti-stack cooldown.

---

## 6. Cyber-IDE HUD, MOBA UX Suite & Procedural WebAudio

- **Cyber-IDE DOM HUD (`src/three/hud/`):** Runs at 20 Hz (`hud.js`, `hud.css`, `hud-lol.css`) with full feature parity against Phaser `MobaHud`: HiDPI dev-campus minimap (`minimap.js`), shop (`shop.js`), Code Augments picker (`augments.js`), Standup Board scoreboard (`scoreboard.js`), deduplicated jitter-free unit/tower nameplates (`nameplates.js`, `units/hpbars.js`), 3D turntable Champion Select (`champselect.js`, `champ-stage3d.js`), end screen (`endscreen.js`), spectator broadcast overlay (`spectator.js`), and pause/settings/practice controls (`extras.js`).
  - **Zero Raw Unicode Emojis:** All HUD badges, CC tray glyphs, stat icons, ping markers, champion crests, and item emblems render via crisp inline SVGs (`select-icons.js`, `shop.js`, `item-icons-a.js`, `item-icons-b.js`, `hud.js`).
  - **Responsive Desktop & Mobile Touch:** Clean spatial separation between desktop deck and touch controls (`.bsx-joy`, `.bsx-pad`) with safe-area insets.
- **41 Full-Color SVG Item Emblems & LoL + AoV Shop (`item-icons-a.js`, `item-icons-b.js`, `shop.js`):**
  - 41 bespoke `48x48` painted programmer-office item SVGs (21 in `item-icons-a.js`, 20 + `ITEM_FALLBACK_SVG` in `item-icons-b.js`, 292 unique `bi-<id>-*` gradient/clip IDs, role-coded metallic rims, and prismatic cyan-gold diamond-pip borders on the 3 Active `[1]` items), shared across Shop, HUD slots, Scoreboard, and Endscreen (and rasterized for 2D via `src/ui/moba/itemIcons2d.js`).
  - LoL + AoV Shop powered by `shared/moba/items.js` (`smartBuyPlan`, `missingComponents`, `itemMatchesFilter`, `situationalCountersFor`): `RECOMMENDED` view (`STARTER & BOOTS`, `CORE BUILD`, `SITUATIONAL COUNTERS`), `ALL ITEMS` + stat filter pills (`AD`, `AP`, `AS/CRIT`, `TANK`, `CDR/MANA`, `BOOTS`, `ACTIVE`), keyboard-isolated live search, interactive `BUILD TREE` & `BUILDS INTO` strip, `PIN TARGET` pre-order toggle, right-click/double-click/`+` smart component auto-buy, 6-slot right-click-sell dock, and AoV-style **1-click in-HUD Quick-Buy bar** (up to 2 instant-buy candidates).
- **MOBA UX Suite:**
  - **Team-Synced Tactical Ping Wheel (`hud/pingwheel.js`, `core/Input.js`, `fx/router.js`, `hud/minimap.js`):** `192 px` radial wheel (`26 px` deadzone) emitting 5 office pings (`PING`, `PROD OUTAGE`, `404 MISSING`, `DEPLOYING`, `CODE REVIEW`) as 3D ground beacons + minimap ripples, guarded by a server-authoritative token bucket (`PING_BUCKET_MAX = 4`, `1` token / `1.5 s`, `1.5 s` lockout), FoW target sanitization, and allied bot reactions on standard/advanced/expert tiers (`server/game/moba/MobaBots.js`).
  - **Cyber-IDE Death Recap (`shared/moba/recap.js`, `hud/hud.js`):** Collapsible lethal stack-trace card summarizing the rolling `12 s` (`DEATH_RECAP_WINDOW_MS = 12000`) circular damage ledger (up to `32` entries, top `3` sources, top `4` abilities per source, physical/magic/true breakdown) with full `TeamRoom` / `OfflineSim` parity.
  - **MOBA Controls (`core/Input.js`, `core/SaveManager.js`):** Global and per-slot (`Q/W/E/R/D/F`) Cast Modes (`quick`, `quick_indicator`, `normal`), `A`-Click Attack-Move (`attackMove` with cursor-nearest acquisition), `Backquote` (`~`) Target Champions Only (hold or toggle), and conflict-checked keybind remapping across 17 actions.
  - **Post-Match Damage Charts & Extended Scoreboard (`hud/endscreen.js`, `hud/scoreboard.js`):** `TAB` Standup Board surfaces live Champion Damage (`DMG`), CCTV Wards (`WARDS`), Summoner Spells, Rank badges, and Code Augments (via `5 s` throttled `statsReq`); Endscreen adds `SUMMARY` + `SPRINT TELEMETRY CHARTS` (`Damage to Champions`, `Damage to Structures`, `Damage Taken`, `Healing & Shielding`, `CC Applied`, `CCTV Wards`), MVP badge, neutral spectator header, and clipboard export.
  - **In-Match Settings Panel (`hud/extras.js`):** 5-tab Cyber-IDE modal (`Audio`, `Camera`, `Controls`, `Keybinds`, `Graphics`) live-synced with `SaveManager` and EN/VI localization (`I18n.js`).
  - **Custom Room Spectator Mode (`hud/spectator.js`):** Dual-team broadcast overlay with Startup vs Enterprise top telemetry bar, left/right 5-player sidebars (`1–5` / `6–0` camera follow, live HP/MP/Ult indicators), caster dock, `4`-spectator cap (`ROOM_MAX_SPECTATORS = 4`), and spectator chat isolation.
- **Procedural WebAudio & Adaptive BGM (`src/core/AudioMusic.js`, `AudioSynth.js`, `AudioManager.js`):**
  - **Adaptive Synthwave BGM (`AudioMusic.js`):** Zero external files; procedural D minor Dorian cyber-office synthwave with 4 vertical stems (`pad`, `bass`, `drum`, `lead`) transitioning smoothly across `lobby` (`96 BPM`), `laning` (`108 BPM`), `skirmish` (`108 BPM`), `teamfight`/epic (`108 BPM`), `crunch` (`116 BPM`), and `ended`/victory fadeout states, with dead-muffle attenuation (`420 Hz` lowpass, `-4 dB`) and a strict `HARD_MAX_OSC = 5` oscillator cap.
  - **Multi-Bus Mixer (`AudioSynth.js`):** 6-stage routing graph (`sfxGain`, `musicGain`, sidechain `musicDuckGain`, `announcerGain` -> `masterGain` -> `DynamicsCompressorNode`) exposing 4 independent volume sliders (`master`, `sfx`, `music`, `announcer`) plus master mute, click-free `AudioParam` ramping, tab-visibility auto-suspend, and pre-allocated white/pink noise buffers.
  - **Combat Voice Budget, Announcer Stingers & Economy Cues (`AudioManager.js`):** Maps all 36 champions to 11 audio families (`blade`, `heavy`, `shield`, `laptop`, `jab`, `sonar`, `water`, `sniper`, `electric`, `cyber`, `support`) with per-sound cooldown throttles and `AUDIO_CULL_DIST = 1850` sim px spatial attenuation; adds priority-queued announcer stingers (`first_blood`, `double`..`penta`, `shutdown`, `ace`, `deadline`, `golden`, `crunch`, `tower_down`) with automatic BGM ducking, 5 office ping cues, recall channel/cancel/done cues, server-rack tower collapse & 5-beat Core meltdown audio, and shop buy/sell audio cues (`shopBuy`, `shopSell`).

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

### 7.2 Automated Parity & Smoke Verification

Run `npm run check` before handing off changes to execute syntax verification across all tracked files plus headless server/client parity suites:
- **`server/tests/ux_audio_features.mjs`:** Verifies `shared/moba/recap.js` Death Recap aggregation, `TeamRoom` & `OfflineSim` tactical ping wheel/token bucket/FoW target sanitization, `attackMove` (`cursorTarget`, `champsOnly`), overkill-clamped damage ledgers & `statsReq`/`matchStats`, multi-kill (`double`..`penta`) and `ace` announcer cue parity, and custom room spectator mode (`4`-cap, chat isolation, 10-bot host launch).
- **`server/tests/shop_smartbuy_smoke.mjs`:** Verifies `shared/moba/items.js` catalog integrity, `smartBuyPlan` component/combine progression, `missingComponents`, `itemMatchesFilter`, and `situationalCountersFor` across all 36 champions.

### 7.3 Third-Party Asset Provenance

| Asset / Library | Location | License |
| --- | --- | --- |
| Three.js r160 + addons | `src/three/vendor/` | MIT |
| `three.quarks` 0.12.1 ESM | `src/three/assets/skill-presentation/quarks/` | MIT |
| KayKit Rig_Medium animation clips | `src/three/assets/skill-presentation/kaykit/` | CC0 (Kay Lousberg) |
| Effekseer sample effect textures (`burst`, `splash`, `shockwave`, `mist`) | `src/three/assets/skill-presentation/effect-textures/` | CC0 (Effekseer / AndrewFM) |
| Poly Haven PBR floor/wall textures | `three/assets/tex/` (legacy spike) | CC0 |
| Flipbook sheets (`*.webp`) | `assets/moba/fb/` | See `assets/moba/LICENSE.txt` |
