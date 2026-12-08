// shared/moba/champions.js — Team Mode champions (original office-dev roster).
// Shared by server (stats + skill engine) and client (select screen, HUD, VFX).
// Author: Duke Nguyen
//
// ── Skill spec (interpreted by the server's skill engine) ──
// Every skill: { name, desc, icon, type, mana, cd (seconds), color, ...type fields }
// Amount specs (dmg / heal / shield): { base, perLevel, ad, ap, hp }  → rules.scaledAmount()
//   type 'projectile' — skillshot from the caster toward (x,y): range, speed, width,
//                       pierce?, champOnly?, dmg, slow?, root?, stun?
//   type 'circle'     — area at (x,y) within `range` (range 0 = centered on self):
//                       radius, delay (ms telegraph), dmg, slow?, root?, stun?
//   type 'target'     — point-and-click on an enemy within `range`: targets
//                       ('enemy' any unit | 'enemyChamp'), dmg, slow?, stun?, execute?
//   type 'dash'       — move the caster up to `range` toward (x,y) (or onto the
//                       target with toTarget): hitRadius, stopAtFirst?, dmg?, stun?
//   type 'blink'      — instant teleport toward (x,y), up to `range`
//   type 'self'       — shield? heal? buff? on the caster for `duration` ms
//   type 'allies'     — heal? shield? buff? on allied champions within `radius` (incl. self)
// Effects: slow { pct, ms } · root { ms } (can't move) · stun { ms } (can't act)
//          execute { missingHpPct } (bonus = pct × target's missing HP)
//   type 'zone'       — PERSISTENT area at (x,y) within `range` (range 0 = on self) for
//                       `duration` ms; every `tickMs` it deals `dmg` (per tick) and applies
//                       `slow` to enemies inside, and `heal`s allied champions inside (if set)
// Buff fields: as (attack-speed %), msPct, armor (flat), dmgReduction, apPct, adPct,
//              petPct (the caster's pet deals +pct damage and attacks +pct faster)
// R unlocks at rules.ULT_UNLOCK_LEVEL. Skills scale with champion level (no skill ranks).
//
// ── v2 extensions (walls + new hires, 2026-11-07) ──
//   projectile `count` + `spread` (deg): a fan of `count` projectiles across `spread` degrees,
//              centered on the aim. All projectiles of ONE cast share a hit set — each
//              target is damaged at most once per cast.
//   knockback { dist }   pushes each enemy hit `dist` px straight away from the caster
//              (circle/zone: from the area center) over ~200 ms; stopped by walls
//              (nav.clipMove). The target can't move/attack/cast while displaced.
//              Epic monsters + structures are immune.
//   wallStun { ms }      a knockback stopped early by a WALL stuns the target for `ms`.
//   at: 'pet'            (circle) the area is centered on the caster's pet (`range` ignored).
//   Champion `pet`       { name, emoji, range, atkMs, dmg (amount spec), follow } — a
//              companion unit (kind 'pet', TeamUnit.owner = champion key) that follows
//              its owner ~`follow` px behind, is untargetable/invulnerable, attacks the
//              owner's auto-attack target (or the last enemy champion the owner hit within
//              3 s) within `range` every `atkMs`, despawns while the owner is dead.
//   Champion `look`      { outfit, hat, prop, vehicle?, palette:[main, accent] } — render-only
//              hints for the client's procedural costume (src/entities/moba/looks.js).
//   Dash/blink vs walls: dashes stop at walls (clipMove); blinks land on nav.nearestFree.
//
// ── v5 extensions (skill diversity rework, 2026-11-27) ──
//   silence { ms }       target cannot cast skills (basic attacks / movement still work).
//   recast { ms, mode }  after the first cast, the SAME key can be pressed again within `ms`
//              for free (no mana, no cooldown): mode 'back' = return to where the first cast
//              started; mode 'again' = repeat the skill at the new aim.
//   type 'swap'          trade places with the allied champion nearest the aim within `range`;
//              both get `shield` / `buff` for `duration`.
//   trail { radius, duration, tickMs, dmg?, slow? }   a dash leaves a persistent zone midway along its path.
//   mark { tag, ms, max }          a champion hit gains a mark stack (refreshes the timer).
//   detonate { tag, pctPerStack }  consumes all `tag` stacks on a champion hit: bonus TRUE damage =
//              pctPerStack x stacks x the hit's damage.
//   stasis { ms }        (self) cannot be damaged and cannot act for `ms` (a Zhonya-style hourglass).
//
// ── v6 kit redesign (2026-11-27) — full contract in docs/02_CHAMPIONS_AND_SKILLS.md [v6 numbering] ──
//   Every champion has one core SYSTEM. New spec fields (all optional unless the type needs them):
//   input 'tap'|'hold'|'drag'   how the key is pressed (default tap). 'hold' = charge on key down, fire on
//              release (cast.ph protocol). 'drag' = the client sends two world points (x,y)->(x2,y2).
//   hold { minMs, maxMs, moveSlow, quick, scale:{dmg|range|radius|width|knockback:[atCharge0, atCharge1]} }
//   spend { res, min, max, per:{dmg,radius,range,rootMs,stunMs,slowPct,count (additive per unit);
//              shield (amount spec per unit)} }   consumes `res` units (kit.res) and scales the cast.
//   type 'place' + obj { kind:'wall'|'portal'|'barricade'|'turret'|'beacon'|'pin', ... } a placed world object.
//   type 'rewind' + rewind { lookbackMs, radius, pos, hp, cleanse, allies }   restore a past position/HP.
//   type 'tether' + tether { ... }  heal link to an ally (channel).     type 'link' + link { ... } shared damage.
//   type 'stance' + cycle:[names]   switch the champion's stance; `stances:{name:fullSpec}` on OTHER slots
//              replace the base spec while that stance is active (see resolveSkill()).
//   type 'shadow' + shadow { mode:'place'|'swap' } ; at:'shadow' ; alsoAtShadow ; shadowAt:'origin'.
//   type 'summon' (drone) · 'echo' · 'timebox' · 'reload' · 'pickup' · 'deliver' · 'serve' · 'resolve' · 'objcmd'.
//   addMix 'S'|'M'|'G' · resetOnCast:[slots] · tipMul · bot hint ('skip'|'escape'|'peel'|'opener'|'self').
//   Champion-level `kit`: { res:{key,max,start,gainPerSec,show} | stance:{names,default,botPref} | mix | pkg }.
//
// ── Roster batch 2 (docs/superpowers/specs/2026-12-01-new-champions-batch2-design.md section 2) ──
//   kit.stance.forced        no stance skill: the engine switches the form (Ledger budget, Arch flight).
//   kit.stance.mods[name]    constant modifiers while the form is active: range (ABSOLUTE px), as (additive fraction), adPct, msPct,
//                            armorPct, mrPct (fractions), noAttack (no basic attacks), hideFrom (attacker classes that cannot target).
//   kit.budget               { max (amount spec), regenDelayMs, regenPctPerSec, overdraftMs, restorePct, forms:{ok,broke}, hpFloor }.
//   kit.cv                   { r, ms, max, deny, heal (amount), cdrMs:{q,w,e,r}, capMs, capWindowMs, onSkillHit, onTakedown }.
//   kit.bounce               { count, range, mul:[...], fromChampion, fromMinion, excludeStructures }; also `bounce` on a projectile
//                            spec (bounce on first hit) and `buff.bounce` (override while the buff lasts).
//   spec keys                budget { gainPct | endOverdraft, restorePct, hpCostPct, nonLethal } · cvDrop { n, at } · cvCollect { radius }
//                            · keepCd (a free second press that leaves the cooldown alone, e.g. Arch Land).
//   type 'charge' + charge   { windupMs, range, speed, grabRadius, maxCarry, maxCarryNonChampion, landRadius, emptyRefundPct, unstoppable };
//                            top-level dmg / airborne are the ARRIVAL effects.   type 'flight' + flight { ms, downOnStun, hideFrom }.
//   A dash may also carry buff + duration (applied on arrival).
//
// ── Kit rework (docs/superpowers/specs/2026-12-02-kit-rework-contract.md) ──
//   obj kind 'guide' (drag wall: allyHaste, slows enemies) · obj keys alliesOnly / noRecall / saveHp / champOnly · exhibits (Lex R) ·
//   reach (drag line) · recast.objFirst · hold.fullMark / hold.scale.disarm / hold.scale.bounce · spend.per.buff · tether.shield ·
//   summon.aura (kind 'light') · kit.res.gainOnHit.

/** Engine constants for the v6 primitives (shared by server + OfflineSim; never hard-code these in logic). */
export const KIT_TUNING = {
  HIST_SAMPLE_MS: 250,       // position + hp history sample period (every champion)
  HIST_KEEP_MS: 5000,        // history kept per champion (20 samples)
  HOLD_GRACE_MS: 600,        // a held skill auto-releases at hold.maxMs + this
  DRAG_MIN_PX: 30,           // drag shorter than this = a tap (server default orientation)
  DRAG_DEFAULT_FRAC: 0.6,    // tap on a 'drag' wall: segment length = obj.len * this, perpendicular to the cast direction
  MAX_OBJECTS_PER_TEAM: 14,  // hard cap of live placed objects per team (oldest dropped first)
  OBJ_TICK_MS: 100,          // placed-object logic cadence (walls / pins / portals)
  TETHER_MIN_TICK_MS: 250,
  RES_TAG_STEP: 1,           // resources are synced as integers in the buffs tag (heat is never synced per champion)
  PORTAL_ENTER_PAD: 14,      // px added to a portal's radius when testing entry
  DRONE_MAX_ACTIVE: 1,
  FIREWALL_FLAT_DMG: 40,     // batch 1: integrity cost of an absorbed projectile that carries no damage
  FIREWALL_HIT_FX_MS: 100,   // batch 1: `objHit` throttle per firewall
  SWEEP_STEP_PX: 10,         // batch 1: projectile vs firewall sample step (swept test, no tunnelling)
  // @@NEW_KIT_TUNING_B1_END (insert batch 1 entries ABOVE this line)
  MELEE_MAX_RANGE: 200,      // batch 2: an attacker with base range <= this counts as 'melee' for flight hideFrom
  MAX_CV_PER_CHAMP: 6,       // batch 2: live CV pickups per Recruiter (fx-only objects, own cap)
  BOUNCE_FX_PER_SEC: 12,     // batch 2: `hop` fx cap per champion per second
  // @@NEW_KIT_TUNING_B2_END (insert batch 2 entries ABOVE this line)
  ARENA_PUSH_PX: 40,         // batch 3: overshoot past the duel ring edge that still counts as a clamp (more = a teleport)
  GRAPPLE_STEP_PX: 20,       // batch 3: anchor raycast and landing sampling step
  GRAPPLE_REACH_PATH_PX: 3000, // batch 3: a landing must be reachable on the nav graph within this walking length
  GRAPPLE_NO_ANCHOR_PX: 450, // batch 3: no hook anchors this close to an Epic pit
  TICKET_USE_RATE_PER_S: 5,  // batch 3: `useObj` messages accepted per second per client
  ATTACH_TICK_MS: 500,       // batch 3: floor of the Aide attach heal cadence
  STEP_MIN_GAP_MS: 150,      // batch 3: floor of the gap between two Clip attack hops
  // @@NEW_KIT_TUNING_B3_END (insert batch 3 entries ABOVE this line)
};

// ── v6.1 (2026-11-27) — full contract in docs/02_CHAMPIONS_AND_SKILLS.md [v6.1 numbering] ──
//   New CC spec keys (handled by CC_HANDLERS, usable anywhere slow/root/stun are): airborne{ms} charm{ms} fear{ms}
//   taunt{ms} blind{ms} disarm{ms} suppress{ms, strikeAtEnd, breakDist, cancelCdPct}.
//   New states: untarget{ms} (caster cannot be targeted/hit, can still act) · reviveGuard{ms,hpPct,untargetMs} on allies/self.
//   New types: 'cone' {range, angle, delay} · 'line' {range, width, delay} · 'arc' {range, inner, angle, sweepMs, delay}.
//   New fields: inner (donut, on circle/zone/objcmd) · global + windupMs (map-wide projectile) · phase{maxWall} (dash crosses thin
//   terrain) · self{...} (circle/zone/cone/line/arc: shield/heal/buff/spellShieldMs applied to the caster at cast start)
//   · obj.kind 'barrier' (solid segment) · cast message flag `mm` (aim came from the minimap).

/** v6.1 CC constants (ms). Server, OfflineSim, HUD and VFX read these; never hard-code them. */
export const CC_TUNING = {
  MAX_MS: { airborne: 1200, charm: 1500, fear: 1500, taunt: 1500, blind: 3000, disarm: 2500, suppress: 2000, untarget: 800, poly: 1500 },
  POLY_SLOW_PCT: 0.35,       // batch 1: a polymorphed unit still walks at 1 - this of its speed
  GROUND_LINGER_MS: 350,     // batch 1: default `ground` linger after leaving the zone
  SUPPRESS_MIN_FRAC: 0.6,   // chain-CC diminishing never shortens a suppress below this fraction of its base ms
  CHARM_STOP_PX: 95,         // a charmed unit stops walking this close to the source
  FEAR_MS_MUL: 0.85,         // fleeing speed multiplier
  FEAR_JITTER_DEG: 25,       // flee direction noise, re-rolled every FEAR_REROLL_MS
  FEAR_REROLL_MS: 400,
  AIR_LIFT_PX: 70,           // client-only: how high an airborne unit is drawn
  MISS_TEXT_THROTTLE_MS: 700,
  GLOBAL_WARN_MS: 600,       // enemy minimap warning line lifetime for a global shot
  PHASE_STEP_PX: 20,         // terrain sampling step for phase dashes
  PHASE_LAND_SEARCH_PX: 60,  // nearestFree search radius for a phase landing
};

/**
 * v6.1 CC catalogue. `tag` is the string appended to TeamChamp.buffs as `cc:<tag>` (after 'silenced', before the
 * `kit:` tags). hard = goes through applyHardCcDuration. cleanse = removed by cleanse effects. prio = overhead icon
 * priority (lower = more important). typMs = default ring length for a HUD timer when no `cc` fx was seen.
 */
export const CC_TYPES = {
  suppress: { tag: 'suppress', icon: '🔒', label: 'Suppressed', hard: true,  cleanse: false, prio: 0, typMs: 1000, color: 0xff3b8a },
  airborne: { tag: 'air',      icon: '🎈', label: 'Airborne',   hard: true,  cleanse: false, prio: 1, typMs: 800,  color: 0xffe066 },
  poly:     { tag: 'poly',     icon: '📐', label: 'Wireframed', hard: true,  cleanse: true,  prio: 2, typMs: 900,  color: 0x35e0c0 },
  charm:    { tag: 'charm',    icon: '💘', label: 'Charmed',    hard: true,  cleanse: true,  prio: 3, typMs: 1100, color: 0xff7eb6 },
  fear:     { tag: 'fear',     icon: '😱', label: 'Feared',     hard: true,  cleanse: true,  prio: 4, typMs: 800,  color: 0x9b6bff },
  taunt:    { tag: 'taunt',    icon: '🤬', label: 'Taunted',    hard: true,  cleanse: true,  prio: 5, typMs: 1000, color: 0xff5252 },
  ground:   { tag: 'ground',   icon: '⚓', label: 'Grounded',   hard: false, cleanse: false, prio: 7, typMs: 500,  color: 0x9aa7b8 },
  disarm:   { tag: 'disarm',   icon: '🚫', label: 'Disarmed',   hard: false, cleanse: true,  prio: 8, typMs: 1800, color: 0xffa94d },
  blind:    { tag: 'blind',    icon: '🕶️', label: 'Blinded',    hard: false, cleanse: true,  prio: 9, typMs: 1000, color: 0x444466 },
  untarget: { tag: 'untarget', icon: '👻', label: 'Untargetable', hard: false, cleanse: false, prio: 10, typMs: 600, color: 0xbfd4ff },
  revive:   { tag: 'revive',   icon: '😇', label: 'Failover armed', hard: false, cleanse: false, prio: 11, typMs: 3000, color: 0xfff3a0 },
};
/** Spec key (airborne, charm, ...) -> CC_TYPES key list in priority order, used by HUD/ChampionView. */
export const CC_PRIORITY = Object.keys(CC_TYPES).sort((a, b) => CC_TYPES[a].prio - CC_TYPES[b].prio);

/** v6.1: parse `cc:<tag>` entries of TeamChamp.buffs into CC_TYPES keys, most important first (e.g. ['suppress','blind']). */
export function parseCcTags(buffs) {
  if (!buffs) return [];
  const have = new Set();
  for (const t of String(buffs).split(',')) if (t.startsWith('cc:')) have.add(t.slice(3));
  return CC_PRIORITY.filter((k) => have.has(CC_TYPES[k].tag));
}

