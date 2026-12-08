# Technical Specification: Mobile Touch MOBA Controls Overhaul & Smart 3D Default Renderer

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
**Date:** 2026-12-08
**Status:** Ready for Implementation
**Scope:** `src/core/RendererPref.js`, `src/main.js`, `src/three/boot.js`, `src/three/core/Renderer.js`, `src/three/core/Input.js`, `src/three/hud/extras.js`, `src/three/hud/pingwheel.js`, `src/three/hud/hud.js`, `src/three/hud/hud-lol.css`, `src/three/hud/nameplates.js`, `src/three/core/SimSource.js`, `src/three/net/room.js`, `src/three/screens/select.js`, `src/three/hud/endscreen.js`, `src/three/menu/panels.js`, `src/three/menu/menu.js`, `src/ui/SettingsPanel.js`, `src/scenes/MenuScene.js`, `src/core/I18n.js`, `assets/locales/vi.json`, `shared/moba/rules.js`, `server/rooms/TeamRoom.js`, `src/entities/moba/OfflineSim.js`, `server/tests/renderer_touch_smoke.mjs`, `tools/check.mjs`, `AGENTS.md`, `docs/06_3D_RENDERER_AND_VFX_ARCHITECTURE.md`

---

## 1. Overview & Objectives

This specification defines two production-readiness pillars for **Bug Smash: Deadline Hunter**:

1. **Pillar 1 — Mobile / Touch MOBA Controls Overhaul:** Upgrades the 3D Cyber-IDE touch HUD (`src/three/hud/extras.js`, `Input.js`, `pingwheel.js`, `hud-lol.css`) from a basic joystick + attack/skill pad into a Wild Rift / Arena of Valor-grade touch layout featuring a 3-button attack cluster (`ATK`, `CHAMP`, `TOWER`/`CREEP`), press-and-drag radial tactical ping wheel, compact utility rail (Recall, CCTV Ward, Mastery Emote, Shop Quick-Access), safe-area-aware responsive Quick-Buy / Item Queue positioning, and strict zero-overlap geometry across `844x390` landscape and `390x844` portrait while preserving exact desktop vs touch separation.
2. **Pillar 2 — Smart 3D Default Renderer with Automatic WebGL2 Probe & Graceful 2D Fallback:** Introduces `src/core/RendererPref.js` so hardware-accelerated WebGL2 devices boot directly into the 3D Cyber-Office renderer by default (`bs.renderer = 'auto'`), while devices lacking WebGL2, running software rasterizers (`SwiftShader`, `llvmpipe`, `Microsoft Basic Render`, `Software Adapter`), or experiencing a 3D startup crash/context-loss fall back cleanly to Phaser 2D with a user-visible notification toast instead of a blank screen. Wires a unified 3-way renderer selector (`AUTO (3D)` / `3D` / `2D`) across all 2D and 3D settings screens.

### Non-Negotiable Constraints

- **Static ES Modules Only:** Zero build step, zero new third-party dependencies, compatible with static hosting (`index.html` + `src/main.js`).
- **Zero Raw Unicode Emojis in 3D UI:** Every new button, badge, ping indicator, and mastery crest inside `#bsh-root` renders via inline vector SVGs from `hudIconHtml` / `statIconHtml` (`src/three/hud/shop.js`).
- **Desktop vs Touch Isolation:** Desktop PCs and touchscreen Windows laptops reporting `(hover: hover) and (pointer: fine)` never mount `.bsx-touchui` unless `?touch=1` is explicitly passed.
- **Server / OfflineSim Parity:** Any wire-level extension (`attackMove` objective priority and `emote` mastery flash) must be implemented identically in `server/rooms/TeamRoom.js` and `src/entities/moba/OfflineSim.js`.
- **Programmer-Office Theme Preservation:** All labels, icons, pings (`PROD OUTAGE`, `404 MISSING`, `DEPLOYING`, `CODE REVIEW`), mastery flash (`LGTM!`), CCTV wards, Server Rack towers, and bug targets preserve Bug Smash's office-comedy identity (`.agents/rules/keep-bug-theme.md`).

---

## 2. Pillar 1 — Mobile / Touch MOBA Controls Overhaul

### 2.1 Desktop vs Touch Separation Contract

Preserve the exact device-classification contract currently established in `src/three/hud/extras.js` (`isTouchDevice()`) and `src/three/hud/hud.js` (`fit()`):

```js
// src/three/hud/extras.js
export const isTouchDevice = () => {
  try {
    if (/[?&]touch=1\b/.test(location.search)) return true;
    if (/[?&]touch=0\b/.test(location.search)) return false;
    const coarsePrimary = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    const fineMouse = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
    // Desktops and touchscreen laptops with a fine mouse stay in desktop mode.
    if (fineMouse && !IS_MOBILE) return false;
    return IS_MOBILE || coarsePrimary;
  } catch (_) {
    return false;
  }
};
```

- When `isTouchDevice()` is `false`:
  - `#bsh-root` does **not** receive `.bsx-touch`.
  - `.bsx-touchui` (joystick, `.bsx-pad`, `.bsx-tping`, `.bsx-util`, `.bsx-chatbtn`, `.bsx-menubtn`) is **not** created in the DOM.
  - Desktop `1280x720` / `1920x1080` layout and pointer/keyboard behavior remain completely untouched.
- When `isTouchDevice()` is `true`:
  - `#bsh-root` receives `.bsx-touch` and `fit()` applies `.bsh-compact`.
  - All touch interactive controls enforce minimum **`40px x 40px`** hit targets (`>= 42px` for combat buttons) and `touch-action: none` to prevent browser scroll/zoom interference.
  - Note on `index.html`: `#rotate-msg` currently shows on `@media (hover: none) and (pointer: coarse) and (orientation: portrait)`. On desktop DevTools / `?touch=1` portrait emulation (`390x844`) or tablets where `#rotate-msg` is not active, all touch controls remain fully usable with zero overlap via dedicated portrait rules (`@media (max-width: 520px)`).

---

### 2.2 Wild Rift / AoV 3-Button Attack Cluster (`.bsx-pad`)

#### 2.2.1 Component Architecture & Coordinates

Upgrade `.bsx-pad` in `src/three/hud/extras.js` and `src/three/hud/hud-lol.css` (overriding legacy rules in `hud.css:176-184`) to a `242px x 208px` container anchored at `right: calc(12px + var(--sa-r)); bottom: calc(10px + var(--sa-b));` (scaled to `224px x 196px` on narrow portrait `<= 520px`).

Every button uses `(right, bottom)` coordinates relative to `.bsx-pad` bottom-right. Pairwise center-to-center clearances are verified to exceed the sum of radii by at least `10.7 px`:

| Element / Class | Role | Diameter | `right` (Landscape) | `bottom` (Landscape) | Center `(cx, cy)` | Visual / SVG Icon |
| --- | --- | --- | --- | --- | --- | --- |
| `.bsx-atk` | Primary Attack (`ATK`) | `72px` | `12px` | `12px` | `(48, 48)` | `statIconHtml('ad', 28, '#ffb3b3')` |
| `.bsx-tchamp` | Target Champions Only (`CHAMP`) | `42px` | `92px` | `0px` | `(113, 21)` | `hudIconHtml('target', 16)` + `<small>CHAMP</small>` |
| `.bsx-tobj` | Structure / Creep Priority (`TOWER`/`CREEP`) | `42px` | `0px` | `92px` | `(21, 113)` | `hudIconHtml('tower', 16)` or `hudIconHtml('bug', 16)` + dynamic `<small>` |
| `.bsx-q` | Ability Q | `52px` | `146px` | `14px` | `(172, 40)` | Skill icon / `skillFallbackSvg` + `Q` badge + CD |
| `.bsx-w` | Ability W | `52px` | `132px` | `76px` | `(158, 102)` | Skill icon / `skillFallbackSvg` + `W` badge + CD |
| `.bsx-e` | Ability E | `52px` | `90px` | `128px` | `(116, 154)` | Skill icon / `skillFallbackSvg` + `E` badge + CD |
| `.bsx-r` | Ultimate R | `54px` | `26px` | `150px` | `(53, 177)` | Skill icon / `skillFallbackSvg` + `R` badge + CD |
| `.bsx-d` | Summoner Spell D | `42px` | `196px` | `78px` | `(217, 99)` | `spellIconHtml` + charge pip + CD |
| `.bsx-f` | Summoner Spell F | `42px` | `164px` | `132px` | `(185, 153)` | `spellIconHtml` + charge pip + CD |

