// hud/minimap.js - HiDPI Cyber-IDE tactical dev-campus blueprint minimap.
// Static architectural blueprint baked once per world; dynamic vector overlay redrawn ~8 Hz:
// Server Rack towers with live HP arc, Production Core diamond, CCTV ward vision rings,
// epic boss emblems + <60s radial spawn countdowns, champion monogram pips, ping ripples,
// and perspective camera frustum trapezoid. Zero raw emojis.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
import { TEAM_INFO, EPICS, INHIBITOR, parseObjectivesState, parseInhibitorRespawns } from '../../../shared/moba/rules.js';
import { LANES, LANE_WIDTH, RIVER, RIVER_PATH, CAMPS, EPIC_SPOTS, BASE_RADIUS } from '../../../shared/moba/map.js';
import { CHAMPIONS } from '../../../shared/moba/champions.js';
import { IS_MOBILE } from '../core/Quality.js';
import { AudioManager } from '../../core/AudioManager.js';
import { SaveManager } from '../../core/SaveManager.js';
import { t, onLangChange } from '../../core/I18n.js';
import { hudIconHtml } from './shop.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tr = (key, fallback, vars = null) => {
  const out = t(key, vars);
  if (out && out !== key) return out;
  if (!vars) return fallback;
  return String(fallback).replace(/\{(\w+)\}/g, (_, k) => (vars[k] == null ? '' : String(vars[k])));
};
function fmtCountdown(ms) {
  const sec = Math.max(1, Math.ceil((Number(ms) || 0) / 1000));
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
function drawCountdownPill(g, x, y, text, borderCol, textCol, mapSize) {
  g.save();
  g.font = '800 7.5px Consolas, monospace';
  const tw = Math.max(20, Math.ceil(g.measureText(text).width) + 6);
  const th = 10;
  const cx = Math.max(tw * 0.5 + 2, Math.min(mapSize - tw * 0.5 - 2, x));
  const cy = Math.max(th * 0.5 + 2, Math.min(mapSize - th * 0.5 - 2, y));
  const rx = cx - tw * 0.5;
  const ry = cy - th * 0.5;
  g.fillStyle = 'rgba(6, 11, 18, 0.92)';
  g.fillRect(rx, ry, tw, th);
  g.strokeStyle = borderCol;
  g.lineWidth = 1;
  g.strokeRect(rx + 0.5, ry + 0.5, tw - 1, th - 1);
  g.fillStyle = textCol;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, cx, cy + 0.4);
  g.restore();
}

const hex = (n) => '#' + ((n >>> 0) & 0xffffff).toString(16).padStart(6, '0');
const teamCol = (t) => (t === 'blue' ? '#39c2ff' : t === 'red' ? '#ff5e5e' : (TEAM_INFO[t] ? hex(TEAM_INFO[t].color) : '#e6b33c'));
const MOVE_MIN_MS = 120;

function resolveLowFx(settings) {
  if (typeof settings === 'string') return settings === 'low' || IS_MOBILE;
  if (!settings) return IS_MOBILE;
  if (typeof settings.lowFx === 'boolean') return settings.lowFx;
  return !!(settings.lite || settings.lodMode === 'low' || settings.level === 'low' || IS_MOBILE);
}

const CHAMP_MONOGRAMS = {
  pixel: 'PI', stack: 'ST', ops: 'OP', tester: 'TE', zero: 'ZE', model: 'MD',
  guard: 'BK', cleaner: 'MP', courier: 'RU', embedded: 'VO', dev: 'PT', appdev: 'SW',
  sprint: 'SP', cache: 'CH', hr: 'HI', lint: 'LI', barista: 'BW', oncall: 'PG',
  lex: 'LX', closer: 'CS', growth: 'GR', wire: 'WI', indie: 'IN', mod: 'MO',
  ledger: 'LG', roadmap: 'RM', recruiter: 'RE', arch: 'AR', cloudy: 'CD', router: 'RT',
  em: 'EM', cabler: 'CB', viral: 'VI', clip: 'CP', ticket: 'TI', aide: 'AI',
};

const PING_RIPPLE_MS = 2400;
const PING_RIPPLE_MAX = 12;
const PING_STYLE = {
  default: { color: '#38bdf8' },
  danger: { color: '#ff5e5e' },
  missing: { color: '#f5b841' },
  omw: { color: '#22d3ee' },
  assist: { color: '#4ade80' },
  vision: { color: '#c084fc' },
  push: { color: '#fb923c' },
};

function hasBuffTag(buffs, tag) {
  if (!buffs || typeof buffs !== 'string') return false;
  return buffs === tag || buffs.startsWith(tag + ',') || buffs.endsWith(',' + tag) || buffs.includes(',' + tag + ',');
}

function clampMinimapScale(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0.85, Math.min(1.5, n)) : 1.0;
}

function normalizePingKind(m) {
  const k = m && typeof m.kind === 'string' ? m.kind : '';
  if (PING_STYLE[k]) return k;
  if (m && (m.type === 'omw' || m.kind === 'omw')) return 'omw';
  if (m && (m.enemy === true || m.type === 'danger')) return 'danger';
  return 'default';
}

