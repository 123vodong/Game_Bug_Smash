// Hunt HUD: pure DOM over the canvas. createHuntHud({level, onPause, onMute}) -> {layer, update(sim), ...}.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
// DEADLINE timer + urgency bar, BUGS n/total + hiding + Active Perks tray, SCORE, 4-tier combo badge + decay bar,
// Wave-5 boss-hotfix Shield+HP bar, active desk power-up chips, hint line, pause, coach pill, skill chips, toast, perk picker modal, pause card, and win / lose overlays.
import { comboColor, comboLabel, comboTier, HUNT_PERKS, HUNT_PERK_IDS } from './sim.js';
import { t } from '../../core/I18n.js';

const tr = (key, fb) => { const v = t(key); return v && v !== key ? v : fb; };
const POWERUP_IDS = new Set(['espresso', 'rubber_duck', 'firewall', 'git_revert', 'turret_active', 'time_slow', 'hotfix_slam']);

const CSS = `
.hx-root{position:fixed;inset:0;pointer-events:none;overflow:hidden;font-family:'Arial Black',Arial,sans-serif;color:#fff;user-select:none;-webkit-user-select:none}
.hx-root *{box-sizing:border-box}
.hx-txt{text-shadow:-2px -2px 0 #000,2px -2px 0 #000,-2px 2px 0 #000,2px 2px 0 #000}
.hx-mono{font-family:Consolas,'Courier New',monospace}
.hx-top{position:absolute;top:8px;left:50%;transform:translateX(-50%);text-align:center;width:min(300px,50vw)}
.hx-dl{font-size:12px;color:#9aa3b2;letter-spacing:1px}
.hx-time{font-size:24px;color:#ffd23f;line-height:1.1}
.hx-bar{height:6px;margin-top:4px;background:rgba(0,0,0,.7);border:1px solid #555a6a;border-radius:3px;overflow:hidden}
.hx-bar>i{display:block;height:100%;width:100%;background:#7ed957;transform-origin:left}
.hx-left{position:absolute;top:34px;left:16px;display:flex;flex-direction:column;align-items:flex-start;gap:4px}
.hx-right{position:absolute;top:34px;right:16px;text-align:right}
.hx-big{font-size:20px}.hx-sm{font-size:11px;color:#9aa3b2}
.hx-wave-pill{display:inline-block;padding:2px 8px;border:1px solid rgba(34,211,238,.65);background:rgba(8,15,25,.85);color:#22d3ee;font-size:11px;letter-spacing:1px;border-radius:3px}
.hx-perks{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;max-width:min(320px,44vw)}
.hx-perk-pill{display:inline-flex;align-items:center;gap:5px;padding:3px 7px 3px 5px;background:rgba(8,15,25,.88);border:1.5px solid #ffd23f;border-radius:4px;font-size:11px;letter-spacing:.4px;box-shadow:0 2px 8px rgba(0,0,0,.45)}
.hx-perk-pill svg{display:block;flex:0 0 auto}
.hx-perk-pill .pk-n{color:#e2e8f0;font-weight:700}
.hx-perk-pill .pk-s{padding:1px 5px;border-radius:3px;background:rgba(255,255,255,.12);font-weight:900}
.hx-combo{position:absolute;top:76px;left:50%;transform:translateX(-50%);display:none;flex-direction:column;align-items:center;gap:4px;padding:5px 14px 6px;min-width:220px;background:rgba(8,15,25,.88);border:1.5px solid #ffd23f;border-radius:6px;box-shadow:0 4px 18px rgba(0,0,0,.55);white-space:nowrap}
.hx-root.has-boss .hx-combo{top:134px}
.hx-boss{position:absolute;top:66px;left:50%;transform:translateX(-50%);width:min(380px,64vw);display:none;flex-direction:column;gap:4px;padding:6px 10px 7px;background:rgba(14,8,14,.92);border:1.5px solid #ff3b5c;border-radius:6px;box-shadow:0 6px 22px rgba(0,0,0,.62),0 0 16px rgba(255,59,92,.28)}
.hx-boss-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;letter-spacing:.7px}
.hx-boss-nm{display:inline-flex;align-items:center;gap:6px;color:#fff;font-weight:900}
.hx-boss-alrt{padding:1px 6px;border-radius:3px;background:rgba(255,59,92,.22);border:1px solid #ff3b5c;color:#ff8fa3;font-size:10px;font-weight:800}
.hx-boss-sh-wrap{display:none;align-items:center;gap:6px;font-size:10px;color:#7dd3fc}
.hx-boss-sh-track{flex:1;height:6px;background:rgba(6,16,28,.9);border:1px solid rgba(56,189,248,.6);border-radius:3px;overflow:hidden}
.hx-boss-sh-track>i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#38bdf8,#a5f3fc)}
.hx-boss-hp-track{position:relative;height:14px;background:rgba(28,8,12,.95);border:1px solid rgba(255,94,116,.65);border-radius:3px;overflow:hidden}
.hx-boss-hp-track>i{display:block;height:100%;width:100%;background:linear-gradient(180deg,#ff6b6b,#c81e3a)}
.hx-boss-hp-txt{position:absolute;right:6px;top:50%;transform:translateY(-50%);font-size:10px;color:#fff;font-weight:800;text-shadow:0 1px 2px #000}
.hx-combo[data-tier="4"]{box-shadow:0 0 22px rgba(232,121,249,.55),0 4px 18px rgba(0,0,0,.6)}
.hx-combo-row{display:flex;align-items:center;gap:8px;line-height:1.1}
.hx-combo-cnt{font-size:20px}
.hx-combo-lbl{font-size:10px;letter-spacing:1px;padding:2px 6px;border:1px solid;border-radius:3px;background:rgba(255,255,255,.07);font-weight:700}
.hx-combo-mult{font-size:13px;font-weight:700;opacity:.95}
.hx-combo-bar{width:100%;height:5px;background:rgba(255,255,255,.12);border-radius:3px;overflow:hidden}
.hx-combo-bar>i{display:block;height:100%;width:100%;background:#ffd23f;transition:width 40ms linear}
.hx-hint{position:absolute;right:14px;bottom:10px;font-size:11px;color:#6a7088}
.hx-pause{position:absolute;top:12px;left:calc(50% + min(190px,34vw));width:40px;height:40px;border-radius:50%;background:rgba(5,8,15,.75);border:2px solid #9aa3b2;color:#e8f4ff;font-size:16px;pointer-events:auto;cursor:pointer;display:flex;align-items:center;justify-content:center}
.hx-coach{position:absolute;left:50%;bottom:110px;transform:translateX(-50%);text-align:center;max-width:min(760px,92vw)}
.hx-coach .p{display:inline-block;background:rgba(5,12,24,.78);padding:10px 16px;font-size:20px;white-space:pre-line;border-radius:4px;transition:transform .15s}
.hx-coach .n{font-size:12px;color:#7ec8ff;margin-bottom:6px}
.hx-chips{position:absolute;top:144px;left:50%;transform:translateX(-50%);display:flex;gap:8px;flex-wrap:wrap;justify-content:center;max-width:min(600px,88vw)}
.hx-root.has-boss .hx-chips{top:198px}
.hx-chip{position:relative;min-width:132px;height:30px;border:2px solid;border-radius:3px;overflow:hidden;background:rgba(8,15,25,.78);font-size:11px;display:flex;align-items:center;gap:6px;padding:0 8px 0 6px}
.hx-chip i{position:absolute;left:0;top:0;bottom:0;opacity:.42}.hx-chip img,.hx-chip .hx-ic{width:18px;height:18px;z-index:1;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto}.hx-chip span{z-index:1;white-space:nowrap}
.hx-toast{position:absolute;top:182px;left:50%;transform:translateX(-50%);font-size:18px;color:#ffd23f;opacity:0;transition:opacity .25s;white-space:nowrap}
.hx-fl{position:absolute;left:0;top:0;white-space:nowrap;font-weight:900;text-shadow:-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,1px 1px 0 #000;will-change:transform}
.hx-flash{position:absolute;inset:0;opacity:0}
.hx-modal{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;pointer-events:auto;padding:16px;overflow:hidden;overscroll-behavior:none}
.hx-modal h1{font-size:clamp(32px,7vw,58px);margin:0;line-height:1.05}
.hx-stars{display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:4px}
.hx-stars svg{display:block}
.hx-btns{display:flex;gap:12px;margin-top:14px;flex-wrap:wrap;justify-content:center}
.hx-btn{pointer-events:auto;cursor:pointer;border:3px solid #000;border-radius:8px;padding:10px 20px;font:900 17px 'Arial Black',Arial,sans-serif;color:#10131a;transition:transform .1s ease}
.hx-btn:hover{transform:translateY(-2px)}
.hx-talk{display:flex;gap:14px;margin-top:10px;flex-wrap:wrap;justify-content:center}
.hx-bub{background:#fff;color:#111;border:3px solid #000;border-radius:10px;padding:8px 12px;max-width:260px;font-size:14px;text-align:left}
.hx-bub b{display:inline-block;color:#fff;border-radius:4px;padding:0 6px;margin-right:6px;font-size:11px}
.hx-perk-modal{background:rgba(5,10,18,.88);backdrop-filter:blur(4px)}
.hx-perk-kicker{font-size:12px;letter-spacing:2px;color:#22d3ee;padding:3px 10px;border:1px solid rgba(34,211,238,.55);border-radius:4px;background:rgba(12,24,42,.8)}
.hx-perk-sub{font-size:12px;color:#94a3b8;margin-bottom:8px}
.hx-perk-grid{display:grid;grid-template-columns:repeat(3,minmax(190px,240px));gap:14px;max-width:min(780px,96vw);width:100%;justify-content:center}
.hx-perk-card{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:14px 14px 16px;text-align:left;background:linear-gradient(180deg,rgba(14,24,38,.96),rgba(8,14,24,.96));border:2px solid var(--pk-col,#ffd23f);border-radius:8px;color:#f8fafc;cursor:pointer;pointer-events:auto;box-shadow:0 8px 24px rgba(0,0,0,.55);transition:transform .12s ease,box-shadow .12s ease,background .12s ease}
.hx-perk-card:hover,.hx-perk-card:focus-visible{transform:translateY(-4px);box-shadow:0 0 22px rgba(34,211,238,.35),0 12px 26px rgba(0,0,0,.65);background:linear-gradient(180deg,rgba(20,34,54,.98),rgba(10,18,32,.98));outline:none}
.hx-perk-head{display:flex;align-items:center;justify-content:space-between;width:100%;font-size:11px}
.hx-perk-key{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:22px;padding:0 6px;border-radius:4px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.28);color:#e2e8f0;font-weight:700}
.hx-perk-lv{font-weight:700;color:var(--pk-col,#ffd23f)}
.hx-perk-mid{display:flex;align-items:center;gap:10px;width:100%}
.hx-perk-mid svg{display:block;flex:0 0 auto}
.hx-perk-name{font-size:15px;line-height:1.15;color:#fff}
.hx-perk-tag{font-size:10px;letter-spacing:.7px;color:var(--pk-col,#ffd23f);margin-top:2px}
.hx-perk-desc{font-size:12px;line-height:1.4;color:#cbd5e1;font-family:Consolas,'Courier New',monospace}
.hx-guide{position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(0,0,0,.85);pointer-events:auto;cursor:pointer;padding:24px}
.hx-guide img{max-width:calc(100vw - 80px);max-height:calc(100vh - 140px);object-fit:contain;border-radius:8px;box-shadow:0 8px 32px rgba(0,0,0,.6)}
.hx-guide .cap{font:14px Consolas,'Courier New',monospace;color:#ccc}
@media (max-width:700px){.hx-time{font-size:20px}.hx-big{font-size:16px}.hx-hint{display:none}.hx-coach .p{font-size:15px}.hx-chip{width:104px}.hx-perk-grid{grid-template-columns:1fr;max-width:340px}.hx-combo{min-width:185px;padding:4px 10px}.hx-combo-cnt{font-size:16px}}
@media (max-width:520px){
  .hx-top{top:max(6px,env(safe-area-inset-top,6px));left:50%;width:min(176px,calc(100vw - 124px))}
  .hx-dl{font-size:10px}
  .hx-time{font-size:19px}
  .hx-pause{top:max(8px,env(safe-area-inset-top,8px));left:auto;right:max(10px,env(safe-area-inset-right,10px));width:44px;height:44px}
  .hx-left{top:calc(58px + env(safe-area-inset-top,0px));left:10px;max-width:54vw;gap:3px}
  .hx-right{top:calc(58px + env(safe-area-inset-top,0px));right:10px;max-width:44vw}
  .hx-big{font-size:15px}
  .hx-sm{font-size:10px}
  .hx-perks{max-width:calc(100vw - 20px);gap:4px}
  .hx-boss{top:calc(106px + env(safe-area-inset-top,0px));width:calc(100vw - 20px);padding:5px 8px}
  .hx-combo{top:calc(104px + env(safe-area-inset-top,0px));min-width:170px;max-width:calc(100vw - 20px);padding:4px 10px}
  .hx-root.has-boss .hx-combo{top:calc(166px + env(safe-area-inset-top,0px))}
  .hx-chips{top:calc(156px + env(safe-area-inset-top,0px));max-width:calc(100vw - 16px);gap:5px}
  .hx-root.has-boss .hx-chips{top:calc(222px + env(safe-area-inset-top,0px))}
  .hx-chip{min-width:0;width:auto;max-width:46vw;height:28px;font-size:10px;padding:0 7px 0 5px}
  .hx-toast{top:calc(210px + env(safe-area-inset-top,0px));font-size:15px;max-width:calc(100vw - 20px);white-space:normal;text-align:center}
  .hx-coach{bottom:calc(92px + env(safe-area-inset-bottom,0px));max-width:calc(100vw - 16px)}
  .hx-coach .p{font-size:13.5px;padding:8px 12px}
  .hx-modal{overflow-y:auto;overflow-x:hidden;padding:14px 12px;justify-content:flex-start}
  .hx-modal>:first-child{margin-top:auto}
  .hx-modal>:last-child{margin-bottom:auto}
  .hx-btn{min-height:44px;padding:10px 16px;font-size:15px}
  .hx-btns{width:100%;max-width:340px;gap:8px}
  .hx-btns .hx-btn{flex:1 1 136px}
  .hx-perk-grid{grid-template-columns:1fr;max-width:calc(100vw - 24px);gap:8px}
  .hx-perk-card{padding:10px 12px;gap:6px}
  .hx-bub{max-width:calc(100vw - 28px);font-size:13px}
}
@media (max-height:460px){
  .hx-top{top:4px;width:min(220px,38vw)}
  .hx-dl{font-size:10px}
  .hx-time{font-size:18px}
  .hx-pause{top:6px;left:calc(50% + min(132px,24vw));width:38px;height:38px}
  .hx-left,.hx-right{top:14px}
  .hx-big{font-size:15px}
  .hx-boss{top:48px;width:min(340px,56vw);padding:4px 8px}
  .hx-combo{top:54px;padding:3px 10px;min-width:170px}
  .hx-root.has-boss .hx-combo{top:108px}
  .hx-chips{top:106px;gap:5px}
  .hx-root.has-boss .hx-chips{top:160px}
  .hx-coach{bottom:68px}
  .hx-coach .p{font-size:14px;padding:6px 12px}
  .hx-modal{overflow-y:auto;overflow-x:hidden;padding:10px 14px;gap:5px;justify-content:flex-start}
  .hx-modal>:first-child{margin-top:auto}
  .hx-modal>:last-child{margin-bottom:auto}
  .hx-modal h1{font-size:clamp(22px,4.5vw,32px)}
  .hx-stars svg{width:28px;height:28px}
  .hx-btns{margin-top:8px;gap:8px}
  .hx-btn{min-height:40px;padding:7px 14px;font-size:13.5px}
  .hx-talk{margin-top:6px;gap:8px}
  .hx-bub{padding:6px 10px;font-size:12px;max-width:220px}
  .hx-perk-kicker{font-size:10px;padding:2px 8px}
  .hx-perk-sub{font-size:11px;margin-bottom:4px}
  .hx-perk-grid{grid-template-columns:repeat(3,minmax(0,1fr));max-width:min(760px,calc(100vw - 20px));gap:8px}
  .hx-perk-card{padding:8px 10px;gap:4px}
  .hx-perk-mid{gap:7px}
  .hx-perk-mid svg{width:28px;height:28px}
  .hx-perk-name{font-size:12.5px}
  .hx-perk-desc{font-size:10.5px;line-height:1.28}
}
`;

