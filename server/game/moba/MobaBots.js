// server/game/moba/MobaBots.js — champion bots for Team Mode.
//
// Bots READ the room's simulation records (champs / units / structs) but act
// ONLY through the room's intent handlers — _doOrder / _doCast / _doBuy /
// _doRecall — so they obey exactly the same range, mana, cooldown, stun,
// root and shop rules as humans.
//
// Brain loop (every ~0.3 s per bot):
//   dead / in fountain → shop (build order) · wait to heal
//   recalling          → wait (or bail out when an enemy shows up)
//   tower shooting me  → step out (unless committed to a dive)
//   low HP             → run home with escape skills, recall when safe
//   rich + quiet lane  → recall to shop
//   good fight nearby  → engage (focus the best enemy champion, use skills)
//   team objective     → defend a structure · take a river epic · group-push late
//   role default       → laners hold behind their wave, last-hit, push, siege
//                        towers with minions · jungler clears camps + ganks ·
//                        support follows the bot-lane carry and heals.
// Team plans (per team, every second) pick defend / epic / group-push targets.
//
// v2 ("Walls & New Hires"): movement goes through the room's orders, which
// follow cached findPath routes around walls (TeamRoom → Mover). Bots use the
// new skill shapes: persistent zones, projectile fans (no minion-block check —
// one phone gets through), knockbacks (prefer the ones that pin the target
// against a WALL for the wall-stun; else peel / finish), dashes that a wall
// would cut short are skipped, and the pet ult (at:'pet') fires when an enemy
// champion stands next to the pet.
//
// v4 ("Bushes"): bots obey the same vision as humans — every enemy they sense, count,
// snipe, gank or avoid goes through room.canSee(team, e), so an enemy hiding in a bush
// is invisible to bot decisions too (no wallhack bots).
import {
  TOWER, ULT_UNLOCK_LEVEL, WARD, EPICS, BACKDOOR_RADIUS, ATK_PROJ_SPEED, MINIONS,
  damageAfterArmor, scaledAmount, parseObjectivesState, parseDraftJson, roleTagToLane,
} from '../../../shared/moba/rules.js';
import { FOUNTAIN, CHAMP_RADIUS, EPIC_SPOTS, clampToMap, nearestLane } from '../../../shared/moba/map.js';
import { clipMove, segmentClear, nearestFree } from '../../../shared/moba/nav.js';
import { ITEMS, buyBlocker, ownedActiveItem, recipePlan } from '../../../shared/moba/items.js';
import { SPELLS } from '../../../shared/moba/spells.js';
import { classifySkill } from './SkillEngine.js';
import { b2Casts, cvWalk } from './BotsB2.js';
import { resolveSkill } from '../../../shared/moba/champions.js';
import { BOT_LEVEL_META, BOT_SKILL_MMR, normalizeBotLevel, botSkillFor } from '../../../shared/moba/botLevels.js';
import { lanePath, dist, otherTeam, LANE_IDS } from './geo.js';
import { BOT_TEAM_LINES, BOT_TEAM_REPLIES } from './lines.js';
import { VOTE_BOT_KILL_GAP } from './tuning.js';

const ROLE_LANE = { top: 'top', jungle: 'mid', mid: 'mid', bot: 'bot', support: 'bot' };
const SLOTS = ['q', 'w', 'e', 'r'];

// ── Bot tunables (server-only) ──
const THINK_MS = [240, 360];          // per-bot decision cadence
const PLAN_EVERY_MS = 1000;           // team plans
const RETREAT_HP = 0.2;               // run home below this HP fraction (EP-05: was 0.3 — fights ended before anyone died)
const RETREAT_HP_OUTNUMBERED = 0.42;  // … or below this when the local fight is lost (was 0.5)
const FIGHT_MIN_HP = 0.32;            // don't start fights below this (was 0.4)
const DANGER_RATIO = 1.6;             // enemy power nearby > ours × this → back off to a tower
const TOWER_POWER = 18;               // an allied tower counts like a mid-game champion
const RECALL_GOLD_MIN = 850;          // recall to shop once this rich (and the next item is affordable)
const BASE_HEAL_TO = 0.9;             // wait in the fountain until this HP fraction
const GROUP_AFTER_MS = 10 * 60000;    // late game: the whole team groups and pushes one lane after 10:00
const GROUP_AFTER_TOWERS = 3;         // … or once this many enemy towers are down (was 4)
const EPIC_MIN_ALLIES = 3;
const HERALD_MIN_ALLIES = 2;
const DEADLINE_MIN_AVG_LEVEL = 6;
const HERALD_MIN_AVG_LEVEL = 5;
const GOLDEN_MIN_AVG_LEVEL = 3;
const EPIC_GIVE_UP_MS = 60000;
const EPIC_STAGE_BEFORE_MS = 15000;
const JUNGLE_CIRCUIT = ['tj_small', 'tj_big', 'tj_medium', 'bj_medium', 'bj_big', 'bj_small'];

// Per-tier capability defaults (used when BOT_LEVEL_META omits extended AI flags).
const BOT_CAP_FALLBACK = {
  beginner: { useJungle: false, useWards: false, wardIntervalMs: 0,     dodgeSkillshots: false, dodgeProb: 0,    dodgeHoldMs: 0,   dodgeCdMs: 0 },
  basic:    { useJungle: false, useWards: false, wardIntervalMs: 0,     dodgeSkillshots: false, dodgeProb: 0,    dodgeHoldMs: 0,   dodgeCdMs: 0 },
  standard: { useJungle: true,  useWards: true,  wardIntervalMs: 15000, dodgeSkillshots: false, dodgeProb: 0,    dodgeHoldMs: 0,   dodgeCdMs: 0 },
  advanced: { useJungle: true,  useWards: true,  wardIntervalMs: 8000,  dodgeSkillshots: true,  dodgeProb: 0.62, dodgeHoldMs: 240, dodgeCdMs: 1400 },
  expert:   { useJungle: true,  useWards: true,  wardIntervalMs: 4000,  dodgeSkillshots: true,  dodgeProb: 0.90, dodgeHoldMs: 300, dodgeCdMs: 900 },
};

// Verified tactical CCTV ward spots grounded in BUSHES and EPIC_SPOTS.
export const WARD_SPOTS = [
  { id: 'river_top_b',   x: 2524, y: 2620, bush: 'b5',  tag: 'river',      side: 'both' },
  { id: 'river_top_r',   x: 2423, y: 2483, bush: 'b25', tag: 'river',      side: 'both' },
  { id: 'river_bot_b',   x: 3577, y: 3517, bush: 'b8',  tag: 'river',      side: 'both' },
  { id: 'river_bot_r',   x: 3476, y: 3380, bush: 'b22', tag: 'river',      side: 'both' },
  { id: 'pit_upper',     x: 1995, y: 1645, bush: '',    tag: 'epic_upper', side: 'both' },
  { id: 'pit_lower',     x: 4005, y: 4355, bush: '',    tag: 'epic_lower', side: 'both' },
  { id: 'approach_up_b', x: 1842, y: 2525, bush: 'b4',  tag: 'epic_upper', side: 'blue' },
  { id: 'approach_up_r', x: 2435, y: 1683, bush: 'b27', tag: 'epic_upper', side: 'red'  },
  { id: 'approach_lo_b', x: 3565, y: 4317, bush: 'b10', tag: 'epic_lower', side: 'blue' },
  { id: 'approach_lo_r', x: 4158, y: 3475, bush: 'b21', tag: 'epic_lower', side: 'red'  },
  { id: 'jg_blue_top',   x: 1813, y: 3201, bush: 'b7',  tag: 'jungle',     side: 'blue' },
  { id: 'jg_blue_mid',   x: 2718, y: 4265, bush: 'b9',  tag: 'jungle',     side: 'blue' },
  { id: 'jg_blue_tri',   x: 4406, y: 4999, bush: 'b14', tag: 'jungle',     side: 'blue' },
  { id: 'jg_red_bot',    x: 4188, y: 2799, bush: 'b24', tag: 'jungle',     side: 'red'  },
  { id: 'jg_red_mid',    x: 3283, y: 1736, bush: 'b26', tag: 'jungle',     side: 'red'  },
  { id: 'jg_red_tri',    x: 1594, y: 1002, bush: 'b31', tag: 'jungle',     side: 'red'  },
];
// Early-game pacing is tuned from bots-only simulations; see docs/01_GAME_RULES_AND_MECHANICS.md
// for current match targets.
const GANK_EVERY_MS = [12000, 20000];
const FIRST_GANK_MS = [40000, 60000]; // first jungle gank right after the first camp (was 2:30–3:30)
const GANK_MIN_LEVEL = 1;             // (was 3)
const GANK_MIN_SCORE = 0.05;          // gank target score threshold (was 0.35: only hurt laners)
const DIVE_MIN_LEVEL = 3;             // EP-05 r2: from here a healthy bot dives a LONE low-HP champion under its tower
const DIVE_FOE_HP = 0.35;             // … at or below this HP fraction (killable, no ally of theirs within DIVE_ALONE_R)
const DIVE_ALONE_R = 900;
const SIEGE_HELP_RANGE = 3000;        // EP-05: a jungler with no camp up helps siege a tanked tower this close
const SIEGE_FIRST_MS = 2 * 60000;     // EP-05: from here a jungler drops its camps to join a tanked siege within SIEGE_ROAM_RANGE
const SIEGE_ROAM_RANGE = 5000;
const PUSH_THROUGH_MS = 3.5 * 60000;    // EP-05: from here a laner keeps shoving its wave through any contest it isn't losing (stalemate breaker)
const DEFEND_RANGE_EARLY = 2200;      // EP-05: before the group phase only bots this close answer a defend call (was 3400 always)
const PROVOKED_MS = 4000;             // a human who hit this bot this recently is fair game
const BOT_CHAT_GAP_MS = [2800, 5200];
const IDLE_CHAT_EVERY_MS = [45000, 90000];
// v3 summoner spells
// Bot skill (adaptive 5-tier ladder from shared/moba/botLevels.js):
// Re-export BOT_SKILL, BOT_SKILL_MMR, and botSkillFor so existing imports stay intact.
export const BOT_SKILL = BOT_LEVEL_META;
export { BOT_SKILL_MMR, botSkillFor };

const SPELL_FLASH_ESCAPE_HP = 0.22;   // Flash home when chased this low
const SPELL_GHOST_ESCAPE_HP = 0.45;
const SPELL_HEAL_HP = 0.28;           // Coffee Break self below this (in danger) …
const SPELL_HEAL_ALLY_HP = 0.2;       // … or for an ally this low in a fight
const SPELL_BARRIER_HP = 0.32;        // Ctrl+Z when bursted below this
const SPELL_IGNITE_FOE_HP = 0.45;     // Escalate a killable champion below this
const SMITE_STEAL_RANGE = 2600;       // smite holders walk this far to contest an epic the enemy is taking
const SMITE_HOLD_BEFORE_MS = 25000;   // hold Smite off normal camps when an epic spawns within 25s
const BASE_DEFEND_RECALL_DIST = 2600; // recall home instead of walking across the map during Core/Inhib emergency

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
const hpPct = (c) => c.hp / Math.max(1, c.maxHp);

export class MobaBots {
  constructor(room) {
    this.room = room;
    this.brains = new Map(); // sid -> brain
    this.plans = { blue: this._newPlan(), red: this._newPlan() };
    this._planAt = 0;
    this._chatAt = 0;
    this._idleChatAt = Date.now() + rand(...IDLE_CHAT_EVERY_MS);
    this._laneTowers = this._precomputeLaneTowers();
    this._humanDeaths = new Map(); // EP-05: human sid -> recent death times (mercy rule)
    this.setSkill('advanced');
  }

  /** Bot skill level for this match ('beginner'..'expert', legacy aliases supported); set before the brains are added. */
  setSkill(level) {
    this.skillLevel = normalizeBotLevel(level, 'advanced');
    const fb = BOT_CAP_FALLBACK[this.skillLevel] || BOT_CAP_FALLBACK.standard;
    this.k = { ...fb, ...BOT_SKILL[this.skillLevel] };
  }

  _newPlan() { return { epic: null, epicSince: 0, epicCooldownUntil: 0, epicContest: false, defend: null, defendUrgent: false, group: null, groupUntil: 0, pingCdUntil: 0 }; }

  get count() { return this.brains.size; }
  isBot(sid) { return this.brains.has(sid); }

  /** Register a bot brain for an existing champion record. */
  add(sid, role, { silent = false } = {}) {
    const ch = this.room.champs.get(sid);
    const skills = {}; // legacy snapshot of the default-stance specs; live decisions use this._sk(b, slot) (stance-aware)
    for (const slot of SLOTS) {
      const spec = ch ? resolveSkill(ch.def, slot, '') : null;
      skills[slot] = spec ? { spec, cls: classifySkill(spec) } : null;
    }
    const b = {
      sid, role, lane: ROLE_LANE[role] || 'mid', silent,
      skill: rand(...this.k.aim),     // reaction + aim quality
      aggro: rand(...this.k.aggro),   // appetite for trades (EP-05: was 0.35–0.75)
      side: Math.random() < 0.5 ? -1 : 1,
      thinkMs: rand(...this.k.think),
      nextThinkAt: Date.now() + rand(100, 600),
      skills, lastHp: ch ? ch.hp : 0, hurtAt: 0,
      gankId: '', gankUntil: 0, nextGankAt: Date.now() + rand(...FIRST_GANK_MS),
      campId: '', campCircuitIdx: 0, diveUntil: 0, lastStopAt: 0, recallChatAt: 0,
      nextWardCheckAt: 0, dodgeUntil: 0, dodgeCdUntil: 0, nextDodgeCheckAt: 0,
      seenProjs: new WeakSet(),
    };
    this.brains.set(sid, b);
    return b;
  }

  /**
   * Respect human role tags from draftJson and ensure every team has a dedicated jungler
   * on standard / advanced / expert tiers without stealing a human's declared role.
   */
  ensureTeamJunglers() {
    const room = this.room;
    const draft = parseDraftJson(room.state?.draftJson);
    const draftRoles = draft.roles || {};
    // Apply declared human role tags first so bots never collide with them.
    for (const ch of room.champs.values()) {
      if (ch.isBot) continue;
      const declared = roleTagToLane(draftRoles[ch.id]);
      if (declared) ch.role = declared;
    }
    for (const team of ['blue', 'red']) {
      const teamChamps = [...room.champs.values()].filter((c) => c.team === team);
      const teamBots = [];
      for (const ch of teamChamps) {
        const b = this.brains.get(ch.id);
        if (b) teamBots.push({ b, ch });
      }
      if (!teamBots.length) continue;

      // Reassign any bot whose role collides with a human's declared role to an open role.
      const humanRoles = new Set(teamChamps.filter((c) => !c.isBot && c.role).map((c) => c.role));
      const allRoles = ['top', 'jungle', 'mid', 'bot', 'support'];
      const taken = new Set(humanRoles);
      for (const { b, ch } of teamBots) {
        if (taken.has(b.role)) {
          const open = allRoles.find((r) => !taken.has(r) && (r !== 'jungle' || this.k.useJungle));
          if (open) {
            ch.role = open;
            b.role = open;
            b.lane = ROLE_LANE[open] || 'mid';
          }
        }
        taken.add(b.role);
      }

      if (!this.k.useJungle) continue;
      const anyJungler = teamChamps.some((c) => c.role === 'jungle');
      if (anyJungler) continue;

      // Pick the best bot candidate to become this team's jungler.
      const roleCounts = {};
      for (const c of teamChamps) roleCounts[c.role] = (roleCounts[c.role] || 0) + 1;
      const scoreCand = ({ b, ch }) => {
        let s = 0;
        if (ch.def?.lane === 'jungle') s += 40;
        if (ch.def?.role === 'Assassin' || ch.def?.role === 'Fighter' || ch.def?.role === 'Bruiser') s += 15;
        if ((roleCounts[b.role] || 0) > 1) s += 20;
        if (b.role === 'mid' && teamBots.length < 4 && (roleCounts.mid || 0) <= 1) s -= 25;
        return s;
      };
      teamBots.sort((a, c) => scoreCand(c) - scoreCand(a));
      const pickBot = teamBots[0];
      if (pickBot) {
        pickBot.ch.role = 'jungle';
        pickBot.b.role = 'jungle';
        pickBot.b.lane = 'mid';
        pickBot.b.campCircuitIdx = 0;
      }
    }
  }

  /** A human left mid-match (or asked for autopilot): a brain takes over their champion. */
  adopt(sid, role, opts = {}) {
    if (this.brains.has(sid)) return;
    this.add(sid, role || 'mid', opts);
    if (opts.silent) return;
    const ch = this.room.champs.get(sid);
    const mate = this._randomBot((x) => x.sid !== sid && this.room.champs.get(x.sid)?.team === ch?.team);
    if (mate && ch) this._say(mate.sid, fill(pick(BOT_TEAM_LINES.takeover), { b: ch.name }), 0.9);
  }

  remove(sid) { this.brains.delete(sid); }

  // ───────────────────────── per tick ─────────────────────────
  /** `rev` alternates per tick (see TeamRoom._tick) so neither team always thinks first. */
  tick(now, rev = false) {
    const room = this.room;
    if (this.paused) return; // debug `freeze` (BUG_SMASH_DEBUG only)
    if (now >= this._planAt) {
      this._planAt = now + PLAN_EVERY_MS;
      this._plan(rev ? 'red' : 'blue', now);
      this._plan(rev ? 'blue' : 'red', now);
    }
    const brains = [...this.brains.values()];
    if (rev) brains.reverse();
    for (const b of brains) {
      const ch = room.champs.get(b.sid);
      if (!ch) { this.brains.delete(b.sid); continue; }
      if (ch.hp < b.lastHp - 1) b.hurtAt = now;
      b.lastHp = ch.hp;
      if (this.k.dodgeSkillshots && !ch.dead) this._checkDodge(b, ch, now);
      if (now < b.nextThinkAt) continue;
      b.nextThinkAt = now + b.thinkMs * rand(0.85, 1.2);
      this._think(b, ch, now);
      if (room.state.phase !== 'playing') return;
    }
    if (now >= this._idleChatAt) {
      this._idleChatAt = now + rand(...IDLE_CHAT_EVERY_MS);
      const b = this._randomBot((x) => !x.silent);
      if (b) this._say(b.sid, pick(BOT_TEAM_LINES.idle), 0.7);
    }
  }

