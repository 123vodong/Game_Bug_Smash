# In-Match 3D HUD & Vector Icon Overhaul — Technical Specification

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Date:** 2026-12-08
- **Status:** Architecture Specification (Ready for Implementation)
- **Target Subsystem:** Opt-in Three.js 3D Renderer HUD & World Overlays (`src/three/hud/`, `src/three/units/icons.js`, `src/three/core/Renderer.js`)

---

## 1. Scope, Principles & Theme Lock

### 1.1 Scope Definition
This specification governs the visual unification, vector icon overhaul, tactical readability upgrades, and desktop/mobile responsive layout contracts for the opt-in Three.js 3D in-match HUD (`?renderer=3d` or `localStorage['bs.renderer'] === '3d'`).

**In Scope:**
- Unified Cyber-IDE Obsidian/Gold/Cyan styling across `src/three/hud/hud.css`, `src/three/hud/hud-lol.css`, `src/three/hud/hud.js`, `src/three/hud/extras.js`, `src/three/hud/shop.js`, `src/three/hud/scoreboard.js`, `src/three/hud/augments.js`, `src/three/hud/nameplates.js`, `src/three/hud/minimap.js`, `src/three/hud/target.js`, `src/three/hud/tooltip.js`, `src/three/hud/endscreen.js`, and `src/three/hud/feed.js`.
- Shared inline SVG and 2D vector canvas icon atlas (`src/three/hud/icons-atlas.js`) extending `src/three/hud/select-icons.js`.
- Vectorized overhead champion crest billboard atlas in `src/three/units/icons.js` (`ChampIcons`).
- Ping toast/world-label emoji cleanup in `src/three/core/Renderer.js` and `src/three/fx/router.js`.

**Strictly Out of Scope:**
- Default Phaser 2D client (`src/scenes/`, `src/entities/moba/`, `src/systems/`, `src/ui/`). Note: `src/ui/PerfHud.js` (`#bs-perf-hud`) is read-only context; the 3D HUD must respect its fixed top-left footprint without modifying it.
- Authoritative server/shared gameplay math (`server/`, `shared/moba/`). Do not break existing `emoji` fields in `shared/moba/` that Phaser 2D still reads; instead, the 3D HUD ignores raw `.emoji` / `.icon` strings and maps by canonical ID (`champId`, `itemId`, `spellId`, `augmentId`, `hatId`, `ccType`, `kitKey`).

### 1.2 Hard Engineering Constraints
1. **Zero Raw Emojis in UI:** Strictly zero raw Unicode emoji or pictograph characters anywhere in rendered 3D HUD DOM nodes, canvas billboards, tooltips, toasts, or clipboard match summaries. Every icon MUST be an inline `<svg>` vector from `icons-atlas.js` / `select-icons.js`, a crisp 2D canvas vector glyph, or an approved static SVG/PNG asset.
2. **Plain ES Modules & Static Hosting:** Zero client build step, zero npm client dependencies, zero external icon fonts or CDN fetches. All SVG strings and vector drawers live in local `.js` modules.
3. **Programmer-Office & Bug-Smashing Theme Lock (`.agents/rules/keep-bug-theme.md`):** Every icon, label, minimap glyph, and telemetry meter MUST read unmistakably as software engineering and office hardware: Server Rack Towers, Production Core, Office Supply Store, Standup Board, Rollback Vote, Golden Bug, THE DEADLINE, CCTV Wards, Rubber Duck, Coffee Mug, Mechanical Keyboard, Git Revert, and Debugger Breakpoint.
4. **Genre-First Game UI Discipline (`threejs-game-ui-designer`):**
   - Hierarchy order: **Survival/Status -> Objective/Progress -> Immediate Feedback -> Flavor**.
   - Avoid web-dashboard tropes: no generic stat cards, no pill-shaped buttons (`border-radius: 16px` on `.bsx-nudge` must be replaced by chamfered tactical alert strip), no redundant left-accent stripes on compact cells where border state already carries meaning, and no shifting numeric widths.
   - Apply `font-variant-numeric: tabular-nums` to every dynamic numeric readout (match clock, HP/MP, gold, KDA, CS, cooldown timers, respawn countdown, DPS telemetry) so values never jitter horizontally mid-fight.

---

## 2. Unified Cyber-IDE Obsidian / Gold / Cyan Visual System

### 2.1 Eliminating the Visual Seam (`Menu -> Champ Select -> Loading -> Match -> End Screen`)
The rebuilt 3D Champion Select (`src/three/hud/champselect.js`, `.bscs`) established a cohesive Cyber-IDE visual language (`#060b12` void obsidian backdrop, `rgba(7, 13, 21, 0.88)` translucent obsidian glass, `rgba(72, 114, 132, 0.34)` steel hairline borders, `#e9f1f5` high-legibility ink, `#0ac8b9` interactive cyan, `#c89b3c` / `#f0d58a` antique brass-gold accents, and role colors).

Currently, `src/three/hud/hud.css` (legacy navy `#0b1020` / `#1b2a44` / `#ffd23f` with `border-radius: 10px`) and `src/three/hud/hud-lol.css` (teal-slate `#10232b` / `#05090d` with `#e8e4d6` warm cream text) create a jarring palette and typography shift when transitioning out of `champselect.js` into gameplay, and again inside `.bsx-lobby`, `.bsx-aug`, `.bsx-end`, `.bsx-tip`, and `.bsh-target`.

