// hud/nameplates.js - Pooled DOM overhead nameplates (30 fps cap, dirty-checked writes).
// Segmented MOBA HP bars (100 HP minor + 500/1000 HP major ticks), damage-trail lag bar,
// translucent overflow shield, dedicated hard-CC duration banner, vector status/hat icons,
// deterministic z-ordering, and single-pass champion separation. Zero raw emojis.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
import { CHAMPIONS, parseCcTags, parseKitTags, CC_TYPES } from '../../../shared/moba/champions.js';
import { RECALL_MS, INHIBITOR, MINIONS, parseInhibitorRespawns, parseBounties } from '../../../shared/moba/rules.js';
import { hatById } from '../../data/cosmetics.js';
import { t as trI18n } from '../../core/I18n.js';
import { hudIconHtml, iconHtml } from './shop.js';
import { IS_MOBILE } from '../core/Quality.js';

const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const trNp = (key, fallback, vars) => {
  const s = trI18n(key, vars);
  if (s && s !== key) return s;
  if (!vars) return fallback;
  return String(fallback).replace(/\{(\w+)\}/g, (_, k) => (vars[k] == null ? '' : String(vars[k])));
};

const UNIT_NAMES = {
  dummy: 'Training Dummy', big: 'Memory Leak', medium: 'Stubborn Bug',
  small: 'Stray Bug', golden: 'Golden Bug', herald: 'CI Runner', deadline: 'THE DEADLINE',
  siege: 'Legacy Code', super: 'Production Mech', siege_bot: 'CI Siege Bot',
  pet: 'Rubber Duck', ward: 'CCTV',
};

const NP_EXT_CSS_ID = 'bsx-np-bounty-css';
const NP_EXT_CSS = `
#bsh-root .bsh-np.champ .np-bounty {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: 4px;
  padding: 1px 5px;
  border-radius: 3px;
  background: linear-gradient(180deg, #4a3408, #241703);
  border: 1px solid #f0d58a;
  color: #ffe89e;
  font: 800 9.5px/1 Consolas, "Courier New", monospace;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
  white-space: nowrap;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.55);
}
#bsh-root .bsh-np.champ .np-bounty[hidden] { display: none !important; }
#bsh-root .bsh-np.reboot {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border-radius: 3px;
  background: rgba(7, 13, 20, 0.90);
  border: 1px solid rgba(57, 194, 255, 0.72);
  color: #dff3ff;
  font: 800 10px/1.15 Consolas, "Courier New", monospace;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.05em;
  white-space: nowrap;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);
}
#bsh-root .bsh-np.reboot.foe { border-color: rgba(255, 94, 94, 0.72); color: #ffe0e0; }
#bsh-root .bsh-np.reboot.soon { border-color: #ffcf40; color: #ffe89e; background: rgba(46, 32, 6, 0.92); }
`;

function ensureNpExtCss() {
  if (typeof document === 'undefined' || document.getElementById(NP_EXT_CSS_ID)) return;
  const st = document.createElement('style');
  st.id = NP_EXT_CSS_ID;
  st.textContent = NP_EXT_CSS;
  document.head.appendChild(st);
}

function hasBuffTag(buffs, tag) {
  if (!buffs || typeof buffs !== 'string') return false;
  return buffs === tag || buffs.startsWith(tag + ',') || buffs.endsWith(',' + tag) || buffs.includes(',' + tag + ',');
}

function fmtReboot(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `REBOOT ${m}:${r < 10 ? '0' : ''}${r}`;
}

const HARD_CC_PRIORITY = ['suppress', 'airborne', 'stun', 'charm', 'fear', 'taunt', 'root', 'silence'];

