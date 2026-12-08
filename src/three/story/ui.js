// story/ui.js - Zero-emoji Cyber-IDE Story Mode DOM HUD for the 3D renderer:
// chamfered HUD chips, objective tracker, dynamic Boss Health Bar widget (Phase I/II badge,
// damage-lag bar, telegraph warning pill, Phase Shift flash banner), dialogue box with
// champion crests & painted inline speaker SVGs, TALK prompt, and FLOOR CLEARED panel.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// createStoryUi({ source, floor, project, onAgain, onChampion, onMenu }) -> { onMsg(m), update(nowMs), dispose() }
import { CHAMPIONS } from '../../../shared/moba/champions.js';
import { AudioManager } from '../../core/AudioManager.js';
import { SaveManager } from '../../core/SaveManager.js';
import { STORY_FLOORS, fmtRunTime } from '../../story2/catalog.js';
import { hudIconHtml, statIconHtml } from '../hud/shop.js';
import { champCrestSvg } from '../hud/select-icons.js';

const TYPE_MS = 22;
const HOLD_MS = 2300;
const PHASE_BANNER_MS = 1400;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sfx = (fn, ...a) => { try { AudioManager[fn] && AudioManager[fn](...a); } catch (_) { /* audio optional */ } };
const stripEmoji = (s) => String(s || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s{2,}/g, ' ').trim();
const toHexCss = (v, fb = '#ff9800') => {
  if (typeof v === 'string' && /^#/.test(v)) return v;
  if (Number.isFinite(v)) return '#' + ((v >>> 0) & 0xffffff).toString(16).padStart(6, '0');
  return fb;
};

// Local crisp 36x36 painted inline SVG speaker badges (unique bsst-* IDs, zero SVG filter tags, zero emojis)
const RUBBER_DUCK_SVG = `<svg viewBox="0 0 36 36" width="52" height="52" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="bsst-duck-bg" x1="4" y1="3" x2="32" y2="33" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#17263f"/><stop offset="100%" stop-color="#0a1222"/>
    </linearGradient>
    <linearGradient id="bsst-duck-body" x1="10" y1="8" x2="26" y2="29" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#fff08a"/><stop offset="55%" stop-color="#ffd23f"/><stop offset="100%" stop-color="#e59b14"/>
    </linearGradient>
    <linearGradient id="bsst-duck-bill" x1="22" y1="14" x2="31" y2="19" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ff9a2e"/><stop offset="100%" stop-color="#e8581c"/>
    </linearGradient>
  </defs>
  <polygon points="18,2 32,9.5 32,26.5 18,34 4,26.5 4,9.5" fill="url(#bsst-duck-bg)" stroke="#ffd23f" stroke-width="1.6"/>
  <path d="M9.5 23.5C9.5 19.6 12.6 17.6 16.8 17.6H22.2C25.2 17.6 27 19.8 27 22.6C27 26.2 23.8 28.4 18.2 28.4C12.8 28.4 9.5 26.6 9.5 23.5Z" fill="url(#bsst-duck-body)" stroke="#7a4e08" stroke-width="1.1"/>
  <path d="M12.2 23.2C14.2 21.4 18.6 21.2 21.6 23.2C19.8 25.4 15.2 25.8 12.2 23.2Z" fill="#f3b21c" stroke="#99640b" stroke-width="0.9"/>
  <circle cx="19.2" cy="14.2" r="5.5" fill="url(#bsst-duck-body)" stroke="#7a4e08" stroke-width="1.1"/>
  <path d="M23.8 13.6L30.2 14.8C30.8 15 30.8 16.4 30 16.8L23.5 17.4Z" fill="url(#bsst-duck-bill)" stroke="#7a2c08" stroke-width="0.9" stroke-linejoin="round"/>
  <circle cx="21.4" cy="13.1" r="1.45" fill="#09111f"/>
  <circle cx="21.9" cy="12.6" r="0.55" fill="#39c2ff"/>
  <path d="M16.2 10.6C17.2 9.4 19.2 9.2 20.6 9.8" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" opacity="0.75"/>
</svg>`;

const STICKY_NOTE_SVG = `<svg viewBox="0 0 36 36" width="52" height="52" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="bsst-note-bg" x1="3" y1="3" x2="33" y2="33" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#19243b"/><stop offset="100%" stop-color="#0a111f"/>
    </linearGradient>
    <linearGradient id="bsst-note-paper" x1="8" y1="7" x2="28" y2="29" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#fff89c"/><stop offset="70%" stop-color="#ffe759"/><stop offset="100%" stop-color="#e3be26"/>
    </linearGradient>
    <linearGradient id="bsst-note-fold" x1="21" y1="22" x2="28" y2="29" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#d4aa16"/><stop offset="100%" stop-color="#a6800c"/>
    </linearGradient>
  </defs>
  <rect x="2.5" y="2.5" width="31" height="31" rx="5" fill="url(#bsst-note-bg)" stroke="#ffe759" stroke-width="1.5"/>
  <path d="M8.5 8H27.5V22.5L21.5 28.5H8.5V8Z" fill="url(#bsst-note-paper)" stroke="#8c6d0b" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M21.5 28.5V22.5H27.5L21.5 28.5Z" fill="url(#bsst-note-fold)" stroke="#8c6d0b" stroke-width="0.9" stroke-linejoin="round"/>
  <circle cx="18" cy="8.2" r="2.1" fill="#39c2ff" stroke="#081322" stroke-width="0.9"/>
  <path d="M11.6 13.8H24.2M11.6 17.6H22.4M11.6 21.4H18.6" stroke="#5e4b08" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;

const SYSTEM_SPEAKER_SVG = `<svg viewBox="0 0 36 36" width="52" height="52" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="bsst-sys-bg" x1="3" y1="3" x2="33" y2="33" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#13253b"/><stop offset="100%" stop-color="#08111e"/>
    </linearGradient>
  </defs>
  <polygon points="18,2.5 32,10 32,26 18,33.5 4,26 4,10" fill="url(#bsst-sys-bg)" stroke="#39c2ff" stroke-width="1.6"/>
  <path d="M11.5 14L16 18L11.5 22M18 22H24.5" stroke="#39c2ff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const BARISTA_SVG = `<svg viewBox="0 0 36 36" width="52" height="52" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="bsst-bar-bg" x1="3" y1="3" x2="33" y2="33" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2c1d12"/><stop offset="100%" stop-color="#0d0a0c"/>
    </linearGradient>
    <linearGradient id="bsst-bar-cup" x1="9" y1="13" x2="25" y2="29" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#fff4db"/><stop offset="65%" stop-color="#e7cfa6"/><stop offset="100%" stop-color="#b9935f"/>
    </linearGradient>
  </defs>
  <polygon points="18,2 32,9.5 32,26.5 18,34 4,26.5 4,9.5" fill="url(#bsst-bar-bg)" stroke="#ffb347" stroke-width="1.6"/>
  <path d="M9.5 15H23.5V23.2C23.5 26 21.2 28.2 18.4 28.2H14.6C11.8 28.2 9.5 26 9.5 23.2V15Z" fill="url(#bsst-bar-cup)" stroke="#6e471c" stroke-width="1.2"/>
  <path d="M23.5 17H26.2C27.8 17 29 18.2 29 19.8C29 21.4 27.8 22.6 26.2 22.6H23.5" stroke="#e7cfa6" stroke-width="2" stroke-linecap="round"/>
  <rect x="10.8" y="16" width="11.4" height="2.4" rx="1" fill="#5e3214"/>
  <path d="M13 12.2C13 10.4 14.6 10 14.6 8.2M17 12.2C17 10.4 18.6 10 18.6 8.2M21 12.2C21 10.4 22.6 10 22.6 8.2" stroke="#ffd27a" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

const TESTER_SVG = `<svg viewBox="0 0 36 36" width="52" height="52" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="bsst-tst-bg" x1="3" y1="3" x2="33" y2="33" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0d2534"/><stop offset="100%" stop-color="#07111a"/>
    </linearGradient>
    <linearGradient id="bsst-tst-lens" x1="10" y1="9" x2="22" y2="21" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#a5f3fc" stop-opacity="0.35"/><stop offset="100%" stop-color="#0ac8b9" stop-opacity="0.12"/>
    </linearGradient>
  </defs>
  <polygon points="18,2 32,9.5 32,26.5 18,34 4,26.5 4,9.5" fill="url(#bsst-tst-bg)" stroke="#5ef2e6" stroke-width="1.6"/>
  <circle cx="16.2" cy="15.2" r="7.2" fill="url(#bsst-tst-lens)" stroke="#5ef2e6" stroke-width="1.8"/>
  <line x1="21.5" y1="20.6" x2="27.4" y2="26.5" stroke="#ffd23f" stroke-width="2.6" stroke-linecap="round"/>
  <ellipse cx="16.2" cy="15.4" rx="2.6" ry="3.2" fill="#ff5e5e" stroke="#180a0c" stroke-width="0.9"/>
  <path d="M12.6 13.6L14 14.4M12.4 16.4L13.8 16M19.8 13.6L18.4 14.4M20 16.4L18.6 16" stroke="#ffd23f" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M8.5 26.8L10.6 28.8L14.5 24.8" stroke="#52e07a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const GUARD_SVG = `<svg viewBox="0 0 36 36" width="52" height="52" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="bsst-grd-bg" x1="3" y1="3" x2="33" y2="33" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#22123c"/><stop offset="100%" stop-color="#0b0716"/>
    </linearGradient>
    <linearGradient id="bsst-grd-shd" x1="9" y1="8" x2="27" y2="28" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#3a1f66"/><stop offset="100%" stop-color="#180d2d"/>
    </linearGradient>
  </defs>
  <polygon points="18,2 32,9.5 32,26.5 18,34 4,26.5 4,9.5" fill="url(#bsst-grd-bg)" stroke="#c084fc" stroke-width="1.6"/>
  <path d="M18 7.5L26.5 11.2V18.4C26.5 23.4 22.8 27.3 18 29.2C13.2 27.3 9.5 23.4 9.5 18.4V11.2L18 7.5Z" fill="url(#bsst-grd-shd)" stroke="#c084fc" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M15 16.2V14.4C15 12.7 16.3 11.4 18 11.4C19.7 11.4 21 12.7 21 14.4V16.2" stroke="#39e8ff" stroke-width="1.6" stroke-linecap="round"/>
  <rect x="13.6" y="16.2" width="8.8" height="6.8" rx="1.6" fill="#0d081c" stroke="#e879f9" stroke-width="1.3"/>
  <circle cx="18" cy="19.2" r="1.25" fill="#e879f9"/>
  <path d="M18 20.4V21.7" stroke="#e879f9" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M12.2 13.4H23.8" stroke="#39e8ff" stroke-width="0.9" stroke-opacity="0.55" stroke-linecap="round"/>
</svg>`;

const CLOUDY_SVG = `<svg viewBox="0 0 36 36" width="52" height="52" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="bsst-cld-bg" x1="3" y1="3" x2="33" y2="33" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0b2832"/><stop offset="100%" stop-color="#06121b"/>
    </linearGradient>
    <linearGradient id="bsst-cld-body" x1="8" y1="10" x2="28" y2="23" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1e4d60"/><stop offset="100%" stop-color="#0d2433"/>
    </linearGradient>
  </defs>
  <polygon points="18,2 32,9.5 32,26.5 18,34 4,26.5 4,9.5" fill="url(#bsst-cld-bg)" stroke="#00f5d4" stroke-width="1.6"/>
  <path d="M12.2 21.8H24.4C26.5 21.8 28.2 20.1 28.2 18C28.2 16 26.7 14.4 24.8 14.2C24.1 11.4 21.6 9.4 18.6 9.4C15.4 9.4 12.8 11.7 12.3 14.7C10.3 15 8.8 16.7 8.8 18.8C8.8 20.5 10.3 21.8 12.2 21.8Z" fill="url(#bsst-cld-body)" stroke="#00f5d4" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M13 21.8V26.4M18 21.8V27.6M23 21.8V26.4" stroke="#39e8ff" stroke-width="1.4" stroke-linecap="round"/>
  <circle cx="13" cy="27.2" r="1.5" fill="#00f5d4"/>
  <circle cx="18" cy="28.4" r="1.7" fill="#ffd23f"/>
  <circle cx="23" cy="27.2" r="1.5" fill="#00f5d4"/>
  <path d="M14.5 16.6H22.2" stroke="#7efce8" stroke-width="1.4" stroke-linecap="round"/>
</svg>`;

const SPEAKER = {
  duck: { svg: RUBBER_DUCK_SVG, name: 'RUBBER DUCK', border: '#ffd23f' },
  note: { svg: STICKY_NOTE_SVG, name: 'STICKY NOTE', border: '#ffe759' },
  barista: { svg: BARISTA_SVG, name: 'BARISTA', border: '#ffb347' },
  tester: { svg: TESTER_SVG, name: 'QA TESTER', border: '#5ef2e6' },
  guard: { svg: GUARD_SVG, name: 'SECOPS GUARD', border: '#c084fc' },
  cloudy: { svg: CLOUDY_SVG, name: 'CLOUDY', border: '#00f5d4' },
};

const BOSS_META = {
  boss_pm: {
    name: 'PRODUCT MANAGER',
    title: 'Scope Creep Overlord',
    color: '#b084ff',
    phase2Label: 'SCOPE PIVOT',
    phase2Color: '#c084fc',
  },
  boss_legacy: {
    name: 'LEGACY BOSS',
    title: 'COBOL Monolith',
    color: '#ff9800',
    phase2Label: 'UNHANDLED EXCEPTION',
    phase2Color: '#ff7043',
  },
  boss_deadline: {
    name: 'THE DEADLINE',
    title: 'Midnight Crunch Avatar',
    color: '#ff3b3b',
    phase2Label: 'OVERTIME ENRAGE',
    phase2Color: '#ff2942',
  },
  boss_architect: {
    name: 'THE ARCHITECT',
    title: 'Microservices Overlord',
    color: '#00d9ff',
    phase2Label: 'CIRCULAR IMPORT',
    phase2Color: '#22e8ff',
  },
  boss_ci: {
    name: 'THE BROKEN PIPELINE',
    title: 'CI/CD Overload',
    color: '#ff5252',
    phase2Label: 'DEPLOY ROLLBACK',
    phase2Color: '#ffd23f',
  },
  boss_zero_day: {
    name: 'ZERO-DAY AUDITOR',
    title: 'SecOps Breach',
    color: '#c084fc',
    phase2Label: 'KERNEL PANIC',
    phase2Color: '#e879f9',
  },
  boss_deadline_prime: {
    name: 'THE DEADLINE PRIME',
    title: 'Production Cutover',
    color: '#ff2942',
    phase2Label: 'ZERO-HOUR MERGE',
    phase2Color: '#ff9800',
    phase3Label: 'PROD MELTDOWN',
    phase3Color: '#00f5d4',
    phases: 3,
  },
};

const CSS = `
#bs3d-story{position:fixed;inset:0;z-index:30;pointer-events:none;font:13px Consolas,"Courier New",monospace;color:#eef3ff}
#bs3d-story [hidden]{display:none!important}
#bs3d-story .bsi{display:inline-flex;align-items:center;justify-content:center;line-height:0;flex-shrink:0}
#bs3d-story .top{position:absolute;left:50%;top:46px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:5px;max-width:min(54vw,600px);width:max-content}
#bs3d-story .chips{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
#bs3d-story .chip{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;background:rgba(8,15,25,.90);border:1px solid rgba(57,194,255,.55);border-top-color:rgba(126,220,255,.78);clip-path:polygon(6px 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%,0 6px);font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:.04em;white-space:nowrap;backdrop-filter:blur(6px);box-shadow:0 4px 14px rgba(0,0,0,.45)}
#bs3d-story .obj{display:inline-flex;align-items:center;gap:7px;padding:5px 14px;background:rgba(8,15,25,.92);border:1.5px solid rgba(255,210,63,.85);clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px);color:#ffe9a6;font:700 13px Consolas,"Courier New",monospace;letter-spacing:.03em;text-align:center;backdrop-filter:blur(6px);box-shadow:0 4px 16px rgba(0,0,0,.5)}
#bs3d-story .obj.pop{animation:stypop .36s ease-out}
#bs3d-story .opt{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#9fe39f;background:rgba(8,15,25,.82);border:1px solid rgba(126,217,87,.35);padding:2px 10px;border-radius:3px}
@keyframes stypop{from{transform:scale(1.14)}to{transform:scale(1)}}
@keyframes styphase{0%{opacity:0;transform:translateY(-8px) scale(.92)}14%{opacity:1;transform:translateY(0) scale(1.03)}84%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(-4px) scale(.98)}}
@keyframes stypulse{0%,100%{opacity:.82}50%{opacity:1}}

