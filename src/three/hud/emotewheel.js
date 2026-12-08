// src/three/hud/emotewheel.js - Fixed-position 204px 5-sticker radial Office Emote Wheel (zero raw emojis).
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
//
// createEmoteWheel({ root }) -> { open(sx, sy, opts), update(sx, sy, opts), setMasteryLevel(lv), getKind(), isOpen(), close(), dispose() }
// Slots (28px center deadzone = 'mastery', 128px outer ring = 'cancel' when allowCancel is true):
//   Center: MASTERY     ('mastery', tier-scaled crest Lv 1-7)
//   North:  LGTM        ('lgtm',    #4ade80 emerald approval check stamp)
//   East:   SHIP IT     ('shipit',  #22d3ee cyan deploy rocket/arrow)
//   South:  NEED COFFEE ('coffee',  #f59e0b amber steaming mug)
//   West:   HOTFIX      ('hotfix',  #ff4757 crimson fire-wrench)
import { masteryCrestSvg } from './select-icons.js';
import { t, onLangChange } from '../../core/I18n.js';

export const EMOTE_WHEEL_SIZE = 204;
export const EMOTE_WHEEL_DEADZONE_PX = 28;
export const EMOTE_TOUCH_CANCEL_PX = 128;

const VIEWPORT_PAD_PX = 8;
const COMPACT_WHEEL_SCALE = 0.82;
const STYLE_ID = 'bsh-emotewheel-css';

// Bespoke zero-emoji inline 24x24 vector icons for the 4 outer office stickers.
const EMOTE_SVG = {
  lgtm:
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">' +
    '<rect x="3" y="3" width="18" height="18" rx="4" fill="#062818" stroke="#4ade80" stroke-width="1.8"/>' +
    '<rect x="5.4" y="5.4" width="13.2" height="13.2" rx="2.4" stroke="#86efac" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="2.5 1.8"/>' +
    '<path d="M7.4 12.6L10.6 15.8L17 8.8" stroke="#4ade80" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M7.4 12.6L10.6 15.8L17 8.8" stroke="#dcfce7" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>',
  shipit:
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">' +
    '<path d="M14.5 4.2C17.8 4 19.8 5.2 20 8.5C18.2 11.4 15.6 13.8 12.4 15.4L8.6 11.6C10.2 8.4 12.6 5.8 14.5 4.2Z" fill="#0c3648" stroke="#22d3ee" stroke-width="1.7" stroke-linejoin="round"/>' +
    '<circle cx="15" cy="9" r="1.9" fill="#e0f2fe" stroke="#22d3ee" stroke-width="1"/>' +
    '<path d="M9.6 10.6L5.8 10.8L4.6 13.6L8.2 13.6M13.4 14.4L13.2 18.2L10.4 19.4L10.4 15.8" stroke="#22d3ee" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M8.8 15.2L4.4 19.6M7 13.6L4.6 16M10.4 17L8 19.4" stroke="#fde047" stroke-width="1.7" stroke-linecap="round"/>' +
    '</svg>',
  coffee:
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">' +
    '<path d="M4.6 9.6H15.4V16.2C15.4 18.4 13.6 20 11.4 20H8.6C6.4 20 4.6 18.4 4.6 16.2V9.6Z" fill="#2c1705" stroke="#f59e0b" stroke-width="1.8" stroke-linejoin="round"/>' +
    '<path d="M15.4 11.2H17.6C19.1 11.2 20.2 12.3 20.2 13.7C20.2 15.1 19.1 16.2 17.6 16.2H15.4" stroke="#f59e0b" stroke-width="1.7"/>' +
    '<path d="M7.6 6.8C7.2 5.4 8.4 4.6 8.2 3.2M10.8 6.8C10.4 5.4 11.6 4.6 11.4 3.2M13.6 7C13.3 5.8 14.3 5.1 14.1 4" stroke="#fde68a" stroke-width="1.5" stroke-linecap="round"/>' +
    '<path d="M6.8 12.4H13.2" stroke="#fbbf24" stroke-opacity="0.7" stroke-width="1.4" stroke-linecap="round"/>' +
    '</svg>',
  hotfix:
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">' +
    '<path d="M12.2 2.8C14.8 5.4 17.6 7.4 17.6 11.8C17.6 15.2 15.1 17.8 12 17.8C8.9 17.8 6.4 15.2 6.4 11.8C6.4 9.6 7.4 7.8 8.8 6.4C8.8 8 9.6 8.8 10.6 8.8C10.2 6.6 11 4.6 12.2 2.8Z" fill="#3a0a12" stroke="#ff4757" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M16.2 8.2L9.2 15.2M15 6.4C16.2 6 17.6 6.5 18.2 7.6C18.8 8.7 18.4 10.1 17.4 10.8L15.6 9.8L15 6.4Z" stroke="#fef08a" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M9.6 14.8L6.2 18.2C5.6 18.8 5.6 19.7 6.2 20.2C6.8 20.8 7.7 20.8 8.2 20.2L11.6 16.8" stroke="#fca5a5" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>',
};