**Minimum Gap Audit (Landscape `.bsx-pad`):**
- `ATK(48,48,r=36)` <-> `CHAMP(113,21,r=21)`: dist `70.4px` -> **`13.4px` gap**
- `ATK(48,48,r=36)` <-> `TOWER(21,113,r=21)`: dist `70.4px` -> **`13.4px` gap**
- `CHAMP(113,21,r=21)` <-> `Q(172,40,r=26)`: dist `62.0px` -> **`15.0px` gap**
- `Q(172,40,r=26)` <-> `W(158,102,r=26)`: dist `63.6px` -> **`11.6px` gap**
- `W(158,102,r=26)` <-> `E(116,154,r=26)`: dist `66.8px` -> **`14.8px` gap**
- `E(116,154,r=26)` <-> `R(53,177,r=27)`: dist `67.1px` -> **`14.1px` gap**
- `TOWER(21,113,r=21)` <-> `R(53,177,r=27)`: dist `71.6px` -> **`23.6px` gap**
- `D(217,99,r=21)` <-> `W(158,102,r=26)`: dist `59.1px` -> **`12.1px` gap**
- `F(185,153,r=21)` <-> `W(158,102,r=26)`: dist `57.7px` -> **`10.7px` gap**
- `D(217,99,r=21)` <-> `F(185,153,r=21)`: dist `62.8px` -> **`20.8px` gap**

In narrow portrait (`@media (max-width: 520px)`), apply `transform: scale(0.92); transform-origin: 100% 100%;` on `.bsx-pad` (effective footprint `223px x 191px`), keeping every `42px` micro-button at `>= 38.6px` CSS -> set micro-buttons to `44px` inside portrait media query (`44 * 0.92 = 40.5px >= 40px`).

#### 2.2.2 Primary `ATK` & `CHAMP` (Target Champions Only) Behavior

- **Current Defect to Fix in `src/three/core/Input.js`:**
  Currently `Input.js` hard-disables `targetChampsActive` for button and touch calls (`const co = !viaButton && ptrType !== 'touch' && targetChampsActive;` at lines 375, 512, 579, 608, 885, 1278).
- **Required Change in `src/three/core/Input.js`:**
  1. Remove the `!viaButton && ptrType !== 'touch'` suppression so `const co = !!targetChampsActive;` applies uniformly whenever Target Champions Only is active (whether enabled by keyboard `Backquote` or touch `CHAMP` button).
  2. Expose three methods on the `input` return object:
     - `input.setTargetChampsOnly(on)` -> calls `setTargetChampsActive(on)`.
     - `input.toggleTargetChampsOnly()` -> calls `setTargetChampsActive(!targetChampsActive)` and returns `targetChampsActive`.
     - `input.getTargetChampsOnly()` -> returns `!!targetChampsActive`.
  3. Keep `hooks.setTargetChampsOnly(active)` wired in `Renderer.js:970` -> `hud.setTargetChampsOnly(active)`. In `hud.js`, `setTargetChampsOnly(active)` updates both `champOnlyPill` (`.bsh-champonly-pill`) **and** forwards `extras.setTargetChampsOnly(active)` so `.bsx-tchamp` stays 100% synchronized across keyboard, touch, spectator transition, and `blur` resets.
- **Touch `CHAMP` Button Interaction (`.bsx-tchamp`) — Hybrid Toggle + Hold-Focus:**
  - `pointerdown`: captures pointer, records `downAt = performance.now()` and `wasOn = input.getTargetChampsOnly()`.
    - If `!wasOn`: immediately activates `input.setTargetChampsOnly(true)` and invokes `input.attackNearest(true)` once (instant dive responsiveness!).
    - Plays `AudioManager.uiClick?.()`.
  - `pointerup` / `pointercancel`: computes `heldMs = performance.now() - downAt`.
    - If `wasOn` was `true`: disables `input.setTargetChampsOnly(false)` (clean toggle-off).
    - If `!wasOn` and `heldMs >= 240`: treats gesture as **hold-focus** and disables `input.setTargetChampsOnly(false)` on release.
    - If `!wasOn` and `heldMs < 240`: treats gesture as **tap-to-toggle** and keeps `targetChampsOnly = true` until tapped again.
  - Visual State: when active, adds `.is-on` and `aria-pressed="true"` on `.bsx-tchamp`, rendering crimson border `#ff5e5e`, crimson radial fill `rgba(148, 22, 34, 0.94)`, and glowing ring synced with `#bsh-root .bsh-champonly-pill`.

#### 2.2.3 `TOWER` / `CREEP` (Structure & Objective Attack-Move) Behavior

To guarantee touch players can hit Server Rack Towers or clear bug waves during tower dives without accidentally snapping onto enemy champions:

1. **Client Intent Helper (`src/three/core/Input.js`):**
   Extract a pure target-resolver helper `resolveObjectiveAttackTarget(state, pos, myTeam, range, lastMoveDir)` (also exported for Node unit tests) and wire `input.attackObjective()`:
   - **Scan radius:** `reach = (me.range || 300) + 320`.
   - **Priority tier 1 — Attackable Enemy Structures:** Nearest `s` in `state.structures` with `s.alive !== false && s.hp > 0 && !s.invulnerable && s.team !== myTeam` within `reach`.
   - **Priority tier 2 — Enemy Minions / Epics / Jungle Bugs:** Nearest `u` in `state.units` with `u.alive !== false && u.hp > 0 && u.team !== myTeam && u.kind !== 'pet' && u.kind !== 'ward' && u.kind !== 'obj'` within `reach` (prioritizing epics `deadline`/`golden` on ties).
   - **Fallback Advance Point:** If no structure or creep is inside `reach`, compute `(tx, ty) = pos + normalize(lastMoveDir || enemyCoreDir) * 240`, clamped via `source.world.clampToMap`.
   - **Wire Dispatch:** Sends:
     ```js
     order({
       type: 'attackMove',
       x: Math.round(tx),
       y: Math.round(ty),
       cursorTarget: true,
       champsOnly: false,
       prefer: 'objective',
     });
     ```
     and fires `hooks.clickMark?.(tx, ty, 0xf5b841)` (amber objective ring). Does **not** mutate the player's `targetChampsActive` toggle state.