const el = (tag, cls, parent, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; };
const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const css = (n) => '#' + n.toString(16).padStart(6, '0');

const PERK_SHORT = {
  overclock_swing: 'SWING',
  caffeine_dash: 'DASH',
  debugger_nova: 'NOVA',
  rubber_duck_shield: 'DUCK',
  turbo_coffee: 'COFFEE',
};

function pauseSvg() {
  return '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">'
    + '<rect x="4" y="3" width="4" height="14" rx="1.2" fill="#e8f4ff"/>'
    + '<rect x="12" y="3" width="4" height="14" rx="1.2" fill="#e8f4ff"/></svg>';
}

function bossSirenSvg() {
  return '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">'
    + '<path d="M5 13V9.5C5 6.7 7.2 4.5 10 4.5C12.8 4.5 15 6.7 15 9.5V13" fill="#ff3b5c" stroke="#ffd23f" stroke-width="1.6"/>'
    + '<rect x="3" y="13" width="14" height="3.2" rx="1.2" fill="#ffd23f"/>'
    + '<path d="M10 1.4V3M2.4 8.5H4M16 8.5H17.6M4.2 3.8L5.4 5M15.8 3.8L14.6 5" stroke="#ffd23f" stroke-width="1.5" stroke-linecap="round"/></svg>';
}

