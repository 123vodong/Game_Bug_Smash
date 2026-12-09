// server/tests/objectives_ai_smoke.mjs — automated smoke tests for Spec 2:
// Laning Objectives (Firewall Plating, Golden Bug Sprint Stacks & Release Soul,
// CI Runner Herald & Siege Bot) and Bot AI role/jungler assignment across
// BOTH TeamRoom (authoritative server) and OfflineSim (local simulation).
// Run: node server/tests/objectives_ai_smoke.mjs
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import assert from 'node:assert/strict';
import { FOUNTAIN, EPIC_SPOTS } from '../../shared/moba/map.js';
import {
  TOWER,
  EPICS,
  CI_BOT,
  TURRET_PLATES,
  TURRET_PLATE_END_MS,
  TURRET_PLATE_GOLD,
  SPRINT_MAX_STACKS,
  RELEASE_SOUL,
  turretPlatesRemaining,
  sprintBonusesFor,
  parseObjectivesState,
} from '../../shared/moba/rules.js';
import { TeamRoom } from '../rooms/TeamRoom.js';
import { OfflineSim } from '../../src/entities/moba/OfflineSim.js';

// Deterministic fake clock for objective windows, cooldowns, and dashes.
const REAL_DATE_NOW = Date.now;
let fakeNow = 1_760_200_000_000;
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

  room.roomId = `obj_${Math.floor(Math.random() * 1e6)}`;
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
    champ: opts.champ || 'pixel',
    name: opts.name || 'Tester',
    enemies: opts.enemies || null,
    emit: (type, payload) => emitted.push({ ts: fakeNow, type, payload }),
    lobbyMs: 0,
    sandbox: false,
    botLevel: opts.botLevel || 'standard',
  });
  sim.receive('startNow');
  assert.equal(sim.state.phase, 'playing', 'OfflineSim enters playing phase');
  return { sim, emitted };
}