export const CHAMPIONS = {
  pixel: {
    id: 'pixel', name: 'Pixel', title: 'the Frontend Wizard', role: 'Mage', lane: 'mid',
    emoji: '🎨', color: 0x39c2ff, difficulty: 3, ranged: true,
    blurb: 'Ships beautiful damage from a safe distance. Breaks if you look at it on Internet Explorer.',
    look: { outfit: 'turtleneck', hat: 'beret', prop: 'stylus', palette: [0x39c2ff, 0xff4fa3] },
    base:   { hp: 520, mana: 420, ad: 48, ap: 0, armor: 20, mr: 30, as: 0.65, range: 460, ms: 330 },
    growth: { hp: 86,  mana: 42,  ad: 3,  armor: 3.4, mr: 1.2, as: 0.01 },
    skills: {
      q: { name: 'Laser Fence', icon: '📏', iconKey: 'pixel-q', type: 'place', input: 'drag', mana: 60, cd: 9, color: 0x39c2ff,
           range: 700, obj: { kind: 'wall', len: 520, thick: 46, ms: 4000, maxActive: 1, rehitMs: 700 },
           dmg: { base: 50, perLevel: 11, ap: 0.45 }, slow: { pct: 0.3, ms: 800 }, mark: { tag: 'glitch', ms: 5000, max: 1 }, bot: 'opener',
           desc: 'Press Q at the start point, drag toward the other end and release: a laser fence (max 520 px) stands for 4s. Enemies crossing it take damage, slow and a Glitch mark.' },
      w: { name: 'Flexbox Orbs', icon: '⚡', iconKey: 'pixel-w', type: 'target', mana: 55, cd: 9, color: 0x7ec8ff,
           range: 620, targets: 'enemy', chain: { bounces: 2, range: 360, decay: 0.72 }, dmg: { base: 62, perLevel: 12, ap: 0.48 },
           detonate: { tag: 'glitch', pctPerStack: 0.2 },
           desc: 'Zaps an enemy and chains to 2 nearby targets. Glitch-marked targets take +20% true damage.' },
      e: { name: 'Ctrl+Z', icon: '⏪', iconKey: 'pixel-e', type: 'rewind', mana: 50, cd: 16, color: 0xffffff,
           rewind: { lookbackMs: 3000, radius: 0, pos: true, hp: false, cleanse: true }, bot: 'escape',
           desc: 'Rewinds your position to where you stood 3s ago and cleanses stun, root and slow.' },
      r: { name: 'Framework Rewrite', icon: '🌀', iconKey: 'pixel-r', type: 'line', mana: 100, cd: 82, color: 0xb084ff,
           range: 1050, width: 170, delay: 650, dmg: { base: 185, perLevel: 20, ap: 0.72 }, detonate: { tag: 'glitch', pctPerStack: 0.18 },
           desc: 'Marks a long lane; after 0.65s a rewrite wipes everything in it for heavy damage. Glitch-marked champions take +18% true damage.' },
    },
    build: ['tech_book', 'sneakers', 'headphones', 'frost_cache', 'stackoverflow', 'freeze_frame'],
    lines: { pick: 'It works in Chrome.', kill: 'Pixel-perfect.', death: 'Who added !important?!' },
  },

  stack: {
    id: 'stack', name: 'Stack', title: 'the Backend Tank', role: 'Tank', lane: 'top',
    emoji: '🗄️', color: 0x7ed957, difficulty: 2, ranged: false,
    blurb: 'Handles any load you throw at it. Scales horizontally into your face.',
    look: { outfit: 'armor', hat: 'hardhat', prop: 'database', palette: [0x3b7a2a, 0x7ed957] },
    kit: { stance: { names: ['open', 'allies'], default: 'open', affectsSkills: false } },
    base:   { hp: 650, mana: 280, ad: 62, ap: 0, armor: 36, mr: 34, as: 0.66, range: 125, ms: 340 },
    growth: { hp: 112, mana: 30,  ad: 4,  armor: 4.6, mr: 2.0, as: 0.01 },
    skills: {
      q: { name: 'SQL Hook', icon: '🪝', type: 'projectile', mana: 55, cd: 11, color: 0x7ed957,
           range: 820, speed: 1750, width: 72, pull: true, pullDist: 680, dmg: { base: 75, perLevel: 15, ad: 0.7 }, stun: { ms: 600 },
           desc: 'Launches a query hook that yanks the first enemy hit right to you and stuns briefly.' },
      w: { name: 'Access Control', icon: '🔐', type: 'stance', mana: 0, cd: 1.5, color: 0xb6ff8a,
           cycle: ['open', 'allies'], duration: 2500, shield: { base: 60, perLevel: 10, hp: 0.05 }, bot: 'skip',
           desc: 'Toggles who your portals admit: everyone, or allies only. Switching grants a small shield.' },
      e: { name: 'Portal Pair', icon: '🌀', type: 'place', mana: 60, cd: 16, color: 0x7ed957,
           range: 600, obj: { kind: 'portal', r: 70, ms: 9000, gapMs: 1500, pair: true, range2: 900 },
           recast: { ms: 6000, mode: 'place2' }, bot: 'skip',
           desc: 'Drops portal A, then press E again within 6s to drop portal B. Anyone who steps in one exits the other for 9s.' },
      r: { name: 'Database Lock', icon: '🔒', type: 'circle', mana: 100, cd: 75, color: 0x55ff55,
           range: 0, radius: 350, delay: 0, pullIn: true, pullInDist: 170, dmg: { base: 185, perLevel: 20, ad: 0.55 }, airborne: { ms: 900 },
           desc: 'Locks every table in range: nearby enemies are pulled inward, damaged and knocked into the air (0.9s).' },
    },
    build: ['chair', 'sneakers', 'standing_desk', 'thornmail_rack', 'server_rack', 'guardian_backup'],
    lines: { pick: 'Scaling up.', kill: '200 OK.', death: '503 Service Unavailable.' },
  },

  ops: {
    id: 'ops', name: 'Ops', title: 'the DevOps Medic', role: 'Support', lane: 'support',
    emoji: '⚙️', color: 0xffd23f, difficulty: 2, ranged: true,
    blurb: 'Keeps the team alive at 3 a.m. Speaks fluent YAML.',
    look: { outfit: 'vest', hat: 'headlamp', prop: 'wrench', palette: [0xffd23f, 0x333333] },
    base:   { hp: 540, mana: 400, ad: 46, ap: 0, armor: 24, mr: 30, as: 0.62, range: 450, ms: 330 },
    growth: { hp: 90,  mana: 45,  ad: 2.6, armor: 3.5, mr: 1.2, as: 0.01 },
    skills: {
      q: { name: 'Health Check', icon: '🚇', type: 'circle', mana: 45, cd: 6, color: 0xffd23f,
           range: 820, radius: 200, delay: 300, dmg: { base: 65, perLevel: 14, ap: 0.55 }, slow: { pct: 0.35, ms: 1500 },
           healOnHit: { base: 35, perLevel: 8, ap: 0.25 },
           desc: 'Scans an area: slows enemies inside and heals you for each champion hit.' },
      w: { name: 'Hotfix Tether', icon: '🔗', type: 'tether', targets: 'ally', mana: 50, cd: 9, color: 0x7ed957,
           range: 600, tether: { breakRange: 850, durationMs: 5000, tickMs: 500, heal: { base: 22, perLevel: 5, ap: 0.15 },
                                 selfPct: 0.4, casterSlow: 0.25, allyMsPct: 0.1, recastEnds: true }, bot: 'peel',
           desc: 'Links to an ally for 5s: heals them every 0.5s (and you for 40% of it). You move 25% slower. Press W again to cut the link.' },
      e: { name: 'Hot Swap', icon: '🔁', type: 'swap', mana: 55, cd: 14, color: 0x7ec8ff,
           targets: 'ally', range: 650, duration: 2500, shield: { base: 70, perLevel: 14, ap: 0.4 }, buff: { msPct: 0.3 }, bot: 'skip',
           desc: 'Swaps places with the allied champion nearest your aim, pulling them out of danger. Both of you gain a shield and +30% MS for 2.5s.' },
      r: { name: 'Blue-Green Deploy', icon: '🔄', type: 'allies', mana: 110, cd: 85, color: 0x39c2ff,
           radius: 800, duration: 3000, heal: { base: 160, perLevel: 22, ap: 0.55 }, shield: { base: 130, perLevel: 13, ap: 0.35 }, buff: { dmgReduction: 0.15 },
           reviveGuard: { ms: 3000, hpPct: 0.3, untargetMs: 1000 },
           desc: 'Swaps the whole team to a fresh deployment: heal, shield, 15% damage reduction, and a Failover standby for 3s: a lethal hit instead reboots the ally at 30% HP (1s untargetable). Once per ally.' },
    },
    build: ['power_bank', 'sneakers', 'rubber_duck', 'team_lunch', 'headphones', 'stackoverflow'],
    lines: { pick: 'It is always DNS.', kill: 'Rolled back.', death: 'Pager is going off...' },
  },

  tester: {
    id: 'tester', name: 'Tester', title: 'the QA Sniper', role: 'Marksman', lane: 'bot',
    emoji: '🔍', color: 0xff9800, difficulty: 3, ranged: true,
    blurb: 'Finds your weak spot from across the map. Files a ticket about it.',
    look: { outfit: 'shirt', hat: 'visor', prop: 'magnifier', palette: [0xff9800, 0xffffff] },
    pet: { name: 'Scout', emoji: '🛸', range: 0, atkMs: 0, follow: 0, summonOnly: true },
    base:   { hp: 560, mana: 300, ad: 60, ap: 0, armor: 24, mr: 30, as: 0.68, range: 500, ms: 330 },
    growth: { hp: 90,  mana: 36,  ad: 3.6, armor: 3.5, mr: 1.2, as: 0.025 },
    skills: {
      q: { name: 'Unit Test', icon: '🧪', type: 'projectile', input: 'hold', mana: 50, cd: 7, color: 0xffb347,
           hold: { minMs: 200, maxMs: 1100, moveSlow: 0.35, quick: 0.4, scale: { dmg: [0.65, 1.45], range: [0.65, 1.45], width: [1, 0.85] } },
           range: 1000, speed: 1950, width: 75, pierce: true, dmg: { base: 68, perLevel: 13, ad: 0.85 },
           detonate: { tag: 'spotted', pctPerStack: 0.15 },
           desc: 'Hold to charge a piercing sniper bolt (up to 1.1s): more range and damage the longer you hold. +15% vs spotted targets.' },
      w: { name: 'Scout Drone', icon: '🛸', type: 'summon', mana: 40, cd: 20, color: 0xff9800,
           range: 900, summon: { kind: 'drone', ms: 7000, speed: 520, vision: 650, maxActive: 1, mark: { tag: 'spotted', ms: 3000, max: 1 } }, bot: 'skip',
           desc: 'Flies a drone toward the aim for 7s. It sees through bushes and spots enemies (3s) so your shots hit harder.' },
      e: { name: 'Edge Case', icon: '↗️', type: 'dash', mana: 45, cd: 11, color: 0xffffff,
           range: 400, hitRadius: 120, phase: { maxWall: 200 }, dmg: { base: 45, perLevel: 10, ad: 0.5 }, slow: { pct: 0.4, ms: 1600 },
           desc: 'Vaults away and throws an edge-case net that damages and slows foes passed.' },
      r: { name: 'Regression Barrage', icon: '🎯', type: 'projectile', mana: 100, cd: 78, color: 0xff5e5e,
           global: true, windupMs: 450, range: 5600, speed: 2600, width: 120, champOnly: true, dmg: { base: 200, perLevel: 24, ad: 1.0 },
           detonate: { tag: 'spotted', pctPerStack: 0.18 },
           desc: 'Aim anywhere (click the minimap, or auto-target a spotted champion). After a 0.45s windup, a map-wide shot hits the first champion; enemies see a warning line. +18% true damage on spotted targets.' },
    },
    build: ['mouse', 'jetpack', 'crit_compiler', 'grievous_linter', 'ultrawide', 'armor_shredder'],
    lines: { pick: 'Works on my machine? Prove it.', kill: 'Bug confirmed.', death: 'Cannot reproduce.' },
  },

  zero: {
    id: 'zero', name: 'Zero', title: 'the Security Ninja', role: 'Assassin', lane: 'jungle',
    emoji: '🥷', color: 0xb084ff, difficulty: 3, ranged: false,
    blurb: 'Gets in, gets admin, gets out. You never saw the commit.',
    look: { outfit: 'hoodie', hat: 'mask', prop: 'dagger', palette: [0x1a1a2e, 0xb084ff] },
    base:   { hp: 580, mana: 300, ad: 66, ap: 0, armor: 28, mr: 32, as: 0.68, range: 125, ms: 350 },
    growth: { hp: 95,  mana: 35,  ad: 4.2, armor: 4, mr: 1.6, as: 0.012 },
    skills: {
      q: { name: 'Fork Process', icon: '👤', type: 'shadow', mana: 30, cd: 6.5, color: 0xb084ff,
           range: 700, shadow: { mode: 'place', ms: 7000 }, bot: 'skip',
           desc: 'Forks a shadow clone to the aimed spot for 7s. It cannot be hit; it is your second body.' },
      w: { name: 'Context Switch', icon: '🔀', type: 'shadow', mana: 25, cd: 5, color: 0x8a6cff,
           shadow: { mode: 'swap' }, invisMs: 900, duration: 1500, buff: { msPct: 0.25 }, bot: 'escape',
           desc: 'Instantly swap places with your shadow, vanish for 0.9s and gain +25% move speed.' },
      e: { name: 'Brute Force', icon: '💥', type: 'circle', mana: 35, cd: 6, color: 0xd0a0ff,
           range: 0, radius: 255, delay: 0, alsoAtShadow: true, dmg: { base: 64, perLevel: 15, ad: 0.76 },
           mark: { tag: 'vuln', ms: 4000, max: 1 },
           desc: 'Slashes around you AND around your shadow at once. Hit champions are marked Vulnerable (4s) for Zero-Day.' },
      r: { name: 'Zero-Day', icon: '☠️', type: 'target', mana: 90, cd: 72, color: 0xff3b8a,
           range: 520, targets: 'enemyChamp', behindTarget: true, killReset: true, shadowAt: 'origin',
           suppress: { ms: 1000, strikeAtEnd: true, breakDist: 420, cancelCdPct: 0.5 },
           dmg: { base: 130, perLevel: 21, ad: 0.88 }, execute: { missingHpPct: 0.3 }, detonate: { tag: 'vuln', pctPerStack: 0.22 },
           desc: 'Blinks behind an enemy champion and suppresses them for 1s, then executes them, leaving a shadow where you stood. If you are stunned, knocked or killed first, the strike is cancelled. Vulnerable targets take +22% true damage. A kill resets R.' },
    },
    build: ['red_pen', 'sneakers', 'gauntlet', 'armor_shredder', 'crit_compiler', 'git_revert'],
    lines: { pick: 'sudo make me a sandwich.', kill: 'Access granted.', death: 'Firewall says no.' },
  },

  model: {
    id: 'model', name: 'Model', title: 'the Data Sorcerer', role: 'Controller', lane: 'mid',
    emoji: '📊', color: 0x00d4aa, difficulty: 3, ranged: true,
    blurb: 'Predicted you would stand there. Was right, with p < 0.05.',
    look: { outfit: 'sweater', hat: 'glasses', prop: 'chart', palette: [0x00d4aa, 0x005f4b] },
    kit: { res: { key: 'orbs', max: 3, start: 3, gainPerSec: 0.5, show: 'orbs' } },
    base:   { hp: 530, mana: 430, ad: 46, ap: 0, armor: 20, mr: 30, as: 0.62, range: 480, ms: 330 },
    growth: { hp: 86,  mana: 43,  ad: 3,  armor: 3.4, mr: 1.2, as: 0.01 },
    skills: {
      q: { name: 'Gradient Descent', icon: '📉', type: 'circle', mana: 45, cd: 5, color: 0x00d4aa,
           range: 850, radius: 200, delay: 300, dmg: { base: 65, perLevel: 14, ap: 0.58 }, slow: { pct: 0.4, ms: 1500 },
           spend: { res: 'orbs', min: 0, max: 3, per: { dmg: 0.25, radius: 0.08 } },
           desc: 'Collapses a data sphere. Spend 0-3 orbs: each adds +25% damage and a wider sphere.' },
      w: { name: 'Overfit', icon: '🛡️', type: 'self', mana: 40, cd: 12, color: 0x6cffd6,
           duration: 3500, buff: { msPct: 0.15 },
           spend: { res: 'orbs', min: 1, max: 3, per: { shield: { base: 45, perLevel: 8, ap: 0.22 } } },
           desc: 'Spend 1-3 orbs to wrap yourself in them: each orb is a shield layer. Also +15% move speed.' },
      e: { name: 'Random Forest', icon: '🌲', type: 'place', mana: 55, cd: 11, color: 0x2ecc71,
           range: 880, obj: { kind: 'barrier', len: 360, thick: 44, ms: 3500, orient: 'perp', maxActive: 1 },
           dmg: { base: 50, perLevel: 11, ap: 0.42 }, root: { ms: 700 },
           spend: { res: 'orbs', min: 0, max: 3, per: { rootMs: 250, radius: 0.12 } },
           desc: 'Plants a tree line across the aim (3.5s): a solid wall nobody can walk through. Enemies overlapping it when it sprouts are damaged and rooted. Spend 0-3 orbs: each adds +0.25s root and a longer wall.' },
      r: { name: 'Big Data', icon: '🌌', type: 'circle', mana: 100, cd: 72, color: 0x00ffcc,
           range: 1050, radius: 340, delay: 620, pullIn: true, pullInDist: 210, dmg: { base: 205, perLevel: 24, ap: 0.8 },
           spend: { res: 'orbs', min: 1, max: 3, per: { dmg: 0.2, radius: 0.07, stunMs: 220 } },
           desc: 'Singularity that drags enemies to the center after 0.62s. Spends 1-3 orbs: each adds +20% damage, +0.22s stun and range.' },
    },
    build: ['tech_book', 'sneakers', 'headphones', 'stackoverflow', 'rubber_duck', 'firewall'],
    lines: { pick: 'Correlation achieved.', kill: 'As predicted.', death: 'Outlier. Ignore it.' },
  },

  // ───────────── v2 "New Hires" (2026-11-07) ─────────────
  guard: {
    id: 'guard', name: 'Brick', title: 'the Security Guard', role: 'Tank', lane: 'top',
    emoji: '👮', color: 0x4a7bd0, difficulty: 2, ranged: false,
    blurb: 'Nobody gets past the lobby without a badge. Throws trespassers into the nearest wall.',
    look: { outfit: 'uniform', hat: 'cap', prop: 'flashlight', palette: [0x24324f, 0xffd23f] },
    base:   { hp: 680, mana: 340, ad: 58, ap: 0, armor: 38, mr: 34, as: 0.64, range: 125, ms: 335 },
    growth: { hp: 115, mana: 34,  ad: 3.6, armor: 4.8, mr: 2.0, as: 0.01 },
    skills: {
      q: { name: 'Shoulder Bash', icon: '🚨', type: 'dash', input: 'hold', mana: 32, cd: 7.5, color: 0xff5e5e,
           hold: { minMs: 180, maxMs: 850, moveSlow: 0.25, quick: 0.45, scale: { range: [0.65, 1.45], dmg: [0.7, 1.55], knockback: [0.65, 1.55] } },
           range: 520, hitRadius: 105, stopAtFirst: true, dmg: { base: 58, perLevel: 14, ad: 0.7, hp: 0.03 },
           knockback: { dist: 260 }, wallStun: { ms: 1000 },
           desc: 'Hold to charge (up to 0.85s, slight slow), release to bash forward: longer charge means a longer rush, harder hit and bigger shove. Walls stun.' },
      w: { name: 'Clipboard of Rules', icon: '📋', type: 'circle', mana: 40, cd: 11, color: 0x9ec5ff,
           range: 0, radius: 330, delay: 180, taunt: { ms: 1000 },
           self: { duration: 4000, spellShieldMs: 2000, shield: { base: 105, perLevel: 18, hp: 0.07 }, buff: { armor: 20 } },
           desc: 'Reads out the rules: you instantly gain a max-HP shield, +20 armor and a 2s Spell Shield; after 0.18s every enemy within 330 px is TAUNTED for 1s and must attack you.' },
      e: { name: 'Barricade', icon: '🚧', type: 'place', mana: 40, cd: 12, color: 0x4a7bd0,
           range: 380, obj: { kind: 'barricade', r: 62, hp: { base: 260, perLevel: 40, hp: 0.12 }, ms: 6000, maxActive: 2 }, bot: 'opener',
           desc: 'Drops a solid barricade (max 2, 6s) that blocks movement for everyone until it is destroyed.' },
      r: { name: 'Building Lockdown', icon: '🔔', type: 'circle', mana: 100, cd: 78, color: 0xffd23f,
           range: 0, radius: 390, delay: 250, dmg: { base: 165, perLevel: 22, hp: 0.06 }, knockback: { dist: 320 }, wallStun: { ms: 1000 }, slow: { pct: 0.35, ms: 2000 },
           desc: 'Locks down the floor: every enemy nearby is damaged, slowed and blasted outward. Walls and barricades stun.' },
    },
    build: ['chair', 'sneakers', 'standing_desk', 'hoodie', 'kanban', 'server_rack'],
    lines: { pick: 'Badge, please.', kill: 'Escorted off the premises.', death: 'I need backup on floor 3...' },
  },

  cleaner: {
    id: 'cleaner', name: 'Mop', title: 'the Night-Shift Cleaner', role: 'Mage', lane: 'mid',
    emoji: '🧹', color: 0x2ecc71, difficulty: 2, ranged: true,
    blurb: 'Has seen everything this office did after 9 p.m. Mops the floor with you, literally.',
    look: { outfit: 'apron', hat: 'bandana', prop: 'broom', palette: [0x2e8b57, 0xffe066] },
    kit: { stance: { names: ['mop', 'bucket'], default: 'mop', affectsSkills: true, botPref: { near: 'mop', far: 'bucket', dist: 360 } } },
    base:   { hp: 510, mana: 440, ad: 46, ap: 0, armor: 20, mr: 30, as: 0.63, range: 450, ms: 330 },
    growth: { hp: 84,  mana: 44,  ad: 2.8, armor: 3.3, mr: 1.2, as: 0.01 },
    skills: {
      q: { name: 'Sweep', icon: '🧹', type: 'cone', mana: 35, cd: 5, color: 0xc8a165,
           range: 380, angle: 90, delay: 120, dmg: { base: 55, perLevel: 12, ap: 0.45 }, knockback: { dist: 160 },
           stances: {
             bucket: { name: 'Bucket Toss', icon: '🪣', type: 'circle', mana: 45, cd: 5.5, color: 0x7ec8ff, fx: 'bucketToss',
                       range: 760, radius: 190, delay: 450, dmg: { base: 60, perLevel: 13, ap: 0.5 }, slow: { pct: 0.3, ms: 1200 },
                       desc: 'Bucket stance: lobs a bucket of dirty water; it splashes after 0.45s, damaging and slowing.' },
           },
           desc: 'Mop stance: sweeps a 90 degree cone in front of you after 0.12s and shoves every enemy hit back.' },
      w: { name: 'Switch Gear', icon: '🔄', type: 'stance', mana: 0, cd: 3, color: 0xbfe6ff,
           cycle: ['mop', 'bucket'], duration: 1500, buff: { msPct: 0.15 }, bot: 'skip',
           desc: 'Swaps between Mop stance (melee: sweep, slide, mop-up) and Bucket stance (ranged: toss, bubble, flood).' },
      e: { name: 'Mop Slide', icon: '🌊', type: 'dash', mana: 45, cd: 12, color: 0xbfe6ff,
           range: 460, hitRadius: 70, phase: { maxWall: 200 }, dmg: { base: 45, perLevel: 10, ap: 0.4 }, slow: { pct: 0.25, ms: 1200 },
           trail: { radius: 230, duration: 3000, tickMs: 500, dmg: { base: 12, perLevel: 3, ap: 0.08 }, slow: { pct: 0.45, ms: 700 } },
           stances: {
             bucket: { name: 'Soap Bubble', icon: '🫧', type: 'circle', mana: 55, cd: 11, color: 0x7ec8ff, fx: 'bubble',
                       range: 800, radius: 200, delay: 700, dmg: { base: 60, perLevel: 14, ap: 0.5 }, slow: { pct: 0.6, ms: 2000 },
                       desc: 'Bucket stance: a giant soap bubble pops after 0.7s, damaging and slowing 60%.' },
           },
           desc: 'Mop stance: slides forward splashing enemies and leaves a Wet Floor that slows and burns for 3s.' },
      r: { name: 'Mop Up', icon: '🌀', type: 'zone', mana: 100, cd: 70, color: 0xbfe6ff,
           range: 0, radius: 380, duration: 3500, tickMs: 500, dmg: { base: 34, perLevel: 6, ap: 0.12 }, slow: { pct: 0.6, ms: 700 },
           stances: {
             bucket: { name: 'Flood', icon: '🌊', type: 'zone', mana: 110, cd: 82, color: 0x00e5ff, fx: 'flood',
                       range: 900, radius: 420, duration: 4500, tickMs: 500, dmg: { base: 40, perLevel: 6, ap: 0.14 }, slow: { pct: 0.65, ms: 700 },
                       desc: 'Bucket stance: floods a huge faraway area for 4.5s; everything inside crawls and is scalded.' },
           },
           desc: 'Mop stance: spins the mop around you for 3.5s: a big wet ring that slows 60% and burns.' },
    },
    build: ['tech_book', 'sneakers', 'headphones', 'midnight_oil', 'stackoverflow', 'pomodoro'],
    lines: { pick: 'Who left pizza in the server room?', kill: 'Swept.', death: 'Caution... wet... floor...' },
  },

  courier: {
    id: 'courier', name: 'Rush', title: 'the Delivery Rider', role: 'Jungler', lane: 'jungle',
    emoji: '🛵', color: 0xff7a1a, difficulty: 3, ranged: false,
    blurb: 'Rides a scooter through the jungle. Delivers in 30 minutes or your death is free.',
    look: { outfit: 'jacket', hat: 'helmet', prop: 'box', vehicle: 'scooter', palette: [0xff7a1a, 0xffffff] },
    kit: { pkg: { maxCarryMs: 35000, tipDist: 2600, tipMin: 0.25 } },
    base:   { hp: 610, mana: 300, ad: 64, ap: 0, armor: 29, mr: 32, as: 0.68, range: 125, ms: 355 },
    growth: { hp: 98,  mana: 34,  ad: 4,  armor: 4, mr: 1.6, as: 0.012 },
    skills: {
      q: { name: 'Express Delivery', icon: '🏍️', type: 'dash', mana: 40, cd: 6.5, color: 0xff9a3a,
           range: 620, hitRadius: 90, phase: { maxWall: 200 }, cdRefundOnHit: { slot: 'q', ms: 1500 }, dmg: { base: 70, perLevel: 15, ad: 0.78 },
           desc: 'Revs through a line, damaging every enemy and refunding 1.5s Q cooldown per champion hit. Cuts through thin walls (up to 200 px) like a shortcut. Distance counts toward your tip.' },
      w: { name: 'Pick Up Order', icon: '📦', type: 'pickup', mana: 20, cd: 10, color: 0xc8a165,
           pickup: { speedPct: -0.04 }, bot: 'skip',
           desc: 'Grabs a package (lost after 35s or on death). The farther you travel with it, the bigger the tip when you deliver.' },
      e: { name: 'Deliver', icon: '🏁', type: 'deliver', targets: 'ally', mana: 30, cd: 4, color: 0xffc04d,
           range: 780, toStruct: true,
           deliver: { shield: { base: 100, perLevel: 18, ad: 0.3 }, buff: { msPct: 0.3, as: 0.2 }, buffMs: 3000, goldBase: 30, goldPerTip: 90, structHealPct: 0.2 }, bot: 'skip',
           desc: 'Needs a package. Rushes to an ally (shield, +30% MS, +20% AS) or an allied tower (heals it) and hands it over. Longer trips pay more: tip scales the reward and gives you gold.' },
      r: { name: 'Peak Hours', icon: '💸', type: 'self', mana: 80, cd: 72, color: 0xff3b3b,
           duration: 6000, buff: { msPct: 0.25 }, resetOnCast: ['w'], tipMul: { ms: 6000, mul: 2 }, bot: 'self',
           desc: 'Surge pricing for 6s: +25% move speed, tips are doubled, and Pick Up Order is ready again.' },
    },
    build: ['mouse', 'sneakers', 'gauntlet', 'kanban', 'rgb_keyboard', 'ultrawide'],
    lines: { pick: 'Order picked up!', kill: 'Delivered.', death: 'Customer not home...' },
  },

  embedded: {
    id: 'embedded', name: 'Volt', title: 'the Embedded Engineer', role: 'Support', lane: 'support',
    emoji: '🔌', color: 0x00bcd4, difficulty: 3, ranged: true,
    blurb: 'Built Servo from a toaster and a microcontroller. Servo does most of the work.',
    look: { outfit: 'labcoat', hat: 'goggles', prop: 'solder', palette: [0xe0f7fa, 0x00bcd4] },
    pet: { name: 'Servo', emoji: '🤖', range: 320, atkMs: 900, follow: 110, dmg: { base: 20, perLevel: 4, ad: 0.15, ap: 0.12 } },
    base:   { hp: 585, mana: 410, ad: 44, ap: 0, armor: 27, mr: 30, as: 0.62, range: 470, ms: 330 },
    growth: { hp: 92,  mana: 42,  ad: 2.6, armor: 3.7, mr: 1.2, as: 0.01 },
    skills: {
      q: { name: 'Deploy Turret', icon: '🗼', type: 'place', mana: 42, cd: 6.5, color: 0x00e5ff,
           range: 680,
           obj: { kind: 'turret', r: 34, hp: { base: 180, perLevel: 26, ap: 0.25 }, ms: 22000, maxActive: 3, range: 540, atkMs: 650,
                  dmg: { base: 22, perLevel: 4, ad: 0.14, ap: 0.18 },
                  heat: { perShot: 10, max: 100, coolPerSec: 10, coolDelayMs: 1500,
                          explode: { radius: 240, dmg: { base: 90, perLevel: 15, ap: 0.55 }, stun: { ms: 450 } } } },
           desc: 'Deploys a gun turret (max 3, 22s). It fires at the nearest enemy and heats up; at 100 heat it EXPLODES, hurting enemies nearby.' },
      w: { name: 'Overclock', icon: '🔥', type: 'objcmd', mana: 50, cd: 12, color: 0xff9800,
           objcmd: { cmd: 'overclock', ms: 4000, atkMul: 0.5, heatMul: 2 }, duration: 4000, buff: { petPct: 0.5 }, bot: 'self',
           desc: 'All your turrets fire twice as fast for 4s but heat twice as fast. Servo gets +50% damage too.' },
      e: { name: 'Coolant Vent', icon: '🧊', type: 'objcmd', mana: 45, cd: 10, color: 0x9be7ff,
           objcmd: { cmd: 'vent', radius: 260, inner: 110, slow: { pct: 0.5, ms: 1500 } }, bot: 'self',
           desc: 'Vents every turret: heat drops to 0 and a ring of coolant mist (110-260 px from each turret) slows enemies 50%. The pocket right next to a turret stays clear.' },
      r: { name: 'Controlled Burst', icon: '🌩️', type: 'objcmd', mana: 100, cd: 62, color: 0x00ffff,
           objcmd: { cmd: 'detonate', heatMulPerPct: 0.01 }, bot: 'self',
           desc: 'Detonates all your turrets at once. Each blast deals more damage the hotter that turret is (up to double) and stuns.' },
    },
    build: ['power_bank', 'sneakers', 'headphones', 'rubber_duck', 'firewall', 'stackoverflow'],
    lines: { pick: 'Servo, boot up.', kill: 'Bit flipped.', death: 'Brown-out detected...' },
  },

  dev: {
    id: 'dev', name: 'Patch', title: 'the Software Engineer', role: 'Fighter', lane: 'top',
    emoji: '💻', color: 0x8e44ad, difficulty: 3, ranged: false,
    blurb: 'Fixes one bug, ships two. Fights with a mechanical keyboard and pure caffeine.',
    look: { outfit: 'hoodie', hat: 'headset', prop: 'laptop', palette: [0x5b2c83, 0x39c2ff] },
    kit: { stance: { names: ['main', 'hotfix', 'feature'], default: 'main', affectsSkills: true,
                     botPref: { near: 'hotfix', far: 'main', dist: 300, lowHp: 'feature', lowHpPct: 0.35 } } },
    base:   { hp: 600, mana: 300, ad: 62, ap: 0, armor: 30, mr: 32, as: 0.66, range: 150, ms: 340 },
    growth: { hp: 100, mana: 34,  ad: 4,  armor: 4.2, mr: 1.6, as: 0.012 },
    skills: {
      q: { name: 'Refactor', icon: '♻️', type: 'arc', mana: 35, cd: 6, color: 0xb084ff,
           range: 330, inner: 40, angle: 200, sweepMs: 260, delay: 80, dmg: { base: 64, perLevel: 13, ad: 0.72 }, healOnHit: { base: 40, perLevel: 9, hp: 0.035 },
           stances: {
             hotfix: { name: 'Hotfix', icon: '🩹', type: 'dash', mana: 30, cd: 4.8, color: 0xff3b8a, fx: 'hotfixSlash',
                       range: 300, hitRadius: 100, phase: { maxWall: 200 }, dmg: { base: 54, perLevel: 12, ad: 0.75 }, slow: { pct: 0.25, ms: 800 },
                       desc: 'Hotfix branch: a quick slashing dash through enemies. Short cooldown.' },
             feature: { name: 'Feature Creep', icon: '🌱', type: 'zone', mana: 45, cd: 8, color: 0x7ed957, fx: 'featureAura',
                        range: 0, radius: 280, duration: 2500, tickMs: 500, dmg: { base: 22, perLevel: 5, ad: 0.25 }, slow: { pct: 0.35, ms: 700 },
                        desc: 'Feature branch: a spreading aura for 2.5s that burns and slows everyone nearby.' },
           },
           desc: 'Main branch: swings the keyboard in a 200 degree arc in front of you (sweeping left to right in 0.26s), cleaving enemies and healing you for each champion hit.' },
      w: { name: 'git checkout', icon: '🌳', type: 'stance', mana: 0, cd: 2.5, color: 0x39c2ff,
           cycle: ['main', 'hotfix', 'feature'], duration: 3000, buff: { adPct: 0.1 }, bot: 'skip',
           desc: 'Cycles your branch: main (balanced), hotfix (fast, mobile, execute) or feature (tanky, area, team buffs). Q, E and R change with it.' },
      e: { name: 'git checkout -b', icon: '🌿', type: 'dash', mana: 50, cd: 11, color: 0xff3b8a,
           range: 380, hitRadius: 90, phase: { maxWall: 200 }, dmg: { base: 48, perLevel: 10, ad: 0.55 }, recast: { ms: 3000, mode: 'again' },
           stances: {
             hotfix: { name: 'Cherry-pick', icon: '🍒', type: 'blink', mana: 40, cd: 8.5, color: 0xff3b8a, fx: 'cherryPick',
                       range: 450, desc: 'Hotfix branch: blinks 450 px instantly.' },
             feature: { name: 'Scope Creep', icon: '🔨', type: 'circle', mana: 55, cd: 12, color: 0x7ed957, fx: 'scopeCreep',
                        range: 500, radius: 260, delay: 450, pullIn: true, pullInDist: 150,
                        dmg: { base: 55, perLevel: 12, ad: 0.6 }, desc: 'Feature branch: the scope grows. After 0.45s an area drags enemies inward and damages them.' },
           },
           desc: 'Main branch: branches off in a dash that damages enemies in your path. Press E again within 3s for a second dash.' },
      r: { name: 'Merge Conflict', icon: '⚔️', type: 'target', mana: 100, cd: 78, color: 0xff5e5e,
           range: 420, targets: 'enemyChamp', dmg: { base: 135, perLevel: 18, ad: 0.75 }, stun: { ms: 1200 },
           healOnHit: { base: 105, perLevel: 18, ad: 0.35 },
           stances: {
             hotfix: { name: 'Force Push', icon: '📤', type: 'target', mana: 90, cd: 74, color: 0xff1744, fx: 'forcePush',
                       range: 520, targets: 'enemyChamp', dmg: { base: 120, perLevel: 18, ad: 0.75 }, execute: { missingHpPct: 0.3 },
                       desc: 'Hotfix branch: force-pushes an enemy champion for heavy damage that grows with their missing HP.' },
             feature: { name: 'Release', icon: '🚀', type: 'allies', mana: 110, cd: 80, color: 0x7ed957, fx: 'release',
                        radius: 800, duration: 5000, heal: { base: 110, perLevel: 16, ad: 0.3 }, shield: { base: 100, perLevel: 14, ad: 0.3 }, buff: { adPct: 0.2 },
                        desc: 'Feature branch: ships a release to the team: heal, shield and +20% AD for 5s.' },
           },
           desc: 'Main branch: locks an enemy champion in a merge conflict: heavy damage, a 1.2s stun, and you heal from the fight.' },
    },
    build: ['mouse', 'sneakers', 'gauntlet', 'kanban', 'standing_desk', 'server_rack'],
    lines: { pick: 'LGTM.', kill: 'Fixed in prod.', death: 'It compiled on my machine...' },
  },

  appdev: {
    id: 'appdev', name: 'Swipe', title: 'the App Developer', role: 'Marksman', lane: 'bot',
    emoji: '📱', color: 0xff4fa3, difficulty: 3, ranged: true,
    blurb: "Throws last year's flagship phones at you. Ships an update mid-fight.",
    look: { outfit: 'tshirt', hat: 'beanie', prop: 'phone', palette: [0xff4fa3, 0x222222] },
    kit: { res: { key: 'ammo', max: 6, start: 6, gainPerSec: 0, show: 'ammo' } },
    base:   { hp: 550, mana: 300, ad: 60, ap: 0, armor: 22, mr: 30, as: 0.67, range: 500, ms: 330 },
    growth: { hp: 88,  mana: 36,  ad: 3.5, armor: 3.4, mr: 1.2, as: 0.025 },
    skills: {
      q: { name: 'Push Notification', icon: '🔔', type: 'projectile', mana: 9, cd: 0.95, color: 0xff4fa3,
           range: 840, speed: 1900, width: 64, dmg: { base: 44, perLevel: 9, ad: 0.56 }, slow: { pct: 0.15, ms: 600 },
           spend: { res: 'ammo', min: 1, max: 1 },
           desc: 'Fires one phone (1 ammo). Fast and cheap, but the magazine holds only 6.' },
      w: { name: 'Burst Update', icon: '📲', type: 'projectile', mana: 20, cd: 5.2, color: 0xff2d95,
           range: 760, speed: 1800, width: 64, count: 3, spread: 24, dmg: { base: 58, perLevel: 12, ad: 0.68 }, slow: { pct: 0.25, ms: 1000 },
           spend: { res: 'ammo', min: 2, max: 3 },
           desc: 'Fans out 3 phones (needs 2 ammo, spends up to 3) with a slow.' },
      e: { name: 'Swipe Left', icon: '👈', type: 'reload', mana: 0, cd: 1.5, color: 0xffffff,
           reload: { ms: 1500, perfect: [0.35, 0.65], jamMs: 400, step: 220, lockCasts: true,
                     perfectBonus: { buff: { as: 0.3, msPct: 0.2 }, ms: 3000 } },
           desc: 'Flicks back 220 px and reloads (1.5s). Press E again inside the gold window for an instant reload and +30% AS, +20% MS for 3s. Miss it and the gun jams.' },
      r: { name: 'App Store Launch', icon: '🚀', type: 'projectile', mana: 90, cd: 74, color: 0xff2d95,
           range: 1200, speed: 1950, width: 72, count: 7, spread: 50, execute: { missingHpPct: 0.12 }, dmg: { base: 135, perLevel: 18, ad: 0.75 },
           spend: { res: 'ammo', min: 1, max: 6, per: { dmg: 0.07 } },
           desc: 'Launches a 7-phone barrage and dumps the magazine: +7% damage per ammo spent (needs 1+). Bonus damage from missing HP.' },
    },
    build: ['caffeine', 'jetpack', 'rgb_keyboard', 'gauntlet', 'ultrawide', 'standing_desk'],
    lines: { pick: 'Shipping to both stores.', kill: '5 stars.', death: 'App not responding...' },
  },

  // ───────────── Pass 2 "Q4 Hires" (2026-11-21, RP-10) ─────────────
  sprint: {
    id: 'sprint', name: 'Sprint', title: 'the Scrum Master', role: 'Jungler', lane: 'jungle',
    emoji: '📌', color: 0xffb300, difficulty: 3, ranged: false,
    blurb: 'Timeboxes every fight to 15 minutes. Somehow they all run over.',
    look: { outfit: 'polo', hat: 'headband', prop: 'stopwatch', palette: [0xffb300, 0x1e3a5f] },
    base:   { hp: 610, mana: 300, ad: 63, ap: 0, armor: 30, mr: 32, as: 0.67, range: 125, ms: 350 },
    growth: { hp: 98,  mana: 34,  ad: 4,  armor: 4.1, mr: 1.6, as: 0.012 },
    skills: {
      q: { name: 'Daily Stand-up', icon: '🧍', type: 'circle', mana: 35, cd: 6.5, color: 0xffc94d,
           range: 0, radius: 260, delay: 0, dmg: { base: 55, perLevel: 12, ad: 0.7 }, slow: { pct: 0.35, ms: 1500 },
           desc: 'Calls a stand-up: slams nearby foes and slows them.' },
      w: { name: 'Sprint Planning', icon: '⏱️', type: 'timebox', mana: 40, cd: 16, color: 0xffe066,
           timebox: { ms: 4000, refundPct: 0.55, exclude: ['w', 'r'], buff: { adPct: 0.12, as: 0.15 } }, bot: 'self',
           desc: 'Opens a 4s timebox (+12% AD, +15% AS). When it ends, 55% of the cooldown of every Q and E you cast inside it is refunded.' },
      e: { name: 'Story Points', icon: '🃏', type: 'dash', mana: 45, cd: 11, color: 0xffffff,
           range: 520, toTarget: true, killReset: true, hitRadius: 65, stopAtFirst: true, phase: { maxWall: 200 }, dmg: { base: 55, perLevel: 12, ad: 0.68 }, stun: { ms: 650 },
           untarget: { ms: 250 },
           desc: 'Leaps onto a target to damage and stun (0.65s). You cannot be targeted while in the air. Killing a champion resets E cooldown.' },
      r: { name: 'All Hands Sprint', icon: '📣', type: 'allies', mana: 100, cd: 75, color: 0xff9800,
           radius: 750, duration: 5000, buff: { msPct: 0.4, adPct: 0.15, as: 0.2 },
           desc: 'Rallies the team for a 5s sprint: allies within range get +40% MS, +15% AD and +20% AS.' },
    },
    build: ['red_pen', 'sneakers', 'gauntlet', 'second_monitor', 'standing_desk', 'letter_opener'],
    lines: { pick: "Let's timebox this.", kill: 'Done done.', death: 'Moving it to next sprint...' },
  },

  cache: {
    id: 'cache', name: 'Cache', title: 'the Data Engineer', role: 'Marksman', lane: 'bot',
    emoji: '💾', color: 0x5c7cfa, difficulty: 3, ranged: true,
    blurb: 'Remembers every mistake you made. Serves them back to you in under 2 ms.',
    look: { outfit: 'flannel', hat: 'snapback', prop: 'usb', palette: [0x5c7cfa, 0xd64545] },
    base:   { hp: 545, mana: 310, ad: 59, ap: 0, armor: 22, mr: 30, as: 0.67, range: 520, ms: 330 },
    growth: { hp: 87,  mana: 36,  ad: 3.5, armor: 3.4, mr: 1.2, as: 0.024 },
    skills: {
      q: { name: 'Batch Job', icon: '🗃️', type: 'projectile', mana: 40, cd: 6.5, color: 0x5c7cfa,
           range: 960, speed: 1850, width: 75, pierce: true, cdRefundOnHit: { slot: 'all', ms: 1000 }, dmg: { base: 58, perLevel: 12, ad: 0.75 },
           mark: { tag: 'stale', ms: 6000, max: 3 },
           desc: 'Fires a piercing batch bolt; hitting a champion refunds 1s off ALL cooldowns and adds a Stale stack (max 3, 6s).' },
      w: { name: 'Cache Line', icon: '🪞', type: 'echo', mana: 40, cd: 14, color: 0x91a7ff,
           echo: { armMs: 5000, delayMs: 1200, mulPct: 0.55, exclude: ['w', 'r'] }, bot: 'self',
           desc: 'Stores your next Q or E (within 5s). It fires a free copy of itself 1.2s later at 55% power, aimed the same way.' },
      e: { name: 'Failover', icon: '🔀', type: 'blink', mana: 50, cd: 15, color: 0xffffff,
           range: 400, untarget: { ms: 400 },
           desc: 'Instantly blinks to a standby position and stays untargetable for 0.4s while the failover completes. Storable by Cache Line: the copy blinks too.' },
      r: { name: 'Full Table Scan', icon: '🧮', type: 'projectile', mana: 100, cd: 78, color: 0xd64545,
           range: 2100, speed: 2450, width: 115, pierce: true, dmg: { base: 175, perLevel: 22, ad: 0.95 },
           detonate: { tag: 'stale', pctPerStack: 0.15 },
           desc: 'Fires a lane-wide beam through every enemy; each Stale stack on a champion adds +15% of the hit as true damage.' },
    },
    build: ['mouse', 'jetpack', 'rgb_keyboard', 'energy_crate', 'ultrawide', 'letter_opener'],
    lines: { pick: 'SELECT * FROM enemies;', kill: 'Row deleted.', death: 'Cache miss...' },
  },

  hr: {
    id: 'hr', name: 'Hira', title: 'the People Partner', role: 'Support', lane: 'support',
    emoji: '🤝', color: 0xf7a072, difficulty: 2, ranged: true,
    blurb: 'Keeps the team together with snacks, policies and the occasional mandatory meeting.',
    look: { outfit: 'blazer', hat: 'bun', prop: 'clipboard', palette: [0x6d597a, 0xf7a072] },
    base:   { hp: 545, mana: 420, ad: 44, ap: 0, armor: 23, mr: 30, as: 0.62, range: 460, ms: 330 },
    growth: { hp: 89,  mana: 43,  ad: 2.6, armor: 3.5, mr: 1.2, as: 0.01 },
    skills: {
      q: { name: 'Feedback Hook', icon: '💬', type: 'projectile', mana: 55, cd: 11, color: 0xf7a072,
           range: 880, speed: 1650, width: 75, dmg: { base: 60, perLevel: 14, ap: 0.5 }, charm: { ms: 1100 },
           desc: 'Sends a flirty meeting invite: the first enemy hit is CHARMED for 1.1s and walks toward you, unable to attack or cast.' },
      w: { name: 'Buddy System', icon: '🪢', type: 'link', targets: 'ally', mana: 60, cd: 14, color: 0x7ed957,
           range: 700, link: { ms: 6000, sharePct: 0.5, breakRange: 900, pairRange: 700, heal: { base: 40, perLevel: 9, ap: 0.25 } }, bot: 'peel',
           desc: 'Links an ally with the teammate nearest to them (you count). For 6s each takes only half of the damage dealt to either; the rest is shared. Breaks beyond 900 px.' },
      e: { name: 'Policy Update', icon: '📜', type: 'zone', mana: 55, cd: 10, color: 0xffd8a8,
           range: 750, radius: 225, duration: 3000, tickMs: 500, dmg: { base: 14, perLevel: 3, ap: 0.1 }, slow: { pct: 0.45, ms: 700 },
           desc: 'Spreads a 3s policy puddle that slows and burns everyone standing inside.' },
      r: { name: 'Mandatory Meeting', icon: '📅', type: 'circle', mana: 110, cd: 82, color: 0xff6b6b,
           range: 800, radius: 360, delay: 520, dmg: { base: 145, perLevel: 19, ap: 0.58 }, silence: { ms: 1800 }, slow: { pct: 0.4, ms: 1800 },
           desc: 'Calls an all-hands: after 0.52s enemies in the area are damaged, slowed 40% and SILENCED for 1.8s.' },
    },
    build: ['power_bank', 'sneakers', 'rubber_duck', 'team_lunch', 'cloud_credits', 'vpn_hoodie'],
    lines: { pick: "Let's circle back.", kill: 'Your position has been eliminated.', death: "I'll take this offline..." },
  },

  lint: {
    id: 'lint', name: 'Lint', title: 'the Code Reviewer', role: 'Controller', lane: 'mid',
    emoji: '📝', color: 0xe17055, difficulty: 3, ranged: true,
    blurb: 'Has never approved a pull request on the first try. Never will.',
    look: { outfit: 'cardigan', hat: 'monocle', prop: 'redpen', palette: [0xe17055, 0x2d3436] },
    base:   { hp: 525, mana: 430, ad: 46, ap: 0, armor: 21, mr: 30, as: 0.63, range: 470, ms: 330 },
    growth: { hp: 85,  mana: 43,  ad: 2.9, armor: 3.4, mr: 1.2, as: 0.01 },
    skills: {
      q: { name: 'Nit Pin', icon: '✏️', type: 'place', mana: 30, cd: 3.5, color: 0xff7675,
           range: 760, obj: { kind: 'pin', pin: 'nit', r: 115, ms: 30000, group: 'pins', maxActive: 5, armMs: 200, trigger: 'enemy', hideAfterMs: 1500 },
           dmg: { base: 65, perLevel: 14, ap: 0.55 }, slow: { pct: 0.35, ms: 1300 }, mark: { tag: 'nit', ms: 6000, max: 4 }, bot: 'opener',
           desc: 'Pins a comment on the map (max 5 pins total, 30s). Arms quickly (0.2s); the first enemy to touch it takes damage, a slow and a Nit stack.' },
      w: { name: 'Blocker Pin', icon: '🛑', type: 'place', mana: 42, cd: 8, color: 0xd63031,
           range: 760, obj: { kind: 'pin', pin: 'block', r: 120, ms: 30000, group: 'pins', maxActive: 5, armMs: 200, trigger: 'enemy', hideAfterMs: 1500 },
           dmg: { base: 62, perLevel: 13, ap: 0.55 }, disarm: { ms: 1800 }, mark: { tag: 'nit', ms: 6000, max: 4 }, bot: 'opener',
           desc: 'Pins a Request Changes blocker (0.2s arm): the first enemy to touch it is damaged and DISARMED (1.8s: no basic attacks, skills still work) and gains a Nit stack.' },
      e: { name: 'Suggestion Pin', icon: '💡', type: 'place', mana: 38, cd: 7, color: 0x55efc4,
           range: 760, obj: { kind: 'pin', pin: 'suggest', r: 125, ms: 30000, group: 'pins', maxActive: 5, armMs: 120, trigger: 'ally', hideAfterMs: 0 },
           heal: { base: 65, perLevel: 12, ap: 0.42 }, duration: 2000, buff: { msPct: 0.25 }, bot: 'skip',
           desc: 'Pins a friendly suggestion: the first ALLY to touch it is healed and gets +25% move speed. Enemies see it and avoid it.' },
      r: { name: 'Merge When Resolved', icon: '🧨', type: 'resolve', mana: 90, cd: 70, color: 0xe17055,
           resolve: { group: 'pins', radiusMul: 1.5, dmgMul: 1.0, chainWidth: 72, chainDmgMul: 0.8, chainSlow: { pct: 0.25, ms: 900 }, detonate: { tag: 'nit', pctPerStack: 0.18 } }, bot: 'self',
           desc: 'Resolves every thread: ALL your pins detonate at once with a 1.5x radius and normal effects, AND lightning arcs sequentially between consecutive pins in placement order (1 -> 2 -> 3 -> 4 -> 5), shocking enemies along each line for 80% damage, a slow and a Nit stack. Each Nit stack on a hit champion adds +18% true damage. Needs at least one pin.' },
    },
    build: ['tech_book', 'smartwatch', 'headphones', 'cloud_credits', 'stackoverflow', 'vpn_hoodie'],
    lines: { pick: 'Nit: everything.', kill: 'Changes requested.', death: 'LGTM... wait... no...' },
  },

  // ── 2026-11-25 "Night Shift" hires ──
  barista: {
    id: 'barista', name: 'Brew', title: 'the Office Barista', role: 'Support', lane: 'support',
    emoji: '☕', color: 0xc8864a, difficulty: 3, ranged: true,
    blurb: 'Knows everyone\'s order and everyone\'s secrets. Runs the break room, and so runs the office.',
    look: { outfit: 'barista', hat: 'flatcap', prop: 'mug', palette: [0x6f4e37, 0xf5e6d3] },
    kit: { mix: { max: 3, expireMs: 22000 } },
    base:   { hp: 555, mana: 410, ad: 45, ap: 0, armor: 24, mr: 30, as: 0.63, range: 480, ms: 330 },
    growth: { hp: 90,  mana: 42,  ad: 2.7, armor: 3.5, mr: 1.2, as: 0.011 },
    skills: {
      q: { name: 'Espresso Shot', icon: '☕', type: 'projectile', mana: 35, cd: 5, color: 0xc8864a, addMix: 'S',
           range: 740, speed: 1700, width: 80, count: 3, spread: 28, dmg: { base: 55, perLevel: 12, ap: 0.48 }, slow: { pct: 0.25, ms: 1200 }, blind: { ms: 1000 },
           desc: 'Sprays three streams of scalding coffee that burn, slow and BLIND (1s: basic attacks miss). Adds a SHOT to your mix.' },
      w: { name: 'Steamed Milk', icon: '🥛', type: 'allies', mana: 40, cd: 7.5, color: 0xf5e6d3, addMix: 'M',
           radius: 520, duration: 3000, heal: { base: 58, perLevel: 12, ap: 0.4 }, buff: { msPct: 0.15 },
           desc: 'Steams a round of milk: heals nearby allies and speeds them up. Adds MILK to your mix.' },
      e: { name: 'Syrup Spill', icon: '🍯', type: 'circle', mana: 40, cd: 7.5, color: 0xffb347, addMix: 'G',
           range: 740, radius: 220, delay: 280, dmg: { base: 52, perLevel: 11, ap: 0.45 }, slow: { pct: 0.5, ms: 1800 },
           desc: 'Spills sticky syrup: a blast that slows 50%. Adds SYRUP to your mix.' },
      r: { name: 'Serve', icon: '🛎️', type: 'serve', mana: 85, cd: 52, color: 0x7ed957,
           serve: {
             range: 740, sizeMul: [0.7, 0.9, 1.0],
             outcomes: {
               shot:  { name: 'Triple Espresso', type: 'circle', radius: 290, delay: 380, range: 740, dmg: { base: 200, perLevel: 26, ap: 0.8 }, stun: { ms: 850 }, fx: 'serveShot', color: 0xc8864a },
               milk:  { name: 'Latte Art', type: 'allies', radius: 650, duration: 3000, heal: { base: 165, perLevel: 22, ap: 0.58 }, shield: { base: 100, perLevel: 13, ap: 0.35 }, fx: 'serveMilk', color: 0xf5e6d3 },
               syrup: { name: 'Sugar Rush', type: 'allies', radius: 650, duration: 4000, buff: { msPct: 0.35, as: 0.35 }, fx: 'serveSugar', color: 0xffb347 },
               mocha: { name: 'Mocha Break', type: 'zone', radius: 340, range: 740, duration: 4000, tickMs: 500, heal: { base: 20, perLevel: 4, ap: 0.1 }, dmg: { base: 26, perLevel: 5, ap: 0.12 }, slow: { pct: 0.35, ms: 700 }, fx: 'serveMocha', color: 0x7ed957 },
               plain: { name: 'Plain Drip', type: 'circle', radius: 210, delay: 300, range: 740, dmg: { base: 85, perLevel: 13, ap: 0.45 }, slow: { pct: 0.35, ms: 1000 }, fx: 'servePlain', color: 0x8d6e63 },
             },
           }, bot: 'opener',
           desc: 'Serves your mix (up to 3 ingredients, 22s). Mostly SHOT: stunning blast. Mostly MILK: team heal+shield. Mostly SYRUP: team speed. A tie or all three: Mocha zone. Empty: a drip blast. Fewer ingredients, weaker serve.' },
    },
    build: ['power_bank', 'sneakers', 'team_lunch', 'headphones', 'firewall', 'midnight_oil'],
    lines: { pick: 'One oat-milk latte for the whole team!', kill: 'Order up!', death: 'Out of beans...' },
  },

  oncall: {
    id: 'oncall', name: 'Pager', title: 'the On-Call SRE', role: 'Jungler', lane: 'jungle',
    emoji: '📟', color: 0xff5252, difficulty: 3, ranged: false,
    blurb: 'Has not slept through the night since 2019. Answers every page within a minute, and arrives angry.',
    look: { outfit: 'hoodie', hat: 'sleepmask', prop: 'pager', palette: [0x2b2d42, 0xff5252] },
    base:   { hp: 615, mana: 300, ad: 64, ap: 0, armor: 30, mr: 32, as: 0.67, range: 140, ms: 345 },
    growth: { hp: 97,  mana: 34,  ad: 4.1, armor: 4, mr: 1.6,  as: 0.012 },
    skills: {
      q: { name: 'Ping', icon: '📶', type: 'dash', mana: 35, cd: 7, color: 0xff5252,
           range: 560, toTarget: true, targets: 'enemy', hitRadius: 65, phase: { maxWall: 200 }, dmg: { base: 52, perLevel: 11, ad: 0.6 }, slow: { pct: 0.4, ms: 1500 },
           detonate: { tag: 'paged', pctPerStack: 0.22 },
           desc: 'Pings a target and rushes onto it, slowing them 40%; +22% true damage if they are Paged. Works on monsters to hop between camps.' },
      w: { name: 'Page Everyone', icon: '📟', type: 'projectile', mana: 50, cd: 12, color: 0xffb347,
           range: 1400, speed: 1800, width: 90, pierce: true, champOnly: true, dmg: { base: 45, perLevel: 10, ad: 0.45 }, slow: { pct: 0.3, ms: 1500 },
           mark: { tag: 'paged', ms: 6000, max: 1 },
           desc: 'Sends a long-range alert through every champion in a line: damage, slow, and a Paged mark that Ping cashes in.' },
      e: { name: 'Postmortem', icon: '📋', type: 'circle', mana: 55, cd: 16, color: 0xffffff,
           range: 0, radius: 270, delay: 150, dmg: { base: 55, perLevel: 12, ad: 0.5 }, fear: { ms: 800 }, slow: { pct: 0.4, ms: 1500 },
           desc: 'Reads the incident report out loud: after 0.15s enemies nearby take damage, FLEE in fear for 0.8s, then stay slowed 40% for 1.5s.' },
      r: { name: 'Rollback', icon: '⏮️', type: 'rewind', mana: 100, cd: 90, color: 0xff1744,
           rewind: { lookbackMs: 3000, radius: 900, pos: true, hp: true, cleanse: true, allies: true }, bot: 'self',
           desc: 'Rolls the whole team back 3s: you and every ally within 900 px return to where they stood and regain the HP they had (never lose HP), and are cleansed.' },
    },
    build: ['red_pen', 'sneakers', 'gauntlet', 'kanban', 'rgb_keyboard', 'standing_desk'],
    lines: { pick: 'Acknowledged.', kill: 'Incident resolved.', death: 'Escalating to the next on-call...' },
  },

  // ── Roster expansion, batch 1 (docs/superpowers/specs/2026-12-01-new-champions-batch1-design.md) ──
  lex: {
    id: 'lex', name: 'Lex', title: 'the Lawyer', role: 'Juggernaut', lane: 'top',
    emoji: '⚖️', color: 0x1f3a6b, difficulty: 2, ranged: false,
    blurb: 'Bills by the hour. Collects by the stack.',
    look: { outfit: 'suit', hat: 'none', prop: 'briefcase', palette: [0x1f3a6b, 0xd4af37] },
    kit: { bleed: { max: 5, ms: 4500, tickMs: 500, perHit: 1, tick: { base: 2.2, perLevel: 0.6, ad: 0.03 } } },
    base:   { hp: 665, mana: 290, ad: 64, ap: 0, armor: 36, mr: 33, as: 0.65, range: 125, ms: 335 },
    growth: { hp: 108, mana: 30,  ad: 4,  armor: 4.5, mr: 1.6, as: 0.01 },
    skills: {
      q: { name: 'Cross-Examination', icon: '📜', type: 'cone', mana: 30, cd: 6.5, color: 0xd4af37,
           range: 345, angle: 105, delay: 130, dmg: { base: 60, perLevel: 13, ad: 0.72 }, bleed: { stacks: 2 },
           desc: 'Slashes a wide cone with paperwork. Each enemy hit gains 2 stacks of Bleed.' },
      w: { name: 'Exhibit A', icon: '📌', type: 'place', mana: 35, cd: 9, color: 0xffe08a,
           range: 640, obj: { kind: 'pin', pin: 'exhibit', r: 105, ms: 30000, group: 'exhibit', maxActive: 3, armMs: 200, trigger: 'enemy', hideAfterMs: 2000 },
           bleed: { stacks: 2 }, slow: { pct: 0.35, ms: 1300 }, bot: 'skip',
           desc: 'Plants a hidden exhibit (up to 3, 0.2s arm). The first enemy to step on it gains 2 stacks of Bleed and is slowed; the exhibit is used up. Closing Argument detonates every live exhibit.' },
      e: { name: 'Subpoena', icon: '📨', type: 'dash', mana: 38, cd: 9, color: 0xc9a227,
           range: 540, toTarget: true, targets: 'enemy', hitRadius: 75, stopAtFirst: true, dmg: { base: 58, perLevel: 12, ad: 0.62 },
           bleed: { stacks: 1 }, slow: { pct: 0.35, ms: 1500 },
           desc: 'Serves a subpoena: dashes onto an enemy, damaging and slowing it and adding a Bleed stack.' },
      r: { name: 'Closing Argument', icon: '👨‍⚖️', type: 'target', mana: 80, cd: 75, color: 0xff5a5a,
           range: 450, targets: 'enemyChamp', needBleed: true, dmg: { base: 80, perLevel: 14, ad: 0.5 },
           trueBleed: { perStack: { base: 18, perLevel: 5, ad: 0.15 }, missingHpPctPerStack: 0.03 }, consumeBleed: true, killRefund: { pct: 0.5 },
           exhibits: { group: 'exhibit', radiusMul: 1.4, dmg: { base: 40, perLevel: 9, ad: 0.35 }, perStack: 0.25, bleed: { stacks: 1 } },
           desc: 'Needs a Bleeding champion. Cashes in every stack as true damage plus a share of missing health, and detonates all your exhibits: a burst that grows with the Bleed on each enemy caught. A kill refunds half the cooldown.' },
    },
    build: ['mouse', 'sneakers', 'gauntlet', 'kanban', 'standing_desk', 'armor_shredder'],
    lines: { pick: 'I will see you in court.', kill: 'Case closed.', death: 'Objection overruled.' },
  },

  closer: {
    id: 'closer', name: 'Closer', title: 'the Sales Rep', role: 'Skirmisher', lane: 'top',
    emoji: '🤝', color: 0x1fb5a8, difficulty: 3, ranged: false,
    blurb: 'Never takes no for an answer. Takes your health instead.',
    look: { outfit: 'shirt', hat: 'none', prop: 'lanyard', palette: [0x1fb5a8, 0xffffff] },
    kit: { lifesteal: { pct: 0.10, unitPct: 0.03, cap: 0.30 }, res: { key: 'leads', max: 5, start: 0, gainPerSec: 0, show: 'leads', gainOnHit: 1 } },
    base:   { hp: 630, mana: 300, ad: 65, ap: 0, armor: 32, mr: 32, as: 0.68, range: 125, ms: 350 },
    growth: { hp: 102, mana: 34,  ad: 4.2, armor: 4.3, mr: 1.6, as: 0.014 },
    skills: {
      q: { name: 'Pitch, Follow-up, Close', icon: '🏃', type: 'dash', mana: 30, cd: 7.5, color: 0x1fb5a8,
           range: 310, hitRadius: 95, stopAtFirst: true, dmg: { base: 26, perLevel: 6, ad: 0.36 },
           recast: { ms: 3500, mode: 'dashChain' },
           dashChain: {
             gapMs: 150,
             steps: [
               { range: 310, hitRadius: 95, stopAtFirst: true, dmg: { base: 26, perLevel: 6, ad: 0.36 } },
               { range: 310, hitRadius: 95, stopAtFirst: true, dmg: { base: 26, perLevel: 6, ad: 0.36 } },
               { range: 360, hitRadius: 120, stopAtFirst: true, dmg: { base: 48, perLevel: 10, ad: 0.55 }, airborne: { ms: 700 } },
             ],
           },
           desc: 'Press Q up to three times within 3.5s: lunge, lunge again, then a closing slam that knocks the target into the air. Later presses auto-aim at the nearest enemy champion.' },
      w: { name: 'Quota Pressure', icon: '📈', type: 'self', mana: 25, cd: 10, color: 0xffa94d,
           buff: { msPct: 0, lifestealPct: 0 }, duration: 3500,
           spend: { res: 'leads', min: 1, max: 5, per: { buff: { msPct: 0.06, lifestealPct: 0.035 }, shield: { base: 16, perLevel: 3, hp: 0.012 } } },
           desc: 'Spends all your leads (every hit on an enemy champion earns one, max 5). Per lead: +6% move speed, +3.5% lifesteal and a shield for 3.5s. Needs 1 lead.' },
      e: { name: 'Counteroffer', icon: '📄', type: 'circle', mana: 35, cd: 8.5, color: 0xff9f43,
           range: 0, radius: 265, delay: 160, dmg: { base: 64, perLevel: 14, ad: 0.7 }, slow: { pct: 0.3, ms: 1500 },
           self: { duration: 3000, shield: { base: 62, perLevel: 11, hp: 0.045 } },
           desc: 'Slaps a counteroffer on the table: you gain a shield, then enemies around you are damaged and slowed.' },
      r: { name: 'Quota Season', icon: '💼', type: 'circle', mana: 60, cd: 72, color: 0xffd23f,
           range: 0, radius: 320, delay: 200, dmg: { base: 95, perLevel: 16, ad: 0.65 }, killRefund: { pct: 1, slot: 'q' },
           self: { duration: 3000, heal: { base: 40, perLevel: 7, ad: 0.25 } },
           spend: { res: 'leads', min: 1, max: 5, per: { dmg: 0.25, radius: 0.04, shield: { base: 24, perLevel: 4, hp: 0.015 } } },
           desc: 'Closes the quarter around you after 0.2s. Spends all your leads: each one adds damage, healing, radius and a shield. A kill resets Q. Needs 1 lead.' },
    },
    build: ['mouse', 'sneakers', 'gauntlet', 'kanban', 'standing_desk', 'armor_shredder'],
    lines: { pick: "Let's circle back.", kill: 'Deal closed.', death: 'Fine, a discount then.' },
  },

  growth: {
    id: 'growth', name: 'Growth', title: 'the Growth Hacker', role: 'Jungler', lane: 'jungle',
    emoji: '📊', color: 0x5fd35f, difficulty: 3, ranged: false,
    blurb: 'Everything is a funnel. Including you.',
    look: { outfit: 'hoodie', hat: 'none', prop: 'laptop', palette: [0x5fd35f, 0xff8a1f] },
    kit: { stacks: { key: 'growth', max: 40, perStack: { ad: 0.4 }, keepOnDeath: true } },
    base:   { hp: 605, mana: 320, ad: 61, ap: 0, armor: 28, mr: 32, as: 0.68, range: 125, ms: 350 },
    growth: { hp: 98,  mana: 36,  ad: 3.8, armor: 4, mr: 1.6, as: 0.012 },
    skills: {
      q: { name: 'Growth Loop', icon: '🔁', type: 'target', mana: 35, cd: 6, color: 0x5fd35f,
           range: 575, targets: 'enemy', dmg: { base: 52, perLevel: 11, ad: 0.55 }, vsUnitsMul: 1.35,
           stackOnKill: { minion: 1, small: 1, medium: 2, big: 3, epic: 0 }, killRefund: { pct: 0.5, slot: 'q' },
           desc: 'Hits any enemy. Killing a bug or camp with it grants permanent Growth (+0.4 attack damage each, max 40, kept on death) and refunds half its cooldown.' },
      w: { name: 'Track & Tag', icon: '🏷️', type: 'projectile', mana: 40, cd: 11, color: 0xff8a1f,
           range: 800, speed: 1800, width: 70, dmg: { base: 45, perLevel: 10, ad: 0.4 },
           mark: { tag: 'tracked', ms: 6000, max: 1, own: true }, markAlso: { tag: 'spotted', ms: 3000, max: 1 },
           desc: 'Tags the first champion hit as Tracked for 6s (visible to them) and spots them for 3s. Hockey Stick needs your own Tracked mark.' },
      e: { name: 'Viral Burst', icon: '💥', type: 'circle', input: 'hold', mana: 45, cd: 8.5, color: 0x7ee07e,
           hold: { minMs: 180, maxMs: 950, moveSlow: 0.25, quick: 0.35, scale: { radius: [0.75, 1.3], dmg: [0.75, 1.35] },
                   fullMark: { at: 0.8, mark: { tag: 'tracked', ms: 6000, max: 1, own: true } } },
           range: 0, radius: 260, delay: 0, dmg: { base: 50, perLevel: 11, ad: 0.5 },
           healOnHit: { base: 18, perLevel: 4, ad: 0.18, units: true, max: 3 },
           desc: 'Hold to charge a burst around you (up to 0.95s): more radius and damage the longer you hold. A full charge also marks every champion hit as Tracked. Heals you for each of up to 3 targets hit, bugs included.' },
      r: { name: 'Hockey Stick', icon: '🚀', type: 'dash', mana: 90, cd: 85, color: 0xffb347,
           range: 1400, speed: 2200, toTarget: true, targets: 'enemyChamp', requires: { mark: 'tracked', own: true },
           hitRadius: 70, stopAtFirst: true, phase: { maxWall: 200 }, dmg: { base: 120, perLevel: 19, ad: 0.68 },
           shield: { base: 90, perLevel: 11, hp: 0.045 }, duration: 3000,
           desc: 'Needs an enemy champion you Tracked: rockets onto it, dealing damage and gaining a shield. Consumes Tracked.' },
    },
    build: ['red_pen', 'sneakers', 'gauntlet', 'kanban', 'rgb_keyboard', 'standing_desk'],
    lines: { pick: 'Up and to the right.', kill: 'Conversion!', death: 'Churned.' },
  },

  wire: {
    id: 'wire', name: 'Wire', title: 'the UX Designer', role: 'Mage', lane: 'mid',
    emoji: '✏️', color: 0x35e0c0, difficulty: 2, ranged: true,
    blurb: 'Makes it look good, then makes you look like a placeholder.',
    look: { outfit: 'turtleneck', hat: 'glasses', prop: 'tablet', palette: [0x35e0c0, 0xffffff] },
    base:   { hp: 530, mana: 440, ad: 46, ap: 0, armor: 22, mr: 30, as: 0.63, range: 480, ms: 330 },
    growth: { hp: 88,  mana: 44,  ad: 2.9, armor: 3.4, mr: 1.2, as: 0.01 },
    skills: {
      q: { name: 'Sketch', icon: '✏️', type: 'projectile', mana: 40, cd: 5.5, color: 0x35e0c0,
           range: 880, speed: 1950, width: 80, dmg: { base: 68, perLevel: 14, ap: 0.62 },
           mark: { tag: 'sketch', ms: 4000, max: 1 }, slow: { pct: 0.28, ms: 1100 },
           desc: 'Draws a line of ink: damages and slows the first enemy hit and Sketches champions for 4s.' },
      w: { name: 'Auto Layout', icon: '📐', type: 'place', input: 'drag', mana: 40, cd: 11, color: 0x7ef0dc,
           range: 640, obj: { kind: 'guide', len: 520, thick: 44, ms: 5000, maxActive: 1, rehitMs: 500, allyHaste: { msPct: 0.3, ms: 1200 } },
           slow: { pct: 0.35, ms: 900 }, bot: 'skip',
           desc: 'Press W at the start point, drag and release: a layout guide (max 520 px) stands for 5s. Allies crossing it gain +30% move speed for 1.2s, enemies crossing it are slowed 35%.' },
      e: { name: 'Lo-Fi Filter', icon: '🔲', type: 'circle', mana: 55, cd: 12, color: 0x35e0c0,
           range: 740, radius: 195, delay: 320, dmg: { base: 68, perLevel: 14, ap: 0.55 }, poly: { ms: 900 },
           desc: 'After 0.32s, enemies inside collapse to a wireframe for 0.9s: no skills, no attacks, slowed movement.' },
      r: { name: 'Final Mockup', icon: '🖼️', type: 'line', input: 'drag', mana: 90, cd: 76, color: 0x2ad0b0,
           range: 800, reach: 900, width: 300, delay: 520, dmg: { base: 205, perLevel: 26, ap: 0.85 }, poly: { ms: 1100 },
           desc: 'Press R at the start point, drag to the end and release: after 0.52s a long artboard (up to 800 px, 300 px wide) lands along the line for heavy damage and a 1.1s wireframe.' },
    },
    build: ['tech_book', 'sneakers', 'headphones', 'frost_cache', 'stackoverflow', 'freeze_frame'],
    lines: { pick: 'Can we align this?', kill: 'Pixel-perfect.', death: 'Missing asset.' },
  },

  indie: {
    id: 'indie', name: 'Indie', title: 'the Game Developer', role: 'Marksman', lane: 'bot',
    emoji: '🎮', color: 0x9b6bff, difficulty: 2, ranged: true,
    blurb: 'Ships in early access. Crits in beta.',
    look: { outfit: 'hoodie', hat: 'headphones', prop: 'joystick', palette: [0x9b6bff, 0x7cf7c8] },
    kit: { crunch: { every: 3, pctMaxHp: 0.065, min: { base: 24, perLevel: 3.5 }, unitPct: 0.35, capMonster: 155, capEpic: 105, idleResetMs: 5000, qCdRefundMs: 1000 } },
    base:   { hp: 555, mana: 300, ad: 61, ap: 0, armor: 24, mr: 30, as: 0.67, range: 520, ms: 330 },
    growth: { hp: 90,  mana: 36,  ad: 3.5, armor: 3.5, mr: 1.2, as: 0.023 },
    skills: {
      q: { name: 'Tumble', icon: '🌀', type: 'dash', mana: 25, cd: 4.8, color: 0x9b6bff,
           range: 340, tumble: { empowerMs: 3500, bonus: { base: 28, perLevel: 6, ad: 0.48 }, resetAttack: true },
           desc: 'Rolls away. Your next attack within 3.5s deals bonus damage and fires instantly.' },
      w: { name: 'Crash Report', icon: '🪟', type: 'projectile', mana: 40, cd: 7, color: 0xff5a5a,
           range: 920, speed: 1950, width: 85, pierce: true, dmg: { base: 58, perLevel: 12, ad: 0.66 }, crunchCount: true,
           desc: 'Throws a piercing error dialog. Hitting with it counts as one basic attack for Crunch Counter.' },
      e: { name: 'Save Point', icon: '💾', type: 'place', mana: 35, cd: 13, color: 0x7cf7c8,
           range: 0, obj: { kind: 'beacon', r: 60, ms: 8000, maxActive: 1, noRecall: true, saveHp: true },
           recast: { ms: 8000, mode: 'toObj' }, bot: 'skip',
           desc: 'Saves your game right here for 8s. Press E again to load it: you teleport back to the save point and your health is restored to what it was when you saved.' },
      r: { name: 'Gold Master', icon: '🏆', type: 'self', mana: 80, cd: 70, color: 0xffd23f,
           buff: { as: 0.25, crunchEvery: 2 }, duration: 7000, resetOnCast: ['q'],
           desc: 'Goes gold: +25% attack speed and Crunch Counter triggers every 2nd attack for 7s. Resets Tumble.' },
    },
    build: ['mouse', 'jetpack', 'crit_compiler', 'grievous_linter', 'ultrawide', 'armor_shredder'],
    lines: { pick: 'Playtest time.', kill: 'Achievement unlocked.', death: 'Game over, insert coin.' },
  },

  mod: {
    id: 'mod', name: 'Mod', title: 'the Community Moderator', role: 'Warden', lane: 'support',
    emoji: '🔨', color: 0x7a8aa0, difficulty: 2, ranged: true,
    blurb: 'Closes threads. Opens a very large cooldown.',
    look: { outfit: 'hoodie', hat: 'headset', prop: 'hammer', palette: [0x7a8aa0, 0xe04848] },
    base:   { hp: 545, mana: 410, ad: 45, ap: 0, armor: 24, mr: 30, as: 0.62, range: 460, ms: 330 },
    growth: { hp: 88,  mana: 44,  ad: 2.6, armor: 3.5, mr: 1.2, as: 0.01 },
    skills: {
      q: { name: 'Flag Post', icon: '🚩', type: 'place', mana: 45, cd: 8, color: 0xe04848,
           range: 650, obj: { kind: 'pin', pin: 'flag', r: 90, ms: 25000, maxActive: 3, armMs: 300, trigger: 'enemy', champOnly: true, hideAfterMs: 0 },
           dmg: { base: 60, perLevel: 13, ap: 0.55 }, mark: { tag: 'spotted', ms: 3000, max: 1 },
           desc: 'Plants a visible flag (up to 3). The first enemy champion to step on it takes damage and is Spotted for 3s; the flag is used up.' },
      w: { name: 'Rules of Engagement', icon: '🧱', type: 'place', mana: 60, cd: 14, color: 0x9fb4d0,
           range: 450, obj: { kind: 'firewall', len: 420, thick: 28, ms: 3500, orient: 'perp', maxActive: 1, integrity: { base: 220, perLevel: 45, ap: 0.8 } },
           desc: 'Raises a firewall across the aim for 3.5s. It absorbs enemy projectiles until it breaks; each one shaves 1s off this cooldown (max 3s).' },
      e: { name: 'Mute', icon: '🔇', type: 'target', mana: 55, cd: 13, color: 0x8892a6,
           range: 600, targets: 'enemyChamp', dmg: { base: 40, perLevel: 9, ap: 0.4 }, silence: { ms: 1100 },
           desc: 'Mutes an enemy champion for 1.1s: no skills.' },
      r: { name: 'Community Guidelines', icon: '🚫', type: 'zone', mana: 100, cd: 75, color: 0xe04848,
           range: 700, radius: 360, delay: 300, duration: 4500, tickMs: 250, ground: { lingerMs: 350 },
           desc: 'After 0.3s, a no-fly zone for 4.5s: enemies inside cannot dash, blink, swap or Flash.' },
    },
    build: ['power_bank', 'sneakers', 'rubber_duck', 'team_lunch', 'headphones', 'stackoverflow'],
    lines: { pick: 'Please read the rules.', kill: 'Banned.', death: 'Appeal denied.' },
  },

  // @@NEW_CHAMPIONS_B1_END (insert batch 1 entries ABOVE this line)
  // ── Roster expansion, batch 2 (docs/superpowers/specs/2026-12-01-new-champions-batch2-design.md) ──
  ledger: {
    id: 'ledger', name: 'Ledger', title: 'the Accountant', role: 'Juggernaut', lane: 'top',
    emoji: '🧾', color: 0x2e7d5b, difficulty: 2, ranged: false,
    blurb: 'Every hit is an expense. Every kill is a write-off. Nobody has ever audited him and lived.',
    look: { outfit: 'vest', hat: 'visor', prop: 'calculator', palette: [0x2e7d5b, 0xf4e04d] },
    kit: {
      stance: { names: ['solvent', 'overdraft'], default: 'solvent', forced: true, affectsSkills: true,
                mods: { solvent: {}, overdraft: { msPct: 0.2, as: 0.3, adPct: 0.12, armorPct: -0.15, mrPct: -0.15 } } },
      budget: { max: { base: 95, perLevel: 18, hp: 0.06 }, regenDelayMs: 3500, regenPctPerSec: 0.08, overdraftMs: 4500, restorePct: 0.4,
                forms: { ok: 'solvent', broke: 'overdraft' }, hpFloor: 1 },
    },
    base:   { hp: 650, mana: 330, ad: 62, ap: 0, armor: 36, mr: 34, as: 0.64, range: 125, ms: 335 },
    growth: { hp: 106, mana: 34,  ad: 3.9, armor: 4.6, mr: 2, as: 0.01 },
    skills: {
      q: { name: 'Audit Trail', icon: '🧾', type: 'line', mana: 32, cd: 6.5, color: 0x2e7d5b,
           range: 500, width: 140, delay: 180, dmg: { base: 64, perLevel: 13, ad: 0.62, hp: 0.03 }, slow: { pct: 0.32, ms: 1500 },
           stances: {
             overdraft: { name: 'Write-Off', icon: '🖍️', type: 'dash', mana: 30, cd: 6, color: 0xff5a3c, fx: 'writeOffDash',
                          range: 380, hitRadius: 85, dmg: { base: 55, perLevel: 12, ad: 0.75 },
                          desc: 'Overdraft: dashes forward writing off everything in the path.' },
           },
           desc: 'Solvent: prints a 480 px audit line that damages and slows (30%) everything in it.' },
      w: { name: 'Quarterly Close', icon: '📒', type: 'self', mana: 40, cd: 14, color: 0xf4e04d,
           duration: 2000, budget: { gainPct: 0.3 }, buff: { dmgReduction: 0.2 }, bot: 'skip',
           stances: {
             overdraft: { name: 'Bailout', icon: '🆘', type: 'self', mana: 0, cd: 20, color: 0xff5a3c, fx: 'bailout',
                          budget: { endOverdraft: true, restorePct: 0.5, hpCostPct: 0.12, nonLethal: true }, bot: 'skip',
                          desc: 'Overdraft only: ends Overdraft, refills the budget to 50% and costs 12% max HP (never lethal).' },
           },
           desc: 'Solvent: adds 30% of your budget and cuts damage taken by 20% for 2s.' },
      e: { name: 'Compound Interest', icon: '📈', type: 'zone', mana: 45, cd: 12, color: 0x7ed957,
           range: 0, radius: 250, duration: 3000, tickMs: 500, dmg: { base: 18, perLevel: 4, ad: 0.2, hp: 0.015 }, slow: { pct: 0.3, ms: 700 },
           desc: 'Opens an interest zone around you for 3s: enemies inside are damaged every tick and slowed.' },
      r: { name: 'Foreclosure', icon: '🔗', type: 'target', mana: 100, cd: 72, color: 0xf4e04d,
           range: 420, targets: 'enemyChamp', dmg: { base: 150, perLevel: 22, ad: 0.7, hp: 0.06 }, budget: { gainPct: 0.3 },
           disarm: { ms: 1800 }, slow: { pct: 0.3, ms: 1500 }, bot: 'skip',
           stances: {
             overdraft: { name: 'Liquidation', icon: '🏷️', type: 'circle', mana: 100, cd: 72, color: 0xff5a3c, fx: 'liquidate',
                          range: 0, radius: 340, delay: 200, dmg: { base: 180, perLevel: 24, ad: 0.8 },
                          healOnHit: { base: 40, perLevel: 8, hp: 0.03 }, knockback: { dist: 220 },
                          desc: 'Overdraft: a clearance sale blasts everyone nearby away and heals you for each champion hit.' },
           },
           desc: 'Solvent: forecloses on an enemy champion: heavy damage, disarm (1.8s), slow and +30% budget.' },
    },
    build: ['mouse', 'sneakers', 'gauntlet', 'kanban', 'standing_desk', 'server_rack'],
    lines: { pick: "Let's reconcile the accounts.", kill: 'Written off.', death: 'Over budget... again.' },
  },

  roadmap: {
    id: 'roadmap', name: 'Roadmap', title: 'the Product Manager', role: 'Vanguard', lane: 'top',
    emoji: '🗺️', color: 0x3f8cff, difficulty: 2, ranged: false,
    blurb: 'Moves fast and breaks timelines. Has never once shipped on the original date.',
    look: { outfit: 'shirt', hat: 'lanyard', prop: 'stickynotes', palette: [0x3f8cff, 0xfff1a8] },
    base:   { hp: 630, mana: 300, ad: 62, ap: 0, armor: 34, mr: 33, as: 0.65, range: 125, ms: 340 },
    growth: { hp: 105, mana: 32,  ad: 3.8, armor: 4.4, mr: 1.8, as: 0.01 },
    skills: {
      q: { name: 'Sticky Note', icon: '🗒️', type: 'projectile', mana: 40, cd: 7, color: 0xfff1a8,
           range: 620, speed: 1600, width: 70, dmg: { base: 60, perLevel: 13, ad: 0.6, hp: 0.03 }, slow: { pct: 0.4, ms: 1500 },
           desc: 'Throws a sticky note: damages and slows the first enemy hit by 40%.' },
      w: { name: 'Milestone', icon: '🚩', type: 'place', mana: 40, cd: 14, color: 0x3f8cff,
           range: 600, obj: { kind: 'beacon', r: 60, ms: 8000, maxActive: 1, noRecall: true }, bot: 'skip',
           desc: 'Plants a milestone flag for 8s. Pivot can run to it.' },
      e: { name: 'Pivot', icon: '↩️', type: 'dash', mana: 45, cd: 11, color: 0x6fa8ff,
           range: 420, hitRadius: 90, dmg: { base: 55, perLevel: 12, ad: 0.6 }, recast: { ms: 3000, mode: 'back', objFirst: 'beacon' },
           desc: 'Dashes forward hitting enemies in the path. Press E again within 3s, free: if your Milestone is up you run to it (and it is used up), otherwise you pivot back to where you started.' },
      r: { name: 'Hard Deadline', icon: '📅', type: 'charge', mana: 100, cd: 80, color: 0xff5252,
           range: 760, targets: 'enemyChamp', dmg: { base: 170, perLevel: 26, ad: 0.6, hp: 0.06 }, airborne: { ms: 900 },
           charge: { windupMs: 300, range: 760, speed: 1500, grabRadius: 75, maxCarry: 4, maxCarryNonChampion: 2, landRadius: 230, emptyRefundPct: 0.5, unstoppable: true },
           bot: 'skip',
           desc: 'After a 0.3s windup rushes forward unstoppable, carrying up to 4 enemies, then slams them down: damage and a 0.9s knock-up. Empty rush refunds half the cooldown.' },
    },
    build: ['mouse', 'sneakers', 'gauntlet', 'kanban', 'standing_desk', 'server_rack'],
    lines: { pick: 'Aligned on the plan.', kill: 'Deprioritized.', death: 'That was out of scope.' },
  },

  recruiter: {
    id: 'recruiter', name: 'Recruiter', title: 'the Headhunter', role: 'Assassin', lane: 'jungle',
    emoji: '🧲', color: 0xe0447c, difficulty: 3, ranged: false,
    blurb: 'Your skills are a great fit for her pipeline. Her pipeline is your health bar.',
    look: { outfit: 'suit', hat: 'earpiece', prop: 'briefcase', palette: [0xe0447c, 0x222b3a] },
    kit: { cv: { r: 50, ms: 12000, max: 6, deny: true, heal: { base: 20, perLevel: 3.5, ad: 0.08 },
                 cdrMs: { q: 700, w: 700, e: 700, r: 350 }, capMs: 4000, capWindowMs: 6000,
                 onSkillHit: { perVictim: 1, victimGapMs: 2000, atVictim: true }, onTakedown: 2 } },
    base:   { hp: 575, mana: 300, ad: 65, ap: 0, armor: 27, mr: 32, as: 0.67, range: 125, ms: 350 },
    growth: { hp: 94, mana: 34,  ad: 4.1, armor: 4, mr: 1.6, as: 0.012 },
    skills: {
      q: { name: 'Cold Call', icon: '📞', type: 'projectile', mana: 30, cd: 6, color: 0xe0447c,
           range: 740, speed: 1900, width: 64, dmg: { base: 55, perLevel: 12, ad: 0.65 },
           desc: 'Rings the first enemy hit for damage. A champion hit leaves a CV on the ground.' },
      w: { name: 'Non-Compete Clause', icon: '📄', type: 'circle', mana: 45, cd: 12, color: 0xff7eb6,
           range: 500, radius: 170, delay: 450, dmg: { base: 50, perLevel: 11, ad: 0.45 }, root: { ms: 1000 },
           desc: 'After 0.45s a contract binds everyone in the circle: damage and a 1s root.' },
      e: { name: 'Poach', icon: '💼', type: 'dash', mana: 40, cd: 9.5, color: 0xff9ec7,
           range: 480, toTarget: true, targets: 'enemy', hitRadius: 65, stopAtFirst: true, dmg: { base: 55, perLevel: 11, ad: 0.68 },
           cvDrop: { n: 2, at: 'origin' },
           desc: 'Poaches an enemy: dashes onto it for damage and drops 2 CVs where you jumped from.' },
      r: { name: 'Headhunted', icon: '🎯', type: 'target', mana: 90, cd: 78, color: 0xe0447c,
           range: 480, targets: 'enemyChamp', dmg: { base: 115, perLevel: 18, ad: 0.78 }, execute: { missingHpPct: 0.28 },
           killRefund: { pct: 1, slot: 'e' }, cvCollect: { radius: 900 },
           desc: 'Headhunts an enemy champion: damage plus 28% of its missing HP. A kill resets Poach. Instantly collects every CV within 900 px.' },
    },
    build: ['red_pen', 'sneakers', 'gauntlet', 'armor_shredder', 'crit_compiler', 'git_revert'],
    lines: { pick: 'I have an exciting opportunity for you.', kill: 'Position filled.', death: 'You were never on the shortlist.' },
  },

  arch: {
    id: 'arch', name: 'Arch', title: 'the Software Architect', role: 'Artillery', lane: 'mid',
    emoji: '📐', color: 0x8a6cff, difficulty: 3, ranged: true,
    blurb: 'Draws the system on a whiteboard. Then drops it on you from the cloud.',
    look: { outfit: 'blazer', hat: 'glasses', prop: 'blueprint', palette: [0x8a6cff, 0xe8e8ff] },
    kit: { stance: { names: ['base', 'flight'], default: 'base', forced: true, affectsSkills: true,
                     mods: { flight: { msPct: -0.3, noAttack: true, hideFrom: ['minion', 'monster', 'tower', 'melee'] } } } },
    base:   { hp: 510, mana: 440, ad: 47, ap: 0, armor: 20, mr: 30, as: 0.63, range: 520, ms: 330 },
    growth: { hp: 84, mana: 44,  ad: 2.9, armor: 3.3, mr: 1.2, as: 0.01 },
    skills: {
      q: { name: 'Monolith Drop', icon: '🧱', type: 'circle', mana: 50, cd: 6.5, color: 0x8a6cff,
           range: 740, radius: 175, delay: 500, dmg: { base: 65, perLevel: 14, ap: 0.58 },
           stances: {
             flight: { name: 'Bombard', icon: '💣', type: 'circle', mana: 30, cd: 2.8, color: 0xc6b8ff, fx: 'bombard',
                       range: 650, radius: 160, delay: 400, dmg: { base: 42, perLevel: 8, ap: 0.35 },
                       desc: 'Flight: rapid small drops from above.' },
           },
           desc: 'Drops a monolith after 0.5s: heavy magic damage in the circle.' },
      w: { name: 'Event Bus', icon: '🚌', type: 'projectile', mana: 50, cd: 9, color: 0xb7a3ff,
           range: 760, speed: 1550, width: 90, pierce: true, dmg: { base: 55, perLevel: 12, ap: 0.5 }, knockback: { dist: 140 },
           stances: {
             flight: { name: 'Carpet Run', icon: '🛩️', type: 'line', mana: 40, cd: 6, color: 0xc6b8ff, fx: 'carpetRun',
                       range: 700, width: 140, delay: 350, dmg: { base: 46, perLevel: 10, ap: 0.32 },
                       desc: 'Flight: a row of blasts marches down a lane.' },
           },
           desc: 'Sends a piercing bus down the lane: damage and a short shove.' },
      e: { name: 'Circuit Breaker', icon: '⚡', type: 'self', mana: 40, cd: 12, color: 0xe8e8ff,
           duration: 1500, shield: { base: 60, perLevel: 12, ap: 0.3 }, buff: { msPct: 0.3 },
           stances: {
             flight: { name: 'Server Crash', icon: '💥', type: 'circle', mana: 50, cd: 8, color: 0xc6b8ff, fx: 'serverCrash',
                       range: 600, radius: 150, delay: 550, dmg: { base: 55, perLevel: 12, ap: 0.42 }, stun: { ms: 700 },
                       desc: 'Flight: after 0.55s the servers crash: damage and a 0.7s stun.' },
           },
           desc: 'Trips the breaker: a shield and +30% move speed for 1.5s.' },
      r: { name: 'Cloud Migration', icon: '☁️', type: 'flight', mana: 100, cd: 90, color: 0x8a6cff,
           flight: { ms: 4000, downOnStun: true, hideFrom: ['minion', 'monster', 'tower', 'melee'] }, bot: 'skip',
           stances: {
             flight: { name: 'Land', icon: '🛬', type: 'circle', mana: 0, cd: 0, keepCd: true, color: 0xff9a3c, fx: 'landSlam',
                       range: 0, radius: 300, delay: 0, dmg: { base: 65, perLevel: 11, ap: 0.35 }, slow: { pct: 0.45, ms: 1400 }, bot: 'skip',
                       desc: 'Flight: touch down with a shockwave: damage and a 45% slow. Free; the Cloud Migration cooldown is unaffected.' },
           },
           desc: 'Migrates to the cloud for 4s: slower, cannot basic attack, and melee units, minions and towers cannot touch you. Q, W and E become aerial bombardments. Hard CC brings you down.' },
    },
    build: ['tech_book', 'sneakers', 'headphones', 'stackoverflow', 'rubber_duck', 'firewall'],
    lines: { pick: 'It is a pretty simple diagram.', kill: 'Decoupled.', death: 'Technical debt wins.' },
  },

  cloudy: {
    id: 'cloudy', name: 'Cloudy', title: 'the Cloud Engineer', role: 'Marksman', lane: 'bot',
    emoji: '☁️', color: 0x3fc6ff, difficulty: 2, ranged: true,
    blurb: 'Spins up a new weapon every ten seconds and sends you the invoice.',
    look: { outfit: 'hoodie', hat: 'headset', prop: 'tablet', palette: [0x3fc6ff, 0xffffff] },
    kit: { stance: { names: ['edge', 'core'], default: 'edge', affectsSkills: true,
                     mods: { edge: { range: 400, as: 0.25 }, core: { range: 600, as: -0.2, adPct: 0.15 } },
                     botPref: { near: 'edge', far: 'core', dist: 450 } } },
    base:   { hp: 548, mana: 300, ad: 59, ap: 0, armor: 22, mr: 30, as: 0.66, range: 400, ms: 330 },
    growth: { hp: 88, mana: 36,  ad: 3.5, armor: 3.4, mr: 1.2, as: 0.024 },
    skills: {
      q: { name: 'Autoscale Burst', icon: '🌩️', type: 'cone', mana: 25, cd: 4, color: 0x3fc6ff,
           range: 330, angle: 70, delay: 100, dmg: { base: 52, perLevel: 11, ad: 0.65 },
           stances: {
             core: { name: 'Cold Storage', icon: '🧊', type: 'projectile', mana: 35, cd: 6, color: 0x2a5bd7, fx: 'coldStorage',
                     range: 900, speed: 2000, width: 60, dmg: { base: 70, perLevel: 15, ad: 0.8 },
                     desc: 'Core: a long-range frost bolt.' },
           },
           desc: 'Edge: a short, fast burst of bolts in a narrow cone.' },
      w: { name: 'Switch Region', icon: '🔄', type: 'stance', mana: 0, cd: 4, color: 0xbfe6ff,
           cycle: ['edge', 'core'], duration: 1000, buff: { msPct: 0.1 }, bot: 'skip',
           desc: 'Switches between Edge (rapid, short range) and Core (slow, long range). The next attack is empowered.' },
      e: { name: 'Spot Instance', icon: '🦘', type: 'dash', mana: 35, cd: 11, color: 0xbfe6ff,
           range: 320, duration: 1500, buff: { msPct: 0.2 },
           desc: 'Hops in the aimed direction and gains +20% move speed for 1.5s.' },
      r: { name: 'Load Spike', icon: '📶', type: 'self', mana: 80, cd: 60, color: 0x3fc6ff,
           duration: 5000, buff: { as: 0.35, msPct: 0.15 },
           stances: {
             core: { name: 'Orbital Strike', icon: '🛰️', type: 'line', mana: 100, cd: 70, color: 0x2a5bd7, fx: 'orbital',
                     range: 1000, width: 140, delay: 650, dmg: { base: 170, perLevel: 24, ad: 0.85 }, disarm: { ms: 1200 },
                     desc: 'Core: an orbital beam after 0.65s: heavy damage and a 1.2s disarm.' },
           },
           desc: 'Edge: +35% attack speed and +15% move speed for 5s.' },
    },
    build: ['caffeine', 'jetpack', 'rgb_keyboard', 'gauntlet', 'ultrawide', 'standing_desk'],
    lines: { pick: 'Scaling up.', kill: 'Terminated instance.', death: 'Quota exceeded.' },
  },

  router: {
    id: 'router', name: 'Router', title: 'the Network Engineer', role: 'Marksman', lane: 'bot',
    emoji: '🛜', color: 0x2ee6a6, difficulty: 2, ranged: true,
    blurb: 'Every packet has a route. Yours leads straight to the respawn screen.',
    look: { outfit: 'polo', hat: 'lanyard', prop: 'cable', palette: [0x2ee6a6, 0x1f2937] },
    kit: { bounce: { count: 2, range: 400, mul: [0.6, 0.4], fromChampion: 'champions-first', fromMinion: 'minions-only', excludeStructures: true } },
    base:   { hp: 560, mana: 320, ad: 62, ap: 0, armor: 23, mr: 30, as: 0.67, range: 525, ms: 330 },
    growth: { hp: 89, mana: 36,  ad: 3.6, armor: 3.4, mr: 1.2, as: 0.024 },
    skills: {
      q: { name: 'Ping Burst', icon: '📡', type: 'projectile', mana: 30, cd: 5.5, color: 0x2ee6a6,
           range: 800, speed: 1950, width: 70, dmg: { base: 66, perLevel: 13, ad: 0.75 }, bounce: { count: 2, range: 420, mul: [0.65, 0.45] },
           desc: 'Fires a packet that bounces to up to 2 more targets (65% and 45% damage).' },
      w: { name: 'Port Scan', icon: '🔍', type: 'circle', mana: 40, cd: 8.5, color: 0x7fffd4,
           range: 660, radius: 245, delay: 280, dmg: { base: 55, perLevel: 11, ad: 0.55 }, blind: { ms: 1100 },
           mark: { tag: 'scanned', ms: 3500, max: 1 },
           desc: 'Scans an area: damage, 1.1s blind and a Scanned mark that attracts your bounces for 3.5s.' },
      e: { name: 'Port Forward', icon: '🚪', type: 'place', mana: 40, cd: 14, color: 0x2ee6a6,
           range: 600, obj: { kind: 'portal', r: 70, ms: 6000, gapMs: 1500, pair: true, range2: 900, alliesOnly: true },
           recast: { ms: 6000, mode: 'place2' }, bot: 'skip',
           desc: 'Opens network port A, then press E again within 6s to open port B. Allies who step into one come out of the other for 6s. Enemies cannot use them.' },
      r: { name: 'Broadcast Storm', icon: '📶', type: 'self', mana: 100, cd: 70, color: 0x2ee6a6,
           duration: 5000, buff: { as: 0.25, bounce: { count: 4, range: 450, mul: [0.6, 0.5, 0.4, 0.3] } }, bot: 'skip',
           desc: 'For 5s your attacks bounce 4 times and you attack 25% faster.' },
    },
    build: ['mouse', 'jetpack', 'rgb_keyboard', 'gauntlet', 'ultrawide', 'standing_desk'],
    lines: { pick: 'Pinging the backbone.', kill: 'Packet delivered.', death: 'Request timed out.' },
  },

  // @@NEW_CHAMPIONS_B2_END (insert batch 2 entries ABOVE this line)
  // ── Roster expansion, batch 3 (docs/superpowers/specs/2026-12-01-new-champions-batch3-design.md) ──
  em: {
    id: 'em', name: 'EM', title: 'the Engineering Manager', role: 'Warden', lane: 'top',
    emoji: '🧑‍💼', color: 0x4a7bd0, difficulty: 2, ranged: false,
    blurb: 'Has a meeting about this. Everyone is invited, but only one person stays.',
    look: { outfit: 'blazer', hat: 'none', prop: 'laptop', palette: [0x4a7bd0, 0xe8e8e8] },
    kit: { aura: { radius: 600, armor: { base: 8, perLevel: 0.6 }, mr: { base: 8, perLevel: 0.6 } } },
    base:   { hp: 640, mana: 290, ad: 62, ap: 0, armor: 35, mr: 33, as: 0.65, range: 125, ms: 340 },
    growth: { hp: 106, mana: 30,  ad: 3.9, armor: 4.5, mr: 1.8, as: 0.01 },
    skills: {
      q: { name: 'Action Item', icon: '📝', type: 'projectile', mana: 45, cd: 7, color: 0xf5d442,
           range: 760, speed: 1700, width: 80, dmg: { base: 60, perLevel: 13, ad: 0.7 }, mark: { tag: 'actionitem', ms: 6000, max: 1 },
           desc: 'Assigns an action item: damages the first enemy hit and marks them for 6s.' },
      w: { name: 'Pep Talk', icon: '📣', type: 'allies', mana: 50, cd: 13, color: 0x6fa8ff,
           radius: 400, duration: 2500, shield: { base: 60, perLevel: 11, hp: 0.05 }, buff: { msPct: 0.1 },
           desc: 'Gives nearby allies, you included, a shield and 10% move speed for 2.5s.' },
      e: { name: 'Performance Review', icon: '📋', type: 'line', input: 'hold', mana: 45, cd: 11, color: 0xe8e8e8,
           hold: { minMs: 180, maxMs: 950, moveSlow: 0.35, quick: 0.35, scale: { range: [0.75, 1.3], width: [0.85, 1.35], dmg: [0.8, 1.3], disarm: [0.55, 1.15] } },
           range: 520, width: 110, delay: 220, dmg: { base: 55, perLevel: 11, ad: 0.52 }, disarm: { ms: 1300 },
           detonate: { tag: 'actionitem', pctPerStack: 0.25 },
           desc: 'Hold to charge a review (up to 0.95s): the longer you hold, the longer and wider the line and the longer the disarm (up to about 1.5s). Enemies marked with an action item take +25% true damage.' },
      r: { name: 'Mandatory 1-on-1', icon: '🪟', type: 'arena', mana: 100, cd: 85, color: 0x4a7bd0,
           range: 520, targets: 'enemyChamp',
           arena: { r: 340, thick: 40, delay: 400, ms: 4500, pulse: { tickMs: 1000, dmg: { base: 26, perLevel: 6, ad: 0.22 } },
                    selfBuff: { adPct: 0.2, armor: 28, mr: 28, msPct: 0.1 }, breakHpPct: 0.15, whiffCdPct: 0.5 },
           desc: 'Calls a 1-on-1. A ring forms around you and your target: nobody else gets in, nobody gets out. You gain +20% AD and +28 armor and MR while it lasts.' },
    },
    build: ['chair', 'sneakers', 'standing_desk', 'power_bank', 'server_rack', 'guardian_backup'],
    lines: { pick: "Let's take this offline.", kill: 'Aligned on next steps.', death: "I'm still in back-to-backs." },
  },

  cabler: {
    id: 'cabler', name: 'Cabler', title: 'the Cable Technician', role: 'Skirmisher', lane: 'jungle',
    emoji: '🔌', color: 0xf2a900, difficulty: 3, ranged: false,
    blurb: 'There is always a shorter route. It usually goes through the wall.',
    look: { outfit: 'vest', hat: 'hardhat', prop: 'cable', palette: [0xf2a900, 0x2b2d42] },
    kit: { onHit: { cable: { moveMs: { pct: 0.2, ms: 2000 }, atk: { ms: 3000, dmg: { base: 30, perLevel: 6, ad: 0.4 } } } } },
    base:   { hp: 635, mana: 310, ad: 65, ap: 0, armor: 31, mr: 32, as: 0.68, range: 125, ms: 350 },
    growth: { hp: 100, mana: 34,  ad: 4.1, armor: 4.2, mr: 1.6, as: 0.012 },
    skills: {
      q: { name: 'Grapple Shot', icon: '🪝', type: 'grapple', mana: 25, cd: 10, color: 0xf2a900,
           range: 740, dmg: { base: 55, perLevel: 12, ad: 0.65 }, recast: { ms: 4000, mode: 'grapple' }, bot: 'skip',
           grapple: { mode: 'anchor', range: 740, hookSpeed: 2600, swingSpeed: 1650, overshoot: 240, crossMax: 420, hitRadius: 82,
                      chain: { max: 3, windowMs: 4000, swingMul: 1.1, manaMul: 0.5 }, missMana: 0.5, missCdMs: 1200 },
           desc: 'Fires a hook at the first wall in line and swings across it (up to 420 px of terrain). Press again within 4s for up to 3 swings. Damages enemies on the path.' },
      w: { name: 'Zip Tie', icon: '🔗', type: 'projectile', mana: 40, cd: 9, color: 0xffffff,
           range: 740, speed: 2000, width: 82, dmg: { base: 56, perLevel: 12, ad: 0.6 }, root: { ms: 950 },
           desc: 'Throws a zip tie that roots the first enemy hit for 0.95s.' },
      e: { name: 'Static Shock', icon: '⚡', type: 'circle', mana: 38, cd: 7.5, color: 0xffe14d,
           range: 0, radius: 285, delay: 160, dmg: { base: 60, perLevel: 12, ad: 0.56 }, slow: { pct: 0.4, ms: 1500 },
           self: { shield: { base: 50, perLevel: 10 }, duration: 2500 },
           desc: 'Discharges around you after 0.15s: damage and a 40% slow. You gain a shield.' },
      r: { name: 'Live Wire', icon: '🔌', type: 'grapple', mana: 90, cd: 70, color: 0x4fc3f7,
           range: 750, targets: 'enemyChamp', dmg: { base: 130, perLevel: 20, ad: 0.8 }, stun: { ms: 900 },
           grapple: { mode: 'champ', range: 750, hookSpeed: 2600, swingSpeed: 2200, crossMax: 380, hitRadius: 70 },
           desc: 'Hooks an enemy champion and reels yourself in, even across thin walls. Damages and stuns on arrival.' },
    },
    build: ['red_pen', 'sneakers', 'gauntlet', 'kanban', 'rgb_keyboard', 'standing_desk'],
    lines: { pick: 'Who plugged this in?', kill: 'Properly terminated.', death: 'Tripped over my own cable.' },
  },

  viral: {
    id: 'viral', name: 'Viral', title: 'the Social Media Manager', role: 'Mage', lane: 'mid',
    emoji: '📱', color: 0xff4f8b, difficulty: 2, ranged: true,
    blurb: 'Every take is a hot take. Every hot take has a boost budget.',
    look: { outfit: 'hoodie', hat: 'headset', prop: 'phone', palette: [0xff4f8b, 0x1b1b3a] },
    kit: { onHit: { algo: { ms: 3000, gapMs: 3000, dmg: { base: 20, perLevel: 5, ap: 0.25 } } } },
    base:   { hp: 515, mana: 430, ad: 46, ap: 0, armor: 20, mr: 30, as: 0.64, range: 460, ms: 330 },
    growth: { hp: 86,  mana: 42,  ad: 3,  armor: 3.4, mr: 1.2, as: 0.01 },
    skills: {
      q: { name: 'Hot Take', icon: '🔥', type: 'projectile', input: 'hold', mana: 45, cd: 5.5, color: 0xff7a45,
           hold: { minMs: 180, maxMs: 900, moveSlow: 0.25, quick: 0.35, scale: { dmg: [0.8, 1.5], range: [0.75, 1.3], bounce: [0, 2] } },
           range: 800, speed: 1850, width: 80, dmg: { base: 64, perLevel: 13, ap: 0.58 }, slow: { pct: 0.28, ms: 1100 },
           bounce: { count: 2, range: 400, mul: [0.55, 0.38] },
           desc: 'Hold to charge a hot take (up to 0.9s): more range, damage and up to 2 extra bounces to nearby enemies the longer you hold. Damages and slows the first enemy hit.' },
      w: { name: 'Hashtag', icon: '#️⃣', type: 'target', mana: 35, cd: 7.5, color: 0xff4f8b,
           range: 720, targets: 'enemyChamp', dmg: { base: 58, perLevel: 12, ap: 0.5 }, mark: { tag: 'trending', ms: 6000, max: 1 },
           desc: 'Tags an enemy champion: damage and a Trending mark for 6s. Going Viral goes for Trending champions first.' },
      e: { name: 'Clickbait', icon: '🎣', type: 'cone', mana: 45, cd: 11, color: 0xff9ecb,
           range: 580, angle: 75, delay: 160, dmg: { base: 55, perLevel: 11, ap: 0.48 }, charm: { ms: 950 },
           desc: 'A thumbnail nobody can resist: damages and charms enemies in the cone for 0.95s.' },
      r: { name: 'Going Viral', icon: '📈', type: 'target', mana: 95, cd: 72, color: 0xff4f8b,
           range: 720, targets: 'enemyChamp', dmg: { base: 55, perLevel: 10, ap: 0.4 }, detonate: { tag: 'trending', pctPerStack: 0.22 },
           ricochet: { hops: 5, range: 520, hopMs: 260, firstDelayMs: 150, ramp: 0.12, rehitMax: 2, maxMs: 2200, postSlow: { pct: 0.3, ms: 1200 } },
           desc: 'Posts the take that ends careers. It jumps between enemy champions up to 5 times, hitting harder with every share. You are offline (untargetable) until it stops.' },
    },
    build: ['tech_book', 'sneakers', 'headphones', 'cloud_credits', 'stackoverflow', 'freeze_frame'],
    lines: { pick: 'Link in bio.', kill: 'Ratio.', death: 'I got cancelled.' },
  },

  clip: {
    id: 'clip', name: 'Clip', title: 'the Content Creator', role: 'Marksman', lane: 'bot',
    emoji: '🎬', color: 0xff6b35, difficulty: 3, ranged: true,
    blurb: 'Never stops moving, never stops filming, never stops asking for a like.',
    look: { outfit: 'tracksuit', hat: 'headband', prop: 'camera', palette: [0xff6b35, 0x1b1b1b] },
    kit: { atkStep: { px: 50, ms: 110, needMoveMs: 250, minGapMs: 150 } },
    base:   { hp: 545, mana: 300, ad: 56, ap: 0, armor: 22, mr: 30, as: 0.67, range: 500, ms: 330 },
    growth: { hp: 90,  mana: 36,  ad: 3.6, armor: 3.5, mr: 1.2, as: 0.024 },
    skills: {
      q: { name: 'Cold Open', icon: '🎬', type: 'projectile', mana: 40, cd: 6, color: 0xffd23f,
           range: 700, speed: 1900, width: 60, dmg: { base: 55, perLevel: 11, ad: 0.85 },
           desc: 'Claps the clapperboard: a fast bolt that damages the first enemy hit.' },
      w: { name: 'Ring Light', icon: '💡', type: 'summon', mana: 35, cd: 14, color: 0xffffff,
           range: 600, summon: { kind: 'light', ms: 6000, speed: 1400, vision: 0, maxActive: 1, aura: { radius: 400, allyAs: 0.25, mark: { tag: 'spotted', ms: 1000, max: 1 } } }, bot: 'skip',
           desc: 'Sets up a floating ring light at the aimed point for 6s. Allied champions within 400 px attack 25% faster; enemy champions within 400 px are Spotted.' },
      e: { name: 'Jump Cut', icon: '🎞️', type: 'blink', mana: 45, cd: 14, color: 0xff6b35,
           range: 340, self: { buff: { as: 0.2 }, duration: 2000 }, recast: { ms: 3000, mode: 'back' },
           desc: 'Cuts to the next scene: blinks toward the aim and gains +20% attack speed for 2s. Press E again within 3s, free, to cut back to where you started.' },
      r: { name: 'Go Live', icon: '🔴', type: 'self', mana: 80, cd: 75, color: 0xff2d2d,
           duration: 5000, buff: { as: 0.6, adPct: 0.15, msPct: 0.12, hopMul: 2.0 }, kitTag: 'live',
           desc: 'Goes live for 5s: +60% attack speed, +15% AD, +12% move speed and double-length attack hops.' },
    },
    build: ['rgb_keyboard', 'sneakers', 'red_pen', 'smartwatch', 'kanban', 'standing_desk'],
    lines: { pick: 'Smash that like button.', kill: 'Clipped.', death: 'The stream just crashed.' },
  },

  ticket: {
    id: 'ticket', name: 'Ticket', title: 'the IT Helpdesk', role: 'Catcher', lane: 'support',
    emoji: '🎧', color: 0x4fc3f7, difficulty: 3, ranged: true,
    blurb: 'Your problem is now their problem. Priority: whatever the queue says.',
    look: { outfit: 'polo', hat: 'headset', prop: 'lanyard', palette: [0x4fc3f7, 0x2d3436] },
    kit: { onHit: { sla: { tag: 'open', slot: 'q', cdMs: 500, gapMs: 2000 } } },
    base:   { hp: 545, mana: 410, ad: 45, ap: 0, armor: 24, mr: 30, as: 0.62, range: 460, ms: 330 },
    growth: { hp: 89,  mana: 44,  ad: 2.7, armor: 3.5, mr: 1.2, as: 0.01 },
    skills: {
      q: { name: 'Escalate', icon: '📞', type: 'projectile', mana: 55, cd: 12, color: 0x4fc3f7,
           range: 900, speed: 1750, width: 70, dmg: { base: 60, perLevel: 12, ap: 0.55 }, pull: true, pullDist: 520,
           silence: { ms: 700 }, mark: { tag: 'open', ms: 4000, max: 1 },
           desc: 'Escalates the first enemy hit toward you (not all the way): damage, a 0.7s silence and an Open ticket. Your attacks on an Open champion shave 0.5s off this cooldown.' },
      w: { name: 'Knowledge Base', icon: '📚', type: 'tether', targets: 'ally', mana: 50, cd: 12, color: 0xb2ebf2,
           range: 600, tether: { breakRange: 850, durationMs: 5000, tickMs: 500, heal: { base: 14, perLevel: 3, ap: 0.12 }, shield: { base: 12, perLevel: 2.5, ap: 0.1 },
                                 shieldMs: 1500, selfPct: 0, casterSlow: 0, allyMsPct: 0.1, recastEnds: true },
           desc: 'Opens a remote session with an ally for 5s: every 0.5s they are healed and shielded and move 10% faster, and you are not slowed. Ends if they get too far away; press W again to close it.' },
      e: { name: 'Raise Ticket', icon: '🎫', type: 'place', mana: 40, cd: 18, color: 0xffd23f, range: 0, bot: 'skip',
           obj: { kind: 'ticket', r: 70, ms: 9000, maxActive: 1, armMs: 300, useRange: 1500, windupMs: 700, pullSpeed: 2200, maxUses: 1,
                  closeBy: 'enemy', arriveShield: { base: 50, perLevel: 8 }, arriveShieldMs: 3000 },
           desc: 'Opens a ticket right here. Any ally can click it from up to 1500 px away to be pulled back to this exact spot after a 0.7s wind-up. Enemies can close it by stepping on it.' },
      r: { name: 'Major Incident', icon: '🚨', type: 'circle', mana: 100, cd: 80, color: 0xff3b3b,
           range: 800, radius: 330, inner: 110, delay: 650, dmg: { base: 130, perLevel: 18, ap: 0.6 }, root: { ms: 1000 }, resetOnCast: ['e'],
           desc: 'Declares a P1: after 0.65s a ring of chained cables damages and roots enemies in it (the centre is safe). Resets Raise Ticket.' },
    },
    build: ['power_bank', 'sneakers', 'rubber_duck', 'team_lunch', 'cloud_credits', 'vpn_hoodie'],
    lines: { pick: 'Have you tried turning it off and on again?', kill: 'Ticket closed. Resolved.', death: "Marked as won't fix." },
  },

  aide: {
    id: 'aide', name: 'Aide', title: 'the Executive Assistant', role: 'Enchanter', lane: 'support',
    emoji: '🗂️', color: 0xb39ddb, difficulty: 3, ranged: true,
    blurb: 'Keeps your calendar clear and your enemies on hold.',
    look: { outfit: 'blazer', hat: 'bun', prop: 'planner', palette: [0xb39ddb, 0x37474f] },
    kit: { inbox: { msPct: 0.1, ms: 2000 } },
    base:   { hp: 540, mana: 430, ad: 44, ap: 0, armor: 22, mr: 30, as: 0.62, range: 470, ms: 330 },
    growth: { hp: 88,  mana: 44,  ad: 2.6, armor: 3.4, mr: 1.2, as: 0.01 },
    skills: {
      q: { name: 'Out of Office Reply', icon: '✉️', type: 'projectile', mana: 35, cd: 6, color: 0xd1c4e9,
           range: 840, speed: 1800, width: 76, dmg: { base: 60, perLevel: 12, ap: 0.55 }, blind: { ms: 1200 },
           desc: 'Sends an auto-reply: damages the first enemy hit and blinds them for 1.2s (their attacks miss).' },
      w: { name: 'Coffee Run', icon: '☕', type: 'allies', mana: 50, cd: 8.5, color: 0xa1887f,
           radius: 540, duration: 2200, heal: { base: 62, perLevel: 12, ap: 0.48 }, buff: { msPct: 0.15 },
           desc: 'Brings coffee: heals nearby allies, you included, and grants 15% move speed for 2.2s.' },
      e: { name: 'Plus One', icon: '🧳', type: 'attach', mana: 45, cd: 12, color: 0xb39ddb,
           range: 720, targets: 'ally',
           attach: { ms: 4000, offset: 70, heal: { base: 18, perLevel: 4, ap: 0.15 }, tickMs: 500, allyMsPct: 0.2,
                     recastEnds: true, ejectOnHardCc: true, castFromHost: true, lockMs: 2500 },
           desc: 'Rides along with an ally for 4s: you are untargetable, they heal every 0.5s and move 20% faster. Your skills still cast from them. Press again to step off.' },
      r: { name: 'Clear Your Schedule', icon: '📅', type: 'allies', mana: 100, cd: 75, color: 0xe1bee7,
           radius: 680, duration: 2500, heal: { base: 115, perLevel: 17, ap: 0.55 }, shield: { base: 105, perLevel: 14, ap: 0.4 },
           buff: { msPct: 0.25 }, cleanse: true, hostSpellShieldMs: 1500, reviveGuard: { ms: 3000, hpPct: 0.25, untargetMs: 1000 },
           desc: 'Clears everyone\'s schedule: heals, shields and speeds up allies in range, removes their stuns, roots, slows and silences, and puts each on standby for 3s: a lethal hit instead reboots the ally at 25% HP (1s untargetable), once each. An attached host also blocks the next spell.' },
    },
    build: ['power_bank', 'sneakers', 'team_lunch', 'headphones', 'firewall', 'midnight_oil'],
    lines: { pick: "I've moved your meeting.", kill: 'Your calendar is clear.', death: 'I was on mute.' },
  },

  // @@NEW_CHAMPIONS_B3_END (insert batch 3 entries ABOVE this line)
};

