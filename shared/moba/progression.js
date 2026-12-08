// shared/moba/progression.js — Pure match grading, champion mastery, match history,
// and draft/role normalization helpers. Zero external imports; runs identically in
// browser ES modules and Node tests.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

export const MAX_MATCH_HISTORY = 20;
export const MATCH_HISTORY_MAX = MAX_MATCH_HISTORY;

export const DRAFT_MODES = ['blind', 'draft'];
export const DEFAULT_DRAFT_MODE = 'blind';
export const ROLE_TAGS = ['top', 'jg', 'mid', 'bot', 'sup'];
export const ROLES = ROLE_TAGS;

export const GRADE_TIERS = ['S+', 'S', 'A+', 'A', 'B', 'C', 'D'];

export const GRADE_RANK = Object.freeze({
  'S+': 7, 'S': 6, 'A+': 5, 'A': 4, 'B': 3, 'C': 2, 'D': 1,
});

export const GRADE_STYLE = Object.freeze({
  'S+': { css: '#ffe394', bg: 'rgba(240,213,138,0.22)', border: '#ff3ef2' },
  'S':  { css: '#f5b841', bg: 'rgba(245,184,65,0.20)',  border: '#f5b841' },
  'A+': { css: '#5ef2e6', bg: 'rgba(10,200,185,0.20)',  border: '#5ef2e6' },
  'A':  { css: '#38bdf8', bg: 'rgba(56,189,248,0.18)',  border: '#38bdf8' },
  'B':  { css: '#52e07a', bg: 'rgba(82,224,122,0.16)',  border: '#52e07a' },
  'C':  { css: '#94a3b8', bg: 'rgba(148,163,184,0.16)', border: '#64748b' },
  'D':  { css: '#ff7b7b', bg: 'rgba(255,94,94,0.18)',   border: '#ff5e5e' },
});

export const MASTERY_LEVELS = Object.freeze([
  { level: 1, title: 'Intern',                  min: 0,     next: 1800  },
  { level: 2, title: 'Junior Dev',              min: 1800,  next: 6000  },
  { level: 3, title: 'Mid-Level',               min: 6000,  next: 12600 },
  { level: 4, title: 'Senior Dev',              min: 12600, next: 21600 },
  { level: 5, title: 'Staff Eng',               min: 21600, next: 36000 },
  { level: 6, title: 'Principal',               min: 36000, next: 56000 },
  { level: 7, title: 'Distinguished Architect', min: 56000, next: null  },
]);

export const AWARD_META = Object.freeze({
  mvp:           { id: 'mvp',           label: 'MVP',           labelKey: 'end.award.mvp',           color: '#f5b841', icon: 'star',   desc: 'Top performer on the winning squad' },
  ace:           { id: 'ace',           label: 'ACE',           labelKey: 'end.award.ace',           color: '#38bdf8', icon: 'medal',  desc: 'Top performer on the defeated squad' },
  demolitionist: { id: 'demolitionist', label: 'DEMOLITIONIST', labelKey: 'end.award.demolitionist', color: '#f97316', icon: 'tower',  desc: 'Highest structure damage in the match' },
  tank:          { id: 'tank',          label: 'FIREWALL TANK', labelKey: 'end.award.tank',          color: '#22c55e', icon: 'shield', desc: 'Most damage absorbed in the match' },
  unkillable:    { id: 'unkillable',    label: 'ZERO DOWNTIME', labelKey: 'end.award.unkillable',    color: '#5ef2e6', icon: 'check',  desc: 'Zero deaths with 3+ takedowns' },
  carry:         { id: 'carry',         label: '10X CARRY',     labelKey: 'end.award.carry',         color: '#e879f9', icon: 'target', desc: 'Highest champion damage in the match' },
});
export const AWARD_IDS = Object.freeze(Object.keys(AWARD_META));

const STORY_FLOOR_IDS = Object.freeze(['f1', 'f2', 'f3', 'f4', 'f5']);