// Compact 14x14 inline SVG glyphs for all CC types, buffs, and kit status chips.
const STATUS_SVG = {
  stun: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M8 1.6L9.7 6.3L14.4 8L9.7 9.7L8 14.4L6.3 9.7L1.6 8L6.3 6.3L8 1.6Z" fill="currentColor"/></svg>',
  root: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><rect x="3" y="5" width="4.4" height="6" rx="2" stroke="currentColor" stroke-width="1.6"/><rect x="8.6" y="5" width="4.4" height="6" rx="2" stroke="currentColor" stroke-width="1.6"/><line x1="6.4" y1="8" x2="9.6" y2="8" stroke="currentColor" stroke-width="1.6"/></svg>',
  slow: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M8 2.4V13.6M4 9.6L8 13.6L12 9.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  silence: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M3 6H5.6L9 3.2V12.8L5.6 10H3V6Z" stroke="currentColor" stroke-width="1.4"/><path d="M11 5.6L14 10.4M14 5.6L11 10.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  charm: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M8 13.5C8 13.5 2.5 9.8 2.5 6.2C2.5 4.4 3.9 3.1 5.6 3.1C6.7 3.1 7.5 3.7 8 4.5C8.5 3.7 9.3 3.1 10.4 3.1C12.1 3.1 13.5 4.4 13.5 6.2C13.5 9.8 8 13.5 8 13.5Z" fill="currentColor"/></svg>',
  fear: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M8 2.2L14 13.4H2L8 2.2Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><line x1="8" y1="6.4" x2="8" y2="9.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.4" r="0.9" fill="currentColor"/></svg>',
  taunt: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5.4" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>',
  blind: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M2 8C3.6 5.2 5.7 3.8 8 3.8C10.3 3.8 12.4 5.2 14 8C12.4 10.8 10.3 12.2 8 12.2C5.7 12.2 3.6 10.8 2 8Z" stroke="currentColor" stroke-width="1.4"/><line x1="2.8" y1="13.2" x2="13.2" y2="2.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  disarm: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.6"/><line x1="4.2" y1="11.8" x2="11.8" y2="4.2" stroke="currentColor" stroke-width="1.6"/></svg>',
  suppress: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="1.6" stroke="currentColor" stroke-width="1.6"/><path d="M5.5 5.5L10.5 10.5M10.5 5.5L5.5 10.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  airborne: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M8 13.6V2.4M4 6.4L8 2.4L12 6.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  untarget: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5.4" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.5 2"/></svg>',
  stasis: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><rect x="4.5" y="3" width="2.5" height="10" rx="0.6" fill="currentColor"/><rect x="9" y="3" width="2.5" height="10" rx="0.6" fill="currentColor"/></svg>',
  deadline: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><circle cx="8" cy="8.5" r="5.2" stroke="currentColor" stroke-width="1.6"/><path d="M8 8.5V5.6M8 8.5L10.4 9.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  coffee: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M3.2 6.4H11.2V11C11.2 12.4 10 13.5 8.6 13.5H5.8C4.4 13.5 3.2 12.4 3.2 11V6.4Z" stroke="currentColor" stroke-width="1.5"/><path d="M11.2 7.6H12.8C13.6 7.6 14.2 8.2 14.2 9C14.2 9.8 13.6 10.4 12.8 10.4H11.2" stroke="currentColor" stroke-width="1.4"/></svg>',
  ghost: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M3 5L7 8L3 11M8 4L13 8L8 12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  ignited: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M8.4 2C10.4 4.4 12.6 6.2 12.6 9.2C12.6 11.9 10.6 14 8 14C5.4 14 3.6 12 3.6 9.5C3.6 7.6 4.6 6 6 4.8C5.9 6.2 6.5 7 7.4 7.4C7.2 5.2 7.6 3.5 8.4 2Z" fill="currentColor"/></svg>',
  spotted: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="8" r="1.8" fill="currentColor"/><path d="M8 1.5V3.5M8 12.5V14.5M1.5 8H3.5M12.5 8H14.5" stroke="currentColor" stroke-width="1.4"/></svg>',
  bleed: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M8 2.2C8 2.2 12.4 7.2 12.4 10C12.4 12.4 10.4 14.2 8 14.2C5.6 14.2 3.6 12.4 3.6 10C3.6 7.2 8 2.2 8 2.2Z" fill="currentColor"/></svg>',
  budget: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><polygon points="8,2 13.4,5 13.4,11 8,14 2.6,11 2.6,5" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.25"/></svg>',
  growth: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M8 13.5V6M8 6C8 3.6 10 2.4 12.5 2.4C12.5 5 10.8 6.4 8 6ZM8 8.5C8 6.4 6.2 5.2 3.8 5.2C3.8 7.5 5.4 8.8 8 8.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  cv: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><rect x="3.5" y="2.2" width="9" height="11.6" rx="1.2" stroke="currentColor" stroke-width="1.5"/><line x1="5.8" y1="5.8" x2="10.2" y2="5.8" stroke="currentColor" stroke-width="1.3"/><line x1="5.8" y1="8.6" x2="10.2" y2="8.6" stroke="currentColor" stroke-width="1.3"/></svg>',
  dashchain: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M6.4 9.6L9.6 6.4M4.8 8L3.4 9.4C2.4 10.4 2.4 12 3.4 13C4.4 14 6 14 7 13L8.4 11.6M7.6 4.4L9 3C10 2 11.6 2 12.6 3C13.6 4 13.6 5.6 12.6 6.6L11.2 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  crunch: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="2.6" stroke="currentColor" stroke-width="1.6"/><path d="M8 2V3.8M8 12.2V14M2 8H3.8M12.2 8H14M3.8 3.8L5.1 5.1M10.9 10.9L12.2 12.2M12.2 3.8L10.9 5.1M5.1 10.9L3.8 12.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  tumble: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M12.6 6.2A5 5 0 1 0 12.6 9.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M10.2 6.2H13V3.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  charge: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M9.4 1.8L4.2 8.8H7.8L6.6 14.2L11.8 7.2H8.2L9.4 1.8Z" fill="currentColor"/></svg>',
  ricochet: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M2.5 11.5L7.5 4.5L13.5 10.5M10.5 10.5H13.5V7.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arena: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><polygon points="8,2 14,5.4 14,10.6 8,14 2,10.6 2,5.4" stroke="currentColor" stroke-width="1.5"/></svg>',
  attach: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><rect x="2.6" y="4" width="10.8" height="8" rx="1.4" stroke="currentColor" stroke-width="1.5"/><line x1="2.6" y1="7" x2="13.4" y2="7" stroke="currentColor" stroke-width="1.4"/></svg>',
  grapple: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M3.5 12.5L11 5M8.2 4.5L11.5 4.5L11.5 7.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  live: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="4.5" fill="currentColor"/></svg>',
  bush: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M8 13.6C8 9.8 5.8 6.8 2.4 5C3 8.6 4.8 11.2 8 13.6ZM8 13.6C8 9.8 10.2 6.8 13.6 5C13 8.6 11.2 11.2 8 13.6ZM8 12.2L6.4 7L8 2.6L9.6 7L8 12.2Z" fill="currentColor"/></svg>',
};

const BUFF_META = {
  deadline: ['deadline', 'Deadline', '#ff5e5e'],
  coffee: ['coffee', 'Coffee', '#52e07a'],
  ghost: ['ghost', 'Overtime', '#39c2ff'],
  ignited: ['ignited', 'Escalate', '#ff7b3b'],
  spotted: ['spotted', 'Spotted', '#ff4040'],
  silenced: ['silence', 'Silenced', '#b794f4'],
};

const HAT_SVG_BADGE = '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M3.5 10.8L5 5H11L12.5 10.8" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><line x1="2" y1="11.6" x2="14" y2="11.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';

const statusGlyph = (key, col = '') => iconHtml(STATUS_SVG[key] || STATUS_SVG.stun, 12, 'np-ic', col);

const MAX_CHIPS = 5;
const MAX_PLATES = 90;
const LOW_FX_MAX_MINIONS = 14;
const T_PX = 12;

function resolveLowFx(settings) {
  if (typeof settings === 'string') return settings === 'low' || IS_MOBILE;
  if (!settings) return IS_MOBILE;
  if (typeof settings.lowFx === 'boolean') return settings.lowFx;
  return !!(settings.lite || settings.lodMode === 'low' || settings.level === 'low' || IS_MOBILE);
}

const isOnScreen = (pr, vw, vh) => !!(pr && pr.visible && pr.x >= -96 && pr.x <= vw + 96 && pr.y >= -48 && pr.y <= vh + 140);

function heatColor(k) {
  const c = Math.max(0, Math.min(1, k));
  let r, g, b;
  if (c <= 0.5) { const t = c * 2; r = 255; g = Math.round(210 + (140 - 210) * t); b = Math.round(63 + (42 - 63) * t); }
  else { const t = (c - 0.5) * 2; r = 255; g = Math.round(140 + (42 - 140) * t); b = 42; }
  return `rgb(${r},${g},${b})`;
}

const mk = (p, tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (p) p.appendChild(e); return e; };
const sText = (e, v) => { if (e._v !== v) { e._v = v; e.textContent = v; } };
const sHtml = (e, v) => { if (e._h !== v) { e._h = v; e.innerHTML = v; } };
const sSty = (e, k, v) => { const key = '_' + k; if (e[key] !== v) { e[key] = v; e.style.setProperty(k, v); } };
const sHid = (e, h) => { if (e.hidden !== h) e.hidden = h; };
const sCls = (e, c) => { if (e._c !== c) { e._c = c; e.className = c; } };
const sPct = (e, prop, f) => {
  const q = Math.round(f * 1000);
  const qk = '_q' + prop;
  if (e[qk] === q) return;
  e[qk] = q;
  sSty(e, prop, `${(q * 0.1).toFixed(1)}%`);
};