### 2.2 Canonical Shared Design Tokens (`#bsh-root` in `hud-lol.css`)
Consolidate `#bsh-root` custom properties in `src/three/hud/hud-lol.css` to match `champselect.js` 1:1 while preserving high-contrast readability over bright arena tiles:

| Token | Value | Role |
| --- | --- | --- |
| `--ink-0` | `#060b12` | Deepest obsidian well (panel backings, slot sockets, minimap frame) |
| `--ink-1` | `#09131c` | Primary surface glass base (`rgba(7, 13, 21, 0.90)`) |
| `--ink-2` | `#10202b` | Elevated interactive card / hover surface |
| `--steel-line` | `rgba(72, 114, 132, 0.42)` | Default structural hairline border |
| `--gold` | `#c89b3c` | Primary tactical brass-gold frame and rank/currency accent |
| `--gold-hi` | `#f0d58a` | Active highlight, level-up emphasis, selected row border |
| `--cyan` (`--teal`) | `#0ac8b9` | Interactive focus, active telemetry, cooldown-ready flash, recall |
| `--text-main` | `#e9f1f5` | Primary foreground text (aligned with `.bscs`) |
| `--text-dim` | `#8ea3b0` | Secondary metadata, hotkey hints, muted labels |
| `--ally` | `#39c2ff` | Startup (Blue) team accent and allied indicators |
| `--enemy` | `#ff5e5e` | MegaCorp (Red) team accent, threat warnings, enemy plates |
| `--hp-self` | `#52e07a` | Local champion HP gradient anchor |
| `--hp-ally` | `#39c2ff` | Allied unit/structure HP anchor |
| `--hp-enemy` | `#e04848` | Enemy unit/structure HP anchor |
| `--hp-neutral` | `#e6b33c` | Neutral camp / epic HP anchor |
| `--mana` | `#3b82f6` | Mana fill and castable mana-cost accent |
| `--shield` | `#dce8f5` | Overshield bar overlay |
| `--warn` | `#f59e0b` | Low-resource, OOM, rollback vote, epic-soon warning |
| `--panel-bg` | `linear-gradient(160deg, rgba(11, 21, 31, 0.94), rgba(6, 11, 18, 0.97) 72%)` | Unified obsidian glass surface across all overlays |

### 2.3 Component Alignment Matrix
Every in-match overlay MUST consume the canonical tokens above and share the same `4px` chamfered corner language, `1px` steel/gold borders, and uppercase tracked section headers (`letter-spacing: 0.10em`):

- **Lobby Overlay (`.bsx-lobby` / `.lob-box` in `hud.js:193-214`, `hud.css:275-282`):** Replace legacy `#0b1020` + `border-radius: 10px` with `--panel-bg`, `1px solid var(--gold)`, `champCrestSvg()` per row, and crisp SVG ready/bot status badges.
- **Shop Modal (`.bsx-shop` in `shop.js`, `hud-lol.css:202-254`):** Unify recipe tree nodes, inventory slots, and recommended strip with obsidian slot wells (`--ink-0`), cyan hover ring (`--cyan`), and compact icon-prefixed buy/sell action buttons. Replace `.bsx-nudge` yellow pill (`hud.css:271`) with an obsidian/gold tactical toast button docked cleanly above the kit telemetry bar.
- **Standup Scoreboard (`.bsx-board` in `scoreboard.js`, `hud-lol.css:255-317`):** Preserve non-blocking `pointer-events: none` hold-TAB behavior; upgrade champion column to `28px` `champCrestSvg()`, summoner spell mini-SVGs (`14px`), and vector item slots (`22px`).
- **Augment Picker (`.bsx-aug` in `augments.js`):** Replace raw card borders and emoji icons with Cyber-IDE module cards (rarity header rail, `44px` bespoke vector icon crest, tabular hotkey `[1]`/`[2]`/`[3]` corner badges, clean synergy badge).
- **End Screen (`.bsx-end` in `endscreen.js`):** Align victory (`DEPLOYED TO PROD`, cyan/gold header sweep) and defeat (`ROLLED BACK`, crimson/obsidian header sweep) banners with `.bscs` loading screen card aesthetics; replace all inline emojis in `YOUR SHIFT`, rank badges, and MVP strip with `icons-atlas.js` vectors.
- **Pause / Settings Modal (`.bsx-pause` in `extras.js:108-199`, `hud-lol.css:319-344`):** Keep backdrop blur static on `.bsx-pause` and animate only `.bsx-pause-box` opacity/scale to avoid Chromium WebGL compositing flicker (`ui-patterns.md`). Add `Office Ambience` toggle and `Reduced Motion` toggle alongside `FX Quality (LOW/MED/HIGH)`, `Camera`, `Sound`, and `Language`.
- **Target Frame (`.bsh-target` in `target.js`) & Tooltip (`.bsx-tip` in `tooltip.js`):** Upgrade `.bsh-target` to include a `32px` vector crest (champion crest, bug silhouette, or server rack glyph), segmented HP bar, and compact stat chips. Upgrade `.bsx-tip` border and typography to match `--panel-bg` + `--steel-line` with `--gold` header accent.
- **Kill Feed, Chat, Banners, Toasts & Rollback Vote (`feed.js`):** Replace raw emoji prefixes with compact `14px` SVG icons and enforce strict pointer-event pass-through (`pointer-events: none` on `.bsh-feed`, `.bsh-toasts`, `.bsh-banner`, `.bsh-chat` log; `pointer-events: auto` only on `.bsh-chat input`, `.bsh-vote` buttons, and `.bsh-rollback`).

