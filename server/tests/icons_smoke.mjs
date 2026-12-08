// server/tests/icons_smoke.mjs — automated SVG icon catalog & 2D texture bridge smoke checks.
// Covers Spec 1:
//   1. 144/144 champion Q/W/E/R skill icons across all 36 champions (SKILL_ICONS, hasSkillIcon, skillIconHtml)
//   2. 26/26 Code Augment icons (AUGMENT_ICONS, augmentIconHtml)
//   3. 6/6 Summoner Spell icons (SPELL_ICONS_FULL, spellIconRichHtml)
//   4. 41/41 Item icons across ITEM_ICONS_A + ITEM_ICONS_B (disjoint, complete)
//   5. Global <defs> ID uniqueness, zero broken url(#...) refs, zero <filter> tags, zero raw Unicode emojis
//   6. src/ui/moba/skillIcons2d.js exports and headless key/binding behavior
// Run: node server/tests/icons_smoke.mjs
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import assert from 'node:assert/strict';
import { CHAMPIONS, CHAMPION_IDS } from '../../shared/moba/champions.js';
import { AUGMENTS } from '../../shared/moba/augments.js';
import { SPELLS, SPELL_IDS } from '../../shared/moba/spells.js';
import { ITEMS, ITEM_IDS } from '../../shared/moba/items.js';
import {
  AUGMENT_ICONS,
  AUGMENT_FALLBACK_SVG,
  SPELL_ICONS_FULL,
  SPELL_FALLBACK_SVG,
  hasAugmentIcon,
  hasSpellIcon,
  getAugmentSvg,
  getSpellSvg,
  augmentIconHtml,
  spellIconRichHtml,
} from '../../src/three/hud/augment-spell-icons.js';
import { ITEM_ICONS_A } from '../../src/three/hud/item-icons-a.js';
import { ITEM_ICONS_B, ITEM_FALLBACK_SVG } from '../../src/three/hud/item-icons-b.js';

// Provide an in-memory localStorage stub before importing shop-linked modules so Node 25+
// does not emit a `--localstorage-file` stderr warning during headless checks.
const _memStore = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  writable: true,
  value: {
    getItem(k) { return _memStore.has(k) ? _memStore.get(k) : null; },
    setItem(k, v) { _memStore.set(k, String(v)); },
    removeItem(k) { _memStore.delete(k); },
    clear() { _memStore.clear(); },
  },
});

const {
  SKILL_ICONS,
  SKILL_STANCE_ICONS,
  skillIconHtml,
  hasSkillIcon,
  getSkillSvg,
} = await import('../../src/three/hud/skill-icons.js');
const skillIcons2d = await import('../../src/ui/moba/skillIcons2d.js');

const SLOTS = ['q', 'w', 'e', 'r'];
const EMOJI_RE = /\p{Extended_Pictographic}/u;

// 1. Champion Skills: 144/144 across all 36 champions.
{
  assert.equal(CHAMPION_IDS.length, 36, 'expected 36 champions in shared/moba/champions.js');
  assert.equal(Object.keys(SKILL_ICONS).length, 144, 'SKILL_ICONS must contain exactly 144 entries');

  let checked = 0;
  for (const champId of CHAMPION_IDS) {
    const champ = CHAMPIONS[champId];
    assert.ok(champ && champ.skills, `${champId} has skills definition`);
    for (const slot of SLOTS) {
      const key = `${champId}.${slot}`;
      assert.ok(Object.hasOwn(SKILL_ICONS, key), `SKILL_ICONS missing ${key}`);
      assert.equal(hasSkillIcon(champId, slot), true, `hasSkillIcon(${champId}, ${slot}) should be true`);
      assert.equal(getSkillSvg(champId, slot), SKILL_ICONS[key], `getSkillSvg(${champId}, ${slot}) matches registry`);

      const html = skillIconHtml(champId, slot, champ.skills[slot], 36);
      assert.ok(html.includes('bsi-skill'), `skillIconHtml(${champId}, ${slot}) returns .bsi-skill wrapper`);
      assert.ok(html.includes('width="36"') && html.includes('height="36"'), `skillIconHtml(${champId}, ${slot}) resizes to 36x36`);
      assert.ok(html.includes('<svg') && html.includes('</svg>'), `skillIconHtml(${champId}, ${slot}) embeds SVG`);
      checked++;
    }
  }
  assert.equal(checked, 144, 'verified 144/144 champion skill icons');

  assert.equal(hasSkillIcon('nonexistent_champ', 'q'), false, 'unknown champion reports hasSkillIcon false');
  assert.equal(getSkillSvg('nonexistent_champ', 'q'), '', 'unknown champion returns empty raw svg');
  assert.ok(skillIconHtml('nonexistent_champ', 'q', { type: 'proj', color: 0x39c2ff }, 32).includes('<svg'), 'unknown skill falls back cleanly');
}