export const TROPHY_DEFS = Object.freeze([
  Object.freeze({ id: 'aurora_shipped',   iconKey: 'crown',      target: 5,  titleKey: 'trophy.aurora_shipped.title',   descKey: 'trophy.aurora_shipped.desc' }),
  Object.freeze({ id: 'p0_hotfix_slayer', iconKey: 'bug',        target: 5,  titleKey: 'trophy.p0_hotfix_slayer.title', descKey: 'trophy.p0_hotfix_slayer.desc' }),
  Object.freeze({ id: 'overdrive_legend', iconKey: 'sparkle',    target: 10, titleKey: 'trophy.overdrive_legend.title', descKey: 'trophy.overdrive_legend.desc' }),
  Object.freeze({ id: 'tenx_engineer',    iconKey: 'starFilled', target: 1,  titleKey: 'trophy.tenx_engineer.title',    descKey: 'trophy.tenx_engineer.desc' }),
  Object.freeze({ id: 'first_blood_hero', iconKey: 'target',     target: 25, titleKey: 'trophy.first_blood_hero.title', descKey: 'trophy.first_blood_hero.desc' }),
  Object.freeze({ id: 'gate_breaker',     iconKey: 'tower',      target: 3,  titleKey: 'trophy.gate_breaker.title',     descKey: 'trophy.gate_breaker.desc' }),
  Object.freeze({ id: 'champ_master',     iconKey: 'medal',      target: 5,  titleKey: 'trophy.champ_master.title',     descKey: 'trophy.champ_master.desc' }),
  Object.freeze({ id: 'zero_downtime',    iconKey: 'shield',     target: 1,  titleKey: 'trophy.zero_downtime.title',    descKey: 'trophy.zero_downtime.desc' }),
]);

const CS_TARGET = Object.freeze({ top: 6.5, jg: 5.5, mid: 6.5, bot: 7.0, sup: 1.5 });
const DMG_SHARE_TARGET = Object.freeze({ top: 0.22, jg: 0.22, mid: 0.28, bot: 0.28, sup: 0.12 });
const DPM_TARGET = Object.freeze({ top: 900, jg: 850, mid: 1100, bot: 1150, sup: 450 });
const ROLE_WEIGHTS = Object.freeze({
  top: [30, 22, 22, 14, 6],
  jg:  [32, 18, 22, 12, 10],
  mid: [30, 22, 28, 8,  6],
  bot: [28, 24, 28, 10, 4],
  sup: [38, 6,  14, 8,  28],
});
const GRADE_XP_MUL = Object.freeze({
  'S+': 1.55, 'S': 1.40, 'A+': 1.25, 'A': 1.12, 'B': 1.00, 'C': 0.85, 'D': 0.70,
});

