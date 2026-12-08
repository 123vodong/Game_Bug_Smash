// hud/pingwheel.js - Fixed-position 192px radial tactical ping wheel overlay (zero emojis).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// createPingWheel({ root }) -> { open(sx, sy), update(sx, sy), getKind(), isOpen(), close(), dispose() }
// Quadrants (26px center deadzone = 'default'):
//   North: PROD OUTAGE ('danger', #ff5e5e)
//   West:  404 MISSING ('missing', #f5b841)
//   East:  DEPLOYING   ('omw', #22d3ee)
//   South: CODE REVIEW ('assist', #4ade80)
import { hudIconHtml } from './shop.js';
import { t, onLangChange } from '../../core/I18n.js';

export const PING_WHEEL_SIZE = 192;
export const PING_WHEEL_DEADZONE_PX = 26;
const VIEWPORT_PAD_PX = 8;
const COMPACT_WHEEL_SCALE = 0.82;
const STYLE_ID = 'bsh-pingwheel-css';

const QUADRANTS = [
  { kind: 'danger',  pos: 'n', labelKey: 'ping.danger',    icon: 'pingDanger',  color: '#ff5e5e', deg0: -135, deg1: -45 },
  { kind: 'omw',     pos: 'e', labelKey: 'ping.deploying', icon: 'pingOmw',     color: '#22d3ee', deg0: -45,  deg1: 45 },
  { kind: 'assist',  pos: 's', labelKey: 'ping.assist',    icon: 'pingAssist',  color: '#4ade80', deg0: 45,   deg1: 135 },
  { kind: 'missing', pos: 'w', labelKey: 'ping.missing',   icon: 'pingMissing', color: '#f5b841', deg0: 135,  deg1: 225 },
];

const COLOR_BY_KIND = {
  default: '#38bdf8',
  danger: '#ff5e5e',
  missing: '#f5b841',
  omw: '#22d3ee',
  assist: '#4ade80',
};

