// server/tests/progression_draft_smoke.mjs — automated smoke tests for Spec 3:
// Match Grading, Champion Mastery, Match History FIFO/dedup (shared/moba/progression.js),
// TeamRoom Ban/Pick Draft & Role sync, and Mastery Emote parity (TeamRoom + OfflineSim).
// Run: node server/tests/progression_draft_smoke.mjs
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUSHES, FOUNTAIN, bushAt } from '../../shared/moba/map.js';
import {
  BAN_MS,
  EMOTE_COOLDOWN_MS,
  PICK_RATE_MS,
} from '../../shared/moba/rules.js';
import {
  MAX_MATCH_HISTORY,
  MASTERY_LEVELS,
  AWARD_META,
  TROPHY_DEFS,
  evaluateTrophies,
  computeMatchAwards,
  computeMatchGrade,
  masteryLevelForPoints,
  recordMatchResult,
  parseDraftJson,
  normalizeDraftMode,
} from '../../shared/moba/progression.js';
import { TeamRoom } from '../rooms/TeamRoom.js';
import { OfflineSim } from '../../src/entities/moba/OfflineSim.js';

// Lightweight in-memory localStorage stub for SaveManager persistence verification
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
const { SaveManager, getTrophies } = await import('../../src/core/SaveManager.js');

