// Arena 3D view: VS Code code-file ground, level-scaled stickman devs, bug sprites, code-block obstacles, THE DEADLINE.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
// Reads the adapter from arena/source.js each frame (diffing maps; no per-frame allocation in the hot path).
// World px -> scene units: x*S, y*S (ground is the XZ plane, world y maps to scene z), S = 0.01.
import * as THREE from 'three';
import { CODE_SNIPPETS, SYNTAX_HEX } from './snippets.js';
import { hatById } from '../../data/cosmetics.js';
import { qualityFromUrl, IS_MOBILE } from '../core/Quality.js';
import { AudioManager } from '../../core/AudioManager.js';

const sfx = (fn, ...a) => { try { AudioManager[fn] && AudioManager[fn](...a); } catch (_) { /* audio optional */ } };

export const S = 0.01;
const WORLD_W = 6000, WORLD_H = 3375;
const BASE_FOV = 40;
const LEVEL_SCALES = [0.70, 0.88, 1.05, 1.22, 1.40, 1.58];       // mirrors MultiPlayScene
const LEVEL_XP = [0, 60, 600, 1800, 4500, 10000];                  // mirrors server XP curve
export const LEVEL_TITLES = ['Intern', 'Fresher', 'Junior', 'Middle', 'Senior', 'Super Senior'];
const BUG_SIZE = { 'bug-ladybug': 0.55, 'bug-null': 0.6, 'bug-race': 0.55, 'bug-beetle': 0.7, 'bug-toxic': 0.75, 'bug-scarab': 0.75, 'bug-robot': 0.9, 'bug-golden': 0.9, 'bug-dead': 0.6 };
const BUG_TEX = ['bug-beetle', 'bug-dead', 'bug-ladybug', 'bug-null', 'bug-race', 'bug-robot', 'bug-scarab', 'bug-toxic'];
const EVENT_TINT = { prod_down: 0xff6a6a, hackathon: 0xff7bff, deadline_boss: 0xff5a4a, friday_deploy: 0xffc060 };
const PRESET = { low: { pr: 0.85, ground: 1024 }, med: { pr: 1, ground: 1024 }, high: { pr: 1.5, ground: 2048 } };

export const ARENA_PICKUP_META = {
  med:    { color: 0x59e08a, hex: '#59e08a', ring: 0xa7f3d0, tag: 'MED' },
  coffee: { color: 0xffb347, hex: '#ffb347', ring: 0xffd23f, tag: 'ESPRESSO' },
  duck:   { color: 0xffd23f, hex: '#ffd23f', ring: 0x39c2ff, tag: 'DUCK' },
  hotfix: { color: 0x0ac8b9, hex: '#0ac8b9', ring: 0xff4f8b, tag: 'HOTFIX' },
};

/** Zero-schema pickup kind decoder (mirrors server/game/rules.js parseArenaPickupKind). */
export function parseArenaPickupKind(id) {
  const s = String(id || '').toLowerCase();
  if (s.startsWith('coffee_')) return 'coffee';
  if (s.startsWith('duck_')) return 'duck';
  if (s.startsWith('hotfix_')) return 'hotfix';
  if (s.startsWith('med_')) return 'med';
  return 'med';
}

export function levelScale(lv, xp) {
  const i = Math.max(0, Math.min(5, (lv | 0) - 1));
  if (i === 5) return LEVEL_SCALES[5];
  const t = Math.max(0, Math.min(1, ((xp | 0) - LEVEL_XP[i]) / Math.max(1, LEVEL_XP[i + 1] - LEVEL_XP[i])));
  return LEVEL_SCALES[i] + (LEVEL_SCALES[i + 1] - LEVEL_SCALES[i]) * t;
}
export const levelTitle = (lv) => LEVEL_TITLES[Math.max(0, Math.min(5, (lv | 0) - 1))];

