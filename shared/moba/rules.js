// shared/moba/rules.js — Team Mode (office MOBA) tunables.
// Imported by BOTH the server (server/rooms/TeamRoom.js) and the client
// (src/scenes/TeamModeScene.js), so numbers shown in the UI always match the
// simulation. Pure data + pure helpers only — no imports, no side effects.

export const TEAM_SIZE = 5;                 // 5v5; bots fill empty slots
export const TEAMS = ['blue', 'red'];
export const TEAM_INFO = {
  blue: { name: 'Startup',  emoji: '🚀', color: 0x39c2ff, css: '#39c2ff' },
  red:  { name: 'MegaCorp', emoji: '🏢', color: 0xff5e5e, css: '#ff5e5e' },
};

// ── Match flow ──
// Pass 2 RP-06 (player request: "wait longer for players"): the queue waits LOBBY_MS from the first
// human join; every later join pushes the start to ≥ LOBBY_JOIN_EXTEND_MS away (never past
// LOBBY_MAX_MS from the first join). START NOW = ready: the match starts once EVERY queued human is
// ready (alone = right away). A full queue (10 humans) starts LOBBY_FULL_MS later.
export const LOBBY_MS = 30000;
export const LOBBY_JOIN_EXTEND_MS = 10000;
export const LOBBY_MAX_MS = 45000;
export const LOBBY_FULL_MS = 3000;
export const LOBBY_SOLO_MS = LOBBY_MS;      // back-compat name (EP-19 had a 3 s solo start)
// v3 match flow: lobby (queue) → select (champion select) → loading → playing → ended.
export const SELECT_MS = 30000;             // champion select timer (humans auto-lock their hover / a random free champ)
export const SELECT_BOT_PICK_MS = [1000, 3000];  // EP-19 r2: bots lock fast (was 3–22 s → 1.5–6 s → 1–3 s)
export const SELECT_ALL_LOCKED_MS = 1500;   // everyone locked → select ends this soon after (was 3 s)
export const LOADING_MS = 2500;             // loading screen (10 champions) before playing (was 4 s)
export const PICK_RATE_MS = 150;            // min interval between accepted pick / spells messages
export const END_LINGER_MS = 20000;         // victory screen before the room closes
export const TICK_MS = 50;                  // 20 Hz simulation

// ── Leveling (1–18, 5+5+5+3 = 18 skill ranks) ──
export const MAX_LEVEL = 18;
// Cumulative XP to reach level i+1 (index 0 = level 1).
export const XP_TABLE = [
  0, 280, 660, 1140, 1720, 2400, 3180, 4060, 5040,
  6120, 7300, 8580, 9960, 11440, 13020, 14700, 16480, 18360,
];
export const ULT_UNLOCK_LEVEL = 6;          // R unlocks at level 6
export function levelForXp(xp) {
  let lv = 1;
  for (let i = 0; i < XP_TABLE.length; i++) if (xp >= XP_TABLE[i]) lv = i + 1;
  return Math.min(MAX_LEVEL, lv);
}

// ── Economy ──
export const START_GOLD = 500;
export const PASSIVE_GOLD_PER_SEC = 2.4;    // starts at 0:30
export const PASSIVE_GOLD_DELAY_MS = 30000;
export const KILL_GOLD = 300;               // champion kill (0-death streak base)
export const FEEDER_KILL_GOLD = [300, 260, 220, 170, 130, 100]; // gold decay on consecutive deaths without kill/assist
/** Base champion kill gold after consecutive-death decay (resets on kill or assist). */
export function killBaseGold(deathStreak) {
  const d = Math.max(0, Math.floor(deathStreak || 0));
  return FEEDER_KILL_GOLD[Math.min(FEEDER_KILL_GOLD.length - 1, d)];
}
export const ASSIST_GOLD = 150;             // split between assisters
export const FIRST_BLOOD_BONUS = 100;
export const SHUTDOWN_BOUNTY_MIN_STREAK = 3;
export const SHUTDOWN_BOUNTY_CAP = 700;
export const OBJECTIVE_BOUNTY_DEFICIT = 3500; // team gold deficit threshold to activate objective bounties
export const OBJECTIVE_BOUNTY_TOWER = 150;    // bonus gold per member on tower destruction while trailing
export const OBJECTIVE_BOUNTY_EPIC = 200;     // bonus gold per member on epic kill while trailing
/** Comeback objective bounty per team member when trailing by >= OBJECTIVE_BOUNTY_DEFICIT. */
export function teamObjectiveBountyGold(kind, teamGold, enemyGold) {
  if ((enemyGold || 0) - (teamGold || 0) < OBJECTIVE_BOUNTY_DEFICIT) return 0;
  return kind === 'epic' ? OBJECTIVE_BOUNTY_EPIC : OBJECTIVE_BOUNTY_TOWER;
}