const REAL_DATE_NOW = Date.now;
let fakeNow = 1_760_300_000_000;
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

  room.roomId = `draft_${Math.floor(Math.random() * 1e6)}`;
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

  return { room, broadcasts, handlers, addClient };
}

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
  // =========================================================================
  // 1. shared/moba/progression.js Pure Helpers
  // =========================================================================
  {
    const dur = 10 * 60000;
    const gSPlus = computeMatchGrade({
      kills: 8, deaths: 0, assists: 6, cs: 70, durationMs: dur,
      dmgChamps: 13000, teamDmgChamps: 40000, dmgStructs: 2400, wardsPlaced: 4, role: 'mid', win: true,
    });
    const gS = computeMatchGrade({
      kills: 6, deaths: 1, assists: 4, cs: 65, durationMs: dur,
      dmgChamps: 12000, teamDmgChamps: 40000, dmgStructs: 2200, wardsPlaced: 0, role: 'mid', win: false,
    });
    const gAPlus = computeMatchGrade({
      kills: 6, deaths: 1, assists: 4, cs: 65, durationMs: dur,
      dmgChamps: 12000, teamDmgChamps: 40000, dmgStructs: 0, wardsPlaced: 0, role: 'mid', win: false,
    });
    const gA = computeMatchGrade({
      kills: 5, deaths: 1, assists: 2, cs: 52, durationMs: dur,
      dmgChamps: 9000, teamDmgChamps: 40000, dmgStructs: 0, wardsPlaced: 0, role: 'mid', win: false,
    });
    const gB = computeMatchGrade({
      kills: 5, deaths: 1, assists: 2, cs: 33, durationMs: dur,
      dmgChamps: 6800, teamDmgChamps: 40000, dmgStructs: 0, wardsPlaced: 0, role: 'mid', win: false,
    });
    const gC = computeMatchGrade({
      kills: 3, deaths: 1, assists: 0, cs: 33, durationMs: dur,
      dmgChamps: 5500, teamDmgChamps: 40000, dmgStructs: 0, wardsPlaced: 0, role: 'mid', win: false,
    });
    const gD = computeMatchGrade({
      kills: 0, deaths: 5, assists: 0, cs: 10, durationMs: dur,
      dmgChamps: 500, teamDmgChamps: 40000, dmgStructs: 0, wardsPlaced: 0, role: 'mid', win: false,
    });

    assert.equal(gSPlus.grade, 'S+', `expected S+, got ${gSPlus.grade} (score ${gSPlus.score})`);
    assert.equal(gS.grade, 'S', `expected S, got ${gS.grade} (score ${gS.score})`);
    assert.equal(gAPlus.grade, 'A+', `expected A+, got ${gAPlus.grade} (score ${gAPlus.score})`);
    assert.equal(gA.grade, 'A', `expected A, got ${gA.grade} (score ${gA.score})`);
    assert.equal(gB.grade, 'B', `expected B, got ${gB.grade} (score ${gB.score})`);
    assert.equal(gC.grade, 'C', `expected C, got ${gC.grade} (score ${gC.score})`);
    assert.equal(gD.grade, 'D', `expected D, got ${gD.grade} (score ${gD.score})`);
    assert.ok(gSPlus.masteryXp > gD.masteryXp, 'higher grade awards more masteryXp');

    // Practice multiplier halves mastery XP (with floor 100)
    const gPractice = computeMatchGrade({
      kills: 8, deaths: 0, assists: 6, cs: 70, durationMs: dur,
      dmgChamps: 13000, teamDmgChamps: 40000, dmgStructs: 2400, wardsPlaced: 4, role: 'mid', win: true, practice: true,
    });
    assert.ok(
      Math.abs(gPractice.masteryXp - gSPlus.masteryXp * 0.5) <= 1 && gPractice.masteryXp >= 100,
      `practice mode halves masteryXp (${gPractice.masteryXp} vs ~${gSPlus.masteryXp * 0.5})`
    );

    // Mastery Lv 1-7 titles & exact threshold boundaries
    const expectedTiers = [
      [0, 1, 'Intern', 1800],
      [1799, 1, 'Intern', 1800],
      [1800, 2, 'Junior Dev', 6000],
      [6000, 3, 'Mid-Level', 12600],
      [12600, 4, 'Senior Dev', 21600],
      [21600, 5, 'Staff Eng', 36000],
      [36000, 6, 'Principal', 56000],
      [56000, 7, 'Distinguished Architect', null],
      [999999, 7, 'Distinguished Architect', null],
    ];
    assert.equal(MASTERY_LEVELS.length, 7);
    for (const [pts, lv, title, next] of expectedTiers) {
      const m = masteryLevelForPoints(pts);
      assert.equal(m.level, lv, `points=${pts} -> level ${lv}`);
      assert.equal(m.title, title, `points=${pts} -> title ${title}`);
      assert.equal(m.next, next, `points=${pts} -> next ${next}`);
    }
    assert.equal(masteryLevelForPoints(56000).progress, 1, 'max mastery progress is 1');
    assert.equal(masteryLevelForPoints(-50).current, 0, 'negative points clamp to 0');

    // recordMatchResult: matchId dedup + 20-match FIFO cap + mastery accumulation
    const profile = { matchHistory: [], champMastery: {} };
    const r1 = recordMatchResult(profile, {
      matchId: 'match-001', ts: 1000, champ: 'pixel', role: 'mid', win: true,
      kills: 9, deaths: 1, assists: 5, cs: 72, durationMs: dur,
      dmgChamps: 13000, teamDmgChamps: 40000, dmgStructs: 2400, wardsPlaced: 4,
    });
    assert.equal(r1.added, true);
    assert.equal(r1.duplicate, false);
    assert.equal(profile.matchHistory.length, 1);
    const ptsAfter1 = profile.champMastery.pixel.points;

    const dup = recordMatchResult(profile, {
      matchId: 'match-001', ts: 1000, champ: 'pixel', role: 'mid', win: true,
      kills: 9, deaths: 1, assists: 5, cs: 72, durationMs: dur,
    });
    assert.equal(dup.added, false);
    assert.equal(dup.duplicate, true);
    assert.equal(profile.matchHistory.length, 1, 'duplicate matchId ignored');
    assert.equal(profile.champMastery.pixel.points, ptsAfter1, 'duplicate matchId does not double-award mastery XP');

    // Fill 24 additional unique matches (25 total) -> capped at MAX_MATCH_HISTORY (20), newest first
    for (let i = 2; i <= 25; i++) {
      const res = recordMatchResult(profile, {
        matchId: `match-${String(i).padStart(3, '0')}`,
        ts: i * 1000,
        champ: 'pixel',
        role: 'mid',
        win: i % 2 === 0,
        kills: 4, deaths: 2, assists: 3, cs: 50, durationMs: dur,
        dmgChamps: 8000, teamDmgChamps: 40000, dmgStructs: 1000, wardsPlaced: 2,
      });
      assert.equal(res.added, true);
    }
    assert.equal(profile.matchHistory.length, MAX_MATCH_HISTORY, 'matchHistory FIFO capped at 20');
    assert.equal(profile.matchHistory[0].matchId, 'match-025', 'newest match at index 0');
    assert.equal(profile.matchHistory[MAX_MATCH_HISTORY - 1].matchId, 'match-006', 'oldest 5 matches evicted');
    assert.equal(profile.champMastery.pixel.games, 25, 'champMastery tracks all 25 unique games');

    // parseDraftJson & normalizeDraftMode
    assert.equal(normalizeDraftMode('draft'), 'draft');
    assert.equal(normalizeDraftMode('blind'), 'blind');
    assert.equal(normalizeDraftMode('invalid'), 'blind');
    assert.equal(normalizeDraftMode(null), 'blind');

    assert.deepEqual(parseDraftJson(''), { banEndsAt: 0, banSeats: { blue: [], red: [] }, banned: [], roles: {} });
    assert.deepEqual(parseDraftJson('{broken'), { banEndsAt: 0, banSeats: { blue: [], red: [] }, banned: [], roles: {} });
    const parsed = parseDraftJson(JSON.stringify({
      banEndsAt: 5555,
      banSeats: {
        blue: [{ sid: 'h1', name: 'Host', isBot: false, champ: 'zero', locked: true }],
        red: [{ sid: 'p2', name: 'Red', isBot: false, champ: 'tester', locked: false }],
      },
      banned: ['zero'],
      roles: { h1: 'jungle', p2: 'support', bad: 'unknown' },
    }));
    assert.equal(parsed.banEndsAt, 5555);
    assert.equal(parsed.banSeats.blue[0].champ, 'zero');
    assert.deepEqual(parsed.banned, ['zero']);
    assert.deepEqual(parsed.roles, { h1: 'jg', p2: 'sup' });
  }

  // =========================================================================
  // 2. TeamRoom Ban/Pick Draft & Blind Mirror Contrast
  // =========================================================================
  {
    const h = makeHeadlessRoom({ custom: true, name: 'HostBlue', roomName: 'DraftRoom' });
    const { room } = h;
    const hostCl = h.addClient('h1', { name: 'HostBlue', champ: 'pixel' }).client;
    const allyCl = h.addClient('b2', { name: 'AllyBlue', champ: 'ops' }).client;
    const redCl = h.addClient('r1', { name: 'EnemyRed', champ: 'dev' }).client;
    assert.equal(room._doSide(redCl, { team: 'red' }), true);
    assert.equal(room.state.draftMode, 'blind', 'custom room defaults to blind');

    // Non-host denied draftMode toggle with draftModeDeny
    redCl.sent.length = 0;
    assert.equal(room._doDraftMode('r1', { mode: 'draft' }), false, 'non-host cannot change draftMode');
    assert.equal(room.state.draftMode, 'blind');
    const dmDeny = redCl.sent.filter((m) => m.type === 'draftModeDeny').map((m) => m.payload);
    assert.equal(dmDeny.length, 1);
    assert.equal(dmDeny[0].reason, 'not_host');

    // Host toggles draftMode to 'draft'
    assert.equal(room._doDraftMode('h1', { mode: 'draft' }), true, 'host switches to draft');
    assert.equal(room.state.draftMode, 'draft');

    // Role selection syncs into draftJson.roles
    advance(PICK_RATE_MS);
    assert.equal(room._doRole('h1', { role: 'jg' }), true);
    assert.equal(room._doRole('r1', { role: 'sup' }), true);
    const rolesSnap = parseDraftJson(room.state.draftJson).roles;
    assert.equal(rolesSnap.h1, 'jg', 'h1 role synced in draftJson');
    assert.equal(rolesSnap.r1, 'sup', 'r1 role synced in draftJson');

    // Host starts match -> enters phase 'ban' with banEndsAt > 0
    assert.equal(room._doStartNow('h1'), true);
    assert.equal(room.state.phase, 'ban', 'draft mode starts in ban phase');
    const banSnap = parseDraftJson(room.state.draftJson);
    assert.ok(banSnap.banEndsAt > fakeNow, 'draftJson.banEndsAt set');

    // Players ban & lockBan; teammate duplicate ban denied with banDeny
    advance(PICK_RATE_MS);
    assert.equal(room._doBan('h1', { champ: 'zero' }), true, 'h1 hovers ban zero');
    assert.equal(room._doLockBan('h1'), true, 'h1 locks ban zero');

    allyCl.sent.length = 0;
    advance(PICK_RATE_MS);
    assert.equal(room._doBan('b2', { champ: 'zero' }), false, 'teammate duplicate ban rejected');
    const bDeny = allyCl.sent.filter((m) => m.type === 'banDeny').map((m) => m.payload);
    assert.equal(bDeny.length, 1);
    assert.equal(bDeny[0].reason, 'team_duplicate');

    assert.equal(room._doBan('b2', { champ: 'oncall' }), true);
    assert.equal(room._doLockBan('b2'), true);
    assert.equal(room._doBan('r1', { champ: 'tester' }), true);
    assert.equal(room._doLockBan('r1'), true);

    // Advance past BAN_MS and finalize bans -> transitions to 'select' with banned populated
    advance(BAN_MS + 500);
    room._tickBan(fakeNow);
    assert.equal(room.state.phase, 'select', 'finalizing bans transitions to select');
    const selectSnap = parseDraftJson(room.state.draftJson);
    assert.equal(selectSnap.banEndsAt, 0);
    assert.ok(selectSnap.banned.includes('zero'), 'zero present in draftJson.banned');
    assert.ok(selectSnap.banned.includes('oncall'), 'oncall present in draftJson.banned');
    assert.ok(selectSnap.banned.includes('tester'), 'tester present in draftJson.banned');

    // Picking a banned champion is rejected with pickDeny { reason: 'banned' }
    hostCl.sent.length = 0;
    advance(PICK_RATE_MS);
    assert.equal(room._doPick('h1', { champ: 'zero' }), false, 'banned champ rejected');
    assert.equal(hostCl.sent.find((m) => m.type === 'pickDeny')?.payload?.reason, 'banned');

    // Picking an unbanned champion and locking it blocks the enemy team in 'draft' mode
    const freeChamp = ['pixel', 'dev', 'ops', 'sprint', 'cache', 'guard', 'barista', 'hr']
      .find((id) => !selectSnap.banned.includes(id));
    assert.ok(freeChamp, 'found unbanned champion for lock test');
    advance(PICK_RATE_MS);
    assert.equal(room._doPick('h1', { champ: freeChamp }), true, 'h1 picks unbanned champ');
    assert.equal(room._doLock('h1'), true, 'h1 locks champ');

    redCl.sent.length = 0;
    advance(PICK_RATE_MS);
    assert.equal(room._doPick('r1', { champ: freeChamp }), false, 'enemy cannot pick locked champ in draft mode');
    const pDeny = redCl.sent.filter((m) => m.type === 'pickDeny').map((m) => m.payload);
    assert.equal(pDeny.length, 1);
    assert.equal(pDeny[0].reason, 'enemy_locked');
    assert.equal(pDeny[0].champ, freeChamp);

    room.onDispose();

    // Contrast: 'blind' mode allows cross-team mirror pick & lock
    const hBlind = makeHeadlessRoom({ custom: true, name: 'BlindBlue', roomName: 'BlindRoom' });
    const rBlind = hBlind.room;
    hBlind.addClient('bb', { name: 'BlindBlue', champ: 'pixel' });
    const brCl = hBlind.addClient('br', { name: 'BlindRed', champ: 'dev' }).client;
    assert.equal(rBlind._doSide(brCl, { team: 'red' }), true);
    assert.equal(rBlind._doStartNow('bb'), true);
    assert.equal(rBlind.state.phase, 'select', 'blind mode goes directly to select');

    advance(PICK_RATE_MS);
    assert.equal(rBlind._doPick('bb', { champ: 'pixel' }), true);
    assert.equal(rBlind._doLock('bb'), true);
    advance(PICK_RATE_MS);
    assert.equal(rBlind._doPick('br', { champ: 'pixel' }), true, 'blind mode allows cross-team mirror pick');
    assert.equal(rBlind._doLock('br'), true, 'blind mode allows cross-team mirror lock');
    rBlind.onDispose();
  }

  // =========================================================================
  // 3. Mastery Emote Parity — TeamRoom + OfflineSim (rate limit, clamp, dead/spec, FoW bush)
  // =========================================================================
  {
    // 3a. TeamRoom
    const h = makeHeadlessRoom({ custom: true, name: 'EmoteB1', roomName: 'EmoteRoom' });
    const { room } = h;
    const b1Cl = h.addClient('b1', { name: 'EmoteB1', champ: 'pixel', autoLock: true }).client;
    const b2Cl = h.addClient('b2', { name: 'EmoteB2', champ: 'ops', autoLock: true }).client;
    const r1Cl = h.addClient('r1', { name: 'EmoteR1', champ: 'dev', autoLock: true }).client;
    assert.equal(room._doSide(r1Cl, { team: 'red' }), true);
    const spCl = h.addClient('sp1', { name: 'Caster', spectate: true }).client;

    room._startSelect(fakeNow);
    room._startLoading(fakeNow);
    room._startPlaying();
    room.bots.paused = true;

    const b1 = room.champs.get('b1');
    const r1 = room.champs.get('r1');
    const clearAll = () => { for (const cl of [b1Cl, b2Cl, r1Cl, spCl]) cl.sent.length = 0; };
    const emotesOf = (cl) => cl.sent.filter((m) => m.type === 'emote').map((m) => m.payload);

    // Open lane -> visible to enemy; level clamped 99 -> 7
    b1.x = 3000; b1.y = 3000;
    r1.x = 3100; r1.y = 3000;
    room._updateBushes();
    clearAll();

    assert.equal(room._doEmote('b1', { kind: 'mastery', level: 99 }), true, 'TeamRoom: alive player emote accepted');
    assert.equal(emotesOf(b1Cl).length, 1);
    assert.equal(emotesOf(b1Cl)[0].level, 7, 'TeamRoom: level clamped to max 7');
    assert.equal(emotesOf(b1Cl)[0].kind, 'mastery');
    assert.equal(emotesOf(b2Cl).length, 1, 'TeamRoom: ally receives emote');
    assert.equal(emotesOf(spCl).length, 1, 'TeamRoom: spectator receives emote');
    assert.equal(emotesOf(r1Cl).length, 1, 'TeamRoom: visible enemy receives emote');

    // 4s rate limit blocks rapid spam (denied notice to sender only)
    clearAll();
    assert.equal(room._doEmote('b1', { kind: 'mastery', level: 3 }), false, 'TeamRoom: rapid emote rate-limited');
    assert.equal(emotesOf(b1Cl).length, 1);
    assert.equal(emotesOf(b1Cl)[0].denied, true);
    assert.equal(emotesOf(b1Cl)[0].reason, 'cooldown');
    assert.equal(emotesOf(b2Cl).length, 0, 'TeamRoom: ally does not receive denied notice');
    assert.equal(emotesOf(r1Cl).length, 0);

    // Spectator and dead champion blocked
    clearAll();
    assert.equal(room._doEmote('sp1', { kind: 'mastery', level: 5 }), false, 'TeamRoom: spectator blocked from emote');
    advance(EMOTE_COOLDOWN_MS);
    b1.dead = true;
    assert.equal(room._doEmote('b1', { kind: 'mastery', level: 5 }), false, 'TeamRoom: dead champion blocked from emote');
    b1.dead = false;

    // Hidden bush champion MUST NOT leak emote to enemy team; level clamped -5 -> 1
    const bush = findIsolatedBush(room);
    for (const c of room.champs.values()) {
      const f = FOUNTAIN[c.team];
      c.x = f.x; c.y = f.y;
    }
    b1.x = bush.x; b1.y = bush.y;
    b1.revealUntil = 0;
    room._updateBushes();
    assert.equal(room.canSee('red', b1, fakeNow), false, 'TeamRoom: b1 in isolated bush is hidden from red');

    clearAll();
    assert.equal(room._doEmote('b1', { kind: 'mastery', level: -5 }), true, 'TeamRoom: hidden bush emote accepted');
    assert.equal(emotesOf(b1Cl).length, 1);
    assert.equal(emotesOf(b1Cl)[0].level, 1, 'TeamRoom: level clamped to min 1');
    assert.equal(emotesOf(b2Cl).length, 1, 'TeamRoom: ally sees bush emote');
    assert.equal(emotesOf(spCl).length, 1, 'TeamRoom: spectator sees bush emote');
    assert.equal(emotesOf(r1Cl).length, 0, 'TeamRoom: hidden bush emote MUST NOT leak to enemy');

    room.onDispose();

    // 3b. OfflineSim emote parity
    const emitted = [];
    const sim = new OfflineSim({
      champ: 'pixel',
      name: 'LocalEmote',
      emit: (type, payload) => emitted.push({ ts: fakeNow, type, payload }),
      lobbyMs: 0,
      sandbox: false,
    });
    sim.receive('startNow');
    const me = sim.state.champions.get(sim.localId);
    const offEmotes = () => emitted.filter((e) => e.type === 'emote').map((e) => e.payload);

    emitted.length = 0;
    sim.receive('emote', { kind: 'mastery', level: 99 });
    assert.equal(offEmotes().length, 1);
    assert.equal(offEmotes()[0].kind, 'mastery');
    assert.equal(offEmotes()[0].level, 7, 'OfflineSim: emote level clamped to 7');

    // 4s rate limit blocks rapid spam
    emitted.length = 0;
    sim.receive('emote', { kind: 'mastery', level: 4 });
    assert.equal(offEmotes().length, 1);
    assert.equal(offEmotes()[0].denied, true);
    assert.equal(offEmotes()[0].reason, 'cooldown');

    // Recovers after 4s and clamps low level -> 1
    sim.t = advance(EMOTE_COOLDOWN_MS);
    emitted.length = 0;
    sim.receive('emote', { kind: 'mastery', level: 0 });
    assert.equal(offEmotes().length, 1);
    assert.equal(offEmotes()[0].denied, undefined);
    assert.equal(offEmotes()[0].level, 1, 'OfflineSim: emote level clamped to 1');

    // Dead player blocked
    sim.t = advance(EMOTE_COOLDOWN_MS);
    me.dead = true;
    emitted.length = 0;
    sim.receive('emote', { kind: 'mastery', level: 5 });
    assert.equal(offEmotes().length, 0, 'OfflineSim: dead player blocked from emote');
  }

  // =========================================================================
  // 4. Match Awards (AWARD_META & computeMatchAwards) & SaveManager Telemetry
  // =========================================================================
  {
    const expectedAwards = {
      mvp: 'MVP',
      ace: 'ACE',
      demolitionist: 'DEMOLITIONIST',
      tank: 'FIREWALL TANK',
      unkillable: 'ZERO DOWNTIME',
      carry: '10X CARRY',
    };
    for (const [id, label] of Object.entries(expectedAwards)) {
      assert.ok(AWARD_META[id], `AWARD_META.${id} exists`);
      assert.equal(AWARD_META[id].label, label, `AWARD_META.${id}.label === ${label}`);
      assert.equal(AWARD_META[id].labelKey, `end.award.${id}`, `AWARD_META.${id}.labelKey matches`);
    }

    const rows = [
      { id: 'b1', team: 'blue', kills: 10, deaths: 0, assists: 6, cs: 95, gold: 8400, dmgChamps: 24500, dmgStructs: 1800, dmgTaken: 11000 },
      { id: 'b2', team: 'blue', kills: 2,  deaths: 3, assists: 8, cs: 72, gold: 5200, dmgChamps: 9500,  dmgStructs: 6200, dmgTaken: 14000 },
      { id: 'b3', team: 'blue', kills: 1,  deaths: 2, assists: 11, cs: 30, gold: 4600, dmgChamps: 7200, dmgStructs: 900,  dmgTaken: 28500 },
      { id: 'b4', team: 'blue', kills: 0,  deaths: 0, assists: 1, cs: 15, gold: 2800, dmgChamps: 1500,  dmgStructs: 200,  dmgTaken: 3000 },
      { id: 'r1', team: 'red',  kills: 9,  deaths: 2, assists: 4, cs: 88, gold: 7600, dmgChamps: 21000, dmgStructs: 3100, dmgTaken: 16000 },
      { id: 'r2', team: 'red',  kills: 1,  deaths: 6, assists: 3, cs: 42, gold: 3900, dmgChamps: 6400,  dmgStructs: 400,  dmgTaken: 19500 },
    ];
    const awards = computeMatchAwards(rows, 'blue');
    assert.ok(awards instanceof Map, 'computeMatchAwards returns a Map');
    assert.ok(awards.get('b1').includes('mvp'), 'b1 earns mvp on winning blue team');
    assert.ok(awards.get('b1').includes('carry'), 'b1 earns carry for highest dmgChamps');
    assert.ok(awards.get('b1').includes('unkillable'), 'b1 earns unkillable for 0 deaths & >=3 takedowns');
    assert.ok(awards.get('b2').includes('demolitionist'), 'b2 earns demolitionist for highest dmgStructs');
    assert.ok(awards.get('b3').includes('tank'), 'b3 earns tank for highest dmgTaken');
    assert.equal(awards.get('b4'), undefined, 'b4 with 0 deaths but <3 takedowns does not earn unkillable');
    assert.ok(awards.get('r1').includes('ace'), 'r1 earns ace as top performer on losing red team');
    assert.equal(awards.get('r1').includes('mvp'), false, 'losing team player never earns mvp');

    // SaveManager recordMatch + sanitizeMatchRecord persistence for awards/gpm/dmgTaken/healShield/ccMs
    SaveManager.reset();
    const recRes = SaveManager.recordMatch({
      matchId: 'analytics-v2-001',
      ts: 1_760_300_500_000,
      champ: 'pixel',
      role: 'mid',
      win: true,
      kills: 10,
      deaths: 0,
      assists: 6,
      cs: 95,
      gold: 8400,
      gpm: 700,
      durationMs: 12 * 60000,
      dmgChamps: 24500,
      teamDmgChamps: 42700,
      dmgStructs: 1800,
      dmgTaken: 11200,
      healShield: 4350,
      ccMs: 18400,
      wardsPlaced: 6,
      awards: ['mvp', 'carry', 'unkillable', 'bogus_award', 'mvp'],
      items: ['rgb_keyboard', 'chair', '', '', '', ''],
      spells: ['flash', 'ignite'],
    });
    assert.equal(recRes.added, true, 'SaveManager.recordMatch persists analytics v2 match');
    const hist = SaveManager.getMatchHistory();
    assert.equal(hist.length, 1, 'getMatchHistory returns persisted match');
    assert.deepEqual(hist[0].awards, ['mvp', 'carry', 'unkillable'], 'awards sanitized and deduplicated');
    assert.equal(hist[0].gpm, 700, 'gpm persisted accurately');
    assert.equal(hist[0].dmgTaken, 11200, 'dmgTaken persisted accurately');
    assert.equal(hist[0].healShield, 4350, 'healShield persisted accurately');
    assert.equal(hist[0].ccMs, 18400, 'ccMs persisted accurately');

    // Legacy match record without gpm/awards sanitizes cleanly with derived gpm
    const legacy = SaveManager.sanitizeMatchRecord({
      matchId: 'legacy-001',
      gold: 6000,
      durationMs: 10 * 60000,
      awards: ['invalid'],
    });
    assert.equal(legacy.gpm, 600, 'sanitizeMatchRecord derives gpm from gold/durationMs for legacy records');
    assert.deepEqual(legacy.awards, [], 'sanitizeMatchRecord drops invalid award ids');
    assert.equal(legacy.dmgTaken, 0);
    assert.equal(legacy.healShield, 0);
    assert.equal(legacy.ccMs, 0);
    SaveManager.reset();
  }

  // =========================================================================
  // 5. Career Trophy Wall (TROPHY_DEFS, evaluateTrophies, SaveManager.getTrophies)
  // =========================================================================
  {
    const expectedIds = [
      'aurora_shipped',
      'p0_hotfix_slayer',
      'overdrive_legend',
      'tenx_engineer',
      'first_blood_hero',
      'gate_breaker',
      'champ_master',
      'zero_downtime',
    ];
    assert.equal(TROPHY_DEFS.length, 8, 'TROPHY_DEFS exports 8 office milestones');
    assert.deepEqual(TROPHY_DEFS.map((d) => d.id), expectedIds, 'TROPHY_DEFS IDs match contract');
    for (const def of TROPHY_DEFS) {
      assert.ok(def.iconKey && typeof def.iconKey === 'string', `${def.id} has iconKey`);
      assert.ok(def.target > 0, `${def.id} has positive target`);
      assert.equal(def.titleKey, `trophy.${def.id}.title`, `${def.id} titleKey matches`);
      assert.equal(def.descKey, `trophy.${def.id}.desc`, `${def.id} descKey matches`);
    }

    // Empty / null snapshot stays safely locked at 0/8
    const emptyWall = evaluateTrophies(null);
    assert.equal(emptyWall.unlocked, 0, 'empty snapshot unlocks 0 trophies');
    assert.equal(emptyWall.total, 8, 'empty snapshot total is 8');
    assert.equal(emptyWall.items.length, 8);
    for (const it of emptyWall.items) {
      assert.equal(it.current, 0, `${it.id} starts at 0`);
      assert.equal(it.pct, 0, `${it.id} starts at 0%`);
      assert.equal(it.done, false, `${it.id} starts locked`);
    }

    // Partial cross-mode progress clamps pct accurately without unlocking prematurely
    const partial = evaluateTrophies({
      story2: { floors: { f1: { clears: 1 }, f2: { clears: 1 }, f3: { clears: 1 } } },
      career: { huntBestWave: 3, bestCombo: 5, teamTakedowns: 10, teamWins: 2 },
      champMastery: { pixel: { points: 6200, games: 6, wins: 3, bestGrade: 'A', sCount: 0 } },
      matchHistory: [{ kills: 2, deaths: 1, assists: 2, win: false, grade: 'B', awards: [] }],
    });
    const byId = (res) => Object.fromEntries(res.items.map((x) => [x.id, x]));
    const pMap = byId(partial);
    assert.equal(partial.unlocked, 0, 'partial progress unlocks 0/8');
    assert.equal(pMap.aurora_shipped.current, 3);
    assert.equal(pMap.aurora_shipped.pct, 60);
    assert.equal(pMap.p0_hotfix_slayer.current, 3);
    assert.equal(pMap.p0_hotfix_slayer.pct, 60);
    assert.equal(pMap.overdrive_legend.current, 5);
    assert.equal(pMap.overdrive_legend.pct, 50);
    assert.equal(pMap.first_blood_hero.current, 10);
    assert.equal(pMap.first_blood_hero.pct, 40);
    assert.equal(pMap.gate_breaker.current, 2);
    assert.equal(pMap.gate_breaker.pct, 67);
    assert.equal(pMap.champ_master.current, 3);
    assert.equal(pMap.champ_master.pct, 60);

    // Alternative unlock paths: teamWins >= 3 for gate_breaker, sCount > 0 for tenx_engineer,
    // deathless 3+ takedowns without explicit awards for zero_downtime
    const alt = byId(evaluateTrophies({
      career: { teamWins: 3 },
      champMastery: { ops: { points: 2000, games: 2, sCount: 1 } },
      matchHistory: [{ kills: 1, deaths: 0, assists: 2, win: true, grade: 'A', awards: [] }],
    }));
    assert.equal(alt.gate_breaker.done, true, '3 teamWins unlocks gate_breaker');
    assert.equal(alt.tenx_engineer.done, true, 'lifetime sCount unlocks tenx_engineer');
    assert.equal(alt.zero_downtime.done, true, '0 deaths + 3 takedowns unlocks zero_downtime');

    // SaveManager integration: huntBestWave default, maxCareer monotonicity, and full 8/8 unlock
    SaveManager.reset();
    assert.equal(SaveManager.getCareer().huntBestWave, 0, 'CAREER_DEFAULTS.huntBestWave starts at 0');
    assert.equal(SaveManager.getTrophies().unlocked, 0, 'fresh SaveManager starts at 0/8 trophies');
    assert.equal(getTrophies().total, 8, 'named getTrophies export mirrors SaveManager.getTrophies');

    SaveManager.recordStory2Clear('f1', { ms: 60000, smashed: 10, champ: 'pixel' });
    SaveManager.recordStory2Clear('f5', { ms: 90000, smashed: 25, champ: 'pixel' });
    SaveManager.maxCareer('huntBestWave', 5);
    SaveManager.maxCareer('huntBestWave', 2); // must not regress
    assert.equal(SaveManager.getCareer().huntBestWave, 5, 'maxCareer huntBestWave keeps best wave');
    SaveManager.maxCareer('bestCombo', 14);
    SaveManager.addCareer('teamTakedowns', 25);
    SaveManager.recordMatch({
      matchId: 'trophy-match-1',
      ts: 1_760_301_000_000,
      champ: 'pixel',
      role: 'mid',
      win: true,
      kills: 9,
      deaths: 0,
      assists: 5,
      cs: 85,
      durationMs: 12 * 60000,
      dmgChamps: 22000,
      teamDmgChamps: 40000,
      dmgStructs: 5500,
      wardsPlaced: 5,
      awards: ['mvp', 'carry', 'demolitionist', 'unkillable'],
      grade: 'S+',
      score: 96,
      masteryXp: 22000,
    });

    const fullWall = SaveManager.getTrophies();
    assert.equal(fullWall.unlocked, 8, `all 8 trophies unlocked (got ${fullWall.unlocked}/8)`);
    for (const it of fullWall.items) {
      assert.equal(it.done, true, `${it.id} is unlocked`);
      assert.equal(it.pct, 100, `${it.id} pct is 100`);
      assert.equal(it.current, it.target, `${it.id} current clamps to target`);
    }

    // Verify hunt/launch.js and arena/launch.js wire maxCareer persistence hooks
    const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
    const huntLaunchSrc = fs.readFileSync(path.join(rootDir, 'src/three/hunt/launch.js'), 'utf8');
    const arenaLaunchSrc = fs.readFileSync(path.join(rootDir, 'src/three/arena/launch.js'), 'utf8');
    assert.ok(huntLaunchSrc.includes("maxCareer('huntBestWave'"), 'hunt/launch.js persists huntBestWave');
    assert.ok(arenaLaunchSrc.includes("maxCareer('bestCombo'"), 'arena/launch.js persists bestCombo');

    SaveManager.reset();
  }
} finally {
  Date.now = REAL_DATE_NOW;
  console.log = origLog;
}

console.log('progression_draft_smoke: all checks passed');