/* Dynamic Boss Health Bar Widget */
#bs3d-story .sty-boss{--bc:#ff9800;width:min(460px,86vw);margin-top:4px;padding:7px 12px 8px;background:rgba(8,15,25,.93);border:1.5px solid var(--bc);border-top-width:2px;clip-path:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px);backdrop-filter:blur(8px);box-shadow:0 8px 24px rgba(0,0,0,.62),inset 0 0 18px rgba(0,0,0,.45)}
#bs3d-story .sty-boss-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px}
#bs3d-story .sty-boss-id{display:flex;align-items:center;gap:7px;min-width:0}
#bs3d-story .sty-boss-nm{font:900 13px "Segoe UI",Arial,sans-serif;letter-spacing:.08em;color:#f8fafc;white-space:nowrap}
#bs3d-story .sty-boss-tt{font:600 11px Consolas,"Courier New",monospace;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#bs3d-story .sty-boss-ph{padding:2px 7px;border-radius:2px;font:800 10px Consolas,"Courier New",monospace;letter-spacing:.09em;color:#ffd23f;background:rgba(255,210,63,.12);border:1px solid rgba(255,210,63,.45);white-space:nowrap;flex-shrink:0}
#bs3d-story .sty-boss-ph.is-p2{color:#ffffff;background:var(--bc);border-color:#ffffff;box-shadow:0 0 10px var(--bc);animation:stypulse 1s ease-in-out infinite}
#bs3d-story .sty-boss-ph.is-p3{color:#051418;background:#00f5d4;border-color:#ffffff;box-shadow:0 0 14px rgba(0,245,212,.85);animation:stypulse .7s ease-in-out infinite}
#bs3d-story .sty-boss-track{position:relative;height:16px;background:rgba(4,8,15,.95);border:1px solid rgba(148,163,184,.35);overflow:hidden;border-radius:2px}
#bs3d-story .sty-boss-lag{position:absolute;inset:0 auto 0 0;background:linear-gradient(90deg,#f59e0b,#fffbeb);width:100%;transition:none}
#bs3d-story .sty-boss-fill{position:absolute;inset:0 auto 0 0;background:linear-gradient(180deg,rgba(255,255,255,.28),rgba(0,0,0,.18)),var(--bc);width:100%}
#bs3d-story .sty-boss-notch{position:absolute;top:0;bottom:0;left:50%;width:2px;background:rgba(255,255,255,.65);box-shadow:0 0 4px #000}
#bs3d-story .sty-boss-hp{position:absolute;right:7px;top:50%;transform:translateY(-50%);font:800 11px Consolas,"Courier New",monospace;font-variant-numeric:tabular-nums;color:#ffffff;text-shadow:0 1px 3px #000,0 0 2px #000}
#bs3d-story .sty-boss-tele{margin-top:6px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:3px 8px;background:rgba(255,59,59,.14);border:1px solid rgba(255,210,63,.65);border-radius:2px;font:800 11px Consolas,"Courier New",monospace;letter-spacing:.06em;color:#ffe69c;animation:stypulse .55s ease-in-out infinite}
#bs3d-story .sty-boss-tele-txt{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
#bs3d-story .sty-boss-tele-bar{flex:1;max-width:130px;height:5px;background:rgba(0,0,0,.55);border-radius:2px;overflow:hidden}
#bs3d-story .sty-boss-tele-bar i{display:block;height:100%;width:0%;background:linear-gradient(90deg,#ffd23f,#ff3b3b)}
#bs3d-story .sty-phase-banner{--pc:#ff9800;margin-top:4px;display:inline-flex;align-items:center;gap:8px;padding:6px 16px;background:rgba(10,16,28,.95);border:1.5px solid var(--pc);clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px);color:#ffffff;font:900 13px "Segoe UI",Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;box-shadow:0 0 20px rgba(0,0,0,.65);animation:styphase 1.4s ease-out forwards}