// 2. Code Augments: 26/26 mapped in AUGMENT_ICONS.
{
  const augIds = Object.keys(AUGMENTS);
  assert.equal(augIds.length, 26, 'expected 26 augments in shared/moba/augments.js');
  assert.equal(Object.keys(AUGMENT_ICONS).length, 26, 'AUGMENT_ICONS must contain exactly 26 entries');

  for (const id of augIds) {
    assert.ok(Object.hasOwn(AUGMENT_ICONS, id), `AUGMENT_ICONS missing ${id}`);
    assert.equal(hasAugmentIcon(id), true, `hasAugmentIcon(${id}) should be true`);
    assert.equal(getAugmentSvg(id), AUGMENT_ICONS[id], `getAugmentSvg(${id}) matches registry`);
    const html = augmentIconHtml(id, 44);
    assert.ok(html.includes('bsi-aug'), `augmentIconHtml(${id}) returns .bsi-aug wrapper`);
    assert.ok(html.includes('width="44"') && html.includes('height="44"'), `augmentIconHtml(${id}) resizes to 44x44`);
  }

  assert.equal(hasAugmentIcon('unknown_aug'), false);
  assert.equal(getAugmentSvg('unknown_aug'), AUGMENT_FALLBACK_SVG);
  assert.ok(augmentIconHtml('unknown_aug', 40).includes('bsi-aug'));
}

// 3. Summoner Spells: 6/6 mapped in SPELL_ICONS_FULL.
{
  assert.equal(SPELL_IDS.length, 6, 'expected 6 spells in shared/moba/spells.js');
  assert.equal(Object.keys(SPELL_ICONS_FULL).length, 6, 'SPELL_ICONS_FULL must contain exactly 6 entries');

  for (const id of SPELL_IDS) {
    assert.ok(SPELLS[id], `SPELLS contains ${id}`);
    assert.ok(Object.hasOwn(SPELL_ICONS_FULL, id), `SPELL_ICONS_FULL missing ${id}`);
    assert.equal(hasSpellIcon(id), true, `hasSpellIcon(${id}) should be true`);
    assert.equal(getSpellSvg(id), SPELL_ICONS_FULL[id], `getSpellSvg(${id}) matches registry`);
    const html = spellIconRichHtml(id, 30);
    assert.ok(html.includes('bsi-spell'), `spellIconRichHtml(${id}) returns .bsi-spell wrapper`);
    assert.ok(html.includes('width="30"') && html.includes('height="30"'), `spellIconRichHtml(${id}) resizes to 30x30`);
  }

  assert.equal(hasSpellIcon('unknown_spell'), false);
  assert.equal(getSpellSvg('unknown_spell'), SPELL_FALLBACK_SVG);
  assert.ok(spellIconRichHtml('unknown_spell', 28).includes('bsi-spell'));
}

// 4. Items: 41/41 mapped across ITEM_ICONS_A + ITEM_ICONS_B (disjoint).
const ALL_ITEM_ICONS = {};
{
  assert.equal(ITEM_IDS.length, 41, 'expected 41 items in shared/moba/items.js');
  for (const [k, v] of Object.entries(ITEM_ICONS_A)) {
    assert.ok(!Object.hasOwn(ITEM_ICONS_B, k), `duplicate item icon key across A and B: ${k}`);
    ALL_ITEM_ICONS[k] = v;
  }
  for (const [k, v] of Object.entries(ITEM_ICONS_B)) {
    ALL_ITEM_ICONS[k] = v;
  }
  assert.equal(Object.keys(ALL_ITEM_ICONS).length, 41, 'combined ITEM_ICONS_A + ITEM_ICONS_B must contain 41 entries');
  for (const id of ITEM_IDS) {
    assert.ok(ITEMS[id], `ITEMS contains ${id}`);
    assert.ok(Object.hasOwn(ALL_ITEM_ICONS, id), `combined item icons missing ${id}`);
  }
}

