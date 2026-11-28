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
- For JavaScript changes, run `node --check` on every modified `.js` file.
- Keep verification lightweight. Run a quick relevant smoke check if it can run without starting a server. Leave detailed gameplay and multiplayer testing to the user. Start a server or run a full browser playtest only if the user explicitly requests it.
- Do not commit, push, or create/merge a pull request unless the user explicitly requests it.