/**
 * Shutdown bonus gold awarded on top of KILL_GOLD (300g) when ending a champion's
 * 3+ kill streak. Displayed identically on overhead nameplates, scoreboards, and kill feed.
 *   streak 0..2 ->   0g (no badge)
 *   streak 3    -> 300g (+300g badge; 600g total kill gold)
 *   streak 4    -> 450g (+450g badge; 750g total kill gold)
 *   streak 5    -> 600g (+600g badge; 900g total kill gold)
 *   streak 6+   -> 700g (+700g badge cap; 1000g total kill gold)
 */
export function shutdownBountyGold(streak) {
  const s = Math.max(0, Math.floor(streak || 0));
  if (s < SHUTDOWN_BOUNTY_MIN_STREAK) return 0;
  if (s === 3) return 300;
  if (s === 4) return 450;
  if (s === 5) return 600;
  return SHUTDOWN_BOUNTY_CAP;
}

/** Comeback shutdown bounty bonus alias used by simulation callers. */
export function bountyBonus(streak) {
  return shutdownBountyGold(streak);
}
export const TOWER_GOLD_TEAM = 120;         // to every member of the destroying team
export const ASSIST_WINDOW_MS = 10000;      // damage within this window = assist
export const XP_SHARE_RADIUS = 1300;        // champions this close to a dying unit share its XP
export const KILL_XP_BASE = 140;            // + 30 × victim level
export const KILL_XP_PER_VICTIM_LEVEL = 30;
export const CATCHUP_XP_PER_LEVEL = 0.15;   // +15% kill XP per level behind victim
export const CATCHUP_XP_CAP = 0.60;         // capped at +60%
/** Catch-up kill XP multiplier for an earner trailing the victim's level. */
export function catchupKillXpMul(earnerLevel, victimLevel) {
  const behind = Math.max(0, Math.floor(victimLevel || 1) - Math.floor(earnerLevel || 1));
  return 1 + Math.min(CATCHUP_XP_CAP, behind * CATCHUP_XP_PER_LEVEL);
}

// ── Death / respawn / base ──
export function respawnMs(level) { return Math.round((5 + 1.6 * level) * 1000); } // L1 6.6 s … L12 24 s
export const RECALL_MS = 4000;              // channel; interrupted by damage or moving/casting
export const FOUNTAIN_RADIUS = 520;         // shop + heal zone
export const FOUNTAIN_HEAL_PER_SEC = 0.12;  // × max HP / s
export const FOUNTAIN_MANA_PER_SEC = 0.15;  // × max mana / s
export const FOUNTAIN_LASER_DPS = 1200;     // lethal true damage/s to ENEMY champions inside the enemy fountain
export const SHOP_ONLY_IN_FOUNTAIN = true;  // or while dead
export const INVENTORY_SLOTS = 6;
// Pass 2 RP-07: selling (same place rules as buying — in your fountain or while dead).
export const SELL_REFUND_PCT = 0.75;        // every item loses 25 % when sold (no free undo window)
export const SELL_UNDO_MS = 0;              // kept for importers; 0 = the old 100 % undo is removed
export function sellValue(cost, boughtAt, now) {
  if (!(cost > 0)) return 0;
  return Math.floor(cost * SELL_REFUND_PCT);
}

// ── Combat ──
export function damageAfterResist(raw, resist, shredPct = 0, penPct = 0) {
  const r = Math.max(0, resist || 0);
  const afterShred = r * (1 - Math.max(0, Math.min(0.6, shredPct || 0)));
  const afterPen = afterShred * (1 - Math.max(0, Math.min(0.6, penPct || 0)));
  const eff = r <= 0 ? 0 : Math.max(r * 0.4, afterPen);
  return raw * 100 / (100 + eff);
}
export function damageAfterArmor(raw, armor, penPct = 0, shredPct = 0) {
  return damageAfterResist(raw, armor, shredPct, penPct);
}
export const CC_DR_WINDOW_MS = 4000;
export const CC_DR_MUL = [1, 0.5, 0.25];
export const CC_IMMUNE_AFTER = 3;           // trigger Hard CC immunity after 3 applications within CC_DR_WINDOW_MS
export const CC_IMMUNE_MS = 2000;           // 2.0s immunity to stun / root / wallStun after 3rd Hard CC resolves

