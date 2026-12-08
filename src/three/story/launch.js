// story/launch.js - Story Mode 2.0 3D launcher (Floors 1-5, replaces story2/launch.js under ?renderer=3d).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
//   launchStory({ champ, name, floor, spells, carryOver }, { Renderer }, onStop?, ctl?) -> { renderer, source, canvas, stop() }
// Builds a StorySim (renderer-free, extends OfflineSim) on the floor's makeWorld() world, wraps it in OfflineSource,
// runs the frame loop, and mounts the 3D Story layer: floor dressing + hazard strips, sculpted bestiary & bosses,
// pooled combat/boss VFX (with shared VfxPool hook), magnetized pickups, and zero-emoji Cyber-IDE UI.
import { IS_MOBILE } from '../core/Quality.js';
import { OfflineSource } from '../core/SimSource.js';
import { StorySim } from '../../story2/StorySim.js';
import { STORY_FLOORS, nextStoryFloor, nextStoryFloorAfter, fmtRunTime } from '../../story2/catalog.js';
import { makeWorld } from '../../entities/moba/world.js';
import { SaveManager } from '../../core/SaveManager.js';
import { t } from '../../core/I18n.js';
import { CHAMPIONS, CHAMPION_IDS, ROLE_ORDER } from '../../../shared/moba/champions.js';
import { hudIconHtml } from '../hud/shop.js';
import { champCrestSvg } from '../hud/select-icons.js';
import F1 from '../../story2/floors/f1.js';
import F2 from '../../story2/floors/f2.js';
import F3 from '../../story2/floors/f3.js';
import F4 from '../../story2/floors/f4.js';
import F5 from '../../story2/floors/f5.js';
import { createFloor } from './floor.js';
import { createBugs, createStoryVfx } from './bugs.js';
import { createPickups } from './pickups.js';
import { createStoryUi } from './ui.js';

export const FLOORS = { f1: F1, f2: F2, f3: F3, f4: F4, f5: F5 }; // mirrors StoryWorldScene.FLOORS
const getHat = () => { try { return SaveManager.getHat?.() || ''; } catch (_) { return ''; } };
const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tr = (key, fallback, vars = null) => {
  let s = t(key, vars);
  if (!s || s === key) {
    s = fallback;
    if (vars && typeof vars === 'object') {
      for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    }
  }
  return s;
};

const STORY_LANE_FILTERS = ['all', ...ROLE_ORDER];
const STORY_LANE_SHORT = { all: 'ALL', top: 'TOP', jungle: 'JGL', mid: 'MID', bot: 'BOT', support: 'SUP' };
const STORY_LANE_COLOR = { all: '#ffd23f', top: '#f59e0b', jungle: '#22c55e', mid: '#a855f7', bot: '#38bdf8', support: '#f472b6' };
const STORY_ROSTER_ORDER = [...CHAMPION_IDS].sort((a, b) => {
  const la = ROLE_ORDER.indexOf(CHAMPIONS[a]?.lane);
  const lb = ROLE_ORDER.indexOf(CHAMPIONS[b]?.lane);
  return (la - lb) || (CHAMPION_IDS.indexOf(a) - CHAMPION_IDS.indexOf(b));
});

let activePickerClose = null;
let pendingTransition = null;
function clearPendingTransition() {
  if (pendingTransition !== null) {
    clearTimeout(pendingTransition);
    pendingTransition = null;
  }
}
function scheduleTransition(fn) {
  clearPendingTransition();
  if (!fn) return;
  pendingTransition = setTimeout(() => {
    pendingTransition = null;
    fn();
  }, 0);
}

function resolveFloorId(reqFloor) {
  if (reqFloor && FLOORS[reqFloor]) return reqFloor;
  try {
    const save = SaveManager.getStory2?.();
    const def = nextStoryFloor(save?.floors || {});
    if (def && FLOORS[def.id]) return def.id;
  } catch (_) { /* fallback to f1 */ }
  return 'f1';
}