### 2.4 WebGL & Chromium Overlay Hygiene Rules
1. **Strict Pointer-Event Discipline:** `#bsh-root` and every full-viewport overlay wrapper keep `pointer-events: none`; only clickable buttons, minimap canvas, shop/pause/augment/endscreen modals, and active chat input opt in with `.bsh-pop` (`pointer-events: auto`).
2. **SVG Hidden Rule Safety:** Preserve `#bsh-root [hidden] { display: none !important; }` (`hud.css:7`) and ensure SVG icon wrappers (`.bsi`, `.bs-sp-ic`) never override `[hidden]`.
3. **Static Backdrop Filter:** Never transition `opacity` or `transform` on an element that simultaneously carries `backdrop-filter: blur(...)` over the WebGL canvas; apply `backdrop-filter` only to static dimmer layers or omit blur in favor of opaque-leaning obsidian glass (`rgba(6, 11, 18, 0.94)`).

---

## 3. Complete Emoji Eradication Plan (`src/three/hud/icons-atlas.js`)

### 3.1 Module Architecture
Create **`src/three/hud/icons-atlas.js`** as the single vector icon registry for the entire 3D client, extending `src/three/hud/select-icons.js` without breaking `champselect.js`:

```js
// src/three/hud/icons-atlas.js
// Re-exports select-icons.js and adds in-match HUD, stat, status, item, augment, hat,
// skill-fallback, and 2D canvas billboard crest vector drawers. Zero raw emojis.
export { LANE_ICONS, SPELL_ICONS, UI_ICONS, champCrestSvg, spellIconHtml, laneIconHtml } from './select-icons.js';
export { STAT_ICONS, HUD_ICONS, STATUS_ICONS, ITEM_ICONS, AUGMENT_ICONS, HAT_ICONS };
export { iconHtml, statIconHtml, hudIconHtml, statusIconHtml, itemIconHtml, augmentIconHtml, hatIconHtml, skillFallbackSvg, teamIconHtml };
export { drawChampCrestOnCanvas };
```

**Design & Performance Rules for `icons-atlas.js`:**
- **Zero shared `<defs>` IDs:** Every inline SVG uses pure paths/polygons/circles/lines (`viewBox="0 0 20 20"` or `"0 0 24 24"`, `fill="none"`, `aria-hidden="true"`, `currentColor` inheritance) so multiple instances in DOM never collide on `id` references (following the exact pattern proven in `select-icons.js:146-171`).
- **Cached String Sizing:** Memoize resized `<svg>` strings by `(group, key, size)` in a small `Map` so 10 Hz HUD updates perform zero regex string replacements on steady-state frames.
- **Unified Helper:** `iconHtml(svgStr, size, extraClass, color)` returns `<span class="bsi ${extraClass}" style="width:${s}px;height:${s}px;color:${col}">...</span>` with `display:inline-flex;align-items:center;justify-content:center;line-height:0;flex-shrink:0`.

### 3.2 Icon Families to Author in `icons-atlas.js`

1. **`STAT_ICONS` (16x16 / 20x20):**
   - Reuse `sword` (`ad`), `spark` (`ap`), `shield` (`ar`), `range` (`rg`), `speed` (`ms`) from `UI_ICONS`.
   - Add: `as` (attack speed twin-bolt), `hp` (structural health cross/bar), `mp` (energy drop/cell), `haste` (chronometer gear), `lifesteal` (siphon pulse), `gold` (octagonal hex coin), `cs` (bug carapace emblem), `kda` (crossed tactical blades), `tower` (server rack pylon), `core` (production mainframe diamond).
2. **`HUD_ICONS` (16x16 / 20x20):**
   - System & Navigation: `pause`, `play`, `close`, `undo` (curved return arrow), `leave` (terminal logout door), `menu` (3-bar tactical stack), `chat` (terminal message bubble), `soundOn`, `soundOff`, `camLock`, `camFree`, `copy` (reuse), `check` (reuse), `cross`, `upArrow`, `downArrow`.
   - Gameplay States: `skull` (crash/incident skull-and-brackets), `shop` (supply terminal crate/cart), `recall` (break-room home beacon), `bush` (stealth leaf/scan mask), `eye` (spotted/revealed reticle), `shieldLock` (invulnerable armored padlock), `flag` (rollback pennant), `bulb` (coach telemetry beacon), `trophy`, `star`, `medal`, `reroll` (die/cycle arrows), `synergy` (linked diamond nodes), `pingAttack` (crimson target crosshair), `pingOtw` (cyan waypoint chevron).
   - Factions & Epics: `teamBlue` (Startup rocket chevron), `teamRed` (MegaCorp monolith tower), `goldenBug` (faceted golden scarab crest), `deadlineClock` (urgent countdown dial with alarm bells).
3. **`STATUS_ICONS` (14x14, for `nameplates.js` & `hud.js` CC row):**
   - All CC types (`stun`, `root`, `slow`, `silence`, `charm`, `fear`, `taunt`, `blind`, `disarm`, `suppress`, `airborne`, `untarget`, `stasis`).
   - All buff/kit tags currently mapped in `nameplates.js:10,122-140` (`deadline`, `coffee`, `ghost`, `ignited`, `spotted`, `bleed`, `tracked`, `budget`, `growth`, `cv`, `dashchain`, `crunch`, `tumble`, `charge`, `ricochet`, `arena`, `attach`, `hosted`, `grapple`, `live`, `hidden`, `inBush`).
