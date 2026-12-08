// Arena DOM HUD: player card (level/XP ring, health, energy), Cyber-IDE Fever Gauge, active Power-Up chip,
// KO streak chip, Q/W/E/R + SMASH buttons, leaderboard (crown + bounty), kill feed, banners, event bar,
// boss bar (enraged + slam warning), toasts, DOM chat with history, tactical minimap, connection modals.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import { takeover } from '../../core/Identity.js';
import { t } from '../../core/I18n.js';
import { WORLD_W, WORLD_H } from './source.js';
import { levelTitle, parseArenaPickupKind, ARENA_PICKUP_META } from './view.js';
import { skillCost } from './input.js';

const tr = (key, fb) => { const v = t(key); return v && v !== key ? v : fb; };
const LEVEL_XP = [0, 60, 600, 1800, 4500, 10000]; // mirrors server XP curve
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const ARENA_ICONS = {
  menu: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true"><path d="M3.5 5.5H16.5M3.5 10H16.5M3.5 14.5H16.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  clock: '<svg viewBox="0 0 18 18" width="14" height="14" fill="none" aria-hidden="true"><circle cx="9" cy="9.5" r="6" stroke="#ff5a4a" stroke-width="1.8"/><path d="M9 6.2V9.5L11.4 11" stroke="#ffd23f" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.2 3.2L2.4 5M13.8 3.2L15.6 5" stroke="#ff5a4a" stroke-width="1.6" stroke-linecap="round"/></svg>',
  crown: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M2 12L3.2 5L6.2 7.8L8 3.6L9.8 7.8L12.8 5L14 12H2Z" fill="#ffd700" stroke="#7a4d04" stroke-width="1" stroke-linejoin="round"/></svg>',
  med: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><path d="M6.2 2.5H9.8V6.2H13.5V9.8H9.8V13.5H6.2V9.8H2.5V6.2H6.2V2.5Z" fill="#59e08a" stroke="#eafff1" stroke-width="1"/></svg>',
  coffee: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><rect x="3" y="6" width="7.5" height="7" rx="1.5" fill="#ffb347" stroke="#6b3e10" stroke-width="1"/><path d="M10.5 7.5H12.2C13 7.5 13.5 8.1 13.5 9C13.5 9.9 13 10.5 12.2 10.5H10.5" stroke="#ffd23f" stroke-width="1.3" stroke-linecap="round"/><path d="M5 4.2V2.6M7 4.2V2.2M9 4.2V2.6" stroke="#fff3c4" stroke-width="1.2" stroke-linecap="round"/></svg>',
  duck: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><ellipse cx="7.4" cy="10.5" rx="4.6" ry="3" fill="#ffd23f" stroke="#7a5200" stroke-width="1"/><circle cx="9.6" cy="6.2" r="2.7" fill="#ffd23f" stroke="#7a5200" stroke-width="1"/><path d="M12 5.6L14.8 6.4L12 7.4Z" fill="#ff7a1a"/><circle cx="10.3" cy="5.7" r=".7" fill="#0c1526"/></svg>',
  hotfix: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><path d="M9.4 1.8L4 8.8H7.8L6.6 14.2L12 7.2H8.2L9.4 1.8Z" fill="#0ac8b9" stroke="#e8ffff" stroke-width="1" stroke-linejoin="round"/></svg>',
  streak: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M8.5 1.5L3.5 9H7.5L6.5 14.5L12.5 7H8.5V1.5Z" fill="#ffd23f" stroke="#ff6d00" stroke-width="1" stroke-linejoin="round"/></svg>',
  slam: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5.5" stroke="#ffd23f" stroke-width="1.5"/><path d="M8 1.5V4.2M8 11.8V14.5M1.5 8H4.2M11.8 8H14.5" stroke="#ff5252" stroke-width="1.6" stroke-linecap="round"/></svg>',
};
const PICKUP_I18N = {
  med:    ['arena.pickup.med',    'First-Aid Patch'],
  coffee: ['arena.pickup.coffee', 'Espresso Overclock'],
  duck:   ['arena.pickup.duck',   'Rubber Duck Shield'],
  hotfix: ['arena.pickup.hotfix', 'Emergency Hotfix'],
};
const PICKUP_DEFAULT_MS = { med: 1800, coffee: 3200, duck: 4000, hotfix: 2800 };
const STREAK_TAGS = [
  { at: 12, tag: 'PRINC' },
  { at: 8,  tag: 'PROD' },
  { at: 5,  tag: '10X' },
  { at: 3,  tag: 'FIRE' },
];
const streakTagFor = (n) => {
  for (const s of STREAK_TAGS) if (n >= s.at) return s.tag;
  return '';
};
const CSS = `
.bsa{position:fixed;inset:0;pointer-events:none;z-index:6;font:13px "Segoe UI",system-ui,sans-serif;color:#e8eefc;user-select:none;-webkit-user-select:none}
.bsa *{box-sizing:border-box}.bsa .pe{pointer-events:auto}
.bsa-card{position:absolute;left:10px;top:34px;display:flex;gap:10px;align-items:center;background:rgba(8,15,25,.88);border:1px solid rgba(10,200,185,.48);border-top-color:rgba(240,213,138,.65);clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px);backdrop-filter:blur(6px);box-shadow:0 8px 22px rgba(0,0,0,.5);padding:8px 12px 8px 8px}
.bsa-ring{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#ffd23f var(--p,0%),#1f2d42 0)}
.bsa-ring i{font-style:normal;width:42px;height:42px;border-radius:50%;background:#08101c;display:grid;place-items:center;font:700 18px Consolas,monospace;color:#ffd23f}
.bsa-name{font-weight:700;font-size:14px;color:#f4f8ff}.bsa-sub{font:11px Consolas,monospace;color:#93adc2;font-variant-numeric:tabular-nums}
.bsa-bar{height:10px;width:170px;background:#0c1422;border-radius:2px;overflow:hidden;margin-top:4px;border:1px solid rgba(114,158,182,.35)}.bsa-bar b{display:block;height:100%;width:0;transition:width .15s}
.bsa-left-rail{position:absolute;left:10px;top:112px;display:flex;flex-direction:column;gap:5px;align-items:flex-start;max-width:min(320px,44vw)}
.bsa-combo{display:none;min-width:210px;background:rgba(8,15,25,.92);border:1px solid var(--fc,#ffd23f);border-left-width:3px;clip-path:polygon(6px 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%,0 6px);backdrop-filter:blur(6px);box-shadow:0 6px 18px rgba(0,0,0,.52);padding:5px 10px 6px}
.bsa-combo.tier-fever{box-shadow:0 0 14px rgba(255,152,0,.35),0 6px 18px rgba(0,0,0,.52)}
.bsa-combo.tier-overdrive{border-color:#0ac8b9;border-top-color:#ffd23f;box-shadow:0 0 18px rgba(10,200,185,.45),0 6px 18px rgba(0,0,0,.55)}
.bsa-combo-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;font:900 15px Consolas,monospace;font-variant-numeric:tabular-nums;text-shadow:0 1px 0 #000}
.bsa-combo-num{color:var(--fc,#ffd23f);letter-spacing:.04em}
.bsa-combo-tier{font:800 11px Consolas,monospace;padding:1px 6px;border-radius:2px;background:rgba(255,210,63,.16);border:1px solid var(--fc,#ffd23f);color:var(--fc,#ffd23f);letter-spacing:.06em;white-space:nowrap}
.bsa-combo.tier-overdrive .bsa-combo-tier{background:linear-gradient(90deg,rgba(10,200,185,.28),rgba(255,210,63,.28));color:#fff7cc;border-color:#ffd23f}
.bsa-combo-bar{height:5px;width:100%;background:#0c1422;border-radius:2px;overflow:hidden;margin-top:4px;border:1px solid rgba(114,158,182,.32)}
.bsa-combo-bar b{display:block;height:100%;width:100%;background:var(--fc,#ffd23f);transform-origin:left center;will-change:transform}
.bsa-combo.tier-overdrive .bsa-combo-bar b{background:linear-gradient(90deg,#0ac8b9,#ffd23f)}
.bsa-chips{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
.bsa-buff{display:none;position:relative;align-items:center;gap:6px;background:rgba(8,15,25,.92);border:1px solid var(--bc,#59e08a);clip-path:polygon(6px 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%,0 6px);padding:4px 9px 6px;font:700 11px Consolas,monospace;font-variant-numeric:tabular-nums;color:#eef6ff;box-shadow:0 4px 12px rgba(0,0,0,.45);overflow:hidden}
.bsa-buff-ic{display:inline-flex;align-items:center}.bsa-buff-t{color:var(--bc,#59e08a);font-weight:800;margin-left:2px}
.bsa-buff-bar{position:absolute;left:0;right:0;bottom:0;height:2px;background:rgba(255,255,255,.1)}
.bsa-buff-bar b{display:block;height:100%;width:100%;background:var(--bc,#59e08a);transform-origin:left center}
.bsa-streak{display:none;align-items:center;gap:5px;background:rgba(36,16,10,.92);border:1px solid #ff9800;clip-path:polygon(6px 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%,0 6px);padding:4px 9px;font:800 11px Consolas,monospace;font-variant-numeric:tabular-nums;color:#ffd23f;letter-spacing:.05em;box-shadow:0 4px 12px rgba(0,0,0,.45)}
.bsa-streak-tag{padding:0 4px;border-radius:2px;background:rgba(255,152,0,.22);border:1px solid rgba(255,210,63,.55);color:#fff1b8;font-size:10px}
.bsa-lb{position:absolute;right:10px;top:156px;min-width:176px;background:rgba(8,15,25,.86);border:1px solid rgba(10,200,185,.42);clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px);backdrop-filter:blur(6px);box-shadow:0 8px 20px rgba(0,0,0,.48);padding:7px 10px;font:12px Consolas,monospace;font-variant-numeric:tabular-nums}
.bsa-lb div{display:flex;justify-content:space-between;gap:10px;white-space:nowrap}.bsa-lb .me{color:#ffd23f}.bsa-lb h4{margin:0 0 4px;font:800 11px Consolas,monospace;color:#f0d58a;letter-spacing:.1em}
.bsa-mm{position:absolute;right:10px;top:34px;border:1px solid rgba(200,155,60,.62);border-radius:4px;background:rgba(8,15,25,.88);box-shadow:0 6px 18px rgba(0,0,0,.5);overflow:hidden}
.bsa-menu{position:absolute;right:180px;top:34px;width:36px;height:36px;border-radius:4px;border:1px solid rgba(200,155,60,.65);background:rgba(8,15,25,.88);color:#f0d58a;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.45)}
.bsa-menu:hover{border-color:#0ac8b9;color:#fff}
.bsa-boss-hd,.bsa-lb-row{display:inline-flex;align-items:center;gap:5px}
.bsa-feed{display:flex;flex-direction:column;gap:2px;font:12px Consolas,monospace;text-shadow:0 1px 2px #000;max-width:100%}
.bsa-feed div{background:rgba(8,15,25,.76);border-left:2px solid rgba(10,200,185,.55);padding:2px 7px;border-radius:2px;transition:opacity .6s}.bsa-feed .mine{border-left-color:#ffd23f;background:rgba(42,34,14,.84)}
.bsa-chat{position:absolute;left:10px;bottom:22px;width:min(360px,56vw);display:flex;flex-direction:column;gap:3px;font:12px Consolas,monospace}
.bsa-chat .log{display:flex;flex-direction:column;gap:2px;max-height:150px;overflow:hidden;scrollbar-width:none;text-shadow:0 1px 2px #000}.bsa-chat .log div{background:rgba(8,15,25,.72);padding:2px 6px;border-radius:3px;word-break:break-word}
.bsa-chat .log::-webkit-scrollbar{display:none}
.bsa-chat input{pointer-events:auto;width:100%;background:rgba(8,15,25,.94);color:#fff;border:1px solid #0ac8b9;border-radius:3px;padding:5px 8px;font:12px Consolas,monospace;display:none}
.bsa-chatbtn{pointer-events:auto;align-self:flex-start;background:rgba(8,15,25,.86);border:1px solid rgba(114,158,182,.4);color:#9fb0d0;border-radius:4px;padding:3px 9px;font:11px Consolas,monospace;cursor:pointer}
.bsa-ev{position:absolute;left:50%;top:34px;transform:translateX(-50%);min-width:240px;text-align:center;background:rgba(8,15,25,.9);border:1.5px solid var(--c,#ff9800);clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px);padding:5px 14px;display:none;backdrop-filter:blur(6px)}
.bsa-ev b{display:block;height:5px;margin-top:3px;background:var(--c,#ff9800);border-radius:2px;width:100%}
.bsa-boss{position:absolute;left:50%;top:86px;transform:translateX(-50%);width:min(480px,52vw);display:none;text-align:center;font:700 13px Consolas,monospace;text-shadow:0 1px 2px #000}
.bsa-boss-top{display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:3px;flex-wrap:wrap}
.bsa-boss .bsa-boss-bar{height:15px;background:#1f0b10;border:1.5px solid #ff3b5c;border-radius:3px;overflow:hidden}.bsa-boss.enraged .bsa-boss-bar{border-color:#ffd23f;box-shadow:0 0 12px rgba(255,59,92,.55)}
.bsa-boss .bsa-boss-bar b{display:block;height:100%;background:linear-gradient(#ff5a4a,#c71f1f);width:100%}
.bsa-boss.enraged .bsa-boss-bar b{background:linear-gradient(90deg,#ff3b3b,#ffd23f,#ff3b3b)}
.bsa-slam-warn{display:none;align-items:center;gap:4px;padding:1px 7px;border-radius:3px;background:rgba(68,14,14,.94);border:1px solid #ffd23f;color:#ffd23f;font:800 11px Consolas,monospace;letter-spacing:.06em}
.bsa-slam-warn.on{display:inline-flex}
.bsa-banner{position:absolute;left:50%;top:21%;transform:translate(-50%,-10px);text-align:center;opacity:0;transition:opacity .25s,transform .25s;background:rgba(8,15,25,.92);border:1.5px solid var(--c,#ffd23f);clip-path:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px);padding:10px 22px;max-width:86vw}
.bsa-banner.on{opacity:1;transform:translate(-50%,0)}.bsa-banner h2{margin:0;font:900 24px "Segoe UI",system-ui;color:var(--c,#ffd23f)}.bsa-banner.big h2{font-size:34px}.bsa-banner p{margin:4px 0 0;color:#cfd8f0}
.bsa-toast{position:absolute;left:50%;bottom:150px;transform:translateX(-50%);background:rgba(8,15,25,.92);border:1px solid var(--c,#7ed957);border-radius:4px;padding:7px 14px;color:#fff;opacity:0;transition:opacity .3s;max-width:88vw;text-align:center}
.bsa-toast.on{opacity:1}
.bsa-tip{position:absolute;left:50%;bottom:70px;transform:translateX(-50%);background:rgba(8,18,32,.86);border:1px solid rgba(10,200,185,.55);border-radius:4px;padding:5px 12px;font:12px Consolas,monospace;color:#bfe8ff;display:none;max-width:80vw;text-align:center}
.bsa-skills{position:absolute;right:14px;bottom:14px;display:flex;gap:10px;align-items:flex-end}
.bsa-sk{pointer-events:auto;position:relative;width:62px;height:62px;border-radius:50%;border:2px solid #0ac8b9;background:rgba(8,16,28,.9);color:#fff;font:700 20px Consolas,monospace;cursor:pointer;display:grid;place-items:center;touch-action:none;box-shadow:0 4px 14px rgba(0,0,0,.5)}
.bsa-sk small{position:absolute;bottom:-1px;left:0;right:0;text-align:center;font:10px Consolas,monospace;color:#93adc2}.bsa-sk em{position:absolute;top:-8px;left:50%;transform:translateX(-50%);background:#08101c;border:1px solid rgba(200,155,60,.6);border-radius:3px;font:10px Consolas,monospace;font-style:normal;padding:0 4px;color:#f0d58a}
.bsa-sk .cd{position:absolute;inset:0;border-radius:50%;background:conic-gradient(rgba(0,0,0,.7) var(--cd,0%),transparent 0)}
.bsa-sk.off{opacity:.4}.bsa-smash{width:82px;height:82px;border-color:#7ed957;font-size:15px}
.bsa-broken{position:absolute;inset:0;background:rgba(40,0,0,.45);display:none;place-items:center;text-align:center}.bsa-broken h1{margin:0;font:900 34px "Segoe UI",system-ui;color:#ff8a8a;text-shadow:0 2px 0 #000}
.bsa-modal{position:fixed;inset:0;z-index:10000;display:none;align-items:center;justify-content:center;background:rgba(4,8,16,.84);backdrop-filter:blur(4px);padding:16px;pointer-events:auto}
.bsa-modal div.box{max-width:440px;width:100%;background:rgba(8,15,25,.97);border:1.5px solid #c89b3c;clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px);padding:20px;text-align:center;box-shadow:0 18px 46px rgba(0,0,0,.72)}
.bsa-modal h3{margin:0 0 8px;font-size:20px;color:#f0d58a;letter-spacing:.06em;text-transform:uppercase}.bsa-modal p{white-space:pre-line;color:#b8c8dc;margin:0 0 14px}.bsa-modal button{margin:0 5px;padding:10px 16px;border-radius:3px;border:1px solid #0ac8b9;background:linear-gradient(180deg,#143038,#09171e);color:#eef6ff;font-weight:700;cursor:pointer;font-size:13px;letter-spacing:.05em}
.bsa-modal button:first-of-type{border-color:#7ed957;background:linear-gradient(180deg,#1e4422,#0d2010);color:#d7ffcf}
.bsa-conn{position:absolute;left:50%;top:70px;transform:translateX(-50%);background:rgba(64,28,10,.92);border:1px solid #ff9800;color:#ffd9a8;border-radius:4px;padding:3px 12px;font:12px Consolas,monospace;display:none}
@media (max-width:900px),(max-height:460px){
  .bsa-card{top:28px;left:8px;padding:5px 9px 5px 6px;gap:7px}
  .bsa-ring{width:40px;height:40px}.bsa-ring i{width:30px;height:30px;font-size:14px}
  .bsa-name{font-size:12px}.bsa-sub{font-size:10px}.bsa-bar{width:112px;height:8px}
  .bsa-left-rail{top:86px;left:8px;gap:3px;max-width:42vw}
  .bsa-combo{min-width:152px;padding:3px 7px 4px}
  .bsa-combo-hd{font-size:12px}.bsa-combo-tier{font-size:10px;padding:0 4px}.bsa-combo-bar{height:4px;margin-top:3px}
  .bsa-buff,.bsa-streak{font-size:10px;padding:2px 6px 4px}
  .bsa-lb{display:none}
  .bsa-mm{top:28px;right:8px;width:116px}.bsa-mm canvas{width:116px;height:auto;display:block}
  .bsa-menu{right:132px;top:28px;width:32px;height:32px}
  .bsa-feed{font-size:10.5px}
  .bsa-feed div:nth-last-child(n+4){display:none}
  .bsa-ev{top:28px;min-width:180px;padding:3px 10px;font-size:11px}
  .bsa-boss{top:70px;width:min(320px,52vw);font-size:11px}
  .bsa-slam-warn{font-size:10px;padding:0 5px}
  .bsa-chat{bottom:16px;width:min(240px,42vw);font-size:11px}.bsa-chat .log{max-height:76px}
  .bsa-skills{right:10px;bottom:10px;gap:6px}
  .bsa-sk{width:48px;height:48px;font-size:16px}.bsa-smash{width:66px;height:66px;font-size:12px}
  .bsa-tip{bottom:66px;font-size:11px;padding:4px 9px}
}
`;

