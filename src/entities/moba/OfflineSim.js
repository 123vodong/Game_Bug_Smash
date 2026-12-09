// OfflineSim — a TeamState-shaped world + a tiny local simulation so
// TeamModeScene runs with no server (`?scene=team&offline=1`, or the "play
// offline" button when the Team server is unreachable). It is NOT the real rules
// engine (that's server/game/moba/*) — just enough lanes, waves, towers, camps,
// bots, casts and messages to exercise every view, HUD and VFX path.
//
// Interface used by the scene:
//   state                          (phase, champions/units/structures as Maps, …)
//   receive(type, msg)             client → "server" messages (order, cast, buy, …)
//   update(dtMs)                   advance the world; emits via emit(type, payload)
//   debug(cmd, ...args)            harness helpers: level/gold/tp/kill/end/fight/ready/brawl/cast
//
// v2: walls (nav.js — champions follow findPath, everything else steps + pushOut),
// dashes clipMove, blinks nearestFree, knockback + wallStun, persistent zones,
// projectile fans (shared hit set), pets (unit kind 'pet', `owner` = champion key,
// untargetable, zap their owner's target), `at:'pet'` circles, buff petPct.
// v3: summoner spells (`spell {slot, x, y, id?}` -> `fx {k:'spell'}`; spellD/spellF/cdD/cdF,
// buff tags ghost / ignited), phases skip straight to playing (lobbyMs 0), optional
// `spells` [d, f] for the local champion and `allies` / `enemies` picks from an offline draft.
// v4: bushes + rough visibility (contract v4 §3.2). Champions get `inBush`; an entity in a
// bush is hidden from the other team unless one of that team's champions stands in the same
// bush or it attacked / cast within BUSH_REVEAL_MS. `clientState` is the local player's
// view (hidden enemies REMOVED, like the server's StateView); atk / fx involving a hidden
// entity are not emitted; bots + towers can't see / target hidden enemies; orders, target
// skills and ignite / smite at a hidden id are rejected (skillshots + AoE still hit).
import * as R from '../../../shared/moba/rules.js';
import { recordDamageLedger, recordCcLedger, buildDeathRecap } from '../../../shared/moba/recap.js';
import {
  CHAMPIONS, ROLE_ORDER, ROLE_PICKS, championPassive, skillDamageType, KIT_TUNING as K, resolveSkill, defaultStance, nextStance,
  CC_TUNING as CCT, CC_TYPES, CC_PRIORITY,
} from '../../../shared/moba/champions.js';
import { ITEMS, buyBlocker, itemStats, itemPassives, ownedActiveItem, recipePlan, smartBuyPlan, applyBuy, applySmartBuy } from '../../../shared/moba/items.js';
import { AUGMENT_LEVELS, AUGMENTS, rollAugmentChoices, rollSingleAugment } from '../../../shared/moba/augments.js';
import {
  STRUCTURES, CAMPS, EPIC_SPOTS, STRUCTURE_RADIUS, CHAMP_RADIUS, MINION_RADIUS, laneFor, unlockedBy, distToSeg,
} from '../../../shared/moba/map.js';
import { SPELLS, DEFAULT_SPELLS, ROLE_SPELLS, validSpellPair, spellCooldownMs, spellInitialCharges } from '../../../shared/moba/spells.js';
import { getBotLevelMeta, normalizeBotLevel, DEFAULT_BOT_LEVEL } from '../../../shared/moba/botLevels.js';
import { WORLD_5V5 } from './world.js';
import * as B1 from './OfflineBatch1.js';
import { B3Sim } from './OfflineBatch3.js';
import * as B2 from './OfflineBatch2.js';

const BOT_NAMES = ['Ada', 'Linus', 'Grace', 'Ken', 'Barbara', 'Dennis', 'Margaret', 'Guido', 'Bjarne', 'Yuki'];
const STREAK_LABELS = {
  3: 'is on a hot streak',
  5: 'is SHIPPING NONSTOP',
  7: 'is a 10x ENGINEER',
  10: 'replaced the whole team with AI',
};
const MULTI_KILL_META = {
  2: { cue: 'double', title: 'DOUBLE KILL', tag: '2x Hotfix', big: false },
  3: { cue: 'triple', title: 'TRIPLE KILL', tag: 'Sprint Hat-Trick', big: false },
  4: { cue: 'quadra', title: 'QUADRA KILL', tag: '4x Production Deploy', big: true },
  5: { cue: 'penta', title: 'PENTA KILL', tag: 'FULL REPO WIPE', big: true },
};
const PING_BOT_TIERS = new Set(['standard', 'advanced', 'expert']);
const JUNGLE_CIRCUIT = ['tj_small', 'tj_big', 'tj_medium', 'bj_medium', 'bj_big', 'bj_small'];
const EPIC_STAGE_BEFORE_MS = 15000;
const DUMMY_RESIST_STEPS = [0, 50, 100, 150, 200];
const SPAR_BOT_POOL = ['dev', 'pixel', 'zero', 'guard', 'lex', 'closer', 'wire'];
const WARD_SPOTS = [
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
const BOT_AI_CAPS = {
  beginner: { useJungle: false, useWards: false, wardIntervalMs: 0,     dodgeSkillshots: false, dodgeProb: 0,    dodgeHoldMs: 0,   dodgeCdMs: 0    },
  basic:    { useJungle: false, useWards: false, wardIntervalMs: 0,     dodgeSkillshots: false, dodgeProb: 0,    dodgeHoldMs: 0,   dodgeCdMs: 0    },
  standard: { useJungle: true,  useWards: true,  wardIntervalMs: 15000, dodgeSkillshots: false, dodgeProb: 0,    dodgeHoldMs: 0,   dodgeCdMs: 0    },
  advanced: { useJungle: true,  useWards: true,  wardIntervalMs: 8000,  dodgeSkillshots: true,  dodgeProb: 0.62, dodgeHoldMs: 240, dodgeCdMs: 1400 },
  expert:   { useJungle: true,  useWards: true,  wardIntervalMs: 4000,  dodgeSkillshots: true,  dodgeProb: 0.90, dodgeHoldMs: 300, dodgeCdMs: 900  },
};
const LANE_OF_ROLE = { top: 'top', mid: 'mid', bot: 'bot', support: 'bot', jungle: null };

function projectOnLane(path, x, y) {
  let acc = 0, bestP = 0, bestD = Infinity, total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y, segLen = Math.hypot(dx, dy);
    if (segLen > 1e-4) {
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (segLen * segLen)));
      const px = a.x + dx * t, py = a.y + dy * t;
      const d = Math.hypot(x - px, y - py);
      if (d < bestD) { bestD = d; bestP = acc + t * segLen; }
      acc += segLen;
    }
  }
  total = acc;
  return { p: bestP, dist: bestD, total };
}

function sampleLaneAt(path, progress) {
  let acc = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen > 1e-4 && acc + segLen >= progress) {
      const t = Math.max(0, Math.min(1, (progress - acc) / segLen));
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, wp: i + 1 };
    }
    acc += segLen;
  }
  const last = path[path.length - 1];
  return { x: last.x, y: last.y, wp: path.length };
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const ENEMY = { blue: 'red', red: 'blue' };
const PET_R = 18;
const isStruct = (e) => e.kind === 'tower' || e.kind === 'inhibitor' || e.kind === 'core';
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const SIM_STEP_MS = R.TICK_MS || 50; // 20 Hz simulation tick (matches server TICK_MS)
const MAX_CATCHUP_STEPS = 3;         // cap catch-up steps per frame so tab-switch never spirals
const GRID_CELL = 400;               // spatial hash grid cell size (px)
const MINION_LANE_CAP = 16;          // per team per lane cap (matches TeamRoom.js)
const MINION_TOTAL_CAP = 60;         // global lane minion cap (matches TeamRoom.js)
const MINION_SPACING = 48;
const MINION_RETARGET_MS = 250;
const MINION_CHAMP_AGGRO_MS = 2500;
const MINION_CHASE_RANGE = 700;
const TOWER_AGGRO_MS = 2000;
const TOWER_AGGRO_VICTIM_PAD = 200;
const TOWER_LOCKON_MS = 220;
const TOWER_IDLE_SCAN_MS = 100;
const CAST_BUFFER_MS = 180;
const FEEDER_GOLD_DEFAULT = [300, 260, 220, 170, 130, 100];
const WARD_KILL_GOLD = 30;
const WARD_KILL_XP = 30;
const WALL_LOS_SKIP_D2 = 140 * 140; // point-blank skip matching vision.js & TeamRoom.js
const WALL_LOS_R = 0.01;            // > 0 required by shared/moba/nav.js segWallBlocked() for poly/rect walls
const byDiag = (a, b) => (a.x + a.y) - (b.x + b.y);
function visionRadii() {
  const vr = R.VISION_RADIUS;
  return {
    champ: vr?.champ || 1150,
    tower: vr?.tower || 850,
    inhib: vr?.inhib || R.INHIBITOR?.sightRadius || 750,
    core: vr?.core || 1050,
    minion: vr?.minion || 650,
    ward: vr?.ward || R.WARD?.sightRadius || 750,
  };
}
function deadlineBuffCfg() {
  const b = R.EPICS?.deadline?.buff || {};
  return {
    ms: b.ms || 90000,
    ad: b.bonusAd ?? b.ad ?? 25,
    ap: b.bonusAp ?? b.ap ?? 40,
    recallMs: b.recallMs || 2000,
    auraRadius: b.minionAuraRadius ?? b.auraRadius ?? 900,
    structDmgPct: b.structDmgPct ?? 0.2,
    minionBuffPct: b.minionDmgPct ?? b.minionBuffPct ?? 0.4,
    minionResistPct: b.minionResistPct ?? b.minionDmgRedPct ?? 0.4,
    minionRangeBonus: b.minionRangeBonus ?? b.minionRangeAdd ?? 150,
  };
}
const HEAL_CHAMP_IDS = new Set(['ops', 'brew', 'closer', 'hira', 'ticket', 'indie']);
/** v6: multiply every numeric field of an amount spec (dmg / heal / shield) by k. */
const scaleAmt = (a, k) => { if (!a) return a; const o = {}; for (const key of Object.keys(a)) o[key] = a[key] * k; return o; };
/** Skill type -> OfflineSim method (ctx, dispatch). Mirrors the server's handler registry; add new primitives here. */
const KIT_HANDLERS = {
  place: '_place', rewind: '_rewind', summon: '_summon', reload: '_reloadStart',
  deliver: '_deliver', serve: '_serve', resolve: '_resolve', objcmd: '_objcmd',
  cone: '_cone', line: '_line', arc: '_arc', // v6.1 delivery shapes
  arena: '_b3Arena', grapple: '_b3Grapple', attach: '_b3Attach', // batch 3 (OfflineBatch3.js)
  charge: '_b2Charge', flight: '_b2Flight', // batch 2 (OfflineBatch2.js)
};
/** v6.1 CC spec key -> unit field (the CC_TYPES key equals the spec key). Handlers run in this order. */
const CC_FIELD = { airborne: 'airUntil', charm: 'charmUntil', fear: 'fearUntil', taunt: 'tauntUntil', blind: 'blindUntil', disarm: 'disarmUntil', suppress: 'suppressUntil', poly: 'polyUntil' };
const CC_KEYS = Object.keys(CC_FIELD);
/** CC_TYPES key -> field that makes the `cc:<tag>` buff tag active. */
const CC_TAG_FIELD = { ...CC_FIELD, untarget: '_untargetUntil', revive: '_reviveUntil', ground: 'groundUntil' };
/** v6.1: skill types whose `self{}` block is applied to the caster at cast start. */
const SELF_TYPES = new Set(['circle', 'zone', 'cone', 'line', 'arc']);
/** Smallest signed angle (rad) from a to b, in [-PI, PI]. */
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; return d; };

export class OfflineSim {
  constructor({ champ, name, emit, lobbyMs = 0, spells = null, allies = null, enemies = null, hat = '', world = null, sandbox = false, practiceGround = false, botLevel = DEFAULT_BOT_LEVEL }) {
    this.localId = 'me';
    this.botLevel = normalizeBotLevel(botLevel, DEFAULT_BOT_LEVEL);
    this._botCfg = { ...(BOT_AI_CAPS[this.botLevel] || BOT_AI_CAPS.beginner), ...getBotLevelMeta(this.botLevel) };
    this._emitRaw = emit; // unfiltered channel (gping goes to BOTH teams even when the caster is in fog)
    // 2026-11-25: the floor (size, fountains, bushes, nav). Story Mode passes its own; 5v5 = the Open Office.
    this.world = world || WORLD_5V5;
    this.nav = this.world.nav;
    // Visibility filter on everything sent to the local player (blue).
    this.emit = (type, m) => {
      if (type === 'atk') { const a = m.filter((x) => !this._hidId(x.f) && !this._hidId(x.t)); if (a.length) emit(type, a); return; }
      if (type === 'fx' && (this._hidId(m.sid) || this._hidId(m.id) || this._hidId(m.t))) return;
      emit(type, m);
    };
    this.t = Date.now();
    this._accMs = 0;
    this._simStepMs = SIM_STEP_MS;
    this._maxCatchup = MAX_CATCHUP_STEPS;
    this._fixedUpdateFn = OfflineSim.prototype.update;
    this._visTickId = 0;
    this._visBuckets = {
      blue: { champs: [], wards: [], drones: [], structs: [], gridObj: null },
      red:  { champs: [], wards: [], drones: [], structs: [], gridObj: null },
    };
    this._bushGrid = this._buildBushGrid();
    this._unitGrid = { cells: [], cols: 0, rows: 0, touched: [] };
    this._superUnits = { blue: [], red: [] };
    this._deadlineHolders = { blue: [], red: [] };
    this._sepList = [];
    this._tagBuf = [];
    this._queryBuf = [];
    this.sandbox = !!sandbox;
    this.practiceGround = this.sandbox && practiceGround;
    this.noCd = this.sandbox;    // Sandbox practice: 0s cooldowns for local player (toggleable)
    this.noMana = this.sandbox;  // Sandbox practice: 0 mana cost for local player (toggleable)
    this.godMode = this.sandbox; // Sandbox practice: 0 HP damage taken for local player (toggleable)
    this.towersInvuln = false;   // Sandbox practice: toggle structure invulnerability on demand
    this.dummyResist = { armor: 0, mr: 0 }; // Sandbox practice: Training Dummy AR/MR preset
    this.sparBotId = '';         // Sandbox practice: live enemy AI sparring champion id
    this._sparPoolIdx = 0;
    this._uid = 0;
    this._wave = 0;
    this._waveAt = 0;
    this._atk = [];
    this._timers = [];
    this._traps = [];
    this._objs = [];     // v6 placed objects (fx-only objects + obj units): see _objAdd
    this._objAt = 0;
    this.b3 = new B3Sim(this);
    this._firstBlood = false;
    this._crunchAnnounced = false;
    this._platesExpired = false;
    this._sprintStacks = { blue: 0, red: 0 };
    this._heraldAt = 0;
    this._heraldUp = false;
    this._heraldDone = false;
    this._activeProjs = [];
    this._lastEmoteAt = new Map();
    this._pingBucket = { tokens: R.PING_BUCKET_MAX ?? 4, lastRefill: this.t, lockedUntil: 0 };
    this._pingBotCdUntil = 0;
    this.state = {
      phase: 'lobby', lobbyEndsAt: this.t + lobbyMs, startedAt: 0, winner: '', blueKills: 0, redKills: 0,
      buffBlue: '', buffBlueUntil: 0, buffRed: '', buffRedUntil: 0, epicGoldenAt: 0, epicDeadlineAt: 0,
      botLevel: this.botLevel,
      objectivesJson: '',
      draftMode: R.DEFAULT_DRAFT_MODE || 'blind',
      draftJson: '',
      champions: new Map(), units: new Map(), structures: new Map(),
    };
    // The local player's view: hidden enemy champions / units are absent (rebuilt every update).
    this._visC = new Map(); this._visU = new Map();
    const st0 = this.state;
    this.clientState = new Proxy(st0, {
      get: (t, k) => (k === 'champions' ? (t.phase === 'ended' ? t.champions : this._visC) : k === 'units' ? this._visU : t[k]),
    });
    this._picks = { blue: Array.isArray(allies) ? allies : [], red: Array.isArray(enemies) ? enemies : [] };
    const me = this._addChamp('me', 'blue', CHAMPIONS[champ] ? champ : 'pixel', name || 'You', false);
    const sp = Array.isArray(spells) && validSpellPair(spells[0], spells[1]) ? spells : DEFAULT_SPELLS;
    me.spellD = sp[0]; me.spellF = sp[1];
    me.chargesD = spellInitialCharges(me.spellD); me.chargesF = spellInitialCharges(me.spellF);
    me.hat = typeof hat === 'string' ? hat.slice(0, 16) : ''; // EP-11 cosmetic (ChampionView renders it)
    for (const s of STRUCTURES) {
      const hp = s.kind === 'core' ? R.CORE.hp : s.kind === 'inhibitor' ? R.INHIBITOR.hp : R.TOWER.hp[s.tier];
      this.state.structures.set(s.id, {
        id: s.id, x: s.x, y: s.y, team: s.team, kind: s.kind, lane: s.lane, tier: s.tier,
        hp, maxHp: hp, alive: true, invulnerable: unlockedBy(s).length > 0, _req: unlockedBy(s), _atkAt: 0,
        targetId: '', _rampId: '', _rampCount: 0, _scanAt: 0,
        platesBroken: 0, platesActive: (s.kind === 'tower' && s.tier === 1),
        lastDamagedAt: 0, _respawnAt: 0, _warned15: false,
      });
    }
    this._syncObjectives();
    // AoV Tower Heal Relics behind each Tier-1 tower (60s respawn)
    this.state.relics = [];
    for (const s of STRUCTURES) {
      if (s.kind !== 'tower' || s.tier !== 1) continue;
      const core = STRUCTURES.find((x) => x.team === s.team && x.kind === 'core');
      const dx = core.x - s.x, dy = core.y - s.y, d = Math.hypot(dx, dy) || 1;
      this.state.relics.push({
        id: `relic_${s.id}`, team: s.team,
        x: Math.round(s.x + (dx / d) * 185), y: Math.round(s.y + (dy / d) * 185),
        upAt: 0,
      });
    }
  }

  // ───────────────────────── messages from the client ─────────────────────────
  receive(type, m = {}) {
    const me = this.state.champions.get(this.localId);
    if (type === 'hello') {
      this.emit('welcome', { serverNow: this.t, team: me.team, champ: me.champ });
      if (me) this.emit('shopUndo', { count: me._undoStack?.length || 0 });
      return;
    }
    if (type === 'startNow') { if (this.state.phase === 'lobby') this._start(); return; }
    if (type === 'chat') { this.emit('chat', { sid: this.localId, name: me.name, text: String(m.text || '').slice(0, 140) }); return; }
    if (type === 'statsReq') {
      if (this.state.phase === 'playing' || this.state.phase === 'ended') {
        this.emit('matchStats', this._buildMatchStats(this.state.phase === 'ended'));
      }
      return;
    }
    if (this.state.phase !== 'playing' || !me) return;
    if (type === 'ping') { this._handlePing(me, m); return; }
    if (type === 'emote') { this._handleEmote(me, m); return; }
    if (type === 'order') {
      if (this._orderLocked(me)) return; // v6.1: charm / fear / taunt / suppress / airborne drive the unit
      if (m.type === 'move' && Number.isFinite(m.x) && Number.isFinite(m.y)) {
        me.attackMove = null;
        me._aaWindup = null; // moving during AA windup cancels swing without burning full CD
        me._order = { type: 'move', ...this.world.clampToMap(m.x, m.y) };
        me.targetId = '';
      } else if (m.type === 'attack' && this._ent(m.id) && this._ent(m.id).kind !== 'pet' && !this._hidId(m.id)) {
        me.attackMove = null;
        if (me._aaWindup && me._aaWindup.tid !== m.id) me._aaWindup = null;
        me._order = { type: 'attack', id: m.id };
        me.targetId = m.id;
      } else if (m.type === 'attackMove' && Number.isFinite(m.x) && Number.isFinite(m.y)) {
        const pos = this.world.clampToMap(m.x, m.y);
        const prefer = m.prefer === 'objective' ? 'objective' : 'default';
        const objectivePriority = (m.objectivePriority === 'structure' || m.objectivePriority === 'minion')
          ? m.objectivePriority
          : '';
        me.attackMove = {
          x: pos.x,
          y: pos.y,
          cursorTarget: m.cursorTarget !== false,
          champsOnly: (prefer === 'objective' || !!objectivePriority) ? false : !!m.champsOnly,
          prefer,
          objectivePriority,
        };
        me._order = { type: 'attackMove', x: pos.x, y: pos.y };
        me.targetId = '';
      } else if (m.type === 'stop') {
        me.attackMove = null;
        me._aaWindup = null;
        me._bufferedCast = null;
        me._order = null;
        me.targetId = '';
      }
      this._cancelRecall(me);
    } else if (type === 'cast') this._cast(me, m);
    else if (type === 'useObj') this.b3.useObj(me, m);
    else if (type === 'upgrade') this._upgradeSkill(me, m?.slot);
    else if (type === 'active') this._useActiveItem(me);
    else if (type === 'ward') this._placeWard(me, m);
    else if (type === 'augmentPick') this._pickAugment(me, m?.id);
    else if (type === 'augmentReroll') this._rerollAugment(me, m?.slot);
    else if (type === 'spell') this._spell(me, m);
    else if (type === 'buy') this._buy(me, m?.item, !!m?.smart);
    else if (type === 'sell') this._sell(me, m?.slot);
    else if (type === 'undo') this._undo(me);
    else if (type === 'recall') this._recall(me);
    else if (type === 'switchChamp') this._switchChamp(me, m?.champ);
    else if (type === 'setNoCd') this._setNoCd(me, m?.enabled);
    else if (type === 'setNoMana') this._setNoMana(me, m?.enabled);
    else if (type === 'setGodMode') this._setGodMode(me, m?.enabled);
    else if (type === 'spawnDummy') this._spawnDummy(me);
    else if (type === 'clearDummies') this._clearDummies();
    else if (type === 'spawnEpic') { if (this.sandbox) this._sandboxSpawnEpic(m?.kind); }
    else if (type === 'spawnWave') { if (this.sandbox) this._sandboxSpawnWave(); }
    else if (type === 'setTowerInvuln') { if (this.sandbox) this._setTowerInvuln(m?.enabled); }
    else if (type === 'resetCd') { if (this.sandbox) this._sandboxResetCd(me); }
    else if (type === 'resetDps') { if (this.sandbox) this._sandboxResetDps(); }
    else if (type === 'setDummyResist') { if (this.sandbox) this._setDummyResist(m); }
    else if (type === 'spawnSparBot') { if (this.sandbox) this._spawnSparBot(me, m); }
    else if (type === 'clearSparBot') { if (this.sandbox) this._clearSparBot(); }
  }

  _setNoCd(me, enabled) {
    this.noCd = enabled !== false;
    if (this.noCd && me) this.debug('ready');
    return this.noCd;
  }

  _setNoMana(me, enabled) {
    this.noMana = enabled !== false;
    if (this.noMana && me) me.mana = me.maxMana;
    return this.noMana;
  }

  _setGodMode(me, enabled) {
    this.godMode = enabled !== false;
    if (this.godMode && me && !me.dead) me.hp = me.maxHp;
    return this.godMode;
  }

  _setTowerInvuln(enabled) {
    this.towersInvuln = enabled !== undefined ? !!enabled : !this.towersInvuln;
    this._refreshInvulnerability();
    this.emit('feed', { text: `Structures: ${this.towersInvuln ? 'INVULNERABLE' : 'LIVE'}`, color: '#f5b841' });
    return this.towersInvuln;
  }

  _sandboxResetCd(me) {
    if (!me) return false;
    this.debug('ready');
    if (me.dead) {
      this._respawn(me);
    } else {
      me.hp = me.maxHp;
      me.mana = me.maxMana;
    }
    this.emit('fx', { k: 'heal', x: Math.round(me.x), y: Math.round(me.y), r: 85 });
    return true;
  }

  _sandboxResetDps() {
    this.state.units.forEach((u) => {
      if (u.kind !== 'dummy') return;
      u.hp = u.maxHp;
      u._lastHitAt = 0;
      u._dmgLog = [];
      u._sessionTotal = 0;
      u._peakBurst3s = 0;
      u._hits = 0;
      u._byType = { physical: 0, magic: 0, true: 0 };
    });
    this.emit('dummyDps', {
      dummyId: '',
      dmg: 0,
      total: 0,
      dps: 0,
      peakBurst: 0,
      sessionTotal: 0,
      hits: 0,
      dmgType: 'physical',
      physPct: 0,
      magicPct: 0,
      truePct: 0,
      armor: this.dummyResist?.armor ?? 0,
      mr: this.dummyResist?.mr ?? 0,
      ts: this.t,
    });
    return true;
  }

  _setDummyResist(payload = {}) {
    const curAr = this.dummyResist?.armor ?? 0;
    const clampR = (v) => Math.max(0, Math.min(400, Math.round(Number(v) || 0)));
    let armor;
    let mr;
    if (typeof payload === 'number' && Number.isFinite(payload)) {
      armor = mr = clampR(payload);
    } else if (payload && (Number.isFinite(payload.armor) || Number.isFinite(payload.mr) || Number.isFinite(payload.resist))) {
      if (Number.isFinite(payload.resist) && !Number.isFinite(payload.armor) && !Number.isFinite(payload.mr)) {
        armor = mr = clampR(payload.resist);
      } else {
        armor = Number.isFinite(payload.armor) ? clampR(payload.armor) : clampR(payload.mr);
        mr = Number.isFinite(payload.mr) ? clampR(payload.mr) : armor;
      }
    } else {
      const idx = DUMMY_RESIST_STEPS.findIndex((v) => v > curAr);
      const next = idx >= 0 ? DUMMY_RESIST_STEPS[idx] : DUMMY_RESIST_STEPS[0];
      armor = mr = next;
    }
    this.dummyResist = { armor, mr };
    const newMaxHp = Math.round(10000 + ((armor + mr) * 0.5) * 50);
    let refDummy = null;
    this.state.units.forEach((u) => {
      if (!u.alive || u.kind !== 'dummy') return;
      u.armor = armor;
      u.mr = mr;
      u.maxHp = newMaxHp;
      u.hp = newMaxHp;
      if (!refDummy) refDummy = u;
    });
    const bt = refDummy?._byType || { physical: 0, magic: 0, true: 0 };
    const sumT = Math.max(1, (bt.physical || 0) + (bt.magic || 0) + (bt.true || 0));
    const hasHits = (refDummy?._hits || 0) > 0;
    this.emit('dummyDps', {
      dummyId: refDummy?.id || '',
      dmg: 0,
      total: 0,
      dps: 0,
      peakBurst: Math.round(refDummy?._peakBurst3s || 0),
      sessionTotal: Math.round(refDummy?._sessionTotal || 0),
      hits: refDummy?._hits || 0,
      dmgType: 'physical',
      physPct: hasHits ? Math.round(((bt.physical || 0) / sumT) * 100) : 0,
      magicPct: hasHits ? Math.round(((bt.magic || 0) / sumT) * 100) : 0,
      truePct: hasHits ? Math.round(((bt.true || 0) / sumT) * 100) : 0,
      armor,
      mr,
      ts: this.t,
    });
    this.emit('feed', { text: `Practice: Dummy Resist AR ${armor} / MR ${mr} (${newMaxHp} HP)`, color: '#a78bfa' });
    return this.dummyResist;
  }

  _isSafeSparPos(x, y, friendlyTeam) {
    if (this.practiceGround) return true;
    const ownF = this.world.fountain?.[friendlyTeam];
    if (ownF && Math.hypot(x - ownF.x, y - ownF.y) < R.FOUNTAIN_RADIUS + 120) return false;
    const minTower = R.TOWER.range + 120;
    for (const st of this.state.structures.values()) {
      if (st.alive && st.team === friendlyTeam && st.kind === 'tower') {
        if (Math.hypot(x - st.x, y - st.y) < minTower) return false;
      }
    }
    return true;
  }

  _spawnSparBot(me, opts = {}) {
    if (!me) return null;
    if (this.sparBotId) this._clearSparBot(true);
    let champId = opts && typeof opts.champ === 'string' && CHAMPIONS[opts.champ] ? opts.champ : '';
    if (!champId) {
      const candidates = SPAR_BOT_POOL.filter((id) => CHAMPIONS[id] && id !== me.champ);
      const pool = candidates.length ? candidates : Object.keys(CHAMPIONS).filter((id) => id !== me.champ);
      champId = pool[this._sparPoolIdx % pool.length] || 'dev';
      this._sparPoolIdx++;
    }
    const def = CHAMPIONS[champId];
    const team = ENEMY[me.team];
    const fl = Math.hypot(me._mvx || 0, me._mvy || 0);
    const dx = fl > 0.01 ? me._mvx / fl : 1;
    const dy = fl > 0.01 ? me._mvy / fl : 0;
    const raw = this.world.clampToMap(me.x + dx * 320, me.y + dy * 320);
    let pos = this.nav.nearestFree(raw.x, raw.y, CHAMP_RADIUS);
    // Keep Spar Bot safely outside friendly fountain and friendly tower fire on 5v5 maps.
    if (!this._isSafeSparPos(pos.x, pos.y, me.team)) {
      pos = this.nav.nearestFree(this.world.w * 0.5, this.world.h * 0.5, CHAMP_RADIUS);
    }
    const bot = this._addChamp('spar_bot', team, champId, `Spar ${def.name}`, true, def.lane || 'mid');
    bot._sparBot = true;
    bot._sparHome = { x: pos.x, y: pos.y };
    bot.x = pos.x;
    bot.y = pos.y;
    const targetLv = Math.max(1, Math.min(R.MAX_LEVEL, me.level || 3));
    bot.level = targetLv;
    bot.xp = R.XP_TABLE[targetLv - 1] || 0;
    bot.ranks = { q: 1, w: 1, e: 1, r: 0 };
    bot.skillPoints = Math.max(0, targetLv - 3);
    this._autoSpendSkills(bot);
    let itemBudget = 0;
    for (const iid of me.items || []) if (iid && ITEMS[iid]) itemBudget += ITEMS[iid].cost || 0;
    if (itemBudget > 0 && Array.isArray(def.build)) {
      let rem = itemBudget;
      let slot = 0;
      for (const iid of def.build) {
        if (slot >= R.INVENTORY_SLOTS) break;
        const item = ITEMS[iid];
        if (!item || bot.items.includes(iid) || buyBlocker(bot.items, iid)) continue;
        if (rem >= item.cost) {
          bot.items[slot++] = iid;
          rem -= item.cost;
        }
      }
    }
    bot.gold = Math.max(0, Math.round(me.gold || 0));
    this._recalc(bot, true);
    this._spawnPet(bot);
    this._placePet(bot);
    bot._thinkAt = this.t;
    this.sparBotId = bot.id;
    this._visC.set(bot.id, bot);
    this.emit('fx', { k: 'circle', x: Math.round(pos.x), y: Math.round(pos.y), r: 95, delay: 0, color: 0xff5e5e });
    this.emit('feed', { text: `Practice: spawned Spar AI (${def.name}, Lv ${bot.level})`, color: '#ff7b7b' });
    return bot;
  }

  _clearSparBot(silent = false) {
    const id = this.sparBotId || 'spar_bot';
    const bot = this.state.champions.get(id);
    this.sparBotId = '';
    if (!bot) return false;
    this._despawnPet(bot);
    this._kitDown(bot);
    this._objClearOwner(bot.id);
    this._traps = this._traps.filter((tp) => {
      if (tp.ownerId !== bot.id) return true;
      this.emit('fx', { k: 'trapEnd', tid: tp.tid });
      return false;
    });
    const me = this.state.champions.get(this.localId);
    if (me) {
      if (me.targetId === bot.id) me.targetId = '';
      if (me._order && me._order.id === bot.id) me._order = null;
    }
    this.state.champions.delete(bot.id);
    this._visC.delete(bot.id);
    if (!silent) this.emit('feed', { text: 'Practice: cleared Spar AI', color: '#ff7b7b' });
    return true;
  }

  _sandboxSpawnEpic(kind) {
    if (kind !== 'golden' && kind !== 'herald' && kind !== 'deadline') return false;
    const sp = R.EPICS[kind];
    if (!sp) return false;
    const st = this.state;
    const getPos = () => {
      if (this.practiceGround) {
        const cx = this.world.w / 2;
        const cy = this.world.h / 2;
        const rawX = Math.max(120, Math.min(this.world.w - 120, cx + 360));
        const rawY = Math.max(120, Math.min(this.world.h - 120, cy - 180));
        return this.nav.nearestFree(rawX, rawY, 60);
      }
      const pitKey = sp.pit || kind;
      return EPIC_SPOTS[pitKey] || EPIC_SPOTS[kind];
    };
    const pos = getPos();
    if (!pos) return false;
    // Shared upper pit mutual exclusion between CI Runner ('herald') and THE DEADLINE ('deadline')
    if (kind === 'herald') {
      const dl = this._epicUnit('deadline');
      if (dl) { dl.alive = false; st.units.delete(dl.id); }
      this._heraldDone = false;
    } else if (kind === 'deadline') {
      const hr = this._epicUnit('herald');
      if (hr) { hr.alive = false; st.units.delete(hr.id); }
      this._heraldUp = false;
      this._heraldDone = true;
    }
    const existing = this._epicUnit(kind);
    if (existing) {
      existing.hp = existing.maxHp;
      existing._aggro = '';
      existing._resetting = false;
      existing.x = pos.x;
      existing.y = pos.y;
      existing._home = { x: pos.x, y: pos.y };
      this.emit('fx', { k: 'circle', x: Math.round(pos.x), y: Math.round(pos.y), r: 130, delay: 0, color: 0xffd23f });
      this._syncObjectives();
      this.emit('feed', { text: `Practice: reset ${sp.title}`, color: '#ffd23f' });
      return true;
    }
    let spawned = null;
    if (this.practiceGround) {
      const sc = R.campScaleAt(this._matchMs(), true);
      const hp = Math.round(sp.hp * sc.hpMul);
      const dmg = Math.round(sp.dmg * sc.dmgMul);
      const id = this._addUnit({
        x: pos.x, y: pos.y, team: 'neutral', kind, hp,
        campId: kind === 'herald' ? 'herald' : '',
        spec: { ...sp, hp, dmg, range: 160, speed: 220 },
        home: { x: pos.x, y: pos.y },
      });
      spawned = st.units.get(id);
      if (kind === 'golden') st.epicGoldenAt = 0;
      else if (kind === 'herald') { this._heraldUp = true; this._heraldAt = 0; this._heraldDone = false; }
      else if (kind === 'deadline') st.epicDeadlineAt = 0;
    } else {
      spawned = this._spawnEpic(kind);
    }
    this._syncObjectives();
    if (spawned) {
      this.emit('fx', { k: 'circle', x: Math.round(spawned.x), y: Math.round(spawned.y), r: 140, delay: 0, color: 0xffd23f });
      this.emit('feed', { text: `Practice: spawned ${sp.title}`, color: '#ffd23f' });
    }
    return !!spawned;
  }

  _sandboxSpawnWave() {
    if (!this.practiceGround) {
      this._spawnWave();
      this._waveAt = this.t + R.WAVE_EVERY_MS;
      this.emit('feed', { text: 'Practice: spawned minion wave across all lanes', color: '#39c2ff' });
      return true;
    }
    const cx = this.world.w / 2;
    const cy = this.world.h / 2;
    const leftX = Math.max(180, cx - 520);
    const rightX = Math.min(this.world.w - 180, cx + 520);
    const bluePath = [{ x: leftX, y: cy }, { x: cx, y: cy }, { x: rightX, y: cy }];
    const redPath = [{ x: rightX, y: cy }, { x: cx, y: cy }, { x: leftX, y: cy }];
    for (const [team, path, dir] of [['blue', bluePath, 1], ['red', redPath, -1]]) {
      R.WAVE_COMPOSITION.forEach((k, i) => {
        const sp = R.MINIONS[k];
        const sx = Math.max(120, Math.min(this.world.w - 120, path[0].x - dir * i * 44));
        const sy = Math.max(120, Math.min(this.world.h - 120, cy + (i % 2 ? -22 : 22)));
        const pos = this.nav.nearestFree(sx, sy, 22);
        this._addUnit({ x: pos.x, y: pos.y, team, kind: k, hp: sp.hp, spec: { ...sp }, path });
      });
    }
    this.emit('feed', { text: 'Practice: spawned clash wave in arena', color: '#39c2ff' });
    return true;
  }

  _switchChamp(me, champId) {
    if (!me || !CHAMPIONS[champId]) return false;
    this._despawnPet(me);
    this._cancelRecall(me);
    this._traps = this._traps.filter((tp) => {
      if (tp.ownerId !== me.id) return true;
      this.emit('fx', { k: 'trapEnd', tid: tp.tid });
      return false;
    });
    const changing = me.champ !== champId;
    this._kitDown(me);
    this._objClearOwner(me.id);
    me.champ = champId;
    me.dead = false; me.respawnAt = 0;
    me.stunnedUntil = 0; me.rootedUntil = 0; me.slowUntil = 0; me.slowPct = 0; me.silencedUntil = 0; me._recast = {}; me._marks = {};
    me._dispUntil = 0; me._stealthUntil = 0; me._spellShieldUntil = 0;
    me._order = null; me._nav = null; me.targetId = ''; me.attackMove = null;
    me._aaWindup = null; me._bufferedCast = null;
    if (me._dmgLedger) me._dmgLedger.length = 0;
    if (me._ccLedger) me._ccLedger.length = 0;
    me._buffs = {}; me.shield = 0; me._shieldUntil = 0;
    me._ext = {}; me._droneId = null;
    this._kitInit(me);
    me._castCount = 0; me._cacheStacks = 0; me._swipeReady = false; me._cleaveReady = false;
    me.ranks = {
      q: Math.max(1, me.ranks?.q || 1),
      w: Math.max(1, me.ranks?.w || 1),
      e: Math.max(1, me.ranks?.e || 1),
      r: me.level >= R.ULT_UNLOCK_LEVEL ? Math.max(1, me.ranks?.r || 0) : (me.ranks?.r || 0),
    };
    this.debug('ready');
    this._recalc(me, true);
    this._spawnPet(me);
    if (changing) {
      const def = CHAMPIONS[champId];
      this.emit('announce', { title: `${def.name.toUpperCase()}`, sub: `${def.title || def.lane} - Offline Practice`, color: '#39c2ff' });
    }
    return true;
  }

  debug(cmd, a, b) {
    const me = this.state.champions.get(this.localId), st = this.state;
    if (cmd === 'level') { const before = me.level; me.level = Math.max(1, Math.min(R.MAX_LEVEL, a | 0)); me.xp = R.XP_TABLE[me.level - 1]; me.skillPoints = (me.skillPoints || 0) + Math.max(0, me.level - before); this._recalc(me, true); }
    else if (cmd === 'gold') me.gold += a | 0;
    else if (cmd === 'tp') { me.x = a; me.y = b; me._simX = me._prevX = me._interpX = a; me._simY = me._prevY = me._interpY = b; me._order = null; me.attackMove = null; me._aaWindup = null; }
    else if (cmd === 'kill') this._kill(me, null);
    else if (cmd === 'end') { st.phase = 'ended'; st.winner = a || 'blue'; this.emit('matchStats', this._buildMatchStats(true)); }
    else if (cmd === 'fight') { // pull a few red champions next to you
      let i = 0;
      st.champions.forEach((c) => { if (c.team === 'red' && i < 3) { c.x = me.x + 260 + i * 70; c.y = me.y - 120 + i * 90; c.dead = false; i++; } });
    }
    else if (cmd === 'ready') {
      me.cdQ = me.cdR = me.cdW = me.cdE = me.cdD = me.cdF = 0;
      me.chargesD = spellInitialCharges(me.spellD); me.chargesF = spellInitialCharges(me.spellF);
      me._spellRechD = me._spellRechF = me._spellCastCdD = me._spellCastCdF = 0;
      me._activeCd = 0; me._wardCd = 0;
      me.mana = me.maxMana;
    }
    else if (cmd === 'champ') return this._switchChamp(me, a);
    else if (cmd === 'noCd') return this._setNoCd(me, a);
    else if (cmd === 'noMana') return this._setNoMana(me, a);
    else if (cmd === 'godMode') return this._setGodMode(me, a);
    else if (cmd === 'spawnEpic') return this._sandboxSpawnEpic(a);
    else if (cmd === 'spawnWave') return this._sandboxSpawnWave();
    else if (cmd === 'towerInvuln') return this._setTowerInvuln(a);
    else if (cmd === 'resetDps') return this._sandboxResetDps();
    else if (cmd === 'setDummyResist') return this._setDummyResist(typeof a === 'object' ? a : (a !== undefined ? { armor: a, mr: b ?? a } : {}));
    else if (cmd === 'spawnSparBot') return this._spawnSparBot(me, typeof a === 'string' ? { champ: a } : (a || {}));
    else if (cmd === 'clearSparBot') return this._clearSparBot();
    else if (cmd === 'spell') {
      const K = a?.slot === 'f' ? 'F' : 'D';
      me['cd' + K] = 0; me['_spellCastCd' + K] = 0;
      if (SPELLS[me['spell' + K]]?.maxCharges > 1 && !(me['charges' + K] > 0)) me['charges' + K] = 1;
      this._spell(me, { slot: K.toLowerCase(), x: a?.x, y: a?.y, id: a?.id });
    }
    else if (cmd === 'cast') { const sl = String(a?.slot || 'q'); me['cd' + sl.toUpperCase()] = 0; me.mana = me.maxMana; this._cast(me, { slot: sl, x: a?.x, y: a?.y, id: a?.id }); }
    else if (cmd === 'brawl') { // all 10 champions into one fight at (a, b), level 8
      const x = Number.isFinite(a) ? a : 2100, y = Number.isFinite(b) ? b : 2500;
      let i = 0;
      st.champions.forEach((c) => {
        const q = this.nav.nearestFree(x + (i % 5) * 70 + (c.team === 'red' ? 260 : 0), y + Math.floor(i / 5) * 90, CHAMP_RADIUS);
        c.x = q.x; c.y = q.y; c.dead = false; c.level = 8; c.xp = R.XP_TABLE[7]; this._recalc(c, true); c._order = null; c._nav = null; i++;
        this._placePet(c);
      });
    }
    return true;
  }

  // ───────────────────────── world setup ─────────────────────────
  _addChamp(id, team, champId, name, isBot, role) {
    const def = CHAMPIONS[champId];
    const f = this.world.fountain[team];
    const c = {
      id, x: f.x + (Math.random() - 0.5) * 160, y: f.y + (Math.random() - 0.5) * 160, team, champ: champId, name, isBot,
      level: 3, xp: R.XP_TABLE[2], gold: R.START_GOLD, hp: 1, maxHp: 1, mana: 1, maxMana: 1, ad: 0, ap: 0, armor: 0, mr: 0, ms: 0, range: 0, as: 0,
      dead: false, respawnAt: 0, kills: 0, deaths: 0, assists: 0, cs: 0, items: ['', '', '', '', '', ''],
      _boughtAt: new Array(R.INVENTORY_SLOTS).fill(0), _undoStack: [],
      cdQ: 0, cdW: 0, cdE: 0, cdR: 0, skillPoints: 0, ranks: { q: 1, w: 1, e: 1, r: 0 },
      locked: true, spellD: (ROLE_SPELLS[role || def.lane] || DEFAULT_SPELLS)[0],
      spellF: (ROLE_SPELLS[role || def.lane] || DEFAULT_SPELLS)[1], cdD: 0, cdF: 0,
      chargesD: 0, chargesF: 0, _spellRechD: 0, _spellRechF: 0, _spellCastCdD: 0, _spellCastCdF: 0,
      stunnedUntil: 0, rootedUntil: 0, slowUntil: 0, slowPct: 0, shield: 0, buffs: '',
      recallUntil: 0, action: 'idle', action_seq: 0, targetId: '', hat: '',
      _order: null, _atkAt: 0, _role: role || def.lane, role: role || def.lane, _buffs: {}, _shieldUntil: 0, _thinkAt: 0, _coffeeUntil: 0,
      _ghostUntil: 0, _spMsUntil: 0, _spMsPct: 0, _ignite: null, _atkCount: 0, _tankStacks: 0, _tankUntil: 0, _lifelineCd: 0, _grievousUntil: 0,
      _streak: 0, _activeCd: 0, _stasisUntil: 0, _castCount: 0, _lastTargetId: '', _cacheStacks: 0, _swipeReady: false, _gradStacks: 0, _gradUntil: 0, _auditUntil: 0,
      _mrPen: 0, _manaRegen: 0, _ccChainCount: 0, _ccChainUntil: 0, _ccImmuneUntil: 0, _wardCd: 0, _stealthUntil: 0, _servoOverdriveUntil: 0, _prefetchUntil: 0,
      augments: [], augmentOffer: null, _augNextIdx: 0, _augCd: {}, _lastQAt: 0, _cleaveReady: false, _lastStandUntil: 0, _wasInBush: false,
      _bush: '', inBush: '',
      _dmgLedger: [],
      _ccLedger: [],
      _damagers: new Map(),
      _stats: { dmgChamps: 0, dmgStructs: 0, dmgTaken: 0, healShield: 0, wardsPlaced: 0, ccMs: 0 },
      _multiCount: 0, _multiUntil: 0,
      attackMove: null, _pingGoal: null, _pingDanger: null,
      _lastDamagedAt: 0, lastDamagedAt: 0, _soulCdUntil: 0, _soulMsUntil: 0, _soulMsOn: false,
      dodgeUntil: 0, _dodgeCdUntil: 0, _nextDodgeCheckAt: 0, _seenProjId: '', _dodgeSide: 0,
      _campCircuitIdx: 0, _nextGankAt: 0, _gankUntil: 0, _gankTargetId: '', _nextWardCheckAt: 0,
      _deathStreak: 0, _deadlineUntil: 0, _deadlineOn: false, _farmTickAt: 0,
      _aaWindup: null, _bufferedCast: null, _kiteUntil: 0, _botBought: new Set(),
      _visMask: 0, _visStamp: 0, _visStealth: 0,
      haste: 0,
    };
    c._simX = c._prevX = c._interpX = c.x;
    c._simY = c._prevY = c._interpY = c.y;
    this._kitInit(c);
    if (isBot) this._autoSpendSkills(c);
    c.chargesD = spellInitialCharges(c.spellD);
    c.chargesF = spellInitialCharges(c.spellF);
    this._recalc(c, true);
    this.state.champions.set(id, c);
    return c;
  }

  _recalc(c, full) {
    const def = CHAMPIONS[c.champ], b = def.base, g = def.growth, it = itemStats(c.items);
    const oldMax = c.maxHp;
    c.maxHp = Math.round(R.statAt(b.hp, g.hp, c.level) + it.hp);
    c.maxMana = Math.round(R.statAt(b.mana, g.mana, c.level) + it.mana);
    c.ad = Math.round((R.statAt(b.ad, g.ad, c.level) + it.ad + B1.bonusAd(c)) * B1.adMul(this, c)); // batch 1: Growth stacks (flat), adPct buffs
    c.ap = Math.round((b.ap + it.ap) * (1 + it.apPct));
    if ((c._deadlineUntil || 0) > this.t) {
      const dl = deadlineBuffCfg();
      c.ad += dl.ad;
      c.ap += dl.ap;
    }
    c.armor = Math.round(R.statAt(b.armor, g.armor, c.level) + it.armor);
    c.mr = Math.round(R.statAt(b.mr || 30, g.mr || 1.2, c.level) + (it.mr || 0));
    let msMul = 1, asBuff = 0;
    // v6: the buff object of a slot buff is stored at cast time (_bx) because stances / serve outcomes replace the base spec.
    const addBuff = (bf) => { if (!bf) return; msMul += bf.msPct || 0; asBuff += bf.as || 0; };
    for (const [tag, until] of Object.entries(c._buffs)) if (until > this.t) addBuff(c._bx?.[tag] || def.skills[tag]?.buff);
    for (const ex of Object.values(c._ext || {})) if (ex.until > this.t) addBuff(ex.buff);
    if (c._pkg) msMul += Object.values(def.skills).find((s) => s.pickup)?.pickup?.speedPct || 0;
    if (c._spMsUntil > this.t) msMul += c._spMsPct || 0;
    if (c.augments?.includes('ghost_protocol') && (this.t - (c._lastCombatAt || 0) >= 5000)) msMul += 0.15;
    c.ms = Math.round((b.ms + it.ms) * Math.max(0.4, msMul)); // negative msPct supported, floored at 40% speed
    c.range = b.range;
    const asExtra = ((c._prefetchUntil || 0) > this.t ? 0.2 : 0) + asBuff;
    c.as = +(R.statAt(b.as, g.as, c.level) * (1 + it.as + asExtra)).toFixed(3);
    c._haste = it.haste; c._ls = it.lifesteal; c._armorPen = it.armorPen || 0; c._mrPen = it.mrPen || 0; c._manaRegen = it.manaRegen || 0;
    B2.b2Recalc(this, c, def, b, g, it); // batch 2 stance mods
    this.b3.recalc(c);
    const sb = R.sprintBonusesFor(this._sprintStacks?.[c.team] || 0);
    if (sb.asPct) c.as = +(c.as * (1 + sb.asPct)).toFixed(3);
    if (sb.hastePct) c._haste = Math.min(R.MAX_HASTE_PCT, (c._haste || 0) + sb.hastePct);
    c.haste = c._haste || 0;
    if (sb.adPct) c.ad = Math.round(c.ad * (1 + sb.adPct));
    if (sb.apPct) c.ap = Math.round(c.ap * (1 + sb.apPct));
    if (sb.armorPct) c.armor = Math.round(c.armor * (1 + sb.armorPct));
    if (sb.mrPct) c.mr = Math.round(c.mr * (1 + sb.mrPct));
    if ((c._soulMsUntil || 0) > this.t) c.ms = Math.round(c.ms * (1 + R.RELEASE_SOUL.msPct));
    if (full) { c.hp = c.maxHp; c.mana = c.maxMana; } else if (c.maxHp > oldMax) c.hp += c.maxHp - oldMax;
  }

  _matchMs() {
    return this.state.startedAt > 0 ? Math.max(0, this.t - this.state.startedAt) : 0;
  }

  _teamLabel(team) {
    return R.TEAM_INFO?.[team]?.name || (team === 'blue' ? 'Startup' : 'MegaCorp');
  }

  _syncObjectives() {
    const obj = {
      b: this._sprintStacks.blue | 0,
      r: this._sprintStacks.red | 0,
      heraldAt: this._heraldAt || 0,
      heraldUp: !!this._heraldUp,
      heraldDone: !!this._heraldDone,
    };
    const inhibs = {};
    this.state.structures.forEach((s) => {
      if (s.kind === 'inhibitor' && !s.alive && s._respawnAt > 0) inhibs[s.id] = Math.round(s._respawnAt);
    });
    if (Object.keys(inhibs).length > 0) obj.inhibs = inhibs;
    const bounties = {};
    this.state.champions.forEach((ch) => {
      const g = R.shutdownBountyGold(ch._streak || 0);
      if (g > 0) bounties[ch.id] = g;
    });
    if (Object.keys(bounties).length > 0) obj.bounties = bounties;
    this.state.objectivesJson = JSON.stringify(obj);
  }

  _start() {
    const st = this.state;
    st.phase = 'playing'; st.startedAt = this.t;
    this._platesExpired = false;
    this._sprintStacks = { blue: 0, red: 0 };
    this._heraldAt = 0;
    this._heraldUp = false;
    this._heraldDone = false;
    this._activeProjs = [];
    st.structures.forEach((s) => {
      s.platesBroken = 0;
      s.platesActive = (s.kind === 'tower' && s.tier === 1);
      s.lastDamagedAt = 0;
      s._respawnAt = 0;
      s._warned15 = false;
    });
    if (this.practiceGround) {
      this._syncObjectives();
      this._startPracticeGround();
      return;
    }
    let bi = 0;
    for (const team of ['blue', 'red']) {
      // Offline draft picks first (TeamSelectScene): ids or { champ, name?, role?, spells? }.
      for (const p of this._picks[team] || []) {
        const n0 = [...st.champions.values()].filter((c) => c.team === team).length;
        const pid = typeof p === 'string' ? p : p?.champ;
        if (n0 >= R.TEAM_SIZE || !CHAMPIONS[pid] || [...st.champions.values()].some((c) => c.team === team && c.champ === pid)) continue;
        const bot = this._addChamp(`bot_${bi}`, team, pid, p?.name || BOT_NAMES[bi % BOT_NAMES.length], true, p?.role || CHAMPIONS[pid].lane);
        if (Array.isArray(p?.spells) && validSpellPair(p.spells[0], p.spells[1])) {
          bot.spellD = p.spells[0]; bot.spellF = p.spells[1];
          bot.chargesD = spellInitialCharges(bot.spellD); bot.chargesF = spellInitialCharges(bot.spellF);
        }
        bi++;
      }
      const members = [...st.champions.values()].filter((c) => c.team === team);
      const used = new Set(members.map((c) => c.champ)), roles = new Set(members.map((c) => c._role));
      let n = members.length;
      for (const role of ROLE_ORDER) {
        if (n >= R.TEAM_SIZE) break;
        if (roles.has(role)) continue;
        const free = ROLE_PICKS[role].filter((p) => !used.has(p) && CHAMPIONS[p]);
        const pick = free.length ? free[Math.floor(Math.random() * free.length)] : Object.keys(CHAMPIONS).find((p) => !used.has(p));
        used.add(pick); roles.add(role); n++;
        this._addChamp(`bot_${bi}`, team, pick, BOT_NAMES[bi % BOT_NAMES.length], true, role);
        bi++;
      }
    }
    this._ensureTeamJunglers();
    st.champions.forEach((c) => { if (c.isBot && !c._sparBot) this._botShop(c); });
    for (const camp of CAMPS) this._spawnCamp(camp);
    st.epicGoldenAt = this.t + R.EPICS.golden.firstSpawnMs;
    this._heraldAt = this.t + R.EPICS.herald.firstSpawnMs;
    st.epicDeadlineAt = this.t + R.EPICS.deadline.firstSpawnMs;
    this._syncObjectives();
    st.champions.forEach((c) => this._spawnPet(c));
    this._waveAt = this.t + 1500;
    this._updateBushes();
    this.emit('announce', { title: 'SHIP IT!', sub: 'Offline practice - bots fill every seat', color: '#ffd23f', big: true });
  }

  _startPracticeGround() {
    const st = this.state;
    st.structures.clear();
    st.relics = [];
    this._waveAt = Infinity;
    const me = st.champions.get(this.localId);
    const center = { x: this.world.w / 2, y: this.world.h / 2 };
    this.debug('tp', center.x - 155, center.y + 65);
    this.debug('level', 9);
    me.ranks = { q: 3, w: 2, e: 2, r: 1 };
    me.skillPoints = 0;
    this._spawnPet(me);
    const ally = this._addChamp('practice-ally', 'blue', 'ops', 'Đồng minh', false);
    Object.assign(ally, { x: center.x - 115, y: center.y - 235, hp: ally.maxHp * .6 });
    const target = this._addChamp('practice-enemy', 'red', 'guard', 'Địch tập', false);
    Object.assign(target, { x: center.x + 225, y: center.y - 117 });
    this._spawnDummy(me);
    this._updateBushes();
  }

  _addUnit(u) {
    const id = `u${++this._uid}`;
    this.state.units.set(id, {
      id, x: u.x, y: u.y, team: u.team, kind: u.kind, hp: u.hp, maxHp: u.hp, alive: true, hit_seq: 0, campId: u.campId || '',
      owner: u.owner || '',
      _lane: u.lane || '',
      _spec: u.spec, _path: u.path || null, _wp: 1, _atkAt: 0, _home: u.home || null, _aggro: '', _tgt: '',
      _retargetAt: 0, _forcedUntil: 0, _visMask: 0, _visStamp: 0,
    });
    return id;
  }

  _spawnWave() {
    this._wave++;
    const mul = Math.min(R.MINION_GROWTH_MAX, 1 + R.MINION_GROWTH_PER_WAVE * (this._wave - 1));
    const lanes = ['top', 'mid', 'bot'];
    // Enforce server wave caps (MINION_LANE_CAP = 16, MINION_TOTAL_CAP = 60) so stalled lanes never balloon unit counts.
    let totalMinions = 0;
    const perLane = {};
    for (const u of this.state.units.values()) {
      if (!u.alive || !R.MINIONS[u.kind] || u.team === 'neutral') continue;
      totalMinions++;
      if (u._lane) {
        const lk = `${u.team}_${u._lane}`;
        perLane[lk] = (perLane[lk] || 0) + 1;
      }
    }
    const room = Math.max(0, MINION_TOTAL_CAP - totalMinions);
    const capPerLane = Math.floor(room / (2 * lanes.length));
    if (capPerLane <= 0) return;
    for (const team of ['blue', 'red']) {
      const enemy = ENEMY[team];
      const downInhibs = lanes.filter((ln) => this.state.structures.get(`${enemy}_${ln}_inhib`)?.alive === false);
      const allDown = downInhibs.length === lanes.length;
      const flip = team === 'blue' ? 1 : -1;
      for (const lane of lanes) {
        const curLane = perLane[`${team}_${lane}`] || 0;
        if (curLane >= MINION_LANE_CAP) continue;
        const rawKinds = R.buildWaveKinds(this._wave, downInhibs.includes(lane), allDown);
        const allow = Math.min(rawKinds.length, capPerLane, MINION_LANE_CAP - curLane);
        if (allow <= 0) continue;
        const path = laneFor(team, lane), p0 = path[0], p1 = path[1];
        const d = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1, ux = (p1.x - p0.x) / d, uy = (p1.y - p0.y) / d;
        for (let i = 0; i < allow; i++) {
          const k = rawKinds[i];
          const sp = R.MINIONS[k];
          const back = i * MINION_SPACING;
          const side = (i % 2 ? 1 : -1) * 14 * flip;
          const pos = this.nav.nearestFree(p0.x - ux * back - uy * side, p0.y - uy * back + ux * side, Math.max(MINION_RADIUS, (sp.size || 44) * 0.5));
          this._addUnit({
            x: pos.x, y: pos.y, team, kind: k, lane, hp: Math.round(sp.hp * mul),
            spec: { ...sp, dmg: sp.dmg * mul }, path,
          });
        }
      }
    }
  }

  _spawnCamp(camp) {
    const sp = R.CAMPS[camp.type];
    const sc = R.campScaleAt(Math.max(0, this.t - (this.state.startedAt || this.t)), false);
    const hp = Math.round(sp.hp * sc.hpMul);
    const dmg = Math.round(sp.dmg * sc.dmgMul);
    const gold = Math.round(sp.gold * sc.rewardMul);
    const xp = Math.round(sp.xp * sc.rewardMul);
    for (let i = 0; i < sp.count; i++) {
      const a = (i / sp.count) * Math.PI * 2, r = sp.count > 1 ? 60 : 0;
      const x = camp.x + Math.cos(a) * r, y = camp.y + Math.sin(a) * r;
      this._addUnit({ x, y, team: 'neutral', kind: camp.type, hp, spec: { ...sp, hp, dmg, gold, xp, range: 110, speed: 260 }, campId: camp.id, home: { x, y } });
    }
  }

  _epicUnit(kind) {
    for (const u of this.state.units.values()) {
      if (u.alive && u.kind === kind) return u;
    }
    return null;
  }

  _spawnEpic(kind) {
    const sp = R.EPICS[kind];
    if (!sp) return null;
    const pitKey = sp.pit || kind;
    const p = EPIC_SPOTS[pitKey] || EPIC_SPOTS[kind];
    if (!p) return null;
    if (kind === 'deadline' && (this._heraldUp || this._epicUnit('herald'))) return null;
    const sc = R.campScaleAt(this._matchMs(), true);
    const hp = Math.round(sp.hp * sc.hpMul);
    const dmg = Math.round(sp.dmg * sc.dmgMul);
    const id = this._addUnit({
      x: p.x, y: p.y, team: 'neutral', kind, hp,
      campId: kind === 'herald' ? 'herald' : '',
      spec: { ...sp, hp, dmg, range: 160, speed: 220 },
      home: { ...p },
    });
    const u = this.state.units.get(id);
    if (kind === 'golden') {
      this.state.epicGoldenAt = 0;
    } else if (kind === 'herald') {
      this._heraldUp = true;
      this._heraldAt = 0;
      this._heraldDone = false;
      this._syncObjectives();
      this.emit('announce', {
        title: 'CI RUNNER HAS SPAWNED',
        sub: 'Upper river pit - deploys a tower-ramming Siege Bot',
        color: '#ff9800',
        cue: 'herald',
      });
      this.emit('fx', {
        k: 'heraldSpawn', id, x: Math.round(p.x), y: Math.round(p.y), team: 'neutral', lane: '',
      });
    } else if (kind === 'deadline') {
      this.state.epicDeadlineAt = 0;
    }
    return u;
  }

  _tickEpics(now) {
    if (this.practiceGround || this.state.phase !== 'playing') return;
    const st = this.state;
    const matchMs = this._matchMs();
    if (st.epicGoldenAt > 0 && now >= st.epicGoldenAt && !this._epicUnit('golden')) {
      this._spawnEpic('golden');
    }
    const despawnMs = R.EPICS.herald?.despawnMs || 780000;
    const graceMs = R.EPICS.herald?.combatGraceMs || 15000;
    if (!this._heraldDone && !this._heraldUp) {
      if (matchMs >= despawnMs) {
        this._heraldDone = true;
        this._heraldAt = 0;
        this._syncObjectives();
      } else if (this._heraldAt > 0 && now >= this._heraldAt) {
        this._spawnEpic('herald');
      }
    }
    if (this._heraldUp && !this._heraldDone && matchMs >= despawnMs) {
      const hu = this._epicUnit('herald');
      const inCombat = !!(hu && hu._aggro && !hu._resetting);
      if (!hu || !inCombat || matchMs >= despawnMs + graceMs) {
        if (hu) {
          hu.alive = false;
          hu.hp = 0;
          st.units.delete(hu.id);
        }
        this._heraldUp = false;
        this._heraldDone = true;
        this._heraldAt = 0;
        this._syncObjectives();
        this.emit('feed', {
          text: 'CI Runner recalled for scheduled maintenance - THE DEADLINE is arriving',
          color: '#ff9800',
        });
      }
    }
    if (st.epicDeadlineAt > 0 && now >= st.epicDeadlineAt && !this._heraldUp && !this._epicUnit('herald') && !this._epicUnit('deadline')) {
      this._spawnEpic('deadline');
    }
  }

  _deploySiegeBot(team, killer) {
    const st = this.state;
    const towerLanes = ['top', 'mid', 'bot'].filter((ln) => {
      for (const s of st.structures.values()) {
        if (s.team !== team && s.kind === 'tower' && s.lane === ln && s.alive) return true;
      }
      return false;
    });
    const inhibLanes = towerLanes.length ? [] : ['top', 'mid', 'bot'].filter((ln) => {
      for (const s of st.structures.values()) {
        if (s.team !== team && s.kind === 'inhibitor' && s.lane === ln && s.alive) return true;
      }
      return false;
    });
    const candidates = towerLanes.length ? towerLanes : (inhibLanes.length ? inhibLanes : ['top', 'mid', 'bot']);
    const ref = killer ? { x: killer.x, y: killer.y } : EPIC_SPOTS.deadline;
    let lane = candidates[0], bestD = Infinity;
    for (const ln of candidates) {
      const path = laneFor(team, ln);
      const proj = projectOnLane(path, ref.x, ref.y);
      if (proj.dist < bestD - 1e-3) { bestD = proj.dist; lane = ln; }
    }
    const path = laneFor(team, lane);
    const projRef = projectOnLane(path, ref.x, ref.y);
    const ownT3 = st.structures.get(`${team}_${lane}_3`);
    const ownT3P = ownT3 ? projectOnLane(path, ownT3.x, ownT3.y).p : 0;
    const enemyTowers = [...st.structures.values()]
      .filter((s) => s.team !== team && s.kind === 'tower' && s.lane === lane && s.alive)
      .sort((a, b) => a.tier - b.tier);
    const enemyInhib = st.structures.get(`${ENEMY[team]}_${lane}_inhib`);
    const frontStruct = enemyTowers[0] || (enemyInhib && enemyInhib.alive ? enemyInhib : null) || st.structures.get(`${ENEMY[team]}_core`);
    const enemyTwP = frontStruct ? projectOnLane(path, frontStruct.x, frontStruct.y).p : projRef.total;
    const padBack = frontStruct && frontStruct.kind === 'inhibitor' ? 260 : (R.TOWER.range + 160);
    const lo = Math.min(projRef.total, ownT3P + 150);
    const hi = Math.max(lo, enemyTwP - padBack);
    const clampedP = Math.max(lo, Math.min(hi, projRef.p));
    const sampled = sampleLaneAt(path, clampedP);
    const pos = this.nav.nearestFree(sampled.x, sampled.y, R.CI_BOT.radius);
    const hp = Math.round(R.CI_BOT.hp * R.campScaleAt(this._matchMs(), true).hpMul);
    const id = this._addUnit({
      x: pos.x, y: pos.y, team, kind: 'siege_bot', hp, owner: killer?.id || '',
      spec: { ...R.CI_BOT, hp }, path,
    });
    const u = st.units.get(id);
    if (u) {
      u.lane = lane;
      u._wp = sampled.wp;
      u.radius = R.CI_BOT.radius;
      u.chargeState = 'idle';
      u.chargeTargetId = '';
      u.chargeAt = 0;
      u.chargeCdUntil = 0;
      u.stunnedUntil = 0;
      u.rootedUntil = 0;
    }
    this.emit('announce', {
      title: `${this._teamLabel(team).toUpperCase()} DEPLOYED CI RUNNER`,
      sub: `Pushing ${lane.toUpperCase()} lane - charging enemy towers`,
      color: R.TEAM_INFO[team]?.css || (team === 'blue' ? '#39c2ff' : '#ff5e5e'),
      team,
      cue: 'herald',
    });
    this.emit('fx', {
      k: 'heraldSpawn',
      id,
      x: Math.round(pos.x),
      y: Math.round(pos.y),
      team,
      lane,
    });
    return u;
  }

  _tickSiegeBot(u, dt) {
    const t = this.t, st = this.state, sp = u._spec || R.CI_BOT;
    if ((u.stunnedUntil || 0) > t || (u.suppressUntil || 0) > t || (u.airUntil || 0) > t) {
      if (u.chargeState === 'windup') {
        u.chargeState = 'idle';
        u.chargeTargetId = '';
        u.chargeCdUntil = t + 2000;
      }
      return;
    }
    if (u.chargeState === 'windup') {
      const tw = st.structures.get(u.chargeTargetId);
      if (!tw || !tw.alive || tw.invulnerable) {
        u.chargeState = 'idle';
        u.chargeTargetId = '';
        return;
      }
      if (t >= (u.chargeAt || 0)) u.chargeState = 'dash';
      return;
    }
    if (u.chargeState === 'dash') {
      const tw = st.structures.get(u.chargeTargetId);
      if (!tw || !tw.alive || tw.invulnerable) {
        u.chargeState = 'idle';
        u.chargeTargetId = '';
        return;
      }
      const dx = tw.x - u.x, dy = tw.y - u.y, d = Math.hypot(dx, dy) || 1;
      const step = Math.min(d, (R.CI_BOT.chargeDashSpeed || 780) * dt);
      const next = this.world.clampToMap(u.x + (dx / d) * step, u.y + (dy / d) * step);
      u.x = next.x; u.y = next.y;
      if (dist(u, tw) <= STRUCTURE_RADIUS.tower + (u.radius || R.CI_BOT.radius) + 18) {
        const slamDmg = Math.round(R.CI_BOT.slamBaseDmg + tw.maxHp * R.CI_BOT.slamTowerMaxHpPct);
        this._damage(tw, slamDmg, u, false, true, 'true', {
          kind: 'siege_slam', slot: 'siege_slam', label: R.CI_BOT.name, bypassBackdoor: true,
        });
        st.champions.forEach((c) => {
          if (c.dead || c.team === u.team) return;
          if (dist(c, tw) <= R.CI_BOT.slamSplashRadius) {
            this._damage(c, R.CI_BOT.slamSplashDmg, u, false, false, 'physical', {
              kind: 'siege_slam', slot: 'siege_slam', label: R.CI_BOT.name,
            });
            if (!c.dead) this._knock(c, tw.x, tw.y, R.CI_BOT.slamKnockbackPx, 0);
          }
        });
        this.emit('fx', {
          k: 'heraldSlam',
          id: u.id,
          x: Math.round(u.x),
          y: Math.round(u.y),
          tx: Math.round(tw.x),
          ty: Math.round(tw.y),
          team: u.team,
          r: R.CI_BOT.slamSplashRadius,
          dmg: slamDmg,
        });
        u.hp = Math.max(0, u.hp - Math.round(u.maxHp * R.CI_BOT.slamSelfHpCostPct));
        if (u.hp <= 0) {
          this._kill(u, null);
          return;
        }
        u.chargeState = 'idle';
        u.chargeTargetId = '';
        u.chargeCdUntil = t + R.CI_BOT.chargeCdMs;
      }
      return;
    }
    // State 'idle': scan for vulnerable enemy tower within chargeRange (rams towers only; Inhibitors & Core use melee attacks)
    if (t >= (u.chargeCdUntil || 0) && t >= (u.rootedUntil || 0)) {
      let bestTw = null, bestD = R.CI_BOT.chargeRange;
      for (const s of st.structures.values()) {
        if (!s.alive || s.invulnerable || s.team === u.team || s.kind !== 'tower') continue;
        const d = dist(u, s);
        if (d < bestD) { bestD = d; bestTw = s; }
      }
      if (bestTw) {
        u.chargeState = 'windup';
        u.chargeTargetId = bestTw.id;
        u.chargeAt = t + R.CI_BOT.chargeWindupMs;
        this.emit('fx', {
          k: 'heraldCharge',
          id: u.id,
          x: Math.round(u.x),
          y: Math.round(u.y),
          tx: Math.round(bestTw.x),
          ty: Math.round(bestTw.y),
          team: u.team,
          durMs: R.CI_BOT.chargeWindupMs,
        });
        return;
      }
    }
    // Standard lane push targeting: vulnerable structure in melee reach -> enemy minions -> enemy champions
    const reachBase = sp.range || R.CI_BOT.range;
    let target = null;
    let bestSd = Infinity;
    for (const s of st.structures.values()) {
      if (!s.alive || s.invulnerable || s.team === u.team) continue;
      const d = dist(u, s);
      if (d <= reachBase + this._radius(s) + 30 && d < bestSd) { bestSd = d; target = s; }
    }
    if (!target) {
      target = this._nearestEnemy(u, R.MINION_AGGRO_RANGE, false);
      if (target && isStruct(target) && target.invulnerable) target = null;
    }
    u._tgt = target ? target.id : '';
    if (target) {
      const reach = reachBase + this._radius(target);
      if (dist(u, target) > reach) {
        if (t >= (u.rootedUntil || 0)) this._stepNav(u, target, sp.speed || R.CI_BOT.speed, dt);
      } else if (t >= (u._atkAt || 0)) {
        u._atkAt = t + (sp.atkMs || R.CI_BOT.atkMs);
        this._attack(u, target, sp.dmg || R.CI_BOT.dmg, false);
      }
    } else if (u._path && t >= (u.rootedUntil || 0)) {
      const wp = u._path[Math.min(u._wp, u._path.length - 1)];
      if (this._stepNav(u, wp, sp.speed || R.CI_BOT.speed, dt) && u._wp < u._path.length) u._wp++;
      if (u._wp >= u._path.length) {
        const core = st.structures.get(`${ENEMY[u.team]}_core`);
        if (core) this._stepNav(u, core, sp.speed || R.CI_BOT.speed, dt);
      }
    }
  }

  // ───────────────────────── pets ─────────────────────────
  _petOf(c) { return c._petId ? this.state.units.get(c._petId) || null : null; }
  _spawnPet(c) {
    const pet = CHAMPIONS[c.champ]?.pet;
    if (!pet || pet.summonOnly || c.dead || this._petOf(c)) return; // summonOnly pets (Scout Drone) never auto-spawn
    const f = this.world.fountain[c.team];
    const q = this.nav.nearestFree(c.x + (f.x < c.x ? -1 : 1) * 60, c.y + (f.y < c.y ? -1 : 1) * 60, PET_R);
    c._petId = this._addUnit({ x: q.x, y: q.y, team: c.team, kind: 'pet', hp: 1, owner: c.id, spec: { ...pet } });
  }
  _placePet(c) { const u = this._petOf(c); if (u) { const q = this.nav.nearestFree(c.x - 70, c.y + 40, PET_R); u.x = q.x; u.y = q.y; } }
  _despawnPet(c) {
    const u = this._petOf(c);
    c._petId = null;
    if (!u) return;
    u.alive = false;
    const id = u.id;
    this._timers.push([this.t + 600, () => this.state.units.delete(id)]);
  }
  /** Follow ~`follow` px behind the owner; zap the owner's target / last enemy champion hit. */
  _petTick(u, dt) {
    const c = this.state.champions.get(u.owner);
    if (!c || c.dead) { if (c) this._despawnPet(c); else { u.alive = false; this.state.units.delete(u.id); } return; }
    const sp = u._spec, t = this.t;
    if (dist(u, c) > R.PET_LEASH) { const q = this.nav.nearestFree(c.x, c.y + 40, PET_R); u.x = q.x; u.y = q.y; }
    const mvx = c._mvx || (c.team === 'blue' ? 1 : -1), mvy = c._mvy || 0;
    const goal = { x: c.x - mvx * (sp.follow || 110) - mvy * 30, y: c.y - mvy * (sp.follow || 110) + mvx * 30 };
    if (dist(u, goal) > 24) this._step(u, goal, c.ms * R.PET_SPEED_MUL, dt);
    const q = this.nav.pushOut(u.x, u.y, PET_R); u.x = q.x; u.y = q.y;
    let tgt = c._order?.type === 'attack' ? this._ent(c._order.id) : null;
    if (!this._alive(tgt) || tgt.team === c.team || tgt.kind === 'pet') tgt = null;
    if (!tgt && c._lastChampHit && t - c._lastChampHit.t <= R.PET_OWNER_HIT_MEMORY_MS) {
      const e = this.state.champions.get(c._lastChampHit.id);
      if (this._alive(e) && e.team !== c.team) tgt = e;
    }
    if (!tgt || t < u._atkAt || dist(u, tgt) > (sp.range || 300) + this._radius(tgt)) return;
    let pct = 0;
    for (const [slot, until] of Object.entries(c._buffs)) if (until > t) pct += (c._bx?.[slot] || CHAMPIONS[c.champ].skills[slot]?.buff)?.petPct || 0;
    const od = (c._servoOverdriveUntil || 0) > t;
    u._atkAt = t + (sp.atkMs || 1000) / (1 + pct + (od ? 0.45 : 0));
    this.emit('fx', { k: 'petatk', id: u.id, t: tgt.id });
    this._damage(tgt, R.scaledAmount(sp.dmg, c.level, c.ad, c.ap, c.maxHp) * (1 + pct + (od ? 0.35 : 0)), c, true, false, 'magic', { slot: 'pet', kind: 'skill', label: sp.name || 'Pet' });
  }

  _tickTraps(now) {
    if (!this._traps.length) return;
    const keep = [];
    for (const tr of this._traps) {
      if (now >= tr.until || !this._alive(tr.owner)) {
        this.emit('fx', { k: 'trapEnd', tid: tr.tid });
        continue;
      }
      if (now < tr.armedAt) { keep.push(tr); continue; }
      let vic = null;
      for (const c of this.state.champions.values()) {
        if (!c.dead && c.team !== tr.team && dist(c, tr) <= tr.r + CHAMP_RADIUS * 0.5) { vic = c; break; }
      }
      if (!vic) {
        for (const u of this.state.units.values()) {
          if (u.alive && !u.resetting && u.team !== tr.team && u.kind !== 'pet' && dist(u, tr) <= tr.r + (u.radius || 22) * 0.5) { vic = u; break; }
        }
      }
      if (vic) {
        this.emit('fx', { k: 'trapEnd', tid: tr.tid });
        this.emit('fx', { k: 'circle', x: Math.round(tr.x), y: Math.round(tr.y), r: tr.r, delay: 0, color: tr.color });
        tr.onHit(vic);
      } else keep.push(tr);
    }
    this._traps = keep;
  }

  _buildBushGrid() {
    const w = this.world?.w || 6000, h = this.world?.h || 6000;
    const cols = Math.max(1, Math.ceil(w / GRID_CELL));
    const rows = Math.max(1, Math.ceil(h / GRID_CELL));
    const cells = Array.from({ length: cols * rows }, () => []);
    const bushes = this.world?.bushes || [];
    for (let i = 0; i < bushes.length; i++) {
      const b = bushes[i];
      let minX, maxX, minY, maxY;
      if (b.kind === 'circle') {
        const r = b.r || 0;
        minX = b.x - r; maxX = b.x + r; minY = b.y - r; maxY = b.y + r;
      } else {
        const hw = (b.w || 0) * 0.5;
        minX = Math.min(b.x1, b.x2) - hw; maxX = Math.max(b.x1, b.x2) + hw;
        minY = Math.min(b.y1, b.y2) - hw; maxY = Math.max(b.y1, b.y2) + hw;
      }
      const x0 = Math.max(0, (minX / GRID_CELL) | 0);
      const x1 = Math.min(cols - 1, (maxX / GRID_CELL) | 0);
      const y0 = Math.max(0, (minY / GRID_CELL) | 0);
      const y1 = Math.min(rows - 1, (maxY / GRID_CELL) | 0);
      for (let cy = y0; cy <= y1; cy++) {
        const rowOff = cy * cols;
        for (let cx = x0; cx <= x1; cx++) cells[rowOff + cx].push(b);
      }
    }
    return { cols, rows, cells };
  }

  _bushAtFast(x, y) {
    const bg = this._bushGrid;
    if (!bg) return this.world.bushAt(x, y) || '';
    let cx = (x / GRID_CELL) | 0;
    let cy = (y / GRID_CELL) | 0;
    if (cx < 0) cx = 0; else if (cx >= bg.cols) cx = bg.cols - 1;
    if (cy < 0) cy = 0; else if (cy >= bg.rows) cy = bg.rows - 1;
    const list = bg.cells[cy * bg.cols + cx];
    if (!list.length) return '';
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.kind === 'circle') {
        const dx = x - b.x, dy = y - b.y;
        if (dx * dx + dy * dy <= b.r * b.r) return b.id || '';
      } else {
        const hw = (b.w || 0) * 0.5;
        if (distToSeg(x, y, b.x1, b.y1, b.x2, b.y2) <= hw) return b.id || '';
      }
    }
    return '';
  }

  _ensureGrid(g) {
    const cols = Math.max(1, Math.ceil((this.world?.w || 6000) / GRID_CELL));
    const rows = Math.max(1, Math.ceil((this.world?.h || 6000) / GRID_CELL));
    if (g.cols === cols && g.rows === rows && g.cells.length === cols * rows) return;
    g.cols = cols;
    g.rows = rows;
    g.cells = Array.from({ length: cols * rows }, () => []);
    g.touched = [];
  }

  _clearGrid(g) {
    const touched = g.touched;
    const cells = g.cells;
    for (let i = 0; i < touched.length; i++) cells[touched[i]].length = 0;
    touched.length = 0;
  }

  _insertGrid(g, x, y, item) {
    let cx = (x / GRID_CELL) | 0;
    let cy = (y / GRID_CELL) | 0;
    if (cx < 0) cx = 0; else if (cx >= g.cols) cx = g.cols - 1;
    if (cy < 0) cy = 0; else if (cy >= g.rows) cy = g.rows - 1;
    const idx = cy * g.cols + cx;
    const cell = g.cells[idx];
    if (cell.length === 0) g.touched.push(idx);
    cell.push(item);
  }

  _forUnitsNear(x, y, radius, fn) {
    const g = this._unitGrid;
    if (!g.cols || !g.rows) {
      for (const u of this.state.units.values()) if (u.alive) fn(u);
      return;
    }
    let x0 = ((x - radius) / GRID_CELL) | 0;
    let x1 = ((x + radius) / GRID_CELL) | 0;
    let y0 = ((y - radius) / GRID_CELL) | 0;
    let y1 = ((y + radius) / GRID_CELL) | 0;
    if (x0 < 0) x0 = 0; if (x1 >= g.cols) x1 = g.cols - 1;
    if (y0 < 0) y0 = 0; if (y1 >= g.rows) y1 = g.rows - 1;
    const cells = g.cells;
    const cols = g.cols;
    for (let cy = y0; cy <= y1; cy++) {
      const rowOff = cy * cols;
      for (let cx = x0; cx <= x1; cx++) {
        const cell = cells[rowOff + cx];
        for (let i = 0; i < cell.length; i++) fn(cell[i]);
      }
    }
  }

  _rebuildUnitGrid() {
    const g = this._unitGrid;
    this._ensureGrid(g);
    this._clearGrid(g);
    const supB = this._superUnits.blue;
    const supR = this._superUnits.red;
    supB.length = 0;
    supR.length = 0;
    for (const u of this.state.units.values()) {
      if (!u.alive) continue;
      if (u.kind === 'super') {
        if (u.team === 'blue') supB.push(u);
        else if (u.team === 'red') supR.push(u);
      }
      if (u.kind !== 'pet') this._insertGrid(g, u.x, u.y, u);
    }
    const dlB = this._deadlineHolders.blue;
    const dlR = this._deadlineHolders.red;
    dlB.length = 0;
    dlR.length = 0;
    const now = this.t;
    for (const c of this.state.champions.values()) {
      if (c.dead || (c._deadlineUntil || 0) <= now) continue;
      if (c.team === 'blue') dlB.push(c);
      else if (c.team === 'red') dlR.push(c);
    }
  }

  _restoreSimChamps() {
    for (const c of this.state.champions.values()) {
      if (c._simX === undefined || c._simY === undefined) {
        c._simX = c._prevX = c._interpX = c.x;
        c._simY = c._prevY = c._interpY = c.y;
      } else if (c._interpX !== undefined && c.x === c._interpX && c.y === c._interpY) {
        c.x = c._simX;
        c.y = c._simY;
      } else {
        // External dash / blink / tp between frames: accept new authoritative coordinates.
        c._simX = c.x;
        c._simY = c.y;
      }
      c._prevX = c.x;
      c._prevY = c.y;
    }
  }

  _commitSimChamps() {
    for (const c of this.state.champions.values()) {
      c._simX = c.x;
      c._simY = c.y;
      const dx = c._simX - (c._prevX ?? c.x);
      const dy = c._simY - (c._prevY ?? c.y);
      if (c.dead || dx * dx + dy * dy > 120 * 120) {
        c._prevX = c._simX;
        c._prevY = c._simY;
      }
      c._interpX = c.x;
      c._interpY = c.y;
    }
  }

  _interpolateChamps(alpha) {
    const a = clamp01(alpha);
    for (const c of this.state.champions.values()) {
      if (c._simX === undefined || c._simY === undefined) {
        c._simX = c._prevX = c._interpX = c.x;
        c._simY = c._prevY = c._interpY = c.y;
        continue;
      }
      if (c._interpX !== undefined && (c.x !== c._interpX || c.y !== c._interpY)) {
        c._prevX = c._simX = c._interpX = c.x;
        c._prevY = c._simY = c._interpY = c.y;
        continue;
      }
      if (c.dead) {
        c.x = c._simX;
        c.y = c._simY;
        c._interpX = c.x;
        c._interpY = c.y;
        continue;
      }
      const ix = c._prevX + (c._simX - c._prevX) * a;
      const iy = c._prevY + (c._simY - c._prevY) * a;
      c.x = ix;
      c.y = iy;
      c._interpX = ix;
      c._interpY = iy;
    }
  }

  _teamSeesTrap(team, x, y) {
    const st = this.state;
    const vr = visionRadii();
    const rChamp2 = vr.champ * vr.champ;
    const rTower2 = vr.tower * vr.tower;
    const rInhib2 = vr.inhib * vr.inhib;
    const rCore2 = vr.core * vr.core;
    const rWard2 = vr.ward * vr.ward;
    for (const c of st.champions.values()) {
      if (c.team !== team || c.dead) continue;
      const dx = c.x - x, dy = c.y - y;
      if (dx * dx + dy * dy <= rChamp2) return true;
    }
    for (const s of st.structures.values()) {
      if (!s.alive || s.team !== team) continue;
      const dx = s.x - x, dy = s.y - y;
      const lim2 = s.kind === 'inhibitor' ? rInhib2 : s.kind === 'core' ? rCore2 : rTower2;
      if (dx * dx + dy * dy <= lim2) return true;
    }
    for (const u of st.units.values()) {
      if (!u.alive || u.kind !== 'ward' || u.team !== team) continue;
      const dx = u.x - x, dy = u.y - y;
      if (dx * dx + dy * dy <= rWard2) return true;
    }
    return false;
  }

  // ───────────────────────── tick ─────────────────────────
  update(dtMs, now) {
    const stepMs = this._simStepMs || SIM_STEP_MS;
    const maxSteps = this._maxCatchup || MAX_CATCHUP_STEPS;
    const st = this.state;
    if (st.phase === 'lobby') {
      const tNow = Number.isFinite(now) ? now : (Number.isFinite(dtMs) && dtMs > 0 ? this.t + dtMs : Date.now());
      this.t = tNow;
      if (tNow >= st.lobbyEndsAt) this._start();
      return;
    }
    if (st.phase !== 'playing') {
      if (Number.isFinite(now)) this.t = now;
      if (this._objs.length) this._objClearAll();
      return; // match end: every placed object is removed
    }
    // Deterministic explicit-timestamp path (used by tests / headless benchmarks / direct steppers)
    if (Number.isFinite(now)) {
      const dt = Math.min(0.1, Math.max(0, (now - this.t) / 1000));
      this._stepTick(dt, now);
      return;
    }
    // Real-time fixed 20 Hz simulation accumulator (capped catch-up + smooth champion interpolation)
    const capMs = stepMs * maxSteps;
    const clampedDt = Math.min(capMs, Math.max(0, Number.isFinite(dtMs) ? dtMs : Math.max(0, Date.now() - this.t)));
    this._accMs = Math.min((this._accMs || 0) + clampedDt, capMs);
    let steps = 0;
    while (this._accMs >= stepMs && steps < maxSteps) {
      this._accMs -= stepMs;
      this._stepTick(stepMs / 1000, this.t + stepMs);
      steps++;
    }
    this._interpolateChamps(this._accMs / stepMs);
  }

  _stepTick(dt, now) {
    this._restoreSimChamps();
    this.t = now;
    const st = this.state;
    if (st.phase !== 'playing') { if (this._objs.length) this._objClearAll(); return; }
    if (!this._platesExpired && !this.practiceGround && st.startedAt > 0 && this._matchMs() >= R.TURRET_PLATE_END_MS) {
      this._platesExpired = true;
      let droppedCount = 0;
      st.structures.forEach((s) => {
        if (s.platesActive) {
          s.platesActive = false;
          if (s.alive) droppedCount++;
        }
      });
      if (droppedCount > 0) {
        this.emit('announce', {
          title: 'FIREWALL PLATES EXPIRED',
          sub: 'Outer tower bonus plating has dropped at 10:00',
          color: '#ffd23f',
          cue: 'plates_fall',
        });
        this.emit('feed', {
          text: 'Firewall Plating expired at 10:00 - outer towers lost bonus armor',
          color: '#ffd23f',
        });
      }
    }
    if (!this._crunchAnnounced && !this.practiceGround && st.startedAt > 0 && (now - st.startedAt) >= R.CRUNCH_MS) {
      this._crunchAnnounced = true;
      this.emit('announce', {
        cue: 'crunch',
        title: 'CRUNCH TIME',
        sub: 'Everyone ships at 2x — structures take double damage, no backdoor guard',
        color: '#ff5e5e',
        big: true,
      });
    }
    for (let i = this._timers.length - 1; i >= 0; i--) {
      if (this._timers[i][0] <= now) { const fn = this._timers[i][1]; this._timers.splice(i, 1); fn(); }
    }
    if (this._activeProjs.length) {
      let w = 0;
      for (let i = 0; i < this._activeProjs.length; i++) {
        const p = this._activeProjs[i];
        p.x += p.dx * p.speed * dt;
        p.y += p.dy * p.speed * dt;
        p.left -= p.speed * dt;
        if (p.left > 0 && (!p.endAt || now < p.endAt)) this._activeProjs[w++] = p;
      }
      this._activeProjs.length = w;
    }
    this._tickEpics(now);
    this._tickTraps(now);
    this._tickObjs(now);
    B1.bleedTick(this, now);
    B2.b2World(this, now);
    if (now >= this._waveAt) { this._spawnWave(); this._waveAt = now + R.WAVE_EVERY_MS; }
    this._rebuildUnitGrid();
    st.units.forEach((u) => this._unitTick(u, dt));
    this._separateUnits();
    this._tickStructures(dt, now);
    st.structures.forEach((s) => this._towerTick(s));
    st.champions.forEach((c) => this._champTick(c, dt));
    this._updateBushes();
    this._commitSimChamps();
    if (this._atk.length) { this.emit('atk', this._atk); this._atk = []; }
  }

  // ───────────────────────── v4+: sight / fog-of-war + bushes (O(1) cached mask) ─────────────────────────
  _updateBushes() {
    const st = this.state;
    const now = this.t;
    const vr = visionRadii();
    const rTower2 = vr.tower * vr.tower;
    const rInhib2 = vr.inhib * vr.inhib;
    const rCore2 = vr.core * vr.core;
    const rTowerBush = R.TOWER?.range || 600;
    const rCoreBush = R.CORE?.range || rTowerBush;
    const rInhibBush = R.INHIBITOR?.sightRadius || vr.inhib;
    const rTowerBush2 = rTowerBush * rTowerBush;
    const rCoreBush2 = rCoreBush * rCoreBush;
    const rInhibBush2 = rInhibBush * rInhibBush;

    const vbB = this._visBuckets.blue;
    const vbR = this._visBuckets.red;
    vbB.champs.length = 0; vbB.wards.length = 0; vbB.drones.length = 0; vbB.structs.length = 0;
    vbR.champs.length = 0; vbR.wards.length = 0; vbR.drones.length = 0; vbR.structs.length = 0;
    this._ensureGrid(vbB.gridObj || (vbB.gridObj = { cells: [], cols: 0, rows: 0, touched: [] }));
    this._ensureGrid(vbR.gridObj || (vbR.gridObj = { cells: [], cols: 0, rows: 0, touched: [] }));
    this._clearGrid(vbB.gridObj);
    this._clearGrid(vbR.gridObj);

    for (const c of st.champions.values()) {
      if (c.dead) {
        c._bush = '';
        c.inBush = false;
      } else {
        if (c._bushX === undefined || Math.abs(c.x - c._bushX) >= 3 || Math.abs(c.y - c._bushY) >= 3) {
          c._bush = this._bushAtFast(c.x, c.y);
          c._bushX = c.x; c._bushY = c.y;
        }
        c.inBush = !!c._bush;
        if (c.team === 'blue') vbB.champs.push(c);
        else if (c.team === 'red') vbR.champs.push(c);
      }
    }
    for (const s of st.structures.values()) {
      if (!s.alive) continue;
      s._sr2 = s.kind === 'inhibitor' ? rInhib2 : s.kind === 'core' ? rCore2 : rTower2;
      s._bushSr2 = s.kind === 'inhibitor' ? rInhibBush2 : s.kind === 'core' ? rCoreBush2 : rTowerBush2;
      if (s.team === 'blue') vbB.structs.push(s);
      else if (s.team === 'red') vbR.structs.push(s);
    }
    for (const u of st.units.values()) {
      if (!u.alive) { u._bush = ''; continue; }
      if (u._bushX === undefined || Math.abs(u.x - u._bushX) >= 3 || Math.abs(u.y - u._bushY) >= 3) {
        u._bush = this._bushAtFast(u.x, u.y);
        u._bushX = u.x; u._bushY = u.y;
      }
      const vb = u.team === 'blue' ? vbB : u.team === 'red' ? vbR : null;
      if (!vb) continue;
      if (u._drone) vb.drones.push(u);
      else if (u.kind === 'ward') vb.wards.push(u);
      else if (u.kind !== 'pet' && u.kind !== 'obj') this._insertGrid(vb.gridObj, u.x, u.y, u);
    }

    const tickId = ++this._visTickId;
    const me = st.champions.get(this.localId);
    const localTeam = me?.team || 'blue';
    const localBit = localTeam === 'blue' ? 1 : 2;
    this._visC.clear();
    this._visU.clear();

    for (const [id, c] of st.champions) {
      let mask = 0;
      if (c.team === 'blue' || this._computeTeamCanSee(c, 'blue', now, vr)) mask |= 1;
      if (c.team === 'red' || this._computeTeamCanSee(c, 'red', now, vr)) mask |= 2;
      c._visMask = mask;
      c._visStamp = tickId;
      c._visX = c.x;
      c._visY = c.y;
      c._visStealth = (c._stealthUntil || 0) > now ? 1 : 0;
      if ((mask & localBit) !== 0) this._visC.set(id, c);
    }
    for (const [id, u] of st.units) {
      let mask = 0;
      if (u.team === 'blue' || this._computeTeamCanSee(u, 'blue', now, vr)) mask |= 1;
      if (u.team === 'red' || this._computeTeamCanSee(u, 'red', now, vr)) mask |= 2;
      u._visMask = mask;
      u._visStamp = tickId;
      u._visX = u.x;
      u._visY = u.y;
      if ((mask & localBit) !== 0) this._visU.set(id, u);
    }
  }

  /** Fast solid-wall line-of-sight check matching vision.js and TeamRoom.canSee(). */
  _hasWallLoS(ax, ay, bx, by, d2) {
    if (d2 < WALL_LOS_SKIP_D2 || !this.nav) return true;
    if (this.nav.segmentClear(ax, ay, bx, by, WALL_LOS_R)) return true;
    // Fast exit for 100% of walkable gameplay positions (both endpoints outside walls).
    const aIn = this.nav.isBlocked(ax, ay, WALL_LOS_R);
    const bIn = this.nav.isBlocked(bx, by, WALL_LOS_R);
    if (!aIn && !bIn) return false;
    // Endpoint slightly embedded inside a wall edge: allow sight out of / into its front face,
    // while still blocking if any intervening wall separates the two endpoints.
    const steps = Math.max(2, Math.ceil(Math.sqrt(d2) / 12));
    const dx = bx - ax, dy = by - ay;
    let phase = aIn ? 0 : 1;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const blk = this.nav.isBlocked(ax + dx * t, ay + dy * t, WALL_LOS_R);
      if (phase === 0) { if (!blk) phase = 1; }
      else if (phase === 1) { if (blk) { if (!bIn) return false; phase = 2; } }
      else if (!blk) return false;
    }
    return true;
  }

  /** Compute visibility for one team using pre-bucketed vision sources, spatial grid, and solid-wall LoS. */
  _computeTeamCanSee(e, team, now = this.t, vr = visionRadii()) {
    if (!e || e.team === team || isStruct(e)) return true;
    if ((e._revealUntil || 0) > now) return true;
    const vb = this._visBuckets[team];
    if (!vb) return true;
    const ex = e.x, ey = e.y;
    const champs = vb.champs;
    if (e.champ && (e._stealthUntil || 0) > now) {
      const STEALTH_DETECT2 = 280 * 280;
      for (let i = 0; i < champs.length; i++) {
        const c = champs[i];
        const dx = c.x - ex, dy = c.y - ey;
        const d2 = dx * dx + dy * dy;
        if (d2 <= STEALTH_DETECT2 && this._hasWallLoS(c.x, c.y, ex, ey, d2)) return true;
      }
      return false;
    }
    // Airborne Scout Drones see over solid walls and into bushes (matching vision.js occlude=false).
    const drones = vb.drones;
    for (let i = 0; i < drones.length; i++) {
      const u = drones[i];
      const sr = u._drone?.vision || 0;
      const dx = u.x - ex, dy = u.y - ey;
      if (dx * dx + dy * dy <= sr * sr) return true;
    }
    const rChamp2 = vr.champ * vr.champ;
    const rWard2 = vr.ward * vr.ward;
    const wards = vb.wards;
    const structs = vb.structs;
    const bush = e._bush || '';
    if (bush) {
      // Concealed inside a bush: requires same-bush champion/ward (skips wall-block) or clear-LoS structure bush sight.
      for (let i = 0; i < champs.length; i++) {
        if (champs[i]._bush === bush) return true;
      }
      for (let i = 0; i < wards.length; i++) {
        const w = wards[i];
        if (w._bush === bush) {
          const dx = w.x - ex, dy = w.y - ey;
          if (dx * dx + dy * dy <= rWard2) return true;
        }
      }
      for (let i = 0; i < structs.length; i++) {
        const s = structs[i];
        const dx = s.x - ex, dy = s.y - ey;
        const d2 = dx * dx + dy * dy;
        if (d2 <= s._bushSr2 && this._hasWallLoS(s.x, s.y, ex, ey, d2)) return true;
      }
      return false;
    }
    for (let i = 0; i < champs.length; i++) {
      const c = champs[i];
      const dx = c.x - ex, dy = c.y - ey;
      const d2 = dx * dx + dy * dy;
      if (d2 <= rChamp2 && this._hasWallLoS(c.x, c.y, ex, ey, d2)) return true;
    }
    for (let i = 0; i < wards.length; i++) {
      const w = wards[i];
      const dx = w.x - ex, dy = w.y - ey;
      const d2 = dx * dx + dy * dy;
      if (d2 <= rWard2 && this._hasWallLoS(w.x, w.y, ex, ey, d2)) return true;
    }
    for (let i = 0; i < structs.length; i++) {
      const s = structs[i];
      const dx = s.x - ex, dy = s.y - ey;
      const d2 = dx * dx + dy * dy;
      if (d2 <= s._sr2 && this._hasWallLoS(s.x, s.y, ex, ey, d2)) return true;
    }
    const mg = vb.gridObj;
    if (mg && mg.cols > 0) {
      const rMin = vr.minion;
      const rMin2 = rMin * rMin;
      let x0 = ((ex - rMin) / GRID_CELL) | 0;
      let x1 = ((ex + rMin) / GRID_CELL) | 0;
      let y0 = ((ey - rMin) / GRID_CELL) | 0;
      let y1 = ((ey + rMin) / GRID_CELL) | 0;
      if (x0 < 0) x0 = 0; if (x1 >= mg.cols) x1 = mg.cols - 1;
      if (y0 < 0) y0 = 0; if (y1 >= mg.rows) y1 = mg.rows - 1;
      const cells = mg.cells;
      const cols = mg.cols;
      for (let cy = y0; cy <= y1; cy++) {
        const rowOff = cy * cols;
        for (let cx = x0; cx <= x1; cx++) {
          const cell = cells[rowOff + cx];
          for (let i = 0; i < cell.length; i++) {
            const u = cell[i];
            const dx = u.x - ex, dy = u.y - ey;
            const d2 = dx * dx + dy * dy;
            if (d2 <= rMin2 && this._hasWallLoS(u.x, u.y, ex, ey, d2)) return true;
          }
        }
      }
    }
    return false;
  }

  /** O(1) cached visibility lookup with instant fallback for teleports, fresh spawns, or mid-tick stealth changes. */
  _hiddenFrom(e, team) {
    if (!e || e.team === team || isStruct(e)) return false;
    if ((e._revealUntil || 0) > this.t) return false;
    const bit = team === 'blue' ? 1 : 2;
    if (e._visStamp === this._visTickId && e._visMask !== undefined
      && Math.abs(e.x - (e._visX ?? e.x)) <= 40 && Math.abs(e.y - (e._visY ?? e.y)) <= 40) {
      if (!e.champ || (((e._stealthUntil || 0) > this.t ? 1 : 0) === e._visStealth)) {
        return (e._visMask & bit) === 0;
      }
    }
    if (e._visX !== undefined && (Math.abs(e.x - e._visX) > 40 || Math.abs(e.y - e._visY) > 40)) {
      e._bush = this._bushAtFast(e.x, e.y);
      e._bushX = e.x; e._bushY = e.y;
    }
    return !this._computeTeamCanSee(e, team, this.t);
  }
  /** Visibility check (inverse of _hiddenFrom) matching TeamRoom.canSee(). */
  _canSee(team, e) {
    return !!e && !this._hiddenFrom(e, team);
  }
  /** Hidden from the local player? (id → entity) */
  _hidId(id) {
    if (!id || this.state.phase !== 'playing') return false;
    const me = this.state.champions.get(this.localId);
    return this._hiddenFrom(this._ent(id), me?.team || 'blue');
  }
  _reveal(e) { if (e) { e._revealUntil = this.t + R.BUSH_REVEAL_MS; e._stealthUntil = 0; } }

  _resolveOwner(src) {
    if (!src) return null;
    if (src.champ) return src;
    const oid = src.owner || src.ownerId;
    return oid ? (this.state.champions.get(oid) || null) : null;
  }

  _entityDisplayName(e) {
    if (!e) return 'Unknown';
    if (e.champ) return e.name || CHAMPIONS[e.champ]?.name || e.champ;
    if (e.kind === 'core') return 'Production Server';
    if (e.kind === 'inhibitor') return 'Deploy Gate';
    if (e.kind === 'tower') return e.tier === 1 ? 'Outer Firewall' : e.tier === 2 ? 'Inner Firewall' : 'Core Firewall';
    if (e.kind === 'deadline') return 'THE DEADLINE';
    if (e.kind === 'golden') return "CEO's Golden Bug";
    if (e.kind === 'herald') return 'CI Runner';
    if (e.kind === 'siege_bot') return R.CI_BOT.name || 'CI Runner Siege Bot';
    if (R.MINIONS[e.kind]) return R.MINIONS[e.kind].name || 'Sprint Minions';
    return e._spec?.name || e.kind || 'Unit';
  }

  _describeDamageSource(src, byPet, trueDmg, dmgType, meta) {
    const owner = this._resolveOwner(src);
    if (owner) {
      return {
        sourceId: owner.id,
        sourceName: owner.name || CHAMPIONS[owner.champ]?.name || owner.champ,
        champ: owner.champ || '',
        entityKind: 'champ',
        slot: meta?.slot || (byPet ? 'pet' : 'aa'),
        kind: meta?.kind || (byPet ? 'skill' : 'atk'),
        label: meta?.label || '',
      };
    }
    if (src && isStruct(src)) {
      return {
        sourceId: src.id,
        sourceName: this._entityDisplayName(src),
        champ: '',
        entityKind: 'tower',
        slot: meta?.slot || 'tower',
        kind: meta?.kind || 'tower',
        label: meta?.label || 'Turret Fire',
      };
    }
    if (src && R.EPICS[src.kind]) {
      const name = this._entityDisplayName(src);
      return {
        sourceId: `epic_${src.kind}`,
        sourceName: name,
        champ: '',
        entityKind: 'epic',
        slot: meta?.slot || 'epic',
        kind: meta?.kind || 'epic',
        label: meta?.label || name,
      };
    }
    if (src && R.MINIONS[src.kind]) {
      return {
        sourceId: `minion_${src.team || 'neutral'}`,
        sourceName: 'Sprint Minions',
        champ: '',
        entityKind: 'minion',
        slot: meta?.slot || 'minion',
        kind: meta?.kind || 'minion',
        label: meta?.label || 'Sprint Minions',
      };
    }
    if (src) {
      const name = this._entityDisplayName(src);
      return {
        sourceId: src.campId || src.id || 'neutral',
        sourceName: name,
        champ: '',
        entityKind: 'neutral',
        slot: meta?.slot || 'minion',
        kind: meta?.kind || 'minion',
        label: meta?.label || name,
      };
    }
    return {
      sourceId: meta?.sourceId || 'fountain',
      sourceName: meta?.label || 'Enemy Fountain',
      champ: '',
      entityKind: 'tower',
      slot: meta?.slot || 'tower',
      kind: meta?.kind || 'tower',
      label: meta?.label || 'Fountain Laser',
    };
  }

  _killerDescriptor(src, ledger) {
    const owner = this._resolveOwner(src);
    if (owner) return owner;
    if (src) {
      const d = this._describeDamageSource(src, false, false, 'physical', null);
      return { id: d.sourceId, name: d.sourceName, champ: d.champ, entityKind: d.entityKind };
    }
    const last = ledger && ledger.length ? ledger[ledger.length - 1] : null;
    if (last) return { id: last.sourceId, name: last.sourceName, champ: last.champ || '', entityKind: last.entityKind || 'tower' };
    return null;
  }

  _buildMatchStats(final = false) {
    const rows = [];
    this.state.champions.forEach((c) => {
      const s = c._stats || {};
      rows.push({
        id: c.id,
        team: c.team,
        role: R.laneToRoleTag(c._role || CHAMPIONS[c.champ]?.lane || 'mid') || 'mid',
        dmgChamps: Math.round(s.dmgChamps || 0),
        dmgStructs: Math.round(s.dmgStructs || 0),
        dmgTaken: Math.round(s.dmgTaken || 0),
        healShield: Math.round(s.healShield || 0),
        wardsPlaced: s.wardsPlaced | 0,
        ccMs: Math.round(s.ccMs || 0),
      });
    });
    return {
      final: !!final,
      ts: this.t,
      matchId: `offline:${this.state.startedAt || this.t}:${this.localId}`,
      draftMode: this.state.draftMode || R.DEFAULT_DRAFT_MODE || 'blind',
      custom: false,
      rows,
    };
  }

  _healChamp(target, rawAmt, caster = null, applyMul = true) {
    if (!target || target.dead || !(rawAmt > 0)) return 0;
    const amt = applyMul ? rawAmt * this._healMul(target) : rawAmt;
    if (!(amt > 0)) return 0;
    const before = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + amt);
    const gained = Math.max(0, target.hp - before);
    const cred = caster || target;
    if (gained > 0 && cred?.champ && cred._stats) cred._stats.healShield += gained;
    return gained;
  }

  _grantShield(target, amount, until, caster = null, mode = 'add') {
    if (!target || target.dead || !(amount > 0)) return 0;
    const val = Math.round(amount);
    if (val <= 0) return 0;
    if (mode === 'set') {
      target.shield = val;
      target._shieldUntil = until;
    } else if (mode === 'max') {
      target.shield = Math.max(target.shield || 0, val);
      target._shieldUntil = Math.max(target._shieldUntil || 0, until);
    } else {
      target.shield = Math.round((target.shield || 0) + val);
      target._shieldUntil = Math.max(target._shieldUntil || 0, until);
    }
    const cred = caster || target;
    if (cred?.champ && cred._stats) cred._stats.healShield += val;
    return val;
  }

  _recordCcStat(src, target, ms, kind = 'cc') {
    if (!(ms > 0) || !target?.champ) return;
    const owner = this._resolveOwner(src);
    if (!owner || owner.team !== target.team) {
      recordCcLedger(target._ccLedger || (target._ccLedger = []), target.id, kind, ms, this.t);
    }
    if (owner && owner.champ && owner.team !== target.team && owner._stats) {
      owner._stats.ccMs += Math.round(ms);
    }
  }

  _handlePing(me, m) {
    if (!me || me.isBot) return;
    const baseKinds = R.PING_KINDS || ['default', 'danger', 'missing', 'omw', 'assist'];
    const kind = typeof m?.kind === 'string' ? m.kind : '';
    if (!baseKinds.includes(kind) && kind !== 'vision' && kind !== 'push') return;
    const now = this.t;
    const b = this._pingBucket;
    const maxTokens = R.PING_BUCKET_MAX ?? 4;
    const refillMs = R.PING_REFILL_MS ?? 1500;
    const lockoutMs = R.PING_LOCKOUT_MS ?? 1500;
    if (now < b.lockedUntil) {
      this.emit('ping', { denied: true, reason: 'rate_limit', retryMs: b.lockedUntil - now });
      return;
    }
    const gained = Math.floor((now - b.lastRefill) / refillMs);
    if (gained > 0) {
      b.tokens = Math.min(maxTokens, b.tokens + gained);
      b.lastRefill += gained * refillMs;
    }
    if (b.tokens <= 0) {
      b.lockedUntil = now + lockoutMs;
      this.emit('ping', { denied: true, reason: 'rate_limit', retryMs: lockoutMs });
      return;
    }
    b.tokens -= 1;
    const rawX = Number.isFinite(m.x) ? m.x : me.x;
    const rawY = Number.isFinite(m.y) ? m.y : me.y;
    const clamped = this.world.clampToMap(rawX, rawY);
    const x = Math.round(clamped.x);
    const y = Math.round(clamped.y);
    let targetId;
    let targetName;
    if (typeof m.targetId === 'string' && m.targetId && m.targetId.length <= 64) {
      const ent = this._ent(m.targetId);
      if (ent && this._alive(ent) && this._canSee(me.team, ent)) {
        targetId = ent.id;
        targetName = this._entityDisplayName(ent);
      }
    }
    const payload = {
      sid: me.id,
      name: me.name,
      champ: me.champ,
      team: me.team,
      kind,
      x,
      y,
      ts: now,
    };
    if (targetId) {
      payload.targetId = targetId;
      payload.targetName = targetName;
    }
    this.emit('ping', payload);
    this._onTeamPingBots(me.team, payload, now);
  }

  _handleEmote(me, m) {
    if (this.state.phase !== 'playing' || !me || me.isBot || me.dead) return false;
    if (!m || typeof m !== 'object') return false;
    const kinds = R.EMOTE_KINDS || ['mastery'];
    if (!kinds.includes(m.kind)) return false;
    const now = this.t;
    const cd = R.EMOTE_COOLDOWN_MS ?? 4000;
    const last = this._lastEmoteAt.get(me.id);
    if (last !== undefined && now - last < cd) {
      this.emit('emote', { denied: true, reason: 'cooldown', retryMs: cd - (now - last) });
      return false;
    }
    this._lastEmoteAt.set(me.id, now);
    const level = Math.max(1, Math.min(7, Math.floor(Number(m.level) || 1)));
    const ka = (me.kills || 0) + (me.assists || 0);
    const tier = level >= 6
      ? 3
      : (level >= 4 ? 2 : (((me.level || 1) >= 14 || ka >= 12) ? 3 : (((me.level || 1) >= 9 || ka >= 6) ? 2 : 1)));
    this.emit('emote', {
      sid: me.id,
      name: me.name,
      champ: me.champ,
      team: me.team,
      kind: m.kind,
      level,
      tier,
      x: Math.round(me.x),
      y: Math.round(me.y),
      ts: now,
    });
    return true;
  }

  _isUnderEnemyTower(c) {
    const r = (R.TOWER?.range || 600) + 60;
    for (const s of this.state.structures.values()) {
      if (s.alive && s.team !== c.team && s.kind === 'tower' && dist(c, s) <= r) return true;
    }
    return false;
  }

  _onTeamPingBots(team, payload, now) {
    if (!PING_BOT_TIERS.has(this.botLevel) || now < this._pingBotCdUntil) return;
    const { kind, x, y } = payload;
    if (kind === 'assist' || kind === 'omw' || kind === 'push') {
      const maxBots = this.botLevel === 'standard' ? 1 : 2;
      const cands = [];
      this.state.champions.forEach((b) => {
        if (!b.isBot || b.dead || b.team !== team || b.recallUntil) return;
        if (b.hp / Math.max(1, b.maxHp) <= 0.45) return;
        const d = Math.hypot(b.x - x, b.y - y);
        if (d > 1800 || this._isUnderEnemyTower(b)) return;
        cands.push({ bot: b, d });
      });
      cands.sort((a, b) => a.d - b.d);
      let reacted = 0;
      for (let i = 0; i < Math.min(maxBots, cands.length); i++) {
        cands[i].bot._pingGoal = { kind, x, y, until: now + 6000 };
        reacted++;
      }
      if (reacted > 0) this._pingBotCdUntil = now + 10000;
    } else if (kind === 'danger') {
      let reacted = 0;
      this.state.champions.forEach((b) => {
        if (!b.isBot || b.dead || b.team !== team) return;
        if (Math.hypot(b.x - x, b.y - y) <= 900) {
          b._pingDanger = { x, y, until: now + 4000 };
          b._pingGoal = null;
          reacted++;
        }
      });
      if (reacted > 0) this._pingBotCdUntil = now + 10000;
    }
  }

  _acquireAttackMove(c, am) {
    const st = this.state;
    const leashPad = R.ATTACK_MOVE_LEASH_PAD ?? 80;
    const cursorScanR = 260;
    const cursorMode = am.cursorTarget !== false;
    const objMode = am.objectivePriority === 'structure'
      ? 'structure'
      : am.objectivePriority === 'minion'
        ? 'minion'
        : (am.prefer === 'objective' ? 'structure' : '');
    const champsOnly = !objMode && !!am.champsOnly;
    let bestIn = null, bestInDist = Infinity, bestInPrio = 99;
    let bestAp = null, bestApDist = Infinity, bestApPrio = 99;

    const isBetter = (refDist, prio, curDist, curPrio) => (objMode
      ? (prio < curPrio || (prio === curPrio && refDist < curDist - 1e-3))
      : (refDist < curDist - 1e-3 || (Math.abs(refDist - curDist) <= 1e-3 && prio < curPrio)));

    const consider = (e, prio) => {
      const r = this._radius(e);
      const dSelf = dist(c, e);
      const inAtkRange = dSelf <= c.range + r;
      const dCursor = Math.hypot(e.x - am.x, e.y - am.y);
      const rawDist = cursorMode ? dCursor : dSelf;
      // Priority grace bias for enemy champions over minions when not in objective-only mode (matches server R.ATTACK_MOVE_CHAMP_BIAS).
      const champBias = R.ATTACK_MOVE_CHAMP_BIAS ?? 35;
      const refDist = (!objMode && prio === 0) ? Math.max(0, rawDist - champBias) : rawDist;
      if (inAtkRange) {
        if (isBetter(refDist, prio, bestInDist, bestInPrio)) {
          bestIn = e;
          bestInDist = refDist;
          bestInPrio = prio;
        }
        return;
      }
      const inLeash = dSelf <= c.range + r + leashPad;
      const inCursorWindow = cursorMode && dCursor <= cursorScanR && dist(c, am) <= c.range + cursorScanR + leashPad;
      if (inLeash || inCursorWindow) {
        if (isBetter(refDist, prio, bestApDist, bestApPrio)) {
          bestAp = e;
          bestApDist = refDist;
          bestApPrio = prio;
        }
      }
    };

    if (!objMode) {
      st.champions.forEach((e) => {
        if (e.dead || e.team === c.team || !this._canSee(c.team, e) || !this._isTargetable(e, c)) return;
        consider(e, 0);
      });
    }

    if (!champsOnly) {
      const structPrio = objMode === 'structure' ? 0 : (objMode === 'minion' ? 2 : 1);
      st.structures.forEach((s) => {
        if (!s.alive || s.invulnerable || s.team === c.team) return;
        consider(s, structPrio);
      });
      st.units.forEach((u) => {
        if (!u.alive || u.team === c.team || u.kind === 'pet' || u.kind === 'obj' || (objMode && u.kind === 'ward') || !this._canSee(c.team, u)) return;
        const isEpic = !!R.EPICS[u.kind];
        if (u.team === 'neutral' && !isEpic) {
          const r = this._radius(u);
          const nearSelf = dist(c, u) <= c.range + r + leashPad;
          const nearCur = cursorMode && Math.hypot(u.x - am.x, u.y - am.y) <= cursorScanR;
          if (u._aggro !== c.id && !nearSelf && !nearCur) return;
        }
        const unitPrio = objMode === 'structure'
          ? (isEpic ? 1 : 2)
          : objMode === 'minion'
            ? (isEpic ? 1 : 0)
            : (isEpic ? 2 : 3);
        consider(u, unitPrio);
      });
    }

    return { inRange: bestIn, approach: bestIn ? null : bestAp };
  }

  _ent(id) {
    if (!id) return null;
    const st = this.state;
    return st.champions.get(id) || st.units.get(id) || st.structures.get(id) || null;
  }
  _alive(e) { return !!e && (e.dead === undefined ? e.alive !== false : !e.dead); }
  _spawnDummy(me) {
    if (!me) return null;
    const live = [];
    this.state.units.forEach((u) => { if (u.alive && u.kind === 'dummy') live.push(u); });
    while (live.length >= 3) {
      const old = live.shift();
      old.alive = false;
      this.state.units.delete(old.id);
    }
    const fl = Math.hypot(me._mvx || 0, me._mvy || 0);
    const dx = fl > 0.01 ? me._mvx / fl : 1, dy = fl > 0.01 ? me._mvy / fl : 0;
    const raw = this.world.clampToMap(me.x + dx * 240, me.y + dy * 240);
    const pos = this.nav.nearestFree(raw.x, raw.y, CHAMP_RADIUS);
    const ar = this.dummyResist?.armor ?? 0;
    const mr = this.dummyResist?.mr ?? 0;
    const maxHp = Math.round(10000 + ((ar + mr) * 0.5) * 50);
    const id = this._addUnit({ team: ENEMY[me.team], kind: 'dummy', x: pos.x, y: pos.y, hp: maxHp });
    const d = this.state.units.get(id);
    if (d) { d.armor = ar; d.mr = mr; d._dmgLog = []; d._lastHitAt = 0; }
    this.emit('fx', { k: 'circle', x: Math.round(pos.x), y: Math.round(pos.y), r: 70, delay: 0, color: 0xffd23f });
    return d;
  }

  _clearDummies() {
    this.state.units.forEach((u, id) => {
      if (u.kind === 'dummy') { u.alive = false; this.state.units.delete(id); }
    });
  }

  _radius(e) { return e.kind === 'tower' ? STRUCTURE_RADIUS.tower : e.kind === 'inhibitor' ? STRUCTURE_RADIUS.inhibitor : e.kind === 'core' ? STRUCTURE_RADIUS.core : e.kind === 'siege_bot' ? R.CI_BOT.radius : (e.champ || e.kind === 'dummy') ? 30 : 22; }

  _step(e, to, speed, dt) {
    const dx = to.x - e.x, dy = to.y - e.y, d = Math.hypot(dx, dy);
    if (d < 1) return true;
    const s = Math.min(d, speed * dt);
    e.x += (dx / d) * s; e.y += (dy / d) * s;
    if (e.champ) { e._mvx = dx / d; e._mvy = dy / d; }
    return s >= d;
  }
  _navR(e) {
    if (e.champ) return CHAMP_RADIUS;
    if (e.kind === 'pet') return PET_R;
    if (e.kind === 'siege_bot') return R.CI_BOT.radius;
    return R.EPICS[e.kind] ? 0 : MINION_RADIUS;
  }
  /** Step then resolve wall overlap (minions, monsters). */
  _stepNav(e, to, speed, dt) {
    const r = this._navR(e);
    if (r > 0 && this.nav.moveSlide) {
      const dx = to.x - e.x, dy = to.y - e.y, d = Math.hypot(dx, dy);
      if (d < 1) return true;
      const s = Math.min(d, speed * dt);
      const m = this.nav.moveSlide(e.x, e.y, e.x + (dx / d) * s, e.y + (dy / d) * s, r);
      e.x = m.x; e.y = m.y;
      if (e.champ) { e._mvx = dx / d; e._mvy = dy / d; }
      return s >= d;
    }
    const done = this._step(e, to, speed, dt);
    if (r) { const q = this.nav.pushOut(e.x, e.y, r); e.x = q.x; e.y = q.y; }
    return done;
  }
  /** Follow a cached nav path to `goal` (re-path when the goal moved > 150 px, order changed, or stalled). */
  _setNavAvoid(e, nx, ny, gx, gy, r, now, durMs, flip = false) {
    const t1x = -ny, t1y = nx, t2x = ny, t2y = -nx, probe = 85;
    const c1 = this.nav.segmentClear(e.x, e.y, e.x + t1x * probe, e.y + t1y * probe, r);
    const c2 = this.nav.segmentClear(e.x, e.y, e.x + t2x * probe, e.y + t2y * probe, r);
    let side = e._navAvoidSide || 0;
    if (flip && side) side = -side;
    if (c1 && !c2) side = 1;
    else if (c2 && !c1) side = -1;
    else if (!side) {
      const dot1 = t1x * (gx - e.x) + t1y * (gy - e.y);
      side = Math.abs(dot1) > 10 ? (dot1 >= 0 ? 1 : -1) : (((Math.round(gx) + Math.round(gy)) & 1) ? 1 : -1);
    }
    e._navAvoidSide = side;
    e._navAvoidX = side > 0 ? t1x : t2x;
    e._navAvoidY = side > 0 ? t1y : t2y;
    e._navAvoidUntil = now + durMs;
  }

  _moveAlong(e, goal, speed, dt, key) {
    const r = this._navR(e) || CHAMP_RADIUS;
    const now = this.t || 0;
    const gm = e._navGoal ? Math.hypot(goal.x - e._navGoal.x, goal.y - e._navGoal.y) : Infinity;
    const continuous = e._navMovedAt != null && (now - e._navMovedAt) <= 200;
    if (continuous && (e._navLastStep || 0) > 1) {
      const px = e.x - (e._navLastX ?? e.x), py = e.y - (e._navLastY ?? e.y);
      const pushD2 = px * px + py * py;
      const pushDot = px * (e._navLastGoalUx || 0) + py * (e._navLastGoalUy || 0);
      const avoiding = now < (e._navAvoidUntil || 0);
      if (avoiding) {
        if (pushD2 > 0.8 && pushDot < -0.5) {
          const pl = Math.sqrt(pushD2);
          this._setNavAvoid(e, px / pl, py / pl, goal.x, goal.y, r, now, 280, false);
        } else if (pushD2 <= 0.8) {
          e._navAvoidUntil = Math.min(e._navAvoidUntil, now + 110);
        }
      } else if (pushD2 > 4 && pushDot < -1.5) {
        const pl = Math.sqrt(pushD2);
        this._setNavAvoid(e, px / pl, py / pl, goal.x, goal.y, r, now, 420, false);
      }
    }
    let replanned = false;
    const keyChanged = typeof key === 'string' ? (e._navKey !== key) : false;
    if (keyChanged || !e._nav || gm > 150 || (!e._nav.length && dist(e, goal) > 6)) {
      e._nav = (dist(e, goal) <= 1200 && this.nav.segmentClear(e.x, e.y, goal.x, goal.y, r))
        ? [{ x: goal.x, y: goal.y }]
        : this.nav.findPath(e.x, e.y, goal.x, goal.y, r);
      e._navKey = key;
      e._navGoal = { x: goal.x, y: goal.y };
      e._navPx = e.x; e._navPy = e.y; e._navPAt = now; e._navMovedAt = now; e._navStalls = 0;
      replanned = true;
    }
    if (!replanned && e._nav && e._nav.length) {
      if (e._navPAt == null || !continuous) { e._navPx = e.x; e._navPy = e.y; e._navPAt = now; }
      e._navMovedAt = now;
      const moved2 = (e.x - e._navPx) ** 2 + (e.y - e._navPy) ** 2;
      if (moved2 > 100) {
        e._navPx = e.x; e._navPy = e.y; e._navPAt = now; e._navStalls = 0;
      } else if (now - e._navPAt > 600) {
        const stalls = (e._navStalls || 0) + 1;
        let unstuck = false;
        if (stalls >= 3) {
          const p = this.nav.nearestFree(e.x, e.y, r + 6);
          if (Math.hypot(p.x - e.x, p.y - e.y) > 1) {
            e.x = p.x; e.y = p.y;
            unstuck = true;
          }
          e._navStalls = 0;
        } else {
          e._navStalls = stalls;
        }
        if (!unstuck && e.champ) {
          const gdx = goal.x - e.x, gdy = goal.y - e.y, gd = Math.hypot(gdx, gdy) || 1;
          this._setNavAvoid(e, -gdx / gd, -gdy / gd, goal.x, goal.y, r, now, 500, true);
        }
        e._nav = this.nav.findPath(e.x, e.y, goal.x, goal.y, r);
        e._navGoal = { x: goal.x, y: goal.y };
        e._navPx = e.x; e._navPy = e.y; e._navPAt = now;
      }
    }
    const wp = e._nav[0];
    if (!wp) { e._navLastX = e.x; e._navLastY = e.y; e._navLastStep = 0; return true; }
    const stepLen = speed * dt;
    if (now < (e._navAvoidUntil || 0) && this.nav.moveSlide) {
      const gdx = goal.x - e.x, gdy = goal.y - e.y, gd = Math.hypot(gdx, gdy);
      if (gd > 12 && stepLen > 0) {
        const lux = gdx / gd, luy = gdy / gd;
        let sx = (e._navAvoidX || 0) * 0.88 + lux * 0.12;
        let sy = (e._navAvoidY || 0) * 0.88 + luy * 0.12;
        const sl = Math.hypot(sx, sy) || 1;
        sx /= sl; sy /= sl;
        const m = this.nav.moveSlide(e.x, e.y, e.x + sx * stepLen, e.y + sy * stepLen, r);
        const moved = Math.hypot(m.x - e.x, m.y - e.y);
        e.x = m.x; e.y = m.y;
        if (e.champ) { e._mvx = sx; e._mvy = sy; }
        if (m.hit && moved < stepLen * 0.4) {
          this._setNavAvoid(e, -lux, -luy, goal.x, goal.y, r, now, 420, true);
        }
        e._navLastX = e.x; e._navLastY = e.y; e._navLastGoalUx = lux; e._navLastGoalUy = luy; e._navLastStep = stepLen;
        return false;
      }
      e._navAvoidUntil = 0;
    }
    let arrived = false;
    let lastGoalUx = e._navLastGoalUx || 0, lastGoalUy = e._navLastGoalUy || 0;
    if (this.nav.moveSlide) {
      const dx = wp.x - e.x, dy = wp.y - e.y, d = Math.hypot(dx, dy);
      if (d < 1) {
        e._nav.shift(); arrived = !e._nav.length;
      } else {
        lastGoalUx = dx / d; lastGoalUy = dy / d;
        const s = Math.min(d, stepLen);
        const m = this.nav.moveSlide(e.x, e.y, e.x + lastGoalUx * s, e.y + lastGoalUy * s, r);
        e.x = m.x; e.y = m.y;
        if (e.champ) { e._mvx = lastGoalUx; e._mvy = lastGoalUy; }
        const rem = Math.hypot(e.x - wp.x, e.y - wp.y);
        if ((!m.hit && s >= d) || rem < 2) {
          e._nav.shift(); arrived = !e._nav.length;
          if (!arrived && e._nav.length > 1) {
            const endWp = e._nav[e._nav.length - 1];
            if (this.nav.segmentClear(e.x, e.y, endWp.x, endWp.y, r)) e._nav = [endWp];
          }
        } else if (m.hit && e._nav.length === 1 && this.nav.isBlocked(goal.x, goal.y, r) && rem < 4) {
          e._nav.shift(); arrived = true;
        }
      }
    } else {
      if (this._step(e, wp, speed, dt)) { e._nav.shift(); arrived = !e._nav.length; }
      const q = this.nav.pushOut(e.x, e.y, r); e.x = q.x; e.y = q.y;
    }
    e._navLastX = e.x; e._navLastY = e.y; e._navLastGoalUx = lastGoalUx; e._navLastGoalUy = lastGoalUy; e._navLastStep = arrived ? 0 : stepLen;
    return arrived;
  }

  /** Nearest enemy of `src` within range; minion > champion > structure for minions. Early-outs by priority tier. */
  _nearestEnemy(src, range, champFirst) {
    const st = this.state, foe = ENEMY[src.team];
    const r2 = range * range;
    const sx = src.x, sy = src.y;
    const findChamp = () => {
      let bc = null, bcd2 = r2;
      for (const c of st.champions.values()) {
        if (c.dead || c.team !== foe || this._hiddenFrom(c, src.team) || !this._isTargetable(c, src)) continue;
        const dx = c.x - sx, dy = c.y - sy, d2 = dx * dx + dy * dy;
        if (d2 < bcd2) { bcd2 = d2; bc = c; }
      }
      return bc;
    };
    const findUnit = () => {
      let bu = null, bud2 = r2, bo = null, bod2 = r2;
      this._forUnitsNear(sx, sy, range + 60, (u) => {
        if (!u.alive || u.team !== foe || u.kind === 'pet' || this._hiddenFrom(u, src.team)) return;
        const dx = u.x - sx, dy = u.y - sy, d2 = dx * dx + dy * dy;
        if (u.kind === 'obj') { if (d2 < bod2) { bod2 = d2; bo = u; } return; }
        if (d2 < bud2) { bud2 = d2; bu = u; }
      });
      return { bu, bo };
    };
    const findStruct = () => {
      let bs = null, bsd = range;
      for (const s of st.structures.values()) {
        if (!s.alive || s.invulnerable || s.team !== foe) continue;
        const sr = this._radius(s);
        const dx = s.x - sx, dy = s.y - sy;
        const lim = bsd + sr;
        if (dx * dx + dy * dy >= lim * lim) continue;
        const d = Math.hypot(dx, dy) - sr;
        if (d < bsd) { bsd = d; bs = s; }
      }
      return bs;
    };
    if (champFirst) {
      const bc = findChamp();
      if (bc) return bc;
      const { bu, bo } = findUnit();
      return bu || findStruct() || bo;
    }
    const { bu, bo } = findUnit();
    if (bu) return bu;
    return findChamp() || findStruct() || bo;
  }

  _resumeMinionPath(u) {
    if (!u._path || u._path.length < 2) return;
    let best = u._wp || 1, bestD = Infinity;
    for (let i = Math.max(0, (u._wp || 1) - 1); i < u._path.length - 1; i++) {
      const a = u._path[i], b = u._path[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const l2 = dx * dx + dy * dy || 1;
      const k = Math.max(0, Math.min(1, ((u.x - a.x) * dx + (u.y - a.y) * dy) / l2));
      const d = Math.hypot(u.x - (a.x + dx * k), u.y - (a.y + dy * k));
      if (d < bestD) { bestD = d; best = i + 1; }
    }
    u._wp = Math.max(u._wp || 1, best);
  }

  /** Soft repulsion so lane minions spread cleanly into melee-front / caster-back formation instead of stacking. */
  _separateUnits() {
    const arr = this._sepList;
    arr.length = 0;
    const now = this.t;
    for (const u of this.state.units.values()) {
      if (!u.alive || u._resetting || R.EPICS[u.kind] || u.kind === 'pet' || u.kind === 'obj' || u.kind === 'ward' || u.kind === 'dummy') continue;
      if ((u._carriedUntil || 0) > now) continue;
      if (u.kind === 'siege_bot' && u._chargeState === 'dash') continue;
      u._pushed = false;
      arr.push(u);
    }
    if (arr.length < 2) return;
    arr.sort(byDiag);
    let maxR = 0;
    for (let i = 0; i < arr.length; i++) {
      const r = this._radius(arr[i]);
      arr[i]._sepR = r;
      if (r > maxR) maxR = r;
    }
    for (let i = 0; i < arr.length; i++) {
      const a = arr[i];
      const reach = ((a._sepR + maxR) * 0.8 + 2) * 2;
      for (let j = i + 1; j < arr.length; j++) {
        const b = arr[j];
        if ((b.x + b.y) - (a.x + a.y) > reach) break;
        const min = (a._sepR + b._sepR) * 0.8;
        const dx = b.x - a.x;
        if (dx > min || dx < -min) continue;
        const dy = b.y - a.y;
        if (dy > min || dy < -min) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2);
        let nx, ny;
        if (d > 0.01) { nx = dx / d; ny = dy / d; } else { const ang = (i * 7 + j) % 6.28; nx = Math.cos(ang); ny = Math.sin(ang); }
        const push = (min - d) * 0.25;
        a.x -= nx * push; a.y -= ny * push; a._pushed = true;
        b.x += nx * push; b.y += ny * push; b._pushed = true;
      }
    }
    for (let i = 0; i < arr.length; i++) {
      const u = arr[i];
      if (!u._pushed) continue;
      const r = this._navR(u);
      if (r > 0 && this.nav.isBlocked(u.x, u.y, r)) {
        const q = this.nav.pushOut(u.x, u.y, r);
        u.x = q.x; u.y = q.y;
      }
    }
  }

  /** Champion-on-champion damage: nearby lane minions of the victim's team aggro the attacker briefly. */
  _callForHelp(attacker, victim, now) {
    if (!attacker || !victim || attacker.team === victim.team) return;
    const aggroR = R.MINION_AGGRO_RANGE || 520;
    this._forUnitsNear(attacker.x, attacker.y, aggroR + 40, (m) => {
      if (!m.alive || !R.MINIONS[m.kind] || m.team !== victim.team) return;
      if (dist(m, attacker) > aggroR) return;
      if (m._tgt === attacker.id) { m._forcedUntil = now + MINION_CHAMP_AGGRO_MS; return; }
      const cur = m._tgt ? this._ent(m._tgt) : null;
      if (cur && cur.champ && now < (m._forcedUntil || 0)) return;
      m._tgt = attacker.id;
      m._forcedUntil = now + MINION_CHAMP_AGGRO_MS;
    });
  }

  _unitTick(u, dt) {
    if (!u.alive) return;
    if (u.kind === 'dummy') {
      if (u._lastHitAt && this.t - u._lastHitAt >= 2500) {
        u.hp = u.maxHp; u._lastHitAt = 0; u._dmgLog = [];
        u._sessionTotal = 0; u._hits = 0; u._byType = { physical: 0, magic: 0, true: 0 };
      }
      return;
    }
    if (u.kind === 'obj') return; // placed objects are driven by _tickObjs
    if ((u._carriedUntil || 0) > this.t) return; // carried by a Hard Deadline charge
    if (u.kind === 'pet') { if (u._drone) this._droneTick(u, dt); else this._petTick(u, dt); return; }
    if (u.kind === 'ward') { if (this.t >= (u._expiresAt || 0)) u.alive = false; return; }
    if (u.kind === 'siege_bot') { this._tickSiegeBot(u, dt); return; }
    const sp = u._spec || R.MINIONS[u.kind] || {};
    let target = null;
    if (!u.campId && R.MINIONS[u.kind]) {
      const now = this.t;
      target = u._tgt ? this._ent(u._tgt) : null;
      if (target && (!this._alive(target) || target.team === u.team || target.team === 'neutral' || (isStruct(target) && target.invulnerable) || this._hiddenFrom(target, u.team) || !this._isTargetable(target, u) || (dist(u, target) - this._radius(target)) > MINION_CHASE_RANGE)) {
        target = null;
        u._tgt = '';
        u._forcedUntil = 0;
        u._retargetAt = 0;
        this._resumeMinionPath(u);
      }
      if (now >= (u._retargetAt || 0) && now >= (u._forcedUntil || 0)) {
        u._retargetAt = now + MINION_RETARGET_MS + Math.random() * 60;
        const n = this._nearestEnemy(u, R.MINION_AGGRO_RANGE, false);
        if (n && (!target || (!target.champ && isStruct(target) && !isStruct(n)))) target = n;
        else if (!target) target = n;
      }
    } else {
      target = this._ent(u._aggro);
      if (!this._alive(target) || dist(target, u._home) > R.CAMP_LEASH_RADIUS) { u._aggro = ''; target = null; }
      if (!target) {
        if (dist(u, u._home) < 2 || this._moveAlong(u, u._home, sp.speed, dt, 'home')) {
          u._resetting = false;
          u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.5 * dt);
        } else {
          u._resetting = true;
        }
        return;
      }
      u._resetting = false;
    }
    u._tgt = target ? target.id : '';
    if (target) {
      const hasDeadlineAura = !u.campId && R.MINIONS[u.kind] && this._hasDeadlineAuraNear(u);
      const dlCfg = hasDeadlineAura ? deadlineBuffCfg() : null;
      const bonusRange = (hasDeadlineAura && (u.kind === 'ranged' || u.kind === 'siege')) ? dlCfg.minionRangeBonus : 0;
      const reach = (sp.range || 90) + bonusRange + this._radius(target);
      if (dist(u, target) > reach) {
        if (u.campId || R.EPICS[u.kind]) this._moveAlong(u, target, sp.speed || 170, dt, target.id);
        else this._stepNav(u, target, sp.speed || 170, dt);
      } else if (this.t >= u._atkAt) {
        u._atkAt = this.t + (sp.atkMs || 1300);
        let mDmg = this._hasAlliedSuperNear(u) ? sp.dmg * (1 + (R.MINIONS.super?.auraDmgPct || 0.25)) : sp.dmg;
        if (hasDeadlineAura) mDmg *= (1 + dlCfg.minionBuffPct);
        this._attack(u, target, mDmg, (sp.range || 0) > 200);
      }
    } else if (u._path) {
      const wp = u._path[Math.min(u._wp, u._path.length - 1)];
      if (this._stepNav(u, wp, sp.speed, dt) && u._wp < u._path.length) u._wp++;
      if (u._wp >= u._path.length) { // march on the enemy core
        const core = this.state.structures.get(`${ENEMY[u.team]}_core`);
        if (core) this._stepNav(u, core, sp.speed, dt);
      }
    }
  }

  _hasAlliedSuperNear(m) {
    if (!m || !R.MINIONS[m.kind] || m.kind === 'super') return false;
    const list = this._superUnits?.[m.team];
    if (!list || !list.length) return false;
    const r = R.MINIONS.super?.auraRadius || 500;
    const r2 = r * r;
    for (let i = 0; i < list.length; i++) {
      const u = list[i];
      if (!u.alive) continue;
      const dx = u.x - m.x, dy = u.y - m.y;
      if (dx * dx + dy * dy <= r2) return true;
    }
    return false;
  }

  _hasDeadlineAuraNear(m) {
    if (!m || !R.MINIONS[m.kind]) return false;
    const holders = this._deadlineHolders?.[m.team];
    if (!holders || !holders.length) return false;
    const r = deadlineBuffCfg().auraRadius;
    const r2 = r * r;
    for (let i = 0; i < holders.length; i++) {
      const c = holders[i];
      if (c.dead) continue;
      const dx = c.x - m.x, dy = c.y - m.y;
      if (dx * dx + dy * dy <= r2) return true;
    }
    return false;
  }

  /** Out-of-combat repair, 15s pre-respawn warning, and 300s authoritative respawn for Deploy Gate Inhibitors. */
  _tickStructures(dt, now) {
    const st = this.state;
    st.structures.forEach((s) => {
      if (s.kind !== 'inhibitor') return;
      if (s.alive) {
        if (s.hp < s.maxHp && now - (s.lastDamagedAt || 0) >= R.INHIBITOR.regenDelayMs) {
          s.hp = Math.min(s.maxHp, s.hp + R.INHIBITOR.regenPerSec * dt);
        }
      } else if (s._respawnAt > 0) {
        const owner = this._teamLabel(s.team);
        const col = R.TEAM_INFO?.[s.team]?.css || (s.team === 'blue' ? '#39c2ff' : '#ff5e5e');
        const laneLabel = String(s.lane || '').toUpperCase();
        if (!s._warned15 && now >= s._respawnAt - R.INHIBITOR.warnBeforeMs) {
          s._warned15 = true;
          this.emit('announce', {
            cue: 'inhib_soon',
            team: s.team,
            title: 'DEPLOY GATE REBOOTING',
            sub: `${owner}'s ${laneLabel} Deploy Gate respawns in 15s`,
            color: col,
          });
          this.emit('feed', { text: `${owner}'s ${s.lane} Deploy Gate respawns in 15s`, color: col });
        }
        if (now >= s._respawnAt) {
          s.alive = true;
          s.hp = s.maxHp;
          s._respawnAt = 0;
          s._warned15 = false;
          s.lastDamagedAt = 0;
          this._refreshInvulnerability();
          this._syncObjectives();
          this.emit('announce', {
            cue: 'inhib_respawn',
            team: s.team,
            title: 'DEPLOY GATE ONLINE',
            sub: `${owner}'s ${laneLabel} Deploy Gate respawned - Production Mechs halted`,
            color: col,
          });
          this.emit('feed', { text: `${owner}'s ${s.lane} Deploy Gate has respawned`, color: col });
        }
      }
    });
  }

  /**
   * Structure target (towers & Production Server):
   * 1) Enemy champion who hurt an allied champion within 2.0s while victim is within range + 200px.
   * 2) Sticky current target if alive, targetable, visible, and in range.
   * 3) Nearest enemy minion (siege_bot / super / siege ahead of regular minions).
   * 4) Nearest enemy champion in range.
   */
  _towerTarget(s, rng) {
    const st = this.state;
    const now = this.t;
    const victimLim = rng + TOWER_AGGRO_VICTIM_PAD;
    let best = null, bestD = Infinity;
    // 1. Priority aggro: enemy champion who damaged an allied champion near this tower within 2.0s
    for (const c of st.champions.values()) {
      if (c.dead || c.team === s.team || this._hiddenFrom(c, s.team) || !this._isTargetable(c, s)) continue;
      const lh = c._lastChampHit;
      if (!lh || now - lh.t > TOWER_AGGRO_MS) continue;
      const d = dist(s, c);
      if (d > rng + CHAMP_RADIUS || d >= bestD) continue;
      const vic = st.champions.get(lh.id);
      if (!vic || vic.team !== s.team || vic.dead || dist(s, vic) > victimLim) continue;
      best = c; bestD = d;
    }
    if (best) return best;
    // 2. Sticky current target
    const cur = s.targetId ? this._ent(s.targetId) : null;
    if (cur && this._alive(cur) && cur.team !== s.team && cur.team !== 'neutral'
      && cur.kind !== 'pet' && cur.kind !== 'obj' && cur.kind !== 'ward'
      && dist(s, cur) <= rng + this._radius(cur)
      && !this._hiddenFrom(cur, s.team) && this._isTargetable(cur, s)) {
      return cur;
    }
    // 3. Nearest enemy minion via spatial grid (siege_bot / super / siege ahead of regular minions)
    let bestTier = 9;
    bestD = Infinity;
    this._forUnitsNear(s.x, s.y, rng + 60, (u) => {
      if (!u.alive || u.team === s.team || u.team === 'neutral' || u.kind === 'pet' || u.kind === 'obj' || u.kind === 'ward' || this._hiddenFrom(u, s.team)) return;
      const d = dist(s, u);
      if (d > rng + this._radius(u)) return;
      const tier = (u.kind === 'siege_bot' || u.kind === 'super' || u.kind === 'siege') ? 0 : 1;
      if (tier < bestTier || (tier === bestTier && d < bestD)) { bestTier = tier; bestD = d; best = u; }
    });
    if (best) return best;
    // 4. Nearest enemy champion in range
    bestD = Infinity;
    for (const c of st.champions.values()) {
      if (c.dead || c.team === s.team || this._hiddenFrom(c, s.team) || !this._isTargetable(c, s)) continue;
      const d = dist(s, c);
      if (d <= rng + CHAMP_RADIUS && d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  /** Structure AI: throttled 10 Hz idle scans, continuous targetId telegraph, and 220ms lock-on delay on champion switch. */
  _towerTick(s) {
    if (!s.alive || (s.kind !== 'tower' && s.kind !== 'core')) { s.targetId = ''; return; }
    const cfg = s.kind === 'core' ? R.CORE : R.TOWER;
    const rng = cfg.range || R.TOWER.range;
    const now = this.t;
    const prevId = s.targetId || '';
    let t = prevId ? this._ent(prevId) : null;
    const curValid = !!(t && this._alive(t) && t.team !== s.team && t.team !== 'neutral'
      && dist(s, t) <= rng + this._radius(t) && !this._hiddenFrom(t, s.team) && this._isTargetable(t, s));
    // Throttle idle scans to 10 Hz; rescan immediately on target loss or every 100ms for aggro switches.
    if (!curValid) {
      if (!prevId && now < (s._scanAt || 0)) return;
      t = this._towerTarget(s, rng);
      s._scanAt = now + TOWER_IDLE_SCAN_MS;
    } else if (now >= (s._scanAt || 0)) {
      t = this._towerTarget(s, rng);
      s._scanAt = now + TOWER_IDLE_SCAN_MS;
    }
    const nextId = t ? t.id : '';
    if (nextId !== prevId) {
      s.targetId = nextId;
      if (t && t.champ) {
        // 220ms lock-on laser telegraph before firing when switching onto a champion.
        s._atkAt = Math.max(s._atkAt || 0, now + TOWER_LOCKON_MS);
      }
    }
    if (!t) { s._rampId = ''; s._rampCount = 0; return; }
    if (now < s._atkAt) return;
    s._atkAt = now + (cfg.atkMs || R.TOWER.atkMs);
    const baseDmg = s.kind === 'core' ? (R.CORE.dmgChamp || 300) : (R.TOWER.dmgChampByTier?.[s.tier] ?? R.TOWER.dmgChamp);
    const unitPct = t.kind === 'siege_bot'
      ? (cfg.dmgSiegeBotPctMaxHp ?? R.TOWER.dmgSiegeBotPctMaxHp ?? 0.10)
      : t.kind === 'super'
        ? (cfg.dmgSuperPctMaxHp ?? R.TOWER.dmgSuperPctMaxHp ?? 0.08)
        : (cfg.dmgMinionPctMaxHp ?? R.TOWER.dmgMinionPctMaxHp);
    let dmg = t.champ ? baseDmg : Math.round(t.maxHp * unitPct);
    if (t.champ) {
      if (s._rampId === t.id) s._rampCount = Math.min(6, (s._rampCount || 0) + 1);
      else { s._rampId = t.id; s._rampCount = 0; }
      dmg *= 1 + s._rampCount * (cfg.dmgChampRampPct ?? 0.25);
    } else {
      s._rampId = ''; s._rampCount = 0;
    }
    this._attack(s, t, dmg, true, true);
  }

  _refreshInvulnerability() {
    const st = this.state;
    st.structures.forEach((s) => {
      if (this.towersInvuln && s.alive) { s.invulnerable = true; return; }
      s.invulnerable = s.alive && s._req.length > 0 && !s._req.some((id) => st.structures.get(id)?.alive === false);
    });
  }

  _tickSpellCharges(c, t = this.t) {
    for (const K of ['D', 'F']) {
      const sp = SPELLS[c['spell' + K]];
      if (!sp || !(sp.maxCharges > 1)) continue;
      let charges = c['charges' + K] ?? sp.maxCharges;
      let nextAt = c['_spellRech' + K] || 0;
      if (charges < sp.maxCharges && nextAt > 0 && t >= nextAt) {
        const augMul = c.augments?.includes('flash_cache') ? 0.8 : 1;
        const rechMs = spellCooldownMs(sp, c.level, augMul);
        while (charges < sp.maxCharges && nextAt > 0 && t >= nextAt) {
          charges++;
          nextAt = charges < sp.maxCharges ? nextAt + rechMs : 0;
        }
        c['charges' + K] = charges;
        c['_spellRech' + K] = nextAt;
      }
      const castCd = c['_spellCastCd' + K] || 0;
      c['cd' + K] = charges > 0 ? (castCd > t ? castCd : 0) : Math.max(castCd, nextAt);
    }
  }

  _aaWindupMs(c) {
    const baseAs = Math.max(0.2, CHAMPIONS[c.champ]?.base?.as || 0.7);
    const bonusAs = Math.max(0, (c.as || baseAs) / baseAs - 1);
    return Math.max(65, Math.min(200, Math.round(175 / (1 + bonusAs))));
  }

  _startAaWindup(c, target, t) {
    if (t < c._atkAt || c._aaWindup || (c.disarmUntil || 0) > t || (c.polyUntil || 0) > t || c._noAtk || c._attach) return false;
    const wMs = this._aaWindupMs(c);
    c._aaWindup = { tid: target.id, startedAt: t, readyAt: t + wMs };
    c.action = 'attack';
    c.action_seq++;
    return true;
  }

  _tickAaWindup(c, t) {
    const wu = c._aaWindup;
    if (!wu) return false;
    if (c.dead || c.stunnedUntil > t || (c.disarmUntil || 0) > t || (c.polyUntil || 0) > t || c._noAtk || c._attach || c._dispUntil > t || this._ccLocked(c, t)) {
      c._aaWindup = null;
      return false;
    }
    const target = this._ent(wu.tid);
    if (!this._alive(target) || target.team === c.team || target.kind === 'pet' || this._hiddenFrom(target, c.team) || !this._isTargetable(target, c)
      || dist(c, target) > c.range + this._radius(target) + 80) {
      c._aaWindup = null;
      return false;
    }
    if (t < wu.readyAt) return true;
    c._aaWindup = null;
    c._atkAt = Math.max(t, wu.startedAt + 1000 / Math.max(0.2, c.as));
    this._attack(c, target, c.ad, CHAMPIONS[c.champ].ranged);
    this.b3.onAttack(c);
    return false;
  }

  _champTick(c, dt) {
    const t = this.t;
    this._tickSpellCharges(c, t);
    if (c.dead) { if (c._arena || c._rico || c._attach || c._tkUse || c._tkPull) this.b3.onDeath(c); if (t >= c.respawnAt) this._respawn(c); return; }
    this._kitTick(c, t, dt);
    if (c.dead) return;
    // Tower Heal Relics pickup (own team only, restores 18% HP + 15% Mana, 60s respawn)
    if (this.state.relics && (c.hp < c.maxHp - 5 || c.mana < c.maxMana - 5)) {
      for (const rl of this.state.relics) {
        if (rl.team !== c.team || rl.upAt > t) continue;
        const dx = c.x - rl.x, dy = c.y - rl.y;
        if (dx * dx + dy * dy <= 68 * 68) {
          rl.upAt = t + 60000;
          this._healChamp(c, c.maxHp * 0.18, c, false);
          c.mana = Math.min(c.maxMana, c.mana + c.maxMana * 0.15);
          this.emit('fx', { k: 'heal', x: Math.round(c.x), y: Math.round(c.y), r: 75 });
          break;
        }
      }
    }
    // Efficient Farming augment parity (+18g every 10s, matching TeamRoom.js:2964)
    const augs = c.augments || [];
    if (augs.includes('efficient_farming')) {
      if (!c._farmTickAt) c._farmTickAt = t + 10000;
      else if (t >= c._farmTickAt) { c._farmTickAt = t + 10000; c.gold += 18; }
    }
    // Zero-allocation buff tag assembly
    const tags = this._tagBuf;
    tags.length = 0;
    const buffsMap = c._buffs;
    for (const k in buffsMap) {
      if (buffsMap[k] > t) tags.push(k);
    }
    if (c.recallUntil) tags.push('recall');
    if (c._coffeeUntil > t) { tags.push('coffee'); this._healChamp(c, (160 / 6) * dt, c, true); c.mana = Math.min(c.maxMana, c.mana + 70 / 6 * dt); }
    if ((c._blueBuffUntil || 0) > t) { tags.push('blueBuff'); c.mana = Math.min(c.maxMana, c.mana + c.maxMana * 0.03 * dt); }
    if ((c._redBuffUntil || 0) > t) { tags.push('redBuff'); }
    if ((c._spellShieldUntil || 0) > t) tags.push('spellshield');
    if ((c._stealthUntil || 0) > t) tags.push('stealth');
    if ((c._stasisUntil || 0) > t) tags.push('stasis');
    if ((c._grievousUntil || 0) > t) tags.push('grievous');
    if ((c._lastStandUntil || 0) > t) tags.push('lastStand');
    if ((c.silencedUntil || 0) > t) tags.push('silenced');
    const dlOn = (c._deadlineUntil || 0) > t;
    if (dlOn) tags.push('deadline');
    if ((this._sprintStacks?.[c.team] || 0) >= R.RELEASE_SOUL.stacksRequired) tags.push(R.RELEASE_SOUL.id);
    if (c._ghostUntil > t) tags.push('ghost');
    if (c._ignite) {
      const ig = c._ignite;
      if (t >= ig.until + 10) c._ignite = null;
      else {
        tags.push('ignited');
        while (ig.next <= Math.min(t, ig.until)) { ig.next += 500; this._damage(c, ig.tick, this._ent(ig.src), false, true, 'true', { slot: 'spell', kind: 'burn', label: 'Ignite / Hotfix' }); if (c.dead) return; }
      }
    }
    const msOn = c._spMsUntil > t;
    const pfOn = (c._prefetchUntil || 0) > t;
    const soulMsOn = (c._soulMsUntil || 0) > t;
    if (msOn !== !!c._msOn || pfOn !== !!c._pfOn || soulMsOn !== !!c._soulMsOn || dlOn !== !!c._deadlineOn) {
      c._msOn = msOn; c._pfOn = pfOn; c._soulMsOn = soulMsOn; c._deadlineOn = dlOn;
      this._recalc(c, false);
    }
    // Bush Hacker & Shadow Ops synergy transitions
    const inBush = !!c._bush;
    if (inBush && !c._wasInBush && augs.includes('bush_hacker') && (c._augCd.bush_hacker || 0) <= t) {
      c._augCd.bush_hacker = t + 12000;
      for (const foe of this.state.champions.values()) {
        if (!foe.dead && foe.team !== c.team && dist(foe, c) <= 750) foe._revealUntil = Math.max(foe._revealUntil || 0, t + 2000);
      }
    }
    if (!inBush && c._wasInBush && augs.includes('bush_hacker') && augs.includes('ghost_protocol') && (c._augCd.shadow_ops || 0) <= t) {
      c._augCd.shadow_ops = t + 8000;
      c._spMsUntil = Math.max(c._spMsUntil || 0, t + 2000);
      c._spMsPct = Math.max(c._spMsPct || 0, 0.2);
      this._recalc(c, false);
    }
    c._wasInBush = inBush;
    this._ccTags(c, t, tags); // v6.1: `cc:` tags after `silenced`, BEFORE every `kit:` tag, in CC_PRIORITY order
    this._kitTags(c, t, tags); // v6: `kit:` tags AFTER the existing tags, fixed order (contract 3.2)
    const bGold = R.shutdownBountyGold(c._streak || 0);
    if (bGold > 0) tags.push(`kit:bounty:${bGold}`);
    let exSig = '';
    const extMap = c._ext;
    for (const k in extMap) {
      const ex = extMap[k];
      if (ex && ex.until > t) exSig = exSig ? `${exSig}|${k}` : k;
    }
    if (exSig !== c._extSig) { c._extSig = exSig; this._recalc(c, false); }
    const bstr = tags.join(',');
    if (bstr !== c.buffs) { c.buffs = bstr; this._recalc(c, false); }
    if (c.shield > 0 && t > c._shieldUntil) c.shield = 0;
    const inFountain = dist(c, this.world.fountain[c.team]) <= R.FOUNTAIN_RADIUS;
    if (!inFountain && !c.dead && c._undoStack && c._undoStack.length) this._clearUndo(c);
    const enemyFountain = this.world.fountain[ENEMY[c.team]];
    if (enemyFountain && dist(c, enemyFountain) <= R.FOUNTAIN_RADIUS) {
      this._damage(c, R.FOUNTAIN_LASER_DPS * dt, null, false, true, 'true', { sourceId: 'fountain', slot: 'tower', kind: 'tower', label: 'Fountain Laser' });
      if (c.dead) return;
    }
    // 4x out-of-combat HP & mana regen parity (matching TeamRoom.js:3002-3013)
    const lastDmgAt = Math.max(c._lastDamagedAt || 0, c.lastDamagedAt || 0);
    const oocMs = Math.max(8000, R.OUT_OF_COMBAT_MS || 8000);
    const isOoc = (t - lastDmgAt) >= oocMs;
    const oocMul = isOoc ? 4 : 1;
    const healMul = this._healMul(c);
    const hpRate = inFountain ? R.FOUNTAIN_HEAL_PER_SEC : (R.HP_REGEN_PCT_PER_SEC * oocMul);
    c.hp = Math.min(c.maxHp, c.hp + c.maxHp * hpRate * dt * healMul);
    const sprintB = R.sprintBonusesFor(this._sprintStacks?.[c.team] || 0);
    if (sprintB.oocHpRegenPerSec > 0 && c.hp < c.maxHp && isOoc) {
      c.hp = Math.min(c.maxHp, c.hp + c.maxHp * sprintB.oocHpRegenPerSec * dt * healMul);
    }
    const manaRate = inFountain ? R.FOUNTAIN_MANA_PER_SEC : (R.MANA_REGEN_PCT_PER_SEC * oocMul);
    c.mana = Math.min(c.maxMana, c.mana + (c.maxMana * manaRate + (c._manaRegen || 0)) * dt);
    if (t - this.state.startedAt > R.PASSIVE_GOLD_DELAY_MS) c._goldAcc = (c._goldAcc || 0) + R.PASSIVE_GOLD_PER_SEC * dt;
    if (c._goldAcc >= 1) { c.gold += Math.floor(c._goldAcc); c._goldAcc -= Math.floor(c._goldAcc); }
    if (c.recallUntil) {
      if (t >= c.recallUntil) {
        c.recallUntil = 0;
        const bc = c._recallTo && this._objs.find((o) => o.oid === c._recallTo && t < o.until);
        c._recallTo = null;
        if (bc) { const q = this.nav.nearestFree(bc.x, bc.y, CHAMP_RADIUS); c.x = q.x; c.y = q.y; } // no fountain heal
        else { const f = this.world.fountain[c.team]; c.x = f.x; c.y = f.y; }
        c._order = null; c._nav = null; c.attackMove = null; c._aaWindup = null; this._placePet(c);
        if (c.isBot && !c._sparBot && !bc) this._botShop(c);
      }
      return;
    }
    if (c._dispUntil > t) { c._aaWindup = null; return; } // being knocked back
    // Allow bots to use git_revert Cleanse while hard-CC'd (blocked internally under airborne/suppress)
    if (c.isBot) this._botActiveItems(c, true);
    const ccm = this._ccMode(c, t, dt); // v6.1 forced states (suppress > airborne > stun > charm | fear | taunt > root)
    if (ccm === 'done') { c._aaWindup = null; return; }
    // Flush 180ms single-slot buffered cast on the first tick CC / CD clears
    if (c._bufferedCast) {
      if (t > c._bufferedCast.expiresAt) {
        c._bufferedCast = null;
      } else if (!this._noCast(c, t) && c.stunnedUntil <= t && (c.silencedUntil || 0) <= t) {
        const bm = c._bufferedCast.m;
        const bKey = `cd${String(bm.slot || '').toUpperCase()}`;
        if ((c[bKey] || 0) <= t) {
          c._bufferedCast = null;
          this._cast(c, { ...bm, _fromBuffer: true });
          if (c.dead) return;
        }
      }
    }
    if (c.isBot && ccm !== 'forced') {
      this._checkDodge(c, t);
      if (t >= (c.dodgeUntil || 0)) this._botThink(c);
    }
    if (c.stunnedUntil > t) { c._aaWindup = null; return; }
    // Advance in-progress AA windup (releases hit/projectile on readyAt; orb-walk moves immediately after)
    if (this._tickAaWindup(c, t)) return;
    const speed = c.ms * (c.slowUntil > t ? 1 - c.slowPct / 100 : 1), rooted = c.rootedUntil > t;
    if (c.attackMove) {
      const am = c.attackMove;
      const { inRange, approach } = this._acquireAttackMove(c, am);
      if (inRange) {
        c.targetId = inRange.id;
        this._startAaWindup(c, inRange, t);
        return;
      }
      c.targetId = approach ? approach.id : '';
      if (approach) {
        if (!rooted) this._moveAlong(c, approach, speed, dt, am);
        return;
      }
      if (dist(c, am) <= 18) {
        c.attackMove = null; c._order = null; c.targetId = '';
        return;
      }
      if (!rooted && (this._moveAlong(c, am, speed, dt, am) || dist(c, am) <= 18)) {
        c.attackMove = null; c._order = null; c.targetId = '';
      }
      return;
    }
    const o = c._order;
    if (!o) return;
    if (o.type === 'move') { if (!rooted && this._moveAlong(c, o, speed, dt, o)) c._order = null; return; }
    const target = this._ent(o.id);
    if (!this._alive(target) || (target.team === c.team) || target.kind === 'pet' || this._hiddenFrom(target, c.team) || !this._isTargetable(target, c)) { c._order = null; c.targetId = ''; return; }
    if (dist(c, target) > c.range + this._radius(target)) { if (!rooted) this._moveAlong(c, target, speed, dt, o); }
    else this._startAaWindup(c, target, t);
  }

  _ensureTeamJunglers() {
    if (!this._botCfg?.useJungle) return;
    const st = this.state;
    for (const team of ['blue', 'red']) {
      const members = [...st.champions.values()].filter((c) => c.team === team);
      const teamBots = members.filter((c) => c.isBot);
      if (!teamBots.length) continue;
      if (members.some((c) => c._role === 'jungle')) continue;
      const laneCounts = {};
      for (const m of members) laneCounts[m._role] = (laneCounts[m._role] || 0) + 1;
      let best = null, bestScore = -Infinity;
      for (const b of teamBots) {
        const def = CHAMPIONS[b.champ] || {};
        let sc = 0;
        if (def.lane === 'jungle') sc += 5;
        if (def.role === 'Fighter' || def.role === 'Assassin' || def.role === 'Tank') sc += 2;
        if ((laneCounts[b._role] || 0) > 1) sc += 3;
        if (b._role === 'mid' && (laneCounts.mid || 0) <= 1 && teamBots.length < 4) sc -= 4;
        if (sc > bestScore) { bestScore = sc; best = b; }
      }
      if (best) {
        best._role = 'jungle';
        best.role = 'jungle';
        best._campCircuitIdx = 0;
        if (best.spellD !== 'smite' && best.spellF !== 'smite') {
          best.spellF = 'smite';
          best.chargesF = spellInitialCharges('smite');
        }
      }
    }
  }

  _campUnitsAlive(campId) {
    const out = [];
    this.state.units.forEach((u) => {
      if (u.alive && u.team === 'neutral' && u.campId === campId) out.push(u);
    });
    return out;
  }

  _nextJungleCamp(c) {
    let nearBest = null, nearD = 900;
    for (let i = 0; i < JUNGLE_CIRCUIT.length; i++) {
      const cid = `${c.team}_${JUNGLE_CIRCUIT[i]}`;
      const camp = CAMPS.find((k) => k.id === cid);
      if (!camp) continue;
      const units = this._campUnitsAlive(cid);
      if (!units.length) continue;
      const d = dist(c, camp);
      if (d < nearD) {
        nearD = d;
        units.sort((a, b) => dist(c, a) - dist(c, b));
        nearBest = { camp, unit: units[0], idx: i };
      }
    }
    if (nearBest) {
      c._campCircuitIdx = nearBest.idx;
      return nearBest;
    }
    const startIdx = (c._campCircuitIdx || 0) % JUNGLE_CIRCUIT.length;
    for (let off = 0; off < JUNGLE_CIRCUIT.length; off++) {
      const idx = (startIdx + off) % JUNGLE_CIRCUIT.length;
      const cid = `${c.team}_${JUNGLE_CIRCUIT[idx]}`;
      const camp = CAMPS.find((k) => k.id === cid);
      if (!camp) continue;
      const units = this._campUnitsAlive(cid);
      if (units.length) {
        c._campCircuitIdx = idx;
        units.sort((a, b) => dist(c, a) - dist(c, b));
        return { camp, unit: units[0], idx };
      }
    }
    c._campCircuitIdx = (startIdx + 1) % JUNGLE_CIRCUIT.length;
    return null;
  }

  _isInTeamTowerRange(pos, towerTeam, pad = 60) {
    const r = (R.TOWER?.range || 600) + pad;
    for (const s of this.state.structures.values()) {
      if (s.alive && s.team === towerTeam && s.kind === 'tower' && dist(pos, s) <= r) return true;
    }
    return false;
  }

  _findGankTarget(c) {
    if (this.t < (c._nextGankAt || 0) || c.hp / Math.max(1, c.maxHp) < 0.58) return null;
    const ownF = this.world.fountain[c.team];
    const foeF = this.world.fountain[ENEMY[c.team]];
    let best = null, bestScore = 0.65;
    this.state.champions.forEach((e) => {
      if (e.dead || e.team === c.team || this._hiddenFrom(e, c.team) || !this._isTargetable(e, c)) return;
      const hpFrac = e.hp / Math.max(1, e.maxHp);
      if (this._isInTeamTowerRange(e, e.team, 60) && !(hpFrac <= 0.25 && c.level >= 6)) return;
      const lowHpScore = (1 - hpFrac) * 1.4;
      const pushedScore = dist(e, ownF) < dist(e, foeF) ? 0.95 : 0;
      let allyHelp = 0;
      for (const a of this.state.champions.values()) {
        if (a !== c && !a.dead && a.team === c.team && dist(a, e) <= 950 && a.hp / Math.max(1, a.maxHp) > 0.35) {
          allyHelp = 0.5;
          break;
        }
      }
      const score = lowHpScore + pushedScore + allyHelp - dist(c, e) / 2800;
      if (score >= bestScore) { bestScore = score; best = e; }
    });
    if (best) {
      c._gankTargetId = best.id;
      c._gankUntil = this.t + 9000;
      c._nextGankAt = this.t + 14000;
    }
    return best;
  }

  _epicObjectiveFor(c) {
    const st = this.state;
    const hpFrac = c.hp / Math.max(1, c.maxHp);
    if (hpFrac < 0.55) return null;
    const minLevels = { deadline: 6, herald: 5, golden: 3 };
    for (const kind of ['deadline', 'herald', 'golden']) {
      const eu = this._epicUnit(kind);
      if (!eu) continue;
      if ((c.level || 1) < minLevels[kind]) continue;
      const d = dist(c, eu);
      const isJg = c._role === 'jungle';
      let contest = false;
      for (const e of st.champions.values()) {
        if (!e.dead && e.team !== c.team && !this._hiddenFrom(e, c.team) && dist(e, eu) <= 650) { contest = true; break; }
      }
      let nearAllies = 0;
      for (const a of st.champions.values()) {
        if (!a.dead && a.team === c.team && dist(a, eu) <= 1300) nearAllies++;
      }
      if (isJg || (contest && d <= 1600) || (nearAllies >= 2 && d <= 1400)) {
        return { kind: 'attack', unit: eu };
      }
    }
    if (c._role === 'jungle') {
      const upcoming = [
        { at: st.epicGoldenAt, pos: EPIC_SPOTS.golden, minLv: 3 },
        { at: (!this._heraldDone && !this._heraldUp) ? this._heraldAt : 0, pos: EPIC_SPOTS.deadline, minLv: 5 },
        { at: st.epicDeadlineAt, pos: EPIC_SPOTS.deadline, minLv: 6 },
      ];
      for (const u of upcoming) {
        if (u.at > this.t && u.at - this.t <= EPIC_STAGE_BEFORE_MS && (c.level || 1) >= u.minLv) {
          return { kind: 'stage', pos: u.pos };
        }
      }
    }
    return null;
  }

  _maybePlaceWard(c) {
    const cfg = this._botCfg;
    if (!cfg?.useWards || c.dead || c.recallUntil) return false;
    const now = this.t;
    if (now < (c._wardCd || 0) || now < (c._nextWardCheckAt || 0)) return false;
    if (this._hardCc(c, now) || c.hp < c.maxHp * cfg.retreatHp) return false;
    c._nextWardCheckAt = now + 1500;

    const st = this.state;
    const upperHot = this._heraldUp || !!this._epicUnit('deadline')
      || (!this._heraldDone && this._heraldAt > now && this._heraldAt - now <= 45000)
      || (st.epicDeadlineAt > now && st.epicDeadlineAt - now <= 45000);
    const lowerHot = !!this._epicUnit('golden')
      || (st.epicGoldenAt > now && st.epicGoldenAt - now <= 45000);

    let best = null, bestScore = -Infinity;
    for (const spot of WARD_SPOTS) {
      if (spot.side !== 'both' && spot.side !== c.team) continue;
      const d = dist(c, spot);
      if (d > R.WARD.castRange) continue;
      let covered = false;
      for (const u of st.units.values()) {
        if (u.alive && u.kind === 'ward' && u.team === c.team && dist(u, spot) <= 650) { covered = true; break; }
      }
      if (covered) continue;
      let w = 1.2;
      if (spot.tag === 'epic_upper') w = upperHot ? 3.0 : 1.5;
      else if (spot.tag === 'epic_lower') w = lowerHot ? 3.0 : 1.5;
      else if (spot.tag === 'river') w = 2.0;
      const score = w - d / 2000;
      if (score > bestScore) { bestScore = score; best = spot; }
    }
    if (!best) return false;
    this._placeWard(c, { x: best.x, y: best.y });
    c._nextWardCheckAt = now + (cfg.wardIntervalMs || 8000);
    return true;
  }

  _checkDodge(c, now) {
    const cfg = this._botCfg;
    if (!cfg?.dodgeSkillshots || !this._activeProjs.length) return false;
    if (c.dead || c.stunnedUntil > now || c.rootedUntil > now || (c._dispUntil || 0) > now) return false;
    if (now < (c.dodgeUntil || 0)) return true;
    if (now < (c._dodgeCdUntil || 0)) return false;
    if (now < (c._nextDodgeCheckAt || 0)) return false;
    c._nextDodgeCheckAt = now + 100;

    let best = null, bestEta = Infinity, bestPerp = 0, bestHitR = 0;
    for (const p of this._activeProjs) {
      if (p.team === c.team || !(p.left > 0)) continue;
      const len = Math.hypot(p.dx, p.dy);
      if (len < 1e-4) continue;
      const dx = p.dx / len, dy = p.dy / len;
      const vx = c.x - p.x, vy = c.y - p.y;
      const along = vx * dx + vy * dy;
      const maxLook = Math.min(460, (p.left || 460) + 20);
      if (along <= 0 || along > maxLook) continue;
      if (along > 180) {
        const pb = this.world.bushAt(p.x, p.y);
        if (pb && this._hiddenFrom({ x: p.x, y: p.y, team: p.team, _bush: pb, alive: true }, c.team)) continue;
      }
      const perp = vx * (-dy) + vy * dx;
      const hitR = (p.half || 28) + CHAMP_RADIUS;
      if (Math.abs(perp) > hitR + 28) continue;
      const eta = along / Math.max(1, p.speed || 1000);
      if (eta < bestEta) {
        bestEta = eta;
        best = { p, dx, dy };
        bestPerp = perp;
        bestHitR = hitR;
      }
    }
    if (!best) return false;
    if (c._seenProjId === best.p.id) return false;
    c._seenProjId = best.p.id;
    if (Math.random() > (cfg.dodgeProb || 0)) return false;

    const prefSign = Math.abs(bestPerp) < 4
      ? (c._dodgeSide || (c._dodgeSide = Math.random() < 0.5 ? 1 : -1))
      : (bestPerp >= 0 ? 1 : -1);
    const stepDist = bestHitR + 68;
    const inTowerNow = this._isUnderEnemyTower(c);
    const enemyTeam = ENEMY[c.team];

    let chosen = null;
    for (const sign of [prefSign, -prefSign]) {
      const rawX = c.x + (-best.dy * sign) * stepDist;
      const rawY = c.y + (best.dx * sign) * stepDist;
      const clamped = this.world.clampToMap(rawX, rawY);
      const clipped = this.nav.clipMove(c.x, c.y, clamped.x, clamped.y, CHAMP_RADIUS);
      const moved = Math.hypot(clipped.x - c.x, clipped.y - c.y);
      if (moved < stepDist * 0.55) continue;
      if (!inTowerNow && this._isInTeamTowerRange(clipped, enemyTeam, 20)) continue;
      chosen = { x: clipped.x, y: clipped.y };
      break;
    }
    if (!chosen) return false;

    c.dodgeUntil = now + (cfg.dodgeHoldMs || 240);
    c._dodgeCdUntil = now + (cfg.dodgeCdMs || 1400);
    c.attackMove = null;
    c.targetId = '';
    c._order = { type: 'move', x: chosen.x, y: chosen.y };
    c._nav = null;
    this._cancelRecall(c);
    return true;
  }

  _botFlexBuild(c) {
    const def = CHAMPIONS[c.champ] || {};
    const base = Array.isArray(def.build) ? def.build.slice() : [];
    const role = def.role || '';
    const isAd = role === 'Marksman' || role === 'Assassin' || role === 'Fighter' || ((def.base?.ad || 0) >= 56 && !base.includes('stackoverflow'));
    const isAp = role === 'Mage' || base.includes('stackoverflow') || base.includes('headphones');
    const isTankSup = role === 'Tank' || role === 'Support';
    let healThreats = 0, armorThreats = 0, apThreats = 0;
    for (const e of this.state.champions.values()) {
      if (e.team === c.team) continue;
      if (HEAL_CHAMP_IDS.has(e.champ) || (e._ls || 0) >= 0.12) healThreats++;
      if ((e.armor || 0) >= 95) armorThreats++;
      if ((e.ap || 0) >= 120) apThreats++;
    }
    let flex = '';
    if (isAd && healThreats >= 2 && !base.includes('grievous_linter')) flex = 'grievous_linter';
    else if (isAd && armorThreats >= 2 && !base.includes('armor_shredder')) flex = 'armor_shredder';
    else if (isAp && armorThreats >= 2 && !base.includes('midnight_oil')) flex = 'midnight_oil';
    else if ((isTankSup || role === 'Fighter') && apThreats >= 2 && !base.includes('vpn_hoodie')) flex = 'vpn_hoodie';
    if (flex && base.length >= 5) {
      for (let i = base.length - 1; i >= 3; i--) {
        const cur = ITEMS[base[i]];
        if (cur && cur.tier === 'core' && !cur.group) { base[i] = flex; break; }
      }
    }
    // Append a role-appropriate core boots upgrade if the build stops at basic sneakers.
    const hasCoreBoots = base.some((id) => ITEMS[id]?.group === 'boots' && ITEMS[id]?.tier === 'core');
    if (!hasCoreBoots) {
      const boots = isTankSup ? (role === 'Tank' ? 'slippers' : 'smartwatch') : (isAp ? 'smartwatch' : 'jetpack');
      base.push(boots);
    }
    return base;
  }

  _botShop(c) {
    if (!c || !c.isBot || c._sparBot) return false;
    const inFountain = dist(c, this.world.fountain[c.team]) <= R.FOUNTAIN_RADIUS;
    if (!c.dead && !inFountain) return false;
    const bought = (c._botBought ||= new Set());
    const build = this._botFlexBuild(c);
    let anyBought = false;
    for (let step = 0; step < 6; step++) {
      let targetId = '';
      for (let i = 0; i < build.length; i++) {
        const id = build[i];
        const it = ITEMS[id];
        if (!it || it.consumable) continue;
        if (c.items.includes(id)) { bought.add(id); continue; }
        if (it.tier === 'basic' && bought.has(id)) continue;
        const blk = buyBlocker(c.items, id);
        if (blk && blk.startsWith('already own')) continue;
        targetId = id;
        break;
      }
      if (!targetId) break;
      const blk = buyBlocker(c.items, targetId);
      if (blk === 'inventory full') {
        const rec = ITEMS[targetId]?.recipe || [];
        let sellSlot = -1;
        for (let s = 0; s < c.items.length; s++) {
          const oid = c.items[s];
          const oit = oid && ITEMS[oid];
          if (oit && oit.tier === 'basic' && !rec.includes(oid)) { sellSlot = s; break; }
        }
        if (sellSlot < 0) break;
        const refund = R.sellValue(ITEMS[c.items[sellSlot]].cost, (c._boughtAt || [])[sellSlot] || 0, this.t);
        const plan = recipePlan(c.items, targetId);
        if (c.gold + refund < plan.cost) break;
        this._sell(c, sellSlot);
      }
      if (this._buy(c, targetId, true)) {
        anyBought = true;
        if (c.items.includes(targetId)) bought.add(targetId);
      } else {
        break;
      }
    }
    return anyBought;
  }

  _botCanBuyUpgrade(c) {
    const bought = (c._botBought ||= new Set());
    const build = this._botFlexBuild(c);
    for (let i = 0; i < build.length; i++) {
      const id = build[i];
      const it = ITEMS[id];
      if (!it || it.consumable) continue;
      if (c.items.includes(id)) continue;
      if (it.tier === 'basic' && bought.has(id)) continue;
      const blk = buyBlocker(c.items, id);
      if (blk && blk.startsWith('already own')) continue;
      const plan = smartBuyPlan(c.items, c.gold, id);
      return plan.mode === 'full' || plan.mode === 'component';
    }
    return false;
  }

  _botActiveItems(c, ccOnly = false) {
    if (!c || c.dead) return false;
    const t = this.t;
    const it = ownedActiveItem(c.items);
    if (!it || !it.active || (c._activeCd || 0) > t) return false;
    const act = it.active;
    // Never attempt active items during airborne or suppress.
    if ((c.airUntil || 0) > t || (c.suppressUntil || 0) > t || !!c._suppressing || (c._b3Lock || 0) > t) return false;
    if (act.id === 'cleanse') {
      const underCc = c.stunnedUntil > t || c.rootedUntil > t || (c.charmUntil || 0) > t
        || (c.fearUntil || 0) > t || (c.tauntUntil || 0) > t || (c.silencedUntil || 0) > t
        || (c.slowUntil > t && c.slowPct >= 30 && c.hp < c.maxHp * 0.6);
      if (!underCc) return false;
      if (!this._hasVisibleEnemyChampNear(c, 850)) return false;
      this._useActiveItem(c);
      return true;
    }
    if (ccOnly || c.stunnedUntil > t) return false;
    const hpFrac = c.hp / Math.max(1, c.maxHp);
    if (act.id === 'stasis') {
      if (hpFrac >= 0.30) return false;
      const underTowerFocus = this._towerTargeting(c);
      const recentHit = t - (c._lastDamagedAt || 0) <= 1500;
      const nearFoes = this._countVisibleEnemyChampsNear(c, 650);
      if (underTowerFocus || (recentHit && nearFoes >= 1) || nearFoes >= 2) {
        this._useActiveItem(c);
        return true;
      }
      return false;
    }
    if (act.id === 'veil') {
      const nearFoes = this._countVisibleEnemyChampsNear(c, 700);
      if (hpFrac < 0.42 && nearFoes >= 1) {
        this._useActiveItem(c);
        return true;
      }
      return false;
    }
    return false;
  }

  _hasVisibleEnemyChampNear(c, radius) {
    const r2 = radius * radius;
    for (const e of this.state.champions.values()) {
      if (e.dead || e.team === c.team || this._hiddenFrom(e, c.team)) continue;
      const dx = e.x - c.x, dy = e.y - c.y;
      if (dx * dx + dy * dy <= r2) return true;
    }
    return false;
  }

  _countVisibleEnemyChampsNear(c, radius) {
    const r2 = radius * radius;
    let n = 0;
    for (const e of this.state.champions.values()) {
      if (e.dead || e.team === c.team || this._hiddenFrom(e, c.team)) continue;
      const dx = e.x - c.x, dy = e.y - c.y;
      if (dx * dx + dy * dy <= r2) n++;
    }
    return n;
  }

  _towerTargeting(c) {
    for (const s of this.state.structures.values()) {
      if (s.alive && s.team !== c.team && (s.kind === 'tower' || s.kind === 'core') && s.targetId === c.id) return s;
    }
    return null;
  }

  _countAlliedTankersUnderTower(tw, team) {
    const rng = (tw.kind === 'core' ? R.CORE.range : R.TOWER.range) + 35;
    let n = 0;
    this._forUnitsNear(tw.x, tw.y, rng + 40, (u) => {
      if (!u.alive || u.team !== team) return;
      if (!R.MINIONS[u.kind] && u.kind !== 'siege_bot') return;
      if (dist(u, tw) <= rng) n++;
    });
    return n;
  }

  _botTowerEscape(c) {
    let threat = this._towerTargeting(c);
    let isTargeted = !!threat;
    if (!threat) {
      for (const s of this.state.structures.values()) {
        if (!s.alive || s.team === c.team || (s.kind !== 'tower' && s.kind !== 'core')) continue;
        const rng = (s.kind === 'core' ? R.CORE.range : R.TOWER.range) + 45;
        if (dist(c, s) <= rng) { threat = s; break; }
      }
    }
    if (!threat) return false;
    const rng = threat.kind === 'core' ? R.CORE.range : R.TOWER.range;
    const tankers = this._countAlliedTankersUnderTower(threat, c.team);
    const hpFrac = c.hp / Math.max(1, c.maxHp);
    const towerAlmostDead = threat.hp < threat.maxHp * 0.14 && hpFrac > 0.55;
    const mustLeave = isTargeted
      ? (tankers === 0 || hpFrac < 0.48)
      : ((tankers === 0 && !towerAlmostDead) || hpFrac < 0.40);
    if (!mustLeave) return false;
    const f = this.world.fountain[c.team];
    const awayDx = c.x - threat.x, awayDy = c.y - threat.y;
    const ad = Math.hypot(awayDx, awayDy) || 1;
    const fdx = f.x - c.x, fdy = f.y - c.y, fd = Math.hypot(fdx, fdy) || 1;
    let ux = (awayDx / ad) * 0.72 + (fdx / fd) * 0.28;
    let uy = (awayDy / ad) * 0.72 + (fdy / fd) * 0.28;
    const ul = Math.hypot(ux, uy) || 1;
    ux /= ul; uy /= ul;
    const stepOut = Math.max(220, rng + 170 - ad);
    const raw = this.world.clampToMap(c.x + ux * stepOut, c.y + uy * stepOut);
    const safe = this.nav.nearestFree(raw.x, raw.y, CHAMP_RADIUS);
    c._order = { type: 'move', x: safe.x, y: safe.y };
    c.targetId = '';
    c._aaWindup = null;
    return true;
  }

  _waveCrashingAlliedTower(c) {
    for (const s of this.state.structures.values()) {
      if (!s.alive || s.team !== c.team || s.kind !== 'tower') continue;
      if (dist(c, s) > 1100) continue;
      let foeCount = 0;
      let heavy = false;
      this._forUnitsNear(s.x, s.y, R.TOWER.range + 160, (u) => {
        if (!u.alive || u.team === c.team || u.team === 'neutral') return;
        if (!R.MINIONS[u.kind] && u.kind !== 'siege_bot') return;
        if (dist(u, s) <= R.TOWER.range + 140) {
          foeCount++;
          if (u.kind === 'super' || u.kind === 'siege_bot') heavy = true;
        }
      });
      if (heavy || foeCount >= 2) return true;
    }
    return false;
  }

  _botRecall(c, inFountain) {
    if (inFountain || c.dead || c.recallUntil || this._ccLocked(c) || c._flightUntil > this.t) return false;
    const f = this.world.fountain[c.team];
    if (dist(c, f) < R.FOUNTAIN_RADIUS + 450) return false;
    if (this._isUnderEnemyTower(c)) return false;
    if (this.t - (c._lastDamagedAt || 0) < 2500) return false;
    if (this._hasVisibleEnemyChampNear(c, 850)) return false;
    const hpFrac = c.hp / Math.max(1, c.maxHp);
    const rich = c.gold >= 1300 && this._botCanBuyUpgrade(c);
    const lowHp = hpFrac < 0.30;
    const oom = c.maxMana > 0 && c.mana / c.maxMana < 0.10 && hpFrac < 0.55;
    if (!lowHp && !rich && !oom) return false;
    // Don't abandon an allied tower while an enemy wave is actively crashing into it (unless critically low).
    if (hpFrac >= 0.24 && this._waveCrashingAlliedTower(c)) return false;
    this._recall(c);
    return !!c.recallUntil;
  }

  _botKitePos(c, foe) {
    const f = this.world.fountain[c.team];
    const adx = c.x - foe.x, ady = c.y - foe.y, ad = Math.hypot(adx, ady) || 1;
    const fdx = f.x - c.x, fdy = f.y - c.y, fd = Math.hypot(fdx, fdy) || 1;
    const bx = (adx / ad) * 0.72 + (fdx / fd) * 0.28;
    const by = (ady / ad) * 0.72 + (fdy / fd) * 0.28;
    const baseAng = Math.atan2(by, bx);
    const step = Math.max(140, Math.min(240, c.range * 0.45));
    const enemyTeam = ENEMY[c.team];
    const angles = [0, 0.61, -0.61, 1.22, -1.22]; // 0, +/-35 deg, +/-70 deg wall-avoidance fan
    for (let i = 0; i < angles.length; i++) {
      const ang = baseAng + angles[i];
      const raw = this.world.clampToMap(c.x + Math.cos(ang) * step, c.y + Math.sin(ang) * step);
      const clipped = this.nav.clipMove(c.x, c.y, raw.x, raw.y, CHAMP_RADIUS);
      if (Math.hypot(clipped.x - c.x, clipped.y - c.y) < step * 0.5) continue;
      if (this._isInTeamTowerRange(clipped, enemyTeam, 30)) continue;
      return clipped;
    }
    return null;
  }

  _botThink(c) {
    if (c._attach) { c._order = null; c.targetId = ''; return; }
    if (this.t < c._thinkAt) return;
    const cfg = this._botCfg;
    const [tMin, tMax] = cfg.think;
    c._thinkAt = this.t + tMin + Math.random() * (tMax - tMin);
    const f = this.world.fountain[c.team];
    const inFountain = dist(c, f) <= R.FOUNTAIN_RADIUS;
    if (c._sparBot) {
      this._botActiveItems(c, false);
      if (cfg.spellUse) this._botSpells(c);
      const me = this.state.champions.get(this.localId);
      const target = (me && !me.dead && me.team !== c.team && !this._hiddenFrom(me, c.team))
        ? me
        : this._nearestEnemy(c, 2200, true);
      if (target && target.champ && this._isSafeSparPos(target.x, target.y, ENEMY[c.team])) {
        const d = dist(c, target);
        if (c.hp < c.maxHp * 0.2 && d < 320) {
          const kite = this._botKitePos(c, target);
          if (kite) { c._order = { type: 'move', x: kite.x, y: kite.y }; c.targetId = ''; }
          this._botMaintain(c, target);
          if (Math.random() < cfg.offlineCastProb) this._botCast(c, target);
          return;
        }
        if (d <= c.range + 420) {
          c._order = { type: 'attack', id: target.id };
          c.targetId = target.id;
          this._botStance(c, target);
          this._botMaintain(c, target);
          if (Math.random() < Math.max(0.55, cfg.offlineCastProb)) this._botCast(c, target);
          return;
        }
        c._order = { type: 'move', x: target.x, y: target.y };
        c.targetId = '';
        return;
      }
      const home = c._sparHome || f;
      if (dist(c, home) > 90) {
        c._order = { type: 'move', x: home.x, y: home.y };
        c.targetId = '';
      }
      return;
    }
    // Fountain shopping & full recovery before leaving base
    if (inFountain) {
      this._botShop(c);
      if (c.hp < c.maxHp * 0.92 || (c.maxMana > 0 && c.mana < c.maxMana * 0.85)) {
        c._order = null;
        c.targetId = '';
        return;
      }
    }
    // Active defensive / escape items (stasis / veil / cleanse)
    if (this._botActiveItems(c, false)) return;
    // Tower aggro step-out: immediately leave untanked or dangerous enemy tower range
    if (this._botTowerEscape(c)) return;
    // Smart recalling from safety (<30% HP or >=1300g to shop)
    if (this._botRecall(c, inFountain)) return;
    // Low-HP retreat away from immediate threat so bot can safely recall once clear
    if (c.hp < c.maxHp * Math.max(cfg.retreatHp || 0.25, 0.30) && dist(c, f) > R.FOUNTAIN_RADIUS + 200) {
      c._order = { type: 'move', x: f.x, y: f.y };
      c.targetId = '';
      return;
    }
    if (c._pingDanger) {
      if (this.t >= c._pingDanger.until) {
        c._pingDanger = null;
      } else {
        const dDanger = dist(c, c._pingDanger);
        if (dDanger < 950) {
          const vx = (c.x - c._pingDanger.x) / Math.max(1, dDanger);
          const vy = (c.y - c._pingDanger.y) / Math.max(1, dDanger);
          const df = dist(c, f) || 1;
          const fx = (f.x - c.x) / df, fy = (f.y - c.y) / df;
          const rx = vx * 0.55 + fx * 0.45, ry = vy * 0.55 + fy * 0.45;
          const rl = Math.hypot(rx, ry) || 1;
          const ret = this.world.clampToMap(c.x + (rx / rl) * 420, c.y + (ry / rl) * 420);
          c._order = { type: 'move', x: ret.x, y: ret.y };
          c.targetId = '';
          return;
        }
      }
    }
    this._maybePlaceWard(c);
    if (cfg.spellUse && this._botSpells(c)) return;
    if (this._botGlobal(c)) return;
    // Base defense priority: intercept enemy Production Super Minions approaching own Core
    const ownCore = this.state.structures.get(`${c.team}_core`);
    if (ownCore && ownCore.alive && dist(c, ownCore) <= 2400) {
      let nearSuper = null, bestSd = 1400;
      const foeSupers = this._superUnits?.[ENEMY[c.team]] || [];
      for (let i = 0; i < foeSupers.length; i++) {
        const u = foeSupers[i];
        if (!u.alive) continue;
        const dCore = dist(u, ownCore);
        if (dCore <= bestSd) { bestSd = dCore; nearSuper = u; }
      }
      if (nearSuper) {
        c._order = { type: 'attack', id: nearSuper.id }; c.targetId = nearSuper.id;
        if (Math.random() < cfg.offlineCastProb) this._botCast(c, nearSuper);
        return;
      }
    }
    let foe = this._nearestEnemy(c, c.range + 380, true);
    const inGrace = cfg.graceMs > 0 && (this.t - (this.state.startedAt || this.t)) < cfg.graceMs;
    if (inGrace && (this.botLevel === 'beginner' || this.botLevel === 'basic') && foe?.champ && !foe.isBot && c.hp < c.maxHp * cfg.fightMinHp) {
      const alt = this._nearestEnemy(c, c.range + 380, false);
      const pastWave = (alt && alt !== foe && dist(c, alt) < dist(c, foe)) || dist(c, foe) > c.range + this._radius(foe);
      if (pastWave) foe = (alt && alt !== foe) ? alt : null;
    }
    // Avoid suiciding into an untanked enemy tower to chase a champion or hit a tower solo
    if (foe) {
      for (const s of this.state.structures.values()) {
        if (!s.alive || s.team === c.team || (s.kind !== 'tower' && s.kind !== 'core')) continue;
        const rng = (s.kind === 'core' ? R.CORE.range : R.TOWER.range) + 40;
        if (dist(foe, s) > rng) continue;
        const tankers = this._countAlliedTankersUnderTower(s, c.team);
        if (tankers === 0) {
          const canDiveKill = foe.champ && foe.hp < foe.maxHp * 0.22 && c.hp > c.maxHp * 0.60;
          const finishTower = foe === s && s.hp < s.maxHp * 0.14 && c.hp > c.maxHp * 0.55;
          if (!canDiveKill && !finishTower) {
            const alt = this._nearestEnemy(c, c.range + 380, false);
            foe = (alt && alt !== foe && dist(alt, s) > rng) ? alt : null;
          }
        }
        break;
      }
    }
    if (foe && !(isStruct(foe) && foe.invulnerable)) {
      this._botStance(c, foe);
      this._botMaintain(c, foe);
      if (Math.random() < cfg.offlineCastProb) this._botCast(c, foe);
      // Ranged kiting / spacing: step back between AAs when melee/close enemies crowd inside 72% range
      const isRanged = !!(CHAMPIONS[c.champ]?.ranged || c.range >= 320);
      if (isRanged && foe.champ && !c._aaWindup && this.t < (c._atkAt || 0) - 90 && dist(c, foe) < c.range * 0.72) {
        const kite = this._botKitePos(c, foe);
        if (kite) {
          c._order = { type: 'move', x: kite.x, y: kite.y };
          c.targetId = foe.id;
          return;
        }
      }
      c._order = { type: 'attack', id: foe.id }; c.targetId = foe.id;
      return;
    }
    this._botMaintain(c, null);
    if (c._pingGoal) {
      if (this.t >= c._pingGoal.until || c.hp / Math.max(1, c.maxHp) <= 0.45 || dist(c, c._pingGoal) <= 160) {
        c._pingGoal = null;
      } else {
        c._order = { type: 'move', x: c._pingGoal.x, y: c._pingGoal.y };
        c.targetId = '';
        return;
      }
    }
    if (cfg.useJungle) {
      const epicObj = this._epicObjectiveFor(c);
      if (epicObj) {
        if (epicObj.kind === 'attack') {
          if (this._hiddenFrom(epicObj.unit, c.team)) {
            c._order = { type: 'move', x: epicObj.unit.x, y: epicObj.unit.y };
            c.targetId = '';
          } else {
            c._order = { type: 'attack', id: epicObj.unit.id };
            c.targetId = epicObj.unit.id;
            if (dist(c, epicObj.unit) <= c.range + 360 && Math.random() < cfg.offlineCastProb) this._botCast(c, epicObj.unit);
          }
          return;
        }
        if (dist(c, epicObj.pos) > 140) {
          c._order = { type: 'move', x: epicObj.pos.x, y: epicObj.pos.y };
          c.targetId = '';
        }
        return;
      }
    }
    // Join a teammate's fight (an ally trading with an enemy champion nearby) unless we'd be badly outnumbered.
    if (c.hp > c.maxHp * cfg.offlineJoinHp) {
      const reach = c._role === 'jungle' || c._role === 'support' ? 2600 : 1700;
      let go = null, gd = Infinity;
      for (const a of this.state.champions.values()) {
        if (a === c || a.dead || a.team !== c.team || dist(c, a) > reach) continue;
        let foe2 = null;
        for (const e of this.state.champions.values()) if (!e.dead && e.team !== c.team && !this._hiddenFrom(e, c.team) && dist(a, e) < 800 && (!foe2 || dist(a, e) < dist(a, foe2))) foe2 = e;
        if (!foe2) continue;
        let ally = 1, enemy = 0;
        for (const o of this.state.champions.values()) { if (o.dead || dist(o, foe2) > 1100) continue; if (o.team === c.team) ally++; else enemy++; }
        if (ally < enemy * 0.9) continue;
        const d = dist(c, foe2);
        if (d < gd) { gd = d; go = foe2; }
      }
      if (go && gd > c.range * 0.8 + 40) { c._order = { type: 'move', x: go.x, y: go.y }; return; }
    }
    const lane = LANE_OF_ROLE[c._role];
    let goal;
    if (!lane) {
      if (cfg.useJungle) {
        if (c._gankTargetId && this.t < (c._gankUntil || 0)) {
          const gt = this.state.champions.get(c._gankTargetId);
          if (gt && !gt.dead && !this._hiddenFrom(gt, c.team) && !this._isInTeamTowerRange(gt, gt.team, 60)) {
            c._order = dist(c, gt) <= c.range + 280 ? { type: 'attack', id: gt.id } : { type: 'move', x: gt.x, y: gt.y };
            c.targetId = dist(c, gt) <= c.range + 280 ? gt.id : '';
            return;
          }
          c._gankTargetId = '';
          c._gankUntil = 0;
        }
        const nextCamp = this._nextJungleCamp(c);
        if (nextCamp && nextCamp.unit) {
          if (dist(c, nextCamp.unit) <= c.range + 420 && !this._hiddenFrom(nextCamp.unit, c.team)) {
            c._order = { type: 'attack', id: nextCamp.unit.id };
            c.targetId = nextCamp.unit.id;
            if (Math.random() < cfg.offlineCastProb) this._botCast(c, nextCamp.unit);
            return;
          }
          c._order = { type: 'move', x: nextCamp.camp.x, y: nextCamp.camp.y };
          c.targetId = '';
          return;
        }
        const gank = this._findGankTarget(c);
        if (gank) {
          c._order = { type: 'move', x: gank.x, y: gank.y };
          c.targetId = '';
          return;
        }
      }
      const camps = CAMPS.filter((k) => k.side === c.team);
      goal = camps[Math.floor(this.t / 9000) % camps.length];
    } else {
      const tw = [...this.state.structures.values()].filter((s) => s.team === c.team && s.lane === lane && s.alive)
        .sort((a, b) => a.tier - b.tier)[0];
      const path = laneFor(c.team, lane);
      // Walk out to meet the wave instead of waiting at the tower: follow the front of our wave in this lane, else stage 35% of the way out.
      let front = null;
      for (const u of this.state.units.values()) {
        if (!u.alive || u.team !== c.team || u._lane !== lane) continue;
        if (!front || dist(u, f) > dist(front, f)) front = u;
      }
      const last = path[path.length - 1];
      if (front) {
        const d = dist(front, f) || 1;
        goal = { x: front.x + (f.x - front.x) / d * (CHAMPIONS[c.champ].ranged ? 240 : 130), y: front.y + (f.y - front.y) / d * (CHAMPIONS[c.champ].ranged ? 240 : 130) };
      } else {
        goal = tw ? { x: tw.x + (last.x - tw.x) * 0.35, y: tw.y + (last.y - tw.y) * 0.35 } : path[1];
      }
    }
    if (dist(c, goal) > 90) c._order = { type: 'move', x: goal.x + (Math.random() - 0.5) * 120, y: goal.y + (Math.random() - 0.5) * 120 };
  }

  // ───────────────────────── combat ─────────────────────────
  _attack(src, target, raw, ranged, isTower) {
    this._atk.push({ f: src.id, t: target.id, r: ranged ? 1 : 0 });
    this._reveal(src);
    const projSpeed = R.ATK_PROJ_SPEED || 1500;
    const delay = ranged ? Math.min(600, (dist(src, target) / projSpeed) * 1000) : 0;
    const go = () => {
      if (!this._alive(target) || !(src.dead === undefined ? src.alive !== false : !src.dead)) return;
      if (target.champ && (target._untargetUntil || 0) > this.t) return; // untargetable: auto attacks do nothing
      if (src.champ && (src.blindUntil || 0) > this.t) { // blind: 0 damage, no on-hit, MISS text (throttled)
        if (this.t - (src._missAt || 0) >= CCT.MISS_TEXT_THROTTLE_MS) { src._missAt = this.t; this.emit('fx', { k: 'miss', id: src.id, x: Math.round(src.x), y: Math.round(src.y) }); }
        return;
      }
      if (target.champ && B2.b2Hides(this, src, target)) return; // flying champion: minions, monsters, towers and melee cannot hit it
      const hm = src.champ ? B2.b2Pre(this, src, target) : null; // batch 2: Hot Migration
      if (src.champ && (src.polyUntil || 0) > this.t) return; // wireframed: no basic attacks
      const atkMeta = isTower
        ? { slot: 'tower', kind: 'tower', label: 'Turret Fire' }
        : src.champ
          ? { slot: 'aa', kind: 'atk', label: 'Basic Attack' }
          : R.EPICS[src.kind]
            ? { slot: 'epic', kind: 'epic', label: this._entityDisplayName(src) }
            : { slot: 'minion', kind: 'minion', label: R.MINIONS[src.kind] ? 'Sprint Minions' : this._entityDisplayName(src) };
      const shotTrue = !!(isTower && !target.champ);
      this._damage(target, hm ? raw * hm.mul : raw, src, false, shotTrue, shotTrue ? 'true' : 'physical', atkMeta);
      if (src.champ) B1.onBasic(this, src, target); // batch 1: Bleed stacks, Tumble bonus, Crunch Counter
      if (src.champ) B2.b2Post(this, src, target, raw, hm); // batch 2: empowered slow / pierce, Router bounce
    };
    if (delay > 30) this._timers.push([this.t + delay, go]); else go();
  }

  _damage(target, raw, src, byPet = false, trueDmg = false, dmgType = 'physical', meta = null) {
    if (!this._alive(target)) return 0;
    if (target.invulnerable || target.kind === 'pet') return 0;
    if (this.godMode && target.id === this.localId) return 0;
    if (target.champ && (target._stasisUntil || 0) > this.t) return 0;
    if (target.champ && (target._untargetUntil || 0) > this.t) return 0; // v6.1: untargetable windows take no damage
    const hpBefore = Math.max(0, target.hp || 0);
    const isAtk = !meta || meta.kind === 'atk';
    const isSkill = meta?.kind === 'skill';
    // 3-Hit Wards parity: wards only take 1 damage per basic attack (skills cannot one-shot wards).
    if (target.kind === 'ward') {
      if (!isAtk || byPet) return 0;
      target.hit_seq = (target.hit_seq || 0) + 1;
      target.hp = Math.max(0, target.hp - 1);
      if (target.hp <= 0) this._kill(target, src);
      return 1;
    }
    if (src?.isBot && target?.champ && !target?.isBot && this._botCfg.botDmgMul < 1) raw *= this._botCfg.botDmgMul;
    if (src?.champ && target.champ && !byPet && meta?.kind !== 'burn') src._lastChampHit = { id: target.id, t: this.t };
    const isMagic = dmgType === 'magic';
    const plateBonus = (target.kind === 'tower' && target.tier === 1 && target.platesActive && this._matchMs() < R.TURRET_PLATE_END_MS)
      ? (target.platesBroken || 0) * R.TURRET_PLATE_RESIST_PER_LOST
      : 0;
    const superArmorBonus = (!isMagic && target && R.MINIONS[target.kind] && target.kind !== 'super' && this._hasAlliedSuperNear(target))
      ? (R.MINIONS.super?.auraArmor || 20)
      : 0;
    let resist = isMagic
      ? (target.champ ? (target.mr ?? 30) : target.kind === 'dummy' ? (target.mr ?? 40) : target.kind === 'tower' ? (R.TOWER.armor + plateBonus) : target.kind === 'inhibitor' ? R.INHIBITOR.armor : target.kind === 'core' ? R.CORE.armor : target.kind === 'super' ? (R.MINIONS.super.mr ?? 0) : 0)
      : (target.champ ? (target.armor ?? 0) : target.kind === 'dummy' ? (target.armor ?? 40) : target.kind === 'tower' ? (R.TOWER.armor + plateBonus) : target.kind === 'inhibitor' ? R.INHIBITOR.armor : target.kind === 'core' ? R.CORE.armor : target.kind === 'super' ? (R.MINIONS.super.armor || 80) : target.kind === 'siege_bot' ? (R.CI_BOT.armor || 25) : superArmorBonus);
    if (!isMagic && target.champ && (target._tankUntil || 0) > this.t) resist += (target._tankStacks || 0) * 3;
    const shred = (target.champ && (target._auditUntil || 0) > this.t) ? 0.15 : 0;
    const pen = src?.champ ? (isMagic ? (src._mrPen || 0) : (src._armorPen || 0)) : 0;
    let dmg = trueDmg ? raw : R.damageAfterResist(raw, resist, shred, pen);
    const baseAfterResist = dmg;
    if (!trueDmg && R.MINIONS[target.kind] && target.kind !== 'siege_bot' && this._hasDeadlineAuraNear(target)) {
      dmg *= 1 - deadlineBuffCfg().minionResistPct;
    }
    let didCrit = false;
    let isCrit3 = false;
    // Backdoor Protection, Deadline Siege Bonus & Crunch Time parity with TeamRoom
    if (isStruct(target)) {
      if (src?.champ && (src._deadlineUntil || 0) > this.t) {
        dmg *= 1 + deadlineBuffCfg().structDmgPct;
      }
      const crunch = (this.t - (this.state.startedAt || 0)) >= R.CRUNCH_MS;
      if (crunch) {
        dmg *= R.CRUNCH_STRUCT_MUL;
      } else if (!meta?.bypassBackdoor) {
        const bdR2 = R.BACKDOOR_RADIUS * R.BACKDOOR_RADIUS;
        let hasMinion = false;
        for (const u of this.state.units.values()) {
          if (!u.alive || u.team === target.team || u.team === 'neutral' || (!R.MINIONS[u.kind] && u.kind !== 'siege_bot')) continue;
          const dx = u.x - target.x, dy = u.y - target.y;
          if (dx * dx + dy * dy <= bdR2) { hasMinion = true; break; }
        }
        if (!hasMinion) dmg *= R.BACKDOOR_DAMAGE_MUL;
      }
    }
    if (src?.champ && !trueDmg && !this._noOnHit) {
      const srcP = itemPassives(src.items);
      const roleP = championPassive(CHAMPIONS[src.champ])?.id;
      // Basic-attack & champion-specific passives ([B2]: gate crit strictly to basic attacks for TeamRoom parity)
      if (!byPet && isAtk) {
        src._atkCount = (src._atkCount || 0) + 1;
        isCrit3 = srcP.has('crit3') && src._atkCount % 3 === 0;
        didCrit = isCrit3 || (srcP.has('crit') && Math.random() < 0.2);
        if (didCrit) dmg *= 1.6;
        if (roleP === 'regression_mark') {
          if (src._lastTargetId === target.id) target._bugStacks = Math.min(4, (target._bugStacks || 0) + 1);
          else { src._lastTargetId = target.id; target._bugStacks = 1; }
          target._bugUntil = this.t + 5000;
          if (src._atkCount % 3 === 0) dmg *= 1.35;
        }
        // Zero Q vuln mark consumed by basic attack: +30% burst & -1.5s Q CD
        if (src.champ === 'zero' && target.champ && (target._vulnUntil || 0) > this.t) {
          target._vulnUntil = 0;
          dmg *= 1.3;
          src.cdQ = Math.max(this.t, (src.cdQ || 0) - 1500);
        }
        if (roleP === 'zero_day' && (src._bush || (this.t - (src._lastCombatAt || 0) > 4500))) dmg *= 1.3;
        if (roleP === 'servo_emp' && src._atkCount % 4 === 0 && !isStruct(target)) dmg += 40;
        if (roleP === 'swipe_combo' && src._swipeReady) { src._swipeReady = false; dmg *= 1.28; }
        if (roleP === 'slipstream' && (this.t - (src._lastCombatAt || 0) > 3500)) {
          dmg *= 1.25;
          if (target.champ) { target.slowUntil = Math.max(target.slowUntil || 0, this.t + 1200); target.slowPct = Math.max(target.slowPct || 0, 15); }
        }
        if (roleP === 'cache_hit') {
          if (src._lastTargetId === target.id) src._cacheStacks = Math.min(4, (src._cacheStacks || 0) + 1);
          else { src._lastTargetId = target.id; src._cacheStacks = 0; }
          dmg *= 1 + src._cacheStacks * 0.06;
          if (src._cacheStacks === 4 && (src.augments || []).includes('evo_cache_prefetch')) {
            this._damage(target, 45, src, true, false, 'magic', { slot: 'p', kind: 'item', label: 'Cache Prefetch' });
            src._prefetchUntil = this.t + 2500;
            this._recalc(src, false);
          }
        }
      }
      if (srcP.has('execute') && target.maxHp > 0 && target.hp / target.maxHp < 0.35) {
        dmg *= 1.15;
        if ((target._execFxAt || 0) <= this.t) {
          target._execFxAt = this.t + 350;
          this.emit('fx', { k: 'itemProc', proc: 'execute', sid: src.id, id: target.id, x: Math.round(target.x), y: Math.round(target.y) });
        }
      }
      if (isSkill && srcP.has('overclock') && target.maxHp > 0 && target.hp / target.maxHp > 0.5) {
        dmg *= 1.12;
        if ((target._overclockFxAt || 0) <= this.t) {
          target._overclockFxAt = this.t + 600;
          this.emit('fx', { k: 'itemProc', proc: 'overclock', sid: src.id, id: target.id, x: Math.round(target.x), y: Math.round(target.y) });
        }
      }
      if (srcP.has('burn') && !isStruct(target)) dmg += 25;
      if (srcP.has('grievous') && target.champ) {
        const freshGriev = (target._grievousUntil || 0) <= this.t;
        target._grievousUntil = this.t + 3000;
        if (freshGriev || (target._grievFxAt || 0) <= this.t) {
          target._grievFxAt = this.t + 1500;
          this.emit('fx', { k: 'itemProc', proc: 'grievous', sid: src.id, id: target.id, x: Math.round(target.x), y: Math.round(target.y), ms: 3000 });
        }
      }
      if (roleP === 'hotfix_fury' && src.hp / Math.max(1, src.maxHp) < 0.5) dmg *= 1.12;
      if (roleP === 'pager_alert' && (target.campId || R.EPICS[target.kind])) dmg *= 1.25;
      // Code Augments (Combat + Team Synergy + Cleave)
      const augs = src.augments || [];
      if (augs.includes('execution_protocol') && target.maxHp > 0 && target.hp / target.maxHp < 0.25) dmg *= 1.14;
      if (augs.includes('crowd_control') && target.champ && ((target.stunnedUntil || 0) > this.t || (target.rootedUntil || 0) > this.t || (target.slowUntil || 0) > this.t)) dmg *= 1.15;
      if (augs.includes('coordinated_strike') && target._lastHitBy && target._lastHitBy.id !== src.id && target._lastHitBy.team === src.team && (this.t - target._lastHitBy.t < 3000)) dmg *= 1.12;
      if (!byPet && isAtk && src._cleaveReady && augs.includes('evo_dev_cleave')) {
        src._cleaveReady = false;
        const cDmg = dmg * 0.4;
        this.state.champions.forEach((ch) => { if (!ch.dead && ch.id !== target.id && ch.team !== src.team && dist(ch, target) <= 170) ch.hp = Math.max(1, ch.hp - cDmg); });
      }
      target._lastHitBy = { id: src.id, team: src.team, t: this.t };
      src._lastCombatAt = this.t;
      // Cap total percentage amplification at 2.0x outside of critical strike & flat bonuses
      const ampCeiling = (didCrit ? baseAfterResist * 1.6 : baseAfterResist) * 2.0 + 40;
      dmg = Math.min(dmg, ampCeiling);
      // Red Buff on-hit slow + bonus burn damage
      if ((src._redBuffUntil || 0) > this.t && !isStruct(target)) {
        dmg += 18;
        if (target.champ) { target.slowUntil = Math.max(target.slowUntil || 0, this.t + 1500); target.slowPct = Math.max(target.slowPct || 0, 20); }
      }
    }
    if (target.champ) {
      const tgtP = itemPassives(target.items);
      const tgtRoleP = championPassive(CHAMPIONS[target.champ])?.id;
      if (tgtP.has('fortress')) dmg *= 0.9;
      if (!trueDmg) dmg *= B1.keepMul(this, target); // dmgReduction buffs (Lex W)
      if (tgtRoleP === 'brick_wall') {
        let nearAlly = false;
        for (const al of this.state.champions.values()) if (al.id !== target.id && al.team === target.team && !al.dead && dist(al, target) <= 450) { nearAlly = true; break; }
        if (!nearAlly) for (const st of this.state.structures.values()) if (st.alive && st.team === target.team && st.kind === 'tower' && dist(st, target) <= 600) { nearAlly = true; break; }
        if (nearAlly) dmg *= 0.9;
      }
      if (tgtRoleP === 'failover') { target._tankStacks = Math.min(5, (target._tankStacks || 0) + 1); target._tankUntil = this.t + 4000; }
      if (tgtP.has('thorns') && src && src.champ && !byPet && !trueDmg && (isAtk || isSkill)) {
        const reflect = Math.min(dmg * 0.18, Math.max(0, src.hp - 1));
        if (reflect > 0) {
          src.hp -= reflect;
          const refAmt = Math.round(reflect);
          if (refAmt >= 1 && (target._thornsFxAt || 0) <= this.t) {
            target._thornsFxAt = this.t + 250;
            this.emit('fx', {
              k: 'itemProc', proc: 'thorns', sid: target.id, id: src.id,
              x0: Math.round(target.x), y0: Math.round(target.y), x1: Math.round(src.x), y1: Math.round(src.y),
              x: Math.round(src.x), y: Math.round(src.y), dmg: refAmt,
            });
          }
        }
      }
      if (tgtP.has('lifeline') && (target._lifelineCd || 0) <= this.t && (target.hp - dmg) / Math.max(1, target.maxHp) < 0.3) {
        target._lifelineCd = this.t + 45000;
        this._grantShield(target, 260, this.t + 3000, target, 'max');
        this.emit('fx', { k: 'itemProc', proc: 'lifeline', sid: target.id, id: target.id, x: Math.round(target.x), y: Math.round(target.y), ms: 3000 });
      }
      const tAugs = target.augments || [];
      if (tAugs.includes('last_stand')) {
        if ((target._lastStandUntil || 0) > this.t) dmg *= 0.85;
        else if ((target._augCd.last_stand || 0) <= this.t && (target.hp - dmg) / Math.max(1, target.maxHp) < 0.3) {
          target._augCd.last_stand = this.t + 45000;
          target._lastStandUntil = this.t + 3000;
          dmg *= 0.85;
          this.emit('fx', { k: 'augProc', aug: 'last_stand', sid: target.id, id: target.id, x: Math.round(target.x), y: Math.round(target.y), ms: 3000 });
        }
      }
      if (tAugs.includes('pair_shield')) {
        for (const al of this.state.champions.values()) {
          if (al.id !== target.id && al.team === target.team && !al.dead && dist(al, target) <= 450) { dmg *= 0.92; break; }
        }
      }
    }
    if (dmg > 0) {
      if (src?.champ) this._clearUndo(src);
      if (target?.champ) this._clearUndo(target);
    }
    const preShieldDmg = dmg;
    let shieldBefore = 0;
    let dmgAbsorbed = 0;
    if (target.champ) {
      shieldBefore = Math.max(0, target.shield || 0);
      const hadShield = shieldBefore > 0;
      const hasAntiShield = !!(src?.champ && itemPassives(src.items).has('anti_shield'));
      const shieldDmg = hasAntiShield ? dmg * 1.5 : dmg;
      const absorbed = Math.min(shieldBefore, shieldDmg);
      target.shield -= absorbed;
      dmgAbsorbed = Math.min(dmg, absorbed);
      dmg = Math.max(0, dmg - dmgAbsorbed);
      if (hasAntiShield && absorbed > 0) {
        const broke = (target.shield || 0) <= 0.5;
        if (broke || (target._antiShFxAt || 0) <= this.t) {
          target._antiShFxAt = this.t + 300;
          this.emit('fx', { k: 'itemProc', proc: 'anti_shield', sid: src.id, id: target.id, x: Math.round(target.x), y: Math.round(target.y), broke });
        }
      }
      // Stack W combo: shield breaking releases an AoE shockwave (80 + 40% armor)
      if (hadShield && target.shield <= 0 && target.champ === 'stack') {
        const waveDmg = 80 + (target.armor || 0) * 0.4;
        this.emit('fx', { k: 'circle', x: Math.round(target.x), y: Math.round(target.y), r: 190, delay: 0, color: 0x7ed957 });
        this.state.champions.forEach((foe) => { if (!foe.dead && foe.team !== target.team && dist(foe, target) <= 190) foe.hp = Math.max(1, foe.hp - waveDmg); });
      }
    } else target.hit_seq = (target.hit_seq || 0) + 1;
    if (target.campId !== undefined && !R.MINIONS[target.kind] && src?.id) target._aggro = target._aggro || src.id;
    if (target.kind === 'dummy') {
      target.hp = Math.max(1, target.hp - dmg);
      target._lastHitAt = this.t;
      const log = (target._dmgLog ||= []);
      const dType = trueDmg ? 'true' : (dmgType === 'magic' ? 'magic' : 'physical');
      log.push({ t: this.t, dmg, dType });
      const cut = this.t - 3000;
      while (log.length && log[0].t < cut) log.shift();
      let win3s = 0;
      for (let i = 0; i < log.length; i++) win3s += log[i].dmg;
      target._sessionTotal = (target._sessionTotal || 0) + dmg;
      target._hits = (target._hits || 0) + 1;
      target._peakBurst3s = Math.max(target._peakBurst3s || 0, win3s);
      const bt = (target._byType ||= { physical: 0, magic: 0, true: 0 });
      bt[dType] = (bt[dType] || 0) + dmg;
      const sumT = Math.max(1, bt.physical + bt.magic + bt.true);
      const span = Math.max(1, (this.t - log[0].t) / 1000);
      if (src?.id === this.localId || this.sandbox) {
        this.emit('dummyDps', {
          dummyId: target.id,
          dmg: Math.round(dmg),
          total: Math.round(win3s),
          dps: Math.round(win3s / span),
          peakBurst: Math.round(target._peakBurst3s),
          sessionTotal: Math.round(target._sessionTotal),
          hits: target._hits,
          dmgType: dType,
          physPct: Math.round((bt.physical / sumT) * 100),
          magicPct: Math.round((bt.magic / sumT) * 100),
          truePct: Math.round((bt.true / sumT) * 100),
          armor: target.armor ?? 0,
          mr: target.mr ?? 0,
          ts: this.t,
        });
      }
      if (didCrit && Math.round(preShieldDmg) >= 1 && src) {
        this.emit('fx', { k: 'itemProc', proc: isCrit3 ? 'crit3' : 'crit', sid: src.id, id: target.id, x: Math.round(target.x), y: Math.round(target.y), dmg: Math.round(preShieldDmg) });
      }
      return dmg;
    }
    if (target.champ) dmg = B2.b2Absorb(this, target, dmg, trueDmg); // batch 2: Ledger budget absorbs after mitigation and shields
    // v6 link (Hira W): sharePct of every damage instance is redirected, already mitigated, to the partner (never lethal, never re-shared).
    if (target.champ && target._link && !this._sharing && dmg > 0) {
      const lk = target._link, other = this.state.champions.get(lk.a === target.id ? lk.b : lk.a);
      if (other && !other.dead && this.t < lk.until && dist(other, target) <= lk.breakRange) {
        const share = Math.max(0, Math.min(dmg * lk.sharePct, other.hp - 1)); // never lethal: same clamp as the server (Rewind._shareLink)
        dmg -= share;
        other.hp -= share;
        if (this.t - (lk.fxAt || 0) >= 250) { lk.fxAt = this.t; this.emit('fx', { k: 'linkShare', lid: lk.lid, a: target.id, b: other.id, amt: Math.round(share) }); }
      }
    }
    if (target.champ && (target._reviveUntil || 0) > this.t && dmg >= target.hp) { this._reviveTrigger(target); return 0; } // v6.1 revive guard
    const hpLoss = Math.min(hpBefore, Math.max(0, dmg));
    target.hp = Math.max(0, target.hp - dmg);
    // Shield-protected recall: only cancel recall when damage actually breaks through shields (hpLoss > 0).
    if (target.champ && hpLoss > 0) this._cancelRecall(target);
    const totalEffective = Math.min(hpBefore + shieldBefore, hpLoss + dmgAbsorbed);
    if (didCrit && src) {
      const critAmt = target.champ ? Math.round(totalEffective) : Math.round(preShieldDmg);
      if (critAmt >= 1) {
        this.emit('fx', { k: 'itemProc', proc: isCrit3 ? 'crit3' : 'crit', sid: src.id, id: target.id, x: Math.round(target.x), y: Math.round(target.y), dmg: critAmt });
      }
    }
    if (totalEffective > 0) {
      if (isStruct(target)) target.lastDamagedAt = this.t;
      const attacker = this._resolveOwner(src);
      if (target.champ) {
        target._lastDamagedAt = this.t;
        target.lastDamagedAt = this.t;
        if (target._stats) target._stats.dmgTaken += totalEffective;
        if (attacker && attacker.champ && attacker.team !== target.team) {
          if (attacker._stats) attacker._stats.dmgChamps += totalEffective;
          if (!target._damagers) target._damagers = new Map();
          target._damagers.set(attacker.id, this.t);
          if (!byPet && meta?.kind !== 'burn') this._callForHelp(attacker, target, this.t);
        }
        const amtInt = Math.round(totalEffective);
        if (amtInt >= 1) {
          const desc = this._describeDamageSource(src, byPet, trueDmg, dmgType, meta);
          recordDamageLedger(target._dmgLedger || (target._dmgLedger = []), {
            ts: this.t,
            sourceId: desc.sourceId,
            sourceName: desc.sourceName,
            champ: desc.champ,
            entityKind: desc.entityKind,
            slot: desc.slot,
            kind: desc.kind,
            label: desc.label,
            dmgType: trueDmg ? 'true' : (dmgType === 'magic' ? 'magic' : 'physical'),
            amount: amtInt,
          }, R.DEATH_RECAP_MAX_ENTRIES ?? 32);
        }
      } else if (isStruct(target)) {
        if (attacker && attacker.champ && attacker.team !== target.team && attacker._stats) {
          attacker._stats.dmgStructs += totalEffective;
        }
      }
    }
    if (src?.champ && src._ls && !byPet) this._healChamp(src, dmg * src._ls, src, true);
    if (src?.champ) B1.lifesteal(this, src, target, dmg); // Closer: heals from every damage channel
    if (isStruct(target)) this._checkTurretPlates(target, src);
    // Release Soul 4s non-reentrant combat proc (adaptive burst + 15% MS for 1.5s)
    const hitKind = meta?.kind || (byPet ? 'skill' : 'atk');
    if (totalEffective > 0 && src?.champ && !src.dead && !byPet
      && target.champ && target.team !== src.team && target.hp > 0 && !target.dead
      && (hitKind === 'atk' || hitKind === 'skill')
      && (this._sprintStacks?.[src.team] || 0) >= R.RELEASE_SOUL.stacksRequired
      && this.t >= (src._soulCdUntil || 0)) {
      src._soulCdUntil = this.t + R.RELEASE_SOUL.cdMs;
      src._soulMsUntil = this.t + R.RELEASE_SOUL.msDurMs;
      src._soulMsOn = true;
      this._recalc(src, false);
      const soulMagic = (src.ap || 0) > (src.ad || 0);
      const soulDmg = Math.round(
        R.RELEASE_SOUL.baseDmg
        + R.RELEASE_SOUL.perLevel * Math.max(0, (src.level || 1) - 1)
        + (soulMagic ? R.RELEASE_SOUL.apRatio * (src.ap || 0) : R.RELEASE_SOUL.adRatio * (src.ad || 0))
      );
      this.emit('fx', {
        k: 'soulProc',
        sid: src.id,
        id: target.id,
        x: Math.round(target.x),
        y: Math.round(target.y),
        color: 0xffd700,
        dmgType: soulMagic ? 'magic' : 'physical',
      });
      if (target.hp > 0 && !target.dead) {
        this._damage(target, soulDmg, src, false, false, soulMagic ? 'magic' : 'physical', {
          kind: 'soul',
          slot: 'soul',
          label: R.RELEASE_SOUL.name,
        });
      }
    }
    if (target.hp <= 0) this._kill(target, src);
    return dmg;
  }

  _checkTurretPlates(struct, src) {
    if (!struct || struct.kind !== 'tower' || struct.tier !== 1 || !struct.platesActive) return;
    const matchMs = this._matchMs();
    if (matchMs >= R.TURRET_PLATE_END_MS) return;
    const remaining = R.turretPlatesRemaining(struct, matchMs);
    const targetBroken = R.TURRET_PLATES - remaining;
    const atkTeam = ENEMY[struct.team];
    while ((struct.platesBroken || 0) < targetBroken) {
      struct.platesBroken = (struct.platesBroken || 0) + 1;
      const platesLeft = R.TURRET_PLATES - struct.platesBroken;
      const eligible = [];
      this.state.champions.forEach((c) => {
        if (!c.dead && c.team === atkTeam && dist(c, struct) <= R.TURRET_PLATE_SHARE_RADIUS) eligible.push(c);
      });
      if (!eligible.length) {
        const killer = this._resolveOwner(src);
        if (killer && !killer.dead && killer.team === atkTeam) eligible.push(killer);
      }
      const share = eligible.length ? Math.round(R.TURRET_PLATE_GOLD / eligible.length) : 0;
      for (const c of eligible) {
        c.gold += share;
        if (c.id === this.localId) {
          this.emit('gold', { n: share, x: Math.round(struct.x), y: Math.round(struct.y), id: c.id, src: 'plate' });
        }
      }
      this.emit('fx', {
        k: 'plateBreak',
        id: struct.id,
        x: Math.round(struct.x),
        y: Math.round(struct.y),
        team: struct.team,
        remaining: platesLeft,
        plates: platesLeft,
        gold: share,
      });
      this.emit('feed', {
        text: `${this._teamLabel(atkTeam)} cracked a Firewall Plate (${String(struct.lane || '').toUpperCase()} T1, ${platesLeft}/${R.TURRET_PLATES} left)`,
        color: '#ffd23f',
      });
    }
  }

  _resolveKiller(victim, directKiller) {
    if (directKiller && directKiller.champ && directKiller.team !== victim.team) return directKiller;
    if (!victim._damagers) return null;
    let best = null, bestAt = 0;
    for (const [id, at] of victim._damagers) {
      if (this.t - at > R.ASSIST_WINDOW_MS || at <= bestAt) continue;
      const c = this.state.champions.get(id);
      if (c && c.team !== victim.team) { best = c; bestAt = at; }
    }
    return best;
  }

  _teamTotalGold(team) {
    let total = 0;
    for (const c of this.state.champions.values()) {
      if (c.team !== team) continue;
      total += Math.max(0, c.gold || 0);
      for (let i = 0; i < (c.items?.length || 0); i++) {
        const it = c.items[i] && ITEMS[c.items[i]];
        if (it) total += it.cost || 0;
      }
    }
    return total;
  }

  _awardObjectiveBounty(team, kind, label, x, y) {
    const teamGold = this._teamTotalGold(team);
    const enemyGold = this._teamTotalGold(ENEMY[team]);
    const fallbackDeficit = R.OBJECTIVE_BOUNTY_DEFICIT ?? 3500;
    const fallbackAmt = kind === 'epic' ? (R.OBJECTIVE_BOUNTY_EPIC ?? 200) : (R.OBJECTIVE_BOUNTY_TOWER ?? 150);
    const bonusGold = typeof R.teamObjectiveBountyGold === 'function'
      ? R.teamObjectiveBountyGold(kind, teamGold, enemyGold)
      : ((enemyGold - teamGold) >= fallbackDeficit ? fallbackAmt : 0);
    if (!(bonusGold > 0)) return 0;
    this.state.champions.forEach((c) => {
      if (c.team !== team) return;
      c.gold += bonusGold;
      if (c.id === this.localId) this.emit('gold', { n: bonusGold, x: Math.round(x), y: Math.round(y), id: c.id, src: 'bounty' });
    });
    this.emit('feed', {
      text: `${this._teamLabel(team)} claimed an Objective Bounty on ${label} (+${bonusGold}g each)`,
      color: '#ffd23f',
    });
    return bonusGold;
  }

  _refreshTeamDeadlineState(team) {
    const tm = team === 'blue' ? 'Blue' : 'Red';
    let maxUntil = 0;
    for (const c of this.state.champions.values()) {
      if (!c.dead && c.team === team && (c._deadlineUntil || 0) > maxUntil) maxUntil = c._deadlineUntil;
    }
    if (maxUntil > this.t) {
      this.state[`buff${tm}`] = 'deadline';
      this.state[`buff${tm}Until`] = maxUntil;
    } else {
      this.state[`buff${tm}`] = '';
      this.state[`buff${tm}Until`] = 0;
    }
  }

  _kill(target, src) {
    const st = this.state;
    const directKiller = this._resolveOwner(src);
    const killer = target.champ ? this._resolveKiller(target, directKiller) : directKiller;
    if (target.champ) {
      if (target.dead) return;
      target.dead = true; target.hp = 0; target.deaths++; target._order = null; target.targetId = ''; target.attackMove = null;
      target._aaWindup = null; target._bufferedCast = null;
      target._pingGoal = null; target._pingDanger = null; target._multiCount = 0; target._multiUntil = 0;
      target._ignite = null; target._ghostUntil = 0; target._spMsUntil = 0;
      const hadDeadline = (target._deadlineUntil || 0) > this.t;
      target._deadlineUntil = 0; target._deadlineOn = false;
      if (hadDeadline) {
        this._recalc(target, false);
        this._refreshTeamDeadlineState(target.team);
      }
      target.action = 'dead'; target.action_seq++; target.recallUntil = 0;
      target.respawnAt = this.t + (target._sparBot ? 3000 : R.respawnMs(target.level));
      this._despawnPet(target);
      this._kitDown(target);
      if (target.id === this.localId) {
        const killerInfo = killer || this._killerDescriptor(src, target._dmgLedger);
        this.emit('deathRecap', buildDeathRecap(target._dmgLedger || [], killerInfo, this.t, {
          ccLedger: target._ccLedger,
          victimId: target.id,
          killerItems: killer?.items || [],
          victimItems: target.items || [],
        }));
      }
      const assisters = [];
      if (target._damagers) {
        for (const [id, at] of target._damagers) {
          if (this.t - at > R.ASSIST_WINDOW_MS) continue;
          const c = st.champions.get(id);
          if (c && c !== killer && c.team !== target.team) assisters.push(c);
        }
        target._damagers.clear();
      }
      const vStreak = target._streak || 0;
      const vDeaths = target._deathStreak || 0;
      const shutdownGold = killer ? R.shutdownBountyGold(vStreak) : 0;
      let aceMultiCount = 0;
      if (killer) {
        const bounty = shutdownGold;
        const feederTbl = R.FEEDER_KILL_GOLD || FEEDER_GOLD_DEFAULT;
        const baseKillGold = typeof R.killBaseGold === 'function'
          ? R.killBaseGold(vDeaths)
          : (feederTbl[Math.min(feederTbl.length - 1, Math.max(0, vDeaths))] ?? R.KILL_GOLD);
        const kAugs = killer.augments || [];
        const augGold = kAugs.includes('bug_bounty') ? 45 : 0;
        const totalGold = baseKillGold + (this._firstBlood ? 0 : R.FIRST_BLOOD_BONUS) + bounty + augGold;
        B2.b2OnKill(this, killer, target); // batch 2: Recruiter drops CVs on a takedown
        killer.kills++; killer._streak = (killer._streak || 0) + 1; killer._deathStreak = 0;
        B1.onKill(this, killer);
        killer.gold += totalGold;
        if (killer.team === 'blue') st.blueKills++; else st.redKills++;
        if (killer.id === this.localId) this.emit('gold', { n: totalGold, x: Math.round(target.x), y: Math.round(target.y), id: killer.id, src: 'champ' });
        if (assisters.length) {
          const each = R.ASSIST_GOLD / assisters.length;
          for (const a of assisters) {
            a.assists = (a.assists || 0) + 1;
            a._deathStreak = 0;
            a.gold += each;
            if (a.id === this.localId) this.emit('gold', { n: each, x: Math.round(target.x), y: Math.round(target.y), id: a.id, src: 'champ' });
          }
        }
        const killXp = R.KILL_XP_BASE + R.KILL_XP_PER_VICTIM_LEVEL * target.level;
        const catchupPerLv = R.CATCHUP_XP_PER_LEVEL ?? 0.15;
        const catchupCap = R.CATCHUP_XP_CAP ?? 0.60;
        const share = [killer, ...assisters];
        for (const c of share) {
          const catchupMul = typeof R.catchupKillXpMul === 'function'
            ? R.catchupKillXpMul(c.level, target.level)
            : (1 + Math.min(catchupCap, Math.max(0, (target.level || 1) - (c.level || 1)) * catchupPerLv));
          c.xp += (killXp / share.length) * catchupMul;
          this._levelCheck(c);
          const augs = c.augments || [];
          if (augs.includes('emergency_patch') && !c.dead) {
            const mul = augs.includes('last_stand') && c.hp / Math.max(1, c.maxHp) < 0.35 ? 0.27 : 0.18;
            this._healChamp(c, Math.max(0, c.maxHp - c.hp) * mul, c, false);
          }
          if (augs.includes('evo_zero_reset') && (this.t - (c._lastQAt || 0) <= 3000) && (c.cdQ || 0) > this.t) {
            c.cdQ = this.t + Math.round((c.cdQ - this.t) * 0.5);
          }
          if (championPassive(CHAMPIONS[c.champ])?.id === 'velocity_rush' && !c.dead) {
            this._healChamp(c, 45, c, false);
            c._spMsUntil = Math.max(c._spMsUntil || 0, this.t + 2500);
            c._spMsPct = Math.max(c._spMsPct || 0, 0.25);
          }
        }
        const killerCol = R.TEAM_INFO[killer.team]?.css || (killer.team === 'blue' ? '#39c2ff' : '#ff5e5e');
        if ((killer._multiUntil || 0) >= this.t) killer._multiCount = Math.min(5, (killer._multiCount || 1) + 1);
        else killer._multiCount = 1;
        const multiCount = killer._multiCount;
        aceMultiCount = multiCount;
        killer._multiUntil = multiCount === 4 ? this.t + 30000 : (multiCount >= 5 ? 0 : this.t + 10000);
        const annMeta = {
          killerId: killer.id,
          killerName: killer.name,
          killerChamp: killer.champ || '',
          victimName: target.name,
          victimChamp: target.champ || '',
          multiCount,
          streak: killer._streak,
          bounty: 0,
        };
        if (!this._firstBlood) {
          this._firstBlood = true;
          this.emit('announce', {
            ...annMeta,
            cue: 'first_blood',
            title: 'FIRST BLOOD',
            sub: `${killer.name} found the first bug in ${target.name}`,
            color: killerCol,
            team: killer.team,
            big: true,
            bounty: R.FIRST_BLOOD_BONUS,
          });
        }
        const multi = MULTI_KILL_META[multiCount];
        if (multi) {
          const ev = {
            ...annMeta,
            cue: multi.cue,
            title: multi.title,
            sub: `${killer.name} - ${multi.tag}`,
            color: killerCol,
            team: killer.team,
          };
          if (multi.big) ev.big = true;
          this.emit('announce', ev);
          if (multiCount >= 5) { killer._multiCount = 0; killer._multiUntil = 0; }
        }
        if (STREAK_LABELS[killer._streak]) {
          this.emit('announce', {
            ...annMeta,
            cue: 'streak',
            title: `${killer.name} ${STREAK_LABELS[killer._streak]}`,
            sub: `${killer._streak} kills without dying`,
            color: killerCol,
            team: killer.team,
          });
        }
        if (bounty > 0) {
          this.emit('announce', {
            ...annMeta,
            cue: 'shutdown',
            title: `SHUTDOWN +${bounty}g`,
            sub: `${killer.name} ended ${target.name}'s ${vStreak}-kill streak`,
            color: killerCol,
            team: killer.team,
            streak: vStreak,
            bounty,
          });
        }
      }
      target._streak = 0;
      target._deathStreak = (target._deathStreak || 0) + 1;
      this._syncObjectives();
      const verbs = ['pushed {b} to production', 'code-reviewed {b} into oblivion', 'force-merged over {b}'];
      const v = verbs[Math.floor(Math.random() * verbs.length)];
      const baseKillLine = killer ? `${killer.name} ${v.replace('{b}', target.name)}` : `${target.name} crashed`;
      const feedPayload = {
        text: shutdownGold > 0 ? `${baseKillLine} [SHUTDOWN +${shutdownGold}g]` : baseKillLine,
        color: killer ? (killer.team === 'blue' ? '#7ec8ff' : '#ff8a8a') : '#cccccc',
        a: killer?.id,
        b: target.id,
      };
      if (shutdownGold > 0) feedPayload.bounty = shutdownGold;
      this.emit('feed', feedPayload);
      let teamSize = 0, teamDead = 0;
      st.champions.forEach((ch) => { if (ch.team === target.team) { teamSize++; if (ch.dead) teamDead++; } });
      if (teamSize >= 2 && teamDead === teamSize) {
        const other = ENEMY[target.team];
        const otherName = R.TEAM_INFO[other]?.name || (other === 'blue' ? 'Startup' : 'MegaCorp');
        const otherCol = R.TEAM_INFO[other]?.css || (other === 'blue' ? '#39c2ff' : '#ff5e5e');
        this.emit('announce', {
          cue: 'ace',
          title: 'ACE',
          sub: `${otherName} cleared the whole team - push now!`,
          color: otherCol,
          team: other,
          big: true,
          killerId: killer ? killer.id : '',
          killerName: killer ? killer.name : otherName,
          killerChamp: killer ? (killer.champ || '') : '',
          victimName: target.name,
          victimChamp: target.champ || '',
          multiCount: aceMultiCount,
          streak: killer ? (killer._streak || 0) : 0,
          bounty: 0,
        });
      }
      return;
    }
    if (isStruct(target)) {
      target.alive = false; target.hp = 0;
      const owner = target.team === 'blue' ? 'Startup' : 'MegaCorp';
      if (target.kind === 'core') {
        st.phase = 'ended'; st.winner = ENEMY[target.team];
        this.emit('announce', { cue: 'match_end', title: 'PRODUCTION IS DOWN', sub: `${st.winner === 'blue' ? 'Startup' : 'MegaCorp'} ships it!`, color: '#ffd23f', team: st.winner, big: true });
        this.emit('matchStats', this._buildMatchStats(true));
        return;
      }
      if (target.kind === 'inhibitor') {
        target._respawnAt = this.t + R.INHIBITOR.respawnMs;
        target._warned15 = false;
        const winner = ENEMY[target.team];
        st.champions.forEach((c) => { if (c.team === winner) c.gold += R.INHIBITOR.goldTeam; });
        if (killer && killer.team === winner) killer.gold += R.INHIBITOR.goldKiller;
        this._refreshInvulnerability();
        this._syncObjectives();
        const laneLabel = String(target.lane || '').toUpperCase();
        const winCol = R.TEAM_INFO?.[winner]?.css || (winner === 'blue' ? '#39c2ff' : '#ff5e5e');
        this.emit('announce', {
          cue: 'inhib_down',
          title: 'DEPLOY GATE DESTROYED',
          sub: `${owner}'s ${laneLabel} Deploy Gate is down — Production Mechs deploying (rebuilds in ${Math.round(R.INHIBITOR.respawnMs / 1000)}s)`,
          color: winCol,
          team: target.team,
          big: true,
        });
        this.emit('feed', { text: `${owner} lost ${target.lane} Deploy Gate`, color: winCol });
        return;
      }
      this._refreshInvulnerability();
      const destroyTeam = ENEMY[target.team];
      st.champions.forEach((c) => { if (c.team !== target.team) c.gold += R.TOWER_GOLD_TEAM; });
      const where = target.tier === 3 ? `${target.lane} Core Firewall` : `${target.lane} Firewall`;
      this._awardObjectiveBounty(destroyTeam, 'tower', `${owner}'s ${where}`, target.x, target.y);
      this.emit('announce', {
        cue: 'tower_down',
        title: `${owner}'s ${where} is down!`,
        sub: target.tier === 3 ? `${owner}'s ${target.lane} Deploy Gate is now exposed` : undefined,
        color: target.team === 'blue' ? '#ff8a8a' : '#7ec8ff',
        team: target.team,
      });
      this.emit('feed', { text: `${owner} lost a ${where}`, color: '#ffb347' });
      if (target.tier === 3 && R.TOWER.tier3RespawnMs > 0) {
        const sid = target.id;
        this._timers.push([this.t + R.TOWER.tier3RespawnMs, () => {
          if (st.phase !== 'playing') return;
          const tw = st.structures.get(sid);
          if (!tw || tw.alive) return;
          tw.alive = true; tw.hp = tw.maxHp; tw.targetId = ''; tw._rampId = ''; tw._rampCount = 0; tw._atkAt = 0;
          this._refreshInvulnerability();
          const col = tw.team === 'blue' ? '#39c2ff' : '#ff5e5e';
          this.emit('announce', { cue: 'tower_respawn', title: `${owner}'s ${tw.lane} Core Firewall has respawned!`, sub: `Super minions halted in ${tw.lane} lane`, color: col, team: tw.team });
          this.emit('feed', { text: `${owner}'s ${tw.lane} Core Firewall has respawned`, color: col });
        }]);
      }
      return;
    }
    if (target.kind === 'obj') { this._objDie(target, true); return; } // placed objects: no gold, no xp
    // 3-Hit Ward clear bounty: 30g + 30 XP without inflating minion CS
    if (target.kind === 'ward') {
      target.alive = false; target.hp = 0;
      const wid = target.id;
      this._timers.push([this.t + 600, () => st.units.delete(wid)]);
      if (killer && killer.champ && killer.team !== target.team) {
        const wGold = R.WARD?.gold ?? WARD_KILL_GOLD;
        const wXp = R.WARD?.xp ?? WARD_KILL_XP;
        killer.gold += wGold;
        killer.xp += wXp;
        this._levelCheck(killer);
        if (killer.id === this.localId) {
          this.emit('gold', { n: wGold, x: Math.round(target.x), y: Math.round(target.y), id: killer.id, src: 'ward' });
        }
      }
      return;
    }
    // unit
    target.alive = false; target.hp = 0;
    // AoV Jungle Blue / Red Buff on killing large jungle camps
    if (killer && target.kind === 'big' && target.campId) {
      const isBlueBuff = String(target.campId).includes('tj_') || String(target.campId).includes('top') || target.y < 3000;
      if (isBlueBuff) {
        killer._blueBuffUntil = this.t + 75000;
        if (killer.id === this.localId) this.emit('announce', { title: 'BLUE BUFF', sub: '+Mana Regen - +CDR (75s)', color: '#39c2ff' });
      } else {
        killer._redBuffUntil = this.t + 75000;
        if (killer.id === this.localId) this.emit('announce', { title: 'RED BUFF', sub: '+On-hit Burn & Slow (75s)', color: '#ff5e5e' });
      }
    }
    const id = target.id;
    this._timers.push([this.t + 600, () => st.units.delete(id)]);
    const sp = target._spec || {};
    if (killer) {
      const gold = sp.gold || sp.teamGold || 0;
      if (R.EPICS[target.kind]) {
        st.champions.forEach((c) => {
          if (c.team !== killer.team) return;
          c.gold += sp.teamGold;
          if (c.id === this.localId && sp.teamGold > 0) this.emit('gold', { n: sp.teamGold, x: Math.round(target.x), y: Math.round(target.y), id: c.id, src: 'epic' });
        });
        this._awardObjectiveBounty(killer.team, 'epic', R.EPICS[target.kind].title || target.kind, target.x, target.y);
        if (target.kind === 'deadline') {
          const dlCfg = deadlineBuffCfg();
          const dlUntil = this.t + dlCfg.ms;
          const tm = killer.team === 'blue' ? 'Blue' : 'Red';
          st[`buff${tm}`] = 'deadline'; st[`buff${tm}Until`] = dlUntil;
          st.champions.forEach((c) => {
            if (c.team !== killer.team || c.dead) return;
            c._deadlineUntil = dlUntil;
            c._deadlineOn = true;
            this._recalc(c, false);
          });
          this.emit('announce', { cue: 'deadline', title: `${R.EPICS.deadline.title} taken!`, sub: R.EPICS.deadline.reward, color: '#ffd700', team: killer.team, big: true });
        } else if (target.kind === 'golden') {
          const prev = this._sprintStacks[killer.team] || 0;
          const next = Math.min(R.SPRINT_MAX_STACKS, prev + 1);
          this._sprintStacks[killer.team] = next;
          this._syncObjectives();
          st.champions.forEach((c) => {
            if (c.team !== killer.team) return;
            this._recalc(c, false);
            if (next >= R.RELEASE_SOUL.stacksRequired) {
              const parts = c.buffs ? c.buffs.split(',') : [];
              if (!parts.includes(R.RELEASE_SOUL.id)) {
                parts.push(R.RELEASE_SOUL.id);
                c.buffs = parts.join(',');
              }
            }
          });
          const tier = R.SPRINT_TIERS[Math.max(0, next - 1)];
          const tierSub = tier ? `Sprint Stack ${next}/${R.SPRINT_MAX_STACKS}: ${tier.name} (${tier.short})` : R.EPICS.golden.reward;
          this.emit('announce', { cue: 'golden', title: `${R.EPICS.golden.title} taken!`, sub: tierSub, color: '#ffd700', team: killer.team, big: true });
          if (prev < R.RELEASE_SOUL.stacksRequired && next >= R.RELEASE_SOUL.stacksRequired) {
            this.emit('announce', {
              title: `${this._teamLabel(killer.team).toUpperCase()} UNLOCKED RELEASE SOUL`,
              sub: 'Hotfix Regen + permanent 4s adaptive combat burst & +15% MS',
              color: '#ffd700',
              team: killer.team,
              big: true,
              cue: 'release_soul',
            });
          }
        } else if (target.kind === 'herald') {
          this._heraldUp = false;
          this._heraldDone = true;
          this._heraldAt = 0;
          this._syncObjectives();
          this._deploySiegeBot(killer.team, killer);
        }
      } else {
        const kAugs = killer.augments || [];
        const isNeutralCamp = target.team === 'neutral' && !R.EPICS[target.kind];
        const jc = isNeutralCamp && kAugs.includes('jungle_contract');
        const totalUnitGold = Math.round(gold * (jc ? 1.25 : 1));
        killer.gold += totalUnitGold; killer.cs++;
        if (jc && !killer.dead) this._healChamp(killer, killer.maxHp * 0.08, killer, false);
        if (championPassive(CHAMPIONS[killer.champ])?.id === 'clean_sweep' && !killer.dead) {
          this._healChamp(killer, 25, killer, false);
          killer.mana = Math.min(killer.maxMana, killer.mana + 20);
        }
        if (killer.id === this.localId) {
          this.emit('gold', {
            n: totalUnitGold, x: Math.round(target.x), y: Math.round(target.y),
            id: killer.id, src: R.MINIONS[target.kind] ? 'minion' : 'monster',
          });
        }
      }
    }
    // XP share: neutral monsters award XP ONLY to killer.team (fix neutral XP leak to both teams!).
    const near = [];
    if (target.team === 'neutral') {
      if (killer) {
        st.champions.forEach((c) => {
          if (!c.dead && c.team === killer.team && dist(c, target) <= R.XP_SHARE_RADIUS) near.push(c);
        });
        if (!killer.dead && !near.includes(killer)) near.push(killer);
      }
    } else {
      st.champions.forEach((c) => {
        if (!c.dead && c.team !== target.team && dist(c, target) <= R.XP_SHARE_RADIUS) near.push(c);
      });
    }
    if (near.length) {
      const eachXp = Math.round((sp.xp || 30) / near.length);
      for (const c of near) {
        c.xp += eachXp;
        this._levelCheck(c);
      }
    }
    // Ambient Support economy: award 25% minion gold to the single lowest-gold nearby ally (non-killer).
    if (killer && R.MINIONS[target.kind] && near.length > 1) {
      let lowest = null;
      for (const c of near) if (c !== killer && (!lowest || c.gold < lowest.gold)) lowest = c;
      const share = Math.round((sp.gold || 0) * R.NEARBY_MINION_GOLD_PCT);
      if (lowest && share > 0) {
        lowest.gold += share;
        if (lowest.id === this.localId) this.emit('gold', { n: share, x: Math.round(target.x), y: Math.round(target.y), id: lowest.id, src: 'minion' });
      }
    }
    if (R.EPICS[target.kind]) {
      if (target.kind === 'golden') {
        st.epicGoldenAt = this.t + R.EPICS.golden.respawnMs;
      } else if (target.kind === 'deadline') {
        st.epicDeadlineAt = this.t + R.EPICS.deadline.respawnMs;
      } else if (target.kind === 'herald') {
        this._heraldUp = false;
        this._heraldDone = true;
        this._heraldAt = 0;
        this._syncObjectives();
      }
    } else if (target.campId) {
      const campId = target.campId;
      const left = [...st.units.values()].some((u) => u.alive && u.campId === campId);
      if (!left) {
        const camp = CAMPS.find((k) => k.id === campId);
        if (camp) this._timers.push([this.t + R.CAMPS[camp.type].respawnMs, () => this._spawnCamp(camp)]);
      }
    }
  }

  _levelCheck(c) {
    const lv = R.levelForXp(c.xp);
    if (lv > c.level) {
      c.skillPoints = (c.skillPoints || 0) + (lv - c.level);
      c.level = lv;
      if (c.isBot) this._autoSpendSkills(c);
      this._checkAugmentOffer(c);
      this._recalc(c, false);
    }
  }

  _checkAugmentOffer(c) {
    if (!c || c.augmentOffer) return;
    const nextLv = AUGMENT_LEVELS[c._augNextIdx || 0];
    if (!nextLv || c.level < nextLv) return;
    const choices = rollAugmentChoices(c.champ, c.augments, 3, { guaranteeEpic: nextLv === 10 });
    if (!choices.length) return;
    c._augNextIdx = (c._augNextIdx || 0) + 1;
    if (c.isBot) {
      c.augments.push(choices[0]);
      return;
    }
    c.augmentOffer = { level: nextLv, choices, slotRerolls: choices.map(() => 1) };
    if (c.id === this.localId) this.emit('announce', { title: `CODE AUGMENT (Lv ${nextLv})`, sub: 'Ready - opens on your next death', color: '#ffd23f' });
  }

  _pickAugment(c, id) {
    if (!c?.augmentOffer || !AUGMENTS[id] || !c.augmentOffer.choices.includes(id)) return;
    c.augments.push(id);
    c.augmentOffer = null;
    this._recalc(c, false);
    this._checkAugmentOffer(c); // in case player jumped multiple milestone levels
  }

  _rerollAugment(c, slot) {
    if (!c?.augmentOffer) return;
    if (Number.isInteger(slot) && slot >= 0 && slot < c.augmentOffer.choices.length) {
      const srr = c.augmentOffer.slotRerolls || [];
      if (!(srr[slot] > 0)) return;
      const needEpic = c.augmentOffer.level === 10 && !c.augmentOffer.choices.some((id, idx) => idx !== slot && AUGMENTS[id]?.rarity === 'epic');
      const nextId = rollSingleAugment(c.champ, c.augments, c.augmentOffer.choices, { guaranteeEpic: needEpic });
      if (!nextId) return;
      const choices = [...c.augmentOffer.choices];
      const slotRerolls = [...srr];
      choices[slot] = nextId;
      slotRerolls[slot] = 0;
      c.augmentOffer = { ...c.augmentOffer, choices, slotRerolls };
      return;
    }
    if (!(c.augmentOffer.rerolls > 0)) return;
    const choices = rollAugmentChoices(c.champ, c.augments, 3, { guaranteeEpic: c.augmentOffer.level === 10 });
    if (choices.length) c.augmentOffer = { ...c.augmentOffer, choices, rerolls: c.augmentOffer.rerolls - 1 };
  }

  _upgradeSkill(c, slot) {
    if (!c || !['q', 'w', 'e', 'r'].includes(slot) || !(c.skillPoints > 0)) return false;
    const maxR = slot === 'r' ? 3 : 5;
    if (slot === 'r' && c.level < R.ULT_UNLOCK_LEVEL) return false;
    const cur = c.ranks?.[slot] || 0;
    if (cur >= maxR) return false;
    c.ranks[slot] = cur + 1;
    c.skillPoints--;
    return true;
  }

  _useActiveItem(c) {
    if (!c || c.dead) return;
    const it = ownedActiveItem(c.items);
    if (!it || !it.active || (c._activeCd || 0) > this.t) return;
    const act = it.active;
    if (c.stunnedUntil > this.t && !act.usableWhileStunned) return;
    if ((c.airUntil || 0) > this.t || (c.suppressUntil || 0) > this.t || !!c._suppressing || (c._b3Lock || 0) > this.t) return; // v6.1: never under airborne / suppress (even git_revert Cleanse)
    c._activeCd = (this.noCd && c.id === this.localId) ? 0 : this.t + act.cd * 1000;
    this._clearUndo(c);
    if (act.id === 'stasis') {
      c._stasisUntil = this.t + act.ms;
      c.stunnedUntil = Math.max(c.stunnedUntil || 0, this.t + act.ms);
      c._order = null; c.attackMove = null;
      this.emit('fx', { k: 'itemAct', item: 'stasis', sid: c.id, id: c.id, ms: act.ms, x: Math.round(c.x), y: Math.round(c.y) });
      if (c.id === this.localId) this.emit('announce', { title: 'STASIS (2s)', color: '#ffd23f' });
    } else if (act.id === 'cleanse') {
      this._cleanse(c); // v6.1: CC_TYPES cleanse list + stun / root / slow / silence / knock
      c._spMsUntil = Math.max(c._spMsUntil || 0, this.t + act.ms); c._spMsPct = Math.max(c._spMsPct || 0, 0.35);
      this.emit('fx', { k: 'itemAct', item: 'cleanse', sid: c.id, id: c.id, ms: act.ms, x: Math.round(c.x), y: Math.round(c.y) });
      if (c.id === this.localId) this.emit('announce', { title: 'CLEANSED', color: '#39ff14' });
    } else if (act.id === 'veil') {
      this._grantShield(c, act.shield || 240, this.t + 3000, c, 'add');
      c._spMsUntil = Math.max(c._spMsUntil || 0, this.t + act.ms); c._spMsPct = Math.max(c._spMsPct || 0, 0.3);
      this.emit('fx', { k: 'itemAct', item: 'veil', sid: c.id, id: c.id, ms: act.ms, x: Math.round(c.x), y: Math.round(c.y) });
      c._stealthUntil = this.t + act.ms;
      if (c.id === this.localId) this.emit('announce', { title: 'SHADOW VEIL', color: '#b084ff' });
    }
  }

  _placeWard(c, m) {
    if (!c || c.dead || (c._wardCd || 0) > this.t) return;
    const tx = Number.isFinite(m?.x) ? m.x : c.x, ty = Number.isFinite(m?.y) ? m.y : c.y;
    const dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy) || 1;
    const r = Math.min(d, R.WARD.castRange);
    const rawPos = this.world.clampToMap(c.x + (dx / d) * r, c.y + (dy / d) * r);
    const free = this.nav ? this.nav.nearestFree(rawPos.x, rawPos.y, 14) : rawPos;
    const pos = this.world.clampToMap(free.x, free.y, 16);
    const liveWards = [];
    this.state.units.forEach((u) => { if (u.alive && u.kind === 'ward' && u.owner === c.id) liveWards.push(u); });
    if (liveWards.length >= R.WARD.maxActivePerPlayer) {
      liveWards.sort((a, b) => (a._expiresAt || 0) - (b._expiresAt || 0));
      liveWards[0].alive = false;
    }
    const id = this._addUnit({ team: c.team, kind: 'ward', x: pos.x, y: pos.y, hp: 3, owner: c.id });
    const w = this.state.units.get(id);
    if (w) w._expiresAt = this.t + R.WARD.durationMs;
    if (c._stats) c._stats.wardsPlaced += 1;
    c._wardCd = (this.noCd && c.id === this.localId) ? 0 : this.t + R.WARD.cdMs;
    this._clearUndo(c);
    this.emit('fx', { k: 'circle', x: Math.round(pos.x), y: Math.round(pos.y), r: 120, delay: 0, color: 0x39ff14 });
    // Sweeper pulse on [4] Ward: reveal enemy stealth, enemy wards, and armed traps within sightRadius
    const scanR = R.VISION_RADIUS?.ward || R.WARD.sightRadius || 750;
    for (const foe of this.state.champions.values()) {
      if (foe.team !== c.team && !foe.dead && dist(foe, pos) <= scanR) {
        foe._stealthUntil = 0;
        foe._revealUntil = Math.max(foe._revealUntil || 0, this.t + 5000);
        foe._visStamp = 0;
      }
    }
    for (const u of this.state.units.values()) {
      if (u.alive && u.kind === 'ward' && u.team !== c.team && dist(u, pos) <= scanR) {
        u._revealUntil = Math.max(u._revealUntil || 0, this.t + 5000);
        u._visStamp = 0;
      }
    }
    if (c.team === 'blue') {
      for (const tr of this._traps) {
        if (tr.team !== 'blue' && dist(tr, pos) <= scanR) {
          this.emit('fx', {
            k: 'zone', sid: tr.ownerId, team: tr.team, slot: tr.slot, tid: tr.tid, trap: true, fadingStealth: true,
            x: Math.round(tr.x), y: Math.round(tr.y), r: tr.r, ms: 5000, tickMs: 1200, color: tr.color,
          });
        }
      }
    }
    if (c.id === this.localId) this.emit('announce', { title: 'WARD PLACED (45s)', color: '#39ff14' });
  }

  _autoSpendSkills(c) {
    const order = ['r', 'q', 'w', 'e'];
    while ((c.skillPoints || 0) > 0) {
      let spent = false;
      for (const sl of order) { if (this._upgradeSkill(c, sl)) { spent = true; break; } }
      if (!spent) break;
    }
  }

  _respawn(c) {
    let rx, ry;
    if (c._sparBot) {
      const me = this.state.champions.get(this.localId);
      const anchor = c._sparHome || (me ? this.world.clampToMap(me.x + 300, me.y) : this.world.fountain[c.team]);
      let pos = this.nav.nearestFree(anchor.x, anchor.y, CHAMP_RADIUS);
      if (!this._isSafeSparPos(pos.x, pos.y, ENEMY[c.team])) {
        pos = this.nav.nearestFree(this.world.w * 0.5, this.world.h * 0.5, CHAMP_RADIUS);
      }
      rx = pos.x; ry = pos.y;
      if (me && me.level > c.level) {
        const diff = me.level - c.level;
        c.level = me.level;
        c.xp = R.XP_TABLE[c.level - 1] || c.xp;
        c.skillPoints = (c.skillPoints || 0) + diff;
        this._autoSpendSkills(c);
        this._recalc(c, true);
      }
    } else {
      const f = this.world.fountain[c.team];
      rx = f.x; ry = f.y;
    }
    c.dead = false; c.x = rx; c.y = ry; c.hp = c.maxHp; c.mana = c.maxMana; c.action = 'idle'; c.action_seq++;
    c._simX = c._prevX = c._interpX = rx; c._simY = c._prevY = c._interpY = ry;
    c._nav = null; c._order = null; c.attackMove = null; c.targetId = '';
    c._aaWindup = null; c._bufferedCast = null;
    c._pingGoal = null; c._pingDanger = null; c._multiCount = 0; c._multiUntil = 0;
    if (c._dmgLedger) c._dmgLedger.length = 0;
    if (c._ccLedger) c._ccLedger.length = 0;
    this._kitInit(c); // stance back to default, resources to start, history cleared
    if (c.isBot && !c._sparBot) this._botShop(c);
    this._spawnPet(c);
  }

  _cancelRecall(c) { if (c.recallUntil) c.recallUntil = 0; }

  _recall(c) {
    if (c.dead || c.recallUntil || this._ccLocked(c) || c._flightUntil > this.t) return; // no recall in flight (land first)
    let dur = c.augments?.includes('recall_opt') ? Math.round(R.RECALL_MS * 0.65) : R.RECALL_MS;
    if ((c._deadlineUntil || 0) > this.t) dur = Math.min(dur, deadlineBuffCfg().recallMs);
    // v6 beacon: a live allied beacon shortens the recall and ends there instead of the fountain.
    const bc = this._objs.find((o) => o.kind === 'beacon' && !o.ob?.noRecall && o.team === c.team && this.t < o.until);
    c._recallTo = bc ? bc.oid : null;
    if (bc) dur = Math.min(dur, bc.allyRecallMs || dur);
    c.recallUntil = this.t + dur; c._order = null; c.attackMove = null; c.targetId = ''; c._aaWindup = null; c.action = 'recall'; c.action_seq++;
  }

  _clearUndo(c) {
    if (!c || c.id !== this.localId || !c._undoStack || !c._undoStack.length) return;
    c._undoStack.length = 0;
    this.emit('shopUndo', { count: 0 });
  }

  _pushUndo(c, snap = null) {
    if (!c || c.id !== this.localId) return;
    if (!c._undoStack) c._undoStack = [];
    c._undoStack.push(snap || {
      items: Array.from(c.items),
      boughtAt: Array.from(c._boughtAt || []),
      gold: c.gold,
    });
    if (c._undoStack.length > 8) c._undoStack.shift();
  }

  _buy(c, id, smart = false) {
    const it = ITEMS[id];
    if (!it) return false;
    const inFountain = dist(c, this.world.fountain[c.team]) <= R.FOUNTAIN_RADIUS;
    if (R.SHOP_ONLY_IN_FOUNTAIN && !c.dead && !inFountain) return false;
    if (it.consumable) {
      if (c.dead || c.gold < it.cost) return false;
      c.gold -= it.cost;
      c._coffeeUntil = this.t + (it.effect?.ms || 6000);
      this._clearUndo(c);
      return true;
    }
    const boughtAt = (c._boughtAt ||= new Array(R.INVENTORY_SLOTS).fill(0));
    if (smart === true) {
      const snap = c.id === this.localId ? { items: Array.from(c.items), boughtAt: Array.from(boughtAt), gold: c.gold } : null;
      const res = applySmartBuy(c.items, boughtAt, c.gold, id, this.t);
      if (!res.ok) return false;
      c.gold -= res.totalCost;
      if (snap) {
        this._pushUndo(c, snap);
        this.emit('shopUndo', { count: c._undoStack.length });
      }
      this._recalc(c, false);
      return true;
    }
    const plan = recipePlan(c.items, id);
    const payCost = plan.cost;
    if (c.gold < payCost || buyBlocker(c.items, id)) return false;
    const snap = c.id === this.localId ? { items: Array.from(c.items), boughtAt: Array.from(boughtAt), gold: c.gold } : null;
    const res = applyBuy(c.items, boughtAt, id, this.t);
    if (!res.ok) return false;
    c.gold -= res.cost;
    if (snap) {
      this._pushUndo(c, snap);
      this.emit('shopUndo', { count: c._undoStack.length });
    }
    this._recalc(c, false);
    return true;
  }

  /** Pass 2 RP-07: sell (same rules as the server — rules.sellValue). */
  _sell(c, slot) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= R.INVENTORY_SLOTS) return false;
    const id = c.items[slot], it = id && ITEMS[id];
    if (!it) return false;
    const inFountain = dist(c, this.world.fountain[c.team]) <= R.FOUNTAIN_RADIUS;
    if (R.SHOP_ONLY_IN_FOUNTAIN && !c.dead && !inFountain) return false;
    this._pushUndo(c);
    c.gold += R.sellValue(it.cost, (c._boughtAt || [])[slot] || 0, this.t);
    c.items[slot] = '';
    if (c._boughtAt) c._boughtAt[slot] = 0;
    if (c.id === this.localId) this.emit('shopUndo', { count: c._undoStack.length });
    this._recalc(c, false);
    return true;
  }

  /** LoL-style 100% shop undo — pops the last buy/sell transaction while still in fountain or dead. */
  _undo(c) {
    if (!c || c.id !== this.localId) return false;
    if (!c._undoStack || !c._undoStack.length) return false;
    const inFountain = dist(c, this.world.fountain[c.team]) <= R.FOUNTAIN_RADIUS;
    if (R.SHOP_ONLY_IN_FOUNTAIN && !c.dead && !inFountain) return false;
    const prev = c._undoStack.pop();
    const boughtAt = (c._boughtAt ||= new Array(R.INVENTORY_SLOTS).fill(0));
    for (let i = 0; i < R.INVENTORY_SLOTS; i++) {
      c.items[i] = prev.items[i] || '';
      boughtAt[i] = prev.boughtAt[i] || 0;
    }
    c.gold = prev.gold;
    this._recalc(c, false);
    c.hp = Math.min(c.hp, c.maxHp);
    c.mana = Math.min(c.mana, c.maxMana);
    this.emit('shopUndo', { count: c._undoStack.length });
    return true;
  }

  /** Knockback `dist` px straight away from (fx, fy), stopped by walls; into a wall → wallStun. */
  _knock(e, fx0, fy0, distPx, wallStunMs) {
    if (!e || isStruct(e) || R.EPICS[e.kind] || e.kind === 'pet' || e.kind === 'obj' || !this._alive(e)) return;
    if ((e.suppressUntil || 0) > this.t || !this._isTargetable(e) || B2.b2Block(this, e, 'knock')) return; // v6.1: suppressed units are not displaceable; untargetable take no CC; unstoppable ignores it
    const dx = e.x - fx0, dy = e.y - fy0, d = Math.hypot(dx, dy);
    const ux = d > 1 ? dx / d : 1, uy = d > 1 ? dy / d : 0;
    const goal = this.world.clampToMap(e.x + ux * distPx, e.y + uy * distPx);
    const r = this._navR(e) || MINION_RADIUS;
    let end = this.nav.clipMove(e.x, e.y, goal.x, goal.y, r);
    const co = this._clipObjs(e.x, e.y, end.x, end.y, r); // a barricade stops a knockback like a wall
    if (co.hit) end = { x: co.x, y: co.y, hit: true };
    const wall = !!end.hit;
    const x0 = e.x, y0 = e.y;
    e.x = end.x; e.y = end.y;
    if (e.champ) {
      this._holdEnd(e); // knockback cancels a charge at no cost
      e._dispUntil = this.t + R.KNOCKBACK_MS; e._nav = null; // like the server: the move order survives this._cancelRecall(e);
      if (wall && wallStunMs) {
        const ws = e.champ ? R.applyHardCcDuration(e, wallStunMs, this.t) : wallStunMs;
        if (ws > 0) {
          e.stunnedUntil = Math.max(e.stunnedUntil, this.t + R.KNOCKBACK_MS + ws);
          if (e.champ) recordCcLedger(e._ccLedger || (e._ccLedger = []), e.id, 'stun', ws, this.t);
        }
      }
    }
    this.emit('fx', { k: 'knock', id: e.id, x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(e.x), y1: Math.round(e.y), ms: R.KNOCKBACK_MS, wall });
  }

  // ───────────────────────── v6 kit engine (contract: docs/02_CHAMPIONS_AND_SKILLS.md [v6 numbering] sections 3-4) ─────────────────────────
  _kitInit(c) {
    const def = CHAMPIONS[c.champ], kit = def.kit || {};
    c._stance = defaultStance(def);
    c._res = kit.res ? { [kit.res.key]: kit.res.start } : {};
    c._mix = []; c._mixAt = 0; c._pkg = null; c._tipMulUntil = 0;
    c._shadow = null; c._echo = null; c._tbox = null; c._tether = null; c._link = null; c._linkOwn = null; c._reload = null; c._hold = null;
    c._hist = []; c._histAt = 0; c._bx = c._bx || {}; c._ext = c._ext || {}; c._extSig = '';
    B2.b2Init(this, c);
    this._ccClear(c);
    this.b3.reset(c);
  }

  // ───────────────────────── v6.1 CC + states (contract: docs/02_CHAMPIONS_AND_SKILLS.md [v6.1 numbering] section 3) ─────────────────────────
  /** Reset every v6.1 timer (spawn, respawn, death, champion switch). */
  _ccClear(c) {
    for (const f of Object.values(CC_FIELD)) c[f] = 0;
    c.groundUntil = 0;
    c._ccSrc = {}; c._untargetUntil = 0; c._reviveUntil = 0; c._reviveCfg = null; c._suppressing = null; c._windup = null;
    c._fearDir = null; c._fearFrom = null; c._missAt = 0;
  }
  _ccActive(c, k, t = this.t) { return (c[CC_TAG_FIELD[k]] || 0) > t; }
  /** `cc:<tag>` tags in CC_PRIORITY order (only while active). */
  _ccTags(c, t, out = []) {
    for (const k of CC_PRIORITY) if ((c[CC_TAG_FIELD[k]] || 0) > t) out.push(`cc:${CC_TYPES[k].tag}`);
    return out;
  }
  /** Units that cannot move / act: suppress, airborne, or channelling a suppress. */
  _ccLocked(c, t = this.t) { return (c.suppressUntil || 0) > t || (c.airUntil || 0) > t || !!c._suppressing || (c._b3Lock || 0) > t; }
  /** Any hard CC (stun, airborne, charm, fear, taunt, suppress) active. */
  _hardCc(c, t = this.t) {
    return c.stunnedUntil > t || (c.airUntil || 0) > t || (c.charmUntil || 0) > t || (c.fearUntil || 0) > t || (c.tauntUntil || 0) > t || (c.suppressUntil || 0) > t || (c.polyUntil || 0) > t;
  }
  /** Skills cannot be cast: stun/airborne/suppress, charm/fear/taunt, suppress channel, global windup. */
  _noCast(c, t = this.t) { return this._hardCc(c, t) || !!c._suppressing || !!c._windup || (c._b3Lock || 0) > t; }
  /** Summoner spells and items: usable under charm / fear / taunt / silence / disarm / blind, never under stun / airborne / suppress. */
  _noSpell(c, t = this.t) { return c.stunnedUntil > t || this._ccLocked(c, t); }
  _orderLocked(c, t = this.t) { return !!c && (this._ccLocked(c, t) || (c.charmUntil || 0) > t || (c.fearUntil || 0) > t || (c.tauntUntil || 0) > t); }
  _isTargetable(e, att) { return !(e && e.champ && (e._untargetUntil || 0) > this.t) && !(att && B2.b2Hides(this, att, e)); } // att: batch 2 flight hideFrom

  /** A CC ended early (cleanse / src_dead / cancel / revive / teleport). */
  _ccBreak(e, key, why) {
    this.emit('fx', { k: 'ccBreak', id: e.id, type: key, why });
  }
  /** Cleanse: the old list plus every v6.1 type whose CC_TYPES entry has cleanse:true (airborne / suppress never). */
  _cleanse(e) {
    e.stunnedUntil = 0; e.rootedUntil = 0; e.slowUntil = 0; e.slowPct = 0; e.silencedUntil = 0; e._dispUntil = 0;
    for (const k of CC_KEYS) {
      if (!CC_TYPES[k].cleanse || !((e[CC_FIELD[k]] || 0) > this.t)) continue;
      e[CC_FIELD[k]] = 0; this._ccBreak(e, k, 'cleanse');
    }
  }
  /** Hard CC cancels recall, hold, tether and channels (taunt only recall + hold). */
  _ccInterrupt(e, key) {
    this._cancelRecall(e); this._holdEnd(e);
    if (key === 'taunt') return;
    if (e._tether) this._tetherEnd(e);
    if (e._reload) this._reloadEnd(e, false);
    e._windup = null;
  }

  /**
   * Apply one v6.1 CC (`key` = spec key) from `src` to `e` through the 3.2 pipeline. Returns the applied ms (0 = ignored / blocked).
   * Spell shield is consumed by the caller's hit path (it blocks the whole hit and emits ccBlock there).
   */
  _ccApply(src, e, key, spec) {
    const t = this.t, ty = CC_TYPES[key];
    if (!e || !ty || !spec || isStruct(e) || R.EPICS[e.kind] || e.kind === 'obj' || e.kind === 'pet' || !this._alive(e)) return 0; // 1. immunity
    if (!e.champ && e.kind !== 'dummy') return 0; // minions / camps ignore CC offline (same as stun / slow here)
    const x = Math.round(e.x), y = Math.round(e.y);
    if (e.champ && ((e._stasisUntil || 0) > t || (e._untargetUntil || 0) > t)) return 0; // 2. stasis / untargetable
    if (B2.b2Block(this, e, key)) return 0; // batch 2: unstoppable (Roadmap charge) ignores the CC
    if ((key === 'charm' || key === 'fear' || key === 'taunt' || key === 'suppress') && !src) return 0;
    if (key === 'suppress' && !src.champ) return 0;
    const block = (why) => { this.emit('fx', { k: 'ccBlock', id: e.id, type: key, why, x, y }); return 0; };
    let ms = spec.ms;
    if (key === 'poly' && src?.champ === 'wire' && e._marks?.sketch?.until > t) ms += 150; // Sketched: poly +150 ms before DR
    if (ty.hard && e.champ) { // 4./5. immunity window + diminishing returns
      if ((e._ccImmuneUntil || 0) > t) return block('immune');
      const d = R.applyHardCcDuration(e, spec.ms, t);
      if (d <= 0) return block('immune');
      ms = key === 'suppress' ? Math.max(d, spec.ms * CCT.SUPPRESS_MIN_FRAC) : d;
    }
    ms = Math.round(Math.min(CCT.MAX_MS[key], ms));
    if (key === 'charm' || key === 'fear' || key === 'taunt' || key === 'poly') { // they replace one another: the latest wins
      for (const o of ['charm', 'fear', 'taunt', 'poly']) if (o !== key) e[CC_FIELD[o]] = 0;
      e[CC_FIELD[key]] = t + ms;
    } else e[CC_FIELD[key]] = Math.max(e[CC_FIELD[key]] || 0, t + ms);
    (e._ccSrc ||= {})[key] = src ? src.id : '';
    if (key === 'fear') { e._fearFrom = src ? { x: src.x, y: src.y } : { x: e.x - 1, y: e.y }; e._fearDir = null; }
    if (e.champ) {
      if (ty.hard) this._ccInterrupt(e, key);
      if (key !== 'taunt' && ty.hard) { e._order = null; e._nav = null; e.attackMove = null; e.targetId = ''; }
      this._recordCcStat(src, e, ms, key);
    }
    this.emit('fx', { k: 'cc', id: e.id, type: key, ms, sid: src ? src.id : '', x, y });
    return ms;
  }
  /** All v6.1 CC keys of `sk` on `e` (skills, objects, pins). `block` = the hit was absorbed by a spell shield. */
  _ccApplyAll(src, sk, e, block = false) {
    for (const k of CC_KEYS) {
      if (!sk[k] || (k === 'suppress' && sk.suppress.strikeAtEnd)) continue; // strikeAtEnd suppress is a channel (see _suppressCast)
      if (block) this.emit('fx', { k: 'ccBlock', id: e.id, type: k, why: 'shield', x: Math.round(e.x), y: Math.round(e.y) });
      else this._ccApply(src, e, k, sk[k]);
    }
  }

  // ── suppress channel (Zero R, 3.4) ──
  /** Start the channel on `e` (blink-behind already done). `strike()` runs at the end unless cancelled. Returns true when the channel started. */
  _suppressCast(c, e, sk, slotKey, strike) {
    const sp = sk.suppress, t = this.t;
    if (e.champ && (e._spellShieldUntil || 0) > t) { // a blocked suppress fizzles: mana spent, no channel
      e._spellShieldUntil = 0;
      this.emit('fx', { k: 'hit', id: e.id, color: 0xffffff });
      this.emit('fx', { k: 'ccBlock', id: e.id, type: 'suppress', why: 'shield', x: Math.round(e.x), y: Math.round(e.y) });
      return false;
    }
    const ms = this._ccApply(c, e, 'suppress', sp);
    if (!ms) return false;
    this._cancelRecall(c); this._holdEnd(c); c._order = null; c._nav = null;
    c._suppressing = { tid: e.id, until: t + ms, breakDist: sp.breakDist || 420, cancelCdPct: sp.cancelCdPct ?? 0.5, key: slotKey, strike };
    this.emit('fx', { k: 'suppress', sid: c.id, tid: e.id, ms });
    return true;
  }
  /** End the channel. why 'done' runs the strike, 'cancel' refunds `cancelCdPct` of the remaining cooldown. */
  _suppressEnd(c, why) {
    const sp = c._suppressing; if (!sp) return;
    c._suppressing = null;
    const e = this._ent(sp.tid);
    if (e) e.suppressUntil = 0;
    this.emit('fx', { k: 'suppressEnd', tid: sp.tid, why });
    if (why === 'done') { if (e && this._alive(e)) sp.strike(e); return; }
    if (e) this._ccBreak(e, 'suppress', 'cancel');
    c[sp.key] = this.t + Math.max(0, ((c[sp.key] || 0) - this.t)) * sp.cancelCdPct;
  }
  _suppressTick(c, t) {
    const sp = c._suppressing; if (!sp) return;
    const e = this._ent(sp.tid);
    if (this._hardCc(c, t) || !e || !this._alive(e) || (e.suppressUntil || 0) <= t && t < sp.until
      || dist(c, e) > sp.breakDist || (e.champ && (e._untargetUntil || 0) > t)) this._suppressEnd(c, 'cancel');
    else if (t >= sp.until) this._suppressEnd(c, 'done');
  }
  /** Anyone channelling a suppress on `e` loses it (rewind teleport, revive). */
  _suppressBroken(e, why) {
    if (!((e.suppressUntil || 0) > this.t)) return;
    this._ccBreak(e, 'suppress', why);
    this.state.champions.forEach((c) => { if (c._suppressing?.tid === e.id) this._suppressEnd(c, 'cancel'); });
    e.suppressUntil = 0;
  }

  // ── untarget / revive guard ──
  _untargetFor(c, ms) {
    const dur = Math.min(CCT.MAX_MS.untarget, ms);
    c._untargetUntil = Math.max(c._untargetUntil || 0, this.t + dur);
    this.emit('fx', { k: 'untarget', id: c.id, ms: dur, x: Math.round(c.x), y: Math.round(c.y) });
    return dur;
  }
  /** A lethal hit on an armed champion becomes a reboot (works against execute and true damage). */
  _reviveTrigger(e) {
    const cfg = e._reviveCfg || {}, t = this.t;
    e._reviveUntil = 0; e._reviveCfg = null;
    e.hp = Math.max(1, Math.ceil(e.maxHp * (cfg.hpPct || 0.3)));
    this._suppressBroken(e, 'revive');
    for (const k of CC_KEYS) if ((e[CC_FIELD[k]] || 0) > t) { e[CC_FIELD[k]] = 0; this._ccBreak(e, k, 'revive'); }
    e.stunnedUntil = 0; e.rootedUntil = 0; e.slowUntil = 0; e.slowPct = 0; e.silencedUntil = 0; e._dispUntil = 0;
    if (e._suppressing) this._suppressEnd(e, 'cancel');
    this._untargetFor(e, cfg.untargetMs || 1000);
    this._ccBreak(e, 'revive', 'revive');
    this.emit('fx', { k: 'revive', id: e.id, x: Math.round(e.x), y: Math.round(e.y), color: CC_TYPES.revive.color });
  }

  /**
   * Per-tick forced states. Returns 'done' (the tick is consumed: locked or forced walk), 'forced' (taunt: the normal
   * attack flow runs but the bot AI must not think) or ''. Priority: suppress > airborne > stun > charm | fear | taunt > root.
   */
  _ccMode(c, t, dt) {
    if (this._ccLocked(c, t)) return 'done';
    if (c.stunnedUntil > t) return '';
    const srcOf = (k) => this.state.champions.get(c._ccSrc?.[k]);
    const speed = c.ms * (c.slowUntil > t ? 1 - c.slowPct / 100 : 1), rooted = c.rootedUntil > t;
    const walk = (dx, dy, sp) => {
      if (rooted) return;
      const d = Math.hypot(dx, dy) || 1, goal = this.world.clampToMap(c.x + (dx / d) * sp * dt, c.y + (dy / d) * sp * dt);
      let end = this.nav.clipMove(c.x, c.y, goal.x, goal.y, CHAMP_RADIUS);
      const co = this._clipObjs(c.x, c.y, end.x, end.y, CHAMP_RADIUS); if (co.hit) end = { x: co.x, y: co.y };
      c.x = end.x; c.y = end.y; c._mvx = dx / d; c._mvy = dy / d; this._placePet(c);
    };
    if ((c.charmUntil || 0) > t) {
      const s = srcOf('charm');
      if (!s || s.dead) { c.charmUntil = 0; this._ccBreak(c, 'charm', 'src_dead'); return ''; }
      if (dist(c, s) > CCT.CHARM_STOP_PX) walk(s.x - c.x, s.y - c.y, speed);
      return 'done';
    }
    if ((c.fearUntil || 0) > t) {
      const s = srcOf('fear'), from = s && !s.dead ? s : c._fearFrom || { x: c.x - 1, y: c.y };
      if (!c._fearDir || t >= c._fearDir.next) {
        const jit = ((Math.random() * 2 - 1) * CCT.FEAR_JITTER_DEG * Math.PI) / 180;
        c._fearDir = { a: Math.atan2(c.y - from.y, c.x - from.x) + jit, next: t + CCT.FEAR_REROLL_MS };
      }
      walk(Math.cos(c._fearDir.a), Math.sin(c._fearDir.a), speed * CCT.FEAR_MS_MUL);
      return 'done';
    }
    if ((c.tauntUntil || 0) > t) {
      const s = srcOf('taunt');
      if (!s || s.dead) { c.tauntUntil = 0; this._ccBreak(c, 'taunt', 'src_dead'); return ''; }
      if (!this._isTargetable(s) || this._hiddenFrom(s, c.team)) { c.tauntUntil = 0; this._ccBreak(c, 'taunt', 'cancel'); return ''; }
      c._order = { type: 'attack', id: s.id }; c.targetId = s.id; // may basic attack ONLY the source
      return 'forced';
    }
    return '';
  }

  /** Death / champion switch: end every channel and personal object without refunds. */
  _kitDown(c) {
    B1.down(c);
    B2.b2Down(this, c);
    this._holdEnd(c);
    if (c._tether) this._tetherEnd(c);
    if (c._link) this._linkEnd(c._link);
    if (c._linkOwn) this._linkEnd(c._linkOwn);
    if (c._shadow) this._shadowEnd(c);
    if (c._tbox) { c._tbox = null; this.emit('fx', { k: 'timeboxEnd', sid: c.id, refund: [] }); }
    if (c._pkg) this._pkgEnd(c);
    if (c._reload) this._reloadEnd(c, false);
    if (c._suppressing) this._suppressEnd(c, 'cancel');
    this._ccClear(c); // v6.1: untarget / revive / every CC timer cleared on death or switch
    c._echo = null; c._hist = [];
  }

  /** A slot buff: the buff object is kept so stance / serve specs resolve correctly in _recalc. */
  _setBuff(a, slot, buff, ms) { a._buffs[slot] = this.t + ms; (a._bx ||= {})[slot] = buff; this._recalc(a, false); }
  /** A buff with no slot tag (ally buffs from tether / pins / deliver). */
  _setExt(a, key, buff, ms) { (a._ext ||= {})[key] = { until: this.t + ms, buff }; this._recalc(a, false); }

  _pkgTip(c) {
    const pk = CHAMPIONS[c.champ].kit?.pkg;
    return pk && c._pkg ? Math.max(pk.tipMin, Math.min(1, c._pkg.dist / pk.tipDist)) : 0;
  }
  _pkgEnd(c) {
    c._pkg = null; this._recalc(c, false);
    this.emit('fx', { k: 'pkg', sid: c.id, on: false, tip: 0 });
  }

  /** Per-tick state of every champion: resources, history, hold, tether, link, timebox, reload, package, mix, shadow, echo. */
  _kitTick(c, t, dt) {
    const def = CHAMPIONS[c.champ], kit = def.kit || {}, rs = kit.res;
    if (rs && rs.gainPerSec > 0) c._res[rs.key] = Math.min(rs.max, (c._res[rs.key] ?? 0) + rs.gainPerSec * dt);
    B2.b2Tick(this, c, t, dt);
    if (t >= c._histAt) {
      c._histAt = t + K.HIST_SAMPLE_MS;
      c._hist.push({ t, x: c.x, y: c.y, hp: c.hp });
      const cut = t - K.HIST_KEEP_MS;
      while (c._hist.length > 1 && c._hist[0].t < cut) c._hist.shift();
    }
    const h = c._hold;
    if (h) {
      if (c.stunnedUntil > t || c._dispUntil > t) this._holdEnd(c);
      else if (t >= h.t0 + h.maxMs + K.HOLD_GRACE_MS) { this._cast(c, { slot: h.slot, ph: 'up', x: h.aim.x, y: h.aim.y }); if (c._hold === h) this._holdEnd(c); }
      else { c.slowUntil = Math.max(c.slowUntil || 0, t + 150); c.slowPct = Math.max(c.slowPct || 0, Math.round(h.slow * 100)); } // self slow, refreshed every tick
    }
    const th = c._tether;
    if (th) {
      const to = this.state.champions.get(th.to), tp = th.spec.tether;
      if (t >= th.until || !to || to.dead || (to._stasisUntil || 0) > t || c.stunnedUntil > t || c._dispUntil > t || dist(c, to) > tp.breakRange) this._tetherEnd(c);
      else {
        while (t >= th.next) {
          th.next += Math.max(K.TETHER_MIN_TICK_MS, tp.tickMs);
          this._healChamp(to, th.amount, c, true);
          if (tp.selfPct) this._healChamp(c, th.amount * tp.selfPct, c, true);
          if (th.shieldAmt > 0) this._grantShield(to, th.shieldAmt, t + (tp.shieldMs || 1500), c, 'add'); // Ticket W
        }
        c.slowUntil = Math.max(c.slowUntil || 0, t + 200); c.slowPct = Math.max(c.slowPct || 0, Math.round((tp.casterSlow || 0) * 100));
        if (tp.allyMsPct) this._setExt(to, `tether_${c.id}`, { msPct: tp.allyMsPct }, 250);
      }
    }
    const lk = c._link;
    if (lk && lk.a === c.id) { // one end owns the check
      const a = c, b = this.state.champions.get(lk.b);
      if (t >= lk.until || !b || b.dead || a._link !== lk || b._link !== lk || dist(a, b) > lk.breakRange) this._linkEnd(lk);
    }
    const tb = c._tbox;
    if (tb && t >= tb.until) {
      const refund = [];
      for (const [sl, len] of Object.entries(tb.spent)) {
        const k2 = `cd${sl.toUpperCase()}`;
        c[k2] = Math.max(t, (c[k2] || 0) - tb.refundPct * len);
        refund.push(sl);
      }
      c._tbox = null;
      this.emit('fx', { k: 'timeboxEnd', sid: c.id, refund });
    }
    const rl = c._reload;
    if (rl) {
      if (c.stunnedUntil > t) this._reloadEnd(c, false); // stun cancels, ammo unchanged
      else if (t >= rl.until) { c._res.ammo = rs?.max ?? 6; this._reloadEnd(c, false); }
    }
    const pk = c._pkg;
    if (pk) {
      const mv = Math.hypot(c.x - pk.lx, c.y - pk.ly);
      if (mv <= 700) pk.dist += mv; // single steps over 700 px are teleports
      pk.lx = c.x; pk.ly = c.y;
      if (t - pk.since >= (kit.pkg?.maxCarryMs || 25000)) this._pkgEnd(c);
    }
    if (c._mix.length && kit.mix && t - c._mixAt >= kit.mix.expireMs) c._mix = [];
    if (c._shadow && t >= c._shadow.until) this._shadowEnd(c);
    if (c._echo && t >= c._echo.until) c._echo = null;
    this._suppressTick(c, t);
    B1.tick(this, c, t);
    this.b3.tick(c, t, dt);
    const wu = c._windup; // global shot windup: moveSlow 0.5, no other cast; a hard CC cancels the shot (mana already spent)
    if (wu) {
      if (this._hardCc(c, t) || c._suppressing) c._windup = null;
      else { c.slowUntil = Math.max(c.slowUntil || 0, t + 150); c.slowPct = Math.max(c.slowPct || 0, Math.round((wu.moveSlow || 0.5) * 100)); }
    }
  }

  /** `kit:<key>:<value>` tags in the fixed contract order (3.2). */
  _kitTags(c, t, out = []) {
    const def = CHAMPIONS[c.champ], kit = def.kit || {};
    if (kit.stance) out.push(`kit:stance:${c._stance}`);
    if (kit.res) out.push(`kit:${kit.res.key}:${Math.floor((c._res[kit.res.key] ?? 0) + 1e-6)}`);
    if (kit.mix && c._mix.length) out.push(`kit:mix:${c._mix.join('')}`);
    if (c._pkg) out.push(`kit:pkg:${Math.round((this._pkgTip(c) * 100) / 5) * 5}`);
    if (c._shadow) out.push('kit:shadow:1');
    if (c._echo) out.push('kit:echo:1');
    if (c._tbox) out.push('kit:tbox:1');
    if (c._tether) out.push('kit:tether:1');
    if (c._link) out.push(`kit:link:${c._link.a === c.id ? c._link.b : c._link.a}`);
    if (c._reload) out.push('kit:reload:1');
    let nt = 0, np = 0;
    for (const o of this._objs) { if (o.owner !== c.id) continue; if (o.kind === 'turret') nt++; else if (o.kind === 'pin') np++; }
    if (nt) out.push(`kit:turrets:${nt}`);
    if (np) out.push(`kit:pins:${np}`);
    const b1t = B1.tags(this, c, t);
    for (let i = 0; i < b1t.length; i++) out.push(b1t[i]);
    const b3t = this.b3.tags(c, t);
    for (let i = 0; i < b3t.length; i++) out.push(b3t[i]);
    const b2t = B2.b2Tags(this, c);
    for (let i = 0; i < b2t.length; i++) out.push(b2t[i]);
    return out;
  }

  /** Reasons a cast must be denied BEFORE anything is spent (contract 3.1 / 4.x). '' = allowed. */
  _kitDeny(c, sk, m) {
    const t = this.t, sp = sk.spend;
    if (sp && Math.floor(c._res?.[sp.res] ?? 0) < sp.min) return 'needRes';
    const b1 = B1.castDeny(this, c, sk, m); // batch 1: ground zone, needBleed, own-mark dash
    if (b1) return b1;
    const dn = B2.b2Deny(c, sk); if (dn) return dn;
    switch (sk.type) {
      case 'shadow': if (sk.shadow?.mode === 'swap' && !(c._shadow && c._shadow.until > t)) return 'noShadow'; break;
      case 'resolve': if (!this._objs.some((o) => o.owner === c.id && o.kind === 'pin' && o.group === sk.resolve.group)) return 'noPins'; break;
      case 'objcmd': if (!this._objs.some((o) => o.owner === c.id && o.kind === 'turret')) return 'noTurrets'; break;
      case 'reload': { const rs = CHAMPIONS[c.champ].kit?.res; if (rs && Math.floor(c._res[rs.key] ?? 0) >= rs.max) return 'ammoFull'; break; }
      case 'pickup': if (c._pkg) return 'carrying'; break;
      case 'deliver': if (!c._pkg || !this._deliverTarget(c, sk, m)) return 'noPackage'; break;
      case 'tether': if (!this._allyFor(c, sk, m, false)) return 'noAlly'; break;
      case 'link': if (!this._linkPair(c, sk, m)) return 'noAlly'; break;
      default: break;
    }
    return '';
  }

  // ── hold ──
  _holdStart(c, slot, sk, m) {
    this._holdEnd(c);
    const h = sk.hold;
    c._hold = { slot, t0: this.t, aim: { x: m.x, y: m.y }, minMs: h.minMs, maxMs: h.maxMs, slow: h.moveSlow || 0 };
    this._cancelRecall(c);
    this.emit('fx', { k: 'charge', sid: c.id, slot, minMs: h.minMs, maxMs: h.maxMs, color: sk.color });
  }
  _holdEnd(c) {
    if (!c?._hold) return;
    c._hold = null;
    this.emit('fx', { k: 'chargeEnd', sid: c.id });
  }
  /** hold.scale arrays are multipliers at charge 0 and 1 (lerp by f). */
  _holdScale(sk, f) {
    const sc = sk.hold?.scale || {}, lerp = (a) => a[0] + (a[1] - a[0]) * f, o = { ...sk };
    if (sc.dmg && sk.dmg) o.dmg = scaleAmt(sk.dmg, lerp(sc.dmg));
    if (sc.range && sk.range) o.range = sk.range * lerp(sc.range);
    if (sc.width && sk.width) o.width = sk.width * lerp(sc.width);
    if (sc.radius && sk.radius) o.radius = sk.radius * lerp(sc.radius);
    if (sc.knockback && sk.knockback) o.knockback = { ...sk.knockback, dist: sk.knockback.dist * lerp(sc.knockback) };
    if (sc.disarm && sk.disarm) o.disarm = { ...sk.disarm, ms: sk.disarm.ms * lerp(sc.disarm) }; // EM E (mirrors Kits.prepare)
    if (sc.bounce && sk.bounce) { const n = Math.round(lerp(sc.bounce)); o.bounce = n > 0 ? { ...sk.bounce, count: n } : null; } // Viral Q
    if (sk.hold?.fullMark && f >= sk.hold.fullMark.at) o.mark = sk.hold.fullMark.mark; // Growth E: Tracked at a near-full charge
    return o;
  }
  /** spend.per effects (additive per unit u). Shield per unit is applied after the cast (needs amt()). */
  _spendScale(sk, spend, u) {
    const per = spend.per || {}, o = { ...sk };
    if (per.dmg && sk.dmg) o.dmg = scaleAmt(sk.dmg, 1 + per.dmg * u);
    if (per.dmg && sk.self?.heal) o.self = { ...sk.self, heal: scaleAmt(sk.self.heal, 1 + per.dmg * u) }; // Closer R: the heal grows with the leads too
    if (per.buff) { const b = { ...(sk.buff || {}) }; for (const k in per.buff) b[k] = (b[k] || 0) + per.buff[k] * u; o.buff = b; } // Closer W
    if (per.radius && sk.radius) o.radius = sk.radius * (1 + per.radius * u);
    if (per.radius && sk.obj?.kind === 'barrier') o.obj = { ...sk.obj, len: sk.obj.len * (1 + per.radius * u) }; // v6.1: per.radius scales the barrier length
    if (per.range && sk.range) o.range = sk.range * (1 + per.range * u);
    if (per.rootMs) o.root = { ...(sk.root || {}), ms: (sk.root?.ms || 0) + per.rootMs * u };
    if (per.stunMs) o.stun = { ...(sk.stun || {}), ms: (sk.stun?.ms || 0) + per.stunMs * u };
    if (per.slowPct) o.slow = { ms: 1500, ...(sk.slow || {}), pct: Math.min(0.9, (sk.slow?.pct || 0) + per.slowPct * u) };
    if (per.count) o.count = Math.max(1, sk.count | 0 || 1) + per.count * u;
    return o;
  }

  // ── echo ──
  _echoQueue(c, slot, m, ox, oy, ec) {
    const ax = Number.isFinite(m.x) ? m.x : ox + 100, ay = Number.isFinite(m.y) ? m.y : oy;
    const dx = ax - ox, dy = ay - oy, id = c.id;
    this._timers.push([this.t + ec.delayMs, () => {
      const cc = this.state.champions.get(id);
      if (!cc || cc.dead || this.state.phase !== 'playing' || cc.stunnedUntil > this.t || (cc.silencedUntil || 0) > this.t) return;
      this.emit('fx', { k: 'echoFire', sid: id, slot });
      this._cast(cc, { slot, x: cc.x + dx, y: cc.y + dy, id: m.id, _echo: true, echoMul: ec.mulPct }); // same direction + distance from the NEW position
    }]);
  }

  // ── reload (Swipe E) ──
  _reloadStart(ctx) {
    const { c, t, fx, slot, aimX, aimY } = ctx, sk = ctx.getSk(), rl = sk.reload, ms = rl.ms;
    c._reload = { until: t + ms, from: t + rl.perfect[0] * ms, to: t + rl.perfect[1] * ms, lock: !!rl.lockCasts, jammed: false, spec: rl, slot };
    const dx = aimX - c.x, dy = aimY - c.y, d = Math.hypot(dx, dy) || 1;
    const goal = this.world.clampToMap(c.x - (dx / d) * rl.step, c.y - (dy / d) * rl.step); // step back, stopped by walls
    let end = this.nav.clipMove(c.x, c.y, goal.x, goal.y, CHAMP_RADIUS);
    const co = this._clipObjs(c.x, c.y, end.x, end.y, CHAMP_RADIUS); if (co.hit) end = co;
    c.x = end.x; c.y = end.y; c._nav = null;
    fx({ k: 'reload', sid: c.id, ms, from: Math.round(rl.perfect[0] * ms), to: Math.round(rl.perfect[1] * ms) });
  }
  /** Second press while reloading: inside the gold window = instant reload + bonus, outside = jam (+jamMs once). */
  _reloadPress(c) {
    const r = c._reload, t = this.t;
    if (!r || r.jammed) return;
    if (t >= r.from && t <= r.to) {
      c._res.ammo = CHAMPIONS[c.champ].kit?.res?.max ?? 6;
      const pb = r.spec.perfectBonus;
      if (pb?.buff) this._setBuff(c, r.slot, pb.buff, pb.ms);
      this._reloadEnd(c, true);
    } else { r.jammed = true; r.until += r.spec.jamMs; }
  }
  _reloadEnd(c, perfect) {
    const r = c._reload; if (!r) return;
    c._reload = null;
    this.emit('fx', { k: 'reloadEnd', sid: c.id, perfect: !!perfect, jam: !!r.jammed });
  }

  // ── tether / link ──
  _tetherEnd(c) {
    const th = c._tether; if (!th) return;
    c._tether = null;
    this.emit('fx', { k: 'tetherEnd', tid: th.tid });
  }
  _linkEnd(lk) {
    if (!lk || lk.ended) return;
    lk.ended = true;
    for (const id of [lk.a, lk.b]) { const e = this.state.champions.get(id); if (e && e._link === lk) e._link = null; }
    const ow = this.state.champions.get(lk.owner); if (ow && ow._linkOwn === lk) ow._linkOwn = null;
    this.emit('fx', { k: 'linkEnd', lid: lk.lid });
  }
  /** Ally champion for targets:'ally' skills: `id` if valid, else the ally nearest the aim within range (null = none). */
  _allyFor(c, sk, m, allowSelf) {
    const rng = sk.range || 600, st = this.state;
    const ok = (a, slack) => !!a && !a.dead && a.team === c.team && (allowSelf || a.id !== c.id) && dist(a, c) <= rng + slack;
    const byId = m.id ? st.champions.get(m.id) : null;
    if (ok(byId, 40)) return byId;
    const ax = Number.isFinite(m.x) ? m.x : c.x, ay = Number.isFinite(m.y) ? m.y : c.y;
    let best = null, bd = Infinity;
    st.champions.forEach((a) => { if (!ok(a, 0)) return; const d = Math.hypot(a.x - ax, a.y - ay); if (d < bd) { bd = d; best = a; } });
    return best;
  }
  /** Hira link: a = the ally (the caster if none), b = nearest OTHER living allied champion to a within pairRange. */
  _linkPair(c, sk, m) {
    const a = this._allyFor(c, sk, m, true) || c;
    let b = null, bd = sk.link.pairRange;
    this.state.champions.forEach((o) => { if (o.id === a.id || o.dead || o.team !== c.team) return; const d = dist(a, o); if (d <= bd) { bd = d; b = o; } });
    return b ? { a, b } : null;
  }

  // ── shadow (Zero) ──
  _shadowSet(c, x, y, ms) {
    c._shadow = { x, y, until: this.t + ms };
    this.emit('fx', { k: 'shadow', sid: c.id, x: Math.round(x), y: Math.round(y), ms });
  }
  _shadowEnd(c) {
    c._shadow = null;
    this.emit('fx', { k: 'shadowEnd', sid: c.id });
  }

  // ── Rush delivery ──
  _deliverTarget(c, sk, m) {
    const a = this._allyFor(c, sk, m, false);
    if (a) return { ally: a, id: a.id, x: a.x, y: a.y };
    if (!sk.toStruct) return null;
    const ax = Number.isFinite(m.x) ? m.x : c.x, ay = Number.isFinite(m.y) ? m.y : c.y;
    let best = null, bd = (sk.range || 700) + 40;
    this.state.structures.forEach((s) => { if (s.kind !== 'tower' || !s.alive || s.team !== c.team) return; const d = Math.hypot(s.x - ax, s.y - ay); if (d <= bd) { bd = d; best = s; } });
    return best ? { tower: best, id: best.id, x: best.x, y: best.y } : null;
  }
  _deliver(ctx) {
    const { c, m, t, slot, key, amt, fx } = ctx, sk = ctx.getSk(), dp = sk.deliver, tg = this._deliverTarget(c, sk, m);
    const refund = () => { c[key] = 0; c.mana = Math.min(c.maxMana, c.mana + sk.mana); };
    if (!tg || !c._pkg) return refund();
    const x0 = c.x, y0 = c.y, rad = tg.ally ? CHAMP_RADIUS * 2 : STRUCTURE_RADIUS.tower + CHAMP_RADIUS;
    const d = dist(c, tg) || 1, reach = Math.min(sk.range, Math.max(0, d - rad));
    let end = this.nav.clipMove(x0, y0, x0 + ((tg.x - x0) / d) * reach, y0 + ((tg.y - y0) / d) * reach, CHAMP_RADIUS);
    const co = this._clipObjs(x0, y0, end.x, end.y, CHAMP_RADIUS); if (co.hit) end = co;
    if (dist(end, tg) > rad + 140) return refund(); // walls stopped the rush too far from the target
    c.x = end.x; c.y = end.y; c._order = null; c._nav = null;
    const tip = this._pkgTip(c), mul = c._tipMulUntil > t ? (CHAMPIONS[c.champ].skills.r?.tipMul?.mul || 1) : 1;
    const eff = Math.min(1, tip * mul), s = 0.4 + 0.6 * eff;
    fx({ k: 'dash', sid: c.id, slot, x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(c.x), y1: Math.round(c.y), color: sk.color });
    if (tg.ally) {
      const a = tg.ally;
      if (dp.shield) this._grantShield(a, Math.round(amt(dp.shield) * s), t + dp.buffMs, c, 'add');
      if (dp.buff) this._setExt(a, `deliver_${c.id}`, dp.buff, dp.buffMs);
    } else tg.tower.hp = Math.min(tg.tower.maxHp, tg.tower.hp + dp.structHealPct * tg.tower.maxHp * s);
    const gold = Math.round(dp.goldBase + dp.goldPerTip * eff);
    c.gold += gold;
    if (c.id === this.localId) this.emit('gold', { n: gold, x: Math.round(c.x), y: Math.round(c.y), id: c.id, src: 'champ' });
    const msg = { k: 'deliver', sid: c.id, id: tg.id, x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(c.x), y1: Math.round(c.y), tip: Math.round(Math.min(1, tip) * 100) };
    if (!tg.ally) msg.struct = true;
    fx(msg);
    this._pkgEnd(c);
  }

  // ── Brew serve ──
  _serve(ctx, dispatch) {
    const { c, fx, towardRange } = ctx, sk = ctx.getSk(), sv = sk.serve, mix = c._mix || [], size = mix.length;
    const cnt = { S: 0, M: 0, G: 0 };
    for (const l of mix) cnt[l]++;
    let outcome = 'plain';
    if (size) {
      const mx = Math.max(cnt.S, cnt.M, cnt.G), tops = ['S', 'M', 'G'].filter((l) => cnt[l] === mx);
      outcome = tops.length === 1 ? { S: 'shot', M: 'milk', G: 'syrup' }[tops[0]] : 'mocha';
    }
    const o = sv.outcomes[outcome], mul = sv.sizeMul[Math.max(0, size - 1)] ?? 1;
    const spec = { ...o, mana: sk.mana, cd: sk.cd, icon: sk.icon, dmg: scaleAmt(o.dmg, mul), heal: scaleAmt(o.heal, mul), shield: scaleAmt(o.shield, mul) };
    for (const k of ['dmg', 'heal', 'shield']) if (!spec[k]) delete spec[k];
    const p = o.type === 'allies' ? { x: c.x, y: c.y } : towardRange(o.range || sv.range);
    c._mix = [];
    fx({ k: 'serve', sid: c.id, mix: mix.join(''), outcome, x: Math.round(p.x), y: Math.round(p.y), r: o.radius, color: o.color, fx: o.fx });
    ctx.setSk(spec);
    dispatch(); // the outcome runs through the normal circle / zone / allies branch
  }

  // ── Lint resolve ──
  _resolve(ctx) {
    const { c } = ctx, sk = ctx.getSk(), rp = sk.resolve;
    // Array order strictly preserves placement order: P1 -> P2 -> P3 -> P4 -> P5.
    const pins = this._objs.filter((x) => x.owner === c.id && x.kind === 'pin' && x.group === rp.group);
    if (!pins.length) return;
    for (let i = 0; i < pins.length; i++) {
      const o = pins[i];
      this.emit('fx', { k: 'pinBoom', oid: o.oid, sid: c.id, slot: 'r', x: Math.round(o.x), y: Math.round(o.y), r: Math.round(o.r * rp.radiusMul), idx: i, total: pins.length });
      this._pinTrigger(o, { radiusMul: rp.radiusMul, dmgMul: rp.dmgMul, detonate: rp.detonate });
      this._objRemove(o, true);
    }
    // Sequential electric chain along consecutive pin pairs in placement order: (1->2), (2->3), (3->4), (4->5).
    if (pins.length >= 2 && rp.chainWidth > 0) {
      const qSk = CHAMPIONS[c.champ]?.skills?.q;
      const halfW = rp.chainWidth * 0.5;
      const arcSk = {
        dmg: qSk?.dmg || { base: 55, perLevel: 12, ap: 0.45 },
        color: sk.color,
        ...(rp.chainSlow ? { slow: rp.chainSlow } : {}),
        ...(qSk?.mark ? { mark: qSk.mark } : {}),
      };
      for (let i = 0; i < pins.length - 1; i++) {
        const a = pins[i], b = pins[i + 1];
        this.emit('fx', {
          k: 'zap', sid: c.id, slot: 'r', style: 'resolveChain',
          x0: Math.round(a.x), y0: Math.round(a.y), x1: Math.round(b.x), y1: Math.round(b.y),
          w: rp.chainWidth, idx: i, total: pins.length - 1, color: sk.color,
        });
        for (const e of this._foesOf(c.team, (f) => distToSeg(f.x, f.y, a.x, a.y, b.x, b.y) <= halfW + this._radius(f) * 0.5)) {
          this._objHit(c, arcSk, e, rp.chainDmgMul || 0.8, rp.detonate || null);
        }
      }
    }
  }

  // ── Volt turret commands ──
  _objcmd(ctx) {
    const { c, t, slot, key, fx } = ctx, sk = ctx.getSk(), oc = sk.objcmd;
    const tur = this._objs.filter((o) => o.owner === c.id && o.kind === 'turret');
    if (!tur.length) { c[key] = 0; c.mana = Math.min(c.maxMana, c.mana + sk.mana); return; }
    for (const o of tur) {
      if (oc.cmd === 'overclock') {
        o.ocUntil = t + oc.ms; o.atkMul = oc.atkMul; o.heatMul = oc.heatMul;
        fx({ k: 'circle', sid: c.id, slot, x: Math.round(o.x), y: Math.round(o.y), r: 90, delay: 0, color: sk.color });
      } else if (oc.cmd === 'vent') {
        o.heat = 0; this._turretHeatFx(o);
        fx({ k: 'circle', sid: c.id, slot, x: Math.round(o.x), y: Math.round(o.y), r: oc.radius, delay: 0, color: sk.color, ...(oc.inner ? { inner: oc.inner } : {}) });
        for (const e of this._foesOf(o.team, (e) => dist(e, o) <= oc.radius + this._radius(e) && dist(e, o) >= (oc.inner || 0))) { // donut: the centre is safe
          if (e.champ) { e.slowUntil = Math.max(e.slowUntil || 0, t + oc.slow.ms); e.slowPct = Math.max(e.slowPct || 0, Math.round(oc.slow.pct * 100)); }
        }
      } else if (oc.cmd === 'detonate') this._turretExplode(o, 1 + o.heat * (oc.heatMulPerPct || 0), slot);
    }
    if (sk.buff) this._setBuff(c, slot, sk.buff, sk.duration || 3000);
    fx({ k: 'buff', sid: c.id, slot, color: sk.color });
  }

  // ── Pager / Pixel rewind ──
  _rewind(ctx) {
    const { c, t, slot, fx } = ctx, sk = ctx.getSk(), rw = sk.rewind, targets = [c];
    if (rw.allies) this.state.champions.forEach((a) => { if (a !== c && !a.dead && a.team === c.team && dist(a, c) <= rw.radius) targets.push(a); });
    const list = [];
    for (const e of targets) {
      const hist = e._hist || [];
      if (!hist.length) continue;
      let s = hist[0];
      for (const smp of hist) if (smp.t <= t - rw.lookbackMs) s = smp; // newest sample at least lookbackMs old, else the oldest
      const x0 = e.x, y0 = e.y;
      if (rw.cleanse) this._cleanse(e); // v6.1: also charm / fear / taunt / disarm / blind (airborne + suppress never)
      if (rw.pos) { this._suppressBroken(e, 'teleport'); const p = this.nav.nearestFree(s.x, s.y, CHAMP_RADIUS); e.x = p.x; e.y = p.y; e._order = null; e._nav = null; this._cancelRecall(e); this._placePet(e); }
      if (rw.hp) e.hp = Math.min(e.maxHp, Math.max(e.hp, s.hp));
      list.push({ id: e.id, x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(e.x), y1: Math.round(e.y) });
    }
    fx({ k: 'rewind', sid: c.id, slot, r: rw.radius, list: list.slice(0, 6), color: sk.color });
  }

  // ── Tester drone / Clip ring light (wall-clamped parity with Rewind.js) ──
  _summon(ctx) {
    const { c, t, towardRange } = ctx, sk = ctx.getSk(), sm = sk.summon;
    if (c._droneId) { const old = this.state.units.get(c._droneId); if (old) { old.alive = false; this.state.units.delete(old.id); } }
    const start = this.nav.nearestFree(c.x, c.y, 18);
    const rawTgt = towardRange(sk.range);
    const clipped = this.nav.clipMove(start.x, start.y, rawTgt.x, rawTgt.y, 18);
    const tgt = this.nav.nearestFree(clipped.x, clipped.y, 18);
    const id = this._addUnit({ x: start.x, y: start.y, team: c.team, kind: 'pet', hp: 1, owner: c.id, spec: { ...CHAMPIONS[c.champ].pet } });
    const u = this.state.units.get(id);
    const pushed = this.nav.pushOut(u.x, u.y, u.radius || 16);
    u.x = pushed.x; u.y = pushed.y;
    u._drone = { tx: tgt.x, ty: tgt.y, speed: sm.speed, until: t + sm.ms, vision: sm.vision, mark: sm.mark, aura: sm.aura, markAt: 0 };
    c._droneId = id;
    if (sm.aura) this.emit('fx', { k: 'summon', sid: c.id, id, kind: sm.kind, x: Math.round(tgt.x), y: Math.round(tgt.y), ms: sm.ms, r: sm.aura.radius, color: sk.color }); // Clip ring light
  }
  _droneTick(u, dt) {
    const d = u._drone, t = this.t, ow = this.state.champions.get(u.owner);
    if (t >= d.until) { u.alive = false; this.state.units.delete(u.id); if (ow && ow._droneId === u.id) ow._droneId = null; return; }
    const dx = d.tx - u.x, dy = d.ty - u.y, distTo = Math.hypot(dx, dy);
    const dr = u.radius || 16;
    if (distTo > 1) {
      const st = Math.min(distTo, d.speed * dt);
      const m = this.nav.clipMove(u.x, u.y, u.x + (dx / distTo) * st, u.y + (dy / distTo) * st, dr);
      u.x = m.x; u.y = m.y;
      if (m.hit) { d.tx = u.x; d.ty = u.y; }
    }
    const pushed = this.nav.pushOut(u.x, u.y, dr);
    u.x = pushed.x; u.y = pushed.y;
    if (t >= d.markAt && d.aura) { // Clip ring light: allies attack faster, enemy champions are marked
      d.markAt = t + 500;
      for (const e of this.state.champions.values()) {
        if (e.dead || dist(e, u) > d.aura.radius) continue;
        if (e.team === u.team) this._setExt(e, 'light', { as: d.aura.allyAs }, 700);
        else if (d.aura.mark) (e._marks ||= {})[d.aura.mark.tag] = { n: 1, until: t + (d.aura.mark.ms || 1000) };
      }
    }
    if (t >= d.markAt && d.mark) {
      d.markAt = t + 500;
      for (const e of this.state.champions.values()) {
        if (e.dead || e.team === u.team || dist(e, u) > d.vision) continue;
        (e._marks ||= {})[d.mark.tag] = { n: 1, until: t + d.mark.ms };
      }
    }
  }

  // ───────────────────────── placed objects (walls, portals, barricades, turrets, beacons, pins) ─────────────────────────
  /** Enemies (of `team`) that placed objects and skills may hit: champions + non-pet / non-obj / non-ward units. */
  _foesOf(team, pred) {
    const out = [];
    this.state.champions.forEach((e) => { if (!e.dead && e.team !== team && this._isTargetable(e) && pred(e)) out.push(e); });
    this.state.units.forEach((e) => { if (e.alive && e.team !== team && e.kind !== 'pet' && e.kind !== 'obj' && e.kind !== 'ward' && pred(e)) out.push(e); });
    return out;
  }
  /** Register an object (caps: maxActive per champion per slot / group, MAX_OBJECTS_PER_TEAM per team, oldest dropped first). */
  _objAdd(c, rec, maxActive) {
    rec.oid = rec.oid || `ob_${++this._uid}`; rec.owner = c.id; rec.team = c.team; rec.born = this.t;
    const mine = this._objs.filter((o) => o.owner === c.id && !o.isB && (rec.group ? o.group === rec.group : (o.slot === rec.slot && o.kind === rec.kind)));
    while (mine.length >= (maxActive || 1)) this._objRemove(mine.shift(), false);
    const team = this._objs.filter((o) => o.team === c.team && !o.isB);
    while (team.length >= K.MAX_OBJECTS_PER_TEAM) this._objRemove(team.shift(), false);
    this._objs.push(rec);
    return rec;
  }
  _objRemove(rec, boom) {
    const i = this._objs.indexOf(rec);
    if (i < 0) return;
    this._objs.splice(i, 1);
    this.emit('fx', boom ? { k: 'objEnd', oid: rec.oid, boom: true } : { k: 'objEnd', oid: rec.oid });
    if (rec.unit) {
      const u = this.state.units.get(rec.oid);
      if (u) { u.alive = false; u.hp = 0; const id = u.id; this._timers.push([this.t + 600, () => this.state.units.delete(id)]); }
    }
    if (rec.other) { const o2 = rec.other; rec.other = null; o2.other = null; this._objRemove(o2, false); }
  }
  _objDie(u, boom) {
    const rec = this._objs.find((o) => o.oid === u.id);
    if (rec) this._objRemove(rec, boom);
    else { u.alive = false; u.hp = 0; }
  }
  _objClearOwner(id) { for (const o of [...this._objs]) if (o.owner === id) this._objRemove(o, false); }
  _objClearAll() { for (const o of [...this._objs]) this._objRemove(o, false); }

  /** An obj unit (barricade / turret): a TeamUnit kind 'obj' with HP; campId = the object kind. */
  _objUnit(c, rec, hp, p) {
    rec.unit = true;
    this._objAdd(c, rec, rec.maxActive);
    this.state.units.set(rec.oid, {
      id: rec.oid, x: p.x, y: p.y, team: c.team, kind: 'obj', hp, maxHp: hp, alive: true, hit_seq: 0, campId: rec.kind, owner: c.id,
      _spec: null, _path: null, _wp: 1, _atkAt: 0, _home: null, _aggro: '', _tgt: '',
    });
    rec.x = p.x; rec.y = p.y;
  }

  _place(ctx) {
    const { c, m, t, slot, fx, amt, aimX, aimY, towardRange } = ctx, sk = ctx.getSk(), ob = sk.obj;
    const base = { slot, group: ob.group, color: sk.color, sk, ob, kind: ob.kind, until: t + (ob.ms || 10000) };
    const mapClamp = (x, y) => this.world.clampToMap(x, y);
    const send = (rec, extra) => fx({ k: 'obj', oid: rec.oid, kind: rec.kind, sid: c.id, team: c.team, x: Math.round(rec.x), y: Math.round(rec.y), ...extra, color: sk.color });
    switch (ob.kind) {
      case 'wall': case 'guide': { // guide (Wire W): the same segment; the tick slows enemies and hastes allies
        const d = Math.hypot(aimX - c.x, aimY - c.y) || 1, ra = Math.min(d, sk.range);
        let A = mapClamp(c.x + ((aimX - c.x) / d) * ra, c.y + ((aimY - c.y) / d) * ra), B = null;
        if (Number.isFinite(m.x2) && Number.isFinite(m.y2)) {
          const bx = m.x2 - A.x, by = m.y2 - A.y, bd = Math.hypot(bx, by);
          if (bd >= K.DRAG_MIN_PX) { const k = Math.min(bd, ob.len) / bd; B = mapClamp(A.x + bx * k, A.y + by * k); }
        }
        if (!B) { // tap: centered on A, perpendicular to caster-to-A, shorter default length
          const ux = (A.x - c.x) / (Math.hypot(A.x - c.x, A.y - c.y) || 1), uy = (A.y - c.y) / (Math.hypot(A.x - c.x, A.y - c.y) || 1);
          const half = (ob.len * K.DRAG_DEFAULT_FRAC) / 2, a0 = A;
          A = mapClamp(a0.x + uy * half, a0.y - ux * half); B = mapClamp(a0.x - uy * half, a0.y + ux * half);
        }
        const rec = this._objAdd(c, { ...base, x: A.x, y: A.y, x2: B.x, y2: B.y, thick: ob.thick, rehitMs: ob.rehitMs || 700, hits: {} }, ob.maxActive);
        send(rec, { x2: Math.round(B.x), y2: Math.round(B.y), thick: ob.thick, ms: ob.ms });
        break;
      }
      case 'barrier': { // v6.1: centred on the aim (clamped to range), perpendicular to the cast direction; dmg + CC hit overlapping enemies once
        const a = this._aimAngle(c, ctx), ux = Math.cos(a), uy = Math.sin(a), d = Math.min(Math.hypot(aimX - c.x, aimY - c.y), sk.range);
        const c0 = mapClamp(c.x + ux * d, c.y + uy * d), ctr = this.nav.nearestFree(c0.x, c0.y, ob.thick / 2), half = ob.len / 2;
        const A = mapClamp(ctr.x - uy * half, ctr.y + ux * half), B = mapClamp(ctr.x + uy * half, ctr.y - ux * half); // ponytail: orient 'drag' has no user in the data; perp for both
        const rec = this._objAdd(c, { ...base, x: A.x, y: A.y, x2: B.x, y2: B.y, thick: ob.thick }, ob.maxActive || 1);
        send(rec, { x2: Math.round(B.x), y2: Math.round(B.y), thick: ob.thick, ms: ob.ms });
        const overlap = this._foesOf(c.team, (e) => distToSeg(e.x, e.y, rec.x, rec.y, rec.x2, rec.y2) <= ob.thick / 2 + this._radius(e)); // before the push-out
        this._barrierPush(rec);
        for (const e of overlap) this._objHit(c, sk, e);
        break;
      }
      case 'portal': {
        const tr = sk.range ? towardRange(sk.range) : { x: c.x, y: c.y }, p = this.nav.nearestFree(tr.x, tr.y, ob.r);
        const rec = this._objAdd(c, { ...base, x: p.x, y: p.y, r: ob.r, until: t + (sk.recast?.ms || 6000), gapMs: ob.gapMs, filter: c._stance === 'allies' || ob.alliesOnly ? 'allies' : 'open', other: null }, 1);
        c._portalA = rec;
        send(rec, { r: ob.r, ms: (sk.recast?.ms || 6000) + ob.ms, filter: rec.filter }); // A lives until B is placed (then both live obj.ms)
        break;
      }
      case 'barricade': case 'turret': {
        const tr = sk.range ? towardRange(sk.range) : { x: c.x, y: c.y }, p = this.nav.nearestFree(tr.x, tr.y, ob.r);
        const hp = Math.max(1, Math.round(amt(ob.hp)));
        const rec = { ...base, r: ob.r, maxActive: ob.maxActive, heat: 0, lastShot: 0, atkAt: 0, ocUntil: 0, hidden: 0, dmg: ob.dmg ? amt(ob.dmg) : 0, heatTenths: 0 };
        this._objUnit(c, rec, hp, p);
        break;
      }
      case 'ticket': this.b3.ticketPlace(ctx); break;
      case 'beacon': {
        const bp = sk.range > 0 ? towardRange(sk.range) : { x: c.x, y: c.y }; // Roadmap Milestone is thrown; Ops / Indie drop it at the caster
        const rec = this._objAdd(c, { ...base, x: bp.x, y: bp.y, r: ob.r, allyRecallMs: ob.allyRecallMs, hp0: ob.saveHp ? c.hp : 0 }, ob.maxActive || 1);
        send(rec, { r: ob.r, ms: ob.ms });
        break;
      }
      case 'pin': {
        const tr = towardRange(sk.range);
        const rec = this._objAdd(c, { ...base, x: tr.x, y: tr.y, r: ob.r, pinKind: ob.pin, trigger: ob.trigger, armedAt: t + (ob.armMs || 0), hideAfterMs: ob.hideAfterMs || 0, champOnly: !!ob.champOnly }, ob.maxActive || 5);
        const extra = { r: ob.r, ms: ob.ms, pin: ob.pin, hidden: ob.hideAfterMs || 0, hiddenAfterMs: ob.hideAfterMs || 0 };
        send(rec, extra);
        break;
      }
      case 'firewall': B1.placeFirewall(this, ctx, base, send); break;
      default: break;
    }
  }
  /** Lex R `exhibits` (mirrors server Objects.exhibits): each enemy inside takes a burst that grows with its Bleed from Lex, plus Bleed. */
  _exhibits(ctx) {
    const { c, amt, fx } = ctx, sk = ctx.getSk(), ex = sk.exhibits, base = amt(ex.dmg);
    for (const o of this._objs.filter((x) => x.owner === c.id && x.kind === 'pin' && x.group === ex.group)) {
      const r = o.r * (ex.radiusMul || 1);
      fx({ k: 'pinBoom', oid: o.oid, r: Math.round(r) });
      for (const e of this._foesOf(o.team, (f) => dist(f, o) <= r + this._radius(f))) {
        const n = B1.bleedStacks(this, e, c.id);
        this._damage(e, base * (1 + (ex.perStack || 0) * n), c, false, false, 'physical', { slot: ctx.slot || 'r', kind: 'skill', label: sk?.name || '' });
        if (ex.bleed && this._alive(e)) B1.bleedApply(this, c, e, ex.bleed.stacks);
        fx({ k: 'hit', id: e.id, color: sk.color });
      }
      this._objRemove(o, true);
    }
  }
  _b3Arena(ctx) { this.b3.arena(ctx); }
  _b3Grapple(ctx) { this.b3.grapple(ctx); }
  _b3Attach(ctx) { this.b3.attach(ctx); }
  /** Stack E second press: portal B within obj.range2 of the caster. */
  _portalB(c, sk, slot, rc, m) {
    const A = c._portalA, ob = sk.obj, t = this.t;
    if (!A || !this._objs.includes(A) || A.other) return;
    const ax = Number.isFinite(m.x) ? m.x : c.x, ay = Number.isFinite(m.y) ? m.y : c.y;
    const d = Math.hypot(ax - c.x, ay - c.y) || 1, r2 = Math.min(d, ob.range2);
    const tr = this.world.clampToMap(c.x + ((ax - c.x) / d) * r2, c.y + ((ay - c.y) / d) * r2), p = this.nav.nearestFree(tr.x, tr.y, ob.r);
    const B = { ...A, oid: null, x: p.x, y: p.y, isB: true, other: A, until: t + ob.ms };
    B.oid = `ob_${++this._uid}`; B.born = t;
    this._objs.push(B);
    A.other = B; A.until = t + ob.ms;
    c.action = slot; c.action_seq++;
    this.emit('fx', { k: 'obj', oid: B.oid, kind: 'portal', sid: c.id, team: c.team, x: Math.round(p.x), y: Math.round(p.y), r: ob.r, ms: ob.ms, pair: A.oid, filter: A.filter, color: sk.color });
  }
  /** Ops E second press: teleport to the own beacon and consume it. */
  _toBeacon(c, slot, rc, kind = 'beacon') {
    const b = this._objs.find((o) => o.kind === kind && o.owner === c.id);
    if (!b) return false;
    const x0 = c.x, y0 = c.y, p = this.nav.nearestFree(b.x, b.y, CHAMP_RADIUS);
    if (b.hp0 > 0) c.hp = Math.min(c.maxHp, Math.max(c.hp, b.hp0)); // Indie Save Point: back to the stored HP
    c.x = p.x; c.y = p.y; c._order = null; c._nav = null; this._placePet(c);
    this.emit('fx', { k: 'blink', sid: c.id, slot, x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(c.x), y1: Math.round(c.y) });
    this._objRemove(b, false);
    c.action = slot; c.action_seq++;
    return true;
  }

  /** Damage + marks + CC of a placed object's stored spec on `e` (wall crossing, pin trigger, resolve). */
  _objHit(c, sk, e, mul = 1, det = null, slot = '') {
    if (!this._alive(e)) return;
    const t = this.t, amt = (a) => R.scaledAmount(a, c.level, c.ad, c.ap, c.maxHp);
    if (e.champ && (e._spellShieldUntil || 0) > t) { e._spellShieldUntil = 0; this.emit('fx', { k: 'hit', id: e.id, color: 0xffffff }); this._ccApplyAll(c, sk, e, true); return; }
    const base = sk.dmg ? amt(sk.dmg) * mul : 0, d = det || sk.detonate;
    const hitMeta = { slot: slot || sk._slot || 'e', kind: 'skill', label: sk?.name || '' };
    if (sk.dmg) this._damage(e, base, c, false, false, skillDamageType(sk), hitMeta);
    if (!this._alive(e)) return;
    if (d && e._marks?.[d.tag]) {
      const mk = e._marks[d.tag]; delete e._marks[d.tag];
      if (mk.until > t && mk.n > 0) this._damage(e, base * (d.pctPerStack || 0.2) * mk.n, c, false, true, 'true', hitMeta);
    }
    if (!this._alive(e)) return;
    const markable = e.champ || e.kind === 'dummy';
    if (sk.mark && markable) {
      e._marks = e._marks || {};
      const cur = e._marks[sk.mark.tag], n0 = cur && cur.until > t ? cur.n : 0;
      e._marks[sk.mark.tag] = { n: Math.min(sk.mark.max || 1, n0 + 1), until: t + (sk.mark.ms || 5000) };
    }
    if (sk.bleed && this._alive(e)) B1.bleedApply(this, c, e, sk.bleed.stacks); // Lex Exhibit A
    if (sk.slow) { e.slowUntil = Math.max(e.slowUntil || 0, t + sk.slow.ms); e.slowPct = Math.max(e.slowPct || 0, Math.round(sk.slow.pct * 100)); this._recordCcStat(c, e, sk.slow.ms, 'slow'); }
    if (sk.root) { const ms = e.champ ? R.applyHardCcDuration(e, sk.root.ms, t) : sk.root.ms; if (ms > 0) { e.rootedUntil = Math.max(e.rootedUntil || 0, t + ms); this._recordCcStat(c, e, ms, 'root'); } }
    if (sk.stun) { const ms = e.champ ? R.applyHardCcDuration(e, sk.stun.ms, t) : sk.stun.ms; if (ms > 0) { e.stunnedUntil = Math.max(e.stunnedUntil || 0, t + ms); this._recordCcStat(c, e, ms, 'stun'); } }
    if (this._alive(e)) this._ccApplyAll(c, sk, e); // v6.1: disarm (Lint W pin), airborne / charm ... from placed objects
    this.emit('fx', { k: 'hit', id: e.id, color: sk.color });
  }

  /** v6.1 barrier: a solid segment for every champion / minion / monster; overlapping units are pushed out along the normal. */
  _barrierPush(o) {
    const half = o.thick / 2, sx = o.x2 - o.x, sy = o.y2 - o.y, l2 = sx * sx + sy * sy || 1, st = this.state;
    const push = (e, navR) => {
      const px = e.x - o.x, py = e.y - o.y, k = clamp01((px * sx + py * sy) / l2), qx = o.x + sx * k, qy = o.y + sy * k;
      let nx = e.x - qx, ny = e.y - qy, dd = Math.hypot(nx, ny);
      const minD = half + navR;
      if (dd >= minD) return;
      if (dd < 0.5) { const sl = Math.sqrt(l2); nx = -sy / sl; ny = sx / sl; dd = 1; } // exactly on the line: pick a side
      const q = this.nav.pushOut(qx + (nx / dd) * (minD + 1), qy + (ny / dd) * (minD + 1), navR);
      e.x = q.x; e.y = q.y; if (e._nav) e._nav = null;
    };
    st.champions.forEach((e) => { if (!e.dead) push(e, CHAMP_RADIUS); });
    st.units.forEach((e) => { if (e.alive && e.kind !== 'obj' && e.kind !== 'pet' && e.kind !== 'ward' && e.kind !== 'dummy' && !R.EPICS[e.kind]) push(e, MINION_RADIUS); });
  }

  _pinTrigger(o, opt = {}) {
    const owner = this.state.champions.get(o.owner);
    if (!owner) return;
    const sk = o.sk, r = o.r * (opt.radiusMul || 1);
    if (o.trigger === 'ally') {
      const who = opt.who ? [opt.who] : [...this.state.champions.values()].filter((a) => !a.dead && a.team === o.team && dist(a, o) <= r);
      for (const a of who) {
        if (sk.heal) this._healChamp(a, R.scaledAmount(sk.heal, owner.level, owner.ad, owner.ap, owner.maxHp) * (opt.dmgMul || 1), owner, true);
        if (sk.buff) this._setExt(a, `pin_${o.oid}`, sk.buff, sk.duration || 1800);
        this.emit('fx', { k: 'heal', sid: owner.id, slot: o.slot, x: Math.round(a.x), y: Math.round(a.y), r: 90, color: sk.color });
      }
      return;
    }
    this.emit('fx', { k: 'circle', sid: owner.id, slot: o.slot, x: Math.round(o.x), y: Math.round(o.y), r: Math.round(r), delay: 0, color: sk.color });
    for (const e of this._foesOf(o.team, (e) => dist(e, o) <= r + this._radius(e))) this._objHit(owner, sk, e, opt.dmgMul || 1, opt.detonate || null, o.slot);
  }

  _turretHeatFx(o) {
    const h = Math.max(0, Math.min(10, Math.round(o.heat / 10)));
    if (h !== o.heatTenths) { o.heatTenths = h; this.emit('fx', { k: 'objHeat', oid: o.oid, h }); }
  }
  _turretExplode(o, mul, commandSlot) {
    const owner = this.state.champions.get(o.owner), ex = o.ob.heat.explode;
    this.emit('fx', { k: 'circle', sid: o.owner, slot: o.slot, x: Math.round(o.x), y: Math.round(o.y), r: ex.radius, delay: 0, color: 0xff9800,
      ...(commandSlot ? { oid: o.oid, turretCommand: commandSlot, turretHeat: o.heat } : {}) });
    if (owner) {
      const dmg = R.scaledAmount(ex.dmg, owner.level, owner.ad, owner.ap, owner.maxHp) * mul;
      for (const e of this._foesOf(o.team, (e) => dist(e, o) <= ex.radius + this._radius(e))) {
        this._damage(e, dmg, owner, false, false, 'magic', { slot: o.slot || 'w', kind: 'skill', label: o.sk?.name || '' });
        if (ex.stun && e.champ && this._alive(e)) { const ms = R.applyHardCcDuration(e, ex.stun.ms, this.t); if (ms > 0) { e.stunnedUntil = Math.max(e.stunnedUntil || 0, this.t + ms); this._recordCcStat(owner, e, ms, 'stun'); } }
      }
    }
    this._objRemove(o, true);
  }

  /** v6.1 `self{ shield?, heal?, buff?, spellShieldMs?, duration? }` on circle / zone / cone / line / arc (same path as type 'self'). */
  _applySelf(ctx, sp) {
    const { c, t, slot, amt, fx } = ctx;
    if (sp.heal) this._healChamp(c, amt(sp.heal), c, false);
    if (sp.shield) this._grantShield(c, Math.round(amt(sp.shield)), t + (sp.duration || 3000), c, 'set');
    if (sp.buff) this._setBuff(c, slot, sp.buff, sp.duration || 3000);
    if (sp.spellShieldMs > 0) c._spellShieldUntil = Math.max(c._spellShieldUntil || 0, t + sp.spellShieldMs);
    fx({ k: 'buff', sid: c.id, slot, color: ctx.getSk().color });
  }

  /**
   * v6.1 phase dash path: samples every PHASE_STEP_PX; a contiguous blocked run is crossed when it is <= maxWall long and the
   * landing cell is free (nearestFree within PHASE_LAND_SEARCH_PX); otherwise the dash stops at the last free point before the
   * first run that is too thick. Returns { x, y, crossed, free[] } (free = the free samples, used for hitRadius).
   */
  _phasePath(x0, y0, x1, y1, maxWall) {
    const step = CCT.PHASE_STEP_PX, r = CHAMP_RADIUS, len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / step)), gap = len / n;
    const free = []; let last = { x: x0, y: y0 }, run = -1, crossed = false;
    for (let i = 1; i <= n; i++) {
      const k = i / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
      if (this.nav.isBlocked(x, y, r)) { if (run < 0) run = i; continue; }
      if (run >= 0) {
        if ((i - run) * gap > maxWall) return { x: last.x, y: last.y, crossed, free };
        crossed = true; run = -1;
      }
      free.push({ x, y }); last = { x, y };
    }
    if (run >= 0) { // the target point is inside terrain: cross to the far side if the wall is thin enough
      const q = this.nav.blinkLanding(x0, y0, x1, y1, r, maxWall);
      if ((n - run + 1) * gap <= maxWall && !this.nav.isBlocked(q.x, q.y, r) && Math.hypot(q.x - x1, q.y - y1) <= maxWall) {
        return { x: q.x, y: q.y, crossed: true, free };
      }
      return { x: last.x, y: last.y, crossed, free };
    }
    return { x: x1, y: y1, crossed, free };
  }

  // ── v6.1 delivery shapes (cone / line / arc): aim is locked at cast, `area` fx carries the telegraph ──
  _aimAngle(c, ctx) {
    const dx = ctx.aimX - c.x, dy = ctx.aimY - c.y;
    return Math.hypot(dx, dy) > 1 ? Math.atan2(dy, dx) : Math.atan2(c._mvy || 0, c._mvx || (c.team === 'blue' ? 1 : -1));
  }
  _areaFx(ctx, shape, a, extra) {
    const { c, slot } = ctx, sk = ctx.getSk(), m = { k: 'area', shape, sid: c.id, slot, x: Math.round(c.x), y: Math.round(c.y), a: +a.toFixed(4), len: sk.range, ...extra, delay: sk.delay || 0, color: sk.color };
    if (sk.fx) m.fx = sk.fx;
    ctx.fx(m);
  }
  /** cone { range, angle, delay }: origin = caster position at resolve, units within 50 px of it are always hit. */
  _cone(ctx) {
    const { c, t, enemies, hit } = ctx, sk = ctx.getSk(), a = this._aimAngle(c, ctx), half = (sk.angle * Math.PI) / 360;
    this._areaFx(ctx, 'cone', a, { ang: +(half * 2).toFixed(4) });
    this._timers.push([t + (sk.delay || 0), () => {
      const o = { x: c.x, y: c.y };
      for (const e of enemies((e) => { const d = dist(e, o); return d <= sk.range + this._radius(e) && (d <= 50 || Math.abs(angDiff(a, Math.atan2(e.y - o.y, e.x - o.x))) <= half); })) hit(e, 0, o);
    }]);
  }
  /** line { range, width, delay }: oriented box from the caster (origin locked at cast); not blocked by units or terrain. */
  _line(ctx) {
    const { c, t, enemies, hit, m } = ctx, sk = ctx.getSk();
    let a = this._aimAngle(c, ctx), o = { x: c.x, y: c.y }, len = sk.range;
    if (sk.input === 'drag' && Number.isFinite(m.x2) && Number.isFinite(m.y2)) { // Wire R: starts at A (within `reach` of the caster), runs toward B, at most `range` long
      const ex = m.x2 - ctx.aimX, ey = m.y2 - ctx.aimY, el = Math.hypot(ex, ey), ad = Math.hypot(ctx.aimX - c.x, ctx.aimY - c.y);
      if (el >= K.DRAG_MIN_PX) {
        const k = ad > (sk.reach || sk.range) ? (sk.reach || sk.range) / ad : 1;
        o = this.world.clampToMap(c.x + (ctx.aimX - c.x) * k, c.y + (ctx.aimY - c.y) * k);
        a = Math.atan2(ey, ex); len = Math.min(sk.range, el);
      }
    }
    const ux = Math.cos(a), uy = Math.sin(a);
    this._areaFx(ctx, 'line', a, { w: sk.width, x: Math.round(o.x), y: Math.round(o.y), len });
    this._timers.push([t + (sk.delay || 0), () => {
      for (const e of enemies((e) => {
        const px = e.x - o.x, py = e.y - o.y, proj = px * ux + py * uy;
        return proj >= 0 && proj <= len && Math.abs(-px * uy + py * ux) <= sk.width / 2 + this._radius(e);
      })) hit(e, 0, o);
    }]);
  }
  /** arc { range, inner, angle, sweepMs, delay }: annular sector, each target is hit at delay + f x sweepMs (left edge f = 0 to right edge f = 1). */
  _arc(ctx) {
    const { c, t, enemies, hit } = ctx, sk = ctx.getSk(), a = this._aimAngle(c, ctx), half = (sk.angle * Math.PI) / 360, o = { x: c.x, y: c.y };
    this._areaFx(ctx, 'arc', a, { ang: +(half * 2).toFixed(4), inner: sk.inner || 0, sweep: sk.sweepMs || 0 });
    this._timers.push([t + (sk.delay || 0), () => {
      const hits = enemies((e) => { const d = dist(e, o); return d >= (sk.inner || 0) && d <= sk.range + this._radius(e) && Math.abs(angDiff(a, Math.atan2(e.y - o.y, e.x - o.x))) <= half; });
      for (const e of hits) {
        const f = clamp01((angDiff(a, Math.atan2(e.y - o.y, e.x - o.x)) + half) / (2 * half || 1));
        this._timers.push([this.t + f * (sk.sweepMs || 0), () => hit(e, 0, o)]);
      }
    }]);
  }

  /** Stop a straight move at the edge of a barricade (dashes / knockbacks); only when starting outside it. */
  _clipObjs(x0, y0, x1, y1, r) {
    const ac = this.b3.clipArena(x0, y0, x1, y1, r); // batch 3: the duel ring stops dashes, blinks, knockbacks and pulls
    if (ac) { const r2 = this._clipObjs(x0, y0, ac.x, ac.y, r); return { x: r2.x, y: r2.y, hit: true }; }
    const bs = this._objs.filter((o) => o.kind === 'barricade' || o.kind === 'barrier'); // v6.1: barrier = segment version
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (!bs.length || len < 1) return { x: x1, y: y1, hit: false };
    const gap = (b, x, y) => (b.kind === 'barrier' ? distToSeg(x, y, b.x, b.y, b.x2, b.y2) - b.thick / 2 : Math.hypot(x - b.x, y - b.y) - b.r); // distance to the solid's edge
    let lx = x0, ly = y0;
    for (let s = 10; ; s += 10) {
      const k = Math.min(1, s / len), x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
      for (const b of bs) {
        if (gap(b, x0, y0) < r) continue; // already inside: not clipped by this one
        if (gap(b, x, y) < r) return { x: lx, y: ly, hit: true };
      }
      lx = x; ly = y;
      if (k >= 1) break;
    }
    return { x: x1, y: y1, hit: false };
  }

  /** Placed-object logic at OBJ_TICK_MS cadence. */
  _tickObjs(now) {
    if (now < this._objAt) return;
    this._objAt = now + K.OBJ_TICK_MS;
    const t = now, st = this.state;
    for (const o of [...this._objs]) {
      if (!this._objs.includes(o)) continue;
      if (t >= o.until) { this._objRemove(o, false); continue; }
      if (o.unit) { const u = st.units.get(o.oid); if (!u || !u.alive) { this._objRemove(o, false); continue; } }
      const owner = st.champions.get(o.owner);
      switch (o.kind) {
        case 'wall': case 'guide': {
          if (!owner) break;
          if (o.kind === 'guide') st.champions.forEach((a) => { // allied champions on the guide are hasted (hidden buff, no tag)
            if (!a.dead && a.team === o.team && distToSeg(a.x, a.y, o.x, o.y, o.x2, o.y2) <= o.thick / 2 + CHAMP_RADIUS) this._setExt(a, 'guide', o.ob.allyHaste, o.ob.allyHaste.ms);
          });
          for (const e of this._foesOf(o.team, (e) => distToSeg(e.x, e.y, o.x, o.y, o.x2, o.y2) <= o.thick / 2 + this._radius(e))) {
            if ((o.hits[e.id] || 0) > t) continue;
            o.hits[e.id] = t + o.rehitMs;
            this._objHit(owner, o.sk, e, 1, null, o.slot);
            if (o.slot === 'q' && owner.augments?.includes('evo_pixel_split') && this._alive(e)) { // keep evo_pixel_split working on the wall hit
              let n = 0;
              for (const foe of this._foesOf(o.team, (f) => f.champ && f.id !== e.id && dist(f, e) <= 260)) { if (n++ >= 2) break; this._damage(foe, R.scaledAmount(o.sk.dmg, owner.level, owner.ad, owner.ap, owner.maxHp) * 0.45, owner, false, false, skillDamageType(o.sk), { slot: o.slot || 'q', kind: 'skill', label: o.sk?.name || '' }); }
            }
          }
          break;
        }
        case 'portal': {
          if (o.isB || !o.other) break;
          const allies = owner?._stance === 'allies' || o.ob?.alliesOnly;
          for (const end of [o, o.other]) {
            const dest = end === o ? o.other : o;
            const mv = (e, navR) => {
              if ((e._ptLock || 0) > t || dist(e, end) > end.r + K.PORTAL_ENTER_PAD) return;
              if (allies && e.team !== o.team) return;
              const dx = e.x - end.x, dy = e.y - end.y, dd = Math.hypot(dx, dy), ux = dd > 1 ? dx / dd : 1, uy = dd > 1 ? dy / dd : 0;
              const q = this.nav.nearestFree(dest.x + ux * (dest.r + 30), dest.y + uy * (dest.r + 30), navR);
              const x0 = e.x, y0 = e.y;
              e.x = q.x; e.y = q.y; e._ptLock = t + (o.gapMs || 1500);
              if (e.champ) { e._order = null; e._nav = null; this._cancelRecall(e); this._placePet(e); }
              this.emit('fx', { k: 'tp', id: e.id, x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(e.x), y1: Math.round(e.y), via: end.oid });
            };
            st.champions.forEach((e) => { if (!e.dead) mv(e, CHAMP_RADIUS); });
            st.units.forEach((e) => { if (e.alive && (R.MINIONS[e.kind] || (e.campId && !R.EPICS[e.kind] && e.kind !== 'obj' && e.kind !== 'dummy'))) mv(e, MINION_RADIUS); });
          }
          break;
        }
        case 'barrier': this._barrierPush(o); break;
        case 'ticket': this.b3.ticketTick(o, t); break;
        case 'barricade': {
          const push = (e, navR) => {
            const dx = e.x - o.x, dy = e.y - o.y, dd = Math.hypot(dx, dy), minD = o.r + navR;
            if (dd >= minD) return;
            const ux = dd > 0.5 ? dx / dd : 1, uy = dd > 0.5 ? dy / dd : 0, q = this.nav.pushOut(o.x + ux * (minD + 1), o.y + uy * (minD + 1), navR);
            e.x = q.x; e.y = q.y;
          };
          st.champions.forEach((e) => { if (!e.dead) push(e, CHAMP_RADIUS); });
          st.units.forEach((e) => { if (e.alive && e.kind !== 'obj' && e.kind !== 'pet' && e.kind !== 'ward' && e.kind !== 'dummy' && !R.EPICS[e.kind]) push(e, MINION_RADIUS); });
          break;
        }
        case 'turret': {
          const oc = o.ocUntil > t;
          if (t >= o.atkAt) {
            let tgt = null, bd = o.ob.range;
            for (const e of this._foesOf(o.team, (e) => e.champ && !this._hiddenFrom(e, o.team))) { const d = dist(e, o); if (d < bd) { bd = d; tgt = e; } }
            if (!tgt) { bd = o.ob.range; for (const e of this._foesOf(o.team, (e) => !e.champ && (e.kind === 'dummy' || !this._hiddenFrom(e, o.team)))) { const d = dist(e, o); if (d < bd) { bd = d; tgt = e; } } }
            if (tgt) {
              o.atkAt = t + o.ob.atkMs * (oc ? o.atkMul : 1); o.lastShot = t;
              this.emit('fx', { k: 'shot', oid: o.oid, x: Math.round(o.x), y: Math.round(o.y), tx: Math.round(tgt.x), ty: Math.round(tgt.y), color: o.color });
              this._damage(tgt, o.dmg, owner || null, false, false, skillDamageType({ dmg: o.ob.dmg }), { slot: o.slot || 'q', kind: 'skill', label: o.sk?.name || '' });
              o.heat += o.ob.heat.perShot * (oc ? o.heatMul : 1);
              this._turretHeatFx(o);
              if (o.heat >= o.ob.heat.max) { this._turretExplode(o, 1); break; }
            }
          }
          if (t - o.lastShot >= o.ob.heat.coolDelayMs && o.heat > 0) { o.heat = Math.max(0, o.heat - o.ob.heat.coolPerSec * (K.OBJ_TICK_MS / 1000)); this._turretHeatFx(o); }
          break;
        }
        case 'pin': {
          if (t < o.armedAt) break;
          if (o.trigger === 'enemy' && (o.champOnly || o.pinKind === 'exhibit')) { // Mod flag / Lex exhibit: the first victim only, pinBoom + boom end (server _tickPin)
            const first = this._foesOf(o.team, (e) => (!o.champOnly || e.champ) && dist(e, o) <= o.r + this._radius(e) * 0.5)[0];
            if (first) { this.emit('fx', { k: 'pinBoom', oid: o.oid, r: o.r }); this._objRemove(o, true); if (owner) this._objHit(owner, o.sk, first, 1, null, o.slot); }
          } else if (o.trigger === 'enemy') {
            if (this._foesOf(o.team, (e) => dist(e, o) <= o.r + this._radius(e) * 0.5).length) { this._pinTrigger(o); this._objRemove(o, false); }
          } else {
            const a = [...st.champions.values()].find((x) => !x.dead && x.team === o.team && dist(x, o) <= o.r);
            if (a) { this._pinTrigger(o, { who: a }); this._objRemove(o, false); }
          }
          break;
        }
        default: break;
      }
    }
  }

  // ── bots (section 6): stance preference, resource upkeep, kit-aware skill choice ──
  _botStance(c, foe) {
    const def = CHAMPIONS[c.champ], bp = def.kit?.stance?.botPref;
    if (!bp || this.t < (c._botStanceAt || 0)) return;
    const want = bp.lowHp && c.hp < c.maxHp * (bp.lowHpPct || 0.35) ? bp.lowHp : (foe && dist(c, foe) <= bp.dist ? bp.near : bp.far);
    if (want === c._stance) return;
    const sl = ['q', 'w', 'e', 'r'].find((s) => def.skills[s].type === 'stance');
    if (!sl) return;
    c._botStanceAt = this.t + 2000; // at most one toggle per 2s
    this._cast(c, { slot: sl });
  }
  /** Swipe: reload (tap only, natural completion) when empty, or when idle with a low magazine. */
  _botMaintain(c, foe) {
    const def = CHAMPIONS[c.champ], rs = def.kit?.res;
    if (!rs || rs.key !== 'ammo' || c._reload) return;
    const ammo = Math.floor(c._res.ammo ?? 0), near = foe && dist(c, foe) <= 900;
    if (ammo === 0 || (!near && ammo < 4)) { const sl = ['q', 'w', 'e', 'r'].find((s) => def.skills[s].type === 'reload'); if (sl) this._cast(c, { slot: sl, x: c.x + (c.team === 'blue' ? -100 : 100), y: c.y }); }
  }
  /** Visible enemy champions within r of p. */
  _foeChamps(c, p, r) {
    const out = [];
    this.state.champions.forEach((e) => { if (!e.dead && e.team !== c.team && this._isTargetable(e) && dist(e, p) <= r && !this._hiddenFrom(e, c.team)) out.push(e); });
    return out;
  }
  /** v6.1 bot rules (3.8): map-wide shot at a visible enemy champion within range below 55% HP, or in a 2v1 fight. true = the think tick is used. */
  _botGlobal(c) {
    const def = CHAMPIONS[c.champ], t = this.t;
    const slot = ['q', 'w', 'e', 'r'].find((s) => { const sk = resolveSkill(def, s, c._stance); return sk?.global && sk.bot !== 'skip' && (c.ranks?.[s] || 0) > 0 && c[`cd${s.toUpperCase()}`] <= t && c.mana >= sk.mana && !(s === 'r' && c.level < R.ULT_UNLOCK_LEVEL); });
    if (!slot || this._noCast(c, t) || c.stunnedUntil > t || (c.silencedUntil || 0) > t) return false;
    const sk = resolveSkill(def, slot, c._stance);
    let tgt = null;
    this.state.champions.forEach((e) => {
      if (e.dead || e.team === c.team || !this._isTargetable(e) || this._hiddenFrom(e, c.team) || dist(e, c) > sk.range || e.hp >= e.maxHp * 0.55) return;
      if (!tgt || e.hp / e.maxHp < tgt.hp / tgt.maxHp) tgt = e;
    });
    if (!tgt) { // 2v1: two enemy champions on top of this bot and no ally nearby
      const near = this._foeChamps(c, c, 700);
      let allies = 0;
      this.state.champions.forEach((a) => { if (a.id !== c.id && !a.dead && a.team === c.team && dist(a, c) <= 700) allies++; });
      if (near.length >= 2 && !allies) tgt = near.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    }
    if (!tgt) return false;
    this._cast(c, { slot, x: tgt.x, y: tgt.y, id: tgt.id });
    return true;
  }
  /** v6.1 bot gates for the new kit pieces. false = do not cast this skill now. */
  _botGate(c, sk, foe, champFoe) {
    if (sk.type === 'cone' || sk.type === 'arc' || sk.type === 'line') { // aimed at the target, so the angle is covered
      if (!champFoe) return false;
      return dist(c, champFoe) <= (sk.type === 'line' ? sk.range * 0.9 : sk.range);
    }
    if (sk.suppress) return !!champFoe && champFoe.hp < champFoe.maxHp * 0.6 && this._foeChamps(c, champFoe, 500).length <= 1;
    if (sk.taunt) {
      if (this._foeChamps(c, c, 300).length >= 2) return true;
      let low = false;
      this.state.champions.forEach((a) => { if (a.id !== c.id && !a.dead && a.team === c.team && a.hp < a.maxHp * 0.4 && dist(a, c) <= 450) low = true; });
      return low && this._foeChamps(c, c, 300).length >= 1;
    }
    if (sk.fear) { const n = this._foeChamps(c, c, 270).length; return n >= 1 && (c.hp < c.maxHp * 0.7 || n >= 2); }
    if (sk.airborne) return this._foeChamps(c, c, 350).length >= 2;
    return true;
  }
  /** Check whether a non-piercing projectile line from `c` to `foe` is blocked by an enemy minion/monster. */
  _botLineBlocked(c, foe, halfW) {
    const dx = foe.x - c.x, dy = foe.y - c.y;
    const len = Math.hypot(dx, dy);
    if (len < 20) return false;
    const mx = (c.x + foe.x) * 0.5, my = (c.y + foe.y) * 0.5;
    let blocked = false;
    this._forUnitsNear(mx, my, len * 0.5 + halfW + 50, (u) => {
      if (blocked || !u.alive || u.id === foe.id || u.team === c.team || u.kind === 'pet' || u.kind === 'obj' || u.kind === 'ward') return;
      if (this._hiddenFrom(u, c.team)) return;
      const proj = ((u.x - c.x) * dx + (u.y - c.y) * dy) / len;
      if (proj <= 0 || proj >= len - 12) return;
      if (distToSeg(u.x, u.y, c.x, c.y, foe.x, foe.y) <= halfW + this._radius(u)) blocked = true;
    });
    return blocked;
  }

  _botCast(c, foe) {
    if (!foe) return;
    const def = CHAMPIONS[c.champ], t = this.t;
    if (this._noCast(c, t) || c.stunnedUntil > t || (c.silencedUntil || 0) > t) return;
    const champFoe = foe.champ ? foe : null;
    const dFoe = dist(c, foe);
    const foeHpFrac = foe.maxHp > 0 ? foe.hp / foe.maxHp : 1;
    const hpFrac = c.hp / Math.max(1, c.maxHp);
    const maxCasts = (this.botLevel === 'advanced' || this.botLevel === 'expert') && champFoe ? 2 : 1;
    // Order: setup/CC/mark/opener/basic skills first, R saved for killable/low-HP or multi-target fights.
    const candidates = [];
    for (const s of ['q', 'e', 'w', 'r']) {
      const sk = resolveSkill(def, s, c._stance);
      if (!sk || sk.bot === 'skip' || sk.type === 'stance' || sk.type === 'reload' || sk.global) continue;
      if ((c.ranks?.[s] || 0) <= 0) continue;
      if (s === 'r' && c.level < R.ULT_UNLOCK_LEVEL) continue;
      const cdKey = `cd${s.toUpperCase()}`;
      if ((c[cdKey] || 0) > t || c.mana < (sk.mana || 0)) continue;
      if (sk.spend && Math.floor(c._res?.[sk.spend.res] ?? 0) < (sk.spend.min || 0)) continue;
      // Compute priority: setup/CC/marks before raw damage; R last unless killable or teamfight ult.
      let prio = 20;
      if (sk.bot === 'escape') prio = hpFrac < 0.35 ? 60 : -1;
      else if (sk.reviveGuard) prio = 55;
      else if (sk.tether || sk.link) prio = 50;
      else if (s === 'r') {
        if (!champFoe && !R.EPICS[foe.kind]) prio = -1; // never waste R on lane minions
        else if (champFoe && (foeHpFrac < 0.48 || this._foeChamps(c, champFoe, sk.radius || 280).length >= 2)) prio = 42;
        else if (champFoe && foeHpFrac < 0.70) prio = 12; // fallback if basic skills on CD
        else prio = -1;
      } else {
        if (sk.stun || sk.root || sk.charm || sk.fear || sk.taunt || sk.pull || sk.mark || sk.bot === 'opener') prio = 40;
        else if (sk.slow || sk.silence || sk.detonate) prio = 32;
        else if (sk.type === 'self' || sk.type === 'allies') prio = 25;
      }
      if (prio >= 0) candidates.push({ slot: s, sk, prio });
    }
    if (!candidates.length) return;
    candidates.sort((a, b) => b.prio - a.prio);

    let castCount = 0;
    for (let i = 0; i < candidates.length && castCount < maxCasts; i++) {
      const { slot, sk } = candidates[i];
      if (c.mana < (sk.mana || 0) || (c[`cd${slot.toUpperCase()}`] || 0) > this.t) continue;
      if (sk.reviveGuard) { // Ops R: 2+ allied champions within 800 below 60% HP and an enemy champion within 900
        let n = 0;
        this.state.champions.forEach((a) => { if (!a.dead && a.team === c.team && dist(a, c) <= 800 && a.hp < a.maxHp * 0.6) n++; });
        if (n >= 2 && this._foeChamps(c, c, 900).length) { this._cast(c, { slot, x: c.x, y: c.y }); castCount++; }
        continue;
      }
      if (!this._botGate(c, sk, foe, champFoe)) continue;
      if (sk.tether || sk.link) { // peel: lowest-HP ally below 60% in range
        let al = null;
        this.state.champions.forEach((a) => { if (a.id !== c.id && !a.dead && a.team === c.team && a.hp < a.maxHp * 0.6 && dist(a, c) <= sk.range && (!al || a.hp < al.hp)) al = a; });
        if (al) { this._cast(c, { slot, x: al.x, y: al.y, id: al.id }); castCount++; }
        continue;
      }
      if (sk.bot === 'self') {
        let ok = !!champFoe && dFoe <= 700;
        if (sk.type === 'resolve') ok = !!champFoe && this._objs.filter((o) => o.owner === c.id && o.kind === 'pin').length >= 2 && this._objs.some((o) => o.owner === c.id && o.kind === 'pin' && dist(o, champFoe) <= 400);
        if (sk.type === 'rewind') { let n = 0; this.state.champions.forEach((a) => { if (!a.dead && a.team === c.team && dist(a, c) <= sk.rewind.radius && a.hp < a.maxHp * 0.55) n++; }); ok = n >= 2; }
        if (ok) { this._cast(c, { slot, x: c.x, y: c.y }); castCount++; }
        continue;
      }
      if (sk.bot === 'escape') {
        if (hpFrac < 0.35 && c._lastHitBy && t - c._lastHitBy.t < 2500) {
          this._cast(c, { slot, x: c.x - (foe.x - c.x), y: c.y - (foe.y - c.y) });
          castCount++;
        }
        continue;
      }
      if (def.id === 'model' && slot === 'r' && Math.floor(c._res.orbs ?? 0) < (def.kit.res.max)) continue; // Model prefers a full magazine of orbs for R
      if (def.kit?.mix && slot === 'r' && (c._mix.length < 2 || !champFoe)) continue;
      // Range validation
      const effRange = sk.range || sk.radius || (c.range + 120);
      if (sk.type !== 'self' && sk.type !== 'allies' && dFoe > effRange + this._radius(foe)) continue;
      // Non-piercing projectile minion-block check when targeting a champion
      if (sk.type === 'projectile' && champFoe && !sk.pierce && !sk.boomerang && !sk.champOnly && !(sk.count > 1)) {
        if (this._botLineBlocked(c, champFoe, (sk.width || 56) * 0.5)) continue;
      }
      // Avoid dashing into an untanked enemy tower unless target is killable
      if ((sk.type === 'dash' || sk.type === 'blink') && this._isInTeamTowerRange(foe, ENEMY[c.team], 30)) {
        const diveKill = champFoe && foeHpFrac < 0.25 && hpFrac > 0.55;
        if (!diveKill) continue;
      }
      const targeted = sk.type === 'target' || sk.type === 'swap' || sk.type === 'attach' || (sk.type === 'dash' && !!sk.toTarget);
      let ax = foe.x, ay = foe.y;
      if (!targeted && sk.type === 'projectile' && sk.speed > 0 && foe.champ && (foe._mvx || foe._mvy)) {
        const leadSec = Math.min(0.45, dFoe / sk.speed) * (this.botLevel === 'expert' ? 0.75 : this.botLevel === 'advanced' ? 0.55 : 0.25);
        const foeSpd = (foe.ms || 280) * leadSec;
        ax += (foe._mvx || 0) * foeSpd;
        ay += (foe._mvy || 0) * foeSpd;
      }
      const jitter = !targeted ? (this._botCfg.offlineAimJitter || 0) : 0;
      const x = jitter > 0 ? ax + (Math.random() - 0.5) * 2 * jitter : ax;
      const y = jitter > 0 ? ay + (Math.random() - 0.5) * 2 * jitter : ay;
      this._cast(c, { slot, x, y, id: foe.id });
      castCount++;
    }
  }

  /** Generic skill engine for the skill types (mirrors the contract's fx). */
  _cast(c, m) {
    const slot = m.slot, def = CHAMPIONS[c.champ], t = this.t;
    const ph = m.ph === 'down' || m.ph === 'up' || m.ph === 'cancel' ? m.ph : '';
    if (ph === 'cancel') { this._holdEnd(c); return; } // free, exempt from every gate
    // v6: the ACTIVE spec for this slot (stance variants fully replace the base spec).
    let sk = m._spec || resolveSkill(def, slot, c._stance); // _spec: a dashChain step
    if (!sk || c.dead) return;
    if (slot === 'r' && c.level < R.ULT_UNLOCK_LEVEL) return;
    const rank = c.ranks?.[slot] || 0;
    if (rank <= 0 && !m._echo) return;
    const canBuffer = !m._again && !m._echo && !m._fromBuffer && ph !== 'down' && ph !== 'up';
    if (c.stunnedUntil > t || c._dispUntil > t || (c.silencedUntil || 0) > t || this._noCast(c, t)) {
      if (canBuffer) c._bufferedCast = { m: { ...m }, expiresAt: t + CAST_BUFFER_MS };
      return;
    }
    if (c._reload?.lock && sk.type !== 'reload') return; // reloading blocks the other keys while lockCasts
    const key = `cd${slot.toUpperCase()}`;
    const isLocal = c.id === this.localId;
    // v6 state actions on a second press: Swipe reload (ignores cooldown + mana), Ops tether (free cut, no refund).
    if (sk.type === 'reload' && c._reload) { this._reloadPress(c); this._clearUndo(c); return; }
    if (sk.type === 'tether' && c._tether && sk.tether?.recastEnds) { this._tetherEnd(c); this._clearUndo(c); return; }
    if (sk.type === 'attach' && c._attach && sk.attach?.recastEnds) { this.b3.detach(c, 'recast'); this._clearUndo(c); return; }
    // v5 recast: the second press is free (no mana / cooldown).
    c._recast = c._recast || {};
    const rc = sk.recast ? c._recast[slot] : null;
    if (rc && rc.until > t) {
      if (sk.recast.objFirst && c.rootedUntil <= t && this._toBeacon(c, slot, rc, sk.recast.objFirst)) { c._recast[slot] = null; this._clearUndo(c); return; } // Roadmap E: run to the Milestone if it is up
      if (sk.recast.mode === 'back' && c.rootedUntil > t) return; // rooted: keep the window open
      c._recast[slot] = null;
      if (sk.recast.mode === 'back') {
        const bx = c.x, by = c.y, bp = this.nav.nearestFree(rc.x0, rc.y0, CHAMP_RADIUS);
        c.x = bp.x; c.y = bp.y; c._order = null; c._nav = null;
        this.emit('fx', { k: 'blink', sid: c.id, slot, x0: Math.round(bx), y0: Math.round(by), x1: Math.round(c.x), y1: Math.round(c.y) });
        c.action = slot; c.action_seq++;
        this._clearUndo(c);
        return;
      }
      if (sk.recast.mode === 'dashChain') { B1.chainStep(this, c, sk, slot, m); this._clearUndo(c); return; }
      if (sk.recast.mode === 'again') { this._cast(c, { ...m, _again: true }); return; }
      if (sk.recast.mode === 'place2') { this._portalB(c, sk, slot, rc, m); this._clearUndo(c); return; }
      if (sk.recast.mode === 'toObj') { this._toBeacon(c, slot, rc); this._clearUndo(c); return; }
      if (sk.recast.mode === 'grapple') { this.b3.grappleChain(c, m, sk, slot, rc); this._clearUndo(c); return; }
    }
    // v6 hold: down = validate only (nothing spent), up = fire scaled by the charge, no ph = quick-cast.
    const hold = sk.input === 'hold' ? sk.hold : null;
    let holdF = 0;
    if (!hold && ph) return;
    if (hold && ph === 'up') {
      const h = c._hold;
      if (!h || h.slot !== slot) return;
      holdF = clamp01((t - h.t0 - hold.minMs) / Math.max(1, hold.maxMs - hold.minMs));
    } else if (hold && !ph) holdF = hold.quick ?? 0.35;
    const freeCast = !!(m._again || m._echo);
    if (!freeCast && !(this.noCd && isLocal) && c[key] > t && !sk.keepCd) {
      if (canBuffer && (c[key] - t) <= CAST_BUFFER_MS) c._bufferedCast = { m: { ...m }, expiresAt: t + CAST_BUFFER_MS };
      return; // keepCd (Arch Land) ignores the running cooldown
    }
    if (!freeCast && !(this.noMana && isLocal) && c.mana < sk.mana) return;
    if (m.id && this._hiddenFrom(this._ent(m.id), c.team)) return; // point-and-click at a hidden enemy
    if (!freeCast && this._kitDeny(c, sk, m)) return; // spend gate, no shadow / pins / turrets / package / ally ...
    if (hold && ph === 'down') { this._holdStart(c, slot, sk, m); return; }
    if (c._hold && !(hold && ph === 'up')) this._holdEnd(c); // casting anything else cancels a charge at no cost
    if (hold && ph === 'up') this._holdEnd(c);
    if (hold) sk = this._holdScale(sk, holdF);
    c._aaWindup = null; // casting a skill cleanly supersedes an uncommitted AA windup
    // v6 spend (resources): u = units consumed, effects are applied on a per-unit basis
    const spend = sk.spend;
    const spendUnits = spend && !freeCast ? Math.floor(Math.min(c._res?.[spend.res] ?? 0, spend.max)) : 0;
    if (spendUnits > 0) sk = this._spendScale(sk, spend, spendUnits);
    this._reveal(c);
    const blueCdr = (c._blueBuffUntil || 0) > t ? 0.15 : 0;
    let rankDmgMul = 1 + (rank - 1) * 0.12;
    if (m._echo) rankDmgMul *= (m.echoMul || 1);
    const castOx = c.x, castOy = c.y;
    if (!freeCast) {
      if (this.noMana && isLocal) c.mana = c.maxMana;
      else c.mana -= sk.mana;
      if (spend && spendUnits > 0) c._res[spend.res] -= spendUnits;
      if (sk.recast) c._recast[slot] = { until: t + (sk.recast.ms || 3000), x0: castOx, y0: castOy };
      const cdMs = R.skillCooldownMs(sk.cd, (c._haste || 0) + blueCdr, rank);
      if (!sk.keepCd) c[key] = (this.noCd && isLocal) ? 0 : t + cdMs;
      // v6 timebox: remember the cooldown length this cast started (W / R excluded by the spec)
      if (c._tbox && c._tbox.until > t && sk.type !== 'timebox' && !(c._tbox.exclude || []).includes(slot)) c._tbox.spent[slot] = cdMs;
      // v6 echo: the next non-excluded cast disarms the echo and queues a free copy
      if (c._echo && c._echo.until > t && sk.type !== 'echo' && !c._echo.exclude.includes(slot)) {
        const ec = c._echo; c._echo = null;
        this._echoQueue(c, slot, m, castOx, castOy, ec);
      }
    }
    c.action = slot; c.action_seq++;
    this._cancelRecall(c);
    this._clearUndo(c);
    // v6 echo copies run no passives / augments / item procs
    const roleP = m._echo ? null : championPassive(CHAMPIONS[c.champ])?.id;
    const srcP = m._echo ? new Set() : itemPassives(c.items);
    const augs = m._echo ? [] : (c.augments || []);
    c._castCount = (c._castCount || 0) + 1;
    if (slot === 'q') c._lastQAt = t;
    if (augs.includes('evo_dev_cleave')) c._cleaveReady = true;
    if (augs.includes('evo_sprint_surge') && (sk.type === 'dash' || sk.type === 'blink')) {
      c._spMsUntil = Math.max(c._spMsUntil || 0, t + 2000); c._spMsPct = Math.max(c._spMsPct || 0, 0.25);
    }
    const isOverload = augs.includes('overload') && c._castCount % 4 === 0;
    let overloadCascadeReady = isOverload;
    if (isOverload) {
      rankDmgMul *= 1.28;
      this.emit('fx', { k: 'augProc', aug: 'overload', sid: c.id, id: c.id, x: Math.round(c.x), y: Math.round(c.y) });
    }
    if (roleP === 'syntax_surge') { c._spMsUntil = Math.max(c._spMsUntil || 0, t + 1500); c._spMsPct = Math.max(c._spMsPct || 0, 0.12); }
    if (roleP === 'swipe_combo') c._swipeReady = true;
    const healing = !!(sk.heal || sk.shield || sk.self?.heal || sk.self?.shield || sk.tether || sk.link || sk.type === 'allies'); // v6: tether / link count as healing; v6.1: so does self{}
    if (roleP === 'uptime_pulse' && healing) {
      c.cdR = Math.max(t, (c.cdR || 0) - 2000);
      c._spMsUntil = Math.max(c._spMsUntil || 0, t + 1500); c._spMsPct = Math.max(c._spMsPct || 0, 0.15);
    }
    if (healing && augs.includes('shared_resources')) {
      this._healChamp(c, 40, c, false);
    }
    if ((sk.heal || sk.tether || sk.link || sk.type === 'allies') && augs.includes('evo_ops_field')) {
      this.state.champions.forEach((al) => { if (al.team === c.team && !al.dead && dist(al, c) <= 450) this._healChamp(al, 70, c, false); });
    }
    if (roleP === 'caffeine_brew' && c._castCount % 2 === 0) {
      this._healChamp(c, c.maxHp * 0.06, c, false);
      let nearAl = null, nearD = 500;
      this.state.champions.forEach((al) => {
        if (al.id !== c.id && al.team === c.team && !al.dead) {
          const d = dist(al, c);
          if (d < nearD) { nearD = d; nearAl = al; }
        }
      });
      if (nearAl) this._healChamp(nearAl, nearAl.maxHp * 0.06, c, false);
      this.emit('fx', { k: 'heal', x: Math.round(c.x), y: Math.round(c.y), r: 70 });
    }
    if (roleP === 'gradient_stack') {
      if ((c._gradUntil || 0) > t) c._gradStacks = Math.min(3, (c._gradStacks || 0) + 1);
      else c._gradStacks = 0;
      c._gradUntil = t + 4000;
      rankDmgMul *= 1 + c._gradStacks * 0.1;
    }
    if (slot === 'r' && c.champ === 'embedded' && augs.includes('evo_volt_overdrive')) c._servoOverdriveUntil = t + 4000;
    const skDmgType = skillDamageType(sk);
    const amt = (spec) => R.scaledAmount(spec, c.level, c.ad, c.ap, c.maxHp) * rankDmgMul;
    const fx = (p) => {
      const event = p.k === 'hit' ? { ...p, casterId: c.id, slot } : p;
      this.emit('fx', m._echo ? { ...event, echo: true } : event);
    };
    let strikePhase = false; // true while a suppress strike resolves (its CC already ran at the channel start)
    const effects = (e) => {
      if (!e.champ && e.kind !== 'dummy') return;
      // v5 mark / detonate / silence (v6: the generic marks replace the per-champion specials)
      if (sk.detonate && e._marks && e._marks[sk.detonate.tag]) {
        const mk = e._marks[sk.detonate.tag]; delete e._marks[sk.detonate.tag];
        if (mk.until > t && mk.n > 0) this._damage(e, amt(sk.dmg) * (sk.detonate.pctPerStack || 0.2) * mk.n, c, false, true, 'true', { slot, kind: 'skill', label: sk?.name || '' });
      }
      if (sk.mark && this._alive(e)) {
        e._marks = e._marks || {};
        const cur = e._marks[sk.mark.tag], n0 = cur && cur.until > t ? cur.n : 0;
        e._marks[sk.mark.tag] = { n: Math.min(sk.mark.max || 1, n0 + 1), until: t + (sk.mark.ms || 5000) };
      }
      if (sk.silence) { const sms0 = sk.silence.ms || 0; e.silencedUntil = Math.max(e.silencedUntil || 0, t + sms0); this._recordCcStat(c, e, sms0, 'silence'); }
      // CC Diminishing Returns: 1.0x -> 0.50x -> 0.25x within 4s window + 2.0s chain immunity
      if (sk.slow) { e.slowUntil = t + sk.slow.ms; e.slowPct = Math.round(sk.slow.pct * 100); this._recordCcStat(c, e, sk.slow.ms, 'slow'); }
      if (srcP.has('frost')) {
        e.slowUntil = Math.max(e.slowUntil || 0, t + 1500); e.slowPct = Math.max(e.slowPct || 0, 25); this._recordCcStat(c, e, 1500, 'slow');
        if ((e._frostFxAt || 0) <= t) {
          e._frostFxAt = t + 400;
          fx({ k: 'itemProc', proc: 'frost', sid: c.id, id: e.id, x: Math.round(e.x), y: Math.round(e.y), ms: 1500 });
        }
      }
      if (roleP === 'strict_audit') e._auditUntil = t + 2000;
      if (sk.root && !B2.b2Block(this, e, 'root')) {
        const rms = e.champ ? R.applyHardCcDuration(e, sk.root.ms, t) : sk.root.ms;
        if (rms > 0) { e.rootedUntil = Math.max(e.rootedUntil || 0, t + rms); this._recordCcStat(c, e, rms, 'root'); }
      }
      if (sk.stun && !B2.b2Block(this, e, 'stun')) {
        const sms = e.champ ? R.applyHardCcDuration(e, sk.stun.ms, t) : sk.stun.ms;
        if (sms > 0) { e.stunnedUntil = Math.max(e.stunnedUntil || 0, t + sms); this._recordCcStat(c, e, sms, 'stun'); }
      }
      if (!strikePhase && this._alive(e)) this._ccApplyAll(c, sk, e); // v6.1: airborne charm fear taunt blind disarm (+ suppress without strikeAtEnd)
      if (roleP === 'syntax_surge') c.mana = Math.min(c.maxMana, c.mana + c.maxMana * 0.04);
      // Augment skill-hit procs
      const isCascade = overloadCascadeReady;
      if (augs.includes('chain_reaction') && ((c._augCd.chain_reaction || 0) <= t || isCascade)) {
        if (isCascade) overloadCascadeReady = false;
        else c._augCd.chain_reaction = t + 6000;
        const foes = [];
        this.state.champions.forEach((foe) => { if (!foe.dead && foe.team !== c.team && dist(foe, e) <= 140) foes.push(foe); });
        const targets = [];
        for (const foe of foes) {
          if (foe.id !== e.id && targets.length < 4) {
            targets.push({ id: foe.id, x: Math.round(foe.x), y: Math.round(foe.y) });
          }
        }
        fx({ k: 'augProc', aug: 'chain_reaction', sid: c.id, id: e.id, x: Math.round(e.x), y: Math.round(e.y), r: 140, targets, cascade: isCascade });
        for (const foe of foes) this._damage(foe, 55, c, false, false, 'magic', { slot: 'item', kind: 'item', label: 'Chain Reaction' });
      }
      if (slot === 'q' && augs.includes('evo_pixel_split')) {
        let n = 0;
        this.state.champions.forEach((foe) => { if (n < 2 && foe.id !== e.id && !foe.dead && foe.team !== c.team && dist(foe, e) <= 260) { n++; this._damage(foe, amt(sk.dmg) * 0.45, c, false, false, skDmgType, { slot, kind: 'skill', label: sk?.name || '' }); } });
      }
      if (slot === 'r' && augs.includes('evo_stack_lock')) this._grantShield(c, 140, t + 3500, c, 'add');
      if (slot === 'r' && augs.includes('evo_tester_barrage')) { c.cdR = Math.max(t, t + Math.round(Math.max(0, (c.cdR || 0) - t) * 0.65)); }
      if (slot === 'r' && augs.includes('evo_model_nova')) { e.slowUntil = Math.max(e.slowUntil || 0, t + 2500); e.slowPct = Math.max(e.slowPct || 0, 30); e._auditUntil = t + 2500; this._recordCcStat(c, e, 2500, 'slow'); }
    };
    const hit = (e, extra = 0, from = null, mul = 1, inChain = false, isReturn = false) => {
      if (!this._alive(e)) return;
      if (e.champ && (e._spellShieldUntil || 0) > this.t && !((e._unstoppableUntil || 0) > this.t)) { // unstoppable ignores the CC before a spell shield is spent
        e._spellShieldUntil = 0;
        fx({ k: 'hit', id: e.id, color: 0xffffff });
        if (!strikePhase) this._ccApplyAll(c, sk, e, true); // v6.1: ccBlock why 'shield' for every CC of the skill
        return;
      }
      const wasChampAlive = !!e.champ && !e.dead;
      const useTrue = !!(isReturn && sk.returnTrueDmg);
      this._damage(e, (amt(sk.dmg) + extra) * mul * B1.dmgMul(this, c, sk, e), c, false, useTrue, useTrue ? 'true' : skillDamageType(sk), { slot, kind: 'skill', label: sk?.name || '' });
      effects(e);
      B1.skillHit(this, ctx, sk, e, wasChampAlive);
      B2.b2OnSkillHit(this, c, e); // batch 2: CV drop, Kickoff shield
      if (sk.bounce && !inChain && !isReturn) B2.b2SkillBounce(this, c, e, sk, (amt(sk.dmg) + extra) * mul);
      if (sk.killReset && wasChampAlive && !this._alive(e)) {
        c[key] = 0;
        fx({ k: 'buff', sid: c.id, slot, color: 0xffd23f });
      }
      if ((e.champ || e.kind === 'dummy') && sk.healOnHit && !c.dead) this._healChamp(c, amt(sk.healOnHit), c, false);
      if ((e.champ || e.kind === 'dummy') && sk.cdRefundOnHit) {
        const refMs = sk.cdRefundOnHit.ms || 1000;
        const sls = sk.cdRefundOnHit.slot === 'all' ? ['q', 'w', 'e', 'r'] : [sk.cdRefundOnHit.slot || slot];
        for (const sl of sls) {
          const k2 = `cd${sl.toUpperCase()}`;
          if ((c[k2] || 0) > this.t) c[k2] = Math.max(this.t, c[k2] - refMs);
        }
      }
      fx({ k: 'hit', id: e.id, color: sk.color, ...B2.b2HitAbs(e) });
      if (this._alive(e)) {
        if (sk.pull && e.team !== 'neutral' && !R.EPICS[e.kind]) {
          const pdx = c.x - e.x, pdy = c.y - e.y, pd = Math.hypot(pdx, pdy) || 1;
          const pullDist = Math.min(Math.max(0, pd - (this._radius(e) + CHAMP_RADIUS + 36)), sk.pullDist || 650);
          if (pullDist > 20) this._knock(e, c.x - pdx * 2, c.y - pdy * 2, pullDist, 0);
        } else if (sk.pullIn && from) {
          const pdx = from.x - e.x, pdy = from.y - e.y, pd = Math.hypot(pdx, pdy) || 1;
          const pullDist = Math.min(pd * 0.65, sk.pullInDist || 160);
          if (pullDist > 15) this._knock(e, e.x - pdx, e.y - pdy, pullDist, 0);
        } else if (sk.knockback && from) {
          this._knock(e, from.x, from.y, sk.knockback.dist, sk.wallStun?.ms || 0);
        }
      }
      if (sk.chain && !inChain) {
        const bounces = Math.max(1, sk.chain.bounces || 2), rng = sk.chain.range || 360, decay = sk.chain.decay || 0.85;
        const seen = new Set([e.id]);
        let prev = e, curMul = mul;
        for (let b = 0; b < bounces; b++) {
          curMul *= decay;
          const nxt = enemies((x) => !seen.has(x.id) && dist(x, prev) <= rng).sort((a, z) => (!!z.champ - !!a.champ) || dist(a, prev) - dist(z, prev))[0];
          if (!nxt) break;
          seen.add(nxt.id);
          fx({ k: 'zap', x0: Math.round(prev.x), y0: Math.round(prev.y), x1: Math.round(nxt.x), y1: Math.round(nxt.y), color: sk.color });
          hit(nxt, 0, prev, curMul, true);
          prev = nxt;
        }
      }
    };
    const enemies = (pred) => {
      const out = [];
      const add = (e) => { if (this._alive(e) && e.team !== c.team && !isStruct(e) && e.kind !== 'pet' && pred(e)) out.push(e); };
      this.state.units.forEach(add); this.state.champions.forEach(add);
      return out;
    };
    const aimX = Number.isFinite(m.x) ? m.x : c.x + 100, aimY = Number.isFinite(m.y) ? m.y : c.y;
    const towardRange = (range) => {
      const dx = aimX - c.x, dy = aimY - c.y, d = Math.hypot(dx, dy) || 1, r = Math.min(d, range);
      return this.world.clampToMap(c.x + (dx / d) * r, c.y + (dy / d) * r);
    };
    const ctx = { c, m, slot, key, t, amt, fx, hit, enemies, towardRange, aimX, aimY, castOx, castOy, rankDmgMul, getSk: () => sk, setSk: (s) => { sk = s; } };
    const dispatch = () => { switch (sk.type) {
      case 'projectile': {
        const dx = aimX - c.x, dy = aimY - c.y, d = Math.hypot(dx, dy) || 1;
        const base0 = Math.atan2(dy / d, dx / d);
        const launch = (base) => {
        const count = Math.max(1, sk.count | 0 || 1), spread = count > 1 ? ((sk.spread || 0) * Math.PI) / 180 : 0;
        const hitSet = new Set(), from = { x: c.x, y: c.y };
        for (let i = 0; i < count; i++) {
          const an = base + (count > 1 ? (i / (count - 1) - 0.5) * spread : 0), ux = Math.cos(an), uy = Math.sin(an);
          fx({ k: 'proj', sid: c.id, slot, x: Math.round(c.x), y: Math.round(c.y), dx: ux, dy: uy, speed: sk.speed, range: sk.range, width: sk.width, color: sk.color, boomerang: !!sk.boomerang });
          const startX = c.x, startY = c.y;
          const speed = Math.max(100, sk.speed || 1000);
          const halfW = (sk.width || 56) * 0.5;
          const x1 = startX + ux * sk.range, y1 = startY + uy * sk.range;
          const fwD = B1.absorbProjectile(this, c, sk, ux, uy, x1, y1, sk.dmg ? amt(sk.dmg) : 0); // Mod firewall: shots stop at the first enemy wall
          const effLen = Math.min(sk.range, fwD);
          const endX = startX + ux * effLen, endY = startY + uy * effLen;
          this._activeProjs.push({
            id: `pr_${++this._uid}`,
            x: startX,
            y: startY,
            startX,
            startY,
            dx: ux,
            dy: uy,
            speed,
            left: effLen,
            half: halfW,
            team: c.team,
            owner: c.id,
            endAt: this.t + (effLen / speed) * 1000,
          });
          const hits = enemies((e) => !hitSet.has(e.id) && (!sk.champOnly || this._champTargetOk(e)) && distToSeg(e.x, e.y, startX, startY, x1, y1) <= halfW + this._radius(e))
            .map((e) => ({ e, d: (e.x - startX) * ux + (e.y - startY) * uy })).filter((h) => h.d > 0 && h.d <= fwD).sort((a, b) => a.d - b.d);
          const pierceOut = !!(sk.pierce || sk.boomerang);
          for (const h of pierceOut ? hits : hits.slice(0, 1)) {
            hitSet.add(h.e.id); // one cast = one shared hit set (a fan hits each target once)
            const targetRef = h.e;
            this._timers.push([this.t + (h.d / speed) * 1000, () => {
              if (!this._alive(targetRef)) return;
              if (targetRef.champ) {
                const corridorDist = distToSeg(targetRef.x, targetRef.y, startX, startY, endX, endY);
                if (corridorDist > halfW + CHAMP_RADIUS + 12) return;
              }
              hit(targetRef, 0, from);
            }]);
          }
          if (sk.boomerang) {
            const retAt = t + (sk.range / sk.speed) * 1000;
            this._timers.push([retAt, () => {
              if (!this._alive(c)) return;
              const retHit = new Set();
              const rhits = enemies((e) => !retHit.has(e.id) && distToSeg(e.x, e.y, x1, y1, c.x, c.y) <= sk.width / 2 + this._radius(e))
                .map((e) => ({ e, d: dist(e, { x: x1, y: y1 }) })).sort((a, b) => a.d - b.d);
              for (const h of rhits) {
                retHit.add(h.e.id);
                this._timers.push([this.t + (h.d / sk.speed) * 1000, () => hit(h.e, 0, c, sk.returnMul || 1.15, false, true)]);
              }
            }]);
          }
        }
        };
        if (sk.global) { // v6.1 map-wide shot: public gping at cast, caster locked for windupMs (moveSlow 0.5), then the bolt launches
          const ox = c.x, oy = c.y, dd = Math.hypot(aimX - ox, aimY - oy) || 1;
          const end = this.world.clampToMap(ox + Math.cos(base0) * Math.min(dd, sk.range), oy + Math.sin(base0) * Math.min(dd, sk.range));
          const wu = { until: t + (sk.windupMs || 0), moveSlow: 0.5 };
          c._windup = wu; c._order = null; c._nav = null;
          this._emitRaw('fx', { k: 'gping', sid: c.id, x0: Math.round(ox), y0: Math.round(oy), x1: Math.round(end.x), y1: Math.round(end.y), ms: CCT.GLOBAL_WARN_MS }); // BOTH teams
          this._timers.push([wu.until, () => {
            if (c._windup !== wu) return; // a hard CC (or death) cancelled the shot: mana already spent
            c._windup = null;
            if (!this._alive(c) || this._hardCc(c)) return;
            launch(base0);
          }]);
          break;
        }
        launch(base0);
        break;
      }
      case 'circle': {
        const pet = sk.at === 'pet' ? this._petOf(c) : null;
        const p = pet ? { x: pet.x, y: pet.y } : sk.range ? towardRange(sk.range) : { x: c.x, y: c.y };
        if (sk.trap) {
          const tr = sk.trap, maxActive = Math.max(1, tr.maxActive || 3);
          const owned = this._traps.filter((tp) => tp.ownerId === c.id && tp.slot === slot);
          if (owned.length >= maxActive) {
            const idx = this._traps.indexOf(owned[0]);
            if (idx >= 0) {
              fx({ k: 'trapEnd', tid: owned[0].tid });
              this._traps.splice(idx, 1);
            }
          }
          const dur = Math.max(1000, tr.durationMs || 25000);
          const tid = `tr_${++this._uid}`;
          this._traps.push({
            tid, owner: c, ownerId: c.id, team: c.team, slot, x: p.x, y: p.y, r: sk.radius || 95,
            armedAt: t + Math.max(0, tr.armMs || 450), until: t + dur, color: sk.color,
            onHit: (vic) => hit(vic, 0, p),
          });
          if (c.team === 'blue') {
            fx({ k: 'zone', sid: c.id, team: c.team, slot, tid, trap: true, stealthAfterMs: 3000, x: Math.round(p.x), y: Math.round(p.y), r: sk.radius || 95, ms: dur, tickMs: 1200, color: sk.color });
          } else if (!this._hiddenFrom(c, 'blue') && this._teamSeesTrap('blue', p.x, p.y)) {
            fx({ k: 'zone', sid: c.id, team: c.team, slot, tid, trap: true, fadingStealth: true, x: Math.round(p.x), y: Math.round(p.y), r: sk.radius || 95, ms: 3000, tickMs: 1200, color: sk.color });
          }
          break;
        }
        // v6 alsoAtShadow (Zero E): a second identical area at the shadow; each target is hit at most once per cast
        const centers = [p];
        if (sk.alsoAtShadow && c._shadow && c._shadow.until > t) centers.push({ x: c._shadow.x, y: c._shadow.y });
        for (const ctr of centers) fx({ k: 'circle', sid: c.id, slot, x: Math.round(ctr.x), y: Math.round(ctr.y), r: sk.radius, delay: sk.delay || 0, color: sk.color, ...(sk.inner ? { inner: sk.inner } : {}) });
        const sk0 = sk;
        this._timers.push([t + (sk0.delay || 0), () => {
          const seen = new Set();
          for (const ctr of centers) for (const e of enemies((e) => !seen.has(e.id) && dist(e, ctr) <= sk0.radius + this._radius(e) && dist(e, ctr) >= (sk0.inner || 0))) { seen.add(e.id); hit(e, 0, ctr); }
        }]);
        break;
      }
      case 'zone': {
        const p = sk.range ? towardRange(sk.range) : { x: c.x, y: c.y };
        const tick = Math.max(100, sk.tickMs || 500), dur = Math.max(tick, sk.duration || 3000);
        fx({ k: 'zone', sid: c.id, slot, x: Math.round(p.x), y: Math.round(p.y), r: sk.radius, ms: dur, tickMs: tick, color: sk.color, ...(sk.inner ? { inner: sk.inner } : {}) });
        for (let k = 1; k * tick <= dur; k++) {
          this._timers.push([t + k * tick, () => {
            if (this.state.phase !== 'playing') return;
            for (const e of enemies((e) => dist(e, p) <= sk.radius + this._radius(e) && dist(e, p) >= (sk.inner || 0))) hit(e, 0, p);
            if (sk.heal) this.state.champions.forEach((a) => { if (!a.dead && a.team === c.team && dist(a, p) <= sk.radius) this._healChamp(a, amt(sk.heal), c, false); });
          }]);
        }
        break;
      }
      case 'target': {
        const e = this._ent(m.id);
        const tgtSlack = R.TARGET_CAST_SLACK ?? 30;
        if (e && e.kind !== 'pet' && this._alive(e) && this._isTargetable(e) && e.team !== c.team && (sk.targets !== 'enemyChamp' || this._champTargetOk(e)) && dist(c, e) <= sk.range + this._radius(e) + tgtSlack) {
          fx({ k: 'tgt', sid: c.id, slot, x0: Math.round(c.x), y0: Math.round(c.y), x1: Math.round(e.x), y1: Math.round(e.y), color: sk.color });
          if (sk.exhibits) this._exhibits(ctx); // Lex R: burst every live exhibit before the verdict consumes the Bleed
          if (sk.ricochet) { this.b3.ricochet(ctx, e); break; } // Viral R: the chain runs from OfflineBatch3 ticks
          if (sk.shadowAt === 'origin') this._shadowSet(c, c.x, c.y, def.skills.q?.shadow?.ms || 6000); // Zero-Day leaves a shadow where you stood
          if (sk.behindTarget) {
            const x0 = c.x, y0 = c.y, d = dist(c, e) || 1, ux = (e.x - x0) / d, uy = (e.y - y0) / d;
            const b = this.world.clampToMap(e.x + ux * (this._radius(e) + CHAMP_RADIUS + 14), e.y + uy * (this._radius(e) + CHAMP_RADIUS + 14));
            const bp = this.nav.blinkLanding(x0, y0, b.x, b.y, CHAMP_RADIUS);
            c.x = bp.x; c.y = bp.y; c._order = null; c._nav = null;
            fx({ k: 'blink', sid: c.id, x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(c.x), y1: Math.round(c.y) });
          }
          if (sk.suppress?.strikeAtEnd) { // v6.1 Zero R: the channel locks both bodies; the hit lands at the end (3.4)
            const skS = sk;
            this._suppressCast(c, e, skS, key, (ee) => {
              strikePhase = true;
              hit(ee, skS.execute ? skS.execute.missingHpPct * (ee.maxHp - ee.hp) : 0, { x: c.x, y: c.y });
              strikePhase = false;
            });
          } else hit(e, sk.execute ? sk.execute.missingHpPct * (e.maxHp - e.hp) : 0, { x: c.x, y: c.y });
        }
        break;
      }
      case 'dash': {
        const x0 = c.x, y0 = c.y, tgt = sk.toTarget ? this._ent(m.id) : null;
        const okT = !!tgt && tgt.kind !== 'pet' && this._alive(tgt) && tgt.team !== c.team && !isStruct(tgt)
          && (sk.targets !== 'enemyChamp' || this._champTargetOk(tgt)) && dist(c, tgt) <= sk.range + 100;
        let want;
        if (okT) {
          const d = dist(c, tgt) || 1;
          const reach = sk.behindTarget
            ? Math.min(sk.range + this._radius(tgt) + CHAMP_RADIUS, d + this._radius(tgt) + CHAMP_RADIUS + 12)
            : Math.max(0, Math.min(sk.range, d - (this._radius(tgt) + CHAMP_RADIUS)));
          want = this.world.clampToMap(x0 + ((tgt.x - x0) / d) * reach, y0 + ((tgt.y - y0) / d) * reach);
        } else want = towardRange(sk.range);
        let p = sk.behindTarget ? this.nav.blinkLanding(x0, y0, want.x, want.y, CHAMP_RADIUS) : this.nav.clipMove(x0, y0, want.x, want.y, CHAMP_RADIUS);
        if (!sk.behindTarget && !sk.phase) { const co = this._clipObjs(x0, y0, p.x, p.y, CHAMP_RADIUS); if (co.hit) p = { x: co.x, y: co.y }; } // barricades / barriers stop dashes
        let phased = null;
        if (sk.phase && !sk.behindTarget) { // v6.1 phase dash: crosses thin walls, barriers and barricades; lands on a free cell
          phased = this._phasePath(x0, y0, want.x, want.y, sk.phase.maxWall);
          p = { x: phased.x, y: phased.y };
        }
        let end = p, struck = [];
        if (okT) {
          if (sk.behindTarget || dist(p, tgt) <= this._radius(tgt) + CHAMP_RADIUS + Math.max(sk.hitRadius || 0, 40)) struck = [tgt];
        } else if (sk.hitRadius) {
          struck = enemies((e) => distToSeg(e.x, e.y, x0, y0, p.x, p.y) <= sk.hitRadius + this._radius(e)
            && (!phased?.crossed || phased.free.some((s) => dist(e, s) <= sk.hitRadius + this._radius(e) + CCT.PHASE_STEP_PX / 2))) // hitRadius only counts on free samples
            .sort((a, b) => dist(a, c) - dist(b, c));
          const first = struck[0];
          if (first && sk.stopAtFirst) {
            struck = [first];
            const d = dist(c, first) || 1;
            end = this.nav.clipMove(x0, y0, first.x - ((first.x - x0) / d) * 50, first.y - ((first.y - y0) / d) * 50, CHAMP_RADIUS);
          }
        }
        c.x = end.x; c.y = end.y; c._order = null; c._nav = null;
        if (sk.invisMs > 0) c._stealthUntil = t + sk.invisMs;
        if (sk.untarget) this._untargetFor(c, sk.untarget.ms); // starts with the move; offline dashes are instant so total = ms
        fx({ k: 'dash', sid: c.id, slot, x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(c.x), y1: Math.round(c.y), color: sk.color, ...(phased?.crossed ? { phase: 1 } : {}), ...(sk.untarget ? { ghost: 1 } : {}), ...B1.dashFx(sk) });
        if (sk.trail) {
          const tr = sk.trail, tp = { x: (x0 + c.x) / 2, y: (y0 + c.y) / 2 };
          const tick = Math.max(100, tr.tickMs || 500), dur = Math.max(tick, tr.duration || 3000);
          fx({ k: 'zone', sid: c.id, slot, x: Math.round(tp.x), y: Math.round(tp.y), r: tr.radius, ms: dur, tickMs: tick, color: sk.color });
          for (let k = 1; k * tick <= dur; k++) {
            this._timers.push([t + k * tick, () => {
              if (this.state.phase !== 'playing') return;
              for (const e of enemies((e) => dist(e, tp) <= tr.radius + this._radius(e))) {
                if (tr.dmg) this._damage(e, amt(tr.dmg), c, false, false, 'magic', { slot, kind: 'skill', label: sk?.name || '' });
                if (tr.slow && e.champ) { const sms1 = tr.slow.ms || 0; e.slowUntil = Math.max(e.slowUntil || 0, this.t + sms1); e.slowPct = Math.max(e.slowPct || 0, Math.round(tr.slow.pct * 100)); this._recordCcStat(c, e, sms1, 'slow'); }
              }
            }]);
          }
        }
        if (sk.dmg) for (const e of struck) hit(e, 0, { x: c.x, y: c.y });
        break;
      }
      case 'blink': {
        const x0 = c.x, y0 = c.y, tr0 = towardRange(sk.range);
        const p = this.nav.blinkLanding(x0, y0, tr0.x, tr0.y, CHAMP_RADIUS);
        c.x = p.x; c.y = p.y; c._order = null; c._nav = null;
        if (sk.invisMs > 0) c._stealthUntil = t + sk.invisMs;
        if (sk.untarget) this._untargetFor(c, sk.untarget.ms);
        fx({ k: 'blink', sid: c.id, slot, x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(c.x), y1: Math.round(c.y), ...(sk.untarget ? { ghost: 1 } : {}) });
        break;
      }
      case 'swap': {
        const reach = (sk.range || 600) + 40;
        const okAlly = (a) => a && a !== c && !a.dead && a.team === c.team && dist(a, c) <= reach;
        let ally = m.id ? this.state.champions.get(m.id) : null; // the client-chosen ally (targets:'ally') wins
        if (!okAlly(ally)) {
          ally = null;
          let best = 220;
          this.state.champions.forEach((a) => {
            if (!okAlly(a)) return;
            const d = Math.hypot(a.x - aimX, a.y - aimY);
            if (d <= best) { best = d; ally = a; }
          });
        }
        if (!ally || c.rootedUntil > t) { c[key] = 0; c.mana = Math.min(c.maxMana, c.mana + sk.mana); break; } // no ally, or rooted
        const cx = c.x, cy = c.y, ax = ally.x, ay = ally.y;
        c.x = ax; c.y = ay; c._order = null; c._nav = null;
        ally.x = cx; ally.y = cy; ally._order = null; ally._nav = null;
        this._suppressBroken(ally, 'teleport');
        fx({ k: 'blink', sid: c.id, slot, x0: Math.round(cx), y0: Math.round(cy), x1: Math.round(ax), y1: Math.round(ay) }); // one fx links both ends
        for (const a of [c, ally]) {
          if (sk.shield) this._grantShield(a, Math.round(amt(sk.shield)), t + (sk.duration || 3000), c, 'set');
          if (sk.buff) this._setBuff(a, slot, sk.buff, sk.duration || 3000);
        }
        fx({ k: 'buff', sid: c.id, slot, color: sk.color });
        break;
      }
      case 'self':
      case 'allies': {
        const group = sk.type === 'self' ? [c] : [...this.state.champions.values()].filter((a) => !a.dead && a.team === c.team && dist(a, c) <= sk.radius);
        for (const a of group) {
          if (sk.heal) this._healChamp(a, amt(sk.heal), c, false);
          if (sk.cleanse) this._cleanse(a); // batch 3 (Aide R)
          if (sk.hostSpellShieldMs > 0 && this.b3.hosted(a)) a._spellShieldUntil = Math.max(a._spellShieldUntil || 0, t + sk.hostSpellShieldMs);
          if (sk.shield) this._grantShield(a, Math.round(amt(sk.shield)), t + (sk.duration || 3000), c, 'set');
          if (sk.buff) this._setBuff(a, slot, sk.buff, sk.duration || 3000);
          if (sk.spellShieldMs > 0) a._spellShieldUntil = Math.max(a._spellShieldUntil || 0, t + sk.spellShieldMs);
          if (sk.reviveGuard) { a._reviveUntil = t + sk.reviveGuard.ms; a._reviveCfg = sk.reviveGuard; } // v6.1: armed until consumed / expired (tag cc:revive)
          if (sk.invisMs > 0 && a === c) a._stealthUntil = t + sk.invisMs;
          if (sk.stasis && a === c) { a._stasisUntil = t + sk.stasis.ms; a.stunnedUntil = Math.max(a.stunnedUntil || 0, t + sk.stasis.ms); a.rootedUntil = Math.max(a.rootedUntil || 0, t + sk.stasis.ms); }
        }
        if (sk.resetOnCast) for (const sl of sk.resetOnCast) c[`cd${sl.toUpperCase()}`] = 0; // Rush R: Pick Up Order is ready again
        if (sk.tipMul) c._tipMulUntil = t + (sk.tipMul.ms || 0);
        if (sk.heal) fx({ k: 'heal', sid: c.id, slot, x: Math.round(c.x), y: Math.round(c.y), r: sk.radius || 120, color: sk.color });
        fx({ k: 'buff', sid: c.id, slot, color: sk.color });
        break;
      }
      // ── v6 kit types (rules: docs/02_CHAMPIONS_AND_SKILLS.md [v6 numbering] section 4) ──
      case 'stance': {
        c._stance = nextStance(sk, c._stance);
        c._recast = {}; // a stance switch closes every open recast window
        if (sk.shield) this._grantShield(c, Math.round(amt(sk.shield)), t + (sk.duration || 3000), c, 'add');
        if (sk.buff) this._setBuff(c, slot, sk.buff, sk.duration || 3000);
        fx({ k: 'stance', sid: c.id, name: c._stance });
        // Stack: the toggle re-filters the owner's live portals
        for (const o of this._objs) if (o.kind === 'portal' && o.owner === c.id) { o.filter = c._stance === 'allies' ? 'allies' : 'open'; fx({ k: 'objUpd', oid: o.oid, filter: o.filter }); }
        break;
      }
      case 'shadow': {
        if (sk.shadow?.mode === 'place') {
          const tr = towardRange(sk.range), p = this.nav.blinkLanding(c.x, c.y, tr.x, tr.y, CHAMP_RADIUS);
          this._shadowSet(c, p.x, p.y, sk.shadow.ms || 6000);
        } else { // swap
          const sh = c._shadow, cx = c.x, cy = c.y;
          if (!sh || sh.until <= t) { c[key] = 0; c.mana = Math.min(c.maxMana, c.mana + sk.mana); break; }
          const p = this.nav.nearestFree(sh.x, sh.y, CHAMP_RADIUS);
          c.x = p.x; c.y = p.y; c._order = null; c._nav = null;
          sh.x = cx; sh.y = cy; // the shadow keeps its remaining time
          if (sk.invisMs > 0) c._stealthUntil = t + sk.invisMs;
          if (sk.buff) this._setBuff(c, slot, sk.buff, sk.duration || 1500);
          fx({ k: 'blink', sid: c.id, slot, x0: Math.round(cx), y0: Math.round(cy), x1: Math.round(c.x), y1: Math.round(c.y), shadow: true });
          fx({ k: 'shadow', sid: c.id, x: Math.round(sh.x), y: Math.round(sh.y), ms: Math.max(0, sh.until - t) });
        }
        break;
      }
      case 'tether': {
        const ally = this._allyFor(c, sk, m, false);
        if (!ally) { c[key] = 0; c.mana = Math.min(c.maxMana, c.mana + sk.mana); break; }
        if (c._tether) this._tetherEnd(c);
        const tp = sk.tether, tid = `th_${++this._uid}`;
        c._tether = { tid, to: ally.id, until: t + tp.durationMs, next: t + Math.max(K.TETHER_MIN_TICK_MS, tp.tickMs), spec: sk, amount: amt(tp.heal), shieldAmt: tp.shield ? amt(tp.shield) : 0 };
        fx({ k: 'tether', tid, sid: c.id, to: ally.id, ms: tp.durationMs, color: sk.color });
        break;
      }
      case 'link': {
        const pr = this._linkPair(c, sk, m);
        if (!pr) { c[key] = 0; c.mana = Math.min(c.maxMana, c.mana + sk.mana); break; }
        const lp = sk.link;
        if (c._linkOwn) this._linkEnd(c._linkOwn);
        const rec = { lid: `lk_${++this._uid}`, a: pr.a.id, b: pr.b.id, owner: c.id, until: t + lp.ms, sharePct: lp.sharePct, breakRange: lp.breakRange, fxAt: 0 };
        c._linkOwn = rec;
        for (const e of [pr.a, pr.b]) { if (e._link && e._link !== rec) e._link = null; e._link = rec; }
        for (const e of [pr.a, pr.b]) this._healChamp(e, amt(lp.heal), c, true);
        fx({ k: 'link', lid: rec.lid, a: pr.a.id, b: pr.b.id, ms: lp.ms, color: sk.color });
        break;
      }
      case 'echo': {
        const ep = sk.echo;
        c._echo = { until: t + ep.armMs, delayMs: ep.delayMs, mulPct: ep.mulPct, exclude: ep.exclude || [] };
        fx({ k: 'echo', sid: c.id, ms: ep.armMs });
        break;
      }
      case 'timebox': {
        const tb = sk.timebox;
        c._tbox = { until: t + tb.ms, spent: {}, exclude: tb.exclude || [], refundPct: tb.refundPct };
        if (tb.buff) this._setBuff(c, slot, tb.buff, tb.ms);
        fx({ k: 'timebox', sid: c.id, ms: tb.ms });
        break;
      }
      case 'pickup': {
        c._pkg = { since: t, dist: 0, lx: c.x, ly: c.y };
        this._recalc(c, false);
        fx({ k: 'pkg', sid: c.id, on: true, tip: Math.round(this._pkgTip(c) * 100) });
        break;
      }
      default: { const h = KIT_HANDLERS[sk.type]; if (h) this[h](ctx, dispatch); break; } // v6.1: a new primitive = one KIT_HANDLERS entry + one method
    } };
    if (sk.self && SELF_TYPES.has(sk.type)) this._applySelf(ctx, sk.self); // v6.1: self{} lands at CAST START, before any delay
    if (sk.untarget && sk.type !== 'dash' && sk.type !== 'blink') this._untargetFor(c, sk.untarget.ms); // movement skills start it with the move
    if (!B1.pre(this, ctx, sk)) dispatch();
    B1.post(this, ctx, sk, m);
    if (sk.resetOnCast && sk.type !== 'allies' && sk.type !== 'self') for (const sl of sk.resetOnCast) c[`cd${sl.toUpperCase()}`] = 0; // Ticket R resets Raise Ticket
    B2.b2PostCast(this, ctx, freeCast); // batch 2: budget, CV, Land, Hot Migration, Pattern Reuse
    // v6 post-cast: Brew mix, Model/Swipe shield per spent unit
    if (sk.addMix && def.kit?.mix) {
      c._mix.push(sk.addMix);
      while (c._mix.length > def.kit.mix.max) c._mix.shift();
      c._mixAt = t;
    }
    if (spendUnits > 0 && spend.per?.shield) {
      this._grantShield(c, Math.round(amt(scaleAmt(spend.per.shield, spendUnits))), t + (sk.duration || 3000), c, 'add');
    }
  }

  _b2Charge(ctx) { B2.startCharge(this, ctx); }
  _b2Flight(ctx) { B2.startFlight(this, ctx); }

  // ───────────────────────── v3: summoner spells (rough mirror of the server) ─────────────────────────
  /** May a `targets: 'enemyChamp'` skill hit `e`? (Story Mode 2.0 lets it hit bugs and nests.) */
  _champTargetOk(e) { return !!(e.champ || e.kind === 'dummy'); }

  /** Healing multiplier (Escalate / ignite & Grievous Wounds cut healing). */
  _healMul(c) {
    let cut = (c._grievousUntil || 0) > this.t ? 0.4 : 0;
    if (c._ignite && c._ignite.until > this.t) cut = Math.max(cut, SPELLS.ignite.healCut || 0);
    return 1 - Math.max(0, Math.min(1, cut));
  }

  /** `spell {slot:'d'|'f', x, y, id?}` — returns true if it went off. */
  _spell(c, m) {
    const slot = m?.slot === 'f' ? 'F' : m?.slot === 'd' ? 'D' : null;
    if (!slot || this.state.phase !== 'playing') return false;
    const t = this.t, sp = SPELLS[c['spell' + slot]];
    this._tickSpellCharges(c, t);
    if (!sp || c.dead || c.stunnedUntil > t || this._noSpell(c, t) || c[`cd${slot}`] > t) return false;
    if (sp.maxCharges > 1 && (c[`charges${slot}`] || 0) <= 0) return false;
    if (m.id && this._hiddenFrom(this._ent(m.id), c.team)) return false;
    if (B1.denyFlash(this, c, sp, m)) return false; // grounded: Flash is denied
    if (sp.kind !== 'blink' && sp.kind !== 'heal') this._reveal(c);
    const lvAmt = (spec) => R.scaledAmount(spec, c.level, 0, 0);
    let x0 = c.x, y0 = c.y;
    const fx = (x1, y1) => this.emit('fx', { k: 'spell', sid: c.id, spell: sp.id, x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(x1), y1: Math.round(y1) });
    switch (sp.kind) {
      case 'blink': {
        if (c.rootedUntil > t || c._dispUntil > t || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return false;
        const dx = m.x - c.x, dy = m.y - c.y, d = Math.hypot(dx, dy) || 1, r = Math.min(d, sp.range);
        const aim = this.world.clampToMap(c.x + (dx / d) * r, c.y + (dy / d) * r);
        const p = this.nav.blinkLanding(c.x, c.y, aim.x, aim.y, CHAMP_RADIUS); // crosses thin walls cleanly
        x0 = c.x; y0 = c.y;
        c.x = p.x; c.y = p.y; c._order = null; c._nav = null;
        this._placePet(c);
        fx(p.x, p.y);
        break;
      }
      case 'heal': {
        let ally = null, worst = 1;
        this.state.champions.forEach((a) => {
          if (a === c || a.dead || a.team !== c.team || dist(a, c) > sp.radius) return;
          const f = a.hp / Math.max(1, a.maxHp);
          if (f < worst) { worst = f; ally = a; }
        });
        for (const a of ally ? [c, ally] : [c]) {
          this._healChamp(a, lvAmt(sp.heal), c, true);
          a._spMsUntil = t + sp.ms; a._spMsPct = sp.msPct;
        }
        fx(ally ? ally.x : c.x, ally ? ally.y : c.y);
        break;
      }
      case 'haste': c._ghostUntil = t + sp.ms; c._spMsUntil = t + sp.ms; c._spMsPct = sp.msPct; fx(c.x, c.y); break;
      case 'shield': this._grantShield(c, Math.round(lvAmt(sp.shield)), t + sp.ms, c, 'max'); fx(c.x, c.y); break;
      case 'dot': {
        const e = this._ent(m.id);
        if (!e || !e.champ || e.dead || e.team === c.team || dist(c, e) > sp.range + CHAMP_RADIUS) return false;
        const ticks = Math.max(1, Math.round(sp.ms / 500));
        e._ignite = { until: t + sp.ms, next: t + 500, tick: lvAmt(sp.dmg) / ticks, src: c.id };
        if (e.champ) {
          if (!e._damagers) e._damagers = new Map();
          e._damagers.set(c.id, t);
        }
        c._lastChampHit = { id: e.id, t };
        fx(e.x, e.y);
        break;
      }
      case 'smite': {
        const e = this._ent(m.id);
        const monster = !!e && !e.champ && e.alive && e.team === 'neutral' && (!!e.campId || !!R.EPICS[e.kind]);
        const minion = !!e && !e.champ && e.alive && (!!R.MINIONS[e.kind] || e.kind === 'siege_bot') && e.team !== c.team;
        if (!(monster || minion) || e.kind === 'pet' || dist(c, e) > sp.range + this._radius(e)) return false;
        fx(e.x, e.y);
        this._damage(e, lvAmt(sp.dmg), c, false, true, 'true', { slot: 'spell', kind: 'skill', label: 'Kill -9' });
        if (monster) this._healChamp(c, c.maxHp * (sp.healSelf || 0), c, true);
        break;
      }
      default: return false;
    }
    this._clearUndo(c);
    const augMul = c.augments?.includes('flash_cache') ? 0.8 : 1;
    const scaledCdMs = spellCooldownMs(sp, c.level, augMul);
    if (this.noCd && c.id === this.localId) {
      c[`cd${slot}`] = 0;
      c[`charges${slot}`] = spellInitialCharges(sp.id);
      c[`_spellRech${slot}`] = 0;
      c[`_spellCastCd${slot}`] = 0;
    } else if (sp.maxCharges > 1) {
      const nextChg = Math.max(0, (c[`charges${slot}`] ?? sp.maxCharges) - 1);
      c[`charges${slot}`] = nextChg;
      if (!c[`_spellRech${slot}`]) c[`_spellRech${slot}`] = t + scaledCdMs;
      const castCdAt = t + Math.round((sp.castCd || 10) * 1000 * augMul);
      c[`_spellCastCd${slot}`] = castCdAt;
      c[`cd${slot}`] = nextChg > 0 ? castCdAt : Math.max(castCdAt, c[`_spellRech${slot}`]);
    } else {
      c[`cd${slot}`] = t + scaledCdMs;
    }
    if (c.augments?.includes('flash_cache')) {
      c._spMsUntil = Math.max(c._spMsUntil || 0, t + 2000);
      c._spMsPct = Math.max(c._spMsPct || 0, 0.25);
      this._recalc(c, false);
    }
    this._cancelRecall(c);
    return true;
  }

  /** Bots: rough, sensible summoner spell use. Returns true if the bot's think tick is used up. */
  _botSpells(c) {
    const t = this.t, f = this.world.fountain[c.team];
    const ready = (id) => {
      for (const K of ['D', 'F']) if (c['spell' + K] === id && c['cd' + K] <= t) return K.toLowerCase();
      return null;
    };
    const low = c.hp < c.maxHp * 0.3;
    const foe = this._nearestEnemy(c, 700, true);
    const foeChamp = foe && foe.champ ? foe : null;
    let sl;
    if (low && foeChamp && (sl = ready('barrier'))) this._spell(c, { slot: sl, x: c.x, y: c.y });
    if (low && (sl = ready('heal'))) this._spell(c, { slot: sl, x: c.x, y: c.y });
    if (low && foeChamp && dist(c, foeChamp) < 400 && (sl = ready('flash'))) {
      const dx = f.x - c.x, dy = f.y - c.y, d = Math.hypot(dx, dy) || 1;
      if (this._spell(c, { slot: sl, x: c.x + (dx / d) * 420, y: c.y + (dy / d) * 420 })) { c._order = { type: 'move', x: f.x, y: f.y }; c.targetId = ''; return true; }
    }
    if (low && foeChamp && (sl = ready('ghost'))) this._spell(c, { slot: sl, x: c.x, y: c.y });
    if (foeChamp && foeChamp.hp < foeChamp.maxHp * 0.3 && dist(c, foeChamp) <= SPELLS.ignite.range && (sl = ready('ignite'))) {
      this._spell(c, { slot: sl, x: foeChamp.x, y: foeChamp.y, id: foeChamp.id });
    }
    if ((sl = ready('smite'))) {
      const dmg = R.scaledAmount(SPELLS.smite.dmg, c.level, 0, 0);
      let best = null;
      this.state.units.forEach((u) => {
        if (!u.alive || u.team !== 'neutral' || dist(c, u) > SPELLS.smite.range) return;
        if (u.hp <= dmg && (!best || u.maxHp > best.maxHp)) best = u;
      });
      if (best) this._spell(c, { slot: sl, x: best.x, y: best.y, id: best.id });
    }
    return false;
  }
}
