// hud/endscreen.js - Post-match modal with SUMMARY & SPRINT TELEMETRY CHARTS tabs,
// MVP, YOUR SHIFT strip, career progress, neutral spectator banner, and clipboard export.
// Zero raw emoji characters anywhere.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// createEndScreen({root, source, hooks:{onPlayAgain, onExit}, toast}) -> {
//   update(st, phase, srvNow), isOpen(), show(payload?), hide(), dispose()
// }
import { CHAMPIONS } from '../../../shared/moba/champions.js';
import { ITEMS } from '../../../shared/moba/items.js';
import { TEAM_INFO } from '../../../shared/moba/rules.js';
import {
  AWARD_META,
  computeMatchAwards,
  computeMatchGrade,
  masteryLevelForPoints,
  GRADE_STYLE,
  laneToRoleTag,
  roleTagToLane,
  parseDraftJson,
  normalizeDraftMode,
} from '../../../shared/moba/progression.js';
import { Progress } from '../../core/Progress.js';
import { SaveManager } from '../../core/SaveManager.js';
import { AudioManager } from '../../core/AudioManager.js';
import { t, onLangChange } from '../../core/I18n.js';
import { HATS, hatProgress, isHatUnlocked } from '../../data/cosmetics.js';
import { esc } from './tooltip.js';
import { hudIconHtml, statIconHtml, itemIconHtml, teamIconHtml } from './shop.js';
import * as SelectIcons from './select-icons.js';

const toArr = (a) => (!a ? [] : Array.isArray(a) ? a : Array.from(a));
const tr = (key, fallback) => { const s = t(key); return s && s !== key ? s : fallback; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const WIN = ['Merged to main, CI is green. Go home early.', 'Shipped on a Friday. Nothing broke. Legendary.', 'Zero bugs in prod. (Theirs, on the other hand...)'];
const LOSE = ['Root cause: skill issue. Action items: 47.', 'It worked on your machine. It did not work in prod.', 'Your Production Server crashed. Post-mortem at 9am.'];
const SPEC_SUB = 'Spectator feed complete. Review full match telemetry below.';
const fmt = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const kda = (r) => ((r.kills + r.assists) / Math.max(1, r.deaths));
const kdaStr = (r) => (r.deaths === 0 ? (r.kills + r.assists > 0 ? 'PERFECT' : '0.0') : kda(r).toFixed(1));
const score = (r) => kda(r) * 10 + r.kills * 2 + (r.gold || 0) / 400 + r.cs / 25;

const STAR_FILLED_CH = String.fromCharCode(0x2605);
const STAR_EMPTY_CH = String.fromCharCode(0x2606);
const ROMAN_LV = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const ROLE_COLOR = { top: '#f59e0b', jg: '#22c55e', mid: '#a855f7', bot: '#38bdf8', sup: '#f472b6' };

function champCrestSvg(champId, size = 44) {
  return SelectIcons.champCrestSvg(champId, size);
}

function fallbackMasteryCrestSvg(level, size = 32) {
  const lv = Math.max(1, Math.min(7, Math.floor(Number(level) || 1)));
  const s = Math.max(16, Math.round(Number(size) || 32));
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

function masteryCrestHtml(level, size = 32) {
  if (typeof SelectIcons.masteryCrestSvg === 'function') {
    return SelectIcons.masteryCrestSvg(level, size);
  }
  return fallbackMasteryCrestSvg(level, size);
}

function roleTagBadgeHtml(roleTag, size = 12) {
  const tag = laneToRoleTag(roleTag) || 'mid';
  if (typeof SelectIcons.roleIconHtml === 'function') {
    return `<span class="ep-role" style="--rc:${ROLE_COLOR[tag] || '#94a3b8'}">${SelectIcons.roleIconHtml(tag, size)}<span>${tag.toUpperCase()}</span></span>`;
  }
  if (typeof SelectIcons.roleBadgeHtml === 'function') {
    return SelectIcons.roleBadgeHtml(tag, { size });
  }
  const lane = roleTagToLane(tag) || 'mid';
  const ic = typeof SelectIcons.laneIconHtml === 'function' ? SelectIcons.laneIconHtml(lane, size) : '';
  return `<span class="ep-role" style="--rc:${ROLE_COLOR[tag] || '#94a3b8'}">${ic}<span>${tag.toUpperCase()}</span></span>`;
}

function buildMenuExitHref() {
  try {
    const qs = new URLSearchParams(location.search);
    const next = new URLSearchParams();
    next.set('scene', 'menu');
    const r = qs.get('renderer');
    if (r === '2d' || r === '3d') next.set('renderer', r);
    const srv = qs.get('server');
    if (srv) next.set('server', srv);
    return `${location.pathname}?${next.toString()}`;
  } catch (_) {
    return `${location.pathname}?scene=menu`;
  }
}

function renderStarText(raw) {
  const s = String(raw || '');
  if (!s) return '';
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === STAR_FILLED_CH) out += hudIconHtml('starFilled', 12, '#f0d58a');
    else if (ch === STAR_EMPTY_CH) out += hudIconHtml('star', 12, '#64748b');
    else out += esc(ch);
  }
  return out;
}

const TELEMETRY_METRICS = [
  { id: 'dmgChamps', labelKey: 'end.metric.dmgChamps', fmt: (v) => Math.round(v).toLocaleString('en-US') },
  { id: 'dmgStructs', labelKey: 'end.metric.dmgStructs', fmt: (v) => Math.round(v).toLocaleString('en-US') },
  { id: 'dmgTaken', labelKey: 'end.metric.dmgTaken', fmt: (v) => Math.round(v).toLocaleString('en-US') },
  { id: 'healShield', labelKey: 'end.metric.healShield', fmt: (v) => Math.round(v).toLocaleString('en-US') },
  { id: 'gpm', labelKey: 'end.metric.gpm', fmt: (v) => `${Math.round(v).toLocaleString('en-US')}/m` },
  { id: 'ccMs', labelKey: 'end.metric.ccMs', fmt: (v) => `${(v / 1000).toFixed(1)}s` },
  { id: 'wardsPlaced', labelKey: 'end.metric.wardsPlaced', fmt: (v) => Math.round(v).toLocaleString('en-US') },
];

