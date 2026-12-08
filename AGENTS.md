# Repository guide

## Project

Bug Smash is a browser game using Three.js r160, Phaser 3.70, plain JavaScript ES modules, and Colyseus for online play. There is no client build step. `index.html` loads `src/main.js`; `src/core/RendererPref.js` defaults to the Three.js 3D renderer (`bs.renderer='auto'`) on hardware-accelerated WebGL2 devices with automatic Phaser 2D fallback on unsupported/software GPUs or startup crashes, and supports explicit `?renderer=2d` / `?renderer=3d` URL overrides and `bs.renderer='auto'|'3d'|'2d'`.

## Where to make changes

- `src/scenes/`, `src/entities/`, `src/systems/`, `src/ui/`, `src/core/`, and `src/data/`: Phaser client.
- `src/three/`: Three.js 3D renderer (smart default on hardware WebGL2 via `src/core/RendererPref.js`) and its HUD, world, units, and effects.
- `src/story2/`: Story Mode 2.0, loaded on demand.
- `server/`: Colyseus server, room logic, authoritative rules, and server tests.
- `shared/moba/`: game data and rules shared by client and server.
- `assets/`: game art and audio; `docs/`: design and gameplay documentation.
- `.claude/agents/`: existing role-specific agent guides. Read the relevant guide when working in that role.

Some repository planning documents describe earlier versions of the game. When documentation conflicts with the running entry point or current code, verify behavior in code and update directly related documentation when making a change.

## Development and verification

- Keep work focused to conserve context. Start from the relevant entry point, read only the files needed for the request, and keep edits and updates concise.
- Keep the client compatible with static hosting: use existing browser APIs and project dependencies; don't add a build system or dependency without a clear need.
- Preserve the game’s bug-smashing and programmer-office theme.
- JavaScript syntax is checked automatically after every Edit/Write (hook `.claude/hooks/check-file.mjs`, rules in `tools/syntax.mjs`). Before handing work back run `npm run check` (syntax of every tracked file plus `server/tests/*`; `node tools/check.mjs --changed` for modified files only).
- Keep verification lightweight. Run a quick relevant smoke check if it can run without starting a server. Leave detailed gameplay and multiplayer testing to the user. Start a server or run a full browser playtest only if the user explicitly requests it.
- Do not commit, push, or create/merge a pull request unless the user explicitly requests it.

## Commands

- `npm start` runs the server (port 2567, it also serves the client); `PORT=2701 node server/index.js` for a throwaway one. Local run and deploy notes: `.claude/context/develop_notes/RUN.md`, `render.yaml`.
- `npm run check` is the single verification command (CI runs it too, `.github/workflows/check.yml`).
- Bot matches without a browser: `node tools/playtest/team_ff.mjs <matches> <minutes> --feature=<champion ids>` (read its header comment for flags).
- Live board for agent runs: `node tools/workflow/wf.mjs serve` (http://localhost:2799); update steps with `wf.mjs step <id> <todo|doing|done> "<title>" [owner] [model]`. Its hooks go in the personal, gitignored `.claude/settings.local.json`.

## Gotchas

- Git runs with `core.autocrlf=true`: line endings of working files never show in diffs; do not normalize them.
- Several files are too big to read whole (`server/rooms/TeamRoom.js` about 4000 lines, `src/entities/moba/OfflineSim.js` about 3400, `src/scenes/TeamModeScene.js` about 3300): grep for the function or fx name and read the region. Each kit system has its own module in `server/game/moba/`.
- Server and offline sim must stay in parity: a rule change in `server/game/moba/` needs its twin in `src/entities/moba/OfflineSim.js` or `OfflineBatch*.js`, with the same fx fields.
- `shared/moba/champions.js` is the single source of champion data and a merge hotspot: parallel work inserts above the `@@NEW_*_B<n>_END` markers.
- Kit state is not a Colyseus schema change: it rides `TeamChamp.buffs` tags (`kit:<key>:<value>`, `cc:<tag>`) and `fx` messages.
- Adding or reworking a champion touches about 25 files across server, offline sim, 2D, 3D and translations: use the `add-champion` skill.
- Deployed copy (owner knowledge, not in the repo): the Dell box pulls `develop` every 2 minutes and serves static files with a 4 hour browser cache, so players need a hard reload to see client changes.
- Windows: use `python` (not `python3`) and set `PYTHONIOENCODING=utf-8` when printing non-ASCII.

## Subagents and model tiers

The main session orchestrates: it decides, briefs, reads reports and verifies. Delegate by tier (each agent file sets its own `model:`): `mechanical-dev` (haiku) for fully specified table rows, strings and renames; `server-dev`, `client-dev` and `code-reviewer` (sonnet) for logic and review; `game-designer` (opus) for design and task breakdowns; `playtester` (haiku) for scripted sessions. Briefs are short and point to files or a contract (for example a spec under `docs/superpowers/specs/`) instead of pasting them; each agent names the files it may touch (disjoint between parallel agents); reports stay under 120 words; agents leave no stray test files and never commit or push.