2. **Authoritative Server & OfflineSim Parity (`server/rooms/TeamRoom.js` & `src/entities/moba/OfflineSim.js`):**
   - In `TeamRoom.js` `_doOrder()` (`line 1388`) and `OfflineSim.js` `receive('order')` (`line 186`):
     - Parse `const prefer = msg.prefer === 'objective' ? 'objective' : 'default';`.
     - Store `prefer` on `ch.attackMove` / `me.attackMove` with `champsOnly: prefer === 'objective' ? false : !!msg.champsOnly`.
   - In `TeamRoom.js` `_acquireAttackMove()` (`line 2570`) and `OfflineSim.js` `_acquireAttackMove()` (`line 954`):
     - When `am.prefer === 'objective'`:
       - Skip the `champions` loop completely so enemy champions standing under a tower or inside a minion wave are **never** acquired by an objective attack-move order.
       - Rank `struct` strictly ahead of `epic` and `minion` (`struct` beats `minion` within attack range even when a minion is marginally closer to `am.x, am.y`, ensuring clean tower focus during pushes/dives). Specifically, in objective mode compare primary tier (`struct` vs `unit`) before distance inside `inAtkRange`.
     - When `am.prefer !== 'objective'` (all existing desktop `A`-click orders): behavior is 100% unchanged.
3. **Context-Aware Button Readout (`.bsx-tobj` in `extras.js` `update()`):**
   - On each 10 Hz HUD update, check if an attackable enemy structure exists within `(me.range || 300) + 320`.
   - When true: set icon to `hudIconHtml('tower', 16, '#f5b841')`, label to `t('touch.tower')` (`TOWER`), class `.is-struct`.
   - Otherwise: set icon to `hudIconHtml('bug', 16, '#7ed957')`, label to `t('touch.creep')` (`CREEP`), remove `.is-struct`.

---

### 2.3 Touch Radial Ping Wheel Button (`.bsx-tping`)

#### 2.3.1 Anchor & Visuals

- Compact `44px x 44px` circular tactical button `.bsx-tping` inside `.bsx-touchui`:
  - **Landscape (`844x390`):** `right: calc(20px + var(--sa-r)); bottom: calc(226px + var(--sa-b));` (giving `42px` clearance to the right viewport edge so rightward East `DEPLOYING` drags clear the `26px` deadzone comfortably, and `12px` clearance above `.bsx-r`).
  - **Portrait (`390x844`, `<= 520px`):** `right: calc(10px + var(--sa-r)); bottom: calc(290px + var(--sa-b));` (`10px` above `.bsx-pad`).
- Contents: `hudIconHtml('pingDefault', 18, '#38bdf8')` + `<small class="bsx-mlbl">PING</small>`. Zero emojis.

#### 2.3.2 Press-and-Drag State Machine & `pingwheel.js` Cancel Zone

Extend `src/three/hud/pingwheel.js` cleanly with zero breaking changes to desktop Alt+LMB / G-key callers:

- Export `PING_WHEEL_CANCEL_PX = 128` alongside `PING_WHEEL_SIZE = 192` and `PING_WHEEL_DEADZONE_PX = 26`.
- Update `resolvePingKind(dx, dy, opts = {})`:
  ```js
  export function resolvePingKind(dx, dy, { allowCancel = false, cancelRadius = PING_WHEEL_CANCEL_PX } = {}) {
    const dist = Math.hypot(dx, dy);
    if (allowCancel && dist > cancelRadius) return 'cancel';
    if (dist < PING_WHEEL_DEADZONE_PX) return 'default';
    const adx = Math.abs(dx);
    const ady = Math.abs(dy);
    if (dy < 0 && ady >= adx) return 'danger';   // North: PROD OUTAGE (-135..-45 deg)
    if (dx > 0 && adx >= ady) return 'omw';       // East:  DEPLOYING   (-45..45 deg)
    if (dy > 0 && ady >= adx) return 'assist';    // South: CODE REVIEW (45..135 deg)
    return 'missing';                              // West:  404 MISSING (135..225 deg)
  }
  ```
- Update `createPingWheel().open(sx, sy, opts = {})`:
  - Accepts `{ allowCancel = false }` (defaults `false` so desktop behavior is unchanged).
  - Stores `originX = sx, originY = sy` (actual finger touch-down origin for accurate directional drag delta) while clamping rendered element position `(visX, visY)` inside `[VIEWPORT_MARGIN, vw - VIEWPORT_MARGIN]` x `[VIEWPORT_MARGIN, vh - VIEWPORT_MARGIN]` so the `192px` wheel never clips off-screen.
  - When `update(sx, sy)` resolves `'cancel'`: adds `.is-cancel` to `.bsh-pingwheel`, clears active wedge highlights, swaps center label to `CANCEL` (`#ff5e5e`) with `hudIconHtml('close', 18, '#ff5e5e')`.
- **Touch Drag Lifecycle on `.bsx-tping` (`extras.js`):**
  1. `pointerdown`: requires non-spectator playing phase (`!isSpectator()`). Captures `e.pointerId` on `.bsx-tping`, calls `AudioManager.uiClick?.()`, resolves world anchor `(wx, wy)`:
     - If `opts.camera && !opts.camera.locked` and `input.getCameraFocusWorld()` returns a finite ground coordinate (screen-center pick), use camera ground focus;
     - Else use local champion predicted/current position `(input?.pred || meRef)`.
     - Opens `hudApi.pingWheel.open(e.clientX, e.clientY, { allowCancel: true })` and adds `.is-drag` to `.bsx-tping`.
  2. `pointermove` (matching captured `pointerId`): calls `hudApi.pingWheel.update(e.clientX, e.clientY)`.
  3. `pointerup` (matching captured `pointerId`): reads `kind = hudApi.pingWheel.update(e.clientX, e.clientY)`, calls `hudApi.pingWheel.close()`, removes `.is-drag`.
     - If `kind && kind !== 'cancel'`: clamps `(wx, wy)` via `source.world?.clampToMap`, dispatches `source.send('ping', { kind, x: Math.round(cx), y: Math.round(cy) })`.
     - If `kind === 'cancel'`: dispatches nothing (silent cancel).
  4. `pointercancel`: closes wheel without dispatching.
- Wire `pingWheel` into `hudApi` passed to `createExtras()` in `src/three/hud/hud.js:348-357`.

---

### 2.4 Touch Utility Rail (Recall, CCTV Ward, Mastery Emote `M`, Shop Quick-Access)

Mount `.bsx-util` (`display: inline-flex; align-items: center; gap: 6px;`) inside `.bsx-touchui`:

| Button Class | Size | Action | State / Visual Feedback |
| --- | --- | --- | --- |
| `.bsx-urecall` | `40px x 40px` | `input.recall()` | `hudIconHtml('recall', 17, '#0ac8b9')` + `B`; cyan `.is-active` glow while recalling |
| `.bsx-uward` | `40px x 40px` | `input.placeWardAuto()` | `hudIconHtml('ward', 17, '#52e07a')` + `4`; dims during ward CD |
| `.bsx-umastery` | `40px x 40px` | `input.triggerEmote('mastery')` | `hudIconHtml('medal', 17, '#f0d58a')` + `M`; `4 s` CD sweep (`EMOTE_COOLDOWN_MS`) |
| `.bsx-ushop` | `58px x 40px` | `extras.toggleShop()` | `hudIconHtml('shop', 15, '#f0d58a')` + live gold (`500g`); green-gold `.can-shop` pulse in base or while dead |

#### 2.4.1 `placeWardAuto()` in `Input.js`

- Computes ward placement target `240 px` ahead of `posNow()` along `lastMoveDir` (default `{ x: 0, y: 0 }` if stationary -> places at feet), clamped to map, and dispatches `send('ward', { x: Math.round(wx), y: Math.round(wy) })` (matching server `_doWard()` range clamp in `TeamRoom.js:3885`).

#### 2.4.2 Mastery Emote End-to-End Parity (`emote { kind: 'mastery' }`)

Because `emote` is not yet registered on the server or offline sim, implement full thin parity across the stack:

1. **`shared/moba/rules.js`:**
   ```js
   export const EMOTE_KINDS = ['mastery'];
   export const EMOTE_COOLDOWN_MS = 4000;
   export const EMOTE_DURATION_MS = 2200;
   ```
2. **`server/rooms/TeamRoom.js`:**
   - Register `this.onMessage('emote', (client, msg) => this._doEmote(client.sessionId, msg));` in `onCreate()`.
   - `_doEmote(sid, msg)`:
     - Rejects unless `this.state.phase === 'playing'`, `ch` exists and `!ch.isBot`, and `EMOTE_KINDS.includes(msg?.kind)`.
     - Enforces `now - (ch._lastEmoteAt || 0) >= EMOTE_COOLDOWN_MS`.
     - Computes display `tier` (`1` = Intern/Standard, `2` = Senior at `lv >= 9 || kills + assists >= 6`, `3` = Principal at `lv >= 14 || kills + assists >= 12`).
     - Payload: `{ sid, name: ch.name, champ: ch.champ, team: ch.team, kind: msg.kind, tier, x: Math.round(ch.x), y: Math.round(ch.y), ts: now }`.
     - Routing (FoW-safe): always sends `'emote'` to `ch.team` and spectators (`'all'`); sends to enemy team **only** if `this.canSee(enemyTeam, ch, now)` so flashing mastery in an unwarded bush never leaks location.
3. **`src/entities/moba/OfflineSim.js`:**
   - Handle `else if (type === 'emote') this._handleEmote(me, m);` enforcing the same `EMOTE_COOLDOWN_MS`, `EMOTE_KINDS`, `tier` calculation, and calling `this.emit('emote', payload)`.
4. **Transport Wiring:**
   - Add `'emote'` to `types` in `src/three/core/SimSource.js:44` and `TYPES` in `src/three/net/room.js:15`.
5. **Client Display & Desktop Binding:**
   - `Input.js`: add `input.triggerEmote(kind = 'mastery')` (client 4 s throttle + `send('emote', { kind })`), and bind `Ctrl+Digit6` on desktop (`ev.ctrlKey && code === 'Digit6'`) without conflicting with `DEFAULT_KEYBINDS`.
   - `src/three/hud/nameplates.js`: subscribe to `source.on('emote', m)` and render a crisp animated Cyber-IDE **Mastery Crest** badge above the champion's nameplate for `EMOTE_DURATION_MS` (`2200 ms`): `hudIconHtml(tier >= 3 ? 'crown' : 'medal', 16, tierCol)` + `LGTM!` monospace tag (zero raw emojis).
   - `src/three/core/Renderer.js`: subscribe to `'emote'` in `wire()` to trigger spatial `AudioManager.reward?.()` (culled by `AUDIO_CULL_DIST`, throttled to `400 ms`).

---

### 2.5 Responsive Layout & Zero-Overlap Coordinate Budget (`hud-lol.css`)

Fix two existing mobile overlaps observed on disk (`.bsh-feed` vs `.bsx-menubtn` at `top: 10px; right: 10px`, and `.bsx-chatbtn` vs `.bsh-left` at `y = 180..222` on `844x390`), and anchor `.bsx-qbar` / `.bsx-lolq` cleanly above touch controls with `env(safe-area-inset-*)`:

#### Viewport 1: `1280x720` Desktop (Fine Mouse, No `?touch=1`)

- `.bsx-touchui`: **not mounted** (0 nodes).
- Desktop HUD preserves existing `hud-lol.css` coordinates (`#bs-perf-hud` top-left, `.bsh-top` top-center, `.bsh-target` & `.bsh-left` left, `.bsh-panel` bottom-center, `.bsh-mmbox` bottom-right `160x160`, `.bsx-qbar` centered above `.bsh-panel`, `.bsh-champonly-pill` at `.bsh-panel` top-right).

#### Viewport 2: `844x390` Mobile Landscape (`?touch=1` or Coarse-Only)

Safe-area CSS variables `--sa-t`, `--sa-r`, `--sa-b`, `--sa-l` default to `0px` on standard viewports and expand cleanly on notched devices:

| Widget | CSS Anchor Rules (`#bsh-root.bsx-touch`) | Computed Rect `(x0..x1, y0..y1)` on `844x390` | Tap Size |
| --- | --- | --- | --- |
| `#bs-perf-hud` | `top: 8px; left: 10px` | `x: 10..132, y: 8..30` | passive |
| `.bsh-mmbox` | `left: calc(8px + var(--sa-l)); top: calc(36px + var(--sa-t)); 116x116` | `x: 8..124, y: 36..152` | `116x116` |
| `.bsh-target` | `left: calc(132px + var(--sa-l)); top: calc(36px + var(--sa-t)); width: 168px` | `x: 132..300, y: 36..114` | passive |
| `.bsh-left` | `left: calc(8px + var(--sa-l)); top: calc(158px + var(--sa-t)); width: 128px` | `x: 8..136, y: 158..226` | passive |
| `.bsh-top` | `left: 50%; top: calc(6px + var(--sa-t))` (compact) | `x: 344..500, y: 6..48` | passive |
| `.bsh-champonly-pill` | `position: fixed; left: 50%; top: calc(54px + var(--sa-t)); transform: translateX(-50%)` | `x: 372..472, y: 54..76` | passive |
| `.bsx-menubtn` | `top: calc(8px + var(--sa-t)); right: calc(10px + var(--sa-r)); 42x42` | `x: 792..834, y: 8..50` | `42x42` |
| `.bsx-chatbtn` | `top: calc(8px + var(--sa-t)); right: calc(58px + var(--sa-r)); 42x42` | `x: 744..786, y: 8..50` | `42x42` |
| `.bsh-feed` | `top: calc(56px + var(--sa-t)); right: calc(70px + var(--sa-r)); max-width: 240px` | `x: 534..774, y: 56..116` | passive |
| `.bsx-tping` | `right: calc(20px + var(--sa-r)); bottom: calc(226px + var(--sa-b)); 44x44` | `x: 780..824, y: 120..164` | `44x44` |
| `.bsx-pad` | `right: calc(12px + var(--sa-r)); bottom: calc(10px + var(--sa-b)); 242x208` | `x: 590..832, y: 172..380` | `42–72px` |
| `.bsx-joy` | `left: calc(16px + var(--sa-l)); bottom: calc(22px + var(--sa-b)); 124x124` | `x: 16..140, y: 244..368` | `124x124` |
| `#bs-version-badge` | `left: calc(8px + var(--sa-l)); bottom: calc(5px + var(--sa-b))` | `x: 8..72, y: 374..385` | passive |
| `.bsh-panel` | `left: 50%; bottom: calc(8px + var(--sa-b)); width: 288px; height: 60px; transform: translateX(-50%)` | `x: 278..566, y: 322..382` | passive |
| `.bsx-util` | `left: 50%; bottom: calc(74px + var(--sa-b)); width: 196px; height: 40px; transform: translateX(-50%)` | `x: 324..520, y: 276..316` | `40x40` / `58x40` |
| `.bsx-qbar` (+ `.lolq-only`) | `left: calc(148px + var(--sa-l)); bottom: calc(122px + var(--sa-b)); transform: none; max-width: calc(100vw - 418px)` | `x: 148..574, y: 214..268` | `>= 44x44` |

- Note: In `#bsh-root.bsx-touch .bsx-qbar`, hide `.bsx-qopen` because `.bsx-ushop` is permanently mounted right below in `.bsx-util`; clamp `.bsx-qcard` to `min-height: 44px; max-width: 148px;`, and keep `.bsx-lolq` at `min-height: 48px` so `.bsx-lolq` + 2 quick-buy cards fit inside `426px` with zero horizontal overflow or collision with `.bsx-joy` (`x=140`) or `.bsx-pad` (`x=590`).
- Hide `.bsh-scale` (`+/-` HUD buttons) under `#bsh-root.bsx-touch` so touch layout geometry stays deterministic and never expands into `.bsx-joy` or `.bsx-pad`.

