// src/three/screens/select.js — 3D Pre-Lobby Champion Select, Custom Rooms & Match Launcher.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
//
// Exports:
//   start({ scene, params, Renderer, Room })   <- called by boot.js (Renderer/Room are module namespaces)
//   launchOffline(opts, deps, onStop, matchOpts) / launchOnline(opts, deps, onStop, fallback, matchOpts)
// Deep links: ?scene=team&champ=<id>&offline=1[&name=X][&spells=flash,heal][&sandbox=1][&lobby=ms]
//             ?scene=team&champ=<id> (online, autoLock), ?scene=story&champ=<id> -> Story floor 1 (story/launch.js).
//             ?scene=custom[&join=<id>] or ?join=<id> (or legacy ?room=<id>) -> 3D Custom Rooms auto-join.
//             anything else (scene=lobby, scene=select) -> 3D War Room pre-lobby select screen.

import { CHAMPIONS, CHAMPION_IDS, ROLE_ORDER, isChampionId } from '../../../shared/moba/champions.js';
import { SPELLS, SPELL_IDS, DEFAULT_SPELLS, ROLE_SPELLS, validSpellPair } from '../../../shared/moba/spells.js';
import { ROOM_MAX_SPECTATORS } from '../../../shared/moba/rules.js';
import { ROLES, DEFAULT_DRAFT_MODE, normalizeDraftMode, parseDraftJson, normalizeRole, roleTagToLane } from '../../../shared/moba/progression.js';
import { BOT_LEVEL_ORDER, BOT_LEVEL_ALIASES, DEFAULT_BOT_LEVEL, normalizeBotLevel, nextBotLevel, getBotLevelMeta } from '../../../shared/moba/botLevels.js';
import { SaveManager } from '../../core/SaveManager.js';
import { AudioManager } from '../../core/AudioManager.js';
import { t, tText } from '../../core/I18n.js';
import { HATS, isHatUnlocked } from '../../data/cosmetics.js';
import { getPid } from '../../core/Identity.js';
import { LocalDraft } from '../../entities/moba/LocalDraft.js';
import { createChampSelect } from '../hud/champselect.js';
import { createChampStage3D } from '../hud/champ-stage3d.js';
import * as SelectIcons from '../hud/select-icons.js';
import { skillIconHtml } from '../hud/skill-icons.js';
import { hudIconHtml } from '../hud/shop.js';
import { WORLD_5V5 } from '../../entities/moba/world.js'; // online matches always play on the Open Office: the 3D renderer builds walls/bushes/nav from source.world

const { UI_ICONS, champCrestSvg, spellIconHtml, laneIconHtml } = SelectIcons;

const ROLE_COLORS = {
  top: '#f59e0b',
  jg: '#22c55e',
  mid: '#a855f7',
  bot: '#38bdf8',
  sup: '#f472b6',
};

function roleIconHtml(role, size = 14) {
  if (typeof SelectIcons.roleIconHtml === 'function') return SelectIcons.roleIconHtml(role, size);
  return laneIconHtml(roleTagToLane(role) || role || 'mid', size);
}

function extractInviteCode(params) {
  const raw = String(params?.get?.('join') || params?.get?.('room') || '').trim();
  return /^[A-Za-z0-9_-]{3,40}$/.test(raw) ? raw : '';
}

async function copyToClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) { /* fallback below */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (_) { return false; }
}

const SPELL_KEY = 'bugsmash.team.spells';
const BOT_LEVEL_KEY = 'bs.botLevel';
const ROOM_TYPE = 'team_custom';
const ROOM_MAX_HUMANS = 10;
const PER_SIDE = 5;

const LANE_FILTERS = ['all', ...ROLE_ORDER];
const LANE_SHORT = { all: 'ALL', top: 'TOP', jungle: 'JGL', mid: 'MID', bot: 'BOT', support: 'SUP' };
const LANE_LABEL = { top: 'TOP', jungle: 'JUNGLE', mid: 'MID', bot: 'BOT', support: 'SUPPORT' };
const SKILL_SLOTS = ['q', 'w', 'e', 'r'];

// Canonical roster order grouped by lane, preserving CHAMPION_IDS order within each lane.
const ROSTER_ORDER = [...CHAMPION_IDS].sort((a, b) => {
  const la = ROLE_ORDER.indexOf(CHAMPIONS[a]?.lane);
  const lb = ROLE_ORDER.indexOf(CHAMPIONS[b]?.lane);
  return (la - lb) || (CHAMPION_IDS.indexOf(a) - CHAMPION_IDS.indexOf(b));
});

let root = null, running = null, rootCleanup = null, activeMenu = null;

const getName = () => { try { return SaveManager.getPlayerName?.() || ''; } catch (_) { return ''; } };
const getHat = () => { try { return SaveManager.getHat?.() || ''; } catch (_) { return ''; } };
const getCareer = () => { try { return SaveManager.getCareer?.() || {}; } catch (_) { return {}; } };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const trSel = (key, fallback) => { const v = t(key); return !v || v === key ? fallback : v; };
const toHex = (num, fallback = '#0ac8b9') => (Number.isFinite(num) ? '#' + (num & 0xffffff).toString(16).padStart(6, '0') : fallback);

// Strip any legacy pictographic glyph prefixes from localized i18n keys so buttons display crisp SVG icons only.
const cleanLabel = (s) => String(s ?? '')
  .replace(/[\p{Extended_Pictographic}\uFE0F\u200D\u25C0\u25B6\u2715\u27F3\uFF0B\u2713]/gu, '')
  .trim();

function loadSpells() {
  try {
    const v = JSON.parse(localStorage.getItem(SPELL_KEY) || 'null');
    if (Array.isArray(v) && validSpellPair(v[0], v[1])) return v;
  } catch (_) { /* default */ }
  return DEFAULT_SPELLS.slice();
}
function saveSpells(s) { try { localStorage.setItem(SPELL_KEY, JSON.stringify(s)); } catch (_) { /* ignore */ } }
function parseSpells(params) {
  const q = (params.get('spells') || '').split(',');
  return validSpellPair(q[0], q[1]) ? q.slice(0, 2) : loadSpells();
}
function loadBotLevel() {
  try { return normalizeBotLevel(localStorage.getItem(BOT_LEVEL_KEY), DEFAULT_BOT_LEVEL); } catch (_) { return DEFAULT_BOT_LEVEL; }
}
function saveBotLevel(level) {
  try { localStorage.setItem(BOT_LEVEL_KEY, normalizeBotLevel(level, DEFAULT_BOT_LEVEL)); } catch (_) { /* ignore */ }
}
const botTierLabel = (meta) => String(tText(`bot.${meta.id}`, meta.shortLabel || meta.name || meta.id)).toUpperCase();
const botTierDesc = (meta) => String(tText(`bot.${meta.id}Desc`, meta.desc || ''));