function drawPingGlyph(g, kind, px, py, col) {
  g.save();
  g.fillStyle = 'rgba(6, 11, 18, 0.84)';
  g.beginPath();
  g.arc(px, py, 5.4, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = col;
  g.lineWidth = 1.1;
  g.stroke();

  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  if (kind === 'danger') {
    g.lineWidth = 1.7;
    g.beginPath();
    g.moveTo(px, py - 2.9);
    g.lineTo(px, py + 0.6);
    g.stroke();
    g.beginPath();
    g.arc(px, py + 2.6, 0.95, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'missing') {
    g.lineWidth = 1.45;
    g.beginPath();
    g.arc(px, py - 1.4, 1.55, Math.PI * 0.95, Math.PI * 0.12, false);
    g.lineTo(px, py + 0.9);
    g.stroke();
    g.beginPath();
    g.arc(px, py + 2.7, 0.85, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'omw') {
    g.lineWidth = 1.45;
    g.beginPath();
    g.moveTo(px - 2.4, py - 2.3);
    g.lineTo(px, py - 0.1);
    g.lineTo(px + 2.4, py - 2.3);
    g.moveTo(px - 2.4, py + 0.4);
    g.lineTo(px, py + 2.6);
    g.lineTo(px + 2.4, py + 0.4);
    g.stroke();
  } else if (kind === 'assist') {
    g.lineWidth = 1.65;
    g.beginPath();
    g.moveTo(px - 2.6, py);
    g.lineTo(px + 2.6, py);
    g.moveTo(px, py - 2.6);
    g.lineTo(px, py + 2.6);
    g.stroke();
  } else if (kind === 'vision') {
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(px - 3.3, py);
    g.quadraticCurveTo(px, py - 2.6, px + 3.3, py);
    g.quadraticCurveTo(px, py + 2.6, px - 3.3, py);
    g.closePath();
    g.stroke();
    g.beginPath();
    g.arc(px, py, 1.15, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'push') {
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(px - 2.4, py + 2.1);
    g.lineTo(px, py - 0.3);
    g.lineTo(px + 2.4, py + 2.1);
    g.moveTo(px - 2.4, py - 0.5);
    g.lineTo(px, py - 2.9);
    g.lineTo(px + 2.4, py - 0.5);
    g.stroke();
  } else {
    g.lineWidth = 1.25;
    g.beginPath();
    g.arc(px, py, 3.1, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(px, py, 1.35, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawDiamond(g, x, y, r) {
  g.beginPath();
  g.moveTo(x, y - r);
  g.lineTo(x + r, y);
  g.lineTo(x, y + r);
  g.lineTo(x - r, y);
  g.closePath();
}

function drawOctagon(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
}

export function createMinimap({ source, project, parent, hooks = null, getVisionCanvas = null, camera = null, mode = 'team' }) {
  const isStory = mode === 'story';
  const root = document.createElement('div');
  root.className = 'bsh-mm bsh-pop';
  const bg = document.createElement('canvas');
  const dyn = document.createElement('canvas');
  root.append(bg, dyn);
  parent.appendChild(root);

  const world = source.world || {};
  const is5v5World = !world.id || world.id === '5v5';
  const objBar = document.createElement('div');
  objBar.className = 'bsh-mm-objs bsh-pop bsh-mono';
  objBar.hidden = isStory || !is5v5World;
  parent.appendChild(objBar);

  const mmTip = document.createElement('div');
  mmTip.className = 'bsh-mm-tip bsh-mono';
  mmTip.hidden = true;
  parent.appendChild(mmTip);

  const WW = world.w || 6000, WH = world.h || 6000;
  let size = 0, dpr = 1, k = 1, aim = null, lastSend = 0, drag = false, specEndTimer = 0;
  let lowFx = IS_MOBILE, lastDraw = 0, needLayout = true;
  let objSig = '', tipHtml = '', objPanning = false, objDownAt = 0, objHoldTimer = 0;
  let lastState = null, lastSrvNow = 0, lastMyTeam = 'blue', appliedMmScale = -1;
  let objEntries = [];
  const gpings = [];
  const ripples = [];
  const siegeBotTrack = new Map();
  const siegeBotSeen = new Set();
  const siegeBots = [];
  const structHpTrack = new Map();
  const isSpectator = () => !!(source && source.isSpectator);
  let cachedDynRect = null;
  let lastInhibJson = undefined, cachedInhibRespawns = {};
  const getInhibRespawns = (json) => {
    if (json !== lastInhibJson) {
      lastInhibJson = json;
      cachedInhibRespawns = parseInhibitorRespawns(json);
    }
    return cachedInhibRespawns;
  };
  const getDynRect = () => {
    if (!cachedDynRect) cachedDynRect = dyn.getBoundingClientRect();
    return cachedDynRect;
  };
  const markLayout = () => { needLayout = true; objSig = ''; cachedDynRect = null; };
  const scaleHost = (parent && parent.closest && parent.closest('#bsh-root')) || parent;
  const applyMinimapScale = (settingsObj) => {
    try {
      const cfg = settingsObj || (SaveManager && SaveManager.getSettings ? SaveManager.getSettings() : null);
      const nextScale = clampMinimapScale(cfg && cfg.minimapScale);
      if (Math.abs(nextScale - appliedMmScale) < 1e-4) return;
      appliedMmScale = nextScale;
      if (scaleHost && scaleHost.style) scaleHost.style.setProperty('--mm-scale', nextScale.toFixed(2));
      markLayout();
      lastDraw = 0;
    } catch (_) { /* ignore */ }
  };
  applyMinimapScale(null);
  const offSettings = SaveManager && typeof SaveManager.onSettingsChange === 'function'
    ? SaveManager.onSettingsChange(applyMinimapScale)
    : null;
  addEventListener('resize', markLayout);
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(markLayout) : null;
  if (ro) ro.observe(root);
  const offLang = typeof onLangChange === 'function' ? onLangChange(() => { objSig = ''; }) : null;

  function setTip(html) {
    if (!html || isStory) {
      if (!mmTip.hidden) mmTip.hidden = true;
      tipHtml = '';
      return;
    }
    if (tipHtml !== html) {
      tipHtml = html;
      mmTip.innerHTML = html;
    }
    if (mmTip.hidden) mmTip.hidden = false;
  }

  function objSpot(id) {
    return id === 'golden' ? EPIC_SPOTS.golden : EPIC_SPOTS.deadline;
  }

  function objLabel(id) {
    if (id === 'golden') return tr('mm.bossDragon', 'Golden Bug');
    if (id === 'herald') return tr('mm.bossRift', 'CI Runner');
    return tr('mm.bossBaron', 'THE DEADLINE');
  }

  function formatObjTip(ent) {
    if (!ent) return '';
    const upLbl = tr('mm.epicUp', 'UP');
    const stTxt = ent.live ? upLbl : fmtCountdown(ent.remMs);
    const hint = tr('mm.clickPan', 'Click to pan · Alt+Click to ping');
    return `<div class="mmt-hd"><span class="mmt-dot" style="background:${ent.col}"></span><b>${esc(objLabel(ent.id))}</b><span class="mmt-st" style="color:${ent.live ? '#52e07a' : ent.col}">${esc(stTxt)}</span></div>`
      + `<div class="mmt-sub">${esc(hint)}</div>`;
  }

  function pingPit(id, live) {
    if (isSpectator()) return;
    const spot = objSpot(id);
    if (!spot) return;
    const kind = live ? 'assist' : 'default';
    try { source.send('ping', { kind, x: spot.x, y: spot.y }); } catch (_) { /* closed */ }
    addRipple(spot.x, spot.y, kind, PING_RIPPLE_MS, '');
    AudioManager.uiClick?.();
  }

  function panPit(id, phase) {
    const spot = objSpot(id);
    if (phase === 'up') {
      if (camera && typeof camera.endPeek === 'function') camera.endPeek();
      else if (hooks && hooks.onView) hooks.onView(0, 0, 'up');
      return;
    }
    if (!spot) return;
    if (camera && typeof camera.panTo === 'function') camera.panTo(spot.x, spot.y);
    else if (hooks && hooks.onView) hooks.onView(spot.x, spot.y, 'down');
  }

  const clearObjHold = () => {
    if (objHoldTimer) { clearTimeout(objHoldTimer); objHoldTimer = 0; }
  };
  const onObjDown = (e) => {
    const btn = e.target.closest('[data-mm-obj]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const id = btn.dataset.mmObj;
    const ent = objEntries.find((o) => o.id === id);
    if (e.altKey || e.shiftKey || e.button === 2) {
      pingPit(id, !!(ent && ent.live));
      return;
    }
    clearObjHold();
    try { btn.setPointerCapture(e.pointerId); } catch (_) { /* ok */ }
    objPanning = true;
    objDownAt = performance.now();
    panPit(id, 'down');
    AudioManager.uiClick?.();
  };
  const onObjUp = () => {
    if (!objPanning) return;
    objPanning = false;
    if (camera && camera.locked === false) {
      panPit('', 'up');
      return;
    }
    const heldMs = performance.now() - objDownAt;
    if (heldMs >= 260) {
      panPit('', 'up');
      return;
    }
    clearObjHold();
    objHoldTimer = setTimeout(() => {
      objHoldTimer = 0;
      panPit('', 'up');
    }, 1350);
  };
  const onObjMove = (e) => {
    if (e.pointerType === 'touch') return;
    const btn = e.target.closest('[data-mm-obj]');
    if (!btn) { setTip(''); return; }
    const ent = objEntries.find((o) => o.id === btn.dataset.mmObj);
    setTip(formatObjTip(ent));
  };
  const onObjLeave = () => {
    setTip('');
  };
  const onKeyCancelObjPeek = (e) => {
    if (objHoldTimer && (e.code === 'Space' || e.code === 'KeyZ' || e.code === 'KeyY')) {
      clearObjHold();
      panPit('', 'up');
    }
  };
  addEventListener('keydown', onKeyCancelObjPeek);
  const onObjCtx = (e) => {
    e.preventDefault();
    const btn = e.target.closest('[data-mm-obj]');
    if (!btn) return;
    const ent = objEntries.find((o) => o.id === btn.dataset.mmObj);
    pingPit(btn.dataset.mmObj, !!(ent && ent.live));
  };
  objBar.addEventListener('pointerdown', onObjDown);
  objBar.addEventListener('pointerup', onObjUp);
  objBar.addEventListener('pointercancel', onObjUp);
  objBar.addEventListener('pointermove', onObjMove);
  objBar.addEventListener('pointerleave', onObjLeave);
  objBar.addEventListener('contextmenu', onObjCtx);

  function addGping(m) {
    if (!m || ![m.x0, m.y0, m.x1, m.y1].every(Number.isFinite)) return;
    while (gpings.length >= 4) gpings.shift();
    const now = performance.now();
    const ms = Math.max(600, Number.isFinite(m.ms) ? Math.min(2000, m.ms) : 900);
    gpings.push({ x0: m.x0, y0: m.y0, x1: m.x1, y1: m.y1, born: now, until: now + ms });
    addRipple(m.x1, m.y1, 'danger', ms, m.team || '');
  }

  function addRipple(x, y, kind = 'default', ms = PING_RIPPLE_MS, team = '') {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    while (ripples.length >= PING_RIPPLE_MAX) ripples.shift();
    const now = performance.now();
    const kNorm = PING_STYLE[kind] ? kind : 'default';
    ripples.push({ x, y, kind: kNorm, team: team === 'blue' || team === 'red' ? team : '', born: now, until: now + ms });
  }

  const offFx = source && source.on ? source.on('fx', (m) => {
    if (!m) return;
    if (m.k === 'gping') addGping(m);
    else if (m.k === 'ping' && Number.isFinite(m.x) && Number.isFinite(m.y)) {
      addRipple(m.x, m.y, normalizePingKind(m), PING_RIPPLE_MS, m.team || '');
    }
  }) : null;
  const offPing = source && source.on ? source.on('ping', (m) => {
    if (!m || m.denied === true) return;
    if (Number.isFinite(m.x) && Number.isFinite(m.y)) {
      addRipple(m.x, m.y, normalizePingKind(m), PING_RIPPLE_MS, m.team || '');
    }
  }) : null;

  function layout() {
    if (!needLayout && size > 0) return;
    needLayout = false;
    const s = Math.round(root.clientWidth) || 160;
    const ndpr = lowFx ? 1 : Math.min(2, window.devicePixelRatio || 1);
    if (s === size && ndpr === dpr) return;
    size = s;
    dpr = ndpr;
    k = size / Math.max(WW, WH);
    bg.width = dyn.width = Math.round(size * dpr);
    bg.height = dyn.height = Math.round(size * dpr);
    bake();
  }

  function bake() {
    const g = bg.getContext('2d');
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);

    const is5v5 = !world.id || world.id === '5v5';
    // Obsidian-teal architectural substrate
    g.fillStyle = '#071119';
    g.fillRect(0, 0, WW * k, WH * k);

    // Subtle blueprint coordinate grid (every 600 world units)
    g.strokeStyle = 'rgba(72, 114, 132, 0.12)';
    g.lineWidth = 0.75;
    g.beginPath();
    for (let u = 600; u < WW; u += 600) {
      const p = Math.round(u * k) + 0.5;
      g.moveTo(p, 0); g.lineTo(p, WH * k);
    }
    for (let u = 600; u < WH; u += 600) {
      const p = Math.round(u * k) + 0.5;
      g.moveTo(0, p); g.lineTo(WW * k, p);
    }
    g.stroke();

    const shape = (o, w, strokeCol = null, strokeW = 1.1) => {
      if (o.kind === 'poly') {
        if (!o.pts || o.pts.length < 3) return;
        g.beginPath();
        o.pts.forEach((p, i) => (i ? g.lineTo(p[0] * k, p[1] * k) : g.moveTo(p[0] * k, p[1] * k)));
        g.closePath();
        g.fill();
        if (strokeCol) { g.strokeStyle = strokeCol; g.lineWidth = strokeW; g.stroke(); }
        return;
      }
      if (o.kind === 'circle') {
        g.beginPath(); g.arc(o.x * k, o.y * k, Math.max(1, o.r * k), 0, Math.PI * 2); g.fill();
        if (strokeCol) { g.strokeStyle = strokeCol; g.lineWidth = strokeW; g.stroke(); }
        return;
      }
      if (o.kind === 'rect') {
        g.fillRect(o.x * k, o.y * k, Math.max(1, o.w * k), Math.max(1, o.h * k));
        if (strokeCol) { g.strokeStyle = strokeCol; g.lineWidth = strokeW; g.strokeRect(o.x * k, o.y * k, Math.max(1, o.w * k), Math.max(1, o.h * k)); }
        return;
      }
      g.lineWidth = Math.max(1, (o.w || w) * k);
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(o.x1 * k, o.y1 * k); g.lineTo(o.x2 * k, o.y2 * k); g.stroke();
    };

    if (is5v5) {
      g.lineCap = 'round';
      g.lineJoin = 'round';

      // Architectural team base courtyards
      for (const [t, ox, oy] of [['blue', 570, 5430], ['red', 5430, 570]]) {
        g.fillStyle = t === 'blue' ? 'rgba(57, 194, 255, 0.13)' : 'rgba(255, 94, 94, 0.13)';
        g.beginPath(); g.arc(ox * k, oy * k, BASE_RADIUS * k * 1.15, 0, Math.PI * 2); g.fill();
        g.strokeStyle = t === 'blue' ? 'rgba(57, 194, 255, 0.45)' : 'rgba(255, 94, 94, 0.45)';
        g.lineWidth = 1.1; g.stroke();
      }

      // Three lane corridors: outer crisp rail + gunmetal-slate interior
      const laneW = Math.max(4.5, LANE_WIDTH * k * 1.12);
      for (const pts of Object.values(LANES)) {
        g.beginPath();
        pts.forEach((p, i) => (i ? g.lineTo(p.x * k, p.y * k) : g.moveTo(p.x * k, p.y * k)));
        g.strokeStyle = 'rgba(142, 178, 194, 0.30)';
        g.lineWidth = laneW + 2;
        g.stroke();
        g.strokeStyle = '#182d38';
        g.lineWidth = laneW;
        g.stroke();
      }

      // Luminous deep-cyan river channel with subtle flow highlight
      const rPts = RIVER_PATH && RIVER_PATH.length >= 2 ? RIVER_PATH : [RIVER.from, RIVER.to];
      const rGrad = g.createLinearGradient(rPts[0].x * k, rPts[0].y * k, rPts[rPts.length - 1].x * k, rPts[rPts.length - 1].y * k);
      rGrad.addColorStop(0.0, 'rgba(10, 148, 178, 0)');
      rGrad.addColorStop(0.14, 'rgba(10, 148, 178, 0.56)');
      rGrad.addColorStop(0.45, 'rgba(10, 148, 178, 0.52)');
      rGrad.addColorStop(0.50, 'rgba(10, 148, 178, 0.16)');
      rGrad.addColorStop(0.55, 'rgba(10, 148, 178, 0.52)');
      rGrad.addColorStop(0.86, 'rgba(10, 148, 178, 0.56)');
      rGrad.addColorStop(1.0, 'rgba(10, 148, 178, 0)');
      g.strokeStyle = rGrad;
      g.lineWidth = Math.max(5, RIVER.width * k * 1.1);
      g.beginPath();
      rPts.forEach((p, i) => (i ? g.lineTo(p.x * k, p.y * k) : g.moveTo(p.x * k, p.y * k)));
      g.stroke();

      // River center current filament
      g.strokeStyle = 'rgba(10, 200, 185, 0.32)';
      g.lineWidth = 1.2;
      g.beginPath();
      rPts.forEach((p, i) => (i ? g.lineTo(p.x * k, p.y * k) : g.moveTo(p.x * k, p.y * k)));
      g.stroke();

      // Epic pit basins & tactical rings
      for (const [ek, e] of Object.entries(EPIC_SPOTS)) {
        g.fillStyle = 'rgba(10, 148, 178, 0.36)';
        g.beginPath(); g.arc(e.x * k, e.y * k, 240 * k, 0, Math.PI * 2); g.fill();
        g.strokeStyle = ek === 'golden' ? 'rgba(240, 213, 138, 0.48)' : 'rgba(255, 94, 94, 0.48)';
        g.lineWidth = 1.1;
        g.beginPath(); g.arc(e.x * k, e.y * k, Math.max(4.5, 160 * k), 0, Math.PI * 2); g.stroke();
      }

      // Feathered Mid ford bridge
      const mGrad = g.createLinearGradient(2550 * k, 3450 * k, 3450 * k, 2550 * k);
      mGrad.addColorStop(0.0, 'rgba(24, 45, 56, 0)');
      mGrad.addColorStop(0.25, 'rgba(24, 45, 56, 0.92)');
      mGrad.addColorStop(0.75, 'rgba(24, 45, 56, 0.92)');
      mGrad.addColorStop(1.0, 'rgba(24, 45, 56, 0)');
      g.strokeStyle = mGrad;
      g.lineWidth = Math.max(4, LANE_WIDTH * k * 1.0);
      g.beginPath(); g.moveTo(2550 * k, 3450 * k); g.lineTo(3450 * k, 2550 * k); g.stroke();

      // Subtle dim sockets for jungle camp pads
      g.fillStyle = 'rgba(230, 179, 60, 0.22)';
      for (const c of CAMPS) {
        drawDiamond(g, c.x * k, c.y * k, c.type === 'big' ? 2.6 : 1.8);
        g.fill();
      }
    }

    // Translucent emerald stealth bushes
    for (const b of world.bushes || []) {
      g.fillStyle = 'rgba(26, 118, 72, 0.62)';
      g.strokeStyle = 'rgba(56, 168, 107, 0.55)';
      shape(b, 140, 'rgba(56, 168, 107, 0.55)', 0.7);
    }

    // Solid obsidian cliff walls & curved base ramparts
    for (const w of world.walls || []) {
      const bw = !!w.baseWall;
      g.fillStyle = is5v5 ? (bw ? '#162733' : '#04080e') : '#1c2a30';
      g.strokeStyle = g.fillStyle;
      shape(w, 60, is5v5 ? (bw ? '#487e94' : '#2b4e5e') : '#3c5560', bw ? 1.2 : 0.95);
    }

    // Team fountain beacons
    const f = world.fountain || {};
    for (const t of ['blue', 'red']) {
      const p = f[t];
      if (!p || p.x < 0) continue;
      const col = teamCol(t);
      g.fillStyle = col;
      g.globalAlpha = 0.26;
      g.beginPath(); g.arc(p.x * k, p.y * k, 9, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 0.8;
      g.strokeStyle = col;
      g.lineWidth = 1;
      g.beginPath(); g.arc(p.x * k, p.y * k, 5.5, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1;
    }

    g.restore();
  }

  function screenToWorld(clientX, clientY) {
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
    const r = getDynRect();
    if (!(r.width > 0 && r.height > 0)) return null;
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    return {
      x: Math.max(0, Math.min(WW, ((clientX - r.left) / r.width) * WW)),
      y: Math.max(0, Math.min(WH, ((clientY - r.top) / r.height) * WH)),
    };
  }
  const toWorld = (e) => {
    const r = getDynRect();
    return {
      x: Math.max(0, Math.min(WW, ((e.clientX - r.left) / r.width) * WW)),
      y: Math.max(0, Math.min(WH, ((e.clientY - r.top) / r.height) * WH)),
    };
  };
  const send = (e, force) => {
    if (isSpectator()) return;
    const now = performance.now();
    if (!force && now - lastSend < MOVE_MIN_MS) return;
    lastSend = now;
    const w = toWorld(e);
    try { source.send('order', { type: 'move', x: w.x, y: w.y }); } catch (_) { /* source closed */ }
  };

  let pd = null;
  const down = (e) => {
    if (e.altKey && e.button === 0 && !isSpectator()) return; // allow Alt+drag ping wheel over minimap
    clearObjHold();
    e.preventDefault(); e.stopPropagation();
    try { dyn.setPointerCapture(e.pointerId); } catch (_) { /* ok */ }
    if (isSpectator()) {
      clearTimeout(specEndTimer);
      specEndTimer = 0;
      const w = toWorld(e);
      pd = { x: e.clientX, y: e.clientY, at: performance.now(), moved: false, touch: e.pointerType === 'touch' || e.pointerType === 'pen', spec: true };
      if (camera) {
        camera.setFollowId?.(null);
        if (camera.locked) camera.setLock?.(false);
        camera.panTo?.(w.x, w.y);
      } else if (hooks && hooks.onView) {
        hooks.onView(w.x, w.y, 'down');
      }
      return;
    }
    if (!hooks) { drag = true; send(e, true); return; }
    if (e.button === 2) { const w = toWorld(e); hooks.onTap(w.x, w.y); return; }
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    pd = { x: e.clientX, y: e.clientY, at: performance.now(), moved: false, touch, spec: false };
    if (!touch) { const w = toWorld(e); hooks.onView(w.x, w.y, 'down'); }
  };
  const move = (e) => {
    if (pd && pd.spec) {
      if (Math.abs(e.clientX - pd.x) + Math.abs(e.clientY - pd.y) > 4) pd.moved = true;
      const w = toWorld(e);
      if (camera) {
        camera.setFollowId?.(null);
        camera.panTo?.(w.x, w.y);
      } else if (hooks && hooks.onView) {
        hooks.onView(w.x, w.y, 'move');
      }
      return;
    }
    if (!hooks) { if (drag) send(e, false); return; }
    if (!pd) return;
    if (Math.abs(e.clientX - pd.x) + Math.abs(e.clientY - pd.y) > 8) pd.moved = true;
    if (pd.touch && !pd.moved) return;
    const w = toWorld(e); hooks.onView(w.x, w.y, 'move');
  };
  const up = () => {
    drag = false;
    if (pd && pd.spec) {
      pd = null;
      if (camera) {
        clearTimeout(specEndTimer);
        specEndTimer = setTimeout(() => {
          specEndTimer = 0;
          if (!camera.getFollowId?.()) camera.endPeek?.();
        }, 220);
      } else if (hooks && hooks.onView) {
        hooks.onView(0, 0, 'up');
      }
      return;
    }
    if (!hooks || !pd) return;
    const d = pd; pd = null;
    if (d.touch && !d.moved && performance.now() - d.at < 350) {
      const w = toWorld({ clientX: d.x, clientY: d.y });
      hooks.onTap(w.x, w.y);
      return;
    }
    hooks.onView(0, 0, 'up');
  };
  const noCtx = (e) => e.preventDefault();
  const onCanvasHover = (e) => {
    if (isStory || e.pointerType === 'touch' || pd || drag || !lastState) return;
    const w = screenToWorld(e.clientX, e.clientY);
    if (!w) { setTip(''); return; }
    const hitR = Math.max(340, 14 / Math.max(k, 0.01));
    const hitR2 = hitR * hitR;

    // 1. Epic objective pits
    for (let i = 0; i < objEntries.length; i++) {
      const ent = objEntries[i];
      const spot = objSpot(ent.id);
      if (!spot) continue;
      const dx = w.x - spot.x, dy = w.y - spot.y;
      if (dx * dx + dy * dy <= hitR2) {
        setTip(formatObjTip(ent));
        return;
      }
    }

    // 2. Structures (Inhibitors with >60s respawn timers, Towers, Core)
    let bestD2 = hitR2;
    let bestHtml = '';
    const inhibRespawns = getInhibRespawns(lastState.objectivesJson);
    if (lastState.structures && lastState.structures.forEach) {
      lastState.structures.forEach((s, key) => {
        const dx = w.x - s.x, dy = w.y - s.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= bestD2) return;
        const col = teamCol(s.team);
        const side = s.team === 'red' ? 'RED' : 'BLUE';
        if (s.kind === 'inhibitor') {
          const sid = s.id || key;
          const remMs = s.alive === false && inhibRespawns[sid] > lastSrvNow ? (inhibRespawns[sid] - lastSrvNow) : 0;
          if (s.alive === false && remMs > 0) {
            bestD2 = d2;
            const timeTxt = fmtCountdown(remMs);
            bestHtml = `<div class="mmt-hd"><span class="mmt-dot" style="background:${col}"></span><b>${side} INHIB</b><span class="mmt-st" style="color:#ffcf40">${esc(timeTxt)}</span></div>`
              + `<div class="mmt-sub">${esc(tr('mm.inhibRespawn', 'Inhibitor respawns in {time}', { time: timeTxt }))}</div>`;
            return;
          }
          if (s.alive !== false) {
            const pct = s.maxHp > 0 ? Math.round((Math.max(0, s.hp || 0) / s.maxHp) * 100) : 100;
            bestD2 = d2;
            bestHtml = `<div class="mmt-hd"><span class="mmt-dot" style="background:${col}"></span><b>${side} INHIB</b><span class="mmt-st">${pct}% HP</span></div>`;
          }
          return;
        }
        if (s.alive === false) return;
        const pct = s.maxHp > 0 ? Math.round((Math.max(0, s.hp || 0) / s.maxHp) * 100) : 100;
        const label = s.kind === 'core' ? `${side} CORE` : `${side} TOWER`;
        bestD2 = d2;
        bestHtml = `<div class="mmt-hd"><span class="mmt-dot" style="background:${col}"></span><b>${label}</b><span class="mmt-st">${pct}% HP</span></div>`;
      });
    }

    // 3. Alive Champions (never reveal stealthed enemy champions in tooltips)
    if (lastState.champions && lastState.champions.forEach) {
      const hoverTeam = isSpectator() ? 'all' : lastMyTeam;
      lastState.champions.forEach((c) => {
        if (c.dead) return;
        if (hoverTeam !== 'all' && c.team !== hoverTeam && (c.stealthed || hasBuffTag(c.buffs, 'stealth'))) return;
        const dx = w.x - c.x, dy = w.y - c.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= bestD2) return;
        bestD2 = d2;
        const col = teamCol(c.team);
        const def = CHAMPIONS[c.champ];
        const nm = (def && def.name) || c.name || c.champ || 'Dev';
        const pct = c.maxHp > 0 ? Math.round((Math.max(0, c.hp || 0) / c.maxHp) * 100) : 100;
        bestHtml = `<div class="mmt-hd"><span class="mmt-dot" style="background:${col}"></span><b>${esc(nm)}</b><span class="mmt-st">Lv${c.level || 1} · ${pct}%</span></div>`;
      });
    }
    setTip(bestHtml);
  };
  const onCanvasLeave = () => { setTip(''); };
  dyn.addEventListener('pointerdown', down);
  dyn.addEventListener('pointermove', move);
  dyn.addEventListener('pointermove', onCanvasHover);
  dyn.addEventListener('pointerleave', onCanvasLeave);
  dyn.addEventListener('pointerup', up);
  dyn.addEventListener('pointercancel', up);
  dyn.addEventListener('contextmenu', noCtx);

  function viewBox(view, me) {
    if (view && Number.isFinite(view.width)) return view;
    if (!me || !project) return null;
    const a = project(me.x, me.y), bx = project(me.x + 200, me.y), by = project(me.x, me.y + 200);
    const sx = (bx.x - a.x) / 200, sy = (by.y - a.y) / 200;
    if (!(Math.abs(sx) > 1e-4) || !(Math.abs(sy) > 1e-4)) return null;
    const vw = innerWidth, vh = innerHeight;
    return { x: me.x - a.x / sx, y: me.y - a.y / sy, width: vw / sx, height: vh / Math.abs(sy) * Math.sign(sy) };
  }

  function drawUnderAttackRing(g, x, y, baseR, now, hitUntil) {
    const rem = Math.max(0, Math.min(1, (hitUntil - now) / 2600));
    g.save();
    if (lowFx) {
      g.strokeStyle = `rgba(255, 59, 78, ${(0.55 + 0.35 * rem).toFixed(2)})`;
      g.lineWidth = 1.8;
      g.beginPath(); g.arc(x, y, baseR + 4.5, 0, Math.PI * 2); g.stroke();
    } else {
      const phase = (now * 0.0022) % 1;
      for (let i = 0; i < 2; i++) {
        const p = (phase + i * 0.5) % 1;
        g.globalAlpha = (1 - p) * (0.45 + 0.55 * rem);
        g.strokeStyle = '#ff3b4e';
        g.lineWidth = 1.9 - p * 0.7;
        g.beginPath(); g.arc(x, y, baseR + 2.2 + p * 9.5, 0, Math.PI * 2); g.stroke();
      }
      g.globalAlpha = 0.88 * (0.4 + 0.6 * rem);
      g.strokeStyle = '#ffcf40';
      g.lineWidth = 1.1;
      g.beginPath(); g.arc(x, y, baseR + 2.2, 0, Math.PI * 2); g.stroke();
    }
    g.restore();
  }

  function drawTower(g, x, y, col, alive, hpFrac) {
    const r = 3.8;
    if (!alive) {
      g.strokeStyle = 'rgba(110, 130, 145, 0.35)';
      g.lineWidth = 1;
      g.strokeRect(x - r + 0.5, y - r + 0.5, (r - 0.5) * 2, (r - 0.5) * 2);
      return;
    }
    g.fillStyle = '#060c14';
    g.fillRect(x - r - 0.8, y - r - 0.8, (r + 0.8) * 2, (r + 0.8) * 2);
    g.fillStyle = col;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    // Server rack inner LED bar
    g.fillStyle = '#e9f1f5';
    g.fillRect(x - 1.4, y - 0.7, 2.8, 1.4);
    // Live circular HP arc when damaged
    if (hpFrac < 0.995) {
      g.strokeStyle = 'rgba(6, 11, 18, 0.85)';
      g.lineWidth = 2.4;
      g.beginPath(); g.arc(x, y, r + 2.3, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = hpFrac < 0.35 ? '#f59e0b' : col;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(x, y, r + 2.3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.03, hpFrac));
      g.stroke();
    }
  }

  function drawInhibitor(g, x, y, col, alive, hpFrac, invuln, remMs, now) {
    const r = 4.3;
    if (!alive) {
      g.save();
      g.fillStyle = 'rgba(6, 11, 18, 0.72)';
      drawOctagon(g, x, y, r);
      g.fill();
      g.strokeStyle = 'rgba(110, 130, 145, 0.45)';
      g.lineWidth = 1.05;
      g.stroke();
      if (remMs > 0) {
        const total = INHIBITOR.respawnMs || 300000;
        const prog = Math.max(0.03, Math.min(1, 1 - remMs / total));
        const imminent = remMs <= (INHIBITOR.warnBeforeMs || 15000);
        g.strokeStyle = imminent ? '#ffcf40' : col;
        g.lineWidth = 1.7;
        g.beginPath();
        g.arc(x, y, r + 2.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
        g.stroke();
        if (remMs <= 60000) {
          g.fillStyle = imminent ? '#ffe89e' : '#e9f1f5';
          g.font = '700 7px Consolas, monospace';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(String(Math.ceil(remMs / 1000)), x, y + 0.3);
        } else {
          drawCountdownPill(g, x, y, fmtCountdown(remMs), col, '#e9f1f5', size);
        }
      }
      g.restore();
      return;
    }
    if (invuln) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0045);
      g.strokeStyle = `rgba(240, 213, 138, ${(0.36 + 0.34 * pulse).toFixed(2)})`;
      g.lineWidth = 1.15;
      g.beginPath(); g.arc(x, y, r + 2.2, 0, Math.PI * 2); g.stroke();
    } else if (hpFrac < 0.995) {
      g.strokeStyle = 'rgba(6, 11, 18, 0.85)';
      g.lineWidth = 2.4;
      g.beginPath(); g.arc(x, y, r + 2.3, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = hpFrac < 0.35 ? '#f59e0b' : col;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(x, y, r + 2.3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.03, hpFrac));
      g.stroke();
    }
    drawOctagon(g, x, y, r + 0.8);
    g.fillStyle = '#060c14';
    g.fill();
    drawOctagon(g, x, y, r);
    g.fillStyle = col;
    g.fill();
    g.fillStyle = '#e9f1f5';
    g.beginPath(); g.arc(x, y, 1.45, 0, Math.PI * 2); g.fill();
  }

  function drawCore(g, x, y, col, alive, hpFrac, invuln, now) {
    const r = 6.2;
    if (!alive) {
      g.strokeStyle = 'rgba(110, 130, 145, 0.35)';
      g.lineWidth = 1.2;
      drawDiamond(g, x, y, r);
      g.stroke();
      return;
    }
    if (invuln) {
      const pulse = 0.55 + 0.45 * Math.sin(now * 0.005);
      g.strokeStyle = `rgba(240, 213, 138, ${(0.45 + 0.45 * pulse).toFixed(2)})`;
      g.lineWidth = 1.4;
      g.beginPath(); g.arc(x, y, r + 2.6, 0, Math.PI * 2); g.stroke();
    } else if (hpFrac < 0.995) {
      g.strokeStyle = col;
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(x, y, r + 2.4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.03, hpFrac));
      g.stroke();
    }
    drawDiamond(g, x, y, r + 0.8);
    g.fillStyle = '#060c14';
    g.fill();
    drawDiamond(g, x, y, r - 0.4);
    g.fillStyle = col;
    g.fill();
    drawDiamond(g, x, y, r * 0.42);
    g.fillStyle = '#e9f1f5';
    g.fill();
  }

  function drawEpicMarker(g, kind, x, y, alive, remMs, now = 0) {
    const col = kind === 'golden' ? '#f0d58a' : (kind === 'herald' ? '#ff9800' : '#ff5e5e');
    if (alive) {
      g.save();
      if (kind === 'herald' && !lowFx) {
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.0055);
        g.strokeStyle = `rgba(255, 152, 0, ${(0.28 + 0.36 * pulse).toFixed(2)})`;
        g.lineWidth = 1.3;
        g.beginPath(); g.arc(x, y, 7.6 + pulse * 0.9, 0, Math.PI * 2); g.stroke();
      }
      g.fillStyle = '#060c14';
      g.beginPath(); g.arc(x, y, kind === 'herald' ? 6.2 : 5.8, 0, Math.PI * 2); g.fill();
      g.strokeStyle = col;
      g.lineWidth = 1.45;
      g.stroke();
      g.fillStyle = col;
      if (kind === 'golden') {
        drawDiamond(g, x, y, 3.4);
        g.fill();
      } else if (kind === 'herald') {
        // CI Runner glowing amber-cyan diamond-gear vector emblem
        g.strokeStyle = '#ff9800';
        g.lineWidth = 1.25;
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          g.moveTo(x + Math.cos(a) * 3.4, y + Math.sin(a) * 3.4);
          g.lineTo(x + Math.cos(a) * 5.0, y + Math.sin(a) * 5.0);
        }
        g.stroke();
        g.fillStyle = '#ffb833';
        drawDiamond(g, x, y, 3.1);
        g.fill();
        g.fillStyle = '#38e8ff';
        g.beginPath(); g.arc(x, y, 1.3, 0, Math.PI * 2); g.fill();
      } else {
        // Deadline clock glyph
        g.beginPath(); g.arc(x, y, 3.1, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 2.1); g.moveTo(x, y); g.lineTo(x + 1.8, y + 1); g.stroke();
      }
      g.restore();
    } else if (remMs > 0 && remMs <= 60000) {
      // < 60s clockwise radial countdown ring + compact seconds readout
      const frac = Math.max(0, Math.min(1, 1 - remMs / 60000));
      g.save();
      g.fillStyle = 'rgba(6, 11, 18, 0.86)';
      g.beginPath(); g.arc(x, y, 7.5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(72, 114, 132, 0.35)';
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(x, y, 7.5, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = col;
      g.lineWidth = 1.8;
      g.beginPath();
      g.arc(x, y, 7.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      g.stroke();
      g.fillStyle = col;
      g.font = '700 7.5px Consolas, monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(Math.ceil(remMs / 1000)), x, y + 0.4);
      g.restore();
    } else if (remMs > 60000) {
      // > 60s dimmed pit ring + M:SS countdown pill
      const total = (EPICS && EPICS[kind] && (EPICS[kind].respawnMs || EPICS[kind].firstAtMs)) || 180000;
      const frac = Math.max(0.04, Math.min(1, 1 - remMs / total));
      g.save();
      g.strokeStyle = 'rgba(72, 114, 132, 0.32)';
      g.lineWidth = 1.3;
      g.beginPath(); g.arc(x, y, 7.2, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = col;
      g.globalAlpha = 0.72;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(x, y, 7.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      g.stroke();
      g.restore();
      drawCountdownPill(g, x, y, fmtCountdown(remMs), col, col, size);
    }
  }

  function drawSiegeBotGlyph(g, x, y, col, ang, now) {
    g.save();
    g.translate(x, y);
    if (!lowFx) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.007);
      g.strokeStyle = col;
      g.globalAlpha = 0.30 + 0.35 * pulse;
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(0, 0, 7.2 + pulse * 1.1, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }
    g.rotate(ang);
    // Dark obsidian backing halo for sharp contrast against lane & fog
    g.beginPath();
    g.moveTo(7.4, 0);
    g.lineTo(-4.8, -5.8);
    g.lineTo(-2.6, 0);
    g.lineTo(-4.8, 5.8);
    g.closePath();
    g.fillStyle = 'rgba(6, 11, 18, 0.92)';
    g.fill();
    // Team-colored CI Siege Bot arrow-ram chevron with crisp white outline
    g.beginPath();
    g.moveTo(6.5, 0);
    g.lineTo(-4.2, -4.9);
    g.lineTo(-2.1, 0);
    g.lineTo(-4.2, 4.9);
    g.closePath();
    g.fillStyle = col;
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.25;
    g.lineJoin = 'round';
    g.stroke();
    // Forward hazard-amber bulldozer plow bar
    g.strokeStyle = '#ffb833';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(1.8, -2.5);
    g.lineTo(4.2, 0);
    g.lineTo(1.8, 2.5);
    g.stroke();
    g.restore();
  }

  function draw(st, myId, mePos, view) {
    const now = performance.now();
    const minGap = lowFx ? 160 : 100;
    if (lastDraw && now - lastDraw < minGap) return;
    lastDraw = now;
    layout();
    const g = dyn.getContext('2d');
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);
    if (!st) { g.restore(); return; }

    const srvNow = source.srvNow ? source.srvNow() : Date.now();
    lastState = st;
    lastSrvNow = srvNow;
    const myChamp = st.champions && st.champions.get ? st.champions.get(myId) : null;
    const myTeam = isSpectator() ? 'all' : (myChamp ? myChamp.team : 'blue');
    lastMyTeam = myTeam;

    // 0. 3D Fog of War synchronized shroud (drawn underneath wards, structures, units, champions & frustum)
    const visionCanvas = typeof getVisionCanvas === 'function' ? getVisionCanvas() : null;
    if (visionCanvas) {
      g.save();
      g.imageSmoothingEnabled = true;
      g.drawImage(visionCanvas, 0, 0, size, size);
      g.restore();
    }

    // 1. CCTV ward vision rings (drawn underneath structures & units; dual-team in spectator mode)
    if (st.units) {
      st.units.forEach((u) => {
        if (!u.alive || u.kind !== 'ward') return;
        if (myTeam !== 'all' && u.team !== myTeam) return;
        if (myTeam === 'all' && u.team !== 'blue' && u.team !== 'red') return;
        const wx = u.x * k, wy = u.y * k;
        const vr = Math.max(8, (u.vision || 750) * k);
        const isSpecBlue = myTeam === 'all' && u.team === 'blue';
        const isSpecRed = myTeam === 'all' && u.team === 'red';
        g.save();
        g.fillStyle = isSpecBlue ? 'rgba(56, 189, 248, 0.11)' : isSpecRed ? 'rgba(248, 113, 113, 0.11)' : 'rgba(10, 200, 185, 0.10)';
        g.beginPath(); g.arc(wx, wy, vr, 0, Math.PI * 2); g.fill();
        g.setLineDash([2.5, 2.5]);
        g.strokeStyle = isSpecBlue ? 'rgba(56, 189, 248, 0.62)' : isSpecRed ? 'rgba(248, 113, 113, 0.62)' : 'rgba(10, 200, 185, 0.55)';
        g.lineWidth = 0.9;
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = isSpecBlue ? '#38bdf8' : isSpecRed ? '#f87171' : '#0ac8b9';
        g.beginPath(); g.arc(wx, wy, 2.3, 0, Math.PI * 2); g.fill();
        g.restore();
      });
    }

    // 2. Structures (Server Rack towers, Deploy Gate Inhibitors & Production Core + allied under-attack rings)
    const inhibRespawns = getInhibRespawns(st.objectivesJson);
    if (st.structures) {
      st.structures.forEach((t, key) => {
        const sid = t.id || key;
        const alive = t.alive !== false;
        const hp = Math.max(0, t.hp || 0);
        const maxHp = Math.max(1, t.maxHp || 1);
        const hpFrac = t.maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 1;
        let rec = structHpTrack.get(sid);
        if (!rec) {
          rec = { hp, hitUntil: 0 };
          structHpTrack.set(sid, rec);
        } else {
          if (!alive || hp >= maxHp) rec.hitUntil = 0;
          else if (hp < rec.hp - 0.5 && myTeam !== 'all' && t.team === myTeam) rec.hitUntil = now + 2600;
          rec.hp = hp;
        }
        const col = teamCol(t.team);
        const sx = t.x * k, sy = t.y * k;
        if (t.kind === 'core') {
          drawCore(g, sx, sy, col, alive, hpFrac, !!t.invulnerable, now);
        } else if (t.kind === 'inhibitor') {
          const remMs = !alive && inhibRespawns[sid] > srvNow ? (inhibRespawns[sid] - srvNow) : 0;
          drawInhibitor(g, sx, sy, col, alive, hpFrac, !!t.invulnerable, remMs, now);
        } else {
          drawTower(g, sx, sy, col, alive, hpFrac);
        }
        if (alive && myTeam !== 'all' && t.team === myTeam && rec.hitUntil > now) {
          const alertR = t.kind === 'core' ? 6.6 : t.kind === 'inhibitor' ? 4.8 : 4.2;
          drawUnderAttackRing(g, sx, sy, alertR, now, rec.hitUntil);
        }
      });
    }

    // 3. Units (lane minions, jungle camps, live epics, CI Siege Bots)
    const obj = parseObjectivesState(st.objectivesJson);
    const matchMs = st.startedAt > 0 ? Math.max(0, srvNow - st.startedAt) : 0;
    const heraldDespawnMs = (EPICS && EPICS.herald && EPICS.herald.despawnMs) || 780000;
    let goldenAlive = false, deadlineAlive = false, heraldAlive = false;
    siegeBots.length = 0;
    siegeBotSeen.clear();
    if (st.units) {
      st.units.forEach((u, key) => {
        if (!u.alive || u.kind === 'pet' || u.kind === 'ward') return;
        const ux = u.x * k, uy = u.y * k;
        if (u.kind === 'golden') { goldenAlive = true; drawEpicMarker(g, 'golden', ux, uy, true, 0, now); return; }
        if (u.kind === 'herald') { heraldAlive = true; drawEpicMarker(g, 'herald', ux, uy, true, 0, now); return; }
        if (u.kind === 'deadline') { deadlineAlive = true; drawEpicMarker(g, 'deadline', ux, uy, true, 0, now); return; }
        if (u.kind === 'siege_bot') {
          const id = u.id || key;
          siegeBotSeen.add(id);
          let tr = siegeBotTrack.get(id);
          if (!tr) {
            tr = { x: u.x, y: u.y, ang: u.team === 'red' ? Math.PI * 0.75 : -Math.PI * 0.25 };
            siegeBotTrack.set(id, tr);
          } else {
            const dx = u.x - tr.x, dy = u.y - tr.y;
            if (dx * dx + dy * dy > 4) {
              tr.ang = Math.atan2(dy, dx);
              tr.x = u.x;
              tr.y = u.y;
            }
          }
          siegeBots.push({ ux, uy, col: teamCol(u.team), ang: tr.ang });
          return;
        }
        if (u.team === 'blue' || u.team === 'red') {
          const col = teamCol(u.team);
          if (u.kind === 'super') {
            g.save();
            drawDiamond(g, ux, uy, 3.6);
            g.fillStyle = '#060c14';
            g.fill();
            drawDiamond(g, ux, uy, 3.1);
            g.fillStyle = col;
            g.fill();
            g.strokeStyle = '#ffffff';
            g.lineWidth = 0.9;
            g.stroke();
            g.fillStyle = '#ffd23f';
            g.beginPath(); g.arc(ux, uy, 1.1, 0, Math.PI * 2); g.fill();
            g.restore();
          } else {
            g.fillStyle = col;
            const r = u.kind === 'siege' ? 2.1 : 1.5;
            g.beginPath(); g.arc(ux, uy, r, 0, Math.PI * 2); g.fill();
          }
        } else {
          g.fillStyle = '#e6b33c';
          drawDiamond(g, ux, uy, u.kind === 'big' ? 3.1 : 2.1);
          g.fill();
        }
      });
    }
    if (siegeBotTrack.size > 0) {
      for (const id of siegeBotTrack.keys()) {
        if (!siegeBotSeen.has(id)) siegeBotTrack.delete(id);
      }
    }

    // 4. Epic live fog-indicator & respawn countdown rings / M:SS pills
    const goldenRem = !goldenAlive && st.epicGoldenAt > srvNow ? (st.epicGoldenAt - srvNow) : 0;
    if (!goldenAlive && EPIC_SPOTS.golden && goldenRem > 0) {
      drawEpicMarker(g, 'golden', EPIC_SPOTS.golden.x * k, EPIC_SPOTS.golden.y * k, false, goldenRem, now);
    }
    if (!heraldAlive && !deadlineAlive && obj.heraldUp && EPIC_SPOTS.deadline) {
      heraldAlive = true;
      drawEpicMarker(g, 'herald', EPIC_SPOTS.deadline.x * k, EPIC_SPOTS.deadline.y * k, true, 0, now);
    }
    const inHeraldWindow = !obj.heraldDone && !deadlineAlive && matchMs < heraldDespawnMs;
    const heraldRem = !heraldAlive && inHeraldWindow && obj.heraldAt > srvNow ? (obj.heraldAt - srvNow) : 0;
    const deadlineRem = !deadlineAlive && st.epicDeadlineAt > srvNow ? (st.epicDeadlineAt - srvNow) : 0;
    if (!heraldAlive && inHeraldWindow && EPIC_SPOTS.deadline && heraldRem > 0) {
      drawEpicMarker(g, 'herald', EPIC_SPOTS.deadline.x * k, EPIC_SPOTS.deadline.y * k, false, heraldRem, now);
    } else if (!heraldAlive && !deadlineAlive && EPIC_SPOTS.deadline && deadlineRem > 0 && (obj.heraldDone || matchMs >= heraldDespawnMs || !obj.heraldAt)) {
      drawEpicMarker(g, 'deadline', EPIC_SPOTS.deadline.x * k, EPIC_SPOTS.deadline.y * k, false, deadlineRem, now);
    }

    // 4a. Sync compact .bsh-mm-objs objective timer strip (hidden in Story Mode / non-5v5)
    if (!isStory && is5v5World && st.phase === 'playing') {
      const compactBar = size > 0 && size < 136;
      const showHerald = inHeraldWindow && (heraldAlive || heraldRem > 0);
      const nextEntries = [
        { id: 'golden', icon: 'goldenBug', col: '#f0d58a', live: goldenAlive || goldenRem <= 0, remMs: goldenRem },
      ];
      if (showHerald) {
        nextEntries.push({ id: 'herald', icon: 'bot', col: '#ff9800', live: heraldAlive, remMs: heraldRem });
      }
      if (!compactBar || !showHerald) {
        nextEntries.push({ id: 'deadline', icon: 'deadlineClock', col: '#ff5e5e', live: deadlineAlive || (!showHerald && deadlineRem <= 0), remMs: deadlineRem });
      }
      objEntries = nextEntries;
      const upLbl = tr('mm.epicUp', 'UP');
      const nextSig = `${compactBar ? 1 : 0}|${upLbl}|`
        + nextEntries.map((o) => `${o.id}:${o.live ? 1 : Math.ceil(o.remMs / 1000)}`).join(',');
      if (objBar.hidden) objBar.hidden = false;
      if (nextSig !== objSig) {
        objSig = nextSig;
        objBar.innerHTML = nextEntries.map((o) => {
          const val = o.live ? upLbl : fmtCountdown(o.remMs);
          return `<button type="button" class="bsh-mm-obj${o.live ? ' is-up' : ''}" data-mm-obj="${o.id}" style="--oc:${o.col}" title="${esc(objLabel(o.id))} (${esc(val)})">`
            + `${hudIconHtml(o.icon, compactBar ? 10 : 11, o.col)}<span>${esc(val)}</span></button>`;
        }).join('');
      }
    } else {
      objEntries = [];
      if (!objBar.hidden) objBar.hidden = true;
    }

    // 4b. High-visibility CI Siege Bot arrow-ram glyphs marching in lane (drawn above minion dots)
    for (let i = 0; i < siegeBots.length; i++) {
      const sb = siegeBots[i];
      drawSiegeBotGlyph(g, sb.ux, sb.uy, sb.col, sb.ang, now);
    }

    // 5. Champions (crisp circular role pips with team ring + 2-letter monogram + facing tick)
    let me = mePos || null;
    const champList = [];
    if (st.champions) {
      st.champions.forEach((c, id) => {
        if (c.dead) return;
        if (myTeam !== 'all' && c.team !== myTeam && (c.stealthed || hasBuffTag(c.buffs, 'stealth'))) return;
        const mine = id === myId;
        if (mine && !me) me = c;
        champList.push({ c, id, mine });
      });
    }
    // Draw allies/enemies first, local champion on top
    champList.sort((a, b) => (a.mine ? 1 : 0) - (b.mine ? 1 : 0));
    for (const { c, id, mine } of champList) {
      const x = (mine && mePos ? mePos.x : c.x) * k;
      const y = (mine && mePos ? mePos.y : c.y) * k;
      const r = mine ? 6.5 : 5.4;
      const tc = teamCol(c.team);

      // Subtle facing chevron tick
      if (Number.isFinite(c.facing)) {
        const fx = x + Math.cos(c.facing) * (r + 2.4);
        const fy = y + Math.sin(c.facing) * (r + 2.4);
        g.fillStyle = mine ? '#f0d58a' : tc;
        g.beginPath(); g.arc(fx, fy, 1.4, 0, Math.PI * 2); g.fill();
      }

      // Outer gold-white halo for local player
      if (mine) {
        g.strokeStyle = '#f0d58a';
        g.lineWidth = 1.6;
        g.beginPath(); g.arc(x, y, r + 1.5, 0, Math.PI * 2); g.stroke();
      }

      g.fillStyle = '#060c14';
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = mine ? '#ffffff' : tc;
      g.lineWidth = mine ? 1.5 : 1.7;
      g.stroke();

      const mono = CHAMP_MONOGRAMS[c.champ] || String(c.champ || '?').slice(0, 2).toUpperCase();
      g.fillStyle = mine ? '#f0d58a' : '#e9f1f5';
      g.font = `800 ${mine ? 6.6 : 5.8}px "Segoe UI", system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(mono, x, y + 0.4);
    }

    // 6. Camera viewport frustum trapezoid (tapered perspective + corner brackets)
    const v = viewBox(view, me);
    if (v) {
      const vx = v.x * k, vy = v.y * k, vw = v.width * k, vh = v.height * k;
      const taper = Math.min(vw * 0.08, 4.5);
      const xTL = vx - taper, yTL = vy;
      const xTR = vx + vw + taper, yTR = vy;
      const xBR = vx + vw, yBR = vy + vh;
      const xBL = vx, yBL = vy + vh;

      g.save();
      g.strokeStyle = 'rgba(233, 241, 245, 0.82)';
      g.lineWidth = 1.15;
      g.beginPath();
      g.moveTo(xTL, yTL); g.lineTo(xTR, yTR); g.lineTo(xBR, yBR); g.lineTo(xBL, yBL);
      g.closePath();
      g.stroke();

      // Corner accent ticks
      g.strokeStyle = '#0ac8b9';
      g.lineWidth = 1.6;
      const cLen = Math.min(4.5, vw * 0.2, Math.abs(vh) * 0.2);
      g.beginPath();
      g.moveTo(xTL, yTL + cLen); g.lineTo(xTL, yTL); g.lineTo(xTL + cLen, yTL);
      g.moveTo(xTR - cLen, yTR); g.lineTo(xTR, yTR); g.lineTo(xTR, yTR + cLen);
      g.moveTo(xBL, yBL - cLen); g.lineTo(xBL, yBL); g.lineTo(xBL + cLen, yBL);
      g.moveTo(xBR - cLen, yBR); g.lineTo(xBR, yBR); g.lineTo(xBR, yBR - cLen);
      g.stroke();
      g.restore();
    }

    // 7. Global lane danger beams (gpings)
    if (gpings.length) {
      for (let i = gpings.length - 1; i >= 0; i--) {
        const gp = gpings[i];
        if (now >= gp.until) { gpings.splice(i, 1); continue; }
        const f = Math.max(0, Math.min(1, (gp.until - now) / (gp.until - gp.born)));
        g.save();
        g.globalAlpha = 0.35 + 0.65 * f;
        g.strokeStyle = '#ff3b1f'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(gp.x0 * k, gp.y0 * k); g.lineTo(gp.x1 * k, gp.y1 * k); g.stroke();
        g.strokeStyle = '#f0d58a'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(gp.x0 * k, gp.y0 * k); g.lineTo(gp.x1 * k, gp.y1 * k); g.stroke();
        g.restore();
      }
    }

    // 8. Expanding concentric tactical ping ripples (all 5 kinds + Canvas 2D vector glyphs)
    if (ripples.length) {
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        if (now >= rp.until) { ripples.splice(i, 1); continue; }
        const prog = Math.max(0, Math.min(1, (now - rp.born) / (rp.until - rp.born)));
        const style = PING_STYLE[rp.kind] || PING_STYLE.default;
        const col = style.color;
        const px = rp.x * k, py = rp.y * k;
        g.save();
        for (let ringIdx = 0; ringIdx < 2; ringIdx++) {
          const p2 = (prog + ringIdx * 0.42) % 1;
          g.globalAlpha = (1 - p2) * 0.9;
          g.strokeStyle = col;
          g.lineWidth = 1.6;
          g.beginPath(); g.arc(px, py, 3.5 + p2 * 15, 0, Math.PI * 2); g.stroke();
        }
        if (myTeam === 'all' && (rp.team === 'blue' || rp.team === 'red')) {
          g.globalAlpha = (1 - prog) * 0.85;
          g.strokeStyle = rp.team === 'blue' ? '#38bdf8' : '#f87171';
          g.lineWidth = 1.4;
          g.beginPath(); g.arc(px, py, 7 + prog * 13, 0, Math.PI * 2); g.stroke();
        }
        g.globalAlpha = prog < 0.72 ? 1 : Math.max(0, (1 - prog) / 0.28);
        drawPingGlyph(g, rp.kind, px, py, col);
        g.restore();
      }
    }

    // 9. Global aim reticle
    if (aim) {
      const ax = aim.x * k, ay = aim.y * k;
      g.strokeStyle = g.fillStyle = '#ff5e5e';
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(ax, ay, 5.5, 0, Math.PI * 2); g.stroke();
      g.beginPath();
      g.moveTo(ax - 8, ay); g.lineTo(ax - 3.5, ay);
      g.moveTo(ax + 3.5, ay); g.lineTo(ax + 8, ay);
      g.moveTo(ax, ay - 8); g.lineTo(ax, ay - 3.5);
      g.moveTo(ax, ay + 3.5); g.lineTo(ax, ay + 8);
      g.stroke();
    }

    g.restore();
  }

  return {
    el: root,
    draw,
    addGping,
    screenToWorld,
    setAim(p) { aim = p ? { x: p.x, y: p.y } : null; },
    setQuality(settings) {
      const next = resolveLowFx(settings);
      if (next === lowFx) return;
      lowFx = next;
      needLayout = true;
      lastDraw = 0;
      if (size > 0) layout();
    },
    dispose() {
      clearTimeout(specEndTimer);
      specEndTimer = 0;
      clearObjHold();
      if (typeof offFx === 'function') offFx();
      if (typeof offPing === 'function') offPing();
      if (typeof offLang === 'function') offLang();
      if (typeof offSettings === 'function') offSettings();
      removeEventListener('keydown', onKeyCancelObjPeek);
      removeEventListener('resize', markLayout);
      if (ro) ro.disconnect();
      gpings.length = 0;
      ripples.length = 0;
      siegeBots.length = 0;
      siegeBotTrack.clear();
      siegeBotSeen.clear();
      structHpTrack.clear();
      objEntries = [];
      lastState = null;
      objBar.removeEventListener('pointerdown', onObjDown);
      objBar.removeEventListener('pointerup', onObjUp);
      objBar.removeEventListener('pointercancel', onObjUp);
      objBar.removeEventListener('pointermove', onObjMove);
      objBar.removeEventListener('pointerleave', onObjLeave);
      objBar.removeEventListener('contextmenu', onObjCtx);
      objBar.remove();
      mmTip.remove();
      dyn.removeEventListener('pointerdown', down);
      dyn.removeEventListener('pointermove', move);
      dyn.removeEventListener('pointermove', onCanvasHover);
      dyn.removeEventListener('pointerleave', onCanvasLeave);
      dyn.removeEventListener('pointerup', up);
      dyn.removeEventListener('pointercancel', up);
      dyn.removeEventListener('contextmenu', noCtx);
      root.remove();
    },
  };
}
