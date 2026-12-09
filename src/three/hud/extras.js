// hud/extras.js - In-match Cyber-IDE Tabbed Pause & Settings Modal, Sandbox Toolbar,
// Champion Info / Swap Panels, and Touch Controls. Zero raw emoji characters anywhere.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// createExtras({root, source, opts, hudApi}) -> {
//   update(me, ctx), toggleShop(), toggleInfo(), openSwap(),
//   togglePause(force?), pauseOpen(), closePanels(), panelOpen(),
//   setTargetChampsOnly(active), dispose()
// }
import { CHAMPIONS, CHAMPION_IDS, resolveSkill, parseKitTags } from '../../../shared/moba/champions.js';
import { ULT_UNLOCK_LEVEL, EMOTE_COOLDOWN_MS } from '../../../shared/moba/rules.js';
import { SPELLS, spellCooldownMs } from '../../../shared/moba/spells.js';
import { AudioManager } from '../../core/AudioManager.js';
import { SaveManager, DEFAULT_KEYBINDS } from '../../core/SaveManager.js';
import { clearMatch } from '../../core/Identity.js';
import { getRendererPref, setRendererPref, buildRendererSwitchUrl } from '../../core/RendererPref.js';
import { getLang, toggleLang, t, tText, onLangChange } from '../../core/I18n.js';
import { IS_MOBILE } from '../core/Quality.js';
import { hudIconHtml, statIconHtml } from './shop.js';
import { champCrestSvg } from './select-icons.js';
import { skillIconHtml } from './skill-icons.js';
import { spellIconRichHtml } from './augment-spell-icons.js';
import { resolveEmoteKind } from './emotewheel.js';
import { resolvePingKind } from './pingwheel.js';

const el = (parent, tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
};
const setText = (e, v) => { if (e && e._v !== v) { e._v = v; e.textContent = v; } };
const setHtml = (e, v) => { if (e && e._h !== v) { e._h = v; e.innerHTML = v; } };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tr = (key, fallback, vars) => {
  const s = t(key, vars);
  if (s && s !== key) return s;
  if (!vars) return fallback;
  return String(fallback).replace(/\{(\w+)\}/g, (_, k) => (vars[k] == null ? '' : String(vars[k])));
};

const TOUCH_PING_CANCEL_PX = 128;
const TOUCH_OBJ_SCAN_PAD_PX = 320;
const VOL_PREVIEW_THROTTLE_MS = 180;
const MINIMAP_SCALE_MIN = 0.85;
const MINIMAP_SCALE_MAX = 1.5;

function clampMinimapScale(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 1.0;
  return Math.round(Math.max(MINIMAP_SCALE_MIN, Math.min(MINIMAP_SCALE_MAX, n)) * 100) / 100;
}

function resolveTouchPingKind(dx, dy) {
  return resolvePingKind(dx, dy, { allowCancel: true, cancelPx: TOUCH_PING_CANCEL_PX });
}

const evalAmt = (a, me) => {
  if (!a || !me) return 0;
  return Math.round(
    (a.base || 0)
    + (a.perLevel || 0) * Math.max(0, (me.level || 1) - 1)
    + (a.ad || 0) * (me.ad || 0)
    + (a.ap || 0) * (me.ap || 0)
    + (a.hp || 0) * (me.maxHp || 0)
  );
};

export const isTouchDevice = () => {
  try {
    if (/[?&]touch=1\b/.test(location.search)) return true;
    if (/[?&]touch=0\b/.test(location.search)) return false;
    const coarsePrimary = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    const fineMouse = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
    // Desktops and touchscreen Windows laptops have a fine mouse pointer: never show mobile touch controls by default.
    if (fineMouse && !IS_MOBILE) return false;
    return IS_MOBILE || coarsePrimary;
  } catch (_) { return false; }
};

const PAUSE_TABS = [
  { id: 'audio', label: 'Audio', icon: 'soundOn' },
  { id: 'camera', label: 'Camera', icon: 'camera' },
  { id: 'controls', label: 'Controls', icon: 'sliders' },
  { id: 'keybinds', label: 'Keybinds', icon: 'keyboard' },
  { id: 'graphics', label: 'Graphics', icon: 'sparkle' },
];

const AUDIO_BUSES = [
  { bus: 'master', key: 'volume', label: 'Master Volume' },
  { bus: 'sfx', key: 'sfxVolume', label: 'SFX Volume' },
  { bus: 'music', key: 'musicVolume', label: 'Music Volume' },
  { bus: 'announcer', key: 'announcerVolume', label: 'Announcer Volume' },
];

const CAST_MODES = [
  { id: 'quick', label: 'Quick' },
  { id: 'quick_indicator', label: 'Quick + Indicator' },
  { id: 'normal', label: 'Normal' },
];

const CAST_SLOTS = ['q', 'w', 'e', 'r', 'd', 'f'];

const KEYBIND_META = [
  { action: 'q', label: 'Ability Q' },
  { action: 'w', label: 'Ability W' },
  { action: 'e', label: 'Ability E' },
  { action: 'r', label: 'Ultimate R' },
  { action: 'd', label: 'Summoner Spell D' },
  { action: 'f', label: 'Summoner Spell F' },
  { action: 'attackMove', label: 'Attack-Move' },
  { action: 'recall', label: 'Recall to Base' },
  { action: 'ping', label: 'Ping Wheel' },
  { action: 'shop', label: 'Office Shop' },
  { action: 'attackNearest', label: 'Attack Nearest' },
  { action: 'camLock', label: 'Camera Lock' },
  { action: 'targetChamps', label: 'Target Champs Only' },
  { action: 'stop', label: 'Stop Action' },
  { action: 'info', label: 'Champion Info' },
  { action: 'itemActive', label: 'Active Item' },
  { action: 'ward', label: 'Place CCTV Ward' },
  { action: 'emote', label: 'Emote Wheel' },
];

const KEYBIND_LABELS = Object.fromEntries(KEYBIND_META.map((m) => [m.action, m.label]));

const FORBIDDEN_KEYS = new Set([
  'Escape', 'Tab', 'Enter', 'NumpadEnter', 'MetaLeft', 'MetaRight',
  'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12',
]);

function isForbiddenKey(code) {
  if (!code) return true;
  if (FORBIDDEN_KEYS.has(code)) return true;
  return /^F([1-9]|1[0-2])$/.test(code);
}

function fmtKeyCode(code) {
  if (!code) return '-';
  if (code.startsWith('Key') && code.length === 4) return code.slice(3);
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  const map = {
    Space: 'SPACE',
    Backquote: '~ / `',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Slash: '/',
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
    ControlLeft: 'L-CTRL',
    ControlRight: 'R-CTRL',
    AltLeft: 'L-ALT',
    AltRight: 'R-ALT',
    CapsLock: 'CAPS',
    ArrowUp: 'UP',
    ArrowDown: 'DOWN',
    ArrowLeft: 'LEFT',
    ArrowRight: 'RIGHT',
  };
  return map[code] || code.toUpperCase();
}

