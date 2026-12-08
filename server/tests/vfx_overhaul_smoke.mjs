// server/tests/vfx_overhaul_smoke.mjs — automated headless smoke suite for Spec B:
// Combat, Item, Augment, CC & Battlefield VFX Overhaul across TeamRoom, OfflineSim,
// 3D VFX modules (statusfx, battlefield, VfxShaders, epics, lights, champions, proc-anim),
// AudioManager, and 2D parity (MobaFx, ChampionView).
// Run: node server/tests/vfx_overhaul_smoke.mjs
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TeamRoom } from '../rooms/TeamRoom.js';
import {
  TeamChamp,
  TeamUnit,
  TeamStructure,
  TeamScore,
  TeamState,
} from '../game/moba/schema.js';
import { OfflineSim } from '../../src/entities/moba/OfflineSim.js';
import { parseCcTags } from '../../shared/moba/champions.js';
import { BUSHES } from '../../shared/moba/map.js';
import { createStatusFx } from '../../src/three/fx/statusfx.js';
import { AudioManager } from '../../src/core/AudioManager.js';

const REAL_DATE_NOW = Date.now;
let fakeNow = 1_760_500_000_000;
Date.now = () => fakeNow;
const advance = (ms) => { fakeNow += ms; return fakeNow; };

const origLog = console.log;
console.log = (...args) => {
  if (typeof args[0] === 'string' && args[0].startsWith('[TeamRoom]')) return;
  origLog(...args);
};

function makeHeadlessRoom(options = {}) {
  const room = new TeamRoom();
  const broadcasts = [];
  const handlers = {};

  room.roomId = `vfx_${Math.floor(Math.random() * 1e6)}`;
  room.clients = [];
  room.broadcast = (type, payload) => broadcasts.push({ ts: fakeNow, type, payload });
  room.setSimulationInterval = () => {};
  room.lock = async () => {};
  room.unlock = async () => {};
  room.disconnect = async () => {};
  room.setMetadata = async () => {};
  room.onMessage = (type, cb) => { handlers[type] = cb; return () => {}; };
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

  return { room, broadcasts, handlers, addClient, startPlaying };
}

