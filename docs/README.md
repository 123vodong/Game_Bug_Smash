# BUG SMASH: Deadline Hunter — Complete Game Documentation

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)

## Master Architecture & Gameplay Docs

1. [01_GAME_RULES_AND_MECHANICS.md](./01_GAME_RULES_AND_MECHANICS.md) — Physical/Magic/True Damage Formulas, Shred -> Pen Order, Unified CDR, 3-Stage CC DR, Level 1–18 XP & Respawn, Outer T1 Firewall Turret Plating (`0:00–10:00`), Golden Bug Sprint Stacks (`1..4`) & Release Soul, CI Runner (`6:00–13:00`) -> CI Runner Siege Bot, 12 Jungle Camps, Ward Trinket, and Upgraded Bot AI (5-Tier Difficulty, Role-Based Jungling, `WARD_SPOTS` CCTV Warding, 100ms Skillshot Dodging & `OfflineSim` Parity).
2. [02_CHAMPIONS_AND_SKILLS.md](./02_CHAMPIONS_AND_SKILLS.md) — Kit Systems & Wire Contract (v6/v6.1), CC/Delivery States, Visual Recipes, and Core Champion Sheets (live 36-champion roster defined in `shared/moba/champions.js`).
3. [03_ITEMS_AND_PASSIVES.md](./03_ITEMS_AND_PASSIVES.md) — All 41 Items with Basic -> Core Combine Recipes, 41 Full-Color SVG Emblems, LoL Patch 14.19+ Atomic Smart-Buy & 100% Fountain Undo, HUD Item Queue Ring, In-Base Quick-Buy, and Build Recommendations.
4. [04_CODE_AUGMENTS.md](./04_CODE_AUGMENTS.md) — Code Augments v1 (26 Augments, Pick 1 of 3 + Two-Step `60/30/10` Roll, Trigger Rules, 3 Synergies, and 26 Full-Color `48x48` SVG Tier/Synergy Emblems shared across 3D DOM & 2D Phaser).
5. [05_MAP_VISION_SPELLS_AND_NETWORK.md](./05_MAP_VISION_SPELLS_AND_NETWORK.md) — Open Office `6000x6000` Map (20 structures, 50 walls, 34 bushes, 16 verified `WARD_SPOTS`), 6 Full-Color Summoner Spells (D/F), Ward Trinket `[4]` & Server Visibility, Draft Ban-Pick (`ban` phase, Role Tags, `?join=<CODE>`), Additive `TeamState` Fields (`objectivesJson`, `draftMode`, `draftJson`), FoW-Safe Mastery Emote (`Ctrl+6`), `attackMove` `objectivePriority`, Synced Transport Allowlists, and Playtest Telemetry.
6. [06_3D_RENDERER_AND_VFX_ARCHITECTURE.md](./06_3D_RENDERER_AND_VFX_ARCHITECTURE.md) — Smart-Default Three.js r160 3D Renderer (`src/core/RendererPref.js` with WebGL2/software probe & automatic 2D fallback): 2-Pass DepthTexture & HDR Composer, 3D Fog of War & River Wakes, 36 Procedural Champions & 6-Socket Rig, Sculpted CI Runner/Siege Bot & Outer Tower Plating Bars, Zero-Alloc `VfxPool` & Pooled Mastery Crest Billboards, 217 Painted Full-Color SVG Emblems, Mobile Touch Wild Rift Attack Cluster & Drag Ping Wheel, Career Match History (20) & Mastery Lv 1–7, Adaptive WebAudio, and 8 Automated Smoke Suites in `npm run check`.

## Implemented Feature Specs (`docs/superpowers/specs/`)

1. [2026-12-08-144-skill-augment-spell-icons.md](./superpowers/specs/2026-12-08-144-skill-augment-spell-icons.md) — 144 Champion Skill, 26 Code Augment, and 6 Summoner Spell full-color `48x48` inline SVG emblems (`skill-icons-b1..b6.js`, `augment-spell-icons.js`) + lazy on-demand 2D Phaser bridge (`src/ui/moba/skillIcons2d.js`).
2. [2026-12-08-laning-objectives-and-bot-ai.md](./superpowers/specs/2026-12-08-laning-objectives-and-bot-ai.md) — Outer T1 Firewall Plating (`0:00–10:00`), Golden Bug Sprint Stacks (`1..4`) & Release Soul, CI Runner (`6:00–13:00`) -> CI Runner Siege Bot, and Bot AI jungling, CCTV warding & 100ms skillshot dodging.
3. [2026-12-08-draft-ban-pick-match-history-mastery.md](./superpowers/specs/2026-12-08-draft-ban-pick-match-history-mastery.md) — Custom Room Draft Ban-Pick (20s 3v3 bans, no-mirror picks, canonical role tags, `?join=<CODE>`), Career Match History (20) & Mastery Lv 1–7 (`shared/moba/progression.js`), and FoW-safe Mastery Crest Emote (`Ctrl+6`).
4. [2026-12-08-mobile-touch-ux-and-3d-default-readiness.md](./superpowers/specs/2026-12-08-mobile-touch-ux-and-3d-default-readiness.md) — Mobile Touch Wild Rift 3-button attack cluster, press-and-drag Ping Wheel with cancel ring, utility rail, zero-overlap responsive CSS, and Smart 3D Default (`src/core/RendererPref.js`) with crash-guard 2D fallback & 3-way Settings switch.

> Source code (`shared/moba/`, `server/`, `src/`) is always authoritative for live runtime constants. For repository workflow and commands, see [README.md](../README.md) and [AGENTS.md](../AGENTS.md).
