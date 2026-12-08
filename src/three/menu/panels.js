// DOM modals for the 3D menu: Levels, Settings, Career (Overview / Match History / Mastery / Hats / Today),
// Leaderboard, Welcome/Rename. Zero raw Unicode emoji characters anywhere.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// Same data as the Phaser panels in src/ui (SaveManager / Progress / i18n / cosmetics / missions / Identity).
// Each open*() returns { close(), closed } and calls onClose() once when it goes away.
import { SaveManager } from '../../core/SaveManager.js';
import { Progress } from '../../core/Progress.js';
import { AudioManager } from '../../core/AudioManager.js';
import { fxPrefsChanged } from '../../core/FxPrefs.js';
import { getLang, setLang, t } from '../../core/I18n.js';
import { getRendererPref, setRendererPref, buildRendererSwitchUrl } from '../../core/RendererPref.js';
import { LEVELS, TOTAL_LEVELS } from '../../data/levels.js';
import { HATS, hatById, isHatUnlocked, hatProgress, nextHat } from '../../data/cosmetics.js';
import { MISSION_MODES, dayKey } from '../../data/missions.js';
import { fetchMe, fetchLeaderboard } from '../../core/Identity.js';
import { TIERS, PLACEMENT_GAMES, rankOf } from '../../../shared/moba/ranks.js';
import { CHAMPIONS, CHAMPION_IDS } from '../../../shared/moba/champions.js';
import { ITEMS } from '../../../shared/moba/items.js';
import {
  MAX_MATCH_HISTORY,
  GRADE_RANK,
  GRADE_STYLE,
  ROLE_TAGS,
  AWARD_META,
  masteryLevelForPoints,
  laneToRoleTag,
  roleTagToLane,
} from '../../../shared/moba/progression.js';
import { esc } from '../hud/tooltip.js';
import { hudIconHtml, statIconHtml, itemIconHtml } from '../hud/shop.js';
import * as SelectIcons from '../hud/select-icons.js';

export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}

function htmlSpan(rawHtml, cls = 'bsm-svg') {
  const sp = document.createElement('span');
  sp.className = cls;
  sp.innerHTML = rawHtml;
  return sp;
}

const click = () => { try { AudioManager.uiClick?.(); } catch (_) { /* no audio yet */ } };

const STAR_FILLED_CH = String.fromCharCode(0x2605);
const STAR_EMPTY_CH = String.fromCharCode(0x2606);
const EMOJI_STRIP_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2139}\u{23F8}\u{25B6}\u{25C0}\u{FE0F}]/gu;
const ROMAN_LV = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const ROLE_COLORS = {
  top: '#f59e0b',
  jg: '#22c55e',
  mid: '#a855f7',
  bot: '#38bdf8',
  sup: '#f472b6',
};

function cleanText(raw) {
  return String(raw || '').replace(EMOJI_STRIP_RE, '').replace(/\s{2,}/g, ' ').trim();
}

function tr(key, fallback, vars = null) {
  let out = t(key, vars);
  if (!out || out === key) {
    out = String(fallback || key);
    if (vars && typeof vars === 'object') {
      for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
    }
  }
  return cleanText(out);
}

function renderStarIcons(raw, size = 13) {
  const s = String(raw || '');
  if (!s) return '';
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === STAR_FILLED_CH) out += hudIconHtml('starFilled', size, '#ffd23f');
    else if (ch === STAR_EMPTY_CH) out += hudIconHtml('star', size, '#5a7a90');
    else out += esc(ch);
  }
  return out;
}

function champCrestSvg(champId, size = 42) {
  return SelectIcons.champCrestSvg(champId, size);
}

function fallbackMasteryCrestSvg(level, size = 30) {
  const lv = Math.max(1, Math.min(7, Math.floor(Number(level) || 1)));
  const s = Math.max(16, Math.round(Number(size) || 30));
  const pal = lv >= 7
    ? { rim: '#ff3ef2', inner: '#ffe394', core: '#5ef2e6', bg: '#190b24' }
    : lv === 6
      ? { rim: '#d946ef', inner: '#f5b841', core: '#f0abfc', bg: '#160c22' }
      : lv === 5
        ? { rim: '#f5b841', inner: '#ffe394', core: '#0ac8b9', bg: '#1b160a' }
        : lv === 4
          ? { rim: '#0ac8b9', inner: '#d4aa4f', core: '#5ef2e6', bg: '#091b1f' }
          : lv === 3
            ? { rim: '#cbd5e1', inner: '#94a3b8', core: '#e2e8f0', bg: '#101824' }
            : lv === 2
              ? { rim: '#c99c6b', inner: '#a17445', core: '#e6c299', bg: '#17120c' }
              : { rim: '#b07d4f', inner: '#7c5330', core: '#d4a373', bg: '#140f0a' };
  const wings = lv >= 4
    ? `<polygon points="8,24 2,18 5,32 2,42 10,38" fill="${pal.rim}" fill-opacity="0.82"/>`
      + `<polygon points="56,24 62,18 59,32 62,42 54,38" fill="${pal.rim}" fill-opacity="0.82"/>`
    : '';
  const crown = lv >= 6
    ? `<polygon points="32,2 37,10 32,8 27,10" fill="${pal.inner}"/>`
      + `<polygon points="22,8 27,12 24,14" fill="${pal.core}"/>`
      + `<polygon points="42,8 37,12 40,14" fill="${pal.core}"/>`
    : '';
  const pipW = 5;
  const startX = 32 - ((lv - 1) * pipW) / 2;
  let pips = '';
  for (let i = 0; i < lv; i++) {
    pips += `<circle cx="${(startX + i * pipW).toFixed(1)}" cy="54.5" r="1.7" fill="${pal.core}"/>`;
  }
  return `<svg viewBox="0 0 64 64" width="${s}" height="${s}" fill="none" aria-hidden="true" style="display:block;flex-shrink:0">`
    + wings + crown
    + `<polygon points="32,8 52,19 52,43 32,56 12,43 12,19" fill="${pal.bg}" stroke="${pal.rim}" stroke-width="2.4"/>`
    + `<polygon points="32,12 48,21 48,41 32,51 16,41 16,21" fill="${pal.rim}" fill-opacity="0.14" stroke="${pal.inner}" stroke-width="1.3"/>`
    + `<polygon points="32,18 41,31 32,44 23,31" fill="${pal.core}" fill-opacity="0.16"/>`
    + `<text x="32" y="33" text-anchor="middle" dominant-baseline="central" fill="#f8fafc" font-family="'Segoe UI',system-ui,sans-serif" font-weight="800" font-size="${lv === 7 ? 15 : 17}">${ROMAN_LV[lv] || 'I'}</text>`
    + pips
    + `</svg>`;
}

function masteryCrestHtml(level, size = 30) {
  if (typeof SelectIcons.masteryCrestSvg === 'function') {
    return SelectIcons.masteryCrestSvg(level, size);
  }
  return fallbackMasteryCrestSvg(level, size);
}

function roleBadgeMarkup(roleTag, size = 12, compact = false) {
  const tag = laneToRoleTag(roleTag) || 'mid';
  const col = ROLE_COLORS[tag] || '#94a3b8';
  if (typeof SelectIcons.roleIconHtml === 'function') {
    const ic = SelectIcons.roleIconHtml(tag, size);
    return `<span class="bsm-role" style="--rc:${col}">${ic}${compact ? '' : `<span>${tag.toUpperCase()}</span>`}</span>`;
  }
  if (typeof SelectIcons.roleBadgeHtml === 'function') {
    return SelectIcons.roleBadgeHtml(tag, { size, compact });
  }
  const lane = roleTagToLane(tag) || 'mid';
  const ic = typeof SelectIcons.laneIconHtml === 'function' ? SelectIcons.laneIconHtml(lane, size) : '';
  return `<span class="bsm-role" style="--rc:${col}">${ic}${compact ? '' : `<span>${tag.toUpperCase()}</span>`}</span>`;
}

function hatIconMarkup(hatId, unlocked, size = 24) {
  if (!unlocked) return hudIconHtml('lock', size, '#64748b');
  if (!hatId) return hudIconHtml('close', size, '#8fa8b8');
  const map = {
    cap: ['shield', '#38bdf8'],
    headset: ['soundOn', '#00d9ff'],
    coffee: ['coffee', '#f59e0b'],
    gradcap: ['medal', '#a78bfa'],
    duck: ['bulb', '#ffd23f'],
    fire: ['sparkle', '#fb923c'],
    skull: ['skull', '#ff5e5e'],
    golden: ['goldenBug', '#ffe394'],
    pizza: ['starFilled', '#f97316'],
    tophat: ['crown', '#c44dff'],
    brain: ['stackTrace', '#5ef2e6'],
    rocket: ['rankUp', '#39ff14'],
    badge: ['shieldLock', '#38bdf8'],
    captain: ['trophy', '#ffd23f'],
    standup: ['deadlineClock', '#0ac8b9'],
    unicorn: ['sparkle', '#ff3ef2'],
    broom: ['check', '#52e07a'],
  };
  const pair = map[hatId];
  if (pair) return hudIconHtml(pair[0], size, pair[1]);
  return `<span class="bsm-svg" style="color:#ffd23f">${SelectIcons.UI_ICONS?.hat || hudIconHtml('medal', size, '#ffd23f')}</span>`;
}

function missionModeIconMarkup(mode, size = 20) {
  if (mode === 'team') return statIconHtml('ad', size, '#c44dff');
  if (mode === 'campaign') return hudIconHtml('target', size, '#00d9ff');
  return `<span class="bsm-svg" style="color:#39ff14">${SelectIcons.UI_ICONS?.globe || hudIconHtml('star', size, '#39ff14')}</span>`;
}

function tierIconMarkup(tierId, col, size = 16) {
  if (tierId === 'cto') return hudIconHtml('crown', size, col);
  if (tierId === 'principal') return hudIconHtml('sparkle', size, col);
  if (tierId === 'staff') return hudIconHtml('trophy', size, col);
  if (tierId === 'senior') return hudIconHtml('medal', size, col);
  if (tierId === 'mid') return hudIconHtml('shield', size, col);
  if (tierId === 'junior') return hudIconHtml('rankUp', size, col);
  return hudIconHtml('bug', size, col);
}

const TROPHY_FALLBACK_META = {
  aurora_shipped:   { title: 'Shipped Aurora v1.0', desc: 'Clear all 5 floors of Story Mode 2.0.', target: 5, col: '#00f5d4', icon: 'rankUp' },
  p0_hotfix_slayer: { title: 'P0 Hotfix Slayer',    desc: 'Reach Wave 5 in Bug Hunt Endless mode.', target: 5, col: '#ff5e5e', icon: 'bug' },
  overdrive_legend: { title: 'x3 Overdrive Legend', desc: 'Hit a 10+ combo streak in Arena 2.0.', target: 10, col: '#0ac8b9', icon: 'sparkle' },
  tenx_engineer:    { title: '10x Engineer',        desc: 'Earn an MVP or ACE award in 5v5 Office Siege.', target: 1, col: '#ffd23f', icon: 'crown' },
  first_blood_hero: { title: 'First Blood',         desc: 'Score 10 takedowns in 5v5 Office Siege.', target: 10, col: '#fb923c', icon: 'ad' },
  gate_breaker:     { title: 'Deploy Gate Breaker', desc: 'Earn Demolitionist or win 3 Team 5v5 matches.', target: 3, col: '#c084fc', icon: 'tower' },
  champ_master:     { title: 'Champion Master',     desc: 'Reach Mastery Level 4+ on any champion.', target: 4, col: '#38bdf8', icon: 'medal' },
  zero_downtime:    { title: 'Zero Downtime',       desc: 'Finish a 5v5 match with 0 deaths.', target: 1, col: '#52e07a', icon: 'shield' },
};
const TROPHY_IDS_FALLBACK = Object.keys(TROPHY_FALLBACK_META);

