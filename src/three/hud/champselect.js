// src/three/hud/champselect.js — 3D Draft Champion Select (Ban Phase, Role Selector, Pick & 5v5 Matchup Loading Screen).
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
//
// createChampSelect({ myId, snap, onPick, onLock, onBan, onLockBan, onRole, onSpells, onLeave, spells }) -> { update(), destroy() }
//   snap() -> {
//     phase:'ban'|'select'|'loading', draftMode?:'blind'|'draft',
//     selectEndsAt, loadingEndsAt, now,
//     draft?: { banEndsAt, banSeats:{blue,red}, banned:[], roles:{} }, draftJson?: string,
//     rows:[{id,team,champ,locked,name,isBot,spellD,spellF,hat?,role?}]
//   }
//   onPick(champId) / onLock() / onBan(champId) / onLockBan() / onRole(role) / onSpells(d, f) / onLeave() — caller owns the transport.
//
// Draft rules:
// - Ban phase (draft mode): simultaneous 3v3 bans with hidden opponent hovers until locked; teammate locked bans block duplicates.
// - Pick phase: teammates' hovers & locks are visible and block duplicate picks; banned champions are disabled; in draft mode, enemy locked champions are also disabled (no mirror picks).
// - Enemies remain hidden ("Picking..." / "Hovering...") until locked in.
// - Picks/bans are rate-throttled above PICK_RATE_MS with optimistic local selection and server-echoed auto-lock.
// - Persistent DOM scaffold: mounted once and patched in-place so scrollTop, search focus, and spell popover never reset.

import { CHAMPIONS, CHAMPION_IDS, ROLE_ORDER, isChampionId } from '../../../shared/moba/champions.js';
import { SPELLS, SPELL_IDS, DEFAULT_SPELLS, ROLE_SPELLS, validSpellPair, isSpellId } from '../../../shared/moba/spells.js';
import { TEAM_INFO, TEAM_SIZE, SELECT_MS, LOADING_MS, PICK_RATE_MS, BAN_MS, BAN_SLOTS_PER_TEAM } from '../../../shared/moba/rules.js';
import { ROLES, normalizeDraftMode, parseDraftJson, normalizeRole, roleTagToLane } from '../../../shared/moba/progression.js';
import { SaveManager } from '../../core/SaveManager.js';
import { tText } from '../../core/I18n.js';
import { AudioManager } from '../../core/AudioManager.js';
import * as SelectIcons from './select-icons.js';
import { skillIconHtml } from './skill-icons.js';
import { hudIconHtml } from './shop.js';
import { createChampStage3D } from './champ-stage3d.js';

const { UI_ICONS, champCrestSvg, spellIconHtml, laneIconHtml } = SelectIcons;

const SEND_GAP_MS = PICK_RATE_MS + 30;
const OPTIMISTIC_MS = 900;
const SPELL_EDIT_HOLD_MS = 800;
const SPELL_STORAGE_KEY = 'bugsmash.team.spells';
const SKILL_SLOTS = ['q', 'w', 'e', 'r'];
const LANE_FILTERS = ['all', ...ROLE_ORDER];

const ORDER = [...CHAMPION_IDS].sort(
  (a, b) => (ROLE_ORDER.indexOf(CHAMPIONS[a].lane) - ROLE_ORDER.indexOf(CHAMPIONS[b].lane))
    || (CHAMPION_IDS.indexOf(a) - CHAMPION_IDS.indexOf(b))
);

const LANE_COLORS = {
  top: '#f59e0b',
  jungle: '#22c55e',
  mid: '#a855f7',
  bot: '#38bdf8',
  support: '#f472b6',
};

const ROLE_COLORS = {
  top: '#f59e0b',
  jg: '#22c55e',
  mid: '#a855f7',
  bot: '#38bdf8',
  sup: '#f472b6',
};

const FRONTLINE_ROLES = new Set(['Tank', 'Vanguard', 'Warden', 'Juggernaut', 'Fighter']);
const CHAMP_COMP_META = Object.fromEntries(
  CHAMPION_IDS.map((id) => {
    const c = CHAMPIONS[id];
    let adScale = 0;
    let apScale = 0;
    for (const sk of Object.values(c.skills || {})) {
      if (sk?.dmg?.ad) adScale += Number(sk.dmg.ad) || 0;
      if (sk?.dmg?.ap) apScale += Number(sk.dmg.ap) || 0;
      if (sk?.stances) {
        for (const stSk of Object.values(sk.stances)) {
          if (stSk?.dmg?.ad) adScale += Number(stSk.dmg.ad) || 0;
          if (stSk?.dmg?.ap) apScale += Number(stSk.dmg.ap) || 0;
        }
      }
    }
    const dmgKind = apScale > adScale
      ? 'magic'
      : (adScale > 0 ? 'physical' : ((c.role === 'Support' || c.role === 'Enchanter' || c.role === 'Mage') ? 'magic' : 'physical'));
    const isFrontline = FRONTLINE_ROLES.has(c.role) || (!c.ranged && (c.base?.hp || 0) >= 600);
    return [id, { ranged: !!c.ranged, dmgKind, isFrontline, lane: normalizeRole(c.lane) || '' }];
  }),
);

const BAN_SLASH_FALLBACK = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="7.2" stroke="currentColor" stroke-width="1.9"/><line x1="4.8" y1="4.8" x2="15.2" y2="15.2" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>';

function roleIconHtml(role, size = 14) {
  if (typeof SelectIcons.roleIconHtml === 'function') return SelectIcons.roleIconHtml(role, size);
  const lane = roleTagToLane(role) || role || 'mid';
  return laneIconHtml(lane, size);
}

function banSlashSvg(size = 16) {
  return resizeSvg(SelectIcons.UI_ICONS?.banSlash || BAN_SLASH_FALLBACK, size);
}

function readDraftState(s) {
  if (!s) return { banEndsAt: 0, banSeats: { blue: [], red: [] }, banned: [], roles: {} };
  if (s.draft && typeof s.draft === 'object') {
    const roles = {};
    const rawRoles = s.draft.roles && typeof s.draft.roles === 'object' ? s.draft.roles : (s.roles || {});
    for (const [k, v] of Object.entries(rawRoles)) {
      const tag = normalizeRole(v);
      if (k && tag) roles[k] = tag;
    }
    return {
      banEndsAt: Number(s.draft.banEndsAt ?? s.banEndsAt) || 0,
      banSeats: {
        blue: Array.isArray(s.draft.banSeats?.blue) ? s.draft.banSeats.blue : [],
        red: Array.isArray(s.draft.banSeats?.red) ? s.draft.banSeats.red : [],
      },
      banned: Array.isArray(s.draft.banned) ? s.draft.banned.filter(Boolean) : (Array.isArray(s.banned) ? s.banned.filter(Boolean) : []),
      roles,
    };
  }
  if (typeof s.draftJson === 'string' && s.draftJson) return parseDraftJson(s.draftJson);
  const roles = {};
  if (s.roles && typeof s.roles === 'object') {
    for (const [k, v] of Object.entries(s.roles)) {
      const tag = normalizeRole(v);
      if (k && tag) roles[k] = tag;
    }
  }
  return {
    banEndsAt: Number(s.banEndsAt) || 0,
    banSeats: {
      blue: Array.isArray(s.banSeats?.blue) ? s.banSeats.blue : [],
      red: Array.isArray(s.banSeats?.red) ? s.banSeats.red : [],
    },
    banned: Array.isArray(s.banned) ? s.banned.filter(Boolean) : [],
    roles,
  };
}

const LOADING_TIPS = [
  'Tip: Never deploy on Friday without Alt+Tab ready to cross walls.',
  'Tip: kill -9 secures river epics and heals you when terminating neutral bugs.',
  'Tip: Spend gold in the Office Supply Store while waiting for respawn.',
  'Tip: Recall (B) to the break room before a major deadline fight.',
  'Tip: Watch the minimap for Golden Bug and THE DEADLINE spawn timers.',
  'Tip: Hold Space in-match to focus the nearest enemy champion or tower.',
  'Tip: Escalate cuts enemy healing by 50% — ideal against sustain supports.',
];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

function hexCss(num, fallback = '#0ac8b9') {
  if (!Number.isFinite(num)) return fallback;
  return '#' + ((num >>> 0) & 0xffffff).toString(16).padStart(6, '0');
}

function resizeSvg(svg, size) {
  const s = Math.max(10, Math.round(Number(size) || 16));
  return svg
    .replace(/width="[^"]*"/, `width="${s}"`)
    .replace(/height="[^"]*"/, `height="${s}"`);
}

function fmtCountdown(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const r = sec % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function normPct(val, lo, hi) {
  if (!Number.isFinite(val)) return 20;
  const t = (val - lo) / Math.max(1, hi - lo);
  return Math.round(Math.max(14, Math.min(100, t * 100)));
}

function mysteryCrestSvg(size = 40, accent = '#3b5263') {
  const s = Math.max(20, Math.round(Number(size) || 40));
  return `<svg viewBox="0 0 64 64" width="${s}" height="${s}" fill="none" aria-hidden="true" style="display:block;flex-shrink:0">`
    + `<polygon points="32,2.5 57.5,17.2 57.5,46.8 32,61.5 6.5,46.8 6.5,17.2" fill="#060c14" stroke="#223442" stroke-width="2.2"/>`
    + `<polygon points="32,5.6 54.8,18.8 54.8,45.2 32,58.4 9.2,45.2 9.2,18.8" fill="#0b141d" stroke="${accent}" stroke-width="1.5" stroke-dasharray="4 3"/>`
    + `<path d="M26.8 26.2C26.8 23.1 29.1 21 32.1 21C35.2 21 37.4 23 37.4 25.8C37.4 28.2 35.9 29.4 33.9 30.8C32.5 31.8 32 32.7 32 34.8" stroke="#7d95a8" stroke-width="2.6" stroke-linecap="round"/>`
    + `<circle cx="32" cy="40.8" r="1.9" fill="#7d95a8"/>`
    + `</svg>`;
}

function loadStoredSpells() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SPELL_STORAGE_KEY) || 'null');
    if (Array.isArray(parsed) && validSpellPair(parsed[0], parsed[1])) return [parsed[0], parsed[1]];
  } catch (_) { /* ignore storage errors */ }
  return null;
}

function saveStoredSpells(pair) {
  try {
    localStorage.setItem(SPELL_STORAGE_KEY, JSON.stringify(pair));
  } catch (_) { /* ignore storage errors */ }
}

function setText(el, val) {
  if (el && el._t !== val) {
    el._t = val;
    el.textContent = val;
  }
}

function setHtml(el, val) {
  if (el && el._h !== val) {
    el._h = val;
    el.innerHTML = val;
  }
}

function setHidden(el, hide) {
  if (el && el.hidden !== !!hide) el.hidden = !!hide;
}