function makeOfflineSim(opts = {}) {
  const emitted = [];
  const sim = new OfflineSim({
    champ: opts.champ || 'stack',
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

function hasTok(buffs, tok) {
  if (!buffs) return false;
  const s = String(buffs);
  return s === tok || s.startsWith(`${tok},`) || s.endsWith(`,${tok}`) || s.includes(`,${tok},`);
}

function equipRoom(room, ch, items) {
  ch.items = [...items];
  ch._itemPassives = null;
  room._recalc(ch, fakeNow);
}

function equipOffline(sim, ch, items) {
  ch.items = [...items];
  sim._recalc(ch, false);
}

function fxOf(list, pred) {
  return list.filter((e) => e.type === 'fx' && pred(e.payload)).map((e) => e.payload);
}

function bushCenter(b) {
  if (b.kind === 'circle') return { x: b.x, y: b.y };
  return { x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 };
}

// Mid-river circular bush (b5, r=66): far (>1100 px) from every blue and red tower.
const MID_BUSH = bushCenter(BUSHES[5]);

// =========================================================================
// 1. Schema Wire-Index Immutability Check
// =========================================================================
{
  const schemaSrc = fs.readFileSync(new URL('../game/moba/schema.js', import.meta.url), 'utf8');
  assert.ok(TeamChamp && TeamUnit && TeamStructure && TeamScore && TeamState, 'schema classes exported');
  for (const forbidden of ['stasis', 'grievous', 'lastStand', 'itemAct', 'itemProc', 'augProc']) {
    assert.ok(!schemaSrc.includes(forbidden), `schema.js must remain untouched (found ${forbidden})`);
  }
}

// =========================================================================
// 2. All 3 Active [1] Items (TeamRoom + OfflineSim Parity + FoW Veil Check)
// =========================================================================
{
  const { room, addClient, startPlaying } = makeHeadlessRoom({ botCount: 0 });
  const { client: blueCli } = addClient('p_blue', { name: 'BlueP', team: 'blue', champ: 'stack' });
  const { client: redCli } = addClient('p_red', { name: 'RedP', team: 'red', champ: 'pixel' });
  startPlaying(fakeNow);

  const blue = room.champs.get('p_blue');
  const red = room.champs.get('p_red');
  // Place both in open mid-lane with direct mutual vision
  blue.x = 3000; blue.y = 3000;
  red.x = 3200; red.y = 3000;

  // 2a. freeze_frame -> stasis
  equipRoom(room, blue, ['freeze_frame']);
  blueCli.sent.length = 0; redCli.sent.length = 0;
  assert.equal(room._doUseActive('p_blue'), true, 'TeamRoom stasis active fires');
  assert.equal(fxOf(blueCli.sent, (p) => p.k === 'itemAct' && p.item === 'stasis' && p.ms === 2000).length, 1, 'TeamRoom stasis itemAct sent to blue');
  assert.equal(fxOf(redCli.sent, (p) => p.k === 'itemAct' && p.item === 'stasis').length, 1, 'TeamRoom stasis itemAct sent to visible red');
  assert.ok(hasTok(room._buffTags(blue, fakeNow), 'stasis'), 'TeamRoom buffs contains stasis');
  const stasisTags = room._buffTags(blue, fakeNow);
  assert.ok(!stasisTags.includes('cc:') || stasisTags.indexOf('stasis') < stasisTags.indexOf('cc:'), 'stasis appears before cc: tags');
  advance(2100);
  assert.ok(!hasTok(room._buffTags(blue, fakeNow), 'stasis'), 'TeamRoom stasis clears after 2s');

  // 2b. git_revert -> cleanse
  equipRoom(room, blue, ['git_revert']);
  blue._activeCd = 0;
  blue.stunnedUntil = fakeNow + 1500;
  blueCli.sent.length = 0;
  assert.equal(room._doUseActive('p_blue'), true, 'TeamRoom cleanse active fires while stunned');
  assert.equal(fxOf(blueCli.sent, (p) => p.k === 'itemAct' && p.item === 'cleanse').length, 1, 'TeamRoom cleanse itemAct emitted');
  assert.ok((blue.stunnedUntil || 0) <= fakeNow, 'TeamRoom cleanse clears stun');

  // 2c. shadow_proxy -> veil (open vision delivers vanish puff; isolated bush hides it from enemy!)
  equipRoom(room, blue, ['shadow_proxy']);
  blue._activeCd = 0;
  blueCli.sent.length = 0; redCli.sent.length = 0;
  assert.equal(room._doUseActive('p_blue'), true, 'TeamRoom veil active fires in open vision');
  assert.equal(fxOf(blueCli.sent, (p) => p.k === 'itemAct' && p.item === 'veil').length, 1, 'TeamRoom veil delivered to blue');
  assert.equal(fxOf(redCli.sent, (p) => p.k === 'itemAct' && p.item === 'veil').length, 1, 'TeamRoom veil delivered to visible enemy before stealth');
  assert.ok(hasTok(room._buffTags(blue, fakeNow), 'stealth'), 'TeamRoom buffs contains stealth');

  // Now move blue into an isolated mid-river bush far from red -> ZERO leak to enemy!
  blue.x = MID_BUSH.x; blue.y = MID_BUSH.y;
  red.x = 5200; red.y = 800;
  blue._activeCd = 0; blue._stealthUntil = 0; blue.revealUntil = 0;
  room._updateBushes();
  assert.equal(room.canSee('red', blue, fakeNow), false, 'Precondition: red cannot see blue inside isolated bush');
  blueCli.sent.length = 0; redCli.sent.length = 0;
  assert.equal(room._doUseActive('p_blue'), true, 'TeamRoom bush veil fires');
  assert.equal(fxOf(blueCli.sent, (p) => p.k === 'itemAct' && p.item === 'veil').length, 1, 'TeamRoom bush veil delivered to ally');
  assert.equal(fxOf(redCli.sent, (p) => p.k === 'itemAct' && p.item === 'veil').length, 0, 'TeamRoom bush veil NEVER leaks to enemy');
}

{
  // OfflineSim parity for all 3 active items + zero-emoji announce titles
  const { sim, emitted } = makeOfflineSim({ champ: 'stack' });
  const me = sim.state.champions.get(sim.localId);
  me.x = 3000; me.y = 3000;

  // stasis
  equipOffline(sim, me, ['freeze_frame']);
  emitted.length = 0;
  sim._useActiveItem(me);
  assert.equal(fxOf(emitted, (p) => p.k === 'itemAct' && p.item === 'stasis' && p.ms === 2000).length, 1, 'OfflineSim stasis itemAct');
  const annStasis = emitted.find((e) => e.type === 'announce');
  assert.ok(annStasis && !/\p{Extended_Pictographic}/u.test(annStasis.payload.title), 'OfflineSim stasis announce has zero raw emoji');
  sim._champTick(me, 0.05);
  assert.ok(hasTok(me.buffs, 'stasis'), 'OfflineSim buffs contains stasis');

  // cleanse
  sim.t += 2200;
  me._activeCd = 0;
  equipOffline(sim, me, ['git_revert']);
  me.stunnedUntil = sim.t + 1500;
  emitted.length = 0;
  sim._useActiveItem(me);
  assert.equal(fxOf(emitted, (p) => p.k === 'itemAct' && p.item === 'cleanse').length, 1, 'OfflineSim cleanse itemAct');
  const annCleanse = emitted.find((e) => e.type === 'announce');
  assert.ok(annCleanse && !/\p{Extended_Pictographic}/u.test(annCleanse.payload.title), 'OfflineSim cleanse announce has zero raw emoji');
  assert.ok((me.stunnedUntil || 0) <= sim.t, 'OfflineSim cleanse clears stun');

  // veil
  me._activeCd = 0;
  equipOffline(sim, me, ['shadow_proxy']);
  emitted.length = 0;
  sim._useActiveItem(me);
  assert.equal(fxOf(emitted, (p) => p.k === 'itemAct' && p.item === 'veil').length, 1, 'OfflineSim veil itemAct');
  const annVeil = emitted.find((e) => e.type === 'announce');
  assert.ok(annVeil && !/\p{Extended_Pictographic}/u.test(annVeil.payload.title), 'OfflineSim veil announce has zero raw emoji');
  sim._champTick(me, 0.05);
  assert.ok(hasTok(me.buffs, 'stealth'), 'OfflineSim buffs contains stealth');
}

// =========================================================================
// 3. All 7 Core Item Passives + overclock ([B2], [B3], FoW sanitization)
// =========================================================================
{
  const { room, addClient, startPlaying } = makeHeadlessRoom({ botCount: 0 });
  const { client: blueCli } = addClient('p_blue', { name: 'BlueP', team: 'blue', champ: 'stack' });
  const { client: redCli } = addClient('p_red', { name: 'RedP', team: 'red', champ: 'pixel' });
  startPlaying(fakeNow);
  const blue = room.champs.get('p_blue');
  const red = room.champs.get('p_red');
  blue.x = 3000; blue.y = 3000;
  red.x = 3150; red.y = 3000;

  // 3a. crit3 against champ AND non-champ (minion) ([B2])
  equipRoom(room, blue, ['crit_compiler']);
  blue._atkCount = 2;
  blueCli.sent.length = 0;
  room._dealDamage(blue, red, 100, { kind: 'atk', dmgType: 'physical' });
  const cChamp = fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'crit3');
  assert.equal(cChamp.length, 1, 'TeamRoom crit3 on champ');
  assert.ok(cChamp[0].dmg > 0, 'TeamRoom crit3 champ dmg > 0');

  // Non-champ target crit3 ([B2] hoisted critReportDmg check)
  const unit = { id: 'u_crit', etype: 'unit', utype: 'minion', kind: 'melee', team: 'red', x: 3120, y: 3000, hp: 500, maxHp: 500, armor: 0, mr: 0, alive: true, hitSeq: 0, gold: 20, xp: 30 };
  room.units.set(unit.id, unit);
  blue._atkCount = 2;
  blueCli.sent.length = 0;
  room._dealDamage(blue, unit, 100, { kind: 'atk', dmgType: 'physical' });
  const cUnit = fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'crit3' && p.id === 'u_crit');
  assert.equal(cUnit.length, 1, 'TeamRoom crit3 on non-champ unit');
  assert.ok(cUnit[0].dmg > 0, 'TeamRoom crit3 non-champ dmg > 0');
  room.units.delete(unit.id);

  // 3b. lifeline (<30% HP, 45s CD)
  equipRoom(room, red, ['guardian_backup']);
  red.hp = red.maxHp * 0.35;
  red._lifelineCd = 0;
  blueCli.sent.length = 0;
  room._dealDamage(blue, red, red.maxHp * 0.2, { kind: 'atk', dmgType: 'physical' });
  assert.equal(fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'lifeline' && p.ms === 3000).length, 1, 'TeamRoom lifeline emitted');
  blueCli.sent.length = 0;
  room._dealDamage(blue, red, 50, { kind: 'atk', dmgType: 'physical' });
  assert.equal(fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'lifeline').length, 0, 'TeamRoom lifeline respects 45s CD');

  // 3c. thorns (throttled >= 250ms) + FoW bush-hidden defender strips sid/x0/y0 ([B3])
  equipRoom(room, red, ['thornmail_rack']);
  red.hp = red.maxHp; blue.hp = blue.maxHp;
  red._thornsFxAt = 0;
  blueCli.sent.length = 0;
  room._dealDamage(blue, red, 120, { kind: 'atk', dmgType: 'physical' });
  const th1 = fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'thorns');
  assert.equal(th1.length, 1, 'TeamRoom thorns emitted');
  assert.ok(Number.isFinite(th1[0].x0) && Number.isFinite(th1[0].y0) && th1[0].dmg > 0, 'TeamRoom visible thorns carries x0/y0/dmg');
  blueCli.sent.length = 0;
  room._dealDamage(blue, red, 120, { kind: 'atk', dmgType: 'physical' });
  assert.equal(fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'thorns').length, 0, 'TeamRoom thorns throttled <250ms');

  // Hidden bush defender thorns -> blue receives thorns with sid/x0/y0 stripped!
  advance(300);
  red.x = MID_BUSH.x; red.y = MID_BUSH.y; red.revealUntil = 0;
  blue.x = MID_BUSH.x + 550; blue.y = MID_BUSH.y;
  room._updateBushes();
  assert.equal(room.canSee('blue', red, fakeNow), false, 'Precondition: blue cannot see bush-hidden red defender');
  blueCli.sent.length = 0;
  room._dealDamage(blue, red, 120, { kind: 'skill', dmgType: 'magic' });
  const thFow = fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'thorns');
  assert.equal(thFow.length, 1, 'TeamRoom FoW thorns still delivered to victim team');
  assert.equal(thFow[0].sid, undefined, 'TeamRoom FoW thorns strips hidden defender sid');
  assert.equal(thFow[0].x0, undefined, 'TeamRoom FoW thorns strips hidden defender x0');
  assert.equal(thFow[0].y0, undefined, 'TeamRoom FoW thorns strips hidden defender y0');

  // Restore open positions
  blue.x = 3000; blue.y = 3000; red.x = 3150; red.y = 3000;
  room._updateBushes();

  // 3d. frost, grievous, execute, anti_shield, overclock
  equipRoom(room, blue, ['frost_cache', 'grievous_linter', 'gauntlet', 'shield_breaker', 'stackoverflow']);
  red.hp = red.maxHp;
  red._frostFxAt = 0; red._grievFxAt = 0; red._grievousUntil = 0; red._overclockFxAt = 0;
  blueCli.sent.length = 0;
  room._dealDamage(blue, red, 100, { kind: 'skill', dmgType: 'magic' });
  assert.equal(fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'frost' && p.ms === 1500).length, 1, 'TeamRoom frost emitted');
  assert.equal(fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'grievous' && p.ms === 3000).length, 1, 'TeamRoom grievous emitted');
  assert.ok(hasTok(room._buffTags(red, fakeNow), 'grievous'), 'TeamRoom buffs contains grievous');
  assert.equal(fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'overclock').length, 1, 'TeamRoom overclock emitted on skill >50% HP');

  // Basic attack must NOT emit overclock ([B2])
  advance(700);
  red.hp = red.maxHp;
  blueCli.sent.length = 0;
  room._dealDamage(blue, red, 60, { kind: 'atk', dmgType: 'physical' });
  assert.equal(fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'overclock').length, 0, 'TeamRoom overclock NOT emitted on basic attack');

  // execute (<35% HP) + anti_shield (broke: true)
  red.hp = red.maxHp * 0.28;
  red.shields = [{ amt: 40, until: fakeNow + 3000 }];
  red._execFxAt = 0; red._antiShFxAt = 0;
  blueCli.sent.length = 0;
  room._dealDamage(blue, red, 100, { kind: 'atk', dmgType: 'physical' });
  assert.equal(fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'execute').length, 1, 'TeamRoom execute emitted <35% HP');
  assert.equal(fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'anti_shield' && p.broke === true).length, 1, 'TeamRoom anti_shield broke:true emitted');

  // Hidden-bush attacker procs frost/grievous on visible blue -> blue gets proc with sid stripped
  advance(1600);
  equipRoom(room, red, ['frost_cache', 'grievous_linter']);
  red.x = MID_BUSH.x; red.y = MID_BUSH.y; red.revealUntil = 0;
  blue.x = MID_BUSH.x + 550; blue.y = MID_BUSH.y; blue.hp = blue.maxHp;
  room._updateBushes();
  assert.equal(room.canSee('blue', red, fakeNow), false, 'Precondition: blue cannot see bush-hidden red attacker');
  blue._frostFxAt = 0; blue._grievFxAt = 0; blue._grievousUntil = 0;
  blueCli.sent.length = 0;
  room._dealDamage(red, blue, 80, { kind: 'skill', dmgType: 'magic' });
  const fFow = fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'frost');
  const gFow = fxOf(blueCli.sent, (p) => p.k === 'itemProc' && p.proc === 'grievous');
  assert.equal(fFow.length, 1, 'TeamRoom FoW frost delivered to blue');
  assert.equal(fFow[0].sid, undefined, 'TeamRoom FoW frost strips hidden attacker sid');
  assert.equal(gFow.length, 1, 'TeamRoom FoW grievous delivered to blue');
  assert.equal(gFow[0].sid, undefined, 'TeamRoom FoW grievous strips hidden attacker sid');
}

