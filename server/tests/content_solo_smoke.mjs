// server/tests/content_solo_smoke.mjs — automated headless smoke checks for Spec D:
//   1. 18 Stance-Variant Full-Color Skill SVG Icons (SKILL_STANCE_ICONS, global ID uniqueness, 2D key resolution)
//   2. Per-Champion Custom Saved Item Sets (sanitizeItemSet, resolveBuildOrder, SaveManager API, HUD_ICONS.inhibitor)
//   3. 5-Sticker Office Emote Wheel & Parity (EMOTE_KINDS/META, resolveEmoteKind, AudioManager.officeEmote, TeamRoom + OfflineSim FoW parity)
//   4. 3D Story Mode 2.0 Multi-Phase Office Bosses & Zero-Emoji Hygiene
//   5. 3D Bug Hunt 4-Tier Combo Multiplier & 5 Stackable Roguelike Office Perks
//   6. Arena 2.0 Office Power-Ups (med/coffee/duck/hotfix), Fever Streak Tiers, EN/VI i18n & Zero-Emoji Guard
// Run: node server/tests/content_solo_smoke.mjs
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHAMPIONS, CHAMPION_IDS } from '../../shared/moba/champions.js';
import {
  ITEMS,
  MAX_ITEM_SET_SLOTS,
  sanitizeItemSet,
  resolveBuildOrder,
} from '../../shared/moba/items.js';
import {
  EMOTE_KINDS,
  EMOTE_META,
  EMOTE_COOLDOWN_MS,
} from '../../shared/moba/rules.js';
import { BUSHES } from '../../shared/moba/map.js';
import {
  AUGMENT_ICONS,
  AUGMENT_FALLBACK_SVG,
  SPELL_ICONS_FULL,
  SPELL_FALLBACK_SVG,
} from '../../src/three/hud/augment-spell-icons.js';
import { ITEM_ICONS_A } from '../../src/three/hud/item-icons-a.js';
import { ITEM_ICONS_B, ITEM_FALLBACK_SVG } from '../../src/three/hud/item-icons-b.js';
import {
  EMOTE_WHEEL_SIZE,
  EMOTE_WHEEL_DEADZONE_PX,
  EMOTE_TOUCH_CANCEL_PX,
  resolveEmoteKind,
} from '../../src/three/hud/emotewheel.js';
import {
  HuntSim,
  PLAYER_RADIUS,
  HUNT_PERKS,
  HUNT_PERK_IDS,
  comboMult,
  comboTier,
  comboLabel,
} from '../../src/three/hunt/sim.js';
import { TeamRoom } from '../rooms/TeamRoom.js';
import { ArenaRoom } from '../rooms/ArenaRoom.js';
import {
  ARENA_POWERUPS,
  COMBO_TIMEOUT_MS,
  STREAK_TIERS,
  parseArenaPickupKind,
  rollArenaPickupKind,
} from '../game/rules.js';
import { OfflineSim } from '../../src/entities/moba/OfflineSim.js';
import { makeWorld } from '../../src/entities/moba/world.js';
import { STORY_BUGS } from '../../src/story2/bugs.js';
import { STORY_FLOORS, nextStoryFloor, nextStoryFloorAfter } from '../../src/story2/catalog.js';
import { StorySim } from '../../src/story2/StorySim.js';
import F1 from '../../src/story2/floors/f1.js';
import F2 from '../../src/story2/floors/f2.js';
import F3 from '../../src/story2/floors/f3.js';
import F4 from '../../src/story2/floors/f4.js';
import F5 from '../../src/story2/floors/f5.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

// In-memory localStorage stub installed before importing client modules that touch storage.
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
  hasSkillIcon,
  getSkillSvg,
  skillIconHtml,
} = await import('../../src/three/hud/skill-icons.js');
const skillIcons2d = await import('../../src/ui/moba/skillIcons2d.js');
const { SaveManager, DEFAULT_KEYBINDS } = await import('../../src/core/SaveManager.js');
const { HUD_ICONS } = await import('../../src/three/hud/shop.js');
const { AudioManager } = await import('../../src/core/AudioManager.js');
const { t, setLang, registerLocale } = await import('../../src/core/I18n.js');

const SLOTS = ['q', 'w', 'e', 'r'];
const EMOJI_RE = /\p{Extended_Pictographic}/u;

const REAL_DATE_NOW = Date.now;
let fakeNow = 1_760_500_000_000;
Date.now = () => fakeNow;
const advance = (ms) => { fakeNow += ms; return fakeNow; };

const origLog = console.log;
console.log = (...args) => {
  if (typeof args[0] === 'string' && args[0].startsWith('[TeamRoom]')) return;
  origLog(...args);
};

function makeSeededRng(seed = 424242) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeHeadlessRoom(options = {}) {
  const room = new TeamRoom();
  const broadcasts = [];
  room.roomId = `content_${Math.floor(Math.random() * 1e6)}`;
  room.clients = [];
  room.broadcast = (type, payload) => broadcasts.push({ ts: fakeNow, type, payload });
  room.setSimulationInterval = () => {};
  room.lock = async () => {};
  room.unlock = async () => {};
  room.disconnect = async () => {};
  room.setMetadata = async () => {};
  room.onMessage = () => () => {};
  room.allowReconnection = () => ({ then() { return this; }, catch() { return this; }, reject() {} });
  room.onCreate(options);

  function addClient(sessionId, joinOpts = {}) {
    const auth = room.onAuth(null, joinOpts);
    if (auth === false) return { allowed: false, client: null };
    const sent = [];
    const client = {
      sessionId,
      auth,
      userData: {},
      view: null,
      sent,
      send(type, payload) { sent.push({ ts: fakeNow, type, payload }); },
    };
    room.clients.push(client);
    room.onJoin(client, joinOpts);
    return { allowed: true, client };
  }

  function startPlaying(now = fakeNow) {
    if (room.state.phase === 'room' || room.state.phase === 'lobby') room._startSelect(now);
    if (room.state.phase === 'select') room._startLoading(now);
    if (room.state.phase === 'loading') room._startPlaying();
    room.bots.paused = true;
  }

  return { room, broadcasts, addClient, startPlaying };
}

function makeOfflineSim(opts = {}) {
  const emitted = [];
  const sim = new OfflineSim({
    champ: opts.champ || 'dev',
    name: opts.name || 'Tester',
    enemies: opts.enemies || null,
    emit: (type, payload) => emitted.push({ ts: fakeNow, type, payload }),
    lobbyMs: 0,
    sandbox: !!opts.sandbox,
    botLevel: opts.botLevel || 'standard',
  });
  sim.receive('startNow');
  assert.equal(sim.state.phase, 'playing', 'OfflineSim enters playing phase');
  return { sim, emitted };
}