#### Viewport 3: `390x844` Mobile Portrait (`@media (max-width: 520px)` under `#bsh-root.bsx-touch`)

| Widget | Portrait CSS Override (`#bsh-root.bsx-touch`) | Computed Rect `(x0..x1, y0..y1)` on `390x844` | Tap Size |
| --- | --- | --- | --- |
| `#bs-perf-hud` | `top: 8px; left: 10px` | `x: 10..132, y: 8..30` | passive |
| `.bsx-menubtn` | `top: calc(8px + var(--sa-t)); right: calc(8px + var(--sa-r)); 42x42` | `x: 340..382, y: 8..50` | `42x42` |
| `.bsx-chatbtn` | `top: calc(8px + var(--sa-t)); right: calc(56px + var(--sa-r)); 42x42` | `x: 292..334, y: 8..50` | `42x42` |
| `.bsh-top` | `left: 50%; top: calc(54px + var(--sa-t)); transform: translateX(-50%)` | `x: 96..294, y: 54..96` | passive |
| `.bsh-mmbox` | `left: calc(8px + var(--sa-l)); top: calc(102px + var(--sa-t)); 104x104` | `x: 8..112, y: 102..206` | `104x104` |
| `.bsh-target` | `left: calc(118px + var(--sa-l)); top: calc(102px + var(--sa-t)); width: 158px` | `x: 118..276, y: 102..176` | passive |
| `.bsh-feed` | `right: calc(8px + var(--sa-r)); top: calc(212px + var(--sa-t)); max-width: 210px` | `x: 172..382, y: 212..276` | passive |
| `.bsh-left` | `left: calc(8px + var(--sa-l)); top: calc(212px + var(--sa-t)); width: 156px` | `x: 8..164, y: 212..276` | passive |
| `.bsx-qbar` (+ `.lolq-only`) | `left: 50%; bottom: calc(348px + var(--sa-b)); transform: translateX(-50%); max-width: calc(100vw - 16px)` | `x: 8..382, y: 442..496` | `>= 44x44` |
| `.bsx-util` | `left: calc(8px + var(--sa-l)); bottom: calc(292px + var(--sa-b)); transform: none` | `x: 8..204, y: 512..552` | `40x40` / `58x40` |
| `.bsh-champonly-pill` | `position: fixed; left: 266px; bottom: calc(300px + var(--sa-b)); top: auto; transform: translateX(-50%)` | `x: 216..316, y: 522..544` | passive |
| `.bsx-tping` | `right: calc(10px + var(--sa-r)); bottom: calc(290px + var(--sa-b)); 44x44` | `x: 336..380, y: 510..554` | `44x44` |
| `.bsx-joy` | `left: calc(10px + var(--sa-l)); bottom: calc(86px + var(--sa-b)); 112x112` | `x: 10..122, y: 646..758` | `112x112` |
| `.bsx-pad` | `right: calc(8px + var(--sa-r)); bottom: calc(86px + var(--sa-b)); transform: scale(0.92); transform-origin: 100% 100%` | `x: 159..382, y: 567..758` | `>= 40.5px` |
| `.bsh-panel` | `left: 50%; bottom: calc(20px + var(--sa-b)); width: calc(100vw - 20px); height: 56px; transform: translateX(-50%)` | `x: 10..380, y: 768..824` | passive |
| `#bs-version-badge` | `left: calc(8px + var(--sa-l)); bottom: calc(5px + var(--sa-b))` | `x: 8..72, y: 828..839` | passive |

Every widget pair across all three viewports has strictly positive clearance (`>= 4px` passive, `>= 8px` interactive).

---

## 3. Pillar 2 — Smart 3D Default Renderer & Graceful 2D Fallback

### 3.1 Pure-JS Capability & Preference Module (`src/core/RendererPref.js`)

Create `src/core/RendererPref.js` with zero framework imports (no Phaser, no Three.js) so it runs identically in browser startup (`src/main.js`) and headless Node tests (`server/tests/renderer_touch_smoke.mjs`).

#### Constants & Storage Keys

```js
export const RENDERER_PREF_KEY = 'bs.renderer';            // localStorage: 'auto' | '3d' | '2d'
export const BOOT_GUARD_KEY = 'bs.3d.booting';             // sessionStorage: '1' while 3D boots
export const FALLBACK_KEY = 'bs.3d.fallback';              // sessionStorage: fallback reason string
export const FALLBACK_TOASTED_KEY = 'bs.3d.fallback.seen'; // sessionStorage: '1' once toast shown
export const MIN_MAX_TEXTURE_SIZE = 2048;
export const THREE_SUPPORTED_SCENES = new Set([
  'menu', 'team', 'story', 'hunt', 'arena', 'lobby', 'custom', 'select',
]);
export const SOFTWARE_RENDERER_RE =
  /SwiftShader|llvmpipe|Microsoft Basic Render|Software Adapter|Software Rasterizer|Apple Software|Mesa OffScreen/i;
```

#### `probeWebGL2Capability(opts = {})`

- **Parameters:** `{ createCanvas }` (optional DI hook; defaults to `() => document.createElement('canvas')` when `document` exists).
- **Procedure:**
  1. Create a throwaway `1x1` offscreen canvas. If unavailable or throws, return `{ supported: false, reason: 'no_webgl2', maxTextureSize: 0, renderer: '' }`.
  2. Request WebGL2 with `failIfMajorPerformanceCaveat: true` (`{ failIfMajorPerformanceCaveat: true, antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: false }`).
  3. **If context is returned:**
     - Query `maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0`.
     - Query `dbg = gl.getExtension('WEBGL_debug_renderer_info')` -> `renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : ''`.
     - Immediately dispose context via `gl.getExtension('WEBGL_lose_context')?.loseContext()` (inside `try/catch`).
     - If `SOFTWARE_RENDERER_RE.test(renderer)` -> return `{ supported: false, reason: 'software', maxTextureSize, renderer }`.
     - If `maxTextureSize < MIN_MAX_TEXTURE_SIZE` -> return `{ supported: false, reason: 'no_webgl2', maxTextureSize, renderer }`.
     - Return `{ supported: true, reason: 'ok', maxTextureSize, renderer }`.
  4. **If context is `null` with `failIfMajorPerformanceCaveat: true`:**
     - Probe once with `failIfMajorPerformanceCaveat: false` to differentiate software rasterizer rejection from absent WebGL2.
     - If a soft context is returned: read `UNMASKED_RENDERER_WEBGL` (if available), dispose via `WEBGL_lose_context.loseContext()`, and return `{ supported: false, reason: 'software', maxTextureSize, renderer }`.
     - Otherwise return `{ supported: false, reason: 'no_webgl2', maxTextureSize: 0, renderer: '' }`.
  5. In `finally`, zero out `canvas.width = 0; canvas.height = 0;` so zero backing store leaks.

#### `resolveRendererMode(opts = {})`

- **Parameters:** `{ search, storage, session, probeFn }` (all optional; default to `window.location.search`, `window.localStorage`, `window.sessionStorage`, `probeWebGL2Capability`).
- **Return Shape:**
  ```js
  {
    mode: '3d' | '2d',
    reason: 'url' | 'saved' | 'auto_webgl2' | 'fallback_no_webgl2' | 'fallback_software' | 'fallback_crashed',
    pref: 'auto' | '3d' | '2d',
    probe: object | null,
  }
  ```