{
  // OfflineSim parity for all 7 item passives + overclock + [B2] skill non-crit gate
  const { sim, emitted } = makeOfflineSim({ champ: 'sprint' });
  const me = sim.state.champions.get(sim.localId);
  const foe = [...sim.state.champions.values()].find((c) => c.team !== me.team);
  me.x = 3000; me.y = 3000; foe.x = 3120; foe.y = 3000;

  // crit3 basic attack vs skill non-crit ([B2])
  equipOffline(sim, me, ['crit_compiler', 'stackoverflow']);
  me._atkCount = 2;
  emitted.length = 0;
  sim._damage(foe, 100, me, false, false, 'physical', { kind: 'skill', slot: 'q' });
  assert.equal(fxOf(emitted, (p) => p.k === 'itemProc' && (p.proc === 'crit' || p.proc === 'crit3')).length, 0, 'OfflineSim [B2] skill hit NEVER crits');
  assert.equal(fxOf(emitted, (p) => p.k === 'itemProc' && p.proc === 'overclock').length, 1, 'OfflineSim overclock emitted on skill >50% HP');

  emitted.length = 0;
  sim._damage(foe, 100, me, false, false, 'physical', { kind: 'atk', slot: 'aa' });
  assert.equal(fxOf(emitted, (p) => p.k === 'itemProc' && p.proc === 'crit3' && p.dmg > 0).length, 1, 'OfflineSim crit3 emitted on 3rd basic attack');
  assert.equal(fxOf(emitted, (p) => p.k === 'itemProc' && p.proc === 'overclock').length, 0, 'OfflineSim overclock NOT emitted on basic attack');

  // Non-champ minion crit3
  const minion = { id: 'm_crit', kind: 'melee', team: foe.team, x: 3100, y: 3000, hp: 400, maxHp: 400, armor: 0, mr: 0, alive: true };
  sim.state.units.set(minion.id, minion);
  me._atkCount = 2;
  emitted.length = 0;
  sim._damage(minion, 80, me, false, false, 'physical', { kind: 'atk', slot: 'aa' });
  assert.equal(fxOf(emitted, (p) => p.k === 'itemProc' && p.proc === 'crit3' && p.id === 'm_crit' && p.dmg > 0).length, 1, 'OfflineSim crit3 emitted on non-champ');
  sim.state.units.delete(minion.id);

  // lifeline, thorns, grievous, execute, anti_shield
  equipOffline(sim, foe, ['guardian_backup', 'thornmail_rack']);
  equipOffline(sim, me, ['grievous_linter', 'gauntlet', 'shield_breaker']);
  foe.hp = foe.maxHp * 0.32; foe._lifelineCd = 0; foe._thornsFxAt = 0; foe._grievousUntil = 0; foe._grievFxAt = 0;
  foe.shield = 30;
  emitted.length = 0;
  sim._damage(foe, foe.maxHp * 0.20, me, false, false, 'physical', { kind: 'atk', slot: 'aa' });
  assert.equal(fxOf(emitted, (p) => p.k === 'itemProc' && p.proc === 'lifeline' && p.ms === 3000).length, 1, 'OfflineSim lifeline emitted');
  assert.equal(fxOf(emitted, (p) => p.k === 'itemProc' && p.proc === 'thorns' && p.dmg > 0).length, 1, 'OfflineSim thorns emitted');
  assert.equal(fxOf(emitted, (p) => p.k === 'itemProc' && p.proc === 'grievous' && p.ms === 3000).length, 1, 'OfflineSim grievous emitted');
  assert.equal(fxOf(emitted, (p) => p.k === 'itemProc' && p.proc === 'execute').length, 1, 'OfflineSim execute emitted');
  assert.equal(fxOf(emitted, (p) => p.k === 'itemProc' && p.proc === 'anti_shield').length, 1, 'OfflineSim anti_shield emitted on lifeline shield chip');

  // Shatter remaining shield cleanly with anti_shield -> broke: true
  foe.shield = 30; foe._antiShFxAt = 0;
  emitted.length = 0;
  sim._damage(foe, 100, me, false, false, 'physical', { kind: 'atk', slot: 'aa' });
  assert.equal(fxOf(emitted, (p) => p.k === 'itemProc' && p.proc === 'anti_shield' && p.broke === true).length, 1, 'OfflineSim anti_shield broke:true emitted');
  sim._champTick(foe, 0.05);
  assert.ok(hasTok(foe.buffs, 'grievous'), 'OfflineSim buffs contains grievous');

  // frost via skill cast
  equipOffline(sim, me, ['frost_cache']);
  foe.hp = foe.maxHp; foe.x = me.x + 60; foe.y = me.y; foe._frostFxAt = 0;
  me.mana = me.maxMana; me.cdQ = 0; me.ranks.q = Math.max(1, me.ranks.q || 0);
  emitted.length = 0;
  sim._cast(me, { slot: 'q', x: foe.x, y: foe.y });
  sim.update(16, advance(16));
  assert.equal(fxOf(emitted, (p) => p.k === 'itemProc' && p.proc === 'frost' && p.ms === 1500).length, 1, 'OfflineSim frost emitted on skill hit');
}