4. **`ITEM_ICONS` (24x24, covering all 40 items in `shared/moba/items.js`):**
   - Consumable: `coffee`.
   - Basic (10): `mouse`, `tech_book`, `chair`, `hoodie`, `power_bank`, `pomodoro`, `sneakers`, `sticky_notes`, `caffeine`, `red_pen`.
   - Core (29): `rgb_keyboard`, `ultrawide`, `gauntlet`, `headphones`, `stackoverflow`, `standing_desk`, `server_rack`, `rubber_duck`, `jetpack`, `slippers`, `smartwatch`, `second_monitor`, `cloud_credits`, `energy_crate`, `vpn_hoodie`, `letter_opener`, `kanban`, `team_lunch`, `firewall`, `midnight_oil`, `thornmail_rack`, `grievous_linter`, `crit_compiler`, `frost_cache`, `guardian_backup`, `armor_shredder`, `freeze_frame`, `git_revert`, `shield_breaker`.
   - Each item renders a crisp programmer-office silhouette tinted by tier color (`#50e88a` consumable, `#38bdf8` basic, `#f0d58a` core, `#0ac8b9` active-capable).
5. **`SKILL_FALLBACK_ICONS` & `skillIconHtml(sk, champId, slot, size)`:**
   - Currently `tooltip.js:12-15` (`skillIconUrl`) only resolves static SVGs for `pixel-[qwer]` and falls back to raw `sk.icon` emoji (`hud.js:318,323`, `extras.js:396,399`, `tooltip.js:136`).
   - Replace every emoji fallback with a deterministic vector skill glyph derived from skill archetype (`proj`, `cone`, `zone`, `dash`, `blink`, `buff`, `heal`, `shield`, `hook`, `trap`, `stance`, `turret`, `summon`, `rewind`, `ult`) rendered inside a Cyber-IDE circuit frame tinted to `sk.color`, while still loading bespoke artwork from `assets/moba/champions/<id>/<slot>.svg|png` when present.
6. **`AUGMENT_ICONS` & `HAT_ICONS`:**
   - Map `AUGMENTS` groups/IDs in `shared/moba/augments.js` to crisp technical chip/circuit vectors tinted by `RARITY_COLOR`.
   - Map `HATS` in `src/data/cosmetics.js` to minimal vector headwear emblems (used in `nameplates.js` and `endscreen.js`).
7. **3D Billboard Crest Baker (`src/three/units/icons.js`):**
   - Replace `g.fillText(c.emoji || '?', x, y + 2)` at `src/three/units/icons.js:16` with `drawChampCrestOnCanvas(g, id, x, y, 29, c)`: draws the exact hexagonal obsidian badge, champion-colored inner bevel, crisp bold 2-letter ASCII monogram from `CHAMP_MONOGRAMS` (`select-icons.js:127-134`), and miniature lane emblem directly onto the shared `CanvasTexture`.
   - Preserves the **1 instanced billboard draw call** and zero per-frame allocations of `ChampIcons`.

### 3.3 Exhaustive File-by-File Emoji Audit & Replacement Table

