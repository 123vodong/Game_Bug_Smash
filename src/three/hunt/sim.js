// HuntSim — Phaser-free port of the SP campaign (HuntScene + Hunter + Bug + BugSpawner + SkillManager).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
// Injected clock: the sim owns `now` (ms) and advances it only in update(dtMs). Injected rng for tests.
// Playfield is the classic 1280x720 px space (mirrors Phaser scale; the view maps px -> world).
// Events (sim.on(name, fn)): smash{bug,killed,dmg,fromNova,fromTurret,fromFirewall,shieldHit,shieldBroken},
//   kill{bug,score,gain,combo,mult,tier,tierUp,fromNova}, combo{combo,tier,mult,x,y}, comboEnd,
//   pickupSpawn{pickup}, pickup{pickup,def,blocked}, pickupExpire{pickup}, skillEnd{id},
//   bugHide{bug}, bugRespawn{bug}, glitch{bug,from,to,heisen}, extraBug{bug}, coach{step,line}, coachEnd,
//   clockRelease, tick{sec}, warn{sec}, win{...}, lose{...}, perkOffer{wave,choices}, perkPicked{perk,id,stacks},
//   perkProc{perk,...}, waveClear{wave,wavesCleared,waveBonus,timeAdd}, waveStart{wave,totalBugs},
//   bossSpawn{bug,wave,hp,maxHp,shield,maxShield,name}, bossTelegraph{id,x,y,r,delayMs,bug},
//   bossSlam{id,x,y,r,hitHunter,bug}, bossShieldBreak{bug,x,y}, bossDown{bug,x,y,wave,score},
//   turretSpawn{turret,x,y,durationMs}, turretZap{turret,bug,fromX,fromY,toX,toY,dmg,killed,shieldHit},
//   turretEnd{turret,x,y}, firewallPulse{x,y,r,dmg,hits,clearedDebuffs}, gitRevert{x,y,durationMs,bugSlowMul}.
import { BUGS } from '../../data/bugs.js';
import { SKILLS, SKILL_IDS } from '../../data/skills.js';
import { LEVELS, TOTAL_LEVELS, starsFor } from '../../data/levels.js';
import { TALK, pickWinCategory, pickLoseCategory } from '../../data/talk.js';

export const W = 1280, H = 720;
export const FAIL_MESSAGES = [
  'CUSTOMER IS ANGRY', 'WHY IS THIS NOT FIXED?', '8PM EMERGENCY MEETING',
  'BUG STILL OPEN', 'PRODUCTION IS DOWN', 'ROLLBACK INITIATED',
];
export const PLAYER_RADIUS = 24;
const MAX_SPEED = 380, ACCEL = 1800, STOP_RADIUS = 8, MOVE_THRESHOLD = 30, SMASH_POSE_MS = 150;
const FLEE_RADIUS = 260, PANIC_RADIUS = 110, WANDER_MS = 1500, SMASH_COOLDOWN_MS = 200;
const BASE_HIDDEN_MS = 3500, MIN_HIDDEN_MS = 1100;
const PICKUP_LIFE_MS = 12000, PICKUP_RADIUS = 20;
const COMBO_WINDOW_MS = 1500, CLOCK_HOLD_MAX_MS = 6000;
const ENDLESS_START_MS = 45000, ENDLESS_CAP_MS = 65000, ENDLESS_WAVE_ADD_MS = 22000;
const DASH_DUR_MS = 260, DASH_CD_MS = 2200, DASH_SPEED_MUL = 1.6;
const DUCK_SHIELD_MS = 3000, DUCK_SHIELD_SPEED = 1.15;
const MAGNET_PULL_SPEED = 420;
const EXTRA_BUG_TYPES = ['bug-null', 'bug-ladybug', 'bug-beetle', 'bug-race'];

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

export const HUNT_SPECIAL_BUGS = {
  'bug-heisen': {
    id: 'bug-heisen',
    name: 'Heisenbug',
    hp: 2,
    shield: 0,
    speed: 220,
    lifetimeMs: 11000,
    score: 65,
    radius: 26,
    panic: 2.2,
    color: 0x39e8ff,
    blinkCdMs: 1800,
    blinkDist: 170,
    special: 'heisen',
  },
  'bug-overflow': {
    id: 'bug-overflow',
    name: 'Stack Overflow',
    hp: 3,
    shield: 2,
    speed: 145,
    lifetimeMs: 15000,
    score: 90,
    radius: 32,
    panic: 0.7,
    color: 0xff9800,
    special: 'overflow',
  },
  'boss-hotfix': {
    id: 'boss-hotfix',
    name: 'HOTFIX EMERGENCY',
    title: 'P0 Production Outage',
    hp: 16,
    shield: 6,
    speed: 155,
    lifetimeMs: 1e9,
    score: 500,
    radius: 46,
    panic: 0.5,
    color: 0xff3b3b,
    boss: true,
    telegraphEveryMs: 4200,
    telegraphDelayMs: 1150,
    telegraphRadius: 150,
    special: 'boss',
  },
};
export const HUNT_SPECIAL_BUG_IDS = Object.keys(HUNT_SPECIAL_BUGS);

export const HUNT_DESK_POWERUPS = {
  espresso: {
    id: 'espresso',
    name: 'Espresso Shot',
    color: 0xffb347,
    category: 'powerup',
    durationMs: 6000,
    spawnWeight: 2,
    effect: { rapidSmashMs: 90, speedBoost: 1.25 },
    desc: 'Rapid smash (90ms CD) and +25% move speed for 6s.',
  },
  rubber_duck: {
    id: 'rubber_duck',
    name: 'Rubber Duck Turret',
    color: 0xffd23f,
    category: 'powerup',
    durationMs: 8000,
    spawnWeight: 2,
    effect: { turretMs: 8000, fireEveryMs: 650, range: 460 },
    desc: 'Deploys a Rubber Duck turret that auto-zaps bugs every 650ms for 8s.',
  },
  firewall: {
    id: 'firewall',
    name: 'Firewall Pulse',
    color: 0x38bdf8,
    category: 'powerup',
    durationMs: 0,
    spawnWeight: 2,
    effect: { firewallRadius: 260, firewallDmg: 2 },
    desc: '260px shockwave damaging nearby bugs and clearing active debuffs.',
  },
  git_revert: {
    id: 'git_revert',
    name: 'Git Revert',
    color: 0x22d3ee,
    category: 'powerup',
    durationMs: 4500,
    spawnWeight: 2,
    effect: { bugSlowMul: 0.35, freezeDeadline: true },
    desc: 'Slows all bugs by 65% and freezes the deadline for 4.5s.',
  },
};
export const HUNT_DESK_POWERUP_IDS = Object.keys(HUNT_DESK_POWERUPS);