/** Compute Diminishing Returns duration for Hard CC (root, stun, wallStun) and trigger chain immunity. */
export function applyHardCcDuration(target, baseMs, now) {
  if (!target || !(baseMs > 0)) return 0;
  if ((target._ccImmuneUntil || 0) > now) return 0;
  if ((target._ccChainUntil || 0) > now) {
    target._ccChainCount = (target._ccChainCount || 1) + 1;
  } else {
    target._ccChainCount = 1;
  }
  target._ccChainUntil = now + CC_DR_WINDOW_MS;
  const idx = Math.min(CC_DR_MUL.length - 1, target._ccChainCount - 1);
  const dur = Math.round(baseMs * CC_DR_MUL[idx]);
  if (target._ccChainCount >= CC_IMMUNE_AFTER) {
    target._ccImmuneUntil = now + dur + CC_IMMUNE_MS;
    target._ccChainCount = 0;
    target._ccChainUntil = 0;
  }
  return dur;
}
export const VISION_RADIUS = {
  champ: 1150,
  tower: 850,
  inhib: 750,
  core: 1050,
  minion: 650,
  ward: 750,
};
export const WARD = { durationMs: 45000, cdMs: 90000, sightRadius: VISION_RADIUS.ward, castRange: 550, maxActivePerPlayer: 2, hp: 3, gold: 30, xp: 30 };
export const OUT_OF_COMBAT_MS = 6000;       // regen boost after this long without damage
export const HP_REGEN_PCT_PER_SEC = 0.006;  // × max HP / s (×4 out of combat)
export const MANA_REGEN_PCT_PER_SEC = 0.012;
export const MOVE_ORDER_RATE_MS = 50;       // min interval between accepted `order`s
export const CAST_RATE_MS = 50;             // min interval between accepted `cast`s (1 tick so combos never stall)
export const TARGET_CAST_SLACK = 30;        // extra slack for point-and-click target skills (shared by server & client)
export const ATTACK_MOVE_CHAMP_BIAS = 35;   // px priority bias for enemy champions over minions on attack-move

// ── Minions — each team ships a squad of office robots at the other's server ──
// v2: robots instead of bugs. `sprite` keys are procedural textures made by the
// client (src/entities/moba/looks.js → ensureMobaLooks); `fallback` is the old
// bug PNG used if a texture is missing. `name` is shown in tooltips/kill feed.
export const WAVE_FIRST_MS = 20000;         // first wave at 0:20
export const WAVE_EVERY_MS = 30000;
export const SIEGE_EVERY_N_WAVES = 3;
export const WAVE_COMPOSITION = ['melee', 'melee', 'melee', 'ranged', 'ranged', 'ranged'];
export const MINION_GROWTH_PER_WAVE = 0.025; // +2.5% linear hp/dmg per wave
export const MINION_GROWTH_MAX = 1.85;       // hard cap (~wave 35 / 17:30) so late waves remain clearable
export const NEARBY_MINION_GOLD_PCT = 0.25;  // ambient gold to lowest-gold nearby ally when a teammate last-hits a lane minion
export const MINIONS = {
  melee:  { sprite: 'bot-vacuum', fallback: 'bug-ladybug', name: 'Robo-Vacuum', hp: 460, dmg: 14, range: 70,  atkMs: 1250, speed: 170, gold: 21, xp: 60, size: 46 },
  ranged: { sprite: 'bot-project', fallback: 'bug-null', name: 'Project Bot', hp: 300, dmg: 24, range: 330, atkMs: 1550, speed: 170, gold: 15, xp: 30, size: 42 },
  siege:  { sprite: 'bot-printer', fallback: 'bug-robot', name: 'Printer Tank', hp: 950, dmg: 42, range: 320, atkMs: 2000, speed: 170, gold: 60, xp: 92, size: 60 },
  super:  {
    sprite: 'bot-prod-mech', fallback: 'bug-robot', name: 'Production Mech',
    hp: 1650, armor: 80, mr: 0, dmg: 190, range: 85, atkMs: 1200, speed: 190, gold: 90, xp: 97, size: 72,
    auraRadius: 500, auraDmgPct: 0.25, auraArmor: 20,
  },
};

/**
 * Deterministic lane wave composition shared by TeamRoom and OfflineSim.
 * - Normal wave: 3 melee + 3 ranged (+1 siege every SIEGE_EVERY_N_WAVES).
 * - Lane enemy Inhibitor down (1 or 2 total down): 1 Production Super Minion leads the wave (replaces siege).
 * - All 3 enemy Inhibitors down: 2 Production Super Minions lead every lane's wave.
 */
export function buildWaveKinds(waveNo, laneInhibDown, allInhibsDown) {
  if (allInhibsDown) return ['super', 'super', ...WAVE_COMPOSITION];
  if (laneInhibDown) return ['super', ...WAVE_COMPOSITION];
  const siege = (waveNo > 0) && (waveNo % SIEGE_EVERY_N_WAVES === 0);
  return siege ? [...WAVE_COMPOSITION, 'siege'] : [...WAVE_COMPOSITION];
}
export const MINION_AGGRO_RANGE = 520;