// 5. Global SVG hygiene & <defs> ID uniqueness across all 217+ SVGs (including fallbacks and stance overrides).
{
  const catalog = [];
  for (const [k, svg] of Object.entries(SKILL_ICONS)) catalog.push([`skill:${k}`, svg]);
  for (const [k, svg] of Object.entries(SKILL_STANCE_ICONS)) catalog.push([`stance:${k}`, svg]);
  for (const [k, svg] of Object.entries(AUGMENT_ICONS)) catalog.push([`augment:${k}`, svg]);
  for (const [k, svg] of Object.entries(SPELL_ICONS_FULL)) catalog.push([`spell:${k}`, svg]);
  for (const [k, svg] of Object.entries(ALL_ITEM_ICONS)) catalog.push([`item:${k}`, svg]);
  catalog.push(['fallback:augment', AUGMENT_FALLBACK_SVG]);
  catalog.push(['fallback:spell', SPELL_FALLBACK_SVG]);
  catalog.push(['fallback:item', ITEM_FALLBACK_SVG]);

  assert.ok(catalog.length >= 220, `expected >= 220 SVGs in catalog, got ${catalog.length}`);

  const globalIdOwner = new Map();
  const duplicateIds = [];
  const brokenRefs = [];
  const filterHits = [];
  const emojiHits = [];

  for (const [label, svg] of catalog) {
    assert.equal(typeof svg, 'string', `${label} must be a string`);
    assert.ok(svg.trim().startsWith('<svg') && svg.trim().endsWith('</svg>'), `${label} must be a valid <svg>...</svg> snippet`);
    assert.ok(/viewBox="0 0 48 48"/.test(svg), `${label} must use viewBox="0 0 48 48"`);

    if (/<filter\b/i.test(svg)) filterHits.push(label);
    if (EMOJI_RE.test(svg)) emojiHits.push(label);

    const localIds = new Set();
    for (const m of svg.matchAll(/\bid="([^"]+)"/g)) {
      const id = m[1];
      if (localIds.has(id)) {
        duplicateIds.push(`${id} (duplicate within ${label})`);
      } else if (globalIdOwner.has(id)) {
        duplicateIds.push(`${id} (${globalIdOwner.get(id)} vs ${label})`);
      } else {
        globalIdOwner.set(id, label);
      }
      localIds.add(id);
    }

    for (const m of svg.matchAll(/url\(#([^)]+)\)/g)) {
      const refId = m[1];
      if (!localIds.has(refId)) {
        brokenRefs.push(`${label} -> url(#${refId})`);
      }
    }
  }

  assert.deepEqual(duplicateIds, [], `duplicate SVG <defs> IDs found: ${duplicateIds.slice(0, 5).join(', ')}`);
  assert.deepEqual(brokenRefs, [], `broken url(#...) references found: ${brokenRefs.slice(0, 5).join(', ')}`);
  assert.deepEqual(filterHits, [], `forbidden <filter> tags found: ${filterHits.join(', ')}`);
  assert.deepEqual(emojiHits, [], `forbidden raw Unicode emojis found: ${emojiHits.join(', ')}`);
}

// 6. Verify src/ui/moba/skillIcons2d.js exports and headless contract.
{
  const expectedFunctions = [
    'skillTexKey',
    'augmentTexKey',
    'spellTexKey',
    'hasSkillTexture',
    'hasAugmentTexture',
    'hasSpellTexture',
    'ensureSkillTextures',
    'ensureSkillTexturesForChamp',
    'prefetchSkillBatch',
    'ensureSpellTextures',
    'ensureAugmentTextures',
    'applySkillIcon',
    'applySpellIcon',
    'applyAugmentIcon',
  ];
  for (const fn of expectedFunctions) {
    assert.equal(typeof skillIcons2d[fn], 'function', `skillIcons2d.${fn} must be exported as function`);
  }
  assert.equal(skillIcons2d.SKILL_TEX_PREFIX, 'bs_sk_');
  assert.equal(skillIcons2d.AUGMENT_TEX_PREFIX, 'bs_aug_');
  assert.equal(skillIcons2d.SPELL_TEX_PREFIX, 'bs_sp_');

  assert.equal(skillIcons2d.skillTexKey('pixel', 'q'), 'bs_sk_pixel_q');
  assert.equal(skillIcons2d.skillTexKey('nonexistent', 'q'), null);
  assert.equal(skillIcons2d.augmentTexKey('chain_reaction'), 'bs_aug_chain_reaction');
  assert.equal(skillIcons2d.augmentTexKey('nonexistent'), 'bs_aug__fallback');
  assert.equal(skillIcons2d.spellTexKey('flash'), 'bs_sp_flash');
  assert.equal(skillIcons2d.spellTexKey('nonexistent'), 'bs_sp__fallback');

  // Mock Phaser scene texture manager + Image/Text display objects.
  const loaded = new Set(['bs_sk_pixel_q', 'bs_aug_chain_reaction', 'bs_sp_flash']);
  const mockScene = {
    textures: { exists: (k) => loaded.has(k) },
    events: { once() {}, off() {} },
  };
  assert.equal(skillIcons2d.hasSkillTexture(mockScene, 'pixel', 'q'), true);
  assert.equal(skillIcons2d.hasSkillTexture(mockScene, 'pixel', 'w'), false);
  assert.equal(skillIcons2d.hasAugmentTexture(mockScene, 'chain_reaction'), true);
  assert.equal(skillIcons2d.hasSpellTexture(mockScene, 'flash'), true);

  const makeMockImg = () => ({
    scene: mockScene,
    texture: { key: '' },
    visible: false,
    w: 0,
    h: 0,
    setTexture(k) { this.texture = { key: k }; return this; },
    setDisplaySize(w, h) { this.w = w; this.h = h; return this; },
    setVisible(v) { this.visible = !!v; return this; },
  });
  const makeMockText = () => ({
    scene: mockScene,
    text: '',
    visible: true,
    setText(v) { this.text = v; return this; },
    setVisible(v) { this.visible = !!v; return this; },
  });

  // Ready texture binds image and hides fallback text.
  const img1 = makeMockImg();
  const txt1 = makeMockText();
  assert.equal(skillIcons2d.applySkillIcon(mockScene, img1, txt1, 'pixel', 'q', 40, 'Q'), true);
  assert.equal(img1.texture.key, 'bs_sk_pixel_q');
  assert.equal(img1.visible, true);
  assert.equal(img1.w, 40);
  assert.equal(txt1.visible, false);

  // Unloaded texture falls back cleanly to fallback text.
  const img2 = makeMockImg();
  const txt2 = makeMockText();
  assert.equal(skillIcons2d.applySkillIcon(mockScene, img2, txt2, 'pixel', 'w', 40, 'W'), false);
  assert.equal(img2.visible, false);
  assert.equal(txt2.visible, true);
  assert.equal(txt2.text, 'W');

  assert.equal(skillIcons2d.applyAugmentIcon(mockScene, makeMockImg(), makeMockText(), 'chain_reaction', 48, 'A'), true);
  assert.equal(skillIcons2d.applySpellIcon(mockScene, makeMockImg(), makeMockText(), 'flash', 32, 'D'), true);

  // Headless ensure* calls safely return an unsubscribe function when DOM Image is absent.
  assert.equal(typeof skillIcons2d.ensureSkillTextures(mockScene, 'pixel'), 'function');
  assert.equal(typeof skillIcons2d.ensureSkillTexturesForChamp(mockScene, 'pixel'), 'function');
  assert.equal(typeof skillIcons2d.prefetchSkillBatch(mockScene, ['pixel', 'dev']), 'function');
  assert.equal(typeof skillIcons2d.ensureSpellTextures(mockScene, ['flash', 'smite']), 'function');
  assert.equal(typeof skillIcons2d.ensureAugmentTextures(mockScene, ['chain_reaction']), 'function');
}

console.log('icons_smoke: all checks passed (144 skills, 26 augments, 6 spells, 41 items, 220 SVGs)');