export class Emitter {
  constructor() { this._h = {}; }
  on(n, f) { (this._h[n] ||= []).push(f); return () => this.off(n, f); }
  off(n, f) { const a = this._h[n]; if (a) this._h[n] = a.filter((x) => x !== f); }
  emit(n, p) { const a = this._h[n]; if (a) for (const f of a.slice()) f(p); }
}

export function comboMult(c) { return c >= 15 ? 4 : c >= 10 ? 3 : c >= 5 ? 2 : c >= 3 ? 1.5 : 1; }
export function comboTier(c) { return c >= 15 ? 4 : c >= 10 ? 3 : c >= 5 ? 2 : c >= 3 ? 1 : 0; }
export function comboColor(c) { return c >= 15 ? '#e879f9' : c >= 10 ? '#ff5252' : c >= 5 ? '#ff9800' : c >= 3 ? '#ffd23f' : '#ffffff'; }
export function comboLabel(c) { return c >= 15 ? 'OVERCLOCK FRENZY' : c >= 10 ? '10X ENGINEER' : c >= 5 ? 'FLOW STATE' : c >= 3 ? 'HOT STREAK' : ''; }

export class HuntSim extends Emitter {
  /** @param {{levelIndex?:number, rng?:()=>number, flags?:{get(k):any,set(k,v):void}, touch?:boolean, endless?:boolean, initialPerks?:Record<string,number>|null, waveOffset?:number}} o */
  constructor(o = {}) {
    super();
    this.endless = !!o.endless;
    let idx = o.levelIndex ?? 0;
    idx = Math.max(0, Math.min(TOTAL_LEVELS - 1, idx | 0));
    this.levelIndex = idx;
    this.rng = o.rng || Math.random;
    this.flags = o.flags || null;
    this.touch = !!o.touch;
    this.now = 0;
    this.state = 'playing'; // 'playing' | 'perk_pick' | 'won' | 'lost'
    this.score = 0;
    this.wave = Number.isFinite(o.wave) ? Math.max(1, o.wave | 0) : (1 + Math.max(0, o.waveOffset | 0));
    this.wavesCleared = 0;
    this.waveBugs = 0;
    this.perks = {};
    if (o.initialPerks && typeof o.initialPerks === 'object') {
      for (const [id, raw] of Object.entries(o.initialPerks)) {
        const def = HUNT_PERKS[id];
        if (!def) continue;
        const n = Math.max(0, Math.min(def.maxStacks, raw | 0));
        if (n > 0) this.perks[id] = n;
      }
    }
    this.pendingPerkOffer = null;
    this._novaKillCount = 0;
    this._dashReadyAt = 0;
    this._dashUntil = 0;

    this.combo = 0; this.bestCombo = 0; this.comboTimeoutMs = 0; this.comboWindowMs = COMBO_WINDOW_MS;
    this.smashReach = PLAYER_RADIUS;
    this.hunter = { x: W / 2, y: H / 2, vx: 0, vy: 0, tx: W / 2, ty: H / 2, speedMul: 1, facingLeft: false, pose: 'idle', smashUntil: 0, dashing: false };
    this.hold = false; this._pressAt = 0;
    this.bugs = []; this.totalSpawned = 0; this.totalKilled = 0; this.totalBugs = 0;
    this.pickups = []; this.effects = {}; this._extraBugOnHit = 0; this._nid = 1;
    this.turrets = [];
    this.boss = null;
    this.bossTelegraphs = [];
    this.bossAlertActive = false;
    this.timeSlowUntil = 0;
    this._smashRes = { hit: false, killed: false, shieldHit: false, shieldBroken: false };
    this._hasLastPos = false; this._lx = 0; this._ly = 0;
    this.result = null; this.failMessage = null; this.talk = null;
    this.deadlineProgress = 0;

    if (this.endless) {
      this.level = {
        id: 'endless', world: 0, name: `Endless · Wave ${this.wave}`,
        timeLimitMs: ENDLESS_START_MS, bugHpMul: 1, bugSpeedMul: 1, skillSpawnEveryMs: 7200, wave: {},
      };
      this.timeLeftMs = ENDLESS_START_MS;
      this._baseSkillEvery = this.level.skillSpawnEveryMs;
      this._glitch = false;
      this._nextGlitchAt = 6000;
      this._recalcPerkMods();
      this._nextSkillAt = Math.max(0, this._skillEvery - 5000);
      this._spawnEndlessWave(this.wave);
    } else {
      this.level = LEVELS[idx];
      this.timeLeftMs = this.level.timeLimitMs;
      this.totalBugs = Object.values(this.level.wave).reduce((s, n) => s + n, 0);
      this.waveBugs = this.totalBugs;
      this._spawnWave(this.level.wave);
      const tut = this.level.tutorialBugs;
      if (tut && tut.count > 0) for (const b of this.bugs.slice(0, tut.count)) if (b.maxHp < tut.hp) { b.maxHp = tut.hp; b.hp = tut.hp; }
      this._baseSkillEvery = this.level.skillSpawnEveryMs ?? 8000;
      this._recalcPerkMods();
      this._nextSkillAt = Math.max(0, this._skillEvery - 5000);
      this._glitch = this.level.gimmick === 'glitchRelocate';
      this._nextGlitchAt = 6000;
    }

    // Coach (1-1): move -> HOLD -> AI tools; the clock waits for the first kill (or 6 s).
    this.coach = null; this.clockHeld = false; this._heldMs = 0; this._lastKey = null;
    if (!this.endless && idx === 0 && !(this.flags && this.flags.get('coachCampaign'))) this._startCoach();
    this._lastSecond = Math.ceil(this.timeLeftMs / 1000); this._warned = new Set();
    this.lastKill = null;
  }

