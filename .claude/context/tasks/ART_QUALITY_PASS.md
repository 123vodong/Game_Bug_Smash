# Champion Art & Three.js AAA VFX Quality Pass

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Updated:** 2026-12-07
- **Scope:** Team Mode in Phaser 2D and the opt-in Three.js 3D renderer (`?renderer=3d` / `bs.renderer=3d`).

## Active Track Split & Status

| Track | Status | Scope & Production Method |
| --- | --- | --- |
| **Track A: Three.js 3D AAA Skill VFX Rework** | **Active (Spec & Topology Lock Complete; Ready for Phase 1 Infra)** | Code-authored real-time 3D VFX across all **36 champions** and **6 summoner spells** (`208` locked distinct silhouettes) under `threejs-aaa-vfx-builder` and [Master Technical Spec](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md). |
| **Track B: 2D Portraits & HUD Skill Icons** | **Deferred (Inventory Verified; Pilot Brief Ready)** | Artist-commissioned RGBA PNG portrait and Q/W/E/R HUD icons (`cleaner` / Mop 5-file pilot). No artist/service selected, no assets commissioned, and no production 2D icon art approved. |

The [Three.js practice ground](../../../tools/vfx-lab/cleaner/README.md) opens the game's offline renderer and controls at the former lab URL. The [champion VFX brief directory](../../../tools/vfx-lab/prompts/README.md) and [Master 3D Topology & HDR Palette Matrix](../../../tools/vfx-lab/prompts/MASTER_TOPOLOGY_MATRIX.md) specify idle loops, basic attacks, Q/W/E/R abilities, stance/outcome variants, and summoner spells for the entire 36-champion roster.

---

## Non-Negotiable Constraints (Track A vs. Track B Reconciliation)

1. **Track B (2D Portraits & HUD Icons) -- Strict Ban on Code-Drawn / Glyph Art:**
   - Do not create production 2D champion portraits or HUD skill/item/status icons by hand-writing SVG, raw emoji glyphs, or decorative 2D code drawings.
   - Use zero emoji or text glyphs as final HUD icons. Keep the existing 140 temporary glyph fallbacks only until approved artist-commissioned PNG files replace them.
   - The 4 rejected Pixel SVG prototypes (`pixel-q` through `pixel-r`) are not a style reference or approved output; do not extend that prototype.
   - Coding work for Track B is limited to asset loading, renderer/HUD integration, technical normalization, fallback/error handling, and QA.

2. **Track A (Three.js 3D Skill VFX) -- Authorized Real-Time Procedural Pipeline:**
   - Real-time 3D VFX under `src/three/` are explicitly **authorized** to use code-authored procedural 3D geometry (`vfx-kit/VfxGeometry.js`), NaN-safe custom GLSL shaders (`vfx-kit/VfxShaders.js`), startup-baked procedural `DataTexture` atlases (`4` shared textures: noise, curl flowmap, smoke puff, star glint), `InstancedMesh` pools, 2-pass `DepthTexture` soft particles and floor/character contact rims (`DEPTH_FADE_GLSL`), `HalfFloatType` MSAA selective `UnrealBloomPass` (`threshold >= 1.05`, bloom strictly on hottest cores), and `ImpactPostPass` optical shockwaves/lensing under `threejs-aaa-vfx-builder`.
   - Zero client build step: all Track A code MUST ship as plain browser ES modules (`.js`) targeting vendored Three.js r160 (`src/three/vendor/`) with zero external network fetches at runtime.

3. **Shared Gameplay Fairness, Theme, and Governance Constraints:**
   - **Authoritative Parity:** Preserve authoritative hitboxes, server/offline simulation timing (`server/game/moba/`, `src/entities/moba/OfflineSim.js`), and readable gameplay telegraphs (`src/three/fx/telegraph.js` remains the fairness baseline). Decorative VFX must never delay, alter, or obscure hitboxes.
   - **Bug & Programmer-Office Theme Mandate:** Per `.agents/rules/keep-bug-theme.md`, every 3D VFX silhouette must read as software engineering tooling, office hardware, network/compiler artifacts, or bug combat. Generic fantasy fireballs, arcane runes, or recolored flat spinning circles are forbidden. World dev props, bug bestiary units, and champion gear must stay legible.
   - **Spending & Review Gate:** Do not upload project files, add credentials, spend credits, or start any paid external service without Duke's explicit approval. Human review and in-game acceptance are mandatory for both tracks.