| File | Current Emoji Locations (Exact Lines) | Vector Replacement |
| --- | --- | --- |
| `src/three/hud/hud.js` | Death banner skull + cart (`L67`), 6 stat icons (`L74`), lobby phase/row/bot/ready icons (`L204,208`), coach tip bulb (`L223-229`), gold pop coin (`L295`), skill/spell fallbacks (`L318,323,411`), ult lock (`L399`), portrait face (`L425`), item slots (`L436`), gold/KDA/CS (`L437-438`), recall house (`L442`), bush/eye pill (`L447`), team/epic/tower/buff top bar (`L460,467,471`) | `hudIconHtml('skull'/'shop'/'bulb'/'recall'/'bush'/'eye'/'lock'/'goldenBug'/'deadlineClock')`, `statIconHtml('ad'/'ap'/'ar'/'as'/'rg'/'ms'/'gold'/'kda'/'cs'/'tower')`, `champCrestSvg()`, `spellIconHtml()`, `itemIconHtml()`, `skillFallbackSvg()`, `teamIconHtml()`. |
| `src/three/hud/extras.js` | Cam lock/unlock toast (`L64`), mute toast (`L71`), pause title/cam/mute/resume/leave (`L141,149-153`), quality toast spark (`L166`), close cross (`L203`), shop error cart (`L218-219`), swap champ grid (`L228`), info header & 10 live stats (`L230,246-255`), skill lock/dmg/heal/shield/spell (`L262,266-268,283`), legacy shop fallback (`L298,310,313`), touch chat/menu/attack/skill/spell icons (`L344,350,355,396,399,409`) | `hudIconHtml(...)`, `statIconHtml(...)`, `champCrestSvg()`, `spellIconHtml()`, `itemIconHtml()`, `skillFallbackSvg()`. Note: delete dead legacy `kind === 'shop'` branch (`L296-316`) since `shop.js` owns the shop. |
| `src/three/hud/shop.js` | Undo/close (`L19`), error cart (`L45,72`), nudge cart + item (`L156`), title cart + coin (`L173`), undo item (`L175`), grid items/cost/star/check (`L185`), buy coin (`L199`), inventory items (`L205`), recommended star/champ/items (`L209`) | `hudIconHtml('undo'/'close'/'shop'/'star'/'check')`, `statIconHtml('gold')`, `itemIconHtml()`, `champCrestSvg()`. |
| `src/three/hud/nameplates.js` | `BUFF_ICONS` (`L10`), bot/crown/hat tags (`L95-96`), stun/root/slow/CC/kit/bush chips (`L111-140`), invulnerable shield (`L155`) | `statusIconHtml()` inside `.chip > em`, `hudIconHtml('bot'/'crown'/'shieldLock')`, `hatIconHtml()`. |
| `src/three/hud/scoreboard.js` | Team defaults (`L49-50`), your-team star (`L63`), bot/spell/augment/skull (`L74,76-78`), items (`L85`), portrait + skull (`L88`), header tower/coin/swords (`L97,104-106`), footer legend (`L109`) | `teamIconHtml()`, `champCrestSvg()`, `spellIconHtml()`, `augmentIconHtml()`, `itemIconHtml()`, `hudIconHtml('bot'/'skull'/'star')`, `statIconHtml('tower'/'gold'/'kda')`. |
| `src/three/hud/augments.js` | Toast bolt (`L22,72`), card icon/synergy/reroll (`L50,52`), installed row (`L53`), title bolt (`L54`), ready pill (`L83`) | `augmentIconHtml()`, `hudIconHtml('synergy'/'reroll'/'spark')`. |
| `src/three/hud/endscreen.js` | Clipboard text (`L54,58,60`), copy toast/button (`L77,79-80`), shift badges (`L108-117`), career/missions/hats (`L122,125,127-128,136`), rank badges (`L147-149,152,154-156`), title/abandon/table/MVP/buttons (`L162,164,170,173,177-178,180`) | Plain ASCII tags in `resultText()`; `hudIconHtml(...)`, `statIconHtml(...)`, `champCrestSvg()`, `itemIconHtml()`, `hatIconHtml()`, `teamIconHtml()` in DOM. |
| `src/three/hud/feed.js` | Rollback deny/button/toast/banner (`L8-9,114,121-122,156`), bot chat tag (`L37`), vote yes/no marks (`L110,131,134`) | `hudIconHtml('flag'/'bot'/'check'/'cross')` rendered as inline SVG elements (update `toast`/`addChat`/`renderVote` to accept structured `{ icon, text }` instead of raw emoji prefix strings). |
| `src/three/hud/target.js` | Structure invulnerable shield (`L54-56`) | `hudIconHtml('shieldLock')` + uppercase `INVULNERABLE` tag badge. |
| `src/three/hud/tooltip.js` | 45 mechanic line prefixes (`L74-119`), skill/spell/champ/item icons (`L136,148,159,171,173,180-181,189,191,194,209`) | Structured mechanic rows with compact `14px` SVG glyph + label; `champCrestSvg()`, `spellIconHtml()`, `itemIconHtml()`, `skillFallbackSvg()`, `statIconHtml('gold')`. |
| `src/three/units/icons.js` | Canvas emoji draw (`L16`) | `drawChampCrestOnCanvas()` (procedural hex crest + 2-letter monogram + lane mark). |
| `src/three/core/Renderer.js` & `src/three/fx/router.js` | Ping toast emojis (`Renderer.js:388`) and 3D floating ping text (`router.js:819`) | Clean tactical text (`[DANGER] Bug spotted`, `[OMW] En route`) paired with `hudIconHtml('pingAttack'/'pingOtw')` in toast and crisp uppercase `ATTACK!` / `ON MY WAY` in `floatNumber`. |

---

## 4. Tactical Hierarchy & Screen-Clarity Upgrades

### 4.1 Overhead Nameplates (`src/three/hud/nameplates.js` & `hud-lol.css`)
Upgrade pooled DOM nameplates for instant teamfight parsing while preserving the 30 fps rAF dirty-check loop and transform-only positioning:

1. **Segmented HP Bars with Major/Minor Ticks:**
   - Retain `--tk` minor ticks (`100` / `250` / `500` HP per segment based on `maxHp`), and add a secondary CSS `repeating-linear-gradient` overlay for **major `1000 HP` dividers** (`2px` solid `#000`) so tanks vs squishies read at a glance.
   - Clamp `.hb > i.sh` shield fill cleanly: when `hp + shield > maxHp`, render shield anchored flush to the right edge (`right: 0`, `width: min(100%, shield / maxHp * 100%)`) with an animated diagonal sheen so full-HP champions with barriers clearly display shield thickness!
2. **Dedicated Hard-CC Duration Badge & Bar:**
   - Add a dedicated `.cc-bar` slot directly above the name (hidden when no hard CC is active) displaying the highest-priority active CC (`suppress > airborne > stun > charm > fear > taunt > root > silence`) as a crisp high-contrast banner: `[SVG icon] STUNNED` + shrinking duration bar (`width: frac * 100%`) synced to `stunnedUntil` / `rootedUntil` / `ccFx`.
   - Keep secondary status chips (`.cc`) compact (`max 5` visible) using `12px` `statusIconHtml()` glyphs with tabular countdown seconds.
