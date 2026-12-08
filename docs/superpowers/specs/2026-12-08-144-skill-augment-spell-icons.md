# Technical Specification: 144 Champion Skill, 26 Code Augment, and 6 Summoner Spell Painted Vector Icons

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Date:** 2026-12-08
- **Status:** Ready for Implementation
- **Target Systems:** 3D Three.js Cyber-IDE HUD (`src/three/hud/*`, `src/three/screens/select.js`) and 2D Phaser HUD (`src/ui/moba/*`, `src/entities/moba/MobaHud.js`, `src/scenes/TeamModeScene.js`)
- **Theme Contract:** Bug Smash programmer-office identity (`.agents/rules/keep-bug-theme.md`)

---

## 1. Executive Summary & Problem Statement

Bug Smash recently upgraded all 41 shop items to painted full-color `48x48` RPG/MOBA programmer-office vector emblems (`src/three/hud/item-icons-a.js`, `src/three/hud/item-icons-b.js`, and 2D bridge `src/ui/moba/itemIcons2d.js`). However, the remaining three gameplay icon surfaces are still inconsistent or placeholder-grade:

1. **Champion Abilities (36 champions x 4 base slots = 144 skills):**
   - Only `pixel` (`pixel.q`, `pixel.w`, `pixel.e`, `pixel.r`) carries an `iconKey` pointing to 4 flat external SVGs (`assets/moba/champions/pixel/{q,w,e,r}.svg`).
   - The other 35 champions (140 skills) fall back to 12 monochrome `currentColor` archetype glyphs (`SKILL_ARCH_SVG` in `src/three/hud/shop.js`) on the 3D HUD, and raw Unicode emoji `Text` objects in `src/entities/moba/MobaHud.js` and `src/ui/moba/InfoPanel.js` on the 2D HUD.
   - Champion Select (`src/three/hud/champselect.js` and `src/three/screens/select.js`) shows text-only `Q` / `W` / `E` / `R` buttons without skill artwork.
2. **Code Augments (26 augments in `shared/moba/augments.js`):**
   - Both the 3D modal (`src/three/hud/augments.js`) and 2D overlay (`src/ui/moba/AugmentPanel.js`) render raw Unicode emojis (`a.icon`), and `src/three/hud/scoreboard.js` displays a generic sparkle glyph plus single rarity initial.
3. **Summoner Spells (6 office perks in `shared/moba/spells.js`):**
   - 3D HUD renders monochrome `24x24` `currentColor` silhouettes (`SPELL_ICONS` in `src/three/hud/select-icons.js`) and raw Unicode emojis in `src/three/hud/tooltip.js` (`spellCardHtml`).
   - 2D HUD (`MobaHud.js`, `InfoPanel.js`) renders raw Unicode emojis (`sp.icon`).

### Goals

- Author **176 bespoke, painted full-color `48x48` inline SVG emblems**:
  - **144** champion skill emblems across 6 parallel batch modules (`skill-icons-b1.js` through `skill-icons-b6.js`, 6 champions x 4 skills = 24 emblems each).
  - **26** Code Augment emblems with tier-coded metallic frames (Silver / Gold / Prismatic) and synergy corner pips (`augment-spell-icons.js`).
  - **6** upgraded full-color Summoner Spell emblems (`augment-spell-icons.js`).
- Unify all 36 champions (including `pixel`) under the same painted inline-SVG standard matching `item-icons-a.js` and `item-icons-b.js`, eliminating external SVG HTTP requests and fallback flicker.
- Wire every 3D HUD surface cleanly with zero raw Unicode emojis and zero DOM `<defs>` ID collisions.
- Provide a **lazy on-demand 2D Phaser texture bridge** (`src/ui/moba/skillIcons2d.js`) so 2D matches rasterize only the local champion's 4 skills, 2 spells, and offered augments rather than eagerly rasterizing 176 SVGs at match start.
- Enforce completeness, ID uniqueness, valid `url(#...)` references, and zero-emoji compliance via automated verification (`server/tests/icons_smoke.mjs` + `npm run check`).

### Non-Goals

- No Colyseus schema, server gameplay rule, or `shared/moba/*` stat/balance changes.
- No build pipeline, bundler, or external image-asset dependencies (stays 100% static ES module compatible).
- No separate bespoke icons for the 18 stance-variant skill forms in v1 (see Section 5 for stance handling and extension hook).

---

## 2. Visual Design Language & SVG Authoring Contract

All 176 emblems must match the painted RPG/MOBA craft of `src/three/hud/item-icons-a.js` and `src/three/hud/item-icons-b.js` while staying unmistakably grounded in the Bug Smash programmer-office theme.

### 2.1 Core Technical Constraints

| Property | Standard | Rationale |
|---|---|---|
| Coordinate space | `viewBox="0 0 48 48" fill="none" aria-hidden="true"` | Identical grid to `item-icons-a.js` / `item-icons-b.js` |
| Default root size | Skills: `width="34" height="34"`; Augments: `width="48" height="48"`; Spells: `width="28" height="28"` | Resized cleanly via cached root-attribute regex |
| Filters (`<filter>`) | **Forbidden** | Avoids Phaser `Image` data-URI rasterization bugs and mobile GPU cost; simulate glow using radial gradients + low-opacity wide strokes |
| External links / fonts | **Forbidden** (`<image>`, `<use href="http...">`, `@font-face`) | Must decode offline as self-contained `data:image/svg+xml` |
| `<text>` elements | Avoid except crisp geometric 1-3 char monospace markings (`Q`, `-9`, `{}`) if needed; prefer vector `<path>` glyphs | Ensures consistent typography across Windows/macOS/Linux/iOS/Android |
| Raw Unicode emojis | **Strictly forbidden** (0 codepoints in `U+1F300..U+1FAFF`, `U+2600..U+27BF`, `U+FE0F`) | Enforced by automated smoke test |
| Unique `<defs>` IDs | **Globally unique across the entire DOM** | Multiple icons render simultaneously in HUD, tooltips, shop, scoreboard, and champion select |

### 2.2 Global `<defs>` ID Namespace Rules

Every `<linearGradient>`, `<radialGradient>`, `<clipPath>`, or `<mask>` ID MUST follow these exact prefixes:

- **Champion Skills:** `bsk-<champId>-<slot>-<part>`
  - Example: `bsk-pixel-q-bg`, `bsk-pixel-q-glow`, `bsk-pixel-q-rim`, `bsk-pixel-q-beam`
- **Code Augments:** `baug-<augId>-<part>`
  - Example: `baug-chain_reaction-bg`, `baug-evo_pixel_split-bolt`
- **Summoner Spells:** `bsp-<spellId>-<part>`
  - Example: `bsp-flash-bg`, `bsp-smite-crosshair`
- **Fallbacks:** `baug-fallback-*`, `bsp-fallback-*` (skill fallback uses `skillFallbackSvg` in `shop.js`, which has no `<defs>` IDs).

Note: Existing item icons use `bi-<itemId>-*`, guaranteeing zero namespace overlap across all 220 SVGs in the application (`41` items + `1` item fallback + `144` skills + `26` augments + `1` augment fallback + `6` spells + `1` spell fallback = `220` SVGs).

### 2.3 Card Frame Templates

Each icon file defines compact local frame helper(s) matching `standardCard` / `activeCard` in `item-icons-b.js` so every batch file is self-contained and parallel-editable without shared-file merge conflicts.

#### A. Standard Skill Card (`skillCard(key, palette, extraDefs, body)`) — Q, W, E Slots