const badgeCache = new Map();
function badgeTex(kind) {
  let t = badgeCache.get(kind); if (t) return t;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (kind === 'crown') {
    g.fillStyle = 'rgba(10,16,28,0.72)';
    g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffd23f'; g.strokeStyle = '#7a4d04'; g.lineWidth = 3;
    g.beginPath();
    g.moveTo(13, 44); g.lineTo(16, 20); g.lineTo(26, 31); g.lineTo(32, 16);
    g.lineTo(38, 31); g.lineTo(48, 20); g.lineTo(51, 44); g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = '#fff5b8'; g.fillRect(15, 45, 34, 5);
  } else if (kind === 'stun') {
    g.strokeStyle = 'rgba(255,210,63,0.75)'; g.lineWidth = 3;
    g.beginPath(); g.arc(32, 32, 22, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffd23f'; g.strokeStyle = '#3b2400'; g.lineWidth = 2.5;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, rad = i % 2 === 0 ? 19 : 7;
      const x = 32 + Math.cos(a) * rad, y = 32 + Math.sin(a) * rad;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fill(); g.stroke();
  } else if (kind === 'broken') {
    g.fillStyle = '#ff4d4f'; g.strokeStyle = '#ffd23f'; g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6, rad = i % 2 === 0 ? 27 : 14;
      const x = 32 + Math.cos(a) * rad, y = 32 + Math.sin(a) * rad;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffffff'; g.font = '900 22px Consolas,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('!', 32, 33);
  } else if (kind === 'toxic') {
    g.fillStyle = 'rgba(12,28,16,0.82)'; g.strokeStyle = '#7ed957'; g.lineWidth = 3;
    g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#7ed957';
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
      g.beginPath(); g.arc(32 + Math.cos(a) * 10, 32 + Math.sin(a) * 10, 7.5, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#0c1c10'; g.beginPath(); g.arc(32, 32, 5.5, 0, Math.PI * 2); g.fill();
  } else {
    // Cosmetic hat badge (hex dev crest with 2-letter hat monogram, zero raw emojis)
    const h = hatById(kind.slice(4));
    const col = (h && typeof h.color === 'string' && /^#/.test(h.color)) ? h.color : '#39c2ff';
    const mono = String((h && h.name) || kind.slice(4) || 'HT').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || 'HT';
    g.fillStyle = '#0c1526'; g.strokeStyle = col; g.lineWidth = 4;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 3;
      const x = 32 + Math.cos(a) * 25, y = 32 + Math.sin(a) * 25;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#eef4ff'; g.font = '800 22px Consolas,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(mono, 32, 33);
  }
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; badgeCache.set(kind, t); return t;
}
function mkSprite(tex, size, cx = 0.5, cy = 0.5) {
  const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const s = new THREE.Sprite(m); s.scale.set(size, size, 1); s.center.set(cx, cy); return s;
}

export function createArenaView({ canvas, source, quality = qualityFromUrl() }) {
  const P = PRESET[quality] || PRESET.low;
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance', precision: IS_MOBILE ? 'mediump' : 'highp' });
  gl.setClearColor(0x0a0e16, 1);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0a0e16, 0.0135);
  const camera = new THREE.PerspectiveCamera(BASE_FOV, 16 / 9, 0.5, 120);
  const camT = new THREE.Vector3(30, 0, 17), camWant = new THREE.Vector3(), camVel = new THREE.Vector3();
  const PITCH = 1.0;
  let camDist = 12, camDistCur = 12, trauma = 0, hitstopLeft = 0, fovKick = 0, reducedMotion = false;
  let vw = 1, vh = 1, tNow = 0, rawT = 0, frame = 0, contextLost = false, disposed = false;
  const localPos = { x: WORLD_W / 2, y: WORLD_H / 2, has: false };
  const ownedGeos = [], ownedMats = [], ownedTexs = [];
  const trackGeo = (g) => { ownedGeos.push(g); return g; };
  const trackMat = (m) => { ownedMats.push(m); return m; };
  const trackTex = (t) => { ownedTexs.push(t); return t; };

  function addTrauma(amt) {
    const scaled = reducedMotion ? amt * 0.18 : amt;
    trauma = Math.min(1, Math.max(trauma, scaled));
  }
  function triggerHitstop(ms = 42, fovDeg = 2.0) {
    if (reducedMotion) return;
    const sec = Math.max(0.035, Math.min(0.055, (Number(ms) || 42) / 1000));
    hitstopLeft = Math.max(hitstopLeft, sec);
    fovKick = Math.max(fovKick, Math.min(4.0, Math.max(0, Number(fovDeg) || 0)));
  }
  function setReducedMotion(v) {
    reducedMotion = !!v;
    if (reducedMotion) {
      hitstopLeft = 0;
      fovKick = 0;
      trauma = 0;
      if (Math.abs(camera.fov - BASE_FOV) > 0.01) {
        camera.fov = BASE_FOV;
        camera.updateProjectionMatrix();
      }
    }
  }

  // ---------- textures ----------
  const loader = new THREE.TextureLoader();
  const bugTex = {};
  for (const k of BUG_TEX) { const t = loader.load(new URL(`../../../assets/bugs/${k}.png`, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; bugTex[k] = t; }
  const bossTex = loader.load(new URL('../../../assets/boss/deadline.png', import.meta.url).href); bossTex.colorSpace = THREE.SRGBColorSpace;

  // ---------- ground: dim code file tile + line-number gutter ----------
  const tileCv = document.createElement('canvas'); tileCv.width = P.ground; tileCv.height = P.ground >> 1;
  {
    const g = tileCv.getContext('2d'), W = tileCv.width, H = tileCv.height, k = W / 1024;
    g.fillStyle = '#12161f'; g.fillRect(0, 0, W, H);
    g.font = `${Math.round(11 * k)}px Consolas,"Courier New",monospace`; g.textBaseline = 'top';
    const pools = CODE_SNIPPETS['code-block'].concat(CODE_SNIPPETS.desk, CODE_SNIPPETS.whiteboard);
    let y = 2 * k, pi = 3;
    while (y < H) {
      const sn = pools[pi++ % pools.length];
      for (const line of sn) { let x = 14 * k; for (const tok of line) { g.fillStyle = tok.c; g.globalAlpha = 0.20; g.fillText(tok.t, x, y); x += g.measureText(tok.t).width; } y += 16 * k; if (y > H) break; }
      y += 16 * k;
    }
    g.globalAlpha = 1;
  }
  const tileTex = trackTex(new THREE.CanvasTexture(tileCv)); tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping; tileTex.colorSpace = THREE.SRGBColorSpace;
  tileTex.repeat.set(WORLD_W / 1500, WORLD_H / 750);
  const groundMat = trackMat(new THREE.MeshBasicMaterial({ map: tileTex }));
  const groundGeo = trackGeo(new THREE.PlaneGeometry(WORLD_W * S, WORLD_H * S));
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(WORLD_W * S / 2, 0, WORLD_H * S / 2); scene.add(ground);
  {
    const gc = document.createElement('canvas'); gc.width = 96; gc.height = 512;
    const g = gc.getContext('2d'); g.fillStyle = '#0c1018'; g.fillRect(0, 0, 96, 512); g.fillStyle = '#2b3347'; g.fillRect(93, 0, 3, 512);
    g.font = '13px Consolas,monospace'; g.fillStyle = '#58637d'; g.textAlign = 'right';
    for (let i = 0; i < 16; i++) g.fillText(String(i + 1), 78, 6 + i * 32 + 12);
    const gt = trackTex(new THREE.CanvasTexture(gc)); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(1, WORLD_H / 512);
    const gutGeo = trackGeo(new THREE.PlaneGeometry(96 * S * 1.5, WORLD_H * S));
    const gutMat = trackMat(new THREE.MeshBasicMaterial({ map: gt }));
    const gut = new THREE.Mesh(gutGeo, gutMat);
    gut.rotation.x = -Math.PI / 2; gut.position.set(96 * S * 0.75, 0.01, WORLD_H * S / 2); scene.add(gut);
    // Subtle IDE indentation floor grid (1 draw call, zero per-frame alloc)
    const gridPts = [];
    const maxX = WORLD_W * S, maxZ = WORLD_H * S, step = 4.0;
    for (let x = step; x < maxX; x += step) { gridPts.push(x, 0.015, 0, x, 0.015, maxZ); }
    for (let z = step; z < maxZ; z += step) { gridPts.push(0, 0.015, z, maxX, 0.015, z); }
    const gridGeo = trackGeo(new THREE.BufferGeometry());
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3));
    const gridMat = trackMat(new THREE.LineBasicMaterial({ color: 0x264866, transparent: true, opacity: 0.22 }));
    scene.add(new THREE.LineSegments(gridGeo, gridMat));
    // Glowing crimson lint-error world border (dispose temp PlaneGeometry immediately)
    const tmpPlane = new THREE.PlaneGeometry(WORLD_W * S, WORLD_H * S);
    const borderGeo = trackGeo(new THREE.EdgesGeometry(tmpPlane));
    tmpPlane.dispose();
    const borderMat = trackMat(new THREE.LineBasicMaterial({ color: 0xff5252 }));
    const b = new THREE.LineSegments(borderGeo, borderMat);
    b.rotation.x = -Math.PI / 2; b.position.set(WORLD_W * S / 2, 0.025, WORLD_H * S / 2); scene.add(b);
    const innerPlane = new THREE.PlaneGeometry((WORLD_W - 80) * S, (WORLD_H - 80) * S);
    const innerGeo = trackGeo(new THREE.EdgesGeometry(innerPlane));
    innerPlane.dispose();
    const innerMat = trackMat(new THREE.LineBasicMaterial({ color: 0xff8a65, transparent: true, opacity: 0.45 }));
    const b2 = new THREE.LineSegments(innerGeo, innerMat);
    b2.rotation.x = -Math.PI / 2; b2.position.set(WORLD_W * S / 2, 0.022, WORLD_H * S / 2); scene.add(b2);
  }

  // ---------- shared geometry / materials ----------
  const blobGeo = trackGeo(new THREE.CircleGeometry(0.28, 14)); blobGeo.rotateX(-Math.PI / 2);
  const blobMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
  const limbGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6)); limbGeo.translate(0, -0.15, 0);
  const torsoGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.36, 6));
  const headGeo = trackGeo(new THREE.SphereGeometry(0.13, 12, 10));
  const lapGeo = trackGeo(new THREE.BoxGeometry(0.3, 0.2, 0.025)); lapGeo.translate(0, 0.1, 0);
  const lapBase = trackGeo(new THREE.BoxGeometry(0.3, 0.02, 0.2));
  const shieldGeo = trackGeo(new THREE.SphereGeometry(0.62, 12, 8));
  const shieldMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x39c2ff, transparent: true, opacity: 0.28, depthWrite: false }));
  const ringGeo = trackGeo(new THREE.RingGeometry(0.9, 1, 40)); ringGeo.rotateX(-Math.PI / 2);
  const discGeo = trackGeo(new THREE.CircleGeometry(1, 40)); discGeo.rotateX(-Math.PI / 2);
  const slabGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1)); slabGeo.translate(0, 0.5, 0);
  const planeGeo = trackGeo(new THREE.PlaneGeometry(1, 1)); planeGeo.rotateX(-Math.PI / 2);
  const hpBackMat = trackMat(new THREE.SpriteMaterial({ color: 0x151a26, transparent: true, depthTest: false }));
  const hpFillMat = trackMat(new THREE.SpriteMaterial({ color: 0x59e08a, transparent: true, depthTest: false }));
  const lapScreenOk = trackMat(new THREE.MeshBasicMaterial({ color: 0x39c2ff })), lapScreenDead = trackMat(new THREE.MeshBasicMaterial({ color: 0xff4040 })), lapGray = trackMat(new THREE.MeshBasicMaterial({ color: 0x9aa3b8 }));
  const headMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf2e2cf }));

  // ---------- players ----------
  const players = new Map();
  const hex = (n) => (n >>> 0) & 0xffffff;
  function makePlayer(sid, p) {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const mat = new THREE.MeshBasicMaterial({ color: hex(p.color) });
    const torso = new THREE.Mesh(torsoGeo, mat); torso.position.y = 0.55; body.add(torso);
    const head = new THREE.Mesh(headGeo, headMat); head.position.y = 0.86; body.add(head);
    const mk = (x, y) => { const g = new THREE.Group(); g.position.set(x, y, 0); const m = new THREE.Mesh(limbGeo, mat); g.add(m); body.add(g); return g; };
    const armL = mk(-0.1, 0.72), armR = mk(0.1, 0.72), legL = mk(-0.06, 0.37), legR = mk(0.06, 0.37);
    const lap = new THREE.Group(); lap.position.set(0, -0.28, 0.0); lap.rotation.x = -0.4; armR.add(lap);
    const lapScreen = new THREE.Mesh(lapGeo, lapScreenOk); lapScreen.position.set(0, 0.0, 0); lapScreen.rotation.x = -0.3; lap.add(lapScreen);
    lap.add(new THREE.Mesh(lapBase, lapGray));
    const blob = new THREE.Mesh(blobGeo, blobMat); blob.position.y = 0.012; root.add(blob);
    const shield = new THREE.Mesh(shieldGeo, shieldMat); shield.position.y = 0.55; shield.visible = false; root.add(shield);
    const label = mkSprite(null, 1, 0.5, 0); label.material.map = null; label.visible = true;
    const lcv = document.createElement('canvas'); lcv.width = 320; lcv.height = 80;
    const ltex = new THREE.CanvasTexture(lcv); ltex.colorSpace = THREE.SRGBColorSpace; label.material.map = ltex; label.material.needsUpdate = true; label.material.depthTest = false;
    label.scale.set(1.6, 0.4, 1); label.renderOrder = 10; root.add(label);
    const hat = mkSprite(null, 0.34, 0.5, 0); hat.visible = false; root.add(hat);
    const crown = mkSprite(badgeTex('crown'), 0.4, 0.5, 0); crown.visible = false; root.add(crown);
    const status = mkSprite(badgeTex('stun'), 0.34, 0.5, 0); status.visible = false; root.add(status);
    const hpB = new THREE.Sprite(hpBackMat), hpF = new THREE.Sprite(hpFillMat.clone()); hpB.center.set(0.5, 0.5); hpF.center.set(0, 0.5);
    hpB.renderOrder = 11; hpF.renderOrder = 12; root.add(hpB, hpF);
    const r = { sid, root, body, mat, torso, head, armL, armR, legL, legR, lap, lapScreen, shield, label, lcv, ltex, hat, hatId: '', crown, status, hpB, hpF, labelKey: '', seen: 0,
      x: p.x, y: p.y, lx: p.x, ly: p.y, face: 0, actSeq: p.action_seq | 0, actT: -9, actKind: '', brokenSeq: p.broken_seq | 0, scale: 1, hit: 0, ringT: -9 };
    scene.add(root); return r;
  }
  function paintLabel(r, p, isMe, bounty, away) {
    const g = r.lcv.getContext('2d'); g.clearRect(0, 0, 320, 80);
    const nm = (p.isBot ? '' : '') + (p.name || '?');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 28px "Segoe UI",system-ui,sans-serif';
    let w = g.measureText(nm).width; const tag = p.isBot ? 'BOT' : '';
    const tw = tag ? 56 : 0, total = w + tw, x0 = 160 - total / 2;
    g.fillStyle = 'rgba(8,12,22,0.72)'; g.beginPath(); g.roundRect(x0 - 10, 8, total + 20, 40, 10); g.fill();
    if (tag) { g.fillStyle = '#39c2ff'; g.beginPath(); g.roundRect(x0, 14, 48, 28, 6); g.fill(); g.fillStyle = '#06121f'; g.font = 'bold 20px monospace'; g.fillText(tag, x0 + 24, 29); }
    g.font = 'bold 28px "Segoe UI",system-ui,sans-serif'; g.fillStyle = isMe ? '#ffd23f' : p.broken ? '#ff8a8a' : '#ffffff'; g.fillText(nm, x0 + tw + w / 2, 29);
    g.font = '18px monospace'; g.fillStyle = away ? '#ff9800' : bounty ? '#ffd700' : '#9fb0d0';
    g.fillText(away ? '[LAG] lagging...' : bounty ? `TECH LEAD  +${bounty} XP bounty` : `Lv${p.level | 0} ${levelTitle(p.level)}`, 160, 64);
    r.ltex.needsUpdate = true;
  }
  const stN = { now: 0 };
  function updatePlayer(r, p, dt, isMe, st) {
    // position: local = predicted, remote = smoothed toward server
    let tx = p.x, ty = p.y;
    if (isMe && localPos.has) { tx = localPos.x; ty = localPos.y; r.x = tx; r.y = ty; }
    else { const k = Math.min(1, 8 * dt); r.x += (tx - r.x) * k; r.y += (ty - r.y) * k; }
    const mvx = r.x - r.lx, mvy = r.y - r.ly; r.lx = r.x; r.ly = r.y;
    const speed = Math.hypot(mvx, mvy) / Math.max(dt, 1e-3);
    const moving = speed > 30;
    if (moving) { const want = Math.atan2(mvx, mvy); let d = want - r.face; d = Math.atan2(Math.sin(d), Math.cos(d)); r.face += d * Math.min(1, 14 * dt); }
    const sc = levelScale(p.level, p.xp); r.scale += (sc - r.scale) * Math.min(1, 6 * dt);
    const s = r.scale; r.root.scale.setScalar(s); r.root.position.set(r.x * S, 0, r.y * S);
    r.body.rotation.y = r.face;
    // action triggers (server action_seq; local swings are triggered by input via view.localAct)
    if ((p.action_seq | 0) !== r.actSeq) { r.actSeq = p.action_seq | 0; if (!isMe) { r.actKind = p.action || 'smash'; r.actT = tNow; } }
    const broken = !!p.broken;
    const at = tNow - r.actT, acting = at >= 0 && at < 0.4;
    const swing = Math.sin(tNow * 13) * 0.9;
    r.armL.rotation.x = moving ? -swing : 0; r.legL.rotation.x = moving ? swing : 0; r.legR.rotation.x = moving ? -swing : 0;
    r.armR.rotation.x = moving ? swing * 0.6 - 0.3 : -0.4;
    let hop = 0;
    if (acting) {
      const u = at / 0.4, k = Math.sin(u * Math.PI);
      if (r.actKind === 'kick') { r.body.rotation.y += u * Math.PI * 4; r.legR.rotation.x = -1.5 * k; }
      else if (r.actKind === 'jump') { hop = 0.5 * k; }
      else if (r.actKind === 'parry') { r.armR.rotation.x = -1.4; r.armL.rotation.x = -1.4; }
      else { r.armR.rotation.x = -2.6 * k; }
    }
    if (broken) { r.body.rotation.z = 1.45; r.body.position.y = 0.12; r.armR.rotation.x = 0.2; r.legL.rotation.x = r.legR.rotation.x = 0; r.lapScreen.material = lapScreenDead; }
    else { r.body.rotation.z = 0; r.body.position.y = hop; r.lapScreen.material = lapScreenOk; }
    r.shield.visible = !!p.shielded && !broken;
    // overlays above the head
    const top = 1.02 * s;
    r.label.position.y = top + 0.34; r.label.scale.set(1.6, 0.4, 1);
    const hatId = p.hat || '';
    if (hatId !== r.hatId) { r.hatId = hatId; const hDef = hatId ? hatById(hatId) : null; if (hDef && hDef.id && hDef.id !== 'none') { r.hat.material.map = badgeTex('hat:' + hatId); r.hat.material.needsUpdate = true; r.hat.visible = true; } else r.hat.visible = false; }
    r.hat.position.y = top - 0.04;
    const crowned = st.crownSid === r.sid && !!r.sid;
    r.crown.visible = crowned; r.crown.position.y = top + (r.hat.visible ? 0.3 : 0.05); r.crown.scale.set(0.5, 0.5, 1);
    const stunned = (p.stunnedUntil || 0) > source.srvNow();
    r.status.visible = stunned || broken; if (r.status.visible) { r.status.material.map = badgeTex(broken ? 'broken' : 'stun'); r.status.position.y = top + 0.02; r.status.material.rotation = broken ? 0 : tNow * 3; }
    const bounty = crowned ? st.bounty : 0;
    const away = !isMe && !!p.away;
    const key = `${p.name}|${p.isBot ? 1 : 0}|${p.level}|${isMe ? 1 : 0}|${broken ? 1 : 0}|${bounty}|${away ? 1 : 0}`;
    if (key !== r.labelKey) { r.labelKey = key; paintLabel(r, p, isMe, bounty, away); }
    const hp = p.maxHealth ? p.health / p.maxHealth : 1, showHp = isMe || hp < 0.999;
    r.hpB.visible = r.hpF.visible = showHp && !broken;
    if (showHp) { r.hpB.position.set(0, top + 0.12, 0); r.hpB.scale.set(0.74, 0.1, 1); r.hpF.position.set(-0.35, top + 0.12, 0); r.hpF.scale.set(0.7 * Math.max(0.001, hp), 0.07, 1); r.hpF.material.color.setHex(hp > 0.5 ? 0x59e08a : hp > 0.25 ? 0xffd23f : 0xff5252); }
    r.blobS = s; r.blobWas = 0;
  }

  // ---------- bugs ----------
  const bugs = new Map();
  function makeBug(id, b) {
    const key = b.kind === 'bug-golden' ? 'bug-ladybug' : (bugTex[b.kind] ? b.kind : 'bug-null');
    const m = new THREE.SpriteMaterial({ map: bugTex[key], transparent: true, depthWrite: false });
    if (b.kind === 'bug-golden') m.color.setHex(0xffd700);
    const spr = new THREE.Sprite(m); spr.center.set(0.5, 0.12); scene.add(spr);
    return { id, spr, m, x: b.x, y: b.y, size: BUG_SIZE[b.kind] || 0.6, hitSeq: b.hit_seq | 0, flash: 0, flip: 1, seen: 0, golden: b.kind === 'bug-golden', ph: (id.length * 7.3) % 6 };
  }
  // ---------- pickups / clouds (distinct 3D Office Power-Up badges + ground rings) ----------
  const pickups = new Map(), clouds = new Map();
  function makePickupTex(kind) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.lineJoin = 'round'; g.lineCap = 'round';
    const drawHex = (rad, fill, stroke, lw = 3) => {
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        const x = 32 + Math.cos(a) * rad, y = 32 + Math.sin(a) * rad;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
      if (fill) { g.fillStyle = fill; g.fill(); }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
    };
    if (kind === 'coffee') {
      // Espresso Overclock: dark amber hex + steaming coffee mug + overclock spark
      drawHex(28, 'rgba(34,20,8,0.88)', '#ffb347', 3);
      g.fillStyle = '#f5d08a'; g.strokeStyle = '#6b3e10'; g.lineWidth = 2.5;
      g.beginPath(); g.roundRect(17, 26, 22, 20, 4); g.fill(); g.stroke();
      g.strokeStyle = '#ffd23f'; g.lineWidth = 3.2;
      g.beginPath(); g.arc(41, 35, 6, -Math.PI * 0.45, Math.PI * 0.45); g.stroke();
      g.fillStyle = '#4a250b'; g.fillRect(20, 29, 16, 4);
      g.strokeStyle = '#fff3c4'; g.lineWidth = 2.4;
      for (const sx of [23, 29, 35]) {
        g.beginPath(); g.moveTo(sx, 22); g.quadraticCurveTo(sx - 2, 18, sx + 1, 14); g.stroke();
      }
    } else if (kind === 'duck') {
      // Rubber Duck Debugger Shield: electric cyan hex + yellow rubber duck silhouette
      drawHex(28, 'rgba(8,26,40,0.88)', '#39c2ff', 3);
      g.fillStyle = '#ffd23f'; g.strokeStyle = '#7a5200'; g.lineWidth = 2.2;
      g.beginPath(); g.ellipse(30, 40, 14, 9, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.arc(36, 27, 8.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#ff7a1a';
      g.beginPath(); g.moveTo(43, 25); g.lineTo(52, 28); g.lineTo(43, 31); g.closePath(); g.fill();
      g.fillStyle = '#0c1526';
      g.beginPath(); g.arc(38.5, 25.5, 1.8, 0, Math.PI * 2); g.fill();
    } else if (kind === 'hotfix') {
      // Emergency Hotfix: cyber-teal & magenta hex + diagonal dev wrench / lightning bolt
      drawHex(28, 'rgba(8,28,32,0.88)', '#0ac8b9', 3);
      drawHex(22, null, '#ff4f8b', 1.8);
      g.fillStyle = '#e8ffff'; g.strokeStyle = '#0ac8b9'; g.lineWidth = 2;
      g.beginPath();
      g.moveTo(35, 13); g.lineTo(20, 34); g.lineTo(31, 34); g.lineTo(27, 51);
      g.lineTo(44, 29); g.lineTo(33, 29); g.closePath();
      g.fill(); g.stroke();
    } else {
      // Med Patch Kit: emerald hex + glowing first-aid cross
      drawHex(28, 'rgba(10,32,20,0.86)', '#59e08a', 3);
      g.fillStyle = '#59e08a';
      g.fillRect(26, 15, 12, 34); g.fillRect(15, 26, 34, 12);
      g.strokeStyle = '#eafff1'; g.lineWidth = 2.2;
      g.strokeRect(26, 15, 12, 34); g.strokeRect(15, 26, 34, 12);
    }
    const t = trackTex(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const pickupTexByKind = {
    med: makePickupTex('med'),
    coffee: makePickupTex('coffee'),
    duck: makePickupTex('duck'),
    hotfix: makePickupTex('hotfix'),
  };
  const pickupRingMats = {
    med: trackMat(new THREE.MeshBasicMaterial({ color: ARENA_PICKUP_META.med.color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })),
    coffee: trackMat(new THREE.MeshBasicMaterial({ color: ARENA_PICKUP_META.coffee.color, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending })),
    duck: trackMat(new THREE.MeshBasicMaterial({ color: ARENA_PICKUP_META.duck.ring, transparent: true, opacity: 0.68, depthWrite: false, blending: THREE.AdditiveBlending })),
    hotfix: trackMat(new THREE.MeshBasicMaterial({ color: ARENA_PICKUP_META.hotfix.color, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })),
  };
  const cloudMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x6bd45a, transparent: true, opacity: 0.32, depthWrite: false }));

  // ---------- obstacles (floating syntax-coloured code on a dark slab) ----------
  const obstacles = new Map();
  const slabMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x1b2030 }));
  function drawObstacle(o, ob, hitFlash) {
    const w = Math.max(32, ob.w | 0), h = Math.max(24, ob.h | 0), k = 1.4;
    const cv = o.cv; cv.width = Math.min(512, Math.round(w * k)); cv.height = Math.min(512, Math.round(h * k));
    const g = cv.getContext('2d'), sx = cv.width / w, fs = (h <= 90 ? 10 : 11) * sx, lh = fs + 3 * sx;
    g.fillStyle = hitFlash ? '#4a3a2a' : '#1e2230'; g.fillRect(0, 0, cv.width, cv.height);
    g.strokeStyle = '#3a4560'; g.lineWidth = 2; g.strokeRect(1, 1, cv.width - 2, cv.height - 2);
    g.font = `${fs}px Consolas,"Courier New",monospace`; g.textBaseline = 'top';
    let y = 4 * sx; for (const line of o.snippet) { let x = 5 * sx; for (const tok of line) { if (!tok.t) continue; g.fillStyle = tok.c || SYNTAX_HEX.default; g.fillText(tok.t, x, y); x += g.measureText(tok.t).width; } y += lh; }
    const dmg = ob.maxHp ? 1 - ob.hp / ob.maxHp : 0;
    if (dmg > 0.01) { g.strokeStyle = 'rgba(255,90,70,0.85)'; g.lineWidth = 1.5 * sx; const n = Math.ceil(dmg * 6); let sd = (o.seed | 0) || 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < n; i++) { g.beginPath(); let x = rnd() * cv.width, yy = rnd() * cv.height; g.moveTo(x, yy); for (let j = 0; j < 4; j++) { x += (rnd() - 0.5) * 40 * sx; yy += (rnd() - 0.2) * 30 * sx; g.lineTo(x, yy); } g.stroke(); } }
    o.tex.needsUpdate = true;
  }
  function makeObstacle(id, ob) {
    const pool = CODE_SNIPPETS[ob.kind] || CODE_SNIPPETS['code-block'];
    const snippet = pool[(Math.abs(ob.x * 31 + ob.y * 17) | 0) % pool.length];
    const cv = document.createElement('canvas'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 2;
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const top = new THREE.Mesh(planeGeo, mat), slab = new THREE.Mesh(slabGeo, slabMat);
    const w = ob.w * S, h = ob.h * S;
    slab.scale.set(w, 0.16, h); slab.position.set((ob.x + ob.w / 2) * S, 0, (ob.y + ob.h / 2) * S);
    top.scale.set(w, 1, h); top.position.set((ob.x + ob.w / 2) * S, 0.165, (ob.y + ob.h / 2) * S);
    scene.add(slab, top);
    const o = { id, slab, top, cv, tex, mat, snippet, seed: (Math.abs(ob.x * 13 + ob.y * 7) | 0) + 1, hp: ob.hp | 0, hitSeq: ob.hit_seq | 0, flashT: 0, seen: 0 };
    drawObstacle(o, ob, false); return o;
  }

  // ---------- boss ----------
  let boss = null;
  const bossSpr = new THREE.Sprite(trackMat(new THREE.SpriteMaterial({ map: bossTex, transparent: true, depthWrite: false }))); bossSpr.center.set(0.5, 0.04); bossSpr.scale.set(2.5, 3.05, 1); bossSpr.visible = false; scene.add(bossSpr);
  const bossAura = new THREE.Mesh(discGeo, trackMat(new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.18, depthWrite: false }))); bossAura.scale.setScalar(1.7); bossAura.visible = false; scene.add(bossAura);

  // ---------- pooled effects: rings (shockwave), Boss Slam clock-crosshairs, 3D sparks, Fever auras, pops ----------
  const rings = [];
  for (let i = 0; i < 20; i++) {
    const fill = new THREE.Mesh(discGeo, trackMat(new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0, depthWrite: false })));
    const edge = new THREE.Mesh(ringGeo, trackMat(new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0, depthWrite: false })));
    fill.position.y = edge.position.y = 0.05; fill.visible = edge.visible = false; scene.add(fill, edge);
    rings.push({ fill, edge, t0: 0, ms: 0, r: 0, mode: 0, x: 0, z: 0, busy: false });
  }
  function ring(xpx, ypx, rpx, ms, mode, color) { // mode 0 = telegraph (fill grows), 1 = expanding wave, 2 = hit flash
    let q = null; for (const c of rings) if (!c.busy) { q = c; break; } if (!q) q = rings[0];
    q.busy = true; q.t0 = tNow; q.ms = Math.max(0.05, ms / 1000); q.r = rpx * S; q.mode = mode;
    q.fill.position.x = q.edge.position.x = xpx * S; q.fill.position.z = q.edge.position.z = ypx * S;
    q.fill.material.color.setHex(color); q.edge.material.color.setHex(color); q.fill.visible = mode === 0; q.edge.visible = true; return q;
  }

  // Boss Slam 3D Clock-Crosshair Telegraphs (pooled, >78% crimson-gold detonation flash)
  const slamCrossPts = [];
  // 4 cardinal crosshair spokes
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, ca = Math.cos(a), sa = Math.sin(a);
    slamCrossPts.push(ca * 0.24, 0, sa * 0.24, ca * 1.06, 0, sa * 1.06);
  }
  // 12 alarm-clock radial hour ticks around rim
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12, ca = Math.cos(a), sa = Math.sin(a), r0 = (i % 3 === 0) ? 0.80 : 0.88;
    slamCrossPts.push(ca * r0, 0, sa * r0, ca * 1.0, 0, sa * 1.0);
  }
  const slamCrossGeo = trackGeo(new THREE.BufferGeometry());
  slamCrossGeo.setAttribute('position', new THREE.Float32BufferAttribute(slamCrossPts, 3));
  const clockHandGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.016, 0.88));
  clockHandGeo.translate(0, 0, -0.44);
  const slamInnerGeo = trackGeo(new THREE.RingGeometry(0.55, 0.63, 32));
  slamInnerGeo.rotateX(-Math.PI / 2);
  const SLAMS = 6, slams = [];
  for (let i = 0; i < SLAMS; i++) {
    const grp = new THREE.Group();
    grp.visible = false;
    grp.position.y = 0.055;
    const fill = new THREE.Mesh(discGeo, trackMat(new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.22, depthWrite: false })));
    const outer = new THREE.Mesh(ringGeo, trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.92, depthWrite: false })));
    const inner = new THREE.Mesh(slamInnerGeo, trackMat(new THREE.MeshBasicMaterial({ color: 0xff9800, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending })));
    const cross = new THREE.LineSegments(slamCrossGeo, trackMat(new THREE.LineBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.85 })));
    const hand = new THREE.Mesh(clockHandGeo, trackMat(new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, depthWrite: false })));
    outer.position.y = 0.004; inner.position.y = 0.006; cross.position.y = 0.01; hand.position.y = 0.014;
    grp.add(fill, outer, inner, cross, hand);
    scene.add(grp);
    slams.push({ grp, fill, outer, inner, cross, hand, xpx: 0, ypx: 0, r: 1, t0: 0, ms: 0.9, busy: false });
  }
  function spawnSlamTelegraph(m) {
    if (!m || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
    let q = null;
    for (const s of slams) if (!s.busy) { q = s; break; }
    if (!q) q = slams[0];
    q.busy = true; q.xpx = m.x; q.ypx = m.y; q.r = Math.max(40, Number(m.r) || 140) * S;
    q.t0 = tNow; q.ms = Math.max(0.25, (Number(m.ms) || 900) / 1000);
    q.grp.position.set(m.x * S, 0.055, m.y * S);
    q.grp.scale.setScalar(q.r);
    q.grp.visible = true;
    q.fill.scale.setScalar(0.08);
    q.hand.rotation.y = 0;
  }

  // Pooled 3D impact sparks (1 InstancedMesh draw call, zero per-frame alloc)
  const SPARKS = 48;
  const sparkGeo = trackGeo(new THREE.OctahedronGeometry(0.085, 0));
  const sparkMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
  const sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, SPARKS);
  sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparkMesh.frustumCulled = false;
  const sparkDummy = new THREE.Object3D();
  const sparkCol = new THREE.Color(0xffffff);
  const sparks = [];
  for (let i = 0; i < SPARKS; i++) {
    sparkDummy.position.set(0, -10, 0);
    sparkDummy.scale.set(0, 0, 0);
    sparkDummy.updateMatrix();
    sparkMesh.setMatrixAt(i, sparkDummy.matrix);
    sparkMesh.setColorAt(i, sparkCol);
    sparks.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.4, sz: 1, spin: 0 });
  }
  sparkMesh.instanceMatrix.needsUpdate = true;
  if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
  scene.add(sparkMesh);
  let sparkCursor = 0;
  let sparksActiveCount = 0;
  function emitSparks(xpx, ypx, count, colA, colB = colA, speedMul = 1) {
    const n = reducedMotion ? Math.max(2, Math.round(count * 0.45)) : count;
    const bx = xpx * S, bz = ypx * S;
    for (let i = 0; i < n; i++) {
      const idx = sparkCursor++ % SPARKS;
      const sp = sparks[idx];
      if (!sp.active) sparksActiveCount++;
      sp.active = true;
      const a = (Math.PI * 2 * i) / Math.max(1, n) + (Math.random() - 0.5) * 0.55;
      const spd = (2.2 + Math.random() * 3.4) * speedMul;
      sp.x = bx + Math.cos(a) * 0.14;
      sp.y = 0.18 + Math.random() * 0.25;
      sp.z = bz + Math.sin(a) * 0.14;
      sp.vx = Math.cos(a) * spd;
      sp.vy = (2.8 + Math.random() * 3.2) * speedMul;
      sp.vz = Math.sin(a) * spd;
      sp.age = 0;
      sp.life = 0.28 + Math.random() * 0.28;
      sp.sz = 0.75 + Math.random() * 0.85;
      sp.spin = (Math.random() - 0.5) * 14;
      sparkCol.setHex((i & 1) ? colB : colA);
      sparkMesh.setColorAt(idx, sparkCol);
    }
    if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
  }

  // Pooled 3D Fever Overdrive Auras (combo >= 5 amber / >= 10 dual cyan-gold overdrive)
  const FEVER_SLOTS = 8;
  const feverHexGeo = trackGeo(new THREE.RingGeometry(0.60, 0.72, 6));
  feverHexGeo.rotateX(-Math.PI / 2);
  const feverPipGeo = trackGeo(new THREE.OctahedronGeometry(0.085, 0));
  const feverPool = [];
  for (let i = 0; i < FEVER_SLOTS; i++) {
    const grp = new THREE.Group();
    grp.visible = false;
    const outerMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff9800, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
    const innerMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
    const pipMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    const outer = new THREE.Mesh(ringGeo, outerMat);
    const inner = new THREE.Mesh(feverHexGeo, innerMat);
    inner.position.y = 0.008;
    const orbit = new THREE.Group();
    const pips = [];
    for (let k = 0; k < 3; k++) {
      const pm = new THREE.Mesh(feverPipGeo, pipMat);
      const a = (k * Math.PI * 2) / 3;
      pm.position.set(Math.cos(a) * 0.84, 0.28, Math.sin(a) * 0.84);
      orbit.add(pm);
      pips.push(pm);
    }
    grp.add(outer, inner, orbit);
    scene.add(grp);
    feverPool.push({ grp, outer, inner, orbit, pips, outerMat, innerMat, pipMat });
  }
  const feverQueue = [];

  const POPS = 20, pops = [];
  for (let i = 0; i < POPS; i++) { const cv = document.createElement('canvas'); cv.width = 192; cv.height = 64; const tex = trackTex(new THREE.CanvasTexture(cv)); tex.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(trackMat(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }))); sp.scale.set(1.5, 0.5, 1); sp.visible = false; sp.renderOrder = 20; scene.add(sp); pops.push({ sp, cv, tex, t0: 0, life: 0, x: 0, y: 0, busy: false }); }
  let popI = 0;
  function pop(text, color, xpx, ypx, big) {
    const q = pops[popI++ % POPS], g = q.cv.getContext('2d'); g.clearRect(0, 0, 192, 64); g.font = `bold ${big ? 40 : 32}px "Segoe UI",system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 6; g.strokeStyle = '#0a0e16'; g.strokeText(text, 96, 32); g.fillStyle = color; g.fillText(text, 96, 32); q.tex.needsUpdate = true;
    q.t0 = tNow; q.life = 1.1; q.x = xpx; q.y = ypx; q.sp.visible = true; q.busy = true;
  }
  // splat when a bug dies (pooled ring + sparks)
  function splat(xpx, ypx, golden) {
    ring(xpx, ypx, golden ? 72 : 46, golden ? 480 : 380, 1, golden ? 0xffd700 : 0x9be15d);
    emitSparks(xpx, ypx, golden ? 12 : 5, golden ? 0xffd700 : 0x9be15d, golden ? 0xffffff : 0x59e08a, golden ? 1.15 : 0.72);
  }

  // lock-on ring
  const lockRing = new THREE.Mesh(ringGeo, trackMat(new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, depthWrite: false }))); lockRing.visible = false; lockRing.position.y = 0.06; scene.add(lockRing);
  const lock = { kind: '', id: '' };
  // click/move marker
  const marker = new THREE.Mesh(ringGeo, trackMat(new THREE.MeshBasicMaterial({ color: 0x39c2ff, transparent: true, opacity: 0.8, depthWrite: false }))); marker.visible = false; marker.position.y = 0.05; marker.scale.setScalar(0.25); scene.add(marker);
  const markerState = { t0: -9 };

  // ---------- sync (diff maps each frame) ----------
  let evTint = 0xffffff; const tintCol = new THREE.Color(0xffffff), tintWant = new THREE.Color(0xffffff);
  const seenMark = (map, id, make, extra) => { let r = map.get(id); if (!r) { r = make(); map.set(id, r); } r.seen = frame; return r; };
  let st = null, dtS = 0.016, meId = '';
  const fP = (p, sid) => {
    let r = players.get(sid);
    if (!r) { r = makePlayer(sid, p); players.set(sid, r); r.x = r.lx = p.x; r.y = r.ly = p.y; }
    r.seen = frame;
    updatePlayer(r, p, dtS, sid === meId, st);
    const c = p.combo | 0;
    if (!p.broken && c >= 5) {
      feverQueue.push({ r, combo: c, isMe: sid === meId });
    }
  };
  const fB = (b, id) => {
    let r = bugs.get(id); if (!r) { r = makeBug(id, b); bugs.set(id, r); } r.seen = frame;
    r.lastX = b.x; r.lastY = b.y;
    const vis = b.alive && !b.hidden; r.spr.visible = vis; if (!vis) return;
    const k = Math.min(1, 10 * dtS); const dx = b.x - r.x; r.x += dx * k; r.y += (b.y - r.y) * k;
    if (Math.abs(dx) > 0.4) r.flip = dx > 0 ? 1 : -1;
    const wob = 1 + Math.sin(tNow * 9 + r.ph) * 0.06; const sz = r.size;
    if ((b.hit_seq | 0) !== r.hitSeq) { r.hitSeq = b.hit_seq | 0; r.flash = 0.18; }
    r.flash = Math.max(0, r.flash - dtS);
    if (r.flash > 0) r.m.color.setHex(0xff6a6a); else r.m.color.setHex(r.golden ? 0xffd700 : 0xffffff);
    r.spr.scale.set(sz * wob * r.flip * (r.flash > 0 ? 1.15 : 1), sz * (2 - wob), 1);
    r.spr.position.set(r.x * S, 0.02 + Math.abs(Math.sin(tNow * 7 + r.ph)) * 0.03, r.y * S);
  };
  const fPick = (p, id) => {
    let r = pickups.get(id);
    if (!r) {
      const kind = parseArenaPickupKind(id);
      const tex = pickupTexByKind[kind] || pickupTexByKind.med;
      const sz = kind === 'med' ? 0.56 : 0.66;
      const s = mkSprite(tex, sz, 0.5, 0.18);
      const ringM = new THREE.Mesh(ringGeo, pickupRingMats[kind] || pickupRingMats.med);
      ringM.position.y = 0.032;
      scene.add(s, ringM);
      r = { s, ring: ringM, kind, x: p.x, y: p.y, seen: 0 };
      pickups.set(id, r);
    }
    r.seen = frame;
    r.x = p.x; r.y = p.y;
    const vis = !!p.alive;
    r.s.visible = vis;
    r.ring.visible = vis;
    if (!vis) return;
    const bobAmp = reducedMotion ? 0.02 : 0.065;
    const phase = p.x * 0.013 + p.y * 0.009;
    r.s.position.set(p.x * S, 0.14 + Math.sin(tNow * 3.4 + phase) * bobAmp, p.y * S);
    const pulse = (r.kind === 'med' ? 0.38 : 0.46) * (1 + Math.sin(tNow * 4.2 + phase) * (reducedMotion ? 0.03 : 0.10));
    r.ring.position.set(p.x * S, 0.032, p.y * S);
    r.ring.scale.setScalar(pulse);
  };
  const fCloud = (c, id) => {
    let r = clouds.get(id); if (!r) { const m = new THREE.Mesh(discGeo, cloudMat), sk = mkSprite(badgeTex('toxic'), 0.5, 0.5, 0.1); scene.add(m, sk); r = { m, sk, seen: 0 }; clouds.set(id, r); } r.seen = frame;
    const left = (c.expiresAt - source.srvNow()) / 1800, sc = 0.7 * (0.9 + 0.1 * Math.sin(tNow * 8)) * Math.min(1, Math.max(0.2, left + 0.4));
    r.m.scale.setScalar(sc); r.m.position.set(c.x * S, 0.04, c.y * S); r.sk.position.set(c.x * S, 0.15, c.y * S);
  };
  const fObs = (ob, id) => {
    let r = obstacles.get(id); if (!r) { r = makeObstacle(id, ob); obstacles.set(id, r); } r.seen = frame;
    if ((ob.hit_seq | 0) !== r.hitSeq || (ob.hp | 0) !== r.hp) { r.hitSeq = ob.hit_seq | 0; r.hp = ob.hp | 0; r.flashT = 0.15; drawObstacle(r, ob, true); }
    else if (r.flashT > 0) { r.flashT -= dtS; if (r.flashT <= 0) drawObstacle(r, ob, false); }
  };
  const fBoss = (b, id) => { boss = boss || {}; boss.id = id; boss.x = b.x; boss.y = b.y; boss.hp = b.hp; boss.maxHp = b.maxHp; boss.phase = b.phase; boss.alive = b.alive; boss.hitSeq = b.hit_seq | 0; };
  const sweep = (map, dispose) => { for (const [id, r] of map) if (r.seen !== frame) { dispose(r, id); map.delete(id); } };
  const disposeObj = (o) => { scene.remove(o); };

  function sync(dt) {
    dtS = dt; st = source.state(); meId = source.localId;
    frame++;
    feverQueue.length = 0;
    st.players.forEach(fP); st.bugs.forEach(fB); st.pickups.forEach(fPick); st.clouds.forEach(fCloud); st.obstacles.forEach(fObs);
    boss = null; st.bosses.forEach(fBoss);
    sweep(players, (r) => { scene.remove(r.root); r.mat.dispose(); r.ltex.dispose(); r.label.material.dispose(); r.hat.material.dispose(); r.crown.material.dispose(); r.status.material.dispose(); r.hpF.material.dispose(); });
    sweep(bugs, (r) => { scene.remove(r.spr); r.m.dispose(); splat(r.lastX, r.lastY, r.golden); });
    sweep(pickups, (r) => {
      scene.remove(r.s); scene.remove(r.ring); r.s.material.dispose();
      const meta = ARENA_PICKUP_META[r.kind] || ARENA_PICKUP_META.med;
      ring(r.x, r.y, r.kind === 'med' ? 52 : 68, 360, 1, meta.color);
      emitSparks(r.x, r.y, r.kind === 'med' ? 6 : 10, meta.color, meta.ring, 0.92);
    });
    sweep(clouds, (r) => { scene.remove(r.m); scene.remove(r.sk); r.sk.material.dispose(); });
    sweep(obstacles, (r) => { scene.remove(r.slab); scene.remove(r.top); r.tex.dispose(); r.mat.dispose(); ring((r.slab.position.x) / S, (r.slab.position.z) / S, 60, 400, 1, 0x569cd6); });

    // Pooled 3D Fever Overdrive auras (local player prioritized, max FEVER_SLOTS)
    let usedFever = 0;
    if (feverQueue.length > 0) {
      for (let pass = 0; pass < 2 && usedFever < FEVER_SLOTS; pass++) {
        for (let i = 0; i < feverQueue.length && usedFever < FEVER_SLOTS; i++) {
          const item = feverQueue[i];
          if ((pass === 0) !== item.isMe) continue;
          const slot = feverPool[usedFever++];
          const over = item.combo >= 10;
          const sc = item.r.scale * (over ? 0.90 : 0.78);
          const spinMul = reducedMotion ? 0.35 : 1.0;
          slot.grp.visible = true;
          slot.grp.position.set(item.r.x * S, 0.036, item.r.y * S);
          const pulse = 1 + Math.sin(tNow * (over ? 7.5 : 4.8)) * (reducedMotion ? 0.03 : 0.09);
          slot.outer.scale.setScalar(sc * pulse);
          slot.outerMat.color.setHex(over ? 0x0ac8b9 : 0xff9800);
          slot.outerMat.opacity = over ? 0.84 : 0.66;
          slot.inner.visible = over;
          if (over) {
            slot.inner.scale.setScalar(sc * (1.02 - (pulse - 1) * 0.7));
            slot.inner.rotation.y = -tNow * 2.6 * spinMul;
            slot.innerMat.color.setHex(0xffd23f);
            slot.innerMat.opacity = 0.76;
          }
          slot.orbit.scale.setScalar(item.r.scale);
          slot.orbit.rotation.y = tNow * (over ? 3.8 : 2.1) * spinMul;
          slot.pipMat.color.setHex(over ? 0x5ef2e6 : 0xffb347);
          const bob = 0.28 + Math.sin(tNow * (over ? 6 : 3.5)) * (reducedMotion ? 0.02 : 0.07);
          for (let k = 0; k < 3; k++) {
            slot.pips[k].position.y = bob + (over ? (k * 0.06) : 0);
            slot.pips[k].rotation.y = tNow * 3.0 * spinMul;
          }
        }
      }
    }
    for (let i = usedFever; i < FEVER_SLOTS; i++) feverPool[i].grp.visible = false;

    // boss
    if (boss && boss.alive) {
      bossSpr.visible = bossAura.visible = true;
      const bx = boss.x * S, bz = boss.y * S, enr = boss.phase >= 2;
      bossSpr.position.set(bx, 0.02 + Math.sin(tNow * (enr ? 6 : 3.5)) * (reducedMotion ? 0.02 : 0.06), bz); bossAura.position.set(bx, 0.03, bz);
      bossAura.material.color.setHex(enr ? 0xff3b3b : 0xff2a2a);
      bossAura.scale.setScalar(enr ? 1.92 + Math.sin(tNow * 7) * (reducedMotion ? 0.03 : 0.1) : 1.7);
      bossSpr.material.color.setHex(enr ? 0xffb0b0 : 0xffffff); bossAura.material.opacity = (enr ? 0.22 : 0.14) + 0.08 * Math.sin(tNow * (enr ? 8 : 4));
      if (boss.hitSeq !== (bossSpr.userData.hs | 0)) { bossSpr.userData.hs = boss.hitSeq; bossSpr.userData.flash = 0.12; }
      if (bossSpr.userData.flash > 0) { bossSpr.userData.flash -= dt; bossSpr.material.color.setHex(0xffffff); bossSpr.scale.set(2.65, 3.2, 1); } else bossSpr.scale.set(2.5, 3.05, 1);
    } else { bossSpr.visible = bossAura.visible = false; }
    // event tint on the ground (multiply)
    tintWant.setHex(EVENT_TINT[st.event] || 0xffffff); if (st.event && !EVENT_TINT[st.event]) tintWant.setHex(0xd8d0ff);
    tintCol.lerp(tintWant, Math.min(1, dt * 2)); groundMat.color.copy(tintCol);
  }

  function entityPos(kind, id, out) {
    if (kind === 'bug') { const b = st.bugs.get(id); if (!b || !b.alive || b.hidden) return null; out.x = b.x; out.y = b.y; return out; }
    if (kind === 'player') { const p = st.players.get(id); if (!p) return null; out.x = p.x; out.y = p.y; return out; }
    if (kind === 'boss') { if (!boss || boss.id !== id) return null; out.x = boss.x; out.y = boss.y; return out; }
    return null;
  }

  // ---------- picking ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), gplane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitV = new THREE.Vector3(), v3 = new THREE.Vector3();
  function pickGround(sx, sy, out) {
    ndc.set((sx / vw) * 2 - 1, -(sy / vh) * 2 + 1); ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectPlane(gplane, hitV)) return null;
    out.x = Math.max(0, Math.min(WORLD_W, hitV.x / S)); out.y = Math.max(0, Math.min(WORLD_H, hitV.z / S)); return out;
  }
  const pickOut = { kind: '', id: '', x: 0, y: 0, ok: false }, gTmp = { x: 0, y: 0 };
  /** Nearest targetable thing under a screen point: bug (55px) / other player (70px) / boss (150px). */
  function pickTarget(sx, sy, truce) {
    const g = pickGround(sx, sy, gTmp); if (!g) return null;
    let best = Infinity; pickOut.ok = false;
    st.bugs.forEach((b, id) => { if (!b.alive || b.hidden) return; const d = Math.hypot(b.x - g.x, b.y - g.y - 10) - 55; if (d < 0 && d < best) { best = d; pickOut.kind = 'bug'; pickOut.id = id; pickOut.x = b.x; pickOut.y = b.y; pickOut.ok = true; } });
    if (!truce) st.players.forEach((p, id) => { if (id === meId) return; const d = Math.hypot(p.x - g.x, p.y - g.y - 30) - 70; if (d < 0 && d < best) { best = d; pickOut.kind = 'player'; pickOut.id = id; pickOut.x = p.x; pickOut.y = p.y; pickOut.ok = true; } });
    if (boss && boss.alive) { const d = Math.hypot(boss.x - g.x, boss.y - g.y - 60) - 150; if (d < 0 && d < best) { best = d; pickOut.kind = 'boss'; pickOut.id = boss.id; pickOut.x = boss.x; pickOut.y = boss.y; pickOut.ok = true; } }
    pickOut.gx = g.x; pickOut.gy = g.y; return pickOut.ok ? pickOut : null;
  }
  const projOut = { x: 0, y: 0, visible: false };
  function project(wx, wy, out = projOut) {
    v3.set(wx * S, 0, wy * S).project(camera); out.x = (v3.x * 0.5 + 0.5) * vw; out.y = (-v3.y * 0.5 + 0.5) * vh; out.visible = v3.z < 1; return out;
  }

  // ---------- context loss recovery & frame ----------
  const onContextLost = (e) => { if (e && typeof e.preventDefault === 'function') e.preventDefault(); contextLost = true; };
  const onContextRestored = () => {
    if (disposed) return;
    contextLost = false;
    try {
      if (typeof gl.resetState === 'function') gl.resetState();
      for (const t of Object.values(bugTex)) if (t) t.needsUpdate = true;
      bossTex.needsUpdate = true;
      for (const t of ownedTexs) if (t) t.needsUpdate = true;
      badgeCache.forEach((t) => { if (t) t.needsUpdate = true; });
      scene.traverse((obj) => {
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) { if (m) { if (m.map) m.map.needsUpdate = true; m.needsUpdate = true; } }
        }
      });
      resize();
      gl.render(scene, camera);
    } catch (err) { console.warn('[arena/view] context restore failed', err); }
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  function resize() {
    const w = canvas.clientWidth || canvas.parentElement?.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    vw = w; vh = h; gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * P.pr); gl.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    camDist = Math.max(11, Math.min(30, 13 / (0.728 * (w / h))));
  }
  function update(dt, nowMs) {
    if (disposed) return;
    dt = Math.min(dt, 0.1);
    rawT = nowMs / 1000;
    let simDt = dt;
    if (hitstopLeft > 0) {
      hitstopLeft = Math.max(0, hitstopLeft - dt);
      simDt = dt * 0.08;
    }
    tNow += simDt;
    sync(simDt);
    // Critically-damped smooth camera follow clamped to the world
    const wx = Math.max(6, Math.min(WORLD_W * S - 6, (localPos.has ? localPos.x : WORLD_W / 2) * S));
    const wz = Math.max(3, Math.min(WORLD_H * S - 3, (localPos.has ? localPos.y : WORLD_H / 2) * S));
    camWant.set(wx, 0, wz);
    const omega = 10.5;
    const f = 1 + 2 * dt * omega;
    const oo = omega * omega;
    const hoo = dt * oo;
    const hhoo = dt * hoo;
    const detInv = 1 / (f + hhoo);
    camT.x = (f * camT.x + dt * camVel.x + hhoo * camWant.x) * detInv;
    camT.z = (f * camT.z + dt * camVel.z + hhoo * camWant.z) * detInv;
    camVel.x = (camVel.x + hoo * (camWant.x - camT.x)) * detInv;
    camVel.z = (camVel.z + hoo * (camWant.z - camT.z)) * detInv;
    camDistCur += (camDist - camDistCur) * Math.min(1, dt * 8);
    // Squared trauma camera shake + brief FOV punch (reducedMotion-safe)
    trauma = Math.max(0, trauma - dt * 2.1);
    const shAmp = trauma * trauma * (reducedMotion ? 0.08 : 0.56);
    const shX = shAmp > 1e-4 ? (Math.sin(rawT * 61.3) * 0.65 + Math.cos(rawT * 97.1) * 0.35) * shAmp : 0;
    const shZ = shAmp > 1e-4 ? (Math.cos(rawT * 53.7) * 0.65 + Math.sin(rawT * 89.3) * 0.35) * shAmp : 0;
    fovKick = Math.max(0, fovKick - dt * 13.5);
    const wantFov = BASE_FOV + (reducedMotion ? 0 : fovKick);
    if (Math.abs(camera.fov - wantFov) > 0.02) {
      camera.fov = wantFov;
      camera.updateProjectionMatrix();
    }
    camera.position.set(camT.x + shX, Math.sin(PITCH) * camDistCur, camT.z + Math.cos(PITCH) * camDistCur + shZ);
    camera.lookAt(camT.x, 0, camT.z);
    // effects: shockwave rings
    for (const q of rings) if (q.busy) {
      const u = (tNow - q.t0) / q.ms;
      if (u >= 1.0 && !(q.mode === 0 && u < 1.25)) { q.busy = false; q.fill.visible = q.edge.visible = false; continue; }
      if (q.mode === 0) { q.edge.scale.setScalar(q.r); q.fill.scale.setScalar(q.r * Math.min(1, u)); q.fill.material.opacity = 0.3; q.edge.material.opacity = 0.9; }
      else if (q.mode === 1) { q.edge.scale.setScalar(q.r * (0.3 + u)); q.edge.material.opacity = 0.85 * (1 - u); }
      else { q.edge.scale.setScalar(q.r); q.fill.visible = true; q.fill.scale.setScalar(q.r); q.fill.material.opacity = 0.55 * (1 - u); q.edge.material.opacity = 1 - u; }
    }
    // effects: Boss Slam clock-crosshair telegraphs (>78% crimson-gold detonation flash)
    for (const sl of slams) if (sl.busy) {
      const u = (tNow - sl.t0) / sl.ms;
      if (u >= 1.15) { sl.busy = false; sl.grp.visible = false; continue; }
      const c = Math.max(0, Math.min(1, u));
      const det = c > 0.78;
      const strobe = det && !reducedMotion && Math.sin(rawT * 46) > 0;
      sl.fill.scale.setScalar(0.08 + 0.92 * c);
      sl.fill.material.color.setHex(det ? (strobe ? 0xffd23f : 0xff2438) : 0xff2a2a);
      sl.fill.material.opacity = det ? (strobe ? 0.48 : 0.38) : (0.14 + 0.22 * c);
      sl.outer.material.color.setHex(det ? (strobe ? 0xfff1a8 : 0xffd23f) : 0xff3b3b);
      sl.outer.material.opacity = det ? 1.0 : (0.8 + 0.16 * c);
      sl.inner.scale.setScalar(1.0 - 0.48 * c);
      sl.inner.material.color.setHex(det ? 0xffd23f : 0xff7043);
      sl.inner.material.opacity = det ? 0.9 : 0.55;
      sl.cross.material.color.setHex(det ? (strobe ? 0xffffff : 0xffd23f) : 0xff8a65);
      sl.cross.rotation.y = reducedMotion ? 0 : c * 0.35;
      sl.hand.rotation.y = -c * Math.PI * 2;
      sl.hand.material.color.setHex(det ? 0xffffff : 0xffd23f);
    }
    // effects: pooled 3D impact sparks
    if (sparksActiveCount > 0) {
      let dirty = false;
      for (let i = 0; i < SPARKS; i++) {
        const sp = sparks[i];
        if (!sp.active) continue;
        dirty = true;
        sp.age += simDt;
        if (sp.age >= sp.life) {
          sp.active = false;
          sparksActiveCount = Math.max(0, sparksActiveCount - 1);
          sparkDummy.position.set(0, -10, 0);
          sparkDummy.scale.set(0, 0, 0);
          sparkDummy.updateMatrix();
          sparkMesh.setMatrixAt(i, sparkDummy.matrix);
          continue;
        }
        sp.vy -= 14 * simDt;
        sp.x += sp.vx * simDt;
        sp.y = Math.max(0.04, sp.y + sp.vy * simDt);
        sp.z += sp.vz * simDt;
        const k = 1 - sp.age / sp.life;
        sparkDummy.position.set(sp.x, sp.y, sp.z);
        sparkDummy.rotation.set(sp.age * sp.spin, sp.age * sp.spin * 0.7, 0);
        sparkDummy.scale.setScalar(sp.sz * k);
        sparkDummy.updateMatrix();
        sparkMesh.setMatrixAt(i, sparkDummy.matrix);
      }
      if (dirty) sparkMesh.instanceMatrix.needsUpdate = true;
    }
    for (const q of pops) if (q.busy) { const u = (tNow - q.t0) / q.life; if (u >= 1) { q.busy = false; q.sp.visible = false; continue; } q.sp.position.set(q.x * S, 0.9 + u * 0.9, q.y * S); q.sp.material.opacity = u < 0.7 ? 1 : (1 - u) / 0.3; }
    // lock ring
    const lp = lock.kind ? entityPos(lock.kind, lock.id, gTmp) : null;
    if (lp) { lockRing.visible = true; lockRing.position.set(lp.x * S, 0.06, lp.y * S); lockRing.scale.setScalar((lock.kind === 'boss' ? 1.6 : 0.55) * (1 + Math.sin(tNow * 8) * 0.06)); } else lockRing.visible = false;
    const mu = (tNow - markerState.t0) / 0.5; if (mu < 1) { marker.visible = true; marker.scale.setScalar(0.15 + mu * 0.35); marker.material.opacity = 0.8 * (1 - mu); } else marker.visible = false;
    const rawGl = gl.getContext && gl.getContext();
    const glLost = contextLost || !!(rawGl && typeof rawGl.isContextLost === 'function' && rawGl.isContextLost());
    if (!glLost) gl.render(scene, camera);
  }

  // ---------- audio + impact juice hooks ----------
  const sfxOffs = [
    source.on('kill', (m) => {
      sfx('bugKill');
      const c = m && (m.combo | 0);
      const tier = m && (m.feverTier | 0);
      if (c === 3 || c === 5 || c === 10) sfx('combo', c >= 10 ? 3 : c >= 5 ? 2 : 1);
      if (m && (m.kind === 'bug-golden' || c >= 10 || tier >= 3)) {
        triggerHitstop(38, 1.8);
        addTrauma(0.36);
      } else if (c === 5 || (tier === 2 && c === 5)) {
        triggerHitstop(35, 1.3);
        addTrauma(0.26);
      }
    }),
    source.on('pickup', (m) => {
      const kind = m && m.kind ? String(m.kind) : 'med';
      sfx('skillPickup', kind === 'coffee' || kind === 'hotfix' ? 'utility' : kind === 'duck' ? 'chaos' : 'buff');
      const meta = ARENA_PICKUP_META[kind] || ARENA_PICKUP_META.med;
      if (localPos.has) {
        ring(localPos.x, localPos.y, kind === 'med' ? 70 : 95, 420, 1, meta.color);
        emitSparks(localPos.x, localPos.y, 10, meta.color, meta.ring, 1.0);
      }
      if (!reducedMotion) fovKick = Math.max(fovKick, 1.15);
    }),
    source.on('reward', () => sfx('reward')),
    source.on('bossSlam', () => { sfx('bossRoar'); addTrauma(0.24); }),
    source.on('bossSlamHit', () => sfx('slamImpact')),
    source.on('ko', () => { sfx('failure'); triggerHitstop(48, 2.8); addTrauma(0.72); }),
    source.on('brokenBy', () => { sfx('failure'); triggerHitstop(50, 2.6); addTrauma(0.75); }),
    source.on('announce', (m) => {
      if (!m || m.kind !== 'event') return;
      if (m.id === 'deadline_boss') sfx('bossRoar');
      else if (m.id === 'prod_down') sfx('alarm');
      else sfx('paChime');
    }),
  ];

  const api = {
    scene, camera, renderer: gl, localPos, lock, update, resize, pickGround, pickTarget, project, entityPos,
    get boss() { return boss; },
    get info() { return gl.info; },
    get reducedMotion() { return reducedMotion; },
    setReducedMotion,
    triggerHitstop,
    shake(a) { addTrauma(Math.min(1.0, Math.max(0, Number(a) || 0))); },
    pop, ring,
    telegraph(m) { spawnSlamTelegraph(m); },
    slamHit(m) {
      if (!m) return;
      // Clear matching slam telegraph cleanly on impact
      for (const sl of slams) {
        if (sl.busy && Math.hypot(sl.xpx - m.x, sl.ypx - m.y) < 220) {
          sl.busy = false;
          sl.grp.visible = false;
        }
      }
      const r = Math.max(50, Number(m.r) || 140);
      // Dual shockwave (inner bright flash + twin expanding rings) + 3D sparks
      ring(m.x, m.y, r, 380, 2, 0xfff1a8);
      ring(m.x, m.y, r, 460, 1, 0xff3b3b);
      ring(m.x, m.y, r * 1.24, 620, 1, 0xffd23f);
      emitSparks(m.x, m.y, 18, 0xffd23f, 0xff3b3b, 1.35);
      const dist = localPos.has ? Math.hypot(m.x - localPos.x, m.y - localPos.y) : 0;
      const near = dist < 1350;
      addTrauma(near ? 0.92 : 0.34);
      if (near) triggerHitstop(52, 3.2);
    },
    shockwave(xpx, ypx, rpx, color = 0xffd23f) {
      ring(xpx, ypx, rpx, 450, 1, color);
      emitSparks(xpx, ypx, 8, color, 0xffffff, 0.9);
    },
    moveMarker(x, y) { marker.position.x = x * S; marker.position.z = y * S; markerState.t0 = tNow; },
    /** local swing/skill pose for the local player (server echo only drives REMOTE players). */
    localAct(kind) { const r = players.get(meId); if (r) { r.actKind = kind; r.actT = tNow; } sfx(kind === 'smash' ? 'smashHit' : 'hit'); },
    dispose() {
      if (disposed) return;
      disposed = true;
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
      sfxOffs.forEach((f) => { try { f(); } catch (_) { /* ignore */ } });
      for (const sl of slams) scene.remove(sl.grp);
      for (const fv of feverPool) scene.remove(fv.grp);
      scene.remove(sparkMesh);
      for (const r of players.values()) {
        scene.remove(r.root);
        try { r.mat.dispose(); r.ltex.dispose(); r.label.material.dispose(); r.hat.material.dispose(); r.crown.material.dispose(); r.status.material.dispose(); r.hpF.material.dispose(); } catch (_) { /* ignore */ }
      }
      players.clear();
      for (const r of bugs.values()) { scene.remove(r.spr); try { r.m.dispose(); } catch (_) { /* ignore */ } }
      bugs.clear();
      for (const r of pickups.values()) { scene.remove(r.s); scene.remove(r.ring); try { r.s.material.dispose(); } catch (_) { /* ignore */ } }
      pickups.clear();
      for (const r of clouds.values()) { scene.remove(r.m, r.sk); try { r.sk.material.dispose(); } catch (_) { /* ignore */ } }
      clouds.clear();
      for (const r of obstacles.values()) { scene.remove(r.slab, r.top); try { r.tex.dispose(); r.mat.dispose(); } catch (_) { /* ignore */ } }
      obstacles.clear();
      for (const g of ownedGeos) { try { g.dispose(); } catch (_) { /* ignore */ } }
      for (const m of ownedMats) { try { m.dispose(); } catch (_) { /* ignore */ } }
      for (const t of ownedTexs) { try { t.dispose(); } catch (_) { /* ignore */ } }
      for (const t of Object.values(bugTex)) { try { t.dispose(); } catch (_) { /* ignore */ } }
      try { bossTex.dispose(); } catch (_) { /* ignore */ }
      badgeCache.forEach((t) => { try { t.dispose(); } catch (_) { /* ignore */ } }); badgeCache.clear();
      try { gl.dispose(); } catch (_) { /* ignore */ }
      try { if (!contextLost && typeof gl.forceContextLoss === 'function') gl.forceContextLoss(); } catch (_) { /* ignore */ }
    },
  };
  resize();
  return api;
}