function readTrophiesSnapshot() {
  try {
    if (typeof SaveManager.getTrophies === 'function') {
      const res = SaveManager.getTrophies();
      if (res && Array.isArray(res.items)) return res;
    }
  } catch (_) { /* fallback below */ }
  const items = TROPHY_IDS_FALLBACK.map((id) => {
    const meta = TROPHY_FALLBACK_META[id];
    return {
      id,
      iconKey: meta.icon,
      titleKey: `trophy.${id}.title`,
      descKey: `trophy.${id}.desc`,
      current: 0,
      target: meta.target,
      pct: 0,
      done: false,
    };
  });
  return { unlocked: 0, total: items.length, items };
}

function trophyIconMarkup(iconKey, id, done, size = 24) {
  const fb = TROPHY_FALLBACK_META[id] || { col: '#ffd23f', icon: 'trophy' };
  const col = done ? '#ffd23f' : fb.col;
  const k = String(iconKey || fb.icon || 'trophy').toLowerCase();
  if (k === 'ad' || k === 'sword' || k === 'combat' || k === 'first_blood') return statIconHtml('ad', size, col);
  if (k === 'rocket' || k === 'ship' || k === 'rankup') return hudIconHtml('rankUp', size, col);
  if (k === 'bug' || k === 'hotfix') return hudIconHtml('bug', size, col);
  if (k === 'sparkle' || k === 'overdrive' || k === 'combo' || k === 'bolt') return hudIconHtml('sparkle', size, col);
  if (k === 'crown' || k === 'mvp' || k === 'ace') return hudIconHtml('crown', size, col);
  if (k === 'tower' || k === 'gate' || k === 'inhibitor') return hudIconHtml('tower', size, col);
  if (k === 'medal' || k === 'mastery') return hudIconHtml('medal', size, col);
  if (k === 'shield' || k === 'shieldlock' || k === 'uptime') return hudIconHtml('shield', size, col);
  if (k === 'target') return hudIconHtml('target', size, col);
  if (k === 'star' || k === 'starfilled') return hudIconHtml('starFilled', size, col);
  return hudIconHtml('trophy', size, col);
}

const PANELS_CSS_ID = 'bsm-panels-v2-css';
const PANELS_CSS = `
.bsm-svg{display:inline-flex;align-items:center;justify-content:center;line-height:0;vertical-align:middle;flex-shrink:0}
.bsm-title-row{display:inline-flex;align-items:center;gap:8px}
.bsm-x{display:inline-flex;align-items:center;justify-content:center}
.bsm-modal.bsm-career-modal{width:min(980px,98vw)}
.bsm-chdr{
  display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;
  margin-bottom:12px;padding:10px 12px;border-radius:10px;
  background:linear-gradient(90deg,rgba(12,24,40,.92),rgba(9,16,28,.92));
  border:1px solid rgba(72,114,132,.36);
}
.bsm-chdr-id{display:inline-flex;align-items:center;gap:9px}
.bsm-chdr-name{font:900 20px "Arial Black",sans-serif;color:#fff}
.bsm-chdr-hat{
  display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:6px;
  font-size:11px;color:#ffd23f;background:rgba(255,210,63,.12);border:1px solid rgba(255,210,63,.35);
}
.bsm-chdr-streak{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700}
.bsm-rank-card{
  display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;
  margin-bottom:12px;padding:11px 14px;border-radius:10px;
  background:linear-gradient(120deg,rgba(10,22,36,.95),rgba(13,20,34,.92));
  border:1px solid rgba(0,217,255,.32);
}
.bsm-rank-l{display:flex;align-items:center;gap:10px;min-width:220px}
.bsm-rank-title{font:900 17px "Arial Black",sans-serif;display:flex;align-items:center;gap:6px}
.bsm-rank-meta{font-size:12px;color:#93adc2;margin-top:2px}
.bsm-rank-kpis{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.bsm-kpi{
  padding:6px 10px;border-radius:8px;min-width:92px;
  background:rgba(7,13,24,.88);border:1px solid rgba(72,114,132,.32);
  display:flex;flex-direction:column;gap:2px;
}
.bsm-kpi small{font-size:10px;color:#7f99ad;letter-spacing:.08em;text-transform:uppercase}
.bsm-kpi b{font:900 14px Consolas,monospace;color:#f2f6fa}
.bsm-sec-h{
  display:flex;align-items:center;justify-content:space-between;gap:8px;margin:10px 0 8px;
  font:900 13px "Arial Black",sans-serif;letter-spacing:.07em;color:#ffd23f;text-transform:uppercase;
}
.bsm-sec-h span{display:inline-flex;align-items:center;gap:6px}
.bsm-podium{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:12px}
.bsm-pod-card{
  position:relative;padding:10px 12px;border-radius:10px;
  background:linear-gradient(160deg,rgba(13,24,40,.95),rgba(8,14,24,.96));
  border:1.5px solid rgba(72,114,132,.42);
  display:flex;flex-direction:column;gap:8px;
}
.bsm-pod-card.r1{border-color:#ffd23f;box-shadow:0 0 18px rgba(255,210,63,.16)}
.bsm-pod-card.r2{border-color:#0ac8b9}
.bsm-pod-card.r3{border-color:#c44dff}
.bsm-pod-top{display:flex;align-items:center;gap:9px;min-width:0}
.bsm-pod-who{flex:1;min-width:0}
.bsm-pod-nm{
  display:flex;align-items:center;gap:5px;
  font:900 14px "Arial Black",sans-serif;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
.bsm-pod-lv{font-size:11.5px;color:#9cc2d8;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bsm-pod-meta{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11.5px;color:#93adc2}
.bsm-role{
  display:inline-flex;align-items:center;gap:3px;padding:1px 5px;border-radius:4px;
  font:800 10px/1.1 Consolas,monospace;color:var(--rc,#94a3b8);
  border:1px solid color-mix(in srgb,var(--rc,#94a3b8) 55%,transparent);
  background:color-mix(in srgb,var(--rc,#94a3b8) 14%,transparent);
  flex-shrink:0;
}
.bsm-grade{
  display:inline-flex;align-items:center;justify-content:center;
  min-width:34px;padding:3px 7px;border-radius:5px;
  font:900 13px/1 Consolas,monospace;letter-spacing:.02em;
  color:var(--gc,#f0d58a);background:var(--gbg,rgba(240,213,138,.18));border:1.5px solid var(--gb,#f0d58a);
}
.bsm-grade.lg{min-width:44px;height:34px;font-size:17px}
.bsm-empty{
  padding:28px 18px;border-radius:10px;text-align:center;
  background:rgba(10,18,30,.85);border:1px dashed rgba(72,114,132,.48);
  color:#94afc2;display:flex;flex-direction:column;align-items:center;gap:8px;
}
.bsm-empty b{color:#e6f1fa;font-size:14px}
.bsm-mh-ribbon{
  display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;
  margin-bottom:10px;padding:9px 12px;border-radius:9px;
  background:rgba(10,20,34,.92);border:1px solid rgba(72,114,132,.38);
  font-size:12.5px;color:#cfe2f0;
}
.bsm-mh-rib-g{display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap}
.bsm-mh-list{display:flex;flex-direction:column;gap:8px}
.bsm-mh-row{
  display:grid;
  grid-template-columns:minmax(185px,1.25fr) minmax(160px,1.1fr) auto auto;
  gap:10px;align-items:center;
  padding:9px 12px 9px 14px;border-radius:9px;
  background:rgba(11,19,32,.94);
  border:1px solid rgba(72,114,132,.34);
  border-left:4px solid #0ac8b9;
}
.bsm-mh-row.win{background:linear-gradient(90deg,rgba(10,200,185,.12),rgba(11,19,32,.95) 36%);border-left-color:#0ac8b9}
.bsm-mh-row.loss{background:linear-gradient(90deg,rgba(255,94,94,.12),rgba(11,19,32,.95) 36%);border-left-color:#ff5e5e}
.bsm-mh-id{display:flex;align-items:center;gap:9px;min-width:0}
.bsm-mh-who{display:flex;flex-direction:column;gap:3px;min-width:0}
.bsm-mh-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.bsm-mh-wl{font:900 11px/1 Consolas,monospace;letter-spacing:.07em;text-transform:uppercase}
.bsm-mh-row.win .bsm-mh-wl{color:#5ef2e6}
.bsm-mh-row.loss .bsm-mh-wl{color:#ff7b7b}
.bsm-mh-cname{font:900 13.5px "Arial Black",sans-serif;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bsm-mh-sub{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:11px;color:#8fa8b8}
.bsm-tag{
  padding:1px 5px;border-radius:3px;font:800 9.5px/1.1 Consolas,monospace;
  color:#cbd5e1;background:rgba(148,163,184,.14);border:1px solid rgba(148,163,184,.3);
}
.bsm-tag.draft{color:#ffd23f;background:rgba(255,210,63,.14);border-color:rgba(255,210,63,.4)}
.bsm-mh-stats{display:flex;flex-direction:column;gap:3px;font-size:12px}
.bsm-mh-kda{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;font-variant-numeric:tabular-nums}
.bsm-mh-kda b{font:900 14px Consolas,monospace;color:#fff}
.bsm-mh-kda small{color:#7ed957;font-weight:700}
.bsm-mh-farm{display:flex;align-items:center;gap:9px;flex-wrap:wrap;font-size:11px;color:#93adc2;font-variant-numeric:tabular-nums}
.bsm-mh-farm span{display:inline-flex;align-items:center;gap:3px}
.bsm-mh-dmg{font-size:10.5px;color:#7f99ad;font-variant-numeric:tabular-nums}
.bsm-mh-items{display:grid;grid-template-columns:repeat(6,26px);gap:4px;align-items:center}
.bsm-mh-it{
  width:26px;height:26px;border-radius:4px;
  display:inline-flex;align-items:center;justify-content:center;
  background:#060c14;border:1px solid rgba(72,114,132,.46);
}
.bsm-mh-it.empty{background:rgba(6,12,20,.55);border-style:dashed;border-color:rgba(72,114,132,.24)}
.bsm-mh-gcol{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:54px}
.bsm-mh-xp{font:700 10.5px/1 Consolas,monospace;color:#5ef2e6}
.bsm-mast-bar{
  display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;
  margin-bottom:10px;padding:8px 10px;border-radius:9px;
  background:rgba(10,19,32,.92);border:1px solid rgba(72,114,132,.36);
}
.bsm-pill-group{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.bsm-pill{
  min-height:28px;padding:0 9px;border-radius:6px;cursor:pointer;
  font:800 11px/1 Consolas,monospace;letter-spacing:.04em;
  color:#94afc2;background:#091321;border:1px solid rgba(72,114,132,.38);
  display:inline-flex;align-items:center;gap:4px;
}
.bsm-pill:hover{color:#fff;border-color:#0ac8b9}
.bsm-pill.on{color:#061018;background:#ffd23f;border-color:#fff2b3}
.bsm-mast-tot{font:800 12px/1 Consolas,monospace;color:#ffd23f;display:inline-flex;align-items:center;gap:6px}
.bsm-mast-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
.bsm-mast-card{
  padding:9px 11px;border-radius:9px;
  background:rgba(11,19,32,.94);border:1px solid rgba(72,114,132,.36);
  display:flex;flex-direction:column;gap:7px;
}
.bsm-mast-card.unplayed{opacity:.62;border-color:rgba(72,114,132,.22)}
.bsm-mast-card.hi{border-color:rgba(255,210,63,.55);background:linear-gradient(155deg,rgba(26,22,12,.92),rgba(11,19,32,.96))}
.bsm-mast-top{display:flex;align-items:center;gap:8px;min-width:0}
.bsm-mast-info{flex:1;min-width:0}
.bsm-mast-nm{
  display:flex;align-items:center;gap:5px;
  font:900 13px "Arial Black",sans-serif;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
.bsm-mast-lv{font-size:11px;color:#9cc2d8;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bsm-mast-pts{display:flex;align-items:center;justify-content:space-between;font:700 10.5px Consolas,monospace;color:#8fa8b8}
.bsm-mast-foot{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;color:#9bb4c6}
.bsm-sbadge{
  padding:1px 5px;border-radius:4px;font:800 10px Consolas,monospace;
  color:#ffe394;background:rgba(245,184,65,.18);border:1px solid rgba(245,184,65,.45);
}
@media (max-width:860px){
  .bsm-podium,.bsm-mast-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .bsm-mh-row{grid-template-columns:1fr auto}
  .bsm-mh-items{grid-column:1 / -1}
}
@media (max-width:560px){
  .bsm-podium,.bsm-mast-grid{grid-template-columns:1fr}
}
`;

