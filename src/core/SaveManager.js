// LocalStorage wrapper for persistent flags, high scores, progression, and level data.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
// Schema keyed under a single localStorage entry so we can wipe/migrate easily.
//
// Save migration rule: keys are only ever ADDED, every new key has a default on read,
// `muted` is never renamed, and `reset()` stays the one wipe.
//   settings      { volume, shake, flashes, sfxVolume, musicVolume, announcerVolume,
//                   camEdgeSpeed, camLock, minimapScale, castMode, slotCastModes,
//                   attackMoveCursor, targetChampsMode, keybinds, quality, reducedMotion, colorblind }
//   flags         { welcomeSeen, coachCampaign, tipsArena, tipsSiege }  (any JSON value; falsy = unset)
//   levelStars    { [levelId]: 0..3 }   — best stars per campaign level
//   career        += teamPractice, teamTakedowns, bestStreak, campaignLevels, campaignStars
//                    (campaignLevels / campaignStars are DERIVED from levelStars on read; see careerOf)
//   story2        { champ, spells, floors: { [floorId]: { clears, bestMs, smashed, champ } } }  (Story Mode 2.0)
//   matchHistory  Array<MatchRecord>    — last 20 completed 5v5 Office Siege matches (newest first)
//   champMastery  { [champId]: { points, games, wins, bestGrade, sCount, lastPlayedAt } }
//   preferredRole 'top' | 'jg' | 'mid' | 'bot' | 'sup' | ''
//   itemSets      { [champId]: string[] }  — custom 6-slot build paths per champion
import './FxPrefs.js'; // side effect: camera shake/flash obey settings.shake / settings.flashes
import { sanitizeItemSet } from '../../shared/moba/items.js';
import {
  MAX_MATCH_HISTORY,
  GRADE_RANK,
  AWARD_META,
  masteryLevelForPoints,
  recordMatchResult,
  normalizeRoleTag,
  evaluateTrophies,
} from '../../shared/moba/progression.js';

const KEY = 'bugSmashHunter.save.v1';
const TEAM_FX_KEY = 'bugsmash.team.fx'; // read by TeamModeScene: 'auto' | 'high' | 'low'
const CAM_LOCK_LEGACY_KEY = 'bs.3d.camLock';

export const DEFAULT_KEYBINDS = {
  q: 'KeyQ',
  w: 'KeyW',
  e: 'KeyE',
  r: 'KeyR',
  d: 'KeyD',
  f: 'KeyF',
  attackMove: 'KeyA',
  recall: 'KeyB',
  ping: 'KeyG',
  shop: 'KeyP',
  attackNearest: 'Space',
  camLock: 'KeyY',
  targetChamps: 'Backquote',
  stop: 'KeyS',
  info: 'KeyC',
  itemActive: 'Digit1',
  ward: 'Digit4',
  emote: 'KeyT',
};

const KEYBIND_KEYS = Object.keys(DEFAULT_KEYBINDS);
const CAST_MODES = new Set(['quick', 'quick_indicator', 'normal']);
const SLOT_CAST_KEYS = ['q', 'w', 'e', 'r', 'd', 'f'];
const TARGET_CHAMPS_MODES = new Set(['hold', 'toggle']);
const QUALITY_PRESETS = new Set(['low', 'med', 'high']);

const SETTINGS_DEFAULTS = {
  volume: 0.8,
  shake: true,
  flashes: true,
  sfxVolume: 1.0,
  musicVolume: 0.55,
  announcerVolume: 0.9,
  camEdgeSpeed: 1.0,
  camLock: true,
  minimapScale: 1.0,
  castMode: 'quick',
  slotCastModes: {},
  attackMoveCursor: true,
  targetChampsMode: 'hold',
  keybinds: { ...DEFAULT_KEYBINDS },
  quality: 'high',
  reducedMotion: false,
  colorblind: false,
};
// Tutorial flags that "replay tutorials" clears. welcomeSeen is kept (it's the name card).
const TUTORIAL_FLAGS = ['coachCampaign', 'tipsArena', 'tipsSiege'];

const settingsListeners = new Set();
const itemSetListeners = new Set();

