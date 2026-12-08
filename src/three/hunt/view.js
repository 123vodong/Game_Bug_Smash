// HuntView: Three.js 2.5D renderer + input for HuntSim. Tilted camera over the IDE plane; bugs / hunter / pickups are
// billboard sprites (assets/bugs/*.png, assets/characters/stickman/*.svg, assets/skill_icons/*.svg).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
// createHuntView({canvas, sim, hooks:{onWin(result)->info, onLose(result), retry(), next(), again(), endless(), campaign(), menu()}, quality}) -> {start(), stop(), togglePause(), openPerkPicker(...)}
import * as THREE from 'three';
import { Quality, qualityFromUrl, IS_MOBILE } from '../core/Quality.js';
import { createBackdrop } from './backdrop.js';
import { createFx, SC, wx, wz } from './fx.js';
import { createHuntHud } from './hud.js';
import { comboColor, comboLabel, comboTier } from './sim.js';
import { SKILL_IDS } from '../../data/skills.js';
import { BUGS } from '../../data/bugs.js';
import { AudioManager } from '../../core/AudioManager.js';
import { SaveManager } from '../../core/SaveManager.js';

const BUG_PX = 0.72, HUNTER_W = 0.95, HUNTER_H = 1.05;
const CURSOR = `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'><circle cx='14' cy='14' r='9' fill='none' stroke='%23ff4a4a' stroke-width='2.2'/><path d='M14 2v6M14 20v6M2 14h6M20 14h6' stroke='%23ff4a4a' stroke-width='2.2' stroke-linecap='round'/><circle cx='14' cy='14' r='2' fill='%23ff4a4a'/></svg>") 14 14, crosshair`;
const POSES = ['idle', 'run', 'smash', 'dead', 'pm'];
const tryA = (fn) => { try { fn(); } catch (_) { /* audio is optional */ } };