const CSS = `
.bscs{
  position:fixed;inset:0;z-index:9500;overflow:hidden;
  background:#060b12;color:#e9f1f5;
  font:13px/1.35 "Segoe UI",system-ui,-apple-system,sans-serif;
  user-select:none;-webkit-user-select:none;
  padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);
}
.bscs *,.bscs *::before,.bscs *::after{box-sizing:border-box}
.bscs [hidden]{display:none !important}
.bscs button,.bscs input{font:inherit;color:inherit}

/* Full-bleed 3D turntable stage + atmospheric framing vignette */
.bscs-stage{position:absolute;inset:0;z-index:0}
.bscs-vignette{
  position:absolute;inset:0;z-index:0;pointer-events:none;
  background:
    radial-gradient(ellipse 56% 52% at 50% 42%, rgba(6,11,18,0) 0%, rgba(6,11,18,0.28) 65%, rgba(4,8,14,0.82) 100%),
    linear-gradient(180deg, rgba(5,10,16,0.72) 0%, rgba(5,10,16,0) 16%, rgba(5,10,16,0) 68%, rgba(5,10,16,0.86) 100%);
}

/* Main non-blocking UI shell */
.bscs-ui{
  position:relative;z-index:1;width:100%;height:100%;
  display:flex;flex-direction:column;pointer-events:none;
}

/* Top Command Header */
.bscs-top{
  position:relative;height:58px;flex:0 0 58px;pointer-events:auto;
  display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;
  padding:0 16px;
  background:rgba(7,13,21,0.88);
  border-bottom:1px solid rgba(72,114,132,0.34);
  backdrop-filter:blur(10px);
  z-index:10;
}
.bscs-top-l{display:flex;align-items:center;gap:10px;min-width:0}
.bscs-phase-pill{
  display:inline-flex;align-items:center;gap:7px;flex-shrink:0;
  padding:5px 10px;border-radius:3px;
  background:rgba(10,200,185,0.12);border:1px solid rgba(10,200,185,0.42);
  color:#9ef6ee;font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;
}
.bscs-phase-pill .dot{
  width:7px;height:7px;border-radius:50%;background:#0ac8b9;
  box-shadow:0 0 8px #0ac8b9;animation:bscsPulse 1.6s ease-in-out infinite;
}
.bscs-phase-pill.is-ban{
  background:rgba(255,68,92,0.18);border-color:rgba(255,94,94,0.62);color:#ffb8c1;
}
.bscs-phase-pill.is-ban .dot{background:#ff4d64;box-shadow:0 0 9px #ff4d64}
.bscs-phase-pill.is-locked{
  background:rgba(126,217,87,0.14);border-color:rgba(126,217,87,0.5);color:#bdf5a0;
}
.bscs-phase-pill.is-locked .dot{background:#7ed957;box-shadow:0 0 8px #7ed957;animation:none}
.bscs-phase-pill.is-loading{
  background:rgba(240,213,138,0.14);border-color:rgba(240,213,138,0.48);color:#f7e4ac;
}
.bscs-phase-pill.is-loading .dot{background:#f0d58a;box-shadow:0 0 8px #f0d58a}
.bscs-phase-pill.is-spectator{
  background:rgba(10,200,185,0.16);border-color:rgba(94,242,230,0.56);color:#c4fff9;
}
.bscs.is-ban-phase .bscs-vignette{
  background:
    radial-gradient(ellipse 56% 52% at 50% 42%, rgba(28,6,12,0) 0%, rgba(28,6,12,0.34) 65%, rgba(16,4,8,0.86) 100%),
    linear-gradient(180deg, rgba(24,6,12,0.78) 0%, rgba(6,11,18,0) 18%, rgba(6,11,18,0) 68%, rgba(16,5,10,0.88) 100%);
}
.bscs.is-ban-phase .bscs-dock{
  border-color:rgba(255,94,94,0.48);
  box-shadow:0 -8px 28px rgba(48,6,14,0.55);
}

/* Ban Strip (Draft Mode: Ban Phase + Select Phase Banned Bar) */
.bscs-ban-bar{
  flex:0 0 auto;pointer-events:auto;z-index:9;
  display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;
  padding:5px 16px;
  background:linear-gradient(90deg,rgba(12,24,38,0.92) 0%,rgba(28,10,18,0.94) 50%,rgba(36,12,18,0.92) 100%);
  border-bottom:1px solid rgba(255,94,94,0.34);
  backdrop-filter:blur(8px);
}
.bscs-ban-side{display:flex;align-items:center;gap:6px;min-width:0}
.bscs-ban-side.right{justify-content:flex-end}
.bscs-ban-side-lbl{
  font-size:10px;font-weight:800;letter-spacing:0.09em;text-transform:uppercase;
  color:#8ea9bc;white-space:nowrap;
}
.bscs-ban-tray{display:flex;align-items:center;gap:5px}
.bscs-ban-slot{
  position:relative;width:34px;height:34px;border-radius:4px;
  display:flex;align-items:center;justify-content:center;flex-shrink:0;
  background:rgba(7,13,22,0.9);border:1px solid rgba(94,126,144,0.34);
  transition:border-color 0.16s,box-shadow 0.16s;
}
.bscs-ban-slot.is-me{
  border-color:#f0d58a;box-shadow:0 0 0 1px rgba(240,213,138,0.42),0 0 10px rgba(240,213,138,0.22);
}
.bscs-ban-slot.is-hover{
  border-color:#ff7b7b;box-shadow:0 0 10px rgba(255,94,94,0.36);
}
.bscs-ban-slot.is-locked{
  border-color:rgba(255,78,96,0.72);background:rgba(36,10,16,0.94);
}
.bscs-ban-slot.is-locked .bscs-ban-crest{opacity:0.5;filter:saturate(0.35)}
.bscs-ban-slot.is-empty{opacity:0.55;border-style:dashed}
.bscs-ban-crest{line-height:0;display:flex;align-items:center;justify-content:center}
.bscs-ban-slash{
  position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  color:#ff4d64;pointer-events:none;
  filter:drop-shadow(0 0 4px rgba(0,0,0,0.85));
}
.bscs-ban-dot{
  position:absolute;bottom:2px;right:2px;width:6px;height:6px;border-radius:50%;
  background:#ff7b7b;box-shadow:0 0 6px #ff5e5e;animation:bscsPulse 1.2s ease-in-out infinite;
}
.bscs-ban-mid{
  display:inline-flex;align-items:center;gap:7px;
  padding:4px 12px;border-radius:3px;
  background:rgba(255,68,92,0.14);border:1px solid rgba(255,94,94,0.45);
  color:#ffc2ca;font-size:11px;font-weight:900;letter-spacing:0.1em;text-transform:uppercase;
  white-space:nowrap;
}
.bscs-ban-mid.is-done{
  background:rgba(16,24,34,0.86);border-color:rgba(255,94,94,0.35);color:#ff9aa6;
}
.bscs.is-spectator .bscs-draft{
  grid-template-columns:minmax(256px,390px) minmax(136px,220px) minmax(256px,390px);
  justify-content:center;align-items:center;gap:18px;padding:18px 24px;
}
.bscs.is-spectator .bscs-col{align-self:center;width:100%}
.bscs.is-spectator .bscs-center{justify-content:center;align-items:center}
.bscs.is-spectator .bscs-stage-hud{flex:0 0 auto;min-height:0}
.bscs-spec-center{
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;
  padding:16px 14px;border-radius:6px;text-align:center;
  background:rgba(7,14,22,0.82);border:1px solid rgba(10,200,185,0.42);
  backdrop-filter:blur(8px);
}
.bscs-spec-vs{
  padding:4px 14px;border-radius:3px;
  background:linear-gradient(135deg,rgba(200,155,60,0.26),rgba(10,200,185,0.2));
  border:1px solid #d9b04e;color:#fff2c6;
  font-size:18px;font-weight:900;letter-spacing:0.14em;
}
.bscs-spec-lbl{
  font-size:10.5px;font-weight:800;letter-spacing:0.11em;text-transform:uppercase;color:#7fe7de;
}
.bscs-spec-sub{
  font-size:11px;color:#8ea9bc;
}

.bscs-ready-pill{
  display:inline-flex;align-items:center;gap:5px;flex-shrink:0;
  padding:4px 9px;border-radius:3px;
  background:rgba(15,27,39,0.8);border:1px solid rgba(90,126,144,0.32);
  color:#a8c0cf;font-size:11px;font-weight:700;font-variant-numeric:tabular-nums;
}
.bscs-ready-pill svg{color:#c89b3c}
.bscs-msg{
  min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  font-size:12px;color:#93adbd;
}
.bscs-msg.is-err{color:#ff847c;font-weight:700}

.bscs-top-c{display:flex;align-items:center;justify-content:center}
.bscs-cd{
  min-width:86px;text-align:center;
  font-size:28px;font-weight:900;letter-spacing:0.06em;
  font-variant-numeric:tabular-nums;color:#f5e6bd;
  text-shadow:0 0 14px rgba(240,213,138,0.32);
  transition:color 0.2s ease;
}
.bscs-cd.urgent{
  color:#ff5e5e;text-shadow:0 0 16px rgba(255,94,94,0.65);
  animation:bscsUrgent 0.75s ease-in-out infinite;
}

.bscs-top-r{display:flex;align-items:center;justify-content:flex-end;gap:10px}
.bscs-leave{
  display:inline-flex;align-items:center;gap:6px;
  height:36px;padding:0 13px;border-radius:3px;cursor:pointer;
  background:rgba(15,24,34,0.82);border:1px solid rgba(155,127,68,0.45);
  color:#d9c896;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;
  transition:border-color 0.15s,background 0.15s,color 0.15s;
}
.bscs-leave:hover{border-color:#f0d58a;background:rgba(36,46,56,0.92);color:#fff}

.bscs-cd-rail{
  position:absolute;left:0;right:0;bottom:-1px;height:3px;
  background:rgba(20,38,50,0.9);overflow:hidden;pointer-events:none;
}
.bscs-cd-fill{
  height:100%;width:100%;
  background:linear-gradient(90deg,#0ac8b9 0%,#f0d58a 100%);
  box-shadow:0 0 10px rgba(10,200,185,0.6);
  transition:width 0.18s linear,background 0.2s ease;
}
.bscs-cd-fill.is-ban{
  background:linear-gradient(90deg,#ff3b5c 0%,#ff9f43 100%);
  box-shadow:0 0 12px rgba(255,68,92,0.75);
}
.bscs-cd-fill.urgent{
  background:linear-gradient(90deg,#ff3b5c 0%,#ff8c42 100%);
  box-shadow:0 0 12px rgba(255,68,92,0.8);
}

/* Main 3-column Draft Workspace */
.bscs-draft{
  flex:1;min-height:0;
  display:grid;grid-template-columns:248px minmax(0,1fr) 248px;
  gap:12px;padding:10px 12px 12px;
  pointer-events:none;
}

/* Ally & Enemy Team Columns */
.bscs-col{
  display:flex;flex-direction:column;gap:8px;min-height:0;
  pointer-events:auto;
  padding:10px;border-radius:5px;
  background:rgba(7,13,21,0.78);
  border:1px solid rgba(68,108,126,0.28);
  backdrop-filter:blur(8px);
  align-self:start;max-height:100%;overflow:auto;
}
.bscs-col.ally{border-top:2px solid #39c2ff}
.bscs-col.enemy{border-top:2px solid #ff5e5e}
.bscs-col-hdr{
  display:flex;align-items:center;justify-content:space-between;gap:8px;
  padding-bottom:6px;border-bottom:1px solid rgba(76,112,130,0.24);
  font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;
}
.bscs-col-hdr .tag{color:#7c97aa;font-weight:700;letter-spacing:0.04em}
.bscs-col-list{display:flex;flex-direction:column;gap:7px}

.bscs-slot{
  display:flex;align-items:center;gap:9px;
  padding:7px 8px;border-radius:4px;min-height:56px;
  background:rgba(11,21,31,0.86);
  border:1px solid rgba(64,98,116,0.34);
  transition:border-color 0.18s,background 0.18s,box-shadow 0.18s;
}
.bscs-slot.mirrored{flex-direction:row-reverse;text-align:right}
.bscs-slot.is-me{
  border-color:#c89b3c;
  background:linear-gradient(135deg,rgba(46,42,24,0.88),rgba(11,21,31,0.92));
  box-shadow:0 0 0 1px rgba(240,213,138,0.35),inset 0 0 14px rgba(200,155,60,0.14);
}
.bscs-slot.is-locked{
  border-color:rgba(10,200,185,0.52);
  background:linear-gradient(135deg,rgba(14,38,44,0.9),rgba(9,18,26,0.92));
}
.bscs-slot.is-me.is-locked{
  border-color:#7ed957;
  box-shadow:0 0 0 1px rgba(126,217,87,0.38),inset 0 0 14px rgba(126,217,87,0.14);
}
.bscs-slot.enemy.is-locked{
  border-color:rgba(255,94,94,0.52);
  background:linear-gradient(135deg,rgba(44,18,24,0.9),rgba(13,17,25,0.92));
}
.bscs-slot-crest{flex-shrink:0;line-height:0}
.bscs-slot-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.bscs-slot-top{display:flex;align-items:center;gap:5px;min-width:0}
.bscs-slot.mirrored .bscs-slot-top{flex-direction:row-reverse}
.bscs-slot-champ{
  font-size:13px;font-weight:800;color:#eff6fa;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
}
.bscs-slot-champ.is-dim{color:#7892a4;font-weight:600}
.bscs-slot-st{display:inline-flex;align-items:center;flex-shrink:0;color:#7ed957}
.bscs-slot.enemy .bscs-slot-st{color:#ff7b7b}
.bscs-slot-st .hover-dot{
  width:7px;height:7px;border-radius:50%;background:#0ac8b9;
  box-shadow:0 0 7px #0ac8b9;animation:bscsPulse 1.3s ease-in-out infinite;
}
.bscs-slot.enemy .bscs-slot-st .hover-dot{background:#f59e0b;box-shadow:0 0 7px #f59e0b}

.bscs-slot-sub{
  display:flex;align-items:center;gap:5px;min-width:0;
  font-size:11px;color:#839eb0;
}
.bscs-slot.mirrored .bscs-slot-sub{flex-direction:row-reverse}
.bscs-slot-player{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bscs-bot-tag{
  display:inline-flex;align-items:center;gap:2px;flex-shrink:0;
  padding:1px 4px;border-radius:2px;
  background:rgba(76,112,130,0.22);border:1px solid rgba(94,132,150,0.3);
  color:#9bb5c7;font-size:9px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;
}
.bscs-you-tag{
  flex-shrink:0;padding:1px 4px;border-radius:2px;
  background:rgba(200,155,60,0.22);border:1px solid rgba(240,213,138,0.45);
  color:#f7e4ac;font-size:9px;font-weight:800;letter-spacing:0.06em;
}
.bscs-role-badge{
  display:inline-flex;align-items:center;gap:3px;flex-shrink:0;
  padding:1px 5px;border-radius:2px;
  background:rgba(8,18,28,0.88);border:1px solid var(--rc,#0ac8b9);
  color:var(--rc,#0ac8b9);font-size:9px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;
}
.bscs-role-badge svg{display:block;flex-shrink:0}
.bscs-slot-spells{
  display:flex;flex-direction:column;gap:3px;flex-shrink:0;
}
.bscs-mini-sp{
  width:20px;height:20px;border-radius:3px;
  display:flex;align-items:center;justify-content:center;
  background:#071018;border:1px solid rgba(86,120,138,0.42);
}
.bscs-mini-sp.empty{opacity:0.28}

/* Center Stage Column */
.bscs-center{
  display:flex;flex-direction:column;min-height:0;min-width:0;
  pointer-events:none;gap:8px;
}

/* Open 3D Viewport Window */
.bscs-stage-hud{
  flex:1;min-height:110px;position:relative;
  display:flex;flex-direction:column;justify-content:space-between;
  pointer-events:none;
}
.bscs-stage-top{
  display:flex;align-items:flex-start;justify-content:space-between;gap:10px;
  pointer-events:none;
}

/* Hero Identity Overlay (top-left of open stage, non-blocking) */
.bscs-hero{
  max-width:300px;padding:10px 12px;border-radius:5px;
  background:linear-gradient(135deg,rgba(7,14,22,0.82),rgba(7,14,22,0.48));
  border:1px solid rgba(86,126,144,0.32);
  backdrop-filter:blur(6px);
  pointer-events:none;
}
.bscs-hero-head{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.bscs-hero-name{
  font-size:22px;font-weight:900;letter-spacing:0.06em;text-transform:uppercase;
  color:#f4f9fc;line-height:1.05;
}
.bscs-hero-title{font-size:12px;font-weight:600;color:#f0d58a}
.bscs-hero-meta{
  display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px;
}
.bscs-role-pill{
  display:inline-flex;align-items:center;gap:5px;
  padding:2px 7px;border-radius:2px;
  background:rgba(10,200,185,0.14);border:1px solid rgba(10,200,185,0.36);
  color:#a8f7f0;font-size:10px;font-weight:800;letter-spacing:0.07em;text-transform:uppercase;
}
.bscs-type-pill{
  padding:2px 6px;border-radius:2px;
  background:rgba(255,255,255,0.06);border:1px solid rgba(130,162,180,0.28);
  color:#b6cad8;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;
}
.bscs-diff{
  display:inline-flex;align-items:center;gap:3px;
  font-size:10px;font-weight:700;color:#8aa6b8;letter-spacing:0.05em;text-transform:uppercase;
}
.bscs-diff i{
  display:inline-block;width:9px;height:4px;border-radius:1px;
  background:rgba(120,152,172,0.28);
}
.bscs-diff i.on{background:#f0d58a;box-shadow:0 0 6px rgba(240,213,138,0.5)}

.bscs-stats{
  display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 10px;
  margin-top:8px;
}
.bscs-stat{display:flex;align-items:center;gap:5px;font-size:10px}
.bscs-stat-ic{color:#7da4ba;display:inline-flex;flex-shrink:0}
.bscs-stat-lb{width:26px;color:#8faac0;font-weight:700;letter-spacing:0.04em}
.bscs-stat-bar{
  flex:1;height:4px;border-radius:2px;background:rgba(24,44,58,0.92);overflow:hidden;
}
.bscs-stat-bar i{
  display:block;height:100%;width:50%;border-radius:2px;
  background:linear-gradient(90deg,#0ac8b9,#56e8dc);
  transition:width 0.24s ease;
}
.bscs-stat-val{
  min-width:26px;text-align:right;font-variant-numeric:tabular-nums;
  font-weight:700;color:#dbeaf2;
}
.bscs-hero-blurb{
  margin:7px 0 0;font-size:11px;color:#99b3c4;line-height:1.32;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;
}

.bscs-stage-hint{
  display:inline-flex;align-items:center;gap:5px;
  padding:5px 9px;border-radius:3px;
  background:rgba(7,14,22,0.62);border:1px solid rgba(76,112,130,0.24);
  color:#86a4b8;font-size:11px;font-weight:600;
  pointer-events:none;
}

/* Floating Q/W/E/R Interactive Skill Inspector */
.bscs-skills{
  pointer-events:auto;
  display:flex;align-items:center;gap:10px;
  padding:7px 10px;border-radius:5px;
  background:rgba(7,14,22,0.84);
  border:1px solid rgba(82,122,140,0.34);
  backdrop-filter:blur(8px);
  max-width:740px;width:100%;margin:0 auto;
}
.bscs-sk-keys{display:flex;gap:6px;flex-shrink:0}
.bscs-sk-btn{
  position:relative;width:42px;height:42px;padding:0;overflow:hidden;
  border-radius:4px;cursor:pointer;
  display:flex;align-items:center;justify-content:center;
  background:#0a1722;border:1px solid rgba(82,122,140,0.48);
  color:#9ab6c8;font-size:12px;font-weight:900;letter-spacing:0.04em;
  transition:border-color 0.14s,background 0.14s,color 0.14s,transform 0.1s,box-shadow 0.14s;
}
.bscs-sk-btn .bsi-skill{display:inline-flex;align-items:center;justify-content:center;line-height:0}
.bscs-sk-btn .bsi-skill svg{display:block;border-radius:3px}
.bscs-sk-kbd{
  position:absolute;right:1px;bottom:1px;z-index:2;
  min-width:14px;height:14px;padding:0 3px;border-radius:2px;
  display:inline-flex;align-items:center;justify-content:center;
  background:rgba(6,11,18,0.9);border:1px solid rgba(200,155,60,0.65);
  color:#f5e4b3;font-size:9px;font-weight:900;line-height:1;
  pointer-events:none;
}
.bscs-sk-btn:hover{border-color:#0ac8b9;color:#e6fffd}
.bscs-sk-btn.on{
  border-color:#f0d58a;color:#fff6d6;
  background:linear-gradient(145deg,rgba(78,64,28,0.88),rgba(18,28,36,0.94));
  box-shadow:0 0 11px rgba(240,213,138,0.34);
}
.bscs-sk-btn.on .bscs-sk-kbd{
  background:#f0d58a;border-color:#fff2c6;color:#071018;
}
.bscs-sk-btn:active{transform:scale(0.95)}
.bscs-sk-info{flex:1;min-width:0}
.bscs-sk-hdr{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.bscs-sk-name{font-size:13px;font-weight:800;color:#f2f8fb}
.bscs-sk-meta{
  display:inline-flex;align-items:center;gap:6px;margin-left:auto;
  font-size:11px;font-weight:700;font-variant-numeric:tabular-nums;
}
.bscs-sk-cd{color:#7ee6dc}
.bscs-sk-mp{color:#6cb6ff}
.bscs-sk-desc{
  margin:2px 0 0;font-size:11.5px;color:#a5becf;line-height:1.3;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;
}

/* Center Bottom Dock: Filters + Roster Grid + Action Shelf */
.bscs-dock{
  pointer-events:auto;position:relative;flex-shrink:0;
  display:flex;flex-direction:column;gap:8px;
  padding:9px 10px 10px;border-radius:6px;
  background:rgba(7,13,21,0.88);
  border:1px solid rgba(82,122,140,0.36);
  backdrop-filter:blur(10px);
  box-shadow:0 -8px 28px rgba(0,0,0,0.45);
}

.bscs-filters{
  display:flex;align-items:center;gap:6px;flex-wrap:wrap;
}
.bscs-lanes{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.bscs-lane-btn{
  display:inline-flex;align-items:center;gap:5px;
  height:32px;padding:0 9px;border-radius:3px;cursor:pointer;
  background:#091520;border:1px solid rgba(68,104,122,0.38);
  color:#8ca7b8;font-size:11px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;
  transition:border-color 0.14s,background 0.14s,color 0.14s;
}
.bscs-lane-btn:hover{border-color:#0ac8b9;color:#dcfffb}
.bscs-lane-btn.on{
  border-color:#c89b3c;background:rgba(68,58,26,0.68);color:#fff2c6;
}

.bscs-search-wrap{
  position:relative;display:flex;align-items:center;
  flex:1;min-width:130px;max-width:220px;margin-left:auto;
}
.bscs-search-ic{
  position:absolute;left:9px;color:#6f8ea3;pointer-events:none;
  display:inline-flex;align-items:center;
}
.bscs-search{
  width:100%;height:32px;padding:0 28px 0 30px;border-radius:3px;
  background:#08121c;border:1px solid rgba(74,110,128,0.42);
  color:#eef6fa;font-size:12px;outline:none;
  transition:border-color 0.15s,box-shadow 0.15s;
}
.bscs-search::placeholder{color:#5e7c90}
.bscs-search:focus{border-color:#0ac8b9;box-shadow:0 0 0 1px rgba(10,200,185,0.35)}
.bscs-search-clr{
  position:absolute;right:4px;width:24px;height:24px;border:0;border-radius:2px;
  background:transparent;color:#8ba7ba;cursor:pointer;
  display:inline-flex;align-items:center;justify-content:center;
}
.bscs-search-clr:hover{color:#fff;background:rgba(255,255,255,0.08)}

.bscs-rand{
  display:inline-flex;align-items:center;gap:5px;flex-shrink:0;
  height:32px;padding:0 10px;border-radius:3px;cursor:pointer;
  background:rgba(16,38,48,0.86);border:1px solid rgba(10,200,185,0.42);
  color:#9ef6ee;font-size:11px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;
  transition:border-color 0.14s,background 0.14s,color 0.14s;
}
.bscs-rand:hover:not(:disabled){border-color:#5ef8ea;background:rgba(20,56,66,0.92);color:#fff}
.bscs-rand:disabled{opacity:0.4;cursor:not-allowed}

/* 36-Champion Scrollable Grid */
.bscs-grid-wrap{position:relative}
.bscs-grid{
  max-height:clamp(138px,23vh,215px);overflow-y:auto;overflow-x:hidden;
  display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));
  gap:6px;padding:2px 4px 2px 2px;
  scrollbar-width:thin;scrollbar-color:rgba(10,200,185,0.45) rgba(7,14,22,0.6);
}
.bscs-grid::-webkit-scrollbar{width:6px}
.bscs-grid::-webkit-scrollbar-track{background:rgba(7,14,22,0.5);border-radius:3px}
.bscs-grid::-webkit-scrollbar-thumb{background:rgba(10,200,185,0.42);border-radius:3px}

.bscs-card{
  position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;
  padding:6px 4px 5px;border-radius:4px;cursor:pointer;
  background:linear-gradient(155deg,rgba(15,31,43,0.92),rgba(8,16,24,0.95));
  border:1px solid rgba(64,100,118,0.38);
  text-align:center;
  transition:border-color 0.12s,transform 0.1s,background 0.14s,opacity 0.14s;
}
.bscs-card:hover:not(.taken):not(.off):not(.banned):not(.enemy-locked){
  border-color:#0ac8b9;background:linear-gradient(155deg,rgba(20,46,58,0.96),rgba(10,22,32,0.96));
  transform:translateY(-1px);
}
.bscs-card-lane{
  position:absolute;top:5px;right:5px;width:6px;height:6px;border-radius:50%;
  background:var(--lc,#0ac8b9);opacity:0.85;
}
.bscs-card-name{
  width:100%;font-size:11px;font-weight:700;color:#dce9f2;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
}
.bscs-card.mine{
  border-color:#f0d58a;
  background:linear-gradient(155deg,rgba(66,58,28,0.92),rgba(15,24,26,0.96));
  box-shadow:inset 0 0 0 1px rgba(240,213,138,0.55),0 0 12px rgba(240,213,138,0.22);
}
.bscs-card.ban-hover{
  border-color:#ff5e5e;
  background:linear-gradient(155deg,rgba(78,22,32,0.94),rgba(18,12,18,0.96));
  box-shadow:inset 0 0 0 1px rgba(255,94,94,0.6),0 0 12px rgba(255,68,92,0.32);
}
.bscs-card.ban-locked{
  border-color:#ff3b5c;
  background:linear-gradient(155deg,rgba(92,16,28,0.95),rgba(20,8,14,0.98));
  box-shadow:inset 0 0 0 1px rgba(255,78,96,0.7),0 0 14px rgba(255,68,92,0.35);
}
.bscs-card.locked{
  border-color:#7ed957;
  background:linear-gradient(155deg,rgba(26,64,36,0.92),rgba(10,24,16,0.96));
  box-shadow:inset 0 0 0 1px rgba(126,217,87,0.55),0 0 12px rgba(126,217,87,0.25);
}
.bscs-card.taken,.bscs-card.off,.bscs-card.enemy-locked{
  opacity:0.36;cursor:not-allowed;filter:saturate(0.45);
}
.bscs-card.banned{
  opacity:0.34;cursor:not-allowed;filter:grayscale(0.85);
  border-color:rgba(255,68,92,0.72);
}
.bscs-card-mark,.bscs-card-ban-mark{
  position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:2px;
  border-radius:4px;pointer-events:none;
}
.bscs-card.taken .bscs-card-mark,.bscs-card.enemy-locked .bscs-card-mark{
  display:flex;
  background:repeating-linear-gradient(-45deg,rgba(8,14,22,0.58) 0 6px,rgba(255,94,94,0.16) 6px 12px);
  color:#ff847c;
}
.bscs-card.banned .bscs-card-mark{display:none}
.bscs-card.banned .bscs-card-ban-mark{
  display:flex;
  background:repeating-linear-gradient(-45deg,rgba(32,6,12,0.78) 0 6px,rgba(255,48,72,0.28) 6px 12px);
  color:#ff5268;
}
.bscs-card-ban-tag{
  padding:1px 4px;border-radius:2px;
  background:rgba(130,14,28,0.92);border:1px solid rgba(255,112,126,0.75);
  color:#ffe3e6;font-size:8.5px;font-weight:900;letter-spacing:0.08em;text-transform:uppercase;
}
.bscs-card-enemy-tag{
  display:none;padding:1px 4px;border-radius:2px;
  background:rgba(76,22,28,0.92);border:1px solid rgba(255,120,120,0.65);
  color:#ffd2d2;font-size:8px;font-weight:900;letter-spacing:0.07em;text-transform:uppercase;
}
.bscs-card.enemy-locked .bscs-card-enemy-tag{display:inline-block}
.bscs-card-chk{
  position:absolute;top:4px;left:4px;display:none;
  width:16px;height:16px;border-radius:2px;
  align-items:center;justify-content:center;
  background:#225c2d;border:1px solid #7ed957;color:#d6ffca;
}
.bscs-card.locked .bscs-card-chk{display:flex}

/* Compact Role Preference Bar */
.bscs-role-bar{
  display:flex;align-items:center;gap:6px;flex-wrap:wrap;
  padding-top:6px;border-top:1px solid rgba(74,112,130,0.2);
}
.bscs-role-lbl{
  font-size:10px;font-weight:800;letter-spacing:0.09em;text-transform:uppercase;
  color:#7e9cb0;margin-right:2px;
}
.bscs-role-pills{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.bscs-role-btn{
  display:inline-flex;align-items:center;gap:4px;
  height:26px;padding:0 8px;border-radius:3px;cursor:pointer;
  background:#091520;border:1px solid rgba(72,108,126,0.42);
  color:#90acc0;font-size:10.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;
  transition:border-color 0.14s,background 0.14s,color 0.14s;
}
.bscs-role-btn:hover{border-color:var(--rc,#0ac8b9);color:#eef8fc}
.bscs-role-btn.on{
  border-color:var(--rc,#0ac8b9);color:#ffffff;
  background:linear-gradient(155deg,rgba(22,42,56,0.95),rgba(9,17,26,0.98));
  box-shadow:inset 0 0 0 1px var(--rc,#0ac8b9),0 0 8px rgba(10,200,185,0.2);
}
.bscs-role-hint{margin-left:auto;font-size:10px;color:#6f8da1}

.bscs-empty{
  padding:22px 12px;text-align:center;color:#7d9ab0;font-size:12px;
}

/* Team Composition Warning Pills */
.bscs-comp-warns{
  display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap;
  padding-top:4px;
}
.bscs-comp-pill{
  display:inline-flex;align-items:center;gap:4px;
  padding:2px 8px;border-radius:3px;
  background:rgba(66,42,10,0.8);
  border:1px solid rgba(245,158,11,0.58);
  color:#fde68a;font-size:10px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;
  white-space:nowrap;
}
.bscs-comp-pill.is-skew{
  background:rgba(56,28,74,0.78);
  border-color:rgba(192,132,252,0.58);
  color:#e9d5ff;
}
.bscs-comp-pill.is-dup{
  background:rgba(76,20,28,0.82);
  border-color:rgba(255,94,94,0.62);
  color:#fecaca;
}

/* Bottom Action Shelf (Spells + Lock In) */
.bscs-shelf{
  position:relative;display:flex;align-items:center;justify-content:space-between;
  gap:10px;padding-top:8px;border-top:1px solid rgba(74,112,130,0.26);
}
.bscs-spells{display:flex;align-items:center;gap:6px;flex-wrap:wrap}

.bscs-sp-btn{
  position:relative;display:inline-flex;align-items:center;gap:8px;
  min-width:118px;height:48px;padding:0 11px 0 8px;border-radius:4px;cursor:pointer;
  background:linear-gradient(155deg,#102230,#08121b);
  border:1px solid rgba(94,132,150,0.48);
  text-align:left;
  transition:border-color 0.14s,background 0.14s,box-shadow 0.14s;
}
.bscs-sp-btn:hover{border-color:#0ac8b9;background:linear-gradient(155deg,#163142,#0a1824)}
.bscs-sp-btn.is-open{
  border-color:#f0d58a;
  box-shadow:0 0 0 1px rgba(240,213,138,0.45),0 0 14px rgba(240,213,138,0.2);
}
.bscs-sp-icbox{
  position:relative;width:32px;height:32px;border-radius:3px;flex-shrink:0;
  display:flex;align-items:center;justify-content:center;
  background:#060e16;border:1px solid rgba(90,126,144,0.42);
}
.bscs-sp-key{
  position:absolute;bottom:-4px;right:-4px;
  width:16px;height:16px;border-radius:2px;
  display:flex;align-items:center;justify-content:center;
  background:#112332;border:1px solid #c89b3c;
  color:#f7e4ac;font-size:10px;font-weight:900;line-height:1;
}
.bscs-sp-txt{display:flex;flex-direction:column;min-width:0}
.bscs-sp-nm{
  font-size:12px;font-weight:800;color:#eef6fa;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
}
.bscs-sp-cd{font-size:10px;font-weight:700;color:#82a1b5;font-variant-numeric:tabular-nums}

.bscs-sp-util{
  display:inline-flex;align-items:center;justify-content:center;gap:5px;
  min-width:44px;height:48px;padding:0 10px;border-radius:4px;cursor:pointer;
  background:#0a1824;border:1px solid rgba(78,116,134,0.42);
  color:#a8c5d6;font-size:11px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;
  transition:border-color 0.14s,background 0.14s,color 0.14s;
}
.bscs-sp-util:hover{border-color:#0ac8b9;color:#e6fffd;background:#12293a}
.bscs-sp-util.is-rec{border-color:rgba(200,155,60,0.45);color:#f0d58a}
.bscs-sp-util.is-rec:hover{border-color:#f0d58a;color:#fff6d6;background:rgba(66,56,24,0.6)}

/* Anchored Obsidian-Glass Spell Popover Grid */
.bscs-sp-pop{
  position:absolute;left:0;bottom:calc(100% + 10px);z-index:45;
  width:min(540px,100%);
  padding:10px;border-radius:6px;
  background:rgba(7,13,22,0.96);
  border:1px solid rgba(200,155,60,0.62);
  box-shadow:0 14px 40px rgba(0,0,0,0.72),0 0 0 1px rgba(10,200,185,0.18);
  pointer-events:auto;
}
.bscs-sp-pop-hdr{
  display:flex;align-items:center;justify-content:space-between;gap:8px;
  padding-bottom:8px;margin-bottom:8px;
  border-bottom:1px solid rgba(76,112,130,0.3);
}
.bscs-sp-pop-title{
  font-size:12px;font-weight:900;letter-spacing:0.08em;text-transform:uppercase;color:#f5e4b3;
}
.bscs-sp-pop-sub{font-size:11px;color:#82a1b5;margin-left:auto}
.bscs-sp-pop-x{
  width:28px;height:28px;border-radius:3px;border:1px solid rgba(84,120,138,0.38);
  background:#0b1824;color:#9eb9ca;cursor:pointer;
  display:inline-flex;align-items:center;justify-content:center;
}
.bscs-sp-pop-x:hover{border-color:#f0d58a;color:#fff}

.bscs-sp-grid{
  display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;
}
.bscs-sp-opt{
  display:flex;align-items:flex-start;gap:9px;
  padding:8px 9px;border-radius:4px;cursor:pointer;text-align:left;
  background:linear-gradient(155deg,rgba(14,29,41,0.92),rgba(8,16,25,0.95));
  border:1px solid rgba(68,104,122,0.42);
  transition:border-color 0.14s,background 0.14s;
}
.bscs-sp-opt:hover{border-color:#0ac8b9;background:linear-gradient(155deg,rgba(19,43,56,0.96),rgba(10,22,32,0.96))}
.bscs-sp-opt.is-active{
  border-color:#7ed957;background:linear-gradient(155deg,rgba(24,56,34,0.92),rgba(10,22,16,0.96));
}
.bscs-sp-opt.is-other{
  border-color:rgba(240,213,138,0.58);background:linear-gradient(155deg,rgba(56,48,22,0.88),rgba(12,20,26,0.96));
}
.bscs-sp-opt-ic{
  width:38px;height:38px;border-radius:4px;flex-shrink:0;
  display:flex;align-items:center;justify-content:center;
  background:#060e16;border:1px solid rgba(84,120,138,0.4);
}
.bscs-sp-opt-body{flex:1;min-width:0}
.bscs-sp-opt-top{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.bscs-sp-opt-nm{font-size:12.5px;font-weight:800;color:#f1f8fb}
.bscs-sp-opt-cd{font-size:10.5px;font-weight:700;color:#7ee6dc;font-variant-numeric:tabular-nums;margin-left:auto}
.bscs-sp-opt-desc{margin:3px 0 0;font-size:11px;color:#9bb6c7;line-height:1.28}
.bscs-sp-badges{display:flex;gap:4px;margin-top:4px;flex-wrap:wrap}
.bscs-sp-tag{
  display:none;padding:1px 5px;border-radius:2px;
  font-size:9px;font-weight:800;letter-spacing:0.07em;text-transform:uppercase;
}
.bscs-sp-tag.t-act{background:rgba(126,217,87,0.22);border:1px solid rgba(126,217,87,0.58);color:#c4f8a9}
.bscs-sp-tag.t-swp{background:rgba(240,213,138,0.22);border:1px solid rgba(240,213,138,0.58);color:#fce9b0}
.bscs-sp-tag.t-rec{background:rgba(10,200,185,0.2);border:1px solid rgba(10,200,185,0.52);color:#9bf7ef}
.bscs-sp-opt.is-active .t-act{display:inline-block}
.bscs-sp-opt.is-other .t-swp{display:inline-block}
.bscs-sp-opt.is-rec .t-rec{display:inline-block}

/* Lock In CTA */
.bscs-lock{
  display:inline-flex;align-items:center;justify-content:center;gap:9px;
  min-width:176px;height:48px;padding:0 22px;border-radius:4px;cursor:pointer;
  background:linear-gradient(150deg,#256341 0%,#143828 52%,#3a3519 100%);
  border:1px solid #d9b04e;
  color:#fff8dc;font-size:15px;font-weight:900;letter-spacing:0.09em;text-transform:uppercase;
  box-shadow:0 4px 18px rgba(24,78,48,0.45),inset 0 1px 0 rgba(255,244,196,0.3);
  transition:filter 0.14s,transform 0.1s,border-color 0.15s,background 0.2s;
}
.bscs-lock:hover:not(:disabled){
  filter:brightness(1.16);border-color:#ffe394;
}
.bscs-lock:active:not(:disabled){transform:scale(0.98)}
.bscs-lock:disabled{opacity:0.42;cursor:not-allowed;filter:saturate(0.45)}
.bscs-lock.is-ban{
  background:linear-gradient(150deg,#8c1d2e 0%,#4d111d 55%,#5c2614 100%);
  border-color:#ff7b7b;color:#fff0f2;
  box-shadow:0 4px 18px rgba(140,24,42,0.52),inset 0 1px 0 rgba(255,210,214,0.28);
}
.bscs-lock.is-ban:hover:not(:disabled){
  filter:brightness(1.16);border-color:#ffb3bc;
}
.bscs-lock.is-locked{
  opacity:1;filter:none;cursor:default;
  background:linear-gradient(150deg,#1a4d2c,#0e2919);
  border-color:#7ed957;color:#c9fcb4;
  box-shadow:0 0 18px rgba(126,217,87,0.28);
}
.bscs-lock.is-ban.is-locked{
  background:linear-gradient(150deg,#521622,#260a10);
  border-color:#ff5e5e;color:#ffb8c1;
  box-shadow:0 0 16px rgba(255,68,92,0.3);
}
.bscs-lock-kbd{
  padding:2px 5px;border-radius:2px;
  background:rgba(0,0,0,0.34);border:1px solid rgba(255,240,180,0.32);
  font-size:10px;font-weight:800;letter-spacing:0.05em;color:#f5dfa0;
}

/* 5v5 Matchup Loading Screen */
.bscs-load{
  position:absolute;left:0;right:0;top:58px;bottom:0;z-index:5;
  pointer-events:auto;overflow:auto;
  display:flex;align-items:center;justify-content:center;padding:18px 20px;
  background:radial-gradient(ellipse 80% 70% at 50% 50%,rgba(12,26,38,0.84) 0%,rgba(5,9,15,0.96) 75%);
  backdrop-filter:blur(10px);
}
.bscs-load-inner{
  width:min(1180px,100%);display:flex;flex-direction:column;gap:18px;
}
.bscs-load-team{display:flex;flex-direction:column;gap:8px}
.bscs-load-thdr{
  display:flex;align-items:center;justify-content:space-between;
  font-size:12px;font-weight:900;letter-spacing:0.12em;text-transform:uppercase;
}
.bscs-load-row{
  display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;
}
.bscs-mcard{
  display:flex;flex-direction:column;align-items:center;gap:6px;
  padding:14px 10px 12px;border-radius:5px;text-align:center;
  background:linear-gradient(160deg,rgba(13,26,38,0.92),rgba(7,14,22,0.96));
  border:1px solid rgba(72,112,130,0.38);
  border-top:3px solid var(--tc,#39c2ff);
}
.bscs-mcard.is-me{
  border-color:#d9b04e;border-top-color:#f0d58a;
  box-shadow:0 0 18px rgba(240,213,138,0.22);
}
.bscs-mcard-cname{font-size:15px;font-weight:900;color:#f4f9fc;letter-spacing:0.03em}
.bscs-mcard-role{
  display:inline-flex;align-items:center;gap:4px;
  font-size:10.5px;font-weight:700;color:#8eb0c4;text-transform:uppercase;letter-spacing:0.05em;
}
.bscs-mcard-pname{
  font-size:12px;color:#b8cddb;max-width:100%;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
}
.bscs-mcard-sps{display:flex;align-items:center;gap:6px;margin-top:2px}

.bscs-load-mid{
  display:flex;flex-direction:column;align-items:center;gap:10px;
  padding:14px 18px;border-radius:6px;
  background:rgba(7,14,23,0.88);border:1px solid rgba(200,155,60,0.42);
}
.bscs-vs-row{
  display:flex;align-items:center;justify-content:center;gap:18px;width:100%;
}
.bscs-vs-side{font-size:14px;font-weight:900;letter-spacing:0.12em;text-transform:uppercase}
.bscs-vs-badge{
  padding:4px 14px;border-radius:3px;
  background:linear-gradient(135deg,rgba(200,155,60,0.28),rgba(10,200,185,0.2));
  border:1px solid #d9b04e;color:#fff2c6;
  font-size:18px;font-weight:900;letter-spacing:0.14em;
}
.bscs-prog-row{display:flex;align-items:center;gap:12px;width:min(680px,100%)}
.bscs-prog-track{
  flex:1;height:10px;border-radius:5px;overflow:hidden;
  background:#071018;border:1px solid rgba(82,122,140,0.45);
}
.bscs-prog-fill{
  height:100%;width:4%;
  background:linear-gradient(90deg,#39c2ff 0%,#0ac8b9 55%,#7ed957 100%);
  box-shadow:0 0 12px rgba(10,200,185,0.6);
  transition:width 0.14s linear;
}
.bscs-prog-pct{
  min-width:46px;text-align:right;font-size:14px;font-weight:900;
  color:#f5e4b3;font-variant-numeric:tabular-nums;
}
.bscs-load-tip{
  font-size:12px;color:#93b0c2;text-align:center;max-width:660px;
}

@keyframes bscsPulse{
  0%,100%{opacity:1;transform:scale(1)}
  50%{opacity:0.42;transform:scale(0.84)}
}
@keyframes bscsUrgent{
  0%,100%{transform:scale(1)}
  50%{transform:scale(1.08)}
}

/* Tablet breakpoint */
@media (max-width:1080px){
  .bscs-draft{grid-template-columns:202px minmax(0,1fr) 202px;gap:8px;padding:8px}
  .bscs-col{padding:7px}
  .bscs-slot{padding:5px 6px;gap:6px;min-height:50px}
  .bscs-hero{max-width:248px;padding:8px 10px}
  .bscs-hero-name{font-size:18px}
  .bscs-sp-btn{min-width:96px}
  .bscs-lock{min-width:144px;padding:0 16px;font-size:14px}
  .bscs-load-row{gap:7px}
  .bscs-mcard{padding:10px 6px}
}

/* Mobile / narrow breakpoint */
@media (max-width:780px){
  .bscs-top{height:52px;flex:0 0 52px;padding:0 10px;gap:8px}
  .bscs-ready-pill,.bscs-msg,.bscs-stage-hint,.bscs-lock-kbd,.bscs-hero-blurb{display:none}
  .bscs-cd{font-size:22px;min-width:64px}
  .bscs-draft{
    display:flex;flex-direction:column;gap:6px;padding:6px 8px 8px;overflow:hidden;
  }
  .bscs.is-spectator .bscs-draft{
    display:flex;flex-direction:column;justify-content:flex-start;align-items:stretch;gap:8px;padding:8px;
  }
  .bscs-col{
    width:100%;max-height:none;padding:5px 6px;overflow:hidden;flex-shrink:0;
  }
  .bscs-col-hdr{display:none}
  .bscs-col-list{flex-direction:row;overflow-x:auto;gap:5px;scrollbar-width:none}
  .bscs-col-list::-webkit-scrollbar{display:none}
  .bscs-slot,.bscs-slot.mirrored{
    flex-direction:row;text-align:left;min-height:42px;padding:4px 7px;flex:0 0 auto;min-width:128px;
  }
  .bscs-slot.mirrored .bscs-slot-top,.bscs-slot.mirrored .bscs-slot-sub{flex-direction:row}
  .bscs-slot-spells{flex-direction:row}
  .bscs-center{flex:1;min-height:0;order:2}
  .bscs-col.ally{order:1}
  .bscs-col.enemy{order:3}
  .bscs-stage-hud{min-height:76px}
  .bscs-hero{max-width:210px;padding:6px 8px}
  .bscs-hero-name{font-size:16px}
  .bscs-stats{display:none}
  .bscs-skills{padding:5px 7px;gap:7px}
  .bscs-sk-btn{width:36px;height:36px;font-size:11px}
  .bscs-sk-btn .bsi-skill svg{width:32px;height:32px}
  .bscs-sk-desc{-webkit-line-clamp:1}
  .bscs-ban-bar{padding:4px 8px;gap:6px}
  .bscs-ban-side-lbl,.bscs-role-hint{display:none}
  .bscs-ban-slot{width:28px;height:28px}
  .bscs-ban-mid{font-size:9.5px;padding:3px 7px}
  .bscs-dock{padding:7px}
  .bscs-lane-btn span.lb{display:none}
  .bscs-search-wrap{min-width:100px;max-width:none}
  .bscs-grid{max-height:clamp(112px,21vh,168px);grid-template-columns:repeat(auto-fill,minmax(70px,1fr))}
  .bscs-shelf{flex-wrap:wrap;gap:6px}
  .bscs-spells{flex:1;min-width:0}
  .bscs-sp-btn{min-width:48px;padding:0 7px}
  .bscs-sp-txt{display:none}
  .bscs-lock{flex:1;min-width:120px}
  .bscs-sp-pop{width:100%}
  .bscs-sp-grid{grid-template-columns:1fr}
  .bscs-load{top:52px;padding:12px 10px;align-items:flex-start}
  .bscs-load-row{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
}

/* Mobile Portrait (390x844): stacked scroll, full-width LOCK IN, zero horizontal overflow */
@media (max-width:520px){
  .bscs-ui{overflow-y:auto;overflow-x:hidden}
  .bscs-top{height:48px;flex:0 0 48px;padding:0 8px;gap:6px}
  .bscs-phase-pill{padding:3px 7px;font-size:10px}
  .bscs-leave{height:40px;padding:0 10px;font-size:11px}
  .bscs-draft{overflow-y:auto;overflow-x:hidden;padding:6px;gap:5px}
  .bscs-slot,.bscs-slot.mirrored{min-width:112px;padding:4px 6px}
  .bscs-stage-hud{min-height:60px}
  .bscs-hero{max-width:calc(100vw - 24px);padding:6px 8px}
  .bscs-skills{padding:5px 6px;gap:6px}
  .bscs-sk-btn{width:40px;height:40px}
  .bscs-dock{padding:6px;gap:6px}
  .bscs-filters{gap:5px}
  .bscs-lanes{width:100%;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px}
  .bscs-lane-btn{justify-content:center;height:36px;padding:0 4px}
  .bscs-search-wrap{flex:1 1 140px;min-width:0;margin-left:0}
  .bscs-search{height:38px}
  .bscs-rand{height:38px}
  .bscs-grid{max-height:clamp(160px,28dvh,260px);grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
  .bscs-role-btn{height:32px;padding:0 7px}
  .bscs-shelf{flex-direction:column;align-items:stretch;gap:6px}
  .bscs-spells{justify-content:space-between}
  .bscs-sp-btn{flex:1;min-width:0;height:44px;justify-content:center}
  .bscs-sp-util{height:44px;min-width:44px}
  .bscs-lock{width:100%;height:46px;font-size:14px}
  .bscs-sp-pop{max-height:55dvh;overflow-y:auto}
  .bscs-load{top:48px;padding:10px 8px}
  .bscs-load-row{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
  .bscs-mcard{padding:8px 6px}
  .bscs-vs-row{gap:8px;flex-wrap:wrap}
}

/* Mobile Landscape (844x390): compact 40px header, scrollable center grid, pinned LOCK IN */
@media (max-height:460px){
  .bscs-top{height:40px;flex:0 0 40px;padding:0 10px;gap:6px}
  .bscs-cd{font-size:20px;min-width:56px}
  .bscs-leave{height:32px;padding:0 10px;font-size:11px}
  .bscs-ready-pill,.bscs-msg,.bscs-stage-hint,.bscs-hero-blurb,.bscs-stats,.bscs-role-bar,.bscs-lock-kbd{display:none}
  .bscs-comp-warns{gap:4px;padding-top:2px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
  .bscs-comp-pill{font-size:9px;padding:1px 6px}
  .bscs-ban-bar{padding:3px 8px;gap:6px}
  .bscs-ban-side-lbl{display:none}
  .bscs-ban-slot{width:24px;height:24px}
  .bscs-ban-mid{font-size:9px;padding:2px 6px}
  .bscs-draft{grid-template-columns:164px minmax(0,1fr) 164px;gap:6px;padding:4px 6px 6px;overflow:hidden}
  .bscs-col{padding:5px;gap:4px}
  .bscs-col-hdr{display:none}
  .bscs-col-list{gap:4px}
  .bscs-slot{min-height:36px;padding:3px 5px;gap:5px}
  .bscs-slot-champ{font-size:11px}
  .bscs-slot-sub{font-size:9.5px}
  .bscs-mini-sp{width:16px;height:16px}
  .bscs-center{gap:4px;min-height:0}
  .bscs-stage-hud{flex:0 0 auto;min-height:0;gap:4px}
  .bscs-hero{max-width:220px;padding:4px 8px}
  .bscs-hero-name{font-size:14px}
  .bscs-hero-title{font-size:10px}
  .bscs-hero-meta{margin-top:2px;gap:4px}
  .bscs-skills{display:none}
  .bscs-dock{flex:1;min-height:0;padding:5px 7px;gap:5px}
  .bscs-filters{gap:4px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
  .bscs-lane-btn{height:28px;padding:0 7px;font-size:10px}
  .bscs-lane-btn span.lb{display:none}
  .bscs-search{height:28px;font-size:11px}
  .bscs-rand{height:28px;padding:0 8px;font-size:10px}
  .bscs-grid-wrap{flex:1;min-height:0;display:flex;flex-direction:column}
  .bscs-grid{flex:1;max-height:none;min-height:92px;grid-template-columns:repeat(auto-fill,minmax(66px,1fr));gap:4px}
  .bscs-card{padding:4px 3px}
  .bscs-card-name{font-size:10px}
  .bscs-shelf{padding-top:4px;gap:6px;flex-wrap:nowrap}
  .bscs-sp-btn{min-width:44px;height:38px;padding:0 6px}
  .bscs-sp-txt{display:none}
  .bscs-sp-util{min-width:38px;height:38px;padding:0 8px;font-size:10px}
  .bscs-lock{min-width:128px;height:38px;padding:0 14px;font-size:12.5px}
  .bscs-sp-pop{max-height:calc(100dvh - 96px);overflow-y:auto}
  .bscs-load{top:40px;padding:8px 10px;align-items:flex-start}
  .bscs-load-inner{gap:8px}
  .bscs-mcard{padding:6px 4px;gap:3px}
  .bscs-mcard-cname{font-size:12px}
  .bscs-load-mid{padding:8px 12px;gap:6px}
}
`;

