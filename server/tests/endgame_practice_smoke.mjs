// server/tests/endgame_practice_smoke.mjs — automated smoke tests for Spec C:
// Deploy Gate Inhibitors (3/team, 300s respawn, 15s warn, OOC repair, vision, Core lock),
// Production Super Minions (1/lane, 2/lane on all-3-down, melee + armor/MR + rally aura),
// Visible Shutdown Bounties (+300g..+700g), Bot AI & CI_BOT parity, and Practice Tool 2.0
// across BOTH TeamRoom (authoritative server) and OfflineSim (local simulation).
// Run: node server/tests/endgame_practice_smoke.mjs
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import assert from 'node:assert/strict';
import {
  STRUCTURES, STRUCTURE_RADIUS, mirror, unlockedBy,
} from '../../shared/moba/map.js';
import { isBlocked } from '../../shared/moba/nav.js';
import { parseKitTags } from '../../shared/moba/champions.js';
import {
  INHIBITOR,
  TOWER,
  CORE,
  MINIONS,
  KILL_GOLD,
  FIRST_BLOOD_BONUS,
  EMOTE_KINDS,
  EMOTE_META,
  buildWaveKinds,
  shutdownBountyGold,
  bountyBonus,
  parseObjectivesState,
  parseInhibitorRespawns,
  parseBounties,
} from '../../shared/moba/rules.js';
import { TeamRoom } from '../rooms/TeamRoom.js';
import { OfflineSim } from '../../src/entities/moba/OfflineSim.js';
import { makeWorld } from '../../src/entities/moba/world.js';

const REAL_DATE_NOW = Date.now;
let fakeNow = 1_760_400_000_000;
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

  room.roomId = `endgame_${Math.floor(Math.random() * 1e6)}`;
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
    sandbox: !!opts.sandbox,
    practiceGround: !!opts.practiceGround,
    world: opts.world || null,
    botLevel: opts.botLevel || 'standard',
  });
  sim.receive('startNow');
  assert.equal(sim.state.phase, 'playing', 'OfflineSim enters playing phase');
  return { sim, emitted };
}

function destroyRoomStruct(room, id, killer) {
  const s = room.structs.get(id);
  assert.ok(s && s.alive, `room struct ${id} should be alive`);
  s.invulnerable = false;
  s.hp = 1;
  room._dealDamage(killer, s, 500, { kind: 'atk', trueDmg: true, bypassBackdoor: true });
}

function destroyOfflineStruct(sim, id, killer) {
  const s = sim.state.structures.get(id);
  assert.ok(s && s.alive, `offline struct ${id} should be alive`);
  s.invulnerable = false;
  s.hp = 1;
  sim._damage(s, 500, killer, false, true, 'true', { bypassBackdoor: true });
}

