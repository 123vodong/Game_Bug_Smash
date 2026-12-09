// hud/pingwheel.js - Fixed-position 216px 6-sector radial tactical ping wheel overlay (zero emojis).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// createPingWheel({ root }) -> { open(sx, sy, opts), update(sx, sy, opts), getKind(), isOpen(), close(opts), dispose() }
// Sectors (26px center deadzone = 'default', >= 136px outer cancel ring = 'cancel' when allowCancel is true):
//   North:      PROD OUTAGE   ('danger',  #ff5e5e)
//   North-East: PUSH / ALL-IN ('push',    #fb923c)
//   South-East: DEPLOYING     ('omw',     #22d3ee)
//   South:      CODE REVIEW   ('assist',  #4ade80)
//   South-West: ENEMY VISION  ('vision',  #c084fc)
//   North-West: 404 MISSING   ('missing', #f5b841)
import { PING_KINDS } from '../../../shared/moba/rules.js';
import { AudioManager } from '../../core/AudioManager.js';
import { hudIconHtml, iconHtml } from './shop.js';
import { t, onLangChange } from '../../core/I18n.js';

export const PING_WHEEL_SIZE = 216;
export const PING_WHEEL_DEADZONE_PX = 26;
export const PING_WHEEL_CANCEL_PX = 136;
const COMPACT_CANCEL_PX = 124;
const VIEWPORT_PAD_PX = 8;
const COMPACT_WHEEL_SCALE = 0.82;
const STYLE_ID = 'bsh-pingwheel-css';

const PUSH_SVG = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true"><path d="M5 17L12 10L19 17" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" opacity="0.6"/><path d="M5 12L12 5L19 12" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="6.5" x2="12" y2="20" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';

const tr = (key, fallback) => {
  const s = t(key);
  return s && s !== key ? s : fallback;
};

const SECTORS = [
  { kind: 'danger',  pos: 'n',  labelKey: 'ping.danger',    fallback: 'PROD OUTAGE',   icon: 'pingDanger',  color: '#ff5e5e', deg0: -120, deg1: -60,  midDeg: -90 },
  { kind: 'push',    pos: 'ne', labelKey: 'ping.push',      fallback: 'PUSH / ALL-IN', icon: 'pingPush',    color: '#fb923c', deg0: -60,  deg1: 0,    midDeg: -30 },
  { kind: 'omw',     pos: 'se', labelKey: 'ping.deploying', fallback: 'DEPLOYING',     icon: 'pingOmw',     color: '#22d3ee', deg0: 0,    deg1: 60,   midDeg: 30 },
  { kind: 'assist',  pos: 's',  labelKey: 'ping.assist',    fallback: 'CODE REVIEW',   icon: 'pingAssist',  color: '#4ade80', deg0: 60,   deg1: 120,  midDeg: 90 },
  { kind: 'vision',  pos: 'sw', labelKey: 'ping.vision',    fallback: 'ENEMY VISION',  icon: 'ward',        color: '#c084fc', deg0: 120,  deg1: 180,  midDeg: 150 },
  { kind: 'missing', pos: 'nw', labelKey: 'ping.missing',   fallback: '404 MISSING',   icon: 'pingMissing', color: '#f5b841', deg0: -180, deg1: -120, midDeg: -150 },
];

const COLOR_BY_KIND = {
  default: '#38bdf8',
  danger: '#ff5e5e',
  push: '#fb923c',
  omw: '#22d3ee',
  assist: '#4ade80',
  vision: '#c084fc',
  missing: '#f5b841',
  cancel: '#ff5e5e',
};

const WIRE_FALLBACK = {
  vision: 'danger',
  push: 'assist',
};

function toWireKind(kind) {
  if (kind === 'cancel') return 'cancel';
  if (Array.isArray(PING_KINDS) && PING_KINDS.includes(kind)) return kind;
  return WIRE_FALLBACK[kind] || 'default';
}

function sectorIconHtml(iconKey, color) {
  if (iconKey === 'pingPush') return iconHtml(PUSH_SVG, 17, 'bsi-hd bsi-pingPush', color);
  return hudIconHtml(iconKey, 17, color);
}