function loadImg(src) {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
function canvasTex(img, size, fallback) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  if (img) g.drawImage(img, 0, 0, size, size); else fallback(g, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData = { aspect: 1 }; return t;
}
// Placeholder that still reads as the bug / dev thing if an asset is missing (keep-bug-theme rule).
const bugFallback = (g, s) => { g.fillStyle = '#7ed957'; g.beginPath(); g.ellipse(s / 2, s / 2, s * 0.3, s * 0.38, 0, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#111'; g.fillRect(s * 0.38, s * 0.3, 8, 8); g.fillRect(s * 0.56, s * 0.3, 8, 8); };
const devFallback = (g, s) => { g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(s / 2, s * 0.25, s * 0.12, 0, 7); g.moveTo(s / 2, s * 0.37); g.lineTo(s / 2, s * 0.7); g.moveTo(s * 0.3, s * 0.5); g.lineTo(s * 0.7, s * 0.5); g.moveTo(s / 2, s * 0.7); g.lineTo(s * 0.35, s * 0.95); g.moveTo(s / 2, s * 0.7); g.lineTo(s * 0.65, s * 0.95); g.stroke(); g.fillStyle = '#39c2ff'; g.fillRect(s * 0.55, s * 0.42, s * 0.3, s * 0.2); };

export async function createHuntView({ canvas, sim, hooks = {}, quality }) {
  // ---------- assets ----------
  const bugIds = [...Object.keys(BUGS), 'bug-dead'];
  const [bugImgs, poseImgs, skillImgs] = await Promise.all([
    Promise.all(bugIds.map((id) => loadImg(`assets/bugs/${id}.png`))),
    Promise.all(POSES.map((p) => loadImg(`assets/characters/stickman/${p}.svg`))),
    Promise.all(SKILL_IDS.map((id) => loadImg(`assets/skill_icons/skill-${id}.svg`))),
  ]);
  const bugTex = {}, poseTex = {}, skillTex = {};
  bugIds.forEach((id, i) => {
    const im = bugImgs[i];
    const t = canvasTex(im, 128, bugFallback); // normalises any aspect to a square (bug art is ~square)
    bugTex[id] = t;
  });
  POSES.forEach((p, i) => { poseTex[p] = canvasTex(poseImgs[i], 192, devFallback); });
  SKILL_IDS.forEach((id, i) => { skillTex[id] = canvasTex(skillImgs[i], 96, (g, s) => { g.fillStyle = '#ffd23f'; g.fillRect(s * 0.2, s * 0.2, s * 0.6, s * 0.6); }); });

  // ---------- renderer / scene / camera ----------
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0c0f);
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 80);
  const q = new Quality({ level: quality || qualityFromUrl(), auto: true, limitMs: IS_MOBILE ? 42 : 28, onChange: (s) => { gl.setPixelRatio(Math.min(s.pr, devicePixelRatio || 1) || 1); resize(); } });
  const camTarget = new THREE.Vector3(0, 0, 0.35), camBase = new THREE.Vector3();
  function resize() {
    const w = Math.max(1, canvas.clientWidth || innerWidth), h = Math.max(1, canvas.clientHeight || innerHeight);
    gl.setSize(w, h, false); camera.aspect = w / h;
    // Fit the 12.8 x 7.2 playfield: pull back for narrow/portrait aspect ratios.
    const k = Math.max(1, 1.78 / camera.aspect);
    camBase.set(0, 9.4 * k, 6.3 * k); camera.position.copy(camBase); camera.lookAt(camTarget); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  }
  resize();
  const onResize = () => resize(); addEventListener('resize', onResize);

  const hud = createHuntHud({ level: sim.level, onPause: () => togglePause(), onMute: null });
  const v3 = new THREE.Vector3();
  const project = (x, y, z) => { v3.set(x, y, z).project(camera); return { x: (v3.x * 0.5 + 0.5) * (canvas.clientWidth || innerWidth), y: (-v3.y * 0.5 + 0.5) * (canvas.clientHeight || innerHeight) }; };
  const particleCap = IS_MOBILE ? 220 : 420;
  const fx = createFx({ scene, camera, layer: hud.layer, maxParticles: q.settings.particles ? Math.min(q.settings.particles, particleCap) : particleCap, project });
  const backdrop = createBackdrop({ scene });

  // ---------- shared meshes ----------
  const shGeo = new THREE.CircleGeometry(0.28, 16); shGeo.rotateX(-Math.PI / 2);
  const shMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false });
  const mkShadow = (r = 1) => { const m = new THREE.Mesh(shGeo, shMat); m.scale.set(r, 1, r); m.position.y = 0.02; scene.add(m); return m; };
  const hunterMat = new THREE.SpriteMaterial({ map: poseTex.idle, transparent: true, depthWrite: false });
  const hunter = new THREE.Sprite(hunterMat); hunter.scale.set(HUNTER_W, HUNTER_H, 1); scene.add(hunter);
  const hShadow = mkShadow(1.5);

  // Zero-alloc pulsing Hunter Combo Aura Ring (tracks combo tier color/scale + perk surges)
  const auraGeo = new THREE.RingGeometry(0.45, 0.58, 36); auraGeo.rotateX(-Math.PI / 2);
  const auraMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const aura = new THREE.Mesh(auraGeo, auraMat); aura.position.y = 0.04; aura.visible = false; scene.add(aura);

  const xhGeo = new THREE.RingGeometry(0.34, 0.4, 28); xhGeo.rotateX(-Math.PI / 2);
  const xh = new THREE.Mesh(xhGeo, new THREE.MeshBasicMaterial({ color: 0xff4a4a, transparent: true, opacity: 0.9, depthWrite: false })); xh.position.y = 0.05; xh.visible = false; scene.add(xh);

  const bugViews = new Map(); // uid -> {s, sh, deadAt}
  function bugView(b) {
    let v = bugViews.get(b.uid);
    if (!v) {
      const m = new THREE.SpriteMaterial({ map: bugTex[b.id], transparent: true, depthWrite: false });
      const s = new THREE.Sprite(m); s.scale.set(BUG_PX, BUG_PX, 1); scene.add(s);
      v = { s, sh: mkShadow(1), deadAt: 0, k: 1, a: 1 }; bugViews.set(b.uid, v);
    }
    return v;
  }
  const pickViews = new Map();
  function pickView(p) {
    let v = pickViews.get(p.uid);
    if (!v) {
      const glow = new THREE.Mesh(shGeo, new THREE.MeshBasicMaterial({ color: p.def.color, transparent: true, opacity: 0.35, depthWrite: false })); glow.scale.set(2.2, 1, 2.2); glow.position.y = 0.03; scene.add(glow);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: skillTex[p.id], transparent: true, depthWrite: false })); s.scale.set(0.6, 0.6, 1); scene.add(s);
      v = { s, glow }; pickViews.set(p.uid, v);
    }
    return v;
  }
  function dropPick(uid) { const v = pickViews.get(uid); if (!v) return; scene.remove(v.s, v.glow); v.s.material.dispose(); v.glow.material.dispose(); pickViews.delete(uid); }

  // ---------- state ----------
  let raf = 0, last = 0, tMs = 0, paused = false, guidePaused = false, ended = false, stopped = false, contextLost = false, hover = null, endTimer = 0, hoverOn = false, sq = 0;
  let infoReady = false, winHasNext = false, slowMo = null, auraSurge = 0;
  let perkOpen = false, perkChoices = null, perkPickCb = null;

  const markSceneForRestore = () => {
    for (const t of Object.values(bugTex)) if (t) t.needsUpdate = true;
    for (const t of Object.values(poseTex)) if (t) t.needsUpdate = true;
    for (const t of Object.values(skillTex)) if (t) t.needsUpdate = true;
    scene.traverse((obj) => {
      if (obj.geometry) {
        const attrs = obj.geometry.attributes;
        if (attrs) {
          for (const k of Object.keys(attrs)) {
            if (attrs[k]) attrs[k].needsUpdate = true;
          }
        }
        if (obj.geometry.index) obj.geometry.index.needsUpdate = true;
      }
      const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (!m) continue;
        if (m.map) m.map.needsUpdate = true;
        m.needsUpdate = true;
      }
    });
  };
  const onContextLost = (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    contextLost = true;
  };
  const onContextRestored = () => {
    if (stopped) return;
    contextLost = false;
    try {
      if (typeof gl.resetState === 'function') gl.resetState();
      markSceneForRestore();
      resize();
      gl.render(scene, camera);
    } catch (err) {
      console.warn('[hunt/view] context restore failed', err);
    }
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
  const toSim = (e) => {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); if (!ray.ray.intersectPlane(plane, hit)) return null;
    return { x: hit.x / 0.01 + 640, y: hit.z / 0.01 + 360 };
  };
  const mouse = { x: -999, y: -999 };

  function openPerkPicker(wave, choices, onPick, opts) {
    if (stopped || !choices || !choices.length) return;
    perkOpen = true;
    perkChoices = choices;
    perkPickCb = onPick;
    sim.setHold(false);
    hud.showPerkModal(wave, choices, (id) => {
      if (!perkOpen) return;
      const cb = perkPickCb;
      perkOpen = false; perkChoices = null; perkPickCb = null;
      hud.clearModal();
      if (cb) cb(id);
    }, opts);
  }

  // ---------- input ----------
  const down = (e) => { if (paused || ended || perkOpen) return; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ } tryA(() => AudioManager.prime()); const p = toSim(e); if (p) { sim.setTarget(p.x, p.y); mouse.x = p.x; mouse.y = p.y; } sim.setHold(true); e.preventDefault(); };
  const move = (e) => { const p = toSim(e); if (!p) return; mouse.x = p.x; mouse.y = p.y; if (!paused && !perkOpen) sim.setTarget(p.x, p.y); };
  const up = () => sim.setHold(false);
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
  const key = (e) => {
    const k = e.key.toLowerCase();
    if (perkOpen && perkChoices && perkPickCb) {
      const idx = e.key === '1' ? 0 : e.key === '2' ? 1 : e.key === '3' ? 2 : -1;
      if (idx >= 0 && perkChoices[idx]) {
        e.preventDefault();
        const chosen = perkChoices[idx].id;
        const cb = perkPickCb;
        perkOpen = false; perkChoices = null; perkPickCb = null;
        hud.clearModal();
        cb(chosen);
        return;
      }
      if (k === 'escape' || k === 'p' || k === 'enter' || k === ' ') return;
    }
    if (e.code === 'KeyH' && !ended && !perkOpen) { toggleGuide(); return; }
    if (k === 'escape' && hud.guideOpen) { toggleGuide(); return; }
    if (k === 'p') { if (hud.guideOpen) toggleGuide(); else togglePause(); }
    else if (k === 'escape') { if (ended) { if (sim.state === 'lost' || infoReady) hooks.menu && hooks.menu(); } else togglePause(true); }
    else if (k === 'm') { const m = AudioManager.toggleMute(); tryA(() => SaveManager.setMuted(m)); hud.showToast(m ? 'MUTED' : 'SOUND ON'); }
    else if (k === 'r' && ended && (sim.state === 'lost' || infoReady)) hooks.retry && hooks.retry();
    else if ((k === 'enter' || k === ' ') && ended && infoReady) {
      e.preventDefault();
      if (sim.state === 'lost') hooks.retry && hooks.retry();
      else if (winHasNext) hooks.next && hooks.next();
      else hooks.again && hooks.again();
    }
  };
  addEventListener('keydown', key);

  function toggleGuide() {
    if (ended || stopped || perkOpen) return;
    if (hud.guideOpen) {
      hud.closeGuide();
      if (guidePaused) { guidePaused = false; paused = false; tryA(() => AudioManager.resume()); }
    } else {
      if (!paused) { paused = true; guidePaused = true; sim.setHold(false); tryA(() => AudioManager.pause()); }
      hud.showGuide(() => toggleGuide());
    }
  }

  function togglePause(quitAsk = false) {
    if (ended || stopped || perkOpen) return;
    if (hud.guideOpen) hud.closeGuide();
    guidePaused = false;
    if (!paused) {
      paused = true; sim.setHold(false); tryA(() => AudioManager.pause());
      hud.showPause(quitAsk, { resume: () => togglePause(), endless: hooks.endless, menu: () => hooks.menu && hooks.menu() });
    } else { paused = false; hud.clearModal(); tryA(() => AudioManager.resume()); }
  }

  // ---------- sim events -> fx/audio ----------
  const off = [];
  const on = (n, f) => off.push(sim.on(n, f));
  on('smash', ({ bug, killed, fromNova }) => {
    sq = 0.2;
    if (!fromNova && sim.perkStacks('overclock_swing') > 0) auraSurge = Math.max(auraSurge, 0.72);
    if (!killed) {
      const c = fromNova ? 0xb084ff : 0xffffff;
      fx.burst(bug.x, bug.y, c, 6, 2);
      fx.impactFlash(bug.x, bug.y, c, 0.55, 0.1);
      fx.shake(80, 0.025);
      fx.number(bug.x, bug.y - 10, `${bug.hp}/${bug.maxHp}`, fromNova ? '#d8b4fe' : '#ffffff', 13);
      if (!fromNova) tryA(() => AudioManager.smashHit());
    }
  });
  on('kill', (k) => {
    const col = k.tier >= 1 ? comboColor(k.combo) : '#ffd23f';
    fx.killBurst(k.bug.x, k.bug.y, col, k.tier);
    fx.shake(170 + k.tier * 25, 0.065 + k.tier * 0.014);
    fx.number(k.bug.x, k.bug.y - 10, `+${k.gain}`, col, 19 + Math.min(6, k.tier * 2));
    fx.glyphs(k.bug.x, k.bug.y, 6 + k.tier * 2);
    if (!k.fromNova) tryA(() => AudioManager.bugKill());
    if (k.tierUp) tryA(() => AudioManager.combo(k.tier));
  });
  on('combo', (c) => {
    const lbl = comboLabel(c.combo);
    fx.number(c.x, c.y - 36, lbl ? `COMBO x${c.combo} ${lbl}!` : `COMBO x${c.combo}!`, comboColor(c.combo), c.tier >= 4 ? 19 : 16);
  });
  on('pickup', ({ pickup: p, def, blocked }) => {
    if (blocked) { dropPick(p.uid); return; }
    fx.number(p.x, p.y - 24, def.name.toUpperCase(), '#' + def.color.toString(16).padStart(6, '0'), 16);
    fx.shockwave(p.x, p.y, def.color, 1);
    fx.impactFlash(p.x, p.y, def.color, 0.8, 0.12);
    fx.burst(p.x, p.y, def.color, 14);
    tryA(() => AudioManager.skillPickup(def.category));
    if (def.effect.respawnAllBugs) fx.flash('#' + def.color.toString(16).padStart(6, '0'), 0.25, 200);
    dropPick(p.uid);
  });
  on('pickupExpire', ({ pickup: p }) => dropPick(p.uid));
  on('teleport', ({ x, y }) => { fx.burst(x, y, 0x8aa9ff, 14); fx.shockwave(x, y, 0x7ec8ff, 1); fx.impactFlash(x, y, 0x7ec8ff, 0.85, 0.12); });
  on('skillEnd', () => tryA(() => AudioManager.skillExpire()));
  on('glitch', ({ from, to }) => { fx.shockwave(from.x, from.y, 0xff66aa, 0.7, 0.25); fx.shockwave(to.x, to.y, 0x66aaff, 0.9, 0.3); fx.glyphs(to.x, to.y, 4); });
  on('bugRespawn', ({ bug }) => fx.burst(bug.x, bug.y, 0x7ec8ff, 5, 1.5));
  on('perkOffer', ({ wave, choices }) => {
    tryA(() => AudioManager.uiClick());
    openPerkPicker(wave, choices, (id) => sim.pickPerk(id), { banner: `WAVE ${wave} MILESTONE` });
  });
  on('perkPicked', ({ perk, stacks }) => {
    const h = sim.hunter;
    const hex = '#' + perk.color.toString(16).padStart(6, '0');
    auraSurge = 1;
    tryA(() => AudioManager.reward());
    fx.burst(h.x, h.y, perk.color, 26, 4.0, 3.2);
    fx.shockwave(h.x, h.y, perk.color, 1.85, 0.5);
    fx.impactFlash(h.x, h.y, perk.color, 1.15, 0.16);
    hud.showToast(`${perk.name.toUpperCase()} LV ${stacks}`, hex);
  });
  on('perkProc', (e) => {
    if (e.perk === 'debugger_nova') {
      fx.novaPulse(e.x, e.y, e.r * SC, 0xb084ff);
      fx.shake(220, 0.09);
      fx.number(e.x, e.y - 28, 'DEBUGGER NOVA!', '#d8b4fe', 17);
      tryA(() => AudioManager.combo(2));
    } else if (e.perk === 'caffeine_dash') {
      auraSurge = 1;
      fx.burst(e.x, e.y, 0x22d3ee, 14, 3.6, 1.8);
      fx.shockwave(e.x, e.y, 0x22d3ee, 1.15, 0.32);
      fx.impactFlash(e.x, e.y, 0x22d3ee, 0.72, 0.12);
    } else if (e.perk === 'rubber_duck_shield') {
      auraSurge = 0.9;
      fx.shockwave(e.x, e.y, 0xffd23f, 1.45, 0.42);
      fx.burst(e.x, e.y, 0xffd23f, 18, 3.2, 2.4);
      fx.impactFlash(e.x, e.y, 0xffd23f, 0.95, 0.14);
      fx.number(e.x, e.y - 30, 'BLOCKED!', '#ffd23f', 18);
      tryA(() => AudioManager.skillPickup('buff'));
    }
  });
  on('waveStart', ({ wave }) => {
    tryA(() => AudioManager.combo(1));
    fx.flash('#22d3ee', 0.15, 150);
    hud.showToast(`WAVE ${wave}`, '#22d3ee');
  });
  on('warn', () => tryA(() => AudioManager.timerWarning())); on('tick', () => tryA(() => AudioManager.timerTick()));
  on('coach', () => tryA(() => AudioManager.uiClick()));
  on('win', (r) => {
    ended = true; winHasNext = !!r.hasNext; sim.setHold(false);
    const k = sim.lastKill || { x: 640, y: 360 };
    // Crisp ~1.0s slow-motion finale: time ramp + double shockwave + flash before Victory overlay.
    slowMo = { elapsed: 0, dur: 1050, kx: k.x, ky: k.y, wave2: false };
    fx.flash('#ffffc8', 0.85, 240); fx.shake(480, 0.16); fx.shockwave(k.x, k.y, 0x39c2ff, 2.8, 0.65); fx.glyphs(k.x, k.y, 28); fx.burst(k.x, k.y, 0x7ed957, 44, 4.2);
    tryA(() => AudioManager.victory());
    endTimer = setTimeout(() => {
      if (stopped) return;
      slowMo = null;
      const info = hooks.onWin ? hooks.onWin(r) : null;
      infoReady = true;
      hud.showWin(r, info, { next: hooks.next, again: hooks.again, endless: hooks.endless, menu: hooks.menu });
    }, 1050);
  });
  on('lose', (r) => {
    ended = true; sim.setHold(false); fx.flash('#ff0000', 0.4, 220); fx.shake(400, 0.12); tryA(() => AudioManager.failure());
    if (hooks.onLose) hooks.onLose(r);
    endTimer = setTimeout(() => {
      if (stopped) return;
      infoReady = true;
      hud.showLose(r, { retry: hooks.retry, endless: hooks.endless, campaign: hooks.campaign, menu: hooks.menu });
    }, 700);
  });

  // ---------- per-frame sync ----------
  function sync(dtMs) {
    const h = sim.hunter, now = sim.now;
    // hunter
    const pose = sim.state === 'lost' ? 'dead' : h.pose;
    if (hunterMat.map !== poseTex[pose]) hunterMat.map = poseTex[pose];
    sq = Math.max(0, sq - dtMs / 1000);
    const bob = h.speed > 30 ? Math.sin(tMs / 70) * 0.04 : 0, sk = 1 + sq * 0.9;
    hunter.scale.set((h.facingLeft ? -1 : 1) * HUNTER_W * (2 - sk), HUNTER_H * sk, 1);
    hunter.position.set(wx(h.x), HUNTER_H / 2 - 0.05 + bob, wz(h.y)); hShadow.position.set(wx(h.x), 0.02, wz(h.y));

    // hunter combo aura ring (zero-alloc)
    auraSurge = Math.max(0, auraSurge - dtMs / 260);
    const cTier = comboTier(sim.combo);
    if (backdrop.setComboTier) backdrop.setComboTier(cTier);
    const dashOn = !!h.dashing;
    const showAura = (cTier >= 1 || dashOn || auraSurge > 0.02) && sim.state !== 'lost';
    aura.visible = showAura;
    if (showAura) {
      aura.position.set(wx(h.x), 0.04, wz(h.y));
      auraMat.color.set(dashOn ? 0x22d3ee : (cTier >= 1 ? comboColor(sim.combo) : 0xff9800));
      const reachMul = 1 + 0.25 * sim.perkStacks('overclock_swing');
      const pulse = 1 + Math.sin(tMs / (cTier >= 4 ? 70 : cTier >= 3 ? 95 : 130)) * (0.07 + cTier * 0.02);
      const aScale = reachMul * pulse * (1 + auraSurge * 0.32 + (dashOn ? 0.28 : 0));
      aura.scale.set(aScale, 1, aScale);
      auraMat.opacity = Math.min(0.92, (cTier >= 1 ? 0.36 + cTier * 0.12 : 0.2) + auraSurge * 0.36 + (dashOn ? 0.34 : 0));
    }

    // bugs
    hover = null; let bd = 46;
    for (const b of sim.bugs) {
      const v = bugView(b);
      if (!b.alive) {
        if (!v.deadAt) { v.deadAt = tMs; v.s.material.map = bugTex['bug-dead']; v.s.material.color.set(0xffffff); }
        const k = Math.max(0, 1 - (tMs - v.deadAt) / 320);
        v.s.scale.set(BUG_PX * 1.4 * k, BUG_PX * 1.4 * k, 1); v.s.material.rotation = (1 - k) * 4.7; v.sh.visible = k > 0; v.s.visible = k > 0;
        v.s.position.set(wx(b.x), 0.3, wz(b.y)); continue;
      }
      const target = b.visible ? 1 : 0, spd = b.visible ? 14 : 8;
      v.k += (target - v.k) * Math.min(1, spd * dtMs / 1000);
      let a = v.k; if (b.visible && b.blink) a *= 0.55 + Math.sin(now / 90) * 0.35;
      v.s.material.opacity = a; v.s.visible = v.k > 0.02; v.sh.visible = v.s.visible;
      const sc = BUG_PX * (0.4 + 0.6 * v.k) * (b.id === 'bug-scarab' || b.id === 'bug-robot' ? 1.1 : 1);
      v.s.scale.set(sc, sc, 1); v.sh.scale.set(sc / 0.72 * (b.radius / 22), 1, sc / 0.72 * (b.radius / 22));
      v.s.position.set(wx(b.x), 0.3 + 0.025 * Math.sin(tMs / 120 + b.uid), wz(b.y)); v.sh.position.set(wx(b.x), 0.02, wz(b.y));
      if (Math.hypot(b.vx, b.vy) > 30) v.s.material.rotation = Math.atan2(b.vy, b.vx) * 0.1;
      // tint by state: wounded = redder; recent hit = white flash
      const dmg = 1 - b.hp / b.maxHp;
      if (now < b.flashUntil) v.s.material.color.setRGB(2.6, 2.6, 2.6); else v.s.material.color.setRGB(1, 1 - dmg * 0.55, 1 - dmg * 0.55);
      if (b.visible) { const d = Math.hypot(b.x - mouse.x, b.y - mouse.y); if (d < bd) { bd = d; hover = b; } }
    }
    // pickups
    for (const p of sim.pickups) {
      if (!p.alive) continue; const v = pickView(p), remain = p.diesAt - now;
      v.s.position.set(wx(p.x), 0.45 + Math.sin(tMs / 190) * 0.07, wz(p.y)); v.glow.position.x = wx(p.x); v.glow.position.z = wz(p.y);
      v.glow.scale.setScalar(2 + Math.sin(tMs / 220) * 0.35); v.glow.scale.y = 1;
      v.s.material.opacity = remain < 1500 ? 0.4 + Math.sin(now / 90) * 0.4 : 1;
    }
    if (bugViews.size > 64) for (const [uid, v] of bugViews) if (v.deadAt && tMs - v.deadAt > 400) { scene.remove(v.s, v.sh); v.s.material.dispose(); bugViews.delete(uid); }
    // hover crosshair
    xh.visible = !!hover && !paused && !ended && !perkOpen;
    if (hover) { xh.position.set(wx(hover.x), 0.05, wz(hover.y)); xh.scale.setScalar(1 + Math.sin(tMs / 110) * 0.08); }
    if (!!hover !== hoverOn) { hoverOn = !!hover; canvas.style.cursor = hoverOn ? CURSOR : ''; }
  }

  const camLook = new THREE.Vector3();
  function frame(now) {
    if (stopped) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(100, now - last); if (IS_MOBILE && dt < 30) return; last = now;
    let effDt = dt, zoom = 0;
    if (slowMo) {
      slowMo.elapsed += dt;
      const u = Math.min(1, slowMo.elapsed / slowMo.dur);
      const timeScale = u < 0.6 ? 0.15 : 0.15 + 0.85 * ((u - 0.6) / 0.4);
      effDt = dt * timeScale;
      zoom = Math.sin(u * Math.PI) * 0.22;
      if (!slowMo.wave2 && u >= 0.35) {
        slowMo.wave2 = true;
        fx.shockwave(slowMo.kx, slowMo.ky, 0xffd23f, 3.4, 0.55);
        fx.flash('#ffffff', 0.35, 160);
      }
    }
    tMs += effDt;
    if (!paused) sim.update(effDt);
    sync(paused ? 0 : effDt);
    backdrop.update(effDt); if (!paused) fx.update(effDt);
    hud.update(sim, tMs);
    if (slowMo && zoom > 0) {
      camLook.set(wx(slowMo.kx) * zoom, 0, camTarget.z + (wz(slowMo.ky) - camTarget.z) * zoom);
      camera.position.copy(camBase).lerp(camLook, zoom * 0.55).add(fx.shakeOff);
      camera.lookAt(camLook);
    } else {
      camera.position.copy(camBase).add(fx.shakeOff); camera.lookAt(camTarget);
    }
    const rawGl = gl.getContext && gl.getContext();
    const glLost = contextLost || !!(rawGl && typeof rawGl.isContextLost === 'function' && rawGl.isContextLost());
    if (!glLost) {
      gl.render(scene, camera);
    }
    q.update(dt / 1000, dt);
    window.__hunt = { fps: 1000 / Math.max(1, dt), calls: glLost ? 0 : gl.info.render.calls, contextLost: glLost };
  }
  function start() { last = performance.now(); raf = requestAnimationFrame(frame); tryA(() => { AudioManager.setMuted(SaveManager.isMuted()); }); return api; }
  function stop() {
    if (stopped) return; stopped = true; cancelAnimationFrame(raf); clearTimeout(endTimer); off.forEach((f) => f());
    removeEventListener('keydown', key); removeEventListener('resize', onResize);
    canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('lostpointercapture', up);
    canvas.removeEventListener('webglcontextlost', onContextLost, false);
    canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
    canvas.style.cursor = '';
    for (const v of bugViews.values()) { scene.remove(v.s, v.sh); v.s.material.dispose(); }
    bugViews.clear();
    for (const v of pickViews.values()) { scene.remove(v.s, v.glow); v.s.material.dispose(); v.glow.material.dispose(); }
    pickViews.clear();
    scene.remove(hunter, hShadow, aura, xh);
    hunterMat.dispose(); shGeo.dispose(); shMat.dispose(); auraGeo.dispose(); auraMat.dispose(); xhGeo.dispose(); xh.material.dispose();
    for (const t of [...Object.values(bugTex), ...Object.values(poseTex), ...Object.values(skillTex)]) t.dispose();
    fx.dispose(); backdrop.dispose(); hud.dispose();
    gl.dispose();
    try {
      if (!contextLost && typeof gl.forceContextLoss === 'function') gl.forceContextLoss();
    } catch (_) { /* ignore */ }
  }
  const api = { start, stop, togglePause, openPerkPicker, sim, hud, renderer: gl, camera };
  return api;
}