- **Exact Decision Precedence:**
  1. Read saved `pref = getRendererPref(storage)` (`'auto'` when unset or invalid).
  2. **URL override (`?renderer=2d` or `?renderer=3d`) always wins** without mutating `localStorage`:
     - `?renderer=2d` -> `{ mode: '2d', reason: 'url', pref, probe: null }`.
     - `?renderer=3d` -> `{ mode: '3d', reason: 'url', pref, probe: null }`.
  3. **Saved explicit `'2d'`:**
     - Returns `{ mode: '2d', reason: 'saved', pref: '2d', probe: null }` (skips WebGL2 probe entirely).
  4. **Crash-guard check (applies to both `pref === 'auto'` and `pref === '3d'`):**
     - If `session.getItem(BOOT_GUARD_KEY) === '1'` or `session.getItem(FALLBACK_KEY)` is truthy:
       - If `BOOT_GUARD_KEY === '1'`, migrate it into `FALLBACK_KEY = 'fallback_crashed'` and remove `BOOT_GUARD_KEY`.
       - Return `{ mode: '2d', reason: 'fallback_crashed', pref, probe: null }`.
  5. **Saved explicit `'3d'`:**
     - Returns `{ mode: '3d', reason: 'saved', pref: '3d', probe: null }` (bypasses capability probe so users can force 3D on edge-case GPUs, still protected by crash-guard).
  6. **Automatic default (`pref === 'auto'`):**
     - Runs `const probe = (probeFn || probeWebGL2Capability)()`.
     - If `probe?.supported` -> `{ mode: '3d', reason: 'auto_webgl2', pref: 'auto', probe }`.
     - If `probe?.reason === 'software'` -> `{ mode: '2d', reason: 'fallback_software', pref: 'auto', probe }`.
     - Else -> `{ mode: '2d', reason: 'fallback_no_webgl2', pref: 'auto', probe }`.

#### Crash-Guard & Navigation Helpers

- `setRendererPref(pref, storage, session)`: validates `'auto' | '3d' | '2d'`, writes `localStorage['bs.renderer']`, and clears `BOOT_GUARD_KEY`, `FALLBACK_KEY`, and `FALLBACK_TOASTED_KEY` so a deliberate user switch back to `'3d'` or `'auto'` gets a fresh boot.
- `mark3dBootStart(session)`: sets `sessionStorage['bs.3d.booting'] = '1'`.
- `mark3dBootHealthy(session)`: removes `sessionStorage['bs.3d.booting']` and `sessionStorage['bs.3d.fallback']`.
- `trip3dFallback(reason = 'fallback_crashed', session)`: removes `BOOT_GUARD_KEY`, sets `FALLBACK_KEY = reason`.
- `consumeFallbackToastReason(resolvedReason, session)`: returns the reason string (`fallback_no_webgl2` | `fallback_software` | `fallback_crashed`) **once** per tab session (marking `FALLBACK_TOASTED_KEY = '1'`), then `null` on subsequent calls so the toast never nags on refresh.
- `buildRendererSwitchUrl(nextPref, locationLike = window.location)`: constructs a clean URL preserving `scene`, `server`, `room`, `champ`, `offline`, `sandbox`, `botLevel`, `touch`, `q` while **deleting** any stale `renderer` query parameter (so the saved `localStorage['bs.renderer']` preference governs the reload cleanly).

---

### 3.2 Entry-Point Boot Flow & WebGL Context-Loss Recovery

#### `src/main.js`

1. Call `const resolved = resolveRendererMode();` and expose `window.__rendererInfo = resolved;`.
2. Compute `const _sc = _qs.get('scene');` and `const use3d = resolved.mode === '3d' && (!_sc || THREE_SUPPORTED_SCENES.has(_sc));`.
3. Extract Phaser 2D instantiation + deep-link routing (`?room=`, `?scene=story`, `?scene=lobby|team|select`) into `function bootPhaser2D(params, fallbackReason = null)` (called synchronously when `!use3d`, or invoked dynamically if 3D startup fails).
4. When `use3d` is `true`:
   - Call `mark3dBootStart()`.
   - Dynamically import `./three/boot.js` and await `m.bootThree({ scene: _sc, params, onBootCrash })`.
   - If `import()` rejects OR `bootThree()` returns `{ ready: false }` OR `onBootCrash` triggers during startup:
     - Call `trip3dFallback('fallback_crashed')`.
     - Remove `#bs3d-loading` and any stray `#bs3d-canvas`, restore `document.getElementById('game').style.display = ''`.
     - Invoke `bootPhaser2D(params, 'fallback_crashed')` in-place (zero blank screen, zero reload loop).
5. When `bootPhaser2D(params, reason)` runs:
   - Check `const noticeReason = consumeFallbackToastReason(reason || resolved.reason);`.
   - If `noticeReason` is non-null, show a non-blocking Cyber-IDE DOM toast banner (`#bs-fallback-toast`, auto-dismiss 5 s, pointer-events none, zero raw emoji) with the localized EN/VI fallback message (`renderer.fallback.*`).

#### `src/three/boot.js`, `src/three/screens/select.js`, and `src/three/core/Renderer.js`

- **`src/three/boot.js`:**
  - Accepts `onBootCrash` callback; if `Renderer`/`Select`/`Room` fail to load or `entry()` throws, hides `#bs3d-loading` and returns `{ ready: false, error }` so `src/main.js` cleanly executes `bootPhaser2D()` instead of stranding the user on a static error screen.
- **`src/three/core/Renderer.js`:**
  - Attach `canvas.addEventListener('webglcontextlost', onContextLost, false)` immediately after creating `new THREE.WebGLRenderer(...)` (and remove in `dispose()`).
  - Track `let firstFrameOk = false;`. On the first completed `frame()` render call, set `firstFrameOk = true` and call `mark3dBootHealthy()`.
  - If `webglcontextlost` fires while `!firstFrameOk`: `e.preventDefault()`, call `trip3dFallback('fallback_crashed')`, and invoke `opts.onBootCrash?.('webglcontextlost')` (or reload cleanly into 2D fallback).
  - If `webglcontextlost` fires after `firstFrameOk` (mid-match GPU reset): `e.preventDefault()`, display a recovery overlay banner (`WebGL context lost — GPU reset`) with a `Switch to 2D` button calling `setRendererPref('2d')` + reload and a `Reload 3D` button.
- **`src/three/screens/select.js`:**
  - When `startMenu()` or `showSelect()` / `showCustom()` mounts successfully without starting a match canvas yet, call `mark3dBootHealthy()` so menu-only visits clear `bs.3d.booting` cleanly.
  - Replace hardcoded `?scene=menu&renderer=3d` navigation targets across `select.js` (`lines 126, 237, 1593`), `hud.js` (`lines 355, 375`), `extras.js` (`line 824`), and `endscreen.js` (`line 357`) with a helper that preserves `?renderer=` **only** when explicitly present in `location.search`, otherwise navigates to `${location.pathname}?scene=menu`.

---

### 3.3 Renderer Selector UI Across All 3 Settings Surfaces

All three surfaces expose the exact same 3-option segmented control: **`AUTO (3D)`** (`'auto'`), **`3D`** (`'3d'`), **`2D`** (`'2d'`).