  // ───────────────────────── team plans ─────────────────────────
  _plan(team, now) {
    const room = this.room;
    const plan = this.plans[team];
    const mine = [...room.champs.values()].filter((c) => c.team === team);
    const alive = mine.filter((c) => !c.dead);
    const enemiesAlive = [...room.champs.values()].filter((c) => c.team !== team && !c.dead).length;
    const avgLevel = mine.reduce((s, c) => s + c.level, 0) / Math.max(1, mine.length);
    const avgHp = alive.reduce((s, c) => s + hpPct(c), 0) / Math.max(1, alive.length);

    // Emergency Base Defense: prioritize Core and exposed Deploy Gate Inhibitors threatened by Production Mechs or champions.
    plan.defend = null;
    plan.defendUrgent = false;
    const ownCore = room.structs.get(`${team}_core`);
    if (ownCore && ownCore.alive) {
      let coreThreat = false;
      const coreDamaged = now - ownCore.lastDamagedAt <= 3000;
      const nearCore = room._gridBuilt ? room._unitsNear(ownCore.x, ownCore.y, 1660) : room.units.values();
      for (const u of nearCore) {
        if (u.alive && u.team !== team && (u.kind === 'super' || u.kind === 'siege_bot') && dist(u, ownCore) <= 1600) {
          coreThreat = true;
          break;
        }
      }
      if (!coreThreat && (!ownCore.invulnerable || coreDamaged)) {
        for (const c of room.champs.values()) {
          if (!c.dead && c.team !== team && dist(c, ownCore) <= 1400 && room.canSee(team, c, now)) {
            coreThreat = true;
            break;
          }
        }
      }
      if (coreThreat) {
        plan.defend = ownCore.id;
        plan.defendUrgent = true;
      }
    }
    if (!plan.defend) {
      let bestInhib = null;
      let bestInhibHp = Infinity;
      for (const lane of LANE_IDS) {
        const inh = room.structs.get(`${team}_${lane}_inhib`);
        if (!inh || !inh.alive || inh.invulnerable) continue;
        let threatened = now - inh.lastDamagedAt <= 3000;
        if (!threatened) {
          const nearInh = room._gridBuilt ? room._unitsNear(inh.x, inh.y, 1360) : room.units.values();
          for (const u of nearInh) {
            if (u.alive && u.team !== team && (u.kind === 'super' || u.kind === 'siege_bot') && dist(u, inh) <= 1300) {
              threatened = true;
              break;
            }
          }
        }
        if (!threatened) {
          for (const c of room.champs.values()) {
            if (!c.dead && c.team !== team && dist(c, inh) <= 1200 && room.canSee(team, c, now)) {
              threatened = true;
              break;
            }
          }
        }
        if (threatened) {
          const pct = inh.hp / Math.max(1, inh.maxHp);
          if (pct < bestInhibHp) { bestInhibHp = pct; bestInhib = inh; }
        }
      }
      if (bestInhib) {
        plan.defend = bestInhib.id;
        plan.defendUrgent = true;
      }
    }
    // Tower defense: one of our standing towers is taking fire with visible enemy champions or CI Siege Bot next to it.
    if (!plan.defend) {
      let bestTier = -1;
      for (const s of room.structs.values()) {
        if (s.team !== team || !s.alive || now - s.lastDamagedAt > 3000) continue;
        let threats = 0;
        for (const c of room.champs.values()) if (!c.dead && c.team !== team && dist(c, s) < 1200 && room.canSee(team, c, now)) threats++;
        if (!threats) {
          const nearS = room._gridBuilt ? room._unitsNear(s.x, s.y, 960) : room.units.values();
          for (const u of nearS) {
            if (u.alive && u.team !== team && u.kind === 'siege_bot' && dist(u, s) <= 900) { threats = 1; break; }
          }
        }
        if (!threats) continue;
        if (s.tier > bestTier) { bestTier = s.tier; plan.defend = s.id; plan.defendUrgent = s.tier >= 3; }
      }
    }

    // River epics (THE DEADLINE, CI Runner, Golden Bug).
    if (plan.epic && !room._epicUnit(plan.epic)) { plan.epic = null; plan.epicContest = false; }
    const activeMinAllies = plan.epic === 'herald' ? HERALD_MIN_ALLIES : EPIC_MIN_ALLIES;
    if (plan.epic && (alive.length < Math.max(1, activeMinAllies - 1) || now - plan.epicSince > EPIC_GIVE_UP_MS)) {
      plan.epic = null;
      plan.epicContest = false;
      plan.epicCooldownUntil = now + 25000;
    }
    if (plan.epic) {
      const eu = room._epicUnit(plan.epic);
      let enemyAtActive = false;
      if (eu) {
        for (const c of room.champs.values()) {
          if (!c.dead && c.team !== team && dist(c, eu) <= 850 && room.canSee(team, c, now)) { enemyAtActive = true; break; }
        }
      }
      plan.epicContest = enemyAtActive;
    } else if (!plan.defendUrgent) {
      plan.epicContest = false;
      for (const id of ['deadline', 'herald', 'golden']) {
        const u = room._epicUnit(id);
        if (!u) continue;
        // Contest trigger: visible enemy inside/near pit area (overrides cooldown when enemy is actively burning the epic).
        let enemyAtPit = false;
        for (const c of room.champs.values()) {
          if (!c.dead && c.team !== team && dist(c, u) <= 850 && room.canSee(team, c, now)) { enemyAtPit = true; break; }
        }
        const activeBurn = enemyAtPit && (u.hp < u.maxHp * 0.92 || !!u.target);
        if (enemyAtPit && (now >= plan.epicCooldownUntil || activeBurn)) {
          let alliesNearPit = 0;
          let hasSmiteNear = false;
          for (const a of alive) {
            if (dist(a, u) <= 2800) {
              alliesNearPit++;
              if (this._spellSlot(a, 'smite', now)) hasSmiteNear = true;
            }
          }
          if (alliesNearPit >= 2 || hasSmiteNear) {
            plan.epic = id;
            plan.epicSince = now;
            plan.epicContest = true;
            break;
          }
        }
        if (now < plan.epicCooldownUntil) continue;
        const minLv = id === 'deadline' ? DEADLINE_MIN_AVG_LEVEL : (id === 'herald' ? HERALD_MIN_AVG_LEVEL : GOLDEN_MIN_AVG_LEVEL);
        let minAllies = id === 'herald' ? HERALD_MIN_ALLIES : EPIC_MIN_ALLIES;
        if (id === 'golden' && enemiesAlive <= alive.length) {
          const jgAtPit = alive.some((a) => a.role === 'jungle' && dist(a, u) <= 950);
          if (jgAtPit) minAllies = 2;
        }
        if (alive.length >= minAllies && alive.length >= enemiesAlive - 1 && avgHp > 0.5 && avgLevel >= minLv) {
          plan.epic = id;
          plan.epicSince = now;
          plan.epicContest = false;
          break;
        }
      }
    }

    // Late game: group up and push one lane together.
    const enemyTowersDown = [...room.structs.values()].filter((s) => s.team !== team && !s.alive).length;
    // Numbers advantage (enemies dead): press it now instead of waiting for the late-game timer.
    const numbersUp = alive.length >= 3 && alive.length - enemiesAlive >= 2 && avgHp > 0.5;
    if (room.matchMs(now) >= GROUP_AFTER_MS || enemyTowersDown >= GROUP_AFTER_TOWERS || numbersUp) {
      if (!plan.group || now >= plan.groupUntil) {
        plan.group = this._pushLane(team);
        plan.groupUntil = now + 45000;
      }
    } else {
      plan.group = null;
    }
  }

  /** Lane with the most enemy structures down (prioritizes exposed Deploy Gates, rotates away from downed gates while others stand). */
  _pushLane(team) {
    const room = this.room;
    const enemyTeam = otherTeam(team);
    let aliveInhibs = 0;
    for (const ln of LANE_IDS) {
      if (room.structs.get(`${enemyTeam}_${ln}_inhib`)?.alive) aliveInhibs++;
    }
    let best = 'mid', bestScore = -Infinity;
    for (const lane of LANE_IDS) {
      let score = 0;
      for (const t of this._laneTowers[team][lane].enemy) {
        const s = room.structs.get(t.id);
        if (!s) continue;
        if (!s.alive) score += 10;
        else {
          score += 1 - s.hp / Math.max(1, s.maxHp);
          if (s.kind === 'inhibitor' && !s.invulnerable) score += 15;
          break;
        }
      }
      const laneInhib = room.structs.get(`${enemyTeam}_${lane}_inhib`);
      if (laneInhib && !laneInhib.alive && aliveInhibs > 0) score -= 8;
      if (lane === 'mid') score += 0.5;
      if (score > bestScore) { bestScore = score; best = lane; }
    }
    return best;
  }

  // ───────────────────────── one decision ─────────────────────────
  _think(b, ch, now) {
    const room = this.room;
    if (ch.dead) { this._shop(b, ch); return; }
    // Allow git_revert Cleanse active item even when polymorphed or hard-CC'd.
    if (this._tryCleanseActive(b, ch, now)) return;
    if (now < (ch.polyUntil || 0)) { b.lastMode = 'poly'; this._move(b, ch, FOUNTAIN[ch.team].x, FOUNTAIN[ch.team].y); return; } // batch 1: wireframed, no casts or attacks: walk home slowly
    const inBase = room.inFountain(ch);
    if (inBase) this._shop(b, ch);

    if (ch.recallUntil > 0) {
      b.lastMode = 'recalling';
      const threat = this._nearestEnemyChamp(ch, 800);
      if (threat) this._move(b, ch, ...this._awayFrom(ch, threat, 500));
      return;
    }
    const ctx = this._sense(ch, now);
    this._activeItemUse(b, ch, ctx, now);
    this._kitCasts(b, ch, ctx, now); // v6 kit systems (stances, objects, rewinds, reload, serve ...)
    if (this._batch1Casts(b, ch, ctx, now)) return; // batch 1 champion rules
    this._supportCasts(b, ch, ctx, now);
    this._spellUtility(b, ch, ctx, now);

    // Attached support (Aide): ride the host, cast from host position, never issue walk/attack orders.
    if (ch._attach) {
      b.lastMode = 'attach';
      const foe = ctx.enemyChamps[0]?.e || null;
      if (foe && !this._spareHuman(ch, foe, now)) this._offensiveCasts(b, ch, foe, ctx, now);
      if (ch.order) this._order(b, { type: 'stop' });
      return;
    }

    // Heal up in the fountain before heading out again.
    if (inBase && (ctx.hp < BASE_HEAL_TO || ctx.mana < 0.5) && !ctx.enemyChamps.some((e) => e.d < 1000)) {
      b.lastMode = 'base';
      if (ch.order) this._order(b, { type: 'stop' });
      return;
    }

    // A tower is shooting me and I'm not committed to a dive: step out.
    const shooter = this._towerShootingMe(ch);
    if (shooter && now >= b.diveUntil) {
      b.lastMode = 'stepout';
      this._move(b, ch, ...this._awayFrom(ch, shooter, TOWER.range + 160 - dist(ch, shooter)));
      this._escapeCasts(b, ch, ctx, now, ctx.hp < 0.5);
      if (ctx.hp < 0.4) this._spellEscape(b, ch, ctx, now);
      return;
    }

    if (this._shouldRetreat(b, ch, ctx)) { b.lastMode = 'retreat'; this._retreat(b, ch, ctx, now); return; }
    if (this._shouldRecallToShop(b, ch, ctx, now)) { b.lastMode = 'shop'; this._recall(b, ch, now); return; }

    this._maybePlaceWard(b, ch, ctx, now);

    if (ch._pingDanger && now >= ch._pingDanger.until) ch._pingDanger = null;
    if (ch._pingGoal && now >= ch._pingGoal.until) ch._pingGoal = null;
    if (ch._pingDanger && Math.hypot(ch.x - ch._pingDanger.x, ch.y - ch._pingDanger.y) <= 1050) {
      b.lastMode = 'ping_danger';
      this._move(b, ch, ...this._awayFrom(ch, ch._pingDanger, 500));
      return;
    }

    this._snipe(b, ch, now);
    const foe = this._pickFight(b, ch, ctx, now);
    const danger = this._danger(ch, ctx);
    if (danger && !(foe && ctx.hp > 0.6 && foe.hp <= this._burst(ch, foe, now) * 0.8 && dist(ch, foe) <= ch.range + 60)) {
      b.lastMode = 'backoff';
      this._backOff(b, ch, ctx, danger, now);
      return;
    }
    if (foe) { b.lastMode = 'fight'; this._engage(b, ch, foe, ctx, now); return; }
    if (cvWalk(this, b, ch, ctx)) { b.lastMode = 'cv'; return; } // batch 2: Recruiter walks over her CVs

    if (ch._pingGoal) {
      if (Math.hypot(ch.x - ch._pingGoal.x, ch.y - ch._pingGoal.y) <= 220) {
        ch._pingGoal = null;
      } else if (!this._enemyTowerAt(ch._pingGoal.x, ch._pingGoal.y, ch.team, 0)) {
        b.lastMode = 'ping_assist';
        this._move(b, ch, ch._pingGoal.x, ch._pingGoal.y);
        return;
      }
    }

    b.lastMode = 'objective';
    if (this._objective(b, ch, ctx, now)) return;

    b.lastMode = 'assist';
    if (this._assist(b, ch, ctx, now)) return;

    b.lastMode = b.role;
    if (b.role === 'jungle') this._jungle(b, ch, ctx, now);
    else if (b.role === 'support') this._support(b, ch, ctx, now);
    else this._lane(b, ch, ctx, b.lane, now);
  }

  _sense(ch, now) {
    const room = this.room;
    const ctx = { enemyChamps: [], allyChamps: [], enemyMinions: [], allyMinions: [], monsters: [], hp: hpPct(ch), mana: ch.mana / Math.max(1, ch.maxMana), now };
    for (const o of room.champs.values()) {
      if (o === ch || o.dead) continue;
      const d = dist(ch, o);
      if (o.team === ch.team) { if (d < 1500) ctx.allyChamps.push({ e: o, d }); }
      else if (d < 1800 && room.canSee(ch.team, o, now)) ctx.enemyChamps.push({ e: o, d });
    }
    const nearUnits = room._gridBuilt ? room._unitsNear(ch.x, ch.y, 1360) : room.units.values();
    for (const u of nearUnits) {
      if (!u.alive || u.utype === 'pet' || u.utype === 'obj') continue; // pets and placed objects are scenery for decisions
      const d = dist(ch, u);
      if (d > 1300) continue;
      if (u.team !== ch.team && !room.canSee(ch.team, u, now)) continue; // v4: hidden in a bush
      if (u.team === 'neutral') ctx.monsters.push({ e: u, d });
      else if (u.team === ch.team) ctx.allyMinions.push({ e: u, d });
      else ctx.enemyMinions.push({ e: u, d });
    }
    ctx.enemyChamps.sort((a, b) => a.d - b.d);
    return ctx;
  }

  // ───────────────────────── fight evaluation ─────────────────────────
  _power(c) {
    let gold = 0;
    for (const id of c.items) if (id) gold += ITEMS[id].cost;
    return (0.3 + hpPct(c)) * (c.level + 3) * (1 + gold / 4000);
  }

  /** Summed champion power of each side within r of (x, y). */
  _localPowers(team, x, y, r) {
    let ally = 0, enemy = 0;
    for (const c of this.room.champs.values()) {
      if (c.dead || Math.hypot(c.x - x, c.y - y) > r) continue;
      if (c.team === team) ally += this._power(c); else if (this.room.canSee(team, c)) enemy += this._power(c);
    }
    return { ally, enemy };
  }

  /** v6: the bot's ACTIVE spec for a slot (stance-resolved) + its cached classification. */
  _sk(b, slot) {
    const ch = this.room.champs.get(b.sid);
    const spec = ch ? resolveSkill(ch.def, slot, ch._stance) : null;
    if (!spec) return null;
    this._clsCache = this._clsCache || new WeakMap();
    let cls = this._clsCache.get(spec);
    if (!cls) { cls = classifySkill(spec); this._clsCache.set(spec, cls); }
    return { spec, cls };
  }

  _ready(ch, slot, now, allowSkip = false) {
    const spec = resolveSkill(ch.def, slot, ch._stance);
    if (!spec || (!allowSkip && spec.bot === 'skip') || now < ch.cd[slot] || ch.mana < spec.mana) return false;
    if (this.room.ground.active(ch, now) && this.room.ground.blocks(spec)) return false; // batch 1: never cast a denied skill into a ground zone
    if (slot === 'r' && ch.level < ULT_UNLOCK_LEVEL) return false;
    if (ch._reload?.lock) return false;
    if (spec.spend && ch._res) { // v6: cast only with enough of the resource; Model keeps its ult for a full orb stack
      const have = this.room.kits.units(ch, spec.spend.res);
      if (have < (spec.spend.min || 0)) return false;
      if (ch.champ === 'model' && slot === 'r' && have < spec.spend.max) return false;
    }
    return true;
  }

  /** Damage the bot could dump on `t` right now (ready damaging skills + two autos). */
  _burst(ch, t, now) {
    let raw = ch.ad * 2;
    for (const slot of SLOTS) {
      const spec = resolveSkill(ch.def, slot, ch._stance);
      if (!spec?.dmg || !this._ready(ch, slot, now)) continue;
      raw += scaledAmount(spec.dmg, ch.level, ch.ad, ch.ap, ch.maxHp);
      if (spec.execute) raw += spec.execute.missingHpPct * Math.max(0, t.maxHp - t.hp);
    }
    return damageAfterArmor(raw, t.armor || 0);
  }

  _shouldRetreat(b, ch, ctx) {
    if (ctx.hp < this.k.retreatHp) return true;
    if (ctx.hp < this.k.retreatOut && ctx.enemyChamps.some((e) => e.d < 900)) {
      const p = this._localPowers(ch.team, ch.x, ch.y, 1000);
      if (p.enemy > p.ally * 0.85) return true;
    }
    return false;
  }

  _pickFight(b, ch, ctx, now) {
    if (ctx.hp < this.k.fightMinHp) return null;
    const reach = Math.max(ch.range + 320, 760);
    const alliesNear = ctx.allyChamps.filter((a) => a.d < 900).length;
    const myArchetype = ch.def?.role || '';
    const isDiver = myArchetype === 'Assassin' || myArchetype === 'Fighter' || b.role === 'jungle';
    const isPeeler = b.role === 'support' || myArchetype === 'Support' || myArchetype === 'Tank';
    let best = null, bestScore = -Infinity;
    for (const { e, d } of ctx.enemyChamps) {
      if (d > reach) continue;
      if (this._spareHuman(ch, e, now)) continue; // EP-05: newcomer grace / mercy rule
      const killable = e.hp <= this._burst(ch, e, now) * 0.9;
      const tower = this._enemyTowerAt(e.x, e.y, ch.team, 80);
      if (tower) {
        // Only dive a near-dead target, healthy, while minions tank the tower — or (EP-05 r2, Lv3+) a LONE
        // low-HP one: a tower shot or two is worth the kill.
        const lone = ch.level >= DIVE_MIN_LEVEL && killable && hpPct(e) <= DIVE_FOE_HP && ctx.hp > 0.5 && this._alone(e, now);
        if (!lone && !(killable && ctx.hp > 0.55 && this._towerTanked(tower, ch.team))) continue;
      }
      const p = this._localPowers(ch.team, e.x, e.y, 1050);
      const ratio = p.ally / Math.max(0.1, p.enemy);
      const hpAdv = ctx.hp - hpPct(e);
      let ok = killable || ratio >= 1.1 - b.aggro * 0.35;
      if (!killable && alliesNear === 0) ok = ok && hpAdv >= 0.02 - b.aggro * 0.2; // solo trades need an HP lead
      if (!ok) continue;
      let roleBonus = 0;
      if (isDiver) {
        const erole = e.def?.role || '';
        const squishyCarry = erole === 'Marksman' || erole === 'Mage' || e.role === 'bot' || e.role === 'mid'
          || (e.maxHp < 1850 && ((e.ad || 0) >= 85 || (e.ap || 0) >= 100));
        if (squishyCarry) roleBonus += 1.2;
      } else if (isPeeler) {
        for (let i = 0; i < ctx.allyChamps.length; i++) {
          const al = ctx.allyChamps[i].e;
          const arole = al.def?.role || '';
          if ((al.role === 'bot' || al.role === 'mid' || arole === 'Marksman' || arole === 'Mage') && dist(e, al) <= 450) {
            roleBonus += 1.5;
            break;
          }
        }
      }
      const score = (killable ? 3 : 0) + (1 - hpPct(e)) * 2 + roleBonus - d / 900 - (e.isBot ? 0 : 0.15); // no human focus
      if (score > bestScore) { bestScore = score; best = e; }
    }
    if (best && this._enemyTowerAt(best.x, best.y, ch.team, 80)) b.diveUntil = now + 2500;
    return best;
  }