/**
 * v6 visual identity: the render style of every skill (client only — resolved by src/entities/moba/SkillFx.js).
 * A string applies to every effect kind of the skill; an object picks one per kind (dash / zone / ...).
 * Stance variants and Brew's serve outcomes carry their own inline `fx` (see champions above).
 * Every style name is specified in docs/02_CHAMPIONS_AND_SKILLS.md [v6 numbering] section 7 and, for v6.1, in docs/02_CHAMPIONS_AND_SKILLS.md [v6.1 numbering]
 * section 7 (the per-skill recipe table is normative and overrides any older description of the same style name).
 */
export const SKILL_FX = {
  pixel:    { q: 'laserFence', w: 'pixelOrb', e: 'rewind', r: 'pixelWipe' },
  stack:    { q: 'hook', w: 'accessToggle', e: 'portal', r: 'rowLift' },
  ops:      { q: 'scan', w: 'tether', e: 'swap', r: 'blueGreen' },
  tester:   { q: 'sniperCharge', w: 'drone', e: 'vault', r: 'snipeGlobal' },
  zero:     { q: 'shadowCast', w: 'shadowSwap', e: 'bladeSpin', r: 'suppressStrike' },
  model:    { q: 'dataSphere', w: 'orbShield', e: 'forestWall', r: 'singularity' },
  guard:    { q: 'bashCharge', w: 'badgeCheck', e: 'barricade', r: 'lockdown' },
  cleaner:  { q: 'broomCone', w: 'gearSwitch', e: { dash: 'skid', zone: 'puddle' }, r: 'mopSpin' },
  courier:  { q: 'tirePhase', w: 'pickup', e: 'deliver', r: 'rushHour' },
  embedded: { q: 'turretDeploy', w: 'overclockTurrets', e: 'ventRing', r: 'chainBlast' },
  dev:      { q: 'arcSwing', w: 'checkout', e: 'branch', r: 'mergeLock' },
  appdev:   { q: 'notif', w: 'burstUpdate', e: 'swipeReload', r: 'storeLaunch' },
  sprint:   { q: 'standup', w: 'timebox', e: 'leapGhost', r: 'rally' },
  cache:    { q: 'batch', w: 'echoArm', e: 'failoverBlink', r: 'tableScan' },
  hr:       { q: 'charmInvite', w: 'buddyLink', e: 'policy', r: 'allHands' },
  lint:     { q: 'pinNit', w: 'pinBlock', e: 'pinSuggest', r: 'resolveBurst' },
  barista:  { q: 'espressoSpray', w: 'milkSteam', e: 'syrup', r: 'serve' },
  oncall:   { q: 'pingHop', w: 'pageWave', e: 'postmortem', r: 'rollback' },
  lex:      { q: 'crossExam', w: 'exhibitPin', e: 'subpoena', r: 'closingArg' },
  closer:   { q: 'lungeChain', w: 'leadSpend', e: 'counteroffer', r: 'seasonClose' },
  growth:   { q: 'growthHack', w: 'trackTag', e: 'viralCharge', r: 'hockeyStick' },
  wire:     { q: 'sketchLine', w: 'guideLine', e: 'loFiFilter', r: 'artboardDrop' },
  indie:    { q: 'tumble', w: 'crashReport', e: 'savePoint', r: 'goldMaster' },
  mod:      { q: 'flagPin', w: 'ruleWall', e: 'muteHammer', r: 'noFlyZone' },
  // @@NEW_SKILL_FX_B1_END (insert batch 1 entries ABOVE this line)
  ledger:   { q: 'auditLine', w: 'ledgerClose', e: 'interestAura', r: 'foreclose' },
  roadmap:  { q: 'stickyNote', w: 'milestoneFlag', e: 'pivotBack', r: 'deadlineRush' },
  recruiter: { q: 'coldCall', w: 'nonCompete', e: 'poach', r: 'headhunted' },
  arch:     { q: 'monolith', w: 'eventBus', e: 'breaker', r: 'cloudMigrate' },
  cloudy:   { q: 'autoscale', w: 'regionSwitch', e: 'spotHop', r: 'loadSpike' },
  router:   { q: 'pingBurst', w: 'portScan', e: 'networkPort', r: 'broadcast' },
  // @@NEW_SKILL_FX_B2_END (insert batch 2 entries ABOVE this line)
  em:       { q: 'actionItem', w: 'pepTalk', e: 'reviewCharge', r: 'oneOnOneRing' },
  cabler:   { q: 'grappleLine', w: 'zipTie', e: 'staticShock', r: 'liveWire' },
  viral:    { q: 'hotTakeCharge', w: 'hashtag', e: 'clickbait', r: 'goingViral' },
  clip:     { q: 'coldOpen', w: 'ringLightPet', e: 'jumpCut', r: 'goLive' },
  ticket:   { q: 'escalateHook', w: 'remoteSession', e: 'raiseTicket', r: 'majorIncident' },
  aide:     { q: 'oooReply', w: 'coffeeRun', e: 'plusOne', r: 'clearSchedule' },
  // @@NEW_SKILL_FX_B3_END (insert batch 3 entries ABOVE this line)
};
for (const [id, slots] of Object.entries(SKILL_FX)) {
  for (const [slot, fx] of Object.entries(slots)) CHAMPIONS[id].skills[slot].fx = fx;
}