function ensurePanelsCss() {
  if (typeof document === 'undefined') return;
  try {
    if (document.body) document.body.classList.toggle('bs-colorblind', !!SaveManager.getSettings().colorblind);
  } catch (_) { /* ignore */ }
  if (document.getElementById(PANELS_CSS_ID)) return;
  const st = document.createElement('style');
  st.id = PANELS_CSS_ID;
  st.textContent = PANELS_CSS;
  document.head.appendChild(st);
}

let openCount = 0;
export const modalOpen = () => openCount > 0;

function modal({ title, titleIconHtml = '', accent = '#39ff14', closable = true, onClose, tabs, onTab, startTab, modalClass = '' }) {
  ensurePanelsCss();
  const body = h('div', { class: 'bsm-mb' });
  const heading = h('h2', { class: 'bsm-title-row' },
    titleIconHtml ? htmlSpan(titleIconHtml) : null,
    h('span', null, cleanText(title)),
  );
  const mh = h('div', { class: 'bsm-mh' }, heading);
  const box = h('div', {
    class: modalClass ? `bsm-modal ${modalClass}` : 'bsm-modal',
    style: `--c:${accent}`,
    role: 'dialog',
    'aria-modal': 'true',
  }, mh);
  const ov = h('div', { class: 'bsm-ov' }, box);
  const titleTextEl = heading.lastChild;
  const api = { closed: false, body, title: titleTextEl, close };
  let tabEls = [];
  function close(silent) {
    if (api.closed) return;
    api.closed = true;
    openCount--;
    document.removeEventListener('keydown', onKey, true);
    ov.remove();
    if (!silent) onClose?.();
  }
  function onKey(e) {
    if (e.key === 'Escape' && closable) { e.preventDefault(); e.stopPropagation(); close(); }
  }
  if (closable) {
    const closeBtn = h('button', {
      class: 'bsm-x',
      'aria-label': 'Close',
      onclick: () => { click(); close(); },
    }, htmlSpan(hudIconHtml('close', 16)));
    mh.append(closeBtn);
    ov.addEventListener('pointerdown', (e) => { if (e.target === ov) close(); });
  }
  if (tabs) {
    const barEl = h('div', { class: 'bsm-tabs' });
    api.setTab = (id) => {
      tabEls.forEach((b) => b.classList.toggle('on', b.dataset.id === id));
      body.replaceChildren();
      onTab(id, body, api);
    };
    tabEls = tabs.map(([id, txt]) => h('button', {
      class: 'bsm-tab',
      'data-id': id,
      onclick: () => { click(); api.setTab(id); },
    }, txt));
    barEl.append(...tabEls);
    box.append(barEl);
  }
  box.append(body);
  document.addEventListener('keydown', onKey, true);
  document.body.append(ov);
  openCount++;
  if (tabs) api.setTab(startTab || tabs[0][0]);
  return api;
}

const kv = (k, v) => h('div', { class: 'kv' }, h('span', null, k), h('b', null, String(v)));
const bar = (frac, col) => h('div', { class: 'bsm-pb' }, h('i', { style: `width:${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%;${col ? `background:${col}` : ''}` }));

function readMatchHistory() {
  try {
    if (typeof SaveManager.getMatchHistory === 'function') {
      const list = SaveManager.getMatchHistory();
      if (Array.isArray(list)) return list.slice(0, MAX_MATCH_HISTORY);
    }
    const raw = SaveManager.load?.()?.matchHistory;
    return Array.isArray(raw) ? raw.slice(0, MAX_MATCH_HISTORY) : [];
  } catch (_) {
    return [];
  }
}

function readAllChampMastery() {
  try {
    if (typeof SaveManager.getAllChampMastery === 'function') {
      const map = SaveManager.getAllChampMastery();
      if (map && typeof map === 'object') return map;
    }
    if (typeof SaveManager.getChampMastery === 'function') {
      const map = SaveManager.getChampMastery();
      if (map && typeof map === 'object' && !Number.isFinite(map.level)) return map;
    }
    const raw = SaveManager.load?.()?.champMastery;
    return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  } catch (_) {
    return {};
  }
}