export function createNameplates({ source, project, root }) {
  ensureNpExtCss();
  const layer = mk(root, 'div', 'bsh-np-layer');
  const plates = new Map(), free = [], objHeat = new Map(), ccFxByChamp = new Map();

  const offFx = source && source.on ? source.on('fx', (m) => {
    if (!m) return;
    if (m.k === 'objHeat' && m.oid != null) objHeat.set(m.oid, m.h || 0);
    else if (m.k === 'objEnd' && m.oid != null) objHeat.delete(m.oid);
    else if ((m.k === 'cc' || m.k === 'ccBreak') && m.type) {
      const cid = m.target || m.id;
      if (!cid) return;
      let map = ccFxByChamp.get(cid);
      if (!map) { map = {}; ccFxByChamp.set(cid, map); }
      if (m.k === 'cc') {
        map[m.type] = { at: Date.now(), ms: Math.max(200, Number(m.ms) || (CC_TYPES[m.type] && CC_TYPES[m.type].typMs) || 1000) };
      } else {
        delete map[m.type];
      }
    }
  }) : null;

  const flags = (window.__three = window.__three || {});
  flags.hud = flags.hud || {};
  if (flags.hud.hideChampBars == null) flags.hud.hideChampBars = true;

  let raf = 0, last = 0, lastContent = 0, disposed = false, suppressed = false, mePos = null, externalDriven = false;
  let lowFx = IS_MOBILE, vw = innerWidth, vh = innerHeight;
  const _pr = { x: 0, y: 0, visible: false };
  const onResize = () => { vw = innerWidth; vh = innerHeight; };
  addEventListener('resize', onResize);

  const worldHeightFor = (kind, e) => {
    if (kind === 'champ') return 2.10;
    if (kind === 'obj') return 1.22;
    if (kind === 'reboot') return 1.35;
    if (kind === 'struct') return e && e.kind === 'core' ? 3.55 : e && e.kind === 'inhibitor' ? 2.85 : 3.75;
    const k = e && e.kind;
    if (k === 'deadline') return 3.50;
    if (k === 'herald') return 2.25;
    if (k === 'golden') return 2.15;
    if (k === 'big') return 2.20;
    if (k === 'siege_bot') return 1.95;
    if (k === 'dummy') return 1.95;
    if (k === 'super') return 1.65;
    if (k === 'siege') return 1.35;
    return 1.15;
  };

  function build(kind) {
    const el = mk(layer, 'div', 'bsh-np');
    const p = {
      el, kind, id: '', cls: '', x: 0, y: 0, sx: 0, sy: 0, offPx: 0, prio: 0, zIndex: 60,
      plateH: 52, isFullMinion: false, _occ: false,
      hpLag: 1, init: false, seen: 0, ent: null, isMyChamp: false, isUnit: false,
      worldY: 1.15, wx: 0, wy: 0, hasWPos: false,
    };
    if (kind === 'champ') {
      el.innerHTML = '<div class="lv"></div><div class="col">'
        + '<div class="cc-bar" hidden><span class="ccb-ic"></span><span class="ccb-lb"></span><span class="ccb-tm"></span><i class="ccb-fill"></i></div>'
        + '<div class="nm"><span class="tg"></span><span class="nt"></span><span class="np-bounty" hidden></span></div>'
        + '<div class="hb"><i class="lag"></i><i class="hp"></i><i class="sh"></i><u></u></div>'
        + '<div class="mb"><i></i></div>'
        + '<div class="cs"><i></i><b></b></div>'
        + '<div class="cc"></div></div>';
      p.lv = el.querySelector('.lv');
      p.ccBar = el.querySelector('.cc-bar');
      p.ccBarIc = el.querySelector('.ccb-ic');
      p.ccBarLb = el.querySelector('.ccb-lb');
      p.ccBarTm = el.querySelector('.ccb-tm');
      p.ccBarFill = el.querySelector('.ccb-fill');
      p.tg = el.querySelector('.tg');
      p.nt = el.querySelector('.nt');
      p.bounty = el.querySelector('.np-bounty');
      p.hb = el.querySelector('.hb');
      p.lag = p.hb.children[0];
      p.hp = p.hb.children[1];
      p.sh = p.hb.children[2];
      p.ticks = p.hb.children[3];
      p.mb = el.querySelector('.mb');
      p.mp = p.mb.firstChild;
      p.cs = el.querySelector('.cs');
      p.csf = p.cs.firstChild;
      p.cst = p.cs.lastChild;
      p.cc = el.querySelector('.cc');
      p.chips = [];
      for (let i = 0; i < MAX_CHIPS; i++) {
        const c = mk(p.cc, 'span', 'chip', '<em></em><b></b>');
        c.hidden = true;
        p.chips.push(c);
      }
    } else if (kind === 'reboot') {
      el.innerHTML = '<span class="rb-ic"></span><span class="rb-tx"></span>';
      p.rbIc = el.children[0];
      p.rbTx = el.children[1];
    } else if (kind === 'obj') {
      el.innerHTML = '<div class="nt"></div><div class="hb"><i class="lag"></i><i class="hp"></i></div><div class="heat"><i style="display:block;height:100%;width:0%;background:#ffd23f;"></i></div>';
      p.nt = el.children[0];
      p.hb = el.children[1];
      p.lag = p.hb.children[0];
      p.hp = p.hb.children[1];
      p.heatWrap = el.children[2];
      p.heatFill = p.heatWrap.firstChild;
    } else {
      el.innerHTML = '<div class="nt"></div><div class="hb"><i class="lag"></i><i class="hp"></i><u></u><b class="hpt"></b></div>';
      p.nt = el.firstChild;
      p.hb = el.lastChild;
      p.lag = p.hb.children[0];
      p.hp = p.hb.children[1];
      p.ticks = p.hb.children[2];
      p.hpt = p.hb.children[3];
      p.hpt.hidden = true;
    }
    return p;
  }

  const getPlate = (id, kind) => {
    let p = plates.get(id);
    if (p && p.kind !== kind) { release(id); p = null; }
    if (!p) {
      if (plates.size >= MAX_PLATES) return null;
      const i = free.findIndex((f) => f.kind === kind);
      p = i >= 0 ? free.splice(i, 1)[0] : build(kind);
      p.id = id;
      p.init = false;
      p.hpLag = 1;
      p.ent = null;
      p.hasWPos = false;
      plates.set(id, p);
    }
    return p;
  };

  function release(id) {
    const p = plates.get(id);
    if (!p) return;
    plates.delete(id);
    p.ent = null;
    p.hasWPos = false;
    p.isFullMinion = false;
    if (p._occ) { p._occ = false; p.el.classList.remove('occluded'); }
    sHid(p.el, true);
    free.push(p);
  }

  const place = (p, sx, sy, zIndex) => {
    p.init = true;
    p.x = sx;
    p.y = sy;
    p.sx = sx;
    p.sy = sy;
    p.zIndex = zIndex;
    const rx = Math.round(sx * 5) * 0.2;
    const ry = Math.round(sy * 5) * 0.2;
    if (p._rx !== rx || p._ry !== ry) {
      p._rx = rx;
      p._ry = ry;
      p.el.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0) translate(-50%,-100%)`;
    }
    const effZ = (p.kind === 'small' && p._occ) ? 22 : zIndex;
    if (p._z !== effZ) { p._z = effZ; p.el.style.zIndex = String(effZ); }
    sHid(p.el, false);
  };

  const smoothWorld = (p, tx, ty, isUnit, dtSec) => {
    if (!isUnit || !p.hasWPos) {
      p.wx = tx;
      p.wy = ty;
      p.hasWPos = true;
      return;
    }
    const dx = tx - p.wx, dy = ty - p.wy;
    if (dx * dx + dy * dy > 250000) { // teleport/respawn snap (>500px)
      p.wx = tx;
      p.wy = ty;
      return;
    }
    const k = Math.min(1, Math.max(0.008, dtSec || 0.016) * 18);
    p.wx += dx * k;
    p.wy += dy * k;
  };

  const frac = (a, b) => Math.max(0, Math.min(1, b > 0 ? a / b : 0));

  function updateLag(p, f) {
    if (!p.init || f >= p.hpLag) p.hpLag = f;
    else p.hpLag = Math.max(f, p.hpLag - Math.max(0.014, (p.hpLag - f) * 0.18));
    return p.hpLag;
  }

  function applyTicks(elTicks, barW, mhp) {
    if (elTicks._tw === barW && elTicks._tm === mhp) return;
    elTicks._tw = barW;
    elTicks._tm = mhp;
    const minorUnit = mhp > 3500 ? 500 : mhp > 1600 ? 250 : 100;
    const majorUnit = mhp > 3500 ? 1000 : 500;
    const tk = Math.max(4, (barW * minorUnit) / mhp);
    const tkMaj = Math.max(tk * 2, (barW * majorUnit) / mhp);
    sSty(elTicks, '--tk', `${tk.toFixed(2)}px`);
    sSty(elTicks, '--tk-maj', `${tkMaj.toFixed(2)}px`);
  }

  const visibleChamps = [];
  const minionQueue = [];
  const superMinions = [];

  function effMinionArmor(e, k) {
    let armor = Number.isFinite(e.armor) ? Math.max(0, e.armor) : Math.max(0, (MINIONS[k] && MINIONS[k].armor) || 0);
    if (k !== 'super' && MINIONS[k] && superMinions.length > 0) {
      const auraR = (MINIONS.super && MINIONS.super.auraRadius) || 500;
      const auraR2 = auraR * auraR;
      for (let i = 0; i < superMinions.length; i++) {
        const sm = superMinions[i];
        if (sm.team !== e.team) continue;
        const dx = sm.x - e.x, dy = sm.y - e.y;
        if (dx * dx + dy * dy <= auraR2) {
          armor += (MINIONS.super && MINIONS.super.auraArmor) || 20;
          break;
        }
      }
    }
    return armor;
  }

  function champPlate(c, id, myId, myTeam, srvNow, nowMs, tick, bountiesMap) {
    const sx = (id === myId && mePos) ? mePos.x : c.x;
    const sy = (id === myId && mePos) ? mePos.y : c.y;
    const wy3 = worldHeightFor('champ', c);
    const pr = project(sx, sy, wy3, _pr);
    if (!isOnScreen(pr, vw, vh)) return;
    const p = getPlate(id, 'champ');
    if (!p) return;
    p.seen = tick;
    p.ent = c;
    p.isMyChamp = id === myId;
    p.isUnit = false;
    p.worldY = wy3;
    p.wx = sx;
    p.wy = sy;
    p.hasWPos = true;
    const me = id === myId, ally = c.team === myTeam, rel = me ? 'me' : ally ? 'ally' : 'foe';
    const def = CHAMPIONS[c.champ];
    sCls(p.el, `bsh-np champ ${rel}`);
    sText(p.lv, String(c.level | 0));

    // Vector badge tags (spar AI / bot / rank crown / hat) - zero emojis, dirty-checked signature
    const isSpar = !!(c._sparBot || id === 'spar_bot');
    const sparLabel = isSpar ? trNp('prac.sparBadge', 'SPAR AI') : '';
    const tgSig = `${isSpar ? 1 : 0}|${sparLabel}|${c.isBot ? 1 : 0}|${c.rank || ''}|${c.hat || ''}`;
    if (p._tgSig !== tgSig) {
      p._tgSig = tgSig;
      const hat = c.hat ? hatById(c.hat) : null;
      let tgHtml = '';
      if (isSpar) {
        tgHtml += `<span class="np-spar">${hudIconHtml('target', 10, '#ff8a8a')}<span>${escHtml(sparLabel)}</span></span>`;
      } else if (c.isBot) {
        tgHtml += hudIconHtml('bot', 12, '#8ea3b0');
      }
      if (c.rank && /Principal|Lead|Staff/i.test(c.rank)) tgHtml += hudIconHtml('crown', 12, '#f0d58a');
      if (hat && hat.id) tgHtml += `<span class="np-hat" title="${escHtml(hat.name || '')}">${iconHtml(HAT_SVG_BADGE, 12, 'np-ic', '#0ac8b9')}</span>`;
      sHtml(p.tg, tgHtml);
      sHid(p.tg, !tgHtml);
    }
    sText(p.nt, c.name || (def && def.name) || '?');

    // Shutdown bounty pill (+300g..+700g) from kit:bounty:<gold> tag or objectivesJson.bounties
    const tags = c.buffs || '';
    const kt = tags ? parseKitTags(tags) : null;
    const bounty = (kt && Number(kt.bounty)) || (bountiesMap && bountiesMap[id]) || 0;
    if (p._bounty !== bounty) {
      p._bounty = bounty;
      if (bounty > 0) {
        sHtml(p.bounty, `${hudIconHtml('gold', 10, '#ffd23f')}+${bounty}g`);
        sHid(p.bounty, false);
      } else {
        sHid(p.bounty, true);
      }
    }

    // Segmented HP + damage trail lag + overflow-safe shield
    const mhp = Math.max(1, c.maxHp || 1);
    const hp = Math.max(0, c.hp || 0);
    const sh = Math.max(0, c.shield || 0);
    const f = Math.min(1, hp / mhp);
    const lag = updateLag(p, f);
    sPct(p.hp, 'width', f);
    sPct(p.lag, 'width', lag);

    if (sh > 0) {
      const shFrac = Math.min(1, sh / mhp);
      const ovf = f + shFrac > 1;
      if (p._ovf !== ovf) { p._ovf = ovf; p.sh.classList.toggle('ovf', ovf); }
      if (ovf) {
        p.sh._qleft = undefined;
        sSty(p.sh, 'left', 'auto');
        sSty(p.sh, 'right', '0px');
        sPct(p.sh, 'width', shFrac);
      } else {
        sSty(p.sh, 'right', 'auto');
        sPct(p.sh, 'left', f);
        sPct(p.sh, 'width', shFrac);
      }
    } else {
      if (p._ovf) { p._ovf = false; p.sh.classList.remove('ovf'); }
      sPct(p.sh, 'width', 0);
    }

    applyTicks(p.ticks, 114, mhp);

    const showMp = (c.maxMana || 0) > 0;
    sHid(p.mb, !showMp);
    if (showMp) sPct(p.mp, 'width', frac(c.mana || 0, c.maxMana));

    // Dedicated Hard-CC status banner + duration bar
    const ccs = tags ? parseCcTags(tags) : [];
    const fxMap = ccFxByChamp.get(id) || null;
    let activeHardCc = null;
    for (const ccKey of HARD_CC_PRIORITY) {
      if (ccKey === 'stun' && (c.stunnedUntil || 0) > srvNow) {
        const left = c.stunnedUntil - srvNow;
        const tot = (fxMap && fxMap.stun && fxMap.stun.ms) || 1500;
        activeHardCc = { key: 'stun', label: 'STUNNED', left, frac: Math.min(1, left / Math.max(left, tot)), col: '#ffd23f' };
        break;
      }
      if (ccKey === 'root' && (c.rootedUntil || 0) > srvNow) {
        const left = c.rootedUntil - srvNow;
        const tot = (fxMap && fxMap.root && fxMap.root.ms) || 1500;
        activeHardCc = { key: 'root', label: 'ROOTED', left, frac: Math.min(1, left / Math.max(left, tot)), col: '#52e07a' };
        break;
      }
      if (ccs.includes(ccKey)) {
        const ty = CC_TYPES[ccKey];
        const fx = fxMap && fxMap[ccKey];
        const tot = (fx && fx.ms) || (ty && ty.typMs) || 1200;
        const left = fx ? Math.max(0, tot - (nowMs - fx.at)) : 0;
        const col = ty && Number.isFinite(ty.color) ? '#' + ((ty.color >>> 0) & 0xffffff).toString(16).padStart(6, '0') : '#ffd23f';
        activeHardCc = { key: ccKey, label: String((ty && ty.label) || ccKey).toUpperCase(), left, frac: fx ? Math.max(0, Math.min(1, left / tot)) : 1, col };
        break;
      }
    }
    sHid(p.ccBar, !activeHardCc);
    if (activeHardCc) {
      sSty(p.ccBar, '--ccc', activeHardCc.col);
      const ccIcKey = `${activeHardCc.key}|${activeHardCc.col}`;
      if (p._ccIc !== ccIcKey) { p._ccIc = ccIcKey; sHtml(p.ccBarIc, statusGlyph(activeHardCc.key, activeHardCc.col)); }
      sText(p.ccBarLb, activeHardCc.label);
      sText(p.ccBarTm, activeHardCc.left > 0 ? `${(activeHardCc.left / 1000).toFixed(1)}s` : '');
      sPct(p.ccBarFill, 'width', activeHardCc.frac);
    }

    // Compact secondary status chips (max 5, zero raw emojis)
    let n = 0;
    const add = (iconKey, label, until, accent, badgeText = '') => {
      if (n >= MAX_CHIPS) return;
      const ch = p.chips[n++];
      sHid(ch, false);
      const ik = `${iconKey}|${accent || ''}`;
      if (ch._ik !== ik) { ch._ik = ik; sHtml(ch.firstChild, statusGlyph(iconKey, accent || '')); }
      if (ch._tt !== label) { ch._tt = label; ch.title = label; }
      const txt = badgeText
        ? String(badgeText)
        : (until > 0 ? (until >= 1000 ? String(Math.ceil(until / 1000)) : (until / 1000).toFixed(1)) : '');
      sText(ch.lastChild, txt);
      sHid(ch.lastChild, !txt);
      sSty(ch, 'border-color', accent || '');
      sSty(ch, 'color', accent || '');
    };
    if ((c.slowUntil || 0) > srvNow) add('slow', `Slowed ${c.slowPct | 0}%`, c.slowUntil - srvNow, '#7ec8ff');
    if (tags) {
      for (const k of ccs) {
        if (activeHardCc && k === activeHardCc.key) continue;
        const ty = CC_TYPES[k];
        if (ty) {
          const col = Number.isFinite(ty.color) ? '#' + ((ty.color >>> 0) & 0xffffff).toString(16).padStart(6, '0') : '';
          add(k, ty.label, 0, col);
        }
      }
      for (const k in BUFF_META) {
        if (k === 'silenced' && ccs.includes('silence')) continue;
        if (tags.indexOf(k) >= 0) add(BUFF_META[k][0], BUFF_META[k][1], 0, BUFF_META[k][2]);
      }
      if (kt) {
        if (kt.bleed) add('bleed', `Bleed x${kt.bleed}`, 0, '#ff5a5a', `x${kt.bleed}`);
        if (kt.tracked) add('spotted', 'Tracked', 0, '#ff8a1f');
        if (kt.budget && +kt.budget >= 0) add('budget', `Budget ${kt.budget}%`, 0, '#f4e04d', `${kt.budget}%`);
        if (kt.growth && +kt.growth > 0) add('growth', `Growth ${kt.growth}`, 0, '#5fd35f', `x${kt.growth}`);
        if (kt.cv && +kt.cv > 0) add('cv', `CV x${kt.cv}`, 0, '#ff7eb6', `x${kt.cv}`);
        if (kt.dashchain) add('dashchain', `Chain ${kt.dashchain}`, 0, '#1fb5a8', `x${kt.dashchain}`);
        if (kt.crunch && +kt.crunch > 0) add('crunch', `Crunch ${kt.crunch}/3`, 0, '#9b6bff', `${kt.crunch}/3`);
        if (kt.tumble) add('tumble', 'Tumble ready', 0, '#9b6bff');
        if (kt.charge) add('charge', 'Unstoppable', 0, '#ff5252', 'CC-');
        if (kt.ricochet) add('ricochet', 'Ricochet', 0, '#ff4f8b');
        if (kt.arena) add('arena', 'Duel ring', 0, '#4a7bd0');
        if (kt.attach) add('attach', 'Riding a host', 0, '#b39ddb');
        if (kt.hosted) add('attach', 'Hosting Aide', 0, '#b39ddb');
        if (kt.grapple) add('grapple', `Grapple x${kt.grapple}`, 0, '#f2a900', `x${kt.grapple}`);
        if (kt.live) add('live', 'LIVE', 0, '#ff2d2d', 'LIVE');
      }
    }
    if (c.stealthed) add('bush', 'Hidden', 0, '#52e07a');
    if (c.inBush && !c.stealthed) add('bush', 'In bush', 0, '#52e07a');
    for (; n < MAX_CHIPS; n++) sHid(p.chips[n], true);

    // Recall cast bar
    const rec = (c.recallUntil || 0) > srvNow;
    sHid(p.cs, !rec);
    if (rec) {
      const l = c.recallUntil - srvNow;
      sPct(p.csf, 'width', Math.max(0, 1 - l / RECALL_MS));
      sText(p.cst, `Recall ${(l / 1000).toFixed(1)}s`);
    }

    p.plateH = (showMp ? 52 : 46) + (activeHardCc ? 22 : 0) + (n > 0 ? 15 : 0) + (rec ? 13 : 0);

    const yTie = Math.max(0, Math.min(40, Math.round(pr.y * 0.04)));
    const prio = me ? 300 : rel === 'foe' ? 220 + yTie : 190 + yTie;
    p.prio = prio;
    place(p, pr.x, pr.y, prio);
    visibleChamps.push(p);
  }

  function smallPlate(key, e, kind, myTeam, tick, myAd, prArg, dtSec) {
    const wy3 = worldHeightFor(kind, e);
    const isUnit = kind === 'unit';
    const existing = plates.get(key);
    let wx = e.x, wy = e.y;
    if (existing && isUnit && existing.hasWPos) {
      smoothWorld(existing, e.x, e.y, true, dtSec);
      wx = existing.wx;
      wy = existing.wy;
    }
    const pr = prArg || project(wx, wy, wy3, _pr);
    if (!isOnScreen(pr, vw, vh)) return;
    const p = getPlate(key, 'small');
    if (!p) return;
    p.seen = tick;
    p.ent = e;
    p.isMyChamp = false;
    p.isUnit = isUnit;
    p.worldY = wy3;
    if (!p.hasWPos) { p.wx = wx; p.wy = wy; p.hasWPos = true; }
    const isStruct = kind === 'struct', k = e.kind;
    const isEpic = k === 'deadline' || k === 'golden' || k === 'herald';
    const big = isStruct || isEpic || k === 'big' || k === 'dummy' || k === 'super' || k === 'siege_bot';
    const rel = e.team === 'neutral' || !e.team ? 'neu' : e.team === myTeam ? 'ally' : 'foe';
    const isLaneMinion = !isStruct && (k === 'melee' || k === 'ranged' || k === 'siege' || k === 'super');
    const effAa = (isLaneMinion && e.team !== myTeam && myAd > 0)
      ? (myAd * 100) / (100 + effMinionArmor(e, k))
      : 0;
    const lastHit = isLaneMinion && e.team !== myTeam && effAa > 0 && e.hp > 0 && e.hp <= effAa;
    const baseCls = `bsh-np small ${rel}${big ? ' big' : ''}${isEpic ? ' epic' : ''}${isStruct ? ' struct' : ''}${lastHit ? ' exec' : ''}`;
    const wantCls = p._occ ? `${baseCls} occluded` : baseCls;
    sCls(p.el, wantCls);
    p.isFullMinion = isLaneMinion && !big && !lastHit && (e.hp || 0) >= (e.maxHp || 1) * 0.995;

    if (isStruct) {
      if (p._dumSig) { p._dumSig = ''; p.nt._h = undefined; }
      const stSig = `${k}|${e.invulnerable ? 1 : 0}`;
      if (p._stSig !== stSig) {
        p._stSig = stSig;
        p.nt._v = undefined;
        const lockIcon = e.invulnerable ? hudIconHtml('shieldLock', 12, '#0ac8b9') : '';
        const label = k === 'core' ? 'Production Server' : k === 'inhibitor' ? 'Deploy Gate' : 'Server Rack';
        sHtml(p.nt, `${lockIcon}<span>${label}</span>`);
      }
      sHid(p.nt, false);
    } else if (k === 'dummy') {
      if (p._stSig) { p._stSig = ''; p.nt._h = undefined; }
      const ar = Math.max(0, Math.round(Number(e.armor ?? 0)));
      const mr = Math.max(0, Math.round(Number(e.mr ?? 0)));
      const rawChip = trNp('prac.resistChip', 'AR {ar} / MR {mr}', { ar, mr, armor: ar, val: ar });
      const chipTxt = rawChip.includes(String(ar)) ? rawChip : `${rawChip} ${ar}/${mr}`;
      const dumSig = `${ar}|${mr}|${chipTxt}`;
      if (p._dumSig !== dumSig) {
        p._dumSig = dumSig;
        p.nt._v = undefined;
        const icCol = ar > 0 || mr > 0 ? '#a78bfa' : '#38bdf8';
        sHtml(p.nt, `<span>${UNIT_NAMES.dummy}</span><span class="np-resist${ar > 0 || mr > 0 ? ' has-res' : ''}">${hudIconHtml('shield', 10, icCol)}<span>${escHtml(chipTxt)}</span></span>`);
      }
      sHid(p.nt, false);
    } else {
      if (p._stSig) { p._stSig = ''; p.nt._h = undefined; }
      if (p._dumSig) { p._dumSig = ''; p.nt._h = undefined; }
      const name = big ? UNIT_NAMES[k] || '' : '';
      sText(p.nt, name);
      sHid(p.nt, !name);
    }

    const mhp = Math.max(1, e.maxHp || 1);
    const f = frac(e.hp || 0, mhp);
    const lag = updateLag(p, f);
    sPct(p.hp, 'width', f);
    sPct(p.lag, 'width', lag);
    sHid(p.ticks, !big);
    if (big) applyTicks(p.ticks, isEpic ? 150 : (isStruct && k === 'inhibitor') ? 104 : isStruct ? 100 : k === 'super' ? 86 : 84, mhp);

    const showHpText = isStruct && (k === 'core' || k === 'inhibitor');
    sHid(p.hpt, !showHpText);
    if (showHpText) sText(p.hpt, `${Math.max(0, Math.round(e.hp || 0))} / ${Math.round(mhp)}`);

    const yTie = Math.max(0, Math.min(30, Math.round(pr.y * 0.03)));
    const zIndex = isEpic ? 170 + yTie : isStruct ? 140 + yTie : big ? 110 + yTie : 60 + yTie;
    place(p, pr.x, pr.y, zIndex);
  }

  function rebootPlate(key, s, remMs, myTeam, tick) {
    const wy3 = worldHeightFor('reboot', s);
    const pr = project(s.x, s.y, wy3, _pr);
    if (!isOnScreen(pr, vw, vh)) return;
    const p = getPlate(key, 'reboot');
    if (!p) return;
    p.seen = tick;
    p.ent = s;
    p.isMyChamp = false;
    p.isUnit = false;
    p.worldY = wy3;
    p.wx = s.x;
    p.wy = s.y;
    p.hasWPos = true;
    const soon = remMs <= (INHIBITOR.warnBeforeMs || 15000);
    const rel = s.team === myTeam ? 'ally' : 'foe';
    sCls(p.el, `bsh-np reboot ${rel}${soon ? ' soon' : ''}`);
    const icCol = soon ? '#ffcf40' : (rel === 'ally' ? '#39c2ff' : '#ff5e5e');
    if (p._rbCol !== icCol) {
      p._rbCol = icCol;
      sHtml(p.rbIc, hudIconHtml('hourglass', 11, icCol));
    }
    sText(p.rbTx, fmtReboot(remMs));
    place(p, pr.x, pr.y, 130);
  }

  function objPlate(key, id, u, st, myTeam, tick) {
    const wy3 = worldHeightFor('obj', u);
    const pr = project(u.x, u.y, wy3, _pr);
    if (!isOnScreen(pr, vw, vh)) return;
    const p = getPlate(key, 'obj');
    if (!p) return;
    p.seen = tick;
    p.ent = u;
    p.isMyChamp = false;
    p.isUnit = false;
    p.worldY = wy3;
    p.wx = u.x;
    p.wy = u.y;
    p.hasWPos = true;
    const rel = u.team === 'neutral' || !u.team ? 'neu' : u.team === myTeam ? 'ally' : 'foe';
    sCls(p.el, `bsh-np small ${rel}`);
    sHid(p.nt, true);
    const f = frac(u.hp || 0, u.maxHp || 1);
    const lag = updateLag(p, f);
    sPct(p.hp, 'width', f);
    sPct(p.lag, 'width', lag);

    const extH = window.__threeObjHeat && window.__threeObjHeat.get ? window.__threeObjHeat.get(id) : undefined;
    const hVal = extH !== undefined ? extH : objHeat.get(id);
    const ownerChamp = u.owner && st.champions && st.champions.get ? st.champions.get(u.owner)?.champ : '';
    const isTurret = u.objKind === 'turret' || u.campId === 'turret' || ownerChamp === 'embedded' || hVal !== undefined;
    sHid(p.heatWrap, !isTurret);
    if (isTurret) {
      const k = Math.max(0, Math.min(1, (hVal || 0) / 10));
      sPct(p.heatFill, 'width', k);
      sSty(p.heatFill, 'background', heatColor(k));
    }
    const yTie = Math.max(0, Math.min(30, Math.round(pr.y * 0.03)));
    place(p, pr.x, pr.y, 60 + yTie);
  }

  function separateChampions() {
    if (visibleChamps.length >= 2) {
      visibleChamps.sort((a, b) => b.prio - a.prio);
      for (let i = 1; i < visibleChamps.length; i++) {
        const cur = visibleChamps[i];
        const origSy = cur.sy;
        const minSy = origSy - 120;
        const curH = cur.plateH || 52;
        for (let pass = 0; pass < 4; pass++) {
          let moved = false;
          for (let j = 0; j < i; j++) {
            const hi = visibleChamps[j];
            if (Math.abs(cur.sx - hi.sx) >= 138) continue;
            const hiH = hi.plateH || 52;
            const hiTop = hi.sy - hiH;
            const curTop = cur.sy - curH;
            if (cur.sy > hiTop - 3 && hi.sy > curTop - 3) {
              const targetSy = Math.max(minSy, hiTop - 4);
              if (targetSy < cur.sy - 0.5) {
                cur.sy = targetSy;
                moved = true;
              }
            }
          }
          if (!moved || cur.sy <= minSy + 0.5) break;
        }
        if (origSy - cur.sy > 0.5) {
          cur.y = cur.sy;
          const rx = Math.round(cur.sx * 5) * 0.2;
          const ry = Math.round(cur.sy * 5) * 0.2;
          if (cur._rx !== rx || cur._ry !== ry) {
            cur._rx = rx;
            cur._ry = ry;
            cur.el.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0) translate(-50%,-100%)`;
          }
        }
      }
    }

    // Subtly dim and lower z-index of full-HP normal minions overlapping champion plates
    for (const p of plates.values()) {
      if (p.kind !== 'small' || p.el.hidden) continue;
      let occ = false;
      if (p.isFullMinion && visibleChamps.length > 0) {
        for (let i = 0; i < visibleChamps.length; i++) {
          const ch = visibleChamps[i];
          const chH = ch.plateH || 52;
          if (Math.abs(p.sx - ch.sx) < 96 && p.sy >= ch.sy - chH - 8 && p.sy <= ch.sy + 14) {
            occ = true;
            break;
          }
        }
      }
      if (p._occ !== occ) {
        p._occ = occ;
        p.el.classList.toggle('occluded', occ);
        p.el._c = p.el.className;
      }
      const wantZ = occ ? 22 : p.zIndex;
      if (p._z !== wantZ) {
        p._z = wantZ;
        p.el.style.zIndex = String(wantZ);
      }
    }
  }

  // Fast 60 Hz lock-step position-only pass: welds every active nameplate onto its 3D entity
  // using the exact post-camera-update matrix of the current render frame (zero DOM content writes).
  function syncPositions(dtSec) {
    visibleChamps.length = 0;
    for (const p of plates.values()) {
      const e = p.ent;
      if (!e || (p.kind !== 'reboot' && (e.dead || e.alive === false)) || (p.kind === 'reboot' && e.alive !== false)) {
        sHid(p.el, true);
        continue;
      }
      const tx = (p.isMyChamp && mePos) ? mePos.x : e.x;
      const ty = (p.isMyChamp && mePos) ? mePos.y : e.y;
      if (!Number.isFinite(tx) || !Number.isFinite(ty)) { sHid(p.el, true); continue; }
      smoothWorld(p, tx, ty, p.isUnit, dtSec);
      const pr = project(p.wx, p.wy, p.worldY, _pr);
      if (!isOnScreen(pr, vw, vh)) { sHid(p.el, true); continue; }
      place(p, pr.x, pr.y, p.zIndex);
      if (p.kind === 'champ') visibleChamps.push(p);
    }
    separateChampions();
  }

  let tickN = 0;
  function syncContent(st, dtSec) {
    const myId = source.localId, srvNow = source.srvNow(), nowMs = Date.now();
    const me = st.champions && st.champions.get ? st.champions.get(myId) : null;
    const myTeam = me ? me.team : 'blue';
    const tick = ++tickN, myAd = (me && me.ad) || 0;
    const inhibRespawns = parseInhibitorRespawns(st.objectivesJson);
    const bountiesMap = parseBounties(st.objectivesJson);

    visibleChamps.length = 0;
    superMinions.length = 0;
    if (st.units) {
      st.units.forEach((u) => {
        if (u.alive !== false && u.kind === 'super') superMinions.push(u);
      });
    }
    if (st.champions) {
      st.champions.forEach((c, key) => {
        const id = c.id || key;
        const hiddenStealth = (c.stealthed || hasBuffTag(c.buffs, 'stealth')) && c.team !== myTeam;
        if (c.dead || hiddenStealth) return;
        champPlate(c, id, myId, myTeam, srvNow, nowMs, tick, bountiesMap);
      });
    }

    if (st.structures) {
      st.structures.forEach((s, key) => {
        const sid = s.id || key;
        if (s.alive === false) {
          if (s.kind === 'inhibitor' && inhibRespawns[sid] > srvNow) {
            rebootPlate('r' + key, s, inhibRespawns[sid] - srvNow, myTeam, tick);
          }
          return;
        }
        if (!(s.maxHp > 0)) return;
        smallPlate('s' + key, s, 'struct', myTeam, tick, 0, null, dtSec);
      });
    }

    if (st.units) {
      minionQueue.length = 0;
      superMinions.length = 0;
      const cx = vw * 0.5, cy = vh * 0.5;
      st.units.forEach((u, key) => {
        if (u.alive === false || u.kind === 'pet' || u.kind === 'ward' || !(u.maxHp > 0)) return;
        if (u.kind === 'obj') { objPlate('u' + key, u.id || key, u, st, myTeam, tick); return; }
        const k = u.kind;
        const isPriority = k === 'deadline' || k === 'golden' || k === 'herald' || k === 'big' || k === 'dummy' || k === 'super' || k === 'siege_bot';
        if (!lowFx || isPriority) {
          smallPlate('u' + key, u, 'unit', myTeam, tick, myAd, null, dtSec);
          return;
        }
        const wy3 = worldHeightFor('unit', u);
        const existing = plates.get('u' + key);
        let wx = u.x, wy = u.y;
        if (existing && existing.hasWPos) {
          smoothWorld(existing, u.x, u.y, true, dtSec);
          wx = existing.wx;
          wy = existing.wy;
        }
        const pr = project(wx, wy, wy3, _pr);
        if (!isOnScreen(pr, vw, vh)) return;
        const isFoe = !!u.team && u.team !== 'neutral' && u.team !== myTeam;
        const mhp = u.maxHp || 1;
        const hp = u.hp || 0;
        const damaged = hp < mhp;
        const effAa = isFoe && myAd > 0 ? (myAd * 100) / (100 + effMinionArmor(u, k)) : 0;
        const lastHit = isFoe && effAa > 0 && hp > 0 && hp <= effAa;
        const score = (lastHit ? 140 : 0)
          + (isFoe && damaged ? 100 : 0)
          + (isFoe ? 60 : 0)
          + (damaged ? 50 : 0)
          + (k === 'siege' ? 20 : 0)
          + (damaged ? (1 - hp / mhp) * 20 : 0)
          - (Math.abs(pr.x - cx) + Math.abs(pr.y - cy)) * 0.01;
        minionQueue.push({ key: 'u' + key, u, pr: { x: pr.x, y: pr.y, visible: true }, score });
      });
      if (minionQueue.length > LOW_FX_MAX_MINIONS) {
        minionQueue.sort((x, y) => y.score - x.score);
        minionQueue.length = LOW_FX_MAX_MINIONS;
      }
      for (let i = 0; i < minionQueue.length; i++) {
        const it = minionQueue[i];
        smallPlate(it.key, it.u, 'unit', myTeam, tick, myAd, it.pr, dtSec);
      }
    }
    for (const [id, p] of plates) if (p.seen !== tick) release(id);
    separateChampions();
  }

  function syncFrame(stArg, predPos, nowPerfMs, dtSec = 0.016) {
    if (disposed || document.hidden) return;
    if (!externalDriven) {
      externalDriven = true;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }
    if (predPos !== undefined) mePos = predPos || null;
    if (suppressed || (flags.hud && flags.hud.nameplates === false)) {
      layer.hidden = true;
      return;
    }
    const st = stArg || (source.state && source.state());
    if (!st) return;
    layer.hidden = false;

    const t = Number.isFinite(nowPerfMs) ? nowPerfMs : performance.now();
    const contentInterval = lowFx ? 80 : 66;
    if (t - lastContent >= contentInterval || lastContent === 0) {
      lastContent = t;
      syncContent(st, dtSec);
    } else {
      syncPositions(dtSec);
    }
  }

  // Fallback RAF only if Renderer does not invoke syncFrame().
  function frame(t) {
    if (disposed || externalDriven) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    const dtSec = last ? Math.min(0.05, Math.max(0.004, (t - last) / 1000)) : 0.016;
    last = t;
    if (suppressed || (flags.hud && flags.hud.nameplates === false)) { layer.hidden = true; return; }
    const st = source.state && source.state();
    if (!st) return;
    layer.hidden = false;
    const contentInterval = lowFx ? 80 : 66;
    if (t - lastContent >= contentInterval || lastContent === 0) {
      lastContent = t;
      syncContent(st, dtSec);
    } else {
      syncPositions(dtSec);
    }
  }
  raf = requestAnimationFrame(frame);

  return {
    setMePos(p) { mePos = p; },
    syncFrame,
    setHidden(on) { suppressed = !!on; if (suppressed) layer.hidden = true; },
    setQuality(settings) { lowFx = resolveLowFx(settings); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      removeEventListener('resize', onResize);
      if (typeof offFx === 'function') offFx();
      layer.remove();
      plates.clear();
      free.length = 0;
      minionQueue.length = 0;
      superMinions.length = 0;
      objHeat.clear();
      ccFxByChamp.clear();
    },
  };
}

export default createNameplates;