/* Dialogue & Talk Prompt */
#bs3d-story .dlg{position:absolute;left:50%;bottom:232px;transform:translateX(-50%);width:min(760px,94vw);box-sizing:border-box;display:flex;gap:14px;align-items:center;padding:12px 16px;min-height:96px;background:rgba(8,15,25,.94);border:2px solid #ffd23f;clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px);pointer-events:auto;cursor:pointer;backdrop-filter:blur(8px);box-shadow:0 12px 30px rgba(0,0,0,.62)}
#bs3d-story .por{flex:0 0 68px;height:68px;border-radius:8px;background:#0d182b;border:2px solid #39c2ff;display:flex;align-items:center;justify-content:center;overflow:hidden}
#bs3d-story .por svg{display:block}
#bs3d-story .nm{font:900 13px "Segoe UI",Arial,sans-serif;letter-spacing:.08em;color:#ffd23f;text-shadow:0 1px 2px #000;margin-bottom:4px}
#bs3d-story .tx{font-size:15px;line-height:1.38;min-height:3.6em;color:#edf4ff}
#bs3d-story .hint{position:absolute;right:12px;bottom:6px;display:inline-flex;align-items:center;gap:5px;font-size:11px;color:#8fa3c6;letter-spacing:.05em}
#bs3d-story .sty-kbd{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:18px;padding:0 5px;background:rgba(57,194,255,.16);border:1px solid rgba(57,194,255,.6);border-radius:3px;font:800 11px Consolas,"Courier New",monospace;color:#e6f7ff;line-height:1}
#bs3d-story .talk{position:absolute;left:50%;bottom:342px;transform:translateX(-50%);display:inline-flex;align-items:center;gap:8px;padding:9px 18px;background:rgba(10,34,24,.95);border:1.5px solid #7ed957;clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px);font:900 14px "Segoe UI",Arial,sans-serif;letter-spacing:.06em;color:#ffffff;pointer-events:auto;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.55)}
#bs3d-story .talk:hover{background:rgba(18,54,36,.98)}
#bs3d-story .bub{position:absolute;left:0;top:0;display:inline-flex;align-items:center;gap:4px;padding:4px 8px;background:rgba(8,15,25,.92);border:1.5px solid #7ed957;border-radius:6px;color:#7ed957;font:900 11px Consolas,"Courier New",monospace;box-shadow:0 4px 12px rgba(0,0,0,.55);will-change:transform}