export const CHAMPION_IDS = Object.keys(CHAMPIONS);

/** Role order bots fill a team in (the human's pick takes its role first). */
export const ROLE_ORDER = ['top', 'jungle', 'mid', 'bot', 'support'];
/** Champions bots may pick for each role — v2: a RANDOM available one (variety), else any free champion. */
export const ROLE_PICKS = {
  top: ['stack', 'guard', 'dev', 'oncall', 'lex', 'closer', 'ledger', 'roadmap', 'em'],
  jungle: ['zero', 'courier', 'sprint', 'dev', 'oncall', 'growth', 'recruiter', 'cabler'],
  mid: ['pixel', 'model', 'cleaner', 'lint', 'wire', 'arch', 'viral'],
  bot: ['tester', 'appdev', 'cache', 'pixel', 'indie', 'cloudy', 'router', 'clip'],
  support: ['ops', 'embedded', 'hr', 'guard', 'model', 'barista', 'mod', 'ticket', 'aide'],
};

/** v6: spec types whose cast never auto-aims at an enemy (self / ally / world-point / mode skills). */
const NO_ENEMY_AIM_TYPES = new Set([
  'blink', 'self', 'allies', 'swap', 'place', 'rewind', 'tether', 'link', 'stance', 'shadow', 'summon',
  'echo', 'timebox', 'reload', 'pickup', 'deliver', 'serve', 'resolve', 'objcmd', 'flight',
]);