function powerupIconSvg(id) {
  if (id === 'espresso') {
    return '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" aria-hidden="true">'
      + '<rect x="3.5" y="7.5" width="9.5" height="8.5" rx="1.8" stroke="#ff9800" stroke-width="1.7" fill="#ff9800" fill-opacity="0.2"/>'
      + '<path d="M13 9.5H15.2C16.3 9.5 17 10.3 17 11.4C17 12.5 16.3 13.3 15.2 13.3H13" stroke="#ff9800" stroke-width="1.6" stroke-linecap="round"/>'
      + '<path d="M9.4 2.2L6.8 6.4H9L8 9.8L11.2 5.4H9L9.4 2.2Z" fill="#ffd23f"/></svg>';
  }
  if (id === 'rubber_duck' || id === 'turret_active') {
    return '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" aria-hidden="true">'
      + '<ellipse cx="9.2" cy="13.2" rx="5.5" ry="3.6" fill="#ffd23f"/>'
      + '<circle cx="10.4" cy="7.4" r="3.4" fill="#ffd23f"/>'
      + '<polygon points="13.2,6.6 17.2,7.6 13.2,8.8" fill="#ff7a00"/>'
      + '<circle cx="11.4" cy="6.8" r="0.9" fill="#0f172a"/></svg>';
  }
  if (id === 'firewall') {
    return '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" aria-hidden="true">'
      + '<path d="M10 2.4L16.2 5.2V10.4C16.2 13.9 13.5 16.4 10 17.8C6.5 16.4 3.8 13.9 3.8 10.4V5.2L10 2.4Z" stroke="#22d3ee" stroke-width="1.7" fill="#22d3ee" fill-opacity="0.18"/>'
      + '<path d="M6.4 9.5H13.6M6.8 12.6H13.2" stroke="#a5f3fc" stroke-width="1.5" stroke-linecap="round"/></svg>';
  }
  if (id === 'hotfix_slam') {
    return '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" aria-hidden="true">'
      + '<path d="M10 2.6L17.4 16.4H2.6L10 2.6Z" stroke="#ff3b5c" stroke-width="1.7" fill="#ff3b5c" fill-opacity="0.2" stroke-linejoin="round"/>'
      + '<line x1="10" y1="7.5" x2="10" y2="11.8" stroke="#ffd23f" stroke-width="1.8" stroke-linecap="round"/>'
      + '<circle cx="10" cy="14" r="1" fill="#ffd23f"/></svg>';
  }
  return '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" aria-hidden="true">'
    + '<path d="M15.4 10A5.4 5.4 0 1 1 13.8 6.1" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round"/>'
    + '<path d="M11.6 3.6L14.5 6.4L11.1 7.4" stroke="#38bdf8" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}

function powerupLabel(id, def) {
  if (id === 'espresso') return tr('hunt.power.espresso', 'ESPRESSO');
  if (id === 'rubber_duck') return tr('hunt.power.rubber_duck', 'RUBBER DUCK');
  if (id === 'firewall') return tr('hunt.power.firewall', 'FIREWALL');
  if (id === 'git_revert') return tr('hunt.power.git_revert', 'GIT REVERT');
  if (id === 'turret_active') return tr('hunt.turretActive', 'DUCK TURRET');
  if (id === 'time_slow') return tr('hunt.timeSlow', 'TIME SLOW');
  return (def && def.name ? def.name.toUpperCase() : id.toUpperCase());
}

function starSvg(earned, size = 40, idx = 0) {
  const gid = `bhpk-star-${idx}`;
  if (earned) {
    return `<svg viewBox="0 0 36 36" width="${size}" height="${size}" fill="none" aria-hidden="true">`
      + `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">`
      + '<stop offset="0%" stop-color="#fff4b8"/><stop offset="48%" stop-color="#ffd23f"/><stop offset="100%" stop-color="#d97706"/>'
      + '</linearGradient></defs>'
      + `<polygon points="18,3 22.6,12.4 33,13.9 25.5,21.2 27.3,31.6 18,26.7 8.7,31.6 10.5,21.2 3,13.9 13.4,12.4" fill="url(#${gid})" stroke="#1f1304" stroke-width="2" stroke-linejoin="round"/>`
      + '<polygon points="18,7 20.8,13.3 27.6,14.3 22.7,19.1 23.9,25.9 18,22.8" fill="#ffffff" fill-opacity="0.22"/></svg>';
  }
  return `<svg viewBox="0 0 36 36" width="${size}" height="${size}" fill="none" aria-hidden="true">`
    + '<polygon points="18,3 22.6,12.4 33,13.9 25.5,21.2 27.3,31.6 18,26.7 8.7,31.6 10.5,21.2 3,13.9 13.4,12.4" fill="#1e2636" stroke="#475569" stroke-width="2" stroke-linejoin="round"/></svg>';
}

export function perkIconSvg(id, size = 36, slot = 'i') {
  const uid = `bhpk-${id.replace(/_/g, '-')}-${slot}`;
  if (id === 'overclock_swing') {
    return `<svg viewBox="0 0 36 36" width="${size}" height="${size}" fill="none" aria-hidden="true">`
      + `<defs><linearGradient id="${uid}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2b1808"/><stop offset="100%" stop-color="#110b08"/></linearGradient>`
      + `<linearGradient id="${uid}-arc" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff4b8"/><stop offset="55%" stop-color="#ff9800"/><stop offset="100%" stop-color="#ea580c"/></linearGradient></defs>`
      + `<rect x="1.5" y="1.5" width="33" height="33" rx="6" fill="url(#${uid}-bg)" stroke="#ff9800" stroke-width="1.8"/>`
      + `<path d="M7 26C11 14 20 8 29 7" stroke="url(#${uid}-arc)" stroke-width="3" stroke-linecap="round"/>`
      + '<rect x="12" y="12" width="14" height="10" rx="1.8" transform="rotate(-14 19 17)" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>'
      + '<path d="M12 24L27 20.5L29 24.5L13 28Z" fill="#94a3b8" stroke="#0f172a" stroke-width="1"/>'
      + '<path d="M23 10L27 12.5L24.5 15L29 17" stroke="#ffd23f" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  if (id === 'caffeine_dash') {
    return `<svg viewBox="0 0 36 36" width="${size}" height="${size}" fill="none" aria-hidden="true">`
      + `<defs><linearGradient id="${uid}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#072536"/><stop offset="100%" stop-color="#09111e"/></linearGradient></defs>`
      + `<rect x="1.5" y="1.5" width="33" height="33" rx="6" fill="url(#${uid}-bg)" stroke="#22d3ee" stroke-width="1.8"/>`
      + '<path d="M6 14L11 18L6 22M11 14L16 18L11 22" stroke="#22d3ee" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<rect x="17" y="13" width="10" height="13" rx="2" fill="#e2e8f0" stroke="#0e7490" stroke-width="1.4"/>'
      + '<path d="M27 15.5H29.2C30.4 15.5 31 16.4 31 17.8C31 19.2 30.2 20.2 29 20.2H27" stroke="#e2e8f0" stroke-width="1.8" stroke-linecap="round"/>'
      + '<path d="M19.5 9.5C19.5 8 21 8 21 6.5M23.5 10C23.5 8.5 25 8.5 25 7" stroke="#67e8f9" stroke-width="1.6" stroke-linecap="round"/></svg>';
  }
  if (id === 'debugger_nova') {
    return `<svg viewBox="0 0 36 36" width="${size}" height="${size}" fill="none" aria-hidden="true">`
      + `<defs><radialGradient id="${uid}-bg" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#3b1d6a"/><stop offset="100%" stop-color="#0e0a1c"/></radialGradient></defs>`
      + `<rect x="1.5" y="1.5" width="33" height="33" rx="6" fill="url(#${uid}-bg)" stroke="#b084ff" stroke-width="1.8"/>`
      + '<circle cx="18" cy="18" r="11.5" stroke="#b084ff" stroke-width="1.5" stroke-dasharray="4 2.5"/>'
      + '<circle cx="18" cy="18" r="7.2" stroke="#e879f9" stroke-width="1.5"/>'
      + '<polygon points="18,11 25,18 18,25 11,18" fill="#d8b4fe" stroke="#581c87" stroke-width="1.4"/>'
      + '<circle cx="18" cy="18" r="2.4" fill="#ffffff"/></svg>';
  }
  if (id === 'rubber_duck_shield') {
    return `<svg viewBox="0 0 36 36" width="${size}" height="${size}" fill="none" aria-hidden="true">`
      + `<defs><linearGradient id="${uid}-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2c2409"/><stop offset="100%" stop-color="#110f09"/></linearGradient></defs>`
      + `<rect x="1.5" y="1.5" width="33" height="33" rx="6" fill="url(#${uid}-bg)" stroke="#ffd23f" stroke-width="1.8"/>`
      + '<polygon points="18,5 29,10 29,21 18,31 7,21 7,10" fill="#1e293b" stroke="#ffd23f" stroke-width="1.8" stroke-linejoin="round"/>'
      + '<circle cx="17" cy="14" r="4.2" fill="#ffd23f"/>'
      + '<path d="M12.5 20.5C12.5 17.8 14.8 17 18.2 17C21.5 17 24 18.2 24 20.8C24 23.2 21.8 24.6 18 24.6C14.5 24.6 12.5 23.1 12.5 20.5Z" fill="#ffd23f"/>'
      + '<polygon points="21,13.2 25.2,14.5 21,15.8" fill="#ff7a00"/>'
      + '<circle cx="18.3" cy="13.2" r="1" fill="#0f172a"/></svg>';
  }
  return `<svg viewBox="0 0 36 36" width="${size}" height="${size}" fill="none" aria-hidden="true">`
    + `<defs><linearGradient id="${uid}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f2918"/><stop offset="100%" stop-color="#09130f"/></linearGradient></defs>`
    + `<rect x="1.5" y="1.5" width="33" height="33" rx="6" fill="url(#${uid}-bg)" stroke="#7ed957" stroke-width="1.8"/>`
    + '<path d="M11 10V19C11 22.9 14.1 26 18 26C21.9 26 25 22.9 25 19V10" stroke="#7ed957" stroke-width="3.6" stroke-linecap="round"/>'
    + '<rect x="9" y="8" width="4.2" height="4" rx="1" fill="#e2e8f0"/>'
    + '<rect x="22.8" y="8" width="4.2" height="4" rx="1" fill="#e2e8f0"/>'
    + '<circle cx="18" cy="16" r="2.8" fill="#ffd23f"/>'
    + '<path d="M18 7V11" stroke="#bef264" stroke-width="1.6" stroke-linecap="round"/></svg>';
}

export function createHuntHud({ level, onPause, onMute }) {
  if (!document.getElementById('hx-style')) { const s = el('style'); s.id = 'hx-style'; s.textContent = CSS; document.head.appendChild(s); }
  const root = el('div', 'hx-root', document.body);
  const top = el('div', 'hx-top', root);
  const lbl = el('div', 'hx-dl hx-mono hx-txt', top, 'DEADLINE');
  const time = el('div', 'hx-time hx-txt', top, '01:00');
  const bar = el('div', 'hx-bar', top); const fill = el('i', '', bar);

  const left = el('div', 'hx-left', root);
  const wavePill = el('div', 'hx-wave-pill hx-mono', left, ''); wavePill.style.display = 'none';
  const bugs = el('div', 'hx-big hx-txt', left, 'BUGS');
  const hiding = el('div', 'hx-sm hx-mono', left, '');
  const perksTray = el('div', 'hx-perks', left);

  const right = el('div', 'hx-right', root);
  const score = el('div', 'hx-big hx-txt', right, 'SCORE 0'); score.style.color = '#ffd23f';
  const levelSub = el('div', 'hx-sm hx-mono', right, level.name);

  // Wave-5 boss-hotfix dual Shield + HP bar
  const bossBox = el('div', 'hx-boss hx-mono', root);
  const bossHd = el('div', 'hx-boss-hd', bossBox);
  const bossNm = el('span', 'hx-boss-nm', bossHd);
  bossNm.innerHTML = `${bossSirenSvg()}<span>${tr('hunt.bossHotfix', 'BOSS HOTFIX')}</span>`;
  const bossAlrt = el('span', 'hx-boss-alrt', bossHd, tr('hunt.bossAlert', 'PROD INCIDENT'));
  const bossShWrap = el('div', 'hx-boss-sh-wrap', bossBox);
  const bossShLbl = el('span', '', bossShWrap, tr('hunt.bossShield', 'SHIELD'));
  const bossShTrack = el('div', 'hx-boss-sh-track', bossShWrap);
  const bossShFill = el('i', '', bossShTrack);
  const bossShNum = el('span', '', bossShWrap, '');
  const bossHpTrack = el('div', 'hx-boss-hp-track', bossBox);
  const bossHpFill = el('i', '', bossHpTrack);
  const bossHpTxt = el('span', 'hx-boss-hp-txt', bossHpTrack, '');

  const combo = el('div', 'hx-combo', root);
  const comboRow = el('div', 'hx-combo-row', combo);
  const comboCnt = el('span', 'hx-combo-cnt hx-txt', comboRow, '');
  const comboLbl = el('span', 'hx-combo-lbl hx-mono', comboRow, '');
  const comboMultEl = el('span', 'hx-combo-mult hx-mono', comboRow, '');
  const comboBar = el('div', 'hx-combo-bar', combo);
  const comboFill = el('i', '', comboBar);

  const chips = el('div', 'hx-chips', root);
  const coach = el('div', 'hx-coach', root); coach.style.display = 'none';
  const coachN = el('div', 'n hx-mono hx-txt', coach); const coachP = el('div', 'p hx-txt', coach);
  const toast = el('div', 'hx-toast hx-txt', root);
  el('div', 'hx-hint hx-mono', root, '[hold] smash  [P] pause  [H] guide  [M] mute  [ESC] menu');
  const pb = el('div', 'hx-pause', root); pb.innerHTML = pauseSvg(); pb.setAttribute('aria-label', 'pause');
  pb.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); onPause && onPause(); });
  const layer = el('div', '', root); layer.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  let modal = null, guide = null, toastT = 0, lastChips = '', lastCoach = '', lastPerks = '', lastLevelName = level.name;

  function update(sim, tMs) {
    const pct = Math.max(0, Math.min(1, sim.timeLeftMs / Math.max(1, sim.level.timeLimitMs)));
    fill.style.transform = `scaleX(${pct})`;
    fill.style.background = pct > 0.5 ? '#7ed957' : pct > 0.25 ? '#ffd23f' : pct > 0.1 ? '#ff9800' : '#ff5252';
    const secs = Math.ceil(sim.timeLeftMs / 1000);
    time.textContent = fmt(sim.timeLeftMs);
    time.style.color = secs <= 5 ? '#ff5252' : secs <= 15 ? '#ff9800' : '#ffd23f';
    time.style.transform = secs <= 10 ? `scale(${1 + Math.sin(tMs / 110) * 0.08})` : '';
    lbl.textContent = sim.state === 'perk_pick'
      ? 'DEADLINE · PAUSED FOR PERK PICK'
      : (sim.clockHeld ? 'DEADLINE · starts at your first fix' : 'DEADLINE');
    const c = sim.counts();
    if (sim.endless) {
      wavePill.style.display = 'inline-block';
      wavePill.textContent = `ENDLESS · WAVE ${sim.wave}`;
      bugs.textContent = `BUGS ${c.remaining}/${sim.waveBugs || sim.totalBugs}`;
    } else {
      wavePill.style.display = 'none';
      bugs.textContent = `BUGS ${c.remaining}/${sim.totalBugs}`;
    }
    hiding.textContent = c.hidden > 0 ? `${c.hidden} hiding` : '';
    score.textContent = `SCORE ${sim.score}`;
    if (sim.level.name !== lastLevelName) { lastLevelName = sim.level.name; levelSub.textContent = sim.level.name; }

    // Active perks tray (rebuilt only when perk stacks change)
    const pSig = HUNT_PERK_IDS.map((id) => sim.perkStacks(id)).join(',');
    if (pSig !== lastPerks) {
      lastPerks = pSig;
      perksTray.textContent = '';
      for (const id of HUNT_PERK_IDS) {
        const stacks = sim.perkStacks(id);
        if (!stacks) continue;
        const def = HUNT_PERKS[id], col = css(def.color);
        const pill = el('div', 'hx-perk-pill hx-mono', perksTray);
        pill.style.borderColor = col;
        pill.title = `${def.name} (${stacks}/${def.maxStacks}): ${def.desc}`;
        const ico = el('span', '', pill);
        ico.innerHTML = perkIconSvg(id, 20, 'tray');
        el('span', 'pk-n', pill, PERK_SHORT[id] || def.name.toUpperCase());
        const st = el('span', 'pk-s', pill, `x${stacks}`);
        st.style.color = col;
      }
    }

    // Upgraded 4-tier combo multiplier + decay bar
    if (sim.combo >= 2) {
      const col = comboColor(sim.combo);
      const tier = comboTier(sim.combo);
      const tLbl = comboLabel(sim.combo);
      const mult = sim.effectiveComboMult ? sim.effectiveComboMult() : 1;
      combo.style.display = 'flex';
      combo.style.borderColor = col;
      combo.dataset.tier = String(tier);
      comboCnt.textContent = `COMBO x${sim.combo}`;
      comboCnt.style.color = col;
      if (tLbl) {
        comboLbl.style.display = 'inline-block';
        comboLbl.textContent = tLbl;
        comboLbl.style.color = col;
        comboLbl.style.borderColor = col;
      } else {
        comboLbl.style.display = 'none';
      }
      comboMultEl.textContent = `${mult.toFixed(2)}x`;
      comboMultEl.style.color = col;
      comboFill.style.width = `${(sim.comboProgress() * 100).toFixed(1)}%`;
      comboFill.style.background = col;
      combo.style.transform = `translateX(-50%) scale(${1 + Math.sin(tMs / (tier >= 4 ? 70 : 90)) * (0.035 + tier * 0.01)})`;
    } else {
      combo.style.display = 'none';
    }

    // Wave-5 boss-hotfix Shield + HP bar
    const boss = (sim.bugs || []).find((b) => b.alive && (b.boss || b.id === 'boss-hotfix')) || null;
    root.classList.toggle('has-boss', !!boss);
    if (boss) {
      bossBox.style.display = 'flex';
      const nmSpan = bossNm.querySelector('span');
      if (nmSpan) nmSpan.textContent = tr('hunt.bossHotfix', 'BOSS HOTFIX');
      bossAlrt.textContent = tr('hunt.bossAlert', 'PROD INCIDENT');
      const maxHp = Math.max(1, boss.maxHp || 1);
      const hp = Math.max(0, boss.hp || 0);
      bossHpFill.style.width = `${(Math.min(1, hp / maxHp) * 100).toFixed(1)}%`;
      bossHpTxt.textContent = `${Math.ceil(hp)} / ${Math.round(maxHp)}`;
      const maxSh = Math.max(0, boss.maxShield || 0);
      const sh = Math.max(0, boss.shield || 0);
      if (maxSh > 0 && sh > 0) {
        bossShWrap.style.display = 'flex';
        bossShLbl.textContent = tr('hunt.bossShield', 'SHIELD');
        bossShFill.style.width = `${(Math.min(1, sh / maxSh) * 100).toFixed(1)}%`;
        bossShNum.textContent = `${Math.ceil(sh)}/${Math.round(maxSh)}`;
      } else {
        bossShWrap.style.display = 'none';
      }
    } else {
      bossBox.style.display = 'none';
    }

    // skill + desk power-up chips (rebuilt only when the active set changes; bar width every frame)
    const activeEntries = [];
    for (const id of Object.keys(sim.effects || {})) {
      const a = sim.effects[id];
      if (!a) continue;
      activeEntries.push({
        id,
        color: css((a.def && a.def.color) || 0xffd23f),
        label: POWERUP_IDS.has(id) ? powerupLabel(id, a.def) : (a.modifiers?._label || (a.def && a.def.name ? a.def.name.toUpperCase() : id.toUpperCase())),
        pct: Math.max(0, Math.min(1, (a.endsAt - sim.now) / Math.max(1, (a.def && a.def.durationMs) || 6000))),
        isPowerup: POWERUP_IDS.has(id),
      });
    }
    const activeTurrets = Array.isArray(sim.turrets) ? sim.turrets.filter((tu) => tu && tu.alive !== false && (!tu.endsAt || tu.endsAt > sim.now)) : [];
    if (activeTurrets.length > 0 && !(sim.effects && sim.effects.rubber_duck)) {
      const tu = activeTurrets[0];
      const dur = Math.max(1, tu.durationMs || 8000);
      activeEntries.push({
        id: 'turret_active',
        color: '#ffd23f',
        label: tr('hunt.turretActive', 'DUCK TURRET'),
        pct: tu.endsAt ? Math.max(0, Math.min(1, (tu.endsAt - sim.now) / dur)) : 1,
        isPowerup: true,
      });
    }
    if (sim.timeSlowUntil && sim.timeSlowUntil > sim.now && !(sim.effects && sim.effects.git_revert)) {
      activeEntries.push({
        id: 'time_slow',
        color: '#38bdf8',
        label: tr('hunt.timeSlow', 'TIME SLOW'),
        pct: Math.max(0, Math.min(1, (sim.timeSlowUntil - sim.now) / 4500)),
        isPowerup: true,
      });
    }
    const key = activeEntries.map((e) => e.id).join(',');
    if (key !== lastChips) {
      lastChips = key; chips.textContent = '';
      for (const e of activeEntries) {
        const ch = el('div', 'hx-chip hx-mono hx-txt', chips); ch.style.borderColor = e.color; ch.dataset.id = e.id;
        const f = el('i', '', ch); f.style.background = e.color;
        if (e.isPowerup) {
          const ic = el('span', 'hx-ic', ch); ic.innerHTML = powerupIconSvg(e.id);
        } else {
          const im = el('img', '', ch); im.src = `assets/skill_icons/skill-${e.id}.svg`; im.alt = '';
        }
        el('span', '', ch, e.label);
      }
    }
    for (let i = 0; i < chips.children.length; i++) {
      const e = activeEntries[i];
      if (!e) continue;
      chips.children[i].firstChild.style.width = `${(e.pct * 100).toFixed(1)}%`;
    }
    // coach pill
    if (sim.coach) {
      coach.style.display = 'block';
      const ln = sim.coachLine(); if (ln !== lastCoach) { lastCoach = ln; coachP.textContent = ln; }
      coachN.textContent = `TRAINING ${sim.coach.step + 1}/${sim.coach.lines.length}`;
      coachP.style.transform = sim.coach.step === 1 ? `scale(${1 + 0.03 * Math.sin(tMs / 140)})` : '';
    } else if (coach.style.display !== 'none') { coach.style.display = 'none'; lastCoach = ''; }
    if (toastT > 0 && (toastT -= 16) <= 0) toast.style.opacity = 0;
  }
  function showToast(text, color = '#ffd23f') { toast.textContent = text; toast.style.color = color; toast.style.opacity = 1; toastT = 1400; }
  function clearModal() { if (modal) { modal.remove(); modal = null; } }
  function closeGuide() { if (guide) { guide.remove(); guide = null; } }
  function showGuide(onClose) {
    closeGuide();
    guide = el('div', 'hx-guide', root);
    const img = el('img', '', guide);
    img.src = 'assets/ai_skills_icons/image.png';
    img.alt = 'AI Skills Guide';
    el('div', 'cap', guide, 'press H, ESC, or click anywhere to close');
    guide.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (onClose) onClose(); else closeGuide(); });
  }
  function hideGameplay() { for (const e of [top, left, right, bossBox, combo, chips, coach, pb]) e.style.display = 'none'; }
  function showGameplay() { for (const e of [top, left, right, chips, pb]) e.style.display = ''; }

  function buttons(parent, list) {
    const row = el('div', 'hx-btns', parent);
    for (const b of list) { const x = el('div', 'hx-btn', row, b.label); x.style.background = b.color; x.addEventListener('click', b.action); }
  }
  function talk(parent, ex) {
    if (!ex || !ex.length) return;
    const e = ex[Math.floor(Math.random() * ex.length)], row = el('div', 'hx-talk', parent);
    for (const [who, txt, col] of [['PM', e.pm, '#ff5252'], ['DEV', e.dev, '#39c2ff']]) {
      const b = el('div', 'hx-bub', row); const t = el('b', '', b, who); t.style.background = col; b.appendChild(document.createTextNode(txt || ''));
    }
  }
  function showPerkModal(wave, choices, onPick, opts = {}) {
    clearModal();
    modal = el('div', 'hx-modal hx-perk-modal', root);
    el('div', 'hx-perk-kicker hx-mono', modal, opts.banner || `WAVE ${wave} MILESTONE`);
    const title = el('h1', 'hx-txt', modal, 'CHOOSE AN OFFICE PERK');
    title.style.color = '#ffd23f';
    el('div', 'hx-perk-sub hx-mono', modal, 'Press [1] [2] [3] or click a card to stack an upgrade');
    const grid = el('div', 'hx-perk-grid', modal);
    let picked = false;
    choices.forEach((c, idx) => {
      const col = css(c.color);
      const card = el('button', 'hx-perk-card', grid);
      card.type = 'button';
      card.style.setProperty('--pk-col', col);
      const cur = c.stacks || 0;
      const next = c.nextStacks || (cur + 1);
      const head = el('div', 'hx-perk-head hx-mono', card);
      el('span', 'hx-perk-key', head, `[${idx + 1}]`);
      el('span', 'hx-perk-lv', head, `LV ${cur} -> ${next}/${c.maxStacks}`);
      const mid = el('div', 'hx-perk-mid', card);
      const ico = el('span', '', mid);
      ico.innerHTML = perkIconSvg(c.id, 36, `card${idx}`);
      const meta = el('div', '', mid);
      el('div', 'hx-perk-name', meta, c.name);
      el('div', 'hx-perk-tag hx-mono', meta, c.tag);
      el('div', 'hx-perk-desc', card, c.desc);
      card.addEventListener('click', (e) => {
        e.stopPropagation();
        if (picked) return;
        picked = true;
        if (onPick) onPick(c.id);
      });
    });
  }
  function showPause(quitAsk, a) {
    clearModal(); modal = el('div', 'hx-modal', root); modal.style.background = 'rgba(0,0,0,.65)';
    const h = el('h1', 'hx-txt', modal, quitAsk ? 'LEAVE THE LEVEL?' : 'PAUSED'); h.style.color = '#ffd23f';
    el('div', 'hx-mono', modal, quitAsk ? "This attempt won't be saved. ESC again = keep smashing." : 'press P to resume').style.color = '#9aa3b2';
    const list = [{ label: quitAsk ? 'KEEP SMASHING' : 'RESUME', color: '#7ed957', action: a.resume }];
    if (!quitAsk && a.endless) list.push({ label: 'ENDLESS WAVES', color: '#22d3ee', action: a.endless });
    list.push({ label: quitAsk ? 'QUIT TO MENU' : 'MENU', color: '#2d6cdf', action: a.menu });
    buttons(modal, list);
  }
  function showWin(r, info, a) {
    hideGameplay(); clearModal(); modal = el('div', 'hx-modal', root); modal.style.background = 'rgba(0,0,0,.78)';
    const stars = el('div', 'hx-stars', modal);
    for (let i = 0; i < 3; i++) {
      const slot = el('span', '', stars);
      slot.innerHTML = starSvg(i < r.stars, 42, i);
    }
    const tag = info && (info.newBest ? 'NEW BEST!' : info.firstClear ? 'FIRST CLEAR!' : '');
    if (tag) el('div', 'hx-txt', modal, tag).style.color = '#7ed957';
    if (r.stars < 3) el('div', 'hx-mono', modal, r.stars < 2 ? '2 STARS = 25% TIME LEFT' : '3 STARS = 45% TIME LEFT').style.color = '#9aa3b2';
    el('h1', 'hx-txt', modal, 'YOU WIN').style.color = '#7ed957';
    el('div', 'hx-txt', modal, r.title).style.color = '#ccffcc';
    el('div', 'hx-mono', modal, r.subtitle).style.color = '#9be59b';
    const comboNote = r.bestCombo >= 3 ? `    BEST COMBO x${r.bestCombo}` : '';
    el('div', 'hx-mono', modal, `SCORE  ${r.baseScore}    TIME BONUS  +${r.timeBonus}    TOTAL  ${r.score}${comboNote}`).style.color = '#ffd23f';
    const rew = [
      ...((info && info.missions) || []).map((m) => `DAILY MISSION COMPLETE: ${m.text}`),
      ...((info && info.hats) || []).map((h) => `NEW HAT: ${h.name}`),
    ];
    if (rew.length) el('div', 'hx-txt', modal, rew.join('\n')).style.cssText = 'color:#7ed957;white-space:pre-line;font-size:14px';
    talk(modal, r.talk);
    const list = r.hasNext
      ? [{ label: 'NEXT LEVEL', color: '#7ed957', action: a.next }]
      : [{ label: 'PLAY AGAIN', color: '#7ed957', action: a.again }];
    if (a.endless) list.push({ label: 'ENDLESS WAVES', color: '#22d3ee', action: a.endless });
    list.push({ label: 'MENU', color: '#2d6cdf', action: a.menu });
    buttons(modal, list);
  }
  function showLose(r, a) {
    hideGameplay(); clearModal(); modal = el('div', 'hx-modal', root); modal.style.background = 'rgba(48,0,0,.82)';
    if (r.endless) {
      el('h1', 'hx-txt', modal, 'ENDLESS RUN ENDED').style.color = '#ff8a3d';
      el('div', 'hx-txt', modal, `DEADLINE OVERRUN AT WAVE ${r.wave}`).style.color = '#ffd6b8';
      el('div', 'hx-mono', modal, r.failMessage).style.color = '#ffaaaa';
      el('div', 'hx-mono', modal, `WAVES CLEARED ${r.wavesCleared}   BUGS FIXED ${r.totalKilled}   BEST COMBO x${r.bestCombo || 0}   SCORE ${r.score}`).style.color = '#ffd6d6';
      talk(modal, r.talk);
      const list = [{ label: 'RETRY ENDLESS (R)', color: '#f5a623', action: a.retry }];
      if (a.campaign) list.push({ label: 'CAMPAIGN', color: '#7ed957', action: a.campaign });
      list.push({ label: 'MENU (ESC)', color: '#2d6cdf', action: a.menu });
      buttons(modal, list);
      return;
    }
    el('h1', 'hx-txt', modal, 'YOU LOSE').style.color = '#ff8a3d';
    el('div', 'hx-txt', modal, 'Better luck next time!').style.color = '#ffd6b8';
    el('div', 'hx-mono', modal, r.failMessage).style.color = '#ffaaaa';
    const comboStr = r.bestCombo >= 3 ? `     best combo x${r.bestCombo}` : '';
    el('div', 'hx-mono', modal, `bugs unfixed ${r.unfixed}     bugs hiding ${r.hiding}     score ${r.score}${comboStr}`).style.color = '#ffd6d6';
    talk(modal, r.talk);
    const list = [{ label: 'RETRY (R)', color: '#f5a623', action: a.retry }];
    if (a.endless) list.push({ label: 'ENDLESS WAVES', color: '#22d3ee', action: a.endless });
    list.push({ label: 'MENU (ESC)', color: '#2d6cdf', action: a.menu });
    buttons(modal, list);
  }
  function dispose() { closeGuide(); clearModal(); root.remove(); }
  void onMute;
  return { root, layer, update, showToast, showPerkModal, showPause, showWin, showLose, showGuide, closeGuide, clearModal, showGameplay, hideGameplay, dispose, get modalOpen() { return !!modal; }, get guideOpen() { return !!guide; } };
}
