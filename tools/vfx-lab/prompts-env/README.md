# Three.js AAA Environment, Character & UX Architecture Directory

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Art Direction:** [`00_MASTER_3D_ART_DIRECTION.md`](./00_MASTER_3D_ART_DIRECTION.md)  
**Character Silhouette Matrix:** [`05_CHARACTER_SILHOUETTE_MATRIX.md`](./05_CHARACTER_SILHOUETTE_MATRIX.md)  
**Animation Architecture:** [`06_CHARACTER_ANIMATIONS.md`](./06_CHARACTER_ANIMATIONS.md)  
**Companion VFX Directory:** [`../prompts/README.md`](../prompts/README.md) | [`../prompts/MASTER_TOPOLOGY_MATRIX.md`](../prompts/MASTER_TOPOLOGY_MATRIX.md)

---

## How to Use These Specifications

This directory is the single source of visual, structural, character-rigging, animation, HUD, audio, and QA specifications for upgrading Bug Smash's opt-in Three.js r160 renderer (`src/three/`) from prototype primitives to cohesive browser-native AAA presentation.

1. **Follow the Phased Build Order (`00` -> `09`):** Establish shared lighting, `RoomEnvironment` IBL, and PBR material discipline before authoring world terrain, structures, character silhouettes, animations, HUD polish, audio feedback, and deployed gameplay objects.
2. **Eliminate Recolored Box Clones:** Every champion brief under `./champions/<id>.md` MUST conform to its locked body-proportion archetype (`A1_BULWARK` through `A8_MOBILITY_RIDER`) in [`05_CHARACTER_SILHOUETTE_MATRIX.md`](./05_CHARACTER_SILHOUETTE_MATRIX.md) and state-machine contract in [`06_CHARACTER_ANIMATIONS.md`](./06_CHARACTER_ANIMATIONS.md).
3. **Preserve 100% Phase 1 VFX Socket Parity:** Every character model upgrade MUST expose the exact Unified 6-Socket API (`weapon_tip`, `hand_r`, `hand_l`, `chest`, `head`, `feet`) and Reactive Fresnel Rim (`uRimColor` / `uRimIntensity`, cache key `bs-champ-rim-v1`) so all 36 shipped VFX modules in `src/three/fx/skills/*.js` remain anchored without drift.
4. **Enforce Programmer-Office Theme & Static Browser Budgets:** Every world prop, structure, bug creep, champion outfit, and HUD vector icon MUST preserve Bug Smash's developer-office bug-smashing identity (`.agents/rules/keep-bug-theme.md`), zero raw text emojis in UI controls, plain ES-module browser compatibility (no build step), and strict triangle/draw-call budgets across `high` / `med` / `low` quality presets.

---

## Core Architecture Specifications (`00` through `09`)