// ── Structures ──
// Ranged auto-attacks + tower shots land after travel time at this speed (the
// client animates its projectiles with the same number).
export const ATK_PROJ_SPEED = 1500;

// Tower reach on a champion = range + champ radius (30); a champion's reach on
// a tower = its range + tower radius (70) + slack — so range must exceed the
// longest champion range (500) + ~40 or ranged champions siege for free.
export const TOWER = {
  range: 600, atkMs: 1000, dmgChamp: 155, dmgChampByTier: { 1: 155, 2: 195, 3: 260 }, dmgChampRampPct: 0.25, // +25 % per consecutive hit on the same champ
  dmgMinionPctMaxHp: 0.28, dmgSiegeBotPctMaxHp: 0.10, dmgSuperPctMaxHp: 0.08, armor: 40,
  hp: { 1: 2100, 2: 2500, 3: 2900 },  // tier 1 outer, 2 inner, 3 high-ground core firewall
  tier3RespawnMs: 0,                  // T3 Firewalls stay down permanently; Deploy Gate Inhibitors own the 5-min respawn loop
};
export const INHIBITOR = {
  hp: 4000,
  armor: 20,
  regenPerSec: 15,         // passive out-of-combat repair while alive and damaged
  regenDelayMs: 5000,      // ms after taking damage before regen resumes
  respawnMs: 300000,       // 5:00 (300s) authoritative respawn timer
  warnBeforeMs: 15000,     // 15s pre-respawn announcer warning
  goldTeam: 50,            // global gold to every member of destroying team
  goldKiller: 50,          // bonus last-hit gold to destroying champion
  sightRadius: 750,        // base vision radius while standing
};
export const CORE = {
  hp: 5000, armor: 30,
  range: 640, atkMs: 950, dmgChamp: 300, dmgChampRampPct: 0.25, dmgMinionPctMaxHp: 0.32, dmgSiegeBotPctMaxHp: 0.10, dmgSuperPctMaxHp: 0.08,
};
// Structure damage taken without allied minions nearby is reduced ("backdoor" guard).
export const BACKDOOR_RADIUS = 700;
export const BACKDOOR_DAMAGE_MUL = 0.4;
// "Crunch Time" — long games must end: from CRUNCH_MS on, structures take ×CRUNCH_STRUCT_MUL
// damage and the backdoor guard is off (bots-only sims had 45-min stalemates at an open core).
export const CRUNCH_MS = 30 * 60000;
export const CRUNCH_STRUCT_MUL = 2;

// -- Outer Turret Plating ("Firewall Plating", 0:00-10:00) --
export const TURRET_PLATES = 5;
export const TURRET_PLATE_END_MS = 600000;        // 10:00 match time
export const TURRET_PLATE_GOLD = 125;             // local gold split per broken plate
export const TURRET_PLATE_SHARE_RADIUS = 1200;    // px around tower for local gold share
export const TURRET_PLATE_RESIST_PER_LOST = 25;   // bonus armor per broken plate until 10:00

/**
 * Remaining Firewall Plates (0..TURRET_PLATES) for a structure at matchMs.
 * Pure deterministic function of existing TeamStructure fields (zero schema changes).
 */
export function turretPlatesRemaining(struct, matchMs) {
  if (!struct || !struct.alive || struct.kind !== 'tower' || struct.tier !== 1) return 0;
  if ((matchMs || 0) >= TURRET_PLATE_END_MS) return 0;
  const maxHp = Math.max(1, struct.maxHp || TOWER.hp[1]);
  const hp = Math.max(0, struct.hp || 0);
  if (hp <= 0) return 0;
  return Math.min(TURRET_PLATES, Math.ceil((hp / maxHp) * TURRET_PLATES));
}