function showToast(msg) {
  const el = document.createElement('div');
  el.textContent = String(msg);
  el.style.cssText = 'position:fixed;left:50%;top:22px;transform:translateX(-50%);z-index:11000;background:rgba(8,14,22,0.95);color:#f2f5f8;border:1px solid #0ac8b9;padding:10px 18px;border-radius:4px;font:600 13px "Segoe UI",system-ui,sans-serif;letter-spacing:.03em;box-shadow:0 8px 28px rgba(0,0,0,.55),0 0 18px rgba(10,200,185,.22);pointer-events:none;max-width:90vw;text-align:center';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function makeCanvas() {
  const c = document.createElement('canvas'); c.id = 'bs3d-canvas';
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;background:#14161c;touch-action:none;outline:none';
  c.tabIndex = 0; c.oncontextmenu = (e) => e.preventDefault();
  document.body.appendChild(c); return c;
}

function closeRoot() {
  if (activeMenu) { const m = activeMenu; activeMenu = null; try { m.stop(); } catch (_) { /* ignore */ } }
  if (rootCleanup) { try { rootCleanup(); } catch (_) { /* ignore */ } rootCleanup = null; }
  if (root) { root.remove(); root = null; }
}

function message(text) {
  closeRoot();
  root = document.createElement('div');
  root.style.cssText = 'position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;background:#060b12;color:#e8eefc;font:16px "Segoe UI",system-ui,sans-serif;text-align:center;padding:16px';
  root.textContent = text; document.body.appendChild(root);
}

async function runMatch(source, { Renderer, mode = 'team' }, onStop, matchOpts = {}) {
  if (running) running.stop(true);
  closeRoot();
  const canvas = makeCanvas();
  let handle = null;
  const renderer = Renderer.createRenderer({
    canvas,
    source,
    mode,
    opts: {
      onPlayAgain: () => {
        if (handle) handle.stop(true);
        if (matchOpts.onPlayAgain) matchOpts.onPlayAgain();
        else if (onStop) onStop();
      },
      onExit: () => {
        if (handle) handle.stop(true);
        if (matchOpts.onExit) matchOpts.onExit();
        else location.href = location.pathname + '?scene=menu&renderer=3d';
      },
    },
  });
  window.__three = Object.assign(window.__three || {}, { renderer, source });
  let raf = 0, last = performance.now(), dead = false;
  // Run at native display refresh rate across all quality tiers; clamp dt to avoid tab-switch spikes.
  const loop = (now) => {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (document.hidden) { last = now; return; } // tab hidden: do not simulate or render
    const dt = Math.min(Math.max(0, now - last), 50);
    last = now;
    try { source.update(dt); renderer.frame(dt); } catch (e) { console.error('[three] frame', e); }
  };
  raf = requestAnimationFrame(loop);
  handle = {
    renderer, source, canvas,
    stop(silent = false) {
      if (dead) return; dead = true; cancelAnimationFrame(raf);
      try { renderer.dispose(); } catch (_) { /* ignore */ }
      try { source.dispose(); } catch (_) { /* ignore */ }
      canvas.remove(); if (window.__three && window.__three.source === source) window.__three = null;
      running = null; if (!silent && onStop) onStop();
    },
  };
  running = handle; return handle;
}

/** Offline champion select vs bots (the 2D LocalDraft rules, same screen as online). Resolves null when the player leaves. */
function runOfflineDraft({ champ, name, spells, hat }) {
  // Dispose any pre-lobby WebGL stage before mounting the live draft stage.
  closeRoot();
  return new Promise((resolve) => {
    const savedRole = SaveManager.getPreferredRole?.() || '';
    const draft = new LocalDraft({ name: name || 'Intern', champ, spells: spells || loadSpells(), hat: hat || '', role: savedRole });
    let myRoleTag = savedRole;
    let timer = 0, cs = null;
    const finish = (v) => { clearInterval(timer); if (cs) cs.destroy(); resolve(v); };
    cs = createChampSelect({
      myId: 'me', spells: [draft.me.spellD, draft.me.spellF],
      snap: () => {
        const roles = {};
        if (myRoleTag) roles.me = myRoleTag;
        for (const c of draft.champs) {
          if (c.id !== 'me' && c.role) {
            const tag = normalizeRole(c.role);
            if (tag) roles[c.id] = tag;
          }
        }
        return {
          phase: draft.phase,
          draftMode: DEFAULT_DRAFT_MODE,
          selectEndsAt: draft.selectEndsAt,
          loadingEndsAt: draft.loadingEndsAt,
          now: Date.now(),
          draft: { banEndsAt: 0, banSeats: { blue: [], red: [] }, banned: [], roles },
          rows: draft.champs,
        };
      },
      onPick: (c) => draft.pick(c),
      onLock: () => draft.lock(),
      onRole: (r) => {
        myRoleTag = normalizeRole(r);
        if (typeof draft.setRole === 'function') draft.setRole(myRoleTag);
        else {
          const lane = roleTagToLane(myRoleTag);
          if (lane) draft.me.role = lane;
        }
      },
      onSpells: (d, f) => draft.spells(d, f),
      onLeave: () => finish(null),
    });
    timer = setInterval(() => {
      draft.tick(Date.now());
      if (draft.phase !== 'playing') { cs.update(); return; }
      const roles = draft.finalRoles();
      const mapBot = (c, role) => ({ champ: c.champ, name: c.name, spells: [c.spellD, c.spellF], role });
      finish({
        champ: isChampionId(draft.me.champ) ? draft.me.champ : champ,
        spells: [draft.me.spellD, draft.me.spellF],
        allies: draft.champs.filter((c) => c.team === 'blue' && c.id !== 'me').map((c) => mapBot(c, roles.get(c.id) || c.role)),
        enemies: draft.champs.filter((c) => c.team === 'red').map((c) => mapBot(c, c.role)),
      });
    }, 100);
    cs.update();
  });
}

export async function launchOffline({ champ, name, spells, hat, botLevel, sandbox = false, lobbyMs = 0, world, practiceGround = false, draft = !sandbox && !practiceGround } = {}, deps, onStop, matchOpts = {}) {
  const { createSimSource } = await import('../core/SimSource.js');
  const useHat = hat !== undefined ? hat : getHat();
  const useBotLevel = normalizeBotLevel(botLevel !== undefined ? botLevel : loadBotLevel(), DEFAULT_BOT_LEVEL);
  let allies, enemies;
  if (draft) {
    const r = await runOfflineDraft({ champ, name, spells, hat: useHat });
    if (!r) { if (onStop) onStop(); return null; }
    ({ champ, spells, allies, enemies } = r);
  }
  const source = await createSimSource({
    offline: { champ, name: name || 'Intern', spells, hat: useHat, botLevel: useBotLevel, sandbox, lobbyMs, world, practiceGround, allies, enemies }
  });
  return runMatch(source, deps, onStop, matchOpts);
}

export async function launchOnline({ champ, name, spells, hat }, deps, onStop, fallback, matchOpts = {}) {
  const Room = deps.Room;
  const useHat = hat !== undefined ? hat : getHat();
  const room = await Room.joinTeam({ champ, name: name || 'Intern', hat: useHat, spells });
  const source = Room.createNetSource(room, {
    world: WORLD_5V5, champ, onMenu: () => { if (running) running.stop(); },
    onPracticeOffline: () => { if (running) running.stop(); (fallback || (() => launchOffline({ champ, name, spells, hat: useHat }, deps, onStop, matchOpts)))(); },
  });
  return runMatch(source, deps, onStop, matchOpts);
}

async function rejoinMatch(deps, { champ, name } = {}) {
  const back = () => showSelect(deps, { champ, name });
  try {
    const room = await deps.Room.rejoinSaved();
    if (!room) {
      showToast('Match already ended');
      showSelect(deps, { champ, name });
      return null;
    }
    const source = deps.Room.createNetSource(room, {
      world: WORLD_5V5,
      champ: champ || '',
      onMenu: () => { if (running) running.stop(); },
      onPracticeOffline: () => { if (running) running.stop(); launchOffline({ champ: isChampionId(champ) ? champ : 'pixel', name: name || 'Intern' }, deps, back, { onPlayAgain: back }); },
    });
    return runMatch(source, deps, back, { onPlayAgain: back });
  } catch (e) {
    console.warn('[three] rejoin failed', e);
    showToast('Match already ended');
    showSelect(deps, { champ, name });
    return null;
  }
}

function goMenu(deps) {
  if (deps?.toMenu) { closeRoot(); deps.toMenu(); }
  else location.href = location.pathname + '?scene=menu&renderer=3d';
}

const SELECT_CSS = `
#bs3d-select{position:fixed;inset:0;z-index:9000;background:#060b12;color:#e9eef4;font:14px "Segoe UI",system-ui,sans-serif;overflow:hidden;user-select:none;--accent:#0ac8b9}
#bs3d-select *{box-sizing:border-box}
#bs3d-select [hidden]{display:none!important}
#bs3d-select input,#bs3d-select select{user-select:text}
#bs3d-select .ic{display:inline-flex;align-items:center;justify-content:center;line-height:0;flex-shrink:0}

#bs3d-select .sel-shell{display:grid;grid-template-columns:minmax(376px,460px) 1fr;width:100%;height:100%;min-height:0}
#bs3d-select .sel-left{display:flex;flex-direction:column;min-height:0;background:linear-gradient(180deg,#09121c 0%,#060b12 100%);border-right:1px solid rgba(114,158,182,.22);z-index:4;box-shadow:8px 0 32px rgba(0,0,0,.48)}

#bs3d-select .sel-head{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid rgba(114,158,182,.16);background:rgba(10,19,30,.92)}
#bs3d-select .sel-brand{display:flex;flex-direction:column;min-width:0}
#bs3d-select .sel-title{font-size:15px;font-weight:800;letter-spacing:.09em;color:#f3f7fa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#bs3d-select .sel-title span{color:#0ac8b9}
#bs3d-select .sel-sub{font-size:11px;letter-spacing:.08em;color:#7e97ab;text-transform:uppercase;margin-top:1px}

#bs3d-select .sel-profile{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:10px 14px;border-bottom:1px solid rgba(114,158,182,.14);background:rgba(7,13,20,.72)}
#bs3d-select .sel-field{display:flex;align-items:center;gap:7px;padding:0 9px;height:36px;background:#0a1420;border:1px solid rgba(124,158,178,.28);border-radius:3px;color:#8ba4b8;transition:border-color .15s}
#bs3d-select .sel-field:focus-within{border-color:#0ac8b9;color:#0ac8b9}
#bs3d-select .sel-field input,#bs3d-select .sel-field select{width:100%;min-width:0;border:0;outline:0;background:transparent;color:#f2f6fa;font:600 13px "Segoe UI",system-ui,sans-serif}
#bs3d-select .sel-field select option{background:#09131e;color:#f2f6fa}

#bs3d-select .sel-filters{padding:10px 14px 8px;display:flex;flex-direction:column;gap:8px;border-bottom:1px solid rgba(114,158,182,.14)}
#bs3d-select .lane-row{display:grid;grid-template-columns:repeat(6,1fr);gap:5px}
#bs3d-select .lane-chip{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:6px 4px;border-radius:3px;border:1px solid rgba(114,158,182,.22);background:#09131d;color:#8ea5b8;font-size:10px;font-weight:750;letter-spacing:.06em;cursor:pointer;transition:border-color .14s,color .14s,background .14s}
#bs3d-select .lane-chip:hover{border-color:rgba(10,200,185,.6);color:#d7f7f4}
#bs3d-select .lane-chip.on{border-color:#f0d58a;background:linear-gradient(180deg,rgba(200,155,60,.26),rgba(19,27,26,.92));color:#fff4ce;box-shadow:inset 0 0 12px rgba(240,213,138,.14)}

#bs3d-select .search-row{display:flex;align-items:center;gap:6px}
#bs3d-select .search-wrap{flex:1;min-width:0;display:flex;align-items:center;gap:7px;height:34px;padding:0 9px;background:#0a1420;border:1px solid rgba(124,158,178,.26);border-radius:3px;color:#7e97ab}
#bs3d-select .search-wrap:focus-within{border-color:#0ac8b9;color:#0ac8b9}
#bs3d-select .search-wrap input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:#f2f6fa;font:500 13px "Segoe UI",system-ui,sans-serif}
#bs3d-select .search-wrap input::placeholder{color:#5e778b}
#bs3d-select .search-clear{border:0;background:transparent;color:#8ea5b8;cursor:pointer;padding:2px;display:inline-flex;align-items:center}
#bs3d-select .search-clear:hover{color:#fff}
#bs3d-select .sel-kbd{flex:0 0 auto;min-width:18px;height:18px;padding:0 4px;display:inline-flex;align-items:center;justify-content:center;border-radius:3px;border:1px solid rgba(124,158,178,.42);background:rgba(15,28,42,.92);color:#8ea5b8;font:700 10px/1 Consolas,monospace;pointer-events:none;transition:opacity .12s}
#bs3d-select .sel-kbd[hidden]{display:none}
#bs3d-select .search-wrap:focus-within .sel-kbd{opacity:0}
#bs3d-select .roster-count{font-size:11px;font-weight:700;color:#7f99ad;font-variant-numeric:tabular-nums;white-space:nowrap;padding:0 4px}
#bs3d-select .btn-rand{display:inline-flex;align-items:center;gap:5px;height:34px;padding:0 11px;border-radius:3px;border:1px solid rgba(200,155,60,.55);background:linear-gradient(160deg,#1a2626,#0c1419);color:#f0d58a;font:700 12px "Segoe UI",system-ui,sans-serif;letter-spacing:.05em;cursor:pointer;transition:border-color .14s,filter .14s}
#bs3d-select .btn-rand:hover{border-color:#f0d58a;filter:brightness(1.16)}

#bs3d-select .sel-grid{flex:1;min-height:0;overflow-y:auto;padding:10px 14px 14px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;align-content:start;scrollbar-width:thin;scrollbar-color:#264152 #070d14}
#bs3d-select .sel-grid::-webkit-scrollbar{width:6px}
#bs3d-select .sel-grid::-webkit-scrollbar-track{background:#070d14}
#bs3d-select .sel-grid::-webkit-scrollbar-thumb{background:#243e50;border-radius:3px}
#bs3d-select .c-card{position:relative;display:flex;flex-direction:column;align-items:center;gap:5px;padding:9px 6px 8px;border-radius:4px;border:1px solid rgba(114,158,182,.2);background:linear-gradient(165deg,rgba(15,27,39,.92),rgba(8,14,21,.96));color:#e8eef4;cursor:pointer;text-align:center;transition:border-color .14s,transform .12s,background .14s,box-shadow .14s}
#bs3d-select .c-card:hover{border-color:rgba(10,200,185,.72);background:linear-gradient(165deg,rgba(19,38,52,.96),rgba(9,17,26,.98));transform:translateY(-1px)}
#bs3d-select .c-card.sel{border-color:#f0d58a;background:linear-gradient(165deg,rgba(56,47,26,.92),rgba(13,20,24,.98));box-shadow:0 0 0 1px rgba(240,213,138,.55),0 6px 18px rgba(0,0,0,.45)}
#bs3d-select .c-card.sel::after{content:'';position:absolute;inset:0 0 auto 0;height:2px;background:linear-gradient(90deg,transparent,#f0d58a,transparent)}
#bs3d-select .c-name{font-size:12px;font-weight:750;color:#f4f7fb;line-height:1.15;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#bs3d-select .c-role{font-size:10px;font-weight:600;color:#7e99ae;letter-spacing:.04em;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#bs3d-select .c-card.sel .c-role{color:#e2c982}
#bs3d-select .grid-empty{grid-column:1/-1;padding:28px 14px;text-align:center;color:#7f99ad;border:1px dashed rgba(114,158,182,.24);border-radius:4px;background:rgba(9,16,24,.55)}

/* Right 3D showcase stage */
#bs3d-select .sel-stage{position:relative;min-width:0;min-height:0;overflow:hidden;background:#060b12}
#bs3d-select .stage-host{position:absolute;inset:0;z-index:0}
#bs3d-select .stage-vig{position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(180deg,rgba(6,11,18,.86) 0%,rgba(6,11,18,.18) 24%,rgba(6,11,18,0) 52%,rgba(6,11,18,.28) 72%,rgba(6,11,18,.94) 100%)}
#bs3d-select .stage-ui{position:relative;z-index:2;width:100%;height:100%;display:flex;flex-direction:column;justify-content:space-between;padding:18px 22px 16px;pointer-events:none}

/* Top hero identity + micro-stats */
#bs3d-select .hero-top{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;flex-wrap:wrap}
#bs3d-select .hero-id{max-width:min(520px,calc(100vw - 24px));min-width:0}
#bs3d-select .hero-name-row{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
#bs3d-select .hero-name{margin:0;font-size:clamp(24px,2.8vw,34px);font-weight:850;letter-spacing:.04em;color:#ffffff;line-height:1.05;text-shadow:0 2px 16px rgba(0,0,0,.75)}
#bs3d-select .hero-title{font-size:14px;font-weight:650;color:#f0d58a;letter-spacing:.03em;text-shadow:0 2px 12px rgba(0,0,0,.8)}
#bs3d-select .hero-meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:7px}
#bs3d-select .meta-badge{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:3px;background:rgba(9,16,26,.82);border:1px solid rgba(114,158,182,.28);color:#c7dde9;font-size:11px;font-weight:750;letter-spacing:.07em;text-transform:uppercase}
#bs3d-select .meta-badge .ic{color:var(--accent)}
#bs3d-select .diff-wrap{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:3px;background:rgba(9,16,26,.82);border:1px solid rgba(114,158,182,.22);font-size:10px;font-weight:750;letter-spacing:.07em;color:#8aa2b5}
#bs3d-select .diff-pips{display:inline-flex;gap:3px}
#bs3d-select .diff-pip{width:9px;height:4px;border-radius:1px;background:rgba(124,158,178,.28)}
#bs3d-select .diff-pip.on{background:#f0d58a;box-shadow:0 0 6px rgba(240,213,138,.55)}
#bs3d-select .hero-blurb{margin:8px 0 0;font-size:12.5px;line-height:1.4;color:#b8cbd8;max-width:min(490px,calc(100vw - 24px));text-shadow:0 1px 10px rgba(0,0,0,.85)}

#bs3d-select .hero-stats{display:grid;grid-template-columns:repeat(2,minmax(124px,142px));gap:7px 12px;padding:10px 12px;border-radius:4px;background:rgba(8,14,22,.78);border:1px solid rgba(114,158,182,.22)}
#bs3d-select .stat-item{display:flex;flex-direction:column;gap:4px}
#bs3d-select .stat-row{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;font-weight:700;letter-spacing:.06em;color:#93abbe}
#bs3d-select .stat-lbl{display:inline-flex;align-items:center;gap:5px}
#bs3d-select .stat-lbl .ic{color:var(--accent)}
#bs3d-select .stat-val{color:#f2f6fa;font-variant-numeric:tabular-nums}
#bs3d-select .stat-bar{height:4px;border-radius:2px;background:rgba(124,158,178,.2);overflow:hidden}
#bs3d-select .stat-fill{height:100%;border-radius:2px;background:linear-gradient(90deg,var(--accent),#f0d58a);transition:width .24s ease}

#bs3d-select .stage-hint{align-self:flex-end;display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:3px;background:rgba(7,13,20,.64);border:1px solid rgba(114,158,182,.18);color:#8aa4b8;font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;margin:auto 0 10px}

/* Bottom skill inspector + loadout + launch dock */
#bs3d-select .stage-bottom{display:flex;flex-direction:column;gap:10px;pointer-events:none}

#bs3d-select .skill-dock{pointer-events:auto;background:rgba(8,14,22,.86);border:1px solid rgba(114,158,182,.24);border-radius:4px;padding:10px 12px}
#bs3d-select .skill-keys{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
#bs3d-select .sk-btn{display:flex;align-items:center;gap:8px;padding:6px 9px;border-radius:3px;border:1px solid rgba(114,158,182,.22);background:rgba(13,22,33,.9);color:#d7e3ec;cursor:pointer;text-align:left;min-width:0;transition:border-color .14s,background .14s}
#bs3d-select .sk-btn:hover{border-color:rgba(10,200,185,.65);background:rgba(18,33,48,.94)}
#bs3d-select .sk-btn.on{border-color:#f0d58a;background:linear-gradient(155deg,rgba(56,48,26,.85),rgba(14,22,30,.96));color:#ffffff}
#bs3d-select .sk-ic{position:relative;width:30px;height:30px;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;line-height:0}
#bs3d-select .sk-ic .bsi-skill{display:inline-flex;align-items:center;justify-content:center;line-height:0}
#bs3d-select .sk-ic .bsi-skill svg{display:block;border-radius:3px}
#bs3d-select .sk-key{position:absolute;right:-3px;bottom:-3px;width:15px;height:15px;border-radius:2px;display:inline-flex;align-items:center;justify-content:center;font-size:9.5px;font-weight:900;background:rgba(7,13,20,.94);border:1px solid rgba(240,213,138,.58);color:#f0d58a;line-height:1;pointer-events:none}
#bs3d-select .sk-btn.on .sk-key{background:#f0d58a;color:#081018;border-color:#fff2c6}
#bs3d-select .sk-info{min-width:0;display:flex;flex-direction:column}
#bs3d-select .sk-name{font-size:12px;font-weight:750;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#bs3d-select .sk-meta{font-size:10px;color:#829cb0;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#bs3d-select .sk-detail{margin-top:8px;padding-top:8px;border-top:1px solid rgba(114,158,182,.16);display:flex;flex-direction:column;gap:4px}
#bs3d-select .sk-det-head{display:flex;align-items:center;gap:6px 8px;flex-wrap:wrap}
#bs3d-select .sk-det-title{font-size:13px;font-weight:800;color:#fff}
#bs3d-select .sk-tag{padding:2px 7px;border-radius:2px;background:rgba(10,200,185,.12);border:1px solid rgba(10,200,185,.32);color:#7fe7de;font-size:10.5px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
#bs3d-select .sk-tag.mana{background:rgba(57,194,255,.12);border-color:rgba(57,194,255,.32);color:#8ed4ff}
#bs3d-select .sk-tag.dmg{background:rgba(255,94,108,.14);border-color:rgba(255,107,107,.44);color:#ffb3b8}
#bs3d-select .sk-tag.cc{background:rgba(245,184,65,.16);border-color:rgba(245,184,65,.48);color:#ffe49c}
#bs3d-select .sk-tag.shield{background:rgba(56,189,248,.14);border-color:rgba(56,189,248,.46);color:#9ce2ff}
#bs3d-select .sk-tag.heal{background:rgba(52,211,153,.15);border-color:rgba(52,211,153,.46);color:#9bf2d0}
#bs3d-select .sk-tag.range{background:rgba(148,163,184,.14);border-color:rgba(148,163,184,.36);color:#cbd5e1}
#bs3d-select .sk-det-desc{margin:0;font-size:12px;line-height:1.42;color:#c2d2de}

#bs3d-select .action-dock{pointer-events:auto;position:relative;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:rgba(8,14,22,.9);border:1px solid rgba(114,158,182,.26);border-radius:4px;padding:10px 12px}

/* Custom Summoner Spell Picker + Popover */
#bs3d-select .spell-cluster{position:relative;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
#bs3d-select .sp-slot{display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 10px 0 8px;border-radius:3px;border:1px solid rgba(124,158,178,.32);background:linear-gradient(165deg,#0f1c29,#081018);color:#eef4f8;cursor:pointer;transition:border-color .14s,background .14s}
#bs3d-select .sp-slot:hover,#bs3d-select .sp-slot.open{border-color:#0ac8b9;background:linear-gradient(165deg,#152a3b,#0a1520)}
#bs3d-select .sp-key{width:19px;height:19px;border-radius:2px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:850;background:rgba(240,213,138,.14);border:1px solid rgba(240,213,138,.45);color:#f0d58a}
#bs3d-select .sp-txt{display:flex;flex-direction:column;text-align:left;line-height:1.15}
#bs3d-select .sp-txt b{font-size:12px;font-weight:750;color:#f3f7fa}
#bs3d-select .sp-txt small{font-size:10px;color:#829cb0;font-variant-numeric:tabular-nums}
#bs3d-select .sp-util{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:42px;padding:0 9px;border-radius:3px;border:1px solid rgba(124,158,178,.28);background:#0a1420;color:#a5bccd;font:750 11px "Segoe UI",system-ui,sans-serif;letter-spacing:.05em;cursor:pointer;transition:border-color .14s,color .14s}
#bs3d-select .sp-util:hover{border-color:#f0d58a;color:#fff4ce}

#bs3d-select .spell-pop{position:absolute;left:0;bottom:calc(100% + 10px);z-index:30;width:min(450px,calc(100vw - 36px));padding:12px;border-radius:4px;background:rgba(8,14,22,.97);border:1px solid rgba(10,200,185,.55);box-shadow:0 16px 42px rgba(0,0,0,.78),0 0 24px rgba(10,200,185,.14)}
#bs3d-select .spell-pop-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:9px;padding-bottom:7px;border-bottom:1px solid rgba(114,158,182,.18);font-size:11px;font-weight:800;letter-spacing:.09em;color:#f0d58a;text-transform:uppercase}
#bs3d-select .spell-pop-close{border:0;background:transparent;color:#8ea5b8;cursor:pointer;display:inline-flex;padding:2px}
#bs3d-select .spell-pop-close:hover{color:#fff}
#bs3d-select .spell-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
#bs3d-select .sp-opt{position:relative;display:flex;align-items:flex-start;gap:9px;padding:8px 9px;border-radius:3px;border:1px solid rgba(114,158,182,.22);background:#0c1724;color:#e9eef4;cursor:pointer;text-align:left;transition:border-color .14s,background .14s}
#bs3d-select .sp-opt:hover{border-color:#0ac8b9;background:#132436}
#bs3d-select .sp-opt.cur{border-color:#f0d58a;background:linear-gradient(155deg,rgba(62,51,26,.82),rgba(13,21,30,.96))}
#bs3d-select .sp-opt.other{border-color:rgba(10,200,185,.55)}
#bs3d-select .sp-opt-body{min-width:0;display:flex;flex-direction:column;gap:2px}
#bs3d-select .sp-opt-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
#bs3d-select .sp-opt-top b{font-size:12px;color:#fff}
#bs3d-select .sp-opt-cd{font-size:10px;font-weight:700;color:#7fe7de;font-variant-numeric:tabular-nums}
#bs3d-select .sp-opt-badge{margin-left:auto;padding:1px 5px;border-radius:2px;font-size:9.5px;font-weight:850;background:#f0d58a;color:#081018}
#bs3d-select .sp-opt-badge.alt{background:#0ac8b9;color:#051015}
#bs3d-select .sp-opt-desc{font-size:11px;line-height:1.32;color:#9ab0c2}

/* Launch Action Cluster */
#bs3d-select .launch-cluster{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-left:auto}
#bs3d-select .btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:42px;padding:0 15px;border-radius:3px;font:800 12.5px "Segoe UI",system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;transition:filter .14s,border-color .14s,transform .1s;white-space:nowrap}
#bs3d-select .btn:active{transform:translateY(1px)}
#bs3d-select .btn-primary{border:1px solid #d4aa4f;background:linear-gradient(155deg,#1f513c,#0e241b);color:#fff6d6;box-shadow:0 0 18px rgba(46,160,110,.2)}
#bs3d-select .btn-primary:hover{filter:brightness(1.16);border-color:#f4dd98}
#bs3d-select .btn-amber{border:1px solid #b68934;background:linear-gradient(155deg,#463418,#1a140a);color:#ffefc2}
#bs3d-select .btn-amber:hover{filter:brightness(1.16);border-color:#f0d58a}
#bs3d-select .btn-cyan{border:1px solid #0ac8b9;background:linear-gradient(155deg,#11434a,#08191e);color:#dcfffb}
#bs3d-select .btn-cyan:hover{filter:brightness(1.16);border-color:#5ef2e6}
#bs3d-select .btn-violet{border:1px solid #9c6fd1;background:linear-gradient(155deg,#352148,#130d1c);color:#f2e5ff}
#bs3d-select .btn-violet:hover{filter:brightness(1.16);border-color:#c6a4f2}
#bs3d-select .btn-bot{border:1px solid rgba(124,158,178,.42);border-color:color-mix(in srgb,var(--bot-c,#6ee7b7) 55%,rgba(124,158,178,.32));background:linear-gradient(155deg,#101d2a,#081018);color:#d7e5f0;padding:0 12px;gap:6px}
#bs3d-select .btn-bot:hover{filter:brightness(1.16);border-color:var(--bot-c,#6ee7b7)}
#bs3d-select .bot-dot{width:8px;height:8px;border-radius:50%;background:var(--bot-c,#6ee7b7);box-shadow:0 0 8px var(--bot-c,#6ee7b7);flex-shrink:0}
#bs3d-select .bot-lvl-name{color:var(--bot-c,#6ee7b7);font-weight:850}
#bs3d-select .btn-ghost{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 11px;border:1px solid rgba(200,155,60,.48);border-radius:3px;background:#09131d;color:#d8c488;font:750 12px "Segoe UI",system-ui,sans-serif;letter-spacing:.06em;cursor:pointer;transition:border-color .14s,color .14s}
#bs3d-select .btn-ghost:hover{border-color:#f0d58a;color:#fff}

#bs3d-select .err-strip{pointer-events:auto;display:flex;align-items:center;gap:7px;padding:7px 11px;border-radius:3px;background:rgba(48,14,18,.92);border:1px solid rgba(255,107,107,.55);color:#ffb3b3;font-size:12px;font-weight:650}

@media (max-width:960px){
  #bs3d-select{overflow-y:auto;overflow-x:hidden}
  #bs3d-select .sel-shell{grid-template-columns:1fr;height:auto;min-height:100%}
  #bs3d-select .sel-stage{order:-1;min-height:470px;border-bottom:1px solid rgba(114,158,182,.22)}
  #bs3d-select .sel-left{border-right:0;box-shadow:none}
  #bs3d-select .sel-grid{max-height:360px;grid-template-columns:repeat(auto-fill,minmax(102px,1fr))}
  #bs3d-select .skill-keys{grid-template-columns:repeat(2,minmax(0,1fr))}
  #bs3d-select .launch-cluster{margin-left:0;width:100%}
  #bs3d-select .launch-cluster .btn{flex:1}
}
@media (max-width:560px){
  #bs3d-select .sel-profile{grid-template-columns:1fr}
  #bs3d-select .hero-stats{grid-template-columns:repeat(2,1fr);width:100%}
  #bs3d-select .spell-grid{grid-template-columns:1fr}
  #bs3d-select .stage-ui{padding:12px}
}
@media (max-width:480px){
  #bs3d-select{overflow-y:auto;overflow-x:hidden}
  #bs3d-select .sel-stage{min-height:360px}
  #bs3d-select .sel-head{padding:10px}
  #bs3d-select .btn-ghost{height:40px;padding:0 12px}
  #bs3d-select .sel-profile{padding:8px 10px;gap:6px}
  #bs3d-select .sel-field{height:40px}
  #bs3d-select .sel-filters{padding:8px 10px;gap:6px}
  #bs3d-select .lane-row{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
  #bs3d-select .lane-chip{min-height:40px;flex-direction:row;gap:5px;font-size:10.5px;padding:4px 6px}
  #bs3d-select .search-wrap{height:40px}
  #bs3d-select .btn-rand{height:40px;padding:0 10px}
  #bs3d-select .sel-grid{max-height:300px;padding:8px 10px 12px;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
  #bs3d-select .stage-ui{padding:10px}
  #bs3d-select .hero-top{gap:10px}
  #bs3d-select .hero-name{font-size:22px}
  #bs3d-select .hero-stats{grid-template-columns:repeat(2,minmax(0,1fr));width:100%;padding:8px 10px}
  #bs3d-select .stage-hint{display:none}
  #bs3d-select .skill-dock{padding:8px}
  #bs3d-select .sk-btn{min-height:42px;padding:5px 7px}
  #bs3d-select .action-dock{padding:8px;gap:8px}
  #bs3d-select .spell-cluster{width:100%;justify-content:space-between}
  #bs3d-select .sp-slot{flex:1 1 calc(50% - 28px);min-width:0;height:44px;padding:0 8px}
  #bs3d-select .sp-util{height:44px;min-width:44px}
  #bs3d-select .spell-pop{left:0;right:0;width:100%;max-height:60dvh;overflow-y:auto}
  #bs3d-select .launch-cluster{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;width:100%}
  #bs3d-select .launch-cluster .btn{width:100%;min-width:0;height:44px;padding:0 8px;font-size:11.5px}
  #bs3d-select .launch-cluster .btn-primary{grid-column:1 / -1;height:48px;font-size:13.5px}
}
@media (max-height:460px) and (min-width:600px){
  #bs3d-select{overflow:hidden}
  #bs3d-select .sel-shell{grid-template-columns:minmax(276px,318px) minmax(0,1fr);height:100%;min-height:0}
  #bs3d-select .sel-stage{order:0;min-height:0;height:100%;border-bottom:0;overflow-y:auto;overflow-x:hidden}
  #bs3d-select .sel-left{min-height:0;height:100%;border-right:1px solid rgba(114,158,182,.22)}
  #bs3d-select .sel-head{padding:6px 8px;gap:6px}
  #bs3d-select .sel-sub{display:none}
  #bs3d-select .sel-profile{padding:5px 8px;gap:5px}
  #bs3d-select .sel-field{height:32px;padding:0 7px}
  #bs3d-select .sel-filters{padding:5px 8px;gap:5px}
  #bs3d-select .lane-chip{padding:3px 2px;font-size:9px;min-height:30px}
  #bs3d-select .sel-grid{max-height:none;flex:1;padding:6px 8px;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
  #bs3d-select .c-card{padding:5px 4px;gap:3px}
  #bs3d-select .stage-ui{padding:8px 10px;gap:6px;height:auto;min-height:100%}
  #bs3d-select .hero-top{gap:8px}
  #bs3d-select .hero-name{font-size:20px}
  #bs3d-select .hero-blurb,#bs3d-select .stage-hint{display:none}
  #bs3d-select .hero-stats{padding:6px 8px;gap:4px 8px;grid-template-columns:repeat(2,minmax(84px,108px))}
  #bs3d-select .skill-dock{padding:6px 8px}
  #bs3d-select .skill-keys{grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
  #bs3d-select .sk-btn{padding:4px 5px;gap:5px}
  #bs3d-select .sk-meta{display:none}
  #bs3d-select .sk-detail{margin-top:5px;padding-top:5px}
  #bs3d-select .sk-tag{font-size:9.5px;padding:1px 5px}
  #bs3d-select .sk-det-desc{font-size:11px;line-height:1.3}
  #bs3d-select .action-dock{padding:6px 8px;gap:6px}
  #bs3d-select .sp-slot,#bs3d-select .sp-util,#bs3d-select .btn{height:36px;font-size:11px}
  #bs3d-select .sp-txt small{display:none}
  #bs3d-select .launch-cluster{margin-left:auto;width:auto}
  #bs3d-select .launch-cluster .btn{flex:0 1 auto;padding:0 10px}
  #bs3d-select .spell-pop{width:min(400px,calc(100vw - 24px));max-height:calc(100dvh - 80px);overflow-y:auto}
}
`;

const CUSTOM_CSS = `
#bs3d-custom{position:fixed;inset:0;z-index:9000;overflow-y:auto;overflow-x:hidden;background:radial-gradient(circle at 50% 0,#102330 0,#060b12 62%);color:#e9eef4;font:14px "Segoe UI",system-ui,sans-serif;padding:18px;box-sizing:border-box;scrollbar-width:thin;scrollbar-color:#264152 #060b12}
#bs3d-custom *{box-sizing:border-box}
#bs3d-custom [hidden]{display:none!important}
#bs3d-custom .ic{display:inline-flex;align-items:center;justify-content:center;line-height:0;flex-shrink:0}
#bs3d-custom .wrap{max-width:1020px;margin:0 auto;display:flex;flex-direction:column;gap:12px}
#bs3d-custom .top-bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 14px;background:rgba(9,16,25,.9);border:1px solid rgba(114,158,182,.24);border-radius:4px}
#bs3d-custom .top-title{display:flex;align-items:center;gap:9px;margin:0;font-size:20px;font-weight:850;letter-spacing:.06em;color:#f4f7fb}
#bs3d-custom .top-title .ic{color:#0ac8b9}
#bs3d-custom .top-tag{padding:2px 7px;border-radius:2px;background:rgba(10,200,185,.12);border:1px solid rgba(10,200,185,.35);color:#7fe7de;font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase}
#bs3d-custom .top-inputs{margin-left:auto;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
#bs3d-custom .field{display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 10px;border-radius:3px;border:1px solid rgba(124,158,178,.28);background:#0a1420;color:#8ba4b8}
#bs3d-custom .field:focus-within{border-color:#0ac8b9;color:#0ac8b9}
#bs3d-custom .field input,#bs3d-custom .field select{border:0;outline:0;background:transparent;color:#f2f6fa;font:600 13px "Segoe UI",system-ui,sans-serif;min-width:0}
#bs3d-custom .field select option{background:#09131e;color:#f2f6fa}
#bs3d-custom .inp{height:38px;padding:0 11px;border-radius:3px;border:1px solid rgba(124,158,178,.28);background:#0a1420;color:#f2f6fa;font:500 13.5px "Segoe UI",system-ui,sans-serif;outline:0}
#bs3d-custom .inp:focus{border-color:#0ac8b9}
#bs3d-custom .inp::placeholder{color:#5e778b}
#bs3d-custom .b{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:38px;padding:0 16px;border:1px solid #d4aa4f;border-radius:3px;background:linear-gradient(155deg,#1f513c,#0e241b);color:#fff6d6;font:800 12.5px "Segoe UI",system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;transition:filter .14s,border-color .14s}
#bs3d-custom .b:hover:not(:disabled){filter:brightness(1.15);border-color:#f4dd98}
#bs3d-custom .b:disabled{opacity:.42;cursor:not-allowed}
#bs3d-custom .b-cyan{background:linear-gradient(155deg,#11434a,#08191e);border-color:#0ac8b9;color:#dcfffb}
#bs3d-custom .b-cyan:hover:not(:disabled){border-color:#5ef2e6}
#bs3d-custom .b-ghost{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:36px;padding:0 12px;border:1px solid rgba(200,155,60,.45);border-radius:3px;background:#0a1420;color:#d8c488;font:750 12px "Segoe UI",system-ui,sans-serif;letter-spacing:.05em;text-transform:uppercase;cursor:pointer;transition:border-color .14s,color .14s}
#bs3d-custom .b-ghost:hover:not(:disabled){border-color:#f0d58a;color:#fff}
#bs3d-custom .b-ghost:disabled{opacity:.42;cursor:default}
#bs3d-custom .b-danger{border-color:rgba(255,107,107,.55);color:#ff9e9e}
#bs3d-custom .b-danger:hover:not(:disabled){border-color:#ff7b7b;color:#fff;background:rgba(90,22,28,.55)}
#bs3d-custom .bar-box,#bs3d-custom .panel{background:rgba(9,16,25,.88);border:1px solid rgba(114,158,182,.24);border-radius:4px;padding:14px}
#bs3d-custom .err-box{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:3px;background:rgba(48,14,18,.92);border:1px solid rgba(255,107,107,.55);color:#ffb3b3;font-size:12.5px;font-weight:650}
#bs3d-custom .rrow{display:grid;grid-template-columns:1.5fr .95fr .68fr .84fr .82fr auto;gap:10px;align-items:center;padding:11px 8px;border-bottom:1px solid rgba(114,158,182,.15)}
#bs3d-custom .rrow:last-child{border-bottom:0}
#bs3d-custom .row-acts{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap}
#bs3d-custom .b-watch{height:32px;padding:0 11px;font-size:11.5px;border-color:rgba(10,200,185,.55);color:#7fe7de}
#bs3d-custom .b-watch:hover:not(:disabled){border-color:#5ef2e6;color:#fff;background:rgba(10,64,74,.55)}
#bs3d-custom .side-switch{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px;padding:10px 12px;border-radius:4px;background:rgba(7,14,22,.78);border:1px solid rgba(114,158,182,.2)}
#bs3d-custom .side-switch .b-ghost{flex:1;min-width:150px}
#bs3d-custom .b-side-blue{border-color:rgba(57,194,255,.5);color:#8fdcff}
#bs3d-custom .b-side-blue.on{border-color:#39c2ff;background:linear-gradient(155deg,rgba(20,66,94,.9),rgba(9,20,30,.96));color:#fff}
#bs3d-custom .b-side-red{border-color:rgba(255,107,107,.5);color:#ffb3b3}
#bs3d-custom .b-side-red.on{border-color:#ff6b6b;background:linear-gradient(155deg,rgba(88,26,34,.9),rgba(20,10,14,.96));color:#fff}
#bs3d-custom .b-side-spec{border-color:rgba(10,200,185,.52);color:#7fe7de}
#bs3d-custom .b-side-spec.on{border-color:#5ef2e6;background:linear-gradient(155deg,rgba(14,68,74,.92),rgba(8,22,28,.96));color:#e6fffd;box-shadow:0 0 12px rgba(10,200,185,.24)}
#bs3d-custom .spec-strip{margin-top:12px;padding:10px 12px;border-radius:4px;background:rgba(7,14,22,.82);border:1px solid rgba(114,158,182,.24);display:flex;flex-direction:column;gap:8px}
#bs3d-custom .spec-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
#bs3d-custom .spec-title{display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:800;letter-spacing:.08em;color:#7fe7de;text-transform:uppercase}
#bs3d-custom .spec-list{display:flex;flex-wrap:wrap;gap:6px}
#bs3d-custom .spec-pill{display:inline-flex;align-items:center;gap:6px;padding:5px 9px;border-radius:3px;background:#0a1420;border:1px solid rgba(114,158,182,.26);font-size:12px;font-weight:650;color:#dce8f0}
#bs3d-custom .spec-pill.me{border-color:#f0d58a;background:linear-gradient(145deg,rgba(56,47,26,.85),rgba(12,20,28,.96));color:#fff4ce}
#bs3d-custom .spec-pill-tag{font-size:10px;font-weight:800;letter-spacing:.05em;color:#f0d58a}
#bs3d-custom .spec-empty{font-size:12px;color:#7892a8}
#bs3d-custom .cell-ic{display:inline-flex;align-items:center;gap:6px;font-variant-numeric:tabular-nums}
#bs3d-custom .dot{display:inline-block;width:8px;height:8px;border-radius:50%;flex-shrink:0}
#bs3d-custom .dot-blue{background:#39c2ff;box-shadow:0 0 8px rgba(57,194,255,.65)}
#bs3d-custom .dot-red{background:#ff6b6b;box-shadow:0 0 8px rgba(255,107,107,.65)}
#bs3d-custom .dot-green{background:#7ed957;box-shadow:0 0 8px rgba(126,217,87,.65)}
#bs3d-custom .dot-amber{background:#ffb347;box-shadow:0 0 8px rgba(255,179,71,.5)}
#bs3d-custom .cols{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px}
#bs3d-custom .team-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid rgba(114,158,182,.16)}
#bs3d-custom .team-title{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:800;letter-spacing:.06em}
#bs3d-custom .seat{padding:9px 11px;border-radius:3px;background:#0a1420;border:1px solid rgba(114,158,182,.2);margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:8px}
#bs3d-custom .seat.me{border-color:#f0d58a;background:linear-gradient(145deg,rgba(56,47,26,.85),rgba(12,20,28,.96));color:#fff4ce}
#bs3d-custom .seat.empty{opacity:.58;border-style:dashed}
#bs3d-custom .seat-name{display:inline-flex;align-items:center;gap:7px;font-weight:650}
#bs3d-custom .seat-tag{font-size:11px;font-weight:750;letter-spacing:.05em;color:#93abbe}
#bs3d-custom .seat.me .seat-tag{color:#f0d58a}
#bs3d-custom .room-foot{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-top:14px;padding-top:12px;border-top:1px solid rgba(114,158,182,.16)}
#bs3d-custom .wait-note{display:inline-flex;align-items:center;gap:7px;color:#f0d58a;font-weight:700;font-size:13px}
#bs3d-custom .bot-seg{display:inline-flex;align-items:center;gap:3px;padding:3px;border-radius:3px;background:#070f18;border:1px solid rgba(114,158,182,.26);flex-wrap:wrap}
#bs3d-custom .bot-seg-ic{display:inline-flex;align-items:center;padding:0 6px;color:#8ea6ba}
#bs3d-custom .bot-pill{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 9px;border-radius:2px;border:1px solid transparent;background:transparent;color:#8ea6ba;font:750 11px "Segoe UI",system-ui,sans-serif;letter-spacing:.05em;text-transform:uppercase;cursor:pointer;touch-action:manipulation;transition:border-color .14s,color .14s,background .14s}
#bs3d-custom .bot-pill:hover{color:#eef4f8;background:rgba(114,158,182,.12)}
#bs3d-custom .bot-pill.on{border-color:var(--bot-c,#6ee7b7);background:linear-gradient(160deg,rgba(18,34,48,.96),rgba(9,16,25,.98));color:#ffffff;box-shadow:inset 0 0 10px rgba(255,255,255,.06)}
#bs3d-custom .bot-pill.pending{opacity:.78}
#bs3d-custom .bot-dot{width:7px;height:7px;border-radius:50%;background:var(--bot-c,#6ee7b7);box-shadow:0 0 7px var(--bot-c,#6ee7b7);flex-shrink:0}
#bs3d-custom .rrow-name{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
#bs3d-custom .mode-badge{display:inline-flex;align-items:center;padding:1px 6px;border-radius:2px;font-size:9.5px;font-weight:850;letter-spacing:.08em;text-transform:uppercase}
#bs3d-custom .mode-badge.is-blind{background:rgba(57,194,255,.14);border:1px solid rgba(57,194,255,.42);color:#8edbff}
#bs3d-custom .mode-badge.is-draft{background:rgba(255,94,94,.16);border:1px solid rgba(255,107,107,.55);color:#ffb3bc}
#bs3d-custom .draft-seg{display:inline-flex;align-items:center;gap:3px;padding:3px;border-radius:3px;background:#070f18;border:1px solid rgba(114,158,182,.28)}
#bs3d-custom .draft-pill{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 10px;border-radius:2px;border:1px solid transparent;background:transparent;color:#8ea6ba;font:800 11px "Segoe UI",system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;transition:border-color .14s,color .14s,background .14s}
#bs3d-custom .draft-pill:hover{color:#eef4f8;background:rgba(114,158,182,.12)}
#bs3d-custom .draft-pill.on{border-color:#0ac8b9;background:linear-gradient(160deg,rgba(14,48,58,.95),rgba(8,18,26,.98));color:#e6fffd}
#bs3d-custom .draft-pill.on.is-draft{border-color:#ff6b7b;background:linear-gradient(160deg,rgba(78,18,30,.95),rgba(18,9,14,.98));color:#ffe3e6}
#bs3d-custom .draft-pill.pending{opacity:.75}
#bs3d-custom .mode-ro{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 10px;border-radius:3px;background:rgba(14,28,42,.88);border:1px solid rgba(57,194,255,.4);color:#8edbff;font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase}
#bs3d-custom .mode-ro.is-draft{background:rgba(56,14,24,.88);border-color:rgba(255,107,120,.55);color:#ffc2ca}
#bs3d-custom .role-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px;padding:8px 12px;border-radius:4px;background:rgba(7,14,22,.78);border:1px solid rgba(114,158,182,.2)}
#bs3d-custom .role-lbl{font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#8ea6ba}
#bs3d-custom .role-pills{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
#bs3d-custom .role-pill{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 10px;border-radius:3px;border:1px solid rgba(114,158,182,.3);background:#0a1420;color:#93adc0;font:800 11px "Segoe UI",system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;transition:border-color .14s,color .14s,background .14s}
#bs3d-custom .role-pill:hover{border-color:var(--rc,#0ac8b9);color:#f2f8fc}
#bs3d-custom .role-pill.on{border-color:var(--rc,#0ac8b9);background:linear-gradient(155deg,rgba(20,40,54,.96),rgba(9,16,25,.98));color:#ffffff;box-shadow:inset 0 0 0 1px var(--rc,#0ac8b9)}
#bs3d-custom .role-auto{margin-left:auto;font-size:11px;color:#7892a8}
#bs3d-custom .seat-role{display:inline-flex;align-items:center;gap:3px;padding:1px 5px;border-radius:2px;background:rgba(7,15,24,.9);border:1px solid var(--rc,#0ac8b9);color:var(--rc,#0ac8b9);font-size:9.5px;font-weight:850;letter-spacing:.05em;text-transform:uppercase}
#bs3d-custom .b-ghost.is-copied{border-color:#7ed957;color:#c9fcb4;background:rgba(22,58,34,.85)}
#bs3d-custom button{touch-action:manipulation}
@media(max-width:720px){
  #bs3d-custom .cols{grid-template-columns:1fr}
  #bs3d-custom .rrow{grid-template-columns:1fr auto}
  #bs3d-custom .top-inputs{margin-left:0;width:100%}
}
@media(max-width:480px){
  #bs3d-custom{padding:10px}
  #bs3d-custom .top-bar{padding:10px;gap:8px}
  #bs3d-custom .top-title{font-size:16px;flex-wrap:wrap}
  #bs3d-custom .field{flex:1 1 100%;height:40px}
  #bs3d-custom .b,#bs3d-custom .b-ghost,#bs3d-custom .inp{min-height:42px}
  #bs3d-custom .bot-pill,#bs3d-custom .draft-pill,#bs3d-custom .role-pill{height:38px;padding:0 9px}
  #bs3d-custom .side-switch .b-ghost{min-width:0;flex:1 1 100%}
  #bs3d-custom .rrow{grid-template-columns:1fr;gap:6px}
  #bs3d-custom .row-acts{justify-content:stretch}
  #bs3d-custom .row-acts .b,#bs3d-custom .row-acts .b-ghost{flex:1}
}
`;

function showSelect(deps, preset = {}) {
  closeRoot();
  let savedChamp = '';
  try { savedChamp = SaveManager.getTeamChamp?.() || ''; } catch (_) { /* ignore */ }
  let champ = isChampionId(preset.champ) ? preset.champ
    : (isChampionId(savedChamp) ? savedChamp : (CHAMPION_IDS.includes('oncall') ? 'oncall' : CHAMPION_IDS[0]));
  let spells = Array.isArray(preset.spells) && validSpellPair(preset.spells[0], preset.spells[1])
    ? preset.spells.slice(0, 2)
    : loadSpells();
  let laneFilter = 'all';
  let searchQuery = '';
  let activeSkill = 'q';
  let openSpellSlot = -1;
  let lastHoverPoseMs = 0;
  let botLevel = preset.botLevel !== undefined ? normalizeBotLevel(preset.botLevel, DEFAULT_BOT_LEVEL) : loadBotLevel();

  const career = getCareer();
  const unlockedHats = HATS.filter((x) => isHatUnlocked(x, career));
  let hat = preset.hat !== undefined ? preset.hat : getHat();
  if (!unlockedHats.some((x) => x.id === hat)) hat = '';

  root = document.createElement('div');
  root.id = 'bs3d-select';
  const hatOpt = (x) => `<option value="${esc(x.id)}"${x.id === hat ? ' selected' : ''}>${esc(x.name)}</option>`;
  const laneChipsHtml = LANE_FILTERS.map((lane) => `
    <button type="button" class="lane-chip${lane === laneFilter ? ' on' : ''}" data-lane="${esc(lane)}" title="${esc(LANE_LABEL[lane] || 'ALL LANES')}">
      <span class="ic">${laneIconHtml(lane, 14)}</span>
      <span>${esc(LANE_SHORT[lane] || lane.toUpperCase())}</span>
    </button>`).join('');

  root.innerHTML = `
    <style>${SELECT_CSS}</style>
    <div class="sel-shell">
      <aside class="sel-left">
        <div class="sel-head">
          <button type="button" id="back-menu" class="btn-ghost">
            <span class="ic">${UI_ICONS.back}</span>
            <span>${esc(cleanLabel(t('ui.back')) || 'BACK')}</span>
          </button>
          <div class="sel-brand">
            <div class="sel-title">BUG SMASH <span>// 3D WAR ROOM</span></div>
            <div class="sel-sub">Select your dev &middot; 5v5 Office Siege</div>
          </div>
        </div>

        <div class="sel-profile">
          <label class="sel-field" title="Player callsign">
            <span class="ic">${UI_ICONS.user}</span>
            <input id="n" maxlength="14" placeholder="Callsign (Intern)" autocomplete="off">
          </label>
          <label class="sel-field" title="Cosmetic career hat">
            <span class="ic">${UI_ICONS.hat}</span>
            <select id="hat">${unlockedHats.map(hatOpt).join('')}</select>
          </label>
        </div>

        <div class="sel-filters">
          <div id="lanes" class="lane-row">${laneChipsHtml}</div>
          <div class="search-row">
            <div class="search-wrap">
              <span class="ic">${UI_ICONS.search}</span>
              <input id="search" type="text" maxlength="32" placeholder="${esc(trSel('select.searchPlaceholder', 'Search dev, role, lane... (/)'))}" autocomplete="off">
              <kbd id="search-kbd" class="sel-kbd" title="${esc(trSel('select.searchKeyHint', 'Press / to search'))}" aria-hidden="true">/</kbd>
              <button type="button" id="search-clear" class="search-clear" title="Clear search" hidden>${UI_ICONS.close}</button>
            </div>
            <span id="roster-count" class="roster-count"></span>
            <button type="button" id="rand-btn" class="btn-rand" title="Random champion">
              <span class="ic">${UI_ICONS.random}</span>
              <span>RANDOM</span>
            </button>
          </div>
        </div>

        <div id="grid" class="sel-grid" role="listbox" aria-label="Champion roster"></div>
      </aside>

      <main class="sel-stage">
        <div id="stage-host" class="stage-host"></div>
        <div class="stage-vig"></div>
        <div class="stage-ui">
          <div id="hero-top" class="hero-top"></div>

          <div class="stage-hint">
            <span class="ic">${UI_ICONS.rotate}</span>
            <span>Drag to rotate &middot; Scroll to zoom &middot; Dbl-click reset &middot; Q/W/E/R preview</span>
          </div>

          <div class="stage-bottom">
            <div id="skill-dock" class="skill-dock"></div>

            <div id="err-wrap" class="err-strip" hidden>
              <span class="ic">${UI_ICONS.warn}</span>
              <span id="err"></span>
            </div>

            <div class="action-dock">
              <div class="spell-cluster">
                <button type="button" id="spell-d" class="sp-slot" title="Select Summoner Spell D"></button>
                <button type="button" id="spell-swap" class="sp-util" title="Swap D and F spells">
                  <span class="ic">${UI_ICONS.swap}</span>
                </button>
                <button type="button" id="spell-f" class="sp-slot" title="Select Summoner Spell F"></button>
                <button type="button" id="spell-rec" class="sp-util" title="Equip recommended lane spells">
                  <span class="ic">${UI_ICONS.spark}</span>
                  <span>REC</span>
                </button>
                <div id="spell-pop" class="spell-pop" hidden></div>
              </div>

              <div class="launch-cluster">
                <button type="button" id="off" class="btn btn-primary">
                  <span class="ic">${UI_ICONS.play}</span>
                  <span>PLAY VS BOTS</span>
                </button>
                <button type="button" id="bot-lvl-off" class="btn btn-bot" title="Cycle offline bot difficulty">
                  <span class="ic">${UI_ICONS.bot}</span>
                  <span class="bot-dot"></span>
                  <span>BOT: <span class="bot-lvl-name"></span></span>
                </button>
                <button type="button" id="sbx" class="btn btn-amber">
                  <span class="ic">${UI_ICONS.sandbox}</span>
                  <span>SANDBOX</span>
                </button>
                <button type="button" id="on" class="btn btn-cyan">
                  <span class="ic">${UI_ICONS.globe}</span>
                  <span>${esc(cleanLabel(t('lobby.quickMatch')) || 'QUICK MATCH')}</span>
                </button>
                <button type="button" id="cust" class="btn btn-violet">
                  <span class="ic">${UI_ICONS.room}</span>
                  <span>CUSTOM ROOM</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>`;
  document.body.appendChild(root);

  const $ = (s) => root.querySelector(s);
  const nameEl = $('#n');
  nameEl.value = preset.name || getName();
  const hatEl = $('#hat');
  const searchEl = $('#search');
  const searchKbdEl = $('#search-kbd');
  const searchClearEl = $('#search-clear');
  const countEl = $('#roster-count');
  const grid = $('#grid');
  const heroTop = $('#hero-top');
  const skillDock = $('#skill-dock');
  const errWrap = $('#err-wrap');
  const errEl = $('#err');
  const spellDBtn = $('#spell-d');
  const spellFBtn = $('#spell-f');
  const spellPop = $('#spell-pop');
  const stageHost = $('#stage-host');

  const stage = createChampStage3D(stageHost, { initialChamp: champ, initialHat: hat });

  const setError = (msg) => {
    const text = String(msg || '').trim();
    errEl.textContent = text;
    errWrap.hidden = !text;
  };

  const filteredIds = () => {
    const q = searchQuery.trim().toLowerCase();
    return ROSTER_ORDER.filter((id) => {
      const d = CHAMPIONS[id];
      if (!d) return false;
      if (laneFilter !== 'all' && d.lane !== laneFilter) return false;
      if (!q) return true;
      const hay = `${id} ${d.name || ''} ${d.title || ''} ${d.role || ''} ${d.lane || ''} ${d.blurb || ''}`.toLowerCase();
      return hay.includes(q);
    });
  };

  const renderHeroHeader = () => {
    const d = CHAMPIONS[champ];
    if (!d) { heroTop.innerHTML = ''; return; }
    root.style.setProperty('--accent', toHex(d.color));
    const b = d.base || {};
    const hp = Math.round(b.hp || 0);
    const dmg = Math.round(b.ad || 0);
    const rng = Math.round(b.range || 0);
    const spd = Math.round(b.ms || 0);
    const hpPct = Math.min(100, Math.max(12, Math.round((hp / 700) * 100)));
    const dmgPct = Math.min(100, Math.max(12, Math.round((dmg / 70) * 100)));
    const rngPct = Math.min(100, Math.max(12, Math.round((rng / 540) * 100)));
    const spdPct = Math.min(100, Math.max(16, Math.round(((spd - 290) / 72) * 100)));
    const diff = Math.max(1, Math.min(3, Number(d.difficulty) || 2));
    const pips = [1, 2, 3].map((i) => `<span class="diff-pip${i <= diff ? ' on' : ''}"></span>`).join('');
    const laneText = LANE_LABEL[d.lane] || String(d.lane || '').toUpperCase();

    heroTop.innerHTML = `
      <div class="hero-id">
        <div class="hero-name-row">
          <h1 class="hero-name">${esc(d.name)}</h1>
          <span class="hero-title">${esc(d.title || '')}</span>
        </div>
        <div class="hero-meta">
          <span class="meta-badge">
            <span class="ic">${laneIconHtml(d.lane, 13)}</span>
            <span>${esc(d.role || 'Dev')}${laneText ? ' &middot; ' + esc(laneText) : ''}</span>
          </span>
          <span class="diff-wrap" title="Difficulty ${diff}/3">
            <span>DIFF</span>
            <span class="diff-pips">${pips}</span>
          </span>
        </div>
        ${d.blurb ? `<p class="hero-blurb">${esc(d.blurb)}</p>` : ''}
      </div>
      <div class="hero-stats" aria-label="Base champion stats">
        <div class="stat-item">
          <div class="stat-row"><span class="stat-lbl"><span class="ic">${UI_ICONS.shield}</span>HP</span><span class="stat-val">${hp}</span></div>
          <div class="stat-bar"><div class="stat-fill" style="width:${hpPct}%"></div></div>
        </div>
        <div class="stat-item">
          <div class="stat-row"><span class="stat-lbl"><span class="ic">${UI_ICONS.sword}</span>DMG</span><span class="stat-val">${dmg}</span></div>
          <div class="stat-bar"><div class="stat-fill" style="width:${dmgPct}%"></div></div>
        </div>
        <div class="stat-item">
          <div class="stat-row"><span class="stat-lbl"><span class="ic">${UI_ICONS.range}</span>RNG</span><span class="stat-val">${rng}</span></div>
          <div class="stat-bar"><div class="stat-fill" style="width:${rngPct}%"></div></div>
        </div>
        <div class="stat-item">
          <div class="stat-row"><span class="stat-lbl"><span class="ic">${UI_ICONS.speed}</span>SPD</span><span class="stat-val">${spd}</span></div>
          <div class="stat-bar"><div class="stat-fill" style="width:${spdPct}%"></div></div>
        </div>
      </div>`;
  };

  const buildSkillTags = (cur) => {
    if (!cur) return [];
    const stanceFallback = cur.stances && typeof cur.stances === 'object' ? Object.values(cur.stances)[0] : null;
    const src = (stanceFallback && !cur.dmg && !cur.heal && !cur.shield && !cur.range) ? { ...stanceFallback, ...cur } : cur;
    const tags = [];
    const fmtAmt = (spec) => {
      if (typeof spec === 'number' && spec > 0) return String(Math.round(spec));
      if (!spec || typeof spec !== 'object') return '';
      const base = Number(spec.base) > 0 ? Math.round(spec.base) : 0;
      const ratio = spec.ad > 0 ? '+AD' : spec.ap > 0 ? '+AP' : spec.hp > 0 ? '+HP' : '';
      return base > 0 ? `${base}${ratio}` : ratio.replace(/^\+/, '');
    };
    const dmgSpec = src.dmg || src.obj?.dmg || src.trail?.dmg;
    const holdDmg = src.hold?.scale?.dmg;
    if (Array.isArray(holdDmg) && holdDmg.length >= 2 && Number(holdDmg[1]) > 0) {
      tags.push({ cls: 'dmg', text: `DMG ${Math.round(holdDmg[0])}-${Math.round(holdDmg[1])}` });
    } else if (dmgSpec) {
      const txt = fmtAmt(dmgSpec);
      if (txt) tags.push({ cls: 'dmg', text: `DMG ${txt}` });
    }
    const ccChecks = [
      ['STUN', src.stun || src.wallStun || src.obj?.stun],
      ['SUPPRESS', src.suppress],
      ['AIR', src.airborne || src.obj?.airborne],
      ['ROOT', src.root || src.obj?.root],
      ['CHARM', src.charm],
      ['FEAR', src.fear],
      ['TAUNT', src.taunt],
      ['SILENCE', src.silence],
      ['POLY', src.poly],
      ['DISARM', src.disarm],
      ['BLIND', src.blind],
    ];
    let addedCc = false;
    for (const [label, spec] of ccChecks) {
      if (spec && (Number(spec.ms) > 0 || spec === true)) {
        const ms = Number(spec.ms);
        tags.push({ cls: 'cc', text: ms > 0 ? `${label} ${(ms / 1000).toFixed(1)}s` : label });
        addedCc = true;
        break;
      }
    }
    if (!addedCc) {
      const slow = src.slow || src.obj?.slow || src.trail?.slow;
      if (slow && (Number(slow.pct) > 0 || Number(slow.ms) > 0)) {
        const pct = Number(slow.pct);
        tags.push({ cls: 'cc', text: pct > 0 ? `SLOW ${Math.round(pct <= 1 ? pct * 100 : pct)}%` : 'SLOW' });
      }
    }
    const shieldSpec = src.shield || src.self?.shield || src.tether?.shield || src.obj?.shield;
    if (shieldSpec) {
      const txt = fmtAmt(shieldSpec);
      tags.push({ cls: 'shield', text: txt ? `SHIELD ${txt}` : 'SHIELD' });
    }
    const healSpec = src.heal || src.self?.heal || src.tether?.heal || src.obj?.heal;
    if (healSpec || (src.rewind && src.rewind.hp)) {
      const txt = fmtAmt(healSpec);
      tags.push({ cls: 'heal', text: txt ? `HEAL ${txt}` : 'HEAL' });
    }
    if (src.global) {
      tags.push({ cls: 'range', text: 'RANGE GLOBAL' });
    } else {
      const rng = Number(src.range) || Number(src.charge?.range) || Number(src.reach) || Number(src.obj?.range) || 0;
      const rad = Number(src.radius) || Number(src.obj?.radius) || 0;
      if (rng > 0) tags.push({ cls: 'range', text: `RANGE ${Math.round(rng)}` });
      else if (rad > 0) tags.push({ cls: 'range', text: `RANGE ${Math.round(rad)}` });
    }
    return tags;
  };

  const buildSkillDetailHtml = (sk) => {
    const cur = sk[activeSkill];
    if (!cur) return '';
    const desc = tText(`skill.${champ}.${activeSkill}`, cur.desc || '');
    const cdTag = cur.cd > 0 ? `${cur.cd}s CD` : 'INSTANT';
    const mpTag = cur.mana > 0 ? `${cur.mana} MANA` : 'NO COST';
    const extraTagsHtml = buildSkillTags(cur)
      .map((tg) => `<span class="sk-tag ${tg.cls}">${esc(tg.text)}</span>`)
      .join('');
    return `
      <div class="sk-det-head">
        <span class="sk-det-title">[${activeSkill.toUpperCase()}] ${esc(cur.name || '')}</span>
        <span class="sk-tag">${esc(cdTag)}</span>
        <span class="sk-tag mana">${esc(mpTag)}</span>
        ${extraTagsHtml}
      </div>
      <p class="sk-det-desc">${esc(desc)}</p>`;
  };

  const syncSkillSelection = () => {
    const d = CHAMPIONS[champ];
    const sk = d?.skills || {};
    skillDock.querySelectorAll('.sk-btn').forEach((btn) => {
      btn.classList.toggle('on', btn.dataset.slot === activeSkill);
    });
    const det = skillDock.querySelector('.sk-detail');
    if (det) det.innerHTML = buildSkillDetailHtml(sk);
  };

  const renderSkills = () => {
    const d = CHAMPIONS[champ];
    const sk = d?.skills || {};
    if (!sk[activeSkill]) activeSkill = SKILL_SLOTS.find((k) => sk[k]) || 'q';

    const keysHtml = SKILL_SLOTS.map((slot) => {
      const s = sk[slot];
      if (!s) return '';
      const cdText = s.cd > 0 ? `${s.cd}s` : 'INST';
      const mpText = s.mana > 0 ? `${s.mana} MP` : 'FREE';
      return `
        <button type="button" class="sk-btn${slot === activeSkill ? ' on' : ''}" data-slot="${slot}">
          <span class="sk-ic">${skillIconHtml(champ, slot, s, 28)}<span class="sk-key">${slot.toUpperCase()}</span></span>
          <span class="sk-info">
            <span class="sk-name">${esc(s.name || slot.toUpperCase())}</span>
            <span class="sk-meta">${esc(cdText)} &middot; ${esc(mpText)}</span>
          </span>
        </button>`;
    }).join('');

    const cur = sk[activeSkill];
    skillDock.innerHTML = `
      <div class="skill-keys">${keysHtml}</div>
      <div class="sk-detail">${cur ? buildSkillDetailHtml(sk) : ''}</div>`;

    skillDock.querySelectorAll('.sk-btn').forEach((btn) => {
      const slot = btn.dataset.slot;
      btn.onclick = () => {
        activeSkill = slot;
        syncSkillSelection();
        stage.triggerPose(slot);
      };
      btn.onmouseenter = () => {
        if (activeSkill === slot) return;
        activeSkill = slot;
        syncSkillSelection();
        const now = performance.now();
        if (now - lastHoverPoseMs >= 240) {
          lastHoverPoseMs = now;
          stage.triggerPose(slot);
        }
      };
    });
  };

  const renderSpells = () => {
    const spD = SPELLS[spells[0]] || SPELLS[DEFAULT_SPELLS[0]];
    const spF = SPELLS[spells[1]] || SPELLS[DEFAULT_SPELLS[1]];

    const slotHtml = (key, sp) => `
      <span class="sp-key">${key}</span>
      ${spellIconHtml(sp.id, 28)}
      <span class="sp-txt">
        <b>${esc(sp.name)}</b>
        <small>${sp.cd}s${sp.maxCharges > 1 ? ' &middot; ' + sp.maxCharges + 'x' : ''}</small>
      </span>`;

    spellDBtn.innerHTML = slotHtml('D', spD);
    spellFBtn.innerHTML = slotHtml('F', spF);
    spellDBtn.classList.toggle('open', openSpellSlot === 0);
    spellFBtn.classList.toggle('open', openSpellSlot === 1);

    if (openSpellSlot < 0) {
      spellPop.hidden = true;
      return;
    }

    const slotKey = openSpellSlot === 0 ? 'D' : 'F';
    const otherIdx = openSpellSlot === 0 ? 1 : 0;
    const otherKey = otherIdx === 0 ? 'D' : 'F';

    spellPop.innerHTML = `
      <div class="spell-pop-head">
        <span>Assign Office Perk &middot; Key [${slotKey}]</span>
        <button type="button" class="spell-pop-close" id="sp-close" title="Close">${UI_ICONS.close}</button>
      </div>
      <div class="spell-grid">
        ${SPELL_IDS.map((id) => {
          const sp = SPELLS[id];
          const isCur = spells[openSpellSlot] === id;
          const isOther = spells[otherIdx] === id;
          const desc = tText(`spell.${id}`, sp.desc || '');
          const badge = isCur
            ? `<span class="sp-opt-badge">${slotKey}</span>`
            : (isOther ? `<span class="sp-opt-badge alt">SWAP ${otherKey}</span>` : '');
          return `
            <button type="button" class="sp-opt${isCur ? ' cur' : (isOther ? ' other' : '')}" data-sp="${esc(id)}">
              ${spellIconHtml(id, 30)}
              <span class="sp-opt-body">
                <span class="sp-opt-top">
                  <b>${esc(sp.name)}</b>
                  <span class="sp-opt-cd">${sp.cd}s</span>
                  ${badge}
                </span>
                <span class="sp-opt-desc">${esc(desc)}</span>
              </span>
            </button>`;
        }).join('')}
      </div>`;
    spellPop.hidden = false;

    const closeBtn = spellPop.querySelector('#sp-close');
    if (closeBtn) closeBtn.onclick = (e) => { e.stopPropagation(); openSpellSlot = -1; renderSpells(); };
    spellPop.querySelectorAll('.sp-opt').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const picked = btn.dataset.sp;
        if (!SPELLS[picked]) return;
        const next = spells.slice(0, 2);
        if (next[otherIdx] === picked) {
          next[0] = spells[1];
          next[1] = spells[0];
        } else {
          next[openSpellSlot] = picked;
        }
        if (validSpellPair(next[0], next[1])) {
          spells = next;
          saveSpells(spells);
          setError('');
        }
        openSpellSlot = -1;
        renderSpells();
      };
    });
  };

  const selectChampion = (id, { scroll = false } = {}) => {
    if (!isChampionId(id)) return;
    champ = id;
    activeSkill = 'q';
    try { SaveManager.setTeamChamp?.(id); } catch (_) { /* ignore */ }
    grid.querySelectorAll('.c-card').forEach((el) => {
      const sel = el.dataset.id === id;
      el.classList.toggle('sel', sel);
      el.setAttribute('aria-selected', sel ? 'true' : 'false');
      if (sel && scroll) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    stage.setChampion(id, hat);
    renderHeroHeader();
    renderSkills();
  };

  const renderGrid = () => {
    const ids = filteredIds();
    countEl.textContent = `${ids.length}/${CHAMPION_IDS.length}`;
    searchClearEl.hidden = !searchQuery;
    if (searchKbdEl) searchKbdEl.hidden = !!searchQuery;

    if (!ids.length) {
      grid.innerHTML = `<div class="grid-empty">No developers match "${esc(searchQuery)}".<br><button type="button" id="reset-filters" class="btn-ghost" style="margin-top:10px">RESET FILTERS</button></div>`;
      const rst = grid.querySelector('#reset-filters');
      if (rst) rst.onclick = () => {
        laneFilter = 'all';
        searchQuery = '';
        searchEl.value = '';
        root.querySelectorAll('#lanes .lane-chip').forEach((x) => x.classList.toggle('on', x.dataset.lane === 'all'));
        renderGrid();
      };
      return;
    }

    grid.innerHTML = '';
    for (const id of ids) {
      const d = CHAMPIONS[id];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'c-card' + (id === champ ? ' sel' : '');
      b.dataset.id = id;
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', id === champ ? 'true' : 'false');
      b.title = `${d.name}${d.title ? ' — ' + d.title : ''}`;
      b.innerHTML = `${champCrestSvg(id, 46)}<span class="c-name">${esc(d.name)}</span><span class="c-role">${esc(d.role || '')}</span>`;
      b.onclick = () => selectChampion(id);
      grid.appendChild(b);
    }
  };

  // Event bindings.
  hatEl.onchange = () => {
    hat = hatEl.value;
    try { SaveManager.setHat?.(hat); } catch (_) { /* ignore */ }
    stage.setHat(hat);
  };

  root.querySelectorAll('#lanes .lane-chip').forEach((btn) => {
    btn.onclick = () => {
      laneFilter = btn.dataset.lane || 'all';
      root.querySelectorAll('#lanes .lane-chip').forEach((x) => x.classList.toggle('on', x === btn));
      renderGrid();
    };
  });

  searchEl.oninput = () => {
    searchQuery = searchEl.value;
    renderGrid();
  };
  searchEl.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (searchQuery || searchEl.value) {
        searchQuery = '';
        searchEl.value = '';
        renderGrid();
      } else {
        searchEl.blur();
      }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      const ids = filteredIds();
      if (ids.length) selectChampion(ids[0], { scroll: true });
      searchEl.blur();
    }
  };
  searchClearEl.onclick = () => {
    searchQuery = '';
    searchEl.value = '';
    renderGrid();
    searchEl.focus();
  };

  $('#rand-btn').onclick = () => {
    const visible = filteredIds();
    const pool = visible.length > 1 ? visible : ROSTER_ORDER;
    const candidates = pool.filter((id) => id !== champ);
    const pick = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
    if (pick) selectChampion(pick, { scroll: true });
  };

  spellDBtn.onclick = (e) => {
    e.stopPropagation();
    openSpellSlot = openSpellSlot === 0 ? -1 : 0;
    renderSpells();
  };
  spellFBtn.onclick = (e) => {
    e.stopPropagation();
    openSpellSlot = openSpellSlot === 1 ? -1 : 1;
    renderSpells();
  };
  $('#spell-swap').onclick = (e) => {
    e.stopPropagation();
    spells = [spells[1], spells[0]];
    saveSpells(spells);
    openSpellSlot = -1;
    renderSpells();
  };
  $('#spell-rec').onclick = (e) => {
    e.stopPropagation();
    const lane = CHAMPIONS[champ]?.lane || 'mid';
    const rec = ROLE_SPELLS[lane] || DEFAULT_SPELLS;
    if (validSpellPair(rec[0], rec[1])) {
      spells = rec.slice(0, 2);
      saveSpells(spells);
      setError('');
    }
    openSpellSlot = -1;
    renderSpells();
    showToast(`Recommended ${LANE_LABEL[lane] || 'lane'} perks equipped`);
  };
  spellPop.onclick = (e) => e.stopPropagation();

  const onDocClick = () => {
    if (openSpellSlot >= 0) {
      openSpellSlot = -1;
      renderSpells();
    }
  };
  document.addEventListener('click', onDocClick);

  const onKey = (e) => {
    if (e.key === 'Escape' && openSpellSlot >= 0) {
      openSpellSlot = -1;
      renderSpells();
      e.preventDefault();
      return;
    }
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.key === 'Escape' && (searchQuery || searchEl.value)) {
      searchQuery = '';
      searchEl.value = '';
      renderGrid();
      e.preventDefault();
      return;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.key === '/') {
        e.preventDefault();
        searchEl.focus();
        searchEl.select();
        return;
      }
      const low = typeof e.key === 'string' ? e.key.toLowerCase() : '';
      if (SKILL_SLOTS.includes(low) && CHAMPIONS[champ]?.skills?.[low]) {
        activeSkill = low;
        renderSkills();
        stage.triggerPose(low);
        e.preventDefault();
        return;
      }
      if (e.key === 'Home') {
        stage.resetView?.();
        e.preventDefault();
        return;
      }
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      const ids = filteredIds();
      if (!ids.length) return;
      const step = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
      const curIdx = Math.max(0, ids.indexOf(champ));
      const nextId = ids[(curIdx + step + ids.length) % ids.length];
      selectChampion(nextId, { scroll: true });
      e.preventDefault();
    }
  };
  window.addEventListener('keydown', onKey);

  rootCleanup = () => {
    stage.dispose();
    document.removeEventListener('click', onDocClick);
    window.removeEventListener('keydown', onKey);
  };

  const botLvlBtn = $('#bot-lvl-off');
  const botLvlNameEl = botLvlBtn.querySelector('.bot-lvl-name');
  const renderBotLevel = () => {
    const meta = getBotLevelMeta(botLevel);
    const label = botTierLabel(meta);
    const desc = botTierDesc(meta);
    botLvlBtn.style.setProperty('--bot-c', meta.css);
    botLvlBtn.title = `${meta.name}: ${desc} (Click to cycle bot difficulty)`;
    botLvlNameEl.textContent = label;
  };

  renderGrid();
  renderHeroHeader();
  renderSkills();
  renderSpells();
  renderBotLevel();

  const go = async (kind) => {
    if (!validSpellPair(spells[0], spells[1])) {
      setError('Pick two different summoner spells');
      return;
    }
    setError('');
    saveSpells(spells);
    saveBotLevel(botLevel);
    const sp = spells.slice(0, 2);
    const name = nameEl.value.trim() || 'Intern';
    try { SaveManager.setPlayerName?.(name); SaveManager.setHat?.(hat); SaveManager.setTeamChamp?.(champ); } catch (_) { /* ignore */ }
    stage.triggerLock();
    const back = () => showSelect(deps, { champ, name, spells: sp, hat, botLevel });
    const matchOpts = { onPlayAgain: back };
    try {
      if (kind === 'online') await launchOnline({ champ, name, spells: sp, hat }, deps, back, () => launchOffline({ champ, name, spells: sp, hat, botLevel }, deps, back, matchOpts), matchOpts);
      else await launchOffline({ champ, name, spells: sp, hat, botLevel, sandbox: kind === 'sandbox' }, deps, back, matchOpts);
    } catch (e) {
      console.warn('[three] launch failed', e);
      if (kind === 'online') { setError("Can't reach the server: " + String(e && e.message || e).slice(0, 80)); }
      else { setError('Launch failed: ' + String(e && e.message || e).slice(0, 80)); }
    }
  };

  $('#back-menu').onclick = () => goMenu(deps);
  $('#off').onclick = () => go('offline');
  botLvlBtn.onclick = () => {
    botLevel = nextBotLevel(botLevel);
    saveBotLevel(botLevel);
    AudioManager.uiClick?.();
    renderBotLevel();
  };
  $('#sbx').onclick = () => go('sandbox');
  $('#on').onclick = () => go('online');
  $('#cust').onclick = () => showCustom(deps, { champ, name: nameEl.value.trim() || getName() || 'Intern', hat });
}