| Doc | Specification | Target Code Files | Responsible Skill | Phase |
| :---: | --- | --- | --- | :---: |
| `00` | [`00_MASTER_3D_ART_DIRECTION.md`](./00_MASTER_3D_ART_DIRECTION.md) | `src/three/core/Renderer.js`, `src/three/core/Quality.js`, `src/three/world/util.js` | `threejs-aaa-graphics-builder` | Phase 0 (Foundation) |
| `01` | [`01_LIGHTING_AND_DEPTH.md`](./01_LIGHTING_AND_DEPTH.md) | `src/three/world/lights.js`, `src/three/core/Renderer.js`, `src/three/core/Camera.js` | `threejs-aaa-graphics-builder` | Phase 1 (Atmosphere) |
| `02` | [`02_GROUND_RIVER_AND_OUTSKIRTS.md`](./02_GROUND_RIVER_AND_OUTSKIRTS.md) | `src/three/world/ground.js`, `src/three/world/outskirts.js`, `src/three/world/index.js` | `threejs-aaa-graphics-builder` | Phase 1 (World Base) |
| `03` | [`03_WALLS_BUSHES_AND_PROPS.md`](./03_WALLS_BUSHES_AND_PROPS.md) | `src/three/world/walls.js`, `src/three/world/codewalls.js`, `src/three/world/bushes.js`, `src/three/world/props.js`, `src/three/world/camps.js`, `src/three/world/relics.js` | `threejs-aaa-graphics-builder` | Phase 2 (World Dressing) |
| `04` | [`04_STRUCTURES_AND_BUG_BESTIARY.md`](./04_STRUCTURES_AND_BUG_BESTIARY.md) | `src/three/units/structures.js`, `src/three/units/bugs.js`, `src/three/world/epics.js`, `src/three/units/instanced.js`, `src/three/units/geo.js` | `threejs-aaa-graphics-builder` | Phase 2 (Entities) |
| `05` | [`05_CHARACTER_SILHOUETTE_MATRIX.md`](./05_CHARACTER_SILHOUETTE_MATRIX.md) | `src/three/units/proc.js`, `src/three/units/gear.js`, `src/three/units/champions.js` | `threejs-aaa-graphics-builder` | Phase 3 (Champions) |
| `06` | [`06_CHARACTER_ANIMATIONS.md`](./06_CHARACTER_ANIMATIONS.md) | `src/three/units/proc.js`, `src/three/units/champions.js`, `src/three/assets/skill-assets.js`, `src/three/hud/champ-stage3d.js` | `threejs-gameplay-systems` + `threejs-aaa-graphics-builder` | Phase 3 (Animation) |
| `07` | [`07_IN_MATCH_HUD_AND_ICONS.md`](./07_IN_MATCH_HUD_AND_ICONS.md) | `src/three/hud/hud.js`, `src/three/hud/hud-lol.css`, `src/three/hud/minimap.js`, `src/three/hud/nameplates.js`, `src/three/hud/shop.js`, `src/three/hud/select-icons.js`, `src/three/units/hpbars.js`, `src/three/units/icons.js` | `threejs-game-ui-designer` | Phase 4 (UI & HUD) |
| `08` | [`08_GAME_FEEL_AUDIO_AND_QA_SCORECARD.md`](./08_GAME_FEEL_AUDIO_AND_QA_SCORECARD.md) | `src/three/core/Camera.js`, `src/three/core/Clock.js`, `src/three/practice.js`, `src/systems/AudioManager.js`, `tools/vfx-lab/` | `threejs-gameplay-systems` + `threejs-audio-generator` + `threejs-qa-release` | Phase 5 (Feel & QA) |
| `09` | [`09_DEPLOYED_OBJECTS_TRAPS_AND_STATUS_VFX.md`](./09_DEPLOYED_OBJECTS_TRAPS_AND_STATUS_VFX.md) | `src/three/fx/objects.js`, `src/three/fx/objects/builders-*.js`, `src/three/fx/statusfx.js`, `src/three/fx/telegraph.js`, `src/three/fx/turret-burst.js` | `threejs-aaa-graphics-builder` + `threejs-aaa-vfx-builder` | Phase 5 (Deployed FX) |

---

## 36-Champion Model & Animation Brief Index (Batches 1-6)

Batch grouping matches [`../prompts/README.md`](../prompts/README.md) 1:1. Each champion links to both its **3D Model & Animation Brief** (`./champions/<id>.md`) and its shipped **5-Beat VFX Brief** (`../prompts/<id>.md`).

### Batch 1 — Core Original Roster

| # | Model & Anim Brief | VFX Brief | Champion (`id`) | Role / Lane | Archetype | Signature Isometric Silhouette Anchor |
| :---: | --- | --- | --- | --- | --- | --- |
| 1 | [`pixel.md`](./champions/pixel.md) | [`pixel.md`](../prompts/pixel.md) | Pixel (`pixel`) | Mage / mid | `A4_COAT_MAGE` | Tilted beret + split cyan cardigan + stylus wand + orbiting CSS box |
| 2 | [`stack.md`](./champions/stack.md) | [`stack.md`](../prompts/stack.md) | Stack (`stack`) | Tank / top | `A1_BULWARK` | Yellow hardhat + server pauldrons + 3-tier database maul + rack shield |
| 3 | [`ops.md`](./champions/ops.md) | [`ops.md`](../prompts/ops.md) | Ops (`ops`) | Support / support | `A6_PACK_SUPPORT` | Hi-vis vest + headlamp + YAML med-server backpack + pipe wrench |
| 4 | [`tester.md`](./champions/tester.md) | [`tester.md`](../prompts/tester.md) | Tester (`tester`) | Marksman / bot | `A5_MARKSMAN` | Cyan QA visor + caliper sniper rail + shoulder Scout Drone pod |
| 5 | [`zero.md`](./champions/zero.md) | [`zero.md`](../prompts/zero.md) | Zero (`zero`) | Assassin / jungle | `A3_PHANTOM` | Stealth cyber-hoodie + half-mask + split data scarf + twin hex daggers |
| 6 | [`model.md`](./champions/model.md) | [`model.md`](../prompts/model.md) | Model (`model`) | Controller / mid | `A4_COAT_MAGE` | Analyst glasses + teal trench coat + chart wand + 3 orbiting tensor orbs |

