# Repository guide

## Project

Bug Smash is a browser game using Phaser 3.70, plain JavaScript ES modules, and Colyseus for online play. There is no client build step. `index.html` loads `src/main.js`; the Phaser 2D game is the default, and the Three.js renderer is opt-in with `?renderer=3d` or `bs.renderer=3d`.

## Where to make changes

- `src/scenes/`, `src/entities/`, `src/systems/`, `src/ui/`, `src/core/`, and `src/data/`: Phaser client.
- `src/three/`: opt-in Three.js renderer and its HUD, world, units, and effects.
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
- For JavaScript changes `node --check` runs automatically after every Edit/Write (hook `.claude/hooks/check-js.mjs`). Before handing work back run `npm run check` (syntax of every tracked .js plus `server/tests/*`, about 25 s; `node tools/check.mjs --changed` for modified files only).
- Keep verification lightweight. Run a quick relevant smoke check if it can run without starting a server. Leave detailed gameplay and multiplayer testing to the user. Start a server or run a full browser playtest only if the user explicitly requests it.
- Do not commit, push, or create/merge a pull request unless the user explicitly requests it.

## Commands

- `npm start` runs the server (port 2567, also serves the client); `PORT=2701 node server/index.js` for a throwaway one.
- `npm run check` is the single verification command (also run by CI in `.github/workflows/check.yml`).
- Bot matches without a browser: `node tools/playtest/team_ff.mjs <matches> <minutes> --feature=<champion ids>` (read its header for flags).
- Workflow board for agent runs: `node tools/workflow/wf.mjs serve` (http://localhost:2799); the orchestrator updates steps with `wf.mjs step <id> <todo|doing|done> "<title>" [owner] [model]`. Its hooks live in the personal `.claude/settings.local.json`, not in the shared settings.

## Gotchas

- Git runs with `core.autocrlf=true`: line endings in the working tree never show up in diffs, do not spend effort normalizing them.
- `server/rooms/TeamRoom.js` (about 4000 lines) and `src/entities/moba/OfflineSim.js` (about 3300 lines) are too big to read whole: grep for the function or fx name and read the region. Each kit system has its own module in `server/game/moba/` (Kits, Objects, Rewind, Cc, Bleed, ...).
- Server and offline sim must stay in parity: a rule change in `server/game/moba/` needs its twin in `OfflineSim.js` or `OfflineBatch*.js`, and the same fx fields.
- `shared/moba/champions.js` is the single source of champion data and a merge hotspot; parallel work inserts above the `@@NEW_*_B<n>_END` markers.
- Adding or reworking a champion touches about 25 files: use the `add-champion` skill instead of rediscovering them.
- No Colyseus schema changes for kits: state rides `TeamChamp.buffs` tags (`kit:<key>:<value>`, `cc:<tag>`) and `fx` messages.
- The deployed server pulls `develop` every 2 minutes (cron on the Dell box) and serves static files with a 4 hour browser cache, so players need a hard reload to see client changes.
- Windows: use `python` (not `python3`) and set `PYTHONIOENCODING=utf-8` when printing non-ASCII.

## Subagents and model tiers

The main session is the orchestrator: it decides, briefs, reads reports and verifies. Delegate by tier (each agent file sets its own `model:`):

- `mechanical-dev` (Haiku): fully specified table rows, per-champion VFX rows, i18n strings, renames. Never engine logic.
- `server-dev`, `client-dev`, `code-reviewer` (Sonnet): engine, client and review work.
- `game-designer` (Opus): design notes and task breakdowns.
- `playtester` (Haiku): runs scripted sessions and reports with evidence.

Keep briefs short: point to files and contracts (for example a spec under `docs/superpowers/specs/`) instead of pasting them, name the files each agent may touch, and ask for a report under 120 words. Agents do not leave new test files in the repo, never commit or push, and parallel agents must own disjoint files.