function fmtDurMs(ms) {
  const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function fmtRelativeTs(ts) {
  const n = Number(ts);
  if (!Number.isFinite(n) || n <= 0) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - n) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function gradeBadgeHtml(grade, large = false) {
  const g = GRADE_STYLE[grade] ? grade : '';
  if (!g) return '<span class="bsm-tag">--</span>';
  const st = GRADE_STYLE[g];
  return `<span class="bsm-grade${large ? ' lg' : ''}" style="--gc:${st.css};--gbg:${st.bg};--gb:${st.border}">${esc(g)}</span>`;
}

function averageGrade(history) {
  if (!history.length) return '';
  let sum = 0, cnt = 0;
  for (const m of history) {
    const r = GRADE_RANK[m?.grade];
    if (r) { sum += r; cnt++; }
  }
  if (!cnt) return '';
  const avg = Math.round(sum / cnt);
  const tiers = ['', 'D', 'C', 'B', 'A', 'A+', 'S', 'S+'];
  return tiers[Math.max(1, Math.min(7, avg))] || 'B';
}

// ------------------------------------------------------------------ LEVELS
const WORLD_NAMES = { 1: 'Junior Dev Hell', 2: 'Feature Creep', 3: 'Legacy Codebase', 4: 'AI-Assisted Chaos' };
const WORLD_COLORS = { 1: '#39ff14', 2: '#00d9ff', 3: '#c44dff', 4: '#ff3ef2' };

function starRowHtml(filled, total = 3, size = 14) {
  let out = '';
  for (let i = 0; i < total; i++) {
    out += i < filled ? hudIconHtml('starFilled', size, '#ffd23f') : hudIconHtml('star', size, '#5a7a90');
  }
  return out;
}

export function openLevels({ onPlay, onClose } = {}) {
  const m = modal({
    title: 'LEVELS',
    titleIconHtml: hudIconHtml('tower', 18, '#39ff14'),
    accent: '#39ff14',
    onClose,
  });
  const stars = SaveManager.getAllLevelStars();
  const unlocked = SaveManager.getUnlockedIndex();
  const allOpen = unlocked >= TOTAL_LEVELS || SaveManager.isCampaignCleared();
  const total = Object.values(stars).reduce((a, s) => a + s, 0);
  const summary = h('div', { class: 'bsm-gold', style: 'text-align:center;font-size:13px;display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap' });
  summary.innerHTML = `${hudIconHtml('starFilled', 13, '#ffd23f')} <span>${total}/${TOTAL_LEVELS * 3} · 1-star clear · 2-star beat deadline · 3-star way ahead</span>`;
  m.body.append(summary);

  for (const w of [...new Set(LEVELS.map((l) => l.world))]) {
    const col = WORLD_COLORS[w] || '#00d9ff';
    m.body.append(h('div', { class: 'bsm-world', style: `color:${col}` }, `WORLD ${w}`, h('span', { class: 'bsm-sub' }, WORLD_NAMES[w] || '')));
    const g = h('div', { class: 'bsm-grid g4' });
    LEVELS.forEach((l, i) => {
      if (l.world !== w) return;
      const open = allOpen || i <= unlocked;
      const s = stars[l.id] || 0;
      const isNext = !allOpen && i === unlocked;
      const best = SaveManager.getLevelBest(l.id);
      const nm = String(l.name || '').replace(/^World\s*\d+-\d+\s*\u00B7\s*/, '');
      const idEl = h('span', { class: 'id', style: 'display:inline-flex;align-items:center;gap:6px' },
        l.id, open ? null : htmlSpan(hudIconHtml('lock', 14, '#8fa8b8')));
      const stEl = open
        ? htmlSpan(starRowHtml(s, 3, 15), 'st')
        : h('span', { class: 'meta' }, 'clear the level before');
      const nextEl = isNext
        ? h('b', { style: `color:${col};display:inline-flex;align-items:center;gap:4px` }, 'NEXT', htmlSpan(hudIconHtml('play', 11, col)))
        : '';
      g.append(h('button', {
        class: 'bsm-lv' + (isNext ? ' next' : ''),
        style: `--wc:${col}`,
        disabled: !open || null,
        onclick: () => { click(); m.close(true); onPlay?.(i); },
      },
      idEl,
      h('span', { class: 'nm' }, nm),
      stEl,
      open ? h('span', { class: 'meta' }, nextEl, best ? `best ${best}` : '') : null));
    });
    m.body.append(g);
  }
  return m;
}

// ------------------------------------------------------------------ SETTINGS
const isTouch = () => (('ontouchstart' in window) || (navigator.maxTouchPoints > 0));
const CONTROLS = {
  campaign: [
    'CAMPAIGN',
    [['Mouse', 'stickman follows the cursor'], ['HOLD click', 'smash (one click is a code review, not a fix)'], ['P', 'pause'], ['H', 'skill guide'], ['M', 'mute'], ['ESC', 'back to menu']],
    [['Drag', 'move'], ['Hold finger', 'smash'], ['Pause button', 'pause']],
  ],
  arena: [
    'PERSONAL (online)',
    [['Click / arrows', 'move'], ['SPACE / click bug', 'smash'], ['Q', 'dash'], ['W', 'shield'], ['E', 'jump'], ['R', 'ultimate'], ['ENTER', 'chat'], ['M', 'mute'], ['ESC', 'clock out']],
    [['Left thumb', 'joystick'], ['Tap a bug', 'smash'], ['Buttons', 'skills (bottom-right)'], ['Menu button', 'break room']],
  ],
  team: [
    'TEAM 5v5 (Office Siege)',
    [['Right/left-click', 'move · click enemy = attack'], ['Q W E R', 'skills at cursor'], ['D F', 'summoner spells'], ['SPACE', 'attack nearest'], ['B', 'recall'], ['P', 'shop'], ['C', 'info'], ['TAB', 'scores'], ['Ctrl+6', 'flash mastery crest']],
    [['Joystick', 'move'], ['ATK / CHAMP / TOWER', '3-button attack cluster'], ['Skill / D F', 'auto-aim'], ['Utility rail', 'recall · ward · mastery · shop']],
  ],
};
const CREDITS = [
  'BUG SMASH: Deadline Hunter',
  '',
  'A tiny office comedy about fixing bugs before Friday.',
  'Game design, code & art direction: the Bug Smash team',
  'Built with Phaser, Three.js, Colyseus and WebAudio (every sound is synthesized).',
  'Stickmen animated with love and too much coffee.',
  '',
  'No bugs were harmed. Most of them were features.',
];

const MENU3D_KEY = 'bs.menu3d';
export const getMenu3d = () => {
  try {
    const v = localStorage.getItem(MENU3D_KEY);
    return v === 'med' || v === 'off' ? v : 'low';
  } catch (_) {
    return 'low';
  }
};

export function switchRenderer(mode) {
  const next = setRendererPref(mode);
  if (next === '2d') {
    toast(tr('set.renderer.reloadToast', 'Switching to {mode} renderer... reloading', { mode: '2D' }));
    const url = buildRendererSwitchUrl('2d');
    setTimeout(() => { location.href = url; }, 220);
  } else {
    const lbl = next === 'auto'
      ? tr('set.renderer.auto', 'AUTO (3D)')
      : tr('set.renderer.3d', '3D');
    toast(tr('set.renderer.savedToast', 'Renderer preference saved: {mode}', { mode: lbl }));
  }
  return next;
}

function toggle(on, fn) {
  const b = h('button', { class: 'bsm-sw' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(!!on) });
  b.onclick = () => {
    on = !on;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
    click();
    fn(on);
  };
  return b;
}

function seg(opts, cur, fn) {
  const w = h('div', { class: 'bsm-seg' });
  for (const [id, txt] of opts) {
    const b = h('button', {
      class: id === cur ? 'on' : '',
      onclick: () => {
        w.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        fn(id);
      },
    }, txt);
    w.append(b);
  }
  return w;
}

const setRow = (title, sub, ctl) => h('div', { class: 'bsm-set' },
  h('div', { class: 'l' }, h('b', null, cleanText(title)), sub ? h('span', { class: 'bsm-sub' }, cleanText(sub)) : null),
  ctl);

export function openSettings({ tab = 'settings', onClose, onBackdrop } = {}) {
  const m = modal({
    title: tr('set.title', 'SETTINGS'),
    titleIconHtml: hudIconHtml('settings', 18, '#00d9c2'),
    accent: '#00d9c2',
    onClose,
    startTab: tab,
    tabs: [
      ['settings', tr('set.tab.settings', 'AUDIO & FX')],
      ['controls', tr('set.tab.controls', 'CONTROLS')],
      ['about', tr('set.tab.about', 'ABOUT')],
    ],
    onTab(id, body, modalApi) {
      if (id === 'settings') {
        const s = SaveManager.getSettings();
        const busSlider = (bus, key, rawVal, fallback, previewBus) => {
          const n = Number(rawVal);
          const init = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
          const pct = h('span', { class: 'bsm-sub', style: 'min-width:40px;text-align:right;color:#dfe8f0;font-weight:700' }, `${Math.round(init * 100)}%`);
          const inp = h('input', { class: 'bsm-range', type: 'range', min: '0', max: '100', value: String(Math.round(init * 100)) });
          inp.oninput = () => {
            const v = Number(inp.value) / 100;
            pct.textContent = `${Math.round(v * 100)}%`;
            AudioManager.setBusVolume(bus, v);
          };
          inp.onchange = () => {
            const v = Number(inp.value) / 100;
            pct.textContent = `${Math.round(v * 100)}%`;
            SaveManager.setSettings({ [key]: v });
            AudioManager.volumePreview?.(previewBus);
          };
          return h('div', { style: 'display:flex;align-items:center;gap:10px;width:min(360px,100%)' }, inp, pct);
        };
        body.append(
          setRow(tr('set.volume', 'Volume'), 'Master audio output', busSlider('master', 'volume', s.volume, 0.8, 'sfx')),
          setRow(tr('set.sfxVol', 'SFX Volume'), 'Combat hits, skills, UI & recalls', busSlider('sfx', 'sfxVolume', s.sfxVolume, 1.0, 'sfx')),
          setRow(tr('set.musicVol', 'Music Volume'), 'Adaptive cyber-office soundtrack', busSlider('music', 'musicVolume', s.musicVolume, 0.55, 'music')),
          setRow(tr('set.annVol', 'Announcer Volume'), 'Kill cues, objectives & tactical pings', busSlider('announcer', 'announcerVolume', s.announcerVolume, 0.9, 'announcer')),
          setRow(tr('set.sound', 'Sound'), tr('set.soundSub', 'M key mutes in every mode'), toggle(!SaveManager.isMuted(), (on) => {
            SaveManager.setMuted(!on);
            AudioManager.setMuted(!on);
            if (on) AudioManager.volumePreview?.();
          })),
          setRow(tr('set.shake', 'Screen shake'), tr('set.shakeSub', 'Slams, explosions, boss hits'), toggle(s.shake, (on) => {
            SaveManager.setSettings({ shake: on });
            fxPrefsChanged();
          })),
          setRow(tr('set.flashes', 'Flashes'), tr('set.flashesSub', 'Full-screen flashes'), toggle(s.flashes, (on) => {
            SaveManager.setSettings({ flashes: on });
            fxPrefsChanged();
          })),
          setRow(tr('set.reducedMotion', 'Reduced Motion'), tr('set.reducedMotionSub', 'Trim camera shake, hitstop & HUD sweep animations'), toggle(!!s.reducedMotion, (on) => {
            SaveManager.setSettings({ reducedMotion: on });
            fxPrefsChanged();
          })),
          setRow(tr('set.colorblind', 'Colorblind Mode'), tr('set.colorblindSub', 'Okabe-Ito sky-blue, vermilion & gold high-contrast HUD'), toggle(!!s.colorblind, (on) => {
            SaveManager.setSettings({ colorblind: on });
            if (typeof document !== 'undefined' && document.body) {
              document.body.classList.toggle('bs-colorblind', !!on);
            }
            fxPrefsChanged();
          })),
          setRow(tr('set.fx', 'Team 5v5 effects'), tr('set.fxSub', 'Low = smoother on older devices'), seg([['auto', 'AUTO'], ['high', 'HIGH'], ['low', 'LOW']], SaveManager.getTeamFx(), (fxId) => {
            click();
            SaveManager.setTeamFx(fxId);
          })),
          setRow(
            tr('set.renderer', 'Renderer'),
            tr('set.rendererSub', 'Auto uses 3D on WebGL2 devices; 2D for older GPUs'),
            seg(
              [
                ['auto', tr('set.renderer.auto', 'AUTO (3D)')],
                ['3d', tr('set.renderer.3d', '3D')],
                ['2d', tr('set.renderer.2d', '2D')],
              ],
              getRendererPref(),
              (mode) => { click(); switchRenderer(mode); },
            ),
          ),
          setRow('Menu backdrop (3D)', 'Low = default, light on phones. Off = plain gradient.', seg([['low', 'LOW'], ['med', 'MED'], ['off', 'OFF']], getMenu3d(), (qId) => {
            click();
            try { localStorage.setItem(MENU3D_KEY, qId); } catch (_) { /* private mode */ }
            onBackdrop?.(qId);
          })),
          setRow(tr('set.lang', 'Language'), tr('set.langSub', 'Switch UI language immediately'), seg([['en', 'ENGLISH'], ['vi', 'TI\u1EBENG VI\u1EC6T']], getLang(), (langId) => {
            setLang(langId);
            click();
            modalApi.title.textContent = tr('set.title', 'SETTINGS');
            modalApi.setTab('settings');
          })),
          setRow(tr('set.replay', 'REPLAY TUTORIALS'), tr('set.replaySub', 'Campaign coach, arena tips and siege tips'), h('button', {
            class: 'bsm-btn',
            style: '--c:#ffd23f;min-height:44px;font-size:13px',
            onclick: () => {
              click();
              SaveManager.clearFlags();
              toast(tr('set.replayToast', 'Tutorials reset — the coach and tips will show again.'));
            },
          }, htmlSpan(hudIconHtml('undo', 14, '#ffd23f')), tr('set.replay', 'REPLAY TUTORIALS'))),
        );
      } else if (id === 'controls') {
        const g = h('div', { class: 'bsm-ctl' });
        const modeIcons = [hudIconHtml('target', 14, '#00d9ff'), hudIconHtml('bug', 14, '#39ff14'), statIconHtml('ad', 14, '#c44dff')];
        Object.values(CONTROLS).forEach(([title, keys, touch], idx) => {
          const p = h('div', { class: 'bsm-panel', style: '--pc:#00d9c2' },
            h('h4', { style: 'display:flex;align-items:center;gap:6px' }, htmlSpan(modeIcons[idx] || ''), title));
          if (isTouch()) {
            for (const [k, v] of touch) p.append(h('div', { class: 'kv' }, h('span', null, k), h('b', null, v)));
            p.append(h('div', { class: 'bsm-sub', style: 'text-align:center' }, '--- keyboard ---'));
          }
          for (const [k, v] of keys) p.append(h('div', { class: 'kv' }, h('span', null, k), h('b', null, v)));
          g.append(p);
        });
        body.append(g);
      } else {
        body.append(h('div', { class: 'bsm-about' },
          h('div', { style: 'display:flex;justify-content:center;margin-bottom:8px' }, htmlSpan(hudIconHtml('bug', 52, '#39ff14'))),
          CREDITS.map((l, i) => h('div', { style: i === 0 ? 'font:900 22px "Arial Black",sans-serif;color:#39ff14' : '' }, l || ' ')),
          h('div', { class: 'bsm-sub' }, 'Tip: your settings, career, match history, mastery and hats live in this browser.')));
      }
    },
  });
  return m;
}

// ------------------------------------------------------------------ CAREER
const LEVEL_TITLES = ['Intern', 'Fresher', 'Junior', 'Middle', 'Senior', 'Super Senior'];
const fmtTime = (ms) => { const m = Math.floor((ms || 0) / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };

function careerHeader() {
  const hat = hatById(SaveManager.getHat());
  const streak = SaveManager.getLiveStreak(dayKey());
  const bestStreak = SaveManager.getCareer().bestStreak || 0;
  const hatPill = hat && hat.id
    ? h('span', { class: 'bsm-chdr-hat' }, htmlSpan(hatIconMarkup(hat.id, true, 13)), hat.name)
    : null;
  return h('div', { class: 'bsm-chdr' },
    h('div', { class: 'bsm-chdr-id' },
      htmlSpan(hudIconHtml('medal', 20, '#ffd23f')),
      h('span', { class: 'bsm-chdr-name' }, SaveManager.getPlayerName() || 'New hire'),
      hatPill),
    h('div', { class: 'bsm-chdr-streak', style: `color:${streak > 0 ? '#ffb347' : '#8fa8b8'}` },
      htmlSpan(hudIconHtml('sparkle', 15, streak > 0 ? '#ffb347' : '#64748b')),
      `Streak ${streak} day${streak === 1 ? '' : 's'} · Best ${bestStreak}`),
  );
}

function renderOverviewTab(m, body, career) {
  const history = readMatchHistory();
  const masteryMap = readAllChampMastery();
  const avgGr = averageGrade(history);
  const lvl = Math.max(1, Math.min(6, career.maxLevel || 1));
  const wr = career.teamGames ? `${Math.round((career.teamWins / career.teamGames) * 100)}%` : '--';

  let totalMasteryLv = 0;
  const masteryRows = [];
  for (const id of CHAMPION_IDS) {
    const raw = masteryMap[id] || {};
    const pts = Math.max(0, Math.floor(Number(raw.points) || 0));
    const games = Math.max(0, Math.floor(Number(raw.games) || 0));
    const wins = Math.max(0, Math.floor(Number(raw.wins) || 0));
    const bestGrade = typeof raw.bestGrade === 'string' && GRADE_RANK[raw.bestGrade] ? raw.bestGrade : '';
    const lv = masteryLevelForPoints(pts);
    totalMasteryLv += lv.level;
    if (pts > 0 || games > 0) {
      masteryRows.push({ id, pts, games, wins, bestGrade, lv });
    }
  }
  masteryRows.sort((a, b) => b.pts - a.pts || b.games - a.games || b.wins - a.wins);
  const top3 = masteryRows.slice(0, 3);

  body.append(careerHeader());

  // Office Rank & Summary Banner (instant local fallback + async server rank hydration)
  const rankLeft = h('div', { class: 'bsm-rank-l' });
  rankLeft.innerHTML = `${hudIconHtml('trophy', 28, '#ffd23f')}`
    + `<div><div class="bsm-rank-title" style="color:#ffd23f">OFFICE SIEGE CAREER</div>`
    + `<div class="bsm-rank-meta">Online: ${career.teamWins | 0}W - ${Math.max(0, (career.teamGames | 0) - (career.teamWins | 0))}L (${wr}) · Practice: ${career.teamPractice | 0}</div></div>`;

  const rankKpis = h('div', { class: 'bsm-rank-kpis' });
  rankKpis.innerHTML = `<div class="bsm-kpi"><small>MASTERY LV</small><b>${totalMasteryLv} / ${CHAMPION_IDS.length * 7}</b></div>`
    + `<div class="bsm-kpi"><small>RECENT GAMES</small><b>${history.length} / ${MAX_MATCH_HISTORY}</b></div>`
    + `<div class="bsm-kpi"><small>AVG GRADE</small><b>${avgGr ? gradeBadgeHtml(avgGr) : '--'}</b></div>`;

  const rankCard = h('div', { class: 'bsm-rank-card' }, rankLeft, rankKpis);
  body.append(rankCard);

  fetchMe().then((me) => {
    if (m.closed || !rankLeft.isConnected || !me?.rank) return;
    const r = me.rank;
    const tier = TIERS.find((x) => x.id === r.tier) || TIERS[0];
    const rWr = r.games ? `${Math.round((r.wins / r.games) * 100)}%` : '0%';
    const sub = `${r.wins}W ${r.losses}L (${rWr}) · ${r.lp} LP${r.place ? ` · #${r.place}` : ''}`
      + (r.placementLeft > 0 ? ` · Placement ${r.games}/${PLACEMENT_GAMES}` : '');
    rankLeft.innerHTML = `${tierIconMarkup(tier.id, tier.css, 28)}`
      + `<div style="min-width:190px">`
      + `<div class="bsm-rank-title" style="color:${tier.css}"><span>${esc(r.label)}</span>${renderStarIcons(r.starText || '', 13)}</div>`
      + `<div class="bsm-rank-meta">${esc(sub)}</div>`
      + `<div class="bsm-pb" style="margin-top:5px"><i style="width:${Math.max(0, Math.min(100, r.lp | 0))}%;background:${tier.css}"></i></div>`
      + `</div>`;
  }).catch(() => { /* offline / local fallback stays active */ });

  // Top 3 Mastered Champions Podium
  const podTitle = h('div', { class: 'bsm-sec-h' });
  podTitle.innerHTML = `<span>${hudIconHtml('crown', 15, '#ffd23f')} TOP MASTERED CHAMPIONS</span>`
    + `<span class="bsm-sub">${masteryRows.length} / ${CHAMPION_IDS.length} champions logged</span>`;
  body.append(podTitle);

  if (!top3.length) {
    const empty = h('div', { class: 'bsm-empty', style: 'margin-bottom:12px;padding:18px' });
    empty.innerHTML = `${masteryCrestHtml(4, 34)}<b>No champion mastery recorded yet</b>`
      + `<span>Complete a 5v5 Office Siege match to earn Mastery XP (Lv 1 Intern to Lv 7 Distinguished Architect) and match grades.</span>`;
    body.append(empty);
  } else {
    const podium = h('div', { class: 'bsm-podium' });
    top3.forEach((row, idx) => {
      const def = CHAMPIONS[row.id];
      const name = def?.name || row.id;
      const roleTag = laneToRoleTag(def?.lane) || 'mid';
      const cWr = row.games ? `${Math.round((row.wins / row.games) * 100)}%` : '--';
      const pct = Math.round(Math.max(0, Math.min(1, row.lv.progress)) * 100);
      const ptsLabel = row.lv.next != null
        ? `${row.pts.toLocaleString('en-US')} / ${row.lv.next.toLocaleString('en-US')} PTS`
        : `${row.pts.toLocaleString('en-US')} PTS · MAX`;
      const card = h('div', { class: `bsm-pod-card r${idx + 1}` });
      card.innerHTML = `<div class="bsm-pod-top">`
        + `${champCrestSvg(row.id, 46)}`
        + `<div class="bsm-pod-who">`
        + `<div class="bsm-pod-nm"><span>#${idx + 1} ${esc(name)}</span>${roleBadgeMarkup(roleTag, 11, true)}</div>`
        + `<div class="bsm-pod-lv">Lv ${row.lv.level} · ${esc(row.lv.title)}</div>`
        + `</div>`
        + `${masteryCrestHtml(row.lv.level, 32)}`
        + `</div>`
        + `<div class="bsm-pb"><i style="width:${pct}%;background:linear-gradient(90deg,#0ac8b9,#ffd23f)"></i></div>`
        + `<div class="bsm-pod-meta"><span>${esc(ptsLabel)}</span><span>${row.games}G · ${cWr} WR ${gradeBadgeHtml(row.bestGrade)}</span></div>`;
      podium.append(card);
    });
    body.append(podium);
  }

  // Career Office Trophy Wall Summary Block
  const tro = readTrophiesSnapshot();
  const troWallTitle = tr('trophy.wall', 'OFFICE TROPHY WALL');
  const troProgTxt = tr('trophy.progress', '{done}/{total}', { done: tro.unlocked | 0, total: tro.total | 0 });
  const troSec = h('div', { class: 'bsm-sec-h' });
  const troViewBtn = h('button', {
    type: 'button',
    class: 'bsm-pill bsm-tr-allbtn',
    onclick: () => { click(); m.setTab?.('trophies'); },
  }, `${tr('trophy.tab', 'TROPHIES')} (${troProgTxt}) >`);
  troSec.append(
    htmlSpan(`${hudIconHtml('trophy', 15, '#ffd23f')} <span>${esc(troWallTitle)}</span>`),
    troViewBtn,
  );
  body.append(troSec);

  const troMiniGrid = h('div', { class: 'bsm-tr-mini' });
  for (const item of tro.items) {
    const fb = TROPHY_FALLBACK_META[item.id] || { title: item.id, desc: '', col: '#0ac8b9' };
    const titleTxt = tr(item.titleKey || `trophy.${item.id}.title`, fb.title);
    const pct = Math.max(0, Math.min(100, Math.round(Number(item.pct) || 0)));
    const tile = h('button', {
      type: 'button',
      class: `bsm-tr-chip${item.done ? ' done' : ' lock'}`,
      style: `--tc:${item.done ? '#ffd23f' : fb.col}`,
      title: `${titleTxt} (${item.current | 0}/${item.target | 0})`,
      onclick: () => { click(); m.setTab?.('trophies'); },
    });
    tile.innerHTML = `<div class="bsm-tr-chip-top">`
      + `<span class="bsm-tr-badge sm">${trophyIconMarkup(item.iconKey, item.id, item.done, 18)}</span>`
      + `<span class="bsm-tr-chip-nm">${esc(titleTxt)}</span>`
      + `</div>`
      + `<div class="bsm-pb"><i style="width:${pct}%;background:${item.done ? 'linear-gradient(90deg,#c89b3c,#ffe394)' : '#0ac8b9'}"></i></div>`
      + `<div class="bsm-tr-chip-ft"><span>${item.done ? esc(tr('trophy.unlocked', 'UNLOCKED')) : `${item.current | 0}/${item.target | 0}`}</span><span>${pct}%</span></div>`;
    troMiniGrid.append(tile);
  }
  body.append(troMiniGrid);

  // Lifetime Mode Summary Cards
  const modeCard = (iconHtml, title, col, rows) => h('div', { class: 'bsm-panel', style: `--pc:${col}` },
    h('h4', { style: 'display:flex;align-items:center;gap:6px' }, htmlSpan(iconHtml), title),
    rows.map(([a, b]) => kv(a, b)));

  body.append(h('div', { class: 'bsm-grid g3' },
    modeCard(hudIconHtml('bug', 15, '#39ff14'), 'PERSONAL', '#39ff14', [
      ['Bugs smashed', career.bugs],
      ['Laptops broken (KOs)', career.kos],
      ['Burnouts', career.deaths],
      ['Peak title', `Lv${lvl} ${LEVEL_TITLES[lvl - 1]}`],
      ['Best combo', `x${career.bestCombo}`],
      ['Best score', career.bestScore],
      ['Deadlines defeated', career.bosses],
      ['Time at the office', fmtTime(career.playMs)],
      ['Shifts', career.sessions],
    ]),
    modeCard(statIconHtml('ad', 15, '#c44dff'), 'TEAM 5v5', '#c44dff', [
      ['Online matches', career.teamGames],
      ['Wins', career.teamWins],
      ['Win rate', wr],
      ['Takedowns', career.teamTakedowns],
      ['Practice matches', career.teamPractice],
      ['Logged matches', `${history.length}/${MAX_MATCH_HISTORY}`],
    ]),
    modeCard(hudIconHtml('target', 15, '#00d9ff'), 'CAMPAIGN', '#00d9ff', [
      ['Levels cleared', `${Math.min(career.campaignLevels, TOTAL_LEVELS)}/${TOTAL_LEVELS}`],
      ['Stars', `${career.campaignStars}/${TOTAL_LEVELS * 3}`],
      ['Best score', SaveManager.getHighScore()],
      ['Campaign beaten', SaveManager.isCampaignCleared() ? 'Yes' : 'Not yet'],
    ]),
  ));
}

const AWARD_FALLBACK = {
  mvp: { label: 'MVP', color: '#ffd23f', icon: 'crown' },
  ace: { label: 'ACE', color: '#c084fc', icon: 'sparkle' },
  demolitionist: { label: 'DEMOLITIONIST', color: '#fb923c', icon: 'tower' },
  tank: { label: 'FIREWALL TANK', color: '#38bdf8', icon: 'shield' },
  unkillable: { label: 'ZERO DOWNTIME', color: '#52e07a', icon: 'check' },
  carry: { label: '10X CARRY', color: '#ff5e5e', icon: 'target' },
};

function awardLabel(id) {
  if (id === 'mvp') return tr('end.award.mvp', 'MVP');
  if (id === 'ace') return tr('end.award.ace', 'ACE');
  if (id === 'demolitionist') return tr('end.award.demolitionist', 'DEMOLITIONIST');
  if (id === 'tank') return tr('end.award.tank', 'FIREWALL TANK');
  if (id === 'unkillable') return tr('end.award.unkillable', 'ZERO DOWNTIME');
  if (id === 'carry') return tr('end.award.carry', '10X CARRY');
  return (AWARD_META && AWARD_META[id]?.label) || String(id || '').toUpperCase();
}

function awardChipHtml(id) {
  const meta = (AWARD_META && AWARD_META[id]) || AWARD_FALLBACK[id] || { color: '#0ac8b9', icon: 'medal' };
  const fb = AWARD_FALLBACK[id] || { icon: 'medal', color: '#0ac8b9' };
  const col = meta.css || meta.color || fb.color;
  const icon = fb.icon || 'medal';
  return `<span class="bsm-award-chip" style="--ac:${esc(col)}">${hudIconHtml(icon, 11, col)}<span>${esc(awardLabel(id))}</span></span>`;
}

function renderMatchHistoryTab(body) {
  const history = readMatchHistory();
  if (!history.length) {
    const empty = h('div', { class: 'bsm-empty' });
    empty.innerHTML = `${hudIconHtml('chart', 34, '#0ac8b9')}`
      + `<b>No Office Siege matches recorded yet</b>`
      + `<span>Complete a 5v5 match to log sprint telemetry, performance grades (D to S+), build items, and Champion Mastery XP.</span>`;
    body.append(empty);
    return;
  }

  let wins = 0, kills = 0, deaths = 0, assists = 0, bestRank = 0, bestGrade = '';
  for (const m of history) {
    if (m.win) wins++;
    kills += (m.kills | 0);
    deaths += (m.deaths | 0);
    assists += (m.assists | 0);
    const rk = GRADE_RANK[m.grade] || 0;
    if (rk > bestRank) { bestRank = rk; bestGrade = m.grade; }
  }
  const losses = history.length - wins;
  const wr = Math.round((wins / history.length) * 100);
  const avgKda = deaths === 0 ? 'PERFECT' : ((kills + assists) / deaths).toFixed(2);
  const avgGr = averageGrade(history);

  const ribbon = h('div', { class: 'bsm-mh-ribbon' });
  ribbon.innerHTML = `<div class="bsm-mh-rib-g">`
    + `<span>${hudIconHtml('chart', 15, '#0ac8b9')} <b>Last ${history.length} Matches:</b> <b style="color:#5ef2e6">${wins}W</b> - <b style="color:#ff7b7b">${losses}L</b> (${wr}%)</span>`
    + `<span>Avg KDA: <b style="color:#ffd23f">${avgKda}</b></span>`
    + `</div>`
    + `<div class="bsm-mh-rib-g">`
    + `<span>Avg Grade: ${gradeBadgeHtml(avgGr)}</span>`
    + `<span>Best: ${gradeBadgeHtml(bestGrade)}</span>`
    + `</div>`;
  body.append(ribbon);

  const detailsLbl = tr('mh.details', 'Details');
  const gpmLbl = tr('mh.gpm', 'GPM');
  const dmgTakenLbl = tr('mh.dmgTaken', 'Damage Taken');
  const healShieldLbl = tr('mh.healShield', 'Heal / Shield');

  const listEl = h('div', { class: 'bsm-mh-list' });
  for (const m of history) {
    const def = CHAMPIONS[m.champ];
    const cname = def?.name || m.champ || 'Unknown';
    const roleTag = laneToRoleTag(m.role || def?.lane) || 'mid';
    const mins = Math.max(1 / 60, (Number(m.durationMs) || 0) / 60000);
    const csPerMin = ((m.cs | 0) / mins).toFixed(1);
    const kdaRatio = (m.deaths | 0) === 0
      ? ((m.kills | 0) + (m.assists | 0) > 0 ? 'PERFECT' : '0.0')
      : (((m.kills | 0) + (m.assists | 0)) / (m.deaths | 0)).toFixed(1);
    const modeLabel = m.practice ? 'PRACTICE' : (m.draftMode === 'draft' ? 'DRAFT' : (m.mode === 'custom' ? 'CUSTOM' : 'BLIND'));
    const modeCls = m.draftMode === 'draft' ? 'bsm-tag draft' : 'bsm-tag';
    const dmgChamps = Math.round(Number(m.dmgChamps) || 0);
    const teamDmg = Math.round(Number(m.teamDmgChamps) || 0);
    const sharePct = teamDmg > 0 ? ` (${Math.round((dmgChamps / teamDmg) * 100)}%)` : '';
    const dmgStructs = Math.round(Number(m.dmgStructs) || 0);
    const dmgTaken = Math.round(Number(m.dmgTaken) || 0);
    const healShield = Math.round(Number(m.healShield) || 0);
    const ccMs = Math.max(0, Math.round(Number(m.ccMs) || 0));
    const gpm = Math.max(0, Math.round(Number(m.gpm) || ((m.gold | 0) / mins)));
    const wards = Math.round(Number(m.wardsPlaced) || 0);
    const awards = Array.isArray(m.awards) ? m.awards.filter(Boolean).slice(0, 4) : [];
    const relTime = fmtRelativeTs(m.ts);
    const scorePair = (m.blueKills || m.redKills) ? `${m.blueKills | 0}-${m.redKills | 0}` : '';

    const items = Array.from({ length: 6 }, (_, i) => String(m.items?.[i] || ''));
    const itemsHtml = items.map((itemId) => {
      if (itemId && ITEMS[itemId]) {
        return `<span class="bsm-mh-it" title="${esc(ITEMS[itemId].name)}">${itemIconHtml(itemId, 22)}</span>`;
      }
      if (itemId) {
        return `<span class="bsm-mh-it" title="${esc(itemId)}">${itemIconHtml(itemId, 22)}</span>`;
      }
      return '<span class="bsm-mh-it empty"></span>';
    }).join('');

    const awardsHtml = awards.length
      ? `<div class="bsm-mh-awards">${awards.map(awardChipHtml).join('')}</div>`
      : '';

    const card = h('div', { class: `bsm-mh-card ${m.win ? 'win' : 'loss'}` });
    const row = h('div', { class: `bsm-mh-row ${m.win ? 'win' : 'loss'}` });
    row.setAttribute('role', 'button');
    row.setAttribute('tabindex', '0');
    row.setAttribute('aria-expanded', 'false');
    row.innerHTML = `<div class="bsm-mh-id">`
      + `${champCrestSvg(m.champ, 40)}`
      + `<div class="bsm-mh-who">`
      + `<div class="bsm-mh-top"><span class="bsm-mh-wl">${m.win ? 'VICTORY' : 'DEFEAT'}</span><span class="bsm-mh-cname">${esc(cname)}</span>${roleBadgeMarkup(roleTag, 11)}</div>`
      + `<div class="bsm-mh-sub"><span class="${modeCls}">${modeLabel}</span><span>Lv ${m.level || 1}</span>${scorePair ? `<span>Team ${scorePair}</span>` : ''}${relTime ? `<span>${esc(relTime)}</span>` : ''}</div>`
      + awardsHtml
      + `</div></div>`
      + `<div class="bsm-mh-stats">`
      + `<div class="bsm-mh-kda"><b>${m.kills | 0} / ${m.deaths | 0} / ${m.assists | 0}</b><small>${kdaRatio} KDA</small></div>`
      + `<div class="bsm-mh-farm">`
      + `<span>${hudIconHtml('bug', 12, '#7ed957')}${m.cs | 0} CS (${csPerMin}/m)</span>`
      + `<span>${hudIconHtml('deadlineClock', 12, '#93adc2')}${fmtDurMs(m.durationMs)}</span>`
      + `<span>${hudIconHtml('gold', 12, '#ffd23f')}${(m.gold | 0).toLocaleString('en-US')}g (${gpm} ${esc(gpmLbl)})</span>`
      + `</div>`
      + `<div class="bsm-mh-dmg">Champs: ${dmgChamps.toLocaleString('en-US')}${sharePct} · Structs: ${dmgStructs.toLocaleString('en-US')} · Wards: ${wards}</div>`
      + `</div>`
      + `<div class="bsm-mh-items">${itemsHtml}</div>`
      + `<div class="bsm-mh-gcol">${gradeBadgeHtml(m.grade, true)}<span class="bsm-mh-xp">+${m.masteryXp | 0} XP</span><span class="bsm-mh-det-btn"><span>${esc(detailsLbl)}</span><span class="bsm-mh-chev">v</span></span></div>`;

    const barMaxDmg = Math.max(1000, dmgChamps, dmgStructs, dmgTaken, healShield);
    const barRow = (lbl, valTxt, frac, col) => {
      const pct = Math.round(Math.max(0, Math.min(1, frac)) * 100);
      return `<div class="bsm-mh-trow">`
        + `<span class="bsm-mh-tlbl">${esc(lbl)}</span>`
        + `<div class="bsm-mh-tbar"><i style="width:${pct}%;background:${col}"></i></div>`
        + `<span class="bsm-mh-tval">${esc(valTxt)}</span>`
        + `</div>`;
    };
    const drawer = h('div', { class: 'bsm-mh-drawer', hidden: true });
    drawer.innerHTML = `<div class="bsm-mh-tgrid">`
      + barRow('Damage to Champs', `${dmgChamps.toLocaleString('en-US')}${sharePct}`, dmgChamps / barMaxDmg, 'linear-gradient(90deg,#ff5e5e,#ff9a5c)')
      + barRow('Damage to Structures', dmgStructs.toLocaleString('en-US'), dmgStructs / barMaxDmg, 'linear-gradient(90deg,#f59e0b,#ffd23f)')
      + barRow(dmgTakenLbl, dmgTaken.toLocaleString('en-US'), dmgTaken / barMaxDmg, 'linear-gradient(90deg,#38bdf8,#60a5fa)')
      + barRow(healShieldLbl, healShield.toLocaleString('en-US'), healShield / barMaxDmg, 'linear-gradient(90deg,#22c55e,#5ef2e6)')
      + barRow(gpmLbl, `${gpm} g/m`, gpm / 750, 'linear-gradient(90deg,#c89b3c,#fff0a6)')
      + barRow('Wards Placed', `${wards}${ccMs > 0 ? ` · CC ${(ccMs / 1000).toFixed(1)}s` : ''}`, wards / 15, 'linear-gradient(90deg,#a855f7,#e879f9)')
      + `</div>`;

    const toggleDrawer = () => {
      click();
      const nextOpen = drawer.hidden;
      drawer.hidden = !nextOpen;
      card.classList.toggle('open', nextOpen);
      row.setAttribute('aria-expanded', String(nextOpen));
    };
    row.addEventListener('click', toggleDrawer);
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleDrawer(); }
    });

    card.append(row, drawer);
    listEl.append(card);
  }
  body.append(listEl);
}

