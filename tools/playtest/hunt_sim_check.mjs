// Headless check for src/three/hunt/sim.js (no browser). Run: node tools/playtest/hunt_sim_check.mjs
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import {
  HuntSim, comboMult, W, H,
  HUNT_SPECIAL_BUGS, HUNT_DESK_POWERUPS,
} from '../../src/three/hunt/sim.js';
import { LEVELS, starsFor } from '../../src/data/levels.js';
import { AudioManager } from '../../src/core/AudioManager.js';

let fails = 0;
const ok = (name, c, d = '') => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}${d ? '  - ' + d : ''}`); };
const mulberry = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const flags = () => { const m = {}; return { get: (k) => m[k], set: (k, v) => { m[k] = v; } }; };

// Bot: chase nearest visible bug, hold smash. Returns the sim after it ends or maxMs.
function play(levelIndex, seed, { bot = true, maxMs = 120000, fl = flags() } = {}) {
  const sim = new HuntSim({ levelIndex, rng: mulberry(seed), flags: fl });
  const ev = { smash: 0, kill: 0, combo: 0, pickup: 0, hide: 0, respawn: 0, glitch: 0, coach: 0 };
  for (const k of Object.keys(ev)) sim.on(k === 'hide' ? 'bugHide' : k === 'respawn' ? 'bugRespawn' : k, () => ev[k]++);
  sim.setHold(bot);
  let t = 0;
  while (sim.state === 'playing' && t < maxMs) {
    if (bot) {
      let best = null, bd = 1e9;
      for (const b of sim.bugs) if (b.alive && b.visible) { const d = Math.hypot(b.x - sim.hunter.x, b.y - sim.hunter.y); if (d < bd) { bd = d; best = b; } }
      if (best) sim.setTarget(best.x, best.y);
    } else sim.setTarget(W / 2, H / 2);
    sim.update(16); t += 16;
  }
  return { sim, ev, t };
}

// 1. Level 0 with the bot (clock held by coach until 1st kill)
let wins = 0, best = null;
for (let s = 1; s <= 6; s++) { const r = play(0, s); if (r.sim.state === 'won') { wins++; best = best || r; } }
ok('level 0 bot wins most seeds', wins >= 4, `${wins}/6`);
if (best) {
  const r = best.sim.result;
  ok('win result has stars 1..3 + time bonus', r.stars >= 1 && r.stars <= 3 && r.timeBonus === Math.round(r.timeLeftMs / 100), `stars=${r.stars} bonus=${r.timeBonus} score=${r.score}`);
  ok('stars match starsFor', r.stars === starsFor(r.timeLeftMs, LEVELS[0].timeLimitMs));
  ok('kills == total bugs', best.sim.totalKilled === best.sim.totalBugs, `${best.sim.totalKilled}/${best.sim.totalBugs}`);
  ok('events fired (smash/kill/pickupSpawn path)', best.ev.smash > 8 && best.ev.kill === 8, JSON.stringify(best.ev));
  ok('talk lines present', r.talk.length > 0 && r.title === 'BUGS FIXED!');
}

// 2. Idle player loses at the deadline (and the coach holds the clock until 6 s)
const idle = play(0, 3, { bot: false });
ok('idle player loses', idle.sim.state === 'lost' && idle.sim.timeLeftMs === 0);
const lim = LEVELS[0].timeLimitMs;
ok('coach held the clock up to 6 s', idle.t >= lim + 5500 && idle.t <= lim + 6500, `ran ${idle.t} ms for a ${lim} ms deadline`);
ok('lose result has FAIL message', !!idle.sim.result.failMessage && idle.sim.result.unfixed === idle.sim.totalBugs - idle.sim.totalKilled);

// 3. Combo math + coach flag persisted
ok('combo mult tiers', comboMult(2) === 1 && comboMult(3) === 1.5 && comboMult(5) === 2 && comboMult(10) === 3);
const fl = flags(); play(0, 1, { fl });
ok('coach sets coachCampaign flag', fl.get('coachCampaign') === true);
const nc = new HuntSim({ levelIndex: 0, flags: fl });
ok('coach skipped once flag set', nc.coach === null && !nc.clockHeld);

// 4. Hold gating: no smash without hold; cooldown 200 ms on a 2-hp bug
{
  const s = new HuntSim({ levelIndex: 1, rng: mulberry(9), flags: fl });
  const b = s.bugs.find((x) => x.maxHp >= 2);
  b.x = s.hunter.x + 10; b.y = s.hunter.y; b.baseSpeed = 0;
  let hits = 0; s.on('smash', () => hits++);
  for (let i = 0; i < 20; i++) { b.x = s.hunter.x + 10; b.y = s.hunter.y; s.update(16); }
  ok('no smash while not holding', hits === 0);
  s.setHold(true);
  for (let i = 0; i < 40; i++) { if (b.alive) { b.x = s.hunter.x + 10; b.y = s.hunter.y; b.vx = b.vy = 0; } s.update(16); }
  ok('2hp bug dies after 2 hits >=200 ms apart', !b.alive && hits === 2, `hits=${hits}`);
}

// 5. Pickups: spawn cadence + opus one-shot + speed boost restore
{
  const s = new HuntSim({ levelIndex: 1, rng: mulberry(5), flags: fl });
  for (let i = 0; i < 400; i++) s.update(16);
  ok('skill pickups spawn on cadence', s.pickups.length >= 1, `n=${s.pickups.length} @${Math.round(s.now)}ms`);
  s.spawnPickup('sonnet', s.hunter.x, s.hunter.y); s.update(16);
  ok('sonnet speed boost applied', Math.abs(s.hunter.speedMul - 1.5) < 1e-9);
  for (let i = 0; i < 400; i++) s.update(16);
  ok('sonnet boost expires', Math.abs(s.hunter.speedMul - 1) < 1e-9);
  s.spawnPickup('opus', s.hunter.x, s.hunter.y); s.update(16);
  ok('opus active -> one-shot', s.isActive('opus'));
  const t = s.bugs.find((x) => x.alive && x.maxHp > 1); t.x = s.hunter.x; t.y = s.hunter.y; t.visible = true; t.diesAt = s.now + 1e5; t.lastSmashAt = 0; s.setHold(true); s.update(16);
  ok('opus kills multi-hp bug in 1 hit', !t.alive);
  const before = s.bugs.filter((b) => b.alive && !b.visible).length; // all-hands brings hiders back
  s.spawnPickup('copilot', s.hunter.x, s.hunter.y); s.update(16);
  ok('all-hands shows every hiding bug', s.bugs.filter((b) => b.alive && !b.visible).length === 0, `hidden before=${before}`);
  s.spawnPickup('cursor', s.hunter.x, s.hunter.y); s.update(16);
}

// 6. Hide/respawn + deadline-progress shrink + glitch gimmick (level 3 = 2-1)
{
  const s = new HuntSim({ levelIndex: 3, rng: mulberry(11), flags: fl });
  let glitch = 0, hid = 0, resp = 0; s.on('glitch', () => glitch++); s.on('bugHide', () => hid++); s.on('bugRespawn', () => resp++);
  s.setTarget(40, 60);
  for (let i = 0; i < 2000 && s.state === 'playing'; i++) s.update(16);
  ok('glitchRelocate fires (6 s, then every 12 s)', glitch >= 2, `glitch=${glitch}`);
  ok('bugs hide and respawn without dying', hid > 0 && resp > 0 && s.totalKilled === 0, `hide=${hid} respawn=${resp}`);
  const a = new HuntSim({ levelIndex: 1, rng: mulberry(1), flags: fl }), b2 = new HuntSim({ levelIndex: 1, rng: mulberry(1), flags: fl });
  a.deadlineProgress = 0; b2.deadlineProgress = 1; a._hide(a.bugs[0]); b2._hide(b2.bugs[0]);
  ok('hidden time shrinks 3500 -> 1100 with deadline', a.bugs[0].respawnAt === 3500 && b2.bugs[0].respawnAt === 1100);
}

// 7. All 12 levels construct and tick without throwing
for (let i = 0; i < LEVELS.length; i++) { const s = new HuntSim({ levelIndex: i, rng: mulberry(i + 1), flags: fl }); s.setHold(true); for (let k = 0; k < 600; k++) s.update(16); }
ok('all levels simulate', true);

// 8. Bug Hunt 2.0 exports & special archetypes (bug-heisen blink, bug-overflow 2-layer shield)
{
  ok(
    'HUNT_SPECIAL_BUGS and HUNT_DESK_POWERUPS exported',
    !!(HUNT_SPECIAL_BUGS['bug-heisen'] && HUNT_SPECIAL_BUGS['bug-overflow'] && HUNT_SPECIAL_BUGS['boss-hotfix']
      && HUNT_DESK_POWERUPS.espresso && HUNT_DESK_POWERUPS.rubber_duck && HUNT_DESK_POWERUPS.firewall && HUNT_DESK_POWERUPS.git_revert),
  );

  // bug-heisen blinks away when surviving a hit
  const sH = new HuntSim({ levelIndex: 1, rng: mulberry(21), flags: fl });
  for (const b of sH.bugs) { b.alive = false; b.visible = false; }
  const heisen = sH.spawnBug('bug-heisen', sH.hunter.x + 12, sH.hunter.y);
  sH.now = 1000;
  heisen.blinkReadyAt = 0;
  let heisenBlinks = 0;
  sH.on('glitch', (e) => { if (e.heisen && e.bug === heisen) heisenBlinks++; });
  const preX = heisen.x, preY = heisen.y;
  sH.setHold(true);
  sH.update(16);
  const moved = Math.hypot(heisen.x - preX, heisen.y - preY);
  ok('bug-heisen blinks away on surviving smash', heisen.alive && heisen.hp === 1 && heisenBlinks === 1 && moved > 50, `hp=${heisen.hp} blinks=${heisenBlinks} moved=${Math.round(moved)}`);

  // bug-overflow absorbs 2 shield hits before HP drops, then dies after 3 HP hits
  const sO = new HuntSim({ levelIndex: 1, rng: mulberry(22), flags: fl });
  for (const b of sO.bugs) { b.alive = false; b.visible = false; }
  const ov = sO.spawnBug('bug-overflow', sO.hunter.x + 8, sO.hunter.y);
  ov.baseSpeed = 0;
  ok('bug-overflow starts with 2 shield and 3 hp', ov.shield === 2 && ov.hp === 3);
  sO.setHold(true);
  // 2 hits -> shield 0, hp still 3
  for (let i = 0; i < 2; i++) {
    ov.x = sO.hunter.x + 8; ov.y = sO.hunter.y; ov.vx = ov.vy = 0;
    sO.now += 250;
    sO.update(16);
  }
  ok('bug-overflow 2-layer shield absorbs first 2 hits', ov.alive && ov.shield === 0 && ov.hp === 3, `shield=${ov.shield} hp=${ov.hp}`);
  for (let i = 0; i < 3; i++) {
    ov.x = sO.hunter.x + 8; ov.y = sO.hunter.y; ov.vx = ov.vy = 0;
    sO.now += 250;
    sO.update(16);
  }
  ok('bug-overflow dies after 3 more hits', !ov.alive && ov.hp === 0);
}

// 9. Wave-5 Endless boss-hotfix (waveOffset=4 -> wave 5): spawn, telegraph/slam, shield break & kill
{
  const sB = new HuntSim({ endless: true, waveOffset: 4, rng: mulberry(55), flags: fl });
  ok('waveOffset=4 launches Endless Wave 5 with boss-hotfix', sB.wave === 5 && sB.boss?.id === 'boss-hotfix' && sB.bossAlertActive === true, `wave=${sB.wave} boss=${sB.boss?.id}`);
  const boss = sB.boss;
  ok('boss-hotfix spawns with shield=6 and hp=16', boss.shield === 6 && boss.hp === 16, `shield=${boss.shield} hp=${boss.hp}`);

  let sawTg = 0, sawSlam = 0, sawShieldBreak = 0, sawDown = 0;
  sB.on('bossTelegraph', () => sawTg++);
  sB.on('bossSlam', () => sawSlam++);
  sB.on('bossShieldBreak', () => sawShieldBreak++);
  sB.on('bossDown', () => sawDown++);

  // Keep hunter away from slam zone and tick until boss fires telegraph + slam
  sB.setTarget(120, 140);
  for (let i = 0; i < 300 && sawSlam === 0; i++) sB.update(20);
  ok('boss-hotfix emits bossTelegraph and bossSlam', sawTg >= 1 && sawSlam >= 1, `tg=${sawTg} slam=${sawSlam}`);

  // Break shield and defeat boss-hotfix
  sB.setHold(true);
  for (let i = 0; i < 40 && boss.alive; i++) {
    boss.x = sB.hunter.x + 10; boss.y = sB.hunter.y; boss.vx = boss.vy = 0;
    sB.now += 250;
    sB.update(16);
  }
  ok('boss-hotfix shield break and bossDown fire on kill', !boss.alive && sawShieldBreak === 1 && sawDown === 1 && sB.boss === null && !sB.bossAlertActive, `shieldBreak=${sawShieldBreak} down=${sawDown}`);
}

// 10. All 4 Desk Power-Ups: espresso, rubber_duck turret, firewall pulse, git_revert time slow
{
  // 10a. espresso: +25% move speed & rapid 90ms smash cooldown
  const sE = new HuntSim({ levelIndex: 1, rng: mulberry(61), flags: fl });
  for (const b of sE.bugs) { b.alive = false; b.visible = false; }
  sE.spawnPickup('espresso', sE.hunter.x, sE.hunter.y);
  sE.update(16);
  const ov = sE.spawnBug('bug-overflow', sE.hunter.x + 8, sE.hunter.y);
  ov.baseSpeed = 0;
  let eHits = 0;
  sE.on('smash', () => eHits++);
  sE.setHold(true);
  sE.update(16);
  sE.now += 100; // 100ms < 200ms normal CD, > 90ms espresso CD
  ov.x = sE.hunter.x + 8; ov.y = sE.hunter.y;
  sE.update(16);
  ok('espresso grants +25% speed and 90ms rapid smash', Math.abs(sE.hunter.speedMul - 1.25) < 1e-9 && eHits === 2, `speedMul=${sE.hunter.speedMul} hits=${eHits}`);

  // 10b. rubber_duck: turret spawns, auto-zaps nearest bug every 650ms, and expires after 8s
  const sT = new HuntSim({ levelIndex: 1, rng: mulberry(62), flags: fl });
  for (const b of sT.bugs) { b.alive = false; b.visible = false; }
  const target = sT.spawnBug('bug-null', sT.hunter.x + 120, sT.hunter.y);
  target.baseSpeed = 0; target.hp = 3; target.maxHp = 3;
  let tSpawn = 0, tZap = 0, tEnd = 0;
  sT.on('turretSpawn', () => tSpawn++);
  sT.on('turretZap', () => tZap++);
  sT.on('turretEnd', () => tEnd++);
  sT.spawnPickup('rubber_duck', sT.hunter.x, sT.hunter.y);
  sT.update(16);
  ok('rubber_duck deploys desk turret', tSpawn === 1 && sT.turrets.length === 1);
  for (let i = 0; i < 65; i++) { target.vx = target.vy = 0; sT.update(25); }
  ok('rubber_duck turret auto-zaps nearest bug', tZap >= 2 && target.hp <= 1, `zaps=${tZap} hp=${target.hp}`);
  for (let i = 0; i < 360; i++) sT.update(25);
  ok('rubber_duck turret expires after 8s', tEnd === 1 && sT.turrets.length === 0, `end=${tEnd} active=${sT.turrets.length}`);

  // 10c. firewall: 260px AoE deals 2 dmg and clears active debuffs
  const sF = new HuntSim({ levelIndex: 1, rng: mulberry(63), flags: fl });
  for (const b of sF.bugs) { b.alive = false; b.visible = false; }
  sF._activate({ id: 'test_debuff', name: 'SLOW', color: 0xff3b3b, category: 'debuff', durationMs: 5000 }, { slowPlayer: 0.5 });
  const near = sF.spawnBug('bug-beetle', sF.hunter.x + 150, sF.hunter.y);
  near.hp = 2; near.maxHp = 2; near.baseSpeed = 0;
  const far = sF.spawnBug('bug-beetle', sF.hunter.x + 420, sF.hunter.y);
  far.hp = 2; far.maxHp = 2; far.baseSpeed = 0;
  let fwEvt = null;
  sF.on('firewallPulse', (e) => { fwEvt = e; });
  sF.spawnPickup('firewall', sF.hunter.x, sF.hunter.y);
  sF.update(16);
  ok('firewall damages bugs within 260px and clears debuffs', !!fwEvt && fwEvt.clearedDebuffs === 1 && !near.alive && far.alive && Math.abs(sF.hunter.speedMul - 1) < 1e-9);

  // 10d. git_revert: slows bugs 65% and freezes deadline for 4.5s
  const sG = new HuntSim({ levelIndex: 1, rng: mulberry(64), flags: fl });
  let grEvt = null;
  sG.on('gitRevert', (e) => { grEvt = e; });
  sG.spawnPickup('git_revert', sG.hunter.x, sG.hunter.y);
  sG.update(16);
  const tFrozen = sG.timeLeftMs;
  for (let i = 0; i < 40; i++) sG.update(50); // 2000ms elapsed inside 4500ms freeze
  const stillFrozen = sG.timeLeftMs === tFrozen && sG.isTimeSlowActive();
  for (let i = 0; i < 80; i++) sG.update(50); // +4000ms -> past 4500ms expiry
  const resumed = !sG.isTimeSlowActive() && sG.timeLeftMs < tFrozen;
  ok('git_revert freezes deadline for 4.5s then resumes', !!grEvt && stillFrozen && resumed, `frozen=${stillFrozen} resumed=${resumed}`);

  // 10e. AudioManager Bug Hunt 2.0 cues run safely headless
  let audioOk = true;
  try { AudioManager.huntTurretZap(); AudioManager.huntTimeSlow(); } catch (_) { audioOk = false; }
  ok('AudioManager huntTurretZap and huntTimeSlow run safely headless', audioOk && typeof AudioManager.huntTurretZap === 'function' && typeof AudioManager.huntTimeSlow === 'function');
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