/** v4 auto-aim policy (shared by client + server): does a no-direction cast of this skill aim at an
 *  enemy? Abilities that MOVE the caster along a direction never do — blinks and every dash that isn't
 *  toTarget go in the direction of travel (stick / last move / facing) instead (player request 2026-11-08).
 *  v6: ally-targeted skills (`targets: 'ally'`) and the types in NO_ENEMY_AIM_TYPES never aim at an enemy. */
export function autoAimsAtEnemy(spec) {
  if (!spec || NO_ENEMY_AIM_TYPES.has(spec.type) || spec.targets === 'ally') return false;
  if (spec.at === 'pet' || spec.at === 'shadow' || !(spec.range > 0)) return false;
  if (spec.type === 'dash' && !spec.toTarget) return false;
  if (spec.type === 'grapple' && spec.grapple?.mode === 'anchor') return false; // the hook goes where you aim, not at a champion
  return true;
}
/** Auto-aim search radius: point-and-click (target / toTarget) skills only look within castable
 *  range (+30, the server's cast slack) so an out-of-range champion never beats an in-range minion. */
export function autoAimReach(spec, slack = 150) {
  if (spec.global) return spec.range; // v6.1: map-wide skills search the whole castable range (prefer spotted champions)
  const castable = spec.type === 'target' || !!spec.toTarget;
  return (spec.range || spec.radius || 500) + (castable ? 30 : slack);
}