// =========================================================================
// 4. All 3 Code Augment Procs + [B1] overload+chain_reaction Race + FoW Targets
// =========================================================================
{
  const { room, addClient, startPlaying } = makeHeadlessRoom({ botCount: 0 });
  const { client: blueCli } = addClient('p_blue', { name: 'BlueP', team: 'blue', champ: 'sprint' });
  const { client: red1Cli } = addClient('p_red1', { name: 'Red1', team: 'red', champ: 'pixel' });
  addClient('p_blue2', { name: 'Blue2', team: 'blue', champ: 'stack' });
  addClient('p_red2', { name: 'Red2', team: 'red', champ: 'ops' });
  // Ensure deterministic champion picks before _startPlaying materializes champions
  const slBlue = room.slots.get('p_blue');
  if (slBlue) { slBlue.s.champ = 'sprint'; slBlue.s.locked = true; }
  startPlaying(fakeNow);

  const blue = room.champs.get('p_blue');
  const blue2 = room.champs.get('p_blue2');
  const red1 = room.champs.get('p_red1');
  const red2 = room.champs.get('p_red2');
  assert.equal(blue.team, 'blue', 'p_blue on blue');
  assert.equal(blue.champ, 'sprint', 'p_blue is sprint');
  assert.equal(red1.team, 'red', 'p_red1 on red');
  assert.equal(red2.team, 'red', 'p_red2 on red');
  blue2.x = 380; blue2.y = 5620; // keep parked at blue fountain away from river vision
  blue.x = 3000; blue.y = 3000; blue.mana = blue.maxMana;
  red1.x = 3200; red1.y = 3000; // inside Sprint Q radius 260
  red2.x = 3310; red2.y = 3000; // outside Sprint Q radius 260, within 140px of red1

  // [B1] Combined overload + chain_reaction on cast #4 with instant AoE skill (Sprint Q)!
  blue.augments = ['overload', 'chain_reaction'];
  blue._castCount = 3;
  blue._augCd = { chain_reaction: fakeNow + 6000 }; // on CD, so overload bypasses it and resets _overloadCast synchronously!
  blue.cd.q = 0; blue.ranks.q = Math.max(1, blue.ranks.q || 0);
  blueCli.sent.length = 0;
  assert.equal(room._doCast('p_blue', { slot: 'q', x: red1.x, y: red1.y }), true, 'TeamRoom Sprint Q cast #4 succeeds');
  const ovEv = fxOf(blueCli.sent, (p) => p.k === 'augProc' && p.aug === 'overload');
  const crEv = fxOf(blueCli.sent, (p) => p.k === 'augProc' && p.aug === 'chain_reaction');
  assert.equal(ovEv.length, 1, 'TeamRoom [B1] overload emitted even when synchronous chain_reaction resets _overloadCast');
  assert.equal(crEv.length, 1, 'TeamRoom chain_reaction emitted on cast #4');
  assert.equal(crEv[0].cascade, true, 'TeamRoom chain_reaction reports cascade:true on overload');
  assert.ok(crEv[0].targets.some((t) => t.id === 'p_red2'), 'TeamRoom chain_reaction includes visible secondary target');

  // FoW filtering of bush-hidden secondary chain_reaction target
  blue.x = MID_BUSH.x + 260; blue.y = MID_BUSH.y;
  red1.x = MID_BUSH.x + 110; red1.y = MID_BUSH.y; // outside bush, visible to blue
  red2.x = MID_BUSH.x; red2.y = MID_BUSH.y; red2.revealUntil = 0; // inside bush, within 140px of red1, invisible to blue!
  room._updateBushes();
  assert.equal(room.canSee('blue', red1, fakeNow), true, 'Precondition: blue sees primary target red1');
  assert.equal(room.canSee('blue', red2, fakeNow), false, 'Precondition: blue cannot see bush-hidden secondary red2');
  blue._augCd.chain_reaction = 0;
  blueCli.sent.length = 0; red1Cli.sent.length = 0;
  room._dealDamage(blue, red1, 80, { kind: 'skill', dmgType: 'magic' });
  const crBlue = fxOf(blueCli.sent, (p) => p.k === 'augProc' && p.aug === 'chain_reaction');
  const crRed = fxOf(red1Cli.sent, (p) => p.k === 'augProc' && p.aug === 'chain_reaction');
  assert.equal(crBlue.length, 1, 'TeamRoom chain_reaction delivered to blue');
  assert.ok(!crBlue[0].targets.some((t) => t.id === 'p_red2'), 'TeamRoom FoW filters bush-hidden secondary target from blue');
  assert.ok(crRed[0].targets.some((t) => t.id === 'p_red2'), 'TeamRoom red team still sees its own ally in targets');

  // last_stand (<30% HP) + buffs tag
  blue.x = 3000; blue.y = 3000; red1.x = 3100; red1.y = 3000;
  red1.augments = ['last_stand'];
  red1._augCd = {}; red1._lastStandUntil = 0;
  red1.hp = red1.maxHp * 0.35;
  blueCli.sent.length = 0;
  room._dealDamage(blue, red1, red1.maxHp * 0.2, { kind: 'atk', dmgType: 'physical' });
  assert.equal(fxOf(blueCli.sent, (p) => p.k === 'augProc' && p.aug === 'last_stand' && p.ms === 3000).length, 1, 'TeamRoom last_stand emitted');
  assert.ok(hasTok(room._buffTags(red1, fakeNow), 'lastStand'), 'TeamRoom buffs contains lastStand');
}

{
  // OfflineSim parity for overload + chain_reaction + last_stand
  const { sim, emitted } = makeOfflineSim({ champ: 'sprint' });
  const me = sim.state.champions.get(sim.localId);
  const foes = [...sim.state.champions.values()].filter((c) => c.team !== me.team);
  const f1 = foes[0], f2 = foes[1];
  me.x = 3000; me.y = 3000; me.mana = me.maxMana; me.cdQ = 0; me.ranks.q = Math.max(1, me.ranks.q || 0);
  f1.x = 3200; f1.y = 3000; f2.x = 3310; f2.y = 3000;
  me.augments = ['overload', 'chain_reaction'];
  me._castCount = 3;
  me._augCd = { chain_reaction: sim.t + 6000 };
  emitted.length = 0;
  sim._cast(me, { slot: 'q', x: f1.x, y: f1.y });
  sim.update(16, advance(16));
  assert.equal(fxOf(emitted, (p) => p.k === 'augProc' && p.aug === 'overload').length, 1, 'OfflineSim overload emitted on cast #4');
  const cr = fxOf(emitted, (p) => p.k === 'augProc' && p.aug === 'chain_reaction');
  assert.equal(cr.length, 1, 'OfflineSim chain_reaction emitted on cast #4');
  assert.equal(cr[0].cascade, true, 'OfflineSim chain_reaction cascade:true');
  assert.ok(cr[0].targets.length >= 1, 'OfflineSim chain_reaction populates targets');

  f1.augments = ['last_stand'];
  f1._augCd = {}; f1._lastStandUntil = 0;
  f1.hp = f1.maxHp * 0.34;
  emitted.length = 0;
  sim._damage(f1, f1.maxHp * 0.18, me, false, false, 'physical', { kind: 'atk' });
  assert.equal(fxOf(emitted, (p) => p.k === 'augProc' && p.aug === 'last_stand' && p.ms === 3000).length, 1, 'OfflineSim last_stand emitted');
  sim._champTick(f1, 0.05);
  assert.ok(hasTok(f1.buffs, 'lastStand'), 'OfflineSim buffs contains lastStand');
}