const EXTRAS_CSS_ID = 'bsx-extras-v2-css';
const EXTRAS_CSS = `
#bsh-root .bsx-pause-box.bsx-modal-v2{
  width:min(680px,95vw);
  max-height:min(610px,90vh);
  padding:0;
  gap:0;
  overflow:hidden;
  display:flex;
  flex-direction:column;
  background:var(--panel-bg,linear-gradient(160deg,rgba(11,21,31,.96),rgba(6,11,18,.98)));
  border:1px solid var(--gold,#c89b3c);
  border-radius:5px;
  box-shadow:0 28px 90px rgba(0,0,0,.85),inset 0 1px 0 rgba(240,213,138,.14);
}
#bsh-root .bsx-m-head{
  display:flex;align-items:center;justify-content:space-between;gap:10px;
  padding:11px 16px;
  background:linear-gradient(90deg,rgba(200,155,60,.16),rgba(10,200,185,.05) 58%,transparent);
  border-bottom:1px solid var(--steel-line,rgba(72,114,132,.42));
}
#bsh-root .bsx-m-title{
  display:inline-flex;align-items:center;gap:8px;
  font:800 15px/1.1 "Segoe UI",system-ui,sans-serif;
  letter-spacing:.11em;text-transform:uppercase;color:var(--gold-hi,#f0d58a);
}
#bsh-root .bsx-m-quick{
  display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;
}
#bsh-root .bsx-m-quick .bsh-btn{
  min-height:26px;padding:2px 8px;font:700 10.5px/1 Consolas,monospace;letter-spacing:.05em;
}
#bsh-root .bsx-m-tabs{
  display:flex;gap:4px;padding:8px 14px;flex-wrap:wrap;
  background:rgba(6,11,18,.78);
  border-bottom:1px solid var(--steel-line,rgba(72,114,132,.42));
}
#bsh-root .bsx-m-tab{
  flex:1;min-width:96px;min-height:34px;padding:5px 10px;
  display:inline-flex;align-items:center;justify-content:center;gap:6px;
  font:750 11.5px/1 "Segoe UI",system-ui,sans-serif;
  letter-spacing:.08em;text-transform:uppercase;
  color:var(--text-dim,#8ea3b0);
  background:rgba(12,24,35,.82);
  border:1px solid rgba(72,114,132,.36);border-radius:3px;cursor:pointer;
}
#bsh-root .bsx-m-tab:hover{color:#fff;border-color:var(--cyan,#0ac8b9)}
#bsh-root .bsx-m-tab.on{
  color:#060b12;font-weight:850;
  background:linear-gradient(180deg,#f0d58a,#c89b3c);
  border-color:#fff5d1;
}
#bsh-root .bsx-m-body{
  flex:1;min-height:240px;max-height:min(380px,54vh);
  overflow-y:auto;overflow-x:hidden;
  padding:14px 16px;
  display:flex;flex-direction:column;gap:12px;
  scrollbar-width:thin;scrollbar-color:rgba(10,200,185,.45) rgba(6,11,18,.6);
}
#bsh-root .bsx-m-body::-webkit-scrollbar{display:block;width:6px}
#bsh-root .bsx-m-body::-webkit-scrollbar-thumb{background:rgba(10,200,185,.45);border-radius:3px}
#bsh-root .bsx-sec-h{
  display:flex;align-items:center;justify-content:space-between;gap:8px;
  padding:4px 8px;
  border-left:2px solid var(--gold,#c89b3c);
  background:linear-gradient(90deg,rgba(200,155,60,.12),transparent 72%);
  font:800 11px/1.2 Consolas,monospace;letter-spacing:.1em;text-transform:uppercase;
  color:var(--gold-hi,#f0d58a);
}
#bsh-root .bsx-srow{
  display:flex;align-items:center;justify-content:space-between;gap:12px;
  padding:8px 10px;border-radius:3px;
  background:rgba(10,20,30,.72);
  border:1px solid rgba(72,114,132,.26);
}
#bsh-root .bsx-srow-lbl{display:flex;flex-direction:column;gap:2px;min-width:0}
#bsh-root .bsx-srow-lbl b{font-size:12.5px;font-weight:700;color:var(--text-main,#e9f1f5)}
#bsh-root .bsx-srow-lbl small{font-size:11px;color:var(--text-dim,#8ea3b0)}
#bsh-root .bsx-range-wrap{
  display:flex;align-items:center;gap:10px;min-width:210px;max-width:280px;flex:0 1 250px;
}
#bsh-root .bsx-range{
  flex:1;height:5px;cursor:pointer;accent-color:#0ac8b9;
  background:#091520;border-radius:3px;
}
#bsh-root .bsx-range-val{
  min-width:44px;text-align:right;
  font:700 12px/1 Consolas,monospace;color:var(--gold-hi,#f0d58a);
  font-variant-numeric:tabular-nums;
}
#bsh-root .bsx-seg{display:inline-flex;gap:4px;flex-wrap:wrap}
#bsh-root .bsx-seg .bsh-btn{
  min-height:28px;padding:3px 10px;font:700 11px/1 Consolas,monospace;letter-spacing:.04em;
}
#bsh-root .bsx-seg .bsh-btn.on{
  color:#060b12;background:linear-gradient(180deg,#5ef2e6,#0ac8b9);border-color:#c6fff9;
}
#bsh-root .bsx-tog{
  min-width:88px;min-height:30px;padding:4px 12px;
  font:800 11px/1 Consolas,monospace;letter-spacing:.07em;
}
#bsh-root .bsx-tog.is-on{
  color:#d8ffe4;background:linear-gradient(180deg,#1a4b2e,#0d2919);border-color:#52e07a;
}
#bsh-root .bsx-tog.is-off{
  color:#ffb3b3;background:linear-gradient(180deg,#40181f,#210c10);border-color:#ff5e5e;
}
#bsh-root .bsx-chk{
  display:inline-flex;align-items:center;gap:8px;cursor:pointer;
  font:700 12px/1 "Segoe UI",system-ui,sans-serif;color:var(--text-main,#e9f1f5);
}
#bsh-root .bsx-chk input{width:16px;height:16px;accent-color:#0ac8b9;cursor:pointer}
#bsh-root .bsx-slot-mat{
  display:flex;flex-direction:column;gap:5px;
  padding:8px;border-radius:3px;
  background:rgba(6,12,20,.82);border:1px solid rgba(72,114,132,.3);
}
#bsh-root .bsx-slot-row{
  display:flex;align-items:center;justify-content:space-between;gap:8px;
  padding:4px 6px;border-bottom:1px solid rgba(72,114,132,.16);
}
#bsh-root .bsx-slot-row:last-child{border-bottom:0}
#bsh-root .bsx-slot-k{
  width:28px;height:24px;display:inline-grid;place-items:center;
  font:800 12px/1 Consolas,monospace;color:var(--gold-hi,#f0d58a);
  background:#091420;border:1px solid rgba(200,155,60,.55);border-radius:2px;
}
#bsh-root .bsx-kb-note{
  padding:6px 10px;border-radius:3px;font:650 11.5px/1.3 Consolas,monospace;
  border:1px solid rgba(10,200,185,.45);background:rgba(10,46,54,.45);color:#9ef6ee;
}
#bsh-root .bsx-kb-note.err{
  border-color:rgba(255,94,94,.6);background:rgba(64,16,22,.6);color:#ffb3b3;
}
#bsh-root .bsx-kb-grid{
  display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;
}
#bsh-root .bsx-kb-row{
  display:flex;align-items:center;justify-content:space-between;gap:8px;
  padding:6px 9px;border-radius:3px;
  background:rgba(10,20,30,.76);border:1px solid rgba(72,114,132,.28);
}
#bsh-root .bsx-kb-row.swapped{
  border-color:#0ac8b9;background:rgba(10,200,185,.14);
}
#bsh-root .bsx-kb-name{font-size:12px;font-weight:650;color:var(--text-main,#e9f1f5);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#bsh-root .bsx-kb-btn{
  min-width:86px;min-height:28px;padding:3px 8px;
  font:800 11px/1 Consolas,monospace;letter-spacing:.05em;
  color:var(--gold-hi,#f0d58a);background:#07111a;border:1px solid rgba(200,155,60,.52);border-radius:3px;
}
#bsh-root .bsx-kb-btn.cap{
  color:#fff;border-color:#0ac8b9;background:rgba(10,200,185,.24);
  box-shadow:0 0 0 1px rgba(10,200,185,.5);
}
#bsh-root .bsx-m-foot{
  display:flex;align-items:center;gap:8px;flex-wrap:wrap;
  padding:11px 16px;
  background:rgba(6,11,18,.88);
  border-top:1px solid var(--steel-line,rgba(72,114,132,.42));
}
#bsh-root .bsx-m-foot .bsh-btn{
  flex:1;min-width:130px;min-height:38px;
  font:800 12px/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.07em;text-transform:uppercase;
}
#bsh-root .bsx-m-foot .bsh-btn.yes{background:linear-gradient(180deg,#1d5231,#0e2b19);border-color:#52e07a;color:#d6ffdf}
#bsh-root .bsx-m-foot .bsh-btn.warn{background:linear-gradient(180deg,#4a3312,#241808);border-color:#f59e0b;color:#fde68a}
#bsh-root .bsx-m-foot .bsh-btn.no{background:linear-gradient(180deg,#4a1820,#260c10);border-color:#ff5e5e;color:#ffc2c2}
#bsh-root .bsx-info-stats > div > span{display:inline-flex;align-items:center;gap:5px;color:var(--text-dim,#8ea3b0)}
#bsh-root .bsx-sk-num{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
#bsh-root .bsx-sk-num > span{display:inline-flex;align-items:center;gap:4px}
#bsh-root .bsx-sk-h .sk-cd{display:inline-flex;align-items:center;gap:3px}
#bsh-root .bsx-ch{gap:4px}
#bsh-root .bsx-ren-confirm{
  display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;
  padding:8px 10px;border-radius:3px;
  background:rgba(64,34,10,.62);border:1px solid rgba(245,158,11,.68);
  font:650 11.5px/1.3 "Segoe UI",system-ui,sans-serif;color:#fde68a;
}
#bsh-root .bsx-ren-acts{display:inline-flex;align-items:center;gap:6px;flex-shrink:0}
#bsh-root .bsx-ren-acts .bsh-btn{min-height:28px;padding:3px 10px;font:800 11px/1 Consolas,monospace}
#bsh-root .bsx-sbx-hd{display:flex;align-items:center;justify-content:space-between;gap:8px}
#bsh-root .bsx-sbx-tog{display:none;min-height:20px;padding:1px 7px;font:700 9.5px/1.2 Consolas,monospace;letter-spacing:.05em}
#bsh-root .bsx-sbx-row2{margin-top:4px}
#bsh-root .bsx-sbx.is-collapsed .bsx-sbx-row{display:none}
#bsh-root .bsx-sb.on{background:rgba(62,51,24,.88);border-color:#f0d58a;color:#fff3c4}
#bs-dps-meter{
  position:fixed;
  left:calc(8px + var(--sa-l, env(safe-area-inset-left, 0px)));
  bottom:calc(172px + var(--sa-b, env(safe-area-inset-bottom, 0px)));
  z-index:9380;
  width:236px;
  padding:8px 10px;
  border-radius:5px;
  background:rgba(7,13,20,.92);
  border:1px solid rgba(200,155,60,.72);
  box-shadow:0 8px 24px rgba(0,0,0,.62),inset 0 0 0 1px rgba(240,213,138,.08);
  color:#e6ecf4;
  font:600 11px/1.3 Consolas,"Courier New",monospace;
  font-variant-numeric:tabular-nums;
  user-select:none;
  pointer-events:auto;
  box-sizing:border-box;
}
#bs-dps-meter[hidden]{display:none !important}
#bs-dps-meter .dps-hd{
  display:flex;align-items:center;justify-content:space-between;gap:6px;
  padding-bottom:5px;margin-bottom:6px;
  border-bottom:1px solid rgba(200,155,60,.35);
  color:#f0d58a;letter-spacing:.08em;font-size:10px;
}
#bs-dps-meter .dps-hacts{display:inline-flex;gap:4px}
#bs-dps-meter .dps-hbtn{
  border:1px solid rgba(114,158,182,.42);background:#0d1824;color:#b7ccd9;
  border-radius:3px;padding:1px 6px;font:700 9.5px/1.3 Consolas,monospace;letter-spacing:.04em;cursor:pointer;
}
#bs-dps-meter .dps-hbtn:hover{border-color:#f0d58a;color:#fff}
#bs-dps-meter .dps-kpi{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px}
#bs-dps-meter .dps-card{
  padding:4px 6px;border-radius:3px;background:rgba(12,23,36,.85);border:1px solid rgba(72,114,132,.34);
}
#bs-dps-meter .dps-lbl{display:block;font-size:9px;color:#8ea5b8;letter-spacing:.06em}
#bs-dps-meter .dps-big{display:block;font-size:15px;font-weight:800;color:#5fe07a;line-height:1.2}
#bs-dps-meter .dps-big.peak{color:#f5b841}
#bs-dps-meter .dps-sub{display:grid;grid-template-columns:1fr 1fr;gap:4px 8px;margin-bottom:6px;font-size:10.5px}
#bs-dps-meter .dps-v{display:block;font-weight:700;color:#eef4fa}
#bs-dps-meter .dps-tag{font-size:9px;margin-left:3px;opacity:.85}
#bs-dps-meter .dps-mix{
  display:flex;width:100%;height:4px;border-radius:2px;overflow:hidden;background:rgba(255,255,255,.08);
}
#bs-dps-meter .dps-mix > i{display:block;height:100%}
#bs-dps-meter .dps-mix .m-phys{background:#f59e0b}
#bs-dps-meter .dps-mix .m-mag{background:#a78bfa}
#bs-dps-meter .dps-mix .m-true{background:#e9f1f5}
#bs-dps-meter .dps-leg{display:flex;justify-content:space-between;margin-top:3px;font-size:9px;color:#8ea5b8}
@media (max-width:900px),(pointer:coarse){
  #bsh-root .bsx-sbx-tog{display:inline-flex}
  #bs-dps-meter{
    width:196px;
    top:calc(108px + var(--sa-t, env(safe-area-inset-top, 0px)));
    right:calc(8px + var(--sa-r, env(safe-area-inset-right, 0px)));
    left:auto;bottom:auto;
  }
}
@media (max-width:640px){
  #bsh-root .bsx-kb-grid{grid-template-columns:1fr}
  #bsh-root .bsx-srow{flex-direction:column;align-items:stretch}
  #bsh-root .bsx-range-wrap{max-width:none;min-width:0}
}
`;

function ensureExtrasCss() {
  if (typeof document === 'undefined' || document.getElementById(EXTRAS_CSS_ID)) return;
  const st = document.createElement('style');
  st.id = EXTRAS_CSS_ID;
  st.textContent = EXTRAS_CSS;
  document.head.appendChild(st);
}