---

## Track A: Three.js AAA VFX Rework Contract & 2-Phase Plan

Canonical documentation:
- Master Technical Specification: [2026-12-07-threejs-aaa-vfx-rework.md](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
- Global Silhouette & HDR Palette Lock: [MASTER_TOPOLOGY_MATRIX.md](../../../tools/vfx-lab/prompts/MASTER_TOPOLOGY_MATRIX.md)
- Champion Brief Directory (36 champions + `spells.md`): [tools/vfx-lab/prompts/README.md](../../../tools/vfx-lab/prompts/README.md)

### Core Quality & Budget Contract

- **5-Beat Choreography on Every Spell:**
  1. **Anticipation / Buildup** (15-25%, compressed to 30-50ms for instant casts): bone/socket-anchored charge (`weapon_tip`, `hand_r`, `hand_l`, `chest`, `head`, `feet`), inward suction glints, reactive Fresnel rim pulse, recoil lean.
  2. **Telegraph** (10-20% or authoritative `delay` / `windup`): preserved `telegraph.js` footprint plus crisp themed SDF perimeter bezel.
  3. **Pre-Impact Hold + Impact Climax**: mandatory **50-110ms** stillness/implosion dip followed by a 1-3 frame HDR climax (`2.2-3.0x` core), optical `ImpactPostPass` radial shockwave, brief pooled `PointLight`, and optional impact frame (clamped off under `setReducedMotion(true)`).
  4. **Sustained Payload** (30-45% or authoritative `ms` duration): 3-5 layered authored 3D primitives with dark contrast backing, curl-flowmap erosion, instanced debris, and `DEPTH_FADE_GLSL` floor/character contact rims.
  5. **Cooling Embers / Aftermath** (15-25%, 400-1200ms tail): thresholded alpha-erosion dissolve, drifting embers/motes, and monotonic `PointLight` decay to `0.0`.

- **208 Unique 3D Silhouettes (Zero Shared Shapes):**
  - **208 locked VFX entries** across 12 AAA topology families (`Linear Rail`, `Angular Cone`, `Orthogonal Cage`, `Spline Tendrils`, `Catenary Chains`, `Cresting Wave`, `Flocking Swarm`, `Architectural Drop`, `Curved Refractive Dome/Wall`, `Gravitational Singularity`, `Fault-Line Rupture`, `Stepped Fractal Arcs`):
    - `36` champion basic attacks (`AA`)
    - `144` base Q/W/E/R champion abilities + `22` stance/outcome variants (`cleaner` +3, `dev` +6, `barista` +4, `ledger` +3, `arch` +4, `cloudy` +2) = `166` active champion skill VFX
    - `6` summoner spells (`flash`, `heal`, `ghost`, `barrier`, `ignite`, `smite`)
  - Every entry enforces a 3-value HDR palette (`Dark < 0.35` / `Mid 0.50-0.95` / `Hot Core > 1.05`).

- **Hard Performance & Memory Budgets:**
  - **Extra VFX draw calls (peak 5v5 delta over idle):** `<= 45` on desktop (`high`), `<= 20` on mobile (`med` / `low`).
  - **Shared baked procedural textures:** `4` total baked once at init (`<= 384px` desktop, `<= 256px` mobile; zero runtime fetches).
  - **Pooled dynamic `PointLight`s:** `<= 3` on desktop, `0-1` on mobile (`0.0` intensity at rest).
  - **Selective HDR Bloom:** `HalfFloatType` MSAA `EffectComposer` with `UnrealBloomPass` at `threshold >= 1.05` (target `1.06`), `radius 0.28`, `strength 0.32` (dynamic peak `<= 0.55`). Effects must read crisply with bloom disabled.
  - **Mobile Depth Fallback:** `DepthTexture` pre-pass enabled on desktop (`uHasDepth = 1.0`, `opaqueGroup` only with `vfxRootGroup.visible = false` to prevent WebGL2 feedback loops) and cleanly disabled on mobile (`uHasDepth = 0.0` shader fallback).
  - **Zero-Allocation, NaN-Safe GLSL, Seeded Determinism:** Zero `new THREE.*` allocations per cast/frame; guarded `pow(max(0.0001, x), p)` and `normalize(v + vec3(1e-5))` across all shaders; zero `Math.random()` inside VFX code (use `createSeededRng`).

- **Motion Verification & Acceptance Gate:**
  - Unpaused multi-beat Playwright capture (`seed(42)`) across Anticipation, Telegraph, Pre-Impact Hold, Impact Climax (side-by-side **Bloom ON** vs. **Bloom OFF**), Sustained Payload, and Cooling Aftermath.
  - Verify `setReducedMotion(true)` suppresses impact-frame flash/shake while preserving 3D silhouettes and telegraphs.
  - Verify `gl.info.render.calls` idle vs. peak draw-call delta meets `<= 45` desktop / `<= 20` mobile caps.
  - Verify zero WebGL console warnings/errors, zero NaN bloom blackouts, and zero resource leaks (`geometries` / `textures` delta `=== 0` after 100-cast stress test; `PointLight` and `ImpactPostPass` uniforms return to `0.0`).
  - Pass repository syntax and server tests via `npm run check`.

### 2-Phase Execution Plan

1. **Phase 1: Shared VFX Infrastructure & Pilot Verification (Blocking Gate)**
   - Port plain-JS `src/three/fx/vfx-kit/` (`VfxTimeline.js`, `ProceduralVfxTextures.js`, `VfxGeometry.js`, `VfxShaders.js`, `ImpactPostPass.js`, `index.js` pool registry).
   - Refactor `src/three/core/Renderer.js` (`opaqueGroup` / `vfxRootGroup` split, WebGL2 `DepthTexture` pre-pass, `HalfFloatType` MSAA `EffectComposer` + `UnrealBloomPass` + `OutputPass` + `ImpactPostPass`) and fix `src/three/core/Quality.js` tiering (`high` / `med` / `low` defaults and auto-downgrade).
   - Implement the 6-socket bone anchor API (`weapon_tip`, `hand_r`, `hand_l`, `chest`, `head`, `feet`), reactive Fresnel rim pulse, and cast-recoil hook in `src/three/units/`.
   - Patch `shapes.js` / `particles.js` for NaN safety and seeded RNG; gate legacy `skill-presentation.js` / `signature-layers.js` / `sprites.cast` whenever a skill declares `upgraded: true`; wire `window.__three.fxDebug` deterministic QA hooks and verify in the practice harness before Phase 2 starts.

2. **Phase 2: 6 Disjoint Parallel Subagent Batches (36 Champions + 6 Summoner Spells)**
   - Shared infrastructure files are frozen after Phase 1 sign-off. Each parallel subagent may edit only its assigned `src/three/fx/skills/<id>.js` files:
     - **Batch 1 (Core Mages & Marksmen):** `pixel`, `tester`, `model`, `appdev`, `cache`, `lint`
     - **Batch 2 (Core Tanks, Fighters & Assassins):** `stack`, `zero`, `guard`, `courier`, `dev`, `sprint`
     - **Batch 3 (Core Supports & Specialists):** `ops`, `cleaner`, `embedded`, `hr`, `barista`, `oncall`
     - **Batch 4 (Expansion Frontline & Skirmishers):** `lex`, `closer`, `growth`, `ledger`, `roadmap`, `em`
     - **Batch 5 (Expansion Mages, Assassins & Supports):** `wire`, `mod`, `recruiter`, `arch`, `viral`, `aide`
     - **Batch 6 (Expansion Marksmen, Utility & Summoner Spells):** `indie`, `cloudy`, `router`, `cabler`, `clip`, `ticket` + `spells.js` (`flash`, `heal`, `ghost`, `barrier`, `ignite`, `smite`)

---

## Verified 36-Champion Implementation Inventory (2026-12-07)

Generated from the current champion data and renderer registries on 2026-12-07 via `node tools/audit_art_inventory.mjs`. Re-run `node tools/audit_art_inventory.mjs` to refresh the QWER audit snapshot.

- **Roster totals:** **36 champions**, **144 base QWER skill slots** (+ `22` stance/outcome variants = `166` active skill VFX + `36` basic attacks + `6` summoner spells = **208 locked 3D VFX entries**).
- **2D character look:** the roster shares stickman pose SVGs; `src/entities/moba/looks.js` builds per-champion costume parts and circular portraits as canvas textures (with temporary glyph fallback before stickman textures load).
- **3D character rigs (36 total):**
  - **16 shared KayKit GLB rigs:** `pixel`, `stack`, `zero`, `model`, `guard`, `courier`, `dev`, `sprint`, `hr`, `closer`, `wire`, `ledger`, `roadmap`, `recruiter`, `arch`, `cabler` (`Knight`, `Barbarian`, `Mage`, `Rogue`, `Skeleton_Warrior`, `Skeleton_Mage`, `Skeleton_Rogue`, `Skeleton_Minion`).
  - **1 custom GLB rig:** `cleaner` (Mop via `mop.glb`, with `ProcRig` `P:round` fallback).
  - **19 procedural `ProcRig` rigs:** `ops`, `tester`, `embedded`, `appdev`, `cache`, `lint`, `barista`, `oncall`, `lex`, `growth`, `indie`, `mod`, `cloudy`, `router`, `em`, `viral`, `clip`, `ticket`, `aide` (`P:robot`, `P:robot:dome`, `P:round`, `P:tall`, `P:tall:hood`, `P:block`).
- **HUD skill icons (Track B):** `144` QWER slots total -- `4` rejected Pixel SVG prototypes (`pixel-q`..`pixel-r` via `iconKey`) and `140` temporary glyph fallbacks across both HUDs.
- **VFX code coverage (Track A baseline):** `144/144` slots have a 2D style key and `144/144` slots have an existing 3D per-skill handler (`src/three/fx/skills/<id>.js`). Current 3D handlers represent pre-rework code coverage; each module will set `upgraded: true` as Track A Phase 2 completes.

| # | Champion (`id`) | 3D Rig | Q/W/E/R HUD Icons (Track B) | 2D Style Keys (Q/W/E/R) | 3D Handlers | VFX Brief (Track A) |
| :---: | --- | --- | --- | --- | :---: | --- |
| 1 | Pixel (`pixel`) | KayKit GLB (`Mage`) | `SVG* (pixel-q)` / `SVG* (pixel-w)` / `SVG* (pixel-e)` / `SVG* (pixel-r)` | `laserFence` / `pixelOrb` / `rewind` / `pixelWipe` | 4/4 | [pixel.md](../../../tools/vfx-lab/prompts/pixel.md) |
| 2 | Stack (`stack`) | KayKit GLB (`Knight`) | glyph fallback (4/4) | `hook` / `accessToggle` / `portal` / `rowLift` | 4/4 | [stack.md](../../../tools/vfx-lab/prompts/stack.md) |
| 3 | Ops (`ops`) | ProcRig (`P:robot`) | glyph fallback (4/4) | `scan` / `tether` / `swap` / `blueGreen` | 4/4 | [ops.md](../../../tools/vfx-lab/prompts/ops.md) |
| 4 | Tester (`tester`) | ProcRig (`P:block`) | glyph fallback (4/4) | `sniperCharge` / `drone` / `vault` / `snipeGlobal` | 4/4 | [tester.md](../../../tools/vfx-lab/prompts/tester.md) |
| 5 | Zero (`zero`) | KayKit GLB (`Skeleton_Rogue`) | glyph fallback (4/4) | `shadowCast` / `shadowSwap` / `bladeSpin` / `suppressStrike` | 4/4 | [zero.md](../../../tools/vfx-lab/prompts/zero.md) |
| 6 | Model (`model`) | KayKit GLB (`Skeleton_Mage`) | glyph fallback (4/4) | `dataSphere` / `orbShield` / `forestWall` / `singularity` | 4/4 | [model.md](../../../tools/vfx-lab/prompts/model.md) |
| 7 | Brick (`guard`) | KayKit GLB (`Skeleton_Warrior`) | glyph fallback (4/4) | `bashCharge` / `badgeCheck` / `barricade` / `lockdown` | 4/4 | [guard.md](../../../tools/vfx-lab/prompts/guard.md) |
| 8 | Mop (`cleaner`) | Custom GLB (`mop.glb`) | glyph fallback (4/4) | `broomCone` / `gearSwitch` / `dash:skid, zone:puddle` / `mopSpin` | 4/4 | [cleaner.md](../../../tools/vfx-lab/prompts/cleaner.md) |
| 9 | Rush (`courier`) | KayKit GLB (`Rogue`) | glyph fallback (4/4) | `tirePhase` / `pickup` / `deliver` / `rushHour` | 4/4 | [courier.md](../../../tools/vfx-lab/prompts/courier.md) |
| 10 | Volt (`embedded`) | ProcRig (`P:robot:dome`) | glyph fallback (4/4) | `turretDeploy` / `overclockTurrets` / `ventRing` / `chainBlast` | 4/4 | [embedded.md](../../../tools/vfx-lab/prompts/embedded.md) |
| 11 | Patch (`dev`) | KayKit GLB (`Barbarian`) | glyph fallback (4/4) | `arcSwing` / `checkout` / `branch` / `mergeLock` | 4/4 | [dev.md](../../../tools/vfx-lab/prompts/dev.md) |
| 12 | Swipe (`appdev`) | ProcRig (`P:block`) | glyph fallback (4/4) | `notif` / `burstUpdate` / `swipeReload` / `storeLaunch` | 4/4 | [appdev.md](../../../tools/vfx-lab/prompts/appdev.md) |
| 13 | Sprint (`sprint`) | KayKit GLB (`Skeleton_Minion`) | glyph fallback (4/4) | `standup` / `timebox` / `leapGhost` / `rally` | 4/4 | [sprint.md](../../../tools/vfx-lab/prompts/sprint.md) |
| 14 | Cache (`cache`) | ProcRig (`P:block`) | glyph fallback (4/4) | `batch` / `echoArm` / `failoverBlink` / `tableScan` | 4/4 | [cache.md](../../../tools/vfx-lab/prompts/cache.md) |
| 15 | Hira (`hr`) | KayKit GLB (`Mage`) | glyph fallback (4/4) | `charmInvite` / `buddyLink` / `policy` / `allHands` | 4/4 | [hr.md](../../../tools/vfx-lab/prompts/hr.md) |
| 16 | Lint (`lint`) | ProcRig (`P:tall`) | glyph fallback (4/4) | `pinNit` / `pinBlock` / `pinSuggest` / `resolveBurst` | 4/4 | [lint.md](../../../tools/vfx-lab/prompts/lint.md) |
| 17 | Brew (`barista`) | ProcRig (`P:round`) | glyph fallback (4/4) | `espressoSpray` / `milkSteam` / `syrup` / `serve` | 4/4 | [barista.md](../../../tools/vfx-lab/prompts/barista.md) |
| 18 | Pager (`oncall`) | ProcRig (`P:tall:hood`) | glyph fallback (4/4) | `pingHop` / `pageWave` / `postmortem` / `rollback` | 4/4 | [oncall.md](../../../tools/vfx-lab/prompts/oncall.md) |
| 19 | Lex (`lex`) | ProcRig (`P:block`) | glyph fallback (4/4) | `crossExam` / `exhibitPin` / `subpoena` / `closingArg` | 4/4 | [lex.md](../../../tools/vfx-lab/prompts/lex.md) |
| 20 | Closer (`closer`) | KayKit GLB (`Rogue`) | glyph fallback (4/4) | `lungeChain` / `leadSpend` / `counteroffer` / `seasonClose` | 4/4 | [closer.md](../../../tools/vfx-lab/prompts/closer.md) |
| 21 | Growth (`growth`) | ProcRig (`P:tall:hood`) | glyph fallback (4/4) | `growthHack` / `trackTag` / `viralCharge` / `hockeyStick` | 4/4 | [growth.md](../../../tools/vfx-lab/prompts/growth.md) |
| 22 | Wire (`wire`) | KayKit GLB (`Mage`) | glyph fallback (4/4) | `sketchLine` / `guideLine` / `loFiFilter` / `artboardDrop` | 4/4 | [wire.md](../../../tools/vfx-lab/prompts/wire.md) |
| 23 | Indie (`indie`) | ProcRig (`P:round`) | glyph fallback (4/4) | `tumble` / `crashReport` / `savePoint` / `goldMaster` | 4/4 | [indie.md](../../../tools/vfx-lab/prompts/indie.md) |
| 24 | Mod (`mod`) | ProcRig (`P:robot`) | glyph fallback (4/4) | `flagPin` / `ruleWall` / `muteHammer` / `noFlyZone` | 4/4 | [mod.md](../../../tools/vfx-lab/prompts/mod.md) |
| 25 | Ledger (`ledger`) | KayKit GLB (`Knight`) | glyph fallback (4/4) | `auditLine` / `ledgerClose` / `interestAura` / `foreclose` | 4/4 | [ledger.md](../../../tools/vfx-lab/prompts/ledger.md) |
| 26 | Roadmap (`roadmap`) | KayKit GLB (`Knight`) | glyph fallback (4/4) | `stickyNote` / `milestoneFlag` / `pivotBack` / `deadlineRush` | 4/4 | [roadmap.md](../../../tools/vfx-lab/prompts/roadmap.md) |
| 27 | Recruiter (`recruiter`) | KayKit GLB (`Skeleton_Rogue`) | glyph fallback (4/4) | `coldCall` / `nonCompete` / `poach` / `headhunted` | 4/4 | [recruiter.md](../../../tools/vfx-lab/prompts/recruiter.md) |
| 28 | Arch (`arch`) | KayKit GLB (`Mage`) | glyph fallback (4/4) | `monolith` / `eventBus` / `breaker` / `cloudMigrate` | 4/4 | [arch.md](../../../tools/vfx-lab/prompts/arch.md) |
| 29 | Cloudy (`cloudy`) | ProcRig (`P:robot:dome`) | glyph fallback (4/4) | `autoscale` / `regionSwitch` / `spotHop` / `loadSpike` | 4/4 | [cloudy.md](../../../tools/vfx-lab/prompts/cloudy.md) |
| 30 | Router (`router`) | ProcRig (`P:block`) | glyph fallback (4/4) | `pingBurst` / `portScan` / `networkPort` / `broadcast` | 4/4 | [router.md](../../../tools/vfx-lab/prompts/router.md) |
| 31 | EM (`em`) | ProcRig (`P:tall`) | glyph fallback (4/4) | `actionItem` / `pepTalk` / `reviewCharge` / `oneOnOneRing` | 4/4 | [em.md](../../../tools/vfx-lab/prompts/em.md) |
| 32 | Cabler (`cabler`) | KayKit GLB (`Rogue`) | glyph fallback (4/4) | `grappleLine` / `zipTie` / `staticShock` / `liveWire` | 4/4 | [cabler.md](../../../tools/vfx-lab/prompts/cabler.md) |
| 33 | Viral (`viral`) | ProcRig (`P:round`) | glyph fallback (4/4) | `hotTakeCharge` / `hashtag` / `clickbait` / `goingViral` | 4/4 | [viral.md](../../../tools/vfx-lab/prompts/viral.md) |
| 34 | Clip (`clip`) | ProcRig (`P:block`) | glyph fallback (4/4) | `coldOpen` / `ringLightPet` / `jumpCut` / `goLive` | 4/4 | [clip.md](../../../tools/vfx-lab/prompts/clip.md) |
| 35 | Ticket (`ticket`) | ProcRig (`P:robot:dome`) | glyph fallback (4/4) | `escalateHook` / `remoteSession` / `raiseTicket` / `majorIncident` | 4/4 | [ticket.md](../../../tools/vfx-lab/prompts/ticket.md) |
| 36 | Aide (`aide`) | ProcRig (`P:tall`) | glyph fallback (4/4) | `oooReply` / `coffeeRun` / `plusOne` / `clearSchedule` | 4/4 | [aide.md](../../../tools/vfx-lab/prompts/aide.md) |

Icon and style columns are ordered Q/W/E/R. `SVG*` marks the 4 rejected Pixel SVG prototypes (with glyph fallbacks in data); `glyph fallback` denotes the 140 temporary HUD icon glyphs pending Track B PNG replacement. `4/4` 3D handlers denote baseline code coverage, not Track A completion. Shared summoner spell briefs live in [spells.md](../../../tools/vfx-lab/prompts/spells.md).

---

## Track B: Deferred 2D Portrait & HUD Icon Pilot -- Mop (`cleaner`)

This deferred track covers commissioned 2D portrait and HUD icon production and integration only. It is independent of Track A's real-time 3D VFX rework and does **not** cover 3D body models or 3D shaders.

Mop (`cleaner`) is the representative icon pilot because Q is a cone/AoE, W is a stance swap, E is a dash/puddle or bubble, and R is a persistent zone.

| File | Runtime Contract |
| --- | --- |
| `assets/moba/champions/cleaner/portrait.png` | 512x512 RGBA PNG; square source with a circle-safe bust composition and transparent outside background |
| `assets/moba/champions/cleaner/icons/q.png` | 128x128 RGBA PNG; transparent background; readable at 32x32 |
| `assets/moba/champions/cleaner/icons/w.png` | Same icon contract |
| `assets/moba/champions/cleaner/icons/e.png` | Same icon contract |
| `assets/moba/champions/cleaner/icons/r.png` | Same icon contract |

- Use the repository's root `assets/` path, not a new `public/` tree.
- Create `assets/moba/champions/cleaner/manifest.json` recording creator/source, license, dimensions, technical-check status, and approval status for each file. Keep editable source files beside the exports.
- Icons must communicate the ability visually without letters, raw glyph characters, or a colored square alone.
- Reuse the same portrait and icons in both Phaser 2D and Three.js 3D HUDs, mask the portrait to the existing circular frame, and verify readability at actual HUD size.

### Track B Production & Human Acceptance Gate

- Scenario is only a candidate for an artist-directed trial, not a selected provider. Verify current pricing, commercial rights, and data handling before use; do not assume free credits grant shipping rights.
- Begin this five-file Mop batch only after Duke approves the provider/cost or supplies an artist's files.
- Accept the pilot only when a human art reviewer and Duke approve the source, all five PNG files pass dimension/alpha/license checks, and the portrait/icons read cleanly in both Phaser and Three.js at normal gameplay size. Missing or failed files must be reported during integration; temporary glyph fallbacks are never acceptance.

---

## Code & Spec References

- **Track A Master Spec:** `docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`
- **Track A Global Topology & HDR Palette Matrix:** `tools/vfx-lab/prompts/MASTER_TOPOLOGY_MATRIX.md`
- **Track A Champion & Spell Brief Directory:** `tools/vfx-lab/prompts/README.md`
- **Three.js Renderer & Quality Pipeline:** `src/three/core/Renderer.js`, `src/three/core/Quality.js`
- **Three.js FX Router & Per-Skill Handlers:** `src/three/fx/router.js`, `src/three/fx/skills/`
- **3D Body Rigs & Appearance Mapping:** `src/three/units/champions.js`, `src/three/units/proc.js`
- **Champion Data & 2D Style Keys:** `shared/moba/champions.js`, `src/entities/moba/SkillFx.js`, `src/entities/moba/MobaFx.js`
- **2D Body & Portrait Rendering:** `src/entities/moba/looks.js`
- **Reproducible Inventory Audit:** `tools/audit_art_inventory.mjs`
- **Asset Pipeline & Provenance:** `.claude/skills/create-game-assets/SKILL.md`