try {
  // =========================================================================
  // 1. Stance-Variant Skill Icons (18/18) + Global 238-SVG Integrity
  // =========================================================================
  {
    const expectedEntries = [];
    const perChamp = {};
    for (const champId of CHAMPION_IDS) {
      const def = CHAMPIONS[champId];
      for (const slot of SLOTS) {
        const sk = def?.skills?.[slot];
        if (!sk?.stances || typeof sk.stances !== 'object') continue;
        for (const stance of Object.keys(sk.stances)) {
          expectedEntries.push({ champId, slot, stance, key: `${champId}.${slot}.${stance}` });
          perChamp[champId] = (perChamp[champId] || 0) + 1;
        }
      }
    }

    assert.equal(expectedEntries.length, 18, `expected 18 stance variants in CHAMPIONS, got ${expectedEntries.length}`);
    assert.deepEqual(perChamp, { cleaner: 3, dev: 6, ledger: 3, arch: 4, cloudy: 2 }, 'exact per-champion stance icon counts');
    assert.equal(Object.keys(SKILL_STANCE_ICONS).length, 18, 'SKILL_STANCE_ICONS must contain exactly 18 entries');

    for (const { champId, slot, stance, key } of expectedEntries) {
      const svg = SKILL_STANCE_ICONS[key];
      assert.equal(typeof svg, 'string', `SKILL_STANCE_ICONS missing ${key}`);
      assert.notEqual(svg, SKILL_ICONS[`${champId}.${slot}`], `stance icon ${key} must differ from base ${champId}.${slot}`);
      assert.equal(hasSkillIcon(champId, slot, stance), true, `hasSkillIcon(${champId}, ${slot}, ${stance})`);
      assert.equal(getSkillSvg(champId, slot, stance), svg, `getSkillSvg(${champId}, ${slot}, ${stance})`);
      assert.ok(svg.includes('viewBox="0 0 48 48"'), `${key}: expected viewBox="0 0 48 48"`);
      assert.equal(/<filter\b/i.test(svg), false, `${key}: must not use <filter>`);
      assert.equal(EMOJI_RE.test(svg), false, `${key}: must not contain raw emoji`);

      const prefix = `bsks-${champId}-${slot}-${stance}-`;
      const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
      assert.ok(ids.length > 0, `${key}: expected painted <defs> IDs with prefix ${prefix}`);
      for (const id of ids) {
        assert.ok(id.startsWith(prefix), `${key}: ID "${id}" must start with "${prefix}"`);
      }

      const html = skillIconHtml(champId, slot, CHAMPIONS[champId].skills[slot], 36, stance);
      assert.ok(html.includes('bsi-skill') && html.includes('width="36"') && html.includes(prefix), `skillIconHtml(${key}) renders stance SVG`);

      // 2D texture bridge key check
      assert.equal(
        skillIcons2d.skillTexKey(champId, slot, stance),
        `bs_sk_${champId}_${slot}_${stance}`,
        `skillTexKey(${champId}, ${slot}, ${stance}) resolves stance texture key`,
      );
    }

    // stack has affectsSkills: false -> stance keys cleanly fall back to base icon
    assert.equal(getSkillSvg('stack', 'w', 'allies'), SKILL_ICONS['stack.w'], 'stack.w.allies falls back to base stack.w');
    assert.equal(skillIcons2d.skillTexKey('stack', 'w', 'allies'), 'bs_sk_stack_w', '2D stack.w.allies falls back to bs_sk_stack_w');
    assert.equal(skillIcons2d.skillTexKey('stack', 'w', 'open'), 'bs_sk_stack_w', '2D stack.w.open falls back to bs_sk_stack_w');

    // Global 238-SVG ID uniqueness & zero broken url(#...) across all catalogs
    const catalog = [
      ...Object.entries(SKILL_ICONS).map(([k, s]) => [`skill:${k}`, s]),
      ...Object.entries(SKILL_STANCE_ICONS).map(([k, s]) => [`stance:${k}`, s]),
      ...Object.entries(AUGMENT_ICONS).map(([k, s]) => [`augment:${k}`, s]),
      ...Object.entries(SPELL_ICONS_FULL).map(([k, s]) => [`spell:${k}`, s]),
      ...Object.entries(ITEM_ICONS_A).map(([k, s]) => [`itemA:${k}`, s]),
      ...Object.entries(ITEM_ICONS_B).map(([k, s]) => [`itemB:${k}`, s]),
      ['fallback:augment', AUGMENT_FALLBACK_SVG],
      ['fallback:spell', SPELL_FALLBACK_SVG],
      ['fallback:item', ITEM_FALLBACK_SVG],
    ];
    assert.equal(catalog.length, 238, `expected 238 total catalog SVGs, got ${catalog.length}`);

    const seenIds = new Map();
    for (const [label, svg] of catalog) {
      assert.equal(EMOJI_RE.test(svg), false, `${label}: zero raw emojis`);
      assert.equal(/<filter\b/i.test(svg), false, `${label}: zero <filter>`);
      const localIds = new Set();
      for (const m of svg.matchAll(/\bid="([^"]+)"/g)) {
        const id = m[1];
        assert.ok(!seenIds.has(id), `duplicate SVG ID "${id}" in ${label} and ${seenIds.get(id)}`);
        seenIds.set(id, label);
        localIds.add(id);
      }
      for (const m of svg.matchAll(/url\(#([^)]+)\)/g)) {
        assert.ok(localIds.has(m[1]), `${label}: broken url(#${m[1]}) reference`);
      }
    }
  }

  // =========================================================================
  // 2. Custom Saved Item Sets + SaveManager + HUD_ICONS Carry-Forward
  // =========================================================================
  {
    assert.equal(MAX_ITEM_SET_SLOTS, 6, 'MAX_ITEM_SET_SLOTS === 6');
    assert.equal(DEFAULT_KEYBINDS.emote, 'KeyT', 'DEFAULT_KEYBINDS.emote defaults to KeyT');
    assert.equal(typeof HUD_ICONS.inhibitor, 'string', 'HUD_ICONS.inhibitor exists for Spec C');
    assert.equal(EMOJI_RE.test(HUD_ICONS.inhibitor), false, 'HUD_ICONS.inhibitor has zero emojis');

    // sanitizeItemSet: rejects consumables, unknown, dupes, 2nd boots, 2nd active, >6 truncation
    const dirty = [
      'coffee',          // consumable -> rejected
      'not_an_item',     // unknown -> rejected
      'jetpack',         // boots #1 -> kept
      'slippers',        // boots #2 -> rejected
      'freeze_frame',    // active #1 -> kept
      'git_revert',      // active #2 -> rejected
      'rgb_keyboard',    // kept
      'rgb_keyboard',    // dupe -> rejected
      'ultrawide',       // kept
      'crit_compiler',   // kept
      'grievous_linter', // kept (slot 6)
      'rubber_duck',     // slot 7 -> truncated
    ];
    const clean = sanitizeItemSet(dirty);
    assert.deepEqual(
      clean,
      ['jetpack', 'freeze_frame', 'rgb_keyboard', 'ultrawide', 'crit_compiler', 'grievous_linter'],
      'sanitizeItemSet enforces all uniqueness/boots/active/consumable/6-slot constraints',
    );

    // SaveManager persistence, reorder, listener, reset, resolveBuildOrder
    _memStore.clear();
    SaveManager.resetItemSet('dev');
    assert.equal(SaveManager.getItemSet('dev'), null, 'dev has no custom set initially');
    assert.deepEqual(
      resolveBuildOrder(CHAMPIONS.dev.build, SaveManager.getItemSet('dev')),
      CHAMPIONS.dev.build,
      'resolveBuildOrder falls back to CHAMPIONS.dev.build when unset',
    );

    const events = [];
    const unsub = SaveManager.onItemSetChange((cid, ids) => events.push({ cid, ids }));
    const saved = SaveManager.setItemSet('dev', ['ultrawide', 'jetpack', 'coffee', 'freeze_frame', 'git_revert']);
    assert.deepEqual(saved, ['ultrawide', 'jetpack', 'freeze_frame'], 'SaveManager.setItemSet sanitizes and persists');
    assert.deepEqual(SaveManager.getItemSet('dev'), ['ultrawide', 'jetpack', 'freeze_frame'], 'SaveManager.getItemSet returns persisted build');
    assert.deepEqual(resolveBuildOrder(CHAMPIONS.dev.build, SaveManager.getItemSet('dev')), ['ultrawide', 'jetpack', 'freeze_frame'], 'resolveBuildOrder returns custom set');

    // Reorder persistence
    SaveManager.setItemSet('dev', ['jetpack', 'ultrawide', 'freeze_frame']);
    assert.deepEqual(SaveManager.getItemSet('dev'), ['jetpack', 'ultrawide', 'freeze_frame'], 'reorder persists cleanly');

    // Reset reverts to champion default
    SaveManager.resetItemSet('dev');
    assert.equal(SaveManager.getItemSet('dev'), null, 'resetItemSet clears custom build');
    assert.deepEqual(resolveBuildOrder(CHAMPIONS.dev.build, SaveManager.getItemSet('dev')), CHAMPIONS.dev.build, 'resolveBuildOrder reverts to default after reset');
    assert.equal(events.length, 3, 'onItemSetChange fires on set, reorder, and reset');
    assert.equal(events[2].cid, 'dev');
    assert.equal(events[2].ids, null);
    unsub();
  }

  // =========================================================================
  // 3. 5-Sticker Office Emote Wheel & TeamRoom / OfflineSim Parity
  // =========================================================================
  {
    assert.deepEqual(EMOTE_KINDS, ['mastery', 'lgtm', 'shipit', 'coffee', 'hotfix'], 'EMOTE_KINDS matches exact 5 office kinds');
    for (const k of EMOTE_KINDS) {
      const m = EMOTE_META[k];
      assert.ok(m && m.label && m.color, `EMOTE_META.${k} has label and color`);
      assert.equal(EMOJI_RE.test(m.label), false, `EMOTE_META.${k}.label has zero emojis`);
    }

    assert.equal(EMOTE_WHEEL_SIZE, 204, 'EMOTE_WHEEL_SIZE === 204');
    assert.equal(EMOTE_WHEEL_DEADZONE_PX, 28, 'EMOTE_WHEEL_DEADZONE_PX === 28');
    assert.equal(EMOTE_TOUCH_CANCEL_PX, 128, 'EMOTE_TOUCH_CANCEL_PX === 128');

    // resolveEmoteKind direction mapping
    assert.equal(resolveEmoteKind(0, 0), 'mastery', 'center deadzone -> mastery');
    assert.equal(resolveEmoteKind(10, -15), 'mastery', 'within deadzone -> mastery');
    assert.equal(resolveEmoteKind(0, -64), 'lgtm', 'North -> lgtm');
    assert.equal(resolveEmoteKind(68, 0), 'shipit', 'East -> shipit');
    assert.equal(resolveEmoteKind(0, 68), 'coffee', 'South -> coffee');
    assert.equal(resolveEmoteKind(-68, 0), 'hotfix', 'West -> hotfix');
    assert.equal(resolveEmoteKind(0, -140, { allowCancel: true }), 'cancel', 'touch cancel ring -> cancel');
    assert.equal(resolveEmoteKind(0, -140, { allowCancel: false }), 'lgtm', 'desktop beyond 128px still selects direction');

    // AudioManager.officeEmote headless safety for all 5 kinds
    assert.equal(typeof AudioManager.officeEmote, 'function', 'AudioManager.officeEmote is defined');
    for (const k of EMOTE_KINDS) {
      assert.doesNotThrow(() => AudioManager.officeEmote(k, 5, { dist: 0 }), `AudioManager.officeEmote(${k}) safe headless`);
    }

    // TeamRoom 5-kind parity, cooldown, invalid/dead/spectator rejection, and bush FoW isolation
    const { room, addClient, startPlaying } = makeHeadlessRoom({ custom: true });
    const { client: cBlue1 } = addClient('b1', { name: 'BlueOne', champ: 'dev' });
    const { client: cBlue2 } = addClient('b2', { name: 'BlueTwo', champ: 'pixel' });
    const { client: cRed1 } = addClient('r1', { name: 'RedOne', champ: 'ops' });
    const { client: cSpec } = addClient('sp1', { name: 'Watcher', spectate: true });
    assert.equal(room._doSide(cRed1, { team: 'red' }), true, 'move r1 to red team in custom room');
    startPlaying(fakeNow);

    const blue1 = room.champs.get('b1');
    const blue2 = room.champs.get('b2');
    const red1 = room.champs.get('r1');
    assert.ok(blue1 && blue2 && red1, 'blue1, blue2, and red1 human champions exist');
    assert.equal(blue1.team, 'blue', 'b1 on blue team');
    assert.equal(blue2.team, 'blue', 'b2 on blue team');
    assert.equal(red1.team, 'red', 'r1 on red team');

    // Place both in open lane sight near mid
    blue1.x = 2400; blue1.y = 2400;
    red1.x = 2520; red1.y = 2400;
    room._updateBushes();

    // Test all 5 kinds across TeamRoom & OfflineSim
    const { sim, emitted } = makeOfflineSim({ champ: 'dev' });
    for (const kind of EMOTE_KINDS) {
      advance(EMOTE_COOLDOWN_MS + 100);
      cBlue1.sent.length = 0;
      cBlue2.sent.length = 0;
      cRed1.sent.length = 0;
      cSpec.sent.length = 0;

      const okSrv = room._doEmote('b1', { kind, level: 5 });
      assert.equal(okSrv, true, `TeamRoom accepts emote kind "${kind}"`);
      const srvMsg = cBlue1.sent.find((m) => m.type === 'emote')?.payload;
      assert.equal(srvMsg?.kind, kind, `TeamRoom echoes kind "${kind}"`);
      assert.equal(srvMsg?.level, 5, `TeamRoom echoes level 5 for "${kind}"`);
      assert.ok(cBlue2.sent.some((m) => m.type === 'emote' && m.payload?.kind === kind), `ally receives "${kind}"`);
      assert.ok(cRed1.sent.some((m) => m.type === 'emote' && m.payload?.kind === kind), `visible enemy receives "${kind}"`);
      assert.ok(cSpec.sent.some((m) => m.type === 'emote' && m.payload?.kind === kind), `spectator receives "${kind}"`);

      emitted.length = 0;
      sim.t = fakeNow;
      sim.receive('emote', { kind, level: 5 });
      const offMsg = emitted.find((e) => e.type === 'emote')?.payload;
      assert.equal(offMsg?.kind, kind, `OfflineSim echoes kind "${kind}"`);
      assert.equal(offMsg?.tier, srvMsg.tier, `OfflineSim & TeamRoom tier parity for "${kind}"`);
    }

    // Rate-limit rejection within EMOTE_COOLDOWN_MS
    cBlue1.sent.length = 0;
    assert.equal(room._doEmote('b1', { kind: 'lgtm', level: 5 }), false, 'TeamRoom rejects emote during cooldown');
    assert.equal(cBlue1.sent.find((m) => m.type === 'emote')?.payload?.reason, 'cooldown', 'TeamRoom sends cooldown denial');

    // Invalid kind, spectator, and dead rejection
    advance(EMOTE_COOLDOWN_MS + 100);
    assert.equal(room._doEmote('b1', { kind: 'invalid_sticker', level: 5 }), false, 'TeamRoom rejects unknown emote kind');
    assert.equal(room._doEmote('sp1', { kind: 'lgtm', level: 5 }), false, 'TeamRoom rejects spectator emote');
    blue1.dead = true;
    assert.equal(room._doEmote('b1', { kind: 'lgtm', level: 5 }), false, 'TeamRoom rejects dead champion emote');
    blue1.dead = false;

    // OfflineSim rejects unknown kind
    emitted.length = 0;
    advance(EMOTE_COOLDOWN_MS + 100);
    sim.t = fakeNow;
    sim.receive('emote', { kind: 'invalid_sticker', level: 5 });
    assert.equal(emitted.some((e) => e.type === 'emote'), false, 'OfflineSim ignores unknown emote kind');

    // Fog-of-War bush isolation: blue1 hides in a bush far from all red units/structs
    const bush = BUSHES[0];
    const bx = bush.kind === 'circle' ? bush.x : (bush.x1 + bush.x2) / 2;
    const by = bush.kind === 'circle' ? bush.y : (bush.y1 + bush.y2) / 2;
    blue1.x = bx; blue1.y = by;
    // Move all red champions and units far away so red has zero sight into the bush
    for (const c of room.champs.values()) {
      if (c.team === 'red') { c.x = 4600; c.y = 400; }
    }
    for (const u of room.units.values()) {
      if (u.team === 'red') { u.x = 4600; u.y = 400; }
    }
    room._updateBushes();
    assert.equal(room.canSee('red', blue1, fakeNow), false, 'blue1 inside bush is hidden from red team');

    advance(EMOTE_COOLDOWN_MS + 100);
    cBlue2.sent.length = 0;
    cRed1.sent.length = 0;
    assert.equal(room._doEmote('b1', { kind: 'coffee', level: 3 }), true, 'bush emote accepted');
    assert.ok(cBlue2.sent.some((m) => m.type === 'emote' && m.payload?.kind === 'coffee'), 'ally sees bush emote');
    assert.equal(cRed1.sent.some((m) => m.type === 'emote'), false, 'enemy in FoW does NOT receive bush emote');
  }

  // =========================================================================
  // 4. 3D Story Mode 2.0 Multi-Phase Bosses & Zero-Emoji Hygiene
  // =========================================================================
  {
    // Verify 7 boss definitions (6 two-phase + finale 3-phase boss_deadline_prime) & 5/5 ready Story floors
    for (const kind of ['boss_pm', 'boss_legacy', 'boss_deadline', 'boss_architect', 'boss_ci', 'boss_zero_day']) {
      const def = STORY_BUGS[kind];
      assert.ok(def && def.boss === true, `STORY_BUGS.${kind} has boss: true`);
      assert.equal(def.phase2Pct, 0.5, `STORY_BUGS.${kind}.phase2Pct === 0.5`);
      assert.ok(def.phase2Label && def.phase2Color, `STORY_BUGS.${kind} defines phase2Label and phase2Color`);
    }
    const dpDef = STORY_BUGS.boss_deadline_prime;
    assert.ok(dpDef && dpDef.boss === true, 'STORY_BUGS.boss_deadline_prime has boss: true');
    assert.equal(dpDef.phase2Pct, 0.65, 'boss_deadline_prime phase2Pct === 0.65');
    assert.equal(dpDef.phase3Pct, 0.30, 'boss_deadline_prime phase3Pct === 0.30');
    assert.equal(dpDef.phase2Label, 'ZERO-HOUR MERGE');
    assert.equal(dpDef.phase3Label, 'PROD MELTDOWN');
    assert.ok(STORY_BUGS.bug_memory && STORY_BUGS.bug_heisen, 'STORY_BUGS defines bug_memory and bug_heisen');
    assert.equal(STORY_FLOORS.length, 5, 'STORY_FLOORS contains all 5 campaign floors');
    assert.ok(STORY_FLOORS.every((f) => f.ready === true), 'All 5/5 Story floors are ready (zero Coming soon left)');
    assert.equal(STORY_FLOORS.find((f) => f.id === 'f5')?.finale, true, 'catalog marks f5 as finale');
    assert.equal(nextStoryFloorAfter('f1'), 'f2', 'nextStoryFloorAfter(f1) === f2');
    assert.equal(nextStoryFloorAfter('f2'), 'f3', 'nextStoryFloorAfter(f2) === f3');
    assert.equal(nextStoryFloorAfter('f3'), 'f4', 'nextStoryFloorAfter(f3) === f4');
    assert.equal(nextStoryFloorAfter('f4'), 'f5', 'nextStoryFloorAfter(f4) === f5');
    assert.equal(nextStoryFloorAfter('f5'), null, 'nextStoryFloorAfter(f5) === null');
    assert.equal(nextStoryFloor({ f1: { clears: 1 } }).id, 'f2', 'nextStoryFloor advances to f2 after clearing f1');
    assert.equal(nextStoryFloor({ f1: { clears: 1 }, f2: { clears: 1 } }).id, 'f3', 'nextStoryFloor advances to f3 after clearing f2');
    assert.equal(nextStoryFloor({ f1: { clears: 1 }, f2: { clears: 1 }, f3: { clears: 1 } }).id, 'f4', 'nextStoryFloor advances to f4 after clearing f3');
    assert.equal(nextStoryFloor({ f1: { clears: 1 }, f2: { clears: 1 }, f3: { clears: 1 }, f4: { clears: 1 } }).id, 'f5', 'nextStoryFloor advances to f5 after clearing f4');
    assert.equal(F1.nests?.[0]?.spawnsBoss?.kind, 'boss_legacy', 'F1 server nest spawns boss_legacy');
    assert.equal(F1.nests?.[0]?.spawnsBoss?.drops?.key, 'blue', 'F1 boss_legacy drops blue keycard');
    assert.ok(F1.bosses?.some((b) => b.kind === 'boss_pm' && b.room === 'office'), 'F1 defines boss_pm in office');
    assert.ok(F1.bosses?.some((b) => b.kind === 'boss_deadline' && b.room === 'records'), 'F1 defines boss_deadline in records');

    // Instantiate headless StorySim on F1 and verify boss lifecycle
    const storyEvents = [];
    const world = makeWorld({
      id: F1.id, w: F1.w, h: F1.h, bushes: F1.bushes, doors: F1.doors || [],
      fountain: { blue: F1.breakRoom },
      walls: F1.walls.map((w, i) => ({ ...w, id: w.id || `${F1.id}_w${i}` })),
    });
    const storySim = new StorySim({
      floor: F1,
      world,
      champ: 'dev',
      name: 'Intern',
      emit: (type, m) => storyEvents.push({ type, m }),
    });
    storySim.receive('hello');
    storySim.update(50);

    const me = storySim.state.champions.get(storySim.localId);
    const pmBoss = [...storySim.state.units.values()].find((u) => u.alive && u.kind === 'boss_pm');
    assert.ok(pmBoss, 'StorySim spawns boss_pm on Floor 1 start');

    // Position player within aggro range of boss_pm and tick until bossTelegraph -> bossSlam
    me.x = pmBoss.x; me.y = pmBoss.y + 180;
    me.hp = 9999; me.maxHp = 9999;
    let sawTelegraph = false, sawSlam = false;
    for (let i = 0; i < 140; i++) {
      advance(50);
      storySim.update(50);
      if (storyEvents.some((e) => e.type === 'story' && e.m?.k === 'bossTelegraph' && e.m?.kind === 'boss_pm')) sawTelegraph = true;
      if (storyEvents.some((e) => e.type === 'story' && e.m?.k === 'bossSlam' && e.m?.kind === 'boss_pm')) { sawSlam = true; break; }
    }
    assert.equal(sawTelegraph, true, 'boss_pm emits story bossTelegraph when engaged');
    assert.equal(sawSlam, true, 'boss_pm emits story bossSlam after telegraph delay');

    // Drop HP below 50% -> assert bossPhase (phase: 2)
    pmBoss.hp = Math.floor(pmBoss.maxHp * 0.42);
    advance(50);
    storySim.update(50);
    const p2Evt = storyEvents.find((e) => e.type === 'story' && e.m?.k === 'bossPhase' && e.m?.kind === 'boss_pm');
    assert.ok(p2Evt && p2Evt.m.phase === 2, 'boss_pm emits bossPhase phase: 2 below 50% HP');

    // Kill boss_pm -> assert bossDown
    storySim._kill(pmBoss, me);
    assert.ok(
      storyEvents.some((e) => e.type === 'story' && e.m?.k === 'bossDown' && e.m?.kind === 'boss_pm'),
      'killing boss_pm emits bossDown',
    );

    // Destroy Server Room nest -> boss_legacy spawns -> kill boss_legacy -> blue keycard drops
    const nest = [...storySim.state.units.values()].find((u) => u.alive && u.kind === 'nest');
    assert.ok(nest, 'Server Room bug nest exists');
    storySim._kill(nest, me);
    const legacyBoss = [...storySim.state.units.values()].find((u) => u.alive && u.kind === 'boss_legacy');
    assert.ok(legacyBoss, 'destroying n_server spawns boss_legacy');
    storySim._kill(legacyBoss, me);
    assert.ok(
      storyEvents.some((e) => e.type === 'story' && e.m?.k === 'bossDown' && e.m?.kind === 'boss_legacy'),
      'killing boss_legacy emits bossDown',
    );
    assert.ok(
      storySim.story.pickups.some((p) => !p.taken && p.kind === 'keycard' && p.key === 'blue'),
      'boss_legacy drops the blue keycard pickup',
    );

    // Floor 2 (f2): carryOver stats/items, QA Lab Red Keycard drop, War Room guardRoom, boss_architect P1/P2 & cleared floorId
    const f2Events = [];
    const f2World = makeWorld({
      id: F2.id, w: F2.w, h: F2.h, bushes: F2.bushes, doors: F2.doors || [],
      fountain: { blue: F2.breakRoom },
      walls: F2.walls.map((w, i) => ({ ...w, id: w.id || `${F2.id}_w${i}` })),
    });
    const f2Sim = new StorySim({
      floor: F2,
      world: f2World,
      champ: 'dev',
      name: 'Intern',
      carryOver: { level: 6, gold: 1850, items: ['rgb_keyboard', 'chair', 'coffee', 'invalid_item'] },
      emit: (type, m) => f2Events.push({ type, m }),
    });
    f2Sim.receive('hello');
    f2Sim.update(50);

    const me2 = f2Sim.state.champions.get(f2Sim.localId);
    assert.equal(me2.level, 6, 'F2 StorySim honors carryOver level');
    assert.equal(me2.gold, 1850, 'F2 StorySim honors carryOver gold');
    assert.equal(me2.skillPoints, 3, 'F2 StorySim grants carried-over skill points above base Lv3');
    assert.equal(me2.items[0], 'rgb_keyboard', 'F2 StorySim carries valid core item');
    assert.equal(me2.items[1], 'chair', 'F2 StorySim carries second valid item');
    assert.equal(me2.items[2], '', 'F2 StorySim ignores consumables & invalid item ids in carryOver');

    // QA Lab nest -> drops red keycard -> unlocks d_warroom with red banner
    const qaNest = [...f2Sim.state.units.values()].find((u) => u.alive && u.kind === 'nest' && u._room === 'qalab');
    assert.ok(qaNest, 'F2 QA Lab nest exists');
    f2Sim._kill(qaNest, me2);
    const redKey = f2Sim.story.pickups.find((p) => !p.taken && p.kind === 'keycard' && p.key === 'red');
    assert.ok(redKey, 'Destroying QA Lab nest drops red keycard');
    me2.x = redKey.x; me2.y = redKey.y;
    advance(50); f2Sim.update(50);
    assert.equal(f2Sim.story.keys.has('red'), true, 'Player picks up red keycard');
    assert.ok(
      f2Events.some((e) => e.type === 'announce' && e.m?.title === 'RED KEYCARD' && e.m?.color === '#ff5e5e'),
      'Red keycard pickup emits crimson announce banner',
    );
    const warDoor = f2Sim.story.doors.find((d) => d.id === 'd_warroom');
    assert.equal(warDoor.state, 'locked', 'd_warroom starts locked');
    me2.x = (warDoor.x1 + warDoor.x2) / 2; me2.y = warDoor.y1 + 120;
    advance(50); f2Sim.update(50);
    assert.equal(warDoor.state, 'open', 'Red keycard opens d_warroom');

    // Exit guarded by boss_architect in warroom
    const archBoss = [...f2Sim.state.units.values()].find((u) => u.alive && u.kind === 'boss_architect' && u._room === 'warroom');
    assert.ok(archBoss, 'F2 spawns boss_architect in warroom');
    me2.x = F2.exit.x; me2.y = F2.exit.y;
    advance(50); f2Sim.update(50);
    assert.equal(f2Sim.story.cleared, false, 'Exit stays guarded while boss_architect lives in warroom');

    // Engage boss_architect -> P1 DEPENDENCY GRAPH -> P2 DISTRIBUTED OVERDRIVE + CIRCULAR IMPORT + adds
    me2.x = archBoss.x; me2.y = archBoss.y + 190;
    me2.hp = 9999; me2.maxHp = 9999;
    let sawArchGraph = false, sawArchSlam = false;
    for (let i = 0; i < 140; i++) {
      advance(50);
      f2Sim.update(50);
      if (f2Events.some((e) => e.type === 'story' && e.m?.k === 'bossTelegraph' && e.m?.kind === 'boss_architect' && e.m?.ability === 'DEPENDENCY GRAPH')) sawArchGraph = true;
      if (f2Events.some((e) => e.type === 'story' && e.m?.k === 'bossSlam' && e.m?.kind === 'boss_architect')) { sawArchSlam = true; break; }
    }
    assert.equal(sawArchGraph, true, 'boss_architect casts DEPENDENCY GRAPH telegraph');
    assert.equal(sawArchSlam, true, 'boss_architect detonates DEPENDENCY GRAPH bossSlam');

    archBoss.hp = Math.floor(archBoss.maxHp * 0.4);
    let sawArchP2 = false, sawArchCircular = false;
    for (let i = 0; i < 200; i++) {
      advance(50);
      f2Sim.update(50);
      if (f2Events.some((e) => e.type === 'story' && e.m?.k === 'bossPhase' && e.m?.kind === 'boss_architect' && e.m?.phase === 2)) sawArchP2 = true;
      if (f2Events.some((e) => e.type === 'story' && e.m?.k === 'bossTelegraph' && e.m?.kind === 'boss_architect' && e.m?.ability === 'CIRCULAR IMPORT')) sawArchCircular = true;
      if (sawArchP2 && sawArchCircular) break;
    }
    assert.equal(sawArchP2, true, 'boss_architect transitions to Phase 2 below 50% HP');
    assert.equal(sawArchCircular, true, 'boss_architect casts CIRCULAR IMPORT donut');
    assert.ok(
      [...f2Sim.state.units.values()].some((u) => u.alive && u.kind === 'bug_heisen' && u._from === archBoss.id),
      'boss_architect CIRCULAR IMPORT spawns bug_heisen microservice adds',
    );

    // Kill boss_architect -> clear Floor 2 -> assert cleared event includes floorId: 'f2' & carryOver
    f2Sim._kill(archBoss, me2);
    assert.ok(f2Events.some((e) => e.type === 'story' && e.m?.k === 'bossDown' && e.m?.kind === 'boss_architect'), 'killing boss_architect emits bossDown');
    me2.x = F2.exit.x; me2.y = F2.exit.y;
    advance(50); f2Sim.update(50);
    assert.equal(f2Sim.story.cleared, true, 'F2 clears once boss_architect is defeated and player reaches exit');
    const f2Cleared = f2Events.find((e) => e.type === 'story' && e.m?.k === 'cleared');
    assert.ok(f2Cleared && f2Cleared.m.floorId === 'f2' && f2Cleared.m.carryOver?.level === 6, 'F2 cleared event emits floorId and carryOver');

    // Floor 3 (f3): f2 -> f3 carryOver, Staging Sandbox Gold Keycard drop, Pipeline Deck guardRoom, boss_ci P1/P2 & cleared floorId
    const f3Events = [];
    const f3World = makeWorld({
      id: F3.id, w: F3.w, h: F3.h, bushes: F3.bushes, doors: F3.doors || [],
      fountain: { blue: F3.breakRoom },
      walls: F3.walls.map((w, i) => ({ ...w, id: w.id || `${F3.id}_w${i}` })),
    });
    const f3Sim = new StorySim({
      floor: F3,
      world: f3World,
      champ: 'dev',
      name: 'Intern',
      carryOver: { level: 8, gold: 2400, items: ['rgb_keyboard', 'standing_desk'] },
      emit: (type, m) => f3Events.push({ type, m }),
    });
    f3Sim.receive('hello');
    f3Sim.update(50);

    const me3 = f3Sim.state.champions.get(f3Sim.localId);
    assert.equal(me3.level, 8, 'F3 StorySim honors carryOver level above startLevel');
    assert.equal(me3.gold, 2400, 'F3 StorySim honors carryOver gold above startGold');
    assert.equal(me3.items[0], 'rgb_keyboard', 'F3 StorySim carries first core item');
    assert.equal(me3.items[1], 'standing_desk', 'F3 StorySim carries second core item');

    // Staging Sandbox nest -> drops gold keycard -> unlocks d_pipeline with gold announce banner
    const stgNest = [...f3Sim.state.units.values()].find((u) => u.alive && u.kind === 'nest' && u._room === 'staging');
    assert.ok(stgNest, 'F3 Staging Sandbox nest exists');
    f3Sim._kill(stgNest, me3);
    const goldKey = f3Sim.story.pickups.find((p) => !p.taken && p.kind === 'keycard' && p.key === 'gold');
    assert.ok(goldKey, 'Destroying Staging Sandbox nest drops gold keycard');
    me3.x = goldKey.x; me3.y = goldKey.y;
    advance(50); f3Sim.update(50);
    assert.equal(f3Sim.story.keys.has('gold'), true, 'Player picks up gold keycard');
    assert.ok(
      f3Events.some((e) => e.type === 'announce' && e.m?.title === 'GOLD KEYCARD' && e.m?.color === '#ffd23f'),
      'Gold keycard pickup emits golden announce banner',
    );
    const pipeDoor = f3Sim.story.doors.find((d) => d.id === 'd_pipeline');
    assert.equal(pipeDoor.state, 'locked', 'd_pipeline starts locked');
    me3.x = (pipeDoor.x1 + pipeDoor.x2) / 2; me3.y = pipeDoor.y1 + 120;
    advance(50); f3Sim.update(50);
    assert.equal(pipeDoor.state, 'open', 'Gold keycard opens d_pipeline');

    // Exit guarded by boss_ci in pipeline
    const ciBoss = [...f3Sim.state.units.values()].find((u) => u.alive && u.kind === 'boss_ci' && u._room === 'pipeline');
    assert.ok(ciBoss, 'F3 spawns boss_ci in pipeline');
    me3.x = F3.exit.x; me3.y = F3.exit.y;
    advance(50); f3Sim.update(50);
    assert.equal(f3Sim.story.cleared, false, 'Exit stays guarded while boss_ci lives in pipeline');

    // Engage boss_ci -> P1 BUILD FAILURE -> P2 DEPLOY ROLLBACK + bug_race / bug_memory adds
    me3.x = ciBoss.x; me3.y = ciBoss.y + 190;
    me3.hp = 9999; me3.maxHp = 9999;
    let sawCiBuild = false, sawCiSlam = false;
    for (let i = 0; i < 140; i++) {
      advance(50);
      f3Sim.update(50);
      if (f3Events.some((e) => e.type === 'story' && e.m?.k === 'bossTelegraph' && e.m?.kind === 'boss_ci' && e.m?.ability === 'BUILD FAILURE')) sawCiBuild = true;
      if (f3Events.some((e) => e.type === 'story' && e.m?.k === 'bossSlam' && e.m?.kind === 'boss_ci')) { sawCiSlam = true; break; }
    }
    assert.equal(sawCiBuild, true, 'boss_ci casts BUILD FAILURE beam telegraph');
    assert.equal(sawCiSlam, true, 'boss_ci detonates BUILD FAILURE bossSlam');

    ciBoss.hp = Math.floor(ciBoss.maxHp * 0.4);
    let sawCiP2 = false, sawCiRollback = false;
    for (let i = 0; i < 200; i++) {
      advance(50);
      f3Sim.update(50);
      if (f3Events.some((e) => e.type === 'story' && e.m?.k === 'bossPhase' && e.m?.kind === 'boss_ci' && e.m?.phase === 2 && e.m?.label === 'DEPLOY ROLLBACK')) sawCiP2 = true;
      if (f3Events.some((e) => e.type === 'story' && e.m?.k === 'bossTelegraph' && e.m?.kind === 'boss_ci' && e.m?.ability === 'DEPLOY ROLLBACK')) sawCiRollback = true;
      if (sawCiP2 && sawCiRollback) break;
    }
    assert.equal(sawCiP2, true, 'boss_ci transitions to Phase 2 DEPLOY ROLLBACK below 50% HP');
    assert.equal(sawCiRollback, true, 'boss_ci casts DEPLOY ROLLBACK radial burst');
    assert.ok(
      [...f3Sim.state.units.values()].some((u) => u.alive && (u.kind === 'bug_race' || u.kind === 'bug_memory') && u._from === ciBoss.id),
      'boss_ci DEPLOY ROLLBACK spawns bug_race/bug_memory adds',
    );

    // Kill boss_ci -> clear Floor 3 -> assert cleared event includes floorId: 'f3' & carryOver
    f3Sim._kill(ciBoss, me3);
    assert.ok(f3Events.some((e) => e.type === 'story' && e.m?.k === 'bossDown' && e.m?.kind === 'boss_ci'), 'killing boss_ci emits bossDown');
    me3.x = F3.exit.x; me3.y = F3.exit.y;
    advance(50); f3Sim.update(50);
    assert.equal(f3Sim.story.cleared, true, 'F3 clears once boss_ci is defeated and player reaches exit');
    const f3Cleared = f3Events.find((e) => e.type === 'story' && e.m?.k === 'cleared');
    assert.ok(f3Cleared && f3Cleared.m.floorId === 'f3' && f3Cleared.m.carryOver?.level === 8, 'F3 cleared event emits floorId and carryOver');

    // Floor 4 (f4): f3 -> f4 carryOver, Quarantine Vault Purple Keycard drop, Audit Vault guardRoom, boss_zero_day P1/P2 & cleared floorId
    const f4Events = [];
    const f4World = makeWorld({
      id: F4.id, w: F4.w, h: F4.h, bushes: F4.bushes, doors: F4.doors || [],
      fountain: { blue: F4.breakRoom },
      walls: F4.walls.map((w, i) => ({ ...w, id: w.id || `${F4.id}_w${i}` })),
    });
    const f4Sim = new StorySim({
      floor: F4,
      world: f4World,
      champ: 'dev',
      name: 'Intern',
      carryOver: { level: 10, gold: 3100, items: ['rgb_keyboard', 'standing_desk', 'vpn_hoodie'] },
      emit: (type, m) => f4Events.push({ type, m }),
    });
    f4Sim.receive('hello');
    f4Sim.update(50);

    const me4 = f4Sim.state.champions.get(f4Sim.localId);
    assert.equal(me4.level, 10, 'F4 StorySim honors carryOver level above startLevel');
    assert.equal(me4.gold, 3100, 'F4 StorySim honors carryOver gold above startGold');
    assert.equal(me4.items[0], 'rgb_keyboard');
    assert.equal(me4.items[2], 'vpn_hoodie');

    const quarNest = [...f4Sim.state.units.values()].find((u) => u.alive && u.kind === 'nest' && u._room === 'quarantine');
    assert.ok(quarNest, 'F4 Quarantine Vault nest exists');
    f4Sim._kill(quarNest, me4);
    const purpleKey = f4Sim.story.pickups.find((p) => !p.taken && p.kind === 'keycard' && p.key === 'purple');
    assert.ok(purpleKey, 'Destroying Quarantine Vault nest drops purple keycard');
    me4.x = purpleKey.x; me4.y = purpleKey.y;
    advance(50); f4Sim.update(50);
    assert.equal(f4Sim.story.keys.has('purple'), true, 'Player picks up purple keycard');
    assert.ok(
      f4Events.some((e) => e.type === 'announce' && e.m?.title === 'PURPLE KEYCARD' && e.m?.color === '#c084fc'),
      'Purple keycard pickup emits violet announce banner',
    );
    const vaultDoor = f4Sim.story.doors.find((d) => d.id === 'd_auditvault');
    assert.equal(vaultDoor.state, 'locked', 'd_auditvault starts locked');
    me4.x = (vaultDoor.x1 + vaultDoor.x2) / 2; me4.y = vaultDoor.y1 + 120;
    advance(50); f4Sim.update(50);
    assert.equal(vaultDoor.state, 'open', 'Purple keycard opens d_auditvault');

    const zdBoss = [...f4Sim.state.units.values()].find((u) => u.alive && u.kind === 'boss_zero_day' && u._room === 'auditvault');
    assert.ok(zdBoss, 'F4 spawns boss_zero_day in auditvault');
    me4.x = F4.exit.x; me4.y = F4.exit.y;
    advance(50); f4Sim.update(50);
    assert.equal(f4Sim.story.cleared, false, 'Exit stays guarded while boss_zero_day lives in auditvault');

    me4.x = zdBoss.x; me4.y = zdBoss.y + 190;
    me4.hp = 9999; me4.maxHp = 9999;
    let sawZdSql = false, sawZdSlam = false;
    for (let i = 0; i < 140; i++) {
      advance(50);
      f4Sim.update(50);
      if (f4Events.some((e) => e.type === 'story' && e.m?.k === 'bossTelegraph' && e.m?.kind === 'boss_zero_day' && e.m?.ability === 'SQL INJECTION')) sawZdSql = true;
      if (f4Events.some((e) => e.type === 'story' && e.m?.k === 'bossSlam' && e.m?.kind === 'boss_zero_day')) { sawZdSlam = true; break; }
    }
    assert.equal(sawZdSql, true, 'boss_zero_day casts SQL INJECTION telegraph');
    assert.equal(sawZdSlam, true, 'boss_zero_day detonates bossSlam');

    zdBoss.hp = Math.floor(zdBoss.maxHp * 0.4);
    let sawZdP2 = false, sawZdPanic = false;
    for (let i = 0; i < 200; i++) {
      advance(50);
      f4Sim.update(50);
      if (f4Events.some((e) => e.type === 'story' && e.m?.k === 'bossPhase' && e.m?.kind === 'boss_zero_day' && e.m?.phase === 2 && e.m?.label === 'KERNEL PANIC')) sawZdP2 = true;
      if (f4Events.some((e) => e.type === 'story' && e.m?.k === 'bossTelegraph' && e.m?.kind === 'boss_zero_day' && e.m?.ability === 'KERNEL PANIC')) sawZdPanic = true;
      if (sawZdP2 && sawZdPanic) break;
    }
    assert.equal(sawZdP2, true, 'boss_zero_day transitions to Phase 2 KERNEL PANIC below 50% HP');
    assert.equal(sawZdPanic, true, 'boss_zero_day casts KERNEL PANIC concentric donut');
    assert.ok(
      [...f4Sim.state.units.values()].some((u) => u.alive && (u.kind === 'bug_heisen' || u.kind === 'bug_memory') && u._from === zdBoss.id),
      'boss_zero_day KERNEL PANIC spawns bug_heisen/bug_memory adds',
    );

    f4Sim._kill(zdBoss, me4);
    assert.ok(f4Events.some((e) => e.type === 'story' && e.m?.k === 'bossDown' && e.m?.kind === 'boss_zero_day'), 'killing boss_zero_day emits bossDown');
    me4.x = F4.exit.x; me4.y = F4.exit.y;
    advance(50); f4Sim.update(50);
    assert.equal(f4Sim.story.cleared, true, 'F4 clears once boss_zero_day is defeated and player reaches exit');
    const f4Cleared = f4Events.find((e) => e.type === 'story' && e.m?.k === 'cleared');
    assert.ok(f4Cleared && f4Cleared.m.floorId === 'f4' && f4Cleared.m.carryOver?.level === 10, 'F4 cleared event emits floorId and carryOver');

    // Instantiate headless StorySim on Floor 5 (GRAND FINALE) with f4 -> f5 carryOver
    const f5Events = [];
    const f5World = makeWorld({
      id: F5.id, w: F5.w, h: F5.h, bushes: F5.bushes, doors: F5.doors || [],
      fountain: { blue: F5.breakRoom },
      walls: F5.walls.map((w, i) => ({ ...w, id: w.id || `${F5.id}_w${i}` })),
    });
    const f5Carry = { level: 12, gold: 3600, items: ['rgb_keyboard', 'standing_desk', 'vpn_hoodie'] };
    const f5Sim = new StorySim({
      floor: F5,
      world: f5World,
      champ: 'dev',
      name: 'Intern',
      carryOver: f5Carry,
      emit: (type, m) => f5Events.push({ type, m }),
    });
    f5Sim.receive('hello');
    f5Sim.update(50);

    const me5 = f5Sim.state.champions.get(f5Sim.localId);
    assert.equal(me5.level, 12, 'F5 carries over level from F4');
    assert.equal(me5.gold, 3600, 'F5 carries over gold from F4');
    assert.equal(me5.items[0], 'rgb_keyboard', 'F5 carries over items from F4');
    assert.equal(me5.items[2], 'vpn_hoodie', 'F5 carries over slot 2 item from F4');

    const clusterNest = [...f5Sim.state.units.values()].find((u) => u.alive && u.kind === 'nest');
    const primeBoss = [...f5Sim.state.units.values()].find((u) => u.alive && u.kind === 'boss_deadline_prime');
    assert.ok(clusterNest && primeBoss, 'F5 spawns Cluster Core nest and boss_deadline_prime');

    // Destroying Cluster Core nest drops Cyan Root Key -> pickup emits #00f5d4 -> opens d_prodcore
    f5Sim._kill(clusterNest, me5);
    const cyanKey = f5Sim.story.pickups.find((p) => !p.taken && p.kind === 'keycard' && p.key === 'cyan');
    assert.ok(cyanKey, 'Cluster Core nest drops cyan root key');
    me5.x = cyanKey.x; me5.y = cyanKey.y;
    advance(50); f5Sim.update(50);
    assert.equal(f5Sim.story.keys.has('cyan'), true, 'player picks up cyan root key');
    assert.ok(
      f5Events.some((e) => e.type === 'announce' && e.m?.color === '#00f5d4' && e.m?.title === 'CYAN ROOT KEY'),
      'cyan root key emits #00f5d4 CYAN ROOT KEY announce',
    );
    const dProd = f5Sim.story.doors.find((d) => d.id === 'd_prodcore');
    me5.x = (dProd.x1 + dProd.x2) * 0.5; me5.y = dProd.y1 + 40;
    advance(50); f5Sim.update(50);
    assert.equal(dProd.state, 'open', 'cyan root key opens Production Mainframe door');

    // Exit is guarded by boss_deadline_prime in prodcore
    me5.x = F5.exit.x; me5.y = F5.exit.y;
    advance(50); f5Sim.update(50);
    assert.equal(f5Sim.story.cleared, false, 'F5 exit stays locked while boss_deadline_prime lives in prodcore');

    // Engage boss_deadline_prime across ALL 3 PHASES (MIDNIGHT COUNTDOWN -> ZERO-HOUR MERGE -> PROD MELTDOWN)
    me5.x = primeBoss.x; me5.y = primeBoss.y + 190;
    me5.hp = 9999; me5.maxHp = 9999;
    let sawMidnight = false;
    for (let i = 0; i < 120; i++) {
      advance(50); f5Sim.update(50);
      if (f5Events.some((e) => e.type === 'story' && e.m?.k === 'bossTelegraph' && e.m?.kind === 'boss_deadline_prime' && e.m?.ability === 'MIDNIGHT COUNTDOWN')) {
        sawMidnight = true; break;
      }
    }
    assert.equal(sawMidnight, true, 'boss_deadline_prime casts Phase 1 MIDNIGHT COUNTDOWN telegraph');

    // Drop HP below 65% -> Phase 2 (ZERO-HOUR MERGE)
    primeBoss.hp = Math.floor(primeBoss.maxHp * 0.60);
    advance(50); f5Sim.update(50);
    const dpP2 = f5Events.find((e) => e.type === 'story' && e.m?.k === 'bossPhase' && e.m?.kind === 'boss_deadline_prime' && e.m?.phase === 2);
    assert.ok(dpP2 && dpP2.m.label === 'ZERO-HOUR MERGE', 'boss_deadline_prime shifts to Phase 2 ZERO-HOUR MERGE below 65% HP');

    let sawZeroHour = false;
    for (let i = 0; i < 120; i++) {
      advance(50); f5Sim.update(50);
      if (f5Events.some((e) => e.type === 'story' && e.m?.k === 'bossTelegraph' && e.m?.kind === 'boss_deadline_prime' && e.m?.ability === 'ZERO-HOUR MERGE')) {
        sawZeroHour = true; break;
      }
    }
    assert.equal(sawZeroHour, true, 'boss_deadline_prime casts Phase 2 ZERO-HOUR MERGE telegraph');

    // Drop HP below 30% -> Phase 3 (PROD MELTDOWN)
    primeBoss.hp = Math.floor(primeBoss.maxHp * 0.25);
    advance(50); f5Sim.update(50);
    const dpP3 = f5Events.find((e) => e.type === 'story' && e.m?.k === 'bossPhase' && e.m?.kind === 'boss_deadline_prime' && e.m?.phase === 3);
    assert.ok(dpP3 && dpP3.m.label === 'PROD MELTDOWN' && dpP3.m.color === 0x00f5d4, 'boss_deadline_prime shifts to Phase 3 PROD MELTDOWN below 30% HP');

    let sawMeltdown = false;
    for (let i = 0; i < 160; i++) {
      advance(50); f5Sim.update(50);
      if (f5Events.some((e) => e.type === 'story' && e.m?.k === 'bossTelegraph' && e.m?.kind === 'boss_deadline_prime' && e.m?.ability === 'PROD MELTDOWN')) {
        sawMeltdown = true;
      }
      if (sawMeltdown && [...f5Sim.state.units.values()].some((u) => u.alive && (u.kind === 'bug_heisen' || u.kind === 'bug_memory') && u._from === primeBoss.id)) break;
    }
    assert.equal(sawMeltdown, true, 'boss_deadline_prime casts Phase 3 PROD MELTDOWN telegraph');

    // Kill boss_deadline_prime -> step onto SHIP AURORA v1.0 launch pad -> Finale clear & SaveManager campaignComplete
    f5Sim._kill(primeBoss, me5);
    assert.ok(f5Events.some((e) => e.type === 'story' && e.m?.k === 'bossDown' && e.m?.kind === 'boss_deadline_prime'), 'killing boss_deadline_prime emits bossDown');
    me5.x = F5.exit.x; me5.y = F5.exit.y;
    advance(50); f5Sim.update(50);
    assert.equal(f5Sim.story.cleared, true, 'F5 clears once boss_deadline_prime is defeated and player reaches launch pad');
    const f5Cleared = f5Events.find((e) => e.type === 'story' && e.m?.k === 'cleared');
    assert.ok(f5Cleared && f5Cleared.m.floorId === 'f5' && f5Cleared.m.finale === true, 'F5 cleared event marks floorId=f5 and finale=true');

    const saveRec = SaveManager.recordStory2Clear('f5', { ms: 185000, smashed: 48, champ: 'dev' });
    assert.equal(saveRec.campaignComplete, true, 'SaveManager.recordStory2Clear(f5) returns campaignComplete: true');
    assert.equal(SaveManager.getStory2().campaignComplete, true, 'SaveManager.getStory2() persists campaignComplete: true');

    // Zero raw Unicode emojis across all Spec D + Story Floor 2/3/4/5 files
    const cleanFiles = [
      'src/story2/floors/f2.js',
      'src/story2/floors/f3.js',
      'src/story2/floors/f4.js',
      'src/story2/floors/f5.js',
      'src/story2/FloorMap.js',
      'src/story2/catalog.js',
      'src/story2/bugs.js',
      'src/story2/StorySim.js',
      'src/story2/StoryWorldScene.js',
      'src/story2/StoryPickScene.js',
      'src/core/SaveManager.js',
      'src/three/story/ui.js',
      'src/three/story/launch.js',
      'src/three/story/bugs.js',
      'src/three/story/floor.js',
      'src/three/story/pickups.js',
      'src/three/hud/emotewheel.js',
      'src/three/hud/skill-icons-stances.js',
      'src/three/hud/shop.js',
      'src/three/hud/hud-lol.css',
      'src/three/fx/router.js',
      'src/three/hunt/hud.js',
      'src/three/hunt/view.js',
      'src/three/hunt/fx.js',
      'src/three/hunt/sim.js',
    ];
    for (const rel of cleanFiles) {
      const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.equal(EMOJI_RE.test(txt), false, `${rel} must contain zero raw Unicode emojis`);
    }
  }

  // =========================================================================
  // 5. 3D Bug Hunt 4-Tier Combo Multiplier & 5 Stackable Roguelike Perks
  // =========================================================================
  {
    const expectedPerks = [
      'overclock_swing',
      'caffeine_dash',
      'debugger_nova',
      'rubber_duck_shield',
      'turbo_coffee',
    ];
    assert.deepEqual(HUNT_PERK_IDS, expectedPerks, 'HUNT_PERK_IDS contains all 5 office perks');
    for (const id of expectedPerks) {
      const p = HUNT_PERKS[id];
      assert.equal(p.maxStacks, 3, `HUNT_PERKS.${id}.maxStacks === 3`);
      assert.equal(EMOJI_RE.test(`${p.name} ${p.tag} ${p.desc}`), false, `HUNT_PERKS.${id} has zero emojis`);
    }

    // Combo multiplier tiers & labels
    assert.equal(comboMult(0), 1);
    assert.equal(comboMult(3), 1.5);
    assert.equal(comboMult(5), 2);
    assert.equal(comboMult(10), 3);
    assert.equal(comboMult(15), 4);
    assert.equal(comboTier(15), 4);
    assert.equal(comboLabel(15), 'OVERCLOCK FRENZY');

    // Endless 3-wave progression -> perk_pick with 3 unique choices -> pickPerk resumes wave 4
    const endless = new HuntSim({ endless: true, rng: makeSeededRng(1337) });
    let offers = [];
    let waveStarts = [];
    endless.on('perkOffer', (e) => offers.push(e));
    endless.on('waveStart', (e) => waveStarts.push(e));

    // Clear 3 waves cleanly via smash loop
    for (let w = 0; w < 3; w++) {
      assert.equal(endless.state, 'playing', `wave ${w + 1} is playing`);
      for (const b of endless.bugs) {
        if (!b.alive) continue;
        b.visible = true;
        b.hp = 1;
        b.x = endless.hunter.x;
        b.y = endless.hunter.y;
        b.lastSmashAt = -1000;
      }
      endless.setHold(true);
      endless.update(50);
      endless.setHold(false);
    }
    assert.equal(endless.wavesCleared, 3, '3 endless waves cleared');
    assert.equal(endless.state, 'perk_pick', 'enters perk_pick state after wave 3');
    assert.equal(offers.length, 1, 'emitted 1 perkOffer after wave 3');
    assert.equal(offers[0].choices.length, 3, 'perkOffer provides 3 choices');
    assert.equal(new Set(offers[0].choices.map((c) => c.id)).size, 3, 'perkOffer choices are 3 distinct perks');

    // Verify comboProgress decays smoothly once resumed
    const pickedId = offers[0].choices[0].id;
    assert.equal(endless.pickPerk(pickedId), true, 'pickPerk succeeds');
    assert.equal(endless.perkStacks(pickedId), 1, 'picked perk stack incremented to 1');
    assert.equal(endless.state, 'playing', 'resumes playing after pickPerk');
    assert.equal(endless.wave, 4, 'wave 4 spawns after pickPerk');
    assert.ok(waveStarts.some((ws) => ws.wave === 4), 'waveStart emitted for wave 4');

    const pBefore = endless.comboProgress();
    assert.ok(pBefore > 0 && pBefore <= 1, 'comboProgress active after kills');
    endless.update(100);
    assert.ok(endless.comboProgress() < pBefore, 'comboProgress decays over time');

    // Concrete mechanical check for all 5 perks:
    // (a) overclock_swing: wider smashReach & 2 dmg per hit at 1 stack
    {
      const s = new HuntSim({ endless: true, initialPerks: { overclock_swing: 1 }, rng: makeSeededRng(101) });
      assert.ok(s.smashReach > PLAYER_RADIUS, 'overclock_swing expands smashReach');
      const b = s.bugs[0];
      b.visible = true; b.hp = 2; b.maxHp = 2;
      b.x = s.hunter.x; b.y = s.hunter.y; b.lastSmashAt = -1000;
      s.setHold(true);
      s.update(50);
      assert.equal(b.alive, false, 'overclock_swing (1 stack) deals 2 dmg and 1-shots a 2-HP bug');
    }

    // (b) caffeine_dash: faster base speedMul & burst dash proc on hold
    {
      const base = new HuntSim({ endless: true, rng: makeSeededRng(102) });
      const fast = new HuntSim({ endless: true, initialPerks: { caffeine_dash: 1 }, rng: makeSeededRng(102) });
      assert.ok(fast.hunter.speedMul > base.hunter.speedMul, 'caffeine_dash increases base hunter.speedMul');
      let dashed = false;
      fast.on('perkProc', (e) => { if (e.perk === 'caffeine_dash') dashed = true; });
      fast.setHold(true);
      fast.update(50);
      assert.equal(dashed, true, 'caffeine_dash emits perkProc on hold');
      assert.equal(fast.hunter.dashing, true, 'caffeine_dash sets hunter.dashing during burst');
    }

    // (c) debugger_nova: 4th manual kill fires violet AoE shockwave hitting nearby bug
    {
      const s = new HuntSim({ endless: true, initialPerks: { debugger_nova: 1 }, rng: makeSeededRng(103) });
      let novaEvt = null;
      s.on('perkProc', (e) => { if (e.perk === 'debugger_nova') novaEvt = e; });
      // Ensure at least 5 bugs: 4 stacked on hunter + 1 nearby bystander within 160px
      while (s.bugs.length < 5) s.spawnBug('bug-null', s.hunter.x + 90, s.hunter.y);
      for (let i = 0; i < 4; i++) {
        const b = s.bugs[i];
        b.visible = true; b.hp = 1; b.x = s.hunter.x; b.y = s.hunter.y; b.lastSmashAt = -1000;
      }
      const bystander = s.bugs[4];
      bystander.visible = true; bystander.hp = 3; bystander.maxHp = 3;
      bystander.x = s.hunter.x + 110; bystander.y = s.hunter.y;
      s.setHold(true);
      s.update(50);
      assert.ok(novaEvt && novaEvt.hits >= 1, 'debugger_nova triggers on 4th kill and hits nearby bug');
      assert.equal(bystander.hp, 2, 'debugger_nova dealt 1 AoE damage to nearby bystander');
    }

    // (d) rubber_duck_shield: extended combo window + blocks Intern Bot (haiku) debuff into speed buff
    {
      const s = new HuntSim({ endless: true, initialPerks: { rubber_duck_shield: 1 }, rng: makeSeededRng(104) });
      assert.equal(s.comboWindowMs, 1500 + 450, 'rubber_duck_shield extends comboWindowMs by +450ms per stack');
      let blockedPickup = false, shieldProc = false;
      s.on('pickup', (e) => { if (e.blocked) blockedPickup = true; });
      s.on('perkProc', (e) => { if (e.perk === 'rubber_duck_shield') shieldProc = true; });
      s.spawnPickup('haiku', s.hunter.x, s.hunter.y);
      s.update(50);
      assert.equal(blockedPickup, true, 'rubber_duck_shield blocks Intern Bot (haiku) debuff');
      assert.equal(shieldProc, true, 'rubber_duck_shield emits perkProc');
      assert.ok(s.effects.haiku?.modifiers?._label === 'DUCK SHIELD', 'converted debuff grants DUCK SHIELD buff');
    }

    // (e) turbo_coffee: faster skill cadence, +0.25x score mult per stack, and pickup magnet pull
    {
      const base = new HuntSim({ endless: true, rng: makeSeededRng(105) });
      const tc = new HuntSim({ endless: true, initialPerks: { turbo_coffee: 2 }, rng: makeSeededRng(105) });
      assert.ok(tc._skillEvery < base._skillEvery, 'turbo_coffee reduces pickup spawn interval');
      assert.equal(tc.effectiveComboMult() - base.effectiveComboMult(), 0.5, 'turbo_coffee adds +0.25x multiplier per stack');
      const p = tc.spawnPickup('opus', tc.hunter.x + 120, tc.hunter.y);
      const startX = p.x;
      tc.update(80);
      assert.ok(p.x < startX, 'turbo_coffee magnetically pulls nearby pickup toward hunter');
    }
  }

  // =========================================================================
  // 6. Arena 2.0: Office Power-Ups, Fever Streak Tiers, EN/VI i18n & Zero Emojis
  // =========================================================================
  {
    // 6a. Prefix parsing, weighted rolling & emoji-free ASCII STREAK_TIERS
    assert.deepEqual(Object.keys(ARENA_POWERUPS).sort(), ['coffee', 'duck', 'hotfix', 'med'], 'ARENA_POWERUPS defines all 4 office power-ups');
    assert.equal(parseArenaPickupKind('med_1'), 'med');
    assert.equal(parseArenaPickupKind('coffee_2'), 'coffee');
    assert.equal(parseArenaPickupKind('duck_3'), 'duck');
    assert.equal(parseArenaPickupKind('hotfix_4'), 'hotfix');
    assert.equal(parseArenaPickupKind('42'), 'med', 'legacy numeric id falls back to med');
    assert.equal(parseArenaPickupKind(''), 'med', 'empty id falls back to med');

    assert.equal(rollArenaPickupKind(() => 0.01), 'med');
    assert.equal(rollArenaPickupKind(() => 0.55), 'coffee');
    assert.equal(rollArenaPickupKind(() => 0.78), 'duck');
    assert.equal(rollArenaPickupKind(() => 0.96), 'hotfix');

    assert.deepEqual(STREAK_TIERS.map((st) => st.icon), ['FIRE', '10X', 'PROD', 'PRINC'], 'STREAK_TIERS uses ASCII tags');
    for (const st of STREAK_TIERS) {
      assert.equal(EMOJI_RE.test(`${st.icon} ${st.label}`), false, 'STREAK_TIERS has zero raw emojis');
    }

    // 6b. Headless ArenaRoom power-up collection & kill comboMs/feverTier verification
    const room = new ArenaRoom();
    const sent = [];
    const timeouts = [];
    room.roomId = 'arena_smoke';
    room.clients = [{ sessionId: 'h1', userData: {}, send: (type, payload) => sent.push({ type, payload }) }];
    room.broadcast = () => {};
    room.onMessage = () => {};
    room.setPatchRate = () => {};
    room.setSimulationInterval = () => {};
    room.setMetadata = async () => {};
    room.clock = { setTimeout: (fn, ms) => { timeouts.push({ fn, ms }); return { clear() {} }; } };
    room.onCreate({});

    const p1 = room._addPlayer('h1', { name: 'ArenaTester', x: 3000, y: 1600, startXp: 700 }); // Lv3: maxHealth 130, maxEnergy 120
    assert.ok(p1.maxHealth >= 130 && p1.maxEnergy >= 120, 'Lv3 test player has headroom for power-up deltas');

    // med_: skipped at full HP/Energy, heals +40 HP / +25 Energy when missing
    const medId1 = room._spawnPickup({ x: p1.x, y: p1.y }, 'med');
    assert.ok(medId1.startsWith('med_'), 'med pickup uses med_ prefix');
    room._tryCollectPickups(p1, 'h1');
    assert.equal(room.state.pickups.get(medId1).alive, true, 'med pickup stays alive when player is full');
    p1.health = 50; p1.energy = 40;
    sent.length = 0;
    room._tryCollectPickups(p1, 'h1');
    assert.equal(p1.health, 90, 'med grants +40 HP');
    assert.equal(p1.energy, 65, 'med grants +25 Energy');
    const medEv = sent.find((m) => m.type === 'pickup');
    assert.ok(medEv && medEv.payload.kind === 'med' && medEv.payload.title && medEv.payload.sub, 'med emits pickup metadata');
    room.state.pickups.delete(medId1);

    // coffee_: resets Q/W/E/R CDs + +45 Energy + +15 HP (collectible even at high HP)
    p1.health = 100; p1.energy = 50;
    p1.cdQ = fakeNow + 4000; p1.cdW = fakeNow + 4000; p1.cdE = fakeNow + 4000; p1.cdR = fakeNow + 8000;
    const cofId = room._spawnPickup({ x: p1.x, y: p1.y }, 'coffee');
    assert.ok(cofId.startsWith('coffee_'), 'coffee pickup uses coffee_ prefix');
    sent.length = 0;
    room._tryCollectPickups(p1, 'h1');
    assert.equal(p1.cdQ, 0); assert.equal(p1.cdW, 0); assert.equal(p1.cdE, 0); assert.equal(p1.cdR, 0);
    assert.equal(p1.energy, 95, 'coffee grants +45 Energy');
    assert.equal(p1.health, 115, 'coffee grants +15 HP');
    const cofEv = sent.find((m) => m.type === 'pickup');
    assert.ok(cofEv && cofEv.payload.kind === 'coffee' && cofEv.payload.ms > 0, 'coffee emits pickup metadata');
    room.state.pickups.delete(cofId);

    // duck_: 4s shield + 1.5s invuln + +35 Energy
    p1.shielded = false; p1.invulnUntil = 0; p1.energy = 50;
    const duckId = room._spawnPickup({ x: p1.x, y: p1.y }, 'duck');
    assert.ok(duckId.startsWith('duck_'), 'duck pickup uses duck_ prefix');
    sent.length = 0;
    room._tryCollectPickups(p1, 'h1');
    assert.equal(p1.shielded, true, 'duck activates Laptop Shield');
    assert.ok(p1.invulnUntil >= fakeNow + 1500, 'duck grants 1.5s invulnerability');
    assert.equal(p1.energy, 85, 'duck grants +35 Energy');
    const duckEv = sent.find((m) => m.type === 'pickup');
    assert.ok(duckEv && duckEv.payload.kind === 'duck' && duckEv.payload.ms === 4000, 'duck emits pickup metadata');
    room.state.pickups.delete(duckId);

    // hotfix_: +65 HP, full Energy, +2s combo window extend
    const firstBugId = room._spawnBugAt(p1.x + 10, p1.y, { kind: 'bug-ladybug', hp: 1, speed: 10 });
    room._damageBug('h1', p1, firstBugId, room.state.bugs.get(firstBugId), 50);
    assert.equal(p1.combo, 1, 'initial bug kill sets combo to 1');
    p1.health = 40; p1.energy = 10;
    const hfId = room._spawnPickup({ x: p1.x, y: p1.y }, 'hotfix');
    assert.ok(hfId.startsWith('hotfix_'), 'hotfix pickup uses hotfix_ prefix');
    sent.length = 0;
    room._tryCollectPickups(p1, 'h1');
    assert.equal(p1.health, 105, 'hotfix grants +65 HP');
    assert.equal(p1.energy, p1.maxEnergy, 'hotfix refills Energy to max');
    const hfEv = sent.find((m) => m.type === 'pickup');
    assert.ok(hfEv && hfEv.payload.kind === 'hotfix' && hfEv.payload.ms === 2000, 'hotfix emits pickup metadata');
    room.state.pickups.delete(hfId);

    // Advance past standard 1500ms COMBO_TIMEOUT_MS (to 2200ms) -> hotfix +2000ms keeps combo alive!
    advance(2200);
    room._tick(50);
    assert.equal(p1.combo, 1, 'hotfix +2s combo extend preserves combo past 1500ms timeout');

    // kill payload carries comboMs and feverTier (0 -> 1 -> 2 -> 3 at combos 1/3/5/10)
    const tiersSeen = new Map();
    for (let k = 2; k <= 10; k++) {
      advance(100);
      sent.length = 0;
      const bid = room._spawnBugAt(p1.x + 10, p1.y, { kind: 'bug-ladybug', hp: 1, speed: 10 });
      room._damageBug('h1', p1, bid, room.state.bugs.get(bid), 50);
      const kev = sent.find((m) => m.type === 'kill');
      assert.ok(kev, `kill #${k} emitted`);
      assert.equal(kev.payload.combo, k);
      assert.ok(kev.payload.comboMs >= COMBO_TIMEOUT_MS, `kill #${k} includes comboMs >= ${COMBO_TIMEOUT_MS}`);
      tiersSeen.set(k, kev.payload.feverTier);
    }
    assert.equal(tiersSeen.get(2), 0, 'combo 2 -> feverTier 0');
    assert.equal(tiersSeen.get(3), 1, 'combo 3 -> feverTier 1');
    assert.equal(tiersSeen.get(5), 2, 'combo 5 -> feverTier 2 (FEVER)');
    assert.equal(tiersSeen.get(10), 3, 'combo 10 -> feverTier 3 (OVERDRIVE)');
    room.onDispose();

    // 6c. EN/VI Arena 2.0 i18n keys (9 keys, pure ASCII, distinct VI)
    const viRaw = fs.readFileSync(path.join(ROOT, 'assets/locales/vi.json'), 'utf8');
    const i18nRaw = fs.readFileSync(path.join(ROOT, 'src/core/I18n.js'), 'utf8');
    assert.equal(/[^\x00-\x7f]/.test(viRaw), false, 'vi.json remains pure ASCII');
    assert.equal(/[^\x00-\x7f]/.test(i18nRaw), false, 'I18n.js remains pure ASCII');
    registerLocale('vi', JSON.parse(viRaw));
    const arenaKeys = [
      'arena.fever', 'arena.overdrive', 'arena.streak',
      'arena.pickup.med', 'arena.pickup.coffee', 'arena.pickup.duck', 'arena.pickup.hotfix',
      'arena.bossEnraged', 'arena.slamWarn',
    ];
    setLang('en');
    const enArena = {};
    for (const key of arenaKeys) {
      const v = t(key);
      assert.notEqual(v, key, `EN key ${key} resolves`);
      enArena[key] = v;
    }
    setLang('vi');
    for (const key of arenaKeys) {
      const v = t(key);
      assert.notEqual(v, key, `VI key ${key} resolves`);
      assert.notEqual(v, enArena[key], `VI key ${key} is localized`);
    }
    setLang('en');

    // 6d. Zero raw Unicode emojis across all Arena 2.0 server & client files
    const arenaEmojiFiles = [
      'server/game/rules.js',
      'server/rooms/ArenaRoom.js',
      'server/game/EventDirector.js',
      'src/three/arena/view.js',
      'src/three/arena/hud.js',
      'src/three/arena/launch.js',
    ];
    for (const rel of arenaEmojiFiles) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.equal(EMOJI_RE.test(src), false, `Zero raw Unicode emojis in ${rel}`);
    }
  }

  // =========================================================================
  // 7. Round 21: Static ES Import Integrity, 2D MenuScene Copy & Story Picker i18n
  // =========================================================================
  {
    // 7a. Every relative static ES import across src/scenes/, src/story2/, src/ui/moba/, src/entities/moba/ resolves on disk
    const importDirs = ['src/scenes', 'src/story2', 'src/ui/moba', 'src/entities/moba'];
    const staticImportRe = /(?:^|\r?\n)[ \t]*(?:import|export)(?:\s+[\w*{},\s$]+?\s+from)?\s+['"](\.[^'"]+)['"]/g;
    const brokenImports = [];
    let checkedImports = 0;
    const walkJs = (absDir) => {
      for (const ent of fs.readdirSync(absDir, { withFileTypes: true })) {
        const full = path.join(absDir, ent.name);
        if (ent.isDirectory()) walkJs(full);
        else if (/\.(js|mjs)$/.test(ent.name)) {
          const txt = fs.readFileSync(full, 'utf8');
          for (const m of txt.matchAll(staticImportRe)) {
            checkedImports++;
            const target = path.resolve(path.dirname(full), m[1]);
            if (!fs.existsSync(target)) {
              brokenImports.push(`${path.relative(ROOT, full).replace(/\\/g, '/')} -> ${m[1]}`);
            }
          }
        }
      }
    };
    for (const dir of importDirs) walkJs(path.join(ROOT, dir));
    assert.ok(checkedImports >= 200, `checked >= 200 static ES imports (got ${checkedImports})`);
    assert.deepEqual(brokenImports, [], `broken static ES imports: ${brokenImports.join(', ')}`);

    // Zero stale "Floors 2" copy in MenuScene.js
    const menuSceneSrc = fs.readFileSync(path.join(ROOT, 'src/scenes/MenuScene.js'), 'utf8');
    assert.equal(/Floors\s*2/.test(menuSceneSrc), false, 'MenuScene.js must not contain stale "Floors 2" copy');

    // 7b. Story Picker EN/VI i18n parity (10 story.pick.* keys) & zero raw emojis
    const viRaw = fs.readFileSync(path.join(ROOT, 'assets/locales/vi.json'), 'utf8');
    const i18nRaw = fs.readFileSync(path.join(ROOT, 'src/core/I18n.js'), 'utf8');
    assert.equal(/[^\x00-\x7f]/.test(viRaw), false, 'vi.json remains pure ASCII');
    assert.equal(/[^\x00-\x7f]/.test(i18nRaw), false, 'I18n.js remains pure ASCII');
    registerLocale('vi', JSON.parse(viRaw));

    const storyPickKeys = [
      'story.pick.title', 'story.pick.sub', 'story.pick.subDone',
      'story.pick.search', 'story.pick.all', 'story.pick.random',
      'story.pick.showing', 'story.pick.empty', 'story.pick.reset', 'story.pick.cancel',
    ];
    setLang('en');
    const enPick = {};
    for (const key of storyPickKeys) {
      const v = t(key);
      assert.notEqual(v, key, `EN key ${key} resolves`);
      enPick[key] = v;
    }
    assert.ok(t('story.pick.showing', { n: 12, total: 36 }).includes('12/36'), 'EN story.pick.showing interpolates {n}/{total}');
    setLang('vi');
    for (const key of storyPickKeys) {
      const v = t(key);
      assert.notEqual(v, key, `VI key ${key} resolves`);
      assert.notEqual(v, enPick[key], `VI key ${key} is localized`);
    }
    assert.ok(t('story.pick.showing', { n: 12, total: 36 }).includes('12/36'), 'VI story.pick.showing interpolates {n}/{total}');
    setLang('en');

    const storyEmojiFiles = [
      'src/three/story/launch.js',
      'src/three/story/ui.js',
      'src/story2/StoryPickScene.js',
    ];
    for (const rel of storyEmojiFiles) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.equal(EMOJI_RE.test(src), false, `Zero raw Unicode emojis in ${rel}`);
    }
  }

  origLog('content_solo_smoke: all checks passed');
} finally {
  Date.now = REAL_DATE_NOW;
  console.log = origLog;
}