function extractCarryOver(source) {
  try {
    const me = source && source.sim && source.sim.state && source.sim.state.champions
      ? source.sim.state.champions.get(source.localId)
      : null;
    if (!me) return null;
    const items = Array.isArray(me.items) ? me.items.filter(Boolean) : Array.from(me.items || []).filter(Boolean);
    return {
      level: Math.max(1, Number(me.level) || 1),
      gold: Math.max(0, Math.round(Number(me.gold) || 0)),
      items,
    };
  } catch (_) {
    return null;
  }
}

function makeCanvas() {
  const c = document.createElement('canvas'); c.id = 'bs3d-canvas';
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;background:#14161c;touch-action:none;outline:none';
  c.tabIndex = 0; c.oncontextmenu = (e) => e.preventDefault();
  document.body.appendChild(c); return c;
}

/** StorySim on a floor, offline. Same world construction as StoryWorldScene._makeWorld. */
export function createStorySource({ floor = 'f1', champ = 'dev', name = 'Intern', spells = null, carryOver = null } = {}) {
  const f = FLOORS[floor] || F1;
  const world = makeWorld({
    id: f.id, w: f.w, h: f.h, bushes: f.bushes, doors: f.doors || [],
    fountain: { blue: f.breakRoom },
    walls: f.walls.map((w, i) => ({ ...w, id: w.id || `${f.id}_w${i}` })),
  });
  let src = null;
  const sim = new StorySim({ floor: f, world, champ, name, spells, hat: getHat(), carryOver, emit: (type, m) => { if (src) src._dispatch(type, m ?? {}); } });
  src = new OfflineSource(sim);
  sim.receive('hello');
  return { source: src, floorDef: f };
}