1. **2D Phaser Settings (`src/ui/SettingsPanel.js`):**
   - Increase modal height slightly (`h: 620 -> 660`) and tighten row cadence (`50px` / `48px`) in `buildSettings()` to fit a new **Renderer** row right below Team FX (`set.fx`):
     - Label: `t('set.renderer')` + subtitle `t('set.rendererSub')`.
     - Control: `segmented(scene, colW / 2 - 165, y, 108, 36, [{ id: 'auto', text: t('set.renderer.auto') }, { id: '3d', text: '3D' }, { id: '2d', text: '2D' }], getRendererPref(), onSelect, NEON.cyan)`.
     - Handler: persists `setRendererPref(id)`. If switching to `'3d'` or `'auto'` (and capability probe passes), shows `toast(scene, t('set.renderer.reloadToast', { mode }), '#00d9ff')` and redirects via `buildRendererSwitchUrl(id)` after `650 ms`. If switching to `'2d'` (already in 2D) or `'auto'` on a non-WebGL2 device, shows `toast(scene, t('set.renderer.savedToast', { mode }), '#7ed957')` without unnecessary reload.
   - Update `src/scenes/MenuScene.js:788-810` top-right quick badge: remove `(beta)` wording and call `setRendererPref('3d')` + `buildRendererSwitchUrl('3d')`.
2. **3D In-Match Pause & Settings Modal (`src/three/hud/extras.js` — `Graphics` Tab):**
   - Add a **Renderer Engine** `.bsx-srow` at the top of `renderGraphicsTab(s)`:
     - Displays `t('set.renderer')`, `t('set.rendererSub')`, and a 3-way `.bsx-seg` (`data-act="renderer"`, `data-v="auto"|"3d"|"2d"`).
     - Clicking `'auto'` or `'3d'` while already in 3D saves immediately via `setRendererPref(v)` and shows `toast(t('set.renderer.savedToast', { mode }), '#0ac8b9')` with **no** match interruption.
     - Clicking `'2d'` while in a live 3D match reveals an inline confirmation strip inside the Graphics tab (`t('set.renderer.confirmReload', { mode: '2D' })` + `RELOAD NOW` button `data-act="renderer-confirm"` and `Cancel` button) so players never accidentally drop an active match. Confirming runs `setRendererPref('2d')`, toasts `t('set.renderer.reloadToast', { mode: '2D' })`, and navigates via `buildRendererSwitchUrl('2d')` after `500 ms`.
3. **3D Main Menu Settings (`src/three/menu/panels.js` & `src/three/menu/menu.js`):**
   - Replace the old `3D Renderer (Beta)` boolean toggle (`panels.js:177-179`) with the 3-way `seg` selector (`[['auto', t('set.renderer.auto')], ['3d', '3D'], ['2d', '2D']]`) bound to `getRendererPref()`.
   - Update `switchRenderer(mode)` in `panels.js` to accept `'auto' | '3d' | '2d'`, call `setRendererPref(mode)`, show `toast(...)`, and reload via `buildRendererSwitchUrl(mode)` only when transitioning to `'2d'` (otherwise toast saved immediately).
   - Update `#bsm-renderer` in `src/three/menu/menu.js:80-87` to display `3D` (removing legacy `(beta)` label and emoji) and switch to `'2d'` via `switchRenderer('2d')`.

### 3.4 Localization Keys (`src/core/I18n.js` & `assets/locales/vi.json`)

Add the following keys to `EN` in `src/core/I18n.js` and add matching localized entries (using JSON Unicode escapes consistent with the rest of `assets/locales/vi.json`):

| Key | English (`src/core/I18n.js`) |
| --- | --- |
| `set.renderer` | `Renderer` |
| `set.rendererSub` | `Auto uses 3D on WebGL2 devices; 2D for older GPUs` |
| `set.renderer.auto` | `AUTO (3D)` |
| `set.renderer.3d` | `3D` |
| `set.renderer.2d` | `2D` |
| `set.renderer.savedToast` | `Renderer preference saved: {mode}` |
| `set.renderer.reloadToast` | `Switching to {mode} renderer... reloading` |
| `set.renderer.confirmReload` | `Switch to {mode}? Current match will reload.` |
| `set.renderer.confirmBtn` | `RELOAD NOW` |
| `renderer.fallback.noWebgl2` | `WebGL2 unavailable - launched Classic 2D mode.` |
| `renderer.fallback.software` | `Hardware WebGL2 unavailable - launched Classic 2D mode for smooth FPS.` |
| `renderer.fallback.crashed` | `3D startup recovered - switched to Classic 2D mode.` |
| `touch.champOnly` | `CHAMP` |
| `touch.tower` | `TOWER` |
| `touch.creep` | `CREEP` |
| `touch.ping` | `PING` |
| `touch.cancel` | `CANCEL` |
| `touch.mastery` | `MASTERY` |

### 3.5 Documentation Updates

- **`AGENTS.md`:** Update the `Project` section to state that the Three.js 3D renderer is now the smart default (`bs.renderer='auto'`) on hardware-accelerated WebGL2 devices, with automatic Phaser 2D fallback and explicit `?renderer=2d` / `?renderer=3d` URL overrides.
- **`docs/06_3D_RENDERER_AND_VFX_ARCHITECTURE.md`:**
  - Update the header `Subsystem` line and Section 2 with `src/core/RendererPref.js` probe rules, software-rasterizer detection, and crash-guard fallback.
  - Update Section 6 with the Wild Rift/AoV 3-button touch attack cluster, touch radial ping wheel with cancel ring, utility rail (Recall, CCTV Ward, Mastery Emote, Shop Quick-Access), and responsive Quick-Buy/Queue layout.
  - Register `server/tests/renderer_touch_smoke.mjs` in Section 7.2.

---

## 4. Verification Plan & Automated Test Specification

### 4.1 Pure Node Unit & Parity Tests (`server/tests/renderer_touch_smoke.mjs`)

Create `server/tests/renderer_touch_smoke.mjs` (zero browser/socket dependencies, deterministic fake clock matching `server/tests/ux_audio_features.mjs`) and register `'node server/tests/renderer_touch_smoke.mjs'` inside `SMOKE` in `tools/check.mjs`:

1. **`RendererPref.js` Capability & Resolution Matrix (14+ assertions):**
   - Fresh storage (`pref` unset -> `'auto'`) + capable WebGL2 (`MAX_TEXTURE_SIZE = 4096`, `'ANGLE (NVIDIA GeForce RTX 3060)'`) -> `{ mode: '3d', reason: 'auto_webgl2', pref: 'auto' }`.
   - URL `?renderer=2d` overrides saved `'3d'` and capable WebGL2 -> `{ mode: '2d', reason: 'url', pref: '3d' }` without mutating `localStorage`.
   - URL `?renderer=3d` overrides saved `'2d'`, failed WebGL2, and active crash-guard -> `{ mode: '3d', reason: 'url', pref: '2d' }` without mutating `localStorage`.
   - Saved `'2d'` returns `{ mode: '2d', reason: 'saved', pref: '2d' }` and does **not** call `probeFn`.
   - Saved `'3d'` (no crash-guard) returns `{ mode: '3d', reason: 'saved', pref: '3d' }`.
   - `probeWebGL2Capability()` with mock canvas:
     - `getContext('webgl2') === null` (both caveat true/false) -> `{ supported: false, reason: 'no_webgl2' }` -> `fallback_no_webgl2`.
     - `MAX_TEXTURE_SIZE = 1024` -> `{ supported: false, reason: 'no_webgl2' }`, asserts `WEBGL_lose_context.loseContext()` called once.
     - Unmasked renderer `'Google SwiftShader'`, `'llvmpipe (LLVM 15.0)'`, `'Microsoft Basic Render Driver'`, `'Software Adapter'` -> `{ supported: false, reason: 'software' }` -> `fallback_software`, asserts `loseContext()` called.
     - `failIfMajorPerformanceCaveat: true` returns `null`, `false` returns WebGL2 context -> `{ supported: false, reason: 'software' }` -> `fallback_software`, asserts `loseContext()` called.
     - Hardware WebGL2 (`MAX_TEXTURE_SIZE = 8192`) -> `{ supported: true, reason: 'ok' }`, asserts `loseContext()` called.
   - Crash-guard lifecycle:
     - `mark3dBootStart()` -> `resolveRendererMode()` returns `{ mode: '2d', reason: 'fallback_crashed' }` for both `'auto'` and `'3d'`.
     - `consumeFallbackToastReason()` returns reason on first call and `null` on second call within the same session.
     - `mark3dBootHealthy()` and `setRendererPref('3d')` clear crash-guard cleanly.
   - `buildRendererSwitchUrl()` strips stale `renderer=` while retaining `scene`, `server`, `room`, `champ`, `offline`, `touch`, `q`.