// =========================================================================
// 5. 3 Missing CC Statuses (airborne, poly, ground) & cc:air Detection
// =========================================================================
{
  const { room, addClient, startPlaying } = makeHeadlessRoom({ botCount: 0 });
  const { client: blueCli } = addClient('p_blue', { name: 'BlueP', team: 'blue', champ: 'stack' });
  addClient('p_red', { name: 'RedP', team: 'red', champ: 'pixel' });
  startPlaying(fakeNow);
  const blue = room.champs.get('p_blue');
  const red = room.champs.get('p_red');
  blue.x = 3000; blue.y = 3000; red.x = 3120; red.y = 3000;

  blueCli.sent.length = 0;
  room.cc.apply(red, 'airborne', { ms: 900 }, fakeNow, blue);
  room.cc.apply(red, 'poly', { ms: 900 }, fakeNow, blue);
  room.cc.apply(red, 'ground', { ms: 900 }, fakeNow, blue);
  const tags = room._buffTags(red, fakeNow);
  assert.ok(hasTok(tags, 'cc:air'), 'TeamRoom airborne emits cc:air');
  assert.ok(hasTok(tags, 'cc:poly'), 'TeamRoom poly emits cc:poly');
  assert.ok(hasTok(tags, 'cc:ground'), 'TeamRoom ground emits cc:ground');
  assert.ok(fxOf(blueCli.sent, (p) => p.k === 'cc' && p.type === 'airborne').length >= 1, 'TeamRoom cc airborne fx');
  assert.ok(fxOf(blueCli.sent, (p) => p.k === 'cc' && p.type === 'poly').length >= 1, 'TeamRoom cc poly fx');
  assert.ok(fxOf(blueCli.sent, (p) => p.k === 'cc' && p.type === 'ground').length >= 1, 'TeamRoom cc ground fx');

  assert.deepEqual(parseCcTags('cc:air'), ['airborne'], 'parseCcTags maps cc:air -> airborne');
  const champsSrc = fs.readFileSync(new URL('../../src/three/units/champions.js', import.meta.url), 'utf8');
  const procSrc = fs.readFileSync(new URL('../../src/three/units/proc-anim.js', import.meta.url), 'utf8');
  assert.ok(champsSrc.includes("'cc:air'"), 'champions.js matches cc:air');
  assert.ok(procSrc.includes("'cc:air'"), 'proc-anim.js matches cc:air');
}

// =========================================================================
// 6. Gold Message Additive Fields (id, src) in TeamRoom & OfflineSim
// =========================================================================
{
  const { room, addClient, startPlaying } = makeHeadlessRoom({ botCount: 0 });
  const { client: blueCli } = addClient('p_blue', { name: 'BlueP', team: 'blue', champ: 'stack' });
  startPlaying(fakeNow);
  const blue = room.champs.get('p_blue');
  blue.x = 3000; blue.y = 3000;

  const minion = { id: 'u_m1', etype: 'unit', utype: 'minion', kind: 'melee', team: 'red', x: 3060, y: 3000, hp: 10, maxHp: 300, armor: 0, mr: 0, alive: true, hitSeq: 0, gold: 21, xp: 30 };
  const monster = { id: 'u_j1', etype: 'unit', utype: 'monster', kind: 'small', team: 'neutral', campId: 'b_small', x: 3060, y: 3000, hp: 10, maxHp: 300, armor: 0, mr: 0, alive: true, hitSeq: 0, gold: 45, xp: 50 };
  room.units.set(minion.id, minion);
  room.units.set(monster.id, monster);

  blueCli.sent.length = 0;
  room._dealDamage(blue, minion, 50, { kind: 'atk', trueDmg: true });
  room._dealDamage(blue, monster, 50, { kind: 'atk', trueDmg: true });
  const goldMsgs = blueCli.sent.filter((e) => e.type === 'gold').map((e) => e.payload);
  assert.ok(goldMsgs.some((g) => g.id === 'p_blue' && g.src === 'minion' && g.n > 0), 'TeamRoom minion gold has id + src:minion');
  assert.ok(goldMsgs.some((g) => g.id === 'p_blue' && g.src === 'monster' && g.n > 0), 'TeamRoom monster gold has id + src:monster');
}

{
  const { sim, emitted } = makeOfflineSim({ champ: 'stack' });
  const me = sim.state.champions.get(sim.localId);
  me.x = 3000; me.y = 3000;
  const minion = { id: 'om_1', kind: 'melee', team: 'red', x: 3050, y: 3000, hp: 10, maxHp: 300, armor: 0, mr: 0, alive: true, _spec: { gold: 21, xp: 30 } };
  const monster = { id: 'oj_1', kind: 'small', team: 'neutral', campId: 'b_small', x: 3050, y: 3000, hp: 10, maxHp: 300, armor: 0, mr: 0, alive: true, _spec: { gold: 45, xp: 50 } };
  sim.state.units.set(minion.id, minion);
  sim.state.units.set(monster.id, monster);
  emitted.length = 0;
  sim._kill(minion, me);
  sim._kill(monster, me);
  const goldMsgs = emitted.filter((e) => e.type === 'gold').map((e) => e.payload);
  assert.ok(goldMsgs.some((g) => g.id === sim.localId && g.src === 'minion' && g.n > 0), 'OfflineSim minion gold has id + src:minion');
  assert.ok(goldMsgs.some((g) => g.id === sim.localId && g.src === 'monster' && g.n > 0), 'OfflineSim monster gold has id + src:monster');
}