export function createArenaHud({ source, view, input, root: parent = document.body, onExit, getTips = true }) {
  const style = el('style'); style.textContent = CSS; document.head.appendChild(style);
  const root = el('div', 'bsa'); parent.appendChild(root);
  const offs = [], timers = [];
  let dead = false, tNow = 0, acc = 0, me = null, chatOpen = false, lastLevel = 0;

  // ---- player card + left status rail (Cyber-IDE Fever Gauge, Power-Up chip, KO streak, feed) ----
  const card = el('div', 'bsa-card'); const ring = el('div', 'bsa-ring'), lvl = el('i', '', '1'); ring.appendChild(lvl);
  const info = el('div'), nameEl = el('div', 'bsa-name', '...'), sub = el('div', 'bsa-sub', 'Intern'), hpBar = el('div', 'bsa-bar'), hpF = el('b'), enBar = el('div', 'bsa-bar'), enF = el('b');
  hpF.style.background = '#59e08a'; enF.style.background = '#39c2ff'; hpBar.appendChild(hpF); enBar.appendChild(enF);
  info.append(nameEl, sub, hpBar, enBar); card.append(ring, info); root.appendChild(card);

  const leftRail = el('div', 'bsa-left-rail'); root.appendChild(leftRail);
  const combo = el('div', 'bsa-combo');
  const comboHd = el('div', 'bsa-combo-hd'), comboNum = el('span', 'bsa-combo-num', ''), comboTier = el('span', 'bsa-combo-tier', '');
  const comboBar = el('div', 'bsa-combo-bar'), comboFill = el('b');
  comboHd.append(comboNum, comboTier); comboBar.appendChild(comboFill); combo.append(comboHd, comboBar);
  leftRail.appendChild(combo);

  const chipsRow = el('div', 'bsa-chips'); leftRail.appendChild(chipsRow);
  const buffEl = el('div', 'bsa-buff');
  const buffIc = el('span', 'bsa-buff-ic'), buffLbl = el('span', 'bsa-buff-lbl', ''), buffTime = el('span', 'bsa-buff-t', '');
  const buffBar = el('div', 'bsa-buff-bar'), buffFill = el('b');
  buffBar.appendChild(buffFill); buffEl.append(buffIc, buffLbl, buffTime, buffBar);
  const streakEl = el('div', 'bsa-streak');
  const streakIc = el('span', 'bsa-buff-ic'); streakIc.innerHTML = ARENA_ICONS.streak;
  const streakTxt = el('span', 'bsa-streak-txt', ''), streakTag = el('span', 'bsa-streak-tag', '');
  streakEl.append(streakIc, streakTxt, streakTag);
  chipsRow.append(buffEl, streakEl);

  // ---- leaderboard + minimap + menu ----
  const lb = el('div', 'bsa-lb'); root.appendChild(lb);
  const mmCv = el('canvas'); const mm = el('div', 'bsa-mm'); const MW = 160, MH = Math.round(MW * WORLD_H / WORLD_W); mmCv.width = MW; mmCv.height = MH; mm.appendChild(mmCv); root.appendChild(mm);
  const mmg = mmCv.getContext('2d');
  const menuBtn = el('button', 'bsa-menu pe'); menuBtn.innerHTML = ARENA_ICONS.menu; menuBtn.title = tr('arena.breakRoom', 'Break room'); menuBtn.setAttribute('aria-label', tr('arena.breakRoom', 'Break room')); menuBtn.onclick = () => showExitConfirm(); root.appendChild(menuBtn);

  // ---- feed / banner / toast / tips / event / boss ----
  const feedEl = el('div', 'bsa-feed'); leftRail.appendChild(feedEl);
  const banner = el('div', 'bsa-banner'), bh = el('h2'), bp = el('p'); banner.append(bh, bp); root.appendChild(banner);
  const toastEl = el('div', 'bsa-toast'); root.appendChild(toastEl);
  const tipEl = el('div', 'bsa-tip'); root.appendChild(tipEl);
  const ev = el('div', 'bsa-ev'), evT = el('span'), evB = el('b'); ev.append(evT, evB); root.appendChild(ev);
  const bossEl = el('div', 'bsa-boss'), bossTop = el('div', 'bsa-boss-top'), bossName = el('span', 'bsa-boss-hd');
  const slamWarnEl = el('span', 'bsa-slam-warn'), slamWarnTxt = el('span', '', tr('arena.slamWarn', 'SLAM INCOMING'));
  slamWarnEl.innerHTML = ARENA_ICONS.slam; slamWarnEl.appendChild(slamWarnTxt);
  const bossBar = el('div', 'bsa-boss-bar'), bossF = el('b'), bossTxt = el('span');
  bossName.innerHTML = `${ARENA_ICONS.clock}<span>THE DEADLINE</span>`;
  bossTop.append(bossName, slamWarnEl); bossBar.appendChild(bossF); bossEl.append(bossTop, bossBar, bossTxt); root.appendChild(bossEl);
  const connEl = el('div', 'bsa-conn'); root.appendChild(connEl);
  const brokenEl = el('div', 'bsa-broken'), brokenH = el('h1'), brokenP = el('div'); brokenEl.append((() => { const d = el('div'); d.append(brokenH, brokenP); return d; })()); root.appendChild(brokenEl);

  // ---- live Arena 2.0 state (Fever decay, active Power-Up chip, KO streak, Boss Slam radar pings) ----
  let comboExpireAt = 0, comboWindowMs = 1500, lastSeenCombo = 0, lastFeverTier = 0;
  let activeBuff = null; // { kind, label, hex, startMs, durMs, endMs }
  let myKoStreak = 0;
  const slamPings = []; // { x, y, r, t0, ms, hit }

  function showPowerupChip(m) {
    const rawKind = m && typeof m.kind === 'string' ? m.kind.toLowerCase() : 'med';
    const kind = ARENA_PICKUP_META[rawKind] ? rawKind : 'med';
    const meta = ARENA_PICKUP_META[kind];
    const [k, fb] = PICKUP_I18N[kind] || PICKUP_I18N.med;
    const serverTitle = (m && typeof m.title === 'string' && m.title.trim()) ? m.title.trim() : fb;
    const label = tr(k, serverTitle);
    const durMs = Math.max(1200, Number(m && m.ms) || PICKUP_DEFAULT_MS[kind] || 2200);
    const now = performance.now();
    activeBuff = { kind, label, hex: meta.hex, startMs: now, durMs, endMs: now + durMs };
    buffEl.style.setProperty('--bc', meta.hex);
    buffIc.innerHTML = ARENA_ICONS[kind] || ARENA_ICONS.med;
    buffLbl.textContent = label;
    buffEl.style.display = 'inline-flex';
    if (kind === 'hotfix' && comboExpireAt > now) {
      comboExpireAt += 2000;
      comboWindowMs += 2000;
    }
    if (me) view.pop(meta.tag, meta.hex, me.x, me.y - 38, kind !== 'med');
    if (m && typeof m.sub === 'string' && m.sub.trim()) {
      toast(`${label}: ${m.sub.trim()}`, meta.hex, 2400);
    }
  }

  const later = (fn, ms) => { const t = setTimeout(() => { if (!dead) fn(); }, ms); timers.push(t); return t; };
  function addFeed(m) {
    if (!m || !m.text) return; const d = el('div', !!source.localId && (m.a === source.localId || m.b === source.localId) ? 'mine' : '', String(m.text).slice(0, 110));
    if (m.color) d.style.color = m.color; feedEl.appendChild(d); while (feedEl.childNodes.length > 6) feedEl.firstChild.remove();
    later(() => { d.style.opacity = '0'; later(() => d.remove(), 700); }, 9000);
  }
  let bannerT = 0; const bq = [];
  function showBanner(b) {
    bh.textContent = b.title || ''; bp.textContent = b.sub || ''; banner.style.setProperty('--c', b.color || '#ffd23f'); banner.classList.toggle('big', !!b.big);
    banner.classList.add('on'); clearTimeout(bannerT); bannerT = setTimeout(() => { banner.classList.remove('on'); setTimeout(() => { if (!dead && bq.length) showBanner(bq.shift()); }, 300); }, b.urgent ? 4200 : 3000);
  }
  const bannerBusy = () => banner.classList.contains('on');
  function pushBanner(b) { if (b.urgent || !bannerBusy()) { bq.length = 0; showBanner(b); } else if (bq.length < 3) bq.push(b); }
  let toastT = 0;
  function toast(text, color = '#7ed957', ms = 3000) { toastEl.textContent = text; toastEl.style.setProperty('--c', color); toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), ms); }

  // ---- chat (DOM, with history) ----
  const chat = el('div', 'bsa-chat'), chatLog = el('div', 'log'), chatIn = el('input'), chatBtn = el('button', 'bsa-chatbtn', 'chat (Enter)');
  chatIn.type = 'text'; chatIn.maxLength = 120; chatIn.placeholder = 'Say something (Enter sends, Esc cancels). HR is watching.';
  chat.append(chatLog, chatIn, chatBtn); root.appendChild(chat);
  function addChat(m, hist) {
    if (!m || !m.text) return; const isMe = m.sid && m.sid === source.localId, kind = m.kind || '';
    const d = el('div'); const n = el('span', '', (kind === 'pm' ? 'PM' : m.name || 'anon') + ': '); n.style.color = isMe ? '#ffd23f' : kind === 'pm' ? '#ffb347' : kind === 'bot' ? '#c3cfe0' : '#9ad0ff';
    d.append(n, document.createTextNode(String(m.text).slice(0, 140))); chatLog.appendChild(d); while (chatLog.childNodes.length > 40) chatLog.firstChild.remove();
    chatLog.scrollTop = chatLog.scrollHeight;
  }
  function openChat() { chatOpen = true; input.setChatOpen(true); chatIn.style.display = 'block'; chatLog.style.maxHeight = '260px'; chatLog.style.overflowY = 'auto'; chatIn.focus(); }
  function closeChat() { chatOpen = false; input.setChatOpen(false); chatIn.style.display = 'none'; chatIn.value = ''; chatIn.blur(); chatLog.style.maxHeight = '150px'; chatLog.style.overflowY = 'hidden'; chatLog.scrollTop = chatLog.scrollHeight; }
  let lastChat = 0;
  chatIn.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { const t = chatIn.value.trim(); if (t && Date.now() - lastChat > 650) { lastChat = Date.now(); source.send('chat', { text: t }); } closeChat(); }
    else if (e.key === 'Escape') closeChat();
  });
  chatBtn.onclick = () => (chatOpen ? closeChat() : openChat());

  // ---- skill buttons ----
  const sk = el('div', 'bsa-skills'); root.appendChild(sk);
  const SK = [['q', 'DASH'], ['w', 'SHIELD'], ['e', 'JUMP'], ['r', 'ULT']], btns = {};
  const mkBtn = (cls, label, sub, fn) => { const b = el('button', 'bsa-sk pe ' + cls); b.append(el('span', '', label), el('small', '', sub)); const cd = el('div', 'cd'); b.appendChild(cd); b._cd = cd; b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }); return b; };
  const smashBtn = mkBtn('bsa-smash', 'SMASH', input.isTouch ? 'tap' : 'SPACE', () => input.smash()); sk.appendChild(smashBtn);
  for (const [k, nm] of SK) { const b = mkBtn('', k.toUpperCase(), nm, () => input.cast(k)); const cost = el('em', '', ''); b.appendChild(cost); b._cost = cost; btns[k] = b; sk.appendChild(b); }

  // ---- connection modals ----
  const modal = el('div', 'bsa-modal'); document.body.appendChild(modal);
  function showModal(title, body, buttons) {
    modal.innerHTML = ''; const box = el('div', 'box'); box.append(el('h3', '', title), el('p', '', body));
    for (const b of buttons) { const bt = el('button', '', b.label); bt.onclick = () => { try { b.fn(); } catch (e) { console.error(e); } }; box.appendChild(bt); }
    modal.appendChild(box); modal.style.display = 'flex';
  }
  const closeModal = () => { modal.style.display = 'none'; modal.innerHTML = ''; };
  const goMenu = () => {
    closeModal();
    if (onExit) onExit();
    else try { location.href = location.pathname + '?scene=menu&renderer=3d'; } catch (_) { /* ignore */ }
  };
  function showExitConfirm() {
    showModal(
      tr('arena.breakRoom', 'Break room'),
      'Clock out and leave the arena?\nYour laptop stays here. Probably.',
      [
        { label: tr('arena.keepSmashing', 'KEEP SMASHING'), fn: closeModal },
        { label: tr('arena.clockOut', 'CLOCK OUT'), fn: goMenu },
      ],
    );
  }
  function dupTab() {
    showModal('Replaced by another tab', 'You joined the arena from another tab or window, so this one was closed.\nOnly one live tab per player.', [
      { label: 'PLAY HERE', fn: async () => { showModal('Closing the other tab...', '', []); await takeover(); setTimeout(() => location.reload(), 400); } },
      { label: 'MENU', fn: goMenu }]);
  }
  offs.push(source.onConnection((o) => {
    if (dead) return;
    if (o.state === 'connecting') { connEl.textContent = 'connecting...'; connEl.style.display = 'block'; }
    else if (o.state === 'ok' || o.state === 'back') { connEl.style.display = 'none'; if (o.state === 'back') toast('Reconnected. Your laptop kept your seat warm.', '#7ed957'); closeModal(); }
    else if (o.state === 'stalled') { connEl.textContent = 'connection stalled... (Wi-Fi vs. the deadline)'; connEl.style.display = 'block'; }
    else if (o.state === 'lost') showModal('Connection lost', `Reconnecting... ${o.left}s\n(the server keeps your seat)`, [{ label: 'GIVE UP', fn: goMenu }]);
    else if (o.state === 'dead') { if (o.code === 4010) dupTab(); else showModal('Disconnected', `Lost the arena server (code ${o.code}).`, [{ label: 'RELOAD', fn: () => location.reload() }, { label: 'MENU', fn: goMenu }]); }
  }));

  // ---- server messages ----
  const defs = () => source.events || {};
  offs.push(
    source.on('feed', addFeed),
    source.on('chat', (m) => addChat(m)),
    source.on('chatHistory', (a) => { if (Array.isArray(a)) for (const m of a) addChat({ sid: null, name: m.name, text: m.text, kind: m.kind }, true); }),
    source.on('announce', (m) => { if (m.kind === 'eventEnd') return; pushBanner({ title: m.title, sub: m.sub, color: m.color, big: !!m.big || m.kind === 'event', urgent: m.kind === 'event' }); }),
    source.on('kill', (m) => {
      const g = m && (m.gain | 0);
      if (g > 0 && m.kind !== 'bug-golden' && me) view.pop(`+${g}`, '#ffe680', me.x, me.y - 20, g >= 50);
      const winMs = Math.max(600, Number(m && m.comboMs) || 1500);
      comboWindowMs = winMs;
      comboExpireAt = performance.now() + winMs;
      const c = m ? (m.combo | 0) : 0;
      lastFeverTier = Number.isFinite(Number(m && m.feverTier)) ? (m.feverTier | 0) : (c >= 10 ? 3 : c >= 5 ? 2 : c >= 3 ? 1 : 0);
    }),
    source.on('pickup', (m) => showPowerupChip(m)),
    source.on('ko', (m) => {
      const s = Number(m && m.streak) | 0;
      myKoStreak = Math.max(myKoStreak + 1, s);
      if (me) view.pop('KO!', '#ff8a8a', me.x, me.y - 40, true);
    }),
    source.on('reward', (m) => {
      const xp = m.xp | 0;
      if (m.kind === 'boss') toast(`Deadline shipped! +${xp} XP (${m.share | 0}% of the damage)`, '#7ed957', 3400);
      else if (m.kind === 'golden') toast(`You fixed the CEO's bug! +${xp} XP`, '#ffd700', 3400);
      else if (m.kind === 'bounty') toast(`Bounty claimed! +${xp} XP`, '#ffd700', 3000);
      if (xp > 0 && me) view.pop(`+${xp}`, '#ffd700', me.x, me.y - 60, true);
    }),
    source.on('brokenBy', (m) => {
      myKoStreak = 0;
      activeBuff = null;
      buffEl.style.display = 'none';
      const ms = Number(m.ms) > 0 ? Number(m.ms) : 20000;
      toast(`Laptop broken by ${m.by || 'something'}. IT says ${Math.round(ms / 1000)}s. IT is lying.${m.kept ? ' Career kept.' : ''}`, '#ff8a8a', 3600);
    }),
    source.on('crowned', (m) => pushBanner({ title: "YOU'RE THE TECH LEAD", color: '#ffd700', sub: `Everyone wants your ${m.bounty | 0} XP bounty. Watch your back.` })),
    source.on('bossSlam', (m) => {
      view.telegraph(m);
      if (m && Number.isFinite(m.x) && Number.isFinite(m.y)) {
        slamPings.push({ x: m.x, y: m.y, r: Math.max(60, Number(m.r) || 140), t0: performance.now(), ms: Math.max(350, Number(m.ms) || 900), hit: false });
        if (slamPings.length > 8) slamPings.shift();
      }
    }),
    source.on('bossSlamHit', (m) => {
      view.slamHit(m);
      if (m && Number.isFinite(m.x) && Number.isFinite(m.y)) {
        for (let i = slamPings.length - 1; i >= 0; i--) {
          if (!slamPings[i].hit && Math.hypot(slamPings[i].x - m.x, slamPings[i].y - m.y) < 220) slamPings.splice(i, 1);
        }
        slamPings.push({ x: m.x, y: m.y, r: Math.max(60, Number(m.r) || 140), t0: performance.now(), ms: 380, hit: true });
        if (slamPings.length > 8) slamPings.shift();
      }
    }),
  );

  // ---- tips (first sessions) ----
  const TIPS = [
    input.isTouch ? 'Tap a bug to run over and smash it' : 'Click a bug, or press SPACE next to it, to smash it',
    'Bugs give XP: fill the gold ring to get promoted (and bigger)',
    'Green + pickups heal you and refill energy',
    input.isTouch ? 'DASH / SHIELD / JUMP / ULT buttons cost energy' : 'Q dash, W shield, E jump, R ult. Skills cost energy',
    'Listen to the PM: world events change the rules',
    "Break the Tech Lead's laptop to claim their bounty",
    'Health 0 = broken laptop. Back to Intern for a few seconds',
  ];
  let tipsSeen = false; try { tipsSeen = localStorage.getItem('bs3d.tipsArena') === '1'; } catch (_) { /* private mode */ }
  if (getTips && !tipsSeen) {
    let i = 0; const next = () => { if (i >= TIPS.length) { try { localStorage.setItem('bs3d.tipsArena', '1'); } catch (_) { /* ignore */ } tipEl.style.display = 'none'; return; } tipEl.textContent = '</> Dev tip: ' + TIPS[i++]; tipEl.style.display = 'block'; later(next, 7000); };
    later(next, 3000);
  }

  // ---- per-frame (DOM writes throttled to ~10 Hz, live Fever & Power-Up bars smooth) ----
  const last = {};
  const setTxt = (k, node, v) => { if (last[k] !== v) { last[k] = v; node.textContent = v; } };
  const setW = (k, node, pct) => { const v = Math.round(pct); if (last[k] !== v) { last[k] = v; node.style.width = v + '%'; } };
  const comboCol = (c) => (c >= 10 ? '#0ac8b9' : c >= 5 ? '#ff9800' : '#ffd23f');
  const comboTierTxt = (c) => (c >= 10 ? `x3 ${tr('arena.overdrive', 'OVERDRIVE')}` : c >= 5 ? `x2 ${tr('arena.fever', 'FEVER')}` : c >= 3 ? 'x1.5' : '');
  const tmpP = { x: 0, y: 0, visible: false };
  const rows = [];
  function refresh(st) {
    me = st.me; const srv = source.srvNow(); const now = performance.now();
    if (me) {
      setTxt('name', nameEl, me.name || '...'); setTxt('lv', lvl, String(me.level | 0));
      const i = Math.max(0, Math.min(5, (me.level | 0) - 1)), span = i === 5 ? 1 : LEVEL_XP[i + 1] - LEVEL_XP[i], p = i === 5 ? 100 : Math.max(0, Math.min(100, ((me.xp | 0) - LEVEL_XP[i]) / span * 100));
      const pr = Math.round(p); if (last.xp !== pr) { last.xp = pr; ring.style.setProperty('--p', pr + '%'); }
      setTxt('sub', sub, `${levelTitle(me.level)} | ${me.score | 0} pts${st.crownSid === source.localId ? ' | TECH LEAD' : ''}`);
      setW('hp', hpF, me.maxHealth ? me.health / me.maxHealth * 100 : 0); setW('en', enF, me.maxEnergy ? me.energy / me.maxEnergy * 100 : 0);
      // Cyber-IDE Fever Gauge
      const c = me.broken ? 0 : (me.combo | 0);
      if (c > lastSeenCombo) {
        if (comboExpireAt <= now) { comboWindowMs = 1500; comboExpireAt = now + 1500; }
      }
      lastSeenCombo = c;
      if (c >= 3) {
        const col = comboCol(c);
        combo.style.display = 'block';
        combo.style.setProperty('--fc', col);
        combo.classList.toggle('tier-fever', c >= 5 && c < 10);
        combo.classList.toggle('tier-overdrive', c >= 10);
        setTxt('comboNum', comboNum, `COMBO ${c}`);
        setTxt('comboTier', comboTier, comboTierTxt(c));
      } else if (last.comboNum !== '') {
        last.comboNum = '';
        last.comboTier = '';
        combo.style.display = 'none';
        combo.classList.remove('tier-fever', 'tier-overdrive');
      }
      // KO Streak chip
      if (me.broken) myKoStreak = 0;
      if (myKoStreak >= 2 && !me.broken) {
        streakEl.style.display = 'inline-flex';
        setTxt('streakTxt', streakTxt, `${tr('arena.streak', 'KO STREAK')} x${myKoStreak}`);
        const tag = streakTagFor(myKoStreak);
        if (tag) { streakTag.style.display = 'inline-block'; setTxt('streakTag', streakTag, tag); }
        else streakTag.style.display = 'none';
      } else if (last.streakTxt !== '') {
        last.streakTxt = '';
        streakEl.style.display = 'none';
      }
      if ((me.level | 0) > lastLevel && lastLevel) pushBanner({ title: `PROMOTED: ${levelTitle(me.level)}`, sub: 'You got bigger. So did your responsibilities.', color: '#ffd23f' });
      lastLevel = me.level | 0;
      // skill buttons
      for (const [k] of SK) {
        const b = btns[k], cost = skillCost(k, st), ok = !me.broken && (me.energy | 0) >= cost;
        const cdMs = (me['cd' + k.toUpperCase()] || 0) - srv; b.classList.toggle('off', !ok || cdMs > 0);
        setTxt('c' + k, b._cost, st.event === 'hackathon' ? 'FREE' : String(cost));
        b._cd.style.setProperty('--cd', cdMs > 0 ? Math.min(100, cdMs / 80) + '%' : '0%');
      }
      // broken overlay
      if (me.broken) {
        brokenEl.style.display = 'grid';
        const left = Math.max(0, Math.ceil(((me.brokenUntil || 0) - srv) / 1000));
        brokenH.textContent = 'LAPTOP BROKEN';
        setTxt('bk', brokenP, `IT says ${left}s. IT is lying.`);
        if (activeBuff) { activeBuff = null; buffEl.style.display = 'none'; }
      } else brokenEl.style.display = 'none';
    }
    // leaderboard
    rows.length = 0; st.players.forEach((p, sid) => rows.push({ p, sid })); rows.sort((a, b) => b.p.score - a.p.score);
    let h = '', n = 0; const shown = rows.slice(0, 6);
    if (me && !shown.some((r) => r.sid === source.localId)) { const mine = rows.find((r) => r.sid === source.localId); if (mine) shown[5] = mine; }
    lb.textContent = ''; lb.appendChild(el('h4', '', 'LEADERBOARD'));
    for (const r of shown) {
      if (!r) continue;
      n++;
      const d = el('div', r.sid === source.localId ? 'me' : '');
      const crown = r.sid === st.crownSid;
      const whoSpan = el('span', 'bsa-lb-row');
      if (crown) {
        const ic = el('span');
        ic.innerHTML = ARENA_ICONS.crown;
        whoSpan.appendChild(ic);
      }
      whoSpan.appendChild(document.createTextNode(`${r.p.isBot ? '[BOT] ' : ''}${(r.p.name || '?').slice(0, 11)}${crown && st.bounty ? ` (+${st.bounty} XP)` : ''}`));
      d.append(whoSpan, el('span', '', String(r.p.score | 0)));
      lb.appendChild(d);
    }
    // event bar
    if (st.event) {
      const def = defs()[st.event] || { title: st.event.replace(/_/g, ' ').toUpperCase(), color: '#ff9800' };
      ev.style.display = 'block'; ev.style.setProperty('--c', def.color || '#ff9800'); setTxt('evt', evT, `${def.title} | ${Math.max(0, Math.ceil(st.eventLeftMs / 1000))}s`); evB.style.width = (st.eventTotalMs > 0 ? Math.max(0, Math.min(100, st.eventLeftMs / st.eventTotalMs * 100)) : 100) + '%';
    } else ev.style.display = 'none';
    // boss bar (enraged state + active slam incoming badge)
    const b = view.boss;
    if (b && b.alive) {
      const enr = b.phase >= 2;
      bossEl.style.display = 'block';
      bossEl.classList.toggle('enraged', enr);
      bossF.style.width = Math.max(0, b.hp / Math.max(1, b.maxHp) * 100) + '%';
      setTxt('bt', bossTxt, `${b.hp | 0} / ${b.maxHp | 0}${enr ? `  |  ${tr('arena.bossEnraged', 'ENRAGED')}` : ''}`);
      let slamActive = false;
      for (let idx = 0; idx < slamPings.length; idx++) {
        if (!slamPings[idx].hit && now < slamPings[idx].t0 + slamPings[idx].ms) { slamActive = true; break; }
      }
      slamWarnEl.classList.toggle('on', slamActive);
      if (slamActive) setTxt('slamWarn', slamWarnTxt, tr('arena.slamWarn', 'SLAM INCOMING'));
    } else {
      bossEl.style.display = 'none';
      bossEl.classList.remove('enraged');
      slamWarnEl.classList.remove('on');
    }
  }
  function drawMinimap(st) {
    const g = mmg, now = performance.now();
    g.fillStyle = '#0c1018'; g.fillRect(0, 0, MW, MH); const kx = MW / WORLD_W, ky = MH / WORLD_H;
    g.fillStyle = '#3b4a6b'; st.obstacles.forEach((o) => g.fillRect(o.x * kx, o.y * ky, Math.max(2, o.w * kx), Math.max(2, o.h * ky)));
    g.fillStyle = '#7ed957'; st.bugs.forEach((b) => { if (b.alive && !b.hidden) g.fillRect(b.x * kx - 1, b.y * ky - 1, 2, 2); });
    // Color-coded Office Power-Up diamonds on minimap
    st.pickups.forEach((p, id) => {
      if (!p.alive) return;
      const kind = parseArenaPickupKind(id);
      const meta = ARENA_PICKUP_META[kind] || ARENA_PICKUP_META.med;
      const px = p.x * kx, py = p.y * ky, sz = kind === 'med' ? 2.6 : 3.6;
      g.fillStyle = meta.hex;
      g.beginPath();
      g.moveTo(px, py - sz); g.lineTo(px + sz, py); g.lineTo(px, py + sz); g.lineTo(px - sz, py);
      g.closePath();
      g.fill();
      if (kind !== 'med') {
        g.strokeStyle = kind === 'duck' ? '#39c2ff' : kind === 'hotfix' ? '#ff4f8b' : '#fff3c4';
        g.lineWidth = 1;
        g.stroke();
      }
    });
    g.fillStyle = '#6bd45a'; st.clouds.forEach((c) => { g.beginPath(); g.arc(c.x * kx, c.y * ky, 3, 0, 7); g.fill(); });
    // Boss Slam radar pulses on minimap
    for (let i = slamPings.length - 1; i >= 0; i--) {
      const sp = slamPings[i];
      const u = (now - sp.t0) / sp.ms;
      if (u >= 1) { slamPings.splice(i, 1); continue; }
      const sx = sp.x * kx, sy = sp.y * ky;
      const baseR = Math.max(4, sp.r * kx);
      if (sp.hit) {
        g.strokeStyle = `rgba(255,210,63,${(1 - u).toFixed(2)})`;
        g.lineWidth = 1.6;
        g.beginPath(); g.arc(sx, sy, baseR * (0.6 + u * 1.1), 0, Math.PI * 2); g.stroke();
      } else {
        const hot = u > 0.78;
        g.fillStyle = hot ? 'rgba(255,210,63,0.34)' : 'rgba(255,59,59,0.24)';
        g.beginPath(); g.arc(sx, sy, baseR, 0, Math.PI * 2); g.fill();
        g.strokeStyle = hot ? '#ffd23f' : '#ff3b3b';
        g.lineWidth = 1.4;
        g.beginPath(); g.arc(sx, sy, baseR * (1.15 - u * 0.35), 0, Math.PI * 2); g.stroke();
        g.beginPath();
        g.moveTo(sx - baseR - 2, sy); g.lineTo(sx + baseR + 2, sy);
        g.moveTo(sx, sy - baseR - 2); g.lineTo(sx, sy + baseR + 2);
        g.stroke();
      }
    }
    st.players.forEach((p, sid) => { g.fillStyle = sid === source.localId ? '#ffd23f' : sid === st.crownSid ? '#ffd700' : p.isBot ? '#8fa3c7' : '#39c2ff'; g.fillRect(p.x * kx - 2, p.y * ky - 2, sid === source.localId ? 5 : 4, sid === source.localId ? 5 : 4); });
    const b = view.boss;
    if (b && b.alive) {
      const bx = b.x * kx, by = b.y * ky;
      if (b.phase >= 2) {
        g.strokeStyle = '#ffd23f'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(bx, by, 7 + Math.sin(now * 0.015) * 1.5, 0, Math.PI * 2); g.stroke();
      }
      g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(bx, by, 5, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.strokeRect(0, 0, MW, MH);
  }
  function updateLiveBars(now) {
    if (lastSeenCombo >= 3 && combo.style.display !== 'none') {
      const left = Math.max(0, comboExpireAt - now);
      const frac = Math.max(0, Math.min(1, left / Math.max(1, comboWindowMs)));
      comboFill.style.transform = `scaleX(${frac.toFixed(3)})`;
    }
    if (activeBuff) {
      const left = activeBuff.endMs - now;
      if (left <= 0) {
        activeBuff = null;
        buffEl.style.display = 'none';
      } else {
        const frac = Math.max(0, Math.min(1, left / activeBuff.durMs));
        buffFill.style.transform = `scaleX(${frac.toFixed(3)})`;
        setTxt('buffTime', buffTime, `${(left / 1000).toFixed(1)}s`);
      }
    }
  }
  function update(dt, nowMs) {
    if (dead) return;
    tNow = nowMs;
    updateLiveBars(performance.now());
    acc += dt;
    const step = slamPings.length > 0 ? 0.05 : 0.1;
    if (acc < step) return;
    acc = 0;
    const st = source.state(); refresh(st); drawMinimap(st);
  }
  return {
    update, toast, banner: pushBanner, showModal, closeModal, openChat,
    dispose() { dead = true; offs.forEach((f) => f()); timers.forEach(clearTimeout); clearTimeout(bannerT); clearTimeout(toastT); root.remove(); style.remove(); modal.remove(); },
  };
}
