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
import { installWebShortcutGuard } from '../../core/WebShortcutGuard.js';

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

// Procedural Canvas 2D programmer-office sprites for Bug Hunt 2.0 special bugs, Wave-5 boss & desk power-ups (zero raw emojis).
function procTex(size, drawFn) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  drawFn(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData = { aspect: 1 }; return t;
}

function drawHeisenBug(g, s) {
  const cx = s * 0.5, cy = s * 0.54;
  g.lineCap = 'round';
  // RGB-split glitch legs
  for (const [ox, col] of [[-5, '#22d3ee'], [5, '#e879f9'], [0, '#1e1b4b']]) {
    g.strokeStyle = col; g.lineWidth = 5;
    for (const side of [-1, 1]) {
      for (const dy of [-20, 0, 20]) {
        g.beginPath(); g.moveTo(cx + ox + side * 18, cy + dy); g.lineTo(cx + ox + side * 44, cy + dy + (dy > 0 ? 12 : -8)); g.stroke();
      }
    }
  }
  // Shimmering quantum carapace
  g.fillStyle = '#7c3aed'; g.strokeStyle = '#c4b5fd'; g.lineWidth = 4;
  g.beginPath(); g.ellipse(cx, cy, 30, 38, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#312e81'; g.beginPath(); g.ellipse(cx, cy - 34, 15, 11, 0, 0, Math.PI * 2); g.fill();
  // Glowing cyan eyes
  g.fillStyle = '#67e8f9'; g.beginPath(); g.arc(cx - 7, cy - 36, 4.2, 0, 7); g.arc(cx + 7, cy - 36, 4.2, 0, 7); g.fill();
  // Quantum "?" sigil on back
  g.fillStyle = '#ffffff'; g.font = '900 34px Consolas,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('?', cx, cy + 4);
}

function drawOverflowBug(g, s) {
  const cx = s * 0.5, cy = s * 0.54;
  g.lineCap = 'round';
  g.strokeStyle = '#334155'; g.lineWidth = 7;
  for (const side of [-1, 1]) {
    for (const dy of [-22, 0, 22]) {
      g.beginPath(); g.moveTo(cx + side * 24, cy + dy); g.lineTo(cx + side * 48, cy + dy + (dy > 0 ? 10 : -8)); g.stroke();
    }
  }
  // Heavy segmented orange-steel stack carapace
  g.fillStyle = '#475569'; g.strokeStyle = '#f97316'; g.lineWidth = 5;
  g.beginPath(); g.roundRect(cx - 34, cy - 38, 68, 76, 18); g.fill(); g.stroke();
  // Stacked memory frame bars
  for (let i = 0; i < 3; i++) {
    g.fillStyle = i === 1 ? '#fb923c' : '#94a3b8';
    g.fillRect(cx - 24, cy - 22 + i * 18, 48, 10);
  }
  // Glowing visor slit
  g.fillStyle = '#38bdf8'; g.fillRect(cx - 18, cy - 34, 36, 7);
  g.fillStyle = '#0f172a'; g.font = '900 13px Consolas,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('STACK', cx, cy - 17);
}

function drawBossHotfix(g, s) {
  const cx = s * 0.5, cy = s * 0.54;
  // Twin exhaust vents + armored cyber legs
  g.strokeStyle = '#1f2937'; g.lineWidth = 10; g.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (const dy of [-34, 0, 34]) {
      g.beginPath(); g.moveTo(cx + side * 38, cy + dy); g.lineTo(cx + side * 78, cy + dy + (dy > 0 ? 16 : -14)); g.stroke();
    }
  }
  // Crimson-obsidian hull
  g.fillStyle = '#18181b'; g.strokeStyle = '#ff3b5c'; g.lineWidth = 7;
  g.beginPath(); g.ellipse(cx, cy, 54, 62, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  // Warning hazard chevrons
  g.fillStyle = '#b91c1c'; g.beginPath(); g.roundRect(cx - 40, cy - 28, 80, 56, 14); g.fill();
  g.fillStyle = '#ffd23f'; g.fillRect(cx - 34, cy - 22, 68, 8); g.fillRect(cx - 34, cy + 16, 68, 8);
  // Menacing siren crown on top
  g.fillStyle = '#ff2a3c'; g.strokeStyle = '#fff3b0'; g.lineWidth = 4;
  g.beginPath(); g.roundRect(cx - 24, cy - 78, 48, 24, 8); g.fill(); g.stroke();
  g.fillStyle = '#fff8c4'; g.beginPath(); g.arc(cx, cy - 66, 7, 0, Math.PI * 2); g.fill();
  // Glowing PROD visor
  g.fillStyle = '#090d16'; g.fillRect(cx - 32, cy - 10, 64, 22);
  g.fillStyle = '#ff5e5e'; g.font = '900 18px Consolas,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('HOTFIX', cx, cy + 2);
}

function drawDeskPowerup(id) {
  return procTex(96, (g, s) => {
    const cx = s / 2, cy = s / 2;
    const cols = {
      espresso: ['#ff9800', '#2b1808'],
      rubber_duck: ['#ffd23f', '#2b2408'],
      firewall: ['#22d3ee', '#072434'],
      git_revert: ['#38bdf8', '#081e36'],
    };
    const [stroke, bg] = cols[id] || ['#ffd23f', '#141826'];
    g.fillStyle = bg; g.strokeStyle = stroke; g.lineWidth = 5;
    g.beginPath(); g.arc(cx, cy, 38, 0, Math.PI * 2); g.fill(); g.stroke();
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (id === 'espresso') {
      g.fillStyle = '#f8fafc'; g.fillRect(28, 40, 32, 28);
      g.strokeStyle = '#f8fafc'; g.lineWidth = 5;
      g.beginPath(); g.arc(62, 54, 9, -1.3, 1.3); g.stroke();
      g.fillStyle = '#ff9800';
      g.beginPath(); g.moveTo(46, 18); g.lineTo(36, 36); g.lineTo(46, 36); g.lineTo(42, 50); g.lineTo(56, 31); g.lineTo(46, 31); g.closePath(); g.fill();
    } else if (id === 'rubber_duck') {
      g.fillStyle = '#ffd23f';
      g.beginPath(); g.ellipse(46, 58, 22, 14, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(50, 36, 13, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff7a00';
      g.beginPath(); g.moveTo(61, 33); g.lineTo(76, 37); g.lineTo(61, 41); g.closePath(); g.fill();
      g.fillStyle = '#0f172a'; g.beginPath(); g.arc(54, 33, 3, 0, 7); g.fill();
    } else if (id === 'firewall') {
      g.fillStyle = 'rgba(34,211,238,0.22)'; g.strokeStyle = '#22d3ee'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(48, 20); g.lineTo(72, 30); g.lineTo(72, 52); g.lineTo(48, 74); g.lineTo(24, 52); g.lineTo(24, 30); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#a5f3fc'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(32, 42); g.lineTo(64, 42); g.moveTo(34, 54); g.lineTo(62, 54); g.moveTo(48, 30); g.lineTo(48, 42); g.stroke();
    } else {
      g.strokeStyle = '#38bdf8'; g.lineWidth = 5;
      g.beginPath(); g.arc(cx, cy, 20, 0.5, Math.PI * 1.85); g.stroke();
      g.fillStyle = '#38bdf8';
      g.beginPath(); g.moveTo(28, 34); g.lineTo(24, 18); g.lineTo(40, 24); g.closePath(); g.fill();
      g.fillStyle = '#e0f2fe'; g.beginPath(); g.arc(cx, cy, 5.5, 0, Math.PI * 2); g.fill();
    }
  });
}

const POWERUP_SPRITE_IDS = ['espresso', 'rubber_duck', 'firewall', 'git_revert'];
const TURRET_POOL_SIZE = 4;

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
  bugTex['bug-heisen'] = procTex(128, drawHeisenBug);
  bugTex['bug-overflow'] = procTex(128, drawOverflowBug);
  bugTex['boss-hotfix'] = procTex(192, drawBossHotfix);
  POSES.forEach((p, i) => { poseTex[p] = canvasTex(poseImgs[i], 192, devFallback); });
  SKILL_IDS.forEach((id, i) => { skillTex[id] = canvasTex(skillImgs[i], 96, (g, s) => { g.fillStyle = '#ffd23f'; g.fillRect(s * 0.2, s * 0.2, s * 0.6, s * 0.6); }); });
  POWERUP_SPRITE_IDS.forEach((id) => { skillTex[id] = drawDeskPowerup(id); });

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

  // Shared shield ring geometry for armored bug-overflow & boss-hotfix
  const shieldRingGeo = new THREE.RingGeometry(0.42, 0.50, 32); shieldRingGeo.rotateX(-Math.PI / 2);

  // Pooled 3D Rubber Duck desk turret meshes (zero per-frame allocs)
  const duckBodyGeo = new THREE.SphereGeometry(0.24, 14, 10); duckBodyGeo.scale(1.0, 0.78, 1.25);
  const duckHeadGeo = new THREE.SphereGeometry(0.15, 12, 10);
  const duckBeakGeo = new THREE.ConeGeometry(0.065, 0.16, 8); duckBeakGeo.rotateX(Math.PI / 2);
  const duckAntGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.16, 6);
  const duckTipGeo = new THREE.OctahedronGeometry(0.045, 0);
  const duckRingGeo = new THREE.RingGeometry(0.34, 0.42, 28); duckRingGeo.rotateX(-Math.PI / 2);
  const duckYellowMat = new THREE.MeshBasicMaterial({ color: 0xffd23f });
  const duckOrangeMat = new THREE.MeshBasicMaterial({ color: 0xff7a00 });
  const duckVisorMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  const duckCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const turretPool = [];
  for (let i = 0; i < TURRET_POOL_SIZE; i++) {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(duckBodyGeo, duckYellowMat); body.position.y = 0.22; grp.add(body);
    const head = new THREE.Mesh(duckHeadGeo, duckYellowMat); head.position.set(0, 0.42, 0.14); grp.add(head);
    const beak = new THREE.Mesh(duckBeakGeo, duckOrangeMat); beak.position.set(0, 0.40, 0.32); grp.add(beak);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.06), duckVisorMat); visor.position.set(0, 0.45, 0.25); grp.add(visor);
    const ant = new THREE.Mesh(duckAntGeo, duckVisorMat); ant.position.set(0, 0.60, 0.14); grp.add(ant);
    const tip = new THREE.Mesh(duckTipGeo, duckCyanMat); tip.position.set(0, 0.70, 0.14); grp.add(tip);
    const rMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
    const ring = new THREE.Mesh(duckRingGeo, rMat); ring.position.y = 0.04; grp.add(ring);
    grp.visible = false;
    scene.add(grp);
    turretPool.push({ grp, ring, rMat, tip, visor, recoil: 0, aimYaw: 0, id: null });
  }

  const bugViews = new Map(); // uid -> {s, sh, shieldMesh, deadAt}
  function bugView(b) {
    let v = bugViews.get(b.uid);
    if (!v) {
      const m = new THREE.SpriteMaterial({ map: bugTex[b.id] || bugTex['bug-null'], transparent: true, depthWrite: false });
      const s = new THREE.Sprite(m); s.scale.set(BUG_PX, BUG_PX, 1); scene.add(s);
      let shieldMesh = null;
      if (b.id === 'boss-hotfix' || b.id === 'bug-overflow' || b.boss || (b.maxShield || 0) > 0) {
        const sm = new THREE.MeshBasicMaterial({
          color: b.id === 'boss-hotfix' || b.boss ? 0xffd23f : 0x38bdf8,
          transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending,
        });
        shieldMesh = new THREE.Mesh(shieldRingGeo, sm);
        shieldMesh.position.y = 0.045;
        shieldMesh.visible = false;
        scene.add(shieldMesh);
      }
      v = { s, sh: mkShadow(1), shieldMesh, deadAt: 0, k: 1, a: 1 }; bugViews.set(b.uid, v);
    }
    return v;
  }
  const pickViews = new Map();
  function pickView(p) {
    let v = pickViews.get(p.uid);
    if (!v) {
      const glow = new THREE.Mesh(shGeo, new THREE.MeshBasicMaterial({ color: (p.def && p.def.color) || 0xffd23f, transparent: true, opacity: 0.35, depthWrite: false })); glow.scale.set(2.2, 1, 2.2); glow.position.y = 0.03; scene.add(glow);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: skillTex[p.id] || skillTex.espresso, transparent: true, depthWrite: false })); s.scale.set(0.6, 0.6, 1); scene.add(s);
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
  const webGuard = installWebShortcutGuard({ isMatchActive: () => !stopped && !ended });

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
  on('bossSpawn', (e = {}) => {
    const bx = e.x ?? e.bug?.x ?? 640, by = e.y ?? e.bug?.y ?? 240;
    fx.flash('#ff2a3c', 0.24, 240);
    fx.shake(260, 0.10);
    fx.shockwave(bx, by, 0xff3b5c, 2.4, 0.6);
    fx.burst(bx, by, 0xff3b5c, 22, 3.8, 2.8);
    hud.showToast('BOSS HOTFIX INCOMING!', '#ff4d6d');
    tryA(() => (AudioManager.bossRoar ? AudioManager.bossRoar() : AudioManager.alarm?.()));
  });
  on('bossTelegraph', (e = {}) => {
    const bx = e.x ?? e.bug?.x ?? 640, by = e.y ?? e.bug?.y ?? 360;
    fx.bossTelegraph(bx, by, e.r || e.radius || 140, e.delayMs || e.durMs || e.durationMs || 950, 0xff3b5c);
  });
  on('bossShieldBreak', (e = {}) => {
    const bx = e.x ?? e.bug?.x ?? 640, by = e.y ?? e.bug?.y ?? 360;
    fx.shockwave(bx, by, 0x38bdf8, 2.2, 0.52);
    fx.impactFlash(bx, by, 0x7dd3fc, 1.3, 0.16);
    fx.burst(bx, by, 0x38bdf8, 22, 4.2, 2.8);
    fx.shake(200, 0.08);
    fx.number(bx, by - 28, 'SHIELD BROKEN!', '#7dd3fc', 18);
    tryA(() => AudioManager.combo?.(2));
  });
  on('bossSlam', (e = {}) => {
    const bx = e.x ?? e.bug?.x ?? 640, by = e.y ?? e.bug?.y ?? 360;
    const rad = (e.r || e.radius || 140) * SC;
    fx.shockwave(bx, by, 0xff3b5c, rad, 0.45);
    fx.impactFlash(bx, by, 0xffd23f, Math.min(1.4, rad * 0.8), 0.15);
    fx.burst(bx, by, 0xff4d5e, 20, 4.2, 2.8);
    fx.shake(220, 0.09);
    tryA(() => (AudioManager.slamImpact ? AudioManager.slamImpact() : AudioManager.smashHit?.()));
  });
  on('bossDown', (e = {}) => {
    const bx = e.x ?? e.bug?.x ?? 640, by = e.y ?? e.bug?.y ?? 360;
    fx.killBurst(bx, by, '#ffd23f', 4);
    fx.shake(380, 0.14);
    fx.number(bx, by - 26, 'HOTFIX SHIPPED!', '#ffd23f', 22);
    hud.showToast('BOSS HOTFIX FIXED!', '#ffd23f');
    tryA(() => AudioManager.reward?.());
  });
  on('turretSpawn', (e = {}) => {
    const tx = e.x ?? e.turret?.x ?? sim.hunter.x, ty = e.y ?? e.turret?.y ?? sim.hunter.y;
    fx.shockwave(tx, ty, 0xffd23f, 1.3, 0.4);
    fx.burst(tx, ty, 0xffd23f, 14, 3.0, 2.4);
    fx.number(tx, ty - 24, 'DUCK TURRET!', '#ffd23f', 16);
    tryA(() => AudioManager.skillPickup?.('buff'));
  });
  on('turretZap', (e = {}) => {
    const x1 = e.fromX ?? e.x1 ?? e.turret?.x ?? sim.hunter.x;
    const y1 = e.fromY ?? e.y1 ?? e.turret?.y ?? sim.hunter.y;
    const x2 = e.toX ?? e.x2 ?? e.bug?.x ?? x1;
    const y2 = e.toY ?? e.y2 ?? e.bug?.y ?? y1;
    fx.turretZap(x1, y1, x2, y2, 0xffe066);
    const tid = e.turret?.id ?? e.turret?.uid ?? e.id;
    for (let i = 0; i < turretPool.length; i++) {
      const sl = turretPool[i];
      if (sl.grp.visible && (tid == null || sl.id === tid)) {
        sl.recoil = 1;
        sl.aimYaw = Math.atan2(wx(x2) - wx(x1), wz(y2) - wz(y1));
        if (tid != null) break;
      }
    }
    tryA(() => AudioManager.huntTurretZap?.());
  });
  on('turretEnd', (e = {}) => {
    const tx = e.x ?? e.turret?.x, ty = e.y ?? e.turret?.y;
    if (Number.isFinite(tx) && Number.isFinite(ty)) fx.burst(tx, ty, 0xffd23f, 10, 2.2, 2.0);
  });
  on('firewallPulse', (e = {}) => {
    const px = e.x ?? sim.hunter.x, py = e.y ?? sim.hunter.y;
    fx.firewallWave(px, py, e.r || e.radius || 260, 0x22d3ee);
    fx.shake(180, 0.07);
    fx.number(px, py - 28, 'FIREWALL PULSE!', '#22d3ee', 17);
    tryA(() => AudioManager.combo?.(2));
  });
  on('gitRevert', (e = {}) => {
    const gx = e.x ?? sim.hunter.x, gy = e.y ?? sim.hunter.y;
    fx.flash('#22d3ee', 0.22, 200);
    fx.shockwave(gx, gy, 0x38bdf8, 2.6, 0.6);
    fx.number(gx, gy - 28, 'GIT REVERT!', '#38bdf8', 17);
    tryA(() => AudioManager.huntTimeSlow?.());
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
    hover = null; let bd = 46, bossAlive = false;
    for (const b of sim.bugs) {
      const v = bugView(b);
      if (!b.alive) {
        if (!v.deadAt) { v.deadAt = tMs; v.s.material.map = bugTex['bug-dead']; v.s.material.color.set(0xffffff); }
        const k = Math.max(0, 1 - (tMs - v.deadAt) / 320);
        v.s.scale.set(BUG_PX * 1.4 * k, BUG_PX * 1.4 * k, 1); v.s.material.rotation = (1 - k) * 4.7; v.sh.visible = k > 0; v.s.visible = k > 0;
        if (v.shieldMesh) v.shieldMesh.visible = false;
        v.s.position.set(wx(b.x), 0.3, wz(b.y)); continue;
      }
      const isBoss = !!(b.boss || b.id === 'boss-hotfix');
      if (isBoss) bossAlive = true;
      const target = b.visible ? 1 : 0, spd = b.visible ? 14 : 8;
      v.k += (target - v.k) * Math.min(1, spd * dtMs / 1000);
      let a = v.k; if (b.visible && b.blink) a *= 0.55 + Math.sin(now / 90) * 0.35;
      if (b.id === 'bug-heisen' && b.visible) a *= 0.72 + 0.28 * Math.sin(tMs / 65 + b.uid);
      v.s.material.opacity = a; v.s.visible = v.k > 0.02; v.sh.visible = v.s.visible;
      const sizeMul = isBoss ? 1.95 : (b.id === 'bug-overflow' ? 1.24 : (b.id === 'bug-scarab' || b.id === 'bug-robot' ? 1.1 : 1));
      const sc = BUG_PX * (0.4 + 0.6 * v.k) * sizeMul;
      const jitX = b.id === 'bug-heisen' && b.visible ? Math.sin(Math.floor(tMs / 70) * 12.7 + b.uid) * 0.045 : 0;
      v.s.scale.set(sc, sc, 1); v.sh.scale.set(sc / 0.72 * ((b.radius || 22) / 22), 1, sc / 0.72 * ((b.radius || 22) / 22));
      v.s.position.set(wx(b.x) + jitX, (isBoss ? 0.58 : 0.3) + 0.025 * Math.sin(tMs / 120 + b.uid), wz(b.y)); v.sh.position.set(wx(b.x), 0.02, wz(b.y));
      if (v.shieldMesh) {
        const hasSh = v.s.visible && (b.shield || 0) > 0;
        v.shieldMesh.visible = hasSh;
        if (hasSh) {
          const shScale = (isBoss ? 1.85 : 1.15) * (1 + 0.07 * Math.sin(tMs / 100 + b.uid));
          v.shieldMesh.position.set(wx(b.x), 0.048, wz(b.y));
          v.shieldMesh.scale.set(shScale, 1, shScale);
          v.shieldMesh.material.opacity = 0.55 + 0.30 * Math.sin(tMs / 90 + b.uid);
        }
      }
      if (Math.hypot(b.vx, b.vy) > 30) v.s.material.rotation = Math.atan2(b.vy, b.vx) * 0.1;
      // tint by state: wounded = redder; recent hit = white flash
      const dmg = 1 - b.hp / Math.max(1, b.maxHp);
      if (now < b.flashUntil) v.s.material.color.setRGB(2.6, 2.6, 2.6); else v.s.material.color.setRGB(1, 1 - dmg * 0.55, 1 - dmg * 0.55);
      if (b.visible) { const d = Math.hypot(b.x - mouse.x, b.y - mouse.y); if (d < bd) { bd = d; hover = b; } }
    }

    // reactive bug.c monitor states (boss crimson scanline + git_revert cyan time-slow)
    const timeSlowOn = Boolean((sim.effects && sim.effects.git_revert) || (sim.timeSlowUntil && sim.timeSlowUntil > now));
    if (backdrop.setBossAlert) backdrop.setBossAlert(bossAlive);
    if (backdrop.setTimeSlow) backdrop.setTimeSlow(timeSlowOn);

    // pooled 3D Rubber Duck desk turrets (sim.turrets[])
    const turrets = Array.isArray(sim.turrets) ? sim.turrets : [];
    let ti = 0;
    for (let i = 0; i < turrets.length && ti < turretPool.length; i++) {
      const tu = turrets[i];
      if (!tu || (tu.alive === false) || (tu.endsAt && tu.endsAt <= now)) continue;
      const sl = turretPool[ti++];
      sl.id = tu.id ?? tu.uid ?? i;
      sl.grp.visible = true;
      sl.recoil = Math.max(0, sl.recoil - dtMs / 180);
      const bobT = 0.04 * Math.sin(tMs / 140 + i) + sl.recoil * 0.11;
      sl.grp.position.set(wx(tu.x), bobT, wz(tu.y));
      if (Number.isFinite(tu.aimX) && Number.isFinite(tu.aimY)) {
        sl.aimYaw = Math.atan2(wx(tu.aimX) - wx(tu.x), wz(tu.aimY) - wz(tu.y));
      } else {
        sl.aimYaw += dtMs * 0.0012;
      }
      sl.grp.rotation.y = sl.aimYaw;
      const pulse = 1 + 0.10 * Math.sin(tMs / 130 + i) + sl.recoil * 0.25;
      sl.ring.scale.set(pulse, 1, pulse);
      sl.rMat.opacity = 0.42 + 0.22 * Math.sin(tMs / 120) + sl.recoil * 0.35;
    }
    for (; ti < turretPool.length; ti++) {
      turretPool[ti].grp.visible = false;
      turretPool[ti].id = null;
    }

    // pickups
    for (const p of sim.pickups) {
      if (!p.alive) continue; const v = pickView(p), remain = p.diesAt - now;
      v.s.position.set(wx(p.x), 0.45 + Math.sin(tMs / 190) * 0.07, wz(p.y)); v.glow.position.x = wx(p.x); v.glow.position.z = wz(p.y);
      v.glow.scale.setScalar(2 + Math.sin(tMs / 220) * 0.35); v.glow.scale.y = 1;
      v.s.material.opacity = remain < 1500 ? 0.4 + Math.sin(now / 90) * 0.4 : 1;
    }
    if (bugViews.size > 64) for (const [uid, v] of bugViews) if (v.deadAt && tMs - v.deadAt > 400) {
      scene.remove(v.s, v.sh); v.s.material.dispose();
      if (v.shieldMesh) { scene.remove(v.shieldMesh); v.shieldMesh.material.dispose(); }
      bugViews.delete(uid);
    }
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
    try { webGuard.dispose(); } catch (_) { /* ignore */ }
    removeEventListener('keydown', key); removeEventListener('resize', onResize);
    canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('lostpointercapture', up);
    canvas.removeEventListener('webglcontextlost', onContextLost, false);
    canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
    canvas.style.cursor = '';
    for (const v of bugViews.values()) {
      scene.remove(v.s, v.sh); v.s.material.dispose();
      if (v.shieldMesh) { scene.remove(v.shieldMesh); v.shieldMesh.material.dispose(); }
    }
    bugViews.clear();
    for (const sl of turretPool) {
      scene.remove(sl.grp); sl.rMat.dispose(); sl.visor.geometry.dispose();
    }
    duckBodyGeo.dispose(); duckHeadGeo.dispose(); duckBeakGeo.dispose(); duckAntGeo.dispose(); duckTipGeo.dispose(); duckRingGeo.dispose();
    duckYellowMat.dispose(); duckOrangeMat.dispose(); duckVisorMat.dispose(); duckCyanMat.dispose();
    shieldRingGeo.dispose();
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