// =========================================================================
// 7. 3D/2D Module Contracts, WebGL Leak Caps & Zero-Emoji Static Audit
// =========================================================================
{
  // Functional check on createStatusFx (including [B3] FoW-stripped thorns)
  const calls = [];
  const kitStub = {
    ring: (...a) => calls.push(['ring', ...a]),
    hex: (...a) => calls.push(['hex', ...a]),
    sparks: (...a) => calls.push(['sparks', ...a]),
    line: (...a) => calls.push(['line', ...a]),
    flash() {}, cross() {}, rays() {}, drops() {}, ticks() {}, chev() {},
    steam() {}, pin() {}, pings() {}, shards() {}, blot() {}, spiral() {}, shape() {},
    pulseRim: (...a) => calls.push(['rim', ...a]),
    light() {}, shake() {},
  };
  const sf = createStatusFx({
    pos: () => ({ x: 1000, y: 1000 }),
    kit: kitStub,
    floatNumber: (...a) => calls.push(['num', ...a]),
    suppressHpNum: (...a) => calls.push(['sup', ...a]),
  });
  assert.equal(sf.handle({ k: 'itemAct', item: 'stasis', id: 'c1', x: 1000, y: 1000 }), true);
  assert.equal(sf.handle({ k: 'itemAct', item: 'cleanse', id: 'c1', x: 1000, y: 1000 }), true);
  assert.equal(sf.handle({ k: 'itemAct', item: 'veil', id: 'c1', x: 1000, y: 1000 }), true);
  assert.equal(sf.handle({ k: 'itemProc', proc: 'crit3', sid: 'c1', id: 'c2', x: 1000, y: 1000, dmg: 380 }), true);
  assert.ok(calls.some((c) => c[0] === 'num' && c[4] === '380!' && c[6]?.style === 'crit'), 'statusfx spawns bold CRIT! number');
  assert.ok(calls.some((c) => c[0] === 'sup' && c[1] === 'c2'), 'statusfx suppresses duplicate hp number on crit');
  // [B3] Stripped FoW thorns payload (no sid/x0/y0) -> must NOT draw any line segment!
  calls.length = 0;
  assert.equal(sf.handle({ k: 'itemProc', proc: 'thorns', id: 'c2', x: 1000, y: 1000, dmg: 20 }), true);
  assert.ok(!calls.some((c) => c[0] === 'line'), '[B3] FoW-stripped thorns spawns zero lightning/line segments');
  assert.ok(calls.some((c) => c[0] === 'sparks'), '[B3] FoW-stripped thorns still plays attacker sparks');
  assert.equal(sf.onCc({ type: 'airborne', id: 'c1', x: 1000, y: 1000, ms: 750 }), true);
  assert.equal(sf.onCc({ type: 'poly', id: 'c1', x: 1000, y: 1000 }), true);
  assert.equal(sf.onCc({ type: 'ground', id: 'c1', x: 1000, y: 1000 }), true);
  sf.dispose();

  // AudioManager 6 new cues
  for (const fn of ['itemStasis', 'itemCleanse', 'itemVeil', 'critHit', 'shieldBreak', 'coinCollect']) {
    assert.equal(typeof AudioManager[fn], 'function', `AudioManager.${fn} exists`);
  }

  // Static audit of new/upgraded 3D VFX modules (zero raw emojis, bounded caps, dispose())
  const auditPaths = [
    '../../src/three/fx/battlefield.js',
    '../../src/three/fx/statusfx.js',
    '../../src/three/fx/vfx-kit/VfxShaders.js',
    '../../src/three/world/epics.js',
    '../../src/three/world/lights.js',
  ];
  for (const rel of auditPaths) {
    const src = fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.ok(!/[\p{Extended_Pictographic}\uFE0F]/u.test(src), `Zero raw Unicode emojis in ${rel}`);
  }
  const bfSrc = fs.readFileSync(new URL('../../src/three/fx/battlefield.js', import.meta.url), 'utf8');
  assert.ok(bfSrc.includes('MAX_DECALS = 16'), 'battlefield decal cap <= 16');
  assert.ok(bfSrc.includes('MAX_COINS = 24'), 'battlefield coin cap <= 24');
  assert.ok(bfSrc.includes('MAX_WEAPON_TRAILS = 6'), 'battlefield weapon trail cap <= 6');
  assert.ok(bfSrc.includes('function dispose()'), 'battlefield implements dispose()');

  const shadersSrc = fs.readFileSync(new URL('../../src/three/fx/vfx-kit/VfxShaders.js', import.meta.url), 'utf8');
  assert.ok(shadersSrc.includes('export function createScorchDecalMaterial'), 'VfxShaders exports createScorchDecalMaterial');

  const mobaFxSrc = fs.readFileSync(new URL('../../src/entities/moba/MobaFx.js', import.meta.url), 'utf8');
  assert.ok(mobaFxSrc.includes('crit:') && mobaFxSrc.includes('itemAct(m)') && mobaFxSrc.includes('itemProc(m)') && mobaFxSrc.includes('augProc(m)'), 'MobaFx has 2D parity handlers');

  const sceneSrc = fs.readFileSync(new URL('../../src/scenes/TeamModeScene.js', import.meta.url), 'utf8');
  assert.ok(sceneSrc.includes("case 'itemAct':") && sceneSrc.includes('this.fx.itemAct?.(m)'), 'TeamModeScene forwards itemAct to MobaFx');
  assert.ok(sceneSrc.includes("case 'itemProc':") && sceneSrc.includes('this.fx.itemProc?.(m)'), 'TeamModeScene forwards itemProc to MobaFx');
  assert.ok(sceneSrc.includes("case 'augProc':") && sceneSrc.includes('this.fx.augProc?.(m)'), 'TeamModeScene forwards augProc to MobaFx');
  assert.ok(sceneSrc.includes('this.fx.gold(m.x, m.y, Math.round(m.n), recipientId)'), 'TeamModeScene forwards gold recipientId to MobaFx');

  const champViewSrc = fs.readFileSync(new URL('../../src/entities/moba/ChampionView.js', import.meta.url), 'utf8');
  assert.ok(champViewSrc.includes('this.bountyBadge') && champViewSrc.includes('this._stasis') && champViewSrc.includes('this._grievousMark') && champViewSrc.includes('this._lastStand'), 'ChampionView preserves Bounty pill + Spec B indicators');
}

