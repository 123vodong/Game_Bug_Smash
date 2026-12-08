# BUG SMASH: Deadline Hunter — Complete Game Documentation

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)

## Master Architecture & Gameplay Docs

1. [01_GAME_RULES_AND_MECHANICS.md](./01_GAME_RULES_AND_MECHANICS.md) — Physical/Magic/True Damage Formulas, Shred -> Pen Order, Unified CDR, 3-Stage CC DR, Level 1–18 XP & Respawn, 12 Jungle Camps, Ward Trinket, and Detailed Bot AI Architecture (`MobaBots`, 5-Tier Bot Difficulty & `OfflineSim`).
2. [02_CHAMPIONS_AND_SKILLS.md](./02_CHAMPIONS_AND_SKILLS.md) — Kit Systems & Wire Contract (v6/v6.1), CC/Delivery States, Visual Recipes, and Core Champion Sheets (live 36-champion roster defined in `shared/moba/champions.js`).
3. [03_ITEMS_AND_PASSIVES.md](./03_ITEMS_AND_PASSIVES.md) — All 41 Items with Basic -> Core Combine Recipes, Magic Resist, Magic Pen, Mana Regen, 3 Active Items (incl. Shadow Proxy), Armor Pen, Anti-Shield, and Build Recommendations.
4. [04_CODE_AUGMENTS.md](./04_CODE_AUGMENTS.md) — Code Augments v1 (26 Augments, Pick 1 of 3 + Two-Step `60/30/10` Roll, Trigger Rules, and 3 Synergies).
5. [05_MAP_VISION_SPELLS_AND_NETWORK.md](./05_MAP_VISION_SPELLS_AND_NETWORK.md) — Open Office `6000x6000` Map (20 structures, 50 walls, 34 bushes), Summoner Spells (D/F), Ward Trinket `[4]` & Server Visibility, Client Reconciliation, and Playtest Telemetry.
6. [06_3D_RENDERER_AND_VFX_ARCHITECTURE.md](./06_3D_RENDERER_AND_VFX_ARCHITECTURE.md) — Opt-in Three.js r160 3D Renderer: 2-Pass DepthTexture & HDR Composer, Quality Tiers, Cyber-Office World/Bestiary, 36 Non-Boxy Procedural Champions & 6-Socket Rig, Zero-Alloc `VfxPool` & 5-Beat VFX, Deployed Objects, Cyber-IDE HUD, WebAudio Synth, and 10-Category QA Scorecard.

## Active Feature Specs (`docs/superpowers/specs/`)

- [2026-12-08-3d-vfx-visual-audio-polish.md](./superpowers/specs/2026-12-08-3d-vfx-visual-audio-polish.md) — Upcoming 3D VFX, visual clarity, and audio polish specification.
- [2026-12-08-moba-ux-gameplay-features.md](./superpowers/specs/2026-12-08-moba-ux-gameplay-features.md) — Upcoming MOBA UX and gameplay features specification.

> Source code (`shared/moba/`, `server/`, `src/`) is always authoritative for live runtime constants. For repository workflow and commands, see [README.md](../README.md) and [AGENTS.md](../AGENTS.md).