const PINGWHEEL_CSS = `
.bsh-pingwheel {
  position: fixed;
  left: 0;
  top: 0;
  width: 216px;
  height: 216px;
  transform: translate(-50%, -50%);
  pointer-events: none;
  z-index: 95;
  user-select: none;
  -webkit-user-select: none;
  filter: drop-shadow(0 8px 24px rgba(0, 0, 0, 0.78));
}
.bsh-pingwheel[hidden] { display: none !important; }
.bsh-pingwheel.is-cancel .bsh-pw-outer {
  stroke: rgba(255, 94, 94, 0.94);
  stroke-width: 2.2;
}
.bsh-pw-svg {
  position: absolute;
  inset: 0;
  width: 216px;
  height: 216px;
  display: block;
}
.bsh-pw-wedge {
  fill: rgba(9, 17, 27, 0.86);
  stroke: rgba(72, 114, 132, 0.44);
  stroke-width: 1.25;
  transition: fill 70ms ease, stroke 70ms ease, opacity 70ms ease;
}
.bsh-pw-wedge.active {
  fill: var(--pw-fill, rgba(56, 189, 248, 0.28));
  stroke: var(--pw-col, #38bdf8);
  stroke-width: 2;
}
.bsh-pw-node {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 72px;
  text-align: center;
  transform: translate(-50%, -50%);
  opacity: 0.78;
  transition: opacity 70ms ease, transform 70ms ease;
}
.bsh-pw-node.active {
  opacity: 1;
  transform: translate(-50%, -50%) scale(1.08);
}
.bsh-pw-lbl {
  font: 800 7.8px/1.05 Consolas, "Courier New", monospace;
  letter-spacing: 0.03em;
  color: #e9f1f5;
  text-shadow: 0 1px 3px #000, 0 0 4px #000;
  white-space: nowrap;
}
.bsh-pw-node.active .bsh-pw-lbl {
  color: var(--pw-col, #ffffff);
}
.bsh-pw-center {
  position: absolute;
  left: 108px;
  top: 108px;
  width: 60px;
  height: 60px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  background: radial-gradient(circle at 50% 35%, rgba(16, 32, 46, 0.96), rgba(6, 11, 18, 0.96));
  border: 1.5px solid rgba(72, 114, 132, 0.65);
  transition: border-color 70ms ease, box-shadow 70ms ease;
}
.bsh-pw-center.active {
  border-color: #38bdf8;
  box-shadow: 0 0 12px rgba(56, 189, 248, 0.45), inset 0 0 8px rgba(56, 189, 248, 0.25);
}
.bsh-pw-clbl {
  font: 800 8px/1 Consolas, "Courier New", monospace;
  letter-spacing: 0.08em;
  color: #bfe8ff;
}
.bsh-pw-hint {
  position: absolute;
  left: 50%;
  top: calc(100% + 5px);
  transform: translateX(-50%);
  padding: 2px 7px;
  border-radius: 3px;
  background: rgba(6, 11, 18, 0.88);
  border: 1px solid rgba(72, 114, 132, 0.45);
  font: 700 8.5px/1.2 Consolas, "Courier New", monospace;
  letter-spacing: 0.06em;
  color: #8ea3b0;
  white-space: nowrap;
}
.bsh-pingwheel.is-cancel .bsh-pw-hint {
  border-color: rgba(255, 94, 94, 0.72);
  color: #ffc2c2;
  background: rgba(42, 10, 14, 0.94);
}
@media (max-width: 480px), (max-height: 460px) {
  .bsh-pingwheel {
    transform: translate(-50%, -50%) scale(0.82);
  }
}
`;

function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = PINGWHEEL_CSS;
  // Prepend so any project stylesheet overrides in hud.css / hud-lol.css take precedence cleanly.
  if (document.head && document.head.firstChild) {
    document.head.insertBefore(st, document.head.firstChild);
  } else if (document.head) {
    document.head.appendChild(st);
  }
}

function sectorPath(cx, cy, r1, r2, deg0, deg1) {
  const rad0 = (deg0 * Math.PI) / 180;
  const rad1 = (deg1 * Math.PI) / 180;
  const x0o = cx + Math.cos(rad0) * r2;
  const y0o = cy + Math.sin(rad0) * r2;
  const x1o = cx + Math.cos(rad1) * r2;
  const y1o = cy + Math.sin(rad1) * r2;
  const x1i = cx + Math.cos(rad1) * r1;
  const y1i = cy + Math.sin(rad1) * r1;
  const x0i = cx + Math.cos(rad0) * r1;
  const y0i = cy + Math.sin(rad0) * r1;
  const f = (n) => n.toFixed(2);
  return `M${f(x0o)},${f(y0o)} A${r2},${r2} 0 0 1 ${f(x1o)},${f(y1o)} L${f(x1i)},${f(y1i)} A${r1},${r1} 0 0 0 ${f(x0i)},${f(y0i)} Z`;
}