3. **Deterministic Zero-Overlap Z-Ordering:**
   - Assign explicit `z-index` per plate based on tactical priority tier plus screen-Y depth (`Math.round(pr.y * 0.05)` so foreground units sort cleanly above background units within the same tier):
     - Local Champion (`me`): `300`
     - Enemy Champions (`foe`): `220 + yTie`
     - Allied Champions (`ally`): `190 + yTie`
     - Epic Bosses (`golden`, `deadline`): `170 + yTie`
     - Structures (`tower`, `core`): `140 + yTie`
     - Large Camps / Dummies (`big`, `dummy`): `110 + yTie`
     - Lane Minions & Turret Objects: `60 + yTie`
   - Add a lightweight single-pass vertical separation clamp for **champion plates only** (`<= 10` plates): if two visible champion plates overlap within `|dx| < 126px` and `|dy| < 34px`, nudge the lower-priority plate upward by the exact overlap delta (clamped to `<= 36px`) so stacked melee duels never obscure HP bars.
4. **Last-Hit Execute Indicator:**
   - Preserve `nameplates.js:159-161` execute threshold (`hp <= myAd`), upgrading the bar edge to a crisp `#f0d58a` gold border + bright white fill flash so CS timing is unmistakable.

### 4.2 Cyber-IDE Architectural Blueprint Minimap (`src/three/hud/minimap.js`)
Replace the flat olive-green canvas (`#6d7a55` / `#929b70`) and raw square `fillRect` dots with a crisp HiDPI Cyber-IDE tactical blueprint (`devicePixelRatio`-scaled backing store, `160x160` CSS desktop, `120x120` compact):

1. **Baked Static Blueprint Layer (`bake()`):**
   - Substrate: deep obsidian-teal `#071119` overlaid with a subtle `1px` architectural coordinate grid (`rgba(72, 114, 132, 0.11)` every `600` world units).
   - Lanes: muted gunmetal-slate corridors (`#182d38`) bordered by crisp `1px` edge rails (`rgba(142, 178, 194, 0.28)`).
   - River: luminous deep-cyan channel (`rgba(10, 148, 178, 0.52)`) with subtle flow highlight along `RIVER_PATH` and a feathered Mid ford bridge.
   - Cliff Walls & Base Ramparts: solid dark obsidian `#04080e` polygons with sharp `#2b4e5e` bevel strokes (base ramparts accented with `#487e94`).
   - Bushes: hatched/translucent emerald stealth patches (`rgba(26, 118, 72, 0.62)` with `#38a86b` hairline).
   - Team Courtyards & Fountains: architectural quarter-arcs tinted `#39c2ff` (Startup) and `#ff5e5e` (MegaCorp).
2. **Vector Dynamic Overlay (`draw()`):**
   - **Server Rack Towers:** Crisp 2D vector turret pylon (square base + notched cap, `r = 4.5px`) colored by team, plus a subtle circular HP arc when damaged (`hp < maxHp`). Destroyed towers draw as dim `rgba(110, 130, 145, 0.35)` hollow squares.
   - **Production Core:** Faceted diamond mainframe (`r = 6.5px`) with pulsing brass-gold shield ring while `invulnerable`.
   - **Jungle Camps:** Crisp rotated diamond markers (`r = 3.2px` big buff camps, `2.2px` small camps) in `#e6b33c`, hidden once cleared until respawn.
   - **Epic Bosses & Spawn Timers:** Draw distinct vector emblems at `EPIC_SPOTS` (`Golden Bug` faceted scarab in `#f0d58a`; `THE DEADLINE` alarm dial in `#ff5e5e`). When an epic is on respawn cooldown and `< 60s` remain (reading `st.epicGoldenAt` / `st.epicDeadlineAt`), render a clockwise radial countdown ring around the pit plus compact tabular seconds (`0:24`) so teams can rotate early!
   - **Ward (`CCTV`) Vision Rings:** For each alive allied `u.kind === 'ward'`, draw a soft `rgba(10, 200, 185, 0.10)` sight disk with a `1px` dashed cyan perimeter (`radius = (u.vision || 750) * k`) plus a crisp `3px` eye node.
   - **Champions:** Circular tokens (`r = 6.5px` local, `5.5px` others) filled with team obsidian tint, bordered by team color (double gold-white ring for local player), containing crisp 2-letter uppercase monogram (`CHAMP_MONOGRAMS`) and a tiny facing chevron tick.
   - **Animated Ping Ripples:** Subscribe to both `gping` (global lane danger beams) and local/team `ping` events, rendering expanding concentric ripples (`1.2s` duration, `2` staggered rings: `#ff5e5e` Danger / `#0ac8b9` On My Way) so map pings draw immediate peripheral attention.
   - **Camera Frustum Trap:** Render the camera ground footprint (`view`) as a sharp `1.25px` `#e9f1f5` trapezoid/rect with subtle corner brackets.

### 4.3 Bottom Action Deck (`src/three/hud/hud.js` & `hud-lol.css`)
Keep the proven 3-column tactical dock (`portrait + 6 stats | QWER + DF + HP/MP | gold + 6 items + KDA/CS`) while elevating every interactive element to AAA polish:

1. **Champion Portrait & XP Ring (`.bsh-who`):**
   - Render `champCrestSvg(me.champ, 68)` inside `.bsh-face` (replacing raw `def.emoji`).
   - Animate `.bsh-ring` conic XP progress smoothly (`transition: --p` or rAF-free CSS gradient) with brass-gold `--gold-hi` fill and crisp tabular level badge `.bsh-lv`.
