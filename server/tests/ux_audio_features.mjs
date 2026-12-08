// server/tests/ux_audio_features.mjs — automated server + OfflineSim parity tests
// for MOBA UX/Gameplay features and 3D Audio Announcer cues (no sockets, deterministic fake clock).
// Covers:
//   1. Shared buildDeathRecap & recordDamageLedger (shared/moba/recap.js)
//   2. TeamRoom tactical ping, token bucket, team/spectator routing, FoW target sanitization
//   3. TeamRoom authoritative attackMove order (cursorTarget, champsOnly)
//   4. TeamRoom _dmgLedger overkill clamping, _stats accumulators, deathRecap lifecycle, statsReq/matchStats
//   5. TeamRoom multi-kill (double..penta) & Ace announcer cue parity
//   6. TeamRoom custom room spectator mode (side:'spectate', 4-cap, host launch 10 bots, chat isolation, no hold)
//   7. OfflineSim headless parity (ping bucket, attackMove, deathRecap, _stats/matchStats, multi-kill/Ace cues)
//   8. i18n EN/VI parity, pure-ASCII locales, zero raw Unicode emojis, MISSION_MODES iconKey, and AudioManager.lowHpPulse
//   9. Adaptive Audio (boss/victory states, -5 dB duckForDialogue), SaveManager.colorblind, and Round 12 EN/VI i18n
//  10. Round 14 Zero-Warning Node 25 Storage Guard, Death Recap 2.0 (CC ledger, killer items, counter-item) Server/OfflineSim parity & EN/VI i18n
// Run: node server/tests/ux_audio_features.mjs
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHAMPIONS } from '../../shared/moba/champions.js';
import { MISSION_MODES, MISSION_POOL } from '../../src/data/missions.js';
import { AudioManager } from '../../src/core/AudioManager.js';
import { AudioMusic } from '../../src/core/AudioMusic.js';
import { SaveManager } from '../../src/core/SaveManager.js';
import { t, setLang, registerLocale, onLangChange } from '../../src/core/I18n.js';
import { BUSHES, FOUNTAIN, bushAt } from '../../shared/moba/map.js';
import {
  PING_BUCKET_MAX,
  PING_LOCKOUT_MS,
  DEATH_RECAP_WINDOW_MS,
  DEATH_RECAP_MAX_ENTRIES,
  DEATH_RECAP_TOP_SOURCES,
  DEATH_RECAP_TOP_ABILITIES,
  STATS_REQ_COOLDOWN_MS,
  ROOM_MAX_SPECTATORS,
  TEAM_SIZE,
  CRUNCH_MS,
} from '../../shared/moba/rules.js';
import { recordDamageLedger, recordCcLedger, suggestCounterItem, buildDeathRecap } from '../../shared/moba/recap.js';
import { TeamRoom } from '../rooms/TeamRoom.js';
import { OfflineSim } from '../../src/entities/moba/OfflineSim.js';

// Deterministic fake clock so rate-limit & cooldown checks run in milliseconds.
const REAL_DATE_NOW = Date.now;
let fakeNow = 1_760_000_000_000;
Date.now = () => fakeNow;
const advance = (ms) => { fakeNow += ms; return fakeNow; };

// Silence noisy [TeamRoom] info logs while keeping assertions/errors loud.
const origLog = console.log;
console.log = (...args) => {
  if (typeof args[0] === 'string' && args[0].startsWith('[TeamRoom]')) return;
  origLog(...args);
};

/** Create a headless TeamRoom instance with stubbed Colyseus transport hooks. */
function makeHeadlessRoom(options = {}) {
  const room = new TeamRoom();
  const broadcasts = [];
  const handlers = {};
  let allowReconnectionCalls = 0;

  room.roomId = `test_${Math.floor(Math.random() * 1e6)}`;
  room.clients = [];
  room.broadcast = (type, payload) => broadcasts.push({ ts: fakeNow, type, payload });
  room.setSimulationInterval = () => {};
  room.lock = async () => {};
  room.unlock = async () => {};
  room.disconnect = async () => { room._disconnected = true; };
  room.setMetadata = async () => {};
  room.onMessage = (type, cb) => { handlers[type] = cb; return () => {}; };
  room.allowReconnection = () => {
    allowReconnectionCalls++;
    return { then() { return this; }, catch() { return this; }, reject() {} };
  };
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

  function removeClient(client, consented = false) {
    room.clients = room.clients.filter((c) => c !== client);
    room.onLeave(client, consented);
  }

  function startPlaying(now = fakeNow) {
    if (room.state.phase === 'room' || room.state.phase === 'lobby') room._startSelect();
    if (room.state.phase === 'select') room._startLoading(now);
    if (room.state.phase === 'loading') room._startPlaying();
    room.bots.paused = true;
  }

  return {
    room,
    broadcasts,
    handlers,
    addClient,
    removeClient,
    startPlaying,
    getAllowReconnectionCalls: () => allowReconnectionCalls,
  };
}

/** Pick a bush well away from all towers/cores so a champion inside it is hidden from the enemy team. */
function findIsolatedBush(room) {
  for (const b of BUSHES) {
    const x = b.kind === 'circle' ? b.x : (b.x1 + b.x2) / 2;
    const y = b.kind === 'circle' ? b.y : (b.y1 + b.y2) / 2;
    if (!bushAt(x, y)) continue;
    let nearStruct = false;
    for (const s of room.structs.values()) {
      if (Math.hypot(s.x - x, s.y - y) < 850) { nearStruct = true; break; }
    }
    if (!nearStruct) return { id: b.id, x, y };
  }
  throw new Error('No isolated bush found on map');
}