try {
  // =========================================================================
  // 1. Pure Rules Helpers (shared/moba/rules.js)
  // =========================================================================
  {
    const t1 = { alive: true, kind: 'tower', tier: 1, hp: 2100, maxHp: 2100 };
    assert.equal(turretPlatesRemaining(t1, 0), 5);
    assert.equal(turretPlatesRemaining({ ...t1, hp: 1680 }, 120000), 4, 'exact 80% HP -> 4 plates');
    assert.equal(turretPlatesRemaining({ ...t1, hp: 1679 }, 120000), 4, '<80% HP -> 4 plates');
    assert.equal(turretPlatesRemaining({ ...t1, hp: 1260 }, 120000), 3, '60% HP -> 3 plates');
    assert.equal(turretPlatesRemaining({ ...t1, hp: 420 }, 120000), 1, '20% HP -> 1 plate');
    assert.equal(turretPlatesRemaining({ ...t1, hp: 1 }, 120000), 1, '1 HP -> 1 plate');
    assert.equal(turretPlatesRemaining({ ...t1, hp: 0 }, 120000), 0, '0 HP -> 0 plates');
    assert.equal(turretPlatesRemaining(t1, TURRET_PLATE_END_MS), 0, 'expired at 10:00');
    assert.equal(turretPlatesRemaining({ ...t1, tier: 2 }, 0), 0, 'T2 towers have 0 plates');
    assert.equal(turretPlatesRemaining({ ...t1, kind: 'core' }, 0), 0, 'Core has 0 plates');
    assert.equal(turretPlatesRemaining({ ...t1, alive: false }, 0), 0, 'dead tower has 0 plates');

    const s0 = sprintBonusesFor(0);
    assert.equal(s0.stacks, 0);
    assert.equal(s0.asPct, 0);
    assert.equal(s0.hasSoul, false);

    const s1 = sprintBonusesFor(1);
    assert.equal(s1.asPct, 0.06);
    assert.equal(s1.hastePct, 0.06);
    assert.equal(s1.adPct, 0);
    assert.equal(s1.hasSoul, false);

    const s2 = sprintBonusesFor(2);
    assert.equal(s2.adPct, 0.08);
    assert.equal(s2.apPct, 0.08);
    assert.equal(s2.armorPct, 0);

    const s3 = sprintBonusesFor(3);
    assert.equal(s3.armorPct, 0.10);
    assert.equal(s3.mrPct, 0.10);
    assert.equal(s3.oocHpRegenPerSec, 0);
    assert.equal(s3.hasSoul, false);

    const s4 = sprintBonusesFor(4);
    assert.equal(s4.stacks, 4);
    assert.ok(Math.abs(s4.oocHpRegenPerSec - 0.0024) < 1e-9);
    assert.equal(s4.hasSoul, true);
    assert.equal(sprintBonusesFor(99).stacks, SPRINT_MAX_STACKS, 'clamped at max stacks');
    assert.equal(sprintBonusesFor(-5).stacks, 0, 'clamped at 0 stacks');

    assert.deepEqual(parseObjectivesState(''), { b: 0, r: 0, heraldAt: 0, heraldUp: false, heraldDone: false });
    assert.deepEqual(parseObjectivesState('{bad json'), { b: 0, r: 0, heraldAt: 0, heraldUp: false, heraldDone: false });
    assert.deepEqual(
      parseObjectivesState({ objectivesJson: JSON.stringify({ b: 7, r: -1, heraldAt: 42000, heraldUp: true, heraldDone: false }) }),
      { b: 4, r: 0, heraldAt: 42000, heraldUp: true, heraldDone: false }
    );
  }

  // =========================================================================
  // 2. Outer T1 Turret Plating — TeamRoom + OfflineSim Parity
  // =========================================================================
  {
    // 2a. TeamRoom
    const h = makeHeadlessRoom({ custom: true, name: 'PlateA', roomName: 'PlateRoom' });
    const { room, broadcasts } = h;
    const b1Cl = h.addClient('b1', { name: 'PlateA', champ: 'pixel', autoLock: true }).client;
    h.addClient('b2', { name: 'PlateB', champ: 'dev', autoLock: true });
    h.startPlaying();

    const tw = room.structs.get('red_mid_1');
    assert.ok(tw && tw.tier === 1 && tw.platesActive && tw.platesBroken === 0, 'TeamRoom red_mid_1 starts with active plates');

    for (const c of room.champs.values()) {
      const f = FOUNTAIN[c.team];
      c.x = f.x; c.y = f.y;
    }
    const b1 = room.champs.get('b1');
    const b2 = room.champs.get('b2');
    b1.x = tw.x - 200; b1.y = tw.y + 200;
    b2.x = tw.x - 250; b2.y = tw.y + 250;
    // Place an allied blue minion near the tower so backdoor guard is consistently inactive.
    room.units.set('u_plate_min', {
      id: 'u_plate_min', etype: 'unit', utype: 'minion', team: 'blue', kind: 'melee', lane: 'mid',
      x: tw.x - 100, y: tw.y + 100, radius: 22, hp: 500, maxHp: 500, alive: true, resetting: false,
      armor: 0, dmg: 0, range: 70, speed: 0, atkMs: 9999, atkReadyAt: fakeNow + 9e8, retargetAt: fakeNow + 9e8,
      forcedUntil: 0, target: '', path: [{ x: tw.x, y: tw.y }], wp: 0, par: 0, hitSeq: 0,
      stunnedUntil: 0, rootedUntil: 0, slowUntil: 0, slowPct: 0, removeAt: 0, nav: null, knock: null,
      s: { x: tw.x - 100, y: tw.y + 100, hp: 500, maxHp: 500, alive: true, hit_seq: 0 },
    });
    room._rebuildGrid();

    // Baseline physical probe at 0 plates broken (armor = 40).
    const probe0 = room._dealDamage(b1, tw, 100, { kind: 'atk', dmgType: 'physical' });
    tw.hp = tw.maxHp;

    const g1Before = b1.gold;
    const g2Before = b2.gold;
    b1Cl.sent.length = 0;

    // Deal true damage to drop tower strictly below 80% HP -> breaks 1 plate.
    const dropDmg = Math.ceil(tw.maxHp * 0.22);
    room._dealDamage(b1, tw, dropDmg, { kind: 'skill', trueDmg: true });

    assert.equal(tw.platesBroken, 1, 'TeamRoom: breaking below 80% increments platesBroken to 1');
    assert.equal(turretPlatesRemaining(tw, room.matchMs(fakeNow)), 4);
    const expectedSplit = Math.round(TURRET_PLATE_GOLD / 2);
    assert.equal(b1.gold - g1Before, expectedSplit, 'TeamRoom: local plate gold split to attacker 1');
    assert.equal(b2.gold - g2Before, expectedSplit, 'TeamRoom: local plate gold split to nearby ally 2');

    const plateFx = b1Cl.sent.filter((m) => m.type === 'fx' && m.payload.k === 'plateBreak').map((m) => m.payload);
    assert.equal(plateFx.length, 1, 'TeamRoom: emits plateBreak fx');
    assert.equal(plateFx[0].id, 'red_mid_1');
    assert.equal(plateFx[0].remaining, 4);
    assert.equal(plateFx[0].gold, expectedSplit);

    // Armor increased while plates active (+25 per broken plate).
    const probe1 = room._dealDamage(b1, tw, 100, { kind: 'atk', dmgType: 'physical' });
    assert.ok(probe1 < probe0, `TeamRoom: plated tower armor increases after plate break (${probe1} < ${probe0})`);

    // Advance past TURRET_PLATE_END_MS (10:00) -> plates drop with announce & armor reverts.
    broadcasts.length = 0;
    advance(TURRET_PLATE_END_MS + 1000);
    room._tick(50);
    assert.equal(room._platesExpired, true);
    assert.equal(tw.platesActive, false, 'TeamRoom: plates shed after 10:00');
    const fallAnn = broadcasts.filter((b) => b.type === 'announce' && b.payload.cue === 'plates_fall');
    assert.equal(fallAnn.length, 1, 'TeamRoom: emits plates_fall announce at 10:00');

    const probePost = room._dealDamage(b1, tw, 100, { kind: 'atk', dmgType: 'physical' });
    assert.ok(probePost > probe1, `TeamRoom: tower loses bonus plate armor after 10:00 (${probePost} > ${probe1})`);
    assert.ok(Math.abs(probePost - probe0) <= 1, 'TeamRoom: post-10:00 tower damage matches base armor');

    room.onDispose();

    // 2b. OfflineSim
    const { sim, emitted } = makeOfflineSim({ champ: 'pixel' });
    const offTw = sim.state.structures.get('red_mid_1');
    assert.ok(offTw && offTw.tier === 1 && offTw.platesActive && offTw.platesBroken === 0);

    for (const c of sim.state.champions.values()) {
      const f = FOUNTAIN[c.team];
      c.x = f.x; c.y = f.y;
    }
    const me = sim.state.champions.get(sim.localId);
    me.x = offTw.x - 200; me.y = offTw.y + 200;
    sim._addUnit({ team: 'blue', kind: 'melee', x: offTw.x - 100, y: offTw.y + 100, hp: 500 });

    const offProbe0 = sim._damage(offTw, 100, me, false, false, 'physical');
    offTw.hp = offTw.maxHp;

    const gold0 = me.gold;
    emitted.length = 0;
    sim._damage(offTw, Math.ceil(offTw.maxHp * 0.22), me, false, true, 'true');

    assert.equal(offTw.platesBroken, 1, 'OfflineSim: breaking below 80% increments platesBroken to 1');
    assert.equal(me.gold - gold0, TURRET_PLATE_GOLD, 'OfflineSim: solo attacker receives full 125g plate gold');
    const offPlateFx = emitted.filter((e) => e.type === 'fx' && e.payload.k === 'plateBreak').map((e) => e.payload);
    assert.equal(offPlateFx.length, 1, 'OfflineSim: emits plateBreak fx');
    assert.equal(offPlateFx[0].id, 'red_mid_1');
    assert.equal(offPlateFx[0].remaining, 4);

    const offProbe1 = sim._damage(offTw, 100, me, false, false, 'physical');
    assert.ok(offProbe1 < offProbe0, `OfflineSim: plated tower armor increases (${offProbe1} < ${offProbe0})`);

    emitted.length = 0;
    sim.update(50, advance(TURRET_PLATE_END_MS + 1000));
    assert.equal(offTw.platesActive, false, 'OfflineSim: plates drop at 10:00');
    assert.ok(emitted.some((e) => e.type === 'announce' && e.payload.cue === 'plates_fall'), 'OfflineSim: announces plates_fall');
    const offProbePost = sim._damage(offTw, 100, me, false, false, 'physical');
    assert.ok(offProbePost > offProbe1, 'OfflineSim: tower loses plate bonus armor after 10:00');
  }

  // =========================================================================
  // 3. Golden Bug Sprint Stacks & Release Soul — TeamRoom + OfflineSim Parity
  // =========================================================================
  {
    // 3a. TeamRoom
    const h = makeHeadlessRoom({ custom: true, name: 'SoulDev', roomName: 'SoulRoom' });
    const { room, broadcasts } = h;
    const b1Cl = h.addClient('b1', { name: 'SoulDev', champ: 'dev', autoLock: true }).client;
    const r1Cl = h.addClient('r1', { name: 'SoulTarget', champ: 'pixel', autoLock: true }).client;
    assert.equal(room._doSide(r1Cl, { team: 'red' }), true);
    h.startPlaying();

    const b1 = room.champs.get('b1');
    const r1 = room.champs.get('r1');
    // Park b1 far from epic pit so golden kill XP doesn't level b1 and confound stat delta checks.
    b1.x = FOUNTAIN.blue.x; b1.y = FOUNTAIN.blue.y;
    room._recalc(b1, fakeNow);

    const baseAs = b1.as;
    const baseHaste = b1.haste;
    const baseAd = b1.ad;
    const baseArmor = b1.armor;

    const slayGolden = () => {
      room._spawnEpic('golden', fakeNow);
      const u = room._epicUnit('golden');
      assert.ok(u, 'TeamRoom: Golden Bug spawned');
      room._onUnitDeath(u, b1, fakeNow);
    };

    slayGolden();
    assert.equal(parseObjectivesState(room.state).b, 1, 'TeamRoom: stack 1 synced to objectivesJson');
    assert.ok(b1.as > baseAs, 'TeamRoom: stack 1 increases AS');
    assert.ok(b1.haste > baseHaste, 'TeamRoom: stack 1 increases haste');

    slayGolden();
    assert.equal(parseObjectivesState(room.state).b, 2, 'TeamRoom: stack 2 synced');
    assert.ok(b1.ad > baseAd, 'TeamRoom: stack 2 increases AD');

    slayGolden();
    assert.equal(parseObjectivesState(room.state).b, 3, 'TeamRoom: stack 3 synced');
    assert.ok(b1.armor > baseArmor, 'TeamRoom: stack 3 increases Armor');

    broadcasts.length = 0;
    slayGolden();
    assert.equal(parseObjectivesState(room.state).b, 4, 'TeamRoom: stack 4 synced');
    assert.ok(broadcasts.some((b) => b.type === 'announce' && b.payload.cue === 'release_soul'), 'TeamRoom: stack 4 announces release_soul');
    room._syncChamp(b1, fakeNow);
    assert.ok(b1.s.buffs.split(',').includes(RELEASE_SOUL.id), 'TeamRoom: stack 4 activates releaseSoul buff tag');

    // Release Soul burst proc on champion damage + 4s cooldown enforcement.
    b1.x = 3000; b1.y = 3000;
    r1.x = 3120; r1.y = 3000;
    r1.maxHp = 3000; r1.hp = 3000;
    room._updateBushes();
    b1Cl.sent.length = 0;

    const dealt1 = room._dealDamage(b1, r1, 80, { kind: 'atk', dmgType: 'physical' });
    const hpLost1 = 3000 - r1.hp;
    assert.ok(hpLost1 > dealt1, `TeamRoom: Release Soul adds burst damage (${hpLost1} > ${dealt1})`);
    assert.equal(b1Cl.sent.filter((m) => m.type === 'fx' && m.payload.k === 'soulProc').length, 1, 'TeamRoom: emits soulProc fx');
    assert.ok(b1._soulMsUntil > fakeNow, 'TeamRoom: Release Soul grants temporary MS buff');

    // Immediate hit within 4s CD must NOT proc again.
    b1Cl.sent.length = 0;
    const hpBefore2 = r1.hp;
    const dealt2 = room._dealDamage(b1, r1, 80, { kind: 'atk', dmgType: 'physical' });
    assert.equal(b1Cl.sent.filter((m) => m.type === 'fx' && m.payload.k === 'soulProc').length, 0, 'TeamRoom: Release Soul respects 4s cooldown');
    assert.ok(Math.abs((hpBefore2 - r1.hp) - dealt2) < 1e-6, 'TeamRoom: no extra soul burst during cooldown');

    // After RELEASE_SOUL.cdMs (4000 ms), Release Soul procs again.
    advance(RELEASE_SOUL.cdMs);
    b1Cl.sent.length = 0;
    room._dealDamage(b1, r1, 80, { kind: 'skill', dmgType: 'magic' });
    assert.equal(b1Cl.sent.filter((m) => m.type === 'fx' && m.payload.k === 'soulProc').length, 1, 'TeamRoom: Release Soul procs again after 4s CD');

    room.onDispose();

    // 3b. OfflineSim
    const { sim, emitted } = makeOfflineSim({ champ: 'dev', enemies: ['pixel'] });
    const me = sim.state.champions.get(sim.localId);
    const foe = [...sim.state.champions.values()].find((c) => c.team === 'red' && c.champ === 'pixel');
    me.x = FOUNTAIN.blue.x; me.y = FOUNTAIN.blue.y;
    sim._recalc(me, false);

    const oAs = me.as;
    const oHaste = me.haste;
    const oAd = me.ad;
    const oArmor = me.armor;

    const slayOffGolden = () => {
      const u = sim._spawnEpic('golden');
      assert.ok(u, 'OfflineSim: Golden Bug spawned');
      sim._kill(u, me);
    };

    slayOffGolden();
    assert.equal(parseObjectivesState(sim.state).b, 1);
    assert.ok(me.as > oAs && me.haste > oHaste, 'OfflineSim: stack 1 increases AS and haste');

    slayOffGolden();
    assert.equal(parseObjectivesState(sim.state).b, 2);
    assert.ok(me.ad > oAd, 'OfflineSim: stack 2 increases AD');

    slayOffGolden();
    assert.equal(parseObjectivesState(sim.state).b, 3);
    assert.ok(me.armor > oArmor, 'OfflineSim: stack 3 increases Armor');

    emitted.length = 0;
    slayOffGolden();
    assert.equal(parseObjectivesState(sim.state).b, 4);
    assert.ok(me.buffs.split(',').includes(RELEASE_SOUL.id), 'OfflineSim: stack 4 sets releaseSoul buff tag');
    assert.ok(emitted.some((e) => e.type === 'announce' && e.payload.cue === 'release_soul'), 'OfflineSim: announces release_soul');

    me.x = 3000; me.y = 3000;
    foe.x = 3120; foe.y = 3000;
    foe.maxHp = 3000; foe.hp = 3000;
    foe.shield = 0;
    sim._updateBushes();
    emitted.length = 0;
    const oDealt1 = sim._damage(foe, 80, me, false, false, 'physical', { kind: 'atk' });
    assert.ok((3000 - foe.hp) > oDealt1, 'OfflineSim: Release Soul deals extra burst damage');
    assert.equal(emitted.filter((e) => e.type === 'fx' && e.payload.k === 'soulProc').length, 1, 'OfflineSim: emits soulProc fx');

    emitted.length = 0;
    sim._damage(foe, 80, me, false, false, 'physical', { kind: 'atk' });
    assert.equal(emitted.filter((e) => e.type === 'fx' && e.payload.k === 'soulProc').length, 0, 'OfflineSim: Release Soul respects 4s CD');

    sim.t = advance(RELEASE_SOUL.cdMs);
    emitted.length = 0;
    sim._damage(foe, 80, me, false, false, 'physical', { kind: 'skill' });
    assert.equal(emitted.filter((e) => e.type === 'fx' && e.payload.k === 'soulProc').length, 1, 'OfflineSim: Release Soul procs after 4s CD');
  }

  // =========================================================================
  // 4. CI Runner (herald) & Siege Bot (siege_bot) — TeamRoom + OfflineSim
  // =========================================================================
  {
    // 4a. TeamRoom: 6:00-13:00 spawn/despawn handover to THE DEADLINE
    const h1 = makeHeadlessRoom({ custom: true, name: 'HeraldWatch', roomName: 'HeraldWinRoom' });
    const { room: r1 } = h1;
    h1.addClient('b1', { name: 'HeraldWatch', champ: 'pixel', autoLock: true });
    h1.startPlaying();

    const tStart = r1.state.startedAt;
    // Before 6:00 -> not spawned
    fakeNow = tStart + EPICS.herald.firstSpawnMs - 1000;
    r1._tickCampsAndEpics(fakeNow);
    assert.equal(r1._epicUnit('herald'), null, 'TeamRoom: herald does not spawn before 6:00');
    assert.equal(parseObjectivesState(r1.state).heraldUp, false);

    // At 6:00 -> spawns cleanly
    fakeNow = tStart + EPICS.herald.firstSpawnMs;
    r1._tickCampsAndEpics(fakeNow);
    const herald1 = r1._epicUnit('herald');
    assert.ok(herald1 && herald1.alive, 'TeamRoom: herald spawns at 6:00');
    assert.equal(parseObjectivesState(r1.state).heraldUp, true);
    assert.equal(parseObjectivesState(r1.state).heraldDone, false);

    // At 13:00 (out of combat) -> despawns cleanly & hands over pit to THE DEADLINE
    fakeNow = tStart + EPICS.herald.despawnMs;
    r1._tickCampsAndEpics(fakeNow);
    assert.equal(r1._epicUnit('herald'), null, 'TeamRoom: herald despawns cleanly at 13:00');
    assert.equal(parseObjectivesState(r1.state).heraldUp, false);
    assert.equal(parseObjectivesState(r1.state).heraldDone, true);
    assert.ok(r1._epicUnit('deadline'), 'TeamRoom: THE DEADLINE spawns in upper pit after herald handover');
    r1.onDispose();

    // 4b. TeamRoom: slaying herald -> allied siege_bot, 10% tower dmg cap, ramming enemy tower
    const h2 = makeHeadlessRoom({ custom: true, name: 'Slayer', roomName: 'SiegeRoom' });
    const { room: r2 } = h2;
    const b1Cl = h2.addClient('b1', { name: 'Slayer', champ: 'dev', autoLock: true }).client;
    h2.startPlaying();

    fakeNow = r2.state.startedAt + EPICS.herald.firstSpawnMs + 5000;
    r2._tickCampsAndEpics(fakeNow);
    const hu = r2._epicUnit('herald');
    assert.ok(hu, 'TeamRoom: herald spawned for kill test');
    const slayer = r2.champs.get('b1');
    slayer.x = EPIC_SPOTS.deadline.x;
    slayer.y = EPIC_SPOTS.deadline.y;
    r2._onUnitDeath(hu, slayer, fakeNow);

    const siegeBot = [...r2.units.values()].find((u) => u.alive && u.kind === 'siege_bot' && u.team === 'blue');
    assert.ok(siegeBot, 'TeamRoom: slaying herald spawns allied blue siege_bot');
    assert.equal(parseObjectivesState(r2.state).heraldDone, true);

    // Tower damage taken by siege_bot is capped at 10% maxHp.
    const redTw = r2.structs.get('red_mid_1');
    for (const c of r2.champs.values()) { const f = FOUNTAIN[c.team]; c.x = f.x; c.y = f.y; }
    siegeBot.x = redTw.x - 500; // inside TOWER.range (600), outside CI_BOT.chargeRange (420)
    siegeBot.y = redTw.y;
    siegeBot.hp = siegeBot.maxHp;
    redTw.atkReadyAt = 0;
    redTw.scanAt = 0;
    redTw.target = '';
    r2._rebuildGrid();

    r2._tickTower(redTw, fakeNow);
    assert.equal(redTw.target, siegeBot.id, 'TeamRoom: tower targets siege_bot');
    // Drain projectile travel time
    advance(600);
    r2._tickShots(fakeNow);
    const expectedTowerHit = Math.round(siegeBot.maxHp * TOWER.dmgSiegeBotPctMaxHp);
    assert.equal(siegeBot.maxHp - siegeBot.hp, expectedTowerHit, 'TeamRoom: tower damage on siege_bot capped at 10% maxHp');

    // Ramming enemy tower: place within CI_BOT.chargeRange (420) -> windup -> dash -> slam!
    siegeBot.hp = siegeBot.maxHp;
    siegeBot.x = redTw.x - 300;
    siegeBot.y = redTw.y;
    siegeBot.chargeState = 'idle';
    siegeBot.chargeCdUntil = 0;
    const twHpBeforeSlam = redTw.hp;
    const botHpBeforeSlam = siegeBot.hp;
    b1Cl.sent.length = 0;

    r2._tickSiegeBot(siegeBot, 50, fakeNow);
    assert.equal(siegeBot.chargeState, 'windup', 'TeamRoom: siege_bot enters charge windup near tower');
    assert.ok(b1Cl.sent.some((m) => m.type === 'fx' && m.payload.k === 'heraldCharge'), 'TeamRoom: emits heraldCharge fx');

    advance(CI_BOT.chargeWindupMs);
    for (let i = 0; i < 15 && siegeBot.chargeState !== 'idle'; i++) {
      r2._tickSiegeBot(siegeBot, 50, advance(50));
    }
    const expectedSlam = Math.round(CI_BOT.slamBaseDmg + redTw.maxHp * CI_BOT.slamTowerMaxHpPct);
    assert.equal(twHpBeforeSlam - redTw.hp, expectedSlam, 'TeamRoom: siege_bot ram deals expected true slam damage');
    assert.equal(botHpBeforeSlam - siegeBot.hp, Math.round(siegeBot.maxHp * CI_BOT.slamSelfHpCostPct), 'TeamRoom: siege_bot takes 40% maxHp recoil');
    assert.ok(b1Cl.sent.some((m) => m.type === 'fx' && m.payload.k === 'heraldSlam'), 'TeamRoom: emits heraldSlam fx');
    r2.onDispose();

    // 4c. OfflineSim: herald spawn/despawn handover + siege_bot 10% cap & ram
    const { sim: s1 } = makeOfflineSim({ champ: 'dev' });
    const oStart = s1.state.startedAt;
    s1.t = oStart + EPICS.herald.firstSpawnMs - 1000;
    s1._tickEpics(s1.t);
    assert.equal(s1._epicUnit('herald'), null, 'OfflineSim: herald does not spawn before 6:00');

    s1.t = oStart + EPICS.herald.firstSpawnMs;
    s1._tickEpics(s1.t);
    assert.ok(s1._epicUnit('herald'), 'OfflineSim: herald spawns at 6:00');
    assert.equal(parseObjectivesState(s1.state).heraldUp, true);

    s1.t = oStart + EPICS.herald.despawnMs;
    s1._tickEpics(s1.t);
    assert.equal(s1._epicUnit('herald'), null, 'OfflineSim: herald despawns at 13:00');
    assert.equal(parseObjectivesState(s1.state).heraldDone, true);
    assert.ok(s1._epicUnit('deadline'), 'OfflineSim: THE DEADLINE spawns after herald handover');

    const { sim: s2, emitted: em2 } = makeOfflineSim({ champ: 'dev' });
    s2.t = s2.state.startedAt + EPICS.herald.firstSpawnMs + 5000;
    s2._tickEpics(s2.t);
    const oHu = s2._epicUnit('herald');
    assert.ok(oHu);
    const oMe = s2.state.champions.get(s2.localId);
    oMe.x = EPIC_SPOTS.deadline.x; oMe.y = EPIC_SPOTS.deadline.y;
    s2._kill(oHu, oMe);

    const oBot = [...s2.state.units.values()].find((u) => u.alive && u.kind === 'siege_bot' && u.team === 'blue');
    assert.ok(oBot, 'OfflineSim: slaying herald deploys allied siege_bot');

    // Tower damage capped at 10% maxHp in OfflineSim
    const oTw = s2.state.structures.get('red_mid_1');
    for (const c of s2.state.champions.values()) { const f = FOUNTAIN[c.team]; c.x = f.x; c.y = f.y; }
    oBot.x = oTw.x - 500; oBot.y = oTw.y;
    oBot.hp = oBot.maxHp;
    oTw._atkAt = 0;
    s2._towerTick(oTw);
    assert.equal(oTw.targetId, oBot.id);
    // Resolve queued projectile timer
    for (const entry of [...s2._timers]) {
      if (entry[0] <= s2.t + 1000) { s2.t = entry[0]; entry[1](); }
    }
    assert.equal(oBot.maxHp - oBot.hp, Math.round(oBot.maxHp * TOWER.dmgSiegeBotPctMaxHp), 'OfflineSim: tower dmg on siege_bot capped at 10% maxHp');

    // Ramming enemy tower in OfflineSim
    oBot.hp = oBot.maxHp;
    oBot.x = oTw.x - 300; oBot.y = oTw.y;
    oBot.chargeState = 'idle';
    oBot.chargeCdUntil = 0;
    const oTwHp0 = oTw.hp;
    em2.length = 0;
    s2._tickSiegeBot(oBot, 0.05);
    assert.equal(oBot.chargeState, 'windup');
    s2.t += CI_BOT.chargeWindupMs;
    for (let i = 0; i < 15 && oBot.chargeState !== 'idle'; i++) {
      s2.t += 50;
      s2._tickSiegeBot(oBot, 0.05);
    }
    assert.equal(oTwHp0 - oTw.hp, Math.round(CI_BOT.slamBaseDmg + oTw.maxHp * CI_BOT.slamTowerMaxHpPct), 'OfflineSim: siege_bot rams tower for full slam damage');
    assert.ok(em2.some((e) => e.type === 'fx' && e.payload.k === 'heraldSlam'), 'OfflineSim: emits heraldSlam fx');
  }

  // =========================================================================
  // 5. Bot AI Role Respect & Jungler Assignment — MobaBots + OfflineSim
  // =========================================================================
  {
    // 5a. TeamRoom + MobaBots: human declares 'jg' -> bots respect it, red team still gets a bot jungler
    const hJg = makeHeadlessRoom({ custom: true, name: 'HumanJg', roomName: 'JgRoleRoom', botLevel: 'standard' });
    const { room: rJg } = hJg;
    hJg.addClient('b1', { name: 'HumanJg', champ: 'dev', autoLock: true });
    assert.equal(rJg._doRole('b1', { role: 'jg' }), true, 'human declares jg role');
    hJg.startPlaying();

    const blueHuman = rJg.champs.get('b1');
    assert.equal(blueHuman.role, 'jungle', 'MobaBots respects human jungle role from draftJson');
    const blueBots = [...rJg.champs.values()].filter((c) => c.team === 'blue' && c.isBot);
    assert.ok(blueBots.every((b) => b.role !== 'jungle'), 'blue bots do not steal human jungle role');
    const redJunglers = [...rJg.champs.values()].filter((c) => c.team === 'red' && c.role === 'jungle');
    assert.ok(redJunglers.length >= 1, 'MobaBots assigns a dedicated jungler on red team');
    rJg.onDispose();

    // 5b. TeamRoom + MobaBots: human declares 'mid' -> bots avoid mid collision AND assign a blue bot jungler
    const hMid = makeHeadlessRoom({ custom: true, name: 'HumanMid', roomName: 'MidRoleRoom', botLevel: 'standard' });
    const { room: rMid } = hMid;
    hMid.addClient('b1', { name: 'HumanMid', champ: 'pixel', autoLock: true });
    assert.equal(rMid._doRole('b1', { role: 'mid' }), true, 'human declares mid role');
    hMid.startPlaying();

    assert.equal(rMid.champs.get('b1').role, 'mid', 'human keeps declared mid role');
    const blueBotsMid = [...rMid.champs.values()].filter((c) => c.team === 'blue' && c.isBot);
    assert.ok(blueBotsMid.every((b) => b.role !== 'mid'), 'blue bots avoid colliding with human mid role');
    assert.ok(blueBotsMid.some((b) => b.role === 'jungle'), 'MobaBots assigns a blue bot jungler');
    rMid.onDispose();

    // 5c. OfflineSim: standard tier ensures both teams have a jungler carrying Smite
    const { sim } = makeOfflineSim({ champ: 'pixel', botLevel: 'standard' });
    for (const team of ['blue', 'red']) {
      const jg = [...sim.state.champions.values()].filter((c) => c.team === team && c._role === 'jungle');
      assert.ok(jg.length >= 1, `OfflineSim assigns a jungler on ${team} team`);
      assert.ok(jg.some((c) => c.spellD === 'smite' || c.spellF === 'smite'), `OfflineSim ${team} jungler equips smite`);
    }
    assert.equal(sim.state.champions.get(sim.localId)._role, 'mid', 'OfflineSim preserves human pixel mid role');
  }

  // =========================================================================
  // 6. Bot Macro IQ — Emergency Core/Inhibitor Base Defense & Epic Contest/Smite Discipline
  // =========================================================================
  {
    const hMac = makeHeadlessRoom({ custom: true, name: 'MacroLead', roomName: 'MacroRoom', botLevel: 'advanced' });
    const { room: rMac } = hMac;
    hMac.addClient('b1', { name: 'MacroLead', champ: 'pixel', autoLock: true });
    hMac.startPlaying();

    const blueBots = [...rMac.champs.values()].filter((c) => c.team === 'blue' && c.isBot);
    const redChamp = [...rMac.champs.values()].find((c) => c.team === 'red');
    assert.ok(blueBots.length >= 2 && redChamp, 'Macro test has blue bots and red champion');

    // 6a. Exposed Deploy Gate Inhibitor defense trigger (even before structure takes damage)
    for (const tid of ['blue_mid_1', 'blue_mid_2', 'blue_mid_3']) {
      const s = rMac.structs.get(tid);
      s.alive = false; s.hp = 0;
    }
    rMac._refreshInvulnerability();
    const blueMidInhib = rMac.structs.get('blue_mid_inhib');
    assert.equal(blueMidInhib.invulnerable, false, 'blue_mid_inhib unlocked after T1-T3 down');
    redChamp.x = blueMidInhib.x + 280; redChamp.y = blueMidInhib.y - 280;
    redChamp.dead = false;
    rMac._updateBushes();
    rMac._rebuildGrid();
    rMac.bots._plan('blue', fakeNow);
    assert.equal(rMac.bots.plans.blue.defend, 'blue_mid_inhib', 'MobaBots defends exposed Deploy Gate Inhibitor against approaching enemy champion');
    assert.equal(rMac.bots.plans.blue.defendUrgent, true, 'Exposed Deploy Gate Inhibitor defense marked urgent');

    // 6b. Production Mech ('super') at Core supersedes Inhibitor; near defender attacks mech, far defender recalls fast
    const blueCore = rMac.structs.get('blue_core');
    const superMech = rMac._addMinion('red', 'mid', 'super', blueCore.x + 260, blueCore.y - 220, 1, false);
    rMac._rebuildGrid();
    rMac.bots._plan('blue', fakeNow);
    assert.equal(rMac.bots.plans.blue.defend, 'blue_core', 'Core threat supersedes Inhibitor defense');
    assert.equal(rMac.bots.plans.blue.defendUrgent, true, 'Core threat marked urgent');

    const nearDef = blueBots[0];
    const nearBrain = rMac.bots.brains.get(nearDef.id);
    nearDef.x = blueCore.x + 120; nearDef.y = blueCore.y - 120; nearDef.hp = nearDef.maxHp; nearDef.order = null;
    const nearCtx = rMac.bots._sense(nearDef, fakeNow);
    assert.equal(rMac.bots._objective(nearBrain, nearDef, nearCtx, fakeNow), true, 'Near defender responds to urgent Core defense');
    assert.equal(nearDef.order?.type, 'attack', 'Near defender actively attacks threatening Production Mech');
    assert.equal(nearDef.order?.id, superMech.id, 'Near defender targets the Production Mech directly');

    const farDef = blueBots[1];
    const farBrain = rMac.bots.brains.get(farDef.id);
    // Park red champions away from farDef and place farDef in open mid river (>2600px from Core, outside enemy tower range)
    for (const rc of rMac.champs.values()) { if (rc.team === 'red') { rc.x = FOUNTAIN.red.x; rc.y = FOUNTAIN.red.y; } }
    farDef.x = 3000; farDef.y = 3000; farDef.hp = farDef.maxHp; farDef.lastDamagedAt = 0; farDef.lastRecallAt = 0; farDef.recallUntil = 0; farDef._attach = null;
    const farCtx = rMac.bots._sense(farDef, fakeNow);
    assert.equal(rMac.bots._objective(farBrain, farDef, farCtx, fakeNow), true, 'Far defender responds to urgent Core defense');
    assert.ok(farDef.recallUntil > fakeNow, 'Far safe defender channels emergency recall to defend Core');
    assert.equal(farBrain.lastMode, 'defend_recall', 'Far defender records defend_recall mode');

    // Clear super mech & reset recall for epic tests
    superMech.alive = false; rMac.units.delete(superMech.id);
    farDef.recallUntil = 0;
    rMac.bots._plan('blue', fakeNow);
    assert.equal(rMac.bots.plans.blue.defendUrgent, false, 'Urgent defense clears once threats are eliminated');

    // 6c. Smite Hold Discipline: jungler holds Smite off normal camps when an epic spawns within 25s
    const blueJg = blueBots.find((c) => c.role === 'jungle') || blueBots[0];
    const jgBrain = rMac.bots.brains.get(blueJg.id);
    blueJg.spells = { d: 'flash', f: 'smite' };
    blueJg.spellCd = { d: 0, f: 0 };
    rMac._tickCampsAndEpics(advance(40000));
    const camp = [...rMac.camps.values()].find((cp) => !cp.epic && cp.side === 'blue' && cp.type === 'big');
    assert.ok(camp, 'Found blue big jungle camp');
    const campMonster = [...camp.unitIds].map((id) => rMac.units.get(id)).find((u) => u && u.alive && u.kind === 'big');
    assert.ok(campMonster, 'Found alive blue big camp monster');
    campMonster.hp = 120; // well within Smite execute threshold
    blueJg.x = campMonster.x + 80; blueJg.y = campMonster.y;
    jgBrain.campId = camp.id;
    rMac.state.epicGoldenAt = fakeNow + 10000; // 10s away (< 25s hold window)
    rMac._rebuildGrid();
    rMac.bots._spellUtility(jgBrain, blueJg, rMac.bots._sense(blueJg, fakeNow), fakeNow);
    assert.equal(blueJg.spellCd.f, 0, 'Jungler holds Smite off normal camp when Golden Bug spawns within 25s');

    // 6d. Active Epic-Pit Contest Rally (overrides epicCooldown) & Smite Execute Steal
    rMac._spawnEpic('golden', fakeNow);
    const golden = rMac._epicUnit('golden');
    assert.ok(golden, 'Golden Bug spawned for contest test');
    golden.hp = Math.round(golden.maxHp * 0.65);
    redChamp.x = golden.x + 180; redChamp.y = golden.y;
    // Place 2 blue allies at the open NE pit mouth / river so team has clear wall-LoS vision and numbers
    blueJg.x = golden.x + 120; blueJg.y = golden.y - 200; blueJg.hp = blueJg.maxHp;
    nearDef.x = golden.x + 260; nearDef.y = golden.y - 380; nearDef.hp = nearDef.maxHp;
    rMac.bots.plans.blue.epic = null;
    rMac.bots.plans.blue.epicCooldownUntil = fakeNow + 20000;
    rMac._updateBushes();
    rMac._rebuildGrid();
    rMac.bots._plan('blue', fakeNow);
    assert.equal(rMac.bots.plans.blue.epic, 'golden', 'Active enemy epic burn overrides epicCooldownUntil for contest rally');
    assert.equal(rMac.bots.plans.blue.epicContest, true, 'Epic contest flag is active when enemy is at pit');

    // Drop Golden Bug into Smite lethal range -> _contestEpic executes Smite immediately
    golden.hp = 180;
    const campG = rMac.camps.get('golden');
    if (campG && campG.attackers) campG.attackers.set(redChamp.id, fakeNow);
    const stole = rMac.bots._contestEpic(jgBrain, blueJg, rMac.bots._sense(blueJg, fakeNow), fakeNow);
    assert.equal(stole, true, '_contestEpic activates for Smite holder contesting Golden Bug');
    assert.equal(golden.alive, false, 'Smite-execute discipline immediately secures/steals lethal Golden Bug');
    assert.ok(blueJg.spellCd.f > fakeNow, 'Smite enters cooldown after executing Golden Bug');

    rMac.onDispose();
  }
} finally {
  Date.now = REAL_DATE_NOW;
  console.log = origLog;
}

console.log('objectives_ai_smoke: all checks passed');