function nonNeg(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function clamp01(v) {
  return clamp(v, 0, 1);
}

export function isDraftMode(m) {
  return m === 'blind' || m === 'draft';
}

export function normalizeDraftMode(m) {
  return m === 'draft' ? 'draft' : DEFAULT_DRAFT_MODE;
}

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

export const normalizeRole = normalizeRoleTag;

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

/** Deterministic role-weighted match grade (D..S+), 0..100 score, and Champion Mastery XP. */
export function computeMatchGrade({
  kills = 0,
  deaths = 0,
  assists = 0,
  cs = 0,
  durationMs = 0,
  dmgChamps = 0,
  teamDmgChamps = 0,
  dmgStructs = 0,
  wardsPlaced = 0,
  role = 'mid',
  win = false,
  practice = false,
} = {}) {
  const k = nonNeg(kills);
  const d = nonNeg(deaths);
  const a = nonNeg(assists);
  const c = nonNeg(cs);
  const dc = nonNeg(dmgChamps);
  const tdc = nonNeg(teamDmgChamps);
  const ds = nonNeg(dmgStructs);
  const w = nonNeg(wardsPlaced);
  const mins = Math.max(3, nonNeg(durationMs) / 60000);
  const roleTag = normalizeRoleTag(role) || 'mid';

  const assistW = roleTag === 'sup' ? 0.90 : 0.75;
  const effKda = (k + a * assistW) / Math.max(1, d);
  const deathlessBonus = (d === 0 && (k + a) >= 3) ? 0.12 : 0;
  const sKda = clamp01(effKda / 5.0 + deathlessBonus);

  const sCs = clamp01((c / mins) / CS_TARGET[roleTag]);

  const shareSub = tdc > 0 ? clamp01((dc / tdc) / DMG_SHARE_TARGET[roleTag]) : 0;
  const dpmSub = clamp01((dc / mins) / DPM_TARGET[roleTag]);
  const sDmg = tdc > 0 ? (0.55 * shareSub + 0.45 * dpmSub) : dpmSub;

  const structTargetPerMin = roleTag === 'sup' ? 90 : 220;
  const sStruct = clamp01((ds / mins) / structTargetPerMin);

  const wardTarget = Math.max(1, (mins / 3.0) * (roleTag === 'sup' ? 1.4 : 0.85));
  const sVision = clamp01(w / wardTarget);

  const [wKda, wCs, wDmg, wStruct, wVision] = ROLE_WEIGHTS[roleTag];
  const weightedSum = wKda * sKda + wCs * sCs + wDmg * sDmg + wStruct * sStruct + wVision * sVision;
  const score = Math.round(clamp(weightedSum + (win ? 6 : 0), 0, 100));

  let grade = 'D';
  if (score >= 92) grade = 'S+';
  else if (score >= 84) grade = 'S';
  else if (score >= 76) grade = 'A+';
  else if (score >= 68) grade = 'A';
  else if (score >= 54) grade = 'B';
  else if (score >= 40) grade = 'C';

  const durBase = Math.min(550, Math.max(150, Math.round(mins * 28)));
  const winBase = win ? 350 : 120;
  const rawXp = (durBase + winBase) * GRADE_XP_MUL[grade];
  const modeMul = practice ? 0.5 : 1.0;
  const masteryXp = Math.max(100, Math.round(rawXp * modeMul));

  return { grade, score, masteryXp };
}

/** Resolve Champion Mastery level (1..7), office career title, threshold, and progress [0..1]. */
export function masteryLevelForPoints(points) {
  const current = Math.max(0, Math.floor(Number(points) || 0));
  let tier = MASTERY_LEVELS[0];
  for (let i = MASTERY_LEVELS.length - 1; i >= 0; i--) {
    if (current >= MASTERY_LEVELS[i].min) { tier = MASTERY_LEVELS[i]; break; }
  }
  const progress = tier.next == null
    ? 1
    : Math.max(0, Math.min(1, (current - tier.min) / Math.max(1, tier.next - tier.min)));
  return {
    level: tier.level,
    title: tier.title,
    current,
    next: tier.next,
    progress,
  };
}

function awardPerfScore(r) {
  const k = nonNeg(r?.kills);
  const d = nonNeg(r?.deaths);
  const a = nonNeg(r?.assists);
  const kdaVal = (k + a * 0.75) / Math.max(1, d);
  return kdaVal * 10 + k * 2.5 + a * 0.8 + nonNeg(r?.dmgChamps) / 1800
    + nonNeg(r?.dmgStructs) / 1200 + nonNeg(r?.gold) / 500 + nonNeg(r?.cs) / 25;
}

/**
 * Compute post-match programmer-office awards across all scoreboard rows.
 * Returns Map<string, string[]> keyed by row id (`mvp`, `ace`, `carry`, `demolitionist`, `tank`, `unkillable`).
 */
export function computeMatchAwards(rows, winnerTeam = '') {
  const map = new Map();
  if (!Array.isArray(rows) || !rows.length) return map;
  const list = rows
    .filter((r) => r && r.id != null)
    .map((r) => ({
      id: String(r.id),
      team: String(r.team || ''),
      kills: nonNeg(r.kills),
      deaths: nonNeg(r.deaths),
      assists: nonNeg(r.assists),
      cs: nonNeg(r.cs),
      gold: nonNeg(r.gold),
      dmgChamps: nonNeg(r.dmgChamps),
      dmgStructs: nonNeg(r.dmgStructs),
      dmgTaken: nonNeg(r.dmgTaken),
      perf: awardPerfScore(r),
    }));
  if (!list.length) return map;

  const grant = (id, award) => {
    if (!id || !AWARD_META[award]) return;
    let arr = map.get(id);
    if (!arr) { arr = []; map.set(id, arr); }
    if (!arr.includes(award)) arr.push(award);
  };
  const pickTop = (pool, fn, minVal = -Infinity) => {
    let best = null, bestV = minVal, bestPerf = -Infinity;
    for (const r of pool) {
      const v = fn(r);
      if (v > bestV || (v === bestV && v > minVal && r.perf > bestPerf)) {
        best = r; bestV = v; bestPerf = r.perf;
      }
    }
    return best && bestV > minVal ? best : null;
  };

  const winTeam = winnerTeam === 'blue' || winnerTeam === 'red' ? winnerTeam : '';
  const winPool = winTeam ? list.filter((r) => r.team === winTeam) : list;
  const losePool = winTeam ? list.filter((r) => r.team && r.team !== winTeam) : [];

  const mvpRow = pickTop(winPool, (r) => r.perf, -1);
  if (mvpRow) grant(mvpRow.id, 'mvp');
  const aceRow = pickTop(losePool, (r) => r.perf, -1);
  if (aceRow) grant(aceRow.id, 'ace');

  const carryRow = pickTop(list, (r) => r.dmgChamps, 0);
  if (carryRow) grant(carryRow.id, 'carry');
  const demoRow = pickTop(list, (r) => r.dmgStructs, 0);
  if (demoRow) grant(demoRow.id, 'demolitionist');
  const tankRow = pickTop(list, (r) => r.dmgTaken, 0);
  if (tankRow) grant(tankRow.id, 'tank');

  for (const r of list) {
    if (r.deaths === 0 && (r.kills + r.assists) >= 3) grant(r.id, 'unkillable');
  }

  return map;
}

/**
 * Record a completed match into `profile.matchHistory` (capped at MAX_MATCH_HISTORY) and
 * accumulate `profile.champMastery[champ]`, deduplicated by `matchId`.
 */
export function recordMatchResult(profile, matchRecord) {
  const p = profile && typeof profile === 'object' ? profile : {};
  if (!Array.isArray(p.matchHistory)) p.matchHistory = [];
  if (!p.champMastery || typeof p.champMastery !== 'object') p.champMastery = {};

  const rec = matchRecord && typeof matchRecord === 'object' ? matchRecord : {};
  const ts = Number.isFinite(Number(rec.ts)) ? Math.floor(Number(rec.ts)) : Date.now();
  const rawId = typeof rec.matchId === 'string' ? rec.matchId.trim() : '';
  const fallbackId = `${ts}:${rec.champ || ''}:${rec.kills || 0}:${rec.deaths || 0}:${rec.assists || 0}:${rec.durationMs || 0}`;
  const matchId = String(rawId || fallbackId).slice(0, 64);

  const existing = p.matchHistory.find((r) => r && r.matchId === matchId);
  if (existing) {
    const prevRaw = existing.champ ? p.champMastery[existing.champ] : null;
    const prevEntry = {
      points: Math.max(0, Math.floor(Number(prevRaw?.points) || 0)),
      games: Math.max(0, Math.floor(Number(prevRaw?.games) || 0)),
      wins: Math.max(0, Math.floor(Number(prevRaw?.wins) || 0)),
      bestGrade: typeof prevRaw?.bestGrade === 'string' && GRADE_RANK[prevRaw.bestGrade] ? prevRaw.bestGrade : '',
      sCount: Math.max(0, Math.floor(Number(prevRaw?.sCount) || 0)),
      lastPlayedAt: Math.max(0, Math.floor(Number(prevRaw?.lastPlayedAt) || 0)),
    };
    const lvlInfo = masteryLevelForPoints(prevEntry.points);
    return {
      added: false,
      duplicate: true,
      record: existing,
      grade: { grade: existing.grade, score: existing.score, masteryXp: existing.masteryXp },
      mastery: { ...prevEntry, ...lvlInfo, prevLevel: lvlInfo.level, leveledUp: false },
    };
  }

  const hasPrecomputedGrade = typeof rec.grade === 'string'
    && Boolean(GRADE_RANK[rec.grade])
    && Number.isFinite(Number(rec.score))
    && Number.isFinite(Number(rec.masteryXp));

  const gradeRes = hasPrecomputedGrade
    ? {
      grade: rec.grade,
      score: Math.round(clamp(Number(rec.score), 0, 100)),
      masteryXp: Math.max(0, Math.round(Number(rec.masteryXp))),
    }
    : computeMatchGrade(rec);

  const mode = rec.practice
    ? 'practice'
    : (rec.custom
      ? 'custom'
      : (rec.mode === 'practice' || rec.mode === 'custom' || rec.mode === 'quick' ? rec.mode : 'quick'));

  const durMs = Math.max(0, Math.floor(Number(rec.durationMs) || 0));
  const goldAmt = Math.max(0, Math.floor(Number(rec.gold) || 0));
  const rawGpm = Number(rec.gpm);
  const gpm = Number.isFinite(rawGpm) && rawGpm >= 0
    ? Math.round(rawGpm)
    : (durMs > 0 ? Math.round(goldAmt / Math.max(1, durMs / 60000)) : 0);
  const awards = Array.isArray(rec.awards)
    ? [...new Set(rec.awards.map((a) => String(a || '').trim()).filter((a) => Boolean(AWARD_META[a])))].slice(0, 6)
    : [];

  const record = {
    matchId,
    ts,
    mode,
    draftMode: rec.draftMode === 'draft' ? 'draft' : 'blind',
    practice: Boolean(rec.practice),
    win: Boolean(rec.win),
    winReason: String(rec.winReason || 'core').slice(0, 16),
    champ: String(rec.champ || '').slice(0, 32),
    role: normalizeRoleTag(rec.role) || 'mid',
    level: Math.max(1, Math.min(18, Math.floor(Number(rec.level) || 1))),
    kills: Math.max(0, Math.floor(Number(rec.kills) || 0)),
    deaths: Math.max(0, Math.floor(Number(rec.deaths) || 0)),
    assists: Math.max(0, Math.floor(Number(rec.assists) || 0)),
    cs: Math.max(0, Math.floor(Number(rec.cs) || 0)),
    gold: goldAmt,
    gpm,
    durationMs: durMs,
    dmgChamps: Math.max(0, Math.round(Number(rec.dmgChamps) || 0)),
    teamDmgChamps: Math.max(0, Math.round(Number(rec.teamDmgChamps) || 0)),
    dmgStructs: Math.max(0, Math.round(Number(rec.dmgStructs) || 0)),
    dmgTaken: Math.max(0, Math.round(Number(rec.dmgTaken) || 0)),
    healShield: Math.max(0, Math.round(Number(rec.healShield) || 0)),
    ccMs: Math.max(0, Math.round(Number(rec.ccMs) || 0)),
    wardsPlaced: Math.max(0, Math.floor(Number(rec.wardsPlaced) || 0)),
    awards,
    items: Array.from({ length: 6 }, (_, i) => String(rec.items?.[i] || '').slice(0, 32)),
    spells: [String(rec.spells?.[0] || '').slice(0, 16), String(rec.spells?.[1] || '').slice(0, 16)],
    blueKills: Math.max(0, Math.floor(Number(rec.blueKills) || 0)),
    redKills: Math.max(0, Math.floor(Number(rec.redKills) || 0)),
    grade: gradeRes.grade,
    score: gradeRes.score,
    masteryXp: gradeRes.masteryXp,
  };

  p.matchHistory.unshift(record);
  if (p.matchHistory.length > MAX_MATCH_HISTORY) p.matchHistory.length = MAX_MATCH_HISTORY;

  const prevRaw = record.champ ? p.champMastery[record.champ] : null;
  const prev = {
    points: Math.max(0, Math.floor(Number(prevRaw?.points) || 0)),
    games: Math.max(0, Math.floor(Number(prevRaw?.games) || 0)),
    wins: Math.max(0, Math.floor(Number(prevRaw?.wins) || 0)),
    bestGrade: typeof prevRaw?.bestGrade === 'string' && GRADE_RANK[prevRaw.bestGrade] ? prevRaw.bestGrade : '',
    sCount: Math.max(0, Math.floor(Number(prevRaw?.sCount) || 0)),
    lastPlayedAt: Math.max(0, Math.floor(Number(prevRaw?.lastPlayedAt) || 0)),
  };

  const prevLevel = masteryLevelForPoints(prev.points).level;
  const nextPoints = prev.points + gradeRes.masteryXp;
  const bestGrade = (GRADE_RANK[gradeRes.grade] || 0) >= (GRADE_RANK[prev.bestGrade] || 0)
    ? gradeRes.grade
    : prev.bestGrade;
  const sCount = prev.sCount + (gradeRes.grade === 'S' || gradeRes.grade === 'S+' ? 1 : 0);

  const entry = {
    points: nextPoints,
    games: prev.games + 1,
    wins: prev.wins + (record.win ? 1 : 0),
    bestGrade,
    sCount,
    lastPlayedAt: record.ts,
  };

  if (record.champ) p.champMastery[record.champ] = entry;

  const lvlInfo = masteryLevelForPoints(nextPoints);
  const leveledUp = lvlInfo.level > prevLevel;

  return {
    added: true,
    duplicate: false,
    record,
    grade: gradeRes,
    mastery: { ...entry, ...lvlInfo, prevLevel, leveledUp },
  };
}

/**
 * Pure cross-mode Career Trophy Wall evaluator (8 Office Milestones).
 * Accepts `{ career, matchHistory, champMastery, story2 }` and returns
 * `{ unlocked, total, items: [{ id, iconKey, titleKey, descKey, current, target, pct, done }] }`.
 */
export function evaluateTrophies(snapshot = {}) {
  const snap = snapshot && typeof snapshot === 'object' ? snapshot : {};
  const career = snap.career && typeof snap.career === 'object' ? snap.career : {};
  const history = Array.isArray(snap.matchHistory) ? snap.matchHistory : [];
  const mastery = snap.champMastery && typeof snap.champMastery === 'object' && !Array.isArray(snap.champMastery)
    ? snap.champMastery
    : {};
  const story2 = snap.story2 && typeof snap.story2 === 'object' ? snap.story2 : {};
  const floors = story2.floors && typeof story2.floors === 'object' ? story2.floors : {};

  // 1. Aurora Shipped: Story Mode 2.0 floors f1..f5 cleared (or campaignComplete)
  let storyClears = 0;
  for (let i = 0; i < STORY_FLOOR_IDS.length; i++) {
    const rec = floors[STORY_FLOOR_IDS[i]];
    if (rec && nonNeg(rec.clears) > 0) storyClears++;
  }
  const auroraRaw = (story2.campaignComplete || nonNeg(floors.f5?.clears) > 0)
    ? Math.max(storyClears, STORY_FLOOR_IDS.length)
    : storyClears;

  // 2. P0 Hotfix Slayer: Bug Hunt 2.0 Endless best wave cleared (Boss Hotfix wave 5)
  const huntWaveRaw = Math.floor(Math.max(nonNeg(career.huntBestWave), nonNeg(snap.huntBestWave)));

  // 3. Overdrive Legend: Arena / Bug Smash best combo streak (x10 Overdrive)
  const comboRaw = Math.floor(Math.max(nonNeg(career.bestCombo), nonNeg(snap.bestCombo)));

  // 4-8. 5v5 Office Siege match history + lifetime career + champion mastery
  let histTakedowns = 0;
  let histWins = 0;
  let hasTenX = false;
  let hasDemolitionist = false;
  let hasZeroDowntime = false;
  for (let i = 0; i < history.length; i++) {
    const m = history[i];
    if (!m || typeof m !== 'object') continue;
    const k = nonNeg(m.kills);
    const d = nonNeg(m.deaths);
    const a = nonNeg(m.assists);
    histTakedowns += k + a;
    if (m.win) histWins++;
    const awards = Array.isArray(m.awards) ? m.awards : [];
    if (m.grade === 'S' || m.grade === 'S+' || awards.includes('carry')) hasTenX = true;
    if (awards.includes('demolitionist')) hasDemolitionist = true;
    if (awards.includes('unkillable') || (d === 0 && (k + a) >= 3)) hasZeroDowntime = true;
  }

  let maxMasteryLv = 0;
  for (const entry of Object.values(mastery)) {
    if (!entry || typeof entry !== 'object') continue;
    const pts = nonNeg(entry.points);
    const games = nonNeg(entry.games);
    if (nonNeg(entry.sCount) > 0 || entry.bestGrade === 'S' || entry.bestGrade === 'S+') hasTenX = true;
    if (pts > 0 || games > 0) {
      const lv = masteryLevelForPoints(pts).level;
      if (lv > maxMasteryLv) maxMasteryLv = lv;
    }
  }

  const takedownsRaw = Math.floor(Math.max(nonNeg(career.teamTakedowns), histTakedowns));
  const winsRaw = Math.floor(Math.max(nonNeg(career.teamWins), histWins));
  const gateRaw = hasDemolitionist ? Math.max(winsRaw, 3) : winsRaw;

  const rawById = {
    aurora_shipped: auroraRaw,
    p0_hotfix_slayer: huntWaveRaw,
    overdrive_legend: comboRaw,
    tenx_engineer: hasTenX ? 1 : 0,
    first_blood_hero: takedownsRaw,
    gate_breaker: gateRaw,
    champ_master: maxMasteryLv,
    zero_downtime: hasZeroDowntime ? 1 : 0,
  };

  let unlocked = 0;
  const items = TROPHY_DEFS.map((def) => {
    const raw = nonNeg(rawById[def.id]);
    const done = raw >= def.target;
    if (done) unlocked++;
    const current = Math.min(def.target, Math.floor(raw));
    const pct = Math.round(clamp01(current / Math.max(1, def.target)) * 100);
    return {
      id: def.id,
      iconKey: def.iconKey,
      titleKey: def.titleKey,
      descKey: def.descKey,
      current,
      target: def.target,
      pct,
      done,
    };
  });

  return {
    unlocked,
    total: TROPHY_DEFS.length,
    items,
  };
}