export function createExtras({ root, source, opts = {}, hudApi = {} }) {
  ensureExtrasCss();
  const input = opts.input || null;
  const sim = source.sim || null, sandbox = !!(sim && sim.sandbox);
  let disposed = false, meRef = null, nowMs = 0, srvNowMs = 0;
  const send = (type, msg) => { try { source.send(type, msg || {}); } catch (_) { /* closed */ } };
  const toast = (m, c) => { try { hudApi.toast && hudApi.toast(m, c); } catch (_) { /* ignore */ } };
  const cleanup = [];
  const on = (tgt, ev, fn, o) => { tgt.addEventListener(ev, fn, o); cleanup.push(() => tgt.removeEventListener(ev, fn, o)); };
  const press = (btn, fn) => on(btn, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(e); });

  const isSpectator = () => {
    if (source.isSpectator) return true;
    if (source.kind !== 'online' || meRef) return false;
    const st = source.state && source.state();
    return !!(st && st.phase === 'playing' && st.champions && (!st.champions.get || !st.champions.get(source.localId)));
  };
  const getCamLocked = () => (opts.camera && typeof opts.camera.locked === 'boolean' ? opts.camera.locked : SaveManager.getSettings().camLock);

  function setCamLocked(v) {
    const locked = !!v;
    if (opts.camera && typeof opts.camera.setLocked === 'function') opts.camera.setLocked(locked);
    else if (opts.camera && typeof opts.camera.setLock === 'function') opts.camera.setLock(locked);
    else if (opts.camera && typeof opts.camera.locked === 'boolean' && opts.camera.locked !== locked && typeof opts.camera.toggleLock === 'function') opts.camera.toggleLock();
    SaveManager.setSettings({ camLock: locked });
  }

  function applyQualityPreset(q) {
    if (typeof opts.setQualityPreset === 'function') opts.setQualityPreset(q);
    else if (typeof opts.setQuality === 'function') opts.setQuality(q);
    SaveManager.setSettings({ quality: q });
  }

  function applyReducedMotion(v) {
    const flag = !!v;
    if (typeof opts.setReducedMotion === 'function') opts.setReducedMotion(flag);
    if (opts.camera && typeof opts.camera.setReducedMotion === 'function') opts.camera.setReducedMotion(flag);
    try { window.__three?.renderer?.fxDebug?.setReducedMotion?.(flag); } catch (_) { /* ignore */ }
    SaveManager.setSettings({ reducedMotion: flag });
  }

  function applyColorblind(v) {
    const flag = !!v;
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('bs-colorblind', flag);
    }
    if (typeof opts.setColorblind === 'function') opts.setColorblind(flag);
    SaveManager.setSettings({ colorblind: flag });
  }

  function applyMinimapScale(scale) {
    const clamped = clampMinimapScale(scale);
    if (root) {
      root.style.setProperty('--mm-scale', clamped.toFixed(2));
    }
    if (typeof opts.setMinimapScale === 'function') opts.setMinimapScale(clamped);
    return clamped;
  }
  applyMinimapScale(SaveManager.getSettings?.().minimapScale);

  function pushInputSettings(settings) {
    try { input?.applySettings?.(settings); } catch (_) { /* ignore */ }
  }

  // ---------- sandbox toolbar & Practice Tool 3.0 Combat Telemetry ----------
  let sbx = null, sbxTitle = null, dpsEl = null;
  const sbxBtns = {};
  const RESIST_STEPS = [0, 50, 100, 150, 200];
  let sbxCollapsed = false;
  let dpsOpen = false;
  let dpsSessionTotal = 0, dpsPeakBurst = 0, dpsHits = 0;
  let dummyArmor = 0, dummyMr = 0;
  let dDps = null, dPeak = null, dLast = null, dTot = null, dRes = null;
  let dMixP = null, dMixM = null, dMixT = null, dLegP = null, dLegM = null, dLegT = null;
  const DPS_FMT = (n) => Math.max(0, Math.round(Number(n) || 0)).toLocaleString('en-US');
  const DPS_COLORS = { physical: '#f59e0b', magic: '#a78bfa', true: '#ffffff' };
  const DPS_TAGS = { physical: 'PHYS', magic: 'MAG', true: 'TRUE' };

  const fireSandbox = (cmd, payload = {}) => {
    if (typeof opts.onSandbox === 'function') opts.onSandbox(cmd, payload);
    else send(cmd, payload);
  };

  function readDummyResist() {
    if (sim && sim.dummyResist != null) {
      if (typeof sim.dummyResist === 'object') {
        const ar = Number(sim.dummyResist.armor);
        const mr = Number(sim.dummyResist.mr);
        if (Number.isFinite(ar)) dummyArmor = Math.max(0, Math.round(ar));
        if (Number.isFinite(mr)) dummyMr = Math.max(0, Math.round(mr));
      } else if (Number.isFinite(Number(sim.dummyResist))) {
        const v = Math.max(0, Math.round(Number(sim.dummyResist)));
        dummyArmor = v;
        dummyMr = v;
      }
    }
    return { armor: dummyArmor, mr: dummyMr };
  }

  function hasLiveSparBot() {
    if (sim && sim.sparBotId) return true;
    const st = source && source.state ? source.state() : null;
    if (st && st.champions && typeof st.champions.forEach === 'function') {
      let found = false;
      st.champions.forEach((c, key) => {
        if (!found && c && (c._sparBot || key === 'spar_bot' || c.id === 'spar_bot')) found = true;
      });
      return found;
    }
    return false;
  }

  function fmtResistBtnLabel(ar, mr) {
    const vars = { val: ar, armor: ar, ar, mr };
    const raw = tr('prac.resist', 'AR/MR: {val}', vars);
    if (raw.includes(String(ar))) return raw;
    return `${raw}: ${ar}`;
  }

  function fmtResistChipLabel(ar, mr) {
    const vars = { ar, mr, armor: ar, val: ar };
    const raw = tr('prac.resistChip', 'AR {ar} / MR {mr}', vars);
    if (raw.includes(String(ar))) return raw;
    return `${raw} ${ar}/${mr}`;
  }

  function paintDpsResist(ar, mr) {
    if (!dRes) return;
    const a = Math.max(0, Math.round(Number(ar) || 0));
    const m = Math.max(0, Math.round(Number(mr) || 0));
    const txt = fmtResistChipLabel(a, m);
    setHtml(dRes, `${hudIconHtml('shield', 11, a > 0 || m > 0 ? '#a78bfa' : '#38bdf8')}<span>${esc(txt)}</span>`);
    dRes.classList.toggle('has-res', a > 0 || m > 0);
  }

  function paintDps(m) {
    if (!m || !dpsEl) return;
    const dmg = Math.max(0, Math.round(Number(m.dmg) || 0));
    const total3s = Math.max(0, Math.round(Number(m.total) || 0));
    const dps = Math.max(0, Math.round(Number(m.dps) || 0));
    if (Number.isFinite(m.armor)) dummyArmor = Math.max(0, Math.round(m.armor));
    if (Number.isFinite(m.mr)) dummyMr = Math.max(0, Math.round(m.mr));
    if (dmg > 0) {
      dpsSessionTotal += dmg;
      dpsHits += 1;
      dpsPeakBurst = Math.max(dpsPeakBurst, total3s);
    } else if (m.hits === 0) {
      dpsSessionTotal = 0;
      dpsHits = 0;
      dpsPeakBurst = 0;
    }
    const peak = Number.isFinite(m.peakBurst) ? m.peakBurst : dpsPeakBurst;
    const sess = Number.isFinite(m.sessionTotal) ? m.sessionTotal : dpsSessionTotal;
    const hits = Number.isFinite(m.hits) ? m.hits : dpsHits;
    const dtKey = DPS_COLORS[m.dmgType] ? m.dmgType : 'physical';
    const hasMix = Number.isFinite(m.physPct) || Number.isFinite(m.magicPct) || Number.isFinite(m.truePct);
    const pPct = hasMix ? Math.max(0, Math.min(100, m.physPct | 0)) : (sess > 0 ? 100 : 0);
    const mPct = hasMix ? Math.max(0, Math.min(100, m.magicPct | 0)) : 0;
    const tPct = hasMix ? Math.max(0, Math.min(100, m.truePct | 0)) : 0;

    setText(dDps, `${DPS_FMT(dps)} /s`);
    setText(dPeak, DPS_FMT(peak));
    if (dLast) {
      dLast.style.color = DPS_COLORS[dtKey];
      setHtml(dLast, `${DPS_FMT(dmg)}<span class="dps-tag">[${DPS_TAGS[dtKey]}]</span>`);
    }
    setText(dTot, `${DPS_FMT(sess)} (${hits} hits)`);
    if (dMixP) dMixP.style.width = `${pPct}%`;
    if (dMixM) dMixM.style.width = `${mPct}%`;
    if (dMixT) dMixT.style.width = `${tPct}%`;
    setText(dLegP, `P ${pPct}%`);
    setText(dLegM, `M ${mPct}%`);
    setText(dLegT, `T ${tPct}%`);
    paintDpsResist(dummyArmor, dummyMr);
  }

  function setDpsOpen(next) {
    dpsOpen = !!next;
    if (dpsEl) dpsEl.hidden = !dpsOpen;
    if (sbxBtns.dps) {
      const lbl = tr('prac.dps', 'DPS');
      setText(sbxBtns.dps, dpsOpen ? `${lbl}: ON` : lbl);
      sbxBtns.dps.classList.toggle('on', dpsOpen);
    }
  }

  function resetDpsTelemetry(notifySim = true) {
    dpsSessionTotal = 0;
    dpsPeakBurst = 0;
    dpsHits = 0;
    paintDps({ dmg: 0, total: 0, dps: 0, peakBurst: 0, sessionTotal: 0, hits: 0, dmgType: 'physical', physPct: 0, magicPct: 0, truePct: 0 });
    if (notifySim) send('resetDps', {});
  }

  function syncSandboxLayout() {
    if (!sbx || !root) return;
    const rectH = typeof sbx.getBoundingClientRect === 'function' ? sbx.getBoundingClientRect().height : 0;
    const h = Math.ceil(rectH || sbx.offsetHeight || 0);
    if (h > 0) root.style.setProperty('--sbx-h', `${h}px`);
  }

  function syncSandboxUi() {
    if (!sbx) return;
    setText(sbxTitle, t('prac.status'));
    setText(sbxBtns.swap, t('prac.swap'));
    setText(sbxBtns.resetCd, tr('prac.resetCd', 'RESET CD'));
    setText(sbxBtns.lv, t('prac.lvUp'));
    setText(sbxBtns.gold, t('prac.gold'));
    setText(sbxBtns.spawnWave, tr('prac.spawnWave', 'SPAWN WAVE'));
    setText(sbxBtns.golden, tr('prac.golden', 'GOLDEN BUG'));
    setText(sbxBtns.herald, tr('prac.herald', 'CI RUNNER'));
    setText(sbxBtns.deadline, tr('prac.deadline', 'DEADLINE'));
    setText(sbxBtns.dummy, t('prac.dummy'));
    setText(sbxBtns.clear, t('prac.clearDummy'));
    if (sbxBtns.dps) {
      const lbl = tr('prac.dps', 'DPS');
      setText(sbxBtns.dps, dpsOpen ? `${lbl}: ON` : lbl);
      sbxBtns.dps.classList.toggle('on', dpsOpen);
    }
    if (sbxBtns.resist) {
      const { armor, mr } = readDummyResist();
      setText(sbxBtns.resist, fmtResistBtnLabel(armor, mr));
      sbxBtns.resist.classList.toggle('on', armor > 0 || mr > 0);
      paintDpsResist(armor, mr);
    }
    if (sbxBtns.spar) {
      const sparOn = hasLiveSparBot();
      setText(sbxBtns.spar, sparOn ? tr('prac.sparOff', 'CLEAR SPAR') : tr('prac.sparOn', '+SPAR BOT'));
      sbxBtns.spar.classList.toggle('on', sparOn);
    }
    if (sim) {
      setText(sbxBtns.cd, `${t('prac.noCd')}: ${sim.noCd ? 'ON' : 'OFF'}`);
      setText(sbxBtns.mana, `${t('prac.noMana')}: ${sim.noMana ? 'ON' : 'OFF'}`);
      setText(sbxBtns.god, `${t('prac.noDmg')}: ${sim.godMode ? 'ON' : 'OFF'}`);
      if (sbxBtns.towers) {
        const inv = !!sim.towersInvuln;
        setText(sbxBtns.towers, inv ? tr('prac.towersInvuln', 'TOWERS: INVULN') : tr('prac.towersLive', 'TOWERS: LIVE'));
        sbxBtns.towers.classList.toggle('on', inv);
      }
    }
    syncSandboxLayout();
  }
  if (sandbox) {
    root.classList.add('bsx-sandbox');
    sbx = el(root, 'div', 'bsx-sbx bsh-pop');
    const sbxHd = el(sbx, 'div', 'bsx-sbx-hd');
    sbxTitle = el(sbxHd, 'div', 'bsx-sbx-t', t('prac.status'));
    const togBtn = el(sbxHd, 'button', 'bsh-btn bsx-sbx-tog', 'HIDE');
    togBtn.type = 'button';
    togBtn.onclick = () => {
      sbxCollapsed = !sbxCollapsed;
      sbx.classList.toggle('is-collapsed', sbxCollapsed);
      setText(togBtn, sbxCollapsed ? 'TOOLS' : 'HIDE');
      syncSandboxLayout();
    };
    const row1 = el(sbx, 'div', 'bsx-sbx-row');
    const row2 = el(sbx, 'div', 'bsx-sbx-row bsx-sbx-row2');
    row2.dataset.prac2 = '1';
    const mk = (parentRow, k, label, color, fn, prac2 = false) => {
      const b = el(parentRow, 'button', 'bsh-btn bsx-sb', label);
      b.type = 'button';
      if (prac2) b.dataset.prac2 = '1';
      b.style.setProperty('--c', color);
      b.onclick = () => { fn(); };
      sbxBtns[k] = b;
      return b;
    };
    // Row 1: Champion controls
    mk(row1, 'swap', t('prac.swap'), '#ffb347', () => { AudioManager.uiClick?.(); openSwap(); });
    mk(row1, 'cd', `${t('prac.noCd')}: ON`, '#39c2ff', () => { send('setNoCd', { enabled: !sim.noCd }); });
    mk(row1, 'resetCd', tr('prac.resetCd', 'RESET CD'), '#38e8ff', () => {
      send('resetCd', {});
      try { if (source.debug) source.debug('ready'); } catch (_) { /* sandbox only */ }
    }, true);
    mk(row1, 'mana', `${t('prac.noMana')}: ON`, '#7ec8ff', () => { send('setNoMana', { enabled: !sim.noMana }); });
    mk(row1, 'god', `${t('prac.noDmg')}: ON`, '#7ed957', () => { send('setGodMode', { enabled: !sim.godMode }); });
    mk(row1, 'lv', t('prac.lvUp'), '#ffd23f', () => {
      const m = meRef;
      if (m && source.debug) {
        source.debug('level', (m.level || 1) + 1);
        try { if (sim && sim._checkAugmentOffer) sim._checkAugmentOffer(m); } catch (_) { /* sandbox only */ }
      }
    });
    mk(row1, 'gold', t('prac.gold'), '#ffd23f', () => { if (source.debug) source.debug('gold', 5000); });
    mk(row1, 'dps', tr('prac.dps', 'DPS'), '#5fe07a', () => setDpsOpen(!dpsOpen), true);

    // Row 2: World & Objectives controls
    mk(row2, 'towers', tr('prac.towersLive', 'TOWERS: LIVE'), '#f5b841', () => {
      const next = !(sim && sim.towersInvuln);
      send('setTowerInvuln', { enabled: next });
      if (sim) sim.towersInvuln = next;
      syncSandboxUi();
    }, true);
    mk(row2, 'spawnWave', tr('prac.spawnWave', 'SPAWN WAVE'), '#39c2ff', () => send('spawnWave', {}), true);
    mk(row2, 'wave', '+30s', '#b084ff', () => { for (let i = 0; i < 300; i++) sim.update(100); });
    mk(row2, 'golden', tr('prac.golden', 'GOLDEN BUG'), '#ffd23f', () => send('spawnEpic', { kind: 'golden' }), true);
    mk(row2, 'herald', tr('prac.herald', 'CI RUNNER'), '#ff9800', () => send('spawnEpic', { kind: 'herald' }), true);
    mk(row2, 'deadline', tr('prac.deadline', 'DEADLINE'), '#ff5e5e', () => send('spawnEpic', { kind: 'deadline' }), true);
    mk(row2, 'dummy', t('prac.dummy'), '#ff8a8a', () => send('spawnDummy', {}));
    const resistBtn = mk(row2, 'resist', fmtResistBtnLabel(0, 0), '#a78bfa', () => {
      const { armor } = readDummyResist();
      const idx = RESIST_STEPS.findIndex((v) => v > armor);
      const next = idx >= 0 ? RESIST_STEPS[idx] : RESIST_STEPS[0];
      dummyArmor = next;
      dummyMr = next;
      fireSandbox('setDummyResist', { armor: next, mr: next });
      syncSandboxUi();
    }, true);
    resistBtn.dataset.prac3 = '1';
    resistBtn.dataset.act = 'dummy-resist';
    const sparBtn = mk(row2, 'spar', tr('prac.sparOn', '+SPAR BOT'), '#ff7b7b', () => {
      if (hasLiveSparBot()) fireSandbox('clearSparBot', {});
      else fireSandbox('spawnSparBot', {});
      syncSandboxUi();
    }, true);
    sparBtn.dataset.prac3 = '1';
    sparBtn.dataset.act = 'spar-bot';
    mk(row2, 'clear', t('prac.clearDummy'), '#ff5e5e', () => { send('clearDummies', {}); resetDpsTelemetry(false); });

    // Live Combat Telemetry / DPS Meter widget (#bs-dps-meter)
    const isCompactVp = (typeof window !== 'undefined' && (window.innerWidth <= 900 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)));
    const isPracticeGround = !!(opts.practiceGround || (source.world && source.world.id === 'practice'));
    dpsOpen = !isCompactVp && isPracticeGround;
    dpsEl = el(root, 'aside', 'bsh-pop');
    dpsEl.id = 'bs-dps-meter';
    dpsEl.setAttribute('aria-label', 'Combat Telemetry');
    dpsEl.hidden = !dpsOpen;
    dpsEl.innerHTML =
      `<div class="dps-hd"><span>COMBAT TELEMETRY</span><span class="dps-hacts">`
      + `<button type="button" class="dps-hbtn" data-d="rst">${esc(tr('prac.resetDps', 'RESET'))}</button>`
      + `<button type="button" class="dps-hbtn" data-d="cls" title="Collapse">x</button>`
      + `</span></div>`
      + `<div class="dps-res" data-d="res"></div>`
      + `<div class="dps-kpi">`
      + `<div class="dps-card"><span class="dps-lbl">DPS</span><span class="dps-big" data-d="dps">0 /s</span></div>`
      + `<div class="dps-card"><span class="dps-lbl">3S PEAK</span><span class="dps-big peak" data-d="peak">0</span></div>`
      + `</div>`
      + `<div class="dps-sub">`
      + `<div><span class="dps-lbl">LAST HIT</span><span class="dps-v" data-d="last">0<span class="dps-tag">[PHYS]</span></span></div>`
      + `<div><span class="dps-lbl">TOTAL DMG</span><span class="dps-v" data-d="tot">0 (0 hits)</span></div>`
      + `</div>`
      + `<div class="dps-mix"><i class="m-phys" style="width:0%"></i><i class="m-mag" style="width:0%"></i><i class="m-true" style="width:0%"></i></div>`
      + `<div class="dps-leg"><span data-d="lp">P 0%</span><span data-d="lm">M 0%</span><span data-d="lt">T 0%</span></div>`;
    dRes = dpsEl.querySelector('[data-d="res"]');
    dDps = dpsEl.querySelector('[data-d="dps"]');
    dPeak = dpsEl.querySelector('[data-d="peak"]');
    dLast = dpsEl.querySelector('[data-d="last"]');
    dTot = dpsEl.querySelector('[data-d="tot"]');
    dMixP = dpsEl.querySelector('.m-phys');
    dMixM = dpsEl.querySelector('.m-mag');
    dMixT = dpsEl.querySelector('.m-true');
    dLegP = dpsEl.querySelector('[data-d="lp"]');
    dLegM = dpsEl.querySelector('[data-d="lm"]');
    dLegT = dpsEl.querySelector('[data-d="lt"]');
    const dBtnRst = dpsEl.querySelector('[data-d="rst"]');
    const dBtnCls = dpsEl.querySelector('[data-d="cls"]');
    if (dBtnRst) on(dBtnRst, 'click', (e) => { e.stopPropagation(); resetDpsTelemetry(true); });
    if (dBtnCls) on(dBtnCls, 'click', (e) => { e.stopPropagation(); setDpsOpen(false); });
    if (source && typeof source.on === 'function') {
      const offDps = source.on('dummyDps', (m) => {
        if (disposed || !m) return;
        if (!dpsOpen && (m.dmg > 0 || m.hits > 0)) setDpsOpen(true);
        paintDps(m);
      });
      if (typeof offDps === 'function') cleanup.push(offDps);
    }
    syncSandboxUi();
    if (typeof window !== 'undefined') {
      on(window, 'resize', syncSandboxLayout);
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(syncSandboxLayout);
    }
    if (typeof ResizeObserver === 'function') {
      const sbxObs = new ResizeObserver(syncSandboxLayout);
      sbxObs.observe(sbx);
      cleanup.push(() => sbxObs.disconnect());
    }
    cleanup.push(() => root.style.removeProperty('--sbx-h'));
  }

  // ---------- Tabbed Cyber-IDE Pause & Settings Modal ----------
  const pauseEl = el(root, 'div', 'bsx-pause bsh-pop'); pauseEl.hidden = true;
  let activeTab = 'audio';
  let slotMatrixOpen = false;
  let capturingAction = null;
  let kbNotice = '';
  let kbNoticeErr = false;
  let swappedPair = [];
  let pendingRenderer2d = false;
  let lastVolPreviewAt = 0;
  let suppressSettingsRender = false;

  pauseEl.innerHTML = `<div class="bsx-pause-box bsx-modal-v2" role="dialog" aria-label="Match Settings">`
    + `<div class="bsx-m-head">`
    + `<div class="bsx-m-title">${hudIconHtml('pause', 16, '#f0d58a')}<span data-el="m-title">SETTINGS</span></div>`
    + `<div class="bsx-m-quick">`
    + `<button type="button" class="bsh-btn" data-pa="shop">${hudIconHtml('shop', 12)}<span>SHOP (P)</span></button>`
    + `<button type="button" class="bsh-btn" data-pa="info">${hudIconHtml('stackTrace', 12)}<span>INFO (C)</span></button>`
    + `<button type="button" class="bsh-btn" data-pa="score">${hudIconHtml('chart', 12)}<span>TAB</span></button>`
    + `<button type="button" class="bsh-btn" data-pa="recall">${hudIconHtml('recall', 12)}<span>BASE (B)</span></button>`
    + `</div></div>`
    + `<div class="bsx-m-tabs" role="tablist">`
    + PAUSE_TABS.map((tb) => `<button type="button" class="bsx-m-tab" role="tab" data-tab="${tb.id}">${hudIconHtml(tb.icon, 14)}<span>${tb.label}</span></button>`).join('')
    + `</div>`
    + `<div class="bsx-m-body bsx-pb" data-el="m-body"></div>`
    + `<div class="bsx-m-foot">`
    + `<button type="button" class="bsh-btn yes" data-pa="resume">${hudIconHtml('play', 14)}<span data-el="f-resume">Resume Match</span></button>`
    + `<button type="button" class="bsh-btn warn" data-pa="surrender">${hudIconHtml('flag', 14)}<span>Surrender Vote</span></button>`
    + `<button type="button" class="bsh-btn no" data-pa="leave">${hudIconHtml('door', 14)}<span data-el="f-leave">Leave Match</span></button>`
    + `</div>`
    + `</div>`;

  const mTitleEl = pauseEl.querySelector('[data-el="m-title"]');
  const mBodyEl = pauseEl.querySelector('[data-el="m-body"]');
  const mTabBtns = Array.from(pauseEl.querySelectorAll('[data-tab]'));
  const fResumeEl = pauseEl.querySelector('[data-el="f-resume"]');
  const fLeaveEl = pauseEl.querySelector('[data-el="f-leave"]');
  const surrenderBtn = pauseEl.querySelector('[data-pa="surrender"]');
  const qShopBtn = pauseEl.querySelector('[data-pa="shop"]');
  const qInfoBtn = pauseEl.querySelector('[data-pa="info"]');
  const qRecallBtn = pauseEl.querySelector('[data-pa="recall"]');

  on(mBodyEl, 'wheel', (e) => e.stopPropagation(), { passive: true });

  function renderAudioTab(s) {
    const muted = AudioManager.isMuted();
    const sliders = AUDIO_BUSES.map(({ bus, key, label }) => {
      const val = Number.isFinite(s[key]) ? s[key] : (AudioManager.getBusVolume?.(bus) ?? 1);
      const pct = Math.round(Math.max(0, Math.min(1, val)) * 100);
      return `<div class="bsx-srow">`
        + `<div class="bsx-srow-lbl"><b>${label}</b><small>Live WebAudio bus level</small></div>`
        + `<div class="bsx-range-wrap">`
        + `<input type="range" class="bsx-range" min="0" max="100" step="1" value="${pct}" data-bus="${bus}" data-skey="${key}">`
        + `<span class="bsx-range-val" data-val-for="${bus}">${pct}%</span>`
        + `</div></div>`;
    }).join('');
    return `<div class="bsx-sec-h"><span>AUDIO MIXER</span></div>`
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>Mute All Audio</b><small>Instantly silence master output</small></div>`
      + `<button type="button" class="bsh-btn bsx-tog ${muted ? 'is-off' : 'is-on'}" data-act="toggle-mute">`
      + `${hudIconHtml(muted ? 'mute' : 'unmute', 14)}<span>${muted ? 'MUTED' : 'ACTIVE'}</span>`
      + `</button></div>`
      + sliders;
  }

  function renderCameraTab(s) {
    const locked = getCamLocked();
    const edgePct = Math.round(Math.max(0.4, Math.min(2.0, Number(s.camEdgeSpeed) || 1.0)) * 100);
    const shakeOn = s.shake !== false;
    return `<div class="bsx-sec-h"><span>CAMERA CONTROL</span></div>`
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>Camera Lock</b><small>Follow champion automatically (toggle with Y)</small></div>`
      + `<button type="button" class="bsh-btn bsx-tog ${locked ? 'is-on' : 'is-off'}" data-act="toggle-camlock">`
      + `${hudIconHtml(locked ? 'lock' : 'unlock', 14)}<span>${locked ? 'LOCKED' : 'UNLOCKED'}</span>`
      + `</button></div>`
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>Edge-Pan Speed</b><small>Screen-border free camera scroll multiplier</small></div>`
      + `<div class="bsx-range-wrap">`
      + `<input type="range" class="bsx-range" min="40" max="200" step="10" value="${edgePct}" data-act="cam-edge">`
      + `<span class="bsx-range-val" data-val-for="cam-edge">${edgePct}%</span>`
      + `</div></div>`
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>Screen Shake</b><small>Camera impact trauma on heavy hits & objectives</small></div>`
      + `<button type="button" class="bsh-btn bsx-tog ${shakeOn ? 'is-on' : 'is-off'}" data-act="toggle-shake">`
      + `<span>${shakeOn ? 'ON' : 'OFF'}</span>`
      + `</button></div>`;
  }

  function renderControlsTab(s) {
    const curMode = s.castMode || 'quick';
    const overrides = s.slotCastModes && typeof s.slotCastModes === 'object' ? s.slotCastModes : {};
    const overrideCount = Object.keys(overrides).length;
    const amCursor = s.attackMoveCursor !== false;
    const tcMode = s.targetChampsMode === 'toggle' ? 'toggle' : 'hold';

    const modeSeg = CAST_MODES.map((m) => (
      `<button type="button" class="bsh-btn${curMode === m.id ? ' on' : ''}" data-act="cast-mode" data-v="${m.id}">${m.label}</button>`
    )).join('');

    let matrixHtml = '';
    if (slotMatrixOpen) {
      matrixHtml = `<div class="bsx-slot-mat">` + CAST_SLOTS.map((slot) => {
        const ov = overrides[slot] || '';
        const optsHtml = [
          { id: '', label: 'Global' },
          { id: 'quick', label: 'Quick' },
          { id: 'quick_indicator', label: 'Indicator' },
          { id: 'normal', label: 'Normal' },
        ].map((o) => `<button type="button" class="bsh-btn${ov === o.id ? ' on' : ''}" data-act="slot-cast" data-slot="${slot}" data-v="${o.id}">${o.label}</button>`).join('');
        return `<div class="bsx-slot-row"><span class="bsx-slot-k">${slot.toUpperCase()}</span><div class="bsx-seg">${optsHtml}</div></div>`;
      }).join('') + `</div>`;
    }

    return `<div class="bsx-sec-h"><span>ABILITY CASTING</span></div>`
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>Global Cast Mode</b><small>Controls how Q / W / E / R / D / F fire</small></div>`
      + `<div class="bsx-seg">${modeSeg}</div></div>`
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>Per-Slot Overrides</b><small>${overrideCount ? `${overrideCount} slot override(s) active` : 'All slots inherit Global mode'}</small></div>`
      + `<button type="button" class="bsh-btn" data-act="toggle-slot-matrix">${slotMatrixOpen ? 'HIDE MATRIX' : 'CONFIGURE SLOTS'}</button></div>`
      + matrixHtml
      + `<div class="bsx-sec-h"><span>TARGETING &amp; ATTACK-MOVE</span></div>`
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>Attack-Move on Cursor</b><small>Prioritize enemy closest to cursor instead of champion</small></div>`
      + `<label class="bsx-chk"><input type="checkbox" data-act="am-cursor"${amCursor ? ' checked' : ''}><span>${amCursor ? 'ENABLED' : 'DISABLED'}</span></label></div>`
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>Target Champions Only</b><small>Ignore minions and structures while active</small></div>`
      + `<div class="bsx-seg">`
      + `<button type="button" class="bsh-btn${tcMode === 'hold' ? ' on' : ''}" data-act="tc-mode" data-v="hold">Hold</button>`
      + `<button type="button" class="bsh-btn${tcMode === 'toggle' ? ' on' : ''}" data-act="tc-mode" data-v="toggle">Toggle</button>`
      + `</div></div>`;
  }

  function renderKeybindsTab() {
    const kb = SaveManager.getKeybinds();
    const noteHtml = capturingAction
      ? `<div class="bsx-kb-note">Press any key to bind <b>${esc(KEYBIND_LABELS[capturingAction] || capturingAction)}</b> (Escape cancels).</div>`
      : (kbNotice ? `<div class="bsx-kb-note${kbNoticeErr ? ' err' : ''}">${esc(kbNotice)}</div>` : '');
    const rows = KEYBIND_META.map(({ action, label }) => {
      const code = kb[action] || DEFAULT_KEYBINDS[action] || '';
      const isCap = capturingAction === action;
      const isSwapped = swappedPair.includes(action);
      return `<div class="bsx-kb-row${isSwapped ? ' swapped' : ''}">`
        + `<span class="bsx-kb-name">${esc(label)}</span>`
        + `<button type="button" class="bsh-btn bsx-kb-btn${isCap ? ' cap' : ''}" data-act="rebind" data-action="${action}">`
        + `${isCap ? 'PRESS KEY...' : esc(fmtKeyCode(code))}`
        + `</button></div>`;
    }).join('');
    return `<div class="bsx-sec-h"><span>HOTKEY BINDINGS (${KEYBIND_META.length})</span>`
      + `<button type="button" class="bsh-btn" data-act="reset-keybinds">${hudIconHtml('swap', 12)}<span>Reset Defaults</span></button></div>`
      + noteHtml
      + `<div class="bsx-kb-grid">${rows}</div>`;
  }

  function renderGraphicsTab(s) {
    const curRenderer = getRendererPref();
    const curQuality = (opts.getQuality && opts.getQuality()) || s.quality || 'high';
    const redMotion = !!s.reducedMotion;
    const flashesOn = s.flashes !== false;
    const colorblindOn = !!s.colorblind;
    const mmScale = clampMinimapScale(s.minimapScale);
    const mmScalePct = Math.round(mmScale * 100);
    const langCode = getLang() === 'vi' ? 'VI' : 'EN';
    const renOpts = [
      { id: 'auto', label: tr('set.renderer.auto', 'AUTO (3D)') },
      { id: '3d', label: tr('set.renderer.3d', '3D') },
      { id: '2d', label: tr('set.renderer.2d', '2D') },
    ];
    const renBtns = renOpts.map((r) => (
      `<button type="button" class="bsh-btn${curRenderer === r.id ? ' on' : ''}" data-act="renderer" data-v="${r.id}">${esc(r.label)}</button>`
    )).join('');
    const confirmHtml = pendingRenderer2d
      ? `<div class="bsx-ren-confirm">`
        + `<span>${esc(tr('set.renderer.confirmReload', 'Switch to {mode}? Current match will reload.', { mode: '2D' }))}</span>`
        + `<div class="bsx-ren-acts">`
        + `<button type="button" class="bsh-btn warn" data-act="renderer-confirm">${esc(tr('set.renderer.confirmBtn', 'RELOAD NOW'))}</button>`
        + `<button type="button" class="bsh-btn" data-act="renderer-cancel">Cancel</button>`
        + `</div></div>`
      : '';
    const qBtns = [
      { id: 'low', label: 'Low' },
      { id: 'med', label: 'Medium' },
      { id: 'high', label: 'High' },
    ].map((q) => `<button type="button" class="bsh-btn${curQuality === q.id ? ' on' : ''}" data-act="quality" data-v="${q.id}">${q.label}</button>`).join('');

    return `<div class="bsx-sec-h"><span>RENDERING &amp; ACCESSIBILITY</span></div>`
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>${esc(tr('set.renderer', 'Renderer'))}</b><small>${esc(tr('set.rendererSub', 'Auto uses 3D on WebGL2 devices; 2D for older GPUs'))}</small></div>`
      + `<div class="bsx-seg">${renBtns}</div></div>`
      + confirmHtml
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>Quality Preset</b><small>Controls shadows, bloom, MSAA, and VFX pool limits</small></div>`
      + `<div class="bsx-seg">${qBtns}</div></div>`
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>${esc(tr('set.colorblind', 'Colorblind Mode'))}</b><small>${esc(tr('set.colorblindSub', 'High-contrast sky-blue, gold, and vermilion HP bars & team accents'))}</small></div>`
      + `<button type="button" class="bsh-btn bsx-tog ${colorblindOn ? 'is-on' : 'is-off'}" data-act="toggle-colorblind">`
      + `<span>${colorblindOn ? 'ON' : 'OFF'}</span>`
      + `</button></div>`
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>${esc(tr('set.minimapScale', 'Minimap Scale'))}</b><small>${esc(tr('set.minimapScaleSub', 'Adjust tactical minimap size (85% - 150%)'))}</small></div>`
      + `<div class="bsx-range-wrap">`
      + `<input type="range" class="bsx-range" min="${MINIMAP_SCALE_MIN}" max="${MINIMAP_SCALE_MAX}" step="0.05" value="${mmScale.toFixed(2)}" data-act="minimap-scale">`
      + `<span class="bsx-range-val" data-val-for="minimap-scale">${mmScalePct}%</span>`
      + `</div></div>`
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>Reduced Motion</b><small>Disables impact shake, FOV punch, and chart slides</small></div>`
      + `<button type="button" class="bsh-btn bsx-tog ${redMotion ? 'is-on' : 'is-off'}" data-act="toggle-reduced-motion">`
      + `<span>${redMotion ? 'ON' : 'OFF'}</span>`
      + `</button></div>`
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>Screen Flashes</b><small>Full-screen highlight flashes on kills and level ups</small></div>`
      + `<button type="button" class="bsh-btn bsx-tog ${flashesOn ? 'is-on' : 'is-off'}" data-act="toggle-flashes">`
      + `<span>${flashesOn ? 'ON' : 'OFF'}</span>`
      + `</button></div>`
      + `<div class="bsx-srow">`
      + `<div class="bsx-srow-lbl"><b>Interface Language</b><small>Switch localized HUD strings (EN / VI)</small></div>`
      + `<button type="button" class="bsh-btn" data-act="toggle-lang">${langCode}</button></div>`;
  }

  function renderPauseModal() {
    const s = SaveManager.getSettings();
    const spec = isSpectator();
    setText(mTitleEl, t('menu.title') || 'SETTINGS');
    setText(fResumeEl, t('menu.resume') || 'Resume Match');
    setText(fLeaveEl, t('menu.leave') || 'Leave Match');
    if (surrenderBtn) surrenderBtn.hidden = spec;
    if (qShopBtn) qShopBtn.hidden = spec;
    if (qInfoBtn) qInfoBtn.hidden = spec;
    if (qRecallBtn) qRecallBtn.hidden = spec;
    for (const b of mTabBtns) {
      const onTab = b.dataset.tab === activeTab;
      b.classList.toggle('on', onTab);
      b.setAttribute('aria-selected', onTab ? 'true' : 'false');
    }
    let html = '';
    if (activeTab === 'audio') html = renderAudioTab(s);
    else if (activeTab === 'camera') html = renderCameraTab(s);
    else if (activeTab === 'controls') html = renderControlsTab(s);
    else if (activeTab === 'keybinds') html = renderKeybindsTab();
    else html = renderGraphicsTab(s);
    mBodyEl.innerHTML = html;
  }

  // Capture-phase keydown listener for interactive Keybind remapping
  on(window, 'keydown', (e) => {
    if (disposed || pauseEl.hidden || !capturingAction) return;
    e.preventDefault();
    e.stopPropagation();
    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
    const code = e.code;
    const action = capturingAction;
    capturingAction = null;
    swappedPair = [];
    if (isForbiddenKey(code)) {
      kbNotice = code === 'Escape'
        ? 'Escape is reserved and cannot be bound. Capture cancelled.'
        : `Reserved key "${fmtKeyCode(code)}" cannot be bound.`;
      kbNoticeErr = true;
      renderPauseModal();
      return;
    }
    const kb = SaveManager.getKeybinds();
    const prevCode = kb[action];
    if (prevCode === code) {
      kbNotice = `${KEYBIND_LABELS[action] || action} already uses ${fmtKeyCode(code)}.`;
      kbNoticeErr = false;
      renderPauseModal();
      return;
    }
    const conflict = Object.keys(DEFAULT_KEYBINDS).find((k) => k !== action && kb[k] === code);
    if (conflict) {
      kb[conflict] = prevCode;
      kb[action] = code;
      swappedPair = [action, conflict];
      kbNotice = `Swapped ${KEYBIND_LABELS[action] || action} (${fmtKeyCode(code)}) with ${KEYBIND_LABELS[conflict] || conflict} (${fmtKeyCode(prevCode)}).`;
      kbNoticeErr = false;
    } else {
      kb[action] = code;
      kbNotice = `Bound ${KEYBIND_LABELS[action] || action} to ${fmtKeyCode(code)}.`;
      kbNoticeErr = false;
    }
    const updated = SaveManager.setSettings({ keybinds: kb });
    pushInputSettings(updated);
    AudioManager.uiClick?.();
    renderPauseModal();
  }, true);

  on(mBodyEl, 'input', (e) => {
    const tgt = e.target;
    if (!tgt || tgt.tagName !== 'INPUT') return;
    if (tgt.dataset.bus && tgt.dataset.skey) {
      const bus = tgt.dataset.bus;
      const pct = Math.max(0, Math.min(100, Number(tgt.value) || 0));
      const v = Math.round(pct) / 100;
      const valEl = mBodyEl.querySelector(`[data-val-for="${bus}"]`);
      if (valEl) valEl.textContent = `${pct}%`;
      AudioManager.setBusVolume?.(bus, v);
      suppressSettingsRender = true;
      try { SaveManager.setSettings({ [tgt.dataset.skey]: v }); } finally { suppressSettingsRender = false; }
      const nowT = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (v > 0 && !AudioManager.isMuted?.() && nowT - lastVolPreviewAt >= VOL_PREVIEW_THROTTLE_MS) {
        lastVolPreviewAt = nowT;
        AudioManager.volumePreview?.(bus);
      }
      return;
    }
    if (tgt.dataset.act === 'cam-edge') {
      const pct = Math.max(40, Math.min(200, Number(tgt.value) || 100));
      const mul = Math.round(pct) / 100;
      const valEl = mBodyEl.querySelector('[data-val-for="cam-edge"]');
      if (valEl) valEl.textContent = `${pct}%`;
      opts.camera?.setEdgeSpeedMul?.(mul);
      suppressSettingsRender = true;
      try { SaveManager.setSettings({ camEdgeSpeed: mul }); } finally { suppressSettingsRender = false; }
      return;
    }
    if (tgt.dataset.act === 'minimap-scale') {
      const clamped = applyMinimapScale(tgt.value);
      const valEl = mBodyEl.querySelector('[data-val-for="minimap-scale"]');
      if (valEl) valEl.textContent = `${Math.round(clamped * 100)}%`;
      suppressSettingsRender = true;
      try { SaveManager.setSettings({ minimapScale: clamped }); } finally { suppressSettingsRender = false; }
    }
  });

  on(mBodyEl, 'change', (e) => {
    const tgt = e.target;
    if (!tgt || tgt.dataset.act !== 'am-cursor') return;
    const updated = SaveManager.setSettings({ attackMoveCursor: !!tgt.checked });
    pushInputSettings(updated);
    AudioManager.uiClick?.();
    renderPauseModal();
  });

  on(pauseEl, 'click', (e) => {
    if (e.target === pauseEl) { togglePause(false); return; }
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) {
      const next = tabBtn.dataset.tab;
      if (next && next !== activeTab) {
        activeTab = next;
        capturingAction = null;
        pendingRenderer2d = false;
        AudioManager.uiClick?.();
        renderPauseModal();
      }
      return;
    }
    const actBtn = e.target.closest('[data-act]');
    if (actBtn) {
      const act = actBtn.dataset.act;
      if (act === 'toggle-mute') {
        const m = AudioManager.toggleMute();
        SaveManager.setMuted(m);
        if (!m) AudioManager.uiClick?.();
        toast(m ? 'Sound muted' : 'Sound unmuted', m ? '#ff8a8a' : '#7ed957');
        renderPauseModal();
      } else if (act === 'toggle-camlock') {
        const next = !getCamLocked();
        setCamLocked(next);
        AudioManager.uiClick?.();
        toast(next ? 'Camera locked (Y)' : 'Free camera (Y)', '#9fdcff');
        renderPauseModal();
      } else if (act === 'toggle-shake') {
        const s = SaveManager.getSettings();
        const next = s.shake === false;
        opts.camera?.setShake?.(next);
        SaveManager.setSettings({ shake: next });
        AudioManager.uiClick?.();
        renderPauseModal();
      } else if (act === 'cast-mode') {
        const updated = SaveManager.setSettings({ castMode: actBtn.dataset.v });
        pushInputSettings(updated);
        AudioManager.uiClick?.();
        renderPauseModal();
      } else if (act === 'toggle-slot-matrix') {
        slotMatrixOpen = !slotMatrixOpen;
        AudioManager.uiClick?.();
        renderPauseModal();
      } else if (act === 'slot-cast') {
        const slot = actBtn.dataset.slot;
        const mode = actBtn.dataset.v;
        const nextOv = { ...(SaveManager.getSettings().slotCastModes || {}) };
        if (!mode) delete nextOv[slot];
        else nextOv[slot] = mode;
        const updated = SaveManager.setSettings({ slotCastModes: nextOv });
        pushInputSettings(updated);
        AudioManager.uiClick?.();
        renderPauseModal();
      } else if (act === 'tc-mode') {
        const updated = SaveManager.setSettings({ targetChampsMode: actBtn.dataset.v });
        pushInputSettings(updated);
        AudioManager.uiClick?.();
        renderPauseModal();
      } else if (act === 'rebind') {
        const targetAct = actBtn.dataset.action;
        capturingAction = capturingAction === targetAct ? null : targetAct;
        kbNotice = '';
        kbNoticeErr = false;
        swappedPair = [];
        AudioManager.uiClick?.();
        renderPauseModal();
      } else if (act === 'reset-keybinds') {
        capturingAction = null;
        swappedPair = [];
        SaveManager.resetKeybinds();
        pushInputSettings(SaveManager.getSettings());
        kbNotice = 'All keybinds restored to defaults.';
        kbNoticeErr = false;
        AudioManager.uiClick?.();
        renderPauseModal();
      } else if (act === 'renderer') {
        const v = actBtn.dataset.v;
        AudioManager.uiClick?.();
        if (v === '2d') {
          pendingRenderer2d = true;
          renderPauseModal();
        } else {
          pendingRenderer2d = false;
          const saved = setRendererPref(v === '3d' ? '3d' : 'auto');
          const modeLabel = saved === 'auto'
            ? tr('set.renderer.auto', 'AUTO (3D)')
            : tr('set.renderer.3d', '3D');
          toast(tr('set.renderer.savedToast', 'Renderer preference saved: {mode}', { mode: modeLabel }), '#0ac8b9');
          renderPauseModal();
        }
      } else if (act === 'renderer-cancel') {
        pendingRenderer2d = false;
        AudioManager.uiClick?.();
        renderPauseModal();
      } else if (act === 'renderer-confirm') {
        pendingRenderer2d = false;
        setRendererPref('2d');
        AudioManager.uiClick?.();
        toast(tr('set.renderer.reloadToast', 'Switching to {mode} renderer... reloading', { mode: '2D' }), '#0ac8b9');
        const nextUrl = buildRendererSwitchUrl('2d');
        setTimeout(() => { location.href = nextUrl; }, 500);
      } else if (act === 'quality') {
        const q = actBtn.dataset.v;
        applyQualityPreset(q);
        AudioManager.uiClick?.();
        toast(`FX Quality: ${String(q || '').toUpperCase()}`, '#ffd23f');
        renderPauseModal();
      } else if (act === 'toggle-colorblind') {
        const next = !SaveManager.getSettings().colorblind;
        applyColorblind(next);
        AudioManager.uiClick?.();
        toast(next ? 'Colorblind Mode: ON' : 'Colorblind Mode: OFF', '#38bdf8');
        renderPauseModal();
      } else if (act === 'toggle-reduced-motion') {
        const next = !SaveManager.getSettings().reducedMotion;
        applyReducedMotion(next);
        AudioManager.uiClick?.();
        renderPauseModal();
      } else if (act === 'toggle-flashes') {
        const next = SaveManager.getSettings().flashes === false;
        SaveManager.setSettings({ flashes: next });
        AudioManager.uiClick?.();
        renderPauseModal();
      } else if (act === 'toggle-lang') {
        toggleLang();
        AudioManager.uiClick?.();
        renderPauseModal();
      }
      return;
    }

    const pa = e.target.closest('[data-pa]'); if (!pa) return;
    const act = pa.dataset.pa;
    if (act === 'shop') { togglePause(false); AudioManager.uiClick?.(); toggleShop(); }
    else if (act === 'info') { togglePause(false); AudioManager.uiClick?.(); toggleInfo(); }
    else if (act === 'score') { togglePause(false); AudioManager.uiClick?.(); hudApi.setScoreboard?.(true); }
    else if (act === 'recall') { togglePause(false); AudioManager.uiClick?.(); if (input) input.recall(); else send('recall', {}); }
    else if (act === 'resume') togglePause(false);
    else if (act === 'surrender') {
      if (isSpectator()) return;
      togglePause(false);
      AudioManager.uiClick?.();
      if (source.kind === 'offline') {
        toast('No surrender votes in offline practice.', '#ffb347');
        return;
      }
      if (typeof hudApi.startVote === 'function') hudApi.startVote();
      else send('vote', { yes: true });
    } else if (act === 'leave') {
      AudioManager.uiClick?.();
      clearMatch();
      const exitFn = opts.onExit || hudApi.onExit;
      if (typeof exitFn === 'function') exitFn();
      else {
        const curRen = new URLSearchParams(location.search).get('renderer');
        location.href = `${location.pathname}?scene=menu${curRen ? `&renderer=${encodeURIComponent(curRen)}` : ''}`;
      }
    }
  });

  cleanup.push(onLangChange(() => {
    if (!pauseEl.hidden) renderPauseModal();
    syncSandboxUi();
    infoSig = '';
    if (kind) render();
    if (tchampBtn) setText(tchampBtn.querySelector('.bsx-mlbl'), tr('touch.champOnly', 'CHAMP'));
    if (tpingBtn) {
      const lbl = tr('touch.ping', 'PING');
      setText(tpingBtn.querySelector('.bsx-mlbl'), lbl);
      tpingBtn.title = lbl;
    }
    if (tpingCancelEl) setText(tpingCancelEl.querySelector('span'), tr('touch.cancel', 'CANCEL'));
    if (uMasteryBtn) uMasteryBtn.title = `${tr('touch.mastery', 'EMOTE')} (Hold T / Ctrl+6)`;
    if (tobjBtn) tobjStruct = null;
  }));
  cleanup.push(SaveManager.onSettingsChange?.((nextSettings) => {
    if (suppressSettingsRender) return;
    if (nextSettings && nextSettings.minimapScale !== undefined) applyMinimapScale(nextSettings.minimapScale);
    if (!pauseEl.hidden && !capturingAction && activeTab !== 'audio' && activeTab !== 'camera') {
      renderPauseModal();
    }
  }) || (() => {}));

  function pauseOpen() { return !pauseEl.hidden; }
  function togglePause(force) {
    const next = typeof force === 'boolean' ? force : pauseEl.hidden;
    if (next) {
      close();
      capturingAction = null;
      kbNotice = '';
      kbNoticeErr = false;
      swappedPair = [];
      pendingRenderer2d = false;
      renderPauseModal();
      pauseEl.hidden = false;
      AudioManager.pause?.();
    } else if (!pauseEl.hidden) {
      capturingAction = null;
      pendingRenderer2d = false;
      pauseEl.hidden = true;
      AudioManager.resume?.();
    }
  }

  // ---------- panels (info / champ swap) ----------
  const panel = el(root, 'div', 'bsx-panel bsh-pop'); panel.hidden = true;
  const pHead = el(panel, 'div', 'bsx-ph');
  const pTitle = el(pHead, 'div', 'bsx-pt');
  const pClose = el(pHead, 'button', 'bsh-btn', `${hudIconHtml('close', 13)}<span>Close</span>`);
  const pBody = el(panel, 'div', 'bsx-pb');
  let kind = ''; // '' | 'info' | 'swap'  (shop lives in shop.js, reached through hudApi.shop)
  const shopApi = hudApi.shop || null;
  let infoSig = '';
  const close = () => { kind = ''; panel.hidden = true; if (shopApi) shopApi.close(); };
  pClose.onclick = () => { AudioManager.uiClick?.(); close(); };
  const open = (k) => { if (shopApi) shopApi.close(); capturingAction = null; pauseEl.hidden = true; kind = k; panel.hidden = false; infoSig = ''; render(); };
  function toggleShop() { if (!shopApi || isSpectator()) return; if (shopApi.isOpen()) { close(); } else { kind = ''; panel.hidden = true; pauseEl.hidden = true; shopApi.open(); } }
  function toggleInfo() { if (isSpectator()) return; if (kind === 'info') close(); else open('info'); }
  function openSwap() { if (kind === 'swap') close(); else open('swap'); }

  on(pBody, 'click', (e) => {
    const tgt = e.target.closest('[data-act]'); if (!tgt || tgt.disabled || tgt.classList.contains('off')) return;
    if (tgt.dataset.act === 'swap') { AudioManager.uiClick?.(); send('switchChamp', { champ: tgt.dataset.v }); close(); }
  });

  function render() {
    const me = meRef;
    if (kind === 'swap') {
      setHtml(pTitle, `${hudIconHtml('swap', 15, '#f0d58a')}<span>${esc(t('prac.swapTitle'))}</span>`);
      const sig = 'swap' + (me && me.champ) + '|' + getLang(); if (sig === infoSig) return; infoSig = sig;
      pBody.innerHTML = '<div class="bsx-grid">' + CHAMPION_IDS.map((id) => {
        const d = CHAMPIONS[id];
        return `<button class="bsh-btn bsx-ch${me && me.champ === id ? ' on' : ''}" data-act="swap" data-v="${id}">${champCrestSvg(id, 34)}<span>${esc(d.name)}</span><small>${esc(d.role)}</small></button>`;
      }).join('') + '</div>';
    } else if (kind === 'info') {
      const def = me && CHAMPIONS[me.champ];
      setHtml(pTitle, def
        ? `${champCrestSvg(me.champ, 22)}<span>${esc(def.name)} ${esc(def.title || '')}</span>`
        : `<span>${esc(t('hud.info'))}</span>`);
      if (!def) { pBody.textContent = 'No champion.'; return; }
      const sr = srvNowMs || nowMs;
      const kt = parseKitTags(me.buffs || ''), stance = kt && kt.stance;
      const cdSnap = ['Q', 'W', 'E', 'R', 'D', 'F'].map((K) => Math.ceil(Math.max(0, (me['cd' + K] || 0) - sr) / 500)).join(',');
      const sig = ['info', getLang(), me.champ, me.level | 0, me.ad | 0, me.ap | 0, me.armor | 0, Math.round((me.as || 0) * 100), Math.round((me.haste || 0) * 100), Math.round((me.lifesteal || 0) * 100), me.ms | 0, me.maxHp | 0, me.spellD, me.spellF, stance || '', cdSnap].join('|');
      if (sig === infoSig) return; infoSig = sig;

      const ar = Math.max(0, me.armor || 0);
      const arRed = Math.round((ar / (100 + ar)) * 100);
      const hastePct = Math.round((me.haste || 0) * 100);
      const lsPct = Math.round((me.lifesteal || 0) * 100);
      const as = Number(me.as || 0);
      const dps = Math.round((me.ad || 0) * as);
      const statsHtml = `<div class="bsx-info-stats">`
        + `<div class="st-h">LIVE STATS · Lv ${me.level || 1}</div>`
        + `<div><span>${statIconHtml('hp', 13, '#52e07a')} HP</span><b>${Math.round(me.hp || 0)} / ${Math.round(me.maxHp || 0)}</b></div>`
        + `<div><span>${statIconHtml('mp', 13, '#38bdf8')} Mana</span><b>${Math.round(me.mana || 0)} / ${Math.round(me.maxMana || 0)}</b></div>`
        + `<div><span>${statIconHtml('ad', 13, '#f0d58a')} AD</span><b>${me.ad | 0}</b></div>`
        + `<div><span>${statIconHtml('ap', 13, '#a78bfa')} AP</span><b>${me.ap | 0}</b></div>`
        + `<div><span>${statIconHtml('ar', 13, '#fbbf24')} Armor</span><b>${Math.round(ar)} <small>(-${arRed}% dmg)</small></b></div>`
        + `<div><span>${statIconHtml('as', 13, '#fde047')} Atk Spd</span><b>${as.toFixed(2)}/s <small>(${dps} DPS)</small></b></div>`
        + `<div><span>${statIconHtml('cdr', 13, '#0ac8b9')} Haste / CDR</span><b>${hastePct}%</b></div>`
        + `<div><span>${statIconHtml('ls', 13, '#fb7185')} Lifesteal</span><b>${lsPct}%</b></div>`
        + `<div><span>${statIconHtml('crit', 13, '#0ac8b9')} Range</span><b>${me.range | 0}</b></div>`
        + `<div><span>${statIconHtml('ms', 13, '#50e88a')} Move Spd</span><b>${me.ms | 0}</b></div>`
        + `</div>`;

      const skillsHtml = ['q', 'w', 'e', 'r'].map((k) => {
        const s = resolveSkill(def, k, stance); if (!s) return '';
        const left = Math.max(0, (me['cd' + k.toUpperCase()] || 0) - sr);
        const locked = k === 'r' && (me.level || 1) < ULT_UNLOCK_LEVEL;
        const cdBadge = locked ? `<span class="sk-cd lock">${hudIconHtml('lock', 11, '#8ea3b0')} Lv ${ULT_UNLOCK_LEVEL}</span>`
          : left > 0 ? `<span class="sk-cd wait">${(left / 1000).toFixed(1)}s</span>`
          : '<span class="sk-cd ok">READY</span>';
        const nums = [];
        if (s.dmg) nums.push(`<span>${statIconHtml('ad', 12, '#f0d58a')} ${evalAmt(s.dmg, me)} dmg</span>`);
        if (s.heal) nums.push(`<span>${statIconHtml('hp', 12, '#52e07a')} ${evalAmt(s.heal, me)} heal</span>`);
        if (s.shield) nums.push(`<span>${statIconHtml('ar', 12, '#dce8f5')} ${evalAmt(s.shield, me)} shield</span>`);
        const icon = skillIconHtml(me.champ, k, s, 32, stance);
        return `<div class="bsx-sk"><div class="bsx-sk-h"><b>${k.toUpperCase()}</b> ${icon} <b>${esc(s.name)}</b> <i>${s.mana || 0} mana · ${s.cd || 0}s</i> ${cdBadge}</div>`
          + (nums.length ? `<div class="bsx-sk-num">${nums.join('')}</div>` : '')
          + `<div>${esc(tText(`skill.${me.champ}.${k}`, s.desc || ''))}</div></div>`;
      }).join('');

      const spellsHtml = ['d', 'f'].map((k) => {
        const K = k.toUpperCase(), id = me['spell' + K] || '', sp = SPELLS[id];
        if (!sp) return '';
        const left = Math.max(0, (me['cd' + K] || 0) - sr);
        const hasCh = sp.maxCharges > 1, chg = hasCh ? (me['charges' + K] == null ? sp.maxCharges : me['charges' + K]) : 0;
        const cdSec = +(spellCooldownMs(sp, me.level || 1) / 1000).toFixed(1);
        const cdBadge = left > 0 ? `<span class="sk-cd wait">${(left / 1000).toFixed(1)}s</span>` : '<span class="sk-cd ok">READY</span>';
        return `<div class="bsx-sk"><div class="bsx-sk-h"><b>${K}</b> ${spellIconRichHtml(id, 24)} <b>${esc(sp.name)}</b> <i>${cdSec}s CD${hasCh ? ` · ${chg}/${sp.maxCharges} charges` : ''}</i> ${cdBadge}</div><div>${esc(tText(`spell.${id}`, sp.desc || ''))}</div></div>`;
      }).join('');

      pBody.innerHTML = `<div class="bsx-blurb">${esc(def.role)} · ${esc(def.blurb || '')}</div>`
        + `<div class="bsx-info-grid">${statsHtml}<div class="bsx-info-kit">${skillsHtml}`
        + (spellsHtml ? `<div class="st-h" style="margin-top:8px">SUMMONER SPELLS</div>${spellsHtml}` : '')
        + `</div></div>`
        + '<div class="bsx-blurb">Keys: Q W E R skills · D F spells · right-click move · A attack-move · G ping · T emote wheel · Ctrl+6 mastery · SPACE attack · B recall · P shop · C info · TAB scoreboard · ESC settings</div>';
    }
  }

  // ---------- touch controls ----------
  let touch = null, touchTick = null;
  let targetChampsUi = false;
  let tchampBtn = null, tobjBtn = null, tobjIc = null, tobjLbl = null, tobjStruct = null;
  let uRecallBtn = null, uWardBtn = null, uWardCd = null, uMasteryBtn = null, uMasteryCd = null, uShopBtn = null, uShopGold = null;
  let tpingBtn = null, tpingCancelEl = null, tpingSess = null;
  let temoteSess = null;
  let lastTouchEmoteAt = -1e9;
  const touchBtns = {};

  function setTargetChampsOnly(active) {
    const next = !!active;
    targetChampsUi = next;
    if (tchampBtn) {
      tchampBtn.classList.toggle('is-on', next);
      tchampBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
    }
  }

  function getPingWheel() {
    return hudApi.pingWheel || input?.hooks?.pingWheel || null;
  }

  function getEmoteWheel() {
    return hudApi.emoteWheel || input?.hooks?.emoteWheel || null;
  }

  function clearTouchEmote() {
    if (!temoteSess) return;
    temoteSess = null;
    const ew = getEmoteWheel();
    if (ew && typeof ew.close === 'function') ew.close();
    const ewEl = root.querySelector('.bsh-emotewheel');
    if (ewEl) ewEl.classList.remove('is-cancel');
    if (uMasteryBtn) uMasteryBtn.classList.remove('is-drag', 'is-cancel');
    if (tpingCancelEl && !tpingSess) tpingCancelEl.hidden = true;
  }

  function clearTouchPing() {
    if (!tpingSess) return;
    tpingSess = null;
    const pw = getPingWheel();
    if (pw && typeof pw.close === 'function') pw.close();
    const pwEl = root.querySelector('.bsh-pingwheel');
    if (pwEl) pwEl.classList.remove('is-cancel');
    if (tpingBtn) {
      tpingBtn.classList.remove('is-drag', 'is-cancel');
    }
    if (tpingCancelEl) tpingCancelEl.hidden = true;
  }

  if (isTouchDevice()) {
    root.classList.add('bsx-touch');
    touch = el(root, 'div', 'bsx-touchui');
    // joystick (left)
    const base = el(touch, 'div', 'bsx-joy bsh-pop'), knob = el(base, 'div', 'bsx-knob');
    let jid = -1, jx = 0, jy = 0, lastSend = 0, moving = false;
    const R = 50;
    const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx}px,${dy}px)`; };
    const jmove = (e) => {
      const r = base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / R);
      dx = dx / d * k * R; dy = dy / d * k * R; jx = dx / R; jy = dy / R; setKnob(dx, dy);
    };
    on(base, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); jid = e.pointerId; try { base.setPointerCapture(jid); } catch (_) { /* ignore */ } jmove(e); moving = true; });
    on(base, 'pointermove', (e) => { if (e.pointerId === jid) { e.preventDefault(); jmove(e); } });
    const jend = (e) => { if (e.pointerId !== jid) return; jid = -1; jx = jy = 0; setKnob(0, 0); if (moving) { moving = false; if (input) input.stop(); else send('order', { type: 'stop' }); } };
    on(base, 'pointerup', jend); on(base, 'pointercancel', jend);
    touchTick = (now) => {
      if (jid < 0 || !meRef || (Math.abs(jx) < 0.12 && Math.abs(jy) < 0.12) || now - lastSend < 100) return;
      lastSend = now; const p = (input && input.pred) || meRef, m = Math.hypot(jx, jy), tx = p.x + (jx / m) * 500, ty = p.y + (jy / m) * 500;
      if (input) input.minimapTap(tx, ty); else send('order', { type: 'move', x: tx, y: ty });
    };

    const chatBtn = el(touch, 'button', 'bsh-btn bsx-chatbtn bsh-pop', hudIconHtml('chat', 18, '#e9f1f5'));
    chatBtn.type = 'button';
    chatBtn.title = 'Open Chat';
    press(chatBtn, () => {
      AudioManager.uiClick?.();
      try { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); } catch (_) { /* ignore */ }
    });
    const menuBtn = el(touch, 'button', 'bsh-btn bsx-menubtn bsh-pop', hudIconHtml('menu', 18, '#e9f1f5'));
    menuBtn.type = 'button';
    menuBtn.title = 'Open Settings';
    press(menuBtn, () => togglePause());

    // Touch Radial Tactical Ping button (.bsx-tping) with 128px cancel ring
    tpingBtn = el(
      touch,
      'button',
      'bsx-tping bsh-pop',
      `<span class="ic">${hudIconHtml('pingDefault', 18, '#38bdf8')}</span><small class="bsx-mlbl">${esc(tr('touch.ping', 'PING'))}</small>`,
    );
    tpingBtn.type = 'button';
    tpingBtn.title = tr('touch.ping', 'PING');
    tpingCancelEl = el(
      touch,
      'div',
      'bsx-tping-cancel',
      `${hudIconHtml('close', 14, '#ff5e5e')}<span>${esc(tr('touch.cancel', 'CANCEL'))}</span>`,
    );
    tpingCancelEl.hidden = true;

    on(tpingBtn, 'pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (isSpectator() || !meRef) return;
      try { tpingBtn.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      let anchor = null;
      if (opts.camera && !opts.camera.locked && input && typeof input.getCameraFocusWorld === 'function') {
        anchor = input.getCameraFocusWorld();
      }
      if (!anchor) {
        const p = (input && input.pred) || meRef;
        if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) anchor = { x: p.x, y: p.y };
      }
      tpingSess = { id: e.pointerId, x0: e.clientX, y0: e.clientY, anchor };
      tpingBtn.classList.add('is-drag');
      tpingBtn.classList.remove('is-cancel');
      if (tpingCancelEl) tpingCancelEl.hidden = true;
      const pw = getPingWheel();
      if (pw && typeof pw.open === 'function') pw.open(e.clientX, e.clientY, { allowCancel: true, cancelPx: TOUCH_PING_CANCEL_PX });
      else AudioManager.uiClick?.();
    });
    on(tpingBtn, 'pointermove', (e) => {
      if (!tpingSess || e.pointerId !== tpingSess.id) return;
      e.preventDefault();
      const dx = e.clientX - tpingSess.x0;
      const dy = e.clientY - tpingSess.y0;
      const localKind = resolveTouchPingKind(dx, dy);
      const pw = getPingWheel();
      if (pw && typeof pw.update === 'function') pw.update(e.clientX, e.clientY, { allowCancel: true, cancelPx: TOUCH_PING_CANCEL_PX });
      const isCancel = localKind === 'cancel';
      tpingBtn.classList.toggle('is-cancel', isCancel);
      const pwEl = root.querySelector('.bsh-pingwheel');
      if (pwEl) pwEl.classList.toggle('is-cancel', isCancel);
      if (tpingCancelEl) tpingCancelEl.hidden = !isCancel;
    });
    on(tpingBtn, 'pointerup', (e) => {
      if (!tpingSess || e.pointerId !== tpingSess.id) return;
      e.preventDefault();
      e.stopPropagation();
      const sess = tpingSess;
      const dx = e.clientX - sess.x0;
      const dy = e.clientY - sess.y0;
      const localKind = resolveTouchPingKind(dx, dy);
      const pw = getPingWheel();
      let pwKind = null;
      if (pw && typeof pw.update === 'function') pwKind = pw.update(e.clientX, e.clientY, { allowCancel: true, cancelPx: TOUCH_PING_CANCEL_PX });
      clearTouchPing();
      const finalKind = (localKind === 'cancel' || pwKind === 'cancel') ? 'cancel' : (pwKind || localKind);
      if (finalKind !== 'cancel') {
        if (input && typeof input.sendTouchPing === 'function') {
          input.sendTouchPing(finalKind, sess.anchor);
        } else if (sess.anchor) {
          const w = source.world;
          const c = w && w.clampToMap ? w.clampToMap(sess.anchor.x, sess.anchor.y) : sess.anchor;
          send('ping', { kind: finalKind, x: Math.round(c.x), y: Math.round(c.y) });
        }
      }
    });
    on(tpingBtn, 'pointercancel', (e) => {
      if (!tpingSess || e.pointerId !== tpingSess.id) return;
      clearTouchPing();
    });

    // Touch utility rail (.bsx-util): Recall, CCTV Ward, Mastery Emote, Shop Quick-Access
    const util = el(touch, 'div', 'bsx-util');
    uRecallBtn = el(util, 'button', 'bsx-ubtn bsx-urecall bsh-pop', `${hudIconHtml('recall', 17, '#0ac8b9')}<small class="bsx-uk">B</small>`);
    uRecallBtn.type = 'button';
    uRecallBtn.title = 'Recall to Base (B)';
    press(uRecallBtn, () => { AudioManager.uiClick?.(); if (input) input.recall(); else send('recall', {}); });

    uWardBtn = el(util, 'button', 'bsx-ubtn bsx-uward bsh-pop', `${hudIconHtml('ward', 17, '#52e07a')}<small class="bsx-uk">4</small><i></i>`);
    uWardBtn.type = 'button';
    uWardBtn.title = 'Place CCTV Ward (4)';
    uWardCd = uWardBtn.querySelector('i');
    press(uWardBtn, () => {
      AudioManager.uiClick?.();
      if (input && typeof input.placeWardAuto === 'function') input.placeWardAuto();
      else if (meRef) send('ward', { x: Math.round(meRef.x), y: Math.round(meRef.y) });
    });

    uMasteryBtn = el(util, 'button', 'bsx-ubtn bsx-umastery bsh-pop', `${hudIconHtml('medal', 17, '#f0d58a')}<small class="bsx-uk">T</small><i></i>`);
    uMasteryBtn.type = 'button';
    uMasteryBtn.title = `${tr('touch.mastery', 'EMOTE')} (Hold T / Ctrl+6)`;
    uMasteryCd = uMasteryBtn.querySelector('i');
    on(uMasteryBtn, 'pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (isSpectator() || !meRef || meRef.dead) return;
      const cdLeft = input && typeof input.getEmoteCooldownMs === 'function'
        ? input.getEmoteCooldownMs()
        : Math.max(0, (EMOTE_COOLDOWN_MS || 4000) - (performance.now() - lastTouchEmoteAt));
      if (cdLeft > 0) return;
      AudioManager.uiClick?.();
      try { uMasteryBtn.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      temoteSess = { id: e.pointerId, x0: e.clientX, y0: e.clientY };
      uMasteryBtn.classList.add('is-drag');
      uMasteryBtn.classList.remove('is-cancel');
      if (tpingCancelEl) tpingCancelEl.hidden = true;
      const ew = getEmoteWheel();
      if (ew && typeof ew.open === 'function') ew.open(e.clientX, e.clientY, { allowCancel: true });
    });
    on(uMasteryBtn, 'pointermove', (e) => {
      if (!temoteSess || e.pointerId !== temoteSess.id) return;
      e.preventDefault();
      const dx = e.clientX - temoteSess.x0;
      const dy = e.clientY - temoteSess.y0;
      const localKind = resolveEmoteKind(dx, dy, { allowCancel: true });
      const ew = getEmoteWheel();
      if (ew && typeof ew.update === 'function') ew.update(e.clientX, e.clientY, { allowCancel: true });
      const isCancel = localKind === 'cancel';
      uMasteryBtn.classList.toggle('is-cancel', isCancel);
      if (tpingCancelEl) tpingCancelEl.hidden = !isCancel;
    });
    on(uMasteryBtn, 'pointerup', (e) => {
      if (!temoteSess || e.pointerId !== temoteSess.id) return;
      e.preventDefault();
      e.stopPropagation();
      const sess = temoteSess;
      const dx = e.clientX - sess.x0;
      const dy = e.clientY - sess.y0;
      const localKind = resolveEmoteKind(dx, dy, { allowCancel: true });
      const ew = getEmoteWheel();
      let ewKind = null;
      if (ew && typeof ew.update === 'function') ewKind = ew.update(e.clientX, e.clientY, { allowCancel: true });
      clearTouchEmote();
      const finalKind = (localKind === 'cancel' || ewKind === 'cancel') ? 'cancel' : localKind;
      if (finalKind !== 'cancel') {
        if (input && typeof input.triggerEmote === 'function') {
          if (input.triggerEmote(finalKind)) lastTouchEmoteAt = performance.now();
        } else if (meRef && !meRef.dead) {
          const tNow = performance.now();
          if (tNow - lastTouchEmoteAt >= 3500) {
            lastTouchEmoteAt = tNow;
            const lv = SaveManager.getChampMastery?.(meRef.champ)?.level || 1;
            send('emote', { kind: finalKind, level: lv });
          }
        }
      }
    });
    on(uMasteryBtn, 'pointercancel', (e) => {
      if (!temoteSess || e.pointerId !== temoteSess.id) return;
      clearTouchEmote();
    });

    uShopBtn = el(util, 'button', 'bsx-ubtn bsx-ushop bsh-pop', `${hudIconHtml('shop', 15, '#f0d58a')}<span class="bsx-ugold">0g</span>`);
    uShopBtn.type = 'button';
    uShopBtn.title = 'Open Office Shop (P)';
    uShopGold = uShopBtn.querySelector('.bsx-ugold');
    press(uShopBtn, () => { AudioManager.uiClick?.(); toggleShop(); });

    // Wild Rift / AoV 3-button attack cluster + ability arc (right)
    const pad = el(touch, 'div', 'bsx-pad');
    const atk = el(pad, 'button', 'bsx-abtn bsx-atk bsh-pop', statIconHtml('ad', 28, '#ffb3b3'));
    atk.type = 'button';
    press(atk, () => { if (input) input.attackNearest(true); });
    atk.dataset.k = 'atk';

    // Flanking CHAMP (Target Champions Only): hybrid tap-toggle + hold-focus
    tchampBtn = el(
      pad,
      'button',
      'bsx-abtn bsx-tchamp bsh-pop',
      `<span class="ic">${hudIconHtml('target', 16, '#ffb3b3')}</span><small class="bsx-mlbl">${esc(tr('touch.champOnly', 'CHAMP'))}</small>`,
    );
    tchampBtn.type = 'button';
    tchampBtn.dataset.k = 'champ';
    tchampBtn.setAttribute('aria-pressed', 'false');
    let champPtrId = -1, champDownAt = 0, champWasOn = false;
    on(tchampBtn, 'pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      champPtrId = e.pointerId;
      try { tchampBtn.setPointerCapture(champPtrId); } catch (_) { /* ignore */ }
      champDownAt = performance.now();
      champWasOn = !!(input?.isTargetChampsOnly ? input.isTargetChampsOnly() : targetChampsUi);
      AudioManager.uiClick?.();
      if (!champWasOn) {
        const next = input?.toggleTargetChampsOnly ? input.toggleTargetChampsOnly() : true;
        setTargetChampsOnly(next);
        if (input?.attackNearest) input.attackNearest(true);
      }
    });
    const endChamp = (e) => {
      if (e.pointerId !== champPtrId) return;
      e.preventDefault();
      e.stopPropagation();
      champPtrId = -1;
      const heldMs = performance.now() - champDownAt;
      if (champWasOn) {
        const next = input?.toggleTargetChampsOnly ? input.toggleTargetChampsOnly() : false;
        setTargetChampsOnly(next);
      } else if (heldMs >= 240) {
        if (input?.setTargetChampsOnly) input.setTargetChampsOnly(false);
        setTargetChampsOnly(false);
      }
    };
    on(tchampBtn, 'pointerup', endChamp);
    on(tchampBtn, 'pointercancel', endChamp);

    // Flanking TOWER / CREEP (Objective & Structure priority)
    tobjBtn = el(
      pad,
      'button',
      'bsx-abtn bsx-tobj bsh-pop',
      `<span class="ic">${hudIconHtml('bug', 16, '#7ed957')}</span><small class="bsx-mlbl">${esc(tr('touch.creep', 'CREEP'))}</small>`,
    );
    tobjBtn.type = 'button';
    tobjBtn.dataset.k = 'obj';
    tobjIc = tobjBtn.querySelector('.ic');
    tobjLbl = tobjBtn.querySelector('.bsx-mlbl');
    press(tobjBtn, () => {
      AudioManager.uiClick?.();
      if (input && typeof input.attackObjective === 'function') input.attackObjective('structure');
    });

    for (const k of ['q', 'w', 'e', 'r']) {
      const b = el(pad, 'button', `bsx-abtn bsx-s bsx-${k} bsh-pop`, `<span class="ic">${k.toUpperCase()}</span><small class="kl">${k.toUpperCase()}</small><i></i>`);
      b.type = 'button';
      b.dataset.k = k;
      press(b, () => { if (input) input.cast(k, true); });
      const rel = (e) => { e.preventDefault(); e.stopPropagation(); input?.release?.(k); };
      on(b, 'pointerup', rel);
      on(b, 'pointercancel', rel);
      touchBtns[k] = { btn: b, ic: b.querySelector('.ic'), cd: b.querySelector('i'), chg: null, iconSig: '' };
    }
    for (const k of ['d', 'f']) {
      const b = el(pad, 'button', `bsx-abtn bsx-sp bsx-${k} bsh-pop`, `<span class="ic">${k.toUpperCase()}</span><b class="chg" hidden></b><i></i>`);
      b.type = 'button';
      b.dataset.k = k;
      press(b, () => { if (input) input.spell(k, true); });
      touchBtns[k] = { btn: b, ic: b.querySelector('.ic'), cd: b.querySelector('i'), chg: b.querySelector('.chg'), iconSig: '' };
    }
  }

  function update(me, ctx) {
    if (disposed) return;
    meRef = me || null; nowMs = ctx.now || Date.now(); srvNowMs = ctx.srvNow || nowMs;
    if (touch) {
      const spec = isSpectator();
      touch.hidden = spec;
      if (spec && tpingSess) clearTouchPing();
      if (spec && temoteSess) clearTouchEmote();
    }
    if (touchTick && !isSpectator()) touchTick(nowMs);
    if (sbx && sim) {
      setText(sbxBtns.cd, `${t('prac.noCd')}: ${sim.noCd ? 'ON' : 'OFF'}`);
      setText(sbxBtns.mana, `${t('prac.noMana')}: ${sim.noMana ? 'ON' : 'OFF'}`);
      setText(sbxBtns.god, `${t('prac.noDmg')}: ${sim.godMode ? 'ON' : 'OFF'}`);
      if (sbxBtns.towers) {
        const inv = !!sim.towersInvuln;
        setText(sbxBtns.towers, inv ? tr('prac.towersInvuln', 'TOWERS: INVULN') : tr('prac.towersLive', 'TOWERS: LIVE'));
        sbxBtns.towers.classList.toggle('on', inv);
      }
      if (sbxBtns.resist) {
        const { armor, mr } = readDummyResist();
        setText(sbxBtns.resist, fmtResistBtnLabel(armor, mr));
        sbxBtns.resist.classList.toggle('on', armor > 0 || mr > 0);
        paintDpsResist(armor, mr);
      }
      if (sbxBtns.spar) {
        const sparOn = hasLiveSparBot();
        setText(sbxBtns.spar, sparOn ? tr('prac.sparOff', 'CLEAR SPAR') : tr('prac.sparOn', '+SPAR BOT'));
        sbxBtns.spar.classList.toggle('on', sparOn);
      }
    }
    if (me && touchBtns.q) {
      const sr = srvNowMs;
      const def = CHAMPIONS[me.champ];
      const stance = parseKitTags(me.buffs || '').stance;
      if (input && typeof input.isTargetChampsOnly === 'function') {
        const curTc = !!input.isTargetChampsOnly();
        if (curTc !== targetChampsUi) setTargetChampsOnly(curTc);
      }
      if (tobjBtn) {
        const pos = (input && input.pred) || me;
        const reach = (me.range || 300) + TOUCH_OBJ_SCAN_PAD_PX;
        const st = source.state && source.state();
        let hasStruct = false;
        if (st && st.structures && typeof st.structures.forEach === 'function' && pos) {
          st.structures.forEach((s) => {
            if (hasStruct || !s || s.alive === false || (s.hp != null && s.hp <= 0) || s.invulnerable || s.team === me.team) return;
            if (Math.hypot(s.x - pos.x, s.y - pos.y) <= reach) hasStruct = true;
          });
        }
        if (hasStruct !== tobjStruct) {
          tobjStruct = hasStruct;
          tobjBtn.classList.toggle('is-struct', hasStruct);
          setHtml(tobjIc, hasStruct ? hudIconHtml('tower', 16, '#f5b841') : hudIconHtml('bug', 16, '#7ed957'));
          setText(tobjLbl, hasStruct ? tr('touch.tower', 'TOWER') : tr('touch.creep', 'CREEP'));
        }
      }
      if (uRecallBtn) {
        const recOn = (me.recallUntil || 0) > sr && !me.dead;
        if (uRecallBtn._on !== recOn) { uRecallBtn._on = recOn; uRecallBtn.classList.toggle('is-active', recOn); }
      }
      if (uWardBtn) {
        const wLeft = Math.max(0, (me.wardCdUntil || me.cdWard || 0) - sr);
        setText(uWardCd, wLeft > 0 ? String(Math.ceil(wLeft / 1000)) : '');
        const wDim = wLeft > 0 || !!me.dead;
        if (uWardBtn._d !== wDim) { uWardBtn._d = wDim; uWardBtn.classList.toggle('cd', wDim); }
      }
      if (uMasteryBtn) {
        const eLeft = input && typeof input.getEmoteCooldownMs === 'function'
          ? input.getEmoteCooldownMs()
          : Math.max(0, (EMOTE_COOLDOWN_MS || 4000) - (performance.now() - lastTouchEmoteAt));
        setText(uMasteryCd, eLeft > 0 ? String(Math.ceil(eLeft / 1000)) : '');
        const eDim = eLeft > 0 || !!me.dead;
        if (uMasteryBtn._d !== eDim) { uMasteryBtn._d = eDim; uMasteryBtn.classList.toggle('cd', eDim); }
      }
      if (uShopBtn) {
        setText(uShopGold, `${me.gold | 0}g`);
        const shopHot = !!(ctx.canShop || me.dead);
        if (uShopBtn._hot !== shopHot) { uShopBtn._hot = shopHot; uShopBtn.classList.toggle('can-shop', shopHot); }
      }
      for (const k of ['q', 'w', 'e', 'r']) {
        const tb = touchBtns[k], sk = def && resolveSkill(def, k, stance);
        if (sk) {
          const nextSig = `${me.champ}:${k}:${stance || ''}`;
          if (tb.iconSig !== nextSig) {
            tb.iconSig = nextSig;
            tb.ic.innerHTML = skillIconHtml(me.champ, k, sk, 34, stance);
          }
        }
        const left = Math.max(0, (me['cd' + k.toUpperCase()] || 0) - sr);
        setText(tb.cd, left > 0 ? (left >= 1000 ? String(Math.ceil(left / 1000)) : (left / 1000).toFixed(1)) : '');
        const dim = left > 0 || (k === 'r' && (me.level || 1) < ULT_UNLOCK_LEVEL) || !!me.dead;
        if (tb.btn._d !== dim) { tb.btn._d = dim; tb.btn.classList.toggle('cd', dim); }
      }
      for (const k of ['d', 'f']) {
        const tb = touchBtns[k], K = k.toUpperCase(), spId = me['spell' + K], sp = SPELLS[spId];
        const nextSig = sp ? `sp:${spId}` : `k:${K}`;
        if (tb.iconSig !== nextSig) {
          tb.iconSig = nextSig;
          tb.ic.innerHTML = sp ? spellIconRichHtml(spId, 28) : K;
        }
        const left = Math.max(0, (me['cd' + K] || 0) - sr);
        setText(tb.cd, left > 0 ? (left >= 1000 ? String(Math.ceil(left / 1000)) : (left / 1000).toFixed(1)) : '');
        const hasCh = !!(sp && sp.maxCharges > 1), chg = hasCh ? (me['charges' + K] == null ? sp.maxCharges : me['charges' + K]) : 0;
        if (tb.chg.hidden === hasCh) tb.chg.hidden = !hasCh;
        if (hasCh) setText(tb.chg, String(chg));
        const dim = left > 0 || !!me.dead || !sp;
        if (tb.btn._d !== dim) { tb.btn._d = dim; tb.btn.classList.toggle('cd', dim); }
      }
    }
    if (kind) render();
  }

  return {
    update,
    toggleShop,
    toggleInfo,
    openSwap,
    togglePause,
    pauseOpen,
    closePanels: close,
    panelOpen: () => !panel.hidden || !!(shopApi && shopApi.isOpen()),
    setTargetChampsOnly,
    dispose() {
      disposed = true;
      capturingAction = null;
      clearTouchPing();
      clearTouchEmote();
      cleanup.forEach((f) => { try { f(); } catch (_) { /* ignore */ } });
      for (const n of [sbx, dpsEl, panel, pauseEl, touch]) if (n) n.remove();
    },
  };
}
