# Technical Specification: Stance Skill Icons, Custom Item Sets, Office Emote Wheel, and 3D Singleplayer Upgrades

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Date:** 2026-12-08
- **Status:** Ready for Implementation
- **Target Systems:**
  - 3D/2D Skill Icons (`src/three/hud/skill-icons-stances.js`, `skill-icons.js`, `src/ui/moba/skillIcons2d.js`, `src/entities/moba/MobaHud.js`, `src/ui/moba/InfoPanel.js`)
  - Custom Saved Item Sets (`shared/moba/items.js`, `src/core/SaveManager.js`, `src/three/hud/shop.js`, `src/three/hud/hud-lol.css`, `src/ui/moba/ShopPanel.js`, `src/scenes/TeamModeScene.js`)
  - 5-Sticker Office Emote Wheel (`shared/moba/rules.js`, `src/three/hud/emotewheel.js`, `src/three/core/Input.js`, `src/three/core/Renderer.js`, `src/three/hud/hud.js`, `src/three/hud/extras.js`, `src/three/fx/router.js`, `src/entities/moba/OfflineSim.js`, `src/scenes/TeamModeScene.js`, `src/core/AudioManager.js`, `src/core/SaveManager.js`)
  - 3D Story Mode 2.0 & 3D Bug Hunt Polish (`src/story2/bugs.js`, `src/story2/StorySim.js`, `src/story2/floors/f1.js`, `src/three/story/*`, `src/three/hunt/*`)
  - Automated Verification (`server/tests/content_solo_smoke.mjs`, `tools/check.mjs`)
- **Theme Contract:** Bug Smash programmer-office identity (`.agents/rules/keep-bug-theme.md`)
- **Schema Compatibility:** Zero Colyseus schema (`server/game/moba/schema.js`) changes; zero `TeamState.objectivesJson` key changes; zero new MOBA `fx.k` conflicts.

---

## 1. Executive Summary & Cross-System Contracts

This specification delivers four cohesive content and singleplayer upgrades across 3D Three.js and 2D Phaser clients while preserving full server/offline parity, static ES module hosting, and zero-emoji Cyber-IDE craftsmanship:

1. **18 Stance-Variant Painted Skill SVG Icons (`SKILL_STANCE_ICONS`):** Completes the painted `48x48` skill icon suite with bespoke vector emblems for all 18 stance/form ability overrides defined in `shared/moba/champions.js`, hot-swapping live on 3D and 2D HUDs, touch buttons, tooltips, and champion info panels.
2. **Per-Champion Custom Saved Item Sets:** Adds persistent 6-slot build paths in `SaveManager` (`itemSets: { [champId]: string[] }`) with an inline **CUSTOM BUILD** editor inside the `RECOMMENDED` tab of both 3D (`shop.js`) and 2D (`ShopPanel.js`) shops, automatically driving both the Core Build section and the in-HUD AoV Quick-Buy bar.
3. **5-Sticker Office Emote Wheel:** Extends the existing FoW-safe `emote` network message from 1 kind (`mastery`) to 5 programmer-office stickers (`mastery`, `lgtm`, `shipit`, `coffee`, `hotfix`) triggered via a hold-`T` / touch-drag radial wheel (`emotewheel.js`), pooled 3D vector CanvasTexture billboards (`router.js`), 2D floating badges (`TeamModeScene.js`), and distinct procedural office SFX cues (`AudioManager.js`).
4. **3D Story Mode 2.0 & 3D Bug Hunt Upgrades:** Elevates 3D Story Mode with shared `VfxPool` combat/boss/pickup VFX, 3 multi-phase sculpted Office Bosses (`Product Manager`, `Legacy Boss`, `THE DEADLINE`) with telegraphed attacks and Phase 2 auras, and a zero-emoji Cyber-IDE HUD; elevates 3D Bug Hunt with an enhanced 4-tier combo multiplier + decay bar, wave-milestone roguelike office perk drafts (1 of 3 every 3 waves across 5 stackable perks), and richer pooled hit/explosion/aura VFX.

### 1.1 Cross-Spec Isolation & Compatibility Matrix

| Boundary | Guarantee |
|---|---|
| `server/game/moba/schema.js` | **Unchanged.** Zero wire-index or field modifications. |
| `TeamState.objectivesJson` | **Unchanged.** Zero key additions or renames. |
| `shared/moba/map.js`, `nav.js` | **Unchanged.** No navigation or structure collisions. |
| MOBA `fx` message namespace | **Unchanged.** Emotes ride existing `'emote'` message; Story boss/combat events ride existing offline `'story'` message (`m.k`). |
| `TeamRoom.js` / `OfflineSim.js` parity | `TeamRoom._doEmote` already validates dynamically against `EMOTE_KINDS` and echoes `msg.kind`; `OfflineSim._handleEmote` is updated to echo `m.kind` and match `tier` computation identically. |
| Keybind Conflict Safety (`KeyT`) | `DEFAULT_KEYBINDS.emote = 'KeyT'` is strictly gated to `mode !== 'story'` in 3D `Input.js` and `scene.key !== 'StoryWorldScene'` in 2D `TeamModeScene.js` so Story Mode's `T` NPC-talk / dialogue-skip shortcut is never hijacked. |

---

## 2. Pillar 1: 18 Stance-Variant Full-Color Skill SVG Icons

### 2.1 Grounded Audit of `shared/moba/champions.js`

Programmatic inspection of all 36 champions (`CHAMPION_IDS`) in `shared/moba/champions.js` confirms:

- **6 champions** declare `kit.stance`:
  - `stack` (`names: ['open', 'allies']`, `default: 'open'`, **`affectsSkills: false`**): `stack.w` (*Access Control*) toggles portal admission rules only. `stack` defines **0** `skills[slot].stances` overrides.
  - **5 champions** declare `affectsSkills: true` and collectively define **exactly 18** `skills[slot].stances` overrides across Q/W/E/R:
    - `cleaner` (`bucket`): **3** overrides (`q`, `e`, `r`)
    - `dev` (`hotfix`, `feature`): **6** overrides (`q`, `e`, `r` x 2 stances)
    - `ledger` (`overdraft`): **3** overrides (`q`, `w`, `r`)
    - `arch` (`flight`): **4** overrides (`q`, `w`, `e`, `r`)
    - `cloudy` (`core`): **2** overrides (`q`, `r`)
- **Exact total:** `3 + 6 + 3 + 4 + 2 = 18` stance-variant skill forms (12 standard Q/W/E cards + 6 ornate R ultimate cards).

### 2.2 Complete 18-Entry Catalog & Art Briefs (`src/three/hud/skill-icons-stances.js`)

All 18 emblems follow the exact painted vector specification of `skill-icons-b1.js..b6.js`:
- Root `<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true">`.
- Standard frame (`stanceSkillCard`) for Q/W/E slots; ornate gold-rimmed corner-pip frame (`stanceUltCard`) for all 6 R slots.
- **Globally unique `<defs>` ID prefix:** `bsks-<champId>-<slot>-<stance>-<part>` (e.g., `bsks-dev-q-hotfix-bg`, `bsks-cloudy-r-core-beam`), guaranteeing zero collision with `bsk-*` (144 base skills), `bi-*` (41 items), `baug-*` (26 augments), and `bsp-*` (6 spells).
- **Zero `<filter>` tags, zero external URLs/fonts, zero raw Unicode emojis.**