/**
 * v6: the spec that is ACTIVE for `slot` given the champion's current stance (null/undefined = default
 * stance). A stance variant (`spec.stances[name]`) FULLY REPLACES the base spec; the base spec is the
 * default stance. Server, OfflineSim, HUD and VFX must all call this instead of reading def.skills directly.
 */
export function resolveSkill(def, slot, stance) {
  const base = def?.skills?.[slot];
  if (!base) return null;
  if (stance && base.stances && Object.hasOwn(base.stances, stance)) return base.stances[stance];
  return base;
}
/** v6: default stance name of a champion ('' if it has none). */
export function defaultStance(def) { return def?.kit?.stance?.default || ''; }
/** v6: the `cycle` successor of `cur` for a 'stance' skill (wraps around). */
export function nextStance(spec, cur) {
  const c = spec?.cycle || [];
  if (!c.length) return '';
  const i = c.indexOf(cur);
  return c[(i + 1) % c.length];
}

/**
 * v6: parse the `kit:<key>:<value>` tags out of TeamChamp.buffs (comma string) into { key: value } (values are
 * strings). Keys: stance, orbs, ammo, mix, pkg, shadow, echo, tbox, tether, link, reload, turrets, pins.
 * Generic buff-icon renderers must skip every tag that starts with 'kit:'.
 */
