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
import { CHAMPIONS, CHAMPION_IDS } from '../../../shared/moba/champions.js';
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
  const prev = document.getElementById('bs3d-story-pick');
  if (prev) prev.remove();
  let selectedFloor = FLOORS[currentFloorId] ? currentFloorId : 'f1';
  let saveFloors = {};
  let campaignDone = false;
  try {
    const s2 = SaveManager.getStory2?.();
    saveFloors = s2?.floors || {};
    campaignDone = !!(s2?.campaignComplete || saveFloors.f5?.clears > 0);
  } catch (_) { saveFloors = {}; }

  const wrap = document.createElement('div');
  wrap.id = 'bs3d-story-pick';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(4,7,14,.86);backdrop-filter:blur(5px);padding:16px;font:14px Consolas,"Courier New",monospace;color:#eef3ff';
  const box = document.createElement('div');
  box.style.cssText = 'width:min(880px,96vw);max-height:90vh;overflow-y:auto;overflow-x:hidden;scrollbar-width:none;overscroll-behavior:contain;background:rgba(8,15,25,.97);border:2px solid #ffd23f;border-radius:8px;padding:18px 16px;text-align:center;box-sizing:border-box;box-shadow:0 18px 48px rgba(0,0,0,.72)';
  const h = document.createElement('h2');
  h.innerHTML = `${hudIconHtml('clipboard', 20, '#ffd23f')}<span>STORY MODE &middot; FLOOR &amp; CHAMPION</span>`;
  h.style.cssText = 'margin:0 0 6px;display:inline-flex;align-items:center;justify-content:center;gap:8px;font:900 20px "Segoe UI",Arial,sans-serif;letter-spacing:.08em;color:#ffd23f';
  const sub = document.createElement('div');
  sub.textContent = campaignDone
    ? `CAMPAIGN COMPLETE (5/5 FLOORS) - Replay any floor with any of the ${CHAMPION_IDS.length} office heroes`
    : `Select any of the ${STORY_FLOORS.length} office floors and ${CHAMPION_IDS.length} heroes to run in 3D`;
  sub.style.cssText = `font-size:12px;color:${campaignDone ? '#00f5d4' : '#9fb0d0'};margin-bottom:12px;letter-spacing:.03em`;

  // Floor selector cards (All 5 floors: Basement -> 1F -> 2F -> 3F -> Rooftop Finale)
  const floorRow = document.createElement('div');
  floorRow.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));gap:8px;margin-bottom:14px';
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
    fb.style.cssText = `display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:8px 10px;border-radius:5px;border:1.5px solid #334866;color:${ready ? '#eef3ff' : '#64748b'};text-align:left;cursor:${ready ? 'pointer' : 'not-allowed'};opacity:${ready ? '1' : '0.58'};font:inherit;transition:border-color .12s,background .12s`;
    const topL = document.createElement('div');
    topL.style.cssText = 'display:flex;align-items:center;justify-content:space-between;width:100%;font-size:11px;font-weight:800;letter-spacing:.06em';
    topL.innerHTML = `<span style="color:${ready ? (isFin ? '#00f5d4' : '#ffd23f') : '#64748b'}">FLOOR ${fl.n} &middot; ${fl.name}</span><span style="color:#94a3b8">${fl.clock}</span>`;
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

  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px;margin-bottom:14px';
  const close = () => { window.removeEventListener('keydown', onEsc); wrap.remove(); };
  const onEsc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  window.addEventListener('keydown', onEsc);

  for (const id of CHAMPION_IDS) {
    const c = CHAMPIONS[id];
    const col = c.color ? '#' + Number(c.color).toString(16).padStart(6, '0') : '#39c2ff';
    const cur = id === currentChamp;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.style.cssText = `display:flex;flex-direction:column;align-items:center;gap:5px;padding:10px 6px;border-radius:6px;cursor:pointer;background:${cur ? '#162742' : '#0c1526'};border:1.5px solid ${cur ? '#ffd23f' : col};color:#eef3ff;font:inherit;transition:background .12s`;
    const em = document.createElement('span');
    em.innerHTML = champCrestSvg(id, 42);
    em.style.cssText = 'display:flex;align-items:center;justify-content:center;line-height:0';
    const nm = document.createElement('span');
    nm.textContent = c.name || id;
    nm.style.cssText = 'font:800 13px "Segoe UI",Arial,sans-serif;color:#ffffff;letter-spacing:.03em';
    const rl = document.createElement('span');
    rl.textContent = c.role || '';
    rl.style.cssText = 'font-size:11px;color:#9fb0d0';
    btn.append(em, nm, rl);
    btn.onclick = () => { close(); onPick(id, selectedFloor); };
    grid.appendChild(btn);
  }

  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'CANCEL (ESC)';
  cancel.style.cssText = 'padding:9px 22px;border-radius:4px;border:1.5px solid #556280;background:#101a2e;color:#cfd8f0;font:800 13px "Segoe UI",Arial,sans-serif;letter-spacing:.06em;cursor:pointer';
  cancel.onclick = close;
  box.append(h, sub, floorRow, grid, cancel);
  wrap.appendChild(box);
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