- `key`: `${champId}-${slot}` (used to construct `bsk-${key}-bg`, `bsk-${key}-glow`, `bsk-${key}-rim`, `bsk-${key}-bevel`).
- Layers (back to front):
  1. `<rect x="1.5" y="1.5" width="45" height="45" rx="8" fill="url(#bsk-${key}-bg)" stroke="url(#bsk-${key}-rim)" stroke-width="1.5"/>` (3-stop dark tinted slate background harmonized with the skill's `color` in `shared/moba/champions.js`).
  2. `<rect x="2.4" y="2.4" width="43.2" height="43.2" rx="7.2" fill="url(#bsk-${key}-glow)"/>` (radial focal aura behind focal subject).
  3. `<rect x="3" y="3" width="42" height="42" rx="6.5" stroke="url(#bsk-${key}-bevel)" stroke-width="0.9"/>` (top-left white highlight to bottom-right shadow bevel).
  4. Corner cyber-brackets (`M5.5 9V6.5...`) tinted with `rim0` at `0.34` opacity.
  5. Grounded drop shadow (`translate(1.1 1.7)`, `#03060e`, `opacity="0.58"`).
  6. Painted multi-gradient programmer-office focal art with `0.95-1.35px` dark contour stroke, crisp specular highlight strokes, and accent VFX sparks/motion arcs.

#### B. Ultimate Skill Card (`ultCard(key, palette, extraDefs, body)`) — R Slot

Used for all 36 `R` ultimates so every ultimate reads with unmistakable prestige next to Q/W/E:

- Outer halo hairline: `<rect x="0.8" y="0.8" width="46.4" height="46.4" rx="8.6" stroke="${haloCol}" stroke-opacity="0.30" stroke-width="1"/>`.
- Dual-tone metallic gold + skill-accent rim (`stroke-width="1.75"`, blending `#fef08a` / `#fbbf24` with the skill's signature hex color).
- Inner glowing bevel (`stroke-width="0.95"`).
- 4 corner micro-diamond studs at `(6.5, 6.5)`, `(41.5, 6.5)`, `(6.5, 41.5)`, `(41.5, 41.5)` (modeled directly on `activeCard` in `item-icons-b.js`).

#### C. Code Augment Tier Frames (`augmentCard(id, tier, synergy, palette, extraDefs, body)`)

Maps directly to `AUGMENTS[id].rarity` and `RARITY_COLOR` in `shared/moba/augments.js`:

| `shared/moba/augments.js` Rarity | `RARITY_COLOR` | Visual Frame Tier | Rim Gradient (`rim0 -> rim1 -> rim2`) | Inner Bevel / Corner Accents |
|---|---|---|---|---|
| `common` | `0x39c2ff` | **Silver** (Cyber-Steel Silver) | `#f1f5f9 -> #94a3b8 -> #38bdf8` | Brushed silver bevel + subtle cyan corner ticks; clean dark navy-slate backing |
| `rare` | `0xc44dff` | **Gold** (Gilded Amethyst-Gold) | `#fef08a -> #f59e0b -> #c44dff` | Warm gold inner trim + top-center chevron crest; deep plum-obsidian backing |
| `epic` | `0xffd23f` | **Prismatic** (Holographic Gold-Prismatic) | `#22d3ee -> #fef08a -> #f472b6 -> #a855f7 -> #fbbf24` | Outer luminous halo (`rx="8.6"`), 4-corner prismatic diamond studs, warm iridescent inner glow |

**Synergy Corner Pips:** The 6 augments participating in `AUGMENT_SYNERGIES` display a dedicated corner medallion pip at `(40.5, 7.5)` (radius `4.2px` dark socket + colored inner emblem) so players spot synergy pairs at a glance:

| Synergy ID | Synergy Name | Member Augments | Corner Pip Style |
|---|---|---|---|
| `cascade_overflow` | Cascade Overflow | `chain_reaction`, `overload` | Amber-orange plasma diamond (`#fde047` / `#fb923c`, dark `#431407` socket) |
| `immortal_hotfix` | Immortal Hotfix | `last_stand`, `emergency_patch` | Emerald-gold medical cross pip (`#6ee7b7` / `#fef08a`, dark `#064e3b` socket) |
| `shadow_ops` | Shadow Ops | `bush_hacker`, `ghost_protocol` | Cyan-violet stealth diamond (`#22d3ee` / `#c084fc`, dark `#1e1b4b` socket) |

#### D. Summoner Spell Card (`spellCard(id, palette, extraDefs, body)`)

- Uses a chamfered-inner-ring emblem card (`rx="8"` outer frame matching the HUD's `44x44` spell slot, with an inner glowing circular crest ring `cx="24" cy="24" r="18.5"` at `0.24` opacity) so D/F office perks feel visually distinct from champion Q/W/E/R abilities even at `15px` mini-slot scale in Champ Select and Scoreboard.

---

## 3. Modular File Architecture & Public API Contracts

Splitting the 144 skills into 6 disjoint champion-batch files (`b1..b6`) plus 1 barrel (`skill-icons.js`) and 1 augment/spell module (`augment-spell-icons.js`) enables 7 concurrent implementation agents with zero merge conflicts.

```
src/three/hud/
  skill-icons-b1.js        # Champions 01-06 (24 SVGs: pixel..model)
  skill-icons-b2.js        # Champions 07-12 (24 SVGs: guard..appdev)
  skill-icons-b3.js        # Champions 13-18 (24 SVGs: sprint..oncall)
  skill-icons-b4.js        # Champions 19-24 (24 SVGs: lex..mod)
  skill-icons-b5.js        # Champions 25-30 (24 SVGs: ledger..router)
  skill-icons-b6.js        # Champions 31-36 (24 SVGs: em..aide)
  skill-icons.js           # Barrel registry: SKILL_ICONS, skillIconHtml, hasSkillIcon, getSkillSvg
  augment-spell-icons.js   # 26 Code Augments + 6 Summoner Spells + fallbacks + HTML helpers

src/ui/moba/
  skillIcons2d.js          # Lazy on-demand 2D Phaser CanvasTexture bridge (64x64)

server/tests/
  icons_smoke.mjs          # Automated verification suite (registered in tools/check.mjs)
```

### 3.1 `src/three/hud/skill-icons-b<1..6>.js`

Each batch file exports a single named constant:

```js
// Example: src/three/hud/skill-icons-b1.js
export const SKILL_ICONS_B1 = {
  'pixel.q': skillCard('pixel-q', { ... }, `...defs...`, `...body...`),
  'pixel.w': skillCard('pixel-w', { ... }, `...defs...`, `...body...`),
  'pixel.e': skillCard('pixel-e', { ... }, `...defs...`, `...body...`),
  'pixel.r': ultCard('pixel-r',   { ... }, `...defs...`, `...body...`),
  // ... 20 more entries (total 24 per batch file)
};
```

- Keys strictly match `${champId}.${slot}` where `champId` is the exact object key in `CHAMPIONS` (`shared/moba/champions.js`) and `slot` is `'q' | 'w' | 'e' | 'r'`.
- Zero runtime imports needed in `skill-icons-b1..b6.js` (pure static data modules).

### 3.2 `src/three/hud/skill-icons.js`

```js
import { SKILL_ICONS_B1 } from './skill-icons-b1.js';
import { SKILL_ICONS_B2 } from './skill-icons-b2.js';
import { SKILL_ICONS_B3 } from './skill-icons-b3.js';
import { SKILL_ICONS_B4 } from './skill-icons-b4.js';
import { SKILL_ICONS_B5 } from './skill-icons-b5.js';
import { SKILL_ICONS_B6 } from './skill-icons-b6.js';
import { skillFallbackSvg } from './shop.js';

export const SKILL_ICONS = {
  ...SKILL_ICONS_B1,
  ...SKILL_ICONS_B2,
  ...SKILL_ICONS_B3,
  ...SKILL_ICONS_B4,
  ...SKILL_ICONS_B5,
  ...SKILL_ICONS_B6,
};

// Reserved extension map for optional stance-specific icon overrides (`${champId}.${slot}.${stance}`).
export const SKILL_STANCE_ICONS = {};

export function hasSkillIcon(champId, slot, stance = '') { ... }
export function getSkillSvg(champId, slot, stance = '') { ... }
export function skillIconHtml(champId, slot, sk = null, size = 34, stance = '') { ... }
```

- **Caching:** Internal `Map` keyed by `${resolvedKey}:${s}` caches root `<svg width="${s}" height="${s}">` resizing (identical regex strategy to `resizeSvgCached` in `src/three/hud/shop.js`).
- **Resolution order:**
  1. If `stance` is non-empty and `Object.hasOwn(SKILL_STANCE_ICONS, `${champId}.${slot}.${stance}`)`, use that SVG.
  2. Else if `Object.hasOwn(SKILL_ICONS, `${champId}.${slot}`)`, use that SVG.
  3. Else return `skillFallbackSvg(sk, s)`.
- **Wrapper markup:** `<span class="bsi bsi-skill" style="width:${s}px;height:${s}px">${resizedSvg}</span>`.
- **Circular import safety:** `skill-icons.js` imports `skillFallbackSvg` from `./shop.js`; `shop.js` MUST NOT import `skill-icons.js` (zero circular dependency).

### 3.3 `src/three/hud/augment-spell-icons.js`

```js
export const AUGMENT_ICONS = { /* all 26 IDs from shared/moba/augments.js */ };
export const SPELL_ICONS_FULL = { /* all 6 IDs from shared/moba/spells.js */ };
export const AUGMENT_FALLBACK_SVG = /* painted Silver cyber-chip emblem, baug-fallback-* */;
export const SPELL_FALLBACK_SVG = /* painted gold keycap-bolt emblem, bsp-fallback-* */;

export function getAugmentSvg(augId) { ... }       // raw SVG string (or AUGMENT_FALLBACK_SVG)
export function getSpellSvg(spellId) { ... }       // raw SVG string (or SPELL_FALLBACK_SVG)
export function augmentIconHtml(augId, size = 48) { ... }
export function spellIconRichHtml(spellId, size = 26) { ... }
```

- **Caching:** Internal `Map` keyed by `aug:${key}:${s}` and `sp:${key}:${s}` caches resized SVGs.
- **Wrapper markup:**
  - `augmentIconHtml(augId, size)` -> `<span class="bsi bsi-aug" style="width:${s}px;height:${s}px">${svg}</span>`
  - `spellIconRichHtml(spellId, size)` -> `<span class="bsi bsi-spell bs-sp-ic" style="width:${s}px;height:${s}px;display:inline-flex;align-items:center;justify-content:center;line-height:0;flex-shrink:0">${svg}</span>` (preserves `.bs-sp-ic` class for existing CSS selectors!).

---

## 4. Complete 36-Champion / 144-Skill Catalog & Visual Art Briefs

Champions are assigned sequentially in exact `CHAMPION_IDS` order from `shared/moba/champions.js` (6 champions x 4 skills = 24 icons per module). Colors match each skill's exact `color` property in `shared/moba/champions.js`.

### 4.1 Batch 1 — `src/three/hud/skill-icons-b1.js` (24 Skills: `pixel`, `stack`, `ops`, `tester`, `zero`, `model`)

| Key | Champion (Role/Lane) | Skill Name | Type / Mechanics | Hex | Frame | Programmer-Office Visual Art Brief |
|---|---|---|---|---|---|---|
| `pixel.q` | Pixel (Mage/mid) | Laser Fence | `place`, drag wall, slow, `glitch` mark | `#39c2ff` | Std | Twin neon cyan-magenta CSS grid anchor pylons stretching a glowing cyan laser ruler beam with `px` tick marks and pixel sparks |
| `pixel.w` | Pixel (Mage/mid) | Flexbox Orbs | `target`, chain 2, detonate `glitch` | `#7ec8ff` | Std | Three aligned glowing ice-blue CSS flex-container orbs linked by crackling neon lightning arcs over a tiny wireframe layout grid |
| `pixel.e` | Pixel (Mage/mid) | Ctrl+Z | `rewind`, cleanse | `#ffffff` | Std | Luminous white-cyan translucent mechanical `Ctrl+Z` keycap trailing a curved counter-clockwise time-rewind ribbon and ghost afterimage |
| `pixel.r` | Pixel (Mage/mid) | Framework Rewrite | `line`, delay, detonate `glitch` | `#b084ff` | Ult | Violet-cyan cascading terminal beam sweeping across a shattered legacy DOM tree, rebuilding glowing modern component blocks in its wake |
| `stack.q` | Stack (Tank/top) | SQL Hook | `projectile`, pull, stun | `#7ed957` | Std | Heavy emerald steel grappling hook forged in the shape of a curved SQL query bracket on a glowing green braided server cable |
| `stack.w` | Stack (Tank/top) | Access Control | `stance` (`open`/`allies`), shield | `#b6ff8a` | Std | Split lime-and-obsidian armored security badge padlock toggling between an open green keyway and an allied team shield emblem |
| `stack.e` | Stack (Tank/top) | Portal Pair | `place`, paired portal (`place2`) | `#7ed957` | Std | Twin linked emerald-and-cyan glowing database ring portals connected by a sweeping data-packet arc through dark server space |
| `stack.r` | Stack (Tank/top) | Database Lock | `circle`, pull-in, airborne | `#55ff55` | Ult | Towering emerald cylindrical database stack slammed by a massive neon-green heavy padlock with inward gravity shockwave rings |
| `ops.q` | Ops (Support/support) | Health Check | `circle`, slow, heal-on-hit | `#ffd23f` | Std | Amber-gold circular radar/ECG heartbeat telemetry pulse scanning over a server cluster with a bright green healing pulse spike |
| `ops.w` | Ops (Support/support) | Hotfix Tether | `tether`, ally heal | `#7ed957` | Std | Glowing emerald fiber-optic patch cable with braided golden wrench clasps pulsing healing energy orbs from node to node |
| `ops.e` | Ops (Support/support) | Hot Swap | `swap`, ally shield + MS | `#7ec8ff` | Std | Two glowing blue-and-gold hot-swappable server blades trading positions along dual curved high-speed swap arrows with barrier sparks |
| `ops.r` | Ops (Support/support) | Blue-Green Deploy | `allies`, heal + shield + `reviveGuard` | `#39c2ff` | Ult | Dual interlocking cyan (`BLUE`) and emerald (`GREEN`) deployment halos cradling a radiant phoenix-shield reboot core |
| `tester.q` | Tester (Marksman/bot) | Unit Test | `projectile`, hold charge, pierce, det `spotted` | `#ffb347` | Std | Amber-gold charged sniper railgun bolt threading through a glowing test-tube lens reticle with piercing velocity rings |
| `tester.w` | Tester (Marksman/bot) | Scout Drone | `summon`, drone vision + `spotted` | `#ff9800` | Std | Sleek orange-and-gunmetal quad-rotor QA camera drone projecting a bright amber downward spotlight cone revealing a hidden bug silhouette |
| `tester.e` | Tester (Marksman/bot) | Edge Case | `dash`, phase wall, slow | `#ffffff` | Std | Silver-white vaulting acrobatic vector trail leaping cleanly over a red-corner wireframe boundary while tossing a glowing snare grid |
| `tester.r` | Tester (Marksman/bot) | Regression Barrage | `projectile`, global sniper, det `spotted` | `#ff5e5e` | Ult | Crimson orbital QA sniper crosshair locked on a red bug-ticket target with a blazing high-caliber ruby laser streak across a mini map grid |
| `zero.q` | Zero (Assassin/jungle) | Fork Process | `shadow` place | `#b084ff` | Std | Hooded violet-obsidian cyber ninja splitting into a glowing purple wireframe shadow clone along a forked process-tree branch |
| `zero.w` | Zero (Assassin/jungle) | Context Switch | `shadow` swap, stealth + MS | `#8a6cff` | Std | Translucent indigo smoke-ring swap between two phantom silhouettes with razor-sharp violet double-chevron blink trails |
| `zero.e` | Zero (Assassin/jungle) | Brute Force | `circle`, alsoAtShadow, `vuln` mark | `#d0a0ff` | Std | Twin spinning neon-lavender karambit blades carving a circular slash vortex through cracked password-hash lock glyphs |
| `zero.r` | Zero (Assassin/jungle) | Zero-Day | `target`, behindTarget, suppress, execute, killReset | `#ff3b8a` | Ult | Blazing hot-magenta cyber skull-and-dagger plunging through a fractured root-access firewall core with crimson execution sparks |
| `model.q` | Model (Controller/mid) | Gradient Descent | `circle`, spend orbs, slow | `#00d4aa` | Std | Luminous teal 3D loss-curve topographic bowl with glowing cyan data orbs spiraling downward into an exploding local-minimum core |
| `model.w` | Model (Controller/mid) | Overfit | `self`, spend orbs, shield + MS | `#6cffd6` | Std | Three orbiting mint-cyan geometric spline shield plates tightly fitted around a glowing central data crystal |
| `model.e` | Model (Controller/mid) | Random Forest | `place` barrier, spend orbs, root | `#2ecc71` | Std | Row of glowing emerald decision-tree nodes and branching cyber-pine canopies forming an impassable verdant root wall |
| `model.r` | Model (Controller/mid) | Big Data | `circle`, spend orbs, pullIn, stun | `#00ffcc` | Ult | Swirling hyper-cyan cosmic data singularity vortex pulling glowing matrix nodes, scatter dots, and chart fragments inward |

### 4.2 Batch 2 — `src/three/hud/skill-icons-b2.js` (24 Skills: `guard`, `cleaner`, `courier`, `embedded`, `dev`, `appdev`)

| Key | Champion (Role/Lane) | Skill Name | Type / Mechanics | Hex | Frame | Programmer-Office Visual Art Brief |
|---|---|---|---|---|---|---|
| `guard.q` | Brick (Tank/top) | Shoulder Bash | `dash`, hold charge, knockback, wallStun | `#ff5e5e` | Std | Heavy navy-steel security pauldron with a flashing crimson lobby siren charging forward into cracked concrete wall fragments |
| `guard.w` | Brick (Tank/top) | Clipboard of Rules | `circle`, taunt, self shield + spellShield | `#9ec5ff` | Std | Glowing ice-blue reinforced office clipboard projecting a bold hexagonal shield barrier and radiating crimson taunt shock rings |
| `guard.e` | Brick (Tank/top) | Barricade | `place` solid barricade (max 2) | `#4a7bd0` | Std | Chunky diagonal yellow-and-black striped lobby stanchion barrier anchored by glowing steel-blue magnetic floor clamps |
| `guard.r` | Brick (Tank/top) | Building Lockdown | `circle`, knockback, wallStun, slow | `#ffd23f` | Ult | Blaring golden-amber emergency security alarm bell unleashing concentric golden blast shutters and outward shockwave arrows |
| `cleaner.q` | Mop (Mage/mid) | Sweep | `cone`, knockback (stance: `bucket`) | `#c8a165` | Std | Angled wooden-handle office push-broom sweeping a crisp golden-tan dust-and-sparkle fan arc across polished tile lines |
| `cleaner.w` | Mop (Mage/mid) | Switch Gear | `stance` (`mop`/`bucket`), MS buff | `#bfe6ff` | Std | Yin-yang circular swap arrows pairing a golden mop head on top with a splashing icy-blue soapy janitorial bucket below |
| `cleaner.e` | Mop (Mage/mid) | Mop Slide | `dash`, phase wall, wet-floor trail (stance: `bucket`) | `#bfe6ff` | Std | Frothy aquamarine soapy wave surging beneath a tilted yellow Caution Wet Floor A-frame sign with crisp sliding streaks |
| `cleaner.r` | Mop (Mage/mid) | Mop Up | `zone`, slow vortex (stance: `bucket`) | `#bfe6ff` | Ult | High-speed spinning sudsy cyan-and-gold mop whirlpool flinging shimmering water droplets and foaming scrub rings outward |
| `courier.q` | Rush (Jungler/jungle) | Express Delivery | `dash`, phase wall, CD refund on hit | `#ff9a3a` | Std | Blazing orange delivery scooter front wheel tearing through a glowing cracked shortcut wall with fiery orange tire skid streaks |
| `courier.w` | Rush (Jungler/jungle) | Pick Up Order | `pickup`, tip distance mechanic | `#c8a165` | Std | Crisp kraft-cardboard thermal delivery parcel sealed with glowing orange express tape and an upward-hovering golden receipt tag |
| `courier.e` | Rush (Jungler/jungle) | Deliver | `deliver`, rush to ally/tower, shield + gold | `#ffc04d` | Std | Checkered racing flag unfurling beside a golden tipped delivery parcel emitting emerald-gold shield sparks and speed lines |
| `courier.r` | Rush (Jungler/jungle) | Peak Hours | `self`, MS buff, resets W, 2x tips | `#ff3b3b` | Ult | Glowing crimson-and-gold `2X` surge-pricing lightning gauge needle pinned past redline amid flying gold coins and turbo flames |
| `embedded.q` | Volt (Support/support) | Deploy Turret | `place` overheating gun turret (max 3) | `#00e5ff` | Std | Compact tripod-mounted cyan microcontroller PCB gun turret with glowing LED barrel and solder-gold heat sink fins |
| `embedded.w` | Volt (Support/support) | Overclock | `objcmd`, 2x turret AS + heat, Servo buff | `#ff9800` | Std | Red-hot molten-orange CPU die engulfed in roaring overclock flames with twin lightning bolts jumping off gold pins |
| `embedded.e` | Volt (Support/support) | Coolant Vent | `objcmd`, donut coolant ring slow | `#9be7ff` | Std | Pressurized frost-cyan liquid-nitrogen canister venting a crisp hollow cryogenic mist ring with crystalline ice shards |
| `embedded.r` | Volt (Support/support) | Controlled Burst | `objcmd`, detonate all turrets + stun | `#00ffff` | Ult | Supercharged cyan-and-gold EMP capacitor core erupting in branching high-voltage arcs across three micro-turret silhouettes |
| `dev.q` | Patch (Fighter/top) | Refactor | `arc` cleave, healOnHit (stances: `hotfix`/`feature`) | `#b084ff` | Std | Glowing violet mechanical keyboard swung through a wide luminous crescent cleave arc with floating green recycle/refactor arrows |
| `dev.w` | Patch (Fighter/top) | git checkout | `stance` (`main`/`hotfix`/`feature`), AD buff | `#39c2ff` | Std | Glowing cyan-violet-green tri-color Git branch graph diverging cleanly from a bright commit node into three selectable lanes |
| `dev.e` | Patch (Fighter/top) | git checkout -b | `dash`, phase wall, recast `again` (stances: `hotfix`/`feature`) | `#ff3b8a` | Std | Hot-magenta double-dash Git fork arrow splitting forward across a dashed wall line with twin afterimage chevrons |
| `dev.r` | Patch (Fighter/top) | Merge Conflict | `target`, stun, healOnHit (stances: `hotfix`/`feature`) | `#ff5e5e` | Ult | Crossed crimson and cyan Git merge-conflict markers (`<<<<<<<` / `>>>>>>>`) clashing like glowing cyber swords in a shock burst |
| `appdev.q` | Swipe (Marksman/bot) | Push Notification | `projectile`, spend 1 ammo, slow | `#ff4fa3` | Std | Sleek pink-bezel smartphone rocketing forward with a glowing crimson-and-gold notification badge bell bursting from its corner |
| `appdev.w` | Swipe (Marksman/bot) | Burst Update | `projectile`, 3-fan, spend 2-3 ammo, slow | `#ff2d95` | Std | Fan of three angled neon-magenta flagship smartphones firing outward with download-arrow progress bars glowing on each screen |
| `appdev.e` | Swipe (Marksman/bot) | Swipe Left | `reload`, backstep + timed gold window | `#ffffff` | Std | Crisp silver-white touch-gesture swipe arc flicking left alongside a glowing golden-window magazine reload dial |
| `appdev.r` | Swipe (Marksman/bot) | App Store Launch | `projectile`, 7-fan dump ammo, execute | `#ff2d95` | Ult | Blazing magenta-gold release rocket blasting out of a glossy app-icon launcher surrounded by a 7-ray fan of flying phones |

### 4.3 Batch 3 — `src/three/hud/skill-icons-b3.js` (24 Skills: `sprint`, `cache`, `hr`, `lint`, `barista`, `oncall`)

| Key | Champion (Role/Lane) | Skill Name | Type / Mechanics | Hex | Frame | Programmer-Office Visual Art Brief |
|---|---|---|---|---|---|---|
| `sprint.q` | Sprint (Jungler/jungle) | Daily Stand-up | `circle`, slam + slow | `#ffc94d` | Std | Bright amber-gold scrum board whistle & shockwave ring slamming down around a glowing standing meeting huddle marker |
| `sprint.w` | Sprint (Jungler/jungle) | Sprint Planning | `timebox`, 4s CD refund + AD/AS | `#ffe066` | Std | Precision golden Scrum stopwatch glowing inside a translucent hourglass timebox cube with rewind-refund arrows |
| `sprint.e` | Sprint (Jungler/jungle) | Story Points | `dash`, toTarget, untarget, stun, killReset | `#ffffff` | Std | Crisp white-and-gold Fibonacci planning poker card (`13`) soaring on a luminous vault arc over a barrier |
| `sprint.r` | Sprint (Jungler/jungle) | All Hands Sprint | `allies`, team MS + AD + AS | `#ff9800` | Ult | Blaring amber-orange rally megaphone projecting layered golden-white velocity chevrons and roaring team-haste waves |
| `cache.q` | Cache (Marksman/bot) | Batch Job | `projectile`, pierce, CD refund, `stale` mark | `#5c7cfa` | Std | Stacked cobalt-indigo glowing data-packet cartridges piercing in a tight beam with a blue clock-refund glint |
| `cache.w` | Cache (Marksman/bot) | Cache Line | `echo`, stores Q/E for delayed copy | `#91a7ff` | Std | Shimmering periwinkle dual-mirror RAM strip reflecting a luminous ghostly echo projectile delayed one beat behind |
| `cache.e` | Cache (Marksman/bot) | Failover | `blink`, untarget 0.4s | `#ffffff` | Std | Crisp ice-white server failover toggle snapping between primary and ghosted secondary node pads with phase-shift rings |
| `cache.r` | Cache (Marksman/bot) | Full Table Scan | `projectile`, lane-wide pierce, det `stale` | `#d64545` | Ult | Massive crimson laser scanner bar sweeping horizontally through a glowing SQL data grid, vaporizing marked stale rows |
| `hr.q` | Hira (Support/support) | Feedback Hook | `projectile`, charm | `#f7a072` | Std | Warm peach-coral speech bubble envelope trailing a glowing rose-pink magnetic charm heart-ribbon |
| `hr.w` | Hira (Support/support) | Buddy System | `link`, 50% shared dmg + heal | `#7ed957` | Std | Twin emerald-and-coral linked office lanyard rings bound by a pulsing green-gold protective damage-sharing beam |
| `hr.e` | Hira (Support/support) | Policy Update | `zone`, burn + slow puddle | `#ffd8a8` | Std | Unrolled warm parchment HR handbook scroll spreading a glowing amber-gold red-tape hazard ring beneath it |
| `hr.r` | Hira (Support/support) | Mandatory Meeting | `circle`, delay, slow + silence | `#ff6b6b` | Ult | Blazing coral-crimson giant calendar invite block stamped `ALL HANDS` radiating a heavy red mute-lock shockwave |
| `lint.q` | Lint (Controller/mid) | Nit Pin | `place` hidden pin, slow, `nit` mark | `#ff7675` | Std | Sharp coral-red code-reviewer fountain pen nib pinned into a glowing comment-thread marker with a crisp yellow squiggle underline |
| `lint.w` | Lint (Controller/mid) | Blocker Pin | `place` hidden pin, disarm, `nit` mark | `#d63031` | Std | Bold crimson octagonal `REQUEST CHANGES` stop-badge pin radiating red disarm-lock bars |
| `lint.e` | Lint (Controller/mid) | Suggestion Pin | `place` ally pin, heal + MS | `#55efc4` | Std | Luminous mint-emerald glowing lightbulb comment pin radiating soothing green heal sparkles and speed wisps |
| `lint.r` | Lint (Controller/mid) | Merge When Resolved | `resolve`, chain lightning between pins, det `nit` | `#e17055` | Ult | Five glowing PR pin nodes linked by blazing terracotta-gold sequential chain-lightning arcs erupting in a central merge burst |
| `barista.q` | Brew (Support/support) | Espresso Shot | `projectile`, 3-fan, slow, blind, `addMix:S` | `#c8864a` | Std | Three arcing scalding caramel-espresso jet streams spraying out of a brass portafilter spout with blinding steam puffs |
| `barista.w` | Brew (Support/support) | Steamed Milk | `allies`, heal + MS, `addMix:M` | `#f5e6d3` | Std | Polished steel frothing pitcher pouring a glowing ivory swirl of steamed microfoam radiating emerald-cream healing rings |
| `barista.e` | Brew (Support/support) | Syrup Spill | `circle`, 50% slow, `addMix:G` | `#ffb347` | Std | Tilted amber-gold caramel syrup bottle splashing a thick glistening honeycomb puddle that traps footsteps |
| `barista.r` | Brew (Support/support) | Serve | `serve`, mix-dependent outcome | `#7ed957` | Ult | Gleaming brass-and-emerald cafe service bell ringing atop a glowing tri-color latte tray (espresso, milk, golden syrup swirl) |
| `oncall.q` | Pager (Jungler/jungle) | Ping | `dash`, toTarget, slow, det `paged` | `#ff5252` | Std | Blazing crimson radar-signal chevron lunging forward on glowing sonar arcs toward a pinged red target dot |
| `oncall.w` | Pager (Jungler/jungle) | Page Everyone | `projectile`, long pierce, `paged` mark | `#ffb347` | Std | Vibrating amber-red 3 a.m. belt pager firing a long piercing neon alert waveform with flashing `SEV-1` pulses |
| `oncall.e` | Pager (Jungler/jungle) | Postmortem | `circle`, fear + slow | `#ffffff` | Std | Stark white incident-report clipboard bursting open with eerie violet-red panic shockwaves radiating fear tremors |
| `oncall.r` | Pager (Jungler/jungle) | Rollback | `rewind`, team pos + HP + cleanse | `#ff1744` | Ult | Glowing ruby-and-gold double-rewind (`<<`) server-rack time dial pulling a concentric emerald-crimson restoration wave backward |

### 4.4 Batch 4 — `src/three/hud/skill-icons-b4.js` (24 Skills: `lex`, `closer`, `growth`, `wire`, `indie`, `mod`)

| Key | Champion (Role/Lane) | Skill Name | Type / Mechanics | Hex | Frame | Programmer-Office Visual Art Brief |
|---|---|---|---|---|---|---|
| `lex.q` | Lex (Juggernaut/top) | Cross-Examination | `cone`, +2 bleed | `#d4af37` | Std | Sharp golden legal-brief sheets fanning out in a razor-edged cone slash trailing crimson ink-bleed droplets |
| `lex.w` | Lex (Juggernaut/top) | Exhibit A | `place` hidden pin, +2 bleed, slow | `#ffe08a` | Std | Glowing gilded yellow `A` evidence tent marker pinned to a glowing crimson-ringed floor trap |
| `lex.e` | Lex (Juggernaut/top) | Subpoena | `dash`, toTarget, +1 bleed, slow | `#c9a227` | Std | Wax-sealed golden-navy subpoena envelope rocketing forward along a sharp dash trail with crimson seal-break sparks |
| `lex.r` | Lex (Juggernaut/top) | Closing Argument | `target`, consumes bleed + detonates exhibits | `#ff5a5a` | Ult | Massive gold-bound mahogany courtroom gavel smashing down onto crimson legal scales, detonating glowing red true-damage fissures |
| `closer.q` | Closer (Skirmisher/top) | Pitch, Follow-up, Close | `dash`, 3-step `dashChain`, airborne | `#1fb5a8` | Std | Triple cascading teal-and-white sales-lunge chevron trails ending in an upward cyan knock-up slam burst |
| `closer.w` | Closer (Skirmisher/top) | Quota Pressure | `self`, spend `leads`, MS + lifesteal + shield | `#ffa94d` | Std | Glowing amber-gold rising sales-quota bar chart wrapped in a crimson-orange vampiric aura and kinetic speed lines |
| `closer.e` | Closer (Skirmisher/top) | Counteroffer | `circle`, self shield, slow | `#ff9f43` | Std | Crisp orange-trimmed contract sheet slammed flat onto a glowing circular shield shockwave radiating slowing rings |
| `closer.r` | Closer (Skirmisher/top) | Quota Season | `circle`, spend `leads`, heal + shield, resets Q | `#ffd23f` | Ult | Gilded gold-and-teal executive briefcase bursting open into a radiant sunburst of quarter-close deal sparks and shock rings |
| `growth.q` | Growth (Jungler/jungle) | Growth Loop | `target`, stack-on-kill AD, CD refund | `#5fd35f` | Std | Vibrant emerald infinity/feedback loop arrow tightening around a glowing green target reticle with `+AD` up-sparks |
| `growth.w` | Growth (Jungler/jungle) | Track & Tag | `projectile`, `tracked` + `spotted` mark | `#ff8a1f` | Std | Glowing tangerine analytics UTM price-tag dart flying with an embedded orange tracking radar pulse |
| `growth.e` | Growth (Jungler/jungle) | Viral Burst | `circle`, hold charge, healOnHit, fullMark | `#7ee07e` | Std | Expanding neon-lime concentric growth-funnel explosion rings pulsing with upward share arrows and green recovery orbs |
| `growth.r` | Growth (Jungler/jungle) | Hockey Stick | `dash`, long-range rocket to `tracked`, shield | `#ffb347` | Ult | Blazing golden-emerald exponential hockey-stick chart curve launching an unstoppable rocket nosecone through an orange target lock |
| `wire.q` | Wire (Mage/mid) | Sketch | `projectile`, slow, `sketch` mark | `#35e0c0` | Std | Sleek mint-teal Apple-style digital stylus firing a crisp glowing cyan Bezier vector stroke with anchor handle dots |
| `wire.w` | Wire (Mage/mid) | Auto Layout | `place` drag `guide`, ally haste / enemy slow | `#7ef0dc` | Std | Glowing aquamarine Figma-style redline alignment ruler with dual spacing arrows boosting allies and slowing foes |
| `wire.e` | Wire (Mage/mid) | Lo-Fi Filter | `circle`, polymorph (`poly`) | `#35e0c0` | Std | Teal glowing crossed-box wireframe placeholder frame collapsing over a target circle with crisp dashed gridlines |
| `wire.r` | Wire (Mage/mid) | Final Mockup | `line` drag artboard, heavy dmg + `poly` | `#2ad0b0` | Ult | Radiant oversized teal-and-gold UI artboard canvas slamming down along a drag axis with wireframe-lock shockwaves |
| `indie.q` | Indie (Marksman/bot) | Tumble | `dash`, empowered next AA | `#9b6bff` | Std | Luminous violet arcade dodge-roll swirl paired with a glowing purple-mint charged pixel-bullet star |
| `indie.w` | Indie (Marksman/bot) | Crash Report | `projectile`, pierce, `crunchCount` | `#ff5a5a` | Std | Classic crimson-header fatal error dialog window (`X`) hurtling like a razor-edged piercing shuriken with red glitch sparks |
| `indie.e` | Indie (Marksman/bot) | Save Point | `place` beacon, recast `toObj` + restore HP | `#7cf7c8` | Std | Glowing mint-emerald holographic floppy-disk checkpoint crystal floating over a circular glowing save-pad |
| `indie.r` | Indie (Marksman/bot) | Gold Master | `self`, +AS, Crunch every 2nd hit, resets Q | `#ffd23f` | Ult | Radiant gleaming 24k gold master optical game disc crowned with a golden trophy gleam and hyper-speed star sparks |
| `mod.q` | Mod (Warden/support) | Flag Post | `place` visible flag pin, `spotted` | `#e04848` | Std | Bold crimson moderation report pennant planted upright in a glowing steel-grey detection ring |
| `mod.w` | Mod (Warden/support) | Rules of Engagement | `place` projectile-absorbing firewall | `#9fb4d0` | Std | Luminous slate-blue hexagonal digital brick firewall deflecting an incoming blazing projectile into harmless sparks |
| `mod.e` | Mod (Warden/support) | Mute | `target`, silence 1.1s | `#8892a6` | Std | Armored steel-slate speaker cone slashed through by a glowing crimson-silver ban-hammer mute bar |
| `mod.r` | Mod (Warden/support) | Community Guidelines | `zone`, grounded (no-fly zone) | `#e04848` | Ult | Towering crimson-and-steel prohibited-flight anchor ring stamping a glowing ground-lock cage over a forbidden zone |

### 4.5 Batch 5 — `src/three/hud/skill-icons-b5.js` (24 Skills: `ledger`, `roadmap`, `recruiter`, `arch`, `cloudy`, `router`)

| Key | Champion (Role/Lane) | Skill Name | Type / Mechanics | Hex | Frame | Programmer-Office Visual Art Brief |
|---|---|---|---|---|---|---|
| `ledger.q` | Ledger (Juggernaut/top) | Audit Trail | `line`, slow (stance: `overdraft`) | `#2e7d5b` | Std | Unfurling dark-emerald paper calculator receipt tape stamped with glowing gold-green audit checkmarks cutting a straight lane |
| `ledger.w` | Ledger (Juggernaut/top) | Quarterly Close | `self`, +30% budget, dmgRed (stance: `overdraft`) | `#f4e04d` | Std | Heavy gold-clasped green accounting ledger slamming shut inside an impenetrable glowing yellow-emerald budget shield ring |
| `ledger.e` | Ledger (Juggernaut/top) | Compound Interest | `zone`, ticking dmg + slow | `#7ed957` | Std | Swirling emerald-and-gold `%` compound growth aura radiating exponential ticker ripples across the floor |
| `ledger.r` | Ledger (Juggernaut/top) | Foreclosure | `target`, disarm + slow + budget (stance: `overdraft`) | `#f4e04d` | Ult | Heavy gilded steel vault chains clamping down with a blazing yellow-crimson `FORECLOSED` seal locking enemy weapons |
| `roadmap.q` | Roadmap (Vanguard/top) | Sticky Note | `projectile`, 40% slow | `#fff1a8` | Std | Flying luminous canary-yellow Post-it square with curled corner trailing sticky adhesive drag streaks |
| `roadmap.w` | Roadmap (Vanguard/top) | Milestone | `place` beacon flag | `#3f8cff` | Std | Crisp royal-blue roadmap diamond milestone pennant planted into a glowing Gantt timeline node |
| `roadmap.e` | Roadmap (Vanguard/top) | Pivot | `dash`, recast back/to Milestone | `#6fa8ff` | Std | Electric sky-blue sweeping U-turn pivot ribbon curving dynamically toward a glowing blue milestone beacon dot |
| `roadmap.r` | Roadmap (Vanguard/top) | Hard Deadline | `charge`, unstoppable carry + airborne | `#ff5252` | Ult | Blazing crimson red-circled calendar ram bulldozing forward on unstoppable steel rails with roaring shockwave impact bursts |
| `recruiter.q` | Recruiter (Assassin/jungle) | Cold Call | `projectile`, drops CV on champ hit | `#e0447c` | Std | Glossy rose-magenta executive handset firing razor-sharp glowing pink ring-wave pulses |
| `recruiter.w` | Recruiter (Assassin/jungle) | Non-Compete Clause | `circle`, delay, root 1s | `#ff7eb6` | Std | Glowing pink-and-silver restrictive legal contract circle snapping shut with thorny pink ink-chain root locks |
| `recruiter.e` | Recruiter (Assassin/jungle) | Poach | `dash`, toTarget, drops 2 CVs | `#ff9ec7` | Std | Sleek obsidian-and-rose briefcase vaulting forward along a sharp magenta pounce arc leaving two fluttering glowing CV sheets |
| `recruiter.r` | Recruiter (Assassin/jungle) | Headhunted | `target`, execute + resets E + collects CVs | `#e0447c` | Ult | Blazing crimson-magenta sniper crosshair magnet locking onto a golden silhouette while vacuuming orbiting white CV pages inward |
| `arch.q` | Arch (Artillery/mid) | Monolith Drop | `circle`, delay heavy magic dmg (stance: `flight`) | `#8a6cff` | Std | Towering indigo-violet monolithic server block plummeting from above onto a glowing cracked blueprint target circle |
| `arch.w` | Arch (Artillery/mid) | Event Bus | `projectile`, pierce, knockback (stance: `flight`) | `#b7a3ff` | Std | Sleek glowing lavender-white message-bus packet train surging along twin neon parallel rails shoving targets aside |
| `arch.e` | Arch (Artillery/mid) | Circuit Breaker | `self`, shield + MS (stance: `flight`) | `#e8e8ff` | Std | High-voltage ice-white industrial breaker switch snapping open to project a crisp violet-white dielectric shield arc |
| `arch.r` | Arch (Artillery/mid) | Cloud Migration | `flight`, aerial stance (stance: `flight`) | `#8a6cff` | Ult | Radiant violet-and-silver wireframe cloud platform ascending on golden upward migration beams above a blueprint horizon |
| `cloudy.q` | Cloudy (Marksman/bot) | Autoscale Burst | `cone`, fast bolts (stance: `core`) | `#3fc6ff` | Std | Tight sky-blue cone fan of replicating glowing cyber-cloud bolts multiplying outward in rapid succession |
| `cloudy.w` | Cloudy (Marksman/bot) | Switch Region | `stance` (`edge`/`core`), MS + empowered AA | `#bfe6ff` | Std | Dual-hemisphere cyan-and-cobalt globe ringed by glowing clockwise region-failover arrows |
| `cloudy.e` | Cloudy (Marksman/bot) | Spot Instance | `dash`, hop + MS | `#bfe6ff` | Std | Luminous ice-cyan lightning-cloud sprint boots vaulting across a dotted ephemeral compute-node arc |
| `cloudy.r` | Cloudy (Marksman/bot) | Load Spike | `self`, +35% AS +15% MS (stance: `core`) | `#3fc6ff` | Ult | Blazing cyan-and-gold CPU telemetry spike surging violently past 100% inside an overcharged electric cloud halo |
| `router.q` | Router (Marksman/bot) | Ping Burst | `projectile`, bounces x2 | `#2ee6a6` | Std | Glowing mint-emerald Ethernet data packet ricocheting cleanly across three bright zigzag bounce nodes |
| `router.w` | Router (Marksman/bot) | Port Scan | `circle`, blind + `scanned` mark | `#7fffd4` | Std | Aquamarine sweeping radar magnifying lens scanning a glowing circular port grid with blinding sonar flash rings |
| `router.e` | Router (Marksman/bot) | Port Forward | `place` ally-only paired portals (`place2`) | `#2ee6a6` | Std | Twin gleaming emerald RJ-45 network gateway arches linked by a secure locked-ally cyan packet tunnel |
| `router.r` | Router (Marksman/bot) | Broadcast Storm | `self`, 4-bounce attacks + AS | `#2ee6a6` | Ult | Overloaded emerald-and-gold wireless router antenna erupting into a radial 4-way storm of neon signal lightning arcs |

### 4.6 Batch 6 — `src/three/hud/skill-icons-b6.js` (24 Skills: `em`, `cabler`, `viral`, `clip`, `ticket`, `aide`)

| Key | Champion (Role/Lane) | Skill Name | Type / Mechanics | Hex | Frame | Programmer-Office Visual Art Brief |
|---|---|---|---|---|---|---|
| `em.q` | EM (Warden/top) | Action Item | `projectile`, `actionitem` mark | `#f5d442` | Std | Glowing golden-yellow checklist ticket dart flying forward with a crisp unchecked box and red priority flag |
| `em.w` | EM (Warden/top) | Pep Talk | `allies`, team shield + MS | `#6fa8ff` | Std | Radiant royal-blue executive megaphone projecting a protective azure team shield dome and uplifting pulse waves |
| `em.e` | EM (Warden/top) | Performance Review | `line`, hold charge, disarm, det `actionitem` | `#e8e8e8` | Std | Crisp platinum-white rubric scorecard firing a blazing silver-red grading beam stamping a bold disarm lock bar |
| `em.r` | EM (Warden/top) | Mandatory 1-on-1 | `arena`, isolated duel ring + self stats | `#4a7bd0` | Ult | Frosted glass-and-cobalt conference-room duel ring sealing two combatants inside golden-blue locked door beams |
| `cabler.q` | Cabler (Skirmisher/jungle) | Grapple Shot | `grapple`, terrain hook chain x3 | `#f2a900` | Std | Heavy industrial amber-gold Cat6 crimper grappling hook firing across a brick wall silhouette on a taut braided cable |
| `cabler.w` | Cabler (Skirmisher/jungle) | Zip Tie | `projectile`, root 0.95s | `#ffffff` | Std | Crisp luminous white serrated nylon cable zip-tie cinching tightly in midair with glowing cyan locking teeth |
| `cabler.e` | Cabler (Skirmisher/jungle) | Static Shock | `circle`, slow + self shield | `#ffe14d` | Std | Cracking lemon-gold electrostatic arc ring discharging radially from a grounded copper wire coil with a protective shell |
| `cabler.r` | Cabler (Skirmisher/jungle) | Live Wire | `grapple` to enemy champ + stun | `#4fc3f7` | Ult | High-voltage frayed electric-blue copper power cable lashing straight onto a glowing target with blinding cyan stun sparks |
| `viral.q` | Viral (Mage/mid) | Hot Take | `projectile`, hold charge, bounce + slow | `#ff7a45` | Std | Blazing tangerine-crimson flame quote-bubble rocketing forward and ricocheting embers to secondary targets |
| `viral.w` | Viral (Mage/mid) | Hashtag | `target`, `trending` mark | `#ff4f8b` | Std | Razor-sharp neon hot-pink `#` monogram glowing with concentric trending-radar rings |
| `viral.e` | Viral (Mage/mid) | Clickbait | `cone`, charm 0.95s | `#ff9ecb` | Std | Glowing pastel-magenta fishing hook dangling a sparkling red-play-button thumbnail luring charmed hearts in a cone |
| `viral.r` | Viral (Mage/mid) | Going Viral | `target`, 5-hop untargetable ricochet, det `trending` | `#ff4f8b` | Ult | Explosive neon-pink-and-gold viral trend graph skyrocketing through five star-linked bounce nodes in a blazing chain |
| `clip.q` | Clip (Marksman/bot) | Cold Open | `projectile`, fast AD bolt | `#ffd23f` | Std | Snapping black-and-gold director's slate clapperboard firing a blazing golden spotlight beam straight ahead |
| `clip.w` | Clip (Marksman/bot) | Ring Light | `summon`, aura +25% ally AS + `spotted` | `#ffffff` | Std | Radiant pure-white LED studio ring light hovering on a sleek stand casting a luminous cyan-gold buff halo |
| `clip.e` | Clip (Marksman/bot) | Jump Cut | `blink`, +AS, recast `back` | `#ff6b35` | Std | Vivid vermilion cinema filmstrip frame spliced cleanly by glowing orange scissors with a twin blink-back arrow |
| `clip.r` | Clip (Marksman/bot) | Go Live | `self`, +60% AS +AD +MS +2x hops | `#ff2d2d` | Ult | Blazing crimson studio `LIVE` on-air beacon pulsing concentric scarlet-and-gold broadcast waves and turbo motion lines |
| `ticket.q` | Ticket (Catcher/support) | Escalate | `projectile`, pull + silence + `open` mark | `#4fc3f7` | Std | Glowing sky-blue helpdesk headset-cord grapple hook yanking a target inward with a crisp blue mute-slash ring |
| `ticket.w` | Ticket (Catcher/support) | Knowledge Base | `tether`, ally heal + shield + MS | `#b2ebf2` | Std | Luminous pale-cyan open technical wiki manual streaming braided teal-green heal and shield data ribbons |
| `ticket.e` | Ticket (Catcher/support) | Raise Ticket | `place` ally rescue ticket beacon | `#ffd23f` | Std | Golden glowing perforated IT support ticket hovering over a luminous rescue-pull pad with an upward extraction arrow |
| `ticket.r` | Ticket (Catcher/support) | Major Incident | `circle` donut ring, root, resets E | `#ff3b3b` | Ult | Flashing scarlet `P1` emergency siren atop a hollow red-and-gold chained cable snare ring (safe hollow center clearly readable) |
| `aide.q` | Aide (Enchanter/support) | Out of Office Reply | `projectile`, blind 1.2s | `#d1c4e9` | Std | Sealed lavender-white winged auto-reply email envelope flashing a blinding pale-violet glare burst on impact |
| `aide.w` | Aide (Enchanter/support) | Coffee Run | `allies`, heal + MS | `#a1887f` | Std | Warm mocha-bronze four-cup cardboard office coffee carrier steaming with glowing emerald-gold restorative wisps |
| `aide.e` | Aide (Enchanter/support) | Plus One | `attach`, untargetable ally ride + heal + MS | `#b39ddb` | Std | Sleek lavender-slate executive travel roller & `+1` VIP badge orbiting smoothly inside a luminous protective tether halo |
| `aide.r` | Aide (Enchanter/support) | Clear Your Schedule | `allies`, heal + shield + MS + cleanse + `reviveGuard` | `#e1bee7` | Ult | Radiant lilac-and-gold executive desk calendar whose red meetings dissolve into glowing white-gold guardian wings and reboot halos |

---

## 5. Stance-Variant Handling (18 Stance Forms Across 5 Champions)

Five champions in `shared/moba/champions.js` define skill replacements inside `skills[slot].stances` (`stack` defines a stance toggle with `affectsSkills: false`, so it has no variant skills):

| Champion | Stance Name | Variant Keys & Skill Names (18 total) |
|---|---|---|
| `cleaner` | `bucket` | `cleaner.q.bucket` (Bucket Toss `#7ec8ff`), `cleaner.e.bucket` (Soap Bubble `#7ec8ff`), `cleaner.r.bucket` (Flood `#00e5ff`) |
| `dev` | `hotfix` | `dev.q.hotfix` (Hotfix `#ff3b8a`), `dev.e.hotfix` (Cherry-pick `#ff3b8a`), `dev.r.hotfix` (Force Push `#ff1744`) |
| `dev` | `feature` | `dev.q.feature` (Feature Creep `#7ed957`), `dev.e.feature` (Scope Creep `#7ed957`), `dev.r.feature` (Release `#7ed957`) |
| `ledger` | `overdraft` | `ledger.q.overdraft` (Write-Off `#ff5a3c`), `ledger.w.overdraft` (Bailout `#ff5a3c`), `ledger.r.overdraft` (Liquidation `#ff5a3c`) |
| `arch` | `flight` | `arch.q.flight` (Bombard `#c6b8ff`), `arch.w.flight` (Carpet Run `#c6b8ff`), `arch.e.flight` (Server Crash `#c6b8ff`), `arch.r.flight` (Land `#ff9a3c`) |
| `cloudy` | `core` | `cloudy.q.core` (Cold Storage `#2a5bd7`), `cloudy.r.core` (Orbital Strike `#2a5bd7`) |

### V1 Contract

1. **Mandatory v1 art set is strictly the 144 base skills** (`SKILL_ICONS`), matching the 6 x 24 batch split cleanly.
2. **`skillIconHtml(champId, slot, sk, size, stance)` and `skillTexKey(champId, slot, stance)`** first look up `SKILL_STANCE_ICONS[`${champId}.${slot}.${stance}`]` (empty in v1, ready for drop-in Phase 2 overrides without touching any HUD consumer) and fall back cleanly to `SKILL_ICONS[`${champId}.${slot}`]`.
3. When a stance is active, visual differentiation remains crisp and immediate via:
   - The HUD slot border `--c` shifting automatically to `hex(sk.color)` (e.g., `dev` shifts to `#ff3b8a` Hotfix crimson or `#7ed957` Feature emerald; `ledger` shifts to `#ff5a3c` Overdraft red; `cloudy` shifts to `#2a5bd7` Core cobalt).
   - The `sl.sub` stance chip (`> hotfix`), kit status pill, and tooltip `.sk-badge.st` badge showing the active form name.

---

## 6. Complete 26-Code-Augment & 6-Summoner-Spell Catalog (`src/three/hud/augment-spell-icons.js`)

### 6.1 All 26 Code Augments (`AUGMENT_ICONS`)

Grounded verbatim in `shared/moba/augments.js` (6 Combat + 10 Skill Evolution + 4 Utility + 3 Economy + 3 Team Synergy = 26).

| # | Augment ID | Name | Group | Rarity / Frame | Champs | Synergy Pip | Programmer-Office Visual Art Brief |
|---|---|---|---|---|---|---|---|
| 1 | `chain_reaction` | Chain Reaction | Combat | `rare` / Gold | All | Cascade Overflow (Amber) | Exploding molten amber-violet code block triggering cascading radial blast rings to adjacent bug nodes |
| 2 | `last_stand` | Last Stand | Combat | `rare` / Gold | All | Immortal Hotfix (Emerald) | Cracked gilded-steel tower shield blazing with an unbreakable low-HP crimson-gold fortification core |
| 3 | `overload` | Overload | Combat | `rare` / Gold | All | Cascade Overflow (Amber) | Four glowing amber-violet stack pips where the 4th erupts in a towering supercharged lightning bolt |
| 4 | `execution_protocol` | Execution Protocol | Combat | `common` / Silver | All | None | Crisp silver-cyan sniper guillotine reticle slicing cleanly across a depleted red health-bar segment |
| 5 | `emergency_patch` | Emergency Patch | Combat | `rare` / Gold | All | Immortal Hotfix (Emerald) | Gleaming emerald-and-gold adhesive cyber-bandage sealing a fractured heart-shaped circuit board |
| 6 | `crowd_control` | Crowd Control | Combat | `common` / Silver | All | None | Interlocking frost-silver cyber shackles bound by a crackling cyan amplification spark |
| 7 | `evo_pixel_split` | CSS Split-Bolt | Skill Evolution | `epic` / Prismatic | `pixel` | None | Iridescent cyan-magenta CSS prism splitting a glowing laser bolt into three sparkling splash rays |
| 8 | `evo_stack_lock` | Cluster Shield | Skill Evolution | `epic` / Prismatic | `stack`, `guard` | None | Emerald-and-gold clustered server padlock projecting layered holographic hexagonal barrier rings |
| 9 | `evo_tester_barrage` | CI/CD Pipeline | Skill Evolution | `epic` / Prismatic | `tester`, `appdev` | None | Blazing gold-and-cyan orbital deployment rocket looping cleanly through an illuminated CI/CD pipeline ring |
| 10 | `evo_zero_reset` | Exploit Chain | Skill Evolution | `epic` / Prismatic | `zero`, `dev`, `courier`, `sprint`, `oncall` | None | Twin neon-violet-and-crimson cyber daggers forming a glowing circular cooldown-reset infinity loop |
| 11 | `evo_ops_field` | Auto-Scaler Field | Skill Evolution | `epic` / Prismatic | `ops`, `barista`, `hr` | None | Radiant emerald-cyan healing heart node expanding concentric auto-scaling cluster rings outward |
| 12 | `evo_model_nova` | Overfit Nova | Skill Evolution | `epic` / Prismatic | `model`, `lint`, `cleaner` | None | Glowing teal-and-violet neural brain core unleashing a frost-slow shockwave shattering an armor shield |
| 13 | `evo_volt_overdrive` | Servo Overdrive | Skill Evolution | `epic` / Prismatic | `embedded` | None | Supercharged cyan-gold Servo companion bot head crackling with hyper-speed electric overdrive wings |
| 14 | `evo_cache_prefetch` | Branch Predictor | Skill Evolution | `epic` / Prismatic | `cache` | None | Luminous sapphire-and-gold speculative CPU branch tree where the 4th glowing leaf bursts with arcane sparks |
| 15 | `evo_dev_cleave` | Merge Cleave | Skill Evolution | `rare` / Gold | `dev`, `guard`, `stack`, `courier` | None | Twin crossed gilded keyboard-blades sweeping a wide fiery amber-violet AoE cleave crescent |
| 16 | `evo_sprint_surge` | Turbo Deploy | Skill Evolution | `rare` / Gold | `sprint`, `oncall`, `courier`, `appdev`, `pixel`, `zero`, `dev`, `cleaner` | None | Swept aerodynamic gold-and-cyan afterburner jet stream trailing behind triple high-velocity dash chevrons |
| 17 | `flash_cache` | Flash Cache | Utility | `common` / Silver | All | None | Winged silver-cyan developer sneaker bursting out of a golden blink spark trail |
| 18 | `ghost_protocol` | Ghost Protocol | Utility | `common` / Silver | All | Shadow Ops (Cyan-Violet) | Sleek translucent frost-cyan incognito phantom cowl gliding over misty speed streaks |
| 19 | `bush_hacker` | Bush Hacker | Utility | `rare` / Gold | All | Shadow Ops (Cyan-Violet) | Glowing emerald-gold radar eye peering straight through parted cyber-office potted-fern leaves |
| 20 | `recall_opt` | Recall Optimization | Utility | `common` / Silver | All | None | Crisp cyan break-room home portal ringed by an accelerated silver-blue fast-forward teleport spiral |
| 21 | `bug_bounty` | Bug Bounty | Economy | `common` / Silver | All | None | Gleaming gold bounty coin stamped with a smashed beetle emblem framed inside a silver target ring |
| 22 | `efficient_farming` | Efficient Farming | Economy | `common` / Silver | All | None | Neat stack of golden sprint-ticket coins sprouting emerald-cyan efficiency up-arrows |
| 23 | `jungle_contract` | Jungle Contract | Economy | `rare` / Gold | All | None | Wax-sealed gilded bounty contract parchment crossed by wild emerald-gold claw marks and `+XP` sparkles |
| 24 | `pair_shield` | Pair Shielding | Team Synergy | `common` / Silver | All | None | Dual interlocked silver-cyan developer avatars embraced by a shared steel-blue protective dome |
| 25 | `shared_resources` | Shared Resources | Team Synergy | `rare` / Gold | All | None | Luminous emerald-gold dual-port power bank streaming mirrored healing energy bolts to both terminals |
| 26 | `coordinated_strike` | Coordinated Strike | Team Synergy | `rare` / Gold | All | None | Twin converging gold-and-crimson laser sights locking onto one fractured high-priority target crosshair |

### 6.2 All 6 Summoner Spells (`SPELL_ICONS_FULL`)

Grounded verbatim in `shared/moba/spells.js`.

| # | Spell ID | Office Name | Kind | Hex | Programmer-Office Visual Art Brief |
|---|---|---|---|---|---|
| 1 | `flash` | Alt+Tab | `blink` | `#ffe066` | Overlapping translucent dark-glass app windows pierced diagonally by a blazing molten gold-white high-voltage teleport bolt with golden spark motes |
| 2 | `heal` | Coffee Break | `heal` | `#7ed957` | Steaming emerald-rimmed porcelain break-room coffee mug glowing with a crisp luminous lime-white medical cross and rising restorative jade wisps |
| 3 | `ghost` | Overtime | `haste` | `#39c2ff` | After-hours neon-cyan holographic speed-runner silhouette & triple layered electric-blue velocity chevrons streaking through ghosted gridlines |
| 4 | `barrier` | Ctrl+Z | `shield` | `#bfe6ff` | Sculpted crystalline ice-blue hexagonal undo shield forged around a radiant frosted-white curved `Ctrl+Z` return arrow and specular barrier shimmer |
| 5 | `ignite` | Escalate | `dot` | `#ff7a1a` | Roaring corporate-fire orange-crimson flame pillar wrapping a sharp blazing golden upward escalation arrow and ember sparks |
| 6 | `smite` | kill -9 | `smite` | `#ff3b8a` | Precision neon-magenta-and-crimson terminal crosshair pierced vertically by a lethal white-hot `-9` termination lightning bolt |

---

## 7. 3D HUD Wiring Specification

Every touchpoint below is grounded in current line ranges on disk.

### 7.1 `src/three/hud/select-icons.js`

- Import `spellIconRichHtml` from `./augment-spell-icons.js`.
- Update `spellIconHtml(spellId, size = 24)` (currently lines 176-182) to delegate directly to `spellIconRichHtml(spellId, size)`.
- Retain `export const SPELL_ICONS` unchanged for backward compatibility, while every consumer (`hud.js`, `champselect.js`, `src/three/screens/select.js`, `scoreboard.js`, `extras.js`) immediately upgrades to full-color `48x48` painted spell emblems with zero breaking signature changes.

### 7.2 `src/three/hud/hud.js`

- **Imports (lines 13, 17):**
  - Remove `skillIconUrl` from `./tooltip.js` import and remove `skillFallbackSvg` from `./shop.js` import.
  - Add `import { skillIconHtml } from './skill-icons.js';`.
- **`applySpec(slot, sk, champId, stance)` (currently lines 538-561):**
  - Track `sl.champId = champId` and `sl.stance = stance || ''` alongside `sl.spec = sk`.
  - Replace the entire `skillIconUrl` / `<img onerror>` / `skillFallbackSvg` block with:
    ```js
    setHtml(sl.ic, skillIconHtml(champId, slot, sk, 42, stance));
    ```
  - Preserve `setText(sl.mana, String(sk.mana))`, `setStyle(sl.box, '--c', hex(sk.color == null ? 0x0ac8b9 : sk.color))`, `sl.box.title = ''`.
- **`updateSlots(me, def, srvNow, ctx)` (lines 684-768):**
  - Line 690: change `if (sl.spec !== sk) applySpec(slot, sk);` to:
    ```js
    if (sl.spec !== sk || sl.champId !== def.id || sl.stance !== (stance || '')) {
      applySpec(slot, sk, def.id, stance);
    }
    ```
    This ensures sandbox champion swaps and stance transitions always repaint the correct icon cleanly.
  - Line 745 (D/F spells): upgrade `spellIconHtml(id, 26)` -> `spellIconHtml(id, 36)` so the painted card fills the `44x44` `.bsh-slot.sp .bsh-sbox` cleanly.

### 7.3 `src/three/hud/tooltip.js`

- **Imports:**
  - Add `import { skillIconHtml } from './skill-icons.js';`
  - Add `import { spellIconRichHtml } from './augment-spell-icons.js';`
- **`skillIconUrl` (lines 12-15):** Keep exported stub `export const skillIconUrl = () => '';` only if external tools import it (currently zero other files after updating `hud.js` and `extras.js`), or remove cleanly.
- **`skillCardHtml(def, slot, stance, me)` (lines 124-140):**
  - Replace lines 135-136 (`iconUrl`, `<img class="sk-icon-art">`, emoji fallback) with:
    ```js
    const icon = skillIconHtml(cid, slot, sk, 36, stance);
    ```
- **`spellCardHtml(sp, slot, lv)` (lines 142-150):**
  - Replace `<span class="e">${esc(sp.icon || ...)}</span>` (line 148) with `<span class="e">${spellIconRichHtml(sp.id, 34)}</span>`.
- **`createTooltip` (lines 207-211):**
  - Remove dead `img.sk-icon-art` `error` listener loop (inline SVGs never fire image load errors).

### 7.4 `src/three/hud/champselect.js` & `src/three/screens/select.js`

- **`src/three/hud/champselect.js`:**
  - Add `import { skillIconHtml } from './skill-icons.js';`.
  - Update `.bscs-sk-btn` styling (lines 455-468): size `42px x 42px`, `position: relative; padding: 0; overflow: hidden;` with bottom-right micro key badge `.bscs-sk-kbd` (`Q`/`W`/`E`/`R`, `14px x 14px`, dark obsidian pill) overlaid cleanly over the `38x38` painted skill SVG.
  - Update `renderSkillStrip(champId)` (lines 1514-1538): whenever `champId` changes, populate each `.bscs-sk-btn` button with `${skillIconHtml(champId, slot, d.skills?.[slot], 38)}<span class="bscs-sk-kbd">${slot.toUpperCase()}</span>`.
  - Adjust spell container icon sizes to take advantage of full-color cards: `els.spDIc` / `els.spFIc` `30px` (lines 1428, 1431), popover `.bscs-sp-opt-ic` `34px` (line 1306), team/loading `.bscs-mini-sp` `18px` (lines 1619-1620, 1765-1766).
- **`src/three/screens/select.js`:**
  - Add `import { skillIconHtml } from '../hud/skill-icons.js';`.
  - In `renderSkills()` (lines 731-744): embed `${skillIconHtml(champ, slot, s, 28)}` inside each `.sk-btn` beside `.sk-key`, and update spell sizes to `28px` (line 789) / `30px` (line 825).

### 7.5 `src/three/hud/augments.js`

- Add `import { augmentIconHtml } from './augment-spell-icons.js';` and `import { hudIconHtml } from './shop.js';`.
- Replace ALL raw Unicode emojis (`U+26A1`, `U+2728`, `U+1F3B2`) and upgrade cards in `render()` (lines 39-55):
  - **Offer card icon:** `<div class="ico">${augmentIconHtml(id, 56)}</div>` (replaces `${a.icon || ...}`).
  - **Synergy hint banner (`.syn`):**
    ```js
    const partnerId = syn ? syn.requires.find((r) => r !== id && ownedSet.has(r)) : '';
    const synHtml = syn
      ? `<div class="syn">${hudIconHtml('sparkle', 13, '#39ff14')}${partnerId ? augmentIconHtml(partnerId, 16) : ''}<span>${esc(t('aug.synergy', { name: syn.name }))}</span></div>`
      : '';
    ```
  - **Card reroll & global reroll buttons:** Replace dice emoji with `${hudIconHtml('swap', 13, '#7ec8ff')}<span>...</span>`.
  - **Installed augments tray (`.aug-own`):** Replace emoji spans with `<span class="aug-own-ic" title="${esc(AUGMENTS[id].name)}">${augmentIconHtml(id, 26)}</span>`.
  - **Modal title (`.aug-t`), toast messages (lines 22, 72), and pending pill (`bsx-augpill`, line 83):** Replace raw lightning emoji with `${hudIconHtml('sparkle', 20, '#ffd23f')}` in `.aug-t`, clean prefix `[AUGMENT]` in toast text, and `${hudIconHtml('sparkle', 13, '#1b1300')}<span>...</span>` via `innerHTML` in `pill`.

### 7.6 `src/three/hud/extras.js` & `src/three/hud/scoreboard.js`

- **`src/three/hud/extras.js`:**
  - Import `skillIconHtml` from `./skill-icons.js`; remove `skillIconUrl` from `./tooltip.js` and `skillFallbackSvg` from `./shop.js`.
  - Champion Info panel (`render()`, lines 921-965): replace `skillIconUrl` / `<img class="sk-icon-art">` / `skillFallbackSvg` with `skillIconHtml(me.champ, k, s, 32, stance)` and `spellIconHtml(id, 24)`. Remove `img.sk-icon-art` error listener loop (lines 959-965).
  - Touch action pad (`update()`, lines 1038-1079): replace `skillIconUrl` / `<img>` / `skillFallbackSvg` with `skillIconHtml(me.champ, k, sk, 34, stance)` and `spellIconHtml(spId, 28)` (using `nextSig = `${me.champ}:${k}:${stance || ''}``).
- **`src/three/hud/scoreboard.js`:**
  - Import `augmentIconHtml` from `./augment-spell-icons.js`.
  - Line 209 (`augHtml`): replace generic sparkle + single letter with `<span class="sbr-aug" style="--ac:${col}" title="${esc(ag.name)} (${esc(ag.rarity || 'common')})">${augmentIconHtml(a, 16)}</span>`, and upgrade `spellIconHtml(sid, 14)` to `16px`.

### 7.7 `src/three/hud/hud.css` & `src/three/hud/hud-lol.css`

- `.bsh-sbox .ic .bsi-skill`, `.bsh-sbox .ic .bsi-spell`: `display: inline-flex; align-items: center; justify-content: center; line-height: 0;` with inner `<svg>` crisp at `42x42` (skill) / `36x36` (spell), `border-radius: 4px`.
- `.aug-pick .ico`: `display: inline-flex; align-items: center; justify-content: center; line-height: 0;` (and responsive mobile override scales `.aug-pick .ico svg { width: 38px; height: 38px; }` instead of `font-size: 26px`).
- `.aug-pick .syn`, `.aug-t`, `.aug-own`, `.aug-rr`: `display: inline-flex; align-items: center; justify-content: center; gap: 5px;`.

---

## 8. 2D Phaser Texture Bridge (`src/ui/moba/skillIcons2d.js`) & 2D Wiring

### 8.1 Why Lazy On-Demand Rasterization Is Mandatory

`itemIcons2d.js` eagerly decodes all 42 item SVGs because the shop displays all 41 items at once. By contrast, decoding all 144 skills + 26 augments + 6 spells (= 176 SVGs) upfront at 2D match start would trigger 176 simultaneous `Image` decodes and allocate 176 `64x64` GPU textures when a player typically needs only:

- **4** textures for their local champion's `Q`/`W`/`E`/`R` skills,
- **2** textures for their equipped `D`/`F` summoner spells,
- **3 to 9** textures for Code Augment offers at levels 5, 10, and 15.

Total typical match budget drops from **176 textures -> ~12 textures (93% reduction in decode work and VRAM)**.

### 8.2 `src/ui/moba/skillIcons2d.js` Architecture & API

Follows the exact `WeakMap<TextureManager, State>`, `normalizeSvg` (`xmlns` + `64x64`), `requestAnimationFrame` listener coalescing, and scene `shutdown`/`destroy` auto-cleanup pattern proven in `src/ui/moba/itemIcons2d.js`, extended with per-key lazy scheduling:

```js
import { getSkillSvg, hasSkillIcon } from '../../three/hud/skill-icons.js';
import {
  getAugmentSvg,
  getSpellSvg,
  AUGMENT_ICONS,
  SPELL_ICONS_FULL,
} from '../../three/hud/augment-spell-icons.js';

export const SKILL_TEX_PREFIX = 'bs_sk_';
export const AUGMENT_TEX_PREFIX = 'bs_aug_';
export const SPELL_TEX_PREFIX = 'bs_sp_';
const TEX_SIZE = 64;
```

#### Texture Key Helpers

- `skillTexKey(champId, slot, stance = '')`:
  - Returns `bs_sk_${champId}_${slot}_${stance}` if a stance override exists in `SKILL_STANCE_ICONS`; else `bs_sk_${champId}_${slot}` if base icon exists; else `null`.
- `augmentTexKey(augId)`: returns `bs_aug_${augId}` (or `bs_aug__fallback` if unknown).
- `spellTexKey(spellId)`: returns `bs_sp_${spellId}` (or `bs_sp__fallback` if unknown).

#### Per-`TextureManager` State

```js
// managerState = new WeakMap();
// state = {
//   inFlight: Set<string>,      // texture keys currently decoding
//   failed: Set<string>,        // keys that failed decode (avoid infinite retry)
//   listeners: Map<string, Set<Function>>, // per-key callbacks, coalesced per rAF
//   dirtyKeys: Set<string>,     // keys completed since last rAF flush
//   rafId: number,
// }
```

#### Core Queue Primitive (Internal `queueSvgTexture(scene, key, rawSvg, onReady)`)

1. Guard `scene?.textures`, `typeof Image !== 'undefined'`, `typeof document !== 'undefined'`.
2. If `textures.exists(key)`: schedule `onReady` asynchronously via `queueMicrotask` (guarded against destroyed scene) and return a no-op unsub.
3. Register `onReady` in `state.listeners.get(key)` with automatic unsubscribe on `scene.events.once('shutdown' | 'destroy', remove)`.
4. If `state.inFlight.has(key)` or `state.failed.has(key)`, return `remove` immediately (deduplicated!).
5. Otherwise add `key` to `state.inFlight`, normalize `rawSvg` to `xmlns="http://www.w3.org/2000/svg" width="64" height="64"`, and decode via `new Image()` (`img.decoding = 'async'`).
6. On `img.onload`: draw onto a `64x64` canvas, call `textures.addCanvas(key, canvas)` if `textures.game !== null && !textures.exists(key)`, delete from `state.inFlight`, add `key` to `state.dirtyKeys`, and schedule a single `requestAnimationFrame` flush that invokes and clears waiting listeners for all `dirtyKeys`.
7. On `img.onerror`: remove from `state.inFlight`, add to `state.failed`, and drop listeners for `key`.

#### Public Exported Functions

| Export | Behavior |
|---|---|
| `hasSkillTexture(scene, champId, slot, stance = '')` | True iff `scene.textures.exists(skillTexKey(...))` |
| `hasAugmentTexture(scene, augId)` | True iff `scene.textures.exists(augmentTexKey(augId))` |
| `hasSpellTexture(scene, spellId)` | True iff `scene.textures.exists(spellTexKey(spellId))` |
| `ensureSkillTextures(scene, champId, onReady)` | Lazily queues the 4 slots (`q, w, e, r`) for `champId`; returns combined unsubscribe function |
| `ensureSpellTextures(scene, spellIds, onReady)` | Lazily queues each unique spell ID in `spellIds`; returns combined unsubscribe function |
| `ensureAugmentTextures(scene, augIds, onReady)` | Lazily queues each unique augment ID in `augIds`; returns combined unsubscribe function |
| `prefetchSkillBatch(scene, champIds, onReady)` | Optional on-demand batch prefetcher queuing `champIds` x 4 skills (for future 2D pick/gallery screens) |
| `applySkillIcon(scene, imgObj, fallbackTextObj, champId, slot, displaySize, fallbackEmoji = '', stance = '')` | If texture exists: sets texture + `setDisplaySize`, shows `imgObj`, hides `fallbackTextObj`, returns `true`. Otherwise shows `fallbackTextObj` (with `fallbackEmoji`), hides `imgObj`, and returns `false` |
| `applySpellIcon(scene, imgObj, fallbackTextObj, spellId, displaySize, fallbackEmoji = '')` | Same non-blocking bind pattern for D/F summoner spells |
| `applyAugmentIcon(scene, imgObj, fallbackTextObj, augId, displaySize, fallbackEmoji = '')` | Same non-blocking bind pattern for augment cards |

### 8.3 2D Consumer Wiring

#### A. `src/entities/moba/MobaHud.js`

- **Imports:** Add `ensureSkillTextures, ensureSpellTextures, applySkillIcon, applySpellIcon, skillTexKey, hasSkillTexture, spellTexKey, hasSpellTexture` from `../../ui/moba/skillIcons2d.js`. Remove hardcoded `skillIconTexture` regex on line 38.
- **Lifecycle:** Maintain `this._unsubSkillTex` and `this._unsubSpellTex`; clean both up on `scene.events.once('shutdown', ...)` alongside `this._unsubItemTex` (line 218).
- **`_buildPanel()`:**
  - Q/W/E/R slots (lines 304-342): instantiate `const iconArt = s.add.image(0, -1, '__DEFAULT').setVisible(false);` right after `icon` inside container `c` (so `noMana`, `dim`, `pie`, `cd`, `lock`, `key`, `mana`, `pips`, `flash` naturally render above it).
  - D/F spell slots (lines 408-430): instantiate `const iconArt = s.add.image(0, 0, '__DEFAULT').setVisible(false);` right after `icon` inside container `c` and store on `this.spellSlots[slot]`.
- **`_buildTouch()`:**
  - Touch Q/W/E/R buttons (lines 1544-1557) & touch D/F spell buttons (lines 1560-1571): instantiate `b.iconArt = s.add.image(0, 0, '__DEFAULT').setVisible(false);` right after `b.icon` in `b.c`.
- **`setChampion(champId, team)` (lines 562-585):**
  - Unsubscribe previous `this._unsubSkillTex`, then call `this._unsubSkillTex = ensureSkillTextures(this.s, def.id, () => this._refreshSkillIcons());`.
  - `_applySlotSpec(slot, sk)` passes `(def.id, slot, sk)` into `_setSkillIcon` -> calls `applySkillIcon(this.s, target.iconArt, target.icon, champId, slot, target.slot ? 38 : 48, sk.icon || '·', stance)`.
  - Sync `sl.iconArt?.setAlpha(locked || unlearned ? 0.3 : 1)` on line 1878 (fixes missing desktop `iconArt` dim alpha parity with touch line 1892).
- **Spell update loop (lines 1897-1906):**
  - Whenever `sl.id !== id`, call `applySpellIcon(this.s, sl.iconArt, sl.icon, id, 40, sp?.icon || '·')` (and `32` for `tb`), and queue `ensureSpellTextures(this.s, [id], () => this._refreshSpellIcons())` if `!hasSpellTexture(this.s, id)`.
- **Hover tooltips (`showFloatingTip` / `showSkillTipPanel` / `_showSpellTip`, lines 150-182 & 607-621):**
  - Replace `skillIconTexture(iconKey)` in `showFloatingTip` with generic `texKey` option (`texKey && s.textures.exists(texKey)`).
  - `showSkillTipPanel` passes `texKey: skillTexKey(def.id, slot, opts.stance)` and omits leading emoji from `title` when texture exists.
  - `_showSpellTip` passes `texKey: spellTexKey(sp.id)` and omits leading emoji from title when texture exists.

#### B. `src/ui/moba/AugmentPanel.js`

- **Imports:** `import { ensureAugmentTextures, applyAugmentIcon } from './skillIcons2d.js';`.
- **State:** Add `this._cardIcons = []` and `this._unsubAugTex = null`.
- **`_render(offer, owned)` (lines 58-155):**
  - Clear prior `this._unsubAugTex?.()` and reset `this._cardIcons = []`.
  - Queue ONLY the offered choices: `this._unsubAugTex = ensureAugmentTextures(s, offer.choices, () => this._refreshIcons());`.
  - Per card (line 100): create `const iconImg = s.add.image(cardW / 2, 82, '__DEFAULT').setVisible(false);` alongside fallback `icon` text, add both to `card`, push `{ id: a.id, img: iconImg, txt: icon, fallback: a.icon || '' }` to `this._cardIcons`, and call `applyAugmentIcon(s, iconImg, icon, a.id, 62, a.icon || '')`.
  - `_refreshIcons()` iterates `this._cardIcons` calling `applyAugmentIcon` (guarded by `this.isOpen && this.root?.scene`).
- **`hide()` & `destroy()`:** Unsubscribe `this._unsubAugTex?.(); this._unsubAugTex = null; this._cardIcons = [];`.

#### C. `src/ui/moba/InfoPanel.js`

- **Imports:** `import { ensureSkillTextures, ensureSpellTextures, applySkillIcon, applySpellIcon } from './skillIcons2d.js';`.
- **State:** Add `this._iconBindings = []`, `this._unsubSkillTex = null`, `this._unsubSpellTex = null`.
- **`_build(c, def, srvNow, buffPct)` (lines 219-285):**
  - Unsubscribe previous texture listeners and reset `this._iconBindings = []`.
  - Queue `ensureSkillTextures(s, def.id, () => this._refreshIcons())` and `ensureSpellTextures(s, [c.spellD, c.spellF].filter(Boolean), () => this._refreshIcons())`.
  - **Abilities (lines 224-257):** For every Q/W/E/R row, create a `38x38` `iconImg` at `(ax + 26, ay + 33)` and fallback text at `(ax + 26, ay + 33)`, shift title, numbers, and badges uniformly to `ax + 52` (preventing text/icon overlap for all 36 champions), register in `this._iconBindings`, and call `applySkillIcon`.
  - **Summoner Spells (lines 262-284):** For D and F cards, create a `34x34` `spImg` at `(x + 24, ay + 24)` and fallback text, shift spell title to `x + 48`, register in `this._iconBindings`, and call `applySpellIcon`.
- **`close()` & `destroy()`:** Clean up `_unsubSkillTex`, `_unsubSpellTex`, and `_iconBindings`.

#### D. `src/scenes/TeamModeScene.js`

- Remove the legacy 4-line hardcoded `skill-pixel-${slot}` SVG preload loop (lines 138-141) once `MobaHud.js` and `InfoPanel.js` route all 36 champions through `skillIcons2d.js`. Static files under `assets/moba/champions/pixel/` may remain untouched on disk without breaking external links or git history.

---

## 9. Parallel Execution Plan (Zero Merge Conflicts)

| Wave | Task / Agent Slice | Disjoint Owned Files | Dependencies |
|---|---|---|---|
| **Wave 1 (7 Parallel Art Agents)** | Batch 1 Skills (`pixel`..`model`) | `src/three/hud/skill-icons-b1.js` | Spec Section 2 & 4.1 |
| | Batch 2 Skills (`guard`..`appdev`) | `src/three/hud/skill-icons-b2.js` | Spec Section 2 & 4.2 |
| | Batch 3 Skills (`sprint`..`oncall`) | `src/three/hud/skill-icons-b3.js` | Spec Section 2 & 4.3 |
| | Batch 4 Skills (`lex`..`mod`) | `src/three/hud/skill-icons-b4.js` | Spec Section 2 & 4.4 |
| | Batch 5 Skills (`ledger`..`router`) | `src/three/hud/skill-icons-b5.js` | Spec Section 2 & 4.5 |
| | Batch 6 Skills (`em`..`aide`) | `src/three/hud/skill-icons-b6.js` | Spec Section 2 & 4.6 |
| | 26 Augments + 6 Spells | `src/three/hud/augment-spell-icons.js` | Spec Section 2 & 6 |
| **Wave 2 (Barrel + 2D Bridge + 3D/2D Wiring)** | Skill barrel + 3D HUD wiring | `src/three/hud/skill-icons.js`, `select-icons.js`, `hud.js`, `tooltip.js`, `augments.js`, `champselect.js`, `extras.js`, `scoreboard.js`, `hud.css`, `hud-lol.css`, `src/three/screens/select.js` | Wave 1 |
| | Lazy 2D Phaser bridge + 2D wiring | `src/ui/moba/skillIcons2d.js`, `src/entities/moba/MobaHud.js`, `src/ui/moba/AugmentPanel.js`, `src/ui/moba/InfoPanel.js`, `src/scenes/TeamModeScene.js` | Wave 1 + `skill-icons.js` |
| **Wave 3 (Verification)** | Automated smoke test + full repo check | `server/tests/icons_smoke.mjs`, `tools/check.mjs` | Wave 2 |

---

## 10. Automated Verification Checklist & Acceptance Gates

Before completion, add `server/tests/icons_smoke.mjs` and register `'node server/tests/icons_smoke.mjs'` in `SMOKE` inside `tools/check.mjs`. Every check below MUST pass with exit code `0`:

1. **144 / 144 Champion Skills Mapped:**
   - Assert `CHAMPION_IDS.length === 36`.
   - Assert `Object.keys(SKILL_ICONS).length === 144`.
   - For every `cid` in `CHAMPION_IDS` and every `slot` in `['q', 'w', 'e', 'r']`:
     - `hasSkillIcon(cid, slot) === true`.
     - `SKILL_ICONS[`${cid}.${slot}`]` starts with `<svg ` and ends with `</svg>`, contains `viewBox="0 0 48 48"` and `aria-hidden="true"`.
     - `skillIconHtml(cid, slot, CHAMPIONS[cid].skills[slot], 34)` returns a `.bsi-skill` wrapper containing `width="34"` and `height="34"`.
   - Verify unknown champion/slot cleanly falls back to `skillFallbackSvg`.
2. **26 / 26 Code Augments Mapped:**
   - Assert `AUGMENT_IDS.length === 26`.
   - Assert `Object.keys(AUGMENT_ICONS).length === 26`.
   - For every `aid` in `AUGMENT_IDS`: valid `48x48` SVG, and `augmentIconHtml(aid, 56)` returns `.bsi-aug` with `width="56" height="56"`.
3. **6 / 6 Summoner Spells Mapped:**
   - Assert `SPELL_IDS.length === 6`.
   - Assert `Object.keys(SPELL_ICONS_FULL).length === 6`.
   - For every `sid` in `SPELL_IDS`: valid `48x48` SVG, `spellIconRichHtml(sid, 28)` and `spellIconHtml(sid, 28)` both return full-color `.bsi-spell` markup with `width="28" height="28"`.
4. **0 Duplicate SVG `<defs>` IDs (Global Collision Audit):**
   - Collect every `id="..."` attribute across all `144` skill SVGs, `26` augment SVGs, `6` spell SVGs, `2` fallback SVGs, `41` item SVGs (`ITEM_ICONS_A` + `ITEM_ICONS_B`), and `ITEM_FALLBACK_SVG` (220 SVGs total).
   - Assert `duplicateIds.length === 0`.
   - Assert prefix compliance: every ID in `SKILL_ICONS[`${cid}.${slot}`]` starts with `bsk-${cid}-${slot}-`; every ID in `AUGMENT_ICONS[aid]` starts with `baug-${aid}-`; every ID in `SPELL_ICONS_FULL[sid]` starts with `bsp-${sid}-`.
5. **0 Broken `url(#...)` References:**
   - For every single SVG across all 178 new SVGs (144 skills + 26 augments + 6 spells + 2 fallbacks), extract all `url(#([^)]+))` matches and verify every referenced ID exists in that same SVG's `id="..."` set.
6. **0 `<filter>` Elements & Balanced Structure:**
   - Assert zero occurrences of `<filter` across all 178 new SVGs.
   - Assert balanced `<svg` / `</svg>` and `<defs>` / `</defs>` tags.
7. **0 Raw Unicode Emojis:**
   - Scan `skill-icons-b1.js`..`skill-icons-b6.js`, `skill-icons.js`, `augment-spell-icons.js`, and modified 3D HUD files (`augments.js`, `hud.js`, `tooltip.js`, `select-icons.js`, `champselect.js`, `extras.js`, `scoreboard.js`) with `/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/u` — assert `0` matches in icon modules and `augments.js` / `tooltip.js` icon slots.
8. **Lazy 2D Bridge Contract Check:**
   - Import `src/ui/moba/skillIcons2d.js` in Node (headless, no DOM): confirm `skillTexKey`, `augmentTexKey`, `spellTexKey` return expected `bs_sk_*` / `bs_aug_*` / `bs_sp_*` keys for all 144 + 26 + 6 entries, and `ensureSkillTextures` / `ensureSpellTextures` / `ensureAugmentTextures` gracefully no-op returning an unsubscribe function when `scene.textures` or `Image` is absent.
9. **Full Suite Gate:**
   - Run `npm run check` and confirm syntax PASS on all tracked files plus PASS on all smoke tests (`cc_smoke`, `kits_smoke`, `ux_audio_features`, `shop_smartbuy_smoke`, `icons_smoke`).
10. **Bug-Theme Preservation Gate (`.agents/rules/keep-bug-theme.md`):**
    - Spot-check that programmer-office props (mechanical keyboards, SQL hooks, CSS fences, Git branches, coffee mugs, sticky notes, pagers, clipboards, ring lights, P1 sirens, floppy save points, error dialogs, routers, spreadsheets, crushed bugs) remain unmistakably legible across all 6 skill batches, 26 augments, and 6 spells.