// ── Jungle ("legacy code" zones) + river objectives ──
// v2: each camp size has a list of `variants`; a camp picks one by its map id
// (see campVariant: top jungle = robots, bot jungle = bugs; mirrored camps match).
//   variant { sprite, fallback, name } — render + names only, stats are per size.
export const CAMPS = {
  small:  { sprite: 'bot-drone', fallback: 'bug-ladybug', name: 'Coffee Drones',
            variants: [{ sprite: 'bot-drone', fallback: 'bug-ladybug', name: 'Coffee Drones' }, { sprite: 'bug-ladybug', fallback: 'bug-ladybug', name: 'Loose Bugs' }],
            count: 3, hp: 320,  dmg: 16, atkMs: 1300, gold: 15, xp: 40,  respawnMs: 60000,  size: 44 },
  medium: { sprite: 'bot-shredder', fallback: 'bug-beetle', name: 'Shredder Bots',
            variants: [{ sprite: 'bot-shredder', fallback: 'bug-beetle', name: 'Shredder Bots' }, { sprite: 'bug-beetle', fallback: 'bug-beetle', name: 'Legacy Beetles' }],
            count: 2, hp: 720,  dmg: 28, atkMs: 1400, gold: 40, xp: 90,  respawnMs: 75000,  size: 54 },
  big:    { sprite: 'bot-mainframe', fallback: 'bug-robot', name: 'Legacy Mainframe',
            variants: [{ sprite: 'bot-mainframe', fallback: 'bug-robot', name: 'Legacy Mainframe' }, { sprite: 'bot-mainframe', fallback: 'bug-robot', name: 'Legacy Mainframe' }],
            count: 1, hp: 1500, dmg: 48, atkMs: 1600, gold: 110, xp: 200, respawnMs: 90000, size: 72 },
};
export const CAMP_LEASH_RADIUS = 620;       // monsters reset if pulled further than this
export const EPICS = {
  golden: {
    sprite: 'bug-ladybug', tint: 0xffd700, hp: 2600, dmg: 40, atkMs: 1300, size: 80,
    firstSpawnMs: 180000, respawnMs: 150000, teamGold: 200, xp: 300,
    pit: 'golden',
    title: "THE CEO'S GOLDEN BUG",
    reward: '+200 team gold + 1 Sprint Stack (4 = Release Soul)',
  },
  herald: {
    sprite: 'bot-ci-runner', tint: 0xff9800, hp: 3600, dmg: 78, atkMs: 1550, size: 112,
    firstSpawnMs: 360000,    // 6:00 match time
    despawnMs: 780000,       // 13:00 hard handover window to THE DEADLINE
    combatGraceMs: 15000,    // max 15s grace (13:15 hard cutoff) if actively engaged at 13:00
    respawnMs: 0,            // single-spawn objective per match
    teamGold: 150, xp: 350,
    pit: 'deadline',         // shares upper river pit { x: 1995, y: 1645 }
    title: 'CI RUNNER',
    reward: '+150 team gold + deploys CI Runner Siege Bot in nearest lane',
  },
  deadline: {
    sprite: 'boss-deadline', hp: 4500, dmg: 110, atkMs: 1700, size: 150,
    firstSpawnMs: 780000,    // 13:00 match time (replaces CI Runner in upper pit)
    respawnMs: 240000, teamGold: 100, xp: 400,
    pit: 'deadline',
    buff: {
      id: 'deadline',
      ms: 90000,
      structDmgPct: 0.2,
      minionBuffPct: 0.4,
      bonusAd: 25,
      bonusAp: 40,
      recallMs: 2000,
      minionAuraRadius: 900,
      minionDmgPct: 0.4,
      minionResistPct: 0.4,
      minionRangeBonus: 150,
      lostOnDeath: true,
    },
    title: 'THE DEADLINE',
    reward: '+25 AD, +40 AP, 2.0s Recall & empowered nearby siege minions for 90s (lost on death)',
  },
};

export const CI_BOT = {
  sprite: 'bot-ci-runner',
  name: 'CI Runner Siege Bot',
  hp: 2600,                   // scaled by campScaleAt(matchMs, true).hpMul at deploy time
  armor: 25,
  dmg: 95,                    // standard melee hit damage vs minions / champs / structures
  atkMs: 1600,
  range: 100,
  speed: 195,
  radius: 42,
  size: 108,
  gold: 100,                  // kill bounty for enemy champion who destroys the Siege Bot
  xp: 150,
  chargeRange: 420,           // triggers ramming charge when vulnerable enemy tower is < 420 px
  chargeWindupMs: 700,        // telegraph lock before dashing
  chargeDashSpeed: 780,       // px/s dash into tower
  chargeCdMs: 4500,           // cooldown between charges
  slamBaseDmg: 450,           // true damage base on tower slam
  slamTowerMaxHpPct: 0.18,    // + 18% of target tower's maxHp (true damage, ignores backdoor guard)
  slamSelfHpCostPct: 0.40,    // Siege Bot loses 40% of its own maxHp per slam (caps at 2 slams)
  slamSplashRadius: 220,      // enemy champions inside 220 px of tower impact take splash + knockback
  slamSplashDmg: 120,
  slamKnockbackPx: 220,
};

// -- Golden Bug Sprint Stacks & Release Soul --
export const SPRINT_MAX_STACKS = 4;
export const SPRINT_TIERS = [
  { stack: 1, id: 'build_speed',     name: 'Build Speed',     short: '+6% AS / +6% CDR',      asPct: 0.06, hastePct: 0.06 },
  { stack: 2, id: 'cloud_scale',     name: 'Cloud Scale',     short: '+8% AD / +8% AP',       adPct: 0.08, apPct: 0.08 },
  { stack: 3, id: 'firewall_harden', name: 'Firewall Harden', short: '+10% Armor / +10% MR',  armorPct: 0.10, mrPct: 0.10 },
  { stack: 4, id: 'hotfix_regen',    name: 'Hotfix Regen',    short: '+1.2% Max HP / 5s OOC', oocHpRegenPer5s: 0.012 },
];
export const RELEASE_SOUL = {
  stacksRequired: 4,
  id: 'releaseSoul',
  name: 'Release Soul',
  cdMs: 4000,
  baseDmg: 65,
  perLevel: 8,
  adRatio: 0.18,
  apRatio: 0.22,
  msPct: 0.15,
  msDurMs: 1500,
  desc: 'Every 4s, damaging an enemy champion deals adaptive burst damage and grants +15% Move Speed for 1.5s.',
};