try {
  // ═══════════════════════════════════════════════════════════════════════════
  // 1. Shared buildDeathRecap & recordDamageLedger (shared/moba/recap.js)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const T0 = 2_000_000;

    // 1a. 32-entry circular buffer cap + <1 amount rejection
    const capLedger = [];
    assert.equal(recordDamageLedger(capLedger, { ts: T0, sourceId: 'a', amount: 0 }), null, '0 amount ignored');
    assert.equal(recordDamageLedger(capLedger, { ts: T0, sourceId: 'a', amount: 0.4 }), null, '<1 amount ignored');
    for (let i = 1; i <= 40; i++) {
      recordDamageLedger(capLedger, {
        ts: T0 + i * 100,
        sourceId: `src_${i}`,
        sourceName: `Src ${i}`,
        champ: 'pixel',
        entityKind: 'champ',
        slot: 'q',
        kind: 'skill',
        dmgType: 'magic',
        amount: i * 10,
      });
    }
    assert.equal(capLedger.length, DEATH_RECAP_MAX_ENTRIES, 'circular buffer capped at 32 entries');
    assert.equal(capLedger[0].sourceId, 'src_9', 'oldest 8 entries evicted');
    assert.equal(capLedger[capLedger.length - 1].sourceId, 'src_40', 'latest entry retained');

    // 1b. 12s window pruning + top-3 descending + killer guarantee + top-4 abilities + CHAMPIONS name resolution + totals sum
    const ledger = [];
    const now = T0 + 20_000;
    // Pruned: 1 ms older than DEATH_RECAP_WINDOW_MS (12000 ms)
    recordDamageLedger(ledger, {
      ts: now - DEATH_RECAP_WINDOW_MS - 1,
      sourceId: 'stale', sourceName: 'StaleBot', champ: 'dev', entityKind: 'champ',
      slot: 'q', kind: 'skill', dmgType: 'physical', amount: 999,
    });
    // Boundary: exactly DEATH_RECAP_WINDOW_MS old (included)
    recordDamageLedger(ledger, {
      ts: now - DEATH_RECAP_WINDOW_MS,
      sourceId: 'a1', sourceName: 'Alpha', champ: 'pixel', entityKind: 'champ',
      slot: 'q', kind: 'skill', dmgType: 'magic', amount: 260,
    });
    // Attacker 1 (pixel): 5 distinct ability lines -> top 4 kept, lowest (aa = 35) dropped
    recordDamageLedger(ledger, { ts: now - 5000, sourceId: 'a1', sourceName: 'Alpha', champ: 'pixel', entityKind: 'champ', slot: 'w', kind: 'skill', dmgType: 'magic', amount: 180 });
    recordDamageLedger(ledger, { ts: now - 4000, sourceId: 'a1', sourceName: 'Alpha', champ: 'pixel', entityKind: 'champ', slot: 'e', kind: 'skill', dmgType: 'magic', amount: 120 });
    recordDamageLedger(ledger, { ts: now - 3000, sourceId: 'a1', sourceName: 'Alpha', champ: 'pixel', entityKind: 'champ', slot: 'r', kind: 'skill', dmgType: 'true', amount: 90 });
    recordDamageLedger(ledger, { ts: now - 2500, sourceId: 'a1', sourceName: 'Alpha', champ: 'pixel', entityKind: 'champ', slot: 'aa', kind: 'atk', dmgType: 'physical', amount: 35 });
    // Attacker 2: 400 physical
    recordDamageLedger(ledger, { ts: now - 3500, sourceId: 'a2', sourceName: 'Beta', champ: 'dev', entityKind: 'champ', slot: 'aa', kind: 'atk', dmgType: 'physical', amount: 400 });
    // Attacker 3: 300 physical (will be bumped from index 2 by killer guarantee)
    recordDamageLedger(ledger, { ts: now - 2000, sourceId: 'a3', sourceName: 'Gamma', champ: 'oncall', entityKind: 'champ', slot: 'q', kind: 'skill', dmgType: 'physical', amount: 300 });
    // Attacker 4 (killer): tiny 12 true-damage last hit
    recordDamageLedger(ledger, { ts: now - 100, sourceId: 'a4', sourceName: 'LastHit', champ: 'hr', entityKind: 'champ', slot: 'spell', kind: 'burn', dmgType: 'true', amount: 12 });

    const recap = buildDeathRecap(ledger, { id: 'a4', name: 'LastHit', champ: 'hr', etype: 'champ' }, now);
    assert.equal(recap.windowMs, DEATH_RECAP_WINDOW_MS, 'windowMs spans from earliest included entry to now');
    assert.equal(recap.killerId, 'a4');
    assert.equal(recap.killerChamp, 'hr');
    // Excluded stale 999 physical; included phys = 35 + 400 + 300 = 735, magic = 260 + 180 + 120 = 560, true = 90 + 12 = 102
    assert.equal(recap.totals.phys, 735, 'physical total across all in-window entries');
    assert.equal(recap.totals.magic, 560, 'magic total across all in-window entries');
    assert.equal(recap.totals.trueDmg, 102, 'true total across all in-window entries');
    assert.equal(recap.totals.phys + recap.totals.magic + recap.totals.trueDmg, recap.totalDmg, 'damage type totals sum to totalDmg');
    assert.equal(recap.totalDmg, 1397, 'stale entry excluded from totalDmg');

    // Top 3 attackers + killer guaranteed at index 2
    assert.equal(recap.sources.length, DEATH_RECAP_TOP_SOURCES);
    assert.deepEqual(recap.sources.map((s) => s.id), ['a1', 'a2', 'a4'], 'top 2 descending + killer guaranteed at index 2');
    assert.equal(recap.sources[0].isKiller, false);
    assert.equal(recap.sources[1].isKiller, false);
    assert.equal(recap.sources[2].isKiller, true, 'killer flagged isKiller: true');
    assert.equal(recap.sources[2].total, 12);

    // Top 4 abilities per attacker + CHAMPIONS ability name resolution
    const a1Break = recap.sources[0].breakdown;
    assert.equal(a1Break.length, DEATH_RECAP_TOP_ABILITIES, 'breakdown capped at top 4 abilities');
    assert.deepEqual(a1Break.map((b) => b.dmg), [260, 180, 120, 90], 'abilities sorted descending');
    assert.equal(a1Break[0].label, CHAMPIONS.pixel.skills.q.name, 'Q name resolved from CHAMPIONS');
    assert.equal(a1Break[1].label, CHAMPIONS.pixel.skills.w.name, 'W name resolved from CHAMPIONS');
    assert.equal(a1Break[2].label, CHAMPIONS.pixel.skills.e.name, 'E name resolved from CHAMPIONS');
    assert.equal(a1Break[3].label, CHAMPIONS.pixel.skills.r.name, 'R name resolved from CHAMPIONS');
    assert.equal(recap.sources[1].breakdown[0].label, 'Basic Attack', 'AA fallback label');
    assert.equal(recap.sources[2].breakdown[0].label, 'Ignite / Hotfix', 'spell/burn fallback label');

    // Killer already in top 3 stays at its natural rank without duplication
    const recap2 = buildDeathRecap(ledger, { id: 'a1', name: 'Alpha', champ: 'pixel', etype: 'champ' }, now);
    assert.deepEqual(recap2.sources.map((s) => s.id), ['a1', 'a2', 'a3']);
    assert.equal(recap2.sources[0].isKiller, true);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. TeamRoom Tactical Ping & Anti-Spam Token Bucket + FoW Sanitization
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const h = makeHeadlessRoom({ custom: true, name: 'Blue1', roomName: 'PingRoom' });
    const { room } = h;
    const blue1 = h.addClient('b1', { name: 'Blue1', champ: 'pixel', autoLock: true }).client;
    const blue2 = h.addClient('b2', { name: 'Blue2', champ: 'ops', autoLock: true }).client;
    const red1 = h.addClient('r1', { name: 'Red1', champ: 'oncall', autoLock: true }).client;
    assert.equal(room._doSide(red1, { team: 'red' }), true, 'red1 moves to red team');
    const spec1 = h.addClient('sp1', { name: 'Caster', spectate: true }).client;

    h.startPlaying();
    const clearSent = () => { for (const cl of [blue1, blue2, red1, spec1]) cl.sent.length = 0; };
    const pingsOf = (cl) => cl.sent.filter((m) => m.type === 'ping').map((m) => m.payload);

    // 2a. 4 rapid pings succeed; ally + spectator receive, enemy gets 0
    clearSent();
    const kinds = ['default', 'danger', 'missing', 'omw'];
    for (let i = 0; i < PING_BUCKET_MAX; i++) {
      assert.equal(room._doPing('b1', { kind: kinds[i], x: 2000 + i * 50, y: 2000 }), true, `ping ${i + 1} accepted`);
    }
    assert.equal(pingsOf(blue1).length, 4, 'sender receives 4 pings');
    assert.equal(pingsOf(blue2).length, 4, 'ally receives 4 pings');
    assert.equal(pingsOf(spec1).length, 4, 'spectator receives 4 pings');
    assert.equal(pingsOf(red1).length, 0, 'enemy receives 0 pings');
    assert.equal(pingsOf(spec1)[1].team, 'blue', 'spectator ping tagged with sender team');
    assert.equal(pingsOf(spec1)[1].kind, 'danger');

    // 2b. 5th rapid ping returns { denied: true, reason: 'rate_limit', retryMs } to sender ONLY
    clearSent();
    assert.equal(room._doPing('b1', { kind: 'assist', x: 2500, y: 2500 }), false, '5th rapid ping denied');
    assert.equal(pingsOf(blue1).length, 1, 'sender gets single rate-limit notice');
    assert.equal(pingsOf(blue1)[0].denied, true);
    assert.equal(pingsOf(blue1)[0].reason, 'rate_limit');
    assert.equal(pingsOf(blue1)[0].retryMs, PING_LOCKOUT_MS);
    assert.equal(pingsOf(blue2).length, 0, 'ally does not receive denied notice');
    assert.equal(pingsOf(spec1).length, 0, 'spectator does not receive denied notice');
    assert.equal(pingsOf(red1).length, 0, 'enemy does not receive denied notice');

    // Still locked at +500 ms
    advance(500);
    clearSent();
    assert.equal(room._doPing('b1', { kind: 'assist', x: 2500, y: 2500 }), false, 'locked during lockout');
    assert.equal(pingsOf(blue1)[0].denied, true);
    assert.equal(pingsOf(blue1)[0].retryMs, PING_LOCKOUT_MS - 500);

    // Recovers after PING_LOCKOUT_MS (total +1500 ms from lockout start)
    advance(PING_LOCKOUT_MS - 500);
    clearSent();
    assert.equal(room._doPing('b1', { kind: 'assist', x: 2600, y: 2600 }), true, 'ping recovers after lockout');
    assert.equal(pingsOf(blue2).length, 1);
    assert.equal(pingsOf(blue2)[0].kind, 'assist');
    assert.equal(pingsOf(spec1).length, 1);
    assert.equal(pingsOf(red1).length, 0);

    // Spectators cannot send pings
    clearSent();
    assert.equal(room._doPing('sp1', { kind: 'default', x: 3000, y: 3000 }), false, 'spectator ping rejected');
    assert.equal(pingsOf(blue1).length, 0);

    // 2c. Fog-of-war sanity: hidden enemy targetId stripped; visible enemy targetId preserved
    advance(PING_LOCKOUT_MS * 4);
    const bush = findIsolatedBush(room);
    const rChamp = room.champs.get('r1');
    const bChamp = room.champs.get('b1');
    // Move all blue champs back to blue fountain so none share the bush
    for (const c of room.champs.values()) {
      if (c.team === 'blue') { c.x = FOUNTAIN.blue.x; c.y = FOUNTAIN.blue.y; }
    }
    rChamp.x = bush.x;
    rChamp.y = bush.y;
    rChamp.revealUntil = 0;
    room._updateBushes();
    assert.equal(room.canSee('blue', rChamp, fakeNow), false, 'enemy in isolated bush is hidden from blue');

    clearSent();
    assert.equal(room._doPing('b1', { kind: 'danger', x: rChamp.x, y: rChamp.y, targetId: rChamp.id }), true);
    const hiddenEcho = pingsOf(blue1)[0];
    assert.equal(hiddenEcho.targetId, undefined, 'hidden enemy targetId stripped');
    assert.equal(hiddenEcho.targetName, undefined, 'hidden enemy targetName stripped');

    // Move enemy into open lane (visible) and re-ping with targetId
    rChamp.x = 3000;
    rChamp.y = 3000;
    bChamp.x = 2900;
    bChamp.y = 3000;
    room._updateBushes();
    assert.equal(room.canSee('blue', rChamp, fakeNow), true, 'enemy in open lane is visible');
    clearSent();
    assert.equal(room._doPing('b1', { kind: 'danger', x: rChamp.x, y: rChamp.y, targetId: rChamp.id }), true);
    const visibleEcho = pingsOf(blue1)[0];
    assert.equal(visibleEcho.targetId, rChamp.id, 'visible enemy targetId preserved');
    assert.equal(visibleEcho.targetName, rChamp.name, 'visible enemy targetName preserved');

    room.onDispose();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. TeamRoom Authoritative attackMove Order (cursorTarget & champsOnly)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const h = makeHeadlessRoom({ custom: true, name: 'Shooter', roomName: 'AMoveRoom' });
    const { room } = h;
    h.addClient('b1', { name: 'Shooter', champ: 'pixel', autoLock: true });
    h.startPlaying();

    const me = room.champs.get('b1');
    const reds = [...room.champs.values()].filter((c) => c.team === 'red');
    // Park all other champions at their fountains so only tested entities are in mid
    for (const c of room.champs.values()) {
      const f = FOUNTAIN[c.team];
      c.x = f.x; c.y = f.y;
    }
    me.x = 3000; me.y = 3000; me.range = 480; me.atkReadyAt = 0;

    // 3a. cursorTarget: true picks enemy closest to cursor within range (not closest to self)
    const redNearSelf = reds[0];
    const redNearCursor = reds[1];
    redNearSelf.x = 3130; redNearSelf.y = 3000;   // 130 from me, 370 from cursor (3500, 3000)
    redNearCursor.x = 3420; redNearCursor.y = 3000; // 420 from me, 80 from cursor (3500, 3000)
    room._updateBushes();

    advance(100);
    assert.equal(room._doOrder(me.id, { type: 'attackMove', x: 3500, y: 3000, cursorTarget: true, champsOnly: false }), true);
    room._champAct(me, 50, fakeNow);
    assert.equal(me.atkTarget, redNearCursor.id, 'cursorTarget:true acquires enemy closest to cursor');

    // cursorTarget: false picks enemy closest to self
    advance(100);
    me.atkReadyAt = 0;
    assert.equal(room._doOrder(me.id, { type: 'attackMove', x: 3500, y: 3000, cursorTarget: false, champsOnly: false }), true);
    room._champAct(me, 50, fakeNow);
    assert.equal(me.atkTarget, redNearSelf.id, 'cursorTarget:false acquires enemy closest to self');

    // 3b. champsOnly: true ignores nearby enemy minion & tower and keeps walking when no enemy champ in range
    redNearSelf.x = FOUNTAIN.red.x; redNearSelf.y = FOUNTAIN.red.y;
    redNearCursor.x = FOUNTAIN.red.x; redNearCursor.y = FOUNTAIN.red.y;
    const redTower = room.structs.get('red_mid_1');
    assert.ok(redTower && redTower.alive && !redTower.invulnerable, 'red_mid_1 tower is alive & targetable');
    me.x = redTower.x - 350;
    me.y = redTower.y + 350;
    // Also place an enemy lane minion right next to me
    const minId = 'u_test_min';
    const minObj = {
      id: minId, etype: 'unit', utype: 'minion', team: 'red', kind: 'melee',
      x: me.x + 120, y: me.y, radius: 22, hp: 400, maxHp: 400, alive: true, resetting: false,
      armor: 0, hitSeq: 0, bush: '', s: { x: 0, y: 0, hp: 400, maxHp: 400, alive: true, hit_seq: 0 },
    };
    room.units.set(minId, minObj);
    room._updateBushes();

    const startX = me.x;
    const towerHp0 = redTower.hp;
    const minHp0 = minObj.hp;
    advance(100);
    me.atkReadyAt = 0;
    assert.equal(room._doOrder(me.id, { type: 'attackMove', x: me.x - 300, y: me.y, cursorTarget: true, champsOnly: true }), true);
    room._champAct(me, 50, fakeNow);
    assert.equal(me.atkTarget, '', 'champsOnly:true ignores nearby enemy minion and tower');
    assert.equal(redTower.hp, towerHp0, 'tower untouched under champsOnly:true');
    assert.equal(minObj.hp, minHp0, 'minion untouched under champsOnly:true');
    assert.ok(me.x < startX, 'champion continues walking toward destination');

    // With champsOnly: true AND an enemy champion in range alongside a closer minion -> attacks champion
    const targetChamp = reds[0];
    targetChamp.x = me.x + 300; targetChamp.y = me.y;
    minObj.x = me.x + 240; minObj.y = me.y; // closer to cursor at me.x + 250
    room._updateBushes();
    advance(100);
    me.atkReadyAt = 0;
    assert.equal(room._doOrder(me.id, { type: 'attackMove', x: me.x + 250, y: me.y, cursorTarget: true, champsOnly: true }), true);
    room._champAct(me, 50, fakeNow);
    assert.equal(me.atkTarget, targetChamp.id, 'champsOnly:true picks enemy champion over closer enemy minion');

    // Contrast: champsOnly: false picks the closer minion near cursor
    advance(100);
    me.atkReadyAt = 0;
    assert.equal(room._doOrder(me.id, { type: 'attackMove', x: me.x + 250, y: me.y, cursorTarget: true, champsOnly: false }), true);
    room._champAct(me, 50, fakeNow);
    assert.equal(me.atkTarget, minId, 'champsOnly:false picks closer minion to cursor');

    room.onDispose();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. TeamRoom _dmgLedger, _stats, deathRecap lifecycle, statsReq & _endMatch
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const h = makeHeadlessRoom({ custom: true, name: 'StatBlue', roomName: 'StatsRoom' });
    const { room, broadcasts } = h;
    const blueCl = h.addClient('b1', { name: 'StatBlue', champ: 'pixel', autoLock: true }).client;
    const redCl = h.addClient('r1', { name: 'StatRed', champ: 'oncall', autoLock: true }).client;
    assert.equal(room._doSide(redCl, { team: 'red' }), true);
    h.startPlaying();

    const blue = room.champs.get('b1');
    const red = room.champs.get('r1');
    blue.x = 3000; blue.y = 3000;
    red.x = 3150; red.y = 3000;
    red.hp = red.maxHp;

    // 4a. Post-mitigation dmgChamps & dmgTaken
    const dealtChamp = room._dealDamage(blue, red, 200, { kind: 'atk', slot: 'aa', dmgType: 'physical' });
    assert.ok(dealtChamp > 0 && dealtChamp < 200, 'physical damage is mitigated by armor');
    assert.equal(blue._stats.dmgChamps, Math.round(dealtChamp), 'dmgChamps matches post-mitigation hit');
    assert.equal(red._stats.dmgTaken, Math.round(dealtChamp), 'dmgTaken matches post-mitigation hit');

    // 4b. Post-mitigation dmgStructs
    const tower = room.structs.get('red_mid_1');
    const dealtStruct = room._dealDamage(blue, tower, 300, { kind: 'atk', slot: 'aa', dmgType: 'physical' });
    assert.ok(dealtStruct > 0 && dealtStruct < 300, 'tower hit mitigated by armor/backdoor');
    assert.equal(blue._stats.dmgStructs, Math.round(dealtStruct), 'dmgStructs incremented by post-mitigation tower damage');

    // 4c. healShield: fountain regen excluded, _heal and _addShield included
    blue.x = FOUNTAIN.blue.x; blue.y = FOUNTAIN.blue.y;
    blue.hp = blue.maxHp - 300;
    const hpBeforeFountain = blue.hp;
    room._tickFountains(1000, fakeNow);
    assert.ok(blue.hp > hpBeforeFountain, 'fountain restores HP');
    assert.equal(blue._stats.healShield, 0, 'fountain regen MUST NOT increment healShield');

    blue.x = 3000; blue.y = 3000;
    blue.hp = blue.maxHp - 200;
    room._heal(blue, 100, blue);
    assert.equal(blue._stats.healShield, 100, '_heal increments healShield by restored HP');
    room._addShield(blue, 150, fakeNow + 3000, blue);
    assert.equal(blue._stats.healShield, 250, '_addShield increments healShield');

    // 4d. wardsPlaced
    assert.equal(room._doWard(blue.id, { x: blue.x + 120, y: blue.y }), true, 'ward placement succeeds');
    assert.equal(blue._stats.wardsPlaced, 1, 'wardsPlaced incremented');

    // 4e. ccMs (both CC_HANDLERS stun and Cc.apply charm paths)
    room._applyCC(red, { stun: { ms: 800 } }, fakeNow, blue);
    advance(5000); // expire CC DR window
    room._applyCC(red, { charm: { ms: 600 } }, fakeNow, blue);
    assert.equal(blue._stats.ccMs, 1400, 'ccMs accumulates applied stun + charm ms');

    // 4f. Overkill clamping on lethal blow + deathRecap delivered to human & cleared on respawn
    red._dmgLedger.length = 0;
    red.shields.length = 0;
    red.hp = 200;
    const dmgChampsBeforeLethal = blue._stats.dmgChamps;
    redCl.sent.length = 0;
    room._dealDamage(blue, red, 5000, { kind: 'skill', trueDmg: true, dmgType: 'true', slot: 'r' });
    assert.equal(red.dead, true, 'lethal hit kills target');
    assert.equal(red._dmgLedger.length, 1);
    assert.equal(red._dmgLedger[0].amount, 200, 'overkill 5000 clamped to remaining 200 HP in _dmgLedger');
    assert.equal(blue._stats.dmgChamps - dmgChampsBeforeLethal, 200, 'overkill clamped in dmgChamps stat too');

    const recaps = redCl.sent.filter((m) => m.type === 'deathRecap').map((m) => m.payload);
    assert.equal(recaps.length, 1, 'human victim receives exactly one deathRecap');
    assert.equal(recaps[0].killerId, blue.id);
    assert.equal(recaps[0].totalDmg, 200, 'deathRecap totalDmg reflects clamped lethal hit');
    assert.equal(recaps[0].totals.trueDmg, 200);
    assert.equal(recaps[0].sources[0].isKiller, true);
    assert.equal(recaps[0].sources[0].breakdown[0].label, CHAMPIONS.pixel.skills.r.name);

    // Respawn clears _dmgLedger
    room._respawn(red, advance(25000));
    assert.equal(red.dead, false);
    assert.equal(red._dmgLedger.length, 0, '_dmgLedger cleared on respawn');

    // Also verify overkill clamp includes absorbed shield (150 HP + 100 shield -> 250 clamped)
    red.hp = 150;
    room._addShield(red, 100, fakeNow + 5000, red);
    room._dealDamage(blue, red, 5000, { kind: 'skill', trueDmg: true, dmgType: 'true', slot: 'r' });
    assert.equal(red._dmgLedger[0].amount, 250, 'overkill clamp equals hp + absorbed shield');

    // 4g. statsReq returns matchStats & enforces STATS_REQ_COOLDOWN_MS (5000 ms)
    blueCl.sent.length = 0;
    assert.equal(room._doStatsReq(blue.id), true, 'first statsReq succeeds');
    const ms1 = blueCl.sent.filter((m) => m.type === 'matchStats').map((m) => m.payload);
    assert.equal(ms1.length, 1);
    assert.equal(ms1[0].final, false);
    assert.equal(ms1[0].rows.length, TEAM_SIZE * 2);
    const blueRow = ms1[0].rows.find((r) => r.id === blue.id);
    assert.equal(blueRow.dmgChamps, blue._stats.dmgChamps);
    assert.equal(blueRow.dmgStructs, blue._stats.dmgStructs);
    assert.equal(blueRow.healShield, blue._stats.healShield);
    assert.equal(blueRow.wardsPlaced, 1);
    assert.equal(blueRow.ccMs, 1400);

    // Denied inside 5s cooldown
    assert.equal(room._doStatsReq(blue.id), false, 'immediate repeat statsReq rate-limited');
    advance(STATS_REQ_COOLDOWN_MS - 1);
    assert.equal(room._doStatsReq(blue.id), false, 'statsReq still blocked 1ms before cooldown');
    assert.equal(blueCl.sent.filter((m) => m.type === 'matchStats').length, 1);

    // Allowed at exact cooldown expiry
    advance(1);
    assert.equal(room._doStatsReq(blue.id), true, 'statsReq allowed after 5s cooldown');
    assert.equal(blueCl.sent.filter((m) => m.type === 'matchStats').length, 2);

    // 4h. _endMatch broadcasts { final: true, rows }
    broadcasts.length = 0;
    room._endMatch('blue', fakeNow, 'core');
    const finalStats = broadcasts.filter((b) => b.type === 'matchStats').map((b) => b.payload);
    assert.equal(finalStats.length, 1, '_endMatch broadcasts matchStats once');
    assert.equal(finalStats[0].final, true, 'final matchStats flagged final: true');
    assert.equal(finalStats[0].rows.length, TEAM_SIZE * 2, 'final matchStats contains all 10 champions');

    room.onDispose();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. TeamRoom Multi-Kill (double..penta) & Ace Announcer Cue Parity
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const h = makeHeadlessRoom({ custom: true, name: 'Carry', roomName: 'MultiKillRoom' });
    const { room, broadcasts } = h;
    h.addClient('b1', { name: 'Carry', champ: 'pixel', autoLock: true });
    h.startPlaying();

    const killer = room.champs.get('b1');
    const reds = [...room.champs.values()].filter((c) => c.team === 'red');
    assert.equal(reds.length, 5);
    const cues = () => broadcasts.filter((b) => b.type === 'announce').map((b) => b.payload);

    // Kill 1 -> first_blood (no multi-kill cue)
    broadcasts.length = 0;
    room._onChampDeath(reds[0], killer, fakeNow);
    reds[0].respawnAt = fakeNow + 60000;
    assert.ok(cues().some((a) => a.cue === 'first_blood'), 'kill 1 emits first_blood');
    assert.ok(!cues().some((a) => a.cue === 'double'), 'kill 1 does not emit double');

    // Kill 2 (+2s) -> double
    advance(2000);
    broadcasts.length = 0;
    room._onChampDeath(reds[1], killer, fakeNow);
    reds[1].respawnAt = fakeNow + 60000;
    assert.ok(cues().some((a) => a.cue === 'double' && a.team === 'blue'), 'kill 2 emits cue: double');

    // Kill 3 (+2s) -> triple
    advance(2000);
    broadcasts.length = 0;
    room._onChampDeath(reds[2], killer, fakeNow);
    reds[2].respawnAt = fakeNow + 60000;
    assert.ok(cues().some((a) => a.cue === 'triple' && a.team === 'blue'), 'kill 3 emits cue: triple');

    // Kill 4 (+2s) -> quadra (big: true)
    advance(2000);
    broadcasts.length = 0;
    room._onChampDeath(reds[3], killer, fakeNow);
    reds[3].respawnAt = fakeNow + 60000;
    assert.ok(cues().some((a) => a.cue === 'quadra' && a.big === true && a.team === 'blue'), 'kill 4 emits cue: quadra');

    // Kill 5 (+15s, verifying extended 30s 4->5 Penta window) -> penta AND ace (all 5 red dead)
    advance(15000);
    broadcasts.length = 0;
    room._onChampDeath(reds[4], killer, fakeNow);
    assert.ok(cues().some((a) => a.cue === 'penta' && a.big === true && a.team === 'blue'), 'kill 5 emits cue: penta within 30s window');
    assert.ok(cues().some((a) => a.cue === 'ace' && a.big === true && a.team === 'blue'), 'team wipe emits cue: ace');

    // Respawn two enemies and confirm >10s gap resets multi-kill chain + verify shutdown cue
    room._respawn(reds[0], fakeNow);
    room._respawn(reds[1], fakeNow);
    reds[0].streak = 3;
    broadcasts.length = 0;
    room._onChampDeath(reds[0], killer, fakeNow);
    assert.ok(cues().some((a) => a.cue === 'shutdown' && a.team === 'blue'), '3+ streak kill emits cue: shutdown');
    advance(11000);
    broadcasts.length = 0;
    room._onChampDeath(reds[1], killer, fakeNow);
    assert.ok(!cues().some((a) => a.cue === 'double'), 'multi-kill resets after 10s window expires');

    // Objective & match cues: tower_down, golden, deadline, crunch
    broadcasts.length = 0;
    const redOuter = room.structs.get('red_mid_1');
    room._onStructDeath(redOuter, killer, fakeNow);
    assert.ok(cues().some((a) => a.cue === 'tower_down' && a.team === 'red'), 'tower destruction emits cue: tower_down with owner team');

    broadcasts.length = 0;
    room._spawnEpic('golden', fakeNow);
    room._onUnitDeath(room._epicUnit('golden'), killer, fakeNow);
    assert.ok(cues().some((a) => a.cue === 'golden' && a.team === 'blue'), 'Golden Bug kill emits cue: golden');

    broadcasts.length = 0;
    room._spawnEpic('deadline', fakeNow);
    room._onUnitDeath(room._epicUnit('deadline'), killer, fakeNow);
    assert.ok(cues().some((a) => a.cue === 'deadline' && a.team === 'blue'), 'THE DEADLINE kill emits cue: deadline');

    broadcasts.length = 0;
    room.state.startedAt = fakeNow - CRUNCH_MS;
    room._tick(50);
    assert.ok(cues().some((a) => a.cue === 'crunch'), 'reaching CRUNCH_MS emits cue: crunch');

    room.onDispose();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. TeamRoom Custom Room Spectator Mode
  // ═══════════════════════════════════════════════════════════════════════════
  {
    // 6a. side:'spectate', spectatorsJson, ROOM_MAX_SPECTATORS = 4 cap, host-as-sole-spectator 10-bot launch
    const h = makeHeadlessRoom({ custom: true, name: 'HostSpec', roomName: 'SpecCapRoom' });
    const { room } = h;
    const hostCl = h.addClient('host', { name: 'HostSpec', champ: 'pixel' }).client;
    assert.equal(room.state.hostId, 'host');
    assert.equal(room.state.spectatorsJson, '[]');

    hostCl.sent.length = 0;
    assert.equal(room._doSide(hostCl, { team: 'spectate' }), true, 'host switches to spectator');
    assert.equal(room.slots.has('host'), false, 'host removed from player slots');
    assert.equal(room._spectators.has('host'), true, 'host added to _spectators');
    assert.equal(hostCl.userData.team, 'all', 'spectator bound to all view');
    assert.equal(hostCl.view, room._views.all);
    const specList1 = JSON.parse(room.state.spectatorsJson);
    assert.deepEqual(specList1, [{ id: 'host', name: 'HostSpec' }], 'spectatorsJson synced');
    const welcomeSpec = hostCl.sent.find((m) => m.type === 'welcome')?.payload;
    assert.equal(welcomeSpec?.spectator, true, 'welcome confirms spectator:true');
    assert.equal(welcomeSpec?.team, 'all');

    // Fill spectators up to ROOM_MAX_SPECTATORS (4)
    const specClients = [hostCl];
    for (let i = 2; i <= ROOM_MAX_SPECTATORS; i++) {
      const res = h.addClient(`sp${i}`, { name: `Spec${i}`, spectate: true });
      assert.equal(res.allowed, true, `spectator ${i} allowed`);
      specClients.push(res.client);
    }
    assert.equal(room._spectators.size, ROOM_MAX_SPECTATORS);
    assert.equal(JSON.parse(room.state.spectatorsJson).length, ROOM_MAX_SPECTATORS);

    // 5th spectator rejected via onAuth AND via _doSide
    const overflowAuth = h.addClient('sp5', { name: 'Spec5', spectate: true });
    assert.equal(overflowAuth.allowed, false, '5th spectator blocked by ROOM_MAX_SPECTATORS cap');
    const seatedPlayer = h.addClient('p1', { name: 'Player1', champ: 'dev' }).client;
    assert.equal(room._doSide(seatedPlayer, { team: 'spectate' }), false, 'player cannot switch to spectate when full');
    h.removeClient(seatedPlayer, true);

    // Host as sole spectator (0 human players) launches _doStartNow -> 10 bot seats cleanly
    assert.equal(room.humanCount(), 0, '0 human players before start');
    assert.equal(room._doStartNow('host'), true, 'host spectator can start match');
    assert.equal(room.state.phase, 'select');
    assert.equal(room.slots.size, TEAM_SIZE * 2, '10 bot seats created');
    const blueBots = [...room.slots.values()].filter((s) => s.team === 'blue' && s.isBot);
    const redBots = [...room.slots.values()].filter((s) => s.team === 'red' && s.isBot);
    assert.equal(blueBots.length, TEAM_SIZE, '5 blue bots');
    assert.equal(redBots.length, TEAM_SIZE, '5 red bots');
    room._startLoading(fakeNow);
    room._startPlaying();
    assert.equal(room.state.phase, 'playing');
    assert.equal(room.champs.size, TEAM_SIZE * 2, '10 active champions in playing phase');

    // Non-consented spectator onLeave removes immediately WITHOUT reconnect hold
    const leavingSpec = specClients[1];
    const holdsBefore = h.getAllowReconnectionCalls();
    h.removeClient(leavingSpec, false);
    assert.equal(h.getAllowReconnectionCalls(), holdsBefore, 'spectator leave never creates reconnect hold');
    assert.equal(room._spectators.has(leavingSpec.sessionId), false, 'spectator deleted immediately');
    assert.equal(room._away.has(leavingSpec.sessionId), false);
    assert.equal(room._holds.has(leavingSpec.sessionId), false);
    assert.equal(JSON.parse(room.state.spectatorsJson).some((s) => s.id === leavingSpec.sessionId), false);
    room.onDispose();

    // 6b. Spectator chat anti-ghosting isolation during 'playing'
    const h2 = makeHeadlessRoom({ custom: true, name: 'BlueP', roomName: 'SpecChatRoom' });
    const r2 = h2.room;
    const pBlue = h2.addClient('pb', { name: 'BlueP', champ: 'pixel', autoLock: true }).client;
    const pRed = h2.addClient('pr', { name: 'RedP', champ: 'dev', autoLock: true }).client;
    assert.equal(r2._doSide(pRed, { team: 'red' }), true);
    const specA = h2.addClient('sa', { name: 'SpecA', spectate: true }).client;
    const specB = h2.addClient('sb', { name: 'SpecB', spectate: true }).client;

    // During 'room', spectator chat broadcasts globally
    h2.broadcasts.length = 0;
    r2._onChat('sa', { text: 'glhf lobby' });
    assert.equal(h2.broadcasts.filter((b) => b.type === 'chat' && b.payload.spectator === true).length, 1, 'lobby spectator chat broadcasts');

    // Transition to 'playing' -> spectator chat strictly routed to 'all' (never broadcast or sent to blue/red)
    h2.startPlaying();
    advance(2000);
    h2.broadcasts.length = 0;
    for (const cl of [pBlue, pRed, specA, specB]) cl.sent.length = 0;
    r2._onChat('sa', { text: 'secret jungle location' });

    assert.equal(h2.broadcasts.filter((b) => b.type === 'chat').length, 0, 'playing spectator chat NOT globally broadcast');
    assert.equal(pBlue.sent.filter((m) => m.type === 'chat').length, 0, 'blue player receives 0 spectator chats');
    assert.equal(pRed.sent.filter((m) => m.type === 'chat').length, 0, 'red player receives 0 spectator chats');
    assert.equal(specA.sent.filter((m) => m.type === 'chat' && m.payload.spectator === true).length, 1, 'sender spectator receives chat');
    assert.equal(specB.sent.filter((m) => m.type === 'chat' && m.payload.spectator === true).length, 1, 'other spectator receives chat');
    r2.onDispose();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 7. OfflineSim Headless Parity Smoke
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const emitted = [];
    const emit = (type, payload) => emitted.push({ ts: fakeNow, type, payload });
    const sim = new OfflineSim({
      champ: 'pixel',
      name: 'LocalDev',
      emit,
      lobbyMs: 0,
      sandbox: false,
      botLevel: 'standard',
    });
    sim.receive('startNow');
    assert.equal(sim.state.phase, 'playing', 'OfflineSim enters playing phase');

    const me = sim.state.champions.get(sim.localId);
    const reds = [...sim.state.champions.values()].filter((c) => c.team === 'red');
    assert.equal(reds.length, 5);
    const ofType = (t) => emitted.filter((e) => e.type === t).map((e) => e.payload);

    // 7a. Ping token bucket + valid echo + FoW target strip
    emitted.length = 0;
    for (let i = 0; i < PING_BUCKET_MAX; i++) {
      sim.receive('ping', { kind: ['default', 'danger', 'missing', 'omw'][i], x: 2200, y: 2200 });
    }
    const okPings = ofType('ping');
    assert.equal(okPings.length, 4, 'OfflineSim: 4 rapid pings succeed');
    assert.equal(okPings[0].sid, sim.localId);
    assert.equal(okPings[0].team, 'blue');
    assert.equal(okPings[1].kind, 'danger');

    // 5th rapid ping denied with rate_limit
    emitted.length = 0;
    sim.receive('ping', { kind: 'assist', x: 2200, y: 2200 });
    const denied = ofType('ping');
    assert.equal(denied.length, 1);
    assert.equal(denied[0].denied, true, 'OfflineSim: 5th ping rate-limited');
    assert.equal(denied[0].reason, 'rate_limit');
    assert.equal(denied[0].retryMs, PING_LOCKOUT_MS);

    // Recovers after PING_LOCKOUT_MS
    sim.t = advance(PING_LOCKOUT_MS);
    emitted.length = 0;
    sim.receive('ping', { kind: 'assist', x: 2400, y: 2400 });
    assert.equal(ofType('ping').length, 1);
    assert.equal(ofType('ping')[0].denied, undefined, 'OfflineSim: ping recovers after lockout');
    assert.equal(ofType('ping')[0].kind, 'assist');

    // Fog-of-war hidden enemy targetId stripped
    sim.t = advance(PING_LOCKOUT_MS * 4);
    for (const c of sim.state.champions.values()) {
      const f = FOUNTAIN[c.team];
      c.x = f.x; c.y = f.y;
    }
    reds[0].x = FOUNTAIN.red.x; reds[0].y = FOUNTAIN.red.y;
    reds[0]._revealUntil = 0;
    sim._updateBushes();
    assert.equal(sim._canSee('blue', reds[0]), false, 'OfflineSim: far enemy hidden');
    emitted.length = 0;
    sim.receive('ping', { kind: 'danger', x: reds[0].x, y: reds[0].y, targetId: reds[0].id });
    assert.equal(ofType('ping')[0].targetId, undefined, 'OfflineSim: hidden enemy targetId stripped');

    // 7b. attackMove parity (cursorTarget & champsOnly)
    me.x = 3000; me.y = 3000; me.range = 480; me._atkAt = 0;
    reds[0].x = 3130; reds[0].y = 3000;
    reds[1].x = 3420; reds[1].y = 3000;
    sim._updateBushes();
    sim.receive('order', { type: 'attackMove', x: 3500, y: 3000, cursorTarget: true, champsOnly: false });
    const acq1 = sim._acquireAttackMove(me, me.attackMove);
    assert.equal(acq1.inRange?.id, reds[1].id, 'OfflineSim: cursorTarget picks enemy closest to cursor');

    // champsOnly ignores nearby minion/tower
    reds[0].x = FOUNTAIN.red.x; reds[0].y = FOUNTAIN.red.y;
    reds[1].x = FOUNTAIN.red.x; reds[1].y = FOUNTAIN.red.y;
    const redTw = sim.state.structures.get('red_mid_1');
    me.x = redTw.x - 350; me.y = redTw.y + 350;
    const offMinId = sim._addUnit({ team: 'red', kind: 'melee', x: me.x + 120, y: me.y, hp: 400 });
    sim._updateBushes();
    sim.receive('order', { type: 'attackMove', x: me.x - 300, y: me.y, cursorTarget: true, champsOnly: true });
    const acqOnly = sim._acquireAttackMove(me, me.attackMove);
    assert.equal(acqOnly.inRange, null, 'OfflineSim: champsOnly ignores enemy minion & tower');
    assert.equal(acqOnly.approach, null);

    // With enemy champion in range alongside closer minion -> champsOnly acquires champion
    reds[0].x = me.x + 300; reds[0].y = me.y;
    sim.state.units.get(offMinId).x = me.x + 240;
    sim.state.units.get(offMinId).y = me.y;
    sim._updateBushes();
    sim.receive('order', { type: 'attackMove', x: me.x + 250, y: me.y, cursorTarget: true, champsOnly: true });
    assert.equal(sim._acquireAttackMove(me, me.attackMove).inRange?.id, reds[0].id, 'OfflineSim: champsOnly targets champ over closer minion');

    // 7c. _stats accumulators (fountain excluded) + statsReq / matchStats
    me.x = FOUNTAIN.blue.x; me.y = FOUNTAIN.blue.y;
    me.hp = me.maxHp - 300;
    me._stats.healShield = 0;
    me.attackMove = null; me._order = null;
    sim._champTick(me, 0.5);
    assert.ok(me.hp > me.maxHp - 300, 'OfflineSim: fountain heals');
    assert.equal(me._stats.healShield, 0, 'OfflineSim: fountain regen excluded from healShield');

    const dmgDummy = reds.find((c) => c.champ !== 'ledger' && c.champ !== 'guard' && c.champ !== 'arch') || reds[0];
    me.x = 3000; me.y = 3000;
    dmgDummy.x = 3150; dmgDummy.y = 3000;
    dmgDummy.shield = 0;
    me.hp = me.maxHp - 200;
    sim._healChamp(me, 100, me, false);
    sim._grantShield(me, 150, sim.t + 3000, me);
    assert.equal(Math.round(me._stats.healShield), 250, 'OfflineSim: heal + shield tracked');

    sim._damage(dmgDummy, 200, me, false, false, 'physical', { slot: 'aa', kind: 'atk' });
    assert.ok(me._stats.dmgChamps > 0 && me._stats.dmgChamps < 200, 'OfflineSim: post-mitigation dmgChamps');
    assert.equal(Math.round(dmgDummy._stats.dmgTaken), Math.round(me._stats.dmgChamps));

    sim._damage(redTw, 300, me, false, false, 'physical', { slot: 'aa', kind: 'atk' });
    assert.ok(me._stats.dmgStructs > 0, 'OfflineSim: dmgStructs incremented');

    sim.receive('ward', { x: me.x + 100, y: me.y });
    assert.equal(me._stats.wardsPlaced, 1, 'OfflineSim: wardsPlaced incremented');

    sim._ccApply(me, reds[0], 'charm', { ms: 600 });
    assert.equal(me._stats.ccMs, 600, 'OfflineSim: ccMs incremented');

    emitted.length = 0;
    sim.receive('statsReq', {});
    const offStats = ofType('matchStats');
    assert.equal(offStats.length, 1);
    assert.equal(offStats[0].final, false);
    assert.equal(offStats[0].rows.length, TEAM_SIZE * 2);
    const meRow = offStats[0].rows.find((r) => r.id === sim.localId);
    assert.equal(meRow.wardsPlaced, 1);
    assert.equal(meRow.ccMs, 600);
    assert.equal(meRow.healShield, 250);

    // 7d. Local deathRecap with overkill clamp + respawn ledger clear
    me._dmgLedger.length = 0;
    me.shield = 0;
    me.hp = 200;
    emitted.length = 0;
    sim._damage(me, 5000, reds[0], false, true, 'true', { slot: 'r', kind: 'skill' });
    assert.equal(me.dead, true);
    const offRecaps = ofType('deathRecap');
    assert.equal(offRecaps.length, 1, 'OfflineSim: deathRecap emitted on local death');
    assert.equal(offRecaps[0].killerId, reds[0].id);
    assert.equal(offRecaps[0].totalDmg, 200, 'OfflineSim: overkill clamped to 200 HP');
    assert.equal(offRecaps[0].sources[0].isKiller, true);
    sim._respawn(me);
    assert.equal(me._dmgLedger.length, 0, 'OfflineSim: _dmgLedger cleared on respawn');

    // 7e. Multi-kill & Ace announcer cue parity + match_end/final matchStats
    sim._firstBlood = false;
    me._multiCount = 0; me._multiUntil = 0;
    const offAnn = () => ofType('announce');

    emitted.length = 0;
    sim._kill(reds[0], me);
    assert.ok(offAnn().some((a) => a.cue === 'first_blood'), 'OfflineSim: first_blood cue');

    sim.t = advance(2000); emitted.length = 0;
    sim._kill(reds[1], me);
    assert.ok(offAnn().some((a) => a.cue === 'double'), 'OfflineSim: double cue');

    sim.t = advance(2000); emitted.length = 0;
    sim._kill(reds[2], me);
    assert.ok(offAnn().some((a) => a.cue === 'triple'), 'OfflineSim: triple cue');

    sim.t = advance(2000); emitted.length = 0;
    sim._kill(reds[3], me);
    assert.ok(offAnn().some((a) => a.cue === 'quadra' && a.big === true), 'OfflineSim: quadra cue');

    sim.t = advance(15000); emitted.length = 0;
    sim._kill(reds[4], me);
    assert.ok(offAnn().some((a) => a.cue === 'penta' && a.big === true), 'OfflineSim: penta cue within 30s window');
    assert.ok(offAnn().some((a) => a.cue === 'ace' && a.big === true && a.team === 'blue'), 'OfflineSim: ace cue on team wipe');

    // Shutdown, tower_down, golden, deadline, crunch parity
    sim._respawn(reds[0]);
    reds[0]._streak = 3;
    emitted.length = 0;
    sim._kill(reds[0], me);
    assert.ok(offAnn().some((a) => a.cue === 'shutdown' && a.team === 'blue'), 'OfflineSim: shutdown cue');

    emitted.length = 0;
    sim._kill(redTw, me);
    assert.ok(offAnn().some((a) => a.cue === 'tower_down' && a.team === 'red'), 'OfflineSim: tower_down cue with owner team');

    emitted.length = 0;
    sim._spawnEpic('golden');
    const offGolden = [...sim.state.units.values()].find((u) => u.alive && u.kind === 'golden');
    sim._kill(offGolden, me);
    assert.ok(offAnn().some((a) => a.cue === 'golden' && a.team === 'blue'), 'OfflineSim: golden cue');

    emitted.length = 0;
    sim._spawnEpic('deadline');
    const offDeadline = [...sim.state.units.values()].find((u) => u.alive && u.kind === 'deadline');
    sim._kill(offDeadline, me);
    assert.ok(offAnn().some((a) => a.cue === 'deadline' && a.team === 'blue'), 'OfflineSim: deadline cue');

    emitted.length = 0;
    sim.state.startedAt = sim.t - CRUNCH_MS;
    sim.update(50, sim.t + 50);
    assert.ok(offAnn().some((a) => a.cue === 'crunch'), 'OfflineSim: crunch cue');

    emitted.length = 0;
    sim.debug('end', 'blue');
    const offFinal = ofType('matchStats');
    assert.equal(offFinal.length, 1);
    assert.equal(offFinal[0].final, true, 'OfflineSim: debug end emits final matchStats');
  }

  // =========================================================================
  // 8. i18n EN/VI parity, pure-ASCII locales, zero raw emojis & lowHpPulse
  // =========================================================================
  {
    const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
    const i18nPath = path.join(rootDir, 'src/core/I18n.js');
    const viPath = path.join(rootDir, 'assets/locales/vi.json');
    const i18nSrc = fs.readFileSync(i18nPath, 'utf8');
    const viRaw = fs.readFileSync(viPath, 'utf8');

    assert.equal(/[^\x00-\x7f]/.test(i18nSrc), false, 'I18n.js must contain only pure ASCII bytes');
    assert.equal(/[^\x00-\x7f]/.test(viRaw), false, 'assets/locales/vi.json must contain only pure ASCII bytes');

    const vi = JSON.parse(viRaw);
    const enStart = i18nSrc.indexOf('const EN = {');
    const enEnd = i18nSrc.indexOf('\n};', enStart);
    assert.ok(enStart >= 0 && enEnd > enStart, 'I18n.js must declare const EN = { ... };');
    const enBlock = i18nSrc.slice(enStart + 'const EN = '.length, enEnd + 2);
    const enDict = new Function(`return (${enBlock});`)();
    const enKeys = Object.keys(enDict);
    assert.ok(enKeys.length >= 480, `I18n.js EN dictionary expected >= 480 keys, got ${enKeys.length}`);

    const missingVi = enKeys.filter((k) => !(k in vi));
    assert.deepEqual(missingVi, [], `Every EN key must exist in vi.json; missing: ${missingVi.join(', ')}`);

    const varRe = /\{([a-zA-Z0-9_]+)\}/g;
    const varMismatches = [];
    for (const k of enKeys) {
      const enVars = [...String(enDict[k]).matchAll(varRe)].map((m) => m[1]).sort().join(',');
      const viVars = [...String(vi[k]).matchAll(varRe)].map((m) => m[1]).sort().join(',');
      if (enVars !== viVars) varMismatches.push(`${k}(en:${enVars} vs vi:${viVars})`);
    }
    assert.deepEqual(varMismatches, [], `i18n placeholder mismatch: ${varMismatches.join('; ')}`);

    // Runtime live language switch & unsubscribe check
    registerLocale('vi', vi);
    let langCalls = 0;
    const unsub = onLangChange(() => { langCalls++; });
    setLang('vi');
    assert.equal(langCalls, 1, 'onLangChange fires when switching to vi');
    assert.notEqual(t('end.winTitle'), 'end.winTitle', 'end.winTitle resolves in vi');
    assert.notEqual(t('end.winTitle'), enDict['end.winTitle'], 'end.winTitle is localized in vi');
    assert.notEqual(t('prac.telemetry'), 'prac.telemetry', 'prac.telemetry resolves in vi');
    assert.notEqual(t('mission.mode.arena'), 'mission.mode.arena', 'mission.mode.arena resolves in vi');
    assert.ok(t('prac.hits', { n: 42 }).includes('42'), 't() interpolates vars in vi');
    unsub();
    setLang('en');
    assert.equal(langCalls, 1, 'unsubscribed onLangChange listener no longer fires');
    assert.equal(t('end.winTitle'), 'DEPLOYED TO PROD', 'end.winTitle restores to English');

    // Every literal t('key') call in Round 3 i18n HUD files must exist in both EN and VI
    const i18nHudFiles = [
      'src/three/hud/endscreen.js',
      'src/three/hud/emotewheel.js',
      'src/three/hud/pingwheel.js',
      'src/three/practice.js',
    ];
    const missingHudKeys = [];
    for (const rel of i18nHudFiles) {
      const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
      for (const m of src.matchAll(/\bt\(\s*['"]([a-zA-Z0-9._-]+)['"]/g)) {
        const key = m[1];
        if (!(key in enDict) || !(key in vi)) missingHudKeys.push(`${rel}:${key}`);
      }
    }
    assert.deepEqual(missingHudKeys, [], `All literal t() keys in HUD files must exist in EN & VI: ${missingHudKeys.join(', ')}`);

    // MISSION_MODES iconKey + pure-ASCII icon fallback
    for (const mode of ['arena', 'team', 'campaign']) {
      const meta = MISSION_MODES[mode];
      assert.ok(meta, `MISSION_MODES.${mode} exists`);
      assert.equal(meta.iconKey, mode, `MISSION_MODES.${mode}.iconKey matches mode`);
      assert.equal(/[^\x00-\x7f]/.test(String(meta.icon || '')), false, `MISSION_MODES.${mode}.icon is pure ASCII`);
    }
    assert.ok(MISSION_POOL.length >= 10, 'MISSION_POOL catalog remains populated');

    // Zero raw Unicode emojis across audited HUD/menu/missions files
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    const emojiFiles = [
      'src/data/missions.js',
      'src/three/menu/menu.js',
      'src/three/arena/view.js',
      'src/three/arena/hud.js',
      'src/three/hud/endscreen.js',
      'src/three/hud/emotewheel.js',
      'src/three/hud/pingwheel.js',
      'src/three/practice.js',
    ];
    for (const rel of emojiFiles) {
      const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
      assert.equal(emojiRe.test(src), false, `${rel} must contain zero raw Unicode emojis`);
    }

    // AudioManager.lowHpPulse headless safety
    assert.equal(typeof AudioManager.lowHpPulse, 'function', 'AudioManager.lowHpPulse exported');
    assert.doesNotThrow(() => AudioManager.lowHpPulse(0.75), 'lowHpPulse runs safely headless');
    assert.doesNotThrow(() => AudioManager.lowHpPulse(0.4), 'lowHpPulse throttle call runs safely headless');
  }

  // =========================================================================
  // 9. Adaptive Audio (boss/victory + -5 dB ducking), Colorblind Setting & Round 12 EN/VI i18n
  // =========================================================================
  {
    const validStates = AudioMusic.getValidStates();
    assert.ok(Array.isArray(validStates), 'AudioMusic.getValidStates returns an array');
    for (const st of ['idle', 'lobby', 'laning', 'skirmish', 'teamfight', 'crunch', 'boss', 'victory', 'ended']) {
      assert.ok(validStates.includes(st), `AudioMusic valid states include "${st}"`);
    }
    AudioMusic.setState('boss');
    assert.equal(AudioMusic.getState(), 'boss', 'AudioMusic transitions to boss state headless');
    AudioMusic.setState('victory');
    assert.equal(AudioMusic.getState(), 'victory', 'AudioMusic transitions to victory state headless');
    AudioMusic.setState('nonexistent_state');
    assert.equal(AudioMusic.getState(), 'idle', 'AudioMusic falls back to idle on unknown state');
    AudioMusic.setState('ended');
    assert.equal(AudioMusic.getState(), 'ended', 'AudioMusic transitions to ended state');
    AudioMusic.dispose();
    assert.equal(AudioMusic.getState(), 'idle', 'AudioMusic.dispose resets to idle');

    // -5 dB ducking API & stingers run safely headless without throwing
    assert.equal(typeof AudioManager.duckForDialogue, 'function', 'AudioManager.duckForDialogue exported');
    assert.equal(AudioManager.duckForDialogue(150), 150, 'duckForDialogue returns clamped duration');
    assert.doesNotThrow(() => AudioManager.bossRoar(), 'bossRoar runs safely headless with ducking');
    assert.doesNotThrow(() => AudioManager.victory(), 'victory runs safely headless with ducking');
    assert.doesNotThrow(() => AudioManager.failure(), 'failure runs safely headless with ducking');
    assert.doesNotThrow(() => AudioManager.reward(), 'reward runs safely headless with ducking');

    // SaveManager settings.colorblind persistence (defaults false, toggles true/false)
    const prevCb = SaveManager.getSettings().colorblind;
    assert.equal(prevCb, false, 'SaveManager settings.colorblind defaults to false');
    const onSet = SaveManager.setSettings({ colorblind: true });
    assert.equal(onSet.colorblind, true, 'SaveManager.setSettings persists colorblind: true');
    assert.equal(SaveManager.getSettings().colorblind, true, 'SaveManager.getSettings reads back colorblind: true');
    const offSet = SaveManager.setSettings({ colorblind: false });
    assert.equal(offSet.colorblind, false, 'SaveManager.setSettings restores colorblind: false');

    // Round 12 EN/VI i18n keys exist and localize cleanly
    const r12Keys = [
      'set.sfxVol', 'set.musicVol', 'set.annVol',
      'set.reducedMotion', 'set.reducedMotionSub',
      'set.colorblind', 'set.colorblindSub',
      'ctrl.title', 'ctrl.sub', 'ctrl.combat', 'ctrl.economy', 'ctrl.tactical', 'ctrl.camera', 'ctrl.close',
    ];
    setLang('en');
    const enVals = {};
    for (const k of r12Keys) {
      const v = t(k);
      assert.notEqual(v, k, `EN key ${k} resolves`);
      enVals[k] = v;
    }
    setLang('vi');
    for (const k of r12Keys) {
      const v = t(k);
      assert.notEqual(v, k, `VI key ${k} resolves`);
      assert.notEqual(v, enVals[k], `VI key ${k} is localized`);
    }
    setLang('en');
  }

  // =========================================================================
  // 10. Round 14: Zero-Warning Storage Guard, Death Recap 2.0 Parity & EN/VI i18n
  // =========================================================================
  {
    const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
    const T0 = 3_000_000;

    // 10a. recordCcLedger (Array + Map + circular cap + <1 ms rejection)
    const ccArr = [];
    assert.equal(recordCcLedger(ccArr, 'v1', 'stun', 0, T0), null, '0 ms CC ignored');
    assert.equal(recordCcLedger(ccArr, 'v1', 'stun', 0.4, T0), null, '<1 ms CC ignored');
    for (let i = 1; i <= 40; i++) {
      recordCcLedger(ccArr, 'v1', i % 2 === 0 ? 'stun' : 'slow', i * 50, T0 + i * 100);
    }
    assert.equal(ccArr.length, DEATH_RECAP_MAX_ENTRIES, 'CC ledger capped at 32 entries');
    assert.equal(ccArr[0].durMs, 9 * 50, 'oldest 8 CC entries evicted');

    const ccMap = new Map();
    recordCcLedger(ccMap, 'v_map', 'charm', 1200, T0 + 1000);
    recordCcLedger(ccMap, 'v_map', 'stun', 800, T0 + 2000);
    recordCcLedger(ccMap, 'v_map', 'root', 900, T0 - DEATH_RECAP_WINDOW_MS - 50); // stale
    const mapDmg = [];
    recordDamageLedger(mapDmg, { ts: T0 + 1800, sourceId: 'k1', sourceName: 'Killer', champ: 'pixel', entityKind: 'champ', slot: 'q', kind: 'skill', dmgType: 'magic', amount: 700 });
    const mapRecap = buildDeathRecap(mapDmg, { id: 'k1', name: 'Killer', champ: 'pixel', etype: 'champ' }, T0 + 2500, {
      ccLedger: ccMap,
      victimId: 'v_map',
      killerItems: ['stackoverflow', '', 'coffee', 'invalid_id', 'headphones'],
      victimItems: [],
    });
    assert.equal(mapRecap.ccMs, 2000, 'stale CC pruned; in-window CC summed accurately');
    assert.equal(mapRecap.ccCount, 2, 'in-window CC count equals 2');
    assert.deepEqual(mapRecap.killerItems, ['stackoverflow', 'headphones'], 'killerItems sanitized (empty/consumable/unknown stripped)');
    assert.deepEqual(mapRecap.counter, { itemId: 'git_revert', reasonKey: 'recap.reason.cc' }, 'heavy CC recommends git_revert cleanse');

    // 10b. suggestCounterItem coverage + skipping owned items & active-group conflicts
    const ccOwned = suggestCounterItem(mapRecap, ['git_revert']);
    assert.equal(ccOwned.reasonKey, 'recap.reason.cc', 'heavy CC keeps recap.reason.cc');
    assert.notEqual(ccOwned.itemId, 'git_revert', 'owned git_revert is skipped');
    const ccActiveConflict = suggestCounterItem(mapRecap, ['shadow_proxy']);
    assert.notEqual(ccActiveConflict.itemId, 'git_revert', 'active-group conflict skips git_revert');

    const physRecap = { totalDmg: 1000, totals: { phys: 820, magic: 120, trueDmg: 60 }, ccMs: 0, ccCount: 0, killerItems: ['ultrawide'] };
    assert.deepEqual(suggestCounterItem(physRecap, []), { itemId: 'thornmail_rack', reasonKey: 'recap.reason.phys' }, 'high phys -> thornmail_rack');
    assert.deepEqual(suggestCounterItem(physRecap, ['thornmail_rack']), { itemId: 'server_rack', reasonKey: 'recap.reason.phys' }, 'skip owned thornmail_rack -> server_rack');

    const physHealRecap = { totalDmg: 1000, totals: { phys: 850, magic: 100, trueDmg: 50 }, ccMs: 0, ccCount: 0, killerItems: ['gauntlet', 'letter_opener'] };
    assert.deepEqual(suggestCounterItem(physHealRecap, []), { itemId: 'grievous_linter', reasonKey: 'recap.reason.phys' }, 'heavy lifesteal phys killer -> grievous_linter');

    const magicRecap = { totalDmg: 1000, totals: { phys: 100, magic: 850, trueDmg: 50 }, ccMs: 0, ccCount: 0, killerItems: ['stackoverflow'] };
    assert.deepEqual(suggestCounterItem(magicRecap, []), { itemId: 'vpn_hoodie', reasonKey: 'recap.reason.magic' }, 'high magic -> vpn_hoodie');
    assert.deepEqual(suggestCounterItem(magicRecap, ['vpn_hoodie']), { itemId: 'guardian_backup', reasonKey: 'recap.reason.magic' }, 'skip owned vpn_hoodie -> guardian_backup');

    const burstRecap = { totalDmg: 1000, totals: { phys: 300, magic: 250, trueDmg: 450 }, ccMs: 0, ccCount: 0, killerItems: [] };
    assert.deepEqual(suggestCounterItem(burstRecap, []), { itemId: 'guardian_backup', reasonKey: 'recap.reason.burst' }, 'high true/burst -> guardian_backup');

    // 10c. TeamRoom + Cc.js Death Recap 2.0 integration
    {
      const h = makeHeadlessRoom({ custom: true, name: 'R14Blue', roomName: 'R14Recap' });
      const { room } = h;
      const blueCl = h.addClient('b1', { name: 'R14Blue', champ: 'pixel', autoLock: true }).client;
      const redCl = h.addClient('r1', { name: 'R14Red', champ: 'oncall', autoLock: true }).client;
      assert.equal(room._doSide(redCl, { team: 'red' }), true);
      h.startPlaying();

      const blue = room.champs.get('b1');
      const red = room.champs.get('r1');
      blue.x = 3000; blue.y = 3000;
      red.x = 3120; red.y = 3000;
      red.items[0] = 'ultrawide';
      red.items[1] = 'rgb_keyboard';
      blue.items[0] = 'mouse';
      blueCl.sent.length = 0;

      advance(200);
      room._applyCC(blue, { stun: { ms: 1000 } }, fakeNow, red);
      advance(300);
      room._applyCC(blue, { charm: { ms: 900 } }, fakeNow, red);
      advance(100);
      room._dealDamage(red, blue, blue.maxHp + 500, { kind: 'skill', slot: 'q', dmgType: 'physical' });

      const recaps = blueCl.sent.filter((m) => m.type === 'deathRecap').map((m) => m.payload);
      assert.equal(recaps.length, 1, 'TeamRoom emits deathRecap 2.0');
      assert.ok(recaps[0].ccMs >= 1000, `TeamRoom deathRecap records CC ms (got ${recaps[0].ccMs})`);
      assert.equal(recaps[0].ccCount, 2, 'TeamRoom deathRecap counts both stun and charm');
      assert.deepEqual(recaps[0].killerItems, ['ultrawide', 'rgb_keyboard'], 'TeamRoom deathRecap attaches killerItems');
      assert.deepEqual(recaps[0].counter, { itemId: 'git_revert', reasonKey: 'recap.reason.cc' }, 'TeamRoom deathRecap suggests git_revert on heavy CC');

      advance(500);
      room._respawn(blue, fakeNow);
      assert.equal(blue._ccLedger.length, 0, 'TeamRoom _respawn clears _ccLedger');
      room.onDispose();
    }

    // 10d. OfflineSim Death Recap 2.0 parity
    {
      const emitted = [];
      const sim = new OfflineSim({
        champ: 'pixel',
        name: 'R14Local',
        emit: (type, payload) => { if (type === 'deathRecap') emitted.push(payload); },
        lobbyMs: 0,
        sandbox: false,
        botLevel: 'standard',
      });
      sim.receive('startNow');

      const me = sim.state.champions.get(sim.localId);
      const foe = [...sim.state.champions.values()].find((c) => c.team === 'red');
      me.x = 3000; me.y = 3000;
      foe.x = 3120; foe.y = 3000;
      foe.items[0] = 'ultrawide';
      foe.items[1] = 'rgb_keyboard';
      me.items[0] = 'mouse';

      sim.t += 200;
      sim._ccApply(foe, me, 'charm', { ms: 900 });
      sim.t += 300;
      sim._recordCcStat(foe, me, 1000, 'stun');
      sim.t += 100;
      sim._damage(me, me.maxHp * 3, foe, false, false, 'physical', { slot: 'q', kind: 'skill' });

      assert.equal(emitted.length, 1, 'OfflineSim emits deathRecap 2.0');
      assert.ok(emitted[0].ccMs >= 1000, `OfflineSim deathRecap records CC ms (got ${emitted[0].ccMs})`);
      assert.equal(emitted[0].ccCount, 2, 'OfflineSim deathRecap counts both CC hits');
      assert.deepEqual(emitted[0].killerItems, ['ultrawide', 'rgb_keyboard'], 'OfflineSim deathRecap attaches killerItems');
      assert.deepEqual(emitted[0].counter, { itemId: 'git_revert', reasonKey: 'recap.reason.cc' }, 'OfflineSim deathRecap suggests git_revert on heavy CC');

      sim._respawn(me);
      assert.equal(me._ccLedger.length, 0, 'OfflineSim _respawn clears _ccLedger');
    }

    // 10e. Round 14 EN/VI i18n keys (14 keys + placeholder interpolation)
    const r14Keys = [
      'recap.ccSuffered', 'recap.killerBuild', 'recap.counterHint', 'recap.openShop',
      'recap.reason.phys', 'recap.reason.magic', 'recap.reason.cc', 'recap.reason.burst',
      'mm.epicUp', 'mm.inhibRespawn', 'mm.clickPan', 'mm.bossDragon', 'mm.bossBaron', 'mm.bossRift',
    ];
    setLang('en');
    const enR14 = {};
    for (const k of r14Keys) {
      const v = t(k);
      assert.notEqual(v, k, `EN key ${k} resolves`);
      enR14[k] = v;
    }
    assert.equal(t('recap.ccSuffered', { sec: '2.4', count: 3 }), '2.4s CC (3)', 'EN recap.ccSuffered interpolates');
    assert.ok(t('mm.inhibRespawn', { time: '3:45' }).includes('3:45'), 'EN mm.inhibRespawn interpolates');
    setLang('vi');
    for (const k of r14Keys) {
      const v = t(k);
      assert.notEqual(v, k, `VI key ${k} resolves`);
      assert.notEqual(v, enR14[k], `VI key ${k} is localized`);
    }
    assert.ok(t('recap.ccSuffered', { sec: '2.4', count: 3 }).includes('2.4') && t('recap.ccSuffered', { sec: '2.4', count: 3 }).includes('3'), 'VI recap.ccSuffered interpolates');
    assert.ok(t('mm.inhibRespawn', { time: '3:45' }).includes('3:45'), 'VI mm.inhibRespawn interpolates');
    setLang('en');

    // 10f. Zero Node 25 --localstorage-file stderr warnings in fresh headless subprocess
    const probeScript = [
      "import { SaveManager } from './src/core/SaveManager.js';",
      "import { fxAllowed } from './src/core/FxPrefs.js';",
      "import { getRendererPref, resolveRendererMode } from './src/core/RendererPref.js';",
      "import { AudioManager } from './src/core/AudioManager.js';",
      "SaveManager.getSettings();",
      "SaveManager.setSettings({ colorblind: true });",
      "if (SaveManager.getSettings().colorblind !== true) process.exit(2);",
      "if (SaveManager.getTrophies().total !== 8) process.exit(3);",
      "fxAllowed('shake');",
      "getRendererPref();",
      "resolveRendererMode({ probeFn: () => ({ supported: false, reason: 'no_webgl2' }) });",
      "AudioManager.isMuted();",
    ].join(' ');
    const proc = spawnSync(process.execPath, ['--input-type=module', '-e', probeScript], {
      cwd: rootDir,
      encoding: 'utf8',
    });
    assert.equal(proc.status, 0, `headless storage probe exited cleanly (stderr=${proc.stderr})`);
    assert.equal(String(proc.stderr || '').includes('--localstorage-file'), false, `zero --localstorage-file stderr warnings (got: ${proc.stderr})`);

    // 10g. Round 18 Trophy Wall EN/VI i18n (21 keys + {done}/{total} interpolation)
    const trophyIds = [
      'aurora_shipped', 'p0_hotfix_slayer', 'overdrive_legend', 'tenx_engineer',
      'first_blood_hero', 'gate_breaker', 'champ_master', 'zero_downtime',
    ];
    const r18Keys = [
      'trophy.tab', 'trophy.wall', 'trophy.progress', 'trophy.unlocked', 'trophy.locked',
      ...trophyIds.flatMap((id) => [`trophy.${id}.title`, `trophy.${id}.desc`]),
    ];
    assert.equal(r18Keys.length, 21, 'Round 18 defines exactly 21 trophy.* i18n keys');
    setLang('en');
    const enR18 = {};
    for (const k of r18Keys) {
      const v = t(k);
      assert.notEqual(v, k, `EN key ${k} resolves`);
      enR18[k] = v;
    }
    assert.ok(t('trophy.progress', { done: 3, total: 8 }).includes('3/8'), 'EN trophy.progress interpolates {done}/{total}');
    setLang('vi');
    for (const k of r18Keys) {
      const v = t(k);
      assert.notEqual(v, k, `VI key ${k} resolves`);
      assert.notEqual(v, enR18[k], `VI key ${k} is localized`);
    }
    assert.ok(t('trophy.progress', { done: 3, total: 8 }).includes('3/8'), 'VI trophy.progress interpolates {done}/{total}');
    setLang('en');
  }

  // =========================================================================
  // 11. Round 23: Unified / Search Hotkey, Shop Affordability Pulse & EN/VI Parity
  // =========================================================================
  {
    const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
    const viRaw = fs.readFileSync(path.join(rootDir, 'assets/locales/vi.json'), 'utf8');
    const i18nRaw = fs.readFileSync(path.join(rootDir, 'src/core/I18n.js'), 'utf8');
    assert.equal(/[^\x00-\x7f]/.test(viRaw), false, 'vi.json remains pure ASCII');
    assert.equal(/[^\x00-\x7f]/.test(i18nRaw), false, 'I18n.js remains pure ASCII');

    const r23Keys = [
      'select.searchPlaceholder',
      'select.searchKeyHint',
      'shop.searchKeyHint',
      'ctrl.shopSearch',
    ];
    setLang('en');
    const enR23 = {};
    for (const k of r23Keys) {
      const v = t(k);
      assert.notEqual(v, k, `EN key ${k} resolves`);
      enR23[k] = v;
    }
    setLang('vi');
    for (const k of r23Keys) {
      const v = t(k);
      assert.notEqual(v, k, `VI key ${k} resolves`);
      assert.notEqual(v, enR23[k], `VI key ${k} is localized`);
    }
    setLang('en');

    const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    const shopSrc = fs.readFileSync(path.join(rootDir, 'src/three/hud/shop.js'), 'utf8');
    const selectSrc = fs.readFileSync(path.join(rootDir, 'src/three/screens/select.js'), 'utf8');
    const hudCss = fs.readFileSync(path.join(rootDir, 'src/three/hud/hud-lol.css'), 'utf8');

    assert.equal(emojiRe.test(shopSrc), false, 'shop.js contains zero raw Unicode emojis');
    assert.equal(emojiRe.test(selectSrc), false, 'select.js contains zero raw Unicode emojis');

    // Shop unified /, Esc, Enter & .bsx-kbd wiring
    assert.ok(shopSrc.includes('bsx-kbd'), 'shop.js renders .bsx-kbd shortcut hint');
    assert.ok(/['"]\/['"]|Slash/.test(shopSrc), 'shop.js binds / search shortcut');
    assert.ok(shopSrc.includes('Escape'), 'shop.js handles Escape clear-or-close');
    assert.ok(shopSrc.includes('Enter'), 'shop.js handles Enter quick-focus on first search match');

    // Champ Select unified /, Esc, Enter & .sel-kbd wiring
    assert.ok(selectSrc.includes('sel-kbd'), 'select.js renders .sel-kbd shortcut badge');
    assert.ok(/['"]\/['"]|Slash/.test(selectSrc), 'select.js binds / search shortcut');
    assert.ok(selectSrc.includes('Escape'), 'select.js handles Escape clear-or-blur');
    assert.ok(selectSrc.includes('Enter'), 'select.js handles Enter pick first filtered champion');
    assert.ok(selectSrc.includes('select.searchPlaceholder'), 'select.js uses select.searchPlaceholder i18n key');

    // Shop affordability pulse & reduced-motion guard in hud-lol.css
    assert.ok(hudCss.includes('.bsx-kbd'), 'hud-lol.css styles .bsx-kbd');
    assert.ok(hudCss.includes('.bsx-it.can-full'), 'hud-lol.css styles .bsx-it.can-full gold affordability pulse');
    assert.ok(hudCss.includes('prefers-reduced-motion'), 'hud-lol.css guards animations with prefers-reduced-motion');
  }

  origLog('ux_audio_features: all 11 suites passed (recap, ping, attackMove, stats, multikill/ace, spectator, OfflineSim parity, i18n/emoji/lowHpPulse, adaptiveAudio/colorblind/controlsI18n, zeroWarnStorage/recap2.0, searchHotkeys/shopPulse)');
} finally {
  Date.now = REAL_DATE_NOW;
  console.log = origLog;
}