function showCustom(deps, preset = {}) {
  closeRoot();
  const Room = deps.Room;
  let savedChamp = '';
  try { savedChamp = SaveManager.getTeamChamp?.() || ''; } catch (_) { /* ignore */ }
  let champ = isChampionId(preset.champ) ? preset.champ
    : (isChampionId(savedChamp) ? savedChamp : (CHAMPION_IDS.includes('oncall') ? 'oncall' : CHAMPION_IDS[0]));
  let hat = preset.hat !== undefined ? preset.hat : getHat();
  let activeRoom = null;
  let roomTeardown = null;
  let handedOff = false;
  let refreshTimer = 0;

  const httpBase = () => Room.teamServerUrl().replace(/^ws/, 'http').replace(/\/+$/, '');
  const cleanRoom = (leave = true) => {
    if (roomTeardown) { const fn = roomTeardown; roomTeardown = null; try { fn(); } catch (_) { /* ignore */ } }
    if (activeRoom && leave && !handedOff) { try { activeRoom.leave(); } catch (_) { /* ignore */ } }
    activeRoom = null;
  };
  rootCleanup = () => {
    clearInterval(refreshTimer);
    cleanRoom(true);
  };

  root = document.createElement('div');
  root.id = 'bs3d-custom';
  const champOpt = (id) => {
    const d = CHAMPIONS[id];
    const lane = d?.lane ? ` (${LANE_SHORT[d.lane] || d.lane.toUpperCase()})` : '';
    return `<option value="${esc(id)}"${id === champ ? ' selected' : ''}>${esc(d.name)}${esc(lane)}</option>`;
  };

  root.innerHTML = `
    <style>${CUSTOM_CSS}</style>
    <div class="wrap">
      <div class="top-bar">
        <button type="button" id="back-menu" class="b-ghost">
          <span class="ic">${UI_ICONS.back}</span>
          <span>${esc(cleanLabel(t('ui.back')) || 'BACK')}</span>
        </button>
        <h1 class="top-title">
          <span class="ic">${UI_ICONS.room}</span>
          <span>${esc(cleanLabel(t('custom.title')) || 'CUSTOM ROOMS')}</span>
          <span class="top-tag">3D WAR ROOM</span>
        </h1>
        <div class="top-inputs">
          <label class="field" title="Player callsign">
            <span class="ic">${UI_ICONS.user}</span>
            <input id="cname" maxlength="16" placeholder="Your name" style="width:128px" autocomplete="off">
          </label>
          <label class="field" title="Preferred champion">
            <select id="cchamp">${ROSTER_ORDER.map(champOpt).join('')}</select>
          </label>
        </div>
      </div>

      <div id="cerr-box" class="err-box" hidden>
        <span class="ic">${UI_ICONS.warn}</span>
        <span id="cerr"></span>
      </div>

      <div id="list-view">
        <div class="bar-box">
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <input id="rname" maxlength="28" placeholder="Room name (e.g. Friday Deploy)" class="inp" style="flex:1;min-width:180px">
            <button type="button" id="create-btn" class="b">${esc(cleanLabel(t('custom.create')) || 'CREATE ROOM')}</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:9px">
            <input id="rcode" maxlength="32" placeholder="Paste room code..." class="inp" style="flex:1;min-width:180px">
            <button type="button" id="join-code-btn" class="b b-cyan">
              <span class="ic">${UI_ICONS.link}</span>
              <span>${esc(cleanLabel(t('custom.code')) || 'JOIN BY CODE')}</span>
            </button>
            <button type="button" id="refresh-btn" class="b-ghost">
              <span class="ic">${UI_ICONS.rotate}</span>
              <span>${esc(cleanLabel(t('custom.refresh')) || 'REFRESH')}</span>
            </button>
          </div>
        </div>
        <div id="rooms-list" class="panel" style="margin-top:12px">Loading open rooms...</div>
      </div>
      <div id="room-view" style="display:none"></div>
    </div>`;
  document.body.appendChild(root);

  const $ = (s) => root.querySelector(s);
  const nameEl = $('#cname');
  nameEl.value = preset.name || getName() || '';
  const champEl = $('#cchamp');
  champEl.onchange = () => {
    champ = champEl.value;
    try { SaveManager.setTeamChamp?.(champ); } catch (_) { /* ignore */ }
  };
  const codeEl = $('#rcode');
  if (preset.joinCode) codeEl.value = String(preset.joinCode).trim();
  const rnameEl = $('#rname');
  const errBox = $('#cerr-box');
  const errEl = $('#cerr');
  const listView = $('#list-view');
  const roomView = $('#room-view');
  const roomsList = $('#rooms-list');

  const setCustomErr = (msg) => {
    const text = String(msg || '').trim();
    errEl.textContent = text;
    errBox.hidden = !text;
  };

  const curName = () => {
    const n = nameEl.value.trim() || 'Intern';
    try { SaveManager.setPlayerName?.(n); } catch (_) { /* ignore */ }
    return n;
  };

  async function fetchRooms() {
    if (activeRoom || !root) return;
    try {
      const ctrl = new AbortController();
      const tm = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch(`${httpBase()}/api/team/rooms`, { signal: ctrl.signal, cache: 'no-store' });
      clearTimeout(tm);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rooms = Array.isArray(data) ? data : (Array.isArray(data?.rooms) ? data.rooms : []);
      renderRooms(rooms);
    } catch (e) {
      roomsList.innerHTML = `<div style="color:#89a3b8;padding:14px;text-align:center">Could not load rooms (${esc(e?.message || e)}). You can still Create or Join by Code.</div>`;
    }
  }

  function renderRooms(rooms) {
    if (!rooms.length) {
      roomsList.innerHTML = '<div style="color:#89a3b8;padding:18px;text-align:center">No open custom rooms yet. Create one and share the code or invite link.</div>';
      return;
    }
    roomsList.innerHTML = '';
    for (const r of rooms) {
      const open = !r.locked && (r.phase === 'room' || !r.phase) && (r.humans | 0) < ROOM_MAX_HUMANS;
      const specCount = Number(r.spectators) || 0;
      const specMax = Number(r.maxSpectators) || ROOM_MAX_SPECTATORS;
      const canWatch = r.phase !== 'ended' && specCount < specMax;
      const mode = normalizeDraftMode(r.draftMode);
      const modeBadge = mode === 'draft'
        ? '<span class="mode-badge is-draft">DRAFT</span>'
        : '<span class="mode-badge is-blind">BLIND</span>';
      const row = document.createElement('div');
      row.className = 'rrow';
      row.innerHTML = `
        <div><div class="rrow-name"><b>${esc(r.roomName || 'Untitled room')}</b>${modeBadge}</div><div style="font-size:11px;color:#7e98ad;margin-top:2px">code ${esc(r.roomId)}</div></div>
        <div class="cell-ic" style="color:#f0d58a"><span class="ic">${UI_ICONS.crown}</span><span>${esc(r.host || '?')}</span></div>
        <div class="cell-ic"><span class="ic">${UI_ICONS.user}</span><span>${r.humans | 0}/${ROOM_MAX_HUMANS}</span></div>
        <div class="cell-ic" style="color:#b8d4e8"><span class="dot dot-blue"></span><span>${r.blue | 0}</span><span style="opacity:.45">/</span><span class="dot dot-red"></span><span>${r.red | 0}</span></div>
        <div class="cell-ic" style="color:${open ? '#7ed957' : '#ffb347'}"><span class="dot ${open ? 'dot-green' : 'dot-amber'}"></span><span>${open ? 'OPEN' : esc(String(r.phase || 'LOCKED').toUpperCase())}</span></div>
        <div class="row-acts">
          <button type="button" class="b" data-ra="join" style="height:32px;padding:0 13px;font-size:12px" ${open ? '' : 'disabled'}>${open ? esc(cleanLabel(t('ui.join')) || 'JOIN') : 'LOCKED'}</button>
          <button type="button" class="b-ghost b-watch" data-ra="watch" ${canWatch ? '' : 'disabled'}>${hudIconHtml('spectate', 14)}<span>WATCH (${specCount}/${specMax})</span></button>
        </div>`;
      const joinBtn = row.querySelector('[data-ra="join"]');
      const watchBtn = row.querySelector('[data-ra="watch"]');
      if (open && joinBtn) joinBtn.onclick = () => connectCustom('join', r.roomId);
      if (canWatch && watchBtn) watchBtn.onclick = () => connectCustom('spectate', r.roomId);
      roomsList.appendChild(row);
    }
  }

  async function connectCustom(kind, arg, { fromInvite = false } = {}) {
    if (activeRoom) return;
    if (!window.Colyseus) { setCustomErr('Colyseus client script not loaded.'); return; }
    setCustomErr('');
    const name = curName();
    const prefRole = SaveManager.getPreferredRole?.() || '';
    const opts = { name, champ, hat, pid: getPid(), ...(prefRole ? { role: prefRole } : {}) };
    try {
      const cli = new window.Colyseus.Client(Room.teamServerUrl());
      const room = kind === 'create'
        ? await cli.create(ROOM_TYPE, { ...opts, roomName: arg || `${name}'s Room` })
        : (kind === 'spectate'
          ? await cli.joinById(arg, { ...opts, custom: true, spectate: true })
          : await cli.joinById(arg, opts));
      enterCustomRoom(room, name);
    } catch (e) {
      console.warn('[three:custom] connect failed', e);
      if (fromInvite) {
        setCustomErr('Invite expired, room is full, or match already started.');
      } else {
        const verb = kind === 'create' ? 'create' : (kind === 'spectate' ? 'watch' : 'join');
        setCustomErr(`Could not ${verb} room: ${String(e?.message || e).slice(0, 90)}`);
      }
    }
  }

  function enterCustomRoom(room, playerName) {
    if (roomTeardown) { const fn = roomTeardown; roomTeardown = null; try { fn(); } catch (_) { /* ignore */ } }
    activeRoom = room;
    handedOff = false;
    clearInterval(refreshTimer);
    listView.style.display = 'none';
    roomView.style.display = 'block';

    let lastSig = '';
    let lastBaseSig = '';
    let pendingBotLevel = '';
    let pendingBotTimer = 0;
    let pendingDraftMode = '';
    let pendingDraftTimer = 0;
    let pendingRole = null; // { role, at }
    let copyResetTimer = 0;

    const clearPendingBot = () => {
      if (pendingBotTimer) { clearTimeout(pendingBotTimer); pendingBotTimer = 0; }
      pendingBotLevel = '';
    };
    const clearPendingDraft = () => {
      if (pendingDraftTimer) { clearTimeout(pendingDraftTimer); pendingDraftTimer = 0; }
      pendingDraftMode = '';
    };
    const clearCopyReset = () => {
      if (copyResetTimer) { clearTimeout(copyResetTimer); copyResetTimer = 0; }
    };

    const srvParam = new URLSearchParams(location.search).get('server');
    const inviteUrl = `${location.origin}${location.pathname}?renderer=3d&join=${encodeURIComponent(room.roomId)}${srvParam ? `&server=${encodeURIComponent(srvParam)}` : ''}`;

    const returnToList = (leaveRoom) => {
      cleanRoom(leaveRoom);
      roomView.style.display = 'none';
      roomView.innerHTML = '';
      listView.style.display = 'block';
      fetchRooms();
      refreshTimer = setInterval(fetchRooms, 5000);
    };

    const onRoomClick = (e) => {
      if (handedOff || activeRoom !== room) return;
      const target = e.target;
      if (!target || typeof target.closest !== 'function') return;

      const draftPill = target.closest('.draft-pill[data-draft-mode]');
      if (draftPill) {
        const st = room.state;
        if (!st || st.phase !== 'room') return;
        const isHost = !!st.hostId && st.hostId === room.sessionId;
        if (!isHost) {
          showToast('Only the host can change match mode');
          return;
        }
        const next = normalizeDraftMode(draftPill.dataset.draftMode);
        const current = pendingDraftMode || normalizeDraftMode(st.draftMode);
        if (next === current) return;
        try {
          room.send('draftMode', { mode: next });
        } catch (err) {
          console.warn('[three:custom] draftMode send failed', err);
          showToast('Could not send draft mode update');
          return;
        }
        try { AudioManager.uiClick?.(); } catch (_) { /* audio optional */ }
        clearPendingDraft();
        pendingDraftMode = next;
        pendingDraftTimer = setTimeout(() => {
          pendingDraftTimer = 0;
          if (handedOff || activeRoom !== room) return;
          const liveNorm = normalizeDraftMode(room.state?.draftMode);
          if (liveNorm !== pendingDraftMode) {
            pendingDraftMode = '';
            lastSig = '';
            renderRoomState();
            showToast('Draft mode change was not confirmed by server');
          } else {
            pendingDraftMode = '';
            lastSig = '';
            renderRoomState();
          }
        }, 1500);
        renderRoomState();
        return;
      }

      const rolePill = target.closest('.role-pill[data-role]');
      if (rolePill) {
        const st = room.state;
        if (!st || st.phase !== 'room') return;
        const clicked = normalizeRole(rolePill.dataset.role);
        const draft = parseDraftJson(st.draftJson);
        const curRole = (pendingRole && Date.now() - pendingRole.at < 1200)
          ? pendingRole.role
          : (draft.roles[room.sessionId] || '');
        const nextRole = clicked && clicked === curRole ? '' : clicked;
        try { SaveManager.setPreferredRole?.(nextRole); } catch (_) { /* ignore */ }
        try { room.send('role', { role: nextRole }); } catch (_) { /* ignore */ }
        try { AudioManager.uiClick?.(); } catch (_) { /* audio optional */ }
        pendingRole = { role: nextRole, at: Date.now() };
        lastSig = '';
        renderRoomState();
        return;
      }

      const botPill = target.closest('.bot-pill[data-bot-lvl]');
      if (botPill) {
        const st = room.state;
        if (!st || st.phase !== 'room') return;
        const isHost = !!st.hostId && st.hostId === room.sessionId;
        if (!isHost) {
          showToast('Only the host can change bot difficulty');
          return;
        }
        const next = normalizeBotLevel(botPill.dataset.botLvl, DEFAULT_BOT_LEVEL);
        const current = pendingBotLevel || normalizeBotLevel(st.botLevel, DEFAULT_BOT_LEVEL);
        if (next === current) return;
        try {
          room.send('botLevel', { level: next });
        } catch (err) {
          console.warn('[three:custom] botLevel send failed', err);
          showToast('Could not send bot difficulty update');
          return;
        }
        try { AudioManager.uiClick?.(); } catch (_) { /* audio optional */ }
        clearPendingBot();
        pendingBotLevel = next;
        pendingBotTimer = setTimeout(() => {
          pendingBotTimer = 0;
          if (handedOff || activeRoom !== room) return;
          const liveRaw = String(room.state?.botLevel || '').trim().toLowerCase();
          const liveNorm = normalizeBotLevel(liveRaw, DEFAULT_BOT_LEVEL);
          if (liveNorm !== pendingBotLevel) {
            const legacySrv = Object.prototype.hasOwnProperty.call(BOT_LEVEL_ALIASES, liveRaw);
            pendingBotLevel = '';
            lastSig = '';
            renderRoomState();
            showToast(legacySrv
              ? 'Server is running an older build — restart server for 5-tier bot levels'
              : 'Bot difficulty change was not confirmed by server');
          } else {
            pendingBotLevel = '';
            lastSig = '';
            renderRoomState();
          }
        }, 1500);
        renderRoomState();
        return;
      }

      if (target.closest('#copy-code')) {
        copyToClipboard(room.roomId).then(() => showToast(`Code ${room.roomId} copied`));
        return;
      }
      const copyLinkBtn = target.closest('#copy-link');
      if (copyLinkBtn) {
        try { AudioManager.uiClick?.(); } catch (_) { /* audio optional */ }
        copyToClipboard(inviteUrl).then((ok) => {
          if (handedOff || activeRoom !== room) return;
          showToast(ok ? 'Invite link copied -- share to auto-join' : `Invite URL: ${inviteUrl}`);
          const liveBtn = roomView.querySelector('#copy-link');
          if (liveBtn && ok) {
            liveBtn.classList.add('is-copied');
            liveBtn.innerHTML = `<span class="ic">${UI_ICONS.check}</span><span>COPIED</span>`;
            clearCopyReset();
            copyResetTimer = setTimeout(() => {
              copyResetTimer = 0;
              const b = roomView.querySelector('#copy-link');
              if (b) {
                b.classList.remove('is-copied');
                b.innerHTML = `<span class="ic">${UI_ICONS.link}</span><span>COPY INVITE LINK</span>`;
              }
            }, 1800);
          }
        });
        return;
      }
      if (target.closest('#leave-room')) {
        returnToList(true);
        return;
      }
      const jb = target.closest('#join-blue');
      if (jb && !jb.disabled) {
        try { room.send('side', { team: 'blue' }); } catch (_) { /* ignore */ }
        return;
      }
      const jr = target.closest('#join-red');
      if (jr && !jr.disabled) {
        try { room.send('side', { team: 'red' }); } catch (_) { /* ignore */ }
        return;
      }
      const js = target.closest('#join-spectate');
      if (js && !js.disabled) {
        const st = room.state;
        const meId = room.sessionId;
        let specs = [];
        try { specs = JSON.parse(st?.spectatorsJson || '[]'); } catch (_) { specs = []; }
        const alreadySpec = Array.isArray(specs) && specs.some((x) => x && x.id === meId);
        if (alreadySpec) {
          let blueN = 0, redN = 0;
          st?.champions?.forEach?.((ch) => {
            if (!ch || ch.isBot) return;
            if (ch.team === 'red') redN++;
            else blueN++;
          });
          const nextSide = blueN <= redN && blueN < PER_SIDE ? 'blue' : (redN < PER_SIDE ? 'red' : (blueN < PER_SIDE ? 'blue' : ''));
          if (!nextSide) { showToast('Both teams are full (5/5)'); return; }
          try { room.send('side', { team: nextSide }); } catch (_) { /* ignore */ }
        } else {
          try { room.send('side', { team: 'spectate' }); } catch (_) { /* ignore */ }
        }
        return;
      }
      if (target.closest('#start-now')) {
        try { room.send('startNow'); } catch (_) { /* ignore */ }
      }
    };
    roomView.addEventListener('click', onRoomClick);

    const offDeny = room.onMessage('botLevelDeny', (msg) => {
      if (handedOff || activeRoom !== room) return;
      clearPendingBot();
      lastSig = '';
      renderRoomState();
      showToast(msg?.reason === 'not_host'
        ? 'Only the host can change bot difficulty'
        : 'Could not change bot difficulty');
    });
    const offDraftDeny = room.onMessage('draftModeDeny', (msg) => {
      if (handedOff || activeRoom !== room) return;
      clearPendingDraft();
      lastSig = '';
      renderRoomState();
      showToast(msg?.reason === 'not_host'
        ? 'Only the host can change match mode'
        : 'Could not change draft mode');
    });
    const offAny = room.onMessage('*', () => { /* ignored in custom room phase */ });

    const onLeave = () => {
      if (handedOff || activeRoom !== room) return;
      returnToList(false);
      showToast('Left custom room');
    };

    const handoffToMatch = () => {
      if (handedOff) return;
      handedOff = true;
      if (roomTeardown) { const fn = roomTeardown; roomTeardown = null; try { fn(); } catch (_) { /* ignore */ } }
      activeRoom = null;
      const back = () => showCustom(deps, { champ, name: playerName, hat });
      const source = Room.createNetSource(room, {
        world: WORLD_5V5,
        champ,
        onMenu: () => { if (running) running.stop(); },
        onPracticeOffline: () => { if (running) running.stop(); launchOffline({ champ, name: playerName, hat }, deps, back, { onPlayAgain: back }); },
      });
      runMatch(source, deps, back, { onPlayAgain: back });
    };

    const renderRoomState = () => {
      if (handedOff || activeRoom !== room) return;
      const st = room.state;
      if (!st) return;
      if (st.phase && st.phase !== 'room') { handoffToMatch(); return; }
      const me = room.sessionId;
      const hostId = st.hostId || '';
      const isHost = !!hostId && hostId === me;
      const draft = parseDraftJson(st.draftJson);
      const rolesMap = { ...draft.roles };
      if (pendingRole && Date.now() - pendingRole.at < 1200) {
        if (pendingRole.role) rolesMap[me] = pendingRole.role;
        else delete rolesMap[me];
      }
      const myRole = rolesMap[me] || '';

      const sides = { blue: [], red: [] };
      let myTeam = '';
      st.champions?.forEach?.((ch, key) => {
        if (!ch || ch.isBot) return;
        const team = ch.team === 'red' ? 'red' : 'blue';
        sides[team].push({
          id: key,
          name: String(ch.name || 'Player'),
          host: key === hostId,
          me: key === me,
          role: rolesMap[key] || '',
        });
        if (key === me) myTeam = team;
      });
      let spectators = [];
      try {
        const parsed = JSON.parse(st.spectatorsJson || '[]');
        if (Array.isArray(parsed)) {
          spectators = parsed
            .filter((x) => x && typeof x.id === 'string')
            .map((x) => ({ id: x.id, name: String(x.name || 'Spectator'), host: x.id === hostId, me: x.id === me }));
        }
      } catch (_) { spectators = []; }
      const meIsSpectator = spectators.some((x) => x.me);
      const serverBotLevel = normalizeBotLevel(st.botLevel, DEFAULT_BOT_LEVEL);
      if (pendingBotLevel && serverBotLevel === pendingBotLevel) clearPendingBot();
      const botLevel = pendingBotLevel || serverBotLevel;
      const botMeta = getBotLevelMeta(botLevel);
      const botName = botTierLabel(botMeta);
      const botDesc = botTierDesc(botMeta);

      const serverDraftMode = normalizeDraftMode(st.draftMode);
      if (pendingDraftMode && serverDraftMode === pendingDraftMode) clearPendingDraft();
      const draftMode = pendingDraftMode || serverDraftMode;
      const draftLabel = draftMode === 'draft' ? 'BAN/PICK DRAFT' : 'BLIND PICK';

      const baseSig = JSON.stringify([st.roomName || '', hostId, isHost, myTeam, meIsSpectator, myRole, sides, spectators, room.roomId]);
      const fullSig = `${baseSig}|${botLevel}|${pendingBotLevel}|${draftMode}|${pendingDraftMode}`;
      if (fullSig === lastSig) return;
      lastSig = fullSig;

      // Fast in-place update when only bot difficulty or draft mode changed (never rebuilds DOM during clicks).
      if (baseSig === lastBaseSig && roomView.querySelector('#bot-lvl-name')) {
        const nameNode = roomView.querySelector('#bot-lvl-name');
        if (nameNode) { nameNode.textContent = botName; nameNode.style.color = botMeta.css; }
        const descNode = roomView.querySelector('#bot-lvl-desc');
        if (descNode) { descNode.textContent = botDesc; descNode.hidden = !botDesc; }
        roomView.querySelectorAll('#bot-lvl .bot-pill').forEach((btn) => {
          const on = btn.dataset.botLvl === botLevel;
          btn.classList.toggle('on', on);
          btn.classList.toggle('pending', on && !!pendingBotLevel);
          btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        const modeTextNode = roomView.querySelector('#draft-mode-lbl');
        if (modeTextNode) {
          modeTextNode.textContent = draftLabel;
          modeTextNode.style.color = draftMode === 'draft' ? '#ff8e9c' : '#7fe7de';
        }
        const roNode = roomView.querySelector('#draft-mode-ro');
        if (roNode) {
          roNode.classList.toggle('is-draft', draftMode === 'draft');
          roNode.textContent = draftMode === 'draft' ? 'BAN/PICK DRAFT (3v3 BANS)' : 'BLIND PICK';
        }
        roomView.querySelectorAll('#draft-mode .draft-pill').forEach((btn) => {
          const on = btn.dataset.draftMode === draftMode;
          btn.classList.toggle('on', on);
          btn.classList.toggle('pending', on && !!pendingDraftMode);
          btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        return;
      }
      lastBaseSig = baseSig;

      const renderSeats = (list) => {
        let html = '';
        for (let i = 0; i < PER_SIDE; i++) {
          const e = list[i];
          if (e) {
            const ic = e.host ? UI_ICONS.crown : UI_ICONS.user;
            const rBadge = e.role
              ? `<span class="seat-role" style="--rc:${ROLE_COLORS[e.role] || '#0ac8b9'}">${roleIconHtml(e.role, 11)}<span>${e.role.toUpperCase()}</span></span>`
              : '';
            html += `<div class="seat${e.me ? ' me' : ''}"><span class="seat-name"><span class="ic" style="color:${e.host ? '#f0d58a' : '#0ac8b9'}">${ic}</span><span>${esc(e.name)}</span>${rBadge}</span><span class="seat-tag">${e.host ? 'HOST ' : ''}${e.me ? '(YOU)' : ''}</span></div>`;
          } else {
            html += `<div class="seat empty"><span class="seat-name"><span class="ic">${UI_ICONS.bot}</span><span>Bot will fill</span></span><span class="seat-tag">AI</span></div>`;
          }
        }
        return html;
      };

      const sideBtnLabel = (isMine, sideName) => (isMine
        ? `<span class="ic">${UI_ICONS.check}</span><span>YOUR SIDE</span>`
        : `<span>JOIN ${sideName}</span>`);

      const botPillsHtml = BOT_LEVEL_ORDER.map((id) => {
        const m = getBotLevelMeta(id);
        const on = id === botLevel;
        const pend = on && !!pendingBotLevel;
        return `<button type="button" class="bot-pill${on ? ' on' : ''}${pend ? ' pending' : ''}" data-bot-lvl="${esc(id)}" aria-pressed="${on ? 'true' : 'false'}" style="--bot-c:${esc(m.css)}" title="${esc(m.name)}: ${esc(botTierDesc(m))}"><span class="bot-dot"></span><span>${esc(botTierLabel(m))}</span></button>`;
      }).join('');

      const draftToggleHtml = isHost
        ? `<div id="draft-mode" class="draft-seg" role="group" aria-label="Match draft mode">`
          + `<button type="button" class="draft-pill${draftMode === 'blind' ? ' on' : ''}${draftMode === 'blind' && pendingDraftMode ? ' pending' : ''}" data-draft-mode="blind" aria-pressed="${draftMode === 'blind' ? 'true' : 'false'}" title="Standard Blind Pick (no bans)"><span>BLIND PICK</span></button>`
          + `<button type="button" class="draft-pill is-draft${draftMode === 'draft' ? ' on' : ''}${draftMode === 'draft' && pendingDraftMode ? ' pending' : ''}" data-draft-mode="draft" aria-pressed="${draftMode === 'draft' ? 'true' : 'false'}" title="3v3 Simultaneous Ban Phase + No Mirror Picks"><span>BAN/PICK DRAFT</span></button>`
          + `</div>`
        : `<span id="draft-mode-ro" class="mode-ro${draftMode === 'draft' ? ' is-draft' : ''}">${draftMode === 'draft' ? 'BAN/PICK DRAFT (3v3 BANS)' : 'BLIND PICK'}</span>`;

      const rolePillsHtml = ROLES.map((r) => {
        const on = r === myRole;
        return `<button type="button" class="role-pill${on ? ' on' : ''}" data-role="${r}" aria-pressed="${on ? 'true' : 'false'}" style="--rc:${ROLE_COLORS[r] || '#0ac8b9'}" title="Preferred role: ${r.toUpperCase()} (click active to clear)">${roleIconHtml(r, 13)}<span>${r.toUpperCase()}</span></button>`;
      }).join('');

      const specDisabled = !meIsSpectator && spectators.length >= ROOM_MAX_SPECTATORS;
      const specPillsHtml = spectators.length
        ? spectators.map((sp) => (
          `<span class="spec-pill${sp.me ? ' me' : ''}">`
          + `${hudIconHtml('spectate', 14, sp.me ? '#f0d58a' : '#0ac8b9')}`
          + (sp.host ? `<span class="ic" style="color:#f0d58a" title="Room Host">${UI_ICONS.crown}</span>` : '')
          + `<span>${esc(sp.name)}</span>`
          + `${sp.host ? '<span class="spec-pill-tag">HOST</span>' : ''}`
          + `${sp.me ? '<span class="spec-pill-tag">(YOU)</span>' : ''}`
          + `</span>`
        )).join('')
        : '<span class="spec-empty">No spectators seated -- click SPECTATE to watch with full map vision.</span>';

      roomView.innerHTML = `
        <div class="panel">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <span class="ic" style="color:#0ac8b9">${UI_ICONS.room}</span>
              <b style="font-size:18px;color:#fff">${esc(st.roomName || 'Custom Room')}</b>
              <span style="padding:3px 8px;border-radius:2px;background:rgba(10,200,185,.12);border:1px solid rgba(10,200,185,.32);color:#7fe7de;font-size:12px;font-weight:700;font-variant-numeric:tabular-nums">CODE: ${esc(room.roomId)}</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" id="copy-code" class="b-ghost"><span class="ic">${UI_ICONS.copy}</span><span>COPY CODE</span></button>
              <button type="button" id="copy-link" class="b-ghost"><span class="ic">${UI_ICONS.link}</span><span>COPY INVITE LINK</span></button>
              <button type="button" id="leave-room" class="b-ghost b-danger"><span class="ic">${UI_ICONS.close}</span><span>${esc(cleanLabel(t('ui.leave')) || 'LEAVE')}</span></button>
            </div>
          </div>

          <div class="side-switch" role="group" aria-label="Choose team or spectate">
            <button type="button" id="join-blue" class="b-ghost b-side-blue${myTeam === 'blue' ? ' on' : ''}" ${myTeam === 'blue' || sides.blue.length >= PER_SIDE ? 'disabled' : ''}>${sideBtnLabel(myTeam === 'blue', 'STARTUP')}</button>
            <button type="button" id="join-spectate" class="b-ghost b-side-spec${meIsSpectator ? ' on' : ''}" ${specDisabled ? 'disabled' : ''}>${hudIconHtml('spectate', 14)}<span>${meIsSpectator ? `SPECTATING (${spectators.length}/${ROOM_MAX_SPECTATORS})` : `SPECTATE (${spectators.length}/${ROOM_MAX_SPECTATORS})`}</span></button>
            <button type="button" id="join-red" class="b-ghost b-side-red${myTeam === 'red' ? ' on' : ''}" ${myTeam === 'red' || sides.red.length >= PER_SIDE ? 'disabled' : ''}>${sideBtnLabel(myTeam === 'red', 'ENTERPRISE')}</button>
          </div>

          ${!meIsSpectator ? `
          <div class="role-bar" role="group" aria-label="Preferred lane role">
            <span class="role-lbl">ROLE PREFERENCE</span>
            <div class="role-pills">${rolePillsHtml}</div>
            <span class="role-auto">${myRole ? `Locked pref: ${myRole.toUpperCase()}` : 'Auto fill lane'}</span>
          </div>` : ''}

          <div class="cols">
            <div>
              <div class="team-head">
                <span class="team-title" style="color:#39c2ff"><span class="dot dot-blue"></span><span>STARTUP (${sides.blue.length}/${PER_SIDE})</span></span>
              </div>
              ${renderSeats(sides.blue)}
            </div>
            <div>
              <div class="team-head">
                <span class="team-title" style="color:#ff6b6b"><span class="dot dot-red"></span><span>ENTERPRISE (${sides.red.length}/${PER_SIDE})</span></span>
              </div>
              ${renderSeats(sides.red)}
            </div>
          </div>

          <div class="spec-strip">
            <div class="spec-head">
              <span class="spec-title">${hudIconHtml('spectate', 14, '#0ac8b9')}<span>SPECTATORS (${spectators.length}/${ROOM_MAX_SPECTATORS})</span></span>
            </div>
            <div class="spec-list">${specPillsHtml}</div>
          </div>

          <div class="room-foot">
            <div>
              <div style="color:#8ea6ba;font-size:13px">Mode: <b id="draft-mode-lbl" style="color:${draftMode === 'draft' ? '#ff8e9c' : '#7fe7de'}">${esc(draftLabel)}</b> &middot; Bot level: <b id="bot-lvl-name" style="color:${esc(botMeta.css)}">${esc(botName)}</b></div>
              <div id="bot-lvl-desc" style="color:#7892a8;font-size:12px;margin-top:3px"${botDesc ? '' : ' hidden'}>${esc(botDesc)}</div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              ${draftToggleHtml}
              ${isHost
                ? `<div id="bot-lvl" class="bot-seg" role="group" aria-label="Bot difficulty"><span class="bot-seg-ic" title="Bot difficulty">${UI_ICONS.bot}</span>${botPillsHtml}</div><button type="button" id="start-now" class="b"><span class="ic">${UI_ICONS.play}</span><span>${esc(cleanLabel(t('ui.startNow')) || 'START NOW')}</span></button>`
                : `<span class="wait-note"><span class="ic">${UI_ICONS.rotate}</span><span>Waiting for host to start...</span></span>`}
            </div>
          </div>
        </div>`;
    };

    roomTeardown = () => {
      clearPendingBot();
      clearPendingDraft();
      clearCopyReset();
      roomView.removeEventListener('click', onRoomClick);
      try { offDeny?.(); } catch (_) { /* ignore */ }
      try { offDraftDeny?.(); } catch (_) { /* ignore */ }
      try { offAny?.(); } catch (_) { /* ignore */ }
      try { room.onStateChange.remove?.(renderRoomState); } catch (_) { /* ignore */ }
      try { room.onLeave.remove?.(onLeave); } catch (_) { /* ignore */ }
    };

    room.onStateChange(renderRoomState);
    room.onLeave(onLeave);
    renderRoomState();
  }

  $('#back-menu').onclick = () => goMenu(deps);
  $('#refresh-btn').onclick = () => fetchRooms();
  $('#create-btn').onclick = () => connectCustom('create', rnameEl.value.trim());
  $('#join-code-btn').onclick = () => {
    const c = codeEl.value.trim();
    if (!c) { setCustomErr('Enter a room code first.'); return; }
    connectCustom('join', c);
  };

  fetchRooms();
  refreshTimer = setInterval(fetchRooms, 5000);

  // Auto-join from ?join=<CODE> (or legacy ?room=<CODE>) invite link once, clearing URL params to avoid reload loops.
  const initialCode = String(preset.joinCode || '').trim();
  if (/^[A-Za-z0-9_-]{3,40}$/.test(initialCode)) {
    codeEl.value = initialCode;
    try {
      const u = new URL(location.href);
      let changed = false;
      if (u.searchParams.has('join')) { u.searchParams.delete('join'); changed = true; }
      if (u.searchParams.has('room')) { u.searchParams.delete('room'); changed = true; }
      if (changed) history.replaceState(null, '', u.toString());
    } catch (_) { /* no history API */ }
    if (preset.autoJoin !== false) {
      connectCustom('join', initialCode, { fromInvite: true });
    }
  }
}

export async function start({ scene, params, Renderer, Room } = {}) {
  const p = params || new URLSearchParams(location.search);
  const champ = p.get('champ');
  const name = p.get('name') || getName() || 'Intern';
  const inviteCode = extractInviteCode(p);
  const toMenu = () => start({ scene: 'menu', params: new URLSearchParams({ renderer: '3d' }), Renderer, Room });
  const deps = { Renderer, Room, toMenu };

  if (scene === 'hunt') { // SP campaign in 3D (src/three/hunt/launch.js)
    closeRoot();
    try {
      const { launchHunt } = await import('../hunt/launch.js');
      return await launchHunt({ levelIndex: Number(p.get('level')) || 0, onExit: toMenu });
    } catch (e) { console.error('[three] hunt launch failed', e); message('Campaign in 3D failed: ' + String(e && e.message || e).slice(0, 120)); return null; }
  }
  if (scene === 'arena') { // Personal arena in 3D (src/three/arena/launch.js); online path is unverified
    closeRoot();
    try {
      const { launchArena } = await import('../arena/launch.js');
      return await launchArena({ onExit: toMenu, params: p });
    } catch (e) { console.error('[three] arena launch failed', e); message('Arena in 3D failed: ' + String(e && e.message || e).slice(0, 120)); return null; }
  }
  if (scene === 'custom' || (inviteCode && (!scene || scene === 'menu'))) {
    showCustom(deps, { joinCode: inviteCode, autoJoin: Boolean(inviteCode), name, champ });
    return null;
  }
  if (scene === 'lobby' || scene === 'select') {
    const blParam = p.get('botLevel');
    showSelect(deps, { champ, name, botLevel: blParam ? normalizeBotLevel(blParam, DEFAULT_BOT_LEVEL) : undefined });
    return null;
  }
  if (!scene || scene === 'menu') { // 3D main menu (src/three/menu/menu.js)
    const navigate = async (target, o = {}) => {
      if (target === 'campaign') return start({ scene: 'hunt', params: new URLSearchParams({ level: String(o.levelIndex || 0) }), Renderer, Room });
      if (target === 'practice') {
        const back = () => showSelect(deps, { champ: isChampionId(o.champ) ? o.champ : 'pixel', name: o.name || name });
        return launchOffline({ champ: isChampionId(o.champ) ? o.champ : 'pixel', name: o.name || name, sandbox: true }, deps, toMenu, { onPlayAgain: back });
      }
      if (target === 'team') {
        if (o.rejoin) return rejoinMatch(deps, { champ, name });
        return showSelect(deps, { champ, name });
      }
      if (target === 'custom') {
        const code = o.joinCode || inviteCode || '';
        return showCustom(deps, { joinCode: code, autoJoin: Boolean(o.autoJoin ?? code), name: o.name || name, champ });
      }
      if (target === 'lobby') return showSelect(deps, { champ, name });
      if (target === 'story') return start({ scene: 'story', params: p, Renderer, Room });
      if (target === 'personal') return start({ scene: 'arena', params: p, Renderer, Room });
      return showSelect(deps, { champ, name });
    };
    try {
      closeRoot();
      const { startMenu } = await import('../menu/menu.js');
      activeMenu = await startMenu({ params: p, navigate });
      return activeMenu;
    } catch (e) { console.error('[three] menu failed, using select screen', e); showSelect(deps, { champ, name }); return null; }
  }
  if (scene === 'story') { // Story Mode 2.0 in 3D (src/three/story/launch.js)
    closeRoot();
    let storySave = {}; try { storySave = SaveManager.getStory2?.() || {}; } catch (_) { /* ignore */ }
    const saved = storySave.champ || '';
    const sc = isChampionId(champ) ? champ : (isChampionId(saved) ? saved : 'dev');
    const back = () => showSelect(deps, { champ: sc, name });
    try {
      const [{ launchStory }, { nextStoryFloor }] = await Promise.all([
        import('../story/launch.js'),
        import('../../story2/catalog.js'),
      ]);
      const reqFloor = p.get('floor') || (nextStoryFloor(storySave.floors || {})?.id || 'f1');
      return await launchStory({ champ: sc, name, floor: reqFloor, spells: parseSpells(p) }, deps, back, { onChampion: back });
    } catch (e) { console.error('[three] story launch failed', e); message('Story in 3D failed: ' + String(e && e.message || e).slice(0, 120)); return null; }
  }
  if (scene === 'team' && isChampionId(champ)) {
    const spells = parseSpells(p);
    const blParam = p.get('botLevel');
    const botLevel = blParam ? normalizeBotLevel(blParam, DEFAULT_BOT_LEVEL) : loadBotLevel();
    const back = () => showSelect(deps, { champ, name, spells, botLevel });
    const matchOpts = { onPlayAgain: back };
    const lq = p.get('lobby');
    if (p.get('offline') === '1') {
      return launchOffline({ champ, name, spells, botLevel, draft: false, sandbox: p.get('sandbox') === '1', lobbyMs: lq != null && Number.isFinite(Number(lq)) ? Number(lq) : 0 }, deps, back, matchOpts);
    }
    try { return await launchOnline({ champ, name, spells }, deps, back, null, matchOpts); } catch (e) {
      console.warn('[three] online join failed, offline fallback', e);
      return launchOffline({ champ, name, spells, botLevel, draft: false }, deps, back, matchOpts);
    }
  }
  showSelect(deps, { champ, name });
  return null;
}
export default start;