  _engage(b, ch, foe, ctx, now) {
    this._activeItemUse(b, ch, ctx, now);
    this._offensiveCasts(b, ch, foe, ctx, now);
    this._spellOffense(b, ch, foe, ctx, now);
    // Ranged kiting & orb-walking: step back/sideways between autos when enemies encroach inside 72% range.
    if (ch.def.ranged && !ch._atkWindup && now < (ch.atkReadyAt || 0) - 120 && now >= (b.dodgeUntil || 0)) {
      const d = dist(ch, foe);
      if (d < ch.range * 0.72) {
        const safe = this._safeSpot(ch);
        const away = this._awayFrom(ch, foe, 220);
        const sdx = safe.x - ch.x, sdy = safe.y - ch.y, sd = Math.hypot(sdx, sdy) || 1;
        const adx = away[0] - ch.x, ady = away[1] - ch.y, ad = Math.hypot(adx, ady) || 1;
        // Blend away-from-threat + toward-safety + slight perpendicular strafe.
        const perpX = -(ady / ad) * b.side * 0.28, perpY = (adx / ad) * b.side * 0.28;
        let bx = (adx / ad) * 0.55 + (sdx / sd) * 0.45 + perpX;
        let by = (ady / ad) * 0.55 + (sdy / sd) * 0.45 + perpY;
        const bl = Math.hypot(bx, by) || 1;
        const step = Math.min(220, Math.max(110, ch.range * 0.78 - d + 70));
        const cand = clampToMap(ch.x + (bx / bl) * step, ch.y + (by / bl) * step, CHAMP_RADIUS);
        const clip = clipMove(ch.x, ch.y, cand.x, cand.y, CHAMP_RADIUS);
        if (Math.hypot(clip.x - ch.x, clip.y - ch.y) >= 45 && !this._enemyTowerAt(clip.x, clip.y, ch.team, 20)) {
          this._move(b, ch, clip.x, clip.y);
          return;
        }
      } else if (d > ch.range * 0.90 && d < ch.range + 220 && hpPct(foe) < 0.35 && ctx.hp > 0.45 && !this._enemyTowerAt(foe.x, foe.y, ch.team, 40)) {
        // Forward orb-walk between autos when chasing a fleeing low-HP target.
        const fdx = foe.x - ch.x, fdy = foe.y - ch.y, fd = Math.hypot(fdx, fdy) || 1;
        const step = Math.min(160, d - ch.range * 0.75);
        const cand = clampToMap(ch.x + (fdx / fd) * step, ch.y + (fdy / fd) * step, CHAMP_RADIUS);
        const clip = clipMove(ch.x, ch.y, cand.x, cand.y, CHAMP_RADIUS);
        if (!this._enemyTowerAt(clip.x, clip.y, ch.team, 20)) {
          this._move(b, ch, clip.x, clip.y);
          return;
        }
      }
    }
    this._attack(b, ch, foe.id);
  }

  // ───────────────────────── skills ─────────────────────────
  _cast(b, slot, x, y, id) {
    return this.room._doCast(b.sid, { slot, x, y, ...(id ? { id } : {}) });
  }

  /** Aim point with simple lead (target velocity × travel time) + skill-scaled human error. */
  _lead(b, ch, t, travelMs) {
    const k = Math.min(1.2, travelMs / 1000) * (0.4 + b.skill * 0.6);
    const err = (1 - b.skill) * 130;
    return {
      x: t.x + (t.vx || 0) * k + rand(-err, err),
      y: t.y + (t.vy || 0) * k + rand(-err, err),
    };
  }

  /** Is the straight line ch → t blocked by an enemy unit (for non-piercing skillshots)? */
  _lineBlocked(ch, t, half) {
    const dx = t.x - ch.x, dy = t.y - ch.y;
    const len = Math.hypot(dx, dy) || 1;
    const mx = (ch.x + t.x) * 0.5, my = (ch.y + t.y) * 0.5;
    const nearLine = this.room._gridBuilt ? this.room._unitsNear(mx, my, len * 0.5 + half + 90) : this.room.units.values();
    for (const u of nearLine) {
      if (!u.alive || u.team === ch.team || u.utype === 'pet') continue;
      const k = ((u.x - ch.x) * dx + (u.y - ch.y) * dy) / len;
      if (k <= 0 || k >= len - 10) continue;
      const px = ch.x + dx / len * k, py = ch.y + dy / len * k;
      if (Math.hypot(u.x - px, u.y - py) > half + u.radius) continue;
      if (!this.room.canSee(ch.team, u)) continue;
      return true;
    }
    return false;
  }

  _offensiveCasts(b, ch, foe, ctx, now) {
    const prob = this.k.castProb ?? (0.5 + b.skill * 0.45);
    if (Math.random() > prob) return; // hesitate based on difficulty
    const d = dist(ch, foe);
    // Setup/CC/marks before R unless target is already low/killable (execute window).
    const killable = hpPct(foe) <= 0.35 || foe.hp <= this._burst(ch, foe, now) * 0.95;
    const order = killable ? ['r', 'q', 'e', 'w'] : ['q', 'e', 'w', 'r'];
    const maxChain = (this.skillLevel === 'advanced' || this.skillLevel === 'expert') ? 2 : 1;
    let castCount = 0;
    for (let i = 0; i < order.length; i++) {
      const slot = order[i];
      const k = this._sk(b, slot);
      if (!k || !this._ready(ch, slot, now)) continue;
      const ok = this._tryOffensive(b, ch, slot, k.spec, k.cls, foe, d, ctx, now);
      if (ok || (castCount > 0 && ch._bufferedCast?.slot === slot)) {
        castCount++;
        if (castCount >= maxChain) return;
      }
    }
  }

  _tryOffensive(b, ch, slot, spec, cls, foe, d, ctx, now) {
    const isR = slot === 'r';
    const foeHp = hpPct(foe);
    if (cls.ownMark) return false; // batch 1: Growth R is driven by _batch1Casts (needs its own Tracked mark)
    if (cls.needBleed) { // batch 1: Lex R only on a champion with 3+ stacks and (HP below 60% or 5 stacks)
      const n = this.room.bleed.stacksOn(foe, ch.id, now);
      if (n < 3 || !(n >= 5 || foeHp < 0.6)) return false;
    }
    switch (spec.type) {
      case 'projectile': {
        if (!cls.damage) return false;
        if (cls.global && !this._globalOk(ch, foe, ctx)) return false; // v6.1 map-wide shot: finish low champions or break a 2v1
        if (d > spec.range * (spec.champOnly ? 0.95 : 0.88)) return false;
        // A fan ult is worth it on 2+ champions in its cone even when nobody is low.
        if (isR && foeHp > 0.55 && foe.hp > this._burst(ch, foe, now) && !(cls.fan && this._enemiesInCone(ch, foe, spec) >= 2)) return false;
        if (!spec.pierce && !spec.champOnly && !cls.fan && this._lineBlocked(ch, foe, spec.width / 2)) return false;
        const p = this._lead(b, ch, foe, (d / spec.speed) * 1000);
        return this._cast(b, slot, p.x, p.y);
      }
      case 'zone': {
        if (!cls.damage && !cls.cc.length) return false;
        if (cls.selfCentered) {
          if (d > spec.radius * 0.8) return false;
          return this._cast(b, slot, ch.x, ch.y);
        }
        if (d > spec.range + spec.radius * 0.3) return false;
        const p = this._lead(b, ch, foe, 350); // land it where they're walking: they sit in it for a while
        if (isR && foeHp > 0.65 && this._enemiesNear(ch, p.x, p.y, spec.radius) < 2) return false;
        return this._cast(b, slot, p.x, p.y);
      }
      case 'circle': {
        if (cls.cc.includes('taunt')) { // v6.1 Brick W: 2+ enemies on top of me, or an ally below 40% HP close by
          const allyLow = ctx.allyChamps.some((a) => a.d <= 450 && hpPct(a.e) < 0.4);
          if (this._enemiesNear(ch, ch.x, ch.y, spec.radius) >= 2 || (allyLow && d <= spec.radius)) return this._cast(b, slot, ch.x, ch.y);
          return false;
        }
        if (!cls.damage) return false;
        if (cls.trap) {
          if (d > spec.range) return false;
          const p = this._lead(b, ch, foe, 250);
          return this._cast(b, slot, p.x, p.y);
        }
        if (cls.atPet) {
          // e.g. Servo EMP: centered on the pet — fire when an enemy champion stands next to it.
          const pet = this.room._petOf(ch);
          if (!pet) return false;
          const n = this._enemiesNear(ch, pet.x, pet.y, spec.radius * 0.7);
          if (n < 1) return false;
          return this._cast(b, slot, pet.x, pet.y);
        }
        if (cls.selfCentered) {
          if (d > spec.radius * 0.85) return false;
          if (cls.cc.includes('fear')) { // v6.1 Pager E: someone is on me and I am hurt, or I am swarmed
            const near = this._enemiesNear(ch, ch.x, ch.y, spec.radius);
            if (!(near >= 1 && (ctx.hp < 0.7 || near >= 2))) return false;
          }
          if (cls.cc.includes('airborne') && this._enemiesNear(ch, ch.x, ch.y, spec.radius) < 2) return false; // v6.1 Stack R
          if (isR && foeHp > 0.75 && this._enemiesNear(ch, ch.x, ch.y, spec.radius) < 2) return false;
          return this._cast(b, slot, ch.x, ch.y);
        }
        if (d > spec.range + spec.radius * 0.4) return false;
        const p = this._lead(b, ch, foe, (spec.delay || 0) * 0.85);
        if (isR && foeHp > 0.7 && this._enemiesNear(ch, p.x, p.y, spec.radius) < 2) return false;
        return this._cast(b, slot, p.x, p.y);
      }
      case 'cone': case 'arc': { // v6.1: aimed at the champion, so it is inside the angle by construction
        if (!cls.damage && !cls.cc.length) return false;
        if (d > spec.range + foe.radius * 0.5 || d < (spec.inner || 0)) return false;
        return this._cast(b, slot, foe.x, foe.y);
      }
      case 'line': { // v6.1 Pixel R: target within 90% of the range and not walking away
        if (d > spec.range * 0.9) return false;
        if (isR && foeHp > 0.55 && foe.hp > this._burst(ch, foe, now)) return false;
        if ((foe.vx || 0) * (foe.x - ch.x) + (foe.vy || 0) * (foe.y - ch.y) > 0) return false;
        const p = this._lead(b, ch, foe, spec.delay || 0);
        return this._cast(b, slot, p.x, p.y);
      }
      case 'arena': { // batch 3 EM R: exactly one enemy champion within 600, it is the target, EM above 50% HP and not under a tower
        if (d > spec.range || ctx.hp <= 0.5 || this._enemiesNear(ch, ch.x, ch.y, 600) !== 1 || this._enemyTowerAt(ch.x, ch.y, ch.team, 0)) return false;
        return this._cast(b, slot, foe.x, foe.y);
      }
      case 'grapple': { // batch 3 Cabler R (Q is bot:'skip'): a champion below 50% HP or the last enemy of a fight
        if (!cls.grappleChamp || d > spec.range || (foeHp >= 0.5 && this._enemiesNear(ch, foe.x, foe.y, 800) > 1)) return false;
        return this._cast(b, slot, foe.x, foe.y);
      }
      case 'target': {
        if (d > spec.range + foe.radius) return false;
        if (cls.ricochet && !((this._enemiesNear(ch, foe.x, foe.y, spec.ricochet.range) >= 2 && ctx.hp > 0.35) || foeHp < 0.45)) return false; // batch 3 Viral R
        if (cls.suppress) { // v6.1 Zero R: a low champion that nobody can peel (no other enemy champion within 500 px of it)
          if (foeHp >= 0.6) return false;
          for (const c of this.room.champs.values()) if (c !== foe && !c.dead && c.team !== ch.team && dist(c, foe) <= 500) return false;
        }
        if (spec.execute && foe.hp > this._burst(ch, foe, now) && foeHp > 0.45) return false;
        if (cls.knockback && !this._knockWouldWall(ch, foe, spec.knockback.dist)) {
          // No wall to pin them on: keep it for a peel (they're on top of us) or a finisher — mostly.
          const peel = ctx.hp < 0.55 && d < 260;
          if (!peel && foeHp > 0.3 && Math.random() < 0.7) return false;
        }
        return this._cast(b, slot, foe.x, foe.y, foe.id);
      }
      case 'dash': {
        if (!(spec.dmg || spec.stun || spec.knockback)) return false; // pure mobility dashes are for escaping
        if (spec.toTarget) {
          if (d > spec.range + foe.radius) return false;
          if (!segmentClear(ch.x, ch.y, foe.x, foe.y, CHAMP_RADIUS)) return false; // a wall would stop the dash
          return this._cast(b, slot, foe.x, foe.y, foe.id);
        }
        if (d > spec.range + foe.radius * 0.5) return false;
        const clip = clipMove(ch.x, ch.y, foe.x, foe.y, CHAMP_RADIUS);
        if (!cls.phase && clip.hit && Math.hypot(clip.x - foe.x, clip.y - foe.y) > (spec.hitRadius || 40) + foe.radius) return false; // phase dashes cross thin walls
        if (spec.stopAtFirst && this._lineBlocked(ch, foe, spec.hitRadius || 40)) return false;
        if (this._enemyTowerAt(foe.x, foe.y, ch.team, 0) && now >= b.diveUntil) return false;
        return this._cast(b, slot, foe.x, foe.y);
      }
      case 'blink': {
        // Chase a near-dead target that's just out of reach.
        if (foeHp > 0.25 || d <= ch.range + 30 || d > ch.range + spec.range) return false;
        if (this._enemyTowerAt(foe.x, foe.y, ch.team, 0)) return false;
        return this._cast(b, slot, foe.x, foe.y);
      }
      case 'self': {
        if (cls.steroid && d <= ch.range + 140) return this._cast(b, slot, ch.x, ch.y);
        if (cls.defensive && now - b.hurtAt < 900) return this._cast(b, slot, ch.x, ch.y);
        if (cls.speed && !cls.steroid && d > ch.range + 60 && d < 800) return this._cast(b, slot, ch.x, ch.y);
        return false;
      }
      case 'allies': {
        if (cls.speed && !cls.heal && !cls.shield && d > ch.range && d < 900 && ctx.allyChamps.some((a) => a.d < spec.radius)) {
          return this._cast(b, slot, ch.x, ch.y);
        }
        return false;
      }
      default: return false;
    }
  }

  /** v6.1 global shot gate: a champion in range below 55% HP, or a 2v1 (2+ enemies on me, no ally near). */
  _globalOk(ch, foe, ctx) {
    if (hpPct(foe) < 0.55) return true;
    return ctx.enemyChamps.filter((e) => e.d < 900).length >= 2 && !ctx.allyChamps.some((a) => a.d < 900);
  }

  /** Champion-only long-range ults (e.g. Regression Barrage): finish a low enemy anywhere in range. */
  _snipe(b, ch, now) {
    const k = this._sk(b, 'r');
    if (!k || k.spec.type !== 'projectile' || !k.spec.champOnly || !this._ready(ch, 'r', now)) return;
    const raw = scaledAmount(k.spec.dmg, ch.level, ch.ad, ch.ap, ch.maxHp);
    for (const e of this.room.champs.values()) {
      if (e.dead || e.team === ch.team || this.room.inFountain(e) || !this.room.canSee(ch.team, e, now)) continue;
      if (this._spareHuman(ch, e, now)) continue;
      const d = dist(ch, e);
      if (d > k.spec.range * 0.9 || d < 300) continue;
      if (k.cls.global ? hpPct(e) >= 0.55 : e.hp > damageAfterArmor(raw, e.armor) * 0.95) continue; // v6.1 global: below 55% HP is enough
      const p = this._lead(b, ch, e, (d / k.spec.speed) * 1000);
      if (this._cast(b, 'r', p.x, p.y)) return;
    }
  }

  /** Would knocking `foe` straight away from `ch` slam it into a wall (→ wall-stun)? */
  _knockWouldWall(ch, foe, distPx) {
    const dx = foe.x - ch.x, dy = foe.y - ch.y;
    const d = Math.hypot(dx, dy) || 1;
    const want = clampToMap(foe.x + dx / d * distPx, foe.y + dy / d * distPx);
    return clipMove(foe.x, foe.y, want.x, want.y, foe.radius || CHAMP_RADIUS).hit;
  }