2. **Ability & Spell Slots (`.bsh-sbox`):**
   - **Radial Cooldown Sweep:** Render `.dim` as a clockwise dark obsidian wedge (`conic-gradient(rgba(4, 8, 14, 0.78) calc(var(--f, 0) * 1%), transparent 0)`) with a thin cyan sweep leading edge.
   - **Ready-Flash Pulse:** Track `sl.prevLeft > 0 && left === 0`; trigger a `280ms` `.bsh-ready-flash` gold/cyan rim burst animation (`respects prefers-reduced-motion`).
   - **Live Mana-Cost Highlight:** Always show `.mana` in tabular numerals; toggle `.oom` class when `(me.mana || 0) < sk.mana` (crimson badge + subtle cobalt-desaturated icon tint, distinct from cooldown grey).
   - **Skill Rank Pips (`.bsh-pips`):** Replace Unicode circles (`hud.js:397`) with crisp beveled LED bar segments (`<i class="pip"></i>` x `maxR`, lit gold `.on` when learned, dark inset slot when unlearned).
   - **Level-Up Button (`.bsh-up`):** Crisp chamfered gold chevron button (`+` SVG) floating cleanly above upgradable slots without clipping `.bsh-sub` stance text.
   - **Summoner Spells (`D`/`F`):** Render `spellIconHtml(id, 26)` (exact same vector icons as Champion Select!) with bottom-right charge counter badge (`.chg`) for multi-charge spells.
3. **Active-Item Slots (`.bsh-items` / `.bsh-item`):**
   - Render `itemIconHtml(id, 24)` inside each `36px` obsidian well.
   - Display `[1]`..`[6]` hotkey index in top-left tabular monospace; when an owned item has `it.active` (e.g., `freeze_frame`, `git_revert`), add `.active-item` cyan rim + radial cooldown overlay (`--f`) synced to `me.activeCdUntil` / `me.cdActive`, and pulse subtly when usable.
4. **Hardware Telemetry Kit Bar (`.bsh-kit` in `hud.js:329-364`):**
   - Replace the current plain-text `chips` spans (`ammo`, `orbs`, `mix`, `tip`, `reload`, `stance`, `turrets`, `pins`, `shadow`, `echo`, `tbox`, `tether`, `link`) with structured Cyber-IDE hardware telemetry modules (`data-kind="pips|mix|gauge|reload|badge"`):
     - **Discrete Resource Rack (`orbs`, `ammo`, `heat`, `turrets`, `pins`):** Label + segmented glowing LED cells (`8px x 10px` chamfered blocks) instead of Unicode circle strings (`U+25CF` / `U+25CB` in `hud.js:342`).
     - **Barista Mix Matrix (`mix`):** 3 framed ingredient chips displaying color-coded `S` (Shot amber), `M` (Milk cream), `G` (Syrup emerald) or empty dashed slot.
     - **Precision Reload Rail (`reload`):** `140px` horizontal calibration track with highlighted brass-gold sweet-spot bracket (`rl.perfect[0]..rl.perfect[1]`) and sweeping cyan cursor needle.
     - **Stance / Package / Timed Buff Gauges (`stance`, `pkg`, `budget`, `shadow`, `echo`, `tbox`, `tether`, `link`):** Compact icon-prefixed obsidian telemetry chip with smooth `4px` bottom progress bar and tabular readout.

---

## 5. Responsive Desktop & Mobile Touch Layout Contracts

### 5.1 Strict Desktop vs Mobile Separation
Preserve the exact device detection contract in `src/three/hud/extras.js:34-44` (`isTouchDevice()`) and `src/three/hud/hud.js:120-129` (`fit()`):
- **Desktop (`fineMouse && !IS_MOBILE`, default):** Never mounts `.bsx-touchui` or adds `.bsx-touch`, even on touchscreen Windows laptops. Full 900px bottom action deck (scaled by `--hs`, user-adjustable `70%..125%` via `.bsh-scale`), fixed `160x160` bottom-right minimap (deliberately exempt from `--hs` scaling).
- **Mobile Touch (`?touch=1` or coarse-only mobile phone/tablet):** Adds `.bsx-touch` and `.bsh-compact`. Bottom panel collapses to `470px x 104px` (portrait + HP/MP + gold/KDA only; stats, desktop skill slots, and item strip hidden because the thumb pad owns casts and Shop modal owns items). Minimap docks top-left at `120x120`.

### 5.2 Hard Non-Overlap & Safe-Area Spatial Contract