// =========================================================================
// 7. Round 8 Announce Metadata Parity (TeamRoom + OfflineSim), Fanfares, i18n & Structures Beacon
// =========================================================================
{
  const REQUIRED_ANN_FIELDS = ['cue', 'team', 'title', 'sub', 'color', 'killerId', 'killerName', 'killerChamp', 'victimName', 'victimChamp', 'multiCount', 'streak', 'bounty'];
  const assertAnnMeta = (ev, label) => {
    assert.ok(ev, `${label}: announce emitted`);
    for (const k of REQUIRED_ANN_FIELDS) {
      assert.ok(k in ev, `${label}: missing field ${k}`);
    }
    assert.equal(/[^\x00-\x7f]/.test(String(ev.title || '')), false, `${label}: title must be pure ASCII`);
    assert.equal(/[^\x00-\x7f]/.test(String(ev.sub || '')), false, `${label}: sub must be pure ASCII`);
  };

  // 7a. Server TeamRoom structured announce parity
  const { room, broadcasts, addClient, startPlaying } = makeHeadlessRoom({});
  addClient('kb', { name: 'BlueCarry', team: 'blue', champ: 'zero' });
  startPlaying(fakeNow);
  const killer = room.champs.get('kb');
  const victims = [...room.champs.values()].filter((c) => c.team !== killer.team);
  assert.equal(victims.length, 5, 'TeamRoom has 5 opposing champions for penta/ace parity check');
  const srvAnns = () => broadcasts.filter((b) => b.type === 'announce').map((b) => b.payload);

  broadcasts.length = 0;
  room._onChampDeath(victims[0], killer, fakeNow);
  const srvFb = srvAnns().find((a) => a.cue === 'first_blood');
  assertAnnMeta(srvFb, 'TeamRoom first_blood');
  assert.equal(srvFb.killerId, 'kb');
  assert.equal(srvFb.killerChamp, 'zero');
  assert.equal(srvFb.victimChamp, victims[0].champ);
  assert.equal(srvFb.multiCount, 1);
  assert.ok(srvFb.bounty > 0, 'TeamRoom first_blood includes FIRST_BLOOD_BONUS bounty');

  for (let i = 1; i < 5; i++) {
    advance(2000);
    room._onChampDeath(victims[i], killer, fakeNow);
  }
  for (const [cue, mc] of [['double', 2], ['triple', 3], ['quadra', 4], ['penta', 5]]) {
    const ev = srvAnns().find((a) => a.cue === cue);
    assertAnnMeta(ev, `TeamRoom ${cue}`);
    assert.equal(ev.multiCount, mc, `TeamRoom ${cue} multiCount === ${mc}`);
    assert.equal(ev.killerChamp, 'zero');
  }
  const srvStreak = srvAnns().find((a) => a.cue === 'streak');
  assertAnnMeta(srvStreak, 'TeamRoom streak');
  assert.ok(srvStreak.streak >= 3, 'TeamRoom streak carries streak >= 3');
  const srvAce = srvAnns().find((a) => a.cue === 'ace');
  assertAnnMeta(srvAce, 'TeamRoom ace');
  assert.equal(srvAce.multiCount, 5, 'TeamRoom penta-ace carries multiCount === 5');

  victims[0].dead = false; victims[0].hp = victims[0].maxHp; victims[0].streak = 4;
  broadcasts.length = 0;
  advance(2000);
  room._onChampDeath(victims[0], killer, fakeNow);
  const srvSd = srvAnns().find((a) => a.cue === 'shutdown');
  assertAnnMeta(srvSd, 'TeamRoom shutdown');
  assert.equal(srvSd.streak, 4, 'TeamRoom shutdown carries victim streak');
  assert.ok(srvSd.bounty > 0, 'TeamRoom shutdown carries bounty > 0');
  room.onDispose();

  // 7b. OfflineSim structured announce parity
  const { sim, emitted } = makeOfflineSim({ champ: 'zero', name: 'BlueCarry' });
  const me = sim.state.champions.get(sim.localId);
  const reds = [...sim.state.champions.values()].filter((c) => c.team === 'red');
  const offAnns = () => emitted.filter((e) => e.type === 'announce').map((e) => e.payload);

  emitted.length = 0;
  sim._kill(reds[0], me);
  const offFb = offAnns().find((a) => a.cue === 'first_blood');
  assertAnnMeta(offFb, 'OfflineSim first_blood');
  assert.equal(offFb.color, srvFb.color, 'OfflineSim first_blood color matches TeamRoom');
  assert.ok(offFb.sub.includes('found the first bug in'), 'OfflineSim first_blood copy matches TeamRoom');
  assert.equal(offFb.killerChamp, 'zero');
  assert.equal(offFb.victimChamp, reds[0].champ);
  assert.equal(offFb.bounty, srvFb.bounty, 'OfflineSim first_blood bounty matches TeamRoom');

  for (let i = 1; i < 5; i++) {
    sim.t = advance(2000);
    sim._kill(reds[i], me);
  }
  for (const [cue, mc] of [['double', 2], ['triple', 3], ['quadra', 4], ['penta', 5]]) {
    const ev = offAnns().find((a) => a.cue === cue);
    assertAnnMeta(ev, `OfflineSim ${cue}`);
    assert.equal(ev.multiCount, mc, `OfflineSim ${cue} multiCount === ${mc}`);
  }
  const offStreak = offAnns().find((a) => a.cue === 'streak');
  assertAnnMeta(offStreak, 'OfflineSim streak');
  const offAce = offAnns().find((a) => a.cue === 'ace');
  assertAnnMeta(offAce, 'OfflineSim ace');
  assert.equal(offAce.multiCount, 5, 'OfflineSim penta-ace matches TeamRoom multiCount === 5');

  sim._respawn(reds[0]);
  reds[0]._streak = 4;
  emitted.length = 0;
  sim.t = advance(2000);
  sim._kill(reds[0], me);
  const offSd = offAnns().find((a) => a.cue === 'shutdown');
  assertAnnMeta(offSd, 'OfflineSim shutdown');
  assert.equal(offSd.streak, 4);
  assert.equal(offSd.bounty, srvSd.bounty, 'OfflineSim shutdown bounty matches TeamRoom');
  assert.equal(offSd.color, srvSd.color, 'OfflineSim shutdown color matches TeamRoom');

  // 7c. AudioManager escalating fanfares headless safety
  assert.doesNotThrow(() => AudioManager.announcer('streak', { streak: 5 }), 'AudioManager streak fanfare headless safe');
  assert.doesNotThrow(() => AudioManager.announcer('shutdown', { bounty: 600 }), 'AudioManager shutdown fanfare headless safe');
  assert.doesNotThrow(() => AudioManager.announcer('penta'), 'AudioManager penta fanfare headless safe');
  assert.doesNotThrow(() => AudioManager.announcer('ace', { ally: true }), 'AudioManager allied ace fanfare headless safe');
  assert.doesNotThrow(() => AudioManager.announcer('ace', { enemy: true }), 'AudioManager enemy ace fanfare headless safe');

  // 7d. EN/VI ann.* i18n parity & pure ASCII
  const i18nSrc = fs.readFileSync(new URL('../../src/core/I18n.js', import.meta.url), 'utf8');
  const viRaw = fs.readFileSync(new URL('../../assets/locales/vi.json', import.meta.url), 'utf8');
  assert.equal(/[^\x00-\x7f]/.test(i18nSrc), false, 'I18n.js must stay pure ASCII');
  assert.equal(/[^\x00-\x7f]/.test(viRaw), false, 'vi.json must stay pure ASCII');
  const vi = JSON.parse(viRaw);
  for (const key of ['ann.firstBlood', 'ann.double', 'ann.triple', 'ann.quadra', 'ann.penta', 'ann.shutdown', 'ann.ace']) {
    assert.ok(i18nSrc.includes(`'${key}':`), `I18n.js defines ${key}`);
    assert.ok(typeof vi[key] === 'string' && vi[key].length > 0, `vi.json defines ${key}`);
  }

  // 7e. structures.js holographic beacon InstancedMesh disposal contract & zero raw emojis across Round 8 3D files
  const structSrc = fs.readFileSync(new URL('../../src/three/units/structures.js', import.meta.url), 'utf8');
  assert.ok(structSrc.includes('export function disposeStructures'), 'structures.js exports disposeStructures()');
  assert.ok(structSrc.includes('new THREE.InstancedMesh(beaconGeo, beaconMat, MAX_BEACONS)'), 'structures.js pools holographic beacons into 1 InstancedMesh');
  assert.ok(structSrc.includes('p.beaconMesh.dispose()') && structSrc.includes('p.beaconGeo.dispose()') && structSrc.includes('p.beaconMat.dispose()'), 'disposeStructures cleans up beaconMesh, beaconGeo, and beaconMat');
  for (const rel of ['../../src/three/units/structures.js', '../../src/three/world/ground.js', '../../src/three/world/camps.js', '../../src/three/hud/feed.js']) {
    const src = fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.ok(!/[\p{Extended_Pictographic}\uFE0F]/u.test(src), `Zero raw Unicode emojis in ${rel}`);
  }
}