export function createChampSelect({
  myId,
  snap,
  onPick,
  onLock,
  onBan,
  onLockBan,
  onRole,
  onSpells,
  onLeave,
  spells = DEFAULT_SPELLS,
}) {
  const style = document.createElement('style');
  style.textContent = CSS;
  const root = document.createElement('div');
  root.className = 'bscs';
  root.tabIndex = -1;
  document.head.appendChild(style);
  document.body.appendChild(root);

  // Initial spell pair: explicit valid prop -> localStorage -> DEFAULT_SPELLS
  let spellSel = (Array.isArray(spells) && validSpellPair(spells[0], spells[1]))
    ? [spells[0], spells[1]]
    : (loadStoredSpells() || DEFAULT_SPELLS.slice());

  let filter = 'all';
  let searchQuery = '';
  let activeSkill = 'q';
  let popOpen = false;
  let popSlot = 0; // 0 = D, 1 = F

  let view = null;
  let dead = false;
  let local = null;
  let localBan = null;
  let localRole = null;
  let lastSend = 0;
  let queued = '';
  let queueTimer = 0;
  let lastBanSend = 0;
  let queuedBan = '';
  let banQueueTimer = 0;
  let want = null;
  let wantBan = null;
  let flash = '';
  let flashErr = false;
  let flashAt = 0;
  let lastSpellEditAt = 0;

  let prevPhase = '';
  let prevChamp = '';
  let prevHat = '';
  let prevLocked = false;
  let prevBanLocked = false;
  let prevFilterKey = '';
  let prevGridStateKey = '';
  let prevBanBarKey = '';
  let prevRoleBarKey = '';
  let prevCompWarnKey = '';
  let prevHeroKey = '';
  let prevSkillChamp = '';
  let prevSkillKey = '';
  let lastTickSec = -1;
  let banTotalMs = BAN_MS;
  let selectTotalMs = SELECT_MS;
  let loadingTotalMs = LOADING_MS;
  let loadingTipIdx = Math.floor(Math.random() * LOADING_TIPS.length);
  let lastTipSwapAt = 0;

  const allySlotCache = new Array(TEAM_SIZE).fill('');
  const enemySlotCache = new Array(TEAM_SIZE).fill('');
  const loadBlueCache = new Array(TEAM_SIZE).fill('');
  const loadRedCache = new Array(TEAM_SIZE).fill('');

  // ---- Mount persistent DOM scaffold ONCE ----
  root.innerHTML = `
    <div class="bscs-stage"></div>
    <div class="bscs-vignette"></div>
    <div class="bscs-ui">
      <header class="bscs-top">
        <div class="bscs-top-l">
          <div class="bscs-phase-pill" data-el="phase-pill">
            <span class="dot" data-el="phase-dot"></span>
            <span data-el="phase-ic" hidden></span>
            <span data-el="phase-txt">DRAFT PICK</span>
          </div>
          <div class="bscs-ready-pill" data-el="ready-pill">
            ${resizeSvg(UI_ICONS.lock, 13)}
            <span data-el="ready-txt">0 / ${TEAM_SIZE * 2} READY</span>
          </div>
          <div class="bscs-msg" data-el="msg">Pick a champion, then LOCK IN</div>
        </div>
        <div class="bscs-top-c">
          <div class="bscs-cd" data-el="cd">0:30</div>
        </div>
        <div class="bscs-top-r">
          <button type="button" class="bscs-leave" data-a="leave">
            ${resizeSvg(UI_ICONS.back, 14)}
            <span>LEAVE</span>
          </button>
        </div>
        <div class="bscs-cd-rail"><div class="bscs-cd-fill" data-el="cd-fill"></div></div>
      </header>

      <div class="bscs-ban-bar" data-el="ban-bar" hidden>
        <div class="bscs-ban-side left">
          <span class="bscs-ban-side-lbl" data-el="bans-ally-lbl">ALLY BANS</span>
          <div class="bscs-ban-tray" data-el="bans-ally"></div>
        </div>
        <div class="bscs-ban-mid" data-el="ban-mid">
          ${banSlashSvg(14)}
          <span data-el="ban-mid-txt">BAN PHASE // SELECT CHAMPION TO BAN</span>
        </div>
        <div class="bscs-ban-side right">
          <div class="bscs-ban-tray" data-el="bans-enemy"></div>
          <span class="bscs-ban-side-lbl" data-el="bans-enemy-lbl">ENEMY BANS</span>
        </div>
      </div>

      <div class="bscs-draft" data-el="draft">
        <aside class="bscs-col ally">
          <div class="bscs-col-hdr">
            <span data-el="ally-title" style="color:${TEAM_INFO.blue.css}">ALLY TEAM</span>
            <span class="tag" data-el="ally-count">0/${TEAM_SIZE}</span>
          </div>
          <div class="bscs-col-list" data-el="ally-list"></div>
        </aside>

        <main class="bscs-center">
          <div class="bscs-stage-hud">
            <div class="bscs-stage-top">
              <div class="bscs-hero" data-el="hero" hidden>
                <div class="bscs-hero-head">
                  <div class="bscs-hero-name" data-el="hero-name"></div>
                  <div class="bscs-hero-title" data-el="hero-title"></div>
                </div>
                <div class="bscs-hero-meta">
                  <span class="bscs-role-pill" data-el="hero-role"></span>
                  <span class="bscs-type-pill" data-el="hero-range"></span>
                  <span class="bscs-diff" data-el="hero-diff"></span>
                </div>
                <div class="bscs-stats">
                  <div class="bscs-stat">
                    <span class="bscs-stat-ic">${resizeSvg(UI_ICONS.shield, 12)}</span>
                    <span class="bscs-stat-lb">HP</span>
                    <span class="bscs-stat-bar"><i data-el="st-hp-bar"></i></span>
                    <span class="bscs-stat-val" data-el="st-hp-val">0</span>
                  </div>
                  <div class="bscs-stat">
                    <span class="bscs-stat-ic">${resizeSvg(UI_ICONS.sword, 12)}</span>
                    <span class="bscs-stat-lb">DMG</span>
                    <span class="bscs-stat-bar"><i data-el="st-dmg-bar"></i></span>
                    <span class="bscs-stat-val" data-el="st-dmg-val">0</span>
                  </div>
                  <div class="bscs-stat">
                    <span class="bscs-stat-ic">${resizeSvg(UI_ICONS.range, 12)}</span>
                    <span class="bscs-stat-lb">RNG</span>
                    <span class="bscs-stat-bar"><i data-el="st-rng-bar"></i></span>
                    <span class="bscs-stat-val" data-el="st-rng-val">0</span>
                  </div>
                  <div class="bscs-stat">
                    <span class="bscs-stat-ic">${resizeSvg(UI_ICONS.speed, 12)}</span>
                    <span class="bscs-stat-lb">SPD</span>
                    <span class="bscs-stat-bar"><i data-el="st-spd-bar"></i></span>
                    <span class="bscs-stat-val" data-el="st-spd-val">0</span>
                  </div>
                </div>
                <p class="bscs-hero-blurb" data-el="hero-blurb"></p>
              </div>
              <div class="bscs-stage-hint" data-el="stage-hint">
                ${resizeSvg(UI_ICONS.rotate, 13)}
                <span>Drag to spin / Click for pose</span>
              </div>
            </div>

            <div class="bscs-spec-center" data-el="spec-center" hidden>
              ${hudIconHtml('spectate', 26, '#0ac8b9')}
              <span class="bscs-spec-vs">VS</span>
              <span class="bscs-spec-lbl">LIVE DRAFT</span>
              <span class="bscs-spec-sub">All 10 picks revealed</span>
            </div>

            <div class="bscs-skills" data-el="skills" hidden>
              <div class="bscs-sk-keys" data-el="sk-keys">
                ${SKILL_SLOTS.map((k) => `<button type="button" class="bscs-sk-btn${k === 'q' ? ' on' : ''}" data-a="skill" data-sk="${k}">${k.toUpperCase()}</button>`).join('')}
              </div>
              <div class="bscs-sk-info">
                <div class="bscs-sk-hdr">
                  <span class="bscs-sk-name" data-el="sk-name"></span>
                  <span class="bscs-sk-meta">
                    <span class="bscs-sk-cd" data-el="sk-cd"></span>
                    <span class="bscs-sk-mp" data-el="sk-mp"></span>
                  </span>
                </div>
                <p class="bscs-sk-desc" data-el="sk-desc"></p>
              </div>
            </div>
          </div>

          <section class="bscs-dock" data-el="dock">
            <div class="bscs-filters">
              <div class="bscs-lanes" data-el="lanes">
                ${LANE_FILTERS.map((f) => `<button type="button" class="bscs-lane-btn${f === 'all' ? ' on' : ''}" data-a="filter" data-f="${f}" title="${f.toUpperCase()}">${laneIconHtml(f, 14)}<span class="lb">${f.toUpperCase()}</span></button>`).join('')}
              </div>
              <div class="bscs-search-wrap">
                <span class="bscs-search-ic">${resizeSvg(UI_ICONS.search, 14)}</span>
                <input id="bscs-search" class="bscs-search" type="text" maxlength="24" autocomplete="off" spellcheck="false" placeholder="Search champion..." aria-label="Search champion">
                <button type="button" class="bscs-search-clr" data-a="clear-search" title="Clear search" hidden>${resizeSvg(UI_ICONS.close, 13)}</button>
              </div>
              <button type="button" class="bscs-rand" data-a="random" data-el="rand-btn" title="Pick random available champion">
                ${resizeSvg(UI_ICONS.random, 14)}
                <span>RANDOM</span>
              </button>
            </div>

            <div class="bscs-grid-wrap">
              <div class="bscs-grid" data-el="grid"></div>
              <div class="bscs-empty" data-el="empty" hidden>No champions match this filter.</div>
            </div>

            <div class="bscs-role-bar" data-el="role-bar">
              <span class="bscs-role-lbl">ROLE</span>
              <div class="bscs-role-pills" data-el="role-pills">
                ${ROLES.map((r) => `<button type="button" class="bscs-role-btn" data-a="role" data-role="${r}" style="--rc:${ROLE_COLORS[r] || '#0ac8b9'}" title="Preferred lane: ${r.toUpperCase()} (click again for Auto)">${roleIconHtml(r, 13)}<span>${r.toUpperCase()}</span></button>`).join('')}
              </div>
              <span class="bscs-role-hint" data-el="role-hint">Auto lane</span>
            </div>

            <div class="bscs-comp-warns" data-el="comp-warns" aria-live="polite" hidden></div>

            <div class="bscs-shelf">
              <div class="bscs-spells">
                <button type="button" class="bscs-sp-btn" data-a="spell-open" data-slot="0" data-el="sp-d" aria-haspopup="dialog" aria-expanded="false">
                  <span class="bscs-sp-icbox"><span data-el="sp-d-ic"></span><span class="bscs-sp-key">D</span></span>
                  <span class="bscs-sp-txt">
                    <span class="bscs-sp-nm" data-el="sp-d-nm"></span>
                    <span class="bscs-sp-cd" data-el="sp-d-cd"></span>
                  </span>
                </button>
                <button type="button" class="bscs-sp-util" data-a="spell-swap" title="Swap D and F spells" aria-label="Swap D and F spells">
                  ${resizeSvg(UI_ICONS.swap, 16)}
                </button>
                <button type="button" class="bscs-sp-btn" data-a="spell-open" data-slot="1" data-el="sp-f" aria-haspopup="dialog" aria-expanded="false">
                  <span class="bscs-sp-icbox"><span data-el="sp-f-ic"></span><span class="bscs-sp-key">F</span></span>
                  <span class="bscs-sp-txt">
                    <span class="bscs-sp-nm" data-el="sp-f-nm"></span>
                    <span class="bscs-sp-cd" data-el="sp-f-cd"></span>
                  </span>
                </button>
                <button type="button" class="bscs-sp-util is-rec" data-a="spell-rec" data-el="sp-rec" title="Apply recommended lane spells">
                  ${resizeSvg(UI_ICONS.spark, 14)}
                  <span>REC</span>
                </button>
              </div>

              <button type="button" class="bscs-lock" data-a="lock" data-el="lock-btn" disabled>
                <span data-el="lock-ic"></span>
                <span data-el="lock-txt">LOCK IN</span>
                <span class="bscs-lock-kbd" data-el="lock-kbd">ENTER</span>
              </button>

              <div class="bscs-sp-pop" data-el="sp-pop" role="dialog" aria-label="Summoner Spell Selector" hidden>
                <div class="bscs-sp-pop-hdr">
                  <span class="bscs-sp-pop-title" data-el="sp-pop-title">SELECT SPELL [D]</span>
                  <span class="bscs-sp-pop-sub">Pick opposite slot to swap D / F</span>
                  <button type="button" class="bscs-sp-pop-x" data-a="spell-close" aria-label="Close spell picker">${resizeSvg(UI_ICONS.close, 14)}</button>
                </div>
                <div class="bscs-sp-grid" data-el="sp-grid"></div>
              </div>
            </div>
          </section>
        </main>

        <aside class="bscs-col enemy">
          <div class="bscs-col-hdr">
            <span data-el="enemy-title" style="color:${TEAM_INFO.red.css}">ENEMY TEAM</span>
            <span class="tag" data-el="enemy-count">0/${TEAM_SIZE}</span>
          </div>
          <div class="bscs-col-list" data-el="enemy-list"></div>
        </aside>
      </div>
    </div>

    <section class="bscs-load" data-el="load" hidden>
      <div class="bscs-load-inner">
        <div class="bscs-load-team blue">
          <div class="bscs-load-thdr">
            <span style="color:${TEAM_INFO.blue.css}">${esc(TEAM_INFO.blue.name || 'BLUE TEAM')}</span>
            <span style="color:#7f9eb2">BLUE SIDE</span>
          </div>
          <div class="bscs-load-row" data-el="load-blue"></div>
        </div>

        <div class="bscs-load-mid">
          <div class="bscs-vs-row">
            <span class="bscs-vs-side" style="color:${TEAM_INFO.blue.css}">${esc(TEAM_INFO.blue.name || 'BLUE')}</span>
            <span class="bscs-vs-badge">VS</span>
            <span class="bscs-vs-side" style="color:${TEAM_INFO.red.css}">${esc(TEAM_INFO.red.name || 'RED')}</span>
          </div>
          <div class="bscs-prog-row">
            <div class="bscs-prog-track"><div class="bscs-prog-fill" data-el="load-fill"></div></div>
            <div class="bscs-prog-pct" data-el="load-pct">0%</div>
          </div>
          <div class="bscs-load-tip" data-el="load-tip">${esc(LOADING_TIPS[loadingTipIdx])}</div>
        </div>

        <div class="bscs-load-team red">
          <div class="bscs-load-thdr">
            <span style="color:${TEAM_INFO.red.css}">${esc(TEAM_INFO.red.name || 'RED TEAM')}</span>
            <span style="color:#7f9eb2">RED SIDE</span>
          </div>
          <div class="bscs-load-row" data-el="load-red"></div>
        </div>
      </div>
    </section>
  `;

  // Cache all static element handles once.
  const q = (name) => root.querySelector(`[data-el="${name}"]`);
  const els = {
    stage: root.querySelector('.bscs-stage'),
    phasePill: q('phase-pill'),
    phaseDot: q('phase-dot'),
    phaseIc: q('phase-ic'),
    phaseTxt: q('phase-txt'),
    readyTxt: q('ready-txt'),
    msg: q('msg'),
    cd: q('cd'),
    cdFill: q('cd-fill'),
    banBar: q('ban-bar'),
    bansAllyLbl: q('bans-ally-lbl'),
    bansAlly: q('bans-ally'),
    bansEnemyLbl: q('bans-enemy-lbl'),
    bansEnemy: q('bans-enemy'),
    banMid: q('ban-mid'),
    banMidTxt: q('ban-mid-txt'),
    draft: q('draft'),
    dock: q('dock'),
    stageHint: q('stage-hint'),
    specCenter: q('spec-center'),
    allyCol: root.querySelector('.bscs-col.ally'),
    allyTitle: q('ally-title'),
    allyCount: q('ally-count'),
    allyList: q('ally-list'),
    enemyCol: root.querySelector('.bscs-col.enemy'),
    enemyTitle: q('enemy-title'),
    enemyCount: q('enemy-count'),
    enemyList: q('enemy-list'),
    hero: q('hero'),
    heroName: q('hero-name'),
    heroTitle: q('hero-title'),
    heroRole: q('hero-role'),
    heroRange: q('hero-range'),
    heroDiff: q('hero-diff'),
    stHpBar: q('st-hp-bar'),
    stHpVal: q('st-hp-val'),
    stDmgBar: q('st-dmg-bar'),
    stDmgVal: q('st-dmg-val'),
    stRngBar: q('st-rng-bar'),
    stRngVal: q('st-rng-val'),
    stSpdBar: q('st-spd-bar'),
    stSpdVal: q('st-spd-val'),
    heroBlurb: q('hero-blurb'),
    skills: q('skills'),
    skKeys: q('sk-keys'),
    skName: q('sk-name'),
    skCd: q('sk-cd'),
    skMp: q('sk-mp'),
    skDesc: q('sk-desc'),
    lanes: q('lanes'),
    search: root.querySelector('#bscs-search'),
    searchClr: root.querySelector('[data-a="clear-search"]'),
    randBtn: q('rand-btn'),
    grid: q('grid'),
    empty: q('empty'),
    roleBar: q('role-bar'),
    rolePills: q('role-pills'),
    roleHint: q('role-hint'),
    compWarns: q('comp-warns'),
    spD: q('sp-d'),
    spDIc: q('sp-d-ic'),
    spDNm: q('sp-d-nm'),
    spDCd: q('sp-d-cd'),
    spF: q('sp-f'),
    spFIc: q('sp-f-ic'),
    spFNm: q('sp-f-nm'),
    spFCd: q('sp-f-cd'),
    spRec: q('sp-rec'),
    lockBtn: q('lock-btn'),
    lockIc: q('lock-ic'),
    lockTxt: q('lock-txt'),
    lockKbd: q('lock-kbd'),
    spPop: q('sp-pop'),
    spPopTitle: q('sp-pop-title'),
    spGrid: q('sp-grid'),
    load: q('load'),
    loadBlue: q('load-blue'),
    loadRed: q('load-red'),
    loadFill: q('load-fill'),
    loadPct: q('load-pct'),
    loadTip: q('load-tip'),
  };

  // Mount full-bleed interactive 3D Turntable Pedestal stage.
  const stage = createChampStage3D(els.stage, { heroScale: 1.25, team: 'blue' });

  // Pre-mount 5 ally slots + 5 enemy slots.
  const allySlots = [];
  const enemySlots = [];
  for (let i = 0; i < TEAM_SIZE; i++) {
    const aEl = document.createElement('div');
    aEl.className = 'bscs-slot ally';
    els.allyList.appendChild(aEl);
    allySlots.push(aEl);

    const eEl = document.createElement('div');
    eEl.className = 'bscs-slot enemy mirrored';
    els.enemyList.appendChild(eEl);
    enemySlots.push(eEl);
  }

  // Pre-mount 5 blue + 5 red matchup cards for the loading screen.
  const loadBlueCards = [];
  const loadRedCards = [];
  for (let i = 0; i < TEAM_SIZE; i++) {
    const bEl = document.createElement('div');
    bEl.className = 'bscs-mcard';
    bEl.style.setProperty('--tc', TEAM_INFO.blue.css);
    els.loadBlue.appendChild(bEl);
    loadBlueCards.push(bEl);

    const rEl = document.createElement('div');
    rEl.className = 'bscs-mcard';
    rEl.style.setProperty('--tc', TEAM_INFO.red.css);
    els.loadRed.appendChild(rEl);
    loadRedCards.push(rEl);
  }

  // Pre-mount all 36 champion portrait tiles ONCE (filtered via `hidden`, never rebuilt).
  const cardMap = new Map();
  const cardBaseTitle = new Map();
  const cardSearchIndex = new Map();
  for (const id of ORDER) {
    const c = CHAMPIONS[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bscs-card';
    btn.dataset.a = 'pick';
    btn.dataset.id = id;
    const baseTitle = `${c.name}${c.title ? ' - ' + c.title : ''}`;
    btn.title = baseTitle;
    btn.style.setProperty('--lc', LANE_COLORS[c.lane] || hexCss(c.color));
    btn.innerHTML = `<span class="bscs-card-lane"></span>`
      + `<span class="bscs-card-chk">${resizeSvg(UI_ICONS.check, 11)}</span>`
      + champCrestSvg(id, 42)
      + `<span class="bscs-card-name">${esc(c.name)}</span>`
      + `<span class="bscs-card-mark">${resizeSvg(UI_ICONS.lock, 18)}<span class="bscs-card-enemy-tag">ENEMY</span></span>`
      + `<span class="bscs-card-ban-mark">${banSlashSvg(20)}<span class="bscs-card-ban-tag">BANNED</span></span>`;
    els.grid.appendChild(btn);
    cardMap.set(id, btn);
    cardBaseTitle.set(id, baseTitle);
    cardSearchIndex.set(id, `${id} ${c.name || ''} ${c.title || ''} ${c.role || ''} ${c.lane || ''}`.toLowerCase());
  }

  // Pre-mount all 6 summoner spell option cards inside the anchored popover.
  const spellOptEls = new Map();
  for (const id of SPELL_IDS) {
    const sp = SPELLS[id];
    const cdLabel = sp.maxCharges > 1 ? `${sp.maxCharges}x / ${sp.cd}s` : `${sp.cd}s`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bscs-sp-opt';
    btn.dataset.a = 'spell-pick';
    btn.dataset.sp = id;
    btn.innerHTML = `<span class="bscs-sp-opt-ic">${spellIconHtml(id, 34)}</span>`
      + `<span class="bscs-sp-opt-body">`
      + `<span class="bscs-sp-opt-top"><span class="bscs-sp-opt-nm">${esc(sp.name)}</span><span class="bscs-sp-opt-cd">${esc(cdLabel)}</span></span>`
      + `<p class="bscs-sp-opt-desc">${esc(sp.desc || '')}</p>`
      + `<span class="bscs-sp-badges"><span class="bscs-sp-tag t-act">ACTIVE</span><span class="bscs-sp-tag t-swp">SWAP</span><span class="bscs-sp-tag t-rec">REC</span></span>`
      + `</span>`;
    els.spGrid.appendChild(btn);
    spellOptEls.set(id, btn);
  }

  // ---- Draft state helpers ----
  const meRow = (s) => (s && s.rows ? s.rows.find((r) => r.id === myId) || null : null);
  const myTeam = (s) => meRow(s)?.team || 'blue';
  const isDraftModeActive = (s) => normalizeDraftMode(s?.draftMode) === 'draft';
  const getDraft = (s) => readDraftState(s);

  const getBannedSet = (s) => {
    const draft = getDraft(s);
    const out = new Set();
    for (const c of draft.banned) if (isChampionId(c)) out.add(c);
    if (s && s.phase !== 'ban' && !out.size) {
      for (const t of ['blue', 'red']) {
        for (const seat of draft.banSeats[t]) {
          if (seat.locked && isChampionId(seat.champ)) out.add(seat.champ);
        }
      }
    }
    return out;
  };

  const myBanSeatInfo = (s) => {
    const draft = getDraft(s);
    for (const team of ['blue', 'red']) {
      const seat = draft.banSeats[team].find((x) => x && x.sid === myId);
      if (seat) return { team, seat };
    }
    return null;
  };

  const teammateLockedBan = (s, champ) => {
    if (!isChampionId(champ)) return false;
    const team = myTeam(s);
    const seats = getDraft(s).banSeats[team] || [];
    return seats.some((x) => x && x.sid !== myId && x.locked && x.champ === champ);
  };

  const myBanChamp = (s) => {
    const info = myBanSeatInfo(s);
    if (!info) return '';
    const seat = info.seat;
    if (!seat.locked && localBan && Date.now() - localBan.at < OPTIMISTIC_MS && seat.champ !== localBan.champ) {
      return localBan.champ;
    }
    return isChampionId(seat.champ) ? seat.champ : '';
  };

  const takenByTeammate = (s, champ) => !!s && !!s.rows && s.rows.some((r) => r.id !== myId && r.team === myTeam(s) && r.champ === champ);
  const lockedByEnemy = (s, champ) => !!s && !!s.rows && isDraftModeActive(s)
    && s.rows.some((r) => r.team !== myTeam(s) && r.locked && r.champ === champ);
  const isBannedChamp = (s, champ) => !!s && s.phase !== 'ban' && getBannedSet(s).has(champ);
  const isUnavailablePick = (s, champ) => isBannedChamp(s, champ) || takenByTeammate(s, champ) || lockedByEnemy(s, champ);

  const myChamp = (s) => {
    const me = meRow(s);
    if (!me) return '';
    if (!me.locked && local && Date.now() - local.at < OPTIMISTIC_MS && me.champ !== local.champ) return local.champ;
    return me.champ;
  };

  const mySelectedRole = (s) => {
    if (localRole && Date.now() - localRole.at < 1200) return localRole.role;
    const draft = getDraft(s);
    const fromDraft = draft.roles[myId] || '';
    if (fromDraft) return fromDraft;
    const me = meRow(s);
    return normalizeRole(me?.role || '') || '';
  };

  const playUiError = () => {
    if (AudioManager.uiError) AudioManager.uiError();
    else AudioManager.uiClick?.();
  };

  const say = (m, isErr = false) => {
    flash = m;
    flashErr = isErr;
    flashAt = Date.now();
    if (isErr) playUiError();
    renderStatus();
  };

  const visible = () => {
    const qText = searchQuery.trim().toLowerCase();
    return ORDER.filter((id) => {
      if (filter !== 'all' && CHAMPIONS[id].lane !== filter) return false;
      if (qText && !cardSearchIndex.get(id).includes(qText)) return false;
      return true;
    });
  };

  // ---- Throttled pick, ban & role transport ----
  const sendPick = (id) => {
    const now = Date.now();
    const go = () => { lastSend = Date.now(); queued = ''; if (typeof onPick === 'function') onPick(id); };
    if (now - lastSend >= SEND_GAP_MS) { go(); return; }
    queued = id;
    clearTimeout(queueTimer);
    queueTimer = setTimeout(() => { if (!dead && queued === id) go(); }, SEND_GAP_MS - (now - lastSend));
  };

  const sendBan = (id) => {
    const now = Date.now();
    const go = () => { lastBanSend = Date.now(); queuedBan = ''; if (typeof onBan === 'function') onBan(id); };
    if (now - lastBanSend >= SEND_GAP_MS) { go(); return; }
    queuedBan = id;
    clearTimeout(banQueueTimer);
    banQueueTimer = setTimeout(() => { if (!dead && queuedBan === id) go(); }, SEND_GAP_MS - (now - lastBanSend));
  };

  const hoverBan = (id) => {
    const s = view;
    if (!s || s.phase !== 'ban' || !isChampionId(id)) return;
    const info = myBanSeatInfo(s);
    if (!info) {
      say('Waiting for designated teammates to lock bans', true);
      return;
    }
    if (info.seat.locked) return;
    if (teammateLockedBan(s, id)) {
      say('A teammate already banned that champion', true);
      return;
    }
    localBan = { champ: id, at: Date.now() };
    AudioManager.uiClick?.();
    sendBan(id);
    render();
  };

  const lockBan = () => {
    const s = view;
    if (!s || s.phase !== 'ban') return;
    const info = myBanSeatInfo(s);
    const c = myBanChamp(s);
    if (!info || info.seat.locked || !isChampionId(c)) return;
    if (teammateLockedBan(s, c)) {
      say('A teammate already banned that champion', true);
      return;
    }
    AudioManager.uiClick?.();
    if (c !== info.seat.champ) {
      wantBan = { champ: c, at: Date.now() };
      sendBan(c);
      render();
      return;
    }
    if (typeof onLockBan === 'function') onLockBan();
  };

  const hover = (id) => {
    const s = view;
    if (!s) return;
    if (s.phase === 'ban') {
      hoverBan(id);
      return;
    }
    if (s.phase !== 'select') return;
    const me = meRow(s);
    if (!me || me.locked || !isChampionId(id)) return;
    if (isBannedChamp(s, id)) {
      say(`${CHAMPIONS[id]?.name || id} was banned`, true);
      return;
    }
    if (takenByTeammate(s, id)) {
      say('A teammate already has that champion', true);
      return;
    }
    if (lockedByEnemy(s, id)) {
      say(`${CHAMPIONS[id]?.name || id} is locked by the enemy team (Draft mode)`, true);
      return;
    }
    local = { champ: id, at: Date.now() };
    AudioManager.uiClick?.();
    sendPick(id);
    render();
  };

  const lock = () => {
    const s = view;
    if (!s) return;
    if (s.phase === 'ban') {
      lockBan();
      return;
    }
    if (s.phase !== 'select') return;
    const me = meRow(s);
    const c = myChamp(s);
    if (!me || me.locked || !isChampionId(c)) return;
    if (isBannedChamp(s, c)) {
      say(`${CHAMPIONS[c]?.name || c} was banned`, true);
      return;
    }
    if (takenByTeammate(s, c)) {
      say('A teammate already has that champion', true);
      return;
    }
    if (lockedByEnemy(s, c)) {
      say(`${CHAMPIONS[c]?.name || c} is locked by the enemy team (Draft mode)`, true);
      return;
    }
    AudioManager.uiClick?.();
    if (c !== me.champ) {
      // Server must echo hover before accepting lock.
      want = { champ: c, at: Date.now() };
      sendPick(c);
      render();
      return;
    }
    if (typeof onLock === 'function') onLock();
  };

  const pickRole = (rawRole) => {
    const s = view;
    if (!s || (s.phase !== 'ban' && s.phase !== 'select') || !meRow(s)) return;
    const norm = normalizeRole(rawRole);
    const cur = mySelectedRole(s);
    const next = norm && norm === cur ? '' : norm;
    localRole = { role: next, at: Date.now() };
    try { SaveManager.setPreferredRole?.(next); } catch (_) { /* ignore */ }
    AudioManager.uiClick?.();
    if (typeof onRole === 'function') onRole(next);
    render();
  };

  const randomPick = () => {
    const s = view;
    if (!s) return;
    if (s.phase === 'ban') {
      const info = myBanSeatInfo(s);
      if (!info || info.seat.locked) return;
      const cur = myBanChamp(s);
      let pool = visible().filter((id) => !teammateLockedBan(s, id) && id !== cur);
      if (!pool.length) pool = ORDER.filter((id) => !teammateLockedBan(s, id) && id !== cur);
      if (!pool.length) return;
      const pickId = pool[Math.floor(Math.random() * pool.length)];
      hoverBan(pickId);
      const card = cardMap.get(pickId);
      if (card && !card.hidden) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    if (s.phase !== 'select') return;
    const me = meRow(s);
    if (!me || me.locked) return;
    const cur = myChamp(s);
    let pool = visible().filter((id) => !isUnavailablePick(s, id) && id !== cur);
    if (!pool.length) pool = ORDER.filter((id) => !isUnavailablePick(s, id) && id !== cur);
    if (!pool.length) return;
    const pickId = pool[Math.floor(Math.random() * pool.length)];
    hover(pickId);
    const card = cardMap.get(pickId);
    if (card && !card.hidden) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  const step = (dir) => {
    const s = view;
    if (!s || (s.phase !== 'ban' && s.phase !== 'select')) return;
    const list = visible();
    if (!list.length) return;
    const cur = s.phase === 'ban' ? myBanChamp(s) : myChamp(s);
    const blocked = (id) => (s.phase === 'ban' ? teammateLockedBan(s, id) : isUnavailablePick(s, id));
    const i = Math.max(0, list.indexOf(cur));
    for (let k = 1; k <= list.length; k++) {
      const id = list[(i + dir * k + list.length * k) % list.length];
      if (!blocked(id)) {
        hover(id);
        const card = cardMap.get(id);
        if (card) card.scrollIntoView({ block: 'nearest' });
        return;
      }
    }
  };

  // ---- Summoner spell picker logic ----
  function updateSpellButtons() {
    const dId = isSpellId(spellSel[0]) ? spellSel[0] : DEFAULT_SPELLS[0];
    const fId = isSpellId(spellSel[1]) ? spellSel[1] : DEFAULT_SPELLS[1];
    const dSp = SPELLS[dId];
    const fSp = SPELLS[fId];
    setHtml(els.spDIc, spellIconHtml(dId, 30));
    setText(els.spDNm, dSp.name);
    setText(els.spDCd, `${dSp.cd}s`);
    setHtml(els.spFIc, spellIconHtml(fId, 30));
    setText(els.spFNm, fSp.name);
    setText(els.spFCd, `${fSp.cd}s`);

    els.spD.classList.toggle('is-open', popOpen && popSlot === 0);
    els.spF.classList.toggle('is-open', popOpen && popSlot === 1);
    els.spD.setAttribute('aria-expanded', String(popOpen && popSlot === 0));
    els.spF.setAttribute('aria-expanded', String(popOpen && popSlot === 1));

    const champDef = prevChamp && CHAMPIONS[prevChamp] ? CHAMPIONS[prevChamp] : null;
    const recPair = (champDef && ROLE_SPELLS[champDef.lane]) || DEFAULT_SPELLS;
    els.spRec.title = `Apply recommended ${champDef ? champDef.lane.toUpperCase() : 'default'} spells: ${SPELLS[recPair[0]].name} + ${SPELLS[recPair[1]].name}`;
  }

  function updateSpellPopover() {
    setHidden(els.spPop, !popOpen);
    if (!popOpen) return;
    setText(els.spPopTitle, `SELECT SPELL [${popSlot === 0 ? 'D' : 'F'}]`);
    const curId = spellSel[popSlot];
    const otherId = spellSel[1 - popSlot];
    const champDef = prevChamp && CHAMPIONS[prevChamp] ? CHAMPIONS[prevChamp] : null;
    const recList = champDef && ROLE_SPELLS[champDef.lane] ? ROLE_SPELLS[champDef.lane] : DEFAULT_SPELLS;

    for (const id of SPELL_IDS) {
      const btn = spellOptEls.get(id);
      if (!btn) continue;
      btn.classList.toggle('is-active', id === curId);
      btn.classList.toggle('is-other', id === otherId);
      btn.classList.toggle('is-rec', recList.includes(id));
    }
  }

  function closePopover() {
    if (!popOpen) return;
    popOpen = false;
    updateSpellButtons();
    updateSpellPopover();
  }

  function togglePopover(slotIdx) {
    if (popOpen && popSlot === slotIdx) {
      closePopover();
    } else {
      popOpen = true;
      popSlot = slotIdx;
      updateSpellButtons();
      updateSpellPopover();
    }
    AudioManager.uiClick?.();
  }

  function commitSpells(d, f) {
    if (!validSpellPair(d, f)) return;
    spellSel = [d, f];
    lastSpellEditAt = Date.now();
    saveStoredSpells(spellSel);
    if (onSpells) onSpells(d, f);
    AudioManager.uiClick?.();
    updateSpellButtons();
    if (popOpen) updateSpellPopover();
    if (view) renderTeamColumns(view);
  }

  function pickSpell(id) {
    if (!isSpellId(id)) return;
    const cur = spellSel[popSlot];
    const other = spellSel[1 - popSlot];
    if (id === cur) {
      AudioManager.uiClick?.();
      closePopover();
      return;
    }
    if (id === other) {
      commitSpells(spellSel[1], spellSel[0]);
    } else if (popSlot === 0) {
      commitSpells(id, spellSel[1]);
    } else {
      commitSpells(spellSel[0], id);
    }
    closePopover();
  }

  // ---- Skill inspector ----
  function renderSkillStrip(champId) {
    const d = champId && CHAMPIONS[champId] ? CHAMPIONS[champId] : null;
    setHidden(els.skills, !d);
    if (!d) return;

    if (champId !== prevSkillChamp) {
      prevSkillChamp = champId;
      els.skKeys.querySelectorAll('.bscs-sk-btn').forEach((btn) => {
        const slot = btn.dataset.sk;
        btn.innerHTML = `${skillIconHtml(champId, slot, d.skills?.[slot], 38)}<span class="bscs-sk-kbd">${slot.toUpperCase()}</span>`;
      });
    }

    const key = `${champId}|${activeSkill}`;
    if (key === prevSkillKey) return;
    prevSkillKey = key;

    const sk = d.skills?.[activeSkill] || d.skills?.q;
    els.skKeys.querySelectorAll('.bscs-sk-btn').forEach((btn) => {
      btn.classList.toggle('on', btn.dataset.sk === activeSkill);
    });
    if (!sk) return;

    const localizedName = tText(`skillName.${champId}.${activeSkill}`, sk.name || activeSkill.toUpperCase());
    const localizedDesc = tText(`skill.${champId}.${activeSkill}`, sk.desc || '');
    const cdTxt = Number.isFinite(sk.cd) ? `${sk.cd}s CD` : '';
    const mpTxt = sk.mana > 0 ? `${sk.mana} MP` : 'NO COST';

    setText(els.skName, `${activeSkill.toUpperCase()} - ${localizedName}`);
    setText(els.skCd, cdTxt);
    setText(els.skMp, mpTxt);
    setText(els.skDesc, localizedDesc);
    els.skDesc.title = localizedDesc;
  }

  function selectSkill(slot, playAudio = false) {
    if (!SKILL_SLOTS.includes(slot)) return;
    const changed = activeSkill !== slot;
    activeSkill = slot;
    if (prevChamp) renderSkillStrip(prevChamp);
    if (changed || playAudio) stage.triggerPose(slot);
    if (playAudio) AudioManager.uiClick?.();
  }

  // ---- Hero identity overlay ----
  function renderHeroOverlay(champId) {
    const d = champId && CHAMPIONS[champId] ? CHAMPIONS[champId] : null;
    setHidden(els.hero, !d);
    if (!d) return;
    if (champId === prevHeroKey) return;
    prevHeroKey = champId;

    setText(els.heroName, d.name || champId);
    setText(els.heroTitle, d.title || '');
    setHtml(els.heroRole, `${laneIconHtml(d.lane, 12)}<span>${esc(d.role || '')}${d.lane ? ' / ' + esc(d.lane) : ''}</span>`);
    setText(els.heroRange, d.ranged ? 'RANGED' : 'MELEE');

    const diff = Math.max(1, Math.min(3, Math.round(d.difficulty || 1)));
    let diffHtml = '<span>DIFF</span>';
    for (let i = 1; i <= 3; i++) diffHtml += `<i class="${i <= diff ? 'on' : ''}"></i>`;
    setHtml(els.heroDiff, diffHtml);

    const b = d.base || {};
    const hp = Math.round(b.hp || 0);
    const dmg = Math.round(Math.max(b.ad || 0, b.ap || 0));
    const rng = Math.round(b.range || 0);
    const spd = Math.round(b.ms || 0);

    els.stHpBar.style.width = `${normPct(hp, 440, 700)}%`;
    els.stDmgBar.style.width = `${normPct(dmg, 36, 70)}%`;
    els.stRngBar.style.width = `${normPct(rng, 80, 540)}%`;
    els.stSpdBar.style.width = `${normPct(spd, 315, 360)}%`;

    setText(els.stHpVal, String(hp));
    setText(els.stDmgVal, String(dmg));
    setText(els.stRngVal, String(rng));
    setText(els.stSpdVal, String(spd));
    setText(els.heroBlurb, d.blurb || '');
  }

  // ---- Ban strip (Ban phase + Select phase banned bar) ----
  function renderBanBar(s) {
    const banning = s.phase === 'ban';
    const draft = getDraft(s);
    const bannedSet = getBannedSet(s);
    const show = (banning || s.phase === 'select') && (banning || isDraftModeActive(s) || bannedSet.size > 0);
    setHidden(els.banBar, !show);
    if (!show) return;

    const isSpec = !meRow(s);
    const allyTeam = isSpec ? 'blue' : myTeam(s);
    const enemyTeam = allyTeam === 'blue' ? 'red' : 'blue';
    const allyInfo = TEAM_INFO[allyTeam] || TEAM_INFO.blue;
    const enemyInfo = TEAM_INFO[enemyTeam] || TEAM_INFO.red;
    const curMyBan = banning ? myBanChamp(s) : '';

    const buildTeamSlots = (team, isAllySide) => {
      const seats = draft.banSeats[team] || [];
      const slots = [];
      for (let i = 0; i < BAN_SLOTS_PER_TEAM; i++) {
        const seat = seats[i] || null;
        if (seat) {
          const isMeSeat = !isSpec && seat.sid === myId;
          const rawChamp = isMeSeat && banning ? curMyBan : (isChampionId(seat.champ) ? seat.champ : '');
          const reveal = isAllySide || isSpec || seat.locked || !banning;
          const shown = reveal && isChampionId(rawChamp) ? rawChamp : '';
          slots.push({
            shown,
            locked: !!seat.locked,
            isMe: isMeSeat && banning,
            pending: banning && !seat.locked,
            who: seat.name || '',
            hiddenEnemy: banning && !reveal && !seat.locked,
          });
        } else {
          slots.push({ shown: '', locked: !banning, isMe: false, pending: false, who: '', hiddenEnemy: false });
        }
      }
      return slots;
    };

    let allyBans = buildTeamSlots(allyTeam, true);
    let enemyBans = buildTeamSlots(enemyTeam, false);

    // Fallback when snap only provides finalized `draft.banned` array without per-team `banSeats`.
    if (!banning && !draft.banSeats.blue.length && !draft.banSeats.red.length && bannedSet.size > 0) {
      const list = [...bannedSet];
      allyBans = Array.from({ length: BAN_SLOTS_PER_TEAM }, (_, i) => ({
        shown: list[i] || '', locked: true, isMe: false, pending: false, who: '', hiddenEnemy: false,
      }));
      enemyBans = Array.from({ length: BAN_SLOTS_PER_TEAM }, (_, i) => ({
        shown: list[BAN_SLOTS_PER_TEAM + i] || '', locked: true, isMe: false, pending: false, who: '', hiddenEnemy: false,
      }));
    }

    const key = JSON.stringify([s.phase, allyTeam, isSpec, bannedSet.size, allyBans, enemyBans]);
    if (key === prevBanBarKey) return;
    prevBanBarKey = key;

    els.bansAllyLbl.style.color = allyInfo.css;
    els.bansEnemyLbl.style.color = enemyInfo.css;
    setText(els.bansAllyLbl, `${(allyInfo.name || allyTeam).toUpperCase()} BANS`);
    setText(els.bansEnemyLbl, `${(enemyInfo.name || enemyTeam).toUpperCase()} BANS`);

    const renderTray = (list, accent) => list.map((slot) => {
      const d = slot.shown ? CHAMPIONS[slot.shown] : null;
      const cls = [
        'bscs-ban-slot',
        slot.isMe ? 'is-me' : '',
        slot.locked && d ? 'is-locked' : '',
        !slot.locked && d ? 'is-hover' : '',
        !d && !slot.pending ? 'is-empty' : '',
      ].filter(Boolean).join(' ');
      const title = d
        ? `${d.name}${slot.locked ? ' (BANNED)' : ' (Ban hover)'}${slot.who ? ' - ' + slot.who : ''}`
        : (slot.hiddenEnemy ? 'Enemy banning...' : (slot.pending ? `${slot.who || 'Player'} choosing ban...` : 'No ban'));
      const crest = d
        ? `<span class="bscs-ban-crest">${champCrestSvg(slot.shown, 28)}</span>`
        : `<span class="bscs-ban-crest">${mysteryCrestSvg(28, accent)}</span>`;
      const overlay = d && slot.locked
        ? `<span class="bscs-ban-slash">${banSlashSvg(18)}</span>`
        : (slot.pending ? '<span class="bscs-ban-dot"></span>' : '');
      return `<div class="${cls}" title="${esc(title)}">${crest}${overlay}</div>`;
    }).join('');

    setHtml(els.bansAlly, renderTray(allyBans, allyInfo.css));
    setHtml(els.bansEnemy, renderTray(enemyBans, enemyInfo.css));

    els.banMid.classList.toggle('is-done', !banning);
    const midLabel = banning
      ? (isSpec ? 'BAN PHASE // LIVE DRAFT BANS' : 'BAN PHASE // SELECT CHAMPION TO BAN')
      : `BANNED (${bannedSet.size})`;
    setText(els.banMidTxt, midLabel);
  }

  // ---- Role selector bar ----
  function renderRoleBar(s) {
    const cur = mySelectedRole(s);
    const key = `${cur}|${s.phase}`;
    if (key === prevRoleBarKey) return;
    prevRoleBarKey = key;

    els.rolePills.querySelectorAll('.bscs-role-btn').forEach((btn) => {
      const on = btn.dataset.role === cur;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    setText(els.roleHint, cur ? `Preferred: ${cur.toUpperCase()}` : 'Auto lane');
  }

  // ---- Team composition warning pills ----
  function renderCompWarnings(s, curChamp) {
    if (!s || s.phase !== 'select' || !meRow(s)) {
      if (prevCompWarnKey !== '') {
        prevCompWarnKey = '';
        setHtml(els.compWarns, '');
      }
      setHidden(els.compWarns, true);
      return;
    }
    const team = myTeam(s);
    const draft = getDraft(s);
    const allies = s.rows.filter((r) => r.team === team);
    const picks = [];
    const roleCounts = new Map();
    for (const r of allies) {
      const isMe = r.id === myId;
      const cid = isMe ? curChamp : r.champ;
      const meta = isChampionId(cid) ? CHAMP_COMP_META[cid] : null;
      if (meta) picks.push(meta);
      const explicitRole = isMe ? mySelectedRole(s) : (draft?.roles?.[r.id] || normalizeRole(r.role) || '');
      const effRole = explicitRole || (meta ? meta.lane : '');
      if (effRole) roleCounts.set(effRole, (roleCounts.get(effRole) || 0) + 1);
    }

    const warns = [];
    for (const [role, count] of roleCounts.entries()) {
      if (count >= 2) {
        warns.push({
          cls: 'is-dup',
          label: `DUPLICATE ROLE: ${role.toUpperCase()}`,
          tip: `${count} teammates overlap on ${role.toUpperCase()}`,
        });
        break;
      }
    }
    if (picks.length >= 3) {
      let rangedCount = 0;
      let frontlineCount = 0;
      let physCount = 0;
      let magicCount = 0;
      for (const m of picks) {
        if (m.ranged) rangedCount += 1;
        if (m.isFrontline) frontlineCount += 1;
        if (m.dmgKind === 'magic') magicCount += 1;
        else physCount += 1;
      }
      if (rangedCount === 0) {
        warns.push({
          cls: '',
          label: 'ALL MELEE',
          tip: 'No ranged champions on team - siege and waveclear may struggle',
        });
      }
      if (frontlineCount === 0) {
        warns.push({
          cls: '',
          label: 'NO FRONTLINE',
          tip: 'No Tank, Warden, Vanguard, or Fighter to absorb engage',
        });
      }
      if (physCount >= 4 || (picks.length >= 3 && physCount === picks.length)) {
        warns.push({
          cls: 'is-skew',
          label: 'HEAVY PHYSICAL',
          tip: 'Mostly physical damage - enemy Armor will counter your team',
        });
      } else if (magicCount >= 4 || (picks.length >= 3 && magicCount === picks.length)) {
        warns.push({
          cls: 'is-skew',
          label: 'HEAVY MAGIC',
          tip: 'Mostly magic damage - enemy Magic Resist will counter your team',
        });
      }
    }

    const shown = warns.slice(0, 3);
    const key = shown.map((w) => `${w.cls}:${w.label}`).join('|');
    if (key !== prevCompWarnKey) {
      prevCompWarnKey = key;
      const html = shown.map((w) => (
        `<span class="bscs-comp-pill${w.cls ? ` ${w.cls}` : ''}" title="${esc(w.tip)}">${resizeSvg(UI_ICONS.warn, 11)}<span>${esc(w.label)}</span></span>`
      )).join('');
      setHtml(els.compWarns, html);
    }
    setHidden(els.compWarns, shown.length === 0);
  }

  // ---- Team columns (dirty-checked per slot) ----
  function renderSlot(el, cache, idx, r, isAlly, isMe, champOverride, revealAll = false, draft = null, phase = 'select') {
    const banning = phase === 'ban';
    const rawChamp = banning ? (r ? r.champ : '') : (isMe ? champOverride : (r ? r.champ : ''));
    const revealed = !banning && !!r && isChampionId(rawChamp) && (isAlly || r.locked || revealAll);
    const d = revealed ? CHAMPIONS[rawChamp] : null;
    const spD = isMe ? spellSel[0] : (revealed && isSpellId(r.spellD) ? r.spellD : '');
    const spF = isMe ? spellSel[1] : (revealed && isSpellId(r.spellF) ? r.spellF : '');
    const hovering = !banning && !!r && !r.locked && isChampionId(r.champ);
    const name = r ? (r.name || r.id) : 'Open Slot';
    const isBot = !!r?.isBot;
    const locked = !banning && !!r?.locked;

    let roleTag = '';
    if (r) {
      if (isMe) roleTag = mySelectedRole(view);
      else if (isAlly || revealAll || locked) roleTag = (draft?.roles?.[r.id] || normalizeRole(r.role) || (d ? normalizeRole(d.lane) : ''));
    }

    const sig = `${phase}|${isAlly ? 1 : 0}|${isMe ? 1 : 0}|${revealAll ? 1 : 0}|${locked ? 1 : 0}|${hovering ? 1 : 0}|${revealed ? rawChamp : ''}|${name}|${isBot ? 1 : 0}|${spD}|${spF}|${roleTag}`;
    if (cache[idx] === sig) return;
    cache[idx] = sig;

    el.classList.toggle('is-me', isMe);
    el.classList.toggle('is-locked', locked);

    const crest = d
      ? champCrestSvg(rawChamp, 38)
      : mysteryCrestSvg(38, isAlly ? '#2c5a74' : '#63333d');
    const champLabel = d
      ? d.name
      : (banning ? 'Banning...' : (hovering && !isAlly && !revealAll ? 'Hovering...' : 'Picking...'));
    const statusIcon = locked
      ? resizeSvg(UI_ICONS.lock, 13)
      : (!banning && (hovering || (isMe && isChampionId(champOverride))) ? '<span class="hover-dot"></span>' : '');

    const roleHtml = roleTag
      ? `<span class="bscs-role-badge" style="--rc:${ROLE_COLORS[roleTag] || '#0ac8b9'}">${roleIconHtml(roleTag, 11)}<span>${roleTag.toUpperCase()}</span></span>`
      : '';
    const tagHtml = isMe
      ? '<span class="bscs-you-tag">YOU</span>'
      : (isBot ? `<span class="bscs-bot-tag">${resizeSvg(UI_ICONS.bot, 10)}BOT</span>` : '');

    const spHtml = `<div class="bscs-slot-spells">`
      + `<span class="bscs-mini-sp${spD ? '' : ' empty'}">${spD ? spellIconHtml(spD, 18) : ''}</span>`
      + `<span class="bscs-mini-sp${spF ? '' : ' empty'}">${spF ? spellIconHtml(spF, 18) : ''}</span>`
      + `</div>`;

    el.innerHTML = `<div class="bscs-slot-crest">${crest}</div>`
      + `<div class="bscs-slot-body">`
      + `<div class="bscs-slot-top"><span class="bscs-slot-champ${d ? '' : ' is-dim'}">${esc(champLabel)}</span><span class="bscs-slot-st">${statusIcon}</span></div>`
      + `<div class="bscs-slot-sub"><span class="bscs-slot-player">${esc(name)}</span>${roleHtml}${tagHtml}</div>`
      + `</div>`
      + spHtml;
  }

  function renderTeamColumns(s) {
    const isSpec = !meRow(s);
    const team = isSpec ? 'blue' : myTeam(s);
    const enemy = team === 'blue' ? 'red' : 'blue';
    const mine = s.rows.filter((r) => r.team === team);
    const theirs = s.rows.filter((r) => r.team !== team);
    const curChamp = myChamp(s);
    const draft = getDraft(s);

    const allyInfo = TEAM_INFO[team] || TEAM_INFO.blue;
    const enemyInfo = TEAM_INFO[enemy] || TEAM_INFO.red;
    els.allyCol.style.borderTopColor = allyInfo.css;
    els.enemyCol.style.borderTopColor = enemyInfo.css;
    els.allyTitle.style.color = allyInfo.css;
    els.enemyTitle.style.color = enemyInfo.css;
    setText(els.allyTitle, isSpec ? `${allyInfo.name || team}` : `${allyInfo.name || team} (YOU)`);
    setText(els.enemyTitle, `${enemyInfo.name || enemy}`);
    setText(els.allyCount, `${mine.filter((r) => r.locked).length}/${mine.length || TEAM_SIZE}`);
    setText(els.enemyCount, `${theirs.filter((r) => r.locked).length}/${theirs.length || TEAM_SIZE}`);

    for (let i = 0; i < TEAM_SIZE; i++) {
      const r = mine[i] || null;
      renderSlot(allySlots[i], allySlotCache, i, r, true, !isSpec && !!r && r.id === myId, curChamp, isSpec, draft, s.phase);
    }
    for (let i = 0; i < TEAM_SIZE; i++) {
      const r = theirs[i] || null;
      renderSlot(enemySlots[i], enemySlotCache, i, r, false, false, '', isSpec, draft, s.phase);
    }
  }

  // ---- Roster grid filtering & state patching (NEVER rebuilds DOM / NEVER resets scrollTop) ----
  function renderGridFilters() {
    const fKey = `${filter}|${searchQuery}`;
    if (fKey === prevFilterKey) return;
    prevFilterKey = fKey;

    els.lanes.querySelectorAll('.bscs-lane-btn').forEach((btn) => {
      btn.classList.toggle('on', btn.dataset.f === filter);
    });
    setHidden(els.searchClr, !searchQuery);

    const qText = searchQuery.trim().toLowerCase();
    let shown = 0;
    for (const id of ORDER) {
      const match = (filter === 'all' || CHAMPIONS[id].lane === filter)
        && (!qText || cardSearchIndex.get(id).includes(qText));
      const card = cardMap.get(id);
      if (card) card.hidden = !match;
      if (match) shown += 1;
    }
    setHidden(els.empty, shown > 0);
  }

  function renderGridStates(s, champ, locked) {
    const banning = s.phase === 'ban';
    const team = myTeam(s);
    const draft = getDraft(s);
    const isDraft = isDraftModeActive(s);

    if (banning) {
      const banInfo = myBanSeatInfo(s);
      const myLocked = !banInfo || !!banInfo.seat.locked;
      const myTarget = myBanChamp(s);
      const allyLockedBans = (draft.banSeats[team] || [])
        .filter((x) => x && x.sid !== myId && x.locked && isChampionId(x.champ))
        .map((x) => x.champ);
      const allyBanSet = new Set(allyLockedBans);
      const key = `ban|${myTarget}|${myLocked ? 1 : 0}|${banInfo ? 1 : 0}|${allyLockedBans.sort().join(',')}`;
      if (key === prevGridStateKey) return;
      prevGridStateKey = key;

      for (const id of ORDER) {
        const card = cardMap.get(id);
        if (!card) continue;
        const isBanned = allyBanSet.has(id);
        const isBanHover = !isBanned && !!banInfo && !myLocked && id === myTarget;
        const isBanLocked = !isBanned && !!banInfo && myLocked && id === myTarget;
        const isOff = !isBanned && myLocked && id !== myTarget;
        card.classList.toggle('banned', isBanned);
        card.classList.toggle('taken', false);
        card.classList.toggle('enemy-locked', false);
        card.classList.toggle('mine', false);
        card.classList.toggle('locked', false);
        card.classList.toggle('ban-hover', isBanHover);
        card.classList.toggle('ban-locked', isBanLocked);
        card.classList.toggle('off', isOff);
        card.title = isBanned ? `${CHAMPIONS[id].name} - Already banned by teammate` : cardBaseTitle.get(id);
        card.setAttribute('aria-pressed', String(isBanHover || isBanLocked));
        card.setAttribute('aria-disabled', String(isBanned || isOff));
      }
      return;
    }

    const bannedSet = getBannedSet(s);
    const takenIds = s.rows
      .filter((r) => r.id !== myId && r.team === team && isChampionId(r.champ))
      .map((r) => r.champ);
    const takenSet = new Set(takenIds);
    const enemyLockedIds = isDraft
      ? s.rows.filter((r) => r.team !== team && r.locked && isChampionId(r.champ)).map((r) => r.champ)
      : [];
    const enemyLockedSet = new Set(enemyLockedIds);
    const key = `sel|${isDraft ? 1 : 0}|${champ}|${locked ? 1 : 0}|${[...bannedSet].sort().join(',')}|${takenIds.sort().join(',')}|${enemyLockedIds.sort().join(',')}`;
    if (key === prevGridStateKey) return;
    prevGridStateKey = key;

    for (const id of ORDER) {
      const card = cardMap.get(id);
      if (!card) continue;
      const isBanned = bannedSet.has(id);
      const isTaken = !isBanned && takenSet.has(id);
      const isEnemyLocked = !isBanned && !isTaken && enemyLockedSet.has(id);
      const unavailable = isBanned || isTaken || isEnemyLocked;
      const isMine = !unavailable && id === champ && !locked;
      const isLocked = !unavailable && id === champ && locked;
      const isOff = !unavailable && locked && id !== champ;
      card.classList.toggle('banned', isBanned);
      card.classList.toggle('taken', isTaken);
      card.classList.toggle('enemy-locked', isEnemyLocked);
      card.classList.toggle('mine', isMine);
      card.classList.toggle('locked', isLocked);
      card.classList.toggle('ban-hover', false);
      card.classList.toggle('ban-locked', false);
      card.classList.toggle('off', isOff);
      card.title = isBanned
        ? `${CHAMPIONS[id].name} - BANNED`
        : (isEnemyLocked
          ? `${CHAMPIONS[id].name} - Locked by enemy team (Draft mode)`
          : cardBaseTitle.get(id));
      card.setAttribute('aria-pressed', String(isMine || isLocked));
      card.setAttribute('aria-disabled', String(unavailable || isOff));
    }
  }

  // ---- Status line & header ----
  function renderStatus() {
    const s = view;
    if (!s) return;
    const banning = s.phase === 'ban';
    const picking = s.phase === 'select';
    const me = meRow(s);
    const locked = !!me?.locked;
    const total = s.rows.length || TEAM_SIZE * 2;
    const lockedN = s.rows.filter((r) => r.locked).length;
    const hasFlash = flash && Date.now() - flashAt < 2500;

    let text = '';
    if (hasFlash) {
      text = flash;
    } else if (banning) {
      const draft = getDraft(s);
      const allSeats = [...draft.banSeats.blue, ...draft.banSeats.red];
      const lockedBans = allSeats.filter((x) => x.locked).length;
      const banInfo = myBanSeatInfo(s);
      if (!me) {
        text = `Watching Ban Phase (${lockedBans}/${allSeats.length || BAN_SLOTS_PER_TEAM * 2} bans locked)`;
      } else if (!banInfo) {
        text = 'Waiting for teammates to finalize bans... (you may pick role & spells)';
      } else if (banInfo.seat.locked) {
        const bName = CHAMPIONS[banInfo.seat.champ]?.name;
        text = bName
          ? `Ban locked (${bName}) - waiting for remaining bans (${lockedBans}/${allSeats.length})`
          : `Ban locked - waiting for remaining bans (${lockedBans}/${allSeats.length})`;
      } else {
        text = 'BAN PHASE // Select a champion to ban, then click LOCK BAN';
      }
    } else if (!me) {
      text = picking
        ? `Watching live 5v5 draft (${lockedN}/${total} locked)`
        : 'All champions locked - connecting spectator camera...';
    } else if (picking) {
      text = locked
        ? `Locked in - waiting for teammates (${lockedN}/${total})`
        : (isDraftModeActive(s)
          ? 'Draft Pick (no mirror picks) - select champion, role & spells, then LOCK IN'
          : 'Select your champion, configure role & D / F spells, then LOCK IN');
    } else {
      text = 'All champions locked - initializing arena...';
    }
    setText(els.msg, text);
    els.msg.classList.toggle('is-err', !!(hasFlash && flashErr));
  }

  // ---- 5v5 Matchup Loading Screen ----
  function renderMatchupCard(el, cache, idx, r, draft = null) {
    const isMe = !!r && r.id === myId;
    const cid = r && isChampionId(r.champ) ? r.champ : '';
    const d = cid ? CHAMPIONS[cid] : null;
    const spD = isMe ? spellSel[0] : (r && isSpellId(r.spellD) ? r.spellD : '');
    const spF = isMe ? spellSel[1] : (r && isSpellId(r.spellF) ? r.spellF : '');
    const pname = r ? (r.name || r.id) : 'Bot';
    const isBot = !!r?.isBot;
    const roleTag = r ? (draft?.roles?.[r.id] || normalizeRole(r.role) || (d ? normalizeRole(d.lane) : '')) : '';

    const sig = `${isMe ? 1 : 0}|${cid}|${pname}|${isBot ? 1 : 0}|${spD}|${spF}|${roleTag}`;
    if (cache[idx] === sig) return;
    cache[idx] = sig;

    el.classList.toggle('is-me', isMe);
    const crest = d ? champCrestSvg(cid, 58) : mysteryCrestSvg(58);
    const roleHtml = roleTag
      ? `<span class="bscs-role-badge" style="--rc:${ROLE_COLORS[roleTag] || '#0ac8b9'}">${roleIconHtml(roleTag, 11)}<span>${roleTag.toUpperCase()}</span></span>`
      : (d ? `${laneIconHtml(d.lane, 12)}<span>${esc(d.role || '')}${d.lane ? ' / ' + esc(d.lane) : ''}</span>` : '<span>READY</span>');
    const tag = isMe
      ? '<span class="bscs-you-tag">YOU</span>'
      : (isBot ? `<span class="bscs-bot-tag">${resizeSvg(UI_ICONS.bot, 10)}BOT</span>` : '');

    el.innerHTML = `${crest}`
      + `<div class="bscs-mcard-cname">${esc(d ? d.name : 'Unknown')}</div>`
      + `<div class="bscs-mcard-role">${roleHtml}</div>`
      + `<div class="bscs-mcard-pname">${esc(pname)} ${tag}</div>`
      + `<div class="bscs-mcard-sps">`
      + `<span class="bscs-mini-sp${spD ? '' : ' empty'}">${spD ? spellIconHtml(spD, 18) : ''}</span>`
      + `<span class="bscs-mini-sp${spF ? '' : ' empty'}">${spF ? spellIconHtml(spF, 18) : ''}</span>`
      + `</div>`;
  }

  function renderLoadingScreen(s) {
    const draft = getDraft(s);
    const blues = s.rows.filter((r) => r.team === 'blue');
    const reds = s.rows.filter((r) => r.team === 'red');
    for (let i = 0; i < TEAM_SIZE; i++) renderMatchupCard(loadBlueCards[i], loadBlueCache, i, blues[i] || null, draft);
    for (let i = 0; i < TEAM_SIZE; i++) renderMatchupCard(loadRedCards[i], loadRedCache, i, reds[i] || null, draft);

    const rem = Math.max(0, Math.min(loadingTotalMs, (s.loadingEndsAt || 0) - s.now));
    const frac = 1 - rem / Math.max(1, loadingTotalMs);
    const pct = Math.max(3, Math.min(100, Math.round(frac * 100)));
    els.loadFill.style.width = `${pct}%`;
    setText(els.loadPct, `${pct}%`);

    const nowMs = Date.now();
    if (nowMs - lastTipSwapAt > 3600) {
      lastTipSwapAt = nowMs;
      loadingTipIdx = (loadingTipIdx + 1) % LOADING_TIPS.length;
      setText(els.loadTip, LOADING_TIPS[loadingTipIdx]);
    }
  }

  // ---- Main surgical render ----
  function render() {
    const s = view;
    if (!s) return;

    const me = meRow(s);
    const isSpec = !me;
    const banning = s.phase === 'ban';
    const picking = s.phase === 'select';
    const inWorkspace = banning || picking;
    const draft = getDraft(s);
    const banInfo = banning ? myBanSeatInfo(s) : null;
    const banLocked = !!banInfo?.seat?.locked;
    const champ = banning ? myBanChamp(s) : myChamp(s);
    const locked = !!me?.locked;
    const hat = banning ? '' : (me?.hat || '');
    const total = s.rows.length || TEAM_SIZE * 2;
    const lockedN = s.rows.filter((r) => r.locked).length;

    root.classList.toggle('is-spectator', isSpec);
    root.classList.toggle('is-ban-phase', banning);
    if (isSpec && popOpen) closePopover();

    // Phase transitions
    if (s.phase !== prevPhase) {
      prevPhase = s.phase;
      local = null;
      localBan = null;
      want = null;
      wantBan = null;
      prevGridStateKey = '';
      prevBanBarKey = '';
      prevCompWarnKey = '';
      lastTickSec = -1;
      if (banning) {
        const initBanRem = Math.max(1000, (draft.banEndsAt || 0) - s.now);
        banTotalMs = Math.min(BAN_MS, Math.max(5000, initBanRem));
      } else if (picking) {
        const initRem = Math.max(1000, (s.selectEndsAt || 0) - s.now);
        selectTotalMs = Math.min(SELECT_MS, Math.max(5000, initRem));
      } else {
        closePopover();
        const initLoad = Math.max(1000, (s.loadingEndsAt || 0) - s.now);
        loadingTotalMs = Math.max(LOADING_MS, initLoad);
        lastTipSwapAt = Date.now();
      }
    }

    // Sync local spells from server/draft only when no recent local edit is pending.
    if (me && Date.now() - lastSpellEditAt >= SPELL_EDIT_HOLD_MS && validSpellPair(me.spellD, me.spellF)) {
      if (spellSel[0] !== me.spellD || spellSel[1] !== me.spellF) {
        spellSel = [me.spellD, me.spellF];
        updateSpellButtons();
        if (popOpen) updateSpellPopover();
      }
    }

    // Sync 3D champion stage when hovered/locked champion or hat changes.
    if (champ !== prevChamp || hat !== prevHat) {
      prevChamp = champ;
      prevHat = hat;
      stage.setChampion(champ, hat);
      updateSpellButtons();
      if (popOpen) updateSpellPopover();
    }
    if (picking && locked && !prevLocked) {
      stage.triggerLock();
      if (AudioManager.pickLock) AudioManager.pickLock();
      else AudioManager.combo?.(1);
    }
    if (banning && banLocked && !prevBanLocked) {
      if (AudioManager.banLock) AudioManager.banLock();
      else AudioManager.uiClick?.();
    }
    prevLocked = picking && locked;
    prevBanLocked = banning && banLocked;

    // Header: phase pill, ready counter, countdown digits & rail (in-place patch).
    els.phasePill.classList.toggle('is-spectator', isSpec);
    els.phasePill.classList.toggle('is-ban', !isSpec && banning);
    els.phasePill.classList.toggle('is-locked', !isSpec && picking && locked);
    els.phasePill.classList.toggle('is-loading', !isSpec && !inWorkspace);
    setHidden(els.phaseDot, isSpec);
    setHidden(els.phaseIc, !isSpec);
    if (isSpec) setHtml(els.phaseIc, hudIconHtml('spectate', 14, '#7fe7de'));
    setText(
      els.phaseTxt,
      isSpec
        ? (banning ? 'SPECTATOR VIEW // BAN PHASE' : (picking ? 'SPECTATOR VIEW // LIVE DRAFT' : 'SPECTATOR VIEW // LOADING MATCH'))
        : (banning
          ? (banInfo ? (banLocked ? 'BAN LOCKED' : 'BAN PHASE') : 'BAN PHASE // WAITING')
          : (picking ? (locked ? 'LOCKED IN' : (isDraftModeActive(s) ? 'DRAFT PICK' : 'BLIND PICK')) : 'LOADING MATCH')),
    );

    if (banning) {
      const allSeats = [...draft.banSeats.blue, ...draft.banSeats.red];
      const lockedBans = allSeats.filter((x) => x.locked).length;
      setText(els.readyTxt, `${lockedBans} / ${allSeats.length || BAN_SLOTS_PER_TEAM * 2} BANS`);
    } else {
      setText(els.readyTxt, `${lockedN} / ${total} READY`);
    }

    if (banning) {
      const left = Math.max(0, Math.min(banTotalMs, (draft.banEndsAt || 0) - s.now));
      const urgent = left > 0 && left <= 6000;
      const pct = Math.max(0, Math.min(100, (left / Math.max(1, banTotalMs)) * 100));
      setHidden(els.cd, false);
      setText(els.cd, fmtCountdown(left));
      els.cd.classList.toggle('urgent', urgent);
      els.cdFill.style.width = `${pct.toFixed(1)}%`;
      els.cdFill.classList.toggle('is-ban', true);
      els.cdFill.classList.toggle('urgent', urgent);
      const sec = left > 0 ? Math.ceil(left / 1000) : 0;
      const tickActive = !isSpec && !!banInfo && !banLocked;
      if (tickActive && sec >= 1 && sec <= 10) {
        if (sec !== lastTickSec) {
          lastTickSec = sec;
          if (sec <= 5) AudioManager.timerWarning?.();
          else AudioManager.timerTick?.();
        }
      } else {
        lastTickSec = -1;
      }
    } else if (picking) {
      const left = Math.max(0, Math.min(selectTotalMs, (s.selectEndsAt || 0) - s.now));
      const urgent = left > 0 && left <= 10000;
      const pct = Math.max(0, Math.min(100, (left / Math.max(1, selectTotalMs)) * 100));
      setHidden(els.cd, false);
      setText(els.cd, fmtCountdown(left));
      els.cd.classList.toggle('urgent', urgent);
      els.cdFill.style.width = `${pct.toFixed(1)}%`;
      els.cdFill.classList.toggle('is-ban', false);
      els.cdFill.classList.toggle('urgent', urgent);
      const sec = left > 0 ? Math.ceil(left / 1000) : 0;
      const tickActive = !isSpec && !locked;
      if (tickActive && sec >= 1 && sec <= 10) {
        if (sec !== lastTickSec) {
          lastTickSec = sec;
          if (sec <= 5) AudioManager.timerWarning?.();
          else AudioManager.timerTick?.();
        }
      } else {
        lastTickSec = -1;
      }
    } else {
      lastTickSec = -1;
      setHidden(els.cd, true);
      els.cd.classList.remove('urgent');
      els.cdFill.style.width = '100%';
      els.cdFill.classList.remove('is-ban', 'urgent');
    }

    renderStatus();
    renderBanBar(s);

    // Toggle workspace (ban/select) vs 5v5 matchup loading overlay.
    setHidden(els.draft, !inWorkspace);
    setHidden(els.load, inWorkspace);
    setHidden(els.dock, isSpec);
    setHidden(els.stageHint, isSpec);
    setHidden(els.specCenter, !isSpec);

    if (!inWorkspace) {
      renderLoadingScreen(s);
      return;
    }

    // Patch draft regions surgically.
    renderTeamColumns(s);
    renderHeroOverlay(isSpec ? '' : champ);
    renderSkillStrip(isSpec ? '' : champ);
    if (isSpec) { renderCompWarnings(s, ''); return; }
    renderRoleBar(s);
    renderCompWarnings(s, champ);
    renderGridFilters();
    renderGridStates(s, champ, locked);

    // Random + Lock In / Lock Ban controls
    if (banning) {
      const canBan = !!banInfo && !banLocked;
      els.randBtn.disabled = !canBan;
      els.lockBtn.disabled = !canBan || !isChampionId(champ) || teammateLockedBan(s, champ);
      els.lockBtn.classList.toggle('is-ban', true);
      els.lockBtn.classList.toggle('is-locked', banLocked);
      setHtml(els.lockIc, banLocked ? resizeSvg(UI_ICONS.check, 17) : banSlashSvg(16));
      setText(els.lockTxt, !banInfo ? 'WAITING BANS' : (banLocked ? 'BAN LOCKED' : 'LOCK BAN'));
      setHidden(els.lockKbd, !canBan);
    } else {
      els.randBtn.disabled = locked;
      els.lockBtn.disabled = !isChampionId(champ) || locked || isUnavailablePick(s, champ);
      els.lockBtn.classList.toggle('is-ban', false);
      els.lockBtn.classList.toggle('is-locked', locked);
      setHtml(els.lockIc, locked ? resizeSvg(UI_ICONS.check, 17) : resizeSvg(UI_ICONS.lock, 15));
      setText(els.lockTxt, locked ? 'LOCKED IN' : 'LOCK IN');
      setHidden(els.lockKbd, locked);
    }
  }

  // ---- Event listeners (bound once, cleaned up cleanly on destroy) ----
  const onRootClick = (e) => {
    const t = e.target.closest('[data-a]');
    if (!t) return;
    const a = t.dataset.a;
    if (a === 'pick') {
      hover(t.dataset.id);
    } else if (a === 'lock') {
      lock();
    } else if (a === 'role') {
      pickRole(t.dataset.role);
    } else if (a === 'leave') {
      AudioManager.uiClick?.();
      if (onLeave) onLeave();
    } else if (a === 'filter') {
      const next = t.dataset.f || 'all';
      if (filter !== next) {
        filter = next;
        AudioManager.uiClick?.();
        renderGridFilters();
      }
    } else if (a === 'clear-search') {
      searchQuery = '';
      els.search.value = '';
      els.search.focus();
      renderGridFilters();
    } else if (a === 'random') {
      randomPick();
    } else if (a === 'skill') {
      selectSkill(t.dataset.sk, true);
    } else if (a === 'spell-open') {
      togglePopover(Number(t.dataset.slot) === 1 ? 1 : 0);
    } else if (a === 'spell-close') {
      AudioManager.uiClick?.();
      closePopover();
    } else if (a === 'spell-pick') {
      pickSpell(t.dataset.sp);
    } else if (a === 'spell-swap') {
      commitSpells(spellSel[1], spellSel[0]);
    } else if (a === 'spell-rec') {
      const d = prevChamp && CHAMPIONS[prevChamp] ? CHAMPIONS[prevChamp] : null;
      const rec = (d && ROLE_SPELLS[d.lane]) || DEFAULT_SPELLS;
      commitSpells(rec[0], rec[1]);
      closePopover();
    }
  };

  const onSkillHover = (e) => {
    const btn = e.target.closest('[data-a="skill"]');
    if (!btn || !els.skKeys.contains(btn)) return;
    const slot = btn.dataset.sk;
    if (slot && slot !== activeSkill) selectSkill(slot, false);
  };

  const onSearchInput = () => {
    searchQuery = els.search.value;
    renderGridFilters();
  };

  const onDocPointerDown = (e) => {
    if (dead || !popOpen) return;
    if (e.target.closest('.bscs-sp-pop, [data-a="spell-open"]')) return;
    closePopover();
  };

  const onKeyDown = (e) => {
    if (dead) return;
    if (e.key === 'Escape') {
      if (popOpen) {
        closePopover();
        e.preventDefault();
        return;
      }
      if (document.activeElement === els.search && searchQuery) {
        searchQuery = '';
        els.search.value = '';
        renderGridFilters();
        e.preventDefault();
      }
      return;
    }

    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
    if (popOpen || !meRow(view)) return;

    if (e.key === 'Enter') {
      lock();
      e.preventDefault();
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      step(1);
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      step(-1);
      e.preventDefault();
    }
  };

  root.addEventListener('click', onRootClick);
  els.skKeys.addEventListener('pointerover', onSkillHover);
  els.search.addEventListener('input', onSearchInput);
  window.addEventListener('pointerdown', onDocPointerDown);
  window.addEventListener('keydown', onKeyDown);

  // Paint initial spell buttons immediately.
  updateSpellButtons();

  const showError = (msg) => {
    if (!dead && msg) say(String(msg), true);
  };

  const onBanDeny = (m) => {
    if (dead) return;
    localBan = null;
    wantBan = null;
    const cName = m?.champ && CHAMPIONS[m.champ] ? CHAMPIONS[m.champ].name : '';
    let msg = m?.message ? String(m.message) : '';
    if (!msg) {
      if (m?.reason === 'team_duplicate') msg = cName ? `${cName} is already banned by a teammate` : 'Already banned by a teammate';
      else if (m?.reason === 'locked') msg = 'Your ban is already locked';
      else if (m?.reason === 'rate_limit') msg = 'Slow down - ban action throttled';
      else msg = cName ? `Cannot ban ${cName}` : 'Ban denied';
    }
    showError(msg);
    if (view) render();
  };

  const onPickDeny = (m) => {
    if (dead) return;
    local = null;
    want = null;
    const cName = m?.champ && CHAMPIONS[m.champ] ? CHAMPIONS[m.champ].name : '';
    let msg = m?.message ? String(m.message) : '';
    if (!msg) {
      if (m?.reason === 'banned') msg = cName ? `${cName} was banned` : 'That champion was banned';
      else if (m?.reason === 'enemy_locked') msg = cName ? `${cName} is locked by the enemy team (Draft mode)` : 'Locked by enemy team (Draft mode)';
      else if (m?.reason === 'taken' || m?.reason === 'team_duplicate') msg = cName ? `A teammate already picked ${cName}` : 'A teammate already has that champion';
      else if (m?.reason === 'locked') msg = 'Your champion is already locked in';
      else if (m?.reason === 'rate_limit') msg = 'Slow down - pick action throttled';
      else msg = cName ? `${cName} is unavailable` : 'Champion unavailable';
    }
    showError(msg);
    if (view) render();
  };

  return {
    update() {
      if (dead) return;
      view = snap();
      if (!view) return;
      if (wantBan) {
        const info = myBanSeatInfo(view);
        if (!info || info.seat.locked || view.phase !== 'ban' || Date.now() - wantBan.at > 3000) wantBan = null;
        else if (info.seat.champ === wantBan.champ) {
          wantBan = null;
          if (typeof onLockBan === 'function') onLockBan();
        }
      }
      if (want) {
        const me = meRow(view);
        if (!me || me.locked || view.phase !== 'select' || Date.now() - want.at > 3000) want = null;
        else if (me.champ === want.champ) {
          want = null;
          if (typeof onLock === 'function') onLock();
        }
      }
      render();
    },
    flash(msg, isErr = false) {
      if (!dead && msg) say(String(msg), !!isErr);
    },
    showError,
    onBanDeny,
    onPickDeny,
    destroy() {
      if (dead) return;
      dead = true;
      clearTimeout(queueTimer);
      clearTimeout(banQueueTimer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onDocPointerDown);
      root.removeEventListener('click', onRootClick);
      els.skKeys.removeEventListener('pointerover', onSkillHover);
      els.search.removeEventListener('input', onSearchInput);
      stage.dispose();
      root.remove();
      style.remove();
    },
  };
}
