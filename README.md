# BUG SMASH: Deadline Hunter

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)

Bug Smash is a programmer-office bug-smashing browser game built with **Phaser 3.70** (default 2D renderer), an opt-in **Three.js r160** 3D renderer (`?renderer=3d` or `bs.renderer=3d`), plain JavaScript ES modules (zero client build step), and **Colyseus** WebSocket multiplayer with full offline simulation parity (`OfflineSim.js`).

Engineers battle software bugs (`Null`, `Memory Leak`, `Race Condition`, `Legacy`, `Heisenbug`, `Ladybug`, `Critical/Dead Bug`, `Golden Bug`, and `THE DEADLINE`) across an Open Office battlefield packed with server-rack towers, code-snippet walls, monitors, mugs, rubber ducks, and office humor.

---

## Game Modes

- **5v5 Team Mode ("Office Siege" MOBA):** `6000x6000` Open Office map with 20 structures, 50 polygon walls, 34 bushes, 12 jungle camps, **36 champions**, **41 items**, **26 Code Augments**, **6 summoner spells**, and **5-tier bot difficulty** (`beginner`, `basic`, `standard`, `advanced`, `expert`). Playable online via Colyseus or locally via `OfflineSim`.
- **Personal Mode:** Persistent online FFA arena with AI coworkers, world events, level/XP progression, and `THE DEADLINE` boss.
- **Single-Player Campaign:** 12 bug-clearing rounds across 4 office worlds with 6 AI skills and combo scoring.
- **Story Mode 2.0:** On-demand top-down office floor mode (`src/story2/`).

---

## Quick Start

Requires Node.js >= 18. The server serves both the static client and the Colyseus WebSocket API from a single process.

```bash
npm start
# Client & API:     http://localhost:2567
# Colyseus monitor: http://localhost:2567/colyseus
```

Useful deep links:
- `http://localhost:2567/?scene=lobby` — 5v5 Team Mode champion select
- `http://localhost:2567/?scene=team&champ=pixel&offline=1` — Offline 5v5 match (Phaser 2D)
- `http://localhost:2567/?scene=team&champ=pixel&offline=1&renderer=3d` — Offline 5v5 match (Three.js 3D; optional `&q=high|med|low`)

### Verification & Headless Simulation

```bash
npm run check                                       # Syntax sweep across tracked files + server smoke tests
node tools/check.mjs --changed                      # Syntax check modified files only
node tools/playtest/team_ff.mjs 10 45 --seed=1      # Fast-forward bots-only 5v5 simulation (no browser)
```

---

## Repository Structure

| Path | Responsibility |
| --- | --- |
| `index.html`, `src/main.js` | Static client entry point (no bundler required) |
| `src/scenes/`, `src/entities/`, `src/systems/`, `src/ui/`, `src/core/`, `src/data/` | Phaser 2D client, `OfflineSim.js`, procedural WebAudio (`AudioManager.js`), i18n, and HUD |
| `src/three/` | Opt-in Three.js r160 3D renderer: 2-pass DepthTexture + HDR pipeline, Cyber-Office world, 36 procedural champions, AAA VFX pools, Cyber-IDE HUD |
| `src/story2/` | Story Mode 2.0 (loaded on demand) |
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