| # | Registry Key | Champion | Stance | Variant Name | Type / FX | Hex | Frame | Programmer-Office Visual Art Brief |
|---|---|---|---|---|---|---|---|---|
| 1 | `cleaner.q.bucket` | Mop (`cleaner`) | `bucket` | Bucket Toss | `circle` / `bucketToss` | `#7ec8ff` | Std | Tilted galvanized-blue janitorial mop bucket arcing overhead spilling foaming aqua water jets and concentric slow ripples |
| 2 | `cleaner.e.bucket` | Mop (`cleaner`) | `bucket` | Soap Bubble | `circle` / `bubble` | `#7ec8ff` | Std | Oversized iridescent cyan-lavender detergent bubble gleaming with curved specular highlights and drifting micro-suds poised to burst |
| 3 | `cleaner.r.bucket` | Mop (`cleaner`) | `bucket` | Flood | `zone` / `flood` | `#00e5ff` | Ult | Towering hyper-cyan tidal office floodwave surging across submerged cubicle floor tiles with churning golden-white foam and scalding mist |
| 4 | `dev.q.hotfix` | Patch (`dev`) | `hotfix` | Hotfix | `dash` / `hotfixSlash` | `#ff3b8a` | Std | Blazing hot-magenta emergency patch blade carving a high-velocity diagonal git-diff slash streak trailing crimson sparks |
| 5 | `dev.q.feature` | Patch (`dev`) | `feature` | Feature Creep | `zone` / `featureAura` | `#7ed957` | Std | Spreading neon-emerald `+feature` git-branch tendrils radiating pulsing toxic-green aura rings around an overgrown commit node |
| 6 | `dev.e.hotfix` | Patch (`dev`) | `hotfix` | Cherry-pick | `blink` / `cherryPick` | `#ff3b8a` | Std | Faceted neon-crimson cyber cherry-commit gem blinking instantaneously across a razor-bright magenta warp-line rift |
| 7 | `dev.e.feature` | Patch (`dev`) | `feature` | Scope Creep | `circle` / `scopeCreep` | `#7ed957` | Std | Coiling lime-emerald backlog ticket ribbons and inward suction chevrons dragging targets into an expanding sprint vortex |
| 8 | `dev.r.hotfix` | Patch (`dev`) | `hotfix` | Force Push | `target` / `forcePush` | `#ff1744` | Ult | Heavy scarlet-and-gold `--force` hydraulic terminal ram shattering a protected `main` lock icon with blazing execution sparks |
| 9 | `dev.r.feature` | Patch (`dev`) | `feature` | Release | `allies` / `release` | `#7ed957` | Ult | Radiant emerald-and-gold `v1.0` deployment crate erupting skyward with allied heal crosses, protective shield rings, and gold buff chevrons |
| 10 | `ledger.q.overdraft` | Ledger (`ledger`) | `overdraft` | Write-Off | `dash` / `writeOffDash` | `#ff5a3c` | Std | Blazing vermilion `VOID` accounting stamp hurtling along sharp red-ink dash trails cleaving straight through torn spreadsheet lines |
| 11 | `ledger.w.overdraft` | Ledger (`ledger`) | `overdraft` | Bailout | `self` / `bailout` | `#ff5a3c` | Std | Crimson-and-gold emergency treasury briefcase snapping open to flood a cracked budget gauge with molten amber refill sparks |
| 12 | `ledger.r.overdraft` | Ledger (`ledger`) | `overdraft` | Liquidation | `circle` / `liquidate` | `#ff5a3c` | Ult | Explosive scarlet-gold clearance shockwave blasting flaming invoice shards outward while pulling glowing emerald recovery streams inward |
| 13 | `arch.q.flight` | Arch (`arch`) | `flight` | Bombard | `circle` / `bombard` | `#c6b8ff` | Std | Trio of glowing lavender-white containerized microservice payload pods plummeting from orbit onto a violet ground reticle |
| 14 | `arch.w.flight` | Arch (`arch`) | `flight` | Carpet Run | `line` / `carpetRun` | `#c6b8ff` | Std | Sequential runway of cascading lavender-indigo aerial shock explosions marching down an illuminated wireframe server corridor |
| 15 | `arch.e.flight` | Arch (`arch`) | `flight` | Server Crash | `circle` / `serverCrash` | `#c6b8ff` | Std | Fractured rack-server blade slamming down into a violet BSOD impact crater crackling with blinding white-purple stun arcs |
| 16 | `arch.r.flight` | Arch (`arch`) | `flight` | Land | `circle` / `landSlam` | `#ff9a3c` | Ult | Blazing amber-orange orbital reentry pod touching down in a golden plasma crater with radiating orange slow shockwaves |
| 17 | `cloudy.q.core` | Cloudy (`cloudy`) | `core` | Cold Storage | `projectile` / `coldStorage` | `#2a5bd7` | Std | Sleek deep-cobalt cryogenic glacier bolt launching from a frozen archive-vault crystal with trailing ice-blue shards |
| 18 | `cloudy.r.core` | Cloudy (`cloudy`) | `core` | Orbital Strike | `line` / `orbital` | `#2a5bd7` | Ult | High-orbit sapphire-and-gold cloud satellite array firing a vertical cobalt orbital laser pillar with disarm-lock shock rings |

### 2.3 Module Wiring & Live Hot-Swap Contract

1. **`src/three/hud/skill-icons-stances.js` (NEW):**
   - Pure static ES module with zero runtime imports.
   - Defines local `stanceSkillCard(key, palette, extraDefs, body)` and `stanceUltCard(key, palette, extraDefs, body)` emitting `bsks-${key}-*` IDs.
   - Exports `export const SKILL_STANCE_ICONS = { ... };` containing exactly the 18 keys above.
2. **`src/three/hud/skill-icons.js`:**
   - Import `SKILL_STANCE_ICONS` from `./skill-icons-stances.js` and replace line 23 (`export const SKILL_STANCE_ICONS = {};`) with `export { SKILL_STANCE_ICONS };`.
   - `resolveSkillEntry(champId, slot, stance)` (lines 27-42), `resizeSkillSvgCached` (lines 44-58), `hasSkillIcon`, `getSkillSvg`, and `skillIconHtml` already look up `SKILL_STANCE_ICONS[`${champId}.${slot}.${stance}`]` first and cache resized SVGs by `${resolvedKey}:${s}`.
3. **3D HUD Consumers (already stance-aware, verified on disk):**
   - `src/three/hud/hud.js:872`: `if (sl.spec !== sk || sl.champId !== cid || sl.stance !== stKey) applySpec(slot, sk, cid, stKey);` hot-swaps desktop Q/W/E/R icons on the exact frame `kit:stance:<val>` changes.
   - `src/three/hud/extras.js:1028` (Champion Info modal) and `:1393-1396` (Touch action pad, dirty-keyed by `${me.champ}:${k}:${stance || ''}`) hot-swap immediately.
   - `src/three/hud/tooltip.js:140`: `skillIconHtml(cid, slot, sk, 36, stance)` renders the active stance emblem inside hover tooltips.
4. **2D Phaser Bridge & Consumers:**
   - `src/ui/moba/skillIcons2d.js`: `skillTexKey(champId, slot, stance)` (line 200) and `collectChampSkillItems()` (lines 247-256) already register and lazily rasterize every `SKILL_STANCE_ICONS` entry matching the local champion into `bs_sk_${champId}_${slot}_${stance}` (`64x64` CanvasTexture).
   - **`src/entities/moba/MobaHud.js` (line 1943-1946):** Track `sl.stance` alongside `sl.spec` for defensive parity with 3D `hud.js`:
     ```js
     const stance = this._kit?.stance || '';
     const sl = this.slots[slot], sk = resolveSkill(def, slot, stance);
     if (!sk) continue;
     if (sl.spec !== sk || sl.stance !== stance) {
       sl.stance = stance;
       this._applySlotSpec(slot, sk);
     }
     ```
   - **`src/ui/moba/InfoPanel.js` (lines 251-268):** Import `parseKitTags` and `resolveSkill` from `../../../shared/moba/champions.js`. Resolve live stance via `const stance = parseKitTags(c.buffs || '').stance || '';` and `const sk = resolveSkill(def, slot, stance);`, passing `stance` to both `this._iconBindings` and `applySkillIcon(...)`.

---

## 3. Pillar 2: Per-Champion Custom Saved Item Sets (3D & 2D Shop Integration)

### 3.1 Pure Shared Validation & Resolution (`shared/moba/items.js`)

Add two pure, side-effect-free helpers to `shared/moba/items.js` so `SaveManager`, 3D `shop.js`, 2D `ShopPanel.js`, 2D `TeamModeScene.js`, and headless tests enforce identical rules:

```js
export const MAX_ITEM_SET_SLOTS = 6;

/**
 * Sanitize a custom item-set list into a legal 0..6 slot build order:
 * - Drops unknown IDs and consumables (e.g. 'coffee').
 * - Deduplicates identical item IDs (keeping first occurrence).
 * - Enforces at most one 'boots' group item and at most one 'active' group item
 *   (keeping the latest selection when appending, or first when sanitizing storage).
 * - Caps length to MAX_ITEM_SET_SLOTS (6).
 */
export function sanitizeItemSet(rawIds) {
  if (!Array.isArray(rawIds)) return [];
  const out = [];
  const seen = new Set();
  let hasBoots = false;
  let hasActive = false;
  for (let i = 0; i < rawIds.length && out.length < MAX_ITEM_SET_SLOTS; i++) {
    const id = typeof rawIds[i] === 'string' ? rawIds[i].trim() : '';
    const it = id ? ITEMS[id] : null;
    if (!it || it.consumable || seen.has(id)) continue;
    if (it.group === 'boots') {
      if (hasBoots) continue;
      hasBoots = true;
    }
    if (it.group === 'active' || it.active) {
      if (hasActive) continue;
      hasActive = true;
    }
    seen.add(id);
    out.push(id);
  }
  return out;
}

/**
 * Resolve the effective build path for a champion: custom saved set if non-empty,
 * otherwise the champion's default `CHAMPIONS[id].build` filtered to valid ITEMS.
 */
export function resolveBuildOrder(defaultBuild, customSet) {
  const custom = sanitizeItemSet(customSet);
  if (custom.length > 0) return custom;
  if (!Array.isArray(defaultBuild)) return [];
  return defaultBuild.filter((id) => !!ITEMS[id]).slice(0, MAX_ITEM_SET_SLOTS);
}
```

### 3.2 Persistence API (`src/core/SaveManager.js`)

Follows the strict additive migration rule in `SaveManager.js` (header comment lines 5-17):
- Add schema field: `itemSets: { [champId]: string[] }` (missing/unset reads as `{}`).
- Add listener set `const itemSetListeners = new Set();` and notifier `notifyItemSetListeners(champId, ids)`.
- Methods on `SaveManager` (plus named bottom exports):

