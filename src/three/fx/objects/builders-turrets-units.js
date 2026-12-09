// Bespoke sculpted, pooled 3D models & animators for deployed developer-office units:
//   1. Turret (embedded): PCB spider-tripod solder turret with glowing heat-sink collar & recoiling twin-rail head
//   2. Barricade (guard): Angled A-frame security sawhorse with chevron hazard beam & rotating amber strobe
//   3. Ward: Brushed-steel telescoping CCTV camera pole with sweeping hooded head, pulsing REC LED & FOV wedge
//   4. Pets: Scout Drone (tester), Studio Ring Light (clip), and Glowing Office Aura Ring (duck/fallback)
//   5. Shadow Clone (zero): Sculpted hooded cyber-phantom with split scarf, twin hex-daggers & violet rim shell
//   6. Courier Package: Chamfered orange-and-charcoal thermal parcel with silver handle & glowing barcode strip
//
// Pooling & performance: <= 3 draw calls and <= 320 tris per model, baked vertical vertex AO,
// zero per-frame allocations inside update* methods, and clean lite-mode material switching.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const fin = Number.isFinite;

function createLocalCache(THREE) {
  const matByKey = new Map();
  const geos = new Set();
  const mats = new Set();
  const texs = new Set();
  return {
    mat: (k, fn) => {
      let m = matByKey.get(k);
      if (!m) { m = fn(); matByKey.set(k, m); if (m) mats.add(m); }
      return m;
    },
    trackGeo: (g) => { if (g) geos.add(g); return g; },
    trackMat: (m) => { if (m) mats.add(m); return m; },
    trackTex: (t) => { if (t) texs.add(t); return t; },
    createScratchPrimitives() {
      const map = new Map();
      const get = (k, make) => {
        let g = map.get(k);
        if (!g) {
          const raw = make();
          g = raw.index ? raw.toNonIndexed() : raw;
          if (g !== raw) raw.dispose();
          if (!g.attributes.normal) g.computeVertexNormals();
          map.set(k, g);
        }
        return g;
      };
      const r = (v) => Math.round(v * 10000);
      return {
        box: (w, h, d) => get(`b:${r(w)},${r(h)},${r(d)}`, () => new THREE.BoxGeometry(w, h, d)),
        cyl: (rt, rb, h, seg = 8, openEnded = false) =>
          get(`c:${r(rt)},${r(rb)},${r(h)},${seg},${openEnded ? 1 : 0}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, openEnded)),
        cone: (rad, h, seg = 8, openEnded = false) =>
          get(`n:${r(rad)},${r(h)},${seg},${openEnded ? 1 : 0}`, () => new THREE.ConeGeometry(rad, h, seg, 1, openEnded)),
        oct: (rad, detail = 0) => get(`o:${r(rad)},${detail}`, () => new THREE.OctahedronGeometry(rad, detail)),
        torus: (R, tube, rSeg = 6, tSeg = 16, arc = Math.PI * 2) =>
          get(`t:${r(R)},${r(tube)},${rSeg},${tSeg},${r(arc)}`, () => new THREE.TorusGeometry(R, tube, rSeg, tSeg, arc)),
        sphere: (rad, ws = 8, hs = 6) => get(`s:${r(rad)},${ws},${hs}`, () => new THREE.SphereGeometry(rad, ws, hs)),
        dispose() { for (const g of map.values()) g.dispose(); map.clear(); },
      };
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
      geos.clear();
      mats.clear();
      texs.clear();
      matByKey.clear();
    },
  };
}

export function createTurretUnitBuilders({ THREE, root, sh, SH, S, isLite = false, cache = null }) {
  let lite = Boolean(isLite);
  let disposed = false;

  const ownCache = !cache;
  const resCache = cache || createLocalCache(THREE);

  // Scratch colors & constants (zero per-frame heap allocations)
  const _cA = new THREE.Color();
  const _cB = new THREE.Color();
  const _colWhite = new THREE.Color(0xffffff);
  const _colCyan = new THREE.Color(0x28e5ff);
  const _colAmber = new THREE.Color(0xffa629);
  const _colMolten = new THREE.Color(0xff2a08);
  const _colCopper = new THREE.Color(0xc8743c);
  const _colRecPink = new THREE.Color(0xff2e93);
  const _colRecWarm = new THREE.Color(0xffa048);
  const _colHazardOk = new THREE.Color(0xffffff);
  const _colHazardDmg = new THREE.Color(0xff9b7a);
  const _colStrobeOk = new THREE.Color(0xffa41b);
  const _colStrobeDmg = new THREE.Color(0xff3818);

  // Lifecycle tracking for clean disposal & lazy lite-mode swapping
  const allGroups = [];
  const swappable = []; // { mesh, pair, syncDynamic }
  const liteHidden = []; // meshes hidden when lite === true

  const trackGeo = (g) => resCache.trackGeo(g);
  const trackTex = (t) => resCache.trackTex(t);
  const trackMat = (m) => resCache.trackMat(m);

  function createLamMat(lamOpts, lamKey) {
    if (lamKey) return resCache.mat(lamKey, () => new THREE.MeshLambertMaterial(lamOpts));
    return trackMat(new THREE.MeshLambertMaterial(lamOpts));
  }

  // Lazy material pair: allocates only the active quality mode up front and builds
  // the counterpart on demand if setLite() toggles, halving live material allocations.
  function makeMatPair(stdOpts, lamOpts, lamKey = null) {
    return {
      stdOpts,
      lamOpts,
      lamKey,
      std: lite ? null : trackMat(new THREE.MeshStandardMaterial(stdOpts)),
      lam: lite ? createLamMat(lamOpts, lamKey) : null,
    };
  }

  function ensurePairMat(pair, useLite) {
    if (useLite) {
      if (!pair.lam) pair.lam = createLamMat(pair.lamOpts, pair.lamKey);
      return pair.lam;
    }
    if (!pair.std) pair.std = trackMat(new THREE.MeshStandardMaterial(pair.stdOpts));
    return pair.std;
  }

  function bindSwappable(mesh, pair, syncDynamic = false) {
    mesh.material = ensurePairMat(pair, lite);
    swappable.push({ mesh, pair, syncDynamic });
    return mesh;
  }

  function mkCanvasTex(w, h, draw, nearest = false) {
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d');
    if (ctx) draw(ctx, w, h);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (nearest) {
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
    }
    return trackTex(tex);
  }

  // ---------- geometry helpers with baked vertical vertex AO ----------
  function paintGeo(g, hex) {
    _cA.set(hex);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = _cA.r;
      arr[i * 3 + 1] = _cA.g;
      arr[i * 3 + 2] = _cA.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  }

  function setFlatUV(g, u, v) {
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      arr[i * 2] = u;
      arr[i * 2 + 1] = v;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(arr, 2));
    return g;
  }

  function bakeVerticalAO(g, yMin = 0, yMax = 1, floorAo = 0.6) {
    const pos = g.attributes.position;
    const col = g.attributes.color;
    if (!pos || !col) return g;
    if (!g.attributes.normal) g.computeVertexNormals();
    const nrm = g.attributes.normal;
    const span = Math.max(0.05, yMax - yMin);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.max(0, Math.min(1, (y - yMin) / span));
      const ny = nrm ? nrm.getY(i) : 0;
      const hAo = floorAo + (1 - floorAo) * Math.sqrt(t);
      const nAo = 0.87 + 0.15 * Math.max(-1, Math.min(1, ny));
      const k = Math.max(0.48, Math.min(1.06, hAo * nAo));
      col.setXYZ(
        i,
        Math.min(1, col.getX(i) * k),
        Math.min(1, col.getY(i) * k),
        Math.min(1, col.getZ(i) * k),
      );
    }
    col.needsUpdate = true;
    return g;
  }

  function mergeParts(parts, keepUv = false, aoMin = 0, aoMax = 1, floorAo = 0.62) {
    const norm = [];
    for (let i = 0; i < parts.length; i++) {
      const src = parts[i];
      const g = src.index ? src.toNonIndexed() : src;
      if (g !== src) src.dispose();
      if (!keepUv && g.attributes.uv) g.deleteAttribute('uv');
      if (!g.attributes.normal) g.computeVertexNormals();
      norm.push(g);
    }
    const merged = mergeGeometries(norm, false);
    for (let i = 0; i < norm.length; i++) norm[i].dispose();
    bakeVerticalAO(merged, aoMin, aoMax, floorAo);
    return trackGeo(merged);
  }

  // Init-time scratch primitive cache shared across sculpted archetypes, disposed after merging.
  const prim = resCache.createScratchPrimitives();

  function pBox(w, h, d, x, y, z, hex, rx = 0, ry = 0, rz = 0) {
    const g = prim.box(w, h, d).clone();
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return paintGeo(g, hex);
  }

  function pCyl(rt, rb, h, seg, x, y, z, hex, rx = 0, ry = 0, rz = 0, openEnded = false) {
    const g = prim.cyl(rt, rb, h, seg, openEnded).clone();
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return paintGeo(g, hex);
  }

  function pCone(r, h, seg, x, y, z, hex, rx = 0, ry = 0, rz = 0, openEnded = false) {
    const g = prim.cone(r, h, seg, openEnded).clone();
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return paintGeo(g, hex);
  }

  function pTorus(R, tube, rSeg, tSeg, x, y, z, hex, rx = 0, ry = 0, rz = 0) {
    const g = prim.torus(R, tube, rSeg, tSeg).clone();
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return paintGeo(g, hex);
  }

  // ---------- procedural textures ----------
  // 1. Reflective yellow/black hazard chevron stripes for Guard Barricade
  const hazardTex = mkCanvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#f2c12e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1f27';
    for (let x = -h; x < w + h; x += 28) {
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + 14, h);
      g.lineTo(x + 14 + h * 0.72, 0);
      g.lineTo(x + h * 0.72, 0);
      g.closePath();
      g.fill();
    }
    // Subtle reflective specular band across middle
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(255,255,255,0.22)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.25)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    // Crisp steel border top & bottom
    g.fillStyle = '#252c38';
    g.fillRect(0, 0, w, 4);
    g.fillRect(0, h - 4, w, 4);
  });

  // 2. Binary emissive mask for Ward CCTV head (left half = black, right half = white REC LED)
  const ledMaskTex = mkCanvasTex(16, 16, (g, w, h) => {
    g.fillStyle = '#000000';
    g.fillRect(0, 0, w / 2, h);
    g.fillStyle = '#ffffff';
    g.fillRect(w / 2, 0, w / 2, h);
  }, true);

  // 3. Glowing express-barcode shipping strip for Courier Package
  const barcodeTex = mkCanvasTex(64, 32, (g, w, h) => {
    g.fillStyle = '#e8f9ff';
    g.fillRect(0, 0, w, h);
    // Express cyan header bar
    g.fillStyle = '#00d2ff';
    g.fillRect(0, 0, w, 7);
    // Crisp barcode bars
    g.fillStyle = '#111824';
    const bars = [4, 2, 8, 3, 13, 1, 16, 4, 22, 2, 26, 1, 29, 3, 35, 2, 39, 4, 45, 2, 49, 1, 52, 3, 57, 2];
    for (let i = 0; i < bars.length; i += 2) {
      g.fillRect(bars[i], 10, bars[i + 1], h - 14);
    }
  });

  // ============================================================================
  // 1. TURRET (embedded.Q/W/E/R): PCB Spider-Tripod Solder Turret
  //    3 draw calls, ~304 tris total
  // ============================================================================
  const turretBaseGeo = (() => {
    const parts = [];
    // Emerald PCB hexagonal chassis plate (24 tris)
    parts.push(pCyl(0.27, 0.31, 0.07, 6, 0, 0.17, 0, 0x11734a));
    // Beveled dark-steel turret bearing ring (24 tris)
    parts.push(pCyl(0.21, 0.25, 0.085, 6, 0, 0.245, 0, 0x252d3b));
    // 3 spider tripod legs + gold PCB trace ribs at 0, 120, 240 deg
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Gold PCB trace rib on emerald deck (12 tris x 3 = 36)
      parts.push(pBox(0.26, 0.018, 0.045, ca * 0.15, 0.21, sa * 0.15, 0xeab949, 0, -a, 0));
      // Angled spider femur strut (12 tris x 3 = 36)
      parts.push(pBox(0.24, 0.052, 0.062, ca * 0.33, 0.135, sa * 0.33, 0x1e2836, 0, -a, -0.42));
      // Tapered rubber-steel spider foot (16 tris x 3 = 48)
      parts.push(pCyl(0.032, 0.058, 0.125, 4, ca * 0.44, 0.062, sa * 0.44, 0x2f3a4d, 0, -a, 0));
    }
    return mergeParts(parts, false, 0, 0.32, 0.58); // 168 tris
  })();

  const turretCollarGeo = (() => {
    const parts = [];
    // Core radiator sleeve (16 tris open-ended)
    parts.push(pCyl(0.165, 0.185, 0.125, 8, 0, 0.35, 0, 0xffffff, 0, 0, 0, true));
    // 4 radial copper heat-sink fins (12 tris x 4 = 48)
    for (let i = 0; i < 4; i++) {
      parts.push(pBox(0.41, 0.032, 0.034, 0, 0.35, 0, 0xffffff, 0, (i * Math.PI) / 4, 0));
    }
    return mergeParts(parts, false, 0.28, 0.42, 0.85); // 64 tris
  })();

  const turretHeadGeo = (() => {
    const parts = [];
    // Main gunmetal breech housing (12 tris)
    parts.push(pBox(0.29, 0.155, 0.23, -0.02, 0.01, 0, 0x3b4659));
    // Top beveled team-accent visor plate (12 tris)
    parts.push(pBox(0.17, 0.042, 0.16, -0.02, 0.105, 0, 0xe8f2ff));
    // Rear thermal exhaust block (12 tris)
    parts.push(pBox(0.09, 0.105, 0.15, -0.19, 0.005, 0, 0x1f2633));
    // Twin plasma-solder rail barrels along +X (24 tris)
    parts.push(pBox(0.42, 0.044, 0.042, 0.21, 0.02, -0.072, 0x9aa8bc));
    parts.push(pBox(0.42, 0.044, 0.042, 0.21, 0.02, 0.072, 0x9aa8bc));
    // Tapered copper solder-iron emitter tips pointing +X (10 tris x 2 = 20)
    parts.push(pCone(0.03, 0.11, 5, 0.45, 0.02, -0.072, 0xffbc58, 0, 0, -Math.PI / 2));
    parts.push(pCone(0.03, 0.11, 5, 0.45, 0.02, 0.072, 0xffbc58, 0, 0, -Math.PI / 2));
    return mergeParts(parts, false, -0.08, 0.15, 0.72); // 80 tris
  })();

  const turretBaseMatPair = makeMatPair(
    { vertexColors: true, roughness: 0.42, metalness: 0.48 },
    { vertexColors: true },
    'tu:lam:vc',
  );

  const turretPool = [];
  function buildTurret() {
    const g = new THREE.Group();
    g.name = 'fx-turret-pcb';
    g.visible = false;

    const baseMesh = bindSwappable(new THREE.Mesh(turretBaseGeo, ensurePairMat(turretBaseMatPair, lite)), turretBaseMatPair, false);

    const collarPair = makeMatPair(
      { color: 0xc8743c, emissive: 0x28e5ff, emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.6 },
      { color: 0xc8743c, emissive: 0x28e5ff, emissiveIntensity: 0.7 },
    );
    const heatCollarMesh = bindSwappable(new THREE.Mesh(turretCollarGeo, ensurePairMat(collarPair, lite)), collarPair, true);

    const headPair = makeMatPair(
      { vertexColors: true, color: 0xffffff, roughness: 0.36, metalness: 0.55 },
      { vertexColors: true, color: 0xffffff },
    );
    const yawPivot = new THREE.Group();
    yawPivot.position.y = 0.46;
    const headMesh = bindSwappable(new THREE.Mesh(turretHeadGeo, ensurePairMat(headPair, lite)), headPair, true);
    yawPivot.add(headMesh);

    g.add(baseMesh, heatCollarMesh, yawPivot);
    g.userData = {
      baseMesh,
      heatCollarMesh,
      yawPivot,
      headMesh,
      lastCol: null,
    };
    root.add(g);
    allGroups.push(g);
    return g;
  }

  function applyTurretTint(g, col) {
    if (col === undefined || col === null) return;
    const ud = g.userData;
    if (ud.lastCol === col) return;
    ud.lastCol = col;
    _cA.set(col);
    ud.headMesh.material.color.copy(_colWhite).lerp(_cA, 0.34);
  }

  function acquireTurret(col) {
    const g = turretPool.pop() || buildTurret();
    g.visible = true;
    g.scale.setScalar(1);
    g.rotation.set(0, 0, 0);
    g.userData.yawPivot.rotation.set(0, 0, 0);
    g.userData.headMesh.position.set(0, 0, 0);
    g.userData.lastCol = null;
    applyTurretTint(g, col);
    // Reset heat collar to cool cyan baseline
    const cm = g.userData.heatCollarMesh.material;
    cm.color.copy(_colCopper).lerp(_colCyan, 0.25);
    cm.emissive.copy(_colCyan);
    cm.emissiveIntensity = 0.68;
    return g;
  }

  function updateTurret(g, dt, time, ang, heat, kick, col) {
    if (!g || disposed) return;
    const ud = g.userData;
    if (fin(ang)) ud.yawPivot.rotation.y = -ang;
    const k = fin(kick) ? Math.max(0, Math.min(2, kick)) : 0;
    ud.headMesh.position.x = -k * 0.11;
    if (col !== undefined && col !== null) applyTurretTint(g, col);

    const h = fin(heat) ? Math.max(0, Math.min(10, heat)) : 0;
    if (h <= 5) {
      _cB.copy(_colCyan).lerp(_colAmber, h * 0.2);
    } else {
      _cB.copy(_colAmber).lerp(_colMolten, (h - 5) * 0.2);
    }
    const pulse = h > 4 ? Math.sin(time * (6 + h * 1.15)) * 0.35 * ((h - 4) / 6) : 0;
    const cm = ud.heatCollarMesh.material;
    cm.emissive.copy(_cB);
    cm.color.copy(_colCopper).lerp(_cB, 0.22 + h * 0.055);
    cm.emissiveIntensity = 0.65 + (h / 10) * 1.2 + pulse;
  }

  function releaseTurret(g) {
    if (!g) return;
    g.visible = false;
    turretPool.push(g);
  }

  // ============================================================================
  // 2. BARRICADE (guard.E): Security Sawhorse Riot Checkpoint
  //    3 draw calls, ~216 tris total
  // ============================================================================
  const barricadeFrameGeo = (() => {
    const parts = [];
    // Left and right A-frame dark-steel legs + rubberized weighted feet
    for (const sx of [-0.38, 0.38]) {
      // Front & rear angled steel legs (24 tris per side = 48)
      parts.push(pBox(0.062, 0.68, 0.062, sx, 0.35, 0.12, 0x2d3646, -0.26, 0, 0));
      parts.push(pBox(0.062, 0.68, 0.062, sx, 0.35, -0.12, 0x2d3646, 0.26, 0, 0));
      // Rubberized weighted feet pads (24 tris per side = 48)
      parts.push(pBox(0.11, 0.055, 0.145, sx, 0.028, 0.21, 0x151820));
      parts.push(pBox(0.11, 0.055, 0.145, sx, 0.028, -0.21, 0x151820));
    }
    // Lower steel cross brace (12 tris)
    parts.push(pBox(0.84, 0.05, 0.055, 0, 0.21, 0, 0x3b4659));
    // Beveled top & bottom bumper rails framing the chevron beam (24 tris)
    parts.push(pBox(1.08, 0.038, 0.11, 0, 0.675, 0, 0x232a36));
    parts.push(pBox(1.08, 0.038, 0.11, 0, 0.405, 0, 0x232a36));
    // Top strobe mount collar pedestal (24 tris)
    parts.push(pCyl(0.085, 0.105, 0.065, 6, 0, 0.725, 0, 0x1e2430));
    return mergeParts(parts, false, 0, 0.76, 0.56); // 156 tris
  })();

  const barricadeBeamGeo = trackGeo(new THREE.BoxGeometry(1.04, 0.24, 0.086).translate(0, 0.54, 0)); // 12 tris

  const barricadeStrobeGeo = (() => {
    const parts = [];
    // Amber beacon dome (24 tris)
    parts.push(pCyl(0.058, 0.075, 0.115, 6, 0, 0.058, 0, 0xffb326));
    // Internal bright spinning reflector fin (12 tris)
    parts.push(pBox(0.12, 0.085, 0.028, 0, 0.058, 0, 0xfff5c2));
    // Directional dark shade hood on one side so rotation is unmistakably legible (12 tris)
    parts.push(pBox(0.038, 0.095, 0.092, -0.055, 0.06, 0, 0x2b1d08));
    return mergeParts(parts, false, 0, 0.12, 0.9); // 48 tris
  })();

  const barricadeFrameMatPair = makeMatPair(
    { vertexColors: true, roughness: 0.48, metalness: 0.45 },
    { vertexColors: true },
    'tu:lam:vc',
  );

  const barricadePool = [];
  function buildBarricade() {
    const g = new THREE.Group();
    g.name = 'fx-barricade-guard';
    g.visible = false;

    const frameMesh = bindSwappable(new THREE.Mesh(barricadeFrameGeo, ensurePairMat(barricadeFrameMatPair, lite)), barricadeFrameMatPair, false);

    const beamPair = makeMatPair(
      { map: hazardTex, color: 0xffffff, roughness: 0.35, metalness: 0.18 },
      { map: hazardTex, color: 0xffffff },
    );
    const beamMesh = bindSwappable(new THREE.Mesh(barricadeBeamGeo, ensurePairMat(beamPair, lite)), beamPair, true);

    const strobePair = makeMatPair(
      { vertexColors: true, emissive: 0xffa41b, emissiveIntensity: 1.05, roughness: 0.22, metalness: 0.2 },
      { vertexColors: true, emissive: 0xffa41b, emissiveIntensity: 1.05 },
    );
    const strobeMesh = bindSwappable(new THREE.Mesh(barricadeStrobeGeo, ensurePairMat(strobePair, lite)), strobePair, true);
    strobeMesh.position.y = 0.755;

    g.add(frameMesh, beamMesh, strobeMesh);
    g.userData = { frameMesh, beamMesh, strobeMesh };
    root.add(g);
    allGroups.push(g);
    return g;
  }

  function acquireBarricade(col) {
    const g = barricadePool.pop() || buildBarricade();
    g.visible = true;
    g.scale.setScalar(1);
    g.rotation.set(0, 0, 0);
    g.userData.beamMesh.material.color.copy(_colHazardOk);
    g.userData.strobeMesh.rotation.y = 0;
    g.userData.strobeMesh.material.emissive.copy(_colStrobeOk);
    g.userData.strobeMesh.material.emissiveIntensity = 1.05;
    g.userData.col = col;
    return g;
  }

  function updateBarricade(g, dt, time, hpFrac) {
    if (!g || disposed) return;
    const ud = g.userData;
    const step = fin(dt) ? dt : 0;
    ud.strobeMesh.rotation.y += step * 7;

    const frac = fin(hpFrac) ? Math.max(0, Math.min(1, hpFrac)) : 1;
    const sm = ud.strobeMesh.material;
    if (frac < 0.38) {
      const urg = 1 - frac / 0.38;
      sm.emissive.copy(_colStrobeOk).lerp(_colStrobeDmg, urg);
      sm.emissiveIntensity = 1.1 + 0.55 * Math.sin(time * 18);
      ud.beamMesh.material.color.copy(_colHazardOk).lerp(_colHazardDmg, urg * 0.45);
    } else {
      sm.emissive.copy(_colStrobeOk);
      sm.emissiveIntensity = 0.95 + 0.32 * Math.sin(time * 12);
      ud.beamMesh.material.color.copy(_colHazardOk);
    }
  }

  function releaseBarricade(g) {
    if (!g) return;
    g.visible = false;
    barricadePool.push(g);
  }

  // ============================================================================
  // 3. WARD: Pole-Mounted Security CCTV Camera
  //    3 draw calls (2 on lite), ~188 tris total
  // ============================================================================
  const wardPoleGeo = (() => {
    const parts = [];
    // Weighted hexagonal floor mount flange (24 tris)
    parts.push(pCyl(0.135, 0.175, 0.06, 6, 0, 0.03, 0, 0x262e3b));
    // Lower outer telescoping sleeve (24 tris)
    parts.push(pCyl(0.042, 0.05, 0.46, 6, 0, 0.27, 0, 0x5c6a7d));
    // Mid telescoping clamp collar (24 tris)
    parts.push(pCyl(0.056, 0.056, 0.048, 6, 0, 0.51, 0, 0x293240));
    // Upper slim brushed-steel pole (24 tris)
    parts.push(pCyl(0.026, 0.033, 0.42, 6, 0, 0.74, 0, 0xa8b6c8));
    // Top swivel gimbal mount (12 tris)
    parts.push(pBox(0.075, 0.075, 0.075, 0, 0.96, 0, 0x2b3444));
    return mergeParts(parts, false, 0, 1.0, 0.62); // 108 tris
  })();

  // Hooded CCTV camera head + integrated pulsing REC LED (UV-masked emissiveMap)
  const wardHeadGeo = (() => {
    const parts = [];
    // White-silver camera housing pointing +Z (12 tris)
    parts.push(setFlatUV(pBox(0.145, 0.125, 0.25, 0, 0, 0.04, 0xdde5ef), 0.12, 0.5));
    // Overhanging beveled weather hood sunshield (12 tris)
    parts.push(setFlatUV(pBox(0.175, 0.026, 0.31, 0, 0.074, 0.075, 0x455266, 0.08, 0, 0), 0.12, 0.5));
    // Dark circular optical lens barrel (24 tris)
    parts.push(setFlatUV(pCyl(0.046, 0.05, 0.068, 6, 0, -0.005, 0.18, 0x151a24, Math.PI / 2, 0, 0), 0.12, 0.5));
    // Rear armored cable gland (20 tris)
    parts.push(setFlatUV(pCyl(0.02, 0.024, 0.055, 5, 0, -0.01, -0.095, 0x232b38, Math.PI / 2, 0, 0), 0.12, 0.5));
    // Crimson REC indicator LED beside lens (8 tris, UV in bright half of ledMaskTex)
    const led = prim.oct(0.028, 0).clone();
    led.translate(0.048, 0.028, 0.185);
    paintGeo(led, 0xff3b47);
    setFlatUV(led, 0.88, 0.5);
    parts.push(led);
    return mergeParts(parts, true, -0.08, 0.1, 0.78); // 76 tris
  })();

  // Translucent downward-angled CCTV FOV wedge (4 tris, tip at camera lens)
  const wardFovGeo = (() => {
    const g = new THREE.ConeGeometry(0.42, 0.96, 4, 1, true);
    g.scale(1.05, 1.0, 0.45);
    // Shift tip to origin and point along +Z tilted slightly downward
    g.translate(0, -0.48, 0);
    g.rotateX(-Math.PI / 2 + 0.24);
    g.translate(0, -0.01, 0.21);
    return trackGeo(g);
  })();

  const wardPoleMatPair = makeMatPair(
    { vertexColors: true, roughness: 0.34, metalness: 0.62 },
    { vertexColors: true },
    'tu:lam:vc',
  );
  // Shared globally-pulsed CCTV head material (REC LED blinks identically on global time across wards).
  const wardCamMatPair = makeMatPair(
    {
      vertexColors: true,
      emissive: 0xff1e2e,
      emissiveMap: ledMaskTex,
      emissiveIntensity: 1.1,
      roughness: 0.38,
      metalness: 0.38,
    },
    {
      vertexColors: true,
      emissive: 0xff1e2e,
      emissiveMap: ledMaskTex,
      emissiveIntensity: 1.1,
    },
  );

  const wardPool = [];
  function buildWard() {
    const g = new THREE.Group();
    g.name = 'fx-ward-cctv';
    g.visible = false;

    const poleMesh = bindSwappable(new THREE.Mesh(wardPoleGeo, ensurePairMat(wardPoleMatPair, lite)), wardPoleMatPair, false);

    const headGroup = new THREE.Group();
    headGroup.position.y = 1.01;

    const camMesh = bindSwappable(new THREE.Mesh(wardHeadGeo, ensurePairMat(wardCamMatPair, lite)), wardCamMatPair, true);

    const fovMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0x48dbfb,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }));
    const fovMesh = new THREE.Mesh(wardFovGeo, fovMat);
    fovMesh.renderOrder = 6;
    fovMesh.visible = !lite;
    liteHidden.push(fovMesh);

    headGroup.add(camMesh, fovMesh);
    g.add(poleMesh, headGroup);
    g.userData = { poleMesh, headGroup, camMesh, fovMesh };
    root.add(g);
    allGroups.push(g);
    return g;
  }

  function acquireWard(col) {
    const g = wardPool.pop() || buildWard();
    g.visible = true;
    g.scale.setScalar(1);
    g.rotation.set(0, 0, 0);
    g.userData.headGroup.rotation.set(0, 0, 0);
    g.userData.fovMesh.material.color.set(fin(col) ? col : 0x48dbfb);
    g.userData.fovMesh.visible = !lite;
    return g;
  }

  function updateWard(g, dt, time) {
    if (!g || disposed) return;
    const ud = g.userData;
    ud.headGroup.rotation.y = Math.sin(time * 1.4) * 0.65;
    const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);
    ud.camMesh.material.emissiveIntensity = 0.25 + pulse * 1.7;
    if (!lite) {
      ud.fovMesh.material.opacity = 0.11 + 0.045 * Math.sin(time * 2.8);
    }
  }

  function releaseWard(g) {
    if (!g) return;
    g.visible = false;
    wardPool.push(g);
  }

  // ============================================================================
  // 4. PET VARIANTS: Scout Drone (tester), Studio Ring Light (clip), Office Aura (fallback)
  // ============================================================================

  // --- 4A. tester: Scout Drone (3 draw calls / 2 on lite, ~248 tris) ---
  const droneBodyGeo = (() => {
    const parts = [];
    // Beveled hexagonal drone hub (24 tris)
    parts.push(pCyl(0.15, 0.185, 0.075, 6, 0, 0, 0, 0x252e3d));
    // QA orange sensor dome cap (24 tris)
    parts.push(pCyl(0.095, 0.135, 0.042, 6, 0, 0.056, 0, 0xff9824));
    // Bottom cyan optical QA lens pod (48 tris)
    const eye = prim.sphere(0.062, 6, 5).clone();
    eye.translate(0, -0.05, 0);
    parts.push(paintGeo(eye, 0x32ecff));
    // Crossed X-frame quad-rotor arms (24 tris)
    parts.push(pBox(0.58, 0.028, 0.042, 0, 0, 0, 0x3f4c61, 0, Math.PI / 4, 0));
    parts.push(pBox(0.58, 0.028, 0.042, 0, 0, 0, 0x3f4c61, 0, -Math.PI / 4, 0));
    // 4 protective hexagonal rotor duct shrouds (12 tris x 4 = 48 tris)
    const off = 0.21;
    for (const [rx, rz] of [[off, off], [-off, off], [off, -off], [-off, -off]]) {
      parts.push(pCyl(0.092, 0.092, 0.032, 6, rx, 0.012, rz, 0x62738c, 0, 0, 0, true));
    }
    return mergeParts(parts, false, -0.1, 0.1, 0.72); // 168 tris
  })();

  // Spinning QA optical scanner rotor halo (72 tris)
  const droneHaloGeo = (() => {
    const parts = [];
    // Outer sleek beveled rotor-scanner ring (4 x 12 = 48? Torus is rSeg*tSeg*2; use 3x10 = 60 -> or flat hex/oct ring)
    // Open-ended double-wall octagonal halo ring (16 tris) + 4 rotor sweep vanes (48 tris) = 64 tris
    parts.push(pCyl(0.32, 0.34, 0.022, 8, 0, 0.015, 0, 0x48ecff, 0, 0, 0, true));
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      parts.push(pBox(0.11, 0.014, 0.026, Math.cos(a) * 0.29, 0.016, Math.sin(a) * 0.29, 0xd8fbff, 0, -a, 0));
    }
    return mergeParts(parts, false, -0.02, 0.04, 0.9); // 64 tris
  })();

  // Downward cyan QA scan cone (8 tris, hidden on lite)
  const droneConeGeo = (() => {
    const g = new THREE.ConeGeometry(0.36, 0.74, 8, 1, true);
    g.translate(0, -0.42, 0);
    return trackGeo(g);
  })();

  const droneBodyMatPair = makeMatPair(
    { vertexColors: true, roughness: 0.36, metalness: 0.52 },
    { vertexColors: true },
    'tu:lam:vc',
  );
  const droneHaloMatPair = makeMatPair(
    { vertexColors: true, emissive: 0x28e8ff, emissiveIntensity: 0.95, roughness: 0.25, metalness: 0.4 },
    { vertexColors: true, emissive: 0x28e8ff, emissiveIntensity: 0.95 },
  );
  const droneConeMat = resCache.mat('tu:droneConeMat', () => new THREE.MeshBasicMaterial({
    color: 0x28e8ff,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  }));

  // --- 4B. clip: Studio LED Ring Light (3 draw calls, ~244 tris) ---
  const ringStemGeo = (() => {
    const parts = [];
    // Floating gimbal counter-weight pod (24 tris)
    parts.push(pCyl(0.052, 0.085, 0.13, 6, 0, 0.42, 0, 0x1e2430));
    // Slim anodized gimbal stem (24 tris)
    parts.push(pCyl(0.02, 0.026, 0.34, 6, 0, 0.63, 0, 0x9aa8bc));
    // U-yoke studio gimbal bracket (36 tris)
    parts.push(pBox(0.17, 0.026, 0.032, 0, 0.79, 0, 0x2c3444));
    parts.push(pBox(0.026, 0.11, 0.03, -0.075, 0.85, 0, 0x2c3444));
    parts.push(pBox(0.026, 0.11, 0.03, 0.075, 0.85, 0, 0x2c3444));
    // Center camera/phone mount clamp (12 tris)
    parts.push(pBox(0.075, 0.105, 0.042, 0, 0.99, 0, 0x1a202b));
    return mergeParts(parts, false, 0.35, 1.05, 0.68); // 96 tris
  })();

  const ringHaloGeo = trackGeo(new THREE.TorusGeometry(0.23, 0.038, 5, 14).translate(0, 1.02, 0)); // 140 tris
  const ringRecGeo = trackGeo(new THREE.OctahedronGeometry(0.046, 0).translate(0, 1.29, 0)); // 8 tris

  const ringStemMatPair = makeMatPair(
    { vertexColors: true, roughness: 0.34, metalness: 0.58 },
    { vertexColors: true },
    'tu:lam:vc',
  );
  const ringHaloMatPair = makeMatPair(
    { color: 0xfff4e6, emissive: 0xffe4c4, emissiveIntensity: 1.15, roughness: 0.22, metalness: 0.1 },
    { color: 0xfff4e6, emissive: 0xffe4c4, emissiveIntensity: 1.15 },
  );
  const ringRecMatPair = makeMatPair(
    { color: 0xff4da6, emissive: 0xff2e93, emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.1 },
    { color: 0xff4da6, emissive: 0xff2e93, emissiveIntensity: 1.4 },
  );

  // --- 4C. fallback (duck/other): Crisp Glowing Office Aura Ring (1 draw call, ~160 tris) ---
  const auraGeo = (() => {
    const parts = [];
    // Crisp beveled glowing ring (4 x 14 x 2 = 112 tris)
    parts.push(pTorus(0.42, 0.026, 4, 14, 0, 0, 0, 0xffffff, Math.PI / 2, 0, 0));
    // 4 directional office-chevron accent tabs (48 tris)
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      parts.push(pBox(0.11, 0.026, 0.03, Math.cos(a) * 0.45, 0.012, Math.sin(a) * 0.45, 0xffffff, 0, -a, 0));
    }
    return mergeParts(parts, false, -0.04, 0.05, 0.9); // 160 tris
  })();

  const dronePool = [];
  const ringLightPool = [];
  const auraPool = [];

  function buildDrone() {
    const g = new THREE.Group();
    g.name = 'fx-pet-drone';
    g.visible = false;

    const hoverGroup = new THREE.Group();
    hoverGroup.position.y = 0.82;

    const bodyMesh = bindSwappable(new THREE.Mesh(droneBodyGeo, ensurePairMat(droneBodyMatPair, lite)), droneBodyMatPair, false);
    const haloMesh = bindSwappable(new THREE.Mesh(droneHaloGeo, ensurePairMat(droneHaloMatPair, lite)), droneHaloMatPair, false);

    const coneMesh = new THREE.Mesh(droneConeGeo, droneConeMat);
    coneMesh.renderOrder = 6;
    coneMesh.visible = !lite;
    liteHidden.push(coneMesh);

    hoverGroup.add(bodyMesh, haloMesh, coneMesh);
    g.add(hoverGroup);
    g.userData = { petType: 'tester', hoverGroup, bodyMesh, haloMesh, coneMesh };
    root.add(g);
    allGroups.push(g);
    return g;
  }

  function buildRingLight() {
    const g = new THREE.Group();
    g.name = 'fx-pet-ringlight';
    g.visible = false;

    const hoverGroup = new THREE.Group();
    const stemMesh = bindSwappable(new THREE.Mesh(ringStemGeo, ensurePairMat(ringStemMatPair, lite)), ringStemMatPair, false);
    const ringMesh = bindSwappable(new THREE.Mesh(ringHaloGeo, ensurePairMat(ringHaloMatPair, lite)), ringHaloMatPair, false);
    const recMesh = bindSwappable(new THREE.Mesh(ringRecGeo, ensurePairMat(ringRecMatPair, lite)), ringRecMatPair, true);

    hoverGroup.add(stemMesh, ringMesh, recMesh);
    g.add(hoverGroup);
    g.userData = { petType: 'clip', hoverGroup, stemMesh, ringMesh, recMesh };
    root.add(g);
    allGroups.push(g);
    return g;
  }

  function buildAura() {
    const g = new THREE.Group();
    g.name = 'fx-pet-aura';
    g.visible = false;

    const auraPair = makeMatPair(
      { vertexColors: true, color: 0x6cffd6, emissive: 0x6cffd6, emissiveIntensity: 0.85, roughness: 0.3, metalness: 0.2 },
      { vertexColors: true, color: 0x6cffd6, emissive: 0x6cffd6, emissiveIntensity: 0.85 },
    );
    const auraMesh = bindSwappable(new THREE.Mesh(auraGeo, ensurePairMat(auraPair, lite)), auraPair, true);
    auraMesh.position.y = 0.14;

    g.add(auraMesh);
    g.userData = { petType: 'fallback', auraMesh };
    root.add(g);
    allGroups.push(g);
    return g;
  }

  function acquirePet(ownerChamp, col) {
    const type = ownerChamp === 'tester' ? 'tester' : ownerChamp === 'clip' ? 'clip' : 'fallback';
    let g;
    if (type === 'tester') {
      g = dronePool.pop() || buildDrone();
      g.userData.coneMesh.visible = !lite;
      g.userData.haloMesh.rotation.set(0, 0, 0);
      g.userData.hoverGroup.rotation.set(0, 0, 0);
    } else if (type === 'clip') {
      g = ringLightPool.pop() || buildRingLight();
      g.userData.hoverGroup.rotation.set(0, 0, 0);
      g.userData.recMesh.scale.setScalar(1);
    } else {
      g = auraPool.pop() || buildAura();
      const c = fin(col) ? col : 0x6cffd6;
      g.userData.auraMesh.material.color.set(c);
      g.userData.auraMesh.material.emissive.set(c);
      g.userData.auraMesh.rotation.set(0, 0, 0);
    }
    g.visible = true;
    g.scale.setScalar(1);
    g.rotation.set(0, 0, 0);
    return g;
  }

  function updatePet(g, dt, time) {
    if (!g || disposed) return;
    const ud = g.userData;
    const step = fin(dt) ? dt : 0;
    if (ud.petType === 'tester') {
      ud.hoverGroup.position.y = 0.82 + Math.sin(time * 3.8) * 0.06;
      ud.hoverGroup.rotation.z = Math.sin(time * 2.1) * 0.08;
      ud.hoverGroup.rotation.x = Math.cos(time * 1.7) * 0.06;
      ud.haloMesh.rotation.y += step * 7.5;
      if (!lite) {
        ud.coneMesh.material.opacity = 0.14 + 0.055 * Math.sin(time * 5.0);
      }
    } else if (ud.petType === 'clip') {
      ud.hoverGroup.position.y = Math.sin(time * 3.0) * 0.05;
      ud.hoverGroup.rotation.y = Math.sin(time * 1.5) * 0.48;
      const p = 0.5 + 0.5 * Math.sin(time * 5.5);
      const rm = ud.recMesh.material;
      rm.emissive.copy(_colRecPink).lerp(_colRecWarm, p * 0.45);
      rm.emissiveIntensity = 0.65 + p * 1.35;
      const rs = 0.92 + p * 0.22;
      ud.recMesh.scale.setScalar(rs);
    } else {
      ud.auraMesh.rotation.y = time * 1.5;
      ud.auraMesh.position.y = 0.14 + Math.sin(time * 3.4) * 0.03;
      ud.auraMesh.material.emissiveIntensity = 0.72 + 0.28 * Math.sin(time * 4.2);
    }
  }

  function releasePet(g) {
    if (!g) return;
    g.visible = false;
    const t = g.userData && g.userData.petType;
    if (t === 'tester') dronePool.push(g);
    else if (t === 'clip') ringLightPool.push(g);
    else auraPool.push(g);
  }

  // ============================================================================
  // 5. SHADOW CLONE (zero.Q/W): Holographic Stealth Phantom
  //    3 draw calls (2 on lite), ~312 tris total (172 on lite)
  // ============================================================================
  const shadowCoreGeo = (() => {
    const parts = [];
    // Lower tapered ninja cloak hem (16 tris, 4-sided diamond)
    parts.push(pCyl(0.17, 0.06, 0.44, 4, 0, 0.34, 0, 0x160a2e));
    // Athletic V-tapered cyber torso (20 tris, 5-sided)
    const torso = pCyl(0.24, 0.14, 0.46, 5, 0, 0.77, 0, 0x1d0f3c);
    torso.scale(1.06, 1.0, 0.74);
    parts.push(torso);
    // Angled stealth shoulder pauldrons (24 tris)
    parts.push(pBox(0.17, 0.075, 0.17, -0.22, 0.96, 0, 0x26144d, 0, 0, 0.34));
    parts.push(pBox(0.17, 0.075, 0.17, 0.22, 0.96, 0, 0x26144d, 0, 0, -0.34));
    // Hood cowl mantle collar (10 tris open-ended)
    parts.push(pCyl(0.15, 0.21, 0.12, 5, 0, 1.06, 0, 0x1a0d36, 0, 0, 0, true));
    // Angled pointed stealth hood cowl (10 tris)
    parts.push(pCone(0.2, 0.37, 5, 0, 1.24, -0.02, 0x201042, -0.24, 0, 0));
    // Sweeping split cyber-scarf streaming downward behind (-Z) (36 tris)
    parts.push(pBox(0.08, 0.024, 0.36, -0.08, 0.95, -0.22, 0x2c1759, -0.38, -0.18, 0));
    parts.push(pBox(0.055, 0.02, 0.28, -0.16, 0.76, -0.45, 0x3b1f75, -0.56, -0.28, 0));
    parts.push(pBox(0.072, 0.024, 0.32, 0.08, 0.93, -0.21, 0x2c1759, -0.32, 0.22, 0));
    // Outstretched stealth forearms toward +Z (24 tris)
    parts.push(pBox(0.072, 0.072, 0.27, -0.26, 0.82, 0.13, 0x221244, 0.12, 0.22, 0));
    parts.push(pBox(0.072, 0.072, 0.27, 0.26, 0.82, 0.13, 0x221244, 0.12, -0.22, 0));
    return mergeParts(parts, false, 0.1, 1.42, 0.62); // 140 tris
  })();

  // Twin outstretched glowing violet hex-daggers (32 tris)
  const shadowDaggersGeo = (() => {
    const parts = [];
    for (const sx of [-1, 1]) {
      const yaw = sx * -0.24;
      // Forward razor hex blade (8 tris x 2 = 16)
      parts.push(pCone(0.044, 0.34, 4, sx * 0.33, 0.8, 0.36, 0xe8c8ff, Math.PI / 2 + 0.08, yaw, 0));
      // Rear counterbalance hex pommel shard (8 tris x 2 = 16)
      parts.push(pCone(0.036, 0.12, 4, sx * 0.29, 0.81, 0.16, 0xb084ff, -Math.PI / 2 - 0.08, yaw, 0));
    }
    return mergeParts(parts, false, 0.7, 0.9, 0.95); // 32 tris
  })();

  const shadowPool = [];
  function buildShadow() {
    const g = new THREE.Group();
    g.name = 'fx-shadow-phantom';
    g.visible = false;

    const coreMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true,
      color: 0xffffff,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
      toneMapped: false,
    }));
    const coreMesh = new THREE.Mesh(shadowCoreGeo, coreMat);
    coreMesh.renderOrder = 7;

    // Fresnel-like additive violet rim shell (hidden on lite)
    const rimMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xb084ff,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.BackSide,
      toneMapped: false,
    }));
    const rimMesh = new THREE.Mesh(shadowCoreGeo, rimMat);
    rimMesh.scale.set(1.14, 1.04, 1.14);
    rimMesh.renderOrder = 8;
    rimMesh.visible = !lite;
    liteHidden.push(rimMesh);

    const daggerMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true,
      color: 0xd0a2ff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
    const daggersMesh = new THREE.Mesh(shadowDaggersGeo, daggerMat);
    daggersMesh.renderOrder = 9;

    g.add(coreMesh, rimMesh, daggersMesh);
    g.userData = {
      coreMesh,
      rimMesh,
      daggersMesh,
      baseCol: new THREE.Color(0xb084ff),
    };
    root.add(g);
    allGroups.push(g);
    return g;
  }

  function acquireShadow(col) {
    const g = shadowPool.pop() || buildShadow();
    g.visible = true;
    g.scale.setScalar(1);
    g.rotation.set(0, 0, 0);
    g.userData.baseCol.set(fin(col) ? col : 0xb084ff);
    g.userData.rimMesh.material.color.copy(g.userData.baseCol);
    g.userData.rimMesh.visible = !lite;
    g.userData.daggersMesh.material.color.copy(g.userData.baseCol).lerp(_colWhite, 0.35);
    g.userData.coreMesh.material.opacity = 0.66;
    return g;
  }

  function updateShadow(g, dt, time, flash, k, yaw) {
    if (!g || disposed) return;
    const ud = g.userData;
    const f = fin(flash) ? Math.max(0, Math.min(1, flash)) : 0;
    const alphaK = fin(k) ? Math.max(0, Math.min(1, k)) : 1;

    const baseY = fin(ud.baseY) ? ud.baseY : 0;
    g.position.y = baseY + 0.05 + Math.sin(time * 3.2 + g.position.x * 0.7) * 0.045;
    g.scale.setScalar(1 + f * 0.32);
    if (fin(yaw)) g.rotation.y = yaw;

    ud.coreMesh.material.opacity = (0.64 + f * 0.22) * alphaK;

    if (!lite) {
      const rm = ud.rimMesh.material;
      rm.opacity = Math.min(1, (0.48 + f * 0.52 + 0.1 * Math.sin(time * 6.5)) * alphaK);
      rm.color.copy(ud.baseCol).lerp(_colWhite, f * 0.75);
    }

    ud.daggersMesh.position.y = Math.sin(time * 5.0) * 0.025;
    const dm = ud.daggersMesh.material;
    dm.opacity = Math.min(1, (0.85 + f * 0.15) * alphaK);
    dm.color.copy(ud.baseCol).lerp(_colWhite, 0.32 + f * 0.65);
  }

  function releaseShadow(g) {
    if (!g) return;
    g.visible = false;
    shadowPool.push(g);
  }

  // ============================================================================
  // 6. COURIER PACKAGE: Insulated Thermal Delivery Box
  //    2 draw calls, ~132 tris total
  // ============================================================================
  const packageBodyGeo = (() => {
    const parts = [];
    // Charcoal reinforced rubberized base tray (12 tris)
    parts.push(pBox(0.36, 0.068, 0.32, 0, -0.11, 0, 0x222730));
    // Vibrant insulated thermal orange main body (12 tris)
    parts.push(pBox(0.34, 0.21, 0.3, 0, 0.012, 0, 0xff6a1a));
    // Charcoal beveled lid frame (12 tris)
    parts.push(pBox(0.36, 0.058, 0.32, 0, 0.132, 0, 0x2c3340));
    // Chamfered orange thermal top flap (12 tris)
    parts.push(pBox(0.28, 0.028, 0.24, 0, 0.172, 0, 0xff8533));
    // Dark charcoal side compression strap ribs (24 tris)
    parts.push(pBox(0.365, 0.19, 0.044, 0, 0.012, -0.092, 0x1c212b));
    parts.push(pBox(0.365, 0.19, 0.044, 0, 0.012, 0.092, 0x1c212b));
    // Sculpted brushed-silver top carry handle arch (36 tris)
    parts.push(pBox(0.024, 0.068, 0.026, -0.085, 0.212, 0, 0xcad4e0));
    parts.push(pBox(0.024, 0.068, 0.026, 0.085, 0.212, 0, 0xcad4e0));
    parts.push(pBox(0.195, 0.026, 0.032, 0, 0.246, 0, 0xe8eff7));
    return mergeParts(parts, false, -0.15, 0.26, 0.66); // 108 tris
  })();

  const packageBarcodeGeo = (() => {
    const parts = [];
    // Front & back glowing express-barcode label plates (24 tris)
    parts.push(paintGeo(prim.box(0.2, 0.085, 0.012).clone().translate(0, 0.018, 0.154), 0xffffff));
    parts.push(paintGeo(prim.box(0.2, 0.085, 0.012).clone().translate(0, 0.018, -0.154), 0xffffff));
    return mergeParts(parts, true, -0.04, 0.08, 0.96); // 24 tris
  })();
  // All init-time merged turret/unit geometries are built; release scratch templates immediately.
  prim.dispose();

  const packageBodyMatPair = makeMatPair(
    { vertexColors: true, roughness: 0.44, metalness: 0.22 },
    { vertexColors: true },
    'tu:lam:vc',
  );
  const packageBarcodeMatPair = makeMatPair(
    {
      map: barcodeTex,
      emissive: 0x66f0ff,
      emissiveMap: barcodeTex,
      emissiveIntensity: 0.72,
      roughness: 0.25,
      metalness: 0.05,
    },
    {
      map: barcodeTex,
      emissive: 0x66f0ff,
      emissiveMap: barcodeTex,
      emissiveIntensity: 0.72,
    },
  );

  const packagePool = [];
  function buildPackage() {
    const g = new THREE.Group();
    g.name = 'fx-courier-package';
    g.visible = false;

    const bodyMesh = bindSwappable(new THREE.Mesh(packageBodyGeo, ensurePairMat(packageBodyMatPair, lite)), packageBodyMatPair, false);
    const barcodeMesh = bindSwappable(new THREE.Mesh(packageBarcodeGeo, ensurePairMat(packageBarcodeMatPair, lite)), packageBarcodeMatPair, false);

    g.add(bodyMesh, barcodeMesh);
    g.userData = { bodyMesh, barcodeMesh };
    root.add(g);
    allGroups.push(g);
    return g;
  }

  function acquirePackage() {
    const g = packagePool.pop() || buildPackage();
    g.visible = true;
    g.scale.setScalar(1);
    g.rotation.set(0, 0, 0);
    return g;
  }

  function releasePackage(g) {
    if (!g) return;
    g.visible = false;
    packagePool.push(g);
  }

  // ============================================================================
  // LITE-MODE TOGGLE & CLEAN DISPOSAL
  // ============================================================================
  function setLite(flag) {
    const next = Boolean(flag);
    if (next === lite || disposed) return;
    lite = next;
    for (let i = 0; i < swappable.length; i++) {
      const e = swappable[i];
      const prev = e.mesh.material;
      const target = ensurePairMat(e.pair, lite);
      if (e.syncDynamic && prev && target && prev !== target) {
        if (prev.color && target.color) target.color.copy(prev.color);
        if (prev.emissive && target.emissive) target.emissive.copy(prev.emissive);
        if (prev.emissiveIntensity !== undefined && target.emissiveIntensity !== undefined) {
          target.emissiveIntensity = prev.emissiveIntensity;
        }
        if (prev.opacity !== undefined && target.opacity !== undefined) {
          target.opacity = prev.opacity;
        }
      }
      e.mesh.material = target;
    }
    for (let i = 0; i < liteHidden.length; i++) {
      liteHidden[i].visible = !lite;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < allGroups.length; i++) {
      const g = allGroups[i];
      if (g.parent) g.parent.remove(g);
    }

    allGroups.length = 0;
    swappable.length = 0;
    liteHidden.length = 0;
    turretPool.length = 0;
    barricadePool.length = 0;
    wardPool.length = 0;
    dronePool.length = 0;
    ringLightPool.length = 0;
    auraPool.length = 0;
    shadowPool.length = 0;
    packagePool.length = 0;

    if (ownCache) resCache.dispose();
  }

  function prepareWarmup() {
    if (disposed) return () => {};
    const staged = [
      [acquireTurret(0x39c2ff), releaseTurret],
      [acquireBarricade(0xffa41b), releaseBarricade],
      [acquireWard(0x39c2ff), releaseWard],
      [acquirePet('tester', 0xff9800), releasePet],
      [acquirePet('clip', 0xff6b35), releasePet],
      [acquirePet('', 0x7ed957), releasePet],
      [acquireShadow(0xb084ff), releaseShadow],
      [acquirePackage(), releasePackage],
    ];
    for (let i = 0; i < staged.length; i++) {
      const g = staged[i][0];
      if (!g) continue;
      g.position.set(0, -1000, 0);
      g.visible = true;
    }
    return () => {
      for (let i = 0; i < staged.length; i++) {
        const [g, rel] = staged[i];
        if (!g) continue;
        g.position.set(0, 0, 0);
        rel(g);
      }
    };
  }

  return {
    acquireTurret,
    updateTurret,
    releaseTurret,
    acquireBarricade,
    updateBarricade,
    releaseBarricade,
    acquireWard,
    updateWard,
    releaseWard,
    acquirePet,
    updatePet,
    releasePet,
    acquireShadow,
    updateShadow,
    releaseShadow,
    acquirePackage,
    releasePackage,
    prepareWarmup,
    setLite,
    dispose,
  };
}

export default createTurretUnitBuilders;