### Batch 2 — Stances, Turrets & Multi-Kit Champions

| # | Model & Anim Brief | VFX Brief | Champion (`id`) | Role / Lane | Archetype | Signature Isometric Silhouette Anchor |
| :---: | --- | --- | --- | --- | --- | --- |
| 7 | [`guard.md`](./champions/guard.md) | [`guard.md`](../prompts/guard.md) | Brick (`guard`) | Tank / top | `A1_BULWARK` | Security cap + riot shoulder pads + flashlight baton + clipboard shield |
| 8 | [`cleaner.md`](./champions/cleaner.md) | [`cleaner.md`](../prompts/cleaner.md) | Mop (`cleaner`) | Mage / mid | `A8_MOBILITY_RIDER` | Bandana + janitor apron + Wet-Floor sign pack + switchable Mop/Bucket |
| 9 | [`courier.md`](./champions/courier.md) | [`courier.md`](../prompts/courier.md) | Rush (`courier`) | Jungler / jungle | `A8_MOBILITY_RIDER` | Orange crash helmet + electric kick-scooter + insulated thermal box pack |
| 10 | [`embedded.md`](./champions/embedded.md) | [`embedded.md`](../prompts/embedded.md) | Volt (`embedded`) | Support / support | `A7_CHASSIS_MECH` | Oscilloscope glass dome + brass goggles + PCB hover base + solder lance |
| 11 | [`dev.md`](./champions/dev.md) | [`dev.md`](../prompts/dev.md) | Patch (`dev`) | Fighter / top | `A2_STRIKER` | Dev headset + purple rolled-sleeve hoodie + 17-inch armored battle-laptop |
| 12 | [`appdev.md`](./champions/appdev.md) | [`appdev.md`](../prompts/appdev.md) | Swipe (`appdev`) | Marksman / bot | `A5_MARKSMAN` | Magenta beanie + streetwear tee + smartphone rail launcher + icon arc |

### Batch 3 — Systems, Pins & Mixology

| # | Model & Anim Brief | VFX Brief | Champion (`id`) | Role / Lane | Archetype | Signature Isometric Silhouette Anchor |
| :---: | --- | --- | --- | --- | --- | --- |
| 13 | [`sprint.md`](./champions/sprint.md) | [`sprint.md`](../prompts/sprint.md) | Sprint (`sprint`) | Jungler / jungle | `A2_STRIKER` | Amber headband + athletic polo + sprint-board pack + giant stopwatch |
| 14 | [`cache.md`](./champions/cache.md) | [`cache.md`](../prompts/cache.md) | Cache (`cache`) | Marksman / bot | `A5_MARKSMAN` | Backward snapback + plaid flannel + USB-C SSD carbine + NVMe sling |
| 15 | [`hr.md`](./champions/hr.md) | [`hr.md`](../prompts/hr.md) | Hira (`hr`) | Support / support | `A6_PACK_SUPPORT` | Hair bun + coral blazer + personnel-folio pack + glowing clipboard staff |
| 16 | [`lint.md`](./champions/lint.md) | [`lint.md`](../prompts/lint.md) | Lint (`lint`) | Controller / mid | `A4_COAT_MAGE` | Brass monocle + tall terracotta cardigan + red-ink pen spear + pin orbs |
| 17 | [`barista.md`](./champions/barista.md) | [`barista.md`](../prompts/barista.md) | Brew (`barista`) | Support / support | `A6_PACK_SUPPORT` | Tweed flatcap + barista apron + copper espresso boiler pack + shot mug |
| 18 | [`oncall.md`](./champions/oncall.md) | [`oncall.md`](../prompts/oncall.md) | Pager (`oncall`) | Jungler / jungle | `A8_MOBILITY_RIDER` | Forehead sleepmask + rumpled hoodie + spinning strobe pager-antenna pack |

### Batch 4 — Corporate Expansion I