/* Floor Cleared Overlay */
.bsx-end{display:none!important}
#bs3d-story .clr{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(4,8,16,.68);backdrop-filter:blur(4px);pointer-events:auto;animation:stypop .25s ease-out}
#bs3d-story .box{width:min(540px,92vw);max-height:90vh;overflow-y:auto;padding:24px 22px;background:rgba(8,15,25,.97);border:2px solid #ffd23f;clip-path:polygon(14px 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%,0 14px);text-align:center;box-shadow:0 18px 48px rgba(0,0,0,.72)}
#bs3d-story .box.is-finale{width:min(620px,94vw);border-color:#00f5d4;background:linear-gradient(160deg,rgba(8,26,34,.97),rgba(8,14,24,.98) 55%,rgba(22,18,8,.97));box-shadow:0 22px 60px rgba(0,0,0,.82),0 0 36px rgba(0,245,212,.32)}
#bs3d-story .box.is-finale h2{color:#00f5d4;font-size:24px}
#bs3d-story .box .epi-tag{display:inline-flex;align-items:center;gap:6px;margin-bottom:8px;padding:3px 10px;border-radius:3px;background:rgba(0,245,212,.14);border:1px solid rgba(0,245,212,.68);color:#7efce8;font:800 11px Consolas,"Courier New",monospace;letter-spacing:.12em}
#bs3d-story .box .epi-floors{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-top:12px}
#bs3d-story .box .epi-fl{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px;border-radius:4px;background:rgba(12,24,36,.86);border:1px solid rgba(57,194,255,.32);font-size:10.5px}
#bs3d-story .box .epi-fl.ok{border-color:rgba(0,245,212,.68);background:rgba(8,38,42,.72)}
#bs3d-story .box .epi-fl b{color:#eef6ff;font-size:11px;white-space:nowrap}
#bs3d-story .box .epi-fl span{color:#00f5d4;font-weight:800;font-variant-numeric:tabular-nums}
#bs3d-story .box .epi-fl.miss span{color:#64748b}
#bs3d-story .box h2{margin:0 0 6px;display:inline-flex;align-items:center;justify-content:center;gap:10px;font:900 28px "Segoe UI",Arial,sans-serif;letter-spacing:.08em;color:#ffd23f}
#bs3d-story .box .sub{font:700 13px Consolas,"Courier New",monospace;letter-spacing:.06em;color:#9fb4d8;margin-bottom:16px}
#bs3d-story .box .stats{display:flex;flex-direction:column;gap:8px;padding:12px 14px;background:rgba(15,24,42,.75);border:1px solid rgba(57,194,255,.28);border-radius:4px;text-align:left}
#bs3d-story .box .stat-row{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:15px}
#bs3d-story .box .stat-lbl{display:inline-flex;align-items:center;gap:8px;color:#c7d6ee}
#bs3d-story .box .stat-val{display:inline-flex;align-items:center;gap:6px;font-weight:800;color:#ffffff;font-variant-numeric:tabular-nums}
#bs3d-story .box .best-tag{display:inline-flex;align-items:center;gap:4px;padding:1px 6px;border-radius:3px;background:rgba(255,210,63,.16);border:1px solid rgba(255,210,63,.55);color:#ffd23f;font-size:11px;font-weight:800}
#bs3d-story .box .next-ln{margin-top:12px;font-size:12px;color:#8ea4c9;letter-spacing:.04em}
#bs3d-story .btns{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:18px}
#bs3d-story .btns button{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:11px 16px;min-width:146px;background:#0b1526;color:#ffffff;border:2px solid var(--c);clip-path:polygon(7px 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%,0 7px);font:800 13px "Segoe UI",Arial,sans-serif;letter-spacing:.06em;cursor:pointer}
#bs3d-story .btns button:hover{background:#152540}
@media (max-width:900px),(max-height:460px){
  #bs3d-story .top{top:28px;gap:3px;max-width:min(88vw,520px)}
  #bs3d-story .chips{gap:4px}
  #bs3d-story .chip{padding:2px 7px;font-size:11px;gap:4px}
  #bs3d-story .obj{padding:3px 10px;font-size:11px;gap:5px}
  #bs3d-story .opt{font-size:10px;padding:1px 7px}
  #bs3d-story .sty-boss{width:min(360px,84vw);padding:5px 9px 6px;margin-top:2px}
  #bs3d-story .sty-boss-hd{margin-bottom:3px}
  #bs3d-story .sty-boss-nm{font-size:11px}
  #bs3d-story .sty-boss-tt{display:none}
  #bs3d-story .sty-boss-ph{padding:1px 5px;font-size:9px}
  #bs3d-story .sty-boss-track{height:13px}
  #bs3d-story .sty-boss-hp{font-size:10px}
  #bs3d-story .sty-boss-tele{margin-top:4px;padding:2px 6px;font-size:10px}
  #bs3d-story .dlg{bottom:98px;width:min(560px,92vw);gap:10px;padding:8px 12px;min-height:68px}
  #bs3d-story .por{flex:0 0 48px;height:48px}
  #bs3d-story .por svg{width:40px;height:40px}
  #bs3d-story .nm{font-size:11px;margin-bottom:2px}
  #bs3d-story .tx{font-size:12.5px;line-height:1.3;min-height:2.6em}
  #bs3d-story .hint{font-size:10px;right:8px;bottom:4px}
  #bs3d-story .talk{bottom:176px;padding:6px 14px;font-size:12px;gap:6px}
  #bs3d-story .box{padding:16px 14px}
  #bs3d-story .box h2{font-size:21px}
  #bs3d-story .box.is-finale h2{font-size:17px}
  #bs3d-story .box .epi-floors{grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin-top:8px}
  #bs3d-story .box .epi-fl{padding:4px 2px;font-size:9.5px}
  #bs3d-story .box .epi-fl b{font-size:9.5px}
  #bs3d-story .box .sub{font-size:11px;margin-bottom:10px}
  #bs3d-story .box .stat-row{font-size:13px}
  #bs3d-story .btns{gap:7px;margin-top:12px}
  #bs3d-story .btns button{padding:8px 12px;min-width:116px;font-size:11.5px}
}
@media (max-width:520px){
  #bs3d-story .top{left:calc(108px + env(safe-area-inset-left,0px));right:calc(8px + env(safe-area-inset-right,0px));top:calc(52px + env(safe-area-inset-top,0px));transform:none;width:auto;max-width:none;align-items:stretch;gap:4px}
  #bs3d-story .chips{justify-content:flex-end;gap:4px;max-width:100%}
  #bs3d-story .chip{padding:2px 6px;font-size:10px;max-width:100%}
  #bs3d-story .obj{padding:4px 8px;font-size:10.5px;max-width:100%;white-space:normal;text-align:left;justify-content:flex-start}
  #bs3d-story .opt{font-size:9.5px;padding:2px 7px;max-width:100%;white-space:normal;text-align:left;justify-content:flex-start}
  #bs3d-story .sty-boss{width:100%;max-width:none;padding:5px 8px}
  #bs3d-story .sty-boss-nm{font-size:11px;overflow:hidden;text-overflow:ellipsis}
  #bs3d-story .sty-boss-tele{flex-wrap:wrap;gap:4px}
  #bs3d-story .sty-boss-tele-bar{max-width:none;min-width:72px}
  #bs3d-story .sty-phase-banner{align-self:center;max-width:100%;padding:5px 10px;font-size:11px;letter-spacing:.08em}
  #bs3d-story .dlg{bottom:calc(158px + env(safe-area-inset-bottom,0px));width:calc(100vw - 16px);padding:8px 10px 22px;gap:9px;min-height:68px}
  #bs3d-story .por{flex:0 0 44px;height:44px}
  #bs3d-story .por svg{width:36px;height:36px}
  #bs3d-story .tx{font-size:12px;line-height:1.32;min-height:2.4em}
  #bs3d-story .talk{bottom:calc(258px + env(safe-area-inset-bottom,0px));max-width:calc(100vw - 24px);min-height:42px;padding:8px 14px;font-size:12px}
  #bs3d-story .clr{padding:8px}
  #bs3d-story .box,#bs3d-story .box.is-finale{width:calc(100vw - 16px);max-height:calc(100dvh - 16px);padding:14px 12px}
  #bs3d-story .box h2{font-size:19px;gap:6px;flex-wrap:wrap}
  #bs3d-story .box.is-finale h2{font-size:15.5px}
  #bs3d-story .box .epi-tag{font-size:9.5px;padding:3px 8px;letter-spacing:.08em}
  #bs3d-story .box .epi-floors{grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:5px;margin-top:10px}
  #bs3d-story .box .epi-fl{padding:6px 4px;font-size:10px}
  #bs3d-story .box .epi-fl b{font-size:10.5px}
  #bs3d-story .box .stats{padding:9px 10px;gap:6px}
  #bs3d-story .box .stat-row{font-size:12.5px}
  #bs3d-story .btns{flex-direction:column;gap:7px;margin-top:12px}
  #bs3d-story .btns button{width:100%;min-width:0;min-height:44px;padding:9px 12px;font-size:12.5px}
}
@media (max-height:460px) and (min-width:521px){
  #bs3d-story .box,#bs3d-story .box.is-finale{max-height:calc(100dvh - 14px);padding:12px 14px}
  #bs3d-story .box .stats{padding:7px 10px;gap:5px}
  #bs3d-story .btns{margin-top:10px}
  #bs3d-story .btns button{min-height:40px;padding:7px 12px}
  #bs3d-story .talk{bottom:154px;min-height:40px}
}
`;

export function createStoryUi({ source, floor, project, nextFloor = null, onNextFloor = null, onAgain, onChampion, onMenu } = {}) {
  const styleEl = document.createElement('style');
  styleEl.id = 'bs3d-story-css';
  styleEl.textContent = CSS;
  document.head.appendChild(styleEl);

  const root = document.createElement('div');
  root.id = 'bs3d-story';
  root.innerHTML = `
    <div class="top">
      <div class="chips">
        <span class="chip" data-r="clock"></span>
        <span class="chip" data-r="bugs"></span>
        <span class="chip" data-r="keys"></span>
      </div>
      <div class="obj" data-r="obj" hidden></div>
      <div class="opt" data-r="opt" hidden></div>
      <div class="sty-boss" data-r="boss" hidden>
        <div class="sty-boss-hd">
          <div class="sty-boss-id">
            <span class="sty-boss-ic" data-r="bossIc"></span>
            <span class="sty-boss-nm" data-r="bossNm"></span>
            <span class="sty-boss-tt" data-r="bossTt"></span>
          </div>
          <span class="sty-boss-ph" data-r="bossPh">PHASE I</span>
        </div>
        <div class="sty-boss-track">
          <div class="sty-boss-lag" data-r="bossLag"></div>
          <div class="sty-boss-fill" data-r="bossFill"></div>
          <div class="sty-boss-notch" data-r="bossNotch"></div>
          <span class="sty-boss-hp" data-r="bossHp"></span>
        </div>
        <div class="sty-boss-tele" data-r="bossTele" hidden>
          <span class="sty-boss-tele-txt" data-r="bossTeleTxt"></span>
          <span class="sty-boss-tele-bar"><i data-r="bossTeleFill"></i></span>
        </div>
      </div>
      <div class="sty-phase-banner" data-r="phaseBanner" hidden></div>
    </div>
    <div class="bub" data-r="bub" hidden>${hudIconHtml('chat', 16, '#7ed957')}<span>T</span></div>
    <div class="talk" data-r="talk" hidden></div>
    <div class="dlg" data-r="dlg" hidden>
      <div class="por" data-r="por"></div>
      <div><div class="nm" data-r="nm"></div><div class="tx" data-r="tx"></div></div>
      <span class="hint">CLICK / <kbd class="sty-kbd">T</kbd></span>
    </div>`;
  document.body.appendChild(root);

  const $ = (r) => root.querySelector(`[data-r="${r}"]`);
  const el = {
    clock: $('clock'), bugs: $('bugs'), keys: $('keys'), obj: $('obj'), opt: $('opt'),
    boss: $('boss'), bossIc: $('bossIc'), bossNm: $('bossNm'), bossTt: $('bossTt'),
    bossPh: $('bossPh'), bossLag: $('bossLag'), bossFill: $('bossFill'), bossNotch: $('bossNotch'),
    bossHp: $('bossHp'), bossTele: $('bossTele'), bossTeleTxt: $('bossTeleTxt'), bossTeleFill: $('bossTeleFill'),
    phaseBanner: $('phaseBanner'),
    bub: $('bub'), talk: $('talk'), dlg: $('dlg'), por: $('por'), nm: $('nm'), tx: $('tx'),
  };

  const last = {};
  const setText = (k, v) => { if (last[k] !== v) { last[k] = v; el[k].textContent = v; } };
  const setHtml = (k, v) => { if (last[k] !== v) { last[k] = v; el[k].innerHTML = v; } };
  const show = (k, on) => {
    if (el[k].hidden === on) {
      el[k].hidden = !on;
      if (k === 'dlg' && typeof document !== 'undefined' && document.body) {
        document.body.classList.toggle('bs-story-dlg-open', !!on);
      }
    }
  };

  let q = [], cur = null;
  let objective = { text: '', optional: '' };
  let talkTarget = null, ended = false, disposed = false;
  let clearedStats = null, clearRecord = null, panelTimer = 0;

  // Boss HUD state
  const bossMeta = new Map(); // id -> { id, kind, name, title, phase, color, phase2Color, phase2Label }
  let activeBossId = '';
  let bossLagPct = 1;
  let lastFrameT = performance.now();
  let activeTelegraph = null; // { bossId, ability, startAt, durMs, color }
  let phaseBannerUntil = 0;

  const now = () => performance.now();

  function getBossInfo(u, id) {
    let info = bossMeta.get(id);
    if (!info) {
      const kind = String((u && u.kind) || '');
      const fallback = BOSS_META[kind] || {
        name: String((u && u._spec && u._spec.name) || 'OFFICE BOSS').toUpperCase(),
        title: (u && u._spec && u._spec.title) || 'Priority Escalation',
        color: toHexCss(u && u._spec && u._spec.phase2Color, '#ff9800'),
        phase2Label: (u && u._spec && u._spec.phase2Label) || 'PHASE SHIFT',
        phase2Color: toHexCss(u && u._spec && u._spec.phase2Color, '#ff3b3b'),
      };
      info = {
        id,
        kind,
        name: fallback.name,
        title: fallback.title,
        phase: (u && u._phase) || 1,
        color: fallback.color,
        phase2Color: fallback.phase2Color,
        phase2Label: fallback.phase2Label,
        phase3Color: fallback.phase3Color || toHexCss(u && u._spec && u._spec.phase3Color, '#00f5d4'),
        phase3Label: fallback.phase3Label || (u && u._spec && u._spec.phase3Label) || 'PROD MELTDOWN',
        phases: fallback.phases || ((u && u._spec && u._spec.phase3Pct) ? 3 : 2),
      };
      bossMeta.set(id, info);
    }
    if (u && u._phase && u._phase > info.phase) info.phase = u._phase;
    return info;
  }

  function showPhaseBanner(label, colorHex, phase = 2) {
    const col = toHexCss(colorHex, '#ff9800');
    const roman = phase >= 3 ? 'PHASE III' : 'PHASE II';
    el.phaseBanner.style.setProperty('--pc', col);
    el.phaseBanner.innerHTML = `${hudIconHtml('warn', 16, col)}<span>${roman} &middot; ${esc(String(label || 'ENRAGE').toUpperCase())}</span>`;
    el.phaseBanner.hidden = false;
    el.phaseBanner.style.animation = 'none';
    void el.phaseBanner.offsetWidth;
    el.phaseBanner.style.animation = '';
    phaseBannerUntil = now() + PHASE_BANNER_MS;
  }

  // ----- dialogue (queue, urgent champion lines cut in front of narration, typewriter) -----
  function queueSay(who, line, ttl = 0) {
    if (!line) return;
    const item = { who: String(who || ''), line: String(line), urgent: !!CHAMPIONS[who], until: ttl > 0 ? now() + ttl : 0 };
    if (item.urgent && cur && !cur.urgent) {
      q.unshift({ who: cur.who, line: cur.line, urgent: false });
      q.unshift(item);
      cur = null;
      nextSay();
      return;
    }
    if (item.urgent) {
      let i = 0;
      while (i < q.length && q[i].urgent) i++;
      q.splice(i, 0, item);
    } else {
      q.push(item);
    }
    if (!cur) nextSay();
  }

  function nextSay() {
    let n = q.shift();
    while (n && n.until && now() > n.until) n = q.shift();
    if (!n) { cur = null; show('dlg', false); return; }
    const d = CHAMPIONS[n.who];
    if (n.who === 'barista') {
      el.por.innerHTML = BARISTA_SVG;
      el.por.style.borderColor = '#ffb347';
      setText('nm', d ? `${d.name.toUpperCase()} - ${d.title || 'Caffeine Ops'}` : 'BARISTA');
    } else if (n.who === 'tester') {
      el.por.innerHTML = TESTER_SVG;
      el.por.style.borderColor = '#5ef2e6';
      setText('nm', d ? `${d.name.toUpperCase()} - ${d.title || 'QA Lead'}` : 'QA TESTER');
    } else if (n.who === 'guard') {
      el.por.innerHTML = GUARD_SVG;
      el.por.style.borderColor = '#c084fc';
      setText('nm', d ? `${d.name.toUpperCase()} - ${d.title || 'SecOps Lead'}` : 'SECOPS GUARD');
    } else if (n.who === 'cloudy') {
      el.por.innerHTML = CLOUDY_SVG;
      el.por.style.borderColor = '#00f5d4';
      setText('nm', d ? `${d.name.toUpperCase()} - ${d.title || 'Cloud SRE'}` : 'CLOUDY - Cloud SRE');
    } else if (d) {
      el.por.innerHTML = champCrestSvg(n.who, 56);
      el.por.style.borderColor = d.color ? '#' + Number(d.color).toString(16).padStart(6, '0') : '#39c2ff';
      setText('nm', `${d.name.toUpperCase()} - ${d.title || ''}`);
    } else {
      const sp = SPEAKER[n.who] || { svg: SYSTEM_SPEAKER_SVG, name: 'SYSTEM', border: '#39c2ff' };
      el.por.innerHTML = sp.svg;
      el.por.style.borderColor = sp.border || '#ffd23f';
      setText('nm', sp.name);
    }
    el.tx.textContent = '';
    last.tx = '';
    show('dlg', true);
    cur = { ...n, at: now(), shown: -1, doneAt: 0 };
    if (n.who === 'duck') sfx('uiHover');
  }

  function skipSay() {
    if (!cur) return;
    if (cur.shown < cur.line.length) cur.at = -1e9;
    else nextSay();
  }

  function tickSay(t) {
    if (!cur) return;
    const n = Math.min(cur.line.length, Math.floor((t - cur.at) / TYPE_MS));
    if (n !== cur.shown) { cur.shown = n; setText('tx', cur.line.slice(0, n)); }
    if (n >= cur.line.length && !cur.doneAt) cur.doneAt = t;
    if (cur.doneAt && t - cur.doneAt > HOLD_MS) nextSay();
  }

  el.dlg.addEventListener('pointerdown', (e) => { e.stopPropagation(); skipSay(); });

  // ----- talk -----
  function talk() {
    if (!talkTarget || ended) return;
    source.send('talk', { id: talkTarget });
    show('talk', false);
    sfx('uiClick');
  }
  el.talk.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); talk(); });
  const onKey = (e) => {
    if (e.code !== 'KeyT' || e.repeat) return;
    const a = document.activeElement;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return;
    if (talkTarget && !el.talk.hidden) talk();
    else if (cur) skipSay();
  };
  window.addEventListener('keydown', onKey);

  // ----- sim messages: story{k} -----
  function onMsg(m) {
    if (disposed || !m) return;
    switch (m.k) {
      case 'say':
        queueSay(m.who, m.line, m.ttl);
        break;
      case 'door':
        sfx(m.state === 'open' ? 'skillPickup' : 'skillExpire', 'buff');
        break;
      case 'join':
        sfx('reward');
        break;
      case 'pickup':
        if (m.kind === 'gold') sfx('coin');
        else sfx('skillPickup', m.kind === 'keycard' ? 'buff' : 'heal');
        break;
      case 'objective':
        objective = { text: stripEmoji(m.text || ''), optional: stripEmoji(m.optional || '') };
        el.obj.classList.remove('pop');
        void el.obj.offsetWidth;
        el.obj.classList.add('pop');
        break;
      case 'bossSpawn': {
        const fb = BOSS_META[m.kind] || {};
        bossMeta.set(m.id, {
          id: m.id,
          kind: m.kind || '',
          name: String(m.name || fb.name || 'BOSS').toUpperCase(),
          title: m.title || fb.title || '',
          phase: m.phase || 1,
          color: fb.color || toHexCss(m.color, '#ff9800'),
          phase2Color: fb.phase2Color || toHexCss(m.color, '#ff3b3b'),
          phase2Label: fb.phase2Label || 'PHASE SHIFT',
          phase3Color: fb.phase3Color || '#00f5d4',
          phase3Label: fb.phase3Label || 'PROD MELTDOWN',
          phases: fb.phases || 2,
        });
        break;
      }
      case 'bossPhase': {
        const fb = BOSS_META[m.kind] || {};
        const prev = bossMeta.get(m.id) || {
          id: m.id,
          kind: m.kind || '',
          name: String(m.name || fb.name || 'BOSS').toUpperCase(),
          title: fb.title || '',
          color: fb.color || '#ff9800',
          phase2Color: fb.phase2Color || '#ff9800',
          phase2Label: fb.phase2Label || 'PHASE SHIFT',
          phase3Color: fb.phase3Color || '#00f5d4',
          phase3Label: fb.phase3Label || 'PROD MELTDOWN',
          phases: fb.phases || 2,
        };
        const ph = Number(m.phase) || 2;
        const phCol = toHexCss(m.color, ph >= 3 ? (fb.phase3Color || prev.phase3Color || '#00f5d4') : (fb.phase2Color || prev.color || '#ff3b3b'));
        const label = m.label || (ph >= 3 ? (fb.phase3Label || 'PROD MELTDOWN') : (fb.phase2Label || 'PHASE SHIFT'));
        prev.phase = ph;
        if (ph >= 3) {
          prev.phase3Color = phCol;
          prev.phase3Label = label;
          prev.phases = 3;
        } else {
          prev.phase2Color = phCol;
          prev.phase2Label = label;
        }
        bossMeta.set(m.id, prev);
        showPhaseBanner(label, phCol, ph);
        sfx('skillPickup', 'buff');
        break;
      }
      case 'bossTelegraph': {
        const ability = stripEmoji(m.ability || (m.shape === 'line' ? 'BEAM STRIKE' : (m.shape === 'donut' ? 'SHOCK RING' : 'HEAVY SLAM')));
        activeTelegraph = {
          bossId: String(m.id || ''),
          ability: ability.toUpperCase(),
          startAt: now(),
          durMs: Math.max(250, Number(m.delayMs) || 950),
          color: toHexCss(m.color, '#ffd23f'),
        };
        break;
      }
      case 'bossSlam':
        if (activeTelegraph && (!m.id || activeTelegraph.bossId === String(m.id))) {
          activeTelegraph = null;
        }
        break;
      case 'bossDown':
        bossMeta.delete(m.id);
        if (activeTelegraph && activeTelegraph.bossId === String(m.id)) activeTelegraph = null;
        if (activeBossId === m.id) activeBossId = '';
        sfx('reward');
        break;
      case 'cleared':
        clearedStats = m;
        try {
          clearRecord = SaveManager.recordStory2Clear(floor.id, {
            ms: m.ms,
            smashed: m.smashed,
            champ: source.sim.state.champions.get(source.localId).champ,
          });
        } catch (_) {
          clearRecord = null;
        }
        ended = true;
        show('talk', false);
        show('boss', false);
        sfx('victory');
        panelTimer = setTimeout(() => { if (!disposed) showCleared(); }, 2600);
        break;
      default:
        break;
    }
  }
  const offStory = source.on('story', onMsg);

  function showCleared() {
    const st = clearedStats || {};
    const s = (source.sim && source.sim.story) || {};
    const rec = clearRecord;
    const isFinale = !!(floor.finale || floor.id === 'f5');
    const bestHtml = !rec
      ? ''
      : (rec.best
        ? (rec.clears > 1 ? `<span class="best-tag">${hudIconHtml('medal', 12, '#ffd23f')}NEW BEST</span>` : '')
        : `<span class="best-tag">BEST ${esc(fmtRunTime(rec.bestMs))}</span>`);
    const smashed = st.smashed ?? s.smashed ?? 0;
    const allies = st.allies ?? (s.allies && s.allies.length) ?? 0;
    const canAdvance = !!(nextFloor && nextFloor.ready && typeof onNextFloor === 'function');
    const nextLine = isFinale
      ? 'AURORA v1.0 deployed at 00:00 AM. Zero P0s left in production.'
      : (canAdvance
        ? `Next: ${esc(nextFloor.name)} &middot; ${esc(nextFloor.sub || '')} (${esc(nextFloor.clock || '')})`
        : (nextFloor
          ? `Next: ${esc(nextFloor.name)} &middot; ${esc(nextFloor.sub || '')} (coming soon)`
          : 'All playable floors cleared. More floors on the way.'));
    const nextBtnHtml = canAdvance
      ? `<button type="button" style="--c:#00d9ff" data-b="next">${hudIconHtml('play', 14, '#00d9ff')}<span>NEXT FLOOR (${esc(nextFloor.name)})</span></button>`
      : '';
    let epilogueFloorsHtml = '';
    if (isFinale) {
      let saveFloors = {};
      try { saveFloors = SaveManager.getStory2?.()?.floors || {}; } catch (_) { saveFloors = {}; }
      epilogueFloorsHtml = `<div class="epi-floors">${STORY_FLOORS.map((fl) => {
        const fr = saveFloors[fl.id];
        const ok = fl.id === floor.id || !!(fr && fr.clears > 0);
        const tm = fl.id === floor.id
          ? fmtRunTime(fr?.bestMs || st.ms)
          : (fr && fr.bestMs ? fmtRunTime(fr.bestMs) : (ok ? 'OK' : '--'));
        return `<div class="epi-fl ${ok ? 'ok' : 'miss'}"><b>F${fl.n} ${esc(fl.name)}</b><span>${ok ? `${hudIconHtml('check', 10, '#00f5d4')} ${esc(tm)}` : 'OPEN'}</span></div>`;
      }).join('')}</div>`;
    }
    const d = document.createElement('div');
    d.className = 'clr';
    d.innerHTML = `<div class="box${isFinale ? ' is-finale' : ''}">
      ${isFinale ? `<div class="epi-tag">${hudIconHtml('medal', 12, '#00f5d4')}<span>STORY MODE 2.0 &middot; 5/5 FLOORS</span></div>` : ''}
      <h2>${hudIconHtml('trophy', 26, isFinale ? '#00f5d4' : '#ffd23f')}<span>${isFinale ? 'PRODUCTION SHIPPED &middot; CAMPAIGN COMPLETE' : 'FLOOR CLEARED'}</span></h2>
      <div class="sub">${esc(floor.name)} &middot; ${esc(floor.clock)}</div>
      <div class="stats">
        <div class="stat-row"><span class="stat-lbl">${hudIconHtml('bug', 16, '#ff6b6b')}<span>Bugs smashed</span></span><span class="stat-val">${esc(smashed)}</span></div>
        <div class="stat-row"><span class="stat-lbl">${statIconHtml('haste', 16, '#39c2ff')}<span>Run time</span></span><span class="stat-val">${esc(fmtRunTime(st.ms))}${bestHtml}</span></div>
        <div class="stat-row"><span class="stat-lbl">${hudIconHtml('shield', 16, '#7ed957')}<span>Coworkers in party</span></span><span class="stat-val">${esc(allies)}</span></div>
      </div>
      ${epilogueFloorsHtml}
      <div class="next-ln">${nextLine}</div>
      <div class="btns">
        ${nextBtnHtml}
        <button type="button" style="--c:#7ed957" data-b="again">${hudIconHtml('play', 14, '#7ed957')}<span>PLAY AGAIN</span></button>
        <button type="button" style="--c:#ffd23f" data-b="champ">${hudIconHtml('swap', 14, '#ffd23f')}<span>CHAMPION</span></button>
        <button type="button" style="--c:#39c2ff" data-b="menu">${hudIconHtml('door', 14, '#39c2ff')}<span>MENU</span></button>
      </div>
    </div>`;
    d.addEventListener('pointerdown', (e) => e.stopPropagation());
    const nextBtn = d.querySelector('[data-b="next"]');
    if (nextBtn) nextBtn.onclick = () => { sfx('uiClick'); onNextFloor && onNextFloor(); };
    d.querySelector('[data-b="again"]').onclick = () => { sfx('uiClick'); onAgain && onAgain(); };
    d.querySelector('[data-b="champ"]').onclick = () => { sfx('uiClick'); onChampion && onChampion(); };
    d.querySelector('[data-b="menu"]').onclick = () => { sfx('uiClick'); onMenu && onMenu(); };
    root.appendChild(d);
  }

  function updateBossBar(st, me, t, dt) {
    if (phaseBannerUntil && t >= phaseBannerUntil) {
      phaseBannerUntil = 0;
      show('phaseBanner', false);
    }
    if (ended || !st || !st.units) {
      show('boss', false);
      return;
    }

    let best = null;
    let bestId = '';
    let bestDist = 1e9;
    st.units.forEach((u, key) => {
      if (!u || !u._story || u.alive === false) return;
      const isBoss = (typeof u.kind === 'string' && u.kind.startsWith('boss_')) || !!(u._spec && u._spec.boss);
      if (!isBoss) return;
      const id = u.id || key;
      const d = me ? Math.hypot(me.x - u.x, me.y - u.y) : 0;
      const engaged = !!u._aggro || (u.maxHp > 0 && u.hp < u.maxHp) || d <= 1150;
      if (!engaged) return;
      if (d < bestDist) { bestDist = d; best = u; bestId = id; }
    });

    if (!best) {
      show('boss', false);
      activeBossId = '';
      return;
    }

    const info = getBossInfo(best, bestId);
    const maxHp = Math.max(1, Number(best.maxHp) || 1);
    const curHp = Math.max(0, Math.min(maxHp, Number(best.hp) || 0));
    const hpPct = curHp / maxHp;

    if (activeBossId !== bestId) {
      activeBossId = bestId;
      bossLagPct = hpPct;
    } else if (bossLagPct > hpPct) {
      bossLagPct += (hpPct - bossLagPct) * Math.min(1, dt * 4.2);
    } else {
      bossLagPct = hpPct;
    }

    const isP3 = info.phase >= 3;
    const isP2 = info.phase === 2;
    const barCol = isP3 ? (info.phase3Color || '#00f5d4') : (isP2 ? (info.phase2Color || info.color) : info.color);
    el.boss.style.setProperty('--bc', barCol);
    show('boss', true);

    setHtml('bossIc', hudIconHtml('skull', 15, barCol));
    setText('bossNm', info.name);
    setText('bossTt', info.title ? `// ${info.title}` : '');
    const phTxt = isP3 ? 'PHASE III' : (isP2 ? 'PHASE II' : 'PHASE I');
    setText('bossPh', phTxt);
    el.bossPh.classList.toggle('is-p2', isP2);
    el.bossPh.classList.toggle('is-p3', isP3);
    const hasNextPhase = info.phases === 3 ? !isP3 : !isP2;
    el.bossNotch.hidden = !hasNextPhase;
    if (hasNextPhase) {
      el.bossNotch.style.left = info.phases === 3 ? (isP2 ? '30%' : '65%') : '50%';
    }

    const fillW = `${(hpPct * 100).toFixed(2)}%`;
    const lagW = `${(bossLagPct * 100).toFixed(2)}%`;
    if (last.bossFillW !== fillW) { last.bossFillW = fillW; el.bossFill.style.width = fillW; }
    if (last.bossLagW !== lagW) { last.bossLagW = lagW; el.bossLag.style.width = lagW; }
    setText('bossHp', `${Math.ceil(curHp)} / ${Math.round(maxHp)}`);

    if (activeTelegraph && t <= activeTelegraph.startAt + activeTelegraph.durMs + 150) {
      const prog = Math.max(0, Math.min(1, (t - activeTelegraph.startAt) / activeTelegraph.durMs));
      show('bossTele', true);
      setHtml('bossTeleTxt', `${hudIconHtml('warn', 13, '#ffd23f')}<span>[!] ${esc(activeTelegraph.ability)}</span>`);
      el.bossTeleFill.style.width = `${(prog * 100).toFixed(1)}%`;
    } else {
      activeTelegraph = null;
      show('bossTele', false);
    }
  }

  // ----- per frame (DOM writes only on change) -----
  function update(t = now()) {
    if (disposed) return;
    const dt = Math.min(0.1, Math.max(0, (t - lastFrameT) / 1000));
    lastFrameT = t;
    tickSay(t);

    const sim = source.sim, s = sim && sim.story;
    if (!s) return;

    const mins = s.startedAt ? Math.floor((Date.now() - s.startedAt) / 60000) : 0;
    const base = String(floor.clock || '8:00 PM').match(/^(\d+):(\d+)\s*(AM|PM)$/i);
    const clockStr = base ? `${base[1]}:${String((Number(base[2]) + mins) % 60).padStart(2, '0')} ${base[3].toUpperCase()}` : String(floor.clock || '');
    setHtml('clock', `${hudIconHtml('deadlineClock', 14, '#39c2ff')}<span>${esc(clockStr)}</span>`);
    setHtml('bugs', `${hudIconHtml('bug', 14, '#ff6b6b')}<span>${s.smashed}</span>`);
    if (s.keys && s.keys.size) {
      const keyList = [...s.keys];
      const keyNames = keyList.map((k) => String(k).toUpperCase()).join(', ');
      const isCyan = keyList.includes('cyan');
      const isPurple = keyList.includes('purple');
      const isGold = keyList.includes('gold');
      const isRed = keyList.includes('red');
      const kCol = isCyan ? '#00f5d4' : (isPurple ? '#c084fc' : (isGold ? '#ffd23f' : (isRed ? '#ff4d6d' : '#39c2ff')));
      const keyLabel = (isCyan && keyList.length === 1) ? 'ROOT KEY' : `${keyNames} KEY`;
      setHtml('keys', `${hudIconHtml('unlock', 14, kCol)}<span style="color:${kCol}">${esc(keyLabel)}</span>`);
      el.keys.style.borderColor = kCol;
      el.keys.style.boxShadow = isCyan
        ? '0 0 15px rgba(0,245,212,0.52)'
        : (isPurple
          ? '0 0 14px rgba(192,132,252,0.46)'
          : (isGold ? '0 0 14px rgba(255,210,63,0.42)' : (isRed ? '0 0 12px rgba(255,77,109,0.35)' : '')));
    } else {
      setHtml('keys', `${hudIconHtml('lock', 14, '#7f8db0')}<span>NO KEY</span>`);
      el.keys.style.borderColor = '';
      el.keys.style.boxShadow = '';
    }

    show('obj', !!objective.text);
    if (objective.text) setHtml('obj', `${hudIconHtml('target', 14, '#ffd23f')}<span>${esc(objective.text)}</span>`);
    show('opt', !!objective.optional);
    if (objective.optional) setHtml('opt', `${hudIconHtml('chat', 13, '#7ed957')}<span>${esc(objective.optional)}</span>`);

    const st = source.state();
    const me = st && st.champions && st.champions.get(source.localId);
    updateBossBar(st, me, t, dt);

    // NPC bubble + talk prompt
    let npc = null, nd = 330, any = null;
    if (st && st.champions) {
      st.champions.forEach((c) => {
        if (!c._npc) return;
        if (!any) any = c;
        if (me && !me.dead && !c._talking) {
          const d = Math.hypot(me.x - c.x, me.y - c.y);
          if (d < nd) { nd = d; npc = c; }
        }
      });
    }
    if (any && !any._talking && project && !ended) {
      const p = project(any.x, any.y - 20);
      if (p.visible) {
        el.bub.hidden = false;
        el.bub.style.transform = `translate(${Math.round(p.x - 22)}px,${Math.round(p.y - 118)}px)`;
      } else {
        el.bub.hidden = true;
      }
    } else {
      el.bub.hidden = true;
    }

    talkTarget = npc ? npc.id : null;
    const showTalk = !!npc && !ended;
    show('talk', showTalk);
    if (showTalk) {
      setHtml('talk', `${hudIconHtml('chat', 15, '#7ed957')}<span>TALK TO ${esc(String(npc.name).toUpperCase())}</span><kbd class="sty-kbd">T</kbd>`);
    }
  }

  return {
    onMsg,
    update,
    dispose() {
      disposed = true;
      clearTimeout(panelTimer);
      window.removeEventListener('keydown', onKey);
      try { offStory && offStory(); } catch (_) { /* ignore */ }
      if (typeof document !== 'undefined' && document.body) {
        document.body.classList.remove('bs-story-dlg-open');
      }
      bossMeta.clear();
      root.remove();
      styleEl.remove();
    },
  };
}
export default createStoryUi;