function renderMasteryTab(body) {
  const masteryMap = readAllChampMastery();
  let sortBy = 'points';
  let laneFilter = 'all';

  let totalLevel = 0;
  let totalPoints = 0;
  const allRows = CHAMPION_IDS.map((id) => {
    const def = CHAMPIONS[id] || { name: id, lane: 'mid' };
    const raw = masteryMap[id] || {};
    const points = Math.max(0, Math.floor(Number(raw.points) || 0));
    const games = Math.max(0, Math.floor(Number(raw.games) || 0));
    const wins = Math.max(0, Math.floor(Number(raw.wins) || 0));
    const sCount = Math.max(0, Math.floor(Number(raw.sCount) || 0));
    const bestGrade = typeof raw.bestGrade === 'string' && GRADE_RANK[raw.bestGrade] ? raw.bestGrade : '';
    const lv = masteryLevelForPoints(points);
    totalLevel += lv.level;
    totalPoints += points;
    return {
      id,
      name: def.name || id,
      roleTag: laneToRoleTag(def.lane) || 'mid',
      points,
      games,
      wins,
      winRate: games > 0 ? wins / games : -1,
      sCount,
      bestGrade,
      lv,
    };
  });

  const barEl = h('div', { class: 'bsm-mast-bar' });
  const sortGroup = h('div', { class: 'bsm-pill-group' });
  const laneGroup = h('div', { class: 'bsm-pill-group' });
  const totEl = h('div', { class: 'bsm-mast-tot' });
  totEl.innerHTML = `${masteryCrestHtml(6, 20)}<span>TOTAL LEVEL: ${totalLevel} / ${CHAMPION_IDS.length * 7}</span><span class="bsm-sub">(${totalPoints.toLocaleString('en-US')} PTS)</span>`;
  barEl.append(sortGroup, laneGroup, totEl);

  const gridEl = h('div', { class: 'bsm-mast-grid' });
  body.append(barEl, gridEl);

  const SORTS = [
    ['points', 'POINTS'],
    ['level', 'LEVEL'],
    ['winrate', 'WINRATE'],
    ['games', 'GAMES'],
    ['name', 'NAME'],
  ];
  const LANES = ['all', ...ROLE_TAGS];

  const drawControls = () => {
    sortGroup.replaceChildren(...SORTS.map(([id, label]) => h('button', {
      type: 'button',
      class: `bsm-pill${sortBy === id ? ' on' : ''}`,
      onclick: () => { click(); sortBy = id; drawControls(); drawGrid(); },
    }, label)));

    laneGroup.replaceChildren(...LANES.map((tag) => h('button', {
      type: 'button',
      class: `bsm-pill${laneFilter === tag ? ' on' : ''}`,
      onclick: () => { click(); laneFilter = tag; drawControls(); drawGrid(); },
    }, tag.toUpperCase())));
  };

  const drawGrid = () => {
    gridEl.replaceChildren();
    const list = allRows.filter((r) => laneFilter === 'all' || r.roleTag === laneFilter);
    list.sort((a, b) => {
      if (sortBy === 'level') return b.lv.level - a.lv.level || b.points - a.points || a.name.localeCompare(b.name);
      if (sortBy === 'winrate') return b.winRate - a.winRate || b.games - a.games || b.points - a.points;
      if (sortBy === 'games') return b.games - a.games || b.points - a.points || a.name.localeCompare(b.name);
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return b.points - a.points || b.games - a.games || a.name.localeCompare(b.name);
    });

    for (const r of list) {
      const played = r.games > 0 || r.points > 0;
      const pct = Math.round(Math.max(0, Math.min(1, r.lv.progress)) * 100);
      const wrText = r.games > 0 ? `${Math.round((r.wins / r.games) * 100)}% WR` : 'Unplayed';
      const ptsNext = r.lv.next != null ? r.lv.next.toLocaleString('en-US') : 'MAX';
      const fillCol = r.lv.level >= 6 ? '#ff3ef2' : (r.lv.level >= 4 ? '#ffd23f' : '#0ac8b9');
      const card = h('div', { class: `bsm-mast-card${played ? (r.lv.level >= 5 ? ' hi' : '') : ' unplayed'}` });
      card.innerHTML = `<div class="bsm-mast-top">`
        + `${champCrestSvg(r.id, 42)}`
        + `<div class="bsm-mast-info">`
        + `<div class="bsm-mast-nm"><span>${esc(r.name)}</span>${roleBadgeMarkup(r.roleTag, 11, true)}</div>`
        + `<div class="bsm-mast-lv">Lv ${r.lv.level} · ${esc(r.lv.title)}</div>`
        + `</div>`
        + `${masteryCrestHtml(r.lv.level, 30)}`
        + `</div>`
        + `<div class="bsm-pb"><i style="width:${pct}%;background:${fillCol}"></i></div>`
        + `<div class="bsm-mast-pts"><span>${r.points.toLocaleString('en-US')} / ${ptsNext} PTS</span><span>${pct}%</span></div>`
        + `<div class="bsm-mast-foot">`
        + `<span>${r.games}G · ${r.wins}W · ${wrText}</span>`
        + `<span style="display:inline-flex;align-items:center;gap:4px">${r.sCount > 0 ? `<span class="bsm-sbadge">S x${r.sCount}</span>` : ''}${r.bestGrade ? gradeBadgeHtml(r.bestGrade) : ''}</span>`
        + `</div>`;
      gridEl.append(card);
    }
  };

  drawControls();
  drawGrid();
}