try {
  // =========================================================================
  // 1. Map & Rules Pure Contracts
  // =========================================================================
  {
    assert.equal(STRUCTURES.length, 26, '26 total structures (18 towers + 6 inhibitors + 2 cores)');
    const towers = STRUCTURES.filter((s) => s.kind === 'tower');
    const inhibs = STRUCTURES.filter((s) => s.kind === 'inhibitor');
    const cores = STRUCTURES.filter((s) => s.kind === 'core');
    assert.equal(towers.length, 18);
    assert.equal(inhibs.length, 6);
    assert.equal(cores.length, 2);

    // Symmetry, wall clearance, and edge-to-edge clearance >= 60 px
    for (const lane of ['top', 'mid', 'bot']) {
      const b = STRUCTURES.find((s) => s.id === `blue_${lane}_inhib`);
      const r = STRUCTURES.find((s) => s.id === `red_${lane}_inhib`);
      assert.ok(b && r, `${lane} inhibitors exist on both teams`);
      assert.deepEqual({ x: r.x, y: r.y }, mirror(b), `${lane} red inhibitor mirrors blue`);
      assert.equal(b.tier, 4);
      assert.equal(r.tier, 4);
    }
    for (const inh of inhibs) {
      assert.equal(isBlocked(inh.x, inh.y, STRUCTURE_RADIUS.inhibitor), false, `${inh.id} is wall-clear`);
      for (const other of STRUCTURES) {
        if (other.id === inh.id) continue;
        const gap = Math.hypot(other.x - inh.x, other.y - inh.y) - STRUCTURE_RADIUS[other.kind] - STRUCTURE_RADIUS.inhibitor;
        assert.ok(gap >= 60, `${inh.id} clearance to ${other.id} >= 60px (got ${gap.toFixed(1)})`);
      }
    }

    // unlockedBy chain
    assert.deepEqual(unlockedBy(STRUCTURES.find((s) => s.id === 'blue_mid_1')), []);
    assert.deepEqual(unlockedBy(STRUCTURES.find((s) => s.id === 'blue_mid_2')), ['blue_mid_1']);
    assert.deepEqual(unlockedBy(STRUCTURES.find((s) => s.id === 'blue_mid_3')), ['blue_mid_2']);
    assert.deepEqual(unlockedBy(STRUCTURES.find((s) => s.id === 'blue_mid_inhib')), ['blue_mid_3']);
    assert.deepEqual(
      unlockedBy(STRUCTURES.find((s) => s.id === 'blue_core')),
      ['blue_top_inhib', 'blue_mid_inhib', 'blue_bot_inhib'],
    );
    assert.equal(STRUCTURES.find((s) => s.id === 'blue_core').tier, 5);

    // Shutdown bounty formula
    assert.equal(shutdownBountyGold(0), 0);
    assert.equal(shutdownBountyGold(2), 0);
    assert.equal(shutdownBountyGold(3), 300);
    assert.equal(shutdownBountyGold(4), 450);
    assert.equal(shutdownBountyGold(5), 600);
    assert.equal(shutdownBountyGold(6), 700);
    assert.equal(shutdownBountyGold(10), 700);
    assert.equal(bountyBonus(4), 450);

    // Wave composition helper
    assert.deepEqual(buildWaveKinds(1, false, false), ['melee', 'melee', 'melee', 'ranged', 'ranged', 'ranged']);
    assert.deepEqual(buildWaveKinds(3, false, false), ['melee', 'melee', 'melee', 'ranged', 'ranged', 'ranged', 'siege']);
    assert.deepEqual(buildWaveKinds(3, true, false), ['super', 'melee', 'melee', 'melee', 'ranged', 'ranged', 'ranged']);
    assert.deepEqual(buildWaveKinds(3, false, true), ['super', 'super', 'melee', 'melee', 'melee', 'ranged', 'ranged', 'ranged']);

    // Backward-compatible parseObjectivesState + new parsers
    const json = JSON.stringify({
      b: 3, r: 2, heraldAt: 360000, heraldUp: false, heraldDone: true,
      inhibs: { red_mid_inhib: 1234567, invalid_id: 999 },
      bounties: { c1: 450, c2: 9999, low: 150 },
    });
    assert.deepEqual(parseObjectivesState(json), { b: 3, r: 2, heraldAt: 360000, heraldUp: false, heraldDone: true });
    assert.deepEqual(parseInhibitorRespawns(json), { red_mid_inhib: 1234567 });
    assert.deepEqual(parseBounties(json), { c1: 450, c2: 700 });
    assert.deepEqual(parseInhibitorRespawns('{corrupt'), {});
    assert.deepEqual(parseBounties(''), {});

    // Emote 5-kind contract
    assert.deepEqual(EMOTE_KINDS, ['mastery', 'lgtm', 'shipit', 'coffee', 'hotfix']);
    for (const k of EMOTE_KINDS) assert.equal(EMOTE_META[k].kind, k);
  }

  // =========================================================================
  // 2. Deploy Gate Inhibitor Lifecycle, Resist, Vision, T3 Copy, CI_BOT & Super Minions
  //    Parity across TeamRoom + OfflineSim
  // =========================================================================
  {
    // --- TeamRoom ---
    const { room, broadcasts, addClient, startPlaying } = makeHeadlessRoom();
    const { client: cBlue } = addClient('p_blue', { name: 'BlueHero', champ: 'pixel', team: 'blue' });
    startPlaying(fakeNow);
    const blueHero = room.champs.get(cBlue.sessionId);
    blueHero.armorPen = 0; blueHero._armorPen = 0; blueHero._mrPen = 0;
    blueHero.items = ['', '', '', '', '', ''];

    const rInhib = room.structs.get('red_mid_inhib');
    const rCore = room.structs.get('red_core');
    assert.equal(rInhib.invulnerable, true);
    assert.equal(rCore.invulnerable, true);

    // Destroy mid T1 -> T2 -> T3
    broadcasts.length = 0;
    destroyRoomStruct(room, 'red_mid_1', blueHero);
    destroyRoomStruct(room, 'red_mid_2', blueHero);
    destroyRoomStruct(room, 'red_mid_3', blueHero);
    assert.equal(rInhib.invulnerable, false, 'TeamRoom: T3 down unlocks mid Inhibitor');
    assert.equal(rCore.invulnerable, true, 'TeamRoom: Core stays locked while all Inhibitors alive');
    const t3Ann = broadcasts.filter((b) => b.type === 'announce' && b.payload?.cue === 'tower_down').pop();
    assert.ok(t3Ann, 'TeamRoom: T3 announce fired');
    assert.ok(String(t3Ann.payload.sub || '').includes('Deploy Gate'), 'TeamRoom: T3 sub announces Deploy Gate exposed');
    assert.ok(!String(t3Ann.payload.sub || '').includes('180s'), 'TeamRoom: T3 sub does not mention stale 180s');
    assert.ok(!String(t3Ann.payload.sub || '').includes('Production Server'), 'TeamRoom: T3 sub does not falsely announce Core exposed');

    // Non-attacking check + physical & magic resist parity (armor: 20 on both)
    blueHero.x = rInhib.x - 100; blueHero.y = rInhib.y;
    const hpHeroBefore = blueHero.hp;
    advance(1500);
    room._tick();
    assert.equal(blueHero.hp, hpHeroBefore, 'TeamRoom: Inhibitor never fires attacks');

    const physBefore = rInhib.hp;
    room._dealDamage(blueHero, rInhib, 120, { kind: 'atk', dmgType: 'physical', bypassBackdoor: true });
    const roomPhysTaken = physBefore - rInhib.hp;
    const magBefore = rInhib.hp;
    room._dealDamage(blueHero, rInhib, 120, { kind: 'skill', dmgType: 'magic', bypassBackdoor: true });
    const roomMagTaken = magBefore - rInhib.hp;
    assert.ok(Math.abs(roomPhysTaken - 100) < 1.5, `TeamRoom Inhibitor 20 armor phys dmg ~100 (got ${roomPhysTaken})`);
    assert.ok(Math.abs(roomMagTaken - 100) < 1.5, `TeamRoom Inhibitor 20 MR magic dmg ~100 (got ${roomMagTaken})`);

    // Vision / trap-sight check while alive (750 px)
    assert.equal(room._teamHasTrapSight('red', rInhib.x - 700, rInhib.y), true, 'TeamRoom: alive Inhibitor grants 750px trap sight');

    // Out-of-combat repair (+15 HP/s after 5s delay)
    const hpAfterHit = rInhib.hp;
    advance(INHIBITOR.regenDelayMs + 100);
    room._tickStructures(2.0, fakeNow);
    assert.ok(rInhib.hp > hpAfterHit + 20, `TeamRoom: Inhibitor self-repairs OOC (${hpAfterHit} -> ${rInhib.hp})`);

    // Destroy red_mid_inhib
    broadcasts.length = 0;
    const goldBefore = blueHero.gold;
    destroyRoomStruct(room, 'red_mid_inhib', blueHero);
    assert.equal(rInhib.alive, false);
    assert.equal(rCore.invulnerable, false, 'TeamRoom: Core unlocks when any Inhibitor falls');
    assert.equal(parseInhibitorRespawns(room.state).red_mid_inhib, fakeNow + INHIBITOR.respawnMs);
    assert.equal(blueHero.gold - goldBefore, INHIBITOR.goldTeam + INHIBITOR.goldKiller);
    assert.ok(broadcasts.some((b) => b.type === 'announce' && b.payload?.cue === 'inhib_down'), 'TeamRoom: inhib_down announce');

    // Next wave spawns 1 'super' in blue mid, 0 in blue top/bot
    room._nextWaveAt = fakeNow;
    room._tickWaves(fakeNow);
    const blueSupers1 = [...room.units.values()].filter((u) => u.alive && u.team === 'blue' && u.kind === 'super');
    assert.equal(blueSupers1.length, 1, 'TeamRoom: 1 blue super minion on 1 down inhib');
    assert.equal(blueSupers1[0].lane, 'mid');
    assert.equal(blueSupers1[0].ranged, false, 'TeamRoom: super minion is melee');
    assert.equal(blueSupers1[0].armor, 80);
    assert.equal(blueSupers1[0].mr, 0);

    // Super minion resist check (80 armor phys vs 0 MR magic)
    const sm = blueSupers1[0];
    const redChamp = [...room.champs.values()].find((c) => c.team === 'red');
    redChamp._armorPen = 0; redChamp._mrPen = 0; redChamp.items = ['', '', '', '', '', ''];
    const smP0 = sm.hp;
    room._dealDamage(redChamp, sm, 180, { kind: 'atk', dmgType: 'physical' });
    const smPhysTaken = smP0 - sm.hp;
    const smM0 = sm.hp;
    room._dealDamage(redChamp, sm, 180, { kind: 'skill', dmgType: 'magic' });
    const smMagTaken = smM0 - sm.hp;
    assert.ok(Math.abs(smPhysTaken - 100) < 2, `TeamRoom Super Minion 80 armor phys ~100 (got ${smPhysTaken})`);
    assert.ok(Math.abs(smMagTaken - 180) < 2, `TeamRoom Super Minion 0 MR magic ~180 (got ${smMagTaken})`);

    // Destroy remaining red top & bot towers + inhibitors -> all 3 down => 2 supers in every lane
    for (const id of ['red_top_1', 'red_top_2', 'red_top_3', 'red_bot_1', 'red_bot_2', 'red_bot_3']) {
      destroyRoomStruct(room, id, blueHero);
    }
    // Before killing top/bot inhibs, test CI_BOT lane selection & non-ram behavior when all 9 towers are down
    const siegeBot = room._deploySiegeBot('blue', blueHero, fakeNow);
    assert.ok(siegeBot && (siegeBot.lane === 'top' || siegeBot.lane === 'bot'), `TeamRoom CI_BOT selects standing-inhib lane (got ${siegeBot?.lane})`);
    const topInhib = room.structs.get('red_top_inhib');
    siegeBot.x = topInhib.x - 120; siegeBot.y = topInhib.y;
    room._tickSiegeBot(siegeBot, 0.05, fakeNow);
    assert.equal(siegeBot.chargeState, 'idle', 'TeamRoom CI_BOT never ram-charges an Inhibitor');
    const tiHp0 = topInhib.hp;
    siegeBot.x = topInhib.x - (siegeBot.range + topInhib.radius); siegeBot.y = topInhib.y;
    siegeBot.atkReadyAt = 0;
    room._tickSiegeBot(siegeBot, 0.05, fakeNow);
    assert.ok(topInhib.hp < tiHp0, 'TeamRoom CI_BOT melee-attacks exposed Inhibitor');

    destroyRoomStruct(room, 'red_top_inhib', blueHero);
    destroyRoomStruct(room, 'red_bot_inhib', blueHero);
    // Clear existing units so we count fresh wave cleanly
    for (const u of room.units.values()) if (u.utype === 'minion') { u.alive = false; }
    room._minionCount = 0;
    room._nextWaveAt = fakeNow;
    room._tickWaves(fakeNow);
    for (const ln of ['top', 'mid', 'bot']) {
      const cnt = [...room.units.values()].filter((u) => u.alive && u.team === 'blue' && u.lane === ln && u.kind === 'super').length;
      assert.equal(cnt, 2, `TeamRoom: all 3 inhibs down spawns 2 supers in ${ln} (got ${cnt})`);
    }

    // 15s pre-respawn warning & 300s respawn + Core re-lock (all 3 down at same tick -> 1 warning per gate = 3 total, 1 for MID)
    broadcasts.length = 0;
    const midRespawnAt = rInhib._respawnAt;
    fakeNow = midRespawnAt - INHIBITOR.warnBeforeMs;
    room._tickStructures(0.05, fakeNow);
    const soonRoom1 = broadcasts.filter((b) => b.type === 'announce' && b.payload?.cue === 'inhib_soon');
    assert.equal(soonRoom1.length, 3, 'TeamRoom: 15s warning fires once per down Inhibitor');
    assert.equal(soonRoom1.filter((b) => String(b.payload?.sub || '').includes('MID')).length, 1, 'TeamRoom: MID 15s warning fires once');
    room._tickStructures(0.05, fakeNow + 100);
    assert.equal(broadcasts.filter((b) => b.type === 'announce' && b.payload?.cue === 'inhib_soon').length, 3, 'TeamRoom: 15s warnings do not repeat');

    // Advance past all 3 respawns
    fakeNow = Math.max(rInhib._respawnAt, room.structs.get('red_top_inhib')._respawnAt, room.structs.get('red_bot_inhib')._respawnAt) + 50;
    room._tickStructures(0.05, fakeNow);
    assert.equal(rInhib.alive, true, 'TeamRoom: mid Inhibitor respawned');
    assert.equal(rInhib.hp, rInhib.maxHp);
    assert.equal(parseInhibitorRespawns(room.state).red_mid_inhib, undefined, 'TeamRoom: respawned Inhibitor removed from objectivesJson');
    assert.equal(rCore.invulnerable, true, 'TeamRoom: Core re-locks when all 3 Inhibitors alive');
    assert.ok(broadcasts.some((b) => b.type === 'announce' && b.payload?.cue === 'inhib_respawn'), 'TeamRoom: inhib_respawn announce');

    // Subsequent wave halts supers
    for (const u of room.units.values()) if (u.utype === 'minion') u.alive = false;
    room._minionCount = 0;
    room._nextWaveAt = fakeNow;
    room._tickWaves(fakeNow);
    const afterSupers = [...room.units.values()].filter((u) => u.alive && u.team === 'blue' && u.kind === 'super').length;
    assert.equal(afterSupers, 0, 'TeamRoom: Super Minions halt after respawn');

    // --- OfflineSim Parity ---
    const { sim, emitted } = makeOfflineSim({ sandbox: false });
    const me = sim.state.champions.get(sim.localId);
    me._armorPen = 0; me._mrPen = 0; me.items = ['', '', '', '', '', ''];
    const oInhib = sim.state.structures.get('red_mid_inhib');
    const oCore = sim.state.structures.get('red_core');
    assert.equal(oInhib.invulnerable, true);
    assert.equal(oCore.invulnerable, true);

    emitted.length = 0;
    destroyOfflineStruct(sim, 'red_mid_1', me);
    destroyOfflineStruct(sim, 'red_mid_2', me);
    destroyOfflineStruct(sim, 'red_mid_3', me);
    assert.equal(oInhib.invulnerable, false, 'OfflineSim: T3 down unlocks mid Inhibitor');
    assert.equal(oCore.invulnerable, true, 'OfflineSim: Core stays locked until Inhibitor falls');
    const oT3Ann = emitted.filter((e) => e.type === 'announce' && e.payload?.cue === 'tower_down').pop();
    assert.ok(String(oT3Ann?.payload?.sub || '').includes('Deploy Gate'), 'OfflineSim: T3 sub announces Deploy Gate exposed');
    assert.ok(!String(oT3Ann?.payload?.sub || '').includes('180s'), 'OfflineSim: T3 sub has no 180s');
    assert.ok(!String(oT3Ann?.payload?.sub || '').includes('Production Server'), 'OfflineSim: T3 sub has no Production Server exposed');

    // OfflineSim Inhibitor physical & magic resist parity (20 armor / 20 MR)
    const oPhys0 = oInhib.hp;
    sim._damage(oInhib, 120, me, false, false, 'physical', { bypassBackdoor: true });
    const oPhysTaken = oPhys0 - oInhib.hp;
    const oMag0 = oInhib.hp;
    sim._damage(oInhib, 120, me, false, false, 'magic', { bypassBackdoor: true });
    const oMagTaken = oMag0 - oInhib.hp;
    assert.ok(Math.abs(oPhysTaken - 100) < 1.5, `OfflineSim Inhibitor 20 armor phys ~100 (got ${oPhysTaken})`);
    assert.ok(Math.abs(oMagTaken - 100) < 1.5, `OfflineSim Inhibitor 20 MR magic ~100 (got ${oMagTaken})`);

    // OfflineSim Inhibitor trap sight (750px) & OOC repair
    assert.equal(sim._teamSeesTrap('red', oInhib.x - 700, oInhib.y), true, 'OfflineSim: alive Inhibitor sees trap within 750px');
    const oHpHit = oInhib.hp;
    advance(INHIBITOR.regenDelayMs + 100);
    sim.t = fakeNow;
    sim._tickStructures(2.0, fakeNow);
    assert.ok(oInhib.hp > oHpHit + 20, 'OfflineSim: Inhibitor self-repairs OOC');

    // Destroy mid Inhibitor -> unlocks Core + spawns 1 super in mid
    emitted.length = 0;
    destroyOfflineStruct(sim, 'red_mid_inhib', me);
    assert.equal(oCore.invulnerable, false, 'OfflineSim: Core unlocks on Inhibitor down');
    assert.equal(parseInhibitorRespawns(sim.state).red_mid_inhib, fakeNow + INHIBITOR.respawnMs);
    assert.ok(emitted.some((e) => e.type === 'announce' && e.payload?.cue === 'inhib_down'));

    sim.state.units.clear();
    sim._spawnWave();
    const oSupers1 = [...sim.state.units.values()].filter((u) => u.alive && u.team === 'blue' && u.kind === 'super');
    assert.equal(oSupers1.length, 1, 'OfflineSim: 1 blue super minion when 1 inhib down');
    // OfflineSim super resist parity (80 armor phys vs 0 MR magic)
    const osm = oSupers1[0];
    const oRedC = [...sim.state.champions.values()].find((c) => c.team === 'red');
    oRedC._armorPen = 0; oRedC._mrPen = 0; oRedC.items = ['', '', '', '', '', ''];
    const osmP0 = osm.hp;
    sim._damage(osm, 180, oRedC, false, false, 'physical');
    const osmPhysTaken = osmP0 - osm.hp;
    const osmM0 = osm.hp;
    sim._damage(osm, 180, oRedC, false, false, 'magic');
    const osmMagTaken = osmM0 - osm.hp;
    assert.ok(Math.abs(osmPhysTaken - 100) < 2, `OfflineSim Super Minion 80 armor phys ~100 (got ${osmPhysTaken})`);
    assert.ok(Math.abs(osmMagTaken - 180) < 2, `OfflineSim Super Minion 0 MR magic ~180 (got ${osmMagTaken})`);

    // OfflineSim CI_BOT parity + all 3 inhibs down => 2 supers/lane
    for (const id of ['red_top_1', 'red_top_2', 'red_top_3', 'red_bot_1', 'red_bot_2', 'red_bot_3']) {
      destroyOfflineStruct(sim, id, me);
    }
    sim._deploySiegeBot('blue', me);
    const oBot = [...sim.state.units.values()].find((u) => u.alive && u.kind === 'siege_bot');
    assert.ok(oBot && (oBot.lane === 'top' || oBot.lane === 'bot'), `OfflineSim CI_BOT selects standing-inhib lane (got ${oBot?.lane})`);
    const oTopInhib = sim.state.structures.get('red_top_inhib');
    oBot.x = oTopInhib.x - 120; oBot.y = oTopInhib.y;
    sim._tickSiegeBot(oBot, 0.05);
    assert.equal(oBot.chargeState, 'idle', 'OfflineSim CI_BOT never ram-charges an Inhibitor');

    destroyOfflineStruct(sim, 'red_top_inhib', me);
    destroyOfflineStruct(sim, 'red_bot_inhib', me);
    sim.state.units.clear();
    sim._spawnWave();
    const oSupersAll = [...sim.state.units.values()].filter((u) => u.alive && u.team === 'blue' && u.kind === 'super');
    assert.equal(oSupersAll.length, 6, 'OfflineSim: all 3 inhibs down spawns 2 supers in each of 3 lanes (6 total)');

    // OfflineSim 15s warning & 300s respawn + Core re-lock
    emitted.length = 0;
    const oMidResp = oInhib._respawnAt;
    fakeNow = oMidResp - INHIBITOR.warnBeforeMs;
    sim.t = fakeNow;
    sim._tickStructures(0.05, fakeNow);
    const soonOff1 = emitted.filter((e) => e.type === 'announce' && e.payload?.cue === 'inhib_soon');
    assert.equal(soonOff1.length, 3, 'OfflineSim: 15s warning fires once per down Inhibitor');
    assert.equal(soonOff1.filter((e) => String(e.payload?.sub || '').includes('MID')).length, 1, 'OfflineSim: MID 15s warning fires once');
    sim._tickStructures(0.05, fakeNow + 100);
    assert.equal(emitted.filter((e) => e.type === 'announce' && e.payload?.cue === 'inhib_soon').length, 3, 'OfflineSim: 15s warnings do not repeat');
    fakeNow = Math.max(oMidResp, sim.state.structures.get('red_top_inhib')._respawnAt, sim.state.structures.get('red_bot_inhib')._respawnAt) + 50;
    sim.t = fakeNow;
    sim._tickStructures(0.05, fakeNow);
    assert.equal(oInhib.alive, true);
    assert.equal(oCore.invulnerable, true, 'OfflineSim: Core re-locks after all 3 Inhibitors respawn');
    assert.ok(emitted.some((e) => e.type === 'announce' && e.payload?.cue === 'inhib_respawn'));
  }

  // =========================================================================
  // 3. Shutdown Bounty Sync, Tag Order, Kill Feed & 5-Kind Emote Parity
  // =========================================================================
  {
    // --- TeamRoom ---
    const { room, broadcasts, addClient, startPlaying } = makeHeadlessRoom();
    const { client: cBlue } = addClient('b1', { name: 'CarryBlue', champ: 'pixel', team: 'blue' });
    startPlaying(fakeNow);
    const killer = room.champs.get(cBlue.sessionId);
    const redChamps = [...room.champs.values()].filter((c) => c.team === 'red');
    const victim = redChamps[0];

    // 5-kind emote check on TeamRoom
    cBlue.sent.length = 0;
    assert.equal(room._doEmote(cBlue.sessionId, { kind: 'shipit', level: 6 }), true, 'TeamRoom accepts shipit emote');
    assert.equal(cBlue.sent.find((m) => m.type === 'emote')?.payload?.kind, 'shipit');

    // Award 2..6 kills and verify kit:bounty tag + objectivesJson.bounties
    for (let k = 1; k <= 6; k++) {
      victim.dead = false; victim.hp = 10; victim.streak = 0; victim.damagers.clear();
      room._onChampDeath(victim, killer, fakeNow);
      const tags = room._buffTags(killer, fakeNow);
      const kt = parseKitTags(tags);
      const bMap = parseBounties(room.state);
      const exp = shutdownBountyGold(k);
      if (exp === 0) {
        assert.equal(kt.bounty, undefined, `TeamRoom streak ${k}: no kit:bounty`);
        assert.equal(bMap[killer.id], undefined, `TeamRoom streak ${k}: no objectivesJson bounty`);
      } else {
        assert.equal(Number(kt.bounty), exp, `TeamRoom streak ${k}: kit:bounty:${exp}`);
        assert.equal(bMap[killer.id], exp, `TeamRoom streak ${k}: objectivesJson bounty ${exp}`);
      }
    }

    // Tag order invariant (matches cc_smoke.mjs:116): silenced -> cc:* -> kit:stance:* -> kit:bounty:*
    const stanceChamp = [...room.champs.values()].find((c) => !c.dead && c.def?.kit?.stance) || killer;
    stanceChamp.dead = false;
    stanceChamp.hp = stanceChamp.maxHp;
    stanceChamp.streak = 4;
    stanceChamp.silencedUntil = fakeNow + 3000;
    const ccSrc = [...room.champs.values()].find((c) => c.team !== stanceChamp.team) || victim;
    room._applyCC(stanceChamp, { blind: { ms: 2000 }, charm: { ms: 2000 } }, fakeNow, ccSrc);
    const orderedTags = room._buffTags(stanceChamp, fakeNow);
    assert.ok(/(^|,)silenced,cc:charm,cc:blind,(kit:[^,]+,)*kit:bounty:450$/.test(orderedTags), `TeamRoom tag order preserved: ${orderedTags}`);
    killer.streak = 4;

    // Kill the 4-streak champion -> verify gold, clear bounty, shutdown announce & feed.bounty
    broadcasts.length = 0;
    victim.dead = false; victim.hp = victim.maxHp;
    const rGold0 = victim.gold;
    killer.damagers.clear();
    room._onChampDeath(killer, victim, fakeNow);
    assert.equal(victim.gold - rGold0, KILL_GOLD + 450, 'TeamRoom: shutdown killer receives 300 + 450 = 750g');
    assert.equal(parseKitTags(room._buffTags(killer, fakeNow)).bounty, undefined, 'TeamRoom: bounty cleared after death');
    assert.equal(parseBounties(room.state)[killer.id], undefined, 'TeamRoom: objectivesJson bounty cleared');
    assert.ok(broadcasts.some((b) => b.type === 'announce' && b.payload?.cue === 'shutdown'), 'TeamRoom: shutdown announce');
    const sdFeed = broadcasts.find((b) => b.type === 'feed' && b.payload?.bounty === 450);
    assert.ok(sdFeed, 'TeamRoom: feed carries numeric bounty: 450');

    // --- OfflineSim Parity ---
    const { sim, emitted } = makeOfflineSim({ sandbox: false });
    const me = sim.state.champions.get(sim.localId);
    const foe = [...sim.state.champions.values()].find((c) => c.team === 'red');

    // 5-kind emote check on OfflineSim
    emitted.length = 0;
    sim.receive('emote', { kind: 'hotfix', level: 5 });
    const emEvt = emitted.find((e) => e.type === 'emote');
    assert.equal(emEvt?.payload?.kind, 'hotfix', 'OfflineSim preserves non-mastery emote kind');
    assert.equal(emEvt?.payload?.tier, 2, 'OfflineSim matches TeamRoom tier formula');

    // Ramp streak 1..4 on OfflineSim
    for (let k = 1; k <= 4; k++) {
      foe.dead = false; foe.hp = 10; foe._streak = 0;
      sim._kill(foe, me);
      sim._champTick(me, 0.05);
      const exp = shutdownBountyGold(k);
      if (exp === 0) {
        assert.equal(parseKitTags(me.buffs).bounty, undefined);
        assert.equal(parseBounties(sim.state)[me.id], undefined);
      } else {
        assert.equal(Number(parseKitTags(me.buffs).bounty), exp);
        assert.equal(parseBounties(sim.state)[me.id], exp);
      }
    }
    emitted.length = 0;
    foe.dead = false; foe.hp = foe.maxHp;
    const foeGold0 = foe.gold;
    sim._kill(me, foe);
    sim._champTick(me, 0.05);
    assert.equal(foe.gold - foeGold0, KILL_GOLD + 450, 'OfflineSim: shutdown killer receives 300 + 450 = 750g');
    assert.equal(parseBounties(sim.state)[me.id], undefined, 'OfflineSim: objectivesJson bounty cleared');
    assert.ok(emitted.some((e) => e.type === 'announce' && e.payload?.cue === 'shutdown'));
    assert.ok(emitted.some((e) => e.type === 'feed' && e.payload?.bounty === 450));
  }

  // =========================================================================
  // 4. Bot AI Inhibitor & Super Minion Checks (MobaBots)
  // =========================================================================
  {
    const { room, addClient, startPlaying } = makeHeadlessRoom();
    const { client: cBlue } = addClient('bot_test', { name: 'Host', champ: 'pixel', team: 'blue' });
    startPlaying(fakeNow);
    const blueHero = room.champs.get(cBlue.sessionId);

    const midChain = room.bots._laneTowers.blue.mid.enemy.map((x) => x.id);
    assert.deepEqual(midChain, ['red_mid_1', 'red_mid_2', 'red_mid_3', 'red_mid_inhib'], 'MobaBots lane chain includes Inhibitor');

    const redMidInhib = room.structs.get('red_mid_inhib');
    assert.notEqual(room.bots._enemyTowerAt(redMidInhib.x, redMidInhib.y, 'blue', 0)?.kind, 'inhibitor', 'MobaBots _enemyTowerAt never returns an Inhibitor');

    destroyRoomStruct(room, 'red_mid_1', blueHero);
    destroyRoomStruct(room, 'red_mid_2', blueHero);
    destroyRoomStruct(room, 'red_mid_3', blueHero);
    assert.equal(room.bots._pushLane('blue'), 'mid', 'MobaBots _pushLane prioritizes exposed mid Inhibitor');

    // When nearby Red T3 towers are also down, standing on red_mid_inhib is NOT flagged as under enemy tower fire
    for (const id of ['red_top_1', 'red_top_2', 'red_top_3', 'red_bot_1', 'red_bot_2', 'red_bot_3']) {
      destroyRoomStruct(room, id, blueHero);
    }
    assert.equal(room.bots._enemyTowerAt(redMidInhib.x, redMidInhib.y, 'blue', 0), null, 'MobaBots _enemyTowerAt returns null at alive Inhibitor with no standing towers nearby');

    // Spawn an enemy 'super' minion near blue_core -> _plan sets defend = 'blue_core'
    const blueCore = room.structs.get('blue_core');
    room._addMinion('red', 'mid', 'super', blueCore.x + 240, blueCore.y - 240, 1, false);
    room.bots._plan('blue', fakeNow);
    assert.equal(room.bots.plans.blue.defend, 'blue_core', 'MobaBots _plan sets defend to blue_core against nearby enemy Super Minion');
  }

  // =========================================================================
  // 5. Practice Tool 2.0 Sandbox & Combat Telemetry Assertions (OfflineSim)
  // =========================================================================
  {
    // 5a. Non-sandbox strictly ignores all Practice Tool 2.0 & 3.0 commands
    const { sim: nonSbx } = makeOfflineSim({ sandbox: false });
    const units0 = nonSbx.state.units.size;
    const champs0 = nonSbx.state.champions.size;
    nonSbx.receive('spawnEpic', { kind: 'golden' });
    nonSbx.receive('spawnWave', {});
    nonSbx.receive('setTowerInvuln', { enabled: true });
    nonSbx.receive('setDummyResist', { armor: 200, mr: 200 });
    nonSbx.receive('spawnSparBot', { champ: 'dev' });
    assert.equal(nonSbx.towersInvuln, false, 'Non-sandbox ignores setTowerInvuln');
    assert.equal(nonSbx.state.units.size, units0, 'Non-sandbox ignores spawnEpic/spawnWave');
    assert.deepEqual(nonSbx.dummyResist, { armor: 0, mr: 0 }, 'Non-sandbox ignores setDummyResist');
    assert.equal(nonSbx.sparBotId, '', 'Non-sandbox ignores spawnSparBot');
    assert.equal(nonSbx.state.champions.size, champs0, 'Non-sandbox does not add spar_bot');

    // 5b. 5v5 Sandbox
    const { sim: sbx, emitted } = makeOfflineSim({ sandbox: true, practiceGround: false });
    const me = sbx.state.champions.get(sbx.localId);

    // spawnEpic + upper-pit mutual exclusion (herald <-> deadline)
    sbx.receive('spawnEpic', { kind: 'golden' });
    assert.ok(sbx._epicUnit('golden'), 'Sandbox spawns Golden Bug');
    sbx.receive('spawnEpic', { kind: 'herald' });
    assert.ok(sbx._epicUnit('herald'), 'Sandbox spawns CI Runner');
    sbx.receive('spawnEpic', { kind: 'deadline' });
    assert.ok(sbx._epicUnit('deadline'), 'Sandbox spawns THE DEADLINE');
    assert.equal(sbx._epicUnit('herald'), null, 'Upper pit mutual exclusion despawns herald on deadline spawn');
    sbx.receive('spawnEpic', { kind: 'herald' });
    assert.ok(sbx._epicUnit('herald'), 'Sandbox respawns herald');
    assert.equal(sbx._epicUnit('deadline'), null, 'Upper pit mutual exclusion despawns deadline on herald spawn');

    // spawnWave
    const minBefore = [...sbx.state.units.values()].filter((u) => u.alive && MINIONS[u.kind]).length;
    sbx.receive('spawnWave', {});
    const minAfter = [...sbx.state.units.values()].filter((u) => u.alive && MINIONS[u.kind]).length;
    assert.ok(minAfter > minBefore, 'Sandbox spawnWave immediately spawns lane minions');

    // setTowerInvuln
    const redT1 = sbx.state.structures.get('red_mid_1');
    assert.equal(redT1.invulnerable, false);
    sbx.receive('setTowerInvuln', { enabled: true });
    assert.equal(sbx.towersInvuln, true);
    assert.equal(redT1.invulnerable, true, 'setTowerInvuln locks T1');
    const t1Hp0 = redT1.hp;
    sbx._damage(redT1, 500, me, false, true, 'true', { bypassBackdoor: true });
    assert.equal(redT1.hp, t1Hp0, 'Invulnerable structure takes 0 damage');
    sbx.receive('setTowerInvuln', { enabled: false });
    assert.equal(redT1.invulnerable, false, 'Disabling setTowerInvuln restores normal unlock state');

    // resetCd works even when noCd === false
    sbx.receive('setNoCd', { enabled: false });
    me.cdQ = fakeNow + 5000; me.cdR = fakeNow + 30000; me.cdD = fakeNow + 12000; me.hp = 100;
    sbx.receive('resetCd', {});
    assert.equal(me.cdQ, 0);
    assert.equal(me.cdR, 0);
    assert.equal(me.cdD, 0);
    assert.equal(me.hp, me.maxHp);

    // Enhanced dummyDps telemetry + resetDps
    emitted.length = 0;
    sbx.receive('spawnDummy', {});
    const dummy = [...sbx.state.units.values()].find((u) => u.alive && u.kind === 'dummy');
    assert.ok(dummy, 'Sandbox spawned Practice Dummy');
    sbx._damage(dummy, 200, me, false, false, 'physical');
    sbx._damage(dummy, 150, me, false, false, 'magic');
    sbx._damage(dummy, 100, me, false, true, 'true');
    const dpsEvts = emitted.filter((e) => e.type === 'dummyDps');
    assert.equal(dpsEvts.length, 3);
    const lastDps = dpsEvts[dpsEvts.length - 1].payload;
    assert.ok(lastDps.dmg > 0 && lastDps.dps > 0, 'dummyDps reports finite dmg and dps');
    assert.ok(lastDps.peakBurst >= lastDps.total, 'peakBurst >= total');
    assert.ok(lastDps.sessionTotal >= lastDps.dmg, 'sessionTotal >= dmg');
    assert.equal(lastDps.hits, 3);
    assert.equal(lastDps.dmgType, 'true');
    assert.ok(lastDps.physPct > 0 && lastDps.magicPct > 0 && lastDps.truePct > 0, 'Damage mix tracks phys/magic/true');
    assert.ok(Math.abs((lastDps.physPct + lastDps.magicPct + lastDps.truePct) - 100) <= 2);

    emitted.length = 0;
    sbx.receive('resetDps', {});
    const rstEvt = emitted.find((e) => e.type === 'dummyDps')?.payload;
    assert.equal(rstEvt?.hits, 0);
    assert.equal(rstEvt?.peakBurst, 0);
    assert.equal(rstEvt?.sessionTotal, 0);

    // 5c. Practice Tool 3.0: setDummyResist (zero-resist fix + HP scaling + dummyDps fields) & Spar Bot AI
    {
      me.items = ['', '', '', '', '', ''];
      sbx._recalc(me, true);
      me._armorPen = 0; me._mrPen = 0;
      sbx.receive('clearDummies', {});
      sbx.receive('setDummyResist', { armor: 0, mr: 0 });
      assert.deepEqual(sbx.dummyResist, { armor: 0, mr: 0 }, 'setDummyResist sets 0/0 preset');
      sbx.receive('spawnDummy', {});
      const d0 = [...sbx.state.units.values()].find((u) => u.alive && u.kind === 'dummy');
      assert.ok(d0, 'spawnDummy creates dummy at 0/0 resist');
      assert.equal(d0.armor, 0);
      assert.equal(d0.mr, 0);
      assert.equal(d0.maxHp, 10000, 'Dummy maxHp is 10000 at 0 resist');

      // Zero-resist accuracy: 200 physical & 150 magic deal full unmitigated damage (no || 40 fallback)
      emitted.length = 0;
      const pDmg0 = sbx._damage(d0, 200, me, false, false, 'physical', { kind: 'skill' });
      const mDmg0 = sbx._damage(d0, 150, me, false, false, 'magic', { kind: 'skill' });
      assert.ok(Math.abs(pDmg0 - 200) < 1, `0-armor dummy takes full ~200 physical (got ${pDmg0})`);
      assert.ok(Math.abs(mDmg0 - 150) < 1, `0-MR dummy takes full ~150 magic (got ${mDmg0})`);
      const dps0 = emitted.filter((e) => e.type === 'dummyDps').pop()?.payload;
      assert.equal(dps0?.armor, 0, 'dummyDps reports armor=0');
      assert.equal(dps0?.mr, 0, 'dummyDps reports mr=0');

      // Step through presets [0 -> 50 -> 100 -> 150 -> 200 -> 0]
      const expectedSteps = [50, 100, 150, 200, 0];
      for (const step of expectedSteps) {
        sbx.receive('setDummyResist', {});
        assert.equal(sbx.dummyResist.armor, step, `stepper advances armor to ${step}`);
        assert.equal(sbx.dummyResist.mr, step, `stepper advances mr to ${step}`);
        assert.equal(d0.armor, step, `live dummy armor updates to ${step}`);
        assert.equal(d0.maxHp, 10000 + step * 50, `live dummy maxHp scales to ${10000 + step * 50}`);
      }

      // Explicit AR 200 / MR 200 mitigation & newly spawned dummy inheritance
      emitted.length = 0;
      sbx.receive('setDummyResist', { armor: 200, mr: 200 });
      assert.equal(d0.maxHp, 20000, '200 resist dummy has 20000 maxHp');
      const pDmg200 = sbx._damage(d0, 300, me, false, false, 'physical', { kind: 'skill' });
      const mDmg200 = sbx._damage(d0, 300, me, false, false, 'magic', { kind: 'skill' });
      assert.ok(Math.abs(pDmg200 - 100) < 1.5, `200-armor dummy mitigates 300 phys to ~100 (got ${pDmg200})`);
      assert.ok(Math.abs(mDmg200 - 100) < 1.5, `200-MR dummy mitigates 300 magic to ~100 (got ${mDmg200})`);
      const dps200 = emitted.filter((e) => e.type === 'dummyDps').pop()?.payload;
      assert.equal(dps200?.armor, 200, 'dummyDps reports armor=200');
      assert.equal(dps200?.mr, 200, 'dummyDps reports mr=200');
      assert.equal(sbx.debug('setDummyResist', 100).armor, 100, 'debug setDummyResist works');
      sbx.receive('spawnDummy', {});
      const allDummies = [...sbx.state.units.values()].filter((u) => u.alive && u.kind === 'dummy');
      assert.ok(allDummies.every((u) => u.armor === 100 && u.mr === 100 && u.maxHp === 15000), 'newly spawned dummy inherits active resist & HP');

      // Spawning Spar Bot while local player stands in Blue Fountain must place it safely outside friendly towers & fountain
      const blueF = sbx.world.fountain.blue;
      sbx.debug('tp', blueF.x, blueF.y);
      sbx.receive('spawnSparBot', { champ: 'pixel' });
      const fSpar = sbx.state.champions.get('spar_bot');
      assert.ok(fSpar && fSpar._sparBot, 'Fountain spawnSparBot creates spar_bot');
      assert.ok(Math.hypot(fSpar.x - blueF.x, fSpar.y - blueF.y) >= 500, 'Fountain spar_bot spawns outside Blue Fountain laser');
      for (const st of sbx.state.structures.values()) {
        if (st.alive && st.team === 'blue' && st.kind === 'tower') {
          const dt = Math.hypot(fSpar.x - st.x, fSpar.y - st.y);
          assert.ok(dt >= TOWER.range + 100, `Fountain spar_bot safely outside ${st.id} range (dist=${dt.toFixed(1)})`);
        }
      }
      // Stepping several ticks while local stays in fountain must NOT suicide spar_bot into friendly towers
      for (let i = 0; i < 20; i++) sbx.update(50, advance(50));
      assert.equal(fSpar.dead, false, 'Fountain-spawned spar_bot survives cleanly without walking into friendly towers');
      sbx.receive('clearSparBot', {});

      // spawnSparBot & clearSparBot (in open mid lane outside fountain laser)
      sbx.debug('tp', 3000, 3000);
      sbx.debug('level', 11);
      me.gold = 3450;
      sbx.receive('spawnSparBot', { champ: 'dev' });
      assert.equal(sbx.sparBotId, 'spar_bot', 'spawnSparBot sets sim.sparBotId');
      const spar = sbx.state.champions.get('spar_bot');
      assert.ok(spar && spar._sparBot === true && spar.isBot === true, 'spar_bot champion exists with _sparBot & isBot');
      assert.equal(spar.team, 'red', 'spar_bot spawns on enemy team');
      assert.equal(spar.champ, 'dev', 'spawnSparBot honors requested champ');
      assert.equal(spar.level, me.level, 'spar_bot matches local champion level');
      assert.equal(spar.gold, me.gold, 'spar_bot matches local champion gold');
      assert.ok(sbx.clientState.champions.has('spar_bot'), 'spar_bot is visible in clientState');

      // Run _botThink combat ticks so spar_bot actively engages local player (moves/attacks/casts)
      const sparPos0 = { x: spar.x, y: spar.y };
      const sparAct0 = spar.action_seq;
      spar._thinkAt = 0;
      for (let i = 0; i < 12; i++) sbx.update(50, advance(50));
      const sparEngaged = !!(spar._order && (spar._order.type === 'attack' || spar._order.type === 'move'))
        || spar.action_seq > sparAct0
        || Math.hypot(spar.x - sparPos0.x, spar.y - sparPos0.y) > 5;
      assert.equal(sparEngaged, true, 'spar_bot executes _botThink combat AI');

      // Fast 3s practice respawn in-arena
      sbx._kill(spar, me);
      assert.equal(spar.dead, true);
      assert.equal(spar.respawnAt - fakeNow, 3000, 'spar_bot respawns in 3000ms');
      sbx.update(50, advance(3100));
      assert.equal(spar.dead, false, 'spar_bot respawns cleanly');

      // clearSparBot removes champion and resets sparBotId
      sbx.receive('clearSparBot', {});
      assert.equal(sbx.sparBotId, '', 'clearSparBot resets sim.sparBotId');
      assert.equal(sbx.state.champions.has('spar_bot'), false, 'clearSparBot deletes spar_bot from state');
      assert.equal(sbx.clientState.champions.has('spar_bot'), false, 'clearSparBot deletes spar_bot from clientState');
    }

    // 5d. Practice Ground (2600x1900) bounds check (including Spar Bot & Dummy Resist)
    const pgWorld = makeWorld({
      id: 'practice', w: 2600, h: 1900,
      fountain: { blue: { x: 260, y: 1630 }, red: { x: 2340, y: 260 } },
    });
    const { sim: pg } = makeOfflineSim({ sandbox: true, practiceGround: true, world: pgWorld });
    pg.receive('setDummyResist', { armor: 150, mr: 150 });
    pg.receive('spawnEpic', { kind: 'golden' });
    pg.receive('spawnWave', {});
    pg.receive('spawnSparBot', { champ: 'zero' });
    const pgSpar = pg.state.champions.get('spar_bot');
    assert.ok(pgSpar && pgSpar._sparBot, 'Practice Ground spawns Spar AI');
    pgSpar._thinkAt = 0;
    for (let i = 0; i < 8; i++) pg.update(50, advance(50));
    assert.ok(pgSpar.x >= 0 && pgSpar.x <= 2600 && pgSpar.y >= 0 && pgSpar.y <= 1900, `Practice Ground spar_bot stays inside 2600x1900 (${pgSpar.x},${pgSpar.y})`);
    for (const u of pg.state.units.values()) {
      if (!u.alive) continue;
      assert.ok(u.x >= 0 && u.x <= 2600 && u.y >= 0 && u.y <= 1900, `Practice Ground unit ${u.kind} inside 2600x1900 (${u.x},${u.y})`);
    }
    pg.receive('clearSparBot', {});
    assert.equal(pg.sparBotId, '', 'Practice Ground clearSparBot cleans up');
  }

  console.log('endgame_practice_smoke: all checks passed');
} finally {
  Date.now = REAL_DATE_NOW;
  console.log = origLog;
}