function notifyItemSetListeners(champId, ids) {
  if (!itemSetListeners.size) return;
  const copy = Array.isArray(ids) ? ids.slice() : null;
  for (const fn of [...itemSetListeners]) {
    try { fn(champId, copy); } catch (e) { console.error('[SaveManager] itemSet listener', e); }
  }
}

function clampNum(v, min, max, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

function safeLocalStorage() {
  try {
    if (typeof window !== 'undefined') {
      const s = window.localStorage;
      return s && typeof s.getItem === 'function' ? s : null;
    }
    if (typeof globalThis === 'undefined') return null;
    const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    if (!desc || !Object.prototype.hasOwnProperty.call(desc, 'value')) return null;
    const s = desc.value;
    return s && typeof s.getItem === 'function' ? s : null;
  } catch {
    return null;
  }
}

function readLegacyCamLock() {
  try {
    const ls = safeLocalStorage();
    if (!ls) return SETTINGS_DEFAULTS.camLock;
    const v = ls.getItem(CAM_LOCK_LEGACY_KEY);
    if (v === '0') return false;
    if (v === '1') return true;
  } catch { /* ignore */ }
  return SETTINGS_DEFAULTS.camLock;
}

function sanitizeKeybinds(raw) {
  const out = { ...DEFAULT_KEYBINDS };
  if (raw && typeof raw === 'object') {
    for (let i = 0; i < KEYBIND_KEYS.length; i++) {
      const k = KEYBIND_KEYS[i];
      const code = raw[k];
      if (typeof code === 'string' && code.trim()) out[k] = code.trim().slice(0, 32);
    }
  }
  return out;
}

function sanitizeSlotCastModes(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    for (let i = 0; i < SLOT_CAST_KEYS.length; i++) {
      const k = SLOT_CAST_KEYS[i];
      if (CAST_MODES.has(raw[k])) out[k] = raw[k];
    }
  }
  return out;
}

function normalizeSettings(raw) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const s = { ...SETTINGS_DEFAULTS, ...src };
  delete s.volSfx;
  delete s.volMusic;
  delete s.volAnnouncer;
  s.volume = clampNum(src.volume, 0, 1, SETTINGS_DEFAULTS.volume);
  s.shake = src.shake === undefined ? SETTINGS_DEFAULTS.shake : !!src.shake;
  s.flashes = src.flashes === undefined ? SETTINGS_DEFAULTS.flashes : !!src.flashes;
  s.sfxVolume = clampNum(src.sfxVolume ?? src.volSfx, 0, 1, SETTINGS_DEFAULTS.sfxVolume);
  s.musicVolume = clampNum(src.musicVolume ?? src.volMusic, 0, 1, SETTINGS_DEFAULTS.musicVolume);
  s.announcerVolume = clampNum(src.announcerVolume ?? src.volAnnouncer, 0, 1, SETTINGS_DEFAULTS.announcerVolume);
  s.camEdgeSpeed = clampNum(src.camEdgeSpeed, 0.4, 2.0, SETTINGS_DEFAULTS.camEdgeSpeed);
  s.camLock = src.camLock === undefined ? readLegacyCamLock() : !!src.camLock;
  s.minimapScale = clampNum(src.minimapScale ?? SETTINGS_DEFAULTS.minimapScale, 0.85, 1.5, SETTINGS_DEFAULTS.minimapScale);
  s.castMode = CAST_MODES.has(src.castMode) ? src.castMode : SETTINGS_DEFAULTS.castMode;
  s.slotCastModes = sanitizeSlotCastModes(src.slotCastModes);
  s.attackMoveCursor = src.attackMoveCursor === undefined ? SETTINGS_DEFAULTS.attackMoveCursor : !!src.attackMoveCursor;
  s.targetChampsMode = TARGET_CHAMPS_MODES.has(src.targetChampsMode) ? src.targetChampsMode : SETTINGS_DEFAULTS.targetChampsMode;
  s.keybinds = sanitizeKeybinds(src.keybinds);
  s.quality = QUALITY_PRESETS.has(src.quality) ? src.quality : SETTINGS_DEFAULTS.quality;
  s.reducedMotion = src.reducedMotion === undefined ? SETTINGS_DEFAULTS.reducedMotion : !!src.reducedMotion;
  s.colorblind = src.colorblind === undefined ? SETTINGS_DEFAULTS.colorblind : !!src.colorblind;
  return s;
}