const END_CSS_ID = 'bsx-end-v2-css';
const END_CSS = `
#bsh-root .end-box{
  width:min(960px,97vw);
  max-height:92vh;
  display:flex;
  flex-direction:column;
  overflow:hidden;
  padding:14px 18px;
  text-align:center;
  background:var(--panel-bg,linear-gradient(160deg,rgba(11,21,31,.97),rgba(6,11,18,.98)));
  border:2px solid #7ed957;
  border-radius:6px;
  box-shadow:0 24px 80px rgba(0,0,0,.85);
}
#bsh-root .end-box.lose{border-color:#ff6b6b}
#bsh-root .end-box.spec-blue{border-color:#38bdf8}
#bsh-root .end-box.spec-red{border-color:#f87171}
#bsh-root .end-t{
  display:inline-flex;align-items:center;justify-content:center;gap:10px;
  font:800 32px/1.1 "Segoe UI",system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;
}
#bsh-root .end-box.spec-blue .end-t{color:#38bdf8}
#bsh-root .end-box.spec-red .end-t{color:#f87171}
#bsh-root .end-s{
  display:inline-flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;
  margin-top:5px;font-size:13px;color:#cfd8e8;
}
#bsh-root .end-mvp{
  margin:8px auto 6px;
  display:inline-flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;
  padding:4px 14px;font-size:13px;color:#ffd23f;
  border:1px solid #c89b3c;border-radius:4px;background:rgba(42,34,8,.85);
}
#bsh-root .end-prog{
  margin:2px 0 6px;padding:7px 12px;
  display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;
  background:linear-gradient(90deg,rgba(9,18,29,.94),rgba(13,26,40,.92));
  border:1px solid rgba(72,114,132,.46);border-radius:5px;text-align:left;
}
#bsh-root .ep-grade-wrap{display:flex;align-items:center;gap:9px;min-width:0}
#bsh-root .ep-grade{
  min-width:46px;height:36px;padding:0 10px;border-radius:4px;
  display:inline-flex;align-items:center;justify-content:center;
  font:900 20px/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.03em;
  border:1.5px solid var(--gb,#f0d58a);color:var(--gc,#f0d58a);background:var(--gbg,rgba(240,213,138,.18));
  box-shadow:0 0 12px rgba(0,0,0,.35);
}
#bsh-root .ep-gmeta{display:flex;flex-direction:column;gap:3px}
#bsh-root .ep-glabel{
  display:inline-flex;align-items:center;gap:6px;
  font:800 10.5px/1 Consolas,monospace;letter-spacing:.09em;color:#8ea3b0;text-transform:uppercase;
}
#bsh-root .ep-score{font:700 12px/1 Consolas,monospace;color:#e6f1fa;font-variant-numeric:tabular-nums}
#bsh-root .ep-role{
  display:inline-flex;align-items:center;gap:3px;padding:1px 5px;border-radius:3px;
  font:800 10px/1 Consolas,monospace;color:var(--rc,#94a3b8);
  border:1px solid color-mix(in srgb,var(--rc,#94a3b8) 55%,transparent);
  background:color-mix(in srgb,var(--rc,#94a3b8) 14%,transparent);
}
#bsh-root .ep-mast-wrap{
  flex:1 1 240px;display:flex;align-items:center;gap:9px;min-width:210px;
}
#bsh-root .ep-mbody{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
#bsh-root .ep-mhead{
  display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;
  font:800 12px/1.1 "Segoe UI",system-ui,sans-serif;color:#f2f6fa;
}
#bsh-root .ep-mhead small{font:700 11px/1 Consolas,monospace;color:#93b0c4}
#bsh-root .ep-mbar{
  height:7px;border-radius:4px;overflow:hidden;
  background:rgba(4,9,16,.92);border:1px solid rgba(72,114,132,.36);
}
#bsh-root .ep-mfill{
  height:100%;border-radius:3px;
  background:linear-gradient(90deg,#0ac8b9,#f0d58a);
  transition:width .35s ease;
}
#bsh-root .ep-xp-wrap{display:flex;align-items:center;gap:7px;flex-wrap:wrap;justify-content:flex-end}
#bsh-root .ep-xp{
  display:inline-flex;align-items:center;gap:4px;padding:4px 9px;border-radius:4px;
  font:800 12px/1 Consolas,monospace;color:#5ef2e6;
  background:rgba(10,200,185,.14);border:1px solid rgba(10,200,185,.45);
}
#bsh-root .ep-promo{
  display:inline-flex;align-items:center;gap:4px;padding:4px 9px;border-radius:4px;
  font:800 11px/1 Consolas,monospace;letter-spacing:.05em;color:#ffe394;
  background:rgba(245,184,65,.18);border:1px solid #f5b841;
}
#bsh-root .end-tabs{
  display:flex;align-items:center;justify-content:center;gap:6px;
  margin:6px 0 8px;padding-bottom:8px;
  border-bottom:1px solid var(--steel-line,rgba(72,114,132,.42));
}
#bsh-root .end-tab{
  min-width:160px;min-height:32px;padding:5px 14px;
  display:inline-flex;align-items:center;justify-content:center;gap:6px;
  font:800 11.5px/1 Consolas,monospace;letter-spacing:.09em;text-transform:uppercase;
  color:#8ea3b0;background:rgba(10,20,30,.85);border:1px solid rgba(72,114,132,.42);border-radius:3px;cursor:pointer;
}
#bsh-root .end-tab:hover{color:#fff;border-color:#0ac8b9}
#bsh-root .end-tab.on{
  color:#060b12;background:linear-gradient(180deg,#f0d58a,#c89b3c);border-color:#fff5d1;
}
#bsh-root .end-scroll{
  flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding-right:2px;
  scrollbar-width:thin;scrollbar-color:rgba(10,200,185,.45) rgba(6,11,18,.6);
}
#bsh-root .end-scroll::-webkit-scrollbar{display:block;width:6px}
#bsh-root .end-scroll::-webkit-scrollbar-thumb{background:rgba(10,200,185,.45);border-radius:3px}
#bsh-root .et b{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;letter-spacing:.06em;text-transform:uppercase}
#bsh-root .er{
  display:grid;
  grid-template-columns:minmax(0,1.25fr) 34px 62px 48px 46px 56px 104px 128px;
  gap:6px;align-items:center;padding:4px 6px;
  border-bottom:1px solid rgba(72,114,132,.2);font-size:12px;
}
#bsh-root .er .nm{display:inline-flex;align-items:center;gap:5px;min-width:0}
#bsh-root .er .nm .er-txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#bsh-root .er-awds{display:inline-flex;align-items:center;gap:3px;flex-shrink:0}
#bsh-root .er-awd{
  display:inline-flex;align-items:center;gap:2px;padding:1px 5px;border-radius:3px;
  font:800 9px/1.15 Consolas,monospace;letter-spacing:.04em;text-transform:uppercase;
  color:var(--ac,#f5b841);border:1px solid color-mix(in srgb,var(--ac,#f5b841) 60%,transparent);
  background:color-mix(in srgb,var(--ac,#f5b841) 14%,rgba(6,11,18,.82));white-space:nowrap;
}
#bsh-root .er .er-mini{display:flex;flex-direction:column;gap:2px;min-width:0}
#bsh-root .er .er-mtop{
  display:flex;justify-content:space-between;align-items:baseline;gap:4px;
  font:700 9.5px/1 Consolas,monospace;color:#b9cedd;font-variant-numeric:tabular-nums;
}
#bsh-root .er .er-mtop small{color:#f0d58a;font-size:9px}
#bsh-root .er .er-mbar{
  height:5px;border-radius:2px;overflow:hidden;
  background:rgba(4,9,16,.92);border:1px solid rgba(72,114,132,.28);
}
#bsh-root .er .er-mbar i{display:block;height:100%;background:var(--tc,#38bdf8)}
#bsh-root .er .er-stat{display:inline-flex;align-items:center;gap:3px;font-family:Consolas,monospace;font-variant-numeric:tabular-nums}
#bsh-root .er .it{display:inline-flex;align-items:center;gap:2px}
#bsh-root .er .it i{
  display:inline-flex;align-items:center;justify-content:center;
  width:20px;height:20px;background:#060b12;border:1px solid rgba(72,114,132,.4);border-radius:2px;font-style:normal;
}
#bsh-root .end-shift{
  display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;
  margin:8px 0;padding:9px 12px;background:rgba(9,16,26,.9);border:1px solid rgba(72,114,132,.36);border-radius:4px;text-align:left;
}
#bsh-root .es-lab{font:800 10.5px/1 Consolas,monospace;letter-spacing:.1em;color:#f0d58a;margin-bottom:5px}
#bsh-root .es-badges{display:flex;gap:6px;flex-wrap:wrap}
#bsh-root .es-b{
  display:inline-flex;flex-direction:column;gap:2px;padding:4px 8px;border-radius:3px;
  background:rgba(16,32,43,.85);border:1px solid rgba(72,114,132,.36);
}
#bsh-root .es-b b{display:inline-flex;align-items:center;gap:4px;font-size:11px;color:#f2f6fa}
#bsh-root .es-b small{font-size:10px;color:#8ea3b0}
#bsh-root .es-r{display:flex;flex-direction:column;gap:4px}
#bsh-root .es-line{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:#dce6f0}
#bsh-root .es-line.ok{color:#7ed957}
#bsh-root .es-line.gold{color:#f0d58a}
#bsh-root .es-line.dim{color:#8ea3b0}
#bsh-root .erank{
  display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;
  margin-top:8px;font-size:13px;color:#ffd23f;
}
#bsh-root .erank > span{display:inline-flex;align-items:center;gap:4px}
#bsh-root .end-charts{text-align:left;display:flex;flex-direction:column;gap:10px;padding:2px 0 4px}
#bsh-root .ec-head{
  display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
}
#bsh-root .ec-title{
  display:inline-flex;align-items:center;gap:6px;
  font:800 12px/1 Consolas,monospace;letter-spacing:.1em;color:#7fe7de;text-transform:uppercase;
}
#bsh-root .ec-wait{font:600 11px/1 Consolas,monospace;color:#8ea3b0}
#bsh-root .ec-pills{display:flex;gap:5px;flex-wrap:wrap}
#bsh-root .ec-pill{
  min-height:28px;padding:4px 10px;border-radius:3px;cursor:pointer;
  font:750 11px/1 Consolas,monospace;letter-spacing:.03em;
  color:#9db4c4;background:rgba(10,20,30,.88);border:1px solid rgba(72,114,132,.4);
}
#bsh-root .ec-pill:hover{color:#fff;border-color:#0ac8b9}
#bsh-root .ec-pill.on{
  color:#060b12;font-weight:850;
  background:linear-gradient(180deg,#5ef2e6,#0ac8b9);border-color:#c6fff9;
}
#bsh-root .ec-cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#bsh-root .ec-col{
  padding:9px 10px;border-radius:4px;
  background:rgba(8,15,24,.88);border:1px solid rgba(72,114,132,.3);
  display:flex;flex-direction:column;gap:7px;
}
#bsh-root .ec-col.blue{border-top:2px solid #38bdf8}
#bsh-root .ec-col.red{border-top:2px solid #f87171}
#bsh-root .ec-chdr{
  display:flex;align-items:center;justify-content:space-between;
  padding-bottom:5px;border-bottom:1px solid rgba(72,114,132,.22);
  font:800 11.5px/1 Consolas,monospace;letter-spacing:.08em;text-transform:uppercase;
}
#bsh-root .ec-chdr b{display:inline-flex;align-items:center;gap:5px}
#bsh-root .ec-row{
  display:grid;grid-template-columns:26px minmax(0,1fr) 62px;gap:8px;align-items:center;
  padding:3px 4px;border-radius:3px;
}
#bsh-root .ec-row.me{background:rgba(240,213,138,.12);box-shadow:inset 2px 0 0 #f0d58a}
#bsh-root .ec-mid{display:flex;flex-direction:column;gap:3px;min-width:0}
#bsh-root .ec-nm{
  display:flex;align-items:center;gap:5px;font-size:12px;color:#e9f1f5;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
#bsh-root .ec-nm small{color:#7f99ad;font-size:10.5px}
#bsh-root .ec-you{
  padding:1px 4px;border-radius:2px;font:800 9px/1 Consolas,monospace;
  color:#060b12;background:#f0d58a;flex-shrink:0;
}
#bsh-root .ec-track{
  height:9px;border-radius:2px;overflow:hidden;
  background:rgba(4,9,16,.92);border:1px solid rgba(72,114,132,.26);
}
#bsh-root .ec-fill{
  height:100%;border-radius:1px;
  transition:width .32s cubic-bezier(.2,.8,.2,1);
}
#bsh-root .end-charts.no-anim .ec-fill{transition:none !important}
#bsh-root .ec-col.blue .ec-fill{background:linear-gradient(90deg,#0284c7,#38bdf8)}
#bsh-root .ec-col.red .ec-fill{background:linear-gradient(90deg,#dc2626,#f87171)}
#bsh-root .ec-val{
  text-align:right;font:800 12px/1 Consolas,monospace;color:#f3f7fa;
  font-variant-numeric:tabular-nums;
}
#bsh-root .ec-foot{
  padding:9px 11px;border-radius:4px;
  background:rgba(8,15,24,.9);border:1px solid rgba(72,114,132,.32);
  display:flex;flex-direction:column;gap:6px;
}
#bsh-root .ec-flabels{
  display:flex;align-items:center;justify-content:space-between;gap:8px;
  font:800 11.5px/1 Consolas,monospace;font-variant-numeric:tabular-nums;
}
#bsh-root .ec-fbar{
  height:12px;border-radius:3px;overflow:hidden;display:flex;
  background:#060b12;border:1px solid rgba(72,114,132,.36);
}
#bsh-root .ec-fb{background:linear-gradient(90deg,#0284c7,#38bdf8);transition:width .32s ease}
#bsh-root .ec-fr{background:linear-gradient(90deg,#f87171,#dc2626);transition:width .32s ease}
#bsh-root .end-charts.no-anim .ec-fb,
#bsh-root .end-charts.no-anim .ec-fr{transition:none !important}
#bsh-root .end-b{
  display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:10px;
}
#bsh-root .end-b .bsh-btn{
  min-height:40px;padding:7px 14px;
  display:inline-flex;align-items:center;justify-content:center;gap:6px;
}
@media (max-width:760px){
  #bsh-root .ec-cols{grid-template-columns:1fr}
  #bsh-root .er{grid-template-columns:minmax(0,1fr) 32px 58px 46px 44px;font-size:11px}
  #bsh-root .er .er-gold, #bsh-root .er .er-mini, #bsh-root .er .it, #bsh-root .er-awds{display:none}
}
@media (max-width:520px){
  #bsh-root .end-box{
    width:min(378px,calc(100vw - 12px));
    max-height:calc(100vh - 20px);
    padding:10px;
    box-sizing:border-box;
  }
  #bsh-root .end-t{font-size:22px;gap:6px}
  #bsh-root .end-s{font-size:11.5px;margin-top:3px}
  #bsh-root .end-mvp{padding:4px 8px;font-size:11.5px;margin:6px auto 4px}
  #bsh-root .end-prog{padding:6px 8px;gap:8px}
  #bsh-root .ep-mast-wrap{min-width:0;flex:1 1 100%}
  #bsh-root .end-tabs{gap:4px;margin:5px 0 6px;padding-bottom:6px}
  #bsh-root .end-tab{flex:1;min-width:0;min-height:40px;padding:6px 8px;font-size:10.5px}
  #bsh-root .er{grid-template-columns:minmax(0,1fr) 26px 52px 38px;gap:4px;padding:4px;font-size:11px}
  #bsh-root .er .kr, #bsh-root .er .er-gold, #bsh-root .er .er-mini, #bsh-root .er .it{display:none}
  #bsh-root .er .er-awds{display:inline-flex}
  #bsh-root .er-awd{font-size:8px;padding:1px 4px}
  #bsh-root .ec-pill{min-height:36px;padding:4px 8px;font-size:10px}
  #bsh-root .end-b{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}
  #bsh-root .end-b .bsh-btn{min-height:42px;padding:6px 8px;font-size:11px;width:100%}
}
@media (max-height:460px){
  #bsh-root .end-box{
    width:min(824px,calc(100vw - 16px));
    max-height:calc(100vh - 20px);
    padding:8px 12px;
    box-sizing:border-box;
  }
  #bsh-root .end-t{font-size:20px;gap:6px}
  #bsh-root .end-s{font-size:11px;margin-top:2px}
  #bsh-root .end-mvp{margin:4px auto;padding:3px 10px;font-size:11px}
  #bsh-root .end-prog{padding:5px 8px;gap:8px;margin:2px 0 4px}
  #bsh-root .end-tabs{margin:4px 0 5px;padding-bottom:5px}
  #bsh-root .end-tab{min-height:36px;padding:4px 10px;font-size:10.5px}
  #bsh-root .end-b{margin-top:6px;gap:6px;flex-wrap:nowrap}
  #bsh-root .end-b .bsh-btn{min-height:40px;padding:5px 10px;font-size:11px;flex:1}
}
`;