2. **Touch Radial Ping Wheel Quadrant & Cancel Math (`resolvePingKind`, 12+ assertions):**
   - Center deadzone (`dist < 26`: `(0,0)`, `(18,18)`) -> `'default'`.
   - Cardinal quadrants (`dist = 60`): North `(0,-60)` -> `'danger'`, East `(60,0)` -> `'omw'`, South `(0,60)` -> `'assist'`, West `(-60,0)` -> `'missing'`.
   - Near-diagonal vectors (`(20,-55)` -> `'danger'`, `(55,20)` -> `'omw'`, `(-20,55)` -> `'assist'`, `(-55,-20)` -> `'missing'`).
   - Cancel ring (`allowCancel: true`): `(0, -128)` -> `'danger'`, `(0, -129)` -> `'cancel'`, `(150, 0)` -> `'cancel'`.
   - Desktop mode (`allowCancel: false`): `(0, -160)` -> `'danger'` (never cancels).

3. **Touch Attack-Cluster Intent & Server/OfflineSim Parity (10+ assertions):**
   - `resolveObjectiveAttackTarget()` chooses enemy structure over closer enemy champion, falls back to nearest minion/creep when no structure is in range, and advances along facing direction when clear.
   - Headless `TeamRoom` AND `OfflineSim` `_acquireAttackMove` parity with `prefer: 'objective'`:
     - Enemy champion closer than enemy tower (both in attack range) -> acquires **tower**, never champion.
     - Enemy champion closer than enemy minion (no tower) -> acquires **minion**, never champion.
     - Standard `attackMove` (`prefer` omitted) still acquires closer enemy champion (zero desktop regression).
   - Headless `TeamRoom` AND `OfflineSim` `emote { kind: 'mastery' }` parity:
     - Valid mastery emote broadcasts to team + visible enemy + spectators with computed `tier`.
     - Champion hidden inside isolated bush does **not** broadcast emote to enemy team.
     - Second emote within `4000 ms` is rate-limited; succeeds after advancing fake clock `4000 ms`; invalid kind rejected.

### 4.2 Layout Overlap & Hard-Gate Verification Matrix

Before marking implementation complete, verify via `npm run check` and viewport layout checks across all three target resolutions:

| Viewport | Mode / Flags | Required Assertions |
| --- | --- | --- |
| `1280x720` | Desktop (`fineMouse`, no `?touch=1`) | `.bsx-touchui` absent; `#bsh-root` lacks `.bsx-touch`; 0 bounding-box overlaps among `#bs-perf-hud`, `.bsh-top`, `.bsh-target`, `.bsh-mmbox`, `.bsh-panel`, `.bsx-qbar`, `.bsh-champonly-pill`; 0 raw Unicode emojis in `#bsh-root` |
| `844x390` | Mobile Landscape (`?touch=1`) | `.bsx-touchui` mounted; `.bsx-atk`, `.bsx-tchamp`, `.bsx-tobj`, `.bsx-q/w/e/r/d/f`, `.bsx-tping`, `.bsx-urecall`, `.bsx-uward`, `.bsx-umastery`, `.bsx-ushop`, `.bsx-qcard`, `.bsx-lolq` all `>= 40px` min dimension; 0 pairwise bounding-box overlaps across all visible HUD/touch rects; 0 console/WebGL errors |
| `390x844` | Mobile Portrait (`?touch=1`) | All touch widgets `>= 40px` effective tap target; 0 pairwise bounding-box overlaps across `#bs-perf-hud`, `.bsx-menubtn`, `.bsx-chatbtn`, `.bsh-top`, `.bsh-mmbox`, `.bsh-target`, `.bsh-feed`, `.bsh-left`, `.bsx-qbar`, `.bsx-util`, `.bsh-champonly-pill`, `.bsx-tping`, `.bsx-joy`, `.bsx-pad`, `.bsh-panel`, `#bs-version-badge` |

---

## 5. Implementation Workstream Breakdown (Disjoint File Ownership)

| Stream | Owner Role | Owned Files | Deliverable |
| --- | --- | --- | --- |
| **W1: Renderer Pref & Boot** | `client-dev` | `src/core/RendererPref.js`, `src/main.js`, `src/three/boot.js`, `src/three/core/Renderer.js`, `src/three/screens/select.js`, `src/three/hud/endscreen.js`, `src/three/menu/panels.js`, `src/three/menu/menu.js`, `src/ui/SettingsPanel.js`, `src/scenes/MenuScene.js` | WebGL2 probe, smart `'auto'` 3D default, crash-guard + context-loss 2D fallback, 3-way renderer selector in 2D/3D menus |
| **W2: Server & Sim Parity** | `server-dev` | `shared/moba/rules.js`, `server/rooms/TeamRoom.js`, `src/entities/moba/OfflineSim.js`, `src/three/core/SimSource.js`, `src/three/net/room.js` | `attackMove` `prefer: 'objective'` priority + FoW-safe `emote { kind: 'mastery' }` parity |
| **W3: Touch Controls & HUD** | `client-dev` | `src/three/core/Input.js`, `src/three/hud/pingwheel.js`, `src/three/hud/extras.js`, `src/three/hud/hud.js`, `src/three/hud/hud-lol.css`, `src/three/hud/nameplates.js` | 3-button attack cluster, touch radial ping drag + cancel zone, utility rail (Recall/Ward/Mastery/Shop), 3D pause Graphics renderer selector, responsive zero-overlap CSS |
| **W4: I18n, Docs & Tests** | `mechanical-dev` | `src/core/I18n.js`, `assets/locales/vi.json`, `server/tests/renderer_touch_smoke.mjs`, `tools/check.mjs`, `AGENTS.md`, `docs/06_3D_RENDERER_AND_VFX_ARCHITECTURE.md` | EN/VI keys, automated Node smoke suite wired into `npm run check`, architecture doc updates |

---

## 6. Bug Smash Theme Preservation Checklist

- **Bugs Bestiary:** Tower/Creep toggle dynamically highlights Bug Bestiary targets (`bug` vector emblem) and preserves all bestiary names and visuals.
- **Dev Props & Structures:** Tower priority button displays Server Rack `tower` SVG; CCTV Ward touch button places CCTV wards (`ward` SVG).
- **Office Humor & Tactical Pings:** Touch radial ping wheel retains all 4 programmer-office pings (`PROD OUTAGE`, `404 MISSING`, `DEPLOYING`, `CODE REVIEW`) plus center `PING` and outer `CANCEL`; Mastery Emote displays an emoji-free Cyber-IDE `LGTM!` Senior Dev crest.
- **Zero Generic Fantasy / Zero Emojis:** All new touch controls, fallback toasts, and settings rows stay strictly inside the Obsidian / Antique-Gold / Cyan Cyber-IDE visual language with inline SVGs only.
