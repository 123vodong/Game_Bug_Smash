// Practice Ground launcher & collapsible 3D QA telemetry overlay.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { isChampionId } from '../../shared/moba/champions.js';
import { makeWorld } from '../entities/moba/world.js';
import * as Renderer from './core/Renderer.js';
import { launchOffline } from './screens/select.js';

const params = new URLSearchParams(location.search);
const picked = params.get('champ');
const champ = isChampionId(picked) ? picked : 'embedded';
const status = document.getElementById('practice-status');
const world = makeWorld({
  id: 'practice', w: 2600, h: 1900,
  fountain: { blue: { x: 260, y: 1630 }, red: { x: 2340, y: 260 } }
});

const QA_STYLE_ID = 'bs-practice-qa-style';
const QA_CSS = `
#bs-practice-qa-chip {
  position: fixed;
  right: calc(10px + env(safe-area-inset-right, 0px));
  bottom: calc(176px + env(safe-area-inset-bottom, 0px));
  z-index: 9400;
  width: 232px;
  padding: 7px 9px;
  border-radius: 5px;
  background: rgba(7, 13, 20, 0.90);
  border: 1px solid rgba(200, 155, 60, 0.72);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.62), inset 0 0 0 1px rgba(240, 213, 138, 0.08);
  color: #e6ecf4;
  font: 600 11px/1.35 Consolas, "Courier New", monospace;
  font-variant-numeric: tabular-nums;
  user-select: none;
  pointer-events: auto;
  box-sizing: border-box;
}
#bs-practice-qa-chip[hidden] { display: none !important; }
#bs-practice-qa-chip .qa-hd {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 5px;
  margin-bottom: 5px;
  border-bottom: 1px solid rgba(200, 155, 60, 0.35);
  color: #f0d58a;
  letter-spacing: 0.08em;
  font-size: 10px;
}
#bs-practice-qa-chip .qa-close {
  border: 1px solid rgba(114, 158, 182, 0.38);
  background: #0d1824;
  color: #a9bfd0;
  border-radius: 3px;
  padding: 0 5px;
  line-height: 16px;
  font: 700 10px Consolas, monospace;
  cursor: pointer;
}
#bs-practice-qa-chip .qa-close:hover { border-color: #f0d58a; color: #fff; }
#bs-practice-qa-chip .qa-grid {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 3px 10px;
  margin-bottom: 7px;
}
#bs-practice-qa-chip .qa-k { color: #8ea5b8; letter-spacing: 0.04em; }
#bs-practice-qa-chip .qa-v { text-align: right; color: #eef4fa; }
#bs-practice-qa-chip .qa-v.ok { color: #5fe07a; }
#bs-practice-qa-chip .qa-v.warn { color: #ffd23f; }
#bs-practice-qa-chip .qa-v.bad { color: #ff5e5e; }
#bs-practice-qa-chip .qa-acts {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
#bs-practice-qa-chip .qa-tbtn {
  width: 100%;
  padding: 4px 7px;
  border-radius: 3px;
  border: 1px solid rgba(114, 158, 182, 0.42);
  background: #0c1724;
  color: #cfe0ec;
  font: 700 10.5px/1.2 Consolas, "Courier New", monospace;
  letter-spacing: 0.04em;
  text-align: left;
  cursor: pointer;
}
#bs-practice-qa-chip .qa-tbtn:hover { border-color: #0ac8b9; color: #fff; }
#bs-practice-qa-chip .qa-tbtn.on {
  border-color: #f0d58a;
  background: rgba(62, 51, 24, 0.85);
  color: #fff3c4;
}
#bs-practice-qa-fallback {
  position: fixed;
  top: calc(44px + env(safe-area-inset-top, 0px));
  right: calc(10px + env(safe-area-inset-right, 0px));
  z-index: 9400;
  padding: 4px 8px;
  border-radius: 4px;
  border: 1px solid #0ac8b9;
  background: rgba(7, 13, 20, 0.9);
  color: #7fe7de;
  font: 700 11px Consolas, monospace;
  cursor: pointer;
}
@media (max-width: 900px), (pointer: coarse) {
  #bs-practice-qa-chip {
    top: calc(56px + env(safe-area-inset-top, 0px));
    bottom: auto;
  }
}
`;