function ensureEndCss() {
  if (typeof document === 'undefined' || document.getElementById(END_CSS_ID)) return;
  const st = document.createElement('style');
  st.id = END_CSS_ID;
  st.textContent = END_CSS;
  document.head.appendChild(st);
}

export function createEndScreen({ root, source, hooks = {}, toast = () => {} }) {
  ensureEndCss();
  const box = document.createElement('div'); box.className = 'bsx-end bsh-pop'; box.hidden = true; root.appendChild(box);
  const restoreBtn = document.createElement('button');
  restoreBtn.type = 'button';
  restoreBtn.className = 'bsx-end-restore bsh-pop';
  restoreBtn.hidden = true;
  restoreBtn.setAttribute('aria-label', 'Return to post-match summary');
  const syncRestoreLabel = () => {
    restoreBtn.innerHTML = `${hudIconHtml('trophy', 15, '#1b1300')}<span>${esc(tr('end.returnSummary', 'RETURN TO POST-MATCH SUMMARY'))}</span>`;
  };
  syncRestoreLabel();
  root.appendChild(restoreBtn);
  let open = false, endedSince = 0, cached = null, rank = null, statsPayload = null;
  let activeTab = 'summary', activeMetric = 'dmgChamps';
  let disposed = false, fired = false, counted = false, gains = { missions: [], hats: [] }, subLine = '';
  let matchRecorded = false, recordedResult = null, recordedKey = '', fallbackRecordTimer = 0, endedSalt = 0;

  function clearFallbackTimer() {
    if (fallbackRecordTimer) {
      clearTimeout(fallbackRecordTimer);
      fallbackRecordTimer = 0;
    }
  }

  function safeReadMastery(champId) {
    try {
      if (typeof SaveManager.getChampMastery === 'function') {
        const cur = SaveManager.getChampMastery(champId);
        if (cur && Number.isFinite(cur.level)) return cur;
      }
      const raw = SaveManager.load?.()?.champMastery?.[champId];
      const pts = Math.max(0, Math.floor(Number(raw?.points) || 0));
      return {
        points: pts,
        games: Math.max(0, Math.floor(Number(raw?.games) || 0)),
        wins: Math.max(0, Math.floor(Number(raw?.wins) || 0)),
        bestGrade: typeof raw?.bestGrade === 'string' ? raw.bestGrade : '',
        sCount: Math.max(0, Math.floor(Number(raw?.sCount) || 0)),
        ...masteryLevelForPoints(pts),
      };
    } catch (_) {
      return { points: 0, games: 0, wins: 0, bestGrade: '', sCount: 0, ...masteryLevelForPoints(0) };
    }
  }

  function mergeRowsWithStats(p, stats) {
    const statsMap = new Map();
    if (stats && Array.isArray(stats.rows)) {
      for (const r of stats.rows) {
        if (r && r.id != null) statsMap.set(String(r.id), r);
      }
    }
    const mins = Math.max(1, (p?.dur || 0) / 60000);
    const mergedRows = (p?.rows || []).map((r) => {
      const st = statsMap.get(String(r.id)) || {};
      const gold = Math.max(0, Number(st.gold ?? r.gold) || 0);
      const dmgChamps = Math.round(Math.max(0, Number(st.dmgChamps) || 0));
      const dmgStructs = Math.round(Math.max(0, Number(st.dmgStructs) || 0));
      const dmgTaken = Math.round(Math.max(0, Number(st.dmgTaken) || 0));
      const healShield = Math.round(Math.max(0, Number(st.healShield) || 0));
      const ccMs = Math.round(Math.max(0, Number(st.ccMs) || 0));
      const wardsPlaced = Math.round(Math.max(0, Number(st.wardsPlaced) || 0));
      const gpm = Math.round(gold / mins);
      return { ...r, gold, gpm, dmgChamps, dmgStructs, dmgTaken, healShield, ccMs, wardsPlaced };
    });
    const awardsMap = computeMatchAwards(mergedRows, p?.winner || '');
    const maxDmg = Math.max(1, ...mergedRows.map((r) => r.dmgChamps));
    const maxGpm = Math.max(1, ...mergedRows.map((r) => r.gpm));
    return { mergedRows, awardsMap, maxDmg, maxGpm, statsMap };
  }

  function awardChipHtml(awardId) {
    const meta = AWARD_META[awardId];
    if (!meta) return '';
    return `<span class="er-awd" style="--ac:${meta.color}" title="${esc(meta.desc)}">${hudIconHtml(meta.icon, 10, meta.color)}<span>${esc(t(meta.labelKey))}</span></span>`;
  }

  function buildMatchProgressionRecord(p, stats) {
    if (!p || p.spectator || p.sandbox || !p.winner || !p.myTeam) return null;
    const { mergedRows, awardsMap, statsMap } = mergeRowsWithStats(p, stats);
    const me = mergedRows.find((r) => r.isMe);
    if (!me) return null;
    const meStats = statsMap.get(String(me.id)) || null;
    let teamDmgChamps = 0;
    for (const r of mergedRows) {
      if (r && r.team === me.team) teamDmgChamps += Math.max(0, Number(r.dmgChamps) || 0);
    }
    const role = laneToRoleTag(
      meStats?.role
      || p.draftRoles?.[me.id]
      || CHAMPIONS[me.champ]?.lane
      || SaveManager.getPreferredRole?.()
      || 'mid',
    ) || 'mid';
    const win = p.winner === p.myTeam;
    const rawStatsMatchId = typeof stats?.matchId === 'string' ? stats.matchId.trim() : '';
    const matchId = rawStatsMatchId
      || `${source.room?.roomId || source.kind || 'offline'}:${p.startedAt || endedSalt || 0}:${source.localId || me.id || 'me'}`;
    const base = {
      matchId,
      ts: Date.now(),
      mode: p.practice ? 'practice' : (p.custom ? 'custom' : 'quick'),
      custom: !!p.custom,
      draftMode: normalizeDraftMode(stats?.draftMode || p.draftMode),
      practice: !!p.practice,
      win,
      winReason: p.reason || 'core',
      champ: me.champ || '',
      role,
      level: me.level || 1,
      kills: me.kills | 0,
      deaths: me.deaths | 0,
      assists: me.assists | 0,
      cs: me.cs | 0,
      gold: me.gold | 0,
      gpm: me.gpm | 0,
      durationMs: p.dur || 0,
      dmgChamps: me.dmgChamps,
      teamDmgChamps: Math.round(teamDmgChamps),
      dmgStructs: me.dmgStructs,
      dmgTaken: me.dmgTaken,
      healShield: me.healShield,
      ccMs: me.ccMs,
      wardsPlaced: me.wardsPlaced,
      awards: (awardsMap.get(String(me.id)) || []).slice(0, 6),
      items: Array.from({ length: 6 }, (_, i) => String(me.items?.[i] || '')),
      spells: [String(me.spells?.[0] || ''), String(me.spells?.[1] || '')],
      augments: Array.isArray(me.augments) ? me.augments.slice(0, 6) : [],
      blueKills: p.blueKills | 0,
      redKills: p.redKills | 0,
    };
    const gradeRes = computeMatchGrade(base);
    return {
      ...base,
      grade: gradeRes.grade,
      score: gradeRes.score,
      masteryXp: gradeRes.masteryXp,
    };
  }

  function recordMatchProgressionOnce(p, stats) {
    if (!p || p.spectator || p.sandbox || !p.winner || !p.myTeam) return null;
    const record = buildMatchProgressionRecord(p, stats);
    if (!record) return null;
    const dedupKey = `${record.matchId}:${p.startedAt || endedSalt}:${record.champ}`;
    if (matchRecorded && recordedKey === dedupKey) return recordedResult;
    matchRecorded = true;
    recordedKey = dedupKey;
    clearFallbackTimer();

    let res = null;
    try {
      if (typeof SaveManager.recordMatchProgression === 'function') {
        res = SaveManager.recordMatchProgression(record);
      } else if (typeof SaveManager.recordMatch === 'function') {
        res = SaveManager.recordMatch(record);
      }
    } catch (e) {
      console.warn('[endscreen] recordMatchProgression failed:', e?.message);
    }

    if (!res || !res.grade) {
      const cur = safeReadMastery(record.champ);
      const nextPts = (cur.points || 0) + record.masteryXp;
      const lvl = masteryLevelForPoints(nextPts);
      res = {
        added: false,
        duplicate: false,
        record,
        grade: { grade: record.grade, score: record.score, masteryXp: record.masteryXp },
        mastery: {
          ...cur,
          ...lvl,
          points: nextPts,
          prevLevel: cur.level || 1,
          leveledUp: lvl.level > (cur.level || 1),
        },
      };
    }
    recordedResult = res;
    return res;
  }

  const offLang = onLangChange(() => {
    syncRestoreLabel();
    if (!disposed && open && cached) paint();
  });

  const offRank = source.on ? source.on('rank', (m) => {
    if (disposed) return;
    rank = m && typeof m === 'object' ? m : null;
    if (open && cached) paint();
  }) : null;

  const offStats = source.on ? source.on('matchStats', (m) => {
    if (disposed || !m || !Array.isArray(m.rows)) return;
    statsPayload = m;
    if (open && cached) {
      if (m.final && !matchRecorded) recordMatchProgressionOnce(cached, m);
      paint();
    }
  }) : null;

  const call = (name, fallback) => {
    if (fired) return;
    fired = true;
    try { if (typeof hooks[name] === 'function') hooks[name](); else fallback(); }
    catch (e) { console.warn('[endscreen]', name, e); fired = false; }
  };

  box.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });

  function recordProgress(p) {
    const out = { missions: [], hats: [] };
    if (!p || p.spectator || !p.winner || !p.myTeam) return out;
    const won = p.winner === p.myTeam;
    const me = p.rows.find((r) => r.isMe) || null;
    const td = me ? (me.kills | 0) + (me.assists | 0) : 0;
    const merge = (r) => { if (r) { out.missions.push(...(r.missions || [])); out.hats.push(...(r.hats || [])); } };
    const step = (fn) => { try { merge(fn()); } catch (e) { console.warn('[endscreen] Progress step failed:', e?.message); } };
    if (p.practice) {
      step(() => Progress.add('teamPractice', 1, { daily: 'teamGames' }));
      if (won) step(() => Progress.track('teamWins', 1));
    } else {
      step(() => Progress.add('teamGames', 1, { daily: true }));
      if (won) step(() => Progress.add('teamWins', 1, { daily: true }));
    }
    if (td > 0) step(() => Progress.add('teamTakedowns', td, { daily: true }));
    const uniq = (arr) => arr.filter((x, i) => x && arr.findIndex((y) => y && y.id === x.id) === i);
    out.missions = uniq(out.missions);
    out.hats = uniq(out.hats);
    return out;
  }

  function resultText(p) {
    const won = !p.spectator && p.winner === p.myTeam;
    const kills = { blue: 0, red: 0 };
    for (const r of p.rows) if (kills[r.team] !== undefined) kills[r.team] += (r.kills | 0);
    const winTag = p.winner === 'red' ? '[Enterprise]' : '[Startup]';
    const word = p.spectator ? `${winTag} VICTORY` : (won ? '[VICTORY]' : '[DEFEAT]');
    const me = p.rows.find((r) => r.isMe);
    const champ = me ? CHAMPIONS[me.champ] : null;
    const mins = p.dur ? ` | ${fmt(p.dur)}` : '';
    const mine = me ? ` | ${champ ? champ.name : 'me'} ${me.kills}/${me.deaths}/${me.assists} (${kdaStr(me)} KDA) | ${me.cs} CS` : '';
    const gradeTag = recordedResult?.grade?.grade ? ` | Grade ${recordedResult.grade.grade}` : '';
    const rsn = p.reason === 'rollback' ? ' (rollback)' : p.reason === 'abandon' ? ' (abandoned)' : '';
    return `Bug Smash 5v5: ${word}${rsn}${p.practice ? ' (practice)' : ''} | [Startup] ${kills.blue} vs ${kills.red} [Enterprise]${mine}${gradeTag}${mins} -- ${location.origin}${location.pathname}`;
  }

  async function copyResult(btn) {
    if (!cached) return;
    const text = resultText(cached);
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (_) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch (_) { ok = false; }
    }
    AudioManager.uiClick?.();
    toast(ok ? t('end.copyToastOk') : t('end.copyToastFail'), ok ? '#7ed957' : '#ff8a8a', 2000);
    if (btn) {
      btn.innerHTML = ok
        ? `${hudIconHtml('check', 14, '#7ed957')}<span>${esc(t('end.copied'))}</span>`
        : `${hudIconHtml('close', 14, '#ff8a8a')}<span>${esc(t('end.copyFailed'))}</span>`;
      setTimeout(() => {
        if (!disposed && btn.isConnected) {
          btn.innerHTML = `${hudIconHtml('clipboard', 14)}<span>${esc(t('end.copyResult'))}</span>`;
        }
      }, 1800);
    }
  }

  restoreBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (disposed || !open) return;
    AudioManager.uiClick?.();
    restoreBtn.hidden = true;
    box.hidden = false;
    box.classList.remove('min');
  });

  box.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) {
      const next = tabBtn.dataset.tab;
      if (next && next !== activeTab) {
        activeTab = next;
        AudioManager.uiClick?.();
        if (cached) paint();
      }
      return;
    }
    const metBtn = e.target.closest('[data-metric]');
    if (metBtn) {
      const next = metBtn.dataset.metric;
      if (next && next !== activeMetric) {
        activeMetric = next;
        AudioManager.uiClick?.();
        if (cached) paint();
      }
      return;
    }
    const tgt = e.target.closest('[data-a]'); if (!tgt) return;
    if (tgt.dataset.a === 'again') { AudioManager.uiClick?.(); call('onPlayAgain', () => location.reload()); }
    else if (tgt.dataset.a === 'exit') { AudioManager.uiClick?.(); call('onExit', () => { location.href = buildMenuExitHref(); }); }
    else if (tgt.dataset.a === 'copy') copyResult(tgt);
    else if (tgt.dataset.a === 'hide') { AudioManager.uiClick?.(); box.hidden = true; box.classList.add('min'); restoreBtn.hidden = false; }
  });

  function collect(st, srvNow) {
    const rows = [], seen = new Set(), me = source.localId;
    const draft = parseDraftJson(st.draftJson);
    const add = (c, id) => {
      if (seen.has(id)) return;
      seen.add(id);
      const augs = typeof c.augmentsCsv === 'string'
        ? c.augmentsCsv.split(',').map((x) => x.trim()).filter(Boolean)
        : [];
      rows.push({
        id, team: c.team, name: c.name || id, champ: c.champ,
        level: c.level | 0, kills: c.kills | 0, deaths: c.deaths | 0, assists: c.assists | 0,
        cs: c.cs | 0, gold: c.gold | 0, items: toArr(c.items),
        spells: [c.spellD || '', c.spellF || ''],
        augments: augs,
        isBot: !!c.isBot, isMe: id === me,
      });
    };
    st.champions.forEach(add);
    if (st.scores && st.scores.forEach) st.scores.forEach((c, id) => { if (!seen.has(id)) add({ ...c, items: toArr(c.items), gold: 0 }, id); });
    let mvp = null, best = -Infinity;
    let blueKills = 0, redKills = 0;
    for (const r of rows) {
      const s = score(r);
      if (s > best) { best = s; mvp = r; }
      if (r.team === 'blue') blueKills += (r.kills | 0);
      else if (r.team === 'red') redKills += (r.kills | 0);
    }
    const mine = st.champions && st.champions.get ? st.champions.get(me) : null;
    const spectator = !!source.isSpectator || !mine;
    const myTeam = spectator ? '' : mine.team;
    return {
      rows, mvp: mvp && mvp.id, myTeam, spectator,
      myChamp: mine?.champ || '',
      winner: st.winner, reason: String(st.winReason || ''),
      startedAt: Number(st.startedAt) || 0,
      dur: st.startedAt ? Math.max(0, srvNow - st.startedAt) : 0,
      practice: source.kind === 'offline',
      sandbox: !!(source.sim && source.sim.sandbox),
      custom: !!st.custom,
      draftMode: normalizeDraftMode(st.draftMode),
      draftRoles: draft.roles || {},
      blueKills: Number.isFinite(Number(st.blueKills)) ? (st.blueKills | 0) : blueKills,
      redKills: Number.isFinite(Number(st.redKills)) ? (st.redKills | 0) : redKills,
    };
  }

  function buildProgressionHeaderHtml(p) {
    if (!p || p.spectator || p.sandbox) return '';
    const me = p.rows.find((r) => r.isMe);
    if (!me) return '';

    let gradeObj = recordedResult?.grade || null;
    let masteryObj = recordedResult?.mastery || null;
    let roleTag = recordedResult?.record?.role || '';

    if (!gradeObj || !masteryObj) {
      const previewRec = buildMatchProgressionRecord(p, statsPayload);
      if (!previewRec) return '';
      roleTag = previewRec.role;
      gradeObj = { grade: previewRec.grade, score: previewRec.score, masteryXp: previewRec.masteryXp };
      const cur = safeReadMastery(previewRec.champ);
      const projectedPts = (cur.points || 0) + previewRec.masteryXp;
      const lvl = masteryLevelForPoints(projectedPts);
      masteryObj = {
        ...cur,
        ...lvl,
        points: projectedPts,
        prevLevel: cur.level || 1,
        leveledUp: lvl.level > (cur.level || 1),
      };
    }

    const gKey = GRADE_STYLE[gradeObj.grade] ? gradeObj.grade : 'B';
    const gs = GRADE_STYLE[gKey];
    const champDef = CHAMPIONS[me.champ];
    const champName = champDef?.name || me.champ || 'Champion';
    const pct = Math.round(Math.max(0, Math.min(1, Number(masteryObj.progress) || 0)) * 100);
    const ptsText = masteryObj.next != null
      ? `${(masteryObj.current || 0).toLocaleString('en-US')} / ${masteryObj.next.toLocaleString('en-US')} PTS`
      : `${(masteryObj.current || 0).toLocaleString('en-US')} PTS · ${t('end.maxTier')}`;
    const promoHtml = masteryObj.leveledUp
      ? `<span class="ep-promo">${hudIconHtml('rankUp', 13, '#52e07a')}<span>${esc(t('end.promotedTo', { tier: String(masteryObj.title || '').toUpperCase() }))}</span></span>`
      : '';

    return `<div class="end-prog">`
      + `<div class="ep-grade-wrap">`
      + `<div class="ep-grade" style="--gc:${gs.css};--gbg:${gs.bg};--gb:${gs.border}">${esc(gKey)}</div>`
      + `<div class="ep-gmeta">`
      + `<div class="ep-glabel"><span>${esc(t('end.performance'))}</span>${roleTagBadgeHtml(roleTag, 11)}</div>`
      + `<div class="ep-score">${esc(t('end.score', { score: gradeObj.score | 0 }))}</div>`
      + `</div></div>`
      + `<div class="ep-mast-wrap">`
      + `${masteryCrestHtml(masteryObj.level, 34)}`
      + `<div class="ep-mbody">`
      + `<div class="ep-mhead"><span>${esc(champName)} · Lv ${masteryObj.level} ${esc(masteryObj.title)}</span><small>${esc(ptsText)}</small></div>`
      + `<div class="ep-mbar"><div class="ep-mfill" style="width:${pct}%"></div></div>`
      + `</div></div>`
      + `<div class="ep-xp-wrap">`
      + `<span class="ep-xp">${hudIconHtml('sparkle', 13, '#5ef2e6')}<span>+${gradeObj.masteryXp | 0} XP</span></span>`
      + promoHtml
      + `</div></div>`;
  }

  function buildShiftHtml(p, awardsMap = null) {
    if (p.spectator) return '';
    const me = p.rows.find((r) => r.isMe);
    const hl = [];
    if (me) {
      const myAwards = awardsMap ? (awardsMap.get(String(me.id)) || []) : [];
      for (const awId of myAwards) {
        const meta = AWARD_META[awId];
        if (meta) hl.push([hudIconHtml(meta.icon, 13, meta.color), t(meta.labelKey), meta.desc, meta.color]);
      }
      const team = p.rows.filter((r) => r.team === me.team);
      const td = (r) => (r.kills | 0) + (r.assists | 0);
      if (me.id === p.mvp && !myAwards.includes('mvp')) hl.push([hudIconHtml('star', 13, '#f0d58a'), t('end.matchMvp'), 'the whole floor saw it', '#f0d58a']);
      if (td(me) > 0) {
        if (td(me) >= Math.max(...p.rows.map(td))) hl.push([statIconHtml('ad', 13, '#f0d58a'), t('end.mostTakedowns'), `${td(me)} in match`, '']);
        else if (td(me) >= Math.max(...team.map(td))) hl.push([statIconHtml('ad', 13, '#f0d58a'), t('end.topTeamTakedowns'), `${td(me)} K+A`, '']);
      }
      if ((me.cs | 0) > 0 && (me.cs | 0) >= Math.max(...team.map((r) => r.cs | 0))) hl.push([hudIconHtml('bug', 13, '#52e07a'), t('end.mostCs'), `${me.cs} bugs`, '']);
      if ((me.deaths | 0) === 0 && !myAwards.includes('unkillable')) hl.push([hudIconHtml('shield', 13, '#38bdf8'), t('end.deathless'), 'zero incidents filed', '']);
      const kr = kda(me);
      if (kr >= 3) hl.push([hudIconHtml('target', 13, '#0ac8b9'), `KDA ${kdaStr(me)}`, 'clean commits only', '']);
      if (!hl.length) hl.push([hudIconHtml('chair', 13, '#8ea3b0'), t('end.showedUp'), "that's half the job", '']);
    }
    const c = SaveManager.getCareer() || {};
    const rightLines = [];
    if (p.practice) {
      rightLines.push(`<div class="es-line dim">${hudIconHtml('bot', 13, '#8ea3b0')}<span>${esc(t('end.practiceUnranked', { n: c.teamPractice | 0 }))}</span></div>`);
    } else {
      const w = c.teamWins | 0, g = c.teamGames | 0;
      rightLines.push(`<div class="es-line">${hudIconHtml('chart', 13, '#0ac8b9')}<span>${esc(t('end.siegeRecord', { w, l: Math.max(0, g - w) }))}</span></div>`);
    }
    for (const m of gains.missions || []) rightLines.push(`<div class="es-line ok">${hudIconHtml('check', 13, '#52e07a')}<span>${esc(t('end.missionDone', { text: m.text }))}</span></div>`);
    for (const h of gains.hats || []) rightLines.push(`<div class="es-line gold">${hudIconHtml('sparkle', 13, '#f0d58a')}<span>${esc(t('end.newHat', { name: h.name }))}</span></div>`);
    if (!(gains.hats && gains.hats.length)) {
      let best = null;
      for (const h of HATS) {
        if (h.mode !== 'team' || !h.unlock || isHatUnlocked(h, c)) continue;
        const pr = hatProgress(h, c);
        if (!best || pr.frac > best.frac) best = { h, ...pr };
      }
      if (best) rightLines.push(`<div class="es-line dim">${hudIconHtml('trophy', 13, '#8ea3b0')}<span>${esc(t('end.nextHat', { name: best.h.name, cur: best.cur, at: best.at }))} · ${esc(best.h.unlock.label)}</span></div>`);
    }
    return `<div class="end-shift"><div class="es-l"><div class="es-lab">${esc(t('end.yourShift'))}</div><div class="es-badges">${hl.slice(0, 4).map(([ic, title, desc, accent]) => `<span class="es-b"${accent ? ` style="border-color:${accent}"` : ''}><b${accent ? ` style="color:${accent}"` : ''}>${ic}<span>${esc(title)}</span></b><small>${esc(desc)}</small></span>`).join('')}</div></div><div class="es-r">${rightLines.slice(0, 4).join('')}</div></div>`;
  }

  function buildRankHtml(p) {
    if (p.practice || p.spectator || !rank) return '';
    const lp = (rank.delta | 0) * 2;
    const sign = lp >= 0 ? '+' : '';
    const parts = [];
    if (rank.justPlaced) parts.push(`<span class="rk-pop">${hudIconHtml('medal', 14, '#f0d58a')} PLACED: ${esc(rank.labelAfter || '')}!</span>`);
    else if (rank.promoted) parts.push(`<span class="rk-pop">${hudIconHtml('rankUp', 14, '#52e07a')} PROMOTED: ${esc(rank.labelAfter || '')}!</span>`);
    else if (rank.demoted) parts.push(`<span class="rk-dn">${hudIconHtml('rankDown', 14, '#ff5e5e')} Demoted: ${esc(rank.labelAfter || '')}</span>`);
    const tail = rank.placementLeft > 0 ? ` · placement ${Math.min(5, rank.games | 0)}/5` : (rank.place ? ` · #${rank.place}` : '');
    const sd = rank.starDelta | 0;
    const deltaHtml = Number.isFinite(rank.starDelta)
      ? `${sd > 0 ? '+' : ''}${sd} ${hudIconHtml('starFilled', 12, '#f0d58a')}`
      : `${sign}${lp} LP`;
    const col = lp >= 0 ? '#7ed957' : '#ff8a8a';
    parts.push(`<span>${hudIconHtml('trophy', 14, '#f0d58a')} <b>${esc(rank.labelAfter || '')}</b> ${renderStarText(rank.starText || '')} <b style="color:${col}">(${deltaHtml})</b>${rank.abandoned ? ' (left)' : ''}${esc(tail)}</span>`);
    if (rank.bonus === 'mvp') parts.push(`<span class="rk-pop">${hudIconHtml('star', 13, '#f0d58a')} Team MVP bonus: +1 ${hudIconHtml('starFilled', 12, '#f0d58a')}</span>`);
    else if (rank.bonus === 'svp') parts.push(`<span class="rk-svp">${hudIconHtml('shield', 13, '#38bdf8')} Best on team: half ${hudIconHtml('starFilled', 12, '#f0d58a')} lost</span>`);
    return `<div class="erank">${parts.join(' · ')}</div>`;
  }

  function buildTelemetryHtml(p) {
    const met = TELEMETRY_METRICS.find((m) => m.id === activeMetric) || TELEMETRY_METRICS[0];
    const { mergedRows } = mergeRowsWithStats(p, statsPayload);
    const merged = mergedRows.map((r) => ({ ...r, val: Math.max(0, Number(r[met.id]) || 0) }));
    const maxVal = Math.max(1, ...merged.map((r) => r.val));
    const blueRows = merged.filter((r) => r.team === 'blue').sort((a, b) => b.val - a.val || b.kills - a.kills);
    const redRows = merged.filter((r) => r.team === 'red').sort((a, b) => b.val - a.val || b.kills - a.kills);
    const blueTot = blueRows.reduce((s, r) => s + r.val, 0);
    const redTot = redRows.reduce((s, r) => s + r.val, 0);
    const sumTot = blueTot + redTot;
    const bluePct = sumTot > 0 ? Math.round((blueTot / sumTot) * 100) : 50;
    const redPct = 100 - bluePct;
    const reducedMotion = !!SaveManager.getSettings?.().reducedMotion;

    const metLabel = t(met.labelKey);
    const pillsHtml = TELEMETRY_METRICS.map((m) => (
      `<button type="button" class="ec-pill${m.id === met.id ? ' on' : ''}" data-metric="${m.id}">${esc(t(m.labelKey))}</button>`
    )).join('');

    const renderCol = (team, label, colHex, list, total) => {
      const rowsHtml = list.map((r) => {
        const d = CHAMPIONS[r.champ];
        const pct = Math.max(0, Math.min(100, (r.val / maxVal) * 100));
        return `<div class="ec-row${r.isMe ? ' me' : ''}">`
          + `${d ? champCrestSvg(r.champ, 24) : hudIconHtml('bug', 20, '#8ea3b0')}`
          + `<div class="ec-mid">`
          + `<div class="ec-nm"><b>${esc(r.name)}</b>${r.isMe ? `<span class="ec-you">${esc(t('end.you'))}</span>` : ''}<small>${d ? esc(d.name) : ''}</small></div>`
          + `<div class="ec-track"><div class="ec-fill" style="width:${pct.toFixed(1)}%"></div></div>`
          + `</div>`
          + `<div class="ec-val">${esc(met.fmt(r.val))}</div>`
          + `</div>`;
      }).join('');
      return `<div class="ec-col ${team}">`
        + `<div class="ec-chdr" style="color:${colHex}"><b>${teamIconHtml(team, 14)}<span>${esc(label)}</span></b><span>${esc(met.fmt(total))}</span></div>`
        + rowsHtml
        + `</div>`;
    };

    const waitHtml = statsPayload ? '' : `<span class="ec-wait">${esc(t('end.awaitingTelemetry'))}</span>`;
    return `<div class="end-charts${reducedMotion ? ' no-anim' : ''}">`
      + `<div class="ec-head"><div class="ec-title">${hudIconHtml('chart', 15, '#0ac8b9')}<span>${esc(t('end.telemetryTitle'))}</span></div>${waitHtml}</div>`
      + `<div class="ec-pills">${pillsHtml}</div>`
      + `<div class="ec-cols">`
      + renderCol('blue', 'Startup', '#38bdf8', blueRows, blueTot)
      + renderCol('red', 'Enterprise', '#f87171', redRows, redTot)
      + `</div>`
      + `<div class="ec-foot">`
      + `<div class="ec-flabels">`
      + `<span style="color:#38bdf8">Startup: ${esc(met.fmt(blueTot))} (${bluePct}%)</span>`
      + `<span style="color:#8ea3b0">${esc(metLabel.toUpperCase())}</span>`
      + `<span style="color:#f87171">(${redPct}%) ${esc(met.fmt(redTot))} :Enterprise</span>`
      + `</div>`
      + `<div class="ec-fbar"><div class="ec-fb" style="width:${bluePct}%"></div><div class="ec-fr" style="width:${redPct}%"></div></div>`
      + `</div>`
      + `</div>`;
  }

  function paint() {
    const p = cached;
    const won = !p.spectator && p.winner === p.myTeam;
    const info = TEAM_INFO[p.winner] || { name: p.winner || 'Startup' };
    const winLabel = String(info.name || p.winner || 'STARTUP').toUpperCase();
    const boxCls = p.spectator
      ? (p.winner === 'red' ? 'spec-red' : 'spec-blue')
      : (won ? 'win' : 'lose');
    const titleHtml = p.spectator
      ? `${teamIconHtml(p.winner, 28)}<span>${esc(t('end.specTitle', { team: winLabel }))}</span>`
      : (won
        ? `${hudIconHtml('trophy', 28, '#7ed957')}<span>${esc(t('end.winTitle'))}</span>`
        : `${hudIconHtml('retreat', 28, '#ff5e5e')}<span>${esc(t('end.loseTitle'))}</span>`);

    if (!subLine) {
      if (p.reason === 'abandon') subLine = t('end.abandonSub', { team: info.name || p.winner });
      else if (p.reason === 'rollback') subLine = p.spectator ? t('end.rollbackSpec') : (won ? t('end.rollbackWin') : t('end.rollbackLose'));
      else if (p.spectator) subLine = t('end.specSub');
      else subLine = won ? pick(WIN) : pick(LOSE);
    }

    const { mergedRows, awardsMap, maxDmg, maxGpm } = mergeRowsWithStats(p, statsPayload);
    const hasDmgData = mergedRows.some((r) => r.dmgChamps > 0);
    let mvpId = p.mvp;
    for (const [rid, awList] of awardsMap.entries()) {
      if (awList.includes('mvp')) { mvpId = rid; break; }
    }

    const mk = (team) => {
      const ti = TEAM_INFO[team] || { name: team, css: '#fff' };
      const list = mergedRows.filter((r) => r.team === team).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
      return `<div class="et" style="--tc:${ti.css || '#fff'}"><b>${teamIconHtml(team, 14)}<span>${esc(ti.name || team)}${team === p.winner ? ` · ${esc(t('end.shipped'))}` : ` · ${esc(t('end.crashed'))}`}</span></b></div>`
        + list.map((r) => {
          const d = CHAMPIONS[r.champ];
          const awList = awardsMap.get(String(r.id)) || [];
          const mvpStar = String(r.id) === String(mvpId) ? hudIconHtml('star', 13, '#f0d58a') : '';
          const avatar = d ? champCrestSvg(r.champ, 22) : hudIconHtml('bug', 18, '#8ea3b0');
          const awHtml = awList.length
            ? `<span class="er-awds">${awList.slice(0, 2).map(awardChipHtml).join('')}</span>`
            : '';
          const barPct = hasDmgData
            ? Math.max(0, Math.min(100, (r.dmgChamps / maxDmg) * 100))
            : Math.max(0, Math.min(100, (r.gpm / maxGpm) * 100));
          const barVal = hasDmgData
            ? (r.dmgChamps >= 1000 ? `${(r.dmgChamps / 1000).toFixed(1)}k` : String(r.dmgChamps))
            : `${r.gpm}/m`;
          const miniHtml = `<span class="er-mini" title="${esc(t('end.metric.dmgChamps'))}: ${r.dmgChamps} | ${esc(t('end.metric.gpm'))}: ${r.gpm}/m">`
            + `<span class="er-mtop"><span>${esc(barVal)}</span><small>${r.gpm}g/m</small></span>`
            + `<span class="er-mbar"><i style="width:${barPct.toFixed(1)}%"></i></span>`
            + `</span>`;
          const itemsHtml = r.items
            .filter((x) => x && ITEMS[x])
            .map((x) => `<i title="${esc(ITEMS[x].name)}">${itemIconHtml(x, 16)}</i>`)
            .join('');
          return `<div class="er${r.isMe ? ' me' : ''}${String(r.id) === String(mvpId) ? ' mvp' : ''}" style="--tc:${ti.css || '#fff'}">`
            + `<span class="nm">${mvpStar}${avatar}<span class="er-txt">${esc(r.name)}${r.isBot ? ' <i>(bot)</i>' : ''}</span>${awHtml}</span>`
            + `<span>Lv${r.level}</span>`
            + `<span class="k">${r.kills}/${r.deaths}/${r.assists}</span>`
            + `<span class="kr">${kdaStr(r)}</span>`
            + `<span class="er-stat">${hudIconHtml('bug', 12, '#8ea3b0')}${r.cs}</span>`
            + `<span class="er-stat er-gold">${hudIconHtml('gold', 12, '#f0d58a')}${r.gold}</span>`
            + miniHtml
            + `<span class="it">${itemsHtml}</span>`
            + `</div>`;
        }).join('');
    };

    const mvp = mergedRows.find((r) => String(r.id) === String(mvpId)) || mergedRows.find((r) => r.id === p.mvp);
    const firstTeam = p.myTeam || 'blue';
    const secondTeam = firstTeam === 'blue' ? 'red' : 'blue';

    const bodyHtml = activeTab === 'charts'
      ? buildTelemetryHtml(p)
      : `<div class="end-tbl">${mk(firstTeam)}${mk(secondTeam)}</div>${buildShiftHtml(p, awardsMap)}${buildRankHtml(p)}`;

    box.innerHTML = `<div class="end-box ${boxCls}">`
      + `<div class="end-t">${titleHtml}</div>`
      + `<div class="end-s">${teamIconHtml(p.winner, 15)}<span>${esc(t('end.pushedToProd', { team: info.name || '' }))} · ${fmt(p.dur)} · ${esc(subLine)}</span></div>`
      + (mvp ? `<div class="end-mvp">${hudIconHtml('star', 14, '#f0d58a')}<span>MVP:</span> ${champCrestSvg(mvp.champ, 22)} <b>${esc(mvp.name)}</b> <span>${mvp.kills}/${mvp.deaths}/${mvp.assists} (${kdaStr(mvp)} KDA)</span> · ${hudIconHtml('bug', 13, '#f0d58a')}<span>${mvp.cs}</span></div>` : '')
      + buildProgressionHeaderHtml(p)
      + `<div class="end-tabs" role="tablist">`
      + `<button type="button" class="end-tab${activeTab === 'summary' ? ' on' : ''}" data-tab="summary">${hudIconHtml('trophy', 13)}<span>${esc(t('end.tabSummary'))}</span></button>`
      + `<button type="button" class="end-tab${activeTab === 'charts' ? ' on' : ''}" data-tab="charts">${hudIconHtml('chart', 13)}<span>${esc(t('end.tabTelemetry'))}</span></button>`
      + `</div>`
      + `<div class="end-scroll bsx-pb">${bodyHtml}</div>`
      + `<div class="end-b">`
      + `<button type="button" class="bsh-btn yes" data-a="again">${hudIconHtml('play', 14)}<span>${esc(t('end.playAgain'))}</span></button>`
      + `<button type="button" class="bsh-btn" data-a="copy">${hudIconHtml('clipboard', 14)}<span>${esc(t('end.copyResult'))}</span></button>`
      + `<button type="button" class="bsh-btn" data-a="exit">${hudIconHtml('door', 14)}<span>${esc(t('end.backToMenu'))}</span></button>`
      + `<button type="button" class="bsh-btn" data-a="hide">${hudIconHtml('spectate', 14)}<span>${esc(t('end.viewMap'))}</span></button>`
      + `</div></div>`;
  }

  function openWith(st, srvNow) {
    if (!endedSalt) endedSalt = Date.now();
    cached = collect(st, srvNow);
    if (!counted) {
      counted = true;
      gains = cached.spectator ? { missions: [], hats: [] } : recordProgress(cached);
    }
    if (!cached.spectator && !cached.sandbox && !matchRecorded) {
      if (statsPayload && statsPayload.final) {
        recordMatchProgressionOnce(cached, statsPayload);
      } else {
        try { source.send?.('statsReq', {}); } catch (_) { /* closed */ }
        clearFallbackTimer();
        fallbackRecordTimer = setTimeout(() => {
          fallbackRecordTimer = 0;
          if (!disposed && open && cached && !matchRecorded) {
            recordMatchProgressionOnce(cached, statsPayload);
            paint();
          }
        }, 1200);
      }
    } else if (!statsPayload || !statsPayload.final) {
      try { source.send?.('statsReq', {}); } catch (_) { /* closed */ }
    }
    open = true;
    restoreBtn.hidden = true;
    box.classList.remove('min');
    box.hidden = false;
    paint();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearFallbackTimer();
    try { offLang && offLang(); } catch (_) { /* ignore */ }
    try { offRank && offRank(); } catch (_) { /* ignore */ }
    try { offStats && offStats(); } catch (_) { /* ignore */ }
    restoreBtn.remove();
    box.remove();
  }

  return {
    update(st, phase, srvNow) {
      if (disposed) return;
      if (phase !== 'ended' || !st || !st.winner) {
        if (open) {
          open = false; box.hidden = true; restoreBtn.hidden = true; endedSince = 0; cached = null; fired = false;
          counted = false; gains = { missions: [], hats: [] }; subLine = '';
          activeTab = 'summary'; activeMetric = 'dmgChamps';
          matchRecorded = false; recordedResult = null; recordedKey = ''; endedSalt = 0;
          clearFallbackTimer();
          box.classList.remove('min');
        } else {
          restoreBtn.hidden = true;
          endedSince = 0;
          matchRecorded = false; recordedResult = null; recordedKey = ''; endedSalt = 0;
          clearFallbackTimer();
        }
        return;
      }
      const now = Date.now(); if (!endedSince) endedSince = now;
      if (!open && now - endedSince >= 1800) openWith(st, srvNow || now);
    },
    isOpen: () => open && !box.hidden,
    show(st, srvNow) { openWith(st, srvNow || Date.now()); },
    hide() { open = false; box.hidden = true; box.classList.remove('min'); restoreBtn.hidden = true; },
    dispose,
    destroy: dispose,
  };
}