/**
 * Cumulative stat bonuses for a team's Golden Bug sprint stack count (0..4).
 * Pure helper shared by TeamRoom, OfflineSim, and HUD tooltips.
 */
export function sprintBonusesFor(stacks) {
  const n = Math.max(0, Math.min(SPRINT_MAX_STACKS, Math.floor(stacks || 0)));
  const out = { stacks: n, asPct: 0, hastePct: 0, adPct: 0, apPct: 0, armorPct: 0, mrPct: 0, oocHpRegenPerSec: 0, hasSoul: n >= RELEASE_SOUL.stacksRequired };
  for (let i = 0; i < n; i++) {
    const t = SPRINT_TIERS[i];
    if (t.asPct) out.asPct += t.asPct;
    if (t.hastePct) out.hastePct += t.hastePct;
    if (t.adPct) out.adPct += t.adPct;
    if (t.apPct) out.apPct += t.apPct;
    if (t.armorPct) out.armorPct += t.armorPct;
    if (t.mrPct) out.mrPct += t.mrPct;
    if (t.oocHpRegenPer5s) out.oocHpRegenPerSec += t.oocHpRegenPer5s / 5; // 0.0024 maxHp/s
  }
  return out;
}

/** Safe parser for TeamState.objectivesJson (used by 3D/2D HUD and world/epics.js). */
export function parseObjectivesState(state) {
  const raw = typeof state === 'string' ? state : (state && state.objectivesJson);
  if (!raw) return { b: 0, r: 0, heraldAt: 0, heraldUp: false, heraldDone: false };
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return { b: 0, r: 0, heraldAt: 0, heraldUp: false, heraldDone: false };
    return {
      b: Math.max(0, Math.min(SPRINT_MAX_STACKS, o.b | 0)),
      r: Math.max(0, Math.min(SPRINT_MAX_STACKS, o.r | 0)),
      heraldAt: Number(o.heraldAt) || 0,
      heraldUp: Boolean(o.heraldUp),
      heraldDone: Boolean(o.heraldDone),
    };
  } catch {
    return { b: 0, r: 0, heraldAt: 0, heraldUp: false, heraldDone: false };
  }
}

/** Safe parser for active Deploy Gate Inhibitor respawn epoch timestamps in TeamState.objectivesJson. */
export function parseInhibitorRespawns(state) {
  const raw = typeof state === 'string' ? state : (state && state.objectivesJson);
  if (!raw) return {};
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || !o.inhibs || typeof o.inhibs !== 'object') return {};
    const out = {};
    for (const [id, ts] of Object.entries(o.inhibs)) {
      if (typeof id === 'string' && id.endsWith('_inhib')) {
        const n = Number(ts);
        if (Number.isFinite(n) && n > 0) out[id] = Math.round(n);
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** Safe parser for Fog-of-War-safe active champion shutdown bounties in TeamState.objectivesJson. */
export function parseBounties(state) {
  const raw = typeof state === 'string' ? state : (state && state.objectivesJson);
  if (!raw) return {};
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || !o.bounties || typeof o.bounties !== 'object') return {};
    const out = {};
    for (const [id, val] of Object.entries(o.bounties)) {
      if (!id) continue;
      const n = Math.floor(Number(val) || 0);
      if (n >= 300) out[id] = Math.min(SHUTDOWN_BOUNTY_CAP, n);
    }
    return out;
  } catch {
    return {};
  }
}

/** Camp variant for a camp id from map.js CAMPS (e.g. 'blue_bj_small'): top-jungle
 *  camps (tj_*) use variant 0 (robots), bot-jungle camps (bj_*) variant 1 (bugs).
 *  Stable per camp and identical for mirrored camps (fair + recognisable). */
export function campVariant(campId, type) {
  const c = CAMPS[type];
  if (!c) return null;
  const list = c.variants || [c];
  const base = String(campId || '').replace(/^(blue|red)_/, '');
  return list[(base.startsWith('bj_') ? 1 : 0) % list.length];
}

