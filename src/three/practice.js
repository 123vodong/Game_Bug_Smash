// Practice Ground launcher, Practice Tool 2.0 controls, Combat Telemetry / DPS Meter, & 3D QA overlay.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { isChampionId } from '../../shared/moba/champions.js';
import { makeWorld } from '../entities/moba/world.js';
import * as Renderer from './core/Renderer.js';
import { launchOffline } from './screens/select.js';
import { t, onLangChange } from '../core/I18n.js';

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
  top: calc(56px + env(safe-area-inset-top, 0px));
  bottom: auto;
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
#bs-dps-meter {
  position: fixed;
  right: calc(10px + env(safe-area-inset-right, 0px));
  bottom: calc(188px + env(safe-area-inset-bottom, 0px));
  left: auto;
  z-index: 9380;
  width: 232px;
  padding: 8px 10px;
  border-radius: 5px;
  background: rgba(7, 13, 20, 0.92);
  border: 1px solid rgba(200, 155, 60, 0.72);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.62), inset 0 0 0 1px rgba(240, 213, 138, 0.08);
  color: #e6ecf4;
  font: 600 11px/1.3 Consolas, "Courier New", monospace;
  font-variant-numeric: tabular-nums;
  user-select: none;
  pointer-events: auto;
  box-sizing: border-box;
}
#bs-dps-meter[hidden],
body.bsx-shop-open #bs-dps-meter,
body.bsx-shop-open #bs-practice-qa-chip,
body.bsx-shop-open #bs-practice-qa-fallback { display: none !important; }
#bs-dps-meter .dps-hd {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding-bottom: 5px;
  margin-bottom: 6px;
  border-bottom: 1px solid rgba(200, 155, 60, 0.35);
  color: #f0d58a;
  letter-spacing: 0.08em;
  font-size: 10px;
}
#bs-dps-meter .dps-hacts { display: inline-flex; gap: 4px; }
#bs-dps-meter .dps-hbtn {
  border: 1px solid rgba(114, 158, 182, 0.42);
  background: #0d1824;
  color: #b7ccd9;
  border-radius: 3px;
  padding: 1px 6px;
  font: 700 9.5px/1.3 Consolas, monospace;
  letter-spacing: 0.04em;
  cursor: pointer;
}
#bs-dps-meter .dps-hbtn:hover { border-color: #f0d58a; color: #fff; }
#bs-dps-meter .dps-kpi {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-bottom: 6px;
}
#bs-dps-meter .dps-card {
  padding: 4px 6px;
  border-radius: 3px;
  background: rgba(12, 23, 36, 0.85);
  border: 1px solid rgba(72, 114, 132, 0.34);
}
#bs-dps-meter .dps-lbl { display: block; font-size: 9px; color: #8ea5b8; letter-spacing: 0.06em; }
#bs-dps-meter .dps-big { display: block; font-size: 15px; font-weight: 800; color: #5fe07a; line-height: 1.2; }
#bs-dps-meter .dps-big.peak { color: #f5b841; }
#bs-dps-meter .dps-sub {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 8px;
  margin-bottom: 6px;
  font-size: 10.5px;
}
#bs-dps-meter .dps-v { display: block; font-weight: 700; color: #eef4fa; }
#bs-dps-meter .dps-tag { font-size: 9px; margin-left: 3px; opacity: 0.85; }
#bs-dps-meter .dps-mix {
  display: flex;
  width: 100%;
  height: 4px;
  border-radius: 2px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.08);
}
#bs-dps-meter .dps-mix > i { display: block; height: 100%; }
#bs-dps-meter .dps-mix .m-phys { background: #f59e0b; }
#bs-dps-meter .dps-mix .m-mag { background: #a78bfa; }
#bs-dps-meter .dps-mix .m-true { background: #e9f1f5; }
#bs-dps-meter .dps-leg {
  display: flex;
  justify-content: space-between;
  margin-top: 3px;
  font-size: 9px;
  color: #8ea5b8;
}
.bs-prac2-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}
@media (max-width: 900px), (pointer: coarse) {
  #bs-dps-meter {
    width: 196px;
    top: calc(108px + env(safe-area-inset-top, 0px));
    right: calc(8px + env(safe-area-inset-right, 0px));
    left: auto;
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
    `<div class="qa-hd"><span data-ql="title">${t('prac.qaTitle')}</span><button type="button" class="qa-close" title="Collapse QA panel">x</button></div>`
    + '<div class="qa-grid">'
    + '<span class="qa-k">FPS</span><span class="qa-v" data-q="fps">--</span>'
    + '<span class="qa-k">CALLS</span><span class="qa-v" data-q="calls">--</span>'
    + '<span class="qa-k">TRIS</span><span class="qa-v" data-q="tris">--</span>'
    + '<span class="qa-k">GEO / TEX</span><span class="qa-v" data-q="mem">--</span>'
    + '<span class="qa-k">QUALITY</span><span class="qa-v" data-q="tier">--</span>'
    + '</div>'
    + '<div class="qa-acts">'
    + `<button type="button" class="qa-tbtn" data-qa="sil">${t('prac.qaSil', { val: 'OFF' })}</button>`
    + `<button type="button" class="qa-tbtn" data-qa="rm">${t('prac.qaRm', { val: 'OFF' })}</button>`
    + `<button type="button" class="qa-tbtn" data-qa="fog">${t('prac.qaFog', { val: 'AUTO' })}</button>`
    + '</div>';
  document.body.appendChild(chip);

  const vQaTitle = chip.querySelector('[data-ql="title"]');

  const vFps = chip.querySelector('[data-q="fps"]');
  const vCalls = chip.querySelector('[data-q="calls"]');
  const vTris = chip.querySelector('[data-q="tris"]');
  const vMem = chip.querySelector('[data-q="mem"]');
  const vTier = chip.querySelector('[data-q="tier"]');
  const btnClose = chip.querySelector('.qa-close');
  const btnSil = chip.querySelector('[data-qa="sil"]');
  const btnRm = chip.querySelector('[data-qa="rm"]');
  const btnFog = chip.querySelector('[data-qa="fog"]');

  const toggleClickCleanups = [];
  const source = handle && handle.source;
  const sbxBox = document.querySelector('#bsh-root .bsx-sbx');
  const toolbarRow = document.querySelector('#bsh-root .bsx-sbx .bsx-sbx-row');
  const isCompactVp = (typeof window !== 'undefined' && (window.innerWidth <= 900 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)));

  // Live Combat Telemetry / DPS Meter widget (#bs-dps-meter; skipped if extras.js already mounted it)
  let dpsEl = document.getElementById('bs-dps-meter');
  let ownsDpsEl = false;
  let dpsOpen = !isCompactVp;
  let dpsBtn = null;
  let towersBtn = null;
  let prac2Row = null;
  let towersInvuln = !!(source && source.sim && source.sim.towersInvuln);
  let fbSessionTotal = 0;
  let fbPeakBurst = 0;
  let fbHits = 0;
  let offDps = null;

  if (!dpsEl) {
    ownsDpsEl = true;
    dpsEl = document.createElement('aside');
    dpsEl.id = 'bs-dps-meter';
    dpsEl.setAttribute('aria-label', 'Combat Telemetry');
    dpsEl.hidden = !dpsOpen;
    dpsEl.innerHTML =
      `<div class="dps-hd"><span data-dl="title">${t('prac.telemetry')}</span><span class="dps-hacts">`
      + `<button type="button" class="dps-hbtn" data-d="rst">${t('prac.resetDps')}</button>`
      + '<button type="button" class="dps-hbtn" data-d="cls" title="Collapse">x</button>'
      + '</span></div>'
      + '<div class="dps-kpi">'
      + `<div class="dps-card"><span class="dps-lbl" data-dl="dps">${t('prac.dps')}</span><span class="dps-big" data-d="dps">0 /s</span></div>`
      + `<div class="dps-card"><span class="dps-lbl" data-dl="peak">${t('prac.peak3s')}</span><span class="dps-big peak" data-d="peak">0</span></div>`
      + '</div>'
      + '<div class="dps-sub">'
      + `<div><span class="dps-lbl" data-dl="last">${t('prac.lastHit')}</span><span class="dps-v" data-d="last">0<span class="dps-tag">[PHYS]</span></span></div>`
      + `<div><span class="dps-lbl" data-dl="tot">${t('prac.totalDmg')}</span><span class="dps-v" data-d="tot">0 (${t('prac.hits', { n: 0 })})</span></div>`
      + '</div>'
      + '<div class="dps-mix"><i class="m-phys" style="width:0%"></i><i class="m-mag" style="width:0%"></i><i class="m-true" style="width:0%"></i></div>'
      + '<div class="dps-leg"><span data-d="lp">P 0%</span><span data-d="lm">M 0%</span><span data-d="lt">T 0%</span></div>';
    document.body.appendChild(dpsEl);
  }

  const dLblTitle = dpsEl.querySelector('[data-dl="title"]');
  const dLblDps = dpsEl.querySelector('[data-dl="dps"]');
  const dLblPeak = dpsEl.querySelector('[data-dl="peak"]');
  const dLblLast = dpsEl.querySelector('[data-dl="last"]');
  const dLblTot = dpsEl.querySelector('[data-dl="tot"]');

  const dDps = dpsEl.querySelector('[data-d="dps"]');
  const dPeak = dpsEl.querySelector('[data-d="peak"]');
  const dLast = dpsEl.querySelector('[data-d="last"]');
  const dTot = dpsEl.querySelector('[data-d="tot"]');
  const dMixP = dpsEl.querySelector('.m-phys');
  const dMixM = dpsEl.querySelector('.m-mag');
  const dMixT = dpsEl.querySelector('.m-true');
  const dLegP = dpsEl.querySelector('[data-d="lp"]');
  const dLegM = dpsEl.querySelector('[data-d="lm"]');
  const dLegT = dpsEl.querySelector('[data-d="lt"]');
  const dBtnRst = dpsEl.querySelector('[data-d="rst"]');
  const dBtnCls = dpsEl.querySelector('[data-d="cls"]');

  const fmtInt = (n) => Math.max(0, Math.round(Number(n) || 0)).toLocaleString('en-US');
  const DMG_COLORS = { physical: '#f59e0b', magic: '#a78bfa', true: '#ffffff' };
  const DMG_TAGS = { physical: 'PHYS', magic: 'MAG', true: 'TRUE' };

  function paintDps(m) {
    if (!m || !ownsDpsEl) return;
    const dmg = Math.max(0, Math.round(Number(m.dmg) || 0));
    const total3s = Math.max(0, Math.round(Number(m.total) || 0));
    const dps = Math.max(0, Math.round(Number(m.dps) || 0));
    if (dmg > 0) {
      fbSessionTotal += dmg;
      fbHits += 1;
      fbPeakBurst = Math.max(fbPeakBurst, total3s);
    } else if (m.hits === 0) {
      fbSessionTotal = 0;
      fbHits = 0;
      fbPeakBurst = 0;
    }
    const peak = Number.isFinite(m.peakBurst) ? m.peakBurst : fbPeakBurst;
    const sess = Number.isFinite(m.sessionTotal) ? m.sessionTotal : fbSessionTotal;
    const hits = Number.isFinite(m.hits) ? m.hits : fbHits;
    const dtKey = DMG_COLORS[m.dmgType] ? m.dmgType : 'physical';
    const hasMix = Number.isFinite(m.physPct) || Number.isFinite(m.magicPct) || Number.isFinite(m.truePct);
    const pPct = hasMix ? Math.max(0, Math.min(100, m.physPct | 0)) : (sess > 0 ? 100 : 0);
    const mPct = hasMix ? Math.max(0, Math.min(100, m.magicPct | 0)) : 0;
    const tPct = hasMix ? Math.max(0, Math.min(100, m.truePct | 0)) : 0;

    if (dDps) dDps.textContent = `${fmtInt(dps)} /s`;
    if (dPeak) dPeak.textContent = fmtInt(peak);
    if (dLast) {
      dLast.style.color = DMG_COLORS[dtKey];
      dLast.innerHTML = `${fmtInt(dmg)}<span class="dps-tag">[${DMG_TAGS[dtKey]}]</span>`;
    }
    if (dTot) dTot.textContent = `${fmtInt(sess)} (${t('prac.hits', { n: hits })})`;
    if (dMixP) dMixP.style.width = `${pPct}%`;
    if (dMixM) dMixM.style.width = `${mPct}%`;
    if (dMixT) dMixT.style.width = `${tPct}%`;
    if (dLegP) dLegP.textContent = `P ${pPct}%`;
    if (dLegM) dLegM.textContent = `M ${mPct}%`;
    if (dLegT) dLegT.textContent = `T ${tPct}%`;
  }

  function setDpsOpen(next) {
    dpsOpen = !!next;
    if (ownsDpsEl && dpsEl) dpsEl.hidden = !dpsOpen;
    if (dpsBtn) {
      dpsBtn.textContent = dpsOpen ? t('prac.dpsOn') : t('prac.dps');
      dpsBtn.classList.toggle('on', dpsOpen);
    }
  }

  function resetDpsTelemetry() {
    fbSessionTotal = 0;
    fbPeakBurst = 0;
    fbHits = 0;
    paintDps({ dmg: 0, total: 0, dps: 0, peakBurst: 0, sessionTotal: 0, hits: 0, dmgType: 'physical', physPct: 0, magicPct: 0, truePct: 0 });
    try { source && source.send && source.send('resetDps', {}); } catch (_) { /* ignore */ }
  }

  if (ownsDpsEl && source && typeof source.on === 'function') {
    offDps = source.on('dummyDps', (m) => {
      if (disposed || !m) return;
      if (!dpsOpen && (m.dmg > 0 || m.hits > 0)) setDpsOpen(true);
      paintDps(m);
    });
  }
  if (ownsDpsEl && dBtnRst) {
    const fn = (e) => { e.stopPropagation(); resetDpsTelemetry(); };
    dBtnRst.addEventListener('click', fn);
    toggleClickCleanups.push(() => dBtnRst.removeEventListener('click', fn));
  }
  if (ownsDpsEl && dBtnCls) {
    const fn = (e) => { e.stopPropagation(); setDpsOpen(false); };
    dBtnCls.addEventListener('click', fn);
    toggleClickCleanups.push(() => dBtnCls.removeEventListener('click', fn));
  }

  // Mount Practice Tool 2.0 quick-action buttons if extras.js has not already rendered them
  if (sbxBox && !sbxBox.querySelector('[data-prac2]')) {
    const addSbBtn = (parent, label, color, onClick) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bsh-btn bsx-sb';
      btn.dataset.prac2 = '1';
      if (color) btn.style.setProperty('--c', color);
      btn.textContent = label;
      const wrapped = (e) => { e.stopPropagation(); onClick(btn); };
      btn.addEventListener('click', wrapped);
      toggleClickCleanups.push(() => btn.removeEventListener('click', wrapped));
      parent.appendChild(btn);
      return btn;
    };

    let resetCdBtn = null;
    let spawnWaveBtn = null;
    let goldenBtn = null;
    let heraldBtn = null;
    let deadlineBtn = null;
    if (toolbarRow) {
      resetCdBtn = addSbBtn(toolbarRow, t('prac.resetCd'), '#38e8ff', () => {
        try { source && source.send && source.send('resetCd', {}); } catch (_) { /* ignore */ }
        try { source && source.sim && source.sim.debug && source.sim.debug('ready'); } catch (_) { /* ignore */ }
      });
      dpsBtn = addSbBtn(toolbarRow, dpsOpen ? t('prac.dpsOn') : t('prac.dps'), '#5fe07a', () => setDpsOpen(!dpsOpen));
      dpsBtn.classList.toggle('on', dpsOpen);
    }

    prac2Row = document.createElement('div');
    prac2Row.className = 'bsx-sbx-row bs-prac2-row';
    prac2Row.dataset.prac2 = '1';
    towersBtn = addSbBtn(prac2Row, towersInvuln ? t('prac.towersInvuln') : t('prac.towersLive'), '#f5b841', () => {
      towersInvuln = !towersInvuln;
      try { source && source.send && source.send('setTowerInvuln', { enabled: towersInvuln }); } catch (_) { /* ignore */ }
      if (towersBtn) {
        towersBtn.textContent = towersInvuln ? t('prac.towersInvuln') : t('prac.towersLive');
        towersBtn.classList.toggle('on', towersInvuln);
      }
    });
    towersBtn.classList.toggle('on', towersInvuln);
    spawnWaveBtn = addSbBtn(prac2Row, t('prac.spawnWave'), '#39c2ff', () => {
      try { source && source.send && source.send('spawnWave', {}); } catch (_) { /* ignore */ }
    });
    goldenBtn = addSbBtn(prac2Row, t('prac.golden'), '#ffd23f', () => {
      try { source && source.send && source.send('spawnEpic', { kind: 'golden' }); } catch (_) { /* ignore */ }
    });
    heraldBtn = addSbBtn(prac2Row, t('prac.herald'), '#ff9800', () => {
      try { source && source.send && source.send('spawnEpic', { kind: 'herald' }); } catch (_) { /* ignore */ }
    });
    deadlineBtn = addSbBtn(prac2Row, t('prac.deadline'), '#ff5e5e', () => {
      try { source && source.send && source.send('spawnEpic', { kind: 'deadline' }); } catch (_) { /* ignore */ }
    });
    sbxBox.appendChild(prac2Row);
    const offPracBtns = onLangChange(() => {
      if (resetCdBtn) resetCdBtn.textContent = t('prac.resetCd');
      if (dpsBtn) dpsBtn.textContent = dpsOpen ? t('prac.dpsOn') : t('prac.dps');
      if (towersBtn) towersBtn.textContent = towersInvuln ? t('prac.towersInvuln') : t('prac.towersLive');
      if (spawnWaveBtn) spawnWaveBtn.textContent = t('prac.spawnWave');
      if (goldenBtn) goldenBtn.textContent = t('prac.golden');
      if (heraldBtn) heraldBtn.textContent = t('prac.herald');
      if (deadlineBtn) deadlineBtn.textContent = t('prac.deadline');
    });
    toggleClickCleanups.push(offPracBtns);
  }

  // Place compact zero-emoji QA button inside the Practice toolbar (.bsx-sbx-row) when available
  let toggleBtn = null;
  if (toolbarRow) {
    toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'bsh-btn bsx-sb';
    toggleBtn.dataset.qaToggle = '1';
    toggleBtn.style.setProperty('--c', '#0ac8b9');
    toggleBtn.textContent = t('prac.qaBtn');
    toolbarRow.appendChild(toggleBtn);
  } else {
    toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.id = 'bs-practice-qa-fallback';
    toggleBtn.textContent = t('prac.qaBtn');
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
    if (vQaTitle) vQaTitle.textContent = t('prac.qaTitle');
    if (dLblTitle) dLblTitle.textContent = t('prac.telemetry');
    if (dBtnRst) dBtnRst.textContent = t('prac.resetDps');
    if (dLblDps) dLblDps.textContent = t('prac.dps');
    if (dLblPeak) dLblPeak.textContent = t('prac.peak3s');
    if (dLblLast) dLblLast.textContent = t('prac.lastHit');
    if (dLblTot) dLblTot.textContent = t('prac.totalDmg');
    if (toggleBtn) {
      toggleBtn.textContent = open ? t('prac.qaOn') : t('prac.qaBtn');
      toggleBtn.classList.toggle('on', open);
    }
    btnSil.textContent = t('prac.qaSil', { val: silhouetteOn ? 'ON' : 'OFF' });
    btnSil.classList.toggle('on', silhouetteOn);
    btnRm.textContent = t('prac.qaRm', { val: reducedMotionOn ? 'ON' : 'OFF' });
    btnRm.classList.toggle('on', reducedMotionOn);
    const fogLabel = fogOverride === true ? 'ON' : (fogOverride === false ? 'OFF' : 'AUTO');
    btnFog.textContent = t('prac.qaFog', { val: fogLabel });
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
  toggleClickCleanups.push(onLangChange(syncButtons));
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
    if (typeof offDps === 'function') { try { offDps(); } catch (_) { /* ignore */ } offDps = null; }
    for (let i = 0; i < toggleClickCleanups.length; i++) {
      try { toggleClickCleanups[i](); } catch (_) { /* ignore */ }
    }
    toggleClickCleanups.length = 0;
    if (prac2Row) prac2Row.remove();
    if (dpsBtn) dpsBtn.remove();
    if (toolbarRow) {
      toolbarRow.querySelectorAll('[data-prac2]').forEach((el) => el.remove());
    }
    if (ownsDpsEl && dpsEl) dpsEl.remove();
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
    status.textContent = t('prac.opening');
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
    status.textContent = t('prac.controlsHint');
    statusTimer = setTimeout(() => { status.hidden = true; }, 6500);
  }
}

play().catch(error => {
  if (status) status.textContent = t('prac.failed', { err: error.message });
  console.error(error);
});