function fillTintFor(hexColor) {
  const n = parseInt(hexColor.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},0.28)`;
}

/** Pure viewport clamping & compact mobile scaling helper for Ping Wheel (headless-testable). */
export function clampPingWheelPos(sx, sy, vw = 1280, vh = 720) {
  const W = Number.isFinite(vw) && vw > 0 ? vw : 1280;
  const H = Number.isFinite(vh) && vh > 0 ? vh : 720;
  const compact = W <= 480 || H <= 460;
  const scale = compact ? COMPACT_WHEEL_SCALE : 1;
  const radius = Math.ceil((PING_WHEEL_SIZE * scale) * 0.5);
  const margin = radius + VIEWPORT_PAD_PX;
  const rawX = Number.isFinite(sx) ? sx : W * 0.5;
  const rawY = Number.isFinite(sy) ? sy : H * 0.5;
  const x = W <= margin * 2 ? Math.round(W * 0.5) : Math.round(Math.max(margin, Math.min(W - margin, rawX)));
  const y = H <= margin * 2 ? Math.round(H * 0.5) : Math.round(Math.max(margin, Math.min(H - margin, rawY)));
  return { x, y, scale, radius, margin };
}

export function resolvePingKind(dx, dy, opts = {}) {
  const allowCancel = opts && typeof opts.allowCancel === 'boolean' ? opts.allowCancel : true;
  const cancelPx = (opts && Number.isFinite(opts.cancelPx) && opts.cancelPx > 0) ? opts.cancelPx : PING_WHEEL_CANCEL_PX;
  const dist = Math.hypot(dx, dy);
  if (allowCancel && dist >= cancelPx) return 'cancel';
  if (dist < PING_WHEEL_DEADZONE_PX) return 'default';
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (deg >= -120 && deg < -60) return 'danger';
  if (deg >= -60 && deg < 0) return 'push';
  if (deg >= 0 && deg < 60) return 'omw';
  if (deg >= 60 && deg < 120) return 'assist';
  if (deg >= 120 && deg < 180) return 'vision';
  return 'missing';
}

export function createPingWheel({ root } = {}) {
  ensureStyles();
  const host = root || (typeof document !== 'undefined' ? document.body : null);
  const el = document.createElement('div');
  el.className = 'bsh-pingwheel';
  el.hidden = true;

  const cx = PING_WHEEL_SIZE / 2;
  const cy = PING_WHEEL_SIZE / 2;
  const rInner = 34;
  const rOuter = 102;
  const rNode = 69;

  const wedgesSvg = SECTORS.map((s) => {
    const d = sectorPath(cx, cy, rInner, rOuter, s.deg0, s.deg1);
    const fill = fillTintFor(s.color);
    return `<path class="bsh-pw-wedge" data-kind="${s.kind}" style="--pw-col:${s.color};--pw-fill:${fill}" d="${d}"/>`;
  }).join('');

  const divider = (deg) => {
    const rad = (deg * Math.PI) / 180;
    const x1 = (cx + Math.cos(rad) * rInner).toFixed(2);
    const y1 = (cy + Math.sin(rad) * rInner).toFixed(2);
    const x2 = (cx + Math.cos(rad) * rOuter).toFixed(2);
    const y2 = (cy + Math.sin(rad) * rOuter).toFixed(2);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(200,155,60,0.45)" stroke-width="1.2"/>`;
  };

  const nodesHtml = SECTORS.map((s) => {
    const rad = (s.midDeg * Math.PI) / 180;
    const nx = (cx + Math.cos(rad) * rNode).toFixed(1);
    const ny = (cy + Math.sin(rad) * rNode).toFixed(1);
    return `<div class="bsh-pw-node bsh-pw-${s.pos}" data-kind="${s.kind}" style="left:${nx}px;top:${ny}px;--pw-col:${s.color}">`
      + `${sectorIconHtml(s.icon, s.color)}`
      + `<span class="bsh-pw-lbl">${tr(s.labelKey, s.fallback)}</span>`
      + `</div>`;
  }).join('');

  const defaultCenterIco = hudIconHtml('pingDefault', 18, '#38bdf8');
  const cancelCenterIco = hudIconHtml('close', 18, '#ff5e5e');

  el.innerHTML =
    `<svg class="bsh-pw-svg" viewBox="0 0 ${PING_WHEEL_SIZE} ${PING_WHEEL_SIZE}" width="${PING_WHEEL_SIZE}" height="${PING_WHEEL_SIZE}" aria-hidden="true">`
    + `<circle class="bsh-pw-outer" cx="${cx}" cy="${cy}" r="${rOuter + 3}" fill="rgba(5,10,17,0.74)" stroke="rgba(200,155,60,0.68)" stroke-width="1.4"/>`
    + wedgesSvg
    + [-180, -120, -60, 0, 60, 120].map(divider).join('')
    + `<circle cx="${cx}" cy="${cy}" r="${rInner - 0.5}" fill="none" stroke="rgba(72,114,132,0.6)" stroke-width="1.2"/>`
    + `<line class="bsh-pw-ray" x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy}" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" opacity="0"/>`
    + `<circle class="bsh-pw-tip" cx="${cx}" cy="${cy}" r="3.5" fill="#38bdf8" opacity="0"/>`
    + `</svg>`
    + nodesHtml
    + `<div class="bsh-pw-center active" data-kind="default">`
    + `<span class="bsh-pw-cico">${defaultCenterIco}</span>`
    + `<span class="bsh-pw-clbl">${t('touch.ping')}</span>`
    + `</div>`
    + `<div class="bsh-pw-hint">R-CLICK / DRAG OUT: CANCEL</div>`;

  if (host) host.appendChild(el);

  const wedgeEls = {};
  const nodeEls = {};
  const lblEls = {};
  el.querySelectorAll('.bsh-pw-wedge').forEach((n) => { wedgeEls[n.dataset.kind] = n; });
  el.querySelectorAll('.bsh-pw-node').forEach((n) => {
    nodeEls[n.dataset.kind] = n;
    lblEls[n.dataset.kind] = n.querySelector('.bsh-pw-lbl');
  });
  const centerEl = el.querySelector('.bsh-pw-center');
  const centerIcoEl = el.querySelector('.bsh-pw-cico');
  const centerLblEl = el.querySelector('.bsh-pw-clbl');
  const hintEl = el.querySelector('.bsh-pw-hint');
  const rayEl = el.querySelector('.bsh-pw-ray');
  const tipEl = el.querySelector('.bsh-pw-tip');

  let openState = false;
  let disposed = false;
  let originX = 0;
  let originY = 0;
  let activeKind = 'default';
  let allowCancelOpt = true;
  let activeCancelPx = PING_WHEEL_CANCEL_PX;
  let lastCloseAt = 0;
  let lastClosePlayedClick = false;

  function syncCenterFace(isCancel) {
    if (centerIcoEl) {
      const html = isCancel ? cancelCenterIco : defaultCenterIco;
      if (centerIcoEl._h !== html) { centerIcoEl._h = html; centerIcoEl.innerHTML = html; }
    }
    if (centerLblEl) {
      const txt = isCancel ? t('touch.cancel') : t('touch.ping');
      if (centerLblEl._t !== txt) { centerLblEl._t = txt; centerLblEl.textContent = txt; }
    }
  }

  function refreshLabels() {
    for (let i = 0; i < SECTORS.length; i++) {
      const s = SECTORS[i];
      if (lblEls[s.kind]) lblEls[s.kind].textContent = tr(s.labelKey, s.fallback);
    }
    syncCenterFace(activeKind === 'cancel');
  }
  const offLang = onLangChange(refreshLabels);

  function setHighlight(kind) {
    if (kind === activeKind && openState) return;
    const prev = activeKind;
    activeKind = kind;
    if (openState && prev !== kind) {
      AudioManager.uiHover?.();
    }
    for (let i = 0; i < SECTORS.length; i++) {
      const k = SECTORS[i].kind;
      const on = k === kind;
      if (wedgeEls[k]) wedgeEls[k].classList.toggle('active', on);
      if (nodeEls[k]) nodeEls[k].classList.toggle('active', on);
    }
    const isCancel = kind === 'cancel';
    el.classList.toggle('is-cancel', isCancel);
    if (centerEl) centerEl.classList.toggle('active', kind === 'default' || isCancel);
    syncCenterFace(isCancel);
    el.dataset.kind = kind;
  }

  function updateRay(dx, dy, dist, kind) {
    if (!rayEl || !tipEl) return;
    if (dist < PING_WHEEL_DEADZONE_PX) {
      rayEl.setAttribute('opacity', '0');
      tipEl.setAttribute('opacity', '0');
      return;
    }
    const len = Math.min(rOuter - 4, dist);
    const ux = dx / dist;
    const uy = dy / dist;
    const tx = (cx + ux * len).toFixed(1);
    const ty = (cy + uy * len).toFixed(1);
    const sx = (cx + ux * (rInner - 2)).toFixed(1);
    const sy = (cy + uy * (rInner - 2)).toFixed(1);
    const col = COLOR_BY_KIND[kind] || COLOR_BY_KIND.default;
    rayEl.setAttribute('x1', sx);
    rayEl.setAttribute('y1', sy);
    rayEl.setAttribute('x2', tx);
    rayEl.setAttribute('y2', ty);
    rayEl.setAttribute('stroke', col);
    rayEl.setAttribute('opacity', '0.85');
    tipEl.setAttribute('cx', tx);
    tipEl.setAttribute('cy', ty);
    tipEl.setAttribute('fill', col);
    tipEl.setAttribute('opacity', '1');
  }

  function open(sx, sy, opts = {}) {
    if (disposed) return 'default';
    const vw = typeof innerWidth === 'number' ? innerWidth : 1280;
    const vh = typeof innerHeight === 'number' ? innerHeight : 720;
    originX = Number.isFinite(sx) ? sx : vw * 0.5;
    originY = Number.isFinite(sy) ? sy : vh * 0.5;
    allowCancelOpt = opts?.allowCancel !== false;
    const pos = clampPingWheelPos(originX, originY, vw, vh);
    activeCancelPx = (opts && Number.isFinite(opts.cancelPx) && opts.cancelPx > 0)
      ? opts.cancelPx
      : (pos.scale < 1 ? COMPACT_CANCEL_PX : PING_WHEEL_CANCEL_PX);
    el.style.left = `${pos.x}px`;
    el.style.top = `${pos.y}px`;
    el.style.transform = pos.scale < 1
      ? `translate(-50%, -50%) scale(${pos.scale})`
      : 'translate(-50%, -50%)';
    el.dataset.scale = String(pos.scale);
    if (hintEl) hintEl.hidden = !allowCancelOpt;
    openState = false;
    setHighlight('default');
    openState = true;
    updateRay(0, 0, 0, 'default');
    el.hidden = false;
    AudioManager.uiClick?.();
    return toWireKind(activeKind);
  }

  function update(sx, sy, opts = null) {
    if (disposed || !openState) return toWireKind(activeKind);
    const x = Number.isFinite(sx) ? sx : originX;
    const y = Number.isFinite(sy) ? sy : originY;
    const dx = x - originX;
    const dy = y - originY;
    const dist = Math.hypot(dx, dy);
    const ac = opts && typeof opts.allowCancel === 'boolean' ? opts.allowCancel : allowCancelOpt;
    const cpx = opts && Number.isFinite(opts.cancelPx) ? opts.cancelPx : activeCancelPx;
    const kind = resolvePingKind(dx, dy, { allowCancel: ac, cancelPx: cpx });
    setHighlight(kind);
    updateRay(dx, dy, dist, kind);
    return toWireKind(activeKind);
  }

  function getKind() {
    return toWireKind(activeKind);
  }

  function isOpen() {
    return openState;
  }

  function close(opts = null) {
    if (!openState && el.hidden) return;
    const wasCancel = activeKind === 'cancel' || !!(opts && opts.cancelled);
    openState = false;
    activeKind = 'default';
    el.classList.remove('is-cancel');
    syncCenterFace(false);
    el.hidden = true;
    updateRay(0, 0, 0, 'default');
    lastCloseAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    lastClosePlayedClick = wasCancel;
    if (wasCancel) AudioManager.uiClick?.();
  }

  // Right-click desktop cancel fallback (works cleanly alongside Input.js's capture handler without swallowing it).
  const onWinPointerDown = (ev) => {
    if (disposed || ev.button !== 2) return;
    if (openState) {
      ev.preventDefault();
      close({ cancelled: true });
    } else if (!lastClosePlayedClick) {
      const nowT = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (nowT - lastCloseAt < 18) {
        lastClosePlayedClick = true;
        AudioManager.uiClick?.();
      }
    }
  };
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('pointerdown', onWinPointerDown, true);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('pointerdown', onWinPointerDown, true);
    }
    try { offLang && offLang(); } catch (_) { /* ignore */ }
    close();
    el.remove();
  }

  return { open, update, getKind, isOpen, close, dispose };
}

export default createPingWheel;
