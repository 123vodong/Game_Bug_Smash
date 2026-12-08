# BUG SMASH: Deadline Hunter

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)

Bug Smash is a programmer-office bug-smashing browser game built with **Three.js r160** (smart default 3D renderer via `src/core/RendererPref.js` on hardware-accelerated WebGL2 devices), automatic **Phaser 3.70** 2D fallback on unsupported/software GPUs or startup crashes (with explicit `?renderer=2d` / `?renderer=3d` URL overrides and a 3-way `AUTO (3D)` / `3D` / `2D` Settings switch), plain JavaScript ES modules (zero client build step), and **Colyseus** WebSocket multiplayer with full offline simulation parity (`OfflineSim.js`).

Engineers battle software bugs (`Null`, `Memory Leak`, `Race Condition`, `Legacy`, `Heisenbug`, `Ladybug`, `Critical/Dead Bug`, `Golden Bug`, and `THE DEADLINE`) across an Open Office battlefield packed with server-rack towers, code-snippet walls, monitors, mugs, rubber ducks, and office humor.

---

## Game Modes

- **5v5 Team Mode ("Office Siege" MOBA):** `6000x6000` Open Office map with **26 structures** (including **6 mirrored Deploy Gate Inhibitors**), 50 polygon walls, 34 bushes, 12 jungle camps, **36 champions** (`86/86` 3D kit VFX + `18` stance-variant skill emblems), **41 items**, **26 Code Augments**, **6 summoner spells**, **Practice Tool 3.0** (Dummy Armor/MR `0..200` stepper + live Enemy AI Sparring Champion + DPS telemetry), **Death Recap 2.0** (CC suffered, killer loadout, 1-click Counter-Item Shop jump), **Minimap 2.0**, **Post-Match Awards**, **Career Trophy Wall** (8 cross-mode office milestones), and **5-tier bot difficulty** (`beginner`, `basic`, `standard`, `advanced`, `expert`). Playable online via Colyseus or locally via `OfflineSim`.
- **Story Mode 2.0 (Complete 5-Floor Campaign, `f1`–`f5`):** Basement Server Room through Rooftop Finale with multi-phase Office Bosses (`boss_pm`, `boss_legacy`, `boss_architect`, `boss_ci`, `boss_zero_day`, 3-phase `boss_deadline_prime` + `PRODUCTION SHIPPED` epilogue), playable across all 36 champions (`src/story2/`, `src/three/story/`).
- **Bug Hunt 2.0 (12-Level Campaign + Endless Waves):** Office bug-clearing rounds with 4-tier combo multiplier, 5 stackable roguelike Office Perks, `bug-heisen` and `bug-overflow` enemies, Wave-5 `boss-hotfix`, and 4 desk power-ups (including 3D Rubber Duck Turret).
- **Arena 2.0 (Personal Mode FFA):** Persistent online/3D FFA arena with AI coworkers, `med`/`coffee`/`duck`/`hotfix` office power-ups, Fever Overdrive streaks, `THE DEADLINE` boss slam telegraphs, and level/XP progression.

---

## Quick Start

Requires Node.js >= 18. The server serves both the static client and the Colyseus WebSocket API from a single process.

```bash
npm start
# Client & API:     http://localhost:2567
# Colyseus monitor: http://localhost:2567/colyseus
```

Useful deep links:
- `http://localhost:2567/?scene=lobby` — 5v5 Team Mode champion select (3D turntable with scroll zoom & `Q`/`W`/`E`/`R` skill showcase)
- `http://localhost:2567/?scene=team&champ=pixel&offline=1` — Offline 5v5 match (smart default Three.js 3D; optional `&q=high|med|low`)
- `http://localhost:2567/?scene=team&champ=pixel&offline=1&renderer=2d` — Offline 5v5 match (Phaser 2D fallback)
- `http://localhost:2567/?scene=practice&renderer=3d` — Practice Tool 3.0 sandbox (Armor/MR stepper, Enemy AI Sparring Champion, DPS meter)
- `http://localhost:2567/?scene=story&renderer=3d` — Story Mode 2.0 3D 5-Floor Campaign (`f1`–`f5`)

### Verification & Headless Simulation

```bash
npm run check                                       # Syntax sweep across all tracked files + 12 zero-warning smoke suites
node tools/check.mjs --changed                      # Syntax check modified files only
node tools/playtest/team_ff.mjs 10 45 --seed=1      # Fast-forward bots-only 5v5 simulation (no browser)
```

---

## Repository Structure

| Path | Responsibility |
| --- | --- |
| `index.html`, `src/main.js` | Static client entry point (no bundler required) |
| `src/scenes/`, `src/entities/`, `src/systems/`, `src/ui/`, `src/core/`, `src/data/` | Phaser 2D fallback client, `RendererPref.js`, `OfflineSim.js`, procedural WebAudio (`AudioManager.js`), i18n, and zero-emoji 2D MOBA UI |
| `src/three/` | Smart-default Three.js r160 3D renderer: `DEPTH_LAYER` 2-pass DepthTexture + HDR pipeline, Cyber-Office world, `96x96` FoW, 36 procedural champions, `86/86` 3D kit VFX, Cyber-IDE HUD, Story 2.0, Bug Hunt 2.0, and Arena 2.0 |
| `src/story2/` | Story Mode 2.0 shared 5-floor catalog, simulation, and floors `f1`–`f5` (loaded on demand) |
| `server/` | Authoritative Colyseus rooms (`TeamRoom.js`), kit systems (`server/game/moba/`), bot AI (`MobaBots.js`), and smoke tests (`server/tests/`) |
| `shared/moba/` | Single source of truth shared by client and server (`champions.js`, `items.js`, `augments.js`, `spells.js`, `botLevels.js`, `map.js`, `nav.js`, `rules.js`) |
| `assets/` | Sprites, flipbooks, audio, and art assets |
| `docs/` | Master technical and gameplay documentation |
| `tools/` | Verification scripts (`check.mjs`), headless playtest runners (`tools/playtest/`), and local dev utilities |

---

## Documentation

- [docs/README.md](./docs/README.md) — Complete documentation index (`01`–`06` + active feature specs)
- [docs/01_GAME_RULES_AND_MECHANICS.md](./docs/01_GAME_RULES_AND_MECHANICS.md) — Damage formulas, CDR, CC DR, XP/respawn, jungle camps, wards, and bot AI
- [docs/02_CHAMPIONS_AND_SKILLS.md](./docs/02_CHAMPIONS_AND_SKILLS.md) — Champion kit contracts, wire protocol, CC states, and visual recipes
- [docs/03_ITEMS_AND_PASSIVES.md](./docs/03_ITEMS_AND_PASSIVES.md) — All 41 items, combine recipes, passives, and active items
- [docs/04_CODE_AUGMENTS.md](./docs/04_CODE_AUGMENTS.md) — Code Augments v1 (26 augments, tiers, triggers, synergies)
- [docs/05_MAP_VISION_SPELLS_AND_NETWORK.md](./docs/05_MAP_VISION_SPELLS_AND_NETWORK.md) — Open Office map geometry, vision, summoner spells, and networking
- [docs/06_3D_RENDERER_AND_VFX_ARCHITECTURE.md](./docs/06_3D_RENDERER_AND_VFX_ARCHITECTURE.md) — Three.js 3D renderer, lighting, 36 procedural rigs, AAA VFX pools, HUD, audio, and QA scorecard
- [AGENTS.md](./AGENTS.md) — Repository engineering workflow and invariants
- [.claude/context/develop_notes/RUN.md](./.claude/context/develop_notes/RUN.md) — Local development, deep links, and playtest harness commands