| # | Model & Anim Brief | VFX Brief | Champion (`id`) | Role / Lane | Archetype | Signature Isometric Silhouette Anchor |
| :---: | --- | --- | --- | --- | --- | --- |
| 19 | [`lex.md`](./champions/lex.md) | [`lex.md`](../prompts/lex.md) | Lex (`lex`) | Juggernaut / top | `A1_BULWARK` | Broad pinstripe power-suit + iron-bound legal briefcase + brass gavel |
| 20 | [`closer.md`](./champions/closer.md) | [`closer.md`](../prompts/closer.md) | Closer (`closer`) | Skirmisher / top | `A2_STRIKER` | Open-collar white shirt + teal VIP lanyard + executive stylus blade |
| 21 | [`growth.md`](./champions/growth.md) | [`growth.md`](../prompts/growth.md) | Growth (`growth`) | Jungler / jungle | `A2_STRIKER` | Popped-collar lime hoodie + KPI ultrabook + hockey-stick shoulder fin |
| 22 | [`wire.md`](./champions/wire.md) | [`wire.md`](../prompts/wire.md) | Wire (`wire`) | Mage / mid | `A4_COAT_MAGE` | Round glasses + white architectural coat + drafting wand + wireframe card |
| 23 | [`indie.md`](./champions/indie.md) | [`indie.md`](../prompts/indie.md) | Indie (`indie`) | Marksman / bot | `A3_PHANTOM` | Glowing gaming headphones + unzipped dev hoodie + arcade joystick cannon |
| 24 | [`mod.md`](./champions/mod.md) | [`mod.md`](../prompts/mod.md) | Mod (`mod`) | Warden / support | `A7_CHASSIS_MECH` | Armored sentinel hover-sled + headset visor dome + crimson Ban-Hammer |

### Batch 5 — Corporate Expansion II

| # | Model & Anim Brief | VFX Brief | Champion (`id`) | Role / Lane | Archetype | Signature Isometric Silhouette Anchor |
| :---: | --- | --- | --- | --- | --- | --- |
| 25 | [`ledger.md`](./champions/ledger.md) | [`ledger.md`](../prompts/ledger.md) | Ledger (`ledger`) | Juggernaut / top | `A1_BULWARK` | Green accountant visor + waistcoat + adding-machine maul + vault shield |
| 26 | [`roadmap.md`](./champions/roadmap.md) | [`roadmap.md`](../prompts/roadmap.md) | Roadmap (`roadmap`) | Vanguard / top | `A1_BULWARK` | Wide PM harness + Gantt whiteboard cleaver + neon sticky-note deck |
| 27 | [`recruiter.md`](./champions/recruiter.md) | [`recruiter.md`](../prompts/recruiter.md) | Recruiter (`recruiter`) | Assassin / jungle | `A3_PHANTOM` | High-collar crimson-lined stealth suit + earpiece + attache blade + CVs |
| 28 | [`arch.md`](./champions/arch.md) | [`arch.md`](../prompts/arch.md) | Arch (`arch`) | Artillery / mid | `A4_COAT_MAGE` | Wire-frame glasses + sweeping overcoat + blueprint staff + diagram rings |
| 29 | [`cloudy.md`](./champions/cloudy.md) | [`cloudy.md`](../prompts/cloudy.md) | Cloudy (`cloudy`) | Marksman / bot | `A7_CHASSIS_MECH` | White cloud-pod hover chassis + cyan sky-dome + folding edge/core wings |
| 30 | [`router.md`](./champions/router.md) | [`router.md`](../prompts/router.md) | Router (`router`) | Marksman / bot | `A7_CHASSIS_MECH` | Quad Wi-Fi blade-antenna monolith + tri-wheel base + Cat6 whip launcher |

### Batch 6 — Corporate Expansion III

| # | Model & Anim Brief | VFX Brief | Champion (`id`) | Role / Lane | Archetype | Signature Isometric Silhouette Anchor |
| :---: | --- | --- | --- | --- | --- | --- |
| 31 | [`em.md`](./champions/em.md) | [`em.md`](../prompts/em.md) | EM (`em`) | Warden / top | `A2_STRIKER` | Tall cobalt executive blazer + heavy ultrabook + 1-on-1 calendar tablet |
| 32 | [`cabler.md`](./champions/cabler.md) | [`cabler.md`](../prompts/cabler.md) | Cabler (`cabler`) | Skirmisher / jungle | `A3_PHANTOM` | Amber hardhat + hi-vis vest + dorsal Cat6 cable reel + grapple gun |
| 33 | [`viral.md`](./champions/viral.md) | [`viral.md`](../prompts/viral.md) | Viral (`viral`) | Mage / mid | `A5_MARKSMAN` | Neon-pink streamer headset + selfie-stick smartphone + floating `#` badge |
| 34 | [`clip.md`](./champions/clip.md) | [`clip.md`](../prompts/clip.md) | Clip (`clip`) | Marksman / bot | `A5_MARKSMAN` | Orange headband + tracksuit + shoulder cinema camera + mini Ring Light |
| 35 | [`ticket.md`](./champions/ticket.md) | [`ticket.md`](../prompts/ticket.md) | Ticket (`ticket`) | Catcher / support | `A6_PACK_SUPPORT` | Support headset + cyan polo + dorsal Jira ticket dispenser + reel hook |
| 36 | [`aide.md`](./champions/aide.md) | [`aide.md`](../prompts/aide.md) | Aide (`aide`) | Enchanter / support | `A6_PACK_SUPPORT` | Lavender bun + tailored blazer + schedule/thermos pack + planner grimoire |