const SECTORS = [
  { kind: 'lgtm',   pos: 'n', labelKey: 'emote.lgtm',   color: '#4ade80', deg0: -135, deg1: -45 },
  { kind: 'shipit', pos: 'e', labelKey: 'emote.shipit', color: '#22d3ee', deg0: -45,  deg1: 45 },
  { kind: 'coffee', pos: 's', labelKey: 'emote.coffee', color: '#f59e0b', deg0: 45,   deg1: 135 },
  { kind: 'hotfix', pos: 'w', labelKey: 'emote.hotfix', color: '#ff4757', deg0: 135,  deg1: 225 },
];

const COLOR_BY_KIND = {
  mastery: '#f0d58a',
  lgtm: '#4ade80',
  shipit: '#22d3ee',
  coffee: '#f59e0b',
  hotfix: '#ff4757',
  cancel: '#ff5e5e',
};

const EMOTEWHEEL_CSS = `
.bsh-emotewheel {
  position: fixed;
  left: 0;
  top: 0;
  width: 204px;
  height: 204px;
  transform: translate(-50%, -50%);
  pointer-events: none;
  z-index: 96;
  user-select: none;
  -webkit-user-select: none;
  filter: drop-shadow(0 8px 26px rgba(0, 0, 0, 0.82));
}
.bsh-emotewheel[hidden] { display: none !important; }
.bsh-emotewheel.is-cancel .bsh-ew-outer {
  stroke: rgba(255, 94, 94, 0.92);
  stroke-width: 2.2;
}
.bsh-ew-svg {
  position: absolute;
  inset: 0;
  width: 204px;
  height: 204px;
  display: block;
}
.bsh-ew-wedge {
  fill: rgba(9, 17, 27, 0.88);
  stroke: rgba(72, 114, 132, 0.44);
  stroke-width: 1.25;
  transition: fill 70ms ease, stroke 70ms ease, opacity 70ms ease;
}
.bsh-ew-wedge.active {
  fill: var(--ew-fill, rgba(240, 213, 138, 0.28));
  stroke: var(--ew-col, #f0d58a);
  stroke-width: 2.1;
}
.bsh-ew-node {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 78px;
  text-align: center;
  transform: translate(-50%, -50%);
  opacity: 0.78;
  transition: opacity 70ms ease, transform 70ms ease;
}
.bsh-ew-node.active {
  opacity: 1;
  transform: translate(-50%, -50%) scale(1.1);
}
.bsh-ew-node.bsh-ew-n { left: 102px; top: 36px; }
.bsh-ew-node.bsh-ew-s { left: 102px; top: 168px; }
.bsh-ew-node.bsh-ew-w { left: 36px; top: 102px; }
.bsh-ew-node.bsh-ew-e { left: 168px; top: 102px; }
.bsh-ew-lbl {
  font: 800 8px/1.05 Consolas, "Courier New", monospace;
  letter-spacing: 0.04em;
  color: #e9f1f5;
  text-shadow: 0 1px 3px #000, 0 0 4px #000;
  white-space: nowrap;
}
.bsh-ew-node.active .bsh-ew-lbl {
  color: var(--ew-col, #ffffff);
}
.bsh-ew-center {
  position: absolute;
  left: 102px;
  top: 102px;
  width: 64px;
  height: 64px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  background: radial-gradient(circle at 50% 35%, rgba(22, 34, 52, 0.96), rgba(6, 11, 18, 0.96));
  border: 1.6px solid rgba(200, 155, 60, 0.62);
  transition: border-color 70ms ease, box-shadow 70ms ease, transform 70ms ease;
}
.bsh-ew-center.active {
  border-color: #f0d58a;
  box-shadow: 0 0 14px rgba(240, 213, 138, 0.48), inset 0 0 8px rgba(240, 213, 138, 0.25);
  transform: translate(-50%, -50%) scale(1.06);
}
.bsh-ew-clbl {
  font: 800 7.5px/1 Consolas, "Courier New", monospace;
  letter-spacing: 0.08em;
  color: #f0d58a;
}
.bsh-ew-ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 0;
}
@media (max-width: 480px), (max-height: 460px) {
  .bsh-emotewheel {
    transform: translate(-50%, -50%) scale(0.82);
  }
}
`;