function notifySettingsListeners(settings) {
  if (!settingsListeners.size) return;
  const snap = settings || SaveManager.getSettings();
  const muted = SaveManager.isMuted();
  for (const fn of [...settingsListeners]) {
    try { fn(snap, { muted }); } catch (e) { console.error('[SaveManager] settings listener', e); }
  }
}

// In-memory fallback when localStorage writes fail (Safari private mode, blocked storage,
// quota): the session keeps working (welcome card / coach don't repeat on every menu visit).
let memSave = null;
let memTeamFx = 'auto';
function read() {
  if (memSave) return JSON.parse(JSON.stringify(memSave));
  try {
    const ls = safeLocalStorage();
    if (!ls) return {};
    const d = JSON.parse(ls.getItem(KEY));
    return (d && typeof d === 'object') ? d : {};
  } catch { return {}; }
}
function write(data) {
  const ls = safeLocalStorage();
  if (!ls) { memSave = JSON.parse(JSON.stringify(data)); return; }
  try { ls.setItem(KEY, JSON.stringify(data)); memSave = null; }
  catch { memSave = JSON.parse(JSON.stringify(data)); }
}

function clampStars(s) { return Math.max(0, Math.min(3, Math.floor(Number(s) || 0))); }

/** Best stars per level, with the legacy fallback: a level with a saved best score was cleared -> >=1 star. */
function starsMap(d) {
  const out = {};
  for (const [id, s] of Object.entries(d.levelBests ?? {})) if (s > 0) out[id] = 1;
  for (const [id, s] of Object.entries(d.levelStars ?? {})) out[id] = Math.max(out[id] || 0, clampStars(s));
  return out;
}

function careerOf(d) {
  const c = { ...CAREER_DEFAULTS, ...(d.career ?? {}) };
  // Derived: distinct campaign levels cleared + total best stars (replays never double-count).
  const stars = Object.values(starsMap(d));
  c.campaignLevels = stars.filter((s) => s > 0).length;
  c.campaignStars = stars.reduce((a, s) => a + s, 0);
  c.bestStreak = Math.max(c.bestStreak || 0, d.streak || 0);
  return c;
}
const DERIVED_CAREER = new Set(['campaignLevels', 'campaignStars']);