export function parseKitTags(buffs) {
  const out = {};
  if (!buffs) return out;
  for (const t of String(buffs).split(',')) {
    if (!t.startsWith('kit:')) continue;
    const i = t.indexOf(':', 4);
    if (i > 4) out[t.slice(4, i)] = t.slice(i + 1);
  }
  return out;
}

export function isChampionId(id) { return typeof id === 'string' && Object.hasOwn(CHAMPIONS, id); }

/** 18 unique champion passives — one distinct mechanic per champion. */
export const CHAMPION_PASSIVES = {
  pixel:    { id: 'syntax_surge',   name: 'Syntax Surge',    desc: 'Casting a skill grants +12% move speed for 1.5s and restores 4% max mana on champion hit.' },
  stack:    { id: 'failover',       name: 'Failover Armor',  desc: 'Taking damage grants +3 armor (stacks up to +15 for 4s).' },
  ops:      { id: 'uptime_pulse',   name: 'Uptime Pulse',    desc: 'Healing or shielding an ally reduces your ultimate cooldown by 2s and grants +15% MS.' },
  tester:   { id: 'regression_mark',name: 'Regression Mark', desc: 'Every 3rd basic attack on a target detonates a bug report for +35% bonus physical damage.' },
  zero:     { id: 'zero_day',       name: 'Zero-Day Strike', desc: 'First attack after leaving a bush or out-of-combat deals +30% bonus damage.' },
  model:    { id: 'gradient_stack', name: 'Gradient Descent',desc: 'Consecutive skill hits within 4s deal +10% escalating magic damage (up to +30%).' },
  guard:    { id: 'brick_wall',     name: 'Firewall Plating',desc: 'Standing near an allied tower or champion reduces incoming damage by 10%.' },
  cleaner:  { id: 'clean_sweep',    name: 'Clean Sweep',     desc: 'Killing a minion or monster restores 25 HP and 20 mana instantly.' },
  courier:  { id: 'slipstream',     name: 'Express Delivery',desc: 'Moving continuously builds momentum: next basic attack deals +25% bonus damage and slows 15%.' },
  embedded: { id: 'servo_emp',      name: 'Servo EMP',       desc: 'Every 4th basic attack discharges a pulse through your pet for +40 bonus magic damage.' },
  dev:      { id: 'hotfix_fury',    name: 'Hotfix Fury',     desc: 'Below 50% HP, gain +12% attack damage and +12% lifesteal.' },
  appdev:   { id: 'swipe_combo',    name: 'Swipe Combo',     desc: 'Alternating a skill and a basic attack empowers the attack with +28% bonus damage.' },
  sprint:   { id: 'velocity_rush',  name: 'Sprint Velocity', desc: 'Takedowns and camp kills grant +25% move speed for 2.5s and heal 45 HP.' },
  cache:    { id: 'cache_hit',      name: 'Cache Hit',       desc: 'Attacking the same target repeatedly grants +6% bonus damage per hit (up to +24%).' },
  hr:       { id: 'team_bond',      name: 'Culture Fit',     desc: 'Nearby allied champions grant +10% shield/heal power and +12% move speed when assisting.' },
  lint:     { id: 'strict_audit',   name: 'Strict Audit',    desc: 'Skills apply a 2s mark reducing enemy armor by 15%.' },
  barista:  { id: 'caffeine_brew',  name: 'Espresso Shot',   desc: 'Every 2nd skill cast brews a shot that restores 6% max HP to you and the nearest ally.' },
  oncall:   { id: 'pager_alert',    name: 'Incident Response',desc: 'Deal +25% bonus damage to jungle monsters/epics and gain +15% MS toward low-HP enemies.' },
  lex:      { id: 'billable_hours', name: 'Billable Hours',  desc: 'Basic attacks apply a Bleed stack (max 5, 4s). Each stack ticks physical damage every 0.5s.' },
  closer:   { id: 'commission',      name: 'Commission',      desc: 'Heals for 10% of all damage dealt to champions and 3% vs minions and monsters (lifesteal capped at 30%).' },
  growth:   { id: 'compounding_growth', name: 'Compounding Growth', desc: 'Q kills of bugs and camps grant permanent Growth: +0.6 attack damage each (max 50), kept on death.' },
  wire:     { id: 'low_fi_first',    name: 'Low-Fi First',    desc: 'Champions hit by Q are Sketched for 4s: your skills deal +12% to them and your wireframe lasts 0.15s longer.' },
  indie:    { id: 'crunch_counter',  name: 'Crunch Counter',  desc: 'Every 3rd basic attack deals true damage equal to 6% of the target max HP (capped on monsters).' },
  mod:      { id: 'rules_are_rules', name: 'Rules Are Rules', desc: 'Every enemy projectile absorbed by your Firewall refunds 1s of W cooldown (max 3s per wall).', onAbsorb: { refundSlot: 'w', ms: 1000, capMs: 3000 } },
  // @@NEW_PASSIVES_B1_END (insert batch 1 entries ABOVE this line)
  ledger:   { id: 'balance_sheet',  name: 'Balance Sheet',   desc: 'A budget bar absorbs physical and magic damage before HP. Break it and you enter Overdraft for 6s: faster, but squishier.' },
  roadmap:  { id: 'kickoff',        name: 'Kickoff Meeting', desc: 'The first skill that hits each enemy champion (once per 8s, up to 3 champions) shields you for 6% max HP for 3s.' },
  recruiter: { id: 'talent_pipeline', name: 'Talent Pipeline', desc: 'Champions you hit and takedowns drop CVs. Collect them to heal and cut your cooldowns. Enemies can step on them to destroy them.' },
  arch:     { id: 'pattern_reuse',  name: 'Pattern Reuse',   desc: 'Casting a skill reduces the cooldown of each other non-ultimate skill by 0.4s.' },
  cloudy:   { id: 'hot_migration',  name: 'Hot Migration',   desc: 'Switching form empowers your next attack within 3s: +40% damage. Edge also slows 20% for 1s; Core pierces to a second target for 50%.' },
  router:   { id: 'packet_routing', name: 'Packet Routing',  desc: 'Basic attacks bounce to two more targets for 55% and 35% damage. Champions are preferred; minion chains stay on minions.' },
  // @@NEW_PASSIVES_B2_END (insert batch 2 entries ABOVE this line)
  em:       { id: 'servant_leadership', name: 'Servant Leadership', desc: 'Allied champions within 600 px gain +8 +0.6/lv armor and magic resist.' },
  cabler:   { id: 'cable_management',  name: 'Cable Management',   desc: 'After a swing lands: +20% move speed for 2s and your next attack within 3s deals bonus damage.' },
  viral:    { id: 'algorithm_boost',   name: 'Algorithm Boost',    desc: 'After a skill damages an enemy champion, your next attack within 3s deals bonus magic damage (once per 3s).' },
  clip:     { id: 'smash_cut',         name: 'Smash Cut',          desc: 'Every basic attack made while moving hops you 50 px in your movement direction.' },
  ticket:   { id: 'sla_timer',         name: 'SLA Timer',          desc: 'Enemies hit by Escalate stay Open for 4s. Attacking an Open champion lowers Escalate cooldown by 0.5s (once per 2s).' },
  aide:     { id: 'inbox_zero',        name: 'Inbox Zero',         desc: 'Heals and shields you give an ally also grant that ally +10% move speed for 2s.' },
  // @@NEW_PASSIVES_B3_END (insert batch 3 entries ABOVE this line)
};

export function championPassive(def) {
  if (!def) return null;
  return def.passive || CHAMPION_PASSIVES[def.id] || CHAMPION_PASSIVES.dev;
}

/** Classify skill damage channel for armor vs magic resist resolution. */
export function skillDamageType(skill) {
  if (skill?.dmgType) return skill.dmgType;
  if ((skill?.dmg?.ap || 0) > 0 && !(skill?.dmg?.ad > 0)) return 'magic';
  return 'physical';
}