  /** Enemy champions inside a projectile fan's cone toward `foe`. */
  _enemiesInCone(ch, foe, spec) {
    const base = Math.atan2(foe.y - ch.y, foe.x - ch.x);
    const half = ((spec.spread || 0) * Math.PI) / 360 + 0.08;
    let n = 0;
    for (const c of this.room.champs.values()) {
      if (c.dead || c.team === ch.team || !this.room.canSee(ch.team, c)) continue;
      const d = dist(ch, c);
      if (d > spec.range * 0.9) continue;
      let a = Math.atan2(c.y - ch.y, c.x - ch.x) - base;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(a) <= half) n++;
    }
    return n;
  }

  _enemiesNear(ch, x, y, r) {
    let n = 0;
    for (const c of this.room.champs.values()) if (!c.dead && c.team !== ch.team && Math.hypot(c.x - x, c.y - y) <= r && this.room.canSee(ch.team, c)) n++;
    return n;
  }

  /** Escape: blink / dash home, shields, speed buffs, slow the chaser. */
  _escapeCasts(b, ch, ctx, now, urgent = true) {
    const home = FOUNTAIN[ch.team];
    const threat = ctx.enemyChamps[0];
    const chased = threat && threat.d < 900;
    for (const slot of SLOTS) {
      const k = this._sk(b, slot);
      if (!k || !this._ready(ch, slot, now)) continue;
      const { spec, cls } = k;
      if (slot === 'r' && !cls.defensive && !cls.heal) continue;
      if ((spec.type === 'blink' || (spec.type === 'dash' && !spec.toTarget)) && chased && urgent) {
        const dx = home.x - ch.x, dy = home.y - ch.y, d = Math.hypot(dx, dy) || 1;
        const tx = ch.x + dx / d * spec.range, ty = ch.y + dy / d * spec.range;
        // A dash into furniture goes nowhere — only use it if it covers most of its range.
        let ok = spec.type === 'blink';
        if (!ok) { const c = clipMove(ch.x, ch.y, tx, ty, CHAMP_RADIUS); ok = Math.hypot(c.x - ch.x, c.y - ch.y) >= spec.range * 0.45; }
        if (ok && this._cast(b, slot, tx, ty)) return;
      }
      if (spec.type === 'target' && cls.knockback && chased && threat.d <= spec.range + threat.e.radius) {
        if (this._cast(b, slot, threat.e.x, threat.e.y, threat.e.id)) return; // peel: shove the chaser away
      }
      if (spec.type === 'self' && (cls.defensive || cls.speed) && (chased || now - b.hurtAt < 900)) {
        if (this._cast(b, slot, ch.x, ch.y)) return;
      }
      if (spec.type === 'allies' && cls.speed && chased) {
        if (this._cast(b, slot, ch.x, ch.y)) return;
      }
      if (spec.type === 'projectile' && (spec.slow || spec.root) && chased && threat.d < spec.range * 0.8) {
        const p = this._lead(b, ch, threat.e, (threat.d / spec.speed) * 1000);
        if (this._cast(b, slot, p.x, p.y)) return;
      }
    }
  }

  /**
   * v6 (docs/02_CHAMPIONS_AND_SKILLS.md [v6 numbering] section 6): behaviour for the new skill types. Bots tap-cast (no hold / drag
   * phases) and never use `bot:'skip'` slots; stances follow `kit.stance.botPref`.
   */
  _kitCasts(b, ch, ctx, now) {
    if (b2Casts(this, b, ch, ctx, now)) return; // batch 2: budget, charge, flight, bounce skills
    const room = this.room;
    const kit = ch.def.kit;
    const foe = ctx.enemyChamps[0] || null;
    const dFoe = foe ? foe.d : Infinity;
    const spared = foe && this._spareHuman(ch, foe.e, now);
    // stance preference: at most one toggle per 2 s
    const pref = kit?.stance?.botPref;
    if (pref && now - (b.lastStanceAt || 0) >= 2000) {
      let want = dFoe <= pref.dist ? pref.near : pref.far;
      if (pref.lowHp && ctx.hp < pref.lowHpPct) want = pref.lowHp;
      if (want && want !== ch._stance) {
        for (const slot of SLOTS) {
          const spec = resolveSkill(ch.def, slot, ch._stance);
          if (spec?.type !== 'stance' || now < ch.cd[slot]) continue;
          b.lastStanceAt = now;
          this._cast(b, slot, ch.x, ch.y);
          return;
        }
      }
    }
    if (ch._attach) { // batch 3 Aide: step off (free recast press) once the host has been above 90% HP for 1 s
      const host = room.champs.get(ch._attach.hostId);
      if (!host || hpPct(host) <= 0.9) b.hostOkAt = 0;
      else if (!b.hostOkAt) b.hostOkAt = now;
      else if (now - b.hostOkAt >= 1000 && this._cast(b, ch._attach.slot, ch.x, ch.y)) b.hostOkAt = 0;
    }
    for (const slot of SLOTS) {
      const k = this._sk(b, slot);
      if (!k) continue;
      const { spec } = k;
      const allowKitSkip = spec.type === 'summon'
        || (spec.type === 'shadow' && spec.shadow?.mode === 'place')
        || (spec.type === 'place' && spec.obj?.kind === 'ticket');
      if (!this._ready(ch, slot, now, allowKitSkip)) continue;
      const hint = spec.bot || '';
      switch (spec.type) {
        case 'place': {
          const kind = spec.obj.kind;
          if (kind === 'portal' || kind === 'beacon') break;
          if (kind === 'ticket') {
            let hasTicket = false;
            for (const ob of room.objects.list.values()) {
              if (ob.ownerId === ch.id && ob.kind === 'ticket') { hasTicket = true; break; }
            }
            if (hasTicket || this._enemyTowerAt(ch.x, ch.y, ch.team, 60)) break;
            const useRange = spec.obj.useRange || 1500;
            const allyNeedsPull = ctx.allyChamps.some((a) => a.d >= 220 && a.d <= useRange && (hpPct(a.e) < 0.72 || (foe && dist(a.e, foe.e) <= 650)));
            const skirmishAlly = foe && !spared && dFoe <= 900 && ctx.allyChamps.some((a) => a.d <= 1200);
            if ((allyNeedsPull || skirmishAlly) && this._cast(b, slot, ch.x, ch.y)) return;
            break;
          }
          if (!foe || spared) break;
          if (kind === 'turret' && (ch._ntur || 0) >= 2) break;
          if (kind === 'pin' && spec.obj.trigger === 'ally') break;
          if (kind === 'barricade' && ctx.hp < 0.5 && dFoe < 500) { // peel: wall between me and the chaser
            const t = foe.e;
            if (this._cast(b, slot, ch.x + (t.x - ch.x) * 0.45, ch.y + (t.y - ch.y) * 0.45)) return;
            break;
          }
          if (dFoe <= spec.range + 40 && (spec.dmg || kind === 'barricade' || kind === 'turret')) {
            const p = this._lead(b, ch, foe.e, 300);
            if (kind === 'pin' && this._ready(ch, 'r', now) && (ch._npin || 0) === 1) {
              // Place a 2nd pin slightly offset past the target so both stay armed for an R chain resolve.
              const dx = p.x - ch.x, dy = p.y - ch.y, len = Math.hypot(dx, dy) || 1;
              const aim = clampToMap(ch.x + (dx / len) * Math.min(spec.range, len + 150), ch.y + (dy / len) * Math.min(spec.range, len + 150));
              if (this._cast(b, slot, aim.x, aim.y)) return;
            }
            if (this._cast(b, slot, p.x, p.y)) return;
          }
          break;
        }
        case 'rewind': {
          const rw = spec.rewind;
          if (hint === 'escape' && ctx.hp < 0.35 && now - b.hurtAt < 900) { if (this._cast(b, slot, ch.x, ch.y)) return; }
          if (hint === 'self' && rw.allies) {
            let low = ctx.hp < 0.55 ? 1 : 0;
            for (const a of ctx.allyChamps) if (a.d <= rw.radius && hpPct(a.e) < 0.55) low++;
            if (low >= 2 && now - b.hurtAt < 1500 && this._cast(b, slot, ch.x, ch.y)) return;
          }
          break;
        }
        case 'shadow':
          if (spec.shadow.mode === 'place') {
            const hasLiveShadow = !!(ch._shadow && (ch._shadow.until || 0) > now);
            if (!hasLiveShadow && foe && !spared && dFoe <= (spec.range || 700) + 120 && ctx.mana >= 0.22) {
              const p = this._lead(b, ch, foe.e, 180);
              const dx = p.x - ch.x, dy = p.y - ch.y, len = Math.hypot(dx, dy) || 1;
              const reach = Math.min(spec.range || 700, len);
              const aim = clampToMap(ch.x + (dx / len) * reach, ch.y + (dy / len) * reach);
              if (this._cast(b, slot, aim.x, aim.y)) return;
            }
          } else if (hint === 'escape' && spec.shadow.mode === 'swap' && ch._shadow && ctx.hp < 0.35 && now - b.hurtAt < 900) {
            if (this._cast(b, slot, ch.x, ch.y)) return;
          }
          break;
        case 'summon': {
          const liveDrone = ch._drone ? room.units.get(ch._drone) : null;
          if (liveDrone && liveDrone.alive) break;
          if (!foe || spared) break;
          const sm = spec.summon || {};
          const maxR = (spec.range || 650) + (sm.aura ? 200 : 120);
          if (dFoe > maxR) break;
          const tx = sm.aura ? (ch.x + foe.e.x) * 0.5 : foe.e.x;
          const ty = sm.aura ? (ch.y + foe.e.y) * 0.5 : foe.e.y;
          const dx = tx - ch.x, dy = ty - ch.y, len = Math.hypot(dx, dy) || 1;
          const reach = Math.min(spec.range || 650, len);
          const rawAim = clampToMap(ch.x + (dx / len) * reach, ch.y + (dy / len) * reach, 24);
          const clipped = clipMove(ch.x, ch.y, rawAim.x, rawAim.y, 18);
          const aim = nearestFree(clipped.x, clipped.y, 18);
          if (this._cast(b, slot, aim.x, aim.y)) return;
          break;
        }
        case 'tether':
        case 'link': {
          let best = null;
          for (const a of ctx.allyChamps) if (a.d <= spec.range && hpPct(a.e) < 0.6 && (!best || hpPct(a.e) < hpPct(best.e))) best = a;
          if (best && this._cast(b, slot, best.e.x, best.e.y, best.e.id)) return;
          break;
        }
        case 'echo': case 'timebox': case 'objcmd': {
          if (!foe || dFoe > 700 || spared) break;
          if (spec.type === 'objcmd' && !(ch._ntur > 0)) break; // no turrets, nothing to command
          if (this._cast(b, slot, ch.x, ch.y)) return;
          break;
        }
        case 'self':
          if (hint === 'self' && foe && dFoe <= 700 && this._cast(b, slot, ch.x, ch.y)) return; // Peak Hours
          break;
        case 'resolve': {
          if (!foe || spared || (ch._npin || 0) < 1) break;
          const myPins = [];
          for (const ob of room.objects.list.values()) {
            if (ob.ownerId === ch.id && ob.kind === 'pin') myPins.push(ob);
          }
          if (!myPins.length) break;
          const rMul = spec.resolve?.radiusMul || 1.5;
          const halfW = (spec.resolve?.chainWidth || 72) * 0.5 + CHAMP_RADIUS + 35;
          let near = false;
          for (let i = 0; i < myPins.length && !near; i++) {
            const p = myPins[i];
            const blastR = Math.max(p.r * rMul + 40, myPins.length >= 2 ? 400 : 210);
            if (Math.hypot(p.x - foe.e.x, p.y - foe.e.y) <= blastR) {
              if (myPins.length >= 2 || hpPct(foe.e) < 0.72 || (foe.e._marks?.nit?.n || 0) >= 1) near = true;
            }
            if (!near && i < myPins.length - 1) {
              const q = myPins[i + 1];
              const sx = q.x - p.x, sy = q.y - p.y, l2 = sx * sx + sy * sy;
              const frac = l2 > 0 ? Math.max(0, Math.min(1, ((foe.e.x - p.x) * sx + (foe.e.y - p.y) * sy) / l2)) : 0;
              if (Math.hypot(foe.e.x - (p.x + sx * frac), foe.e.y - (p.y + sy * frac)) <= halfW) near = true;
            }
          }
          if (near && this._cast(b, slot, ch.x, ch.y)) return;
          break;
        }
        case 'reload': {
          const key = kit?.res?.key;
          const ammo = key ? room.kits.units(ch, key) : 6;
          if (ammo < kit.res.max && (ammo === 0 || (dFoe > 900 && ammo < 4))) {
            // taps only: natural reload, no perfect timing
            if (this._cast(b, slot, ch.x + (ch.faceX || 1) * 120, ch.y + (ch.faceY || 0) * 120)) return;
          }
          break;
        }
        case 'serve': {
          const size = ch._mix && ch._mix.until > now ? ch._mix.list.length : 0;
          const hurtAlly = ctx.allyChamps.some((a) => a.d <= 650 && hpPct(a.e) < 0.65) || ctx.hp < 0.65;
          if (size >= 2 && ((foe && dFoe <= spec.serve.range && !spared) || hurtAlly)) {
            const t = foe && dFoe <= spec.serve.range ? foe.e : ch;
            if (this._cast(b, slot, t.x, t.y)) return;
          }
          break;
        }
        case 'attach': { // batch 3 Aide E: the lowest-HP ally below 60% within range while an enemy champion is within 900
          if (!foe || dFoe > 900) break;
          let best = null;
          for (const a of ctx.allyChamps) {
            if (a.d <= spec.range && hpPct(a.e) < 0.6 && !a.e._hosted && !this._enemyTowerAt(a.e.x, a.e.y, ch.team, 0) && (!best || hpPct(a.e) < hpPct(best.e))) best = a;
          }
          if (best && this._cast(b, slot, best.e.x, best.e.y, best.e.id)) return;
          break;
        }
        default: break; // pickup, deliver, stance toggles w/o botPref: skipped by design
      }
    }
  }

  /**
   * Batch 1 champion rules (docs/superpowers/specs/2026-12-01-new-champions-batch1-design.md section 4). Every cast goes through
   * _doCast, so ground / poly / needBleed / needMark gates apply to bots exactly as to humans. True when a cast was made.
   */
  _batch1Casts(b, ch, ctx, now) {
    const room = this.room;
    const rdy = (s) => this._ready(ch, s, now);
    const near = (r, pred) => ctx.enemyChamps.find((x) => x.d <= r && !this._spareHuman(ch, x.e, now) && (!pred || pred(x.e))) || null;
    const at = (slot, e, ms = 300) => { const p = this._lead(b, ch, e, ms); return this._cast(b, slot, p.x, p.y); };
    const spec = (s) => resolveSkill(ch.def, s, ch._stance);
    switch (ch.champ) {
      case 'lex': {
        const t = near(520);
        if (!t) return false;
        const n = room.bleed.stacksOn(t.e, ch.id, now);
        if (rdy('r') && t.d <= 450 && n >= 3 && (hpPct(t.e) < 0.6 || n >= 5)) return this._cast(b, 'r', t.e.x, t.e.y, t.e.id);
        if (rdy('q') && t.d <= 330) return this._cast(b, 'q', t.e.x, t.e.y);
        if (rdy('e') && n < 3) return this._cast(b, 'e', t.e.x, t.e.y, t.e.id);
        return false;
      }
      case 'closer': {
        const t = near(500);
        if (ch._chain) return !!t && now - ch._chain.last >= 180 && this._cast(b, 'q', t.e.x, t.e.y); // steps 2 and 3 as soon as gapMs allows
        if (!t) return false;
        const leads = room.kits.units(ch, 'leads'); // R and W spend every lead: wait for a few
        if (rdy('r') && leads >= 2 && (this._enemiesNear(ch, ch.x, ch.y, 450) >= 2 || (t.d <= 450 && ctx.hp < 0.7))) return this._cast(b, 'r', ch.x, ch.y);
        if (rdy('e') && t.d <= 250) return this._cast(b, 'e', ch.x, ch.y);
        if (rdy('q') && t.d <= 360 && ctx.hp > 0.4) return this._cast(b, 'q', t.e.x, t.e.y);
        if (rdy('w') && leads >= 3) return this._cast(b, 'w', ch.x, ch.y);
        return false;
      }
      case 'growth': {
        const q = spec('q');
        if (rdy('q')) { // hold Q for last hits on bugs and camps; a champion only when it is nearly dead
          const dmg = scaledAmount(q.dmg, ch.level, ch.ad, ch.ap, ch.maxHp) * q.vsUnitsMul;
          let best = null;
          for (const { e } of [...ctx.monsters, ...ctx.enemyMinions]) {
            if (e.resetting || e.epic || dist(ch, e) > q.range + e.radius) continue;
            if (e.hp <= damageAfterArmor(dmg, e.armor || 0) && (!best || e.hp < best.hp)) best = e;
          }
          if (best) return this._cast(b, 'q', best.x, best.y, best.id);
          const t = near(q.range, (e) => hpPct(e) < 0.3);
          if (t && !best) return this._cast(b, 'q', t.e.x, t.e.y, t.e.id);
        }
        for (const e of room.champs.values()) { // R: a Tracked champion below 55% HP, in reach, no ground on me
          const m = e._marks?.tracked;
          if (e.dead || e.team === ch.team || !m || m.until <= now || m.src !== ch.id) continue;
          if (rdy('r') && hpPct(e) < 0.55 && dist(ch, e) <= spec('r').range && room.canSee(ch.team, e, now)) return this._cast(b, 'r', e.x, e.y, e.id);
        }
        const t = near(700);
        if (t && rdy('w') && rdy('r')) return at('w', t.e, (t.d / 1800) * 1000);
        const units = [...ctx.monsters, ...ctx.enemyMinions].filter((u) => !u.e.resetting && u.d <= 260).length;
        if (rdy('e') && (units >= 2 || near(260))) return this._cast(b, 'e', ch.x, ch.y);
        return false;
      }
      case 'wire': {
        const t = near(850);
        if (!t) return false;
        const slowed = (e) => now < e.slowUntil || now < e.rootedUntil;
        if (rdy('r') && t.d <= 650 && (hpPct(t.e) < 0.5 || this._enemiesNear(ch, t.e.x, t.e.y, 300) >= 2)) return at('r', t.e, 700);
        if (rdy('e') && t.d <= 650 && (t.d < 400 || slowed(t.e))) return this._cast(b, 'e', t.e.x, t.e.y);
        if (rdy('q') && t.d <= 800) return at('q', t.e, (t.d / 1800) * 1000);
        return false;
      }
      case 'indie': {
        const t = near(900);
        if (!t) return false;
        if (rdy('r') && this._enemiesNear(ch, ch.x, ch.y, 600) >= 2) return this._cast(b, 'r', ch.x, ch.y);
        if (rdy('q') && t.d <= 330) { const [x, y] = this._awayFrom(ch, t.e, 300); return this._cast(b, 'q', x, y); } // kite away from the nearest enemy
        if (rdy('q') && hpPct(t.e) < 0.4 && t.d > 330 && t.d <= 450 + ch.range) return this._cast(b, 'q', t.e.x, t.e.y);
        if (rdy('w') && t.d <= 800) return at('w', t.e, (t.d / 1900) * 1000);
        return false;
      }
      case 'mod': {
        const q = near(650);
        if (q && rdy('q')) return this._cast(b, 'q', q.e.x, q.e.y, q.e.id);
        const ally = (e, r) => ctx.allyChamps.some((a) => a.d <= r && dist(a.e, e) <= 400);
        const e2 = near(600, (e) => (e.def.ranged || e.def.role === 'Assassin') && ally(e, 600));
        if (e2 && rdy('e')) return this._cast(b, 'e', e2.e.x, e2.e.y, e2.e.id);
        const sh = near(700, (e) => e.def.role === 'Marksman' || e.def.role === 'Mage');
        if (sh && rdy('w') && ctx.allyChamps.some((a) => a.d < 500)) return this._cast(b, 'w', (ch.x + sh.e.x) / 2, (ch.y + sh.e.y) / 2); // wall at the midpoint
        if (rdy('r')) {
          const diver = near(700, (e) => e.def.role === 'Assassin' || e.def.lane === 'jungle');
          const hurtAlly = diver && ctx.allyChamps.some((a) => hpPct(a.e) < 0.6 && dist(a.e, diver.e) <= 700);
          if (this._enemiesNear(ch, ch.x, ch.y, 600) >= 2 || hurtAlly) {
            const f = hurtAlly ? diver.e : ctx.enemyChamps[0].e;
            return this._cast(b, 'r', f.x, f.y);
          }
        }
        return false;
      }
      default: return false;
    }
  }

  /** Heals / team shields — any mode. */
  _supportCasts(b, ch, ctx, now) {
    for (const slot of SLOTS) {
      const k = this._sk(b, slot);
      if (!k || !k.cls.allies || !(k.cls.heal || k.cls.shield) || !this._ready(ch, slot, now)) continue;
      const r = (k.spec.radius || 0) + CHAMP_RADIUS;
      let hurt = 0, low = hpPct(ch), sum = hpPct(ch), n = 1;
      if (low < 0.65) hurt++;
      for (const a of ctx.allyChamps) {
        if (a.d > r) continue;
        const p = hpPct(a.e);
        n++; sum += p;
        if (p < 0.65) hurt++;
        low = Math.min(low, p);
      }
      const fighting = ctx.enemyChamps.some((e) => e.d < 1000);
      if (k.cls.revive) { // v6.1 Ops R: 2+ allied champions (me included) within 800 px below 60% HP and an enemy champion within 900
        let low2 = hpPct(ch) < 0.6 ? 1 : 0;
        for (const a of ctx.allyChamps) if (a.d <= 800 && hpPct(a.e) < 0.6) low2++;
        if (low2 >= 2 && ctx.enemyChamps.some((e) => e.d < 900) && this._cast(b, slot, ch.x, ch.y)) return;
        continue;
      }
      const want = slot === 'r'
        ? (fighting && ((hurt >= 2 && low < 0.55) || low < 0.3))
        : (low < 0.55 || (hurt >= 2 && sum / n < 0.75));
      if (want && this._cast(b, slot, ch.x, ch.y)) return;
    }
  }

  /** Spammable damage skills on minions / monsters (wave clear + jungle). */
  _farmCasts(b, ch, target, ctx, now, minMana) {
    if (ctx.mana < minMana || Math.random() > 0.6) return;
    for (const slot of ['q', 'e', 'w']) {
      const k = this._sk(b, slot);
      if (!k || !this._ready(ch, slot, now)) continue;
      const { spec, cls } = k;
      const d = dist(ch, target);
      if (spec.type === 'self' && cls.steroid && d <= ch.range + 100) { if (this._cast(b, slot, ch.x, ch.y)) return; continue; }
      if (!cls.damage || target.etype === 'struct') continue; // skills don't hurt structures
      if (cls.atPet) continue;
      if (spec.type === 'circle' || spec.type === 'zone') {
        if (cls.selfCentered ? d <= spec.radius * 0.8 : d <= spec.range) { if (this._cast(b, slot, target.x, target.y)) return; }
      } else if (spec.type === 'projectile' && !spec.champOnly && d <= spec.range * 0.8) {
        if (this._cast(b, slot, target.x, target.y)) return;
      } else if ((spec.type === 'cone' || spec.type === 'arc' || spec.type === 'line') && d <= spec.range * 0.9) {
        if (this._cast(b, slot, target.x, target.y)) return; // v6.1 shapes clear minions too
      } else if (spec.type === 'target' && d <= spec.range + target.radius) {
        if (this._cast(b, slot, target.x, target.y, target.id)) return;
      } else if (spec.type === 'dash' && spec.toTarget && d <= spec.range && target.team === 'neutral') {
        if (this._cast(b, slot, target.x, target.y, target.id)) return;
      }
    }
  }

  // ───────────────────────── v3: summoner spells ─────────────────────────
  /** Slot ('d' | 'f') holding a READY spell of this kind, else null. */
  _spellSlot(ch, kind, now) {
    for (const slot of ['d', 'f']) {
      const id = ch.spells?.[slot];
      if (id && SPELLS[id]?.kind === kind && now >= (ch.spellCd?.[slot] || 0)) return slot;
    }
    return null;
  }

  _spell(b, slot, x, y, id) {
    if (this.k.spellUse === false) return false;
    const me = this.room.champs.get(b.sid), tnow = Date.now();
    if (me && (this.room.cc.cantCast(me, tnow) || tnow < (me.disarmUntil || 0) || tnow < (me.blindUntil || 0))) return false; // v6.1: no summoner spells while CC'd
    return this.room._doSpell(b.sid, { slot, x, y, ...(id ? { id } : {}) });
  }

  /** Heal / Barrier / Smite — checked on every think. */
  _spellUtility(b, ch, ctx, now) {
    const danger = ctx.enemyChamps.some((e) => e.d < 900) || !!this._towerShootingMe(ch);
    const hurt = now - b.hurtAt < 800;
    let slot = this._spellSlot(ch, 'shield', now);
    if (slot && danger && hurt && ctx.hp < SPELL_BARRIER_HP && this._spell(b, slot, ch.x, ch.y)) return;
    slot = this._spellSlot(ch, 'heal', now);
    if (slot && !this.room.inFountain(ch)) {
      const sp = SPELLS[ch.spells[slot]];
      const allyLow = ctx.enemyChamps.some((e) => e.d < 1000)
        && ctx.allyChamps.some((a) => a.d < sp.radius && hpPct(a.e) < SPELL_HEAL_ALLY_HP);
      if (((danger && hurt && ctx.hp < SPELL_HEAL_HP) || allyLow) && this._spell(b, slot, ch.x, ch.y)) return;
    }
    slot = this._spellSlot(ch, 'smite', now);
    if (slot) {
      const sp = SPELLS[ch.spells[slot]];
      const dmg = scaledAmount(sp.dmg, ch.level, 0, 0);
      const epicUp = !!(this.room._epicUnit('golden') || this.room._epicUnit('herald') || this.room._epicUnit('deadline'));
      let epicSoon = false;
      let checkedSoon = false;
      for (const { e, d } of ctx.monsters) {
        if (e.resetting || d > sp.range + e.radius || e.hp > dmg) continue;
        // Epics: execute immediately once lethal (secure / steal).
        if (e.epic) {
          if (this._spell(b, slot, e.x, e.y, e.id)) return;
          continue;
        }
        // Normal camps: hold Smite if an epic is live OR spawning within 25s.
        if (epicUp) continue;
        if (!checkedSoon) {
          checkedSoon = true;
          epicSoon = this._epicSpawningSoon(now, SMITE_HOLD_BEFORE_MS);
        }
        if (!epicSoon && b.campId === e.campId && (e.kind === 'big' || e.kind === 'medium')) {
          if (this._spell(b, slot, e.x, e.y, e.id)) return;
        }
      }
    }
  }

  /** Flash home / Ghost away when chased at low HP. */
  _spellEscape(b, ch, ctx, now) {
    const threat = ctx.enemyChamps[0];
    if (!threat) return;
    const home = FOUNTAIN[ch.team];
    let slot = this._spellSlot(ch, 'blink', now);
    if (slot && threat.d < 520 && ctx.hp < SPELL_FLASH_ESCAPE_HP && now - b.hurtAt < 1500) {
      const sp = SPELLS[ch.spells[slot]];
      const dx = home.x - ch.x, dy = home.y - ch.y, d = Math.hypot(dx, dy) || 1;
      if (this._spell(b, slot, ch.x + dx / d * sp.range, ch.y + dy / d * sp.range)) return;
    }
    slot = this._spellSlot(ch, 'haste', now);
    if (slot && threat.d < 900 && ctx.hp < SPELL_GHOST_ESCAPE_HP) this._spell(b, slot, ch.x, ch.y);
  }

  /** Ignite a killable champion · Flash onto a fleeing near-dead one · Ghost to run them down. */
  _spellOffense(b, ch, foe, ctx, now) {
    if (foe.etype !== 'champ' || foe.dead || this.room.inFountain(foe)) return;
    const d = dist(ch, foe);
    const foeHp = hpPct(foe);
    let slot = this._spellSlot(ch, 'dot', now);
    if (slot && foeHp < SPELL_IGNITE_FOE_HP && !(foe.burns || []).some((x) => x.src === ch.id)) {
      const sp = SPELLS[ch.spells[slot]];
      const total = scaledAmount(sp.dmg, ch.level, 0, 0);
      if (d <= sp.range + foe.radius && foe.hp <= this._burst(ch, foe, now) + total && this._spell(b, slot, foe.x, foe.y, foe.id)) return;
    }
    if (this._enemyTowerAt(foe.x, foe.y, ch.team, 0) && now >= b.diveUntil) return;
    slot = this._spellSlot(ch, 'blink', now);
    if (slot && foeHp < 0.2 && ctx.hp > 0.35 && foe.hp <= this._burst(ch, foe, now) * 0.8 && Math.random() < 0.3 + b.skill * 0.4) {
      const sp = SPELLS[ch.spells[slot]];
      if (d > ch.range + 80 && d < ch.range + sp.range * 0.9) {
        const k = Math.min(sp.range, d - ch.range * 0.6) / (d || 1);
        if (this._spell(b, slot, ch.x + (foe.x - ch.x) * k, ch.y + (foe.y - ch.y) * k)) return;
      }
    }
    slot = this._spellSlot(ch, 'haste', now);
    if (slot && foeHp < 0.35 && d > ch.range + 100 && d < 1000 && ctx.hp > 0.4) this._spell(b, slot, ch.x, ch.y);
  }

  /** True if Golden Bug, CI Runner, or THE DEADLINE will spawn within `withinMs`. */
  _epicSpawningSoon(now, withinMs = SMITE_HOLD_BEFORE_MS) {
    const st = this.room.state;
    if (!st) return false;
    if (st.epicGoldenAt > now && st.epicGoldenAt - now <= withinMs) return true;
    if (st.epicDeadlineAt > now && st.epicDeadlineAt - now <= withinMs) return true;
    const obj = parseObjectivesState(st);
    if (!obj.heraldDone && !obj.heraldUp && obj.heraldAt > now && obj.heraldAt - now <= withinMs) return true;
    return false;
  }

  /** Smite holder + visible enemy on a river epic within reach: rally in and execute the Smite steal. */
  _contestEpic(b, ch, ctx, now) {
    if (this.plans[ch.team]?.defendUrgent) return false;
    const slot = this._spellSlot(ch, 'smite', now);
    if (!slot || ctx.hp < 0.4) return false;
    const room = this.room;
    const sp = SPELLS[ch.spells[slot]];
    const smiteDmg = scaledAmount(sp.dmg, ch.level, 0, 0);
    for (const id of ['deadline', 'herald', 'golden']) {
      const u = room._epicUnit(id);
      if (!u || u.resetting || u.hp > u.maxHp * 0.72 || dist(ch, u) > SMITE_STEAL_RANGE) continue;
      const canSeeEpic = room.canSee(ch.team, u, now);
      const camp = room.camps.get(id);
      let enemyOn = false;
      for (const [cid, at] of camp?.attackers || []) {
        const c = room.champs.get(cid);
        if (c && !c.dead && c.team !== ch.team && now - at < 3000 && (canSeeEpic || room.canSee(ch.team, c, now))) {
          enemyOn = true;
          break;
        }
      }
      if (!enemyOn) {
        for (const c of room.champs.values()) {
          if (!c.dead && c.team !== ch.team && dist(c, u) <= 750 && room.canSee(ch.team, c, now)) {
            enemyOn = true;
            break;
          }
        }
      }
      if (!enemyOn) continue;
      const dd = dist(ch, u) || 1;
      if (canSeeEpic && dd <= sp.range + u.radius && u.hp <= smiteDmg) {
        if (this._spell(b, slot, u.x, u.y, u.id)) {
          b.lastMode = 'steal';
          return true;
        }
      }
      if (dd > sp.range * 0.8) {
        this._move(b, ch, u.x + (ch.x - u.x) / dd * sp.range * 0.72, u.y + (ch.y - u.y) / dd * sp.range * 0.72);
      } else if (canSeeEpic && u.hp <= smiteDmg + ch.ad * 1.5 && dd <= ch.range + u.radius) {
        this._attack(b, ch, u.id);
      } else if (ch.order) {
        this._order(b, { type: 'stop' }); // wait in Smite range for exact execute threshold
      }
      b.lastMode = 'steal';
      return true;
    }
    return false;
  }

  // ───────────────────────── retreat / recall / shop ─────────────────────────
  _retreat(b, ch, ctx, now) {
    const chased = ctx.enemyChamps.some((e) => e.d < 1000);
    const underFire = now - ch.lastDamagedAt < 1800;
    if (!chased && !underFire && !this._enemyTowerAt(ch.x, ch.y, ch.team, 250)) {
      this._recall(b, ch, now);
      return;
    }
    const spot = this._safeSpot(ch);
    this._move(b, ch, spot.x, spot.y);
    this._escapeCasts(b, ch, ctx, now, true);
    this._spellEscape(b, ch, ctx, now);
  }

  /** Enemy champions nearby outgun us (counting an allied tower we stand under)? */
  _danger(ch, ctx) {
    const near = ctx.enemyChamps.filter((e) => e.d < 1100);
    if (!near.length) return null;
    const p = this._localPowers(ch.team, ch.x, ch.y, 1200);
    const ally = p.ally + (this._ownTowerAt(ch.x, ch.y, ch.team, -40) ? TOWER_POWER : 0);
    return p.enemy > ally * this.k.danger ? { near, ratio: p.enemy / Math.max(0.1, ally) } : null;
  }

  _backOff(b, ch, ctx, danger, now) {
    const spot = this._safeSpot(ch);
    this._move(b, ch, spot.x, spot.y);
    const closest = danger.near[0];
    if (closest.d < 650 && (ctx.hp < 0.7 || danger.near.length >= 2)) this._escapeCasts(b, ch, ctx, now, ctx.hp < 0.55);
    if (closest.d < 650 && ctx.hp < 0.5) this._spellEscape(b, ch, ctx, now);
  }

  /** Just behind the nearest allied tower that is behind us (else the fountain). */
  _safeSpot(ch) {
    const home = FOUNTAIN[ch.team];
    const myHome = dist(ch, home);
    let best = null, bestD = Infinity;
    for (const s of this.room.structs.values()) {
      if (!s.alive || s.kind !== 'tower' || s.team !== ch.team) continue;
      if (dist(s, home) > myHome - 150) continue;
      const d = dist(ch, s);
      if (d < bestD) { bestD = d; best = s; }
    }
    if (!best) return { x: home.x, y: home.y };
    const dh = dist(best, home) || 1;
    return { x: best.x + (home.x - best.x) / dh * 220, y: best.y + (home.y - best.y) / dh * 220 };
  }

  /** Allied tower covering (x, y), if any. */
  _ownTowerAt(x, y, team, pad = 0) {
    for (const s of this.room.structs.values()) {
      if (!s.alive || s.kind !== 'tower' || s.team !== team) continue;
      if (Math.hypot(s.x - x, s.y - y) <= TOWER.range + pad) return s;
    }
    return null;
  }

  _shouldRecallToShop(b, ch, ctx, now) {
    const home = FOUNTAIN[ch.team];
    if (dist(ch, home) < 2000) return false;
    if (ctx.enemyChamps.some((e) => e.d < 1400) || now - ch.lastDamagedAt < 3000) return false;
    const next = this._nextItem(ch);
    const plan = this.plans[ch.team];
    const minGold = plan.group ? RECALL_GOLD_MIN * 1.6 : RECALL_GOLD_MIN;
    if (next && ch.gold >= ITEMS[next].cost && ch.gold >= minGold) return true;
    if (ctx.hp < 0.45 || (ctx.mana < 0.12 && ch.maxMana > 0)) return true;
    return false;
  }

  _recall(b, ch, now) {
    if (ch._attach) return false;
    const ok = !!this.room._doRecall(b.sid);
    if (ok && now >= b.recallChatAt && Math.random() < 0.12) {
      b.recallChatAt = now + 60000;
      this._say(b.sid, pick(BOT_TEAM_LINES.recall), 0.6);
    }
    return ok;
  }

  /** Trigger git_revert Cleanse immediately when hard-CC'd near enemies or an enemy tower. */
  _tryCleanseActive(b, ch, now) {
    if (this.k.spellUse === false || ch.dead) return false;
    const it = ownedActiveItem(ch.items);
    if (!it || it.active?.id !== 'cleanse' || (ch._activeCd || 0) > now) return false;
    if (now < (ch.airUntil || 0) || now < (ch.suppressUntil || 0)) return false;
    const hardCc = now < ch.stunnedUntil || now < ch.rootedUntil || now < (ch.polyUntil || 0)
      || now < (ch.fearUntil || 0) || now < (ch.charmUntil || 0) || now < (ch.tauntUntil || 0);
    if (!hardCc) return false;
    const danger = !!this._towerShootingMe(ch) || !!this._nearestEnemyChamp(ch, 850);
    if (!danger) return false;
    return !!this.room._doUseActive(b.sid);
  }

  /** Use active items: git_revert (cleanse on hard CC), freeze_frame (stasis <30% HP under focus), shadow_proxy (retreat/dive). */
  _activeItemUse(b, ch, ctx, now) {
    if (this.k.spellUse === false || ch.dead) return false;
    const it = ownedActiveItem(ch.items);
    if (!it || !it.active || (ch._activeCd || 0) > now) return false;
    const actId = it.active.id;
    if (actId === 'cleanse') return this._tryCleanseActive(b, ch, now);
    if (now < ch.stunnedUntil || now < (ch.airUntil || 0) || now < (ch.suppressUntil || 0)) return false;
    const shooter = this._towerShootingMe(ch);
    const nearEnemy = ctx.enemyChamps.some((e) => e.d < 750);
    if (actId === 'stasis') {
      if (ctx.hp < 0.30 && (nearEnemy || shooter) && (now - b.hurtAt < 900 || shooter)) {
        return !!this.room._doUseActive(b.sid);
      }
      return false;
    }
    if (actId === 'veil') {
      const retreating = ctx.hp < 0.40 && (nearEnemy || shooter);
      const role = ch.def?.role || '';
      const foe0 = ctx.enemyChamps[0];
      const diving = (role === 'Assassin' || b.role === 'jungle')
        && ctx.hp > 0.55 && foe0 && foe0.d > 220 && foe0.d < 650 && !this._enemyTowerAt(foe0.e.x, foe0.e.y, ch.team, 40);
      if (retreating || diving) return !!this.room._doUseActive(b.sid);
    }
    return false;
  }

  /**
   * Pick 1 adaptive counter-build flex item based on enemy team profile once the bot has core items:
   *  - heavy heal -> grievous_linter (for AD builds)
   *  - heavy armor -> armor_shredder (for AD builds)
   *  - heavy AP -> vpn_hoodie
   */
  _counterFlexItem(ch) {
    if (!this.k.shopAny) return null;
    const ownedCore = ch.items.filter((id) => id && ITEMS[id]?.tier === 'core').length;
    if (ownedCore < 2) return null;
    let apScore = 0, adScore = 0;
    for (const id of ch.def.build || []) {
      const s = ITEMS[id]?.stats;
      if (!s) continue;
      if (s.ap || s.apPct) apScore += (s.ap || 0) + (s.apPct ? 50 : 0);
      if (s.ad || s.as) adScore += (s.ad || 0) + (s.as ? 30 : 0);
    }
    const isAd = adScore >= apScore;
    let enemyHealers = 0, enemyTanks = 0, enemyAp = 0;
    const healChamps = new Set(['ops', 'barista', 'aide', 'closer', 'growth', 'hr']);
    for (const e of this.room.champs.values()) {
      if (e.team === ch.team) continue;
      const hasHealKit = healChamps.has(e.champ) || (e.lifesteal || 0) >= 0.10
        || e.items.some((id) => id === 'gauntlet' || id === 'letter_opener' || id === 'midnight_oil');
      if (hasHealKit) enemyHealers++;
      if ((e.armor || 0) >= 95 || e.def?.role === 'Tank' || e.items.some((id) => id === 'server_rack' || id === 'thornmail_rack')) enemyTanks++;
      if ((e.ap || 0) >= 110 || e.def?.role === 'Mage' || e.items.some((id) => id === 'stackoverflow' || id === 'headphones')) enemyAp++;
    }
    const candidates = [];
    if (isAd && enemyHealers >= 2) candidates.push('grievous_linter');
    if (isAd && enemyTanks >= 2) candidates.push('armor_shredder');
    if (enemyAp >= 2) candidates.push('vpn_hoodie');
    for (let i = 0; i < candidates.length; i++) {
      const id = candidates[i];
      if (!ITEMS[id] || ch.items.includes(id) || buyBlocker(ch.items, id)) continue;
      return id;
    }
    return null;
  }

  /**
   * Next item of the champion's build (with 1 adaptive flex slot on standard/advanced/expert).
   * Easy bots wait for the next one in order; normal / hard ones buy the first build item they can afford.
   */
  _nextItem(ch) {
    const baseBuild = ch.def.build || [];
    const flex = this._counterFlexItem(ch);
    const build = flex && !baseBuild.includes(flex)
      ? [...baseBuild.slice(0, 3), flex, ...baseBuild.slice(3)]
      : baseBuild;
    let first = null;
    for (const id of build) {
      if (!ITEMS[id] || ch.items.includes(id)) continue;
      if (buyBlocker(ch.items, id)) continue;
      if (!this.k.shopAny) return id;
      if (!first) first = id;
      const cost = recipePlan(ch.items, id).cost;
      if (ch.gold >= cost) return id;
    }
    return first;
  }

  _shop(b, ch) {
    const next = this._nextItem(ch);
    if (next && ch.gold >= recipePlan(ch.items, next).cost) this.room._doBuy(b.sid, { item: next });
  }

  // ───────────────────────── objectives ─────────────────────────
  _objective(b, ch, ctx, now) {
    const room = this.room;
    const plan = this.plans[ch.team];
    // 1) Emergency base defense (Core / exposed Deploy Gate Inhibitor) supersedes epic steals.
    if (plan.defend && plan.defendUrgent && ctx.hp > 0.25) {
      if (this._defendStructure(b, ch, ctx, plan.defend, true, now)) return true;
    }
    if (this._contestEpic(b, ch, ctx, now)) return true;
    if (plan.defend && !plan.defendUrgent && ctx.hp > 0.4) {
      if (this._defendStructure(b, ch, ctx, plan.defend, false, now)) return true;
    }
    if (plan.epic && ctx.hp > (plan.epicContest ? 0.35 : 0.45)) {
      const u = room._epicUnit(plan.epic);
      const maxPull = plan.epicContest ? 3800 : 4200;
      if (u && (dist(ch, u) < maxPull || b.role === 'jungle' || b.role === 'support')) {
        let near = 0, alive = 0;
        for (const c of room.champs.values()) {
          if (c.team !== ch.team || c.dead) continue;
          alive++;
          if (dist(c, u) < 950) near++;
        }
        const needAllies = plan.epic === 'herald' ? HERALD_MIN_ALLIES : EPIC_MIN_ALLIES;
        const go = near >= Math.min(needAllies, alive) || u.hp < u.maxHp * 0.85 || u.target || (plan.epicContest && near >= 2);
        if (go) {
          if (!room.canSee(ch.team, u, now)) {
            this._move(b, ch, u.x, u.y);
          } else {
            this._attack(b, ch, u.id);
            this._farmCasts(b, ch, u, ctx, now, 0.2);
            if (u.kind === 'deadline' || u.kind === 'herald' || hpPct(u) < 0.5) this._offensiveCastsOnUnit(b, ch, u, now);
          }
        } else {
          // Stage just outside its reach on our side of the river (closer when actively contesting).
          const home = FOUNTAIN[ch.team];
          const d = dist(u, home) || 1;
          const stageOff = plan.epicContest ? 340 : 520;
          this._move(b, ch, u.x + (home.x - u.x) / d * stageOff, u.y + (home.y - u.y) / d * stageOff);
        }
        return true;
      }
    }
    if (b.role === 'jungle' && this._stageUpcomingEpic(b, ch, ctx, now)) return true;
    if (plan.group) {
      this._lane(b, ch, ctx, plan.group, now);
      return true;
    }
    return false;
  }

  /** Route to a threatened Core / Deploy Gate Inhibitor / tower and actively clear Production Mechs & siege waves. */
  _defendStructure(b, ch, ctx, structId, urgent, now) {
    const room = this.room;
    const s = room.structs.get(structId);
    if (!s || !s.alive) return false;
    const plan = this.plans[ch.team];
    const dStruct = dist(ch, s);
    if (!urgent && dStruct >= (plan.group || s.tier >= 3 ? 3400 : DEFEND_RANGE_EARLY)) return false;

    // Fast emergency recall if far across the map during a Core/Inhibitor siege and currently safe to channel.
    if (urgent && (s.kind === 'core' || s.kind === 'inhibitor') && dStruct > BASE_DEFEND_RECALL_DIST) {
      const safeToRecall = !ctx.enemyChamps.some((e) => e.d < 1000)
        && (now - ch.lastDamagedAt > 2000)
        && !this._enemyTowerAt(ch.x, ch.y, ch.team, 120);
      if (safeToRecall && this._recall(b, ch, now)) {
        b.lastMode = 'defend_recall';
        return true;
      }
    }

    // Once near the structure, actively kill Production Mechs, CI Siege Bots, and siege minions hitting it.
    if (dStruct <= 1350) {
      let bestUnit = null;
      let bestPrio = -1;
      let bestDist = Infinity;
      const nearSrc = room._gridBuilt ? room._unitsNear(s.x, s.y, 1260) : room.units.values();
      for (const u of nearSrc) {
        if (!u.alive || u.team === ch.team || u.team === 'neutral' || u.utype === 'pet' || u.utype === 'obj') continue;
        const du = dist(u, s);
        const prio = u.kind === 'super' ? 3 : u.kind === 'siege_bot' ? 2 : (du <= 750 ? 1 : 0);
        if (prio === 0 || (prio >= 2 && du > 1200)) continue;
        if (!room.canSee(ch.team, u, now)) continue;
        const dc = dist(ch, u);
        if (prio > bestPrio || (prio === bestPrio && dc < bestDist)) {
          bestPrio = prio;
          bestDist = dc;
          bestUnit = u;
        }
      }
      if (bestUnit) {
        b.lastMode = 'defend';
        this._attack(b, ch, bestUnit.id);
        this._farmCasts(b, ch, bestUnit, ctx, now, urgent ? 0.15 : 0.35);
        return true;
      }
    }

    const home = FOUNTAIN[ch.team];
    const d = dist(s, home) || 1;
    // Stand just behind the structure (between it and our fountain) to intercept incoming waves/champions.
    b.lastMode = 'defend';
    this._move(b, ch, s.x + (home.x - s.x) / d * 180, s.y + (home.y - s.y) / d * 180);
    return true;
  }

  /** Join a teammate's fight: an ally is trading with enemy champions nearby and we won't be outnumbered there. */
  _assist(b, ch, ctx, now) {
    if (ctx.hp < 0.55) return false;
    const room = this.room;
    const reach = b.role === 'jungle' || b.role === 'support' ? 2600 : 1700; // laners stay near their wave
    let best = null, bestD = Infinity;
    for (const a of room.champs.values()) {
      if (a === ch || a.dead || a.team !== ch.team) continue;
      const da = dist(ch, a);
      if (da > reach) continue;
      let foe = null, fd = Infinity;
      for (const e of room.champs.values()) {
        if (e.dead || e.team === ch.team || !room.canSee(ch.team, e, now)) continue;
        const d = dist(a, e);
        if (d < 800 && d < fd) { fd = d; foe = e; }
      }
      if (!foe || this._enemyTowerAt(foe.x, foe.y, ch.team, 80)) continue;
      const p = this._localPowers(ch.team, foe.x, foe.y, 1100);
      if (p.ally + this._power(ch) < p.enemy * 0.9) continue; // we would only add a body to a lost fight
      if (da < bestD) { bestD = da; best = foe; }
    }
    if (!best) return false;
    const d = dist(ch, best), want = Math.max(120, ch.range * 0.8);
    if (d <= want + 40) return false; // already in reach: _pickFight engages next tick
    const k = (d - want) / d;
    this._move(b, ch, ch.x + (best.x - ch.x) * k, ch.y + (best.y - ch.y) * k);
    return true;
  }

  /** Use ults / big skills on an epic monster (ignores the champion-only heuristics). */
  _offensiveCastsOnUnit(b, ch, u, now) {
    for (const slot of ['r', 'q', 'e']) {
      const k = this._sk(b, slot);
      if (!k || !k.cls.damage || !this._ready(ch, slot, now)) continue;
      const { spec } = k;
      if (spec.type === 'projectile' && spec.champOnly) continue;
      const d = dist(ch, u);
      if (k.cls.atPet) {
        const pet = this.room._petOf(ch);
        if (!pet || dist(pet, u) > spec.radius * 0.8) continue;
      } else {
        const range = (spec.type === 'circle' || spec.type === 'zone') && !spec.range ? spec.radius * 0.8 : (spec.range || 0) + u.radius;
        if (d > range) continue;
      }
      if (this._cast(b, slot, u.x, u.y, u.id)) return;
    }
  }

  // ───────────────────────── roles ─────────────────────────
  _lane(b, ch, ctx, lane, now) {
    const room = this.room;
    const team = ch.team;
    const path = lanePath(team, lane);
    // Our wave's front + the next enemy tower on this lane (both as lane progress).
    let frontP = -1;
    for (const u of room.units.values()) {
      if (!u.alive || u.utype !== 'minion' || u.team !== team || u.lane !== lane) continue;
      const p = path.progressOf(u.x, u.y);
      if (p > frontP) frontP = p;
    }
    const towers = this._laneTowers[team][lane];
    let enemyTower = null, enemyTowerP = Infinity;
    for (const t of towers.enemy) {
      const s = room.structs.get(t.id);
      if (s && s.alive) { enemyTower = s; enemyTowerP = t.p; break; }
    }
    // Every tower on the way is down: the enemy core is the siege target.
    const core = enemyTower ? null : room.structs.get(`${otherTeam(team)}_core`);
    if (core && core.alive && !core.invulnerable) {
      const plan = this.plans[team];
      const minionsAtCore = this._minionsNear(team, core, 700);
      let alliesAtCore = 0;
      for (const c of room.champs.values()) if (!c.dead && c.team === team && dist(c, core) < 1400) alliesAtCore++;
      if ((minionsAtCore > 0 || alliesAtCore >= 3 || plan.group) && dist(ch, core) < 2600 && !ctx.enemyChamps.some((e) => e.d < ch.range + 60)) {
        this._attack(b, ch, core.id);
        this._farmCasts(b, ch, core, ctx, now, 0.5);
        return;
      }
    }
    let ownP = 400;
    for (const t of towers.own) {
      const s = room.structs.get(t.id);
      if (s && s.alive) ownP = Math.max(ownP, t.p);
    }
    let targetP = frontP >= 0 ? frontP - (ch.def.ranged ? 240 : 130) : ownP + 700; // no wave yet: walk out past our tower, don't idle behind it (the unsafe check below pulls back if outgunned)
    const tanked = enemyTower && this._towerTanked(enemyTower, team);
    if (enemyTower && enemyTower.kind === 'inhibitor' && !enemyTower.invulnerable) {
      if (tanked) targetP = Math.max(targetP, enemyTowerP - ch.range * 0.8);
    } else if (enemyTower && !tanked) {
      targetP = Math.min(targetP, enemyTowerP - (TOWER.range + 90));
    }
    targetP = Math.max(150, targetP);
    let pos = path.pointAt(targetP);
    // Outgunned around the wave? Farm under our own tower instead.
    const lp = this._localPowers(team, pos.x, pos.y, 1200);
    const allyHere = lp.ally + (dist(ch, pos) > 1200 ? this._power(ch) : 0);
    const unsafe = lp.enemy > allyHere * this.k.danger;
    if (unsafe && targetP > ownP - 80) {
      targetP = Math.max(150, ownP - 80);
      pos = path.pointAt(targetP);
    }

    // 1) Last hits (never under an untanked enemy tower).
    const lh = this._lastHitTarget(ch, ctx, enemyTower, tanked);
    if (lh) { this._attack(b, ch, lh.id); return; }

    // 2) Push: siege a tanked tower, else clear the wave.
    const plan = this.plans[team];
    const contested = ctx.enemyChamps.some((e) => e.d < 1000);
    // EP-05: keep sieging a tanked tower through a contest we aren't losing (was: any enemy nearby → stop).
    const holdSiege = contested && enemyTower && tanked && lp.ally >= lp.enemy * 0.75;
    // EP-05: winning the lane (more power around the wave + an HP lead on the closest laner) → keep shoving the wave.
    const near = ctx.enemyChamps[0];
    const pressure = contested && near && ((lp.ally >= lp.enemy && ctx.hp > hpPct(near.e) + 0.1)
      || (room.matchMs(now) >= PUSH_THROUGH_MS && lp.ally >= lp.enemy * 0.9 && ctx.hp > 0.45));
    if (!contested || plan.group || holdSiege || pressure) {
      if (enemyTower && tanked && !enemyTower.invulnerable && dist(ch, enemyTower) < 1100) {
        this._attack(b, ch, enemyTower.id);
        this._farmCasts(b, ch, enemyTower, ctx, now, 0.9); // steroids only, really
        return;
      }
      const m = this._farmTarget(ch, ctx, enemyTower, tanked);
      if (m) {
        this._attack(b, ch, m.id);
        if (ctx.enemyMinions.length >= 3) this._farmCasts(b, ch, m, ctx, now, plan.group ? 0.35 : 0.6);
        return;
      }
    }
    // 2b) A minion is nearly dead: be in range now, so the last hit isn't late (bots used to wait at
    //     the back of the wave and walk in after an allied minion had already taken it).
    if (!unsafe) {
      const soon = this._soonLastHit(ch, ctx, enemyTower, tanked);
      if (soon) {
        const d = dist(ch, soon), want = ch.range - 30;
        if (d > want + 20) {
          const k = (d - want) / Math.max(1, d);
          this._move(b, ch, ch.x + (soon.x - ch.x) * k, ch.y + (soon.y - ch.y) * k);
        } else if (ch.order && ch.order.type === 'move') this._order(b, { type: 'stop' });
        return;
      }
    }
    // 3) Hold position behind the wave.
    this._move(b, ch, pos.x + b.side * 40, pos.y - b.side * 40);
  }

  /** Effective basic-attack damage against minion `e`, accounting for armor (e.g. Super Minion 80 armor + aura). */
  _effMinionAutoDmg(ch, e) {
    let armor = e.armor || 0;
    if (e.kind !== 'super' && e.kind !== 'siege_bot' && this.room._hasAlliedSuperNear?.(e)) {
      armor += MINIONS.super?.auraArmor || 20;
    }
    return damageAfterArmor(ch.ad, armor, ch._armorPen || 0);
  }

  /** Enemy minion that will be last-hittable soon (HP within this skill level's reach of one armor-mitigated auto). */
  _soonLastHit(ch, ctx, enemyTower, tanked) {
    let best = null;
    for (const { e, d } of ctx.enemyMinions) {
      if (d > ch.range + 420) continue;
      if (enemyTower && enemyTower.kind === 'tower' && !tanked && dist(e, enemyTower) <= TOWER.range + 40) continue;
      const effAd = this._effMinionAutoDmg(ch, e);
      if (e.hp > effAd * this.k.readyMul) continue;
      if (!best || e.hp < best.hp) best = e;
    }
    return best;
  }

  /** Enemy minion we can kill with one auto right now (accounts for Super Minion armor + ranged projectile flight lead). */
  _lastHitTarget(ch, ctx, enemyTower, tanked) {
    let best = null;
    let bestPrio = -1;
    const windupSec = (this.room._champWindupMs ? this.room._champWindupMs(ch) : 140) / 1000;
    for (const { e, d } of ctx.enemyMinions) {
      if (d > ch.range + 280) continue;
      if (enemyTower && enemyTower.kind === 'tower' && !tanked && dist(e, enemyTower) <= TOWER.range + 40) continue;
      const effAd = this._effMinionAutoDmg(ch, e);
      // Predict allied minion damage landing during AA windup + ranged projectile flight time.
      const flightSec = ch.def.ranged ? (Math.max(0, d - e.radius) / ATK_PROJ_SPEED) : 0;
      const leadSec = windupSec + flightSec;
      let incomingDps = 0;
      for (let i = 0; i < ctx.allyMinions.length; i++) {
        const am = ctx.allyMinions[i].e;
        if (am.target === e.id && am.atkMs > 0) incomingDps += (am.dmg || 0) / (am.atkMs / 1000);
      }
      const leadDmg = Math.min(effAd * 0.65, incomingDps * leadSec);
      if (e.hp - leadDmg > effAd * 1.02) continue;
      const prio = e.kind === 'super' ? 2 : e.kind === 'siege_bot' ? 1 : 0;
      if (!best || prio > bestPrio || (prio === bestPrio && e.hp < best.hp)) {
        best = e;
        bestPrio = prio;
      }
    }
    return best;
  }

  /** Priority enemy minion within reach (focuses Production Mechs & CI Siege Bots first, then lowest HP). */
  _farmTarget(ch, ctx, enemyTower, tanked) {
    let best = null;
    let bestPrio = -1;
    for (const { e, d } of ctx.enemyMinions) {
      if (d > ch.range + 300) continue;
      if (enemyTower && enemyTower.kind === 'tower' && !tanked && dist(e, enemyTower) <= TOWER.range + 40) continue;
      const prio = e.kind === 'super' ? 2 : e.kind === 'siege_bot' ? 1 : 0;
      if (!best || prio > bestPrio || (prio === bestPrio && e.hp < best.hp)) {
        best = e;
        bestPrio = prio;
      }
    }
    return best;
  }

  /** Jungler pre-spawn objective staging (rotates <= 15s before Golden Bug / CI Runner / THE DEADLINE spawns). */
  _stageUpcomingEpic(b, ch, ctx, now) {
    if (!this.k.useJungle || ctx.hp < 0.55 || this.plans[ch.team].defend) return false;
    const room = this.room;
    const st = room.state;
    const obj = parseObjectivesState(st);
    const soon = [];
    if (st.epicGoldenAt > now && st.epicGoldenAt - now <= EPIC_STAGE_BEFORE_MS) {
      soon.push({ id: 'golden', at: st.epicGoldenAt, spot: EPIC_SPOTS.golden });
    }
    if (!obj.heraldDone && !obj.heraldUp && obj.heraldAt > now && obj.heraldAt - now <= EPIC_STAGE_BEFORE_MS) {
      soon.push({ id: 'herald', at: obj.heraldAt, spot: EPIC_SPOTS[EPICS.herald.pit || 'deadline'] });
    }
    if (st.epicDeadlineAt > now && st.epicDeadlineAt - now <= EPIC_STAGE_BEFORE_MS) {
      soon.push({ id: 'deadline', at: st.epicDeadlineAt, spot: EPIC_SPOTS.deadline });
    }
    if (!soon.length) return false;
    // Finish current camp monster if it is nearly dead (< 25% HP).
    if (b.campId) {
      const camp = room.camps.get(b.campId);
      if (camp) {
        for (const uid of camp.unitIds) {
          const u = room.units.get(uid);
          if (u && u.alive && !u.resetting && hpPct(u) < 0.25 && dist(ch, u) <= 450) return false;
        }
      }
    }
    soon.sort((a, c) => a.at - c.at);
    const target = soon[0].spot;
    const home = FOUNTAIN[ch.team];
    const d = dist(target, home) || 1;
    const sx = target.x + (home.x - target.x) / d * 260;
    const sy = target.y + (home.y - target.y) / d * 260;
    this._maybePlaceWard(b, ch, ctx, now);
    this._move(b, ch, sx, sy);
    return true;
  }

  /** Proactive CCTV ward placement at verified river / pit / jungle spots (standard / advanced / expert). */
  _maybePlaceWard(b, ch, ctx, now) {
    if (!this.k.useWards || ch.dead || ch.recallUntil > 0) return false;
    if (now < (ch._wardCd || 0) || now < (b.nextWardCheckAt || 0)) return false;
    if (now < ch.stunnedUntil || ctx.hp < this.k.retreatHp) return false;
    b.nextWardCheckAt = now + 1500;
    const room = this.room;
    const st = room.state;
    const obj = parseObjectivesState(st);
    const upperHot = obj.heraldUp
      || (!obj.heraldDone && obj.heraldAt > now && obj.heraldAt - now <= 45000)
      || !!room._epicUnit('deadline')
      || (st.epicDeadlineAt > now && st.epicDeadlineAt - now <= 45000);
    const lowerHot = !!room._epicUnit('golden')
      || (st.epicGoldenAt > now && st.epicGoldenAt - now <= 45000);

    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; i < WARD_SPOTS.length; i++) {
      const spot = WARD_SPOTS[i];
      if (spot.side !== 'both' && spot.side !== ch.team) continue;
      const d = Math.hypot(spot.x - ch.x, spot.y - ch.y);
      if (d > WARD.castRange) continue;
      let covered = false;
      const wardSrc = room._visionUnits || room.units.values();
      for (const u of wardSrc) {
        if (u.alive && u.utype === 'ward' && u.team === ch.team && Math.hypot(u.x - spot.x, u.y - spot.y) <= 650) {
          covered = true;
          break;
        }
      }
      if (covered) continue;
      let score = 1.0;
      if (spot.tag === 'epic_upper') score = upperHot ? 3.0 : 1.0;
      else if (spot.tag === 'epic_lower') score = lowerHot ? 3.0 : 1.0;
      else if (spot.tag === 'river') score = 2.0;
      else if (spot.tag === 'jungle') score = 1.2;
      score -= d / 2000;
      if (score > bestScore) { bestScore = score; best = spot; }
    }
    if (!best) return false;
    if (room._doWard(b.sid, { x: best.x, y: best.y })) {
      b.nextWardCheckAt = now + (this.k.wardIntervalMs || 8000);
      return true;
    }
    return false;
  }

  /** 50ms-gated (advanced/expert) sidestep against incoming linear skillshots and delayed ground AoEs/shapes. */
  _checkDodge(b, ch, now) {
    if (!this.k.dodgeSkillshots || ch.dead) return false;
    if (now < ch.stunnedUntil || now < ch.rootedUntil || ch.knock || ch._charge || now < (ch.polyUntil || 0)) return false;
    if (now < (b.dodgeUntil || 0)) return true;
    if (now < (b.dodgeCdUntil || 0) || now < (b.nextDodgeCheckAt || 0)) return false;
    b.nextDodgeCheckAt = now + ((this.skillLevel === 'advanced' || this.skillLevel === 'expert') ? 50 : 100);
    const sk = this.room.skills;
    if (!sk) return false;
    const projs = sk.projectiles;
    const zones = sk.zones;
    const shapes = sk.shapes;
    if ((!projs || !projs.length) && (!zones || !zones.length) && (!shapes || !shapes.length)) return false;

    let threat = null;
    let bestTti = Infinity;
    // 1) Incoming linear projectiles (expanded 540px lookahead)
    if (projs && projs.length) {
      for (let i = 0; i < projs.length; i++) {
        const p = projs[i];
        if (!p || p.team === ch.team || b.seenProjs.has(p)) continue;
        const vx = ch.x - p.x;
        const vy = ch.y - p.y;
        const dx = p.dx;
        const dy = p.dy;
        const along = vx * dx + vy * dy;
        const maxAhead = Math.min(540, (p.left || 540) + 20);
        if (!(along > 0 && along <= maxAhead)) continue;
        if (p.owner && !this.room.canSee(ch.team, p.owner, now) && along > 260) continue;
        const perp = vx * (-dy) + vy * dx;
        const hitR = (p.half || 28) + CHAMP_RADIUS;
        if (Math.abs(perp) > hitR + 28) continue;
        const tti = along / Math.max(1, p.speed || 1000);
        if (tti < bestTti) {
          bestTti = tti;
          threat = { kind: 'proj', obj: p, perp, hitR };
        }
      }
    }
    // 2) Delayed ground circles (telegraphed AoE zones before detonation)
    if (zones && zones.length) {
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        if (!z || z.team === ch.team || z.at <= now || b.seenProjs.has(z)) continue;
        const dx = ch.x - z.x, dy = ch.y - z.y;
        const d = Math.hypot(dx, dy);
        const hitR = (z.r || 100) + CHAMP_RADIUS * 0.5;
        if (d > hitR + 18) continue;
        if (z.inner > 0 && d < z.inner - 20) continue; // safe donut center
        const tti = (z.at - now) / 1000;
        if (tti < bestTti) {
          bestTti = tti;
          threat = { kind: 'zone', obj: z, d, dx, dy, hitR };
        }
      }
    }
    // 3) Telegraphed cone / line / arc shapes before strike
    if (shapes && shapes.length) {
      for (let i = 0; i < shapes.length; i++) {
        const s = shapes[i];
        if (!s || s.team === ch.team || s.at <= now || b.seenProjs.has(s)) continue;
        if (sk._shapeF(s, ch) < 0) continue;
        const tti = (s.at - now) / 1000;
        if (tti < bestTti) {
          bestTti = tti;
          threat = { kind: 'shape', obj: s };
        }
      }
    }
    if (!threat) return false;
    b.seenProjs.add(threat.obj);
    if (Math.random() > (this.k.dodgeProb || 0)) return false;

    const inTowerNow = !!this._enemyTowerAt(ch.x, ch.y, ch.team, 20);
    const tryStep = (nx, ny, stepDist) => {
      const dest = clampToMap(ch.x + nx * stepDist, ch.y + ny * stepDist, CHAMP_RADIUS);
      const clip = clipMove(ch.x, ch.y, dest.x, dest.y, CHAMP_RADIUS);
      if (Math.hypot(clip.x - ch.x, clip.y - ch.y) < stepDist * 0.5) return false;
      if (!inTowerNow && this._enemyTowerAt(clip.x, clip.y, ch.team, 20)) return false;
      b.dodgeUntil = now + (this.k.dodgeHoldMs || 240);
      b.dodgeCdUntil = now + (this.k.dodgeCdMs || 1400);
      this._order(b, { type: 'move', x: clip.x, y: clip.y });
      return true;
    };

    if (threat.kind === 'proj') {
      const p = threat.obj;
      const prefSign = Math.abs(threat.perp) < 4 ? b.side : (threat.perp >= 0 ? 1 : -1);
      const stepDist = threat.hitR + 68;
      for (const sign of [prefSign, -prefSign]) {
        if (tryStep(-p.dy * sign, p.dx * sign, stepDist)) return true;
      }
      return false;
    }
    if (threat.kind === 'zone') {
      const z = threat.obj;
      let bx, by;
      if (threat.d > 6) {
        bx = threat.dx / threat.d;
        by = threat.dy / threat.d;
      } else {
        const home = FOUNTAIN[ch.team];
        const hd = Math.hypot(home.x - ch.x, home.y - ch.y) || 1;
        bx = (home.x - ch.x) / hd;
        by = (home.y - ch.y) / hd;
      }
      const stepDist = Math.max(95, Math.min(260, threat.hitR - threat.d + 72));
      const baseAng = Math.atan2(by, bx);
      for (const off of [0, 0.78, -0.78, 1.57, -1.57]) {
        const a = baseAng + off;
        if (tryStep(Math.cos(a), Math.sin(a), stepDist)) return true;
      }
      return false;
    }
    // shape (line / cone / arc)
    const s = threat.obj;
    const vx = ch.x - s.ox, vy = ch.y - s.oy;
    if (s.shape === 'line') {
      const perp = vx * (-s.dy) + vy * s.dx;
      const prefSign = Math.abs(perp) < 4 ? b.side : (perp >= 0 ? 1 : -1);
      const stepDist = (s.spec?.width || 80) * 0.5 + CHAMP_RADIUS + 68;
      for (const sign of [prefSign, -prefSign]) {
        if (tryStep(-s.dy * sign, s.dx * sign, stepDist)) return true;
      }
      return false;
    }
    // cone / arc: dodge perpendicular to caster->me axis (or away from origin)
    const vd = Math.hypot(vx, vy) || 1;
    const ux = vx / vd, uy = vy / vd;
    const cross = s.dx * uy - s.dy * ux;
    const prefSign = cross >= 0 ? 1 : -1;
    const stepDist = 140;
    for (const [nx, ny] of [[-uy * prefSign, ux * prefSign], [uy * prefSign, -ux * prefSign], [ux, uy]]) {
      if (tryStep(nx, ny, stepDist)) return true;
    }
    return false;
  }

  _jungle(b, ch, ctx, now) {
    const room = this.room;
    // Gank: score visible enemy laners by low HP, overextension, and ally support.
    if (!b.gankId && now >= b.nextGankAt && ch.level >= GANK_MIN_LEVEL && ctx.hp >= 0.58) {
      b.nextGankAt = now + rand(...GANK_EVERY_MS);
      let best = null, bestScore = 0;
      for (const e of room.champs.values()) {
        if (e.dead || e.team === ch.team || !room.canSee(ch.team, e, now)) continue;
        const d = dist(ch, e);
        if (d > 3200) continue;
        const underTower = this._enemyTowerAt(e.x, e.y, ch.team, 60);
        if (underTower && !(hpPct(e) <= DIVE_FOE_HP && ch.level >= DIVE_MIN_LEVEL)) continue;
        if (!e.isBot && room.matchMs(now) < this.k.gankGraceMs) continue; // let new humans learn their lane
        if (this._spareHuman(ch, e, now)) continue;
        const lowHpScore = (1 - hpPct(e)) * 1.4;
        const lane = nearestLane(e.x, e.y);
        const lp = lanePath(e.team, lane);
        const prog = lp ? lp.progressOf(e.x, e.y) / Math.max(1, lp.length) : 0;
        const pushedScore = prog > 0.52 ? 0.95 : 0;
        let allyHelpScore = 0;
        for (const a of room.champs.values()) {
          if (a.team === ch.team && !a.dead && a !== ch && hpPct(a) > 0.35 && dist(a, e) < 950) {
            allyHelpScore = 0.5;
            break;
          }
        }
        const distPenalty = d / 2800;
        const score = lowHpScore + pushedScore + allyHelpScore - distPenalty;
        if (score > bestScore) { bestScore = score; best = e; }
      }
      if (best && bestScore >= 0.65) { b.gankId = best.id; b.gankUntil = now + 9000; }
    }
    if (b.gankId) {
      const t = room.champs.get(b.gankId);
      if (!t || t.dead || now > b.gankUntil || (this._enemyTowerAt(t.x, t.y, ch.team, 80) && !(hpPct(t) <= DIVE_FOE_HP && ch.level >= DIVE_MIN_LEVEL)) || !room.canSee(ch.team, t, now)) {
        b.gankId = '';
      } else {
        this._offensiveCasts(b, ch, t, ctx, now);
        this._spellOffense(b, ch, t, ctx, now);
        this._attack(b, ch, t.id);
        return;
      }
    }
    // EP-05: from 2:00 a tanked siege beats farming camps.
    if (room.matchMs(now) >= SIEGE_FIRST_MS && ctx.hp > 0.5) {
      const lane = this._siegeLane(ch, SIEGE_ROAM_RANGE);
      if (lane) { b.campId = ''; b.lastMode = 'siege'; this._lane(b, ch, ctx, lane, now); return; }
    }
    // Clear our camps via deterministic 6-camp circuit.
    const camp = this.k.useJungle ? this._nextJungleCamp(b, ch) : this._pickCamp(b, ch, ctx);
    if (camp) {
      b.campId = camp.id;
      let target = null;
      for (const uid of camp.unitIds) {
        const u = room.units.get(uid);
        if (!u || !u.alive || u.resetting) continue;
        if (!target || (u.target === ch.id && target.target !== ch.id) || (u.target === target.target && u.hp < target.hp)) target = u;
      }
      if (target) {
        if (!room.canSee(ch.team, target, now)) {
          this._move(b, ch, camp.x, camp.y);
        } else {
          this._attack(b, ch, target.id);
          if (dist(ch, target) < 700) this._farmCasts(b, ch, target, ctx, now, 0.25);
        }
        return;
      }
    }
    b.campId = '';
    // Nothing up -> help siege a tanked enemy tower nearby, else the lane with the most pressure.
    this._lane(b, ch, ctx, this._siegeLane(ch) || this._busiestLane(ch.team), now);
  }

  _campAvailable(camp, ch) {
    if (!camp || camp.epic || camp.side !== ch.team) return false;
    let alive = 0;
    for (const uid of camp.unitIds) {
      const u = this.room.units.get(uid);
      if (u && u.alive && !u.resetting) alive++;
    }
    if (!alive) return false;
    for (const e of this.room.champs.values()) {
      if (!e.dead && e.team !== ch.team && Math.hypot(e.x - camp.x, e.y - camp.y) < 900 && this.room.canSee(ch.team, e)) return false;
    }
    if (camp.type === 'big' && ch.level < 3 && hpPct(ch) < 0.8) return false;
    return true;
  }

  /** Deterministic 6-camp jungle circuit with nearby same-quadrant efficiency check. */
  _nextJungleCamp(b, ch) {
    const room = this.room;
    if (b.campId) {
      const cur = room.camps.get(b.campId);
      if (this._campAvailable(cur, ch)) return cur;
      const curSuffix = b.campId.replace(/^(blue|red)_/, '');
      const curIdx = JUNGLE_CIRCUIT.indexOf(curSuffix);
      if (curIdx >= 0) b.campCircuitIdx = (curIdx + 1) % JUNGLE_CIRCUIT.length;
    }
    // Prefer an alive camp within 900 px in the current quadrant to avoid cross-mid travel.
    let nearCamp = null;
    let nearD = 900;
    for (let i = 0; i < JUNGLE_CIRCUIT.length; i++) {
      const camp = room.camps.get(`${ch.team}_${JUNGLE_CIRCUIT[i]}`);
      if (!this._campAvailable(camp, ch)) continue;
      const d = Math.hypot(camp.x - ch.x, camp.y - ch.y);
      if (d < nearD) { nearD = d; nearCamp = camp; }
    }
    if (nearCamp) return nearCamp;
    const start = b.campCircuitIdx || 0;
    for (let off = 0; off < JUNGLE_CIRCUIT.length; off++) {
      const idx = (start + off) % JUNGLE_CIRCUIT.length;
      const camp = room.camps.get(`${ch.team}_${JUNGLE_CIRCUIT[idx]}`);
      if (this._campAvailable(camp, ch)) {
        b.campCircuitIdx = idx;
        return camp;
      }
    }
    return null;
  }

  _pickCamp(b, ch, ctx) {
    const room = this.room;
    let best = null, bestScore = Infinity;
    for (const camp of room.camps.values()) {
      if (camp.epic || camp.side !== ch.team) continue;
      let alive = 0;
      for (const uid of camp.unitIds) { const u = room.units.get(uid); if (u && u.alive && !u.resetting) alive++; }
      if (!alive) continue;
      // Enemy champions camping it? Skip.
      let danger = false;
      for (const e of room.champs.values()) if (!e.dead && e.team !== ch.team && Math.hypot(e.x - camp.x, e.y - camp.y) < 900 && room.canSee(ch.team, e)) danger = true;
      if (danger) continue;
      // A big camp at low level with low HP is a bad idea.
      if (camp.type === 'big' && ch.level < 3 && hpPct(ch) < 0.8) continue;
      let score = Math.hypot(camp.x - ch.x, camp.y - ch.y);
      if (camp.id === b.campId) score -= 800;
      if (score < bestScore) { bestScore = score; best = camp; }
    }
    return best;
  }

  /** EP-05 r2: no (visible, alive) teammate of `e` within DIVE_ALONE_R. */
  _alone(e, now) {
    for (const c of this.room.champs.values()) {
      if (c === e || c.dead || c.team !== e.team) continue;
      if (Math.hypot(c.x - e.x, c.y - e.y) <= DIVE_ALONE_R && this.room.canSee(otherTeam(e.team), c, now)) return false;
    }
    return true;
  }

  /** EP-05: lane whose next enemy tower is tanked by our minions within SIEGE_HELP_RANGE of `ch`, else null. */
  _siegeLane(ch, range = SIEGE_HELP_RANGE) {
    let best = null, bestD = range;
    for (const lane of LANE_IDS) {
      for (const t of this._laneTowers[ch.team][lane].enemy) {
        const s = this.room.structs.get(t.id);
        if (!s || !s.alive) continue;
        const d = dist(ch, s);
        if (d < bestD && !s.invulnerable && this._towerTanked(s, ch.team)) { bestD = d; best = lane; }
        break;
      }
    }
    return best;
  }

  /** Lane where the enemy wave is deepest into our side. */
  _busiestLane(team) {
    const room = this.room;
    let best = 'mid', bestP = Infinity;
    for (const lane of LANE_IDS) {
      const path = lanePath(team, lane);
      for (const u of room.units.values()) {
        if (!u.alive || u.utype !== 'minion' || u.team === team || u.lane !== lane) continue;
        const p = path.progressOf(u.x, u.y);
        if (p < bestP) { bestP = p; best = lane; }
      }
    }
    return best;
  }

  _support(b, ch, ctx, now) {
    const room = this.room;
    let carry = null;
    for (const c of room.champs.values()) {
      if (c === ch || c.team !== ch.team || c.dead || room.inFountain(c) || c.recallUntil > 0) continue;
      const score = (c.role === 'bot' ? -5000 : 0) + dist(ch, c);
      if (!carry || score < carry.score) carry = { c, score };
    }
    if (!carry || dist(ch, carry.c) > 4500) { this._lane(b, ch, ctx, 'bot', now); return; }
    const c = carry.c;
    // Active peel: prioritize any enemy diving close to our carry.
    const diver = ctx.enemyChamps.find((e) => dist(e.e, c) <= 420 && !this._spareHuman(ch, e.e, now));
    if (diver) {
      this._offensiveCasts(b, ch, diver.e, ctx, now);
      if (dist(ch, diver.e) <= ch.range + 220 && !this._enemyTowerAt(diver.e.x, diver.e.y, ch.team, 40)) {
        this._attack(b, ch, diver.e.id);
        return;
      }
    }
    // Poke enemy champions that come close to the carry (mana permitting).
    const foe = ctx.enemyChamps.find((e) => e.d < ch.range + 180 && !this._enemyTowerAt(e.e.x, e.e.y, ch.team, 60) && !this._spareHuman(ch, e.e, now));
    if (foe && ctx.mana > 0.35) this._offensiveCasts(b, ch, foe.e, ctx, now);

    // Parallel / forward zoning stance when healthy and not outnumbered instead of hiding 170px behind ADC.
    const home = FOUNTAIN[ch.team];
    const dh = dist(c, home) || 1;
    const hux = (home.x - c.x) / dh, huy = (home.y - c.y) / dh; // vector toward own fountain
    const fwdX = -hux, fwdY = -huy;                             // vector up-lane toward enemy
    const perpX = -fwdY * b.side, perpY = fwdX * b.side;
    const lp = this._localPowers(ch.team, c.x, c.y, 1100);
    const canZone = ctx.hp > 0.55 && lp.ally >= lp.enemy * 0.85;
    let x, y;
    if (canZone) {
      const tankSupport = !ch.def.ranged || ch.def.role === 'Tank';
      const fwdOff = tankSupport ? 75 : 20;
      const latOff = tankSupport ? 80 : 105;
      x = c.x + fwdX * fwdOff + perpX * latOff;
      y = c.y + fwdY * fwdOff + perpY * latOff;
    } else {
      x = c.x + hux * 140 + perpX * 65;
      y = c.y + huy * 140 + perpY * 65;
    }
    const clamped = clampToMap(x, y, CHAMP_RADIUS);
    x = clamped.x; y = clamped.y;
    if (this._enemyTowerAt(x, y, ch.team, 50)) { this._lane(b, ch, ctx, c.role === 'bot' ? 'bot' : b.lane, now); return; }
    if (c.atkTarget && c.order?.type === 'attack') {
      const t = room._ent(c.atkTarget);
      if (t && t.etype === 'champ' && dist(ch, t) < ch.range + 220 && room.canSee(ch.team, t, now)) { this._attack(b, ch, t.id); return; }
    }
    this._move(b, ch, x, y);
  }

  // ───────────────────────── geometry helpers ─────────────────────────
  _precomputeLaneTowers() {
    const out = {};
    const structs = [...this.room.structs.values()];
    for (const team of ['blue', 'red']) {
      out[team] = {};
      for (const lane of LANE_IDS) {
        const path = lanePath(team, lane);
        const own = [], enemy = [];
        for (const s of structs) {
          const onLane = s.lane === lane || s.lane === 'base';
          if (!onLane || (s.kind !== 'tower' && s.kind !== 'inhibitor')) continue;
          const rec = { id: s.id, p: path.progressOf(s.x, s.y) };
          (s.team === team ? own : enemy).push(rec);
        }
        own.sort((a, b) => a.p - b.p);
        enemy.sort((a, b) => a.p - b.p);
        out[team][lane] = { own, enemy };
      }
    }
    return out;
  }

  /** Enemy (to `team`) tower covering (x, y), if any. */
  _enemyTowerAt(x, y, team, pad = 0) {
    for (const s of this.room.structs.values()) {
      if (!s.alive || s.kind !== 'tower' || s.team === team) continue;
      if (Math.hypot(s.x - x, s.y - y) <= TOWER.range + CHAMP_RADIUS + pad) return s;
    }
    return null;
  }

  _minionsNear(team, at, r) {
    let n = 0;
    const src = this.room._gridBuilt ? this.room._unitsNear(at.x, at.y, r + 60) : this.room.units.values();
    for (const u of src) if (u.alive && u.utype === 'minion' && u.team === team && dist(u, at) <= r) n++;
    return n;
  }

  /** Is the structure safe to siege (tower busy with >= 2 minions, or exposed Deploy Gate Inhibitor)? */
  _towerTanked(tower, team) {
    if (!tower) return false;
    if (tower.kind === 'inhibitor') {
      if (tower.invulnerable) return false;
      if (this._minionsNear(team, tower, BACKDOOR_RADIUS) > 0 || this.room._crunch) return true;
      const lp = this._localPowers(team, tower.x, tower.y, 1000);
      return lp.ally > lp.enemy * 1.3;
    }
    let n = 0;
    const src = this.room._gridBuilt ? this.room._unitsNear(tower.x, tower.y, TOWER.range + 90) : this.room.units.values();
    for (const u of src) {
      if (!u.alive || u.utype !== 'minion' || u.team !== team) continue;
      if (dist(u, tower) <= TOWER.range + u.radius) {
        n++;
        if (n >= 2) return true;
        if (tower.target === u.id && u.hp > u.maxHp * 0.5) return true;
      }
    }
    return false;
  }

  _towerShootingMe(ch) {
    for (const s of this.room.structs.values()) {
      if (s.alive && s.kind === 'tower' && s.team !== ch.team && s.target === ch.id) return s;
    }
    return null;
  }

  _nearestEnemyChamp(ch, r) {
    let best = null, bestD = r;
    for (const c of this.room.champs.values()) {
      if (c.dead || c.team === ch.team || !this.room.canSee(ch.team, c)) continue;
      const d = dist(ch, c);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  /** [x, y] `len` px from `ch` away from `from` (biased home), probing +/-35° and +/-70° fan rays to avoid walls. */
  _awayFrom(ch, from, len) {
    const home = FOUNTAIN[ch.team];
    let dx = ch.x - from.x, dy = ch.y - from.y;
    const d = Math.hypot(dx, dy) || 1;
    const hd = Math.hypot(home.x - ch.x, home.y - ch.y) || 1;
    dx = dx / d + (home.x - ch.x) / hd * 0.6;
    dy = dy / d + (home.y - ch.y) / hd * 0.6;
    const wantLen = Math.max(120, len);
    const baseAng = Math.atan2(dy, dx);
    const fanAngles = [0, 0.6109, -0.6109, 1.2217, -1.2217]; // 0, +/-35 deg, +/-70 deg
    let bestP = null;
    let bestScore = -Infinity;
    for (let i = 0; i < fanAngles.length; i++) {
      const off = fanAngles[i];
      const ang = baseAng + off;
      const cand = clampToMap(ch.x + Math.cos(ang) * wantLen, ch.y + Math.sin(ang) * wantLen, CHAMP_RADIUS);
      const clip = clipMove(ch.x, ch.y, cand.x, cand.y, CHAMP_RADIUS);
      const clearFrac = Math.hypot(clip.x - ch.x, clip.y - ch.y) / wantLen;
      const towerPen = this._enemyTowerAt(clip.x, clip.y, ch.team, 20) ? 2.0 : 0;
      const score = clearFrac + Math.cos(off) * 0.35 - towerPen;
      if (score > bestScore) {
        bestScore = score;
        bestP = clip;
      }
    }
    return bestP ? [bestP.x, bestP.y] : [ch.x, ch.y];
  }

  // ───────────────────────── orders ─────────────────────────
  _order(b, msg) { return this.room._doOrder(b.sid, msg); }

  _move(b, ch, x, y) {
    if (ch._attach) return false;
    if (Date.now() < (b.dodgeUntil || 0)) return false;
    const o = ch.order;
    if (o && o.type === 'move' && Math.hypot((o.rx ?? o.x) - x, (o.ry ?? o.y) - y) < 25) return true;
    if (!o && Math.hypot(ch.x - x, ch.y - y) < 30) return true; // already there (idle -> auto-attacks)
    return this._order(b, { type: 'move', x, y });
  }

  _attack(b, ch, id) {
    if (ch._attach) return false;
    if (Date.now() < (b.dodgeUntil || 0)) {
      const t = this.room._ent(id);
      if (!t || dist(ch, t) > ch.range + (t.radius || 0)) return false;
    }
    if (ch.order && ch.order.type === 'attack' && ch.order.id === id) return true;
    return this._order(b, { type: 'attack', id });
  }

  // ───────────────────────── chat + events ─────────────────────────
  _randomBot(filter) {
    const list = [...this.brains.values()].filter((b) => !filter || filter(b));
    return list.length ? pick(list) : null;
  }

  /** Post a chat line as bot `sid` after a short "typing" delay (globally rate-limited). */
  _say(sid, text, prob = 1, delayMs = null) {
    const b = this.brains.get(sid);
    if (!b || b.silent || !text) return false;
    const now = Date.now();
    if (now < this._chatAt || Math.random() > prob) return false;
    this._chatAt = now + rand(...BOT_CHAT_GAP_MS);
    this.room._later(delayMs ?? rand(500, 1500), () => {
      const ch = this.room.champs.get(sid);
      if (!ch || !this.brains.has(sid)) return;
      this.room._broadcastChat({ sid, name: ch.name, text, kind: 'bot' });
    });
    return true;
  }

  onMatchStart() {
    let i = 0;
    for (const b of this.brains.values()) {
      const ch = this.room.champs.get(b.sid);
      if (!ch || b.silent || Math.random() > 0.35 || i >= 2) continue;
      i++;
      const line = Math.random() < 0.5 ? ch.def.lines?.pick : pick(BOT_TEAM_LINES.start);
      this._chatAt = 0;
      this._say(b.sid, line, 1, rand(1500, 4000) + i * 1800);
    }
  }

  /**
   * EP-05: leave this HUMAN alone? Before the skill level's graceMs, or after its mercyDeaths deaths in
   * mercyMs (easy: 5:00 · 2 deaths in 3:00; hard: never) — unless they provoked this bot (hit it within PROVOKED_MS) or stand
   * under our tower. Bot-held seats (disconnected humans) are fair game.
   */
  _spareHuman(ch, e, now) {
    if (e.isBot || e.etype !== 'champ') return false;
    const hit = ch.damagers.get(e.id);
    if (hit && now - hit < PROVOKED_MS) return false;
    if (this._ownTowerAt(e.x, e.y, ch.team, 0)) return false;
    if (this.room.matchMs(now) < this.k.graceMs) return true;
    const log = this._humanDeaths.get(e.id);
    if (!log) return false;
    let n = 0;
    for (let i = 0; i < log.length; i++) if (now - log[i] < this.k.mercyMs) n++;
    return n >= this.k.mercyDeaths;
  }

  onChampDeath(victim, killer) {
    victim._pingGoal = null;
    victim._pingDanger = null;
    if (!victim.isBot) {
      const log = this._humanDeaths.get(victim.id) || [];
      log.push(Date.now());
      if (log.length > 4) log.shift();
      this._humanDeaths.set(victim.id, log);
    }
    const vb = this.brains.get(victim.id);
    if (vb) { vb.gankId = ''; vb.diveUntil = 0; }
    if (killer && this.brains.has(killer.id)) {
      const kb = this.brains.get(killer.id);
      if (kb.gankId === victim.id) kb.gankId = '';
      this._say(killer.id, Math.random() < 0.6 ? killer.def.lines?.kill : pick(BOT_TEAM_LINES.kill), 0.3);
    } else if (vb) {
      this._say(victim.id, Math.random() < 0.6 ? victim.def.lines?.death : pick(BOT_TEAM_LINES.death), 0.25);
    }
  }

  onLevelUp(_ch, _lv) { /* stats are recomputed by the room; nothing to do */ }
  onRecalled(_ch) { /* the next think shops + heals */ }

  onEpicSpawn(_id) {
    const b = this._randomBot((x) => !x.silent);
    if (b) this._say(b.sid, pick(BOT_TEAM_LINES.epicSpawn), 0.5, rand(1200, 2600));
  }

  onEpicKilled(id, team) {
    for (const t of ['blue', 'red']) if (this.plans[t].epic === id) this.plans[t].epic = null;
    if (!team) return;
    const b = this._randomBot((x) => !x.silent && this.room.champs.get(x.sid)?.team === team);
    if (b) this._say(b.sid, pick(BOT_TEAM_LINES.epicWon), 0.6);
  }

  onStructureDestroyed(s) {
    const winner = otherTeam(s.team);
    const b = this._randomBot((x) => !x.silent && this.room.champs.get(x.sid)?.team === (Math.random() < 0.6 ? winner : s.team));
    if (!b) return;
    const ch = this.room.champs.get(b.sid);
    const wonPool = (s.kind === 'inhibitor' && BOT_TEAM_LINES.inhibWon) ? BOT_TEAM_LINES.inhibWon : BOT_TEAM_LINES.towerWon;
    const lostPool = (s.kind === 'inhibitor' && BOT_TEAM_LINES.inhibLost) ? BOT_TEAM_LINES.inhibLost : BOT_TEAM_LINES.towerLost;
    this._say(b.sid, pick(ch.team === winner ? wonPool : lostPool), 0.45);
  }

  onMatchEnd(winner) {
    this._chatAt = 0;
    const w = this._randomBot((x) => !x.silent && this.room.champs.get(x.sid)?.team === winner);
    const l = this._randomBot((x) => !x.silent && this.room.champs.get(x.sid)?.team !== winner);
    if (w) this._say(w.sid, pick(BOT_TEAM_LINES.win), 1, rand(1200, 2500));
    this._chatAt = 0;
    if (l) this._say(l.sid, pick(BOT_TEAM_LINES.lose), 1, rand(2800, 4500));
  }

  // ───────────────────────── Experience Pass 1 ─────────────────────────
  /**
   * EP-04 (§3.3): bots vote YES on a rollback iff their team has lost more structures than the
   * enemy, or trails by ≥ VOTE_BOT_KILL_GAP kills — so one human can't throw a close game.
   */
  wantsRollback(team) {
    const room = this.room;
    let lost = 0, enemyLost = 0;
    for (const s of room.structs.values()) if (!s.alive) { if (s.team === team) lost++; else enemyLost++; }
    const st = room.state;
    const mine = team === 'blue' ? st.blueKills : st.redKills;
    const theirs = team === 'blue' ? st.redKills : st.blueKills;
    return lost > enemyLost || theirs - mine >= VOTE_BOT_KILL_GAP;
  }

  onRollbackVote(sid, yes) {
    this._chatAt = Math.min(this._chatAt, Date.now() + 400);
    this._say(sid, pick(yes ? BOT_TEAM_LINES.voteYes : BOT_TEAM_LINES.voteNo), 0.45, rand(300, 900));
  }

  /** EP-03: a human reconnected and got their laptop back (their brain is already removed). */
  onHandBack(sid) {
    const ch = this.room.champs.get(sid);
    if (!ch) return;
    const mate = this._randomBot((x) => !x.silent && this.room.champs.get(x.sid)?.team === ch.team);
    if (mate) this._say(mate.sid, fill(pick(BOT_TEAM_LINES.handback), { b: ch.name }), 0.6);
  }

  /** React to allied tactical pings on standard, advanced, and expert tiers (10 s per-team cooldown). */
  onTeamPing(team, payload, now = Date.now()) {
    if (this.skillLevel !== 'standard' && this.skillLevel !== 'advanced' && this.skillLevel !== 'expert') return;
    const plan = this.plans[team];
    if (!plan || !payload || now < (plan.pingCdUntil || 0)) return;
    const { kind, x, y } = payload;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (kind === 'assist' || kind === 'omw' || kind === 'push') {
      const limit = this.skillLevel === 'standard' ? 1 : 2;
      const cands = [];
      for (const b of this.brains.values()) {
        const ch = this.room.champs.get(b.sid);
        if (!ch || ch.dead || ch.team !== team || ch.recallUntil > 0 || hpPct(ch) <= 0.45) continue;
        if (this._enemyTowerAt(ch.x, ch.y, team, 0)) continue;
        const d = Math.hypot(ch.x - x, ch.y - y);
        if (d <= 1800) cands.push({ ch, d });
      }
      if (!cands.length) return;
      cands.sort((a, b) => a.d - b.d);
      const count = Math.min(limit, cands.length);
      for (let i = 0; i < count; i++) {
        cands[i].ch._pingGoal = { kind, x, y, until: now + 6000 };
        cands[i].ch._pingDanger = null;
      }
      plan.pingCdUntil = now + 10000;
    } else if (kind === 'danger') {
      let reacted = 0;
      for (const b of this.brains.values()) {
        const ch = this.room.champs.get(b.sid);
        if (!ch || ch.dead || ch.team !== team) continue;
        if (Math.hypot(ch.x - x, ch.y - y) <= 900) {
          ch._pingDanger = { x, y, until: now + 4000 };
          ch._pingGoal = null;
          reacted++;
        }
      }
      if (reacted > 0) plan.pingCdUntil = now + 10000;
    }
  }

  /** A human said something — maybe a bot answers (same rules as the arena bots). */
  onHumanChat(sid, text) {
    if (this.brains.has(sid) || !this.brains.size) return;
    const rule = BOT_TEAM_REPLIES.find((r) => r.re.test(text));
    if (!rule || Math.random() > 0.85) return;
    const human = this.room.champs.get(sid);
    const mate = this._randomBot((x) => !x.silent && this.room.champs.get(x.sid)?.team === human?.team)
      || this._randomBot((x) => !x.silent);
    if (!mate) return;
    this._chatAt = 0;
    this._say(mate.sid, pick(rule.lines), 1, rand(1200, 2800));
  }
}

// Exported for the harness / reviewers.
export const BOT_TUNING = {
  THINK_MS, RETREAT_HP, RETREAT_HP_OUTNUMBERED, FIGHT_MIN_HP, RECALL_GOLD_MIN, GROUP_AFTER_MS,
  GROUP_AFTER_TOWERS, EPIC_MIN_ALLIES, DEADLINE_MIN_AVG_LEVEL, GOLDEN_MIN_AVG_LEVEL,
};