/** Time-based jungle & epic scaling: gentler early clear (0:00) for Lv 3 junglers, scales up over match time. */
export function campScaleAt(matchMs, epic = false) {
  const mins = Math.max(0, (matchMs || 0) / 60000);
  if (epic) {
    const over = Math.max(0, mins - 3);
    return {
      hpMul: Math.min(1.8, 1 + over * 0.06),
      dmgMul: Math.min(1.5, 1 + over * 0.04),
      rewardMul: 1,
    };
  }
  return {
    hpMul: Math.min(2.1, 0.68 + mins * 0.08),
    dmgMul: Math.min(1.85, 0.58 + mins * 0.075),
    rewardMul: Math.min(1.5, 1 + mins * 0.03),
  };
}

// ── v2: walls, knockbacks, pets ──
export const KNOCKBACK_MS = 200;             // displacement travel time
export const PET_SPEED_MUL = 1.15;           // pets move at owner ms × this (catch up)
export const PET_LEASH = 900;                // farther than this from the owner → teleport back
export const PET_OWNER_HIT_MEMORY_MS = 3000; // pet attacks the last enemy champ its owner hit within this

// ── v4: bushes, auto-aim, custom rooms ──
export const BUSH_REVEAL_MS = 1500;          // attacking / casting from a bush reveals you this long
export const AUTO_AIM_SLACK = 150;           // auto-aim looks for enemies within skill range + this
export const ROOM_NAME_MAX = 24;             // custom room name length
export const ROOM_MAX_HUMANS = 10;           // custom rooms: up to 10 humans (5 per side)
export const ROOM_MAX_SPECTATORS = 4;        // custom rooms: up to 4 spectators

// ── Tactical pings, death recap, match telemetry & attack-move ──
export const PING_KINDS = ['default', 'danger', 'missing', 'omw', 'assist', 'vision', 'push'];
export const PING_BUCKET_MAX = 4;            // burst capacity
export const PING_REFILL_MS = 1500;          // 1 token per 1.5 s (4 per 6.0 s)
export const PING_LOCKOUT_MS = 1500;         // mute lockout after hitting 0
export const DEATH_RECAP_WINDOW_MS = 12000;  // rolling lethal damage ledger window
export const DEATH_RECAP_MAX_ENTRIES = 32;   // circular damage buffer cap per champion
export const DEATH_RECAP_TOP_SOURCES = 3;    // max attackers shown in recap
export const DEATH_RECAP_TOP_ABILITIES = 4;  // max abilities shown per attacker
export const STATS_REQ_COOLDOWN_MS = 5000;   // min interval between statsReq snapshots
export const ATTACK_MOVE_LEASH_PAD = 80;     // target acquisition pad on attackMove

// ── Rollback (concede) vote rules ──
export const ROLLBACK_FROM_MS = 720000;      // votes allowed from 12:00
export const ROLLBACK_VOTE_MS = 20000;       // a vote stays open this long
export const ROLLBACK_COOLDOWN_MS = 180000;  // per team, after a failed vote
export const ROLLBACK_NEED = 4;              // yes votes (of 5 seats) — and no human may vote no

// ── Pass 2 RP-04: rejoin / abandon ──
// A seat is held for the whole match (a bot plays it); the player can come back any time.
// No human connected for ABANDON_MS → the match ends ("abandoned"); with no seat held at all
// (everyone pressed LEAVE) it ends after ABANDON_EMPTY_MS.
export const ABANDON_MS = 5 * 60000;
export const ABANDON_EMPTY_MS = 10000;

// ── Champion leveling helper ──
/** Stat at a level: base + growth × (level − 1). */
export function statAt(base, growth, level) { return base + (growth || 0) * (Math.max(1, level) - 1); }
/** Skill damage/heal/shield amount: base + perLevel×(lv−1) + adRatio×AD + apRatio×AP (+ hpRatio×maxHp). */
export function scaledAmount(spec, level, ad, ap, maxHp = 0) {
  if (!spec) return 0;
  return (spec.base || 0) + (spec.perLevel || 0) * (Math.max(1, level) - 1)
    + (spec.ad || 0) * ad + (spec.ap || 0) * ap + (spec.hp || 0) * maxHp;
}
/** Cooldown after haste (percent cooldown reduction, capped). */
export const MAX_HASTE_PCT = 0.4;
export function cooldownMs(baseSec, hastePct) {
  return Math.round(baseSec * 1000 * (1 - Math.min(MAX_HASTE_PCT, hastePct || 0)));
}
export function skillCooldownMs(baseSec, totalHastePct, rank = 1) {
  const rankMul = Math.max(0.65, 1 - Math.max(0, (rank || 1) - 1) * 0.06);
  return Math.round(cooldownMs(baseSec, totalHastePct) * rankMul);
}