---

## Mandatory 6-Section Champion Model & Animation Brief Template Contract

Every champion file created under `tools/vfx-lab/prompts-env/champions/<id>.md` MUST follow this exact 6-section specification structure in strict English (zero Vietnamese characters, zero raw emojis, author `Duke Nguyen (duc.nguyen@onethesis.com)`):

1. **Header, Archetype Lock & Socket Contract**
   - Authoritative metadata from `shared/moba/champions.js` (`id`, `name`, `title`, `role`, `lane`, `attackType`, `atkRange`, `colorHex`, `look` palette).
   - Locked Archetype (`A1`–`A8`), final `[H, W]` scale multiplier, isometric silhouette read summary (18-unit camera zoom), cross-link to `../../prompts/<id>.md`, and explicit verification of all 6 VFX sockets (`weapon_tip`, `hand_r`, `hand_l`, `chest`, `head`, `feet`).
2. **Sculpted 3D Geometry Breakdown & Silhouette Budget**
   - Exact plain-JS Three.js r160 geometry primitives (`LatheGeometry`, beveled `ExtrudeGeometry`, tapered `CylinderGeometry`, capsule limbs — zero un-beveled box clones) per limb group (`torso`, `head`, `armL`, `armR`, `legL`, `legR`, plus archetype secondary node `packRig` / `coatTail` / `orbitFocus` / `chassisBase` / `vehicle`).
   - Explicit triangle count breakdown (`<= 900` tris for `A1`–`A7`, `<= 1200` tris for `A8`), `<= 2-3` draw calls target, and baked vertical vertex-AO gradient range.
3. **3-Role PBR Material & HDR Screen/LED Specification**
   - Exact hex colors and PBR values for **Mat 0 (`matte`)**, **Mat 1 (`metal`)**, and **Mat 2 (`accent`)** with strict idle luminance `< 0.90` (zero idle bloom halo under `threshold: 1.06`) and active cast/stance HDR peak `> 1.15`.
   - Reactive Fresnel rim (`patchChampRim` / `bs-champ-rim-v1`) tint values for hover, stance states, and skill casts.
4. **Signature Weapon, Back/Shoulder Prop & Stance Gear**
   - Detailed 3D construction of `hand_r` primary weapon, `hand_l` off-hand tool/focus, dorsal/shoulder silhouette anchor, and any live stance/buff visual state swaps (`mop`/`bucket`, `main`/`hotfix`/`feature`, `open`/`allies`, `edge`/`core`, passive `orbs` / `package` / `mix` / `budget` indicators).
5. **Full Animation State Machine & 5-Beat VFX Pose Sync**
   - Ground-pinned `IDLE` posture + signature office-prop fidget (`4.5 - 7.5 s` interval).
   - `LOCOMOTION` (Walk / Run / Haste Sprint + secondary spring behavior).
   - `BASIC_ATTACK` 3-beat swing/recoil family (`MELEE_CLEAVE` / `MELEE_JAB` / `MELEE_SLAM` / `RANGED_WAND_CAST` / `RANGED_RIFLE_SNAP` / `HYBRID_MOP_BUCKET`).
   - Per-slot `Q`, `W`, `E`, `R` Cast Archetype (`cast_slam`, `cast_thrust`, `cast_sweep`, `cast_channel`, `cast_dash`) locked to shipped 5-Beat VFX timestamps (`holdDip`, `delay`, `pulseRim`, `triggerCastRecoil`).
   - Reactive states: `HIT_FLINCH`, CC overrides, `RECALL` office-break animation, `STANCE_SWAP` flourish (if applicable), and `DEATH` power-down collapse.
6. **3D Showcase Stage, Quality Tier LOD & Verification Checklist**
   - `champ-stage3d.js` entrance drop-in, turntable fidget, Q/W/E/R preview poses, and Lock-In signature salute.
   - `high` / `med` / `low` (`lite: true` LOD1 `<= 480` tris) degradation rules and `setReducedMotion(true)` clamps.
   - Concrete 5-point visual & technical acceptance checklist (unlit black-fill silhouette test, 6-socket alignment, zero idle bloom, zero per-frame allocations, programmer-office theme lock).