function openStoryChampPicker(currentChamp, currentFloorId, onPick) {
  if (activePickerClose) { try { activePickerClose(); } catch (_) { /* ignore */ } activePickerClose = null; }
  const prev = document.getElementById('bs3d-story-pick');
  if (prev) prev.remove();
  let selectedFloor = FLOORS[currentFloorId] ? currentFloorId : 'f1';
  let activeLane = 'all';
  let query = '';
  let saveFloors = {};
  let campaignDone = false;
  try {
    const s2 = SaveManager.getStory2?.();
    saveFloors = s2?.floors || {};
    campaignDone = !!(s2?.campaignComplete || saveFloors.f5?.clears > 0);
  } catch (_) { saveFloors = {}; }

  const wrap = document.createElement('div');
  wrap.id = 'bs3d-story-pick';
  wrap.className = 'stp-wrap';

  const style = document.createElement('style');
  style.textContent = [
    '.stp-wrap{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(4,7,14,.86);backdrop-filter:blur(5px);padding:12px;box-sizing:border-box;overflow:hidden;font:14px Consolas,"Courier New",monospace;color:#eef3ff}',
    '.stp-box{width:min(900px,100%);max-width:100%;max-height:92vh;overflow-y:auto;overflow-x:hidden;scrollbar-width:none;overscroll-behavior:contain;background:rgba(8,15,25,.97);border:2px solid #ffd23f;border-radius:8px;padding:16px 14px;text-align:center;box-sizing:border-box;box-shadow:0 18px 48px rgba(0,0,0,.72)}',
    '.stp-title{margin:0 0 6px;display:inline-flex;align-items:center;justify-content:center;gap:8px;font:900 19px "Segoe UI",Arial,sans-serif;letter-spacing:.07em;color:#ffd23f;max-width:100%;flex-wrap:wrap}',
    '.stp-sub{font-size:12px;margin-bottom:12px;letter-spacing:.03em;line-height:1.35}',
    '.stp-floors{display:grid;grid-template-columns:repeat(auto-fit,minmax(142px,1fr));gap:8px;margin-bottom:12px}',
    '.stp-floor{display:flex;flex-direction:column;align-items:flex-start;gap:3px;min-height:44px;padding:8px 10px;border-radius:5px;border:1.5px solid #334866;text-align:left;font:inherit;box-sizing:border-box;transition:border-color .12s,background .12s}',
    '.stp-bar{display:flex;flex-direction:column;gap:8px;margin-bottom:12px;padding:10px;background:rgba(12,21,38,.9);border:1px solid #263954;border-radius:6px;box-sizing:border-box}',
    '.stp-bar-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;width:100%;box-sizing:border-box}',
    '.stp-search-wrap{position:relative;flex:1 1 210px;min-width:0;display:flex;align-items:center}',
    '.stp-search{width:100%;min-width:0;height:36px;padding:0 38px 0 11px;border-radius:5px;border:1.5px solid #334866;background:#070e1b;color:#eef3ff;font:13px Consolas,"Courier New",monospace;box-sizing:border-box;outline:none;transition:border-color .12s,box-shadow .12s}',
    '.stp-search:focus{border-color:#00d9ff;box-shadow:0 0 0 2px rgba(0,217,255,.22)}',
    '.stp-search::placeholder{color:#6f83a3}',
    '.stp-clear{position:absolute;right:2px;top:50%;transform:translateY(-50%);min-width:36px;min-height:36px;border:0;background:transparent;color:#9fb0d0;font:800 13px "Segoe UI",Arial,sans-serif;cursor:pointer;display:none;align-items:center;justify-content:center;border-radius:4px}',
    '.stp-clear:hover{color:#ffffff;background:rgba(255,255,255,.08)}',
    '.stp-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-left:auto}',
    '.stp-count{font-size:11.5px;color:#9fb0d0;letter-spacing:.04em;white-space:nowrap}',
    '.stp-random{min-height:36px;padding:0 12px;border-radius:5px;border:1.5px solid #ffd23f;background:rgba(255,210,63,.12);color:#ffd23f;font:800 12px "Segoe UI",Arial,sans-serif;letter-spacing:.06em;cursor:pointer;white-space:nowrap;transition:background .12s,opacity .12s}',
    '.stp-random:hover:not(:disabled){background:rgba(255,210,63,.24)}',
    '.stp-random:disabled{opacity:.42;cursor:not-allowed}',
    '.stp-lanes{display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-start}',
    '.stp-lane{min-height:36px;min-width:48px;padding:0 10px;border-radius:5px;border:1.5px solid #2b3e5c;background:#0a1324;color:#a8bad8;font:800 11.5px "Segoe UI",Arial,sans-serif;letter-spacing:.06em;cursor:pointer;transition:border-color .12s,background .12s,color .12s}',
    '.stp-lane:hover{border-color:#6480ab;color:#eef3ff}',
    '.stp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(124px,1fr));gap:8px;margin-bottom:14px}',
    '.stp-card{position:relative;display:flex;flex-direction:column;align-items:center;gap:5px;min-height:92px;padding:10px 6px 8px;border-radius:6px;cursor:pointer;color:#eef3ff;font:inherit;box-sizing:border-box;transition:background .12s,transform .1s}',
    '.stp-card:hover{background:#182b47 !important;transform:translateY(-1px)}',
    '.stp-tag{position:absolute;top:5px;right:6px;font:800 9.5px Consolas,"Courier New",monospace;letter-spacing:.05em;opacity:.88}',
    '.stp-empty{display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px 12px;margin-bottom:14px;border:1px dashed #334866;border-radius:6px;background:rgba(7,14,27,.72);color:#9fb0d0;font-size:13px}',
    '.stp-reset{min-height:36px;padding:0 16px;border-radius:5px;border:1.5px solid #00d9ff;background:rgba(0,217,255,.14);color:#00e5ff;font:800 12px "Segoe UI",Arial,sans-serif;letter-spacing:.06em;cursor:pointer}',
    '.stp-cancel{min-height:38px;padding:9px 22px;border-radius:4px;border:1.5px solid #556280;background:#101a2e;color:#cfd8f0;font:800 13px "Segoe UI",Arial,sans-serif;letter-spacing:.06em;cursor:pointer}',
    '@media (max-width:520px){.stp-wrap{padding:6px}.stp-box{padding:11px 9px;max-height:94vh}.stp-title{font-size:15px}.stp-floors{grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px}.stp-bar{padding:8px}.stp-meta{width:100%;justify-content:space-between;margin-left:0}.stp-lanes{gap:5px}.stp-lane{flex:1 1 calc(33.3% - 6px);min-width:0;padding:0 6px}.stp-grid{grid-template-columns:repeat(auto-fill,minmax(102px,1fr));gap:6px}}',
    '@media (max-height:460px){.stp-wrap{padding:6px}.stp-box{padding:10px 10px;max-height:95vh}.stp-title{font-size:15px;margin-bottom:4px}.stp-sub{margin-bottom:8px;font-size:11px}.stp-floors{margin-bottom:8px;gap:6px}.stp-bar{padding:7px 8px;margin-bottom:8px;gap:6px}.stp-grid{grid-template-columns:repeat(auto-fill,minmax(108px,1fr));gap:6px;margin-bottom:10px}}',
  ].join('');

  const box = document.createElement('div');
  box.className = 'stp-box';

  const h = document.createElement('h2');
  h.className = 'stp-title';
  const titleTxt = tr('story.pick.title', 'STORY MODE - FLOOR & CHAMPION');
  h.innerHTML = `${hudIconHtml('clipboard', 20, '#ffd23f')}<span>${escHtml(titleTxt)}</span>`;

  const sub = document.createElement('div');
  sub.className = 'stp-sub';
  const subVars = { floors: STORY_FLOORS.length, champs: CHAMPION_IDS.length, count: CHAMPION_IDS.length, n: CHAMPION_IDS.length, total: CHAMPION_IDS.length };
  sub.textContent = campaignDone
    ? tr('story.pick.subDone', 'CAMPAIGN COMPLETE (5/5 FLOORS) - Replay any floor with any of the {champs} office heroes', subVars)
    : tr('story.pick.sub', 'Select any of the {floors} office floors and {champs} heroes to run in 3D', subVars);
  sub.style.color = campaignDone ? '#00f5d4' : '#9fb0d0';

  // Floor selector cards (All 5 floors: Basement -> 1F -> 2F -> 3F -> Rooftop Finale)
  const floorRow = document.createElement('div');
  floorRow.className = 'stp-floors';
  const floorBtns = [];
  const paintFloorBtns = () => {
    for (const item of floorBtns) {
      const active = item.id === selectedFloor;
      const fin = item.finale;
      item.btn.style.borderColor = active ? (fin ? '#00f5d4' : '#00d9ff') : (item.ready ? (fin ? '#2d7a78' : '#334866') : '#1f293b');
      item.btn.style.background = active
        ? (fin ? 'rgba(0, 245, 212, 0.16)' : 'rgba(0, 217, 255, 0.14)')
        : (item.ready ? (fin ? '#091b22' : '#0c1526') : '#080e1a');
      item.btn.style.boxShadow = active ? `0 0 0 1px ${fin ? 'rgba(0,245,212,.55)' : 'rgba(0,217,255,.45)'}` : 'none';
    }
  };
  for (const fl of STORY_FLOORS) {
    const ready = !!(fl.ready && FLOORS[fl.id]);
    const isFin = !!(fl.finale || fl.id === 'f5');
    const rec = saveFloors[fl.id];
    const fb = document.createElement('button');
    fb.type = 'button';
    fb.disabled = !ready;
    fb.className = 'stp-floor';
    fb.style.color = ready ? '#eef3ff' : '#64748b';
    fb.style.cursor = ready ? 'pointer' : 'not-allowed';
    fb.style.opacity = ready ? '1' : '0.58';
    const topL = document.createElement('div');
    topL.style.cssText = 'display:flex;align-items:center;justify-content:space-between;width:100%;font-size:11px;font-weight:800;letter-spacing:.06em';
    topL.innerHTML = `<span style="color:${ready ? (isFin ? '#00f5d4' : '#ffd23f') : '#64748b'}">FLOOR ${fl.n} &middot; ${escHtml(fl.name)}</span><span style="color:#94a3b8">${escHtml(fl.clock)}</span>`;
    const midL = document.createElement('div');
    midL.textContent = isFin ? `${fl.sub || ''} [FINALE]` : (fl.sub || '');
    midL.style.cssText = 'font:700 12px "Segoe UI",Arial,sans-serif;color:#ffffff';
    const footL = document.createElement('div');
    footL.style.cssText = 'font-size:10.5px;color:#7ed957';
    if (!ready) { footL.textContent = 'Coming soon'; footL.style.color = '#64748b'; }
    else if (rec?.clears > 0) footL.textContent = `Cleared ${rec.clears}x | Best ${fmtRunTime(rec.bestMs)}`;
    else { footL.textContent = isFin ? 'Final Cutover Ready' : 'Ready to deploy'; footL.style.color = isFin ? '#00f5d4' : '#39c2ff'; }
    fb.append(topL, midL, footL);
    if (ready) {
      fb.onclick = () => { selectedFloor = fl.id; paintFloorBtns(); };
    }
    floorBtns.push({ id: fl.id, ready, finale: isFin, btn: fb });
    floorRow.appendChild(fb);
  }
  paintFloorBtns();

  // Search + lane filter chips + [RANDOM] toolbar
  const bar = document.createElement('div');
  bar.className = 'stp-bar';
  const barTop = document.createElement('div');
  barTop.className = 'stp-bar-top';

  const searchWrap = document.createElement('div');
  searchWrap.className = 'stp-search-wrap';
  const searchInput = document.createElement('input');
  searchInput.type = 'text';
  searchInput.className = 'stp-search';
  searchInput.setAttribute('data-story-search', '1');
  const searchPh = tr('story.pick.search', 'Search hero, role or lane... (/)');
  searchInput.placeholder = searchPh;
  searchInput.setAttribute('aria-label', searchPh);
  searchInput.autocomplete = 'off';
  searchInput.spellcheck = false;

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'stp-clear';
  clearBtn.textContent = 'X';
  clearBtn.setAttribute('aria-label', 'Clear search');
  searchWrap.append(searchInput, clearBtn);

  const meta = document.createElement('div');
  meta.className = 'stp-meta';
  const countEl = document.createElement('span');
  countEl.className = 'stp-count';
  countEl.setAttribute('data-story-count', '1');

  const randomBtn = document.createElement('button');
  randomBtn.type = 'button';
  randomBtn.className = 'stp-random';
  randomBtn.setAttribute('data-story-random', '1');
  randomBtn.textContent = `[${tr('story.pick.random', 'RANDOM')}]`;
  meta.append(countEl, randomBtn);
  barTop.append(searchWrap, meta);

  const laneRow = document.createElement('div');
  laneRow.className = 'stp-lanes';
  const laneBtns = [];
  for (const lane of STORY_LANE_FILTERS) {
    const lb = document.createElement('button');
    lb.type = 'button';
    lb.className = 'stp-lane';
    lb.dataset.lane = lane;
    lb.textContent = lane === 'all' ? tr('story.pick.all', 'ALL') : (STORY_LANE_SHORT[lane] || lane.toUpperCase());
    lb.onclick = () => { activeLane = lane; applyFilter(); };
    laneBtns.push({ lane, btn: lb });
    laneRow.appendChild(lb);
  }
  bar.append(barTop, laneRow);

  const grid = document.createElement('div');
  grid.className = 'stp-grid';

  const emptyBox = document.createElement('div');
  emptyBox.className = 'stp-empty';
  const emptyMsg = document.createElement('div');
  emptyMsg.textContent = tr('story.pick.empty', 'No champions match your filter.');
  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'stp-reset';
  resetBtn.setAttribute('data-story-reset', '1');
  resetBtn.textContent = `[${tr('story.pick.reset', 'RESET')}]`;
  emptyBox.append(emptyMsg, resetBtn);

  let closed = false;
  let visibleIds = [];
  const close = () => {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKey, true);
    if (activePickerClose === close) activePickerClose = null;
    wrap.remove();
  };
  activePickerClose = close;

  const cards = [];
  for (const id of STORY_ROSTER_ORDER) {
    const c = CHAMPIONS[id];
    if (!c) continue;
    const lane = c.lane || 'mid';
    const laneTag = STORY_LANE_SHORT[lane] || lane.toUpperCase();
    const laneCol = STORY_LANE_COLOR[lane] || '#9fb0d0';
    const col = c.color ? '#' + Number(c.color).toString(16).padStart(6, '0') : '#39c2ff';
    const cur = id === currentChamp;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stp-card';
    btn.dataset.champ = id;
    btn.dataset.lane = lane;
    btn.style.background = cur ? '#162742' : '#0c1526';
    btn.style.border = `1.5px solid ${cur ? '#ffd23f' : col}`;
    const tag = document.createElement('span');
    tag.className = 'stp-tag';
    tag.textContent = laneTag;
    tag.style.color = laneCol;
    const em = document.createElement('span');
    em.innerHTML = champCrestSvg(id, 42);
    em.style.cssText = 'display:flex;align-items:center;justify-content:center;line-height:0';
    const nm = document.createElement('span');
    nm.textContent = c.name || id;
    nm.style.cssText = 'font:800 13px "Segoe UI",Arial,sans-serif;color:#ffffff;letter-spacing:.03em';
    const rl = document.createElement('span');
    rl.textContent = c.role || '';
    rl.style.cssText = 'font-size:11px;color:#9fb0d0';
    btn.append(tag, em, nm, rl);
    btn.onclick = () => { close(); onPick(id, selectedFloor); };
    grid.appendChild(btn);
    cards.push({
      id,
      lane,
      hay: `${id} ${c.name || ''} ${c.role || ''} ${lane} ${laneTag} ${c.title || ''}`.toLowerCase(),
      el: btn,
    });
  }

  const paintLaneBtns = () => {
    for (const item of laneBtns) {
      const on = item.lane === activeLane;
      const col = STORY_LANE_COLOR[item.lane] || '#ffd23f';
      item.btn.style.borderColor = on ? col : '#2b3e5c';
      item.btn.style.background = on ? 'rgba(255,255,255,.1)' : '#0a1324';
      item.btn.style.color = on ? col : '#a8bad8';
      item.btn.style.boxShadow = on ? `0 0 0 1px ${col}` : 'none';
      item.btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  };

  const applyFilter = () => {
    const q = query.trim().toLowerCase();
    visibleIds = [];
    for (const card of cards) {
      const laneOk = activeLane === 'all' || card.lane === activeLane;
      const qOk = !q || card.hay.includes(q);
      const show = laneOk && qOk;
      card.el.style.display = show ? 'flex' : 'none';
      if (show) visibleIds.push(card.id);
    }
    paintLaneBtns();
    clearBtn.style.display = query.length > 0 ? 'flex' : 'none';
    countEl.textContent = tr('story.pick.showing', 'Showing {n}/{total}', { n: visibleIds.length, total: cards.length });
    randomBtn.disabled = visibleIds.length === 0;
    const isEmpty = visibleIds.length === 0;
    grid.style.display = isEmpty ? 'none' : 'grid';
    emptyBox.style.display = isEmpty ? 'flex' : 'none';
  };

  const resetFilters = () => {
    query = '';
    activeLane = 'all';
    searchInput.value = '';
    applyFilter();
  };

  searchInput.addEventListener('input', () => {
    query = searchInput.value;
    applyFilter();
  });
  clearBtn.onclick = () => {
    query = '';
    searchInput.value = '';
    applyFilter();
    searchInput.focus();
  };
  resetBtn.onclick = () => {
    resetFilters();
    searchInput.focus();
  };
  randomBtn.onclick = () => {
    if (!visibleIds.length) return;
    const pool = visibleIds.length > 1 ? visibleIds.filter((id) => id !== currentChamp) : visibleIds;
    const pick = pool[Math.floor(Math.random() * pool.length)] || visibleIds[0];
    close();
    onPick(pick, selectedFloor);
  };

  const onKey = (e) => {
    if (closed) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (query.trim().length > 0 || activeLane !== 'all') {
        resetFilters();
      } else {
        close();
      }
      return;
    }
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && document.activeElement !== searchInput) {
      e.preventDefault();
      e.stopPropagation();
      searchInput.focus();
      searchInput.select();
      return;
    }
    if (document.activeElement === searchInput) {
      e.stopPropagation();
    }
  };
  window.addEventListener('keydown', onKey, true);
  applyFilter();

  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'stp-cancel';
  cancel.textContent = tr('story.pick.cancel', 'CANCEL (ESC)');
  cancel.onclick = close;
  box.append(h, sub, floorRow, bar, grid, emptyBox, cancel);
  wrap.append(style, box);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  document.body.appendChild(wrap);
  return close;
}