function renderTrophiesTab(body) {
  const tro = readTrophiesSnapshot();
  const wallTitle = tr('trophy.wall', 'OFFICE TROPHY WALL');
  const progTxt = tr('trophy.progress', '{done}/{total}', { done: tro.unlocked | 0, total: tro.total | 0 });
  const unlockedLbl = tr('trophy.unlocked', 'UNLOCKED');
  const lockedLbl = tr('trophy.locked', 'LOCKED');
  const masterPct = tro.total > 0 ? Math.round((tro.unlocked / tro.total) * 100) : 0;

  body.append(careerHeader());

  const ribbon = h('div', { class: 'bsm-tr-rib' });
  ribbon.innerHTML = `<div class="bsm-tr-rib-l">`
    + `<span class="bsm-tr-badge lg">${hudIconHtml('trophy', 26, '#ffd23f')}</span>`
    + `<div><div class="bsm-tr-rib-t">${esc(wallTitle)}</div>`
    + `<div class="bsm-tr-rib-sub">${esc(progTxt)} · ${masterPct}%</div></div>`
    + `</div>`
    + `<div class="bsm-tr-rib-bar"><div class="bsm-pb"><i style="width:${masterPct}%;background:linear-gradient(90deg,#0ac8b9,#ffd23f)"></i></div></div>`;
  body.append(ribbon);

  const grid = h('div', { class: 'bsm-tr-grid' });
  for (const item of tro.items) {
    const fb = TROPHY_FALLBACK_META[item.id] || { title: item.id, desc: '', col: '#0ac8b9' };
    const titleTxt = tr(item.titleKey || `trophy.${item.id}.title`, fb.title);
    const descTxt = tr(item.descKey || `trophy.${item.id}.desc`, fb.desc);
    const pct = Math.max(0, Math.min(100, Math.round(Number(item.pct) || 0)));
    const statusTxt = item.done ? unlockedLbl : lockedLbl;
    const fill = item.done
      ? 'linear-gradient(90deg,#c89b3c,#ffe394)'
      : `linear-gradient(90deg,#0891b2,${fb.col})`;

    const card = h('div', {
      class: `bsm-tr-card${item.done ? ' done' : ' lock'}`,
      style: `--tc:${item.done ? '#ffd23f' : fb.col}`,
      'data-trophy': item.id,
    });
    card.innerHTML = `<div class="bsm-tr-head">`
      + `<span class="bsm-tr-badge">${trophyIconMarkup(item.iconKey, item.id, item.done, 24)}</span>`
      + `<div class="bsm-tr-meta">`
      + `<div class="bsm-tr-title-row"><span class="bsm-tr-nm">${esc(titleTxt)}</span>`
      + `<span class="bsm-tr-pill${item.done ? ' done' : ''}">${item.done ? hudIconHtml('check', 11, '#081018') : hudIconHtml('lock', 11, '#7f99ad')}<span>${esc(statusTxt)}</span></span>`
      + `</div>`
      + `<div class="bsm-tr-desc">${esc(descTxt)}</div>`
      + `</div></div>`
      + `<div class="bsm-pb"><i style="width:${pct}%;background:${fill}"></i></div>`
      + `<div class="bsm-tr-foot"><span>${item.current | 0} / ${item.target | 0}</span><span>${pct}%</span></div>`;
    grid.append(card);
  }
  body.append(grid);
}