function prevDayKey(day) {
  const [yy, mm, dd] = String(day).split('-').map(Number);
  const prev = new Date(yy, (mm || 1) - 1, (dd || 1) - 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}-${String(prev.getDate()).padStart(2, '0')}`;
}

function sanitizeMasteryEntry(raw) {
  const o = (raw && typeof raw === 'object') ? raw : {};
  return {
    points: Math.max(0, Math.floor(Number(o.points) || 0)),
    games: Math.max(0, Math.floor(Number(o.games) || 0)),
    wins: Math.max(0, Math.floor(Number(o.wins) || 0)),
    bestGrade: (typeof o.bestGrade === 'string' && GRADE_RANK[o.bestGrade]) ? o.bestGrade : '',
    sCount: Math.max(0, Math.floor(Number(o.sCount) || 0)),
    lastPlayedAt: Math.max(0, Math.floor(Number(o.lastPlayedAt) || 0)),
  };
}

function sanitizeMatchRecord(raw) {
  const o = (raw && typeof raw === 'object') ? raw : {};
  const durMs = Math.max(0, Math.floor(Number(o.durationMs) || 0));
  const gold = Math.max(0, Math.floor(Number(o.gold) || 0));
  const rawGpm = Number(o.gpm);
  const gpm = Number.isFinite(rawGpm) && rawGpm >= 0
    ? Math.round(rawGpm)
    : (durMs > 0 ? Math.round(gold / Math.max(1, durMs / 60000)) : 0);
  const awards = Array.isArray(o.awards)
    ? [...new Set(o.awards.map((a) => String(a || '').trim()).filter((a) => Boolean(AWARD_META[a])))].slice(0, 6)
    : [];
  return {
    ...o,
    awards,
    gpm,
    dmgTaken: Math.max(0, Math.round(Number(o.dmgTaken) || 0)),
    healShield: Math.max(0, Math.round(Number(o.healShield) || 0)),
    ccMs: Math.max(0, Math.round(Number(o.ccMs) || 0)),
    items: Array.isArray(o.items)
      ? Array.from({ length: 6 }, (_, i) => String(o.items[i] || '').slice(0, 32))
      : ['', '', '', '', '', ''],
    spells: Array.isArray(o.spells)
      ? [String(o.spells[0] || '').slice(0, 16), String(o.spells[1] || '').slice(0, 16)]
      : ['', ''],
  };
}

export const SaveManager = {
  // -------- Overall high score --------
  getHighScore() { return read().highScore ?? 0; },
  setHighScore(score) {
    const d = read();
    if (score > (d.highScore ?? 0)) { d.highScore = score; write(d); return true; }
    return false;
  },

  // -------- Per-level best scores --------
  getLevelBest(id) { return (read().levelBests ?? {})[id] ?? 0; },
  setLevelBest(id, score) {
    const d = read();
    d.levelBests = d.levelBests ?? {};
    if (score > (d.levelBests[id] ?? 0)) {
      d.levelBests[id] = score;
      write(d);
      return true;
    }
    return false;
  },

  // -------- Per-level best stars (0..3) — computed by HuntScene's win screen --------
  /** Best stars for a level (0 = never cleared). Old saves: a cleared level counts as 1 star. */
  getLevelStars(id) { return starsMap(read())[id] || 0; },
  /** { [levelId]: stars } for every cleared level (level select). */
  getAllLevelStars() { return starsMap(read()); },
  /**
   * Record the stars of a clear; keeps the best. Returns { prev, best, improved }.
   * Prefer Progress.campaignClear(levelId, stars) — it also feeds missions + hats.
   */
  setLevelStars(id, stars) {
    const d = read();
    const prev = starsMap(d)[id] || 0;
    const best = Math.max(prev, clampStars(stars));
    d.levelStars = d.levelStars ?? {};
    d.levelStars[id] = best;
    write(d);
    return { prev, best, improved: best > prev };
  },

  // -------- Highest level index unlocked (0-based; 0 = first level available) --------
  getUnlockedIndex() { return read().unlockedIndex ?? 0; },
  setUnlockedIndex(i) {
    const d = read();
    if (i > (d.unlockedIndex ?? 0)) { d.unlockedIndex = i; write(d); }
  },

  // -------- Campaign cleared flag --------
  isCampaignCleared() { return !!read().campaignCleared; },
  setCampaignCleared() { const d = read(); d.campaignCleared = true; write(d); },
  /** Legacy TipManager hook (LevelScene/BossScene): extra tips once the campaign is beaten. */
  isOpusUnlocked() { return !!read().campaignCleared; },

  // -------- Audio prefs (key `muted` — never rename) --------
  isMuted() { return !!read().muted; },
  setMuted(m) {
    const d = read();
    d.muted = !!m;
    write(d);
    notifySettingsListeners(this.getSettings());
  },

  // -------- Settings (audio buses, camera, MOBA controls, graphics) --------
  /** Always returns a full canonical settings object with safe defaults and clamped numbers. */
  getSettings() {
    return normalizeSettings(read().settings);
  },
  /** Merge a patch (accepts canonical keys plus volSfx/volMusic/volAnnouncer aliases). Returns the new full settings. */
  setSettings(patch = {}) {
    const d = read();
    const cur = d.settings && typeof d.settings === 'object' ? d.settings : {};
    const p = patch && typeof patch === 'object' ? { ...patch } : {};
    if (p.sfxVolume === undefined && p.volSfx !== undefined) p.sfxVolume = p.volSfx;
    if (p.musicVolume === undefined && p.volMusic !== undefined) p.musicVolume = p.volMusic;
    if (p.announcerVolume === undefined && p.volAnnouncer !== undefined) p.announcerVolume = p.volAnnouncer;
    delete p.volSfx;
    delete p.volMusic;
    delete p.volAnnouncer;

    const merged = { ...cur, ...p };
    if (p.keybinds && typeof p.keybinds === 'object') {
      merged.keybinds = { ...(cur.keybinds && typeof cur.keybinds === 'object' ? cur.keybinds : {}), ...p.keybinds };
    }
    const normalized = normalizeSettings(merged);
    d.settings = normalized;
    write(d);
    if (Object.prototype.hasOwnProperty.call(p, 'camLock')) {
      try {
        const ls = safeLocalStorage();
        if (ls) ls.setItem(CAM_LOCK_LEGACY_KEY, normalized.camLock ? '1' : '0');
      } catch { /* ignore */ }
    }
    notifySettingsListeners(normalized);
    return normalized;
  },
  /** Return a fresh keybinds map merged with DEFAULT_KEYBINDS. */
  getKeybinds() {
    return { ...this.getSettings().keybinds };
  },
  /** Restore all keybinds to DEFAULT_KEYBINDS and notify listeners. */
  resetKeybinds() {
    const next = this.setSettings({ keybinds: { ...DEFAULT_KEYBINDS } });
    return { ...next.keybinds };
  },
  /** Subscribe to live settings or mute updates. Returns an unsubscribe function. */
  onSettingsChange(fn) {
    if (typeof fn !== 'function') return () => {};
    settingsListeners.add(fn);
    return () => { settingsListeners.delete(fn); };
  },
  /** Team FX quality lives in its own key (TeamModeScene reads it): 'auto' | 'high' | 'low'. */
  getTeamFx() {
    try {
      const ls = safeLocalStorage();
      if (!ls) return memTeamFx;
      const v = ls.getItem(TEAM_FX_KEY);
      return (v === 'high' || v === 'low') ? v : 'auto';
    } catch { return memTeamFx; }
  },
  setTeamFx(v) {
    const val = (v === 'high' || v === 'low') ? v : 'auto';
    memTeamFx = val;
    try {
      const ls = safeLocalStorage();
      if (ls) ls.setItem(TEAM_FX_KEY, val);
    } catch {}
    return val;
  },

  // -------- One-shot flags (tutorials, first-run) --------
  /** Raw stored value (undefined when unset). Truthy = seen/done. Numbers are fine (e.g. a match counter). */
  getFlag(id) { return (read().flags ?? {})[id]; },
  setFlag(id, v = true) {
    const d = read();
    d.flags = d.flags ?? {};
    d.flags[id] = v;
    write(d);
  },
  /** "Replay tutorials": clears coachCampaign / tipsArena / tipsSiege (keeps welcomeSeen). */
  clearFlags() {
    const d = read();
    if (!d.flags) return;
    for (const k of TUTORIAL_FLAGS) delete d.flags[k];
    write(d);
  },

  // -------- MP display name (persists across sessions) --------
  getPlayerName() { return read().playerName ?? ''; },
  setPlayerName(name) {
    const d = read();
    // NFC + code-point slice: a 16-char Vietnamese name ("Đông") is never cut mid-character.
    const clean = Array.from(String(name || '').normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, '').trim())
      .slice(0, 16).join('').trim();
    d.playerName = clean;
    write(d);
    return clean;
  },

  // -------- Career stats (lifetime; drive hat unlocks) --------
  // Prefer Progress.add / Progress.max (src/core/Progress.js): they also feed daily
  // missions and report new hats. These stay for old callers.
  getCareer() { return careerOf(read()); },
  /** Add `n` to a counter stat. Returns the career snapshot after the change. */
  addCareer(key, n = 1) {
    const d = read();
    if (!DERIVED_CAREER.has(key)) {
      d.career = { ...CAREER_DEFAULTS, ...(d.career ?? {}) };
      d.career[key] = (d.career[key] || 0) + n;
      write(d);
    }
    return careerOf(d);
  },
  /** Raise a "best" stat if `value` beats it. Returns the career snapshot. */
  maxCareer(key, value) {
    const d = read();
    if (!DERIVED_CAREER.has(key)) {
      d.career = { ...CAREER_DEFAULTS, ...(d.career ?? {}) };
      if (value > (d.career[key] || 0)) { d.career[key] = value; write(d); }
    }
    return careerOf(d);
  },
  /** Evaluate cross-mode Office Trophy Wall milestones (8 trophies). */
  getTrophies() {
    return evaluateTrophies({
      career: this.getCareer(),
      matchHistory: this.getMatchHistory(),
      champMastery: this.getAllChampMastery(),
      story2: this.getStory2(),
    });
  },

  // -------- Hat (cosmetic id from src/data/cosmetics.js) — worn in Personal AND Team --------
  getHat() { return read().hat ?? ''; },
  setHat(id) { const d = read(); d.hat = String(id || ''); write(d); },

  // -------- Team Mode: last picked champion & preferred role --------
  getTeamChamp() { return read().teamChamp ?? ''; },
  setTeamChamp(id) { const d = read(); d.teamChamp = String(id || '').slice(0, 32); write(d); },
  getPreferredRole() { return normalizeRoleTag(read().preferredRole); },
  setPreferredRole(role) {
    const d = read();
    const norm = normalizeRoleTag(role);
    d.preferredRole = norm;
    write(d);
    return norm;
  },

  // -------- Team Mode: persistent match history (max 20) & champion mastery --------
  sanitizeMatchRecord,
  /** Defensive copy of the newest completed matches (capped at MAX_MATCH_HISTORY = 20). */
  getMatchHistory() {
    const raw = read().matchHistory;
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((r) => r && typeof r === 'object')
      .slice(0, MAX_MATCH_HISTORY)
      .map(sanitizeMatchRecord);
  },
  /** Sanitized map of every recorded champion mastery entry keyed by champId. */
  getAllChampMastery() {
    const raw = read().champMastery;
    const out = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      for (const [id, entry] of Object.entries(raw)) {
        const key = String(id || '').trim().slice(0, 32);
        if (!key) continue;
        out[key] = sanitizeMasteryEntry(entry);
      }
    }
    return out;
  },
  /**
   * Champion mastery snapshot for `champId` (entry + level/title/progress).
   * When omitted (`undefined`), returns the full sanitized mastery map.
   */
  getChampMastery(champId) {
    if (champId === undefined) return this.getAllChampMastery();
    const key = String(champId || '').trim().slice(0, 32);
    const raw = read().champMastery;
    const entry = (key && raw && typeof raw === 'object' && !Array.isArray(raw))
      ? sanitizeMasteryEntry(raw[key])
      : sanitizeMasteryEntry(null);
    return { ...entry, ...masteryLevelForPoints(entry.points) };
  },
  /** Convenience mastery level getter (1..7) for `champId` (defaults to 1). */
  getChampMasteryLevel(champId) {
    return this.getChampMastery(String(champId || '')).level;
  },
  /**
   * Grade and persist a completed 5v5 match into `matchHistory` and `champMastery`,
   * deduplicated by `matchId`. Writes to localStorage only when a new match is added.
   */
  recordMatch(matchRecord) {
    const d = read();
    if (!Array.isArray(d.matchHistory)) d.matchHistory = [];
    if (!d.champMastery || typeof d.champMastery !== 'object' || Array.isArray(d.champMastery)) {
      d.champMastery = {};
    }
    const res = recordMatchResult(d, matchRecord);
    if (res && res.added) write(d);
    return res;
  },
  /** Alias for recordMatch(matchRecord). */
  recordMatchProgression(matchRecord) {
    return this.recordMatch(matchRecord);
  },

  // -------- Team Mode: per-champion custom saved item sets (up to 6 slots) --------
  /** Returns sanitized custom build array (1..6 item IDs) for `champId`, or `null` if unset. */
  getItemSet(champId) {
    const key = String(champId || '').trim().slice(0, 32);
    if (!key) return null;
    const raw = read().itemSets;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const clean = sanitizeItemSet(raw[key]);
    return clean.length > 0 ? clean : null;
  },
  /** Returns defensive copy of all saved custom item sets keyed by champId. */
  getAllItemSets() {
    const raw = read().itemSets;
    const out = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      for (const [id, list] of Object.entries(raw)) {
        const key = String(id || '').trim().slice(0, 32);
        if (!key) continue;
        const clean = sanitizeItemSet(list);
        if (clean.length > 0) out[key] = clean;
      }
    }
    return out;
  },
  /** Save a sanitized 1..6 slot custom build for `champId` (empty removes override). */
  setItemSet(champId, itemIds) {
    const key = String(champId || '').trim().slice(0, 32);
    if (!key) return null;
    const clean = sanitizeItemSet(itemIds);
    const d = read();
    if (!d.itemSets || typeof d.itemSets !== 'object' || Array.isArray(d.itemSets)) {
      d.itemSets = {};
    }
    if (!clean.length) {
      delete d.itemSets[key];
      write(d);
      notifyItemSetListeners(key, null);
      return null;
    }
    d.itemSets[key] = clean;
    write(d);
    notifyItemSetListeners(key, clean);
    return clean.slice();
  },
  /** Clear the custom build override for `champId`. Returns true if one existed. */
  resetItemSet(champId) {
    const key = String(champId || '').trim().slice(0, 32);
    if (!key) return false;
    const d = read();
    if (!d.itemSets || typeof d.itemSets !== 'object' || !Object.prototype.hasOwnProperty.call(d.itemSets, key)) {
      return false;
    }
    delete d.itemSets[key];
    write(d);
    notifyItemSetListeners(key, null);
    return true;
  },
  /** Subscribe to live custom item set updates. Returns an unsubscribe function. */
  onItemSetChange(fn) {
    if (typeof fn !== 'function') return () => {};
    itemSetListeners.add(fn);
    return () => { itemSetListeners.delete(fn); };
  },

  // -------- Story Mode 2.0 (2026-11-25): last pick + best clear per floor --------
  /** { champ, spells: [d, f] | null, floors: { [floorId]: { clears, bestMs, smashed, champ } }, campaignComplete: boolean } */
  getStory2() {
    const s = read().story2;
    const o = (s && typeof s === 'object') ? s : {};
    const floors = (o.floors && typeof o.floors === 'object') ? o.floors : {};
    return {
      champ: typeof o.champ === 'string' ? o.champ : '',
      spells: Array.isArray(o.spells) && o.spells.length === 2 ? o.spells.slice(0, 2) : null,
      floors,
      campaignComplete: !!(o.campaignComplete || (floors.f5 && (floors.f5.clears | 0) > 0)),
    };
  },
  /** Remember the champion (and summoner spells) picked for Story Mode. */
  setStory2Pick(champ, spells = null) {
    const d = read();
    const s = (d.story2 && typeof d.story2 === 'object') ? d.story2 : {};
    s.champ = String(champ || '').slice(0, 32);
    if (Array.isArray(spells) && spells.length === 2) s.spells = spells.map((x) => String(x).slice(0, 16));
    d.story2 = s;
    write(d);
  },
  /** A floor was cleared: count it and keep the best time. Returns the floor record plus `best` and `campaignComplete`. */
  recordStory2Clear(floorId, { ms = 0, smashed = 0, champ = '' } = {}) {
    const d = read();
    const s = (d.story2 && typeof d.story2 === 'object') ? d.story2 : {};
    const floors = (s.floors && typeof s.floors === 'object') ? s.floors : {};
    const id = String(floorId || '').slice(0, 16);
    const f = { clears: 0, bestMs: 0, smashed: 0, champ: '', ...(floors[id] || {}) };
    const t = Math.round(Number(ms) || 0);
    const best = t > 0 && (!f.bestMs || t < f.bestMs);
    f.clears = (f.clears | 0) + 1;
    if (best) { f.bestMs = t; f.champ = String(champ || '').slice(0, 32); }
    f.smashed = Math.max(f.smashed | 0, smashed | 0);
    floors[id] = f;
    s.floors = floors;
    if (id === 'f5') s.campaignComplete = true;
    d.story2 = s;
    write(d);
    return { ...f, best, campaignComplete: !!(s.campaignComplete || (floors.f5 && (floors.f5.clears | 0) > 0)) };
  },

  // -------- Daily missions (progress resets each local day) --------
  getDaily(day) {
    const daily = read().daily;
    return (daily && daily.day === day) ? daily : { day, progress: {}, done: {} };
  },
  /**
   * Feed a metric into today's missions. `missions` = missionsForDay(day).
   * Counters add `value`; `max` missions keep the best value. Returns the
   * missions that became complete with this update (for the in-game toast).
   * Finishing all of today's missions extends the streak and raises career.bestStreak.
   */
  trackDaily(day, missions, metric, value) {
    // Cheap exit: nothing today tracks this metric.
    if (!missions.some((m) => m.metric === metric)) return [];
    const d = read();
    const daily = (d.daily && d.daily.day === day) ? d.daily : { day, progress: {}, done: {} };
    const completed = [];
    let changed = !(d.daily && d.daily.day === day);
    for (const m of missions) {
      if (m.metric !== metric || daily.done[m.id]) continue;
      const cur = daily.progress[m.id] || 0;
      const next = m.max ? Math.max(cur, value) : cur + value;
      if (next === cur) continue;
      daily.progress[m.id] = next;
      changed = true;
      if (next >= m.goal) { daily.done[m.id] = true; completed.push(m); }
    }
    if (!changed) return completed;
    // All of today's missions done → extend the streak (once per day).
    if (missions.length && missions.every((m) => daily.done[m.id]) && d.streakDay !== day) {
      // "Yesterday" relative to the mission DAY (not the wall clock) — a session
      // that runs past midnight still extends the streak correctly.
      d.streak = (d.streakDay === prevDayKey(day)) ? (d.streak || 0) + 1 : 1;
      d.streakDay = day;
      d.career = { ...CAREER_DEFAULTS, ...(d.career ?? {}) };
      d.career.bestStreak = Math.max(d.career.bestStreak || 0, d.streak);
    }
    d.daily = daily;
    write(d);
    return completed;
  },
  /** Raw stored streak: { streak, day } (day = last full mission day). See getLiveStreak. */
  getStreak() { const d = read(); return { streak: d.streak || 0, day: d.streakDay || '' }; },
  /** Streak that still counts (all missions finished today or yesterday), else 0. `today` = dayKey(). */
  getLiveStreak(today) {
    const d = read();
    const live = d.streak > 0 && (d.streakDay === today || d.streakDay === prevDayKey(today));
    return live ? d.streak : 0;
  },

  // -------- Reset (debug) --------
  reset() {
    memSave = null;
    memTeamFx = 'auto';
    try {
      const ls = safeLocalStorage();
      if (ls) ls.removeItem(KEY);
    } catch {}
  },
};

const CAREER_DEFAULTS = {
  bugs: 0, kos: 0, deaths: 0, pickups: 0, bosses: 0, goldens: 0,
  bestCombo: 0, bestScore: 0, maxLevel: 1, sessions: 0, playMs: 0,
  // Team Mode (Office Siege): online matches → teamGames / teamWins (the W/L record);
  // offline practice → teamPractice only.
  teamGames: 0, teamWins: 0, teamPractice: 0, teamTakedowns: 0,
  bestStreak: 0,                       // best daily-mission streak
  huntBestWave: 0,                     // highest Bug Hunt Endless wave cleared
  campaignLevels: 0, campaignStars: 0, // derived from levelStars on read (writes are ignored)
};

export const getTrophies = () => SaveManager.getTrophies();

export const getMatchHistory = () => SaveManager.getMatchHistory();
export const getAllChampMastery = () => SaveManager.getAllChampMastery();
export const getChampMastery = (champId) => SaveManager.getChampMastery(champId);
export const getChampMasteryLevel = (champId) => SaveManager.getChampMasteryLevel(champId);
export const recordMatch = (matchRecord) => SaveManager.recordMatch(matchRecord);
export const recordMatchProgression = (matchRecord) => SaveManager.recordMatchProgression(matchRecord);
export const getPreferredRole = () => SaveManager.getPreferredRole();
export const setPreferredRole = (role) => SaveManager.setPreferredRole(role);
export const getItemSet = (champId) => SaveManager.getItemSet(champId);
export const setItemSet = (champId, ids) => SaveManager.setItemSet(champId, ids);
export const resetItemSet = (champId) => SaveManager.resetItemSet(champId);
export const getAllItemSets = () => SaveManager.getAllItemSets();
export const onItemSetChange = (fn) => SaveManager.onItemSetChange(fn);