function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = EMOTEWHEEL_CSS;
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

/** Pure viewport clamping & compact mobile scaling helper for Emote Wheel (headless-testable). */
export function clampEmoteWheelPos(sx, sy, vw = 1280, vh = 720) {
  const W = Number.isFinite(vw) && vw > 0 ? vw : 1280;
  const H = Number.isFinite(vh) && vh > 0 ? vh : 720;
  const compact = W <= 480 || H <= 460;
  const scale = compact ? COMPACT_WHEEL_SCALE : 1;
  const radius = Math.ceil((EMOTE_WHEEL_SIZE * scale) * 0.5);
  const margin = radius + VIEWPORT_PAD_PX;
  const rawX = Number.isFinite(sx) ? sx : W * 0.5;
  const rawY = Number.isFinite(sy) ? sy : H * 0.5;
  const x = W <= margin * 2 ? Math.round(W * 0.5) : Math.round(Math.max(margin, Math.min(W - margin, rawX)));
  const y = H <= margin * 2 ? Math.round(H * 0.5) : Math.round(Math.max(margin, Math.min(H - margin, rawY)));
  return { x, y, scale, radius, margin };
}

/** Pure directional resolver for the 5-sticker radial Emote Wheel (headless-testable). */
export function resolveEmoteKind(dx, dy, { allowCancel = false } = {}) {
  const dist = Math.hypot(dx, dy);
  if (allowCancel && dist >= EMOTE_TOUCH_CANCEL_PX) return 'cancel';
  if (dist < EMOTE_WHEEL_DEADZONE_PX) return 'mastery';
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  if (dy < 0 && ady >= adx) return 'lgtm';
  if (dx > 0 && adx >= ady) return 'shipit';
  if (dy > 0 && ady >= adx) return 'coffee';
  return 'hotfix';
}