export function openCareer({ tab = 'overview', onClose } = {}) {
  const initialTab = tab === 'stats' || !tab ? 'overview' : tab;
  const m = modal({
    title: 'CAREER',
    titleIconHtml: hudIconHtml('medal', 18, '#ffd23f'),
    accent: '#ffd23f',
    modalClass: 'bsm-career-modal',
    onClose,
    startTab: initialTab,
    tabs: [
      ['overview', 'OVERVIEW'],
      ['trophies', tr('trophy.tab', 'TROPHIES')],
      ['history', 'MATCH HISTORY'],
      ['mastery', 'MASTERY'],
      ['hats', 'HATS'],
      ['today', 'TODAY'],
    ],
    onTab(id, body, modalApi) {
      const k = SaveManager.getCareer();
      if (id === 'overview' || id === 'stats') {
        renderOverviewTab(modalApi, body, k);
      } else if (id === 'trophies') {
        renderTrophiesTab(body);
      } else if (id === 'history') {
        renderMatchHistoryTab(body);
      } else if (id === 'mastery') {
        renderMasteryTab(body);
      } else if (id === 'hats') {
        const owned = HATS.filter((x) => x.unlock && isHatUnlocked(x, k)).length;
        const info = h('div', { class: 'bsm-sub', style: 'text-align:center;margin-top:10px;font-size:14px' }, 'Tap a hat to wear it. Locked hats show how to earn them.');
        const grid = h('div', { class: 'bsm-grid g6' });
        const draw = () => {
          grid.replaceChildren();
          const eq = SaveManager.getHat();
          for (const x of HATS) {
            const ok = isHatUnlocked(x, k);
            const on = (x.id || '') === (eq || '');
            const p = x.unlock ? hatProgress(x, k) : null;
            grid.append(h('button', {
              class: 'bsm-hat' + (on ? ' on' : '') + (ok ? '' : ' lock'),
              onclick: () => {
                click();
                if (!ok) {
                  info.textContent = `LOCKED · ${x.name}: ${x.unlock.label} (${p.cur}/${p.at})`;
                  return;
                }
                SaveManager.setHat(x.id);
                info.textContent = x.id ? `${x.name} equipped. You'll wear it in Personal and Team 5v5.` : 'Hat off. Bold.';
                draw();
              },
            },
            h('span', { class: 'e' }, htmlSpan(hatIconMarkup(x.id, ok, 26))),
            h('span', { class: 'n' }, x.name),
            p ? bar(p.frac, ok ? '#39ff14' : '#00d9ff') : null,
            h('span', { class: 'p' }, on ? 'WEARING' : ok ? 'tap to wear' : p ? `${p.cur}/${p.at}` : '')));
          }
        };
        draw();
        body.append(
          h('div', { class: 'bsm-gold', style: 'text-align:center;margin-bottom:10px' }, `${owned}/${HATS.length - 1} hats unlocked · cosmetic only · worn in Personal and Team 5v5`),
          grid,
          info,
        );
      } else {
        const ms = Progress.today();
        const done = ms.filter((x) => x.done).length;
        const streak = SaveManager.getLiveStreak(dayKey());
        body.append(
          careerHeader(),
          h('h4', { class: 'bsm-gold' }, `TODAY'S MISSIONS · ${done}/${ms.length}`),
          ms.map((x) => {
            const md = MISSION_MODES[x.mode] || MISSION_MODES.arena;
            return h('div', {
              class: 'bsm-panel',
              style: `--pc:${x.done ? '#39ff14' : '#00d9ff'};margin-bottom:8px;display:grid;grid-template-columns:auto 1fr minmax(80px,200px) auto;gap:12px;align-items:center`,
            },
            htmlSpan(missionModeIconMarkup(x.mode, 22)),
            h('div', null, h('div', { style: x.done ? 'color:#8fa8b8' : '' }, cleanText(x.text)), h('div', { class: 'bsm-sub' }, md.label)),
            bar(x.progress / x.goal, x.done ? '#39ff14' : '#00d9ff'),
            h('b', { style: `color:${x.done ? '#7ed957' : '#00cfff'};display:inline-flex;align-items:center;gap:4px` },
              x.done ? htmlSpan(hudIconHtml('check', 14, '#7ed957')) : null,
              x.done ? 'done' : `${x.progress}/${x.goal}`));
          }),
          h('div', { style: 'color:#ffb347;text-align:center;margin-top:12px' }, done === ms.length
            ? `All done today! Come back tomorrow to keep the ${streak}-day streak.`
            : `Finish all ${ms.length} today to ${streak > 0 ? `extend your ${streak}-day streak` : 'start a streak'}. 3-day and 7-day streaks unlock hats.`),
        );
        const nh = nextHat(k);
        body.append(
          h('div', { class: 'bsm-gold', style: 'text-align:center;margin-top:10px' }, nh
            ? `Next hat: ${nh.hat.name} -- ${nh.hat.unlock.label} (${nh.cur}/${nh.at})`
            : 'Every hat unlocked. HR is concerned.'),
          nh ? bar(nh.frac, '#ffd23f') : null,
        );
      }
    },
  });
  return m;
}