  // ------------------------------------------------------------ perks & combo helpers
  perkStacks(id) { return this.perks[id] || 0; }
  isTimeSlowActive() { return !!(this.effects.git_revert || this.now < this.timeSlowUntil); }
  activeBoss() { return (this.boss && this.boss.alive) ? this.boss : null; }
  comboProgress() {
    if (this.combo <= 0) return 0;
    return Math.max(0, Math.min(1, this.comboTimeoutMs / Math.max(1, this.comboWindowMs)));
  }
  effectiveComboMult() {
    return comboMult(this.combo) + 0.25 * this.perkStacks('turbo_coffee');
  }
  _recalcSpeedMul() {
    let mul = 1 + 0.22 * this.perkStacks('caffeine_dash');
    for (const id in this.effects) {
      const m = this.effects[id].modifiers;
      if (m.speedBoost) mul *= m.speedBoost;
      if (m.slowPlayer) mul *= m.slowPlayer;
    }
    this.hunter.speedMul = mul;
  }
  _recalcPerkMods() {
    this.smashReach = PLAYER_RADIUS * (1 + 0.35 * this.perkStacks('overclock_swing'));
    this.comboWindowMs = COMBO_WINDOW_MS + 450 * this.perkStacks('rubber_duck_shield');
    const tc = this.perkStacks('turbo_coffee');
    this._skillEvery = Math.round(this._baseSkillEvery * Math.max(0.45, 1 - 0.18 * tc));
    if (typeof this._nextSkillAt === 'number' && this._nextSkillAt > this.now + this._skillEvery) {
      this._nextSkillAt = this.now + this._skillEvery;
    }
    this._recalcSpeedMul();
  }
  _eligiblePerks() {
    return HUNT_PERK_IDS.filter((id) => this.perkStacks(id) < HUNT_PERKS[id].maxStacks);
  }
  triggerPerkOffer() {
    const pool = this._eligiblePerks();
    if (!pool.length) return null;
    const shuffled = pool.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      const tmp = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = tmp;
    }
    const choices = shuffled.slice(0, Math.min(3, shuffled.length)).map((id) => ({
      ...HUNT_PERKS[id],
      stacks: this.perkStacks(id),
      nextStacks: this.perkStacks(id) + 1,
    }));
    this.state = 'perk_pick';
    this.hold = false;
    this.pendingPerkOffer = choices;
    const waveNum = this.endless ? this.wavesCleared : (this.levelIndex + 1);
    this.emit('perkOffer', { wave: waveNum, choices });
    return choices;
  }
  pickPerk(perkId) {
    if (this.state !== 'perk_pick') return false;
    const def = HUNT_PERKS[perkId];
    if (!def || this.perkStacks(perkId) >= def.maxStacks) return false;
    this.perks[perkId] = this.perkStacks(perkId) + 1;
    const stacks = this.perks[perkId];
    this._recalcPerkMods();
    this.pendingPerkOffer = null;
    this.state = 'playing';
    this.emit('perkPicked', { perk: def, id: perkId, stacks });
    if (this.endless && this.totalKilled >= this.totalBugs) {
      const count = this._spawnEndlessWave(this.wave + 1);
      this.emit('waveStart', { wave: this.wave, totalBugs: count });
    }
    return true;
  }

  // ------------------------------------------------------------ input
  setTarget(x, y) { if (this.state !== 'playing') return; this.hunter.tx = x; this.hunter.ty = y; }
  setHold(on) {
    const want = !!on;
    if (want && !this.hold) {
      this._pressAt = this.now;
      const dashStacks = this.perkStacks('caffeine_dash');
      if (this.state === 'playing' && dashStacks > 0 && this.now >= this._dashReadyAt) {
        this._dashUntil = this.now + DASH_DUR_MS;
        this._dashReadyAt = this.now + DASH_CD_MS;
        this.hunter.dashing = true;
        this.emit('perkProc', { perk: 'caffeine_dash', x: this.hunter.x, y: this.hunter.y, stacks: dashStacks });
      }
    }
    if (!want && this.hold) this._onRelease();
    this.hold = want;
  }

  // ------------------------------------------------------------ spawning
  _edgePos() {
    const e = Math.floor(this.rng() * 4), r = this.rng;
    if (e === 0) return [r() * (W - 100) + 50, 70];
    if (e === 1) return [W - 30, r() * (H - 110) + 80];
    if (e === 2) return [r() * (W - 100) + 50, H - 40];
    return [30, r() * (H - 110) + 80];
  }
  _spawnWave(cfg) {
    for (const [id, n] of Object.entries(cfg)) for (let i = 0; i < n; i++) { const [x, y] = this._edgePos(); this.spawnBug(id, x, y); }
  }
  _spawnEndlessWave(waveNum) {
    this.bugs = this.bugs.filter((b) => b.alive);
    this.bossTelegraphs.length = 0;
    this.wave = waveNum;
    this.level.name = `Endless · Wave ${waveNum}`;
    this.level.bugHpMul = 1 + Math.max(0, waveNum - 3) * 0.12;
    this.level.bugSpeedMul = 1 + Math.min(0.65, (waveNum - 1) * 0.05);
    this._glitch = waveNum >= 4;
    this._baseSkillEvery = Math.max(3800, 7200 - (waveNum - 1) * 280);
    this._recalcPerkMods();

    const pool = ['bug-null', 'bug-ladybug', 'bug-beetle'];
    if (waveNum >= 2) pool.push('bug-race');
    if (waveNum >= 3) pool.push('bug-toxic');
    if (waveNum >= 4) pool.push('bug-scarab', 'bug-heisen', 'bug-overflow');
    if (waveNum >= 5) pool.push('bug-robot', 'bug-heisen', 'bug-overflow');

    const isBossWave = waveNum > 0 && waveNum % 5 === 0;
    const count = isBossWave ? Math.min(14, 4 + Math.floor(waveNum * 0.8)) : Math.min(26, 4 + waveNum * 2);
    const cfg = {};
    for (let i = 0; i < count; i++) {
      const id = pool[Math.floor(this.rng() * pool.length)];
      cfg[id] = (cfg[id] || 0) + 1;
    }
    this.totalBugs += count;
    this.waveBugs = count;
    this._spawnWave(cfg);
    if (isBossWave) {
      this.spawnBossHotfix();
      return count + 1;
    }
    return count;
  }
  spawnBug(id, x, y) {
    const d = BUGS[id] || HUNT_SPECIAL_BUGS[id];
    if (!d) throw new Error('Unknown bug id: ' + id);
    const m = this.level;
    let hp = d.hp;
    if (!d.boss && (m.bugHpMul ?? 1) !== 1) hp = Math.max(1, Math.ceil(hp * m.bugHpMul));
    const maxShield = d.shield || 0;
    const b = {
      uid: this._nid++, id, maxHp: hp, hp, maxShield, shield: maxShield,
      boss: !!d.boss, special: d.special || '', color: d.color || 0x7ed957,
      baseSpeed: d.speed * (d.boss ? 1 : (m.bugSpeedMul ?? 1)), lifetimeMs: d.lifetimeMs,
      score: d.score, radius: d.radius, panic: d.panic, x, y, vx: 0, vy: 0, alive: true, visible: true,
      diesAt: d.boss ? 1e15 : (this.now + d.lifetimeMs),
      nextWanderAt: this.now + 600, burstUntil: 0, lastSmashAt: -SMASH_COOLDOWN_MS, respawnAt: 0,
      flashUntil: 0, fading: false, spawnedAt: this.now,
      blinkReadyAt: d.special === 'heisen' ? (this.now + 700) : 0,
      nextTelegraphAt: d.boss ? (this.now + 2400) : 0,
    };
    this.bugs.push(b); this.totalSpawned++;
    return b;
  }
  spawnBossHotfix(x = W / 2, y = 165) {
    const b = this.spawnBug('boss-hotfix', x, y);
    if (this.wave >= 10) {
      const extraHp = Math.floor((this.wave - 5) / 5) * 4;
      b.maxHp += extraHp;
      b.hp = b.maxHp;
    }
    this.totalBugs++;
    if (this.endless) this.waveBugs++;
    this.boss = b;
    this.bossAlertActive = true;
    this.emit('bossSpawn', {
      bug: b,
      wave: this.wave,
      hp: b.hp,
      maxHp: b.maxHp,
      shield: b.shield,
      maxShield: b.maxShield,
      name: HUNT_SPECIAL_BUGS['boss-hotfix'].name,
    });
    return b;
  }

  // ------------------------------------------------------------ bug AI
  _heisenBlink(b) {
    const def = HUNT_SPECIAL_BUGS['bug-heisen'];
    const fromX = b.x, fromY = b.y;
    const ang = this.rng() * Math.PI * 2;
    const step = def.blinkDist || 170;
    let nx = fromX + Math.cos(ang) * step;
    let ny = fromY + Math.sin(ang) * step;
    if (nx < 44) nx = 44 + (44 - nx);
    if (nx > W - 44) nx = (W - 44) - (nx - (W - 44));
    if (ny < 82) ny = 82 + (82 - ny);
    if (ny > H - 44) ny = (H - 44) - (ny - (H - 44));
    b.x = Math.max(40, Math.min(W - 40, nx));
    b.y = Math.max(80, Math.min(H - 40, ny));
    b.blinkReadyAt = this.now + (def.blinkCdMs || 1800);
    this.emit('glitch', { bug: b, from: { x: fromX, y: fromY }, to: { x: b.x, y: b.y }, heisen: true });
  }
  _bossUpdate(b, dtMs) {
    const dt = dtMs / 1000, now = this.now, hx = this.hunter.x, hy = this.hunter.y;
    const slowMul = this.isTimeSlowActive() ? 0.35 : 1;
    const speed = b.baseSpeed * slowMul;
    const dx = hx - b.x, dy = hy - b.y, dist = Math.hypot(dx, dy);
    if (dist > 260) {
      b.vx = b.vx * 0.85 + (dx / Math.max(dist, 1)) * speed * 0.15;
      b.vy = b.vy * 0.85 + (dy / Math.max(dist, 1)) * speed * 0.15;
    } else if (dist < 140) {
      b.vx = b.vx * 0.85 - (dx / Math.max(dist, 1)) * speed * 0.18;
      b.vy = b.vy * 0.85 - (dy / Math.max(dist, 1)) * speed * 0.18;
    } else if (now > b.nextWanderAt) {
      const tang = Math.atan2(dy, dx) + (this.rng() < 0.5 ? Math.PI * 0.5 : -Math.PI * 0.5);
      b.vx = Math.cos(tang) * speed * 0.75;
      b.vy = Math.sin(tang) * speed * 0.75;
      b.nextWanderAt = now + 1100;
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < 56) { b.x = 56; b.vx = Math.abs(b.vx); }
    if (b.x > W - 56) { b.x = W - 56; b.vx = -Math.abs(b.vx); }
    if (b.y < 96) { b.y = 96; b.vy = Math.abs(b.vy); }
    if (b.y > H - 56) { b.y = H - 56; b.vy = -Math.abs(b.vy); }
    b.blink = false;

    const spec = HUNT_SPECIAL_BUGS['boss-hotfix'];
    if (now >= b.nextTelegraphAt) {
      const every = spec.telegraphEveryMs * (this.isTimeSlowActive() ? 1.5 : 1);
      b.nextTelegraphAt = now + every;
      const delayMs = spec.telegraphDelayMs || 1150;
      const r = spec.telegraphRadius || 150;
      const tg = {
        uid: this._nid++,
        bossUid: b.uid,
        x: Math.max(80, Math.min(W - 80, hx)),
        y: Math.max(100, Math.min(H - 60, hy)),
        r,
        createdAt: now,
        detAt: now + delayMs,
        color: spec.color,
      };
      this.bossTelegraphs.push(tg);
      this.emit('bossTelegraph', { id: tg.uid, x: tg.x, y: tg.y, r: tg.r, delayMs, durMs: delayMs, bug: b });
    }
  }
  _updateBossTelegraphs() {
    const tgs = this.bossTelegraphs;
    if (!tgs.length) return;
    const now = this.now, h = this.hunter;
    let w = 0;
    for (let i = 0; i < tgs.length; i++) {
      const tg = tgs[i];
      if (now < tg.detAt) { tgs[w++] = tg; continue; }
      const d = Math.hypot(h.x - tg.x, h.y - tg.y);
      let hitHunter = false;
      if (d <= tg.r + PLAYER_RADIUS) {
        const shieldStacks = this.perkStacks('rubber_duck_shield');
        if (shieldStacks > 0) {
          this.emit('perkProc', { perk: 'rubber_duck_shield', x: h.x, y: h.y, stacks: shieldStacks });
        } else {
          hitHunter = true;
          const len = Math.max(1, d);
          h.vx += ((h.x - tg.x) / len) * 260;
          h.vy += ((h.y - tg.y) / len) * 260;
          if (!this.isTimeSlowActive()) this.timeLeftMs = Math.max(1000, this.timeLeftMs - 1500);
          this._activate({ id: 'hotfix_slam', name: 'OUTAGE SLOW', color: 0xff3b3b, category: 'debuff', durationMs: 1200 }, { slowPlayer: 0.65, _label: 'OUTAGE SLOW' });
        }
      }
      this.emit('bossSlam', { id: tg.uid, x: tg.x, y: tg.y, r: tg.r, hitHunter, bug: this.boss });
    }
    tgs.length = w;
  }
  _bugUpdate(b, dtMs) {
    if (b.boss) { this._bossUpdate(b, dtMs); return; }
    const dt = dtMs / 1000, now = this.now, hx = this.hunter.x, hy = this.hunter.y, rng = this.rng;
    if (now > b.diesAt) { this._hide(b); return; }
    const dx = b.x - hx, dy = b.y - hy, dist = Math.hypot(dx, dy);
    if (b.special === 'heisen' && dist < 95 && dist > this.smashReach + b.radius && now >= b.blinkReadyAt && now - b.spawnedAt >= 900 && rng() < 0.08) {
      this._heisenBlink(b);
      return;
    }
    let speed = b.baseSpeed;
    if (now < b.burstUntil) speed *= 1.6;
    if (this.isTimeSlowActive()) speed *= 0.35;
    if (dist < FLEE_RADIUS) {
      const f = 1 - dist / FLEE_RADIUS, sm = 1 + f * 0.6, len = Math.max(dist, 1);
      b.vx = b.vx * 0.78 + (dx / len) * speed * sm * 0.22;
      b.vy = b.vy * 0.78 + (dy / len) * speed * sm * 0.22;
      if (dist < PANIC_RADIUS) {
        const pc = b.panic * dt;
        if (rng() < pc) { const a = rng() * Math.PI * 2; b.vx = Math.cos(a) * speed * 1.5; b.vy = Math.sin(a) * speed * 1.5; }
        if (now > b.burstUntil && rng() < pc * 0.6) b.burstUntil = now + 400;
      }
    } else if (now > b.nextWanderAt) {
      const a = rng() * Math.PI * 2;
      b.vx = Math.cos(a) * speed * 0.55; b.vy = Math.sin(a) * speed * 0.55; b.nextWanderAt = now + WANDER_MS;
    }
    const vm = Math.hypot(b.vx, b.vy), vmax = speed * 1.9;
    if (vm > vmax) { const k = vmax / vm; b.vx *= k; b.vy *= k; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < 22) { b.x = 22; b.vx = Math.abs(b.vx); }
    if (b.x > W - 22) { b.x = W - 22; b.vx = -Math.abs(b.vx); }
    if (b.y < 70) { b.y = 70; b.vy = Math.abs(b.vy); }
    if (b.y > H - 30) { b.y = H - 30; b.vy = -Math.abs(b.vy); }
    b.blink = (b.diesAt - now) / b.lifetimeMs < 0.3; // view pulses alpha when about to hide
  }
  _hide(b) {
    if (!b.alive || !b.visible) return;
    b.visible = false;
    const dl = Math.max(0, Math.min(1, this.deadlineProgress));
    b.respawnAt = this.now + (BASE_HIDDEN_MS - (BASE_HIDDEN_MS - MIN_HIDDEN_MS) * dl);
    this.emit('bugHide', { bug: b });
  }
  _respawn(b) {
    if (!b.alive) return;
    const [x, y] = this._edgePos();
    b.x = x; b.y = y; b.vx = 0; b.vy = 0; b.diesAt = this.now + b.lifetimeMs; b.nextWanderAt = this.now + 600;
    b.lastSmashAt = -SMASH_COOLDOWN_MS; b.visible = true; b.blink = false; b.respawnAt = 0;
    this.emit('bugRespawn', { bug: b });
  }
  _applyBugDamage(b, dmg) {
    const res = this._smashRes;
    res.hit = true;
    res.killed = false;
    res.shieldHit = false;
    res.shieldBroken = false;
    let rem = dmg;
    if (b.shield > 0) {
      res.shieldHit = true;
      const absorbed = Math.min(b.shield, rem);
      b.shield -= absorbed;
      rem -= absorbed;
      if (b.shield <= 0) {
        b.shield = 0;
        res.shieldBroken = true;
        if (b.boss) this.emit('bossShieldBreak', { bug: b, x: b.x, y: b.y });
      }
    }
    if (rem > 0) b.hp -= rem;
    b.flashUntil = this.now + 60;
    if (b.hp <= 0) {
      b.hp = 0;
      b.alive = false;
      b.visible = false;
      this.totalKilled++;
      res.killed = true;
    } else if (b.special === 'heisen' && this.now >= b.blinkReadyAt) {
      this._heisenBlink(b);
    }
    return res;
  }
  _trySmash(b, dmg) {
    const res = this._smashRes;
    const cd = this.effects.espresso ? (this.effects.espresso.modifiers.rapidSmashMs || 90) : SMASH_COOLDOWN_MS;
    if (!b.alive || !b.visible || this.now - b.lastSmashAt < cd) {
      res.hit = false; res.killed = false; res.shieldHit = false; res.shieldBroken = false;
      return res;
    }
    b.lastSmashAt = this.now;
    return this._applyBugDamage(b, dmg);
  }
  _handleBugKill(b, { fromNova = false } = {}) {
    this._releaseClock();
    if (this.coach && this.coach.step === 1) this._coachStep(2);
    this.lastKill = { x: b.x, y: b.y, id: b.id };
    const prevTier = comboTier(this.combo);
    this.combo++;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;
    this.comboTimeoutMs = this.comboWindowMs;
    const mult = this.effectiveComboMult(), gain = Math.round(b.score * mult);
    this.score += gain;
    const tier = comboTier(this.combo);
    this.emit('kill', { bug: b, score: b.score, gain, combo: this.combo, mult, tier, tierUp: tier > prevTier, fromNova });
    if (this.combo >= 3) this.emit('combo', { combo: this.combo, tier, mult, x: b.x, y: b.y });

    if (b.boss) {
      if (this.boss === b) this.boss = null;
      this.bossAlertActive = !!(this.boss && this.boss.alive);
      this.bossTelegraphs.length = 0;
      if (this.endless) {
        this.timeLeftMs = Math.min(ENDLESS_CAP_MS, this.timeLeftMs + 6000);
        this.level.timeLimitMs = Math.max(this.level.timeLimitMs, this.timeLeftMs);
      }
      this.emit('bossDown', { bug: b, x: b.x, y: b.y, wave: this.wave, score: b.score });
    }

    if (!fromNova) {
      const novaStacks = this.perkStacks('debugger_nova');
      if (novaStacks > 0) {
        this._novaKillCount++;
        if (this._novaKillCount % 4 === 0) this._triggerDebuggerNova(b.x, b.y, novaStacks);
      }
    }
  }
  _triggerDebuggerNova(x, y, stacks) {
    const r = 160 + 35 * (stacks - 1);
    const dmg = stacks >= 3 ? 2 : 1;
    let hits = 0;
    const bugCount = this.bugs.length;
    for (let i = 0; i < bugCount; i++) {
      const nb = this.bugs[i];
      if (!nb.alive || !nb.visible) continue;
      if (Math.hypot(nb.x - x, nb.y - y) > r) continue;
      const res = this._applyBugDamage(nb, dmg);
      nb.flashUntil = this.now + 90;
      hits++;
      this.emit('smash', { bug: nb, killed: res.killed, dmg, fromNova: true, shieldHit: res.shieldHit, shieldBroken: res.shieldBroken });
      if (res.killed) this._handleBugKill(nb, { fromNova: true });
    }
    this.emit('perkProc', { perk: 'debugger_nova', x, y, r, dmg, hits, stacks });
  }

  // ------------------------------------------------------------ hunter
  _hunterUpdate(dtMs) {
    const h = this.hunter, dt = dtMs / 1000;
    const dashing = this.now < this._dashUntil;
    h.dashing = dashing;
    const dashMul = dashing ? DASH_SPEED_MUL : 1;
    const accel = dashing ? ACCEL * 2.2 : ACCEL;
    const dx = h.tx - h.x, dy = h.ty - h.y, dist = Math.hypot(dx, dy);
    if (dist > STOP_RADIUS) { h.vx += (dx / dist) * accel * dt; h.vy += (dy / dist) * accel * dt; } else { h.vx *= 0.82; h.vy *= 0.82; }
    const sp = Math.hypot(h.vx, h.vy), maxV = MAX_SPEED * h.speedMul * dashMul;
    if (sp > maxV) { const k = maxV / sp; h.vx *= k; h.vy *= k; }
    h.x += h.vx * dt; h.y += h.vy * dt;
    if (h.x < 30) { h.x = 30; h.vx = 0; } if (h.x > W - 30) { h.x = W - 30; h.vx = 0; }
    if (h.y < 40) { h.y = 40; h.vy = 0; } if (h.y > H - 40) { h.y = H - 40; h.vy = 0; }
    if (Math.sign(h.vx) !== 0) h.facingLeft = h.vx < 0;
    h.speed = Math.hypot(h.vx, h.vy);
    h.pose = this.now < h.smashUntil ? 'smash' : (h.speed > MOVE_THRESHOLD ? 'run' : 'idle');
  }
  teleportTo(x, y) { const h = this.hunter; h.x = x; h.y = y; h.vx = 0; h.vy = 0; h.tx = x; h.ty = y; this.emit('teleport', { x, y }); }

  // ------------------------------------------------------------ skills & desk power-ups
  _rollSkill() {
    const bag = [];
    for (const id of SKILL_IDS) for (let i = 0; i < (SKILLS[id].spawnWeight ?? 1); i++) bag.push(id);
    if (this.endless) {
      for (const id of HUNT_DESK_POWERUP_IDS) {
        const w = HUNT_DESK_POWERUPS[id].spawnWeight ?? 1;
        for (let i = 0; i < w; i++) bag.push(id);
      }
    }
    return bag[Math.floor(this.rng() * bag.length)];
  }
  spawnPickup(id, x, y) {
    const def = SKILLS[id] || HUNT_DESK_POWERUPS[id];
    if (!def) throw new Error('Unknown skill id: ' + id);
    const p = {
      uid: this._nid++, id, def, isPowerup: !!HUNT_DESK_POWERUPS[id],
      x, y, radius: PICKUP_RADIUS, alive: true, diesAt: this.now + PICKUP_LIFE_MS,
    };
    this.pickups.push(p); this.emit('pickupSpawn', { pickup: p }); return p;
  }
  spawnPowerup(id, x, y) { return this.spawnPickup(id, x, y); }
  spawnPickupRandom() {
    const m = 80;
    return this.spawnPickup(this._rollSkill(), m + this.rng() * (W - m * 2), m + 60 + this.rng() * (H - m * 2 - 60));
  }
  _collect(p) {
    p.alive = false;
    const e = p.def.effect, h = this.hunter;
    const shieldStacks = this.perkStacks('rubber_duck_shield');
    if (p.def.category === 'debuff' && shieldStacks > 0) {
      this.emit('pickup', { pickup: p, def: p.def, blocked: true });
      const shieldDef = { ...p.def, durationMs: DUCK_SHIELD_MS, color: HUNT_PERKS.rubber_duck_shield.color };
      this._activate(shieldDef, { speedBoost: DUCK_SHIELD_SPEED, _label: 'DUCK SHIELD' });
      this.emit('perkProc', { perk: 'rubber_duck_shield', x: h.x, y: h.y, stacks: shieldStacks });
      return;
    }
    this.emit('pickup', { pickup: p, def: p.def, blocked: false });
    if (e.rapidSmashMs) {
      this._activate(p.def, { rapidSmashMs: e.rapidSmashMs, speedBoost: e.speedBoost || 1.25, _label: 'ESPRESSO' });
      return;
    }
    if (e.turretMs) {
      const turret = {
        uid: this._nid++,
        x: h.x,
        y: h.y,
        createdAt: this.now,
        endsAt: this.now + e.turretMs,
        nextFireAt: this.now + 200,
        fireEveryMs: e.fireEveryMs || 650,
        range: e.range || 460,
        aimAngle: 0,
        targetUid: 0,
        alive: true,
      };
      this.turrets.push(turret);
      this._activate(p.def, { turret: true, _label: 'DUCK TURRET' });
      this.emit('turretSpawn', { turret, x: turret.x, y: turret.y, durationMs: e.turretMs });
      return;
    }
    if (e.firewallRadius) {
      let clearedDebuffs = 0;
      for (const id in this.effects) {
        if (this.effects[id].def?.category === 'debuff') {
          this._deactivate(id);
          clearedDebuffs++;
        }
      }
      const r = e.firewallRadius;
      const dmg = e.firewallDmg || 2;
      let hits = 0;
      const bugCount = this.bugs.length;
      for (let i = 0; i < bugCount; i++) {
        const b = this.bugs[i];
        if (!b.alive || !b.visible) continue;
        if (Math.hypot(b.x - h.x, b.y - h.y) > r + b.radius) continue;
        const res = this._applyBugDamage(b, dmg);
        hits++;
        this.emit('smash', { bug: b, killed: res.killed, dmg, fromFirewall: true, shieldHit: res.shieldHit, shieldBroken: res.shieldBroken });
        if (res.killed) this._handleBugKill(b, { fromNova: false });
      }
      this.emit('firewallPulse', { x: h.x, y: h.y, r, dmg, hits, clearedDebuffs });
      return;
    }
    if (e.bugSlowMul) {
      const dur = p.def.durationMs || 4500;
      this.timeSlowUntil = Math.max(this.timeSlowUntil, this.now + dur);
      this._activate(p.def, { bugSlowMul: e.bugSlowMul, freezeDeadline: !!e.freezeDeadline, _label: 'GIT REVERT' });
      this.emit('gitRevert', { x: h.x, y: h.y, durationMs: dur, bugSlowMul: e.bugSlowMul });
      return;
    }
    if (e.teleportToBug) { const t = this._nearestBug(); if (t) this.teleportTo(t.x, t.y); }
    if (e.respawnAllBugs) for (const b of this.bugs) if (b.alive && !b.visible) this._respawn(b);
    if (e.speedBoost) { this._activate(p.def, { speedBoost: e.speedBoost }); }
    if (e.oneShotSmash) this._activate(p.def, { oneShotSmash: true });
    if (e.random) {
      const pick = e.random[Math.floor(this.rng() * e.random.length)];
      const [kind, vs] = pick.split(':'); const v = parseFloat(vs);
      if (kind === 'slowPlayer') { this._activate(p.def, { slowPlayer: v, _label: 'SLOWED' }); }
      else if (kind === 'extraBugOnHit') { this._activate(p.def, { extraBugOnHit: v, _label: 'BUGS PER HIT' }); this._extraBugOnHit += v; }
    }
  }
  _updateTurrets() {
    const list = this.turrets;
    if (!list.length) return;
    const now = this.now;
    let w = 0;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (!t.alive || now >= t.endsAt) {
        t.alive = false;
        this.emit('turretEnd', { turret: t, x: t.x, y: t.y });
        continue;
      }
      list[w++] = t;
      if (now < t.nextFireAt) continue;
      let best = null, bd = t.range;
      const bLen = this.bugs.length;
      for (let j = 0; j < bLen; j++) {
        const b = this.bugs[j];
        if (!b.alive || !b.visible) continue;
        const d = Math.hypot(b.x - t.x, b.y - t.y);
        if (d <= bd) { bd = d; best = b; }
      }
      if (!best) continue;
      t.nextFireAt = now + t.fireEveryMs;
      t.aimAngle = Math.atan2(best.y - t.y, best.x - t.x);
      t.targetUid = best.uid;
      const res = this._applyBugDamage(best, 1);
      this.emit('turretZap', {
        turret: t, bug: best,
        fromX: t.x, fromY: t.y, toX: best.x, toY: best.y,
        dmg: 1, killed: res.killed, shieldHit: res.shieldHit, shieldBroken: res.shieldBroken,
      });
      this.emit('smash', { bug: best, killed: res.killed, dmg: 1, fromTurret: true, shieldHit: res.shieldHit, shieldBroken: res.shieldBroken });
      if (res.killed) this._handleBugKill(best, { fromNova: false });
    }
    list.length = w;
  }
  _activate(def, mods) {
    if (this.effects[def.id]) this._deactivate(def.id, true);
    this.effects[def.id] = { def, modifiers: mods, startedAt: this.now, endsAt: this.now + def.durationMs };
    this._recalcSpeedMul();
  }
  _deactivate(id, silent) {
    const a = this.effects[id]; if (!a) return;
    const m = a.modifiers;
    if (m.extraBugOnHit) this._extraBugOnHit -= m.extraBugOnHit;
    if (id === 'git_revert') this.timeSlowUntil = Math.min(this.timeSlowUntil, this.now);
    delete this.effects[id];
    this._recalcSpeedMul();
    if (!silent) this.emit('skillEnd', { id });
  }
  isActive(id) { return !!this.effects[id]; }
  _nearestBug() {
    let best = null, bd = Infinity;
    for (const b of this.bugs) { if (!b.alive || !b.visible) continue; const d = Math.hypot(b.x - this.hunter.x, b.y - this.hunter.y); if (d < bd) { bd = d; best = b; } }
    return best;
  }

  // ------------------------------------------------------------ gimmick
  _glitchRelocateOne() {
    const alive = this.bugs.filter((b) => b.alive && b.visible);
    if (!alive.length) return;
    const b = alive[Math.floor(this.rng() * alive.length)], m = 60;
    const from = { x: b.x, y: b.y }, to = { x: m + this.rng() * (W - m * 2), y: m + this.rng() * (H - m * 2) };
    b.x = to.x; b.y = to.y;
    this.emit('glitch', { bug: b, from, to });
  }

  // ------------------------------------------------------------ coach
  _startCoach() {
    const t = this.touch;
    this.coach = {
      step: 0, t: 0, moved: 0, nudgeUntil: 0,
      lines: [
        t ? 'Drag your finger — you follow it like a PM follows deadlines.' : 'Move the mouse — you follow it like a PM follows deadlines.',
        t ? 'HOLD your finger on a bug to smash it.\nOne tap is a code review, not a fix.' : 'HOLD the click on a bug to smash it.\nOne click is a code review, not a fix.',
        'Glowing things are AI tools. Results may vary.',
      ],
      nudge: t ? 'Keep your finger DOWN — hold it on the bug!' : 'Keep the button DOWN — hold it on the bug!',
    };
    this.clockHeld = true;
    this._coachStep(0);
  }
  _coachStep(i) {
    const co = this.coach; if (!co) return;
    co.step = i; co.t = 0;
    if (i >= co.lines.length) { this._endCoach(); return; }
    this.emit('coach', { step: i, total: co.lines.length, line: co.lines[i] });
  }
  _endCoach() {
    if (!this.coach) return;
    this.coach = null;
    if (this.flags) this.flags.set('coachCampaign', true);
    this.emit('coachEnd', {});
  }
  _releaseClock() { if (!this.clockHeld) return; this.clockHeld = false; this.emit('clockRelease', {}); }
  _onRelease() {
    const co = this.coach;
    if (!co || co.step !== 1 || this.state !== 'playing') return;
    if (this.now - this._pressAt < 220) { co.nudgeUntil = this.now + 1600; this.emit('coachNudge', { line: co.nudge }); }
  }
  /** Text the coach pill should show right now (nudge overrides the step line for 1.6 s). */
  coachLine() { const c = this.coach; if (!c) return ''; return (c.step === 1 && this.now < c.nudgeUntil) ? c.nudge : c.lines[c.step]; }

  // ------------------------------------------------------------ main step
  update(dtMs) {
    if (this.state !== 'playing') return;
    dtMs = Math.min(dtMs, 100); // tab-switch safety
    this.now += dtMs;
    const now = this.now, h = this.hunter;

    if (this.coach) {
      const co = this.coach;
      if (this._hasLastPos) co.moved += Math.hypot(h.x - this._lx, h.y - this._ly);
      this._hasLastPos = true; this._lx = h.x; this._ly = h.y;
      co.t += dtMs;
      if (co.step === 0) { if (co.moved > 160 || co.t > 4000) this._coachStep(1); }
      else if (co.step === 2 && co.t > 5000) this._coachStep(3);
    }
    if (this.clockHeld) { this._heldMs += dtMs; if (this._heldMs >= CLOCK_HOLD_MAX_MS) this._releaseClock(); }

    // timers
    if (now >= this._nextSkillAt) { this._nextSkillAt = now + this._skillEvery; this.spawnPickupRandom(); }
    if (this._glitch && now >= this._nextGlitchAt) { this._nextGlitchAt = now + 12000; this._glitchRelocateOne(); }

    this._hunterUpdate(dtMs);
    for (const b of this.bugs) {
      if (!b.alive) continue;
      if (b.visible) this._bugUpdate(b, dtMs); else if (b.respawnAt && now >= b.respawnAt) this._respawn(b);
    }
    this._updateBossTelegraphs();
    this._updateTurrets();
    // pickups: lifetime + turbo_coffee magnet pull + collection, then effect expiry
    const tcStacks = this.perkStacks('turbo_coffee');
    const magnetR = tcStacks > 0 ? (PICKUP_RADIUS + PLAYER_RADIUS + 65 * tcStacks) : 0;
    const dtSec = dtMs / 1000;
    for (const p of this.pickups) {
      if (!p.alive) continue;
      if (now > p.diesAt) { p.alive = false; this.emit('pickupExpire', { pickup: p }); continue; }
      const dx = h.x - p.x, dy = h.y - p.y, dist = Math.hypot(dx, dy);
      if (magnetR > 0 && dist > 1 && dist < magnetR && dist >= p.radius + PLAYER_RADIUS) {
        const pull = Math.min(dist, MAGNET_PULL_SPEED * dtSec);
        p.x += (dx / dist) * pull;
        p.y += (dy / dist) * pull;
      }
      if (Math.hypot(p.x - h.x, p.y - h.y) < p.radius + PLAYER_RADIUS) this._collect(p);
    }
    if (this.pickups.length > 24) {
      let w = 0;
      for (let i = 0; i < this.pickups.length; i++) {
        if (this.pickups[i].alive) this.pickups[w++] = this.pickups[i];
      }
      this.pickups.length = w;
    }
    for (const id in this.effects) if (now > this.effects[id].endsAt) this._deactivate(id);

    // combo timeout
    if (this.combo > 0) { this.comboTimeoutMs -= dtMs; if (this.comboTimeoutMs <= 0) { this.combo = 0; this.comboTimeoutMs = 0; this.emit('comboEnd', {}); } }

    // hold-to-smash
    if (this.hold) {
      const ocStacks = this.perkStacks('overclock_swing');
      const dmg = this.isActive('opus') ? 999 : (1 + ocStacks);
      const reach = this.smashReach;
      const bugCount = this.bugs.length;
      for (let bi = 0; bi < bugCount; bi++) {
        const b = this.bugs[bi];
        if (!b.alive || !b.visible) continue;
        if (Math.hypot(b.x - h.x, b.y - h.y) >= reach + b.radius) continue;
        const res = this._trySmash(b, dmg);
        if (!res.hit) continue;
        h.smashUntil = now + SMASH_POSE_MS;
        this.emit('smash', { bug: b, killed: res.killed, dmg, fromNova: false, shieldHit: res.shieldHit, shieldBroken: res.shieldBroken });
        if (res.killed) this._handleBugKill(b, { fromNova: false });
        const extra = this._extraBugOnHit;
        if (extra > 0) {
          for (let i = 0; i < extra; i++) {
            const nb = this.spawnBug(EXTRA_BUG_TYPES[Math.floor(this.rng() * EXTRA_BUG_TYPES.length)], b.x + (this.rng() - 0.5) * 60, b.y + (this.rng() - 0.5) * 60);
            this.totalBugs++;
            if (this.endless) this.waveBugs++;
            this.emit('extraBug', { bug: nb });
          }
        }
      }
    }

    // deadline (paused during coach hold OR active git_revert time-slow)
    if (!this.clockHeld && !this.isTimeSlowActive()) this.timeLeftMs -= dtMs;
    this.deadlineProgress = 1 - Math.max(0, this.timeLeftMs / this.level.timeLimitMs);
    const sec = Math.ceil(this.timeLeftMs / 1000);
    if (sec !== this._lastSecond) {
      if ((sec === 15 || sec === 10 || sec === 5) && !this._warned.has(sec)) { this._warned.add(sec); this.emit('warn', { sec }); }
      else if (sec > 0 && sec <= 10) this.emit('tick', { sec });
      this._lastSecond = sec;
    }
    if (this.timeLeftMs <= 0) {
      this.timeLeftMs = 0;
      if (this.totalKilled >= this.totalBugs) {
        if (this.endless) this._onEndlessWaveCleared(); else this._win();
      } else this._lose();
    }
    if (this.state === 'playing' && this.totalKilled >= this.totalBugs) {
      if (this.endless) this._onEndlessWaveCleared(); else this._win();
    }
  }

  counts() {
    let visible = 0, hidden = 0;
    for (const b of this.bugs) { if (!b.alive) continue; if (b.visible) visible++; else hidden++; }
    return { visible, hidden, alive: visible + hidden, killed: this.totalKilled, remaining: this.totalBugs - this.totalKilled };
  }

  _onEndlessWaveCleared() {
    if (this.state !== 'playing') return;
    const clearedWave = this.wave;
    this.wavesCleared++;
    const waveBonus = 150 * clearedWave;
    this.score += waveBonus;
    const timeAdd = ENDLESS_WAVE_ADD_MS + 5000 * this.perkStacks('rubber_duck_shield');
    this.timeLeftMs = Math.min(ENDLESS_CAP_MS, this.timeLeftMs + timeAdd);
    this.level.timeLimitMs = Math.max(this.level.timeLimitMs, this.timeLeftMs);
    this._warned.clear();
    this._lastSecond = Math.ceil(this.timeLeftMs / 1000);
    this.emit('waveClear', { wave: clearedWave, wavesCleared: this.wavesCleared, waveBonus, timeAdd });

    if (this.wavesCleared % 3 === 0 && this._eligiblePerks().length > 0) {
      this.triggerPerkOffer();
      return;
    }
    const count = this._spawnEndlessWave(clearedWave + 1);
    this.emit('waveStart', { wave: this.wave, totalBugs: count, waveBonus, timeAdd });
  }

  _win() {
    if (this.state !== 'playing') return;
    this.state = 'won';
    if (this.coach) this._endCoach();
    const timeBonus = Math.round(this.timeLeftMs / 100);
    const base = this.score; this.score += timeBonus;
    const stars = starsFor(this.timeLeftMs, this.level.timeLimitMs);
    const cat = pickWinCategory(this.timeLeftMs, this.level.timeLimitMs);
    this.talk = TALK.win[cat] || [];
    const hasNext = this.levelIndex + 1 < TOTAL_LEVELS;
    this.result = {
      won: true, stars, timeBonus, baseScore: base, score: this.score, timeLeftMs: this.timeLeftMs, hasNext,
      bestCombo: this.bestCombo, endless: false,
      title: hasNext ? 'BUGS FIXED!' : 'ALL DEADLINES MET!',
      subtitle: hasNext ? 'DEPLOY SUCCESSFUL. NEXT TICKET READY.' : 'YOU CONQUERED THE BACKLOG.', talk: this.talk,
    };
    this.emit('win', this.result);
  }
  _lose() {
    if (this.state !== 'playing') return;
    this.state = 'lost';
    const c = this.counts();
    this.failMessage = FAIL_MESSAGES[Math.floor(this.rng() * FAIL_MESSAGES.length)];
    this.talk = TALK.lose[pickLoseCategory(c.killed, Math.max(1, this.totalBugs))] || [];
    this.result = {
      won: false, score: this.score, unfixed: c.alive, hiding: c.hidden, failMessage: this.failMessage, talk: this.talk,
      bestCombo: this.bestCombo, endless: this.endless, wave: this.wave, wavesCleared: this.wavesCleared, totalKilled: this.totalKilled,
    };
    this.emit('lose', this.result);
  }
}