export function createEmoteWheel({ root } = {}) {
  ensureStyles();
  const host = root || (typeof document !== 'undefined' ? document.body : null);
  const el = document.createElement('div');
  el.className = 'bsh-emotewheel';
  el.hidden = true;

  const cx = EMOTE_WHEEL_SIZE / 2;
  const cy = EMOTE_WHEEL_SIZE / 2;
  const wedgesSvg = SECTORS.map((s) => {
    const d = sectorPath(cx, cy, 34, 96, s.deg0, s.deg1);
    const fill = fillTintFor(s.color);
    return `<path class="bsh-ew-wedge" data-kind="${s.kind}" style="--ew-col:${s.color};--ew-fill:${fill}" d="${d}"/>`;
  }).join('');

  const diag = (deg) => {
    const rad = (deg * Math.PI) / 180;
    const x1 = (cx + Math.cos(rad) * 34).toFixed(2);
    const y1 = (cy + Math.sin(rad) * 34).toFixed(2);
    const x2 = (cx + Math.cos(rad) * 96).toFixed(2);
    const y2 = (cy + Math.sin(rad) * 96).toFixed(2);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(200,155,60,0.45)" stroke-width="1.3"/>`;
  };

  const nodesHtml = SECTORS.map((s) => (
    `<div class="bsh-ew-node bsh-ew-${s.pos}" data-kind="${s.kind}" style="--ew-col:${s.color}">`
    + `<span class="bsh-ew-ico">${EMOTE_SVG[s.kind]}</span>`
    + `<span class="bsh-ew-lbl">${t(s.labelKey)}</span>`
    + `</div>`
  )).join('');

  let masteryLevel = 1;

  el.innerHTML =
    `<svg class="bsh-ew-svg" viewBox="0 0 ${EMOTE_WHEEL_SIZE} ${EMOTE_WHEEL_SIZE}" width="${EMOTE_WHEEL_SIZE}" height="${EMOTE_WHEEL_SIZE}" aria-hidden="true">`
    + `<circle class="bsh-ew-outer" cx="${cx}" cy="${cy}" r="98" fill="rgba(5,10,17,0.74)" stroke="rgba(200,155,60,0.68)" stroke-width="1.4"/>`
    + wedgesSvg
    + diag(-135) + diag(-45) + diag(45) + diag(135)
    + `<circle cx="${cx}" cy="${cy}" r="33.5" fill="none" stroke="rgba(72,114,132,0.6)" stroke-width="1.2"/>`
    + `<line class="bsh-ew-ray" x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy}" stroke="#f0d58a" stroke-width="2" stroke-linecap="round" opacity="0"/>`
    + `<circle class="bsh-ew-tip" cx="${cx}" cy="${cy}" r="3.5" fill="#f0d58a" opacity="0"/>`
    + `</svg>`
    + nodesHtml
    + `<div class="bsh-ew-center active" data-kind="mastery">`
    + `<span class="bsh-ew-ico bsh-ew-mcrest">${masteryCrestSvg(masteryLevel, 24)}</span>`
    + `<span class="bsh-ew-clbl">${t('emote.mastery')}</span>`
    + `</div>`;

  if (host) host.appendChild(el);

  const wedgeEls = {};
  const nodeEls = {};
  const lblEls = {};
  el.querySelectorAll('.bsh-ew-wedge').forEach((n) => { wedgeEls[n.dataset.kind] = n; });
  el.querySelectorAll('.bsh-ew-node').forEach((n) => {
    nodeEls[n.dataset.kind] = n;
    lblEls[n.dataset.kind] = n.querySelector('.bsh-ew-lbl');
  });
  const centerEl = el.querySelector('.bsh-ew-center');
  const centerLblEl = el.querySelector('.bsh-ew-clbl');
  const crestEl = el.querySelector('.bsh-ew-mcrest');
  const rayEl = el.querySelector('.bsh-ew-ray');
  const tipEl = el.querySelector('.bsh-ew-tip');

  function refreshLabels() {
    for (let i = 0; i < SECTORS.length; i++) {
      const s = SECTORS[i];
      if (lblEls[s.kind]) lblEls[s.kind].textContent = t(s.labelKey);
    }
    if (centerLblEl) centerLblEl.textContent = t('emote.mastery');
  }
  const offLang = onLangChange(refreshLabels);

  let openState = false;
  let disposed = false;
  let originX = 0;
  let originY = 0;
  let activeKind = 'mastery';
  let cancelAllowed = false;

  function setMasteryLevel(lv) {
    const next = Math.max(1, Math.min(7, Math.floor(Number(lv) || 1)));
    if (next === masteryLevel) return;
    masteryLevel = next;
    if (crestEl) crestEl.innerHTML = masteryCrestSvg(masteryLevel, 24);
  }

  function setHighlight(kind) {
    if (kind === activeKind && openState) return;
    activeKind = kind;
    for (let i = 0; i < SECTORS.length; i++) {
      const k = SECTORS[i].kind;
      const on = k === kind;
      if (wedgeEls[k]) wedgeEls[k].classList.toggle('active', on);
      if (nodeEls[k]) nodeEls[k].classList.toggle('active', on);
    }
    if (centerEl) centerEl.classList.toggle('active', kind === 'mastery');
    el.classList.toggle('is-cancel', kind === 'cancel');
    el.dataset.kind = kind;
  }

  function updateRay(dx, dy, dist, kind) {
    if (!rayEl || !tipEl) return;
    if (dist < EMOTE_WHEEL_DEADZONE_PX) {
      rayEl.setAttribute('opacity', '0');
      tipEl.setAttribute('opacity', '0');
      return;
    }
    const len = Math.min(91, dist);
    const ux = dx / dist;
    const uy = dy / dist;
    const tx = (cx + ux * len).toFixed(1);
    const ty = (cy + uy * len).toFixed(1);
    const sx = (cx + ux * 32).toFixed(1);
    const sy = (cy + uy * 32).toFixed(1);
    const col = COLOR_BY_KIND[kind] || COLOR_BY_KIND.mastery;
    rayEl.setAttribute('x1', sx);
    rayEl.setAttribute('y1', sy);
    rayEl.setAttribute('x2', tx);
    rayEl.setAttribute('y2', ty);
    rayEl.setAttribute('stroke', col);
    rayEl.setAttribute('opacity', '0.88');
    tipEl.setAttribute('cx', tx);
    tipEl.setAttribute('cy', ty);
    tipEl.setAttribute('fill', col);
    tipEl.setAttribute('opacity', '1');
  }

  function open(sx, sy, opts = null) {
    if (disposed) return 'mastery';
    const vw = typeof innerWidth === 'number' ? innerWidth : 1280;
    const vh = typeof innerHeight === 'number' ? innerHeight : 720;
    originX = Number.isFinite(sx) ? sx : vw * 0.5;
    originY = Number.isFinite(sy) ? sy : vh * 0.5;
    cancelAllowed = !!(opts && opts.allowCancel);
    const pos = clampEmoteWheelPos(originX, originY, vw, vh);
    el.style.left = `${pos.x}px`;
    el.style.top = `${pos.y}px`;
    el.style.transform = pos.scale < 1
      ? `translate(-50%, -50%) scale(${pos.scale})`
      : 'translate(-50%, -50%)';
    el.dataset.scale = String(pos.scale);
    openState = false;
    setHighlight('mastery');
    openState = true;
    updateRay(0, 0, 0, 'mastery');
    el.hidden = false;
    return activeKind;
  }

  function update(sx, sy, opts = null) {
    if (disposed || !openState) return activeKind;
    const x = Number.isFinite(sx) ? sx : originX;
    const y = Number.isFinite(sy) ? sy : originY;
    const dx = x - originX;
    const dy = y - originY;
    const dist = Math.hypot(dx, dy);
    const allowCancel = opts && opts.allowCancel !== undefined ? !!opts.allowCancel : cancelAllowed;
    const kind = resolveEmoteKind(dx, dy, { allowCancel });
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
    cancelAllowed = false;
    activeKind = 'mastery';
    el.classList.remove('is-cancel');
    el.hidden = true;
    updateRay(0, 0, 0, 'mastery');
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    try { offLang && offLang(); } catch (_) { /* ignore */ }
    close();
    el.remove();
  }

  return { open, update, setMasteryLevel, getKind, isOpen, close, dispose };
}

export default createEmoteWheel;