// -- Draft / Ban-Pick, Role Preferences & Mastery Emotes --
export const DRAFT_MODES = ['blind', 'draft'];
export const DEFAULT_DRAFT_MODE = 'blind';
export const BAN_MS = 20000;                  // 20 s simultaneous ban phase
export const BAN_SLOTS_PER_TEAM = 3;          // up to 3 bans per team (max 6 unique)
export const BAN_BOT_ACT_MS = [1200, 3800];   // bot ban lock stagger window
export const BAN_ALL_LOCKED_MS = 1500;        // fast advance once all ban slots lock
export const ROLE_TAGS = ['top', 'jg', 'mid', 'bot', 'sup'];

// High-threat popular champion pool used by bots during Ban Phase (verified in shared/moba/champions.js).
export const DRAFT_HIGH_THREAT_BANS = [
  'zero', 'pixel', 'oncall', 'tester', 'dev', 'ops',
  'sprint', 'cache', 'lex', 'closer', 'router', 'viral',
];

// Office emote rules (shared by TeamRoom, OfflineSim, and clients).
export const EMOTE_KINDS = ['mastery', 'lgtm', 'shipit', 'coffee', 'hotfix'];
export const EMOTE_COOLDOWN_MS = 4000;
export const EMOTE_DURATION_MS = 2200;

export const EMOTE_META = {
  mastery: { kind: 'mastery', label: 'MASTERY',     short: 'MASTERY', color: '#f0d58a', hex: 0xf0d58a, pos: 'c' },
  lgtm:    { kind: 'lgtm',    label: 'LGTM',        short: 'LGTM',    color: '#4ade80', hex: 0x4ade80, pos: 'n' },
  shipit:  { kind: 'shipit',  label: 'SHIP IT',     short: 'SHIP IT', color: '#22d3ee', hex: 0x22d3ee, pos: 'e' },
  coffee:  { kind: 'coffee',  label: 'NEED COFFEE', short: 'COFFEE',  color: '#f59e0b', hex: 0xf59e0b, pos: 's' },
  hotfix:  { kind: 'hotfix',  label: 'HOTFIX',      short: 'HOTFIX',  color: '#ff4757', hex: 0xff4757, pos: 'w' },
};

export function isDraftMode(m) { return m === 'blind' || m === 'draft'; }
export function normalizeDraftMode(m) { return m === 'draft' ? 'draft' : DEFAULT_DRAFT_MODE; }

/** Normalize short or long lane/role inputs into canonical wire tag: 'top'|'jg'|'mid'|'bot'|'sup'|''. */
export function normalizeRoleTag(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'top') return 'top';
  if (s === 'jg' || s === 'jgl' || s === 'jungle') return 'jg';
  if (s === 'mid' || s === 'middle') return 'mid';
  if (s === 'bot' || s === 'adc' || s === 'bottom') return 'bot';
  if (s === 'sup' || s === 'supp' || s === 'support') return 'sup';
  return '';
}

/** Map wire tag -> champions.js / MobaBots lane key ('top'|'jungle'|'mid'|'bot'|'support'|''). */
export function roleTagToLane(tag) {
  const n = normalizeRoleTag(tag);
  if (n === 'jg') return 'jungle';
  if (n === 'sup') return 'support';
  return n;
}

/** Map champions.js / MobaBots lane key -> wire tag ('top'|'jg'|'mid'|'bot'|'sup'|''). */
export function laneToRoleTag(lane) {
  return normalizeRoleTag(lane);
}

/** Safe parser for TeamState.draftJson (accepts raw JSON string or state object). */
export function parseDraftJson(raw) {
  const empty = { banEndsAt: 0, banSeats: { blue: [], red: [] }, banned: [], roles: {} };
  const str = typeof raw === 'string' ? raw : (raw && typeof raw.draftJson === 'string' ? raw.draftJson : '');
  if (!str) return empty;
  try {
    const o = JSON.parse(str);
    if (!o || typeof o !== 'object') return empty;
    const normSeats = (arr) => (Array.isArray(arr)
      ? arr.filter((s) => s && typeof s === 'object').map((s) => ({
        sid: String(s.sid || ''),
        name: String(s.name || ''),
        isBot: Boolean(s.isBot),
        champ: String(s.champ || ''),
        locked: Boolean(s.locked),
      }))
      : []);
    const roles = {};
    if (o.roles && typeof o.roles === 'object') {
      for (const [k, v] of Object.entries(o.roles)) {
        const tag = normalizeRoleTag(v);
        if (k && tag) roles[k] = tag;
      }
    }
    return {
      banEndsAt: Number(o.banEndsAt) || 0,
      banSeats: {
        blue: normSeats(o.banSeats?.blue),
        red: normSeats(o.banSeats?.red),
      },
      banned: Array.isArray(o.banned) ? o.banned.map((x) => String(x || '')).filter(Boolean) : [],
      roles,
    };
  } catch {
    return empty;
  }
}