const PINGWHEEL_CSS = `
.bsh-pingwheel {
  position: fixed;
  left: 0;
  top: 0;
  width: 192px;
  height: 192px;
  transform: translate(-50%, -50%);
  pointer-events: none;
  z-index: 95;
  user-select: none;
  -webkit-user-select: none;
  filter: drop-shadow(0 8px 24px rgba(0, 0, 0, 0.78));
}
.bsh-pingwheel[hidden] { display: none !important; }
.bsh-pw-svg {
  position: absolute;
  inset: 0;
  width: 192px;
  height: 192px;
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
.bsh-pw-node.bsh-pw-n { left: 96px; top: 34px; }
.bsh-pw-node.bsh-pw-s { left: 96px; top: 158px; }
.bsh-pw-node.bsh-pw-w { left: 34px; top: 96px; }
.bsh-pw-node.bsh-pw-e { left: 158px; top: 96px; }
.bsh-pw-lbl {
  font: 800 8.5px/1.05 Consolas, "Courier New", monospace;
  letter-spacing: 0.04em;
  color: #e9f1f5;
  text-shadow: 0 1px 3px #000, 0 0 4px #000;
  white-space: nowrap;
}
.bsh-pw-node.active .bsh-pw-lbl {
  color: var(--pw-col, #ffffff);
}
.bsh-pw-center {
  position: absolute;
  left: 96px;
  top: 96px;
  width: 58px;
  height: 58px;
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
  font: 800 8.5px/1 Consolas, "Courier New", monospace;
  letter-spacing: 0.08em;
  color: #bfe8ff;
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

export function resolvePingKind(dx, dy) {
  const dist = Math.hypot(dx, dy);
  if (dist < PING_WHEEL_DEADZONE_PX) return 'default';
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  if (dy < 0 && ady >= adx) return 'danger';
  if (dx > 0 && adx >= ady) return 'omw';
  if (dy > 0 && ady >= adx) return 'assist';
  return 'missing';
}

export function createPingWheel({ root } = {}) {
  ensureStyles();
  const host = root || (typeof document !== 'undefined' ? document.body : null);
  const el = document.createElement('div');
  el.className = 'bsh-pingwheel';
  el.hidden = true;

  const cx = 96;
  const cy = 96;
  const wedgesSvg = QUADRANTS.map((q) => {
    const d = sectorPath(cx, cy, 32, 91, q.deg0, q.deg1);
    const fill = fillTintFor(q.color);
    return `<path class="bsh-pw-wedge" data-kind="${q.kind}" style="--pw-col:${q.color};--pw-fill:${fill}" d="${d}"/>`;
  }).join('');

  const diag = (deg) => {
    const rad = (deg * Math.PI) / 180;
    const x1 = (cx + Math.cos(rad) * 32).toFixed(2);
    const y1 = (cy + Math.sin(rad) * 32).toFixed(2);
    const x2 = (cx + Math.cos(rad) * 91).toFixed(2);
    const y2 = (cy + Math.sin(rad) * 91).toFixed(2);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(200,155,60,0.45)" stroke-width="1.3"/>`;
  };

  const nodesHtml = QUADRANTS.map((q) => (
    `<div class="bsh-pw-node bsh-pw-${q.pos}" data-kind="${q.kind}" style="--pw-col:${q.color}">`
    + `${hudIconHtml(q.icon, 18, q.color)}`
    + `<span class="bsh-pw-lbl">${t(q.labelKey)}</span>`
    + `</div>`
  )).join('');

  el.innerHTML =
    `<svg class="bsh-pw-svg" viewBox="0 0 192 192" width="192" height="192" aria-hidden="true">`
    + `<circle cx="96" cy="96" r="93" fill="rgba(5,10,17,0.72)" stroke="rgba(200,155,60,0.68)" stroke-width="1.4"/>`
    + wedgesSvg
    + diag(-135) + diag(-45) + diag(45) + diag(135)
    + `<circle cx="96" cy="96" r="31.5" fill="none" stroke="rgba(72,114,132,0.6)" stroke-width="1.2"/>`
    + `<line class="bsh-pw-ray" x1="96" y1="96" x2="96" y2="96" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" opacity="0"/>`
    + `<circle class="bsh-pw-tip" cx="96" cy="96" r="3.5" fill="#38bdf8" opacity="0"/>`
    + `</svg>`
    + nodesHtml
    + `<div class="bsh-pw-center active" data-kind="default">`
    + `${hudIconHtml('pingDefault', 18, '#38bdf8')}`
    + `<span class="bsh-pw-clbl">${t('touch.ping')}</span>`
    + `</div>`;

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
  const centerLblEl = el.querySelector('.bsh-pw-clbl');
  const rayEl = el.querySelector('.bsh-pw-ray');
  const tipEl = el.querySelector('.bsh-pw-tip');

  function refreshLabels() {
    for (let i = 0; i < QUADRANTS.length; i++) {
      const q = QUADRANTS[i];
      if (lblEls[q.kind]) lblEls[q.kind].textContent = t(q.labelKey);
    }
    if (centerLblEl) centerLblEl.textContent = t('touch.ping');
  }
  const offLang = onLangChange(refreshLabels);

  let openState = false;
  let disposed = false;
  let originX = 0;
  let originY = 0;
  let activeKind = 'default';

  function setHighlight(kind) {
    if (kind === activeKind && openState) return;
    activeKind = kind;
    for (let i = 0; i < QUADRANTS.length; i++) {
      const k = QUADRANTS[i].kind;
      const on = k === kind;
      if (wedgeEls[k]) wedgeEls[k].classList.toggle('active', on);
      if (nodeEls[k]) nodeEls[k].classList.toggle('active', on);
    }
    if (centerEl) centerEl.classList.toggle('active', kind === 'default');
    el.dataset.kind = kind;
  }

  function updateRay(dx, dy, dist, kind) {
    if (!rayEl || !tipEl) return;
    if (dist < PING_WHEEL_DEADZONE_PX) {
      rayEl.setAttribute('opacity', '0');
      tipEl.setAttribute('opacity', '0');
      return;
    }
    const len = Math.min(86, dist);
    const ux = dx / dist;
    const uy = dy / dist;
    const tx = (cx + ux * len).toFixed(1);
    const ty = (cy + uy * len).toFixed(1);
    const sx = (cx + ux * 30).toFixed(1);
    const sy = (cy + uy * 30).toFixed(1);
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

  function open(sx, sy) {
    if (disposed) return 'default';
    const vw = typeof innerWidth === 'number' ? innerWidth : 1280;
    const vh = typeof innerHeight === 'number' ? innerHeight : 720;
    originX = Number.isFinite(sx) ? sx : vw * 0.5;
    originY = Number.isFinite(sy) ? sy : vh * 0.5;
    const pos = clampPingWheelPos(originX, originY, vw, vh);
    el.style.left = `${pos.x}px`;
    el.style.top = `${pos.y}px`;
    el.style.transform = pos.scale < 1
      ? `translate(-50%, -50%) scale(${pos.scale})`
      : 'translate(-50%, -50%)';
    el.dataset.scale = String(pos.scale);
    openState = false;
    setHighlight('default');
    openState = true;
    updateRay(0, 0, 0, 'default');
    el.hidden = false;
    return activeKind;
  }

  function update(sx, sy) {
    if (disposed || !openState) return activeKind;
    const x = Number.isFinite(sx) ? sx : originX;
    const y = Number.isFinite(sy) ? sy : originY;
    const dx = x - originX;
    const dy = y - originY;
    const dist = Math.hypot(dx, dy);
    const kind = resolvePingKind(dx, dy);
    setHighlight(kind);
    updateRay(dx, dy, dist, kind);
    return activeKind;
  }

  function getKind() {
    return activeKind;
  }

  function isOpen() {
    return openState;
  }

  function close() {
    if (!openState && el.hidden) return;
    openState = false;
    activeKind = 'default';
    el.hidden = true;
    updateRay(0, 0, 0, 'default');
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    try { offLang && offLang(); } catch (_) { /* ignore */ }
    close();
    el.remove();
  }

  return { open, update, getKind, isOpen, close, dispose };
}

export default createPingWheel;