| Region / Widget | Desktop (`1280x720` / `1920x1080`) | Mobile Landscape (`844x390`) & Portrait (`390x844`) | Z-Index | Collision Invariant |
| --- | --- | --- | --- | --- |
| `#bs-perf-hud` (`src/ui/PerfHud.js`) | Fixed `top: 8px; left: 10px` (~`155x24px`) | Fixed `top: 8px; left: 10px` | `9500` | Read-only anchor; all top-left HUD elements MUST start at `y >= 36px + var(--sa-t)`. |
| `.bsh-top` (Score / Clock / Epics) | Top-center `top: 6px + --sa-t`, scaled by `--hs` | Top-center compact (`min-width: 0; padding: 3px 10px`) | `55` | Never touches `#bs-perf-hud` (`left < 180px`) or `.bsx-menubtn` (`right < 60px`). |
| `.bsx-sbx` (Practice Mode Toolbar) | Top-left `top: 36px + --sa-t; left: 8px + --sa-l` | Top-left right of minimap: `left: 136px + --sa-l; top: 36px + --sa-t; max-width: calc(100vw - 200px)` | `60` | Only mounted in offline sandbox; shifts `.bsh-target` and `.bsh-left` downward automatically via `#bsh-root.bsx-sandbox`. |
| `.bsh-target` (Inspect Target Frame) | `top: 36px + --sa-t` (`112px` in sandbox), `left: 10px + --sa-l` | `left: 136px + --sa-l; top: 36px + --sa-t` (`108px` in sandbox) | `54` | Strictly below `#bs-perf-hud` and `.bsx-sbx`; never overlaps `.bsh-top`. |
| `.bsh-left` (DPS Status, Coach Tip, Vote) | `left: 10px + --sa-l; top: calc(36px + --sa-t + 96px * --hs)` (`232px` in sandbox) | `left: 8px + --sa-l; top: calc(164px + --sa-t)` | `52` | Always clears `.bsh-target` and `.bsh-mmbox`. |
| `.bsh-mmbox` (Blueprint Minimap) | Bottom-right `right: 8px + --sa-r; bottom: 6px + --sa-b`, fixed `160x160` | Top-left `left: 8px + --sa-l; top: 36px + --sa-t`, fixed `120x120` | `56` | Fixed tactical size; never overlaps `.bsh-panel` or `#bs-perf-hud`. |
| `.bsh-panel` (Bottom Action Deck) | Bottom-center `900x150` scaled by `--hs` | Bottom-center compact (`clamp(240px, 44vw, 390px) x 88px` in landscape; top-shifted or compact strip in narrow portrait `390x844` so left joystick + right pad have >= `12px` gutter) | `55` | Never overlaps `.bsh-mmbox`, `.bsx-joy`, or `.bsx-pad`. |
| `.bsx-joy` & `.bsx-pad` (Touch Controls) | Not mounted | Bottom-left (`left: calc(14px + --sa-l); bottom: calc(14px + --sa-b)`) & Bottom-right (`right: calc(14px + --sa-r); bottom: calc(14px + --sa-b)`) | `58` | All touch buttons `>= 44px x 44px` (`54px` primary QWER, `64px` Attack, `44px` D/F/Chat/Menu); `touch-action: none`. |
| `.bsh-np-layer` (Overhead Nameplates) | Full viewport, `pointer-events: none` | Full viewport, `pointer-events: none` | `40` | Always strictly behind interactive HUD (`50+`) and modals (`95+`), hidden when any modal is open. |
| Modals (`.bsx-shop`, `.bsx-board`, `.bsx-pause`, `.bsx-aug`, `.bsx-end`) | Centered within `min(96vw, maxW)` x `min(91vh, maxH)` | Safe-area padded scrollable sheets | `100` | Strictly above all HUD (`50-60`); `.bsx-board` keeps `pointer-events: none`. |

### 5.3 Touch Input Reliability Hardening (`src/three/hud/extras.js:320-372`)
Fix missing pointer-cancel edge cases flagged by `ui-patterns.md`:
1. Add `touch-action: none` on `.bsx-joy`, `.bsx-pad`, and all `.bsx-abtn` elements so mobile browsers never steal drags for page scroll or pull-to-refresh.
2. Bind `lostpointercapture` on `.bsx-joy` and all hold-capable skill buttons (`.bsx-q/w/e/r`), plus global `blur` and `visibilitychange` listeners that immediately reset joystick (`jid = -1`, `input.stop()`) and release any held skill slot (`input.release(k)`), preventing stuck movement or stuck charge casts when an OS notification interrupts touch.
3. Render vector icons inside touch controls: `hudIconHtml('chat', 18)` on `.bsx-chatbtn`, `hudIconHtml('menu', 20)` on `.bsx-menubtn`, `statIconHtml('ad', 24)` on `.bsx-atk`, `spellIconHtml(id, 22)` on `.bsx-d`/`.bsx-f`, and `skillFallbackSvg()` / SVG art on `.bsx-q/w/e/r`.

---

## 6. Acceptance Criteria & Verification Checklist

1. **Zero Emoji Gate:** Executing `document.getElementById('bsh-root').innerText` across Lobby, In-Match, Shop, Info, Scoreboard, Augment Picker, Pause Modal, and End Screen returns **0** matches for `/\p{Extended_Pictographic}/u`, and `src/three/units/icons.js` contains zero emoji font calls.
2. **Visual Continuity:** Side-by-side captures of `champselect.js` -> `hud.js` -> `shop.js` -> `scoreboard.js` -> `endscreen.js` share identical obsidian `#060b12` glass, antique gold `#c89b3c` frames, interactive cyan `#0ac8b9` accents, and identical champion/spell vector crests.
3. **Theme Retention Check (`.agents/rules/keep-bug-theme.md`):** Confirm visible presence of Server Rack Towers, Production Core, Golden Bug, THE DEADLINE, Office Supply Store gear icons, CCTV ward rings, Standup Board, Rollback vote, and bug CS counter.
4. **Spatial Non-Overlap:** Zero bounding-box intersections on `1280x720`, `1920x1080`, `844x390` (`?touch=1`), and `390x844` (`?touch=1`) — including with Practice Mode (`sandbox=1`) enabled and `#bs-perf-hud` mounted.
5. **Syntax & Regression:** `npm run check` passes with zero errors; zero per-frame DOM thrashing (all HUD text/style/SVG writes dirty-checked at `<= 10 Hz`, nameplates at `<= 30 Hz`).