| Method | Signature & Contract |
|---|---|
| `getItemSet(champId)` | Returns a sanitized `string[]` (length `1..6`) if a custom set exists for `champId`, otherwise `null`. |
| `setItemSet(champId, itemIds)` | Sanitizes `champId` (`String(champId \|\| '').trim().slice(0, 32)`). Runs `sanitizeItemSet(itemIds)`. If result is empty, deletes `d.itemSets[key]`, writes storage, notifies listeners `(key, null)`, and returns `null`. Otherwise saves `d.itemSets[key] = clean`, writes storage, notifies listeners `(key, clean.slice())`, and returns `clean.slice()`. |
| `resetItemSet(champId)` | Removes `d.itemSets[key]` if present, writes storage, notifies listeners `(key, null)`, returns `boolean` (whether an override was removed). |
| `getAllItemSets()` | Returns defensive copy `{ [champId]: string[] }` of all valid saved custom item sets. |
| `onItemSetChange(fn)` | Subscribes `(champId, idsOrNull) => void`; returns unsubscribe function. |

### 3.3 3D Shop & Quick-Buy Integration (`src/three/hud/shop.js`, `src/three/hud/hud-lol.css`)

1. **Unified Build Source (`recommended(me)` at line 481):**
   - Import `SaveManager` from `../../core/SaveManager.js` and `resolveBuildOrder`, `sanitizeItemSet`, `MAX_ITEM_SET_SLOTS` from `../../../shared/moba/items.js`.
   - Replace `recommended(me)`:
     ```js
     function customSetOf(me) {
       return me && me.champ ? SaveManager.getItemSet(me.champ) : null;
     }
     function recommended(me) {
       const d = me && CHAMPIONS[me.champ];
       return resolveBuildOrder(d?.build, customSetOf(me));
     }
     ```
   - Subscribe `cleanup.push(SaveManager.onItemSetChange(() => { sig = ''; qbarSig = ''; if (open) render(); else updateQuickBar(); }));`.
   - Because `computeQuickCards()` (line 1079) and the `RECOMMENDED` tab (`render()`, lines 1584-1658) both read `recommended(me)`, saving or resetting a custom set immediately updates:
     - `RECOMMENDED -> STARTER & BOOTS` (boots entry reflects custom set's chosen boots)
     - `RECOMMENDED -> CORE BUILD` (exact custom 6-slot order)
     - **In-HUD AoV Quick-Buy Bar** (auto-suggests next unowned item/component from the custom build path).
2. **Custom Build Toggle & Inline Editor inside `RECOMMENDED` Tab:**
   - Add local UI state `let editBuildMode = false;` (reset to `false` on `close()` and champion switch in `syncChampItems()`).
   - Add directional chevron icons `chevLeft` and `chevRight` to `HUD_ICONS` (zero emojis).
   - In `.bsx-rec-banner` (lines 1620-1623), render right-side action buttons:
     - Status badge: `<span class="bsx-cset-tag is-custom">CUSTOM</span>` when `customSetOf(me)` is active.
     - Toggle button: `<button type="button" class="bsh-btn bsx-cset-btn${editBuildMode ? ' on' : ''}" data-act="toggleBuildEdit">${hudIconHtml('sliders', 12)}<span>${esc(editBuildMode ? t('shop.customDone') : t('shop.customBuild'))}</span></button>`.
     - Reset button (visible when custom set active or editing): `<button type="button" class="bsh-btn bsx-cset-rst" data-act="resetItemSet" ${hasCustom ? '' : 'disabled'}>${hudIconHtml('undo', 12)}<span>${esc(t('shop.resetDefault'))}</span></button>`.
   - **Inline 6-Slot Editor Panel (`.bsx-cset-editor`)** rendered immediately beneath `.bsx-rec-banner` while `editBuildMode === true` (and also accessible as a sticky compact strip at top of `left` when browsing `ALL` / `BASIC` / `CORE` tabs while `editBuildMode === true` so players can pick from all 40 non-consumable items without leaving edit mode!):
     - Displays 6 ordered slots (`0..5`). Filled slots render:
       - `itemIconHtml(id, 34)` + truncated name + slot index badge `1..6`.
       - Inline micro-buttons: `[<]` (`data-act="csetMove"`, `data-dir="-1"`), `[>]` (`data-act="csetMove"`, `data-dir="1"`), `[x]` (`data-act="csetRemove"`).
     - Empty slots display `+ SLOT N`.
     - **Adding items while `editBuildMode === true`:**
       - Clicking `[+ ADD TO BUILD]` button inside the right-hand Inspector hero card (`.bsx-hero`, shown beside `QUEUE` button while `editBuildMode === true` for any non-consumable item not already in the set), OR clicking `+` badge on any catalog item while editing appends the item to the build.
       - Group-uniqueness UX: if the added item is `group: 'boots'` or `group: 'active'` and the set already contains another boots/active item, replace that existing slot in-place and show a toast (`Replaced boots slot with ${it.name}`).
       - If all 6 slots are full, show toast (`Custom build full (6/6) - remove a slot first`) and play `AudioManager.failure()`.
     - **Immediate persistence:** Every add/remove/reorder writes straight through `SaveManager.setItemSet(me.champ, nextIds)`. Clicking `RESET DEFAULT` calls `SaveManager.resetItemSet(me.champ)` and shows toast (`Restored default build for ${def.name}`).
   - **Signature Dirty Check:** Include `editBuildMode ? 1 : 0` and `rec.join(',')` in `sig` (line 1605) so edits re-render cleanly.
   - **CSS (`src/three/hud/hud-lol.css`):** Add scoped styles under `#bsh-root` for `.bsx-cset-bar`, `.bsx-cset-tag`, `.bsx-cset-editor`, `.bsx-cset-slots` (6-column CSS grid collapsing cleanly to 3x2 below `760px`), `.bsx-cset-slot`, `.bsx-cset-ctl`.

### 3.4 2D Shop & Quick-Buy Integration (`src/ui/moba/ShopPanel.js`, `src/scenes/TeamModeScene.js`)

1. **`src/ui/moba/ShopPanel.js`:**
   - Import `SaveManager` from `../../core/SaveManager.js` and `resolveBuildOrder`, `sanitizeItemSet`, `MAX_ITEM_SET_SLOTS` from `../../../shared/moba/items.js`.
   - New instance state: `this._isCustomBuild = false;`, `this._editBuild = false;`, `this._editSelIdx = -1;`.
   - Subscribe `this._unsubItemSet = SaveManager.onItemSetChange((cid) => { if (this._champ?.id === cid) { this._reloadBuild(); this._dirty = true; if (this._open) this._render(); } });` and clean up inside `destroy()`.
   - `_reloadBuild()`: reads `const custom = this._champ ? SaveManager.getItemSet(this._champ.id) : null;`, sets `this._isCustomBuild = !!(custom && custom.length);`, sets `this._build = resolveBuildOrder(this._champ?.build, custom);`.
   - Public method `getBuild()`: returns `this._build.slice()`.
   - **UI Controls inside `ShopPanel` (zero layout overflow inside existing `1174x682` panel):**
     - **Right-column Recommended Header (`REC_Y`, line 772):** Place two compact interactive pills right-aligned on the `REC_Y` header row (mirroring `_undoBtn` at `INV_Y` lines 726-744):
       - `[CUSTOM]` / `[DONE]` toggle pill (toggles `this._editBuild`).
       - `[RESET]` pill (visible when `this._isCustomBuild`, calls `SaveManager.resetItemSet(this._champ.id)`).
     - **6-Slot Recommended Strip (`this._rec`, `y0 + 12`) in Edit Mode:**
       - When `this._editBuild === true`:
         - All 6 slots become clickable (`r.hit.setVisible(true)`), empty slots show `+`, border glows `NEON.cyan`.
         - Left-click a filled slot selects `this._editSelIdx = i`; right-click removes slot `i` immediately.
         - Row at `y0 + 66` (normally `_recNext`) switches to compact inline controls for the selected slot: `[< MOVE]`, `[MOVE >]`, `[REMOVE]` (and `[+ ADD SELECTED]` when the Detail pane has a valid non-consumable item not yet in the set!).
         - Double-clicking or clicking `[+ ADD]` in Detail pane appends the selected item (handling boots/active replacement and 6-slot cap identically to 3D `shop.js`) and persists immediately via `SaveManager.setItemSet(this._champ.id, next)`.
     - **`REC` Tab Banner (`_recBannerG`):** Displays `CUSTOM BUILD` indicator next to champion name when `this._isCustomBuild === true`, and `_computeSections()` naturally uses `this._build` for both `STARTER & BOOTS` and `CORE BUILD`.
2. **`src/scenes/TeamModeScene.js`:**
   - Line 1538 in `_tickBuyNudge(me, canShop)`: replace `const build = CHAMPIONS[me.champ]?.build || [];` with:
     ```js
     const build = this.shop?.getBuild?.()
       || resolveBuildOrder(CHAMPIONS[me.champ]?.build, SaveManager.getItemSet(me.champ));
     ```
   - This guarantees 2D Quick-Buy cards update on the very next frame after editing or resetting a custom item set.

---

## 4. Pillar 3: 5-Sticker Office Emote Wheel

### 4.1 Shared Emote Contract (`shared/moba/rules.js`)

Extend lines 421-424 of `shared/moba/rules.js` (zero schema changes):

```js
export const EMOTE_KINDS = ['mastery', 'lgtm', 'shipit', 'coffee', 'hotfix'];
export const EMOTE_COOLDOWN_MS = 4000;
export const EMOTE_DURATION_MS = 2200;

export const EMOTE_META = {
  mastery: { kind: 'mastery', label: 'MASTERY',     short: 'MASTERY', color: '#f0d58a', hex: 0xf0d58a, pos: 'c' },
  lgtm:    { kind: 'lgtm',    label: 'LGTM',        short: 'LGTM',    color: '#4ade80', hex: 0x4ade80, pos: 'n' },
  shipit:  { kind: 'shipit',  label: 'SHIP IT',     short: 'SHIP IT', color: '#22d3ee', hex: 0x22d3ee, pos: 'e' },
  coffee:  { kind: 'coffee',  label: 'NEED COFFEE', short: 'COFFEE',  color: '#f59e0b', hex: 0xf59e0b, pos: 's' },
  hotfix:  { kind: 'hotfix',  label: 'HOTFIX',      short: 'HOTFIX',  color: '#ff4757', hex: 0xff4757, pos: 'w' },
};
```

### 4.2 Authoritative Network & Offline Parity (`TeamRoom.js`, `OfflineSim.js`)

- **Wire payload (unchanged schema):**
  - Client -> Server: `send('emote', { kind, level })` where `kind` is in `EMOTE_KINDS` and `level` is `1..7`.
  - Server -> Client: `'emote'` message `{ sid, name, champ, team, kind, level, tier, x, y, ts }` (or `{ denied: true, reason: 'cooldown', retryMs }` to sender only).
- **`server/rooms/TeamRoom.js` (lines 973-1009):**
  - Already validates `EMOTE_KINDS.includes(msg.kind)`, enforces `EMOTE_COOLDOWN_MS`, blocks dead/spectator/bot senders, clamps `level` `1..7`, echoes `kind: msg.kind`, and sends to enemy team strictly when `this.canSee(enemyTeam, ch, now)` (100% FoW-safe in bushes).
  - Update line 973 JSDoc comment to list all 5 kinds.
- **`src/entities/moba/OfflineSim.js` (lines 1342-1371):**
  - Fix line 1363: replace hardcoded `kind: 'mastery',` with `kind: m.kind,`.
  - Match `TeamRoom.js` `tier` formula (lines 987-989): `const tier = level >= 6 ? 3 : (level >= 4 ? 2 : (((me.level || 1) >= 14 || ka >= 12) ? 3 : (((me.level || 1) >= 9 || ka >= 6) ? 2 : 1)));`.

### 4.3 Radial Emote Wheel Component (`src/three/hud/emotewheel.js` — NEW)

Mirrors `src/three/hud/pingwheel.js` so layout, pointer math, viewport clamping, and styling feel native to the Cyber-IDE HUD:

- **Dimensions & Deadzones:**
  - `export const EMOTE_WHEEL_SIZE = 204;`
  - `export const EMOTE_WHEEL_DEADZONE_PX = 28;` (center medallion = `'mastery'`)
  - `export const EMOTE_TOUCH_CANCEL_PX = 128;` (outer cancel ring when `allowCancel: true`)
- **Pure Geometry Resolver (headless testable):**
  ```js
  export function resolveEmoteKind(dx, dy, { allowCancel = false } = {}) {
    const dist = Math.hypot(dx, dy);
    if (allowCancel && dist >= EMOTE_TOUCH_CANCEL_PX) return 'cancel';
    if (dist < EMOTE_WHEEL_DEADZONE_PX) return 'mastery';
    const adx = Math.abs(dx), ady = Math.abs(dy);
    if (dy < 0 && ady >= adx) return 'lgtm';     // North
    if (dx > 0 && adx >= ady) return 'shipit';   // East
    if (dy > 0 && ady >= adx) return 'coffee';   // South
    return 'hotfix';                             // West
  }
  ```
- **Visual Design (Zero Raw Unicode Emojis):**
  - 4 radial SVG wedges (`90 deg` each, inner radius `34`, outer radius `96`) + glowing central medallion (`r = 33`):
    - **Center:** `masteryCrestSvg(masteryLevel, 24)` + `MASTERY` label.
    - **North (`lgtm`, `#4ade80`):** Vector green stamp badge with thick checkmark + `LGTM`.
    - **East (`shipit`, `#22d3ee`):** Vector cyan deployment rocket / upward launch arrow + `SHIP IT`.
    - **South (`coffee`, `#f59e0b`):** Vector steaming amber coffee mug + `NEED COFFEE`.
    - **West (`hotfix`, `#ff4757`):** Vector crimson wrench inside flame arc + `HOTFIX`.
  - Dynamic SVG selection ray + tip dot from center to pointer; `.is-cancel` crimson halo when touch drag exceeds `128px`.
  - **Public API:** `createEmoteWheel({ root }) -> { open(sx, sy, opts), update(sx, sy, opts), setMasteryLevel(lv), getKind(), isOpen(), close(), dispose() }`.

### 4.4 Input, Keybind & Touch Integration

1. **`src/core/SaveManager.js`:**
   - Add `emote: 'KeyT'` to `DEFAULT_KEYBINDS` (line 48).
2. **`src/three/core/Input.js`:**
   - Fix `triggerEmote(kind = 'mastery')` (lines 507-529):
     ```js
     const validKind = (typeof kind === 'string' && R.EMOTE_KINDS.includes(kind)) ? kind : 'mastery';
     send('emote', { kind: validKind, level });
     ```
   - Add `emoteSess = null` and helpers `openEmoteWheel(trigger, clientX, clientY, keyCode)`, `commitEmoteWheel(clientX, clientY)`, `cancelEmoteWheel()` mirroring `pingSess`:
     - Opens only when `mode !== 'story'`, `!isSpectator()`, `canAct()`, `me() && !me().dead`, and `now() - lastEmoteAt >= EMOTE_CLIENT_THROTTLE_MS`.
     - If already on cooldown, shows subtle non-spammy cooldown feedback (no wheel open).
     - `onKeyDown`: `case 'emote':` (default `KeyT`) opens `emoteWheel` at `(rawClientX, rawClientY)` when `!emoteSess && !pingSess && mode !== 'story'`.
     - `onWinPointerMove`: if `emoteSess`, updates `hooks.emoteWheel.update(ev.clientX, ev.clientY)`.
     - `onWinPointerDownCapture`: right-click while `emoteSess` is active cancels the emote wheel cleanly (`ev.preventDefault(); cancelEmoteWheel();`).
     - `onKeyUp`: releasing `emoteSess.keyCode` commits `commitEmoteWheel(rawClientX, rawClientY)` -> calls `triggerEmote(kind)` unless `kind === 'cancel'`.
     - `Escape`, `onBlur`, spectator switch, or blocked state cancels `emoteWheel`.
     - `Ctrl+6` (`Digit6` / `Numpad6`) continues to quick-fire `triggerEmote('mastery')` directly.
3. **`src/three/core/Renderer.js`:**
   - Register `input.hooks.emoteWheel` getter (right after `pingWheel` at line 964) returning `(mods.hud && mods.hud.emoteWheel) || null`.
4. **`src/three/hud/hud.js` & `src/three/hud/extras.js`:**
   - `hud.js`: instantiate `const emoteWheel = createEmoteWheel({ root });`, pass `emoteWheel` in `hudApi` and return object, sync `emoteWheel.setMasteryLevel(myMasteryLv)` on mastery updates, and call `emoteWheel.dispose()` on teardown.
   - `hud.js` top-bar `bEmote` button (lines 438-460): keep click/tap quick-firing `'mastery'`, update tooltip to `Emote Wheel (Hold T) / Mastery Lv ${myMasteryLv} (Ctrl+6)`.
   - `extras.js` touch button `uMasteryBtn` (lines 1219-1235): upgrade from tap-only to **press-and-drag Emote Wheel** (mirroring `tpingBtn` lines 1139-1200):
     - `pointerdown`: captures pointer, records `{ id, x0, y0 }`, opens `emoteWheel.open(e.clientX, e.clientY, { allowCancel: true })`.
     - `pointermove`: calls `emoteWheel.update(e.clientX, e.clientY, { allowCancel: true })`, toggles `.is-cancel` state and cancel indicator pill when `dist >= 128px`.
     - `pointerup`: resolves `finalKind`; if `finalKind !== 'cancel'`, invokes `input.triggerEmote(finalKind)` (fallback `send('emote', { kind: finalKind, level })`). Quick tap (`< 28px` movement) naturally resolves to `'mastery'`.
     - `pointercancel` / spectator toggle: calls `clearTouchEmote()`.
   - Add `'emote'` keybind row to the Pause -> Keybinds panel in `extras.js` (`Emote Wheel`).

### 4.5 3D Pooled Vector Billboards (`src/three/fx/router.js`)

Generalize the existing pooled Mastery Crest renderer (lines 110-122 and 2459-2811) into a unified pooled Office Emote system (`MAX_EMOTES = 10`, zero per-frame allocations):

- **Texture Cache (`emoteTexMap`, max 11 `256x256` `CanvasTexture` entries):**
  - Key `'mastery:' + lv` (`lv` in `1..7`): reuses existing `getMasteryCrestTex(lv)`.
  - Key `'lgtm'`: Painted vector approval stamp — dark emerald obsidian hex shield with glowing `#4ade80` double-border, angled bright lime checkmark stroke, circuit corner ticks, and bold crisp `LGTM` plate at bottom.
  - Key `'shipit'`: Painted vector deploy rocket — deep midnight-cyan badge with `#22d3ee` orbital launch ring, stylized white-and-cyan rocket silhouette ascending diagonally with golden exhaust cone, and crisp `SHIP IT` ribbon.
  - Key `'coffee'`: Painted vector steaming mug — dark espresso-slate badge with `#f59e0b` warm amber rim, white-and-amber ceramic office mug with handle, three curving translucent steam ribbons, and crisp `NEED COFFEE` banner.
  - Key `'hotfix'`: Painted vector fire-wrench — dark crimson-obsidian warning octagon with `#ff4757` alert rim, layered orange-red flame halo behind a crossed metallic steel wrench, and bold `HOTFIX` banner.
- **Dispatch (`playEmote(m)` replacing `playMasteryEmote(m)`):**
  - Accepts any `m.kind` in `EMOTE_KINDS` (drops `if (m.kind && m.kind !== 'mastery') return;`).
  - Reuses existing per-champion slot deduplication (`acquireEmoteSlot(m.sid)`), head socket tracking (`units.getSocketWorldPos(m.sid, 'head', _emotePos)`), elastic pop-in / float-rise / fade-out curve (`EMOTE_LIFETIME = 1.9`s), and `reducedMotion` branch.
  - Emits per-kind spark bursts & ground ring (`SH.RING`) tinted to `EMOTE_META[kind].hex` (respecting `scaleCount` and `reducedMotion`).
  - Plays `AudioManager.officeEmote?.(kind, level)`.
  - Clean disposal of all cached textures in `disposeEmotes()`.

### 4.6 2D Floating Badges & Emote Wheel (`src/scenes/TeamModeScene.js`)

- Line 808: accept all kinds in `R.EMOTE_KINDS`.
- Add `_showEmoteBadge(sid, x, y, kind, level)`:
  - For `kind === 'mastery'`, delegates to existing `_showMasteryEmote(sid, x, y, level)`.
  - For `'lgtm' | 'shipit' | 'coffee' | 'hotfix'`, renders a crisp vector Phaser `Container` (glow sprite + `Phaser.GameObjects.Graphics` emblem matching the 3D sticker design + crisp monospace `Text` label, zero emojis), registered in `this._activeEmotes` with identical deduplication, spark bursts, and rise/fade tween (destroyed cleanly on completion and scene shutdown).
- Keyboard & Wheel in 2D:
  - Import `createEmoteWheel` from `../three/hud/emotewheel.js` (pure DOM, zero Three.js imports!).
  - Mount lazily on `document.body` (only when `this.scene.key !== 'StoryWorldScene'`), wire `KeyT` hold/release using `SaveManager.getKeybinds().emote || 'KeyT'`, call `this._triggerEmote(kind)`, and dispose inside `_onShutdown()`.
  - Update `_triggerEmote(kind = 'mastery')` (line 3607) to accept and send any valid `kind` in `R.EMOTE_KINDS`.

### 4.7 Procedural Office Emote SFX (`src/core/AudioManager.js`)

Add `officeEmote(kind = 'mastery', level = 1, spatial = null)` directly after `masteryEmote()` (line 1249):

| Kind | Procedural Synthesis Recipe (`bus: 'sfx'`, throttled `150ms`) |
|---|---|
| `mastery` | Delegates to `this.masteryEmote(level, spatial)` (unchanged Lv 1-7 scaling fanfare). |
| `lgtm` | Crisp rubber-stamp thump (`S.sweep(190, 72, 65, 'triangle', 0.085)`) + bright green PR-approved chime (`S.digital({ notes: [523.3, 784.0, 1046.5], stepMs: 42, durMs: 145, type: 'triangle', gain: 0.055 })`). |
| `shipit` | Ascending rocket whoosh (`S.whoosh({ f0: 420, f1: 3100, q: 2.6, durMs: 250, gain: 0.048, pink: true })`) + launch chord (`S.digital({ notes: [587.3, 880.0, 1174.7, 1568.0], stepMs: 38, durMs: 180, type: 'triangle', gain: 0.056 })`). |
| `coffee` | Ceramic mug clink (`S.tone(1520, 95, 'sine', 0.052, 2)`) + warm steam hiss (`S.whoosh({ f0: 1800, f1: 3400, q: 1.8, durMs: 220, gain: 0.026, pink: true })`) + cozy rising fifth (`S.digital({ notes: [440.0, 659.3], stepMs: 65, durMs: 170, type: 'sine', gain: 0.048 })`). |
| `hotfix` | Metallic wrench clank (`S.metallicCrack({ f0: 2150, f1: 820, durMs: 70, gain: 0.085 })`) + urgent pager double-chirp (`S.digital({ notes: [880.0, 1318.5, 880.0], stepMs: 48, durMs: 130, type: 'square', gain: 0.036 })`). |

---

## 5. Pillar 4A: 3D Story Mode 2.0 Upgrade (`src/story2/` & `src/three/story/`)

### 5.1 Multi-Phase Office Bosses (`src/story2/bugs.js`, `src/story2/StorySim.js`, `src/story2/floors/f1.js`)

#### A. Boss Catalog (`src/story2/bugs.js`)

Add 3 multi-phase boss specs to `STORY_BUGS` (with `boss: true`, `phase2Pct: 0.5`, and clean 2D procedural canvas textures in `ensureStoryTextures` so 2D `StoryWorldScene` also renders them cleanly):

| Unit Kind | Display Name | Title | HP | DMG | Speed | Range | Gold / XP | Size | Phase 2 Name & Aura Color |
|---|---|---|---|---|---|---|---|---|---|
| `boss_pm` | `Product Manager` | `Scope Creep Overlord` | `1600` | `26` | `175` | `310` | `160 / 320` | `78` | `SCOPE PIVOT` (`0xb084ff`) |
| `boss_legacy` | `Legacy Boss` | `COBOL Monolith` | `2200` | `36` | `155` | `135` | `240 / 420` | `88` | `UNHANDLED EXCEPTION` (`0xff9800`) |
| `boss_deadline` | `THE DEADLINE` | `Midnight Crunch Avatar` | `2600` | `42` | `190` | `240` | `320 / 500` | `92` | `OVERTIME ENRAGE` (`0xff3b3b`) |

#### B. Multi-Phase Telegraph & Attack State Machine (`src/story2/StorySim.js`)

Extend `StorySim` cleanly without modifying 5v5 `OfflineSim` gameplay:

1. **Boss Spawn & Floor 1 Integration (`src/story2/floors/f1.js`):**
   - `f1.js` adds an optional `bosses` array + `nest.spawnsBoss` hook:
     - **Open Office Mini-Boss:** `boss_pm` stationed at `{ x: 3600, y: 660 }` in `office` (patrols northern cubicle bay; defeating drops bonus gold + coffee pickup).
     - **Server Room Floor Boss:** `n_server` Bug Nest sets `spawnsBoss: { kind: 'boss_legacy', drops: { kind: 'keycard', key: 'blue' } }`. When `n_server` dies, `boss_legacy` erupts from the rubble with an immediate shockwave and holds the `blue` keycard (lock-in door `d_server` remains closed until `boss_legacy` and remaining room bugs are defeated!).
     - **Records Archive Final Guardian:** `boss_deadline` stationed at `{ x: 6350, y: 780 }` in `records` guarding the `STAIRS UP` exit (exit trigger requires `!this._bossAliveInRoom('records')` so players must defeat `THE DEADLINE` before ascending!).
   - Add `StorySim.debug('spawnBoss', kind, x, y)` for deterministic headless/manual testing of all 3 bosses.
2. **Boss Tick & Deterministic Attack Patterns (`_bossTick(u, dt)`):**
   - Tracks per-boss state: `u._phase = 1 | 2`, `u._castAt`, `u._telegraph` (active pending slam), `u._patternIdx`.
   - **Phase 2 Transition:** The first tick `u.hp <= u.maxHp * (sp.phase2Pct || 0.5)` while `u._phase === 1`:
     - Sets `u._phase = 2`, grants brief `450ms` windup, boosts speed (`+18%` for `boss_pm`/`boss_legacy`, `+25%` for `boss_deadline`), clears minor slows, and emits:
       ```js
       this.emit('story', { k: 'bossPhase', id: u.id, kind: u.kind, name: sp.name, phase: 2, label: sp.phase2Label, color: sp.phase2Color, x: Math.round(u.x), y: Math.round(u.y) });
       ```
   - **Telegraphed Abilities (fair dodge windows `850ms..1050ms`):**
     - `boss_pm`:
       - *Scope Creep Circle* (`circle`, `r: 190`, `delayMs: 950`, dmg `75`, slow `35% 1.4s`; Phase 2 casts **twin staggered circles** offset by `150px`).
       - *Urgent Ping* (summons 2 `bug_ladybug` adds capped at 4 active per boss).
     - `boss_legacy`:
       - *Deprecated Slam* (`circle`, `r: 240`, `delayMs: 1050`, dmg `110`, stun `600ms`; Phase 2 adds a delayed outer `donut` shock ring `rInner: 210, r: 370`, `delayMs: 750`).
       - *Tech Debt Line* (`line`, `len: 520`, `w: 110`, `delayMs: 850`, dmg `95`, slow `40% 1.2s`).
     - `boss_deadline`:
       - *Crunch Pulse* (`circle`, `r: 260`, `delayMs: 900`, dmg `120`, slow `45% 1.5s`; Phase 2 casts 3-ring expanding cadence).
       - *Countdown Beam* (`line`, `len: 640`, `w: 120`, `delayMs: 950`, dmg `135`, stun `500ms`).
   - **Emitted Story Events (zero new Colyseus schema fields):**
     - `bossSpawn`: `{ k: 'bossSpawn', id, kind, name, title, hp, maxHp, phase: 1, x, y }`
     - `bossTelegraph`: `{ k: 'bossTelegraph', id, kind, name, ability, shape, x, y, tx, ty, r, rInner, len, w, delayMs, color }`
     - `bossSlam`: `{ k: 'bossSlam', id, kind, shape, x, y, tx, ty, r, rInner, len, w, color }`
     - `bossDown`: `{ k: 'bossDown', id, kind, name, x, y }`
     - `combatHit`: emitted on non-zero damage to story units `{ k: 'combatHit', id, x, y, dmg, kill, isBoss, color }`
     - `pickup`: include `x: Math.round(p.x), y: Math.round(p.y)` on existing `story { k: 'pickup', ... }` payload.
   - **Pickup Magnet Assist (`_storyTick`):** Pickups within `185 px` of alive local champion gently accelerate toward the champion (`340 px/s`) before collecting at `PICKUP_RANGE` (`85 px`), making loot feel responsive while keeping pickups visually grounded.
   - **Objective Tracker (`_objective()`):** Remove raw Unicode emojis from `StorySim._objective()` strings (`Take the stairs up`, `Open the door with the ${K} keycard`, `Defeat ${boss.name} in ${room.name}`, `Destroy the bug nest in ${room.name}`, `Optional: talk to ${npc.name}`).

### 5.2 3D Story Sculpted Bosses, Floor, Pickups & VfxPool Integration (`src/three/story/*`)

1. **`src/three/fx/router.js` (1-line non-breaking export):**
   - Expose `vfxPool` on the returned object from `createFx(...)` (line 3020) so Story Mode shares the already-initialized `VfxPoolRegistry` (zero duplicate shader compiles, zero extra atlas textures).
2. **`src/three/story/vfx.js` (NEW — Pooled 3D Story VFX Controller):**
   - `createStoryVfx({ scene, source, vfxPool, camera }) -> { update(dtSec, tSec), dispose() }`.
   - Fixed-size pooled ground telegraph meshes (`MAX_TELEGRAPHS = 8`: circle fill disc + expanding outer ring, line runway strip, donut ring) with zero per-frame allocations.
   - **Combat Hit Sparks & Kill AoE Rings (`combatHit`):**
     - On hit: `vfxPool.spawnEffect` burst of `6..12` `'glint'` sparks (crimson/amber for normal hits, gold/violet for boss hits).
     - On kill (`kill: true`): expanding `'ribbon'` / `'polarRing'` AoE shockwave + `'shard'` burst + heavier shockwave + camera shake on `bossDown`.
   - **Boss Telegraph Slams (`bossTelegraph` -> `bossSlam`):**
     - Animates glowing hazard floor zone filling smoothly from `0 -> 1` over `delayMs` (amber `#ff9800` for Legacy, violet `#b084ff` for PM, crimson `#ff3b3b` for Deadline).
     - On `bossSlam`: detonates a `vfxPool` `'domeHalf'` / `'polarRing'` shockwave + `'debris'` column + radial sparks.
   - **Phase 2 Boss Shift Aura (`bossPhase`):**
     - Fires an immediate Phase-Shift eruption (`'vortex'` + `'glint'` ring) and activates a pooled tracking ground aura (`'vortex'` shader mesh or pulsing additive torus ring) anchored under the Phase 2 boss until `bossDown`.
   - **Pickup Collection Burst (`pickup`):** Fires golden/cyan/emerald rising `'glint'` burst at `(m.x * S, 0.4, m.y * S)`.
3. **`src/three/story/bugs.js`:**
   - Add 3 sculpted vertex-colored boss geometries (`boss_pm`, `boss_legacy`, `boss_deadline`) with distinct programmer-office silhouettes (PM Kanban suit + floating priority badges; Legacy COBOL armored server-beetle + CRT terminal visor; Deadline crimson clock/hourglass monolith with rotating hands).
   - Map `lookOf(kind)` cleanly to `'boss_pm'`, `'boss_legacy'`, `'boss_deadline'`.
   - Add dedicated `Batch` slots (cap `4` each) with Phase 2 scale surge (`1.12x`) + rapid emissive pulse when `u._phase === 2`.
4. **`src/three/story/pickups.js`:**
   - Add a pooled magnetic tether ring/halo around each pickup that brightens and widens when the local champion enters `200 px` (`2.0` world units), with smooth height rise and spin acceleration as the pickup pulls in.
5. **`src/three/story/floor.js`:**
   - Enhance lock-in doors and boss rooms with subtle pulsing floor hazard strip lights when a room is locked in (`setRoomLocked(roomId, locked)`).
6. **`src/three/story/launch.js`:**
   - Instantiate `storyVfx = createStoryVfx({ scene: renderer.scene, source, vfxPool: renderer.modules.fx?.vfxPool || null, camera: renderer.camera })` after `await renderer.ready`, step it in `loop`, and dispose in `stop()`.
   - Update `openStoryChampPicker` (lines 41-90):
     - Replace the book-emoji `CHOOSE STORY CHAMPION` heading with `${hudIconHtml('clipboard', 20, '#ffd23f')}<span>CHOOSE STORY CHAMPION</span>`.
     - Replace hardcoded `"18 office heroes"` (line 53) with `` `Pick any of the ${CHAMPION_IDS.length} office heroes to run Floor 1 in 3D` ``.
     - Replace `c.emoji` (line 68) with `champCrestSvg(id, 42)` (`select-icons.js`).
   - Update line 145 status text to `'STORY MODE · ' + floorDef.clock + ' · ' + floorDef.name` (zero emojis).

### 5.3 Zero-Emoji Cyber-IDE Story HUD (`src/three/story/ui.js`)

- Import `hudIconHtml`, `statIconHtml` from `../hud/shop.js` and `champCrestSvg` from `../hud/select-icons.js`.
- Define two crisp inline `36x36` painted SVG speaker badges locally (`RUBBER_DUCK_SVG` and `STICKY_NOTE_SVG`, unique `bsst-*` IDs, zero emojis).
- **Zero-Emoji Audit:** Purge every raw Unicode emoji in `ui.js` (duck, memo, speech-bubble, trophy, ladybug, stopwatch, handshake, play, silhouettes, house, clock, key, lock, medal codepoints) and replace with crisp inline SVG icons.
- **Cyber-IDE Visual Polish:**
  - Chamfered dark-slate glass HUD chips (`rgba(8, 15, 25, 0.90)` with cyan/gold hairlines) matching `hud-lol.css`.
  - Top bar chips render vector icons (`deadlineClock`, `bug`, `lock`/`unlock` + key name).
  - Dialogue box portrait renders `champCrestSvg(n.who, 56)` for champions, `RUBBER_DUCK_SVG` for `duck`, `STICKY_NOTE_SVG` for `note`.
  - Talk prompt uses `hudIconHtml('chat', 15, '#7ed957')` + `[T]` styled keycap badge.
  - **Boss Health Bar Widget (`.sty-boss`, top-center under objective banner):**
    - Automatically shown whenever an alive boss is active/aggroed (tracks nearest engaged boss).
    - Shows boss name, title, `PHASE I` / `PHASE II` glowing badge, smooth HP bar with white damage-lag fill, numeric `HP / MaxHP`, and an animated telegraph warning banner (`[!] DEPRECATED SLAM`) during `bossTelegraph`.
    - Triggers a crisp 1.4s Phase Shift alert banner on `bossPhase` (`PHASE II · UNHANDLED EXCEPTION`).

---

## 6. Pillar 4B: 3D Bug Hunt Upgrade (`src/three/hunt/`)

### 6.1 Enhanced Combo Multiplier & Roguelike Office Perks (`src/three/hunt/sim.js`)

#### A. 4-Tier Combo Multiplier System

Upgrade `comboMult`, `comboTier`, `comboColor` in `src/three/hunt/sim.js`:

| Combo Count | Tier | Multiplier | HUD Color | Label |
|---|---|---|---|---|
| `1..2` | `0` | `1.0x` | `#ffffff` | — |
| `3..4` | `1` | `1.5x` | `#ffd23f` | `HOT STREAK` |
| `5..9` | `2` | `2.0x` | `#ff9800` | `FLOW STATE` |
| `10..14` | `3` | `3.0x` | `#ff5252` | `10X ENGINEER` |
| `15+` | `4` | `4.0x` | `#e879f9` | `OVERCLOCK FRENZY` |

- Track `this.bestCombo = 0`, `this.comboWindowMs = COMBO_WINDOW_MS` (base `1500ms`, extended by `+450ms` per stack of `rubber_duck_shield`), and expose `comboProgress()` returning `Math.max(0, Math.min(1, this.comboTimeoutMs / this.comboWindowMs))` for the live HUD decay bar.
- Effective score multiplier on kill: `comboMult(this.combo) + 0.25 * this.perkStacks('turbo_coffee')`.

#### B. Wave Milestone Roguelike Perk System (`HUNT_PERKS`)

Export the 5-perk catalog from `src/three/hunt/sim.js`:

```js
export const HUNT_PERKS = {
  overclock_swing: {
    id: 'overclock_swing',
    name: 'Overclock Swing',
    tag: '+DAMAGE & REACH',
    color: 0xff9800,
    maxStacks: 3,
    desc: '+1 smash damage and +35% laptop swing radius per stack.',
  },
  caffeine_dash: {
    id: 'caffeine_dash',
    name: 'Caffeine Dash',
    tag: 'SPEED & BURST DASH',
    color: 0x22d3ee,
    maxStacks: 3,
    desc: '+22% move speed and holding smash triggers a burst dash (2.2s CD).',
  },
  debugger_nova: {
    id: 'debugger_nova',
    name: 'Debugger Nova',
    tag: 'AOE SHOCKWAVE',
    color: 0xb084ff,
    maxStacks: 3,
    desc: 'Every 4th bug kill triggers a violet shockwave damaging nearby bugs.',
  },
  rubber_duck_shield: {
    id: 'rubber_duck_shield',
    name: 'Rubber Duck Shield',
    tag: 'DEBUFF BLOCK & COMBO+',
    color: 0xffd23f,
    maxStacks: 3,
    desc: 'Blocks Intern Bot debuffs into a speed boost, +450ms combo window, +5s wave bonus.',
  },
  turbo_coffee: {
    id: 'turbo_coffee',
    name: 'Turbo Coffee',
    tag: 'LOOT MAGNET & SCORE+',
    color: 0x7ed957,
    maxStacks: 3,
    desc: '-18% pickup spawn time, +65px pickup magnet range, and +0.25x score multiplier.',
  },
};
export const HUNT_PERK_IDS = Object.keys(HUNT_PERKS);
```

#### C. Wave & Perk Draft Mechanics in `HuntSim`

1. **Constructor Options (100% backwards-compatible):**
   - `new HuntSim({ levelIndex, rng, flags, touch, endless = false, initialPerks = null, waveOffset = 0 })`
   - `this.endless = !!o.endless;`
   - `this.wave = 1 + Math.max(0, o.waveOffset | 0);`
   - `this.wavesCleared = 0;`
   - `this.perks = {};` (hydrated safely from `o.initialPerks` if carrying perks across Campaign levels in `launch.js`)
   - `this.pendingPerkOffer = null;` (array of 3 `HUNT_PERKS` definitions while `this.state === 'perk_pick'`)
   - `this._novaKillCount = 0; this._dashReadyAt = 0; this._dashUntil = 0;`
2. **Every-3-Waves Trigger:**
   - **Endless Wave Mode (`endless: true`):**
     - Clearing all bugs in wave `W` increments `this.wavesCleared++`, awards wave-clear score bonus (`150 * W`), and adds deadline time (`+22000ms + 5000ms * perkStacks('rubber_duck_shield')`, capped at `65000ms`).
     - If `this.wavesCleared % 3 === 0` and at least 1 perk is below `maxStacks`, `HuntSim` enters `this.state = 'perk_pick'`, pauses the deadline clock, rolls 3 distinct eligible perks (using `this.rng`), stores `this.pendingPerkOffer`, and emits `perkOffer { wave: this.wavesCleared, choices }`.
     - Otherwise immediately spawns wave `W + 1` via `_spawnEndlessWave(W + 1)` and emits `waveStart { wave: W + 1, totalBugs }`.
   - **Campaign Mode (`endless: false`):**
     - Existing 12-level star grading (`starsFor`) and `commitWin` persistence remain 100% unchanged!
     - `launch.js` maintains an optional session `runState = { wavesCleared, perks }` across `next()` clicks; after every 3rd campaign level cleared (`(levelIndex + 1) % 3 === 0`, i.e. World 1-3, 2-3, 3-3), clearing the level triggers a bonus 1-of-3 Office Perk pick before loading the next world!
     - Players can also jump directly into **ENDLESS WAVES** from the Hunt pause/win/lose overlays (or `launchHunt({ endless: true })`).
   - **Public Method `pickPerk(perkId)`:**
     - Validates `this.state === 'perk_pick'` and `perkId` is in `this.pendingPerkOffer` (or valid `HUNT_PERKS` entry under `maxStacks`).
     - Increments `this.perks[perkId] = (this.perks[perkId] || 0) + 1`.
     - Recomputes derived hunter stats (`_recalcPerkMods()`), clears `this.pendingPerkOffer = null`, restores `this.state = 'playing'`, emits `perkPicked { perk: HUNT_PERKS[perkId], stacks }`, and spawns the next endless wave when `this.endless`.
   - **Public Helper `triggerPerkOffer()`:** Deterministic helper used by Endless wave 3/6/9 transitions, Campaign world transitions, and automated tests to roll 3 distinct eligible perks and enter `'perk_pick'`.
3. **Exact Perk Mechanics in `HuntSim.update(dtMs)`:**
   - `overclock_swing`: `const reach = PLAYER_RADIUS * (1 + 0.35 * stacks);` and `const dmg = this.isActive('opus') ? 999 : (1 + stacks);`.
   - `caffeine_dash`: base move speed multiplied by `(1 + 0.22 * stacks)`; calling `setHold(true)` when `stacks > 0 && this.now >= this._dashReadyAt` sets `this._dashUntil = this.now + 260`, `this._dashReadyAt = this.now + 2200`, temporarily multiplies speed by `1.6x`, and emits `perkProc { perk: 'caffeine_dash', x: h.x, y: h.y }`.
   - `debugger_nova`: on every bug kill, `this._novaKillCount++`; every 4th kill when `stacks > 0`, deals `stacks >= 3 ? 2 : 1` damage to every alive visible bug within `r = 160 + 35 * (stacks - 1)` px of the killed bug, emitting `perkProc { perk: 'debugger_nova', x: b.x, y: b.y, r, hits }`.
   - `rubber_duck_shield`: in `_collect(p)`, if `p.def.category === 'debuff'` (`haiku` / Intern Bot) and `stacks > 0`, blocks the negative debuff, grants a `3000ms` `+15%` speed buff (`_label: 'DUCK SHIELD'`), and emits `perkProc { perk: 'rubber_duck_shield', x: h.x, y: h.y }`. Also extends `this.comboWindowMs = COMBO_WINDOW_MS + 450 * stacks`.
   - `turbo_coffee`: scales effective pickup spawn cadence by `Math.max(0.45, 1 - 0.18 * stacks)`, magnetically pulls pickups within `PICKUP_RADIUS + PLAYER_RADIUS + 65 * stacks` toward Hunter at `420 px/s`, and adds `+0.25 * stacks` to kill score multiplier.

### 6.2 Richer 3D Bug Hunt VFX & HUD (`src/three/hunt/{fx,view,hud,launch}.js`)

1. **`src/three/hunt/fx.js`:**
   - Expand fixed shockwave ring pool (`6 -> 12`) and add fixed impact flash-disc pool (`8` additive circles for bright 120ms hit pops) + increase default particle cap to `420` desktop / `220` mobile.
   - Add `killBurst(x, y, color, tier)` emitting dual-tone radial sparks, upward bug-shell fragments, and tier-scaled double shockwaves (double concentric ring at tier `>= 2`, chromatic magenta-gold flash ring at tier `4`).
   - Add `novaPulse(x, y, rWorld, color)` expanding a bold violet ring + concentric inner ripple + radial code-glyph shower.
2. **`src/three/hunt/view.js`:**
   - Add a zero-alloc Hunter **Combo Aura Ring** mesh (`RingGeometry`, radius `0.58`) anchored at `(wx(h.x), 0.04, wz(h.y))`: invisible at combo `< 3`, smoothly pulses & shifts tint across tiers (`#ffd23f` -> `#ff9800` -> `#ff5252` -> `#e879f9`), and widens briefly on `caffeine_dash` or `overclock_swing`.
   - Wire `sim.on('perkOffer', ...)`: pauses input hold, opens `hud.showPerkModal(...)`, binds keys `1`/`2`/`3` while perk modal is open.
   - Wire `sim.on('perkPicked', ...)`: plays `AudioManager.reward()`, emits golden burst + shockwave on Hunter, updates HUD perk tray.
   - Wire `sim.on('perkProc', ...)`: spawns `fx.novaPulse` (`debugger_nova`), cyan speed burst + shockwave (`caffeine_dash`), or golden shield ripple + floating `BLOCKED!` (`rubber_duck_shield`).
   - Wire `sim.on('waveStart', ...)`: plays `AudioManager.combo(1)`, flashes wave banner toast (`WAVE ${wave}`).
3. **`src/three/hunt/hud.js`:**
   - **Combo Multiplier HUD:** Upgraded `.hx-combo` block showing `COMBO x${combo}`, tier label (`FLOW STATE` / `10X ENGINEER` / `OVERCLOCK FRENZY`), multiplier badge (`${mult.toFixed(2)}x`), and live smooth decay bar (`.hx-combo-bar > i`, width `sim.comboProgress() * 100%`).
   - **Active Perks Strip (`.hx-perks`, top-left under `BUGS`):** Compact badges with bespoke inline `20x20` SVG icon (unique `bhpk-*` IDs, zero emojis) and stack pill (`x1..x3`).
   - **Roguelike Perk Picker Modal (`showPerkModal(wave, choices, onPick)`):**
     - Cyber-IDE 3-card layout (`1`, `2`, `3` keyboard badges + pointer click/tap), showing bespoke `36x36` perk SVG, name, tag, current -> next stack level, and mechanic description.
   - **Endless Waves Entry:** Add `ENDLESS WAVES` button to Win / Lose / Pause overlays (wired to `hooks.endless()` in `launch.js`).
   - **Zero-Emoji Cleanup:** Replace star glyph / hat emoji text in `showWin` with clean inline SVG stars and crisp text labels (`NEW HAT: ${h.name}`).

---

## 7. Implementation File Ownership & Wave Plan

Disjoint file ownership for parallel implementation waves (zero conflicting edits with Specs A, B, or C):

| Wave / Slice | Owned Files | Purpose |
|---|---|---|
| **Slice D1 (Stance Icons)** | `src/three/hud/skill-icons-stances.js` (NEW), `src/three/hud/skill-icons.js`, `src/entities/moba/MobaHud.js`, `src/ui/moba/InfoPanel.js` | 18 painted stance SVGs (`bsks-*`), barrel re-export, 2D live stance hot-swap parity. |
| **Slice D2 (Custom Item Sets)** | `shared/moba/items.js`, `src/core/SaveManager.js`, `src/three/hud/shop.js`, `src/three/hud/hud-lol.css`, `src/ui/moba/ShopPanel.js`, `src/core/I18n.js` | Shared sanitization/resolution, `SaveManager` item-set API, 3D & 2D Custom Build editor + Quick-Buy wiring. |
| **Slice D3 (Office Emote Wheel)** | `shared/moba/rules.js`, `src/three/hud/emotewheel.js` (NEW), `src/three/core/Input.js`, `src/three/core/Renderer.js`, `src/three/hud/hud.js`, `src/three/hud/extras.js`, `src/three/fx/router.js`, `src/entities/moba/OfflineSim.js`, `src/scenes/TeamModeScene.js`, `src/core/AudioManager.js`, `server/rooms/TeamRoom.js` (JSDoc only) | 5-sticker radial wheel (`T` / touch drag / `Ctrl+6`), FoW-safe parity, pooled 3D billboards, 2D floating badges, procedural SFX. (Note: `TeamModeScene.js` also picks up the 2-line 2D Quick-Buy `getBuild()` read.) |
| **Slice D4 (3D Story 2.0)** | `src/story2/bugs.js`, `src/story2/StorySim.js`, `src/story2/floors/f1.js`, `src/three/story/vfx.js` (NEW), `src/three/story/bugs.js`, `src/three/story/floor.js`, `src/three/story/pickups.js`, `src/three/story/ui.js`, `src/three/story/launch.js` | 3 multi-phase sculpted Office Bosses, `VfxPool` combat/telegraph/aura VFX, pickup magnet glow, zero-emoji Cyber-IDE Story HUD + 36-hero picker. |
| **Slice D5 (3D Bug Hunt)** | `src/three/hunt/sim.js`, `src/three/hunt/fx.js`, `src/three/hunt/view.js`, `src/three/hunt/hud.js`, `src/three/hunt/launch.js` | 4-tier combo HUD with decay bar, 5 stackable roguelike office perks every 3 waves, Endless Waves mode, richer pooled VFX. |
| **Slice D6 (Smoke Tests)** | `server/tests/content_solo_smoke.mjs` (NEW), `tools/check.mjs` | Automated headless verification suite registered in `npm run check`. |

---

## 8. Automated Smoke Test Plan (`server/tests/content_solo_smoke.mjs`)

Register `'node server/tests/content_solo_smoke.mjs'` in `SMOKE` inside `tools/check.mjs`. The test runs headlessly in Node (`< 2s`, in-memory `localStorage` stub before importing client modules) and asserts:

1. **Stance-Variant Skill Icons (18/18):**
   - Dynamically extracts every `(champId, slot, stance)` override from `CHAMPIONS` in `shared/moba/champions.js`; asserts count === `18` across `cleaner` (3), `dev` (6), `ledger` (3), `arch` (4), `cloudy` (2).
   - Verifies every key exists in `SKILL_STANCE_ICONS`, differs from base `SKILL_ICONS[champ.slot]`, resolves via `hasSkillIcon` / `getSkillSvg` / `skillIconHtml(..., size, stance)`, uses `viewBox="0 0 48 48"`, has strictly `bsks-<champ>-<slot>-<stance>-*` IDs, zero duplicate IDs across the entire 238-SVG catalog (base + stance + augment + spell + item + fallbacks), zero broken `url(#...)` refs, zero `<filter>` tags, and zero raw Unicode emojis.
   - Verifies 2D bridge `skillTexKey(champId, slot, stance)` returns `bs_sk_${champId}_${slot}_${stance}` for all 18 entries and falls back cleanly for `stack.w` (`open`/`allies`).
2. **Custom Saved Item Sets:**
   - Verifies `sanitizeItemSet` rejects consumables (`coffee`), unknown IDs, duplicates, 2nd boots (`jetpack` + `slippers`), 2nd active (`freeze_frame` + `git_revert`), and truncates >6 items cleanly.
   - Verifies `SaveManager.getItemSet` -> `setItemSet` -> reorder persistence -> `onItemSetChange` notification -> `resetItemSet` -> fallback via `resolveBuildOrder` to `CHAMPIONS[id].build`.
3. **5-Sticker Office Emote Wheel & Parity:**
   - Asserts `EMOTE_KINDS` equals `['mastery', 'lgtm', 'shipit', 'coffee', 'hotfix']` and `EMOTE_META` covers all 5 with zero emojis.
   - Tests `resolveEmoteKind(dx, dy, opts)` across deadzone (`mastery`), N (`lgtm`), E (`shipit`), S (`coffee`), W (`hotfix`), and touch cancel ring (`cancel`).
   - Runs headless `TeamRoom._doEmote` and `OfflineSim._handleEmote` across all 5 kinds: verifies acceptance, `EMOTE_COOLDOWN_MS` rate-limiting, dead/spectator/invalid-kind rejection, exact `kind` echo parity, and bush Fog-of-War isolation (hidden enemy never receives sticker).
4. **3D Story Mode 2.0 Multi-Phase Bosses & Zero-Emoji Hygiene:**
   - Instantiates `StorySim` on `f1.js`; verifies `boss_pm`, `boss_legacy`, `boss_deadline` exist in `STORY_BUGS` with `boss: true`.
   - Advances ticks to verify `bossTelegraph` -> `bossSlam` emission, HP drop `< 50%` emitting `bossPhase` (`phase: 2`), `bossDown` emission on kill, and `blue` keycard drop from `boss_legacy`.
   - Scans `src/three/story/ui.js`, `src/three/story/launch.js`, `src/three/hud/emotewheel.js`, and `src/three/hunt/hud.js` asserting zero raw Unicode emoji matches (`/\p{Extended_Pictographic}/u`).
5. **3D Bug Hunt Combo & 5 Roguelike Perks:**
   - Verifies `HUNT_PERKS` exports all 5 perks (`overclock_swing`, `caffeine_dash`, `debugger_nova`, `rubber_duck_shield`, `turbo_coffee`).
   - Verifies combo tiers `1x / 1.5x / 2x / 3x / 4x` (at 15+ streak) and `comboProgress()` decay.
   - Runs seeded headless `HuntSim({ endless: true })` through 3 waves -> asserts `state === 'perk_pick'` with 3 unique choices -> picks each of the 5 perks and verifies concrete mechanical effects (damage/reach bonus, dash proc, 4th-kill nova proc, Intern Bot debuff block + extended combo window, faster pickup cadence + score multiplier bonus).

---

## 9. Bug Smash Theme Preservation Checklist (`.agents/rules/keep-bug-theme.md`)

Every upgrade strictly preserves and deepens the programmer-office & bug-smashing identity:

- [x] **Bugs Bestiary:** All 7 Story/Hunt bug types (`Null Bug`, `Ladybug`, `Legacy Beetle`, `Race Condition`, `Memory Leak`, `Heisenbug`, `Bug Nest`) retained and upgraded with crisp hit sparks, death AoE rings, and splats; zero generic blobs.
- [x] **Dev Props:** Coffee mugs, gold coin stacks, blue keycards, sticky notes, server racks, cubicles, copiers, break-room heal rings, VS Code IDE desk backdrop, laptop smash poses, and office gear shop items all preserved and enhanced.
- [x] **Office Cast & Humor:** `Product Manager` (Scope Pivot), `Legacy Boss` (COBOL Monolith / Unhandled Exception), `THE DEADLINE` (Overtime Enrage), `Rubber Duck` narrator/shield, `Ops` coworker ally, `Intern Bot`, and office emotes (`LGTM`, `SHIP IT`, `NEED COFFEE`, `HOTFIX`, `Mastery`) stay front-and-center.
- [x] **Camera & Art Style:** Neither 3D isometric MOBA/Story camera perspective nor 2.5D tilted IDE Hunt perspective is altered.
- [x] **Zero Raw Unicode Emojis:** All new/upgraded 3D HUDs, wheels, modals, and icons use painted inline vector SVGs and procedural CanvasTextures.