export async function launchStory(opts = {}, deps = {}, onStop = null, ctl = {}) {
  clearPendingTransition();
  const { Renderer } = deps;
  const floorId = resolveFloorId(opts.floor);
  const runOpts = { ...opts, floor: floorId };
  const { source, floorDef } = createStorySource(runOpts);
  const canvas = makeCanvas();
  const qs = new URLSearchParams(location.search);
  const quality = qs.get('q') || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'low' : 'med');
  const renderer = Renderer.createRenderer({ canvas, source, mode: 'story', opts: { quality } });
  let handle = null, closePicker = null, disposeRun = null;
  const stopTo = (fn) => () => {
    if (disposeRun) disposeRun();
    else if (handle) handle.stop();
    scheduleTransition(fn);
  };

  const nextId = typeof nextStoryFloorAfter === 'function' ? nextStoryFloorAfter(floorDef.id) : null;
  const curCatalogIdx = STORY_FLOORS.findIndex((fl) => fl.id === floorDef.id);
  const nextFloorMeta = nextId
    ? STORY_FLOORS.find((fl) => fl.id === nextId) || null
    : (curCatalogIdx >= 0 ? (STORY_FLOORS[curCatalogIdx + 1] || null) : null);

  const floorV = createFloor({ scene: renderer.scene, floor: floorDef });
  const bugs = createBugs({ scene: renderer.scene, source });
  const pickups = createPickups({ scene: renderer.scene, source });
  const ui = createStoryUi({
    source, floor: floorDef, project: (x, y) => renderer.project(x, y),
    nextFloor: nextFloorMeta,
    onNextFloor: nextId && FLOORS[nextId]
      ? () => {
        const carryOver = extractCarryOver(source);
        if (disposeRun) disposeRun();
        else if (handle) handle.stop();
        scheduleTransition(() => {
          launchStory({ ...runOpts, floor: nextId, carryOver }, deps, onStop, ctl);
        });
      }
      : null,
    onAgain: stopTo(() => launchStory({ ...runOpts, carryOver: null }, deps, onStop, ctl)),
    onChampion: () => {
      closePicker = openStoryChampPicker(runOpts.champ || 'dev', floorDef.id, (id, nextFl) => {
        closePicker = null;
        try { SaveManager.setStory2Pick?.(id, runOpts.spells || null); } catch (_) { /* ignore */ }
        stopTo(() => launchStory({ ...runOpts, champ: id, floor: nextFl || floorDef.id, carryOver: null }, deps, onStop, ctl))();
      });
    },
    onMenu: () => { clearPendingTransition(); try { location.href = location.pathname + '?scene=menu&renderer=3d'; } catch (_) { /* ignore */ } },
  });

  const offDoor = source.on('story', (m) => {
    if (!m) return;
    if (m.k === 'door') {
      floorV.setDoor(m.id, m.state);
    } else if (m.k === 'roomLock' && m.room) {
      floorV.setRoomLocked(m.room, !!m.locked);
    }
  });

  await renderer.ready; // modules exist from here: hide story units from units/index.js, wire story VFX + picking
  const sharedVfxPool = (renderer.modules.fx && (renderer.modules.fx.vfxPool || renderer.modules.fx.fxDebug?.vfxPool)) || null;
  const storyVfx = createStoryVfx({
    scene: renderer.scene,
    source,
    vfxPool: sharedVfxPool,
    camera: renderer.camera,
  });
  bugs.setVfx(storyVfx);

  const units = renderer.modules.units, hud = renderer.modules.hud;
  if (units && units.sync) {
    const origSync = units.sync, origPick = units.pick, origPickAny = units.pickAny, fm = new Map();
    let cur = null;
    const view = new Proxy({}, { get: (_, k) => (k === 'units' ? fm : cur && cur[k]) });
    units.sync = function (st, dt, t, pred) {
      if (!st) return origSync.call(units, st, dt, t, pred);
      cur = st; fm.clear();
      if (st.units && st.units.forEach) st.units.forEach((u, k) => { if (!u._story) fm.set(k, u); });
      bugs.sync(st, dt, t);
      return origSync.call(units, view, dt, t, pred);
    };
    units.pick = function (x, y) { return bugs.pick(x, y) || (origPick ? origPick.call(units, x, y) : null); };
    units.pickAny = function (x, y) {
      const bid = bugs.pick(x, y);
      if (bid) {
        const st = source.state();
        const u = st && st.units && st.units.get ? st.units.get(bid) : null;
        if (u && u.alive !== false) {
          const isBoss = (typeof u.kind === 'string' && u.kind.startsWith('boss_')) || !!(u._spec && u._spec.boss);
          return { id: bid, rel: 'enemy', kind: u.kind === 'nest' ? 'tower' : 'unit', x: u.x, y: u.y, r: u.kind === 'nest' ? 110 : (isBoss ? 105 : 75) };
        }
      }
      return origPickAny ? origPickAny.call(units, x, y) : null;
    };
  }
  try {
    hud && hud.setStatus && hud.setStatus(`STORY MODE \u00b7 ${floorDef.clock} \u00b7 ${floorDef.name}`, '#ffd23f');
  } catch (_) { /* optional */ }

  let raf = 0, last = performance.now(), dead = false, tAcc = 0;
  const minGap = IS_MOBILE ? 30 : 0;
  const simLocked = new Set();

  const loop = (now) => {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (document.hidden) { last = now; return; }
    const dt = now - last;
    if (dt < minGap) return;
    last = now; tAcc += dt;
    try {
      source.update(dt);
      const lockedSet = source.sim && source.sim.story && source.sim.story.locked;
      if (lockedSet) {
        lockedSet.forEach((rid) => {
          if (!simLocked.has(rid)) { simLocked.add(rid); floorV.setRoomLocked(rid, true); }
        });
        simLocked.forEach((rid) => {
          if (!lockedSet.has(rid)) { simLocked.delete(rid); floorV.setRoomLocked(rid, false); }
        });
      }
      renderer.frame(dt);
      const dtSec = dt / 1000;
      const tSec = tAcc / 1000;
      storyVfx.update(dtSec, tSec);
      floorV.update(tSec, dtSec);
      pickups.update(tSec, dtSec);
      ui.update(now);
    } catch (e) {
      console.error('[three/story] frame', e);
    }
  };
  raf = requestAnimationFrame(loop);

  disposeRun = () => {
    if (dead) return; dead = true; cancelAnimationFrame(raf);
    if (closePicker) { try { closePicker(); } catch (_) { /* ignore */ } closePicker = null; }
    try {
      offDoor();
      ui.dispose();
      bugs.setVfx(null);
      storyVfx.dispose();
      bugs.dispose();
      pickups.dispose();
      floorV.dispose();
    } catch (_) { /* ignore */ }
    try { renderer.dispose(); } catch (_) { /* ignore */ }
    try { source.dispose(); } catch (_) { /* ignore */ }
    canvas.remove();
    if (window.__three && window.__three.source === source) window.__three = null;
  };

  handle = {
    renderer, source, canvas, ui, bugs, pickups, floor: floorV, vfx: storyVfx,
    stop() {
      clearPendingTransition();
      disposeRun();
    },
  };
  window.__three = { renderer, source, story: handle };
  return handle;
}
export default launchStory;