let disposeQaOverlay = null;
let statusTimer = 0;

function formatCount(n) {
  if (!Number.isFinite(n)) return '--';
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(Math.round(n));
}

function ensureQaStyle() {
  if (document.getElementById(QA_STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = QA_STYLE_ID;
  st.textContent = QA_CSS;
  document.head.appendChild(st);
}

function mountPracticeQa(handle) {
  if (disposeQaOverlay) {
    try { disposeQaOverlay(); } catch (_) { /* ignore */ }
    disposeQaOverlay = null;
  }
  const renderer = handle && handle.renderer;
  if (!renderer) return;

  ensureQaStyle();

  let disposed = false;
  let open = false;
  let silhouetteOn = false;
  let reducedMotionOn = false;
  let fogOverride = null; // null = AUTO, true = ON, false = OFF
  try {
    const qFow = params.get('fow');
    if (qFow === '1' || qFow === 'true') fogOverride = true;
    else if (qFow === '0' || qFow === 'false') fogOverride = false;
  } catch (_) { /* ignore */ }
  try {
    const p = renderer.fxDebug && renderer.fxDebug.pipeline;
    if (p && typeof p.reducedMotion === 'boolean') {
      reducedMotionOn = p.reducedMotion;
    } else if (typeof window !== 'undefined' && window.matchMedia) {
      reducedMotionOn = !!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch (_) { /* ignore */ }

  let silMat = null;
  let silBg = null;
  let prevOverride = null;
  let prevBg = null;

  const chip = document.createElement('aside');
  chip.id = 'bs-practice-qa-chip';
  chip.setAttribute('aria-label', '3D QA Telemetry');
  chip.hidden = true;
  chip.innerHTML =
    '<div class="qa-hd"><span>3D QA TELEMETRY</span><button type="button" class="qa-close" title="Collapse QA panel">x</button></div>'
    + '<div class="qa-grid">'
    + '<span class="qa-k">FPS</span><span class="qa-v" data-q="fps">--</span>'
    + '<span class="qa-k">CALLS</span><span class="qa-v" data-q="calls">--</span>'
    + '<span class="qa-k">TRIS</span><span class="qa-v" data-q="tris">--</span>'
    + '<span class="qa-k">GEO / TEX</span><span class="qa-v" data-q="mem">--</span>'
    + '<span class="qa-k">QUALITY</span><span class="qa-v" data-q="tier">--</span>'
    + '</div>'
    + '<div class="qa-acts">'
    + '<button type="button" class="qa-tbtn" data-qa="sil">SILHOUETTE: OFF</button>'
    + '<button type="button" class="qa-tbtn" data-qa="rm">REDUCED MOTION: OFF</button>'
    + '<button type="button" class="qa-tbtn" data-qa="fog">FOG: AUTO</button>'
    + '</div>';
  document.body.appendChild(chip);

  const vFps = chip.querySelector('[data-q="fps"]');
  const vCalls = chip.querySelector('[data-q="calls"]');
  const vTris = chip.querySelector('[data-q="tris"]');
  const vMem = chip.querySelector('[data-q="mem"]');
  const vTier = chip.querySelector('[data-q="tier"]');
  const btnClose = chip.querySelector('.qa-close');
  const btnSil = chip.querySelector('[data-qa="sil"]');
  const btnRm = chip.querySelector('[data-qa="rm"]');
  const btnFog = chip.querySelector('[data-qa="fog"]');

  // Place compact zero-emoji QA button inside the Practice toolbar (.bsx-sbx-row) when available
  const toolbarRow = document.querySelector('#bsh-root .bsx-sbx .bsx-sbx-row');
  let toggleBtn = null;
  if (toolbarRow) {
    toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'bsh-btn bsx-sb';
    toggleBtn.dataset.qaToggle = '1';
    toggleBtn.style.setProperty('--c', '#0ac8b9');
    toggleBtn.textContent = 'QA';
    toolbarRow.appendChild(toggleBtn);
  } else {
    toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.id = 'bs-practice-qa-fallback';
    toggleBtn.textContent = 'QA';
    document.body.appendChild(toggleBtn);
  }

  function applySilhouette(next) {
    const scene = renderer.scene;
    if (!scene) return;
    if (next === silhouetteOn) return;
    if (next) {
      if (!silMat) {
        silMat = new THREE.MeshBasicMaterial({ color: 0x090d14, fog: false, toneMapped: false });
      }
      if (!silBg) {
        silBg = new THREE.Color(0xdce4ee);
      }
      prevOverride = scene.overrideMaterial;
      prevBg = scene.background;
      scene.overrideMaterial = silMat;
      scene.background = silBg;
      silhouetteOn = true;
    } else {
      scene.overrideMaterial = prevOverride;
      scene.background = prevBg;
      prevOverride = null;
      prevBg = null;
      silhouetteOn = false;
    }
    syncButtons();
  }

  function applyReducedMotion(next) {
    reducedMotionOn = !!next;
    try { renderer.fxDebug?.setReducedMotion?.(reducedMotionOn); } catch (_) { /* ignore */ }
    try { renderer.modules?.cam?.setReducedMotion?.(reducedMotionOn); } catch (_) { /* ignore */ }
    try { renderer.modules?.world?.setReducedMotion?.(reducedMotionOn); } catch (_) { /* ignore */ }
    syncButtons();
  }

  function applyFogOfWar(next) {
    fogOverride = next === true ? true : (next === false ? false : null);
    try {
      if (renderer.fxDebug && typeof renderer.fxDebug.setFogOfWar === 'function') {
        renderer.fxDebug.setFogOfWar(fogOverride);
      } else if (renderer.modules && renderer.modules.world && typeof renderer.modules.world.setFogOfWar === 'function') {
        renderer.modules.world.setFogOfWar(fogOverride);
      }
    } catch (_) { /* ignore */ }
    syncButtons();
  }

  function syncButtons() {
    if (toggleBtn) {
      toggleBtn.textContent = open ? 'QA: ON' : 'QA';
      toggleBtn.classList.toggle('on', open);
    }
    btnSil.textContent = `SILHOUETTE: ${silhouetteOn ? 'ON' : 'OFF'}`;
    btnSil.classList.toggle('on', silhouetteOn);
    btnRm.textContent = `REDUCED MOTION: ${reducedMotionOn ? 'ON' : 'OFF'}`;
    btnRm.classList.toggle('on', reducedMotionOn);
    const fogLabel = fogOverride === true ? 'ON' : (fogOverride === false ? 'OFF' : 'AUTO');
    btnFog.textContent = `FOG: ${fogLabel}`;
    btnFog.classList.toggle('on', fogOverride === true);
  }

  let rafId = 0;
  let winStart = 0;
  let lastNow = 0;
  let frames = 0;
  let dtSum = 0;

  function setVal(el, text, cls) {
    if (el.textContent !== text) el.textContent = text;
    const nextCls = cls ? `qa-v ${cls}` : 'qa-v';
    if (el.className !== nextCls) el.className = nextCls;
  }

  function sampleTelemetry(fps, avgMs) {
    const info = renderer.info;
    const render = info && info.render;
    const memory = info && info.memory;
    const calls = render ? render.calls : NaN;
    const tris = render ? render.triangles : NaN;
    const geos = memory ? memory.geometries : NaN;
    const texs = memory ? memory.textures : NaN;
    const level = (renderer.quality && renderer.quality.level) ? String(renderer.quality.level).toUpperCase() : 'N/A';
    const pipe = renderer.fxDebug && renderer.fxDebug.pipeline;
    const flags = pipe ? `${pipe.depthEnabled ? ' D' : ''}${pipe.bloomEnabled ? ' B' : ''}` : '';

    if (Number.isFinite(fps)) {
      const fpsCls = fps >= 55 ? 'ok' : fps >= 30 ? 'warn' : 'bad';
      setVal(vFps, `${fps} (${avgMs.toFixed(1)}ms)`, fpsCls);
    }
    if (Number.isFinite(calls)) {
      const callCls = calls <= 120 ? 'ok' : calls <= 180 ? 'warn' : 'bad';
      setVal(vCalls, String(calls), callCls);
    } else {
      setVal(vCalls, '--', '');
    }
    if (Number.isFinite(tris)) {
      const triCls = tris <= 150000 ? 'ok' : tris <= 220000 ? 'warn' : 'bad';
      setVal(vTris, formatCount(tris), triCls);
    } else {
      setVal(vTris, '--', '');
    }
    if (Number.isFinite(geos) && Number.isFinite(texs)) {
      setVal(vMem, `${geos} / ${texs}`, '');
    } else {
      setVal(vMem, '--', '');
    }
    setVal(vTier, `${level}${flags}`, '');
  }

  function tickQa(now) {
    if (disposed || !open) { rafId = 0; return; }
    rafId = requestAnimationFrame(tickQa);
    const dt = lastNow ? now - lastNow : 0;
    lastNow = now;
    if (dt > 0 && dt < 1000) {
      frames++;
      dtSum += dt;
    } else if (dt >= 1000) {
      frames = 0;
      dtSum = 0;
      winStart = now;
    }
    const elapsed = now - winStart;
    if (elapsed >= 250) {
      const fps = elapsed > 0 ? Math.round((frames * 1000) / elapsed) : 0;
      const avgMs = frames > 0 ? dtSum / frames : 0;
      sampleTelemetry(fps, avgMs);
      frames = 0;
      dtSum = 0;
      winStart = now;
    }
  }

  function setOpen(next) {
    open = !!next;
    chip.hidden = !open;
    syncButtons();
    if (open) {
      frames = 0;
      dtSum = 0;
      winStart = performance.now();
      lastNow = winStart;
      sampleTelemetry(NaN, 0);
      if (!rafId) rafId = requestAnimationFrame(tickQa);
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  const onToggle = (e) => {
    e.stopPropagation();
    setOpen(!open);
  };
  const onClose = (e) => {
    e.stopPropagation();
    setOpen(false);
  };
  const onSil = (e) => {
    e.stopPropagation();
    applySilhouette(!silhouetteOn);
  };
  const onRm = (e) => {
    e.stopPropagation();
    applyReducedMotion(!reducedMotionOn);
  };
  const onFog = (e) => {
    e.stopPropagation();
    const next = fogOverride === null ? true : (fogOverride === true ? false : null);
    applyFogOfWar(next);
  };

  toggleBtn.addEventListener('click', onToggle);
  btnClose.addEventListener('click', onClose);
  btnSil.addEventListener('click', onSil);
  btnRm.addEventListener('click', onRm);
  btnFog.addEventListener('click', onFog);
  syncButtons();

  disposeQaOverlay = () => {
    if (disposed) return;
    disposed = true;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (silhouetteOn) applySilhouette(false);
    if (silMat) { try { silMat.dispose(); } catch (_) { /* ignore */ } silMat = null; }
    silBg = null;
    toggleBtn.removeEventListener('click', onToggle);
    btnClose.removeEventListener('click', onClose);
    btnSil.removeEventListener('click', onSil);
    btnRm.removeEventListener('click', onRm);
    btnFog.removeEventListener('click', onFog);
    toggleBtn.remove();
    chip.remove();
  };
}

async function play() {
  if (statusTimer) { clearTimeout(statusTimer); statusTimer = 0; }
  if (disposeQaOverlay) {
    try { disposeQaOverlay(); } catch (_) { /* ignore */ }
    disposeQaOverlay = null;
  }
  if (status) {
    status.hidden = false;
    status.textContent = 'Opening Practice Ground...';
  }
  const handle = await launchOffline({
    champ, name: params.get('name') || 'Tester', sandbox: true, world, practiceGround: true
  }, { Renderer }, play, {
    onPlayAgain: play,
    onExit: () => {
      if (disposeQaOverlay) { try { disposeQaOverlay(); } catch (_) { /* ignore */ } disposeQaOverlay = null; }
      location.href = new URL('../../index.html', import.meta.url).href;
    }
  });
  handle.source.send('startNow');
  await handle.renderer.ready;
  mountPracticeQa(handle);
  if (status) {
    status.textContent = 'Right-click to move or attack · Aim cursor and press Q W E R';
    statusTimer = setTimeout(() => { status.hidden = true; }, 6500);
  }
}

play().catch(error => {
  if (status) status.textContent = 'Failed to open Practice Ground: ' + error.message;
  console.error(error);
});