// ------------------------------------------------------------------ LEADERBOARD
export function openLeaderboard({ onClose } = {}) {
  const m = modal({
    title: 'OFFICE RANKS · TEAM MODE',
    titleIconHtml: hudIconHtml('trophy', 18, '#ffd23f'),
    accent: '#ffd23f',
    onClose,
  });
  m.body.append(h('div', { class: 'bsm-sub', style: 'text-align:center;padding:30px' }, 'loading the rankings...'));
  Promise.all([fetchMe(), fetchLeaderboard()]).then(([me, top]) => {
    if (m.closed) return;
    m.body.replaceChildren();
    if (!me && !top) {
      m.body.append(h('div', { style: 'color:#ff8a8a;text-align:center;padding:30px;display:flex;flex-direction:column;align-items:center;gap:8px' },
        htmlSpan(hudIconHtml('warn', 26, '#ff8a8a')),
        "Can't reach the ranking server. Ranks are kept by the online server. Try again when it is up."));
      return;
    }
    const r = me?.rank;
    const tier = r ? (TIERS.find((x) => x.id === r.tier) || TIERS[0]) : TIERS[0];
    if (r) {
      const rankRow = h('div', { style: 'display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;align-items:center' });
      const titleEl = h('b', { style: `font:900 22px "Arial Black",sans-serif;color:${tier.css};display:inline-flex;align-items:center;gap:7px` });
      titleEl.innerHTML = `${tierIconMarkup(tier.id, tier.css, 22)}<span>${esc(r.label)}</span>${renderStarIcons(r.starText || '', 14)}`;
      rankRow.append(titleEl, h('b', null, `${r.wins}W ${r.losses}L (${r.games ? Math.round((r.wins / r.games) * 100) : 0}%)`));
      m.body.append(h('div', { class: 'bsm-panel', style: `--pc:${tier.css}` },
        rankRow,
        h('div', { class: 'bsm-gold', style: 'font-size:13px;margin-top:4px' },
          `${r.lp} LP${r.place ? ` · #${r.place} in the office` : ''}`
          + (r.placementLeft > 0 ? ` · placement ${r.games}/${PLACEMENT_GAMES}: you climb fast` : ` · peak ${rankOf(r.peak, PLACEMENT_GAMES).label}`)),
        bar(r.lp / 100, tier.css)));
    }
    m.body.append(
      h('div', { class: 'bsm-ladder' }, TIERS.map((x) => {
        const sp = h('span', {
          style: `color:${x.css};border-color:${x.css}${r && x.id === r.tier ? '' : '66'};${r && x.id === r.tier ? `background:${x.css}33` : ''};display:inline-flex;align-items:center;justify-content:center;gap:4px`,
        });
        sp.innerHTML = `${tierIconMarkup(x.id, x.css, 13)}<span>${esc(x.name)}</span>`;
        return sp;
      })),
      h('div', { class: 'bsm-sub' }, 'Start: Intern IV. Win = +1 star, loss = -1 star. 5 stars = next division.'),
    );
    const list = Array.isArray(top) ? top : [];
    if (!list.length) {
      m.body.append(h('div', { class: 'bsm-gold', style: 'text-align:center;padding:18px' }, 'Nobody has played a ranked match yet. Win one (quick play or custom rooms) to top the board!'));
      return;
    }
    let page = 0;
    const PAGE = 20;
    const pages = Math.ceil(list.length / PAGE);
    const box = h('div', { style: 'margin-top:10px' });
    const pg = h('div', { class: 'bsm-sub', style: 'text-align:center;margin-top:8px' });
    const placeBadge = (n) => {
      if (n === 1) return htmlSpan(hudIconHtml('crown', 16, '#ffd23f'));
      if (n === 2) return htmlSpan(hudIconHtml('medal', 16, '#cbd5e1'));
      if (n === 3) return htmlSpan(hudIconHtml('medal', 16, '#d97706'));
      return `${n}.`;
    };
    const render = () => {
      box.replaceChildren();
      list.slice(page * PAGE, page * PAGE + PAGE).forEach((p, k) => {
        const n = page * PAGE + k + 1;
        const tt = TIERS.find((x) => x.id === p.tier) || TIERS[0];
        const mine = me && p.id === me.id;
        const tierCell = h('span', { style: `color:${tt.css};display:inline-flex;align-items:center;gap:4px` });
        tierCell.innerHTML = `${tierIconMarkup(tt.id, tt.css, 13)}<span>${esc(p.label)}</span>`;
        const winCell = h('span', { class: 'bsm-gold', style: 'display:inline-flex;align-items:center;gap:4px' });
        winCell.innerHTML = `${renderStarIcons(p.starText || '', 11)}<span>${p.wins}W</span>`;
        box.append(h('div', { class: 'bsm-lbrow' + (mine ? ' me' : '') },
          placeBadge(n),
          `${String(p.name || 'Player').slice(0, 16)}${mine ? ' (you)' : ''}`,
          tierCell,
          winCell));
      });
      pg.textContent = pages > 1 ? `page ${page + 1} / ${pages}` : `${list.length} ranked player${list.length === 1 ? '' : 's'}`;
    };
    render();
    m.body.append(box, pg);
    if (pages > 1) {
      m.body.append(h('div', { class: 'bsm-row', style: 'margin-top:8px' },
        h('button', { class: 'bsm-btn', style: '--c:#ffd23f;min-width:80px', onclick: () => { click(); page = (page + pages - 1) % pages; render(); } }, 'PREV'),
        h('button', { class: 'bsm-btn', style: '--c:#ffd23f;min-width:80px', onclick: () => { click(); page = (page + 1) % pages; render(); } }, 'NEXT')));
    }
  });
  return m;
}

// ------------------------------------------------------------------ WELCOME / RENAME
/** mode 'welcome' -> onChoice('campaign'|'online'|'menu', name); mode 'rename' -> onDone(name). */
export function openWelcome({ mode = 'welcome', onChoice, onDone, onClose } = {}) {
  const welcome = mode === 'welcome';
  const m = modal({
    title: welcome ? 'WELCOME, NEW HIRE!' : 'YOUR NAME',
    titleIconHtml: hudIconHtml(welcome ? 'sparkle' : 'sliders', 18, '#39ff14'),
    accent: '#39ff14',
    closable: !welcome,
    onClose,
  });
  const input = h('input', {
    class: 'bsm-input',
    type: 'text',
    maxlength: '32',
    autocomplete: 'off',
    spellcheck: 'false',
    lang: 'vi',
    placeholder: 'your name',
    enterkeyhint: 'done',
    value: SaveManager.getPlayerName(),
  });
  const finish = (choice) => {
    const name = SaveManager.setPlayerName(input.value);
    if (welcome) SaveManager.setFlag('welcomeSeen', true);
    m.close(true);
    if (welcome) onChoice?.(choice, name); else onDone?.(name);
    onClose?.();
  };
  if (welcome) {
    m.body.append(
      h('div', { style: 'text-align:center;font-size:17px' }, 'HR lost your paperwork, so just smash bugs.'),
      h('div', { class: 'bsm-sub', style: 'text-align:center;margin:6px 0 16px' }, 'Bugs are eating the deadline. You have a laptop. Do the math.'),
    );
  }
  m.body.append(
    h('div', { class: 'bsm-gold', style: 'text-align:center;margin:8px 0;font:900 16px "Arial Black",sans-serif' }, 'What should the office call you?'),
    input,
    h('div', { class: 'bsm-sub', style: 'text-align:center;margin-top:8px' }, 'max 16 characters · Unicode callsigns supported'),
  );
  if (welcome) {
    m.body.append(
      h('div', { class: 'bsm-pick' },
        h('button', { class: 'bsm-btn', onclick: () => { click(); finish('campaign'); } }, htmlSpan(hudIconHtml('play', 16, '#39ff14')), 'START TRAINING'),
        h('button', { class: 'bsm-btn', style: '--c:#00d9ff', onclick: () => { click(); finish('online'); } }, htmlSpan(hudIconHtml('target', 16, '#00d9ff')), 'JUMP ONLINE')),
      h('div', { style: 'text-align:center;margin-top:8px' }, h('button', { class: 'bsm-link', onclick: () => finish('menu') }, 'look around the menu first')),
    );
  } else {
    m.body.append(h('div', { class: 'bsm-pick' },
      h('button', { class: 'bsm-btn', onclick: () => { click(); finish('save'); } }, 'SAVE'),
      h('button', { class: 'bsm-btn', style: '--c:#8a94a8', onclick: () => m.close() }, 'CANCEL')));
  }
  input.addEventListener('keydown', (ev) => {
    ev.stopPropagation();
    if (ev.isComposing || ev.keyCode === 229) return;
    if (ev.key === 'Enter') { ev.preventDefault(); finish(welcome ? 'campaign' : 'save'); }
  });
  input.addEventListener('keyup', (ev) => ev.stopPropagation());
  if (!isTouch()) setTimeout(() => { if (!m.closed) input.focus(); }, 160);
  return m;
}

export function toast(msg) {
  const el = h('div', { class: 'bsm-toast' }, cleanText(msg));
  document.body.append(el);
  setTimeout(() => el.remove(), 2500);
}