// =========================================================================
// 8. Round 15: 86/86 Server fx.k 3D Coverage, 7/7 Obj Builders (incl. cv), Spatial Audio & Zero Emojis
// =========================================================================
{
  // 8a. Programmatically scan EVERY fx.k emitted by TeamRoom.js + server/game/moba/*.js
  const mobaDir = new URL('../game/moba/', import.meta.url);
  const srvUrls = [new URL('../rooms/TeamRoom.js', import.meta.url)];
  for (const name of fs.readdirSync(mobaDir)) {
    if (name.endsWith('.js')) srvUrls.push(new URL(name, mobaDir));
  }
  const srvFx = new Set();
  const srvObjKinds = new Set();
  for (const u of srvUrls) {
    const src = fs.readFileSync(u, 'utf8');
    for (const m of src.matchAll(/\bk:\s*'([a-zA-Z0-9_]+)'/g)) srvFx.add(m[1]);
    for (const m of src.matchAll(/\b_fx\(\s*\{[\s\S]*?\}\s*\)/g)) {
      if (/\bk:\s*'obj'/.test(m[0])) {
        const km = m[0].match(/\bkind:\s*'([a-zA-Z0-9_]+)'/);
        if (km) srvObjKinds.add(km[1]);
      }
    }
  }
  assert.ok(srvFx.size >= 86, `Expected >= 86 server fx.k kinds, found ${srvFx.size}`);
  assert.ok(srvObjKinds.size >= 7, `Expected >= 7 server obj kinds, found ${srvObjKinds.size}`);

  // 8b. Extract every handled fx.k in 3D FX (router.js, objects.js, statusfx.js) -> assert 100% coverage!
  const routerSrc = fs.readFileSync(new URL('../../src/three/fx/router.js', import.meta.url), 'utf8');
  const objectsSrc = fs.readFileSync(new URL('../../src/three/fx/objects.js', import.meta.url), 'utf8');
  const statusSrc = fs.readFileSync(new URL('../../src/three/fx/statusfx.js', import.meta.url), 'utf8');
  const handled3d = new Set();
  for (const src of [routerSrc, objectsSrc, statusSrc]) {
    for (const m of src.matchAll(/\b(?:case\s+'([a-zA-Z0-9_]+)'|(?:m\.k|k)\s*===\s*'([a-zA-Z0-9_]+)')/g)) {
      handled3d.add(m[1] || m[2]);
    }
  }
  const hStart = statusSrc.indexOf('const H = {');
  assert.ok(hStart >= 0, 'statusfx.js declares const H = { ... }');
  const hEnd = statusSrc.indexOf('function handle(', hStart);
  const hBlock = statusSrc.slice(hStart, hEnd > hStart ? hEnd : statusSrc.length);
  for (const m of hBlock.matchAll(/^\s{2,4}([a-zA-Z0-9_]+)\s*(?:\([^)]*\)\s*\{|:)/gm)) {
    handled3d.add(m[1]);
  }
  const missing3d = [...srvFx].filter((k) => !handled3d.has(k)).sort();
  assert.deepEqual(missing3d, [], `All ${srvFx.size}/${srvFx.size} server fx.k must be handled in 3D FX; missing: ${missing3d.join(', ')}`);

  // 8c. Assert ALL 7 server obj kinds (barrier, beacon, cv, firewall, pin, portal, ticket) have 3D builders
  const trapsPinsSrc = fs.readFileSync(new URL('../../src/three/fx/objects/builders-traps-pins.js', import.meta.url), 'utf8');
  const wallsPortalsSrc = fs.readFileSync(new URL('../../src/three/fx/objects/builders-walls-portals.js', import.meta.url), 'utf8');
  const combinedObj3d = objectsSrc + '\n' + trapsPinsSrc + '\n' + wallsPortalsSrc;
  for (const ok of ['barrier', 'beacon', 'cv', 'firewall', 'pin', 'portal', 'ticket']) {
    assert.ok(srvObjKinds.has(ok), `server emits obj kind '${ok}'`);
    assert.ok(combinedObj3d.includes(`'${ok}'`), `3D object builders handle obj kind '${ok}'`);
  }
  assert.ok(trapsPinsSrc.includes("by === 'take'") || trapsPinsSrc.includes("'take'"), 'builders-traps-pins handles cv take burst');
  assert.ok(trapsPinsSrc.includes("by === 'deny'") || trapsPinsSrc.includes("'deny'"), 'builders-traps-pins handles cv deny burst');

  // 8d. Runtime createStatusFx checks for newly wired Batch 1-3 FX (ccBlock, summon, *End, flight downed, ticketUse)
  const calls = [];
  const kitStub = {
    ring: (...a) => calls.push(['ring', ...a]),
    hex: (...a) => calls.push(['hex', ...a]),
    sparks: (...a) => calls.push(['sparks', ...a]),
    line: (...a) => calls.push(['line', ...a]),
    flash: (...a) => calls.push(['flash', ...a]),
    cross: (...a) => calls.push(['cross', ...a]),
    rays: (...a) => calls.push(['rays', ...a]),
    drops() {}, ticks() {}, chev() {}, steam() {}, pin() {}, pings() {}, shards() {}, blot() {}, spiral() {},
    shape: (...a) => calls.push(['shape', ...a]),
    pulseRim: (...a) => calls.push(['rim', ...a]),
    light: (...a) => calls.push(['light', ...a]),
    shake: (...a) => calls.push(['shake', ...a]),
  };
  const sf = createStatusFx({
    pos: () => ({ x: 1200, y: 1200 }),
    kit: kitStub,
    floatNumber: (...a) => calls.push(['num', ...a]),
    suppressHpNum: (...a) => calls.push(['sup', ...a]),
  });
  assert.equal(sf.handle({ k: 'ccBlock', id: 'c1', type: 'charm', why: 'shield', x: 1200, y: 1200 }), true, 'statusfx handles ccBlock');
  assert.equal(sf.handle({ k: 'summon', sid: 'c1', id: 'u1', kind: 'light', x: 1200, y: 1200, ms: 4000, r: 220, color: 0xffd23f }), true, 'statusfx handles summon');
  assert.equal(sf.handle({ k: 'dashChain', sid: 'c1', step: 1, ms: 2000 }), true, 'statusfx handles dashChain');
  assert.equal(sf.handle({ k: 'dashChainEnd', sid: 'c1', why: 'done' }), true, 'statusfx handles dashChainEnd');
  assert.equal(sf.handle({ k: 'grapple', sid: 'c1', x0: 1200, y0: 1200, x1: 1500, y1: 1200, ms: 400 }), true, 'statusfx handles grapple');
  assert.equal(sf.handle({ k: 'grappleEnd', sid: 'c1', why: 'done' }), true, 'statusfx handles grappleEnd');
  assert.equal(sf.handle({ k: 'ricochet', sid: 'c1', ms: 1600, color: 0xff4f8b }), true, 'statusfx handles ricochet');
  assert.equal(sf.handle({ k: 'ricochetEnd', sid: 'c1', why: 'blocked' }), true, 'statusfx handles ricochetEnd');
  assert.equal(sf.handle({ k: 'flight', sid: 'c1', why: 'downed', x: 1200, y: 1200 }), true, 'statusfx handles flight downed');
  assert.equal(sf.handle({ k: 'ticketUse', sid: 'c1', why: 'closed', x: 1200, y: 1200 }), true, 'statusfx handles ticketUse closed');
  sf.update(0.1, Date.now());
  sf.dispose();

  // 8e. Renderer.js spatial objective + 21 Batch 1-3 kit burst SFX wiring + AudioManager headless safety
  const rendererSrc = fs.readFileSync(new URL('../../src/three/core/Renderer.js', import.meta.url), 'utf8');
  for (const cue of ['plateBreak', 'releaseSoul', 'soulProc', 'siegeRam', 'heraldSlam', 'heraldCharge', 'heraldSpawn']) {
    assert.ok(rendererSrc.includes(`'${cue}'`), `Renderer.js wires objective SFX '${cue}'`);
  }
  const kitBursts = [
    'verdict', 'grapple', 'grappleMiss', 'ricochet', 'ricochetHop', 'flight', 'rush', 'budget',
    'dashChain', 'hop', 'step', 'crunchHit', 'track', 'deny', 'ccBlock', 'objHit', 'ticketUse',
    'arenaPulse', 'arenaEnd', 'summon', 'growth',
  ];
  for (const bk of kitBursts) {
    assert.ok(rendererSrc.includes(`'${bk}'`), `Renderer.js SKILL_FX includes '${bk}'`);
    assert.doesNotThrow(
      () => AudioManager.champSkill({ champId: 'clip', slot: 'q', kind: bk, spatial: { gain: 1, pan: 0 } }),
      `AudioManager.champSkill('${bk}') runs safely headless`,
    );
  }
  for (const fn of ['plateBreak', 'releaseSoul', 'siegeRam', 'heraldSlam', 'heraldCharge', 'heraldSpawn']) {
    assert.equal(typeof AudioManager[fn], 'function', `AudioManager.${fn} exists`);
    assert.doesNotThrow(() => AudioManager[fn]({ gain: 1, pan: 0 }), `AudioManager.${fn} runs safely headless`);
  }

  // 8f. Zero raw Unicode emojis across Round 15 touched files
  const r15Files = [
    '../../src/three/fx/statusfx.js',
    '../../src/three/fx/objects/builders-traps-pins.js',
    '../../src/three/fx/objects.js',
    '../../src/three/fx/router.js',
    '../../src/core/AudioManager.js',
    '../../src/three/core/Renderer.js',
    '../../server/tests/vfx_overhaul_smoke.mjs',
    '../../server/tests/kits_smoke.mjs',
  ];
  for (const rel of r15Files) {
    const src = fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]|\p{Extended_Pictographic}/u.test(src), `Zero raw Unicode emojis in ${rel}`);
  }
}

Date.now = REAL_DATE_NOW;
console.log = origLog;
console.log('vfx_overhaul_smoke: all checks passed');
